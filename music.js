// Original procedural instrumental pieces, generated locally on demand.
// No recordings, external samples, recognizable works, or third-party tracks.
const RATE=22050, TAU=Math.PI*2;
export const TRACKS=Object.freeze([
 {id:'morning',title:'晨光书桌',detail:'72 BPM · 柔和键盘与木质音色',bpm:72},
 {id:'mist',title:'窗边薄雾',detail:'56 BPM · 长音氛围与细雨般轻音',bpm:56},
 {id:'night',title:'晚间小憩',detail:'82 BPM · 温柔拨弦和轻节奏',bpm:82}
]);
const compositions={
 morning:{bpm:72,bars:8,chords:[[48,55,60,64,67],[45,52,57,60,64],[50,57,62,65,69],[43,50,55,60,62],[48,55,59,62,67],[52,59,64,67,71],[45,52,57,60,64],[43,50,55,59,62]],motifs:[[0,2.4,76],[1,.9,72],[2.5,1.15,69],[4.75,.75,74],[6,1.3,72],[9.25,1.2,74],[13,1.3,71],[15,1,69],[17.5,1.6,72],[20,1.2,76],[23,1.1,71],[27.25,1.5,74],[30,1.9,69]]},
 mist:{bpm:56,bars:8,chords:[[50,57,60,64],[46,53,57,60],[48,55,62,65],[53,60,65,69],[50,57,60,67],[45,52,57,64],[48,55,60,65],[46,53,57,64]],motifs:[[1.25,2.15,69],[6.8,1.8,72],[11.5,2.2,74],[17,2.6,65],[23.4,1.8,69],[29.0,2.2,64]]},
 night:{bpm:82,bars:8,chords:[[52,59,64,68],[49,56,61,64],[45,52,57,61],[47,54,59,63],[52,59,63,66],[49,56,61,68],[42,49,54,57],[47,54,59,64]],motifs:[[.5,.85,68],[2.25,1.1,71],[4.5,.75,64],[6.5,1,66],[9,.7,69],[10.75,1.2,66],[13.5,1.3,68],[16.25,1.0,66],[19.5,.8,71],[21,1.15,68],[25,.85,66],[27.5,.95,64],[29.5,1.8,63]]}
};
const hz=m=>440*Math.pow(2,(m-69)/12);
const panGains=p=>[Math.cos((p+1)*Math.PI/4),Math.sin((p+1)*Math.PI/4)];
const ramp=t=>Math.sin(Math.PI*.5*Math.max(0,Math.min(1,t)))**2;
function seeded(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}}
export function createLoop(trackId='morning'){
 const c=compositions[trackId]||compositions.morning,spb=60/c.bpm,duration=c.bars*4*spb,N=Math.round(duration*RATE),L=new Float32Array(N),R=new Float32Array(N);
 const rnd=seeded(trackId==='mist'?591:trackId==='night'?258:413);
 function mix(m,startBeat,nBeats,amplitude,kind='pluck',pan=0){
  const f=hz(m),start=Math.round(startBeat*spb*RATE),sustain=nBeats*spb,release=kind==='pad'?.75:kind==='bell'?.42:kind==='bass'?.16:.22,d=sustain+release,len=Math.ceil(d*RATE),[lg,rg]=panGains(pan);
  const phase=rnd()*.2,att=kind==='pad'?.36:kind==='bass'?.036:kind==='bell'?.013:.018;
  for(let i=0;i<len;i++){
   const t=i/RATE,w=TAU*f*t+phase,env=ramp(t/att)*ramp((d-t)/release);
   let v=0;if(kind==='pad'){
    v=(Math.sin(w)*.72+Math.sin(w*1.003+1.0)*.19+Math.sin(w*2)*.075)*(0.87+.13*Math.sin(TAU*.17*t+phase));v*=env;
   }else if(kind==='bell'){
    v=(Math.sin(w)*.82+Math.sin(w*2.005)*.12*Math.exp(-5*t)+Math.sin(w*3.01)*.035*Math.exp(-8*t))*env*Math.exp(-1.65*t);
   }else if(kind==='bass'){
    v=(Math.sin(w)*.91+.08*Math.sin(w*2))*env*Math.exp(-.72*t);
   }else {
    v=(Math.sin(w)*.75+Math.sin(w*2)*.16*Math.exp(-4*t)+Math.sin(w*3)*.065*Math.exp(-6*t)+Math.sin(w*4)*.015*Math.exp(-8*t))*env*Math.exp(-2.15*t);
   }
   const k=((start+i)%N+N)%N;L[k]+=amplitude*v*lg;R[k]+=amplitude*v*rg;
  }
 }
 function brush(beat,amp,pan){
  const start=Math.round(beat*spb*RATE),len=Math.round(.22*RATE),[lg,rg]=panGains(pan);let n=0;
  for(let i=0;i<len;i++){n=.80*n+.20*(rnd()*2-1);const t=i/RATE,v=n*Math.exp(-14*t)*ramp(t/.012)*ramp((.22-t)/.05)*amp,k=(start+i)%N;L[k]+=v*lg;R[k]+=v*rg}
 }
 c.chords.forEach((ch,b)=>{
  const q=b*4;
  if(trackId==='mist'){
   ch.forEach((m,i)=>mix(m,q-.20,4.12,.025+(i===0?.015:0),'pad',[-.30,-.4,.3,.47][i]||0));
   mix(ch[0]-12,q+.02,3.7,.045,'bass',0);
   if(b%2===1)mix(ch.at(-1)+12,q+2.6,1.1,.022,'bell',.38)
  }else if(trackId==='night'){
   mix(ch[0]-12,q,1.42,.095,'bass',-.04);mix(ch[0]-5,q+2.1,1.0,.052,'bass',0);
   const hits=[0,.68,1.4,2.18,2.86,3.55];
   hits.forEach((x,i)=>mix(ch[[0,2,1,3,2,3][i]],q+x,.69,.052+(i===0?.016:0),'pluck',i%2===0?-.31:.28));
   brush(q+1.07,.024,-.26);brush(q+3.07,.027,.25);
  }else{
   mix(ch[0]-12,q,3.1,.065,'bass',0);
   const seq=[1,2,3,4,3,2];
   [0,.72,1.36,2.10,2.84,3.48].forEach((x,i)=>mix(ch[seq[i]],q+x,1.05,.052,'pluck',(i-2.5)*.12));
   ch.slice(1,4).forEach((m,i)=>mix(m,q+.05,3.82,.012,'pad',[-.3,0,.3][i]));
  }
 });
 for(const [beat,dur,n] of c.motifs){mix(n,beat,dur,trackId==='mist'?.037:.055,trackId==='mist'?'bell':'pluck',.16);mix(n,beat+.17,dur*.72,.011,'bell',-.35);}
 if(trackId==='mist'){
  // Circular low-passed noise makes the gentle diffuse texture continuous at the wrap.
  const raw=new Float32Array(N);for(let i=0;i<N;i++)raw[i]=rnd()*2-1;
  let y=0;for(let i=0;i<N*2;i++){const k=i%N;y=y*.985+raw[k]*.015;if(i>=N){const swell=.72+.28*Math.sin(TAU*3*k/N);L[k]+=y*.039*swell;R[k]+=y*.033*swell;}}
 }
 // DC removal and conservative normalization keep the room music quiet and click-free.
 let meanL=0,meanR=0;for(let i=0;i<N;i++){meanL+=L[i];meanR+=R[i]}meanL/=N;meanR/=N;
 let peak=0;for(let i=0;i<N;i++){L[i]-=meanL;R[i]-=meanR;peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i]));}
 const gain=Math.min(7,.66/Math.max(.01,peak));for(let i=0;i<N;i++){L[i]*=gain;R[i]*=gain}
 return {channels:[L,R],sampleRate:RATE,duration:N/RATE};
}
export class RoomMusic{
 constructor(onChange=()=>{}){this.ctx=null;this.node=null;this.gain=null;this.cache=new Map();this.track='morning';this.volume=32;this.playing=false;this.offset=0;this.startedAt=0;this.busy=false;this.onChange=onChange;}
 notify(error=''){this.onChange({playing:this.playing,busy:this.busy,track:this.track,volume:this.volume,error});}
 setVolume(v){this.volume=Math.max(0,Math.min(100,Number(v)||0));if(this.gain&&this.ctx)this.gain.gain.setTargetAtTime(.45*this.volume/100,this.ctx.currentTime,.035);this.notify();}
 async play(){
  if(this.playing||this.busy)return;this.busy=true;this.notify();
  try{
   const Audio=window.AudioContext||window.webkitAudioContext;
   if(!Audio)throw new Error('设备不支持 WebAudio');
   if(!this.ctx){this.ctx=new Audio();this.gain=this.ctx.createGain();this.gain.gain.value=.45*this.volume/100;this.gain.connect(this.ctx.destination)}
   await this.ctx.resume();
   if(this.ctx.state!=='running')throw new Error('请再点击一次播放');
   if(!this.cache.has(this.track)){const r=createLoop(this.track),b=this.ctx.createBuffer(2,r.channels[0].length,r.sampleRate);for(let k=0;k<2;k++)b.copyToChannel(r.channels[k],k);this.cache.set(this.track,b)}
   const b=this.cache.get(this.track),src=this.ctx.createBufferSource();src.buffer=b;src.loop=true;src.connect(this.gain);this.node=src;this.startedAt=this.ctx.currentTime;src.start(0,this.offset%b.duration);this.playing=true;this.busy=false;this.notify()
  }catch(e){this.playing=false;this.busy=false;this.notify(e?.message||'暂时无法播放')}
 }
 pause(){if(this.playing&&this.node){const d=this.node.buffer.duration;this.offset=(this.offset+this.ctx.currentTime-this.startedAt)%d;try{this.node.stop();this.node.disconnect()}catch{}this.node=null;this.playing=false;if(this.ctx?.state==='running')this.ctx.suspend().catch(()=>{});}this.busy=false;this.notify();}
 async select(id){if(!TRACKS.some(t=>t.id===id)||id===this.track)return;const playing=this.playing;this.pause();this.track=id;this.offset=0;this.notify();if(playing)await this.play();}
 stop(){this.pause();this.offset=0;if(this.ctx&&this.ctx.state!=='closed'){this.ctx.close().catch(()=>{});this.ctx=null;this.gain=null;this.cache.clear()}this.notify();}
}
