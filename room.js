import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import { RectAreaLightUniformsLib } from './vendor/RectAreaLightUniformsLib.js';
import {buildMaterialKit,buildEnvironment,contactFloor,contactBlob,studioBase} from './visuals.js';
import {parseVisit,OWNER_ROOM_KEY,GUEST_ROOM_KEY,normalizeDecor} from './companion-core.js';
import {initImmersive,initCompanion} from './companion.js';
import {ACTOR_SCALE,getPlace,approach,planFloor,seatHop,smooth01,mix,blocked,clearSegment} from './motion.js';
import {addKeyboard,notebookPaper} from './desk-details.js';
import {initNotebookPortal} from './notebook-portal.js';
import {createExterior} from './exterior.js';
import {createCat} from './cat.js';
import {sweptStep,segmentHitsCircle,segmentHitsBox,nearestTarget,relativeMove} from './manual-motion.js';
import {mountManualControls} from './manual-controls.js';
import {initRoomUi} from './room-ui.js';
import {OBJECT_BOOKS} from './object-extras.js';
import {chooseDialogue} from './dialogue.js';

const $=s=>document.querySelector(s), viewport=$('#viewport'), loading=$('#loading');
const visit=parseVisit(location.search),guestMode=visit.guest,roomKey=guestMode?GUEST_ROOM_KEY:OWNER_ROOM_KEY;
const defaults={state:'welcome',auto:false,lamp:true,nightLamp:false,curtain:false,record:false,lounge:false,light:'auto',simMinute:780,weather:'sunny',quality:'auto',skin:'oat',elapsed:0,catEnabled:true,guestColor:'mint',events:[]};
let saved={};try{saved=JSON.parse(localStorage.getItem(roomKey)||'{}')}catch{}
const prefs={...defaults,...saved,...visit.style,skin:'oat'};if(!Array.isArray(prefs.events))prefs.events=[];if(!['sunny','cloudy','overcast','rain'].includes(prefs.weather))prefs.weather='sunny';if(!Number.isFinite(prefs.simMinute))prefs.simMinute=780;prefs.simMinute=Math.max(0,Math.min(1439,Math.round(prefs.simMinute)));if(!['auto','dawn','day','dusk','night','custom'].includes(prefs.light))prefs.light='auto';
let roomDecor=guestMode?normalizeDecor(visit.style.decor??saved.decor):[];const decorRoots={};let guestRoot,guestBody,guestArm,guestActor,guestGreetingUntil=0;const guestPalettes={mint:{body:'#dfebd7',strands:'#dfebd7',face:'#9db59a',eyes:'#435842'},peach:{body:'#f2dfd1',strands:'#f2dfd1',face:'#d5a998',eyes:'#62483d'},lilac:{body:'#e8e0ee',strands:'#e8e0ee',face:'#b0a0ca',eyes:'#50445d'},blue:{body:'#dce8ef',strands:'#dce8ef',face:'#9ab5c4',eyes:'#42545e'}};
const states={
 welcome:['欢迎回来','在房间里等你，试试切换下方状态','点点在房间里等你。'],
 working:['工作中','专注在电脑前，正在敲键盘','回到书桌开始工作。'],
 thinking:['思考中','托着下巴寻找灵感','在桌前想一想。'],
 waiting:['等待中','走到窗边看看外面','去窗边透透气。'],
 idle:['放松一下','在沙发上读书，放松一下','在沙发上休息。'],
 sleep:['睡觉了','关闭电脑和主灯，好好休息','关灯，上床睡觉。'],
 complete:['完成啦！','伸个懒腰，开心挥手','完成了一个模拟任务，伸个懒腰！']
};
if(!states[prefs.state])prefs.state='welcome';function syncIdleText(){states.idle[1]=prefs.lounge?'在沙发上读书，放松一下':'坐在窗边小椅上读书';states.idle[2]=prefs.lounge?'在沙发上休息。':'去窗边的小椅休息。'}syncIdleText();
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let notebookPortal=null,roomUi=null;let modalPauseActive=false,objectMenuOpen=false,drawerOpen=false;
let drawerMesh=null,drawerOpenAmount=0,drawerGoal=0,drawerItems=new Map(),selectedBook=null,bookCover=null,drinkPending=false,drinkStart=-1,drinkHome=null,mirrorMesh=null,mirrorCamera=null,mirrorRT=null,mirrorKey='';
let manualMode=false,manualController=null,manualIntent='free',manualFollow=false,manualSaved=null,manualRestorePause=false,manualPromptKey='',manualInput={x:0,z:0};const manualDirection=new THREE.Vector3();let cat=null,catMode='sleep',catNext=0,catTarget=null,catIndex=0;const CAT_POINTS=[[2.32,1.88],[2.80,2.00],[3.15,2.30],[2.38,2.48]],CAT_CLEAR=.80;
let povCamera,povActive=false,povYaw=0,povPitch=0,lastOrbitView='room',povDrag=null;
let paused=reduced, scene, renderer, camera, controls, character, lastFrame=performance.now(), time=0;
const log=(message)=>{prefs.events.unshift({time:fmtTime(new Date()),message});prefs.events=prefs.events.slice(0,5);updateLog();persist()};
function fmtTime(d){return d.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false})}
function persist(){try{localStorage.setItem(roomKey,JSON.stringify(prefs))}catch{}}
function updateLog(){const list=$('#events');list.replaceChildren();for(const ev of prefs.events.slice(0,3)){const li=document.createElement('li'),t=document.createElement('time'),span=document.createElement('span');t.textContent=ev.time;span.textContent=ev.message;li.append(t,span);list.append(li)}}
if(!prefs.events.length)prefs.events=[{time:fmtTime(new Date()),message:'欢迎来到我们的小房间。'}];
const color=(v)=>new THREE.Color(v);
const materials=new Map(), geoCache=new Map(), clickables=[], walls=[], animatedLights=[];
let kit,environmentTarget,stageGround,floorShade,optionalShade,dotShade,bedShade,captureActive=false,avgFrame=.045,lightMaterialMode=false;const bumpIndexes=new Map(),envFactors=new Map(),actorShadowFlags=new Map();let nightLampLight,nightLampShade;let loungeRoot,spareChair,curtains=[], windowSky, pcScreen, lampLight, tubeLight, wallLampFill, recordDisk, recordArm, bookProp, watch, mugProp;
const resources={geometries:0,materials:0};const cableCurves=[];const wallLampLights=[],windowLights=[];let curtainShadowMeshes=[];
function mat(c,rough=.82,metal=0){
 if(kit&&typeof c==='string'){
  if(c===palette.wood)return kit.vertical;if(c===palette.woodDark)return kit.trim;if(c===palette.woodLight)return kit.dark;
  if(c===palette.wall)return kit.wall;if(['#c7aa7c','#d0b382'].includes(c))return kit.brass;
  if(['#a2a4a1','#c3c6c5','#a5aaa8','#929b98','#7a8381','#b8bdb0','#9eaaa6'].includes(c))return kit.chrome;
  if(c==='#aac9b0')return kit.plastic;
 }
 const k=[c,rough,metal].join('|');if(!materials.has(k))materials.set(k,new THREE.MeshStandardMaterial({color:c,roughness:rough,metalness:metal}));return materials.get(k)}
function geom(w,h,d,r=0){const k=[w,h,d,r].join('|');if(!geoCache.has(k))geoCache.set(k,r>0?new RoundedBoxGeometry(w,h,d,2,Math.min(r,w*.48,h*.48,d*.48)):new THREE.BoxGeometry(w,h,d));return geoCache.get(k)}
function block(parent,w,h,d,material,x,y,z,r=0,shadow=true){const o=new THREE.Mesh(geom(w,h,d,r),material.isMaterial?material:mat(material));o.position.set(x,y,z);o.castShadow=shadow;o.receiveShadow=true;parent.add(o);return o}
function sphere(parent,x,y,z,rx,ry,rz,material,shadow=true){const o=new THREE.Mesh(new THREE.SphereGeometry(1,20,15),material.isMaterial?material:mat(material));o.position.set(x,y,z);o.scale.set(rx,ry,rz);o.castShadow=shadow;o.receiveShadow=true;parent.add(o);return o}
function cyl(parent,r1,r2,h,material,x,y,z,segments=16){const o=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,segments),material.isMaterial?material:mat(material));o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function rod(parent,a,b,r,material){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A),o=cyl(parent,r,r,d.length(),material,...A.clone().add(B).multiplyScalar(.5).toArray(),10);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return o}
function group(parent,x=0,y=0,z=0,yaw=0){const o=new THREE.Group();o.position.set(x,y,z);o.rotation.y=yaw;parent.add(o);return o}
function actionable(o,k){o.userData.action=k;clickables.push(o);return o}
function canvasTex(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');fn(ctx,w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=renderer?.capabilities.getMaxAnisotropy()||1;return t}
let seed=17;function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
function textureMaterial(tex,rough=.9,metal=0){return new THREE.MeshStandardMaterial({map:tex,roughness:rough,metalness:metal})}
const palette={wood:'#703f2e',woodDark:'#573023',woodLight:'#98664b',oak:'#c59865',ivory:'#f0e8d9',white:'#f4eee4',charcoal:'#424a4d',mint:'#a8cdb5',moss:'#8da675',metal:'#9eaaa6',wall:'#e5e6e1'};
const exteriorDirection=new THREE.Vector3();let rainOverlay,rainTexture,exterior,focusClockCanvas,focusClockCtx,focusClockTex,focusClockLast='';let backWall,tileMat, darkWood, oakMat, floralMat, plaidMat, curtainMat, screenTex, screenCtx, screenCanvas, skyMat, shadowLight, sun, fill, hemi, yawn;
function createTextures(){kit=buildMaterialKit(renderer);tileMat=kit.tile;darkWood=kit.dark;oakMat=kit.oak;floralMat=kit.floral;plaidMat=kit.mattress;curtainMat=kit.curtain;curtainMat.emissiveMap=curtainMat.map;curtainMat.emissive.set('#ffdfb0');}
function picture(parent,w,h,x,y,z,kind='hill'){const frame=group(parent,x,y,z);block(frame,w,h,.045,palette.woodDark,0,0,0,.018);const t=canvasTex(256,256,(c,W,H)=>{c.fillStyle='#efe1c9';c.fillRect(0,0,W,H);if(kind==='hill'){c.fillStyle='#d7b98a';c.beginPath();c.arc(185,70,30,0,Math.PI*2);c.fill();c.fillStyle='#99ab8c';c.beginPath();c.moveTo(0,170);c.lineTo(76,95);c.lineTo(165,194);c.lineTo(256,130);c.lineTo(256,256);c.lineTo(0,256);c.fill();c.fillStyle='#6f8d6e';c.beginPath();c.moveTo(0,215);c.quadraticCurveTo(85,130,256,205);c.lineTo(256,256);c.lineTo(0,256);c.fill()}else{c.fillStyle='#c89b79';c.fillRect(40,50,176,156);c.strokeStyle='#f2dfbf';c.lineWidth=5;for(let i=0;i<5;i++){c.beginPath();c.ellipse(128,128,12+i*14,55-i*9,i*.4,0,Math.PI*2);c.stroke()}}});block(frame,w-.08,h-.08,.012,textureMaterial(t),0,0,.029,0,false);return frame}
function plant(parent,x,y,z,size=1){const g=group(parent,x,y,z);cyl(g,.16*size,.12*size,.26*size,'#b78a67',0,.13*size,0);cyl(g,.148*size,.148*size,.02*size,'#624637',0,.264*size,0);for(let i=0;i<9;i++){const a=i*2.4,dx=Math.cos(a)*(.15+.1*rand())*size,dz=Math.sin(a)*(.15+.1*rand())*size,dy=(.38+.32*rand())*size;rod(g,[0,.23*size,0],[dx,dy,dz],.008*size,'#60754f');const l=sphere(g,dx,dy,dz,.11*size,.20*size,.045*size,i%2?'#7e9a6b':'#537f50');l.rotation.z=-dx*2.1;l.rotation.x=dz*2}return g}
function bookInfo(i){return OBJECT_BOOKS[i%OBJECT_BOOKS.length];}
const BOOK_PALETTE={teal:'#7f9c98',clay:'#b48876',navy:'#6d8398',gold:'#c7aa70',mauve:'#ae97a1',olive:'#a5aa8b'};function bookCoverColor(i){return BOOK_PALETTE[bookInfo(i)?.color]||'#b6afa1';}
function books(parent,x,y,z,n,maxHeight=.32,scale=1,start=0){for(let i=0;i<n;i++){const meta=bookInfo(start+i),w=(.08+.04*rand())*scale,h=maxHeight*(.7+rand()*.3),g=actionable(group(parent,x+i*.126*scale,y+h/2,z),'book:'+meta.id);block(g,w,h,.22*scale,bookCoverColor(start+i),0,0,0,.008);block(g,w*.79,.011,.018,'#e1d6c0',0,-h*.28,.12*scale,0,false);block(g,w*.49,.008,.019,'#e1d6c0',0,h*.29,.12*scale,0,false)}}
function stacked(parent,x,y,z,n,w=.40,d=.34,start=0){for(let i=0;i<n;i++){const meta=bookInfo(start+i),h=.042+.011*rand(),g=actionable(group(parent,x,y+h/2+i*.060,z,(rand()-.5)*.055),'book:'+meta.id),cover='#'+color(bookCoverColor(start+i)).lerp(color('#e9dfca'),.63).getHexString();block(g,w,h,d,cover,0,0,0,.007);block(g,w-.022,h*.59,d-.035,'#e7dfcc',0,0,.015,.003,false);block(g,.009,h*.78,d*.92,cover,-w*.47,0,0,.003,false)}}
function mug(parent,x,y,z,c='#b0ad9c',s=1){const g=group(parent,x,y,z),ceramic=kit?.clay(c)||mat(c,.60);const profile=[[0,0],[.060,0],[.071,.006],[.076,.020],[.082,.130],[.085,.150],[.082,.157],[.073,.157],[.070,.150],[.070,.033],[.062,.021],[0,.021]].map(([r,h])=>new THREE.Vector2(r*s,h*s));const cup=new THREE.Mesh(new THREE.LatheGeometry(profile,32),ceramic);cup.castShadow=true;cup.receiveShadow=true;g.add(cup);const h=new THREE.Mesh(new THREE.TorusGeometry(.055*s,.011*s,10,24),ceramic);h.position.set(.088*s,.077*s,0);h.castShadow=true;h.receiveShadow=true;g.add(h);cyl(g,.069*s,.069*s,.002*s,mat('#493329',.36),0,.141*s,0,32);return g}
function bottle(parent,x,y,z,c='#81907b',h=.31){const g=group(parent,x,y,z);cyl(g,.07,.07,h,c,0,h/2,0);cyl(g,.048,.048,.055,'#bbc4b4',0,h+.027,0);return g}
function createArchitecture(){
 const base=group(scene);block(base,9.70,.22,7.45,'#95836d',-.20,-.18,0,.038);block(base,9.54,.08,7.2,tileMat,-.20,-.025,0,.009,false);
 // rear wall: actual dark-wood storage and headboard sit here.
 const rear=backWall=group(scene,0,0,-3.61);block(rear,9.64,3.55,.15,palette.wall,-.20,1.775,0,.013);block(rear,9.50,.12,.045,'#c9baa3',-.20,.06,.10);walls.push({g:rear,axis:'z',sign:-1});
 // Left wall is an accurately striped, wide curtained window; open architecture gives real depth.
 const left=group(scene,-4.99,0,0);block(left,.15,3.55,.28,palette.wall,0,1.775,-3.49,.012);
 block(left,.15,3.55,.28,palette.wall,0,1.775,3.49,.012);
 block(left,.15,.38,6.7,palette.wall,0,3.36,0,.012);block(left,.15,.68,6.7,palette.wall,0,.34,0,.012);block(left,.055,.11,7.2,'#c9baa3',.10,.055,0);
 const window=actionable(group(left,.09,.70,0,Math.PI/2),'windowControl');window.scale.set(1.41,.88,1);const aluminum=mat('#3b4445',.43,.42);for(const sg of [-1,1])block(window,.105,2.77,.105,aluminum,sg*2.283,1.385,0,.010);for(const yy of [.055,2.715])block(window,4.67,.105,.105,aluminum,0,yy,0,.010);
 skyMat=exterior.previewMaterial;windowSky=new THREE.Mesh(new THREE.PlaneGeometry(4.42,2.53),skyMat);windowSky.position.set(0,1.385,.062);windowSky.castShadow=false;window.add(windowSky);
 // Exterior rain is on the other side of the insect mesh, never on the room floor.
 rainTexture=canvasTex(256,512,(c,w,h)=>{c.clearRect(0,0,w,h);for(let i=0;i<75;i++){const ix=(i*73+31)%w,iy=(i*109+13)%h,ln=12+(i*17)%38;c.strokeStyle='rgba(213,229,239,'+(0.08+(i%5)*.037)+')';c.lineWidth=i%7===0?1.6:.65;c.beginPath();c.moveTo(ix,iy);c.lineTo(ix-5,iy+ln);c.stroke();}});rainTexture.wrapS=rainTexture.wrapT=THREE.RepeatWrapping;rainTexture.repeat.set(2.4,1.8);rainOverlay=new THREE.Mesh(new THREE.PlaneGeometry(4.42,2.53),new THREE.MeshBasicMaterial({map:rainTexture,transparent:true,depthWrite:false,opacity:.55,toneMapped:false}));rainOverlay.position.set(0,1.385,.085);rainOverlay.visible=false;window.add(rainOverlay);
 // User prefers the clean window without a fine wire mesh or dense security grille.
 // Keep only the structural aluminum frame/mullions and one broad transom.
 for(const xx of [-1.55,.05,1.61])block(window,.066,2.61,.085,aluminum,xx,1.37,.142,.006);block(window,4.53,.060,.085,aluminum,0,1.92,.152,.006);
 block(window,4.90,.092,.15,'#ddd7ca',0,.012,.105,.017);block(window,4.80,.026,.16,'#eee9de',0,.061,.105,.009,false);const sillOutlet=group(left,.103,.30,0,Math.PI/2);block(sillOutlet,.19,.145,.026,'#eee8dd',0,0,0,.010);for(let k=0;k<2;k++)block(sillOutlet,.021,.028,.009,'#878b84',-.043+k*.086,0,.018,0,false);
 rod(window,[-2.35,2.85,.23],[2.35,2.85,.23],.045,'#6b665b');
 const curtainSet=group(window,0,2.83,.31);for(let side of [-1,1]){const g=group(curtainSet,side*1.12,0,0);let geometry=new THREE.PlaneGeometry(2.25,3.48,72,26);const pos=geometry.attributes.position;const baseYs=[];for(let i=0;i<pos.count;i++){let x=pos.getX(i),y=pos.getY(i);baseYs.push(y+1.74);pos.setY(i,y-1.74+.045*Math.cos((x+1.125)*23)*(1-Math.abs(y+1.74)/3.48));}const o=new THREE.Mesh(geometry,curtainMat);o.castShadow=true;o.receiveShadow=true;g.add(o);const ringGeo=new THREE.TorusGeometry(.034,.006,7,14),rings=new THREE.InstancedMesh(ringGeo,mat('#a9a49a',.52,.45),11),links=new THREE.InstancedMesh(new THREE.CylinderGeometry(.005,.005,1,6),mat('#8d8980'),11),hookPose=new THREE.Object3D(),linkPose=new THREE.Object3D(),linkDelta=new THREE.Vector3(0,-.031,.082);for(let i=0;i<11;i++){const xx=-1.075+i*.215;hookPose.rotation.y=Math.PI/2;hookPose.position.set(xx,.022,-.08);hookPose.updateMatrix();rings.setMatrixAt(i,hookPose.matrix);linkPose.position.set(xx,-.0175,-.026);linkPose.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),linkDelta.clone().normalize());linkPose.scale.set(1,linkDelta.length(),1);linkPose.updateMatrix();links.setMatrixAt(i,linkPose.matrix);}rings.instanceMatrix.needsUpdate=links.instanceMatrix.needsUpdate=true;rings.computeBoundingSphere();links.computeBoundingSphere();g.add(rings,links);const item={g,side,mesh:o,baseYs,lastGather:-1};curtains.push(item);shapeCurtain(item,0);actionable(g,'curtain')}
 walls.push({g:left,axis:'x',sign:-1});
 // Right wall contains the real dark wooden door and the electrical outlet.
 const right=group(scene,4.59,0,0);block(right,.15,3.55,7.22,palette.wall,0,1.775,0,.012);block(right,.05,.11,7.12,'#c9baa3',-.10,.055,0);
 const door=actionable(group(right,-.105,0,2.06,-Math.PI/2),'door');block(door,1.33,2.43,.075,'#503027',0,1.215,0,.012);block(door,1.19,2.34,.065,darkWood,0,1.17,.056,.008);
 for(let i=0;i<7;i++)block(door,.016,1.46,.025,'#633d2d',-.40+i*.133,1.55,.094,.003);
 block(door,.06,.66,.036,'#a2a4a1',-.44,1.13,.099,.018);rod(door,[-.44,1.15,.12],[-.30,1.15,.18],.024,'#c3c6c5');
 const switchRoot=actionable(group(right,-.12,1.22,1.12),'lamp');block(switchRoot,.07,.14,.16,'#ece5d3',0,0,0,.010);block(switchRoot,.018,.062,.046,'#d0cab9',-.044,.01,0,.004,false);
 const ac=group(right,-.13,2.88,.60,-Math.PI/2);block(ac,1.38,.40,.20,'#e5dfd0',0,0,0,.055);block(ac,1.29,.25,.045,'#f0ebdc',0,.045,.117,.018);block(ac,1.24,.045,.049,'#8f958c',0,-.13,.119,.010);for(let i=0;i<7;i++)block(ac,1.17,.009,.012,'#d9d5ca',0,-.15+i*.013,.141,0,false);block(ac,.095,.035,.013,'#94a090',.49,.02,.146,.003,false);rod(right,[-.15,2.84,1.27],[-.15,2.84,2.75],.035,'#a8aaa0');rod(right,[-.15,2.84,2.75],[-.15,3.10,3.52],.036,'#a8aaa0');
 const outlet=group(right,-.11,.38,3.19,-Math.PI/2);block(outlet,.6,.12,.035,'#eee4ce',0,0,0,.015);for(let i=0;i<4;i++)for(let j=0;j<2;j++)block(outlet,.015,.017,.008,'#9c988c',-.24+i*.16+j*.04,0,.026,0,false);
 walls.push({g:right,axis:'x',sign:1});
 // Fourth (west) wall: plain walls, conduit and outlet; camera-dependent cutaway.
 const front=group(scene,0,0,3.61);block(front,9.62,3.55,.15,palette.wall,-.20,1.775,0,.012);block(front,9.50,.12,.05,'#c9baa3',-.20,.06,-.10);rod(front,[-4.91,3.10,-.105],[4.48,3.10,-.105],.036,'#a8aaa0');const wallOutlet=group(front,.02,.70,-.105,Math.PI);block(wallOutlet,.59,.13,.035,'#eee5cf',0,0,0,.015);for(let i=0;i<4;i++)for(let j=0;j<2;j++)block(wallOutlet,.016,.018,.009,'#a59b89',-.24+i*.16+j*.04,0,.024,0,false);walls.push({g:front,axis:'z',sign:1});block(base,9.62,.12,.13,'#c4b298',-.20,.025,3.59,.012,false);
 // The photographed room has exactly one horizontal white wall batten above the wardrobe.
 const lightFixture=actionable(group(rear,-3.17,3.17,.13),'lamp');block(lightFixture,1.78,.115,.065,'#e5e7e7',0,0,0,.025);for(const end of [-1,1]){block(lightFixture,.077,.093,.085,'#d9dcda',end*.86,0,.034,.013);const screw=cyl(lightFixture,.010,.010,.004,'#84908d',end*.86,0,.080,12);screw.rotation.x=Math.PI/2;}
 tubeLight=new THREE.MeshStandardMaterial({color:'#f4f7fa',emissive:'#eaf4ff',emissiveIntensity:0,roughness:.87});block(lightFixture,1.68,.077,.063,tubeLight,0,0,.056,.034,false);
 // Direct fluorescent/LED batten: a true elongated area emitter aligned to the actual fixture.
 const tubeArea=new THREE.RectAreaLight('#eaf2ff',0,1.68,.110);tubeArea.position.set(-3.17,3.16,-3.34);tubeArea.lookAt(-3.17,1.15,1.0);tubeArea.userData.tubeLevel=390;scene.add(tubeArea);wallLampLights.push(tubeArea);
 // Secondary diffuse radiance from the large pale wall/ceiling region illuminated by the same tube.
 // The broad area proxy is not a second fixture; zero energy when the real tube is off.
 const tubeBounce=new THREE.RectAreaLight('#eef2f3',0,5.0,2.65);tubeBounce.position.set(-1.95,2.48,-3.39);tubeBounce.lookAt(-1.95,2.48,1.15);tubeBounce.userData.tubeLevel=7.2;scene.add(tubeBounce);wallLampLights.push(tubeBounce);
 // Low local backspill from the snap-on white diffuser, avoiding singular bright floor reflections.
 for(const dx of [-.52,.52]){const light=new THREE.PointLight('#e4f0ff',0,8.5,2);light.position.set(-3.17+dx,3.08,-3.29);light.userData.tubeLevel=1.85;scene.add(light);wallLampLights.push(light);}
 lampLight=tubeArea;
 // Window diffuse sky light is approximated by two soft, aperture-local sources. No ceiling/fake fill.
 for(const z of [-1.60,1.60]){const l=new THREE.PointLight('#d7e3ea',0,11,2);l.position.set(-4.66,2.10,z);scene.add(l);windowLights.push(l);}
}
function shapeCurtain(item,gather){gather=Math.max(0,Math.min(1,gather));if(Math.abs(item.lastGather-gather)<.008)return;item.lastGather=gather;const pos=item.mesh.geometry.attributes.position,amp=mix(.052,.075,gather);for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=item.baseYs[i];pos.setZ(i,amp*Math.sin((x+1.125)*23)+.018*Math.sin(y*3));}pos.needsUpdate=true;item.mesh.geometry.computeVertexNormals();item.mesh.geometry.computeBoundingSphere();}
function createShadowShells(){
 const proxyMaterial=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:THREE.DoubleSide});proxyMaterial.shadowSide=THREE.DoubleSide;
 const shell=(parent,w,h,d,x,y,z)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),proxyMaterial);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=false;parent.add(m);return m;};
 for(const w of walls){const p=w.proxy=new THREE.Group();p.name='cutaway-shadow-only';scene.add(p);if(w.axis==='x'&&w.sign===-1){for(const z of [-3.49,3.49])shell(p,.15,3.55,.28,-4.99,1.775,z);shell(p,.15,.38,6.7,-4.99,3.36,0);shell(p,.15,.68,6.7,-4.99,.34,0);shell(p,.085,.053,6.35,-4.75,.70+.88*1.92,0);for(const z of [-2.18,-.07,2.27])shell(p,.085,2.30,.093,-4.75,1.90,z);for(const {g} of curtains){const source=g.children.find(c=>c.isMesh);if(source){const m=new THREE.Mesh(source.geometry,proxyMaterial);m.matrixAutoUpdate=false;m.castShadow=true;m.receiveShadow=false;m.visible=false;scene.add(m);curtainShadowMeshes.push({source,m,wall:w});}}}else if(w.axis==='x'){shell(p,.15,3.55,7.22,4.59,1.775,0);}else {shell(p,9.64,3.55,.15,-.20,1.775,w.sign*3.61);}p.visible=false;}
}
function syncWallVisibility(){const p=camera.position;for(const wall of walls){const v=wall.axis==='x'?p.x:p.z,want=povActive||(lastOrbitView==='window'&&camera.position.x>-4.76)||v*wall.sign<1.8;if(wall.g.visible!==want){wall.g.visible=want;renderer.shadowMap.needsUpdate=true;}if(wall.proxy)wall.proxy.visible=!want;}for(const {source,m,wall} of curtainShadowMeshes){source.updateWorldMatrix(true,false);m.matrix.copy(source.matrixWorld);m.matrixWorldNeedsUpdate=true;m.visible=!wall.g.visible;}}
function createStorage(){const W=group(scene,-3.55,0,-3.04);W.scale.x=1.07;block(W,1.46,2.69,.88,kit.vertical,0,1.345,0,.03);block(W,1.58,.10,.98,palette.woodDark,0,2.71,0,.02);block(W,1.52,.10,.93,palette.woodDark,0,.06,0,.02);
 for(let s of [-1,1]){block(W,.65,2.51,.065,palette.wood, .365*s,1.38,.485,.025);block(W,.47,2.21,.03,palette.woodDark,.365*s,1.40,.527,.04);block(W,.40,2.13,.024,kit.vertical,.365*s,1.4,.552,.035);const hx=.10*s;const pull=new THREE.CatmullRomCurve3([[hx,1.20,.562],[hx,1.235,.612],[hx,1.33,.625],[hx,1.425,.612],[hx,1.46,.562]].map(v=>new THREE.Vector3(...v)));const handle=new THREE.Mesh(new THREE.TubeGeometry(pull,24,.013,8,false),kit.brass);handle.castShadow=true;W.add(handle);for(const yy of [1.20,1.46]){const post=cyl(W,.024,.024,.018,kit.brass,hx,yy,.566,12);post.rotation.x=Math.PI/2;}}
 // mirror motif from the reference; matte faux reflection avoids leaking a photograph.
 mirrorRT=new THREE.WebGLRenderTarget(64,104,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:true});mirrorRT.texture.colorSpace=THREE.LinearSRGBColorSpace;const mirrorMat=new THREE.MeshBasicMaterial({color:'#c4cfc5',map:mirrorRT.texture,toneMapped:true});mirrorMat.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#ifdef USE_MAP
