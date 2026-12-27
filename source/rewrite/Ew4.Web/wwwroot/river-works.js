'use strict';
// The positive X abutment carries the river trade. Z follows the towpath.
// The arch and its landings stay clear for walking across the bridge.
window.GloryRiverWorks=(()=>{
  function front(T,span,level,region,seed,houses){
    const s=span.side;
    const stable=span.kind==='stable'||span.partner==='stable';
    const industry=[span.kind,span.partner].some(k=>k==='industry'||k==='factory');
    const east=GloryArchitecture.regional(region),south=region==='maghreb';
    return GloryArchitecture.street(T,seed,k=>{
      const {at,box,round,arch,panel,gable,rect,cap}=k;
      const oak=0x765035,beam=0x573c2a,wheat=0xd3a34b,trim=east?0xf0d7a0:0xe7d8be;
      const color=east?0xcca376:stable?0xd3b389:0xab5940,stone=east?0xb39873:0x958372;
      const tile=east?0x368183:stable?0x95513a:0x445562;
      function roof(w,d,y){
        box(beam,0,y-.23,0,w+.54,.23,d+.51);
        if(!south){
          gable(tile,y,w+.69,d+.67,east?.94:1.53,.82);
          box(tile,0,y+(east?.88:1.45),0,w-.7,.16,.19);
        }else{
          box(trim,0,y,0,w+.67,.26,d+.61);
          for(const j of [-1,1]){
            box(trim,0,y+.23,j*d*.5,w,.51,.29);
            box(trim,j*w*.5,y+.23,0,.29,.51,d);
          }
        }
      }
      function shed(){
        const w=8.4,d=4.48;
        box(stone,0,-.44,0,w+.31,.74,d+.34);
        box(color,0,.29,-d/2+.08,w,3.59,.29);
        for(const a of [-1,1])box(color,a*(w/2-.12),.3,0,.24,3.43,d);
        for(let i=-1;i<=1;i++){
          const x=i*2.57;
          box(oak,x,.3,-1.81,2.4,2.04,.15);
          box(beam,x-1.13,.28,0,.14,1.26,3.8);
          if(east)at(x,d/2,0,()=>arch(0,2.1,1.09,.36,color,trim));
          if(i!==1||level>=3){
            GloryStudHorse(k,x,.28,Math.PI/2,.61,i?0x95572e:0x50443b,0x332720,i===0);
          }
        }
        for(let i=0;i<=3;i++){
          const x=(i-1.5)*2.57;
          box(east?color:oak,x,.23,2.08,.37,3.26,.36);
          box(stone,x,.23,2.08,.53,.53,.52);
          box(trim,x,2.95,2.08,.52,.21,.53);
        }
        box(east?trim:oak,0,3.29,2.08,w,.47,.4);
        roof(w,d,3.8);
      }
      function mill(){
        const w=8.68,d=4.79,h=level>=3?6.25:4.78;
        box(stone,0,-.7,0,w+.25,1.32,d+.29);
        box(color,0,.58,0,w,h-.58,d);
        for(const a of [0,Math.PI])at(0,0,a,()=>{
          const z=d/2+.03;
          box(trim,0,h-.49,z,w+.15,.24,.17);
          for(let i=-2;i<=2;i++){
            const x=i*1.65;
            panel(trim,x,.62,z,1.17,2.64);
            panel(i?0x38444a:beam,x,.64,z+.03,.89,2.45);
            for(const height of [1.38,2.33])panel(oak,x,height,z+.05,1.06,.13);
            if(level>=3){
              panel(0x304453,x,3.92,z,.96,1.32);
              panel(trim,x,3.81,z+.025,1.08,.16);
            }
          }
        });
        roof(w,d,h);
        for(const g of [-1,1])at(0,0,g*Math.PI/2,()=>{
          for(const j of [-1,1])panel(0x39474b,j*1.02,1.62,w/2+.04,.86,1.27);
        });
        if(east){
          round(trim,-2.47,h+.66,-.1,1.05,.45);
          round(0x478179,-2.47,h+1.08,-.1,1.04,.86,.56);
          round(tile,-2.47,h+1.94,-.1,.56,.29,.09);
        }else{
          round(0x964530,-2.41,h,-.56,.78,3.95,.51);
          round(0x663c32,-2.41,h+3.89,-.56,.65,.38);
          round(0x403130,-2.41,h+4.26,-.56,.43,.1);
        }
      }
      const wharf=GloryRiverBends.pose(span,-s*7.84);
      at(wharf.x,wharf.z,wharf.yaw-Math.PI/2,industry?mill:shed);
      if(houses)return;
      // Second landing, leaving the flight down to the cargo boat open.
      const lot=GloryRiverBends.pose(span,s*7.84);
      at(lot.x,lot.z,lot.yaw-Math.PI/2,()=>{
        if(stable){
          box(0xbb996a,0,-.11,0,8.93,.24,5.12);
          const post=(x,z)=>box(beam,x,.12,z,.22,1.54,.21);
          for(const j of [-1,1]){
            for(let i=-2;i<=2;i++)post(2.11*i,2.27*j);
            for(const h of [.69,1.26]){
              box(oak,0,h,2.27*j,8.58,.16,.15);
              box(oak,4.22*j,h,0,.15,.16,4.6);
            }
          }
          box(stone,2.93,.13,.19,1.15,.86,3.14);
          cap(0x54818a,rect(2.93,1,.19,.86,2.82));
          GloryStudHorse(k,.13,.14,.08,.86,0x945731,0x3b251c,true);
          for(let j=0;j<2;j++)round(wheat,-3.22,.12,j*1.38-.76,.78,1.09,.72);
        }else{
          box(stone,0,-.36,0,8.7,.52,4.74);
          for(const a of [-1,1])for(const b of [-1,1]){
            box(beam,a*3.76,.1,b*1.87,.32,3.68,.31);
            for(let i=0;i<(a*b===1?2:1);i++){
              box(oak,a*2.36,.12+i*1.31,b*1.08,1.97,1.29,1.58);
              for(const u of [-.62,.62])box(beam,a*2.36+u,.12+i*1.31,b*1.08,.14,1.32,1.64);
            }
          }
          for(let i=-1;i<2;i++){
            round(0x91643a,0,.16,i*1.5,.61,1.32);
            for(const y of [.32,1.18])round(0x4d453c,0,y,i*1.5,.66,.13);
          }
          roof(8.22,4.45,3.66);
        }
      });
    });
  }

  // Two iron bound rims, twelve spokes per rim and transverse oak floats.
  // The world-space axle is perpendicular to the river at this sill.
  function wheel(T,b){
    const colors=[],points=[],ink=new T.Color();
    const at=(x,r,t)=>[x,Math.cos(t)*r,Math.sin(t)*r];
    function sector(color,l,h,r,R,a,c){
      const p=[at(l,r,a),at(l,R,a),at(l,R,c),at(l,r,c),at(h,r,a),at(h,R,a),at(h,R,c),at(h,r,c)];
      ink.setHex(color);
      for(const [i,j,k,m] of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]){
        for(const n of [i,j,k,i,k,m]){points.push(...p[n]);colors.push(ink.r,ink.g,ink.b);}
      }
    }
    for(let j=0;j<24;j++){
      const a=j*Math.PI/12,c=a+Math.PI/12;
      for(const i of [-.73,.73]){
        sector(0x773f21,i-.085,i+.085,2.25,2.54,a,c);
        sector(0x42392f,i-.1,i+.1,2.54,2.61,a,c);
        if(!(j%2))sector(0xa66434,i-.068,i+.068,.29,2.29,a,a+.092);
      }
      sector(j%2?0x995831:0xad6c35,-.96,.96,2.21,2.88,a+.016,a+.081);
      sector(0x4e3628,-1.18,2.06,.01,.42,a,c);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.computeVertexNormals();
    const wheel=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    const {x:u,z:v,yaw}=GloryRiverBends.pose(b,-b.side*7.84,-1.19);
    wheel.position.set(b.x+u*b.nx-v*b.nz,2.64,b.z+u*b.nz+v*b.nx);
    wheel.rotation.order='YXZ';wheel.rotation.y=yaw-Math.atan2(b.nz,b.nx);
    wheel.castShadow=wheel.receiveShadow=true;wheel.name='Mill wheel';
    return wheel;
  }
  return {front,wheel};
})();
