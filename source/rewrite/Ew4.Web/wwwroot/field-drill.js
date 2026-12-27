'use strict';
// Presentation only. Keep the lifetime of a fieldwork separate from
// combatMotions: a defender outside counterfire range has no firing clip.
window.GloryFieldDrill=(()=>{
  const B=Ew4Battlefield;
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
  const kinds=new Set(['trench','fence','bunker']);
  const buildSeconds=2.7;

  // All distances below are in map space. Turning to meet the attack
  // changes which embrasure the file runs to, never the earthwork itself.
  function stations(post,slots,scale){
    const order=[1,3,0,2,1];
    return slots.map((slot,index)=>{
      const f=post.faces[order[index]],{nx,nz,yaw}=f;
      const side=index===4||index%2?1:-1;
      const bag=post.kind==='bunker';
      const u=(bag?side*8.7:slots.length===5&&(index===0||index===4)?index===0?-6:6:0)*post.fit;
      const depth=(bag?24:30)*scale+(bag?1.6*post.fit:0);
      return {x:f.x+nz*u-nx*depth,z:f.z-nx*u-nz*depth,nx,nz,
        index,scale,side,type:post.kind,facing:yaw-Math.PI/2};
    });
  }

  function cover(post,action,slots){
    const ux=Math.sin(action.yaw),uz=Math.cos(action.yaw);
    const visible=post.faces.map(f=>({f,dot:f.nx*ux+f.nz*uz}))
      .sort((a,b)=>b.dot-a.dot);
    const gun=!!slots[0].piece,n=slots.length;
    // A diagonal attack exposes two shoulders. Keep a file on each,
    // leaving a clear field of fire through the intervening gap.
    const split=!gun&&visible[1].dot>=.43;
    const marks=[];
    for(let j=0;j<(split?2:1);j++){
      const {f}=visible[j],{nx,nz}=f;
      const count=split?(j?Math.floor(n/2):Math.ceil(n/2)):n;
      const side=nz*ux-nx*uz;
      for(let k=0;k<count;k++){
        const second=!split&&!gun&&k>=Math.ceil(count/2);
        const row=gun||split?count:second?Math.floor(count/2):Math.ceil(count/2);
        const i=second?k-Math.ceil(count/2):k;
        const wing=row===1?0:(2*i/(row-1)-1)*(second?5.3:count===2?7.7:10.8);
        const offset=wing+side*(split?3:1.8);
        const retreat=(post.kind==='trench'?1.2:post.kind==='bunker'?3.8:4.1)+
          .021*offset*offset+(second?8.4:0)+(gun?11:0);
        const x=f.x+(nz*offset-nx*retreat)*post.fit,z=f.z-(nx*offset+nz*retreat)*post.fit;
        const forward=x*ux+z*uz,lateral=z*ux-x*uz;
        marks.push({x:forward,z:lateral,face:f.index,kneel:!second,
          turn:Math.atan2(lateral,Math.max(32,action.range-forward))});
      }
    }
    // Use a stable lateral ordering so men do not cross through each other
    // while reaching the two wings. A rear file fires through the interval.
    const order=slots.map((_,i)=>i).sort((i,j)=>slots[i].z-slots[j].z);
    marks.sort((a,b)=>a.z-b.z);
    return slots.map((_,i)=>marks[order.indexOf(i)]);
  }

  // Horsemen pass the works in two waves. The exposed files hold their
  // own face, giving way at the sabres, and keep their hands free for an
  // actual return shot and the ramrod drill immediately after it.
  function guard(action,mark,i,pose){
    const {kind,weight,interval}=action;
    const age=action.t-action.impact-.019*i;
    const duck=t=>ease((t+.11)/.16)*(1-ease((t-.14)/.27));
    const shock=Math.max(duck(age),interval?duck(age-interval):0);
    const shelter=weight*(1-pose.aim);
    const idle=shelter*(1-ease(pose.load/.16)*(1-ease((pose.load-.81)/.18)));
    const front=mark.kneel;
    // Men in the cut rest their elbows on the lip. The low roof and
    // sandbags shelter a kneeling file which rises briefly to shoot.
    // Behind stakes the points are raised between the crossed timbers.
    const fence=kind==='fence',trench=kind==='trench';
    const low=front?(fence?.42:trench?1:.93-.44*pose.aim):.24;
    const cover=front?(fence?.19:trench?.78:.97):.52;
    pose.cover=shelter*(cover+(1-cover)*shock);
    if(fence&&front)pose.groundArms=idle*(.29+.16*shock);
    return {kneel:low+(1-low)*shock*(1-pose.aim),
      brace:idle*(front?(fence?1:trench?.76:.24):.28)*(1-.55*shock),
      recoil:shelter*shock*(fence?1.3:trench?.48:.83)};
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
        guards.push({id,cell,kind:post.kind,yaw:Math.atan2(dx,dz),range:Math.hypot(dx,dz)});
      }
      return guards;
    }

    function defend(guards,started,speed,impactAt,plans,charge){
      for(const defense of guards){
        const {id,cell}=defense,post=posts.get(cell);
        const counter=plans.find(p=>p.id===id);
        const impact=impactAt*speed*.001;
        const riders=!!charge?.works&&charge.targetId===id;
        const attack=plans.find(p=>p.assault?.victimId===id)?.assault;
        if(attack?.bombs){
          // Throw over the near parapet, away from the file which the
          // Guard will approach. The charge keeps its original axis.
          const ux=Math.sin(defense.yaw),uz=Math.cos(defense.yaw);
          const dot=f=>f.nx*ux+f.nz*uz;
          const f=post.faces.reduce((a,b)=>dot(a)>dot(b)?a:b);
          const depth=post.kind==='trench'?3.8:5.4;
          attack.blastPoint={x:post.x+f.x+(f.nz*6.5-f.nx*depth)*post.fit,
            y:post.z+f.z-(f.nx*6.5+f.nz*depth)*post.fit};
        }
        const interval=riders?charge.interval||0:0;
        const hold=Math.max(impact+(riders?interval+1.05:.32),
          counter?(counter.delay+counter.segments[0].end)*speed*.001:0);
        orders.set(cell,{...defense,started,speed,impact,hold,end:hold+.51,riders,interval});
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
        const {building}=action;
        const weight=building?0:ease(t/.47)*(1-ease((t-action.hold)/.51));
        const progress=building?ease((t-.27)/2.11):1;
        const d=g?.userData;
        if(building&&d&&!action.workers)
          action.workers=stations(post,d.slots,d.scale*post.scale);
        if(!building&&d&&!action.marks){
          action.marks=cover(post,action,d.slots);
          action.from=g.rotation.y;
        }
        const workers=action.workers;
        const blend=building?ease(t/.37)*(1-ease((t-2.35)/.35)):weight;
        const steps=.78*Math.sin(Math.PI*blend);
        post.action=done?null:{...action,t,weight,progress,steps};
        if(building)GloryDefenses.poseWork(post.group,done?{}:{t,progress,workers},height);
        dirty=true;
      }
      return dirty;
    }

    // A change of battle, fast-forward or cancellation must not leave
    // a half-built emplacement or a stale defensive order behind.
    function clear(){
      for(const cell of orders.keys()){
        const post=posts.get(cell);
        if(post){post.action=null;GloryDefenses.poseWork(post.group,{},post.height);}
      }
      orders.clear();
    }
    function place(group,cell,height,scale){
      const {x,z}=group.position;
      const {fit,faces}=group.userData;
      const post={group,kind:group.name,x,z,height,fit,scale:scale*fit,faces};
      posts.set(cell,post);
      GloryDefenses.poseWork(group,{},height);
    }
    return {posts,place,clear,construct,incoming,defend,update,get moving(){return orders.size>0;}};
  }
  return {create,guard};
})();
