'use strict';
// One timber frontage. The derrick slews onto the top deck only when its
// sling is above the railing. All transforms depend on the same clock.
window.GloryUpgradeRig=function(T,{width,height,hoist=true,pace=1}){
  const root=new T.Group(),ink=new T.Color(),pi=Math.PI;
  const oak=0x90633f,bark=0x6f4c32,pine=0xae8053,ash=0xc49c69,
    iron=0x414343,cord=0x6c543b,hemp=0xc1a16f;
  const turns=Math.max(2,Math.round(height/3.7)),pitch=height/turns;
  const bays=Math.max(2,Math.round(width/4.45)),span=width/bays;
  const xyz=[],rgb=[];
  function finish(parent){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.computeVertexNormals();
    const m=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true}));
    m.castShadow=m.receiveShadow=true;
    parent.add(m);xyz.length=rgb.length=0;
    return m;
  }
  // A common prism builder keeps the scaffold a single draw. Four faces
  // produce square timbers. Wheel hubs and lashings use a round section.
  function beam(paint,a,b,w,n=4,d=w){
    const start=new T.Vector3(...a),end=new T.Vector3(...b);
    const axis=end.clone().sub(start).normalize();
    const side=new T.Vector3(0,Math.abs(axis.y)>.96?0:1,Math.abs(axis.y)>.96?1:0);
    const u=side.cross(axis).normalize(),v=axis.clone().cross(u);
    const base=[],tip=[],r=n===4?Math.SQRT1_2:.5;
    for(let j=0;j<n;j++){
      const theta=(j+.5)*2*pi/n;
      const off=u.clone().multiplyScalar(w*r*Math.cos(theta)).addScaledVector(v,d*r*Math.sin(theta));
      base.push(start.clone().add(off));tip.push(end.clone().add(off));
    }
    ink.setHex(paint);
    function tri(i,j,k){
      for(const p of [i,j,k]){
        xyz.push(p.x,p.y,p.z);rgb.push(ink.r,ink.g,ink.b);
      }
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      tri(base[i],base[j],tip[j]);tri(tip[j],tip[i],base[i]);
      if(i>0&&j){
        tri(base[0],base[j],base[i]);tri(tip[0],tip[i],tip[j]);
      }
    }
  }
  const horizontal=(color,x1,x2,y,z,depth,h)=>beam(color,[x1,y,z],[x2,y,z],depth,4,h);
  const end=width/2;
  const steps=[];
  function mark(p){steps.push([p,xyz.length/3]);}
  for(let row=0;row<turns;row++){
    const y=row*pitch,h=y+pitch;
    const joint=(fraction)=>mark((row+fraction)/turns);
    for(let i=0;i<=bays;i++){
      const x=i*span-end;
      for(const z of [.11,1.21]){
        if(!row)beam(bark,[x,0,z],[x,.17,z],.43);
        beam((i+row)%2?oak:bark,[x,y,z],[x,h,z],.192);
        beam(hemp,[x,h-.58,z],[x,h-.36,z],.287,7);
      }
      beam(bark,[x,h-.25,-.07],[x,h-.25,1.43],.21);
      joint(.035+.27*i/bays);
    }
    for(const z of [.1,1.22])horizontal(oak,-end-.21,end+.21,h-.44,z,.22,.23);
    joint(.36);
    for(let i=0;i<bays;i++){
      const l=i*span-end,r=l+span;
      const a=(row+i)%2?l:r,b=a===l?r:l;
      beam(pine,[a,y+.09,1.35],[b,h-.45,1.35],.147);
      if(!i||i===bays-1)beam(oak,[b,y+.1,1.48],[a,h-.46,1.48],.123);
      joint(.39+.24*(i+1)/bays);
    }
    // The leftmost bay carries a ladder and the top deck has a landing
    // gap on the right for the returning sling.
    const lx=-end+.34;
    for(const s of [0,.73])beam(oak,[lx+s,y,1.74],[lx+s+.92,h,1.58],.10);
    const rungs=Math.floor(pitch/.44);
    for(let k=1;k<=rungs;k++){
      const f=k/(rungs+1),x=lx+f*.92;
      horizontal(ash,x,x+.73,y+f*pitch,1.74-.16*f,.092,.081);
    }
    joint(.69);
    for(let j=0;j<3;j++){
      horizontal([pine,ash,oak][j],-end-.19,end+.19,h-.067,.21+j*.444,.419,.134);
      joint(.72+j*.078);
    }
    if(row===turns-1){
      const last=hoist?Math.floor(bays/2):bays;
      for(let i=0;i<=last;i++){
        const x=i*span-end;
        beam(bark,[x,h,1.21],[x,h+1.1,1.21],.14);
        if(i)beam(hemp,[x-span,h+1,1.21],[x,h+1,1.21],.068);
      }
    }
    joint(.98);
  }
  const frame=finish(root);
  let mast,wheel,line,sling,bricks,firstBrick;
  const arm=4.15,top=3.65,drum=.69,hook=1.87;
  if(hoist){
    mast=new T.Group();mast.position.set(-1.8,height,.7);root.add(mast);
    beam(bark,[0,0,0],[0,4.08,0],.395);
    for(const y of [.21,1.17,3.33,3.94])beam(iron,[0,y,0],[0,y+.13,0],.47);
    horizontal(oak,-.78,arm+.26,top-.24,0,.31,.31);
    beam(pine,[.06,.81,0],[3.23,top-.33,0],.241);
    for(const x of [0,arm]){
      beam(iron,[x,top,-.2],[x,top,.2],.55,10);
      beam(ash,[x,top,-.215],[x,top,.215],.3,8);
    }
    beam(cord,[0,top+.25,0],[arm,top+.25,0],.073);
    beam(cord,[-.25,top,0],[-drum,1.04,0],.073);
    beam(iron,[0,1.07,-.63],[0,1.07,.82],.161,8);
    finish(mast);
    beam(oak,[0,0,-.42],[0,0,.42],drum*2,12);
    for(let i=0;i<8;i++){
      const a=i*pi/4,b=a+pi/4;
      const p=t=>[.88*Math.cos(t),.88*Math.sin(t),.49];
      beam(bark,p(a),p(b),.102);
      beam(pine,[0,0,.49],p(a),.086);
    }
    beam(iron,[0,0,.45],[0,0,.6],.28,8);
    beam(ash,[.81,0,.47],[.81,0,.81],.117);
    wheel=finish(mast);wheel.position.set(0,1.07,0);
    // Unit drop from the crown block. Scale only this taut fall, never
    // the four slings under the hook or the masonry on the carrier.
    beam(cord,[0,0,0],[0,-1,0],.088);
    line=finish(mast);line.position.set(arm,top,0);
    horizontal(bark,-.96,.96,.1,0,.74,.20);
    for(const side of [-1,1]){
      const x=side*.84;
      beam(ash,[x,.22,-.43],[x,.22,.43],.116);
      for(const z of [-.365,.365]){
        beam(cord,[x,.19,z],[0,hook,0],.051);
      }
      horizontal(pine,-.89,.89,.4,side*.35,.067,.18);
    }
    firstBrick=xyz.length;
    for(let j=0;j<3;j++){
      for(let i=0;i<3;i++){
        horizontal([0xa95237,0xba7654,0x964d3a][(j+i)%3],-.705+.475*i,-.25+.475*i,.33+j*.217,0,.602,.204);
      }
    }
    bricks=new Float32Array(xyz.slice(firstBrick));
    beam(iron,[0,hook,-.107],[0,hook,.107],.274,8);
    sling=finish(mast);
  }
  // The carpenter stands behind the front guard rope. The bind pose is
  // the instant of impact: the hammer face rests on the left corner post.
  function carpenter(){
    const linen=0xd5c7aa,vest=0x685044,skin=0xb47950,lace=0xe6d9bd,
      leather=0x402e25,breeches=0x414040,hat=0x493f33;
    const parts=[];
    function joint(x,y){
      const begin=xyz.length/3,m=new T.Matrix4();
      parts.push({begin,m});
      return (a,parent)=>{
        const c=Math.cos(a),s=Math.sin(a);
        m.makeRotationZ(a).setPosition(x-c*x+s*y,y-s*x-c*y,0);
        if(parent)m.premultiply(parent);
        return m;
      };
    }
    const legs=[];
    for(const sign of [-1,1]){
      const ankle=-.142*sign,z=.146*sign;
      legs.push([xyz.length/3,sign]);
      beam(leather,[ankle-.196,.057,z],[ankle+.083,.057,z],.14,4,.114);
      beam(0xa89b81,[ankle,.101,z],[ankle-.054,.52,z],.126,7);
      beam(leather,[ankle,.096,z],[ankle-.013,.204,z],.155,7);
      beam(breeches,[ankle-.054,.454,z],[-.062*sign,.892,.1*sign],.211,8);
      beam(0x302e2c,[ankle-.045,.431,z],[ankle-.049,.51,z],.175,7);
    }
    beam(breeches,[0,.785,0],[0,.986,0],.298,8,.416);
    const waist=joint(0,.92);
    beam(linen,[0,.93,0],[-.128,1.462,0],.267,8,.366);
    beam(vest,[0,.949,0],[-.115,1.404,0],.298,8,.403);
    beam(leather,[0,.953,0],[-.012,1.026,0],.31,8,.422);
    beam(0x936141,[.014,.85,.22],[.014,1.011,.22],.127,4,.174);
    beam(0x934932,[-.135,1.439,0],[-.15,1.518,0],.226,7);
    beam(skin,[-.203,1.514,0],[-.181,1.744,0],.232,8);
    beam(0x613a2b,[-.119,1.576,0],[-.119,1.737,0],.151,8,.231);
    for(const side of [-1,1]){
      beam(skin,[-.179,1.587,.112*side],[-.179,1.648,.112*side],.044,6);
      beam(leather,[-.292,1.645,.055*side],[-.286,1.637,.067*side],.018);
    }
    beam(skin,[-.283,1.626,0],[-.336,1.605,0],.052,5);
    beam(hat,[-.19,1.697,0],[-.198,1.729,0],.534,12,.448);
    beam(hat,[-.198,1.72,0],[-.224,1.853,0],.296,9);
    beam(0x292923,[-.201,1.73,0],[-.211,1.777,0],.31,9);
    beam(linen,[-.122,1.407,-.176],[-.283,1.115,-.219],.175,7);
    beam(skin,[-.283,1.115,-.219],[-.145,.993,-.157],.106,7);
    beam(leather,[-.18,1.026,-.147],[-.101,.977,-.167],.128,7);
    const shoulder=joint(-.125,1.417);
    beam(linen,[-.125,1.417,.17],[-.325,1.155,.326],.184,8);
    beam(lace,[-.261,1.24,.274],[-.304,1.184,.315],.198,8);
    const elbow=joint(-.325,1.155);
    beam(skin,[-.325,1.155,.326],[-.586,1.204,.364],.113,7);
    const wrist=joint(-.586,1.204);
    beam(leather,[-.565,1.2,.364],[-.695,1.207,.37],.127,7);
    horizontal(pine,-.984,-.504,1.207,.37,.062,.064);
    beam(iron,[-.95,1.10,.37],[-.95,1.326,.37],.113);
    beam(0x888886,[-.95,1.10,.37],[-.95,1.13,.37],.134);

    // Skin one merged mesh. All limb transforms start in the same pose,
    // so reversing the construction timeline also reverses each stroke.
    const worker=finish(root),g=worker.geometry;
    const {position,normal}=g.attributes,bind=position.clone(),norm=normal.clone();
    position.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage);
    const v=new T.Vector3();
    g.computeBoundingSphere();g.boundingSphere.radius+=.82;
    worker.name='scaffold carpenter';
    return t=>{
      worker.visible=t>.176&&t<.853;
      if(!worker.visible)return;
      const enter=Math.min((t-.176)/.072,(.853-t)/.072,1);
      // Climb over the last two rungs before stepping onto the platform.
      const climb=1-ease(enter*2);
      worker.material.transparent=climb>0;
      worker.material.opacity=1-climb;
      worker.material.depthWrite=!worker.material.transparent;
      const stride=ease(enter),span=.48*(1-stride);
      worker.position.set(-end+.95+span,height-1.19*climb,.84+.93*climb);
      for(const [j,[start,sign]] of legs.entries()){
        const until=j?parts[0].begin:legs[1][0],p=ease(enter*1.6-(sign<0?.6:0));
        for(let k=start;k<until;k++){
          const y=bind.getY(k),weight=1-ease((y-.17)/.69);
          position.setXYZ(k,bind.getX(k)+(.48*(1-p)-span)*weight,
            y+.108*Math.sin(p*pi)*weight,bind.getZ(k));
        }
      }
      const phase=(Math.max(0,t-.248)*pace/.107)%1;
      const back=enter<1?.51*(1-stride):phase<.62?ease(phase/.62):1-ease((phase-.62)/.33);
      const chest=waist(-.089*back);
      const sleeve=shoulder(-.17*back,chest);
      const arm=elbow(-.712*back,sleeve);
      wrist(-.278*back,arm);
      for(const [i,{begin,m}] of parts.entries()){
        const stop=parts[i+1]?.begin??bind.count;
        for(let k=begin;k<stop;k++){
          v.fromBufferAttribute(bind,k).applyMatrix4(m).toArray(position.array,k*3);
          v.fromBufferAttribute(norm,k).transformDirection(m).toArray(normal.array,k*3);
        }
      }
      position.needsUpdate=normal.needsUpdate=true;
    };
  }
  const work=carpenter();
  function ease(x){
    x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);
  }
  // The mason loads the pallet below and unloads on the deck. Only the
  // brick vertices move relative to the sling, never its rails or ropes.
  let previous=1;
  function payload(load){
    if(!hoist||previous===load)return;
    previous=load;
    const attr=sling.geometry.attributes.position;
    for(let i=1;i<bricks.length;i+=3)attr.array[firstBrick+i]=.194+(bricks[i]-.194)*load;
    attr.needsUpdate=true;
  }
  function position(lift,sweep){
    mast.rotation.y=-.37*(1-sweep);
    sling.position.set(arm,lift-height,0);
    wheel.rotation.z=lift/drum;
    line.scale.y=top-hook-sling.position.y;
  }
  function seek(t){
    payload(1);
    root.visible=t>0&&t<1;
    if(!root.visible)return;
    const f=Math.min(t/.178,(1-t)/.146,1);
    let count=0;
    for(const [start,n] of steps){
      if(start>f)break;
      count=n;
    }
    frame.geometry.setDrawRange(0,count);
    work(t);
    if(!hoist)return;
    mast.visible=t>.181&&t<.856;
    mast.scale.setScalar(Math.max(.001,ease(Math.min((t-.181)/.048,(.856-t)/.044))));
    const sweep=ease((t-.607)/.128),land=ease((t-.735)/.054);
    const lift=(height+1.24)*ease((t-.238)/.367)-1.24*land;
    position(lift,sweep);
  }
  // Hold the finished scaffold in place between turns. The carpenter
  // and winch cycle without replaying assembly, demolition or completion.
  function cycle(clock,index){
    const swing=(clock*(1.22+.032*index)+index*.37)%1;
    work(.248+.107*swing/pace);
    if(!hoist)return;
    const q=(clock/5.8+index*.183)%1;
    const bell=(a,b,c,d)=>ease((q-a)/(b-a))*ease((d-q)/(d-c));
    const lift=(height+1.24)*bell(.322,.48,.73,.918)-1.24*bell(.55,.581,.64,.67);
    position(lift,bell(.48,.55,.67,.73));
    payload(bell(.266,.328,.576,.633));
  }
  seek(0);
  return {root,seek,cycle};
};
