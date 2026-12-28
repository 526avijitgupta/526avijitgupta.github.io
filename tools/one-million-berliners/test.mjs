import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {makeInput, expected, MAX, COUNTS, ROUTE_COUNT, ROUTES} from "../../static/lab/one-million-berliners/data.js";
import {makeEngine, matches} from "../../static/lab/one-million-berliners/engine.js";
const root=new URL("../../static/lab/one-million-berliners/",import.meta.url);
const ids=["js","rust","blood"];
const modules=new Map();
for(const id of ids.slice(1)){
  modules.set(id,await WebAssembly.compile(await readFile(new URL(id+".wasm",root))));
  assert.deepEqual(WebAssembly.Module.imports(modules.get(id)),[],"standalone WASM, no host imports");
}
test("baked routes and seeded workload bounds",()=>{
  assert.equal(ROUTES.length,ROUTE_COUNT*512);
  assert.ok(ROUTES.every(x=>Number.isInteger(x)&&x>=0&&x<=16384));
  assert.equal(COUNTS.at(-1),MAX);
  const a=makeInput(10000),b=makeInput(25000);
  for(const key of ["route","phase","speed"])assert.deepEqual(a[key],b[key].slice(0,10000));
  assert.throws(()=>makeInput(MAX+1));
});
for(const id of ids){
  test(id+" — boundary phases, signed interpolation and repeated reset",async()=>{
    const input=makeInput(512,5);
    for(let i=0;i<512;i++){input.phase[i]=65535-i;input.speed[i]=1+i%51;input.route[i]=i%ROUTE_COUNT;}
    const engine=await makeEngine(id,input,modules.get(id));
    try{
      for(const ticks of [1,5,1000]){
        engine.reset();
        for(let i=0;i<ticks;i++)engine.step();
        assert.ok(matches(engine,expected(input,ticks)),id+" diverged after "+ticks+" ticks");
      }
    }finally{engine.dispose();}
  });
  test(id+" — complete one-million-commuter output and phases",async()=>{
    const input=makeInput(MAX,0x1234abcd);
    const engine=await makeEngine(id,input,modules.get(id));
    try{
      for(let i=0;i<20;i++)engine.step();
      assert.equal(engine.positions.length,MAX*2);
      assert.ok(matches(engine,expected(input,20)));
    }finally{engine.dispose();}
  });
}
