'use strict';
// A mounted unit owns one formation. World position, targeting and time
// belong to the original battle. The ride out and back is purely visual.
window.GloryCavalry=(()=>{
  const B=Ew4Battlefield,tau=Math.PI*2;
  const countries=['gbr','spa','others','pru','usa','fra','rus','aus','tur'];
  const nations=['英国','西班牙','通用','普鲁士','美国','法国','俄国','奥地利','奥斯曼'];
  const sat=t=>Math.max(0,Math.min(1,t));
  const step=t=>{t=sat(t);return t*t*(3-2*t)};
  const delta=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
  const types={army_lightcavalry:'light_cavalry',army_heavycavalry:'heavy_cavalry',army_guardscavalry:'guards_cavalry'};

  // Keep a persistent leading file for each rider, including the officer.
  // Only square-scale actions need a second set of mounts. In ordinary
  // duels the original inside and outside files form the two ranks.
  function mount(T,g,i){
    const d=g.userData;
    const horse=GloryHorse.build(T,{kind:d.kind,variant:d.variant,country:d.country,officer:d.commander&&i===0});
    horse.scale.setScalar(d.size);
    horse.userData.phase=i*2.21+d.variant*.77;
    g.add(horse);
    return horse;
  }
  function formation(T,profile,owner,key,commander){
    const group=new T.Group(),kind=types[profile.library],name=profile.motions.ready;
    const index=nations.findIndex(n=>name.includes(n));
    const variant=index<0?Math.max(0,countries.indexOf(owner)):index;
    // The original two or three attack cues still drive the leading rank.
    const cues=name.startsWith('2')?3:2;
    const slots=cues===2?[[6,0],[-3,15.5],[-4,-15.5]]:[[6,7.5],[4,-7.5],[-6,22.5],[-7,-22.5]];
    const size=cues===2 ? .143:.138;
    group.name=kind;
    group.userData={key,kind,slots,size,cues,variant,country:owner,commander,ready:0,column:0,line:0};
    for(const [i,[x,z]] of slots.entries())mount(T,group,i).position.set(x,0,z);
    return group;
  }

  // The lead keeps its lateral order as the second pair falls in behind.
  function station(d,i,column){
    const [x,z]=d.slots[i],small=d.cues===2,lead=i<(small?1:2);
    const across=lead?z:Math.sign(z)*(small?10:11);
    const along=lead?(small?19:17):(small?-11:-17);
    // The market is broad and shallow. Dress the riders in a single
    // rank there, recovering the staggered field formation on the road.
    const base=x*(1-d.line),file=z*(1-.125*d.line);
    return [base+(along-base)*column,file+(across-file)*column];
  }

  function support(horse,opacity){
    const hd=horse.userData;
    horse.visible=opacity>0;
    if(hd.cover===opacity)return;
    hd.cover=opacity;
    horse.traverse(m=>{
      if(!m.isMesh||m===hd.dust)return;
      if(m.material.transparent!==(opacity<1)){
        m.material.transparent=opacity<1;m.material.needsUpdate=true;
      }
      m.material.opacity=opacity;m.castShadow=opacity>.62;
    });
  }
  // Time each cut to that rider's pass, not to the front horse's swing.
  function meeting(d,charge,i){
    const file=i%d.slots.length,rank=Math.floor(i/d.slots.length);
    if(charge.corner){
      // Meet the point with the inner file. Light horse peel off by
      // sections, cuirassiers ride knee to knee to the last strides.
      const light=d.kind==='light_cavalry',outer=Math.abs(d.slots[file][1])>13;
      return charge.impact+(light?.49:.472)*rank-(outer?(light?.158:.059):0)+file*.013;
    }
    const stagger=[.025,.111,0,.067][file];
    return charge.flank.start+.307*rank+(Math.abs(d.slots[file][1])>13?0:.175)+stagger-
      (charge.morale>0?.12:0);
  }
  // The last pair open out beyond both shoulders of the squadron. Their
  // carbines point inwards past the outer files, never through a lead rider.
  // Rejoin the moving formation only after both guns have been slung.
  function dressRear(d,charge,ride,clock){
    const {marksmen,square,contact,lead,firstShot,volleyEnd}=charge;
    const open=step((clock-.14)/(firstShot*.61));
    const close=step((clock-(contact-lead)+.16)/.92);
    const spread=open*(1-close);
    if(!spread)return;
    const aim=open*(1-step((clock-volleyEnd-.23)/.52));
    const width=Math.abs(d.slots.at(-1)[1])/15+1.49;
    for(const i of marksmen){
      const row=ride[i],side=Math.sign(d.slots[i%d.slots.length][1]);
      const edge=side*width*square.pitch;
      const muzzleOffset=25.8*(d.ridingSize??d.size)*square.scale;
      const flank=charge.corner?.57:.84;
      const range=d.distance-row.along-(charge.corner?.84*square.radius:0);
      const yaw=Math.atan2(edge+muzzleOffset-side*flank*square.radius,range)-.05;
      row.across+=(edge-row.across)*spread;
      row.yaw+=aim*yaw;
      row.speed=Math.max(row.speed,.29*(open*(1-open)+close*(1-close))*4);
      row.opacity=Math.max(row.opacity,open*(1-close));
    }
  }
  // Individual strike times come from the 24 fps clips. The wind-up can
  // stretch, but the blade pass, lance extension and gun reports stay on cue.
  function combatPose(d,fire,time,i){
    const guard=d.kind==='guards_cavalry',heavy=d.kind==='heavy_cavalry';
    const t=(time-fire.started-fire.delay)*fire.speed*.001;
    const a=fire.segments[0],b=fire.segments.at(-1);
    const first=a.end*.001*fire.speed,finish=b.start*.001*fire.speed,end=b.end*.001*fire.speed;
    if(guard&&fire.throwing&&(!fire.charge?.raid||t<fire.charge.mountAt))return GloryDismount.pose(d,fire,time,i);
    const cue=Math.min(i,d.cues-1);
    const contact=guard?d.shots?.[cue]:(heavy?16+2*cue:14+3*cue)/24;
    // End the carbine volley on the original muzzle cues. The horse holds
    // its ground while the rider parks the gun and draws from his left hip.
    if(guard&&fire.charge?.volleyEnd!=null){
      const charge=fire.charge,clock=t+fire.delay*fire.speed*.001;
      const n=d.slots.length,file=i%n,rank=Math.floor(i/n);
      const report=charge.marksmen?.indexOf(i)??-1;
      const dt=report>=0?t-d.shots[report]:0;
      const strike=dt<0 ? .5*sat(1+dt/.54):.5+.5*sat(dt/.235);
      const kick=step(dt/.051)*(1-step((dt-.051)/.162));
      const home=charge.rally;
      const late=.025*file+.027*rank;
      const exchange=Math.min(clock-charge.volleyEnd-late,(home+1.09-clock-late)*1.19);
      const sling=step((exchange-.095)/.315);
      const reach=step((exchange-.409)/.285);
      const draw=step((exchange-.69)/.39);
      const cut=charge.raid?clock-charge.impact-(Math.abs(d.slots[file][1])>13?charge.interval:0):
        charge.flank?clock-meeting(d,charge,i):clock-charge.impact-.04*file-.076*rank;
      const blade=cut<0 ? .5*sat(1+cut/.62):.5+.5*sat(cut/.47);
      const brace=envelope(clock-charge.contact+charge.lead,0,.10,.137,.252);
      const pickup=charge.raid?step((clock-charge.mountAt)/.31):d.fromReady+(1-d.fromReady)*step(clock/.255);
      const ready=pickup*(1-step((clock-home-.87)/.38));
      return {runningAttack:true,ready,rear:0,strike:report>=0?strike:0,brace,reload:0,
        sabre:{sling,reach,draw,strike:blade},attack:{guard,brace,kick:report>=0?kick:0}};
    }
    const dt=fire.charge?.works?(time-fire.started)*fire.speed*.001-fire.charge.impact-
        (Math.abs(d.slots[i][1])>13?fire.charge.interval:0):
      fire.charge?.flank?(time-fire.started)*fire.speed*.001-meeting(d,fire.charge,i):t-contact;
    const lead=guard ? .45:heavy ? .61:.56;
    const strike=dt<0 ? .5*sat(1+dt/lead):.5+.5*sat(dt/Math.min(.51,Math.max(.115,first-contact)));
    const ready=(d.fromReady+(1-d.fromReady)*step((time-fire.started)*fire.speed/210))*
      (1-step((t-finish)/Math.max(.01,end-finish)));
    // For a carbine the forefeet land well BEFORE the shot. Melee riders
    // drive through contact, with a shorter advance in the forward rank.
    const beat=dt+(guard ? .36:0);
    const brace=step((beat+.576)/.123)*(1-step((beat+.453)/.156));
    const rear=step((beat+.475)/.211)*(1-step((beat+.272)/.181));
    const reach=fire.charge?0:fire.braced?(guard?9:18):guard?22:Math.min(98,(heavy?99:85)*(d.reach?.[i]??1));
    const thrust=step((beat+.242)/.32);
    const check=step((beat+.126)/.115)*(1-step((beat+.011)/.17));
    const recover=step((beat-(guard ? .57:.14))/(guard ? .46:.6));
    const surge=reach*thrust*(1-recover);
    const kick=guard?step(dt/.046)*(1-step((dt-.046)/.215)):0;
    if(fire.charge){
      const time=t+fire.delay*fire.speed*.001;
      const runUp=fire.charge.contact-fire.charge.lead;
      const brace=envelope(time-runUp,0,.10,.137,.252);
      const end=fire.charge.rally+.17;
      const rideReady=step((time-runUp)/.24)*(1-step((time-end)/.44));
      return {runningAttack:true,ready:Math.max(ready,rideReady),rear:0,strike,brace,
        reload:guard?sat((t-first)/Math.max(.01,finish-first)):0,
        attack:{guard,heavy,beat,brace,reach:0,thrust,check:guard?0:check,surge:0,kick}};
    }
    return {ready,rear,strike,reload:guard?sat((t-first)/Math.max(.01,finish-first)):0,
      attack:{guard,heavy,beat,brace,reach,thrust,check,surge,kick,leadLeg:i%2?-1:1}};
  }
  // Aim the grenade just inside the occupied parapet, not at the
  // empty centre between the four detached works. Use the approach
  // vector as a separate reference for the horsemen's two return arcs.
  function attackPoint(post,centre,source){
    if(!post?.faces?.length)return centre;
    const x=source.x-centre.x,z=source.y-centre.y,r=Math.hypot(x,z)||1;
    const score=f=>f.nx*x+f.nz*z;
    const f=post.faces.reduce((a,b)=>score(a)>=score(b)?a:b);
    const side=13*(f.nz*x-f.nx*z)/r,depth=post.kind==='trench'?2:4;
    return {x:centre.x+f.x+(f.nz*side-f.nx*depth)*post.fit,y:centre.y+f.z-(f.nx*side+f.nz*depth)*post.fit};
  }

  // The presentation clock covers the initiating unit and any mounted
  // reply. No change to the unit cells or resolved combat results.
  function plan(plans,combat,cavalry,speed,st,destroyed){
    // A defended fieldwork replaces the open-field square. Ordinary
    // cavalry wheel at its rim. Guards dismount first, as at a fortress.
    // Only a fortress can trigger a return throw from the guards.
    const cast=plans.find(q=>{
      if(!types[q.profile.library]||!cavalry?.models.has(q.id)||st.cells[q.unit.cell]?.sea)return false;
      const guard=q.profile.library==='army_guardscavalry';
      if(q.target.category==='fort')return guard;
      const c=st.cells[q.target.cell];
      return q.id===combat.attacker&&(guard||q.target.category==='infantry')&&
        !c?.sea&&['trench','fence','bunker'].includes(c?.installationKind);
    });
    if(cast){
      const g=cavalry.models.get(cast.id);
      const raid=cast.profile.library==='army_guardscavalry',heavy=cast.profile.library==='army_heavycavalry';
      const fort=cast.target.category==='fort',kind=cast.target.profile||'';
      const post=!fort&&window.Glory3D?.scene?.fieldDrill?.posts?.get(cast.target.cell);
      const source=cast.origin??{x:g.position.x,y:g.position.z};
      const centre=post?{x:post.x,y:post.z}:cast.aim??B.point(cast.target.cell,st.width);
      const dx=centre.x-source.x,dz=centre.y-source.y,distance=Math.hypot(dx,dz)||1;
      const worksKind=!fort&&st.cells[cast.target.cell]?.installationKind;
      // Detached works fill the hex. post.scale belongs to the crew,
      // not to the physical extent of stakes, sandbags and dugouts.
      const wall=fort?(/small/.test(kind)?18:/large|coastal/.test(kind)?26:24):
        (worksKind==='trench'?31.6:worksKind==='fence'?30.1:28.7)*(post?.fit??1);
      const space=Math.max(1,distance-wall),pitch=15*g.scale.x;
      const mountAt=raid?4.52:0,interval=raid?.67:heavy?.72:.62;
      const contact=Math.max(raid?6.85:heavy?2.53:2.27,...plans.map(q=>q.hitAt*speed*.001));
      const lead=contact-mountAt-(raid?1.08:.26),depart=contact+.23,rally=contact+2.8;
      const setback=Math.max(0,2.76*pitch-space);
      const edge=space+setback-1.86*pitch;
      const charge=cast.charge={wall,pitch,edge,setback,source,targetId:cast.target.id,
        mountAt,interval,contact,lead,depart,impact:contact,lethal:destroyed.has(cast.id),
        morale:Number(cast.target.morale)||0,shooters:0,rally,duration:(rally+(raid?1.38:.91))*1000/speed};
      if(!fort){
        charge.works=true;charge.worksKind=worksKind;charge.workCenter=centre;
        charge.workPoint=cast.aim=attackPoint(post,centre,source);
        charge.blastCasualty=raid&&(cast.damage??combat.damage)>0&&!destroyed.has(cast.target.id)&&
          (cast.target.category==='infantry'||cast.target.category==='artillery');
      }
      if(raid){
        Object.assign(charge,{raid:true,raidId:cast.id,guard:true,burst:3.20,volleyEnd:mountAt});
        cast.mountedThrow=true;cast.delay=0;cast.firstShot=2340/speed;
        if(!fort)cast.guardCover={index:g.userData.slots.length-1,at:1.72};
      }else{
        cast.delay=(contact-(heavy?16:14)/24)*1000/speed;
      }
      // Only the mounted pass settles damage. Keep the counter-hit on
      // the leading pair regardless of the number of shots or grenades.
      const at=contact*1000/speed;
      cast.hitAt=at-cast.delay;
      for(const q of plans)if(q!==cast){
        q.delay=Math.max(0,at-q.hitAt);
        const approach=(edge+.24*pitch-setback)/distance;
        const x=source.x+dx*approach,y=source.y+dz*approach;
        q.aim={x,y};
        if(q.fortFire)Object.assign(q.fortFire.target,{x,z:y,y:(window.Glory3D?.scene?.altitude?.(x,y)??0)+4.1});
      }
      return charge;
    }
    const p=plans.find(p=>p.id===combat.attacker);
    const g=cavalry?.models.get(p?.id);
    if(!g||!p||st.cells[p.unit.cell]?.sea||st.cells[p.target.cell]?.sea||
      !types[p.profile.library]||p.target.profile?.includes('.armored_car.')||p.target.layer==='air')return;
    const from=B.point(p.unit.cell,st.width),to=B.point(p.target.cell,st.width);
    const range=Math.hypot(from.x-to.x,from.y-to.y);
    if(range<60||range>65)return; // Never ride across an intervening hex.
    const guard=g.name==='guards_cavalry',heavy=g.name==='heavy_cavalry';
    // The first light cavalry sound is the draw, half a second before
    // the cut. Match the meeting of blades, not that sound, on a counter.
    const contactTime=q=>q.profile.library==='army_lightcavalry'?14/24:
      q.profile.library==='army_heavycavalry'?16/24:q.firstShot*speed*.001;
    const foot=window.Glory3D?.scene?.infantry.models.get(p.target.id);
    const line=foot&&foot.userData.kind<5?GloryInfantry.frontage(foot.userData.slots.length):null;
    const morale=Math.max(-3,Math.min(1,Number(p.target.morale)||0));
    // Only an actual mounted reply can meet the attacker in the field.
    const reply=plans.find(q=>q.id===p.target.id&&types[q.profile.library]&&cavalry.models.has(q.id));
    const duel=!!reply&&morale>-3&&!GloryArmor.isCar(reply.unit);
    const replyGuard=duel&&reply.profile.library==='army_guardscavalry';
    const guns=p.target.category==='artillery';
    // Only a steady battalion presents a corner. Aim at the wavering
    // face directly, keeping the two pursuit lanes in the same frame.
    const corner=line&&morale>=0?Math.PI/4:0;
    const lead=(guns?1.26:duel?1.38:heavy?1.65:1.49)+(line ? .46:0);
    let volleyEnd=guard?0:undefined,firstShot=.65,salvo,shooters=0;
    if(guard&&line&&morale>=0){
      const timeline=effects.data.timelines[p.timeline]?.slice(0,2);
      shooters=timeline?.length||0;
      if(shooters){
        firstShot=Number(timeline[0].at);
        volleyEnd=Number(timeline.at(-1).at);
        if((p.damage??combat.damage)>0)salvo=timeline.map(e=>Number(e.at)+.104);
      }
    }
    // Match the two native reports to the last rank. The same indices
    // drive aim, recoil and projected flashes. Damage remains a single hit.
    const marksmen=shooters?[2*g.userData.slots.length-2,2*g.userData.slots.length-1].slice(0,shooters):undefined;
    const draw=guard||replyGuard?(volleyEnd||0)+1.08:0;
    const contact=Math.max(lead+draw+.31,...plans.map(contactTime));
    for(const q of plans){
      if((guard&&q===p)||(replyGuard&&q===reply)){
        q.delay=0;q.hitAt=(contact+.055)*1000/speed;
      }else{
        q.delay=(contact-contactTime(q))*1000/speed;
        if(duel)q.hitAt=(contactTime(q)+.055)*1000/speed;
      }
    }
    const impact=Math.max(...plans.map(q=>q.delay+q.hitAt))*speed*.001;
    const lethal=destroyed.has(p.id);
    const breakthrough=!!line&&!lethal&&destroyed.has(p.target.id);
    const pursuit=!!line&&!lethal&&!breakthrough&&morale<=-3;
    // The presentation timestamp of the one resolved hit follows the cut.
    // The approach clock still reaches the front at the original impact.
    // In a rout there is no outer line of bayonets. The first loose
    // file stands 0.57 radii farther back than a square's front face.
    const chase=line&&morale<=-2&&!lethal?{hit:1.12,advance:morale===-3 ? .57:0}:null;
    if(chase)for(const q of plans)q.hitAt+=chase.hit*1000/speed;
    const depart=breakthrough||pursuit?impact+1.12+(chase?.hit||0):duel?impact+.36:guard?impact+.32:Math.max(impact-.054,contact+.26);
    const defenders=cavalry.models.get(p.target.id)?.userData.cues||0;
    const square=line?{x:foot.position.x,y:foot.position.z,
      radius:line.radius*foot.scale.x,pitch:line.scale*foot.scale.x*44,
      scale:line.scale*foot.scale.x/GloryGarrison.soldier}:null;
    const source=p.origin??{x:g.position.x,y:g.position.z};
    const shift=square?0:cavalry.clearance(source,p.aim);
    const flank=square&&!lethal&&!breakthrough&&!pursuit?
      {start:impact-.133,fire:impact+(corner?.70:1.12),end:impact+(chase?2.63:1.92),home:impact+(chase?4.82:4.16),banks:cavalry.banks?.(source,square)}:null;
    const rally=flank?.home??depart+(breakthrough||pursuit?1.69:1.31);
    const duration=(rally+.83+(guard||replyGuard ? .54:0))*1000/speed;
    p.charge={source,shift,square,corner,flank,chase,targetId:p.target.id,contact,lead,depart,impact,lethal,guard,
      firstShot,volleyEnd,shooters,marksmen,salvo,defenders,breakthrough,pursuit,morale,duel,guns,rally,duration};
    // The left section passes the battalion with its sword hands inwards.
    // In a rout the same blow already belongs to the fleeing infantryman.
    if(flank&&!chase&&(p.damage??combat.damage)>0){
      const d=g.userData,index=d.slots.findIndex(([,z])=>z<0);
      flank.blade={index,at:meeting(d,p.charge,index)+.035};
    }
    if(duel){
      const other=cavalry.models.get(reply.id);
      reply.charge={...p.charge,shift:-shift,source:reply.origin??{x:other.position.x,y:other.position.z},
        targetId:p.id,lethal:destroyed.has(reply.id),defenders:g.userData.cues,guard:replyGuard,
        volleyEnd:replyGuard?0:undefined};
    }
    return p.charge;
  }

  // Integrate a flat-out stride between a short push-off and a soft stop.
  // The same clock drives feet, body and formation, including at high speed.
  function run(t){
    const a=.23,b=.77;
    t=sat(t);
    return t<a?t*t/(2*a*b):t>b?1-(1-t)**2/(2*a*b):(t-a*.5)/b;
  }
  function leg(t,start,end){return run((t-start)/(end-start));}
  const envelope=(t,a,b,c,d)=>step((t-a)/(b-a))*(1-step((t-c)/(d-c)));

  // Integrate one stride curve across the near face and the centre.
  // Join the two speeds with a short acceleration, never a second launch.
  // A long garrison-to-garrison approach can borrow space before impact.
  function penetrate(t,start,impact,end,origin,front,exit){
    const ramp=.78,push=.19,brake=.16;
    const a=impact-start-ramp/2,b=end-impact-brake/2;
    const cruise=(exit-origin)/(a+b);
    const v=Math.min(cruise,Math.max(.37*cruise,(front-origin)/a));
    const u=(exit-origin-v*(a+push/2))/(b-push/2);
    const x=Math.max(0,t-start),y=t-impact;
    if(x<ramp)return origin+v*x*x/(2*ramp);
    if(y<=0)return origin+v*(x-ramp/2);
    if(y<push)return origin+v*(a+y)+(u-v)*y*y/(2*push);
    const left=Math.max(0,end-t);
    return exit-u*(left<brake?left*left/(2*brake):left-brake/2);
  }

  // A pair of concentric half-circles lets the neighbours peel off
  // together without braking to a stop at the ends of a straight lane.
  // Match each quarter's tangents to its circular Bézier control points.
  function wheelArc(knots,t,x,z,r,half,dir){
    const v=4*Math.tan(Math.PI/8)*r/half;
    knots.push([t,x,z,dir*v,0],
      [t+half,x+dir*r,z+dir*r,0,dir*v],
      [t+2*half,x,z+2*dir*r,-dir*v,0]);
  }
  // A single rider follows the broken centre. The soldier runs parallel
  // to the horse's right shoulder. Keep the final strides straight, so
  // the descending cut and the runner's position agree at every scale.
  function chaseRun(d,charge){
    const {impact,chase,square,contact,lead,flank}=charge;
    const R=square.radius,P=square.pitch,D=d.distance;
    const [x,z]=d.slots[0],hx=x*d.homeScale,hz=z*d.homeScale;
    const [sx,sz]=station(d,0,d.attackColumn||0),start=contact-lead+.17;
    const unit=square.scale*(d.ridingSize??d.size);
    // Measure the approach, strike and exit from the same front.
    // The runner must not depart until the lead horse reaches that file.
    const axis=D+chase.advance*R;
    const cut=impact+chase.hit,meetX=axis+.12*R-120*unit,meetZ=.35*R-80*unit;
    const lane=z/15*P,front=axis-R-1.66*P;
    const pace=1.63*R;
    const knots=[
      [start,sx*d.homeScale,lane,0,0],
      [impact-.52,front-1.08*R,lane,2.64*R,0],
      [impact,front,lane*.68,1.14*R,-.15*R],
      [impact+.46,front+.50*R,meetZ,1.24*R,0],
      [cut-.13,meetX-.13*pace,meetZ,pace,0],
      [cut+.13,meetX+.13*pace,meetZ,pace,0]
    ];
    const homeR=Math.max(.65*P,Math.min(1.83*P,((flank?.banks?.[1]??100)-3.7-hz)/2));
    const returnAt=flank?flank.home+.35:charge.depart-.035;
    if(flank){
      // Leave by the opening in the near side, then merge into the
      // curved return lane behind the rest of the squadron.
      const track=Math.max(R+.83*P,Math.min(R+2.52*P,(flank.banks?.[1]??100)-3.7));
      knots.push(
        [cut+.42,D+.31*R,meetZ+.16*R,1.16*R,1.28*R],
        [cut+.80,D+.46*R,R,0,1.98*R],
        [cut+1.39,D-.18*R,track,-2.69*R,0]);
      wheelArc(knots,returnAt-1.11,hx-.37*homeR,hz+2*homeR,homeR,.45,-1);
      knots.push([returnAt,hx,hz,0,0]);
    }else{
      knots.push([returnAt-.32,axis+.99*R,lane,1.45*R,0],[returnAt,axis+1.24*R,lane,0,0]);
    }
    const path=WatchHorse.trajectory(knots,false);
    return (t,muster)=>{
      const {p,speed}=path(t),moving=t>start&&t<returnAt;
      const a=path(t-.085).p,b=path(t+.085).p;
      const yaw=moving?-Math.atan2(b[1]-a[1],b[0]-a[0]):0;
      const across=p[1]+(sz*d.homeScale-lane)*(1-muster)*(1-step((t-start)/.55));
      const bank=flank?-.12*(envelope(t,cut+.14,cut+.53,cut+.94,cut+1.4)+
        envelope(t,returnAt-1.25,returnAt-1.01,returnAt-.36,returnAt-.09)):0;
      return {along:p[0],across,yaw,speed:moving?sat(speed/(4.5*P)):0,bank,opacity:1,muster};
    };
  }

  function flankRoute(d,charge,i){
    const {square,flank,contact,lead}=charge;
    const n=d.slots.length,file=i%n,rank=Math.floor(i/n);
    const [x,z]=d.slots[file],side=Math.sign(z)||(rank===1?-1:1);
    const D=d.distance,R=square.radius,P=square.pitch;
    const outer=Math.abs(z)>13,corner=!!charge.corner,light=d.kind==='light_cavalry';
    const start=contact-lead+.17,meet=meeting(d,charge,i);
    const [sx,sz]=station(d,file,d.attackColumn||0);
    const room=(flank.banks?.[side]??100)-3.7;
    const hx=x*d.homeScale,hz=Math.abs(z)*d.homeScale;
    const check=charge.morale>=0&&file===1&&!rank;
    const width=corner?(light?1.32:1.06):1;
    const lane=Math.abs(z)*P/15*width;
    const origin=sx*d.homeScale-rank*(d.kind==='heavy_cavalry'?3.15:corner&&light?2.80:2.36)*P;
    // A single point splits the two files. Near the apex their tangents
    // follow the two oblique faces. At a broken front the centre remains
    // open for the officer, and the rest wheel outside the two shoulders.
    const stand=charge.morale>0 ? .73:charge.morale<0?-.31:0;
    const apex=corner?R*Math.SQRT2:R;
    const reach=corner?(light?1.07:.83)+.18*stand+(outer?.19:0):(outer?2.87:1.95)+stand;
    const front=D-apex-reach*P;
    const rise=corner?(light?.82:.69)+(outer?.29:0):(outer?1.12:1.32)+(n===3 ? .44:0);
    const span=Math.max(1,front-origin),run=Math.min(span*.41,(corner&&light?3.17:2.43)*P);
    const angle=corner?Math.PI/4:outer ? .78:1.04;
    const pace=Math.min(P*(corner?(light?6.21:5.47):(check?4.08:5.19)),3.14*span/(meet-start));
    const bend=meet-.57-.49*sat(1-span/(6*P));
    const knots=[[start,origin,lane,0,0]];
    // Light horse pick up a canter early. Heavy files dress at the trot
    // before accelerating together, without opening holes in the line.
    if(corner&&bend-start>.78){
      const stretch=span-run;
      knots.push([start+.50*(bend-start),origin+(light?.46:.27)*stretch,lane,
        1.18*stretch/(bend-start),0]);
    }
    knots.push([bend,front-run,lane,Math.min(1.65*(span-run)/(bend-start),2.65*run),0],
      [meet,front,lane+P*rise,pace*Math.cos(angle),pace*Math.sin(angle)]);
    let pass;
    if(corner){
      // A river shortens the approach along this face. Move the whole
      // wheel towards the point instead of squeezing the horses through
      // the bayonets. Equal centres keep the two lane radii concentric.
      const open=light?1.34:1.20;
      const space=sat((room/P-apex/P-.70)/4.98);
      const outerR=.67+.19*space;
      const radius=(outerR+(outer?0:open))*P;
      const trim=Math.max(0,Math.min(apex/P-2.61,apex/P+1.21+open+2*outerR-room/P));
      const track=apex+P*(1.21+(outer?open:0)-trim);
      const tangent=D-P*(1.20+trim);
      const arcTime=(light?.247:.273)*radius/P;
      pass=meet+Math.max(.36,Math.hypot(tangent-front,track-lane-P*rise)/(P*(light?6.85:5.8)));
      wheelArc(knots,pass,tangent,track,radius,arcTime,1);
    }else{
      const space=Math.max(.40,Math.min(1,(room-R)/(5.74*P)));
      const track=R+P*((outer?2.25:1.20)*space+.36*(1-space));
      const radius=P*(outer?1.22:2.27)*space;
      pass=meet+(outer ? .83:.74);
      wheelArc(knots,pass,D+.18*R,track,radius,outer ? .366:.496,1);
    }
    // Wheel on the far side of the home position and ride forward a few
    // more steps. The horses are already facing the square when they halt.
    const returnAt=flank.home+(outer?-.04:.35)+rank*.307+(side<0 ? .055:0);
    const homeR=Math.max(.65*P,Math.min(P*(outer?1.42:1.83),(room-hz)/2));
    wheelArc(knots,returnAt-1.11,hx-.37*homeR,hz+2*homeR,homeR,.45,-1);
    knots.push([returnAt,hx,hz,0,0]);
    const path=WatchHorse.trajectory(knots,false);
    return (t,muster)=>{
      const {p,speed}=path(t);
      const moving=t>start&&t<returnAt;
      // Face along a short chord through the horse, keeping the neck
      // and haunches on one arc even at variable render frame rates.
      const past=path(t-.11).p,next=path(t+.11).p;
      const face=moving?-side*Math.atan2(next[1]-past[1],next[0]-past[0]):0;
      const recoil=check ? .22*envelope(t,meet-.18,meet-.025,meet+.06,meet+.27):0;
      const fade=step((t-flank.end+.076*rank)/.35);
      const opacity=rank?step((t-(charge.guard?0:start)-.21-.073*rank)/.35)*(1-fade):1;
      const across=side*p[1]+(sz*d.homeScale-side*lane)*(1-muster)*(1-step((t-start)/.55));
      const bank=-side*(.09*envelope(t,meet-.58,meet-.29,meet-.04,meet+.17)
        -.08*envelope(t,meet+.14,meet+.33,pass-.15,pass)
        +.15*envelope(t,pass-.16,pass+.11,pass+(outer ? .62:.88),pass+(outer ? .89:1.16))
        +.11*envelope(t,returnAt-1.25,returnAt-1.01,returnAt-.36,returnAt-.09));
      return {along:p[0],across,yaw:face,speed:moving?sat(speed/(6*P)):0,bank,opacity,muster,recoil};
    };
  }


  // Keep the original squadron at fighting scale. The two outer horses
  // form the rear rank, follow the leader's wheel, and turn off earlier
  // on their return so the inner files can halt in their original slots.
  function mountedPass(d,charge,i){
    const {mountAt,pitch:P,edge,interval,contact}=charge;
    const [x,z]=station(d,i,0),rear=Math.abs(z)>13,side=Math.sign(z)||1;
    const hx=x*d.homeScale,hz=Math.abs(z)*d.homeScale;
    const turn=contact-.08+(rear?interval:0);
    const lane=(rear?.79:z?.60:0)*P;
    const track=2.43*P,radius=(track-lane)*.5,half=.34;
    const launch=(rear?-2.04:.05)*P;
    // Bound the run-up by the turn's entry speed. On a short approach
    // a long cubic would send the lead file backwards before take-off.
    const start=Math.max(mountAt+.95,turn-(rear?1.38:2.18)*(edge-launch)*half/(1.66*radius));
    const knots=[[mountAt,hx,hz,0,0]];
    if(rear)knots.push([mountAt+.49*(start-mountAt),launch+.35*P,hz-.11*P,-1.23*P,-.82*P]);
    knots.push([start,launch,lane,0,0]);
    wheelArc(knots,turn,edge,lane,radius,half,1);
    const home=turn+2*half+(rear?.8:Math.min(.55,.17+.19*edge/P));
    const finish=!rear&&z?1.23*P:hz;
    const back=(track-finish)*.5,rally=home+2*half;
    wheelArc(knots,home,hx-.44*P,track,back,half,-1);
    const halt=rally+.21;
    knots.push([halt,hx,finish,0,0]);
    const path=WatchHorse.trajectory(knots,false);
    return clock=>{
      const {p,speed}=path(clock);
      const a=path(Math.max(start,clock-.09)).p,b=path(clock+.09).p;
      const active=clock>start&&clock<halt;
      const yaw=active?-side*Math.atan2(b[1]-a[1],b[0]-a[0])*step((clock-start)/.14):0;
      const close=step((clock-rally)/.59);
      const lean=t=>envelope(clock,t-.12,t+.08,t+half*2-.08,t+half*2+.12);
      return {along:p[0],across:(p[1]+(hz-finish)*close)*side,
        yaw,opacity:1,bank:-side*.15*(lean(turn)+lean(home)),
        speed:Math.max(sat(speed/(5*P)),.22*Math.sin(close*Math.PI))};
    };
  }

  // Work in world units along the axis of the charge. Each rider has an
  // independent lane. Approach, contact, wheel and return meet at zero slip.
  function sortie(d,charge,t,i){
    if(charge.raid||charge.works){
      charge.paths??=[];
      return (charge.paths[i]??=mountedPass(d,charge,i))(t);
    }
    const r=advance(d,charge,t,i);
    // The cuirassiers dress by the officer. Both ranks keep a straight
    // transverse front through the run-up. Release individual tracks
    // only as the leading horses wheel or the exposed files give way.
    if(i&&d.kind==='heavy_cavalry'){
      const {contact,lead,square,impact}=charge;
      const ordered=step((t-contact+lead+.14)/.62)*
        (1-step((t-impact+(square?.82:.37))/(square?.69:.32)));
      if(ordered){
        const leader=advance(d,charge,t,0);
        const rear=square?i>=d.slots.length:Math.abs(d.slots[i][1])>13;
        const gap=square?3.15*square.pitch:(charge.duel?11.3:18.8)*d.homeScale;
        r.along+=(leader.along-(rear?gap:0)-r.along)*ordered;
      }
    }
    return r;
  }

  function advance(d,charge,t,i){
    const {contact,lead,depart,guard,lethal,square,flank}=charge;
    const breakthrough=charge.breakthrough||charge.pursuit;
    const routing=charge.chase&&charge.morale===-3;
    const pursuer=charge.chase&&(!i||routing)?(charge.chase.path??=chaseRun(d,charge)):null;
    if(flank){
      flank.paths??=[];
      const route=pursuer??(flank.paths[i]??=flankRoute(d,charge,i));
      const form=guard?step(t/Math.max(.01,charge.firstShot*.86)):step((t-contact+lead-.08)/.52);
      return route(t,form*(1-step((t-flank.home+.82)/1.14)));
    }
    const files=d.slots.length,file=i%files,rank=Math.floor(i/files);
    const [,z]=d.slots[file],side=Math.sign(z)||1;
    const time=t-(contact-lead),light=d.kind==='light_cavalry';
    const heavy=d.kind==='heavy_cavalry';
    const start=contact-lead+.16+(heavy?0:file*.028);
    const arrive=heavy?contact:charge.duel?contact+.037*file:(guard?charge.impact:contact)+.06+file*.045;
    // Lengthen each stride up to the final gallop, then check the
    // horses only in the last tenth of a non-penetrating approach.
    const u=sat((t-start)/(arrive-start));
    const ramp=!square&&light?.39:.66;
    const out=(u<ramp?u*u/(2*ramp):u<.90?u-ramp/2:.95-ramp/2-5*(1-u)**2)/(.95-ramp/2);
    const outside=Math.abs(z)>13;
    const back=lethal?-1:t-depart-file*.04-rank*.017-(charge.duel&&!outside ? .19:0);
    const wheel=step(back/.44),home=leg(back,.38,breakthrough?1.65:1.26);
    const dress=step((back-(breakthrough?1.6:1.21))/.45);
    const ride=out*(1-home);
    // Close up while levelling carbines. No change of scale or frontage
    // between the first shot, the sword draw and the gallop.
    const form=guard?step(t/Math.max(.01,charge.firstShot*.86)):step((time-.08)/.52);
    const muster=(square||guard)?form*(1-step((back-(breakthrough?1.2:.82))/.78)):0;
    // Interleave opposing horse heads. A three-file line already runs
    // between the four-file opponent, so offset only equal frontages.
    const width=light?1.14:.96;
    const duelLane=outside?Math.sign(z)*(files===3?21.6:29.4):Math.sign(z)*10.8;
    const lane=square?z/15*square.pitch*(charge.corner?width:1):charge.duel?
      (duelLane+(charge.defenders===d.cues?5.4:0))*d.homeScale:z*width*d.homeScale;
    const column=(d.attackColumn||0)*(1-(guard?form:step(time/.48)));
    const [hx,hz]=station(d,file,column);
    const rankGap=square?square.pitch*(heavy?3.15:light?2.75:2.44):0;
    const axis=d.distance+(charge.chase?charge.chase.advance*square.radius:0);
    const depth=charge.duel ? .5*d.distance-9.65*d.homeScale:
      charge.guns?d.distance-20*d.homeScale:square?axis-(charge.corner?Math.SQRT2:1)*square.radius-1.52*square.pitch:
      Math.max(d.distance-29,Math.min(d.distance-24,d.distance*(guard ? .58:.604)));
    const offset=files===3&&z===0?1.36:-Math.abs(z)*.082;
    // At full scale use the inside files for the first rank and let
    // the two outside riders cover it, offset by half a horse length.
    const stagger=(heavy?(charge.duel?11.3:18.8):light?12.6:9.6)*d.homeScale;
    const dressRank=square?(heavy?.22*offset:offset):
      (charge.guns||heavy&&!charge.duel)?(outside?-stagger:0):stagger*(2/files-(outside?1:0));
    const front=Math.max(2,depth+dressRank+(guard&&!square&&!charge.guns&&!charge.duel?4:0));
    const end=depart-.035;
    const advance=pursuer?.(t,muster);
    if(!i&&advance&&t<end)return advance;
    // In open pursuit the rest of the first rank matches the leader's
    // pace. Preserve the initial horse lengths, then trail by one file
    // without closing on the runner until the sword has passed.
    let columnX=advance?.along;
    if(routing&&i){
      const leadX=station(d,0,column)[0];
      const formUp=step((t-start)/Math.max(.32,charge.impact-start));
      const interval=(outside?1.12:.80)*square.radius;
      columnX+=(hx-leadX)*d.homeScale*(1-formUp)-interval*formUp;
    }
    const forward=advance?columnX*(1-home)+hx*d.homeScale*home:breakthrough?
      penetrate(t,start,charge.impact+(charge.chase?.hit||0),end,station(d,file,d.attackColumn||0)[0]*d.homeScale,
        front,axis+.82*square.radius+offset)*(1-home)+hx*d.homeScale*home:
      hx*d.homeScale*(1-ride)+front*ride;
    const spread=square?muster*(1-step((back-(breakthrough?1.1:.71))/.55)):ride;
    const radius=square?square.pitch*.60:(charge.duel?1.42:3.65)*d.homeScale;
    // Outriders take the long arc, clearing a lane for the inside pair.
    const fan=outside?(square?2.24*square.pitch:(charge.duel?.64:3.1)*d.homeScale)*envelope(back,-.09,.19,.355,.86):0;
    // Clear the two inside files a second time on the turn back into line.
    const swivel=Math.sin(Math.PI*dress);
    const exit=breakthrough?1.60:1.21;
    const sweep=envelope(back,exit-.30,exit+.14,exit+.30,exit+.45);
    const wheelGap=radius*(1-Math.cos(Math.PI*wheel))*(1-home)+fan;
    // Draw clear before turning broadside to the opposing horses.
    const check=charge.duel?8*d.homeScale*step((back+.045)/.26)*(1-home):0;
    const bend=radius*.58*Math.sin(2*Math.PI*wheel)-check;
    const along=forward-rank*rankGap+bend-(outside?12:2.6)*d.homeScale*swivel
      -(charge.duel&&outside?7.5*d.homeScale*envelope(back,-.12,.19,.59,.90):0);
    const twist=(lane-hz*d.homeScale);
    const avoid=(charge.shift||0)*step(out/.76)*(1-step((home-.44)/.56));
    // Leave room for the length of the neck as the outer files wheel.
    const tuck=charge.duel&&outside?7*d.homeScale*envelope(back,.02,.20,.28,.49):0;
    const clearRunner=routing&&i&&z>0?(outside?.20:-.12)*square.radius*
      envelope(t,charge.impact+.23,charge.impact+1.11,depart,depart+.53):0;
    const across=hz*d.homeScale+twist*spread+avoid+clearRunner+side*(wheelGap-tuck+
      (square?(outside?12:6):(outside?6:2))*sweep*d.homeScale);
    const steer=-Math.atan2(twist+(charge.shift||0),Math.max(18,front-hx*d.homeScale));
    const yaw=-side*Math.PI*(wheel+dress)+steer*(Math.sin(Math.PI*out)+Math.sin(Math.PI*home));
    const drive=advance?advance.speed:breakthrough?envelope(t,start,start+.78,end-.16,end):Math.min(1,u/ramp,(1-u)/.1);
    const turn=Math.sin(Math.PI*wheel)+Math.sin(Math.PI*dress);
    const gallop=Math.max(drive,envelope(back,.35,.52,breakthrough?1.49:1.10,breakthrough?1.65:1.26));
    const speed=Math.max(gallop,.59*turn);
    const bank=side*(.102*turn-.035*drive);
    const opacity=rank?(guard?step((form-.21-.09*rank)/.56):step((time-.45-.065*rank)/.26))*(1-step((back-(breakthrough?1.22:.82)+.077*rank)/.29)):1;
    return {along,across,yaw,speed,bank,ride,muster,opacity};
  }

  // A click cues the front rank, then the other riders. This is a one-shot
  // gesture, independent of the selected stance that can last many turns.
  function salutePose(d,i,time){
    const release=d.releaseAt??time;
    const t=(release-d.presentAt)*.001-i*.068;
    const k=1-step((time-release)/150);
    const salute=envelope(t,.082,.347,.438,.82);
    const brace=envelope(t,0,.09,.119,.258);
    const rear=(d.kind==='guards_cavalry' ? .55:d.kind==='heavy_cavalry' ? .74:.8)*
      envelope(t,.106,.364,.417,.71);
    return {salute:k*salute,brace:k*brace,rear:k*rear};
  }

  // A file takes its cue from the lead rider. Practise the cut or lance
  // extension over a planted horse, never borrowing a combat target.
  function drillPose(d,i,progress,ready){
    const t=progress*3.6-i*.056,guard=d.kind==='guards_cavalry';
    const high=step(ready),attention=envelope(t,0,.38,2.95,3.4);
    const salute=envelope(t,.045,.36,.46,.76);
    const rear=(i===0?.68:.42)*envelope(t,.14,.375,.44,.72);
    const brace=.76*envelope(t,.012,.125,.157,.273)+.45*envelope(t,1.76,1.92,1.99,2.15);
    // Pause at the top of the guard. The wrist leads a brisk downward
    // cut, followed by a slower recovery to the original selected stance.
    const cut=.305*step((t-1.67)/.45)+.38*step((t-2.12)/.24)+.315*step((t-2.36)/.49);
    const pose={ready:high+(1-high)*attention,salute,rear,brace,
      passage:sat((t-.62)/1.29),strike:cut,reload:0};
    if(guard){
      // The carbine stops at the shoulder, before the recoil frame.
      pose.strike=.39*envelope(t,.59,.89,.99,1.23);
      pose.sabre={sling:envelope(t,1.04,1.29,3.16,3.39),
        reach:envelope(t,1.27,1.48,3.01,3.18),draw:envelope(t,1.47,1.78,2.76,3.02),strike:cut};
    }
    return pose;
  }

  // The street planner owns every hoof position, including the queue at
  // the breach. Only the point rider has a clear shot down the narrow lane.
  // The other riders check their mounts and wait for his blade signal.
  function entryPose(d,i,court,fire,time){
    const guard=d.kind==='guards_cavalry',heavy=d.kind==='heavy_cavalry';
    const u=court.progress,pass=court.entryPass;
    if(court.rush){
      // Keep the sword out. The first pair of legs folds over the broken
      // boards; the rider leans forward to cut as the hind feet pass.
      const gap=court.column.people[i]?.gap??-20;
      const heavy=d.kind==='heavy_cavalry';
      const launch=envelope(gap,-5,-2.8,-1.4,.6);
      const ready=pass?step(u/.24):step((u-.25)/.62);
      return {ready,reload:0,runningAttack:true,
        rear:(heavy?.33:.47)*launch,brace:.22*launch,
        signal:ready*(1-step((gap+2.5)/3.5))*(i?.47:.85),
        strike:step((gap+1.2)/5.4)*ready};
    }
    const dt=fire?(time-fire.started-fire.shot)*fire.speed*.001:-.65;
    const ready=pass?step(u/.25):step((u-.24)/.64);
    const check=pass?0:step((u-.86)/.14)*(1-step((dt+.65)/.28));
    const kick=fire&&!i?envelope(dt,0,.053,.068,.24):0;
    const signal=pass?step((u-.49-i*.04)/.22):step((dt-.72-i*.06)/.29);
    const pose={ready,reload:0,strike:0,brace:.58*check,
      rear:(i?.18:heavy?.39:.56)*check,
      passage:fire?sat((dt+.64-i*.092)/1.23):0,
      signal:signal*(i?.54:1)};
    if(fire){pose.runningAttack=true;pose.attack={kick};}
    if(guard){
      // Sling the carbine after the report. When the gap opens the
      // officer still has his blade aloft, even if another horse waits.
      if(!i&&fire)pose.strike=dt<0 ? .5*step((dt+.49)/.49):.5+.5*step(dt/.27);
      const arm=pass?u/.32:step((dt-(i?.05:.18)-i*.029)/.65);
      pose.sabre={sling:step(arm/.34),reach:step((arm-.33)/.31),draw:step((arm-.63)/.37)};
    }else if(!i&&!pass){
      pose.sidearm={
        stow:step((u-.43)/.39)*(1-step((dt-.5)/.28)),
        reach:step((u-.82)/.18)*(1-step((dt-.35)/.15)),
        aim:envelope(dt,-.55,-.088,.095,.35)
      };
    }
    return pose;
  }

  // One world-space flash and drifting cloud, independent of the
  // rider's wrist once he puts the pistol back into its holster.
  function entrySmoke(fog,fire,rider,time){
    const t=(time-fire.started-fire.shot)*fire.speed*.001;
    if(t<0||t>=1)return;
    if(!fire.reported){
      fire.reported=true;
      effects?.sound('sfx_fire1.wav');
    }
    const {puff}=fog;
    const {x,y,z}=fire.discharge??=rider.localToWorld(rider.userData.muzzle.clone());
    const angle=rider.parent.rotation.y+rider.parent.parent.rotation.y;
    const c=Math.cos(angle),s=Math.sin(angle);
    const flash=1-step(t/.15);
    puff(x+c*.46,y,z-s*.46,1.34,.72,0,0xffa32c,flash);
    puff(x+c*.24,y,z-s*.24,.78,.53,0,0xfff7c0,flash);
    for(let j=0;j<4;j++){
      const a=sat((t-.025*j)/.88),d=.47+Math.sqrt(a)*(.91+.58*j),w=(j-1.5)*a;
      const r=.56+1.74*Math.sqrt(a);
      puff(x+c*d+s*w,y+.12*j+1.58*a,z-s*d+c*w,r,r*.82,j+.34*a,0xefece1,.6*step(a/.08)*(1-step(a)));
    }
  }

  // Stagger the hit across files and ranks. The impulse is expressed
  // in the horse's own axes before the saddle and mount part company.
  function casualty(death,progress,yaw,i,slots){
    const c=Math.cos(yaw),s=Math.sin(yaw),file=i%slots.length;
    const dx=c*(death.dx||0)-s*(death.dz||0),dz=c*(death.dz||0)+s*(death.dx||0);
    const seed=((death.seed||0)+i*.61803399)%1;
    const lane=slots[file][1]/15;
    const side=Math.abs(dz)>.6?Math.sign(dz):Math.sign(lane)||(seed>.5?1:-1);
    const delay=.134*seed+.044*Math.floor(i/slots.length);
    return {kind:death.kind,dx,dz,seed,lane,side,t:sat((progress-delay)/(.95-delay))};
  }

  // Swap the rider, not the horse. The flag and the reins follow their
  // respective hands in the saddle. A fighting rider keeps his full weapon.
  function mountedGuard(T,horse,role,faction,variant){
    const hd=horse.userData;
    if(role&&!hd.guard){
      const nation=['gb','es','common','pu','us','fr','ru','au','tk'][variant];
      const flag=role==='flag'?WatchGuidon(T,{nation,faction}):null;
      hd.regular=hd.rider;
      hd.guard=GloryRider.build(T,{...hd.style,officer:!flag,standard:flag?.staff});
      hd.guard.name=flag?'mounted-standard':'mounted-officer';
      hd.flutter=flag?.flutter;
      horse.add(hd.guard);
      hd.flutter?.(0,0);
    }
    if(!hd.guard)return;
    hd.regular.visible=!role;hd.guard.visible=!!role;
    hd.rider=role?hd.guard:hd.regular;
  }
  function create(T,scene,height,discard,berth,wet){
    // Use the same shore/river mask as the terrain. Both formations
    // choose the same open ground, seen from opposite ends of the lane.
    // Measure each bank independently. Restrict only the turn on the
    // blocked side. A river crossing the charge axis is not a side bank.
    function banks(a,b){
      if(!wet)return;
      const D=Math.hypot(b.x-a.x,b.y-a.y)||1,dx=(b.x-a.x)/D,dz=(b.y-a.y)/D;
      function room(side){
        let limit=60;
        for(let s=-9;s<D+19;s+=3){
          const x=a.x+dx*s,z=a.y+dz*s;
          if(wet(x,z))continue;
          for(let w=14;w<limit;w+=1.5){
            if(wet(x-side*dz*w,z+side*dx*w)){limit=w;break;}
          }
        }
        return limit;
      }
      return {1:room(1),'-1':room(-1)};
    }
    function clearance(a,b){
      if(!wet||!a||!b)return 0;
      const dx=b.x-a.x,dy=b.y-a.y,D=Math.hypot(dx,dy)||1;
      function free(side){
        for(let r=14;r<=32;r+=2)for(let j=-12;j<=12;j+=3){
          const t=.5+j/D;
          if(wet(a.x+dx*t-side*dy*r/D,a.y+dy*t+side*dx*r/D))return r;
        }
        return 34;
      }
      return (free(1)-free(-1))*.86;
    }
    const models=new Map();
    let moving=false,powder;
    function sync(st,motions,facings,time,combat,deaths,slots,training){
      if(powder)powder.mesh.count=0;
      const present=new Set(),incoming=new Map();
      for(const f of combat?.values()||[]){
        if(f.charge?.salvo?.length)incoming.set(f.charge.targetId,f);
        if(f.gunfire?.canisterHit)incoming.set(f.gunfire.targetId,f);
      }
      let dirty=false;
      moving=false;
      for(const u of st.units){
        if(u.category!=='cavalry'||u.constructionTurns)continue;
        const motion=motions.get(u.id),p=motion?B.pose(motion,st.width,time):B.point(u.cell,st.width);
        if(st.cells[p.cell??u.cell]?.sea)continue;
        const profile=visualProfile(u,st);
        if(!types[profile?.library]||!profile.motions?.ready||profile.motions.ready.includes('小安'))continue;
        const lib=libraries.get(profile.library);
        if(!lib)battlefield.requestLibrary(profile.library);
        const key=u.owner+'/'+profile.motions.ready+'/'+!!u.commanderId;
        present.add(u.id);
        let g=models.get(u.id);
        if(g&&g.userData.key!==key){discard(g);g=null;}
        if(!g){
          g=formation(T,profile,u.owner.split('.').at(-1),key,!!u.commanderId);
          scene.add(g);models.set(u.id,g);dirty=true;
          g.rotation.y=(facings.get(u.id)??(u.facing===0?-1:1))<0?Math.PI+.06:.06;
        }
        const position={x:p.x,z:p.y,scale:1};
        const cell=p.cell??u.cell;
        const court=berth(st,p,motion,slots,position,'horse',u);
        const facing=(facings.get(u.id)??(u.facing===0?-1:1))<0?Math.PI+.06:.06;
        const rest=court?.yaw??(court?facing+delta(facing,court.angle-Math.PI/2)*court.blend:0);
        let {x,z,scale:size}=position;
        const d=g.userData,death=deaths?.get(u.id);
        // Keep each horse on its own street. A fatal shot must not line
        // them up around the group origin after the berth is released.
        if(!death||position.pinned)d.pinned=!!position.pinned&&!motion;
        const pinned=d.placed&&!motion&&(d.pinned||death&&court?.blend>0);
        d.line=court?.line?court.blend:0;
        if(court&&!d.placed)g.rotation.y=rest;
        // Hold the contact pose after a fatal counter. The ordinary
        // combat clip may retire while the riders are still falling.
        const current=combat?.get(u.id);
        if(death)d.lastStand??=current??d.fire;
        else d.lastStand=null;
        const fire=d.lastStand??current;
        const at=death?Math.min(time,death.started):time;
        const fall=death?sat((time-death.started)/death.duration):0;
        let yaw=g.rotation.y,speed=0,turn=0,ready=d.ready,ride=null,bank=0;
        const count=d.slots.length,charge=fire?.charge;
        const entry=court?.streetFight&&!motion&&!death&&(!fire||fire.cityEntry);
        const pointRider=entry&&entryPose(d,0,court,fire,at);
        // One reversible transition from the street to the matched gate
        // size. A charge against a square has its own scale for extra ranks.
        const gate=!motion&&!charge?.square&&court?.mounts;
        if(gate){
          size=court.scale+(gate.size-court.scale)*court.show;
          position.aligned=court.show;
        }
        const clock=fire?(at-fire.started)*fire.speed*.001:0;
        const incomingFire=incoming.get(u.id);
        // A gun clip may finish before the fallen horse clears the ground.
        // Keep only that reaction, and never carry it into a new order.
        if(incomingFire?.gunfire?.canisterHit&&d.struck!==incomingFire){
          d.rearOnly=!!charge||court?.blend>.35;
          d.shockEnd=incomingFire.started+incomingFire.impact+(d.rearOnly?720:2070)/incomingFire.speed;
        }
        if(death||motion||time>=d.shockEnd||!incomingFire&&fire&&fire!==d.fire)d.shockEnd=0;
        if(!death)d.struck=incomingFire??(d.shockEnd>time?d.struck:null);
        const struck=d.struck,canister=!!struck?.gunfire?.canisterHit&&!death;
        const sinceShot=canister?(time-struck.started-struck.impact)*struck.speed*.001:
          struck?.charge?.salvo?(time-struck.started)*struck.speed*.001-struck.charge.salvo[0]:-1;
        // Retire the temporary rear rank only after its fade and casualty.
        const merge=charge?.square&&(charge.flank?.home??charge.depart+(charge.breakthrough||charge.pursuit?1.72:1.34));
        const raid=charge?.raid&&clock>=charge.mountAt;
        const ranks=charge?.square&&(charge.lethal||clock<merge)?2:1;
        const total=count*ranks;
        while(g.children.length<total)mount(T,g,g.children.length);
        while(g.children.length>total){
          const horse=g.children.at(-1);
          g.remove(horse);discard(horse);
        }
        const previousColumn=d.column;
        const dt=Math.max(0,Math.min(80,time-(d.last??time)));
        const selected=!pinned&&battlefield.motionSelection?.id===u.id&&(!(court?.blend>.02)||court.inspected);
        // A fast second click can arrive with both forelegs still up.
        // Settle over the lead-in to a move instead of snapping to rest.
        if(d.presentAt!=null&&(!selected||motion||fire||death))d.releaseAt??=time;
        if(selected&&!motion&&!fire&&!death&&!d.selected&&!d.motion&&d.ready<.9){
          d.presentAt=time;d.releaseAt=undefined;
        }
        d.selected=selected;
        if(time-d.presentAt>1080||time-d.releaseAt>150)d.presentAt=undefined;
        const presenting=d.presentAt!=null;
        if(entry){
          // Do not borrow a field attack: its planted lunge would push
          // the riders through the carts before the defenders have fallen.
          yaw=rest;d.column=0;d.fire=fire;moving=true;
          ready=pointRider.ready;
        }else if(fire?.aim&&fire.segments?.length){
          const aim=fire.charge?.square??fire.charge?.workCenter??fire.aim;
          if(d.fire!==fire){
            d.fire=fire;d.before=yaw;d.fromReady=d.ready;d.attackColumn=d.column;
            const distance=Math.hypot(aim.x-x,aim.y-z);
            const gap=distance/size;
            d.distance=distance;d.homeScale=size;
            d.ridingSize=d.size+(GloryGarrison.rider-d.size)*(position.aligned??0);
            // Allow for the enemy silhouette and the lance projecting beyond the head.
            d.reach=d.slots.map(([offset])=>Math.max(.35,Math.min(1.12,
              (gap*.73-offset-d.size*145)/(d.size*104))));
            battlefield.unitMotions.set(u.id,{action:'ready',playing:false});
            if(d.kind==='guards_cavalry'&&!fire.throwing){
              const key='guards cavalry '+(d.cues-1)+(fire.aim.x<x?' left':' right');
              d.shots=effects.data.timelines[key].map(e=>Number(e.at));
            }
          }
          d.column=d.attackColumn*(1-step(clock/.48));
          const target=-Math.atan2(aim.y-z,aim.x-x);
          yaw=d.before+delta(d.before,target)*step(clock/(fire.charge ? .29:.345));
          if(charge?.setback){
            // At a close town gate take a few steps back before casting.
            // Keep the saddle and the obstacle at their matched size.
            const room=charge.setback*envelope(clock,0,.54,charge.rally,charge.rally+.75);
            x-=Math.cos(target)*room;z+=Math.sin(target)*room;
          }
          if(fire.charge&&(!charge.raid||raid)){
            ride=g.children.map((_,i)=>sortie(d,fire.charge,clock,i));
            if(charge.shooters)dressRear(d,charge,ride,clock);
            if(charge.square)GloryChargeLoss.apply(d,charge,clock,ride);
            // Carry flags and counter-hit effects with the formation. Its
            // tactical origin and the authoritative unit cell never move.
            // Markers and impacts follow the leading rank, not the reserves.
            let a=0,b=0;
            for(let i=0;i<count;i++){
              a+=(ride[i].along-d.slots[i][0]*(1-d.line)*size)/count;
              b+=(ride[i].across-d.slots[i][1]*(1-.125*d.line)*size)/count;
            }
            x+=Math.cos(yaw)*a+Math.sin(yaw)*b;
            z+=Math.cos(yaw)*b-Math.sin(yaw)*a;
            // Only the extended view of a battalion needs a second scale.
            // Ordinary charges keep the same model scale as their opponent.
            const close=fire.charge.square;
            if(close){
              const leaving=charge.flank?clock>charge.flank.end:(charge.breakthrough||charge.pursuit)&&clock>charge.depart;
              const weight=leaving?ride[0].muster:GloryInfantry.defense(fire,at).weight;
              size+=(close.scale-size)*weight;
            }
            for(const r of ride){r.along=(r.along-a)/size;r.across=(r.across-b)/size;}
          }
          ready=combatPose(d,fire,at,0).ready;
          moving=true;
        }else if(motion?.path.length>1){
          if(d.motion!==motion){d.motion=motion;d.startYaw=yaw;d.moveReady=d.ready;}
          yaw=GloryBatteries.course(motion,st.width,time,d.startYaw);
          if(court&&cell===motion.path.at(-1))yaw+=delta(yaw,rest)*court.blend;
          const t=Math.max(0,(time-motion.started)/motion.stepMs),n=motion.path.length-1;
          d.column=step(t/.46);
          speed=envelope(t,.025,.26,n-.17,n);
          if(d.placed){
            turn=delta(g.rotation.y,yaw);
            bank=(d.bank||0)+(-.12*Math.tanh(turn*75/Math.max(1,dt))*speed-(d.bank||0))*step(dt/60);
            bank*=speed;
          }
          ready=d.moveReady*(1-.47*speed);
          moving=true;
        }else{
          if(d.motion&&battlefield.motionSelection?.id===u.id&&d.moveReady>.96){
            battlefield.unitMotions.set(u.id,{action:'attack',playing:false});
          }
          if(lib&&battlefield.unitMotions.has(u.id))
            battlefield.motionPose(u,profile,lib,facings.get(u.id)??1,time,false);
          // Leave a short handoff window for move-and-attack orders.
          // A plain move relaxes back into the parade frontage instead.
          if(d.motion||d.fire)d.arrived=time;
          if(d.column>0){
            d.arrived??=time;
            d.column=Math.min(d.column,1-step((time-d.arrived-60)/330));
            if(d.column>0)moving=true;
          }
          if(position.front&&!death){
            const f=position.front,from=f.from??facing;
            yaw=from+delta(from,f.yaw)*f.weight;
            turn=delta(g.rotation.y,yaw);
          }else if(court&&!death){
            const turn=delta(yaw,rest);
            yaw=Math.abs(turn)<.001?rest:yaw+turn*Math.min(1,dt/85);
            if(yaw!==rest)moving=true;
          }
          const target=selected?1:0;
          const name=selected?profile.motions.ready:profile.motions.undoready;
          const duration=(lib?.byName.get(name)?.duration||(selected?24:11))*1000/(lib?.fps||24);
          const amount=dt/(selected?Math.min(940,duration):duration);
          ready+=Math.sign(target-ready)*Math.min(Math.abs(target-ready),amount);
          if(ready!==target)moving=true;
        }
        const stepping=!pinned&&court?.walk>0&&!motion&&!fire&&!death;
        if(stepping){
          speed=Math.max(speed,.72*court.walk);
          d.column=court.file??court.walk*court.blend;
          turn=delta(g.rotation.y,yaw);
          moving=true;
        }
        const dressing=d.column!==previousColumn;
        if(dressing)speed=Math.max(speed,.47*Math.sin(Math.PI*d.column));
        if(!motion)d.motion=null;
        if(!fire)d.fire=null;
        d.last=time;d.bank=bank;
        const street=(court?.streetFight||!death&&!fire)&&court?.column?.people.length===count?
          court.column:null;
        const weightOnStreet=street?.weight??0;
        const modelWeight=street&&!motion?court.blend:weightOnStreet;
        const guard=pinned?d.guard:entry||court&&(court.blend>.7||weightOnStreet>.5)&&!motion&&!death&&!fire;
        const leader=!!(guard||charge);
        if(d.guard!==!!guard||d.leader!==leader){
          d.leader=leader;
          const faction=guard&&st.factions.find(f=>f.id===u.owner);
          if(!d.commander)mountedGuard(T,g.children[0],leader&&'officer',faction,d.variant);
          mountedGuard(T,g.children[1],guard&&'flag',faction,d.variant);
          d.guard=!!guard;d.wasActive=true;
        }
        const floor=court?(x,z)=>court.y*court.blend+height(x,z)*(1-court.blend):height;
        if(pinned){
          x=g.position.x;z=g.position.z;size=g.scale.x;yaw=g.rotation.y;
        }
        const y=pinned?g.position.y:floor(x,z);
        if(!death)d.shelter=pinned?(position.cover||0):0;
        const cover=pinned&&death?d.shelter*(1-step(fall/.24)):motion||death||fire?0:position.cover||0;
        const drill=pinned||motion||fire||death||struck||cover||stepping?null:training?.pose(u.id);
        if(presenting||struck||drill!=null)moving=true;
        if(d.placed&&!entry&&drill==null&&!stepping&&!dressing&&!motion&&!fire&&!death&&!presenting&&!struck&&!cover&&!d.wasActive&&
           d.aligned===position.aligned&&d.streetWeight===weightOnStreet&&d.ready===ready&&
           g.position.x===x&&g.position.y===y&&g.position.z===z&&yaw===g.rotation.y&&size===g.scale.x)continue;
        d.aligned=position.aligned;d.streetWeight=weightOnStreet;
        d.wasActive=!!(motion||fire||death||struck||presenting||dressing||stepping||cover||drill!=null);d.placed=true;d.ready=ready;
        g.position.set(x,y,z);g.rotation.y=yaw;g.scale.setScalar(size);
        const cos=Math.cos(yaw),sin=Math.sin(yaw);
        for(const [i,horse] of g.children.entries()){
          const file=i%count,hd=horse.userData,r=ride?.[i];
          const [sx,sz]=station(d,file,d.column);
          // Incoming canister strikes a front file. On the move, keep the
          // horse in its arc and let it shy instead of dragging a body.
          const lead=i===(count===4?1:0);
          const shot=sinceShot>=0&&(canister?lead&&!d.rearOnly:i===count-1);
          const relief=shot&&!death?(canister?step((sinceShot-1.46)/.58):
            step(((time-struck.started)*struck.speed*.001-struck.charge.depart-.18)/.71)):0;
          const down=shot&&!relief;
          const loss=r?.loss??(down?casualty({kind:'shot',dx:-Math.cos(yaw),dz:Math.sin(yaw),seed:.37},
            sat(sinceShot/.76),yaw,i,d.slots):death?casualty(death,fall,yaw+(r?.yaw||0),i,d.slots):null);
          // The outer horse folds into the space left by its knees. The
          // usual rout scatter would cast the rider into the next hex.
          if(down)loss.lane=-.88*loss.side;
          if(i>=count||loss||d.fall||shot||hd.cover<1){
            const opacity=r?.loss?GloryInfantry.residue(fire,at):down?1-step((sinceShot-(canister?.98:1.22))/.48):
              loss?1-step((loss.t-.82)/.18):shot?relief:1;
            support(horse,(i>=count?r?.opacity??0:1)*opacity);
            if(!horse.visible)continue;
          }
          // Riders keep their own weapon assignment through the turn.
          const pose=entry?(i?entryPose(d,i,court,fire,at):pointRider):
            i>=count&&!charge?.guard&&!charge?.flank?{ready:1,rear:0,reload:0,strike:0}:
            fire?.aim&&fire.segments?.length?combatPose(d,fire,at,i):
            drill!=null?drillPose(d,i,drill,ready):
            {ready:step(ready),strike:0,rear:0,reload:0,...(presenting?salutePose(d,i,time):{})};
          if(!entry&&presenting&&pose.runningAttack&&!pose.sabre){
            const gesture=salutePose(d,i,time);
            pose.rear=gesture.rear;pose.salute=gesture.salute;
          }
          if(charge){
            if(r?.recoil)pose.rear+=r.recoil;
            if(!i&&charge.chase)pose.chase=clock-charge.impact-charge.chase.hit;
            if(!i&&!loss){
              const signal=charge.contact-charge.lead,home=charge.rally;
              pose.signal=Math.max(envelope(clock,signal-.29,signal-.04,signal+.14,signal+.55),
                envelope(clock,home-.23,home+.05,home+.19,home+.62));
            }
          }
          if(canister&&sinceShot>=0&&!loss&&!shot&&!pose.dismount){
            const startle=envelope(sinceShot-(lead?0:.036*(i+1)),0,.115,.16,.49);
            pose.rear=Math.max(pose.rear||0,(lead?.78:.25)*startle);
            pose.duck=Math.max(pose.duck||0,.37*startle);
          }
          if(cover){
            pose.duck=step((cover-.05*(i%3))/(1-.05*(i%3)));
            pose.brace=.56*pose.duck;
          }
          let dx=r?.along??sx,dz=r?.across??sz,heading=r?.yaw??0;
          let pace=r?.speed??speed,length=d.size;
          if(fire?.throwing&&!raid){
            // Close the files before vaulting so both dismounting paths
            // stay inside the battery-facing side of the original hex.
            const dress=envelope(clock,0,.34,4.14,4.50);
            dz*=1-.215*dress;
            pace=.24*Math.sin(Math.PI*dress);
          }
          if(relief>0&&relief<1){dx-=13*(1-relief);pace=Math.sin(Math.PI*relief)*.51;}
          const mark=!pinned&&street?.people[i];
          if(mark){
            // The officer, standard and trailing files can be on different
            // streets. Undo the formation transform for each individual mount.
            const a=mark.x-x,b=mark.z-z,w=street.placement;
            dx+=((a*cos-b*sin)/size-dx)*w;
            dz+=((a*sin+b*cos)/size-dz)*w;
            heading+=delta(heading+yaw,mark.yaw)*w;
            pace+=(mark.walk-pace)*w;
            if(street.fieldScale!=null)length=(.0224*mark.scale*modelWeight+length*street.fieldScale*(1-modelWeight))/size;
            else if(mark.scale)length+=(.0224*mark.scale/size-length)*modelWeight;
          }
          let tall;
          if(gate){
            const street=gate.scales[i]*(1-court.show),field=GloryGarrison.rider*gate.size*court.show;
            length=(.0224*street+field)/size;
            tall=(.0253*street+field)/size;
          }else if(position.aligned)length+=(GloryGarrison.rider-length)*position.aligned;
          if(court?.streetFight&&mark){
            length=mark.width/size;tall=mark.height/size;
          }
          if(r?.loss)length*=charge.square.scale/size;
          if(pinned){
            dx=horse.position.x;dz=horse.position.z;pace=0;
            length=horse.scale.x;
          }
          const along=dx+(pose.attack?.surge??0)*d.size;
          const hx=x+size*(cos*along+sin*dz),hz=z+size*(cos*dz-sin*along);
          const ground=floor(hx,hz);
          let lift=r?.loss?(ground-y)/size:Math.max(-4,Math.min(4,(ground-y)/size));
          if(mark)lift+=((mark.y-y)/size-lift)*street.placement;
          if(!pinned){
            horse.position.set(dx,lift,dz);
            horse.rotation.set(r?.bank??bank,heading,0,'YXZ');
            horse.scale.set(length,tall??length*(1+(.0253/.0224-1)*modelWeight),length);
          }
          const path=mark&&weightOnStreet===1&&hd.streetTravel!=null?
            Math.abs(mark.travel-hd.streetTravel):
            hd.x!=null&&(r&&hd.riding===fire||relief>0||dressing||motion||stepping||mark)?
            Math.hypot(hx-hd.x,hz-hd.z):0;
          hd.streetTravel=mark?.travel;
          hd.riding=r?fire:null;hd.x=hx;hd.z=hz;
          const stride=ride ? .41+.59*step(pace/.91):1;
          hd.phase+=tau*path/(size*length*GloryHorse.stride*stride);
          if(guard)hd.flutter?.(at*.001,pace);
          if(loss){
            const cx=Math.cos(yaw+horse.rotation.y),cz=Math.sin(yaw+horse.rotation.y);
            const unit=size*length;
            loss.floor=pinned?()=>0:(u,v)=>Math.max(-18,Math.min(18,
              (floor(hx+unit*(u*cx+v*cz),hz+unit*(v*cx-u*cz))-ground)/unit));
          }
          if(pose.dismount)pose.dismount.floor=(u,v)=>
            (floor(hx+size*length*(u*cos+v*sin),hz+size*length*(v*cos-u*sin))-y-lift*size)/(size*length);
          if(pose.dismount?.cover){
            const q=fire.aim,unit=size*length;
            pose.dismount.goal=[
              ((q.x-hx)*cos-(q.y-hz)*sin)/unit,
              (height(q.x,q.y)+4-y-lift*size)/unit,
              ((q.x-hx)*sin+(q.y-hz)*cos)/unit
            ];
          }
          if(pose.toss){
            const aim=fire.aim;
            pose.toss.goal=new T.Vector3(aim.x,height(aim.x,aim.y)+4,aim.y);
          }
          if(entry&&!(court.rush&&court.entryPass))pace*=d.kind==='heavy_cavalry'?.54:.62;
          GloryHorse.pose(horse,{...pose,sortie:!!charge||entry,phase:hd.phase,speed:pace,fall:0,loss,time:at*.001});
          if(entry&&fire&&!i){
            if(!powder){
              powder=GloryLoss.haze(T,scene,6);powder.mesh.count=0;
              powder.mesh.name='mounted-entry-powder';
            }
            entrySmoke(powder,fire,hd.rider,at);
          }
        }
        d.fall=fall;g.visible=fall<1;
        moving=moving||!!death;dirty=true;
      }
      for(const [id,g] of models)if(!present.has(id)){
        discard(g);models.delete(id);dirty=true;
      }
      // Three only declares instanceColor after the first coloured puff.
      // Do not compile or draw the cloud while the pistol is still raised.
      if(powder){
        const mesh=powder.mesh;
        mesh.visible=mesh.count>0;
        if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
      }
      return dirty;
    }
    return {models,sync,clearance,banks,get moving(){return moving;}};
  }
  return {create,combatPose,plan,sortie,salutePose};
})();

