'use strict';
// Infantry share the battle's visibility, march curve and volley clock.
// A unit aboard a transport is left to the fleet renderer.
window.GloryInfantry=(()=>{
  const B=Ew4Battlefield,F=GloryFoot,tau=2*Math.PI;
  const librariesByKind=['army_militia','army_lineinfantry','army_lightinfantry','army_grenadier','army_guards','army_armoredcar'];
  const nations=['英国','西班牙','通用','普鲁士','美国','法国','俄国','奥地利','奥斯曼'];
  const countries=['gbr','spa','others','pru','usa','fra','rus','aus','tur'];
  const sat=t=>Math.max(0,Math.min(1,t));
  function ease(t){t=sat(t);return t*t*(3-2*t);}
  const pulse=(t,a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)));
  const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

  // Ranks share one formation centre. The back rank fires through the
  // intervals between kneeling soldiers. Each actor has a permanent slot.
  function station(count,i,kind){
    const frontCount=Math.ceil(count/2),front=i<frontCount;
    const members=front?frontCount:count-frontCount;
    const index=front?i:i-frontCount;
    const lateral=members===1?0:1-2*index/(members-1);
    const width=(count===5?(front?45:22.5):count===4?(front?32:15.5):25)*(kind===2?1.08:1);
    // Leave an interval on the right for the sabre. Translate both
    // ranks together to keep the rear muskets firing through their gaps.
    const centre=count===3?16:count===4?9:6;
    return {x:(front?19:-20)-lateral*4,z:width*lateral-centre,front,lateral,
      file:((count-1)/2-i)*(count===5?32:35)};
  }

  // Reserve the ends of a move for filing off and reforming. Express the
  // easing in steps so even a one-cell march has a full column in transit.
  function march(t,n){
    const edge=Math.min(.43,n*.296);
    const file=pulse(t,.02,edge,n-edge,n-.02);
    const walk=pulse(t,.045,edge*.88,n-edge*.88,n-.045);
    return {file,walk,rise:pulse(t,0,edge*.54,n-edge*.54,n)};
  }
  function marchProgress(t,n){
    const hold=Math.min(.145,.104*n),ramp=Math.min(.26,n*.205);
    const end=n-2*hold,v=Math.max(0,Math.min(end,t-hold));
    return n/(end-ramp)*(v<ramp?v*v/(2*ramp):
      v>end-ramp?end-ramp-(end-v)**2/(2*ramp):v-ramp/2);
  }

  // A battalion is shown in greater detail only while cavalry are closing.
  // The actual men of the unit become the firing files on the threatened
  // face. Other files share poses and never add shots or combatants.
  function defense(fire,time){
    const {charge}=fire,t=(time-fire.started)*fire.speed*.001;
    // Keep a beaten square in place until the impact reaches its rear.
    const breach=charge.breakthrough?t-charge.impact:null;
    const leave=charge.lethal?charge.impact+.025:charge.depart+.44;
    const ready=charge.guard?Math.min(.63,Math.max(.21,charge.firstShot)):.63;
    const forming=ease((t-.055)/(ready-.055));
    const pivot=ease(t/Math.min(.33,ready)), braceAt=ready*2/3;
    const close=pulse(t,.035,Math.min(.17,ready*.36),Math.min(.49,ready*.78),ready);
    if(breach!=null)return {
      weight:forming,brace:ease((t-braceAt)/.45)*(1-ease(breach/.49)),
      steps:close+pulse(breach,0,.21,.57,1),breach,pivot,time:t
    };
    const end=leave+(charge.lethal ? .41:.69);
    const weight=forming*(1-ease((t-leave)/(end-leave)));
    const brace=pulse(t,braceAt,braceAt+.45,leave,leave+(end-leave)*.53);
    const steps=close+pulse(t,leave,leave+.12,end-.13,end);
    return {weight,brace,steps,breach,pivot,time:t};
  }

  function layout(slot,file){
    return {x:slot.x+file*(slot.file-slot.x),z:slot.z*(1-file)};
  }

  // Adjacent faces share each corner. The corner files point along
  // the bisector, so the horses cannot enter between two bayonet lines.
  function perimeter(radius,files,openFront=false,stagger=0){
    const stations=[];
    for(let face=0;face<4;face++){
      const heading=-face*Math.PI/2;
      const u=Math.cos(heading),v=-Math.sin(heading);
      for(let i=0;i<=files;i++){
        if(openFront&&face===0&&i!==0)continue;
        const z=radius*(2*i/(files+1)-1)+(i===0?0:stagger);
        stations.push({x:radius*u-z*v,z:radius*v+z*u,heading:heading+(i===0?Math.PI/4:0)});
      }
    }
    return stations;
  }

  function frontage(n){
    const radius=11.6+n*1.14;
    return {radius,scale:radius/(15*(n+3))};
  }

  // A rupture travels from the point of contact to the far face. Defenders
  // on the axis scatter first. Corner files buckle outward a little later.
  function rout(x,z,elapsed,edge){
    const side=z<0?-1:1;
    const hit=elapsed-.25*(1-x/edge)-.077*Math.abs(z/edge);
    const open=ease((hit+.05)/.255);
    const run=ease((hit-.06)/.63);
    const lane=1-ease(Math.abs(z)/edge);
    return {x:x-21*open-19*run,z:z+side*(open*(8+lane*64)+run*19),
      turn:-side*(1.12*open+1.03*run),drop:ease((hit-.11)/.56)};
  }

  function battalion(T,d,salvo){
    // The musket sits on the right shoulder. Offset the standing files
    // so their barrels pass through the gaps between the kneeling men.
    const pitch=30,stagger=8;
    const n=d.slots.length,front=pitch*(n+1)*.5,edge=front+pitch;
    const group=new T.Group(),batches=[],matrix=new T.Matrix4();
    group.name='hollow-square';
    d.unit.add(group);
    function rank(role,places){
      const sample=F.build(T,d.kind,d.variant,1,false);
      const mesh=new T.InstancedMesh(sample.mesh.geometry,sample.mesh.material,places.length);
      mesh.name=role;mesh.castShadow=mesh.receiveShadow=true;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.frustumCulled=false;
      group.add(mesh);
      batches.push({role,sample,mesh,places});
    }
    rank('bayonets',perimeter(edge,n+2));
    rank('support',perimeter(front,n,true,stagger));
    rank('reserve',perimeter(front-pitch,n-2));
    // Keep the files in lateral order during the change of formation.
    const order=d.slots.map((_,i)=>i).sort((a,b)=>d.slots[a].z-d.slots[b].z);
    const stations=d.slots.map((_,i)=>({x:front,z:(order.indexOf(i)-(n-1)*.5)*pitch+stagger}));
    // Replace a few front-rank instances with independent skeletons at
    // the actual reports. Leave the real return-fire files untouched.
    if(salvo?.length){
      const rank=batches[0],count=Math.min(n,salvo.length);
      for(let j=0;j<count;j++){
        const i=Math.round((j+1)*(n+3)/(count+1));
        const man=F.build(T,d.kind,d.variant,1,false);
        man.mesh.name='carbine-casualty';man.mesh.visible=false;
        group.add(man.mesh);
        rank.places[i].hit={man,at:salvo[j],spin:j%2?.81:-.72};
      }
    }
    return {group,batches,stations,matrix,tilt:new T.Matrix4(),edge,scale:frontage(n).scale};
  }

  function dressSquare(b,pose,floor,fall,ratio){
    const {weight,brace,steps,time}=pose;
    const form=ease((weight-.27)/.71);
    const opacity=ease((weight-.19)/.55)*(1-fall);
    b.group.scale.setScalar(ratio);
    b.group.visible=opacity>0;
    if(!b.group.visible)return;
    for(const {role,sample,mesh,places} of b.batches){
      const outer=role==='bayonets',support=role==='support';
      const actor=sample.actors[0];
      actor.phase=time*11+(outer?0:support?1.4:2.45);
      F.pose(sample,actor,[0,0,0],{
        ready:outer?1:support?form:0,walk:steps*(outer?1-brace:1)*.64,
        crouch:outer?brace:0,groundArms:outer?brace:0,brace:support?brace:0,
        aim:0,recoil:0,load:0,fall
      });
      sample.commit();
      let visible=0;
      for(const p of places){
        if(p.hit){
          const {man,at,spin}=p.hit,elapsed=time-at;
          man.mesh.visible=elapsed>=0&&opacity>.01;
          if(elapsed>=0){
            // The fallen file stays on the ground, even when the surviving
            // files break and run. Release the musket independently.
            const person=man.actors[0],ground=(x,z)=>floor(x*ratio,z*ratio)/ratio;
            if(!p.hit.path){
              F.pose(man,person,[p.x,ground(p.x,p.z),p.z],{
                ready:1,walk:0,crouch:brace,groundArms:brace,aim:0,recoil:0,load:0,fall:0
              });
              p.hit.path={base:F.snapshot(person),dir:[.92,0,.392*Math.sign(spin)],spin,force:10};
            }
            const phase=sat(elapsed/(.64+.04*spin));
            if(p.hit.phase!==phase){
              F.collapse(man,person,p.hit.path,phase,ground);
              man.commit();p.hit.phase=phase;
            }
            man.mesh.material.transparent=true;man.mesh.material.opacity=opacity;
            man.mesh.castShadow=opacity>.5;
            continue;
          }
        }
        // The leading files face the charge; the flank sections wheel
        // out and the files closing the rear make an about-face.
        const h=angle(0,p.heading);
        const x=p.x*(.61+form*.39),z=p.z*(.83+form*.17);
        const path=pose.breach>0?rout(x,z,pose.breach,b.edge):null;
        const sx=path?.x??x,sz=path?.z??z;
        b.matrix.makeRotationY(h*(.34+.66*form)+(path?.turn??0));
        if(path)b.matrix.multiply(b.tilt.makeRotationZ(path.drop*(.46+Math.abs(h)*.12)));
        b.matrix.setPosition(sx,floor(sx*ratio,sz*ratio)/ratio,sz);
        mesh.setMatrixAt(visible++,b.matrix);
      }
      mesh.count=visible;mesh.instanceMatrix.needsUpdate=true;
      const transparent=opacity<1;
      if(mesh.material.transparent!==transparent){
        mesh.material.transparent=transparent;
        mesh.material.needsUpdate=true;
      }
      mesh.material.opacity=opacity;
      mesh.castShadow=opacity>.58;
    }
  }

  function releaseSquare(d,discard){
    for(const {mesh} of d.square.batches)mesh.dispose();
    discard(d.square.group);
    d.square=null;
    d.unit.scale.setScalar(d.scale);
  }

  // A single company dresses on its front-right file; the others
  // dress on their rear-right file. Keep the standard at the other end.
  function yardPost(slot,i,count,line){
    if(slot.piece)return {x:-15,z:((count-1)/2-i)*39};
    const x=slot.front?(line?6:26):(line?-27:-9);
    if(count===3)return {x,z:slot.front?(slot.lateral-1)*18:18};
    return {x,z:slot.lateral*(slot.front&&count===5?36:18)};
  }
  function place(slot,i,d,file,guard,line){
    const at=guard?yardPost(slot,i,d.slots.length,line):slot;
    const x=slot.x+(at.x-slot.x)*guard,z=slot.z+(at.z-slot.z)*guard;
    if(slot.piece||!file)return {x,z};
    return layout({x,z,file:slot.file},file);
  }
  // The street plan is in world coordinates. Keep the existing rig and
  // blend each man back into his formation slot only after clearing the gate.
  function streetPose(column,x,y,z,yaw,size){
    const c=Math.cos(yaw),s=Math.sin(yaw),w=column.weight;
    return (i,actor,sx,h,sz,facing,walk,distance)=>{
      const p=column.people[i],dx=p.x-x,dz=p.z-z;
      const u=sx+((dx*c-dz*s)/size-sx)*w,v=sz+((dx*s+dz*c)/size-sz)*w;
      const wx=x+size*(u*c+v*s),wz=z+size*(v*c-u*s);
      // A stationary file must not march just because the leader is turning.
      if(w===1)distance=Math.abs(p.travel-(actor.streetTravel??p.travel))/size;
      else if(actor.streetX!=null)distance=Math.hypot(wx-actor.streetX,wz-actor.streetZ)/size;
      actor.streetTravel=p.travel;actor.streetX=wx;actor.streetZ=wz;
      return {x:u,y:h+((p.y-y)/size-h)*w,z:v,facing:facing+angle(yaw+facing,p.yaw)*w,
        walk:walk+(p.walk-walk)*w,distance};
    };
  }
  function colours(T,d,amount,line,floor,time,walk,file,shock,st,u,street){
    if(amount<=0){
      if(d.colours)d.colours.root.visible=false;
      return;
    }
    if(!d.colours){
      // This is the same standard and independent hand rig as the drill.
      // It is decorative; it never changes the musket count or hit schedule.
      const nation=['gb','es','common','pu','us','fr','ru','au','tk'][d.variant];
      const faction=st.factions?.find(f=>f.id===u.owner);
      const flag=WatchFoot(T,{role:'flag',nation,faction});
      const rig=flag.root.children[0];
      flag.root.rotation.y=-rig.rotation.y;
      flag.root.scale.setScalar(1/rig.scale.x);
      flag.root.name='garrison-colours';
      d.unit.add(flag.root);
      d.colours=flag;
    }
    const {root,update}=d.colours;
    const rest=d.kind===5?-50:line?-27:-9;
    // Trail the last musket in the lane. Return to the flank as the rank opens.
    const x=file?rest+(d.slots.at(-1).file-33-rest)*file:rest;
    const z=(d.kind===5?-18:d.slots.length===3?-18:-54)*(1-file);
    root.visible=true;
    const mark=street?.(0,d.colours,x,floor(x,z),z,0,walk,0);
    root.rotation.y=-root.children[0].rotation.y+(mark?.facing??0);
    if(mark){
      root.position.set(mark.x,mark.y,mark.z);
      const flag=d.colours;
      flag.distance=(flag.distance??0)+mark.distance;
    }else root.position.set(x,floor(x,z),z);
    root.traverse(m=>{
      if(!m.isMesh)return;
      m.material.transparent=amount<1;m.material.opacity=amount;
      m.castShadow=amount>.54;
    });
    update({time:time*.001,travel:mark?d.colours.distance/root.scale.x:time*.008,
      walk:mark?.walk??walk,cover:shock});
  }
  // One officer accompanies the file on the march, steps into the
  // centre of a square and never contributes a musket or an extra hit.
  function command(d,floor,file,walk,square,action,fall,step,turn,order,guard,line,shock,street,practice,scout){
    const team=d.officer,a=team.actors[0],n=d.slots.length;
    const weight=square?.weight??0;
    const cover=action?.weight??0;
    const work=!!action?.building;
    const gun=d.kind===5,flank=gun||n===3?0:Math.ceil(n/2);
    let {x,z}=place(d.slots[flank],flank,d,file,guard,line);
    if(gun&&n>2){
      // The larger carriage sections occupy the entire first rank.
      x=-56+6*guard;z=45-8*guard;
    }else z+=gun?40:34+2*guard;
    if(guard&&file&&!gun){
      const lead=guard*file;
      x+=(d.slots[0].file+32-x)*lead;
      z*=1-lead;
    }
    if(action){
      if(work){
        const w=pulse(action.t,0,.45,2.28,2.7);
        x+=(-44-x)*w;z+=(24-z)*w;
        order=pulse(action.t,.03,.31,.57,1.01)+pulse(action.t,1.78,2.09,2.24,2.65);
      }else{
        x+=(-29-x)*cover;z+=((gun?30:40)-z)*cover;
        order=pulse(action.t,0,.21,.27,.49);
      }
    }
    if(scout){
      // The officer directs the relief behind the right wing.
      x+=(-62-x)*scout.weight;
      z+=(40-z)*scout.weight;
      order=scout.order;walk=Math.max(walk,scout.walk);
    }
    x*=1-weight;z*=1-weight;
    if(square&&d.square){
      // Step behind the nearest musket before cutting across to the centre.
      // The front-rank officer needs more room than the rear-rank officer.
      x-=(n===3?13:6)*4*weight*(1-weight);
      order=pulse(square.time,.14,.47,.89,1.21);
      if(square.breach>0){
        const path=rout(x,z,square.breach,d.square.edge);
        x=path.x;z=path.z;
      }
    }
    const distance=Math.hypot(step+x-(a.x??x)+turn*z,z-(a.z??z)-turn*x);
    const stride=Math.max(walk,square?.steps||0,action?.steps||0);
    // The officer looks down the line, signals the cadence with his
    // sabre, then gives distinct orders to level and recover arms.
    let inspect=0;
    if(practice!=null){
      inspect=pulse(practice,0,.075,.274,.411)+pulse(practice,.762,.827,.88,.987);
      order=pulse(practice,.014,.097,.139,.237)+pulse(practice,.36,.479,.625,.708)+
        pulse(practice,.72,.775,.808,.922);
    }
    const mark=street?.(1,a,x,floor(x,z),z,0,stride,distance);
    a.phase+=tau*(mark?.distance??distance)/F.stride;
    a.x=mark?.x??x;a.z=mark?.z??z;
    F.pose(team,a,[a.x,mark?.y??floor(x,z),a.z],{
      ready:0,walk:mark?.walk??stride,facing:(mark?.facing??0)+.285*inspect,fall,aim:0,load:0,recoil:0,order,inspect,
      crouch:Math.max(.64*cover*(1-weight),.68*shock),cover:Math.max(.42*cover*(1-weight),shock)
    });
    team.commit();
  }

  // The shooting files remain the same actors. Only a working party
  // needs a mesh with spades, mauls and bags in addition to the musket.
  function detail(T,d,building,discard){
    if(building&&!d.party){
      d.party=F.build(T,d.kind,d.variant,d.slots.length,false,true);
      d.unit.add(d.party.mesh);d.squad.mesh.visible=false;
    }else if(!building&&d.party){
      discard(d.party.mesh);d.party=null;d.squad.mesh.visible=true;
    }
  }

  // Local X points over the parapet. Keep the two files interleaved,
  // with room for the back rank to fire over the crouching front rank.
  function braceAtWork(kind,slot,scale,i,n){
    const mg=!!slot.piece;
    const side=mg?1-i*2/(n-1):slot.lateral;
    const flank=side*(mg?14:slot.front?17:8.5);
    const edge=kind==='trench'?13.4:kind==='bunker'?10.7:9.8;
    const line=edge-.012*flank*flank;
    const offset=mg?line-29*scale-3.9:slot.front?line:line-9.2;
    return {x:(offset+5)/scale,z:flank/scale};
  }

  function uniform(ready,owner){
    const local=nations.findIndex(n=>ready.includes(n));
    // The machine gun library shares the armoured car atlas. Its country
    // codes are numbered 160–168, in a different order to the foot sprites.
    const gunVariant=[0,2,1,3,6,5,4,7,8][parseInt(ready,10)-160];
    return local>=0?local:gunVariant??Math.max(0,countries.indexOf(owner));
  }

  function formation(T,profile,kind,key,owner){
    const g=new T.Group(),unit=new T.Group(),mg=kind===5;
    const grade=Number(profile.grade),count=grade+(mg?2:3);
    const variant=uniform(profile.motions.ready,owner);
    const scale=mg?(grade ? .345:.385):[.394,.372,.36][grade];
    const officer=F.build(T,mg?1:kind,variant,1,'command');
    officer.mesh.name='commanding-officer';
    const squad=F.build(T,kind,variant,count,false);
    const slots=[];
    for(let i=0;i<count;i++){
      const rank=(count-1)*.5-i;
      if(mg){
        const piece=GloryMitrailleuse.build(T);
        unit.add(piece);slots.push({x:-29+rank*12,z:rank*49,piece});
      }else{
        slots.push(station(count,i,kind));
      }
      // Pick one marching foot for the rank, with looser spacing for skirmishers.
      squad.actors[i].phase=kind===2?i*1.88:kind===0?i*.46:i*.12;
    }
    unit.scale.setScalar(scale);unit.add(squad.mesh,officer.mesh);g.add(unit);
    g.name=profile.library.slice(5);
    g.userData={unit,officer,key,squad,slots,scale,kind,variant,ready:0};
    return g;
  }

  function isThrow(g,target){
    return !!g&&[3,4].includes(g.userData.kind)&&target?.category==='fort';
  }
  // The original rates and delays are already incorporated in segment
  // endpoints. Use the per-soldier sound cues even for simultaneous volleys.
  function drill(d,fire,time,i){
    const elapsed=(time-fire.started-fire.delay)*fire.speed*.001;
    const {segments,speed}=fire;
    const first=segments[0].end*speed*.001;
    const last=segments.at(-1),finish=last.start*speed*.001,end=last.end*speed*.001;
    const ready=(d.fromReady+(1-d.fromReady)*ease((time-fire.started)*speed/230))*
      (1-ease((elapsed-finish)/Math.max(.01,end-finish)));
    if(fire.skirmish)return GlorySkirmish.drill(d,fire,i,elapsed,ready,finish,end);
    if(fire.throwing){
      const flight=.57+.045*(d.slots.length-1-i);
      const hit=(fire.impact-fire.delay)*speed*.001;
      const t=elapsed-hit+flight;
      return {ready,aim:0,recoil:0,load:0,throwTime:t,flight,volley:fire};
    }
    const shots=d.shots,shot=shots[Math.min(i,shots.length-1)]??first*.7;
    const dt=elapsed-shot;
    const aim=pulse(dt,-Math.min(.57,shot),-.165,.096,.34);
    const recoil=d.kind===5?pulse(dt,0,.04,.44,.61)*(.61+.39*Math.sin(54*dt)):
      pulse(dt,-.006,.046,.069,.254);
    const start=Math.max(first,shot+.23);
    const load=finish>start?sat((elapsed-start)/(finish-start)):0;
    return {ready,aim,recoil,load};
  }

  // A dry exercise owns no combat event or weapon timeline. Phase is
  // absolute so a dropped frame cannot leave a file a step behind.
  function exercise(d,i,t){
    const piece=d.kind===5;
    const q=t-.009*i;
    const work=pulse(q,0,.098,.851,.96);
    const present=pulse(q,.404,.509,.7,.812);
    const ready=d.ready*(1-work)+present;
    const aim=pulse(q,.492,.595,.676,.779);
    const pose={ready,aim,load:0,recoil:0,present:pulse(q,.343,.409,.421,.492)};
    if(piece){
      // Check elevation at the two limits and lay the cluster on a
      // horizontal mark. The hands follow the handles on the receiver.
      pose.elevation=.248*pulse(q,.092,.223,.25,.382)-.105*pulse(q,.248,.387,.411,.553)
        +.142*pulse(q,.682,.782,.797,.912);
      pose.handle=work;
    }else{
      pose.mark=pulse(q,.085,.134,.362,.41);
      pose.cadence=tau*(q-.085)/.1625;
    }
    return pose;
  }

  function muzzle(g,i){
    const {unit,squad,slots}=g.userData;
    const piece=slots[i]?.piece;
    if(piece)return piece.localToWorld(piece.userData.muzzle.clone());
    const actor=squad.actors[i];
    if(actor)return unit.localToWorld(actor.muzzle.clone());
  }

  // Resolve the impact in formation coordinates once. The men fall from
  // their last stance even when the counterfire or cover clock expires.
  function losses(g,death){
    const d=g.userData,c=Math.cos(g.rotation.y),s=Math.sin(g.rotation.y);
    const {kind,dx=-1,dz=0,seed=0}=death;
    const blast=kind==='shell',cut=kind==='blade',burn=kind==='fire',spent=kind==='attrition';
    const direction=Math.atan2(dx*s+dz*c,dx*c-dz*s);
    const team=d.party||d.squad;
    const members=[];
    function add(group,actor,i,slot){
      const seed0=(seed+i*.61803398875)%1;
      const spin=(seed0<.5?-1:1)*(.58+.42*Math.abs(2*seed0-1));
      const officer=group===d.officer;
      const flank=slot?.z||spin;
      const scatter=officer ? .93:cut ? .63:blast ? .4:.24;
      const a=spent ? .64*spin:direction+Math.sign(flank)*scatter*Math.cos(direction)+spin*.31;
      const dir=[Math.cos(a),0,Math.sin(a)];
      const force=(spent?9:blast?31:burn?14:cut?19:13)*(.86+.24*seed0)*(officer ? .74:1);
      const delay=(officer ? .107:slot?.front===false ? .063:.001)+seed0*(blast ? .046:.093);
      const span=(spent ? .76:burn ? .7:blast ? .54:.58)-seed0*.058;
      const piece=slot?.piece;
      const path={base:F.snapshot(actor),blast,cut,burn,spent,spin,dir,force,piece:piece?.position.clone()};
      members.push({group,actor,path,piece,delay,span});
    }
    for(const [i,actor] of team.actors.entries())add(team,actor,i,d.slots[i]);
    add(d.officer,d.officer.actors[0],d.slots.length);
    return {death,members,team};
  }
  function collapse(g,death,time,height){
    const d=g.userData;
    if(d.loss?.death!==death)d.loss=losses(g,death);
    const {members,team}=d.loss;
    const size=g.scale.x*d.unit.scale.x,c=Math.cos(g.rotation.y),s=Math.sin(g.rotation.y);
    const {x,y,z}=g.position;
    const floor=(u,v)=>(height(x+size*(u*c+v*s),z+size*(v*c-u*s))-y)/size;
    const p=sat((time-death.started)/death.duration);
    for(const {group,actor,path,piece,span,delay} of members){
      const t=sat((p-delay)/span);
      if(!t)continue;
      F.collapse(group,actor,path,t,floor);
      if(piece)GloryMitrailleuse.disable(piece,path,t);
    }
    team.commit();d.officer.commit();
    fade(g,ease((p-.785)/.215));
  }

  function fade(g,fall){
    const d=g.userData;
    if(fall===(d.fall||0))return;
    g.traverse(m=>{if(!m.isMesh||m.isInstancedMesh)return;
      if(m.material.transparent!==(fall>0)){m.material.transparent=fall>0;m.material.needsUpdate=true;}
      m.material.opacity=1-fall;m.castShadow=fall<.65;
    });
    d.fall=fall;g.visible=fall<1;
  }

  function create(T,scene,height,discard,berth){
    const models=new Map(),reduce=matchMedia('(prefers-reduced-motion: reduce)');
    function retire(g){
      if(g.userData.square)releaseSquare(g.userData,discard);
      discard(g);
    }
    let moving=false;
    function hit(target,attacker,damage,time,speed){
      const d=models.get(target?.id)?.userData;
      if(!d||!attacker||!(damage>0)||d.loss||d.routed||reduce.matches)return;
      if(attacker.category==='cavalry'&&!attacker.profile?.includes('guards_cavalry'))return;
      const shell=['artillery','fort','naval'].includes(attacker.category)||attacker.profile?.includes('armored_car');
      d.impact={time,speed:speed||1,strength:shell?1:.59};
      moving=true;
    }
    function sync(st,motions,facings,time,combat,deaths,garrisons,posts,training){
      const seen=new Set(),charges=new Map();
      for(const f of combat?.values()||[]){
        if(f.charge?.targetId!=null)charges.set(f.charge.targetId,f);
      }
      let dirty=false;moving=false;
      for(const u of st.units){
        if(u.category!=='infantry'||u.constructionTurns||u.layer==='air')continue;
        const motion=motions.get(u.id),path=motion?.path;
        const p=motion?B.pose(motion,st.width,time):B.point(u.cell,st.width);
        const cell=p.cell??u.cell;
        if(st.cells[cell]?.sea)continue;
        const profile=visualProfile(u,st),kind=librariesByKind.indexOf(profile?.library);
        if(kind<0||!profile.motions?.ready||kind===5&&profile.unitIndex!==5)continue;
        const lib=libraries.get(profile.library);
        if(!lib)battlefield.requestLibrary(profile.library);
        const key=u.owner+'/'+profile.library+'/'+profile.motions.ready;
        seen.add(u.id);
        let g=models.get(u.id);
        if(g&&g.userData.key!==key){retire(g);g=null;}
        if(!g){
          g=formation(T,profile,kind,key,u.owner.split('.').at(-1));
          g.rotation.y=(facings.get(u.id)??(u.facing===0?-1:1))<0?Math.PI+.095:.095;
          scene.add(g);models.set(u.id,g);
        }
        const d=g.userData,fire=combat?.get(u.id),death=deaths?.get(u.id);
        // A mounted breakthrough has its own wave of broken files.
        // Never replace it with a second collapse when the horses return.
        if(death&&d.placed&&!charges.get(u.id)?.charge?.breakthrough){
          if(d.colours)d.colours.root.visible=false;
          if(d.routed){
            if(d.square)releaseSquare(d,discard);
            fade(g,1);
          }else if(!d.square)collapse(g,death,time,height);
          else releaseSquare(d,discard);
          moving=dirty=d.wasBusy=true;
          continue;
        }
        if(!death){
          if(d.loss)for(const slot of d.slots)if(slot.piece)GloryMitrailleuse.restore(slot.piece);
          d.loss=null;d.routed=false;
        }
        let fall=0;
        const pos={x:p.x,z:p.y,scale:1};
        const court=berth(st,p,motion,garrisons,pos,'foot',u);
        const post=!motion&&posts?.get(cell);
        const action=post?.action?.id===u.id?post.action:null;
        const building=!!action?.building;
        if(post){
          const front=post.group.rotation.y;
          const enter=building?ease(action.t/.32):1;
          pos.x=p.x+(post.x-5*Math.sin(front)-p.x)*enter;
          pos.z=p.y+(post.z-5*Math.cos(front)-p.y)*enter;
          pos.scale=1+(post.scale-1)*enter;
        }
        const guard=post?0:court?.blend??0,line=!!court?.line;
        const {x,z,scale}=pos,ground=height(x,z),y=guard?ground+(court.y-ground)*guard:ground;
        const gate=!post&&!motion&&!fire?court?.walk??0:0;
        const exiting=gate>0||guard>0&&guard<1&&d.placed&&guard!==d.guard;
        const impact=d.impact;
        const age=impact?(time-impact.time)*impact.speed*.001:1;
        if(age>.57||motion||death||action||charges.has(u.id))d.impact=null;
        if(d.impact)moving=true;
        const shelter=fire||motion||post?0:pos.cover||0;
        const shock=Math.max(shelter,d.impact?impact.strength*pulse(age,0,.123,.188,.49):0);
        let yaw=g.rotation.y,walk=0,step=0,turn=0;
        const selected=battlefield.motionSelection?.id===u.id&&guard<.02;
        const active=fire?.aim&&fire.segments?.length;
        const incoming=!motion&&charges.get(u.id);
        const threat=kind!==5?incoming:null;
        const crewHit=kind===5&&incoming?.charge?.salvo?.[0];
        const elapsed=Number.isFinite(crewHit)?(time-incoming.started)*incoming.speed*.001-crewHit:-1;
        const crewDown=elapsed>=0&&elapsed<1.68;
        if(!crewDown)d.crewLoss=null;
        else moving=true;
        const leavingSquare=d.threat&&!threat;
        let square=null,file=0,rise=0;
        if(threat){
          if(d.threat!==threat){
            d.facingBefore=yaw;
            d.threat=threat;
          }
          square=defense(threat,time);
          if(square.breach!=null){
            fall=ease((square.breach-.49)/.73);
            if(square.breach>0)d.routed=true;
          }
          moving=true;
        }else d.threat=null;
        if(active){
          if(d.fire!==fire){
            d.fire=fire;d.before=yaw;d.fromReady=d.ready;
            d.shots=(effects.data.timelines[fire.timeline]||[]).map(e=>Number(e.at));
            battlefield.unitMotions.set(u.id,{action:'ready',playing:false});
          }
          const target=-Math.atan2(fire.aim.y-z,fire.aim.x-x);
          yaw=d.before+angle(d.before,target)*ease((time-fire.started)*fire.speed/315);
          d.ready=drill(d,fire,time,0).ready;
          moving=true;
        }else if(path?.length>1){
          if(d.motion!==motion){d.motion=motion;d.startYaw=yaw;d.moveReady=d.ready;}
          const progress=Math.max(0,(time-motion.started)/motion.stepMs);
          const n=path.length-1;
          if(kind===5)walk=pulse(progress,.07,.25,n-.19,n);
          else ({file,walk,rise}=march(progress,n));
          yaw=GloryBatteries.course(motion,st.width,time,d.startYaw);
          if(d.placed){
            step=Math.hypot(x-g.position.x,z-g.position.z)/(d.scale*scale);
            turn=angle(g.rotation.y,yaw);
          }
          // A move can finish without a selection (AI or a cleared order).
          // Do not dip back to one knee on the last unselected step.
          const aimAfterMove=kind===5||progress<n*.5?d.moveReady:Number(selected);
          d.ready=aimAfterMove*(1-walk);
          moving=true;
        }else{
          if(lib&&battlefield.unitMotions.has(u.id))
            battlefield.motionPose(u,profile,lib,facings.get(u.id)??1,time,false);
          if(d.selected!==selected||d.motion||d.fire){
            d.startReady=d.ready;d.selectionAt=time;
            const name=selected?profile.motions.ready:profile.motions.undoready;
            d.duration=1000*(lib?.byName.get(name)?.duration||(selected?14:10))/(lib?.fps||24);
            d.duration=Math.min(860,d.duration);
          }
          const r=ease((time-(d.selectionAt??time))/Math.max(1,d.duration||1));
          d.ready=(d.startReady||0)*(1-r)+(selected?1:0)*r;
          if(r<1)moving=true;
        }
        if(square){
          const dir=-Math.atan2(threat.charge.source.y-z,threat.charge.source.x-x);
          yaw=d.facingBefore+angle(d.facingBefore,dir)*square.pivot;
        }
        if(post){
          const dir=post.group.rotation.y-Math.PI/2;
          if(building){
            if(!d.party)d.fromWork=yaw;
            yaw=d.fromWork+angle(d.fromWork,dir)*ease(action.t/.32);
            d.ready=0;
          }else if(action){
            d.guardFire=fire;
            yaw=dir;
          }else if(fire&&d.guardFire===fire){
            // The final reload can outlast the turn back into cover.
            yaw=dir;
          }else if(!active&&!square){
            if(d.motion||d.fire||!d.placed){
              d.alignFrom=d.placed?g.rotation.y:dir;
              d.alignAt=time;
            }
            const blend=ease((time-(d.alignAt??0))/325);
            yaw=blend<1&&d.alignFrom!=null?d.alignFrom+angle(d.alignFrom,dir)*blend:dir;
            if(blend<1)moving=true;
          }
        }
        if(court&&!post&&!active&&!square){
          const yard=court.angle-Math.PI/2;
          const facing=facings.get(u.id)??(u.facing===0?-1:1);
          const field=motion?yaw:facing<0?Math.PI+.095:.095;
          const route=!motion&&court.yaw!=null;
          yaw=route?court.yaw:field+angle(field,yard)*guard;
          if(!motion&&(d.motion||d.fire||leavingSquare)){
            d.reformFrom=g.rotation.y;d.reformAt=time;
          }
          if(guard===1)d.ready=0;
          if(route)d.reformAt=null;
          if(!route&&!motion&&guard<1&&d.reformAt!=null){
            // Coming out of a counter-attack, turn the rank back to the
            // street instead of jumping to the unit's stored heading.
            const t=ease((time-d.reformAt)/280);
            yaw=d.reformFrom+angle(d.reformFrom,yaw)*t;
            if(t<1)moving=true;
            else d.reformAt=null;
          }
          if(exiting&&!motion&&d.placed){
            step=Math.hypot(x-g.position.x,z-g.position.z)/(scale*d.scale);
            turn=angle(g.rotation.y,yaw);
            walk=court.walk??4*guard*(1-guard);
            // Pass through the doorway in file, then advance abreast.
            // A walking front rank waits until the halt before kneeling.
            if(kind!==5)file=court.file??ease((guard-.35)/.54)*walk;
            rise=ease(walk*3);
          }
        }
        if(!motion)d.motion=null;
        if(!fire){d.fire=null;d.guardFire=null;}
        const engaged=!!(motion||fire||death||square||action||d.impact||crewDown||shelter);
        const column=kind!==5&&!active&&!square&&!post&&court?.column?.people.length===d.slots.length+2?
          court.column:null;
        const practice=engaged||exiting?null:training?.pose(u.id);
        const busy=engaged||exiting||practice!=null||d.streetWeight!==(column?.weight??0);
        d.streetWeight=column?.weight??0;
        if(action||practice!=null)moving=true;
        const present=practice==null&&selected&&!engaged&&d.startReady<.35;
        const t=(time-d.selectionAt)*.001;
        const drillActive=present&&t<.85;
        d.selected=selected;
        if(!busy&&!drillActive&&!d.wasBusy&&d.drawReady===d.ready&&d.placed&&d.guard===guard&&d.line===line&&
           x===g.position.x&&z===g.position.z&&y===g.position.y&&scale===g.scale.x&&yaw===g.rotation.y)continue;
        d.guard=guard;d.line=line;d.onGate=gate>0;
        d.drawReady=d.ready;d.wasBusy=busy||drillActive;d.placed=true;
        g.position.set(x,y,z);g.rotation.y=yaw;g.scale.setScalar(scale);
        const w=square?.weight??0;
        if(w>0)d.square??=battalion(T,d,threat.charge.salvo);
        else if(d.square)releaseSquare(d,discard);
        const compact=kind===5?(line?.176:.234):line?.25:.276;
        const duty=guard*(1-w);
        let local=d.scale+(compact-d.scale)*duty+(d.square?d.square.scale-d.scale:0)*w;
        // WatchFoot uses 0.061 map units per model unit before scaling.
        if(column?.people[2].scale)local+=(.061*column.people[2].scale/scale-local)*(motion?column.weight:guard);
        d.unit.scale.setScalar(local);
        const size=scale*local,cos=Math.cos(yaw),sin=Math.sin(yaw);
        const floor=(sx,sz)=>guard===1?0:
          (height(x+size*(cos*sx+sin*sz),z+size*(cos*sz-sin*sx))-ground)*(1-guard)/size;
        const ratio=d.square?d.square.scale/local:1;
        if(d.square)dressSquare(d.square,square,floor,fall,ratio);
        detail(T,d,building,discard);
        const detailTeam=d.party||d.squad;
        const order=drillActive?pulse(t,0,.27,.43,.79):active?
          pulse((time-fire.started)*fire.speed*.001,0,.34,.65,.92):0;
        const street=d.streetWeight>0?streetPose(column,x,y,z,yaw,size):null;
        colours(T,d,Math.max(d.streetWeight,ease((duty-.56)/.34)),line,floor,time,walk,file,shock,st,u,street);
        // Firing from a parapet keeps the two beats but stays behind cover.
        const scout=active&&fire.skirmish&&!action&&!square&&GlorySkirmish.officer(fire,time);
        command(d,floor,file,walk,square,action,fall,step,turn,order,duty,line,shock,street,practice,scout);
        const goal=fire?.throwing?[
          ((fire.aim.x-x)*cos-(fire.aim.y-z)*sin)/size,
          (height(fire.aim.x,fire.aim.y)-y+4)/size,
          ((fire.aim.x-x)*sin+(fire.aim.y-z)*cos)/size
        ]:null;

        for(const [i,slot] of d.slots.entries()){
          const actor=d.squad.actors[i];
          const pose=active?drill(d,fire,time,i):practice!=null?exercise(d,i,practice):{
            ready:d.ready,aim:0,load:0,recoil:0,
            present:drillActive?pulse(t-i*.038,0,.25,.302,.645):0
          };
          let {x:sx,z:sz}=place(slot,i,d,file,duty,line);
          let crouch=slot.front?pose.ready*(1-rise):0;
          let facing=0,brace=0,stride=walk;
          if(scout){
            const s=pose.scout;
            sx+=(s.x-sx)*s.spread;sz+=(s.z-sz)*s.spread;
            crouch+=(s.crouch-crouch)*s.spread;
            stride=Math.max(walk,s.walk);
            const distance=Math.hypot(fire.aim.x-x,fire.aim.y-z)/size;
            facing=s.turn+Math.atan2(sz,Math.max(75,distance-sx))*pose.aim;
          }
          if(d.square){
            const mark=d.square.stations[i];
            sx+=(mark.x*ratio-sx)*w;sz+=(mark.z*ratio-sz)*w;
            crouch*=1-ease(w*2.2);
            pose.ready+=(1-pose.ready)*w;
            // Only the standing files on this face use the real salvo
            // clock. The kneeling rank keeps its butts planted throughout.
            brace=square.brace*(1-pulse(pose.load,.005,.12,.82,.99));
            stride=square.steps*.64;
            if(square.breach>0){
              const path=rout(sx,sz,square.breach,d.square.edge);
              sx=path.x;sz=path.z;facing=path.turn;
              const stop=1-ease(square.breach/.21);
              pose.aim*=stop;pose.recoil*=stop;pose.load*=stop;
            }
          }
          if(action&&!d.square){
            if(building&&action.workers){
              const site=action.workers[i];
              const t=action.t;
              const move=pulse(t,0,.37,2.35,2.7);
              sx+=((site.z+5)/size-sx)*move;
              sz+=(-site.x/size-sz)*move;
              pose.work={type:site.type,t,index:i,side:site.side,weight:pulse(t,.14,.41,2.28,2.59)};
            }else if(!building){
              const mark=braceAtWork(post.kind,slot,size,i,d.slots.length);
              const v=action.weight;
              sx+=(mark.x-sx)*v;sz+=(mark.z-sz)*v;
              const flinch=pulse(action.t-action.impact,-.112,.045,.145,.32);
              // The second file rises to fire, the front one fires kneeling.
              pose.cover=v*(slot.front||slot.piece?1:.66+.34*flinch)*(1-pose.aim);
              crouch+=((slot.front ? .96:.2)-crouch)*v;
              pose.ready+=(1-pose.ready)*v;
            }
            stride=action.steps;
          }
          if(d.impact&&pose.throwTime==null){
            // Stagger flinches slightly across the rank, releasing the
            // weapon before the real counter-volley reaches its aim pose.
            const t=age-i*.016;
            const duck=impact.strength*pulse(t,0,.15,.231,.493)*(1-pose.aim);
            pose.cover=Math.max(pose.cover||0,duck);
            pose.recoil+=impact.strength*pulse(t,0,.071,.082,.24)*(1-pose.aim);
          }
          const swivel=angle(actor.heading??yaw,yaw);
          actor.heading=yaw;
          if(!street&&!slot.piece&&(motion||gate)&&file>.05){
            // Face into the lateral step while the file closes or opens.
            facing=-Math.atan2((sz-(actor.z??sz)),Math.max(.75,step+sx-(actor.x??sx)))*walk*.77;
          }
          let h=floor(sx,sz);
          const dx=sx-(actor.x??sx),dz=sz-(actor.z??sz);
          let dist=Math.hypot(step+dx+swivel*sz,dz-swivel*sx);
          if(street){
            // Street +Z and squad +X have opposing lateral axes.
            const n=d.slots.length,front=Math.ceil(n/2);
            const j=front-1-i+(slot.front?0:n);
            ({x:sx,y:h,z:sz,facing,walk:stride,distance:dist}=
              street(j+2,actor,sx,h,sz,facing,stride,dist));
            crouch*=1-d.streetWeight;
          }
          if(shelter){
            // Keep feet in their street slots. Fold both ranks, in a short
            // ripple, only after blending out the normal courtyard drill.
            const delay=(i%3)*.062;
            const low=ease((shelter-delay)/(1-delay));
            crouch=Math.max(crouch,low);
            pose.cover=Math.max(pose.cover||0,low);
          }
          actor.x=sx;actor.z=sz;actor.facing=facing;
          actor.phase+=tau*dist/F.stride;
          if(slot.piece){
            slot.roll=(slot.roll||0)+(step+turn*sz)/18;
            const park=building?pulse(action.t,0,.35,2.39,2.7):0;
            const px=sx+29+(-32-sx-29)*park,pz=sz+(slot.z-sz)*park;
            slot.piece.position.set(px,floor(px,pz),pz);
            GloryMitrailleuse.pose(slot.piece,slot.roll,pose.recoil,pose.elevation);
          }
          const person=detailTeam.actors[i];person.phase=actor.phase;
          F.pose(detailTeam,person,[sx,h,sz],{...pose,walk:pose.mark??stride,fall,goal,brace,crouch,facing});
          if(slot.piece&&i===d.slots.length-1&&crewDown){
            d.crewLoss??={base:F.snapshot(person),dir:[-.8,0,-.6],spin:-.7,force:12};
            F.collapse(detailTeam,person,d.crewLoss,pulse(elapsed,0,.64,.94,1.68),floor);
          }
        }
        detailTeam.commit();
        fade(g,fall);
        if(drillActive||death)moving=true;
        dirty=true;
      }
      for(const [id,g] of models)if(!seen.has(id)){retire(g);models.delete(id);dirty=true;}
      return dirty;
    }
    return {models,sync,hit,get moving(){return moving;}};
  }
  return {create,uniform,frontage,muzzle,isThrow,marchProgress};
})();
