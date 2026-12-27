'use strict';
// The quay faces +Z. Its anchorage is clear down the middle, with a stone
// mole to starboard and a pile wharf for lighters on the other side.
window.GloryHarbor=(()=>{
  function build(T,level,seed,upgrade=0,boats=null){
    const tier=Math.max(1,Math.min(5,level|0));
    let s=(seed|0)^0x61c88647;
    const rand=()=>((s=Math.imul(1664525,s)+1013904223|0)>>>0)/4294967296;
    const iron=0x343839,oak=0x6c452e,honey=0xb27d49,cable=0x463b31,
          slate=0x4d5b66,clay=0xa34f36,stone=0xae9e87,cap=0xd1c2a7,
          lime=0xe6d8b8,shade=0x51483e,glass=0x334349;
    const positions=[],colors=[],palette=new Map(),courses=[];
    function tri(a,b,c,col,k=1){
      if(!palette.has(col))palette.set(col,new T.Color(col));
      const tint=palette.get(col);
      for(const p of [a,b,c]){
        positions.push(...p);
        colors.push(tint.r*k,tint.g*k,tint.b*k);
      }
    }
    function quad(a,b,c,d,col,k){tri(a,b,c,col,k);tri(a,c,d,col,k);}
    const loop=(n,fn)=>Array.from({length:n},(_,i)=>fn(i,Math.PI*2*i/n));
    function skin(a,b,col,grain=0){
      for(let i=0;i<a.length;i++){
        const j=(i+1)%a.length;
        quad(a[i],a[j],b[j],b[i],col,grain?1+(rand()-.5)*grain:1);
      }
    }
    function lid(ring,col){
      for(let i=2;i<ring.length;i++)tri(ring[0],ring[i-1],ring[i],col);
    }
    function rect(x,y,z,w,d){
      return [[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]];
    }
    // All upright solids are specified at their feet. Omit buried faces.
    function block(x,y,z,w,h,d,col){
      const a=rect(x,y,z,w,d),b=rect(x,y+h,z,w,d);
      skin(a,b,col);lid(b,col);
    }
    function circle(x,y,z,r,n){
      return loop(n,(_,t)=>[x+r*Math.sin(t),y,z+r*Math.cos(t)]);
    }
    function drum(x,y,z,r,h,col,top=r,n=10){
      const a=circle(x,y,z,r,n),b=circle(x,y+h,z,top,n);
      skin(a,b,col);lid(b,col);
    }
    function beam(p,q,r,col,n=5){
      const axis=new T.Vector3().subVectors(new T.Vector3(...q),new T.Vector3(...p)).normalize();
      const u=new T.Vector3(0,Math.abs(axis.y)>.9?0:1,Math.abs(axis.y)>.9?1:0).cross(axis).normalize();
      const v=new T.Vector3().crossVectors(axis,u);
      const ring=point=>loop(n,(_,t)=>new T.Vector3(...point)
        .addScaledVector(u,r*Math.cos(t)).addScaledVector(v,r*Math.sin(t)).toArray());
      const a=ring(p),b=ring(q);
      skin(a,b,col);lid(a.reverse(),col);lid(b,col);
    }
    function crate(x,y,z,d=1.15){
      block(x,y,z,d,d,d,honey);
      for(const f of [-1,1])block(x+f*d*.41,y,z,d*.095,d+.05,d+.09,oak);
      beam([x-d*.4,y+.08,z+d*.51],[x+d*.4,y+d-.08,z+d*.51],.063,cap,4);
    }
    function keg(x,y,z){
      drum(x,y,z,.45,.65,oak,.53,8);drum(x,y+.65,z,.53,.65,oak,.45,8);
      for(const h of [.21,.98])drum(x,y+h,z,.51,.09,iron,.51,8);
    }
    function bollard(x,y,z){
      drum(x,y,z,.43,.2,shade);drum(x,y+.18,z,.25,.74,iron);drum(x,y+.89,z,.39,.22,iron,.34);
    }

    // Battered stone wall with water staining, staggered courses and broad coping.
    function quay(){
      block(0,-1,-15.25,48,6.35,13.1,0x796f61);
      // Stone paving in running bond, and two recessed cart tracks.
      for(let row=0;row<8;row++){
        const z=-13.2-row*1.14;
        for(let i=0;i<=20;i++){
          const x=-24+i*2.39+(row%2)*1.19;
          const a=Math.max(-24,x-1.17),b=Math.min(24,x+1.17);
          if(b>a)lid(rect((a+b)/2,5.363,z,b-a,1.09),rand()<.53?0xab9981:0xb29f85);
        }
      }
      for(const side of [-1,1])lid(rect(4+side*1.28,5.377,-16.7,.17,9.2),0x847463);
      for(let row=0;row<6;row++){
        const y=-.45+row*.97,front=-8.21-row*.072;
        let a=-24;
        while(a<23.99){
          const b=Math.min(24,a+(row%2&&a===-24?1.44:2.7+rand()*1.04));
          const col=row===0?0x596058:row===1?0x867d6e:stone;
          quad([a,y,front],[b-.035,y,front],[b-.035,y+.93,front-.066],[a,y+.93,front-.066],col,.76+rand()*.39);
          a=b;
        }
      }
      for(let i=0;i<20;i++)block(-22.8+2.4*i,5.27,-9.12,2.35,.43,1.68,i%3?cap:0xc7b69c);
      for(let i=-11;i<=11;i++){
        const x=i*2.07;
        block(x,5.34,-11.35,2.04,.08,2.75,rand()<.5?0xb5a58d:0xbeaf94);
        if(i%3===0)bollard(x,5.7,-9.25);
      }
      for(let i=-2;i<=2;i++){
        const x=7.1*i;
        block(x,-.55,-8.12,.56,6,.45,oak);
        block(x,4.4,-8.1,.62,.37,.53,iron);
      }
      for(let i=0;i<8;i++)block(-22,2.73,-8.44+i*.68,4,.38*(8-i),.7,cap);
    }
    // Gabled bonded warehouses with an upper loading door and projecting hoist.
    function course(lo,hi,draw){
      const first=positions.length/3;
      draw();
      if(upgrade)courses.push({first,last:positions.length/3,lo,hi});
    }
    function storehouse(x,z,w,d,h,roof,wall){
      const first=positions.length/3;
      warehouse(x,z,w,d,h,roof,wall);
      if(upgrade)courses.push({first,last:positions.length/3,lo:(upgrade===2&&x>6||upgrade===3&&x>15)?5.35:9.36,hi:18.12});
    }
    function warehouse(x,z,w,d,h,roof,wall){
      const y=5.35,Y=y+h,Z=z+d/2,H=Y+w*.365;
      block(x,y,z,w,h,d,wall);
      block(x,y,z,w+.4,.56,d+.45,stone);
      for(const f of [-1,1]){
        const l=x+f*w/2;
        tri([x-w/2,Y,z+f*d/2],[x+w/2,Y,z+f*d/2],[x,H,z+f*d/2],wall);
        quad([l+f*.4,Y-.1,Z+.48],[x,H+.24,Z+.48],[x,H+.24,Z-d-.48],[l+f*.4,Y-.1,Z-d-.48],roof);
        block(l,Y-.34,z,.53,.34,d+.8,oak);
        beam([l+f*.42,Y-.12,Z+.49],[x,H+.26,Z+.49],.135,cap,5);
        block(l-f*.27,y,Z,.57,h,.26,stone);
        for(let j=0;j<3;j++){
          const p=z-d*.31+j*d*.31;
          block(l,y+1.35,p,.13,1.65,1,glass);
          block(l,y+1.25,p,.35,.2,1.44,cap);
          block(l,y+1.35,p,.19,1.65,.08,cap);
        }
        const a=x+f*w*.315;
        for(const u of [Z,Z-d]){
          block(a,y+1.42,u,.98,1.63,.15,glass);
          block(a,y+1.38,u,.12,1.7,.19,cap);
          block(a,y+1.2,u,1.3,.22,.36,cap);
        }
      }
      block(x,H+.13,z,.34,.28,d+1,roof===clay?0xb86e4f:0x717c81);
      for(const dz of [-d*.29,0,d*.29]){
        for(const f of [-1,1]){
          beam([x,H+.25,z+dz],[x+f*(w/2+.38),Y-.1,z+dz],.06,roof===clay?0x91452f:0x3e4d57,4);
        }
      }
      block(x,y+.18,Z-d,w*.34,3.45,.26,oak);
      block(x,y+3.6,Z-d,w*.4,.3,.6,stone);
      block(x,Y-.26,Z-d,1.76,1.64,.23,glass);
      block(x,Y-.25,Z-d,.13,1.75,.28,cap);
      block(x,Y-.46,Z-d,2.1,.21,.46,stone);
      block(x,y+.15,Z,w*.36,3.45,.36,shade);
      for(const f of [-1,1])block(x+f*w*.081,y+.15,Z+.19,w*.15,3.22,.12,oak);
      block(x,y+3.55,Z,w*.39,.3,.56,stone);
      block(x,Y-.88,Z,1.83,2.28,.22,oak);
      block(x,Y-.95,Z,2.16,.24,.53,cap);
      block(x,Y+1.44,Z+.7,.27,.29,2.24,oak);
      beam([x,Y+1.59,Z+1.62],[x,Y+2.23,Z],.09,iron);
      beam([x,Y+1.48,Z+1.6],[x,Y-.56,Z+1.6],.05,cable,4);
      if(h>6){
        block(x-w*.19,H-1.68,z-1.84,1,3.1,1.05,0x91563f);
        block(x-w*.19,H+1.4,z-1.84,1.25,.36,1.24,cap);
      }
    }

    // Stone mole and octagonal light station.
    function mole(){
      const x=24,z=3.77,h=3.68;
      // Start the fan at the concave corner, keeping the top inside the bend.
      const plan=[[20.7,-5],[20.7,z-2.5],[27,z-2.5],[24.8,-12],[17,-12],[17,-8.7]];
      const pier=(y,s)=>plan.map(([a,b])=>[a+(a-23)*s,y,b]);
      const a=pier(-1,.25),b=pier(h,0);
      skin(a,b,0x918777);lid(b,stone);
      skin(pier(h,.095),pier(h+.35,.095),cap);lid(pier(h+.35,.095),cap);
      for(let i=0;i<4;i++)block(22,3.96,-9.04+i*.7,4,.46*(4-i),.74,cap);
      for(let j=0;j<6;j++){
        const r=5.63-j*.26,y=-.65+.8*j;
        const a=circle(x,y,z,r,12),b=circle(x,y+.8,z,r-.2,12);
        skin(a,b,j===0?0x58615a:j===1?0x868372:stone,.23);lid(b,stone);
      }
      drum(x,4.08,z,4.67,.52,cap,4.64,12);
      const h0=4.6,L=11+tier*1.6,top=h0+L;
      drum(x,h0,z,3.6,.68,0x786d5e,3.4,14);
      drum(x,h0+.66,z,3.41,1.37,stone,3.16,14);
      drum(x,h0+1.94,z,3.26,.31,cap,3.26,14);
      const start=positions.length/3;
      const radius=t=>3.18-1.12*t;
      for(const [a,b,c] of [[2.2/L,.57,lime],[.57,.77,0xa53727],[.77,1,lime]]){
        drum(x,h0+L*a,z,radius(a),L*(b-a),c,radius(b),14);
      }
      block(x,h0,z-3.23,1.28,3.3,.27,oak);
      block(x,h0+3.2,z-2.99,1.79,.27,.62,cap);
      for(const t of [.38,.68,.89])for(const side of [-1,1]){
        block(x+side*(radius(t)-.08),h0+L*t-.57,z,.21,1.14,.58,glass);
        block(x,h0+L*t-.57,z+(radius(t)-.06)*side,.58,1.14,.21,glass);
      }
      drum(x,top,z,2.1,.84,stone,3.16,14);
      drum(x,top+.84,z,3.19,.46,iron,3.19,14);
      const deck=top+1.3;
      const rail=circle(x,deck+1.54,z,2.98,14);
      rail.forEach((p,i)=>{
        beam([p[0],deck,p[2]],p,.074,iron,4);
        beam(p,rail[(i+1)%rail.length],.09,iron,4);
      });
      drum(x,deck,z,1.82,.76,0x425654,1.82,12);
      drum(x,deck+.76,z,1.63,2.53,0xffc55c,1.63,12);
      for(const p of circle(x,deck+.76,z,1.64,12))drum(p[0],p[1],p[2],.1,2.53,iron,.1,5);
      drum(x,deck+3.29,z,2.12,.28,iron,2.18,12);
      drum(x,deck+3.57,z,2.18,1.44,0x416763,.56,12);
      drum(x,deck+5.01,z,.56,.32,0x2e4340,.32,12);
      drum(x,deck+5.33,z,.2,1.58,0xad8c48,.05,6);
      if(upgrade)courses.push({first:start,last:positions.length/3,lo:6.81,hi:top+8.25});
    }

    // Timber pile wharf; long struts brace the jib, with a suspended sling.
    function wharf(){
      // Extend the pile wharf from its end. Existing braces, launch and
      // mooring posts keep their positions as the last two planks go on.
      const x=-22;
      for(let rank=1;rank<=tier;rank++){
        const add=()=>{
          const start=rank===1?0:12+rank*2,count=rank===1?16:2;
          for(let i=start;i<start+count;i++)block(x,2.7,i-5.55,5.95,.45,.95,i%4?0xa6784c:0xb38b5a);
          for(const sign of [-1,1]){
            const a=x+sign*2.59;
            block(a,2.06,start-6+count/2,.45,.66,count,oak);
            for(let i=0;i<(rank===1?4:1);i++){
              const z=rank===1?-5.55+5*i:start+count-6.55;
              drum(a,-.5,z,.35,4.17,oak,.31,7);
              drum(a,3.44,z,.34,.12,iron,.34,7);
              if(rank!==1||i>0)beam([a,.42,z],[a,2.25,z-(rank===1?5:2)],.18,oak,5);
            }
          }
        };
        if(rank===upgrade)course(-.5,3.62,add);else add();
      }
      const a=-22.5,b=.8;
      drum(a,3.15,b,1.56,.55,shade,1.29,10);
      drum(a,3.7,b,.57,11.8,oak,.38,8);
      for(const y of [4.32,9.8,14.66])drum(a,y,b,.59,.4,iron,.59,8);
      for(const sign of [-1,1]){
        beam([a+sign*1.57,3.18,b-1.73],[a,8.5,b],.29,honey,5);
        beam([a+sign*.47,5.12,b],[a+sign*.28,12.4,b+8.5],.32,honey,5);
      }
      beam([a,7.1,b],[a,8.31,b+3.57],.25,oak,5);
      beam([a,15,b],[a,12.35,b+8.48],.104,cable);
      beam([a,14.78,b],[a,3.57,-5.14],.09,cable);
      beam([a-.62,12.35,b+8.48],[a+.62,12.35,b+8.48],.44,iron,8);
      beam([a,12.44,b+8.5],[a,7.68,b+8.5],.09,cable);
      for(const f of [-1,1])beam([a,7.72,b+8.5],[a+f*.74,6.79,b+8.5],.07,cable);
      crate(a,5.26,b+8.5,1.62);
      keg(x+1,3.15,7.9);
      // Clincher-built launch moored on the outer face.
      const first=positions.length,pivot=[-27.2,0,2];
      const hull=(y,s)=>[[-.1,4],[1.03,2.08],[1.31,-.84],[.86,-3.63],[-.8,-3.63],[-1.31,-.84],[-1.03,2.08]]
        .map(([u,v])=>[pivot[0]+s*u,y,pivot[2]+s*v]);
      // Continue the same flare below the waterline so a crest cannot lift
      // the open bottom clear of the sea when the boat pitches and rolls.
      const bottom=boats?hull(-.6,.44):hull(-.27,.58),deck=hull(.72,1),rim=hull(.99,1.04);
      skin(bottom,deck,oak);lid(deck,shade);skin(deck,rim,cap);
      for(const z of [-.15,1.71,3.59])block(pivot[0],.83,z,2.27,.14,.44,honey);
      if(boats){
        // Attach to the outer face of the iron band, clear of the planks.
        boats.push({positions:positions.splice(first),colors:colors.splice(first),
          pivot,forward:[0,0,1],sea:true,tie:[rim[0],[-24.86,3.53,4.45]]});
      }else beam([-27.3,.89,6],[-24.59,3.53,4.45],.065,cable);
    }

    // Stair and the flag socket are registered with the launch's landing path.
    function landing(){
      const {x,y,z,foot,top,rise}=station;
      block(15.63,-.4,z,6,5.76,5.22,0x857867);
      for(let j=0;j<4;j++)block(13.35+1.52*j,5.34,z,1.48,y-5.34,5.45,cap);
      const w=(top-foot)/10;
      for(let j=0;j<10;j++){
        const h=rise+(y-rise)*j/10;
        block(foot+(j+.5)*w,-.45,z,w+.012,h+.26,3.9,stone);
        block(foot+(j+.5)*w,h-.19,z,w+.075,.19,4.05,cap);
      }
      for(const [u,h] of [[foot+.2,rise],[top+.45,y],[18.1,y]]){
        drum(u,-.3,z+2.08,.22,h+1.16,oak);
        drum(u,h+.47,z+2.08,.235,.23,iron);
      }
      beam([foot+.2,rise+.65,z+2.08],[top+.45,y+.65,z+2.08],.076,cable);
      drum(x,y,z,.57,.23,shade,.54);drum(x,y+.23,z,.33,.44,iron,.29);
      drum(x,y+.62,z,.35,.1,honey);
    }
    quay();mole();wharf();
    const tile=rand()>.5?slate:clay;
    storehouse(-12.7,-16.66,8.4,7.8,5.22+tier*.4,tile,lime);
    storehouse(-3.55,-17.46,8.74,8.6,6.31+tier*.4,tile,0xc39370);
    if(tier>1)storehouse(11.25,-16.95,8.82,7.8,5.7+tier*.55,tile===clay?slate:clay,lime);
    if(tier>2)storehouse(19.6,-16.98,7.11,8.54,5.2+tier*.48,slate,0xbf8868);
    landing();
    // Sawn boards on sleepers for the boatyard. The higher-tier customs
    // building takes over part of this area as the port develops.
    const stacks=[-20.34];
    if(tier===1)stacks.push(10.39);
    if(tier<3)stacks.push(19.34);
    const crateSeed=s;
    for(const x of stacks){
      const first=positions.length/3;
      for(const dz of [-1.63,1.63])block(x,5.38,-17.57+dz,4.47,.36,.4,oak);
      for(let row=0;row<5;row++){
        for(let i=0;i<3;i++){
          block(x+(i-1)*1.25,5.74+.31*row,-17.57+(rand()-.5)*.35,1.18,.28,5.5+rand()*.51,
            [0x9e6e45,0xb28551,0xb99461][(i+row)%3]);
        }
      }
      for(const dz of [-1.63,1.63])block(x,5.66,-17.57+dz,3.84,1.7,.12,iron);
      if(upgrade&&(upgrade===2&&x===10.39||upgrade===3&&x===19.34))
        courses.push({first,last:positions.length/3,lo:5.34,hi:7.47});
    }
    s=crateSeed;
    for(const [x,z] of [[-18.58,-14],[-8.19,-11.55],[4.6,-11.77],[12.86,-11.47],[17.6,-11.7]]){
      crate(x,5.41,z);crate(x+1.26,5.41,z);
      if(rand()<.72)crate(x+.5,6.56,z);
      keg(x-1.08,5.41,z+.24);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    mesh.castShadow=mesh.receiveShadow=true;
    const group=new T.Group();
    if(upgrade)mesh.userData.courses=courses;
    group.add(mesh);
    return group;
  }
  const station={x:15.7,y:5.72,z:-6,foot:7.25,top:12.7,rise:1.1};
  // A headland can cover one side of the pier, especially in a small
  // cove. Walk the launch down the wharf before trying its inner face.
  function fitLaunch(site,r,boat){
    const c=Math.cos(site.angle),s=Math.sin(site.angle);
    const free=(u,v)=>{
      const x=site.x+c*u+s*v,z=site.y-s*u+c*v;
      return r.wet(x,z)&&r.altitude(x,z)<.04;
    };
    for(const sign of [-1,1])for(const z of [2,4,6,8,10]){
      const x=-22+5.2*sign;
      if(![-3.55,-2,0,2,3.55].every(d=>free(x,z+d)&&
        free(x-.96,z+d)&&free(x+.96,z+d)))continue;
      boat.berth=[x,0,z];
      boat.tie[1]=[-22+2.86*sign,3.53,z<=3?4.45:9.45];
      return true;
    }
    return false;
  }
  return {build,station,fitLaunch};
})();
