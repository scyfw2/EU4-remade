'use strict';
// Skeleton of mountain ranges on the map. Connect adjacent mountains
// by a broken skyline. A saddle connects peaks, subsidiary spurs divide valleys.
window.GloryHighlands=(()=>{
  function build(w,h,left,top,cells,features,rand,noise,sample=1){
    const field=new Float32Array(w*h);
    const nodes=cells.filter(c=>features.get(c.i)==='mountain').map(({i,p})=>({
      x:p.x-left+16*rand(i*13)-8,z:p.y-top+16*rand(i*71)-8,
      y:26+rand(i*31)*17+(w<2000&&p.x>1670?5:0),i,links:0
    }));
    let seed=4833;
    const roll=()=>rand(++seed*487);
    function line(a,b,width,depth){
      const u=b.x-a.x,v=b.z-a.z,len2=u*u+v*v;
      if(depth){
        const shift=(roll()-.5)*.42;
        const m={x:(a.x+b.x)*.5-shift*v,z:(a.z+b.z)*.5+shift*u,
          y:(a.y+b.y)*.5+Math.sqrt(len2)*(.18*roll()-.145)};
        line(a,m,width,depth-1);line(m,b,width,depth-1);return;
      }
      const radius=Math.max(a.y,b.y)*width+2;
      const minX=Math.max(0,Math.floor((Math.min(a.x,b.x)-radius)/sample)),maxX=Math.min(w-1,Math.ceil((Math.max(a.x,b.x)+radius)/sample));
      const minZ=Math.max(0,Math.floor((Math.min(a.z,b.z)-radius)/sample)),maxZ=Math.min(h-1,Math.ceil((Math.max(a.z,b.z)+radius)/sample));
      for(let z=minZ;z<=maxZ;z++)for(let x=minX;x<=maxX;x++){
        const dx=x*sample-a.x,dz=z*sample-a.z;
        const t=Math.max(0,Math.min(1,(dx*u+dz*v)/len2));
        const height=a.y+(b.y-a.y)*t;
        const dist=Math.sqrt((dx-t*u)**2+(dz-t*v)**2);
        const falloff=Math.max(0,1-dist/(height*width+2));
        const k=z*w+x;
        field[k]=Math.max(field[k],height*falloff*(.72+.28*falloff));
      }
    }
    for(const a of nodes){
      for(const b of nodes){
        if(b.i>=a.i||Math.hypot(b.x-a.x,b.z-a.z)>84)continue;
        a.links++;b.links++;
        const shift=(roll()-.5)*.34;
        const pass={x:(a.x+b.x)*.5+(b.z-a.z)*shift,z:(a.z+b.z)*.5-(b.x-a.x)*shift,
                    y:Math.min(a.y,b.y)*(.43+roll()*.32)};
        line(a,pass,.76,3);line(pass,b,.76,3);
      }
      const phase=roll()*6.28,count=a.links?5:6;
      for(let i=0;i<count;i++){
        const t=phase+6.28*i/count+(roll()-.5)*.5,d=21+roll()*21;
        const shoulder={x:a.x+d*Math.cos(t),z:a.z+d*Math.sin(t),y:(.16+.42*roll())*a.y};
        line(a,shoulder,.56,3);
        line(shoulder,{x:shoulder.x+Math.cos(t+.73)*16,z:shoulder.z+Math.sin(t+.73)*16,y:1},.76,2);
      }
    }
    const ridge=new Float32Array(w*h);
    for(let z=0;z<h;z++)for(let x=0;x<w;x++){
      const i=z*w+x;
      if(field[i]<.01)continue;
      const dx=(noise(z*.087,x*.064)-.5)*4+(noise(x*.22,z*.18)-.5)*1.52;
      const dz=(noise(x*.081,z*.072)-.5)*4+(noise(z*.19,x*.24)-.5)*1.52;
      const k=Math.max(0,Math.min(w-1,Math.round(x+dx)))+w*Math.max(0,Math.min(h-1,Math.round(z+dz)));
      const split=Math.abs(noise(.103*x+.064*z,.145*z)-.52);
      const h0=field[i]*.35+field[k]*.65;
      const fluting=Math.abs(noise(.048*x-.075*z,.058*z+.063*x)-.48);
      const gully=Math.max(0,.45-Math.abs(.5-noise(.14*x,.105*z)))*fluting;
      ridge[i]=Math.max(0,h0*(1.07-.33*split-.63*gully)+1.45*(noise(x*.31,z*.31)-.5));
    }
    return ridge;
  }
  // Cut a shelf into the existing mountain triangles. Keep their natural
  // heights and normals for demolition, undo and the editor. Sample the
  // resulting triangles for stairs, workers and firing positions too.
  function terraces(T,r,surface){
    const {ground,offsets,bands,strip,rows,step,cx,cz,left,top}=surface;
    const {position,normal}=ground.attributes,ix=ground.index.array;
    const natural=r.altitude,original=new Map(),normals=new Map(),tiles=new Map();
    const cols=Math.round(2*(cx-left)/step);
    const tile=(x,z)=>Math.floor((z-top)/step)*cols+Math.floor((x-left)/step);
    const X=i=>position.getX(i)+cx,Z=i=>position.getZ(i)+cz;
    r.altitude=(x,z)=>{
      const list=tiles.size&&tiles.get(tile(x,z));
      if(list)for(const j of list){
        const i=ix[j],a=ix[j+1],b=ix[j+2];
        const u=x-X(i),v=z-Z(i),ax=X(a)-X(i),az=Z(a)-Z(i),bx=X(b)-X(i),bz=Z(b)-Z(i);
        const d=ax*bz-az*bx,s=(u*bz-v*bx)/d,t=(v*ax-u*az)/d;
        if(s>=-1e-6&&t>=-1e-6&&s+t<=1.000001)
          return Math.max(0,position.getY(i)*(1-s-t)+position.getY(a)*s+position.getY(b)*t);
      }
      return natural(x,z);
    };

    // Work only on the indexed strips surrounding a fort. A second rim of
    // triangles contributes normals at the seam with the untouched slope.
    function survey(site,faces){
      const {x,y:z,fit=1}=site;
      let level=site.level;
      const inner=site.radius*fit,outer=inner+Math.max(11*fit,step),margin=outer+3*step;
      const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
      const north=Math.max(0,Math.floor((z-top-margin)/step)),south=Math.min(rows,Math.ceil((z-top+margin)/step));
      const west=Math.max(0,Math.floor((x-left-margin)/strip)),east=Math.min(bands,Math.ceil((x-left+margin)/strip));
      const vertices=new Set();
      for(let band=west;band<east;band++){
        for(let j=offsets[band*rows+north];j<offsets[band*rows+south];j+=3){
          if(Math.abs(X(ix[j])-x)>margin)continue;
          faces.add(j);
          for(let k=j;k<j+3;k++)vertices.add(ix[k]);
        }
      }
      // Low hills retain the shallower relief of the existing terraces.
      if(level==null){
        let peak=natural(x,z);
        for(const i of vertices)if((X(i)-x)**2+(Z(i)-z)**2<=(15*fit)**2)
          peak=Math.max(peak,original.get(i)??position.getY(i));
        level=5+Math.max(0,peak-5)*.25;
      }
      for(const i of vertices){
        const h=original.get(i)??position.getY(i);
        if(h<=5)continue;
        const distance=Math.hypot(X(i)-x,Z(i)-z);
        if(distance>=outer)continue;
        // Slope down under the outer curtain. A flat disc extending to the
        // toe would bury the stairs and leave the buttresses poking out.
        const shoulder=smooth((distance/fit-13)/(site.radius-13));
        const cap=level-(level-5)*.56*shoulder;
        if(h<=cap)continue;
        const y=cap+(h-cap)*smooth((distance-inner)/(outer-inner));
        if(y>=position.getY(i))continue;
        original.set(i,h);position.setY(i,y);
      }
    }
    function restore(){
      for(const [i,y] of original)position.setY(i,y);
      for(const [i,n] of normals)normal.setXYZ(i,n.x,n.y,n.z);
      original.clear();normals.clear();tiles.clear();
    }
    function grade(sites){
      const faces=new Set();
      for(const site of sites)if(site.fit!==0)survey(site,faces);
      for(const j of faces){
        const a=ix[j],b=ix[j+1],c=ix[j+2];
        if(!original.has(a)&&!original.has(b)&&!original.has(c))continue;
        const key=tile((X(a)+X(b)+X(c))/3,(Z(a)+Z(b)+Z(c))/3);
        if(!tiles.has(key))tiles.set(key,[]);
        for(let q=j;q<j+3;q++){
          const i=ix[q];
          if(normals.has(i))continue;
          normals.set(i,new T.Vector3().fromBufferAttribute(normal,i));
          normal.setXYZ(i,0,0,0);
        }
      }
      const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
      for(const j of faces){
        const i=ix[j],u=ix[j+1],v=ix[j+2];
        if(!normals.has(i)&&!normals.has(u)&&!normals.has(v))continue;
        tiles.get(tile((X(i)+X(u)+X(v))/3,(Z(i)+Z(u)+Z(v))/3))?.push(j);
        a.fromBufferAttribute(position,i);b.fromBufferAttribute(position,u);c.fromBufferAttribute(position,v);
        b.sub(a).cross(c.sub(a));
        for(let q=j;q<j+3;q++){
          const k=ix[q];
          if(normals.has(k))normal.setXYZ(k,normal.getX(k)+b.x,normal.getY(k)+b.y,normal.getZ(k)+b.z);
        }
      }
      for(const i of normals.keys()){
        a.fromBufferAttribute(normal,i).normalize();normal.setXYZ(i,a.x,a.y,a.z);
      }
      position.needsUpdate=normal.needsUpdate=true;
    }
    return {restore,grade};
  }
  return {build,terraces};
})();
