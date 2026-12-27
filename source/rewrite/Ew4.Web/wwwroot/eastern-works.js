'use strict';
// Shared masonry for the remount yard and ordnance works. Local roof and
// gate dimensions are supplied by the building so the original garrison,
// smoke, paddock and scaffolding coordinates stay valid.
window.GloryEasternWorks=function(k){
  const {region,p,at,tri,quad,box,round,panel}=k;
  const africa=region==='maghreb',pi=Math.PI;
  const wall=africa?0xdfb580:0xe1caa4,ashlar=africa?0xbb8857:0xbc9e7c;
  const tile=africa?0x26746c:0x3d7281,lead=africa?0x386259:0x566976;
  const trim=0xf4e5c9,iron=0x3e3934,brick=africa?0xa25432:0x9f513c;
  const brass=0xd7a23e,shade=0x493935;
  // Dressed voussoirs. The large arch has an actual open soffit.
  function arch(x,y,z,r,rise,d,fill){
    const top=p(x,y+rise*1.2,z)[1];
    const edge=(j,outer,side)=>{
      const t=pi*j/12,u=Math.cos(t),v=Math.sin(t),a=outer?1.17:1;
      return p(x-r*a*u,y+rise*a*v*(.82+.18*(1-Math.abs(u))),z+d*side/2);
    };
    for(let i=0;i<12;i++){
      const a=edge(i,false,1),b=edge(i+1,false,1);
      if(d)quad(shade,a,edge(i,false,-1),edge(i+1,false,-1),b);
      else tri(fill,p(x,y,z),b,a);
      for(const sign of (d?[1,-1]:[1])){
        const u=sign===1?i:i+1,v=sign===1?i+1:i;
        const c=edge(u,true,sign),e=edge(v,true,sign);
        quad(i%2?trim:africa?brick:ashlar,edge(u,false,sign),edge(v,false,sign),e,c);
        if(d)quad(wall,c,e,[e[0],top,e[2]],[c[0],top,c[2]]);
      }
    }
  }
  function cornice(w,d,y,merlons=false){
    box(shade,0,y-.27,0,w+.32,.18,d+.32);
    box(trim,0,y-.09,0,w+.57,.24,d+.57);
    box(tile,0,y+.15,0,w+.32,.15,d+.32);
    box(wall,0,y+.3,0,w+.22,.16,d+.22);
    for(const s of [-1,1]){
      box(ashlar,0,y+.45,s*d/2,w+.27,.43,.31);
      box(trim,0,y+.88,s*d/2,w+.41,.15,.45);
      box(ashlar,s*w/2,y+.45,0,.31,.43,d);
      box(trim,s*w/2,y+.88,0,.45,.15,d);
      if(merlons){
        const n=Math.max(2,Math.floor(w/1.68));
        for(let j=0;j<=n;j++){
          const x=(j/n-.5)*(w-.44);
          box(wall,x,y+1,s*d/2,.77,.48,.48);
          box(trim,x,y+1.48,s*d/2,.54,.14,.43);
        }
      }
    }
    return y+1.03;
  }
  // Course rings taper into a low hammered-metal cupola. The industrial
  // version vents through the open drum instead of a solid masonry neck.
  function dome(x,y,z,r,vent=false){
    const n=r>2?12:8,h=vent?r*.62:r*.91;
    round(shade,x,y,z,r*1.04,.18,r*1.04,n);
    round(vent?iron:trim,x,y+.18,z,r,.76,r,n);
    for(let i=0;i<n;i++){
      const a=2*pi*i/n;
      at(x,z,a,()=>panel(vent?ashlar:tile,0,y+.2,r*Math.cos(pi/n)+.025,vent?.19:r*.21,.7));
    }
    round(brass,x,y+.94,z,r*1.035,.12,r*1.035,n);
    const spring=y+1.06;
    for(let j=0;j<4;j++){
      const a=j*pi/8,b=(j+1)*pi/8;
      round(vent?lead:tile,x,spring+h*Math.sin(a),z,r*Math.cos(a),h*(Math.sin(b)-Math.sin(a)),j===3?0:r*Math.cos(b),n);
    }
    const top=spring+h;
    if(vent){
      round(iron,x,top-.13,z,r*.29,.62,r*.3,n);
      round(ashlar,x,top+.49,z,r*.36,.14,r*.36,n);
      round(shade,x,top+.63,z,r*.27,.036,r*.27,n);
    }else{
      round(brass,x,top-.08,z,r*.11,.55,.15,8);
      round(brass,x,top+.47,z,.19,.63,.028,6);
    }
  }
  function palm(x,z,h){
    const trunk=h*.74;
    // The low rim is part of the stone foundation. At the water's edge
    // the embankment solver uses it to keep the palm on solid ground.
    round(ashlar,x,-.8,z,1.08,1.08,1.02,8);
    round(trim,x,.28,z,1.1,.19,1.1,8);
    round(0x69643c,x,.47,z,.86,.045,.86,8);
    round(0x826045,x,.5,z,.32,trunk-.5,.22,7);
    for(let j=0;j<9;j++)at(x,z,j*2.4,()=>{
      const d=h*(.34+j%3*.041),y=trunk+h*(.17+j%3*.034);
      const a=p(0,trunk,0),b=p(0,y,d*.54),c=p(0,y-h*(.14+j%4*.039),d);
      for(const s of [-1,1]){
        const f=p(s*d*.17,y-.26,d*.49);
        tri(s>0?0x506338:0x728346,a,b,f);
        tri(s>0?0x677939:0x89974a,b,c,f);
      }
    });
  }
  return {africa,wall,ashlar,tile,trim,arch,cornice,dome,palm};
};