vec4 refl=texture2D(map,vMapUv)*0.36;
refl+=(texture2D(map,vMapUv+vec2(.021,.0))+texture2D(map,vMapUv-vec2(.021,.0))+texture2D(map,vMapUv+vec2(.0,.018))+texture2D(map,vMapUv-vec2(.0,.018)))*0.16;
diffuseColor*=refl;
#endif`);};mirrorMat.customProgramCacheKey=()=> 'room-soft-mirror-v7';const shape=new THREE.Shape();shape.moveTo(-.205,-.87);shape.lineTo(.205,-.87);shape.lineTo(.205,.62);shape.absarc(0,.62,.205,0,Math.PI,false);shape.lineTo(-.205,-.87);const mg=new THREE.ExtrudeGeometry(shape,{depth:.018,bevelEnabled:true,bevelSize:.006,bevelThickness:.006,bevelSegments:2,curveSegments:20});const mirror=new THREE.Mesh(mg,mirrorMat);const uv=mg.attributes.uv,mp=mg.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,(mp.getX(i)+.22)/.44,(mp.getY(i)+.89)/1.73);uv.needsUpdate=true;mirror.position.set(.365,1.53,.574);mirror.receiveShadow=true;W.add(mirror);mirrorMesh=mirror;mirrorCamera=new THREE.PerspectiveCamera(61,64/104,.08,18);mirrorCamera.position.set(-3.55+.365*1.07,1.62,-2.43);mirrorCamera.lookAt(-1.46,1.22,1.0);
 const B=actionable(group(scene,-1.86,0,-3.17),'bookshelf');B.scale.x=1.24;block(B,1.31,2.1,.055,darkWood,0,1.05,-.35,.012);for(let i=0;i<5;i++){block(B,1.33,.065,.76,palette.woodDark,0,.07+i*.49,.01,.008);if(i<4){let y=.105+i*.49;block(B,1.20,.41,.035,'#553321',0,y+.2,-.37,0);if(i===0){stacked(B,-.34,y,.17,5,.48);stacked(B,.31,y,.15,5,.39)}else if(i===1){books(B,-.49,y,.19,5,.35,.95,0);stacked(B,.37,y,.18,3,.39,.29,3)}else if(i===2){stacked(B,-.28,y,.18,4,.45,.32,2);mug(B,.20,y,.20,'#d9c5aa',.85);sphere(B,.46,y+.13,.13,.11,.13,.09,'#e4b7b1')}else{books(B,-.48,y,.18,3,.33,1,3);bottle(B,.12,y,.17,'#bcad81',.20);sphere(B,.41,y+.13,.13,.12,.13,.12,'#a9c0a1')}}}
 block(B,.055,2.08,.75,palette.woodDark,-.66,1.04,.02);block(B,.055,2.08,.75,palette.woodDark,.66,1.04,.02);block(B,1.41,.075,.81,palette.woodDark,0,2.12,.02,.01);stacked(B,-.39,2.16,.08,2,.31);bottle(B,.12,2.16,.11,'#c7d0ca',.35);plant(B,.43,2.16,.12,.59);
 const N=group(scene,.45,0,-2.99);block(N,2.78,.58,.80,darkWood,0,.335,0,.021);block(N,1.38,.29,.80,darkWood,.70,.770,0,.014);block(N,1.37,.29,.052,darkWood,-.70,.770,-.374,.006);block(N,.060,.29,.80,darkWood,-1.36,.770,0,.006);block(N,.052,.29,.80,darkWood,-.014,.770,0,.006);block(N,2.88,.075,.91,kit.trim,0,.95,0,.026);
 for(let i=0;i<3;i++){const yy=.22+i*.26,g=i===2?actionable(group(N,-.69,yy,.432),'drawer'):group(N,-.69,yy,.432);block(g,1.32,.25,.055,darkWood,0,0,0,.018);rod(g,[-.16,.01,.045],[.16,.01,.045],.016,kit.brass);for(const xx of [-.16,.16]){const post=cyl(g,.030,.030,.018,kit.brass,xx,.01,.039,12);post.rotation.x=Math.PI/2;}if(i===2){drawerMesh=g;block(g,1.20,.027,.39,oakMat,0,-.102,-.20,.004);for(const x of [-.59,.59])block(g,.024,.14,.39,kit.trim,x,-.022,-.20,.004);block(g,1.18,.14,.023,kit.trim,0,-.021,-.39,.004);const divider=block(g,1.16,.045,.018,kit.trim,0,-.068,-.171,.003);for(const [j,k] of ['key','tape','clip','pencil','ruler','card'].entries()){const it=group(g,(-.39+(j%3)*.39),-.068,j<3?-.062:-.265);drawerItems.set(k,it);if(k==='key'){const t=new THREE.Mesh(new THREE.TorusGeometry(.027,.006,6,15),kit.brass);t.rotation.x=Math.PI/2;t.position.set(-.025,.014,0);it.add(t);block(it,.085,.011,.014,kit.brass,.023,.014,0,.003);block(it,.017,.011,.028,kit.brass,.055,.014,.012,.002);}else if(k==='tape'){const t=new THREE.Mesh(new THREE.TorusGeometry(.036,.013,8,20),mat('#c18f80'));t.rotation.x=Math.PI/2;t.position.y=.017;it.add(t);}else if(k==='clip'){block(it,.043,.025,.055,'#596966',0,.012,0,.004);rod(it,[-.015,.022,.022],[-.027,.041,-.01],.004,kit.brass);rod(it,[.015,.022,.022],[.027,.041,-.01],.004,kit.brass);}else if(k==='pencil'){rod(it,[-.070,.012,0],[.065,.012,0],.008,'#c4a264');rod(it,[.065,.012,0],[.080,.012,0],.004,'#524732');}else if(k==='ruler'){block(it,.132,.008,.033,oakMat,0,.008,0,.003);for(let n=0;n<6;n++)block(it,.002,.003,.011,'#685644',-.05+n*.02,.013,.006,0,false);}else block(it,.103,.006,.065,'#eae5d7',0,.007,0,.002);}
}}
 block(N,1.28,.80,.067,palette.wood,.69,.49,.438,.020);block(N,1.07,.61,.029,palette.woodDark,.69,.49,.48,.030);block(N,.98,.52,.025,darkWood,.69,.49,.50,.021);rod(N,[.22,.39,.54],[.22,.66,.54],.021,'#d0b382');
 for(let xx of [-1.33,1.33])for(let zz of [-.30,.30])block(N,.13,.16,.11,palette.woodDark,xx,.075,zz,.025);
 bottle(N,-1.0,.99,.10,'#9fbdc5',.31);mug(N,1.04,.99,.22,'#f5e6d1',.81);block(N,.45,.12,.32,'#dee0d6',-.30,1.05,.15,.044);block(N,.38,.36,.12,'#7196a1',-.97,1.18,-.18,.020);bottle(N,.64,.99,.1,'#a8b1a0',.21);bottle(N,.94,.99,-.19,'#8daabb',.32);block(N,.22,.045,.16,'#e6dcc9',1.19,1.015,.30,.024);
 const night=actionable(group(N,1.24,.99,-.13),'nightLamp');const baseMaterial=kit.clay('#d7c9b3');cyl(night,.103,.111,.046,baseMaterial,0,.023,0,24);cyl(night,.025,.032,.115,kit.brass,0,.095,0,18);cyl(night,.083,.09,.024,'#bfa984',0,.151,0,24);nightLampShade=new THREE.MeshStandardMaterial({color:'#f2e4cf',emissive:'#ffc475',emissiveIntensity:0,roughness:.85,metalness:0});sphere(night,0,.215,0,.116,.087,.116,nightLampShade);cyl(night,.105,.114,.017,'#ddd2bb',0,.160,0,24);sphere(night,0,.305,0,.022,.015,.022,'#d3b989',false);
 nightLampLight=new THREE.PointLight('#ffca83',0,3.1,2);nightLampLight.position.set(N.position.x+1.24,1.205,N.position.z-.13);scene.add(nightLampLight);

 const bin=group(scene,-.69,0,-2.30);cyl(bin,.19,.15,.37,'#b84b3b',0,.19,0,18);cyl(bin,.181,.181,.019,'#9a3f33',0,.376,0,18);sphere(bin,-.03,.39,.02,.11,.045,.12,'#ddd8d0',false);

}
function createBed(){const bed=actionable(group(scene,3.30,0,-1.63),'sleep');bed.scale.set(1.20,1,1.27);
 block(bed,1.97,.45,2.9,darkWood,0,.255,0,.036);block(bed,2.02,.23,2.95,kit.trim,0,.19,0,.025);
 block(bed,1.91,.29,2.81,plaidMat,0,.595,.03,.10);
 const hs=new THREE.Shape();hs.moveTo(-.99,.12);hs.lineTo(.99,.12);hs.lineTo(.99,.80);hs.bezierCurveTo(.98,.96,.52,1.205,0,1.207);hs.bezierCurveTo(-.52,1.205,-.98,.96,-.99,.80);hs.lineTo(-.99,.12);const hb=new THREE.Mesh(new THREE.ExtrudeGeometry(hs,{depth:.13,bevelEnabled:true,bevelSize:.027,bevelThickness:.018,bevelSegments:3,curveSegments:28}),kit.vertical);hb.position.z=-1.55;hb.castShadow=true;hb.receiveShadow=true;bed.add(hb);
 const inset=new THREE.Shape();inset.moveTo(-.88,.39);inset.lineTo(.88,.39);inset.lineTo(.88,.80);inset.bezierCurveTo(.82,.94,.46,1.11,0,1.12);inset.bezierCurveTo(-.46,1.11,-.82,.94,-.88,.80);inset.lineTo(-.88,.39);const panel=new THREE.Mesh(new THREE.ExtrudeGeometry(inset,{depth:.025,bevelEnabled:true,bevelSize:.018,bevelThickness:.011,bevelSegments:2,curveSegments:22}),darkWood);panel.position.z=-1.398;panel.receiveShadow=true;bed.add(panel);
 block(bed,1.93,.38,.12,kit.trim,0,.29,1.46,.05);
 const pillow=block(bed,1.63,.18,.57,kit.pillow,0,.855,-.99,.085);const p2=block(bed,1.43,.16,.49,kit.pillow,0,.96,-.98,.07);p2.rotation.y=-.015;
 const NX=44,NZ=40,g=new THREE.PlaneGeometry(1.97,1.48,NX,NZ),pos=g.attributes.position;
 for(let i=0;i<pos.count;i++){const x=pos.getX(i),v=pos.getY(i),xx=x+.06*Math.sin(v*5.2+x*2.1),zz=v+.13*Math.sin(x*3.5)+.065*Math.sin(x*8-v*3);const pile=.20*Math.exp(-((x+.37)**2*5.2+(v+.12)**2*9.4))+.13*Math.exp(-((x-.51)**2*7.3+(v-.21)**2*9));const fold=.029*Math.sin(x*14+v*9)+.047*Math.sin(x*7.5-v*8.5)*Math.sin(v*5.2+x*.9);const edge=Math.max(0,(Math.abs(xx)-.95)/.10,(-zz+.62-1.40)/.12);const height=Math.max(.018,.045+pile+fold)-Math.min(.095,edge*.09);pos.setXYZ(i,xx,zz,height)}g.computeVertexNormals();const blanket=new THREE.Mesh(g,floralMat);blanket.rotation.x=-Math.PI/2;blanket.position.set(0,.752,.62);blanket.castShadow=true;blanket.receiveShadow=true;bed.add(blanket);
 const outline=[];for(let ix=0;ix<=NX;ix++)outline.push(ix);for(let iy=1;iy<=NZ;iy++)outline.push(iy*(NX+1)+NX);for(let ix=NX-1;ix>=0;ix--)outline.push(NZ*(NX+1)+ix);for(let iy=NZ-1;iy>=1;iy--)outline.push(iy*(NX+1));const seamPoints=outline.map(i=>new THREE.Vector3(pos.getX(i),pos.getZ(i)+.746,-pos.getY(i)+.62));const seam=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seamPoints,true),136,.009,5,true),kit.pillow);seam.castShadow=true;seam.receiveShadow=true;bed.add(seam);


}
function createDesk(){const D=actionable(group(scene,-2.59,0,-1.02),'working');block(D,1.47,.10,3.04,oakMat,0,.84,0,.024);for(let x of [-.62,.62])for(let z of [-1.37,1.37])block(D,.105,.78,.105,'#e9e3d6',x,.39,z,.012);for(let z of [-1.36,1.36])block(D,1.25,.06,.055,'#e9e3d6',0,.72,z,.005);
 block(D,1.23,.012,2.02,kit.deskMat,.04,.90,-.10,.04,false);
 const stand=group(D,-.28,.905,-.52,Math.PI/2);block(stand,.81,.035,.58,'#293235',0,.16,0,.012);block(stand,.72,.011,.49,'#465154',0,.182,0,.009,false);for(const xx of [-.29,.29])block(stand,.11,.016,.49,'#394344',xx,.187,0,.007,false);for(let ss of [-1,1]){rod(stand,[ss*.26,0,.20],[ss*.26,.15,-.16],.021,'#454e50');rod(stand,[ss*.26,0,-.19],[ss*.26,.15,-.16],.021,'#454e50');block(stand,.12,.014,.36,'#394548',ss*.26,.006,.02,.006);sphere(stand,ss*.26,.151,-.16,.035,.035,.025,'#6b7475',false)}const laptop=actionable(group(D,-.25,1.095,-.52,Math.PI/2),'desktop');block(laptop,.78,.036,.55,'#30373b',0,.02,0,.026);const screen=group(laptop,0,.033,-.26);screen.rotation.x=-.10;block(screen,.78,.50,.04,'#32383c',0,.25,0,.027);screenCanvas=document.createElement('canvas');screenCanvas.width=matchMedia('(max-width:760px)').matches?1536:2048;screenCanvas.height=screenCanvas.width*5/8;screenCtx=screenCanvas.getContext('2d');screenTex=new THREE.CanvasTexture(screenCanvas);screenTex.colorSpace=THREE.SRGBColorSpace;screenTex.anisotropy=Math.min(16,renderer.capabilities.getMaxAnisotropy()||1);screenTex.minFilter=THREE.LinearMipmapLinearFilter;pcScreen=new THREE.MeshStandardMaterial({map:screenTex,emissiveMap:screenTex,emissive:0xffffff,emissiveIntensity:.6,roughness:.85});block(screen,.72,.43,.012,pcScreen,0,.25,.027,0,false);
 addKeyboard(renderer,laptop,block,true);block(laptop,.22,.006,.12,'#586265',0,.043,.18,.008,false);block(laptop,.012,.025,.044,'#161e20',-.392,.024,-.08,.003,false);block(laptop,.035,.027,.041,'#333a3b',-.414,.024,-.08,.006);
 const K=group(D,.54,.91,-.52,Math.PI/2);block(K,.76,.025,.26,'#c2c9c7',0,.013,0,.017);addKeyboard(renderer,K,block,false);
 sphere(D,.40,.95,-1.16,.088,.042,.126,'#434d4d');block(D,.072,.013,.07,'#79c0aa',.4,.987,-1.16,.025,false);
 bottle(D,-.40,.90,.46,'#91aa8a',.31);mug(D,-.38,.90,.15,'#b4a087',1.06);mugProp=actionable(mug(D,.62,.90,-.035,'#e1d4bd',.92),'water');mugProp.rotation.y=Math.PI/2;drinkHome=mugProp.position.clone();block(D,.28,.045,.22,'#eee0c4',-.08,.934,.68,.025);const notebook=actionable(group(D,.105,.903,.43,.14),'notebook');block(notebook,.35,.026,.27,'#879583',0,.013,0,.009);block(notebook,.329,.019,.252,'#d7cdb8',0,.031,0,.006,false);const pages=new THREE.Mesh(new THREE.PlaneGeometry(.325,.247),notebookPaper(renderer));pages.rotation.x=-Math.PI/2;pages.position.y=.041;pages.receiveShadow=true;notebook.add(pages);rod(notebook,[0,.042,-.122],[0,.042,.122],.0023,'#b0a58d');const pencil=rod(notebook,[.18,.009,-.11],[.18,.009,.095],.007,'#bf9b6d');sphere(notebook,.18,.009,.099,.006,.006,.014,'#4c4940',false);
 const focusClock=actionable(group(D,.38,.903,.86,Math.PI/2),'focusClock');block(focusClock,.225,.045,.108,'#d4c8b3',0,.022,0,.014);block(focusClock,.224,.145,.105,'#e6dfd1',0,.102,0,.018);focusClockCanvas=document.createElement('canvas');focusClockCanvas.width=384;focusClockCanvas.height=192;focusClockCtx=focusClockCanvas.getContext('2d');focusClockTex=new THREE.CanvasTexture(focusClockCanvas);focusClockTex.colorSpace=THREE.SRGBColorSpace;focusClockTex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()||1);const focusDisplay=new THREE.MeshStandardMaterial({map:focusClockTex,emissiveMap:focusClockTex,emissive:0xffffff,emissiveIntensity:.28,roughness:.76});block(focusClock,.194,.105,.008,focusDisplay,0,.105,.057,.006,false);sphere(focusClock,.078,.036,.058,.006,.006,.003,'#93ab82',false);
 const pencilCup=cyl(D,.105,.10,.18,'#838f90',-.43,.99,.76);for(let i=0;i<6;i++){const x=-.5+rand()*.13,z=.70+rand()*.10;rod(D,[x,1.02,z],[x+.025*(rand()-.5),1.22+rand()*.08,z+.03],.009,['#d3a65c','#738c76','#494c4c'][i%3])}
 // No desk lamp: the sole real light is the wall-mounted white tube above the wardrobe.
 // Referenced ergonomic chair: five-wheel base, dark padded seat and high back.
 const C=actionable(group(scene,-1.31,0,-1.54,-Math.PI/2),'working');cyl(C,.07,.085,.36,'#a5aaa8',0,.25,0);for(let i=0;i<5;i++){let a=i*Math.PI*2/5,x=Math.cos(a)*.35,z=Math.sin(a)*.35;rod(C,[0,.10,0],[x,.10,z],.034,'#929b98');const wheel=cyl(C,.069,.069,.034,'#4e5657',x,.065,z);wheel.rotation.x=Math.PI/2}
 block(C,.57,.12,.57,'#3b474b',0,.48,0,.050);block(C,.59,.105,.59,kit.chairFabric,0,.55,.015,.052);sphere(C,0,.579,.02,.284,.061,.290,kit.chairFabric);
 const bs=new THREE.Shape();bs.moveTo(-.23,0);bs.bezierCurveTo(-.33,.06,-.29,.24,-.26,.44);bs.bezierCurveTo(-.25,.63,-.23,.68,-.16,.69);bs.lineTo(.16,.69);bs.bezierCurveTo(.23,.68,.25,.63,.26,.44);bs.bezierCurveTo(.29,.24,.33,.06,.23,0);bs.closePath();const backMesh=new THREE.Mesh(new THREE.ExtrudeGeometry(bs,{depth:.075,bevelEnabled:true,bevelSize:.026,bevelThickness:.018,bevelSegments:3,curveSegments:18}),kit.chairFabric);backMesh.position.set(0,.62,-.335);backMesh.rotation.x=-.105;backMesh.castShadow=true;backMesh.receiveShadow=true;C.add(backMesh);
 const lumbar=sphere(C,0,.79,-.213,.23,.12,.067,kit.chairFabric);lumbar.rotation.x=-.10;
 block(C,.46,.18,.12,kit.chairFabric,0,1.35,-.283,.055);const seamMat=mat('#647074',.93);const seamGroup=group(C,0,.62,-.335);seamGroup.rotation.x=-.105;const seamPts=[[-.215,.06,.098],[-.255,.18,.098],[-.232,.41,.098],[-.20,.59,.098],[-.145,.638,.098],[.145,.638,.098],[.20,.59,.098],[.232,.41,.098],[.255,.18,.098],[.215,.06,.098]].map(p=>new THREE.Vector3(...p));const seamMesh=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seamPts),48,.0028,5,false),seamMat);seamMesh.receiveShadow=true;seamGroup.add(seamMesh);
 for(let s of [-1,1]){rod(C,[s*.29,.49,-.04],[s*.35,.72,-.04],.028,'#626b68');block(C,.115,.055,.32,'#465254',s*.35,.735,.035,.025)}
}
function createLounge(){
 loungeRoot=group(scene);const rug=group(loungeRoot,-2.62,.006,1.99);const t=canvasTex(512,384,(c,w,h)=>{c.fillStyle='#d6b99c';c.fillRect(0,0,w,h);c.strokeStyle='#f4e6d1';c.lineWidth=12;c.strokeRect(14,14,w-28,h-28);c.lineWidth=2;for(let i=0;i<80;i++){c.strokeStyle=i%5?'rgba(116,91,72,.12)':'rgba(255,255,255,.15)';c.beginPath();c.moveTo(i*w/80,0);c.lineTo(i*w/80,h);c.stroke()}c.strokeStyle='#e4d5bf';c.lineWidth=5;for(let i=0;i<4;i++)c.strokeRect(28+i*12,28+i*12,w-56-i*24,h-56-i*24)});block(rug,2.85,.035,2.57,textureMaterial(t,1),0,.012,0,.03,false);
 for(let i=0;i<22;i++)for(let s of [-1,1])block(rug,.055,.015,.16,'#cbb39b',-1.29+i*.123,.02,s*1.31,.005,false);
 const S=actionable(group(loungeRoot,-3.42,0,1.97,Math.PI/2),'idle');block(S,2.18,.32,.84,'#b6ad94',0,.22,0,.10);for(let s of [-1,1])for(let z of [-.26,.26])block(S,.12,.16,.12,palette.woodDark,s*.89,.08,z,.018);
 block(S,1.89,.54,.22,'#bdb69b',0,.62,-.33,.1);for(let s of [-1,1]){block(S,.21,.44,.85,'#beb49a',s*.99,.45,0,.085);block(S,.88,.15,.62,'#d4c6a6',s*.45,.46,.035,.07);const b=block(S,.41,.37,.15,s===-1?'#98ad8b':'#e1c0a1',s*.65,.74,-.20,.065);b.rotation.z=s*.15}
 const T=actionable(group(loungeRoot,-2.16,0,1.99),'record');const top=cyl(T,.53,.53,.075,oakMat,0,.46,0,32);top.scale.z=.73;for(let i=0;i<3;i++){const a=i*2.094;rod(T,[Math.cos(a)*.36,.42,Math.sin(a)*.25],[Math.cos(a)*.43,.04,Math.sin(a)*.31],.035,palette.woodDark)}
 stacked(T,-.20,.50,.03,2,.27,.22);mug(T,.25,.50,.12,'#e7dfce',.78);
 const record=actionable(group(loungeRoot,-2.07,0,3.25),'record');block(record,.60,.75,.61,darkWood,0,.41,0,.025);block(record,.63,.06,.64,palette.woodDark,0,.8,0,.018);block(record,.49,.37,.037,'#5f4134',0,.45,.33,.015);for(let i=0;i<3;i++)block(record,.37,.022,.04,'#a98f75',0,.40+i*.07,.36,.006);
 block(record,.53,.10,.49,'#c8a77b',0,.88,0,.02);recordDisk=group(record,-.035,.945,-.015);cyl(recordDisk,.20,.20,.018,'#293237',0,0,0,32);for(let i=0;i<4;i++){const ring=new THREE.Mesh(new THREE.RingGeometry(.08+i*.028,.082+i*.028,40),new THREE.MeshBasicMaterial({color:'#536168',side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.01;recordDisk.add(ring)}cyl(recordDisk,.063,.063,.019,'#bd8b50',0,.008,0,24);recordArm=group(record,.21,.945,-.17);rod(recordArm,[0,0,0],[0,.03,.28],.013,'#afafa0');block(recordArm,.05,.027,.065,'#454a46',0,.018,.29,.008);
 plant(loungeRoot,-3.94,0,.76,.84);loungeRoot.visible=!!prefs.lounge;
 // The small ivory chair with folded blanket and backpack in the photos.
 spareChair=actionable(group(scene,-3.95,0,-2.03,Math.PI/2),'idle');for(let xx of [-.26,.26])for(let zz of [-.22,.22])block(spareChair,.055,.47,.06,'#dedbd1',xx,.235,zz,.009);block(spareChair,.65,.075,.59,'#d4bc95',0,.48,0,.025);rod(spareChair,[-.27,.4,-.26],[-.27,.98,-.28],.034,'#e0ddd0');rod(spareChair,[.27,.4,-.26],[.27,.98,-.28],.034,'#e0ddd0');block(spareChair,.60,.21,.07,'#e0ddd0',0,.87,-.28,.034);block(spareChair,.55,.09,.32,'#b9c2b2',-.005,.56,-.13,.04);block(spareChair,.53,.10,.22,'#c7d1c3',-.025,.645,-.24,.042);const bag=group(scene,-4.12,0,-2.56);block(bag,.40,.50,.22,'#303c40',0,.25,0,.07);block(bag,.33,.17,.065,'#3a474b',0,.15,.137,.025);
}
function createDetails(){
 // Actual mint suitcase, workout dumbbells and broom visible in the reference.
 const suitcase=actionable(group(scene,-.76,0,3.15),'greet');block(suitcase,.86,1.15,.46,'#aac9b0',0,.63,0,.055);for(let i=0;i<9;i++)block(suitcase,.022,1.05,.022,'#87b39c',-.35+i*.087,.63,.245,.01,false);for(let x of [-.37,.37])for(let z of [-.18,.18]){const w=cyl(suitcase,.07,.07,.07,'#46584e',x,.07,z);w.rotation.z=Math.PI/2}rod(suitcase,[-.18,1.25,0],[.18,1.25,0],.026,'#66796b');for(let x of [-.37,.37])block(suitcase,.085,.10,.47,'#b8bdb0',x,1.15,0,.015);
 for(let n=0;n<2;n++){const db=group(scene,1.28+n*.76,.11,3.13,.18+n*.2);rod(db,[-.19,0,0],[.19,0,0],.044,'#7a8381');for(let s of [-1,1])for(let i=0;i<2;i++){let c=cyl(db,.13,.13,.095,'#353b3b',s*(.16+i*.08),0,0,10);c.rotation.z=Math.PI/2}}
 const broom=group(scene,-4.28,0,3.11,.2);rod(broom,[0,.17,0],[.09,1.81,0],.024,'#a84d43');block(broom,.34,.10,.19,'#545b3d',0,.07,0,.014);const dustpan=group(scene,-4.06,0,3.22);block(dustpan,.31,.035,.35,'#c24f42',0,.025,0,.02);rod(dustpan,[0,.05,.12],[0,1.14,.12],.022,'#b95445');
 const art=group(backWall,1.25,2.06,.16);block(art,.16,.39,.06,'#9e8070',0,0,0,.012);block(art,.09,.22,.025,'#d1c3aa',0,0,.045,.007,false);sphere(art,0,.03,.058,.029,.055,.013,'#c2a96b',false);
 // Actual low floor power strip, an adapter brick and a single coherent laptop supply route.
 const ext=group(scene,-3.53,0,-.47);block(ext,.40,.045,.120,'#e6e4db',0,.024,0,.014);block(ext,.044,.015,.072,'#9ca799',-.166,.050,0,.006,false);for(let i=0;i<3;i++){const x=-.105+i*.105;for(let j=0;j<2;j++)block(ext,.017,.004,.025,'#747873',x-.019+j*.038,.049,0,.002,false);block(ext,.014,.004,.014,'#747873',x,.049,.032,.002,false);}
 const brick=group(scene,-3.055,0,-.53,.10);block(brick,.235,.067,.121,'#343a3c',0,.037,0,.015);block(brick,.208,.009,.093,'#424a4b',0,.072,0,.008,false);block(brick,.135,.004,.054,'#666e6e',0,.078,.008,.003,false);block(brick,.036,.029,.038,'#2b3031',-.124,.038,0,.006);block(brick,.039,.029,.036,'#2b3030',.125,.038,0,.006);
 // A small molded laptop charging plug exits the actual left side, then gravity
 // carries its lead over the outer edge (not through the desk), behind the leg,
 // into the adapter on the floor. The second cord goes to the occupied strip.
 function cord(points,r=.009,co='#343938'){const cv=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),false,'centripetal');cableCurves.push({curve:cv,r,points});const m=new THREE.Mesh(new THREE.TubeGeometry(cv,Math.max(28,points.length*5),r,7,false),mat(co,.96));m.castShadow=false;m.receiveShadow=true;scene.add(m);return m;}
 cord([[-2.92,1.119,-1.112],[-2.99,1.105,-1.045],[-3.10,.963,-1.02],[-3.25,.921,-.995],[-3.329,.918,-.985],[-3.356,.861,-.981],[-3.374,.68,-.975],[-3.37,.39,-.96],[-3.352,.092,-.94],[-3.29,.037,-.82],[-3.15,.032,-.71],[-2.99,.035,-.63],[-2.927,.038,-.543]],.0095);
 const cableClip=group(scene,-3.337,.785,-.982);block(cableClip,.032,.046,.064,'#b5b2a5',0,0,0,.006,false);block(cableClip,.018,.024,.045,'#464b49',-.015,-.006,0,.003,false);
 // Adapter mains lead with slack, then a molded plug inserted into a visible socket.
 const plug=group(ext,-.003,.047,0,.02);block(plug,.071,.047,.077,'#3d4343',0,.022,0,.011);block(plug,.024,.020,.035,'#323939',.041,.023,0,.008);cord([[-3.181,.038,-.518],[-3.248,.032,-.48],[-3.322,.033,-.415],[-3.382,.032,-.400],[-3.433,.041,-.437],[-3.492,.068,-.47]],.010);
 // The strip's input lead stays low and follows the floor/perimeter to the real
 // outlet on the lower window wall. No unattached wire ends or electrical instructions.
 const mainsPlug=group(scene,-4.847,.30,.0);block(mainsPlug,.046,.068,.077,'#e7e4d9',0,0,0,.012);block(mainsPlug,.030,.028,.032,'#d6d2c7',.033,-.024,0,.007);
 cord([[-3.733,.036,-.469],[-3.79,.034,-.455],[-3.91,.034,-.47],[-4.045,.034,-.42],[-4.28,.034,-.38],[-4.56,.034,-.27],[-4.835,.034,-.11],[-4.851,.065,-.055],[-4.846,.168,-.02],[-4.814,.276,0]],.008,'#e0ddd2');
 const kettle=group(scene,-3.45,0,.75);cyl(kettle,.13,.13,.42,'#eeece5',0,.21,0);cyl(kettle,.11,.11,.035,'#f5f0e7',0,.435,0);rod(kettle,[.13,.31,0],[.21,.14,0],.022,'#e9e6df');
 // wall clock, tucked above the nightstand
 const clock=group(backWall,0,2.36,.159);clock.visible=!!prefs.lounge;const disc=cyl(clock,.24,.24,.045,palette.woodDark,0,0,0,32);disc.rotation.x=Math.PI/2;const face=cyl(clock,.215,.215,.022,'#eee0bf',0,0,.027,32);face.rotation.x=Math.PI/2;for(let i=0;i<12;i++){const a=i*Math.PI/6;const tick=block(clock,.012,.029,.006,'#8b7156',Math.sin(a)*.18,Math.cos(a)*.18,.043,0,false);tick.rotation.z=-a}
 const hands=[];for(let len of [.10,.16]){let h=group(clock,0,0,.049);block(h,.014,len,.009,'#705744',0,len*.45,0,.003,false);hands.push(h)}watch={hands,g:clock};
}
function createCharacter(parent=scene,register=true){

 const root=group(parent,register?.5:0,0,register?.65:0),hip=group(root,0,.348,0),torso=group(hip,0,0,0);if(register){root.scale.setScalar(ACTOR_SCALE);actionable(root,'greet');}
 // An original warm ivory plush bean, retaining the single seamless silhouette.
 // Two quiet face palettes share the actual animated mascot geometry.
 const furTex=canvasTex(896,896,(c,w,h)=>{
  // A warm undyed fleece base: softly overlapping tiny loops, never high-contrast spikes.
  c.fillStyle='#ddd6c9';c.fillRect(0,0,w,h);
  const tones=['#c6beaf','#d1c9bb','#d9d2c4','#e7dfd1','#ede8dd','#f3eee3'];
  for(let i=0;i<52000;i++){const x=rand()*w,y=rand()*h,l=1.8+rand()*5.5,dx=(rand()-.5)*4.2;
   c.strokeStyle=tones[Math.floor(rand()*tones.length)];c.globalAlpha=.15+rand()*.56;c.lineWidth=.38+rand()*.92;
   c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+dx-1,y+l*.23,x+dx+1,y+l*.58,x+dx*.65,y+l*.86);c.stroke()
  }c.globalAlpha=1;
 });
 const furHeight=canvasTex(512,512,(c,w,h)=>{c.fillStyle='#929292';c.fillRect(0,0,w,h);for(let i=0;i<24000;i++){let x=rand()*w,y=rand()*h,l=1.5+rand()*4.2;c.lineWidth=.45+rand()*.68;let v=105+Math.floor(rand()*100);c.strokeStyle='rgb('+v+','+v+','+v+')';c.globalAlpha=.24+rand()*.48;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+1.7,y+l*.48,x+(rand()-.5)*2.6,y+l);c.stroke()}c.globalAlpha=1});furHeight.colorSpace=THREE.NoColorSpace;
 const fleece=new THREE.MeshPhysicalMaterial({color:0xffffff,map:furTex,bumpMap:furHeight,bumpScale:.014,roughness:.96,metalness:0,envMapIntensity:.34,sheen:.14,sheenColor:0xfff4e3,sheenRoughness:.93});
 const faceMat=new THREE.MeshStandardMaterial({color:'#413a34',roughness:.95,metalness:0,envMapIntensity:.28});
 const strandMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,metalness:0,envMapIntensity:.24,side:THREE.DoubleSide});
 const whiteEye=new THREE.MeshBasicMaterial({color:'#fffaf0',toneMapped:false});
 // Short supple ribbon fibres taper around a gentle curl, not hard conical quills.
 const tuftGeometry=new THREE.BufferGeometry();tuftGeometry.setAttribute('position',new THREE.Float32BufferAttribute([-.65,0,0,.65,0,0,-.46,.42,.11,.53,.42,.11,-.20,.78,.28,.28,.78,.28,.16,1.0,.5],3));tuftGeometry.setIndex([0,1,2,2,1,3,2,3,4,4,3,5,4,5,6]);tuftGeometry.setAttribute('normal',new THREE.Float32BufferAttribute(Array(7).fill([0,1,0]).flat(),3));
 const hairUp=new THREE.Vector3(0,1,0);
 const objM=new THREE.Matrix4(),hairQ=new THREE.Quaternion(),hairScale=new THREE.Vector3(),hairColor=new THREE.Color();
 const paletteHair=['#d7cfc0','#dbd3c4','#e0d8c9','#e5ddcf','#e8e1d4','#eee8dc'];
 function fur(parent,n,sample,width=.004,length=.021){
  const im=new THREE.InstancedMesh(tuftGeometry,strandMat,n);let k=0;for(let j=0;j<n;j++){
   const hit=sample(j);if(!hit)continue;const [pt,norm]=hit;const d=norm.clone().add(new THREE.Vector3((rand()-.5)*.36,-.07+rand()*.12,(rand()-.5)*.36)).normalize();hairQ.setFromUnitVectors(hairUp,d);hairQ.multiply(new THREE.Quaternion().setFromAxisAngle(hairUp,rand()*Math.PI*2));const len=length*(.40+rand()*.75),radius=width*(.48+rand()*.88);hairScale.set(radius,len,radius*.73);objM.compose(pt,hairQ,hairScale);im.setMatrixAt(k,objM);let co=paletteHair[Math.min(paletteHair.length-1,Math.floor(rand()*paletteHair.length))];im.setColorAt(k,hairColor.set(co));k++;
  }im.count=k;im.userData.furCount=k;im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;im.castShadow=false;im.receiveShadow=true;im.raycast=()=>{};im.computeBoundingSphere();parent.add(im);return im;
 }
 const unitSample=()=>{const ny=2*rand()-1,phi=rand()*Math.PI*2,rr=Math.sqrt(Math.max(0,1-ny*ny));return [rr*Math.cos(phi),ny,rr*Math.sin(phi)]};
 const cx=0,cy=.285,ry=.545,rx=.465,rz=.405;
 const pear=(ny)=>{const radial=Math.sqrt(Math.max(1e-8,1-ny*ny)),round=Math.pow(Math.max(0,1-Math.abs(ny)**2.45),.43);return (round/radial)*(1+.142*Math.exp(-((ny+.32)**2)*3.9));};
 const bodyPos=(nx,ny,nz)=>new THREE.Vector3(rx*pear(ny)*nx,cy+ry*ny,rz*pear(ny)*nz);
 const eyeY=.477,faceY=.470,faceRX=.270,faceRY=.209;
 function surfaceZ(x,y){const ny=THREE.MathUtils.clamp((y-cy)/ry,-.995,.995),a=pear(ny);return rz*a*Math.sqrt(Math.max(.002,1-ny*ny-(x/(rx*a))**2))}
 function mask(x,y){return Math.abs(x/faceRX)**2.35+Math.abs((y-faceY)/faceRY)**2.35}
 // Head transform tilts the whole soft bean a little; no separate neck or head geometry.
 const head=group(torso,0,0,0),geomBody=new THREE.SphereGeometry(1,48,36),bp=geomBody.attributes.position;
 for(let i=0;i<bp.count;i++){const p=bodyPos(bp.getX(i),bp.getY(i),bp.getZ(i));bp.setXYZ(i,p.x,p.y,p.z)}geomBody.computeVertexNormals();
 const body=new THREE.Mesh(geomBody,fleece);body.castShadow=true;body.receiveShadow=true;head.add(body);
 fur(head,11500,()=>{const [x,y,z]=unitSample(),p=bodyPos(x,y,z);if(p.z>.12&&mask(p.x,p.y)<1.035)return null;const n=new THREE.Vector3(x/rx,y/ry,z/rz).normalize();return [p,n]},.0019,.0125);
 // Rounded oval face follows the surface of the same bean, with a smooth, dark charcoal finish.
 const fv=[],uv=[],indices=[],rings=22,segs=80;
 for(let l=0;l<=rings;l++)for(let j=0;j<=segs;j++){const t=l/rings,a=j/segs*Math.PI*2,ex=Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**(.86),ey=Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**(.86),x=t*faceRX*ex,y=faceY+t*faceRY*ey,z=surfaceZ(x,y)+.006+.008*(1-t*t);fv.push(x,y,z);uv.push((ex*t+1)/2,(ey*t+1)/2)}
 for(let l=0;l<rings;l++)for(let j=0;j<segs;j++){const k=l*(segs+1)+j,n=k+segs+1;indices.push(k,n,k+1,k+1,n,n+1)}
 const fg=new THREE.BufferGeometry();fg.setAttribute('position',new THREE.Float32BufferAttribute(fv,3));fg.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));fg.setIndex(indices);fg.computeVertexNormals();faceMat.side=THREE.DoubleSide;const face=new THREE.Mesh(fg,faceMat);face.receiveShadow=true;head.add(face);
 const eyes=[];for(let s of [-1,1]){let x=s*.106,y=eyeY,z=surfaceZ(x,y)+.020;const eye=group(head,x,y,z);eye.rotation.y=s*.14;sphere(eye,0,0,0,.026,.028,.010,whiteEye,false);eyes.push(eye)}
 const smile=group(head);smile.visible=false; // No mouth, cheeks, nose, ears, accessories or clothing.
 // A single continuously skinned shape per limb, instead of visibly separate ball joints.
 // The internal two-bone joint only bends the cloth surface. Externally it reads as a soft mitten.
 function softLimb(parent,kind){
  const isArm=kind==='arm',top=isArm?.075:.037,bottom=isArm?-.318:-.326,joint=isArm?.132:.116;
  const geom=new THREE.SphereGeometry(1,28,20),p=geom.attributes.position,indices=[],weights=[];
  const shape=(nx,ny,nz)=>{const t=(1-ny)*.5,y=top+(bottom-top)*t;
   const rx=isArm?.112+.018*t:.106+.065*t,rz=isArm?.113+.018*t:.124+.083*t;
   return new THREE.Vector3(nx*rx,y,nz*rz+(isArm?.027:.061)*t*t)};
  const blend=(y)=>THREE.MathUtils.smoothstep(-y,joint-.058,joint+.10);
  for(let i=0;i<p.count;i++){const v=shape(p.getX(i),p.getY(i),p.getZ(i)),b=blend(v.y);p.setXYZ(i,v.x,v.y,v.z);indices.push(0,1,0,0);weights.push(1-b,b,0,0)}
  geom.computeVertexNormals();geom.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indices,4));geom.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  const m=new THREE.SkinnedMesh(geom,fleece);m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;parent.add(m);
  const upper=new THREE.Bone(),lower=new THREE.Bone();lower.position.y=-joint;upper.add(lower);m.add(upper);m.updateMatrixWorld(true);m.bind(new THREE.Skeleton([upper,lower]));
  function sampleBone(first){
    const [x,y,z]=unitSample(),v=shape(x,y,z),b=blend(v.y);
    // The undercoat is continuous here; avoid rigid hairs crossing sharply bending joints.
    if(first?b>.13:b<.87)return null;
    const n=new THREE.Vector3(x*.95,y*.49,z).normalize();if(!first)v.y+=joint;return [v,n];
  }
  fur(upper,isArm?560:320,()=>sampleBone(true),.0020,.009);
  fur(lower,isArm?770:510,()=>sampleBone(false),.0020,.010);
  return lower;
 }
 const arms=[],legs=[];
 for(let s of [-1,1]){
  const shoulder=group(torso,s*.431,.205,.057);shoulder.rotation.z=s*.085;
  const elbow=softLimb(shoulder,'arm');arms.push({shoulder,elbow});
  const leg=group(hip,s*.160,-.007,.012),knee=softLimb(leg,'leg');legs.push({leg,knee});
 }
 const book=group(torso,0,.22,.46);const cover=block(book,.30,.018,.23,mat('#a78b72').clone(),0,0,0,.012);if(register)bookCover=cover.material;block(book,.28,.013,.21,'#e5d8bc',0,.014,.002,.006);block(book,.016,.02,.22,'#91694f',0,.02,.002,.005);book.rotation.x=-.15;
 const actor={root,hip,torso,head,eyes,arms,legs,smile,book,skinMaterials:{fleece,faceMat,strandMat,whiteEye}};
 applySkinTo(actor);if(register){character=actor;bookProp=book;applySkin();}return actor;
}
const mascotSkin={body:'#f7ead9',strands:'#f7ead9',face:'#c4ad95',eyes:'#42352c'};
function applySkinTo(actor){const {fleece,faceMat,strandMat,whiteEye}=actor.skinMaterials,p=mascotSkin;
 fleece.color.set(p.body);strandMat.color.set(p.strands);faceMat.color.set(p.face);whiteEye.color.set(p.eyes);}
