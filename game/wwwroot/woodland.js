'use strict';
// Rooted stands share one draw call per terrain chunk. The clearing stays in
// the same place when a unit occupies it, even as the camera turns.
window.GloryWoodland=(()=>{
  const valid=kind=>kind==='forest'||kind==='pine'||kind==='palm';
  const sat=x=>Math.min(1,Math.max(0,x));
  function ease(x){x=sat(x);return x*x*(3-2*x);}
  // Pitch a canvas wedge on the driest shoulder of the clearing, facing
  // in. Use the terrain heights at the pegs instead of a flat plinth.
  function tent(T,grove,height){
    const {p,stems}=grove;
    let best=-Infinity,place;
    for(let i=0;i<24;i++){
      const a=(i+.34)*Math.PI/12,c=Math.cos(a),s=Math.sin(a);
      const x=p.x-c*22.5,z=p.y+s*22.5;
      const gap=Math.min(16,...stems.map(t=>Math.hypot(t.x-x,t.z-z)-.52*t.r));
      const h=height(x,z);
      let cost=0;
      for(const u of [-5,5])for(const v of [-4.5,4.5]){
        const y=height(x+c*u+s*v,z-s*u+c*v);
        cost+=Math.abs(h-y)+(y<2.4?40:0);
      }
      // Favour a side aisle rather than hiding the tent directly behind
      // the rear rank, especially when the whole mounted file is present.
      const score=gap-cost-2*s+2*c-19*Math.max(0,.94-Math.abs(c));
      if(score>best){best=score;place={x,z,a,c,s,h};}
    }
    if(best< -24)return null;
    const {x,z,a,c,s,h}=place;
    const floor=(u,v)=>height(x+c*u+s*v,z-s*u+c*v)-h;
    const canvas=[],colors=[],pigment=new T.Color();
    function panel(color,b,d,e,f){
      pigment.setHex(color);
      for(const q of f?[b,d,e,b,e,f]:[b,d,e]){
        canvas.push(...q);colors.push(pigment.r,pigment.g,pigment.b);
      }
    }
    const point=(x,z,lift=0)=>[x,floor(x,z)+lift,z];
    function timber(a,b,w,color){
      const A=new T.Vector3(...a),B=new T.Vector3(...b),axis=B.clone().sub(A).normalize();
      const v=new T.Vector3(0,1,0);
      if(Math.abs(axis.y)>.94)v.set(1,0,0);
      v.cross(axis).setLength(w);
      const u=axis.clone().cross(v);
      const rim=p=>[v,u,v.clone().negate(),u.clone().negate()].map(r=>r.clone().add(p).toArray());
      const l=rim(A),r=rim(B);
      for(let k=0;k<4;k++)panel(color,l[k],l[(k+1)%4],r[(k+1)%4],r[k]);
      panel(0xb28c5c,...r);
    }
    const peak=7.65,roof=u=>[u,peak-.44*(1-(u/4.9)**2),0];
    for(const side of [-1,1]){
      const edge=u=>point(u,side*4.25,-.19);
      for(let j=0;j<4;j++){
        const u=(j-2)*2.45,v=u+2.45;
        panel(j%2?0xd6c29d:0xe0d0b2,edge(u),edge(v),roof(v),roof(u));
        timber(edge(u),roof(u),.059,0xa68e6e);
        timber(point(u,side*4.15,.2),point(u,side*5.16),.055,0x655135);
      }
      const flap=point(4.96,side*2.1,.05);
      panel(0xc3ad87,roof(4.9),edge(4.9),flap);
      timber(point(4.95,side*4.32),roof(4.95),.074,0x826849);
      timber(roof(4.95),point(6.73,side*2.4),.046,0x887454);
    }
    panel(0x443626,point(4.82,4.25),point(4.82,-4.25),roof(4.82));
    panel(0xb09b7d,point(-4.9,4.25),point(-4.9,-4.25),roof(-4.9));
    timber(point(5,0),[5,8.17,0],.146,0x66462d);
    timber(point(-5,0),[-5,8.17,0],.146,0x66462d);
    for(let i=0;i<4;i++){
      const v=5.75+i*.63;
      timber(point(-2,v,.32),point(2+i%2,v+.09,.37),.39,0x635039);
    }
    // A packing chest and a pair of iron hoops beside the entrance.
    const corner=(x,z)=>[x,floor(3.1,-5.3)+2.18,z];
    const a1=corner(1.5,-4.26),a2=corner(1.5,-6.4),a3=corner(4.7,-6.4),a4=corner(4.7,-4.26);
    panel(0xad8051,a1,a2,a3,a4);
    for(const [a,b] of [[a1,a2],[a2,a3],[a3,a4],[a4,a1]])
      panel(0x865c35,a,b,point(b[0],b[2],-.12),point(a[0],a[2],-.12));
    for(const k of [2,4.2]){
      const l=corner(k,-4.24),r=corner(k,-6.42);
      timber(l,r,.125,0x463e34);
      for(const v of [l,r])timber(point(k,v[2]),v,.12,0x463e34);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(canvas,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.computeVertexNormals();
    const mesh=new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    mesh.name='bivouac';mesh.position.set(x,h,z);mesh.rotation.y=a;
    mesh.castShadow=mesh.receiveShadow=true;
    return mesh;
  }

  function create(T,scene,terrain,combine,settle,discard,rand){
    const cells=new Map(),occupied=new Set(),wind={value:0};
    const camps=new T.Group();camps.name='forest-camps';scene.add(camps);
    let time=0,selected,moving=false;
    function remove(i){
      const grove=cells.get(i);
      if(grove?.camp)discard(grove.camp);
      cells.delete(i);occupied.delete(i);
    }
    function grow(i,p,kind,parts){
      const a=rand(i)*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
      const ground=(u,v)=>[p.x+c*u+s*v,p.y-s*u+c*v];
      const group=GloryNature.build(T,kind,i,(u,v)=>{
        const [x,z]=ground(u,v);
        return !terrain.wet(x,z)&&terrain.altitude(x,z)>2.55;
      },terrain.continental);
      const stems=group.userData.stems;
      if(!stems.length)return;
      for(const stem of stems)[stem.x,stem.z]=ground(stem.x,stem.z);
      group.position.set(p.x,terrain.altitude(p.x,p.y)-.12,p.y);
      group.rotation.y=a;settle(group);
      cells.set(i,{p,stems,focus:0,amount:0});
      parts.push({i,group});
    }
    function batch(parts){
      const mesh=combine(parts.map(p=>p.group),'leaf');
      const pos=mesh.geometry.attributes.position;
      const foliage=new T.BufferAttribute(new Float32Array(pos.count*4),4);
      mesh.geometry.setAttribute('grove',foliage);
      mesh.name='woodland';
      let offset=0;
      for(const {i,group} of parts){
        const g=cells.get(i);
        g.attribute=foliage;g.start=offset;
        for(const t of g.stems){
          const h=terrain.altitude(t.x,t.z);
          for(let j=t.start;j<t.end;j++){
            const k=offset+j;
            foliage.setXYZW(k,t.x-g.p.x,t.z-g.p.y,sat((pos.getY(k)-h)/t.h),0);
          }
        }
        offset+=group.children[0].geometry.attributes.position.count;
        g.end=offset;
      }
      const mat=mesh.material,finish=mat.onBeforeCompile;
      mat.customProgramCacheKey=()=>'glory.woodland';
      mat.onBeforeCompile=shader=>{
        finish(shader);
        shader.uniforms.wind=wind;
        // Thin only the crowns that project over the occupied clearing.
        // The trunks, world-space grain and shadows stay anchored.
        shader.vertexShader='attribute vec4 grove;uniform float wind;varying float thin;\n'+
          shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
          vec2 face=vec2(viewMatrix[0][2],viewMatrix[2][2]);
          float front=dot(grove.xy,face);
          float side=abs(dot(grove.xy,vec2(face.y,-face.x)));
          float bend=grove.z*grove.z;
          float depth=length(face);
          float clear=front*viewMatrix[1][2]/max(.01,depth)-grove.z*20.*depth;
          thin=grove.w*smoothstep(10.,19.,front)*(1.-smoothstep(6.,16.,side))*
            smoothstep(.2,.78,grove.z)*(1.-smoothstep(2.,12.,clear));
          transformed.xz+=bend*vec2(.34,.15)*sin(wind+position.x*.066+position.z*.091);
          `);
        shader.fragmentShader='varying float thin;\n'+shader.fragmentShader.replace(
          'if(g.r+.55*g.g<.36)discard;', 'if(g.r+.55*g.g<.36+.63*thin)discard;');
      };
      return mesh;
    }
    function paint(tex,i,cover=1){
      const grove=cells.get(i);
      if(!grove)return false;
      // Overlapping washes of leaf litter and moss connect neighbouring
      // stands. Keep the existing country tint legible in the clearing.
      const {p}=grove;
      function moss(x,y,r,a,b){
        const wash=tex.createRadialGradient(x,y,0,x,y,r);
        wash.addColorStop(0,a);wash.addColorStop(.57,b);wash.addColorStop(1,'#63703a00');
        // Let the territorial tint show through the forest floor.
        tex.globalAlpha=cover;
        tex.fillStyle=wash;tex.fillRect(x-r,y-r,2*r,2*r);
        tex.globalAlpha=1;
      }
      moss(p.x,p.y,37,'#89925557','#69753a77');
      let seed=i*53+187;
      for(const {x,z,r} of grove.stems){
        moss(x,z,13+r,'#55653291','#66713967');
        for(let j=0;j<3;j++){
          const a=rand(seed++)*6.283,d=4+rand(seed++)*7;
          const u=x+d*Math.cos(a),v=z+d*Math.sin(a);
          moss(u,v,5+rand(seed++)*6,'#9999446e','#84944729');
          for(let k=0;k<7;k++){
            tex.fillStyle=['#c79e5c80','#d7c17b77','#393e246e'][k%3];
            tex.fillRect(u+rand(seed++)*7-3.5,v+rand(seed++)*7-3.5,1+rand(seed++),.83);
          }
        }
        const rad=r*1.61+3;
        const shade=tex.createRadialGradient(x+1,z+1,0,x+1,z+1,rad);
        shade.addColorStop(0,'#1d2912a6');shade.addColorStop(.49,'#36422054');shade.addColorStop(1,'#42572b00');
        tex.fillStyle=shade;tex.fillRect(x-rad,z-rad,2*rad+2,2*rad+2);
      }
      return true;
    }
    function begin(now,id){time=now;selected=id;moving=false;}
    // Farms and woodland share field scale, but only woodland sets up camp.
    function scaleUnit(g,weight,pose,branch,u){
      const target=u.id===selected?1:0;
      if(g.id!==u.id){g.focus=target;g.id=u.id;g.target=null;}
      if(target!==g.target){g.from=g.focus;g.target=target;g.changed=time;}
      const k=ease((time-g.changed)/320);
      g.focus=g.from+(g.target-g.from)*k;
      if(g.focus!==g.target&&k<1)moving=true;
      const size=(branch==='foot'?.61:.56)+g.focus*.13;
      pose.scale*=1-weight*(1-size);
    }
    function berth(cell,weight,slots,pose,branch,u){
      const g=cells.get(cell);
      if(!g)return;
      scaleUnit(g,weight,pose,branch,u);
      slots.set(cell,weight);occupied.add(cell);
    }
    function sync(slots){
      let dirty=false;
      for(const i of occupied){
        const g=cells.get(i),w=slots.get(i)||0;
        if(g.amount===w)continue;
        const attr=g.attribute;
        for(let j=g.start;j<g.end;j++)attr.setW(j,w);
        attr.needsUpdate=true;g.amount=w;
        if(w>0){
          if(g.camp===undefined){
            g.camp=tent(T,g,terrain.altitude);
            if(g.camp)camps.add(g.camp);
          }
          if(g.camp){g.camp.visible=w>.1;g.camp.scale.y=ease(w);}
        }else{
          if(g.camp)discard(g.camp);
          g.camp=undefined;g.id=null;occupied.delete(i);
        }
        dirty=true;
      }
      return dirty;
    }
    function animate(rect,time,enabled){
      if(!enabled)return false;
      for(const {p} of cells.values()){
        if(p.x<rect.left-36||p.y<rect.top-36||p.x>rect.left+rect.width+36||p.y>rect.top+rect.height+36)continue;
        wind.value=time*.00165;return true;
      }
      return false;
    }
    return {grow,remove,batch,paint,has:i=>cells.has(i),begin,scaleUnit,berth,sync,animate,camps,get moving(){return moving;}};
  }
  return {valid,create};
})();
