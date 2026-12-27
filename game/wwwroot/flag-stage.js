'use strict';
// Isolated, seekable viewer. Only the presentation clock and lighting are
// local: the roof socket, guard, silk and flight use the real combat renderer.
window.GloryFlagStage=function(T,canvas){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,400);
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  scene.background=new T.Color(0xece8df);
  const sun=new T.DirectionalLight(0xffedd1,2.66);
  sun.position.set(-68,100,52);sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.normalBias=.038;sun.shadow.bias=-.00016;
  Object.assign(sun.shadow.camera,{left:-44,right:44,top:44,bottom:-44,near:3,far:260});
  sun.shadow.camera.updateProjectionMatrix();
  const fill=new T.DirectionalLight(0xe6edff,.47);
  fill.position.set(60,27,-53);
  scene.add(sun,fill,new T.HemisphereLight(0xddeaff,0xf5dac4,1.42));

  // The game's coast test treats elevations below 2.8 as water. Raise the
  // whole specimen, including its dry landing surface, by the same amount.
  const ground=4,routeHeight=()=>ground;
  function course(top,thickness,radius,tint,earth=false){
    const geo=new T.CylinderGeometry(radius,radius+.085,thickness,160);
    const mat=new T.MeshLambertMaterial({color:tint});
    const m=new T.Mesh(geo,earth?GloryAtlas.finish(T,mat,'earth'):mat);
    m.position.y=ground+top-thickness/2;
    m.castShadow=m.receiveShadow=true;scene.add(m);
  }
  course(0,.49,38.3,0xabaa8a,true);
  course(-.49,.17,38.45,0xe0bd76);
  course(-.66,1.61,38.36,0x624937);
  course(-2.27,.24,38.48,0xb08a56);
  const floor=new T.Mesh(new T.PlaneGeometry(450,450),new T.ShadowMaterial({opacity:.145}));
  floor.rotation.x=-Math.PI/2;floor.position.y=ground-2.52;floor.receiveShadow=true;
  scene.add(floor);
  // A broad, diffuse contact shadow softens the edge of the brass base.
  const pad=document.createElement('canvas');pad.width=pad.height=192;
  const ctx=pad.getContext('2d'),shade=ctx.createRadialGradient(96,96,64,96,96,96);
  shade.addColorStop(0,'rgba(61,43,28,.26)');shade.addColorStop(.46,'rgba(61,43,28,.16)');
  shade.addColorStop(1,'rgba(61,43,28,0)');ctx.fillStyle=shade;ctx.fillRect(0,0,192,192);
  const halo=new T.Mesh(new T.PlaneGeometry(97,97),
    new T.MeshBasicMaterial({map:new T.CanvasTexture(pad),transparent:true,depthWrite:false}));
  halo.rotation.x=-Math.PI/2;halo.position.set(1,ground-2.51,-.6);
  scene.add(halo);
  const plots=new Map(),flags=GloryCityFlags(T,scene,plots,new Map(),routeHeight,new Map(),new Map());
  const rect={left:-64,top:-64,width:128,height:128};
  const orbit=window.Glory3D??(window.Glory3D={yaw:0,pitch:43});
  const canOrbit=!Object.getOwnPropertyDescriptor(orbit,'yaw')?.get;
  const focus=new T.Vector3(),target=new T.Vector3();
  let current,from,to,w=0,h=0,ratio=0;

  // Architecture emits non-indexed batches in paint order. Flatten them
  // into the same local triangle and colour arrays as the terrain pass.
  function bake(item){
    const count=item.children.reduce((n,m)=>n+m.geometry.attributes.position.count,0);
    const geo=new T.BufferGeometry(),xyz=new Float32Array(count*3),rgb=new Float32Array(count*3);
    item.updateMatrix();
    let offset=0;
    for(const part of item.children){
      const g=part.geometry,mat=part.material,base=mat.color;
      const {position,color}=g.attributes;
      position.applyMatrix4(item.matrix);xyz.set(position.array,offset);
      for(let i=0;i<position.count;i++){
        rgb[offset++]=base.r*(color?color.getX(i):1);
        rgb[offset++]=base.g*(color?color.getY(i):1);
        rgb[offset++]=base.b*(color?color.getZ(i):1);
      }
      g.dispose();mat.dispose();
    }
    GloryAtlas.shelter(xyz,rgb,0,offset,item.position);
    geo.setAttribute('position',new T.BufferAttribute(xyz,3));
    geo.setAttribute('color',new T.BufferAttribute(rgb,3));geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,GloryAtlas.finish(T,new T.MeshLambertMaterial({
      vertexColors:true,side:T.DoubleSide}),'stone'));
    GloryArchitecture.blendSite(T,mesh,item.children,{kind:'plinth',tint:new T.Color(0xabaa8a),rect:new T.Vector4()});
    mesh.position.y=ground+.25;mesh.castShadow=mesh.receiveShadow=true;
    return mesh;
  }
  function free(root){
    root.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose();}});
  }
  function unload(){
    flags.reset();
    for(const plot of plots.values()){plot.mesh.removeFromParent();free(plot.mesh);}
    plots.clear();current=null;
  }
  function load(city,fromFaction,toFaction){
    from=fromFaction;to=toFaction;
    if(current===city&&city.kind!=='port'){flags.reset();return;}
    unload();
    const {special,cell,kind='city'}=city;
    if(kind==='port'){
      const angle=1.24,d=12+2*(Math.min(5,city.level||1)-1);
      const berth={x:d*Math.sin(angle),y:d*Math.cos(angle)};
      const plot=GloryPortFlags(T,scene,new Map()).install({x:0,y:0,angle,berth});
      const sea=new T.Mesh(new T.CircleGeometry(38.3,128),new T.MeshLambertMaterial({color:0x357489}));
      sea.rotation.x=-Math.PI/2;sea.receiveShadow=true;
      const quay=GloryHarbor.build(T,city.level,city.seed);
      const ship=GloryNavy.build(T,city.profile||'frigate',toFaction.id,false,true);
      ship.position.set(berth.x,.09,berth.y);ship.scale.setScalar(Math.min(.81,34/ship.userData.waterline.length));
      ship.rotation.y=quay.rotation.y=angle;
      plot.mesh.position.y=ground+.06;plot.mesh.add(sea,quay,ship);
      plot.ship=ship;plots.set(cell,plot);
      focus.set(plot.mast.x,plot.mesh.position.y+plot.mast.y+3,plot.mast.z);
      renderer.shadowMap.needsUpdate=true;
      current=city;return;
    }
    const plan=GloryChannelTowns.display(city);
    const item=GloryArchitecture.build(T,kind,city.level,city.seed,city.name,special,null,0,city.region,null,plan);
    item.rotation.y=city.angle;item.scale.setScalar(plan?plan.waterTown.scale:special?1.04:kind==='city'?.94:1);
    const mesh=bake(item),origin=mesh.position.clone();
    const mast=GloryRoofPost.mast(item,special,mesh,kind);
    if(!mast){free(mesh);throw Error('缺少旗台 · '+city.label);}
    const watch=GloryFlagDetail.build(T,mast,GloryRoofPost.frame(T,mast));
    mesh.add(watch.root);scene.add(mesh);
    const details=item.userData.site?.region&&GloryMarket(T,item,mesh);
    plots.set(cell,{mesh,origin,mast,watch,details,streets:special?special.slice(8,-4):kind});
    focus.set(mast.x+(mast.lean?-3:Math.sign(mast.x)*1.75),
      origin.y+mast.y+3.8,mast.z);
    renderer.shadowMap.needsUpdate=true;
    current=city;
  }
  function render(p,seconds,yawDegrees=0,pitchDegrees=43,zoom=1){
    if(!current)return;
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height)return;
    const dpr=Math.min(window.devicePixelRatio||1,2,Math.sqrt(4000000/(width*height)));
    if(w!==width||h!==height||ratio!==dpr){
      w=width;h=height;ratio=dpr;
      renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);
    }
    const yaw=yawDegrees*Math.PI/180,tilt=pitchDegrees*Math.PI/180;
    if(canOrbit){orbit.yaw=yawDegrees;orbit.pitch=pitchDegrees;}
    flags.preview(current.cell,to,from,Math.max(0,Math.min(1,p)));
    flags.animate(rect,seconds*1000,true);
    plots.get(current.cell).details?.(seconds,true);
    const aspect=w/h,span=Math.max(86/aspect,Math.max(66,85*Math.cos(tilt)+8*Math.sin(tilt)))/Math.max(.1,zoom);
    camera.left=-span*aspect/2;camera.right=-camera.left;
    camera.top=span/2;camera.bottom=-camera.top;
    const k=Math.min(1,Math.max(0,(zoom-1)/1.5));
    target.set(0,ground+3.25,0).lerp(focus,k*k*(3-2*k));
    const sn=Math.sin(yaw),cs=Math.cos(yaw),sin=Math.sin(tilt),cos=Math.cos(tilt);
    camera.position.set(158*sn*sin,158*cos,158*cs*sin).add(target);
    camera.up.set(-sn*cos,sin,-cs*cos);
    camera.lookAt(target);camera.updateProjectionMatrix();
    renderer.render(scene,camera);
  }
  function dispose(){
    unload();flags.clear();free(scene);halo.material.map.dispose();
    sun.shadow.dispose();scene.clear();renderer.dispose();
  }
  return {load,render,dispose};
};
