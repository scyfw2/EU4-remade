'use strict';
// Quays, street grids and the shallow cut all use the same local tangent.
// Changes to the water raster are confined to visual terrain, never cells.
window.GloryChannelTowns=(()=>{
  const pi=Math.PI,stone=0xc9b89b,light=0xead8b4,ash=0x877766,rock=0x9b907f,
    wood=0x744933,bronze=0x58776f,dark=0x423b34;
  const bend=z=>1.22*Math.sin(z*.131),width=4.35;
  // The Bari hex sits west of the narrowest point of the isthmus.
  // Some campaigns place the town on the opposite side of the same bay.
  const adriatic=14.25;
  // Coordinates along and across the diagonal between the two Athenian inlets.
  // The street deck is dry, but the sea continues underneath the whole forum.
  const west=-17.6,east=13.6,span=4.86;
  const run=(x,z)=>.8*x+.6*(z-5),across=(x,z)=>.8*(z-5)-.6*x;
  const deck=(x,z)=>run(x,z)>west+.38&&run(x,z)<east-.38&&Math.abs(across(x,z))<6.65;
  const strait=(x,z)=>run(x,z)>-33&&run(x,z)<32&&Math.abs(across(x,z))<span+.49;
  function transect(p,angle,wet){
    const c=Math.cos(angle),s=Math.sin(angle);
    return (u,v)=>wet(p.x+c*u+s*v,p.y+c*v-s*u);
  }
  // Survey the two bays before opening the channel. The four shoulders
  // have different lengths, especially on the south-west side of the neck.
  function bariBanks(sea){
    function shoulder(sign,dir){
      const shore=x=>{
        let depth=0;
        for(let u=-2;u<=2;u++){
          let d=16;
          while(d<47&&sea(x+u,dir*(d-1))+sea(x+u,dir*d)+sea(x+u,dir*(d+1))<2)d++;
          depth+=d;
        }
        return dir*(depth/5-.55);
      };
      const lip=z=>adriatic+bend(z)+4.78*sign;
      let z=dir*30;
      for(let j=0;j<3;j++)z=shore(lip(z));
      const x=lip(z),path=[[x+1.61*sign,z]];
      for(let u=x+sign*4.4;Math.abs(u)<36;u+=sign*3.25){
        const v=shore(u);
        if(Math.hypot(u,v)>44.4)break;
        path.push([u,v]);
      }
      // On the long inside bank the shore continues almost parallel to
      // the cut. A forced turn here would fold the cross sections over.
      if(path.length===1)path[0]=[x,z];
      return {path,z};
    }
    return [-1,1].map(sign=>{
      const a=shoulder(sign,-1),b=shoulder(sign,1),path=a.path.reverse();
      const steps=Math.ceil((b.z-a.z-4)/2.45);
      for(let j=0;j<=steps;j++){
        const z=a.z+2+(b.z-a.z-4)*j/steps;
        path.push([adriatic+bend(z)+4.78*sign,z]);
      }
      path.push(...b.path);
      return sign<0?path:path.reverse();
    });
  }
  // Require two open mouths and substantial continuous land on both sides.
  // A small island or the head of a single bay must not acquire a channel.
  function neck(p,wet){
    if(wet(p.x,p.y))return;
    outer:for(const angle of [pi/6,-pi/6,pi/2]){
      const sea=transect(p,angle,wet);
      for(const side of [-1,1]){
        for(const z of [34,39,45])for(const x of [-3,0,3])if(!sea(x,z*side))continue outer;
        for(const x of [0,8,16,24,31,38])for(const z of [-9,0,9])if(sea(x*side,z))continue outer;
        for(const z of [14,18])if(sea(0,z*side))continue outer;
      }
      return angle;
    }
  }
  function survey(st,active,g,towns,style){
    const {tw,th,left,top,water,wet,grades,sample}=g,result=new Map();
    for(const {i,p} of active){
      if(st.cells[i].buildingKind!=='city'||towns.has(i))continue;
      const europe=st.map==='europe'&&st.width===79;
      const athens=europe&&i===4005,nicosia=europe&&i===4416;
      const bari=europe&&(i===3677||i===3678)&&/^bari$/i.test(st.cells[i].name);
      const angle=athens?0:nicosia?pi/6:bari?(i===3677?0:pi):neck(p,wet);
      if(angle==null||style(st,i,st.cells[i]).special)continue;
      const c=Math.cos(angle),s=Math.sin(angle),radius=Math.ceil(48/sample);
      const sea=transect(p,angle,wet),banks=bari?bariBanks(sea):null;
      const offset=bari?adriatic:0;
      // Finish the cut before filtering any bank heights. Otherwise the two
      // banks would depend on the scan direction at the portal corners.
      const cx=Math.round((p.x-left)/sample),cz=Math.round((p.y-top)/sample);
      if(athens||bari)for(let a=-radius;a<=radius;a++)for(let b=-radius;b<=radius;b++){
        const ix=cx+a,iz=cz+b;
        if(ix<0||ix>=tw||iz<0||iz>=th)continue;
        const dx=left+ix*sample-p.x,dz=top+iz*sample-p.y;
        if(athens?strait(dx,dz):Math.abs(c*dx-s*dz-offset-bend(s*dx+c*dz))<width)water[iz*tw+ix]=1;
      }
      const shore=(ix,iz)=>{
        let land=0,total=0;
        for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++){
          const w=11-a*a-b*b;
          if(w<=0)continue;
          land+=w*(1-water[(iz+a)*tw+ix+b]);total+=w;
        }
        return Math.max(-4.5,Math.min(4.45,10.2*(land/total-.5)));
      };
      for(let a=-radius;a<=radius;a++)for(let b=-radius;b<=radius;b++){
        const ix=cx+a,iz=cz+b;
        if(ix<0||ix>=tw||iz<0||iz>=th)continue;
        const dx=left+ix*sample-p.x,dz=top+iz*sample-p.y;
        const j=iz*tw+ix,u=c*dx-s*dz,v=s*dx+c*dz;
        const canalEdge=!athens?Math.abs(u-offset-bend(v))-width:Infinity;
        if(!bari&&Math.abs(v)<36&&canalEdge<0)water[j]=1;
        const r=Math.hypot(u,v),mix=Math.min(1,((athens||bari?47:39)-r)/7);
        if(mix<=0||grades.has(j))continue;
        const smooth=(athens||bari)&&ix>=3&&iz>=3&&ix<tw-3&&iz<th-3;
        // A slanted bank can pass between terrain vertices. Sink those
        // vertices just behind the masonry without widening the water mask.
        const buried=Math.abs(v)<(bari?43:28)&&canalEdge<1.93;
        grades.set(j,{mix,y:buried?-4.5:smooth?shore(ix,iz):water[j]?-4.5:4.45});
      }
      const pass=athens?deck:(x,z)=>crossing(x-offset,z);
      result.set(i,{x:p.x,z:p.y,q:p,kind:athens?'athens':bari?'bari':'canal',angle,sea,banks,crossing:pass,
        blocked:(x,z)=>sea(x,z)&&!pass(x,z)});
    }
    return result;
  }

  const crossings=[-9,10];
  const crossing=(x,z)=>Math.abs(x)<8.8&&crossings.some(v=>Math.abs(z-v)<1.6);
  // Check the plot corners and midpoints against the water and street deck.
  function plot(site,x,z,yaw,w,d){
    const c=Math.cos(yaw),s=Math.sin(yaw);
    for(const u of [-w/2,0,w/2])for(const v of [-d/2,0,d/2]){
      const a=x+c*u+s*v,b=z+c*v-s*u;
      if(site.sea(a,b)&&!(site.kind==='athens'&&deck(a,b)))return false;
    }
    return true;
  }
  // A water town sits on a fixed terrace at world height 4.62. Only the
  // permanent model contributes to the map, never upgrade or flag previews.
  const seaLevel=-4.62;
  function build(k,site){
    const greek=site.kind==='athens',fronts=[];
    const shore=[];
    if(!site.display&&!k.upgrade&&!site.waterline&&Number.isFinite(site.x)){
      const c=Math.cos(site.angle),s=Math.sin(site.angle);
      k.shore=points=>shore.push(points.map(([x,,z])=>[site.x+c*x+s*z,site.z+c*z-s*x]));
    }
    const home=(x,z,a,w,d,floors=2,stage=1,flat=false)=>{
      if(stage>k.tier||!plot(site,x,z,a,w+.5,d+.5))return;
      const h=2.25*floors+.94;
      if(stage===k.upgrade){
        const street=d/2+.68;
        fronts.push({x:x+street*Math.sin(a),z:z+street*Math.cos(a),yaw:a,width:w,height:h,y:0});
      }
      k.course(0,h+1.25,()=>k.at(x,z,a,()=>k.seeded(757+Math.round(81*x+191*z),()=>{
        const wall=k.pick(greek?[0xeee0bd,0xe7c499,0xdba77a,0xf4e6cf]:[0xdeb987,0xc59564,0xe4ce9b,0xf4deae]);
        const roof=k.pick([0xb35235,0xcb7040,0x9c462e,0xae573f]);
        const shutters=k.pick([0x485953,0x456573,0x4b6251,0x764f39]);
        const base=greek&&deck(x,z)?-.19:-1;
        k.box(ash,0,base,0,w+.44,.65-base,d+.44);
        k.box(wall,0,.65,0,w,h-.65,d);
        k.box(light,0,h-.29,0,w+.39,.3,d+.39);
        if(flat){
          k.box(stone,0,h,0,w,.19,d);
          for(const t of [-1,1]){
            k.box(wall,0,h,t*(d-.3)/2,w,.55,.3);
            k.box(wall,t*(w-.3)/2,h,0,.3,.55,d);
          }
          k.box(0xb99c73,-w*.21,h+.12,-d*.19,1.8,.96,1.8);
        }else{
          k.box(wood,0,h,0,w+.58,.22,d+.58);
          k.gable(roof,h+.22,w+.68,d+.68,1.28,w*.17);
          k.box(0xd07a52,0,h+1.43,0,w*.71,.16,.3);
        }
        for(const side of [0,pi/2,pi,-pi/2]){
          const end=Math.abs(side)===pi/2,W=end?d:w,D=(end?w:d)/2;
          const n=Math.max(2,Math.floor(W/1.94));
          k.at(0,0,side,()=>{
            for(let j=0;j<n;j++)for(let l=0;l<floors;l++){
              const u=(j-(n-1)*.5)*W/n,y=1.22+2.25*l;
              if(!end&&l===0&&j===Math.floor(n/2)){
                k.panel(wood,u,.58,D+.035,1.08,1.99);continue;
              }
              k.panel(dark,u,y,D+.019,.73,1.11);
              k.panel(0xf1e7ca,u,y-.12,D+.03,1.05,.12);
              if(!end)for(const sign of [-1,1])k.panel(shutters,u+sign*.53,y,D+.03,.28,1.14);
            }
            if(side===0&&floors>1&&w>5.2){
              k.box(wood,0,3.03,D+.38,w*.65,.18,.89);
              k.box(wood,0,3.82,D+.76,w*.64,.09,.1);
              for(let j=-3;j<=3;j++)k.box(wood,w*.1*j,3.13,D+.76,.09,.74,.1);
            }
          });
        }
      })),stage);
    };
    function cypress(x,z,h){
      if(site.sea(x,z)&&!(greek&&deck(x,z)))return;
      k.round(wood,x,-.3,z,.17,1.77);
      k.round(0x474e2d,x,1,z,.57,.95,.9);
      k.round(0x485e38,x,1.93,z,.91,h-1.9,.095);
    }
    // A live flag inspection brings the local water outline onto its plinth.
    if(site.display){
      const radius=37.25/site.scale;
      for(let z=-47;z<=47;z++)for(let x=-47;x<=47;x++){
        if(x*x+z*z>radius*radius||!site.sea(x,z))continue;
        const a=x;
        while(x<47&&(x+1)**2+z*z<=radius*radius&&site.sea(x+1,z))x++;
        k.cap(0x34788b,k.rect((a+x)/2,-.1,z,x-a+1,1.01));
      }
    }
    const {roof,centre,posts}=greek?acropolis(k,home,cypress):
      site.kind==='bari'?bariTown(k,site,home,cypress):waterway(k,site,home,cypress);
    if(shore.length)site.waterline=shore;
    const [x,z]=centre;
    return {roof,posts,fronts,court:{scale:1,bearing:0,floor:.5,line:true,
      horse:[x,z,.153],gun:[x,z,.15],foot:[x,z,.144],armor:[x,z,.135]}};
  }

  // A thin stone coping follows a chain of surveyed points. Nothing spans
  // between the two sides of a cove, including the buried parts of the quay.
  function coping(k,path,h=.42,w=.81){
    for(let j=1;j<path.length;j++)k.line(...path[j-1],...path[j],length=>{
      k.box(rock,0,-5.65,0,length+.16,5.65+h,w);
      k.box(stone,0,h-.09,0,length+.17,.24,w+.16);
      if(length>2)for(let n=-length/2+1.33;n<length/2;n+=1.74)
        k.box(ash,n,h+.15,0,.051,.012,w+.09);
    });
  }
  function market(k,x,z,a,color){
    k.at(x,z,a,()=>{
      for(const t of [-1,1])for(const u of [-1,1])
        k.box(wood,t*1.68,.12,u*.93,.13,2.56,.13);
      k.box(wood,0,.21,.51,3.61,1.09,.95);
      for(let j=-3;j<=3;j++){
        const tint=j%2?light:color;
        k.box(tint,j*.56,2.67,0,.57,.13,2.34);
        k.box(tint,j*.56,2.34,1.16,.57,.36,.11);
        k.round(j%2?0xd19938:0x8a4d2c,j*.47,1.31,.6,.24,.25,.28);
      }
    });
  }
  function vaultedStreet(k){
    const {at,p,box,quad,round}=k;
    at(0,5,-Math.atan2(.6,.8),()=>{
      const mid=(west+east)/2,length=east-west;
      const soffit=u=>-4.96+4.33*Math.sqrt(Math.max(0,1-(u/span)**2));
      // A long barrel vault with open ends. Separate arch stones cast a
      // shadow on the reveal without plugging the actual water surface.
      for(let j=0;j<24;j++){
        const l=-span*Math.cos(j*pi/24),r=-span*Math.cos((j+1)*pi/24);
        quad(ash,p(west,soffit(l),l),p(east,soffit(l),l),p(east,soffit(r),r),p(west,soffit(r),r));
        for(const sign of [-1,1]){
          const edge=sign<0?west:east,u=-l*sign,v=-r*sign;
          const panel=(x,y1,y2,h1,h2,col)=>quad(col,p(x,y1,u),p(x,y2,v),p(x,h2,v),p(x,h1,u));
          panel(edge,soffit(u),soffit(v),.12,.12,rock);
          panel(edge+sign*.11,soffit(u),soffit(v),soffit(u)+.56,soffit(v)+.56,j%2?stone:light);
        }
      }
      box(0xc1b194,mid,-.25,0,length,.32,13.1);
      // A darker band of voussoirs and a projecting keystone distinguish
      // both portals from the uninterrupted wall behind the waterfront.
      for(const edge of [west,east]){
        const side=edge<0?-1:1;
        box(light,edge+side*.08,-.86,0,.36,.95,.76);
        box(ash,edge+side*.18,-.64,0,.24,.44,.41);
      }
      for(const side of [-1,1]){
        const ledge=side*(span+1.13);
        // Just the two side walls touch the water, not the spanning deck.
        k.shore?.(k.rect((26.75-28)/2,0,ledge,28+26.75,2.26));
        box(ash,mid,-5.45,ledge,length,5.46,2.26);
        for(const [a,b] of [[-28,west],[east,26.75]]){
          const n=Math.ceil((b-a)/1.61);
          box(rock,(a+b)/2,-5.66,ledge,b-a+.06,5.83,2.26);
          for(let j=0;j<n;j++){
            const x=a+(b-a)*(j+.5)/n;
            box(j%3===0?light:stone,x,.15,ledge,(b-a)/n-.04,.18,2.44);
            if(j%3===0)round(dark,x,.33,ledge-side*.74,.177,.49,.212);
          }
        }
      }
      for(const edge of [west,east]){
        box(stone,edge,.11,0,.71,.54,10.88);
        box(light,edge,.65,0,.86,.19,10.98);
        for(const sign of [-1,1]){
          if(edge===west&&sign<0)continue; // Temple stylobate forms this pier.
          const u=sign*5.62;
          box(ash,edge,-5.24,u,1.83,6.1,1.46);
          box(stone,edge,.86,u,1.99,.28,1.68);
          box(light,edge,1.14,u,1.18,1.16,1.17);
          round(bronze,edge,2.29,u,.63,.76,.14);
        }
      }
    });
  }
  function pier(k,color,x,y,z,r,h,tip,n){
    k.round(color,x,y,z,r,h,tip,n);
    if(!k.shore)return;
    const radius=r+(tip-r)*(seaLevel-y)/h;
    k.shore(Array.from({length:n},(_,i)=>{
      const a=(2*i-1)*pi/n;
      return k.p(x+radius*Math.sin(a),seaLevel,z+radius*Math.cos(a));
    }));
  }
  // The inlets run past the ends of the vault. Follow the surveyed zero
  // contour, not the boundary of the level terrace several metres inland.
  // Walk each chain with the water on its right. The four shorter walls
  // terminate on the actual corners of the portal quays.
  function seafront(k){
    const {p,quad,round}=k;
    return function wall(knots,tail=1,outer=false,channel=false){
      // Join the batter, toe, promenade and coping at shared cross sections,
      // including the inside of the bay where box sections would leave gaps.
      const line=[];
      for(let i=1;i<knots.length;i++){
        const [a,b,c,d]=[i-2,i-1,i,i+1].map(j=>knots[Math.max(0,Math.min(knots.length-1,j))]);
        const n=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/2.25);
        for(let j=0;j<n;j++){
          const t=j/n,s=1-t;
          line.push(b.map((v,m)=>v+t*t*(1+2*s)*(c[m]-v)+.5*s*t*(s*(c[m]-a[m])-t*(d[m]-v))));
        }
      }
      line.push(knots.at(-1));
      const wide=outer&&!channel;
      const toe=wide?2.19:1.18,foot=wide?1.63:.94,rim=wide?.85:.49,back=outer?-3.25:-1.26;
      const height=channel?.54:outer?1.41:.97;
      const profile=[
        [back,-5.9],[toe,-5.9],[toe,-3.86],[foot,-3.59],[rim,-.16],
        [rim+.11,-.12],[rim+.11,.31],[rim,.33],[rim,height-.19],
        [rim+.17,height-.19],[rim+.17,height],[rim-1.01,height],[rim-1.01,height-.19],
        [rim-.85,height-.19],[rim-.85,.28],[back,.28]
      ];
      const tint=[ash,0x625f53,0x817967,rock,ash,stone,light,0xbdab8b,ash,stone,light,stone,ash,rock,0xb6a589,ash];
      const normal=[];
      const rings=line.map(([x,z],j)=>{
        const a=line[Math.max(0,j-1)],b=line[Math.min(line.length-1,j+1)];
        const yaw=Math.atan2(b[0]-a[0],b[1]-a[1]),u=Math.cos(yaw),v=-Math.sin(yaw);
        // Let the butt end die into the hillside. The other end of a
        // short chain must stay square where it meets a portal quay.
        const end=outer?Math.min(j,line.length-1-j):tail>0?line.length-1-j:j;
        const taper=channel?0:end===0?1:end===1?.27:0;
        normal.push([u*.02,0,v*.02]);
        const at=(d,h)=>{
          const offset=d-(d-back)*taper*.49;
          return p(x+offset*u,h-taper*.59,z+offset*v);
        };
        if(!end&&channel){
          // A round pier returns the parapet into the bank without a
          // projecting corner or loose armour stones beyond the masonry.
          pier(k,ash,x,-5.84,z,2.49,5.92,1.96,16);
          round(stone,x,.08,z,2.04,.38,1.99,16);
          round(light,x,.46,z,2.1,.23,2.1,16);
          round(rock,x,.69,z,1.59,.12,1.59,16);
          round(stone,x,.81,z,.81,.95,.65,10);
          round(dark,x,1.76,z,.79,.25,.67);
          round(0xe5b36c,x,2.01,z,.51,.88);
          for(let t=0;t<4;t++)round(dark,x+.51*Math.sin(t*pi/2),1.99,z+.51*Math.cos(t*pi/2),.083,.95);
          round(bronze,x,2.89,z,.76,.62,.08);
        }
        if(!end&&!channel)k.at(x,z,yaw,()=>{
          const dir=j?-1:1,r=outer?1.21:.89;
          for(const [u,v,h,size] of [[.8,.05,2.05,1.1],[.2,-1,2.73,.84],[1.66,.75,.94,.91],[1.11,-.93,1.31,.73]]){
            const d=dir*v*r;
            pier(k,0x7c7364,u*r,-5.56,d,r*size,1.1+h,r*size*.51,6);
            round(0x918573,u*r,h-4.47,d,r*size*.51,.33,r*size*.25,6);
          }
        });
        if(outer&&j>2&&j<line.length-2&&j%5===0&&(!channel||Math.abs(z)>23&&end>3)){
          k.at(x,z,yaw,()=>{
            const face=k.rect(1.44,-5.34,0,2.3,1.67),cap=k.rect(.81,.16,0,1.36,1.16);
            k.shore?.(face.map((a,i)=>{
              const b=cap[i],t=(seaLevel-a[1])/(b[1]-a[1]);
              return a.map((v,j)=>v+t*(b[j]-v));
            }));
            k.link(0x938573,face,cap);k.cap(stone,cap);
            k.box(stone,.56,.16,0,1.47,height+.01,1.23);
            k.box(light,.56,height+.17,0,1.63,.24,1.44);
          });
        }
        return profile.map(([d,h])=>at(d,h));
      });
      // At sea level both the toe and the back are vertical, even at the
      // tapered ends. Close along this bank, never across the channel.
      k.shore?.([...rings.map(r=>r[1]),...rings.map(r=>r[0]).reverse()]);
      for(let j=1;j<rings.length;j++){
        const a=rings[j-1],b=rings[j];
        for(let i=0;i<a.length;i++){
          const m=(i+1)%a.length;
          const color=i===10&&j%3===1?stone:i===14&&j%3===0?0xbbaa90:tint[i];
          quad(color,a[i],a[m],b[m],b[i]);
        }
        // Coursing with staggered joints on the sloping seaward face.
        const pt=(t,h)=>{
          const mix=(a,b,f)=>a.map((v,m)=>v+f*(b[m]-v));
          const left=mix(a[3],a[4],h),right=mix(b[3],b[4],h);
          const bias=mix(normal[j-1],normal[j],t);
          return mix(left,right,t).map((x,m)=>x+bias[m]);
        };
        for(let l=0;l<3;l++){
          const lo=l/3,hi=lo+.315,split=l===1?.49:.03;
          quad(ash,pt(0,hi),pt(0,lo+1/3),pt(1,lo+1/3),pt(1,hi));
          quad(ash,pt(split,lo),pt(split,hi),pt(split+.031,hi),pt(split+.031,lo));
        }
      }
      for(const ring of [rings[0],rings.at(-1)]){
        for(const ids of [[0,1,2,3,4,7,14,15],[4,5,6,7],[7,8,13,14],[9,10,11,12]]){
          const face=ids.map(i=>ring[i]);
          k.cap(rock,ring===rings[0]?face.reverse():face);
        }
      }
    };
  }
  function piraeus(k){
    const {round}=k,wall=seafront(k);
    const lip=(t,side)=>[.8*t-.6*side*5.55,5+.6*t+.8*side*5.55];
    wall([[.58,-39],[2.26,-33],[4.63,-26.91],[8.68,-23.06],[14,-21.28],[23.83,-21.91],
      [29.4,-20.69],[34.04,-17.19],[38.25,-11.58],[39.42,-6.88],[37.72,2.9],
      [38.84,12.13],[40.21,17.2],[42.51,21.1],[44.63,23.35]],1,true);
    wall([lip(-28,-1),[-21.52,-18.42],[-22.68,-23.82],[-24.9,-28.14],[-28,-31.33],[-32.13,-33.14]]);
    wall([[-34.24,-7.04],[-30.16,-7.33],lip(-28,1)],-1);
    wall([lip(26.75,1),[20.8,28.14],[26.5,32.22],[30.65,35.4]]);
    wall([[38.82,30.12],[35.47,25.74],[31.15,21.85],lip(26.75,-1)],-1);
    // Round lookout at the point, with a bronze harbour light.
    const x=38.64,z=-7.08;
    pier(k,ash,x,-5.7,z,4.06,5.78,3.15,16);
    round(stone,x,.08,z,3.24,.55,3.24,16);
    round(light,x,.63,z,3.39,.21,3.39,16);
    round(rock,x,.84,z,2.77,.68,2.71,16);
    round(stone,x,1.52,z,2.84,.21,2.84,16);
    round(ash,x,1.73,z,1.36,.34,1.36,12);
    round(stone,x,2.07,z,1.17,2.19,.96,12);
    round(light,x,4.26,z,1.24,.28,1.24,12);
    round(bronze,x,4.54,z,1.03,.28,.86);
    round(0xdeaf6e,x,4.82,z,.72,1.22,.72);
    for(let j=0;j<6;j++)
      round(dark,x+.75*Math.sin(j*pi/3),4.8,z+.75*Math.cos(j*pi/3),.097,1.3,.097,5);
    round(bronze,x,6.04,z,1.08,.95,.12,12);
    round(0xbf9953,x,6.97,z,.13,.56,.05);
  }
  function agora(k){
    const {at,box,round,link,cap,p,tri,quad}=k;
    const marble=0xf4e3bf,shade=0xb59c78,metal=0x324e4b,green=0x537d70,gold=0xe6b24f;
    // Elliptical sections offset from the previous course give the figures
    // their stance. They bake into the same stone batch as the colonnade.
    function figure(color,rows,n=8){
      let last;
      for(const [x,y,z,w,d] of rows){
        const ring=Array.from({length:n},(_,j)=>p(x+w*Math.sin(j*2*pi/n),y,z+d*Math.cos(j*2*pi/n)));
        if(last)link(color,last,ring);
        last=ring;
      }
      cap(color,last);
    }
    // The north island faces the market crossing. Keep the shield, steps
    // and spear inside its kerbs, clear of the entire east-west parade.
    at(.22,2.42,-.24,()=>{
      for(const [r,y,h,tint] of [[1.77,.36,.23,ash],[1.65,.59,.22,stone],[1.44,.81,.2,marble]])
        round(tint,0,y,0,r,h,r,12);
      box(shade,0,1.01,0,1.91,.19,1.91);
      box(light,0,1.2,0,1.66,1.38,1.66);
      for(let i=0;i<4;i++)at(0,0,i*pi/2,()=>{
        box(metal,0,1.4,.84,1.04,.94,.05);
        for(let j=0;j<10;j++){
          const a=j*pi/5;
          box(gold,.31*Math.sin(a),1.82+.31*Math.cos(a),.88,.12,.11,.06);
        }
      });
      box(shade,0,2.58,0,1.91,.16,1.91);
      box(marble,0,2.74,0,2.09,.26,2.09);
      round(metal,0,3,0,.96,.16,.93,10);
      // Bronze Athena with a fluted peplos, high crested helm and spear.
      figure(green,[[0,3.16,-.09,.8,.67],[-.09,4.27,0,.55,.48],[.05,5.33,0,.42,.35],
        [0,6.05,0,.61,.43],[0,6.28,0,.63,.32],[0,6.44,0,.21,.21]],12);
      for(let j=0;j<12;j++){
        const a=j*pi/6;
        tri(metal,p(.05+.41*Math.sin(a),5.31,.36*Math.cos(a)),p(.82*Math.sin(a),3.17,.69*Math.cos(a)-.09),
          p(.82*Math.sin(a+.25),3.17,.69*Math.cos(a+.25)-.09));
      }
      round(gold,.05,5.28,0,.45,.12,.46);
      figure(metal,[[0,6.34,0,.21,.2],[0,6.58,.07,.21,.21],[0,6.72,.09,.33,.34],[0,7.16,.03,.34,.37]]);
      round(gold,0,7.01,.02,.42,.1,.41,10);
      round(green,0,7.11,0,.41,.31,.22,10);
      for(let j=0;j<10;j++){
        const a=-.73+j*.25;
        box(j%3?metal:green,0,7.13+.49*Math.cos(a),-.64*Math.sin(a),.19,.34,.17);
      }
      figure(metal,[[-.52,6.03,0,.2,.21],[-.85,5.7,.12,.17,.18],[-1.11,6.04,.29,.14,.17]]);
      round(metal,-1.11,3.04,.29,.065,5.24,.061,6);
      round(gold,-1.11,8.27,.29,.16,.56,0,6);
      figure(green,[[.49,6.17,0,.21,.2],[.72,5.53,.23,.18,.19],[.82,5.1,.46,.14,.15]]);
      // Convex round shield with a bronze boss and gilt sunburst.
      at(.81,.5,.35,()=>{
        const rim=(r,j,z)=>p(r*Math.sin(j*pi/12),5.09+r*Math.cos(j*pi/12),z);
        for(let j=0;j<24;j++){
          quad(gold,rim(.97,j,0),rim(.97,j+1,0),rim(.85,j+1,.07),rim(.85,j,.07));
          tri(metal,rim(.97,j,0),rim(.97,j+1,0),p(0,5.09,-.23));
          tri(j%2?bronze:green,rim(.85,j,.07),rim(.85,j+1,.07),p(0,5.09,.33));
          if(j%2===0)tri(gold,rim(.69,j,.14),rim(.12,j-1,.32),rim(.12,j+1,.32));
        }
        round(gold,0,4.95,.32,.16,.28,.13);
      });
    });
    // Carved lions flank the temple approach. Both sit beyond the stair
    // landing and face down the street toward the water.
    for(const s of [-1,1])at(-4.10+s*2.84,-2.11,-.07*s,()=>{
      box(ash,0,-.25,0,1.63,.81,2.1);
      box(light,0,.56,0,1.55,.54,2);
      box(marble,0,1.1,0,1.67,.16,2.18);
      figure(light,[[0,1.26,-.17,.62,.79],[0,1.79,-.28,.64,.61],[0,2.44,.18,.46,.49]]);
      for(const u of [-1,1]){
        round(marble,u*.28,1.26,.45,.19,1.04,.19,6);
        box(light,u*.28,1.26,.61,.4,.22,.62);
        round(light,u*.33,3.06,.25,.13,.22,.08,5);
      }
      figure(shade,[[0,2.08,.34,.28,.36],[0,2.68,.27,.62,.61],[0,3.1,.24,.48,.41],[0,3.25,.23,.19,.18]]);
      round(marble,0,2.51,.57,.35,.56,.38);
      box(light,0,2.55,.93,.45,.22,.26);
      box(ash,0,2.73,1.04,.18,.09,.11);
    });
    // Flush terracotta and lapis tesserae leave the south post walkable.
    at(-.38,10.85,.05,()=>{
      const ray=(r,j)=>p(r*Math.sin(j*pi/12),.428,r*Math.cos(j*pi/12));
      round(ash,0,.4,0,1.71,.015,1.71,24);
      round(marble,0,.415,0,1.59,.008,1.59,24);
      for(let i=0;i<24;i++){
        quad(i%2?0xa34f36:0x315866,ray(1.29,i),ray(1.53,i),ray(1.53,i+1),ray(1.29,i+1));
        tri(i%2?0xc8834d:0x315866,ray(.28,i-1),ray(1.22,i),ray(.28,i+1));
      }
      round(gold,0,.425,0,.27,.015,.27,12);
    });
  }
  function acropolis(k,home,cypress){
    const {at,box,round,tri,p,avenue}=k;
    piraeus(k);
    vaultedStreet(k);
    // A short footing under the temple terrace closes the last notch
    // between the flanking quay and the Acropolis stair.
    at(-5.25,-15.9,.2,()=>box(rock,-6.4,-5.02,1.65,5.45,5.26,3.03));
    // The ridge above the lower market. Stepped stylobate, Doric peristyle,
    // broken shafts and a surviving pediment rather than a generic palace.
    at(-5.25,-15.9,.2,()=>k.scaled(.86,()=>{
      for(let j=0;j<4;j++)box([rock,0xb8a487,stone,light][j],0,.17+j*.91,0,21-j*.73,.94,13-j*.7);
      for(let j=0;j<8;j++)box(stone,0,.07+j*.46,8.9-j*.43,6.4,.48,.59);
      for(const side of [-1,1]){
        box(0xccb895,0,3.84,side*2.34,11.65,4.95,.78);
        for(let j=-4;j<=4;j++){
          const x=j*2.05,z=side*4.43,broken=j===-3&&side>0;
          round(0xf4dfb6,x,3.8,z,.56,broken?2.6:5.76,.443,10);
          if(!broken){
            round(0xe2c99d,x,9.36,z,.48,.29,.75);
            box(light,x,9.64,z,1.32,.36,1.32);
          }
        }
        for(let j=-1;j<=1;j++){
          round(light,side*8.2,3.8,j*2.22,.57,5.8,.45,10);
          box(stone,side*8.2,9.59,j*2.22,1.29,.41,1.3);
        }
        box(stone,0,9.96,side*4.43,17.9,1.05,1.27);
        for(let i=-8;i<=8;i++)box(0xeee1bc,i,10.47,side*5.07,.41,.55,.11);
        box(light,side*8.2,9.96,0,1.19,1.07,8);
        at(side*8.82,0,side*pi/2,()=>{
          tri(stone,p(-5,11,0),p(5,11,0),p(0,13.14,0));
          tri(0x9c8264,p(-3.98,11.26,.03),p(3.98,11.26,.03),p(0,12.86,.03));
        });
      }
      box(light,0,11,0,18.23,.24,10.6);
      k.gable(0xbd805a,11.19,18.28,10.6,2.16);
      box(0xd9af7b,0,13.3,0,18.41,.26,.44);
      for(const s of [-1,1])for(let j=-9;j<=9;j++){
        const x=.966*j;
        k.quad(0xd6a079,p(x-.036,11.26,5.3*s),p(x+.036,11.26,5.3*s),
          p(x+.036,13.42,0),p(x-.036,13.42,0));
      }
    }));
    // Low neighbourhoods, including the two small capes beyond the water.
    [
      [-26.45,-36,.38,5.5,3.91,1,3],[-19.25,-41,.2,5.75,4.12,2,4],
      [-18,-33,.39,6.2,4.45,1],[-16.26,-25.9,.08,5.79,4.7,2],[-8.65,-31.16,-.22,5.26,4.52,1,2],
      [-7,-24.17,-.23,5.67,3.72,1,3],[-29,2,.09,6,5.7,2],[-21.02,1.41,.25,5.98,4.83,2],
      [-9.14,-5.75,-.36,4.3,2.64,2,1,true],[-12.11,-.12,-.22,5,4.1,1,4],[-27,14,.3,7.4,5.6,1],[-18.6,16,-.11,6,6.1,2],
      [-11,18,-.22,6.8,4.63,2,2],[-4.3,20,-.14,5.3,5.4,2,1,true],
      [4,21,.2,6.8,4.65,2,2],[1,28,.1,7.3,4.6,1,4],
      [9.8,-12,.05,8.32,6.55,3,1,true],[19.5,-12,-.04,7.42,5.95,2],
      [27,-9,-.52,5.4,5.21,2,2],[27,-.68,-1.36,7,6.2,2,2],
      [17,-2,-1.52,7.48,5.89,2],[8.82,11.2,-.644,4.11,3.28,2],
      [24.75,10.31,.03,5.8,3.51,1,1,true],[31,12.64,-.46,5.5,4.63,1,3],
      [35.22,18.44,-.74,4.9,3.94,2],[39.16,22.81,-.74,4.44,3.83,1,2],
      [9,29,-.49,6.24,4.09,1,2],[16.77,35.29,-.49,5.63,4.71,1,4],
      [-27.15,-3.51,-.19,4.19,2.44,1,5],[33.54,1.12,-1.55,4.9,3.15,2,6],
      [-4.41,-37,-.21,5.66,4.5,1,7]
    ].forEach(row=>home(...row));
    // The plaza meets the stair and the lower coastal streets.
    box(0xb9a88a,-.7,.07,7,18.5,.33,12.6);
    for(const line of [
      [-32,8,-8.4,7,3.2],[-8.4,7,9.5,6.1,3.7],[9.5,6.1,35.68,6.2,3.2],
      [-3.24,-32,.42,-32.1,1.71],[3.1,-17.8,6.83,-20.61,1.64],
      [7,25.26,14.55,24.01,1.47],[14.55,24.01,20.12,29.31,1.52],
      [-3.65,-8.45,-5.45,15.4,3.1],[6,-6.9,5.42,6.3,2.26],[5.42,6.3,3.85,11.6,2.42],[3.85,11.6,7.61,15.66,2.15],
      [11.44,6.2,22.5,14.65,1.56],[22.5,14.65,28.14,15.55,1.56],[28.14,15.55,37,24.3,1.48],
      [-22,8.3,-22.6,10.9,1.74],[5.9,-5.76,22.5,-6.31,1.81],
      [22.5,-6.31,22.8,6.31,1.9],[6,-5.81,3.1,-17.8,2.13],
      [3.1,-17.8,-2.2,-26,2.02],[-2.2,-26,-3.24,-32,1.9],
      [-2.6,-26.2,-11.8,-26.79,1.87],[-11.8,-26.7,-12.73,-32.76,1.87],
      [-9.55,11.8,3.41,15.4,2.1],[3.4,15.4,5.46,17,2.09],
      [-.6,16.86,-14,23.54,1.56],[-14,23.54,-20.76,20,1.66],
      [-12.73,-32.76,-13.35,-36.85,1.87],[-13.35,-36.85,-23,-38.17,1.81],
      [-14,23.54,7,25.26,2.07],[7,25.26,7.61,15.66,2.11],[7,25.26,12.46,32.84,1.89]
    ])avenue(...line);
    for(const a of [[-16,4.5,5.2],[-12,4.5,4.6],[-12.48,-23.19,5.9],[1.7,-5.4,6.9],
      [4.2,-7.5,5],[20.9,2.84,6],[24.1,3,5],[31,9,5.4],[-12,13,5.1],
      [8.15,18.86,4.6],[-30.9,-2.48,5.7],[-2.4,15.27,5.6],[21,-6.78,4.7]])cypress(...a);
    agora(k);
    market(k,2.01,-1.27,.11,0x3f7779);
    market(k,17.58,2.49,.08,0xb95541);
    // A smaller public fountain by the cross street, outside the parade.
    for(const [r,y,h,color] of [[1.94,0,.76,stone],[1.6,.76,.05,0x5b9194],[.4,.81,1.6,light],
      [.94,2.4,.22,stone],[.28,2.6,.57,light]])round(color,12.63,y,1.52,r,h,r,12);
    for(const [x,z] of [[-30,-37],[-13.5,-40.1],[-12,-29.6],[32,-6.8],[31.6,-12.5],
      [26.5,3.26],[9.1,-3.31],[-15.4,2.7],[-28.3,22.1],[-23,19],[1.62,25.76]])
      k.streetTree(x,z,3.84);
    return {roof:[10,-11.6,0],centre:[-.3,7.4],
      posts:[[-6,8],[3,5],[-15,7],[8,7],[1,10],[-8,5],[-17,8],[11,6],[2,7],[-8,11]]};
  }

  function bridges(k){
    const {at,box,p,quad}=k;
    // Two stone spans. Both the arch ring and sloping parapet follow the
    // same deck. No solid undercroft hides the water below the bridge.
    for(const z of crossings)at(bend(z),z,0,()=>{
      const y=x=>.48+.8*(1-(x/7.2)**2);
      const arch=x=>-4.83+5.29*Math.sqrt(Math.max(0,1-(x/5.1)**2));
      for(let j=-12;j<12;j++){
        const a=j*.6,b=a+.6;
        quad(0xc8b796,p(a,y(a),1.85),p(b,y(b),1.85),p(b,y(b),-1.85),p(a,y(a),-1.85));
        for(const s of [-1,1]){
          const f=1.85*s,u=s*a,v=s*b;
          quad(rock,p(u,arch(u),f),p(v,arch(v),f),p(v,y(v),f),p(u,y(u),f));
          box(light,(a+b)/2,y((a+b)/2)-.07,f,.61,.78,.29);
          box(stone,(a+b)/2,y((a+b)/2)+.66,f,.616,.16,.42);
          quad(j%2?light:stone,p(u,arch(u),f+s*.04),p(v,arch(v),f+s*.04),
            p(v,arch(v)+.49,f+s*.04),p(u,arch(u)+.49,f+s*.04));
        }
        quad(ash,p(a,arch(a),-1.85),p(b,arch(b),-1.85),p(b,arch(b),1.85),p(a,arch(a),1.85));
      }
    });
  }
  // The two skiffs swing at their berths outside the bridges. The entire
  // pound, including the balance beams, fits between the inner parapets.
  function lock(k){
    const {at,box,round,p,quad}=k,iron=0x353b3c,oak=0xb37645,brass=0xd6a65c;
    const heel=3.32,rake=1.23;
    // Both pairs of mitres point upstream. Leave the water in the chamber
    // on the continuous sea plane, with only the actual leaves in the mask.
    function leaf(s,z){
      k.line(0,z-rake,s*heel,z,len=>{
        k.shore?.(k.rect(0,seaLevel,0,len,.36));
        box(wood,0,-5.08,0,len,5.64,.34);
        for(let i=0;i<8;i++)
          box(i%3?oak:0x995932,len*((i+.5)/8-.5),-4.93,0,len/8-.03,5.47,.4);
        const end=len/2-.16;
        box(wood,0,.55,0,len,.6,.41);
        for(const j of [-1,1]){
          box(wood,j*end,-5.14,0,.32,6.29,.57);
          box(iron,j*end,.85,0,.36,.19,.6);
          // Tension straps braced from the heads of the heel posts.
          const face=j*.225,x=j*end;
          quad(iron,p(-x,-2.09-2*j,face),p(x,-2.09+2*j,face),
            p(x,-1.86+2*j,face),p(-x,-1.86-2*j,face));
        }
        for(const h of [-4.18,-2.22,-.19]){
          box(wood,0,h,0,len,.29,.51);
          box(iron,0,h+.065,0,len,.15,.55);
          for(const side of [-1,1])for(const x of [-1.27,-.41,.41,1.27]){
            const l=x-.05*side,r=x+.05*side,d=.281*side;
            quad(stone,p(l,h+.09,d),p(r,h+.09,d),p(r,h+.19,d),p(l,h+.19,d));
          }
        }
        // Keep the underside of each projecting lever above the coping.
        box(0x945831,1.33,1.15,0,len+2.66,.43,.46);
        k.cap(wood,k.rect(end+1.36,1.15,0,2.72,.46).reverse());
        box(light,end+2.49,1.14,0,.73,.46,.48);
        for(const x of [-end,.55,end,end+2.09])box(iron,x,1.12,0,.15,.49,.51);
        round(brass,end,1.61,0,.15,.12,.11);
      });
    }
    function windlass(x,z){
      round(iron,x,1,z,.42,.14,.37);
      round(wood,x,1.14,z,.25,.68,.25);
      for(const h of [1.17,1.66])round(iron,x,h,z,.34,.15);
      for(const h of [1.33,1.44,1.55])round(0xc59961,x,h,z,.275,.09);
      round(brass,x,1.81,z,.22,.21,.17);
      at(x,z,.32,()=>{
        for(const a of [0,pi/2])at(0,0,a,()=>box(wood,0,1.83,0,1.61,.11,.11));
      });
    }
    // Work on a common tangent to the surveyed quays so the mitres meet
    // exactly and the chamber walls remain parallel on a curving reach.
    at(bend(.5),.5,Math.atan((bend(6)-bend(-5))/11),()=>{
      for(const s of [-1,1]){
        const x=4.25*s;
        box(rock,x,-5.39,0,1.61,5.95,12.68);
        k.shore?.(k.rect(x,seaLevel,0,1.61,12.68));
        box(0x645c50,s*3.43,-5.1,0,.21,1.38,12.68);
        for(let i=-3;i<=3;i++)box(i%2?stone:light,x,.54,i*.94,1.77,.23,.915);
        for(let i=0;i<4;i++)box(ash,s*3.44,-3.64+i,0,.06,.05,6.78);
        for(const end of [-1,1]){
          const z=end*4.78;
          // A dressed stone quoin on each side of the recessed gate heel.
          for(const j of [-1,1]){
            const u=s*4.09,v=z+j*1.03;
            box(ash,u,-5.33,v,2.08,6.18,1.08);
            k.shore?.(k.rect(u,seaLevel,v,2.08,1.08));
            for(let i=0;i<5;i++)box(i%2?stone:rock,s*3.42,-4.54+1.05*i,v,.89,1.01,1.14);
            box(light,u,.83,v,2.27,.24,1.22);
          }
          windlass(x,z-1.03);
          leaf(s,z);
          round(iron,x,.77,end*2.36,.34,.13);
          round(iron,x,.9,end*2.36,.19,.54,.22);
          round(brass,x,1.44,end*2.36,.31,.13,.28);
        }
      }
      // A descent ladder faces the pale depth staff on the opposite bank.
      for(const z of [-.48,.48]){
        box(iron,-3.12,-4.91,z,.13,6.05,.13);
        box(iron,-3.49,1.01,z,.84,.13,.13);
        box(iron,-3.85,.77,z,.13,.29,.13);
      }
      for(let i=0;i<10;i++)box(iron,-3.12,-4.43+i*.54,0,.12,.11,.93);
      box(light,3.31,-4.89,0,.21,5.38,.53);
      for(let i=0;i<12;i++)box(i%3?iron:0xa8402c,3.19,-4.51+.42*i,-.06,.04,.13,i%3?.18:.39);
    });
  }
  function landings(k){
    const {at,box,p,round}=k;
    for(const s of [-1,1]){
      // A narrow stone flight runs along the inside face of each quay.
      for(let j=0;j<7;j++){
        const z=s*(j*.76-21.6);
        box(0xac9678,bend(z)+s*3.17,-5.4,z,1.88,1.08+j*.78,.81);
      }
    }
    for(const [x,z,dir] of [[-2.1,-17,1],[2.1,18,-1]]){
      at(x,z,.04,()=>k.afloat(seaLevel,[0,0,1],()=>{
        const hull=(y,w,l)=>[[-w,-l*.6],[-w,l*.6],[0,l],[w,l*.6],[w,-l*.6],[0,-l]].map(([a,b])=>p(a,y,b));
        const rim=hull(-3.83,1,3.46);
        k.link(wood,hull(-4.89,.52,2.52),rim);k.cap(dark,rim);
        for(const dz of [-1.5,0,1.46])box(0xc48b57,0,-3.8,dz,1.99,.14,.41);
        box(wood,dir*.84,-4.01,.39,.12,.19,4.5);
      }));
    }
    // Mooring furniture stands off the garrison route.
    for(const [s,z] of [[1,-13.3],[-1,14.8]]){
      const x=bend(z)+5.62*s;
      for(let j=0;j<2;j++){
        const v=z+j*1.08;
        round(wood,x,.36,v,.48,.99,.42);
        for(const h of [.52,1.16])round(dark,x,h,v,.48,.09,.48);
        round(0xb99160,x,1.36,v,.37,.05);
      }
    }
  }

  // A pale limestone church on the market square. The flat roof behind
  // the belfry carries the same flag deck at every stage of construction.
  function basilica(k){
    const {at,box,round,panel,p,tri}=k;
    at(-7.65,-12.6,0,()=>{
      for(let j=0;j<3;j++)box(stone,0,-.36+j*.39,0,13.1-j*.56,.75,11.5-j*.59);
      box(0xe2cfac,0,1,0,11.8,6.86,10.16);
      box(light,0,7.82,0,12.3,.43,10.68);
      box(0xb86645,0,8.22,-.23,11.86,.23,9.97);
      box(light,0,1,5.1,7.09,8.02,.6);
      tri(light,p(-3.55,9,5.4),p(3.55,9,5.4),p(0,10.88,5.4));
      for(const side of [-1,1]){
        box(stone,side*3.38,.98,5.4,.41,8.23,.59);
        for(let j=-2;j<=2;j++)at(side*5.9,j*1.88,side*pi/2,()=>{
          box(stone,.84,1,0,.22,6.8,.48);
          panel(dark,0,3.98,.035,.82,2.1);
          panel(light,0,3.84,.05,1.06,.18);
        });
      }
      for(const x of [-2,0,2]){
        panel(wood,x,1,5.44,1.54,2.71);
        for(const side of [-1,1])round(stone,x+side*.89,1,5.59,.158,2.72);
        for(let j=0;j<10;j++){
          const rim=(i,r)=>p(x+r*Math.cos(i*pi/10),3.71+r*Math.sin(i*pi/10),5.61);
          tri(wood,p(x,3.71,5.61),rim(j,.77),rim(j+1,.77));
          k.quad(stone,rim(j,.77),rim(j,1.03),rim(j+1,1.03),rim(j+1,.77));
        }
      }
      for(let j=0;j<16;j++){
        const rose=(i,r)=>p(r*Math.cos(i*pi/8),6.84+r*Math.sin(i*pi/8),5.48);
        tri(j%2?bronze:dark,p(0,6.84,5.48),rose(j,1.13),rose(j+1,1.13));
        k.quad(stone,rose(j,1.13),rose(j,1.46),rose(j+1,1.46),rose(j+1,1.13));
      }
      at(4.86,3.64,0,()=>{
        box(0xd3bc94,0,.83,0,3.42,12.12,3.42);
        for(const h of [7.88,9.82,12.85])box(light,0,h,0,3.85,.37,3.85);
        for(let j=0;j<4;j++)at(0,0,j*pi/2,()=>{
          for(const x of [-.59,.59])panel(dark,x,10.41,1.72,.77,2.09);
          panel(light,0,10.36,1.74,.28,2.19);
          tri(0xb35434,p(-1.95,13.2,1.95),p(1.95,13.2,1.95),p(0,15.97,0));
        });
        round(bronze,0,15.84,0,.17,1.26,.13);
        box(bronze,0,16.52,0,1.1,.19,.19);
      });
    });
  }
  function bariTown(k,site,home,cypress){
    const {at,box,round,avenue}=k,wall=seafront(k);
    for(const path of site.banks)wall(path,1,true,true);
    at(adriatic,0,0,()=>{
      bridges(k);lock(k);landings(k);
      for(const z of crossings){
        avenue(bend(z)-7,z,-15,z,3.36);
        avenue(bend(z)+7,z,16.82,z,3.36);
      }
      for(const side of [-1,1]){
        avenue(side*8.26,-19.33,side*8.26,19.82,1.72);
        for(const z of [-24,-15,15,21]){
          const x=bend(z)+side*4.8;
          round(dark,x,.48,z,.22,.65,.29);
          round(stone,x,1.12,z,.32,.14);
        }
      }
    });
    // Leave an unobstructed west approach for the adjoining riding school.
    box(0xc3b092,-5.26,-.33,1.52,21.66,.72,14.97);
    avenue(-32,0,-6.83,0,4.2);
    avenue(-16.18,-18,-16.18,20.29,2.77);
    avenue(-10,10.02,-8.86,24.23,2.85);
    avenue(-.92,-20,-.92,18.24,2.11);
    basilica(k);
    [[-22.62,-8,.12,7.51,6.59,2],[-22.87,8.63,-.11,7.84,6.79,2],
     [-21.78,-16.74,.08,6.22,5.68,2,2],[-21.44,16.55,-.065,6.04,5.28,2,3],
     [-12.94,14.74,.06,4.11,6.15,2,1,true],[-5.22,15.61,-.11,5.39,6.44,2,2],
     [2.54,-15.7,.07,3.99,7.23,2,1,true],[2.44,15.49,-.08,4.02,5.88,2,1],
     [27.34,-14.98,-1.53,6.5,6.55,2],[27.61,15.9,-1.67,6.53,6.35,2],
     [27.49,-3.45,-1.52,6.26,6.61,2,1,true],[27.64,4.47,-1.64,6.35,5.82,2,2],
     [-4.73,-23.39,.09,6.34,5.94,2,3],[-13.45,-23.5,-.19,7.48,5.2,2,4],
     [3.73,-24.46,-.21,6.55,6.02,2,5,true],[-21.89,-24.11,.28,6.4,4.44,1,6],
     [33.97,3.48,-1.47,6.38,4.06,2,7]].forEach(row=>home(...row));
    for(const row of [[-17.89,-4.54,5.44],[-19.35,4.38,4.8],[-8.22,14.33,5.16],
      [-1.43,-5.9,4.56],[5.76,5.42,4.83],[23.55,-18.58,5.28],[24.22,6.63,4.56]])cypress(...row);
    market(k,-13.16,-2.92,pi/2,0x9c4635);
    market(k,-13.16,4.18,pi/2,0x386758);
    return {roof:[-8.12,-12.51,0],centre:[-3.5,1.45],
      posts:[[-5,2],[-3,-2],[-1,-1],[-8,-2],[-6,5],[0,4],[-9,2],[1,6],[-4,0],[-3,6]]};
  }

  function waterway(k,site,home,cypress){
    const {box,round,at,p,quad,avenue}=k;
    const kerb=.69;
    for(const sign of [-1,1]){
      const path=[];
      const back=(u,v)=>{
        const coast=Math.min(1,Math.max(0,(Math.abs(v)-17.8)/4.6));
        return sign*((sign>0?9.58:10.38)*(1-coast)+(Math.abs(u)+3.4)*coast);
      };
      // Stop each bank at its own mouth. The two tips can differ in length.
      for(let z=-29;z<=29;z++){
        const x=bend(z)+sign*width;
        if(site.sea(x+sign*1.58,z)){
          if(path.length>2)break;
          path.length=0;continue;
        }
        const lip=x+.4*sign;
        path.push([lip,z]);
        if(path.length===1)continue;
        // Run the block paving continuously from the inner coping to the
        // shop fronts. At a mouth the quay tapers to its own shoreline.
        const [a,b]=path[path.length-2],near=back(a,b),far=back(lip,z);
        quad(z%3?0xb5a48b:0xb2a288,p(a,.35,b),p(lip,.35,z),p(far,.35,z),p(near,.35,b));
        const face=(u,l,col)=>quad(col,p(u,-5.64,b),p(l,-5.64,z),p(l,.35,z),p(u,.35,b));
        face(a,lip,rock);face(near,far,ash);
        if(path.length===2)box(ash,(a+near)/2,-5.65,b,Math.abs(a-near),6,.12);
        if(z%2===0)k.line(a,b,near,b,len=>box(0x948878,0,.35,0,len,.015,.051));
        if(z%4===0&&Math.abs(z)>6&&crossings.every(q=>Math.abs(q-z)>2)){
          round(dark,lip,.53,z,.19,.58,.24);
          round(wood,lip,1.06,z,.29,.13);
        }
      }
      if(path.length){
        const [u,v]=path.at(-1);
        const n=Math.abs(u-back(u,v));
        box(ash,u+sign*n/2,-5.65,v,n,6,.12);
      }
      if(path.length>1)k.shore?.([...path.map(([x,z])=>p(x-sign*kerb/2,seaLevel,z)),
        ...path.map(([x,z])=>p(back(x,z),seaLevel,z)).reverse()]);
      coping(k,path,.48,kerb);
    }
    bridges(k);lock(k);
    // Keep the garrison and the high gate together on the west bank.
    box(0xc3ad8a,-14,.12,0,13.15,.29,17.4);
    for(const side of [-1,1]){
      // Paving and lanes from both bridgeheads meet the existing blocks.
      for(const z of [-15.2,15.46])box(0xb5a48a,side*15.9,.01,z,12.42,.26,7.39);
      box(0xb7a88d,side*19.96,.02,.2,4.45,.29,22.73);
      if(side>0)box(0xbca88a,14,.08,.51,10.28,.21,15.82);
      for(const z of crossings)avenue(bend(z)+side*7,z,side*(side<0?21.6:24),z,3.25);
      avenue(side*8.1,-18.8,side*8.1,18.8,1.81);
      avenue(side*19,-19.12,side*19,19.12,2.26);
      for(const z of [-15.3,16.1]){
        home(side*13.22,z,-side*pi*.5,6.23,6.14,2,1,true);
        home(side*22.6,z,-side*pi*.57,6,5.69,1,2);
      }
    }
    [[-24.4,.1,pi*.5,8.94,6.77,3,1,true],[-27,-8,.68,6,4.7,1,3],
     [-26,8,.45,5,4.35,1,3,true],[13.76,4.25,-pi/2,6.11,6.09,2],
     [22.77,-3.83,-pi/2,5.47,5,2,1,true],[23.44,4.46,-pi/2,6.34,5.2,2,2],
     [-10,22.4,-.47,5.72,4.67,1,2],[10,-22.66,-.49,5.69,4.23,1,2],
     [-17.53,22.25,-.38,5.01,4.74,2,4,true],[16.25,-22.72,-.44,6.58,5.65,2,3],
     [29.67,0,.64,5,5.28,1,5],[29.27,8.8,.88,5,4.5,2,6,true],[-31.5,.23,.64,5.2,4.31,1,7]].forEach(row=>home(...row));
    // A domed bath and the drum of a stone bell tower on the east quay.
    at(13,-3.87,0,()=>{
      box(0xe5c595,0,.04,0,7.68,5.17,6.38);
      box(light,0,5.17,0,7.93,.53,6.69);
      round(stone,0,5.69,0,3.03,1.86,3.03,12);
      for(let j=0;j<12;j++)at(0,0,j*pi/6,()=>k.panel(dark,0,6.02,2.956,.74,1.15));
      for(let j=0;j<5;j++)round(bronze,0,7.55+j*.57,0,3.26*Math.sqrt(1-(j/5)**2),
        .59,3.26*Math.sqrt(1-((j+1)/5)**2),16);
      round(0xd1aa52,0,10.36,0,.19,1.26,.04);
      for(let j=-1;j<=1;j++)box(wood,-3.84,.58,j*1.95,.1,2.85,1.08);
      round(light,4.12,.14,-1.5,1.32,8.93,1.12);
      round(stone,4.12,8.96,-1.5,1.43,.67);
      round(light,4.12,9.58,-1.5,1.01,2.11);
      round(bronze,4.12,11.61,-1.5,1.29,3.79,.08);
    });
    for(const a of [[-9,-6.4,6],[-12,-6.4,4.7],[-18,7,5.72],[18,6.3,5.2],
      [7.85,-15,6.2],[-7.92,15,4.3],[27.67,4.81,5.4],[8.41,6.24,5.5]])cypress(...a);
    for(const s of [-1,1]){
      avenue(s*8,-s*19.11,s*19,-s*19.1,1.51);
      avenue(s*8,-s*16,s*8,-s*19.45,1.49);
    }
    landings(k);
    market(k,-18.2,3.6,pi/2,0x984937);
    market(k,-18.2,-1.2,pi/2,0x377477);
    for(const [x,z] of [[-7.02,-12.9],[-19.7,-19.4],[20.4,10.8],[19.14,19.22],[25.1,1.2],
      [-14.4,20.5],[-24.88,11.1],[8.55,-23.16]])k.streetTree(x,z,4.09);
    return {roof:[-24.2,.6,pi/2],centre:[-13.52,.2],
      posts:[[-15,1],[-13,-3],[-11,-2],[-17,-3],[-16,4],[-10,3],[-15,-9],[-11,10],[-19,0],[-12,5]]};
  }
  // Store a local mask and surveyed knots when sending an occupied town to
  // the separate, rewindable flag viewer. No map textures or unit state.
  function snapshot(site){
    if(!site)return;
    const rows=[];
    for(let z=-48;z<=48;z++){
      let row='';
      for(let x=-48;x<=48;x++){
        let count=0;
        for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)count+=site.sea(x+a,z+b);
        row+=count>=5?'1':'0';
      }
      rows.push(row);
    }
    return {kind:site.kind,rows,banks:site.banks};
  }
  function display(city){
    const m=city.waterTown;
    if(!m)return null;
    return {angle:city.angle,exits:[],waterTown:{kind:m.kind,banks:m.banks,display:true,scale:m.kind==='athens'||m.kind==='bari'?.786:.94,
      sea:(x,z)=>m.rows[Math.round(z)+48]?.[Math.round(x)+48]==='1'}};
  }
  return {survey,build,snapshot,display};
})();
