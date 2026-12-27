'use strict';
// One street timetable feeds the inspection viewer and the live battle.
// Buildings use +Z as their frontage, with the parent transform applied
// only when sampling a route for a unit on the map.
window.WatchColumn=(()=>{
  const entries={
    fr:[9,2.4,8,16,7],
    gb:[7,4,15.6,11,15],
    common:[-6,6,-6,14,-6],
    pu:[0,4,0,14,1],
    au:[0,7,0,17,0],
    ru:[-4,4,-5,12,-6],
    es:[1,10,-4,16,-5],
    it:[-10,5,-6,15,-5],
    tk:[1,16,1,21,1],
    eg:[1,6,-2,13,0],
    us:[4,13,0,19,2],
    ca:[-2,9,-3,17,-3]
  };
  for(const city of window.GloryAsia?.list||[])entries[city.id]=city.street;
  const access=code=>entries[code]||[0,0,0,10,0];
  const PI=Math.PI;
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),mix=(a,b,k)=>a+(b-a)*k;
const ease=t=>(t=clamp(t),t*t*(3-2*t)),diff=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const polar=(a,r,w=0)=>[r*Math.sin(a)+w*Math.cos(a),r*Math.cos(a)-w*Math.sin(a)];
const angle=(a,b)=>Math.atan2(b[0]-a[0],b[1]-a[1]);
const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);

function path(points){
  const lengths=[0];
  for(let i=1;i<points.length;i++)lengths.push(lengths[i-1]+distance(points[i-1],points[i]));
  const total=lengths[lengths.length-1];
  function point(d){
    if(d<=0)return points[0];
    for(let i=1;i<points.length;i++)if(d<lengths[i]){
      const f=(d-lengths[i-1])/(lengths[i]-lengths[i-1]);
      return [mix(points[i-1][0],points[i][0],f),mix(points[i-1][1],points[i][1],f)];
    }
    return points[points.length-1];
  }
  return {point,total};
}

  // Allocate a timetable before the first frame so a column leaving a narrow
  // street also works in reverse. Nearer posts move out first. The following
  // file waits until its path is clear, instead of passing through that file.
  function schedule(plan,grid,through=false){
    const n=86,occupied=[];
    const span=Math.max(...plan.map(a=>a.path.total));
    const sep=a=>a.role==='gun'?3.2:.95;
    const ordered=plan.slice().sort((a,b)=>a.path.total-b.path.total);
    for(const a of ordered){
      const m=a.path.total,ratio=m/span;
      const length=Math.ceil(through?58+ratio*26:10+ratio*51);
      let best=Infinity,points;
      const vars=sep(a);
      for(let d=length-6;d<=Math.min(n,length+14);d+=4)for(let t=0;t<=n-d;t+=2){
        let cost=(t-(through?(1-ratio)*9:ratio*15))**2*.022+.025*(d-length)**2;
        const candidate=[];
        for(let i=0;i<=n;i++){
          const f=clamp((i-t)/d);
          const pt=a.path.point(f*m);
          candidate.push(pt);
          for(const b of occupied){
            const q=b.track[i],sum=vars+sep(b),dd=(pt[0]-q[0])**2+(pt[1]-q[1])**2;
            if(dd<sum*sum)cost+=(sum-Math.sqrt(dd))**2*32;
          }
          if(cost>=best)break;
        }
        if(cost<best){best=cost;points=candidate;}
      }
      a.track=points.map(p=>p.slice());occupied.push(a);
    }
    // Project the paths apart near corners. Constrain displacements by the
    // clearance field, then fair each path in time to keep footsteps smooth.
    const space=(x,z)=>grid.inside&&!grid.inside(x,z,1.2)?0:grid.clear[grid.id(x,z)]/grid.K;
    function nudge(a,p,dx,dz){
      const room=a.role==='gun'?2.5:.57;
      const [x,z]=p;
      if(space(x+dx,z+dz)>=room){p[0]+=dx;p[1]+=dz;}
      else if(space(x+dx,z)>=room)p[0]+=dx;
      else if(space(x,z+dz)>=room)p[1]+=dz;
    }
    for(let k=0;k<25;k++)for(let t=1;t<n;t++){
      for(let i=0;i<plan.length;i++){
        const a=plan[i],pt=a.track[t];
        const before=a.track[t-1],after=a.track[t+1];
        const smooth=k>21?.39:.2;
        nudge(a,pt,(before[0]+after[0]-2*pt[0])*smooth,(before[1]+after[1]-2*pt[1])*smooth);
        for(let j=0;j<i;j++){
          const b=plan[j],q=b.track[t],dx=pt[0]-q[0],dz=pt[1]-q[1];
          const gap=sep(a)+sep(b);
          if(dx*dx+dz*dz>=gap*gap)continue;
          const d=Math.sqrt(dx*dx+dz*dz),amount=(gap-d)*.37;
          const u=d?dx/d:1,v=d?dz/d:0;
          nudge(a,pt,u*amount,v*amount);nudge(b,q,-u*amount,-v*amount);
        }
      }
    }
    for(const a of plan){
      a.gather={total:n,point(t){
        const i=clamp(Math.floor(t),0,n-1),q=a.track[i],r=a.track[i+1];
        return [mix(q[0],r[0],clamp(t-i)),mix(q[1],r[1],clamp(t-i))];
      }};
    }
  }
