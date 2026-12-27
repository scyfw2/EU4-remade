'use strict';
// A temporary obstruction follows the built street. It is independent of
// the architectural batches, map overlays, movement and defensive works.
window.GloryStreetBarricades=(()=>{
  function hostile(a,b,player){
    if(!a||!b||a.id===b.id)return false;
    // ClientGame publishes relation relative to the player, not to the
    // neighbouring owner. In a three-way war two enemies can also fight.
    const other=a.id===player?b:b.id===player?a:null;
    if(other?.relation)return other.relation==='hostile';
    return !a.neutral&&!b.neutral&&a.relation!=='neutral'&&b.relation!=='neutral'&&
      a.camp!=null&&b.camp!=null&&a.camp!==b.camp;
  }

  // In local coordinates X crosses the carriageway and Z follows traffic.
  function barricade({box,round,p,rect,link,cap,at,pick,random}){
    const oak=0x855331,iron=0x393333,bark=0x5f3924,cut=0xeac387;
    // A broken haycart with an iron tyre and six spokes on either side.
    function beam(c,x,y,u,v,z,w,d){
      const a=Math.atan2(v-y,u-x),dx=Math.sin(a)*w/2,dy=Math.cos(a)*w/2;
      const end=(x,y)=>[p(x-dx,y+dy,z+d/2),p(x+dx,y-dy,z+d/2),
                         p(x+dx,y-dy,z-d/2),p(x-dx,y+dy,z-d/2)];
      const lo=end(x,y),hi=end(u,v);
      link(c,lo,hi);cap(c,hi);cap(c,lo.reverse());
    }
    at(-.68,0,.13,()=>{
      box(bark,0,.64,0,3.23,.26,1.28);
      for(const s of [-1,1]){
        for(let j=0;j<3;j++)box(j===1?oak:0x9b5931,0,.89+j*.26,.61*s,3.21,.235,.14);
        for(const x of [-1.47,1.47])box(bark,x,.77,.69*s,.16,1.09,.11);
        const z=s*.84;
        for(let j=0;j<12;j++){
          const a=j*Math.PI/6,b=a+Math.PI/6;
          const x=.69*Math.sin(a),y=.68+.69*Math.cos(a);
          beam(iron,x,y,.69*Math.sin(b),.68+.69*Math.cos(b),z,.14,.16);
          if(!(j%2))beam(0xa97140,0,.68,x,y,z,.115,.135);
        }
        box(iron,0,.52,z,.31,.32,.42);
      }
      for(let j=0;j<3;j++)for(let k=0;k<3-j;k++){
        const x=k+j*.5-.98,y=1.56+j*.34,z=random()*.22-.1;
        const a=rect(x,y,z,.81,.62),b=rect(x,y+.19,z,.98,.82),c=rect(x,y+.37,z,.77,.6);
        const cloth=pick([0xc0a67e,0xe0cc9e,0xb6976d]);
        link(cloth,a,b);link(cloth,b,c);cap(cloth,c);
      }
    });
    // Haul the casks up against a pair of crossed, sharpened timbers.
    for(const [x,z] of [[2.12,-.57],[1.36,.63],[-2.34,.52]]){
      round(oak,x,-.15,z,.4,.86,.53);
      round(0x995e35,x,.71,z,.53,.74,.43);
      for(const y of [.19,.69,1.17])round(iron,x,y,z,y===.69?.55:.5,.11);
      round(0xb48653,x,1.45,z,.36,.03);
    }
    for(const x of [.96,1.99])for(const s of [-1,1]){
      const u=x+.13*s,v=u+.23*s;
      const a=rect(u,-.12,-s*1.23,.33,.38),b=rect(v,2.49,s*1.05,.33,.38);
      link(bark,a,b);link(cut,b,rect(v,2.98,s*1.49,.04,.04));
    }
    // Torn-up cobbles shore up the wheels. Lean broken planks against the cart.
    for(const s of [-1,1]){
      const x=s>0?-1.76:.46;
      for(let i=0;i<10;i++){
        round(pick([0x827465,0xb3a28e,0xb49375,0x765c4b]),
          x+random()*1.33-.7,-.23,(1.17+random()*.43)*s,.31,.45+random()*.23,.24,5);
      }
      const a=rect(x,-.1,1.45*s,.4,.15),b=rect(x-.81*s,2.57,.58*s,.4,.15);
      link(oak,a,b);cap(cut,b);
    }
    box(oak,1.54,1,.2,2.08,.29,.25);
    beam(bark,-2.54,.83,.75,2.34,-.97,.21,.21);
    beam(oak,-2.42,2.15,.94,.36,1,.19,.16);
  }

  // A shell scar is built up from a shallow blackened bowl, the lifted rim
  // of the pavement and a sparse spray of broken stones. No ground decal.
  function crater({p,link,cap,round,random,pick}){
    const N=17,profile=Array.from({length:N},(_,j)=>{
      const a=j*Math.PI*2/N,r=.84+.3*random();
      return [r*Math.sin(a),r*Math.cos(a)*.82,.72+random()*.47];
    });
    const ring=(r,y)=>profile.map(([x,z,h])=>p(r*x,h*y,r*z));
    const rim=ring(.84,.25),inner=ring(.57,.08),base=ring(1.28,.035);
    link(0x655142,base,rim);link(0x372d26,rim,inner);cap(0x241f1d,inner);
    for(let j=0;j<N;j++){
      const [x,z]=profile[j],s=.067+random()*.136,k=.83+random()*.48;
      round(pick([0x8c7560,0x715743,0xb39c81,0x57463b]),x*k,.037,z*k,s,.1+random()*.19,s*.67,5);
      if(j%3===0)round(0x493a31,x*1.49,.038,z*1.45,s*.47,.094,.054,5);
    }
  }
  function damage(p,road,grid,r){
    const scars=[];
    for(const side of [-1,1]){
      for(const d of [6.68,5.97,7.8,5.43,8.85]){
        const x=p.x+side*p.nx*d,z=p.z+side*p.nz*d;
        const q=road.reduce((a,b)=>Math.hypot(a.x-x,a.z-z)<Math.hypot(b.x-x,b.z-z)?a:b);
        // Sometimes the connector itself is shorter than the barricade.
        // Continue along the adjoining road beyond its last surveyed point.
        const ox=x-q.x,oz=z-q.z,k=ox*q.nx+oz*q.nz;
        const size=(side<0?1.41:1.14)*(d>8?.76:1);
        const a={x:q.x+k*q.nx+q.nz*side*.47,z:q.z+k*q.nz-q.nx*side*.47,
          nx:q.nx,nz:q.nz,w:2.65*size,d:2.37*size};
        if(r.wet(a.x,a.z)||!grid.footprint(a)||p.guards.some(g=>Math.hypot(g.x-a.x,g.z-a.z)<size+1.17))continue;
        scars.push({x:a.x,y:q.y+.066,z:a.z,size});break;
      }
    }
    // On a narrow street the island can occupy one approach and a
    // building the other. A smaller impact fits beside the wheel tracks.
    if(!scars.length){
      for(const q of road)for(const lateral of [1.65,-1.65,0]){
        const x=q.x+q.nz*lateral,z=q.z-q.nx*lateral,size=.66;
        if(Math.hypot(p.x-x,p.z-z)<3.19||r.wet(x,z))continue;
        if(p.guards.some(g=>Math.hypot(g.x-x,g.z-z)<1.86))continue;
        if(grid.footprint({x,z,nx:q.nx,nz:q.nz,w:1.91,d:1.79}))return [{x,y:q.y+.073,z,size}];
      }
    }
    return scars;
  }

  function routes(e,r,cutSide){
    if(e.promenade){
      // Both embankments share the same river, but each walk needs its
      // own closure. Stagger them clear of the trees at the midpoint.
      for(const i of [e.a,e.b])for(const bank of r.banks.get(i)||[]){
        const run=bank.runs?.find(q=>q.across?.includes(e.a)&&q.across.includes(e.b));
        if(!run)continue;
        return [-1,1].map(s=>run.line.filter(p=>p.s>3&&p.s<run.len-3).map(p=>{
          const d=s*(p.w+3.52);
          return {x:p.x+p.nx*d,z:p.z+p.nz*d,y:bank.deck,nx:p.nz,nz:-p.nx,
            score:Math.abs(p.s-run.len*.5-s*3.8)};
        }));
      }
      return [];
    }
    const {from,to,court,dx,dz,lanes=[]}=e,road=[];
    if(e.frontage){
      // The pair shares one lateral street, so block its actual course.
      // Do not place a cart across the facades where a spur used to be.
      for(const {p,q,length,half,grade} of lanes){
        const u=(q.x-p.x)/length,v=(q.z-p.z)/length;
        const nx=dz*u+dx*v,nz=dz*v-dx*u;
        for(let d=.5;d<length-2;d+=.5){
          road.push({x:e.x+dz*p.x+dx*p.z+nx*d,z:e.z+dz*p.z-dx*p.x+nz*d,
            y:e.floor+grade(d/length)+.04,nx,nz,width:half*2+.86,score:Math.abs(d-4)});
        }
      }
      return [road];
    }
    // At a fork, close the approach on the isolated lot's side of the
    // junction. Leave the side street open between the friendly lots.
    const aim=cutSide&&lanes.length?cutSide*Math.max(...lanes.map(l=>cutSide*l.p.z+l.half+2)):0;
    // A raised island leaves the approach to the junction as the line
    // of defence. Follow the surveyed gate axes a few steps into the lot.
    const island=e.islandAt;
    const mid=island??(from.z+to.z)/2,half=island==null?Math.max(0,(to.z-from.z)/2-1.24):9.5;
    for(let i=-Math.floor(2*half);i<=Math.floor(2*half);i++){
      const d=mid+i/2,at=Math.max(from.z,Math.min(to.z,d));
      const lip=d<from.z?from:d>to.z?to:null;
      const slope=lip?(lip.slope||0):court?(court.center(d+.08)-court.center(d-.08))/.16:0;
      const u=(court?.center(at)??0)+(d-at)*slope;
      const length=Math.hypot(1,slope);
      const nx=(dx+dz*slope)/length,nz=(dz-dx*slope)/length;
      const end=d<0?from:to;
      const x=e.x+dx*d+dz*u,z=e.z+dz*d-dx*u;
      const y=e.floor+(court?court.height(at):end.y*d/(end.z||1))+.06;
      const corner=lanes.some(l=>Math.abs(d-l.p.z)<l.half+1.58);
      const width=2*(court?.width(d)??2.25)+.86;
      const cost=island==null?Math.abs(d-aim):Math.abs(Math.abs(d-mid)-6.42)+(cutSide*(d-mid)<0?4:0);
      road.push({x,y,z,nx,nz,width,score:cost+(corner?3:0)+(r.wet(x,z)?6:0)});
    }
    return [road];
  }

  // Reserve a file of infantry on each bank of the road, clear of the
  // wheels and stakes. Keep their feet on the grade of the approach.
  function sentries(p,scale,road,grid){
    const guards=[];
    for(const side of [-1,1]){
      for(const lane of [-.98,.98,0]){
        if(lane===0&&guards.some(g=>g.side===side))break;
        for(const d of [3.19,3.79,4.43]){
          const x=p.x+side*scale*(p.nx*d+p.nz*lane);
          const z=p.z+side*scale*(p.nz*d-p.nx*lane);
          if(!grid.footprint({x,z,nx:p.nx,nz:p.nz,w:1.85*scale,d:2.42*scale}))continue;
          let y=p.y,nearest=Infinity;
          for(const a of road){
            const dist=(a.x-x)**2+(a.z-z)**2;
            if(dist<nearest){nearest=dist;y=a.y;}
          }
          guards.push({x,y,z,side,kneel:lane<0});
          break;
        }
      }
    }
    return guards;
  }

  function survey({x,y,z},g,plots,positions,n=108){
    const grid=GloryRiverBlocks.grid(x,z,n);
    grid.stamp(g.mesh,y+1.45);
    for(const o of g.ornaments||[])grid.lane(o.x,o.z,o.x,o.z,o.r+.27);
    for(const id of g.cells){
      const plot=plots.get(id);
      if(!plot){
        // Harbour buildings are baked into the coast, not into a town mesh.
        const q=positions.get(id);
        if(!q?.berth)continue;
        const nx=Math.sin(q.angle),nz=Math.cos(q.angle);
        for(const [u,v,w,d] of [[-11,-17,24,9],[15,-17,17,9],[24,3.8,10,10]]){
          grid.footprint({x:q.x+u*nz+v*nx,z:q.y-u*nx+v*nz,nx,nz,w,d},true);
        }
        continue;
      }
      if(Math.hypot(plot.origin.x-x,plot.origin.z-z)>74)continue;
      grid.stamp(plot.mesh,plot.origin.y+1.43);
      for(const a of plot.outskirts||[])grid.footprint(a,true);
    }
    return grid;
  }

  function locate(road,g,plots,positions,r){
    if(!road.length)return;
    road.sort((a,b)=>a.score-b.score);
    const grid=survey(road[0],g,plots,positions);
    let best;
    scan:for(const fit of [1,.88,.75])for(const p of road){
      const scale=Math.max(.66,Math.min(1.12,(p.width??5.71)/5.45)*fit);
      if(!grid.footprint({...p,w:5.55*scale,d:3.56*scale}))continue;
      const guards=sentries(p,scale,road,grid);
      const sides=new Set(guards.map(g=>g.side)).size;
      if(sides===2){best={...p,scale,guards};break scan;}
      if(!best||guards.length>best.guards.length)best={...p,scale,guards};
    }
    if(best)best.scars=damage(best,road,grid,r);
    return best;
  }

  function create(T,scene,combine,discard,r){
    let mesh=null,stamp='';
    const embers=[],fires=[],active=new Set();
    let breached=null;
    // Leave the craters in the paving while the breakable cart replaces
    // the static cart and sentries on this particular approach.
    function open(edge){
      if(breached===edge)return;
      breached=edge;
      showFires();
      ranges();
    }
    function showFires(){
      embers.length=0;
      for(const fire of fires)if(fire.edge!==breached)embers.push(fire);
    }
    // Sentries occupy the tail of the static batch. Omit only the ranges
    // currently animated, even when another order rebuilds the district.
    function ranges(){
      if(!mesh)return;
      const geo=mesh.geometry,mat=Array.isArray(mesh.material)?mesh.material[0]:mesh.material;
      geo.clearGroups();
      mesh.material=mat;
      if(!active.size&&!breached)return;
      let start=0;
      function omit(first,count){
        if(first>start)geo.addGroup(start,first-start,0);
        start=first+count;
      }
      const sites=mesh.userData.barricades;
      if(breached)for(const post of sites)if(breached===post.edge)omit(post.cart,post.span);
      for(const post of sites){
        if((active.has(post.edge)||breached===post.edge)&&post.count)omit(post.start,post.count);
      }
      if(start){
        if(start<geo.attributes.position.count)geo.addGroup(start,geo.attributes.position.count-start,0);
        mesh.material=[mat];
      }
    }
    function mobilize(edge,on){
      if(on)active.add(edge);else active.delete(edge);
      ranges();
    }
    function sync(st,groups,plots,positions){
      const factions=new Map(st.factions.map(f=>[f.id,f]));
      const faction=i=>factions.get(st.cells[i].owner);
      const edges=[],cuts=new Map();
      for(const g of groups)for(const e of g.links){
        if(!hostile(faction(e.a),faction(e.b),st.playerFaction))continue;
        edges.push({e,g});
        for(const i of [e.a,e.b])cuts.set(i,(cuts.get(i)||0)+1);
      }
      const key=edges.map(({e,g})=>[g.mesh.id,e.a,e.b,faction(e.a).id,faction(e.b).id].join('/')).join(',');
      if(key===stamp)return false;
      if(mesh){discard(mesh);mesh=null;}
      fires.length=0;
      const parts=[],sentries=[],sites=[],uniforms=new Map();
      let count=0,offset=0;
      const append=part=>{
        parts.push(part);
        let len=0;
        part.traverse(m=>{if(m.isMesh)len+=m.geometry.index?.count??m.geometry.attributes.position.count;});
        offset+=len;return len;
      };
      for(const {e,g} of edges)for(const road of routes(e,r,Math.sign(cuts.get(e.b)-cuts.get(e.a)))){
        const q=locate(road,g,plots,positions,r);
        if(!q)continue;
        const part=GloryArchitecture.street(T,e.a*7919+e.b,barricade);
        part.position.set(q.x,q.y,q.z);
        part.rotation.y=Math.atan2(q.nx,q.nz)+(e.a%2)*Math.PI;
        part.scale.set(q.scale,1,q.scale);
        const cart=offset,span=append(part),edge=e.a+'/'+e.b;
        const phase=(e.a*17+e.b*29)%41,angle=part.rotation.y;
        for(const scar of q.scars){
          const pit=GloryArchitecture.street(T,e.a+e.b+parts.length,crater);
          pit.position.set(scar.x,scar.y,scar.z);
          pit.scale.setScalar(scar.size);pit.rotation.y=angle+.33;
          append(pit);
        }
        // Place the principal flame on the broken end of the cart. A
        // second, smaller tongue marks the splinters by the wheel.
        for(const [x,z,h,size] of [[-2.17,-.44,.67,2.47],[-1.58,-.78,.43,1.59],[1.65,.17,.81,1.31]]){
          fires.push({edge,x:q.x+q.scale*(x*Math.cos(angle)+z*Math.sin(angle)),
            y:q.z+q.scale*(z*Math.cos(angle)-x*Math.sin(angle)),floor:q.y+h,size:size*q.scale,phase:phase+x*7});
        }
        // Along a quayside the walk may run opposite the order of the lots.
        const a=positions.get(e.a),b=positions.get(e.b);
        const direction=(b.x-a.x)*q.nx+(b.y-a.y)*q.nz<0?-1:1;
        const start=count;
        for(const post of q.guards){
          const owner=post.owner=faction(post.side===direction?e.b:e.a).id;
          if(!uniforms.has(owner))uniforms.set(owner,GloryWorkDetail.uniform(st,owner));
          const team=GloryFoot.build(T,1,uniforms.get(owner),1,false);
          GloryFoot.pose(team,team.actors[0],[0,0,0],{walk:0,crouch:post.kneel ? .68 : 0,
            ready:.82,aim:0,fall:0,load:0,recoil:0});
          team.commit();
          team.mesh.position.set(post.x,post.y,post.z);
          team.mesh.rotation.y=Math.atan2(post.side*q.nz,-post.side*q.nx);
          team.mesh.scale.setScalar(.061*Math.min(q.scale,1));
          sentries.push(team.mesh);
          count+=team.mesh.geometry.attributes.position.count;
        }
        sites.push({a:e.a,b:e.b,edge,cart,span,start,count:count-start,...q});
      }
      if(parts.length){
        mesh=combine(parts.concat(sentries));mesh.name='Street barricades';
        for(const site of sites)site.start+=mesh.geometry.attributes.position.count-count;
        mesh.userData.barricades=sites;scene.add(mesh);ranges();
      }
      showFires();
      stamp=key;
      return true;
    }
    return {sync,embers,mobilize,open,get sites(){return mesh?.userData.barricades??[];}};
  }
  return {create,hostile,routes,survey};
})();

