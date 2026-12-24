'use strict';
// The lock hand is the local origin. The other hand cups the fore-end at
// (14,0,0). The barrel runs along +X and has a separate, offset socket blade.
window.GloryInfantryArms=(()=>{
  const kits=new Map(),tau=Math.PI*2;
  const walnut=[0x874425,0x7d4025,0x734331,0x683220,0x915433,0x834126,0x60341f,0x934e2d,0x773824];
  const steel=0x84909b,iron=0x3c4048,bore=0x17161c,brass=0xe2ae56,silver=0xdbe2e3;
  function get(T,kind,variant){
    const key=kind*9+variant;
    if(kits.has(key))return kits.get(key);
    const militia=kind===0,light=kind===2,guard=kind===4;
    const wood=militia?0x976039:guard?0x5c2a1c:walnut[variant],metal=militia?iron:guard||light||variant===0||variant===8?brass:0xb1b4b0;
    const leather=kind===0||light||variant===3?0x513329:0xe3d3ae;
    const tip=[40,44,35,45,46][kind],length=tip-3;
    const {indices,vertex,finish}=GloryUniform.partBuilder(T);
    function strip(rings,caps){
      const n=rings[0].length;
      for(let j=1;j<rings.length;j++){
        const a=rings[j-1],b=rings[j];
        for(let i=0;i<n;i++){
          const k=(i+1)%n;
          indices.push(a[i],a[k],b[i],b[i],a[k],b[k]);
        }
      }
      const start=rings[0],end=rings.at(-1);
      for(let i=2;i<n;i++){
        if(caps&1)indices.push(start[0],start[i],start[i-1]);
        if(caps&2)indices.push(end[0],end[i-1],end[i]);
      }
    }
    // Stations carry axial position, height, section radii, offset and finish.
    // Turning a loft upright sends its section's Y axis to -X.
    function loft(rows,tone,n=7,caps=3,vertical=false){
      strip(rows.map(([x,y,r,w=r,z=0,k=1,c=tone])=>{
        const ring=[];
        for(let i=0;i<n;i++){
          const s=Math.sin(tau*i/n),h=Math.cos(tau*i/n),u=y+r*h;
          const shine=c===wood?1+.13*Math.sin(i*3+.5*x)+.15*h:
            c===bore?1:.75+.25*h+.55*Math.max(0,Math.cos(tau*i/n-.77))**10;
          ring.push(vertex(vertical?-u:x,vertical?x:u,z+w*s,c,k*shine));
        }
        return ring;
      }),caps);
    }
    // A folded strap, edge or a narrow iron fitting follows a path in profile.
    function band(path,thick,width,tone){
      strip(path.map(([x,y,z=0,k=1],i)=>{
        const a=path[Math.max(i-1,0)],b=path[Math.min(i+1,path.length-1)];
        const dx=b[0]-a[0],dy=b[1]-a[1],r=thick/Math.hypot(dx,dy);
        const xx=-dy*r,yy=dx*r;
        return [vertex(x+xx,y+yy,z-width,tone,k),vertex(x+xx,y+yy,z+width,tone,k),
          vertex(x-xx,y-yy,z+width,tone,k*.64),vertex(x-xx,y-yy,z-width,tone,k*.64)];
      }),3);
    }
    // Shoulder stock, lifted comb and narrow grip blend into the forestock.
    loft([[-12,-.45,2.56,1.34],[-11.59,-.45,2.67,1.41],[-6.4,.18,1.98,1.27],
      [-4.7,.29,1.41,1.16],[-2.9,-.16,1.1,.97],[.56,.05,1.24,1.13],
      [2.27,.42,1.44,1.27],[8,.46,1.27,1.18],[tip-5,.56,.91,.92]],wood,8,2);
    loft([[-12.15,-.45,2.55,1.4],[-11.55,-.45,2.75,1.48]],metal,8,1);
    if(light||guard){
      // Inset patch box on a rifle, gilt cheek ornament on a guard's musket.
      loft([[-11.4,-.34,.69,.16,1.29],[-10.4,-.14,1.07,.21,1.29],
        [-7.1,.24,.41,.12,1.25]],metal,6);
    }
    // The bright muzzle lip rolls inward to a recessed, dark bore.
    loft([[.55,2,1.05],[7,2,.98],[tip-1.1,2,.84],[tip-.64,2,.99,.99,0,1.2,steel],
      [tip,2,.97,.97,0,1.45,steel],[tip,2,.65,.65,0,.66,iron],
      [tip-.85,2,.58,.58,0,.34,bore]],light?iron:0x66737d,8);
    const bands=militia?[tip-6]:light?[9,tip-6]:guard?[9,tip*.52,tip*.74,tip-5.2]:[9,tip*.56,tip-6];
    for(const x of bands){
      const h=2.13-.31*x/tip,w=1.45-.24*x/tip;
      loft([[x,.98,h,w],[x+.84,.98,h,w,0,1.28]],metal,8);
    }
    band([[tip-3.4,2.78],[tip-2.6,3.31],[tip-1.97,3.01]],.24,.23,metal);
    // Bridle, cock, pan and the return of the trigger guard read in silhouette.
    loft([[.42,.55,.36,.15,1.07],[2.31,.92,1.09,.24,1.19],
      [6.34,.96,.77,.23,1.13],[8.04,1.1,.18,.17,1]],0x92999a,6);
    band([[2.42,.93,1.47],[2.59,2.04,1.47],[1.4,3.34,1.47],[1.76,4.39,1.47],
      [3.45,4.45,1.47]],.34,.35,iron);
    band([[2.1,4.05,1.49],[3.84,3.91,1.49]],.29,.32,silver);
    band([[3.79,1.56,1.3],[5.11,1.52,1.3],[5.72,3.55,1.3]],.31,.42,metal);
    band([[.1,-.77],[1.26,-2.25],[3.73,-2.17],[4.81,-.81]],.22,.46,metal);
    band([[2.71,-.49],[2.15,-1.48],[1.56,-1.55]],.16,.21,iron);
    // Sling anchored below the rear swivel, clear of the left hand.
    band([[5.04,-.55],[5.36,-1.77],[11,-3.13],[18,-3.26],
      [tip-10,-1.98],[tip-6,-.91],[tip-5.5,-.19]],.176,.56,leather);
    band([[7.46,-2.34],[8.57,-2.59]],.31,.67,brass);
    if(!light&&!militia){
      // Offset neck keeps the blade clear of the muzzle, rammer and smoke.
      band([[tip-1.58,1.67,.68],[tip-.85,.82,1.54],[tip+.76,.89,1.61]],.39,.38,steel);
      const blade=guard?16:kind===3?14.9:13.7;
      loft([[tip+.36,.88,.63,.34,1.6],[tip+2,1.08,.72,.4,1.6,1.19],
        [tip+blade-3,1.28,.43,.27,1.6],[tip+blade,1.38,.036,.03,1.6]],silver,4);
    }
    const gun=finish();
    loft([[0,0,.42],[1.12,0,.42],[1.64,0,.187],[length,0,.187]],steel,5);
    const rod=finish();
    loft([[-1.6,0,.55,.55,0,.8,0xb99a73],[-1.38,0,.61],[.92,0,.57],
      [1.22,0,.27],[1.57,0,.41]],0xf1dfae,5);
    const cartridge=finish();
    loft([[-2.42,0,.46],[-1.99,0,1.48],[-1.12,0,2.18],[0,0,2.45],
      [1.12,0,2.18],[1.99,0,1.48],[2.42,0,.46]],iron,7,3,true);
    loft([[1.98,0,.89],[2.78,0,.8]],0x8f6538,5,2,true);
    band([[0,2.72],[-.17,3.49],[.87,4.5]],.22,.18,0xd4a55d);
    loft([[4.08,-.87,.37,.37,0,1.65],[4.81,-.87,.08]],0xff6923,5,3,true);
    const grenade=finish();
    const kit={gun,rod,cartridge,grenade,muzzle:[tip,2,0],length};
    kits.set(key,kit);return kit;
  }
  return {get};
})();
