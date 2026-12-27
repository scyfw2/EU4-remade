'use strict';
// The armored car shares a sprite sheet with the infantry machine gun,
// and a unit category with cavalry. Only its own profile uses these parts.
window.GloryArmor=(()=>{
  const B=Ew4Battlefield,tau=2*Math.PI;
  const isCar=u=>u?.profile?.includes('.armored_car.');
  const steel=0x536372,blue=0x425263,pale=0x82909a,slate=0x36424e,iron=0x2c313a,
    dark=0x181a20,tyre=0x24242a,silver=0xb3bab7,brass=0xb08246,leather=0x6e4128;
  const clamp=t=>Math.min(1,Math.max(0,t));
  function ease(t){t=clamp(t);return t*t*(3-2*t);}
  const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  const countries=['gbr','spa','others','pru','usa','fra','rus','aus','tur'];

  // All wheel stations share one spoke pattern. The spare is fixed to
  // the fighting compartment, the other four roll about their own axles.
  function wheels(T,root,body){
    const {beam,axle,rim,finish}=GloryMitrailleuse.metalwork(T,root);
    rim(12.9,16.35,2.64,tyre);
    rim(13.8,15.7,2.91,iron);
    rim(16.23,16.62,1.33,dark);
    rim(11.9,13.22,2.71,pale);
    rim(12.65,13.38,2.82,slate);
    for(let i=0;i<12;i++){
      const th=tau*i/12,c=Math.cos(th),s=Math.sin(th);
      beam([2*c,2*s,i%2-.5],[12.3*c,12.3*s,0],1.11,1.18,i%2?steel:pale);
      axle(2.64,2.94,.32,silver,12.28*c,12.28*s,5);
    }
    axle(-3,3.05,3.94,iron,0,0);
    axle(2.96,3.48,3.38,pale,0,0);
    axle(3.36,4.13,2.2,slate,0,0,8);
    axle(4.12,4.42,1.17,brass,0,0,6);
    const spare=finish('spare-wheel');
    body.add(spare);spare.position.set(1,32,24.1);
    const rolling=[];
    for(const x of [-45,45])for(const sign of [-1,1]){
      const swivel=new T.Group(),wheel=spare.clone();
      wheel.name='road-wheel';wheel.position.set(0,0,0);
      if(sign<0)wheel.rotation.y=Math.PI;
      swivel.position.set(x,16.62,24.3*sign);
      swivel.add(wheel);root.add(swivel);
      rolling.push({wheel,swivel,x,sign});
    }
    return rolling;
  }

  function chassis(T,body){
    const {box,beam,axle,horizontal,spindle,finish}=GloryMitrailleuse.metalwork(T,body);
    box(-2,16,0,118,6,26,iron);
    box(-19,22,0,87,7,39,slate);
    box(-18,35,0,87,22,40,blue);
    // Loft the driver's compartment between the two side plates.
    const panel=new T.Shape();
    panel.moveTo(-62,45);panel.lineTo(25,45);panel.lineTo(12,62);
    panel.lineTo(-55,62);panel.closePath();
    const cab=new T.Mesh(new T.ExtrudeGeometry(panel,{depth:39.6,bevelEnabled:false}),
      new T.MeshLambertMaterial({color:steel}));
    cab.position.z=-19.8;body.add(cab);
    box(-21.5,62.2,0,68.6,2.1,40,pale);
    // Slab sides with an angled driver's visor and a shallow sloping roof.
    beam([25,46,0],[12,62,0],2.6,40,blue);
    beam([-62,44,0],[-55,62,0],2.7,40,steel);
    box(-62,34,0,2,21,39,blue);
    // Engine cowling, hinged bonnet and recessed radiator shutters.
    box(41,31,0,38,23,26,blue);
    beam([22,45,0],[60.6,42,0],2.4,27.3,steel);
    beam([22,46.4,0],[61,43.4,0],.94,1.08,pale);
    box(60.7,30,0,2.45,26,26.5,pale);
    box(62,30,0,1.2,22.7,23.4,iron);
    for(let z=-10;z<=10;z+=2)box(62.9,29.8,z,.78,21,.78,steel);
    box(63.45,29.8,0,.55,21,1,silver);
    box(63.37,40.1,0,.83,1.5,22.81,pale);
    spindle([56,43,0],[56,45.3,0],1.51,brass);
    box(65.3,13.7,0,2,3.1,55,slate);
    box(65.83,14.96,0,1.65,.69,55,pale);
    for(const x of [-45,45]){
      axle(-24,24,2.02,iron,x,16.55);
      for(const s of [-1,1]){
        for(let i=0;i<3;i++){
          const k=10-i*2;
          for(const f of [-1,1])beam([x,14+i,s*15],[x+f*k,17+i,s*15],.91,2.1,i===0?steel:iron);
        }
        // Segmented rolled mudguards. The flat central section bridges
        // the spring travel with the wheel arches on either end.
        const lip=[[-20,22],[-15,33],[-9,36.8],[9,36.8],[15,33],[20,22]];
        for(let i=1;i<lip.length;i++){
          const [a,b]=lip[i-1],[c,d]=lip[i];
          beam([x+a,b,22*s],[x+c,d,22*s],1.46,14,blue);
          beam([x+a,b,29*s],[x+c,d,29*s],1.88,.9,pale);
        }
      }
    }
    for(const s of [-1,1]){
      box(-.3,12.7,24*s,50,1.9,10,slate);
      for(let j=0;j<3;j++)box(0,13.65,s*(22+j*2.4),48,.4,.4,pale);
      beam([54,14,s*13],[65,14,s*13],1.9,3,iron);
      box(54,36,16*s,2,2,10,iron);
      horizontal(54,58,3.78,slate,37.5,18.3*s,12,4.2);
      horizontal(58,59.15,4.3,brass,37.5,18.3*s);
      horizontal(59.15,59.93,3.48,0xffe5ac,37.5,18.3*s,14,2.95);
      box(41,38,13.4*s,24,9,.82,slate);
      for(let j=0;j<8;j++)beam([31+3*j,34,13.8*s],[30+3*j,41.5,13.8*s],1.23,1.17,pale);
      for(const x of [27.6,55.7])box(x,33,13.4*s,1.65,18,1.05,iron);
      // Inspection lids, raised rain strips and bolted door frames.
      box(-19,40,20.25*s,26,29,1,iron);
      box(-19,40,20.95*s,24.6,27.8,1,steel);
      box(-24,49,21.62*s,9,1,1.17,iron);
      for(const y of [32,46])box(-31,y,21.61*s,3.91,2,1.2,pale);
      box(8.5,51,20.36*s,18,5.38,1,iron);
      box(8.5,51,20.85*s,15,2.54,1,dark);
      box(8.5,54,21.32*s,19.38,1.19,3.2,pale);
      beam([21.59,51,9*s],[17.55,56.2,9*s],2.91,14,dark);
      beam([18,56,9*s],[21,58,9*s],1.58,15.6,pale);
      for(const x of [-58,-35,19])box(x,38,20.39*s,1.32,28,.94,slate);
      box(-20,56.4,20.22*s,72,1.42,.9,slate);
      for(let j=0;j<14;j++)
        axle(20.4*s,21.19*s,.54,silver,-56+j*5.25,56.4,6);
      for(const x of [-58,-35,19])for(let j=0;j<6;j++)
        axle(20.5*s,21.18*s,.53,pale,x,27+j*4.7,6);
      box(-63.4,34,9*s,1.72,18,15.4,slate);
      box(-64.32,35,9*s,1.11,15.81,14,blue);
      horizontal(-65.5,-63.2,1.77,0x972f20,23,16*s);
    }
    // Leather wheel carrier, luggage rack and a strapped tool chest.
    for(const x of [-7,9]){
      box(x,32,27.15,1.81,30.6,1.12,leather);
      for(const y of [17,47])box(x,y,23.87,1.81,1.05,7.55,leather);
      box(x,27,27.8,2.01,2.51,.7,brass);
    }
    box(-1,23,-23,31,13,6,slate);
    box(-1,30,-23,32,1.68,7,pale);
    for(const x of [-10,8])box(x,24,-26.11,2,15,1.12,leather);
    box(-52,65.15,0,12,4,30,0x77745d);
    for(const z of [-11,11])box(-52,65.53,z,12.5,4.51,2.3,leather);
    finish('riveted-hull');
  }

  function crew(T,turret,variant){
    const team=GloryFoot.build(T,5,variant,1,false);
    const p=team.actors[0].parts;
    team.place(p.coat,[0,0,0]);
    team.place(p.head,[0,21.7,0]);
    for(const s of [-1,1]){
      const elbow=[4,9,s*9],grip=[14,14.8,s*3.6];
      team.align(p['sleeve'+s],elbow,[0,18,s*6.97],11.55);
      team.align(p['cuff'+s],grip,elbow,10);
      team.place(p['hand'+s],grip);
    }
    team.commit();
    team.mesh.name='machine-gunner';
    team.mesh.position.set(-5.6,7.9,0);team.mesh.scale.setScalar(.72);
    turret.add(team.mesh);
    return team.mesh;
  }
  function cupola(T,body,variant){
    const turret=new T.Group();
    body.add(turret);turret.position.set(-16,63.4,0);
    const {box,beam,horizontal,spindle,finish}=GloryMitrailleuse.metalwork(T,turret);
    const plate=(bottom,top,r,c)=>spindle([0,bottom,0],[0,top,0],r,c,24);
    plate(0,2.3,21.8,iron);plate(2.3,3.45,21.55,pale);
    plate(3.45,13.7,20,blue);plate(13.7,14.73,20.5,pale);
    plate(14.75,14.94,18,iron);plate(14.95,15,13.5,dark);
    for(let i=0;i<20;i++){
      const c=Math.cos(i*tau/20),s=Math.sin(i*tau/20);
      for(const y of [5.14,12.22])spindle([19.6*c,y,19.6*s],[20.67*c,y,20.67*s],.5,pale,6);
    }
    for(const s of [-1,1]){
      box(15,19.51,s*9,1.9,11,12,steel);
      box(15,25.1,s*9,2.28,1.1,12.5,pale);
      box(16.01,19.51,s*7,.58,7,1.1,slate);
      box(4.55,18.25,s*2.74,1.46,5.6,1.46,leather);
      for(const z of [5,13])horizontal(15.8,16.67,.62,silver,23,z*s,6);
    }
    beam([-16,13,0],[-18.5,24,0],2,20,blue);
    box(-18.5,24,0,2.22,1.17,20.6,pale);
    box(11,18.49,0,11.96,4.74,5.2,iron);
    box(9,20.88,0,8.33,.8,4.5,pale);
    box(9,17.5,6.2,6,5.5,6.29,0x756d46);
    for(let i=0;i<7;i++)horizontal(8.2,11.46,.36,brass,20.48+Math.sin(i*.44),2.5+i,6);
    finish('armored-cupola');
    const man=crew(T,turret,variant);
    horizontal(16,45,2,slate,0,0,16);
    horizontal(17,43,2.21,steel,0,0,16);
    for(const x of [17.5,19.1,39,41,43])horizontal(x,x+.9,2.39,iron,0,0,16);
    horizontal(44,48.3,1.1,iron,0);
    horizontal(47,49.5,1.77,pale,0);
    horizontal(49.5,49.75,1.28,dark,0);
    box(42,2.8,0,.75,2.18,.7,iron);
    const gun=finish('water-jacket');
    gun.position.y=19.3;
    const muzzle=new T.Object3D();muzzle.position.x=49.8;gun.add(muzzle);
    // The original emitter supplies smoke and sound. A small 3D flash
    // stays attached through elevation, camera rotation and barrel recoil.
    const flash=new T.Mesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffde83}));
    flash.visible=false;muzzle.add(flash);
    return {turret,man,gun,muzzle,flash};
  }
  function build(T,variant){
    const car=new T.Group(),body=new T.Group();
    car.name='armored-car';car.add(body);
    chassis(T,body);
    car.userData={body,wheels:wheels(T,car,body),...cupola(T,body,variant)};
    return car;
  }

  // World yaw is positive towards -Z. Roll by the distance travelled
  // on each side of the chassis so that the inside wheels turn less.
  function drive(car,distance,yaw,steering,pace,phase){
    const {wheels,body}=car.userData;
    for(const {wheel,swivel,x,sign} of wheels){
      if(x>0)swivel.rotation.y=steering*.31;
      wheel.rotation.z-=sign*(distance+yaw*swivel.position.z)/16.62;
    }
    body.position.y=pace*.66*Math.sin(phase);
    body.rotation.x=pace*.014*Math.sin(phase*.65)-steering*.025;
    body.rotation.z=pace*.011*Math.sin(phase*1.27);
  }
  function aim(car,yaw,pitch,elapsed){
    const {turret,gun,man,flash}=car.userData;
    turret.rotation.y=yaw;
    const cycle=elapsed>=0&&elapsed<.8?(elapsed*10)%1:1;
    const kick=Math.sin(Math.PI*Math.sqrt(cycle))*(1-cycle);
    gun.position.x=-1.28*kick;gun.rotation.z=pitch+.011*kick;
    man.position.x=-5.6-.56*kick;
    flash.visible=cycle<.46;
    if(flash.visible){
      const k=Math.sin((cycle+.048)*Math.PI/.526);
      flash.scale.set(7*k,2.7*k,2.7*k);flash.position.x=6*k;
    }
  }

  // Lose steering and brake on the intact wheels. The turret coasts on
  // its ring even after the gunner falls into the open fighting compartment.
  function wreck(car,death,t,yaw=0,pinned=false){
    const d=car.userData,{body,turret,man,gun,flash,wheels}=d;
    const {kind,seed=0}=death;
    const shell=kind==='shell',fire=kind==='fire',blade=kind==='blade',spent=kind==='attrition';
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const dx=c*(death.dx??-1)-s*(death.dz??0),dz=s*(death.dx??-1)+c*(death.dz??0);
    const {base,azimuth,pitch,roll,spin,seat}=d.wreck??={
      base:car.position.clone(),azimuth:turret.rotation.y,pitch:gun.rotation.z,
      roll:wheels.map(w=>w.wheel.rotation.z),spin:man.rotation.z,seat:pinned?man.position.y:7.9
    };
    // The cars of a pair peel apart, leaving the centre lane unobstructed.
    const sign=Math.sign(base.z)||Math.sign(dz)||1;
    const wait=(base.z>0? .089:.006)+.024*seed;
    const p=clamp((t-wait)/(1-wait));
    const shock=ease(p/.082)*(1-ease((p-.082)/.23));
    const force=shell?1:blade? .64:fire? .41:spent?0:.29;
    const failing=ease((p-(fire? .17:0))/.59);
    const slide=1-(1-clamp(p/.52))**2;
    const settling=Math.sin(failing*Math.PI);
    const stagger=blade?14:fire?5:spent?0:shell?dx*14:6;
    const arc=pinned?0:stagger*slide+force*dx*shock*4;
    const turn=pinned?0:sign*force*slide*(blade? .41:.19);
    const side=pinned?0:sign*(slide*force*9+failing*3.4);
    car.position.x=base.x+arc*car.scale.x;
    car.position.z=base.z+side*car.scale.z;
    car.rotation.y=-turn;
    flash.visible=false;

    const collapse=shell?failing:fire?failing*.62:blade?failing*.36:0;
    body.rotation.z=-.092*collapse-.035*shock*force;
    body.rotation.x=sign*(.115*collapse+.085*force*shock-.035*force*settling);
    body.position.y=-4.6*collapse+force*3.6*shock;
    const dip=ease((p-.055)/.339);
    man.rotation.z=spin-.64*dip+.131*shock;
    man.position.y=seat+shock*2.3-(15.1+seat)*dip;
    man.position.x=-5.6-6.1*dip;
    // Lower the jacket without passing through the roof of the cab.
    gun.rotation.z=pitch+(-.194-pitch)*dip+.029*shock;
    gun.position.x=-1.54*shock;
    turret.rotation.y=azimuth+(blade?-.92:.69)*sign*force*ease(p/.72);
    turret.rotation.x=sign*collapse*.082;
    turret.position.y=63.4+shell*7.9*ease(p/.12)*(1-ease((p-.12)/.185))-collapse*1.72;
    turret.position.z=sign*collapse*5.3;

    for(const [i,{wheel,swivel,x,sign:side}] of wheels.entries()){
      const wobble=x>0?-sign*force*(.45*slide+.22*shock):0;
      swivel.rotation.y=wobble;
      wheel.rotation.z=roll[i]-side*(arc-turn*swivel.position.z)/16.62;
      if(x>0&&sign===side){
        if(shell){
          // The hub tears away. Bounce once, then let the rim fall
          // flat on the outboard side of the disabled car.
          const u=ease((p-.046)/.69),tip=ease((u-.35)/.65);
          const theta=tip*Math.PI*.5;
          swivel.rotation.x=sign*theta;
          swivel.position.x=x+21*u;
          swivel.position.z=side*(24.3+35*u);
          swivel.position.y=16.62*Math.cos(theta)+4*Math.sin(theta)+
            13*Math.sin(u*Math.PI)+2.8*Math.sin(tip*Math.PI);
          wheel.rotation.z=roll[i]-side*(arc+30*u)/16.62;
        }else if(fire||blade){
          swivel.rotation.x=sign*.67*collapse;
          swivel.position.z=side*(24.3+8*collapse);
          swivel.position.y=16.62-3*collapse;
        }
      }
    }
    const scar=ease((p-.09)/.57)*(fire? .83:shell? .64:spent?0:.18);
    const fade=ease((p-.817)/.183);
    car.traverse(m=>{
      if(!m.isMesh||m===flash)return;
      const mat=m.material;
      mat.color.setScalar(1-scar);
      if(mat.transparent!==(fade>0)){mat.transparent=fade>0;mat.needsUpdate=true;}
      mat.opacity=1-fade;m.castShadow=fade<.69;
    });
    car.visible=t<1;
  }

  function formation(T,u){
    const g=new T.Group(),pair=u.profile.endsWith('.1');
    const variant=Math.max(0,countries.indexOf(u.profile.split('.')[2]));
    g.name='armored_car';g.userData={profile:u.profile};
    // Stagger both cars within the hex. Their order matches the two
    // original machine-gun cues, including mirrored formations.
    for(const [x,z] of pair?[[4,-10.1],[-4,10.1]]:[[0,0]]){
      const car=build(T,variant);
      car.scale.setScalar(pair ? .269:.328);
      car.userData.offset=x;car.position.set(x,0,z);g.add(car);
    }
    return g;
  }

  function create(T,scene,height,discard,berth){
    const models=new Map();
    let moving=false;
    function sync(st,motions,facings,time,combat,deaths,slots,training){
      const present=new Set();
      let dirty=false;
      moving=false;
      for(const u of st.units){
        if(!isCar(u)||u.constructionTurns)continue;
        const motion=motions.get(u.id),p=motion?B.pose(motion,st.width,time):B.point(u.cell,st.width);
        const cell=p.cell??u.cell;
        if(st.cells[cell]?.sea)continue;
        const profile=visualProfile(u,st),lib=libraries.get(profile.library);
        if(!lib)battlefield.requestLibrary(profile.library);
        present.add(u.id);
        const death=deaths?.get(u.id);
        let g=models.get(u.id);
        if(g&&(g.userData.profile!==u.profile||g.userData.lost&&!death)){discard(g);g=null;}
        if(!g){
          g=formation(T,u);scene.add(g);models.set(u.id,g);
          g.rotation.y=(facings.get(u.id)??(u.facing===0?-1:1))<0?Math.PI:0;
        }
        const d=g.userData;
        const pos={x:p.x,z:p.y,scale:1};
        const court=berth(st,p,motion,slots,pos,'armor',u);
        const floor=court?(x,z)=>height(x,z)*(1-court.blend)+court.y*court.blend:height;
        // Take cover or reply from the current parking place. During a
        // siege only the gunner, turret and gun should move.
        if(!death||pos.pinned)d.pinned=!!pos.pinned&&!motion;
        const pinned=d.pinned&&!motion&&d.placed;
        const x=pinned?g.position.x:pos.x,z=pinned?g.position.z:pos.z;
        const scale=pinned?g.scale.x:pos.scale,y=pinned?g.position.y:floor(x,z);
        const facing=(facings.get(u.id)??(u.facing===0?-1:1))<0?Math.PI:0;
        const rest=court?.yaw??(court?facing+delta(facing,court.angle-Math.PI/2)*court.blend:facing);
        const fall=death?clamp((time-death.started)/death.duration):0;
        if(death&&d.placed){
          d.lost=true;
          for(const car of g.children)wreck(car,death,fall,g.rotation.y,pinned);
          moving=moving||fall<1;dirty=true;
          continue;
        }
        const fire=combat?.get(u.id);
        const selected=!pinned&&battlefield.motionSelection?.id===u.id&&!(court?.blend>.02);
        if(!motion&&!fire&&lib&&battlefield.unitMotions.has(u.id))
          battlefield.motionPose(u,profile,lib,facings.get(u.id)??1,time,false);
        const cover=motion||fire||death?0:pos.cover||0;
        const drill=pinned||motion||fire||death||cover||court?.walk?null:training?.pose(u.id);
        const active=!!(motion||fire||death||cover||drill!=null);
        const desired=selected ? .26:0;
        if(d.placed&&!active&&!d.active&&(!court||g.rotation.y===rest)&&d.rest===desired&&g.position.x===x&&
          g.position.z===z&&g.position.y===y&&g.scale.x===scale)continue;
        const dt=Math.max(0,Math.min(90,time-(d.last??time)));
        let yaw=g.rotation.y,pace=0,steer=0,travel=0,turn=0;
        if(motion?.path.length>1){
          if(d.motion!==motion)d.startYaw=yaw;
          yaw=GloryBatteries.course(motion,st.width,time,d.startYaw);
          if(court&&cell===motion.path.at(-1))yaw+=delta(yaw,rest)*court.blend;
          const t=(time-motion.started)/motion.stepMs,n=motion.path.length-1;
          pace=ease((t-.06)/.24)*ease((n-t)/.2);
          turn=delta(g.rotation.y,yaw);
          steer=Math.tanh(turn*87/Math.max(1,dt));
          if(d.placed)travel=Math.hypot(x-g.position.x,z-g.position.z)/scale;
        }
        if(court&&!motion&&!pinned){
          yaw=rest;pace=court.walk||0;
          if(d.placed){
            travel=Math.hypot(x-g.position.x,z-g.position.z)/scale;
            turn=delta(g.rotation.y,yaw);
          }
        }
        d.motion=motion;d.active=active;d.placed=true;d.last=time;
        g.position.set(x,y,z);g.rotation.y=yaw;g.scale.setScalar(scale);
        const c=Math.cos(yaw),s=Math.sin(yaw);
        d.rest=desired;
        for(const car of g.children){
          const part=car.userData,k=car.scale.x*scale;
          // Dress the pair closer to abreast on the same narrow apron.
          if(!pinned)car.position.x=part.offset*(1-.75*(court?.frontage||0));
          const cx=x+scale*(c*car.position.x+s*car.position.z);
          const cz=z+scale*(c*car.position.z-s*car.position.x);
          if(!pinned){
            // Seat each chassis on its own pair of axles across a slope.
            const ground=(a,b)=>floor(cx+k*(a*c+b*s),cz+k*(b*c-a*s));
            const fore=ground(45,0),aft=ground(-45,0);
            car.position.y=((fore+aft)/2-y)/scale;
            car.rotation.set(Math.atan2(ground(0,-24)-ground(0,24),48*k),0,Math.atan2(fore-aft,90*k),'ZXY');
            // A corner and the initial pivot carry the rear car on
            // a different arc even before the formation centre advances.
            const arc=(travel+turn*car.position.z)/car.scale.x;
            drive(car,arc,turn,steer,pace,-part.wheels[1].wheel.rotation.z*3);
          }
          let azimuth=part.turret.rotation.y,pitch=part.gun.rotation.z,elapsed=-1,lean=0;
          if(fire?.aim){
            if(d.fire!==fire){part.base=azimuth;part.startPitch=pitch;}
            const t=time-fire.started;
            const lock=ease(t/Math.max(1,fire.shot));
            elapsed=(t-fire.shot)*fire.speed*.001;
            // Rotate around this car's actual turret ring, not the hex
            // centre. The chassis never travels to the defender's cell.
            const dx=fire.aim.x-cx+16*k*c,dz=fire.aim.y-cz-16*k*s;
            const target=-Math.atan2(dz,dx)-yaw;
            azimuth=part.base+delta(part.base,target)*lock;
            const drop=height(fire.aim.x,fire.aim.y)+7-(y+scale*car.position.y+k*82.7);
            const angle=Math.max(-.19,Math.min(.11,Math.atan2(drop,Math.hypot(dx,dz))));
            pitch=part.startPitch+(angle-part.startPitch)*lock;
          }else if(drill!=null){
            // The cars cover opposite sectors, stopping on high and low
            // aiming marks before centring. Never run the firing clock.
            const t=drill*3.6-(car.position.z>0?.15:0);
            const sector=car.position.z>0?-1:1;
            const acquire=ease(t/.82),sweep=ease((t-1.12)/1.17),home=ease((t-2.66)/.74);
            const outer=sector*1.37,inner=-sector*(g.children.length>1?.56:1.06);
            const angle=desired+(outer-desired)*acquire+(inner-outer)*sweep;
            azimuth=angle+(desired-angle)*home;
            pitch=.105*ease((t-.29)/.48)-.254*ease((t-1.54)/.61)+.149*home;
            lean=ease((t-.36)/.43)-ease((t-.98)/.38)
              +ease((t-1.88)/.39)-ease((t-2.55)/.42);
          }else{
            const gap=delta(azimuth,desired);
            azimuth+=Math.sign(gap)*Math.min(Math.abs(gap),dt*.006);
            pitch-=Math.sign(pitch)*Math.min(Math.abs(pitch),dt*.00074);
            if(Math.abs(gap)>.001||Math.abs(pitch)>.001)d.rest=null;
          }
          aim(car,azimuth,pitch,elapsed);
          // The gunner ducks into the cupola. Leave the chassis parked.
          part.man.position.y=7.9-16*cover-1.8*lean;
          part.man.rotation.z=-.46*cover-.13*lean;
        }
        d.fire=fire;
        if(death){
          d.lost=true;
          for(const car of g.children)wreck(car,death,fall,g.rotation.y);
        }
        moving=moving||(death?fall<1:active||d.rest==null);dirty=true;
      }
      for(const [id,g] of models)if(!present.has(id)){
        discard(g);models.delete(id);dirty=true;
      }
      return dirty;
    }
    return {models,sync,get moving(){return moving;}};
  }
  return {isCar,create,build,drive,aim,wreck};
})();