;
'use strict';
// Adjacent lots keep their real formations outside. Men at the roadblocks
// and on the cross streets act on the same clock, without issuing orders.
window.GloryStreetSkirmish=(T,scene,discard,r,districts,plots,positions,barricades)=>{
  const battles=new Map(),reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const F=GloryFoot,B=GloryStreetBarricades;
  const clamp=t=>Math.max(0,Math.min(1,t));
  const ease=t=>(t=clamp(t),t*t*(3-2*t));
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

  function roads(e){
    if(e.promenade)return B.routes(e,r,0);
    const list=e.frontage?[]:B.routes(e,r,0);
    if(list.length&&list[0].length<13){
      // On a very short connector (notably Dublin) the paving is almost
      // entirely on the two thresholds. Continue onto their level aprons.
      const {from,to}=e,mid=(from.z+to.z)/2;
      list[0]=Array.from({length:23},(_,i)=>{
        const d=mid+(i-11)*.5,t=clamp((d-from.z)/Math.max(.01,to.z-from.z));
        return {x:e.x+e.dx*d,z:e.z+e.dz*d,y:e.floor+from.y+(to.y-from.y)*t+.07,
          nx:e.dx,nz:e.dz,width:4.3};
      });
    }
    for(const {p,q,length,half,grade} of e.lanes||[]){
      if(length<.1)continue;
      // Each side of a junction is a distinct approach. Survey the paved
      // straight, not a chord across the inside corner of its continuation.
      const nx=(e.dz*(q.x-p.x)+e.dx*(q.z-p.z))/length;
      const nz=(e.dz*(q.z-p.z)-e.dx*(q.x-p.x))/length;
      const road=[];
      for(let d=.45;d<length;d+=.5)road.push({
        x:e.x+e.dz*p.x+e.dx*p.z+nx*d,z:e.z+e.dz*p.z-e.dx*p.x+nz*d,
        y:e.floor+grade(d/length)+.065,nx,nz,width:half*2});
      list.push(road);
    }
    return list.filter(l=>l.length);
  }

  const depth=(line,p)=>(p.x-line.x)*line.nx+(p.z-line.z)*line.nz;
  const face=(p,q)=>Math.atan2(p.z-q.z,q.x-p.x);

  // The city, works and stud are each a single baked mesh at this point.
  // Project their upper surfaces once, in the actual orientation of the lot.
  // A weak key lets an upgraded building release the obsolete survey.
  const surveys=new WeakMap();
  function heights(plot){
    const geo=plot.mesh.geometry;
    if(surveys.has(geo))return surveys.get(geo);
    const n=144,h=new Float32Array(n*n),v=geo.attributes.position.array;
    for(let i=0;i<v.length;i+=9){
      const y=v[i+1],u=v[i+4]-y,w=v[i+7]-y;
      if(y+Math.max(0,u,w)<2)continue;
      const x=v[i]*2+n/2,z=v[i+2]*2+n/2;
      const ax=2*(v[i+3]-v[i]),az=2*(v[i+5]-v[i+2]);
      const bx=2*(v[i+6]-v[i]),bz=2*(v[i+8]-v[i+2]);
      const det=ax*bz-az*bx;
      if(Math.abs(det)<.0001)continue;
      const l=Math.max(0,Math.ceil(x+Math.min(0,ax,bx))),r=Math.min(n-1,x+Math.max(0,ax,bx));
      const t=Math.max(0,Math.ceil(z+Math.min(0,az,bz))),b=Math.min(n-1,z+Math.max(0,az,bz));
      for(let j=t;j<=b;j++)for(let k=l;k<=r;k++){
        const a=((k-x)*bz-(j-z)*bx)/det,c=((j-z)*ax-(k-x)*az)/det;
        if(a>=-.0001&&c>=-.0001&&a+c<=1.0001)h[j*n+k]=Math.max(h[j*n+k],y+a*u+c*w);
      }
    }
    const o=plot.origin;
    const at=(x,z)=>{
      const i=Math.round(2*(x-o.x))+n/2,j=Math.round(2*(z-o.z))+n/2;
      return o.y+(i<0||i>=n||j<0||j>=n?0:h[j*n+i]);
    };
    surveys.set(geo,at);
    return at;
  }

  // Only a roof facing the attackers may supply sharpshooters. Check the
  // support under both feet, avoid the flag deck and chimneys, and reject
  // firing lines that would disappear into the ridge of the next house.
  function rooftops(plot,d,line,posts){
    if(!plot?.mesh?.geometry)return;
    const {origin:o,mast}=plot,at=heights(plot),possible=[];
    const aim=line.aim??{x:line.x-line.nx*8,z:line.z-line.nz*8};
    const clear=line.keepClear??[];
    for(let x=o.x-31;x<=o.x+31;x+=.75)for(let z=o.z-31;z<=o.z+31;z+=.75){
      const y=at(x,z);
      if(y-o.y<3.7||y-o.y>15||mast&&Math.hypot(x-o.x-mast.x,z-o.z-mast.z)<5.4)continue;
      const p={x,y,z},forward=depth(line,p),range=dist(p,aim);
      if(forward<2.35||forward>27||range<8||range>36||clear.some(q=>dist(q,p)<4.8))continue;
      const lateral=(x-line.x)*line.nz-(z-line.z)*line.nx;
      if(Math.abs(lateral)<3.85)continue;
      const c=(aim.x-x)/range,s=(aim.z-z)/range;
      const height=(u,v)=>at(x+c*u-s*v,z+s*u+c*v);
      const grade=Math.max(...[-.8,0,.8].flatMap(u=>[-.65,.65].map(v=>Math.abs(height(u,v)-y))));
      if(grade>.64)continue;
      const pitch=Math.atan2((line.y??o.y)+2.58-(y+2.86),range);
      if(pitch<-.62)continue;
      let open=true;
      for(let t=1;t<range;t+=.65)if(height(t,0)>y+2.46+t*Math.tan(pitch)){open=false;break;}
      if(!open)continue;
      const cornice=height(1.75,0)<y-2;
      const score=(cornice?4:0)-grade*5-Math.abs(forward-7)*.3-Math.abs(Math.abs(lateral)-9)*.22-
        Math.abs(y-o.y-7)*.29;
      possible.push({x,y:y+.05,z,cell:d.cell,road:0,kneel:true,roof:true,
        facing:face(p,aim),pitch,score,lateral});
    }
    possible.sort((p,q)=>q.score-p.score);
    if(!possible.length)return;
    const first=possible[0];posts.push(first);
    const second=possible.find(p=>p.lateral*first.lateral<0&&p.score>first.score-4.2);
    if(second)posts.push(second);
  }

  // Where the roofs are too steep, try a firing slit at a masonry corner.
  // The garrison's own street survey already excludes water and obstructions.
  function corner(plot,d,line,posts,{map,floor}){
    const at=heights(plot);
    let best;
    for(const side of [-1,1])for(let j=2.7;j<13;j+=.75)for(let k=4.8;k<=15;k+=.75){
      const x=line.x+j*line.nx+side*k*line.nz,z=line.z+j*line.nz-side*k*line.nx;
      const p={x,z},room=map.room(p);
      if(room<1||room>2.75||line.keepClear.some(q=>dist(q,p)<3.4))continue;
      const y=floor(x,z);
      if(at(x,z)>y+1.6||at(x+2*line.nz*side,z-2*line.nx*side)<y+2.8)continue;
      const score=10-room-.28*Math.abs(k-7)-.23*Math.abs(j-5);
      if(best&&score<=best.score||!map.clear(p,line.aim,.55))continue;
      best={x,y,z,cell:d.cell,road:0,shield:true,kneel:true,facing:face(p,line.aim),score};
    }
    if(best)posts.push(best);
  }

  function deploy(g,e,edge,barrier,aUnit,dUnit){
    const a=positions.get(e.a),b=positions.get(e.b);
    const lanes=roads(e),posts=[],sites=barricades.sites.filter(s=>s.edge===edge);
    if(!a||!b||!lanes.length)return posts;
    const grid=B.survey(lanes[0][lanes[0].length>>1],g,plots,positions,216);
    if(barrier){
      // The real entry column and the breach occupy the central approach.
      // Only the flanks can receive temporary men during an occupation.
      grid.footprint({...barrier,w:(barrier.width||5)+1.6,d:6.75},true);
      for(const p of barrier.keepClear??[])grid.lane(p.x,p.z,p.x,p.z,2.28);
    }
    const reserve=p=>grid.lane(p.x,p.z,p.x,p.z,.96);
    let line;
    const pickLine=road=>{
      if(barrier)return barrier;
      const mid=road[road.length>>1];
      if(!sites.length)return;
      const s=sites.reduce((u,v)=>dist(mid,u)<dist(mid,v)?u:v);
      const sign=depth(s,positions2D(dUnit.cell))<depth(s,positions2D(aUnit.cell))?-1:1;
      return {x:s.x,z:s.z,nx:sign*s.nx,nz:sign*s.nz};
    };
    function positions2D(i){const p=positions.get(i);return {x:p.x,z:p.y};}
    const safe=p=>!line||Math.abs(depth(line,p))>(barrier?1.75:1.48);
    const flank=p=>!barrier||Math.abs((p.x-line.x)*line.nz-(p.z-line.z)*line.nx)>(line.width??5)*.5+.98;
    const assign=(p,s,side,road,kneel)=>{
      const along=(b.x-a.x)*s.nx+(b.y-a.y)*s.nz;
      const towards=side*(along<0?-1:1);
      const cell=line?(depth(line,p)>0?dUnit:aUnit).cell:towards===1?e.b:e.a;
      const facing=line?face(p,line):Math.atan2(side*s.nz,-side*s.nx);
      posts.push({...p,cell,road,kneel,facing,shield:!!line});
      reserve(p);
    };
    const covered=new Set();
    for(const s of sites){
      // Use the two ranks already standing at a cart. The orientation of
      // a quay need not agree with the order of the two building IDs.
      const delta=l=>Math.min(...l.map(p=>dist(p,s)));
      const road=lanes.reduce((l,m)=>delta(l)<delta(m)?l:m);
      grid.footprint({...s,w:s.scale*5.5,d:s.scale*3.3},true);
      if(barrier||!s.guards.length)continue;
      line=pickLine(road);
      for(const p of s.guards)assign(p,s,p.side,lanes.indexOf(road),p.kneel);
      if(new Set(s.guards.map(p=>p.side)).size===2)covered.add(road);
    }
    for(const [index,road] of lanes.entries()){
      if(covered.has(road))continue;
      line=pickLine(road);
      // Stand either side of the lane centreline with a clear shot. Avoid
      // fountains, hay yards, walls and the file on the adjoining road.
      const clear=(p,k)=>safe(p)&&flank(p)&&grid.footprint({...p,w:1.55*k,d:1.66*k});
      const at=(p,u)=>({...p,x:p.x+p.nz*u,z:p.z-p.nx*u});
      // Look for a kerb with a house on the outside of the shoulder.
      // A narrow, unobstructed street can still use its near gutter.
      let pair,best=-Infinity;
      search:for(const gap of [11,8.6,6.4,4.2,3])for(const off of [1.42,-1.42,.86,-.86,0]){
        const k=gap<5?.71:.94;
        for(let n=0;n<road.length;n++){
          const i=(road.length>>1)+(n%2?(n+1)/2:-n/2);
          const l=road[i-Math.round(gap)],h=road[i+Math.round(gap)];
          if(!l||!h||Math.abs(off)>(l.width??5)*.5-.33)continue;
          const p=at(l,off),q=at(h,off);
          if(!clear(p,k)||!clear(q,k)||dist(p,q)<2.6)continue;
          const wall=v=>!grid.footprint({...at(v,off<0?-1.36:1.36),w:1.12,d:1.34});
          const score=gap*.32+Math.abs(off)+(wall(p)?3:0)+(wall(q)?3:0)-n*.065;
          if(score>best){best=score;pair={p,q,k};}
          if(score>10.1)break search;
        }
      }
      if(!pair&&line){
        // A barricade may exclude one entire half of a short branch.
        // Use one marksman safely on his own side instead of inventing
        // an opposing post across the street.
        shoulder:for(const p of road){
          const limit=(p.width??4.8)*.5+.28;
          for(const off of [0,limit,-limit,limit*.7,-limit*.7]){
            const spot=at(p,off);
            if(clear(spot,.84)){assign(spot,p,1,index,true);break shoulder;}
          }
        }
      }
      if(!pair)continue;
      const {p,q,k}=pair,len=dist(p,q),axis={nx:(q.x-p.x)/len,nz:(q.z-p.z)/len};
      for(const side of [-1,1]){
        const pos=side===1?q:p;
        if(barrier&&side>0&&depth(line,p)*depth(line,q)>0)continue;
        assign(pos,axis,side,index,side<0);
        if(len<7||barrier||line&&depth(line,p)*depth(line,q)>0)continue;
        for(const lane of [-1.74,1.74]){
          const wing=at(pos,lane);
          if(!clear(wing,k)||dist(wing,road.reduce((x,y)=>dist(x,wing)<dist(y,wing)?x:y))>(pos.width??5)*.5-.32)continue;
          assign(wing,axis,side,index,side>0);break;
        }
      }
    }
    return posts;
  }

  function begin(st,a,d,key,now,speed,barrier,entry){
    if(reduced.matches||!a||!d||battles.has(key))return;
    const lo=Math.min(a.cell,d.cell),hi=Math.max(a.cell,d.cell);
    const g=districts.groups.find(g=>g.cells.includes(lo)&&g.cells.includes(hi));
    const e=g?.links.find(l=>l.a===lo&&l.b===hi||l.a===hi&&l.b===lo);
    if(!e&&!barrier)return;
    const edge=e&&e.a+'/'+e.b;
    const posts=e?deploy(g,e,edge,barrier,a,d):[];
    if(barrier){
      const plot=plots.get(d.cell);
      rooftops(plot,d,barrier,posts);
      if(!posts.length&&plot&&entry)corner(plot,d,barrier,posts,entry);
    }
    if(!posts.length&&(!barrier||!edge))return;
    const root=new T.Group(),ranks=[];
    root.name='Cross-street volleys';
    root.userData.roads=new Set(posts.map(p=>p.road)).size;
    const center=posts[0]??barrier,size=barrier?.069:.061;
    root.userData.rooftops=posts.filter(p=>p.roof).length;
    root.position.set(center.x,center.y,center.z);
    for(const u of [a,d]){
      const file=posts.filter(p=>p.cell===u.cell);
      if(!file.length)continue;
      const team=F.build(T,1,GloryWorkDetail.uniform(st,u.owner),file.length,false);
      team.mesh.scale.setScalar(size);team.mesh.frustumCulled=false;
      root.add(team.mesh);
      for(const [i,p] of file.entries()){
        p.origin=[(p.x-center.x)/size,(p.y-center.y)/size,(p.z-center.z)/size];
        p.first=.51+.117*p.road+(u===a?0:.43)+.15*(i%2);
        p.period=2.54+.12*(p.road%3)+.06*(i%2);
        // Capture the level muzzle at discharge even if the next rendered
        // frame arrives after the recoil. Smoke does not follow the ramrod.
        F.pose(team,team.actors[i],p.origin,{facing:p.facing,ready:.84,walk:0,fall:0,
          aim:1,aimPitch:p.pitch,recoil:0,load:0,crouch:p.kneel?.78:0});
        p.muzzle=team.actors[i].muzzle.clone().multiplyScalar(size);
      }
      ranks.push({team,file});
    }
    function batch(color,count,opacity){
      const material=new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false});
      const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),material,Math.max(1,count));
      mesh.frustumCulled=false;root.add(mesh);return mesh;
    }
    const flash=batch(0xffb337,posts.length,.94),cloud=batch(0xf3e9d4,posts.length*3,.37);
    const battle={root,edge,ranks,now,speed,flash,cloud};
    battles.set(key,battle);if(edge)barricades.mobilize(edge,true);
    animate(battle,0);scene.add(root);
  }

  const transform=new T.Object3D();
  function puff(mesh,x,y,z,u,v,h,yaw,pitch=0){
    transform.position.set(x,y,z);transform.scale.set(u,v,h);
    transform.rotation.set(0,yaw,pitch,'YXZ');transform.updateMatrix();
    mesh.setMatrixAt(mesh.count++,transform.matrix);
  }
  function animate({ranks,flash,cloud},t){
    flash.count=cloud.count=0;
    for(const {team,file} of ranks){
      for(const [i,p] of file.entries()){
        const actor=team.actors[i],dt=t-p.first;
        const age=dt<0?dt:dt%p.period;
        const raised=dt<0?age:age>p.period-.45?age-p.period:age;
        const aim=ease((raised+.43)/.31)*(1-ease((raised-.13)/.28));
        const recoil=age<0?0:ease(age/.055)*(1-ease((age-.055)/.2));
        const load=age>.5&&age<2.06?(age-.5)/1.56:0;
        const cover=p.roof||p.shield?1-aim:age<0?0:ease((age-.18)/.23)*(1-ease((age-1.94)/.22));
        F.pose(team,actor,p.origin,{facing:p.facing,ready:.84,walk:0,fall:0,aim,recoil,load,
          cover,aimPitch:p.pitch,crouch:p.kneel?.78:0});
        if(age<0||age>1.17)continue;
        const {x,y,z}=p.muzzle,c=Math.cos(p.facing),s=-Math.sin(p.facing);
        if(age<.135){
          const size=1-ease(age/.135);
          puff(flash,x+c*.44,y,z+s*.44,1.22*size,.38*size,.41*size,p.facing,p.pitch);
        }
        for(let j=0;j<3;j++){
          const q=(age-j*.051)/1.05;
          if(q<0||q>1)continue;
          const v=(.36+1.28*Math.sqrt(q))*(1-ease((q-.4)/.6));
          const u=.35+1.74*q+.46*j,w=(j-1)*(.34+.65*q);
          puff(cloud,x+c*u-s*w,y+.19*j+1.65*q,z+s*u+c*w,v*1.24,v*.88,v,p.facing);
        }
      }
      team.commit();
    }
    for(const m of [flash,cloud])if(m.count)m.instanceMatrix.needsUpdate=true;
  }
  function finish(key){
    if(key==null){clear();return;}
    const b=battles.get(key);
    if(!b)return;
    battles.delete(key);
    if(b.edge)barricades.mobilize(b.edge,false);
    b.flash.dispose();b.cloud.dispose();discard(b.root);
  }
  function clear(){for(const key of battles.keys())finish(key);}
  function sync(time,skip){
    if(!battles.size)return false;
    if(skip||reduced.matches)clear();
    else for(const b of battles.values())animate(b,Math.max(0,time-b.now)*b.speed/1000);
    return true;
  }
  // Keep the main companies off the contested approach. A skewed road
  // or an embankment may carry its cart well away from the cell boundary.
  function reserve(mask){
    for(const s of barricades.sites){
      mask.footprint({...s,w:6.5*s.scale+2,d:10*s.scale+3},true);
      for(const p of s.guards)mask.lane(p.x,p.z,p.x,p.z,1.6);
    }
    for(const b of battles.values())for(const {file} of b.ranks)
      for(const p of file)if(!p.roof)mask.lane(p.x,p.z,p.x,p.z,1.7);
  }
  return {reserve,begin,finish,sync,clear,get sites(){return barricades.sites;},get moving(){return battles.size>0;}};
};
