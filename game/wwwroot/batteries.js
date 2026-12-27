'use strict';
// The native plan still owns the shot time, sound, hit and counter-shot.
// Only the gun drill after that shot may wait for a withdrawing rank.
window.GloryShot=(()=>{
  const cap=t=>Math.max(0,Math.min(1,t));
  const ease=t=>{t=cap(t);return t*t*(3-2*t);};
  const mix=(a,b,k)=>a+(b-a)*k;
  function prepare(plans,st,speed,impact){
    for(const p of plans){
      const {unit,target,segments,delay,firstShot}=p;
      if(unit.category!=='artillery'||st.cells[unit.cell].sea||!p.aim||!segments?.length)continue;
      const type=unit.profile.split('.').at(-2);
      if(!['light_artillery','heavy_artillery','siege_artillery'].includes(type))continue;
      const site=st.cells[target.cell],siege=type==='siege_artillery';
      const fort=target.category==='fort',work=!!site.installationKind;
      // The occupation volley targets the temporary foot detail in the
      // lane. Normal engagements still use the original wall and range test.
      const street=!!p.cityEntry;
      const wall=!street&&(fort||work||['city','stable','industry','port'].includes(site.buildingKind));
      let near=false;
      for(let d=0;d<6;d++)if(Ew4Battlefield.neighbor(unit.cell,d,st.width,st.height)===target.cell)near=true;
      const close=!siege&&near&&!wall&&!site.sea&&target.layer!=='air'&&
        ['infantry','cavalry','artillery'].includes(target.category)&&!target.profile.includes('.armored_car.');
      const kind=street?'canister':siege?'shell':close?'canister':'round';
      const enemy=plans[0];
      const away=p!==enemy&&enemy.unit.category==='infantry'?
        enemy.assault?.duration??(enemy.delay+enemy.segments.at(-1).end):0;
      const hold=firstShot+476/speed;
      const reloadWait=away?Math.max(0,away+55/speed-delay-hold):0;
      const total=segments.at(-1).end;
      const end=Math.max(impact+1300/speed,delay+total+reloadWait+(kind==='shell'?(total-hold)*.22:0));
      p.gunfire={kind,near,wall,work,fort,street,sea:!!site.sea,targetId:target.id,cell:target.cell,
        incoming:!!(enemy.charge&&enemy.targetId===unit.id),
        light:type==='light_artillery',hold,reloadWait,end};
    }
  }

  function drillTime(fire,time){
    const t=time-fire.started-(fire.delay||0),g=fire.gunfire;
    if(!g||t<=g.hold)return t;
    return g.hold+Math.max(0,t-g.hold-g.reloadWait)/(g.kind==='shell'?1.22:1);
  }

  function recoil(g,t){
    if(t<=0)return 0;
    if(g.kind==='shell'){
      // The bed bites into the ground, rebounds once and settles before
      // the crew takes the mortar in hand. The shot clock does not move.
      const kick=1-(1-cap(t/80))**3;
      return kick*(1-.17*ease((t-79)/97)+.055*ease((t-176)/64))*(1-ease((t-248)/573));
    }
    return ease(t/65)*(1-ease((t-90)/426));
  }

  function create(T,scene,height,discard){
    let group,haze,shot,rubble,glow;
    const point=new T.Object3D(),tint=new T.Color();
    const ray=new T.Raycaster();
    function batch(name,geometry,n){
      const mesh=new T.InstancedMesh(geometry,new T.MeshLambertMaterial(),n);
      mesh.name=name;mesh.frustumCulled=false;mesh.count=0;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(mesh);return mesh;
    }
    function init(){
      group=new T.Group();group.name='battery-fire';scene.add(group);
      haze=GloryLoss.haze(T,group,204);
      shot=batch('iron shot',new T.SphereGeometry(1,10,7),64);
      rubble=batch('splinters',new T.OctahedronGeometry(1),96);
    }
    function stamp(mesh,x,y,z,r,color,spin=0){
      if(mesh.count>=mesh.instanceMatrix.count||r<=0)return;
      point.position.set(x,y,z);point.rotation.set(spin*.78,spin,spin*.54);
      point.scale.set(r*(spin?1.66:1),r,r*(spin?.73:1));
      point.updateMatrix();mesh.setMatrixAt(mesh.count,point.matrix);
      mesh.setColorAt(mesh.count++,tint.setHex(color));
    }
    // Sample the real firing line once, before the wheels open the recoil
    // gap. Raycast the approach face instead of bursting behind a roof.
    function track(g,fire,gun){
      const board=window.Glory3D?.scene;
      const lead=g.incoming&&board?.cavalry.models.get(g.targetId)?.position;
      const aim=lead?{x:lead.x,y:lead.z}:fire.aim;
      const x=gun.position.x,z=gun.position.z,y=gun.position.y;
      const yaw=Math.atan2(aim.y-z,aim.x-x),c=Math.cos(yaw),s=Math.sin(yaw);
      const {bore,scale}=gun.userData,k=scale*gun.scale.x;
      // Late frames may already show the trunnions rocking back. Lock
      // the mortar flash to the mouth at the instant of ignition.
      const mortar=g.kind==='shell';
      const [u,h]=mortar?gun.userData.muzzles[0].map(a=>a/scale):bore.exit;
      const reach=u*k+(gun.userData.rollback||0)*gun.scale.x;
      const start={x:x+reach*c,y:y+h*k,z:z+reach*s};
      const base={x:start.x-u*k*c,y,z:start.z-u*k*s};
      const end={x:aim.x,y:g.sea?4.1:height(aim.x,aim.y)+3.26,z:aim.y};
      if(g.wall){
        const model=g.fort?board?.keeps?.get(g.targetId):g.work?
          board?.fieldDrill?.posts?.get(g.cell)?.group:board?.plot(g.cell)?.mesh;
        if(model?.visible){
          const center=model.position;
          const high=g.work?1.54:g.fort?6.2:4.3;
          const origin=new T.Vector3(start.x,center.y+high,start.z);
          const delta=new T.Vector3(center.x-origin.x,0,center.z-origin.z);
          ray.far=delta.length()+3;delta.normalize();
          model.updateWorldMatrix(true,true);
          // A centreline through an open gate otherwise hits a hidden
          // interior wall. Look for the nearest exposed block on either side.
          // Hit solid geometry only. Factory smoke and other camera-facing
          // sprites have no surface on which a projectile can land.
          const walls=[];
          model.traverseVisible(part=>{if(part.isMesh)walls.push(part);});
          let face;
          for(const k of g.work||g.fort?[0]:mortar?[0,-5,5,-9,9,-14,14]:[0,-6,6,-10,10]){
            origin.x=start.x-delta.z*k;origin.z=start.z+delta.x*k;
            ray.set(origin,delta);
            const hit=ray.intersectObjects(walls,false).find(h=>h.face&&Math.abs(h.face.normal.y)<.84);
            if(hit&&(!face||hit.distance<face.distance))face=hit;
          }
          if(face)Object.assign(end,{x:face.point.x-delta.x,y:face.point.y,z:face.point.z-delta.z});
          if(mortar&&!g.work&&!g.fort&&(!face||Math.hypot(end.x-center.x,end.z-center.z)<12)){
            const edge=Math.min(18,(ray.far-3)*.72);
            Object.assign(end,{x:center.x-delta.x*edge,y:origin.y,z:center.z-delta.z*edge});
          }
        }
      }
      const dx=end.x-start.x,dz=end.z-start.z,span=Math.hypot(dx,dz);
      let bounce;
      if(g.kind==='round'&&!g.near&&!g.wall&&!g.sea){
        for(const f of [.66,.72,.59,.78,.54]){
          const bx=start.x+dx*f,bz=start.z+dz*f,ground=height(bx,bz);
          if(ground<2.9)continue;
          bounce={x:bx,z:bz,y:ground+.69,f};break;
        }
      }
      function arc(a,b,peak){
        for(let i=1;i<10;i++){
          const f=i/10,floor=height(mix(a.x,b.x,f),mix(a.z,b.z,f))+.68;
          peak=Math.max(peak,(floor-mix(a.y,b.y,f))/(4*f*(1-f)));
        }
        return peak;
      }
      const peak=arc(start,bounce||end,g.kind==='shell'?Math.max(8,span*.21):span*.032);
      const jump=bounce&&arc(bounce,end,2.25);
      return {start,end,bounce,peak,jump,c,s,span,base};
    }
    // Aim the expanding gases up the bore. At impact an asymmetric cone
    // throws hot specks back out of the wall, clear of the garrison.
    function detonate(line,t,k,impact){
      if(t<0||t>1.08)return;
      if(!glow){
        glow=GloryLoss.haze(T,group,160);
        glow.mesh.name='mortar sparks';glow.mesh.count=0;
        glow.mesh.material.blending=T.AdditiveBlending;glow.mesh.renderOrder=5;
      }
      const p=impact?line.end:line.start,side=impact?-1:1;
      const c=line.c*side,s=line.s*side;
      const plume=impact?1.22:k;
      const flash=1-ease((t-.045)/(impact?.255:.158));
      if(flash>0){
        const reach=plume*(.48+.52*ease(t/.084));
        for(let i=0;i<9;i++){
          const a=reach*(1+i*(impact?.88:1.52));
          const v=reach*Math.sin(2.4*i)*i*(impact?.89:.37);
          const rise=impact?1.2+.69*a+3.4*Math.sin(i):.82*a;
          const x=p.x+c*a-s*v,y=p.y+rise,z=p.z+s*a+c*v;
          const r=plume*(6.8-.42*i)*(.26+.74*flash);
          haze.puff(x,y,z,r,r*1.1,i,i<3?0xffcf74:0xf1681d,.86*flash);
          glow.puff(x,y,z,r*.71,r*.78,i,i<4?0xffecaf:0xff7a22,flash*(.96-.075*i));
        }
        glow.puff(p.x+c*3,p.y+2,p.z+s*3,17*plume,15*plume,0,0xff8a33,.29*flash);
      }
      // Short trails of burning wadding, each with its own falling arc.
      for(let i=0;i<(impact?21:12);i++){
        const f=t-(i%6)*.011,life=(impact?.42:.24)+.015*(i%7);
        if(f<=0||f>=life)continue;
        const spread=Math.sin(i*2.4),speed=plume*(20+(i*13)%31);
        for(let j=0;j<3;j++){
          const dt=Math.max(0,f-.013*j),a=dt*speed,v=a*spread*(impact?.88:.46);
          const up=dt*(plume*(26+i%8*3)-53*dt);
          const r=plume*(.73-j*.12);
          glow.puff(p.x+c*a-s*v,p.y+up,p.z+s*a+c*v,r,r,0,j?0xff7614:0xffcf70,(1-ease(f/life))*(1-j*.22));
        }
      }
      // Smoke leaves the bore in two rolling lobes. The lower skirt
      // rises off the carriage bed, or washes out along the foot of the wall.
      const ground=impact?p:line.base;
      for(let i=0;i<16;i++){
        const f=(t-.024-.013*(i%8))/(impact?.78:.94);
        if(f<=0||f>=1)continue;
        const u=Math.sqrt(f),roll=i*2.4+f*3.4;
        const skirt=i<6;
        const q=skirt?ground:p;
        const a=plume*(skirt?(impact?13*u:2-5*u):2+u*(10+i%6)+2*Math.cos(roll));
        const v=plume*(skirt?(i%2?-1:1)*(5+u*(9+i)):Math.sin(roll)*(2+7*u));
        const up=skirt?1+3*f:impact?4+f*(12+i%5):.74*a+f*8;
        const r=plume*(skirt?2+u*4.3:2.7+u*6.4);
        const color=skirt?0xc5a681:impact?i%2?0x826951:0x4b403a:i%2?0xe4e1d5:0xa8a19a;
        const alpha=ease(f/.11)*(1-ease((f-.12)/.76))*(skirt?.55:impact?.46:.64);
        haze.puff(q.x+c*a-s*v,q.y+up,q.z+s*a+c*v,r*1.21,r*(skirt?.61:1),roll,color,alpha);
      }
    }
    function flash(line,g,t,k){
      const {start:p,c,s}=line;
      if(g.kind==='shell')return detonate(line,t,k,false);
      const radius=k*(g.light?.87:1.09);
      const flash=1-ease(t/.104);
      for(let j=0;j<5&&flash;j++){
        const a=radius*(.66+j*1.21),r=radius*(3.57-j*.47)*flash;
        haze.puff(p.x+c*a,p.y+a*.12,p.z+s*a,r,r,0,j<3?0xffefab:0xff862d,.97*flash);
      }
      for(let j=0;j<11;j++){
        const f=(t-j*.008)/(g.kind==='canister'?.66:.81);
        if(f<0||f>=1)continue;
        const a=radius*(1.2+(.54+.055*j)*10*Math.sqrt(f));
        const side=radius*Math.sin(j*7.46)*(1+5*f);
        const r=radius*(1.2+3.76*Math.sqrt(f));
        haze.puff(p.x+c*a-s*side,p.y+f*(6+.32*j)+.82*Math.cos(j*2),p.z+s*a+c*side,
          r*1.18,r,.23*j+f,j%2?0xeceae1:0xc6c6bf,.67*(1-ease(f)));
      }
    }
    function strike(p,age,power,g,salt=0){
      if(age<0||age>=1.27)return;
      const small=g.kind==='canister',wall=g.wall,{c,s}=g.trace;
      const siege=g.kind==='shell'&&wall;
      const life=small?.58:siege?.92:wall?1.23:.83;
      // Eject stone out of the struck facade. Earth, by contrast, sprays
      // forward from each grazing pellet and from the solid shot's skip.
      const push=wall?-1:1;
      for(let i=0;i<(small?4:15);i++){
        const t=(age-i*.007)/life;
        if(t<0||t>=1)continue;
        const a=salt+i*2.4,d=power*(.45+Math.sqrt(t)*(1.9+i*.24));
        const advance=push*d*(1.28+.68*Math.cos(a)),side=d*Math.sin(a);
        const r=power*(1.28+6.55*Math.sqrt(t));
        const color=g.sea?0xc2e6eb:wall?i%2?0x645546:0xd9c8ad:i%2?0x7f5d3f:0xe6c08c;
        const rise=power*(1-Math.exp(-6*t))*(small?4+i*.53:5+i*.59);
        haze.puff(p.x+c*advance-s*side,p.y+rise,p.z+s*advance+c*side,r,r*(small?1.56:1.14),a+t,color,.84*(1-ease(t)));
      }
      if(g.sea)return;
      for(let i=0;i<(small?3:siege?44:wall?31:14);i++){
        const t=age-.003*i;if(t<0||t>.95)continue;
        const a=salt+i*2.4,v=power*(6+i%11);
        const advance=push*(2+v*t*((siege?1.64:1.22)+.73*Math.cos(a))),side=v*t*Math.sin(a)*(siege?1.49:1);
        const x=p.x+c*advance-s*side,z=p.z+s*advance+c*side;
        const y=p.y+t*(power*((siege?16:13)+i%15)-(siege?41:32)*t);
        if(y<height(x,z))continue;
        const color=wall?[0x6f5142,0xc6b79b,0x863c24][i%3]:0x5e4125;
        const size=small?.38+i*.12:(siege?.54:.42)+i%5*.153;
        stamp(rubble,x,y,z,size*power*(1-ease((t-.54)/.41)),color,a+t*7);
      }
    }
    function draw(fire,gun,t){
      const g=fire.gunfire,line=g.trace??=track(g,fire,gun);
      const {start:p,end,bounce,peak,jump,c,s,span}=line;
      const flight=Math.max(.055,(fire.impact-fire.shot)*fire.speed*.001);
      flash(line,g,t,gun.scale.x);
      if(g.kind==='canister'){
        const count=g.light?15:21;
        const spread=g.street?Math.min(10,Math.max(6,span*.74)):Math.min(34,Math.max(24,span*.74));
        // Vary the range independently of arrival time. Otherwise all
        // the pellets stay in a single straight row throughout the shot.
        for(let i=0;i<count;i++){
          const q=i/(count-1)-.5,side=q*spread;
          const depth=span*(.71+.44*((i*7)%11)/10);
          const x=p.x+c*depth-s*side,z=p.z+s*depth+c*side;
          const y=height(x,z)+(i%3===1?2.9:.17);
          const at=flight+(i%3===1?0:Math.min(.085,flight*.22)*Math.sin(i*3.77));
          const u=t/at;
          if(u<1)stamp(shot,mix(p.x,x,u),mix(p.y,y,u)+(peak+i%5*.47)*4*u*(1-u),mix(p.z,z,u),.4,0x382d21);
          if(i%3!==1)strike({x,y,z},t-at,g.street?.42:span<15?.74:1,g,i);
        }
        return;
      }
      const f=t/flight;
      if(bounce)strike(bounce,t-flight*bounce.f,.86,g);
      if(f<1){
        const after=bounce&&f>bounce.f;
        const a=after?bounce:p,b=after||!bounce?end:bounce;
        const u=after?(f-bounce.f)/(1-bounce.f):bounce?f/bounce.f:f;
        const r=g.kind==='shell'?1.48:.95;
        for(let i=0;i<7;i++){
          const v=u-i*.019;if(v<0)break;
          const x=mix(a.x,b.x,v),z=mix(a.z,b.z,v),y=mix(a.y,b.y,v)+(after?jump:peak)*4*v*(1-v);
          if(!i)stamp(shot,x,y,z,r,0x352d27);
          else haze.puff(x,y,z,r,r,0,0xefddbc,.41*(1-i/7));
        }
      }else{
        const age=t-flight;
        if(g.kind==='shell')detonate(line,age,1,true);
        strike(end,age,g.kind==='shell'?1.31:1,g);
      }
    }
    function clear(){
      if(!group)return false;
      for(const item of [haze.mesh,shot,rubble])item.dispose();
      glow?.mesh.dispose();
      discard(group);group=haze=shot=rubble=glow=null;return true;
    }
    function sync(time,combat,models,skip){
      let active=false;
      if(!skip)for(const [id,fire] of combat||[]){
        if(!fire.gunfire)continue;
        const gun=models.get(id);if(!gun)continue;
        const t=(time-fire.started-fire.shot)*fire.speed*.001;
        if(t<0||(time-fire.started-fire.impact)*fire.speed>1300)continue;
        if(!group)init();
        if(!active){
          haze.mesh.count=shot.count=rubble.count=0;
          if(glow)glow.mesh.count=0;
        }
        draw(fire,gun,t);active=true;
      }
      if(!active)return clear();
      for(const mesh of [haze.mesh,shot,rubble,glow?.mesh]){
        if(!mesh)continue;
        mesh.visible=!!mesh.count;
        if(mesh.visible){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;}
      }
      return true;
    }
    return {sync,clear};
  }
  return {prepare,create,recoil,drillTime};
})();

