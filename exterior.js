/* Generic original layered residential exterior; no source photos, addresses,
   exact real façade, people, location, or external assets. Geometry is visible
   in Dot's first-person view. An amortized 3D preview keeps the cutaway tidy. */
import * as THREE from 'three';
const rnd=(n)=>{const x=Math.sin(n*12.9898+78.233)*43758.5453;return x-Math.floor(x)};
function facadeMap(renderer,color){const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,512,512);x.strokeStyle='rgba(112,109,102,.21)';x.lineWidth=.8;for(let i=0;i<512;i+=24){x.beginPath();x.moveTo(i,0);x.lineTo(i,512);x.moveTo(0,i);x.lineTo(512,i);x.stroke()}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(2,2);t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()||1);return t;}
function skyTexture(renderer){const c=document.createElement('canvas');c.width=1024;c.height=512;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,512);g.addColorStop(0,'#adbfce');g.addColorStop(.5,'#d1dce0');g.addColorStop(1,'#e5d7c4');x.fillStyle=g;x.fillRect(0,0,1024,512);for(let i=0;i<26;i++){const a=40+rnd(i)*950,b=70+rnd(i+41)*240,r=44+rnd(i+82)*115;const cloud=x.createRadialGradient(a,b,0,a,b,r);cloud.addColorStop(0,'rgba(248,248,241,.28)');cloud.addColorStop(1,'rgba(248,248,241,0)');x.fillStyle=cloud;x.fillRect(a-r,b-r,r*2,r*2)}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()||1);return t;}
// Continuous corrugated and overlapping roof courses; vertex colors add restrained fired-clay variation.
function roof(x0,x1,z0,z1,y0,y1,spacing=.23,courses=.28){const nx=Math.max(12,Math.ceil(Math.abs(x1-x0)/.052)),nz=Math.max(24,Math.ceil((z1-z0)/.045));const vertices=[],colors=[],indices=[];const clay=new THREE.Color('#ad6b53');for(let ix=0;ix<=nx;ix++)for(let iz=0;iz<=nz;iz++){const s=ix/nx,t=iz/nz,x=x0+(x1-x0)*s,z=z0+(z1-z0)*t,phase=((z-z0)/spacing)%1,course=(Math.abs(x-x0)/courses)%1;const wave=.055*(.5+.5*Math.cos(phase*2*Math.PI))**1.2,overlap=.014*Math.cos(course*2*Math.PI),y=y0+(y1-y0)*s+wave+overlap;vertices.push(x,y,z);const shade=.92+.055*Math.cos(phase*2*Math.PI)+.045*Math.sin(course*5)+.085*rnd(Math.floor((z-z0)/spacing)*319+Math.floor(Math.abs(x-x0)/courses));colors.push(clay.r*shade,clay.g*shade,clay.b*shade)}for(let ix=0;ix<nx;ix++)for(let iz=0;iz<nz;iz++){const a=ix*(nz+1)+iz,b=a+nz+1;indices.push(a,a+1,b,a+1,b+1,b)}const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();const obj=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,side:THREE.DoubleSide}));obj.castShadow=false;return obj;}
export function createExterior(renderer){
 const g=new THREE.Group();g.name='generic-residential-exterior';g.position.x=-.40;const boxGeo=new THREE.BoxGeometry(1,1,1),sphereGeo=new THREE.IcosahedronGeometry(1,1),mats=new Map(),batches=new Map(),dummy=new THREE.Object3D();
 const mat=(name,color,rough=.86,map=null)=>{if(!mats.has(name))mats.set(name,new THREE.MeshStandardMaterial({color:map?0xffffff:color,map,roughness:rough,metalness:0}));return mats.get(name);};
 const creme=mat('cream','#ddd5bf',.94,facadeMap(renderer,'#e7dfcd')),peach=mat('peach','#d6a987'),white=mat('trim','#eae6d8'),shadow=mat('recess','#777f7d'),glass=mat('window','#748e9c',.35),frame=mat('frames','#bfc6c5',.58),bars=mat('bars','#859095',.65),dark=mat('shadow','#5d655f'),roofEdge=mat('terracotta','#a86a54'),green=mat('green','#5e765a'),green2=mat('green2','#829176'),acmat=mat('ac','#c6c4b7'),bark=mat('wood','#817563');
 function instance(geo,ma,x,y,z,sx,sy,sz,ry=0){const key=geo.uuid+'|'+ma.uuid;if(!batches.has(key))batches.set(key,{geo,ma,items:[]});dummy.position.set(x,y,z);dummy.rotation.set(0,ry,0);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();batches.get(key).items.push(dummy.matrix.clone());}
 function box(ma,x,y,z,dx,dy,dz){instance(boxGeo,ma,x,y,z,dx,dy,dz);}
 const arch=(w,h,r)=>{const s=new THREE.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(w/2,h-r);s.quadraticCurveTo(0,h+r*.38,-w/2,h-r);s.closePath();const geo=new THREE.ExtrudeGeometry(s,{depth:.025,bevelEnabled:false,curveSegments:12});return geo};const archOuter=arch(1.55,1.02,.17),archInner=arch(1.38,.86,.14);
 function rectWindow(x,y,z,w,h,barred=true){box(shadow,x,y,z,.065,h+.12,w+.12);box(white,x+.047,y,z,.035,h+.075,w+.075);box(glass,x+.070,y,z,.021,h,w);box(frame,x+.09,y,z,.026,h,.045);box(frame,x+.09,y+.015,z,.026,.038,w);if(barred){for(let i=1;i<5;i++)box(bars,x+.10,y-h*.5+i*h*.2,z,.025,.023,w);for(let i=1;i<4;i++)box(bars,x+.102,y,z-w*.5+i*w*.25,.022,h,.020);}box(white,x+.08,y-h*.5-.045,z,.14,.045,w+.12);}
 // Warm curved tile awning immediately below the real window.
 g.add(roof(-5.02,-7.78,-5.9,5.9,.28,-.54,.25,.29));box(roofEdge,-7.83,-.53,0,.10,.16,11.9);
 // A generic low neighboring cream residence, softened and altered from the supplied view.
 box(creme,-10.45,-.08,0,2.75,4.42,10.8);const face=-9.045;box(shadow,face-.015,-1.72,0,.04,.63,10.4);for(let k=0;k<2;k++)box(white,face+.065,-1.14+k*2.05,0,.20,.16,10.9);box(white,face+.03,2.11,0,.32,.18,11.15);
 for(let i=0;i<5;i++){const z=-4.35+i*2.14;instance(archOuter,white,face+.036,-.79,z,1,1,1,Math.PI/2);instance(archInner,glass,face+.072,-.70,z,1,1,1,Math.PI/2);for(let k=1;k<5;k++)box(bars,face+.116,-.67+k*.145,z,.023,.018,1.34);for(let k=1;k<5;k++)box(bars,face+.12,-.32,z-.66+k*.263,.023,.75,.017);rectWindow(face+.025,1.22,z,1.48,1.28,true);box(roofEdge,face+.22,.31,z,.38,.09,1.65);}
 for(let i=0;i<6;i++){const z=-5.40+i*2.16;box(white,face+.09,1.04,z,.24,2.04,.22);box(white,face+.13,2.02,z,.35,.15,.32)}
 g.add(roof(-8.78,-10.45,-5.65,5.65,2.23,3.02,.20,.26));g.add(roof(-10.45,-12.11,-5.65,5.65,3.02,2.23,.20,.26));box(roofEdge,-10.45,3.02,0,.10,.12,11.35);
 // More distant, anonymized apartment silhouettes provide real depth and parallax.
 function tower(x,z,w,h,ma,bays,levels){box(ma,x,-2.45+h*.5,z,3.5,h,w);const f=x+1.78;for(let level=0;level<levels;level++){const y=-1.78+level*(h-.9)/levels;box(white,f+.014,y-.59,z,.20,.10,w+.06);for(let bay=0;bay<bays;bay++){const zz=z-w*.5+(bay+.5)*w/bays;const ww=w/bays*.65;rectWindow(f,y,zz,ww,.86,false);if((bay+level)%3!==0){box(white,f+.19,y-.53,zz,.46,.10,ww+.18);box(bars,f+.407,y-.28,zz,.030,.035,ww+.11);for(let j=0;j<5;j++)box(bars,f+.407,y-.42,zz-ww*.46+j*ww*.23,.028,.28,.025)}else{for(let j=1;j<5;j++)box(frame,f+.105,y-.34+j*.15,zz,.025,.025,ww)}}}box(white,f+.02,-2.45+h+.08,z,.22,.16,w+.24);}
 tower(-16.4,-5.15,6.8,9.3,peach,4,6);tower(-18.1,3.45,7.4,8.7,creme,4,5);tower(-20.0,11.2,5.6,8.15,creme,3,5);
 // Vegetation lower than the sill: small distinct canopies without people or identifying details.
 for(let i=0;i<15;i++){const z=-5.6+i*.80,xx=-8.18-.35*rnd(i+31),y=-1.78+.30*rnd(i+50);box(bark,xx,y-.40,z,.08,.90,.08);for(let k=0;k<3;k++)instance(sphereGeo,(i+k)%3?green:green2,xx+.22*(rnd(i*7+k)-.5),y+.24+k*.10,z+.32*(rnd(i*11+k)-.5),.38+.18*rnd(i+k+13),.48+.12*rnd(i+k+18),.43+.16*rnd(i+k+29));}
 // A generic left-side exterior wall and small compressor, not a reproduction of a specific address.
 box(creme,-5.92,1.28,3.45,2.08,3.55,.26);box(acmat,-5.54,.83,2.93,.50,.65,.87);box(shadow,-5.275,.86,2.93,.027,.52,.74);const ringGeo=new THREE.TorusGeometry(.208,.009,6,36);for(let k=0;k<5;k++)instance(ringGeo,frame,-5.251,.86,2.93,1-k*.14,1-k*.14,1,Math.PI/2);for(let k=0;k<7;k++)box(frame,-5.24,.86-.20+k*.066,2.93,.018,.012,.40);box(acmat,-5.49,.472,2.93,.58,.077,.93);
 const skyMat=new THREE.MeshBasicMaterial({map:skyTexture(renderer),color:'#d1e2e7',toneMapped:false,side:THREE.DoubleSide}),sky=new THREE.Mesh(new THREE.PlaneGeometry(40,22),skyMat);sky.position.set(-27,7,0);sky.rotation.y=Math.PI/2;g.add(sky);
 for(const {geo,ma,items} of batches.values()){const mesh=new THREE.InstancedMesh(geo,ma,items.length);for(let i=0;i<items.length;i++)mesh.setMatrixAt(i,items[i]);mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.castShadow=false;mesh.receiveShadow=false;g.add(mesh)}
 const previewScene=new THREE.Scene();previewScene.background=new THREE.Color('#cfdae0');const copy=g.clone(true);previewScene.add(copy);const ambient=new THREE.HemisphereLight('#dce7eb','#96927e',.65);previewScene.add(ambient);const sun=new THREE.DirectionalLight('#fff0d6',2.1);sun.position.set(-8,6,1);previewScene.add(sun);const aperture={x:-4.838,cy:.70+.88*1.385,width:4.42*1.41,height:2.53*.88,d:6};const previewCamera=new THREE.OrthographicCamera(-aperture.width/2,aperture.width/2,aperture.height/2,-aperture.height/2,.05,65);previewCamera.position.set(aperture.x+aperture.d,aperture.cy,0);previewCamera.lookAt(-12,aperture.cy,0);const smallScreen=matchMedia('(max-width:760px)').matches;const guard=1.10,previewWidth=Math.ceil((smallScreen?768:1024)*guard),previewHeight=Math.round(previewWidth/2.74);const rt=new THREE.WebGLRenderTarget(previewWidth,previewHeight,{depthBuffer:true,stencilBuffer:false});rt.depthTexture=new THREE.DepthTexture(previewWidth,previewHeight,THREE.UnsignedIntType);rt.texture.colorSpace=THREE.SRGBColorSpace;const previewMaterial=new THREE.MeshBasicMaterial({map:rt.texture,toneMapped:false,color:0xffffff});let key='',lastPreview=0,projectionKey='0|0',wantedX=0,wantedY=0,anchorX=0,anchorY=0,priorX=NaN,priorY=NaN,lastMotion=0;
 // The exact high-resolution color+depth keyframe stays cached. Between expensive
 // keyframes, reproject every room frame using orthographic depth. Sky and roofs
 // do not move at the same rate. No uploads, extra draw calls, or location data.
 const deltaUv={value:new THREE.Vector2(0,0)};
 previewMaterial.onBeforeCompile=(shader)=>{
  shader.uniforms.portalDepth={value:rt.depthTexture};shader.uniforms.portalDelta=deltaUv;
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>', `#include <common>
    uniform sampler2D portalDepth;uniform vec2 portalDelta;
    vec2 portalReproject(vec2 viewUV){
     vec2 p=vec2(0.5)+(viewUV-0.5)/1.10;
     if(dot(abs(portalDelta),vec2(1.0))<0.00000015) return p;
     vec2 q=p;for(int i=0;i<3;i++){
      float z=clamp(texture2D(portalDepth,q).r*64.95+0.05-6.0,0.0,31.0);
      q=clamp(p+portalDelta*z,vec2(0.001),vec2(0.999));
     }
     return q;
    }`).replace('#include <map_fragment>',`#ifdef USE_MAP
    diffuseColor*=texture2D(map,portalReproject(vMapUv));
    #endif`);
 };
 previewMaterial.customProgramCacheKey=()=> 'dot-ortho-window-depth-parallax-v1';

 // The cutaway camera is orthographic. Project exterior points along the
 // current orbit viewing rays onto the physical aperture plane. This is a
 // genuine off-axis/sheared orthographic portal render, not a fixed photo.
 function portalProjection(direction){let kx=0,ky=0;if(direction&&direction.x<-.12){kx=THREE.MathUtils.clamp(direction.z/(-direction.x),-2.6,2.6);ky=THREE.MathUtils.clamp(direction.y/(-direction.x),-2.6,2.6);}wantedX=kx;wantedY=ky;const w=aperture.width*guard,h=aperture.height*guard,d=aperture.d,n=.05,f=65;previewCamera.projectionMatrix.set(2/w,0,-2*kx/w,-2*kx*d/w,0,2/h,2*ky/h,2*ky*d/h,0,0,-2/(f-n),-(f+n)/(f-n),0,0,0,1);previewCamera.projectionMatrixInverse.copy(previewCamera.projectionMatrix).invert();return kx.toFixed(4)+'|'+ky.toFixed(4);}
 function update(p,weather,minute,inWorld,forcePreview,orbitDirection){skyMat.color.copy(p.sky);previewScene.background.copy(p.sky);for(const m of mats.values()){m.emissive.copy(m.color);if(m.map)m.emissiveMap=m.map;m.emissiveIntensity=Math.min(.16,p.diffuse*.016);} ambient.intensity=Math.max(.075,p.hemi*2.3+p.diffuse*.075);sun.intensity=p.direct*.78;sun.color.copy(p.sun);sun.position.set(...p.sunPos);g.visible=inWorld;const projection=portalProjection(orbitDirection);projectionKey=projection;const lightMode=renderer.getPixelRatio()<.93,next=weather+'|'+minute;const now=performance.now(),dx=wantedX-anchorX,dy=wantedY-anchorY,shift=Math.max(Math.abs(dx),Math.abs(dy)),changed=shift>0.00015;
   if(Math.abs(wantedX-priorX)+Math.abs(wantedY-priorY)>.00005||!Number.isFinite(priorX))lastMotion=now;
   priorX=wantedX;priorY=wantedY;
   const elapsed=now-lastPreview,settled=now-lastMotion>85;
   if(!inWorld&&(!key||forcePreview||key!==next||(changed&&(settled||elapsed>(lightMode?300:175)||shift>.11&&elapsed>92)))){
     lastPreview=now;anchorX=wantedX;anchorY=wantedY;deltaUv.value.set(0,0);const old=renderer.getRenderTarget(),oldShadow=renderer.shadowMap.needsUpdate;renderer.setRenderTarget(rt);renderer.clear();renderer.render(previewScene,previewCamera);renderer.setRenderTarget(old);renderer.shadowMap.needsUpdate=oldShadow;key=next;
   }else if(!inWorld){deltaUv.value.set(-dx/(aperture.width*guard),dy/(aperture.height*guard));}}
 return {g,previewMaterial,update,get projectionKey(){return projectionKey},stats:{batches:batches.size,instances:[...batches.values()].reduce((a,b)=>a+b.items.length,0)}};
}
