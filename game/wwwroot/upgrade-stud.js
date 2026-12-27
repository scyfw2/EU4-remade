'use strict';
// Animate the actual paint spans used by the depot, preserving the final mesh
// and leaving the older horses at their existing positions on both levels.
window.GloryUpgradeStud=function(T,{root,fresh,level,paint,ground:surface}){
  const site=fresh.userData.site;
  if(!site.pen||level>3)return ()=>{};
  const pi=Math.PI,{sin,cos}=Math,clamp=t=>Math.max(0,Math.min(1,t));
  const ease=t=>(t=clamp(t),t*t*(3-2*t));
  const range=(t,start,end)=>ease((t-start)/(end-start));
  function spans({from,to}){
    const parts=[];
    for(const m of fresh.children){
      const key=m.userData.paint,i=from.get(key)??0,j=to.get(key)??0;
      if(j<=i)continue;
      const {position,color}=m.geometry.attributes;
      position.setUsage(T.DynamicDrawUsage);
      parts.push({m,i,position,base:position.array.slice(i,j),color});
    }
    return parts;
  }
  // Posts go in round the ring, leaving a full-width hinged opening on
  // the east. A rebuilt rail never rotates about the centre of the pen.
  const gate=site.rails.find(r=>r.hinge).hinge,door=spans(gate);
  // Follow the actual outer rail when the pasture moved to free a street.
  const entry=site.paddock,gateZ=entry.z,gateX=gate.x;
  const pen=spans(site.pen),rails=site.rails.map(spans);
  function raise(parts,r,depth){
    for(const {i,position,base} of parts){
      for(let j=1;j<base.length;j+=3)position.array[i+j]=base[j]-depth*(1-r);
      position.needsUpdate=true;
    }
  }
  function paddock(t){
    if(level===2){
      raise(pen,range(t,.29,.36),.51);
      // The last post is closest to the carpenter on the outer rail.
      rails.forEach((parts,n)=>{
        const start=.313+.015*((n+8)%10);
        raise(parts,range(t,start,start+.086),2.81);
      });
    }
    const swing=-pi*.48*range(t,.491,.57)*range(t,.975,.854);
    const c=cos(swing),s=sin(swing);
    for(const {i,position,base} of door){
      for(let j=0;j<base.length;j+=3){
        const x=base[j]-gate.x,z=base[j+2]-gate.z;
        position.array[i+j]=gate.x+x*c+z*s;
        position.array[i+j+2]=gate.z-x*s+z*c;
      }
      position.needsUpdate=true;
    }
  }

  // Tint the walking horse from the original faces. Only the incoming animal
  // gets a movable skin. Restore its exact rest pose at the end, even when
  // jumping backwards from the last frame.
  const horse=site.horses.pop(),parts=spans(horse),xyz=[],rgb=[];
  const c=cos(horse.yaw),s=sin(horse.yaw),size=horse.size;
  for(const {m,i,color,base} of parts){
    const {r,g,b}=m.material.color;
    for(let j=0;j<base.length;j+=3){
      const x=base[j]-horse.x,z=base[j+2]-horse.z;
      xyz.push((x*c-z*s)/size,base[j+1]/size,(z*c+x*s)/size);
      rgb.push(r*color.array[i+j],g*color.array[i+j+1],b*color.array[i+j+2]);
    }
  }
  const skin=new T.BufferGeometry(),pos=new T.Float32BufferAttribute(xyz,3);
  skin.setAttribute('position',pos.setUsage(T.DynamicDrawUsage));
  skin.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  skin.computeVertexNormals();skin.computeBoundingSphere();skin.boundingSphere.radius+=.82;
  const mount=new T.Mesh(skin,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}));
  if(paint)GloryAtlas.finish(T,mount.material,'stone');
  mount.castShadow=mount.receiveShadow=true;
  mount.scale.setScalar(size);root.add(mount);
  let stood=true;
  function atRest(done){
    if(stood===done)return;
    stood=done;
    for(const {i,position,base} of parts){
      if(done)position.array.set(base,i);
      else position.array.fill(0,i,i+base.length);
      position.needsUpdate=true;
    }
  }
  function fade(obj,alpha){
    obj.visible=alpha>0;
    if(!obj.visible)return;
    obj.traverse(m=>{
      if(!m.isMesh)return;
      m.material.transparent=alpha<1;
      m.material.opacity=alpha;
      m.castShadow=alpha>.46;
    });
  }
  function walk(q,a,terrain){
    // Four-beat walk, near hind followed by near fore, then the far pair.
    const nod=.090*sin(2*q+.31)*a,bob=.044*cos(2*q)*a;
    for(let j=0;j<xyz.length;j+=3){
      let x=xyz[j],y=xyz[j+1],z=xyz[j+2];
      const tail=clamp((-x-1.81)*3)*clamp((3.46-y)/2.5);
      const neck=clamp((x-.84)*1.1)*clamp((y-2.88)*1.6+(x-1.31)*1.87);
      if(y<2.28&&x>-2&&Math.abs(x)>.58){
        const fore=x>0,phase=q+(z<0?pi:0)+(fore?pi/2:0);
        const lift=Math.max(0,-cos(phase)),weight=range(y,2.28,.66)*a;
        const knee=Math.sin(pi*clamp((y-.61)/1.67))*lift*a;
        x+=.55*sin(phase)*weight+(fore?.26:-.21)*knee;
        y+=.34*lift*lift*weight+bob*(1-weight)+terrain(x)*range(y,1.98,.63);
      }else{
        x-=nod*(y-3.04)*neck;
        y+=bob+nod*(x-.88)*neck;
        z+=tail*.23*sin(q+.22)*a;
      }
      pos.setXYZ(j/3,x,y,z);
    }
    pos.needsUpdate=true;
    return bob+nod*1.49;
  }

  // Clothed stable hands share a rig, but one wields a wooden mallet while
  // the groom keeps a hand on the lead. Both boots articulate at the knee.
  const rod=new T.CylinderGeometry(1,1,1,7);
  const up=new T.Vector3(0,1,0),axis=new T.Vector3();
  const skinTone=0xc8895c,leather=0x3a271c,linen=0xe0cbad,oak=0x995d30;
  function builder(group){
    const colors=new Map();
    return function(paint,r){
      if(!colors.has(paint))colors.set(paint,new T.MeshLambertMaterial({color:paint}));
      const a=new T.Mesh(rod,colors.get(paint));
      group.add(a);a.receiveShadow=true;
      return (start,end)=>{
        axis.set(end[0]-start[0],end[1]-start[1],end[2]-start[2]);
        a.scale.set(r,axis.length(),r);
        a.position.set(...start).addScaledVector(axis,.5);
        a.quaternion.setFromUnitVectors(up,axis.normalize());
      };
    };
  }
  function hand(mallet){
    const actor=new T.Group(),torso=new T.Group(),build=builder(actor),body=builder(torso);
    root.add(actor);actor.add(torso);
    if(mallet)actor.scale.z=-1;
    const vest=mallet?0x885539:0x364c56,breeches=mallet?0x514839:0xb59862;
    body(breeches,.375)([0,1.57,0],[0,2.04,0]);
    body(linen,.392)([0,1.99,0],[-.19,2.93,0]);
    body(vest,.43)([0,1.98,0],[-.16,2.83,0]);
    body(leather,.44)([-.031,2.06,0],[-.025,2.19,0]);
    body(0xad4b31,.285)([-.16,2.87,0],[-.22,3.05,0]);
    body(skinTone,.28)([-.24,3.03,0],[-.28,3.5,0]);
    body(0x68412c,.236)([-.086,3.175,0],[-.09,3.47,0]);
    body(0x302724,.57)([-.23,3.46,0],[-.23,3.55,0]);
    body(0x443b34,.328)([-.23,3.55,0],[-.27,3.79,0]);
    body(0xaf8b55,.336)([-.23,3.55,0],[-.24,3.62,0]);
    const legs=[-1,1].map(side=>{
      const thigh=build(breeches,.211),boot=build(leather,.159),foot=build(leather,.136);
      const sleeve=body(linen,.152),arm=body(skinTone,.114),glove=body(oak,.135);
      return (phase,a,hit,y)=>{
        const z=side*.208,lift=Math.max(0,-side*cos(phase))*a,step=side*.504*sin(phase)*a;
        const ankle=[step+.16*side*(1-a),.162+.26*lift,z];
        const knee=[.46*step-.286*lift-.11,.94+.124*lift,z];
        thigh([0,1.89+y,z],knee);boot(knee,ankle);
        foot([ankle[0]+.11,ankle[1],z],[ankle[0]-.372,ankle[1],z]);
        const elbow=side<0?[.09-.41*step,2.19,-.57]:
          mallet?[-.7,2.49+.47*hit,.63]:[.32,2.31,.55];
        const tip=side<0?[-.18-.84*step,1.78,-.49]:
          mallet?[-1.21,2.36+.74*hit,.48]:[.77,2.48,.54];
        sleeve([-.14,2.826,side*.331],elbow);arm(elbow,tip);
        glove(tip,[tip[0]-.136,tip[1],tip[2]]);
      };
    });
    const shaft=mallet&&body(oak,.077),head=mallet&&body(0x553923,.184);
    return (x,y,z,phase,a,hit,opacity)=>{
      fade(actor,opacity);
      if(!actor.visible)return;
      const bounce=.072*a*sin(2*phase);
      actor.position.set(x,y,z);torso.position.y=bounce;
      for(const pose of legs)pose(phase,a,hit,bounce);
      if(mallet){
        const height=2.76+1.23*hit;
        shaft([-1.17,2.36+.74*hit,.48],[-1.78+.73*hit,height,.48]);
        head([-2+.73*hit,height,.48],[-1.51+.73*hit,height,.48]);
      }
    };
  }
  const groom=hand(false),carpenter=level===2&&hand(true);
  const lead=new T.Group(),cord=builder(lead),links=Array.from({length:7},()=>cord(0xe4bb77,.055));
  const halter=cord(0xab7842,.26);
  root.add(lead);
  function seek(t){
    if(carpenter)carpenter(gateX+3,.06,gateZ+2.23,0,0,t<.36?1:.5+.5*cos((t-.36)*pi*34),
      range(t,.174,.225)*range(t,.531,.477));
    if(t<.29){mount.visible=lead.visible=false;groom(0,0,0,0,0,0,0);return;}
    paddock(t);
    atRest(t>=.889);
    const alpha=range(t,.508,.556),exit=range(t,.961,.90);
    fade(mount,stood?0:alpha);
    fade(lead,alpha*range(t,.924,.861));
    const progress=range(t,.499,.887),x=27.2+(horse.x-27.2)*progress;
    const inside=range(x,gateX+.58,horse.x),z=gateZ+(horse.z-gateZ)*inside;
    const yaw=pi+(horse.yaw-pi)*inside;
    const walkAmount=range(t,.517,.568)*range(t,.887,.834);
    const distance=27.2-x,phase=distance*1.94,step=distance*2.65;
    const driveway=(x,z)=>{
      const turf=surface?Math.max(-.68,Math.min(1.18,surface(x,z))):0;
      const dirt=range(x,gateX+2.16,gateX+.98);
      return .012+.36*dirt+turf*(1-dirt);
    };
    const ground=driveway(x,z);
    let nod=0;
    if(mount.visible){
      mount.position.set(x,ground-.36*size,z);
      mount.rotation.y=yaw;
      const fore=(driveway(x-size*.91,z)-ground)/size;
      const hind=(driveway(x+size*1.47,z)-ground)/size;
      nod=walk(phase,walkAmount,x=>x>0?fore:hind);
    }
    const dx=x-3.43*size,dz=gateZ-.4+(level===3?-.59:-.43)*inside;
    const road=driveway(dx,dz)+.016;
    groom(dx,road,dz,step,walkAmount,0,alpha*exit);
    if(!lead.visible)return;
    const wrist=[dx+.713,road+2.48+.072*walkAmount*sin(2*step),dz+.54];
    const knot=[x+cos(yaw)*2.226*size,ground+(3.53+nod)*size,z-sin(yaw)*2.226*size];
    halter([knot[0]-.081,knot[1]+.166,knot[2]],[knot[0]+.05,knot[1]+.336,knot[2]]);
    let prev=wrist;
    for(const [j,link] of links.entries()){
      const f=(j+1)/links.length;
      const next=wrist.map((v,k)=>v+f*(knot[k]-v));
      next[1]-=.37*sin(pi*f);
      link(prev,next);prev=next;
    }
  }
  return seek;
};
