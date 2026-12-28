import {step} from "./reference.js?v=3";
import {ENGINES, expected} from "./data.js?v=3";

const modules=new Map();

// gzip is used for the lazily loaded Go runtime; other artifacts are raw WASM.
// Accept already-decoded content as well, e.g. a web server with gzip encoding.
export async function decodeWasm(bytes){
  const first=new Uint8Array(bytes,0,Math.min(bytes.byteLength,2));
  if(first[0]!==0x1f||first[1]!==0x8b)return bytes;
  if(typeof DecompressionStream==="undefined")throw new Error("This browser cannot decompress the Go module");
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}
async function fetchBytes(name){
  const url=new URL(name+"?v=3",import.meta.url);
  // Node (the parity tests) reads local files; browsers fetch them.
  if(url.protocol==="file:"){
    const {readFile}=await import("node:fs/promises");
    url.search="";
    return new Uint8Array(await readFile(url)).buffer;
  }
  const response=await fetch(url);
  if(!response.ok) throw new Error("Module download failed");
  return response.arrayBuffer();
}
async function compile(info){
  return WebAssembly.compile(await decodeWasm(await fetchBytes(info.file)));
}
let python;
async function loadPython(){
  const {loadMicroPython}=await import("./micropython.mjs?v=3");
  const url=new URL("./micropython.wasm",import.meta.url);
  const runtime=await loadMicroPython({
    // Room for one million commuters; reused by every Python engine.
    heapsize:48*1024*1024,
    url:url.protocol==="file:"?decodeURIComponent(url.pathname):url.href+"?v=3",
  });
  const source=new TextDecoder().decode(await fetchBytes("kernel.py"));
  runtime.runPython(source);
  return runtime;
}
export async function loadModule(id) {
  const info=ENGINES.find(x=>x.id===id);
  if(!info) throw new Error("Unknown engine");
  if(info.abi==="js") return null;
  if(info.abi==="python"){
    if(!python){python=loadPython();python.catch(()=>{python=undefined;});}
    return python;
  }
  if(!modules.has(id)){
    // TeaVM's loader takes the module bytes and compiles them itself.
    const promise=info.abi==="java"?fetchBytes(info.file):compile(info);
    modules.set(id,promise);
    promise.catch(()=>modules.delete(id));
  }
  return modules.get(id);
}

// Each build returns {memory(), addresses, step()}: the host then reads and
// writes the same five buffers in place, whatever the language.
async function linear(id,module,sizes){
  const wasi=id==="go"?(await import("./wasi.js?v=3")).makeWasi():null;
  const e=(await WebAssembly.instantiate(module,wasi?wasi.imports:{})).exports;
  if(!(e.memory instanceof WebAssembly.Memory)||typeof e.step!=="function") throw new Error("Unsupported module ABI");
  if(wasi){wasi.bind(e.memory);e._initialize();}
  e.__wasm_call_ctors?.();
  const bytes=sizes.reduce((a,b)=>a+b,0)*4;
  let base,dispose;
  if(id==="blood"){
    base=e.blood_alloc(bytes,16)>>>0;
    if(!base) throw new Error("Memory allocation failed");
    dispose=()=>e.blood_free(base,bytes);
  }else if(id==="virgil"){
    // Virgil fixes its memory size at build time (-heap-size) and keeps nothing
    // of its own in it, so the buffers start near the bottom.
    base=1024;
    if(base+bytes>e.memory.buffer.byteLength)throw new Error("Memory allocation failed");
  }else if(typeof e.reserve==="function"){
    base=e.reserve(bytes)>>>0;
    if(!base)throw new Error("Memory allocation failed");
  }else{
    base=e.__heap_base?Math.ceil(Number(e.__heap_base.value)/16)*16:e.memory.buffer.byteLength;
    const pages=Math.ceil((base+bytes-e.memory.buffer.byteLength)/65536);
    if(pages>0)e.memory.grow(pages);
  }
  const addresses=[];
  let next=base;
  for(const size of sizes){addresses.push(next);next+=size*4;}
  const [a,b,c,d,out]=addresses,[n,,,t]=sizes;
  return {memory:()=>e.memory.buffer,addresses,dispose,step:()=>e.step(a,n,b,n,c,n,d,t,out,n*2)};
}
async function wax(module,sizes){
  const e=(await WebAssembly.instantiate(module,{console:{log(){}}})).exports;
  // A Wax array is a pointer to [data, length, capacity].
  let at=e.mem.buffer.byteLength;
  const bytes=sizes.reduce((a,b)=>a+b,0)*4+sizes.length*12;
  e.mem.grow(Math.ceil(bytes/65536));
  const headers=[],addresses=[];
  let data=at+sizes.length*12;
  for(const size of sizes){
    new Uint32Array(e.mem.buffer,at,3).set([data,size,size]);
    headers.push(at);addresses.push(data);at+=12;data+=size*4;
  }
  return {memory:()=>e.mem.buffer,addresses,step:()=>e.step(...headers)};
}
async function java(bytes,sizes){
  const {load}=await import("./java-runtime.js?v=3");
  // Our own Memory, so the host can view the buffers Java works on.
  const memory=new WebAssembly.Memory({initial:64,maximum:1024});
  const teavm=await load(new Uint8Array(bytes),{memory:{external:memory,maxSize:64*1024*1024}});
  const n=sizes[0],total=sizes.reduce((a,b)=>a+b,0)*4;
  let base=teavm.exports.reserve(total);
  const addresses=[];
  for(const size of sizes){addresses.push(base);base+=size*4;}
  const [a,b,c,d,out]=addresses;
  return {memory:()=>memory.buffer,addresses,step:()=>teavm.exports.step(a,n,b,c,d,out)};
}
async function micropython(runtime,sizes){
  const reserve=runtime.globals.get("reserve"),step=runtime.globals.get("step");
  const addresses=String(reserve(sizes[0],sizes[3])).split(",").map(Number);
  return {memory:()=>runtime._module.HEAPU8.buffer,addresses,step:()=>step()};
}

