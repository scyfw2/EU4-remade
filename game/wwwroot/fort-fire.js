'use strict';
// Gun carriages are ranges of vertices in the intact fortress. Only the
// battery covering the target traverses, and the walls never swivel.
window.GloryFortFire=(()=>{
  const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  function create(T,scene,keeps,height,discard,rig){
    const live=new Map();

    // Sample each trunnion, not the centre of the cell. This also accounts
    // for the orientation of coastal works and the offsets of berthed ships.
    function train(model,target){
      model.updateMatrixWorld(true);
      const rounds=[];
      for(const gun of model.userData.sections){
        if(gun.role!=='gun')continue;
        const pivot=new T.Vector3().fromArray(gun.trunnion).applyMatrix4(model.matrixWorld);
        const x=target.x-pivot.x,z=target.z-pivot.z,distance=Math.hypot(x,z);
        const yaw=Math.atan2(x,z),turn=wrap(yaw-model.rotation.y-gun.angle);
        const reach=gun.reach*model.scale.x;
        // A rearward shot from the small single-gun redoubt needs to
        // clear its own lookout. Long shots describe a higher arc.
        const overWall=model.name==='small_fortress'&&Math.cos(turn)<-.45;
        const rise=target.y-pivot.y;
        const slope=Math.max(overWall?.65:.19+Math.min(.15,distance*.00083),
          rise/Math.max(1,distance)+.105);
        const pitch=Math.atan(slope),dx=Math.sin(yaw)*Math.cos(pitch),
          dy=Math.sin(pitch),dz=Math.cos(yaw)*Math.cos(pitch);
        // At launch the arc tangent equals the bore axis. The server's
        // impact time fixes its duration regardless of AI playback speed.
        rounds.push({gun,turn,elevation:pitch-gun.pitch,
          x:pivot.x+reach*dx,y:pivot.y+reach*dy,z:pivot.z+reach*dz,dx,dy,dz,
          endX:target.x,endY:target.y,endZ:target.z,peak:(distance*slope-rise)/4});
      }
      rounds.sort((a,b)=>Math.abs(a.turn)-Math.abs(b.turn));
      // Adjacent salients may both bear on the same target. Keep a
      // short interval between reports and land both within the same hit.
      rounds.length=rounds[1]&&Math.abs(rounds[1].turn)<1.23?2:1;
      return rounds;
    }

    function prepare(plans){
      let windup=0;
      for(const p of plans){
        const model=keeps.get(p.id);
        if(!model||p.unit.constructionTurns||!p.aim||!model.userData.sections?.some(s=>s.role==='gun'))continue;
        const enemy=plans.find(q=>q.id===p.target.id)?.volley;
        const x=enemy?.tx??p.aim.x,z=enemy?.tz??p.aim.y;
        const y=p.target.category==='naval'?5.5:height(x,z)+(p.target.category==='fort'?8:4.1);
        const target={x,y,z},rounds=train(model,target);
        const turn=Math.max(...rounds.map(p=>Math.abs(p.turn)));
        windup=Math.max(windup,418+turn*242);
        p.fortFire={target,targetId:p.target.id};
      }
      return windup;
    }

    function start(model,fire,enemy){
      const {target}=fire.fortFire;
      const impact=(fire.impact-fire.shot)*fire.speed*.001;
      let aim=target;
      // Cavalry counterfire lands on the approaching rank at the foot of
      // the wall, rather than tracing all the way back to the vacated hex.
      if(enemy?.charge&&!enemy.charge.raid){
        const dx=target.x-model.position.x,dz=target.z-model.position.z;
        const k=Math.min(1,29/Math.max(1,Math.hypot(dx,dz)));
        aim={x:model.position.x+k*dx,y:target.y,z:model.position.z+k*dz};
      }
      const rounds=train(model,aim),mounts=rig(T,model);
      for(const [i,p] of rounds.entries()){
        p.at=i*Math.min(.117,impact*.34);
        p.flight=Math.max(.001,impact-p.at);
        p.seed=i?.19:.63;
      }
      const scale=(rounds[0].gun.heavy?1.81:1.08)*model.scale.x;
      const fx=GloryBroadside.effects(T,scene,{fit:'fort',rounds,scale},impact);
      return {model,fire,rounds,mounts,fx};
    }

    function seek(clip,t){
      const {rounds,mounts,fx,fire}=clip;
      const prep=Math.max(.01,fire.shot*fire.speed*.001);
      for(const {gun,turn,elevation,at} of rounds){
        const age=t-at;
        const settle=1-ease((age-.37)/.60);
        const yaw=turn*ease((t+prep)/(.85*prep))*settle;
        const up=ease((t+prep*.91)/(.82*prep))*settle;
        const recoil=ease(age/.067)*(1-ease((age-.145)/.44));
        mounts.aim(gun,yaw,elevation*up+.061*recoil,(gun.heavy?-1.58:-2.23)*recoil);
      }
      fx.draw(t);
      clip.time=t;
    }
    function remove(id,clip){
      clip.mounts.reset();
      clip.fx.dispose();discard(clip.fx.group);live.delete(id);
    }
    function clear(){for(const [id,clip] of live)remove(id,clip);}
    function sync(time,combat,deaths,motions,training,sites,skip){
      let changed=false;
      const blocked=id=>skip||deaths?.has(id)||motions.has(id)||training.has(id)||sites.has(id);
      for(const [id,c] of live){
        if(c.fire===combat?.get(id)&&c.model===keeps.get(id)&&!blocked(id))continue;
        remove(id,c);changed=true;
      }
      if(skip)return changed;
      for(const [id,fire] of combat||[]){
        const model=keeps.get(id);
        if(!fire.fortFire||!model||blocked(id))continue;
        const t=(time-fire.started-fire.shot)*fire.speed*.001;
        let clip=live.get(id);
        if(t>=1.16){
          if(clip){remove(id,clip);changed=true;}
          continue;
        }
        if(!clip){
          clip=start(model,fire,combat.get(fire.fortFire.targetId));
          live.set(id,clip);
        }
        if(t!==clip.time){seek(clip,t);changed=true;}
      }
      return changed;
    }
    function pose(id){
      const c=live.get(id);
      if(c)return {kind:'fire',time:c.time,rounds:c.rounds};
    }
    return {prepare,sync,clear,pose,get moving(){return !!live.size;}};
  }
  return {create};
})();
