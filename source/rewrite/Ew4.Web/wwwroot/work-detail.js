'use strict';
// Transient line-infantry details. They do not replace or create game units.
// Each scene uses the campaign clock. Each demolished face has its own normal.
window.GloryWorkDetail=(()=>{
  const F=GloryFoot,pi=Math.PI;
  const clamp=x=>Math.min(1,Math.max(0,x));
  function ease(a,b,t){const k=clamp((t-a)/(b-a));return k*k*(3-2*k);}
  const pulse=(t,a,b,c,d)=>ease(a,b,t)*(1-ease(c,d,t));
  function uniform(st,owner){
    const country=st.factions?.find(f=>f.id===owner)?.country??owner;
    let ready='';
    if(typeof visualProfile==='function'){
      for(const key of [country,'others']){
        const unit={owner,profile:'ew4.unit.'+key+'.line_infantry.0'};
        ready=visualProfile(unit,st)?.motions?.ready;
        if(ready)break;
      }
    }
    return GloryInfantry.uniform(ready||'',country);
  }

  // Bucket centre, tilt and lip are in actor coordinates. Grip points rotate
  // around the trunnions and stay within arm's reach through the cast.
  function carry(t){
    const dip=pulse(t,.42,.74,.78,1.02),lift=pulse(t,.72,1.02,1.31,1.82);
    const angle=.055-.42*dip+1.88*pulse(t,.81,1.17,1.36,1.8);
    const c=Math.cos(angle),s=Math.sin(angle);
    const x=14.3+2.6*dip+6.5*lift,y=38-10.9*dip+18.2*lift;
    return {x,y,c,s,angle,dip,lipX:x+6.67*c+6.5*s,lipY:y-6.67*s+6.5*c};
  }
  function bucket(T,group){
    const root=new T.Group();
    function ring(top,bottom,h,y,tone,open=false){
      const g=new T.CylinderGeometry(top,bottom,h,12,1,open);
      const m=new T.Mesh(g,new T.MeshLambertMaterial({color:tone,side:T.DoubleSide}));
      m.position.y=y;m.castShadow=true;root.add(m);
      return m;
    }
    const staves=ring(6.73,5.04,12.6,0,0xc17837,true);
    const p=staves.geometry.attributes.position,colors=[];
    for(let i=0;i<p.count;i++){
      const value=.77+.18*Math.cos(i%13*pi);
      colors.push(value,value,value);
    }
    staves.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    staves.material.vertexColors=true;
    ring(5.28,5.05,.85,-6.2,0x6e4a27);
    ring(5.71,5.54,.91,-4.31,0x454347,true);
    ring(6.88,6.7,1.04,5.51,0x4f5254,true);
    ring(6.91,6.9,.47,6.22,0xd3a667,true);
    const water=ring(6.47,6.4,.31,5.41,0x77cdf2);
    group.add(root);
    return {root,water};
  }

  // All three streams, airborne drops and splash crowns share one draw call.
  // The same buffer throws short splinters or clods at tool contact.
  function spray(T,root,wet){
    const geo=wet?new T.IcosahedronGeometry(1,1):new T.BoxGeometry(2,2,2);
    const mat=wet?new T.MeshPhongMaterial({transparent:true,opacity:.76,depthWrite:false,shininess:56,specular:0x667799,emissive:0x152732}):new T.MeshLambertMaterial();
    const mesh=new T.InstancedMesh(geo,mat,3*68),tint=new T.Color();
    mesh.frustumCulled=false;mesh.count=0;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    // Draw water after the translucent flame layer, still depth-tested
    // against the bucket, the crew and solid buildings.
    if(wet)mesh.renderOrder=6;
    mesh.name=wet?'bucket-spray':'work-chips';root.add(mesh);
    const item=new T.Object3D();
    function put(x,y,z,w,h,d,tilt,yaw,color){
      item.position.set(x,y,z);item.scale.set(w,h,d);
      item.rotation.set(0,yaw,tilt,'YXZ');item.updateMatrix();
      mesh.setColorAt(mesh.count,tint.setHex(color));mesh.setMatrixAt(mesh.count++,item.matrix);
    }
    function commit(){
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    }
    return {mesh,put,commit};
  }

  function hose(site,man,t){
    const {size,ground,particles}=site;
    const {x,z,c,s,yaw,base,reach,index}=man;
    const {put}=particles;
    // Sample past lip poses, not the current bucket. Drops that have left
    // the bucket keep their ballistic trajectories while the men recover.
    for(let j=0;j<44;j++){
      const launch=.968+.397*j/43;
      const spray=j%3===0;
      const flight=.373+(spray?.014:.002)*Math.sin(j*5.26+index);
      const q=(t-launch)/flight;
      if(q<0||q>=1)continue;
      const lip=carry(launch),phase=pi*j/43,noise=2.399*j+index;
      const spread=(spray?.52+2.12*q:.12+.47*q)*Math.sin(noise);
      const arc=7.3+(spray?1.7:.21)*Math.cos(noise*.63);
      const far=reach+(spray?2.1:.19)*Math.cos(noise*.41)-3.1*j/43;
      const u=lip.lipX*size*(1-q)+far*q;
      const dx=x+u*c+spread*s,dz=z-u*s+spread*c;
      const first=base+lip.lipY*size,land=ground(x+far*c,z-far*s)+.25;
      const y=first*(1-q)+land*q+arc*4*q*(1-q);
      const tilt=Math.atan2(land-first+arc*4*(1-2*q),far-lip.lipX*size);
      const radius=(.32+.59*Math.sin(phase))*(1-.49*q)*(spray?.64:1);
      put(dx,y,dz,(spray?1.8:3.4)*radius,radius,radius*1.53,tilt,yaw,
        spray?0xc8edff:j%2===0?0x418fc3:0x64b7d8);
    }
    for(let j=0;j<24;j++){
      const q=(t-1.336-j*.015)/.329;
      if(q<0||q>=1)continue;
      const a=2.399*j+index,r=.5+.5*Math.sin(j*13.18),k=q*(2.2+4.6*r);
      const u=x+c*(reach-1.4)+Math.cos(a)*k,v=z-s*(reach-1.4)+Math.sin(a)*k;
      const radius=.51*(1-q);
      put(u,ground(u,v)+.27+4*q*(1-q)*(2.2+3.3*r),v,radius,radius*1.88,radius,q*pi,-a,0xd4f4ff);
    }
  }
  function douse(site,man,t,p){
    const {x,y,c,s,angle,dip}=carry(t);
    const grips={};
    for(const side of [-1,1])grips[side]={point:[x+1.9*s,y+1.9*c,side*6.43],hold:1};
    p.staff={axis:[s,c,0],grips};
    p.crouch=.49*dip;p.cover=.44*dip;
    F.pose(man.team,man.team.actors[0],[0,0,0],p);
    const {root,water}=man.pail;
    root.position.set(x,y,0);root.rotation.z=-angle;
    const amount=1-ease(.928,1.34,t);
    water.visible=amount>.05;
    water.scale.setScalar(.79+.21*amount);
    water.position.y=-5.83+11.24*amount;
    hose(site,man,t);
  }
  const stagger=.061;
  function chip(site,man,t){
    const soil=site.kind==='trench';
    const {cycle,phase,y:height}=F.contact(soil?'trench':'fence',t);
    const q=phase*(soil?.99:.72)/.42;
    if(cycle<0||cycle>(soil?1:2)||q>1)return;
    const {face,c,s,base}=man;
    for(let n=0;n<14;n++){
      const a=n*2.4+cycle+man.index,r=.5+.5*Math.cos(13.42*a);
      const across=q*Math.cos(a)*(3+3.7*r)*site.fit,out=q*(Math.sin(a)*3+2.4)*site.fit;
      const u=face.x+c*out+s*across,v=face.z-s*out+c*across;
      const y=site.ground(u,v)*q+(base+.055+height*site.size)*(1-q);
      const scale=(.21+.48*r)*(1-q)*site.fit;
      site.particles.put(u,y+4*q*(1-q)*(1.8+3*r),v,scale*(soil?1:2.2),scale*.66,scale*.8,
        q*5.7,a+man.yaw,soil?(n%2?0x95613a:0xc79a67):(n%2?0xdfaf6e:0x845732));
    }
  }

  // Rebuild the static work at its original terrain anchor. Track each
  // face's own vertex span, including unequal runs at the open corners.
  function ruin(T,site){
    const {kind,cell,group,ground,base}=site;
    const obj=GloryDefenses.build(T,kind,cell,1,'',{fit:site.fit});
    obj.position.set(group.position.x,base+.18,group.position.z);
    GloryDefenses.poseWork(obj,{},site.height);
    obj.position.set(0,base+.18,0);group.add(obj);
    site.faces=obj.userData.faces;
    const mesh=obj.children[0],geometry=mesh.geometry;
    const pos=geometry.attributes.position,flat=pos.array.slice(),y0=new Float32Array(pos.count);
    for(let i=0;i<flat.length;i+=3)y0[i/3]=Math.max(-2.4,Math.min(2.4,ground(flat[i],flat[i+2])-base))-.18;
    mesh.frustumCulled=false;
    pos.setUsage(T.DynamicDrawUsage);
    if(window.GloryAtlas)GloryAtlas.finish(T,mesh.material,'stone');
    let deformed=false;
    return t=>{
      mesh.visible=t<2.48;
      if(!mesh.visible)return;
      if(t<.54&&!deformed)return;
      deformed=t>=.54;
      const a=pos.array;
      const trench=kind==='trench',fence=kind==='fence';
      let start=0;
      for(const [j,face] of site.faces.entries()){
        const {nx,nz}=face;
        for(let i=start;i<face.end;i+=3){
          const x=flat[i],y=flat[i+1]-y0[i/3],z=flat[i+2];
          const edge=Math.abs((x-face.x)*nz-(z-face.z)*nx);
          const k=t-j*stagger-Math.min(.078,edge*.007);
          const first=ease(.55,.89,k),second=ease(1.27,1.62,k);
          const last=ease(1.99,2.21,k);
          const fallen=fence?.29*first+.48*second+.23*last:
            trench?.47*ease(.54,1.15,k)+.53*ease(1.53,2.17,k):
            .16*first+.59*second+.25*last;
          const lift=Math.max(0,y-.18);
          const shift=fence?lift*Math.sin(1.47*fallen):lift*(trench?1:.46)*fallen;
          const height=y*(fence?Math.cos(1.47*fallen):1-.92*fallen);
          a[i]=x+nx*shift;
          a[i+1]=y0[i/3]+height-.85*fallen-1.38*last;
          a[i+2]=z+nz*shift;
        }
        start=face.end;
      }
      pos.needsUpdate=true;geometry.computeVertexNormals();
    };
  }

  // Prefer a dry approach. In a city keep the team on the outside of the
  // façade. Elsewhere leave the central ranks of an occupied hex free.
  function lane(height,origin,radius){
    let best=0,score=Infinity;
    for(const a of [0,-.58,.58,-1.17,1.17,-1.93,1.93,pi]){
      let cost=Math.abs(a);
      for(const u of [-.56,0,.56]){
        const at=r=>height(origin.x+Math.sin(a+u)*r,origin.y+Math.cos(a+u)*r);
        const h=at(radius),g=at(radius+4);
        cost+=4*Math.max(0,2-h,2-g)+.64*Math.abs(g-h);
      }
      if(cost<score){best=a;score=cost;}
      if(!score)break;
    }
    return best;
  }
  function assemble(T,scene,st,job,height,positions){
    const {cell,anchor,kind,owner}=job,wet=job.type==='fire';
    const origin=anchor||positions.get(cell)||Ew4Battlefield.point(cell,st.width);
    const built=!!st.cells[cell].buildingKind,radius=built?27.4:21.3;
    const yaw=wet?lane(height,origin,radius):0;
    const group=new T.Group(),c=Math.cos(yaw),s=Math.sin(yaw);
    group.name=wet?'fire-brigade':'pioneer-detail';
    group.position.set(origin.x,0,origin.y);group.rotation.y=yaw;
    const ground=(x,z)=>height(origin.x+x*c+z*s,origin.y+z*c-x*s);
    const fit=anchor?.fit??1,size=wet?.337:.315*fit;
    const site={group,base:ground(0,0),height,ground,kind,cell,size,fit,wet,men:[],particles:spray(T,group,wet)};
    if(!wet)site.collapse=ruin(T,site);
    const nation=uniform(st,owner);
    for(let index=0;index<(wet?3:site.faces.length);index++){
      const team=F.build(T,1,nation,1,false,!wet);
      const pivot=new T.Group();
      const face=site.faces?.[index];
      const turn=wet?pi/2+(index-1)*.55:face.yaw-pi/2;
      const c=Math.cos(turn),s=Math.sin(turn);
      const reach=wet?radius:F.contact(kind==='trench'?'trench':'fence',0).x*size;
      const x=(face?.x??0)-c*reach,z=(face?.z??0)+s*reach;
      pivot.add(team.mesh);group.add(pivot);pivot.scale.setScalar(size);pivot.rotation.y=turn;
      const man={pivot,team,index,c,s,x,z,face,reach,yaw:turn,base:ground(x,z)};
      if(wet)man.pail=bucket(T,pivot);
      man.materials=[];
      pivot.traverse(obj=>{
        if(!obj.isMesh)return;
        obj.material.transparent=true;obj.material.forceSinglePass=true;man.materials.push(obj.material);
      });
      site.men.push(man);
    }
    scene.add(group);return site;
  }
  function animate(site,t){
    const {ground,particles,wet}=site;
    particles.mesh.count=0;
    if(site.collapse)site.collapse(t);
    for(const man of site.men){
      const time=t-man.index*(wet?.184:stagger),end=wet?2.365:2.61;
      man.pivot.visible=time>0&&time<end;
      if(!man.pivot.visible)continue;
      const {pivot,c,s,team,x,z}=man;
      const entered=pulse(time,0,wet?.58:.41,end-.46,end);
      const step=(1-entered)*(wet?6.4:Math.min(4.3*site.fit,Math.max(0,x*c-z*s-5.8*site.fit)));
      const u=x-c*step,v=z+s*step;
      pivot.position.set(u,ground(u,v)+.055,v);
      const alpha=pulse(time,0,.13,end-.15,end);
      for(const m of man.materials)m.opacity=alpha;
      const pose={ready:0,aim:0,recoil:0,load:0,fall:0,walk:.77*Math.sin(entered*pi),
        cadence:man.index*1.47-step/site.size*2*pi/57};
      if(wet)douse(site,man,time,pose);
      else{
        pose.work={type:site.kind==='trench'?'trench':'fence',t:time,index:0,
          side:man.index===0?-1:1,weight:pulse(time,.07,.41,2.17,2.51)};
        F.pose(team,team.actors[0],[0,0,0],pose);
        chip(site,man,time);
      }
      team.commit();
    }
    particles.commit();
  }

  function create(T,scene,height,discard,positions,posts){
    const jobs=new Map();
    function finish(cell){
      const site=jobs.get(cell)?.site;
      if(site){
        site.particles.mesh.dispose();
        discard(site.group);
      }
      jobs.delete(cell);
    }
    function start(type,cell,owner,speed=1,started=performance.now(),priorKind){
      if(type!=='fire'&&type!=='remove'||!Number.isInteger(cell)||cell<0)return 0;
      const wet=type==='fire',post=wet?null:posts.get(cell);
      const kind=priorKind||post?.kind;
      if(!wet&&(!post||!['fence','trench','bunker'].includes(kind)))return 0;
      if(jobs.has(cell))finish(cell);
      const end=wet?2.74:2.8;
      const anchor=post&&{x:post.x,y:post.z,fit:post.fit};
      speed=speed>0?speed:1;
      jobs.set(cell,{type,cell,owner,kind,speed,started,end,anchor,t:0});
      return end*1000/speed;
    }
    function sync(st,time,skip){
      if(!jobs.size)return false;
      for(const [cell,job] of jobs){
        job.t=Math.max(0,(time-job.started)*job.speed*.001);
        if(skip||job.t>=job.end||!st.cells[cell]){
          finish(cell);continue;
        }
        if(!job.site)job.site=assemble(T,scene,st,job,height,positions);
        animate(job.site,job.t);
      }
      return true;
    }
    function flame(cell){
      const job=jobs.get(cell);
      if(job?.type!=='fire')return 1;
      if(job.t>=2.12)return 0;
      return 1-.42*ease(1.21,1.53,job.t)-.33*ease(1.48,1.79,job.t)-.25*ease(1.66,2.12,job.t);
    }
    function clear(){for(const cell of jobs.keys())finish(cell);}
    function has(cell,type){return type?jobs.get(cell)?.type===type:jobs.has(cell);}
    return {start,sync,clear,flame,has,get moving(){return !!jobs.size;}};
  }
  // Outside the gate the party uses real map heights but belongs only to
  // the sortie clip. +X faces the town. Each file stays in its own hex.
  function gateDetail(T,scene,height,terrain,discard,garrison,modelFor){
    const parties=new Map(),size=.065,B=Ew4Battlefield;
    function gear(ladder){
      const oak=0x99562c,ash=0xe0aa68,iron=0x3b3f45,rim=0xb99e72;
      const prop=GloryArchitecture.street(T,ladder?41:42,({box,p,quad,cap})=>{
        if(ladder){
          for(const s of [-1,1]){
            box(oak,0,-2.3,s*16,208,4.6,4.2);
            box(ash,0,1.7,s*16,206,1,3.4);
            for(const x of [-99,-55,55,99])box(iron,x,-2.7,s*16,4.1,5.7,4.8);
          }
          for(let x=-90;x<=90;x+=15)box(ash,x,-1.1,0,3.5,2.9,31);
        }else{
          // A hewn timber with a banded iron head and two carrying bars.
          function section(x,r,paint,len){
            const ring=u=>Array.from({length:10},(_,j)=>p(u,r*Math.sin(j*pi/5),r*Math.cos(j*pi/5)));
            const a=ring(x),b=ring(x+len);
            for(let i=0;i<10;i++){
              const j=(i+1)%10;quad(paint,a[i],a[j],b[j],b[i]);
            }
            cap(paint,a);cap(paint,b.reverse());
          }
          section(-79,8.8,oak,151);section(65,10.4,iron,20);
          for(const x of [-72,-48,41,58])section(x,9.6,iron,5);
          section(67,10.8,rim,2);section(82,10.9,rim,2);
          for(const x of [-43,43]){
            box(ash,x,-5,0,5.4,5.2,49);
            for(const z of [-11,11])box(iron,x,-5.4,z,6.3,6.3,3.2);
          }
        }
      });
      prop.name=ladder?'scaling-ladder':'battering-ram';
      prop.scale.setScalar(size);
      return prop;
    }
    function plan(st,u,cue,model){
      const from=B.point(u.cell,st.width);
      const angle=-cue.yaw,c=Math.cos(angle),s=Math.sin(angle);
      const x0=model.position.x,z0=model.position.z;
      const world=(x,z)=>[x0+c*x-s*z,z0+s*x+c*z];
      const floor=(x,z)=>height(...world(x,z));
      // Everyone uses the real formation's centre and forward axis. Positive
      // x is the gate. Reserve the first five units behind the line for rifles.
      function dry(x,z){
        const [a,b]=world(x,z);
        return GloryGarrisonRoutes.inHex(a-from.x,b-from.y,1.1)&&!terrain.wet(a,b)&&height(a,b)>1;
      }
      const root=new T.Group(),files=[],materials=[];
      root.name='siege-preparation';root.position.set(x0,0,z0);root.rotation.y=-angle;
      const variant=uniform(st,u.owner);
      function squad(count){
        const team=F.build(T,1,variant,count,false);
        team.mesh.scale.setScalar(size);team.mesh.frustumCulled=false;
        root.add(team.mesh);return team;
      }
      // Two central tool lanes, with marching columns on the outer flanks.
      // Include the full carry and the forward swing of the iron-shod head.
      const back=cue.branch==='foot'?14:16;
      function carrySpace(z,travel){
        for(let x=-back-travel-7;x<=-back+7;x++)for(const dz of [-2.7,0,2.7]){
          if(!dry(x,z+dz))return false;
        }
        // The beam follows a continuous incline. Reject cross slopes that
        // would lift the bearers' hands off the rails, and steep crests.
        for(let x=-back-travel-1;x<=-back+1;x++){
          const a=floor(x-3.5,z),b=floor(x+3.5,z);
          if(Math.abs(b-a)>2.4||floor(x,z)>(a+b)/2+1.6)return false;
          for(const dx of [-3.5,3.5])for(const dz of [-2,2]){
            if(Math.abs(floor(x+dx,z+dz)-(dx<0?a:b))>1)return false;
          }
        }
        return true;
      }
      const runs=[6,3,0];
      const lanes=[-3.7,3.7].map(z=>({z,travel:runs.find(d=>carrySpace(z,d))}))
        .filter(lane=>lane.travel!=null);
      if(lanes.length<2){
        const travel=runs.find(d=>carrySpace(0,d));
        if(travel!=null)lanes.splice(0,lanes.length,{z:0,travel});
      }
      for(const {z,travel} of lanes){
        const ladder=!files.length,tool=gear(ladder);
        root.add(tool);files.push({team:squad(4),x:-back,z,travel,ladder,tool});
      }
      const slots=[];
      for(const side of [-1,1])for(let i=0;i<3;i++){
        const x=-back+4-i*.65,z=(9.9+3.2*i)*side;
        for(const travel of [6,3,0]){
          if([0,.33,.67,1].every(t=>dry(x-t*travel,z))){
            slots.push({x,z,travel,row:i});break;
          }
        }
      }
      const rear=slots.length?squad(slots.length):null;
      root.traverse(m=>{
        if(!m.isMesh)return;
        const mat=m.material;
        mat.transparent=true;mat.forceSinglePass=true;mat.side=T.DoubleSide;
        materials.push(mat);
      });
      root.userData.personnel=slots.length+4*files.length;
      scene.add(root);
      return {root,files,slots,rear,materials,floor,cue};
    }
    // Keep the hands on the rails during the lift. Rotation and the
    // bearer carrying points share the same local axes and ground slope.
    function bear(file,site,t){
      const {team,z,ladder,tool}=file,{floor}=site;
      const advance=ease(.21,.48,t),walk=file.travel?Math.sin(advance*pi):0;
      const lift=ease(.406,.568,t),brace=ease(.49,.595,t);
      const x=file.x-file.travel*(1-advance)+(ladder?0:1.11*brace-.77*lift);
      const at=ladder?54:43;
      const slope=Math.atan2(floor(x+at*size,z)-floor(x-at*size,z),2*at*size);
      const pitch=slope+(ladder?.286*lift:.024*brace);
      const ca=Math.cos(pitch),sa=Math.sin(pitch);
      const y=(floor(x-at*size,z)+floor(x+at*size,z))/2+size*
        ((ladder?42:46)+3*lift+1.08*Math.sin(advance*15.7)*walk);
      tool.position.set(x,y,z);tool.rotation.z=pitch;
      for(const a of team.actors){
        const side=a.i%2?1:-1,lead=a.i<2?1:-1;
        const rail=lead*at,top=ladder?0:-2.4;
        const grip=[x/size+rail*ca-top*sa,y/size+rail*sa+top*ca,z/size+side*(ladder?16:18)];
        const ox=grip[0]-5.5,oz=grip[2]+side*13.2;
        const oy=floor(ox*size,oz*size)/size;
        const grips={};
        for(const s of [-1,1])grips[s]={point:grip,hold:s===-side?1:0};
        F.pose(team,a,[ox,oy,oz],{walk,ready:0,aim:0,recoil:0,load:0,fall:0,
          cadence:advance*file.travel/size*2*pi/54+side*.36+lead*.17,crouch:clamp((oy+40-grip[1])/16),
          staff:{axis:[ca,sa,0],grips}});
      }
      team.commit();
    }
    function animateParty(site){
      const {cue,materials,rear,slots,floor,files}=site;
      const t=cue.progress;
      for(const m of materials)m.opacity=cue.factor;
      for(const f of files)bear(f,site,t-(f.ladder?0:.019));
      if(!rear)return;
      for(const a of rear.actors){
        const slot=slots[a.i],q=t-.017*slot.row;
        const step=ease(.21,.45,q),x=slot.x-slot.travel*(1-step),z=slot.z;
        F.pose(rear,a,[x/size,floor(x,z)/size,z/size],{
          cadence:step*slot.travel/size*2*pi/54+a.i*.29,walk:slot.travel ? .92*Math.sin(step*pi) : 0,
          ready:ease(.39,.525,q),crouch:ease(.455,.568,q)*.72,
          aim:ease(.465,.565,q)*.38,recoil:0,load:0,fall:0});
      }
      rear.commit();
    }
    function remove(id){discard(parties.get(id).root);parties.delete(id);}
    function clear(){for(const id of parties.keys())remove(id);}
    function sync(st,skip){
      let changed=false;
      for(const [id,p] of parties)if(skip||p.cue!==garrison.approach(id)||p.cue.factor<=.001){
        remove(id);changed=true;
      }
      if(skip)return changed;
      for(const id of garrison.preparing()){
        const cue=garrison.approach(id);
        if(cue.factor<=.001)continue;
        let party=parties.get(id);
        if(!party){
          const u=st.units.find(u=>u.id===id),model=modelFor(id);
          if(!u||!model||!model.visible)continue;
          party=plan(st,u,cue,model);parties.set(id,party);
        }
        animateParty(party);changed=true;
      }
      return changed;
    }
    return {clear,sync,get moving(){return parties.size>0;}};
  }
  return {create,uniform,gateDetail};
})();
