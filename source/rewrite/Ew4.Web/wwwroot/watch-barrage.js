'use strict';
// Local choreography only. Times are relative to the start of the encounter,
// including smoke, fragments, recoil and the second loading of the left piece.
window.WatchBarrage=function(T,{kind,nation,home,targets}){
  const root=new T.Group(),counter=kind==='counter';
  const pieces=[],rounds=[],scratch=new T.Object3D();
  const clamp=x=>Math.max(0,Math.min(1,x));
  function smooth(a,b,x){const f=clamp((x-a)/(b-a));return f*f*(3-2*f);}
  function random(seed){
    let k=seed;
    return ()=>((k=Math.imul(1664525,k)+1013904223>>>0)/4294967296);
  }
  const ballGeo=new T.SphereGeometry(.314,12,8),rockGeo=new T.IcosahedronGeometry(1,0);
  const iron=new T.MeshPhongMaterial({color:0x332927,specular:0xaf8a64,shininess:14});
  const soil=new T.MeshLambertMaterial({color:0x704636});
  const sparks=new T.MeshBasicMaterial({color:0xffbe50});
  // A common soft alpha map, perturbed at three scales to break up the soot.
  const size=96,rgba=new Uint8Array(size*size*4),rng=random(8937);
  const lattice=Float32Array.from({length:64*64},()=>rng());
  function noise(u,v){
    const i=Math.floor(u),j=Math.floor(v),a=smooth(0,1,u-i),b=smooth(0,1,v-j),k=i+j*64;
    return (1-b)*((1-a)*lattice[k]+a*lattice[k+1])+b*((1-a)*lattice[k+64]+a*lattice[k+65]);
  }
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const u=i/size,v=j/size,k=4*(j*size+i),r=2*Math.hypot(u-.5,v-.5);
    const f=noise(u*5,v*5)*.56+noise(u*14,v*14)*.31+noise(u*38,v*38)*.13;
    rgba[k]=rgba[k+1]=rgba[k+2]=255;
    rgba[k+3]=255*clamp((1-smooth(.1,.95,r+(f-.5)*.45))*(.34+f));
  }
  const texture=new T.DataTexture(rgba,size,size,T.RGBAFormat);
  texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  const plane=new T.PlaneGeometry(1,1);
  function sprite(parent,color,glow=false){
    const material=new T.SpriteMaterial({color,map:texture,transparent:true,depthWrite:false,
      blending:glow?T.AdditiveBlending:T.NormalBlending});
    const m=new T.Sprite(material);parent.add(m);return m;
  }
  function burst(parent,pos,serial){
    const g=new T.Group(),rand=random(41+serial*553);
    g.position.fromArray(pos);parent.add(g);
    const flash=sprite(g,0xff982a,true),core=sprite(g,0xfff2ae,true);
    const scorch=new T.Mesh(plane,new T.MeshBasicMaterial({map:texture,color:0x392719,transparent:true,opacity:.74,depthWrite:false}));
    scorch.position.y=.058;scorch.rotation.x=-Math.PI/2;scorch.scale.set(7.4,9.6,1);g.add(scorch);
    const dust=Array.from({length:20},(_,i)=>{
      const low=i<10,s=i%10,az=i*2.4+serial,power=.7+.53*rand();
      const m=sprite(g,low?(i%2?0xc09a6d:0x9e774f):s<4?0x534535:0x867864);
      return {m,low,az,speed:(low?4.25:1.68)*power,delay:low?.012*s:.05+s*.037,
        life:low?1.38+rand()*.46:2.05+rand()*.64,height:(low?.61:3.78)*power,
        rotation:6.28*rand(),spin:rand()-.5,width:power*(low?4.55:5.62)};
    });
    function debris(material,n,light){
      const mesh=new T.InstancedMesh(rockGeo,material,n);
      mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);g.add(mesh);
      const fragments=Array.from({length:n},(_,j)=>{
        const a=j*2.4+serial,v=(.4+rand())*(light?8:5.1);
        return {dx:v*Math.cos(a),dz:v*Math.sin(a),dy:(.5+rand())*(light?9:10.5),
          size:(light?.071:.18)*(.51+rand()),lag:rand()*.082,spin:rand()*6-3};
      });
      return age=>{
        mesh.visible=age<(light?.54:1.48);
        if(!mesh.visible)return;
        for(let i=0;i<n;i++){
          const f=fragments[i],t=age-f.lag,h=.26+f.dy*t-11.6*t*t;
          const r=t>=0&&h>0?f.size*(light?1-smooth(.21,.45,t):1):0;
          scratch.position.set(t*f.dx,h,t*f.dz);
          scratch.rotation.set(t*9+f.spin,t*4+f.spin,t*5);
          scratch.scale.set(r,r*(light?3:1.42),r*.73);
          scratch.updateMatrix();mesh.setMatrixAt(i,scratch.matrix);
        }
        mesh.instanceMatrix.needsUpdate=true;
      };
    }
    const fragments=debris(soil,27,false),embers=debris(sparks,16,true);
    return age=>{
      g.visible=age>=0;
      if(!g.visible)return;
      flash.visible=core.visible=age<.36;
      if(flash.visible){
        const s=1.8+7.8*smooth(0,.16,age);
        flash.position.y=1+age*2.8;core.position.y=flash.position.y;
        flash.scale.set(s,s*1.13,1);core.scale.set(s*.63,s*.74,1);
        flash.material.opacity=1-smooth(.07,.36,age);core.material.opacity=1-smooth(.05,.235,age);
      }
      fragments(age);embers(age);
      for(const f of dust){
        const t=age-f.delay,u=t/f.life,m=f.m;
        m.visible=u>=0&&u<1;
        if(!m.visible)continue;
        const d=f.speed*(1-Math.exp(-(f.low?4.8:2.4)*t)),r=f.width*(.36+1.15*Math.sqrt(u));
        m.position.set(Math.cos(f.az)*d+t*.87,.12+f.height*(1-Math.exp(-3.8*t))+t*(f.low?.41:1.34),Math.sin(f.az)*d);
        m.material.rotation=f.rotation+t*f.spin;
        m.material.opacity=(f.low?.72:.82)*smooth(0,.105,t)*(1-smooth(.16,1,u));
        m.scale.set(r,r*(f.low?.74:1.15),1);
      }
    };
  }
  function battery(i,friendly){
    const x=i?6.5:-6.5,z=friendly?34:68;
    const piece=WatchGun(T,{nation:friendly?home:nation,index:i});
    const cannon=piece.root.children[0],data=cannon.userData,px=cannon.scale.x*data.scale;
    const p={piece,x,z,shots:[],kickAt:friendly?3.45+i*.9:counter?7.70+i*.73:Infinity,
      friendly,side:i?1:-1,pose:{time:0,aim:0,ready:0,fire:-1}};
    root.add(piece.root);pieces.push(p);
    // Read the axial dimensions of the original carriage to launch each ball
    // exactly at the lip of its barrel, regardless of the target bearing.
    function load(start,duration,point){
      const [tx,ty,tz]=point,yaw=Math.atan2(tx-x,tz-z);
      const bore=data.bore,reach=(bore.hinge[0]+bore.reach*Math.cos(bore.angle)-data.axle.x)*px;
      const from=[x+reach*Math.sin(yaw),(bore.hinge[1]+bore.reach*Math.sin(bore.angle))*px,z+reach*Math.cos(yaw)];
      const end=[tx,ty+.25,tz],impact=burst(root,point,rounds.length);
      const inFlight=new T.Group(),ball=new T.Mesh(ballGeo,iron);
      ball.castShadow=true;inFlight.add(ball);root.add(inFlight);
      const halo=sprite(inFlight,0xffbd70,true);halo.scale.setScalar(1.48);halo.material.opacity=.67;
      const wake=Array.from({length:10},(_,j)=>{
        const m=sprite(inFlight,j<3?0xffd68a:0xece4ce,j<3);
        m.scale.setScalar(1.05-.045*j);m.material.opacity=.48*(1-j/10);return m;
      });
      const dx=end[0]-from[0],dy=end[1]-from[1],dz=end[2]-from[2];
      const lift=Math.tan(bore.angle)*Math.hypot(dx,dz)-dy;
      function move(m,u){
        m.position.set(from[0]+dx*u,from[1]+dy*u+lift*u*(1-u),from[2]+dz*u);
      }
      const turn=yaw-(p.shots[0]?.yaw??yaw);
      p.shots.push({start,yaw,turn:Math.atan2(Math.sin(turn),Math.cos(turn))});
      rounds.push(t=>{
        const age=t-start,u=age/duration;
        impact(t-(start+duration));
        inFlight.visible=u>=0&&u<1;
        if(!inFlight.visible)return;
        move(ball,u);halo.position.copy(ball.position);
        for(let j=0;j<wake.length;j++){
          const v=u-.011*(j+1);
          wake[j].visible=v>0;
          if(v>0)move(wake[j],v);
        }
      });
    }
    if(friendly)load(i?7.38:6.65,1.05,[p.side*5.3,0,66.8]);
    else{
      load(i?3.25:2.35,1.1,targets[i]);
      if(!counter&&i===0)load(7,1.1,[targets[0][0]+2.5,targets[0][1],targets[0][2]]);
    }
  }
  for(let i=0;i<2;i++){battery(i,false);if(counter)battery(i,true);}
  function update(t){
    for(const p of pieces){
      const {piece,pose,shots}=p,second=shots[1],select=second&&t>5.26?1:0;
      const shot=shots[select],age=t-shot.start,hit=t-p.kickAt;
      const jerk=hit>=0?Math.sin(hit*13)*Math.exp(-hit*4.8):0;
      const shock=hit>=0?smooth(0,.15,hit)*(1-smooth(.18,1.05,hit)):0;
      const disabled=p.friendly?0:smooth(0,.55,hit);
      const yaw=shots[0].yaw+(second?smooth(4.98,6.05,t)*second.turn:0);
      piece.root.rotation.y=yaw+p.side*(.011*jerk+.109*disabled);
      piece.root.rotation.z=.038*jerk-.041*p.side*disabled;
      piece.root.position.set(p.x+p.side*(.19*jerk+.29*disabled),0,p.z+.27*jerk+.41*disabled);
      pose.time=t;
      pose.aim=smooth(-1.13,-.23,age)*(1-smooth(.21,1.26,age))*(1-shock);
      pose.ready=smooth(-1.94,-.58,age)*(1-smooth(.42,1.57,age))*(1-shock);
      pose.fire=age>=0?age:-1;
      piece.update(pose);
    }
    for(const apply of rounds)apply(t);
  }
  // The host owns geometry/material teardown. Only the procedural alpha map
  // is not part of its walk of the scene graph.
  soil.addEventListener('dispose',()=>texture.dispose());
  update(0);
  return {root,update};
};