// Draw positions and heading from the same reversible path, including
// the interval in which a second section waits for the first to get clear.
function timedRoute(actor,points,start,end,yaw){
  const travel=actor.path=path(points);
  actor.home=points[0];actor.homeYaw=yaw;
  actor.muster=points.at(-1);
  actor.prior=null;actor.yaw=yaw;
  const ticks=96;
  actor.gather={total:ticks,progress:t=>travel.total*clamp((t/ticks-start)/(end-start)),point(t){
    return travel.point(this.progress(t));
  }};
  actor.track=Array.from({length:ticks+1},(_,i)=>actor.gather.point(i));
}

function mountedPosts(clock,plan,grid,compact){
  for(const actor of plan){
    const i=actor.i,side=i%2?1:-1;
    // The flag and the officer ride out first, then split to cover the wings.
    const lane=side*(compact?(plan.length===3?[1,0]:[1.5,.5]):[2.5,.5,1.5])[Math.floor(i/2)];
    actor.lane=lane;
    actor.lateral=lane*4.22;actor.depth=i<2?32.3:33.45;actor.front=i>=2;
    const end=polar(clock,31.35,lane*4.22);
    // Scan from the road back towards the walls, keeping the entire mount
    // clear of buildings, canals, wagons and the other five saddles.
    const w=lane*4.22;
    let depth=31;
    for(let z=31;z>=15;z-=.25){
      const id=grid.id(...polar(clock,z,w));
      if(grid.clear[id]<1.55*grid.K||grid.y[id]>.9)break;
      depth=z;
    }
    const post=polar(clock,Math.max(depth+2.82,i<2?25.3:22.6),w);
    timedRoute(actor,[post,end],i<2?0:.08,1,clock);
  }
  return {clock,duration:3};
}
function factoryBattery(plan){
  // Axle positions on the paved loading court. The west gun goes first.
  // The crane and the timber pile narrow the road to a single passage.
  const routes=[
    [[2.67,-3.67],[1.36,3.2],[1.65,14.4],[4.53,20.7],[10.75,28.86]],
    [[-2.67,-3.67],[-1.49,3.2],[-1.9,15.5],[-4.53,20.7],[-10.75,28.86]],
    [[-2.67,4.67],[-2.33,10],[-2.33,18],[-5.51,31.88]],
    [[3.67,4.67],[.83,10],[.83,18],[5.51,31.88]]
  ];
  for(const actor of plan){
    const {i}=actor,gun=i>=2;
    const [start,end]=[[.41,1],[.39,.98],[0,.54],[.21,.76]][i];
    actor.lateral=[6.87,-6.87,-4.6,4.6][i];
    actor.front=gun;actor.depth=gun?34.65:30.4;
    timedRoute(actor,routes[i],start,end,0);
  }
  return {clock:0,duration:7.1};
}
class BlockedLane extends Error {}
function positions({kind,nation,town,grid:g,plan,branch,compact}){
  const pointOf=i=>[g.x(i),g.z(i)];
  const [x1,z1,x2,z2,gate]=access(nation);
  const clock=Math.asin(gate/30),busy=[];
  if(branch!=='foot'&&!nation){
    if(kind==='industry'&&branch==='gun')return factoryBattery(plan);
    const layout=kind==='city'?WatchMarket:WatchYard;
    return layout({kind,branch,plan,town,grid:g,timedRoute,polar,ease,mix});
  }
  if(branch==='horse')return mountedPosts(clock,plan,g,compact);
  const out=polar(clock,31.2);
  const exit=g.nearest(...out,1.52);
  const flow=g.field(exit,.6);
  // Each group starts from a landmark, a public street and an outer post.
  // Snap each foot to the deck, court or street surface, never to the rooftop.
  const sites=[[x1+1.3,z1],[x1-1.2,z1+.8],[x1-3.8,z1+1.15],[x1+3.8,z1+1.15],
    [x2-1.42,z2-3],[x2+1.42,z2-3],[x2-1.38,z2+.4],[x2+1.38,z2+.4],
    [gate-2.13,24.9],[gate+2.13,24.9]];
  const muster=(i,role)=>{
    if(compact){
      if(branch==='gun')return polar(clock,i<2?29.8:31.4,i<2?(i===0?4.8:-4.8):plan.length===3?0:(i===2?-3.4:3.4));
      const n=plan.length-2,front=Math.ceil(n/2);
      if(i<2)return polar(clock,29.6,(i?-1:1)*(front+1)*1.12);
      const j=i-2,lead=j<front;
      return polar(clock,lead?31.45:29.1,((lead?front:n-front)-1-2*(lead?j:j-front))*1.14);
    }
    if(role==='gun')return polar(clock,31.88,(i===2?-1:1)*5.51);
    if(i<2)return polar(clock,branch==='foot'?28.12:28.86,(i?-1:1)*(branch==='foot'?6.16:10.75));
    return polar(clock,i>=6?31.3:28.12,((i-2)%4-1.5)*2.45);
  };
  const taken=(p,r)=>busy.some(([q,s])=>distance(p,q)<r+s);
  const pick=(a,b,r,space,flow,limit=120)=>{
    const id=g.nearest(a,b,r,i=>flow.dist[i]<limit*g.K&&
      (g.y[i]<=.89||nation==='gb'&&Math.abs(g.x(i)-15.6)<1.54||nation==='common'&&Math.abs(g.x(i)+6)<1.6)&&
      !taken(pointOf(i),space));
    if(id===undefined)throw new BlockedLane('No clear position at '+[a,b]);
    busy.push([pointOf(id),space]);return id;
  };
  const big=branch==='gun'?g.field(exit,2.05):null;
  for(const actor of plan){
    const {i,role}=actor,gun=role==='gun';
    // The London file passes below the two tower arches. Carry its street
    // scale through the portals, then dress out normally beyond the quay.
    if(nation==='gb'&&!gun)actor.courtScale=.53;
    const assembly=muster(i,role);
    // Protect barrels and wheels by selecting an unobstructed frontage.
    let home,route;
    if(gun){
      const angle=clock+(i===2?-.57:.57);
      home=pick(...polar(angle,30.9),3.54,4.55,big,56);
      route=[pointOf(home)];
    }else{
      const [a,b]=town.userData.site?.posts?.[i]||sites[i];
      home=pick(a,b,.87,i<2?1.13:1.02,flow,80);
      route=g.trace(home,flow,.6).map(pointOf);
      // Branch off to the individual place in line as soon as clear of the last building.
      if(route.length>1)route.pop();
    }
    const from=route[route.length-1];
    const radius=gun?2.9:.62;
    let via=[...route];
    if(distance(from,assembly)>1.8){
      const dest=g.nearest(...assembly,Math.max(radius,.85));
      const toLine=g.field(dest,radius);
      const last=g.id(...from);
      if(Number.isFinite(toLine.dist[last]))via.push(...g.trace(last,toLine,radius).slice(1).map(pointOf));
      else via.push(out);
    }
    via.push(assembly);
    actor.path=path(via);
    actor.home=pointOf(home);actor.homeYaw=gun?Math.atan2(actor.home[0],actor.home[1])*.7:((i%2?-1:1)*.24);
    actor.muster=assembly;
    actor.front=i>=6||gun;
    actor.lateral=gun?(i===2?-4.6:4.6):i<2?(i?-1:1)*6.87:((i-2)%4-1.5)*2.65;
    actor.depth=branch==='foot'?(actor.front?34.74:31.68):gun?34.65:30.4;
    actor.prior=null;actor.yaw=actor.homeYaw;
  }
  schedule(plan,g);
  return {clock,duration:clamp(Math.max(...plan.map(a=>a.path.total))/6.35+.6,3,7.2)};
}

