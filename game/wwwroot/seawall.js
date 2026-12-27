'use strict';
// Lay a battered stone revetment along the part of a city exposed to the
// open sea. The inland path of the corniche is fitted to the actual masonry,
// not to the six edges of the hex. Gaps leave tidal inlets and quays open.
window.GlorySeawall=(()=>{
  const samples=96,step=2*Math.PI/samples;
  const offset=(n,d)=>(n+d+samples)%samples;
  function trace(r,plot,ports,lanes,neighbors){
    const o=plot.origin,vertices=plot.mesh.geometry.attributes.position.array;
    const coast=[],reach=new Float32Array(samples);
    for(let n=0;n<samples;n++){
      const u=Math.cos(n*step),v=Math.sin(n*step);
      const wet=d=>r.wet(o.x+d*u,o.z+d*v);
      let d=5;
      while(d<46&&!wet(d))d++;
      if(d>=46||!wet(d+6)||!wet(d+13)||!wet(d+18))continue;
      // Connected narrow channels still have a little wind exposure.
      // Require an actual sea reach beyond the shelf.
      let open=0;
      for(const t of [8,15,22,28])open=Math.max(open,r.exposure(o.x+u*(d+t),o.z+v*(d+t)));
      if(open<48)continue;
      coast.push({n,u,v,d});
    }
    if(coast.length<4)return [];
    for(let j=0;j<vertices.length;j+=3){
      if(vertices[j+1]<-.075)continue;
      const x=vertices[j],z=vertices[j+2],len=Math.sqrt(x*x+z*z);
      if(len<14)continue;
      const k=offset(Math.round(Math.atan2(z,x)/step),0);
      reach[k]=Math.max(reach[k],len);
    }
    const rim=Array(samples).fill(null);
    function clear(x,z){
      for(const q of ports){
        const a=x-q.x,b=z-q.y,s=Math.sin(q.angle),c=Math.cos(q.angle);
        const u=a*c-b*s,v=a*s+b*c;
        if(Math.abs(u)<31&&v>-25&&v<22)return false;
        if(Math.hypot(x-q.berth.x,z-q.berth.y)<21)return false;
      }
      for(const b of r.spans){
        const a=x-b.x,h=z-b.z;
        if(Math.abs(a)>25||Math.abs(h)>25)continue;
        if(Math.abs(a*b.nx+h*b.nz)<b.width/2+8&&Math.abs(h*b.nx-a*b.nz)<21)return false;
      }
      for(const q of neighbors)if((x-q.x)**2+(z-q.y)**2<q.r2)return false;
      for(const e of lanes){
        const dx=x-e.x,dz=z-e.z;
        if(Math.abs(dx*e.dz-dz*e.dx)<12&&Math.abs(dx*e.dx+dz*e.dz)<19)return false;
      }
      return true;
    }
    for(const {n,u,v,d} of coast){
      let outer=0;
      for(let j=-5;j<=5;j++)outer=Math.max(outer,reach[offset(n,j)]*Math.cos(j*step));
      const a=Math.max(d+.8,outer+1.75);
      if(!r.wet(o.x+u*(a+4),o.z+v*(a+4)))continue;
      if(!clear(o.x+u*a,o.z+v*a)||!clear(o.x+u*(a+3),o.z+v*(a+3)))continue;
      rim[n]={u,v,a,d};
    }
    const start=rim.findIndex((q,i)=>!q||Math.abs(q.a-rim[offset(i,-1)]?.a)>5.2);
    const groups=[];let chain=[];
    const finish=()=>{
      if(chain.length>=4){
        const line=chain.map((q,i)=>{
          const get=j=>chain[Math.max(0,Math.min(chain.length-1,j))].a;
          const avg=(get(i-2)+2*get(i-1)+3*q.a+2*get(i+1)+get(i+2))/9;
          const d=Math.max(q.a-.43,avg);
          // The raster coastline can be several units seaward of the
          // sloping terrain triangles. Extend the backfill until it seats
          // in that slope, keeping the street and outer crest stationary.
          const back=Math.min(-2.35,q.d-d-1.63);
          let heel=back;
          while(heel>back-6&&d+heel>5&&r.altitude(o.x+q.u*(d+heel),o.z+q.v*(d+heel))<2.92)heel-=.75;
          return {u:q.u,v:q.v,r:d,back,heel};
        });
        const length=line.slice(1).reduce((sum,b,j)=>{
          const a=line[j];return sum+Math.hypot(b.u*b.r-a.u*a.r,b.v*b.r-a.v*a.r);
        },0);
        if(length>6.8)groups.push({line,length});
      }
      chain=[];
    };
    // An island without any gaps closes on the first point.
    for(let j=0;j<samples+(start<0?1:0);j++){
      const q=rim[offset(Math.max(0,start),j)];
      if(!q||chain.length&&Math.abs(q.a-chain.at(-1).a)>5.2)finish();
      if(q)chain.push(q);
    }
    finish();
    return groups;
  }

  // Intersect the sloping armour with y=0, using the same two courses
  // as the mesh. Each city arc returns along its buried heel, never
  // across the mouth of a port or the opposite side of a bay.
  const toe=[3.96,-1.15,2.48,1.28];
  const reach=toe[0]+(toe[2]-toe[0])*(-toe[1])/(toe[3]-toe[1]);
  function waterline(o,line,city=false){
    const at=(q,d)=>[o.x+q.u*(q.r+d),o.z+q.v*(q.r+d)];
    const front=line.map(q=>at(q,reach));
    if(city&&(line[0].u!==line.at(-1).u||line[0].v!==line.at(-1).v)){
      for(let j=line.length-1;j>=0;j--)front.push(at(line[j],line[j].heel));
    }
    return front;
  }

  function revetment(k,line,level,regional,top){
    const {quad,round,box,p,at,pick,random}=k;
    const chalk=regional?0xe8cf9c:0xd5c8ae,wall=regional?0xb79a76:0x9f9689;
    const stone=regional?[0xb99a73,0xc1a987,0xc9ae80]:[0x9b9283,0xaaa292,0xada18c];
    const base=[0x585956,0x6e695f,0x615f58],iron=0x373d3d;
    const R=(q,x,y)=>p(q.u*(q.r+x),y,q.v*(q.r+x));
    const end=line.length-1;
    for(let j=0;j<end;j++){
      const a=line[j],b=line[j+1],l=a.heel??a.back,h=b.heel??b.back;
      const band=(color,u,y,x,w)=>quad(color,R(a,u,y),R(b,u,y),R(b,x,w),R(a,x,w));
      // The toe rests on submerged riprap. Each higher course steps back.
      band(pick(base),...toe);
      band(0x827b6c,2.48,1.28,1.9,1.36);
      band(pick(stone),1.9,1.36,1.14,top-.57);
      band(wall,1.14,top-.57,1.34,top-.46);
      band(chalk,1.34,top-.46,1.21,top+.12);
      band(chalk,1.21,top+.12,-.12,top+.12);
      band(wall,-.12,top+.12,-.12,top-.94);
      quad(pick(stone),R(a,-.12,top-.94),R(b,-.12,top-.94),R(b,h,top-1.09),R(a,l,top-1.09));
      quad(wall,R(a,l,top-1.09),R(b,h,top-1.09),R(b,h,-.69),R(a,l,-.69));
      for(const y of [2.09,3.17,4.25]){
        if(y>top-.82)continue;
        const x=1.946-.76*(y-1.36)/(top-.57-1.36);
        band(0x807763,x,y,x-.014,y+.082);
      }
      // Pitched armour stones take the first impact of the surf.
      for(let d=0;d<2;d++){
        const t=.18+d*.53,rad=2.4+random()*1.56;
        const x=a.u*(a.r+rad)*(1-t)+b.u*(b.r+rad)*t;
        const z=a.v*(a.r+rad)*(1-t)+b.v*(b.r+rad)*t;
        at(x,z,random()*3,()=>{
          const r=.64+.64*random();
          round(pick(base),0,-.53,0,r,r*1.33+.54,r*.64,5);
        });
      }
    }
    const closed=line[0].u===line[end].u&&line[0].v===line[end].v;
    for(const [j,q] of line.entries()){
      if(closed&&j===end)continue;
      const last=!closed&&(j===0||j===end);
      if(!last&&j%5)continue;
      if(last){
        // Seal the full sloping cross section. A rectangular pier on its
        // own leaves a see-through triangle where the apron meets the sea.
        const outer=R(q,1.14,top-.57),foot=R(q,1.9,1.36),heel=q.heel??q.back;
        quad(base[1],R(q,1.14,-1.15),R(q,3.96,-1.15),R(q,2.48,1.28),foot);
        quad(wall,R(q,1.14,-1.15),foot,outer,R(q,-.12,top-.94));
        quad(wall,R(q,1.14,-1.15),R(q,-.12,top-.94),R(q,heel,top-1.09),R(q,heel,-.69));
      }
      at(q.u*q.r,q.v*q.r,Math.atan2(q.u,q.v),()=>{
        box(wall,0,-.54,1.24,1.33,top-.07,1.41);
        box(chalk,0,top-.61,.92,1.62,.91,1.91);
        box(wall,0,top+.3,.87,1.24,.32,1.44);
        if(last){
          // Service lanes can leave the apron at either end. Cap the
          // stonework flush to the deck there, not with a transverse wall.
          const cap=level===0?top-1.18:top-.68;
          const back=level===0?q.back:Math.max(q.back,-2.52);
          box(pick(stone),0,-.44,(back+1.24)/2,1.48,cap+.44,1.3-back);
          box(level===0?wall:chalk,0,cap,(back+1.24)/2,1.59,level===0?.18:.41,1.37-back);
        }
        if(level>2&&(j%10===0||last&&end>12)){
          round(iron,0,top+.6,.78,.21,1.17,.13,6);
          round(iron,0,top+1.76,.78,.15,.23,.58,6);
          round(0xffdd86,0,top+1.99,.78,.42,.85,.51,6);
          for(const i of [-1,1])box(iron,.4*i,top+1.94,.78,.08,.91,.11);
          round(0x456159,0,top+2.82,.78,.69,.48,.1,6);
        }
      });
    }
  }

  // The arcs are sampled in map space. Each end keeps its outward normal
  // so the adjacent dock or town can continue the stone cap tangentially.
  function ends(o,groups,top){
    const list=[];
    for(const {line} of groups){
      if(line.length<2||line[0].u===line.at(-1).u&&line[0].v===line.at(-1).v)continue;
      for(const [j,t] of [[0,-1],[line.length-1,1]]){
        const flank={};
        // A tight inlet may face two inland ends at each other. Offer
        // seaward stations on the same arc rather than fold a wall back
        // across either access road. Only one join may use each flank.
        for(let cut=0;cut<=Math.min(12,(line.length-2)*.5);cut+=3){
          const n=j-cut*t,a=line[n],b=line[n-t],x=a.u*a.r,z=a.v*a.r;
          const dx=x-b.u*b.r,dz=z-b.v*b.r,l=Math.hypot(dx,dz)||1;
          list.push({x:o.x+x,z:o.z+z,u:a.u,v:a.v,dx:dx/l,dz:dz/l,top,cut,flank});
        }
      }
    }
    return list;
  }

  // Query the same open-water mask for the gun pivot and the breakwater.
  // Three wet samples distinguish a seafront from a narrow river.
  function seaDistance(r,x,z,u,v,limit){
    for(let d=4;d<=limit;d++){
      if(!r.wet(x+d*u,z+d*v)||!r.wet(x+(d+7)*u,z+(d+7)*v)||!r.wet(x+(d+14)*u,z+(d+14)*v))continue;
      for(const s of [9,16,24,32])if(r.exposure(x+(d+s)*u,z+(d+s)*v)>37)return d;
    }
    return Infinity;
  }
  function facesSea(r,x,z){
    if(!r.ocean||r.wet(x,z)||r.altitude(x,z)<=.5)return false;
    for(let n=0;n<samples;n++){
      if(seaDistance(r,x,z,Math.cos(n*step),Math.sin(n*step),52)<Infinity)return true;
    }
    return false;
  }
  function apron(T,r,keep,i,neighbors,parts){
    const gun=keep.name==='coastal_fort',o=keep.position;
    const radius=gun?29.15:keep.name==='large_fortress'?33.5:keep.name==='fortress'?30.85:23;
    const yaw=keep.rotation.y,forwardX=Math.sin(yaw),forwardZ=Math.cos(yaw);
    const top=Math.max(4.4,o.y+(gun?1.82:1.48)),rim=[];
    let first=Infinity,sea=Infinity;
    for(let n=0;n<samples;n++){
      const u=Math.cos(n*step),v=Math.sin(n*step),face=u*forwardX+v*forwardZ;
      const coast=seaDistance(r,o.x,o.z,u,v,gun?52:radius+14);
      sea=Math.min(sea,coast);
      if(face>.74)first=Math.min(first,coast);
      rim.push({u,v,face,coast});
    }
    if(!Number.isFinite(sea)||!gun&&sea>radius+3)return;
    // Close the circuit on a small island. On larger coasts bridge only
    // short dry notches between wetted facets of the same bastion.
    const island=!gun&&rim.filter(a=>Number.isFinite(a.coast)).length>samples*.75;
    // Project the curved battery deck into open water. Ordinary forts
    // keep even their loose armour stones within the dry footprint.
    const limit=gun?Infinity:r.clearance(o.x,o.z)-5.5;
    const inner=(gun?16:radius*.485)*keep.scale.x/(gun?1.21:1);
    if(limit<inner+5)return;
    const shift=gun?Math.min(15,Math.max(4,(isFinite(first)?first:sea)+9-radius)):0;
    const blocked=(x,z)=>{
      for(const {q,kind} of neighbors){
        const u=x-q.x,v=z-q.y;
        if(kind!=='port'){
          if(u*u+v*v<26*26)return true;
          continue;
        }
        const s=Math.sin(q.angle),c=Math.cos(q.angle);
        if(Math.abs(c*u-s*v)<26.25&&s*u+c*v>-23&&s*u+c*v<24)return true;
        if(q.berth&&(x-q.berth.x)**2+(z-q.berth.y)**2<22**2)return true;
      }
      return false;
    };
    for(const a of rim){
      const {u,v,face,coast}=a;
      const forward=shift*face;
      const d=forward+Math.sqrt(radius**2-shift**2+forward**2);
      a.r=Math.min(limit,Math.max(gun?27.45:0,d));
      a.back=inner-a.r;
      a.show=gun?face>-.13||coast<=a.r+3.5:island||coast<=radius+3;
    }
    const hits=rim.map(a=>a.show);
    for(const [n,a] of rim.entries()){
      if(!a.show&&!gun){
        let l=1,h=1;
        while(l<12&&!hits[offset(n,-l)])l++;
        while(h<12&&!hits[offset(n,h)])h++;
        a.show=l+h<=12||Math.min(l,h)<=2;
      }
      if(a.show&&blocked(o.x+a.r*a.u,o.z+a.r*a.v))a.show=false;
    }
    // Leave a landward approach to the battery. Trim the arc to the
    // harbour side walls, preserving the clear water in front of a berth.
    const segments=[];
    let line=[];
    const start=rim.findIndex(a=>!a.show);
    function finish(){
      if(line.length>=3)segments.push({line});
      line=[];
    }
    for(let j=0;j<samples+(start<0?1:0);j++){
      const a=rim[offset(Math.max(0,start),j)];
      if(a.show)line.push(a);else finish();
    }
    finish();
    if(!segments.length)return;
    const mesh=GloryArchitecture.street(T,42177+i,k=>{
      const {p,quad,box,round,at}=k;
      for(const {line} of segments){
        revetment(k,line,0,false,top);
        if(!gun)continue;
        // A curved inspection walk, paving band and mooring rings mark
        // the battery frontage without obstructing the gun's line of fire.
        for(let j=1;j<line.length;j++){
          const a=line[j-1],b=line[j];
          const pt=(q,x,h)=>p(q.u*(q.r+x),top-.91+h,q.v*(q.r+x));
          for(const [d,w,c] of [[-.4,-.96,0xcfc2aa],[-1,-3.49,j%2?0xae9e86:0xb8aa94],[-3.52,-3.85,0x827765]]){
            quad(c,pt(a,d,0),pt(b,d,0),pt(b,w,0),pt(a,w,0));
          }
          if(j%8||a.face<.21)continue;
          at(a.u*(a.r-1.51),a.v*(a.r-1.51),Math.atan2(a.u,a.v),()=>{
            box(0x847d6f,0,top-1,0,1.66,.26,1.34);
            for(const s of [-1,1]){
              round(0x484b49,s*.39,top-.75,0,.215,.78,.173,7);
              round(0x252928,s*.39,top,0,.26,.14,.24,7);
            }
          });
        }
      }
    });
    mesh.position.set(o.x,0,o.z);parts.push(mesh);
    const live=segments.flatMap(s=>s.line);
    keep.userData.bastion={segments,samples:live.length,offshore:live.filter(a=>r.wet(o.x+a.u*(a.r+2),o.z+a.v*(a.r+2))).length,joins:0};
    // The front slope crosses sea level 3.26 units outside the crest.
    // Keep the actual gaps between arcs available to the surf renderer.
    if(gun)keep.userData.bastion.waterline=segments.map(({line})=>waterline(o,line));
    return ends(o,segments,top);
  }

  function refresh(T,st,r,shores,plots,positions,groups,scene,combine,discard){
    if(!r.ocean)return;
    for(const [i,s] of shores){
      const c=st.cells[i];
      if(!['city','industry','factory','stable'].includes(c.buildingKind))continue;
      const o=plots.get(i).origin,ports=[],neighbors=[];
      for(let j=0;j<6;j++){
        const id=Ew4Battlefield.neighbor(i,j,st.width,st.height),q=positions.get(id);
        if(!q)continue;
        if(q.berth)ports.push(q);
        else neighbors.push({x:q.x,y:q.y,r2:st.cells[id].buildingKind?28**2:24**2});
      }
      const lanes=groups.find(g=>g.cells.includes(i))?.links||[];
      const key=JSON.stringify([ports,neighbors,lanes.map(e=>[e.x,e.z])]);
      if(s.key===key)continue;
      if(s.mesh)discard(s.mesh);
      s.key=key;s.mesh=null;
      const plot=plots.get(i),segments=trace(r,plot,ports,lanes,neighbors);
      s.corniche=segments;
      s.waterline=segments.map(({line})=>waterline(o,line,true));
      s.sea=segments.map(({line,length})=>({length,samples:line.length}));
      s.ends=ends(o,segments,Math.max(4.1,o.y+1.14));
      if(!segments.length)continue;
      const parts=GloryArchitecture.street(T,978521+i,k=>{
        for(const {line} of segments)revetment(k,line,c.buildingLevel,plot.region,Math.max(4.1,o.y+1.14));
      });
      parts.position.set(o.x,0,o.z);
      const mesh=combine([parts]);mesh.name='Seawall '+i;
      scene.add(mesh);s.mesh=mesh;
    }
  }
  return {refresh,apron,facesSea};
})();
