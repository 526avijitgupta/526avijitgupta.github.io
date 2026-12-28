import {COUNTS,ENGINES,messages,makeInput,VERSION,SEED} from "./data.js?v=3";
import {makeEngine} from "./engine.js?v=3";
import {createRenderer} from "./renderer.js?v=3";

const $=id=>document.getElementById(id);
const fmt=new Intl.NumberFormat("en-US");
const ms=n=>n<.1?n.toFixed(3):n<10?n.toFixed(2):n.toFixed(1);
const choices=$("engine-choices");
for(const info of ENGINES){
  const label=document.createElement("label"),input=document.createElement("input"),card=document.createElement("span");
  input.type="radio";input.name="engine";input.value=info.id;input.checked=info.id==="js";
  const name=document.createElement("strong"),target=document.createElement("small");
  name.textContent=info.name;target.textContent=info.target;
  card.append(name,target);label.append(input,card);choices.append(label);
}
const radio=[...document.querySelectorAll('input[name="engine"]')];
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
// Live animation runs on the main thread, so slow engines stop here.
const LIVE_LIMIT=25000;
const infoOf=id=>ENGINES.find(x=>x.id===id);
// An explanation the graphics fallback message must not overwrite.
let liveNote="";
const names=list=>new Intl.ListFormat("en-GB",{type:"conjunction"}).format(list);
$("race").querySelector("span").textContent="Race all "+ENGINES.length+" languages";
let selected="js",index=0,count=COUNTS[0],engine=null,engineCount=0,engineId=null;
let paused=reduced.matches,loading=false,racing=false,worker=null,workerTimer=null,serial=0,debounce=null;
let frameId=0,last=0,windowStart=0,frames=0,steps=0,stepTime=0,acc=0,slowFrames=0,result=null;
let raceBtn=$("race"), notice=$("notice"), raceError=$("race-error");
let failedEngines=new Set();
let visible=true,buildInfo=[],versionWarning="";

function say(el,text){el.textContent=text;el.hidden=!text;}
function metric(el,value,unit){
  const small=document.createElement("small");small.textContent=unit;
  el.replaceChildren(document.createTextNode(value+" "),small);
}
function getCount(){
  const url=new URL(location.href);
  if(url.searchParams.get("v")&&url.searchParams.get("v")!==VERSION){
    versionWarning="This challenge used another benchmark version. Running the current version instead.";
  }
  const i=COUNTS.indexOf(Number(url.searchParams.get("n")));
  return i>=0?i:0;
}
index=getCount();count=COUNTS[index];

function setPausedLabel(){
  const effective=paused||!renderer.available||racing||loading;
  document.querySelector(".city").dataset.paused=String(effective);
  $("pause").setAttribute("aria-pressed",String(paused));
  $("pause").setAttribute("aria-label",paused?"Resume simulation":"Pause simulation");
  $("pause-label").textContent=paused?"Play":"Pause";
  $("pause-symbol").setAttribute("d",paused?"M7 4l9 6-9 6z":"M7 5v10M13 5v10");
  document.querySelector(".map-note").textContent=renderer.mode==="sampled"?"Sampled display · full simulation":"Schematic Berlin";
  $("live-label").textContent=racing?"Benchmark running":loading?"Preparing":!renderer.available?"Map only":paused?"Paused":visible?(renderer.mode==="sampled"?"Live · sampled":"Live simulation"):"Off-screen";
}
const renderer=createRenderer($("map"),$("particles"),$("markers"),()=>{
  setPausedLabel();say(notice,liveNote||"Graphics simplified to keep the animation moving. Every commuter is still simulated.");
  syncControls();
});

