'use strict';
// Skeleton of mountain ranges on the map. Connect adjacent mountains
// by a broken skyline. A saddle connects peaks, subsidiary spurs divide valleys.
window.GloryHighlands=(()=>{
  function build(w,h,left,top,cells,features,rand,noise,sample=1){
    const field=new Float32Array(w*h);
    const nodes=cells.filter(c=>features.get(c.i)==='mountain').map(({i,p})=>({
      x:p.x-left+16*rand(i*13)-8,z:p.y-top+16*rand(i*71)-8,
      y:26+rand(i*31)*17+(w<2000&&p.x>1670?5:0),i,links:0
    }));
    let seed=4833;
    const roll=()=>rand(++seed*487);
    function line(a,b,width,depth){
      const u=b.x-a.x,v=b.z-a.z,len2=u*u+v*v;
      if(depth){
        const shift=(roll()-.5)*.42;
        const m={x:(a.x+b.x)*.5-shift*v,z:(a.z+b.z)*.5+shift*u,
          y:(a.y+b.y)*.5+Math.sqrt(len2)*(.18*roll()-.145)};
        line(a,m,width,depth-1);line(m,b,width,depth-1);return;
      }
      const radius=Math.max(a.y,b.y)*width+2;
      const minX=Math.max(0,Math.floor((Math.min(a.x,b.x)-radius)/sample)),maxX=Math.min(w-1,Math.ceil((Math.max(a.x,b.x)+radius)/sample));
      const minZ=Math.max(0,Math.floor((Math.min(a.z,b.z)-radius)/sample)),maxZ=Math.min(h-1,Math.ceil((Math.max(a.z,b.z)+radius)/sample));
      for(let z=minZ;z<=maxZ;z++)for(let x=minX;x<=maxX;x++){
        const dx=x*sample-a.x,dz=z*sample-a.z;
        const t=Math.max(0,Math.min(1,(dx*u+dz*v)/len2));
        const height=a.y+(b.y-a.y)*t;
        const dist=Math.sqrt((dx-t*u)**2+(dz-t*v)**2);
        const falloff=Math.max(0,1-dist/(height*width+2));
        const k=z*w+x;
        field[k]=Math.max(field[k],height*falloff*(.72+.28*falloff));
      }
    }
    for(const a of nodes){
      for(const b of nodes){
        if(b.i>=a.i||Math.hypot(b.x-a.x,b.z-a.z)>84)continue;
        a.links++;b.links++;
        const shift=(roll()-.5)*.34;
        const pass={x:(a.x+b.x)*.5+(b.z-a.z)*shift,z:(a.z+b.z)*.5-(b.x-a.x)*shift,
                    y:Math.min(a.y,b.y)*(.43+roll()*.32)};
        line(a,pass,.76,3);line(pass,b,.76,3);
      }
      const phase=roll()*6.28,count=a.links?5:6;
      for(let i=0;i<count;i++){
        const t=phase+6.28*i/count+(roll()-.5)*.5,d=21+roll()*21;
        const shoulder={x:a.x+d*Math.cos(t),z:a.z+d*Math.sin(t),y:(.16+.42*roll())*a.y};
        line(a,shoulder,.56,3);
        line(shoulder,{x:shoulder.x+Math.cos(t+.73)*16,z:shoulder.z+Math.sin(t+.73)*16,y:1},.76,2);
      }
    }
    const ridge=new Float32Array(w*h);
    for(let z=0;z<h;z++)for(let x=0;x<w;x++){
      const i=z*w+x;
      if(field[i]<.01)continue;
      const dx=(noise(z*.087,x*.064)-.5)*4+(noise(x*.22,z*.18)-.5)*1.52;
      const dz=(noise(x*.081,z*.072)-.5)*4+(noise(z*.19,x*.24)-.5)*1.52;
      const k=Math.max(0,Math.min(w-1,Math.round(x+dx)))+w*Math.max(0,Math.min(h-1,Math.round(z+dz)));
      const split=Math.abs(noise(.103*x+.064*z,.145*z)-.52);
      const h0=field[i]*.35+field[k]*.65;
      const fluting=Math.abs(noise(.048*x-.075*z,.058*z+.063*x)-.48);
      const gully=Math.max(0,.45-Math.abs(.5-noise(.14*x,.105*z)))*fluting;
      ridge[i]=Math.max(0,h0*(1.07-.33*split-.63*gully)+1.45*(noise(x*.31,z*.31)-.5));
    }
    return ridge;
  }
  return {build};
})();
