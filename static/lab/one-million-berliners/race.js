import {makeInput,expected,ENGINES,VERSION,MAX} from "./data.js?v=1";
import {makeEngine,loadModule,matches} from "./engine.js?v=1";

const median=a=>quantile(a,0.5);
function quantile(a,q){
  const values=[...a].sort((a,b)=>a-b), i=(values.length-1)*q, j=Math.floor(i);
  return values[j]+(values[Math.min(j+1,values.length-1)]-values[j])*(i-j);
}
const progress=(message,done=0,total=0)=>postMessage({type:"progress",message,done,total});
const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
const budget=29000;
function timed(engine,ticks){
  const start=performance.now();
  for(let i=0;i<ticks;i++)engine.step();
  return performance.now()-start;
}

self.onmessage=async({data})=>{
  const started=performance.now(), count=data.count;
  if(!Number.isInteger(count)||count<1||count>MAX)return;
  const valid=[], unavailable=[];
  const overBudget=()=>{if(performance.now()-started>budget)throw new Error("Race timed out. Try fewer commuters.");};
  try{
    const input=makeInput(count), check=expected(input,5);
    // Warm up and calibrate each actual module, validating identical output.
    for(const info of ENGINES){
      progress("Preparing "+info.name+"…");
      let engine;
      try{
        const module=await loadModule(info.id);
        engine=await makeEngine(info.id,input,module);
        for(let i=0;i<5;i++)engine.step();
        if(!matches(engine,check))throw new Error("Output differs from the reference");
        // Adaptive warmup, outside every reported trial.
        let elapsed=0, ticks=0;
        while(elapsed<120&&ticks<2048){
          const batch=Math.min(16,2048-ticks);
          elapsed+=timed(engine,batch);
          ticks+=batch;
          overBudget();
        }
        const pilot=Math.max(elapsed/ticks,0.001);
        valid.push({info,module,pilot,samples:[],bytes:null});
      }catch(error){unavailable.push({id:info.id,name:info.name,reason:String(error.message||error)});}
      finally{engine?.dispose();}
      await pause();
      overBudget();
    }
    if(valid.length<2)throw new Error("At least two correct implementations are needed to race.");
    const fastest=Math.min(...valid.map(x=>x.pilot)),slowest=Math.max(...valid.map(x=>x.pilot));
    // Same exact tick count for every trial; cap slow batches; allow small workloads
    // sufficient timer resolution rather than comparing one sub-millisecond call.
    const ticks=Math.max(1,Math.min(4096,Math.ceil(45/fastest),Math.floor(260/slowest)||1));
    const oracle=expected(input,ticks);
    const orders=valid.length===3?[[0,1,2],[1,2,0],[2,0,1],[2,1,0],[1,0,2],[0,2,1]]:
       [[0,1],[1,0],[0,1],[1,0],[0,1],[1,0]];
    const total=orders.length*valid.length;
    let done=0;
    // Keep each engine resident between trials so WASM instantiation and JS
    // optimisation are not repeatedly cold. Reset all buffers before timing.
    try{
      for(const entry of valid)entry.engine=await makeEngine(entry.info.id,input,entry.module);
      // Warm the actual resident instances (as opposed to the pilots).
      for(const entry of valid){
        entry.engine.reset();
        timed(entry.engine,Math.max(1,Math.min(ticks,Math.ceil(100/entry.pilot))));
      }
      for(const order of orders){
        for(const index of order){
          const entry=valid[index];
          overBudget();
          progress("Racing "+entry.info.name+"…",done,total);
          entry.engine.reset();
          const elapsed=timed(entry.engine,ticks);
          if(!matches(entry.engine,oracle))throw new Error(entry.info.name+" failed output validation. No ranking reported.");
          entry.samples.push(elapsed/ticks);
          done++;
          await pause();
        }
      }
      const rows=valid.map(({info,samples})=>({id:info.id,name:info.name,target:info.target,samples,
        median:median(samples),q1:quantile(samples,.25),q3:quantile(samples,.75)})).sort((a,b)=>a.median-b.median);
      const precision=rows.some(row=>row.median*ticks<5||row.median<=0);
      const unstable=rows.some(row=>row.q3-row.q1>row.median*.5);
      const top=rows[0];
      const contenders=rows.filter(row=>row===top||row.median<=top.median*1.05||row.q1<=top.q3);
      postMessage({type:"result",version:VERSION,count,ticks,rows,unavailable,
        inconclusive:precision||unstable,
        reason:precision?"Timing resolution was too low.":unstable?"The timings varied too much.":"",
        leaders:contenders.map(row=>row.id)});
    }finally{for(const entry of valid)entry.engine?.dispose();}
  }catch(error){postMessage({type:"error",message:String(error.message||error)});}
};