function syncControls(){
  $("population-slider").disabled=racing;
  $("million").disabled=racing||index===COUNTS.length-1;
  radio.forEach(r=>{r.disabled=racing||failedEngines.has(r.value);r.checked=r.value===selected;});
  $("pause").disabled=racing||loading||!renderer.available;
  raceBtn.disabled=loading||racing;
  $("retry").disabled=loading||racing;
  if(racing)raceBtn.hidden=true;else raceBtn.hidden=false;
  setPausedLabel();
}
function updateCount(){
  $("population").textContent=fmt.format(count);
  $("mood").textContent=messages.find(([max])=>count<max)[1];
  $("population-slider").value=String(index);
  $("population-slider").setAttribute("aria-valuetext",fmt.format(count)+" commuters");
  $("population-slider").style.setProperty("--fill",100*index/(COUNTS.length-1)+"%");
}
function stopFrames(){
  if(frameId)cancelAnimationFrame(frameId);
  frameId=0;last=windowStart=frames=steps=stepTime=acc=slowFrames=0;
  metric($("fps"),"—","FPS");metric($("step"),"—","ms");
}
function draw(){
  if(engine&&renderer.available)renderer.draw(engine.positions,engineCount);
}
function animate(now){
  frameId=0;
  if(paused||loading||racing||document.hidden||!visible||!engine||!renderer.available)return;
  if(!last){last=now;windowStart=now;}
  // A slow engine takes one step per frame at most, so input stays responsive.
  const slow=infoOf(engineId).slow;
  const elapsed=now-last;last=now;acc=Math.min(acc+elapsed,(slow?1:2)*1000/60);
  try{
    while(acc>=1000/60){
      const start=performance.now();engine.step();stepTime+=performance.now()-start;
      steps++;acc-=1000/60;
    }
    draw();frames++;
  }catch(error){
    paused=true;stopFrames();say(notice,"Simulation stopped. Try a smaller population or run the benchmark.");syncControls();return;
  }
  if(now-windowStart>=600){
    metric($("fps"),String(Math.round(frames*1000/(now-windowStart))),"FPS");
    metric($("step"),steps?ms(stepTime/steps):"—","ms");
    frames=steps=stepTime=0;windowStart=now;
  }
  slowFrames=elapsed>250?slowFrames+1:Math.max(0,slowFrames-1);
  if(slowFrames>=3){
    if(!slow&&renderer.degrade()){slowFrames=0;frameId=requestAnimationFrame(animate);return;}
    paused=true;stopFrames();say(notice,"This population is too slow for smooth animation on your device. Try fewer commuters, or run the render-free race.");syncControls();return;
  }
  frameId=requestAnimationFrame(animate);
}
function startFrames(){
  if(!frameId&&!paused&&!loading&&!racing&&!document.hidden&&visible&&engine&&renderer.available)frameId=requestAnimationFrame(animate);
}

async function switchEngine(){
  let fallback="";
  const wanted=infoOf(selected);
  if(wanted.slow&&count>LIVE_LIMIT){
    fallback=wanted.name+" is too slow to animate more than "+fmt.format(LIVE_LIMIT)+" commuters live, so this is TypeScript. The race still tries it with everyone.";
    selected="js";
  }
  liveNote=fallback;
  const token=++serial,id=selected,n=count;
  loading=true;stopFrames();syncControls();
  // Give the browser a paint before potentially allocating a large workload.
  await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
  if(token!==serial)return;
  let next;
  try{
    next=await makeEngine(id,makeInput(n));
    next.step();
    if(token!==serial){next.dispose();return;}
    engine?.dispose();engine=next;engineCount=n;engineId=id;next=null;
    if(renderer.available){
      draw();
      say(notice,fallback||versionWarning||(renderer.mode==="sampled"?"Your browser is using a lighter map display; every commuter is still simulated.":""));
      versionWarning="";
    }
    else say(notice,"Live graphics aren't available here. The language race still works without WebGL.");
  }catch(error){
    next?.dispose();
    if(token!==serial)return;
    if(id!==engineId&&id!=="js"&&n<=25000)failedEngines.add(id);
    if(engine){
      selected=engineId;count=engineCount;index=COUNTS.indexOf(count);updateCount();
    }else if(n>COUNTS[0]){
      selected="js";index=0;count=COUNTS[0];updateCount();
      switchEngine();return;
    }
    say(notice,"Couldn't prepare "+ENGINES.find(x=>x.id===id).name+" at this population. Try fewer commuters or another language.");
  }finally{
    if(token===serial){loading=false;syncControls();startFrames();}
  }
}
function selectIndex(i,immediate=false){
  if(racing)return;
  i=Math.max(0,Math.min(COUNTS.length-1,i));
  if(i===index&&!loading)return;
  clearTimeout(debounce);
  index=i;count=COUNTS[index];updateCount();
  // Stop the old workload as soon as the displayed count changes.
  ++serial;loading=true;stopFrames();syncControls();
  if(immediate)switchEngine();else debounce=setTimeout(switchEngine,110);
}
$("population-slider").addEventListener("input",e=>selectIndex(Number(e.target.value)));
$("million").addEventListener("click",()=>selectIndex(COUNTS.length-1,true));
for(const r of radio)r.addEventListener("change",()=>{
  if(!r.checked||racing)return;
  clearTimeout(debounce);selected=r.value;switchEngine();
});
$("pause").addEventListener("click",()=>{
  paused=!paused;syncControls();
  if(paused)stopFrames();else startFrames();
});
reduced.addEventListener?.("change",e=>{if(e.matches){paused=true;stopFrames();syncControls();}});

