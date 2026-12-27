'use strict';
// Survey the built envelope, then cut plots along the quay and the streets.
// All distances are in map units. No parcel boundary is tied to a hex side.
window.GloryRiverBlocks=(()=>{
  const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
  const sq=(x,z)=>x*x+z*z;
  const ranges=[[12.1,5.63],[9.35,5.14],[7.2,4.73],[5.25,4.09],[4.19,3.51],[3.41,2.97],[4.67,2.4],[3.07,2.25]];
  function grid(x,z,n=220){
    const step=.5,filled=new Uint8Array(n*n);
    const X=u=>Math.round((u-x)/step+n/2),Z=v=>Math.round((v-z)/step+n/2);
    function line(a,b,k){
      if(k>=0&&k<n&&a<n&&b>=0)filled.fill(1,k*n+Math.max(0,a),k*n+Math.min(n,b+1));
    }
    // Roofs overhang the eaves. Follow diagonals tightly so an oblique
    // facade does not sterilise the entire bounding box behind it.
    function stamp(mesh,ground){
      const v=mesh.geometry.attributes.position.array;
      const {x:ox,z:oz,y:oy}=mesh.position;
      for(let j=0;j<v.length;j+=9){
        if(oy+Math.max(v[j+1],v[j+4],v[j+7])<ground)continue;
        let a=X(ox+v[j]),b=X(ox+v[j+3]),c=X(ox+v[j+6]);
        if(Math.min(a,b,c)>=n||Math.max(a,b,c)<0)continue;
        let h=Z(oz+v[j+2]),k=Z(oz+v[j+5]),l=Z(oz+v[j+8]);
        if(h>k){[h,k]=[k,h];[a,b]=[b,a];}
        if(k>l){[k,l]=[l,k];[b,c]=[c,b];}
        if(h>k){[h,k]=[k,h];[a,b]=[b,a];}
        if(l<0||h>=n)continue;
        if(l-h<=1){for(let t=h;t<=l;t++)line(Math.min(a,b,c),Math.max(a,b,c),t);continue;}
        for(let t=Math.max(0,h);t<=l&&t<n;t++){
          const u=a+(t-h)*(c-a)/(l-h);
          const w=t===k?b:t<k?a+(t-h)*(b-a)/(k-h):b+(t-k)*(c-b)/(l-k);
          line(Math.floor(Math.min(u,w)),Math.ceil(Math.max(u,w)),t);
        }
      }
    }
    function lane(ax,az,bx,bz,h){
      const dx=bx-ax,dz=bz-az,steps=Math.ceil(Math.hypot(dx,dz)/step)||1;
      const m=Math.ceil(h/step);
      for(let t=0;t<=steps;t++){
        const u=X(ax+t/steps*dx),v=Z(az+t/steps*dz);
        for(let j=-m;j<=m;j++){
          const w=Math.round(Math.sqrt(m*m-j*j));
          line(u-w,u+w,v+j);
        }
      }
    }
    function footprint(a,write=false,pad=0){
      const {x,z,nx,nz,w,d}=a;
      const W=w+pad,D=d+pad;
      const rows=Math.ceil(D/.39),cols=Math.ceil(W/.39);
      for(let row=0;row<=rows;row++){
        const t=D*(row/rows-.5);
        const px=x+nx*t,pz=z+nz*t;
        for(let j=0;j<=cols;j++){
          const s=W*(j/cols-.5),u=X(px+nz*s),v=Z(pz-nx*s);
          if(u<0||u>=n||v<0||v>=n){if(write)continue;return false;}
          if(write)filled[v*n+u]=1;
          else if(filled[v*n+u])return false;
        }
      }
      return true;
    }
    return {footprint,stamp,lane,filled,step,n,X,Z};
  }
  function survey(i,plot,{st,r,plots,groups,positions,forts,woods}){
    const {x,z}=plot.origin;
    const {footprint,stamp,lane}=grid(x,z);
    for(const [id,p] of plots){
      const o=p.origin;
      if(sq(x-o.x,z-o.z)>98**2)continue;
      stamp(p.mesh,o.y+1.43);
      for(const s of p.streetEnds||[])lane(s.from.x,s.from.z,s.to.x,s.to.z,s.width*.5+.21);
      if(p.program?.traffic&&p.columnSite){
        const {angle,scale}=p.columnSite,c=Math.cos(angle)*scale,s=Math.sin(angle)*scale;
        for(const {path,width} of p.program.traffic){
          let last;
          for(const [u,v] of path){
            const a=o.x+u*c+v*s,b=o.z+v*c-u*s;
            if(last)lane(last.x,last.z,a,b,width*scale/2+.45);
            last={x:a,z:b};
          }
        }
      }
      for(const a of p.outskirts||[])footprint(a,true,.61);
      for(const b of r.banks.get(id)||[]){
        if(b.native)continue;
        const w=b.width/2;
        const link=GloryRiverTown.returnLane(b,p.streetEnds);
        if(link)lane(link.a.x,link.a.z,link.end.x,link.end.z,2.13);
        lane(b.x-b.nx*(w+10),b.z-b.nz*(w+10),b.x+b.nx*(w+9),b.z+b.nz*(w+9),2.13);
        for(const q of b.fronts||[])for(const f of q){
          const u=b.x+f.x*b.nx-f.z*b.nz,v=b.z+f.x*b.nz+f.z*b.nx;
          lane(u,v,u,v,2.75);
        }
      }
    }
    // Protect the gun's back road, the waterfront's loading bays and
    // the approaches to a neighbour's bridge even across plot boundaries.
    for(let d=0;d<6;d++){
      const id=Ew4Battlefield.neighbor(i,d,st.width,st.height);
      for(const stem of woods.stems(id)||[])lane(stem.x,stem.z,stem.x,stem.z,Math.max(2.7,stem.r*.82));
      if(st.cells[id]?.installationKind){
        const p=Ew4Battlefield.point(id,st.width);
        lane(p.x,p.y,p.x,p.y,27.5);
      }
      const q=positions.get(id);
      if(!q)continue;
      if(forts.has(id)){
        lane(q.x,q.y,q.x,q.y,32);
        for(const {to} of plot.streetEnds||[]){
          if((to.x-x)*(q.x-x)+(to.z-z)*(q.y-z)>650)lane(q.x,q.y,to.x,to.z,3.84);
        }
        lane(q.x,q.y,x+(q.x-x)*.36,z+(q.y-z)*.36,11);
      }else if(q.berth){
        const c=Math.cos(q.angle),s=Math.sin(q.angle);
        lane(q.x-c*24-s*5,q.y+s*24-c*5,q.x+c*24-s*5,q.y-s*24-c*5,17.6);
      }
    }
    for(const g of groups){
      if(!g.mesh||!g.cells.some(i=>{const o=plots.get(i)?.origin;return o&&sq(x-o.x,z-o.z)<85**2;}))continue;
      // The low alleys at three-way junctions lie below the raised
      // cart tracks. Reserve those triangles as well as the roofs.
      stamp(g.mesh,3.84);
      for(const o of g.ornaments||[])lane(o.x,o.z,o.x,o.z,o.r+.45);
      // The road surface can dip below the height used for the roof mask.
      // Keep the street, gutters and awnings apart at those low corners too.
      for(const e of g.links)for(const {p,q,half,turn} of e.lanes||[]){
        const span=(a,b,radius)=>lane(e.x+e.dz*a.x+e.dx*a.z,e.z+e.dz*a.z-e.dx*a.x,
          e.x+e.dz*b.x+e.dx*b.z,e.z+e.dz*b.z-e.dx*b.x,radius);
        span(p,q,half+.93);
        if(turn)span(q,turn,2.1);
      }
    }
    return {footprint,lane};
  }

  function lots(i,plot,ctx,links,coast,banks){
    const {r,st,plots}=ctx,{x,z}=plot.origin;
    const city=st.cells[i].buildingKind==='city',houses=plot.outskirts;
    const {footprint,lane}=survey(i,plot,ctx);
    const scale=plot.columnSite?.scale||1;
    const minDist=(city?13.75:14.1)*scale;
    const wetLines=[];
    function shore(row,pad){
      for(let j=1;j<row.length;j++){
        const p=row[j-1],q=row[j];
        lane(p.x,p.z,q.x,q.z,pad);
      }
    }
    // The inward normal may flip on stretches shared by two bridges.
    const seen=new Set();
    for(const b of banks)for(const run of b.runs||[]){
      if(seen.has(run))continue;
      seen.add(run);
      const line=run.line.map(p=>{
        const sign=(p.x-x)*p.nx+(p.z-z)*p.nz<0?-1:1;
        const nx=sign*p.nx,nz=sign*p.nz;
        return {x:p.x-nx*p.w,z:p.z-nz*p.w,nx,nz};
      });
      shore(line,2.1);
      wetLines.push({line,deck:b.deck,sea:false});
    }
    // Work from the actual coping, including reclaimed land behind the
    // wall. A shoreline hex can have several disjoint sections of paving.
    for(const seg of coast){
      const line=seg.line.map(({u,v,r})=>({x:x+u*r,z:z+v*r,nx:u,nz:v}));
      shore(line,1.54);
      wetLines.push({line,deck:Math.max(4.1,plot.origin.y+1.14)-.93,sea:true});
    }
    function fill(px,pz,nx,nz,w,d,style,h,water=false){
      if(sq(px-x,pz-z)<(minDist+d*.4)**2||sq(px-x,pz-z)>44**2)return false;
      const a={x:px,z:pz,nx,nz,w,d,h,style};
      if(!footprint(a,false,.40))return false;
      let min=30,max=-30;
      for(const u of [-w/2,0,w/2])for(const v of [-d/2,0,d/2]){
        const X=px+u*nz+nx*v,Z=pz-u*nx+nz*v;
        if(!water&&r.wet(X,Z))return false;
        if(water&&r.wet(X,Z)){
          // Elevated plots must fit completely behind a real segment.
          const dx=X-x,dz=Z-z,radius=Math.hypot(dx,dz);
          if(!coast.some(s=>s.line.some(q=>Math.abs(dx*q.v-dz*q.u)<1.6&&dx*q.u+dz*q.v>0&&
            radius<q.r-1.42&&radius>=q.r+q.back-.37)))return false;
          continue;
        }
        const y=r.altitude(X,Z);
        min=Math.min(min,y);max=Math.max(max,y);
      }
      if(!water&&(min<2.9||max-min>2.35)||max>h+1.5)return false;
      a.h=Math.max(h,max+.045);
      a.reclaimed=water&&min<3;
      if(!water){
        for(let m=.55;m<=3.9;m+=.45){
          const x=px+nx*(m+d/2),z=pz+nz*(m+d/2);
          if(r.wet(x,z)||Math.abs(r.altitude(x,z)-h)>1||!footprint({x,z,nx,nz,w:w*.88,d:.39}))break;
          a.path=m;
        }
      }
      footprint(a,true,.61);houses.push(a);return true;
    }
    // First build long joined facades along the water, then another file
    // across deeper blocks. Short end plots turn in at the bridgeheads.
    for(const {line,sea,deck} of wetLines){
      const limit=houses.length+Math.min(11,Math.ceil(line.length*.59));
      for(const [w,d] of ranges){
        if(houses.length>=limit)break;
        for(let j=1;j<line.length-1&&houses.length<limit;j++){
          const a=line[Math.max(0,j-2)],b=line[Math.min(line.length-1,j+2)],p=line[j];
          const dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz);
          if(L<1||sq(p.x-x,p.z-z)>48**2)continue;
          const sign=dz*p.nx-dx*p.nz<0?-1:1,nx=sign*dz/L,nz=-sign*dx/L;
          for(const inset of [sea?2.3:2.82,4.55,6.05,8.92,11.2,13.84]){
            if(d<2.8&&inset>5.5)break;
            const dist=inset+d/2,px=p.x-dist*nx,pz=p.z-dist*nz;
            if(sq(px-x,pz-z)>(d<2.8?33:38.6)**2)continue;
            if(fill(px,pz,nx,nz,w,d,sea?'sea':'quay',deck,sea))break;
          }
        }
      }
    }
    // Keep the two files of doors parallel to the new street, even where
    // the original yards have been rotated in different directions. Start
    // at the junction with the high street, then subdivide the remainder.
    for(const l of links){
      if(!l.lanes?.length)continue;
      const dir=l.a===i?1:-1;
      for(const {p,q,half,through} of l.lanes){
        const u=q.x-p.x,v=q.z-p.z,len=Math.hypot(u,v);
        const tx=(l.dz*u+l.dx*v)/len,tz=(l.dz*v-l.dx*u)/len;
        const sign=dir*Math.sign(u),nx=-tz*sign,nz=tx*sign;
        const x0=l.x+l.dz*p.x+l.dx*p.z,z0=l.z+l.dz*p.z-l.dx*p.x;
        const end=len+(through?-4.18:1.94);
        let start=l.frontage?.43:l.court.width(p.z)+.95;
        while(start<end-2.75){
          let success=false;
          for(const [w,d] of ranges){
            if(start+w>end)continue;
            const t=start+w/2;
            for(const setback of [.89,2.45,4.12]){
              const depth=half+setback+d/2;
              const px=x0+tx*t-nx*depth,pz=z0+tz*t-nz*depth;
              if(!fill(px,pz,nx,nz,w,d,'lane',r.altitude(px,pz)+.21))continue;
              start+=w+.89;success=true;break;
            }
            if(success)break;
          }
          if(!success)start+=1.25;
        }
      }
    }
    // Use the street as a common spine, irrespective of which side owns
    // the lot. The civic row gives way to workshops toward the side lanes.
    for(const l of links){
      if(l.promenade||l.frontage||l.x==null)continue;
      const other=plots.get(l.a===i?l.b:l.a);
      if(other?.river?.native)continue;
      const dir=l.a===i?1:-1;
      const dx=l.dx*dir,dz=l.dz*dir;
      const length=(l.x-x)*dx+(l.z-z)*dz;
      if(length<12||length>49)continue;
      const port=l.type.includes('port');
      for(const sign of [-1,1]){
        const limit=houses.length+(port?3:5);
        const end=clamp(35.8-length,-6,7);
        for(const [w,d] of ranges.slice(0,5)){
          if(houses.length>=limit)break;
          const maxDepth=port?18:sign<0&&city?27:24.5;
          for(let front=4.95;front<=maxDepth&&houses.length<limit;front+=2.28){
            for(let along=end;along>=-17.5;along-=1.76){
              const s=length+along;
              if(s<14||s>36||s*s+front*front>39.95**2)continue;
              const curve=(l.court?.center(along*dir)||0)*dir;
              const f=sign*(front+d/2)+curve;
              const px=l.x+dx*along+dz*f,pz=l.z+dz*along-dx*f;
              if(other&&sq(px-other.origin.x,pz-other.origin.z)<19**2)continue;
              const turn=front>13.5&&w<8&&along< -6;
              const nx=turn?dx:-sign*dz,nz=turn?dz:sign*dx;
              if(wetLines.some(row=>row.line.some(q=>sq(px-q.x,pz-q.z)<(d*.5+2.55)**2)))continue;
              if(fill(px,pz,nx,nz,w,d,city?'terrace':'yard',plot.origin.y+.24))break;
            }
          }
        }
      }
    }
  }

  function build(T,plot,a,c,id){
    const {x,z,w,d,h,nx,nz,style}=a;
    const east=!!plot.region||['eg','tk'].includes(plot.streets),city=c.buildingKind==='city';
    const special=plot.streets&&city&&plot.streets!=='city'?'capital_'+plot.streets+'.png':null;
    const item=GloryArchitecture.street(T,id,k=>{
      const {box,round,at,gable,panel,terrace,pick,random,scaled}=k;
      const base=east?0xb69872:0x867c6b,cream=east?0xf2d395:0xe3d1b5;
      const slate=pick([0x4a5565,0x536470,0x494f57]),oak=0x664333;
      const f=d/2;
      box(base,0,-2.02,0,w+.3,2.26,d+.47);
      // Front steps run along the facade. On contiguous land, carry
      // the working court toward the neighbouring back doors.
      if(!a.reclaimed){
        const length=a.path||0;
        box(east?0xc6a881:city?0x9c9181:0x95846c,0,-.93,length*.5,w+1.28,1.09,d+1.63+length);
        if(length>1.2)for(const side of [-1,1])
          box(0xb6a990,side*w*.47,.155,f+.63+length*.5,.13,.042,length+.28);
      }
      box(east?0xd1b184:0xb9aa95,0,.14,.32,w+.43,.16,d+1.45);
      if(city&&!east){
        const tall=w>8&&c.buildingLevel>=4;
        const size=tall?1.12:w<4?.87:1;
        scaled(size,()=>terrace(-w*.49/size,0,w*.49/size,0,d/size,Math.max(1,Math.round(w/4.46)),w<5?2:tall?4:3));
        if(w>5.9&&(style==='lane'||random()>.38)){
          const cover=pick([0x8d3529,0x416156,0x43556a]);
          for(let j=0;j<7;j++){
            const u=w*(j-3)*.117;
            box(j%2?cream:cover,u,2.26,f+.51,w*.119,.15,1.02);
            box(j%2?cream:cover,u,2.07,f+1,w*.119,.21,.12);
          }
        }
        return;
      }
      const red=c.buildingKind==='industry'||c.buildingKind==='factory';
      const wall=east?pick([0xe2be86,0xf1d29a,0xcda578]):red?pick([0xa95b40,0x9e5035,0xb26842]):0xd5b381;
      const loft=w>8&&id%3===0;
      if(style==='lane'&&w>4.5){
        const trim=red?0x704230:0x385654;
        box(oak,0,2.59,f+.51,w*.82,.1,1.08);
        for(let i=-3;i<=3;i++){
          box(i%2?trim:cream,i*w*.115,2.64,f+.58,w*.116,.08,1.08);
          box(i%2?trim:cream,i*w*.115,2.37,f+1.11,w*.116,.34,.07);
        }
      }
      const y=loft?5.65:w>7&&id%3===1?4.76:3.61;
      box(wall,0,.3,0,w,y-.3,d);
      for(const angle of [0,Math.PI])at(0,0,angle,()=>{
        const n=Math.max(2,Math.round(w/2.11)),step=w/n;
        for(let i=0;i<n;i++){
          const u=(i-(n-1)*.5)*step;
          const gate=i===0||red&&i===n-1;
          panel(cream,u,.36,f+.014,step*.77,2.61);
          panel(gate?oak:0x344351,u,.36,f+.06,step*.64,2.43);
          if(!gate)box(wall,u,.31,f+.073,step*.75,.72,.06);
          box(cream,u,2.91,f+.081,step*.84,.14,.14);
          if(y>4)panel(0x393f42,u,3.46,f+.035,step*.43,.96);
          for(const k of [1.44,2.19])box(gate?0x493326:base,u,k,f+.12,step*.58,.082,.053);
        }
      });
      box(cream,0,y-.13,0,w+.41,.21,d+.35);
      if(!east){
        const roof=red&&random()>.31?slate:pick([0x8b4637,0x994d37,0x6a5145]);
        if(loft){
          // Paired loading sheds share a party wall, each with its
          // own ridge and a glazed gable above the wagon entrance.
          for(const s of [-1,1])at(s*w*.25,0,Math.PI/2,()=>{
            gable(roof,y+.08,d+.54,w*.5+.26,1.68,0);
            for(const side of [-1,1])
              box(0x41515b,side*(f+.31),y+.21,0,.11,.79,1.07);
          });
        }else{
          gable(roof,y+.08,w+.38,d+.44,1.34,.53);
          if(red&&w>8.2&&id%3===2){
            box(0x404548,0,y+1.15,0,w*.62,1.06,1.33);
            for(let j=-2;j<=2;j++)box(0x819398,j*w*.116,y+1.54,0,w*.086,.53,1.38);
            box(slate,0,y+2.21,0,w*.67,.18,1.83);
          }
        }
        if(w>7.5){
          for(const s of [-1,0,1]){
            box(0x453933,s*w*.29,2.84,f+.38,.125,.14,1.08);
          }
          box(roof,0,2.97,f+.49,w*.71,.14,.91);
          box(0x946738,w*.31,.25,f+.37,.87,.67,.79);
        }
        if(red&&w>6.8&&!loft){
          box(wall,-w*.28,y+.43,-.37,.81,1.85,.83);
          box(0x554739,-w*.28,y+2.28,-.37,1.05,.19,1.04);
        }
      }else{
        box(0xb99168,0,y+.06,0,w,.18,d);
        for(const s of [-1,1]){
          box(cream,0,y+.11,s*(f-.09),w,.49,.21);
          box(cream,s*(w/2-.12),y+.11,0,.23,.49,d);
        }
        if(w>6.8&&random()>.58){
          round(0x99754e,0,y+.19,0,1.1,.46,1.09);
          round(0x3d8078,0,y+.65,0,1.09,.9,.24,10);
        }else{
          box(wall,-.23*w,y+.18,0,.42*w,1.29,d*.61);
          box(cream,-.23*w,y+1.47,0,.43*w,.18,d*.64);
        }
      }
    },c.name,special);
    item.position.set(x,h-.25,z);
    item.rotation.y=Math.atan2(nx,nz);
    return item;
  }
  // After parcels are split, fit the footways up to the finished fronts.
  // These strips are built last so the pavement cannot displace a house.
  function sidewalks(T,l,ctx){
    const {plots,r}=ctx;
    const mask=survey(l.a,plots.get(l.a),ctx);
    const ground=(x,z)=>r.altitude(l.x+l.dz*x+l.dx*z,l.z-l.dx*x+l.dz*z)-l.floor;
    const stone=plots.get(l.a)?.region||plots.get(l.b)?.region?0xc6ac8b:0xa79c8b;
    const item=GloryArchitecture.street(T,l.a+l.b,k=>{
      for(const {p,q,half,through,grade} of l.lanes){
        const len=Math.hypot(q.x-p.x,q.z-p.z),tx=(q.x-p.x)/len,tz=(q.z-p.z)/len;
        const point=(t,u)=>({x:p.x+tx*t+tz*u,z:p.z+tz*t-tx*u});
        const clear=(t,u,w)=>{
          const {x,z}=point(t,u),v={x:l.x+l.dz*x+l.dx*z,z:l.z-l.dx*x+l.dz*z,nx:l.dx,nz:l.dz,w,d:w};
          return !r.wet(v.x,v.z)&&mask.footprint(v);
        };
        for(const side of [-1,1]){
          const inner=side*(half+.39);
          const start=l.frontage?0:l.court.width(p.z)+.36,end=len-(through?2.04:.12);
          const n=Math.ceil((end-start)/1.26);
          let prev,lit=false;
          for(let j=0;j<=n;j++){
            const t=start+(end-start)*j/n;
            const y=grade(t/len);
            let depth=.99;
            while(depth<3.06&&clear(t,inner+side*depth,.34))depth+=.4;
            const far=inner+side*depth,edge=point(t,far);
            if(Math.abs(ground(edge.x,edge.z)-y)>1.73)depth=.6;
            const pos=(u,h)=>{
              const a=point(t,inner+side*u);
              return k.p(a.x,y+h,a.z);
            };
            const row=[pos(-.09,.049),pos(.12,.061),pos(depth,.065),pos(depth,-1.67)];
            if(prev){
              for(let i=0;i<3;i++)k.quad(i===1?stone:i===2?0x75695b:0xdacaae,prev[i],row[i],row[i+1],prev[i+1]);
            }
            prev=row;
            if(lit||t<7||t>end-3||depth<2.4||!clear(t,inner+side*1.41,1.38))continue;
            const post=point(t,inner+side*1.41);
            k.at(post.x,post.z,0,()=>{
              k.box(0x847665,0,y-.43,0,.87,1.06,.87);
              k.round(0x3c4446,0,y+.62,0,.24,3.32,.11,7);
              k.round(0x364044,0,y+3.94,0,.29,.23,.44,5);
              k.round(0xf8d68f,0,y+4.17,0,.37,.68,.46,5);
              k.round(0x354046,0,y+4.85,0,.61,.46,.07,5);
            });
            lit=true;
          }
        }
      }
    });
    item.rotation.y=Math.atan2(l.dx,l.dz);
    item.position.set(l.x,l.floor,l.z);
    return item;
  }
  // The kerb and the paving are surveyed with the roads in forecourt.js.
  function ornament(T,site){
    const {kind,x,y,z,r,yaw}=site;
    const part=GloryArchitecture.street(T,kind,k=>{
      const {round,box,p,quad,at,link,rect}=k;
      const granite=0x807568,trim=0xe1d1ae,bronze=0x41625c;
      round(0x9e9180,0,-.65,0,2.24,.72,2.24,16);
      round(granite,0,.07,0,2.16,.05,2.16,12);
      round(0xbbac94,0,.12,0,2.14,.14,2.06,12);
      if(kind==='memorial'){
        for(const [y,w,h,c] of [[.26,2.62,.24,granite],[.5,2.25,.26,trim],[.76,1.89,1.32,0x9b8872],[2.08,2.18,.27,trim]]){
          box(c,0,y,0,w,h,w);
        }
        for(let i=0;i<4;i++)at(0,0,i*Math.PI/2,()=>{
          box(bronze,0,.94,.95,1.28,.94,.06);
          for(const y of [1.21,1.4,1.59])box(0xc7a267,0,y,1,.68,.05,.03);
        });
        for(let j=0;j<4;j++)at(0,0,j*Math.PI/2,()=>{
          round(0x536637,1.22,.26,1.22,.48,.72,.45,6);
          round(0x748249,1.22,.98,1.22,.45,.38,.17,6);
        });
        const top=rect(0,5.8,0,.85,.85);
        link(0xe7d5b5,rect(0,2.35,0,1.36,1.36),top);
        link(0xc09146,top,rect(0,6.61,0,.03,.03));
      }else if(kind==='fountain'){
        round(granite,0,.26,0,1.74,.63,1.9,12);
        round(trim,0,.89,0,1.93,.14,1.94,12);
        round(0x58868a,0,1.03,0,1.68,.04,1.68,12);
        round(bronze,0,1.07,0,.55,1.7,.28);
        round(0x76a092,0,2.38,0,.37,.47,.97,12);
        round(trim,0,2.85,0,.98,.15,1.02,12);
        round(0xdbb565,0,3,0,.24,.61,.08);
        for(let i=0;i<6;i++)at(0,0,i*Math.PI/3,()=>{
          const water=(s,t)=>p(s,2.97-1.93*t*t,.88+t*.59);
          for(let j=0;j<4;j++)quad(0xa4d1cf,water(-.051,j/4),water(.051,j/4),
            water(.051,(j+1)/4),water(-.051,(j+1)/4));
        });
      }else{
        round(trim,0,.26,0,1.92,.37,1.89,12);
        round(0x405533,0,.63,0,1.74,.31,1.68,12);
        for(let i=0;i<11;i++)at(0,0,i*Math.PI*2/11,()=>{
          round(0x647740,0,.94,1.3,.43,.38,.29,6);
          for(const side of [-1,1])round(i%2?0xffd969:0xe56645,side*.175,1.26,1.25,.229,.24,.21,6);
        });
        round(0x334f38,0,.94,0,.74,.73,.83);
        round(0x627f3f,0,1.67,0,.86,1.08,.16);
      }
    });
    part.scale.setScalar(r/2.24);
    part.position.set(x,y,z);part.rotation.y=yaw;
    return part;
  }
  function layout(T,r,st,plots,groups,shores,positions,forts,woods,changes,include,add){
    const ctx={r,st,plots,groups,positions,forts,woods};
    const links=groups.flatMap(g=>g.links);
    const sites=[];
    for(const [i,p] of plots){
      if(!changes||changes.has(i))p.outskirts=[];
      if(!include(i))continue;
      const c=st.cells[i];
      if(!['industry','factory','city','stable'].includes(c?.buildingKind))continue;
      const banks=r.banks.get(i)||[],coast=shores.get(i)?.corniche||[];
      const edges=links.filter(l=>l.a===i||l.b===i);
      if(!edges.length&&!coast.length&&!banks.length||banks.some(b=>b.native))continue;
      sites.push({i,p,c,banks,coast,edges});
    }
    for(const g of groups)if(include(g.cells[0]))for(const o of g.ornaments)add(g.cells[0],ornament(T,o));
    // An upgrade may change chunk insertion order. Always give narrow
    // riverside sites first choice, then grow out from the town.
    const rank=v=>v.banks.length?0:v.coast.length?1:v.c.buildingKind==='city'?2:3;
    sites.sort((a,b)=>rank(a)-rank(b)||a.i-b.i);
    for(const {i,p,c,banks,coast,edges} of sites){
      if(!changes||changes.has(i))lots(i,p,ctx,edges,coast,banks);
      let j=0;
      for(const a of p.outskirts||[])add(i,build(T,p,a,c,i*133+(j++)));
    }
    for(const link of links)if(link.lanes?.length&&include(link.a))add(link.a,sidewalks(T,link,ctx));
  }
  return {layout,grid};
})();
