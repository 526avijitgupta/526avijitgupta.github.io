import {makeInput,expected,ENGINES,VERSION,MAX} from "./data.js?v=2";
import {makeEngine,loadModule,matches} from "./engine.js?v=2";

const median=a=>quantile(a,0.5);
function quantile(a,q){
  const values=[...a].sort((a,b)=>a-b), i=(values.length-1)*q, j=Math.floor(i);
  return values[j]+(values[Math.min(j+1,values.length-1)]-values[j])*(i-j);
}
const progress=(message,done=0,total=0)=>postMessage({type:"progress",message,done,total});
const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
const budget=48000;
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
    // Warm up each actual module and measure pilots outside reported trials.
    for(const info of ENGINES){
      progress("Preparing "+info.name+"…");
      let engine;
      try{
        const module=await loadModule(info.id);
        engine=await makeEngine(info.id,input,module);
        for(let i=0;i<5;i++)engine.step();
        if(!matches(engine,check))throw new Error("Output differs from the reference");
        let elapsed=0, ticks=0;
        while(elapsed<120&&ticks<2048){
          const batch=Math.min(16,2048-ticks);
          elapsed+=timed(engine,batch);
          ticks+=batch;
          overBudget();
        }
        // Calibrate after initial JIT warm-up, equal timing protocol.
        const pilot=Math.max(timed(engine,Math.max(1,Math.min(64,ticks)))/Math.max(1,Math.min(64,ticks)),0.001);
        valid.push({info,module,pilot,samples:[]});
      }catch(error){unavailable.push({id:info.id,name:info.name,reason:String(error.message||error)});}
      finally{engine?.dispose();engine=null;}
      await pause();
      overBudget();
    }
    if(valid.length<2)throw new Error("At least two correct implementations are needed to race.");
    const fastest=Math.min(...valid.map(x=>x.pilot)),slowest=Math.max(...valid.map(x=>x.pilot));
    // One fixed tick count per trial shared by all engines. Bound slow batches
    // and avoid comparing a single sub-millisecond call.
    const ticks=Math.max(1,Math.min(4096,Math.ceil(28/fastest),Math.floor(150/slowest)||1));
    const oracle=expected(input,ticks);
    const rounds=Math.max(6,valid.length);
    // Rotate order; with eight (or seven) engines each occupies every position once.
    const orders=Array.from({length:rounds},(_,r)=>
      Array.from({length:valid.length},(_,i)=>(i+r)%valid.length));
    const total=orders.length*valid.length;
    let done=0;
    for(const order of orders){
      for(const index of order){
        const entry=valid[index];
        overBudget();
        progress("Racing "+entry.info.name+"…",done,total);
        // Keep only one full workload resident, important on mobile with 8
        // languages. Re-instantiation, warm-up, reset and validation are untimed.
        let engine;
        try{
          engine=await makeEngine(entry.info.id,input,entry.module);
          // Warm the actual instance before every trial, including WASM tier-up.
          timed(engine,Math.max(1,Math.min(2048,Math.ceil(55/entry.pilot))));
          engine.reset();
          const elapsed=timed(engine,ticks);
          if(!matches(engine,oracle))throw new Error(entry.info.name+" failed output validation. No ranking reported.");
          entry.samples.push(elapsed/ticks);
        }finally{engine?.dispose();engine=null;}
        done++;
        await pause();
      }
    }
    const rows=valid.map(({info,samples})=>{
      const med=median(samples), q1=quantile(samples,.25),q3=quantile(samples,.75);
      return {id:info.id,name:info.name,target:info.target,samples,median:med,q1,q3,
        unreliable:med*ticks<5||med<=0||q3-q1>med*.5};
    }).sort((a,b)=>a.median-b.median);
    const top=rows[0];
    const contenders=rows.filter(row=>row===top||row.median<=top.median*1.05||row.q1<=top.q3);
    const inconclusive=contenders.some(r=>r.unreliable);
    postMessage({type:"result",version:VERSION,count,ticks,rounds,rows,unavailable,
      inconclusive,reason:inconclusive?"Leading timings were too variable or below reliable timer resolution.":"",
      leaders:contenders.map(row=>row.id)});
  }catch(error){postMessage({type:"error",message:String(error.message||error)});}
};
