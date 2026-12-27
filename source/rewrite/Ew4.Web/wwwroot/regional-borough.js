'use strict';
// The square uses the same public streets and muster points as GloryBorough.
// Side lanes grow into a caravanserai, a domed hall and enclosed markets.
// Each construction band has a corresponding scaffold on its street side.
window.GloryRegionalBorough=function(k){
  const {tier,region,seeded,random,pick,p,at,scaled,tri,quad,rect,cap,box,round,
    panel,gable,avenue,paving,course,mark}=k;
  const pi=Math.PI,q=pi/2,sides=[0,q,pi,-q],west=region==='maghreb';
  const scale=.84+(tier-1)*.026;
  const lanes=GloryBoroughLanes(k);
  const plaster=west?0xe1b47a:0xe2c69c,ivory=0xfff1d4,sand=0xc8a075,
    marble=0xf4e5c8,ash=0x9b8166,shadow=0x493b33,windowPane=0x303d42,wood=0x7c4b2d,
    scarlet=west?0xb34627:0xa3362f,tile=west?0x266e69:0x3c697f,gold=0xedb946;
  const posts=[],fronts=[],awnings=[];
  let banner,fountain;

  function build(level,x,z,w,h,angle,draw,base=0){
    const stages=Array.isArray(level)?level:[level];
    if(tier<stages[0])return;
    if(stages.includes(tier))
      fronts.push({x:x*scale,z:z*scale,width:w*scale,height:h*scale,yaw:angle,y:0});
    course(base,h,draw,stages);
  }
  // Real reveals with recessed, pointed arch heads. A deep inner shade,
  // alternately dressed voussoirs and a light sill carry at map scale.
  function opening(x,y,z,w,h,color,frame,striped=false){
    const r=w/2,neck=y+h-r*1.14;
    panel(color,x,y,z,w,neck-y);
    for(const sign of [-1,1]){
      panel(frame,x+sign*r*1.1,y,z+.018,r*.21,neck-y);
      let last=p(x+sign*r,neck,z),edge=p(x+sign*r*1.207,neck,z+.018);
      for(let i=1;i<=4;i++){
        const a=i*pi/8,u=Math.cos(a),v=Math.sin(a)*(.79+.35*(1-u));
        const next=p(x+sign*r*u,neck+r*v,z),outer=p(x+sign*r*u*1.207,neck+r*v*1.18,z+.018);
        const cut=striped&&i%2?sand:frame;
        if(sign>0){
          tri(color,p(x,neck,z),last,next);
          quad(cut,last,edge,outer,next);
        }else{
          tri(color,p(x,neck,z),next,last);
          quad(cut,next,outer,edge,last);
        }
        last=next;edge=outer;
      }
    }
  }
  function cupola(x,y,z,r,color,full){
    const n=full?16:8,height=r*(west?.84:.97);
    round(ash,x,y,z,r*1.07,.16,r*1.07,n);
    round(marble,x,y+.16,z,r*1.05,.23,r,n);
    let a=0;
    const courses=full?5:3;
    for(let i=1;i<=courses;i++){
      const b=q*i/courses;
      round(color,x,y+.39+height*Math.sin(a),z,r*Math.cos(a),
        height*(Math.sin(b)-Math.sin(a)),i===courses?0:r*Math.cos(b),n);
      a=b;
    }
    const crown=y+.39+height;
    round(gold,x,crown-.11,z,r*.086,r*.3,.048,6);
    if(full){
      round(gold,x,crown+.5,z,.31,.37,.21,8);
      round(gold,x,crown+.87,z,.21,.66,.025,8);
    }
  }
  function tower(x,z,top,square){
    const base=top-(square?4.42:5.8);
    at(x,z,0,()=>{
      if(square){
        box(plaster,0,-.12,0,3.15,base+.12,3.15);
        box(ivory,0,base-3.74,0,3.38,.35,3.38);
        for(const a of sides)at(0,0,a,()=>{
          panel(tile,0,base-.91,1.59,3.16,.58);
          opening(0,base-3.28,1.6,1.14,1.93,shadow,ivory);
          for(const j of [-1,1]){
            panel(ash,j*.54,base-7.84,1.6,.49,2.49);
            panel(ivory,j*1.38,1.14,1.6,.22,base-2.08);
            box(marble,j*.79,base+.3,1.48,.46,.57,.46);
          }
        });
        box(marble,0,base,0,3.65,.36,3.65);
        box(ivory,0,base+.36,0,1.81,1.95,1.81);
        for(const a of sides)at(0,0,a,()=>panel(shadow,0,base+.8,.93,.54,1.18));
        round(tile,0,base+2.31,0,1.67,1.49,.14,4);
      }else{
        box(plaster,0,-.09,0,2.45,4.25,2.45);
        round(marble,0,3.98,0,1.84,1.23,1.04);
        round(ivory,0,5.21,0,1.04,base-6.23,.78,10);
        round(ash,0,base-1.02,0,.78,.48,1.26,10);
        round(marble,0,base-.54,0,1.24,.54,1.55,10);
        round(tile,0,base,0,1.54,.69,1.54,10);
        round(marble,0,base+.69,0,1.61,.19,1.61,10);
        round(ivory,0,base+.87,0,.76,2.05,.67);
        for(const a of sides)at(0,0,a,()=>panel(shadow,0,base+1.07,.72,.4,1.36));
        round(west?tile:0x596577,0,base+2.92,0,.99,2.27,.1);
      }
      round(gold,0,top-.64,0,.2,.74,.04,6);
    });
  }
  function hall(){
    // The dome first rises through the flat roof at level IV. The wing
    // on the left remains clear for the roof guard and his flag platform.
    const rich=tier>=5,base=rich?10.46:7.42;
    const stone=rich?ivory:plaster;
    box(ash,0,-.16,0,14.99,.94,8.64);
    box(stone,0,.78,-.56,14.44,base-.78,7.32);
    for(const a of [0,pi])at(0,0,a,()=>{
      const face=a?4.26:3.14;
      for(let i=-2;i<=2;i++){
        const x=i*2.77;
        opening(x,.78,face,1.99,3.08,i?windowPane:wood,marble,true);
        if(!a){
          box(sand,x-1.39,.78,3.42,.57,3.14,1.42);
          box(marble,x-1.39,3.87,3.42,.79,.44,1.57);
        }
        for(let j=0;j<(rich?2:1);j++)for(const d of [-.5,.5])
          opening(x+d,5+j*2.56,face,.58,1.37,windowPane,marble);
      }
    });
    box(sand,6.94,.78,3.42,.57,3.14,1.42);
    box(marble,6.94,3.87,3.42,.79,.44,1.57);
    box(tile,0,4.22,3.55,14.66,.29,1.54);
    box(marble,0,4.51,3.55,14.83,.22,1.67);
    for(const sign of [-1,1])at(0,0,q*sign,()=>{
      for(const x of [-2.51,-.51,1.49])opening(x,1.63,7.26,.88,2.03,windowPane,marble);
      panel(tile,0,base-1.59,7.26,6.17,.56);
    });
    box(ash,0,base-.12,0,14.53,.24,8.64);
    box(stone,0,base+.12,0,14.95,.31,8.89);
    for(const side of [-1,1])box(marble,0,base+.43,4.22*side,14.91,.45,.29);
    banner=p(-5.15,base+.43,.82);
    if(tier<4){
      box(sand,.99,base+.43,-.71,5.73,1.64,3.16);
      box(marble,.99,base+2.07,-.71,6,.33,3.39);
      for(let j=-1;j<=1;j++)panel(windowPane,.99+j*1.44,base+.82,.91,.61,.94);
    }else{
      const drum=rich?2.84:1.35,r=rich?4.31:3.54,x=1.38,z=-.18;
      round(sand,x,base+.43,z,r+.12,drum,r,12);
      if(rich)at(x,z,0,()=>{for(let j=0;j<12;j++)at(0,0,j*pi/6,()=>{
        opening(0,base+.86,4.29,.83,1.68,windowPane,ivory);
      });});
      cupola(x,base+.43+drum,z,r,tier===6?gold:rich?0xcdc8bb:0xdab273,true);
    }
  }

  function residence(w,d,stories,rich,crowned){
    const clay=pick(west?[0xd9985d,0xefcd93,0xe6ad73,0xc98c59]:
      [0xc6aa86,0xffdca4,0xe4c590,0xd5ae84]);
    const wall=rich?pick([ivory,marble,0xe5d4c0]):clay;
    const door=west?pick([tile,wood,0x346680]):wood,h=stories*2.69+.43;
    box(ash,0,-.23,0,w,.86,d);
    box(wall,0,.63,0,w,h-.63,d);
    for(const a of sides)at(0,0,a,()=>{
      const front=a===0||a===pi,u=front?w:d,v=(front?d:w)/2;
      if(front)panel(door,0,.63,v+.026,1.09,1.93);
      for(const side of [-1,1]){
        const x=side*u*.287;
        panel(shadow,x,1.25,v+.034,.55,.92);
        for(let j=1;j<stories;j++){
          const y=j*2.69+1.04;
          panel(windowPane,x,y,v+.032,.84,1.32);
          panel(rich?sand:ivory,x,y-.14,v+.046,1.04,.13);
        }
      }
    });
    if(!west&&stories>1&&random()>.27){
      const y=3.03;
      box(wood,0,y,d/2,w*.6,2.22,1.27);
      box(shadow,0,y+2.13,d/2,w*.7,.24,1.55);
      for(let i=-2;i<=2;i++)panel(windowPane,i*w*.105,y+.71,d/2+.65,w*.073,1.16);
    }
    box(marble,0,h,0,w+.32,.19,d+.32);
    if(crowned){
      cupola(0,h+.19,0,Math.min(w,d)*.441,gold,false);
    }else if(!west&&random()>.55){
      gable(0xa85839,h+.19,w+.44,d+.42,d*.27,w*.29);
    }else{
      cap(rich?0xd5c6ae:0xc79c69,rect(0,h+.21,0,w,d));
      for(const side of [-1,1]){
        box(wall,0,h+.19,side*(d-.18)/2,w,.51,.22);
        box(wall,side*(w-.22)/2,h+.19,0,.24,.51,d-.36);
      }
      if(random()>.41)box(wall,w*.2,h+.19,-d*.18,w*.4,.74+random()*.82,d*.42);
    }
  }
  function row(stage,x,z,yaw,w,d,count,stories){
    const lot=lanes.frontage(x,z,yaw,w,d,count);
    if(!lot)return;
    ({x,z,w,d,count}=lot);
    const a=Math.sin(yaw),b=Math.cos(yaw),royal=stage===5;
    build(royal?[5,7]:stage,x+a*(d/2+.56),z+b*(d/2+.56),w,stories*2.69+(royal&&tier===7?4.3:2.3),yaw,()=>{
      seeded(Math.round(x*117+z*246),()=>{
        for(let i=0;i<count;i++){
          const px=(i-(count-1)/2)*w/count,pz=(random()-.5)*.49;
          const crowned=royal&&tier===7&&i===(x<0?1:0);
          const high=stories>1&&!crowned&&random()<.28?stories-1:stories;
          at(x+b*px+a*pz,z+b*pz-a*px,yaw,()=>residence(w/count-.12,d,high,stage>=5,crowned));
        }
      });
    });
  }
  function canopy(x,z,a,w,color){
    at(x,z,a,()=>{
      const span=2.18;
      for(const sign of [-1,1])box(wood,sign*(w/2-.11),.44,span,.13,2.51,.13);
      box(wood,0,2.93,span,w,.14,.17);
      box(wood,0,.56,.43,w,.78,.86);
      for(let j=-1;j<=1;j++)box([0xb74527,0xe5ae48,0x738134][j+1],j*1.28,1.34,.51,1.13,.24,.65);
      const from=mark(),a=p(0,3.49,0),b=p(0,3.04,span);
      const hem=(x,t)=>p(x,3.49-.45*t-.19*Math.sin(t*pi),span*t);
      for(let i=0;i<9;i++){
        const tint=i%2?ivory:color,x0=w*(i/9-.5),x1=x0+w/9;
        for(let j=0;j<3;j++)quad(tint,hem(x0,(j+1)/3),hem(x1,(j+1)/3),hem(x1,j/3),hem(x0,j/3));
        quad(tint,hem(x0,1),p(x0,2.68,span+.06),p(x1,2.68,span+.06),hem(x1,1));
      }
      awnings.push({from,to:mark(),a,b});
    });
  }
  function palm(x,z,height){
    at(x,z,random()*pi,()=>{
      round(wood,0,.06,0,.36,height,.2,6);
      for(let j=0;j<9;j++)at(0,0,j*2.4,()=>{
        const tip=j%2?2.32:3.45,h=j%2?1.55:.75;
        const base=p(0,height,0),end=p(0,height+h-1.26,tip);
        const left=p(-.68,height+h,tip*.61),right=p(.68,height+h,tip*.61);
        const top=p(0,height+h+.29,tip*.53);
        const leaf=j%2?0x8e9c48:0x506434;
        tri(leaf,base,left,top);tri(leaf,end,top,left);
        tri(0x647a39,base,top,right);tri(0x647a39,end,right,top);
      });
    });
  }
  function garden(x,z,h){
    if(!lanes.clear(x,z,west?6.1:2.46))return;
    if(west)return palm(x,z,h);
    round(wood,x,.07,z,.27,h*.41,.16,5);
    round(0x394b2b,x,h*.3,z,.69,h*.52,1.19,7);
    round(0x607444,x,h*.82,z,1.19,h*.78,.12,7);
  }
  function basin(){
    const x=7.69,z=-6.3;
    round(ash,x,.21,z,2.87,.51,2.87,8);
    round(marble,x,.72,z,2.59,.49,2.59,8);
    round(tile,x,1.21,z,2.33,.15,2.33,8);
    round(0x5e9e9d,x,1.36,z,2.05,.03,2.05,12);
    fountain=p(x,1.39,z);
  }
  function market(){
    cap(ash,rect(0,.515,0,26.5,10.3));
    cap(0xd6bb92,rect(0,.54,0,26.1,9.94));
    for(const x of [-10.37,-5.22,5.22,10.37])for(const z of [-2.53,2.53])
      cap(pick([0xc4b398,0xccba9e,0xd4c1a6]),rect(x,.558,z,4.96,4.68));
    lanes.square();
    canopy(-7.63,-5.37,0,5.18,scarlet);
    build(2,-13.54,-2.91,5.12,3.63,0,()=>canopy(-13.54,-5.37,0,4.96,tile));
    build(3,7.69,-3.11,5.71,2.13,0,basin);
    build(5,10.44,-8.17,4.61,3.63,-q,()=>canopy(13.63,-8.17,-q,4.42,0xc58431));
  }
  function quarter(){
    // Keep the arcade and stalls in place when work is confined to the roof.
    const base=k.upgrade===4?7.85:k.upgrade===5?4.73:k.upgrade>=6?13.73:0;
    build([1,4,5,6,7],-10.47,-4.79,14.89,tier>=5?20.07:tier===4?15:10.83,0,
      ()=>at(-10.47,-9.73,0,hall),base);
    row(1,15.94,-8.31,-q,10,4.77,2,2);
    row(1,10.31,9.31,pi+.06,12.27,4.74,3,2);
    row(1,-10.34,9.48,pi-.08,12.54,4.74,3,2);
    row(2,8.39,-16.61,.09,9.38,4.72,2,2);
    row(2,-8.62,-16.97,-.04,9.04,4.47,2,2);
    row(3,-10.34,14.77,-.08,12.76,4.74,3,2);
    row(3,10.15,14.48,.07,12.45,4.68,3,2);
    build([3,5],-18.39,-12,4.28,tier>=5?23.71:18.8,-q,
      ()=>tower(-16.03,-12.24,tier>=5?23.16:18.51,west));
    for(const x of [-20.73,20.73]){
      row(4,x,-7.41,x<0?-q:q,9.23,4.21,2,3);
      row(4,x,7.64,x<0?-q:q,9.21,4.26,2,3);
    }
    row(5,-8.41,19.78,-.19,9.93,4.46,2,3);
    row(5,8.31,19.65,.18,9.81,4.44,2,3);
    build(5,-2.84,-12.36,4.16,22.7,q,()=>tower(-4.78,-12.36,22.51,false));
    row(6,8.19,-21.55,pi+.19,9.21,4.23,2,3);
    row(6,-8.06,-21.96,pi-.16,9.26,4.12,2,3);
    // Bring a corner minaret back into the arcade if the lane takes its plot.
    const [nx,nz]=lanes.clear(15.83,-16.46,3.87)?[15.83,-16.46]:[11.02,-13.65];
    const [sx,sz]=lanes.clear(14.64,15.97,3.38)?[14.64,15.97]:[11.14,13.34];
    build(6,nx,nz-2.35,4.5,19.84,pi,()=>tower(nx,nz,19.38,west));
    build(7,sx+.17,sz+2.24,4.28,20.61,.3,()=>tower(sx,sz,20.31,false));
    seeded(46,()=>{
      for(const [x,z] of [[-16.85,4.22],[12.25,-4.21],[-4.29,4.02],[4.12,-11.4],[-18.51,13.07],[18.77,13.11]])
        garden(x,z,4.18+random()*1.63);
    });
  }
  scaled(scale,()=>{
    paving(21.45);
    lanes.draw();
    lanes.branch(-2.17,6.49,-19.65,3.69,2.05);
    lanes.branch(2.22,-11.79,12.08,-10.43,2.14);
    if(tier>=3)seeded(4,()=>course(0,.54,()=>lanes.branch(2.37,13.54,19.47,11.34,1.92),3));
    seeded(5,market);
    seeded(6,quarter);
    for(const z of [5.2,12.6,20.7,-8.67,-18.91])posts.push([0,z*scale]);
    for(const x of [-19.51,-8.54,7.38,17.68])posts.push([x*scale,0]);
  });
  return {posts,banner,roof:[banner[0],banner[2],0],awnings,fountain,fronts,
    court:lanes.court(scale),
    radius:tier<3?22.5:tier<=4?24:26};
};
