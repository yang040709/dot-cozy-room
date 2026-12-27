/**
 * Sesame, an original small domestic shorthair. World units = metres, Y up,
 * nose +Z, root at floor. No downloads, texture assets, timers or audio.
 * The owner sets root.position/rotation; update never modifies them.
 */
export function createCat(T, scene, kit = {}) {
  const root = new T.Group(); root.name = 'cat-companion';
  const art = new T.Group(); art.scale.setScalar(.01); root.add(art);
  const group = (p,n) => {const g = new T.Group(); g.name=n; p.add(g); return g};
  const body=group(art,'coat'), head=group(art,'face');
  const gs=[], ms=[];
  const paintMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.97}); ms.push(paintMat);
  // Deterministic short nap with a grain and directional fibres. One reusable
  // 128px procedural map, no alpha layers, hair cards or custom GPU shader.
  const S=128, pix=new Uint8Array(S*S*4); let seed=31877;
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const noise=new Float32Array(S*S);
  for(let i=0;i<noise.length;i++) noise[i]=(rng()-.5)*.22;
  for(let i=0;i<1150;i++){let x=rng()*S,y=rng()*S,dx=(rng()-.45)*.75,dy=.62+rng()*.46,n=2+Math.floor(rng()*7),v=(rng()-.40)*.59;
    for(let j=0;j<n;j++){let q=(Math.floor(y+j*dy)&127)*S+(Math.floor(x+j*dx)&127);noise[q]+=v*Math.sin(Math.PI*(j+.5)/n)}}
  for(let i=0;i<noise.length;i++){let n=Math.min(255,Math.max(184,237+noise[i]*56));pix[4*i]=pix[4*i+1]=pix[4*i+2]=n;pix[4*i+3]=255}
  const napMap=new T.DataTexture(pix,S,S,T.RGBAFormat);napMap.wrapS=napMap.wrapT=T.RepeatWrapping;
  napMap.magFilter=T.LinearFilter;napMap.minFilter=T.LinearMipmapLinearFilter;napMap.generateMipmaps=true;napMap.needsUpdate=true;
  paintMat.map=napMap;paintMat.bumpMap=napMap;paintMat.bumpScale=.00058;
  const faceMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.37}); ms.push(faceMat);
  const pal=Object.fromEntries(Object.entries({
    base:'#c1b0a1',warm:'#cabaa6',crown:'#9c9187',fleck:'#b2a090',stripe:'#83776d',tip:'#8d8175',
    milk:'#eee3ce',chin:'#f7eddb',pink:'#d4a698',nose:'#a76e67',lip:'#76695f',
    eye:'#282c2c',iris:'#9b9b76',irisLight:'#b7ad89', pupil:'#222628',shine:'#faf5df',w:'#cabdaa'
  }).map(([k,v])=>[k,new T.Color(v)]));
  const blend=(a,b,t)=>a.clone().lerp(b, Math.min(1,Math.max(0,t)));
  const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
  const sm=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
  const fnoise=(x,y,z)=>Math.sin(x*17.63+y*63.11+z*38.43)*.5+Math.sin(14.17*x+7.92*y+48.36*z)*.5;
  function toPaint(g, color, bend) {
    const p=g.attributes.position,col=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const c=typeof color==='function'?color(x,y,z):pal[color]||color; c.toArray(col,3*i);
      if(bend){const q=bend(x,y,z);p.setXYZ(i,q[0],q[1],q[2]);}
    }g.setAttribute('color',new T.BufferAttribute(col,3)); if(bend)g.computeVertexNormals(); return g;
  }
  function geom(g,c,pos=[0,0,0],scale=[1,1,1],rot=[0,0,0],bend=null){
    toPaint(g,c,bend); g.scale(...scale);g.rotateX(rot[0]);g.rotateY(rot[1]);g.rotateZ(rot[2]);g.translate(...pos);return g;
  }
  const egg=(c,p,s,r=[0,0,0],deform=null,nt=28,np=18)=>geom(new T.SphereGeometry(1,nt,np),c,p,s,r,deform);
  function mesh(parent,geoms,name,material=paintMat){
    const ps=[],ns=[],cs=[],uv=[],ii=[];
    for(const g of geoms){
      const b=ps.length/3;ps.push(...g.attributes.position.array);ns.push(...g.attributes.normal.array);cs.push(...g.attributes.color.array);
      if(g.index)for(const i of g.index.array)ii.push(b+i);else for(let i=0;i<g.attributes.position.count;i++)ii.push(b+i);
      for(let j=0;j<g.attributes.position.count;j++){const v=g.attributes.position;uv.push(v.getX(j)*.087+v.getZ(j)*.063,v.getY(j)*.085+v.getZ(j)*.055)}g.dispose();
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('normal',new T.Float32BufferAttribute(ns,3));g.setAttribute('color',new T.Float32BufferAttribute(cs,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ii);g.computeBoundingSphere();
    const m=new T.Mesh(g,material);m.name=name;m.castShadow=true;m.receiveShadow=true;parent.add(m);gs.push(g);return m;
  }
  // Section-lofted shapes: axis y, rows [height, width, depth, z-centre].
  function loft(rows, color, sides=20){
    const ps=[], cs=[], ids=[];
    for(let j=0;j<rows.length;j++)for(let i=0;i<sides;i++){
      const a=i*2*Math.PI/sides,[y,rx,rz,cz=0]=rows[j], x=rx*Math.cos(a), z=cz+rz*Math.sin(a);ps.push(x,y,z);
      const c=typeof color==='function'?color(x,y,z):pal[color];cs.push(c.r,c.g,c.b);
      if(j){const k=j*sides+i,l=j*sides+(i+1)%sides;ids.push(k,l,k-sides,l,l-sides,k-sides)}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('color',new T.Float32BufferAttribute(cs,3));g.setIndex(ids);g.computeVertexNormals();return g;
  }
  // Pearl-grey mackerel saddle with cream bib; markings are part of the
  // actual coat surface, never stray floating overlay meshes.
  const coat=(x,y,z)=>{
    const back=sm(-.6,.37,y)*(.82-.24*z), bib=sm(.49,.97,z)*sm(.8,-.5,y), belly=sm(-.25,-.92,y);
    let c=blend(pal.warm,pal.crown,back);c.lerp(pal.milk,clamp(belly*.76+bib*.82));
    const stripe=Math.pow(.5+.5*Math.cos(20.4*z+2.8*y*y+.6*Math.sin(5*z)),3.7)*sm(-.32,.26,y)*sm(.98,.62,Math.abs(z));
    return c.lerp(pal.stripe,stripe*.50+.06*sm(.5,1,y)).lerp(pal.fleck,.024*(1+fnoise(x,y,z)));
  };
  mesh(body,[egg(coat,[0,0,0],[7.9,8.25,15.85],[0,0,0],
    (x,y,z)=>[x*(1-.09*z),y*(.98-.10*z)+.12*z+.09*z*z,z],44,26)],'soft-striped-saddle');
  function headCoat(x,y,z){
    const cheeks=sm(.11,-.63,y)*sm(-.14,.71,z);
    const blaze=sm(.26,.055,Math.abs(x+.015))*sm(.86,.06,y)*sm(.35,.93,z);
    let c=blend(pal.base,pal.milk,clamp(cheeks*.93+blaze*.7));
    const stripe=Math.pow(.5+.5*Math.cos((x+.045*Math.sin(y*5))*26+y*2),4)*sm(.18,.78,y)*sm(.95,.49,Math.abs(x));
    c.lerp(pal.stripe,stripe*.56);
    const sides=sm(.59,.85,Math.abs(x))*sm(.08,-.16,y)*sm(-.72,-.43,y)*sm(-.4,.4,z);
    return c.lerp(pal.stripe,.34*sides*Math.pow(.5+.5*Math.cos((y+.25*Math.abs(x))*26),4));
  }
  const headPieces=[egg(headCoat,[0,0,0],[8.05,7.05,6.65],[0,0,0],
    (x,y,z)=>[x*(1-.12*y),y+.04*z,z*(1-.075*y)],36,24)];
  for(const sign of [-1,1])headPieces.push(
    egg('milk',[sign*1.57,-1.77,5.66],[2.49,1.65,1.40],[0,sign*.2,sign*.04],null,16,10));
  headPieces.push(egg('chin',[0,-3.16,5.14],[2.16,1.08,1.11],[0,0,0],null,16,10));
  // Small tapered nose with soft edges, tiny muzzle pinpricks, feathered whiskers.
  headPieces.push(egg('nose',[0,-.98,7.01],[1.00,.61,.46],[0,0,0],
    (x,y,z)=>[x*(.79+.38*y),y,z],20,12));
  function stroke(points,r,col,n=10){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const geo=new T.TubeGeometry(curve,n,r,5,false);const at=geo.attributes.position;
    for(let i=0;i<=n;i++){const o=curve.getPointAt(i/n),th=1-.88*i/n;for(let k=0;k<=5;k++){let j=i*6+k;at.setXYZ(j,o.x+(at.getX(j)-o.x)*th,o.y+(at.getY(j)-o.y)*th,o.z+(at.getZ(j)-o.z)*th)}}
    geo.computeVertexNormals();return toPaint(geo,col);
  }
  headPieces.push(stroke([[0,-1.21,6.99],[0,-1.67,6.99],[0,-1.82,6.94]],.083,'lip',6));
  for(const s of [-1,1]){
    headPieces.push(stroke([[0,-1.81,6.94],[s*.49,-2.0,7.04],[s*1.23,-2.0,7.06]],.071,'lip',6));
    for(const [x,y] of [[2.10,-1.50],[2.58,-2.04],[3,-1.65]])headPieces.push(egg('tip',[s*x,y,6.97-(x-1.7)*.25],[.105,.093,.080],[0,0,0],null,8,5));
    for(const [i,yd] of [[0,.62],[1,-.28],[2,-1.10]])headPieces.push(stroke([[s*3.09,-1.6-i*.27,6.47],[s*5.67,-1.62-i*.39+yd*.44,6.81],[s*(8.6-i*.52),-1.8-i*.52+yd,6.27]],.056,'w',8));
  }mesh(head,headPieces,'cream-mask-and-muzzle');
  // Curved pinnae: ear back and shell share a closed stitched outline.
  const ears=[], eyes=[],shutPieces=[];
  function earGeo(s){
    
    const pts=[[0,5.95],[.40,6.03],[.68,5.69],[1.38,4.31],[2.43,1.91],[2.83,.18],[2.43,-.37],[1.07,-.58],[-.75,-.58],[-2.39,-.35],[-2.82,.12],[-2.40,1.54],[-1.50,3.63],[-.59,5.37]];
    // clockwise viewed from +Z; surface winds are corrected below.
    const layers=[[.014,-1.45,pal.crown],[.66,-1.13,pal.base],[.98,-.25,pal.base],[1,.29,pal.warm],[.88,.91,pal.milk],[.64,.86,pal.pink],[.28,.72,pal.pink],[.014,.62,pal.pink]];
    const ps=[],cs=[],ix=[];const n=pts.length;
    for(let k=0;k<layers.length;k++)for(let i=0;i<n;i++){
      const [f,zz,col]=layers[k], [xx,yy]=pts[i];
      const X=xx*f,Y=1.65+(yy-1.65)*f,Z=zz-.15*Y+.10*xx*xx;ps.push(X+s*.15*Y,Y,Z);cs.push(col.r,col.g,col.b);
      if(k){let a=k*n+i,b=k*n+(i+1)%n;ix.push(a,b-n,a-n,a,b,b-n);}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('color',new T.Float32BufferAttribute(cs,3));g.setIndex(ix);g.computeVertexNormals();return g;
  }
  for(const s of [-1,1]){
    let ear=group(head,'ear-'+s);ear.position.set(s*4.75,4.50,.0);ear.rotation.z=-s*.17;ear.rotation.y=s*.13;mesh(ear,[earGeo(s)],'listening-ear');ears.push(ear);
    let eye=group(head,'eye-'+s);eye.position.set(s*3.66,.88,5.70);eye.rotation.y=s*.42;eye.rotation.z=s*.072;
    let iris=(x,y,z)=>blend(pal.iris,pal.irisLight,clamp(-.5*y+.47));
    mesh(eye,[egg('eye',[0,.02,0],[1.61,1.58,.47],[0,0,0],null,16,12),
      egg(iris,[0,-.07,.24],[1.40,1.39,.39],[0,0,0],null,16,12),
      egg('pupil',[0,.015,.48],[1.11,1.25,.23],[0,0,0],null,16,12),
      egg('shine',[-.34,.49,.68],[.31,.28,.11],[0,0,0],null,12,8),
      egg('irisLight',[.48,-.63,.60],[.13,.10,.06],[0,0,0],null,10,7)],'soft-olive-eye',faceMat);eyes.push(eye);
    const curve=stroke([[-1.48,.02,.21],[-.88,.37,.46],[0,.46,.59],[.87,.32,.47],[1.48,.02,.20]],.13,'lip',14);
    eye.updateMatrix();curve.applyMatrix4(eye.matrix);shutPieces.push(curve);
  }
  const closedEyes=mesh(head,shutPieces,'relaxed-lids');closedEyes.visible=false;
  // Furred, single-silhouette legs with integral cream socks, flat paw contact.
  const legs=[];
  for(const front of [true,false])for(const s of [-1,1]){
    const leg=group(art,(front?'fore':'hind')+'paw-'+s);
    const toe=[[.0,.025,.04,1.02],[.16,1.32,1.68,1.0],[.47,1.84,2.41,1.09],[1.0,2.13,2.76,1.15],[1.72,2.20,2.80,1.12],[2.37,2.08,2.63,.93],[3.04,1.83,2.15,.56]];
    const rows=toe.concat(front?[[4.03,1.70,1.75,.04],[5.7,1.68,1.70,-.37],[8.7,1.72,1.94,-.63],[12.1,1.97,2.24,-.91],[14.6,2.26,2.53,-1.22],[17.0,2.21,2.60,-1.42],[18.8,1.49,2.13,-1.59],[20.0,.06,.06,-1.63]]:
      [[4.24,1.71,1.83,-.76],[6.05,1.76,1.88,-1.83],[7.9,1.87,1.96,-1.66],[9.8,2.46,2.60,-.33],[12.5,3.19,3.79,.73],[15.8,3.34,4.43,.73],[18.4,2.61,3.28,.39],[19.7,1.76,2.04,.33],[20.6,.07,.06,.12]]);
    const shaft=loft(rows,(x,y,z)=>blend(pal.milk,pal.base,sm(3.5,9.6,y+.45*z)));
    // Upper insertion blends into the chest rather than protruding as a cap.
    const lp=shaft.attributes.position;for(let j=0;j<lp.count;j++)lp.setX(j,lp.getX(j)-s*(front?1.2:1.05)*sm(10,19,lp.getY(j)));shaft.computeVertexNormals();
    mesh(leg,[shaft],'sock-paw');legs.push({leg,s,front});
  }
  // A tapered continuous tube, not a chain of intersecting spheres. Rebuild
  // only its 189 surface points using analytical tangents; no GPU reallocation.
  const N=26,R=9,tailGeo=new T.BufferGeometry(), tp=new Float32Array((N+1)*R*3),tn=new Float32Array(tp.length),tc=new Float32Array(tp.length),tu=new Float32Array((N+1)*R*2),ti=[],cos=[],sin=[];
  for(let j=0;j<R;j++){const a=2*Math.PI*j/R;cos.push(Math.cos(a));sin.push(Math.sin(a))}
  for(let i=0;i<=N;i++){let u=i/N,band=sm(.12,.35,u)*(.5+.5*Math.cos(2*Math.PI*(4.4*u+.06)));let c=blend(pal.base,pal.stripe,.62*Math.pow(band,3));c.lerp(pal.tip,sm(.87,1,u));for(let j=0;j<R;j++){c.toArray(tc,(i*R+j)*3);tu[(i*R+j)*2]=j/R;tu[(i*R+j)*2+1]=3*u;if(i){const a=i*R+j,b=i*R+(j+1)%R;ti.push(a-R,b-R,a,b-R,b,a)}}}
  tailGeo.setAttribute('position',new T.BufferAttribute(tp,3).setUsage(T.DynamicDrawUsage));tailGeo.setAttribute('normal',new T.BufferAttribute(tn,3).setUsage(T.DynamicDrawUsage));tailGeo.setAttribute('color',new T.BufferAttribute(tc,3));tailGeo.setAttribute('uv',new T.BufferAttribute(tu,2));tailGeo.setIndex(ti);
  const tail=new T.Mesh(tailGeo,paintMat);tail.castShadow=tail.receiveShadow=true;tail.name='ringtail';tail.frustumCulled=false;art.add(tail);gs.push(tailGeo);
  const V=T.Vector3, bez=new T.CubicBezierCurve3(new V(),new V(),new V(),new V()), p=new V(),t=new V(),a=new V(),b=new V(),side=new V(1,0,0), other=new V(0,1,0);
  const sitPts=[[0,9.8,-11.6],[-4.2,3.3,-24],[-12.4,1.5,-13],[-10.5,2.2,.6]],napPts=[[0,7,-10.7],[-7.9,1.7,-21],[-15.2,1.85,1.2],[-6.3,2.6,8.1]],kind=['v0','v1','v2','v3'];
  let sit=0,nap=0,walk=0,strokeLeft=0,phase=0,clock=0,disposed=false,selected='idle',tailTick=1;
  function update(dt=1/60,time,state={}){
    if(disposed)return;dt=Number.isFinite(dt)?clamp(dt,0,.12):0;clock+=dt;const tm=Number.isFinite(time)?time:clock;
    if(typeof state==='string')state={mode:state};state=state||{}; const m=state.mode || selected;
    const k=1-Math.exp(-dt*4.7);sit+=((m==='sit'?1:0)-sit)*k;nap+=((m==='sleep'?1:0)-nap)*k;
    const speed=Number.isFinite(state.gait)?clamp(state.gait):.67;walk+=((m==='walk'?speed:0)-walk)*k;
    strokeLeft=Math.max(0,strokeLeft-dt);let fond=sm(0,.36,strokeLeft)*sm(2.45,2.16,strokeLeft);
    phase+=(4.7+5.7*walk)*dt;const breath=Math.sin(tm*2.4)*.15*(1+.32*nap);
    const bodyY=16.1-4.95*sit-8.18*nap;body.position.set(0,bodyY+breath+.22*walk*Math.sin(phase*2),-.22-1.1*sit);
    body.rotation.x=-.34*sit+.06*nap;body.rotation.z=.016*walk*Math.sin(phase);
    body.scale.set(1+nap*.105,(1-.08*nap)*(1+breath*.008),1-.073*sit-.09*nap);
    head.position.set(-3.4*nap+.54*fond,23.60+1.37*sit-12.72*nap+breath+.24*walk*Math.cos(phase*2),12.65-3.40*sit-2.52*nap);
    head.rotation.y=.15*Math.sin(tm*.68)*(.70-.64*nap)+.05*Math.sin(tm*1.17)-1.18*nap+.19*fond;
    head.rotation.x=-.036+.042*Math.sin(tm*.77)+.26*nap-.145*fond-.041*walk*Math.cos(phase);
    head.rotation.z=.033*Math.sin(tm*.84)+.18*nap-.11*fond;
    const blink=t=>{const v=(t%6.47+6.47)%6.47;return Math.exp(-Math.pow((v-.91)/.079,2))+.89*Math.exp(-Math.pow((v-4.20)/.073,2))};
    const shut=clamp(Math.max(blink(tm),nap*.975,fond*.94));eyes.forEach(e=>{e.visible=shut<.83;e.scale.y=Math.max(.065,1-.96*shut)});closedEyes.visible=shut>=.83;
    for(let i=0;i<2;i++){const s=i?1:-1;const q=(tm+i*2.03)%7.17, twitch=Math.exp(-Math.pow((q-3.8)/.24,2))*Math.sin((q-3.8)*18);
      ears[i].rotation.z=-s*(.17+.15*nap+.07*fond+twitch*.11);ears[i].rotation.y=s*(.13+.12*nap+.055*Math.sin(tm*.67+i*1.3));}
    for(const {leg,s,front} of legs){
      const angle=phase+(s>0?0:Math.PI)+(front?0:Math.PI*.82),lift=walk*2.55*Math.pow(Math.max(0,Math.sin(angle)),1.4);
      leg.position.set(s*((front?3.44:3.75)+(!front?1.45*sit+1.04*nap:0)),lift, (front?8.9:-9.1)+(front?-.90:5.00)*sit+(front?-1.56:4.70)*nap+walk*(front?2.6:2.8)*Math.cos(angle));
      leg.scale.set(1+.07*nap,1-(front?.15:.59)*sit-(front?.56:.61)*nap-.031*lift,1);
      leg.rotation.y=s*((front?.052:.085)+(front?0:.13)*sit);leg.rotation.x=0;
    }
    // ~25 Hz furred-tail silhouette, breathing/face/feet run each update.
    tailTick+=dt;if(tailTick>.039||dt===0){tailTick=0;const ss=sit,nn=nap;
      const swing=Math.sin(tm*1.56)*1.5, wag=Math.sin(tm*2.04+.8)*2.4;
      const stand=[[0,16.4,-13.6],[-1.3,14.7,-24.6],[swing,23.9+4.4*fond,-30.4],[4.45+wag,27+7*fond,-30.7+1.3*Math.sin(tm*1.4)]];
      for(let i=0;i<4;i++) {const v=bez[kind[i]],idle=stand[i],st=sitPts[i],sl=napPts[i];v.set(idle[0]*(1-ss-nn)+st[0]*ss+sl[0]*nn,idle[1]*(1-ss-nn)+st[1]*ss+sl[1]*nn,idle[2]*(1-ss-nn)+st[2]*ss+sl[2]*nn);}
      for(let i=0;i<=N;i++){const u=i/N;bez.getPoint(u,p);
        t.copy(bez.v1).sub(bez.v0).multiplyScalar(3*(1-u)*(1-u));a.copy(bez.v2).sub(bez.v1).multiplyScalar(6*(1-u)*u);t.add(a);a.copy(bez.v3).sub(bez.v2).multiplyScalar(3*u*u);t.add(a).normalize();
        a.crossVectors(t,Math.abs(t.x)>.88?other:side).normalize();b.crossVectors(t,a).normalize();const rad=(2.18-.81*u)*Math.sqrt(Math.max(.0002,1-sm(.9,1,u)*sm(.9,1,u)));
        for(let j=0;j<R;j++){let h=(i*R+j)*3;const x=a.x*cos[j]+b.x*sin[j],y=a.y*cos[j]+b.y*sin[j],z=a.z*cos[j]+b.z*sin[j];tn[h]=x;tn[h+1]=y;tn[h+2]=z;tp[h]=p.x+rad*x;tp[h+1]=p.y+rad*y;tp[h+2]=p.z+rad*z;}
      }tailGeo.attributes.position.needsUpdate=tailGeo.attributes.normal.needsUpdate=true;
    }
  }
  scene?.add(root);update(0,0);
  return { root, update, pet(){if(!disposed)strokeLeft=2.45;},
    setMode(mode){if(['idle','sit','sleep','walk'].includes(mode))selected=mode;},
    bounds: {radius:.36,height:.37, floorY:0, forward:'+Z',
      // Settled modes, conservative centimetre rounding incl. stroking animation.
      // While changing pose, rotating, or walking, use the larger shared bounds.
      modes:{idle:{radius:.35,height:.36},walk:{radius:.35,height:.36},sit:{radius:.21,height:.37},sleep:{radius:.23,height:.23}}},
    dispose(){if(disposed)return;disposed=true;root.removeFromParent();for(const g of gs)g.dispose();for(const m of ms)m.dispose();napMap.dispose();root.clear();}
  };
}