// Camera-independent pose along a previously scheduled route. Both
// clients use the same reversals at the market gate and the battery trail.
function frame(actor,{branch,raw,gathering,exitAngle,direction,returning,reverse,legacy=false}){
  const {i,role}=actor,gun=role==='gun',horse=branch==='horse',flag=role==='flag';
  const p=gathering?actor.gather:actor.advance;
  // Constant marching pace, with acceleration and braking at the ends only.
  const edge=.13,percent=(raw<edge?raw*raw/(edge*2):raw>1-edge?1-edge-(1-raw)**2/(edge*2):raw-edge*.5)/(1-edge);
  const d=percent*p.total;
  const pt=p.point(d).slice();
  // Haul the pieces back down the same lanes, with muzzles facing out.
  const remaining=returning&&actor.backtrack?p.progress(d):Infinity;
  const backing=returning&&(gun||remaining<actor.backtrack+1.5);
  const fwd=!reverse||backing?1:-1;
  let face=legacy?0:gathering?actor.homeYaw+diff(actor.homeYaw,exitAngle)*percent:direction;
  if(!legacy&&raw>.005&&raw<.995){
    const front=p.point(d+1.4*fwd),back=p.point(d-1.25*fwd);
    const heading=distance(front,back)>.06?angle(back,front):face;
    const lock=ease((fwd>0?1-raw:raw)/.12);
    if(remaining<Infinity){
      const forward=distance(front,back)>.06?heading+(fwd<0?PI:0):face;
      const turn=ease((remaining-actor.backtrack)/3);
      face=forward+(i%2?1:-1)*PI*turn;
    }else face+=lock*diff(face,heading);
  }
  const openScale=gun?.92:horse?.96:flag?1.2:1.08;
  const depth=pt[0]*Math.sin(exitAngle)+pt[1]*Math.cos(exitAngle);
  const scale=legacy?(gun||horse?1.84:2.26):actor.streetScale??(!actor.courtScale||!gathering?openScale:
    mix(actor.courtScale,openScale,ease((depth-20)/9)));
  return {pt,backing,face,scale};
}

