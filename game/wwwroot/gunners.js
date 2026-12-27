'use strict';
// Pose real solid parts from the joints in army_artillery. In model space
// +X is downrange, +Y is up and +Z is across the axle. One unit = 1 atlas px.
window.GloryGunners=(()=>{
  const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
  const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
  const sub=(a,b)=>add(a,b,-1),mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
  const len=a=>Math.hypot(...a),unit=a=>mul(a,1/(len(a)||1));
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const lerp=(a,b,t)=>add(a,sub(b,a),t);
  const {mannequin}=GloryUniform;

  // One dynamic mesh per battery. Rigid parts are built once per uniform.
  // Re-pose the vertex buffer only when the native animation advances.
  function create(T,gun,ready,solo=false){
    const geometry=new T.BufferGeometry();
    const mesh=new T.Mesh(geometry,new T.MeshPhongMaterial({
      vertexColors:true,side:T.DoubleSide,specular:0x1a1614,shininess:16
    }));
    // A broad sky reflection on the silhouette helps dark coats read
    // against a wooded tile without a flat outline or brightened terrain.
    mesh.material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float edge=pow(1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0),3.0);
        outgoingLight+=diffuseColor.rgb*vec3(.17,.16,.16)
          +edge*(vec3(.036,.045,.058)+.16*diffuseColor.rgb);
        #include <opaque_fragment>`);
    };
    mesh.name='crew';mesh.castShadow=mesh.receiveShadow=true;gun.add(mesh);
    const variant=parseInt(ready.name,10)%10;
    const ranker=mannequin(T,variant,false,gun.name),officer=mannequin(T,variant,true,gun.name);
    const count=solo?1:ready.layers.length-(gun.name==='rocket'?2:1);
    const capacity=count*Math.max(...[ranker,officer].map(parts=>Object.values(parts).reduce((n,p)=>n+p.xyz.length,0)+
      ['sleeve','cuff','hand','thigh','boot','foot'].reduce((n,p)=>n+parts[p].xyz.length,0)));
    const attribute=()=>new T.BufferAttribute(new Float32Array(capacity),3).setUsage(T.DynamicDrawUsage);
    const coords=attribute(),normals=attribute(),colors=attribute();
    geometry.setAttribute('position',coords);geometry.setAttribute('normal',normals);geometry.setAttribute('color',colors);
    geometry.boundingSphere=new T.Sphere(new T.Vector3(0,11,0),61);
    const xyz=coords.array,norm=normals.array,scale=gun.userData.scale;
    let offset=0;
    function place(part,p,u=X,v=Y,w=Z){
      const {xyz:points,n,color}=part;
      colors.array.set(color,offset);
      for(let i=0;i<points.length;i+=3){
        const a=points[i],b=points[i+1],c=points[i+2];
        const d=n[i],e=n[i+1],f=n[i+2];
        for(let j=0;j<3;j++){
          xyz[offset]=(p[j]+u[j]*a+v[j]*b+w[j]*c)*scale;
          norm[offset++]=u[j]*d+v[j]*e+w[j]*f;
        }
      }
    }
    function align(part,a,b,nominal,side=Z){
      const axis=sub(b,a);
      if(len(axis)<.01)return;
      const u=unit(cross(axis,Math.abs(unit(axis)[2])>.96?X:side)),w=unit(cross(u,axis));
      place(part,a,u,mul(axis,1/nominal),w);
    }
    function end(){
      geometry.setDrawRange(0,offset/3);
      for(const a of [coords,normals,colors]){
        a.clearUpdateRanges();a.addUpdateRange(0,offset);a.needsUpdate=true;
      }
    }
    return {push:gun.userData.push.grip,mesh,count,variant,ranker,officer,actors:[],coords,place,align,offset:()=>offset,begin(start=0){offset=start;if(!start)this.actors.length=0;},end};
  }
  // Use the imported keyframes, pivots, play modes and local frame offsets.
  // Coordinates from the source atlas have Y pointing down.
  function entries(lib,item,frame){
    const out=[];
    for(const layer of item.layers){
      let row=layer[0];
      for(const key of layer){if(key.key>frame)break;row=key;}
      for(const [ei,ci] of row.indices){
        const child=lib.items[ci];if(!child)continue;
        const e=lib.elements[ei],t=e.start_frame+frame-row.key;
        const tick=e.playback_mode===2?e.start_frame:e.playback_mode===1?Math.min(t,child.duration-1):t%child.duration;
        out.push({child,name:child.name,m:e.transform,tick});
      }
    }
    return out;
  }
  // Local frame numbers in the native 24 fps drill. Field pieces use the
  // 60-frame reload then finish. The mortar does both in its finish clip.
  const cycle={
    light_artillery:[[34,40,54,59],[32,38,50,59]],
    heavy_artillery:[[44,48,56,59],[38,43,53,59]],
    siege_artillery:[[20,25,37,45],[8,13,25,29]]
  };
  function ease(a,b,t){
    const f=Math.max(0,Math.min(1,(t-a)/(b-a)));
    return f*f*(3-2*f);
  }
  const contactFrame=14,releaseFrame=20;
  // The match is already raised on selection. Keep a visible air gap
  // until the actual firing clip advances, then plant the leading boot.
  function ignitionPose(team,front,root,headBase,ring){
    const t=team.tick,ready=team.item.name.endsWith('预备');
    const reach=ready?0:ease(5,contactFrame,t)*(1-ease(releaseFrame,25,t));
    const raised=ready?ease(0,8,t):1;
    const back=ready?0:ease(releaseFrame,25,t);
    const hip=add(root,[6.4,-2.4,-front*.65],reach);
    const lean=unit(lerp(unit(sub(headBase,root)),unit([9.3,19.3,-front*4.9]),reach));
    const neck=add(hip,lean,21.7);
    const yaw=front>0 ? .73 : .37,look=front>0 ? .41 : .13;
    const standby=[-1-6*back,57.4-3.5*back,front*(13.8+1.2*back)];
    const point=reach===1?ring:lerp(standby,ring,reach);
    return {hip,neck,raised,reach,point,weight:reach,
      heading:yaw+reach*(front*.28-yaw),
      look:look+reach*(-front*.67-look),nod:.11};
  }
  // Keep the lit end fixed on the projectile. The wrist must describe
  // an arc about that end, with the elbow solved after the wrist.
  function lightRound(p,shoulder,root,front){
    // Blend from a common low carry instead of reapplying the sprite's
    // two-frame hand jumps over the 3D reach.
    const idle=add(root,[11.5,-3,-front*6]);
    const axis=unit(sub(p.point,add(shoulder,[0,7.8,front*1.8])));
    const direction=unit(lerp(unit([7,-5,-front*10]),axis,p.raised));
    let hand=lerp(idle,add(p.point,axis,-13.4),p.raised);
    const span=sub(hand,shoulder);
    if(len(span)>24)hand=add(shoulder,unit(span),24);
    return {hand,end:add(hand,direction,13.4)};
  }

  // Age is measured from the first flash, after the native speed and
  // counterattack delay. The 2D effect supplies smoke, not the projectile.
  function salvoPose(gun,item,t,flip,shotAge,practice){
    const {salvo:s,scale}=gun.userData;
    const loading=practice!=null||/(推车|收好)$/.test(item.name);
    const firing=practice==null&&item.name.endsWith('捂耳朵');
    // Lift the inert rack off the rails, pause on the cradle for inspection,
    // then re-seat it. The rounds stay in the loaders' hands both ways.
    if(practice!=null)t=43-31*ease(.08,.46,practice)+31*ease(.53,.91,practice);
    const age=firing?(shotAge??(t*1000/24-1600)):-1;
    const ring=s.contacts[flip>0?1:0];
    s.spark.visible=firing&&t>=contactFrame&&age<0;
    if(s.spark.visible){
      s.spark.position.set(...mul(ring,scale));
      s.spark.scale.setScalar((t<=releaseFrame?1.17:.68)+.14*Math.sin(t*2.4));
      s.spark.rotation.z=t*.83;
    }
    const z=-flip*31.8;
    s.stand.position.z=z*scale;
    let pivot=s.home,pitch=s.angle,pose=null;
    if(loading){
      // Lift the rounds clear of the wheel before swinging them across.
      // The native clips hand off to the trough on frames 30 through 34.
      const lift=ease(12,23,t),crossing=ease(21,30,t),clearance=56.5;
      const lower=ease(26,32,t),seat=ease(30,34,t);
      const slide=6*(crossing-seat),pickup=ease(5,12,t);
      pivot=[s.home[0]+slide,s.cradle[1]+(clearance-s.cradle[1])*lift
        -(clearance-s.home[1]-3)*lower-3*seat-3*(1-pickup),z*(1-crossing)];
      pitch=s.pitch+(s.angle-s.pitch)*ease(18,28,t);
      const finish=item.duration>50?48:43;
      const weight=ease(0,7,t)*(1-ease(35,finish,t));
      if(weight>0){
        pose={pivot,lift,crossing,weight,lower,t,finish,
          axis:[Math.cos(pitch),Math.sin(pitch),0]};
      }
    }
    const angle=pitch-s.angle,c=Math.cos(angle),sn=Math.sin(angle);
    const [x,y]=s.home;
    const along=[Math.cos(s.angle),Math.sin(s.angle),0];
    s.jet.visible=false;
    s.rounds.forEach((round,i)=>{
      const elapsed=age-200*i;
      const travel=Math.max(0,Math.min(1,elapsed/188));
      const d=travel*(35+92*travel);
      if(travel>0&&travel<1){
        const heat=Math.sin(Math.PI*travel)**.55;
        const [bx,by,bz]=add(s.nozzles[i],along,d);
        s.jet.position.set(bx*scale,by*scale,bz*scale);
        s.jet.scale.set(heat,.5+heat*.5,.5+heat*.5);
        s.jet.visible=true;
      }
      round.visible=elapsed<188;
      round.rotation.z=angle;
      round.position.set((pivot[0]-c*x+sn*y+d*along[0])*scale,
        (pivot[1]-sn*x-c*y+d*along[1])*scale,pivot[2]*scale);
    });
    s.age=age;
    return pose;
  }

  // The forward loader lifts the head end. In a four-man team his
  // neighbour takes the guide sticks and lets go just before seating.
  function carryRounds(d,front,root,headBase,helper,pair){
    const {weight:w,lift,crossing,lower,t,axis,pivot}=d;
    const held=ease(5,12,t)*(1-ease(helper?27:32,helper?32:38,t));
    const dip=ease(1,12,t)*(1-lift);
    const reach=crossing*(1-ease(helper?28:34,d.finish,t));
    const sideTurn=front>0 ? .73 : .37;
    const heading=sideTurn+w*(-front*Math.PI/2-sideTurn);
    const x=helper?-16:pair?19:2;
    const gripX=helper?-24:pair?9.4:-6;
    const stage=[x+reach*2,34-11.5*dip-.5*reach,front*(46-2*dip-8*reach)];
    const hip=lerp(root,stage,w);
    const lean=.22+.42*dip+.73*reach;
    const back=[0,Math.cos(lean),-front*Math.sin(lean)];
    const neck=add(hip,unit(lerp(unit(sub(headBase,root)),back,w)),21.7);
    const feet=[1,-1].map(s=>[x+s*front*8.4,.17,front*(46.5-2.4*s)]);
    const look=front>0 ? .41 : .13;
    const grips=[1,-1].map(s=>{
      const p=add(pivot,axis,gripX+front*s*8.4);
      const head=ease(3,9,gripX+front*s*8.4);
      p[2]+=front*(4+1.54*head);
      p[1]+=.4+.9*head;
      return p;
    });
    return {hip,neck,feet,heading,look:look+w*(-front*1.56-look),
      nod:.47+.42*dip-.34*lift+.16*lower,held,grips,axis,weight:w,
      release:ease(helper?27:32,helper?32:38,t)};
  }
  function drill(gun,team,item,frame){
    const {bore}=gun.userData;
    if(!bore)return null;
    const practice=team.practice;
    if(practice==null&&!/(捂耳朵|推车|退步)$/.test(item.name)){
      GloryArtillery.elevate(gun,0);
      return null;
    }
    const mortar=gun.name==='siege_artillery',pair=team.count>2;
    const [start,push1,push2,stop]=cycle[gun.name][Number(pair)];
    const enter=mortar?(pair?-10:-5):0,leave=mortar?(practice!=null?pair?65:66:item.duration-1):98;
    const last=stop+3,clear=stop+10;
    // A dry exercise uses only the rammer's measured bore cycle. Reserve
    // most of the exercise for the two strokes, even on short mortars.
    const t=practice!=null?enter+(start-enter)*ease(.06,.37,practice)
        +(clear-start)*ease(.37,.73,practice)+(leave-clear)*ease(.73,.94,practice):
      item.name.endsWith('退步')?frame+(mortar?0:60):
      item.name.endsWith('推车')?frame:frame-item.duration;
    // Walking, lowering the barrel and bringing the sponge to the muzzle
    // overlap. It first clears the lip going out, then turns upright.
    const weight=ease(enter,start-5,t)*(1-ease(clear-2,leave,t));
    const seated=ease(start-4,start-1,t)*(1-ease(last,clear,t));
    GloryArtillery.elevate(gun,ease(enter,start-6,t)*(1-ease(last+2,leave-2,t)));
    if(weight<=0)return null;
    const mid=(push1+push2)/2;
    const depth=t<push1?-4+31*ease(start-1,push1,t):
      t<mid?27-19*ease(push1,mid,t):t<push2?8+19*ease(mid,push2,t):
      27-31*ease(push2,last,t);
    const press=(depth+4)/31;
    const {exit,axis}=bore;
    // Working distances measured along the physical barrel centreline. Both
    // hands slide on the shaft but remain outside the muzzle, even at full ram.
    const grip=32+depth*.44;
    const centre=add(exit,axis,grip-depth);
    const turn=ease(start-13,start-3,t)*(1-ease(clear-3,clear+7,t));
    const lower=ease(start-10,start-1,t)*(1-ease(last,clear,t));
    return {t,enter,leave,start,stop,clear,weight,seated,press,depth,axis,exit,centre,grip,turn,lower};
  }
  // The rammer steps around the far wheel with staggered footfalls. Once at
  // the muzzle his stance is planted and his hips follow the two strokes.
  function station(d,front,root,neck){
    const {weight:w,press,exit,turn}=d;
    const x=exit[0]+26;
    const toeZ=front*18;
    const support=[x+3-6*press,31.8+.9*(1-press),front*17.8];
    const lean=unit([-1.8-4.3*press,21,-front*(3+1.8*press)]);
    const hip=lerp(root,support,w),up=unit(lerp(unit(sub(neck,root)),lean,w));
    const chest=front>0 ? .73 : .37;
    const heading=chest+turn*(-front*1.92-chest);
    const az=front>0 ? .41 : .13;
    const look=az+turn*(-front*2.48-az);
    // Walk a short arc outside the axle. At the two ends the animation
    // rejoins the existing native approach and return without sliding.
    const lift=Math.sin(Math.PI*w);
    hip[2]+=front*lift*10;
    const feet=[1,-1].map(s=>[x+s*front*10,.26,toeZ-s*front*3.1]);
    return {hip,neck:add(hip,up,21.7),heading,look,feet,lift};
  }
  function loadingRod(d,front,hand,carryTop,carryBase){
    const {axis,lower,centre,grip,seated,weight}=d;
    const carrying=unit(add(sub(carryBase,carryTop),X,-1));
    const angle=-1.52*(1-lower)+Math.atan2(axis[1],axis[0])*lower;
    const phase=unit(lerp(carrying,[Math.cos(angle),Math.sin(angle),0],weight));
    const p=add(centre,Z,front*(1-seated)*10.2);
    const off=front*8.8;
    const c=lerp(add(hand,carrying,-off),p,weight);
    const fromTip=Math.max(1,Math.min(64,len(sub(hand,carryTop))));
    const tip=add(c,phase,-((fromTip-off)*(1-weight)+grip*weight));
    return {tip,end:add(tip,phase,65),hands:[add(c,phase,off),add(c,phase,-off)],depth:d.depth,contact:seated===1};
  }
  // A support foot travels back by exactly the distance the axle rolls.
  // During the other half of the cycle it clears the ground and passes
  // the standing leg. Feet share a half-period so neither step is a hop.
  function marchPose(m,front,root,headBase,officer,bar){
    const w=m.weight,cycle=m.street?53:59;
    const z=front*(bar?34:Math.max(Math.abs(root[2]),32.4));
    const offset=(front>0 ? .12:.36)+(root[0]>0 ? .17:0);
    const cycles=(m.stride+m.turn*z)/cycle+offset;
    const phase=cycles-Math.floor(cycles);
    const arc=Math.PI*2*phase;
    const stride=Math.cos(arc);
    const x=bar?bar[0]-21:root[0]-(officer?0:1.4);
    const swing=Math.sin(arc);
    // Bent knees carry the weight while the trail comes up. The hands
    // stay on the bar as the shoulders alternate with each planted boot.
    const effort=bar?(m.street.entryPass?1:.72):0;
    const hip=lerp(root,[x,33.18-2.4*effort-1.05*Math.cos(2*arc),z+swing*.86],w);
    const lean=unit([officer?2.65:4.9+effort*(6.9+1.15*stride),21,.44*swing]);
    const up=unit(lerp(unit(sub(headBase,root)),lean,w));
    const neck=add(hip,up,21.7);
    const heading=front>0 ? .73:.37,look=front>0 ? .41:.13;
    const feet=[phase,(phase+.5)%1].map((p,i)=>{
      const t=Math.max(0,p*2-1);
      const lift=Math.sin(Math.PI*t)**2;
      const step=cycle*(.25-p+t*t*(3-2*t));
      return {pos:[x+step,.16+6.1*lift,z+(i?-3.9:3.9)],pitch:-.41*Math.sin(2*Math.PI*t)*lift};
    });
    return {weight:w,hip,neck,feet,stride,heading:heading+w*(stride*.13-heading),
      look:look+w*(.042*stride-look),nod:.1+.034*Math.sin(2*arc)+effort*.13};
  }

  // Fold at the hips and knees beside the wheels. The carriage, feet and
  // ammunition stay put. The free arm comes up to shield the head.
  function hunker(root,headBase,front,w){
    const hip=lerp(root,[root[0]-4,18.6,root[2]+front*1.2],w);
    const up=unit(lerp(unit(sub(headBase,root)),unit([.72,.78,front*.085]),w));
    return {hip,neck:add(hip,up,21.7),weight:w,nod:.9};
  }

  function poseActor(team,lib,row,base,front,stroke,load,ring,walk){
    const {place,align}=team;
    const slots=entries(lib,row.child,row.tick);
    const role=re=>slots.find(part=>re.test(part.name));
    const coat=role(/身体|军官衣服/),officer=!!coat?.name.includes('军官');
    if(!coat)return;
    const model=officer?team.officer:team.ranker;
    const [ra,rb,rc,rd]=row.m;
    // Transform an anatomical landmark in one source part into the local
    // coordinate system of the gun. Depth comes from the stance and joint.
    function point(part,x,y,z=0){
      const [a,b,c,d,tx,ty]=part.m;
      const dx=x+part.child.pivot[0],dy=y+part.child.pivot[1];
      const u=a*dx+c*dy+tx,v=b*dx+d*dy+ty;
      return [base[0]+u*ra+v*rc,base[1]-u*rb-v*rd,base[2]+z];
    }
    function center(part,z){
      const sprite=lib.sprites.get(part.name+'.png');
      return point(part,+sprite.w*.5,+sprite.h*.5,z);
    }
    const rod=role(/棒子/),match=role(/drum2/),sword=role(/军官的剑1/),scabbard=role(/军官的剑2|刀鞘/);
    const drillPose=rod&&stroke;
    const root=point(coat,7.45,22.9),headBase=point(coat,7.45,1.2);
    // The ready formation has two identically named rocket loaders. The
    // man behind the axle holds the guide sticks when the team is doubled.
    const practice=team.practice;
    const helper=practice!=null?team.count>2&&base[0]<0:!row.name.endsWith('推车2');
    const carrier=load&&carryRounds(load,front,root,headBase,helper,team.count>2);
    // The captain raises his blade to halt, then points the men through
    // the open gap. Two-man sections have no separate officer.
    const street=walk?.street,pass=street?.entryPass,u=street?.progress;
    const order=street?(pass?ease(.02,.16,1-u)*(1-ease(.48,.77,1-u)):
      ease(.63,.76,u)*(1-ease(.81,.97,u))):0;
    const signal=!officer?0:street?order:practice!=null?ease(0,.09,practice)*(1-ease(.83,1,practice)):0;
    const pointOrder=!signal?0:street?(pass?ease(.13,.31,1-u):0):ease(.09,.2,practice)*(1-ease(.72,.81,practice));
    const firingHand=front<0?0:1;
    const duck=team.cover&&hunker(root,headBase,front,team.cover);
    const light=!duck&&ring&&match&&/(预备|捂耳朵)$/.test(team.item.name)&&ignitionPose(team,front,root,headBase,ring);
    const bar=street&&!officer&&(match||!walk.launcher&&(!rod||team.count===2))&&team.push;
    const pace=walk&&marchPose(walk,front,root,headBase,officer,bar);
    const target=duck||pace||light||carrier||(drillPose&&station(stroke,front,root,headBase));
    const weight=target?.weight??stroke?.weight??0;
    const waist=target?.hip||root,neck=target?.neck||headBase;
    const up=unit(sub(neck,waist));
    const chestAngle=target?.heading??(front>0 ? .73 : .37),flank=[-Math.sin(chestAngle),0,Math.cos(chestAngle)];
    const forward=unit(cross(up,flank)),side=unit(cross(forward,up));
    const start=team.offset();
    place(model.coat,waist,forward,up,side);
    const face=role(/脸/),neutral=(face?Math.atan2(face.m[1],face.m[0]):0)-.085;
    const nod=(duck||pace||light||carrier)?neutral+weight*(target.nod-neutral):
      target?neutral+stroke.turn*(.31-neutral):neutral;
    const c=Math.cos(nod),s=Math.sin(nod),a=target?.look??(front>0 ? .41 : .13);
    const ahead=[c*Math.cos(a),-s,c*Math.sin(a)],vertical=[s*Math.cos(a),c,s*Math.sin(a)];
    place(model.head,neck,ahead,vertical,cross(ahead,vertical));
    const actor={name:row.name,officer,waist,neck,forward,sideAxis:side,hands:[],feet:[],tools:[],start};
    if(carrier)actor.carry=carrier;
    team.actors.push(actor);
    // The imported feet share sprite names. Associate each with its shin by
    // ankle position rather than layer order, which varies between uniforms.
    // Officer 84 uses 左小脚 and 右小脚 for shins, never shoes.
    const feet=slots.filter(p=>/脚1$/.test(p.name));
    // The atlas pairs 大腿1 with the right shin in officer 84's poses.
    const shins=[role(/小腿1|右小脚/),role(/小腿2|右小腿|左小脚/)];
    const ankles=shins.map((part,i)=>part?point(part,3.2,18.4,i?-3.4:3.4):add(waist,[i?5:-4,-32,i?-3.4:3.4]));
    if(feet.length===2){
      const [a,b]=feet.map(shoe=>center(shoe,0));
      const [left,right]=ankles;
      if(len(sub(a,left))+len(sub(b,right))>len(sub(a,right))+len(sub(b,left)))feet.reverse();
    }
    for(let i=0;i<2;i++){
      const sign=i?-1:1;
      const hip=add(waist,side,sign*3.1);
      const shin=shins[i],ankle=ankles[i],shoe=feet[i];
      const sole=shoe?center(shoe,sign*3.45):ankle;
      const step=[sole[0]-1.7,Math.max(.16,sole[1]-2.4),sole[2]];
      if(pace){
        const sole=pace.feet[i].pos;
        for(let j=0;j<3;j++)step[j]+=(sole[j]-step[j])*weight;
      }else if(light){
        if(i){
          step[0]+=weight*8;
          step[1]+=Math.sin(weight*Math.PI)*2.25;
        }
      }else if(carrier){
        const plant=target.feet[i],stepUp=Math.sin(weight*Math.PI);
        for(let j=0;j<3;j++)step[j]+=(plant[j]-step[j])*weight;
        step[1]+=stepUp*(i?1.8:.85);
      }else if(duck){
        step[0]+=sign*5*weight;
        step[1]+=Math.sin(weight*Math.PI)*1.8;
      }else if(target){
        const w=stroke.weight;
        const gait=stroke.t<stroke.start?(stroke.t-stroke.enter)/(stroke.start-5-stroke.enter):
          (stroke.leave-stroke.t)/(stroke.leave-stroke.clear+2);
        const phase=Math.max(0,Math.min(1,gait))*Math.PI*(team.count===2?4:2);
        const swing=target.lift*Math.sin(phase)*sign;
        const planted=target.feet[i];
        step[0]+=(planted[0]-step[0])*w+swing*6.2;
        step[1]+=(planted[1]-step[1])*w+Math.max(0,swing)*3;
        step[2]+=(planted[2]-step[2])*w+front*target.lift*10;
      }
      const joint=add(step,Y,3.05);
      const knee=shin?point(shin,3.15,2.5,sign*3.8):add(lerp(hip,joint,.51),X,1.65);
      knee[1]=Math.max(joint[1]+6,Math.min(hip[1]-6,knee[1]));
      if(target){
        const middle=lerp(hip,joint,.5),axis=unit(sub(hip,joint));
        const reach=Math.sqrt(Math.max(1,17.65**2-len(sub(hip,joint))**2*.25));
        const bend=unit(cross(axis,cross(add(forward,side,sign*.21),axis)));
        const folded=add(middle,bend,reach);
        for(let k=0;k<3;k++)knee[k]+=(folded[k]-knee[k])*weight;
      }
      const heading=(carrier?-front*weight*Math.PI/2:drillPose?stroke.turn*(-front*1.92):0)+(.21-(pace?.weight??0)*.15)*sign;
      const toe=[Math.cos(heading),0,Math.sin(heading)];
      const across=cross(toe,Y);
      const pitch=pace?pace.feet[i].pitch*weight:0;
      const c=Math.cos(pitch),s=Math.sin(pitch);
      place(model.foot,step,add(mul(toe,c),Y,s),add(mul(Y,c),toe,-s),across);
      align(model.thigh,knee,hip,17.6);
      align(model.boot,joint,knee,18,across);
      actor.feet.push(step);
    }
    let pole,flame;
    for(let i=0;i<2;i++){
      const sign=i?-1:1;
      // Mirror the firing arm with the crew so it always faces the rail.
      const right=match&&firingHand===0?1-i:i;
      const lower=role(right?/右下|有下/:/左下/);
      const hand=role(right?/右手/:/左手|lefthand/);
      const shoulder=add(add(neck,up,-3.7),side,sign*6.97);
      const wrist=lower?point(lower,3.4,11.2,sign*7.35):add(shoulder,[3,-20,0]);
      let grip=hand?center(hand,sign*7.1):wrist;
      if(rod&&!i){
        const p=point(rod,2.5,51,sign*7.1);
        if(len(sub(grip,p))<8)grip[0]=p[0];
        grip[0]+=3.6;
      }
      if(carrier){
        const resting=add(add(shoulder,Y,-19),forward,6);
        const free=lerp(grip,resting,weight);
        grip=lerp(free,carrier.grips[i],carrier.held);
        // Withdraw above the rim before lowering either hand to the side.
        const rise=Math.sin(Math.PI*carrier.release);
        grip[1]+=rise*13;
        grip[2]+=rise*front*7;
        const reach=sub(grip,shoulder);
        if(carrier.held<1&&len(reach)>24)grip=add(shoulder,unit(reach),24);
      }else if(drillPose){
        if(!i){
          const start=point(rod,2.5,0,7.2),end=point(rod,2.5,65,7.2);
          pole=loadingRod(stroke,front,grip,start,end);
          // While walking, carry the entire rod within reach. Once seated,
          // its position is fully constrained by the bore.
          const stretch=sub(pole.hands[0],shoulder),reach=len(stretch);
          if(!pole.contact&&reach>23.85){
            const correction=mul(stretch,23.85/reach-1);
            pole.tip=add(pole.tip,correction);
            pole.end=add(pole.end,correction);
            pole.hands=pole.hands.map(p=>add(p,correction));
          }
          actor.rod=pole;
        }
        if(i){
          const carry=add(add(shoulder,forward,5),Y,-20);
          const free=lerp(grip,carry,ease(0,.55,stroke.weight));
          grip=lerp(free,pole.hands[1],ease(.55,1,stroke.weight));
        }else grip=pole.hands[0];
      }
      if(match&&right){
        grip[2]=base[2]-front*(6+Math.max(0,grip[1]-35)*.26);
        if(light){
          flame=lightRound(light,shoulder,root,front);
          grip=flame.hand;
          actor.match={hand:i,end:flame.end,contact:light.reach===1};
        }
      }else if(light){
        grip=lerp(grip,add(add(shoulder,Y,-19),forward,-6),light.reach);
      }
      if(pace){
        const swing=-sign*pace.stride;
        const tool=rod&&!i||sword&&!i||match&&right;
        const reach=tool?6.4+3.6*swing:3.7+11.3*swing;
        const fall=tool?-17.8:-19.6+3.1*swing*swing;
        const walking=add(add(add(shoulder,X,reach),Y,fall),Z,sign*(tool?2.8:1.1));
        // Push with the outside hand. Keep the other one free to
        // carry the match without crossing the moving wheel.
        const push=match?!right:bar&&(!rod||i);
        const hold=push?[team.push[0],team.push[1],bar?front*34+sign*5.6:front*team.push[2]]:walking;
        grip=lerp(grip,hold,weight);
        if(match&&right&&!flame){
          const tip=point(match,.5,0,-front*17);
          const dir=unit(lerp(unit(sub(tip,grip)),unit([.85,-.8,0]),weight));
          flame={hand:grip,end:add(grip,dir,13.4)};
        }else if(flame&&right){
          const carried=unit(lerp(unit(sub(flame.end,flame.hand)),unit([1,-.47,-front*.1]),weight));
          flame.hand=grip;flame.end=add(grip,carried,13.4);
          actor.match.end=flame.end;
        }
      }
      if(duck){
        const tool=(rod||sword)&&!i||match&&right;
        const low=add(add(shoulder,X,11),Y,-11);
        const shield=add(add(neck,up,7),side,sign*6.75);
        grip=lerp(grip,tool?low:shield,weight);
      }
      if(sword&&!i&&signal){
        const call=add(shoulder,[9+12*pointOrder,11-12*pointOrder,3.5]);
        grip=lerp(grip,call,signal);
      }
      if(!target&&grip[1]>=neck[1]-2&&Math.abs(grip[0]-neck[0])<9)grip[2]=neck[2]+sign*4.55;
      // Retain the direction of elbow bend, solving its distance so that
      // raising the match or bringing hands to the ears cannot detach a cuff.
      const raw=lower?point(lower,3.5,1,sign*8.6):lerp(shoulder,grip,.5);
      const mid=lerp(shoulder,grip,.5),dir=unit(sub(grip,shoulder));
      // The elbow drops below the forearm and trails the shoulder. A
      // vertical pole with a mirrored lateral offset also works mid-retraction.
      const down=add(add(mul(Y,-1),forward,-.53),side,sign*.32);
      let bias=match&&right?down:target?lerp(sub(raw,mid),add(mul(Y,-1),side,.65*sign),weight):sub(raw,mid);
      if(pace)bias=lerp(bias,add(mul(forward,-1),side,sign*.35),weight);
      const normal=cross(dir,cross(bias,dir));
      const bend=Math.sqrt(Math.max(.1,12.1**2-(len(sub(grip,shoulder))*.5)**2));
      const elbow=add(mid,unit(normal),bend);
      if(actor.match&&right)Object.assign(actor.match,{elbow,shoulder});
      align(model.sleeve,elbow,shoulder,11.55);
      align(model.cuff,grip,elbow,11.6);
      if(light&&right){
        const gripAxis=unit(sub(flame.end,grip)),palm=unit(cross(gripAxis,Y));
        place(model.hand,grip,palm,gripAxis,cross(palm,gripAxis));
      }else if(pole||carrier?.held>.01){
        const gripAxis=carrier?.axis??unit(sub(pole.end,pole.tip)),palm=unit(cross(gripAxis,Z));
        place(model.hand,grip,palm,gripAxis,cross(palm,gripAxis));
      }else place(model.hand,grip);
      actor.hands.push(grip);
    }
    function tool(key,base,tip,span){
      actor.tools.push({key,base,tip,span});
      align(model[key],base,tip,span);
    }
    if(pole)tool('sponge',pole.end,pole.tip,65);
    else if(rod){
      const top=point(rod,2.5,0,7.2),bottom=point(rod,2.5,65,7.2);
      const direction=unit(lerp(unit(add(sub(top,bottom),X,1)),unit([-.29,1,0]),pace?.weight??0));
      const grip=actor.hands[0],t=Math.min(63,Math.max(2,len(sub(grip,bottom))));
      const axis=duck?unit(lerp(direction,[-.97,.22,front*.05],weight)):direction;
      tool('sponge',add(grip,axis,-t),add(grip,axis,65-t),65);
    }
    if(flame)tool('match',flame.hand,flame.end,12.8);
    else if(match){
      const grip=actor.hands[firingHand],tip=point(match,.5,0,-front*17);
      tool('match',grip,add(grip,unit(sub(tip,grip)),13.4),12.8);
    }
    if(scabbard){
      const belt=add(waist,side,6);
      tool('sheath',belt,add(belt,[-12,-25,1.25]),27);
    }
    if(sword){
      const grip=actor.hands[0],tip=point(sword,1,30,10);
      // The raised blade clears the visor in the third dimension.
      if(tip[1]>grip[1]+14){tip[0]+=4;tip[2]+=5;}
      const swordAxis=unit(lerp(unit(sub(tip,grip)),unit(duck?[1,-.25,.1]:[.76,-.8,.06]),duck?weight:pace?.weight??0));
      const command=signal?unit(lerp(swordAxis,unit([.16+.84*pointOrder,1-1.14*pointOrder,.08]),signal)):swordAxis;
      const end=add(grip,command,30);
      tool('sword',grip,end,29);
      actor.sword=end;
    }
  }
  function update(T,gun,lib,ready,item,tick,flip,shotAge,march,struck=-1,cover=0,practice=null,blast=false,street=false){
    if(!ready||!item)return false;
    if(practice!=null){
      // Lower the match during practice. Never enter the live ignition
      // clip, even if a selected battery is holding its first attack pose.
      const hold=item.name.endsWith('捂耳朵')?ready.duration-1:tick;
      tick=hold*(1-ease(0,.16,practice)+ease(.83,1,practice));
      item=ready;
    }
    const team=gun.userData.team??=create(T,gun,ready);
    const frame=Math.min(item.duration-1,Math.max(0,Math.floor(tick)));
    const rockets=gun.userData.salvo;
    const ring=rockets?.contacts[flip>0?1:0];
    const previousAge=rockets?.age;
    const load=rockets&&salvoPose(gun,item,frame,flip,shotAge,practice);
    const walk=march?.weight>0?march:null;
    // A carbine round knocks down the last loader. The gun captain and
    // the man with the match keep their original counter-battery timing.
    const down=blast?Math.min(.74,Math.max(0,struck)/.66)*(1-ease(1.02,1.68,struck)):
      Math.min(.78,Math.max(0,struck)/.79)*(1-ease(.91,1.78,struck));
    if(!walk&&!team.walking&&team.street===street&&team.practice===practice&&team.item===item&&team.tick===frame&&team.flip===flip&&team.down===down&&team.cover===cover)
      return previousAge!==rockets?.age;
    team.down=down;team.cover=cover;team.practice=practice;team.street=street;
    team.walking=!!walk;
    team.flip=flip;
    team.item=item;team.tick=frame;team.begin();
    // The mortar's normal reload starts in the last attack frames.
    // No rammer may step out in front of the gun at a closed barricade.
    const stroke=street?null:drill(gun,team,item,frame);
    const layers=entries(lib,item,frame);
    const pivot=layers.findIndex(r=>/^\d+炮(击|\d+)$/.test(r.name));
    const origin=gun.name==='rocket'?18:gun.name==='siege_artillery'?-13:-10;
    const center=layers[pivot].m[4]+origin;
    let last=0;
    for(const [i,row] of layers.entries()){
      if(i===pivot||row.child.kind||/火箭|炮击|炮\d+$/.test(row.name))continue;
      const front=(i<pivot?1:-1)*flip,x=row.m[4]-center;
      const depth=rockets?(i>pivot?46:30):Math.abs(x)<35?30:21;
      const z=front*depth+(row.m[5]-(i<pivot?27:5))*.3*flip;
      last=team.offset();
      poseActor(team,lib,row,[x,.27,z],front,stroke,i>pivot?load:null,ring,walk);
    }
    if(down&&last){
      if(blast&&typeof blast==='object')blast.blastGunner??=stationKey(team,team.actors.at(-1));
      scatter(T,gun,{kind:blast?'shell':'shot'},down,-1,0,last);
    }
    team.end();
    return true;
  }
  // The native team is one vertex buffer. Hide just the struck man and
  // retain his original coordinates so a cancelled attack restores the
  // exact pose without disturbing the other men's reload or the barrel.
  function release(team){
    const body=team.bayonet;
    if(!body)return;
    if(body.version===team.coords.version){
      team.coords.array.set(body.original,body.start);
      team.coords.needsUpdate=true;
    }
    body.mesh.removeFromParent();
    body.mesh.geometry.dispose();body.mesh.material.dispose();
    team.bayonet=null;
  }
  // Several native clips swap the officer and the man with the match
  // in draw order. Track their posts on either side of the axle instead.
  function stationKey(team,actor){
    const [x,,z]=actor.waist;
    return Math.sign(z)*(team.actors.some(a=>a.waist[2]*z>0&&a.waist[0]<x)?2:1);
  }
  function bayonet(T,gun,fire,time){
    const team=gun.userData.team;
    if(!team?.actors.length)return false;
    const a=fire?.assault;
    const age=a?(time-fire.started)*fire.speed*.001-a.impact:Infinity;
    const withdraw=age-(a?.finish||0);
    if(team.bayonet&&(team.bayonet.fire!==fire||age<0||withdraw>=2))release(team);
    if(!a||withdraw>=2)return true;
    const scale=gun.userData.scale;
    if(a.gunner==null||age<-.30){
      const point=a.point??{x:a.origin.x,z:a.origin.y};
      let nearest=Infinity;
      for(const [i,actor] of team.actors.entries()){
        if(a.blastGunner===stationKey(team,actor)&&team.actors.length>1)continue;
        const chest=lerp(actor.waist,actor.neck,.57);
        const p=team.mesh.localToWorld(new T.Vector3(...chest).multiplyScalar(scale));
        const r=Math.hypot(p.x-point.x,p.z-point.z);
        if(r>=nearest)continue;
        nearest=r;a.gunner=i;a.gunnerPost=stationKey(team,actor);
        a.victim={x:p.x,y:p.y,z:p.z};
      }
    }else{
      const i=team.actors.findIndex(actor=>stationKey(team,actor)===a.gunnerPost);
      if(i>=0)a.gunner=i;
    }
    // A wiped-out battery uses the usual complete wreck and crew scatter.
    if(age<0||!a.casualty)return true;
    const actor=team.actors[a.gunner];
    if(!actor)return true;
    let body=team.bayonet;
    if(!body){
      body=team.bayonet=create(T,gun,team.item,true);
      body.fire=fire;
      body.mesh.name='bayonet-gunner';body.mesh.matrixAutoUpdate=false;
      body.mesh.material.transparent=true;
      gun.updateMatrix();team.mesh.updateMatrix();
      body.anchor=gun.matrix.clone().multiply(team.mesh.matrix);
    }
    body.index=a.gunner;
    const {mesh}=body;
    // A keyed firing frame may change the number of vertices occupied
    // by a tool. Recalculate the one range on each new crew pose.
    const end=team.actors[body.index+1]?.start??team.offset();
    if(body.version!==team.coords.version){
      body.start=actor.start;
      body.original=team.coords.array.slice(actor.start,end);
      team.coords.array.fill(0,actor.start,end);
      team.coords.needsUpdate=true;body.version=team.coords.version;
    }
    const replacing=withdraw>=1.68;
    if(!body.struck||replacing){
      body.actors[0]=actor;
      const dest=mesh.geometry,source=team.mesh.geometry;
      dest.setDrawRange(0,body.original.length/3);
      for(const key of ['position','normal','color']){
        const attr=dest.attributes[key];
        attr.array.set(key==='position'?body.original:source.attributes[key].array.subarray(body.start,end));
        attr.needsUpdate=true;
      }
    }
    if(!replacing){
      // The casualty stays planted even while the carriage finishes
      // recoiling. Reuse the same articulated fall as a fatal sword hit.
      const progress=Math.min(1,age/.67);
      if(body.progress!==progress){
        scatter(T,gun,{kind:'blade'},progress*.74,-1,0,0,body);
        body.progress=progress;
        if(a.finish&&progress===1){
          // Anchor the downward stroke on the settled tunic, independent
          // of the living gun crew and any later recoil of the carriage.
          const {waist,neck}=body.actors[0];
          const p=new T.Vector3(...lerp(waist,neck,.49));
          p.y+=5.4;
          a.ground=p.multiplyScalar(scale).applyMatrix4(body.anchor);
        }
      }
      gun.updateMatrix();
      mesh.matrix.copy(gun.matrix).invert().multiply(body.anchor);
    }else{
      team.mesh.updateMatrix();mesh.matrix.copy(team.mesh.matrix);
    }
    mesh.matrixWorldNeedsUpdate=true;
    const alpha=replacing?ease(1.68,2,withdraw):1-ease(1.36,1.68,withdraw);
    mesh.material.opacity=alpha;mesh.castShadow=alpha>.53;
    mesh.material.depthWrite=alpha>.98;mesh.visible=alpha>.001;
    return true;
  }
  // A fatal blow interrupts the current drill, not an invented idle pose.
  // Save joints and implement end points once; animate each gunner on a
  // separate clock so the men release the equipment in staggered order.
  function scatter(T,gun,hit,t,dx,dz,tail=0,team=gun.userData.team){
    if(!team)return;
    const {kind,seed=0}=hit;
    const shell=kind==='shell',burn=kind==='fire',blade=kind==='blade',spent=kind==='attrition';
    const basis=(x,y,z)=>new T.Quaternion().setFromRotationMatrix(
      new T.Matrix4().makeBasis(...[x,y,z].map(p=>new T.Vector3(...p))));
    // A temporary hit replaces only the loader's vertices in this frame.
    // Never cache that partial pose as the start of a later fatal hit.
    let struck=tail?null:team.struck;
    if(!struck){
      const count=tail?team.offset():team.mesh.geometry.drawRange.count*3;
      const actors=(tail?[team.actors.pop()]:team.actors).map((a,i)=>{
        const side=Math.sign(a.waist[2])||1;
        const v=(seed+i*.61803399)%1;
        // The carriage shields the opposite file. Fall away from the
        // axle, taking the horizontal component of the incoming blow.
        const lane=Math.sign(a.waist[0])||1;
        const heading=unit([.53*lane+(spent? .51:dx*.67),0,
          side*(.81+Math.min(.36,side*dz*.54)+.19*v)]);
        const axis=unit(add(heading,Y,.018));
        const across=unit(cross(axis,Y));
        const face=unit(add(cross(across,axis),across,(v-.5)*1.12));
        const up=unit(sub(a.neck,a.waist));
        return {...a,side,v,heading,across,start:basis(a.forward,up,a.sideAxis),
          end:basis(face,axis,cross(face,axis))};
      });
      const keep=!tail||t<.095;
      struck={actors,positions:keep&&team.coords.array.slice(tail,count),
        normals:keep&&team.mesh.geometry.attributes.normal.array.slice(tail,count)};
      if(!tail)team.struck=struck;
    }
    const {actors,positions,normals}=struck;
    team.begin(tail);
    for(const a of actors){
      const {officer,heading,across,v,side}=a;
      const model=officer?team.officer:team.ranker;
      const wait=v*(shell? .065:burn? .188:.137);
      const p=Math.max(0,(t-wait)/(1-wait));
      const start=team.offset();
      const drop=ease(shell? .015:spent? .19:.11,shell? .485:.656,p);
      const knees=ease(spent?0:.044,spent? .38:.32,p);
      const roll=ease(shell? .03:spent? .28:.18,shell? .5:.653,p);
      const impulse=ease(0,.118,p)*(1-ease(.118,.37,p));
      const arc=shell?9.3*Math.sin(Math.PI*drop):0;
      const settle=4*drop*(1-drop);
      const lurch=(shell?14:burn?9.2:blade?11.4:spent?1.4:4.6)*(.71+v*.34);
      const hip=add(a.waist,heading,lurch*drop+impulse*(spent?0:2.4));
      hip[1]=a.waist[1]+(7.9-a.waist[1])*drop+arc+4.1*settle-
        (shell?0:spent?16:blade?8:11)*knees*(1-drop);
      const angle=roll+impulse*(spent?-.021:burn? .028:.115);
      const rot=a.start.clone().slerp(a.end,angle);
      const axis=u=>new T.Vector3(...u).applyQuaternion(rot).toArray();
      const front=axis(X),up=axis(Y),flank=axis(Z);
      const neck=add(hip,up,21.7);
      const actor={name:a.name,officer,waist:hip,neck,forward:front,sideAxis:flank,hands:[],feet:[],tools:[]};
      team.actors.push(actor);
      team.place(model.coat,hip,front,up,flank);
      const chin=unit(add(front,up,-.18-.3*knees*(1-roll)));
      team.place(model.head,neck,chin,cross(flank,chin),flank);
      // The boots stay planted through the first recoil, then drag as
      // the hips settle. Solve both knees with fixed thigh/shin lengths.
      for(const [i,foot] of a.feet.entries()){
        const s=i?-1:1;
        const h=add(hip,flank,s*3.1);
        const slip=ease(shell? .07:.23,shell? .574:.714,p);
        const leg=add(add(h,heading,-(i?27.1:32.9)),across,s*(3.6+v*2.4));
        // Bend the knees along the trail instead of letting the boots
        // slide underneath the axle or protrude through the carriage.
        const margin=Math.max(24,Math.abs(a.waist[2])-5);
        if(leg[2]*side<margin){
          leg[2]=side*margin;
          leg[0]+=(a.waist[0]<0?1:-1)*(i?10:16);
        }
        leg[1]=4.2+arc*.72;
        let ankle=lerp(add(foot,Y,3.05),leg,slip);
        const axis=sub(ankle,h);
        if(len(axis)>35.1)ankle=add(h,unit(axis),35.1);
        const pole=unit(add(front,flank,s*(.15+roll*.55)));
        const knee=bend(h,ankle,pole,17.65);
        knee[1]=Math.max(4.2,knee[1]);
        const toe=unit(lerp([1,0,s*.21],add(front,flank,s*.54),slip));
        const shift=unit(cross(toe,unit(sub(knee,ankle))));
        const vertical=unit(cross(shift,toe));
        actor.feet.push(add(ankle,vertical,-3.05));
        team.place(model.foot,actor.feet[i],toe,vertical,shift);
        team.align(model.thigh,knee,h,17.6);
        team.align(model.boot,ankle,knee,18,shift);
      }
      for(const [i,grip] of a.hands.entries()){
        const s=i?-1:1,shoulder=add(add(neck,up,-3.7),flank,s*6.97);
        const brace=burn?add(add(neck,flank,s*6.42),front,10):
          shell?add(add(shoulder,up,12),flank,s*17):
          add(add(shoulder,front,blade?15:9),up,-13);
        const arm=ease(.02,.245,p);
        const spread=add(add(shoulder,up,s*(3.3+v*6)),flank,s*(13+v*5));
        spread[1]=3.9;
        let wrist=lerp(lerp(grip,brace,arm),spread,ease(shell? .132:.265,.655,p));
        if(len(sub(wrist,shoulder))>23.1)wrist=add(shoulder,unit(sub(wrist,shoulder)),23.1);
        const pole=unit(add(mul(up,-1),flank,.33*s));
        const elbow=bend(shoulder,wrist,pole,11.67);
        elbow[1]=Math.max(3.15,elbow[1]);
        team.align(model.sleeve,elbow,shoulder,11.55);
        team.align(model.cuff,wrist,elbow,11.6);
        actor.hands.push(wrist);
        team.place(model.hand,wrist,front,up,flank);
      }
      for(const {key,base,tip,span} of a.tools){
        if(tail&&key==='sponge'){
          // He retains the rammer as he rolls onto his side. Keep the
          // low end clear of the ground while the free hand braces him.
          const grip=actor.hands[0],at=Math.min(span,len(sub(base,a.hands[0])));
          const dir=unit(lerp(unit(sub(tip,base)),[1,0,side*.24],ease(.06,.59,p)));
          const y=Math.sign(dir[1])*Math.min(Math.abs(dir[1]),Math.max(0,grip[1]-2)/Math.max(1,dir[1]>0?at:span-at));
          const axis=add(mul(unit([dir[0],0,dir[2]]),Math.sqrt(1-y*y)),Y,y);
          const start=add(grip,axis,-at),end=add(start,axis,span);
          actor.tools.push({key,base:start,tip:end,span});
          team.align(model[key],start,end,span);
        }else if(key==='sheath'){
          const belt=add(hip,flank,6);
          // The scabbard pivots at the belt once its tip hits the ground.
          const dir=unit(add(add(mul(up,-25),flank,3),front,-9*(1-roll)));
          const y=Math.max(3.2-belt[1],dir[1]*span);
          const flat=unit([dir[0],0,dir[2]]);
          const tip=add(add(belt,flat,Math.sqrt(Math.max(0,span*span-y*y))),Y,y);
          team.align(model.sheath,belt,tip,span);
        }else{
          // A dropped rammer tumbles about its centre of mass and rests
          // along the ground. Prevent either end from passing through it.
          const f=ease(.04,.49,p),center=lerp(base,tip,.5);
          const resting=add(add(a.waist,Z,side*21),X,(v-.3)*21);
          const point=lerp(center,resting,f);
          const axis=unit(lerp(unit(sub(tip,base)),across,f));
          const half=span*.5;
          point[1]=Math.max(Math.abs(axis[1])*half+1.7,
            center[1]*(1-f)+arc*.62+1.35*f);
          team.align(model[key],add(point,axis,-half),add(point,axis,half),span);
        }
      }
      // Blend out of the native firing keyframe, including its exact hand
      // and foot angles, before the independent fall takes over.
      const blend=ease(0,.095,p);
      if(blend<1){
        const xyz=team.coords.array,n=team.mesh.geometry.attributes.normal.array;
        for(let i=start;i<team.offset();i++){
          const j=i-tail;
          xyz[i]=positions[j]+(xyz[i]-positions[j])*blend;
          n[i]=normals[j]+(n[i]-normals[j])*blend;
        }
      }
    }
    if(!tail)team.end();
  }
  function bend(a,b,pole,span){
    const axis=unit(sub(b,a));
    const r=Math.sqrt(Math.max(.01,span*span-len(sub(b,a))**2/4));
    return add(lerp(a,b,.5),unit(cross(axis,cross(pole,axis))),r);
  }
  return {update,scatter,bayonet,release};
})();
