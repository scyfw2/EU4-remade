'use strict';
// Plan the last step of an occupation in the 3D scene. The winning party
// reaches its real garrison posts after the local foot detail falls away.
window.GloryStreetFight=(()=>{
  const B=Ew4Battlefield;
  const clamp=t=>Math.max(0,Math.min(1,t));
  const ease=t=>(t=clamp(t),t*t*(3-2*t));
  const mix=(x,y,t)=>x+(y-x)*t;
  const turn=(x,y,t)=>x+Math.atan2(Math.sin(y-x),Math.cos(y-x))*t;
  const distance=(p,q)=>Math.hypot(q.x-p.x,q.z-p.z);
  const face=(p,q)=>-Math.atan2(q.z-p.z,q.x-p.x);

  const depth=(b,p)=>(p.x-b.x)*b.nx+(p.z-b.z)*b.nz;
  const offset=(b,d,w=0)=>({x:b.x+b.nx*d+b.nz*w,z:b.z+b.nz*d-b.nx*w,nx:b.nx,nz:b.nz});

  // Rasterise the two neighbouring blocks once. Sample the actual city and
  // district meshes, including extensions that are absent from the street map.
  function survey(a,d,st,{plots,terrain,districts,woods}){
    const home=u=>B.point(u.cell,st.width),A=home(a),D=home(d);
    const x=(A.x+D.x)/2,z=(A.y+D.y)/2,extent=77;
    const mask=GloryRiverBlocks.grid(x,z,4*extent+12);
    const near=p=>p&&Math.abs(p.origin.x-x)<extent+53&&Math.abs(p.origin.z-z)<extent+53;
    for(const plot of plots.values())if(near(plot)){
      mask.stamp(plot.mesh,plot.origin.y+1.42);
      // The roof projects over an open arch. Leave its actual passage
      // walkable, with a margin for the gate piers on each side.
      if(plot.streets==='stable'&&plot.columnSite){
        const {scale,angle}=plot.columnSite,c=Math.cos(angle)*scale,s=Math.sin(angle)*scale;
        for(let z=-18;z<-5;z+=.25)for(let x=-2.53;x<2.53;x+=.25){
          const i=mask.X(plot.origin.x+c*x+s*z),j=mask.Z(plot.origin.z+c*z-s*x);
          if(i>=0&&j>=0&&i<mask.n&&j<mask.n)mask.filled[j*mask.n+i]=0;
        }
      }
      for(const house of plot.outskirts||[])mask.footprint(house,true);
    }
    for(const g of districts.groups){
      const i=g.cells.find(id=>near(plots.get(id)));
      if(!g.mesh||i==null)continue;
      mask.stamp(g.mesh,plots.get(i).origin.y+1.52);
      for(const p of g.ornaments||[])mask.lane(p.x,p.z,p.x,p.z,p.r);
    }
    for(const u of st.units)if(u!==a&&u!==d&&u.layer!=='air'){
      const p=home(u);
      if(Math.hypot(p.x-x,p.y-z)<100)mask.lane(p.x,p.y,p.x,p.y,u.category==='fort'?25:12);
    }
    const tiles=new Set([a.cell,d.cell]);
    for(const i of [a.cell,d.cell])for(let j=0;j<6;j++)tiles.add(B.neighbor(i,j,st.width,st.height));
    for(const id of tiles)if(st.cells[id]){
      for(const t of woods?.stems(id)||[])mask.lane(t.x,t.z,t.x,t.z,t.r+.5);
      if(id!==a.cell&&id!==d.cell&&st.cells[id].installationKind){
        const p=B.point(id,st.width);mask.lane(p.x,p.y,p.x,p.y,23);
      }
    }
    // A shared riverbank is wet below the deck. Follow the same narrow
    // stone bridge as routeHeight rather than crossing the water directly.
    const bridges=terrain.spans.filter(b=>!b.native&&Math.abs(b.x-x)<extent+10&&Math.abs(b.z-z)<extent+10);
    const g=WatchStreets({traverse(){}},'field',1.5,{extent,blocked(u,v){
      const px=x+u,pz=z+v;
      if(mask.filled[mask.X(px)+mask.Z(pz)*mask.n])return true;
      if(!terrain.wet(px,pz)&&terrain.altitude(px,pz)>=2.8)return false;
      return !bridges.some(b=>{
        const dx=px-b.x,dz=pz-b.z;
        return Math.abs(dx*b.nz-dz*b.nx)<1.8&&Math.abs(dx*b.nx+dz*b.nz)<b.width/2+2;
      });
    }});
    const at=i=>({x:x+g.x(i),z:z+g.z(i)});
    const id=p=>g.id(p.x-x,p.z-z);
    const room=p=>Math.max(Math.abs(p.x-x),Math.abs(p.z-z))<extent?g.clear[id(p)]/g.K:0;
    function clear(p,q,r){
      const steps=Math.max(1,Math.ceil(distance(p,q)*2.5));
      for(let i=0;i<=steps;i++)if(room({x:mix(p.x,q.x,i/steps),z:mix(p.z,q.z,i/steps)})<r)return false;
      return true;
    }
    return {x,z,at,id,room,clear,g};
  }

  // Aim inward along a paved avenue. A monument, bridgehead or closed
  // courtyard can split it, so test several sections before a side lane.
  function street(plot,enemy,gun,map,away,guard,sites){
    const {origin:o}=plot,roads=[];
    function avenue(from,to,width){
      const len=distance(from,to);
      if(len<5)return;
      const u=(to.x-from.x)/len,v=(to.z-from.z)/len;
      for(const sign of [1,-1])roads.push({u:u*sign,v:v*sign,width,end:sign>0?to:from,len,paved:true});
    }
    for(const {from,to,width} of plot.streetEnds||[])avenue(from,to,width);
    // The loading apron and remount track are private roads, not shared
    // district exits. Survey them in their own rotated and scaled frame.
    const works=plot.program?.traffic&&plot.columnSite;
    if(works){
      const {angle,scale}=works,c=Math.cos(angle)*scale,s=Math.sin(angle)*scale;
      const at=([x,z])=>({x:o.x+c*x+s*z,z:o.z+c*z-s*x});
      for(const {path,width} of plot.program.traffic){
        for(let i=1;i<path.length;i++)avenue(at(path[i-1]),at(path[i]),width*scale);
      }
      if(plot.streets==='stable'){
        // The main track runs between pens. The paved cross aisle ends
        // before the hay stores on either side of the gatehouse.
        avenue(at([0,-22.4]),at([0,22.4]),4.9*scale);
        avenue(at([-14,-3]),at([14,-3]),3.7*scale);
      }
    }
    const angle=Math.atan2(enemy.z-o.z,enemy.x-o.x);
    for(let i=0;i<24;i++){
      const u=Math.cos(angle+i*Math.PI/12),v=Math.sin(angle+i*Math.PI/12);
      roads.push({u,v,width:2,end:{x:o.x+u*23,z:o.z+v*23},len:36});
    }
    // Distance through a landmark may be many times the straight-line
    // distance. Price both approaches before committing to a street.
    // In particular, do not send the guard around the outside of a cathedral.
    const {g}=map;
    function approach(home){
      const p=home.people[2]??home.people[0];
      const start=g.nearest(p.x-map.x,p.z-map.z,.62);
      if(start==null)return;
      const {dist}=g.field(start,.62);
      return q=>{
        const route=dist[map.id(q)]/g.K;
        return Number.isFinite(route)?route:160+distance(p,q);
      };
    }
    const advance=approach(away),response=approach(guard);
    if(!advance||!response)return;
    // Reuse the actual obstruction on a contested road, including a
    // quayside. On narrow approaches allow a slight shift along the street
    // so there is space for the gun crew and both firing files.
    let best;
    for(const site of sites){
      for(const sign of [-1,1]){
        const nx=sign*site.nx,nz=sign*site.nz;
        const frame={x:site.x,z:site.z,nx,nz};
        if(depth(frame,enemy)>-2||depth(frame,o)<1)continue;
        for(const shift of [0,1.5,-1.5,3,-3]){
          const centre=offset(frame,shift);
          const barrier={...centre,nx,nz,width:5.55*site.scale};
          for(const ahead of (gun?[14,12,10.5,9.3]:[11.2,9.2,7.6,6.1]))for(const behind of [3.4,2.85]){
            const A=offset(barrier,-ahead),D=offset(barrier,behind);
            if(!map.clear(A,D,.66)||map.room(A)<(gun?1.43:.75))continue;
            const value=128+ahead+behind-10*Math.abs(shift)-.24*advance(A)-.32*response(D);
            if(!best||value>best.value)best={A,D,u:-nx,v:-nz,width:barrier.width,
              value,paved:true,barrier,shared:true};
          }
        }
      }
    }
    if(best)return best;
    for(const {u,v,width,end,len,paved} of roads){
      const facing=(u*(enemy.x-o.x)+v*(enemy.z-o.z))/(distance(o,enemy)||1);
      if(facing<-.2&&!(works&&paved))continue;
      // A field gun stops at the avenue entrance and fires inwards.
      // The men defending the lane are always a local foot detail.
      for(const gap of gun?[18,16,13]:[15,12.6,9.3,7.6]){
        for(let inset=gun?-3:2;inset<=(gun?(works?11:7):Math.min(20,len-3));inset+=2){
          const point=s=>({x:end.x-u*s,z:end.z-v*s});
          const A=point(inset),D=point(inset+gap);
          if(distance(A,o)>(gun?34:31)||distance(D,o)>22||distance(A,o)<distance(D,o)+1)continue;
          if(!map.clear(A,D,.76))continue;
          // Centre the defenders in the open yard. Leave room for the
          // wheels and two gunners at the other end of the volley.
          if(works&&gun&&paved&&map.room(A)<1.8)continue;
          const room=Math.min(3,map.room(A))+Math.min(3.5,map.room(D));
          const C=point(inset+gap-Math.min(3.58,gap*.35));
          const barrier={...C,nx:-u,nz:-v};
          const homeSide=depth(barrier,enemy),townSide=depth(barrier,o);
          if(homeSide>-3)continue;
          const value=(paved?(works?37:20):0)+facing*29+room*3+width+gap*.65-
            (works?Math.max(0,distance(D,o)-10)*3:0)-
            Math.abs(inset-(gun?0:6))*(gun?1.45:.62)-Math.abs(distance(D,o)-8)*.65-
            advance(A)*.27-response(D)*.61+(gun?Math.min(4,map.room(A))*3:0);
          const score=value+Math.min(townSide,3)*1.45+Math.min(3,map.room(C))*2;
          if(!best||score>best.value)best={A,D,u,v,width,value:score,paved,barrier};
        }
      }
    }
    // A cathedral or a quay can close every radial street. Look for a
    // clear, offset approach along the outside blocks before giving up.
    // Keep the same stand-off for the gun, even on a very narrow road.
    if(!best){
      for(let i=-21;i<=21;i++){
        const az=angle+i*Math.PI/36;
        for(let r=13;r<=35;r+=2){
          const D={x:o.x+r*Math.cos(az),z:o.z+r*Math.sin(az)};
          if(map.room(D)<.64)continue;
          for(let j=-6;j<=6;j++){
            const a=az+j*Math.PI/16,u=Math.cos(a),v=Math.sin(a);
            const gap=gun?12.55:11.4,A={x:D.x+gap*u,z:D.z+gap*v};
            const barrier={x:D.x+3.15*u,z:D.z+3.15*v,nx:-u,nz:-v};
            if(depth(barrier,enemy)>-4||map.room(A)<(gun?1.25:.8)||!map.clear(A,D,.63))continue;
            const value=4*Math.min(map.room(A),3)+2*Math.min(map.room(D),3)+
              3*Math.min(map.room(barrier),3)-.28*advance(A)-.48*response(D)-.8*r-.7*Math.abs(j)-4*Math.max(0,r-27);
            if(!best||value>best.value)best={A,D,u,v,width:Math.min(5.8,map.room(barrier)*2),
              value,paved:false,barrier};
          }
        }
      }
    }
    return best;
  }

  // Read each real figure, including a partially selected file. A fight
  // interrupting a return never starts from a second, invisible muster.
  function capture(model,horse,gun){
    const {x,y,z}=model.position,yaw=model.rotation.y,size=model.scale.x;
    const c=Math.cos(yaw),s=Math.sin(yaw),d=model.userData;
    const people=[],n=d.slots?.length;
    function person(a,scale,angle){
      return {x:x+scale*(a.x*c+a.z*s),y:y+scale*(a.y||0),z:z+scale*(a.z*c-a.x*s),
        yaw:yaw+angle};
    }
    if(gun)people.push({x,y,z,yaw});
    else if(horse){
      for(const h of model.children.slice(0,n)){
        const p=person(h.position,size,h.rotation.y);
        people.push({...p,width:h.scale.x*size,height:h.scale.y*size});
      }
    }else{
      const scale=d.unit.scale.x*size;
      const flag=d.colours?.root;
      people.push(flag?.visible?person(flag.position,scale,flag.rotation.y+flag.children[0].rotation.y):
        person({x:-36,z:-43},scale,0));
      const officer=d.officer.actors[0];
      people.push(person(officer,scale,0));
      for(const [i,actor] of d.squad.actors.entries()){
        const k=Math.ceil(n/2)-1-i+(d.slots[i].front?0:n);
        people[k+2]=person(actor,scale,actor.facing||0);
      }
    }
    return {x,y,z,yaw,size,people,scale:gun||horse?0:d.unit.scale.x*size,gunScale:gun?d.scale:0,flag:!!d.colours?.root.visible};
  }

  // Reserve places within the visible street, keeping a clear line of fire
  // between the front files. Officers and colours follow the firing party.
  function deploy(map,base,enemy,home,horse,spacing,gun,barrier,side,fixed){
    const {g,at,clear,room}=map;
    const radius=.62,anchor=map.id(base);
    // The two fields of movement stop short of the boards. A column is
    // never allowed to take a shorter route through a defender's alley.
    let flow;
    if(fixed)flow=g.field(map.id(barrier),radius);
    else{
      const saved=g.clear.slice();
      try{
        for(let j=0;j<g.clear.length;j++){
          if(g.clear[j]&&side*((map.x+g.x(j)-barrier.x)*barrier.nx+
             (map.z+g.z(j)-barrier.z)*barrier.nz)<1.45)g.clear[j]=0;
        }
        flow=g.field(anchor,radius);
      }finally{g.clear.set(saved);}
    }
    const dir=face(base,enemy),u=Math.cos(dir),v=-Math.sin(dir);
    const occupied=[],spots=fixed??(gun?[base]:[]),available=i=>Number.isFinite(flow.dist[i]);
    const order=fixed||gun?[]:horse?home.people.map((_,i)=>i):home.people.slice(2).map((_,i)=>i+2).concat(1,0);
    for(const [j,i] of order.entries()){
      const forward=horse?j===0:j<Math.ceil((order.length-2)/2);
      const setback=horse?j*6.2:j<2?0:2.62*Math.floor(j/2);
      const lateral=horse?0:(j%2?1:-1)*(j<2?1.21:1.33);
      const ideal={x:base.x-u*setback-v*lateral,z:base.z-v*setback+u*lateral};
      let best,cost=Infinity;
      for(let h=-20;h<=20;h++)for(let l=-20;l<=20;l++){
        const index=anchor+h*g.N+l,p=at(index),space=room(p);
        if(space<radius||!available(index))continue;
        const ahead=(p.x-base.x)*u+(p.z-base.z)*v;
        const behind=side*depth(barrier,p);
        if(ahead>1.39||behind<(horse?3.8:2.03))continue;
        let value=distance(p,ideal)+Math.max(0,(horse?1.8:1.22)-space)*6;
        // The first pair uses the cart. The remainder use corners near
        // the firing lane, avoiding a dense block in the middle of a road.
        if(!horse&&j<2&&side===1)value+=Math.abs(behind-2.73)*2;
        if(!horse&&j>=2&&i>=2)value+=Math.max(0,space-1.85)*1.31;
        if(value>=cost)continue;
        for(const q of occupied){
          const min=horse?Math.hypot(((p.x-q.x)*u+(p.z-q.z)*v)*.51,(p.x-q.x)*v-(p.z-q.z)*u):distance(p,q);
          value+=Math.max(0,spacing-min)*35;
        }
        if(value>=cost)continue;
        if(!clear(base,p,radius))value+=15;
        if(!clear(p,enemy,radius))value+=forward?26:9;
        if(horse&&!clear({x:p.x-u*3.1,z:p.z-v*3.1},{x:p.x+u*3.75,z:p.z+v*3.75},.84))value+=19;
        if(value<cost){cost=value;best=p;}
      }
      if(!best)return;
      occupied.push(best);spots[i]=best;
    }
    const tracks=[];
    for(const [i,homePoint] of home.people.entries()){
      const q=spots[i];
      // The temporary defenders have no real map position. Start them
      // behind their cover if a normal garrison post would be across it.
      let p=homePoint;
      if(!fixed&&side*depth(barrier,p)<1.45){
        if(side===1)p={...p,...q,y:barrier.y,yaw:face(q,enemy)};
        else{
          const j=g.nearest(p.x-map.x,p.z-map.z,radius,available);
          if(j==null)return;
          p={...p,...at(j)};
        }
      }
      const start=g.nearest(p.x-map.x,p.z-map.z,radius,available);
      if(start==null)return;
      let route,throat,postDistance;
      if(fixed){
        // Walk backwards from the final garrison post through the breach
        // to the firing mark. Never trim out this mandatory waypoint.
        const half=sign=>{
          const end=sign>0?start:map.id(q);
          return g.trace(end,flow,radius).map(at).slice(0,-1);
        };
        const wing=(horse||gun?0:(i%2?.68:-.68))*Math.min(1,barrier.width/5.6);
        const mouth=offset(barrier,0,wing);
        throat=clear(offset(mouth,-1),offset(mouth,1),radius)?mouth:barrier;
        route=[...half(1),offset(throat,1.05),throat,offset(throat,-1.05),...half(-1).reverse()];
      }else{
        route=g.trace(start,flow,radius).map(at);
        // Branch off the shared approach once the assigned post is visible.
        const cut=route.findIndex(x=>clear(x,q,radius));
        if(cut>=0)route.length=cut+1;
        else route.push(...g.trace(map.id(q),flow,radius).reverse().map(at));
        if(route.length>1&&clear(p,route[1],radius))route.shift();
      }
      const points=[p,...route,q];
      let length=0;
      const legs=[];
      for(let k=1;k<points.length;k++){
        const a=points[k-1],b=points[k],span=distance(a,b);
        if(span<.04)continue;
        legs.push({a,b,span,start:length,yaw:face(a,b)});length+=span;
        if(b===throat)postDistance=length;
      }
      tracks.push({legs,length,p,q,yaw:face(q,enemy),postDistance});
    }
    return {base,dir,home,horse,gun,tracks};
  }

  function sample(track,t,back,height){
    const {p,q,yaw,legs,length}=track;
    const travel=length*t;
    if(!legs.length)return {...q,y:height(q.x,q.z),walk:0,yaw,travel};
    const j=legs.findIndex(l=>l.start+l.span>=travel);
    const k=j<0?legs.length-1:j,l=legs[k];
    const f=clamp((travel-l.start)/l.span);
    const x=mix(l.a.x,l.b.x,f),z=mix(l.a.z,l.b.z,f);
    // Ease the turn, not the line. Cutting the corner would put the
    // outside boot through a wall at a right-angle junction.
    let heading=l.yaw;
    const prior=legs[k-1],next=legs[k+1];
    if(prior&&f<.5)heading=turn(prior.yaw,heading,.5+.5*ease(f*l.span/Math.min(1,l.span*.5)));
    if(next&&f>.5)heading=turn(next.yaw,heading,.5+.5*ease((1-f)*l.span/Math.min(1,l.span*.5)));
    const a=ease(t/.085),b=ease((1-t)/.11);
    heading=turn(p.yaw,heading+(back?Math.PI:0),a);
    return {x,y:mix(p.y,height(x,z),a),z,yaw:turn(yaw,heading,b),travel,
      walk:a*b*clamp(length/5)};
  }
  function create(env,modelFor,height,scale,view){
    let plan;
    const team=id=>plan?.teams.get(id);
    function clear(){
      if(!plan)return;
      plan=null;view.sync();
    }
    function begin(st,a,d,now,speed,sites=[]){
      const plot=env.plots.get(d.cell);
      const A=modelFor(a.id),D=modelFor(d.id),gun=a.category==='artillery',horse=a.category==='cavalry';
      if(!A||!D?.userData.squad||!plot?.yard||
        (gun?!A.userData.bore&&!A.userData.salvo:horse?!A.userData.cues:!A.userData.squad||A.userData.kind===5))return;
      const enemy=B.point(a.cell,st.width),map=survey(a,d,st,env);
      const moving=capture(A,horse,gun),defending=capture(D,false,false);
      const lane=street(plot,{x:enemy.x,z:enemy.y},gun,map,moving,defending,sites);
      if(!lane)return;
      const barrier=lane.barrier;
      barrier.aim=lane.A;
      barrier.width??=Math.min(7.2,Math.max(3.6,2*map.room(barrier)+.75));
      barrier.y=Math.max(height(barrier.x,barrier.z),plot.origin.y+.19);
      const away=deploy(map,lane.A,lane.D,moving,horse,horse?3.4:2.8,gun,barrier,-1);
      const guard=deploy(map,lane.D,lane.A,defending,false,2.65,false,barrier,1);
      if(!away||!guard)return;
      barrier.keepClear=[...away.tracks,...guard.tracks].map(t=>t.q);
      const teams=new Map([[a.id,{...away,cell:a.cell}],[d.id,{...guard,cell:d.cell}]]);
      const length=Math.max(...[...away.tracks,...guard.tracks].map(r=>r.length));
      const duration=Math.min(2850,Math.max(1160,590+length*24))/speed;
      const size=Math.min(.088,.075+lane.width*.0023);
      const floor=(x,z)=>Math.max(height(x,z),plot.origin.y+.39*ease((30-Math.hypot(x-plot.origin.x,z-plot.origin.z))/6));
      const rush=horse&&/\.(?:light|heavy)_cavalry\./.test(a.profile);
      plan={teams,cell:d.cell,defender:d.id,now,speed,duration,lane,barrier,size,floor,map,progress:0,rush};
      return duration;
    }

    // Take the real town posts as the end of the entry. Reversing this
    // short route walks the winners from their firing positions straight
    // to their new garrison, without retracing the approach from the field.
    function occupy(f,a,now){
      const last=f.teams.get(a.id),model=modelFor(a.id);
      if(!last||!model)return;
      const {horse,gun}=last;
      const home=capture(model,horse,gun);
      const marks=last.tracks.map(t=>t.q);
      if(home.people.length!==marks.length)return;
      const t=deploy(f.map,f.lane.A,f.lane.D,home,horse,0,gun,f.barrier,-1,marks);
      if(!t)return;
      // Only one file can pass the cart at a time. Equal pace on shared
      // road segments prevents a man headed for a distant post overtaking
      // the leading file at the gap. Keep the original order of actor IDs.
      const light=f.rush&&a.profile.includes('.light_cavalry.');
      const pace=f.rush?(light?51:61):horse?36:gun?68:40;
      const queue=t.tracks.slice().sort((p,q)=>(p.length-p.postDistance)-(q.length-q.postDistance));
      let next=0,total=0;
      for(const track of queue){
        const approach=(track.length-track.postDistance)*pace;
        track.delay=Math.max(0,next-approach);
        track.span=track.length*pace;
        next=track.delay+approach+(f.rush?pace*7.55:horse?298:112);
        total=Math.max(total,track.delay+track.span);
      }
      const teams=new Map([[a.id,{...t,cell:a.cell}]]);
      const duration=Math.min(f.rush?4650:3450,Math.max(1260,total))/f.speed;
      plan={...f,teams,back:now,passage:total,duration:duration/.84};
      if(f.rush){
        // The cart yields to the leading forefeet, before the saddle
        // reaches its centre. Derive the cue from that rider's actual path.
        const lead=queue[0];
        const reach=Math.min(2.95,(lead.length-lead.postDistance)*.63);
        plan.contact=(lead.length-lead.postDistance-reach)*pace/total*duration;
        for(const track of queue)track.throat=track.delay+(track.length-track.postDistance)*pace;
        plan.pace=pace;
        teams.set(f.defender,f.teams.get(f.defender));
      }
      return duration;
    }
    function sync(st,now,motions,skip){
      if(!plan)return false;
      if(skip){clear();return true;}
      const f=plan;
      for(const [id,t] of f.teams){
        if(motions.has(id)||!st.units.some(u=>u.id===id&&u.cell===t.cell))f.teams.delete(id);
      }
      if(!f.teams.size){clear();return true;}
      const returning=f.back!=null;
      f.progress=returning?1-clamp((now-f.back)/(f.duration*.84)):clamp((now-f.now)/f.duration);
      // On a short approach the file may reach its posts before the
      // last defender falls. Keep that detail in the street until removal.
      if(returning&&!f.progress&&!f.teams.has(f.defender)){clear();return true;}
      const focus=[{x:f.barrier.x,y:f.barrier.y+1.4,z:f.barrier.z,radius:5}];
      for(const [id,t] of f.teams){
        // The threatened street forms up first. A short defensive dash
        // should not take as long as the attacking march across the tile.
        const back=returning&&id!==f.defender;
        const u=id===f.defender?(returning?1:clamp(f.progress/.8)):f.progress,home=t.home,k=ease(u/.35);
        const people=t.tracks.map((track,i)=>{
          const lag=(t.gun||t.horse?i:i<2?3+i:i-2)*.032;
          const raw=clamp((u-lag)/(1-lag));
          const step=back?1-clamp(((1-u)*f.passage-track.delay)/track.span):raw*.64+.36*ease(raw);
          const p=sample(track,step,back,f.floor);
          if(!back&&!t.gun&&!t.horse&&i>=2){
            const defending=id===f.defender;
            const shelter=defending||f.map.room(track.q)<2.5;
            if(shelter)p.cover=ease((step-.68)/.32)*(defending?(i%2?.96:.75):.66);
          }
          if(t.horse){
            if(back&&f.rush){
              // Per-horse phase, zero when this saddle crosses the sill.
              const gap=((1-u)*f.passage-track.throat)/f.pace;
              p.gap=gap;
              const leap=ease((gap+3.75)/3.95)*(1-ease((gap-.2)/3.9));
              p.y+=leap*.72;
              p.walk*=.64+.36*ease((gap+10)/5)*(1-ease((gap-4)/7));
            }
            p.width=mix(track.p.width,f.size/2.6,k);
            p.height=mix(track.p.height,f.size/2.6*1.08,k);
          }
          if(t.gun||t.horse||i>=2)focus.push({x:p.x,z:p.z,y:p.y+2.7,radius:6.4});
          return p;
        });
        const leader=people[t.gun||t.horse?0:2];
        // The gun follows the route itself. Blending toward its endpoints
        // would cut corners or compress its movement through the breach.
        if(t.gun){
          const {x,y,z,yaw,walk}=leader;
          t.pose={x,z,scale:mix(home.size,f.size/home.gunScale,ease(u/.19))};
          t.court={streetFight:true,entryPass:back,progress:u,entryAim:f.barrier,
            angle:yaw+Math.PI/2,yaw,y,walk,blend:1,route:t};
          continue;
        }
        const close=ease((u-.76)/.24);
        const axis=(key)=>mix(mix(home[key],leader[key],k),t.base[key],close);
        const x=axis('x'),z=axis('z'),y=mix(home.y,f.floor(x,z),k);
        const yaw=turn(turn(home.yaw,leader.yaw,k),t.dir,close);
        const walk=Math.max(...people.map(p=>p.walk));
        t.pose={x,z,scale:mix(home.size,scale,k)};
        t.court={streetFight:true,entryPass:back,rush:f.rush,progress:u,angle:yaw+Math.PI/2,yaw,y,walk,blend:1,file:0,show:0,
          column:{weight:1,placement:1,people,size:mix(home.scale,f.size,k),flag:home.flag?1:k}};
      }
      view.sync(f.cell,focus,ease(f.progress/.35));
      return true;
    }
    function place(id,pose){
      const t=team(id);
      if(!t?.court)return;
      Object.assign(pose,t.pose);
      return t.court;
    }
    return {clear,begin,occupy,sync,place,team,get current(){return plan;}};
  }
  return {create};
})();