;
'use strict';
// Guards leave their mounts on the two outside files. The seat, boots and
// stirrups share the horse's centimetre frame, with +X towards the fort.
window.GloryDismount=(()=>{
  const sat=x=>Math.max(0,Math.min(1,x));
  const ease=(a,b,x)=>{const f=sat((x-a)/(b-a));return f*f*(3-2*f);};
  const mix=(a,b,t)=>a+(b-a)*t;
  const blend=(a,b,t)=>a.map((v,j)=>mix(v,b[j],t));

  function pose(d,fire,time,i){
    const clock=(time-fire.started)*fire.speed*.001,impact=fire.charge?.burst??fire.impact*fire.speed*.001;
    const ready=mix(d.fromReady||0,1,ease(0,.39,clock))*(1-ease(.91,1.29,clock-impact));
    const posted={ready,brace:0,strike:0,rear:0,reload:0};
    const file=i-Math.max(1,d.slots.length-2);
    // Only the two outriders dismount. At fieldworks one covers the
    // grenadier and plants both boots before raising his carbine.
    if(file<0||file>1)return posted;
    const side=Math.sign(d.slots[i][1])||1;
    const flight=.86-.10*file,elapsed=clock-impact+flight;
    const cover=fire.guardCover?.index===i;
    let t=Math.min(clock-.085*file,(impact+1.28+.04*file-clock)*1.42);
    if(cover)t+=.36*ease(.92,1.43,t);
    if(t<=0)return posted;
    const vault=ease(.2,.42,t)*(1-ease(.55,.82,t));
    const landing=ease(.68,.91,t)*(1-ease(.91,1.05,t));
    const rig=new Landing(t,side,elapsed,vault,landing);
    const duck=.41*vault+.23*landing+.074*rig.walk;
    if(cover){
      const dt=clock-fire.guardCover.at;
      rig.cover=true;
      rig.sling*=1-ease(.84,1.49,t);
      const strike=dt<0?.5*ease(-.58,0,dt):.5+.5*sat(dt/.32);
      return {...posted,duck,strike,dismount:rig};
    }
    return {...posted,duck,toss:{elapsed,flight},dismount:rig};
  }

  class Landing{
    constructor(t,side,elapsed,vault,landing){
      this.t=t;this.side=side;this.elapsed=elapsed;this.vault=vault;this.landing=landing;
      this.sling=ease(.014,.29,t);
      this.walk=ease(.94,1.1,t)*(1-ease(1.61,1.8,t));
      this.clear=ease(.47,.82,t);
      this.off=ease(.16,.36,t);
    }
    seat(rider){
      const {t,side,vault,landing}=this;
      const seat=rider.position;
      const cross=ease(.30,.77,t),drop=ease(.65,.925,t);
      // Four half strides. A boot stays on its planted mark until the
      // opposite heel takes the weight. On return he backs away facing
      // the fort and steps up on the same iron.
      const travel=sat((t-.93)/.88),beat=this.beat=4*travel;
      const weave=this.walk*Math.sin(Math.PI*beat);
      const x=mix(seat.x,-4,cross)+180*travel;
      const z=mix(seat.z,side*56,cross)+weave*2.1;
      const ground=this.floor(x,z);
      const pelvis=ground+78+3.4*weave*weave-12*landing;
      const y=mix(seat.y+18*vault,pelvis,drop);
      this.saddle=[seat.x,seat.y,seat.z];
      this.offset=[x,y,z];
      seat.set(x,y,z);
      rider.rotation.z*=1-this.off;
    }
    leg(s,hip,knee,ankle){
      const {t,side,beat,offset:o}=this;
      const near=s===side;
      const inIron=[2.71,91.6,35.2*s];
      const toe=near?ease(.65,.90,t):ease(.55,.89,t);
      // The trailing leg swings over the croup, rather than crossing
      // the saddle or stretching down through the horse.
      let point=inIron;
      if(!near){
        const arc=ease(.21,.516,t);
        point=blend(inIron,[-77,181,10*side],arc);
        point[2]-=side*34*Math.sin(Math.PI*arc);
        point=blend(point,[-57,159,63*side],ease(.516,.646,t));
      }
      const half=near?1:0;
      const u=sat(beat-half),v=sat(beat-half-2);
      const footX=-4+(near?22.5:-22.5)+90*(ease(0,1,u)+ease(0,1,v));
      const footZ=side*56+s*11;
      const footY=this.floor(footX,footZ)+8+15*(Math.sin(Math.PI*u)+Math.sin(Math.PI*v));
      point=blend(point,[footX,footY,footZ],toe);
      const weight=ease(.19,.33,t);
      if(!weight)return;
      const [x,y,z]=point.map((v,j)=>v-o[j]-hip[j]);
      const len=Math.hypot(x,y,z)||1;
      const reach=Math.min(87,len);
      const ux=x/len,uy=y/len,uz=z/len;
      // Project the knee away from the ribcage until both feet are
      // clear, then bring it forwards over the planted boot.
      const away=s*(1-this.clear)*.8;
      const dot=ux+uz*away,ax=1-dot*ux,ay=-dot*uy,az=away-dot*uz;
      const bend=Math.sqrt(Math.max(0,43.55**2-reach**2*.25))/(Math.hypot(ax,ay,az)||1);
      for(let j=0;j<3;j++){
        const end=hip[j]+(point[j]-o[j]-hip[j])*reach/len;
        ankle[j]=mix(ankle[j],end,weight);
        knee[j]=mix(knee[j],(hip[j]+end)*.5+[ax,ay,az][j]*bend,weight);
      }
    }
    strap(s,stirrup,between,place){
      const drift=this.offset.map((v,j)=>this.saddle[j]-v);
      const loose=[17.3,-60.1,36.6*s].map((v,j)=>v+drift[j]);
      const anchor=[10,-2,29*s].map((v,j)=>v+drift[j]);
      const end=blend(stirrup,loose,this.off);
      between('stirrup',end,anchor,1,s);
      const base=[end[0]-11.1,end[1]-10.7,end[2]];
      place('iron',base,[1,0,0],[0,1,0],[0,0,1],2.48,s);
    }
    reins(grip){
      // Let both loops settle on the withers before the rider steps away.
      grip.x=mix(grip.x,37,this.off);
      grip.y=mix(grip.y,168,this.off);
      grip.z=mix(grip.z,0,this.off);
    }
    left(held){
      const stride=Math.cos(this.beat*Math.PI)*this.walk;
      const brace=this.cover?0:ease(-.43,-.16,this.elapsed)*(1-ease(-.16,.18,this.elapsed));
      const outside=this.side>0;
      const planted=outside?[25,18,-32]:[23,27,-18];
      const free=[20+23*stride+39*brace,12+8*this.walk+34*brace,-24-5*stride];
      const supporting=this.cover?ease(1.09,1.63,this.t):0;
      return blend(held,blend(planted,free,ease(.54,.89,this.t)),this.off*(1-supporting));
    }
    right(held){
      if(this.cover)return held;
      const stride=Math.cos(this.beat*Math.PI)*this.walk;
      const carry=[19-23*stride,11+6*this.walk,25+4*stride];
      const take=ease(-.72,-.51,this.elapsed)*(1-ease(.21,.58,this.elapsed));
      return blend(held,blend([18,20,30],carry,ease(.59,.89,this.t)),this.off*(1-take));
    }
  }
  return {pose};
})();

