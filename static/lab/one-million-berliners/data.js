import {ROUTES} from "./routes.js?v=3";
// Synthetic, original Berlin-inspired geography. These are not real rail routes.
export const VERSION = "3";
export const SEED = 0x0b3e110;
export const MAX = 1_000_000;
export const COUNTS = [10000, 25000, 50000, 100000, 150000, 250000, 350000, 500000, 650000, 800000, 1000000];
// abi: how the host hands the shared buffers to each build (see engine.js).
// slow: too slow to animate large crowds, and raced with fewer repeats.
export const ENGINES = [
  { id: "js", name: "TypeScript", target: "JavaScript", abi: "js" },
  { id: "rust", name: "Rust", target: "WASM", abi: "linear", file: "rust.wasm" },
  { id: "blood", name: "Blood", target: "WASM", abi: "linear", file: "blood.wasm" },
  { id: "java", name: "Java", target: "TeaVM · WASM GC", abi: "java", file: "java.wasm" },
  { id: "python", name: "Python", target: "MicroPython", abi: "python", file: "micropython.wasm", slow: true },
  { id: "c", name: "C", target: "WASM", abi: "linear", file: "c.wasm" },
  { id: "zig", name: "Zig", target: "WASM", abi: "linear", file: "zig.wasm" },
  { id: "go", name: "Go", target: "WASM · WASI", abi: "linear", file: "go.wasm.gz" },
  { id: "virgil", name: "Virgil", target: "WASM", abi: "linear", file: "virgil.wasm" },
  { id: "wax", name: "Wax", target: "WASM", abi: "wax", file: "wax.wasm" },
];
export const messages = [
  [100000, "Sunday morning in Berlin."],
  [250000, "A regular Monday."],
  [500000, "Everybody's going to the office."],
  [1000000, "Ersatzverkehr incoming."],
  [Infinity, "BVG would like a word."],
];

// Coordinates in a deliberately schematic 1000 × 580 city.
const ring = [[295,105],[420,70],[580,78],[737,140],[811,249],[789,365],[664,465],[465,487],[297,449],[196,349],[179,239],[216,163]];
const corridors = [
  ring,
  [[29,292],[175,278],[301,252],[419,260],[525,237],[615,213],[758,235],[966,207]],
  [[445,20],[427,112],[445,203],[500,285],[513,381],[572,475],[602,558]],
  [[83,68],[205,132],[294,207],[391,267],[500,285],[623,351],[754,424],[916,526]],
  [[895,22],[759,122],[656,175],[551,228],[500,285],[421,355],[273,445],[144,549]],
  [[34,438],[194,410],[313,355],[451,335],[598,275],[706,141],[797,44]],
  [[72,166],[223,183],[345,151],[502,150],[614,173],[724,297],[861,366],[973,378]],
  [[335,540],[334,422],[370,298],[355,197],[301,108],[279,25]],
  [[963,102],[844,150],[677,284],[635,393],[650,552]],
];
export const river = [[0,228],[100,208],[170,233],[232,271],[301,294],[394,300],[458,259],[530,264],[571,315],[644,339],[714,332],[777,376],[856,407],[1000,431]];
export const districts = [
  ["CHARLOTTENBURG",155,316],["WEDDING",344,55],["PRENZLAUER BERG",676,91],
  ["MITTE",505,196],["FRIEDRICHSHAIN",827,274],["KREUZBERG",452,402],
  ["NEUKÖLLN",680,509],["SCHÖNEBERG",238,475],
];

function smooth(points, closed = false) {
  const out = [];
  const n = points.length;
  for (let k = 0; k < (closed ? n : n-1); k++) {
    const at = i => points[closed ? (i+n)%n : Math.max(0,Math.min(n-1,i))];
    const p0=at(k-1), p1=at(k), p2=at(k+1), p3=at(k+2);
    for(let j=0;j<20;j++){
      const t=j/20, t2=t*t, t3=t2*t;
      out.push([0,1].map(a=>0.5*((2*p1[a])+(-p0[a]+p2[a])*t+
        (2*p0[a]-5*p1[a]+4*p2[a]-p3[a])*t2+(-p0[a]+3*p1[a]-3*p2[a]+p3[a])*t3)));
    }
  }
  out.push(closed?out[0]:points[n-1]);
  return out;
}
export const paths = corridors.map((p,i)=>smooth(p,i===0));
export const riverPath = smooth(river);
export {ROUTES};
export const ROUTE_COUNT = ROUTES.length / 512;

// xorshift32; identical seeded prefixes at every selected count.
export function makeInput(count, seed=SEED) {
  if(!Number.isInteger(count)||count<1||count>MAX) throw new RangeError("Invalid commuter count");
  let s=seed>>>0||1;
  const rand=()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return s>>>0;};
  const route=new Uint32Array(count),phase=new Uint32Array(count),speed=new Uint32Array(count);
  for(let i=0;i<count;i++){
    route[i]=rand()%ROUTE_COUNT;
    const p=rand();
    // Two morning waves per loop, with a smaller uniform background.
    phase[i]=(p%5===0 ? p : (p&16383)+((p>>>24)&1)*32768+route[i]*791)&65535;
    speed[i]=22+rand()%70;
  }
  return {count,route,phase,speed,table:ROUTES};
}

// Closed-form oracle, outside the timed batch; same integer contract.
export function expected(input,ticks) {
  const {count,route,phase,speed,table}=input;
  const phases=new Uint32Array(count), positions=new Float32Array(count*2);
  for(let i=0;i<count;i++){
    const p=(phase[i]+speed[i]*ticks)&65535;
    phases[i]=p;
    const base=route[i]*512, a=base+(p>>>8)*2, b=base+(((p>>>8)+1)&255)*2, f=p&255;
    const x=table[a],y=table[a+1];
    positions[i*2]=x+(((table[b]-x)*f)>>8);
    positions[i*2+1]=y+(((table[b+1]-y)*f)>>8);
  }
  return {phase:phases,positions};
}
