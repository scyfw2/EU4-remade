'use strict';
// The bridge axis points across the river. Local y=0 is the paved quay.
// Keep one paint batch for the bridge and its little row of riverside houses.
window.GloryQuayBridge=function(T,bank,boats){
  const {width,level,region,seed,houses=0,side=1,inner}=bank;
  const half=width/2,span=half+1,high=level>=4;
  const west=region==='maghreb',east=west||region==='ottoman';
  const stone=east?0xc3a177:0xaba08c,trim=east?0xf2d7a6:0xe1d5bd;
  const wet=east?0x80694e:0x706859,shadow=0x504a42,iron=0x373637;
  const positions=[],colors=[],tint=new T.Color();
  function face(paint,a,b,c,d){
    positions.push(...a,...b,...c);
    if(d)positions.push(...a,...c,...d);
    tint.setHex(paint);
    for(let i=0;i<(d?6:3);i++)colors.push(tint.r,tint.g,tint.b);
  }
  function opening(paint,x,y,z,s,w,h,flank=false){
    const corner=(u,v)=>flank?[x+s*u,y+v,z]:[x,y+v,z-s*u];
    face(paint,corner(-w/2,0),corner(w/2,0),corner(w/2,h),corner(-w/2,h));
  }
  function block(paint,x,y,z,w,h,d){
    const left=x-w*.5,right=x+w*.5,near=z+d*.5,far=z-d*.5;
    const row=t=>[[left,t,near],[right,t,near],[right,t,far],[left,t,far]];
    const b=row(y),a=row(y+h);
    for(let j=0;j<4;j++)face(paint,b[j],b[(j+1)%4],a[(j+1)%4],a[j]);
    face(paint,...a);
  }

  // A flattened barrel vault. The hollow intrados and projecting keystone
  // remain visible from both directions when rotating the board.
  const radius=half-.53,segments=13;
  const spring=-Math.min(4,radius+.32),foot=-5.75;
  const crown=x=>.04+.21*(1-x*x/(span*span));
  function arch(i){
    const a=Math.PI*(i/segments-.5),s=Math.sin(a),c=Math.cos(a);
    return {x:radius*s,y:spring-(spring+.35)*c,u:(radius+.39)*s,v:spring-(spring-.05)*c};
  }
  for(let i=0;i<segments;i++){
    const a=arch(i),b=arch(i+1),key=i===6;
    face(shadow,[a.x,a.y,-1.98],[b.x,b.y,-1.98],[b.x,b.y,1.98],[a.x,a.y,1.98]);
    for(const s of [-1,1]){
      const z=s*1.96,j=s*(key?2.1:1.99);
      const quad=(color,l,r,u,v)=>s>0?face(color,l,r,u,v):face(color,r,l,v,u);
      quad(i%2?stone:trim,[a.x,a.y,j],[b.x,b.y,j],[b.u,b.v,j],[a.u,a.v,j]);
      quad(wet,[a.u,a.v,z],[b.u,b.v,z],[b.u,crown(b.u),z],[a.u,crown(a.u),z]);
    }
  }
  for(const s of [-1,1]){
    block(wet,s*(half-.26),foot,0,.54,spring-foot+.02,4.02);
    block(stone,s*(half+.43),foot,0,1.14,.03-foot,3.96);
    block(trim,s*(half-.26),spring-.08,0,.67,.17,4.19);
    block(shadow,s*(half-.28),foot,0,.68,.67,4.36);
    for(const z of [-1.9,1.9]){
      block(stone,s*half,foot,z,.75,.72-foot,.65);
      block(trim,s*half,.72,z,.85,.17,.78);
      if(high){
        block(iron,s*half,.89,z,.15,.88,.15);
        block(0xe7b458,s*half,1.77,z,.3,.38,.3);
        block(iron,s*half,2.15,z,.39,.12,.39);
      }
    }
  }
  // Flush landings, slightly arched deck, limestone coping and worn pavers.
  const bays=Math.ceil(2*span);
  for(let i=0;i<bays;i++){
    const a=span*(2*i/bays-1),b=span*(2*(i+1)/bays-1);
    const p=(x,z,y=0)=>[x,crown(x)+y,z];
    const strip=(color,l,r,dy)=>face(color,p(a,r,dy),p(b,r,dy),p(b,l,dy),p(a,l,dy));
    strip(i%3===0?0xc5b69f:0xbdae97,-1.8,1.8,0);
    for(const s of [-1,1]){
      const l=s*1.86-.14,r=l+.28;
      face(stone,p(a,r,-.03),p(b,r,-.03),p(b,r,.51),p(a,r,.51));
      face(stone,p(b,l,-.03),p(a,l,-.03),p(a,l,.51),p(b,l,.51));
      strip(trim,l-.04,r+.04,.51);
      if(!i)face(stone,p(a,l),p(a,r),p(a,r,.51),p(a,l,.51));
      if(i===bays-1)face(stone,p(b,r),p(b,l),p(b,l,.51),p(b,r,.51));
    }
  }

  // A short flight down to a moored freight skiff, well clear of the arch.
  // Use the opposite side from the third house to keep its frontage open.
  if(level>=3&&(!inner||inner[side>0?1:0]>=13)){
    const stairs=-half+.55;
    for(let j=0;j<14;j++){
      const z=side*(3.26+j*.51),h=-.24-j*.346;
      block(j%3?stone:wet,stairs,foot,z,1.21,h-foot,.53);
      block(trim,stairs,h,z,1.23,.082,.53);
    }
    block(wet,stairs,foot,side*10.87,1.36,.83,1.75);
    const first=positions.length;
    const x=-half+2.26,z=side*9.8,oak=0x75492c,rail=0xbd8d5b;
    const ring=(i,size,y)=>{
      const f=i*Math.PI/5;
      return [x+.92*Math.sin(f)*size,y+.19*Math.cos(f)**4,z+3.23*Math.cos(f)*size];
    };
    for(let j=0;j<10;j++){
      face(oak,ring(j,.61,-6.14),ring(j+1,.61,-6.14),ring(j+1,1,-5.07),ring(j,1,-5.07));
      face(rail,ring(j,1,-5.07),ring(j+1,1,-5.07),ring(j+1,.87,-5.07),ring(j,.87,-5.07));
      face(shadow,ring(j,.87,-5.07),ring(j+1,.87,-5.07),[x,-5.41,z],[x,-5.41,z]);
    }
    for(const t of [-1.81,-.63,1.63])block(rail,x,-5.19,z+t,1.52,.14,.29);
    block(0xab7343,x,-5.32,z+.56,1.1,.74,1.23);
    for(const s of [-1,1])block(0x604530,x+s*.31,-4.58,z+.56,.11,.04,1.24);
    if(boats)boats.push({positions:positions.splice(first),colors:colors.splice(first),
      pivot:[x,-bank.deck,z],forward:[0,0,1]});
  }
  function house(i){
    const x=half+3.5,z=side*[5,-5,10][i],variant=(Math.abs(seed|0)+i)%3;
    const floors=i===1?3:2,top=floors*1.44+.38;
    const wall=(west?[0xe5bf87,0xf4e0bc,0xc9966c]:east?[0xf3dcb7,0xd6ae81,0xffefd7]:
      [0xd6ba93,0xe5d6b9,0xc59374])[variant];
    const roof=east?0xaa583c:[0x566675,0xab5943,0x414957][variant];
    block(wet,x,-.44,z,4.1,.85,3.99);
    block(wall,x,.41,z,3.88,top-.41,3.81);
    block(trim,x,top-.16,z,4.06,.22,4.02);
    // Merchants' doors and shuttered windows look out over the water.
    for(let j=0;j<floors;j++){
      const y=.47+j*1.44;
      for(const k of [-1,0,1]){
        const door=!j&&!k,lo=door?.21:y+.22;
        for(const s of [-1,1]){
          const u=x+s*1.96;
          opening(door?0x664031:0x36404a,u+s*.02,lo,z+k*1.19,s,door?.78:.48,door?1.33:.76);
          if(!door)opening(trim,u+s*.025,lo-.09,z+k*1.19,s,.62,.1);
        }
      }
      for(const s of [-1,1])for(const k of [-1,1])
        opening(0x3e4549,x+k*.83,y+.22,z+s*1.95,s,.52,.78,true);
    }
    if(west){
      block(0xb5946e,x,top+.06,z,3.91,.05,3.88);
      for(const s of [-1,1]){
        block(trim,x+s*1.9,top+.07,z,.17,.39,4);
        block(trim,x,top+.07,z+s*1.9,3.64,.39,.17);
      }
      block(wall,x+.72,top+.1,z-.7,1.64,.84,1.46);
      block(0x48817c,x+.72,top+.94,z-.7,1.77,.11,1.58);
    }else{
      const y=top+.18;
      block(0x624238,x,top+.06,z,4.45,.12,4.29);
      const hip=east?.49:1.37,h=y+(east?.93:1.38);
      for(const s of [-1,1]){
        const a=[x+s*2.23,y,z+s*2.15],b=[x+s*2.23,y,z-s*2.15];
        face(roof,a,b,[x,h,z-s*hip],[x,h,z+s*hip]);
        face(roof,[x-s*2.23,y,z+s*2.15],a,[x,h,z+s*hip]);
      }
      if(east){
        block(0x805139,x-2.14,top-1.38,z,.53,1.14,1.9);
        for(const k of [-1,0,1])opening(0x374745,x-2.44,top-1.17,z+.55*k,-1,.39,.74);
      }else{
        block(0x995846,x+.75,y+.55,z+.92,.46,1.28,.55);
        block(stone,x+.75,y+1.83,z+.92,.55,.15,.65);
      }
    }
  }
  const root=new T.Group(),geometry=new T.BufferGeometry();
  for(let i=0;i<Math.min(3,houses);i++){
    const start=positions.length/3;
    const t=side*[5,-5,10][i],pose=GloryRiverBends.pose(bank,t,3.5);
    house(i);
    const c=Math.cos(pose.yaw),s=Math.sin(pose.yaw);
    for(let j=start*3;j<positions.length;j+=3){
      const x=positions[j]-half-3.5,z=positions[j+2]-t;
      positions[j]=pose.x+c*x+s*z;
      positions[j+2]=pose.z-s*x+c*z;
    }
    if(level===4+i)root.userData.extension={start,end:positions.length/3,...GloryRiverBends.pose(bank,t,1.26)};
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  mesh.castShadow=mesh.receiveShadow=true;
  root.add(mesh);
  return root;
};
