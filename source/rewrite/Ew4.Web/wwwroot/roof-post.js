'use strict';
// The deck centre is specified on the building before the terrain pass bakes
// its scale and azimuth. A bearer using the hatch faces the socket along +X.
window.GloryRoofPost=(()=>{
  const pi=Math.PI;
  const decks={
    au:[14.32,-1.46,0],
    common:[-9.65,-7.48,0], ru:[-20,-.5,.719], es:[6.95,-9.51,.11],
    tk:[-21.43,-4.60,1.035], eg:[15.97,-2.62,.27],
    ca:[-8.15,-3,0]
  };
  const supports=[-2.92,-1.36,.27].flatMap(x=>[-.78,.78].map(z=>[x,z]));
  function centre(item,special,kind){
    // The forge clerestory keeps the silk clear of the stacks, even after
    // the eastern shops are built. The stud's west wing clears its clock
    // tower and keeps the archway and the centre of the yard unobstructed.
    if(kind==='industry'||kind==='factory')return [-15.1,6,0];
    if(kind==='stable')return [-8.86,-11.83,0];
    const code=typeof special==='string'&&special.match(/^capital_(\w+)\.png$/)?.[1];
    if(decks[code])return decks[code];
    const deck=window.GloryAsia?.cities[code]?.roof;
    if(deck)return deck;
    const site=item.userData.site;
    if(site?.roof)return site.roof;
    if(!site?.banner)return;
    // Use the side of the town hall, leaving the clock and finial intact.
    const [x,,z]=site.banner,{bearing:b,scale:s}=site.court;
    // On the quarter-turned halls, the platform crosses the ridge between
    // the clock tower eaves and the chimney of the upper tiers.
    if(b)return [x,z+s*(s<.88?3.96:3.89),0];
    return [x-s*5.15,z+s*2.22,0];
  }
  // Clip the roof faces to the deck. Use the highest point for the walking
  // surface and a separate vertical intersection for each foot of the frame.
  function fit(mesh,m){
    const a=mesh.geometry.attributes.position.array;
    const c=Math.cos(m.angle),s=Math.sin(m.angle);
    const feet=supports.map(()=>0);
    let top=0;
    for(let j=0;j<a.length;j+=9){
      const x0=a[j]-m.x,x1=a[j+3]-m.x,x2=a[j+6]-m.x;
      if(Math.min(x0,x1,x2)>3.36||Math.max(x0,x1,x2)<-3.36)continue;
      const z0=a[j+2]-m.z,z1=a[j+5]-m.z,z2=a[j+8]-m.z;
      if(Math.min(z0,z1,z2)>3.36||Math.max(z0,z1,z2)<-3.36)continue;
      const x=x0*c-z0*s,z=x0*s+z0*c;
      const u=x1*c-z1*s-x,v=x1*s+z1*c-z,r=x2*c-z2*s-x,t=x2*s+z2*c-z;
      if(Math.max(0,u,r)+x< -3.15||Math.min(0,u,r)+x>.48||
         Math.max(0,v,t)+z<-.95||Math.min(0,v,t)+z>.95)continue;
      const det=u*t-r*v;if(Math.abs(det)<1e-6)continue;
      const h=a[j+1],dy=a[j+4]-h,dh=a[j+7]-h;
      for(let i=0;i<supports.length;i++){
        const dx=supports[i][0]-x,dz=supports[i][1]-z;
        const l=(dx*t-dz*r)/det,k=(dz*u-dx*v)/det;
        if(l>=-1e-5&&k>=-1e-5&&l+k<=1.00001)feet[i]=Math.max(feet[i],h+l*dy+k*dh);
      }
      if(Math.max(h,h+dy,h+dh)<=top)continue;
      let p=[[x,z,h],[x+u,z+v,h+dy],[x+r,z+t,h+dh]];
      for(const [axis,edge,dir] of [[0,-3.15,1],[0,.48,-1],[1,-.95,1],[1,.95,-1]]){
        const q=[];let last=p.at(-1);
        for(const next of p){
          const b=(last[axis]-edge)*dir,d=(next[axis]-edge)*dir;
          if((b<0)!==(d<0))q.push(last.map((n,i)=>n+(next[i]-n)*b/(b-d)));
          if(d>=0)q.push(next);
          last=next;
        }
        p=q;
      }
      for(const vertex of p)top=Math.max(top,vertex[2]);
    }
    m.y=top+.18;
    m.supports=feet.map(y=>m.y-y+.08);
    return m;
  }
  // The sockets are measured from the local origins of the actual buildings.
  // Positive Z faces the street. The stone consoles project from the west
  // ends of the terraces, away from the dome and the roof access hatch.
  const terraces={
    //                             centre X, Z, yaw, local X, Z, height, wind
    'capital_fr.png':[-8.4,-10.83,-.14,-6.38,4.31,8.54,1], // Les Invalides
    'capital_pu.png':[-8.63,-14.05,0.09,-5.25,4.38,8.16,1.13], // Französischer Dom
    'capital_gb.png':[-6.23,-11.57,-0.05,-7.8,-2.41,7.79,1.14], // St Paul's
    'capital_it.png':[-8.62,-10.24,0.29,-6.32,5.67,12.38,1.1]  // St Peter's
  };
  function landmark(special,k){
    if(special==='capital_us.png'){
      // The west colonnade of the White House has a low, flat lead roof.
      return {x:-17.52*k,z:.08*k,y:4.15*k+.18,angle:pi,width:.84,breeze:pi+.32,
        supports:supports.map(()=>.26)};
    }
    const row=terraces[special];if(!row)return;
    const [ox,oz,a,u,v,h,wind]=row,c=Math.cos(a),s=Math.sin(a);
    return {x:(ox+c*u+s*v)*k,z:(oz-s*u+c*v)*k,y:h*k+.18,angle:pi+a,
      lean:-pi/4,width:.87,breeze:pi+wind};
  }
  function mast(item,special,mesh,kind){
    const socket=landmark(special,item.scale.x);
    if(socket)return socket;
    const deck=centre(item,special,kind);if(!deck)return;
    const [x,z,b]=deck,k=item.scale.x,a=item.rotation.y,c=Math.cos(a),s=Math.sin(a);
    const side=x*c+z*s,angle=a+b+(side<0?pi:0);
    return fit(mesh,{x:k*side+1.335*Math.cos(angle),
      z:k*(z*c-x*s)-1.335*Math.sin(angle),angle});
  }
  function frame(T,m){
    const xyz=[],colours=[],c=new T.Color();
    function quad(color,a,b,d,e){
      c.setHex(color);
      for(const v of [a,b,d,a,d,e]){
        xyz.push(...v);colours.push(c.r,c.g,c.b);
      }
    }
    function box(color,x,X,y,Y,z,Z){
      const a=[x,y,z],b=[X,y,z],d=[X,y,Z],e=[x,y,Z];
      const f=[x,Y,z],g=[X,Y,z],h=[X,Y,Z],i=[x,Y,Z];
      quad(color,a,b,d,e);quad(color,f,i,h,g);
      quad(color,a,f,g,b);quad(color,e,d,h,i);
      quad(color,a,e,i,f);quad(color,b,g,h,d);
    }
    const oak=0x774e34,iron=0x45403b,brass=0xc9a467;
    if(m.lean){
      // Limestone extension over the end of the wing, with two corbels.
      box(0xb5a489,-3.26,.58,-.73,-.22,-1.08,1.08);
      box(0xe0d3ba,-3.32,.63,-.24,-.08,-1.11,1.11);
      for(const z of [-.87,.87]){
        box(0xbca887,-2.88,-.25,-1.63,-.72,z-.16,z+.16);
        box(0xd0c0a2,-2.88,.16,-1.11,-.72,z-.18,z+.18);
      }
    }else{
      // A squared timber frame. Nothing crosses the hatch opening.
      supports.forEach(([x,z],i)=>{
        const h=m.supports[i];
        box(oak,x-.089,x+.089,-h,-.095,z-.089,z+.089);
        if(h>.47)box(iron,x-.108,x+.108,-h+.064,-h+.18,z-.108,z+.108);
      });
    }
    box(oak,-3.15,.48,-.205,0,-.95,-.69);
    box(oak,-3.15,.48,-.205,0,.69,.95);
    box(oak,-3.15,-3.04,-.18,0,-.69,.69);
    box(oak,-1.34,.48,-.176,-.1,-.69,.69);
    for(let i=0;i<6;i++){
      const x=-1.34+i*.303;
      box([0xa4754e,0x96613c,0x946b4a][i%3],x,x+.292,-.11,0,-.69,.69);
    }
    if(m.lean){
      // Open bronze cradle. The staff can pivot upright before extraction.
      box(iron,-.31,.34,0,.07,-.35,.35);
      for(const z of [-.235,.235]){
        box(0x594938,-.19,.22,.07,.33,z-.058,z+.058);
        box(brass,-.075,.075,.127,.264,z-.084,z+.084);
      }
    }else{
      // Hollow socket turned around Y. The dark bore accepts a .26 staff.
      const ring=[[.17,.004],[.302,.004],[.302,.072],[.22,.083],[.22,.24],
        [.258,.246],[.258,.312],[.24,.34],[.17,.34],[.17,.004]];
      const metals=[iron,iron,brass,0x554c42,iron,brass,0xa68050,iron,0x231f1c];
      const at=([r,y],i)=>[r*Math.sin(i*pi/6),y,r*Math.cos(i*pi/6)];
      for(let j=0;j<metals.length;j++)for(let i=0;i<12;i++){
        const a=ring[j],b=ring[j+1];
        quad(metals[j],at(a,i),at(a,i+1),at(b,i+1),at(b,i));
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colours,3));
    g.rotateY(m.angle);g.translate(m.x,m.y,m.z);g.computeVertexNormals();
    const result=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true}));
    result.name=m.lean?'inclined-flag-bracket':'roof-flag-platform';result.castShadow=result.receiveShadow=true;
    return result;
  }
  // The model book and garrison drill have no map owner or battle clock.
  // Use the same sockets there, with the local regimental colours at rest.
  function display(T,model,code){
    let m=landmark('capital_'+code+'.png',1);
    const roof=window.GloryAsia?.cities[code]?.roof;
    if(roof){
      const [x,z,b,y]=roof,angle=b+(x<0?pi:0);
      m={x:x+1.335*Math.cos(angle),z:z-1.335*Math.sin(angle),y:y+.18,angle,
        width:.91,breeze:angle+.36,supports:supports.map(()=>.26)};
    }
    if(!m)return;
    model.add(frame(T,m));
    const staff=new T.Group();
    staff.name='landmark-standard';
    staff.position.set(m.x,m.y,m.z);
    staff.rotation.set(0,m.angle,m.lean||0,'YXZ');
    const post=new T.Mesh(new T.CylinderGeometry(.11,.15,8.9,8),new T.MeshLambertMaterial({color:0x594128}));
    post.position.y=4.45;
    const finial=new T.Mesh(new T.SphereGeometry(.29,8,6),new T.MeshLambertMaterial({color:0xe8b754}));
    finial.position.y=9.04;
    const shape=new T.PlaneGeometry(1,1,16,8);
    const {uv,position}=shape.attributes;
    for(let i=0;i<uv.count;i++){
      const u=uv.getX(i),v=1-uv.getY(i),span=m.width*u;
      uv.setY(i,v);
      position.setXYZ(i,.095+8.4*span,8.67-4.78*v+span*(m.lean?3.03:-.42),
        span*(.85+1.28*v+Math.sin(1.5-6.95*u-.65*v)));
    }
    const map=WatchFoot.standardTexture(T,code);
    const cloth=new T.Mesh(shape,new T.MeshBasicMaterial({map,side:T.DoubleSide}));
    cloth.material.addEventListener('dispose',()=>map.dispose());
    cloth.rotation.y=m.breeze-m.angle;
    staff.add(post,finial,cloth);
    model.add(staff);
  }
  return {mast,frame,display};
})();
