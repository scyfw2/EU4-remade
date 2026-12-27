'use strict';
// Articulate an existing one-draw-call hull or stronghold for the few
// seconds it is coming apart. Frames always start from bind coordinates.
window.GloryWreckage=(()=>{
  const clamp=t=>Math.max(0,Math.min(1,t));
  const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
  function bind(T,group,d,fx,wet){
    const mesh=group.children[0],geo=mesh.geometry;
    const p=geo.attributes.position,n=geo.attributes.normal;
    const xyz=p.array.slice(),normals=n.array.slice();
    const c=Math.cos(group.rotation.y),s=Math.sin(group.rotation.y);
    const x=d.dx*c-d.dz*s,z=(d.dx*s+d.dz*c)*Math.sign(group.scale.z);
    const update=d.family==='ship'?founder(group,mesh,xyz,x,z,d):collapse(group,mesh,xyz,x,z,d);
    const launch=fx&&d.family==='ship'&&group.userData.waterline?rescue(T,group,fx,d,z,wet):null;
    const culled=mesh.frustumCulled;
    mesh.frustumCulled=false;
    function pose(t){
      launch?.pose(t);
      mesh.visible=t<.96;
      if(!mesh.visible)return;
      update(t,p.array);p.needsUpdate=true;geo.computeVertexNormals();
    }
    function clear(keepLaunch=false){
      if(!keepLaunch)launch?.dispose();
      p.array.set(xyz);p.needsUpdate=true;
      n.array.set(normals);n.needsUpdate=true;
      mesh.visible=true;mesh.frustumCulled=culled;
      mesh.position.set(0,0,0);mesh.rotation.set(0,0,0);
      if(group.userData.rig&&group.children[1])group.children[1].visible=true;
    }
    return {pose,clear,launch};
  }

  function founder(group,mesh,base,dx,dz,d){
    const {fit,deck,spars}=group.userData.rig;
    const steam=fit==='ironclad',transport=fit==='transport';
    const hit=d.kind==='shell',burn=d.kind==='fire';
    const side=Math.abs(dz)>.23?Math.sign(dz):d.seed<.5?-1:1;
    const end=Math.abs(dx)>.31?Math.sign(dx):d.seed<.5?1:-1;
    const hinge=steam?7.1:deck+1.56;
    const points=steam?[-5,1.88]:spars.map(a=>a[0]);
    const masts=points.map(x=>({x,verts:[]}));
    // Rigging and yards fall with their nearest mast. The lower stays
    // and gun deck keep their attachment points as the hull heels.
    for(let i=0;i<base.length;i+=3){
      if(base[i+1]<=hinge)continue;
      let closest=masts[0];
      for(const m of masts)if(Math.abs(base[i]-m.x)<Math.abs(base[i]-closest.x))closest=m;
      closest.verts.push(i);
    }
    const wake=group.children[1];
    return (t,a)=>{
      if(wake)wake.visible=t<.13;
      const jolt=Math.sin(clamp(t/.245)*Math.PI)*(hit ? .16:.061);
      const flood=ease((t-(burn ? .20:.12))/.82);
      const bow=ease((t-.29)/.665);
      const list=steam ? .63:transport?1.02:.88;
      mesh.rotation.set(side*(jolt+list*flood),0,end*(.054*jolt+(steam ? .52:.35)*bow),'ZXY');
      mesh.position.y=-.61*jolt-3.4*ease(t/.6)-(steam?24:26)*bow*bow;
      mesh.position.x=dx*(jolt*7+flood*2.38);
      mesh.position.z=dz*(jolt*5+flood*1.78);
      for(const m of masts){
        const delay=.13+(m.x*end+16)*.006+(hit?0:.105);
        const drop=clamp((t-delay)/.55);
        const fall=drop*drop*(2-drop);
        const theta=side*fall*(steam ? .66:burn?1.06:.83);
        const c=Math.cos(theta),s=Math.sin(theta);
        for(const i of m.verts){
          const y=base[i+1]-hinge,z=base[i+2];
          // Ease in over the first plank above the hinge. The base of
          // each mast stays embedded in its step as the head hits water.
          const k=clamp(y*.48);
          a[i+1]=base[i+1]+(y*(c-1)-z*s)*k;
          a[i+2]=z+(y*s+z*(c-1))*k;
        }
      }
    };
  }

  // The same ship’s boat serves landing parties and survivors.
  function launchKit(T,band){
    const ink=0x252b32,tar=0x473324,oak=0x90562f,honey=0xdca15d,cream=0xfdebc5;
    const white=0xfff8e6,red=0xb93527,blue=0x244673,skin=0xe7a172;
    const material=new T.MeshLambertMaterial({transparent:true});
    const batch=(geo,n)=>{
      const m=new T.InstancedMesh(geo,material,n);
      m.frustumCulled=false;m.renderOrder=2;m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      band.add(m);return m;
    };
    const beads=batch(new T.SphereGeometry(1,9,6),144);
    const beams=batch(new T.CylinderGeometry(1,1,1,8),96);
    const planks=batch(new T.BoxGeometry(1,1,1),32);
    const rings=batch(new T.TorusGeometry(1,.046,4,28),32);
    const batches=[beads,beams,planks,rings],color=new T.Color();
    const m=new T.Object3D(),up=new T.Vector3(0,1,0),dir=new T.Vector3();
    function stamp(mesh,col){
      m.updateMatrix();mesh.setMatrixAt(mesh.count,m.matrix);
      mesh.setColorAt(mesh.count++,color.setHex(col));
    }
    function drop(mesh,col,p,w,h=w,v=w,y=0){
      m.position.set(...p);m.scale.set(w,h,v);m.rotation.set(0,y,0);stamp(mesh,col);
    }
    function line(col,a,b,r,z=r,mesh=beams){
      dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
      const len=dir.length();if(len<.001)return;
      m.scale.set(r,len,z);m.quaternion.setFromUnitVectors(up,dir.normalize());
      m.position.set(...a).addScaledVector(dir,len/2);stamp(mesh,col);
    }
    function wash([x,,z],k,q){
      if(q<=0||q>=1)return;
      m.rotation.set(Math.PI/2,0,0);m.position.set(x,.017, z);
      const r=k*(.46+1.17*q);
      m.scale.set(r,.69*r,r*Math.sin(q*Math.PI));stamp(rings,q>.6?0x7faaba:0xcbe6e4);
    }
    const shift=([x,y,z],a,b,f)=>[x+a,y+b,z+f];
    const blend=(a,b,f=.5)=>a.map((x,i)=>x+(b[i]-x)*f);

    // Clinker planks, a dark rub rail and a pale gunwale surround an
    // open well. The transom is square, the stem rises at the bow.
    const vertices=[],colors=[];
    function panel(a,b,c,e,col){
      const rgb=color.setHex(col).toArray();
      for(const v of [a,b,c,c,e,a]){vertices.push(...v);colors.push(...rgb);}
    }
    const shape=[[-5.64,.96],[-4.7,1.52],[-2.6,1.88],[.65,1.98],[3.25,1.58],[5.1,.8],[6.05,.035]];
    const skinAt=(h,k)=>[-1,1].flatMap(sign=>
      (sign>0?shape:shape.slice().reverse()).map(([x,w])=>[x*(.91+.09*k),h+.33*(x/6)**4,sign*w*k]));
    let old=skinAt(-.51,.64);
    for(const [h,k,col] of [[.12,.81,tar],[.54,.97,oak],[.86,1.01,cream],[1,1.04,tar],[1.1,1.04,honey],
                             [1.1,.92,cream],[.49,.82,oak],[.42,0,tar]]){
      const row=skinAt(h,k);
      for(let j=0;j<old.length;j++){
        const next=(j+1)%old.length;panel(old[j],old[next],row[next],row[j],col);
      }
      old=row;
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
    const hull=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,transparent:true}));
    hull.renderOrder=1;band.add(hull);
    function sailor(p,coat,hat,lean=0,face=1,yaw=0){
      const c=Math.cos(yaw),s=Math.sin(yaw);
      const move=(v,x,y,z)=>shift(v,x*c+z*s,y,z*c-x*s);
      const shoulder=move(p,lean,.83,0),head=move(shoulder,.075*face,.62,0);
      line(coat,p,shoulder,.49);
      drop(beads,coat,shoulder,.48,.28,.63,yaw);
      drop(beads,skin,head,.402,.46,.39);
      drop(beads,tar,move(head,-face*.165,.033,0),.312,.4,.416);
      drop(beads,skin,move(head,face*.38,-.066,0),.1,.126,.096);
      for(const side of [-1,1])drop(beads,ink,move(head,.367*face,.009,.153*side),.038,.048,.034);
      drop(beads,hat,move(head,-.015,.26,0),.47,.28,.47);
      drop(beads,hat===red?red:ink,move(head,0,.17,0),.491,.08,.479);
      line(hat===red?blue:red,move(shoulder,0,.11,0),move(shoulder,0,.24,0),.365);
      return shoulder;
    }
    function arm(p,k,hand,col,elbow,yaw=0){
      const shoulder=shift(p,k*.5*Math.sin(yaw),0,k*.5*Math.cos(yaw)),joint=elbow||shift(blend(shoulder,hand),-.09,-.18,k*.14);
      line(col,shoulder,joint,.192);
      drop(beads,col,joint,.185);
      line(skin,joint,hand,.148);
      drop(beads,skin,hand,.18);
    }
    function row(boat,rowing,stroke,load,fold=0){
      const tau=2*Math.PI;
      for(const x of [-3.88,-1.47,1.29,3.84]){
        m.position.set(...boat(x,.86,0));m.quaternion.copy(hull.quaternion);
        m.scale.set(.72,.21,Math.abs(x)>2?2.81:3.48);stamp(planks,honey);
      }
      // Oarlocks are fixed to the rail. Both the grip and the wet blade
      // pivot about the same point, with the crew following the handles.
      for(const x of [-1.47,1.29]){
        const coat=x<0?white:blue;
        const lean=-.24-.32*Math.sin(stroke)*load;
        const p=sailor(boat(x,.98,0),coat,x<0?red:cream,lean,-1,hull.rotation.y);
        for(const k of [-1,1]){
          const knee=boat(x-.74,1.15,k*.28);
          line(ink,boat(x,1.09,k*.28),knee,.237);
          line(ink,knee,boat(x-1.04,.62,k*.31),.164);
          const dy=-.21-.18*Math.cos(stroke),dx=.463*Math.sin(stroke);
          const reach=r=>boat(x-.72+((1-fold)*dx-fold)*r,1.28+((1-fold)*dy+.06*fold)*r,(1.87+r*(1-fold))*k);
          const hand=reach(-1.60),tip=reach(4.16);
          const rest=boat(x-.72,1.10,k*1.87);
          drop(beads,tar,rest,.21,.32,.23);
          line(honey,hand,tip,.106);
          line(oak,reach(3),tip,.38,.19,planks);
          arm(p,k,hand,coat,null,hull.rotation.y);
          if(rowing>0&&rowing<1&&fold<.32)wash(tip,.78,((stroke/tau+.15)%1));
        }
      }
    }
    return {ink,tar,oak,honey,cream,white,red,blue,material,beads,planks,batches,drop,line,wash,shift,blend,hull,sailor,arm,row};
  }

  // Rehearse the launch in the ship's original frame. The boat, the men
  // and floating timber belong to the water, not to the rolling gun deck.
  function rescue(T,ship,root,d,dz,wet){
    const {fit,deck}=ship.userData.rig,{halfWidth,length}=ship.userData.waterline;
    const tau=Math.PI*2,yaw=ship.rotation.y,c=Math.cos(yaw),s=Math.sin(yaw);
    const side=-(Math.abs(dz)>.23?Math.sign(dz):d.seed<.5?-1:1)*Math.sign(ship.scale.z);
    // Prefer the side clear of the falling masts. In a harbour check the
    // entire path from the rail to the last stroke against the water mask.
    const open=(u,v)=>{
      if(!wet)return true;
      const x=u*root.scale.x,z=v*root.scale.x;
      return wet(root.position.x+c*x+s*z,root.position.z+c*z-s*x);
    };
    let bow=d.seed>.5?1:-1,sign=side,best=-Infinity;
    for(const k of [side,-side])for(const f of [bow,-bow]){
      let score=k===side?5:0;
      for(const u of [-11,-7,-4,0,4,7])for(const v of [8,12,16,20]){
        if(open(u*f,v*k))score++;
      }
      if(score>best){sign=k;bow=f;best=score;}
    }
    const band=new T.Group();band.name='abandon-ship';
    band.rotation.y=yaw;band.scale.set(bow,1,sign);
    root.add(band);
    const {ink,tar,oak,honey,cream,white,red,blue,material,planks,batches,drop,wash,shift,blend,hull,sailor,arm,row}=launchKit(T,band);
    const phase=d.seed*tau,rail=halfWidth+2.7,mid=length*.135;
    // One time unit is the original sinking clip. The boat stops to haul
    // a man aboard, then pulls away only as far as the channel permits.
    const end=2.3,stopX=8.16-mid,stopZ=rail+7.57;
    let reach=0;
    for(let step=1;step<=7;step++){
      const x=stopX+.917*step,z=stopZ+.399*step;
      if(![[5.8,0],[3,1.8],[3,-1.8],[0,2],[0,-2],[-5,0]].every(([u,v])=>
        open((x+.917*u-.399*v)*bow,(z+.399*u+.917*v)*sign)))break;
      reach=step;
    }
    const drift=[[10.59,12.78,4],[-12.1,9.36,7],[-2.43,4.18,6],[15.04,4.4,5],[-16.9,14.5,6]];
    const count=fit==='privateer'?3:fit==='transport'||fit==='battleship'?5:4;
    const swimmers=drift.slice(0,count).map(([u,v,push],i)=>{
      const x=u+1.18*Math.sin(phase+i);
      if(!open(x*bow,v*sign)||!open(x*bow,(v+push)*sign))return null;
      return {x,v,push};
    });
    function pose(t){
      const alpha=ease((t-.115)/.083)*ease((end-t)/.25);
      band.visible=alpha>.001;if(!band.visible)return;
      material.opacity=hull.material.opacity=alpha;
      for(const mesh of batches)mesh.count=0;
      const fall=ease((t-.127)/.169),run=ease((t-.275)/.505);
      const chop=Math.sin(phase+t*tau*2.6),lift=(1-fall)*(deck*.65+.9);
      const splash=clamp((t-.289)*8),dip=-.35*Math.sin(Math.PI*splash);
      const heading=-.41*run+.048*Math.sin(t*12);
      const take=swimmers[0]?ease((t-.9)/.52):0,settle=swimmers[0]?ease((t-1.28)/.25):0;
      const rowingOut=ease((t-1.44)/.82),way=reach*rowingOut;
      const bx=-mid+8.16*run+.917*way,bz=rail+1.84*fall+5.73*run+.399*way;
      const by=lift+.11*chop+dip;
      hull.position.set(bx,by,bz);hull.rotation.set(.076*chop,heading,.046*Math.cos(t*15),'YXZ');
      hull.updateMatrix();
      const local=new T.Vector3(),boat=(x,y,z)=>local.set(x,y,z).applyMatrix4(hull.matrix).toArray();
      const rowing=clamp((t-.288)/.551),stroke=tau*(rowing*2.18+way*.34),load=ease((t-.25)/.087);
      const rest=ease((t-.78)/.19)*(1-(reach?ease((t-1.33)/.18):0));
      row(boat,way?rowingOut:rowing,stroke,load*(1-rest),.82*rest);
      const help=swimmers[0]?ease((t-.5)/.35):0;
      const rescuer=sailor(boat(3.89-1.03*take,1.02,.69*take),white,blue,.37+.31*help-.52*take,1,heading);
      arm(rescuer,1,boat(4.46-1.22*take,1.11,.83+.51*take),white,null,heading);
      const grip=boat(5.15+.48*help-1.79*take,1.16+.03*help+.65*Math.sin(take*Math.PI)+.33*take,-.47*help+.38*take);
      arm(rescuer,-1,grip,white,null,heading);
      for(const k of [-1,1]){
        const edge=boat(-5.54,0,k*.94);
        wash(edge,1.57,splash);
        if(t>.311)wash(edge,1.11,(t*4.5)%1);
      }

      // Swimmers surface independently. One reaches the bow, one clings
      // to a spar, the others tread water and signal with their free arms.
      for(let i=0;i<swimmers.length;i++){
        const f=clamp((t-.221-.043*i)/.152);if(!f||!swimmers[i])continue;
        const beat=t*tau*3.55+i*2.38+phase,roll=Math.sin(beat),crest=Math.sin(beat*.69);
        let x=swimmers[i].x+Math.min(t,1)*.92,z=swimmers[i].v+swimmers[i].push*ease(f);
        let y=-.45+.24*crest-1.97*(1-ease(f));
        if(!i){
          const target=boat(6.85-2.51*take,1.64-.65*settle,-.29-.07*take);
          x+=(target[0]-x)*help;z+=(target[2]-z)*help;
          y+=(target[1]-y)*ease((t-.86)/.37);
        }
        const col=[blue,white,red,white,blue][i];
        const aboard=i?0:take;
        const p=sailor([x,y,z],col,[cream,red,ink,blue,red][i],.13*roll*(1-aboard)-.23*aboard,i%2?1:-1,heading*aboard);
        const k=i%2?-1:1;
        const plea=shift(p,.52*roll,1.32+.13*crest,k*(.89+.39*Math.cos(beat)));
        const armEnd=i?plea:blend(plea,grip,help);
        arm(p,k,armEnd,col,shift(blend(shift(p,0,0,k*.48),armEnd),-.16,.02,.23*k),heading*aboard);
        let hold=shift(p,.41+.52*roll,-.31,-1.47*k);
        if(!i)hold=blend(hold,boat(5.03,1.19,-.72),help);
        if((i===1||i===3)&&f>.28){
          const timber=[x,.075+.07*crest,z-k*1.22];
          timber[1]-=.68*(1-ease((f-.28)/.5));
          drop(planks,oak,timber,4.69,.46,.78,-.075*roll);
          drop(planks,honey,shift(timber,0,.24,0),4.61,.05,.65,-.075*roll);
          for(const end of [-1,1])drop(planks,tar,shift(timber,1.3*end,.29,.097*end*roll),.13,.06,.72,-.075*roll);
          arm(p,-k,shift(timber,.44,.29,0),col);
        }else arm(p,-k,hold,col,null,heading*aboard);
        if(aboard<.26){
          wash(p,1.27,(t*3.87+i*.44)%1);
          wash(p,1.01,(t*3.87+i*.44+.46)%1);
        }
      }
      for(const mesh of batches){
        mesh.visible=mesh.count>0;
        if(mesh.visible){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;}
      }
    }
    return {pose,band,end,dispose(){for(const m of batches)m.dispose();}};
  }

  function collapse(group,mesh,base,dx,dz,d){
    const sections=group.userData.sections;
    const fire=d.kind==='fire',siege=d.kind==='shell';
    const side=d.seed>.5?1:-1;
    const wall=[];
    // A localized breach propagates across the curtain before the rear
    // revetments give way. Share coordinates at the seams of each layer.
    for(let i=0,part=0;i<base.length;){
      const item=sections[part];
      if(item?.start===i){i=item.end;part++;continue;}
      const x=base[i],y=base[i+1],z=base[i+2];
      const reach=(x*dx+z*dz+26)/52,dist=Math.hypot(x,z);
      const jitter=.5+.5*Math.sin(x*1.37+z*1.9);
      const delay=(fire ? .19:.045)+clamp(reach)*.29+.067*jitter;
      if(y>0)wall.push({i,delay,dx:x*.129+.84*dx,dz:z*.129+.84*dz,
        drop:Math.min(1,y*.21),floor:Math.min(y,.62+1.23*jitter+.13*Math.cos(dist))});
      i+=3;
    }
    const objects=sections.map(section=>{
      const [x,y,z]=section.pivot;
      const gun=section.role==='gun',keep=section.role==='keep';
      const delay=(gun&&siege ? .03:fire ? .20:.105)+.17*clamp(.5+(x*dx+z*dz)/48);
      const yaw=Math.atan2(dz,dx)+side*(gun ? .55:keep?-.37:.085);
      return {...section,x,y,z,delay,gun,keep,u:Math.cos(yaw),v:Math.sin(yaw)};
    });
    return (t,a)=>{
      const subside=ease((t-.74)/.22);
      for(const m of wall){
        const i=m.i,k=clamp((t-m.delay)/.367),drop=k*k;
        const shove=m.drop*drop*(1.45-.45*k);
        a[i]=base[i]+m.dx*shove;
        a[i+2]=base[i+2]+m.dz*shove;
        a[i+1]=base[i+1]*(1-drop)+m.floor*drop;
      }
      for(const o of objects){
        const k=clamp((t-o.delay)/(o.gun ? .43:.49));
        const slide=k*k*(1.42-.42*k);
        const rad=(o.gun ? .982:o.keep?1.405:1.07)*slide;
        const c=Math.cos(rad),s=Math.sin(rad);
        const h=o.y*(1-slide)+(o.gun?2.28:1.16)*slide+(o.gun&&siege?4.2*Math.sin(Math.PI*k):0);
        const travel=(o.gun?4.2:1.87)*slide;
        for(let i=o.start;i<o.end;i+=3){
          const x=base[i]-o.x,y=base[i+1]-o.y,z=base[i+2]-o.z;
          const along=x*o.u+z*o.v;
          const shift=travel+along*(c-1)+y*s;
          a[i]=base[i]+shift*o.u;
          a[i+1]=h+y*c-along*s;
          a[i+2]=base[i+2]+shift*o.v;
        }
      }
      mesh.position.y=-8*subside;
    };
  }
  return {bind,launchKit};
})();
