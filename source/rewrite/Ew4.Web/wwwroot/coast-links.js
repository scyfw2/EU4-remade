'use strict';
// Tie coast batteries into adjacent town walls and the landward apron of
// the docks. These are visual service lanes, never bridges for unit orders.
window.GloryCoastLinks=(T,st,r,forts,keeps,positions,plots,parts,shores,groups=[])=>{
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const turn=(x,z,a,u,v)=>({x:x+u*Math.cos(a)+v*Math.sin(a),z:z+v*Math.cos(a)-u*Math.sin(a)});
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

  function bridgehead(m){
    const [a,b]=m.userData.doors.map(d=>d.pivot);
    const x=(a[0]+b[0])*.5,z=(a[2]+b[2])*.5,k=1+5.21/Math.hypot(x,z);
    const p=turn(m.position.x,m.position.z,m.rotation.y,x*k*m.scale.x,z*k*m.scale.x);
    return {...p,rear:true,deck:m.position.y+1.82*m.scale.x};
  }
  function approach(m,q,plot,kind){
    const p=m.position,port=kind==='port';
    const aim=Math.atan2(p.x-q.x,p.z-q.y);
    const front=(a,u,v)=>turn(q.x,q.y,a,u,v);
    const entries=[];
    if(port){
      // The sea side contains the jib, the light and the ship berth.
      // Enter only from behind the stores, or the outer loading steps.
      const u=(p.x-q.x)*Math.cos(q.angle)-(p.z-q.y)*Math.sin(q.angle);
      for(const x of [clamp(u,-20,20),4,-20,20])entries.push(front(q.angle,x,-22.1));
      for(const s of [-1,1])entries.push(front(q.angle,s*24.32,-13.4));
    }else{
      // Use the transformed mouths of the streets, even on a rotated
      // riverside lot. Overlap the inherited paving by a short length.
      for(const {from,to,width} of plot?.streetEnds||[]){
        const d=dist(to,from),along=Math.sin(aim),out=Math.cos(aim);
        const mouth=(to.x-q.x)*along+(to.z-q.y)*out;
        const off=Math.abs((to.x-q.x)*out-(to.z-q.y)*along);
        if(d<1.3||mouth<13||off>24)continue;
        const u=(from.x-to.x)/d,v=(from.z-to.z)/d;
        if(u*along+v*out>-.24)continue;
        entries.push({x:to.x+1.2*u,z:to.z+1.2*v,y:to.y+.06,u,v,width,off});
      }
      const site=plot?.columnSite,a=site?.angle??0;
      const yaw=a+Math.round((aim-a)/(Math.PI/2))*Math.PI/2;
      const size=clamp((site?.scale||1)*(kind==='city'?21:20),20,27);
      if(Math.cos(aim-yaw)>.86)entries.push(front(yaw,0,size));
      entries.push(front(aim,0,size),front(aim-.23,0,size),front(aim+.23,0,size));
    }
    const angle=m.rotation.y,sector=aim+Math.PI-angle;
    const sign=Math.sin(sector)<0?-1:1;
    const dock=(u,v)=>turn(p.x,p.z,angle,u*m.scale.x,v*m.scale.x);
    const gates=[];
    if(m.name!=='coastal_fort'){
      if(!m.userData.doors)return;
      gates.push(bridgehead(m));
    }else if(Math.cos(sector)<-.36)gates.push({...dock(0,-20.44),rear:true});
    if(m.name==='coastal_fort'&&(Math.abs(Math.sin(sector))>.6||Math.cos(sector)>0)){
      gates.push(dock(sign*19.54,clamp(Math.cos(sector)*21,-9,7)));
      if(Math.cos(sector)>.37)gates.push(dock(sign*14,13.15));
    }
    let best;
    for(const [i,a] of gates.entries())for(const [j,b] of entries.entries()){
      const len=dist(a,b);
      if(len<1.9)continue;
      const dx=(b.x-a.x)/len,dz=(b.z-a.z)/len;
      if((a.x-p.x)*dx+(a.z-p.z)*dz<3)continue;
      let cost=len*.28+i*7,wet=0;
      if(b.width){
        const facing=b.u*dx+b.v*dz;
        if(facing<-.09)continue;
        cost+=b.off*.28-12*facing-b.width-11;
      }else cost+=j*2.6;
      for(let step=0;step<=Math.ceil(len);step++){
        const d=Math.min(len,step),x=a.x+dx*d,z=a.z+dz*d;
        // Reserve both rails, gate piers and the length of the casemate.
        if(r.clearance(x,z)<5)wet++;
      }
      if(wet>0)continue;
      cost+=Math.max(0,7-len);
      if(best&&best.cost<=cost)continue;
      // The approach should not tunnel under a gable. Select a street
      // or a clear gap at the back of a special landmark instead.
      const v=plot?.mesh.geometry.attributes.position.array;
      let stop=len;
      if(v){
        const x=plot.origin.x-a.x,z=plot.origin.z-a.z;
        for(let k=0;k<v.length;k+=9){
          if(Math.max(v[k+1],v[k+4],v[k+7])<1.52)continue;
          let lo=Infinity,hi=-Infinity,depth=len;
          for(let s=k;s<k+9;s+=3){
            const cx=x+v[s],cz=z+v[s+2],u=cx*dz-cz*dx;
            lo=Math.min(lo,u);hi=Math.max(hi,u);depth=Math.min(depth,cx*dx+cz*dz);
          }
          if(lo<1.55&&hi>-1.55)stop=Math.min(stop,depth);
        }
        // The town's new waterfront houses are separate from its
        // original mesh. Clip the road to the first of these facades.
        for(const e of plot.outskirts||[]){
          const across=Math.abs(dx*e.nx+dz*e.nz),along=Math.abs(dx*e.nz-dz*e.nx);
          const x=e.x-a.x,z=e.z-a.z;
          if(Math.abs(x*dz-z*dx)>2.54+.5*(e.w*across+e.d*along))continue;
          const depth=x*dx+z*dz-.5*(e.w*along+e.d*across);
          if(depth>=0)stop=Math.min(stop,depth-.56);
        }
        if(stop<3.8)continue;
        cost+=Math.max(0,len-stop)*4;
      }
      if(!best||cost<best.cost)best={a,b,dx,dz,len:stop,cost,city:q,fort:p};
    }
    return best;
  }

  function build(k,route,kind,region){
    const {p,quad,box,round,at,pick,arch}=k;
    const {a,b,dx,dz,len}=route;
    const dock=kind==='port',mill=kind==='industry'||kind==='factory';
    const stone=region?0xb69871:0x9d8c77,edge=region?0xe0c497:0xd7c9af;
    const joint=0x6d604e,iron=0x3b4045,oak=0x73472f;
    const flags=[0xab9980,0xc1ae94,0xb8aa93,0xb9a68b];
    const ground=(x,z)=>r.altitude(a.x+dz*x+dx*z,a.z-dx*x+dz*z);
    const n=Math.max(2,Math.ceil(len/1.36)),w=Math.min(2.66,1.43+len*.12);
    const path=Array.from({length:n+1},(_,j)=>{
      const z=len*j/n;
      const h=Math.max(ground(-w,z),ground(w,z),ground(0,z))+.17;
      const y=dock?5.37:b.y??h;
      return {z,y:Math.max(h,y-.22*(len-z),(a.deck||0)-.31*z)};
    });
    // Revetment courses follow the grade. The embrasures are low enough
    // for the heavy tube to traverse over the wing walls.
    for(let j=0;j<n;j++){
      const u=path[j],v=path[j+1];
      const rail=(x,h,b,g,c)=>quad(c,p(x,u.y+h,u.z),p(x,v.y+h,v.z),p(b,v.y+g,v.z),p(b,u.y+g,u.z));
      rail(-w,0,w,0,pick(flags));
      for(const s of [-1,1]){
        rail(s*.97,.041,s*1.12,.041,mill?iron:joint);
        const inside=s*(w-.08),outside=s*(w+.66);
        const high=dock?.49:j>=n-2?.23:1.4;
        rail(inside,-1.9,inside,high,stone);
        rail(outside,high,outside,-2.56,j%2?stone:joint);
        rail(outside,high,inside,high,edge);
        if(j===n-1)quad(stone,p(inside,v.y-2,v.z),p(outside,v.y-2,v.z),
          p(outside,v.y+high,v.z),p(inside,v.y+high,v.z));
        const x=s*(w+.27),z=(u.z+v.z)/2,y=(u.y+v.y)/2;
        if(!dock&&j<n-2&&j%4<2&&Math.abs(z-len/2)>1.6)box(stone,x,y+1.25,z,.89,1.13,len/n+.04,edge);
        if(dock&&j%3===0){
          round(iron,x,y+.41,z,.29,.89,.21,8);
          round(iron,x,y+1.29,z,.35,.17,.36,8);
        }
      }
    }
    // The two gate piers are part of the battery. The smaller lamp on
    // the town side picks out the entrance from the reverse viewpoint.
    if(!a.rear){
      // A flank entrance is a recessed casemate, not a road vanishing
      // under the outside of a solid earth rampart.
      const y=path[0].y;
      box(stone,0,y-2.61,-.55,5.8,6.62,3.74);
      box(edge,0,y+3.97,-.55,6.09,.43,3.98);
      box(joint,0,y-.21,1.38,2.92,3.36,.25);
      at(0,1.47,0,()=>arch(0,y+1.91,1.49,.5,stone,edge));
      for(const f of [-1,1]){
        box(edge,f*1.71,y-.24,1.44,.43,2.22,.5);
        box(oak,f*.67,y+.11,1.54,1.28,2.41,.12);
        for(const h of [.46,1.57])box(iron,f*.67,y+h,1.64,1.25,.13,.09);
      }
      box(edge,0,y-.35,1.48,3.74,.45,.79);
    }
    const gate=path[Math.min(2,Math.floor(n/3))];
    for(const s of [-1,1]){
      const x=s*(w+.33),y=gate.y,z=gate.z;
      box(stone,x,y-2.65,z,1.69,5.94,1.8,edge,.89);
      box(edge,x,y+3.29,z,1.86,.42,1.95);
      round(iron,x,y+3.7,z,.21,.81,.19,6);
      round(0xe7c489,x,y+4.45,z,.35,.61,.39,4);
      round(iron,x,y+5.06,z,.55,.44,.09,4);
    }
  }
  // Military buildings fill the dry wedges between the gun, the street and
  // the corniche. Work in map space, including the neighbouring lots, since
  // a storehouse can sit astride a hex boundary.
  function arsenal(k,lot,region){
    const {at,box,round,gable,panel,arch}=k;
    const {width:w,depth:d,role}=lot,f=d*.5;
    const powder=role==='magazine',guard=role==='guard',open=role==='yard';
    const wall=region?0xd2b287:powder?0xbba68c:guard?0xe0c8a1:0x9b513d;
    const stone=region?0x987545:0x8f816e,edge=region?0xf4d196:0xe3d5b8,joint=0x5b5146;
    const oak=0x73472f,iron=0x333b43,roof=region?0x99543c:powder?0x445668:guard?0xa24d36:0x5b6266;
    const keg=(x,z)=>{
      round(oak,x,.27,z,.61,1.44,.64,9);
      for(const h of [.48,1.27])round(iron,x,h,z,.67,.16,.67,9);
      round(0xae7344,x,1.71,z,.59,.07,.59,9);
    };
    box(stone,0,-2.4,0,w+.49,2.55,d+.39);
    box(0xc4b195,0,.15,0,w+.53,.12,d+.47);
    if(open){
      // A ball rack and barrels sit inside three masonry blast walls.
      for(const side of [-1,1]){
        box(stone,side*(w/2-.14),.27,0,.33,1.48,d);
        box(edge,side*(w/2-.14),1.75,0,.41,.19,d+.13);
        keg(side*(w/2-1.04),f-.89);
      }
      box(stone,0,.27,-f+.19,w,1.92,.39);
      box(edge,0,2.19,-f+.19,w+.14,.2,.61);
      const n=Math.floor((w-1.18)/1.03);
      box(oak,0,.27,-.24,n*1.03+.2,.48,1.39);
      for(let j=0;j<2;j++)for(let l=0;l<n-j;l++){
        const x=(l-(n-j-1)*.5)*1.03;
        round(iron,x,.75+j*.8,-.24,.31,.42,.54,7);
        round(0x424851,x,1.17+j*.8,-.24,.54,.45,.26,7);
      }
      return;
    }
    if(lot.apron){
      const h=lot.apron;
      box(stone,0,-2.13,f+h/2,w+.14,2.39,h+.24);
      box(0xb4a384,0,.24,f+h/2,w+.21,.04,h);
      for(const side of [-1,1]){
        box(stone,side*(w/2-.09),.28,f+h/2,.31,1.24,h);
        box(edge,side*(w/2-.09),1.51,f+h/2,.4,.16,h+.06);
        if(w>6.4)keg(side*(w/2-1.06),f+.87);
        if(h>3&&w>7.2){
          keg(side*(w/2-1.06),f+2.32);
          box(oak,side*(w/2-2.25),.28,f+1.18,1.22,1.09,1.55);
        }
      }
    }
    const y=guard?4.46:powder?5.14:5.63;
    box(joint,0,.26,0,w,.64,d);
    box(wall,0,.84,0,w,y-.84,d);
    box(edge,0,y-.21,0,w+.34,.24,d+.35);
    gable(roof,y,w+.54,d+.58,guard?1.85:2.22,powder?.28:1.04);
    box(roof,0,y+(guard?1.79:2.14),0,w-(powder?0:1.38),.19,.29);
    for(const s of [0,Math.PI])at(0,0,s,()=>{
      for(const side of [-1,1]){
        const u=side*(w/2-.35);
        box(edge,u,.44,f,.54,y-.69,.54);
        if(powder){
          box(stone,u,.34,f+.14,.81,1.82,.77);
          box(edge,u,2.13,f+.14,.87,.26,.82);
        }
        if(w<6.5)continue;
        const x=side*w*.315,h=powder?2.73:1.62;
        box(edge,x,h-.17,f,1.15,1.54,.18);
        panel(iron,x,h,f+.12,.84,1.21);
        for(const offset of [-.19,.19])box(joint,x+offset,h,f+.16,.07,1.23,.09);
      }
      if(s&&!powder)return;
      if(powder)for(const side of [-1,1]){
        const x=side*w*.247;
        box(stone,x,.34,f+.17,.46,3.46,.62);
        box(edge,x,3.8,f+.17,.64,.22,.71);
      }
      box(edge,0,.3,f,3.04,2.38,.42);
      at(0,f+.07,0,()=>arch(0,2.61,1.19,.37,stone,edge));
      panel(iron,0,.35,f+.23,2.5,2.49);
      for(const sign of [-1,1]){
        box(oak,sign*.57,.32,f+.24,1.06,2.45,.14);
        for(const h of [.84,2.38])box(iron,sign*.57,h,f+.34,1.14,.16,.08);
      }
    });
    for(const s of [-1,1])at(0,0,s*Math.PI/2,()=>{
      const u=w/2;
      if(powder){
        // Baffled vents above the damp course, and a hood on the ridge.
        for(const x of [-.65,.65])panel(iron,x,2.16,u+.04,.48,1.19);
        if(s===-1)return;
        for(const z of [-w*.23,w*.23]){
          box(stone,0,y+1.64,z,1.23,1.18,1.43);
          box(iron,0,y+2.59,z,1.36,.39,1.48);
          box(roof,0,y+2.97,z,1.59,.28,1.76);
        }
      }else{
        box(edge,0,1.22,u,1.64,2.13,.14);
        panel(iron,0,1.4,u+.09,1.34,1.76);
        box(edge,0,1.36,u+.14,.14,1.86,.09);
        box(edge,0,2.34,u+.14,1.36,.11,.09);
      }
    });
    if(!guard&&!powder){
      box(wall,-w*.27,y+.56,-1,1.27,3.18,1.16);
      box(stone,-w*.27,y+3.64,-1,1.51,.34,1.41);
      box(iron,-w*.27,y+3.98,-1,1.16,.04,1.1);
    }
  }
  // Rasterise the actual roofs, street mouths and quay walls in a small
  // local survey. A radius test alone misses the triangular parcels beside
  // a bastion or a row of houses. No part of a service wing can span water.
  function survey(m){
    const n=232,o=m.position;
    const {footprint,stamp,filled:used,step}=GloryRiverBlocks.grid(o.x,o.z,n);
    const rect=(x,z,nx,nz,w,d)=>footprint({x,z,nx,nz,w,d},true);
    for(const [i,p] of plots){
      if(dist(o,p.origin)>105)continue;
      stamp(p.mesh,p.origin.y+1);
      for(const e of p.outskirts||[])footprint(e,true,.75);
      for(const e of p.streetEnds||[]){
        const length=dist(e.from,e.to);
        if(!length)continue;
        rect((e.from.x+e.to.x)/2,(e.from.z+e.to.z)/2,(e.from.x-e.to.x)/length,(e.from.z-e.to.z)/length,e.width+.81,length+.86);
      }
      const shore=shores.get(i)?.mesh;
      if(shore)stamp(shore,4.2);
      for(const a of r.banks.get(i)||[])rect(a.x,a.z,a.nx,a.nz,32,a.width+16);
    }
    for(const g of groups)if(g.mesh&&g.cells.some(i=>{
      const p=positions.get(i);return p&&Math.hypot(o.x-p.x,o.z-p.y)<110;
    }))stamp(g.mesh,3.87);
    for(const q of positions.values())if(q.berth&&Math.hypot(o.x-q.x,o.z-q.y)<100){
      const u=Math.sin(q.angle),v=Math.cos(q.angle);
      rect(q.x-4*u,q.y-4*v,u,v,52,37);
    }
    for(const item of parts){
      const p=item.position;
      if(dist(o,p)>81)continue;
      item.updateMatrixWorld(true);
      item.traverse(obj=>{
        if(!obj.isMesh)return;
        const position=obj.geometry.attributes.position.clone().applyMatrix4(obj.matrixWorld);
        stamp({position:{x:0,y:0,z:0},geometry:{attributes:{position}}},4.05);
      });
    }
    const gun=m.name==='coastal_fort',yaw=m.rotation.y,s=Math.sin(yaw),c=Math.cos(yaw);
    const range=m.name==='small_fortress'?20:m.name==='large_fortress'?29.85:27.5;
    if(!gun&&m.userData.doors){
      const {x,z}=bridgehead(m);
      rect(x,z,(x-o.x)/22,(z-o.z)/22,5.3,15);
    }
    for(const other of keeps.values())if(other!==m&&dist(o,other.position)<87){
      const a=other.position;
      rect(a.x,a.z,0,1,50,50);
    }
    // Keep the steps and rear of the carriage accessible. Leave a clear
    // field for the barrel even when the crew tracks a moving target.
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const x=(i-n/2)*step,z=(j-n/2)*step,u=Math.abs(c*x-s*z),v=s*x+c*z;
      if(gun?(u<24.9&&Math.abs(v)<21&&u+Math.abs(v)<37.4||u<5.12&&v<0&&v>-29||v>0&&u<12+v*.43):
        x*x+z*z<range*range)used[j*n+i]=1;
    }
    return (x,z,nx,nz,w,d,write=false)=>footprint({x,z,nx,nz,w,d},write);
  }
  const plans=[];
  function infill({m,sites,id}){
    const free=survey(m),o=m.position;
    const built=[];
    for(const {route,q,plot,kind,j} of sites){
      const dock=kind==='port',goal=dock?turn(q.x,q.y,q.angle,0,-17):{x:q.x,z:q.y};
      const len=dist(goal,o)||1,dx=(goal.x-o.x)/len,dz=(goal.z-o.z)/len;
      const pivot={x:o.x+.485*len*dx,z:o.z+.485*len*dz};
      const axes=[];
      if(route)axes.push({x:route.a.x+route.dx*route.len*.5,z:route.a.z+route.dz*route.len*.5,u:route.dx,v:route.dz});
      if(!route||Math.abs(dx*route.dz-dz*route.dx)>.12)axes.push({...pivot,u:dx,v:dz});
      if(!route)free(pivot.x,pivot.z,dx,dz,3.21,28,true);
      const row=[],shapes=[[12.38,6.3],[9.26,5.67],[7.48,4.91],[5.83,4.24],[4.63,3.48]];
      const size=dock?3:5,first=route&&route.a.rear?4.4:4.21;
      function place(axis,side,w,d,front,t){
        const u=-axis.v*side,v=axis.u*side;
        const x=axis.x+axis.u*t-u*(front+d/2),z=axis.z+axis.v*t-v*(front+d/2);
        const D=Math.hypot(x-o.x,z-o.z);
        if(D>45||Math.hypot(x-goal.x,z-goal.z)>44||D<(m.name==='small_fortress'?20:24))return;
        if(r.clearance(x,z)<Math.hypot(w,d)/2+1.4||!free(x,z,u,v,w+1.16,d+1.46,false))return;
        let low=100,high=0;
        for(const a of [-.5,0,.5])for(const b of [-.5,0,.5]){
          const X=x+u*d*a+v*w*b,Z=z+v*d*a-u*w*b,y=r.altitude(X,Z);
          if(r.wet(X,Z)||y<2.87)return;
          low=Math.min(y,low);high=Math.max(y,high);
        }
        if(high-low>1.98)return;
        const role=w<5?'yard':w<7||row.some(a=>a.role==='workshop')?'guard':row.some(a=>a.role==='magazine')?'workshop':'magazine';
        const lot={x,z,u,v,width:w,depth:d,y:high+.04,role};
        // Add a short loading court up to the first existing path or wall.
        if(role!=='yard')for(const h of [3.73,2.43,1.61]){
          const a=x+u*(d+h)/2,b=z+v*(d+h)/2;
          if(r.clearance(a,b)<Math.hypot(w,h)/2+1||r.altitude(a+u*h*.5,b+v*h*.5)<3.7||!free(a,b,u,v,w+.55,h+.63,false))continue;
          lot.apron=h;
          free(a,b,u,v,w+.55,h+.36,true);break;
        }
        free(x,z,u,v,w+1.01,d+1.46,true);
        built.push({cell:j,role});row.push(lot);
        return true;
      }
      // Start with the longest possible wall facing a lane. The remaining
      // tapered end lots get a guard post or an open shell rack.
      outer:for(const [w,d] of shapes)for(const side of [-1,1]){
        if(row.length>=size)break outer;
        search:for(const axis of axes)for(const front of [first,6.3,8.4,10.6,12.8,15.1,17.4,19.4]){
          for(const t of [0,-2,2,-4,4,-6,6,-8,8,-10,10,-12,12]){
            if(place(axis,side,w,d,front,t))break search;
          }
        }
      }
      if(!row.length)continue;
      for(const a of row){
        const item=GloryArchitecture.street(T,7321*id+j,k=>arsenal(k,a,plot?.region));
        item.position.set(a.x,a.y,a.z);
        item.rotation.y=Math.atan2(a.u,a.v);parts.push(item);
      }
    }
    if(m.userData.bastion)m.userData.bastion.stores=built;
  }
  function mooring(q){
    // Two possible exits on each cheek of the quay. Never route a
    // breakwater across its front or through its open mooring.
    const exits=[];
    const sx=Math.sin(q.angle),cz=Math.cos(q.angle);
    for(const s of [-1,1])for(const z of [-9.23,-15.76]){
      const p=turn(q.x,q.y,q.angle,s*23.8,z);
      exits.push({...p,u:sx,v:cz,dx:s*cz,dz:-s*sx,top:6.33});
    }
    return exits;
  }
  const connected=new Set();
  function linkWall(m,ends,other,kind,q,seed){
    const port=kind==='port';
    const candidates=port?mooring(q):other?.ends;
    if(!candidates?.length||!ends?.length)return;
    let best;
    for(const a of ends)for(const b of candidates){
      const l=dist(a,b);
      if(l>43||l<.66||connected.has(a.flank)||connected.has(b.flank))continue;
      const dx=(b.x-a.x)/l,dz=(b.z-a.z)/l;
      const on=a.dx*dx+a.dz*dz,off=-b.dx*dx-b.dz*dz;
      if(port?on<-.44||off<-.53:on<.06||off<.06)continue;
      const cross=a.u*b.u+a.v*b.v;
      if(cross<-.67)continue;
      const wing=Math.sign(a.u*dz-a.v*dx)||1;
      const water=(d,t)=>r.wet(a.x+d*dx+t*dz*wing,a.z+d*dz-t*dx*wing);
      let sea=0,blocked=false;
      for(let s=1;s<l;s+=2){
        if(water(s,4)||water(s,9)||water(s,15))sea++;
        const x=a.x+s*dx,z=a.z+s*dz;
        if(port){
          const v=Math.sin(q.angle),u=Math.cos(q.angle);
          if(Math.abs((x-q.x)*u-(z-q.y)*v)<22&&((x-q.x)*v+(z-q.y)*u)>-22)blocked=true;
        }else if((x-q.x)**2+(z-q.y)**2<22**2)blocked=true;
        if((x-m.position.x)**2+(z-m.position.z)**2<(m.name==='coastal_fort'?23:16)**2)blocked=true;
      }
      if(blocked||(!sea&&l>16))continue;
      // Battery wall connectors may run over the water with the deck.
      // Keep the entire curved buttress of an ordinary fort on dry land.
      if(m.name!=='coastal_fort')for(let j=0;j<=Math.ceil(l);j++){
        const t=j/Math.ceil(l),s=1-t,f=t*t*(1+2*s),g=l*s*t*1.08;
        const x=a.x+(b.x-a.x)*f+g*(s*a.dx+t*b.dx);
        const z=a.z+(b.z-a.z)*f+g*(s*a.dz+t*b.dz);
        if(r.clearance(x,z)<6){blocked=true;break;}
      }
      if(blocked)continue;
      const cost=l+5*(2-on-off)+6*(1-cross)-sea*.55+(a.cut+(b.cut||0))*(port?2.8:1.3);
      if(!best||cost<best.cost)best={a,b,l,wing,cost};
    }
    if(!best)return;
    const {a,b,l,wing}=best;
    connected.add(a.flank);if(b.flank)connected.add(b.flank);
    const item=GloryArchitecture.street(T,seed,k=>{
      const {quad,p,round,pick}=k,n=Math.max(4,Math.ceil(l/1.42));
      // Cubic tangents are the last segment on either end of the stone cap.
      const pt=t=>{
        const s=1-t,f=t*t*(1+2*s),g=l*s*t*1.08;
        return {x:(b.x-a.x)*f+g*(s*a.dx+t*b.dx),z:(b.z-a.z)*f+g*(s*a.dz+t*b.dz),h:a.top+(b.top-a.top)*f};
      };
      const line=Array.from({length:n+1},(_,j)=>{
        const t=j/n,q=pt(t),l=pt(Math.max(0,t-.005)),h=pt(Math.min(1,t+.005)),d=dist(l,h)||1;
        const u=j===0?a.u:j===n?b.u:wing*(h.z-l.z)/d;
        const v=j===0?a.v:j===n?b.v:wing*(l.x-h.x)/d;
        return {h:q.h,at:(w,y)=>p(q.x+u*w,q.h+y,q.z+v*w)};
      });
      // Follow the curved join, including the change in height between
      // the two crests. Its section runs from the battered face to the
      // back of the service walk, not to the centre of either building.
      const faceTop=1.26,faceBottom=2.54,back=-4.12;
      if(m.name==='coastal_fort'){
        const section=(q,u)=>{
          const [x,,z]=q.at(u,-q.h);
          return [a.x+x,a.z+z];
        };
        const belt=line.map(q=>section(q,faceTop+(faceBottom-faceTop)*clamp((q.h-.45)/(8.24-.45),0,1)));
        for(let j=n;j>=0;j--)belt.push(section(line[j],back));
        (m.userData.bastion.links??=[]).push(belt);
      }
      for(let j=1;j<=n;j++){
        const a=line[j-1],b=line[j];
        const face=(u,h,v,y,c)=>quad(c,a.at(u,h),b.at(u,h),b.at(v,y),a.at(v,y));
        face(faceTop,-.45,faceBottom,-8.24,j%2?0xa39989:0xb4a696);
        face(1.36,.06,1.26,-.45,0xd7c7ad);
        face(-.12,.06,1.36,.06,0xd7c7ad);
        face(-.12,-.94,-.12,.06,0x92877a);
        face(back,-.96,-.12,-.94,pick([0xb8a58d,0xb3a187]));
        face(back,-.96,back,-8.3,0x827c70);
        if(j%4===2&&l>8){
          const [x,y,z]=a.at(.55,.02);
          round(0x9c937e,x,y,z,.59,.35,.5,6);
          round(0xe5d5bd,x,y+.34,z,.57,.16,.6,6);
        }
      }
    });
    item.position.set(a.x,0,a.z);parts.push(item);m.userData.bastion.joins++;
    return l;
  }
  for(const [i,unit] of forts){
    const m=keeps.get(unit.id);
    if(!m)continue;
    const links=m.userData.connections=[],near=[];
    delete m.userData.bastion;
    for(let d=0;d<6;d++){
      const j=Ew4Battlefield.neighbor(i,d,st.width,st.height),cell=st.cells[j];
      if(!cell?.active||!GloryDistricts.belongs(cell.buildingKind))continue;
      const q=positions.get(j);
      if(q)near.push({j,q,kind:cell.buildingKind,plot:plots.get(j)});
    }
    const wall=GlorySeawall.apron(T,r,m,i,near,parts);
    if(m.name!=='coastal_fort'&&!wall)continue;
    const sites=[];
    for(const {j,q,kind,plot} of near){
      const seed=i*1321+j;
      const seawall=linkWall(m,wall,shores.get(j),kind,q,seed);
      const route=approach(m,q,plot,kind);
      sites.push({route,q,kind,plot,j});
      if(!route&&!seawall)continue;
      if(route&&!(seawall&&kind==='port'&&route.len<12)){
        const link=GloryArchitecture.street(T,seed,k=>build(k,route,kind,plot?.region));
        link.position.set(route.a.x,0,route.a.z);
        link.rotation.y=Math.atan2(route.dx,route.dz);
        parts.push(link);
      }
      links.push({cell:j,kind,length:route?.len||seawall,seawall});
    }
    if(sites.length)plans.push({m,sites,id:i});
  }
  plans.forEach(infill);
};