function applySkin(){prefs.skin='oat';if(character)applySkinTo(character);document.documentElement.dataset.skin='oat';}
function createCompanionDecor(){
 const seed=decorRoots.seed=group(scene,.48,.99,-3.25);plant(seed,0,0,0,.37);
 const star=decorRoots.star=group(scene,-2.98,.895,.30);block(star,.22,.035,.16,'#d8c8a6',0,.018,0,.016);
 const shape=new THREE.Shape();for(let i=0;i<10;i++){const a=Math.PI*.5+i*Math.PI/5,r=i%2?.059:.126,x=Math.cos(a)*r,y=Math.sin(a)*r;if(i===0)shape.moveTo(x,y);else shape.lineTo(x,y)}shape.closePath();const m=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:.025,bevelEnabled:true,bevelSize:.004,bevelThickness:.004,bevelSegments:1}),mat('#e2c78c',.85));m.position.set(0,.16,0);m.castShadow=true;m.receiveShadow=true;star.add(m);
 const card=decorRoots.card=group(backWall,.53,1.80,.145);picture(card,.38,.43,0,0,0,'hill');
 for(const o of Object.values(decorRoots))o.visible=false;updateDecor(roomDecor);
}
function updateDecor(ids){roomDecor=normalizeDecor(ids);for(const [id,o] of Object.entries(decorRoots))o.visible=roomDecor.includes(id);document.documentElement.dataset.decor=roomDecor.join(',');if(guestMode){prefs.decor=roomDecor;persist();}if(renderer)renderer.shadowMap.needsUpdate=true;}
function applyGuestColor(){if(!guestActor)return;const p=guestPalettes[prefs.guestColor]||guestPalettes.mint;const {fleece,faceMat,strandMat,whiteEye}=guestActor.skinMaterials;fleece.color.set(p.body);strandMat.color.set(p.strands);faceMat.color.set(p.face);whiteEye.color.set(p.eyes);document.documentElement.dataset.guestColor=prefs.guestColor;}
function createGuest(){if(!guestMode)return;guestActor=createCharacter(scene,false);guestRoot=actionable(guestActor.root,'guest');guestRoot.position.set(1.15,0,2.15);guestRoot.rotation.y=-.45;guestRoot.scale.setScalar(.55);guestActor.book.visible=false;guestBody=guestActor.torso;guestArm=guestActor.arms[1].shoulder;guestRoot.traverse(o=>{if(o.isInstancedMesh&&o.userData.furCount){o.userData.furCount=Math.max(1,Math.floor(o.userData.furCount*.48));o.count=o.userData.furCount;}});if(!guestPalettes[prefs.guestColor])prefs.guestColor='mint';applyGuestColor();}
function initCat(){cat=createCat(THREE,scene,kit);cat.root.position.set(CAT_POINTS[0][0],0,CAT_POINTS[0][1]);cat.root.rotation.y=1.35;cat.root.visible=prefs.catEnabled!==false;actionable(cat.root,'cat');catMode='sleep';cat.update(.016,0,{mode:catMode,gait:0});catNext=18;}
function catPet(){if(!cat?.root.visible)return;cat.pet();if(catMode==='sleep')catMode='sit';catTarget=null;catNext=time+7+rand()*6;speak('小猫眯起眼睛，轻轻蹭了蹭你。',2400);log('小猫得到了温柔的摸头。');}
function updateCat(dt){if(!cat?.root.visible)return;const r=cat.root,p=character.root.position,near=Math.hypot(r.position.x-p.x,r.position.z-p.z);if(catNext<=time&&!catTarget){if(catMode==='sleep'||catMode==='sit'){catIndex=(catIndex+1+Math.floor(rand()*2))%CAT_POINTS.length;catTarget=CAT_POINTS[catIndex];catMode='walk';}else{catMode=rand()<.72?'sleep':'sit';catNext=time+12+rand()*23;}}
 let gait=0;if(catTarget){const dx=catTarget[0]-r.position.x,dz=catTarget[1]-r.position.z,d=Math.hypot(dx,dz),speed=.49,step=Math.min(d,dt*speed);const nx=d>.0001?r.position.x+dx/d*step:r.position.x,nz=d>.0001?r.position.z+dz/d*step:r.position.z;const ok=Math.hypot(nx-p.x,nz-p.z)>CAT_CLEAR+.07&&(!guestRoot||Math.hypot(nx-guestRoot.position.x,nz-guestRoot.position.z)>.75)&&clearSegment([r.position.x,r.position.z],[nx,nz],prefs.lounge);if(ok&&d>.015){r.position.x=nx;r.position.z=nz;r.rotation.y+=angleDiff(r.rotation.y,Math.atan2(dx,dz))*Math.min(1,dt*6);gait=.72;catMode='walk';}else{catTarget=null;catMode=near<1.2?'sit':rand()<.65?'sleep':'idle';catNext=time+10+rand()*17;}}
 else if(near<1.2&&catMode!=='sleep'){r.rotation.y+=angleDiff(r.rotation.y,Math.atan2(p.x-r.position.x,p.z-r.position.z))*Math.min(1,dt*3);}
 cat.update(dt,time,{mode:catMode,gait});}
