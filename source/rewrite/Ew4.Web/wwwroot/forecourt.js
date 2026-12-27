'use strict';
// Each link has its own X (along the block) and Z (between buildings).
// The same survey drives the paving, house fronts, route heights and barricades.
window.GloryForecourt=(()=>{
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  const ease=x=>(x=clamp(x,0,1),x*x*(3-2*x));
  const lerp=(a,b,t)=>a+(b-a)*t;
  const sides=[-1,1];
  function plan(info,ends,frame,junctions){
    const {x,z,dx,dz,floor}=frame,{from,to}=info;
    const project=v=>({x:(v.x-x)*dz-(v.z-z)*dx,z:(v.x-x)*dx+(v.z-z)*dz,y:v.y-floor});
    const res=2,limit=33,margins=[],foundations=[];
    const bridge=ends.some(end=>end.gate.bank),mouths=[];
    const index=u=>Math.round((limit+u)*res);
    // Survey the open strip between the two actual rows of facades.
    for(const [i,{plot,gate}] of ends.entries()){
      const sign=sides[i],dest=i?to:from;
      const edge=new Float32Array(2*limit*res+1).fill(21);
      margins.push(edge);
      if(gate.bank){edge.fill(0);continue;}
      const o=project(plot.origin),v=plot.mesh.geometry.attributes.position.array;
      const mask=plot.mesh.geometry.attributes.verge?.array;
      let radius2=0,top=-Infinity;
      for(let j=0;j<v.length;j+=9){
        // Survey the blended site together with the facades. The raw
        // terrain alone can sit well below the skirt of the adjoining lot.
        if(mask&&(mask[j/3]||mask[j/3+1]||mask[j/3+2])){
          for(let k=j;k<j+9;k+=3){
            radius2=Math.max(radius2,v[k]*v[k]+v[k+2]*v[k+2]);
            top=Math.max(top,o.y+v[k+1]);
          }
          continue;
        }
        if(Math.max(v[j+1],v[j+4],v[j+7])<1.1)continue;
        let lo=Infinity,hi=-Infinity,stop=21;
        for(let k=j;k<j+9;k+=3){
          const u=o.x+v[k]*dz-v[k+2]*dx;
          lo=Math.min(lo,u);hi=Math.max(hi,u);
          stop=Math.min(stop,sign*(o.z+v[k]*dx+v[k+2]*dz));
        }
        if(stop>=21)continue;
        const last=Math.min(edge.length-1,Math.ceil(res*(hi+limit)));
        for(let k=Math.max(0,Math.floor(res*(lo+limit)));k<=last;k++)edge[k]=Math.min(edge[k],stop);
      }
      if(radius2)foundations.push({x:o.x,z:o.z,r:Math.sqrt(radius2),top});
      if(info.frontage){
        // No cart gate faces this seam. Centre the uninterrupted lateral
        // street here, without a pair of blind spurs to the two yards.
        dest.z=sign*5;
        continue;
      }
      let best=Infinity;
      for(const entry of plot.streetEnds||[]){
        const a=project(entry.to),b=project(entry.from),l=Math.hypot(a.x-b.x,a.z-b.z);
        if(l>7&&Math.abs(a.x)>11&&Math.abs(a.z)<10&&entry.width>2.2)mouths.push(a);
        const dot=sign*(b.z-a.z)/(l||1);
        if(l<1.5||sign*(o.z-a.z)<11||dot<.45||Math.abs(a.x)>13)continue;
        const axis=gate.artery&&entry.artery;
        const cost=(axis?-100:0)+Math.abs(a.x)+6*(1-dot)-.35*entry.width;
        if(cost>=best)continue;
        // Stay on the measured axis to the last paved stone, including
        // oblique approaches. Do not extrapolate from a nominal hex side.
        const inset=clamp((5-sign*a.z)/dot,1.24,l*.72);
        const t=inset/l,w=entry.width/2;
        best=cost;
        Object.assign(dest,{x:lerp(a.x,b.x,t),z:lerp(a.z,b.z,t),y:a.y+.014,w,
          slope:(b.x-a.x)/(b.z-a.z),assigned:true,tip:a.z});
      }
      if(best===Infinity){
        // A landmark without a radial exit can take a short side entrance
        // between two buildings. Keep its width inside the clear opening.
        let score=-Infinity;
        for(let u=-11;u<=11;u+=.5){
          let depth=21;
          for(let k=-4;k<=4;k++)depth=Math.min(depth,edge[index(u)+k]);
          const value=depth-.47*Math.abs(u);
          if(value>score){
            score=value;dest.x=u;dest.w=1.88;
            dest.z=sign*clamp(depth+.37,1.6,Math.max(4,Math.abs(dest.z)));
          }
        }
      }
    }
    // Keep the full carriageway and gutter above both foundations, then
    // taper down to terrain beyond their footprints. Reuse this grade for
    // the street surface, the paths followed by troops and any barricades.
    function streetBed(u,v,w,y){
      for(const pad of foundations){
        if(pad.top+.04<=y)continue;
        const du=u-pad.x,dv=v-pad.z,edge=Math.sqrt(du*du+dv*dv)-pad.r-w-.78;
        y=lerp(y,pad.top+.04,1-ease(edge/6));
      }
      return y;
    }
    const length=to.z-from.z;
    const phase=d=>clamp((d-from.z)/(length||1),0,1);
    // A short, straight overlap on the two axes hides the joint. Only the
    // middle of the street can bend or change gauge.
    const center=d=>{
      const t=phase(d),u=ease(t);
      return lerp(from.x+(d-from.z)*(from.slope||0)*(1-t),to.x+(d-to.z)*(to.slope||0)*t,u);
    };
    const width=d=>lerp(from.w||2.26,to.w||2.26,ease(phase(d)));
    const bed=d=>{
      const u=center(d),t=phase(d),w=width(d);
      // A higher road from a neighbouring plot can extend beyond the
      // middle of the link. Cover its end, including a sloping approach.
      return streetBed(u,d,w,Math.max(lerp(from.y,to.y,ease(t))+.07*Math.sin(Math.PI*t),
        from.y-ease((d-(from.tip??from.z))/6)*4,to.y-ease(((to.tip??to.z)-d)/6)*4,
        info.land(u,d)+.105,info.land(u+w,d)+.087,info.land(u-w,d)+.087));
    };
    // Where a river lot keeps its own deck, a sloping road can be cut by
    // the hillside at the outside of a bend. Survey each actual kerb and
    // carry a short uphill grade back along the approach. Render, routing
    // and barricade placement all sample the same profile.
    let height=bed;
    if(!info.frontage&&length>5&&Math.abs(to.y-from.y)>1){
      const n=Math.ceil(length/.4),step=length/n;
      const profile=Array.from({length:n+1},(_,j)=>{
        const d=from.z+step*j,u=center(d),s=(center(d+.08)-center(d-.08))/.16;
        const w=(width(d)+.68)/Math.hypot(1,s);
        return Math.max(bed(d),info.land(u+w,d-s*w)+.11,info.land(u-w,d+s*w)+.11);
      });
      const rise=Math.max(.24,Math.abs(to.y-from.y)/length)*step;
      for(let i=1;i<=n;i++)profile[i]=Math.max(profile[i],profile[i-1]-rise);
      for(let i=n-1;i>=0;i--)profile[i]=Math.max(profile[i],profile[i+1]-rise);
      height=d=>{
        const t=phase(d)*n,i=Math.min(n-1,Math.floor(t));
        return lerp(profile[i],profile[i+1],t-i);
      };
    }
    const lanes=[];
    // Find a cross street between the two building lines. Neighbouring
    // links in a triangle all end at the same surveyed junction. Elsewhere
    // a lane can stop early, turn, or be omitted on a constrained bank.
    const lo=Math.max(-6,from.z+.45),hi=Math.min(6,to.z-.45);
    if(!bridge&&hi>lo){
      const nodes=junctions.map(project);
      function course(side,d){
        const corner=nodes.find(p=>p.x*side>6),half=corner?1.67:1.83;
        const a=center(d),p={x:a,z:d,y:height(d)};
        // A side lane can join another radial street at the edge of
        // a capital. Prefer that continuation to a nearby dead end.
        const exits=corner?[corner]:mouths.filter(m=>m.x*side>10&&Math.abs(m.z-d)<8.4);
        const end=side*(side===info.side?26:22);
        let best=null;
        for(const target of (corner?exits:[...exits,null])){
          const span=side*((target?.x??end)-a);
          if(span<8)continue;
          for(const slope of target?[(target.z-d)/span]:[0,.14,-.14,.29,-.29]){
            let reach=0;
            for(let t=0;t<=span+.01;t+=.5){
              const u=a+side*t,v=d+slope*t,k=index(u);
              if(k<0||k>=margins[0].length||v-half< -margins[0][k]||v+half>margins[1][k])break;
              const h=info.land(u,v);
              if(Math.abs(h)>2.7||info.land(u,v-half)<-2.76||info.land(u,v+half)<-2.76)break;
              reach=t;
            }
            if(reach<9||target&&reach<span-.52)continue;
            const score=reach-11*Math.abs(slope)+(target?14:0);
            if(best&&score<=best.score)continue;
            const q=target||{x:a+side*reach,z:d+slope*reach};
            if(!target)q.y=info.land(q.x,q.z)+.24;
            best={p,q,half,through:!!target,score};
          }
        }
        return best;
      }
      // Fit both halves together. The two sides have one centre and one
      // grade at the intersection, regardless of which facades constrain it.
      let best=-Infinity;
      for(let j=0;j<=12;j++){
        const d=lerp(lo,hi,j/12),pair=sides.map(s=>course(s,d)).filter(Boolean);
        const score=pair.reduce((n,l)=>n+l.score,0)-1.42*Math.abs(d);
        if(score>best){
          best=score;
          lanes.splice(0,lanes.length,...pair);
        }
      }
    }
    // A radial street can meet a lane around a corner. Keep the turn
    // between the two walls even when a straight connection is blocked.
    for(const lane of lanes){
      if(lane.through)continue;
      const {q}=lane;
      for(const m of mouths){
        const len=Math.hypot(m.x-q.x,m.z-q.z);
        if(len<1.25||len>8.7||Math.abs(q.x-m.x)>4.4)continue;
        let open=true;
        for(let i=0;i<=8&&open;i++){
          const u=lerp(q.x,m.x,i/8),v=lerp(q.z,m.z,i/8);
          if(Math.abs(info.land(u,v))>2.51)open=false;
          for(const s of sides){
            const j=index(u+s*.88);
            if(j<0||j>=margins[0].length||v< -margins[0][j]-.12||v>margins[1][j]+.12)open=false;
          }
        }
        if(open){lane.turn=m;lane.through=true;break;}
      }
    }
    // The kerbs, inspection paths, and any barricade share the same grade.
    for(const lane of lanes){
      const {p,q}=lane,len=Math.hypot(q.x-p.x,q.z-p.z);
      lane.length=len;
      q.y=streetBed(q.x,q.z,lane.half,q.y);
      lane.grade=t=>{
        const u=lerp(p.x,q.x,t),v=lerp(p.z,q.z,t),h=info.land(u,v)+.22;
        return streetBed(u,v,lane.half,lerp(p.y,lerp(q.y,h,ease((1-t)*len/5)),ease(t*len/7)));
      };
    }
    return {center,height,width,lanes,frontage:info.frontage};
  }

  // Narrow stone gutters follow both edges. Break the kerb at a side street
  // and resume it past the corner, without flaring the roadway into a square.
  function draw(k,info,plan){
    const {quad,p}=k,{center,height,width,lanes}=plan;
    const {from,to,eastern}=info;
    const stone=eastern?0xab8c6a:0x897e70,kerb=eastern?0xe2c18f:0xd6c6ac;
    const road=eastern?0xd3b184:0xbaac96,edge=eastern?0xbe9972:0xa79882;
    function pave(n,row,main){
      const point=(a,s,y)=>p(a.x+s*a.nx,a.y+y,a.z+s*a.nz);
      let a=row(0);
      for(let j=1;j<=n;j++){
        const b=row(j/n);
        function strip(color,l,h,y){
          quad(color,point(a,l(a),y),point(b,l(b),y),point(b,h(b),y),point(a,h(a),y));
        }
        const top=main?.067:.037;
        strip(road,q=>-q.w,q=>q.w,top);
        for(const s of sides){
          const u=q=>s*q.w,v=q=>s*(q.w+.44);
          const wet=info.land(a.x,a.z)<-2.45;
          const joining=main?lanes.some(l=>(l.q.x-l.p.x)*s>0&&Math.abs((a.z+b.z)*.5-l.p.z)<l.half+.39):
            !plan.frontage&&j<=3||a.join;
          strip(joining?road:edge,u,v,top);
          if(!joining){
            strip(kerb,u,q=>s*(q.w+.21),top+.03);
            strip(stone,u,q=>s*(q.w-.13),top+.021);
            strip(edge,q=>s*q.w*.46,q=>s*(q.w*.46+.115),top+.012);
          }
          // Flagstone footways, just wide enough for two people abreast.
          const border=q=>v(q)+s*q.walk;
          if(!wet){
            strip(kerb,v,border,top+.014);
            strip(edge,q=>v(q)+s*.07,border,top+.031);
            if(j%2===1)strip(kerb,q=>v(q)+s*.079,q=>v(q)+s*.145,top+.039);
          }
          const foot=wet?-.46:-1.75;
          quad(stone,point(a,border(a),top),point(b,border(b),top),point(b,border(b),foot),point(a,border(a),foot));
          if(wet){
            quad(0x644532,point(a,u(a),1.16),point(b,u(b),1.16),point(b,u(b),1),point(a,u(a),1));
            if(j%2)k.box(0x644532,a.x+a.nx*u(a),-6,a.z+a.nz*u(a),.3,7.23+a.y,.3);
          }
        }
        a=b;
      }
    }
    if(plan.frontage&&lanes.length>1){
      const {p,half}=lanes[0];
      k.round(road,p.x,p.y-.28,p.z,half+.41,.31,half+.41,12);
    }
    if(!plan.frontage)pave(Math.max(10,Math.ceil((to.z-from.z)/.72)),t=>{
      const z=lerp(from.z,to.z,t),x=center(z);
      const slope=(center(z+.08)-center(z-.08))/.16,nx=1/Math.hypot(1,slope);
      const walk=info.land(x,z)<-2.45?0:.24*Math.sin(Math.PI*t);
      return {x,z,y:height(z),w:width(z),nx,nz:-slope*nx,walk};
    },true);
    for(const {p:a,q:b,half,through,turn,grade,length} of lanes){
      const nx=(b.z-a.z)/length,nz=(a.x-b.x)/length;
      pave(Math.ceil(length/.8),t=>{
        const x=lerp(a.x,b.x,t),z=lerp(a.z,b.z,t);
        const tail=ease((1-t)*length/5),y=grade(t);
        const walk=.13*ease(t*length/4)*(through?tail:1);
        return {x,z,y,w:half,nx,nz,walk,join:through&&(1-t)*length<2.2};
      },false);
      if(turn){
        const len=Math.hypot(turn.x-b.x,turn.z-b.z);
        pave(Math.ceil(len/.72),t=>({
          x:lerp(b.x,turn.x,t),z:lerp(b.z,turn.z,t),y:lerp(b.y,turn.y+.055,t),
          w:1.21,nx:(turn.z-b.z)/len,nz:(b.x-turn.x)/len,walk:.08,join:t>.81
        }),false);
      }
    }
  }

  function crossroads(r,lots){
    const x=lots.reduce((s,o)=>s+o.q.x,0)/3,z=lots.reduce((s,o)=>s+o.q.y,0)/3;
    const h=r.altitude(x,z);
    if(h<3.2||lots.some(o=>o.kind==='port'||Math.hypot(o.q.x-x,o.q.y-z)<31))return;
    return {x,z,y:h+.22,ids:lots.map(o=>o.i)};
  }
  // Survey the bearings at both ends of each minor street. The same
  // meeting point drives the paving, the traffic island and collision tests.
  function junctions(group,plots,r){
    const forks=group.squares.map(s=>({...s,arms:[],fork:true})),corners=[];
    for(const e of group.links){
      e.islandAt=null;
      if(!e.lanes?.length)continue;
      const world=p=>({x:e.x+e.dz*p.x+e.dx*p.z,z:e.z+e.dz*p.z-e.dx*p.x,y:e.floor+p.y});
      const p=e.lanes[0].p,start=world(p);
      const j={...start,ids:[e.a,e.b],arms:[],street:e};
      if(!e.frontage){
        for(const end of [e.from,e.to]){
          const d=end.z-p.z,s=Math.sign(d);
          const u=p.z+s*Math.min(1,Math.abs(d));
          const v=e.court.center(u)-p.x;
          const yaw=Math.atan2(e.dx*(u-p.z)+e.dz*v,e.dz*(u-p.z)-e.dx*v);
          j.arms.push({yaw,w:e.court.width(p.z)+.13,len:Math.abs(d),
            rise:t=>e.floor+e.court.height(p.z+s*Math.min(Math.abs(d),t))+.067});
        }
      }
      for(const {q,turn,half,length,grade} of e.lanes){
        const stop=world(q),yaw=Math.atan2(stop.x-start.x,stop.z-start.z);
        const arm={yaw,w:half+.14,len:length,rise:t=>e.floor+grade(Math.min(1,t/length))+.037};
        j.arms.push(arm);
        const fork=forks.find(s=>Math.hypot(s.x-stop.x,s.z-stop.z)<.12);
        if(!fork&&!turn)continue;
        const dst=fork||{...stop,ids:j.ids,arms:[]};
        dst.arms.push({...arm,yaw:yaw+Math.PI,rise:t=>arm.rise(length-t)});
        if(turn){
          const t=world(turn),a=t.x-stop.x,b=t.z-stop.z,len=Math.hypot(a,b);
          dst.arms.push({yaw:Math.atan2(a,b),w:1.34,len,rise:d=>lerp(stop.y,t.y,d/len)+.046});
          corners.push(dst);
        }
      }
      corners.push(j);
    }
    const nodes=[...forks,...corners].filter(n=>n.arms.length>=2);
    const palette=['memorial','garden','fountain'];
    group.ornaments=[];
    for(const n of nodes){
      n.east=n.ids.some(i=>plots.get(i)?.region);
      for(const a of n.arms){
        a.x=Math.sin(a.yaw);a.z=Math.cos(a.yaw);
        a.yaw=Math.atan2(a.x,a.z);
      }
      n.arms.sort((a,b)=>a.yaw-b.yaw);
      // A three-lot junction on a hillside may meet several raised lanes.
      if(n.fork)for(const a of n.arms)n.y=Math.max(n.y,a.rise(0)-.037);
      n.y+=.115;
      if(n.arms.length<3||!palette.length||r.wet(n.x,n.z))continue;
      if(group.ornaments.some(o=>Math.hypot(o.x-n.x,o.z-n.z)<24))continue;
      const space=Math.min(...n.arms.map(a=>a.len));
      if(space<2.85||n.arms.some(a=>Math.abs(a.rise(2.7)-n.y)>.88))continue;
      // A constricted junction keeps its full carriageway. Never move
      // the island into a vacant building plot to make it fit.
      const rad=n.fork?1.65:clamp(space*.33,1.18,1.54);
      const mask=GloryRiverBlocks.grid(n.x,n.z,32);
      for(const i of n.ids){
        const p=plots.get(i);
        if(p)mask.stamp(p.mesh,p.origin.y+1.36);
      }
      if(!mask.footprint({x:n.x,z:n.z,nx:0,nz:1,w:2*rad+3.35,d:2*rad+3.35}))continue;
      const town=n.ids.some(i=>plots.get(i)?.streets==='city');
      const sum=n.ids.reduce((s,i)=>s+i,0);
      const choice=(sum+(town?0:2))%palette.length;
      const kind=palette.splice(choice,1)[0];
      n.island=rad;
      if(n.street)n.street.islandAt=n.street.lanes[0].p.z;
      group.ornaments.push({x:n.x,y:n.y+.024,z:n.z,kind,r:rad,yaw:n.arms[0].yaw});
    }
    return nodes;
  }

  // Join consecutive kerbs with tangent curves. Each approach has its own
  // width and grade, including the steeper approaches to the water's edge.
  function apron(k,n){
    const {p,tri,quad}=k;
    // Sample the grades once per approach, not for every paving vertex.
    const arms=n.arms.map(a=>{
      const samples=Array.from({length:17},(_,i)=>a.rise(Math.min(i*.5,a.len))-n.y);
      return {...a,height:d=>{
        const i=Math.min(15,Math.floor(d*2));
        return lerp(samples[i],samples[i+1],Math.min(1,d*2-i));
      }};
    });
    const road=n.east?0xd3b184:0xbaac96,stone=n.east?0xe2c18f:0xd6c6ac;
    const hub=p(0,.045,0);
    const reach=a=>Math.min(a.len,(n.island?5.96:4.67)+.18*a.w);
    function level(x,z){
      let y=-Infinity;
      for(const a of arms){
        const d=x*a.x+z*a.z;
        if(d<0)continue;
        const side=Math.abs(x*a.z-z*a.x);
        const h=a.height(d);
        y=Math.max(y,h-.28*Math.max(0,side-a.w));
      }
      return lerp(.045,Math.max(-.82,y)+.055,ease(Math.hypot(x,z)/2.05));
    }
    const vertex=(x,z,h=0)=>p(x,level(x,z)+h,z);
    const xy=(a,d,s)=>[d*a.x+s*a.z,d*a.z-s*a.x];
    function slice(pt,prev){
      const [x,z]=pt;
      const row=[hub];
      for(let j=1;j<=5;j++)row.push(vertex(x*j/5,z*j/5));
      if(prev){
        tri(road,hub,prev[1],row[1]);
        for(let j=1;j<5;j++)quad(road,prev[j],prev[j+1],row[j+1],row[j]);
      }
      return row;
    }
    for(let i=0;i<arms.length;i++){
      const a=arms[i],b=arms[(i+1)%arms.length];
      const l=reach(a),m=reach(b),phi=(b.yaw-a.yaw+Math.PI*2)%(Math.PI*2);
      let prev;
      for(let j=0;j<=6;j++)prev=slice(xy(a,l,a.w*(j/3-1)),prev);
      if(phi>Math.PI+.2||phi<.42)continue;
      const u=xy(a,l,a.w),v=xy(b,m,-b.w);
      // Both handles run along the tangent of their street. On a T or
      // broad Y a small outward flare keeps space to pass on either side.
      const h=Math.min(l,m)*.54;
      function curve(t){
        const f=ease(t),c=3*t*(1-t)*h;
        const x=lerp(u[0],v[0],f)-c*((1-t)*a.x+t*b.x);
        const z=lerp(u[1],v[1],f)-c*((1-t)*a.z+t*b.z);
        const d=Math.hypot(x,z)||1,gap=n.island?n.island+1.95-d:-1;
        const scale=1+Math.max(0,gap+.28*ease((.5-gap)*2))/d;
        return [x*scale,z*scale];
      }
      let edge;
      for(let j=0;j<=12;j++){
        const t=j/12,[x,z]=curve(t),c=curve(t-.003),d=curve(t+.003);
        const dx=d[0]-c[0],dz=d[1]-c[1],len=Math.hypot(dx,dz)||1;
        const point=(s,h)=>p(x-s*dz/len,level(x,z)+h,z+s*dx/len);
        const row=[point(-.07,.005),point(.13,.052),point(.51,.051),point(.51,-.75)];
        if(j){
          prev=slice([x,z],prev);
          for(let f=0;f<3;f++)quad(f===0?stone:f===1?0xa69a86:0x827465,edge[f],edge[f+1],row[f+1],row[f]);
        }
        edge=row;
      }
    }
    if(n.island){
      // A narrow ring of radial setts marks the lip of the raised island.
      const at=(a,r,h)=>vertex(Math.sin(a)*r,Math.cos(a)*r,h);
      for(let j=0;j<24;j++){
        const a=j*Math.PI/12,b=a+.245,s=n.island;
        quad(j%3===0?0xd1bea2:0xdccab0,at(a,s,.046),at(a,s+.46,.046),at(b,s+.46,.046),at(b,s,.046));
      }
    }
  }
  return {plan,draw,crossroads,junctions,apron};
})();