export async function makeEngine(id,input,module=undefined) {
  const n=input.count,t=input.table.length,info=ENGINES.find(x=>x.id===id);
  const sizes=[n,n,n,t,2*n];
  let route,phase,speed,table,positions,build,refresh=()=>{};
  if(info?.abi==="js"){
    route=new Uint32Array(n); phase=new Uint32Array(n); speed=new Uint32Array(n);
    table=new Int32Array(t); positions=new Float32Array(n*2);
    build={step:()=>step(route,phase,speed,table,positions,n)};
  }else{
    const loaded=module||await loadModule(id);
    build=info.abi==="java"?await java(loaded,sizes)
      :info.abi==="python"?await micropython(loaded,sizes)
      :info.abi==="wax"?await wax(loaded,sizes)
      :await linear(id,loaded,sizes);
    let buffer;
    refresh=()=>{
      if(buffer===build.memory())return;
      buffer=build.memory();
      const [a,b,c,d,out]=build.addresses;
      route=new Uint32Array(buffer,a,n);
      phase=new Uint32Array(buffer,b,n);
      speed=new Uint32Array(buffer,c,n);
      table=new Int32Array(buffer,d,t);
      positions=new Float32Array(buffer,out,2*n);
    };
    refresh();
  }
  const reset=(source=input)=>{
    refresh();
    route.set(source.route);phase.set(source.phase);speed.set(source.speed);table.set(source.table);
    positions.fill(0);
  };
  reset();
  // Exactly one batched JS-to-engine call per step. Refreshing the output view
  // is deliberately outside timed calls, for every implementation.
  return {step:build.step,reset,dispose:build.dispose||(()=>{}),get phase(){refresh();return phase;},get positions(){refresh();return positions;}};
}

export function matches(engine,oracle) {
  const a=engine.phase,b=oracle.phase,c=engine.positions,d=oracle.positions;
  if(a.length!==b.length||c.length!==d.length)return false;
  for(let i=0;i<a.length;i++) if(a[i]!==b[i])return false;
  for(let i=0;i<c.length;i++) if(c[i]!==d[i])return false;
  return true;
}
export async function verify(id,input,module){
  const engine=await makeEngine(id,input,module);
  try{
    for(let i=0;i<5;i++)engine.step();
    return matches(engine,expected(input,5));
  }finally{engine.dispose();}
}
