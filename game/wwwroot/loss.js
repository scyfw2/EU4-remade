'use strict';
// A loss is a presentation record only. It is created at the resolved hit,
// then shared by the formation, its scenery and the short-lived debris.
window.GloryLoss=(()=>{
  const tau=2*Math.PI;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
  const unitType=u=>u?.profile?.split('.').at(-2);
  function cause(victim,source,profile,cell){
    if(!source)return victim.burning||cell.environment?'fire':'attrition';
    const weapon=profile?.stats?.weapon,name=unitType(source);
    if(name==='rocket'||weapon==='rocket')return 'fire';
    if(weapon==='cannon'||profile?.aircraftFire==='bomb'||
       victim.category==='fort'&&['grenadier','guards'].includes(name))return 'shell';
    if(weapon==='cold')return 'blade';
    if(weapon)return 'ball';
    if(source.category==='naval'||source.category==='artillery'||
      source.category==='fort'&&name!=='small_fortress')return 'shell';
    return ['light_cavalry','heavy_cavalry'].includes(name)?'blade':'ball';
  }

  function begin(st,id,source,profile,speed,started){
    const victim=st.units.find(u=>u.id===id);
    if(!victim)return {started,duration:500/speed};
    const cell=st.cells[victim.cell],kind=cause(victim,source,profile,cell);
    const car=unitType(victim)==='armored_car';
    const family=victim.category==='fort'?'fort':cell.sea?'ship':car?'armor':victim.category;
    const ms=family==='ship'?2480:family==='fort'?2180:family==='infantry'?1650:1850;
    // Do not derive the push direction from the camera, sprite flip, or
    // rider's contact position (the latter can coincide with the victim).
    const p=Ew4Battlefield.point(victim.cell,st.width);
    const q=source&&Ew4Battlefield.point(source.cell,st.width);
    const length=q&&Math.hypot(p.x-q.x,p.y-q.y);
    const dx=length?(p.x-q.x)/length:victim.facing===0?1:-1;
    const dz=length?(p.y-q.y)/length:0;
    const seed=((victim.cell*137+(st.round||0)*97+id.length*53)%997)/997;
    return {started,duration:ms/speed,kind,dx,dz,seed,family};
  }

  // One camera-facing batch for smoke, dust and white spray. The breakup
  // is drawn at the model in world space, never on the HUD or the map.
  function haze(T,root,capacity=146){
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:`
        varying vec3 tint; varying vec2 shape; varying float opacity;
        void main(){
          vec4 eye=modelViewMatrix*instanceMatrix[3];
          eye.xy+=length(modelViewMatrix[0].xyz)*mat2(instanceMatrix[0].xy,instanceMatrix[1].xy)*position.xy;
          shape=position.xy;tint=instanceColor;opacity=instanceMatrix[2].z;
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader:`
        varying vec3 tint; varying vec2 shape; varying float opacity;
        void main(){
          vec2 p=shape;
          float r=length(p)+.052*sin(p.x*13.+cos(p.y*6.))*sin(p.y*15.)+.036*cos(p.x*21.+p.y*8.);
          float mask=1.-smoothstep(.11,1.,r);
          gl_FragColor=vec4(tint*(.97+.24*p.y-.12*p.x),mask*opacity);
          #include <colorspace_fragment>
        }`
    });
    const mesh=new T.InstancedMesh(new T.PlaneGeometry(2,2),material,capacity);
    mesh.frustumCulled=false;mesh.name='impact-cloud';mesh.renderOrder=4;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(mesh);
    const color=new T.Color(),m=new T.Matrix4();
    function puff(x,y,z,w,h,roll,tint,alpha){
      if(alpha<=.003||mesh.count>=mesh.instanceMatrix.count)return;
      const c=Math.cos(roll),s=Math.sin(roll);
      m.set(w*c,-h*s,0,x,w*s,h*c,0,y,0,0,alpha,z,0,0,0,1);
      mesh.setMatrixAt(mesh.count,m);
      mesh.setColorAt(mesh.count++,color.setHex(tint));
    }
    return {mesh,puff};
  }

  // Foam lies on the water plane. A narrow white lip rolls over a
  // translucent wake, breaking up unevenly as it spreads from the hull.
  function wake(T,root,heading,seed){
    const verts=[],colors=[],indices=[];
    const layers=[[.71,0],[.83,.22],[.952,.52],[.991,.94],[1.046,.22],[1.105,0]];
    for(let i=0;i<=136;i++){
      const a=i*tau/136,phase=seed*tau;
      const swell=.04*Math.sin(5*a+phase)+.023*Math.sin(13*a)+.011*Math.cos(39*a+phase);
      const strength=clamp(.59+.32*Math.cos(9*a)+.26*Math.sin(23*a+phase)+.16*Math.sin(42*a));
      for(let j=0;j<layers.length;j++){
        const [r,alpha]=layers[j],v=verts.length/3;
        const radius=r+swell+.006*Math.sin(24*a+j);
        verts.push(radius*Math.cos(a),0,radius*Math.sin(a));
        colors.push(.57+.23*alpha,.85,.93,alpha*strength);
        if(i&&j){const u=v-layers.length;indices.push(u-1,u,v,v,v-1,u-1);}
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,4));geo.setIndex(indices);
    const rings=[0,1].map(i=>{
      const band=new T.Mesh(geo,new T.MeshBasicMaterial({
        vertexColors:true,side:T.DoubleSide,depthWrite:false,transparent:true
      }));
      band.rotation.y=heading+i*Math.PI;band.position.y=.18+i*.06;
      root.add(band);return band;
    });
    return t=>rings.forEach((ring,i)=>{
      const q=clamp((t-(i ? .34:.05))/(i ? .66:.82));
      ring.visible=q>0&&q<1;
      ring.scale.set(13+q*19,1,4+q*17);
      ring.material.opacity=Math.sin(q*Math.PI)*.83;
    });
  }

  function aftermath(T,group,d){
    const {family,kind,dx,dz}=d;
    const stone=family==='fort',sea=family==='ship',car=family==='armor';
    const metal=car||family==='artillery',heavy=stone||metal||sea;
    const burn=kind==='fire',blast=kind==='shell',sword=kind==='blade';
    const quiet=kind==='attrition';
    const root=new T.Group();
    root.name='loss-'+family+'-'+kind;
    root.position.copy(group.position);
    if(sea)root.position.y=.19;
    const scale=group.scale.x;
    root.scale.setScalar(scale);
    const surf=sea&&wake(T,root,group.rotation.y,d.seed);
    const {mesh:smoke,puff}=haze(T,root);
    const chips=new T.InstancedMesh(sea?new T.OctahedronGeometry(.93):new T.BoxGeometry(1,1,1),new T.MeshLambertMaterial(),96);
    chips.frustumCulled=false;chips.castShadow=true;chips.name='fragments';root.add(chips);
    const tr=new T.Object3D(),color=new T.Color();
    let seed=Math.floor(d.seed*2147483647)||41;
    const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
    const front=stone?14:sea?4:metal?6:3;
    const x=-dx*front,z=-dz*front,y=stone?7:sea?6:car?15:metal?9:family==='cavalry'?10:5;
    const broken=sea?56:stone?72:quiet?0:metal?31:blast||burn?15:0;
    const shards=Array.from({length:broken},(_,i)=>{
      const ripple=sea&&i>=12;
      const angle=rnd()*tau,r=(stone?17:ripple?11:6)*rnd();
      const speed=ripple?3+rnd()*10:rnd()*(stone?10:14)+3;
      const sign=rnd()-.5;
      const at=ripple ? .18+.46*rnd():stone ? .01+.39*rnd():.18*rnd();
      const size=stone ? .62+1.82*rnd():sea ? .28+rnd()*.67:.19+.84*rnd();
      const tint=stone?[0x64533d,0x8d7861,0x8c6c51,0xb09974,0x584e40][i%5]:
        ripple?[0xcde9ec,0xe1fbff,0x80afbe][i%3]:car?i%2?0x303a46:0x63707a:i%2?0x503a2b:0x866349;
      return {at,span:.27+rnd()*.21,angle,
        x:(ripple?0:x*(1-at*2))+r*Math.cos(angle),z:(ripple?0:z*(1-at*2))+r*Math.sin(angle),
        y:ripple?0:y*(.3+.8*rnd()),u:speed*Math.cos(angle)+dx*6,v:speed*Math.sin(angle)+dz*6,
        lift:(ripple?9:stone?14:blast?13:7)*(.48+.8*rnd()),spin:sign*16,size,tint,ripple};
    });
    const clouds=Array.from({length:70},()=>[rnd(),rnd(),rnd(),rnd(),rnd(),rnd()]);
    function fragments(t){
      chips.count=0;
      for(const p of shards){
        if(t<p.at)continue;
        const elapsed=(t-p.at)/p.span,q=Math.min(1,elapsed);
        if(p.ripple&&elapsed>=1)continue;
        const hop=clamp((elapsed-1)*3.4);
        const travel=q+hop*.117;
        const h=.31*p.size+p.y*(1-q)+4*p.lift*(q-q*q+.105*hop*(1-hop));
        const k=p.size*(p.ripple?1-q*q:1-ease((t-.695)/.275));
        tr.position.set(p.x+travel*p.u,h,p.z+travel*p.v);
        tr.rotation.set(p.spin*travel,p.angle+2*travel,p.angle+p.spin*travel*.62);
        tr.scale.set(k*(stone?1.46:p.ripple ? .62:1.93),k*(p.ripple?1.74:.65),.74*k);
        tr.updateMatrix();chips.setMatrixAt(chips.count,tr.matrix);
        chips.setColorAt(chips.count++,color.setHex(p.tint));
      }
    }

    function powder(t){
      // Bright core, then cooler soot. The rocket fire lasts several
      // beats whereas a shell flashes once and throws solid material.
      const fireball=burn||!quiet&&(blast||metal||stone||sea);
      if(!fireball)return;
      const height=sea?(y+2.5)*(1-ease((t-.25)/.47)):y;
      const small=!heavy&&!blast;
      const strength=small ? .53:burn ? .93:blast?1:.69;
      const beats=burn?18:heavy?9:4;
      for(let i=0;i<beats;i++){
        const [u,v,r,w,k,b]=clouds[i];
        const life=(t-(burn ? .52:.125)*i/beats)/(burn ? .245:.163);
        if(life<0||life>=1)continue;
        const a=Math.sin(life*Math.PI),span=(3.51+4.85*v)*a*strength;
        const ox=x+(r-.5)*(stone?19:11)+dx*life*3,oz=z+(b-.5)*(stone?20:11)+dz*life*3;
        const h=height+life*(6+7*w);
        puff(ox,h,oz,span,span*(1.12+k),u-.5,life<.43?0xffdd82:0xe56321,(1-life)*.96);
        puff(ox-dx,h-1,oz-dz,span*.53,span*1.21,.17-u*.43,0xfff6c1,(1-life)*.85);
      }
      for(let i=0;i<(heavy?26:13);i++){
        const [u,v,r,w,k,b]=clouds[25+i];
        const age=(t-r*(burn ? .46:.14))/(.28+.32*w);
        if(age<0||age>1)continue;
        const rx=x+(u-.5)*(stone?32:12)+age*6,rz=z+(v-.5)*(stone?26:10)+dz*age*3;
        const col=age<.23?0x443b39:age<.57?0x695b53:0x928c81;
        const h=height+age*(10+13*b),size=(2+6*k+6*age)*strength;
        puff(rx,h,rz,size,size*1.2,u-.5,col,(.65-.32*age)*Math.sin(age*Math.PI));
      }
      if(!burn&&!blast)return;
      // A short shell flash or several smaller tongues feeding fresh smoke.
      for(let i=0;i<(burn?27:6);i++){
        const [u,v,r,w,k]=clouds[18+i];
        const age=(t-(burn ? .022:.013)*i)/(burn ? .176:.102);
        if(age<=0||age>=1)continue;
        const span=(2.3+2.2*v)*strength*Math.sin(age*Math.PI);
        const h=height+age*(6+6*k);
        const px=x+(r-.5)*(heavy?13:6)+age*2,pz=z+(w-.5)*(heavy?12:7);
        puff(px,h,pz,span,span*(1.5+u),.39-u*.84,0xff5811,.92-.35*age);
        puff(px,h-.6,pz,span*.74,span*1.17,.29-u*.64,0xffd05a,.96-.54*age);
      }
    }

    function dust(t){
      if(sea){
        surf(t);
        for(let i=0;i<19;i++){
          const [u,v,r,w,k,b]=clouds[11+i],age=(t-.16-.53*k)/.28;
          if(age<=0||age>=1)continue;
          const radius=1.35+2.5*b+2*age;
          puff((u-.5)*28+dx*age*5,1+4*w*Math.sin(age*Math.PI),(v-.5)*13+dz*age*4,
               radius,radius*(.73+.91*r),u-.5,0xbadbe5,.6*Math.sin(age*Math.PI));
        }
      }else{
        const count=stone?39:metal?19:12;
        for(let i=0;i<count;i++){
          const [u,v,r,w,k,b]=clouds[21+i];
          const age=(t-(stone ? .17:blast ? .03:.21)-.33*k)/.43;
          if(age<0||age>=1)continue;
          const span=(stone?10:metal?6.6:3.9)*(.54+age)*(.68+.45*r);
          const extent=stone?42:metal?27:22;
          const amount=quiet ? .2:stone ? .76:blast ? .64:sword ? .46:.32;
          puff(extent*(u-.5)+age*dx*6,1+age*(stone?9:4)*b,extent*(v-.5)+age*dz*6,
            span*1.24,span*.86,w-.5,stone?0xaf987b:0xba9b72,amount*Math.sin(Math.PI*age));
        }
      }
    }

    function pose(t){
      // The resolved hull can remain in the scene for one last frame
      // (or while another victim sinks). Let the launch keep moving.
      if(sea&&t>=1){
        surf(1);smoke.visible=chips.visible=false;
        return;
      }
      root.visible=t<1;
      if(!root.visible)return;
      smoke.count=0;fragments(t);powder(t);dust(t);
      for(const mesh of [chips,smoke]){
        mesh.visible=mesh.count>0;
        if(!mesh.visible)continue;
        mesh.instanceMatrix.needsUpdate=true;
        mesh.instanceColor.needsUpdate=true;
      }
    }
    function dispose(){chips.dispose();smoke.dispose();}
    return {root,pose,dispose};
  }

  function create(T,scene,discard,wet){
    const live=new Map(),adrift=new Set();
    function retire({wreck,fx,death},time){
      const launch=wreck?.launch;
      const age=(time-death.started)/death.duration;
      const carry=launch&&age>=.96&&age<launch.end;
      if(carry){
        // Keep only the waterborne meshes. The hull, impact effects and
        // blocking death record all retire on the original game clock.
        const {band}=launch;
        band.position.copy(fx.root.position);
        band.scale.multiply(fx.root.scale);
        scene.add(band);
        adrift.add({launch,death});
      }
      wreck?.clear(carry);fx.dispose();discard(fx.root);
    }
    function removeBoat(item){
      item.launch.dispose();discard(item.launch.band);adrift.delete(item);
    }
    function clear(){
      const dirty=!!(live.size||adrift.size);
      for(const clip of live.values())retire(clip,-Infinity);
      live.clear();
      for(const item of adrift)removeBoat(item);
      return dirty;
    }
    function sync(time,deaths,formations,skip=false){
      if(skip||!time&&!deaths)return clear();
      let dirty=false;
      for(const [id,clip] of live){
        if(clip.death===deaths?.get(id)&&clip.target.parent)continue;
        retire(clip,time);
        live.delete(id);dirty=true;
      }
      for(const item of adrift){
        const {launch,death}=item,t=(time-death.started)/death.duration;
        if(t>=launch.end||t<.96)removeBoat(item);
        else launch.pose(t);
        dirty=true;
      }
      for(const [id,death] of deaths||[]){
        if(!death.family)continue;
        let clip=live.get(id);
        if(!clip){
          let target;
          for(const table of formations)if((target=table.get(id)))break;
          if(!target)continue;
          const fx=aftermath(T,target,death);
          scene.add(fx.root);
          const wreck=['fort','ship'].includes(death.family)?GloryWreckage.bind(T,target,death,fx.root,wet):null;
          clip={target,death,fx,wreck};live.set(id,clip);
        }
        const t=Math.min(clip.wreck?.launch?.end??1,Math.max(0,(time-death.started)/death.duration));
        if(t===clip.last)continue;
        clip.last=t;clip.wreck?.pose(t);clip.fx.pose(t);dirty=true;
      }
      return dirty;
    }
    return {live,sync,clear,get moving(){return adrift.size>0;}};
  }
  return {create,begin,cause,haze};
})();
