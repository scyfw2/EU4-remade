'use strict';
// Terrain settles every vertex on the relief and blends the canopy normals
// into the slope normals before batching each region.
window.GloryNature=(()=>{
  const broad=[0x51694e,0x5a6f50,0x637651,0x687956];
  const fir=[0x425e4c,0x49644d,0x4e674e];
  const rock=[0xa29d92,0x8f897e,0xb7b1a1,0x797970,0x696964];
  const palette=new Map();
  // Crown section from the lower branches to the shoulder, as fractions of
  // tree height, spread, ambient light, upward component of the normal.
  const oak=[[.26,.48,.34,-.48],[.49,1,.68,.16],[.76,.9,.96,.64],[.92,.54,1.09,.94]];
  const spruce=[[.13,.76,.45,-.14],[.29,1,.66,.37],[.61,.73,.88,.54],[.88,.36,1,.73]];
  const youngSpruce=spruce.slice(1);
  const shrub=[[.02,.75,.48,.08],[.43,1,.74,.48],[.84,.69,1,.86]];
  function build(T,kind,seed,accept,continental=false){
    let key=(Math.imul(seed+91,1274126177)^0x51633e2d)>>>0;
    const rnd=()=>{key^=key<<13;key^=key>>>17;key^=key<<5;return (key>>>0)/4294967296;};
    const pick=a=>a[Math.floor(rnd()*a.length)],tau=Math.PI*2;
    const pos=[],colors=[],shading=[],group=new T.Group();
    function face(a,b,c,hue,light=1){
      if(!palette.has(hue))palette.set(hue,new T.Color(hue));
      const t=palette.get(hue);
      for(const v of [a,b,c]){
        pos.push(v[0],v[1],v[2]);
        shading.push(v[4]||0,v[5]||0,v[6]||0);
        const f=v[3]*light;
        colors.push(t.r*f,t.g*f,t.b*f);
      }
    }
    function crag(x,z,r,hue){
      const start=rnd()*tau,peak=[x+(rnd()-.5)*r*.7,r-.41,z+(rnd()-.5)*r*.7,1.27];
      const rim=[],base=[];
      for(const row of [base,rim]){
        const top=row===rim;
        for(let k=0;k<7;k++){
          const a=start+tau*k/7+(top?.26:0),size=r*(.74+.52*rnd())*(top?.93:.8);
          const h=(top?.61:-.06)+.18*(rnd()-.5);
          row.push([x+Math.cos(a)*size,h*r-.41,z+Math.sin(a)*size*.68,top?.93:.26]);
        }
      }
      for(let i=0;i<7;i++){
        const j=(i+1)%7;
        face(base[i],rim[i],base[j],hue,.88+.24*rnd());
        face(base[j],rim[i],rim[j],hue,.88+.24*rnd());
        face(rim[i],peak,rim[j],hue,.88+.24*rnd());
      }
    }
    function bole(x,z,h,r,drift,a){
      // Taper the exposed trunk and let two boughs disappear into the crown.
      const base=[],fork=[],bark=0x72573d;
      for(let i=0;i<5;i++){
        const dx=Math.cos(a+tau*i/5),dz=Math.sin(a+tau*i/5);
        base.push([x+dx*h*.049,-.35,z+dz*h*.049,.63]);
        fork.push([x+drift*.48+dx*h*.026,h*.55,z+dz*h*.026,.83]);
      }
      for(let i=0;i<5;i++){
        const j=(i+1)%5;
        face(base[i],fork[i],base[j],bark);
        face(base[j],fork[i],fork[j],bark);
      }
      for(const side of [-1,1]){
        const bough=[x+drift*.66+side*Math.cos(a)*r*.79,h*(.63+side*.084),z+side*Math.sin(a)*r*.79,.68];
        const ring=[];
        for(let i=0;i<3;i++){
          const t=a+tau*i/3;
          ring.push([x+drift*.31+Math.cos(t)*h*.032,h*(.22+.057*side),z+Math.sin(t)*h*.032,.77]);
        }
        for(let i=0;i<3;i++)face(ring[i],bough,ring[(i+1)%3],bark);
      }
    }
    function tree(x,z,h,r,hue,shape){
      const profile=continental?shape.slice(1):shape===spruce&&h<6?youngSpruce:shape;
      const sides=continental?5:shape===oak?(h<6.8?8:10):profile===youngSpruce?6:7;
      const start=rnd()*tau,phase=rnd()*tau;
      const drift=(rnd()-.5)*r*.42,aspect=.82+.24*rnd();
      if(shape!==shrub){
        const trunk=[x,.63*h,z,.85],s=h*.057;
        const a=[x-s,-.35,z-s,.59],b=[x+s,-.35,z-s,.59],c=[x,-.35,z+s,.54];
        face(a,trunk,b,0x614d38);face(b,trunk,c,0x614d38);face(c,trunk,a,0x614d38);
      }
      crown(x,z,h,r,hue,profile,sides,start,phase,drift,aspect,0);
    }
    function crown(x,z,h,r,hue,profile,sides,start,phase,drift,aspect,lift){
      let last;
      for(const [height,spread,light,up] of profile){
        const row=[];
        for(let k=0;k<sides;k++){
          const a=start+tau*k/sides+height*.41,dx=Math.cos(a),dz=Math.sin(a);
          // Coherent lobes from the same bough run across several rings.
          const lobe=.1*Math.sin(3*a+phase)+.07*Math.sin(5*a+start);
          const radius=r*spread*(1+lobe*(lift?1.33:1)+.13*(rnd()-.5));
          const y=h*(lift+(1-lift)*(height+.34*lobe+.103*(rnd()-.5)));
          const side=Math.sqrt(1-up*up);
          row.push([x+drift*height+dx*radius,y,z+dz*radius*aspect,
            light*(.96+.08*rnd()),dx*side,up,dz*side]);
        }
        if(!last&&lift){
          const base=[x+drift*.43,h*(lift-.053),z,.31,0,-1,0];
          for(let k=0;k<sides;k++)face(row[k],row[(k+1)%sides],base,hue);
        }
        if(last)for(let k=0;k<sides;k++){
          const m=(k+1)%sides;
          face(last[k],row[k],last[m],hue);
          face(last[m],row[k],row[m],hue);
        }
        last=row;
      }
      const top=[x+drift,h,z,1.11,0,1,0];
      for(let k=0;k<sides;k++)face(last[k],top,last[(k+1)%sides],hue);
    }
    // A short stand along one contour, with smaller trees at each end.
    function stand(x,z,angle,count,shape,height){
      const pine=shape===spruce,step=height*(pine?.53:.79);
      const hue=pick(pine?fir:broad);
      for(let j=0;j<count;j++){
        const offset=j-(count-1)/2,run=offset*step,across=(rnd()-.5)*step;
        const h=height*(.97-.7*Math.abs(offset)/count+.18*rnd());
        tree(x+Math.cos(angle)*run-Math.sin(angle)*across,
          z+Math.sin(angle)*run+Math.cos(angle)*across,
          h,h*(pine?.42:.78),hue,shape);
      }
    }
    // Clumps follow three short arcs with unequal gaps for approaching columns.
    // Keep the centre free even on an empty hex: stems never move under troops.
    function grove(){
      const stems=group.userData.stems=[];
      const start=tau*rnd(),count=6+(rnd()*3|0),tint=rnd()*2|0;
      const sizes=continental?[2,1,1]:[3,2,count-5],arcs=[start,start+1.53+.55*rnd(),start+3.3+1.13*rnd()];
      for(let i=0;i<3;i++){
        const n=sizes[i],step=.305+.088*rnd();
        const green=pick(fir),hue=broad[tint+(rnd()*2|0)];
        for(let j=0;j<n;j++){
          const side=j-(n-1)*.5,t=arcs[i]+side*step+.063*(rnd()-.5);
          const d=23.5+5.25*rnd(),x=d*Math.cos(t),z=d*Math.sin(t);
          if(accept&&!accept(x,z))continue;
          const pine=kind==='pine'||kind==='forest'&&rnd()<.14;
          const h=(pine?20.7:18.5)+rnd()*4.9-3.1*Math.abs(side)-i*.84;
          const r=Math.min(h*((pine?.23:.33)+.032*rnd()),d-18.1);
          const a=rnd()*tau,k=pos.length/3;
          // On continental boards retain a complete open grove in every
          // woodland hex, but batch smaller crowns without the underbrush.
          if(continental){
            if(kind==='palm')palm(x,z,h,tau*rnd());
            else tree(x,z,h,r,pine?green:hue,pine?spruce:oak);
            stems.push({x,z,h,r:kind==='palm'?h*.52:r,start:k,end:pos.length/3});
            continue;
          }
          if(kind==='palm')palm(x,z,h,tau*rnd());
          else if(pine)firTree(x,z,h,r,green,a);
          else{
            // Open fork, asymmetric under-crown and sunlit secondary bough.
            const drift=(rnd()-.5)*r*.4,splay=r*.79;
            bole(x,z,h,r,drift,a);
            crown(x,z,h,r,hue,oak,8,a,t,drift,.87+.18*rnd(),.364);
            crown(x+Math.cos(a)*splay,z+Math.sin(a)*splay,h*(.78+.105*rnd()),
              r*.59,broad[tint+1],shrub,6,a+1,t+1,drift,.91,.585);
            crown(x-Math.cos(a)*splay,z-Math.sin(a)*splay,h*(.67+.12*rnd()),
              r*.54,hue,shrub,5,a+2,t+2,drift,.94,.645);
          }
          const brush=kind==='palm'?0x878c52:pine?0x657552:0x76864c;
          // Low scrub clustered beside roots, not a solid hedge around the unit.
          const l=a+1.8,bx=x+2.88*Math.cos(l),bz=z+2.88*Math.sin(l);
          if(rnd()<.7&&(!accept||accept(bx,bz))){
            const s=1.64+rnd()*.8;
            crown(bx,bz,s,s*1.04,brush,shrub,6,t,l,.17,.71,0);
          }
          for(let tuft=0;tuft<3;tuft++){
            const v=tuft*2.4+l,gx=x+2.4*Math.cos(v),gz=z+2.4*Math.sin(v);
            for(let j=0;j<3;j++){
              const b=v+j*2.4,c=Math.cos(b),s=Math.sin(b);
              face([gx+.33*s,-.23,gz-.33*c,.4],[gx+1.13*c,.69+rnd(),gz+1.13*s,1.3],
                [gx-.33*s,-.23,gz+.33*c,.47],brush);
            }
          }
          stems.push({x,z,h,r:kind==='palm'?h*.52:r,start:k,end:pos.length/3});
        }
      }
    }
    function firTree(x,z,h,r,hue,a){
      // Leave a length of bare trunk below the drooping, staggered whorls.
      shaft([[x,-.45,z,.67,.6],[x,h*.35,z,.46,.83],[x,h*.78,z,.23,.78]],0x6f5137,5);
      for(let j=0;j<3;j++){
        const b=.27+.174*j,shift=.26*j,point=[x-shift,(b+.38)*h,z,1.13,0,1,0];
        const rim=[],shoulder=[];
        for(let k=0;k<8;k++){
          const t=a+.42*j+tau*k/8,u=Math.cos(t),v=Math.sin(t);
          const d=r*(1-.232*j)*((k%2?.68:.92)+.2*rnd());
          rim.push([x+u*d-shift,(b+.065*rnd())*h,z+v*d,.45+.1*j,u,.24,v]);
          shoulder.push([x+.55*u*d-shift,(b+.113+.032*rnd())*h,z+.55*v*d,.79+.11*j,u,.49,v]);
        }
        for(let k=0;k<8;k++){
          const l=(k+1)%8;
          face(rim[k],shoulder[k],rim[l],hue);
          face(rim[l],shoulder[k],shoulder[l],hue);
          face(shoulder[k],point,shoulder[l],hue);
          // Let the lower boughs droop below each irregular skirt.
          const t=a+.42*j+tau*(k+.46)/8,d=r*(1-.232*j);
          const tip=[x+1.09*d*Math.cos(t)-shift,(b-.036-.04*Math.cos(k*6.9+a))*h,
            z+1.09*d*Math.sin(t),.67+.1*j,Math.cos(t),.25,Math.sin(t)];
          face(shoulder[k],rim[k],tip,hue,.84);
          face(shoulder[k],tip,shoulder[l],hue,.91);
          face(shoulder[l],tip,rim[l],hue,.85);
        }
      }
    }
    // Rings along an inclined palm trunk or a columnar cactus branch.
    // The section stays horizontal while its centre bends toward the tip.
    function shaft(points,hue,sides){
      let last;
      const a=tau*rnd();
      for(const [x,y,z,r,shade] of points){
        const row=[];
        for(let j=0;j<sides;j++){
          const t=a+tau*j/sides,dx=Math.cos(t),dz=Math.sin(t);
          row.push([x+r*dx,y,z+r*dz,shade,dx,.22,dz]);
        }
        if(last)for(let j=0;j<sides;j++){
          const k=(j+1)%sides;
          face(last[j],row[j],last[k],hue);
          face(last[k],row[j],row[k],hue);
        }
        last=row;
      }
      const [x,y,z,r]=points.at(-1),cap=[x,y+r*.58,z,1.13,0,1,0];
      for(let j=0;j<sides;j++)face(last[j],cap,last[(j+1)%sides],hue);
    }
    function palm(x,z,h,angle){
      const dx=h*.19*Math.cos(angle),dz=h*.19*Math.sin(angle);
      const u=x+dx,v=z+dz;
      shaft([[x,-.5,z,.77,.53],[x+.37*dx,h*.6,z+.37*dz,.47,.9],[u,h,v,.62,.65]],0x996942,5);
      const crown=[u,h,v,.48,0,1,0],green=pick([0x687e41,0x648247,0x7d894a]);
      for(let i=0;i<8;i++){
        const a=angle+i*2.39996,s=Math.sin(a),c=Math.cos(a);
        const length=h*(.53+.13*rnd()-.024*i),rise=h*(.09+i*.03);
        const leaflet=(run,w,y,tint)=>[u+length*(c*run-s*w),h+y,v+length*(s*run+c*w),tint];
        const mid=leaflet(.42,0,rise,1.2),tip=leaflet(1,0,rise-.48*h+.12*h*rnd(),.69);
        for(const side of [-1,1]){
          const l=leaflet(.37,.18*side,rise-.72,.91);
          const outer=leaflet(.76,.117*side,rise-h*.18,.82);
          const edge=leaflet(.72,0,rise-h*.093,1.16);
          for(const [b,c,d] of [[crown,l,mid],[mid,l,outer],[mid,outer,edge],[edge,outer,tip]])
            face(b,side>0?c:d,side>0?d:c,i===0?0x97804c:green);
        }
      }
    }
    function cactus(x,z,h,angle){
      const green=pick([0x727f41,0x788948,0x708448]);
      const dx=Math.cos(angle),dz=Math.sin(angle),r=h*.117;
      shaft([[x,-.41,z,r*.86,.55],[x,h-r,z,r,1.05]],green,6);
      for(const side of [-1,1]){
        const tip=h*(.63+.22*rnd()),base=h*(side===1?.23:.33);
        const reach=side*h*(.24+.066*rnd());
        const at=(t,y,radius,shade)=>[x+reach*t*dx,y,z+reach*t*dz,radius,shade];
        shaft([at(0,base,r*.7,.61),at(.94,base+.18*h,r*.76,.85),
          at(1,tip,r*.68,1.07)],green,5);
      }
    }
    // Crescent ridges have a long windward slope, a short slip face and
    // a buried edge. The horns curve downwind as the crest loses height.
    function dune(x,z,span,h,tone){
      let last;
      const phase=tau*rnd();
      for(let i=0;i<=10;i++){
        const t=i*.2-1,k=1-t*t,crest=z+span*(.52*t*t+.072*Math.sin(6*t+phase));
        const row=[],width=.32+.68*k,curve=5*t+phase,wind=1+.068*Math.cos(curve);
        const slope=h/span*(-2*t*wind-.34*k*Math.sin(curve));
        const bend=1.04*t+.432*Math.cos(6*t+phase);
        // Smooth across strips along the horns without flattening the crest.
        for(const [depth,y,shade,grade] of [[-1.61,0,.72,.22],[-.71,.56,.96,.62],[0,1,1.24,.06],
          [.46,.55,.79,-1.15],[.8,0,.64,-.63]]){
          const dz=grade*k*wind/width,dx=y*slope-(bend-1.36*t*depth*h/span)*dz;
          const up=1/Math.hypot(dx,1,dz);
          row.push([x+span*t,h*k*y*wind-.51,crest+depth*h*width,shade,-dx*up,up,-dz*up]);
        }
        if(last)for(let j=0;j<4;j++){
          face(last[j],last[j+1],row[j],tone);
          face(row[j],last[j+1],row[j+1],tone);
        }
        last=row;
      }
    }
    if(kind==='forest'||kind==='pine'||kind==='palm'){
      grove();
    }else if(kind==='cactus'){
      const angle=tau*rnd(),n=2+(rnd()>.53?1:0);
      for(let i=0;i<n;i++){
        const t=angle+(tau*i+.42*rnd())/n,r=7.1+5*rnd(),x=Math.cos(t)*r,z=Math.sin(t)*r;
        cactus(x,z,9.67-i*1.75+1.65*rnd(),t);
      }
    }else if(kind==='desert'){
      const sand=pick([0xd3b67f,0xd4ba87,0xd0b27b]);
      dune(1,-6,14+5*rnd(),6.2+1.9*rnd(),sand);
      dune(-6+9*rnd(),6,8+6*rnd(),3.6+1.6*rnd(),sand);
    }else if(kind==='timberline'){
      stand(0,0,rnd()*tau,3+(rnd()*2|0),spruce,4.2+1.2*rnd());
    }else if(kind==='brush'){
      stand(0,0,rnd()*tau,2+(rnd()*2|0),shrub,2.25+1.4*rnd());
    }else{
      for(let j=0;j<(continental?4:20);j++){
        const t=rnd()*tau,r=Math.sqrt(rnd())*15,size=.55+rnd()*1.08;
        crag(r*Math.cos(t),r*Math.sin(t),size,pick(rock));
      }
      const axis=rnd()*tau;
      for(let j=0;j<(continental?1:3);j++){
        const t=axis+j*tau/3+.6*rnd(),r=16+6*rnd(),count=4+(rnd()*3|0);
        const shape=j===0?spruce:oak,hue=pick(j===0?fir:broad);
        for(let i=0;i<count;i++){
          const angle=t+i*2.4,offset=2.44*Math.sqrt(i);
          const h=5.6-i*.39+rnd();
          tree(r*Math.cos(t)+Math.cos(angle)*offset,r*Math.sin(t)+Math.sin(angle)*offset,
            h,h*(j===0?.4:.57),hue,shape);
        }
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.userData.canopy=shading;
    group.add(new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true})));
    group.userData.rooted=true;
    return group;
  }
  return {build};
})();
