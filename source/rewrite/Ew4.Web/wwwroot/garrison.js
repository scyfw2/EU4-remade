'use strict';
// Presentation only. A unit's cell, reach, selection and combat result stay
// with the game client. A single clock governs the model, site and markers.
window.GloryGarrison=(()=>{
  const clamp=t=>Math.max(0,Math.min(1,t));
  const ease=t=>(t=clamp(t),t*t*(3-2*t));
  const soldier=.372,rider=soldier/2.6;
  const B=Ew4Battlefield,route=GloryGarrisonRoutes;
  function create(plots,positions,upgrades,height,woods,modelFor,terrain,districts,view,streetSkirmish){
    const shelter=new Map(),held=new Set();
    const ranks=new Map(),engaged=new Set(),reduce=matchMedia('(prefers-reduced-motion: reduce)');
    const surroundings={plots,terrain,districts,woods,streetSkirmish};
    // A skipped AI turn resets poses, not streets. Remember only the last
    // base file per plot. Replacing the plot invalidates its timetable.
    // Inspections, casualties and reactions still belong to the unit.
    const streetColumns=new WeakMap();
    let moving=false;
    function eligible(s,i){
      const c=s.cells[i];
      return c&&!c.installationKind&&(plots.get(i)?.yard||positions.get(i)?.berth);
    }
    // 0 is the courtyard, 1 the muster point outside the gate, 2 the firing
    // line. A selected garrison still has to advance when combat begins.
    function entry(u,cell){
      const r=ranks.get(u.id);
      if(r?.cell===cell)return r;
      if(r?.light)paint(r.light,0);
      const next={cell,t:0,target:0,show:0,until:0,muster:920,advance:510};
      ranks.set(u.id,next);return next;
    }
    function prepare(r,u,st){
      const plot=plots.get(r.cell);
      if(!plot?.yard)return;
      const key=GloryArmor.isCar(u)?'armor':u.category==='cavalry'?'horse':
        u.category==='artillery'?'gun':'foot';
      const post=plot.yard[key];
      if(!post)return;
      const profile=visualProfile(u,st),ready=profile?.motions?.ready;
      // A central sentry post can become part of a new barricade after
      // an ownership change. Keep the main file behind the pickets.
      const block=key==='foot'&&streetSkirmish?.sites?.find(s=>s.a===r.cell||s.b===r.cell);
      if(r.post===post&&r.ready===ready&&(r.block===block||r.t))return;
      r.block=block;
      r.post=post;r.ready=ready;r.sortie=null;r.column=null;r.people=null;r.turnFrom=null;r.rest=null;
      r.branch=key;r.inspection=null;
      const count=key==='gun'?1:key==='horse'?(ready?.startsWith('2')?4:3):
        key==='foot'&&profile?.library!=='army_armoredcar'?Number(profile?.grade)+3:0;
      if(count&&ready){
        let memo=streetColumns.get(plot);
        if(!memo||memo.branch!==key||memo.count!==count||memo.post!==post||memo.block!==block){
          const p=B.point(r.cell,st.width);
          const sites=block&&streetSkirmish.sites.filter(s=>s.a===r.cell||s.b===r.cell);
          const side=sites&&route.homeSide(st,r.cell,sites);
          const column=WatchColumn.forPlot(plot,key,count,height,(x,z)=>
            route.inHex(x-p.x,z-p.y,1.6)&&(plot.river?.thames||!terrain?.wet(x,z)&&height(x,z)>=2.8)&&
            (!side||side(x,z,2.4))&&
            (!sites||sites.every(s=>Math.hypot(x-s.x,z-s.z)>5.85*s.scale+2)));
          memo={branch:key,count,post,column,block};
          streetColumns.set(plot,memo);
        }
        const c=memo.column;
        if(c&&height(c.gate.x,c.gate.z)>=2.8){
          r.column=c;r.route={origin:plot.origin,a:c.a,radius:c.radius,gate:c.gate};
          r.muster=Math.min(4700,Math.max(2600,c.duration*620));
          return;
        }
      }
      // Shorelines, enclosed yards and vehicles retain the land-safe exit.
      r.route=route.exit(plot,post,height);
      r.muster=Math.min(2060,1280+18*r.route.lane.length);
    }
    // A preview is reversible and belongs to the selection, never the
    // unit's orders. Recheck occupants on the next fresh selection.
    function inspect(r,st,mouth){
      if(r.inspection)return r.inspection.open;
      const {column,route:prior,muster,branch,cell}=r,plot=plots.get(cell);
      const base=r.inspection={column,route:prior,muster,open:false};
      const survey=route.grounds(st,cell,branch,prior.a,surroundings,mouth);
      if(!survey)return false;
      if(column){
        const c=WatchColumn.muster(plot,branch,height,column,survey);
        if(!c)return false;
        r.column=c;r.route={origin:plot.origin,a:c.a,radius:c.radius,gate:c.gate,cell:c.cell};
        r.muster=Math.min(4700,Math.max(2600,c.duration*620));
      }else{
        const lane=route.exit(plot,r.post,height,survey);
        if(!lane)return false;
        r.route=lane;r.muster=Math.min(3200,1280+18*lane.lane.length);
      }
      r.sortie=null;
      base.open=true;
      return true;
    }
    function change(r,target,time,speed=1){
      if(r.target===target)return;
      // A selected unit left from a preview pose. On withdrawal go
      // straight to its permanent posts, skipping the preview entirely.
      const direct=r.sortie?.direct;
      if(!target&&r.t===2&&direct?.home){
        direct.column=direct.home;direct.start=direct.show=0;
        r.advance=r.sortie.advance=direct.duration+deployLine-r.muster;
      }
      r.target=target;r.start=time;r.from=r.t;r.reverse=target<r.t;
      // On a quick second click keep the current heading at the point
      // of reversal, then turn into the return file over its first steps.
      r.pivot=0;r.turnFrom=null;
      if(r.column&&r.people&&r.t>0&&r.t<.69&&target!==r.t){
        r.turnFrom=r.people;
        r.turnSpan=Math.min(.083,Math.abs(target-r.from));
      }
      if(r.route&&(!r.column||r.t>1&&r.sortie)&&r.heading!=null&&r.t!==target){
        const first=route.sample(r.route,r.sortie,r.from,r.reverse,r.post.angle-Math.PI/2);
        const delta=r.heading-first.yaw;
        r.pivot=Math.atan2(Math.sin(delta),Math.cos(delta));
        r.pivotSpan=Math.min(.13,Math.abs(target-r.from));
      }
      r.first=Math.abs(Math.min(target,1)-Math.min(r.from,1))*r.muster;
      r.last=Math.abs(Math.max(target,1)-Math.max(r.from,1))*r.advance;
      r.duration=reduce.matches?0:(r.first+r.last)/Math.max(1,speed);
    }
    // Match only the two principals. A bystander hit by splash damage stays
    // at its own post. The shared scale is in map space, independent of zoom.
    const duels=new Map();
    // A shared muster size on land, irrespective of the unit that
    // initiated the attack. Hull classes retain their own waterline.
    const battleSize=GloryWoodland.size('foot',1);
    const urban=GloryStreetFight.create(surroundings,modelFor,height,battleSize*.8,view);
    // After the last defender reaches the firing line, clear the tools
    // before either formation grows or steps into the bearers' space.
    const clearTools=220,deployLine=540;
    // A field attacker waits at street scale while the opposing file
    // is inside the town. Its extra details use this same presentation
    // clock. No unit list, timer or tactical order is attached to the cue.
    function approach(id){
      const d=duels.get(id);
      if(!d?.cue||d.release!=null||d.cue.fade===1)return;
      return d.cue;
    }
    function* preparing(){
      for(const id of duels.keys())if(approach(id))yield id;
    }
    function paired(combat){
      const d=duels.get(combat.attacker);
      return !!d?.paired&&d.release==null&&d.actors[0]===combat.attacker&&
        d.actors[1]===combat.defender&&duels.get(combat.defender)?.actors===d.actors;
    }
    function match(st,pair,now,speed,fieldScale,spacing,gate,paired){
      if(pair.some(u=>!u||u.layer==='air'))return 0;
      const shared=fieldScale??battleSize;
      const actors=pair.map(u=>u.id);
      const duration=reduce.matches?0:320/speed;
      let wait=0;
      for(const u of pair){
        if(u.category==='fort'||u.constructionTurns||shelter.get(u.id)?.pinned)continue;
        const size=st.cells[u.cell].sea?GloryWoodland.size('sea',1):shared;
        const id=u.id,mesh=modelFor(id);
        const already=mesh&&Math.abs(mesh.scale.x-size)<.001;
        const last=duels.get(id);
        const body=mesh?.userData.unit?.scale?.x;
        const adjust=!already||body!=null&&Math.abs(body-soldier)>.0001||
          u.category==='cavalry'&&mesh?.userData.size!=null&&Math.abs(mesh.userData.size-rider)>.0001;
        const step=u===pair[0]?spacing:null;
        const cue=gate&&u===pair[0]?gate:null;
        const durationMs=cue?Math.min(540/speed,cue.duration*.20):
          step&&!reduce.matches?780/speed:adjust?duration:0;
        let lane;
        if(woods?.has(u.cell)){
          const p=B.point(u.cell,st.width),q=B.point((u===pair[0]?pair[1]:pair[0]).cell,st.width);
          const r=Math.max(1,Math.hypot(q.x-p.x,q.y-p.y));
          lane={x:(q.x-p.x)/r,z:(q.y-p.y)/r,weight:0};
        }
        duels.set(id,{cell:u.cell,actors,lane,step,size,now,speed,gate,cue,paired,duration:durationMs,fresh:true,
          from:last?.amount||0,amount:durationMs?last?.amount||0:1,
          previous:last?.amount ? mesh?.scale.x : null,release:null});
        wait=Math.max(wait,durationMs);
      }
      return wait;
    }
    function align(time,combat,motions,deaths,stop,st,selected,training){
      let dirty=false;
      for(const [id,d] of duels){
        if(stop||motions.has(id)||!st.units.some(u=>u.id===id&&u.cell===d.cell)){
          duels.delete(id);dirty=true;continue;
        }
        d.fresh=false;
        if(deaths?.has(id))continue;
        if(d.gate&&d.returnAt==null){
          const guard=d.actors[1],r=ranks.get(guard);
          if(!r||r.cell!==d.gate.targetCell||duels.get(guard)?.gate!==d.gate||
             motions.has(guard)||deaths?.has(guard)||selected===guard||training?.has(guard)){
            d.gate=d.cue=null;
          }else if(d.cue){
            const cue=d.cue,elapsed=time-d.now;
            const outside=(elapsed-cue.duration)*d.speed;
            cue.progress=clamp(elapsed/cue.duration);
            cue.fade=ease(outside/clearTools);
            cue.deploy=ease((outside-clearTools)/deployLine);
            cue.factor=ease((cue.progress-.2)/.115)*(1-cue.fade);
            moving||=cue.deploy<1;
          }
        }
        if(d.release==null){
          d.progress=d.duration&&!(combat?.get(id)?.started>=d.now)?ease((time-d.now)/d.duration):1;
          d.amount=d.from+(1-d.from)*d.progress;
        }else if(!d.actors.some(actor=>combat?.has(actor))){
          // A still-visible column retraces its path before the outside
          // formation regains its normal map size. Movement, death and a
          // new order on either participant break this link immediately.
          d.withdraw??=Math.max(time,d.release);
          if(!d.gate||!ranks.get(d.actors[1])?.t||d.returnAt!=null||reduce.matches){
            d.returnAt??=Math.max(time,d.release);
            d.amount=reduce.matches?0:1-ease((time-d.returnAt)*d.speed/(d.cue?540:d.step?780:350));
            if(!d.amount)duels.delete(id);
          }
        }
        if(d.step&&d.cue&&d.withdraw!=null)d.retreat=ease((time-d.withdraw)*d.speed/780);
        if(d.lane)d.lane.weight=d.amount;
        moving||=d.progress<1||d.release!=null;
        dirty=true;
      }
      return dirty;
    }
    function alignPose(id,pose){
      const d=duels.get(id);
      if(!d)return;
      // Keep the street motion in its small dress until it reaches the
      // gate. Soldiers taking cover remain at their original positions.
      const k=d.amount*(1-compact(id));
      const target=d.cue?d.cue.waitSize+(d.size-d.cue.waitSize)*d.cue.show:d.size;
      if(d.previous!=null&&d.progress<1&&!compact(id)){
        pose.scale=d.previous+(target-d.previous)*d.progress;
      }else pose.scale+=(target-pose.scale)*k;
      if(d.step||d.cue){
        // First face the sortie and dress the ranks. Keep the rear of the
        // cell free for the sappers until both tools have left the scene.
        const t=d.cue?.progress??1;
        const move=k*(1-(d.retreat||0))*(d.cue?.deploy??1);
        if(d.step){pose.x+=d.step.x*move;pose.z+=d.step.z*move;}
        pose.front={yaw:d.step?.yaw??d.cue.yaw,from:d.cue?.from,weight:d.cue?k:move,
          walk:d.step?4*move*(1-move):0,
          dress:d.cue?ease((t-.15)/.16)*(1-d.cue.fade):0};
      }
      pose.aligned=k;
    }
    // The normal inspection has a stop inside the hex. In an infantry
    // duel the first and only stop is in the common clearing. If a player
    // has already selected a unit, join the march at its current poses.
    function outflank(st,pair,lines,size){
      const files=pair.map(u=>{
        const r=entry(u,u.cell);
        prepare(r,u,st);
        return r;
      });
      if(files.every((r,i)=>r.t&&r.sortie?.direct?.enemy===pair[1-i].cell))
        return files.map(r=>r.sortie);
      if(files.some(r=>!r.column||r.t>1||r.t&&r.sortie))return;
      const cells=new Set(pair.map(u=>u.cell));
      for(let n=0;n<2;n++)for(const cell of [...cells])for(let d=0;d<6;d++){
        const i=B.neighbor(cell,d,st.width,st.height);
        if(i>=0)cells.add(i);
      }
      const plan=(r,i)=>{
        const line=lines[i],plot=plots.get(r.cell);
        const survey=route.grounds(st,r.cell,r.branch,r.route.a,surroundings,null,{...line,pair,cells});
        const start=r.t&&r.people?{plan:r.column.plan,sample:i=>r.people[i]}:r.column;
        const column=WatchColumn.march(plot,height,start,survey,line);
        const home=r.t?WatchColumn.march(plot,height,r.column,survey,line):null;
        return {column,home};
      };
      let columns=files.map(plan);
      const blocked=(c,i)=>!c.column||files[i].t&&!c.home;
      if(columns.some(blocked)){
        // Do not join a disconnected path with a straight jump across
        // water or buildings. Find a clearing both home streets reach.
        const reachable=files.map((r,i)=>{
          const survey=route.grounds(st,r.cell,r.branch,r.route.a,surroundings,null,{...lines[i],pair,cells,reach:96});
          return WatchColumn.reachable(plots.get(r.cell),r.column,survey);
        });
        lines=route.pairedLines(st,pair,size,surroundings,null,reachable);
        if(!lines)return;
        columns=files.map(plan);
        if(columns.some(blocked))return;
      }
      // Keep the two files on a shared clock through the last footfall.
      const duration=Math.max(...columns.map(c=>c.column.duration*1000),...files.map(r=>r.muster));
      return files.map((r,i)=>{
        const {end,face}=lines[i];
        const direct={...columns[i],start:r.t,show:r.show,duration,enemy:pair[1-i].cell};
        return {direct,at:()=>end,face,file:true,advance:duration+deployLine-(1-r.t)*r.muster};
      });
    }
    function elapsed(r){
      return (Math.min(r.t,1)-r.sortie.direct.start)*r.muster+Math.max(0,r.t-1)*r.advance;
    }
    function begin(st,combat,now,speed,profile,directBurst=false){
      const [attacker,defender,splash]=[combat.attacker,combat.defender,combat.splashTarget].map(id=>st.units.find(u=>u.id===id));
      urban.clear();
      if(directBurst){
        // Keep the turret free, even on a car stopped halfway out of town.
        // Neither principal needs a muster, formation change or cover cue.
        for(const u of [attacker,defender])if(u){
          shelter.delete(u.id);held.add(u.id);
        }
        return 0;
      }
      const bombardment=attacker&&defender&&(attacker.category==='artillery'||
        ['shell','fire'].includes(GloryLoss.cause(defender,attacker,profile,st.cells[defender.cell])));
      const siege=attacker?.profile?.split('.').at(-2)==='siege_artillery';
      // A gate fight uses one common world scale, even when the other
      // principal approaches from the open field. Bombarded troops who
      // cannot leave their cover keep the small street poses instead.
      const pair=[attacker,defender];
      const street=pair.every(u=>u&&u.category!=='fort'&&u.layer!=='air'&&!st.cells[u.cell].sea)&&
        pair.some(u=>plots.get(u.cell)?.yard&&!st.cells[u.cell].installationKind);
      // An empty-city entry uses urban's own street scale. A bombardment
      // without a sortie retains the original battery and cover poses.
      const sortie=street&&plots.get(defender.cell)?.yard&&!st.cells[defender.cell].installationKind&&
        !(bombardment&&(!combat.counterattack||siege))&&!defender.constructionTurns&&
        !GloryArmor.isCar(attacker)&&!GloryArmor.isCar(defender);
      let wait=0,fieldScale=street?battleSize*(sortie ? .6 : .8):undefined,spacing;
      const mounted=terrain&&!['trench','fence','bunker'].includes(st.cells[defender?.cell]?.installationKind)
        &&attacker?.category==='cavalry'&&!GloryArmor.isCar(attacker)&&defender?.category==='infantry'&&
        !st.cells[attacker.cell].sea&&!st.cells[defender.cell].sea&&visualProfile(defender,st)?.library!=='army_armoredcar';
      const square=mounted&&GloryInfantry.frontage(3+Number(visualProfile(defender,st)?.grade||0));
      const adjoining=pair.every(u=>u&&u.category!=='fort'&&u.layer!=='air'&&!u.constructionTurns)&&
        districts?.site(attacker.cell)?.near.some(p=>p.i===defender.cell);
      const neighbors=adjoining&&pair.every(u=>plots.get(u.cell)?.yard&&!st.cells[u.cell].installationKind);
      const lines=terrain&&neighbors&&sortie&&route.pairedLines(st,pair,fieldScale,surroundings,square);
      const direct=lines&&pair.every(u=>u.category==='infantry');
      if(direct)streetSkirmish?.begin(st,attacker,defender,combat,now,speed);
      const files=direct&&outflank(st,pair,lines,fieldScale);
      // Resolve the mounted unit first. Its actual sortie can start at a
      // neighbouring gate instead of the centre of the attacking hex.
      for(const u of new Set([attacker,defender,splash])){
        if(!u||u.constructionTurns||u.layer==='air'||u.category==='fort')continue;
        const prior=shelter.get(u.id);
        shelter.delete(u.id);
        // The resolved counterattack, including a zero-damage reply, owns the
        // decision. A secondary victim never inherits the primary's reply.
        const cell=st.cells[u.cell];
        const yard=plots.get(u.cell)?.yard;
        const pinned=!!yard&&!cell.sea&&!cell.installationKind;
        if(bombardment&&u!==attacker&&(u!==defender||!combat.counterattack||siege&&pinned)&&
            !cell.sea&&!cell.installationKind&&(cell.buildingKind||woods?.has(u.cell))){
          // The shot is aimed at the masonry. Keep the original street
          // transforms even during a reply, including an interrupted return.
          if(pinned){
            duels.delete(u.id);
            prepare(entry(u,u.cell),u,st);
          }
          shelter.set(u.id,{cell:u.cell,pinned,siege,weight:prior?.weight||0});
          continue;
        }
        let front,rank;
        if(mounted&&u===defender){
          const at=ranks.get(attacker.id)?.sortie?.at(1)??modelFor(attacker.id)?.position;
          front=at?{x:at.x,y:at.z}:B.point(attacker.cell,st.width);
          rank=square;
          fieldScale??=battleSize;
          if(!street&&!plots.get(u.cell)?.yard){
            const p=modelFor(u.id)?.position;
            const centre=p?{x:p.x,y:p.z}:B.point(u.cell,st.width);
            fieldScale=route.sweepScale(centre,front,rank,fieldScale,terrain);
          }
        }
        if(!eligible(st,u.cell))continue;
        engaged.add(u.id);
        const r=entry(u,u.cell),enemy=u===attacker?defender:attacker;
        prepare(r,u,st);
        const file=files&&files[pair.indexOf(u)];
        if(file){
          r.sortie=file;r.advance=file.advance;
        }else if(r.route&&enemy){
          const target=B.point(enemy.cell,st.width);
          const post=u===defender&&(ranks.get(enemy.id)?.sortie?.at(1)??modelFor(enemy.id)?.position);
          const facing=front??(post?{x:post.x,y:post.z}:target);
          const line=lines&&lines[pair.indexOf(u)];
          const mouth=line?.mouth||(terrain&&street&&pinned&&pair.includes(u)&&route.approach(plots.get(u.cell),facing,terrain));
          // An unselected defender leaves by the threatened street instead
          // of the inspection route. Preserve a column already in motion.
          if(mouth&&!r.t&&!r.inspection)inspect(r,st,mouth);
          const field=line?line.leave(r.route.gate):terrain&&street&&pair.includes(u)&&
            route.battleLine(st,u,enemy,r.route.gate,facing,rank,fieldScale,surroundings,r.branch,mouth,sortie&&u===defender);
          if(u===defender)spacing=field?.spacing;
          if(field?.mouth&&(!r.t||r.sortie?.file&&r.sortie.mounts)){
            field.file=true;
            // The street column ends before this file clears the gate.
            // Carry each mount's last street dimensions onto the approach.
            if(r.branch==='horse'&&r.column)field.mounts={
              size:fieldScale,scales:r.column.plan.map(({i})=>r.column.sample(i,1).scale)
            };
          }
          r.sortie=field||route.advance(r.route,target,height,!!plots.get(enemy.cell)?.yard);
          r.advance=field?Math.min(2350,390+17*r.sortie.length):Math.min(1090,340+12*r.sortie.length);
          if(field?.mouth)r.advance=Math.max(860,r.advance);
        }
        change(r,r.sortie?2:1,now,speed);
        wait=Math.max(wait,(r.start||now)+(r.duration||0)-now);
      }
      const file=sortie&&ranks.get(defender.id);
      let gate;
      // An already deployed or returning enlarged unit must not shrink
      // and summon a second crew when a follow-up order arrives.
      const remaining=file?.route&&file.start+file.duration-now;
      if(remaining>0&&!reduce.matches&&!eligible(st,attacker.cell)&&file.show===0&&
         file.target>0&&!st.cells[attacker.cell].installationKind){
        const branch=attacker.category==='artillery'?'gun':attacker.category==='cavalry'?'horse':'foot';
        // Mounted bodies already apply their own rider / soldier ratio.
        // A battery's native dimensions are baked into the cannon mesh.
        const native=branch==='gun'?modelFor(attacker.id)?.userData.scale:undefined;
        const from=B.point(attacker.cell,st.width),to=B.point(defender.cell,st.width);
        const yaw=spacing?.yaw??-Math.atan2(to.y-from.y,to.x-from.x);
        gate={branch,yaw,from:modelFor(attacker.id)?.rotation.y,targetCell:defender.cell,progress:0,factor:0,show:file.show,
          duration:remaining,fade:0,deploy:0,waitSize:.065/(native||soldier)};
        wait=Math.max(wait,remaining+(clearTools+deployLine)/speed);
      }
      wait=Math.max(wait,match(st,pair,now,speed,fieldScale,spacing,gate,!!lines));
      // The link remains contested even during independent sorties, when
      // artillery pins the garrison, or at a quay where the ship stays afloat.
      const quay=adjoining&&pair.some(u=>st.cells[u.cell].buildingKind==='port')&&pair.some(u=>plots.get(u.cell)?.yard);
      if(!direct&&(neighbors||quay))streetSkirmish?.begin(st,attacker,defender,combat,now,speed);
      return wait;
    }
    // Start as the guns come to bear. Keep heads down through the actual
    // impact callback, even if a slow frame delays the damage presentation.
    // Independent combats can leave other defenders waiting for a different
    // volley or a longer sortie. A missing filter is a full-scene flush.
    function involved(combat,id){
      return !combat||id===combat.attacker||id===combat.defender||id===combat.splashTarget;
    }
    function brace(started,speed,firstShot,impactAt,combat){
      for(const [id,h] of shelter){
        if(h.start!=null||!involved(combat,id))continue;
        h.start=started+Math.max(0,Math.min(firstShot-160/speed,impactAt-570/speed));
        h.speed=speed;
        h.from=h.weight;
      }
    }
    function cover(id){return shelter.get(id)?.weight||0;}
    function finish(combat){
      streetSkirmish?.finish(combat);
      const now=performance.now();
      for(const id of held)if(involved(combat,id))held.delete(id);
      for(const [id,d] of duels)if(involved(combat,id))d.release??=now+140/d.speed;
      for(const [id,h] of shelter){
        if(!involved(combat,id))continue;
        if(h.start==null)shelter.delete(id);
        else if(h.release==null)h.release=now+(h.pinned&&h.siege?700:305)/h.speed;
      }
      for(const id of engaged){
        if(!involved(combat,id))continue;
        const r=ranks.get(id);
        if(r)r.until=now+195;
        engaged.delete(id);
      }
    }
    function clear(){
      streetSkirmish?.clear();
      for(const r of ranks.values())if(r.light)paint(r.light,0);
      urban.clear();duels.clear();ranks.clear();engaged.clear();held.clear();shelter.clear();moving=false;
    }
    // Lift the fabric and brass above the shaded pavement. Only modify
    // the per-actor vertex-colour multiplier. Flag textures, buildings
    // and all field colours retain their original values.
    function paint(light,amount){
      for(const {color,base} of light.parts)color.copy(base).multiplyScalar(1+.65*amount);
      light.amount=amount;
    }
    function illuminate(motions,corps){
      let dirty=false;
      for(const [id,r] of ranks){
        if(!r.post)continue;
        const packed=corps?.models.get(id)?.root;
        const actor=packed?.visible?packed:modelFor(id);
        const amount=motions.has(id)?0:1-r.show;
        if(actor!==r.light?.actor){
          if(r.light)paint(r.light,0);
          r.light=null;
          if(!actor||!amount)continue;
          const parts=[];
          actor.traverse(m=>{
            const mat=m.material;
            if(mat?.isMeshPhongMaterial&&mat.vertexColors)
              parts.push({color:mat.color,base:mat.color.clone()});
          });
          r.light={actor,parts};
        }
        if(r.light&&amount!==r.light.amount){paint(r.light,amount);dirty=true;}
      }
      return dirty;
    }
    function update(r,time,instant){
      const p=r.duration&&!instant?clamp((time-r.start)/r.duration):1;
      if(p===1)return r.target;
      const elapsed=p*(r.first+r.last);
      if(r.reverse){
        if(elapsed<r.last)return r.from-elapsed/r.advance;
        return Math.min(r.from,1)-(elapsed-r.last)/r.muster;
      }
      if(elapsed<r.first)return r.from+elapsed/r.muster;
      return Math.max(r.from,1)+(elapsed-r.first)/r.advance;
    }
    function sync(st,time,motions,combat,deaths,selected,tour,skip,training,rect){
      moving=false;
      let dirty=align(time,combat,motions,deaths,tour||skip,st,selected,training);
      if(urban.sync(st,time,motions,tour||skip||reduce.matches))dirty=true;
      moving||=!!urban.current;
      const seen=new Set();
      for(const [id,h] of shelter){
        const done=h.release!=null&&(selected===id||(time-h.release)*h.speed>=485);
        // Keep a crew inside while the same counter-shot is reloading.
        const ended=done&&!(h.pinned&&combat?.has(id));
        if(ended||skip||tour||reduce.matches||motions.has(id)||deaths?.has(id)&&!h.pinned||
            !st.units.some(u=>u.id===id&&u.cell===h.cell)){
          shelter.delete(id);dirty=true;continue;
        }
        if(h.start==null)continue;
        const low=h.from+(1-h.from)*ease((time-h.start)*h.speed/365);
        const weight=low*(h.release==null?1:1-ease((time-h.release)*h.speed/485));
        dirty||=h.weight!==weight;h.weight=weight;moving||=!done;
      }
      for(const u of st.units){
        if(u.constructionTurns||u.category==='fort'||u.layer==='air')continue;
        const path=motions.get(u.id)?.path;
        const at=path?.[0]??u.cell;
        if(!eligible(st,at)&&!eligible(st,u.cell))continue;
        seen.add(u.id);
        const r=entry(u,at);
        if(urban.team(u.id))continue;
        const fight=engaged.has(u.id)||combat?.has(u.id)||time<r.until||
          duels.get(u.id)?.actors.some(id=>combat?.has(id));
        // Hold the last position if another salvo catches a returning file.
        // Death already has its own fall animation and must not open the gate.
        if(!skip&&!tour&&!path&&(held.has(u.id)||combat?.get(u.id)?.directBurst||shelter.has(u.id)||deaths?.has(u.id))){
          r.until=0;r.target=r.t;r.duration=0;continue;
        }
        let target=0;
        if(!tour&&!skip){
          if(fight)target=r.sortie?2:1;
          else if((selected===u.id||training?.has(u.id))&&!upgrades.has(at))target=1;
        }
        // Do not pathfind every idle garrison on the first frame after
        // turn summary. The rotated camera bounds already include a margin.
        // Active, returning and inspected troops always need full routes.
        if(rect&&!path&&!target&&!r.route&&!r.t&&!fight&&!r.inspection&&
           !training?.has(u.id)&&!upgrades.has(at)&&!deaths?.has(u.id)){
          const p=plots.get(at)?.origin;
          if(p&&(p.x<rect.left-70||p.x>rect.left+rect.width+70||
              p.z<rect.top-70||p.z>rect.top+rect.height+70))continue;
        }
        if(!path||target>0)prepare(r,u,st);
        if(!fight&&r.sortie?.direct){
          if(!r.t)r.sortie=null;
          else if(target===1)target=0;
        }
        if(!r.t&&!fight&&!path&&r.route&&terrain){
          if(target===1&&(selected===u.id||training?.has(u.id))){
            if(!inspect(r,st))target=0;
            else r.inspection.selected=selected===u.id;
          }else if(r.inspection){
            const {column,route,muster}=r.inspection;
            Object.assign(r,{column,route,muster,inspection:null,sortie:null});
          }
        }
        if(target===1&&!fight&&r.sortie?.file){
          // Selection can return before the march home. Rejoin the normal
          // inspection size at the gate instead of leaving a tiny file.
          if(r.t>=1.94)r.sortie.file=false;
          else if(r.t<=1){
            r.sortie=null;
            if(r.inspection)r.inspection.selected=selected===u.id;
          }
        }
        if(path&&!fight&&!tour&&!skip&&!reduce.matches){
          // A real march can interrupt the parade at any point. Its
          // departure weight now takes over the last visible pose.
          r.target=r.t;r.duration=0;
        }else change(r,target,time);
        const old=r.t;
        r.t=update(r,time,tour||skip||reduce.matches);
        // Keep the small column in the street until it clears the last
        // houses, then dress into the combat line. Retrace on withdrawal.
        const duel=duels.get(u.id),gate=duel?.gate;
        const arriving=gate&&duel.release==null&&gate===duels.get(duel.actors[0])?.cue;
        const direct=r.sortie?.direct;
        if(direct){
          const ms=elapsed(r);
          r.show=ms<0?route.scaleAt(r.t):ms<direct.duration?
            direct.show*(1-ease(ms/400)):ease((ms-direct.duration)/deployLine);
        }else r.show=arriving?gate.deploy:r.sortie?.file?ease((r.t-1.32)/.62):r.route?route.scaleAt(r.t):ease(r.t);
        dirty||=old!==r.t;
        moving||=r.t!==r.target||r.until>time;
      }
      for(const [id,r] of ranks)if(!seen.has(id)){
        if(r.light)paint(r.light,0);
        ranks.delete(id);
      }
      for(const d of duels.values())if(d.cue)d.cue.show=show(d.actors[1]);
      return dirty;
    }
    // Finish the street march and dress the ranks before releasing both
    // the individual files and the parent model to the field scale.
    function assemble(r,weight,parade,fieldScale){
      const t=r.t,direct=r.sortie?.direct,through=direct&&t>=direct.start;
      const c=through?direct.column:r.column,gate=c.gate;
      const walk=through?clamp(elapsed(r)/direct.duration):clamp(t/.69);
      const dress=through?ease((walk-.85)/.15):ease((t-.69)/.084),scale=route.scaleAt(t);
      const release=parade?scale:r.inspection?.open&&!r.sortie?0:dress;
      const k=through?(1-ease((elapsed(r)-direct.duration)/deployLine))*weight:(1-release)*weight;
      if(!r.rest)r.rest=c.plan.map(({i})=>c.sample(i,0));
      const people=t===0?r.rest:c.plan.map(({i})=>c.sample(i,walk,r.reverse));
      if(r.turnFrom&&t>0){
        const carry=1-ease(Math.abs(t-r.from)/r.turnSpan);
        if(!carry)r.turnFrom=null;
        else for(const [i,p] of people.entries()){
          const d=r.turnFrom[i].yaw-p.yaw;
          p.yaw+=Math.atan2(Math.sin(d),Math.cos(d))*carry;
        }
      }
      r.people=people;
      const leader=people[c.plan[2]?.role==='gun'?2:0];
      const x=gate.x+(leader.x-gate.x)*(1-dress),z=gate.z+(leader.z-gate.z)*(1-dress);
      const y=leader.y+(height(x,z)-leader.y)*dress;
      const dir=-c.a-leader.yaw;
      const line=parade&&c.line;
      if(line&&scale)for(const [i,p] of people.entries()){
        const q=line[i];
        p.x+=(q.x-p.x)*scale;p.y+=(q.y-p.y)*scale;p.z+=(q.z-p.z)*scale;
      }
      return {x,y,z,yaw:leader.yaw+Math.atan2(Math.sin(dir),Math.cos(dir))*dress,
        // A fully dressed file is at rest. sin(PI) alone leaves a tiny
        // positive gait, which would keep overriding the next order.
        walk:dress===1?0:Math.max(...people.map(p=>p.walk),Math.sin(Math.PI*dress)),file:0,
        // Pickets hold the contested street. Keep the main sentry at
        // his own post until his file leaves, including its first frame.
        scale,column:{people,patrol:!t&&!r.block&&r.branch==='foot'?c:null,weight:k,placement:line?weight:k,fieldScale:parade?fieldScale:null}};
    }
    function place(post,cell,center,weight,pose,u){
      const r=ranks.get(u.id),work=upgrades.focus(cell);
      pose.pinned=!!shelter.get(u.id)?.pinned;
      const active=r?.cell===cell&&r.route;
      const inspection=active&&r.inspection?.open&&!r.sortie;
      const parade=inspection&&r.inspection.selected;
      const pos=active&&r.column&&(r.t<=1||!r.sortie||r.sortie.direct)?assemble(r,weight*(1-work),parade,pose.scale):
        active&&r.t>0?route.sample(r.route,r.sortie,r.t,r.reverse,post.angle-Math.PI/2):null;
      if(pos){
        // The shared clock covers paved columns and fallback exits alike.
        if(duels.get(u.id)?.gate||r.sortie?.file)pos.scale=r.show;
        if(r.sortie?.file){
          if(r.t>1&&!r.sortie.direct){
            pos.y=height(pos.x,pos.z);
            pos.file=(1-r.show)*pos.walk;
            pos.mounts=r.sortie.mounts;
          }
        }
        if((held.has(u.id)||shelter.has(u.id))&&!r.duration){
          pos.walk=0;
          if(pos.column&&r.t>0)pos.column.people=pos.column.people.map(p=>({...p,walk:0}));
        }
        if(r.pivot)pos.yaw+=r.pivot*(1-ease(Math.abs(r.t-r.from)/r.pivotSpan));
        r.heading=pos.yaw;
      }else if(r?.cell===cell)r.heading=null;
      const blend=inspection&&!parade?weight:(1-(pos?.scale??0))*weight;
      pose.x+=((pos?.x??post.x)-center.x)*weight;
      pose.z+=((pos?.z??post.z)-center.y)*weight;
      if(work){
        const {u,v}=plots.get(cell).apron;
        pose.x+=(center.x-post.x+u*24)*work*blend;
        pose.z+=(center.y-post.z+v*24)*work*blend;
      }
      pose.scale+=(post.scale-pose.scale)*blend;
      return {...post,inspected:inspection&&r.t===1,frontage:parade&&pos?pos.scale*weight:0,route:r?.route,column:pos?.column,y:pos?.y??post.y,blend,walk:pos?.walk??0,file:pos?.file??0,
        yaw:pos?.yaw,show:pos?.scale??0,mounts:pos?.mounts};
    }
    function show(id){return ranks.get(id)?.show||0;}
    function compact(id){return ranks.has(id)?1-show(id):0;}
    return {sync,place,begin,brace,alignPose,urban,cover,finish,clear,show,compact,illuminate,approach,preparing,paired,lane:id=>duels.get(id)?.lane,
      get takingCover(){for(const h of shelter.values())if(h.start==null)return true;return false;},
      get moving(){return moving;},
      get pending(){
        for(const d of duels.values())if(d.release==null&&(d.fresh||d.progress<1||d.cue?.deploy<1))return true;
        for(const id of engaged){const r=ranks.get(id);if(r&&r.t!==r.target)return true;}return false;}};
  }
  // Feed the inspection animation with views of the existing baked vertex
  // buffer. No second town, stable, or horse is drawn over the first one.
  function details(T,item,mesh){
    if(item.userData.site.region)return GloryMarket(T,item,mesh);
    const {stacks,horses}=item.userData.site;
    if(!stacks&&!horses)return;
    const scale=item.scale.x,angle=item.rotation.y,c=Math.cos(angle),s=Math.sin(angle);
    const point=([x,y,z])=>[scale*(c*x+s*z),scale*y,scale*(c*z-s*x)];
    const site={stacks:stacks?.map(point)};
    const pos=mesh.geometry.attributes.position;
    if(horses){
      const spans=[];let start=0;
      for(const child of item.children){
        spans.push([child.userData.paint,start]);
        start+=child.geometry.attributes.position.array.length;
      }
      site.horses=[];
      for(const h of horses){
        const [x,,z]=point([h.x,0,h.z]);
        for(const [color,offset] of spans){
          const i=h.from.get(color)||0,j=h.to.get(color)||0;
          if(j<=i)continue;
          site.horses.push({...h,x,z,yaw:h.yaw+angle,size:h.size*scale,serial:horses.indexOf(h),
            from:new Map([[0,offset+i]]),to:new Map([[0,offset+j]])});
        }
      }
      pos.setUsage(T.DynamicDrawUsage);
    }
    let layer,update;
    return (t,visible)=>{
      if(!visible){if(layer)layer.visible=false;return;}
      if(!layer){
        layer=new T.Group();layer.userData.site=site;mesh.add(layer);
        const proxy={geometry:mesh.geometry,userData:{paint:0}};
        update=WatchSite(T,layer,{nation:'common'},[proxy]);
      }
      layer.visible=true;update(t,null);
    };
  }
  return {create,details,soldier,rider};
})();
