'use strict';
// The annotation canvas sits above the 3D field. Keep marching dust in the
// depth-tested scene instead, so a passing boot or wheel hides the dirt.
window.GloryMarchDust=function(T,scene,height,infantry,batteries,armor){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const haze=GloryLoss.haze(T,scene,256),{mesh}=haze;
  mesh.name='march-dust';mesh.count=0;mesh.visible=false;
  mesh.geometry.addEventListener('dispose',()=>mesh.dispose());
  const fade=x=>Math.min(1,Math.max(0,x));
  // Place the puffs at fixed distances along the same curve used for the
  // march. They stay on the road through turns, even at accelerated speed.
  return function sync(st,motions,time,skip){
    const last=mesh.visible;
    mesh.count=0;
    if(!skip&&!reduced.matches)for(const [id,m] of motions){
      if(m.pending||m.path.length<2)continue;
      // Horses have their own hoof-timed emitter. Ships retain their wakes.
      const foot=infantry.get(id),car=armor.get(id),unit=foot||car||batteries.get(id);
      if(!unit?.visible)continue;
      const n=m.path.length-1,p=m.travelProgress??(time-m.started)/m.stepMs;
      const weight=fade((n-p)/.15)*fade(p/.16);
      if(!weight)continue;
      const file=foot&&foot.userData.kind!==5;
      const tail=file?Math.max(9,-foot.userData.slots.at(-1).file*foot.userData.scale):17;
      const track=file?1.5:car?.children.length===2?10:6;
      const marks=(p-tail*unit.scale.x/64)*16;
      const probe=m.courseProbe??{path:m.path,started:0,stepMs:1};
      for(let i=Math.floor(marks);i>=0&&i>marks-4;i--){
        const a=(marks-i)/4;
        const at=Ew4Battlefield.pose(probe,st.width,i/16);
        if(st.cells[at.cell]?.sea)continue;
        const next=Ew4Battlefield.pose(probe,st.width,i/16+.04);
        const dx=next.x-at.x,dz=next.y-at.y;
        const offset=(i%2?1:-1)*(track+.83*Math.sin(i*4.73)+a)/Math.max(.1,Math.hypot(dx,dz));
        const x=at.x-dz*offset,z=at.y+dx*offset,y=height(x,z);
        if(y<2.8)continue;
        const alpha=(file ? .125:.155)*weight*Math.sin(Math.PI*a)*(1-a);
        haze.puff(x,y+.45+a*.76,z,1.55+2.25*a,.63+.78*a,.14*Math.sin(i),0xc9ad83,alpha);
      }
    }
    mesh.visible=mesh.count>0;
    if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
    return mesh.visible||last;
  };
};
