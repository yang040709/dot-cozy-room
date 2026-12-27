/* Original procedural architectural materials and inexpensive contact-lighting helpers.
   No private reference photograph, external texture, or network call is used. */
import * as THREE from 'three';

const TAU=Math.PI*2;
const clamp=(x,a=0,b=255)=>Math.max(a,Math.min(b,x));
let state=0x8b56e12;
function rnd(){state=(state*1664525+1013904223)>>>0;return state/4294967296}
function makeCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function texture(c,color=true,repeat=[1,1],renderer){const t=new THREE.CanvasTexture(c);t.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(...repeat);t.anisotropy=Math.min(8,renderer?.capabilities.getMaxAnisotropy()||1);return t}
function imagePixels(w,h,fn){const c=makeCanvas(w,h),ctx=c.getContext('2d'),im=ctx.createImageData(w,h),a=im.data;for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){const p=fn(x,y);a[i]=clamp(p[0]);a[i+1]=clamp(p[1]);a[i+2]=clamp(p[2]);a[i+3]=p[3]??255}ctx.putImageData(im,0,0);return c}
function grayPixels(w,h,fn){return imagePixels(w,h,(x,y)=>{const p=fn(x,y);return [p,p,p,255]})}
const smooth=(t)=>t*t*(3-2*t);
function hash(x,y){let h=(Math.imul(x,374761393)+Math.imul(y,668265263))|0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295}
function vnoise(x,y){let ix=Math.floor(x),iy=Math.floor(y),u=smooth(x-ix),v=smooth(y-iy);let a=hash(ix,iy)*(1-u)+hash(ix+1,iy)*u,b=hash(ix,iy+1)*(1-u)+hash(ix+1,iy+1)*u;return a*(1-v)+b*v}
function textileHeight(renderer){const h=grayPixels(512,512,(x,y)=>{const a=(x%4<2?1:-1),b=(y%4<2?1:-1),cross=((Math.floor(x/4)+Math.floor(y/4))%2?1:-1);return 128+18*(a*b*cross)+9*Math.sin(x*Math.PI/2)+7*Math.sin(y*Math.PI/2)+10*(hash(x,y)-.5)});return texture(h,false,[8,8],renderer)}
function fineNoise(renderer,repeat=[5,5]){return texture(grayPixels(128,128,(x,y)=>118+30*vnoise(x/9,y/9)+15*(hash(x,y)-.5)),false,repeat,renderer)}
function woodMaterial(renderer,base,vertical=false,finish=.48,trim=false,res=768){
 const w=res,h=res,geo=makeCanvas(w,h),rgh=makeCanvas(w,h),height=makeCanvas(w,h),gc=geo.getContext('2d'),rc=rgh.getContext('2d'),hc=height.getContext('2d');
 const gi=gc.createImageData(w,h),ri=rc.createImageData(w,h),hi=hc.createImageData(w,h);const A=gi.data,B=ri.data,C=hi.data;
 for(let py=0,i=0;py<h;py++)for(let px=0;px<w;px++,i+=4){
  const x=(vertical?py:px)*768/w,y=(vertical?px:py)*768/h;
  // Meandering annual rings, elongated fibres, restrained figuring and fine pores.
  const warp=11*Math.sin(x*.009)+5*Math.sin(x*.027+y*.004)+22*(vnoise(x/190,y/120)-.5);
  const t=y+warp+9*Math.sin((x+y)*.005);
  const broad=Math.sin(t*.126+1.7*vnoise(x/240,y/100));
  const grain=Math.sin(t*.42+2.2*Math.sin(x*.011)+4*vnoise(x/180,y/24));
  const pore=Math.pow(Math.abs(Math.sin(t*1.20+x*.0007)),9);
  const fine=vnoise(x/90,y/3)*2-1;
  const knotX=x-768*.68,knotY=y-768*.32,knot=Math.exp(-(knotX*knotX/16000+knotY*knotY/1100));
  const fig=8*Math.sin(Math.sqrt(knotX*knotX*.03+knotY*knotY)*.49)*knot;
  const coarse=(vnoise(x/220,y/95)-.5)*18;
  const f=(broad*5+grain*4-pore*10+fine*7+fig+coarse+(hash(px,py)-.5)*2)*(trim?.74:1);
  A[i]=clamp(base[0]+f);A[i+1]=clamp(base[1]+f*.8);A[i+2]=clamp(base[2]+f*.55);A[i+3]=255;
  const g=clamp(182+grain*15+pore*12-fine*8);B[i]=B[i+1]=B[i+2]=g;B[i+3]=255;
  const z=clamp(136+broad*13+grain*7-pore*14+fine*4);C[i]=C[i+1]=C[i+2]=z;C[i+3]=255
 }
 gc.putImageData(gi,0,0);rc.putImageData(ri,0,0);hc.putImageData(hi,0,0);
 return new THREE.MeshStandardMaterial({map:texture(geo,true,[1,1],renderer),roughness:finish*.94,roughnessMap:texture(rgh,false,[1,1],renderer),bumpMap:texture(height,false,[1,1],renderer),bumpScale:.012,metalness:0,envMapIntensity:.84})
}
function tileMaterial(renderer){
 const W=1024,H=1024,NX=8,NY=6;
 const cv=makeCanvas(W,H),r=makeCanvas(W,H),b=makeCanvas(W,H),c=cv.getContext('2d'),cr=r.getContext('2d'),cb=b.getContext('2d'),ci=c.createImageData(W,H),ri=cr.createImageData(W,H),bi=cb.createImageData(W,H);
 for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i+=4){
  let tx=x/W*NX,ty=y/H*NY,ix=Math.floor(tx),iy=Math.floor(ty),u=tx-ix,v=ty-iy,e=Math.min(u,1-u,v,1-v),grout=e<.007,bevel=e<.016;
  const macro=(vnoise(x/34,y/37)-.5)*8+(vnoise(x/11,y/11)-.5)*3+(hash(ix+20,iy+12)-.5)*6;
  const speck=(hash(x,y)-.5)*1.2;
  const dark=bevel?2.1*(1-e/.016):0;
  let col=grout?[193,183,166]:[211+macro+speck-dark,203+macro+speck-dark,187+macro+speck-dark];
  ci.data[i]=col[0];ci.data[i+1]=col[1];ci.data[i+2]=col[2];ci.data[i+3]=255;
  const rough=grout?224:clamp(102+macro*2+(hash(x,y)-.5)*4+(bevel?14:0));ri.data[i]=ri.data[i+1]=ri.data[i+2]=rough;ri.data[i+3]=255;
  const height=grout?140:bevel?157+Math.min(1,(e-.007)/.009)*19:179+macro*.25;bi.data[i]=bi.data[i+1]=bi.data[i+2]=height;bi.data[i+3]=255
 }
 c.putImageData(ci,0,0);cr.putImageData(ri,0,0);cb.putImageData(bi,0,0);
 return new THREE.MeshStandardMaterial({map:texture(cv,true,[1,1],renderer),roughness:.48,roughnessMap:texture(r,false,[1,1],renderer),bumpMap:texture(b,false,[1,1],renderer),bumpScale:.004,metalness:0,envMapIntensity:1.06})
}
function clothPattern(renderer) {
 const cv=makeCanvas(1024,1024),c=cv.getContext('2d');c.fillStyle='#e0d7c6';c.fillRect(0,0,1024,1024);
 // Original printed cotton; sprays of desaturated roses and olive leaves, distinctly not a photo transfer.
 function leaf(x,y,rot,sz){c.save();c.translate(x,y);c.rotate(rot);c.fillStyle='#8b9272';c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-sz*.55,-sz*.38,0,-sz);c.quadraticCurveTo(sz*.66,-sz*.45,0,0);c.fill();c.strokeStyle='rgba(83,102,72,.60)';c.lineWidth=1;c.beginPath();c.moveTo(0,-1);c.lineTo(0,-sz*.88);c.stroke();c.restore()}
 function rose(x,y,r,base){c.save();c.translate(x,y);const colors=base===0?['#9e6d6e','#c09991','#d5b1a3','#a17774','#cfa9a1']:['#b3947d','#d2b69a','#dec9ac','#a98a79','#e0cbb2'];
  c.fillStyle=colors[0];c.beginPath();c.arc(0,0,r*.78,0,TAU);c.fill();
  for(let ring=0;ring<3;ring++){const n=ring===0?6:ring===1?5:4,rr=r*(.59-ring*.18);for(let i=0;i<n;i++){let a=i*TAU/n+ring*.74;c.save();c.rotate(a);c.translate(rr,0);c.rotate(Math.PI/2);c.fillStyle=colors[(i+ring+1)%colors.length];c.beginPath();c.ellipse(0,0,r*(.41-ring*.06),r*(.25-ring*.035),.12,0,TAU);c.fill();c.strokeStyle='rgba(121,83,79,.18)';c.lineWidth=.7;c.stroke();c.restore()}}
  c.fillStyle=colors[3];c.beginPath();c.arc(0,0,r*.13,0,TAU);c.fill();c.restore()
 }
 for(let iy=0;iy<5;iy++)for(let ix=0;ix<5;ix++){const x=ix*213+(iy%2)*58+25+(rnd()-.5)*48,y=iy*207+30+(rnd()-.5)*40;const alpha=.76+rnd()*.18;c.globalAlpha=alpha;
  c.strokeStyle='#8b9073';c.lineWidth=2.1;c.beginPath();c.moveTo(x-22,y+25);c.quadraticCurveTo(x+2,y-7,x+52,y-32);c.stroke();
  for(let j=0;j<6;j++)leaf(x-10+j*10+(rnd()-.5)*25,y+15-j*8,(j%2?-1:1)*(0.4+rnd()*1.2),18+rnd()*15);
  rose(x,y,17+rnd()*9,(ix+iy)%3===0?1:0);rose(x+32,y-18,10+rnd()*5,(ix+iy)%2);rose(x-23,y+20,8+rnd()*7,1);
  for(let j=0;j<4;j++){c.fillStyle='#c7aa95';c.beginPath();c.arc(x-30+j*12,y-34+Math.sin(j)*8,2+rnd()*2.5,0,TAU);c.fill()}}
 c.globalAlpha=1;for(let y=0;y<1024;y+=4){c.fillStyle='rgba(255,251,237,.032)';c.fillRect(0,y,1024,1)}for(let x=0;x<1024;x+=4){c.fillStyle='rgba(81,69,58,.026)';c.fillRect(x,0,1,1024)}
 return texture(cv,true,[1.1,1.1],renderer)
}
function plaid(renderer){const cv=makeCanvas(512,512),c=cv.getContext('2d');c.fillStyle='#89888c';c.fillRect(0,0,512,512);for(let n=0;n<5;n++){c.fillStyle='rgba(224,218,209,.36)';c.fillRect(n*102,0,3,512);c.fillRect(0,n*102,512,3);c.fillStyle='rgba(216,210,204,.13)';c.fillRect(n*102+12,0,1,512);c.fillRect(0,n*102+12,512,1)}return texture(cv,true,[1,1],renderer)}
function curtainPattern(renderer){
 const cv=makeCanvas(1536,1536),c=cv.getContext('2d');c.scale(1.5,1.5);let bands=[['#65594d',0,.13],['#ccb9a1',.13,.31],['#8f6d5d',.31,.47],['#ded0b4',.47,.78],['#937563',.78,.90],['#c8b99e',.90,1]];bands.forEach(([co,a,b])=>{c.fillStyle=co;c.fillRect(0,a*1024,1024,(b-a)*1024)});
 // Slightly embroidered horizontal bands, irregular weave/micro vertical threads.
 for(const y of [85,399,866]){for(let i=0;i<15;i++){const x=i*72+10;c.strokeStyle='rgba(217,193,157,.23)';c.lineWidth=1.8;c.beginPath();c.ellipse(x,y,21,11,0,0,TAU);c.stroke();c.beginPath();c.moveTo(x-29,y);c.bezierCurveTo(x-12,y-22,x+14,y+18,x+30,y);c.stroke();c.beginPath();c.moveTo(x-27,y+9);c.bezierCurveTo(x-4,y+25,x+9,y-10,x+27,y+9);c.stroke()}}
 for(let x=0;x<1024;x++){c.fillStyle='rgba(255,249,221,'+(rnd()*.10)+')';c.fillRect(x,0,1,1024);if(x%3===0){c.fillStyle='rgba(75,52,38,.037)';c.fillRect(x,0,1,1024)}}for(let y=0;y<1024;y+=3){c.fillStyle='rgba(55,43,32,.04)';c.fillRect(0,y,1024,1)}
 for(let q of [.13,.31,.47,.78,.9]){c.fillStyle='#9b806a';c.fillRect(0,1024*q,1024,2);c.fillStyle='rgba(231,216,188,.30)';c.fillRect(0,1024*q+2,1024,1)}
 return texture(cv,true,[1,1],renderer)
}
export function buildMaterialKit(renderer){
 const weave=textileHeight(renderer),fine=fineNoise(renderer),makeFabric=(c,map=null,rough=.91)=>new THREE.MeshStandardMaterial({color:c,map,roughness:rough,metalness:0,bumpMap:weave,bumpScale:.006,envMapIntensity:.44});
 const dark=woodMaterial(renderer,[108,61,42],false,.58),vertical=woodMaterial(renderer,[113,66,47],true,.57,false,1024),trim=woodMaterial(renderer,[80,44,31],false,.64,true),oak=woodMaterial(renderer,[181,145,108],true,.66,false,1280);
 const floral=makeFabric(0xffffff,clothPattern(renderer),.86);floral.side=THREE.DoubleSide;const mattress=makeFabric(0xffffff,plaid(renderer),.94),curtain=makeFabric(0xffffff,curtainPattern(renderer),.88);curtain.side=THREE.DoubleSide;curtain.bumpScale=.009;
 const wall=new THREE.MeshStandardMaterial({color:'#deded9',roughness:.96,metalness:0,bumpMap:fine,bumpScale:.010,envMapIntensity:.26});
 const brass=new THREE.MeshStandardMaterial({color:'#c0a06b',roughness:.35,metalness:.64,envMapIntensity:1.08});
 const chrome=new THREE.MeshStandardMaterial({color:'#b5bbb7',roughness:.29,metalness:.79,envMapIntensity:1.05});
 const mirror=new THREE.MeshStandardMaterial({color:'#d5dfd8',roughness:.15,metalness:.96,envMapIntensity:1.15});
 const plastic=new THREE.MeshPhysicalMaterial({color:'#a7bda9',roughness:.44,metalness:0,clearcoat:.22,clearcoatRoughness:.32,envMapIntensity:.8});
 const chairFabric=makeFabric(0x394346,null,.86),pillow=makeFabric(0xe7e3d8,null,.94);const deskCanvas=makeCanvas(1024,1024),dc=deskCanvas.getContext('2d');dc.fillStyle='#927765';dc.fillRect(0,0,1024,1024);dc.strokeStyle='#745f50';dc.lineWidth=7;dc.strokeRect(11,11,1002,1002);dc.strokeStyle='rgba(225,207,185,.42)';dc.lineWidth=2;dc.setLineDash([3,6]);dc.strokeRect(19,19,986,986);dc.setLineDash([]);for(let y=0;y<1024;y+=3){dc.fillStyle='rgba(56,42,34,.035)';dc.fillRect(0,y,1024,1)}const deskMat=new THREE.MeshStandardMaterial({map:texture(deskCanvas,true,[1,1],renderer),roughness:.92,bumpMap:weave,bumpScale:.005});
 const clay=(c)=>new THREE.MeshPhysicalMaterial({color:c,roughness:.72,metalness:0,sheen:.19,sheenColor:0xffffff,sheenRoughness:1,clearcoat:.07,clearcoatRoughness:.7,envMapIntensity:.72});
 return {dark,vertical,trim,oak,tile:tileMaterial(renderer),floral,mattress,curtain,wall,brass,chrome,mirror,plastic,chairFabric,pillow,deskMat,clay,makeFabric}
}
export function buildEnvironment(renderer){
 // Generated studio-style interior radiance. One-time PMREM; no ongoing cube map render.
 const s=new THREE.Scene();s.background=new THREE.Color().setRGB(.32,.33,.35);
 const box=new THREE.BoxGeometry(12,10,12);
 const wall=new THREE.Mesh(box,new THREE.MeshBasicMaterial({color:new THREE.Color().setRGB(.31,.32,.33),side:THREE.BackSide}));s.add(wall);
 const panel=(w,h,p,rot,rgb)=>{const g=new THREE.PlaneGeometry(w,h),m=new THREE.MeshBasicMaterial({color:new THREE.Color().setRGB(...rgb),side:THREE.DoubleSide});const o=new THREE.Mesh(g,m);o.position.set(...p);o.rotation.set(...rot);s.add(o)};
 panel(6.1,4.2,[-5.92,1.15,-.8],[0,Math.PI/2,0],[3.2,3.3,3.1]);
 panel(4.4,3.2,[2.0,4.91,1.2],[Math.PI/2,0,.16],[1.25,1.17,1.04]);
 panel(2.7,3.7,[5.91,.85,2.2],[0,-Math.PI/2,0],[.77,.88,.94]);
 panel(3.2,1.5,[.7,2.7,-5.92],[0,0,0],[.65,.66,.63]);
 const generator=new THREE.PMREMGenerator(renderer);let result;
 try{result=generator.fromScene(s,.025,.1,20,{size:128})}finally{generator.dispose();s.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})}
 return result
}
function contactCanvas(isOptional=false){
 const cv=makeCanvas(1024,806),c=cv.getContext('2d'),W=9.54,D=7.2,sx=1024/W,sz=806/D;const rgb='54,40,29';
 const shadow=(x,z,w,d,a,angle=0)=>{c.save();c.translate(((x+.20)/W+.5)*1024,(z/D+.5)*806);c.rotate(angle);c.scale(w*sx/2,d*sz/2);const g=c.createRadialGradient(0,0,.09,0,0,1);g.addColorStop(0,'rgba('+rgb+','+a+')');g.addColorStop(.42,'rgba('+rgb+','+a*.68+')');g.addColorStop(.72,'rgba('+rgb+','+a*.21+')');g.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()};
 const footprint=(x,z,w,d,a)=>{shadow(x,z,w*1.29,d*1.42,a*.58);shadow(x,z,w*1.06,d*1.14,a*.78);};
 if(!isOptional){
  // Wall-edge ambient occlusion gets softer into the open room.
  for(const [x,y,a,b] of [[0,0,0,55],[0,806,0,751]]){const g=c.createLinearGradient(x,y,a,b);g.addColorStop(0,'rgba('+rgb+',.30)');g.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=g;c.fillRect(0,Math.min(y,b),1024,Math.abs(y-b))}
  for(const [x,a] of [[0,50],[1024,974]]){const g=c.createLinearGradient(x,0,a,0);g.addColorStop(0,'rgba('+rgb+',.23)');g.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=g;c.fillRect(Math.min(x,a),0,Math.abs(x-a),806)}
  footprint(-3.55,-3.04,1.65,1.0,.62);footprint(-1.86,-3.17,1.79,.81,.63);footprint(.45,-2.99,2.87,1.0,.65);footprint(3.30,-1.63,2.40,3.68,.59);
  shadow(-2.59,-1.02,1.8,3.2,.16);for(const x of [-3.21,-1.97])for(const z of [-2.39,.35])shadow(x,z,.36,.38,.59);
  shadow(-1.31,-1.54,1.07,1.05,.45);shadow(-.69,-2.30,.50,.52,.44);shadow(-3.95,-2.03,.9,.84,.34);shadow(-4.12,-2.56,.62,.5,.39);
  footprint(-.76,3.15,.92,.52,.48);shadow(1.28,3.13,.75,.4,.48,.18);shadow(2.04,3.13,.75,.4,.48,.38);shadow(-4.28,3.11,.55,.42,.38);shadow(-4.06,3.22,.54,.50,.36);shadow(-3.45,.75,.38,.38,.36)
 }else{footprint(-3.42,1.97,.90,2.22,.47);shadow(-2.16,1.99,1.13,.88,.40);footprint(-2.07,3.25,.64,.64,.43);shadow(-3.94,.76,.48,.48,.32)}
 return cv
}
export function contactFloor(renderer,optional=false){const tex=texture(contactCanvas(optional),true,[1,1],renderer);tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;const mat=new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,opacity:.88,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});const o=new THREE.Mesh(new THREE.PlaneGeometry(9.54,7.2),mat);o.rotation.x=-Math.PI/2;o.position.set(-.20,.019+(optional?.002:0),0);o.renderOrder=2;return o}
export function contactBlob(renderer){const cv=makeCanvas(128,128),c=cv.getContext('2d'),g=c.createRadialGradient(64,64,5,64,64,63);g.addColorStop(0,'rgba(36,30,23,.44)');g.addColorStop(.45,'rgba(36,30,23,.27)');g.addColorStop(1,'rgba(36,30,23,0)');c.fillStyle=g;c.fillRect(0,0,128,128);const o=new THREE.Mesh(new THREE.PlaneGeometry(.92,.69),new THREE.MeshBasicMaterial({map:texture(cv,true,[1,1],renderer),transparent:true,depthWrite:false,toneMapped:false}));o.rotation.x=-Math.PI/2;o.position.y=.023;o.renderOrder=3;return o}
export function studioBase(renderer){
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(100,100),new THREE.MeshBasicMaterial({color:'#c8c0b0'}));ground.rotation.x=-Math.PI/2;ground.position.y=-.318;ground.receiveShadow=false;
 const cv=makeCanvas(512,410),c=cv.getContext('2d');c.clearRect(0,0,512,410);
 // Soft studio contact beneath the scale-model plinth; not the large silhouette of tall walls.
 c.save();c.translate(256,205);for(let i=0;i<38;i++){const u=i/37;c.fillStyle='rgba(52,42,34,'+(.009+u*.007)+')';const w=470-u*92,h=376-u*78,r=36-u*15;c.beginPath();c.roundRect(-w/2+8,-h/2+10,w,h,r);c.fill()}c.restore();
 const tex=texture(cv,true,[1,1],renderer);tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;
 const o=new THREE.Mesh(new THREE.PlaneGeometry(11.6,9.3),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,toneMapped:false}));o.position.set(0,0,.004);o.renderOrder=1;ground.add(o);return ground
}
