// A small off-axis planar mirror. The target covers only the arched aperture,
// not a full extra frame; camera units and light are those of the actual room.
import * as T from 'three';
const HW=.205, LO=-.87, HI=.825, CY=(HI+LO)/2, HH=(HI-LO)/2;
const v=()=>new T.Vector3();
function arch() {
  const s=new T.Shape();s.moveTo(-HW,LO);s.lineTo(HW,LO);s.lineTo(HW,.62);
  s.absarc(0,.62,HW,0,Math.PI,false);s.lineTo(-HW,LO);return s;
}
export function createWardrobeMirror(parent,renderer) {
  const mobile=matchMedia('(max-width:760px)').matches;
  const target=new T.WebGLRenderTarget(mobile?72:112,mobile?240:384,{
    type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
    minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true,stencilBuffer:false
  });
  target.texture.colorSpace=T.LinearSRGBColorSpace;target.texture.generateMipmaps=false;
  const root=new T.Group();root.name='wardrobe/raised-arched-mirror';root.position.set(.365,1.65,.574);
  parent.add(root);
  // The production dollhouse is roofless for orbit inspection. Reflected upward
  // rays should hit the actual interior ceiling, not the always-visible studio
  // background. This non-shadow-casting lining exists only during the mirror pass.
  const ceiling=new T.Mesh(new T.PlaneGeometry(9.64,7.24),
    new T.MeshStandardMaterial({color:0xd7d2c5,roughness:.97,metalness:0}));
  ceiling.name='wardrobe/reflection-only-ceiling';ceiling.position.set(-.20,3.555,0);
  ceiling.rotation.x=Math.PI/2;ceiling.receiveShadow=true;ceiling.visible=false;
  // Attach on first draw, after batchStatic, so batching cannot expose the lining.

  const bezelGeo=new T.ExtrudeGeometry(arch(),{depth:.015,bevelEnabled:true,bevelSize:.005,bevelThickness:.004,bevelSegments:2,curveSegments:24});
  const bezel=new T.Mesh(bezelGeo,new T.MeshStandardMaterial({color:0x777e79,metalness:.65,roughness:.36}));
  bezel.scale.set(1.042,1.011,1);bezel.receiveShadow=true;root.add(bezel);
  const geo=new T.ShapeGeometry(arch(),24),pos=geo.attributes.position,uv=geo.attributes.uv;
  for(let i=0;i<pos.count;i++)uv.setXY(i,.5-pos.getX(i)/(2*HW),(pos.getY(i)-LO)/(2*HH));
  const material=new T.ShaderMaterial({uniforms:{frame:{value:target.texture},px:{value:new T.Vector2(1/target.width,1/target.height)}},
    vertexShader:'varying vec2 glassUv; void main(){glassUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:`uniform sampler2D frame;uniform vec2 px;varying vec2 glassUv;
    void main(){vec3 c=texture2D(frame,glassUv).rgb*.60;
      c+=(texture2D(frame,glassUv+vec2(px.x,0.)*.8).rgb+texture2D(frame,glassUv-vec2(px.x,0.)*.8).rgb+
          texture2D(frame,glassUv+vec2(0.,px.y)*.8).rgb+texture2D(frame,glassUv-vec2(0.,px.y)*.8).rgb)*.10;
      gl_FragColor=vec4(c*vec3(.81,.85,.83),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  const face=new T.Mesh(geo,material);face.position.z=.021;root.add(face);
  const center=v(),normal=v(),right=v(),up=v(),dir=v(),eye=v(),offset=v(),look=v(),lastEye=v(),lastRay=v(),worldScale=v();
  const persp=new T.PerspectiveCamera(),ortho=new T.OrthographicCamera(),m=new T.Matrix4(),frustum=new T.Frustum();
  let lastAt=-Infinity,lastView='',lastState='',inPass=false,missedFrames=8;
  function update(scene,source,state,prepare,restore,{low=false,force=false}={}) {
    if(inPass||!root.visible)return false;
    missedFrames++;
    if(!ceiling.parent)scene.add(ceiling);
    source.updateWorldMatrix(true,false);face.updateWorldMatrix(true,false);
    m.multiplyMatrices(source.projectionMatrix,source.matrixWorldInverse);frustum.setFromProjectionMatrix(m);
    if(!frustum.intersectsObject(face))return false;
    center.set(0,CY,0).applyMatrix4(face.matrixWorld);
    normal.set(0,0,1).transformDirection(face.matrixWorld);
    right.set(-1,0,0).transformDirection(face.matrixWorld);up.set(0,1,0).transformDirection(face.matrixWorld);
    worldScale.setFromMatrixScale(face.matrixWorld);const w=HW*worldScale.x,h=HH*worldScale.y;
    source.getWorldPosition(eye);source.getWorldDirection(dir);dir.reflect(normal);
    const dist=offset.subVectors(eye,center).dot(normal),dn=dir.dot(normal);
    if(dist<.012||(!source.isPerspectiveCamera&&dn<.014))return false;
    const view=source.isPerspectiveCamera?'perspective':'parallel',now=performance.now();
    const moved=lastView!==view||(source.isPerspectiveCamera?lastEye.distanceToSquared(eye)>.000006:lastRay.distanceToSquared(dir)>.000003);
    const stateChanged=lastState!==state;
    // The first six keys describe a user action. Continuous light interpolation
    // uses the normal update budget; an explicit day/night or lamp change does not wait.
    const hardChange=stateChanged&&(!lastState||lastState.split('|',6).join('|')!==state.split('|',6).join('|'));
    const interval=(mobile||low)?155:85;
    const idleMs=(mobile||low)?1200:720, minimumFrames=moved||stateChanged?2:10;
    if(!force&&!hardChange&&lastView===view&&(now-lastAt<(moved||stateChanged?interval:idleMs)||missedFrames<minimumFrames))return false;
    const c=source.isPerspectiveCamera?persp:ortho;
    c.up.copy(up);
    if(source.isPerspectiveCamera){
      // The reflected eye looks along the mirror normal through an off-axis
      // aperture. The near clipping plane coincides with the physical glass.
      c.position.copy(eye).addScaledVector(normal,-2*dist);
      const d=offset.subVectors(center,c.position),cx=d.dot(right),cy=d.dot(up);
      const near=dist+.0005,k=near/dist,far=dist+55;c.near=near;c.far=far;
      c.projectionMatrix.makePerspective((cx-w)*k,(cx+w)*k,(cy+h)*k,(cy-h)*k,near,far);
    }else{
      // A dollhouse view has parallel incident rays, not an artificial eye at
      // the orbit camera. Shear an orthographic frustum along those rays.
      const bias=.04;c.position.copy(center).addScaledVector(dir,-bias/dn);
      c.left=-w;c.right=w;c.top=h;c.bottom=-h;c.near=bias+.0005;c.far=55;c.updateProjectionMatrix();
      const a=c.projectionMatrix.elements;a[8]=a[0]*dir.dot(right)/dn;a[9]=a[5]*dir.dot(up)/dn;
    }
    c.lookAt(look.copy(c.position).add(normal));c.updateMatrixWorld(true);
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const prev=renderer.getRenderTarget(),faceIndex=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel();
    const sm=renderer.shadowMap,oldAuto=sm.autoUpdate,oldNeed=sm.needsUpdate,oldXr=renderer.xr.enabled;
    const vis=root.visible;
    inPass=true;
    try{
      root.visible=false;ceiling.visible=true;prepare();renderer.xr.enabled=false;sm.autoUpdate=false;sm.needsUpdate=false;
      renderer.setRenderTarget(target);renderer.render(scene,c);
      lastEye.copy(eye);lastRay.copy(dir);lastView=view;lastState=state;lastAt=now;missedFrames=0;
    }finally{
      renderer.setRenderTarget(prev,faceIndex,mip);sm.autoUpdate=oldAuto;sm.needsUpdate=oldNeed;renderer.xr.enabled=oldXr;
      ceiling.visible=false;root.visible=vis;restore();inPass=false;
    }
    return true;
  }
  return {root,face,update,dispose(){ceiling.removeFromParent();ceiling.geometry.dispose();ceiling.material.dispose();root.removeFromParent();geo.dispose();bezelGeo.dispose();bezel.material.dispose();material.dispose();target.dispose();}};
}