// The field models use their actual section sizes. Keep the original
// staggering through the doors, then narrow the fan in the open.
function create(options){
  const {plan,branch,compact,nation}=options;
  plan.forEach((a,i)=>a.i=i);
  const timing=positions(options);
  if(compact&&!nation&&branch!=='foot'){
    const {clock}=timing,sn=Math.sin(clock),cs=Math.cos(clock);
    const lateral=a=>a.muster[0]*cs-a.muster[1]*sn;
    const order=plan.slice().sort((a,b)=>lateral(a)-lateral(b));
    for(const a of plan){
      const w=lateral(a),depth=a.muster[0]*sn+a.muster[1]*cs;
      const gun=a.role==='gun',horse=branch==='horse';
      const radius=horse?31.35:gun?31.4:29.8;
      const lane=horse?(order.indexOf(a)-(plan.length-1)/2)*4.22:
        Math.sign(w)*(gun?(plan.length===3?0:3.4):4.8);
      const source=a.gather;
      a.gather={...source,point(t){
        const [x,z]=source.point(t),d=x*sn+z*cs,u=ease((d-22)/(depth-22));
        return polar(clock,d+(radius-depth)*u,x*cs-z*sn+(lane-w)*u);
      }};
      a.muster=a.gather.point(a.gather.total);
    }
  }
  return {...timing,plan};
}

// Convert the baked map mesh back to the building's design coordinates.
// Its children include the animated flag and must not obstruct the street.
function streetModel(plot){
  const {angle,scale,posts}=plot.columnSite,cs=Math.cos(angle),sn=Math.sin(angle);
  const world=plot.mesh.geometry.attributes.position.array,local=new Float32Array(world.length);
  for(let i=0;i<world.length;i+=3){
    local[i]=(cs*world[i]-sn*world[i+2])/scale;
    local[i+1]=world[i+1]/scale;
    local[i+2]=(sn*world[i]+cs*world[i+2])/scale;
  }
  return {userData:{site:{posts},thames:plot.river?.thames},traverse(visit){
    visit({isMesh:true,geometry:{attributes:{position:{array:local}}}});
  }};
}

// Sample at a fixed rate once, so the same motion plays at any speed and
// can reverse mid-order. Retain only the pose tables, never the street grid.
function sampler(table){
  return function sample(i,t,reverse=false){
    const row=table[i],k=clamp(t)*(row.length-1),j=Math.min(Math.floor(k),row.length-2);
    const p=row[j],q=row[j+1],u=k-j,face=reverse?'back':'yaw';
    return {x:mix(p.x,q.x,u),y:mix(p.y,q.y,u),z:mix(p.z,q.z,u),
      yaw:p[face]+diff(p[face],q[face])*u,scale:mix(p.scale,q.scale,u),
      walk:mix(p.walk,q.walk,u),travel:mix(p.travel,q.travel,u)};
  };
}