// Keep the actual mouth of each district street. Only the portion needed
// to reach a gate becomes a service lane. The rest belongs to the buildings.
window.GloryWorksCourt=function(k,stable,east){
  const {p,quad,tri,seeded,avenue,verge,at,box,round}=k;
  const openings=[0],pi=Math.PI;
  const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
  const near=(a,w)=>openings.some(t=>Math.abs(delta(a,t))<w);
  const fronts=[];
  for(const {angle,frontage} of k.plan?.exits||[]){
    if(frontage)fronts.push(angle);
    else if(!near(angle,.19))openings.push(angle);
  }
  const fieldGate=k.plan?.exits?.some(e=>!e.frontage&&Math.abs(e.angle)<.19);
  const bearing=k.plan?.angle||0,radius=a=>22.36+.38*Math.cos(6*(a+bearing));
  const edge=stable?.222:.329;
  // Keep the private approaches in this lot's design frame. They are not
  // independent street mouths, but later infill must respect their kerbs.
  const traffic=[];
  if(k.plan)k.plan.traffic=traffic;
  const stones=east?[0xc6ad87,0xbfa781,0xd2bd9c]:stable?[0x978e7d,0x9c9281,0x908674]:[0xa99d88,0xb2a591,0xa29884];
  const curb=east?0xd7c19f:0xc0b49e,course=east?0xc3a780:stable?0xb09a7b:0xa69a83;
  // Keep the original surveying envelope so upgrades do not change the
  // footprint, but merge the edges into the terrain behind the last stalls.
  verge(()=>{
    const centre=p(0,edge+.013,0);
    const corner=j=>{
      const a=j*pi/27,x=Math.sin(a),z=Math.cos(a),r=radius(a);
      const apron=Math.min((stable?14:15)/Math.max(Math.abs(x),Math.abs(z)),18);
      return [[apron,edge],[r+1.94,.082],[r+2.47,-.63]].map(([d,h])=>p(x*d,h,z*d));
    };
    let a=corner(0);
    for(let j=1;j<=54;j++){
      const b=corner(j);
      tri(stones[(j>>2)%3],centre,a[0],b[0]);
      quad(course,a[0],a[1],b[1],b[0]);
      quad(stones[1],a[1],a[2],b[2],b[1]);
      a=b;
    }
  },(x,y,z)=>y<.1?1:Math.hypot(x,z)>.01?.32+.059*Math.sin(1.3*x+z):0);
  // Give the planner the gate bearing even on short diagonal approaches.
  seeded(921,()=>{
    for(const a of openings){
      const x=Math.sin(a),z=Math.cos(a),r=radius(a);
      // A field gate opening on pasture has no paved street beyond it.
      // Only the stone threshold is shared with the neighbouring plot.
      if(stable&&a===0&&!fieldGate)continue;
      const rear=stable&&Math.abs(a)>pi-.06;
      const start=!stable&&a===0?1.35:r-.58;
      avenue(x*start,z*start,x*(r+2.07),z*(r+2.07),rear?4.61:a===0?4.42:3.69);
    }
  });
  // Stone bollards flank the delivery entrance. Walled gates further
  // inland are left open for the teamsters and the mounted garrison.
  if(!stable)for(const side of [-1,1]){
    const x=side*4.72;
    at(x,14.11,0,()=>{
      box(0x7b7061,0,.07,0,1.35,.95,1.35);
      box(east?.ashlar??0x91523b,0,1.02,0,1.08,2.18,1.08);
      box(curb,0,3.2,0,1.4,.31,1.4);
      round(0x414143,0,3.51,0,.47,.28,.26,5);
      round(0xe8b968,0,3.79,0,.29,.53,.4,5);
      round(0x3f3e39,0,4.32,0,.52,.39,.11,5);
    });
  }
  // Keep private cart tracks out of the district entrance list.
  function lane(path,y,width=3.68){
    traffic.push({path,width});
  }
  // A lateral street aims straight at the yard. Buildings and their
  // service courts are placed after the street has claimed its right of way.
  // Shared frontages open on the common cross street and need no extra gate.
  const entries=[];
  for(const a of openings.slice(1)){
    const b=Math.abs(a),s=Math.sign(a),r=radius(a)-.21;
    const end=[Math.sin(a)*r,Math.cos(a)*r];
    if(stable){
      if(b>pi-.06)continue;
      // A rear service entrance joins the alley behind the stables.
      // A side entrance goes through the pasture to the long cart track.
      if(b>2.05){
        // Deliveries behind the stalls share a straight service street.
        // The wing on that side gives up its loft if the cartway needs it.
        // Leave at least one cart width for the final turn to a short
        // approach, even when the bridge is just behind the gatehouse.
        const start=[0,-19.8],corner=[s*Math.min(12.42,Math.abs(end[0])-3.7),-19.8];
        lane(b<2.5?[start,corner,end]:[start,end],.392,3.69);
      }else lane([[0,b>1.61?2.52:0],end],.392,3.69);
    }else entries.push({a,b,s,end});
  }

  function onRoad(x,z,r){
    for(const {path,width} of traffic)for(let i=1;i<path.length;i++){
      const [a,b]=path[i-1],dx=path[i][0]-a,dz=path[i][1]-b;
      const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
      if(Math.hypot(x-a-t*dx,z-b-t*dz)<r+width/2)return true;
    }
    return false;
  }

  // Test the whole proposed wing against the gates and the coach path.
  // Shorten the row at a corner, or leave the gap available for carts.
  function build(x,z,angle,width,depth,draw){
    const cs=Math.cos(angle),sn=Math.sin(angle);
    for(const w of [width,width-2.39,width-4.78]){
      if(w<3.73)break;
      let ok=true,lo=0,hi=0;
      const angle0=Math.atan2(x,z);
      for(const s of [-.5,0,.5])for(const t of [-.5,.5]){
        const u=(w+.6)*s,v=(depth+.6)*t;
        const X=x+cs*u+sn*v,Z=z-sn*u+cs*v;
        const a=Math.atan2(X,Z),r=Math.hypot(X,Z);
        if(r>radius(a)+1.93)ok=false;
        const theta=delta(a,angle0);
        lo=Math.min(lo,theta);hi=Math.max(hi,theta);
      }
      const axis=angle0+(lo+hi)/2,half=(hi-lo)/2;
      if(!ok||near(axis,half+.113))continue;
      // The outer wall and its eaves must clear the kerb, including a
      // diagonal approach whose inner end is off the radial axis.
      if(fronts.some(a=>Math.abs(delta(axis,a))<half+.04)&&Math.hypot(x,z)+depth*.5>22.58)continue;
      for(const u of [-w*.5,0,w*.5])if(onRoad(x+cs*u,z-sn*u,depth*.5+.49))ok=false;
      if(!ok)continue;
      at(x,z,angle,()=>{
        box(stones[1],0,-.68,0,w+.48,1.04,depth+.64);
        draw(w,depth);
      });
      return true;
    }
    return false;
  }
  return {lane,near,build,entries,onRoad,traffic,fieldGate};
};