;
'use strict';
// A cart turned across an avenue. Parts use the street frame, +Z into town.
// Resolve every pose from elapsed time, including a skip over the impact.
window.GloryBreach=(T,scene,discard)=>{
  const pi=Math.PI,clamp=t=>Math.max(0,Math.min(1,t));
  const transform=new T.Object3D(),joint=new T.Object3D(),matrix=new T.Matrix4(),color=new T.Color();
  let live;

  function build(root,seed){
    const batches=[],chunks=[];
    let state=seed|0;
    const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
    function batch(geometry,capacity){
      const mesh=new T.InstancedMesh(geometry,new T.MeshLambertMaterial(),capacity);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;
      mesh.count=0;root.add(mesh);batches.push(mesh);
      return mesh;
    }
    const wood=batch(new T.BoxGeometry(),176);
    const barrels=batch(new T.CylinderGeometry(.5,.5,1,12),16);
    const cloth=batch(new T.IcosahedronGeometry(.5,1),10);
    const iron=0x423a36,oak=0x90562e,cut=0xe1ab67;
    // Each chunk can carry several fittings (a wheel's tyre, iron hub,
    // spokes). They move as one rigid piece but share three draw calls.
    let chunk;
    function part(x,y,z,u,v,w,rx,ry,rz,h,delay=0){
      chunk={x,y,z,u,v,w,rx,ry,rz,h,delay,duration:.44+random()*.16,items:[]};
      chunks.push(chunk);
    }
    function item(mesh,c,x,y,z,w,h,d,rz=0,ry=0){
      joint.position.set(x,y,z);joint.scale.set(w,h,d);
      joint.rotation.set(0,ry,rz);joint.updateMatrix();
      const id=mesh.count++;
      mesh.setColorAt(id,color.setHex(c));
      chunk.items.push({mesh,id,local:joint.matrix.clone()});
    }
    for(const side of [-1,1]){
      // Two split halves of the cart floor, then the sideboards and straps.
      part(side*.88,.77,0,side*2.1,.119,side*.71,.03,side*1.507,side*.025,.98);
      for(let j=0;j<4;j++)item(wood,j%2?0x75412a:oak,0,0,(j-1.5)*.336,1.74,.19,.322);
      for(const face of [-1,1]){
        const z=face*.646;
        for(let j=0;j<3;j++){
          part(side*.88,1.03+j*.288,z,side*(1.79+j*.34),.323+.165*(face+1)*.5,side*(.62+random()*.33),
            face*1.58,side*1.58,.142*side,1.35-j*.17,.02*j);
          item(wood,j===1?0x874324:0xa46a3c,0,0,0,1.74,.264,.135);
          item(wood,cut,-side*.84,0,0,.069,.258,.14);
          item(wood,iron,side*.58,0,0,.144,.274,.176);
          item(wood,0xab9474,side*.58,0,face*.1,.076,.076,.045);
        }
      }
      // A wheel rolls clear, then falls on its outer face.
      part(0,.72,side*.827,side*2.1,.144,-side*1.02,side*1.5,.17,-side*3.28,.51,.048);
      for(let j=0;j<16;j++){
        const a=j*pi/8,c=Math.cos(a),s=Math.sin(a);
        item(wood,iron,c*.677,s*.677,0,.105,.282,.165,a);
        item(wood,oak,c*.599,s*.599,0,.09,.249,.125,a);
        if(j%2===0)item(wood,0xb47540,c*.304,s*.304,0,.586,.09,.097,a);
      }
      item(wood,iron,0,0,0,.292,.284,.292,pi/4);
      item(wood,cut,0,0,side*.13,.128,.13,.083);
      // Hooped casks make the outer stops. Both tip outwards after the hit.
      part(side*2.244,.756,-side*.267,side*2.12,1.06,side*.78,side*1.57,side<0?.38:-.17,.16,.32,.12);
      item(barrels,0x975727,0,0,0,1,1.51,1);
      for(const y of [-.58,0,.58])item(barrels,iron,0,y,0,1.041,.1,1.041);
      item(barrels,0xc99356,0,.761,0,.882,.035,.882);
      item(wood,0x67402b,0,.79,0,.76,.032,.036,0,.24);
      part(side*2.03,1.26,side*.42,side*2.61,.24,-side*.16,-1.52,-side*.23,0,.34,.09);
      item(wood,0x5d3924,0,0,0,.226,2.53,.238,side*.24);
      item(wood,cut,-side*.286,1.18,0,.215,.18,.229,side*.24);
    }
    // Staggered courses of sacks. Their delayed fall exposes the split bed.
    const stacks=[0,0];
    for(let row=0;row<2;row++)for(let j=0;j<4-row;j++){
      const x=(j-1.5+row*.5)*.85,side=x>0?1:-1;
      const h=stacks[side<0?0:1]++;
      part(x,1.89+row*.405,random()*.11,side*(2.01+.22*random()),.57+.392*Math.floor(h/2),
        -side*(h%2?.56:1.32),.23,side*.12,side*pi,1.14+random()*.81,.018+random()*.075);
      item(cloth,j%2?0xbba279:0xd2bc97,0,0,0,1.14,.594,1.02,.12*random(),.19*random());
    }
    for(let i=0;i<23;i++){
      const side=i%2?1:-1;
      part(side*random(),.87+random()*.73,random()*.42,side*(1.82+.66*random()),
        .079,random()*2.7-1.12,pi*(1+Math.floor(4*random())),random()*pi,side*pi,
        .96+random()*3.06,.018*random());
      item(wood,i%3?cut:oak,0,0,0,.13+random()*.53,.073,.077);
      chunk.splinter=true;
    }
    const {mesh:mist,puff}=GloryLoss.haze(T,root,24);
    function pose(t,mounted=false){
      // A mounted impact parts the loose timbers to the sides and
      // shoves the cart into the street. Keep the flight low and fast.
      const elapsed=mounted?t*1.62:t;
      for(const p of chunks){
        const q=clamp((elapsed-p.delay)/p.duration),bounce=clamp((elapsed-p.delay-p.duration)/.22);
        const slide=q*(1.29-.29*q),tilt=q+.061*Math.sin(pi*bounce);
        const y=p.y+(p.v-p.y)*q+(mounted?2:4)*p.h*q*(1-q)+.48*p.h*bounce*(1-bounce);
        transform.position.set(p.x+(p.u-p.x)*slide,y,p.z+(p.w-p.z+(mounted?1.21:0))*slide);
        transform.rotation.set(p.rx*tilt,p.ry*tilt,p.rz*tilt,'YXZ');
        transform.scale.setScalar(p.splinter&&q===0?0:1);
        transform.updateMatrix();
        for(const {mesh,id,local} of p.items)mesh.setMatrixAt(id,matrix.multiplyMatrices(transform.matrix,local));
      }
      for(const mesh of batches)mesh.instanceMatrix.needsUpdate=true;
      mist.count=0;
      // A short flash among the boards, then dust kicked up on both kerbs.
      if(!mounted&&t>0&&t<.154)puff(0,1.32,-.64,2,1.88,.1,0xffcc68,.97*(1-t/.154));
      for(let i=0;i<18;i++){
        const delay=i<10?(i%3)*.035:.45+(i%4)*.046;
        const u=clamp((t-delay)/(1.2-delay));
        if(!u||u>=1)continue;
        const side=i%2?1:-1,s=i*.73,fine=i<10;
        const x=side*(fine?.45+1.66*u:2)+.32*Math.sin(s+u);
        const radius=(fine?1.17:.75)+u*(fine?1.32:1.05);
        puff(x,(fine?1.25:.24)+u*(1.81+.73*Math.sin(s)),Math.cos(2*s)+u*.81,
          radius,radius*.82,s+side*u,i%3?0xc9b394:0x988374,.61*(1-u)*clamp(9*u));
      }
      mist.visible=mist.count>0;
      if(mist.visible)mist.instanceMatrix.needsUpdate=mist.instanceColor.needsUpdate=true;
    }
    pose(0);
    return {root,pose,batches:[...batches,mist]};
  }

  function begin(point,width,seed){
    clear();
    const root=new T.Group(),k=Math.max(2,Math.min(10,width||5.6))/5.6;
    root.name='Breachable street cart';
    root.position.set(point.x,point.y,point.z);
    root.rotation.y=Math.atan2(point.nx,point.nz);
    root.scale.set(k,Math.min(1.19,.88+.27*k),1);
    live=build(root,seed);scene.add(root);
    return root;
  }
  function breakAt(now,speed=1,mounted=false){
    if(!live)return 0;
    live.start=now;live.speed=speed;live.mounted=mounted;live.running=true;
    return 1200/speed;
  }
  function sync(time){
    if(!live?.running)return false;
    const t=Math.max(0,time-live.start)*live.speed/1000;
    live.pose(t,live.mounted);
    if(t>=1.2)live.running=false;
    return true;
  }
  function clear(){
    if(!live)return;
    for(const mesh of live.batches)mesh.dispose();
    discard(live.root);live=null;
  }
  return {begin,breakAt,sync,clear,get moving(){return !!live?.running;}};
};