const clearance=a=>a.role==='gun'?1.88:a.role==='horse'?1.24:.6;
// The isolated study has a dry plinth. On the real coast the same street
// can face water. Keep the posts and order, but find a dry exit and schedule
// each actor independently across the actual street grid.
function coast(plan,g,route,dry,frontage,radius,station,replan){
  const base=route.clock;
  const fits=(clock,d=0)=>[-frontage,0,frontage].every(w=>dry(...polar(clock,radius-d,w)));
  if(!replan&&fits(base)&&plan.every(a=>dry(...a.muster)&&station(...a.home)))return route;
  for(let i=0;i<g.clear.length;i++){
    if(g.clear[i]&&!dry(g.x(i),g.z(i)))g.clear[i]=0;
  }
  const lanes=plan.map(a=>{
    const [p,q]=a.muster;
    return [p*Math.sin(base)+q*Math.cos(base),p*Math.cos(base)-q*Math.sin(base)];
  });
  let clock,targets,inset;
  // On an island shorten the last steps only if the whole frontage fits.
  search:for(const pull of [0,2,4,6,8])for(let j=0;j<48;j++){
    const candidate=base+(j%2?1:-1)*Math.ceil(j/2)*PI/24;
    if(!fits(candidate,pull))continue;
    const ends=lanes.map(([d,w])=>polar(candidate,d-pull,w));
    if(ends.some(([a,b],i)=>!dry(a,b)||g.clear[g.id(a,b)]<clearance(plan[i])*g.K))continue;
    clock=candidate;targets=ends;inset=pull;break search;
  }
  if(clock===undefined)return null;
  return guide(plan,g,targets,clock,inset,station);
}

// On the Thames approach, move in single file under the two towers.
// Everywhere else reserve room for both wheels where the battery waits.
function fileRoom(grid,actor,station){
  if(grid.thames)return Math.min(.66,clearance(actor));
  return !station&&actor.role==='gun'?1.24:clearance(actor);
}
function guide(plan,g,targets,clock,inset,station){
  const busy=[],{x,z}=g;
  for(const [i,a] of plan.entries()){
    const end=targets[i],room=fileRoom(g,a,station),flow=g.field(g.id(...end),room);
    const spot=g.nearest(...a.home,room,j=>Number.isFinite(flow.dist[j])&&(!station||station(x(j),z(j)))&&
      busy.every(([k,r])=>Math.hypot(x(j)-x(k),z(j)-z(k))>=room+r+.42));
    if(spot===undefined)return null;
    // The original post can sit in a tighter space than the whole file.
    // Roll the gun out along a clear approach before joining the main lane.
    let lead=[];
    if(!station&&distance(a.home,[x(spot),z(spot)])>1.8){
      if(room<1)return null;
      const home=g.id(...a.home);
      if(!g.clear[home])return null;
      const approach=g.field(spot,.62);
      if(!(approach.dist[home]<g.K*22))return null;
      lead=g.trace(home,approach,.62).slice(0,-1).map(j=>[x(j),z(j)]);
    }
    busy.push([spot,room]);
    const via=g.trace(spot,flow,room).map(j=>[x(j),z(j)]);
    if(!station)via.unshift(a.home,...lead);
    a.home=via[0];a.muster=end;a.backtrack=0;
    a.path=path([...via,end]);
  }
  schedule(plan,g);
  return {clock,inset,duration:clamp(Math.max(...plan.map(a=>a.path.total))/6.35+.6,3,7.5)};
}

function forPlot(plot,branch,count,height,inside){
  if(!plot?.columnSite)return null;
  const code=plot.streets,nation=entries[code]?code:null,kind=nation?'capital':code;
  if(!nation&&!['city','industry','stable'].includes(code))return null;
  const {angle,scale,posts}=plot.columnSite,origin=plot.origin;
  if(code==='city'&&!posts?.length)return null;
  const horse=branch==='horse',battery=branch==='gun';
  const roles=horse?['officer','flag',...Array(count-2).fill('horse')]:
    ['flag','officer',...Array(count).fill(battery?'gun':'soldier')];
  const plan=roles.map((role,i)=>({role,i}));
  const town=streetModel(plot),water=plot.program?.waterTown,grid=WatchStreets(town,code,1.5,water);
  let route;
  try{route=create({branch,kind,nation,town,grid,plan,compact:true});}
  catch(e){if(e instanceof BlockedLane)return null;throw e;}
  const cs=Math.cos(angle),sn=Math.sin(angle);
  const banks=plot.river?[plot.river,...(plot.river.more||[])]:[];
  const dry=(x,z)=>{
    const u=scale*(cs*x+sn*z),v=scale*(cs*z-sn*x);
    // Form ranks on the city side, clear of houses across the bridge.
    for(const b of banks)if(!b.native&&u*b.nx+v*b.nz>b.d-b.width/2-.75)return false;
    return water?.crossing?.(x,z)||(code==='gb'&&grid.surface(x,z)>.1)||height(origin.x+u,origin.z+v)>=2.8;
  };
  const reach=horse?31.35:battery?31.4:30.5;
  // A large model may put the traditional sentry posts outside its own hex.
  // London's column begins north of the first ramp. No sentry already
  // on the deck can substitute for a unit emerging from the city.
  const station=(x,z)=>(code!=='gb'||z<GloryThames.bridgeZ-GloryThames.edge-GloryThames.ramp)&&
    (!inside||inside(origin.x+scale*(cs*x+sn*z),origin.z+scale*(cs*z-sn*x)));
  // A canal's posts are set back from the quay. The standard market
  // fan would put its horses in the canal or in the bathhouse.
  if(water)for(const a of plan){
    a.home=posts[a.i];a.courtScale=horse||a.role==='gun'?.68:.82;
  }
  const approach=code==='gb';
  if(approach){
    const file=southwark(branch,plan.length);
    for(const [j,{i}] of file.entries()){
      const a=plan[i];
      a.home=[GloryThames.bridgeX,3.21-j*(horse?3.68:battery?4.19:1.98)];
      a.homeYaw=0;a.courtScale=horse||a.role==='gun'?.65:.53;
    }
  }
  route=coast(plan,grid,route,dry,horse?7:5,reach,station,!!water||approach);
  if(!route)return null;
  return bake(plot,branch,height,route,(reach-(route.inset||0))*scale,grid,plan);
}

