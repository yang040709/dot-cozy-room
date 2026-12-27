/* Local game movement. No teleport, no server. The room supplies real expanded
   obstacles; short swept substeps reject tunneling and slide along hard edges. */
import {blocked,approach,getPlace,obstacles} from './motion.js';
// Exact intersection with an open rectangle. Grazing the boundary is legal,
// but crossing even a tiny diagonal corner of an expanded furniture box is not.
export function segmentHitsBox(a,b,o){let lo=0,hi=1;for(const [i,min,max] of [[0,o.x0,o.x1],[1,o.z0,o.z1]]){const d=b[i]-a[i];if(Math.abs(d)<1e-12){if(a[i]<=min||a[i]>=max)return false;}else{let t0=(min-a[i])/d,t1=(max-a[i])/d;if(t0>t1)[t0,t1]=[t1,t0];lo=Math.max(lo,t0);hi=Math.min(hi,t1);if(hi-lo<=1e-10)return false;}}return hi-lo>1e-10;}
export function segmentHitsCircle(a,b,c,r){const dx=b[0]-a[0],dz=b[1]-a[1],d=dx*dx+dz*dz,t=d?Math.max(0,Math.min(1,((c[0]-a[0])*dx+(c[1]-a[1])*dz)/d)):0;return Math.hypot(a[0]+dx*t-c[0],a[1]+dz*t-c[1])<r-1e-8;}
export function sweptStep(position,delta,lounge=false,extraBlocked=()=>false,extraSweep=()=>false){
 const start=position.slice(),isBlocked=(x,z)=>blocked(x,z,lounge)||extraBlocked(x,z);let x=start[0],z=start[1];if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(delta[0])||!Number.isFinite(delta[1])||isBlocked(x,z))return {position:start,moved:0,blocked:true};
 const length=Math.hypot(...delta),cap=Math.min(length,1.45),ratio=length?cap/length:0,n=Math.max(1,Math.ceil(cap/.026)),dx=delta[0]*ratio/n,dz=delta[1]*ratio/n;let clipped=length>cap;const boxes=obstacles(lounge);
 function safe(ax,az,bx,bz){if(isBlocked(bx,bz)||boxes.some(o=>segmentHitsBox([ax,az],[bx,bz],o))||extraSweep(ax,az,bx,bz))return false;for(let t of [.25,.5,.75])if(extraBlocked(ax+(bx-ax)*t,az+(bz-az)*t))return false;return true;}
 for(let i=0;i<n;i++){if(safe(x,z,x+dx,z+dz)){x+=dx;z+=dz;continue;}clipped=true;const axes=Math.abs(dx)>=Math.abs(dz)?[[dx,0],[0,dz]]:[[0,dz],[dx,0]];for(const [a,b] of axes)if(Math.abs(a)+Math.abs(b)>1e-9&&safe(x,z,x+a,z+b)){x+=a;z+=b;}}
 return {position:[x,z],moved:Math.hypot(x-start[0],z-start[1]),blocked:clipped};
}
export function manualTargets(lounge=false){const desk=approach(getPlace('working',lounge)),chair=approach(getPlace('idle',lounge)),bed=approach(getPlace('sleep',lounge));const list=[
 {key:'working',label:'书桌 · 坐下工作',p:desk,r:.77,state:'working'},
 {key:'notebook',label:'桌上手记 · 打开',p:[-1.36,.15],r:.73},{key:'focusClock',label:'陪学钟 · 真实计时',p:[-1.36,.53],r:.65},{key:'desktop',label:'电脑 · 模拟桌面',p:[-.48,-1.54],r:1.02},{key:'water',label:'水杯 · 喝水',p:[-1.13,-.45],r:.63},{key:'drawer',label:'床边抽屉 · 收纳',p:[-.23,-1.75],r:.61},{key:'bookshelf',label:'书架 · 选择一本书',p:[-.47,-1.67],r:.94},
 {key:'idle',label:lounge?'沙发 · 坐下读书':'窗边椅 · 坐下读书',p:chair,r:.75,state:'idle'},
 {key:'sleep',label:'床 · 休息',p:bed,r:.86,state:'sleep'},
 {key:'windowControl',label:'窗边环境 · 窗帘/天气/日照',p:[-4.28,1.13],r:1.02},
 {key:'windowControl',label:'窗边环境 · 窗帘/天气/日照',p:[-4.28,-.72],r:.83},
 {key:'lamp',label:'墙上主灯开关',p:[3.77,1.11],r:.92},
 {key:'nightLamp',label:'床头小夜灯',p:[1.55,-1.96],r:1.00},
 {key:'door',label:'房门 · 查看',p:[3.78,2.06],r:.83}
 ];if(lounge)list.push({key:'record',label:'唱片机 · 旋转',p:[-1.29,2.55],r:.9});return list;}
export function nearestTarget(position,lounge=false,extras=[],only=null){let nearest=null;for(const t of [...manualTargets(lounge),...extras]){if(only&&t.key!==only)continue;let d=Math.hypot(position[0]-t.p[0],position[1]-t.p[1]);if(d<=t.r&&(!nearest||d<nearest.distance))nearest={...t,distance:d};}return nearest;}
export function relativeMove(x,forward,heading){const norm=Math.max(1,Math.hypot(x,forward)),fx=Math.sin(heading),fz=Math.cos(heading);return [(x*(-fz)+forward*fx)/norm,(x*fx+forward*fz)/norm];}