const resize=()=>{renderer.resize();draw();};
new ResizeObserver(resize).observe($("map"));
document.fonts?.ready.then(resize);
if("IntersectionObserver" in window){
  new IntersectionObserver(entries=>{
    visible=entries[0].isIntersecting;
    if(!visible)stopFrames();else startFrames();
    setPausedLabel();
  }).observe($("map"));
}
document.addEventListener("visibilitychange",()=>{
  if(document.hidden){stopFrames();if(racing)finishRace("Race interrupted because the page was hidden. Please retry.");}
  else startFrames();
});

function finishRace(error=""){
  worker?.terminate();worker=null;clearTimeout(workerTimer);
  racing=false;$("running").hidden=true;
  syncControls();startFrames();
  say(raceError,error);
  if(error)raceBtn.focus({preventScroll:true});
}
function startRace(){
  if(racing||loading)return;
  result=null;$("results").hidden=true;say($("share-status"),"");$("share-text").hidden=true;
  say(raceError,"");racing=true;stopFrames();syncControls();
  $("running").hidden=false;$("race-status").textContent="Preparing the race…";
  $("progress").removeAttribute("value");$("progress-value").textContent="";
  try{
    worker=new Worker(new URL("./race.js?v=3",import.meta.url),{type:"module"});
    workerTimer=setTimeout(()=>finishRace("Race timed out. Try fewer commuters."),50000);
    worker.onmessage=({data})=>{
      if(!racing)return;
      if(data.type==="progress"){
        $("race-status").textContent=data.message;
        if(data.total){
          $("progress").max=data.total;$("progress").value=data.done;
          $("progress-value").textContent=data.done+"/"+data.total;
        }else $("progress").removeAttribute("value");
      }else if(data.type==="error"){finishRace(data.message);}
      else if(data.type==="result"){finishRace();showResult(data);}
    };
    worker.onerror=()=>finishRace("The benchmark worker failed. Try again with fewer commuters.");
    worker.postMessage({count});
    $("cancel").focus({preventScroll:true});
  }catch(error){finishRace("This browser could not start a benchmark worker. Try another browser.");}
}
raceBtn.addEventListener("click",startRace);
$("retry").addEventListener("click",startRace);
$("cancel").addEventListener("click",()=>finishRace("Race cancelled."));