// Form two ranks on a narrow apron instead of squeezing all the files
// into one another. Coordinates are measured in the building's own frame.
function rank(branch,count,narrow){
  if(branch==='gun')return [[-4,-.64],[4,-.64],[0,0]];
  if(branch==='horse')return Array.from({length:count},(_,i)=>{
    const lane=i%2?1:-1;
    if(!narrow)return [lane*((count-1)*.5-Math.floor(i/2))*3.38,0];
    return [i===2&&count===3?0:lane*1.62,i<2?1.91:-2.19];
  });
  const front=narrow?Math.ceil(count/2):count-2,back=count-front;
  // Place the colour party on the wings of the second rank.
  return Array.from({length:count},(_,i)=>{
    const j=i-2,row=j>=0&&j<front;
    const index=row?j:i===0?0:i===1?back-1:j-front+1;
    return [(index-((row?front:back)-1)/2)*2.24,row?1.13:-1.13];
  });
}
// Front rank first, far end before near end. Flags and officers dress
// on the flanks behind them without crossing an already occupied rank.
function southwark(branch,n){
  const [x,z]=GloryThames.stand;
  const file=rank(branch,n,true).map(([w,d],i)=>{
    const front=branch==='gun'?false:d>0;
    const u=w*(branch==='horse'?1.03:.87),v=d*(branch==='horse'?.72:.85);
    return {i,front,end:[x+.898*u+.44*v,z-.44*u+.898*v]};
  });
  return file.sort((a,b)=>b.front-a.front||a.end[0]-b.end[0]);
}
function crossThames(plot,branch,height,grid,spots,area){
  const {bridgeX,bridgeZ,edge,ramp,turn,stand}=GloryThames;
  const file=southwark(branch,spots.length),clock=Math.atan2(...stand);
  const paths=file.map(({i,end,front})=>{
    const a=spots[i],via=[a.home,[bridgeX,bridgeZ-edge-ramp],...turn];
    // Keep the column on a single centreline between the towers. The
    // two ranks diverge only beyond the lanterns at the south landing.
    if(end[0]<9)via.push([10.84,branch==='gun'?17.72:front?18.28:16.96]);
    via.push(end);
    return {a,via,length:path(via).total};
  });
  const span=Math.max(...paths.map(p=>p.length));
  for(const {a,via,length} of paths){
    timedRoute(a,via,0,length/span,0);
    if(a.track.some(([x,z])=>!area.inside(x,z,1)||!grid.clear[grid.id(x,z)]))return;
  }
  const route={clock,duration:clamp(span/5.8+.85,5,7.5)};
  return bake(plot,branch,height,route,Math.hypot(...stand)*plot.columnSite.scale,grid,spots);
}
function departure(plot,column,survey){
  const {angle,scale}=plot.columnSite,o=plot.origin,c=Math.cos(angle),s=Math.sin(angle);
  const area=survey(angle,scale),water=plot.program?.waterTown;
  const grid=WatchStreets(streetModel(plot),plot.streets,1.5,water?{
    extent:area.extent,crossing:water.crossing,blocked:(x,z,bridge)=>water.blocked(x,z)||area.blocked(x,z,bridge)
  }:area);
  const spots=column.plan.map(({i,role})=>{
    const a=column.sample(i,0);
    const dx=(a.x-o.x)/scale,dz=(a.z-o.z)/scale;
    return {i,role,home:[dx*c-dz*s,dx*s+dz*c],homeYaw:a.yaw-angle+PI/2,streetScale:a.scale/scale};
  });
  return {grid,area,spots};
}
function muster(plot,branch,height,column,survey){
  const {angle,scale}=plot.columnSite;
  const {grid,area,spots}=departure(plot,column,survey);
  // A sub-cell separation nudge can cross the outer line even while
  // its nearest street sample is still on land. Test the exact coordinates.
  grid.inside=area.inside;
  if(grid.thames){
    const crossing=crossThames(plot,branch,height,grid,spots,area);
    if(crossing)return {...crossing,cell:area.cell};
  }
  const broad=rank(branch,spots.length,false),narrow=rank(branch,spots.length,true);
  const options=[];
  for(const option of area.choices(grid)){
    const clock=PI/2-option.a-angle;
    for(const [line,fan,penalty] of [[broad,1,0],[narrow,1,1.9],[narrow,.87,6],[narrow,.72,11]]){
      const targets=line.map(([w,d])=>polar(clock,option.radius/scale+d*fan,w*fan));
      if(targets.some((p,i)=>!area.inside(...p,1.45)||grid.clear[grid.id(...p)]<fileRoom(grid,spots[i])*grid.K))continue;
      options.push({option,clock,targets,score:option.score+penalty});
      break;
    }
  }
  for(const {option,clock,targets} of options.sort((a,b)=>a.score-b.score)){
    const plan=spots.map(a=>({...a}));
    const route=guide(plan,grid,targets,clock,0);
    if(route)return {...bake(plot,branch,height,route,option.radius,grid,plan),cell:option.cell};
  }
}

