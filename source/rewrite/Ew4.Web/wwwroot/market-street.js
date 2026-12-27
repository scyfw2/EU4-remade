'use strict';
// The two approaches slope independently into one level square. These
// surfaces are geometry, so the alleys, customs sheds and their shadows
// remain joined at oblique zooms as well as from overhead.
window.GloryMarketStreet=(k,info)=>{
  const {type,from,to,start,end,land,side,gap,eastern}=info;
  const {box,round,p,cap,quad,rect,scaled,pick,streetTree,terrace}=k;
  const port=type.includes('port'),stud=type.includes('stable');
  const stone=eastern?0xbda585:0xa89988,edge=eastern?0xebd3a2:0xd6cbb3;
  const dark=port?0x655c50:0x807669,iron=0x353c3c;
  const flags=eastern?[0xd3be9a,0xb8a07b,0xd5c09d]:[0xa79783,0xb2a390,0xb9ac98,0xb5a691];
  const available=Math.max(1,Math.min(-from.z,to.z));
  const tight=gap<4.85||available<2.6;
  const scale=tight?.56:Math.min(1,(gap-.16)/6.5,available/3.9);
  const depth=Math.max(6.5,Math.min(11,(gap-.3)/scale,(available*2-.8)/scale));
  const half=tight?Math.min(1.9,available):depth*scale/2,spread=tight?4.3:11.2*scale;
  const wet=land(0,0)<-3&&land(-5,0)<-3&&land(5,0)<-3;
  const lane=stud?2.3:2.14;
  const paving=port?0xafa294:stud?0xb7a183:0xb8aa96;
  function lamp(x,z){
    round(dark,x,0,z,.36,.42,.3,6);
    round(iron,x,.39,z,.18,2.78,.1,6);
    round(iron,x,3.12,z,.12,.21,.38,4);
    round(0xf6d795,x,3.33,z,.33,.58,.4,4);
    round(iron,x,3.91,z,.5,.36,.06,4);
  }
  // A graded roadbed, never a decal drawn across the river. The underside
  // is left open above water and carried on stone piers.
  function run(a,b,wa,wb){
    const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);
    if(l<.05)return;
    const at=(t,w,h=0)=>p(a.x+t*dx+dz*w/l,a.y+t*(b.y-a.y)+h,a.z+t*dz-dx*w/l);
    const strip=(col,t,u,x1,x2,x3,x4,y=0)=>{
      quad(col,at(t,x1,y),at(u,x2,y),at(u,x3,y),at(t,x4,y));
    };
    const n=Math.ceil(l/1.52);
    for(let j=0;j<n;j++){
      const t=j/n,u=(j+1)/n,v=(u+t)/2;
      const w=wa+(wb-wa)*t,r=wa+(wb-wa)*u;
      const [x,y,z]=at(v,0),span=y-land(x,z)>2.7;
      strip(pick(flags),t,u,-w,-r,r,w);
      strip(paving,t,u,-lane,-lane,lane,lane,.042);
      for(const s of [-1,1]){
        strip(dark,t,u,s*(lane-.11),s*(lane-.11),s*lane,s*lane,.057);
        strip(edge,t,u,s*(w-.31),s*(r-.31),s*r,s*w,.088);
        strip(j%3?stone:dark,t+.03/n,u-.03/n,s*1.12,s*1.12,s*1.25,s*1.25,.053);
        const depth=span?.62:1.4;
        quad(dark,at(t,s*w,.07),at(u,s*r,.07),at(u,s*r,-depth),at(t,s*w,-depth));
        if(span){
          const [px,py,pz]=at(v,s*((w+r)/2-.29));
          box(iron,px,py,pz,.17,1.05,.17);
          if(!(j%4))round(dark,px,-7,pz,.68,7+py,.49,6);
          const i=s*(w-.29),q=s*(r-.29);
          quad(iron,at(t,i,.84),at(u,q,.84),at(u,q,1),at(t,i,1));
        }
      }
    }
  }
  function approach(origin,bend,s){
    const d=Math.abs(origin.z),w=Math.min(4.55,spread);
    const near={x:0,z:s*Math.min(half,d),y:0};
    run(near,origin,w,2.51);
    if(bend)run(origin,bend,2.59,2.52);
    const left=(s<0?info.left:info.right)-half;
    if(left<4.6)return;
    // Shops face the loading court on long frontages. Keep shorter
    // approaches planted so the gateposts of the original lots stay clear.
    for(const sign of [-1,1]){
      const z=s*(half+2.8);
      if(land(sign*6,z)<-2)continue;
      if(left>8.6&&sign===side&&!eastern){
        const reach=Math.min(16,left-1);
        box(stone,sign*6.87,-1.35,s*(half+reach/2),6,1.34,reach+.5);
        terrace(sign*6.9,s*(half+.1),sign*6.9,s*(half+reach),4.48,Math.max(1,Math.round(reach/4.4)),2);
      }else{
        box(dark,sign*5.64,-1.21,z,2.48,1.39,2.49);
        box(0x787843,sign*5.64,.18,z,2.15,.13,2.16);
        streetTree(sign*5.64,z,4.9);
      }
    }
  }
  // Cut-stone coping and running bond distinguish the shared exchange
  // from both the town's paving and the rutted stable approach.
  box(dark,0,wet?-.74:-1.98,0,spread*2,wet?.69:1.93,half*2+.5);
  const rows=Math.ceil(half*1.76);
  for(let i=0;i<rows;i++){
    const z=half*((2*i+1)/rows-1);
    let x=-spread;
    while(x<spread-.02){
      const next=Math.min(spread,x+(i%2&&x===-spread?.99:2.12));
      cap(pick(flags),rect((x+next)/2,-.016,z,next-x-.022,2*half/rows-.028));
      x=next;
    }
  }
  for(const s of [-1,1]){
    box(edge,s*(spread-.15),-.12,0,.38,.27,half*2+.56);
    box(stone,s*(lane+.29),-.055,0,.39,.103,half*2+.31);
    if(scale>.87)lamp(s*(lane+.59),s*(half-.6));
    if(wet)for(const j of [-1,0,1])round(dark,s*(spread-.7),-7,j*half*.77,.87,6.5,.7);
  }
  run({x:0,z:-half,y:0},{x:0,z:half,y:0},lane+.19,lane+.19);
  approach(from,start,-1);approach(to,end,1);
  if(!tight)scaled(scale,()=>GloryExchangeYard(k,{type,depth,side,eastern}));
  else for(const s of [-1,1]){
    // Narrow alleys already have continuous street walls. Set the two
    // facing kerbs in stone, with iron gateposts instead of a second roof.
    box(stone,s*3.34,-.15,0,1.52,.83,2*half);
    box(edge,s*3.34,.68,0,1.64,.17,2*half+.09);
    if(gap>1.6){
      round(dark,s*3.34,.85,0,.48,.67,.45,8);
      round(iron,s*3.34,1.52,0,.33,1.55,.22,8);
      round(edge,s*3.34,3.07,0,.42,.43,.13,6);
    }
  }
};