;
'use strict';
// Position guns in map coordinates. The rendering pass and the native combat
// timeline share a single gun location. Neither modifies the battle state.
window.GloryBatteries=(()=>{
  const clamp=t=>Math.max(0,Math.min(1,t));
  const smooth=t=>t*t*(3-2*t);
  const ease=t=>smooth(clamp(t));
  const B=Ew4Battlefield;
  const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  // Look to either side of this point on the same arc-length spline as
  // the unit badge. Sampling a window gives a carriage room to turn.
  function course(m,width,time,initial){
    const n=m.path.length-1;
    if(n<1)return initial;
    const p=m.travelProgress??clamp((time-m.started)/(m.stepMs*n))*n;
    const probe=m.courseProbe??={path:m.path,started:0,stepMs:1};
    const a=B.pose(probe,width,p-.45),b=B.pose(probe,width,p+.45);
    const angle=-Math.atan2(b.y-a.y,b.x-a.x);
    // Unwrap the curve across the ±pi seam before easing out of rest.
    const desired=(m.courseAngle??initial)+angleDelta(m.courseAngle??initial,angle);
    m.courseAngle=desired;
    const blend=smooth(clamp((time-m.started)/m.stepMs/Math.min(.31,n*.24)));
    return initial+(desired-initial)*blend;
  }
  function march(model,m,pose,heading,time,step,street){
    const d=model.userData;
    let walk=d.march;
    if(!walk||walk.motion!==m){
      walk=d.march={motion:m,from:heading,x:pose.x,z:pose.z,
        heading:heading,stride:0,turn:0,weight:0,
        item:d.team?.item,tick:d.team?.tick};
    }
    const dx=pose.x-walk.x,dz=pose.z-walk.z;
    const turn=angleDelta(walk.heading,heading);
    const axis=walk.heading+.5*turn;
    // The final turn onto a gun platform may include a backward step.
    // Use the signed run of the axle for both the spokes and the boots.
    const distance=(street?dx*Math.cos(axis)-dz*Math.sin(axis):Math.hypot(dx,dz))/pose.scale;
    if(street){walk.street=street;walk.launcher=!!d.salvo;}
    if(step!=null)walk.weight=step;
    else{
      const t=Math.max(0,(time-m.started)/m.stepMs),n=m.path.length-1;
      walk.weight=smooth(clamp(t/.18))*smooth(clamp((n-t)/.18));
    }
    walk.delta=distance;walk.angle=turn;
    walk.turn+=turn;
    walk.stride+=distance/d.scale;
    walk.heading+=turn;
    walk.x=pose.x;walk.z=pose.z;
    return walk;
  }
  // Run the tube down over the last few paces. A short lift on discharge
  // settles back on the trunnions before the men take up the trail again.
  function streetBore(model,street,weight,fire,age){
    const {bore,carriage,bed}=model.userData;
    if(!bore)return;
    const tilt=carriage?.rotation.z||0,rest=bore.angle+tilt;
    const carry=rest+((bed?.42:.09)-rest)*weight;
    const halt=street.entryPass?0:ease((street.progress-.72)/.28);
    const aim=fire?1-ease((age-175)/546):halt;
    const settle=fire?ease((age+1060)/797):0;
    const kick=fire?ease(age/84)*(1-ease((age-90)/296)):0;
    const pitch=carry+(.039-.127*settle-carry)*aim+(bed?.094:.062)*kick;
    GloryArtillery.elevate(model,(pitch-rest)/(bore.loadAngle-bore.angle));
  }
  // The staff moves rigidly in the hand. Bake its fixed fittings once so
  // the entire detail costs four draws (two men, pole and cloth) at rest.
  function batchStaff(T,flag){
    const pieces=[];
    flag.traverse(m=>{if(m.geometry?.type==='CylinderGeometry')pieces.push(m);});
    if(pieces.length<2)return;
    const staff=pieces[0].parent,xyz=[],normal=[],color=[],index=[];
    for(const m of pieces){
      m.updateMatrix();
      const g=m.geometry.applyMatrix4(m.matrix),base=xyz.length/3;
      for(const i of g.index.array)index.push(base+i);
      xyz.push(...g.attributes.position.array);
      normal.push(...g.attributes.normal.array);
      const {r,g:green,b}=m.material.color;
      for(let i=0;i<g.attributes.position.count;i++)color.push(r,green,b);
      m.removeFromParent();g.dispose();
    }
    for(const mat of new Set(pieces.map(m=>m.material)))mat.dispose();
    const g=new T.BufferGeometry();
    g.setIndex(index);
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
    g.setAttribute('color',new T.Float32BufferAttribute(color,3));
    staff.add(new T.Mesh(g,new T.MeshPhongMaterial({vertexColors:true,shininess:42})));
  }
  // Keep the parade detail attached to its battery for inspection and disposal.
  // The two escorts follow separate world-space paths, independent of recoil,
  // wheel lift and carriage heading. The real gun team stays with the wheels.
  function escort(T,model,column,st,u,ready,time,changed,cover){
    const weight=column.weight;
    let guard=model.userData.escort;
    if(!weight){
      if(!guard?.root.visible)return false;
      guard.root.visible=false;
      return true;
    }
    if(!guard){
      const root=new T.Group(),meshes=[];
      root.name='battery-escort';root.matrixAutoUpdate=false;
      const nation=['gb','es','common','pu','us','fr','ru','au','tk'][parseInt(ready,10)%10]??'common';
      const faction=st.factions?.find(f=>f.id===u.owner);
      const actors=['flag','officer'].map((role,index)=>{
        const actor=WatchFoot(T,{role,index,nation,faction});
        root.add(actor.root);
        return actor;
      });
      batchStaff(T,actors[0].root);
      root.traverse(m=>{if(m.isMesh)meshes.push(m);});
      model.add(root);guard=model.userData.escort={root,actors,meshes};
      changed=true;
    }
    const {root,actors}=guard;
    if(changed||!root.visible){
      root.visible=true;
      model.updateMatrix();
      root.matrix.copy(model.matrix).invert();root.matrixWorldNeedsUpdate=true;
      changed=true;
    }
    if(guard.weight!==weight){
      const fade=weight<1;
      for(const m of guard.meshes){
        const mat=m.material;
        if(mat.transparent!==fade){mat.transparent=fade;mat.needsUpdate=true;}
        mat.opacity=weight;mat.depthWrite=!fade;m.castShadow=weight>.54;
      }
      guard.weight=weight;changed=true;
    }
    for(let i=0;i<actors.length;i++){
      const actor=actors[i],m=actor.root,p=column.people[i];
      const yaw=p.yaw+Math.PI/2;
      if(actor.walk!==p.walk||actor.travel!==p.travel||actor.cover!==cover){
        // WatchFoot's stride is in figure space. Integrate each step at
        // the current size, including the backward steps into the court.
        const ahead=(p.x-m.position.x)*Math.cos(p.yaw)-(p.z-m.position.z)*Math.sin(p.yaw);
        const stride=Math.abs(p.travel-(actor.travel??0))/p.scale;
        actor.step=p.walk?(actor.step??0)+(ahead<0?-stride:stride):0;
        actor.update({time:time*.001,walk:p.walk,travel:actor.step,cover});
        actor.cover=cover;
        actor.walk=p.walk;actor.travel=p.travel;changed=true;
      }
      if(m.position.x!==p.x||m.position.y!==p.y||m.position.z!==p.z||
          m.rotation.y!==yaw||m.scale.x!==p.scale){
        m.position.set(p.x,p.y,p.z);m.rotation.y=yaw;m.scale.setScalar(p.scale);
        changed=true;
      }
    }
    return changed;
  }
  function create(T,scene,plots,height,discard,upgrades,garrison,woods,posts){
    const models=new Map(),footing=new Map();
    const shot=GloryShot.create(T,scene,height,discard);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let moving=false;
    function layout(p){
      let best,score=-Infinity;
      // A clear apron in front of the town, or beside it on a riverbank.
      for(const [u,v,priority] of [[0,1,6],[1,0,3],[-1,0,2],[0,-1,0]]){
        let value=priority;
        for(const k of [-13,0,13]){
          const h=height(p.x+u*17+v*k,p.y+v*17-u*k);
          if(h<3)value-=14;
          value-=Math.abs(h-5)*.3;
        }
        if(value>score){score=value;best={u,v};}
      }
      return best;
    }
    // Check a complete wheel footprint, especially on narrow river bends.
    // Cache per terrain placement so the resting model never wanders.
    function ground(cell,center,emplacement){
      const key=cell*2+Number(!!emplacement);
      if(!footing.has(key)){
        const size=emplacement?.78:1;
        let best,least=Infinity;
        for(const scale of [size,size-.08,size-.16]){
          for(let z=-6;z<=6;z+=3)for(let x=-6;x<=6;x+=3){
            let cost=Math.hypot(x,z)+(size-scale)*45;
            if(cost>=least)continue;
            for(let j=0;j<16;j++){
              const a=j*Math.PI/8;
              const h=height(center.x+x+20*scale*Math.sin(a),center.y+z+20*scale*Math.cos(a));
              if(h<2.9)cost+=10;
            }
            if(cost<least){best={dx:x,dz:z,scale};least=cost;}
          }
        }
        footing.set(key,best);
      }
      return footing.get(key);
    }
    // Ease into the town square or tuck in behind a parapet at either end of
    // the path. Staggered gun teams keep the front of the cell unobstructed.
    function berth(st,p,motion,slots,pose,branch,unit){
      // Size applies over the whole curve. Only a real courtyard or a
      // construction site needs a separate scale at its entrance.
      const street=!motion&&garrison.urban.place(unit.id,pose);
      if(street)return street;
      pose.scale=woods.scaleUnit(unit.id,branch,motion);
      const yard=place(st,p,motion,slots,pose,branch,unit);
      if(!motion)garrison.alignPose(unit.id,pose);
      return yard;
    }
    function place(st,p,motion,slots,pose,branch,unit){
      const cell=p.cell??unit.cell;
      // Only the origin and destination can host a stationary garrison.
      if(motion&&cell!==motion.path[0]&&cell!==motion.path.at(-1))return;
      const center=motion?B.point(cell,st.width):p;
      const weight=motion?smooth(clamp(1-Math.hypot(pose.x-center.x,pose.z-center.y)/29)):1;
      if(!weight)return;
      pose.cover=garrison.cover(unit.id);
      const plot=plots.get(cell);
      const c=st.cells[cell],post=branch&&!c.installationKind&&plot?.yard?.[branch];
      if(post)return garrison.place(post,cell,center,weight,pose,unit);
      if(plot?.fieldPost&&!c.installationKind){
        const field=plot.fieldPost;
        pose.x+=(field.x-center.x)*weight;
        pose.z+=(field.z-center.y)*weight;
        return;
      }
      if(c.installationKind||!plot){
        const work=c.installationKind&&posts?.get(cell);
        if(work){
          pose.x+=(work.x-center.x)*weight;pose.z+=(work.z-center.y)*weight;
          pose.scale*=1+(work.fit-1)*weight;
        }else{
          const site=ground(cell,center,c.installationKind);
          pose.x+=site.dx*weight;pose.z+=site.dz*weight;
        }
        if(!c.installationKind)woods.berth(cell,weight,slots,unit.id);
        if(plot)slots.set(cell,weight*(1-.91*upgrades.focus(cell)));
      }else{
        const {u,v}=plot.apron;
        // Temporarily clear the frontage for the scaffold. The garrison
        // remains on its original side, inside the same cell.
        const work=upgrades.focus(cell),offset=(15+9*work)*weight;
        pose.x+=u*offset;pose.z+=v*offset;
        pose.scale+=(.33-pose.scale)*work*weight;
        slots.set(cell,weight*(1-.82*work));
      }
    }
    // Average the support under both wheels, especially at the edge of a bridge.
    function roadHeight(x,z,w){
      const h=height(x,z);
      if(!w)return h;
      const neighbors=height(x+3,z)+height(x-3,z)+height(x,z+3)+height(x,z-3);
      return h+(neighbors*.25-h)*w*.78;
    }
    function sync(st,motions,facings,time,combat,deaths,slots=new Map(),training,skip=false){
      const present=new Set();
      let salvos,assaults,impacts;
      if(combat?.size)for(const f of combat.values()){
        if(f.charge?.salvo?.length)(salvos??=new Map()).set(f.charge.targetId,f);
        if(!reduced.matches){
          if(f.assault?.guns&&!f.assault.volleyOnly)(assaults??=new Map()).set(f.assault.victimId,f);
          // Two neighbouring batteries can both fire canister in one hit.
          const bomb=f.assault?.blastCasualty?f.assault:f.charge?.blastCasualty?f.charge:null;
          if(bomb||f.gunfire?.canisterHit){
            const id=bomb?.victimId??bomb?.targetId??f.gunfire?.targetId;
            (impacts??=new Map()).set(id,{fire:f,bomb});
          }
        }
      }
      let dirty=false;moving=false;
      const library=libraries.get('army_artillery');
      if(!library&&st.units.some(u=>u.category==='artillery'))battlefield.requestLibrary('army_artillery');
      for(const u of st.units){
        if(u.category!=='artillery'||u.constructionTurns)continue;
        const motion=motions.get(u.id),p=motion?B.pose(motion,st.width,time):B.point(u.cell,st.width);
        if(st.cells[p.cell??u.cell]?.sea)continue;
        const profile=visualProfile(u,st),ready=profile?.motions?.ready;
        const key=u.profile+'/'+u.owner+'/'+ready;
        const death=deaths?.get(u.id);
        let model=models.get(u.id);
        if(model&&(model.userData.key!==key||model.userData.wreck&&!death)){discard(model);model=null;}
        if(!model){
          model=GloryArtillery.build(T,u.profile);
          model.userData.key=key;model.userData.flip=u.facing===0?-1:1;
          models.set(u.id,model);scene.add(model);dirty=true;
        }
        present.add(u.id);
        const pose={x:p.x,z:p.y,scale:1};
        const cell=p.cell??u.cell;
        const yard=berth(st,p,motion,slots,pose,'gun',u);
        const fire=combat?.get(u.id);
        const street=!death&&yard?.streetFight&&yard.progress!=null?yard:null;
        const column=!motion&&(!fire||pose.pinned)&&!death&&yard?.column;
        const shelter=motion||death||fire&&!pose.pinned?0:pose.cover||0;
        // A gunner only comes up to serve the gun. The standard and
        // escort have no part in the counter-shot and remain under cover.
        const since=fire?(time-fire.started-fire.shot)*fire.speed:0;
        const cover=fire?shelter*smooth(clamp((since-54)/135)):shelter;
        // Wreck physics operates on the gun's individual mesh children.
        if(!column&&model.userData.escort){
          discard(model.userData.escort.root);delete model.userData.escort;dirty=true;
        }
        if(death&&model.userData.team?.bayonet)GloryGunners.release(model.userData.team);
        if(death&&model.userData.recoil!=null&&(model.userData.team||!library||!ready)){
          const t=clamp((time-death.started)/death.duration);
          GloryArtillery.wreck(T,model,death,t);
          moving=moving||t<1;dirty=true;
          continue;
        }
        const facing=motion?p.facing:facings.get(u.id)??(u.facing===0?-1:1);
        const angle=st.cells[cell]?.installationKind?0:.06;
        const standing=Math.cos(angle)*facing<0?angle+Math.PI:angle;
        const rest=yard?.yaw??(yard?standing+angleDelta(standing,yard.angle-Math.PI/2)*yard.blend:standing);
        const previous=model.userData.march;
        let yaw=model.userData.lastYaw??rest,recoil=0,walk;
        if(fire?.aim){
          const target=-Math.atan2(fire.aim.y-pose.z,fire.aim.x-pose.x);
          if(model.userData.fire!==fire){
            model.userData.fire=fire;
            model.userData.before=model.rotation.y;
          }
          const t=time-fire.started,from=model.userData.before;
          const arc=Math.atan2(Math.sin(target-from),Math.cos(target-from));
          yaw=from+arc*smooth(clamp(t/Math.max(1,Math.min(320,fire.shot*.72))));
          const age=(t-fire.shot)*fire.speed;
          if(fire.gunfire)recoil=GloryShot.recoil(fire.gunfire,age);
          else if(!model.userData.salvo&&age>0&&age<475)recoil=Math.min(1,age/63)*(1-smooth(clamp((age-63)/412)));
          moving=moving||age<475||recoil>0;
          model.userData.lastYaw=yaw;
        }else if(motion&&motion.path.length>1){
          const from=previous?.motion===motion?previous.from:model.rotation.y;
          let heading=course(motion,st.width,time,from);
          if(yard&&cell===motion.path.at(-1))heading+=angleDelta(heading,rest)*yard.blend;
          walk=march(model,motion,pose,heading,time);
          yaw=model.userData.lastYaw=walk.heading;
          moving=true;
        }else if(pose.front&&!death){
          const f=pose.front,from=f.from??standing;
          yaw=model.userData.lastYaw=from+angleDelta(from,f.yaw)*f.weight;
        }else if(street){
          const {entryPass,progress,entryAim}=street;
          let heading=rest;
          if(!entryPass&&entryAim){
            const target=-Math.atan2(entryAim.z-pose.z,entryAim.x-pose.x);
            heading+=angleDelta(heading,target)*ease((progress-.76)/.24);
          }
          const weight=Math.min(street.walk,ease((1-progress)/(entryPass?.14:.18)));
          walk=march(model,street.route,pose,heading,time,weight,street);
          yaw=model.userData.lastYaw=walk.heading;
          moving=true;
        }else if(yard?.walk>0&&!death){
          walk=march(model,yard.route,pose,rest,time,yard.walk);
          yaw=model.userData.lastYaw=walk.heading;
          moving=true;
        }else if(yard&&!death){
          // A counter-battery shot can leave the barrel pointing at a wall.
          // Ease the carriage back onto its original line after the volley.
          const turn=angleDelta(yaw,rest),dt=Math.max(0,time-(model.userData.lastTick??time));
          yaw=Math.abs(turn)<.001?rest:yaw+turn*Math.min(1,dt/85);
          if(yaw!==rest)moving=true;
          model.userData.lastYaw=yaw;
        }
        model.userData.lastTick=time;
        if(!walk)model.userData.march=null;
        if(library&&ready){
          // syncMotions has already run for this frame. Consume the same
          // selection clock, rest pose and cancellation as the 2D renderer.
          const idle=library.byName.get(ready);
          let item=idle,tick=0;
          if(fire){
            battlefield.unitMotions.set(u.id,{action:'ready',playing:false});
            const t=GloryShot.drillTime(fire,time);
            // Keep the field crew at the rear. Only the rocket loaders
            // can safely lift a fresh rack from beside the carriage while
            // the cart falls, after all three departures have finished.
            const rack=street&&model.userData.salvo&&since>=808&&fire.segments?.[1];
            const segment=street?(rack||fire.segments?.[0]):t>=0&&fire.segments?.find(s=>t<s.end);
            if(segment){
              item=library.byName.get(segment.name)||idle;
              tick=(t-segment.start)*segment.speed*library.fps/1000;
              if(rack)tick=(item.duration-1)*clamp((since-808)/1470);
              else if(street&&since>0){
                const at=(fire.shot-segment.start)*segment.speed*library.fps/1000;
                tick=at+(item.duration-1-at)*clamp(since/808);
              }
            }
          }else if(street){
            // Lower a selected match while moving, then raise it from
            // the same ready clip just as the pushing bars come away.
            const {progress,entryPass}=street;
            const selected=walk.item?.name.endsWith('捂耳朵')?1:(walk.tick||0)/(idle.duration-1);
            if(!entryPass)tick=(idle.duration-1)*(ease((progress-.8)/.19)+
              clamp(selected)*(1-ease(progress/.16)));
          }else if(walk){
            // Blend out of the real selected stance, including a raised
            // match or sword. Waiting for native move art leaves guns frozen.
            if(walk.item?.name.endsWith('捂耳朵')&&walk.tick===0)item=walk.item;
            else if(motion&&walk.item===idle&&time-motion.started<.21*motion.stepMs)tick=walk.tick;
          }else if(!cover&&(battlefield.unitMotions.has(u.id)||p.moving)){
            // A move restores selection. The crew already returned to
            // that pose when braking; don't drop the match and raise it again.
            if(previous?.item?.name.endsWith('捂耳朵')&&previous.tick===0&&
               battlefield.motionSelection?.id===u.id&&!previous.weight){
              // Artillery's native selection clip ends on the first attack pose.
              battlefield.unitMotions.set(u.id,{action:'attack',playing:false});
            }
            const pose=battlefield.motionPose(u,profile,library,facing,time,!!p.moving);
            item=pose.item||idle;tick=pose.tick;
          }
          const shotAge=fire?.aim?(time-fire.started-fire.shot)*fire.speed:undefined;
          const hit=impacts?.get(u.id),shell=hit?.fire,incoming=salvos?.get(u.id);
          const struck=death||walk?-1:shell?
            (time-shell.started)*shell.speed*.001-(hit.bomb?.burst??shell.impact*shell.speed*.001):
            incoming?(time-incoming.started)*incoming.speed*.001-incoming.charge.salvo[0]:-1;
          const practice=walk||motion||fire||cover||death||struck>=0?null:training?.pose(u.id);
          if(practice!=null)moving=true;
          if(GloryGunners.update(T,model,library,idle,item,tick,model.userData.flip,shotAge,walk,struck,cover,practice,hit?.bomb??!!shell,!!street))dirty=true;
        }
        const s=pose.scale;
        const g=fire?.gunfire,heavy=g?.kind==='shell';
        const shift=recoil*(street&&g?model.userData.bed?3.97:g.light?3.02:4.28:
          heavy?5.08:g?g.light?1.95:2.72:1.32);
        const x=pose.x-Math.cos(yaw)*shift*s,z=pose.z+Math.sin(yaw)*shift*s;
        const rollback=(model.userData.rollback??0)-shift;
        model.userData.rollback=shift;
        const lift=GloryArtillery.roll(model,walk?.delta??rollback,walk?.angle??0,walk?.weight??0,!!street);
        if(model.userData.team){
          const crew=model.userData.team.mesh.position;
          crew.y=-lift;
          // The timber bed skids past the braced crew. Their feet need
          // not travel the full distance of the mortar's recoil.
          crew.x=street?shift:heavy?shift*.76:0;
        }
        if(heavy){
          const age=(time-fire.started-fire.shot)*fire.speed;
          if(age>=0&&age<405){
            const kick=smooth(clamp(age/86))*(1-smooth(clamp((age-96)/283)));
            GloryArtillery.elevate(model,-.151*kick);
          }
        }
        // Lay the field piece almost level for close shot. Return to the
        // drill elevation before the sponge is brought up to the muzzle.
        if(street){
          streetBore(model,street,walk?.weight??0,fire,since);
        }else if(g&&!heavy){
          const age=(time-fire.started-fire.shot)*fire.speed;
          if(age<457){
            const bore=model.userData.bore;
            const pitch=g.kind==='canister'?-.088:.105;
            const level=smooth(clamp((age+612)/479))*(1-smooth(clamp((age-113)/344)));
            GloryArtillery.elevate(model,(pitch-bore.angle)/(bore.loadAngle-bore.angle)*level);
          }
        }
        const groundY=roadHeight(x,z,walk?.weight??0)-.12;
        const y=lift*s+(yard?.column?yard.y:groundY+(yard?(yard.y-groundY)*yard.blend:0));
        const changed=model.position.x!==x||model.position.y!==y||model.position.z!==z||
          model.rotation.y!==yaw||model.scale.x!==s||model.userData.recoil!==recoil;
        if(changed){
          model.position.set(x,y,z);model.scale.setScalar(s);model.rotation.y=yaw;
          model.userData.recoil=recoil;dirty=true;
        }
        if(!model.userData.salvo)model.userData.tube.position.x=(model.userData.tube.userData.restX||0)-recoil*(heavy?2.51:.87);
        // Aim at the deployed crew, after the barrel and carriage have
        // turned. The attacker's blade follows a single man, not the axle.
        const stab=!death&&!motion?assaults?.get(u.id):null;
        if(stab||model.userData.team?.bayonet){
          if(GloryGunners.bayonet(T,model,stab,time))dirty=moving=true;
        }
        if(column&&escort(T,model,column,st,u,ready,time,changed,shelter))dirty=true;
        // Profiles can arrive after the first casualty frame.
        if(death){
          const t=clamp((time-death.started)/death.duration);
          GloryArtillery.wreck(T,model,death,t);
          moving=moving||t<1;dirty=true;
        }
      }
      for(const [id,model] of models)if(!present.has(id)){
        discard(model);models.delete(id);dirty=true;
      }
      for(const [cell,plot] of plots){
        const w=slots.get(cell)??0;
        if(w===plot.weight)continue;
        plot.weight=w;dirty=true;
        const {mesh,origin,apron}=plot;
        if(plot.yard||plot.fieldPost){
          mesh.visible=true;mesh.position.copy(origin);mesh.scale.setScalar(1);
        }else if(st.cells[cell].installationKind){
          mesh.scale.setScalar(1-.96*w);mesh.visible=w<.99;
        }else{
          mesh.visible=true;
          mesh.position.set(origin.x-apron.u*w*9,origin.y,origin.z-apron.v*w*9);
          mesh.scale.setScalar(1-.37*w);
        }
      }
      return shot.sync(time,combat,models,skip)||dirty;
    }
    return {models,layout,ground,berth,sync,clear:shot.clear,get moving(){return moving;}};
  }
  return {create,course};
})();
