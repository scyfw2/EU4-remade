'use strict';
// A pair of trestles marks the approaches. Keep the rails level, but cut
// each foot to meet the street, field or quay directly beneath it.
window.GloryUpgradeSigns=function(T,{root,kind,special,field,fresh,fronts,ground,level,approaches}){
  const pi=Math.PI,clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>(x=clamp(x),x*x*(3-2*x));
  const props=[],ink=new T.Color();
  const red=0xc53e27,white=0xfde4ae,oak=0x775139,honey=0xb5814b,iron=0x322e29;
  // The stone apron has a feathered, irregular edge. Cast only where the
  // ground could be either the apron or the landscape underneath.
  function support(x,z,floor){
    if(kind==='port')return floor;
    const earth=ground?.(x,z)??(field ? .065 : 0);
    if(field)return earth;
    if(floor!=null)return Math.max(floor,earth);
    const probe=new T.Raycaster(new T.Vector3(x,.69,z),new T.Vector3(0,-1,0));
    return Math.max(earth,probe.intersectObjects(fresh.children)[0]?.point.y??earth);
  }
  function place(x,z,yaw,floor){
    const badge=props.length===0,c=Math.cos(yaw),s=Math.sin(yaw);
    const xyz=[],colors=[];
    function face(paint,a,b,d,e){
      ink.setHex(paint);
      for(const p of e?[a,b,d,a,d,e]:[a,b,d]){
        xyz.push(...p);colors.push(ink.r,ink.g,ink.b);
      }
    }
    // A plank, optionally splayed at the bottom to make a folding stand.
    function timber(paint,u,y,v,w,h,d,spread=0){
      const rim=(j,k)=>[u+j*w/2,y,v+spread+k*d/2];
      const bot=[rim(-1,1),rim(1,1),rim(1,-1),rim(-1,-1)];
      const top=bot.map(([X,Y,Z])=>[X,Y+h,Z-spread]);
      for(let i=0;i<4;i++){
        const n=(i+1)%4;
        face(paint,bot[i],bot[n],top[n],top[i]);
      }
      face(paint,...top);face(paint,...bot.reverse());
    }
    const feet=[];
    for(const side of [-1,1])for(const f of [-1,1]){
      const u=side*1.57,v=f*.49;
      const h=support(x+c*u+s*v,z-s*u+c*v,floor);
      feet.push({u,f,h});
    }
    const base=Math.max(...feet.map(p=>p.h));
    for(const {u,f,h} of feet){
      const low=h-base-.08;
      timber(oak,u,low,-f*.13,.19,1.58-low,.165,f*.62);
      timber(iron,u,1.2,f*.206,.115,.115,.06);
    }
    timber(honey,0,.56,0,3.29,.16,.13);
    timber(oak,0,.77,0,4.57,.83,.27);
    for(const side of [-1,1]){
      const point=(u,h,d=.15)=>[u,h,d*side];
      face(white,point(-2.23,.83),point(2.23,.83),point(2.23,1.54),point(-2.23,1.54));
      for(let i=-2;i<=2;i++){
        const a=i*.9,pt=(dx,h)=>point(a+dx,h,.165);
        face(red,pt(-.41,.83),pt(.01,.83),pt(.41,1.54),pt(-.01,1.54));
      }
      for(const u of [-1.57,1.57])timber(iron,u,1.13,.18*side,.12,.12,.08);
    }
    if(badge){
      for(const u of [-1.57,1.57]){
        timber(oak,u,1.39,0,.17,2.63,.19);
        timber(honey,u,3.98,0,.25,.1,.24);
      }
      timber(honey,0,3.69,0,3.74,.21,.24);
      for(const u of [-.74,.74])timber(iron,u,3.42,0,.068,.32,.081);
      timber(oak,0,1.74,0,2.43,1.76,.21);
      for(const f of [-1,1]){
        const p=(u,y,d=.16)=>[u,2.62+y,f*d];
        face(white,p(-1.1,-.78,.12),p(1.1,-.78,.12),p(1.1,.78,.12),p(-1.1,.78,.12));
        // Painted crossed hammer and pick, readable from either approach.
        for(const side of [-1,1]){
          const h=(u,y)=>p(side*u,y);
          face(iron,h(-.67,-.51),h(-.53,-.63),h(.66,.46),h(.5,.58));
        }
        face(iron,p(-.99,.27),p(-.83,.11),p(-.24,.55),p(-.41,.72));
        face(iron,p(.29,.71),p(.33,.52),p(.74,.32),p(.8,.47));
        face(iron,p(.74,.32),p(1,.09),p(.8,.47));
      }
    }else{
      timber(oak,-1.57,1.45,0,.125,2.39,.13);
      for(const y of [2.65,3.56])timber(white,-1.57,y,0,.16,.09,.16);
    }
    // Only the loose cloth moves. Its hoist stays tied to the wooden post.
    const tail=xyz.length/3;
    if(!badge){
      const p=(u,h)=>[u-1.51,h-.14*u,0];
      for(let i=0;i<4;i++){
        const a=i*.32,b=a+.32;
        face(red,p(a,2.69),p(b,2.69),p(b,3.57),p(a,3.57));
      }
      face(red,p(1.28,2.69),p(1.95,2.69),p(1.28,3.13));
      face(red,p(1.28,3.13),p(1.95,3.57),p(1.28,3.57));
    }
    const g=new T.BufferGeometry(),pos=new T.Float32BufferAttribute(xyz,3);
    g.setAttribute('position',pos);
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.computeVertexNormals();
    const mesh=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    mesh.name=badge?'Work notice':'Warning pennant';
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.position.set(x,base,z);mesh.rotation.set(0,yaw,0,'YXZ');root.add(mesh);
    props.push(t=>{
      const delay=badge?0:.022;
      const k=ease((t-delay)/.083)*ease((1-t-delay)/.087);
      mesh.visible=k>0;
      if(!mesh.visible)return;
      mesh.scale.setScalar(k);
      mesh.rotation.x=(k-1)*.85;
      if(badge)return;
      for(let i=tail;i<pos.count;i++){
        const u=pos.getX(i)+1.51;
        pos.setZ(i,.138*u*Math.sin(t*29-u*3.94));
      }
      pos.needsUpdate=true;
    });
  }

  if(approaches){
    for(const point of approaches)place(...point);
  }else if(kind==='port'){
    // Capstones between the mooring bollards, clear of the cargo lane.
    for(const x of [-9.315,9.315])place(x,-9.14,0,5.7);
  }else if(kind==='farmland'){
    place(...field.plot(.05,.64),.16);
    place(...field.plot(.88,-.045),.58);
  }else if(kind==='stable'){
    place(-3.61,6.82,.04,.2);place(4.73,7.1,-.32,.21);
  }else if(kind==='industry'){
    place(-4.9,13.92,.11);place(4.83,14.54,-.29);
  }else if(special){
    for(const x of [-5,5]){
      let edge=fronts[0].z+3;
      for(const m of fresh.children){
        const p=m.geometry.attributes.position;
        for(let j=0;j<p.count;j++){
          if(Math.abs(p.getX(j)-x)<3&&p.getY(j)>.55)edge=Math.max(edge,p.getZ(j)+1.35);
        }
      }
      place(x,edge,x<0?-.14:.14);
    }
  }else{
    const {bearing,scale}=fresh.userData.site.court;
    const a=fronts[0].yaw-bearing-.4,c=Math.cos(bearing),s=Math.sin(bearing);
    const street=(x,z,b)=>place(scale*(c*x+s*z),scale*(c*z-s*x),bearing+b,.475*scale);
    const east=Math.sin(a)>0?1:-1,south=Math.cos(a)>0?1:-1;
    street(0,(level===2?13.6:17.6)*south,(south<0?pi:0)+Math.sin(a)*south*.48);
    if(level===4)place(c*26.6*east,-s*26.6*east,bearing+east*1.32);
    else street(20.46*east,-.37*east,east*1.27);
  }
  return t=>{for(const sample of props)sample(t);};
};
