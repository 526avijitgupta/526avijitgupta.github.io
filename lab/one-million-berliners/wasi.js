// Minimal local WASI Preview 1 host for this Go reactor. No filesystem/network.
// Unsupported blocking operations fail explicitly instead of pretending success.
export function makeWasi(){
  let memory;
  const view=()=>new DataView(memory.buffer);
  const bytes=()=>new Uint8Array(memory.buffer);
  const ok=0, badFd=8, invalid=28, unsupported=52;
  let diagnostic="";
  const put32=(p,n)=>view().setUint32(p,n,true);
  const put64=(p,n)=>view().setBigUint64(p,n,true);
  return {
    bind(value){memory=value;},
    imports:{wasi_snapshot_preview1:{
      args_sizes_get(argc,size){put32(argc,0);put32(size,0);return ok;},
      args_get(){return ok;},
      environ_sizes_get(count,size){put32(count,0);put32(size,0);return ok;},
      environ_get(){return ok;},
      clock_time_get(clock,_precision,out){
        if(clock!==0&&clock!==1)return invalid;
        put64(out,clock===0?BigInt(Date.now())*1000000n:BigInt(Math.floor(performance.now()*1e6)));
        return ok;
      },
      random_get(ptr,len){
        for(let i=0;i<len;i+=65536)crypto.getRandomValues(bytes().subarray(ptr+i,ptr+Math.min(len,i+65536)));
        return ok;
      },
      fd_write(fd,iovs,n,ret){
        if(fd!==1&&fd!==2)return badFd;
        let written=0;
        for(let i=0;i<n;i++){
          const ptr=view().getUint32(iovs+i*8,true), len=view().getUint32(iovs+i*8+4,true);
          diagnostic=(diagnostic+new TextDecoder().decode(bytes().subarray(ptr,ptr+len))).slice(-500);
          written+=len;
        }
        put32(ret,written);return ok;
      },
      sched_yield(){return ok;}, // Single-threaded synchronous reactor.
      poll_oneoff(_in,_out,_n,events){put32(events,0);return unsupported;},
      proc_exit(code){throw new Error("Go exited ("+code+")"+(diagnostic?": "+diagnostic.trim():""));},
    }},
  };
}