// On split riverbanks the best looking clearing can be cut off from
// the street. For a second survey only, flood from the actual home file.
function reachable(plot,column,survey){
  const {angle,scale}=plot.columnSite,o=plot.origin,c=Math.cos(angle),s=Math.sin(angle);
  const {grid:g,spots}=departure(plot,column,survey);
  const start=g.nearest(...spots[0].home,.57);
  if(start==null)return ()=>false;
  const {dist}=g.field(start,.57);
  return (x,z)=>{
    const u=((x-o.x)*c-(z-o.z)*s)/scale,v=((x-o.x)*s+(z-o.z)*c)/scale;
    return Math.hypot(u,v)*g.K<g.N/2-1&&Number.isFinite(dist[g.id(u,v)]);
  };
}
// One unbroken timetable per man, all the way from his post to a spot
// in the clearing. The flag and officer use the same streets as the file.
// The reverse samples bring each man home along his own route.
function march(plot,height,column,survey,{end,face}){
  const {angle,scale}=plot.columnSite,o=plot.origin,c=Math.cos(angle),s=Math.sin(angle);
  const {grid:g,area,spots}=departure(plot,column,survey);
  g.inside=area.inside;
  const x=((end.x-o.x)*c-(end.z-o.z)*s)/scale,z=((end.x-o.x)*s+(end.z-o.z)*c)/scale;
  const clock=PI/2+face-angle;
  const toPoint=j=>[g.x(j),g.z(j)];
  const dest=g.nearest(x,z,.7);
  if(dest==null)return;
  const flow=g.field(dest,.57),lanes=rank('foot',spots.length,true);
  for(const [i,a] of spots.entries()){
    const start=g.nearest(...a.home,.57,j=>Number.isFinite(flow.dist[j]));
    if(start==null||distance(toPoint(start),a.home)*scale>2)return;
    const [w,d]=lanes[i],offset=polar(clock,d,w);
    const via=g.trace(start,flow,.57).map(toPoint);
    const target=[x+offset[0],z+offset[1]];
    if(!area.inside(...target,1.2))return;
    // Turn off the common path only where the space to dress is open.
    const prev=via.at(-2);
    if(prev&&distance(prev,via.at(-1))>6){
      const k=5/distance(prev,via.at(-1));
      via[via.length-1]=[mix(x,prev[0],k),mix(z,prev[1],k)];
    }
    a.path=path([a.home,...via,target]);
  }
  schedule(spots,g,true);
  const duration=clamp(Math.max(...spots.map(a=>a.path.total))*scale/13+1,3.15,5.7);
  return bake(plot,'foot',height,{clock,duration},Math.hypot(x,z)*scale,g,spots,end);
}