function visitorGreeting(){if(!guestMode)return;if(!sayGreeting(true))return;guestGreetingUntil=time+3.7;greetUntil=time+3.6;log('小访客和 点点打了招呼（本机演示）。')}
function companionCare(kind){if(kind==='greet'){greet();return;}if(!['pat','tea'].includes(kind))return;greetUntil=time+3.1;speak(kind==='pat'?'谢谢你的摸摸头。':'谢谢这杯茶，休息一下。');log(kind==='pat'?'你轻轻摸了摸 点点。':'你递给 点点一杯茶。');window.dispatchEvent(new CustomEvent('dot-care',{detail:{kind}}));}
// Consolidate static surfaces into material batches. Keep controls, animated objects and their transforms independent.
function batchStatic(){
 scene.updateMatrixWorld(true);
 const moving=new Set([character.root,guestRoot,drawerMesh,...drawerItems.values(),mugProp,mirrorMesh,...Object.values(decorRoots),recordDisk,recordArm,...curtains.map(c=>c.g),watch.g,...watch.hands]);
 function mergeRoot(root){
  if(moving.has(root))return;
  const groups=new Map(),nested=[];const inv=root.matrixWorld.clone().invert();
  function visit(o){if(o!==root&&(moving.has(o)||o.userData.action)){if(!moving.has(o))nested.push(o);return}
   if(o.isMesh&&o.material&&!Array.isArray(o.material)){
    const k=[o.material.uuid,o.castShadow,o.receiveShadow].join('|');if(!groups.has(k))groups.set(k,[]);groups.get(k).push(o);
   }else for(const c of [...o.children])visit(c);
  }
  visit(root);
  for(const meshes of groups.values()){if(meshes.length<2)continue;const geometries=meshes.map(m=>{let g=m.geometry.clone();if(g.index){let q=g.toNonIndexed();g.dispose();g=q}g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv,m.matrixWorld));return g});let combined=mergeGeometries(geometries,false);geometries.forEach(g=>g.dispose());if(!combined)continue;const m=new THREE.Mesh(combined,meshes[0].material);m.castShadow=meshes[0].castShadow;m.receiveShadow=meshes[0].receiveShadow;for(const original of meshes)original.removeFromParent();root.add(m)}
  nested.forEach(mergeRoot);
 }
 for(const root of [...scene.children])if(root.isGroup)mergeRoot(root);
}
function init(){
 scene=new THREE.Scene();scene.background=color('#dfd3bd');scene.fog=new THREE.Fog('#dfd3bd',24,60);
 const mobile=matchMedia('(max-width:760px)').matches;
 renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});RectAreaLightUniformsLib.init();
 renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio||1,1),mobile?1.4:1.65));renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03;viewport.append(renderer.domElement);
 try{environmentTarget=buildEnvironment(renderer);scene.environment=environmentTarget.texture;scene.environmentIntensity=.62}catch(err){console.warn('Environment fallback',err)}
 camera=new THREE.OrthographicCamera(-7,7,5,-5,.1,100);camera.position.set(10.6,10.0,13.6);povCamera=new THREE.PerspectiveCamera(mobile?67:64,1,.025,35);
 controls=new OrbitControls(camera,renderer.domElement);controls.target.set(-.20,.87,0);controls.enableDamping=true;controls.dampingFactor=.075;controls.enablePan=false;controls.minZoom=.60;controls.maxZoom=4.6;controls.minPolarAngle=.26;controls.maxPolarAngle=Math.PI*.46;controls.rotateSpeed=.72;controls.zoomSpeed=.75;controls.update();controls.saveState();
 hemi=new THREE.HemisphereLight('#d9e4ea','#8f8170',.18);scene.add(hemi);
 sun=new THREE.DirectionalLight('#fff0d6',2.8);sun.position.set(-8.2,4.9,.65);sun.castShadow=true;sun.shadow.mapSize.set(mobile?768:1024,mobile?768:1024);sun.shadow.camera.left=-8;sun.shadow.camera.right=8;sun.shadow.camera.top=8;sun.shadow.camera.bottom=-8;sun.shadow.camera.near=.5;sun.shadow.camera.far=28;sun.shadow.bias=-.00024;sun.shadow.normalBias=.014;sun.shadow.radius=4;scene.add(sun);
 // All directional illumination enters from the real window; tube spill is anchored to the wall fixture.
 createTextures();exterior=createExterior(renderer);stageGround=studioBase(renderer);scene.add(stageGround);createArchitecture();createStorage();createBed();createDesk();createLounge();createDetails();createCharacter();createCompanionDecor();createGuest();batchStatic();createShadowShells();initCat();scene.add(exterior.g);exterior.g.visible=false;
 floorShade=contactFloor(renderer,false);scene.add(floorShade);optionalShade=contactFloor(renderer,true);loungeRoot.add(optionalShade);dotShade=contactBlob(renderer);dotShade.scale.multiplyScalar(ACTOR_SCALE);scene.add(dotShade);bedShade=contactBlob(renderer);bedShade.scale.set(.9,1.25,1);bedShade.position.y=.753;bedShade.material.opacity=.56;bedShade.visible=false;scene.add(bedShade);applyQuality(prefs.quality);
 resources.geometries=geoCache.size;resources.materials=materials.size;
 resize();new ResizeObserver(resize).observe(viewport);setupPicking();setupKeyboard();setupPovInput();
 bootState(prefs.state);move(.8);setFurnitureUI();paintScreen(true);updateClock();updateLighting(true);updateLog();updateStatus();loading.hidden=true;$('#renderer-name').textContent='Three.js r'+THREE.REVISION;
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();paused=true;loading.hidden=false;loading.innerHTML='<b>图形上下文中断</b><small>请刷新页面恢复 3D 房间。</small>'});
 renderer.setAnimationLoop(frame);
}
function setMaterialBudget(light){if(light===lightMaterialMode)return;lightMaterialMode=light;const env=environmentTarget?.texture??null;scene.environment=light?null:env;const mapped=new Set([kit.tile,kit.brass,kit.chrome,kit.mirror,kit.plastic]);const seen=new Set();scene.traverse(o=>{if(o.isInstancedMesh&&o.userData.furCount)o.count=light?Math.floor(o.userData.furCount*.31):o.userData.furCount;if(o.isMesh&&o.material&&!seen.has(o.material)){const m=o.material;seen.add(m);if(m.isMeshStandardMaterial){if(!bumpIndexes.has(m))bumpIndexes.set(m,m.bumpMap||null);if(!envFactors.has(m))envFactors.set(m,m.envMapIntensity??1);m.bumpMap=light?null:bumpIndexes.get(m);m.envMap=light&&mapped.has(m)?env:null;m.envMapIntensity=envFactors.get(m);m.needsUpdate=true;}}});if(character){character.root.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh){if(!actorShadowFlags.has(o))actorShadowFlags.set(o,o.castShadow);o.castShadow=light?false:actorShadowFlags.get(o)}})}renderer.shadowMap.needsUpdate=true;}
function qualityPixelBudget(){const mobile=matchMedia('(max-width:760px)').matches;return mobile?(prefs.quality==='fine'?2100000:1650000):(prefs.quality==='fine'?5000000:3600000);}
function applyTextureFiltering(q){const limit=renderer.capabilities.getMaxAnisotropy()||1,wanted=q==='fine'?16:q==='smooth'?2:8;const seen=new Set();scene.traverse(o=>{if(o.isMesh&&o.material){for(const k of ['map','bumpMap','roughnessMap','normalMap','emissiveMap']){const t=o.material[k];if(t&&!t.isRenderTargetTexture&&!seen.has(t)){seen.add(t);const n=Math.min(limit,wanted);if(t.anisotropy!==n){t.anisotropy=n;t.needsUpdate=true;}}}}});}
function applyQuality(q='auto'){const m=matchMedia('(max-width:760px)').matches;const max=renderer.capabilities.maxTextureSize||2048;const res=q==='fine'?Math.min(max,m?1536:2560):q==='smooth'?768:m?768:1280;const ratio=q==='fine'?(m?Math.min(2.1,Math.max(1.75,devicePixelRatio||1)):Math.min(2.5,Math.max(2.15,devicePixelRatio||1))):q==='smooth'?.82:Math.min(Math.max(devicePixelRatio||1,m?1.10:1.28),m?1.4:1.7);if(sun.shadow.mapSize.x!==res){sun.shadow.mapSize.set(res,res);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}renderer.shadowMap.needsUpdate=true}setMaterialBudget(q==='smooth');applyTextureFiltering(q);renderer.setPixelRatio(ratio);resize();renderer.shadowMap.needsUpdate=true;$('#quality').value=q;slowFrames=0;document.documentElement.dataset.quality=q;}
function resize(){if(!renderer)return;const w=Math.max(1,viewport.clientWidth),h=Math.max(1,viewport.clientHeight),a=w/h;const cap=Math.sqrt(qualityPixelBudget()/(w*h));if(renderer.getPixelRatio()>cap&&!captureActive)renderer.setPixelRatio(Math.max(.65,cap));renderer.setSize(w,h);const stats=$('#quality-dimensions');if(stats)stats.textContent='当前渲染 '+renderer.domElement.width+' × '+renderer.domElement.height+' px；高清 PNG 保存时独立提升画质。';const fit=Math.max(5.30,6.45/a);camera.left=-fit*a;camera.right=fit*a;camera.top=fit;camera.bottom=-fit;camera.updateProjectionMatrix();if(povCamera){povCamera.aspect=a;povCamera.updateProjectionMatrix()}}
let arrived='idle',target='idle',motionGoal='idle',waypoints=[],phase='rest',phaseStart=0,posture=0,lie=0,restYaw=0,nextAuto=0,greetUntil=0,nextLife=0,actionSequence=0,movement=0,screenChanged=0,activitySince=performance.now(),lastSave=0;
let support=null,transitionPlace=null,pendingLounge=null,layoutTransit=false,travelHip=.348*ACTOR_SCALE;
const walkSpeed=1.50, BED_LIE_Y=1.058,BED_STAND_Y=1.02, STAND_HIP=.348*ACTOR_SCALE, bend=(current,wanted,dt,speed=7)=>THREE.MathUtils.lerp(current,wanted,1-Math.exp(-dt*speed));
function angleDiff(a,b){return Math.atan2(Math.sin(b-a),Math.cos(b-a))}
function yawToward(v,dt){const r=character.root;r.rotation.y+=angleDiff(r.rotation.y,v)*Math.min(1,dt*7)}
function samePlace(a,b){return a&&b&&a.pose===b.pose&&Math.abs(a.x-b.x)<.02&&Math.abs(a.z-b.z)<.02;}
function startPhase(p){phase=p;phaseStart=time;}
function dynamicCircles(){const out=[];if(cat?.root.visible)out.push({key:'cat',p:[cat.root.position.x,cat.root.position.z],r:CAT_CLEAR});if(guestRoot?.visible)out.push({key:'guest',p:[guestRoot.position.x,guestRoot.position.z],r:.76});return out;}
function drawerCollision(){return Math.max(drawerGoal,drawerOpenAmount)>.135?{x0:-1.35,x1:.89,z0:-3.02,z1:-1.92}:null;}
function dynamicBlocked(x,z){const d=drawerCollision();if(d&&x>d.x0&&x<d.x1&&z>d.z0&&z<d.z1)return true;return dynamicCircles().some(o=>Math.hypot(x-o.p[0],z-o.p[1])<o.r);}
function dynamicSweep(ax,az,bx,bz){const d=drawerCollision();if(d&&segmentHitsBox([ax,az],[bx,bz],d))return true;return dynamicCircles().some(o=>segmentHitsCircle([ax,az],[bx,bz],o.p,o.r));}
function manualExtras(){const out=[];if(cat?.root.visible)out.push({key:'cat',label:'小猫 · 摸摸头',p:[cat.root.position.x,cat.root.position.z],r:1.16});if(guestRoot?.visible)out.push({key:'guest',label:'本机小访客 · 打招呼',p:[guestRoot.position.x,guestRoot.position.z],r:1.10});return out;}
function manualInteractionTarget(key=null){if(!manualMode)return null;if(phase==='rest'&&support){if(support.seat==='desk'){const k=['notebook','desktop','water','focusClock','working'].includes(key)?key:'focusClock';return {key:k,label:k==='notebook'?'桌上手记':k==='desktop'?'电脑 · 虚拟桌面':k==='water'?'水杯 · 喝水':'陪学钟 · 打开，移动键起身'};}return {key:'stand',label:support.seat==='bed'?'起床 · 返回行走':'起身 · 返回行走'};}if(phase!=='manual')return null;const r=character.root.position;return nearestTarget([r.x,r.z],prefs.lounge,manualExtras(),key==='curtain'?'windowControl':key?.startsWith('book:')?'bookshelf':key);}
function syncManualPrompt(){if(!manualController)return;const t=manualInteractionTarget(),busy=drinkStart>=0||phase!=='manual'&&phase!=='rest',label=drinkStart>=0?'点点正在喝水…':busy?'点点正在安全完成动作…':t?t.label:'靠近家具后按 E 或轻点互动';const key=phase+'|'+label+'|'+!!t+'|'+povActive;if(key===manualPromptKey)return;manualPromptKey=key;manualController.setBusy(busy,busy?'安全进出家具…':'WASD / 方向键 · V 切换视角');manualController.setPrompt(label,!!t&&!busy);manualController.setView(povActive);}
function updateManualLock(){manualController?.setLocked(drawerOpen||objectMenuOpen||modalPauseActive);}
function enterManualFree(){const r=character.root.position;if(blocked(r.x,r.z,prefs.lounge)||dynamicBlocked(r.x,r.z)){startPhase('safe-stop');return;}support=null;transitionPlace=null;waypoints=[];layoutTransit=false;target=arrived=motionGoal='welcome';posture=lie=0;r.y=0;travelHip=STAND_HIP;startPhase('manual');manualIntent='free';manualPromptKey='';updateStatus();syncManualPrompt();}
function leaveSupportOrFree(){cancelDrink();if(phase==='rest'&&support){transitionPlace=support;startPhase(support.pose==='lie'?'bed-rise':'leaving');}else if(phase==='rest'||phase==='walk'||phase==='safe-stop')enterManualFree();}
function afterSupportExit(){if(manualMode&&manualIntent==='free'&&pendingLounge===null){enterManualFree();return;}walkToward(pendingLounge!==null?'welcome':target,pendingLounge!==null);}
function setManualThird(){if(povActive)exitPov();manualFollow=true;lastOrbitView='manual';const r=character.root.position,base=.67+r.y*.5;controls.target.set(r.x,base,r.z);camera.position.set(r.x+6.0,base+5.2,r.z+7.0);camera.zoom=2.65;camera.updateProjectionMatrix();controls.update();$('#view-select').value='manual';manualController?.setView(false);}
function startManual(){if(!character||manualMode)return;roomUi?.closeDrawer(false);manualSaved={state:prefs.state,paused,view:lastOrbitView,pov:povActive,orbit:camera.position.clone(),target:controls.target.clone(),zoom:camera.zoom};manualMode=true;const manualOption=$('#view-select option[value=manual]');if(manualOption){manualOption.disabled=false;manualOption.hidden=false;}manualIntent='free';manualInput={x:0,z:0};manualPromptKey='';manualRestorePause=false;paused=false;$('#toggle-motion').textContent='⏸';$('#toggle-motion').setAttribute('aria-label','暂停动画');document.documentElement.classList.add('manual-active');document.documentElement.dataset.manual='active';if(!povActive)setManualThird();manualController=mountManualControls($('.scene-card'),{onMove(x,z){manualInput={x,z};if(Math.hypot(x,z)>.06){if(drinkStart>=0){manualInput={x:0,z:0};return;}manualIntent='free';if(phase==='rest'&&support)leaveSupportOrFree();else if(phase==='walk'&&!layoutTransit)enterManualFree();}},onInteract:()=>manualInteract(),onExit:()=>exitManual(),onMenu:()=>roomUi?.openDrawer('environment'),onView:()=>{if(povActive)setManualThird();else {manualFollow=false;enterPov();}manualController?.setView(povActive);},isBlocked:()=>drawerOpen||objectMenuOpen||modalPauseActive||!!document.querySelector('dialog[open]')});leaveSupportOrFree();updateStatus();syncManualPrompt();viewport.focus({preventScroll:true});}
function exitManual(next=null){if(!manualMode)return;cancelDrink();const saved=manualSaved;manualMode=false;const manualOption=$('#view-select option[value=manual]');if(manualOption){manualOption.disabled=true;manualOption.hidden=true;}manualIntent='free';manualInput={x:0,z:0};manualController?.dispose();manualController=null;manualFollow=false;document.documentElement.classList.remove('manual-active');document.documentElement.dataset.manual='off';if(povActive)exitPov();if(saved){camera.position.copy(saved.orbit);controls.target.copy(saved.target);camera.zoom=saved.zoom;camera.updateProjectionMatrix();lastOrbitView=saved.view==='manual'?'room':saved.view;$('#view-select').value=lastOrbitView;controls.update();if(saved.pov)enterPov();}if(phase==='manual')startPhase('safe-stop');manualRestorePause=!!saved?.paused;manualSaved=null;const wanted=states[next]?next:states[saved?.state]?saved.state:'welcome';setState(wanted,!next);if(phase==='rest'&&manualRestorePause){paused=true;manualRestorePause=false;$('#toggle-motion').textContent='▶';$('#toggle-motion').setAttribute('aria-label','继续动画');}updateStatus();}
function manualRequestState(st){if(st!=='working'&&st!=='thinking')cancelDrink();if(!manualMode)return setState(st);if(!states[st])return;if(phase==='rest'&&support&&samePlace(support,getPlace(st,prefs.lounge))){arrived=target=st;manualIntent='state';updateStatus();return;}manualIntent='state';target=st;actionSequence++;if(st==='sleep'){prefs.lamp=false;prefs.record=false}else if(st==='working'||st==='thinking'){prefs.lamp=true;}if(phase==='manual'||phase==='safe-stop'||phase==='walk')walkToward(st);else if(phase==='rest')chooseTransition();setFurnitureUI();updateStatus();paintScreen(true);log('自由控制：'+states[st][2]);}
function manualInteract(key=null){if(!manualMode)return;if(key==='greet'){greet();return;}const t=manualInteractionTarget(key);if(!t){if(key)speak('走近这个物件再互动。',1600);return;}let k=key||t.key;if(phase==='rest'&&support){if(support.seat==='desk'){if(k==='notebook'){notebookPortal?.open();return;}if(k==='focusClock'||k==='working'){roomUi?.openObject('focus');return;}if(k==='desktop'){roomUi?.openObject('desktop');return;}if(k==='water'){requestDrink();return;}if(k==='stand'||!key){manualIntent='free';leaveSupportOrFree();return;}}else {if(!key||k==='stand'||k===arrived){manualIntent='free';leaveSupportOrFree();return;}}if(key){speak('先起身，再走近那个物件。',1700);return;}}
 if(k==='desktop'||k==='drawer'||k==='bookshelf'||k?.startsWith('book:')){openExtra(k);return;}if(k==='water'){requestDrink();return;}if(k==='cat'){catPet();return;}if(k==='guest'){visitorGreeting();return;}if(k==='windowControl'){roomUi?.openObject('window');return;}if(k==='curtain'){toggle(k);return;}if(k==='focusClock'){roomUi?.openObject('focus');return;}if(k==='notebook'){notebookPortal?.open();return;}if(k==='door'){speak('房门外还未建模，先留在小屋里。',2600);return;}if(['lamp','nightLamp','record'].includes(k)){toggle(k);return;}if(['working','idle','sleep'].includes(k))manualRequestState(k);}
