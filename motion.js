// Deterministic floor navigation for the actual scale-model room.
// Tall furniture uses a conservative 0.49-unit body radius. Low clutter uses
// clearance of the smaller cross-section near Dot's rounded base. Seats/bed
// have explicit clear approach points and are mounted above, never walked through.
export const ACTOR_SCALE=.70;
const R=.49, STEP=.15, LIMIT=[-4.44,4.04,-3.04,3.04];
const inflate=(id,x0,x1,z0,z1,p=R)=>({id,x0:x0-p,x1:x1+p,z0:z0-p,z1:z1+p});
export const baseObstacles=Object.freeze([
 inflate('desk',-3.325,-1.855,-2.54,.50,.37),
 inflate('desk-chair',-1.70,-.92,-1.92,-1.16,.44),
 inflate('wardrobe',-4.39,-2.71,-3.56,-2.55),
 inflate('bookshelf',-2.74,-.99,-3.58,-2.77),
 inflate('dresser',-.99,1.89,-3.45,-2.52),
 inflate('bed',2.088,4.512,-3.52,.242),
 inflate('spare-chair',-4.28,-3.68,-2.38,-1.68,.42),
 inflate('bin',-.88,-.50,-2.49,-2.11,.31),
 inflate('kettle',-3.58,-3.32,.62,.88,.30),
 inflate('suitcase',-1.20,-.32,2.91,3.39,.45),
 inflate('weights',.90,2.42,2.92,3.33,.27),
 inflate('broom',-4.49,-3.87,2.96,3.43,.33)
]);
const loungeObstacles=[
 inflate('sofa',-3.88,-2.98,.88,3.06,.44),
 inflate('coffee-table',-2.70,-1.63,1.60,2.38,.32),
 inflate('player',-2.41,-1.75,2.91,3.58,.42)
];
export function obstacles(lounge=false){return lounge?[...baseObstacles,...loungeObstacles]:baseObstacles}
export function blocked(x,z,lounge=false){if(x<LIMIT[0]||x>LIMIT[1]||z<LIMIT[2]||z>LIMIT[3])return true;return obstacles(lounge).some(o=>x>o.x0&&x<o.x1&&z>o.z0&&z<o.z1);}
export function clearSegment(a,b,lounge=false){const d=Math.hypot(b[0]-a[0],b[1]-a[1]);const n=Math.max(1,Math.ceil(d/.04));for(let i=0;i<=n;i++){const t=i/n;if(blocked(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,lounge))return false;}return true;}
export const TABLE_X=-1.855;
export const PLACES={
 welcome:{x:.55,z:.63,yaw:.35,pose:'stand'},
 complete:{x:.55,z:.63,yaw:.35,pose:'stand'},
 working:{x:-1.51,z:-1.54,yaw:-Math.PI/2,pose:'sit',anchor:[-1.47,-.61],hip:.82,lift:1.17,seat:'desk'},
 thinking:{x:-1.51,z:-1.54,yaw:-Math.PI/2,pose:'sit',anchor:[-1.47,-.61],hip:.82,lift:1.17,seat:'desk'},
 waiting:{x:-3.18,z:1.28,yaw:-Math.PI/2,pose:'stand'},
 waitingLounge:{x:-2.35,z:1.06,yaw:-Math.PI/2,pose:'stand'},
 idle:{x:-3.76,z:-2.03,yaw:Math.PI/2,pose:'sit',anchor:[-3.98,-1.10],hip:.77,lift:1.26,seat:'spare'},
 idleLounge:{x:-3.16,z:1.97,yaw:Math.PI/2,pose:'sit',anchor:[-2.40,1.07],hip:.72,lift:1.24,seat:'sofa'},
 sleep:{x:3.30,z:-1.72,yaw:0,pose:'lie',anchor:[3.30,.91],hip:.348,seat:'bed'}
};
export function getPlace(state,lounge=false){return PLACES[state==='idle'&&lounge?'idleLounge':state==='waiting'&&lounge?'waitingLounge':state]||PLACES.welcome}
export function approach(p){return p.anchor?p.anchor.slice():[p.x,p.z]}
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function planFloor(start,end,lounge=false,extraBlocked=null,extraSweep=null){
 const denied=(x,z)=>blocked(x,z,lounge)||!!extraBlocked?.(x,z);const seg=(a,b)=>{if(!clearSegment(a,b,lounge)||extraSweep?.(a[0],a[1],b[0],b[1]))return false;if(extraBlocked){const n=Math.max(1,Math.ceil(dist(a,b)/.04));for(let i=0;i<=n;i++){const t=i/n;if(extraBlocked(mix(a[0],b[0],t),mix(a[1],b[1],t)))return false;}}return true;};
 if(denied(...start)||denied(...end))return null;
 if(dist(start,end)<.03)return [];
 if(seg(start,end))return [end.slice()];
 const [x0,x1,z0,z1]=LIMIT,nx=Math.floor((x1-x0)/STEP)+1,nz=Math.floor((z1-z0)/STEP)+1,N=nx*nz;
 const point=i=>[x0+(i%nx)*STEP,z0+Math.floor(i/nx)*STEP],free=new Uint8Array(N);
 for(let i=0;i<N;i++){const p=point(i);free[i]=!denied(p[0],p[1]);}
 function near(p){
  let best=-1,bd=Infinity;for(let i=0;i<N;i++){if(!free[i])continue;const q=point(i),d=dist(p,q);if(d<bd&&seg(p,q)){best=i;bd=d;}}
  return best;
 }
 const startI=near(start),endI=near(end);if(startI<0||endI<0)return null;
 const G=new Float64Array(N).fill(Infinity),prev=new Int32Array(N).fill(-1),done=new Uint8Array(N),open=[startI];G[startI]=0;
 const offsets=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]];
 while(open.length){
  let best=0,bestF=Infinity;for(let j=0;j<open.length;j++){const i=open[j],f=G[i]+dist(point(i),end);if(f<bestF){bestF=f;best=j;}}
  const cur=open.splice(best,1)[0];if(done[cur])continue;done[cur]=1;if(cur===endI)break;
  const cx=cur%nx,cz=Math.floor(cur/nx),cp=point(cur);
  for(const [dx,dz] of offsets){const x=cx+dx,z=cz+dz;if(x<0||x>=nx||z<0||z>=nz)continue;const next=z*nx+x;if(done[next]||!free[next])continue;const np=point(next);if(!seg(cp,np))continue;const v=G[cur]+dist(cp,np);if(v+.0001<G[next]){G[next]=v;prev[next]=cur;open.push(next);}}
 }
 if(!Number.isFinite(G[endI]))return null;
 const route=[];let step=endI;while(step!==-1){route.push(point(step));if(step===startI)break;step=prev[step];}route.reverse();route.push(end.slice());
 // Greedy straight-segment simplification keeps actual walking smooth, without cutting furniture corners.
 const output=[];let p=start,k=0;while(k<route.length){let j=route.length-1;while(j>k&&!seg(p,route[j]))j--;if(!seg(p,route[j]))return null;output.push(route[j]);p=route[j];k=j+1;}
 return output;
}
export const smooth01=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
export const mix=(a,b,t)=>a+(b-a)*t;
// Computes the seated hop's world-hip elevation, horizontal travel and sit weight.
// Reversed exactly for ascent/descent, so the belly is above chair arms during movement.
export function seatHop(t,place,leaving=false){
 t=Math.max(0,Math.min(1,t));if(leaving)t=1-t;
 const walkHip=.348*ACTOR_SCALE,travel=smooth01((t-.26)/.50),sit=smooth01((t-.27)/.69);
 let height=t<.26?mix(walkHip,place.lift,smooth01(t/.26)):t<.76?place.lift:mix(place.lift,place.hip,smooth01((t-.76)/.24));
 const a=approach(place);return {x:mix(a[0],place.x,travel),z:mix(a[1],place.z,travel),hip:height,sit};
}
export function bodyRadiiAtY(worldY,hipY,sit=1){
 const scale=(1-.13*sit)*ACTOR_SCALE,localY=(worldY-hipY)/scale,ny=(localY-.285)/.545;
 if(Math.abs(ny)>=1)return {width:0,depth:0};
 const round=Math.pow(1-Math.abs(ny)**2.45,.43),pear=1+.142*Math.exp(-((ny+.32)**2)*3.9);
 return {width:.465*round*pear*ACTOR_SCALE,depth:.405*round*pear*ACTOR_SCALE};
}
