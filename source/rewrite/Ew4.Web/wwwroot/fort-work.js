'use strict';
// The actual turn countdown controls each site, including on a restored board.
// No temporary actor or progress clock is written to the world or save file.
window.GloryFortWork=(()=>{
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>(x=clamp(x),x*x*(3-2*x));
  const bell=(t,a,b,c,d)=>ease((t-a)/(b-a))*ease((d-t)/(d-c));
  const turns={small_fortress:2,fortress:3,large_fortress:4,coastal_fort:3};
  const type=u=>u.profile.split('.').at(-2);
  const fort=u=>u.category==='fort'&&u.layer!=='air'&&turns[type(u)];
  // Keep a scaffold at every unfinished stage. A shortened build from
  // a general's skill simply advances several courses in one animation.
  const stage=(n,kind)=>n>0?.31+.40*(1-clamp((n-1)/(turns[kind]-1))):1;

  function watch(T,group){
    const {position,normal}=group.children[0].geometry.attributes;
    const {doors=[],signal,sections}=group.userData;
    const guns=sections.filter(s=>s.role==='gun');
    const pieces=[...guns,...doors,...(signal?[{start:signal.first,end:signal.end}]:[])];
    const xyz=position.array.slice(),norm=normal.array.slice();
    const m=new T.Matrix4(),rx=new T.Matrix4(),ry=new T.Matrix4(),v=new T.Vector3();
    function rotate(start,end,[x,y,z],yaw,a=0,elevation=0,slide=0){
      m.makeRotationY(yaw+a);
      const dx=x+slide*m.elements[8],dz=z+slide*m.elements[10];
      if(elevation)m.multiply(rx.makeRotationX(-elevation)).multiply(ry.makeRotationY(-a));
      for(let i=start;i<end;i+=3){
        v.set(xyz[i]-x,xyz[i+1]-y,xyz[i+2]-z).applyMatrix4(m);
        position.array[i]=v.x+dx;position.array[i+1]=v.y+y;position.array[i+2]=v.z+dz;
        v.fromArray(norm,i).applyMatrix4(m).toArray(normal.array,i);
      }
    }
    function seek(t){
      for(const d of doors)rotate(d.start,d.end,d.pivot,d.side*1.27*bell(t,0,.27,.68,.98));
      for(const [i,g] of guns.entries()){
        const u=t-.16*i/Math.max(1,guns.length-1);
        const ready=bell(u,.025,.23,.55,.83);
        const yaw=(g.heavy?.42:guns.length===1?.32:.177)*
          (bell(u,0,.17,.24,.48)-.81*bell(u,.24,.48,.61,.84));
        rotate(g.start,g.barrel,g.pivot,yaw);
        const [x,y,z]=g.pivot;
        rotate(g.barrel,g.end,[x,y+2.31*g.scale,z],yaw,g.angle,.256*ready,.82*ready*g.scale);
      }
      if(signal){
        const k=bell(t,0,.17,.71,1),[x,,z]=signal.head;
        for(let i=signal.first;i<signal.end;i+=3){
          const along=Math.hypot(xyz[i]-x,xyz[i+2]-z)/11;
          const wave=along*k,phase=t*15.7-along*6.1;
          position.array[i+1]=xyz[i+1]+wave*(2+.93*Math.sin(phase));
          position.array[i+2]=xyz[i+2]+wave*1.81*Math.cos(phase);
        }
      }
      position.needsUpdate=normal.needsUpdate=true;
    }
    function reset(){
      for(const {start,end} of pieces){
        position.array.set(xyz.subarray(start,end),start);
        normal.array.set(norm.subarray(start,end),start);
      }
      position.needsUpdate=normal.needsUpdate=true;
    }
    return {seek,reset};
  }

  // A brick carrier walks in through the two warning trestles. The helper
  // stays on the approach (on dry ground behind the coastal battery).
  function carrier(T,front,floor,coast){
    const xyz=new T.Vector3(),tip=new T.Vector3(),up=new T.Vector3(0,1,0);
    const item=new T.Object3D(),tint=new T.Color();
    function batch(geo,n,name){
      const m=new T.InstancedMesh(geo,new T.MeshLambertMaterial(),n);
      m.name=name;m.frustumCulled=false;m.count=0;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);front.add(m);
      return m;
    }
    const man=batch(new T.CylinderGeometry(1,1,1,8),33,'mason');
    const bricks=batch(new T.BoxGeometry(1,1,1),16,'masonry');
    const chips=batch(new T.IcosahedronGeometry(1,0),20,'mortar');
    const parts=[man,bricks,chips],tau=2*Math.PI;
    let amount;
    function put(m,color){
      item.scale.multiplyScalar(amount);item.updateMatrix();
      m.setColorAt(m.count,tint.setHex(color));m.setMatrixAt(m.count++,item.matrix);
    }
    function limb(a,b,r,color){
      tip.copy(b).sub(a);
      item.position.copy(a).lerp(b,.5);item.scale.set(r,tip.length(),r);
      item.quaternion.setFromUnitVectors(up,tip.normalize());
      put(man,color);
    }
    function box(x,y,z,w,h,d,c,a){
      item.position.set(x,y,z);item.scale.set(w,h,d);
      item.rotation.set(0,a,0);put(bricks,c);
    }
    function hide(){for(const m of parts)m.visible=false;}
    function seek(t,cycle){
      amount=bell(t,.225,.298,.748,.848);
      if(!amount){hide();return;}
      for(const m of parts){m.count=0;m.visible=true;}
      const q=cycle,forward=ease(q/.274),back=ease((q-.538)/.285);
      const angle=Math.PI*(ease((q-.363)/.178)+ease((q-.822)/.16));
      const ca=Math.cos(angle),sa=Math.sin(angle);
      const near=forward-back,travel=(forward+back)*tau*2;
      const weight=bell(q,0,.069,.154,.274)+bell(q,.538,.64,.752,.823);
      const dip=bell(q,.242,.313,.347,.413)+bell(q,.877,.933,.956,.999);
      const load=1-ease((q-.301)/.049)+ease((q-.931)/.049);
      const u=.84*near,v=27.9-(coast?7.65:6.85)*near;
      const ground=floor(u,v),bounce=.078*weight*Math.sin(2*travel);
      const origin=(x,y,z)=>new T.Vector3(u+ca*x+sa*z,ground+y+bounce,v+ca*z-sa*x);
      // The knees always bend along the line of travel. Feet plant
      // independently on the sloping ramp instead of sliding up the wall.
      for(const side of [-1,1]){
        const stride=.68*weight*side*Math.sin(travel);
        const heel=origin(side*.29,0,stride);
        heel.y=floor(heel.x,heel.z)+.15+.3*weight*Math.max(0,side*Math.cos(travel));
        const toe=heel.clone().add(xyz.set(-.45*sa,0,-.45*ca));
        const knee=origin(.31*side,1.22-.25*dip,stride*.52-.18-.52*dip);
        limb(heel,toe,.16,0x37281d);limb(heel,knee,.178,0x554633);
        limb(knee,origin(.25*side,2.15-.77*dip,0),.247,0x43403a);
      }
      const bend=.26+.49*dip+.06*load;
      limb(origin(0,1.94-.77*dip,0),origin(0,3.24-.97*dip,-bend),.54,0x71432c);
      limb(origin(0,2.14-.77*dip,-.045),origin(0,2.29-.77*dip,-.07),.56,0x332319);
      const y=3.23-.98*dip;
      const head=(lo,hi,r,c)=>limb(origin(0,y+lo,-bend-.17),origin(0,y+hi,-bend-.17),r,c);
      head(0,.61,.31,0xc18c5f);head(.52,.59,.65,0xc89958);head(.55,.94,.38,0x986537);head(.62,.74,.392,0x4b3023);
      const basket=origin(0,y-.73-.3*dip,-1.06);
      for(const side of [-1,1]){
        const swing=(1-load)*weight*.55*Math.sin(travel)*side;
        const shoulder=origin(.45*side,y,-bend);
        const elbow=origin(.59*side,y-.73,-.29+swing*.61);
        const hand=origin(.55*side,basket.y-ground-bounce-.62*(1-load),-1.04+.62*(1-load)+swing);
        limb(shoulder,elbow,.202,0xeee0bf);limb(elbow,hand,.14,0xc28a60);
      }
      if(load>.002){
        for(let layer=0;layer<3;layer++)
          box(basket.x,basket.y+layer*.26*load,basket.z,1.09,.24*load,.58,
            [0xab5c39,0xcc7950,0x8f472d][layer],angle);
      }
      for(let row=0;row<2;row++)for(let n=0;n<3;n++){
        const x=1.62+row*.72;
        box(x,floor(x,27.6)+.18+.35*n,27.6,.684,.335,1.35,n===1?0x92452c:0xbb7148,.06);
      }
      for(let j=0;j<16;j++){
        const k=(q*4+j/16)%1,a=j*2.4;
        const r=(.48+k*1.66),p=.215*Math.sin(k*Math.PI)*weight;
        item.position.set(u+r*Math.sin(a),ground+.18+k*.77,v+r*Math.cos(a));
        item.rotation.set(a,k*3,a);item.scale.set(p,p*.79,p);put(chips,j%3?0xb89970:0xe1c59c);
      }
      for(const m of parts){
        m.instanceMatrix.needsUpdate=true;
        if(m.instanceColor)m.instanceColor.needsUpdate=true;
      }
    }
    hide();
    return {seek,hide,dispose(){for(const m of parts)m.dispose();}};
  }

  // Reuse the upgrade derrick, but keep its hoist cycle independent of
  // masonry height. The loaded sling ascends, slews and lands on the deck.
  // On its return trip it carries only the wooden pallet and its lashings.
  function frontage(T,rig,local,pace,index){
    const mast=rig.root.children.find(o=>o.isGroup);
    const [,wheel,line,sling]=mast?.children||[];
    const attr=sling?.geometry.attributes.position,color=sling?.geometry.attributes.color;
    const cargo=[];
    if(attr){
      // The pallet, its hardwood rails and its masonry are one mesh.
      // Match only the brick colours defined by GloryUpgradeRig.
      const paint=new T.Color(),clay=new Set([0xa95237,0xba7654,0x964d3a]);
      for(let i=0;i<attr.count;i++){
        if(clay.has(paint.fromBufferAttribute(color,i).getHex()))
          cargo.push([i,attr.getY(i)]);
      }
    }
    let previous=1;
    function payload(load){
      if(load===previous)return;
      previous=load;
      for(const [i,y] of cargo)attr.setY(i,.194+(y-.194)*load);
      attr.needsUpdate=true;
    }
    function update(t,clock){
      const k=local(t);
      if(clock==null||k<.243||k>.79){
        if(mast)payload(1);
        rig.seek(k);return;
      }
      const swing=(clock*(1.22+.032*index)+index*.37)%1;
      rig.seek(.248+.107*swing/pace);
      if(!mast)return;
      const q=(clock/5.8+index*.183)%1;
      const sweep=bell(q,.48,.55,.67,.73);
      const land=bell(q,.55,.581,.64,.67);
      const height=mast.position.y,lift=(height+1.24)*bell(q,.322,.48,.73,.918)-1.24*land;
      mast.rotation.y=-.37*(1-sweep);
      sling.position.y=lift-height;
      wheel.rotation.z=lift/.69;
      line.scale.y=3.65-1.87-sling.position.y;
      payload(bell(q,.266,.328,.576,.633));
    }
    return update;
  }

  function works(T,group,height){
    const mesh=group.children[0],attr=mesh.geometry.attributes.position;
    const xyz=attr.array,bind=xyz.slice(),{signal,sections}=group.userData;
    // Compute the bounds before any triangles are hidden below a course.
    mesh.geometry.computeBoundingSphere();
    const small=group.name==='small_fortress',coast=group.name==='coastal_fort';
    const large=group.name==='large_fortress',angle=coast?0:small?.54:large?.15:.22;
    const wall=coast?6.9:small?8.45:large?11.15:9.75;
    const root=new T.Group(),rigs=[];
    const {x,y,z}=group.position,ca=Math.cos(group.rotation.y),sa=Math.sin(group.rotation.y);
    const ground=(u,v)=>height(x+ca*u+sa*v,z+ca*v-sa*u)-y;
    function scaffold(bearing,r,width,h,hoist=false,shift=0){
      const a=angle+bearing,u=r*Math.sin(a),v=r*Math.cos(a);
      // The base extends into the glacis; no timber post floats above a
      // descending hillside. Tower stagings stand on the parade ground.
      const floor=Math.min(0,ground(u,v),ground(u+Math.cos(a)*width/2,v-Math.sin(a)*width/2),
        ground(u-Math.cos(a)*width/2,v+Math.sin(a)*width/2))-.24;
      const k=1.58,pace=1.36+rigs.length*.08,rig=GloryUpgradeRig(T,{width:width/k,height:(h-floor)/k,hoist,pace});
      rig.root.position.set(u,floor,v);rig.root.rotation.y=a;rig.root.scale.setScalar(k);
      root.add(rig.root);rigs.push(frontage(T,rig,t=>clamp((t-shift)/.927),pace,rigs.length));
    }
    if(coast){
      for(const side of [-1,1])scaffold(side*Math.PI/2,20.3,17.5,6.35,side<0,side<0?0:.04);
    }else{
      const faces=large?5:4;
      for(let i=0;i<faces;i++){
        scaffold(i*2*Math.PI/faces,small?17.7:large?18.86:17.54,i?12:14,
          wall+(i?-.15:1.22),i===0,.032*i/faces);
      }
    }
    const keep=sections.find(s=>s.role==='keep');
    if(keep){
      const [u,b,v]=keep.pivot,k=1.51;
      const rig=GloryUpgradeRig(T,{width:6.52,height:(signal.foot-b-2.04)/k,pace:1.25});
      rig.root.position.set(u+Math.sin(angle)*4.78,b,v+Math.cos(angle)*4.78);
      rig.root.rotation.y=angle;rig.root.scale.setScalar(k);
      root.add(rig.root);rigs.push(frontage(T,rig,t=>clamp((t-.34)/.645),1.25,rigs.length));
    }
    // The gate faces the approach. Put the work notice and caution
    // pennant either side of the bridge, clear of the mobile scaffolds.
    const signRoot=new T.Group();signRoot.rotation.y=coast?Math.PI:angle;root.add(signRoot);
    const cs=Math.cos(signRoot.rotation.y),sn=Math.sin(signRoot.rotation.y);
    const signs=GloryUpgradeSigns(T,{root:signRoot,kind:'fort',special:true,
      fresh:signRoot,fronts:[{z:coast?20:21.6}],
      ground:(u,v)=>ground(cs*u+sn*v,cs*v-sn*u)});
    const approach=(u,v)=>{
      const grade=ground(cs*u+sn*v,cs*v-sn*u);
      const start=coast?17.3:small?22.08:large?21.7:19.91;
      return Math.max(grade,(coast?2.51:1.86)*ease((start+4.1-v)/4.1));
    };
    const labourer=carrier(T,signRoot,approach,coast);
    const offset=Math.abs((x*.119+z*.27)%5.8);
    function animate(t,seconds){
      if(seconds==null)labourer.hide();
      else{
        seconds+=offset;
        labourer.seek(t,seconds/5.8%1);
        // Keep the loose end of the caution pennant moving in the breeze.
        if(t>.21&&t<.81)signs(.5+.25*Math.sin(seconds*1.6));
      }
      for(const rig of rigs)rig(t,seconds);
    }
    group.add(root);

    // Do not redraw a scaled-down final model. Grow only the vertical
    // faces straddling a course. Horizontal details appear when supported.
    function course(start,end,top){
      for(let i=start;i<end;i+=9){
        if(Math.min(bind[i+1],bind[i+4],bind[i+7])>top)xyz.fill(0,i,i+9);
        else for(let j=i;j<i+9;j+=3){
          xyz[j]=bind[j];xyz[j+1]=Math.min(top,bind[j+1]);xyz[j+2]=bind[j+2];
        }
      }
    }
    function seek(t){
      signs(t);
      animate(t,null);
      const top=-.64+(wall+3.05)*ease((t-.024)/.68);
      let prev=0,n=0;
      for(const piece of sections){
        const {start,end,role}=piece;
        course(prev,start,top);
        if(role==='gun'){
          // Roll out each gun only after its wooden racer is finished.
          const u=ease((t-.748-n++*.022)/.117);
          if(!u)xyz.fill(0,start,end);
          else{
            const dx=(1-u)*3.71*Math.sin(piece.angle),dz=(1-u)*3.71*Math.cos(piece.angle);
            for(let i=start;i<end;i+=3){
              xyz[i]=bind[i]-dx;xyz[i+1]=bind[i+1]+(1-u)*1.92;xyz[i+2]=bind[i+2]-dz;
            }
          }
        }else if(role==='keep'){
          course(start,signal.first,Math.min(top,4)+(signal.head[1]-2)*ease((t-.29)/.591));
          const hoist=ease((t-.854)/.124);
          if(!hoist)xyz.fill(0,signal.first,signal.end);
          else for(let i=signal.first;i<signal.end;i+=3){
            const [hx,,hz]=signal.head;
            xyz[i]=hx+(bind[i]-hx)*hoist;
            xyz[i+1]=signal.foot+(bind[i+1]-signal.foot)*hoist;
            xyz[i+2]=hz+(bind[i+2]-hz)*hoist;
          }
        }else course(start,end,role==='turret'?top+7.2*ease((t-.535)/.255):top);
        prev=end;
      }
      course(prev,xyz.length,top);
      attr.needsUpdate=true;
    }
    function reset(){
      xyz.set(bind);attr.needsUpdate=true;
      labourer.dispose();root.removeFromParent();
      root.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
    }
    return {seek,reset,animate};
  }

  function create(T,keeps,height){
    const jobs=new Map(),sites=new Map();
    let stamped=0,watching=null,dirty=false,prior,units;
    function unitMap(st){
      if(st!==prior){
        prior=st;units=new Map();
        for(const u of st.units)if(fort(u))units.set(u.id,u);
      }
      return units;
    }
    function standDown(){
      if(!watching)return;
      watching.action.reset();watching=null;dirty=true;
    }
    function release(id){
      const site=sites.get(id);
      if(!site)return;
      site.action.reset();sites.delete(id);dirty=true;
    }
    let timer=0,last=-Infinity;
    function cancel(){if(timer)clearTimeout(timer);timer=0;}
    // Wake only the visible work sites. Idle jobs do not advance world
    // progress, replay construction or force a full rebuild of the shadows.
    function animate(rect,time,allow,render){
      if(!allow||reduce.matches||!sites.size){cancel();last=-Infinity;return false;}
      let active=false,changed=false;
      const interval=58,due=time<last||time-last>=interval-1;
      for(const site of sites.values()){
        const {x,z}=site.model.position;
        if(x<rect.left-32||x>rect.left+rect.width+32||
          z<rect.top-32||z>rect.top+rect.height+32)continue;
        active=true;
        if(due||site.sample!==site.phase){
          site.sample=site.phase;site.action.animate(site.phase,time*.001);
          changed=true;
        }
      }
      if(!active){cancel();last=-Infinity;return false;}
      if(due){cancel();last=time;}
      if(!timer&&render)timer=setTimeout(()=>{timer=0;render();},Math.max(1,interval-(time-last)));
      return changed;
    }
    function clear(){
      cancel();last=-Infinity;
      standDown();jobs.clear();
      for(const id of sites.keys())release(id);
      prior=units=null;
    }
    function queue(before,after,speed,ai){
      if(!before||before.scenario!==after.scenario||before.revision>after.revision||reduce.matches){
        clear();return;
      }
      if(!(after.revision>before.revision))return;
      const existing=unitMap(before),current=unitMap(after);
      const recruited=new Set((after.notices||[]).filter(n=>n.kind==='unit.recruited').map(n=>n.subject));
      for(const [id,u] of current){
        const old=existing.get(id),kind=type(u);
        if(old){
          if(old.owner!==u.owner||old.cell!==u.cell||old.profile!==u.profile||
            !(old.constructionTurns>u.constructionTurns))continue;
        }else if(!recruited.has(id))continue;
        const start=sites.get(id)?.phase??(old?stage(old.constructionTurns,kind):0);
        const end=stage(u.constructionTurns,kind);
        if(start>=end)continue;
        const ms=!old&&!u.constructionTurns?4190:!old?2320:u.constructionTurns?1390:2030;
        jobs.set(id,{u,start,end,duration:ms*(ai?.57:1)/speed});
      }
    }
    function sync(st,time,selected,selectedAt,training,motions,combat,deaths,skip){
      const forts=unitMap(st),quiet=skip||reduce.matches;
      const picked=selectedAt>0&&stamped!==selectedAt;
      if(picked)stamped=selectedAt;
      const busy=id=>training.has(id)||motions.has(id)||combat?.has(id)||deaths?.has(id);
      const model=!quiet&&forts.has(selected)&&!busy(selected)?keeps.get(selected):null;
      if(watching&&(picked||watching.model!==model||watching.id!==selected))standDown();
      for(const [id,job] of jobs){
        const u=forts.get(id);
        if(quiet||!u||!keeps.has(id)||busy(id)||u.owner!==job.u.owner||u.cell!==job.u.cell||
          u.profile!==job.u.profile||u.constructionTurns!==job.u.constructionTurns)jobs.delete(id);
      }
      for(const [id,site] of sites)if(!forts.has(id)||site.model!==keeps.get(id))release(id);
      for(const [id,u] of forts){
        const item=keeps.get(id),job=jobs.get(id);
        if(!item||(!job&&!u.constructionTurns)){release(id);continue;}
        let phase=stage(u.constructionTurns,type(u));
        if(job){
          job.time??=time;
          const t=clamp((time-job.time)/job.duration);
          phase=job.start+(job.end-job.start)*t;
          if(t===1)jobs.delete(id);
        }
        if(phase>=1){release(id);continue;}
        let site=sites.get(id);
        if(!site){
          site={model:item,action:works(T,item,height)};
          sites.set(id,site);
        }
        if(site.phase!==phase){
          site.phase=phase;site.action.seek(phase);dirty=true;
        }
      }
      if(picked&&model&&!sites.has(selected)&&time-selectedAt<1740){
        watching={model,id:selected,action:watch(T,model)};
      }
      if(watching){
        const t=clamp((time-stamped)/1740);
        if(t>=1)standDown();
        else{watching.phase=t;watching.action.seek(t);dirty=true;}
      }
      const changed=dirty;dirty=false;return changed;
    }
    function pose(id){
      if(watching&&watching.id===id)return {kind:'watch',phase:watching.phase};
      const site=sites.get(id);
      return site?{kind:jobs.has(id)?'build':'site',phase:site.phase}:null;
    }
    return {queue,sync,clear,pose,animate,get moving(){return !!watching||jobs.size>0;}};
  }
  return {create};
})();
