'use strict';
// Follow the field's sheared crop rows, in the farmhouse's local coordinates.
// Workers, raised soil and the individual throws use absolute time so the
// inspection player can stop or run backwards at any point.
window.GloryUpgradeFarm=function(T,{root,seed,field,detail,ground}){
  const pi=Math.PI,clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>(x=clamp(x),x*x*(3-2*x));
  const work=new T.Group();work.name='Field work';root.add(work);
  const {plot,width,depth,a}=field,bed=(a-.92)/2;
  const surface=(x,z)=>ground?.(x,z)??.065;
  const noise=i=>{const q=Math.sin(i*83.71+seed*.29)*5746.17;return q-Math.floor(q);};
  const point=(s,lateral=0)=>{
    const [x,z]=plot(-s/width,bed+lateral/depth);
    return [x,surface(x,z),z];
  };
  const distance=(t,sower)=>width*(sower?.018+.743*clamp((t-.075)/.88):.03+.755*clamp((t-.025)/.86));
  function path(t,sower){
    const d=distance(t,sower),lane=sower?-2.79:0;
    const [x,y,z]=point(d,lane),[u,,v]=point(d+.12,lane);
    const yaw=Math.atan2(z-v,u-x);
    return {x,y,z,yaw,d};
  }
  function show(m,k){
    m.visible=k>0;
    m.material.opacity=k;
    m.material.depthWrite=k>=1;
  }
  function mesh(label,xyz,rgb,index){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.setIndex(index);g.computeVertexNormals();
    const mat=new T.MeshLambertMaterial({vertexColors:true,transparent:true,side:T.DoubleSide});
    const m=new T.Mesh(g,mat);m.name=label;m.receiveShadow=true;work.add(m);
    return m;
  }

  // Three shares cut furrows. Each turns up a lit lip on one side and
  // leaves a darker groove on the other. Only reveal ground behind the blade.
  const share=1.16,spacing=.84;
  function furrows(){
    const xyz=[],rgb=[],faces=[],tint=new T.Color();
    const strips=detail?132:63,sides=12;
    const top=[.024,.196,.122,.047],tone=[0x593820,0xa26b40,0x855632,0x5b3b23];
    const start=distance(0,false)+share,end=distance(1,false)+share;
    for(let i=0;i<=strips;i++)for(let j=0;j<=sides;j++){
      const n=i*(sides+1)+j;
      const lateral=(6-j)*spacing/4+(noise(n+811)-.5)*.181;
      const curl=.31*(1-smooth(i/5))*(1+Math.sin(j*1.6));
      const [x,y,z]=point(start+(end-start)*i/strips+curl,lateral);
      const h=top[j%4]+noise(n)*.071;
      xyz.push(x,y+h,z);
      tint.setHex(tone[j%4]).multiplyScalar(.62+noise(n+143)*.713).toArray(rgb,n*3);
      if(i&&j)faces.push(n-sides-2,n-sides-1,n,n-sides-2,n,n-1);
    }
    const soil=mesh('Turned furrows',xyz,rgb,faces);
    return t=>{
      show(soil,smooth((t-.023)/.07)*smooth((.997-t)/.103));
      const rows=Math.floor(strips*clamp((distance(t,false)+share-start)/(end-start)));
      soil.geometry.setDrawRange(0,rows*6*sides);
    };
  }
  const turn=furrows();

  // Keep each person and their implements a single draw. The same joint
  // positions define the cuffs, hands, handles, boot soles and tools.
  function artisan(label,draw){
    const xyz=[],rgb=[],faces=[],tint=new T.Color();
    const n=detail?8:5;
    let attr,vertex=0;
    const axis=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3();
    function rod(col,A,B,r,R=r,w=1){
      const [x,y,z]=A,[X,Y,Z]=B;
      axis.set(X-x,Y-y,Z-z).normalize();
      u.set(0,0,1);
      if(Math.abs(axis.z)>.91)u.set(1,0,0);
      v.crossVectors(axis,u).normalize();u.crossVectors(v,axis);
      if(!attr)tint.setHex(col);
      const base=vertex;
      for(let k=0;k<n;k++){
        const c=Math.cos(2*pi*k/n)*w,s=Math.sin(2*pi*k/n);
        const dx=u.x*c+v.x*s,dy=u.y*c+v.y*s,dz=u.z*c+v.z*s;
        if(attr){
          attr.setXYZ(vertex++,x+r*dx,y+r*dy,z+r*dz);
          attr.setXYZ(vertex++,X+R*dx,Y+R*dy,Z+R*dz);
        }else{
          const i=vertex,j=base+(2*k+2)%(2*n);
          xyz.push(x+r*dx,y+r*dy,z+r*dz,X+R*dx,Y+R*dy,Z+R*dz);
          for(let e=0;e<2;e++)tint.toArray(rgb,3*vertex++);
          faces.push(i,j,i+1,i+1,j,j+1);
          if(k&&k<n-1)faces.push(base,j,i,base+1,i+1,j+1);
        }
      }
    }
    draw(rod,.3,path(.3,false));
    const m=mesh(label,xyz,rgb,faces),g=m.geometry;
    m.castShadow=true;m.frustumCulled=false;
    attr=g.attributes.position;attr.setUsage(T.DynamicDrawUsage);
    g.attributes.normal.setUsage(T.DynamicDrawUsage);
    return (t,p,k)=>{
      show(m,k);if(!m.visible)return;
      m.position.set(p.x,p.y,p.z);m.rotation.y=p.yaw;
      vertex=0;draw(rod,t,p);
      attr.needsUpdate=true;g.computeVertexNormals();
    };
  }
  const wood=0x93572e,ash=0xc18c51,iron=0x48413a;
  function plough(rod,p){
    const axle=2.03,r=.434;
    const h=x=>point(p.d+x)[1]-p.y;
    const y=h(axle)+r,H=h(share);
    for(const sign of [-1,1]){
      rod(wood,[.43,1.31,sign*.31],[1.54,y,sign*.16],.071);
      rod(ash,[.37,1.345,sign*.31],[.655,1.176,sign*.28],.08);
      rod(wood,[.985,.761,sign*.24],[axle,y,sign*.134],.052);
    }
    rod(iron,[share,H+.424,-1.03],[share,H+.424,1.03],.083);
    for(const z of [-spacing,0,spacing]){
      rod(iron,[share,H+.47,z],[share-.12,H+.045,z],.061);
      rod(0x938d80,[share+.18,H+.016,z],[share-.24,H+.164,z],.053,.138,1.97);
    }
    const a=-p.d/r,N=detail?12:8;
    const rim=i=>[axle+r*Math.cos(a+i*2*pi/N),y+r*Math.sin(a+i*2*pi/N),0];
    for(let i=0;i<N;i++){
      rod(iron,rim(i),rim(i+1),.058);
      if(!(i%2))rod(ash,[axle,y,0],rim(i),.039);
    }
    rod(iron,[axle,y,-.219],[axle,y,.219],.092);
  }
  const period=.124,release=.19;
  function hand(t){
    // Reach into the satchel, sweep across the body, cast, then recover.
    const time=Math.min(5.55,Math.max(-.41,(t-release)/period));
    const phase=(time+.44+1)%1;
    const k=smooth((phase-.11)/.37)*(1-smooth((phase-.6)/.38));
    return [.42+.19*Math.sin(k*pi),1.20+.5*k-.171*Math.sin(pi*k),.115-.948*k];
  }
  function farmer(sower){
    const leather=0x493128,skin=0xc68051,linen=0xeee1c2,vest=sower?0xb05c36:0x395373;
    const breeches=0x514b43,straw=sower?0xb57737:0xebbf6a;
    return artisan(sower?'Spreading compost':'Wheel plough',(rod,t,p)=>{
      const stride=1.58,cycle=p.d/stride;
      const hip=(sower?.978:1.04)+.048*Math.cos(cycle*pi*4);
      for(const sign of [-1,1]){
        // During the support half-step the sole is planted in the row.
        const phase=(cycle+(sign<0?.5:0))%1;
        const swing=clamp((phase-.5)*2);
        const dx=stride*(.25-phase+smooth(swing));
        const foot=(sower?.089:.213)+.205*Math.sin(swing*pi)+point(p.d+dx,sower?-2.79:0)[1]-p.y;
        const z=sign*.151,knee=[dx*.5+Math.sqrt(Math.max(.002,.51**2-((hip-foot)**2+dx**2)/4)),(hip+foot)*.5,z];
        rod(breeches,[0,hip,z*.78],knee,.139,.106);
        rod(0x78634e,knee,[dx,foot,z],.107,.079);
        rod(leather,[dx,foot-.016,z],[dx*.76+knee[0]*.24,foot+.18,z],.107);
        rod(leather,[dx-.088,foot,z],[dx+.23,foot-.01,z],.1,.081,1.15);
      }
      const sway=Math.sin(2*pi*cycle),lean=sower?.064:.232;
      const shoulder=[lean,hip+.642,sway*.034],Y=shoulder[1];
      rod(vest,[0,hip-.032,0],shoulder,.181,.203,1.34);
      rod(leather,[0,hip-.024,0],[lean*.17,hip+.073,0],.189,.198,1.38);
      rod(linen,[lean-.029,Y-.1,0],[lean+.027,Y+.068,0],.168,.119,1.19);
      const head=lean+.073;
      rod(skin,[head,Y+.066,0],[head,Y+.307,0],.108,.154);
      rod(leather,[head-.081,Y+.131,0],[head-.064,Y+.325,0],.092,.124,1.25);
      rod(skin,[head+.073,Y+.17,0],[head+.168,Y+.167,0],.053,.028);
      rod(straw,[head,Y+.273,0],[head,Y+.313,0],.456,.475);
      rod(straw,[head,Y+.31,0],[head,Y+.49,0],.226,.175);
      rod(0x91492c,[head,Y+.314,0],[head,Y+.375,0],.232,.211);
      for(const sign of [-1,1]){
        const wrist=sower?(sign>0?[.32,1.31,.31]:hand(t)):[.492,1.269,sign*.31];
        const elbow=sign>0||!sower?[lean-.044,Y-.362,.358*sign]:
          [wrist[0]*.43,Y-.348+(wrist[1]-1.21)*.46,-.34+Math.min(0,wrist[2])*.41];
        rod(linen,[lean,Y-.046,sign*.252],elbow,.118,.102);
        rod(skin,elbow,wrist,.081,.065);
        rod(leather,[wrist[0]-.06,wrist[1],wrist[2]],wrist,.082,.091);
      }
      if(sower){
        rod(wood,[.392,.766,.225],[.407,1.246,.213],.204,.316,1.24);
        rod(0x583c27,[.407,1.23,.213],[.407,1.25,.213],.303,.301,1.25);
        for(const h of [.912,1.08,1.225])rod(ash,[.41,h,.22],[.41,h+.036,.22],.24+.216*(h-.78),undefined,1.25);
        rod(leather,[lean,Y,-.205],[.35,1.219,.273],.041);
      }else plough(rod,p);
    });
  }
  const push=farmer(false),spread=farmer(true);

  // Each thrown granule is launched from the moving wrist. Record its
  // origin at release, not its current location as the worker walks on.
  function scatter(){
    const xyz=[],rgb=[],faces=[],tint=new T.Color(),arcs=[];
    function packet(begin,duration,start,end,lift,radius,tone){
      arcs.push({begin,duration,start,end,lift,radius});
      tint.setHex(tone);
      const n=xyz.length/3;
      for(let i=0;i<6;i++){
        tint.toArray(rgb,xyz.length);xyz.push(0,0,0);
      }
      for(let i=0;i<4;i++){
        const j=n+(i+1)%4;
        faces.push(n+4,j,n+i,n+5,n+i,j);
      }
    }
    for(let i=0;i<6;i++)for(let j=0;j<(detail?22:12);j++){
      const key=i*51+j,t=release+i*period+(noise(key)-.5)*.021;
      const {x,y,z,d,yaw}=path(t,true),c=Math.cos(yaw),s=Math.sin(yaw);
      const [X,Y,Z]=hand(t),start=[x+X*c+Z*s,y+Y,z-X*s+Z*c];
      const end=point(d+2.34*(noise(key+514)-.19),2.29*noise(key+962)-1.12);
      end[1]+=.177;
      packet(t,.067+.023*noise(key+314),start,end,.78+noise(key+276)*.91,
        .076+.051*noise(key+122),[0xe6d9a7,0xd5a76d,0xf5e6b8,0x9d642e][j%4]);
    }
    for(let j=0;j<(detail?147:72);j++){
      const t=.046+.839*noise(j+429),d=distance(t,false)+share,l=(j%3-1)*spacing;
      const start=point(d,l),end=point(d-.82*noise(j),l+.494*(noise(j+65)-.5));
      start[1]+=.078;end[1]+=.194;
      packet(t,.053,start,end,.43+.56*noise(j+568),.12+.073*noise(j+134),j%2?0x824620:0xb87f48);
    }
    const grains=mesh('Flying soil and fertiliser',xyz,rgb,faces),g=grains.geometry;
    grains.frustumCulled=false;
    const pos=g.attributes.position;pos.setUsage(T.DynamicDrawUsage);
    return t=>{
      // Collapse inactive grains, retaining a single small batch on the map.
      for(let i=0;i<arcs.length;i++){
        const {begin,duration,start,end,lift,radius}=arcs[i];
        const age=(t-begin)/duration,p=Math.min(1,age),n=6*i;
        if(p<0){pos.array.fill(0,n*3,n*3+18);continue;}
        const x=start[0]+p*(end[0]-start[0]),z=start[2]+p*(end[2]-start[2]);
        const y=start[1]+p*(end[1]-start[1])+4*p*(1-p)*lift;
        const settle=smooth((age-.85)/.26),r=radius*clamp(8*p)*(1-.52*settle);
        const rise=r*(1-.66*settle);
        pos.setXYZ(n,x+r,y,z);pos.setXYZ(n+1,x,y,z+r);
        pos.setXYZ(n+2,x-r,y,z);pos.setXYZ(n+3,x,y,z-r);
        pos.setXYZ(n+4,x,y+rise,z);pos.setXYZ(n+5,x,y-rise,z);
      }
      show(grains,smooth((.996-t)/.1));
      pos.needsUpdate=true;g.computeVertexNormals();
    };
  }
  const cast=scatter();
  return t=>{
    work.visible=t>0&&t<1;
    if(!work.visible)return;
    turn(t);
    push(t,path(t,false),smooth((t-.003)/.045)*smooth((.912-t)/.054));
    spread(t,path(t,true),smooth((t-.034)/.06)*smooth((.99-t)/.067));
    cast(t);
  };
};
