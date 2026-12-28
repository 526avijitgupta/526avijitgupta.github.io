import {paths,riverPath,districts} from "./data.js?v=3";

const VERTEX=`#version 300 es
in vec2 a_position;
uniform float u_size;
void main(){
  vec2 p=a_position/16384.0;
  gl_Position=vec4(p.x*2.0-1.0,1.0-p.y*2.0,0.0,1.0);
  gl_PointSize=u_size;
}`;
const FRAGMENT=`#version 300 es
precision mediump float;
uniform vec3 u_color;
uniform float u_alpha;
out vec4 color;
void main(){
  float d=length(gl_PointCoord-vec2(0.5));
  float a=1.0-smoothstep(0.28,0.5,d);
  color=vec4(u_color,a*u_alpha);
}`;

export function createRenderer(map,canvas,markers,onModeChange){
  const ctx=map.getContext("2d");
  const markerCtx=markers.getContext("2d");
  let gl,program,buffer,attribute,sizeUniform,colorUniform,alphaUniform,capacity=0;
  let w=1,h=1,dpr=1,full=false;
  const css=getComputedStyle(document.documentElement);
  const cssValue=name=>css.getPropertyValue(name).trim();
  const themes={
    map:cssValue("--map"), route:cssValue("--route"), river:cssValue("--river"),
    place:cssValue("--map-label"), dot:cssValue("--commuter"), head:cssValue("--commuter-head"), rim:cssValue("--commuter-rim"),
  };
  function shader(type,source){
    const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error("Graphics shader failed");
    return sh;
  }
  try{
    gl=canvas.getContext("webgl2",{alpha:true,antialias:false,premultipliedAlpha:true,preserveDrawingBuffer:false});
    if(gl){
      const vs=shader(gl.VERTEX_SHADER,VERTEX),fs=shader(gl.FRAGMENT_SHADER,FRAGMENT);
      program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error("Graphics linking failed");
      gl.deleteShader(vs);gl.deleteShader(fs);
      gl.useProgram(program);
      attribute=gl.getAttribLocation(program,"a_position");buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.enableVertexAttribArray(attribute);gl.vertexAttribPointer(attribute,2,gl.FLOAT,false,0,0);
      sizeUniform=gl.getUniformLocation(program,"u_size");colorUniform=gl.getUniformLocation(program,"u_color");
      alphaUniform=gl.getUniformLocation(program,"u_alpha");
      gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.clearColor(0,0,0,0);
      const rgb=themes.dot.match(/\w\w/g).slice(-3).map(v=>parseInt(v,16)/255);
      gl.uniform3f(colorUniform,...rgb);
      full=true;
    }
  }catch(_){full=false;}
  function line(points){
    ctx.beginPath();
    for(let i=0;i<points.length;i++){
      const [x,y]=points[i];
      if(i===0)ctx.moveTo(x/1000*w,y/580*h);else ctx.lineTo(x/1000*w,y/580*h);
    }
  }
  function drawMap(){
    if(!ctx)return;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.fillStyle=themes.map;ctx.fillRect(0,0,w,h);
    ctx.lineJoin="round";ctx.lineCap="round";
    line(riverPath);ctx.strokeStyle=themes.river;ctx.lineWidth=Math.max(6,w*.018);ctx.stroke();
    ctx.strokeStyle=themes.route;
    paths.forEach((path,i)=>{
      line(path);ctx.lineWidth=i===0?2.1:1.0;ctx.stroke();
    });
    ctx.fillStyle=themes.place;ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.font="700 "+Math.max(7,Math.min(10,w*.016))+"px Lato,sans-serif";
    for(const [name,x,y] of districts){
      if(w<420&&!["CHARLOTTENBURG","MITTE","NEUKÖLLN","PRENZLAUER BERG"].includes(name))continue;
      ctx.fillText(name,x/1000*w,y/580*h);
    }
    ctx.font="400 "+Math.max(8,Math.min(11,w*.017))+"px Lato,sans-serif";
    ctx.fillText("Spree",.91*w,.75*h);
  }
  function resize(){
    const rect=map.getBoundingClientRect();w=Math.max(1,rect.width);h=Math.max(1,rect.height);
    dpr=Math.min(window.devicePixelRatio||1,2);
    for(const c of [map,canvas,markers]){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);}
    if(full)gl.viewport(0,0,canvas.width,canvas.height);
    drawMap();
  }
  // The density layer alone looks almost stationary at phone scale: thousands
  // of commuters overlap. Draw a stable, evenly-spaced sample of actual moving
  // commuters as larger heads, not a separate invented animation. In fallback
  // mode, draw a larger representative sample while still simulating ALL agents.
  function drawMarkers(positions,count){
    if(!markerCtx)return;
    const c=markerCtx;
    c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
    const sample=Math.min(count,full?96:900);
    if(!full){
      c.globalAlpha=.6;c.fillStyle=themes.dot;c.beginPath();
      for(let j=0;j<sample;j++){
        const i=Math.floor(j*count/sample)*2;
        const x=positions[i]/16384*w,y=positions[i+1]/16384*h;
        c.moveTo(x+1.25,y);c.arc(x,y,1.25,0,2*Math.PI);
      }
      c.fill();c.globalAlpha=1;
    }
    const heads=Math.min(count,full?96:72), radius=w<480?2.8:3.3;
    c.beginPath();
    for(let j=0;j<heads;j++){
      const i=Math.floor(j*count/heads)*2;
      const x=positions[i]/16384*w,y=positions[i+1]/16384*h;
      c.moveTo(x+radius,y);c.arc(x,y,radius,0,2*Math.PI);
    }
    c.fillStyle=themes.head;c.fill();c.strokeStyle=themes.rim;c.lineWidth=1.1;c.stroke();
  }
  function degrade(){
    if(!full)return false;
    full=false;canvas.hidden=true;onModeChange?.();return true;
  }
  function draw(positions,count){
    if(full){
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      if(capacity!==positions.byteLength){capacity=positions.byteLength;gl.bufferData(gl.ARRAY_BUFFER,capacity,gl.DYNAMIC_DRAW);}
      gl.bufferSubData(gl.ARRAY_BUFFER,0,positions);
      const size=count<=25000?1.8:count<=100000?1.4:1.1;
      const alpha=Math.max(.035,Math.min(.86,0.8*Math.sqrt(10000/count)));
      gl.uniform1f(sizeUniform,size*dpr);gl.uniform1f(alphaUniform,alpha);
      gl.drawArrays(gl.POINTS,0,count);
    }
    drawMarkers(positions,count);
  }
  if(!full)canvas.hidden=true;
  canvas.addEventListener("webglcontextlost",event=>{event.preventDefault();degrade();});
  return {resize,draw,degrade,get mode(){return full?"full":markerCtx?"sampled":"unavailable";},get available(){return full||!!markerCtx;}};
}