function showResult(data){
  result=data;
  const byTime=data.rows[0];
  const leaders=data.rows.filter(r=>data.leaders.includes(r.id));
  $("result-count").textContent=fmt.format(data.count);
  if(data.inconclusive){
    $("result-title").textContent="No clear result";
    $("result-desc").textContent=data.reason+" Try racing again.";
  }else if(leaders.length>1){
    $("result-title").textContent="Too close to call";
    $("result-desc").textContent=names(leaders.map(r=>r.name))+" were practically tied on this device.";
  }else{
    $("result-title").textContent=byTime.name+" took the lead";
    $("result-desc").textContent="Fastest for this workload on your device.";
  }
  const rows=$("result-rows");rows.replaceChildren();
  // Interpreted Python would flatten every other bar, so it sits off the scale.
  const max=Math.max(...data.rows.filter(r=>!infoOf(r.id).slow).map(r=>r.median),.001);
  for(const row of data.rows){
    const li=document.createElement("li");li.className="result-row";
    const name=document.createElement("div");name.className="result-name";name.textContent=row.name;
    const target=document.createElement("small");target.textContent=row.target;name.append(target);
    const time=document.createElement("div");time.className="result-time";
    const link=document.createElement("a");link.href="#method";link.textContent=ms(row.median)+" ms";time.append(link);
    const range=document.createElement("small");range.textContent=ms(row.q1)+"–"+ms(row.q3)+" ms"+(row.unreliable?" · variable":"");time.append(range);
    const track=document.createElement("div");track.className="result-bar";track.setAttribute("aria-hidden","true");
    const fill=document.createElement("span");fill.style.width=Math.min(100,Math.max(0,100*row.median/max))+"%";
    if(row.median>max){
      const factor=Math.round(row.median/byTime.median);
      range.textContent+=" · "+fmt.format(factor)+"× the leader, bar cut off";
    }track.append(fill);
    li.append(name,time,track);rows.append(li);
  }
  if(data.unavailable.length){
    const li=document.createElement("li");li.className="result-foot";
    li.textContent=data.unavailable.map(r=>r.name+": unavailable ("+r.reason+")").join(". ");rows.append(li);
  }
  $("result-foot").textContent="Shorter bars = faster. Range = middle half of trials.";
  $("results").hidden=false;
  $("result-title").focus({preventScroll:true});
  $("results").scrollIntoView({block:"start",behavior:reduced.matches?"auto":"smooth"});
}
function shareMessage(){
  const url=new URL(location.href);url.search="";url.hash="";
  url.searchParams.set("n",result.count);url.searchParams.set("v",VERSION);
  const title="I raced "+result.rows.length+" programming languages with "+fmt.format(result.count)+" Berlin commuters.";
  const times=result.rows.map(row=>row.name+" ("+row.target+"): "+ms(row.median)+" ms").join("\n");
  const takeaway=result.inconclusive?"No clear result.":result.leaders.length>1?"Practical tie: "+result.rows.filter(r=>result.leaders.includes(r.id)).map(r=>r.name).join(", "):result.rows[0].name+" was fastest on my device.";
  return {title:"1 Million Berliners",text:title+"\n"+times+"\n"+takeaway+"\nCan your device beat mine?",url:url.href};
}
$("share").addEventListener("click",async()=>{
  if(!result)return;
  const share=shareMessage();
  if(navigator.share){try{await navigator.share(share);return;}catch(error){if(error.name==="AbortError")return;}}
  const text=share.text+"\n"+share.url;
  if(navigator.clipboard){
    try{await navigator.clipboard.writeText(text);say($("share-status"),"Result and challenge link copied.");return;}catch(_){}
  }
  $("share-text").value=text;$("share-text").hidden=false;$("share-text").focus();$("share-text").select();
  say($("share-status"),"Copy the selected result and challenge link.");
});
$("save-data").addEventListener("click",()=>{
  if(!result)return;
  const report={...result,seed:SEED,recordedAt:new Date().toISOString(),browser:navigator.userAgent,
    builds:buildInfo,scope:"Render-free browser simulation; not a native language benchmark"};
  const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)+"\n"],{type:"application/json"}));
  const link=document.createElement("a");link.href=url;link.download="berliners-"+result.count+"-v"+VERSION+".json";
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
document.querySelectorAll('a[href="#method"]').forEach(a=>a.addEventListener("click",()=>{$("method").open=true;}));
document.addEventListener("click",event=>{if(event.target.closest('a[href="#method"]'))$("method").open=true;});

updateCount();renderer.resize();syncControls();
switchEngine();
fetch(new URL("./builds.json?v=3",import.meta.url)).then(r=>r.ok?r.json():null).then(builds=>{
  if(!builds)return;
  buildInfo=builds.engines;
  const ul=$("builds");ul.replaceChildren();
  for(const entry of builds.engines){
    const li=document.createElement("li");
    const strong=document.createElement("strong");strong.textContent=entry.name;
    const adapter=entry.adapterRaw?" + "+fmt.format(entry.adapterRaw)+" B runtime or host code ("+fmt.format(entry.adapterGzip)+" B gzip)":"";
    li.append(strong,document.createTextNode(" "+entry.compiler+" · "+fmt.format(entry.raw)+" B raw / "+fmt.format(entry.gzip)+" B gzip"+adapter+". "+entry.flags));
    ul.append(li);
  }
}).catch(()=>{});
