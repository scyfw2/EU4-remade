(function (root) {
  'use strict';

  // Waterline at y=0. One vertex-coloured mesh per hull, bow along +X.
  const pennants = {gbr:0xc32e35, fra:0x3567a6, spa:0xf4ac22, aus:0xb72825, pru:0x343742};
  // Each yard plan gives the mast's position, height, half-span and sail count.
  const plans = {
    privateer:{length:34,beam:4.7,deck:4.25,portCount:7,gunDecks:[.63],
      spars:[[-6.7,29.8,8.2,2],[6.5,25.8,7.27,2]],linen:[0xa36a3d,0xe5bf84,0xffe6b4]},
    frigate:{length:41,beam:5.73,deck:5.84,portCount:12,gunDecks:[.65],
      spars:[[-13.2,27.2,6.4,2],[-1.75,37.7,9.78,3],[11.25,32.6,8.07,2]],linen:[0xad8964,0xf4ebd4,0xfffdf0]},
    battleship:{length:45,beam:6.98,deck:8.08,portCount:14,gunDecks:[.273,.5,.735],
      spars:[[-14.42,30.8,7.59,3],[-1.7,40.4,10.58,4],[12.7,36.4,9.1,3]],linen:[0xac8554,0xf7e5be,0xfff7e9]},
    ironclad:{length:46.5,beam:6.86,deck:2.43,spars:[]},
    transport:{length:33.3,beam:5.4,deck:4.63,spars:[[-8.8,22.63,5.95,0],[4.34,29.35,8.65,2]],linen:[0x996038,0xf5d594,0xffefc4]}
  };
  const tau = Math.PI*2;
  const point = (p, v, s=1) => [p[0]+v[0]*s, p[1]+v[1]*s, p[2]+v[2]*s];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  function normal(v) { const m=Math.hypot(...v); return v.map(x=>x/m); }

  function build(T, profile, owner, transport=false, moored=false) {
    const parts=String(profile||'').toLowerCase().split('.');
    const country=(owner||parts[2]||'gbr').split('.').pop();
    const trim=pennants[country] || 0x90433a;
    const fit=transport?'transport':Object.keys(plans).find(name=>name!=='transport'&&parts.includes(name))||'frigate';
    const {beam,deck,portCount,gunDecks,spars,linen}=plans[fit];
    const heavy=fit==='battleship',steam=fit==='ironclad',cutter=fit==='privateer';
    // Only embarked troops have formation grades in the stock profiles.
    const companies=transport?1+Math.min(2,Math.max(0,parseInt(parts[parts.length-1],10)||0)):1;
    const length=plans[fit].length+(companies-1)*2;
    const bow=length*.5, tail=-bow;
    const brass=0xe2b15d, black=0x151b21, wood=0x6a3923, oak=0x995936, rope=0x30251e;
    const positions=[],colors=[],guns=[],palette=new Map();
    function tri(a,b,c,tint) {
      positions.push(...a,...b,...c);
      if(!palette.has(tint))palette.set(tint,new T.Color(tint).toArray());
      const color=palette.get(tint);
      colors.push(...color,...color,...color);
    }
    function quad(a,b,c,d,tint,both=false) {
      tri(a,b,c,tint);tri(a,c,d,tint);
      if(both){tri(c,b,a,tint);tri(d,c,a,tint);}
    }
    function box(x,y,z,w,h,d,tint,yaw=0) {
      const cs=Math.cos(yaw),sn=Math.sin(yaw);
      const corners = sy => [[-1,-1],[-1,1],[1,1],[1,-1]].map(([sx,sz]) =>
        [x+(cs*w*sx-sn*d*sz)/2,y+sy*h/2,z+(sn*w*sx+cs*d*sz)/2]);
      const top=corners(1),bottom=corners(-1);
      quad(...top,tint);quad(...bottom.slice().reverse(),tint);
      for(let i=0;i<4;i++){const j=(i+1)%4;quad(bottom[i],bottom[j],top[j],top[i],tint);}
    }
    function rod(a,b,r,tint,r2=r,sides=4) {
      const axis=normal(point(b,a,-1)),v=normal(cross(axis,Math.abs(axis[1])<.85?[0,1,0]:[0,0,1])),w=cross(axis,v);
      const radial=i=>point(v.map(x=>x*Math.cos(i*tau/sides)),w,Math.sin(i*tau/sides));
      let prev=radial(0);
      for(let i=1;i<=sides;i++){
        const next=radial(i);
        quad(point(a,prev,r),point(a,next,r),point(b,next,r2),point(b,prev,r2),tint);
        if(sides>=6)tri(b,point(b,prev,r2),point(b,next,r2),tint);
        prev=next;
      }
    }
    // Hull-local bore centres and directions also drive flash and recoil.
    // Track only the moving barrel, never its port, lid or carriage.
    function mountGun(base,muzzle,breech,lip,row){
      const axis=normal(point(muzzle,base,-1)),at=d=>point(muzzle,axis,-d);
      const start=positions.length,sides=steam?8:6;
      rod(base,at(lip*.48),breech,steam?0x3a3c41:0x333644,lip*.83,sides);
      rod(at(lip*.63),at(.016),lip,steam?0x8a7748:0x50515a,lip*.97,sides);
      rod(at(.022),muzzle,lip*.66,0x090d10,lip*.65,sides);
      const [x,y,z]=muzzle,[dx,dy,dz]=axis;
      guns.push({x,y,z,dx,dy,dz,row,start,end:positions.length});
    }
    const stay=(a,b,r=.064)=>rod(a,b,r,rope,r,3);

    const line=(a,b,tint,r=.065)=>rod(a,b,r,tint,r,3);
    const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
    const rail=steam?0x242b38:0x68361f;
    // Interpolate hull stations along the waterline and sweep individual
    // strakes up to the gunwale. Sheer increases sharply at the stern.
    const stations=steam?[.036,.653,.936,.995,1,1,1,.975,.841,.48,.018]:
      transport?[.349,.798,.96,.998,1,.997,.968,.908,.725,.398,.011]:
      cutter?[.35,.717,.865,.993,.998,1,.927,.81,.624,.31,.012]:
      [.452,.745,.903,.958,.994,1,.988,.944,.83,.548,.013];
    function half(x){
      const t=Math.max(0,Math.min(10,(x/bow+1)*5)),i=Math.floor(t),u=t-i;
      const a=stations[Math.max(0,i-1)],b=stations[i],c=stations[Math.min(10,i+1)],d=stations[Math.min(10,i+2)];
      return beam*(b+u*(c-a+u*(2*a-5*b+4*c-d+u*(-a+3*b-3*c+d)))*.5);
    }
    const sheer=x=>(steam?.39:x<0?2.23:1.86)*Math.pow(Math.abs(x/bow),3.38);
    // The run under the stern and the rake at the bow almost disappear at
    // the waterline. They flare out again towards the raised quarterdeck.
    const edge=(x,y,s,k)=>[x+(x>0?1.82:-1.69)*Math.pow(x/bow,6)*y,y*deck+Math.max(0,y)*sheer(x),s*half(x)*k];
    const bands=steam?[
      [-.75,.75,0],[.08,.944,0x70342a],[.18,.989,0xac6840],[.34,1,0x171e29],
      [.65,.995,0x333947],[.77,.986,0x171a20],[.84,1,0x879399],[1,.951,0x202a32]
    ]:heavy?[
      [-.34,.716,0],[.07,.899,0x873721],[.148,.971,black],[.18,.989,0x895028],
      [.35,1,0xe0b15b],[.412,1,black],[.438,.99,0x995b24],[.567,.97,0xe5b96a],
      [.646,.954,black],[.67,.948,0x845328],[.813,.919,0xe9c47e],
      [.9,.883,black],[.928,.885,brass],[.976,.87,0x692414],[1,.865,brass]
    ]:transport?[
      [-.53,.723,0],[.105,.912,0x8f4027],[.223,.961,0x341f17],[.364,.985,0x773915],[.424,1,0xa15b26],
      [.489,1,0x38251d],[.556,.99,brass],[.763,.971,0x28534e],[.813,.96,0x132c32],
      [.895,.946,0xd19643],[.956,.945,wood],[1,.939,0xfdcc6a]
    ]:[
      [-.48,.688,0],[.079,.912,0x90361c],[.131,.953,0xb46a32],[.188,.973,0x191517],
      [.272,.985,0x2e2220],[.341,1,0x17191f],[.394,1,0x603a29],[.471,.996,0x141820],
      [.506,.99,0xb38035],[.777,.951,cutter?0xd89d51:0xf4cb86],[.805,.943,0x91602a],
      [.905,.926,0x12202f],[.944,.927,brass],[.98,.918,0x782a14],[1,.904,0x120e0c]
    ];
    const plank=steam?[0x725746,0x877365,0x90796b,0x866b57,0x89725d]:
      [0x70422a,0x9d6a40,0xbe8852,0xb37b47,0xab7742,0x966439,0xb68153,0xd39d65];
    const planks=[...plank,...plank.slice().reverse()];
    const top=bands[bands.length-1][1];
    const slices=32;
    const wale=(x,s,h,k)=>edge(x,h,s,k);
    for(let i=1;i<=slices;i++){
      const x0=-bow*Math.cos(Math.PI*(i-1)/slices),x1=-bow*Math.cos(Math.PI*i/slices);
      for(const s of [-1,1])for(let j=1;j<bands.length;j++){
        const [h,w,color]=bands[j],[prev,pw]=bands[j-1];
        const a=edge(x0,prev,s,pw),b=edge(x1,prev,s,pw),c=edge(x1,h,s,w),d=edge(x0,h,s,w);
        if(s===1)quad(a,b,c,d,color);else quad(d,c,b,a,color);
      }
      for(let p=0;p<planks.length;p++){
        const u=-top+2*top*p/planks.length,v=u+2*top/planks.length;
        quad(edge(x0,1,u,1),edge(x0,1,v,1),edge(x1,1,v,1),edge(x1,1,u,1),planks[p]);
      }
      if(!steam)for(const s of [-1,1]){
        const a=edge(x0,1,s,top),b=edge(x1,1,s,top);
        const c=point(b,[0,.7,0]),d=point(a,[0,.7,0]);
        quad(a,b,c,d,transport?0x194a48:0x722817,true);
        line(a,b,black,.137);
        line(d,c,0xe7b75d,.13);
        line(wale(x0,s,.43,1),wale(x1,s,.43,1),heavy?black:0x231812,.098);
        if(i%2===0)line(b,c,brass,.104);
        // Continuous inboard waterways, with deck stanchions at the waist.
        if(x0>tail*.66&&x1<bow*.66){
          const toe=point(c,[0,.38,0]);
          line(toe,point(d,[0,.38,0]),rope,.046);
          line(c,toe,rail,.069);
        }
      }
    }
    for(const x of [tail,bow])for(let j=1;j<bands.length;j++){
      const [h,w,color]=bands[j],[prev,pw]=bands[j-1],s=x===tail?1:-1;
      quad(edge(x,prev,-s,pw),edge(x,prev,s,pw),edge(x,h,s,w),edge(x,h,-s,w),x===tail&&!steam?j%2?0x342c26:0x292826:color);
    }
    // A merchant hull has a sea-green bulwark with bronze-rimmed
    // scuttles instead of the black-and-ochre military gun stripe.
    if(transport)for(const s of [-1,1])for(let i=0;i<8;i++){
      const x=length*(i-3.57)*.097;
      const p=edge(x,.644,s,.98),d=[0,0,s];
      rod(p,point(p,d,.15),.467,brass,.46,9);
      rod(point(p,d,.15),point(p,d,.18),.333,0x131d22,.31,9);
      if(i===1||i===6){
        const h=edge(x,.985,s,1);
        line(point(h,[0,0,s*.24]),point(p,[0,-1.2,s*.24]),0x52321d,.157);
      }
    }
    // Framed recessed gun ports and the raised lids. Offset the rows as the
    // hull narrows in the upper works. The black muzzles clear the port lip.
    if(gunDecks)for(let row=0;row<gunDecks.length;row++){
      const y=gunDecks[row],w=heavy?1.188-row*.041:cutter?1.1:1.36;
      for(let i=0;i<portCount;i++)for(const s of [-1,1]){
        const x=length*((i+.5+(row%2)*.38)*.826/portCount-.426);
        const skin=heavy?[1.005,.992,.952][row]:.985;
        const p=(dx,dy,k)=>point(edge(x+dx,y,s,skin),[0,dy,s*k]);
        const hh=heavy?.49:cutter?.45:.594;
        const a=p(-w/2,-hh,.109),b=p(w/2,-hh,.109),c=p(w/2,hh,.109),d=p(-w/2,hh,.109);
        quad(a,b,c,d,0x090d10,true);
        quad(d,c,p(w/2,hh+.295,.79),p(-w/2,hh+.295,.79),0x853514,true);
        line(a,b,0x6d3119,.066);
        for(const u of [-1,1])line(p(u*w/2,-hh,.12),p(u*w/2,hh,.12),0x572216,.056);
        mountGun(p(0,-.063,.08),p(0,.02,.99),.287,.27,row);
      }
    }
    if(!steam){
      // A curved transom with glazed quarter galleries. Windows are recessed
      // between narrow brass mouldings instead of pasted on a square cabin.
      const y0=deck+sheer(tail)+.32,n=heavy?3:cutter?1:2;
      const transom=(u,y)=>[tail-1.74+.92*u*u-.16*y,y0+y,u*beam*(.655-.012*y)];
      const rudder=point(edge(tail,.66,0,0),[-.14,0,0]);
      rod([tail-.61,-.63,0],rudder,.375,0x3f3026,.28,5);
      for(const side of [-1,1]){
        const p=edge(tail,.487,side,.63);
        box(p[0]-.094,p[1],p[2],.36,.71,.86,0x151617);
        rod(p,point(p,[-.64,.06,0]),.21,0x443e34,.15,6);
        line(point(p,[-.19,.37,.48]),point(p,[-.19,.37,-.48]),brass,.061);
      }
      for(let layer=0;layer<n;layer++){
        const y=-1.28*layer+.51;
        for(let j=0;j<9;j++){
          const u=j/4.5-1,v=(j+1)/4.5-1;
          quad(transom(u,y),transom(v,y),transom(v,y+1.28),transom(u,y+1.28),0x262324,true);
          const a=transom(u+.027,y+.2),b=transom(v-.027,y+.2);
          a[0]-=.067;b[0]-=.067;
          quad(a,b,point(b,[-.106,.78,0]),point(a,[-.106,.78,0]),j%2?0xffcc77:0x62869d,true);
          line(transom(u,y+.04),transom(v,y+.04),brass,.086);
          line(transom(u,y+1.16),transom(v,y+1.16),brass,.064);
        }
        for(const s of [-1,1]){
          const a=transom(s,y),b=[tail+2.0,y0+y-.938,s*beam*.712];
          quad(a,b,point(b,[0,1.28,0]),transom(s,y+1.28),0x182637,true);
          line(a,b,brass,.09);line(transom(s,y+1.15),point(b,[0,1.15,0]),brass,.09);
          for(let j=0;j<3;j++){
            const first=point(lerp(a,b,j/3+.04),[0,.2,.08*s]),last=point(lerp(a,b,(j+1)/3-.04),[0,.2,.08*s]);
            quad(first,last,point(last,[0,.78,0]),point(first,[0,.78,0]),j%2?0xffdb84:0x7195a3,true);
          }
        }
      }
      for(let i=0;i<10;i++){
        const u=i/5-1,v=u+.2;
        const aft=[tail+2.0,y0+.87,0];
        quad(transom(u,1.79),transom(v,1.79),point(aft,[0,0,v*beam*.64]),point(aft,[0,0,u*beam*.64]),i%2?oak:0x907055,true);
        line(transom(u,1.82),transom(v,1.82),brass,.123);
        quad(point(aft,[0,0,u*beam*.64]),point(aft,[0,0,v*beam*.64]),
          [aft[0],deck,u*beam*.52+.2*beam*.52],[aft[0],deck,u*beam*.52],wood,true);
      }
      line(edge(tail,.72,-1,.93),edge(tail,.72,1,.93),brass,.079);
      rod([bow-3,deck+.38,0],[bow-3,deck+1.69,0],.6,wood,.74,7);
      if(!transport){
        rod([bow-.09,deck-.89,0],[bow+3.1,deck+2.75,0],.52,wood,.28,6);
        rod([bow+3.02,deck+2.41,0],[bow+3.64,deck+3.41,0],.238,brass,.41,6);
        rod([bow-4,deck+.45,0],[bow+7.4,deck+5.32,0],.38,wood,.115,7);
        for(const s of [-1,1]){
          const beak=[bow+3.37,deck+3.1,.14*s];
          const start=edge(bow*.75,.87,s,.96);
          const bend=[bow+.51,deck+1.08,s*1.55];
          for(let j=0;j<3;j++){
            const delta=[0,-j*.42,0];
            line(point(start,delta),point(bend,delta),j===1?black:brass,.14);
            line(point(bend,delta),beak,j===1?black:brass,.105);
          }
          stay([bow+6.9,deck+5.12,0],bend);
          stay([bow+6.9,deck+5.12,0],edge(bow,.41,s,.98));
          const anchor=edge(.713*bow,.966,s,1.13),foot=point(anchor,[-1.35,-2.5,s*.41]);
          line(anchor,foot,black,.162);
          line(point(anchor,[-.59,.3,0]),point(anchor,[.59,-.3,0]),black,.15);
          for(const dir of [-1,1])line(foot,point(foot,[1.01*dir,.51,s*.12]),black,.15);
        }
      }
    }
    // Square sails are lofted on the yards. Smooth normals preserve the
    // curved belly; alternating cloth panels and the reef bands are baked
    // into vertex colour instead of requiring transparent sprite layers.
    const overrides=[];
    function canvas(at,n,m,linen,brail=false){
      const pts=[],light=[],norms=[];
      const fabric=linen.map(c=>new T.Color(c).toArray());
      for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
        const u=i/n,v=j/m;
        const p=at(u,v);
        pts.push(p);
        const du=point(at(u+.001,v),at(u-.001,v),-1),dv=point(at(u,v+.001),at(u,v-.001),-1);
        norms.push(normal(cross(du,dv)));
        const depth=Math.sqrt(Math.max(0,Math.sin(Math.PI*u)));
        const fade=.224+.55*depth+.366*Math.sin(2.37*v)-.202*(1-v)**5;
        const col=fade<.85?lerp(fabric[0],fabric[1],Math.max(0,fade/.85)):lerp(fabric[1],fabric[2],(fade-.85)*3.385);
        const seam=(i%2?1:.827)*(j===1&&brail?.826:1);
        const backlight=1.28+.43*depth+.29*Math.cos(u+2*v);
        light.push(col.map(k=>k*seam*backlight));
      }
      const begin=positions.length,normals=[];
      for(let j=0;j<m;j++)for(let i=0;i<n;i++){
        const a=j*(n+1)+i,b=a+1,d=a+n+1,c=d+1;
        for(const sign of [1,-1])for(const k of (sign===1?[a,b,c,a,c,d]:[a,c,b,a,d,c])){
          positions.push(...pts[k]);colors.push(...light[k]);
          // Sunlight comes through pale cloth, unlike the opaque hull.
          const q=norms[k];normals.push(...normal([sign*q[0],sign*q[1]*.76+.29,sign*q[2]]));
        }
      }
      overrides.push([begin,normals]);
    }
    // Bundle the canvas over the yards in port so the quay and its cargo
    // remain visible through the standing rigging even at low angles.
    function furled(a,b,size){
      const pieces=7;
      for(let i=0;i<pieces;i++){
        const lo=lerp(a,b,i/pieces),hi=lerp(a,b,(i+1)/pieces);
        const mid=lerp(lo,hi,.49);mid[1]-=.16;
        const r=size*(.74+.28*Math.sin((i+.5)/pieces*Math.PI));
        rod(lo,mid,r*.81,linen[1],r*1.1,6);
        rod(mid,hi,r*1.1,linen[1],r*.81,6);
        if(i)rod(lo,lerp(lo,hi,.088),r*.93,rope,r*.97,6);
      }
    }
    function topsail(x,lo,hi,radius,yaw,level){
      const yard=[-Math.sin(yaw),0,Math.cos(yaw)], wind=[yard[2],0,-yard[0]];
      const at=(u,v)=>{
        const s=u*2-1,t=1-s*s;
        const pressure=Math.sin(v*2.42)*(.39+.61*t);
        const scallop=(Math.sin(u*13*Math.PI+.62*v)*.068+Math.cos(u*27*Math.PI+.4*v)*.027)*pressure;
        const furl=.52*Math.cos(u*4.5*Math.PI+v)*v**5;
        const curl=.126+radius*(.39*pressure+.046*v*s)+scallop;
        const foot=t*(hi-lo)*(.145*v**3-.068*Math.sin(v*Math.PI));
        const p=point([x,hi+(lo-hi)*v+foot+.14*s*v+furl,0],yard,radius*s*(.803+.197*v-.026*Math.sin(v*Math.PI)));
        return point(p,wind,curl);
      };
      const ends=[-1,1].map(s=>point([x,hi+.05,0],yard,s*(radius*.872+.42)));
      for(const corner of ends){
        rod([x,hi+.05,0],corner,.213,0x4d331e,.113,5);
        stay([x,hi+1.28,0],corner,.033);
      }
      if(moored){
        const foot=ends.map(c=>point(lerp([x,hi,0],c,.89),[0,.38,0]));
        furled(foot[0],foot[1],.58-level*.065);
        if(!level)for(const [i,tip] of ends.entries())stay(tip,[x-1.65,deck+.32,(i?1:-1)*half(x)*.74],.056);
        return;
      }
      canvas(at,level<2?16:12,7,linen,true);
      for(const u of [0,1]){
        for(let j=0;j<7;j++)line(at(u,j/7),at(u,(j+1)/7),0x947045,.052);
        const sheet=level===0?[x-1.57,deck+.52,(u?1:-1)*half(x-1.57)*.85]:[x-1.2,lo-1.74,0];
        stay(at(u,1),sheet,.067);
      }
      for(let i=0;i<8;i++){
        line(at(i/8,.27),at((i+1)/8,.27),0x886948,.038);
        line(at(i/8,1),at((i+1)/8,1),0x634123,.046);
        if(i>0&&level<2){
          const f=i/8;
          const reef=point(at(f,.263),wind,.14);
          line(reef,point(at(f-.009,.386),wind,.15),0x664b2e,.042);
        }
      }
    }
    function triangleSail(a,b,c){
      if(moored)return;
      const at=(u,v)=>{
        const p=lerp(a,lerp(b,c,u),.007+.993*v);
        const billow=4*u*(1-u)*Math.sin(v*2.59);
        return point(p,[1.24,-.32,2.04],billow);
      };
      canvas(at,10,8,linen);
      for(const corner of [b,c])line(a,corner,0x766248,.041);
    }
    const flags=[];
    function ensign(x,h,size) {
      const start=positions.length;
      const flag=(t,v)=>[x-6.43*t*size,h-size*(v*3.71+.48*t+.44*Math.sin(t*tau-v*.56)),size*t*(1.08*Math.sin(t*tau-v*.56)+1.39)];
      const cols=country==='fra'?12:16,rows=12;
      const ivory=0xfff9dc,red=0xe22024,blue=0x103874;
      for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
        const u=i/cols,v=j/rows;
        let c=trim;
        if(country==='fra')c=[blue,ivory,red][i>>2];
        if(country==='gbr'){
          c=j===5||j===6||i===7||i===8?red:ivory;
          if(j<5&&i<7)c=j===2||i===3?red:
            Math.abs(i-3)===Math.abs(j-2)||Math.abs(i-3)===1.5*Math.abs(j-2)?ivory:blue;
        }
        if(country==='aus'&&j>=4&&j<8)c=ivory;
        if(country==='spa'&&(j<3||j>=9))c=0xc01828;
        if(country==='pru'&&j>=4&&j<8)c=ivory;
        if(country==='rus')c=Math.abs(i-7.5)*.71-Math.abs(j-5.5)>.76||Math.abs(i-7.5)*.71-Math.abs(j-5.5)<-.76?ivory:blue;
        if(country==='usa')c=i<7&&j<6?blue:j%2?ivory:red;
        quad(flag(u,v),flag(u+1/cols,v),flag(u+1/cols,v+1/rows),flag(u,v+1/rows),c,true);
      }
      flags.push({x,len:6.43*size,start,end:positions.length});
    }
    function pennant(x,y,len,tint){
      const start=positions.length;
      const tip=(t,v)=>[x-len*t,y-.79*Math.sin(2.9*t)-1.69*v*(1-t),.45*Math.sin(tau*t)];
      for(let i=0;i<7;i++)quad(tip(i/8,0),tip((i+1)/8,0),tip((i+1)/8,1),tip(i/8,1),tint,true);
      tri(tip(.875,0),tip(1,0),tip(.875,1),tint);
      tri(tip(.875,0),tip(.875,1),tip(1,0),tint);
      flags.push({x,len,start,end:positions.length});
    }
    for(let idx=0;idx<spars.length;idx++){
      const [x,h,r,n]=spars[idx],lo=heavy?11.35:transport?7.21:8.43;
      const mast=[x,h,0],step=(h-2.87-lo)/Math.max(1,n);
      const nest=lo+step;
      rod([x,deck-.1,0],mast,.46,wood,.146,6);
      if(n)rod([x,nest-.58,0],[x,nest-.27,0],.68,black,1.18,8);
      for(let j=0;j<3;j++){
        const y=deck+1+j*(nest-deck-2.1)/3;
        rod([x,y,0],[x,y+.265,0],.45,black,.45,6);
      }
      for(const s of [-1,1]){
        const ends=[-3.46,-2.27,-1.09,.15,1.26].map(off=>edge(x+off,.984,s,.977));
        const tab=[x,nest-.05,s*.76];
        for(const p of ends)stay(p,tab,.066);
        for(let j=1;j<9;j++){
          const f=j/10;
          line(lerp(ends[0],tab,f),lerp(ends[4],tab,f),rope,.045);
        }
        stay(ends[0],[x,h-1,0]);
        for(let j=1;j<n;j++)stay(ends[0],[x,nest+j*step-.52,0],.034);
        line(ends[0],ends[4],black,.113);
      }
      if(idx>0){
        const [priorX,priorH]=spars[idx-1];
        stay([priorX,priorH-.3,0],[x,h-.93,0],.047);
        stay([priorX,priorH-.6,0],[x,nest,0],.034);
        stay([priorX,priorH-1.8,0],[x-1.2,deck+2.1,0],.029);
      }
      for(let j=0;j<n;j++){
        const low=lo+j*step;
        topsail(x,low+.046,low+step-.096,r*(1-j*.146),
          transport?.833:(.726+.112*idx+.026*j),j);
      }
    }
    let signal;
    if(!steam&&!transport){
      const [fore,foreTop]=spars[spars.length-1], [aft,aftTop]=spars[0];
      const beak=[bow+7.4,deck+5.32,0];
      stay(beak,[fore,foreTop-.49,0]);
      stay([bow-.89,deck+1.68,0],[fore,foreTop*.82,0]);
      triangleSail([fore+1.4,foreTop-2.49,0],[bow+6.96,deck+5.56,0],[bow-.23,deck+4.81,.3]);
      triangleSail([fore+1.33,foreTop*.781,0],[bow+.42,deck+3.77,0],[fore+.92,deck+2.87,.61]);
      const gaff=[tail-1.32,aftTop-3.34,0];
      signal=gaff;
      rod([aft,aftTop-7.6,0],gaff,.142,wood,.089);
      const clew=[tail-1.88,deck+6.43,.32];
      rod([aft,deck+2.45,0],clew,.139,wood,.112);
      if(moored)furled(clew,[aft,deck+2.71,0],.53);
      else canvas((u,v)=>point(lerp(lerp(gaff,[aft-.35,aftTop-7.72,0],u),
        lerp(clew,[aft-.35,deck+2.59,0],u),v),[.67,-.3,2.63],Math.sin(Math.PI*u)*Math.sin(Math.PI*v)),11,8,linen);
      stay(gaff,[aft,aftTop-1.26,0]);
      stay(clew,[aft,deck+.62,.27]);
      for(const s of [-1,1])for(const x of cutter?[-2.6,2.9]:[-8.1,-4.1,2.6,6.6]){
        const z=half(x)*.72*s;
        box(x,deck+.35,z,.96,.58,1.35,0x663c28);
        mountGun([x,deck+.78,z-s*.52],[x,deck+.89,s*(half(x)+.27)],.28,.199,gunDecks.length);
      }
      for(const x of cutter?[0]:[-7,4.71]){
        box(x,deck+.18,0,4.56,.35,3.26,0x503729);
        for(let i=-2;i<=2;i++)box(x+i*.73,deck+.416,0,.189,.14,3.13,0x947446);
      }
    }
    if(transport){
      // Topsail schooner. The aft gaff and the overlapping flying jib form
      // an asymmetric silhouette, distinct from the square-rigged frigate.
      const [x,h]=spars[1],[aft,peak]=spars[0];
      const gaff=[tail-1,peak+.11,.78], boom=[tail-1.57,deck+4.14,1.47];
      signal=gaff;
      const tack=[aft-.24,deck+3.08,0],throat=[aft,peak-3.6,0];
      rod(throat,gaff,.206,wood,.121);
      rod(tack,boom,.229,wood,.164);
      const spanker=(u,v)=>{
        const p=lerp(lerp(gaff,throat,u),lerp(boom,tack,u),v);
        const pressure=Math.sin(Math.PI*u)*Math.sin(v*2.83);
        return point(p,[.97,-.74,3.38],pressure);
      };
      if(moored)furled(tack,boom,.69);
      else canvas(spanker,12,8,linen);
      if(!moored)for(let j=0;j<=8;j++){
        const f=j/8;
        line(spanker(f,0),spanker(f,.063),rope,.055);
        if(j<8)line(spanker(f,.714),spanker(f+.125,.714),0x9c6430,.062);
      }
      for(const p of [gaff,boom])stay(p,[aft,peak,0]);
      const beak=[bow+5.34,deck+4.11,0];
      rod([bow-4,deck+.64,0],beak,.29,wood,.113,6);
      stay([x,h-.39,0],beak);
      stay([x,h-1.3,0],[tail+4,deck+1.9,0]);
      for(const s of [-1,1])stay(edge(.785*bow,.81,s,.969),beak);
      triangleSail([x+1.4,h-2.64,0],point(beak,[-.57,.42,0]),[bow-5.09,deck+4.49,.14]);
      triangleSail([x+.39,h*.7,0],[bow-5.91,deck+3.67,0],[x+.42,deck+2.19,.24]);
      const guns=/artillery|rocket/.test(profile),horses=/cavalry|armored_car/.test(profile);
      // Visible deck fittings correspond to the number of embarked companies.
      for(let i=0;i<companies;i++){
        const bay=-2.01+(i-(companies-1)/2)*3.92;
        if(guns){
          box(bay,deck+.67,0,2.13,.93,4.72,0x802e1f);
          for(const s of [-1,1]){
            const x=bay+s*1.34;
            rod([x,deck+1.33,.42],[x+s*.267,deck+1.33,.42],1.205,0x522716,1.205,12);
            for(let j=0;j<5;j++){
              const angle=Math.PI*j/5;
              const spoke=t=>[x+s*.308,deck+1.33+t*Math.sin(angle),.42+t*Math.cos(angle)];
              line(spoke(-1.08),spoke(1.08),oak,.107);
            }
            rod([x,deck+1.33,.42],[x+s*.49,deck+1.33,.42],.289,brass,.25,6);
          }
          rod([bay,deck+1.66,-2.25],[bay,deck+2.42,3.76],.718,0x373734,.58,9);
          rod([bay,deck+2.36,3.38],[bay,deck+2.43,3.81],.69,0x8b6534,.69,9);
          rod([bay,deck+2.41,3.75],[bay,deck+2.44,3.85],.412,black,.415,8);
        }else if(horses){
          for(const s of [-1,1]){
            const z=s*1.48;
            box(bay,deck+.76,z,3.35,1.59,2.71,wood);
            rod([bay-1.25,deck+1.97,z],[bay+1.06,deck+2.14,z],.692,0x684028,.738,7);
            rod([bay+.61,deck+2.04,z],[bay+1.11,deck+3.94,z+s*.31],.781,0x824723,.409,6);
            rod([bay+1.11,deck+3.89,z+s*.31],[bay+1.96,deck+3.41,z+s*.37],.514,0x743b22,.267,7);
            for(const q of [-1,1])rod([bay+.992,deck+4.09,z+s*.31+q*.232],[bay+1.03,deck+4.68,z+s*.3+q*.26],.181,black,.02);
            line([bay-1.9,deck+2.2,z+s*1.38],[bay+1.9,deck+2.2,z+s*1.38],brass,.117);
            for(const q of [-1,1])line([bay+1.55*q,deck,z+s*1.38],[bay+1.55*q,deck+2.43,z+s*1.38],oak,.142);
          }
        }else{
          // Passengers are sheltered under a rolled canvas awning.
          const tent=(u,v)=>[bay+3.82*(v-.5),deck+1.27+1.32*Math.sin(Math.PI*u),5.63*(u-.5)];
          canvas(tent,8,3,linen);
          for(const q of [0,1])for(let j=0;j<6;j++)line(tent(j/6,q),tent((j+1)/6,q),wood,.094);
          for(const q of [0,1])line(tent(q,0),tent(q,1),black,.107);
        }
      }
      // Low companionway and deck gratings.
      box(8.53,deck+.699,0,3.8,1.2,4.4,wood);
      for(let i=-3;i<=3;i++)box(8.53,deck+1.48-.026*i*i,i*.66,4.17,.22,.664,i%2?0x976c38:0xbc8751);
      for(const s of [-1,1]){
        const barrel=[11.48,deck+.48,s*1.22];
        rod(barrel,point(barrel,[0,1.64,0]),.816,oak,.788,8);
        for(const h of [.36,1.31])rod(point(barrel,[0,h,0]),point(barrel,[0,h+.12,0]),.823,black,.819,8);
      }
    }
    function boat(x,y,z,scale){
      const rim=(a,h=1)=>[x+Math.cos(a)*scale*(2.53+.53*h),y+(.55*h+.21*Math.cos(a)**4)*scale,z+scale*(.43+.31*h)*Math.sin(a)];
      for(let i=0;i<14;i++){
        const a=i*tau/14,b=(i+1)*tau/14;
        const u=rim(a),v=rim(b);
        quad(u,v,rim(b,0),rim(a,0),0xc1af8a,true);
        line(u,v,0x705747,.079);
        tri([x,y+.22*scale,z],v,u,0x593d28);
      }
      for(let i=-2;i<=2;i++)box(x+i*.958*scale,y+.524*scale,z,.241*scale,.08,scale*(1.31-.081*i*i),0xb69770);
    }
    if(steam){
      // Low armored freeboard and a canted plate casemate. Longitudinal
      // seams, shuttered ports and davits break up the slabs at close range.
      const armor=[[-17,-1.65],[-17,1.65],[-16.18,3.59],[-14.6,5.07],[-11.6,5.89],[11.6,5.89],[14.6,5.07],[16.18,3.59],[17,1.65],[17,-1.65],[16.18,-3.59],[14.6,-5.07],[11.6,-5.89],[-11.6,-5.89],[-14.6,-5.07],[-16.18,-3.59]];
      const ring=(h,sx,sz)=>armor.map(([x,z])=>[x*sx,deck+h,z*sz]);
      let last=ring(-.06,1,1);
      for(const [h,sx,sz,color] of [[.52,1,1,0x17232f],[4.23,.823,.569,0x596a79],[4.52,.827,.579,0x192534],[4.69,.827,.579,0xc0955e]]){
        const next=ring(h,sx,sz);
        for(let i=0;i<last.length;i++){
          const j=(i+1)%last.length;
          if(h===4.23){
            const count=Math.max(3,Math.ceil(Math.hypot(...point(last[i],last[j],-1))/.76));
            const panels=[0x46576a,0x53687b,0x4a5e6c,0x5a6e78,0x425669,0x5a6473,0x475b6d];
            for(let q=0;q<count;q++){
              const u=q/count,v=(q+1)/count;
              const a=lerp(last[i],last[j],u),b=lerp(next[i],next[j],u);
              quad(a,lerp(last[i],last[j],v),lerp(next[i],next[j],v),b,panels[(q+2*i)%panels.length]);
              line(a,b,0x1c2a37,.056);
              if(q%2===0){
                for(const h of [.1,.89]){
                  const bolt=lerp(a,b,h);
                  rod(point(bolt,[0,-.087,0]),point(bolt,[0,.089,0]),.099,0x9a9b93,.096,4);
                }
              }
            }
          }else quad(last[i],last[j],next[j],next[i],color);
        }
        last=next;
      }
      for(let i=0;i<last.length;i++){
        const a=last[i],b=last[(i+1)%last.length];
        tri([0,deck+4.69,0],a,b,0x8e7761);
        const posts=Math.ceil(Math.hypot(...point(a,b,-1))/2.31);
        for(const y of [.61,1.23])line(point(a,[0,y,0]),point(b,[0,y,0]),rail,.056);
        for(let j=0;j<posts;j++){
          const p=lerp(a,b,j/posts);line(p,point(p,[0,1.23,0]),rail,.065);
        }
      }
      function embrasure(x,z,dx,dz){
        const p=(side,height,d)=>[x+dx*(d-height*.59)+dz*side,deck+2.39+height,z+dz*(d-height*.59)-dx*side];
        quad(p(-1.03,-1.04,.151),p(1.03,-1.04,.151),p(1.03,1.04,.151),p(-1.03,1.04,.151),0x090e16,true);
        for(const side of [-1,1])line(p(side,-1.04,.16),p(side,1.04,.16),0x9b7d52,.088);
        line(p(-1.04,-1.04,.159),p(1.04,-1.04,.159),0x141824,.116);
        quad(p(-1.09,1.07,.159),p(1.09,1.07,.159),p(1.09,1.43,1.55),p(-1.09,1.43,1.55),0x9299a1,true);
        mountGun(p(0,0,-.14),p(0,.05,2.109),.59,.54,0);
      }
      for(const s of [-1,1]){
        for(const z of [-1,1]){
          box(s*8.22,deck+4.86,z*1.86,4.03,.32,.92,0x403f3c);
          for(let x=0;x<8;x++)box(s*(6.65+x*.458),deck+5.05,z*1.86,.17,.08,.91,0x796957);
        }
        for(const x of [-9,-4.5,0,4.5,9])embrasure(x,4.64*s,0,s);
        embrasure(15.53*s,0,s,0);
        // Soot-blackened, slightly raked funnels with hoops and guy wires.
        const x=3.42*s-1.54, funnel=h=>[x-(h-7.16)*.106,h,0];
        rod(funnel(7.07),funnel(8.54),1.97,0x34414c,1.54,12);
        rod(funnel(8.49),funnel(20.4),1.491,0x202531,1.239,14);
        for(let j=0;j<6;j++){
          const h=9.01+1.89*j,r=1.56-.041*j;
          rod(funnel(h),funnel(h+.179),r,0x475263,r,12);
        }
        // Copper identification bands and an open, soot-darkened lip.
        rod(funnel(17.02),funnel(18.03),1.38,0xc1873b,1.365,14);
        rod(funnel(18.39),funnel(18.61),1.359,0xd4ab65,1.35,14);
        rod(funnel(20.07),funnel(20.73),1.52,0x121921,1.49,14);
        rod(funnel(20.74),funnel(20.766),1.16,0x080b0f,1.16,14);
        for(const q of [-1,1])stay(funnel(16.52),[x+3.3*s,deck+4.71,q*3.24],.073);
        for(let j=-1;j<=1;j++)box(s*19.77+j*.67,deck+.22,0,.47,.32,3.03,0x403f3c);
        for(let i=0;i<4;i++){
          const a=17.1+i*1.59,b=a+1.59;
          for(const q of [-1,1]){
            const railAt=x=>[x*s,deck+1.07,half(x*s)*q*.87];
            line(railAt(a),railAt(b),rail,.058);
            line(railAt(a),point(railAt(a),[0,-.98,0]),rail,.058);
          }
        }
        for(const dx of [-2.9,2.9]){
          const tip=[-3+dx,deck+6.14,s*5.12];
          line([-3+dx,deck+4.72,s*2.84],tip,black,.088);
          stay(tip,point(tip,[0,-2.36,0]));
        }
        boat(-3,deck+3.54,s*5.16,1.26);
        for(const xx of [-9.9,5.52]){
          const v=[xx,deck+4.53,s*1.88],top=point(v,[0,2.17,0]);
          rod(v,top,.29,0x5f554b,.27,7);
          rod(top,point(top,[.23,.39,0]),.298,0x756356,.41,7);
          rod(point(top,[.23,.39,0]),point(top,[.61,.43,0]),.41,0x9a8876,.453,7);
        }
      }
      const pilot=h=>[8.3,deck+h,0];
      rod(pilot(4.66),pilot(6.21),1.95,0x475764,1.38,8);
      rod(pilot(6.21),pilot(6.54),1.38,0x151c21,1.36,8);
      rod(pilot(6.54),pilot(6.88),1.47,0xad8d5b,1.23,8);
      for(let i=0;i<8;i++){
        const offset=[1.39*Math.cos(i*tau/8),0,1.39*Math.sin(i*tau/8)];
        line(point(pilot(6.24),offset),point(pilot(6.57),offset),0x917c63,.079);
      }
      // Elevated bridge, a second spar aft, and signal halyards.
      box(8.33,deck+7.06,0,3.7,.15,4.43,0x715842);
      for(const s of [-1,1]){
        for(const side of [-1,1])line([8.33+s*1.73,deck+5.97,2.03*side],[8.33+s*1.73,deck+7.03,2.03*side],rail,.079);
        line([8.33+s*1.69,deck+7.16,-1.96],[8.33+s*1.69,deck+7.16,1.96],brass,.067);
      }
      rod([-12.53,deck+4.41,0],[-13.97,19.19,0],.198,wood,.124,7);
      for(const s of [-1,1])stay([-13.77,18.65,0],[-9.68,deck+4.96,2.97*s]);
      line([-13.64,16.65,-3.3],[-13.64,16.65,3.3],wood,.122);
      pennant(-13.97,19.19,4.72,trim);
      rod([11,deck+4.63,0],[11,24.05,0],.235,0x583e2c,.121,6);
      line([11,19.69,-3.72],[11,19.69,3.72],rail,.12);
      for(const s of [-1,1])stay([11,19.69,s*3.72],[11,23.81,0]);
      stay([11,23.87,0],[-13.95,18.87,0]);
      pennant(11,24.05,5.94,trim);
      line([11,15.4,-2.43],[11,15.4,2.43],rail,.083);
      for(const s of [-1,1])stay([11,15.4,s*2.43],[12.31,deck+.75,s*5.36]);
      stay([11,17.61,0],[bow-1,deck+.2,0]);
      stay([11,17.61,0],[-14,deck+5.26,0]);
      for(let i=0;i<3;i++){
        const a=[11,15.24-i,2.21],b=point(a,[-1.38,0,.15]);
        quad(a,b,point(b,[0,-.82,0]),point(a,[0,-.82,0]),i%2?0xf1e6c9:trim,true);
      }
    }else{
      if(!transport&&!cutter)boat(4.46,deck+.57,0,1.33);
      const [x,h]=spars[cutter?0:1];
      pennant(x,h,transport?5.67:7.43,trim);
      if(!transport&&!cutter){
        const [front,height]=spars[2];
        pennant(front,height,4.03,0xf3dcb1);
      }
    }
    const pole=[tail+(steam?2.37:-2.64),deck+(steam?10.88:10.37),0];
    rod([tail+(steam?3.2:-.05),deck+.35,0],pole,.143,wood,.083);
    ensign(pole[0],pole[1],heavy?1.035:1.176);
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.computeVertexNormals();
    for(const [begin,values] of overrides)geometry.attributes.normal.array.set(values,begin);
    const group=new T.Group();
    const [low,k0]=bands[0],[high,k1]=bands[1],ratio=k0+(k1-k0)*(-low)/(high-low);
    const waterStations=Array.from({length:41},(_,i)=>{
      const x=tail+i*length/40;
      return [x,half(x)*ratio];
    });
    group.userData.rig={fit,deck,spars,guns,flags,moored,signal:signal||[-13.64,16.65,3.3]};
    group.userData.waterline={length,beam:2*beam*ratio,halfWidth:beam*ratio,stations:waterStations,bottom:low*deck};
    group.add(new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true})));
    return group;
  }
  // Heel under one gust, then settle at the original waterline. Only the
  // local hull moves, leaving the navigational bearing and berth untouched.
  function acknowledge(ship){
    const [hull,wake]=ship.children,{flags,moored,fit}=ship.userData.rig;
    const damp=moored?.48:fit==='ironclad'?.76:1;
    const attr=hull.geometry.attributes.position;
    const cloth=flags.map(f=>({...f,base:attr.array.slice(f.start,f.end)}));
    function pose(t){
      const rise=Math.min(1,t*7),gust=rise*rise*(3-2*rise)*(1-t);
      const wave=t*tau*1.5;
      hull.rotation.x=.154*damp*gust*Math.sin(wave-.18);
      hull.rotation.z=.044*damp*gust*Math.sin(wave+.18);
      hull.position.y=.58*damp*gust*Math.sin(wave+.69);
      const wash=damp*gust*(.58+.42*Math.sin(wave-.42));
      wake.scale.set(1+.047*wash,1+.31*wash,1);
      wake.position.z=.81*wash;

      // A travelling fold follows the gust from each halyard to the fly.
      // Update just the cloth spans in the single hull vertex buffer.
      attr.clearUpdateRanges();
      for(const {x,len,start,base} of cloth){
        for(let j=0;j<base.length;j+=3){
          const u=(x-base[j])/len,phase=wave*3.6-u*7.25+x*.17;
          const lift=gust*u;
          attr.array[start+j+1]=base[j+1]+lift*(.71+.76*Math.sin(phase));
          attr.array[start+j+2]=base[j+2]+lift*(.73+1.16*Math.cos(phase));
        }
        attr.addUpdateRange(start,base.length);
      }
      attr.needsUpdate=true;
    }
    function reset(){
      hull.rotation.x=hull.rotation.z=hull.position.y=wake.position.z=0;
      wake.scale.setScalar(1);
      for(const f of cloth)attr.array.set(f.base,f.start);
      // The next pose may be recoil or a sinking rig on the same buffer.
      attr.clearUpdateRanges();attr.needsUpdate=true;
    }
    return {ship,pose,reset};
  }

  function selection(){
    let active,stamp;
    function sync(time,ship,selectedAt){
      const elapsed=time-(selectedAt??stamp);
      const picked=selectedAt>0&&stamp!==selectedAt;
      const changed=!!active;
      if(active&&(active.ship!==ship||picked||elapsed>=1680)){
        active.reset();active=null;
      }
      if(picked){
        stamp=selectedAt;
        if(ship&&elapsed<1680&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
          active=acknowledge(ship);
      }
      if(active)active.pose(Math.max(0,elapsed)/1680);
      return changed||!!active;
    }
    return {sync,get moving(){return !!active;}};
  }
  root.GloryNavy={build,selection};
})(window);
