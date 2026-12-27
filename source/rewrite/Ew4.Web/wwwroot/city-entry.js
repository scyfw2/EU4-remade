'use strict';
// An occupation belongs to the resolved move. Keep the old colours until
// the final step, and expose the short-lived detail only to the 3D scene.
window.GloryCityEntry=(()=>{
  let active;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const movements=next=>next.combat?.movements?.length?next.combat.movements:next.movements||[];
  const surface=u=>u.occupiedLayers?.includes('surface')??u.layer!=='air';
  // Match the land garrison yards, including both spellings of a factory.
  // A port still has its own boat landing and flag detail.
  const yards=new Set(['city','industry','factory','stable']);
  function find(previous,next,moves=movements(next)){
    const list=[];
    if(!previous||!moves.length||reduced.matches)return list;
    for(const m of moves){
      if(m.instant||m.path.length<2)continue;
      const to=m.path.at(-1),from=m.path.at(-2),site=previous.cells[to];
      if(!yards.has(site?.buildingKind)||site.sea||site.installationKind||
         !site.owner||next.cells[to]?.owner===site.owner||previous.cells[from]?.sea||
         list.some(row=>row.to===to))continue;
      const unit=previous.units.find(u=>u.id===m.unit)??next.units.find(u=>u.id===m.unit);
      if(!unit||!surface(unit)||unit.constructionTurns||next.cells[to]?.owner!==unit.owner||
         !['infantry','artillery','cavalry'].includes(unit.category)||GloryArmor.isCar(unit)||
         unit.profile.includes('.machine_gun.')||visualProfile(unit,previous)?.library==='army_armoredcar')continue;
      const faction=id=>previous.factions.find(f=>f.id===id);
      if(!GloryStreetBarricades.hostile(faction(unit.owner),faction(site.owner),previous.playerFaction))continue;
      if(previous.units.some(u=>u.cell===to&&surface(u)))continue;
      list.push({m,to,from,unit,owner:site.owner});
    }
    return list;
  }

  // Build a firing pose from the same clip as a field action. No combat
  // command, health update, reward, damage label or second occupation.
  function volley(unit,target,started,speed){
    const base=visualProfile(unit,active.world);
    const part=effects.parts(base,false).find(p=>p.partLayer==null)??base;
    const profile=effects.attackProfile(part),lib=libraries.get(profile?.library);
    if(!lib)return;
    const barrier=Glory3D.scene.garrison.urban.current.barrier;
    const mounted=unit.category==='cavalry';
    const origin=Glory3D.combatPoint(unit);
    const aim=unit.category==='artillery'?{x:barrier.x,y:barrier.z}:Glory3D.combatPoint(target);
    const facing=aim.x<origin.x?-1:1;
    const plan=effects.attackPlan(profile,lib,unit.category,facing,speed);
    if(!plan?.duration||!plan.segments?.length)return;
    const p={...plan,unit,id:unit.id,target,targetId:target.id,profile,facing,aim,origin,delay:0,cityEntry:true};
    // The lead guard fires a single mounted shot. Its own muzzle
    // drives sound and smoke, independent of the normal charge timeline.
    if(mounted){
      p.firstShot=650/speed;
      p.hitAt=1210/speed;
    }
    const impact=Math.max(p.hitAt,p.firstShot+175/speed);
    GloryShot.prepare([p],active.world,speed,impact);
    const fire={...p,impact,shot:p.firstShot,speed,started};
    active.fire.set(unit.id,fire);
    if(!mounted){
      // Field-sized smoke would hide the whole lane, especially when all
      // three rockets leave the rail. Mount each cue at the actual muzzle.
      // The defenders' muzzles are almost touching the cart. Keep their
      // flash tight enough to see the boards split under the lead horse.
      const scale=profile.scale*(Glory3D.scene.garrison.urban.current.rush?.21:unit.profile.includes('.rocket.')?.33:.64);
      effects.timeline(p.timeline,origin.x+facing*profile.x,origin.y+profile.y,{
        speed,scale,started,audioOnly:!!p.gunfire,muzzles:Glory3D.salvo(unit.id,aim)});
    }
    return fire;
  }

  function localGuard(st,owner,cell){
    const nation=st.factions.find(f=>f.id===owner)?.country??owner;
    const guard={id:'entry-guard-'+cell,owner,cell,category:'infantry',layer:'surface',
      facing:0,constructionTurns:0,morale:0,commanderId:null,veterancy:0};
    for(const key of [nation,'others']){
      guard.profile='ew4.unit.'+key+'.line_infantry.0';
      if(visualProfile(guard,st)?.motions?.ready)return guard;
    }
  }

  async function play(previous,next,entries){
    const board=Glory3D.scene;
    if(!board||!Glory3D.active()||fastSkipping())return false;
    const urban=board.garrison.urban;
    const stop=()=>fastSkipping()||Glory3D.scene!==board||!Glory3D.active();
    const speed=Math.sqrt(settings.speed);
    const moves=movements(next),rows=[];
    for(const row of entries){
      if(!board.court(row.to))continue;
      const guard=localGuard(previous,row.owner,row.to);
      if(!guard)continue;
      rows.push({...row,guard});
    }
    if(!rows.length)return false;
    const libs=new Set(rows.flatMap(r=>[r.unit,r.guard].map(u=>visualProfile(u,previous)?.library).filter(Boolean)));
    await Promise.all([...libs].map(loadLibrary));
    if(stop())return false;
    const approach=moves.map(m=>rows.some(r=>r.m===m)?{...m,path:m.path.slice(0,-1)}:m);
    const positions=new Map(approach.map(m=>[m.unit,m.path.at(-1)]));
    const units=previous.units.map(u=>positions.has(u.id)?{...u,cell:positions.get(u.id)}:u);
    for(const r of rows)if(!units.some(u=>u.id===r.unit.id))units.push({...r.unit,cell:r.from});
    const sync=()=>board.sync(previous,mapViews.mode,motions,facings,performance.now(),combatMotions,deaths,undefined,false,false);
    const wait=async ms=>{requestRender();await presentationDelay(ms);if(!stop())sync();};
    for(const m of moves)if(!m.instant&&m.path.length>1){
      const a=point(m.path.at(-2)),b=point(m.path.at(-1));
      facings.set(m.unit,b.x<a.x?-1:1);combatMotions.delete(m.unit);
    }
    if(approach.some(m=>!m.instant&&m.path.length>1))await playMovements(approach);
    if(stop())return true;
    active={base:previous,world:previous,fire:new Map(),falls:new Map()};
    const stage=(units)=>{active.world={...previous,units};sync();};
    try{
      for(const row of rows){
        if(stop())break;
        const {guard:d,to}=row,index=units.findIndex(u=>u.id===row.unit.id),a=units[index];
        active.focus=a;
        if(row.m.path.length===2)playMovementSound(row.m);
        stage([...units,d]);
        const sites=board.barricades.sites.filter(s=>s.a===a.cell&&s.b===to||s.b===a.cell&&s.a===to);
        const duration=urban.begin(active.world,a,d,performance.now(),speed,sites);
        if(!duration){
          // If an enclosed site has no safe line of fire, preserve the
          // actual last step and the normal change of colours.
          active.world={...previous,units:units.slice()};
          await playMovements([{...row.m,path:row.m.path.slice(-2)}]);
          units[index]={...a,cell:to};continue;
        }
        const barrier=urban.current.barrier;
        board.barricades.open(sites[0]?.edge??null);
        board.breach.begin(barrier,barrier.width,to*7919+a.cell);
        board.streetSkirmish.begin(active.world,a,d,row,performance.now(),speed,barrier,urban.current);
        await wait(duration+16);
        if(stop()||!urban.current)break;
        const now=performance.now();
        const response=volley(d,a,now,speed);
        const approach=urban.current;
        const shot=approach.rush?null:volley(a,d,now,speed);
        const enter=()=>{
          // Read the final posts with the real regiment in the captured
          // yard. The old colour and temporary guard only exist in 3D.
          urban.clear();
          active.focus=units[index]={...a,cell:to};
          stage(approach.rush?[...units,d]:units.slice());
          return urban.occupy(approach,units[index],performance.now());
        };
        let finish=0,hit;
        if(approach.rush){
          // Start the charge under the defenders' volley. Never wait for a
          // fictitious cavalry shot, or stop to let debris settle first.
          const run=Math.hypot(approach.lane.A.x-barrier.x,approach.lane.A.z-barrier.z);
          const lead=Math.max(0,Math.min(240,(run-7)*60));
          await wait(Math.max(0,(response?.shot??520/speed)-lead/speed));
          if(stop()||!urban.current)break;
          const step=enter();
          if(!step){
            active.fire.clear();board.streetSkirmish.finish(row);board.breach.clear();
            stage(units.slice());continue;
          }
          const rush=urban.current;
          sync();
          hit=rush.back+rush.contact;
          finish=rush.back+step;
          await wait(rush.contact);
        }else{
          await wait(Math.max(response?.shot||0,shot?.impact||0,420/speed));
          hit=performance.now();
        }
        if(stop()||!urban.current)break;
        const opening=board.breach.breakAt(hit,speed,approach.rush);
        board.streetSkirmish.finish(row);
        const fall=GloryLoss.begin(active.world,d.id,a,shot?.profile,speed,hit);
        active.falls.set(d.id,fall);
        await wait(Math.max(0,hit+Math.max(opening,fall.duration)-performance.now()));
        if(stop())break;
        active.fire.clear();active.falls.clear();
        if(approach.rush){
          stage(units.slice());
          const remaining=finish-performance.now();
          if(remaining>0)await wait(remaining+16);
        }else{
          const step=enter();
          if(step)await wait(step+16);
        }
        urban.clear();
        board.breach.clear();
      }
    }finally{
      board.breach.clear();board.barricades.open(null);
      for(const row of rows)board.streetSkirmish.finish(row);
      urban.clear();active=undefined;
    }
    return true;
  }
  return {find,play,frame:st=>active?.base===st?active:undefined};
})();
