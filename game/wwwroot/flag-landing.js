'use strict';
// Local contact surface for a discarded standard. Called once per capture.
// The plot has already baked its heading and scale into its triangle soup.
window.GloryFlagLanding=function(plot,routeHeight){
  const {geometry,position:origin}=plot.mesh;
  const K=4,C=42*K,N=2*C+1;
  const roof=new Float32Array(N*N).fill(-Infinity);
  // Read only the site itself. The changing guard, flags and all animated
  // children share the plot's origin, but must never catch the falling pole.
  const v=geometry.attributes.position.array;
  for(let i=0;i<v.length;i+=9){
    const x=v[i],z=v[i+2],y=v[i+1];
    const u=v[i+3]-x,w=v[i+5]-z,r=v[i+6]-x,s=v[i+8]-z;
    const det=u*s-r*w;
    if(Math.abs(det)<1e-6)continue;
    const left=Math.max(-C,Math.ceil((x+Math.min(0,u,r))*K));
    const right=Math.min(C,Math.floor((x+Math.max(0,u,r))*K));
    if(left>right)continue;
    const top=Math.max(-C,Math.ceil((z+Math.min(0,w,s))*K));
    const bottom=Math.min(C,Math.floor((z+Math.max(0,w,s))*K));
    for(let j=top;j<=bottom;j++){
      const dz=j/K-z;
      for(let t=left;t<=right;t++){
        const dx=t/K-x,a=(s*dx-r*dz)/det,b=(u*dz-w*dx)/det;
        if(a<-.00001||b<-.00001||a+b>1.00001)continue;
        const k=(j+C)*N+t+C;
        roof[k]=Math.max(roof[k],y+(v[i+4]-y)*a+(v[i+7]-y)*b);
      }
    }
  }
  const world=(x,z)=>routeHeight(origin.x+x,origin.z+z);
  const ground=(x,z)=>world(x,z)-origin.y;
  function surface(x,z){
    const land=ground(x,z),a=Math.round(x*K),b=Math.round(z*K);
    if(Math.abs(a)>C||Math.abs(b)>C)return land;
    const k=(b+C)*N+a+C,h=roof[k];
    if(h<=land)return land;
    // Ignore isolated, sub-grid finials high above the local surface.
    const nearby=Math.max(roof[k-N]??-Infinity,roof[k+N]??-Infinity,
      a>-C?roof[k-1]:-Infinity,a<C?roof[k+1]:-Infinity);
    return h>nearby+1.5?Math.max(land,nearby):h;
  }
  surface.ground=ground;
  surface.dry=(x,z)=>{
    if(world(x,z)<2.8)return false;
    // Some capitals model their own waterways above the terrain. Leave the
    // paved crossings usable, as in WatchStreets. The stand-alone flag
    // viewer has a fixed scale, but a live capital fits its rotated plot.
    const {angle=0,scale=1.04}=plot.columnSite||{},s=Math.sin(angle),c=Math.cos(angle);
    const a=(x*c-z*s)/scale,b=(x*s+z*c)/scale;
    switch(plot.streets){
      case 'gb':return !(GloryThames.water(a,b)&&surface(x,z)<.93*scale);
      case 'common':return !(((Math.abs(b-3.61)<3.22&&Math.abs(a)<24)||
        (Math.abs(a-6.66)<3.21&&b>6&&b<24))&&surface(x,z)<scale);
      case 'ca':return !(a>12.9&&a<18.2&&Math.abs(b)<18.2);
      default:return true;
    }
  };
  return surface;
};
