import {step} from "./reference.js?v=1";
import {ENGINES, expected} from "./data.js?v=1";

const modules=new Map();
export async function loadModule(id) {
  if(id==="js") return null;
  if(!modules.has(id)){
    const info=ENGINES.find(x=>x.id===id);
    if(!info?.file) throw new Error("Unknown engine");
    const promise=fetch(new URL(info.file+"?v=1",import.meta.url)).then(async response=>{
      if(!response.ok) throw new Error("Module download failed");
      return WebAssembly.compile(await response.arrayBuffer());
    });
    modules.set(id,promise);
    promise.catch(()=>modules.delete(id));
  }
  return modules.get(id);
}

export async function makeEngine(id,input,module=undefined) {
  const n=input.count,t=input.table.length;
  let route,phase,speed,table,positions,advance,close=()=>{};
  if(id==="js"){
    route=new Uint32Array(n); phase=new Uint32Array(n); speed=new Uint32Array(n);
    table=new Int32Array(t); positions=new Float32Array(n*2);
    advance=()=>step(route,phase,speed,table,positions,n);
  }else{
    const compiled=module||await loadModule(id);
    const inst=await WebAssembly.instantiate(compiled,{});
    const e=inst.exports;
    if(!(e.memory instanceof WebAssembly.Memory)||typeof e.step!=="function") throw new Error("Unsupported module ABI");
    e.__wasm_call_ctors?.();
    const bytes=(5*n+t)*4;
    let base;
    if(id==="blood"){
      base=e.blood_alloc(bytes,16)>>>0;
      if(!base) throw new Error("Memory allocation failed");
      close=()=>e.blood_free(base,bytes);
    }else{
      base=Math.ceil(Number(e.__heap_base.value)/16)*16;
      const pages=Math.ceil((base+bytes-e.memory.buffer.byteLength)/65536);
      if(pages>0) e.memory.grow(pages);
    }
    const ap=base,bp=ap+4*n,cp=bp+4*n,dp=cp+4*n,ep=dp+4*t;
    let buffer;
    const views=()=>{
      if(buffer===e.memory.buffer)return;
      buffer=e.memory.buffer;
      route=new Uint32Array(buffer,ap,n);
      phase=new Uint32Array(buffer,bp,n);
      speed=new Uint32Array(buffer,cp,n);
      table=new Int32Array(buffer,dp,t);
      positions=new Float32Array(buffer,ep,2*n);
    };
    views();
    advance=()=>{
      e.step(ap,n,bp,n,cp,n,dp,t,ep,n*2);
      views();
    };
  }
  const reset=(source=input)=>{
    route.set(source.route);phase.set(source.phase);speed.set(source.speed);table.set(source.table);
    positions.fill(0);
  };
  reset();
  return {step:advance,reset,dispose:close,get phase(){return phase;},get positions(){return positions;}};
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
