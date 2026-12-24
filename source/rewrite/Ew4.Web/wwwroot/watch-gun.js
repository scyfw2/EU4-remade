'use strict';
// One field gun in city-space units. The preview supplies its own drill cues,
// while using the same carriage, uniform, joints and marching IK as the map.
window.WatchGun=function(T,{nation,index=0}={}){
  const root=new T.Group();
  const gun=GloryArtillery.build(T,'ew4.unit.others.light_artillery.0');
  const d=gun.userData;
  const px=.059,scale=px/d.scale;
  gun.rotation.y=-Math.PI/2;
  gun.scale.setScalar(scale);
  root.add(gun);

  // Compact joint tracks in the native crew rig's coordinate system. Define
  // anatomical anchors directly so inspecting a gun needs no sprite atlas.
  const lib={items:[],elements:[]},variant=({
    fr:5,gb:0,ca:0,ru:6,pu:3,au:7,tk:8,eg:8,es:2,us:4
  })[window.GloryAsia?.cities[nation]?.uniform||nation]??1;
  function joint(parent,name,u=0,v=0){
    const id=lib.items.length,m=[1,0,0,1,0,0];
    const track={name,duration:1,layers:[],pivot:[-u,-v]};
    lib.elements.push({transform:m,start_frame:0,playback_mode:2});
    lib.items.push(track);
    parent.layers.push([{key:0,indices:[[id,id]]}]);
    // A joint's origin is its grip / waist, with the screen-space Y flipped.
    track.set=(x,y,a=0)=>{
      m[0]=m[3]=Math.cos(a);m[1]=Math.sin(a);m[2]=-m[1];m[4]=x;m[5]=-y;
    };
    return track;
  }
  const ready={name:(90+variant)+'组合预备',duration:256,layers:[]};
  function man(name,tool){
    const role=joint(ready,name);
    const body=joint(role,'身体',7.45,22.9),head=joint(role,'脸');
    const left=joint(role,'左下',3.4,11.2),right=joint(role,'右下',3.4,11.2);
    joint(role,'小腿1',3.2,18.4).set(-2,2.58);
    joint(role,'小腿2',3.2,18.4).set(6,2.58);
    return {role,body,head,left,right,tool:joint(role,tool,tool==='棒子'?2.5:.5,0)};
  }
  const gunner=man('点火手','drum2');
  joint(ready,'90炮1').set(10,0);
  const loader=man('装填手','棒子');
  loader.role.set(23,5);
  const clamp=t=>Math.min(1,Math.max(0,t));
  function smooth(t){const a=clamp(t);return a*a*(3-2*a);}
  // The flash grows along the actual bore. The plume separates from it
  // immediately so recoil does not pull smoke back into the muzzle.
  const sphere=new T.IcosahedronGeometry(1,1);
  function puff(color,additive=false){
    const mat=new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,
      blending:additive?T.AdditiveBlending:T.NormalBlending});
    const mesh=new T.Mesh(sphere,mat);
    mesh.visible=false;root.add(mesh);return mesh;
  }
  const ember=puff(0xffb45b,true),core=puff(0xfff4c6,true),flare=puff(0xff781d,true);
  const powder=Array.from({length:9},(_,i)=>puff(i%2?0xd0c7b3:0xe7dfcd));
  function blast(t){
    const {exit,axis}=d.bore;
    const y=px*exit[1],z=px*(exit[0]-d.axle.x);
    const flash=t>=0&&t<.21;
    core.visible=flare.visible=flash;
    if(flash){
      for(const m of [core,flare]){
        const w=m===core?.52:1;
        const s=w*(.56+.44*Math.sin(Math.PI*clamp(t/.14)));
        m.position.set(0,y+1.14*s*axis[1],z+1.14*s*axis[0]);
        m.rotation.x=-Math.atan2(axis[1],axis[0]);
        m.scale.set(.78*s,.78*s,1.65*s);
        m.material.opacity=(1-smooth((t-.071)/.139))*(m===core?1:.77);
      }
    }
    powder.forEach((m,j)=>{
      const age=t-.019*j;
      m.visible=age>=0&&age<1.52&&t>=0;
      if(!m.visible)return;
      const a=j*2.4+index;
      const distance=(1-Math.exp(-4*age))*(3.6-.31*j);
      const r=.27+Math.sqrt(age)*(.91+.3*Math.sin(a));
      m.position.set(Math.cos(a)*(.1+r*.7)+age*.52,y+.13+age*1.6+Math.sin(a)*r*.65,z+distance+.3);
      m.scale.set(r,r*.84,r*1.14);
      m.material.opacity=.34*(1-smooth(age/1.52));
    });
  }
  let lastTravel,previousKick=0,priorAction,priorBrace,priorReach,priorBreath,tick=0;
  function update({time=0,travel=0,walk=0,ready:alert=0,aim=0,fire=-1}={}){
    const shot=fire>=0;
    const kick=shot?smooth(fire/.069)*(1-smooth((fire-.075)/.63)):0;
    const brace=shot?1-smooth((fire-.13)/.65):0;
    const action=clamp(.38*alert+.62*aim)*(1-walk);
    const linstock=action*(1-(shot?smooth(fire/.24):0));
    const breath=.21*Math.cos(time*2.3+index);
    // Idle crews have only a slight breath cycle. Leave the heavy rig buffer
    // untouched until that movement is visible. Aiming and walking run live.
    const frame=Math.round(breath*17);
    if(walk>0||d.team?.walking||action!==priorAction||brace!==priorBrace||
       priorReach!==linstock||priorBreath!==frame){
      priorAction=action;priorBrace=brace;priorReach=linstock;priorBreath=frame;
      const lateral=28-11*linstock;
      gunner.role.set(-18,-27-(lateral-30)/.3);
      gunner.body.set(0,33+breath,.016+.18*linstock-.08*brace);
      gunner.head.set(0,0,.13+.25*linstock);
      gunner.left.set(-.5,34+action*3);
      gunner.right.set(6+linstock,34+8.2*linstock);
      gunner.tool.set(18,52-7.1*linstock);
      loader.body.set(0,33-breath,.06-.14*brace);
      loader.head.set(0,0,.06+.29*brace);
      loader.left.set(6,35+5*action);
      loader.right.set(4,35+19*action);
      loader.tool.set(8,69+5*action,.18-.11*action);
      const march={weight:walk,stride:travel/px,turn:0};
      tick=(tick+1)%ready.duration;
      GloryGunners.update(T,gun,lib,ready,ready,tick,1,undefined,march);
    }
    const delta=travel-(lastTravel??travel);
    lastTravel=travel;
    GloryArtillery.roll(gun,delta/scale-2.22*(kick-previousKick),0,walk);
    previousKick=kick;
    GloryArtillery.elevate(gun,.89*(1-action));
    gun.position.z=-px*d.axle.x-2.22*kick*scale;
    d.tube.position.x=(d.tube.userData.restX||0)-.74*kick;
    d.team.mesh.position.x=2.22*kick;
    const tip=d.team.actors[0].tools.find(t=>t.key==='match')?.tip;
    ember.visible=!!tip&&walk<.5;
    if(ember.visible){
      ember.position.set(-tip[2]*px,tip[1]*px,(tip[0]-d.axle.x)*px);
      ember.scale.setScalar(.089+.017*Math.sin(time*16));
    }
    blast(fire);
  }
  update({});
  return {root,update};
};

