'use strict';
// A project is part of the current map, even on the very first frame of a
// restored save. Only the separate, one-shot upgrade changes the architecture.
window.GloryBuildingWork=(()=>{
  const projects=st=>st.corps?.projects??st.corps?.budget?.builds??[];
  let encoded,coverage;
  function visible(st,i){
    const levels=st.corps?.levels;
    if(!levels)return true;
    if(typeof levels!=='string')return !!levels[i];
    if(encoded!==levels){encoded=levels;coverage=atob(levels);}
    return !!coverage.charCodeAt(i);
  }

  // Find a clear strip along an existing street wall. Reserve the full
  // sweep of the hoist and both trestles, not just the scaffold posts.
  function street(plot,ground){
    const {mesh,outskirts}=plot,{x:X,y:Y,z:Z}=mesh.position;
    const grid=GloryRiverBlocks.grid(X,Z,160);
    grid.stamp(mesh,Y+1.37);
    for(const post of Object.values(plot.yard||{}))grid.lane(post.x,post.z,post.x,post.z,5.5);
    for(const house of outskirts||[])grid.footprint(house,true);
    let best;
    for(const width of [13,10,8]){
      const narrow=width===8,steps=narrow?48:24;
      const shifts=narrow?[0,-3,3,-6,6,-9,9,-12,12,-15,15,-18,18]:[0,-6,6,-11,11];
      for(let j=0;j<steps;j++){
        const yaw=j*2*Math.PI/steps,nx=Math.sin(yaw),nz=Math.cos(yaw);
        for(const across of shifts)for(let r=narrow?6.5:10;r<27;r+=narrow?1:1.5){
          const x=nx*r+nz*across,z=nz*r-nx*across;
          const radius=x*x+z*z;
          if(radius<11*11||radius>28*28)continue;
          const priority=nz*4.1+z*.16+width*.32-Math.abs(r-18)*.12-Math.max(0,radius-23*23)*.022;
          if(best&&best.score>=priority+4.2)continue;
          const clear=(u,v,w,d)=>grid.footprint({x:X+x+u*nz+v*nx,z:Z+z-u*nx+v*nz,w,d,nx,nz});
          if(!clear(0,narrow?2.27:2.8,width+.65,narrow?4.54:5.6))continue;
          const back=width*.32;
          const close=[-back,0,back].filter(u=>!clear(u,-1.45,2,2.8)).length;
          // A shorter, front-facing gallery can be seen past the roofline
          // at the normal camera angle. Wide rear alleys are a last resort.
          const score=close*1.4+priority;
          if(best&&best.score>=score)continue;
          let low=0,high=0;
          for(const u of [-width/2,0,width/2])for(const v of [0,2.6,5.4]){
            const h=ground(x+u*nz+v*nx,z-u*nx+v*nz);
            low=Math.min(h,low);high=Math.max(h,high);
          }
          if(high-low>1.55)continue;
          best={x,z,yaw,width,score,y:low};
        }
      }
      if(best?.score>13.5)return best;
    }
    return best||{x:0,z:19,y:0,yaw:0,width:8};
  }

  function create(T,scene,plots,altitude,discard){
    const lots=new Map(),sites=new Map();
    function release(i){
      const site=sites.get(i);
      if(!site)return;
      discard(site.root);sites.delete(i);
    }
    function remove(i){release(i);lots.delete(i);}
    // Keep only the transform, never a duplicate of the architect's meshes.
    // Ports and airfields are batched together and have no individual plot.
    function locate(i,item,field){
      lots.set(i,{origin:item.position,yaw:item.rotation.y,k:item.scale.x,field});
    }
    function assemble(i,kind,turns,depot){
      const {origin,yaw,k,field}=lots.get(i),mesh=plots.get(i)?.mesh;
      const root=new T.Group(),rigs=[],late=turns===1;
      root.name=depot?'Depot construction':'Building construction';
      root.userData.cell=i;
      if(mesh)mesh.add(root);
      else{root.position.copy(origin);scene.add(root);}
      if(kind!=='city'){root.rotation.y=yaw;root.scale.setScalar(k);}
      const a=Math.cos(root.rotation.y),b=Math.sin(root.rotation.y),scale=root.scale.x;
      const ground=(x,z)=>(altitude(origin.x+scale*(a*x+b*z),origin.z+scale*(a*z-b*x))-origin.y)/scale;
      function face(x,z,width,height,y=0,yaw=0,size=1.36){
        const reach=late?height:height*.75;
        const rig=GloryUpgradeRig(T,{width:width/size,height:reach/size,hoist:!rigs.length});
        rig.root.position.set(x,y,z);rig.root.rotation.y=yaw;rig.root.scale.setScalar(size);
        root.add(rig.root);rigs.push(rig);
      }
      let approaches;
      if(kind==='city'){
        const {x,y,z,width,yaw}=street(plots.get(i),ground),nx=Math.sin(yaw),nz=Math.cos(yaw);
        face(x,z,width,(depot?9.6:12.8)-y,y,yaw,Math.min(1.5,width/7));
        const offset=width===8?3.98:4.85;
        approaches=[-.29,.29].map(k=>[x+nz*k*width+nx*offset,z-nx*k*width+nz*offset,yaw+k*.35,y]);
      }else if(kind==='stable'){
        face(0,-5.96,10.64,13.25);
      }else if(kind==='industry'||kind==='factory'){
        face(-4.3,-6.18,11.6,12.6);
        approaches=[[-3.7,12.04,.11,.45],[3.75,12.31,-.29,.45]];
      }else if(kind==='port'){
        // Both storehouses and their capstones exist from the first tier.
        face(-8,-12.04,16.4,8.84,5.41,0,1.15);
      }else if(field){
        const [x,z]=field.plot(.43,-.52);
        face(x,z+3.42,8.64,5.51,ground(x,z+3.42),-.04,1);
      }else{
        // Hangar gates on a runway, or the far side of a custom plot.
        const airfield=kind==='airfield',x=airfield?-7:0,z=airfield?-4.69:-9;
        face(x,z,11.2,airfield?5.72:8.6,ground(x,z),0,1.15);
        approaches=[[-5,7,-.07,0],[5,7,.07,0]];
      }
      const signs=GloryUpgradeSigns(T,{root,kind,field,ground,approaches});
      const phase=late?.63:.36,offset=i*.731%5.8;
      for(const rig of rigs)rig.seek(phase);
      signs(phase);
      function animate(phase,seconds){
        const clock=seconds+offset;
        for(let j=0;j<rigs.length;j++)rigs[j].cycle(clock,j);
        signs(.5+.25*Math.sin(clock*1.6));
      }
      return {root,model:mesh||root,phase,action:{animate},late,depot};
    }
    function sync(st){
      const active=new Set();
      let dirty=false;
      function work(i,turns,depot){
        if(!lots.has(i)||active.has(i)||!(turns>0))return;
        active.add(i);
        const old=sites.get(i);
        if(old&&old.late===(turns===1)&&old.depot===depot)return;
        release(i);
        sites.set(i,assemble(i,st.cells[i].buildingKind,turns,depot));dirty=true;
      }
      // The server supplies only observable corps projects. Native timed
      // construction is stored directly on the cell and needs a fog check.
      for(const p of projects(st))if(!p.paused)work(p.cell,p.turns,p.level===0);
      for(const i of lots.keys()){
        const turns=st.cells[i].buildingConstructionTurns;
        if(turns>0&&visible(st,i))work(i,turns,false);
      }
      for(const i of sites.keys())if(!active.has(i)){release(i);dirty=true;}
      return dirty;
    }
    function clear(){for(const i of sites.keys())release(i);lots.clear();}
    return {locate,remove,sync,clear,sites};
  }
  return {create,projects,visible};
})();