function manualStep(dt){const r=character.root,oldX=r.position.x,oldZ=r.position.z,m=Math.hypot(manualInput.x,manualInput.z);if(m<.015||drawerOpen||objectMenuOpen||modalPauseActive)return false;currentCamera().getWorldDirection(manualDirection);let h=Math.atan2(manualDirection.x,manualDirection.z);if(Math.hypot(manualDirection.x,manualDirection.z)<.05)h=r.rotation.y;const v=relativeMove(manualInput.x,manualInput.z,h),speed=1.50,result=sweptStep([oldX,oldZ],[v[0]*speed*dt,v[1]*speed*dt],prefs.lounge,dynamicBlocked,dynamicSweep);r.position.x=result.position[0];r.position.z=result.position[1];if(!povActive&&result.moved>.0001)yawToward(Math.atan2(r.position.x-oldX,r.position.z-oldZ),dt);document.documentElement.dataset.manualCollision=result.blocked?'blocked':'clear';return result.moved>.0001;}
function applyLounge(v){prefs.lounge=v;pendingLounge=null;layoutTransit=false;syncIdleText();if(!v)prefs.record=false;updateStatus();log(v?'开启虚拟新增的休闲区。':'已回到照片布局，隐藏虚拟休闲区。');renderer.shadowMap.needsUpdate=true;persist();}
function bootState(st){target=arrived=motionGoal=st;const l=getPlace(st,prefs.lounge);support=l.pose==='stand'?null:l;transitionPlace=null;layoutTransit=false;waypoints=[];character.root.position.set(l.x,l.pose==='lie'?BED_LIE_Y:0,l.z);character.root.rotation.set(-((l.pose==='lie')?Math.PI/2:0),l.yaw,0);posture=l.pose==='sit'?1:0;lie=l.pose==='lie'?1:0;travelHip=posture?l.hip:STAND_HIP;phase='rest';restYaw=l.yaw;nextAuto=time+45;nextLife=time+12;if(st==='sleep'){prefs.lamp=false}if(st==='welcome'){greetUntil=time+4.5}}
function finishArrival(st,l){arrived=motionGoal=st;support=l.pose==='stand'?null:l;transitionPlace=null;restYaw=l.yaw;startPhase('rest');if(!layoutTransit&&st===target)speak(states[st][1],1700);}
function walkToward(st,forLayout=false){const r=character.root,l=getPlace(st,prefs.lounge),p=planFloor([r.position.x,r.position.z],approach(l),prefs.lounge,dynamicBlocked,dynamicSweep);motionGoal=st;layoutTransit=forLayout;transitionPlace=l;
 if(p===null){startPhase('safe-stop');speak('点点正在安全位置等待通道，试试切换状态。',3200);return;}
 waypoints=p.map(([x,z])=>({x,z}));support=null;startPhase('walk');}
