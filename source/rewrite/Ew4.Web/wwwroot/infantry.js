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
  const frontYield=(shock,breach)=>ease((shock+.22)/.42)*(breach==null?1-ease((shock-.38)/.78):1);
  function defense(fire,time){
    const {charge}=fire,t=(time-fire.started)*fire.speed*.001;
    const morale=charge.morale??0,shock=t-charge.impact;
    const breach=charge.breakthrough?shock-(charge.chase?.hit??0):null;
    const routed=morale<=-3;
    const leave=charge.lethal?charge.impact+(routed?.82:.025):charge.pursuit?charge.depart+.56:
      charge.flank?charge.flank.end+.12:charge.depart+.44;
    const ready=Math.min(morale>0?.48:.63,charge.guard&&Number.isFinite(charge.firstShot)?
      Math.max(.21,charge.firstShot):1)+GloryVolley.delay(charge);
    const forming=ease((t-.055)/(ready-.055));
    const pivot=ease(t/Math.min(.33,ready)), braceAt=ready*2/3;
    const close=pulse(t,.035,Math.min(.17,ready*.36),Math.min(.49,ready*.78),ready);
    const end=leave+(charge.lethal?.41:charge.pursuit?.94:.69);
    const recovery=breach==null?ease((t-leave)/(end-leave)):0;
    const weight=forming*(1-recovery);
    let brace=routed?0:ease((t-braceAt)/(morale>0?.31:.45));
    brace*=1-(breach==null?ease((t-leave)/((end-leave)*.53)):ease(breach/.49));
    const steps=close+(breach==null?pulse(t,leave,leave+.12,end-.13,end):pulse(breach,0,.21,.57,1));
    // Those still defending stand firm while only the exposed files give way.
    // The disordered company holds its loose files until the horses arrive.
    const retreat=morale===-2?
      ease(shock/.69)*(breach==null?1-ease((shock-(charge.chase?charge.chase.hit+.74:.78))/.91):1):
      morale===-1?frontYield(shock,breach):0;
    const flight=routed?Math.max(steps,pulse(shock,.035,.19,.69,1.34),
      .82*pulse(shock,.45,.82,2.08,2.62)):0;
    return {weight,brace,steps,breach,pivot,time:t,morale,shock,retreat,flight,chase:charge.chase,raw:charge.raw,corner:charge.corner};
  }
  const breachFade=breach=>breach==null?0:ease((breach-.49)/.73);
  const squareAlpha=(weight,fall)=>ease((weight-.19)/.55)*(1-fall);
  function residue(fire,time){
    const {weight,breach}=defense(fire,time);
    return squareAlpha(weight,breachFade(breach));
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
        // Number the two side files from the threatened face towards the rear.
        const wing=i&&openFront&&(face===1||face===3)?(face===1?i:files+1-i):0;
        stations.push({x:radius*u-z*v,z:radius*v+z*u,heading:heading+(i===0?Math.PI/4:0),wing});
      }
    }
    return stations;
  }

  function frontage(n){
    const radius=11.6+n*1.14;
    return {radius,scale:radius/(15*(n+3))};
  }

  // Work in battalion coordinates, with +X pointing towards the horses.
  // Lateral offsets keep a lane for the riders without crossing adjacent files.
  function recoilPath(p,pose,edge){
    let {x,z}=p,turn=0,drop=0;
    // React in the incoming column's frame. At a corner a rupture
    // travels down the diagonal, never through just one of the faces.
    const diagonal=!!pose.corner;
    if(diagonal)[x,z]=[(x+z)*.5,(z-x)*.5];
    const side=z<0?-1:1,lateral=Math.abs(z)/edge;
    const {morale,retreat,shock,breach}=pose;
    if(morale<=-3){
      // A small delay ripples back from the threatened face. Open the
      // lane across the front first, then run away from the passing horses.
      const t=shock-Math.max(0,.072*(.45-x/edge)+.033*lateral);
      const scatter=ease((t-.035)/.66),trail=ease((t-.37)/2.13);
      x-=edge*((.26+.06*lateral)*scatter+(1.43-.24*lateral)*trail);
      z+=side*edge*((1.02-.10*lateral)*scatter+.18*trail);
      turn=-side*(1.86*ease(t/.21)+1.12*ease((t-.37)/.61));
      if(breach>0)drop=ease((breach-.15)/.48);
    }else{
      if(morale===-2&&p.exposed){
        // The outer men turn and break into the interior. The standing
        // files fall back facing the enemy, preserving their counter-volley.
        const depth=p.escapeX??edge*(p.fleeing?.405:.174)+.078*Math.abs(z);
        x+=(depth-x)*retreat;
        z+=((p.escapeZ??z+side*Math.max(0,.165*edge-.24*Math.abs(z)))-z)*retreat;
        if(p.fleeing)turn=-side*2.58*ease(retreat*1.89);
      }else if(morale===-1){
        const yieldBy=ease((x/edge-.14)/.48)*(1-ease(lateral));
        x-=edge*.24*retreat*yieldBy;
        turn=-side*.24*retreat*yieldBy;
      }
      if(breach>0){
        // A rupture travels from the point of contact to the far face.
        // A front rank already falling back does not jump into place first.
        const hit=breach-.195*(1-x/edge);
        const open=ease(hit/.21),run=ease((hit-.06)/.63);
        // The centre yields furthest. Keep a fraction of each interval
        // instead of piling everyone up on the same edge of the lane.
        const spread=edge*.51-.2*Math.abs(z);
        x-=(.1*open+.2*run)*edge;
        z+=side*(open*spread+run*.12*edge);
        turn+=(-side*2.37-turn)*(.56*open+.44*run);
        drop=ease((hit-.11)/.56);
      }
    }
    if(diagonal)[x,z]=[x-z,x+z];
    if(pose.raw)return GloryVolley.waver(p,pose,edge,x,z,turn,drop);
    return {x,z,turn,drop};
  }

  // A separate skeleton takes over one front file at contact.
  // Integrate distance into foot phase, then sample the final running
  // pose at the sabre cue even if a fast-forward frame skipped that cue.
  function runDown(man,p,edge,t,hit,ground){
    const actor=man.actors[0],turn=ease((t-.025)/.27);
    const u=sat((t-.12)/(hit-.12)),a=.15;
    const distance=(u<a?u*u/(2*a):u-.5*a)/(1-.5*a);
    const x=p.x-1.12*edge*distance,z=p.z+(-.35*edge-p.z)*distance;
    const rise=p.upright?1:ease(t/.17);
    actor.phase=tau*Math.hypot(x-p.x,z-p.z)/F.stride;
    F.pose(man,actor,[x,ground(x,z),z],{
      ready:p.upright?0:1-turn,walk:ease((t-.07)/.19),crouch:1-rise,groundArms:1-rise,
      facing:turn*Math.atan2(.35*edge+p.z,-1.12*edge),aim:0,recoil:0,load:0,fall:0
    });
  }

  function battalion(T,d,{salvo,flank,morale=0,chase,impact,corner}){
    // The musket sits on the right shoulder. Offset the standing files
    // so their barrels pass through the gaps between the kneeling men.
    const pitch=30,stagger=8;
    const n=d.slots.length,front=pitch*(n+1)*.5,edge=front+pitch;
    const group=new T.Group(),batches=[],matrix=new T.Matrix4();
    const routed=morale<=-3;
    group.name=routed?'scattered-company':'hollow-square';
    d.unit.add(group);
    function rank(role,places,shot){
      if(!places.length)return;
      const sample=F.build(T,d.kind,d.variant,1,false);
      const mesh=new T.InstancedMesh(sample.mesh.geometry,sample.mesh.material,places.length);
      mesh.name=role;mesh.castShadow=mesh.receiveShadow=true;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.frustumCulled=false;
      group.add(mesh);
      // Share one pose between mirrored files. Use the drill's barrel flash
      // and powder, each attached to its own instance in the local square.
      if(shot!=null){
        const actor=sample.actors[0];
        F.pose(sample,actor,[0,0,0],{ready:1,aim:1,recoil:0,walk:0,crouch:0,load:0,fall:0});
        for(const p of places){
          const fx=new T.Group();
          fx.name='wing-volley';fx.matrixAutoUpdate=false;
          group.add(fx);
          p.fx=fx;p.origin=actor.muzzle.clone();
          p.fire=WatchFoot.powder(T,fx,p.wing+(p.z<0?5:0));
        }
      }
      batches.push({role,sample,mesh,places,shot});
    }
    // Keep the files in lateral order during the change of formation.
    const order=d.slots.map((_,i)=>i).sort((a,b)=>d.slots[a].z-d.slots[b].z);
    let stations;
    function casualty(p,at,spin,kind='shot'){
      const man=F.build(T,d.kind,d.variant,1,false);
      const sabre=kind==='pursuit',blade=kind==='blade';
      man.mesh.name=sabre?'pursued-infantryman':blade?'square-casualty':'carbine-casualty';
      man.mesh.visible=false;
      group.add(man.mesh);
      p.hit={man,at,spin,sabre,blade};
    }
    if(routed){
      // Never instantiate a square, kneeling line or side volley in a rout.
      const file=(i,row)=>({
        x:edge*(row*.43+.07*Math.sin(i*4+row*2)),
        z:edge*((i-(n-1)*.5)*.35+row*.053-.046),heading:0
      });
      stations=d.slots.map((_,i)=>file(order.indexOf(i),0));
      for(const row of [-1,1]){
        const places=order.map(i=>file(i,row));
        if(row===1&&chase){
          const runner=places.reduce((a,b)=>Math.abs(a.z+.22*edge)<Math.abs(b.z+.22*edge)?a:b);
          runner.x=(1-chase.advance)*edge;runner.z=-.22*edge;runner.upright=true;
          casualty(runner,impact+chase.hit,-.65,'pursuit');
        }
        rank('fugitives',places);
      }
    }else{
      // The left side of this local frame lies on the pursuer's exit arc.
      const pass=p=>!chase||p.z>-.6*edge||p.x<-.78*edge||p.x>-.08*edge;
      const frontLine=perimeter(edge,n+2).filter(pass);
      stations=d.slots.map((_,i)=>({x:front,z:(order.indexOf(i)-(n-1)*.5)*pitch+stagger}));
      if(corner){
        // The standing rank straddles the vertex. Keep the real muskets
        // nearest the charge on both faces. The remainder fires in order
        // down each side, from the vertex out, as the horses wheel away.
        const wings=[[],[]],support=[];
        for(const p of perimeter(front,n,false,stagger)){
          if(p.heading===0){p.wing=Math.round((front-p.z+stagger)/pitch);wings[0].push(p);}
          else if(p.heading===-Math.PI/2){p.wing=Math.round((front-p.x-stagger)/pitch);wings[1].push(p);}
          else support.push(p);
        }
        const armed=[];
        for(const [j,files] of wings.entries()){
          files.sort((a,b)=>a.wing-b.wing);
          const count=j?Math.floor(n/2):Math.ceil(n/2);
          const line=files.slice(0,count);
          armed.push(...(j?line:line.reverse()));
          for(const p of files.slice(count)){
            if(!flank)support.push(p);
            else rank('support',[p],flank.fire+(j?.053:0)+(p.wing-count-1)*.099);
          }
        }
        rank('support',support);
        stations=order.map(()=>null);
        order.forEach((index,j)=>stations[index]=armed[j]);
      }
      if(morale===-2){
        for(const p of frontLine)p.exposed=p.fleeing=p.x>=front&&Math.abs(p.z)<.63*edge;
        for(const p of stations)p.exposed=Math.abs(p.z)<.63*edge;
        if(chase){
          const exposed=frontLine.filter(p=>p.exposed);
          const runner=exposed.reduce((a,b)=>Math.abs(a.z+.25*edge)<Math.abs(b.z+.25*edge)?a:b);
          casualty(runner,impact+chase.hit,-.65,'pursuit');
          // Move supporting files out of the pursuit lane. The standing
          // musketeers can still fire before giving way to the horses.
          for(const p of stations){
            p.exposed=true;
            p.escapeX=edge*(p.z<0?.04:-.22)+Math.abs(p.z)*.97;
            p.escapeZ=(p.z<0?-.775:.43)*edge;
          }
          for(const p of exposed)if(p!==runner){
            p.escapeX=.67*edge+.27*Math.abs(p.z);
            p.escapeZ=Math.sign(p.z||1)*(.40*edge+.56*Math.abs(p.z));
          }
        }
        rank('bayonets',frontLine.filter(p=>!p.exposed));
        rank('wavering',frontLine.filter(p=>p.exposed));
      }else rank('bayonets',frontLine);
      const support=corner?[]:perimeter(front,n,true,stagger).filter(p=>
        pass(p)&&!(chase&&p.z<-.56*edge&&p.x>=-.08*edge));
      if(flank&&!corner){
        // Steady battalions fire by section. With a gap at the front only
        // the rearmost side files can still present arms in good order.
        const first=morale===-2?Math.ceil(n*.72):1;
        rank('support',support.filter(p=>p.wing<first));
        for(let i=first;i<=n;i++)
          rank('support',support.filter(p=>p.wing===i),flank.fire+(morale>0?.022:.082)*(i-(n+1)*.5));
      }else rank('support',support);
      // A wavering battalion keeps its reserve to the rear, leaving the
      // centre clear for the two files displaced by the riders.
      const reserve=perimeter(front-pitch,n-2);
      rank('reserve',chase?reserve.filter(p=>p.x<-.31*edge&&p.z>.17*edge):
        morale===-2?reserve.filter(p=>p.x<-.04*edge):reserve);
    }
    // Replace a few front-rank instances with independent skeletons at
    // the actual reports. Leave the real return-fire files untouched.
    if(!routed&&salvo?.length){
      // The centre of a wavering front is a separate batch. Resolve
      // the physical front first so the volley cannot hit a side file.
      const face=batches.filter(b=>b.role==='bayonets'||b.role==='wavering')
        .flatMap(b=>b.places).filter(p=>!p.hit&&(corner?p.x+p.z>edge*.95:p.x>edge-.1))
        .sort((a,b)=>a.z-b.z-(corner?a.x-b.x:0));
      const count=Math.min(face.length,salvo.length);
      for(let j=0;j<count;j++){
        const i=Math.floor((j+.5)*face.length/count);
        casualty(face[i],salvo[j],j%2?.81:-.72);
      }
    }
    // Only the kneeling files take the blow. An earlier carbine shot may
    // already have emptied the nearest place. Never reuse that man or
    // remove a standing musket from the subsequent flank volley.
    const blade=flank?.blade;
    if(blade){
      const line=batches.find(b=>b.role==='bayonets').places;
      const inset=blade.index===1?pitch:2*pitch;
      const x=corner?edge-inset:edge,z=corner?edge:edge-pitch;
      const distance=p=>(p.x-x)**2+(p.z-z)**2;
      const file=line.reduce((best,p)=>!p.hit&&(!best||distance(p)<distance(best))?p:best,null);
      if(file)casualty(file,blade.at,corner?-.75:.67,'blade');
    }
    return {group,batches,stations,matrix,stop:chase?.hit,tilt:new T.Matrix4(),edge,scale:frontage(n).scale};
  }

  function dressSquare(b,pose,floor,fall,ratio){
    const {weight,brace,steps,time,morale,retreat}=pose;
    const form=ease((weight-.27)/.71);
    const opacity=squareAlpha(weight,fall);
    b.group.scale.setScalar(ratio);
    b.group.visible=opacity>0;
    if(!b.group.visible)return;
    for(const {role,sample,mesh,places,shot} of b.batches){
      const fleeing=role==='fugitives',wavering=role==='wavering';
      const outer=role==='bayonets'||wavering,support=role==='support';
      const planted=brace*(wavering?1-ease(retreat*2.8):morale===-1?1-.33*retreat:1);
      const run=fleeing?pose.flight:wavering?4*retreat*(1-retreat):0;
      const actor=sample.actors[0];
      // The standing musketeers level their guns through the intervals
      // above the kneeling bayonets. This is part of the same combat hit.
      const elapsed=shot==null?-1:time-shot;
      const aim=pulse(elapsed,-.55,-.09,.12,.48);
      const recoil=pulse(elapsed,0,.046,.074,.26);
      actor.phase=time*(fleeing?16:11)+(outer?0:support?1.4:fleeing?places[0].x*.12:2.45);
      F.pose(sample,actor,[0,0,0],{
        ready:outer?1:support?form:0,walk:Math.max(steps*(outer?1-planted:1)*.64,run),
        crouch:outer?planted:0,groundArms:outer?planted:0,brace:support?brace*(1-aim):0,
        aim,recoil,load:0,fall
      });
      sample.commit();
      let visible=0;
      for(const p of places){
        if(p.hit){
          const {man,at,spin,sabre,blade}=p.hit,elapsed=time-at;
          const active=sabre?pose.shock>=0:elapsed>=0;
          man.mesh.visible=active&&opacity>.01;
          if(active){
            // The fallen file stays on the ground, even when the surviving
            // files break and run. Release the musket independently.
            const person=man.actors[0],ground=(x,z)=>floor(x*ratio,z*ratio)/ratio;
            if(sabre&&elapsed<0){
              runDown(man,p,b.edge,pose.shock,b.stop,ground);
              man.commit();p.hit.phase=undefined;
            }else{
              if(!p.hit.path){
                if(sabre)runDown(man,p,b.edge,b.stop,b.stop,ground);
                else{
                  // Freeze a wavering file at the instant of contact,
                  // even if a fast frame skipped the stroke itself.
                  const retreat=blade&&morale===-1?frontYield(pose.shock-elapsed):0;
                  const {x,z,turn}=retreat?recoilPath(p,{...pose,retreat},b.edge):{...p,turn:0};
                  const crouch=blade?1-.33*retreat:brace;
                  F.pose(man,person,[x,ground(x,z),z],{
                    ready:1,walk:0,crouch,groundArms:crouch,aim:0,recoil:0,load:0,fall:0,facing:p.heading+turn
                  });
                }
                // Fall out across the face the rider just passed. A man
                // hit on the other face must not roll into this file.
                const dir=sabre?[-.67,0,-.742]:blade?(pose.corner?[.035,0,.9994]:[.94,0,-.341]):
                  pose.corner&&p.z>p.x?[-.392,0,.92]:[.92,0,.392*Math.sign(spin)];
                p.hit.path={base:F.snapshot(person),dir,spin,force:blade?19:10,cut:sabre||blade};
              }
              const phase=sat(elapsed/(.64+.04*spin));
              if(p.hit.phase!==phase){
                F.collapse(man,person,p.hit.path,phase,ground);
                man.commit();p.hit.phase=phase;
              }
            }
            // The surviving files pivot and resize when the square breaks up.
            // Keep each casualty at the point of impact through the entire fade.
            if(elapsed>=0){
              b.group.updateWorldMatrix(true,false);
              p.hit.anchor??=b.group.matrixWorld.clone();
              man.mesh.matrixAutoUpdate=false;
              man.mesh.matrix.copy(b.group.matrixWorld).invert().multiply(p.hit.anchor);
              man.mesh.matrixWorldNeedsUpdate=true;
            }
            man.mesh.material.transparent=true;man.mesh.material.opacity=opacity;
            man.mesh.castShadow=opacity>.5;
            continue;
          }
        }
        // The leading files face the charge; the flank sections wheel
        // out and the files closing the rear make an about-face.
        const h=angle(0,p.heading);
        const path=recoilPath(p,pose,b.edge);
        const sx=path.x*(.61+form*.39),sz=path.z*(.83+form*.17);
        b.matrix.makeRotationY(h*(.34+.66*form)+path.turn*form);
        if(path.drop)b.matrix.multiply(b.tilt.makeRotationZ(path.drop*(.46+Math.abs(h)*.12)));
        b.matrix.setPosition(sx,floor(sx*ratio,sz*ratio)/ratio,sz);
        mesh.setMatrixAt(visible++,b.matrix);
        if(p.fx){
          // The barrel follows recoil. The powder stays at the muzzle
          // position sampled before recoil, even when frames were skipped.
          const age=elapsed+Math.max(0,elapsed-.12)*.55;
          p.fx.visible=age>=0&&age<1.41;
          if(p.fx.visible){
            p.fx.matrix.copy(b.matrix);p.fx.matrixWorldNeedsUpdate=true;
            p.fire(actor,age,p.origin);
          }
        }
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
    const c=Math.cos(yaw),s=Math.sin(yaw),w=column.placement;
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
        x+=(-14-x)*w;z+=(13-z)*w;
        order=pulse(action.t,.03,.31,.57,1.01)+pulse(action.t,1.78,2.09,2.24,2.65);
      }else{
        x+=(-18-x)*cover;z+=((gun?24:20)-z)*cover;
        order=pulse(action.t,0,.21,.27,.49);
      }
    }
    if(scout){
      // The officer directs the relief behind the right wing.
      x+=((scout.x??-62)-x)*scout.weight;
      z+=((scout.z??40)-z)*scout.weight;
      order=scout.order;walk=Math.max(walk,scout.walk);
    }
    x*=1-weight;z*=1-weight;
    let facing=scout?.facing||0;
    if(square&&d.square){
      // Step behind the nearest musket before cutting across to the centre.
      // The front-rank officer needs more room than the rear-rank officer.
      x-=(n===3?13:6)*4*weight*(1-weight);
      const routed=square.morale<=-3;
      order=routed?0:pulse(square.time,.14,.47,.89,1.21);
      if(square.chase&&!routed){
        // The officer steps back and to his own right, clear of the
        // runner and the right-handed stroke through the centre.
        const move=ease((square.shock-.015)/.48);
        const edge=d.square.edge*d.square.scale/d.unit.scale.x;
        x-=.49*edge*move*weight;
        z+=.10*edge*move*weight;
        facing=.68*move*weight;
        walk=Math.max(walk,4*move*(1-move));
        order=Math.max(order,pulse(square.shock,.04,.23,.47,.7));
      }
      if(routed||square.breach>0){
        const edge=d.square.edge;
        const path=recoilPath(routed?{x:-edge*.78,z:-edge*.14}:{x:0,z:0},square,edge);
        const ratio=d.square.scale/d.unit.scale.x;
        x+=path.x*ratio*weight;z+=path.z*ratio*weight;
        facing=path.turn*weight;
        if(routed)walk=Math.max(walk,square.flight);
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
      ready:0,walk:mark?.walk??stride,facing:(mark?.facing??facing)+.285*inspect,fall,aim:0,load:0,recoil:0,order,inspect,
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
    if(fire.militia)return GloryVolley.drill(fire.militia,i,elapsed,ready,finish);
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
    const {unit,squad,slots,blast,stab}=g.userData;
    // A surviving file can return fire. Suppress the flash and powder at
    // an empty station until a replacement has joined the rank.
    if(i!=null&&(i===blast?.index||i===blast?.second?.index||i===stab?.index))return null;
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
      const inside=d.streetFight||d.pinned&&d.guard>.9;
      const force=(inside?10:spent?9:blast?31:burn?14:cut?19:13)*(.86+.24*seed0)*(officer ? .74:1);
      const delay=(officer ? .107:slot?.front===false ? .063:.001)+seed0*(blast ? .046:.093);
      const span=(spent ? .76:burn ? .7:blast ? .54:.58)-seed0*.058;
      const piece=slot?.piece;
      const path={base:F.snapshot(actor),blast,cut,burn,spent,spin,dir,force,piece:piece?.position.clone()};
      // A street can be raised above the terrain mesh. Keep each fall
      // on that man's paving, including the officer on a separate step.
      const paving=inside?Math.min(path.base.foot1.o[1],path.base['foot-1'].o[1]):null;
      members.push({group,actor,path,piece,delay,span,paving});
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
    for(const {group,actor,path,piece,span,delay,paving} of members){
      const t=sat((p-delay)/span);
      if(!t)continue;
      F.collapse(group,actor,path,t,paving==null?floor:()=>paving);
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

  // Use the rendered skeleton, including kneeling and firing stances.
  function trunk(T,unit,actor){
    const {o,u,v}=actor.parts.coat;
    return new T.Vector3(...o.map((x,j)=>x+6*v[j]+3*u[j])).applyMatrix4(unit.matrixWorld);
  }
  // A separate skin carries the fall. A change in facing after the shot
  // cannot drag a casualty back into the ranks or across the parapet.
  function struck(T,d,fire,team,floor,index,origin,kind){
    const unit=d.unit,actor=team.actors[index];
    const body=F.build(T,d.kind,d.variant,1,false),mesh=body.mesh;
    mesh.name='fallen-'+kind+'-defender';
    mesh.matrixAutoUpdate=false;
    mesh.material.transparent=true;
    unit.add(mesh);
    const world=unit.matrixWorld.clone(),base=F.snapshot(actor);
    const source=new T.Vector3(origin.x,world.elements[13],origin.y).applyMatrix4(world.clone().invert());
    const [x,,z]=base.coat.o,side=z<0?-1:1;
    const blast=kind==='grenade',cut=kind==='bayonet';
    const away=Math.atan2(z-source.z,x-source.x)+side*(cut?.38:blast?.13:.23);
    const path={base,dir:[Math.cos(away),0,Math.sin(away)],spin:side*(blast?.98:.74),
      force:blast?21:cut?11:14,cut,blast};
    return {fire,body,world,path,index,floor};
  }

  function fallen(unit,team,loss,age,withdraw,a){
    const copy=loss.body,mesh=copy.mesh,actor=team.actors[loss.index];
    if(withdraw>=1.99){mesh.visible=false;return;}
    loss.progress=sat(age/.67);
    const alpha=withdraw<1.62?1-ease((withdraw-1.19)/.43):ease((withdraw-1.62)/.37);
    if(withdraw<1.62){
      mesh.matrix.copy(unit.matrixWorld).invert().multiply(loss.world);
      if(!loss.rest){
        F.collapse(copy,copy.actors[0],loss.path,loss.progress,loss.floor);
        loss.rest=loss.progress===1;
        if(loss.rest&&a?.finish){
          // Sample the coat after it settles on the slope. Use the saved
          // world frame so a turning garrison cannot shift the contact.
          const {o,v}=copy.actors[0].parts.coat;
          a.ground=unit.position.clone().fromArray(o.map((x,j)=>x+8*v[j])).applyMatrix4(loss.world);
          a.ground.y+=4*loss.world.getMaxScaleOnAxis();
        }
        copy.commit();
      }
    }else{
      // Restore the surviving unit's slot after the withdrawal, without
      // reversing the fall animation. Kits share the same vertex order.
      mesh.matrix.makeTranslation(-9*(1-alpha),0,0);
      for(const name of ['position','normal']){
        const dst=mesh.geometry.attributes[name],offset=actor.parts.coat.offset;
        dst.array.set(team.mesh.geometry.attributes[name].array.subarray(offset,offset+dst.array.length));
        dst.needsUpdate=true;
      }
    }
    mesh.matrixWorldNeedsUpdate=true;mesh.material.opacity=alpha;
    mesh.castShadow=alpha>.46;mesh.visible=alpha>.001;mesh.material.depthWrite=alpha>.98;
    for(const part of Object.values(actor.parts))team.hide(part);
  }

  function stab(T,d,fire,time,team,floor){
    const a=fire.assault,age=(time-fire.started)*fire.speed*.001-a.impact;
    const withdraw=age-a.finish;
    if(age< -1.04||withdraw>=1.99)return;
    const unit=d.unit;
    unit.updateWorldMatrix(true,false);
    if(a.file==null){
      const point=a.point??{x:fire.aim.x,z:fire.aim.y};
      let best=Infinity;
      for(const [i,slot] of d.slots.entries()){
        if(i===a.blastFile)continue;
        const p=trunk(T,unit,team.actors[i]),cost=Math.hypot(p.x-point.x,p.z-point.z)+(slot.front?0:2);
        if(cost<best){best=cost;a.file=i;}
      }
    }
    if(!a.victim||age<-.12)a.victim=trunk(T,unit,team.actors[a.file]);
    if(age<0||!a.casualty)return;
    d.stab??=struck(T,d,fire,team,floor,a.file,a.origin,'bayonet');
    fallen(unit,team,d.stab,age,withdraw,a);
  }

  // The instant of the visible burst is independent of the resolved hit:
  // the Guard throws first and advances later. Canister catches two front
  // files in quick succession, whereas one nearest man takes the grenade.
  function scatter(T,d,fire,time,team,floor){
    const canister=fire.gunfire?.canisterHit,a=fire.assault||fire.charge;
    const elapsed=(time-fire.started)*fire.speed*.001;
    const impact=canister?fire.impact*fire.speed*.001:a.burst;
    const age=elapsed-impact;
    if(age<0)return;
    const unit=d.unit;
    unit.updateWorldMatrix(true,false);
    if(!d.blast){
      const point=canister?fire.aim:a.blastPoint??a.workPoint??fire.aim;
      const source=canister?fire.gunfire.origin??{x:point.x-62,y:point.y}:point;
      const files=d.slots.map((slot,i)=>{
        const p=trunk(T,unit,team.actors[i]);
        return {i,cost:Math.hypot(p.x-point.x,p.z-point.y)+(canister&&!slot.front?100:0)};
      }).sort((p,q)=>p.cost-q.cost);
      const index=files[0].i;
      const loss=d.blast=struck(T,d,fire,team,floor,index,source,canister?'canister':'grenade');
      if(canister){
        loss.next=files[1]?.i;
        loss.origin=source;
      }else a.blastFile=index;
    }
    const one=d.blast;
    const last=canister?1.49:Math.max(1.34,a.duration*fire.speed*.001-impact-.09);
    // Dissolve the victim before a fresh file closes up, only after the
    // covering volley and any separate bayonet action have finished.
    const withdraw=1.99+(age-last)*(last<1.6?1.37:1);
    fallen(unit,team,one,age,withdraw);
    if(one.next!=null&&age>=.12){
      one.second??=struck(T,d,fire,team,floor,one.next,one.origin,'canister');
      fallen(unit,team,one.second,age-.12,withdraw-.035);
    }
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
      const seen=new Set(),charges=new Map(),thrusts=new Map(),bursts=new Map();
      for(const f of combat?.values()||[]){
        if(f.assault&&!f.assault.volleyOnly&&!f.assault.guns&&!reduce.matches)thrusts.set(f.assault.victimId,f);
        if(f.charge?.targetId!=null&&!f.charge.raid&&!f.charge.works)charges.set(f.charge.targetId,f);
        if(reduce.matches)continue;
        if(f.assault?.blastCasualty&&!f.assault.guns)bursts.set(f.assault.victimId,f);
        if(f.charge?.blastCasualty)bursts.set(f.charge.targetId,f);
        if(f.gunfire?.canisterHit)bursts.set(f.gunfire.targetId,f);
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
        const blade=!motion&&!death?thrusts.get(u.id):null;
        const burst=!motion&&!death?bursts.get(u.id):null;
        if(d.blast&&d.blast.fire!==burst){
          if(d.blast.second)discard(d.blast.second.body.mesh);
          discard(d.blast.body.mesh);d.blast=null;
        }
        if(d.stab&&(d.stab.fire!==blade||(time-blade.started)*blade.speed*.001-blade.assault.impact>=blade.assault.finish+1.99)){
          discard(d.stab.body.mesh);d.stab=null;
        }
        if(blade||burst)moving=true;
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
        const post=!motion&&posts?.get(cell);
        const orderHere=post?.action;
        const action=orderHere?.id===u.id&&(orderHere.building?orderHere.workers:orderHere.marks)?orderHere:null;
        const building=!!action?.building;
        const enter=building?ease(action.t/.32):1;
        const court=berth(st,p,motion,garrisons,pos,'foot',u);
        d.streetFight=!!court?.streetFight;
        if(post){
          // Tools and builders share the construction scale only while
          // working. Join the current rank size at both ends of the clip.
          if(building){
            if(!d.party)d.buildScale=d.placed?g.scale.x:pos.scale;
            const size=d.buildScale+(post.scale-d.buildScale)*enter;
            pos.scale+=(size-pos.scale)*ease((action.end-action.t)/.35);
          }
          pos.x=p.x+(post.x-p.x)*enter;
          pos.z=p.y+(post.z-p.y)*enter;
        }
        const guard=post?0:court?.blend??0,line=!!court?.line;
        const {x,z,scale}=pos,ground=height(x,z),y=guard?ground+(court.y-ground)*guard:ground;
        const gate=!post&&!motion&&!fire?court?.walk??0:0;
        const exiting=gate>0||guard>0&&guard<1&&d.placed&&guard!==d.guard;
        const impact=d.impact;
        const age=impact?(time-impact.time)*impact.speed*.001:1;
        if(age>.57||motion||death||action||charges.has(u.id))d.impact=null;
        if(d.impact)moving=true;
        const pinned=!!pos.pinned&&!motion&&!post;
        const shelter=motion||post||(fire&&!pinned)?0:pos.cover||0;
        const shock=Math.max(shelter,d.impact?impact.strength*pulse(age,0,.123,.188,.49):0);
        let yaw=g.rotation.y,walk=0,step=0,turn=0;
        const selected=battlefield.motionSelection?.id===u.id&&(guard<.02||court?.inspected);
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
            fall=breachFade(square.breach);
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
          if(!pinned){
            const target=-Math.atan2(fire.aim.y-z,fire.aim.x-x);
            yaw=d.before+angle(d.before,target)*ease((time-fire.started)*fire.speed/315);
          }
          d.ready=fire.assault?0:drill(d,fire,time,0).ready;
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
        if(pos.front&&!active&&!square&&!post){
          const field=pos.front.from??((facings.get(u.id)??(u.facing===0?-1:1))<0?Math.PI+.095:.095);
          yaw=field+angle(field,pos.front.yaw)*pos.front.weight;
          walk=pos.front.walk;
          if(d.placed){
            step=Math.hypot(x-g.position.x,z-g.position.z)/(d.scale*scale);
            turn=angle(g.rotation.y,yaw);
          }
        }
        if(square){
          const dir=-Math.atan2(threat.charge.source.y-z,threat.charge.source.x-x);
          yaw=d.facingBefore+angle(d.facingBefore,dir)*square.pivot;
        }
        if(post&&!square){
          const resting=(facings.get(u.id)??(u.facing===0?-1:1))<0?Math.PI:0;
          if(building){
            if(!d.party)d.fromWork=yaw;
            yaw=d.fromWork+angle(d.fromWork,0)*pulse(action.t,0,.32,2.35,2.7);
            d.ready=0;
          }else if(action){
            d.guardFire=fire;
            const dir=action.yaw-Math.PI/2;
            yaw=action.from+angle(action.from,dir)*action.weight;
          }else if(!active||fire===d.guardFire){
            if(d.motion||d.fire!==fire||!d.placed||leavingSquare||d.working||d.resting!==resting){
              d.alignFrom=d.placed?g.rotation.y:resting;
              d.alignAt=time;
            }
            const blend=ease((time-(d.alignAt??0))/325);
            yaw=blend<1&&d.alignFrom!=null?d.alignFrom+angle(d.alignFrom,resting)*blend:resting;
            if(blend<1)moving=true;
          }
          d.working=!!action;d.resting=resting;
        }
        if(square?.corner)yaw+=square.corner*square.weight;
        if(court&&!post&&(!active||pinned)&&!square){
          const yard=court.angle-Math.PI/2;
          const facing=facings.get(u.id)??(u.facing===0?-1:1);
          const field=motion?yaw:facing<0?Math.PI+.095:.095;
          const route=!motion&&court.yaw!=null;
          yaw=route?court.yaw:field+angle(field,yard)*guard;
          if(!motion&&!active&&(d.motion||d.fire||leavingSquare)){
            d.reformFrom=g.rotation.y;d.reformAt=time;
          }
          if(guard===1&&!court.inspected&&!active)d.ready=0;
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
        const engaged=!!(motion||fire||death||square||action||d.impact||crewDown||shelter||pinned||blade||burst);
        const column=kind!==5&&(!active||pinned||d.streetFight)&&!square&&!post&&court?.column?.people.length===d.slots.length+2?
          court.column:null;
        const practice=engaged||exiting?null:training?.pose(u.id);
        const dress=pos.front?.dress??0;
        const busy=engaged||exiting||d.aligned!==pos.aligned||practice!=null||d.streetWeight!==(column?.weight??0)||d.dress!==dress;
        d.dress=dress;
        d.streetWeight=column?.weight??0;
        if(action||practice!=null)moving=true;
        const present=practice==null&&selected&&!engaged&&d.startReady<.35;
        const t=(time-d.selectionAt)*.001;
        const drillActive=present&&t<.85;
        d.selected=selected;
        if(!busy&&!drillActive&&!d.wasBusy&&d.drawReady===d.ready&&d.placed&&d.guard===guard&&d.line===line&&
           x===g.position.x&&z===g.position.z&&y===g.position.y&&scale===g.scale.x&&yaw===g.rotation.y)continue;
        d.patrol=null;
        d.aligned=pos.aligned;d.guard=guard;d.pinned=pinned;d.line=line;d.onGate=gate>0;
        d.drawReady=d.ready;d.wasBusy=busy||drillActive;d.placed=true;
        g.position.set(x,y,z);g.rotation.y=yaw;g.scale.setScalar(scale);
        const w=square?.weight??0;
        if(w>0)d.square??=battalion(T,d,threat.charge);
        else if(d.square)releaseSquare(d,discard);
        const compact=kind===5?(line?.176:.234):line?.25:.276;
        const duty=guard*(1-w);
        let local=d.scale+(compact-d.scale)*guard;
        // WatchFoot uses 0.061 map units per model unit before scaling.
        if(column?.people[2].scale){
          // Blend once in world units. Interpolating the parent and child
          // separately would briefly shrink the file as the ranks open.
          const street=.061*column.people[2].scale;
          if(column.fieldScale!=null)local=(street*guard+d.scale*column.fieldScale*(1-guard))/scale;
          else local+=(street/scale-local)*(motion?column.weight:guard);
        }
        // Match the height of a soldier across grades. A formed square
        // uses its own common infantry/rider scale for the extra ranks.
        if(pos.aligned&&!pinned)local+=(GloryGarrison.soldier-local)*pos.aligned;
        if(d.streetFight)local=column.size/scale;
        if(d.square)local+=(d.square.scale-local)*w;
        d.unit.scale.setScalar(local);
        const size=scale*local,cos=Math.cos(yaw),sin=Math.sin(yaw);
        const floor=(sx,sz)=>guard===1?0:
          (height(x+size*(cos*sx+sin*sz),z+size*(cos*sz-sin*sx))-ground)*(1-guard)/size;
        const ratio=d.square?d.square.scale/local:1;
        if(d.square)dressSquare(d.square,square,floor,fall,ratio);
        detail(T,d,building,discard);
        const detailTeam=d.party||d.squad;
        const order=drillActive?pulse(t,0,.27,.43,.79):active&&!pinned?
          pulse((time-fire.started)*fire.speed*.001,0,.34,.65,.92):0;
        const street=column?.placement>0?streetPose(column,x,y,z,yaw,size):null;
        colours(T,d,column?.flag??Math.max(d.streetWeight,ease((duty-.56)/.34)),line,floor,time,walk,file,shock,st,u,street);
        // Firing from a parapet keeps the two beats but stays behind cover.
        const assault=active&&!pinned&&fire.assault&&!action&&!square&&
          GloryAssault.frame(d,fire,time,Math.hypot(fire.aim.x-x,fire.aim.y-z)/size,size,floor);
        const scout=active&&!pinned&&fire.skirmish&&!action&&!square&&GlorySkirmish.officer(fire,time);
        command(d,floor,file,walk,square,action,fall,step,turn,order,duty,line,shock,street,practice,assault?.officer||scout);
        const centre=fire?.assault?.blastPoint??fire?.aim;
        const goal=fire?.throwing?[
          ((centre.x-x)*cos-(centre.y-z)*sin)/size,
          (height(centre.x,centre.y)-y+4)/size,
          ((centre.x-x)*sin+(centre.y-z)*cos)/size
        ]:null;
        const blastAge=burst&&!burst.gunfire?.canisterHit?
          (time-burst.started)*burst.speed*.001-(burst.assault||burst.charge).burst:-1;

        for(const [i,slot] of d.slots.entries()){
          const actor=d.squad.actors[i];
          const pose=assault?GloryAssault.drill(assault,d,fire,i):active?drill(d,fire,time,i):practice!=null?exercise(d,i,practice):{
            ready:Math.max(d.ready,dress),aim:0,load:0,recoil:0,
            present:drillActive?pulse(t-i*.038,0,.25,.302,.645):0
          };
          let {x:sx,z:sz}=place(slot,i,d,file,duty,line);
          let crouch=slot.front?pose.ready*(1-rise):0;
          let facing=0,brace=0,stride=walk;
          if(pose.flinch&&!pinned&&!action&&!d.square){
            sx-=pose.flinch;stride=Math.max(stride,pose.hesitate);
          }
          if(assault){
            sx=pose.x;sz=pose.z;facing=pose.facing;stride=pose.walk;crouch=pose.crouch;
          }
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
            const path=recoilPath(mark,square,d.square.edge);
            sx+=(path.x*ratio-sx)*w;sz+=(path.z*ratio-sz)*w;
            crouch*=1-ease(w*2.2);
            const routed=square.morale<=-3;
            pose.ready+=((routed?0:1)-pose.ready)*w;
            const turnIn=square.corner?(mark.heading?.54:-.54)*pose.aim:0;
            facing=((mark.heading||0)+turnIn+path.turn)*w;
            // The two sections share the one resolved counter-volley.
            brace=square.brace*(1-pulse(pose.load,.005,.12,.82,.99));
            if(mark.exposed)brace*=1-square.retreat;
            const recoil=mark.exposed||square.morale===-1?4*square.retreat*(1-square.retreat):0;
            stride=Math.max(square.steps*.64,routed?square.flight:recoil);
            if(square.breach>0||routed){
              const stop=routed?1-w:1-ease(square.breach/.21);
              pose.aim*=stop;pose.recoil*=stop;pose.load*=stop;
            }
          }
          if(action&&!d.square){
            if(building&&action.workers){
              const site=action.workers[i];
              const t=action.t;
              const move=pulse(t,0,.37,2.35,2.7);
              sx+=(site.x/size-sx)*move;
              sz+=(site.z/size-sz)*move;
              facing=site.facing*move;
              pose.work={type:site.type,t,index:i,side:site.side,weight:pulse(t,.14,.41,2.28,2.59)};
            }else if(!building){
              const mark=action.marks[i],v=action.weight;
              sx+=(mark.x/size-sx)*v;sz+=(mark.z/size-sz)*v;
              if(!slot.piece)facing=mark.turn*v;
              if(action.riders&&!slot.piece){
                const defence=GloryFieldDrill.guard(action,mark,i,pose);
                brace=defence.brace;
                crouch+=(defence.kneel-crouch)*v;
                sx-=defence.recoil/size;
              }else{
                const flinch=pulse(action.t-action.impact,-.112,.045,.145,.32);
                // A man using the flank lip kneels even if his original
                // marching slot was at the rear of the formation.
                pose.cover=v*(mark.kneel?1:.66+.34*flinch)*(1-pose.aim);
                crouch+=((mark.kneel?.96:.2)-crouch)*v;
              }
              pose.ready+=(1-pose.ready)*v;
            }
            stride=action.steps;
          }
          if(blastAge>=0&&blastAge<.58){
            const duck=pulse(blastAge-i*.014,0,.13,.21,.50)*(1-pose.aim);
            pose.cover=Math.max(pose.cover||0,.93*duck);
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
            if(!d.streetFight)crouch*=1-d.streetWeight;
            else if(column.people[j+2].cover){
              // Rise just enough to clear the lip when returning fire.
              const low=column.people[j+2].cover*(1-stride)*(1-.76*pose.aim);
              crouch=Math.max(crouch,low);
              pose.cover=Math.max(pose.cover||0,low);
            }
          }
          // A siege reply uses the original firing clock but keeps every
          // man in his street slot. Only the firing files turn to the gun.
          const reply=(pinned||d.streetFight)&&active?pose.aim:0;
          if(reply){
            const wx=x+size*(sx*cos+sz*sin),wz=z+size*(sz*cos-sx*sin);
            const target=-Math.atan2(fire.aim.y-wz,fire.aim.x-wx);
            facing+=angle(yaw+facing,target)*reply;
          }
          if(shelter){
            // Keep feet in their street slots. Fold both ranks, in a short
            // ripple, only after blending out the normal courtyard drill.
            const delay=(i%3)*.062;
            const low=ease((shelter-delay)/(1-delay))*(1-reply);
            crouch=Math.max(crouch,low);
            pose.cover=Math.max(pose.cover||0,low);
          }
          actor.x=sx;actor.z=sz;actor.facing=facing;
          actor.phase+=tau*dist/F.stride;
          if(slot.piece){
            slot.roll=(slot.roll||0)+(step+turn*sz)/18;
            const park=building?pulse(action.t,0,.35,2.39,2.7):0;
            const swivel=reply?facing:0;
            const px=sx+29*Math.cos(swivel)+(-32-sx-29)*park,pz=sz-29*Math.sin(swivel)+(slot.z-sz)*park;
            slot.piece.rotation.y=swivel;
            slot.piece.position.set(px,floor(px,pz),pz);
            GloryMitrailleuse.pose(slot.piece,slot.roll,pose.recoil,pose.elevation);
          }
          const person=detailTeam.actors[i];person.phase=actor.phase;
          F.pose(detailTeam,person,[sx,h,sz],{...pose,walk:pose.mark??stride,fall,goal,brace,crouch,facing});
          if(!engaged&&!selected&&!exiting&&column?.patrol&&guard===1&&i===Math.ceil(d.slots.length/2)-1){
            const road=column.patrol;
            // Only use the unobstructed portion of the lead file's baked street.
            // Never move a sentry through the stationary flag party or rear ranks.
            if(road.clearWalk==null){
              let end=0;
              for(let n=1;n<=55;++n){
                const p=road.sample(2,n*.01);
                if(p.travel>17||column.people.some((q,j)=>j!==2&&Math.hypot(p.x-q.x,p.z-q.z)<1.25))break;
                end=n*.01;
              }
              road.clearWalk=road.sample(2,end).travel>3?end:0;
            }
            if(road.clearWalk)d.patrol={road,team:detailTeam,person,phase:person.phase,yaw,size,x,y,z,
              pose:{...pose,fall,goal,brace,crouch},offset:u.cell*719,frame:-1};
          }
          if(slot.piece&&i===d.slots.length-1&&crewDown){
            d.crewLoss??={base:F.snapshot(person),dir:[-.8,0,-.6],spin:-.7,force:12};
            F.collapse(detailTeam,person,d.crewLoss,pulse(elapsed,0,.64,.94,1.68),floor);
          }
        }
        if(burst)scatter(T,d,burst,time,detailTeam,floor);
        if(blade)stab(T,d,blade,time,detailTeam,floor);
        detailTeam.commit();
        fade(g,fall);
        if(drillActive||death)moving=true;
        dirty=true;
      }
      for(const [id,g] of models)if(!seen.has(id)){retire(g);models.delete(id);dirty=true;}
      return dirty;
    }
    function patrol(d,time){
      const s=d.patrol;
      if(!s||s.frame===Math.floor(time/60))return;
      s.frame=Math.floor(time/60);
      const t=((time+s.offset)%13200)/1000, back=t>=6.6;
      const r=s.road,u=r.clearWalk*ease((back?11.8-t:t-1.4)/3.8);
      const p=r.sample(2,u,back);
      const turn=ease((t%6.6-5.2)/1.4);
      if(turn)p.yaw+=angle(p.yaw,r.sample(2,u,!back).yaw)*turn;
      const dx=p.x-s.x,dz=p.z-s.z,c=Math.cos(s.yaw),b=Math.sin(s.yaw);
      s.person.phase=s.phase+(back?-1:1)*tau*p.travel/(s.size*F.stride);
      F.pose(s.team,s.person,[(dx*c-dz*b)/s.size,(p.y-s.y)/s.size,(dx*b+dz*c)/s.size],
        {...s.pose,facing:p.yaw-s.yaw,walk:p.walk*sat(Math.min(u,r.clearWalk-u)*30)});
      s.team.commit();
    }
    return {models,sync,hit,patrol,get moving(){return moving;}};
  }
  return {create,uniform,frontage,defense,residue,muzzle,marchProgress};
})();

;
'use strict';
// Timings and powder are visual. Reuse the one exchange already settled by
// the engine, including its return fire, speed, and the current unit rank.
window.GloryVolley=(()=>{
  const clamp=t=>Math.min(1,Math.max(0,t));
  const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
  const raw=u=>[1,.86,.61][Number(u.veterancy??0)]??0;
  // Establish veteran timing BEFORE pairing the two firing plans:
  // a defender must not be cued against an obsolete militia report.
  function dress(p,models,timelines,speed){
    if(p.profile.library!=='army_militia'||raw(p.unit))return;
    const team=models.get(p.id)?.userData;
    if(team?.kind!==0)return;
    const line='line infantry '+(team.slots.length-2)+(p.facing<0?' left':' right');
    const events=timelines[line];
    if(!events?.length)return;
    p.timeline=line;
    p.firstShot=Number(events[0].at)*1000/speed;
    p.hitAt=Math.max(p.attackBasis,(Number(events.at(-1).at)+.2)*1000/speed);
  }
  function schedule(plans,models,timelines){
    for(const p of plans){
      const defender=p.charge?.square&&models.get(p.target.id)?.userData;
      if(defender?.kind===0&&p.charge.morale>-3)p.charge.raw=raw(p.target);
      if(p.profile.library!=='army_militia')continue;
      const team=models.get(p.id)?.userData,events=timelines[p.timeline];
      if(!events?.length||team?.kind!==0)continue;
      const strength=raw(p.unit);
      if(!strength)continue;
      const shots=team.slots.map((_,i)=>Number(events[Math.min(i,events.length-1)].at)+
        strength*[-.275,.071,-.055,.037,-.184][i]);
      p.militia={shots,strength,morale:Number(p.unit.morale)||0};
    }
  }

  function drill(plan,i,t,ready,finish){
    const {shots,strength}=plan,shot=shots[i],dt=t-shot;
    // One man anticipates the order. A neighbour brings his stock up
    // late; the last man starts to ram while the rest are still firing.
    const lift=.56+strength*[.03,-.20,.12,-.06,.17][i];
    const aim=ease((dt+lift)/(lift-.109))*(1-ease((dt-.089)/.29));
    const recoil=ease(dt/.046)*(1-ease((dt-.069)/.185));
    const start=shot+.26+strength*[.015,.19,.045,.15,.01][i];
    const rate=1+strength*[.34,0,.08,.24,.12][i];
    const load=clamp((t-start)/Math.max(.15,finish-start)*rate);
    const pose={ready,aim,recoil,load};
    // The front men shuffle back independently after their own shot.
    // A faltering square has its own paths, and a parapet fixes the feet.
    if(i<Math.min(2,-plan.morale)){
      const retreat=ease((dt-.025)/.31)*(1-ease((dt-.57)/.52));
      pose.flinch=retreat*strength*(i?11:16);
      pose.hesitate=2.45*retreat*(1-retreat);
    }
    return pose;
  }

  function delay(charge){
    if(!charge.raw)return 0;
    // A guard's preliminary shots may come before the actual charge.
    // Settle the front rank in time to register those impacts.
    return Math.min(.42*charge.raw,charge.shooters?Math.max(0,charge.firstShot-.65):1);
  }

  function waver(p,pose,edge,x,z,turn,drop){
    // Do not bend a runner's route, displace a casualty or close the lane
    // cut out of the front. The -3 rout already has its own disorder.
    if(pose.morale<=-3||p.hit||p.exposed||p.fleeing)return {x,z,turn,drop};
    const strength=pose.raw*ease(pose.weight)*(1-ease((pose.breach??0)/.18));
    const phase=p.x*.156+p.z*.287;
    const settle=1-ease((pose.time-.72)/.62);
    x+=Math.sin(phase)*(3.2+4.8*settle)*strength;
    z+=Math.cos(phase*1.63)*(3.4+4.6*settle)*strength;
    turn+=.15*Math.sin(phase*2)*strength;
    if(pose.morale<0){
      const side=pose.corner&&p.z>p.x,front=side?p.z:p.x;
      const lateral=(side?p.x:p.z)/edge;
      // One or two files recoil independently. Leave the point of the
      // corner and the pursuer's path clear in the two broken states.
      if(front>edge*.45&&Math.abs(lateral)<.91&&Math.cos(phase)>.28){
        const dt=pose.shock+.46+.11*Math.sin(phase);
        const flinch=ease(dt/.42)*(1-ease((dt-.65)/.55))*strength;
        if(side)z-=16*flinch;else x-=16*flinch;
        turn-=Math.sign(lateral)*.39*flinch;
      }
    }
    return {x,z,turn,drop};
  }

  // Anchor each plume in the world at the instant of discharge. A shared
  // camera-facing batch outlives the muskets' recoil and return to cover.
  function powder(T,scene,models){
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const live=[],fired=new WeakMap();
    let fog;
    function emit(id,fire,time){
      const g=models.get(id),d=g?.userData;
      if(!d||d.kind===5||d.fire!==fire||!g.visible)return;
      const cover=fire.assault?.cover;
      if((fire.throwing||fire.assault)&&!cover?.length)return;
      const shots=fire.assault?.shots??fire.militia?.shots??fire.skirmish?.shots??d.shots;
      if(!shots?.length)return;
      const start=fire.started+fire.delay;
      const now=(time-start)*fire.speed*.001;
      const n=cover?.length??d.slots.length;
      let mask=fired.get(fire)||0;
      for(let j=0;j<n;j++){
        if(mask&(1<<j))continue;
        const i=cover?cover[j]:j;
        const at=shots[Math.min(j,shots.length-1)];
        if(!Number.isFinite(at)||now<at)continue;
        mask|=1<<j;
        if(now-at>1.6)continue;
        const actor=d.squad.actors[i],m=GloryInfantry.muzzle(g,i);
        if(!actor||!m)continue;
        const angle=g.rotation.y+(actor.facing||0);
        const size=g.scale.x*d.unit.scale.x;
        const rear=!d.square&&!fire.skirmish&&!cover&&!d.slots[i].front;
        live.push({start:start+1000*at/fire.speed,speed:fire.speed,
          x:m.x,y:m.y,z:m.z,c:Math.cos(angle),s:Math.sin(angle),size,rear,
          strength:fire.skirmish?.58:d.square?.67:1,seed:i*2.4});
      }
      fired.set(fire,mask);
    }
    function sync(time,combat,skip){
      if(skip||reduced.matches){
        // Do not re-emit the skipped part of a volley after unpausing.
        for(const fire of combat?.values()||[])fired.set(fire,-1);
        return clear();
      }
      for(const [id,fire] of combat||[])emit(id,fire,time);
      if(!live.length)return false;
      if(!fog){
        fog=GloryLoss.haze(T,scene,60);
        fog.mesh.name='musket-powder';
      }
      const {mesh,puff}=fog;
      mesh.count=0;
      for(let j=live.length-1;j>=0;j--){
        const a=live[j],t=(time-a.start)*a.speed*.001;
        if(t<0||t>=1.6){live.splice(j,1);continue;}
        const jet=1-Math.exp(-7*t),rise=1-Math.exp(-2*t);
        const opacity=.49*a.strength*ease(t/.106)*(1-ease((t-.29)/1.31));
        for(let i=0;i<4;i++){
          const phase=a.seed+i*2.21;
          const travel=a.size*((a.rear?29:0)+9+i*5.6)*jet;
          const cross=a.size*(10*Math.sin(phase)*rise+6*t);
          const x=a.x+a.c*travel+a.s*cross,z=a.z-a.s*travel+a.c*cross;
          const y=a.y+a.size*(4*Math.cos(phase)*rise+12*t);
          const radius=a.size*(3.2+(11.7+4.4*Math.sin(phase))*rise+5*t);
          puff(x,y,z,radius*1.3,radius,phase+t*.38,i%2?0xe7e7e2:0xfdfbf6,opacity);
        }
      }
      mesh.visible=mesh.count>0;
      if(mesh.visible){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;}
      return true;
    }
    function clear(){
      live.length=0;
      if(!fog)return false;
      const {mesh}=fog;
      mesh.removeFromParent();mesh.dispose();mesh.geometry.dispose();mesh.material.dispose();
      fog=null;
      return true;
    }
    return {sync,clear,get moving(){return live.length>0;}};
  }
  return {dress,schedule,drill,delay,waver,powder};
})();

;
'use strict';
// All times on this clock are seconds of animation. There is still a single
// resolved hit, on the grenade burst or on the Guard's bayonet thrust.
window.GloryAssault=(()=>{
  const clamp=t=>Math.max(0,Math.min(1,t));
  const ease=(t,a,b)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u);};
  const pulse=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d));
  const mix=(a,b,t)=>a+(b-a)*t;
  const limit=(x,r)=>Math.max(-r,Math.min(r,x));

  // The socket blade projects beyond the muzzle. Sample its tip from
  // the same rigid transform as the visible weapon, including wrist roll.
  const blade=62;
  function tip(model,a){
    if(a.volleyOnly)return;
    const d=model.userData,actor=d.squad.actors[a.leader],gun=actor.parts.gun;
    if(!gun?.o)return;
    const p=gun.o.map((x,j)=>x+gun.u[j]*blade+1.38*gun.v[j]+1.6*gun.w[j]);
    return d.unit.localToWorld(actor.muzzle.clone().fromArray(p));
  }
  function spacing(n,side,front,guns,work=false){
    const lane=front?side*(n===3?19:26):side*13-6;
    if(work)return lane+side*(front?22:11);
    if(!guns)return lane;
    return lane+(front?(side===0?-9:side*10):side*5-(n===5?4.5:0));
  }

  // The point of a level musket reaches about 85 model units in front
  // of its owner. At a parapet, lift the points and halt outside the wall.
  function front(a,distance,size){
    const edge=a.wall?distance-a.wall/size:distance;
    return Math.max(32,edge-(a.wall?32:a.guns?77:a.work?85:102)-(a.work&&!a.guns?19.5/size:0));
  }

  function schedule(plans,combat,models,speed,st,destroyed){
    const p=plans.find(q=>q.id===combat.attacker);
    const model=models.get(p?.id),d=model?.userData;
    if(!d||(d.kind!==3&&d.kind!==4)||!p.origin||!p.aim)return;
    const {target,unit,origin,aim}=p;
    const cell=st.cells[target.cell];
    if(!cell||st.cells[unit.cell]?.sea||cell.sea||target.layer==='air'||target.category==='naval')return;
    const fort=target.category==='fort',guns=target.category==='artillery';
    const work=['trench','bunker','fence'].includes(cell.installationKind);
    const bombs=!!(fort||work||cell.buildingKind);
    if(!bombs&&(d.kind!==4||!(guns||target.category==='infantry')))return;
    const dx=aim.x-origin.x,dz=aim.y-origin.y,range=Math.hypot(dx,dz);
    if(range<1)return;
    const wall=fort?(/small/.test(target.profile)?17:/large|coastal/.test(target.profile)?25:22):0;
    // The outer file(s) run forward; the line fires through the open
    // centre, never across the back of a man throwing a grenade.
    const n=d.slots.length,wing=bombs?(n===5?[0,2]:[0]):[];
    const cover=d.slots.map((_,i)=>i).filter(i=>!wing.includes(i));
    const shots=cover.map((_,i)=>bombs?.93+.109*i:.83+.029*i);
    // At a fortress the Guard covers the throwers with
    // musket fire. Resolve the hit at the burst and recall the throwers.
    const volleyOnly=d.kind===3||fort;
    const replies=plans.filter(q=>q!==p);
    const impact=Math.max(volleyOnly?2.30:bombs?4.10:3.24,...replies.map(q=>(q.hitAt+q.delay)*speed*.001));
    const burst=volleyOnly?impact:bombs?2.30:0;
    // Only a surviving detachment can leave a single fallen man in view.
    // The follow-through extends the animation, never the hit schedule.
    const victimId=p.targetId??target.id;
    const casualty=(guns||target.category==='infantry')&&p.damage>0&&!destroyed.has(victimId);
    const finish=!volleyOnly&&casualty&&!destroyed.has(p.id)?1.46:0;
    const end=impact+finish+(volleyOnly?1.42:2.28);
    const a=p.assault={wall,guns,work,bombs,volleyOnly,wing,cover,shots,burst,impact,finish,
      duration:end*1000/speed,lethal:destroyed.has(p.id),origin,victimId,casualty:!volleyOnly&&casualty,
      blastCasualty:bombs&&casualty};
    if(volleyOnly)a.contact=origin;
    else{
      // Follow an outside man around the edge of a trench or gun carriage.
      a.leader=guns?0:work?Math.ceil(n/2)-1:1;
      const size=model.scale.x*d.unit.scale.x;
      const mark=front(a,range/size,size);
      const ratio=(mark-8)*size/range;
      a.contact={x:origin.x+dx*ratio,y:origin.y+dz*ratio};
      const reach=(mark+85)*size/range;
      const lateral=(spacing(n,d.slots[a.leader].lateral,true,guns,work)+3)*size/range;
      a.point={x:origin.x+dx*reach-dz*lateral,z:origin.y+dz*reach+dx*lateral};
    }
    p.delay=0;p.hitAt=impact*1000/speed;
    p.firstShot=shots[0]*1000/speed;
    // A real counter-shot meets the incoming line. Keep the complete
    // wind-up, including any delay needed to turn an emplacement.
    for(const q of replies)q.delay=Math.max(q.delay,p.hitAt-q.hitAt);
    return a;
  }

  function frame(d,fire,time,distance,size,floor){
    const a=fire.assault,t=(time-fire.started-fire.delay)*fire.speed*.001;
    const hit=a.impact,signal=a.bombs?a.burst-.11:1.40;
    if(a.volleyOnly){
      const age=t-hit,close=pulse(t,.12,.65,hit+.72,hit+1.31);
      // The officer stays behind the firing party and signals the recall.
      const officer={x:1,z:d.slots.length===5?57:49,weight:close,
        order:Math.max(pulse(t,.07,.37,.54,.81),pulse(age,-.17,.11,.35,.71)),
        walk:Math.max(pulse(t,.10,.30,.51,.68),pulse(age,.68,.84,1.15,1.34))};
      return {a,t,hit,age,distance,close,last:front(a,distance,size),officer};
    }
    const last=front(a,distance,size),age=t-hit,withdraw=age-a.finish;
    const close=pulse(t,.12,.65,hit+a.finish+1.49,hit+a.finish+2.20);
    // A quick, compact approach. The rear rank steps off first on the
    // return, so the two ranks clear each other as they turn about.
    const out=ease(t,signal,hit-.37);
    const back=ease(withdraw,.82,1.99);
    const turn=pulse(withdraw,.55,.87,1.91,2.25);
    const order=Math.max(pulse(t,.07,.37,.54,.81),pulse(t,signal-.28,signal+.13,hit,hit+.27),
      a.finish?pulse(withdraw,-.15,.14,.30,.60):0);
    const officer={
      x:mix(1,last-18,out*(1-back)),z:d.slots.length===5?57:49,
      weight:close,facing:-turn*Math.PI,order,
      walk:Math.max(pulse(t,.10,.30,.51,.68),pulse(t,signal,signal+.25,hit-.49,hit-.29),
        pulse(withdraw,.57,.86,1.93,2.23))
    };
    const local=p=>p&&d.unit.worldToLocal(d.squad.actors[a.leader].muzzle.clone().set(p.x,p.y,p.z));
    const victim=age>=-1&&withdraw<.83&&local(a.victim);
    const ground=a.finish&&age>=.67&&withdraw<.83&&local(a.ground);
    return {a,t,hit,age,withdraw,distance,close,signal,last,officer,victim,ground,floor};
  }

  // Match the two grips in soldier.js. The second thrust raises the butt
  // close to the shoulder, keeping the blade well clear of the front foot.
  function setPoint(victim,floor,x,z,low=false){
    const unit=1/Math.hypot(1,.054);
    const shaft=(blade+1.6*.054)*unit;
    const reach=Math.hypot(shaft,1.38),offset=Math.atan2(1.38,shaft);
    const lateral=4.5+(1.6-.054*blade)*unit;
    let pitch,face,at=x;
    for(let step=0;step<(low?5:2);step++){
      const height=victim.y-(floor?.(at,z)??0)-(low?58:52);
      pitch=Math.max(low?-1.24:-.73,Math.min(-.082,Math.asin(limit(height/reach,.94))-offset));
      const along=(low?20:27)+reach*Math.cos(pitch+offset),radius=Math.hypot(along,lateral);
      face=limit(Math.atan2(lateral,along)-Math.asin(limit((victim.z-z)/radius,.61)),.68);
      at=x+Math.max(-20,Math.min(low?120:64,victim.x-x-along*Math.cos(face)-lateral*Math.sin(face)));
    }
    return {pitch,face,at};
  }

  function drill(frame,d,fire,i){
    const {a,t,hit,age,withdraw,distance,close,signal,last}=frame;
    const slot=d.slots[i],n=d.slots.length;
    const f=slot.front,side=slot.lateral,wing=a.wing.indexOf(i),cover=a.cover.indexOf(i);
    // Right-handed stocks pass through the gaps between the leading
    // files. The rear rank dresses a little to the left of each gap.
    const wide=wing>=0,packed=spacing(n,side,f,false);
    const volley=cover<0?0:t-a.shots[cover];
    const aim=cover<0?0:pulse(volley,-.45,-.10,.059,.40);
    const recoil=cover<0?0:pulse(volley,-.002,.043,.079,.25);
    const form=pulse(t,.104,.27,.52,.73);
    const ready=d.fromReady*(1-ease(t,0,.28))+pulse(t,.28,.66,hit+a.finish+.36,hit+a.finish+.76);
    const crouch=f?Math.max(d.fromReady*(1-ease(t,0,.26)),
      cover>=0?pulse(volley,-.59,-.29,.12,.55):0):0;
    const pose={ready,aim,recoil,crouch,load:0};
    if(wide){
      const flight=.73-.097*wing;
      const elapsed=t-a.burst+flight;
      if(elapsed>-.85&&elapsed<flight){
        pose.throwTime=elapsed;pose.flight=flight;pose.volley=fire;
      }
    }
    const x0=mix(slot.x,f?17:-15,close);
    const skirt=wide?side*(n===5?43:35):f?side*26:side*15-7;
    const throwFrom=17+Math.min(57,(last-17)*.58);
    if(a.volleyOnly){
      // Only the designated throwers leave the line. They stay square
      // to the target through the burst so the projectile cannot turn
      // with their shoulders, then wheel outside the men reloading.
      const run=wide?pulse(t,.21,1.12,hit+.22,hit+1.12):0;
      const x=mix(x0,throwFrom,run),z=mix(slot.z,skirt,close);
      const facing=wide?-side*Math.PI*pulse(age,.035,.32,1.01,1.36):
        aim*Math.atan2(z,Math.max(85,distance-x));
      const walk=wide?Math.max(pulse(t,.16,.36,.93,1.16),pulse(age,.06,.27,1.08,1.35)):
        .48*Math.max(form,pulse(age,.70,.88,1.18,1.35));
      if(!wide)pose.load=clamp((volley-.29)/1.43);
      return {...pose,x,z,facing,walk};
    }
    const start=signal+(f?0:.053),beat=age-(i===a.leader?0:f?.035:.066);
    const fireLine=pulse(t,.13,.66,signal,signal+.54);
    const route=wide?pulse(t,.21,1.12,signal,hit-.13):0;
    const arrive=ease(t,start,hit-.36);
    const reverse=withdraw+(f?0:.075);
    const back=ease(reverse,.83,2.05);
    const charge=arrive*(1-back);
    const dash=wide?Math.max(0,throwFrom-x0)*route*(1-arrive):0;
    // A man beside the burst can be considerably closer than the centre.
    // Shorten the last step for the whole rank rather than backing the
    // leading file into the man behind him.
    const room=frame.victim&&a.blastCasualty?Math.min(32,Math.max(0,last+78-frame.victim.x))*
      pulse(age,-.91,-.35,a.finish+.30,a.finish+.83):0;
    let x=mix(x0,last-room-(f?0:32),charge)+dash;
    let z=mix(slot.z,packed,close);
    z=mix(z,skirt,fireLine);
    // The gun detachment occupies the centre. Close down either side
    // of the carriage instead of putting a file inside a wheel.
    if(a.guns||a.work)z+=(spacing(n,side,f,a.guns,a.work)-packed)*charge;
    // Open the files by one shoulder before wheeling to the right.
    z+=side*6*pulse(withdraw,.45,.68,1.35,1.70);
    const pivot=pulse(reverse,.68,.95,1.89,2.24);
    let facing=-Math.PI*pivot+aim*Math.atan2(z,Math.max(85,distance-x));
    let walk=Math.max((wide?.93:.53)*form,wide?pulse(t,.18,.42,.93,1.16):0,
      pulse(t,start,start+.25,hit-.55,hit-.30),pulse(reverse,.55,.88,1.96,2.22));
    // Rear points stay high in the gaps over the front rank. Level the
    // leading rank only for the last paces, then draw the steel back.
    const weight=pulse(t,start-.055,start+.51,hit+a.finish+.44,hit+a.finish+.69);
    let thrust=pulse(beat,-.245,0,.105,.39)*(f?1:.44);
    let coil=(pulse(beat,-.65,-.33,-.245,0)+.74*pulse(beat,.105,.39,.40,.63))*(f?1:.51);
    let plunge=a.wall?-.18:-.36,plant=0;
    if(i===a.leader&&frame.victim){
      const fit=setPoint(frame.victim,frame.floor,x,z);
      // Wait for the defender to come to rest. Take the last step, plant
      // both feet, then dip the point without sliding the actor forward.
      if(frame.ground){
        const step=ease(age,.68,1.10);
        const lane=frame.ground.z-limit(frame.ground.z-z,16);
        const low=setPoint(frame.ground,frame.floor,x,lane,true);
        const stride=clamp(Math.hypot(lane-z,low.at-fit.at)/26);
        z=mix(z,lane,step*(1-ease(withdraw,.32,.83)));
        fit.at=mix(fit.at,low.at,step);
        fit.face=mix(fit.face,low.face,step);
        fit.pitch=mix(fit.pitch,low.pitch,step);
        walk=Math.max(walk,stride*pulse(age,.66,.78,.99,1.12),pulse(withdraw,.29,.46,.67,.88));
        plant=pulse(age,.90,1.12,a.finish+.31,a.finish+.57);
        coil+=pulse(withdraw,-.56,-.34,-.245,0)+.68*pulse(withdraw,.10,.35,.38,.60);
        thrust+=pulse(withdraw,-.245,0,.10,.35);
      }
      const blend=pulse(beat,-.84,-.20,a.finish+.32,a.finish+.83);
      plunge=mix(plunge,fit.pitch,blend);
      facing+=fit.face*blend;
      x=mix(x,fit.at,blend);
    }
    const pitch=f?mix(mix((a.wall?.36:.155)+coil*.36,-.30,plant),plunge,thrust):.91+.30*coil-.45*thrust;
    return {...pose,x,z,facing,walk,bayonet:{weight,thrust,pitch,coil,plant}};
  }
  return {schedule,frame,drill,tip};
})();
