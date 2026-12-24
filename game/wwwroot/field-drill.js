'use strict';
// Presentation only. Keep the lifetime of a fieldwork separate from
// combatMotions: a defender outside counterfire range has no firing clip.
window.GloryFieldDrill=(()=>{
  const B=Ew4Battlefield;
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
  const kinds=new Set(['trench','fence','bunker']);
  const buildSeconds=2.7;

  // Work is built across local X and faces +Z. Foot troops advance along
  // their own +X, with the files numbered from their right to their left.
  function stations(kind,slots,scale){
    // Preserve lateral order as the second rank steps into the gaps.
    const n=slots.length,files=[...slots.keys()].sort((i,j)=>slots[j].z-slots[i].z);
    return slots.map((_,index)=>{
      const file=files.indexOf(index),side=file*2<n-1?-1:1;
      const u=file/(n-1)-.5;
      let x=u*(n===2?26:n===3?31:36);
      let edge=(kind==='trench'?14.8:16.45)-.012*x*x;
      let type=kind;
      if(kind==='bunker'){
        if(!u){
          // The middle man drives a support in front of the roof.
          x=2.78;edge=12.33;type='fence';
        }else{
          x=side*(n<4?15:Math.abs(u)===.5?19:11.5);
          edge=17.45-(Math.abs(x)-8.2)*.43;
        }
      }
      return {x,z:edge-(type==='bunker'?24:30)*scale,index,scale,side,type};
    });
  }

  function create(){
    const posts=new Map(),orders=new Map();
    function construct(previous,st,speed){
      if(!previous||previous.revision>=st.revision)return 0;
      let duration=0;
      for(const notice of st.notices||[]){
        if(notice.kind!=='installation.built')continue;
        const u=st.units.find(u=>u.id===notice.subject);
        if(!u||u.category!=='infantry')continue;
        const cell=u.cell,kind=st.cells[cell]?.installationKind;
        if(!kinds.has(kind)||previous.cells[cell]?.installationKind===kind)continue;
        const started=performance.now();
        orders.set(cell,{id:u.id,cell,kind,started,speed,building:true,end:buildSeconds});
        duration=buildSeconds*1000/speed;
      }
      return duration;
    }

    function incoming(st,combat){
      const from=st.units.find(u=>u.id===combat.attacker);
      const guards=[];
      if(!from)return guards;
      const source=window.Glory3D?.combatPoint?.(from)??B.point(from.cell,st.width);
      for(const u of st.units){
        if(u.category!=='infantry'||(u.id!==combat.defender&&u.id!==combat.splashTarget))continue;
        const {cell,id}=u,post=posts.get(cell);
        if(!post)continue;
        const dx=source.x-post.x,dz=source.y-post.z;
        if(Math.hypot(dx,dz)<1)continue;
        guards.push({id,cell,kind:post.kind,yaw:Math.atan2(dx,dz)});
      }
      return guards;
    }

    function defend(guards,started,speed,impactAt,plans,charge){
      for(const defense of guards){
        const {id,cell,yaw}=defense,post=posts.get(cell);
        const counter=plans.find(p=>p.id===id);
        const impact=impactAt*speed*.001;
        const square=charge?.targetId===id&&charge.square;
        // Keep the front face of a hollow square behind the cover and
        // give the riders its actual centre before they choose lanes.
        if(square){
          square.x=post.x-5*Math.sin(yaw);square.y=post.z-5*Math.cos(yaw);
        }
        const hold=square?charge.depart+.51:
          Math.max(impact+.32,counter?(counter.delay+counter.segments[0].end)*speed*.001:0);
        orders.set(cell,{...defense,started,speed,impact,hold,end:hold+.51});
      }
    }

    function update(st,time,motions,models,height){
      let dirty=false;
      for(const [cell,action] of orders){
        const post=posts.get(cell),g=models.get(action.id);
        const t=(time-action.started)*action.speed*.001;
        const done=t>=action.end||!post||post.kind!==action.kind||motions.has(action.id)||
          !st.units.some(u=>u.id===action.id&&u.cell===cell);
        if(done)orders.delete(cell);
        if(!post||post.kind!==action.kind)continue;
        const {building,yaw=post.home}=action;
        const weight=building?0:ease(t/.47)*(1-ease((t-action.hold)/.51));
        const progress=building?ease((t-.27)/2.11):1;
        const d=g?.userData;
        if(building&&d&&!action.workers)
          action.workers=stations(post.kind,d.slots,d.scale*post.scale);
        const workers=action.workers;
        const blend=building?ease(t/.37)*(1-ease((t-2.35)/.35)):weight;
        const steps=.78*Math.sin(Math.PI*blend);
        post.action=done?null:{...action,t,weight,progress,steps};
        GloryDefenses.poseWork(post.group,done?{}:{t,progress,yaw,weight,workers},height);
        dirty=true;
      }
      return dirty;
    }

    // A change of battle, fast-forward or cancellation must not leave
    // a half-built emplacement or a stale bearing behind.
    function clear(){
      for(const cell of orders.keys()){
        const post=posts.get(cell);
        if(post){post.action=null;GloryDefenses.poseWork(post.group,{},post.height);}
      }
      orders.clear();
    }
    function place(group,cell,height,scale){
      const {x,z}=group.position;
      const post={group,kind:group.name,x,z,height,scale,home:group.rotation.y};
      posts.set(cell,post);
      GloryDefenses.poseWork(group,{},height);
    }
    return {posts,place,clear,construct,incoming,defend,update,get moving(){return orders.size>0;}};
  }
  return {create};
})();