function chooseTransition(){
 if(manualMode&&manualIntent==='free'&&pendingLounge===null&&(phase==='rest'||phase==='safe-stop')){leaveSupportOrFree();return;}
 if(phase==='safe-stop'){walkToward(pendingLounge!==null?'welcome':target,pendingLounge!==null);return;}
 if(phase!=='rest')return;
 const wanted=getPlace(target,prefs.lounge),current=getPlace(arrived,prefs.lounge);
 if(pendingLounge===null&&samePlace(support||current,wanted)){arrived=target;restYaw=wanted.yaw;return;}
 if(support){transitionPlace=support;startPhase(support.pose==='lie'?'bed-rise':'leaving');return;}
 if(pendingLounge!==null){const rp=character.root.position;if(Math.hypot(rp.x-.55,rp.z-.63)<.06){applyLounge(pendingLounge);if(!samePlace(getPlace(arrived,prefs.lounge),getPlace(target,prefs.lounge)))walkToward(target);else arrived=target;}else walkToward('welcome',true);return;}
 walkToward(target);
}
function setState(st,fromAuto=false){if(!states[st])return;if(st!=='working'&&st!=='thinking')cancelDrink();if(manualMode){exitManual(st);return;}
 if(!fromAuto&&prefs.auto){prefs.auto=false;$('#auto').checked=false}
 if(st===target&&phase==='rest'){speak(states[st][1]);updateStatus();persist();return}
 const oldTarget=target;target=st;prefs.state=st;actionSequence++;
 if(st==='sleep'){prefs.lamp=false;prefs.record=false}else if(st==='working'||st==='thinking'){prefs.lamp=true}
 if(st==='working'&&oldTarget!=='thinking')prefs.elapsed=0;
 if(reduced&&paused){bootState(st);move(.8)}else if(phase==='walk'&&!layoutTransit&&pendingLounge===null)walkToward(st);else if(phase==='rest'||phase==='safe-stop')chooseTransition();
 nextAuto=time+(fromAuto?35+rand()*40:55);nextLife=time+14;setFurnitureUI();updateStatus();paintScreen(true);log(states[st][2]);speak(states[st][1]);persist();
}
function cancelDrink(){drinkPending=false;drinkStart=-1;if(mugProp&&drinkHome){mugProp.position.copy(drinkHome);mugProp.rotation.set(0,Math.PI/2,0,'ZYX');}}
function requestDrink(){if(drinkPending||drinkStart>=0)return;drinkPending=true;paused=false;$('#toggle-motion').textContent='⏸';$('#toggle-motion').setAttribute('aria-label','暂停动画');if(!(phase==='rest'&&support?.seat==='desk')){if(manualMode)manualRequestState('working');else setState('working');}speak('点点想喝口水。',2000);}
function openExtra(key){if(key?.startsWith('book:'))roomUi?.openObject('bookshelf',key.slice(5));else roomUi?.openObject(key);}
function readSelectedBook(id,title){selectedBook=OBJECT_BOOKS.find(b=>b.id===id)||OBJECT_BOOKS[0];if(bookCover)bookCover.color.set(BOOK_PALETTE[selectedBook.color]||'#a78b72');if(manualMode)manualRequestState('idle');else setState('idle');speak('慢慢阅读《'+selectedBook.title+'》。',3000);log('点点选择了《'+selectedBook.title+'》。');}
function drinkPose(){if(drinkPending&&phase==='rest'&&support?.seat==='desk'&&posture>.92){drinkPending=false;drinkStart=time;}if(drinkStart<0)return null;const t=time-drinkStart;if(t>4.35){cancelDrink();speak('喝完水啦。',1900);log('点点喝了一口水，把杯子放回桌面。');return null;}const reach=t<.90?smooth01(t/.90):t>3.62?1-smooth01((t-3.62)/.73):1,raise=t<.90?0:t<1.72?smooth01((t-.90)/.82):t<2.65?1:t<3.58?1-smooth01((t-2.65)/.93):0;return {t,reach,raise,carry:t>=.90&&t<3.58};}
function moveCup(drink){if(!mugProp)return;if(!drink?.carry){mugProp.position.copy(drinkHome);mugProp.rotation.set(0,Math.PI/2,0,'ZYX');return;}const palm=character.arms[1].elbow.localToWorld(new THREE.Vector3(0,-.143,.018));const desired=new THREE.Vector3(palm.x-.035,palm.y-.070,palm.z+.095);desired.y=Math.max(.900,desired.y);mugProp.parent.worldToLocal(desired);const attach=smooth01(Math.min((drink.t-.90)/.19,(3.58-drink.t)/.22));mugProp.position.copy(drinkHome).lerp(desired,attach);mugProp.rotation.set(0,Math.PI/2,-drink.raise*.22,'ZYX');}
function move(dt){
 const c=character,r=c.root,priorX=r.position.x,priorZ=r.position.z;let walking=false;
 if(phase==='rest'&&(arrived!==target||pendingLounge!==null||manualMode&&manualIntent==='free'))chooseTransition();
 if(phase==='manual'){posture=lie=0;travelHip=STAND_HIP;r.position.y=0;walking=manualMode&&manualStep(dt);}
 if(phase==='walk'){
  const p=waypoints[0];posture=lie=0;travelHip=STAND_HIP;r.position.y=0;
  if(!p){const l=transitionPlace;yawToward(l.yaw,dt);if(l.pose==='sit'){startPhase('boarding')}else if(l.pose==='lie'){startPhase('bed-enter')}else {finishArrival(motionGoal,l);}}
  else {let dx=p.x-r.position.x,dz=p.z-r.position.z,d=Math.hypot(dx,dz);const step=Math.min(d,walkSpeed*dt);if(d>.001){const nx=r.position.x+dx/d*step,nz=r.position.z+dz/d*step;if(dynamicSweep(r.position.x,r.position.z,nx,nz)){walkToward(motionGoal,layoutTransit);return;}r.position.x=nx;r.position.z=nz;yawToward(Math.atan2(dx,dz),dt)}walking=d>.031;if(d<=step+.002){r.position.x=p.x;r.position.z=p.z;waypoints.shift();}}
 }
 if(phase==='boarding'||phase==='leaving'){
  const l=transitionPlace,leaving=phase==='leaving',t=Math.min(1,(time-phaseStart)/(l.seat==='desk'?2.0:1.65)),h=seatHop(t,l,leaving);r.position.x=h.x;r.position.z=h.z;posture=h.sit;lie=0;travelHip=h.hip;yawToward(l.yaw,dt);
  // Hip height is in world units, while local pose offsets preserve approved avatar proportions.
  const localHip=mix(.348,l.hip/ACTOR_SCALE,posture);r.position.y=travelHip-localHip*ACTOR_SCALE;
  if(t>=1){if(leaving){support=null;transitionPlace=null;r.position.y=0;travelHip=STAND_HIP;posture=0;afterSupportExit()}else {r.position.y=0;finishArrival(motionGoal,l)}}
 }
 if(phase==='bed-enter'||phase==='bed-exit'){
  const l=transitionPlace,leaving=phase==='bed-exit',duration=2.55,t=Math.min(1,(time-phaseStart)/duration),v=leaving?1-t:t,a=approach(l),f=smooth01((v-.25)/.75);
  r.position.x=mix(a[0],l.x,f);r.position.z=mix(a[1],l.z,f);r.position.y=BED_STAND_Y*smooth01(v/.25);travelHip=STAND_HIP;posture=lie=0;yawToward(l.yaw,dt);
  if(t>=1){if(leaving){support=null;transitionPlace=null;r.position.y=0;afterSupportExit()}else startPhase('bed-lie');}
 }
 if(phase==='bed-lie'||phase==='bed-rise'){
  const l=transitionPlace,rising=phase==='bed-rise',t=Math.min(1,(time-phaseStart)/1.05),v=smooth01(rising?1-t:t);lie=v;posture=0;travelHip=STAND_HIP;r.position.y=mix(BED_STAND_Y,BED_LIE_Y,v);yawToward(l.yaw,dt);if(t>=1){if(rising)startPhase('bed-exit');else finishArrival(motionGoal,l);}
 }
 if(phase==='rest'){
  const l=support||getPlace(arrived,prefs.lounge);posture=l.pose==='sit'?1:0;lie=l.pose==='lie'?1:0;travelHip=posture?l.hip:STAND_HIP;yawToward(l.yaw,dt);r.position.y=lie?BED_LIE_Y:0;
 }
 if(phase==='safe-stop'){posture=lie=0;travelHip=STAND_HIP;r.position.y=0;if(time-phaseStart>1.4){if(manualMode&&manualIntent==='free')enterManualFree();else walkToward(pendingLounge!==null?'welcome':target,pendingLounge!==null);}}
 r.rotation.x=-lie*Math.PI/2;
 movement=bend(movement,walking?1:0,dt,8);let swing=Math.sin(time*8.8)*.33*movement;
 const activeSeat=phase==='rest'?support:transitionPlace,seatHip=activeSeat?.pose==='sit'?activeSeat.hip:STAND_HIP;
 c.hip.position.y=mix(.348,seatHip/ACTOR_SCALE,posture)+Math.abs(Math.sin(time*8.8))*movement*.018*(1-posture);
 c.hip.position.x=Math.sin(time*8.8)*movement*.014*(1-posture);
 c.torso.scale.y=(1-.13*posture)*(1+Math.sin(time*2.6)*(lie>.5?.013:.005));
 const poseState=phase==='rest'?arrived:null,atDesk=(poseState==='working'||poseState==='thinking'),reading=poseState==='idle',drink=drinkPose();
 c.head.rotation.y=bend(c.head.rotation.y,phase==='rest'?(atDesk?.028:.12)*Math.sin(time*.58)+(drink?.raise||0)*.045:0,dt);
 let headX=poseState==='thinking'?-.035:poseState==='working'?.018:poseState==='waiting'?-.40:0;c.head.rotation.x=bend(c.head.rotation.x,headX+Math.sin(time*.9)*(atDesk?.008:.035)+(drink?.raise||0)*.035,dt);
 c.torso.rotation.z=bend(c.torso.rotation.z,Math.sin(time*8.8)*movement*.032,dt,7);
 let wave=(time<greetUntil||poseState==='complete')&&lie<.2&&phase==='rest'&&!atDesk&&!reading;let eyeOpen=lie>.6?.045:(Math.sin(time*1.67+Math.sin(time*.37))>.994?.07:1);for(let e of c.eyes)e.scale.y=eyeOpen;
 for(let i=0;i<2;i++){const s=i===0?-1:1,leg=c.legs[i],arm=c.arms[i],sit=posture;
  leg.leg.rotation.x=bend(leg.leg.rotation.x,-.86*sit+swing*s*(1-sit),dt,11);leg.knee.rotation.x=bend(leg.knee.rotation.x,.93*sit+Math.max(0,-swing*s)*.60*(1-sit),dt,11);
  let ax=.02-swing*s,az=s*.09,elbow=-.18;
  if(poseState==='working'){ax=-1.36+Math.sin(time*9+i*2.2)*.045;elbow=-.12;az=s*.025}
  else if(poseState==='thinking'){ax=i===0?-.98:-1.29;elbow=i===0?-1.55:-.17;az=i===0?-.15:.02}
  else if(reading){ax=-1.02;elbow=-.49;az=s*.03}
  else if(poseState==='sleep'){ax=-.02;elbow=-.08;az=s*.23}
  else if(poseState==='waiting'){ax=-.22+Math.sin(time*.55)*.11;elbow=-.35}
  if(wave){if(poseState==='complete'&&time%9<3){ax=-.48;az=s*(1.18+Math.sin(time*2)*.13);elbow=-.35}else if(i===1){ax=-.60;az=1.42;elbow=-1.20+Math.sin(time*8)*.45}}
  const supported=activeSeat?.pose==='sit'&&sit>.03;
  // Keep arms inside the seated silhouette on the mount; reach only after stable contact.
  let shoulderX=atDesk?.315:reading?.345:supported?mix(.431,.27,sit):.431,shoulderY=atDesk?(poseState==='thinking'&&i===0?.27:.278):reading?.15:.205,shoulderZ=atDesk?(poseState==='thinking'&&i===0?.195:.31):reading?.25:.057;if(drink&&i===1){const q=drink.reach,v=drink.raise;shoulderX=mix(shoulderX,mix(.47,.17,v),q);shoulderY=mix(shoulderY,.28,q);shoulderZ=mix(shoulderZ,mix(.33,.39,v),q);ax=mix(ax,mix(-1.37,-1.51,v),q);az=mix(az,.20,q);elbow=mix(elbow,mix(-.16,-1.82,v),q);}
  arm.shoulder.position.x=bend(arm.shoulder.position.x,s*shoulderX,dt,12);arm.shoulder.position.y=bend(arm.shoulder.position.y,shoulderY,dt,12);arm.shoulder.position.z=bend(arm.shoulder.position.z,shoulderZ,dt,12);
  arm.shoulder.rotation.x=bend(arm.shoulder.rotation.x,ax,dt,12);arm.shoulder.rotation.z=bend(arm.shoulder.rotation.z,az,dt,12);arm.elbow.rotation.x=bend(arm.elbow.rotation.x,elbow,dt,12);
 }
 if(manualMode&&manualFollow&&!povActive){const dx=r.position.x-priorX,dz=r.position.z-priorZ,goalY=(posture>.5?1.02:lie>.5?1.25:.67)+r.position.y*.42,dy=(goalY-controls.target.y)*Math.min(1,dt*6);controls.target.x+=dx;controls.target.z+=dz;controls.target.y+=dy;camera.position.x+=dx;camera.position.z+=dz;camera.position.y+=dy;}if(manualMode)syncManualPrompt();else if(phase==='rest'&&manualRestorePause){manualRestorePause=false;paused=true;$('#toggle-motion').textContent='▶';$('#toggle-motion').setAttribute('aria-label','继续动画');}
 if(drink)moveCup(drink);
 bookProp.visible=reading&&posture>.75&&!wave;if(bookProp.visible){bookProp.position.set(0,.035,.50);bookProp.rotation.x=-.30;bookProp.scale.setScalar(1.10);}
}
let speechUntil=0,lastGreetingAt=-Infinity;const dialogueHistory=[];function sayGreeting(guest=false){const now=performance.now(),gap=now-lastGreetingAt;if(gap<950)return false;const line=chooseDialogue({state:arrived,hour:new Date().getHours(),guest,repeat:gap<8500,history:dialogueHistory,random:rand});dialogueHistory.push(line);if(dialogueHistory.length>12)dialogueHistory.shift();lastGreetingAt=now;speak(line,3000);return true;}
function speak(message,ms=3000){let el=$('#speech');el.querySelector('p').textContent=message;el.hidden=false;speechUntil=performance.now()+ms}
function greet(){if(!sayGreeting(guestMode))return;greetUntil=time+3.6;log('点点和你打了招呼。');window.dispatchEvent(new CustomEvent('dot-care',{detail:{kind:'greet'}}));}
function setFurnitureUI(){$('#lounge').checked=!!prefs.lounge;$('#lounge').disabled=pendingLounge!==null||manualMode;$('.lounge-toggle small').textContent=pendingLounge!==null?'点点正在先回到安全通道…':'开启虚拟新增的沙发、地毯和唱片机';$('#record').disabled=!prefs.lounge;$('#record').title=prefs.lounge?'旋转唱片':'开启可选休闲区后使用';if(loungeRoot)loungeRoot.visible=!!prefs.lounge;if(watch)watch.g.visible=!!prefs.lounge;for(let [k,txt] of [['lamp',prefs.lamp?'已开启':'已关闭'],['nightLamp',prefs.nightLamp?'暖黄 · 已开启':'已关闭'],['curtain',prefs.curtain?'已拉开':'已合上'],['record',prefs.record?'旋转中':'已停止']]){$('#'+k).setAttribute('aria-pressed',String(prefs[k]));$('#'+k+'-text').textContent=txt}$('#auto').checked=prefs.auto;$('#auto').disabled=manualMode;$('#cat-enabled').checked=prefs.catEnabled!==false;$('#guest-color').value=prefs.guestColor;$('#lighting').value=prefs.light;$('#weather-select').value=prefs.weather;$('#custom-time-wrap').hidden=prefs.light!=='custom';$('#time-minutes').value=prefs.simMinute;$('#sim-time-output').textContent=minuteText(prefs.simMinute);$('#mode-tag').textContent=manualMode?'自由控制':prefs.auto?'自动模拟':'手动模拟';$('.scene-status small').textContent=manualMode?'本地自由控制':prefs.auto?'自动模拟':'手动状态'}
function toggle(k){renderer.shadowMap.needsUpdate=true;if(k==='record'&&!prefs.lounge)return;prefs[k]=!prefs[k];if(k==='lamp')log(prefs[k]?'墙上的白色主灯亮起来了。':'关闭墙上的白色主灯。');if(k==='nightLamp')log(prefs[k]?'床头小夜灯亮起暖黄光。':'关闭床头小夜灯。');if(k==='curtain')log(prefs[k]?'拉开窗帘，看看窗外。':'合上了条纹窗帘。');if(k==='record'){log(prefs[k]?'唱片开始转动（无音频）。':'唱片停止转动。');speak(prefs[k]?'唱片已开始旋转。':'唱片停下来了。')}setFurnitureUI();persist()}
function updateStatus(){const s=states[target];$('#state-title').textContent=manualMode&&phase==='manual'?'自由控制':s[0];$('#scene-status').textContent=manualMode?'自由控制':s[0];$('#state-desc').textContent=manualMode&&phase==='manual'?'WASD / 方向键、触屏摇杆，靠近家具互动':s[1];for(const b of document.querySelectorAll('[data-state]')){const active=b.dataset.state===target;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))}setFurnitureUI()}
function paintFocusClock(force=false){if(!focusClockCtx)return;const value=guestMode?'--:--':($('#timer-countdown')?.textContent||'25:00'),label=guestMode?'VISITOR':($('#timer-status')?.textContent||'准备专注'),key=value+'|'+label;if(!force&&key===focusClockLast)return;focusClockLast=key;const c=focusClockCtx;c.clearRect(0,0,384,192);c.fillStyle='#293733';c.fillRect(0,0,384,192);c.fillStyle='#a9c9ac';c.font='700 76px ui-monospace,monospace';c.textAlign='center';c.fillText(value,192,107);c.fillStyle='#8ea48e';c.font='28px system-ui,sans-serif';c.fillText(label,192,151);focusClockTex.needsUpdate=true;}
function paintScreen(force=false){
 if(!screenCtx)return;if(!force&&(target!=='working'||time-screenChanged<1.6))return;screenChanged=time;const c=screenCtx,w=512,h=320;
 c.setTransform(screenCanvas.width/w,0,0,screenCanvas.height/h,0,0);c.fillStyle=target==='sleep'?'#161b1e':'#182326';c.fillRect(0,0,w,h);
 if(target!=='sleep'){
  c.fillStyle='#283438';c.fillRect(0,0,w,22);for(let i=0;i<3;i++){c.fillStyle=['#cb847a','#d5b475','#8eb39c'][i];c.beginPath();c.arc(12+i*12,11,3.6,0,Math.PI*2);c.fill()}
  c.fillStyle='#c5d0d1';c.font='10px system-ui';c.fillText('WORKSPACE  /  dot-room',55,14);c.fillStyle='#222e32';c.fillRect(0,22,101,h-22);c.fillStyle='#354448';c.fillRect(3,62,95,17);c.fillStyle='#8a9fa2';c.font='9px system-ui';c.fillText('EXPLORER',9,36);c.fillStyle='#b8c8c8';c.font='10px monospace';
  ['▾ room-demo','  ▾ src','    room.js','    materials.js','    style.css','  ▸ assets','  README.md'].forEach((line,i)=>{c.fillStyle=i===2?'#d4e2d5':'#91a8a9';c.fillText(line,8,49+i*17)});
  c.fillStyle='#344247';c.fillRect(101,22,411,22);c.fillStyle='#202d31';c.fillRect(102,22,135,22);c.fillStyle='#a4c0b4';c.fillRect(102,22,135,2);c.font='10px system-ui';c.fillStyle='#dbe8e2';c.fillText('room.js',114,36);c.fillStyle='#82969a';c.fillText('materials.js',250,36);
  c.fillStyle='#5c7378';c.font='9px system-ui';c.fillText('src  ›  room.js  ›  buildScene()',111,57);c.fillStyle='#27363a';c.fillRect(102,66,410,17);
  const lines=['// a quiet little room','const scene = createScene();','const clock = getLocalTime();','','function updateRoom() {','  const light = windowLight(clock);','  scene.setLighting(light);','  dot.tick();','  renderer.render(scene, camera);','}','','// local demo, no real task data','export { scene };'];
  c.font='11px monospace';lines.forEach((line,i)=>{const y=77+i*15;c.fillStyle='#557077';c.fillText(String(i+1).padStart(2,' '),106,y);c.fillStyle=line.startsWith('//')?'#81a88d':line.startsWith('const')||line.includes('function')||line.includes('export')?'#d4ac97':'#c7d9d7';c.fillText(line,127,y)});
  for(let i=0;i<19;i++){c.fillStyle=i%4?'#526c70':'#7c9993';c.fillRect(465,68+i*2.8,11+(i*13)%26,1.3)}c.fillStyle='#35494d';c.fillRect(0,301,w,19);c.fillStyle='#a6c3b3';c.font='9px system-ui';c.fillText('●  LOCAL DEMO',10,314);c.fillStyle='#c0d0cc';c.fillText('Ln 5, Col 12  ·  UTF-8  ·  JavaScript',321,314);if(Math.floor(time*1.25)%2===0&&target==='working'){c.fillStyle='#e5dfbe';c.fillRect(229,136,1.5,12)}
 }
 pcScreen.emissiveIntensity=target==='sleep'?0:.36;screenTex.needsUpdate=true;
}
const lightPresets={
 dawn:{name:'清晨',icon:'◔',bg:'#d8c7b1',floor:'#c9b59b',sky:'#e9d3b7',sun:'#ffcf9c',sunPos:[-8.2,2.6,-3.8],direct:2.40,diffuse:6.5,hemi:.17,exposure:1.03,env:.18},
 day:{name:'白天',icon:'☀',bg:'#d8d2c7',floor:'#c8c0b0',sky:'#d1e2e7',sun:'#fff1d8',sunPos:[-8.2,4.9,.65],direct:3.70,diffuse:9.2,hemi:.22,exposure:1.02,env:.26},
 dusk:{name:'黄昏',icon:'◕',bg:'#bdb0a3',floor:'#b09a83',sky:'#e6ad88',sun:'#ffad73',sunPos:[-8.3,2.05,4.2],direct:1.73,diffuse:3.85,hemi:.11,exposure:1.04,env:.12},
 night:{name:'深夜',icon:'☾',bg:'#465061',floor:'#5e6572',sky:'#536489',sun:'#afc1de',sunPos:[-8.6,4.8,-2.0],direct:.018,diffuse:.27,hemi:.048,exposure:1.09,env:.032}
};
const WEATHER={sunny:{label:'晴',direct:1,diffuse:1,tint:'#dbe7ec',mix:0},cloudy:{label:'多云',direct:.58,diffuse:.88,tint:'#d3dce0',mix:.24},overcast:{label:'阴',direct:.17,diffuse:.68,tint:'#b5c0c8',mix:.48},rain:{label:'雨',direct:.045,diffuse:.47,tint:'#879aa6',mix:.62}};
const fixedMinutes={dawn:390,day:780,dusk:1080,night:1380};const dayAnchors=[[0,'night',[-8.6,4.8,-2]],[300,'night',[-8.6,2.1,-4.6]],[390,'dawn',[-8.2,2.6,-3.8]],[570,'day',[-8.3,4.1,-2.0]],[780,'day',[-8.2,4.9,.65]],[1000,'day',[-8.3,3.6,2.8]],[1080,'dusk',[-8.3,2.05,4.2]],[1200,'night',[-8.6,2.4,4.4]],[1440,'night',[-8.6,4.8,-2]]];
let period='day',displayPeriod='',curtainShadowState=null,lightingCacheKey='',lightingCache=null;const sunPosGoal=new THREE.Vector3();
function minuteText(m){return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;}
function lightingMinute(){if(prefs.light==='custom')return prefs.simMinute;if(fixedMinutes[prefs.light]!==undefined)return fixedMinutes[prefs.light];const d=new Date();return d.getHours()*60+d.getMinutes();}
function getPeriod(){const m=lightingMinute();return m>=300&&m<480?'dawn':m>=480&&m<1020?'day':m>=1020&&m<1200?'dusk':'night';}
function getSkyLighting(){const m=lightingMinute(),key=m+'|'+prefs.weather;if(lightingCacheKey===key&&lightingCache)return lightingCache;let a=dayAnchors[0],b=dayAnchors[1];for(let i=1;i<dayAnchors.length;i++){if(m>=dayAnchors[i-1][0]&&m<dayAnchors[i][0]){a=dayAnchors[i-1];b=dayAnchors[i];break;}}const t=smooth01((m-a[0])/(b[0]-a[0])),ap=lightPresets[a[1]],bp=lightPresets[b[1]],p={};for(const k of ['direct','diffuse','hemi','exposure','env'])p[k]=mix(ap[k],bp[k],t);for(const k of ['bg','floor','sky','sun'])p[k]=color(ap[k]).lerp(color(bp[k]),t);p.sunPos=a[2].map((v,i)=>mix(v,b[2][i],t));const weather=WEATHER[prefs.weather];p.direct*=weather.direct;p.diffuse*=weather.diffuse;p.sky.lerp(color(weather.tint),weather.mix*(period==='night'?.16:1));p.sun.lerp(color(weather.tint),weather.mix*.24);p.env*=weather.diffuse;lightingCacheKey=key;lightingCache=p;return p;}
function updateLighting(instant=false,dt=.016){period=getPeriod();const p=getSkyLighting(),a=instant?1:Math.min(1,dt*1.7);if(displayPeriod!==period){displayPeriod=period;$('#period').textContent=lightPresets[period].name;$('#time-icon').textContent=lightPresets[period].icon;renderer.shadowMap.needsUpdate=true;}scene.background.lerp(color(p.bg),a);scene.fog.color.copy(scene.background);if(stageGround)stageGround.material.color.lerp(color(p.floor),a);$('#weather').textContent='手动天气 · '+WEATHER[prefs.weather].label;$('#lighting-time-note').textContent=(prefs.light==='auto'?'本地日照':'模拟日照')+' · '+minuteText(lightingMinute())+(prefs.light==='auto'?'':'（真实计时不变）');const curtainTrans=prefs.curtain?1:.34;curtainMat.emissive.set('#ffdfb0');curtainMat.emissiveMap=curtainMat.map;curtainMat.emissiveIntensity=THREE.MathUtils.lerp(curtainMat.emissiveIntensity,prefs.curtain?0:Math.min(.60,p.diffuse*.059),a);const envStrength=p.env*(prefs.curtain?1:.68)+(prefs.lamp?.085:0);scene.environmentIntensity=THREE.MathUtils.lerp(scene.environmentIntensity,envStrength,a);if(lightMaterialMode)for(const [m,f] of envFactors){if(m.envMap)m.envMapIntensity=THREE.MathUtils.lerp(m.envMapIntensity,f*envStrength/.73,a)}
 sun.color.lerp(color(p.sun),a);sunPosGoal.set(...p.sunPos);if(sun.position.distanceTo(sunPosGoal)>.015)renderer.shadowMap.needsUpdate=true;sun.position.lerp(sunPosGoal,a);sun.intensity=THREE.MathUtils.lerp(sun.intensity,p.direct*.88*(prefs.curtain?1:.10),a);
 // The only diffuse luminous sources are the actual window aperture and the actual tube.
 for(const light of windowLights){const clothTint=p.sky.clone();if(!prefs.curtain)clothTint.lerp(color('#e7c6a0'),.39);light.color.lerp(clothTint,a);light.intensity=THREE.MathUtils.lerp(light.intensity,p.diffuse*curtainTrans,a);}
 const tubeIndirect=prefs.lamp?.245:0;hemi.intensity=THREE.MathUtils.lerp(hemi.intensity,p.hemi*(prefs.curtain?1:.68)+tubeIndirect,a);tubeLight.emissiveIntensity=THREE.MathUtils.lerp(tubeLight.emissiveIntensity,prefs.lamp?1.8:0,a);renderer.toneMappingExposure=THREE.MathUtils.lerp(renderer.toneMappingExposure,p.exposure,a);
 for(const light of wallLampLights){const lampStrength=prefs.lamp?light.userData.tubeLevel:0;light.intensity=instant?lampStrength:bend(light.intensity,lampStrength,dt,5);}
 if(nightLampLight){nightLampLight.intensity=instant?(prefs.nightLamp?3.2:0):bend(nightLampLight.intensity,prefs.nightLamp?3.2:0,dt,5);nightLampShade.emissiveIntensity=THREE.MathUtils.lerp(nightLampShade.emissiveIntensity,prefs.nightLamp?1.05:0,a);}document.documentElement.dataset.nightLight=prefs.nightLamp?'on':'off';document.documentElement.dataset.wallLight=prefs.lamp?'on':'off';document.documentElement.dataset.windowDirect=sun.intensity.toFixed(3);document.documentElement.dataset.windowDiffuse=windowLights[0].intensity.toFixed(3);document.documentElement.dataset.ambient=hemi.intensity.toFixed(3);document.documentElement.dataset.tubeIndirect=tubeIndirect.toFixed(3);document.documentElement.dataset.weather=prefs.weather;document.documentElement.dataset.environmentMinute=String(lightingMinute());if(rainOverlay){rainOverlay.visible=prefs.weather==='rain';if(rainOverlay.visible&&!reduced&&!paused)rainTexture.offset.y=(rainTexture.offset.y+dt*.23)%1;}if(exterior){const inWorld=povActive||(lastOrbitView==='window'&&camera.position.x>-4.76);windowSky.visible=!inWorld;if(stageGround)stageGround.visible=!inWorld;camera.getWorldDirection(exteriorDirection);exterior.update(p,prefs.weather,lightingMinute(),inWorld,instant&&!inWorld,exteriorDirection);document.documentElement.dataset.exterior=inWorld?'3d':'preview';document.documentElement.dataset.exteriorInstances=String(exterior.stats.instances);document.documentElement.dataset.exteriorProjection=exterior.projectionKey;}
 for(const item of curtains){const {g,side}=item;g.position.x=instant?side*(prefs.curtain?1.96:1.12):bend(g.position.x,side*(prefs.curtain?1.96:1.12),dt,5);g.scale.x=instant?(prefs.curtain?.28:1):bend(g.scale.x,prefs.curtain?.28:1,dt,5);shapeCurtain(item,(1-g.scale.x)/.72);}if(curtains.length&&Math.abs(curtains[0].g.scale.x-(prefs.curtain?.28:1))<.025&&curtainShadowState!==prefs.curtain){curtainShadowState=prefs.curtain;renderer.shadowMap.needsUpdate=true;}
 if(drawerMesh){drawerOpenAmount=instant?drawerGoal:bend(drawerOpenAmount,drawerGoal,dt,7);drawerMesh.position.z=.432+drawerOpenAmount;}if(guestBody&&!paused){guestBody.scale.y=1+Math.sin(time*2.7)*.018;if(guestArm)guestArm.rotation.z=bend(guestArm.rotation.z,time<guestGreetingUntil?1.20+.24*Math.sin(time*7):.05,dt,8);}if(prefs.record&&!paused)recordDisk.rotation.y+=dt*3.1;recordArm.rotation.y=bend(recordArm.rotation.y,prefs.record?-.37:.28,dt,4);
}
function pad(v){return String(v).padStart(2,'0')}
function updateClock(){const now=new Date();$('#clock').textContent=fmtTime(now);$('#date').textContent=now.toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'short'});if(watch){watch.hands[0].rotation.z=-(now.getHours()%12+now.getMinutes()/60)*Math.PI/6;watch.hands[1].rotation.z=-now.getMinutes()*Math.PI/30}const n=Math.floor(prefs.elapsed||0);$('#duration').textContent=pad(Math.floor(n/3600))+':'+pad(Math.floor(n/60)%60)+':'+pad(n%60)}
let shadowFrame=0,lastRendered=0,slowFrames=0,qualityChanged=0,renderCount=0;function frame(now){if(modalPauseActive){lastFrame=now;return;}if(captureActive||document.hidden||now-lastRendered<(paused?85:32))return;lastRendered=now;const dt=Math.min(.90,Math.max(0,(now-lastFrame)/1000));lastFrame=now;avgFrame=avgFrame*.90+dt*.10;if(dt>.12)slowFrames++;else slowFrames=Math.max(0,slowFrames-1);if(prefs.quality==='auto'&&slowFrames>9&&now-qualityChanged>6000){if(renderer.getPixelRatio()>.76){renderer.setPixelRatio(Math.max(.72,renderer.getPixelRatio()*.82));resize()}else if(!lightMaterialMode){setMaterialBudget(true);renderer.shadowMap.needsUpdate=true}slowFrames=0;qualityChanged=now}if(!paused&&document.visibilityState==='visible'){const steps=Math.max(1,Math.ceil(dt/.05)),step=dt/steps;for(let i=0;i<steps;i++){time+=step;if((target==='working'||target==='thinking')&&phase==='rest')prefs.elapsed=(prefs.elapsed||0)+step;move(step);updateCat(step)}paintScreen();if(!manualMode&&prefs.auto&&time>nextAuto&&phase==='rest'){const cycle=['working','thinking','waiting','idle','complete','sleep'];setState(cycle[(cycle.indexOf(target)+1)%cycle.length],true)}if(!manualMode&&prefs.auto&&time>nextLife&&phase==='rest'&&$('#speech').hidden){nextLife=time+75+rand()*45;if(target==='idle')speak(prefs.record?'看看唱片转起来了。':'这页书快读完了。',2200);else if(target==='thinking')speak('嗯……灵感快来了。',1800);else if(target==='waiting')speak('窗外看起来很宁静。',1800);else if(target==='working')speak('正在认真工作。',1800)}}
 paintFocusClock();if(povActive)updatePov(dt);else controls.update();updateLighting(false,dt);if(dotShade){dotShade.position.x=character.root.position.x;dotShade.position.z=character.root.position.z;dotShade.visible=character.root.position.y<.15;dotShade.material.opacity=posture>.4?.48:.85;}if(bedShade){bedShade.visible=lie>.64&&character.root.position.y>.98;bedShade.position.x=character.root.position.x;bedShade.position.z=character.root.position.z-.46;bedShade.material.opacity=.58*lie;}syncWallVisibility();if(!$('#speech').hidden&&performance.now()>speechUntil)$('#speech').hidden=true;else if(!$('#speech').hidden){const q=character.root.position.clone();q.y+=target==='sleep'?.55:posture>.5?1.57:1.30;q.project(currentCamera());$('#speech').style.left=THREE.MathUtils.clamp((q.x*.5+.5)*100,24,76)+'%';$('#speech').style.top=THREE.MathUtils.clamp((-.5*q.y+.5)*100-13,17,63)+'%'}
 if(now-lastSave>1000){lastSave=now;updateClock();if(Math.floor(now/5000)!==Math.floor((now-1000)/5000))persist()}renderCount++;if(!lightMaterialMode&&((avgFrame<.09&&now-shadowFrame>190)||(avgFrame>=.09&&renderCount%4===0))){renderer.shadowMap.needsUpdate=true;shadowFrame=now}renderRoom();document.documentElement.dataset.phase=phase;document.documentElement.dataset.dotHip=travelHip.toFixed(3);document.documentElement.dataset.dotPosition=character.root.position.toArray().map(x=>x.toFixed(2)).join(',');document.documentElement.dataset.renderCalls=renderer.info.render.calls;document.documentElement.dataset.triangles=renderer.info.render.triangles;document.documentElement.dataset.zoom=camera.zoom.toFixed(2);document.documentElement.dataset.fps=(1/Math.max(.001,avgFrame)).toFixed(1);document.documentElement.dataset.pixelRatio=renderer.getPixelRatio().toFixed(2);document.documentElement.dataset.materialMode=lightMaterialMode?'adaptive-light':'full-pbr'
}
function doAction(k){if(manualMode){manualInteract(k);return;}if(['lamp','nightLamp','curtain','record'].includes(k))toggle(k);else if(k==='greet')greet();else if(k==='guest')visitorGreeting();else if(k==='cat')catPet();else if(k==='notebook')notebookPortal?.open();else if(k==='focusClock')roomUi?.openObject('focus');else if(k==='windowControl')roomUi?.openObject('window');else if(k==='water')requestDrink();else if(k==='desktop'||k==='drawer'||k==='bookshelf'||k?.startsWith('book:'))openExtra(k);else if(k==='door')speak('房门外暂未建模。',2300);else if(states[k])setState(k);}
function setupPicking(){const ray=new THREE.Raycaster(),v=new THREE.Vector2(),can=renderer.domElement,roots=clickables.filter(o=>{for(let p=o.parent;p;p=p.parent)if(p.userData.action)return false;return true;});let down,hoverAt=0;
 function hit(e){const r=can.getBoundingClientRect();v.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height*2-1));ray.setFromCamera(v,currentCamera());let found=ray.intersectObjects(povActive?roots.filter(o=>o!==character.root):roots,true);for(const f of found){let n=f.object,key=null,vis=true;while(n){if(!n.visible)vis=false;if(n.userData.action&&!key)key=n.userData.action;n=n.parent}if(key&&vis)return key}return null}
 can.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY,id:e.pointerId}});
 can.addEventListener('pointerup',e=>{if(down&&down.id===e.pointerId&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<7){const k=hit(e);if(k)doAction(k)}down=null});
 can.addEventListener('pointermove',e=>{if(!down&&performance.now()-hoverAt>100){hoverAt=performance.now();can.style.cursor=hit(e)?'pointer':'grab'}})
}
const currentCamera=()=>povActive?povCamera:camera;
function lookOffset(dx,dy){if(manualMode&&phase==='manual'&&povActive){character.root.rotation.y+=dx;povYaw=0;povPitch=THREE.MathUtils.clamp(povPitch+dy,-Math.PI/5,Math.PI/5);return;}povYaw=THREE.MathUtils.clamp(povYaw+dx,-Math.PI/3.0,Math.PI/3.0);povPitch=THREE.MathUtils.clamp(povPitch+dy,-Math.PI/5,Math.PI/5);}
function updatePov(dt=.016,instant=false){
 if(!povActive||!character)return;
 if(lie>.52){exitPov();speak('点点闭眼睡觉啦，已自动返回环视。',3600);return;}
 const a=character; a.root.updateWorldMatrix(true,true);
 const eyes=a.eyes[0].getWorldPosition(new THREE.Vector3()).add(a.eyes[1].getWorldPosition(new THREE.Vector3())).multiplyScalar(.5);
 const q=a.head.getWorldQuaternion(new THREE.Quaternion()),heading=new THREE.Vector3(0,0,1).applyQuaternion(q);
 eyes.addScaledVector(heading,.035);
 // Leave a tiny safety margin at the narrow real window/curtain and wall surfaces.
 eyes.x=THREE.MathUtils.clamp(eyes.x,-4.50,4.18);eyes.z=THREE.MathUtils.clamp(eyes.z,-3.26,3.25);eyes.y=THREE.MathUtils.clamp(eyes.y,.40,3.10);
 const aim=q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(povPitch,povYaw,0,'YXZ')));
 const f=new THREE.Vector3(0,0,1).applyQuaternion(aim),up=new THREE.Vector3(0,1,0).applyQuaternion(aim);
 const rotation=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(eyes,eyes.clone().add(f),up));
 const factor=instant||reduced?1:1-Math.exp(-Math.min(.3,dt)*7);
 povCamera.position.lerp(eyes,factor);povCamera.quaternion.slerp(rotation,factor);povCamera.updateMatrixWorld(true);
 document.documentElement.dataset.eyePosition=povCamera.position.toArray().map(v=>v.toFixed(2)).join(',');
}
function enterPov(){
 if(!character||!povCamera)return;
 if(lie>.52){speak('点点闭眼休息中，醒来后再开启第一人称。',3500);$('#view-select').value=lastOrbitView;return;}
 if(povActive)return;povActive=true;povYaw=povPitch=0;povDrag=null;controls.enabled=false;
 syncWallVisibility();renderer.shadowMap.needsUpdate=true;
 document.documentElement.classList.add('pov-active');document.documentElement.dataset.cameraMode='pov';$('#pov-enter').setAttribute('aria-pressed','true');$('#pov-exit').hidden=false;$('#view-select').value='pov';$('#zoom-in').disabled=$('#zoom-out').disabled=true;
 updatePov(.016,true);updateLighting(false,.05);viewport.focus({preventScroll:true});
}
function exitPov(){
 if(!povActive)return;povActive=false;povDrag=null;controls.enabled=true;document.documentElement.classList.remove('pov-active');document.documentElement.dataset.cameraMode='orbit';delete document.documentElement.dataset.eyePosition;$('#pov-enter').setAttribute('aria-pressed','false');$('#pov-exit').hidden=true;$('#view-select').value=lastOrbitView;$('#zoom-in').disabled=$('#zoom-out').disabled=false;
 syncWallVisibility();renderer.shadowMap.needsUpdate=true;updateLighting(false,.05);
}
function setupPovInput(){
 const canvas=renderer.domElement;document.documentElement.dataset.cameraMode='orbit';
 $('#pov-enter').addEventListener('click',()=>povActive?exitPov():enterPov());$('#pov-exit').addEventListener('click',()=>{exitPov();viewport.focus({preventScroll:true})});
 canvas.addEventListener('pointerdown',e=>{if(!povActive||povDrag)return;povDrag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture?.(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(!povActive||!povDrag||povDrag.id!==e.pointerId)return;lookOffset((povDrag.x-e.clientX)*.0037,(povDrag.y-e.clientY)*.0031);povDrag.x=e.clientX;povDrag.y=e.clientY;});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{if(povDrag?.id===e.pointerId)povDrag=null;});
 document.addEventListener('keydown',e=>{if(povActive&&!manualMode&&!drawerOpen&&!objectMenuOpen&&e.key==='Escape'&&!modalPauseActive&&!document.documentElement.classList.contains('immersive')){e.preventDefault();e.stopImmediatePropagation();exitPov();viewport.focus({preventScroll:true})}},true);
}
// Hide only the actual player's body for the draw, not from the room state or sticker actor.
function updateMirror(){if(!mirrorMesh||!mirrorCamera||!mirrorRT)return;const key=[Math.floor(lightingMinute()/10),prefs.weather,prefs.lamp,prefs.nightLamp,prefs.curtain,prefs.lounge].join('|');if(key===mirrorKey)return;mirrorKey=key;const rt=renderer.getRenderTarget(),old=mirrorMesh.visible,vis=walls.map(w=>w.g.visible),proxies=walls.map(w=>w.proxy?.visible),ext=windowSky?.visible;try{mirrorMesh.visible=false;for(const w of walls){w.g.visible=true;if(w.proxy)w.proxy.visible=false;}if(windowSky)windowSky.visible=true;renderer.setRenderTarget(mirrorRT);renderer.render(scene,mirrorCamera);}finally{renderer.setRenderTarget(rt);mirrorMesh.visible=old;walls.forEach((w,i)=>{w.g.visible=vis[i];if(w.proxy)w.proxy.visible=proxies[i];});if(windowSky)windowSky.visible=ext;}}
function renderRoom(){updateMirror();const hide=povActive,vis=character.root.visible,oldShade=dotShade?.visible;if(hide){character.root.visible=false;if(dotShade)dotShade.visible=false;}try{renderer.render(scene,currentCamera());}finally{character.root.visible=vis;if(dotShade)dotShade.visible=oldShade;}}
function resetCamera(){if(manualMode){setManualThird();return;}if(povActive)exitPov();lastOrbitView='room';controls.enableDamping=false;controls.update();controls.reset();controls.update();controls.enableDamping=true;}
function setView(v){
 if(v==='manual'){if(manualMode)setManualThird();return;}if(manualMode)manualFollow=false;
 if(v==='pov'){enterPov();return;}if(povActive)exitPov();lastOrbitView=v;$('#view-select').value=v;controls.enableDamping=false;controls.update();
 if(v==='dot'){
  const q=character.root.position, sleeping=target==='sleep'&&phase==='rest',desk=target==='working'||target==='thinking',reading=target==='idle'&&!prefs.lounge;
  const y=q.y+(sleeping?.10:desk||target==='idle'?1.07:.48),angle=sleeping?1.06:reading?1.47:character.root.rotation.y+(desk?.82:.15),rise=sleeping?5.0:reading?7.5:2.0,z=q.z-(sleeping?.30:0);
  controls.target.set(q.x,y,z);camera.position.set(q.x+Math.sin(angle)*7.0,y+rise,z+Math.cos(angle)*7.0);camera.zoom=sleeping||reading?4.4:matchMedia('(max-width:760px)').matches?4.6:4.5;
 }
 else if(v==='window'){controls.target.set(-4.75,1.88,0);camera.position.set(-2.38,2.17,.03);camera.zoom=4.15;}
 else {controls.target.set(-.20,.87,0);camera.zoom=1;camera.position.set(...(v==='door'?[-10.6,10,-13.6]:v==='top'?[4.2,19.5,.01]:[10.6,10,13.6]));}
 camera.updateProjectionMatrix();controls.update();controls.enableDamping=true;
}
function zoom(f){if(povActive)return;camera.zoom=THREE.MathUtils.clamp(camera.zoom*f,controls.minZoom,controls.maxZoom);camera.updateProjectionMatrix()}
function setupKeyboard(){viewport.addEventListener('keydown',e=>{if(manualMode&&(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)||['w','a','s','d','e','v'].includes(e.key.toLowerCase())))return;if(povActive){if(e.key==='ArrowLeft')lookOffset(.13,0);else if(e.key==='ArrowRight')lookOffset(-.13,0);else if(e.key==='ArrowUp')lookOffset(0,.10);else if(e.key==='ArrowDown')lookOffset(0,-.10);else if(e.key==='0'){povYaw=povPitch=0;}else return;e.preventDefault();return;}if(e.key==='+'||e.key==='=')zoom(1.15);else if(e.key==='-')zoom(1/1.15);else if(e.key==='0')resetCamera();else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){let off=camera.position.clone().sub(controls.target),s=new THREE.Spherical().setFromVector3(off);if(e.key==='ArrowLeft')s.theta-=.15;if(e.key==='ArrowRight')s.theta+=.15;if(e.key==='ArrowUp')s.phi=Math.max(.26,s.phi-.1);if(e.key==='ArrowDown')s.phi=Math.min(Math.PI*.46,s.phi+.1);off.setFromSpherical(s);camera.position.copy(controls.target).add(off);controls.update()}else return;e.preventDefault()})}
document.querySelectorAll('[data-state]').forEach(b=>b.addEventListener('click',()=>setState(b.dataset.state)));
['lamp','nightLamp','curtain','record'].forEach(k=>$('#'+k).addEventListener('click',()=>toggle(k)));
function resetShadowSize(size){if(sun.shadow.mapSize.x===size)return;sun.shadow.mapSize.set(size,size);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}renderer.shadowMap.needsUpdate=true;}
$('#snapshot').addEventListener('click',()=>{if(captureActive||!renderer)return;captureActive=true;const w=Math.max(1,viewport.clientWidth),h=Math.max(1,viewport.clientHeight),mobile=matchMedia('(max-width:760px)').matches,old=renderer.getPixelRatio(),oldShadow=sun.shadow.mapSize.x,maxSide=Math.min(4096,renderer.capabilities.maxTextureSize||4096,renderer.getContext().getParameter(renderer.getContext().MAX_RENDERBUFFER_SIZE)||4096),budget=mobile?5000000:10500000,ratio=Math.min(mobile?2.8:3.2,Math.max(mobile?2.4:3.05,old),Math.sqrt(budget/(w*h)),maxSide/Math.max(w,h)),wasLight=lightMaterialMode,button=$('#snapshot');button.disabled=true;let restored=false;function restore(){if(restored)return;restored=true;renderer.setPixelRatio(old);resetShadowSize(oldShadow);if(wasLight)setMaterialBudget(true);applyTextureFiltering(prefs.quality);captureActive=false;resize();button.disabled=false;lastFrame=performance.now();}
 try{if(wasLight)setMaterialBudget(false);applyTextureFiltering('fine');resetShadowSize(Math.min(renderer.capabilities.maxTextureSize||2048,mobile?1536:2560));renderer.setPixelRatio(ratio);resize();renderer.shadowMap.needsUpdate=true;if(povActive)updatePov(.016,true);else controls.update();updateLighting(true,.016);syncWallVisibility();renderRoom();renderer.domElement.toBlob(blob=>{restore();if(!blob){speak('高清图片生成失败，请尝试较小窗口。');return;}const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='Dot-room-'+(povActive?'pov-':'')+target+'-'+period+'-HD.png';a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)},'image/png');}catch(err){restore();speak('高清图片生成失败，请尝试较小窗口。');}});$('#greet').addEventListener('click',greet);$('#speech-dismiss').addEventListener('click',()=>{$('#speech').hidden=true;speechUntil=0;});$('#zoom-in').addEventListener('click',()=>zoom(1.17));$('#zoom-out').addEventListener('click',()=>zoom(1/1.17));$('#reset').addEventListener('click',()=>{resetCamera();$('#view-select').value='room'});$('#view-select').addEventListener('change',e=>setView(e.target.value));
