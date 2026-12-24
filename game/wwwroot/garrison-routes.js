'use strict';
// A site's local paving and masonry determine where its column can leave.
// Only the path and landing are retained, never a second copy of a town.
window.GloryGarrisonRoutes=(()=>{
  const clamp=t=>Math.min(1,Math.max(0,t)),mix=(a,b,t)=>a+(b-a)*t;
  const smooth=t=>(t=clamp(t),t*t*(3-2*t));
  const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  const angleAt=(a,b)=>-Math.atan2(b.z-a.z,b.x-a.x);
  const radial=(o,a,r)=>({x:o.x+r*Math.cos(a),z:o.z+r*Math.sin(a)});
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  // Finish dressing the rank and hold it briefly at the gate before
  // changing size. Reversing the same clock shrinks the unit first.
  const depart=.08,halt=.64,dressed=.755,enlarge=.78;
  const scaleAt=t=>smooth((t-enlarge)/(1-enlarge));
  function coast(height,o,a,r){
    const q=radial(o,a,r),dx=Math.cos(a),dz=Math.sin(a);
    let cost=0;
    for(const [u,v,w] of [[0,0,8],[-6,0,2],[5,0,2],[0,9,1],[0,-9,1],[5,-6,1],[5,6,1]]){
      const h=height(q.x+u*dx-v*dz,q.z+u*dz+v*dx);
      cost+=w*(h<2.8?22:Math.abs(h-o.y)*.35);
    }
    return cost;
  }
  function street(points){
    let length=0;
    const stops=points.map((p,i)=>({x:p.x,z:p.z,d:i?length+=distance(p,points[i-1]):0}));
    function at(t){
      const d=clamp(t)*length;
      let i=1;
      while(i<stops.length-1&&stops[i].d<d)i++;
      const p=stops[i-1],q=stops[i],k=clamp((d-p.d)/Math.max(.001,q.d-p.d));
      return {x:mix(p.x,q.x,k),z:mix(p.z,q.z,k)};
    }
    return {length,at};
  }
  function exit(plot,post,height){
    if(post.route)return post.route;
    const o=plot.origin,g=WatchStreets(plot.mesh,plot.streets,1.5);
    const home=g.nearest(post.x-o.x,post.z-o.z,.6);
    // Trace the same streets as in inspection, working outwards from the
    // courtyard. The last lane need only admit one file before it fans out.
    const flow=g.field(home,.56);
    let best;
    const front=Math.PI/2-(window.Glory3D?.yaw||0)*Math.PI/180;
    const pitch=(window.Glory3D?.pitch??43)*Math.PI/180;
    // Prefer lanes that leave the small marching column visible. Trace
    // towards the viewer over the same masonry raster used for routing.
    const dx=Math.cos(front),dz=Math.sin(front),rise=1/Math.tan(pitch);
    function occlusion(i){
      if(!pitch)return 0;
      let hidden=0,count=0;
      for(let j=i;j!==-1;j=flow.prev[j]){
        const x=g.x(j),z=g.z(j),eye=g.y[j]+1.9;
        count++;
        for(let d=1;d<22;d++){
          const px=x+d*dx,pz=z+d*dz;
          if(Math.abs(px)>40||Math.abs(pz)>40)break;
          if(g.y[g.id(px,pz)]>eye+d*rise){hidden++;break;}
        }
      }
      return 68*hidden/count;
    }
    for(let j=0;j<36;j++){
      const a=j*Math.PI/18,screen=turn(front,a);
      for(const radius of [26,29,31]){
        const x=radius*Math.cos(a),z=radius*Math.sin(a),i=g.id(x,z);
        if(!isFinite(flow.dist[i]))continue;
        const room=g.clear[i]/g.K;
        const score=.42*flow.dist[i]/g.K+coast(height,o,a,radius)+occlusion(i)
          +Math.abs(Math.abs(screen)-.98)*23+Math.max(0,10-room)*5+Math.abs(28-radius)*1.4;
        if(!best||score<best.score)best={score,a,radius,i};
      }
    }
    // A fully enclosed yard can still use a doorway under a solid arch.
    const a=best?.a??Math.atan2(plot.apron.v,plot.apron.u),radius=best?.radius??27;
    const gate=radial(o,a,radius);
    const via=best?g.trace(best.i,flow,.56).reverse().slice(1,-1)
      .map(i=>({x:o.x+g.x(i),z:o.z+g.z(i)})):[];
    const lane=street([post,...via,gate]);
    // Keep the paving under the column as it crosses a bridge or leaves
    // a raised square. Cache just a height profile, not the entire grid.
    const n=Math.max(2,Math.ceil(lane.length*1.5));
    const levels=new Float32Array(n+1);
    for(let j=1;j<n;j++){
      const p=lane.at(j/n),h=height(p.x,p.z),deck=g.surface(p.x-o.x,p.z-o.z);
      levels[j]=deck>0?Math.max(h,o.y+deck):h;
    }
    levels[0]=post.y;levels[n]=height(gate.x,gate.z);
    function floor(t){
      const k=t*n,i=Math.min(n-1,Math.floor(k));
      return mix(levels[i],levels[i+1],k-i);
    }
    return post.route={lane,floor,a,radius,gate,origin:o};
  }
  function advance(route,target,height,otherTown){
    const {a,radius,origin:o}=route;
    const toward=Math.atan2(target.y-o.z,target.x-o.x);
    let best;
    // Two adjacent towns must leave room for a charge and a square.
    // Deploy on the near flanks, never at coincident hex boundaries.
    for(let j=0;j<48;j++){
      const b=j*Math.PI/24,arc=turn(a,b),alignment=Math.cos(toward-b);
      if(alignment<(otherTown?.09:.19)||alignment>(otherTown?.54:.93))continue;
      for(const r of [30,33,35]){
        const travel=Math.hypot(arc*radius,r-radius);
        const cost=coast(height,o,b,r)+Math.abs(travel-15)*.43+
          Math.abs(alignment-(otherTown?.44:.78))*16+Math.max(0,10-travel)*2+Math.abs(r-32)*.6;
        if(!best||cost<best.cost)best={arc,r,travel,cost};
      }
    }
    const {arc,r,travel}=best;
    const at=t=>radial(o,a+arc*clamp(t),mix(radius,r,clamp(t))+Math.sin(Math.PI*clamp(t))*Math.min(3,travel*.09));
    return {length:travel,at,face:angleAt(at(1),{x:target.x,z:target.y})};
  }
  function sample(route,sortie,t,reverse,homeYaw){
    const forward=t>1&&sortie,track=forward?sortie:route.lane;
    const u=forward?t-1:Math.min(1,t),p=smooth(forward?u:(u-depart)/(halt-depart));
    const pos=track.at(p),from=track.at(p-.072),to=track.at(p+.072);
    const dressing=smooth((u-.62)/(dressed-.62));
    const file=forward?0:smooth(u/.15)*(1-dressing);
    const walk=forward?smooth(u/.18)*smooth((1-u)/.2):smooth(u/.065)*(1-dressing);
    const rank=-route.a,first=forward?rank:homeYaw,last=forward?sortie.face:rank;
    const heading=angleAt(from,to)+(reverse?Math.PI:0);
    let yaw=first+turn(first,heading)*smooth(u/(forward?.23:.15));
    yaw+=turn(yaw,last)*(forward?smooth((u-.72)/.28):dressing);
    return {...pos,scale:scaleAt(t),y:forward?undefined:route.floor(p),walk,file,yaw};
  }
  return {exit,advance,sample,scaleAt};
})();
