'use strict';
// Rigid parts in the same local units as the gun crew. +X faces the
// enemy, Y is vertical, +Z is the soldier's right side.
window.GloryFoot=(()=>{
  const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],tau=Math.PI*2;
  const add=(a,b,k=1)=>[a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]];
  const mul=(v,k)=>[v[0]*k,v[1]*k,v[2]*k],sub=(a,b)=>add(a,b,-1);
  const mix=(a,b,k)=>add(a,sub(b,a),k),length=v=>Math.hypot(...v);
  const unit=v=>mul(v,1/(length(v)||1));
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const clamp=x=>Math.max(0,Math.min(1,x));
  function ease(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t);}
  const pulse=(x,a,b,c,d)=>ease(a,b,x)*(1-ease(c,d,x));
  const stride=57;
  const legs=['thigh','boot','foot'],arms=['sleeve','cuff','hand'];

  // These parts are packed into the temporary work detail only. The
  // spade and mallet follow +X from the back hand, the bag lies across Z.
  let kit;
  function tools(T){
    if(kit)return kit;
    const wood=0xc28645,iron=0x424754,steel=0x98a5ae,edge=0xd5d5c7;
    const {xyz,rgb,indices:index,finish}=GloryUniform.partBuilder(T);
    function lathe(direction,offset,rows){
      const base=xyz.length/3,n=10;
      for(const [j,[x,h,w,hex,lift=0]] of rows.entries()){
        const color=new T.Color(hex);
        for(let k=0;k<n;k++){
          const c=Math.cos(k*tau/n),s=Math.sin(k*tau/n),tone=.95+.16*c+.09*s;
          const y=h*c+lift,z=w*s;
          if(direction===X)xyz.push(x,y,z);
          if(direction===Y)xyz.push(offset-y,x,z);
          if(direction===Z)xyz.push(-z,y,x);
          rgb.push(color.r*tone,color.g*tone,color.b*tone);
          if(!j)continue;
          const a=base+(j-1)*n+k,b=a+(k+1)%n-k;
          index.push(a,b,a+n,b,b+n,a+n);
        }
      }
      const last=base+n*(rows.length-1);
      for(let k=2;k<n;k++)index.push(base,base+k,base+k-1,last,last+k-1,last+k);
    }
    // Rolled socket, curved iron shoulders and a narrow sharpened lip.
    lathe(X,0,[[-3,1.24,1.24,iron],[-2,1.19,1.19,wood],[24,.93,.93,wood],
      [24.5,1.19,1.19,iron],[29,1.41,1.41,steel],[30,1.26,4.6,iron],
      [32,.93,4.73,steel,-.22],[38,.54,3.31,steel,-.3],[39,.12,1.36,edge]]);
    const spade=finish();
    lathe(X,0,[[-3,1.26,1.26,iron],[-2,1.06,1.06,wood],[16,.89,.89,wood],[20,1.3,1.3,iron]]);
    lathe(Y,20,[[-5,2.37,2.37,steel],[-4.5,2.96,2.96,iron],[-3.58,2.98,2.98,iron],
      [-3.53,2.93,2.93,wood],[3.53,2.93,2.93,wood],[3.58,2.98,2.98,iron],
      [4.5,2.96,2.96,iron],[5,2.37,2.37,steel]]);
    const mallet=finish();
    lathe(Z,0,[[-8,.49,.83,0x9d784e],[-7,2.72,3.73,0xb69153],[-4,3.39,4.13,0xc4a46b],
      [.37,3.7,4.54,0xd6b778],[5,3.24,4.14,0xc7a367],[7,2.26,3.6,0xba915b],
      [7.8,1.02,.99,0x775a44],[8.31,1.24,1.24,0x755239],[9.5,1.31,2.1,0xd0ac6e]]);
    return kit={spade,mallet,bag:finish()};
  }

  // One draw call for all soldiers of a formation. The source meshes and
  // colours are immutable; only the visible formation's joints are posed.
  function build(T,kind,variant,count,commander,detail=false){
    const actors=[];
    let capacity=0;
    const mg=kind===5;
    const weapon=mg?null:GloryInfantryArms.get(T,kind,variant);
    for(let i=0;i<count;i++){
      const officer=i===0?commander:false;
      const kit=GloryInfantryKit.get(T,variant,kind,officer);
      const parts={};
      function part(key,source){
        parts[key]={source,offset:capacity};
        capacity+=source.color.length;
      }
      part('coat',kit.coat);
      if(kit.kilt){
        part('kilt',kit.kilt);part('sporran',kit.sporran);
        const size=kit.kilt.cuts.length*kit.kilt.levels.length*3;
        parts.kilt.grid=new Float32Array(size);
        parts.kilt.normal=new Float32Array(size);
      }
      part('head',GloryInfantryHead.get(T,variant,kind,officer));
      for(const sign of [-1,1])for(const key of [...legs,...arms])part(key+sign,kit[key]);
      if(kit.sabre&&!mg)part('sabre',kit.sabre);
      else if(!mg){
        for(const key of ['gun','rod','cartridge'])part(key,weapon[key]);
        if(kind>=3)part('grenade',weapon.grenade);
      }
      if(detail&&!kit.sabre)for(const [name,tool] of Object.entries(tools(T)))part(name,tool);
      actors.push({kind,i,parts,weapon,feet:[],muzzle:new T.Vector3(),phase:0});
    }
    const geometry=new T.BufferGeometry(),coords=new Float32Array(capacity);
    const normals=new Float32Array(capacity),colors=new Float32Array(capacity);
    for(const a of actors)for(const p of Object.values(a.parts))
      colors.set(p.source.color,p.offset);
    for(const [name,data] of [['position',coords],['normal',normals],['color',colors]]){
      const attribute=new T.BufferAttribute(data,3);
      if(name!=='color')attribute.setUsage(T.DynamicDrawUsage);
      geometry.setAttribute(name,attribute);
    }
    geometry.boundingSphere=new T.Sphere(new T.Vector3(0,38,0),220);
    const mesh=new T.Mesh(geometry,new T.MeshPhongMaterial({
      vertexColors:true,side:T.DoubleSide,shininess:14,specular:0x181921,emissive:0x080706
    }));
    mesh.name='rank-and-file';mesh.castShadow=mesh.receiveShadow=true;
    // Rotate an individual soldier around his own station. Firing,
    // reloading and the musket flash all stay in the same local frame.
    let pivot,sine=0,cosine=1;
    function orient(base,heading){
      pivot=base;sine=Math.sin(heading);cosine=Math.cos(heading);
    }
    function turn(v){return [cosine*v[0]+sine*v[2],v[1],cosine*v[2]-sine*v[0]];}
    function point(v){return sine||cosine!==1?add(pivot,turn(sub(v,pivot))):v;}
    function place(part,o,u=X,v=Y,w=Z){
      if(sine||cosine!==1){o=point(o);u=turn(u);v=turn(v);w=turn(w);}
      part.o=o;part.u=u;part.v=v;part.w=w;
      const {source:{xyz,n},offset}=part;
      for(let j=0,k=offset;j<xyz.length;j+=3,k+=3){
        const x=xyz[j],y=xyz[j+1],z=xyz[j+2],a=n[j],b=n[j+1],c=n[j+2];
        coords[k]=o[0]+x*u[0]+y*v[0]+z*w[0];
        coords[k+1]=o[1]+x*u[1]+y*v[1]+z*w[1];
        coords[k+2]=o[2]+x*u[2]+y*v[2]+z*w[2];
        normals[k]=a*u[0]+b*v[0]+c*w[0];
        normals[k+1]=a*u[1]+b*v[1]+c*w[1];
        normals[k+2]=a*u[2]+b*v[2]+c*w[2];
      }
    }
    function hide(p){if(p)coords.fill(0,p.offset,p.offset+p.source.xyz.length);}
    function align(part,a,b,span,side=Z){
      const v=sub(b,a),u=unit(cross(v,side));
      place(part,a,u,mul(v,1/span),cross(u,unit(v)));
    }
    function commit(){geometry.attributes.position.needsUpdate=geometry.attributes.normal.needsUpdate=true;}
    return {mesh,actors,place,hide,align,commit,orient,point};
  }

  // Solve a bent limb toward a pole on the correct side of the joint.
  function hinge(a,b,pole,span){
    const v=sub(b,a),axis=unit(v);
    const bend=unit(cross(axis,cross(pole,axis)));
    return add(mix(a,b,.5),bend,Math.sqrt(Math.max(.04,span*span-length(v)**2/4)));
  }
  function foot(phase,s,speed,ready,kneel,mg,mark){
    const q=phase/tau+(s===1 ? .5:0),t=q-Math.floor(q),swing=clamp((t-.505)/.495);
    // The stance cancels the exact distance advanced by the root. Roll
    // over the toe before the boot leaves the ground and lead with the heel.
    const shift=stride*(.2525-t+swing*swing*(3-2*swing));
    const lift=Math.sin(Math.PI*swing);
    const pitch=-.63*pulse(t,.39,.59,.62,.82)+.23*pulse(t,.77,.91,.95,1);
    const roll=pitch*speed;
    const heel=roll>0?3:7;
    const stand=-s*(2.25+ready*5.1+kneel*(mg?7:11.6-4.9*ready));
    // Mark time with a high knee. The supporting boot stays planted
    // instead of tracing the normal ground-relative marching stride.
    if(mark){
      const high=lift*lift*speed;
      return {position:[-s*2.25+8.1*high,13.35*high+Math.sin(.36*high)*7,s*4.9],roll:-.36*high};
    }
    const position=[stand*(1-speed)+shift*speed,
      7.6*lift*lift*speed+Math.abs(Math.sin(roll))*heel,
      s*(3.5+(1-speed)*(1.4+ready*.7))];
    return {position,roll};
  }

  // A kilt hangs from the belt, but its hem swings with both knees. Wrap
  // the lower edge around the ends of the thighs, leaving the kneecaps
  // free. The middle of the apron drops a little between separated legs.
  function drape(team,parts,hip,front,up,side,knees){
    const {source,offset,grid}=parts.kilt;
    const {cuts,levels,index}=source;
    const top=add(hip,up,.7);
    const left=mix(add(hip,side,-3.15),knees[0],.97);
    const right=mix(add(hip,side,3.15),knees[1],.97);
    const across=unit(sub(right,left));
    const mid=mix(left,right,.5),out=unit(cross(across,sub(mid,top)));
    const down=knees.map((p,i)=>unit(sub(p,add(hip,side,i?3.15:-3.15))));
    const forward=down.map(q=>unit(cross(Z,q)));
    const lateral=down.map((q,i)=>unit(cross(q,forward[i])));
    const dip=Math.min(3,.6+Math.max(0,length(sub(right,left))-10)*.18);
    const rim=add(add(mid,out,4.42),Y,-dip);
    const axis=unit(sub(add(top,front,4.76),rim));
    const normal=unit(cross(axis,mix(side,across,.31)));
    const anchor=add(top,front,5.02);
    team.place(parts.sporran,add(anchor,normal,-5),normal,axis,cross(normal,axis));
    const mesh=team.mesh.geometry.attributes;
    const pos=mesh.position.array,normals=mesh.normal.array;
    const dist=cuts.length*3;
    for(let i=0;i<cuts.length;i++){
      const {c,s,w,x,z,fullness}=cuts[i];
      const radial=unit(mix(forward[0],forward[1],w)),span=unit(mix(lateral[0],lateral[1],w));
      const hem=add(add(mix(left,right,w),radial,x),span,z);
      hem[1]-=dip*(1-Math.abs(w*2-1));
      const belt=team.point(add(add(top,front,4.71*c),side,6.21*s));
      const line=sub(team.point(hem),belt);
      const ridge=sub(team.point(add(add(top,front,c),side,s)),team.point(top));
      for(let j=0,h=i*3;j<levels.length;j++,h+=dist){
        for(let k=0;k<3;k++)
          grid[h+k]=belt[k]+levels[j]*line[k]+fullness[j]*ridge[k];
      }
    }
    const norm=parts.kilt.normal;
    for(let i=0;i<grid.length;i+=3){
      const l=i%dist===0?i+dist-3:i-3,r=(i+3)%dist===0?i+3-dist:i+3;
      const hi=i<dist?i:i-dist,lo=i+dist>=grid.length?i:i+dist;
      const x=grid[r]-grid[l],y=grid[r+1]-grid[l+1],z=grid[r+2]-grid[l+2];
      const dx=grid[lo]-grid[hi],dy=grid[lo+1]-grid[hi+1],dz=grid[lo+2]-grid[hi+2];
      const nx=y*dz-z*dy,ny=z*dx-x*dz,nz=x*dy-y*dx;
      const scale=1/(Math.hypot(nx,ny,nz)||1);
      norm[i]=nx*scale;norm[i+1]=ny*scale;norm[i+2]=nz*scale;
    }
    for(let i=0,k=offset;i<index.length;i++){
      const j=index[i]*3;
      for(let v=0;v<3;v++,k++){pos[k]=grid[j+v];normals[k]=norm[j+v];}
    }
  }

  // Contact points use the soldier's local frame. Soil, stakes and
  // masonry sample the same clock as the men, also at playback speedup.
  function contact(type,t,index=0){
    const local=t-index*.061;
    if(type==='fence'||type==='trench'){
      const post=type==='fence',q=(local-(post ? .55:.54))/(post ? .72:.99);
      return {x:30,y:post?14:0,z:0,cycle:Math.floor(q),phase:q-Math.floor(q)};
    }
    return {x:24,y:10,z:0,cycle:local<1.67?-1:0,phase:clamp(local/1.67),age:local-1.67};
  }
  function workPose(work){
    const {type,t,weight:w,index=0,side=1}=work;
    const {x,y,z,phase:q}=contact(type,t,index);
    if(type==='fence'){
      // Hips and knees absorb the stroke. Derive the grip from the
      // striking face so the maul meets the top of the peg exactly.
      const strike=pulse((q+.31)%1,0,.31,.355,.795);
      const angle=1.19*(1-strike),c=Math.cos(angle),s=Math.sin(angle);
      const axis=[c*.96,s,-c*.28],up=[-s*.96,c,s*.28];
      const hit=add(add([x,y,z],axis,-20),up,5);
      const grip=mix([13,52,5.6],hit,strike);
      return {w,prop:'mallet',grip,axis,up,reach:10.1,
        tip:add(add(grip,axis,20),up,-5),kneel:.21+.76*strike,bend:.13+.61*strike};
    }
    if(type==='trench'){
      // The cutting edge leads, then the haft is levered back and the
      // load cast clear. The blade is not allowed to sink below ground.
      const pry=pulse(q,.02,.235,.31,.56);
      const toss=pulse(q,.245,.53,.575,.82);
      const rise=pulse(q,.27,.63,.705,1);
      const a=1.063-.342*pry-.431*toss-.108*rise;
      const tip=[x+6.5*pry+14.25*toss+3.7*rise,
        y+pry+4.1*toss+17.3*rise,-4*side*toss+2.3*pry];
      const lateral=(tip[2]-5.75+toss)/39;
      const axis=[Math.sqrt(Math.cos(a)**2-lateral*lateral),-Math.sin(a),lateral];
      const up=unit(cross(Z,axis));
      const grip=add(tip,axis,-39);
      return {w,prop:'spade',grip,axis,up,reach:12.1-3.3*toss,tip,
        kneel:.71+.21*pry-.37*rise,bend:.68+.15*pry-.33*rise+.068*toss};
    }
    // Lift with the legs, carry close to the chest, then extend over
    // the parapet. Hands separate once the bag rests on the next course.
    const time=t-index*.061;
    const lift=pulse(time,.42,.99,1.15,1.67);
    const reach=ease(1,1.67,time),release=ease(1.72,2.08,time);
    const tip=mix([21.64,3.71,0],[x,y,z],reach);
    tip[1]+=21*lift;
    const grip=add(tip,[-2.12-11.4*release,2.5+1.42*lift+12*release,0]);
    const scale=1-ease(1.67,1.74,time);
    return {w,prop:'bag',grip,tip,axis:X,up:Y,span:7.3+3*release,scale,
      kneel:1-.64*lift-.58*release,bend:1.11-.74*lift-.27*reach-.56*release};
  }

  function labor(team,a,job,origin,arm,shoulder){
    const {axis,up,grip,tip,w,prop}=job;
    const held=prop==='bag',at=add(origin,held?tip:grip);
    a.workTip=team.point(add(origin,tip));
    // Both hand anchors are sampled on the same shaft, including
    // during the high arc, so neither hand slips off the handle.
    const span=ease(.31,.82,w)*(job.scale??1);
    if(span)team.place(a.parts[prop],at,mul(axis,span),mul(up,span),mul(cross(axis,up),span));
    for(const s of [-1,1]){
      const target=held?add(grip,Z,s*job.span):add(grip,axis,s<0?job.reach:0);
      const rest=add(shoulder(s),[3,-20,s*1.8]);
      const carry=s===1&&job.park;
      const restHand=carry?mix(carry,rest,ease(.14,.48,w)):rest;
      const hand=mix(restHand,add(origin,target),ease(.32,.87,w));
      // A low bag remains on the ground until the knees have folded.
      // During that descent, reach for it without stretching the arms.
      const top=shoulder(s),d=length(sub(hand,top));
      arm(s,d>23.31?mix(top,hand,23.31/d):hand,held?Y:axis,held?0:Math.max(0,axis[1])*.54);
    }
  }

  function pose(team,a,origin,p){
    const {parts,kind,weapon}=a,{place,align,hide}=team;
    const mg=kind===5,light=kind===2,phase=p.cadence??a.phase;
    team.orient(origin,p.facing??0);
    const ready=p.ready,walk=p.walk,fall=p.fall,load=p.load,aim=p.aim,fire=p.recoil;
    const t=p.throwTime,throwing=t!=null,wind=throwing?pulse(t,-.58,-.27,-.185,.008):0;
    const cast=throwing?pulse(t,-.19,.025,.155,.51):0;
    const brace=p.brace??0,ground=p.groundArms??0;
    const level=p.bayonet?.weight??0,drive=level*(p.bayonet?.thrust??0);
    const windup=level*(p.bayonet?.coil??0);
    const planted=level*(p.bayonet?.plant??0);
    const job=parts.spade&&p.work?.weight>0?workPose(p.work):null;
    const laboring=job?.w??0;
    if(parts.spade){hide(parts.spade);hide(parts.mallet);hide(parts.bag);a.workTip=null;}
    const standUp=Math.max(pulse(load,0,.14,.82,1),throwing?pulse(t,-.84,-.58,.35,.62):0);
    const cover=(p.cover??0)*(1-walk)*(1-standUp)*(1-fall);
    const duck=cover*(1-aim);
    const crouch=Math.max((p.crouch??(light?aim:0))*(1-standUp)*(1-walk),.78*cover);
    const stance=mg?(.74+.26*ready)*(1-walk):crouch+.08*aim*(1-crouch);
    const kneel=job?stance+(job.kneel-stance)*laboring:stance;
    const wave=Math.sin(phase),bob=Math.cos(2*phase);
    const bobY=walk*(-2.16-1.34*bob);
    const lower=pulse(load,0,.2,.77,.99);
    const pick=pulse(load,.13,.285,.32,.47);
    const handover=pulse(load,.226,.34,.786,.91);
    const readyDip=p.present||0;
    const hip=add(origin,[
      -.6+1.7*wave*walk-1.9*fire+2*aim+1.35*kneel-2.4*wind+4.1*cast-5*fall+6.5*drive-3.7*windup,
      37.4+bobY-1.7*ready*(1-kneel)-1.8*readyDip*(1-kneel)-(mg?15.65:16.8)*kneel-2*lower-22*fall-5.8*drive-1.5*windup,
      .85*walk*wave+.72*aim]);
    if(job)hip[1]+=(37.4-16.8*job.kneel-(job.prop==='bag'?1.7:0)-hip[1]+origin[1])*laboring;
    hip[1]-=1.53*duck;
    const lean=.028+.15*walk+.067*ready+.099*aim-.142*fire+.227*lower-.17*wind+.35*cast+(mg ? .28:.155)*kneel+.1*brace*(1-aim)-1.27*fall;
    const pitch=job?lean+(job.bend-lean)*laboring:lean+.294*duck+.052*level+.266*drive-.143*windup;
    const yaw=.115+ready*.34+aim*.49+(.35*crouch+.29*brace)*(1-aim)*(1-.55*ready)-walk*(.16+.19*wave)-.41*lower+.7*wind-.83*cast-.24*duck+.27*level-.28*drive+.156*windup;
    const up=unit([Math.sin(pitch),Math.cos(pitch),.052*walk*wave+.072*aim+fall*.5]);
    const side=unit(cross([Math.cos(yaw),0,Math.sin(yaw)],up));
    const front=cross(up,side),neck=add(hip,up,21.7);
    place(parts.coat,hip,front,up,side);
    const sight=.05+ready*.02+.10*wave*walk-.216*aim+.29*wind-.26*cast-.63*(p.inspect??0);
    const nod=.04+.063*walk+.092*aim+.34*lower-.17*readyDip-.12*wind+.28*cast+.88*fall+.24*duck+(job?.bend??0)*.59*laboring+.23*drive+.42*planted;
    const face=unit([Math.cos(sight),-Math.sin(nod-(p.elevation??0)),Math.sin(sight)]);
    const ear=unit(cross(face,[0,1,.14*aim]));
    place(parts.head,neck,face,cross(ear,face),ear);
    a.feet.length=0;
    const knees=parts.kilt?[]:null;
    for(const s of [-1,1]){
      const {position,roll}=foot(phase,s,walk,ready,kneel,mg,p.mark);
      // Plant the advancing left boot while the rear foot stays braced.
      if(s<0)position[0]+=8.7*Math.max(drive,planted);
      if(job?.prop==='bag'&&s<0)position[0]-=7.35*laboring;
      const sole=add(origin,position),ankle=add(sole,Y,3.05),joint=add(hip,side,s*3.15);
      const knee=hinge(joint,ankle,[1,0,.21*s],17.9);
      if(knees)knees.push(knee);
      const heading=s*(.175-.138*walk+.09*kneel);
      const toe=[Math.cos(heading),0,Math.sin(heading)],c=Math.cos(roll),r=Math.sin(roll);
      place(parts['foot'+s],sole,add(mul(toe,c),Y,r),add(mul(Y,c),toe,-r),cross(toe,Y));
      align(parts['thigh'+s],knee,joint,17.6);
      align(parts['boot'+s],ankle,knee,18,cross(toe,Y));
      a.feet.push(team.point(sole));
    }

    if(knees)drape(team,parts,hip,front,up,side,knees);
    const lowered=Math.max(crouch,brace,aim,level);
    const shoulder=s=>add(add(neck,up,-3.7),side,s*6.97);
    function arm(s,grip,axis=Y,raised=0){
      const top=shoulder(s);
      const hold=job||p.staff||mg||throwing||parts.sabre?0:(1-lowered)*(1-lower)*(s>0?1:ready);
      const support=job||p.staff||mg||throwing||parts.sabre?0:Math.max(lowered,lower);
      // Open the right elbow as the butt comes in against the shoulder.
      const spread=support*(1-lower);
      const elbow=hinge(top,grip,[-.65-.33*hold,-1+.9*raised,s*(.48+.6*raised)+(s>0?1.6*spread:0)],11.72);
      align(parts['sleeve'+s],elbow,top,11.55);
      // The grip point is in the closed palm. End the cuff at the wrist
      // behind the knuckles, clear of the stock and the supporting hand.
      const wrist=add(grip,unit(sub(elbow,grip)),1.25);
      wrist[0]-=2.47*hold;wrist[2]+=s*1.27*hold;
      wrist[1]-=support*(2.1+.88*aim);
      wrist[2]+=s*(support*1.22+1.35*spread);
      // The loading hand reaches past the socket to the rammer.
      if(s>0){
        wrist[2]+=2.15*lower+1.3*ground;
        // The right hand comes over the stock when bracing.
        wrist[1]+=4.35*ground;
      }
      align(parts['cuff'+s],wrist,elbow,10);
      const palm=unit(cross(axis,Z));
      const hand=add(add(grip,[-.94,0,s*.34],hold),[0,s>0?-1+2*ground:-1,s*.85],support);
      const fist=s>0&&ground?mix(hand,wrist,.36*ease(0,.47,ground)):hand;
      const normal=cross(palm,axis);
      place(parts['hand'+s],fist,palm,axis,normal);
      if(parts.sabre&&s>0)place(parts.sabre,fist,palm,axis,normal);
    }
    if(p.staff){
      // Both hands solve against the visible mast axis. During handover
      // the upper and lower hand alternately release and slide on the wood.
      hide(parts.gun);hide(parts.grenade);hide(parts.cartridge);hide(parts.rod);
      for(const s of [-1,1]){
        const {axis,grips}=p.staff,g=grips[s];
        const free=add(shoulder(s),[5+6*s*walk*wave,-19,.9*s]);
        arm(s,mix(free,g.point,g.hold),axis,g.hold*.26);
      }
      return;
    }
    if(job){
      if(parts.gun){
        // Sling the musket outside the pack. The socket and blade
        // clear the head even at the bottom of a deep stoop.
        const rise=ease(0,.53,laboring);
        const anchor=add(add(add(hip,front,light?-9.19:-13.36),up,3.9),side,3.77);
        const mount=ready*(1-walk);
        const park=mix(add(hip,[9.85+1.45*mount,1.23+3.27*mount,13.42-4.12*mount]),anchor,rise);
        park[2]+=9.72*Math.sin(rise*Math.PI);
        const shaft=unit(mix([-.147,1,.012],add(add(up,side,-.174),front,-.145),rise));
        const spine=unit(cross(Z,shaft));
        const top=add(mul(spine,Math.cos(1.18*(1-rise))),cross(shaft,spine),Math.sin(1.18*(1-rise)));
        place(parts.gun,park,shaft,top,cross(shaft,top));
        job.park=park;
        hide(parts.grenade);hide(parts.rod);hide(parts.cartridge);
      }
      labor(team,a,job,origin,arm,shoulder);
      return;
    }
    if(mg){
      for(const s of [-1,1]){
        const grip=add(origin,[14-1.6*fire,31,4*s]);
        if(p.handle){
          // The axle sits 29 units ahead of the operator and the
          // handles are 12.5 units behind the trunnion at x = -6.
          grip[0]+=(9-12.5*Math.cos(p.elevation))*p.handle;
          grip[1]-=12.5*Math.sin(p.elevation);
        }
        const carry=add(origin,[9,39,s*5.2]);
        arm(s,mix(grip,carry,walk),Y);
      }
      return;
    }
    if(parts.sabre){
      // The square's commander holds his blade clear of the brim. Keep
      // the off hand on the sash as the formation closes around him.
      const order=(p.order??0)*(1-fall);
      const grip=add(shoulder(1),mix([12.1+1.24*walk*wave,-4.1-2.6*walk-8*fall,5.2],[22,2.9,2.3],order));
      const axis=unit(mix([.24+.22*walk*wave+.56*fall,1-.82*fall,.11],[.966,.259,.02],order));
      arm(1,grip,axis,.43);
      arm(-1,add(add(add(hip,up,4.4),side,-5.8),front,4.67));
      return;
    }
    // Hold the stock against the forward edge of the right shoulder.
    // The barrel, both grips and the flash point share this one basis.
    const mount=ready*(1-walk);
    // The hand carries the stock in front of the right deltoid.
    // Keep the sling clear of the sleeve while the shoulder rolls.
    const low=Math.max(crouch,brace,cover);
    const attention=light ? .83:1.762;
    let angle=attention+mount*(1.34-attention)+readyDip*.087;
    angle+=(1.692+.032*wave-angle)*walk;
    angle+=(.72-.23*mount-(.62-.23*mount)*brace-angle)*low;
    angle+=(.102-angle)*duck;
    angle+=(.008+(p.aimPitch??0)+fire*.143-angle)*aim;
    angle+=(1.47-angle)*lower;
    let grip=add(hip,[9.85+1.45*mount,1.23+3.27*mount,13.42-4.12*mount]);
    grip=mix(grip,add(hip,[9.94+.58*wave,3.1+.78*wave,13.7]),walk);
    grip=mix(grip,add(hip,[12.8+2*brace,5.1+3.3*brace,7.55]),low);
    grip=mix(grip,add(hip,[10.4,11.3,7.6]),duck);
    grip=mix(grip,add(shoulder(1),[18.5+.28*fire,2.3,3.44]),aim);
    grip[0]+=4*Math.sin(Math.PI*aim);
    grip=mix(grip,add(origin,[15.6,13.1,2.1]),lower);
    if(throwing){
      const sling=pulse(t,-.83,-.5,.36,.61);
      angle+=(.97-angle)*sling;
      grip=mix(grip,add(hip,[-1.5,-8.2,-9]),sling);
    }
    // Draw the stock back beside the shoulder as the point rises, then
    // roll the rear hand over it on the downward stroke. At extension
    // the lock is at (27,52,4.5) relative to the planted soldier.
    if(level){
      angle+=((p.bayonet.pitch+.025*wave*walk)-angle)*level;
      grip=mix(grip,add(hip,[9.3+(11.8-7*planted)*drive-3.7*windup,
        8.4+.8*wave*walk+13.7*drive+9.6*windup+6*planted,7.6-3.1*drive+3.4*windup]),level);
    }
    // Outer face of an anti-cavalry square. Seat the butt beside the
    // folded right leg, with the socket and blade above the forward knee.
    angle+=(.706-angle)*ground;
    const drag=((-.038*mount-.19*low)*(1-aim)*(1-lower)-.045*aim)*(1-level)-.054*level;
    const axis=unit([Math.cos(angle),Math.sin(angle),drag+(-.076-drag)*ground]);
    // Roll the lock away from the wrist until the stock reaches the
    // shoulder. The blade socket, muzzle and sling turn with the barrel.
    const roll=1.18*(1-aim)*(1-lower)*(1-low)*(throwing?0:1)*(1-level)+1.24*lower;
    const perpendicular=unit(cross(Z,axis));
    const top=add(mul(perpendicular,Math.cos(roll)),cross(axis,perpendicular),Math.sin(roll));
    const across=cross(axis,top);
    if(ground){
      // Invert the contact point on the heel of the metal butt plate.
      const heel=add(origin,[-8.1,0,12.65]);
      grip=mix(grip,add(add(heel,axis,12.15),top,3),ground);
      const arc=Math.sin(Math.PI*ground);
      grip[1]+=4*arc;grip[2]+=3*arc;
    }
    place(parts.gun,grip,axis,top,across);
    const muzzle=add(add(grip,axis,weapon.muzzle[0]),top,weapon.muzzle[1]);
    a.muzzle.set(...team.point(muzzle));
    const free=add(shoulder(-1),[2.2+10*wave*walk,-20.25+4*walk,-1.6]);
    const hold=add(add(grip,axis,12+14.8*lower-5.38*aim-brace*(1-aim)-4.3*drive),top,-.7);
    // Slide both hands up the fore-end as the butt descends.
    let left=mix(free,hold,Math.max(mount,low,aim,lower,level,throwing?pulse(t,-.84,-.53,.38,.63):0));
    let right=grip;
    if(ground){
      right=add(grip,axis,14*ground);
      left=add(left,axis,10.3*ground);
    }
    hide(parts.grenade);hide(parts.cartridge);hide(parts.rod);
    if(throwing){
      const draw=pulse(t,-.75,-.48,.28,.61);
      const pull=add(hip,[1,1,10]),cock=add(shoulder(1),[-15,13,4]);
      const toss=add(shoulder(1),[16,15,4]);
      const high=add(shoulder(1),[0,22,5]);
      const swing=ease(-.222,0,t);
      let hand=mix(pull,cock,ease(-.51,-.22,t));
      hand=mix(mix(hand,high,swing),mix(high,toss,swing),swing);
      hand=mix(hand,add(shoulder(1),[19,-12,2]),ease(0,.18,t));
      right=mix(grip,hand,draw);
      if(t<-.48) a.launch=null;
      if(t>=-.48&&t<0)place(parts.grenade,add(right,Y,2.6));
      if(t>=0&&t<p.flight){
        if(!a.launch||a.volley!==p.volley){
          a.volley=p.volley;a.launch=add(toss,Y,2.6);
        }
        const u=clamp(t/p.flight),ball=mix(a.launch,p.goal,u);
        ball[1]+=4*u*(1-u)*55;
        place(parts.grenade,ball);
      }
    }else if(load>0){
      // Tilt the musket muzzle-up with the heel of the stock on the
      // ground. Cut the cartridge, pour, then seat the charge with the rod.
      const mouth=add(neck,[6,3,4]);
      const tip=add(muzzle,axis,2.24);
      const pouch=add(hip,[0,0,10]);
      const reach=pulse(load,.018,.115,.883,.998);
      const draw=pulse(load,.42,.535,.552,.66)+.66*pulse(load,.615,.69,.703,.81);
      const length=1.3+draw*7.4;
      const ram=pulse(load,.406,.52,.74,.84);
      let hand=mix(pouch,mouth,pick);
      hand=mix(hand,add(tip,axis,length-1.5),handover);
      right=mix(grip,hand,reach);
      if(load>.13&&load<.405)place(parts.cartridge,add(right,Y,1.35),axis,top,across);
      if(ram>.01)place(parts.rod,muzzle,mul(axis,(length+1)*ram/weapon.length),top,across);
    }
    arm(-1,left,unit(mix(Y,axis,Math.max(aim,lower,low,level))));
    arm(1,right,axis,wind+cast+.55*windup+.49*drive);
  }
  // Keep the joints at the instant of impact. A counter-volley can end
  // on any pose, including one knee down or one hand on the ramrod.
  function snapshot(actor){
    const joints={};
    for(const [key,p] of Object.entries(actor.parts)){
      const {o,u,v,w}=p;
      if(o)joints[key]={o,u,v,w};
    }
    return joints;
  }
  function rotate(v,axis,angle){
    const c=Math.cos(angle),s=Math.sin(angle);
    const dot=v[0]*axis[0]+v[1]*axis[1]+v[2]*axis[2];
    return add(add(mul(v,c),cross(axis,v),s),axis,dot*(1-c));
  }

  // After release the steel and wood follow their own arc. Keep the
  // stock and the muzzle clear of the ground, even when dropped uphill.
  function drop(team,a,base,path,u,impulse,floor){
    const sabre=!!a.parts.sabre;
    const weapon=base.gun||base.sabre;
    const grip=weapon.o;
    const axis=sabre?weapon.v:weapon.u;
    const {spin,force,dir,blast}=path;
    const end=add(add(grip,dir,force*.92),[6,0,6*spin]);
    const tip=sabre?35:a.weapon.length+11,butt=sabre?4:12;
    const along=unit([1.11-.41*spin,0,(blast?1.12:.69)*spin]);
    const contact=k=>floor(end[0]+along[0]*k,end[2]+along[2]*k);
    const tail=contact(-butt)+(sabre?4.25:3.7),head=contact(tip)+(sabre?3.75:1.91);
    const slope=(head-tail)/(tip+butt);
    end[1]=tail+butt*slope;
    const land=unit(add(along,Y,slope));
    const k=unit(cross(axis,land));
    const rotation=Math.acos(Math.max(-1,Math.min(1,
      axis[0]*land[0]+axis[1]*land[1]+axis[2]*land[2])));
    const swing=ease(.08,blast ? .76:.57,u),release=ease(0,.16,u);
    const roll=v=>rotate(v,k,swing*rotation);
    const struck=add(grip,impulse,1-release);
    const time=clamp((u-.073)/(blast ? .687:.498));
    const o=mix(struck,end,time);
    o[1]=struck[1]+(end[1]-struck[1])*time*time+
      (blast?77:8)*time*(1-time)+pulse(u,.76,.815,.815,.92)*2;
    team.place(sabre?a.parts.sabre:a.parts.gun,o,roll(weapon.u),roll(weapon.v),roll(weapon.w));
    team.hide(a.parts.cartridge);team.hide(a.parts.rod);team.hide(a.parts.grenade);
  }

  // A shot buckles the knees before the upper body rolls. Blast lifts
  // the feet early. Fire lifts the hands to the face. Exhaustion folds
  // the body slowly forward without any horizontal blow.
  function collapse(team,a,path,u,floor){
    const {base,dir,spin,force,blast,burn,spent,cut}=path;
    const parts=a.parts,{place,align}=team;
    team.orient(base.coat.o,0);
    const lead=spent ? .32:burn ? .25:blast ? .04:.16;
    const sink=ease(lead,.81,u),flight=clamp((u-.026)/.732);
    const push=blast?1-(1-flight)**2:ease(.03,.72,u);
    const tilt=ease(lead,.845,u);
    const tuck=ease(0,.51,u);
    const stumble=pulse(u,0,.152,.194,.434);
    const shock=spent?0:stumble;
    const recoil=add(mul(dir,(burn?3:cut?7:5)*shock),Z,spin*shock*(burn?4:1.9));
    const lurch=add(mul(dir,force*push),recoil);
    const arc=blast?flight*(1-flight)*(54+22*Math.abs(spin)):0;
    const bounce=pulse(u,.77,.816,.828,.93)*(blast?2.9:1.27);
    const hip=add(base.coat.o,lurch);
    const h=floor(hip[0],hip[2]);
    const seat=h+7.4;
    const bent=blast?base.coat.o[1]:Math.min(base.coat.o[1],h+21);
    hip[1]+=(bent-hip[1])*ease(0,spent ? .46:.332,u);
    hip[1]+=(seat-hip[1])*sink+arc+bounce;
    const axis=[dir[2],0,-dir[0]],ahead=add(hip,dir,22);
    const slope=(floor(ahead[0],ahead[2])-h)/22;
    const lean=(1.61-Math.atan(slope))*tilt+(.115+(cut ? .078:0))*shock;
    const up=rotate(unit(mix(base.coat.v,Y,tuck)),axis,lean);
    const twist=spin*(cut ? .84:.4)*tuck+spin*.26*shock;
    const across=rotate(rotate(base.coat.w,Y,twist),axis,lean);
    const front=unit(cross(up,across)),side=cross(front,up);
    // A roll or a knapsack can touch first. Constrain the coat to the
    // support plane before solving the neck, both arms and the legs.
    if(u>.53){
      const pos=parts.coat.source.xyz;
      let low=0;
      for(let i=0;i<pos.length;i+=3){
        const y=pos[i]*front[1]+pos[i+1]*(up[1]-slope*tilt)+pos[i+2]*side[1];
        if(y<low)low=y;
      }
      hip[1]+=Math.max(0,h-low-hip[1]-.31)*ease(.53,.72,u);
    }
    const neck=add(hip,up,21.7);
    place(parts.coat,hip,front,up,side);
    const gaze=rotate(front,up,spin*.66);
    const chin=rotate(gaze,cross(gaze,up),-(.12+.36*shock));
    const face=unit(mix(base.head.u,chin,ease(0,.46,u)));
    const ear=unit(cross(face,unit(mix(base.head.v,up,tuck))));
    place(parts.head,neck,face,cross(ear,face),ear);

    const knees=parts.kilt?[]:null;
    a.feet.length=0;
    for(const s of [-1,1]){
      const sign=s*spin>0?1:-1;
      const outside=mul(axis,dir[0]<0?s:-s);
      const boot=base['boot'+s],shoe=base['foot'+s];
      const joint=add(hip,side,s*3.15);
      const release=ease((blast ? .06:.24)+sign*.032,.814,u);
      const reach=sign<0?29:32.4;
      const toe=add(add(hip,dir,-reach),outside,7.7+spin*sign*2);
      toe[1]=floor(toe[0],toe[2])+3.8;
      let ankle=mix(boot.o,toe,release);
      ankle[1]+=arc*(.93+sign*.22)+Math.sin(Math.PI*release)*(blast?6:2.1);
      const stride=sub(ankle,joint);
      if(length(stride)>35.72)ankle=add(joint,unit(stride),35.72);
      const old=sub(base['thigh'+s].o,mix(boot.o,add(base.coat.o,base.coat.w,s*3.15),.5));
      const pole=unit(mix(unit(old),add(outside,Y,dir[0]<0 ? .91:.32),ease(.01,.52,u)));
      const knee=hinge(joint,ankle,pole,17.9);
      if(knees)knees.push(knee);
      const soleAxis=unit(mix(shoe.v,dir,release));
      const tip=unit(mix(shoe.u,add(Y,outside,.64),release));
      const edge=unit(cross(tip,soleAxis)),toeAxis=cross(soleAxis,edge);
      const sole=add(ankle,soleAxis,-3.05);
      place(parts['foot'+s],sole,toeAxis,soleAxis,edge);
      align(parts['thigh'+s],knee,joint,17.6);
      align(parts['boot'+s],ankle,knee,18,edge);
      a.feet.push(sole);

      const shoulder=add(add(hip,up,18),side,s*6.97);
      const hand=base['hand'+s],elbow0=base['sleeve'+s].o;
      const protect=burn?pulse(u,.035,.232,.36,.62):0;
      const rest=add(add(shoulder,outside,11+4*sign),dir,sign*(blast?13:8)-6);
      rest[1]=floor(rest[0],rest[2])+2.8;
      const lift=blast?Math.sin(Math.PI*clamp(u/.76)):0;
      const fling=add(add(shoulder,front,7),side,13*s);
      fling[1]+=lift*9;
      const handoff=ease(.025,.72,u);
      let grip=mix(add(hand.o,recoil),rest,handoff);
      grip=mix(grip,fling,lift);
      grip=mix(grip,add(add(add(neck,front,7),side,s*5),up,6),protect);
      if(length(sub(grip,shoulder))>23.24)
        grip=add(shoulder,unit(sub(grip,shoulder)),23.24);
      const target=add(outside,Y,-1+1.38*tilt);
      const poleArm=mix(unit(sub(elbow0,mix(shoulder,hand.o,.5))),target,tuck);
      const elbow=hinge(shoulder,grip,poleArm,11.72);
      const ground=floor(elbow[0],elbow[2])+3.64;
      if(elbow[1]<ground){
        // Rotate around the shoulder–grip line when the elbow meets
        // the floor. The sleeve and cuff keep their original lengths.
        const v=unit(sub(grip,shoulder)),b=unit(cross(v,Y)),a=cross(b,v);
        const mid=mix(grip,shoulder,.5),r=sub(elbow,mid);
        const radius=length(r),y=Math.min(radius,(ground-mid[1])/Math.max(1e-6,a[1]));
        const sign=b[0]*r[0]+b[2]*r[2]<0?-1:1;
        const lateral=sign*Math.sqrt(Math.max(0,radius*radius-y*y));
        for(let i=0;i<3;i++)elbow[i]=mid[i]+y*a[i]+lateral*b[i];
      }
      const wrist=add(grip,unit(sub(elbow,grip)),1.25);
      align(parts['sleeve'+s],elbow,shoulder,11.55);
      align(parts['cuff'+s],wrist,elbow,10);
      place(parts['hand'+s],grip,hand.u,hand.v,hand.w);
    }
    if(knees)drape(team,parts,hip,front,up,side,knees);
    if(parts.gun||parts.sabre)drop(team,a,base,path,u,recoil,floor);
  }

  return {build,pose,stride,contact,snapshot,collapse};
})();
