'use strict';
// Position guns in map coordinates. The rendering pass and the native combat
// timeline share a single gun location. Neither modifies the battle state.
window.GloryBatteries=(()=>{
  const clamp=t=>Math.max(0,Math.min(1,t));
  const smooth=t=>t*t*(3-2*t);
  const B=Ew4Battlefield;
  const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  // Look to either side of this point on the same arc-length spline as
  // the unit badge. Sampling a window gives a carriage room to turn.
  function course(m,width,time,initial){
    const n=m.path.length-1;
    if(n<1)return initial;
    const p=m.travelProgress??clamp((time-m.started)/(m.stepMs*n))*n;
    const probe=m.courseProbe??={path:m.path,started:0,stepMs:1};
    const a=B.pose(probe,width,p-.45),b=B.pose(probe,width,p+.45);
    const angle=-Math.atan2(b.y-a.y,b.x-a.x);
    // Unwrap the curve across the ±pi seam before easing out of rest.
    const desired=(m.courseAngle??initial)+angleDelta(m.courseAngle??initial,angle);
    m.courseAngle=desired;
    const blend=smooth(clamp((time-m.started)/m.stepMs/Math.min(.31,n*.24)));
    return initial+(desired-initial)*blend;
  }
  function march(model,m,pose,heading,time,step){
    const d=model.userData;
    let walk=d.march;
    if(!walk||walk.motion!==m){
      walk=d.march={motion:m,from:heading,x:pose.x,z:pose.z,
        heading:heading,stride:0,turn:0,weight:0,
        item:d.team?.item,tick:d.team?.tick};
    }
    const distance=Math.hypot(pose.x-walk.x,pose.z-walk.z)/pose.scale;
    const turn=angleDelta(walk.heading,heading);
    if(step!=null)walk.weight=step;
    else{
      const t=Math.max(0,(time-m.started)/m.stepMs),n=m.path.length-1;
      walk.weight=smooth(clamp(t/.18))*smooth(clamp((n-t)/.18));
    }
    walk.delta=distance;walk.angle=turn;
    walk.turn+=turn;
    walk.stride+=distance/d.scale;
    walk.heading+=turn;
    walk.x=pose.x;walk.z=pose.z;
    return walk;
  }
  // The staff moves rigidly in the hand. Bake its fixed fittings once so
  // the entire detail costs four draws (two men, pole and cloth) at rest.
  function batchStaff(T,flag){
    const pieces=[];
    flag.traverse(m=>{if(m.geometry?.type==='CylinderGeometry')pieces.push(m);});
    if(pieces.length<2)return;
    const staff=pieces[0].parent,xyz=[],normal=[],color=[],index=[];
    for(const m of pieces){
      m.updateMatrix();
      const g=m.geometry.applyMatrix4(m.matrix),base=xyz.length/3;
      for(const i of g.index.array)index.push(base+i);
      xyz.push(...g.attributes.position.array);
      normal.push(...g.attributes.normal.array);
      const {r,g:green,b}=m.material.color;
      for(let i=0;i<g.attributes.position.count;i++)color.push(r,green,b);
      m.removeFromParent();g.dispose();
    }
    for(const mat of new Set(pieces.map(m=>m.material)))mat.dispose();
    const g=new T.BufferGeometry();
    g.setIndex(index);
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
    g.setAttribute('color',new T.Float32BufferAttribute(color,3));
    staff.add(new T.Mesh(g,new T.MeshPhongMaterial({vertexColors:true,shininess:42})));
  }
  // Keep the parade detail attached to its battery for inspection and disposal.
  // The two escorts follow separate world-space paths, independent of recoil,
  // wheel lift and carriage heading. The real gun team stays with the wheels.
  function escort(T,model,column,st,u,ready,time,changed,cover){
    const weight=column.weight;
    let guard=model.userData.escort;
    if(!weight){
      if(!guard?.root.visible)return false;
      guard.root.visible=false;
      return true;
    }
    if(!guard){
      const root=new T.Group(),meshes=[];
      root.name='battery-escort';root.matrixAutoUpdate=false;
      const nation=['gb','es','common','pu','us','fr','ru','au','tk'][parseInt(ready,10)%10]??'common';
      const faction=st.factions?.find(f=>f.id===u.owner);
      const actors=['flag','officer'].map((role,index)=>{
        const actor=WatchFoot(T,{role,index,nation,faction});
        root.add(actor.root);
        return actor;
      });
      batchStaff(T,actors[0].root);
      root.traverse(m=>{if(m.isMesh)meshes.push(m);});
      model.add(root);guard=model.userData.escort={root,actors,meshes};
      changed=true;
    }
    const {root,actors}=guard;
    if(changed||!root.visible){
      root.visible=true;
      model.updateMatrix();
      root.matrix.copy(model.matrix).invert();root.matrixWorldNeedsUpdate=true;
      changed=true;
    }
    if(guard.weight!==weight){
      const fade=weight<1;
      for(const m of guard.meshes){
        const mat=m.material;
        if(mat.transparent!==fade){mat.transparent=fade;mat.needsUpdate=true;}
        mat.opacity=weight;mat.depthWrite=!fade;m.castShadow=weight>.54;
      }
      guard.weight=weight;changed=true;
    }
    for(let i=0;i<actors.length;i++){
      const actor=actors[i],m=actor.root,p=column.people[i];
      const yaw=p.yaw+Math.PI/2;
      if(actor.walk!==p.walk||actor.travel!==p.travel||actor.cover!==cover){
        // WatchFoot's stride is in figure space. Integrate each step at
        // the current size, including the backward steps into the court.
        const ahead=(p.x-m.position.x)*Math.cos(p.yaw)-(p.z-m.position.z)*Math.sin(p.yaw);
        const stride=Math.abs(p.travel-(actor.travel??0))/p.scale;
        actor.step=p.walk?(actor.step??0)+(ahead<0?-stride:stride):0;
        actor.update({time:time*.001,walk:p.walk,travel:actor.step,cover});
        actor.cover=cover;
        actor.walk=p.walk;actor.travel=p.travel;changed=true;
      }
      if(m.position.x!==p.x||m.position.y!==p.y||m.position.z!==p.z||
          m.rotation.y!==yaw||m.scale.x!==p.scale){
        m.position.set(p.x,p.y,p.z);m.rotation.y=yaw;m.scale.setScalar(p.scale);
        changed=true;
      }
    }
    return changed;
  }
  function create(T,scene,plots,height,discard,bearings,upgrades,garrison,woods){
    const models=new Map(),footing=new Map();
    let moving=false;
    function layout(p){
      let best,score=-Infinity;
      // A clear apron in front of the town, or beside it on a riverbank.
      for(const [u,v,priority] of [[0,1,6],[1,0,3],[-1,0,2],[0,-1,0]]){
        let value=priority;
        for(const k of [-13,0,13]){
          const h=height(p.x+u*17+v*k,p.y+v*17-u*k);
          if(h<3)value-=14;
          value-=Math.abs(h-5)*.3;
        }
        if(value>score){score=value;best={u,v};}
      }
      return best;
    }
    // Check a complete wheel footprint, especially on narrow river bends.
    // Cache per terrain placement so the resting model never wanders.
    function ground(cell,center,emplacement){
      const key=cell*2+Number(!!emplacement);
      const a=bearings.get(cell)??0;
      if(footing.get(key)?.a!==a){
        const base=emplacement?-5:0,size=emplacement?.78:1;
        const u=Math.sin(a),v=Math.cos(a);
        let best,least=Infinity;
        for(const scale of [size,size-.08,size-.16]){
          for(let dz=-6;dz<=(emplacement?3:6);dz+=3)for(let dx=-6;dx<=6;dx+=3){
            let cost=Math.hypot(dx,dz)+(size-scale)*45;
            const x=dx*v+(base+dz)*u,z=(base+dz)*v-dx*u;
            if(cost>=least)continue;
            for(let j=0;j<16;j++){
              const a=j*Math.PI/8;
              const h=height(center.x+x+20*scale*Math.sin(a),center.y+z+20*scale*Math.cos(a));
              if(h<2.9)cost+=10;
            }
            if(cost<least){best={dx:x,dz:z,scale,a};least=cost;}
          }
        }
        footing.set(key,best);
      }
      return footing.get(key);
    }
    // Ease into the town square or tuck in behind a parapet at either end of
    // the path. Staggered gun teams keep the front of the cell unobstructed.
    function berth(st,p,motion,slots,pose,branch,unit){
      const cell=p.cell??unit.cell;
      // Only the origin and destination can host a stationary garrison.
      if(motion&&cell!==motion.path[0]&&cell!==motion.path.at(-1))return;
      const center=motion?B.point(cell,st.width):p;
      const weight=motion?smooth(clamp(1-Math.hypot(pose.x-center.x,pose.z-center.y)/29)):1;
      if(!weight)return;
      pose.cover=garrison.cover(unit.id);
      const plot=plots.get(cell);
      const c=st.cells[cell],post=branch&&!c.installationKind&&plot?.yard?.[branch];
      if(post)return garrison.place(post,cell,center,weight,pose,unit);
      if(plot?.fieldPost&&!c.installationKind){
        const field=plot.fieldPost;
        pose.x+=(field.x-center.x)*weight;
        pose.z+=(field.z-center.y)*weight;
        woods.scaleUnit(field,weight,pose,branch,unit);
        return;
      }
      if(c.installationKind||!plot){
        const {dx,dz,scale}=ground(cell,center,c.installationKind);
        pose.x+=dx*weight;pose.z+=dz*weight;pose.scale-=(1-scale)*weight;
        if(!c.installationKind)woods?.berth(cell,weight,slots,pose,branch,unit);
        if(plot)slots.set(cell,weight*(1-.91*upgrades.focus(cell)));
      }else{
        const {u,v}=plot.apron;
        // Temporarily clear the frontage for the scaffold. The garrison
        // remains on its original side, inside the same cell.
        const work=upgrades.focus(cell),offset=(15+9*work)*weight;
        pose.x+=u*offset;pose.z+=v*offset;
        pose.scale-=(.38+.29*work)*weight;
        slots.set(cell,weight*(1-.82*work));
      }
    }
    // Average the support under both wheels, especially at the edge of a bridge.
    function roadHeight(x,z,w){
      const h=height(x,z);
      if(!w)return h;
      const neighbors=height(x+3,z)+height(x-3,z)+height(x,z+3)+height(x,z-3);
      return h+(neighbors*.25-h)*w*.78;
    }
    function sync(st,motions,facings,time,combat,deaths,slots=new Map(),training){
      const present=new Set();
      let incoming;
      if(combat?.size)for(const f of combat.values())if(f.charge?.salvo?.length){incoming=f;break;}
      let dirty=false;moving=false;
      const library=libraries.get('army_artillery');
      if(!library&&st.units.some(u=>u.category==='artillery'))battlefield.requestLibrary('army_artillery');
      for(const u of st.units){
        if(u.category!=='artillery'||u.constructionTurns)continue;
        const motion=motions.get(u.id),p=motion?B.pose(motion,st.width,time):B.point(u.cell,st.width);
        if(st.cells[p.cell??u.cell]?.sea)continue;
        const profile=visualProfile(u,st),ready=profile?.motions?.ready;
        const key=u.profile+'/'+u.owner+'/'+ready;
        const death=deaths?.get(u.id);
        let model=models.get(u.id);
        if(model&&(model.userData.key!==key||model.userData.wreck&&!death)){discard(model);model=null;}
        if(!model){
          model=GloryArtillery.build(T,u.profile);
          model.userData.key=key;model.userData.flip=u.facing===0?-1:1;
          models.set(u.id,model);scene.add(model);dirty=true;
        }
        present.add(u.id);
        const pose={x:p.x,z:p.y,scale:1};
        const cell=p.cell??u.cell;
        const yard=berth(st,p,motion,slots,pose,'gun',u);
        const fire=combat?.get(u.id);
        const column=!motion&&!fire&&!death&&yard?.column;
        const cover=motion||fire||death?0:pose.cover||0;
        // Wreck physics operates on the gun's individual mesh children.
        if(!column&&model.userData.escort){
          discard(model.userData.escort.root);delete model.userData.escort;dirty=true;
        }
        if(death&&model.userData.recoil!=null&&(model.userData.team||!library||!ready)){
          const t=clamp((time-death.started)/death.duration);
          GloryArtillery.wreck(T,model,death,t);
          moving=moving||t<1;dirty=true;
          continue;
        }
        const facing=motion?p.facing:facings.get(u.id)??(u.facing===0?-1:1);
        const work=bearings.get(cell);
        const angle=work??.06;
        const standing=Math.cos(angle)*facing<0?angle+Math.PI:angle;
        const rest=yard?.yaw??(yard?standing+angleDelta(standing,yard.angle-Math.PI/2)*yard.blend:standing);
        const previous=model.userData.march;
        let yaw=model.userData.lastYaw??rest,recoil=0,walk;
        if(fire?.aim){
          const target=-Math.atan2(fire.aim.y-pose.z,fire.aim.x-pose.x);
          if(model.userData.fire!==fire){
            model.userData.fire=fire;
            model.userData.before=model.rotation.y;
          }
          const t=time-fire.started,from=model.userData.before;
          const arc=Math.atan2(Math.sin(target-from),Math.cos(target-from));
          yaw=from+arc*smooth(clamp(t/Math.max(1,Math.min(320,fire.shot*.72))));
          const age=(t-fire.shot)*fire.speed;
          if(!model.userData.salvo&&age>0&&age<475)recoil=Math.min(1,age/63)*(1-smooth(clamp((age-63)/412)));
          moving=moving||age<475;
          model.userData.lastYaw=yaw;
        }else if(motion&&motion.path.length>1){
          const from=previous?.motion===motion?previous.from:model.rotation.y;
          let heading=course(motion,st.width,time,from);
          if(yard&&cell===motion.path.at(-1))heading+=angleDelta(heading,rest)*yard.blend;
          walk=march(model,motion,pose,heading,time);
          yaw=model.userData.lastYaw=walk.heading;
          moving=true;
        }else if(yard?.walk>0&&!death){
          walk=march(model,yard.route,pose,rest,time,yard.walk);
          yaw=model.userData.lastYaw=walk.heading;
          moving=true;
        }else if(yard&&!death){
          // A counter-battery shot can leave the barrel pointing at a wall.
          // Ease the carriage back onto its original line after the volley.
          const turn=angleDelta(yaw,rest),dt=Math.max(0,time-(model.userData.lastTick??time));
          yaw=Math.abs(turn)<.001?rest:yaw+turn*Math.min(1,dt/85);
          if(yaw!==rest)moving=true;
          model.userData.lastYaw=yaw;
        }
        model.userData.lastTick=time;
        if(!walk)model.userData.march=null;
        if(library&&ready){
          // syncMotions has already run for this frame. Consume the same
          // selection clock, rest pose and cancellation as the 2D renderer.
          const idle=library.byName.get(ready);
          let item=idle,tick=0;
          if(fire){
            battlefield.unitMotions.set(u.id,{action:'ready',playing:false});
            const t=time-fire.started-(fire.delay||0);
            const segment=t>=0&&fire.segments?.find(s=>t<s.end);
            if(segment){
              item=library.byName.get(segment.name)||idle;
              tick=(t-segment.start)*segment.speed*library.fps/1000;
            }
          }else if(walk){
            // Blend out of the real selected stance, including a raised
            // match or sword. Waiting for native move art leaves guns frozen.
            if(walk.item?.name.endsWith('捂耳朵')&&walk.tick===0)item=walk.item;
            else if(motion&&walk.item===idle&&time-motion.started<.21*motion.stepMs)tick=walk.tick;
          }else if(!cover&&(battlefield.unitMotions.has(u.id)||p.moving)){
            // A move restores selection. The crew already returned to
            // that pose when braking; don't drop the match and raise it again.
            if(previous?.item?.name.endsWith('捂耳朵')&&previous.tick===0&&
               battlefield.motionSelection?.id===u.id&&!previous.weight){
              // Artillery's native selection clip ends on the first attack pose.
              battlefield.unitMotions.set(u.id,{action:'attack',playing:false});
            }
            const pose=battlefield.motionPose(u,profile,library,facing,time,!!p.moving);
            item=pose.item||idle;tick=pose.tick;
          }
          const shotAge=fire?.aim?(time-fire.started-fire.shot)*fire.speed:undefined;
          const struck=incoming?.charge.targetId===u.id&&!death&&!walk?
            (time-incoming.started)*incoming.speed*.001-incoming.charge.salvo[0]:-1;
          const practice=walk||motion||fire||cover||death||struck>=0?null:training?.pose(u.id);
          if(practice!=null)moving=true;
          if(GloryGunners.update(T,model,library,idle,item,tick,model.userData.flip,shotAge,walk,struck,cover,practice))dirty=true;
        }
        const s=pose.scale;
        const x=pose.x-Math.cos(yaw)*recoil*1.32*s,z=pose.z+Math.sin(yaw)*recoil*1.32*s;
        const lift=GloryArtillery.roll(model,walk?.delta??0,walk?.angle??0,walk?.weight??0);
        if(model.userData.team)model.userData.team.mesh.position.y=-lift;
        const groundY=roadHeight(x,z,walk?.weight??0)-.12;
        const y=lift*s+(yard?.column?yard.y:groundY+(yard?(yard.y-groundY)*yard.blend:0));
        const changed=model.position.x!==x||model.position.y!==y||model.position.z!==z||
          model.rotation.y!==yaw||model.scale.x!==s||model.userData.recoil!==recoil;
        if(changed){
          model.position.set(x,y,z);model.scale.setScalar(s);model.rotation.y=yaw;
          const tube=model.userData.tube;
          if(!model.userData.salvo)tube.position.x=(tube.userData.restX||0)-recoil*.87;
          model.userData.recoil=recoil;dirty=true;
        }
        if(column&&escort(T,model,column,st,u,ready,time,changed,cover))dirty=true;
        // Profiles can arrive after the first casualty frame.
        if(death){
          const t=clamp((time-death.started)/death.duration);
          GloryArtillery.wreck(T,model,death,t);
          moving=moving||t<1;dirty=true;
        }
      }
      for(const [id,model] of models)if(!present.has(id)){
        discard(model);models.delete(id);dirty=true;
      }
      for(const [cell,plot] of plots){
        const w=slots.get(cell)??0;
        if(w===plot.weight)continue;
        plot.weight=w;dirty=true;
        const {mesh,origin,apron}=plot;
        if(plot.yard||plot.fieldPost){
          mesh.visible=true;mesh.position.copy(origin);mesh.scale.setScalar(1);
        }else if(st.cells[cell].installationKind){
          mesh.scale.setScalar(1-.96*w);mesh.visible=w<.99;
        }else{
          mesh.visible=true;
          mesh.position.set(origin.x-apron.u*w*9,origin.y,origin.z-apron.v*w*9);
          mesh.scale.setScalar(1-.37*w);
        }
      }
      return dirty;
    }
    return {models,layout,ground,berth,sync,get moving(){return moving;}};
  }
  return {create,course};
})();
