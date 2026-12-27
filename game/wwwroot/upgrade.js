'use strict';
// The map and the inspection viewer sample the same reversible build sequence.
// Temporary objects exist only while the work is visible.
window.GloryUpgrade=(()=>{
  const clamp=x=>Math.max(0,Math.min(1,x));
  const half=Math.PI/2;
  const ease=x=>(x=clamp(x),x*x*(3-2*x));
  // Frontages are in the local coordinates of the architect's plan. Keep
  // the original foundations, public roads, squares and unrelated wings.
  function plan(kind,tier,group,field,special){
    const site=group.userData.site;
    if(site?.fronts?.length)return site.fronts;
    const fronts=[];
    function rig(x,z,width,height,yaw=0,y=0){
      fronts.push({x,z,width,height,yaw,y});
    }
    if(special){
      // Landmarks have a permanent silhouette. Work on an actual facade
      // facing the main approach, without replacing the historic model.
      let face=-Infinity;
      for(const m of group.children){
        const a=m.geometry.attributes.position;
        for(let j=0;j<a.count;j++)if(Math.abs(a.getX(j))<6&&a.getY(j)>3)face=Math.max(face,a.getZ(j));
      }
      rig(0,Math.min(24,Math.max(1,face+.36)),11,9.4);
    }else if(kind==='industry'){
      if(tier===4)rig(11.29,4.04,12.53,8.12,-half);
      else rig(0,-6.18,tier===2?19.6:24.9,tier===2?10.15:13.65);
      if(tier===2)rig(11.27,4.22,11.6,7.65,-half);
      if(tier===3)rig(-11.18,3.75,13.35,8.51,half);
      for(const x of [-5.3,5.68])rig(x,-19.56,4.41,(x<0?14.7:12.53)+tier*1.82,Math.PI);
      if(tier===4)rig(20.06,-9.13,4.63,14.62,half);
    }else if(kind==='stable'){
      rig(0,-5.96,9.56,tier===2?13.25:15.35);
      if(tier===2)for(const x of [-10.67,10.67])rig(x,-6.7,11.06,7.56);
      if(tier===3)rig(14.21,-2.04,6.76,6.96,-half);
    }else if(kind==='port'){
      rig(tier===2?11.24:15.58,-12.04,tier===2?9.3:16.85,8.74,0,5.41);
      rig(-8,-11.98,16.4,8.84,0,5.41);
      rig(24,7.08,5.92,11.3+tier*1.6,0,4.6);
      rig(-22,7.4+(tier-2)*2,5.24,3.11,0,3.15);
    }else if(kind==='farmland'){
      const [x,z]=field.plot(.43,-.52);
      if(tier===2)rig(x+4.49,z+6.34,5.78,3.75);
      else rig(x-6.5,z+3.21,5.65,4.44);
    }else{
      const {bearing:angle,scale}=site.court,s=Math.sin(angle),c=Math.cos(angle);
      const row=(x,z,w,h,a=0)=>rig(scale*(c*x+s*z),scale*(c*z-s*x),w*scale,h*scale,angle+a);
      if(tier===2){row(8.52,-12.42,9.1,7.3);row(-8.35,-13.12,9.4,7.66);}
      if(tier===3){
        row(-11.4,18.58,11.56,7.8,-.29);row(11,18.98,11.26,7.5,.18);
        row(18.92,-8.54,9.34,7.26,half);
        row(10.36,5.28,12.04,7.5,Math.PI+.08);
        row(-10.58,6.21,12.24,7.77,Math.PI-.16);
        row(-7.87,-20.22,9.2,7.5,Math.PI);row(8.26,-19.06,9.16,7.53,Math.PI);
      }
      if(tier===4){row(24.48,1.2,21.65,9.22,half);row(-23.89,.19,22.6,9.12,-half);}
      if(tier===5){
        row(7.93,23.94,10.58,9.54,.17);row(-7.9,24.63,9.78,9.54,-.21);
        row(7.61,-24.33,9.42,9.11,Math.PI+.16);
      }
      if(tier===3||tier===5)row(-9.79,-4.67,13.75,tier===3?15.2:18.9);
      if(tier>=6){
        row(-8.29,-24.72,9.65,9.6,Math.PI+.19);
        row(19.65,-20.11,6.69,8.21,2.36);row(-19.24,-19.76,6.38,8.41,-2.36);
      }
    }
    return fronts;
  }

  // Architectural paint batches contain unindexed triangles. Sort only
  // affected faces by their lowest course. Raise the top edge of a crossing
  // face up to the current course, leaving finished stonework rigid.
  function courses(group){
    const parts=[];
    for(const m of group.children){
      const g=m.geometry,pos=g.attributes.position,base=pos.array;
      const bands=m.userData.courses,grade=m.userData.beforeGrading||base;
      if(!bands)continue;
      const fixed=[],rising=[];
      let n=0;
      for(let i=0;i<pos.count;i+=3){
        while(bands[n]&&bands[n].last<=i)n++;
        const j=i*3,band=bands[n];
        if(!band||i<band.first||Math.max(grade[j+1],grade[j+4],grade[j+7])<=band.lo)fixed.push(i,i+1,i+2);
        else{
          const {lo,hi}=band;
          const min=Math.min(grade[j+1],grade[j+4],grade[j+7]);
          rising.push({i,lo,hi,at:(min-lo)/(hi-lo)});
        }
      }
      if(!rising.length)continue;
      rising.sort((a,b)=>a.at-b.at);
      const order=fixed.slice(),bind=base.slice();
      const design=m.userData.beforeGrading||bind;
      delete m.userData.beforeGrading;
      for(const {i} of rising)order.push(i,i+1,i+2);
      g.setIndex(order);g.computeBoundingSphere();pos.setUsage(THREE.DynamicDrawUsage);
      parts.push(k=>{
        let n=fixed.length;
        for(const {at,i,lo,hi} of rising){
          if(at>=k&&k<1)break;
          const y=k===1?Infinity:lo+(hi-lo)*k;
          for(let j=i*3+1;j<i*3+9;j+=3)base[j]=bind[j]+Math.min(0,y-design[j]);
          n+=3;
        }
        pos.needsUpdate=true;g.setDrawRange(0,n);
      });
    }
    let prior=-1;
    return k=>{
      if(k===prior)return;prior=k;
      for(const fn of parts)fn(k);
    };
  }

  // Drift small puffs away from the working front. Absolute ages also let
  // the inspector rewind through a hoist without leaving particles behind.
  function grit(T,group,fronts){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
    const d=canvas.getContext('2d'),g=d.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'#fff');g.addColorStop(.5,'#ffffff79');g.addColorStop(1,'#ffffff00');
    d.fillStyle=g;d.fillRect(0,0,64,64);
    const map=new T.CanvasTexture(canvas),puffs=[];
    for(let i=0;i<16;i++){
      const f=fronts[i%fronts.length],u=f.width*(.44*Math.sin(2.44*i));
      const m=new T.SpriteMaterial({map,transparent:true,depthWrite:false,color:i%3?0xf4dbac:0xc3af95});
      if(!i)m.addEventListener('dispose',()=>map.dispose());
      const p=new T.Sprite(m);group.add(p);
      const x=f.x+Math.cos(f.yaw)*u+Math.sin(f.yaw)*1.52,z=f.z-Math.sin(f.yaw)*u+Math.cos(f.yaw)*1.52;
      const start=.14+.702*((i*17)%29)/29;
      puffs.push(t=>{
        const a=(t-start)/.134;
        p.visible=a>0&&a<1;
        if(!p.visible)return;
        const w=1.42+4.36*a;
        p.scale.set(w,w*.78,1);
        p.position.set(x+1.37*a,f.y+.3+2.73*a+(i%3===1?.45*f.height:0),z+.46*a);
        m.opacity=.52*Math.sin(a*Math.PI)*(1-.42*a);m.rotation=.37*i+.64*a;
      });
    }
    return t=>{for(const p of puffs)p(t);};
  }

  function build(T,info){
    const {kind,level,seed,name,special,field,conform,ground,paint}=info;
    const root=new T.Group();
    function make(n){
      const a=GloryArchitecture.build(T,kind,n,seed,name,special,field,level,info.region,info.river,info.mapItem?.userData.plan,info.moored?[]:null);
      for(const m of a.children)m.material.side=T.DoubleSide;
      if(conform){
        for(const m of a.children)if(m.userData.courses)m.userData.beforeGrading=m.geometry.attributes.position.array.slice();
        conform(a);
      }
      paint?.(a);root.add(a);return a;
    }
    const fresh=make(level),old=special?null:make(level-1);
    // Both tiers share the new plot transform. Start the old model at its
    // actual pre-upgrade size, then match the new street plan under the rig.
    const base=info.mapItem;
    const k=old&&base?GloryArchitecture.mapScale(old,kind,false,base.rotation.y):1;
    const prior=old&&base?(info.river?GloryRiverTown.scale(old,base.rotation.y,k,info.river):k)/base.scale.x:1;
    const match=old&&kind==='city'?fresh.userData.site.court.scale/old.userData.site.court.scale:1;
    const fronts=plan(kind,level,fresh,field,special);
    if(info.extension)fronts.push(...info.extension.fronts);
    if(kind==='farmland'&&ground)for(const f of fronts)f.y=ground(f.x,f.z);
    const scene={...info,root,old,fresh,fronts};
    const local=kind==='stable'?GloryUpgradeStud(T,scene):kind==='farmland'?GloryUpgradeFarm(T,scene):null;
    const signs=GloryUpgradeSigns(T,scene);
    const clear=old?courses(old):null,raise=old?courses(fresh):null;
    const rigs=fronts.map(({x,z,y,yaw,width,height},i)=>{
      const rig=GloryUpgradeRig(T,{width,height,hoist:!i&&kind!=='farmland',pace:1+(i%3)*.114});
      rig.root.position.set(x,y,z);rig.root.rotation.y=yaw;
      root.add(rig.root);return rig;
    });
    const dust=grit(T,root,fronts);
    function seek(t){
      t=clamp(t);
      if(old){
        old.visible=t<.29;fresh.visible=!old.visible;
        if(old.visible){
          const k=ease((t-.205)/.085);
          clear(1-k);
          old.scale.setScalar(prior+(match-prior)*k);
        }else raise(ease((t-.29)/.503));
      }
      info.extension?.raise(ease((t-.29)/.503));
      for(const rig of rigs)rig.seek(t);
      local?.(t);signs(t);dust(t);
    }
    seek(0);
    return {root,seek,fresh,front:fronts[0],extension:info.extension};
  }

  function controller(T){
    const jobs=new Map(),reduce=matchMedia('(prefers-reduced-motion: reduce)');
    let changed=false;
    function detach(i){
      const work=jobs.get(i);
      if(!work?.animation)return;
      const {root,extension}=work.animation;
      extension?.raise(1);
      root.removeFromParent();
      const shapes=new Set(),materials=new Set();
      root.traverse(m=>{
        if(m.isMesh)shapes.add(m.geometry);
        if(m.material)materials.add(m.material);
      });
      for(const g of shapes)g.dispose();
      for(const m of materials)m.dispose();
      work.mesh.material.visible=true;
      work.animation=work.mesh=null;
      changed=true;
    }
    function stop(i){detach(i);jobs.delete(i);}
    function clear(){for(const i of jobs.keys())stop(i);}
    function queue(before,after,speed,ai){
      if(!before||before.scenario!==after.scenario||before.revision>after.revision||reduce.matches){
        clear();return;
      }
      if(before.revision===after.revision)return;
      // Corps sends building.upgraded when the order is paid for, but
      // applies the tier silently on settlement. Confirm the actual change
      // for both paths, once, and never infer a job from a restored board.
      const candidates=new Map();
      for(const n of after.notices||[])if(n.kind==='building.upgraded')
        candidates.set(Number(n.subject),Number(n.value));
      for(const p of GloryBuildingWork.projects(before))if(!p.paused&&p.level>0)
        candidates.set(p.cell,p.level);
      for(const p of GloryBuildingWork.projects(after)){
        candidates.delete(p.cell);stop(p.cell);
      }
      for(const i of jobs.keys())if(!GloryBuildingWork.visible(after,i))stop(i);
      for(const [i,level] of candidates){
        const a=before.cells[i],b=after.cells[i];
        if(!a||!b||a.owner!==b.owner||a.buildingKind!==b.buildingKind||
           b.buildingLevel!==a.buildingLevel+1||b.buildingLevel!==level||b.buildingConstructionTurns>0||
           !['city','industry','stable','port','farmland'].includes(b.buildingKind)||
           !GloryBuildingWork.visible(after,i))continue;
        stop(i);
        jobs.set(i,{kind:b.buildingKind,level:b.buildingLevel,duration:(ai?1970:b.buildingKind==='stable'||b.buildingKind==='farmland'?4900:3640)/speed});
      }
    }
    // A neighbouring change may rebatch this plot during a build. Retain
    // the event clock, and attach to the replacement mesh at its new pose.
    function attach(i,mesh,item,info){
      const w=jobs.get(i);
      if(!w)return;
      if(w.kind!==info.kind||w.level!==info.level){stop(i);return;}
      const animation=build(T,info);
      animation.root.rotation.copy(item.rotation);animation.root.scale.copy(item.scale);
      mesh.add(animation.root);mesh.material.visible=false;
      w.mesh=mesh;w.animation=animation;
    }
    function sync(time){
      let active=changed;changed=false;
      for(const [i,w] of jobs){
        if(!w.animation){stop(i);continue;}
        w.start??=time;
        const p=(time-w.start)/w.duration;
        if(p>=1||reduce.matches)stop(i);
        else{
          w.focus=ease(p/.17)*ease((1-p)/.17);
          w.animation.seek(p);
        }
        active=true;
      }
      return active;
    }
    return {queue,attach,clear,detach,sync,has:i=>jobs.has(i),focus:i=>jobs.get(i)?.focus??0,get moving(){return changed||jobs.size>0;}};
  }
  return {build,controller};
})();