$('#quality').addEventListener('change',e=>{prefs.quality=e.target.value;applyQuality(prefs.quality);persist()});
$('#lighting').addEventListener('change',e=>{prefs.light=e.target.value;if(prefs.light!=='custom'&&fixedMinutes[prefs.light]!==undefined)prefs.simMinute=fixedMinutes[prefs.light];setFurnitureUI();persist();updateLighting(true,.05);log('日照设定：'+e.target.options[e.target.selectedIndex].textContent+'。')});
$('#weather-select').addEventListener('change',e=>{if(!WEATHER[e.target.value])return;prefs.weather=e.target.value;persist();updateLighting(true,.05);log('手动模拟天气：'+WEATHER[prefs.weather].label+'。');});
$('#time-minutes').addEventListener('input',e=>{prefs.simMinute=Math.max(0,Math.min(1439,Number(e.target.value)||0));prefs.light='custom';$('#sim-time-output').textContent=minuteText(prefs.simMinute);updateLighting(true,.05);});$('#time-minutes').addEventListener('change',persist);
$('#restore-time').addEventListener('click',()=>{prefs.light='auto';setFurnitureUI();persist();updateLighting(true,.05);log('恢复浏览器本地日照时间。');});
$('#lounge').addEventListener('change',e=>{if(manualMode)return;const requested=e.target.checked;if(requested===prefs.lounge&&pendingLounge===null)return;if(reduced&&paused){applyLounge(requested);bootState(target);move(.8);return;}pendingLounge=requested;e.target.checked=prefs.lounge;setFurnitureUI();speak('先回到清空的通道，再安全切换休闲区。',2600);if(phase==='rest'||phase==='safe-stop')chooseTransition();else if(phase==='walk'&&!layoutTransit)walkToward('welcome',true);});
$('#auto').addEventListener('change',e=>{if(manualMode)return;prefs.auto=e.target.checked;nextAuto=time+15;updateStatus();if(prefs.auto)log('已开启自动日常模拟。');else log('已关闭自动日常。');persist()});
$('#cat-enabled').addEventListener('change',e=>{prefs.catEnabled=e.target.checked;if(cat)cat.root.visible=prefs.catEnabled;persist();updateStatus();renderer.shadowMap.needsUpdate=true;});$('#cat-pet').addEventListener('click',()=>{if(manualMode)manualInteract('cat');else catPet();});$('#guest-color').addEventListener('change',e=>{if(!guestMode||!guestPalettes[e.target.value])return;prefs.guestColor=e.target.value;applyGuestColor();persist();});
$('#toggle-motion').addEventListener('click',()=>{paused=!paused;$('#toggle-motion').textContent=paused?'▶':'⏸';$('#toggle-motion').setAttribute('aria-label',paused?'继续动画':'暂停动画');$('#toggle-motion').title=paused?'继续动画':'暂停动画'});
window.addEventListener('pagehide',persist);document.addEventListener('visibilitychange',()=>{if(document.hidden)persist();lastFrame=performance.now()});
try{const privacy=document.querySelector('.privacy');if(privacy)privacy.lastChild.textContent=guestMode?'访客本机':location.hostname.endsWith('.chatgpt.site')?'私密站点':'本地状态';if(guestMode){$('.brand p').textContent='VISITOR MODE · 独立本机视图';$('.note').textContent='访客视图的设置与活动仅保存在本机独立区域，不读取房主个人记录；不是实时联机。房间采用模拟行为，未连接真实任务或天气。';}init();if(paused){$('#toggle-motion').textContent='▶';$('#toggle-motion').setAttribute('aria-label','继续动画')}document.documentElement.dataset.ready='true';window.__roomDiagnostics=()=>({state:target,phase,arrived,motionGoal,manualMode,manualIntent,cat:cat?{mode:catMode,position:cat.root.position.toArray(),visible:cat.root.visible}:null,guestColor:guestMode?prefs.guestColor:null,support:support?.seat||null,hip:travelHip,position:character.root.position.toArray(),rotation:character.root.rotation.toArray(),period,prefs:{...prefs},zoom:camera.zoom,triangles:renderer.info.render.triangles,calls:renderer.info.render.calls,renderer:THREE.REVISION,curtain:curtains.map(x=>({x:x.g.position.x,s:x.g.scale.x})),lampIntensity:lampLight?.intensity||0,nightLampIntensity:nightLampLight?.intensity||0})}catch(e){console.error(e);loading.innerHTML='<b>此设备暂时无法显示 3D 房间</b><small>请尝试支持 WebGL 2 的浏览器，开启硬件加速后刷新。</small>';$('#renderer-name').textContent='WebGL 不可用';document.documentElement.dataset.ready='error'}

