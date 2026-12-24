'use strict';
// A field is part of the terrain material. The same curving coordinates locate
// the planted strips on the ground, and the 3D barn, hedgerows and hayricks.
window.GloryFields=(()=>{
  const clamp=x=>Math.min(1,Math.max(0,x));
  const fade=t=>{t=clamp(t);return t*t*(3-2*t);};
  const crops=[[134,147,70],[99,130,62],[198,171,86],[179,146,69],[144,102,62],[164,166,88]];
  function plan(seed,rnd){
    let j=0;
    const rand=()=>rnd(seed*719+(++j)*89);
    const angle=Math.PI*rand(),width=22+rand()*2,depth=18+rand()*2;
    const phase=rand()*6.28,bow=rand()*1.4+1.5;
    const a=rand()*.42-.18,b=rand()*.36-.55,c=rand()*.32+.11;
    const colors=[1,2,rand()>.45?0:5,rand()>.36?3:2,rand()>.39?4:0];
    for(let i=colors.length-1;i>0;i--){
      const k=Math.floor(rand()*(i+1));[colors[k],colors[i]]=[colors[i],colors[k]];
    }
    // A pair of reversible shears. Inverse mapping avoids seams at a bend.
    const turn=v=>bow*Math.sin(v*2.14+phase);
    const sag=x=>1.89*Math.sin(x*.145+phase)+1.14*Math.cos(x*.098-phase);
    function plot(u,v){
      const x=u*width+turn(v);
      return [x,v*depth+sag(x)];
    }
    return {angle,width,depth,phase,a,b,c,colors,turn,sag,plot};
  }
  function paint(plan,r,q,seed){
    const {angle,width,depth,phase,a,b,c,colors,turn,sag}=plan;
    const cs=Math.cos(angle),sn=Math.sin(angle),n=GloryAtlas.noise;
    const surface=document.createElement('canvas'),size=144;
    surface.width=surface.height=size;
    const hedgeTone=[72,88,43],dirtTone=[173,145,91],vergeTone=[115,124,65];
    const ctx=surface.getContext('2d'),pixels=ctx.createImageData(size,size);
    for(let j=0,k=0;j<size;j++)for(let i=0;i<size;i++,k+=4){
      const dx=(i+.5-size/2)/2,dz=(j+.5-size/2)/2;
      const x=dx*cs-dz*sn,z=dz*cs+dx*sn;
      const v=(z-sag(x))/depth,u=(x-turn(v))/width;
      if(Math.abs(u)>1.26||Math.abs(v)>1.26)continue;
      const X=q.x+dx,Z=q.y+dz;
      if(r.wet(X,Z))continue;
      const speck=n(X*1.54,Z*1.18)-.5,tuft=n(X*.36,Z*.33)-.5,variation=n(X*.081,Z*.074)-.5;
      const edge=(Math.abs(u)**3.4+Math.abs(v)**3.4)**.294;
      const irregular=.096*Math.cos(4*v+phase)+.054*Math.sin(u*7+phase)+.094*variation;
      const opacity=fade((1.164+irregular+.092*tuft+.064*speck-edge)*3.14)*fade((r.altitude(X,Z)-2.6)*.59);
      if(opacity<=0)continue;
      const strip=u<0?(v<a?0:1):(v<b?2:v<c?3:4);
      const swath=(strip+seed)%2===0?u*width:v*depth;
      const rows=Math.sin(swath*3.91+phase+tuft*.78);
      const changes=6*Math.sin(swath*1.13+strip)+rows*10.2+speck*25+tuft*25+variation*32;
      const crop=crops[colors[strip]];
      const boundary=Math.abs(u<0?v-a:Math.min(Math.abs(v-b),Math.abs(v-c)))*depth;
      const path=fade(1.45-Math.abs(u*width)+tuft*.47);
      const hedge=fade(1.36-boundary+tuft*.76)*(1-path);
      const grass=fade((edge-irregular-.76)*5+tuft*.25);
      const yard=fade(1.42-Math.hypot((u-.46)*1.84,(v+.5)*2.15)+.15*tuft);
      for(let channel=0;channel<3;channel++){
        let color=crop[channel]+changes;
        color+=(hedgeTone[channel]-color)*hedge*.83;
        color+=(dirtTone[channel]+speck*28-color)*Math.max(path*.86,yard*.75);
        color+=(vergeTone[channel]+changes-color)*grass*.54;
        pixels.data[k+channel]=color;
      }
      pixels.data[k+3]=opacity*(203+21*tuft+15*speck);
    }
    ctx.putImageData(pixels,0,0);
    return surface;
  }
  return {plan,paint};
})();