;
'use strict';
// One of the last files fails to wheel with the others. All distances are
// in the same world frame as the sortie, before the formation recentres.
window.GloryChargeLoss=(()=>{
  const clamp=t=>Math.max(0,Math.min(1,t));
  function smooth(t){t=clamp(t);return t*t*(3-2*t);}

  function apply(d,charge,clock,ride){
    const {square,flank,impact}=charge;
    if(!flank||ride.length!==2*d.slots.length)return;
    const t=clock-impact-(charge.corner?.69:1.02);
    if(t< -1.54)return;
    const r=ride.at(-1),P=square.pitch;
    const w=smooth((t+1.54)/1.49),stop=.43,u=clamp(t/stop);
    // Match the canter on approach, then integrate a constant deceleration.
    // The rider clears the saddle as the horse folds its forelegs. Both
    // come to rest on the near side of the square, outside the bayonets.
    const side=1;
    const remaining=Math.max(0,-t)+stop*.5*(1-u)**2;
    const runout=remaining*Math.min(P*4.1,(d.distance-square.radius)*.53);
    const target=d.distance-square.radius*(charge.corner?Math.SQRT2:1)-P*(charge.corner?1.84:2.08);
    r.along+=(target-runout-r.along)*w;
    r.across+=(-P*.33-runout*.22-r.across)*w;
    r.yaw+=(-side*(.217+.08*smooth(u))-r.yaw)*w;
    r.speed+=(.79*(1-u)-r.speed)*w;
    r.bank*=1-w;
    r.recoil=0;
    if(t<0)return;
    r.opacity=1;
    // Use the existing grounded horse and rider rigs, including the
    // independent weapon bounce. The square controls the fade for both bodies.
    r.loss={kind:'shot',dx:-1,dz:0,lane:-side*.20,side,seed:.56,t:clamp(t/1.07)};
  }
  return {apply};
})();