// Reserve places for the full-size figures while the street clearance map
// is available. Keep the feet on the apron, including the narrow quay at
// Southwark. Only the final coordinates survive the route calculation.
function frontage(plot,branch,grid,height,table,gate){
  const {angle,scale}=plot.columnSite,o=plot.origin,c=Math.cos(angle),s=Math.sin(angle);
  const horse=branch==='horse',gap=horse?8.6:6.6,room=horse?2.1:1.35;
  const places=table.map(row=>row.at(-1));
  const start=horse?0:1; // The colour bearer fades as the field formation appears.
  for(let i=start;i<places.length;i++){
    const a=places[i],dx=a.x-o.x,dz=a.z-o.z;
    const u=(dx*c-dz*s)/scale,v=(dx*s+dz*c)/scale;
    const spread=horse?1.8:2.35;
    const gx=gate.x+(a.x-gate.x)*spread,gz=gate.z+(a.z-gate.z)*spread;
    let best=Infinity,point=a;
    for(let j=0;j<grid.clear.length;j++){
      if(!grid.clear[j])continue;
      const p=grid.x(j),q=grid.z(j);
      if(Math.abs(p-u)*scale>10||Math.abs(q-v)*scale>10||!grid.inside(p,q,1))continue;
      if(grid.thames&&q<GloryThames.southGate+.2)continue;
      const x=o.x+scale*(p*c+q*s),z=o.z+scale*(q*c-p*s);
      let cost=(x-gx)**2+(z-gz)**2+10*Math.max(0,room-grid.clear[j]*scale/grid.K)**2;
      if(cost>=best)continue;
      for(let k=start;k<places.length;k++)if(k!==i){
        const b=places[k],d=Math.hypot(x-b.x,z-b.z);
        cost+=(k<i?14:2)*Math.max(0,gap-d)**2;
      }
      if(cost>=best)continue;
      // Let a file fan out only where it can do so without crossing a wall.
      const n=Math.ceil(Math.hypot(p-u,q-v)*grid.K*1.5);
      let clear=true;
      for(let k=1;k<n;k++)if(!grid.clear[grid.id(mix(u,p,k/n),mix(v,q,k/n))]){clear=false;break;}
      if(!clear)continue;
      best=cost;point={x,z,y:Math.max(height(x,z),o.y+grid.surface(p,q)*scale)};
    }
    places[i]=point;
  }
  return places;
}
function bake(plot,branch,height,route,radius,grid,plan,end){
  const {angle,scale}=plot.columnSite,origin=plot.origin,cs=Math.cos(angle),sn=Math.sin(angle);
  const nation=entries[plot.streets],horse=branch==='horse';
  const {duration,clock:exitAngle}=route,clock=exitAngle+angle;
  const gate=end??{x:origin.x+Math.sin(clock)*radius,z:origin.z+Math.cos(clock)*radius};
  const ticks=96,dt=duration/ticks;
  const table=plan.map(actor=>{
    const poses=[];
    let travel=0;
    for(let j=0;j<=ticks;j++){
      const args={branch,raw:j/ticks,gathering:true,exitAngle,direction:exitAngle};
      const f=frame(actor,args);
      const back=frame(actor,{...args,returning:!nation&&branch!=='foot',reverse:true});
      const [a,b]=f.pt,x=origin.x+scale*(cs*a+sn*b),z=origin.z+scale*(cs*b-sn*a);
      const deck=grid.surface(a,b),ground=height(x,z);
      const y=deck?Math.max(ground,origin.y+deck*scale):ground;
      const prev=poses.at(-1),step=prev?Math.hypot(prev.x-x,prev.z-z):0;
      travel+=step;
      const walk=clamp(step/(scale*dt*(horse?7:4.35)));
      poses.push({x,y,z,travel,walk,scale:scale*f.scale,
        yaw:angle+f.face-PI/2,back:angle+back.face-PI/2});
    }
    for(const key of ['yaw','back']){
      const dir=key==='yaw'?1:-1;
      for(let j=dir===1?1:ticks-1;j>=0&&j<=ticks;j+=dir){
        const prev=poses[j-dir][key];
        poses[j][key]=prev+clamp(diff(prev,poses[j][key]),-dt*8.5,dt*8.5);
      }
    }
    for(let j=1;j<ticks;j++){
      const p=poses[j],before=poses[j-1],after=poses[j+1];
      p.y=(before.y+2*p.y+after.y)/4;
      p.walk=(before.walk+2*p.walk+after.walk)/4;
    }
    poses[ticks].walk=0;
    return poses;
  });
  const line=!end&&grid.inside&&branch!=='gun'?frontage(plot,branch,grid,height,table,gate):null;
  return {duration,clock,a:PI/2-clock,radius,gate,line,plan:plan.map(({role,i})=>({role,i})),sample:sampler(table)};
}

return {create,access,path,frame,forPlot,muster,march,reachable};
})();
