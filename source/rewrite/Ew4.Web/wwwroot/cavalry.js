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
  // The two following ranks only appear at the scale of a formed square.
  function mount(T,g,i){
    const d=g.userData;
    const horse=GloryHorse.build(T,{kind:d.kind,variant:d.variant,country:countries[d.variant],officer:d.commander&&i===0});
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
    group.userData={key,kind,slots,size,cues,variant,commander,ready:0,column:0,line:0};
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
  // Individual strike times come from the 24 fps clips. The wind-up can
  // stretch, but the blade pass, lance extension and gun reports stay on cue.
  function combatPose(d,fire,time,i){
    const guard=d.kind==='guards_cavalry',heavy=d.kind==='heavy_cavalry';
    const t=(time-fire.started-fire.delay)*fire.speed*.001;
    const a=fire.segments[0],b=fire.segments.at(-1);
    const first=a.end*.001*fire.speed,finish=b.start*.001*fire.speed,end=b.end*.001*fire.speed;
    const cue=Math.min(i,d.cues-1);
    const contact=guard?d.shots[cue]:(heavy?16+2*cue:14+3*cue)/24;
    // End the carbine volley on the original muzzle cues. The horse holds
    // its ground while the rider parks the gun and draws from his left hip.
    if(guard&&fire.charge?.volleyEnd!=null){
      const charge=fire.charge,clock=t+fire.delay*fire.speed*.001;
      const n=d.slots.length,file=i%n,rank=Math.floor(i/n);
      const dt=t-contact;
      const strike=dt<0 ? .5*sat(1+dt/.54):.5+.5*sat(dt/.235);
      const kick=step(dt/.051)*(1-step((dt-.051)/.162));
      const home=charge.depart+(charge.breakthrough?1.64:1.28);
      const late=.033*file;
      const exchange=Math.min(clock-charge.volleyEnd-late,(home+1.09-clock-late)*1.19);
      const sling=step((exchange-.095)/.315);
      const reach=step((exchange-.409)/.285);
      const draw=step((exchange-.69)/.39);
      const cut=clock-charge.impact-.04*file-.076*rank;
      const blade=cut<0 ? .5*sat(1+cut/.62):.5+.5*sat(cut/.47);
      const brace=envelope(clock-charge.contact+charge.lead,0,.10,.137,.252);
      const ready=(d.fromReady+(1-d.fromReady)*step(clock/.255))*(1-step((clock-home-.87)/.38));
      return {runningAttack:true,ready,rear:0,strike:rank?0:strike,brace,reload:0,
        sabre:{sling,reach,draw,strike:blade},attack:{guard,brace,kick:rank?0:kick}};
    }
    const dt=t-contact,lead=guard ? .45:heavy ? .61:.56;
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
      const rideReady=step((time-runUp)/.24)*(1-step((time-fire.charge.depart-1.21)/.44));
      return {runningAttack:true,ready:Math.max(ready,rideReady),rear:0,strike,brace,
        reload:guard?sat((t-first)/Math.max(.01,finish-first)):0,
        attack:{guard,heavy,beat,brace,reach:0,thrust,check:guard?0:check,surge:0,kick}};
    }
    return {ready,rear,strike,reload:guard?sat((t-first)/Math.max(.01,finish-first)):0,
      attack:{guard,heavy,beat,brace,reach,thrust,check,surge,kick,leadLeg:i%2?-1:1}};
  }
  // Schedule only the initiating mounted unit. The offset belongs to the
  // presentation clock. SFX, guns and the counter-volley keep their spacing.
  function plan(plans,combat,cavalry,speed,st,destroyed){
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
    const lead=(guard?1.25:heavy?1.12:1.02)+(line ? .46:0);
    let volleyEnd,firstShot,salvo;
    if(guard){
      const timeline=typeof effects==='undefined'?null:effects?.data.timelines[p.timeline];
      firstShot=Number(timeline?.[0]?.at??p.firstShot*speed*.001);
      volleyEnd=Number(timeline?.at(-1)?.at??Math.max(firstShot,p.hitAt*speed*.001-.2));
      // Cue only the visual losses here. The existing combat result, counter
      // and damage number still resolve once, during the pass with sabres.
      if((p.damage??combat.damage)>0)
        salvo=(timeline?.length?timeline:[{at:firstShot}]).map(e=>Number(e.at)+.104);
    }
    // A single resolved hit lands on the sabre pass. The return volley
    // remains aligned with contact, not with the opening carbine flashes.
    const contact=Math.max(lead+(guard?volleyEnd+1.09:0),...plans.map(contactTime));
    for(const q of plans){
      if(guard&&q===p){
        q.delay=0;q.hitAt=(contact+.055)*1000/speed;
      }else q.delay=(contact-contactTime(q))*1000/speed;
    }
    const impact=Math.max(...plans.map(q=>q.delay+q.hitAt))*speed*.001;

    const lethal=destroyed.has(p.id);
    const breakthrough=!!line&&!lethal&&destroyed.has(p.target.id);
    const depart=breakthrough?impact+1.12:guard?impact+.32:Math.max(impact-.054,contact+.26);
    const defenders=cavalry.models.get(p.target.id)?.userData.cues||0;
    // A garrison stands on the apron, not at the centre of its hex.
    // Rider parts use a larger local skeleton. Match torso and head size
    // to the men in this square, including the scale of a garrison.
    const square=line?{x:foot.position.x,y:foot.position.z,
      radius:line.radius*foot.scale.x,pitch:line.scale*foot.scale.x*44,
      scale:line.scale*foot.scale.x/(2.6*g.userData.size)}:null;
    const source=p.origin??{x:g.position.x,y:g.position.z};
    const end=lethal?impact+1.9:depart+(breakthrough?2.29:1.94)+(guard ? .68:0);
    p.charge={source,square,targetId:p.target.id,contact,lead,depart,impact,lethal,guard,firstShot,volleyEnd,salvo,defenders,breakthrough,duration:end*1000/speed};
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
    const ramp=.23,push=.19,brake=.16;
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

  // Work in world units along the axis of the charge. Each rider has an
  // independent lane. Approach, contact, wheel and return meet at zero slip.
  function sortie(d,charge,t,i){
    const {contact,lead,depart,guard,lethal,square,breakthrough}=charge;
    const files=d.slots.length,file=i%files,rank=Math.floor(i/files);
    const [,z]=d.slots[file],side=Math.sign(z)||1;
    const time=t-(contact-lead);
    const start=contact-lead+.16+file*.028;
    const arrive=(guard&&charge.impact!=null?charge.impact:contact)+.06+file*.045;
    const out=leg(t,start,arrive);
    const back=lethal?-1:t-depart-file*.04-rank*.017;
    const wheel=step(back/.44),home=leg(back,.38,breakthrough?1.65:1.26);
    const dress=step((back-(breakthrough?1.6:1.21))/.45);
    const ride=out*(1-home);
    // Close up while levelling carbines. No change of scale or frontage
    // between the first shot, the sword draw and the gallop.
    const form=guard?step(t/Math.max(.01,charge.firstShot*.86)):step((time-.08)/.52);
    const muster=(square||guard)?form*(1-step((back-(breakthrough?1.2:.82))/.78)):0;
    const lane=square?z/15*square.pitch:z*(charge.defenders?1.16:1.04);
    const column=(d.attackColumn||0)*(1-(guard?form:step(time/.48)));
    const [hx,hz]=station(d,file,column);
    const rankGap=square?square.pitch*2.58:0;
    const depth=square?d.distance-square.radius-1.52*square.pitch:
      Math.max(d.distance-29,Math.min(d.distance-24,d.distance*(guard ? .58:.604)));
    const offset=files===3&&z===0?1.36:-Math.abs(z)*.082;
    const front=Math.max(2,depth+offset+(guard&&!square?4:0));
    const end=depart-.035;
    const forward=breakthrough?
      penetrate(t,start,charge.impact,end,station(d,file,d.attackColumn||0)[0]*d.homeScale,
        front,d.distance+.82*square.radius+offset)*(1-home)+hx*d.homeScale*home:
      hx*d.homeScale*(1-ride)+front*ride;
    const spread=square?muster*(1-step((back-(breakthrough?1.1:.71))/.55)):ride;
    const radius=square?square.pitch*.60:8.8;
    // Outriders take the long arc, clearing a lane for the inside pair.
    const outside=Math.abs(z)>13;
    const fan=outside?(square?2.24*square.pitch:18)*envelope(back,-.09,.19,.355,.86):0;
    // Clear the two inside files a second time on the turn back into line.
    const swivel=Math.sin(Math.PI*dress);
    const exit=breakthrough?1.60:1.21;
    const sweep=envelope(back,exit-.30,exit+.14,exit+.30,exit+.45);
    const wheelGap=radius*(1-Math.cos(Math.PI*wheel))*(1-home)+fan;
    const bend=radius*.58*Math.sin(2*Math.PI*wheel);
    const along=forward-rank*rankGap+bend-(outside?12:2.6)*d.homeScale*swivel;
    const twist=(lane-hz*d.homeScale);
    const across=hz*d.homeScale+twist*spread+side*(wheelGap+(outside?12:6)*sweep*d.homeScale);
    const steer=-Math.atan2(twist,Math.max(18,front-hx*d.homeScale));
    const yaw=-side*Math.PI*(wheel+dress)+steer*(Math.sin(Math.PI*out)+Math.sin(Math.PI*home));
    const drive=breakthrough?envelope(t,start,start+.23,end-.16,end):envelope(t,start,start+.17,arrive-.15,arrive);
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
  function create(T,scene,height,discard,berth){
    const models=new Map();
    let moving=false;
    function sync(st,motions,facings,time,combat,deaths,slots,training){
      const present=new Set(),incoming=new Map();
      for(const f of combat?.values()||[])if(f.charge?.salvo?.length)incoming.set(f.charge.targetId,f);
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
        const clock=fire?(at-fire.started)*fire.speed*.001:0;
        const incomingFire=incoming.get(u.id);
        if(!death)d.struck=incomingFire;
        const struck=d.struck;
        const sinceShot=struck?(time-struck.started)*struck.speed*.001-struck.charge.salvo[0]:-1;
        // A carbine reload may continue after the ranks have gone home.
        const columns=charge?.square&&(charge.lethal||clock<charge.depart+(charge.breakthrough?1.72:1.34))?3:1;
        while(g.children.length<count*columns)mount(T,g,g.children.length);
        while(g.children.length>count*columns){
          const horse=g.children.at(-1);
          g.remove(horse);discard(horse);
        }
        const previousColumn=d.column;
        const dt=Math.max(0,Math.min(80,time-(d.last??time)));
        const selected=battlefield.motionSelection?.id===u.id&&!(court?.blend>.02);
        // A fast second click can arrive with both forelegs still up.
        // Settle over the lead-in to a move instead of snapping to rest.
        if(d.presentAt!=null&&(!selected||motion||fire||death))d.releaseAt??=time;
        if(selected&&!motion&&!fire&&!death&&!d.selected&&!d.motion&&d.ready<.9){
          d.presentAt=time;d.releaseAt=undefined;
        }
        d.selected=selected;
        if(time-d.presentAt>1080||time-d.releaseAt>150)d.presentAt=undefined;
        const presenting=d.presentAt!=null;
        if(fire?.aim&&fire.segments?.length){
          const aim=fire.charge?.square??fire.aim;
          if(d.fire!==fire){
            d.fire=fire;d.before=yaw;d.fromReady=d.ready;d.attackColumn=d.column;
            const distance=Math.hypot(aim.x-x,aim.y-z);
            const gap=distance/size;
            d.distance=distance;d.homeScale=size;
            // Allow for the enemy silhouette and the lance projecting beyond the head.
            d.reach=d.slots.map(([offset])=>Math.max(.35,Math.min(1.12,
              (gap*.73-offset-d.size*145)/(d.size*104))));
            battlefield.unitMotions.set(u.id,{action:'ready',playing:false});
            if(d.kind==='guards_cavalry'){
              const key='guards cavalry '+(d.cues-1)+(fire.aim.x<x?' left':' right');
              d.shots=effects.data.timelines[key].map(e=>Number(e.at));
            }
          }
          d.column=d.attackColumn*(1-step(clock/.48));
          const target=-Math.atan2(aim.y-z,aim.x-x);
          yaw=d.before+delta(d.before,target)*step(clock/(fire.charge ? .29:.345));
          if(fire.charge){
            ride=g.children.map((_,i)=>sortie(d,fire.charge,clock,i));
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
            const open=ride.reduce((s,r)=>s+r.ride,0)/ride.length;
            // Match the temporary battalion scale while the riders pass
            // the bayonets. Lane positions stay in world coordinates.
            const close=fire.charge.square;
            const contactScale=close?close.scale:charge.guard?size*.68:Math.min(1,size+.29);
            size+=(contactScale-size)*(close||charge.guard?ride[0].muster:open);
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
          if(court&&!death){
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
        const stepping=court?.walk>0&&!motion&&!fire&&!death;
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
        const street=!death&&!fire&&court?.column?.people.length===count?
          court.column:null;
        const weightOnStreet=street?.weight??0;
        const modelWeight=street&&!motion?court.blend:weightOnStreet;
        const guard=court&&(court.blend>.7||weightOnStreet>.5)&&!motion&&!death&&!fire;
        if(d.guard!==!!guard){
          const faction=guard&&st.factions.find(f=>f.id===u.owner);
          if(!d.commander)mountedGuard(T,g.children[0],guard&&'officer',faction,d.variant);
          mountedGuard(T,g.children[1],guard&&'flag',faction,d.variant);
          d.guard=!!guard;d.wasActive=true;
        }
        const floor=court?(x,z)=>court.y*court.blend+height(x,z)*(1-court.blend):height;
        const y=floor(x,z);
        const cover=motion||death||fire?0:position.cover||0;
        const drill=motion||fire||death||struck||cover||stepping?null:training?.pose(u.id);
        if(presenting||struck||drill!=null)moving=true;
        if(d.placed&&drill==null&&!stepping&&!dressing&&!motion&&!fire&&!death&&!presenting&&!struck&&!cover&&!d.wasActive&&
           d.streetWeight===weightOnStreet&&d.ready===ready&&
           g.position.x===x&&g.position.y===y&&g.position.z===z&&yaw===g.rotation.y&&size===g.scale.x)continue;
        d.streetWeight=weightOnStreet;
        d.wasActive=!!(motion||fire||death||struck||presenting||dressing||stepping||cover||drill!=null);d.placed=true;d.ready=ready;
        g.position.set(x,y,z);g.rotation.y=yaw;g.scale.setScalar(size);
        const cos=Math.cos(yaw),sin=Math.sin(yaw);
        for(const [i,horse] of g.children.entries()){
          const file=i%count,hd=horse.userData,r=ride?.[i];
          const [sx,sz]=station(d,file,d.column);
          // One outside file goes down. A replacement joins from the rear
          // only as the attackers withdraw. Never put the fallen rider back
          // in the saddle during a fatal pass.
          const shot=i===count-1&&sinceShot>=0;
          const relief=shot&&!death?step(((time-struck.started)*struck.speed*.001-struck.charge.depart-.18)/.71):0;
          const down=shot&&!relief;
          const loss=down?casualty({kind:'shot',dx:-Math.cos(yaw),dz:Math.sin(yaw),seed:.37},
            sat(sinceShot/.76),yaw,i,d.slots):death?casualty(death,fall,yaw+(r?.yaw||0),i,d.slots):null;
          // The outer horse folds into the space left by its knees. The
          // usual rout scatter would cast the rider into the next hex.
          if(down)loss.lane=-.88*loss.side;
          if(i>=count||loss||d.fall||shot||hd.cover<1){
            const opacity=down?1-step((sinceShot-1.22)/.48):loss?1-step((loss.t-.82)/.18):shot?relief:1;
            support(horse,(i>=count?r?.opacity??0:1)*opacity);
            if(!horse.visible)continue;
          }
          // Reserve riders follow with weapons ready; only the leading
          // rank shoots on the existing carbine sound cues.
          const pose=i>=count&&!charge?.guard?{ready:1,rear:0,reload:0,strike:0}:
            fire?.aim&&fire.segments?.length?combatPose(d,fire,at,i):
            drill!=null?drillPose(d,i,drill,ready):
            {ready:step(ready),strike:0,rear:0,reload:0,...(presenting?salutePose(d,i,time):{})};
          if(presenting&&pose.runningAttack&&!pose.sabre){
            const gesture=salutePose(d,i,time);
            pose.rear=gesture.rear;pose.salute=gesture.salute;
          }
          if(cover){
            pose.duck=step((cover-.05*(i%3))/(1-.05*(i%3)));
            pose.brace=.56*pose.duck;
          }
          let dx=r?.along??sx,dz=r?.across??sz,heading=r?.yaw??0;
          let pace=r?.speed??speed,length=d.size;
          if(relief>0&&relief<1){dx-=13*(1-relief);pace=Math.sin(Math.PI*relief)*.51;}
          const mark=street?.people[i];
          if(mark){
            // The officer, standard and trailing files can be on different
            // streets. Undo the formation transform for each individual mount.
            const a=mark.x-x,b=mark.z-z,w=weightOnStreet;
            dx+=((a*cos-b*sin)/size-dx)*w;
            dz+=((a*sin+b*cos)/size-dz)*w;
            heading+=delta(heading+yaw,mark.yaw)*w;
            pace+=(mark.walk-pace)*w;
            if(mark.scale)length+=(.0224*mark.scale/size-length)*modelWeight;
          }
          const along=dx+(pose.attack?.surge??0)*d.size;
          const hx=x+size*(cos*along+sin*dz),hz=z+size*(cos*dz-sin*along);
          const ground=floor(hx,hz);
          let lift=Math.max(-4,Math.min(4,(ground-y)/size));
          if(mark)lift+=((mark.y-y)/size-lift)*weightOnStreet;
          horse.position.set(dx,lift,dz);
          horse.rotation.set(r?.bank??bank,heading,0,'YXZ');
          horse.scale.set(length,length*(1+(.0253/.0224-1)*modelWeight),length);
          const path=mark&&weightOnStreet===1&&hd.streetTravel!=null?
            Math.abs(mark.travel-hd.streetTravel):
            hd.x!=null&&(r&&hd.riding===fire||relief>0||dressing||motion||stepping||mark)?
            Math.hypot(hx-hd.x,hz-hd.z):0;
          hd.streetTravel=mark?.travel;
          hd.riding=r?fire:null;hd.x=hx;hd.z=hz;
          hd.phase+=tau*path/(size*length*GloryHorse.stride);
          if(guard)hd.flutter?.(at*.001,pace);
          if(loss){
            const cx=Math.cos(yaw+horse.rotation.y),cz=Math.sin(yaw+horse.rotation.y);
            const unit=size*d.size;
            loss.floor=(u,v)=>Math.max(-18,Math.min(18,
              (floor(hx+unit*(u*cx+v*cz),hz+unit*(v*cx-u*cz))-ground)/unit));
          }
          GloryHorse.pose(horse,{...pose,phase:hd.phase,speed:pace,fall:0,loss,time:at*.001});
        }
        d.fall=fall;g.visible=fall<1;
        moving=moving||!!death;dirty=true;
      }
      for(const [id,g] of models)if(!present.has(id)){
        discard(g);models.delete(id);dirty=true;
      }
      return dirty;
    }
    return {models,sync,get moving(){return moving;}};
  }
  return {create,combatPose,plan,sortie,salutePose};
})();