// These controls remain usable even when WebGL is unavailable on a device.
try{initImmersive();initCompanion({guest:guestMode,state:s=>{if(character){if(manualMode)manualRequestState(s);else setState(s)}},message:m=>speak(m),care:k=>companionCare(k),visitor:visitorGreeting,decor:updateDecor,cosmetics:()=>({lamp:!!prefs.lamp,curtain:!!prefs.curtain,lounge:!!prefs.lounge,light:prefs.light,decor:roomDecor.slice()})});document.documentElement.dataset.companionReady='true';}catch(e){console.error('Companion setup:',e);document.documentElement.dataset.companionReady='error';}

try{roomUi=initRoomUi({guest:guestMode,onManual:()=>manualMode?exitManual():startManual(),onPanel:on=>{drawerOpen=on;updateManualLock();},onObject:on=>{objectMenuOpen=on;updateManualLock();},curtainOpen:()=>!!prefs.curtain,toggleCurtain:()=>toggle('curtain'),onDrawer:on=>{const r=character?.root.position;drawerGoal=on?(r&&r.x>-1.35&&r.x<.89&&r.z<-1.92?.12:.20):0;},onDrawerItems:where=>{const rows={near:[],far:[]};for(const [k,g] of drawerItems){const slot=where[k]==='far'?'far':'near';rows[slot].push(g);}for(const slot of ['near','far'])rows[slot].forEach((g,i,list)=>{g.position.x=(i-(list.length-1)/2)*Math.min(.36,.98/Math.max(1,list.length-1));g.position.z=slot==='near'?-.062:-.265;});},readBook:readSelectedBook,openNotebook:()=>notebookPortal?.open(),message:m=>speak(m)});notebookPortal=initNotebookPortal({guest:guestMode,onMode:on=>{modalPauseActive=on;lastFrame=performance.now();updateManualLock();if(renderer)renderer.shadowMap.needsUpdate=true;}});paintFocusClock(true);document.documentElement.dataset.manual='off';}catch(e){console.error('Notebook:',e)}
