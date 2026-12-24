'use strict';
// Trading quarters around four very different public squares. +Z is the
// street that the garrison uses. All dimensions are in local map units.
window.GloryRiverside=function(k){
  const {pi,quarter,p,at,tri,quad,rect,cap,round,box,gable,panel,pick,random,line,
    paving,streetTree,avenue,arch,brass,oak,pane}=k;
  const milk=0xffefce,lime=0xe2cd9d,cream=0xffda91,red=0xb1462c,clay=0xc96b43,
    dark=0x432720,timber=0x83402b,ash=0x97897b,grey=0x666466,slate=0x424955,
    copper=0x508276,moss=0x48613e,glass=0x273642;

  function square(){
    paving(25);
    avenue(-17,10,17,10,3.1);avenue(0,2,0,26,3.6);
    for(const side of [-1,1])avenue(8*side,-12,8*side,16,1.95);
    box(ash,0,.29,10,16,.24,10);
    cap(0xe2c9a4,rect(0,.55,10,15.6,9.6));
    for(let z=6;z<=14;z+=2){
      for(let x=-7;x<=7;x+=2)cap(pick([0xcbb895,0xdcc7a4,0xe1c9a7]),rect(x,.555,z,1.97,1.96));
    }
  }
  function dome(x,y,z,r,tint,bulb=false){
    let level=y,rad=r;
    const curve=bulb?[[.16,1.08],[.42,1.14],[.68,1.04],[.98,.77],[1.26,.34],[1.53,.08]]:
      [[.21,.976],[.46,.883],[.675,.749],[.865,.523],[.98,.29],[1,.06]];
    for(const [h,s] of curve){
      round(tint,x,level,z,rad,y+h*r-level,s*r,14);
      level=y+h*r;rad=r*s;
    }
    round(brass,x,level,z,r*.16,r*.28,r*.1);
    round(brass,x,level+r*.28,z,r*.068,r*.61,.014,6);
  }
  function openings(n,y,width,z,h,trim=milk){
    const step=width/n;
    for(let j=0;j<n;j++){
      const x=step*(j-(n-1)*.5);
      panel(trim,x,y-.09,z,step*.68,h+.18);
      panel(pane,x,y,z+.035,step*.48,h);
      panel(trim,x,y,z+.06,.072,h);
      box(trim,x,y-.11,z,step*.73,.14,.33);
    }
  }
  // A covered arcade projected ahead of the interior wall.
  function arcade(x,z,width,n,h,y,trim){
    const step=width/n;
    at(x,z,0,()=>{
      box(trim,0,y+h,0,width+.44,.3,1.88);
      for(let i=0;i<=n;i++){
        const x=(i-n*.5)*step;
        round(trim,x,y,.55,.235,h,.183,6);
        for(const dy of [0,h-.34])box(trim,x,y+dy,.55,.62,.34,.62);
      }
      for(let i=0;i<n;i++){
        const u=(i+.5-n*.5)*step,r=.5*step-.15;
        at(u,.53,0,()=>arch(0,y+h-r*1.15,r,.32,trim,trim));
      }
    });
  }
  function terrace(x,z,w,d,h,color,n=4){
    at(x,z,0,()=>{
      box(ash,0,-.25,0,w+.65,1,d+.45);
      box(color,0,.75,0,w,h-1.08,d);
      for(const a of [0,pi])at(0,0,a,()=>{
        openings(n,1.23,w-.64,d/2+.01,1.72);
        openings(n,3.7,w-.67,d/2+.01,1.58);
      });
      box(milk,0,3.19,0,w+.19,.24,d+.19);
      box(milk,0,h-.33,0,w+.68,.33,d+.68);
      for(const s of [-1,1]){
        box(color,0,h,s*d*.49,w,.48,.24);
        box(milk,s*w*.49,h,0,.25,.55,d);
      }
    });
  }
  function palm(x,z,h){
    at(x,z,random()*pi,()=>{
      round(oak,0,-.4,0,.26,h+.4,.137,6);
      for(let j=0;j<9;j++)at(0,0,j*2.4,()=>{
        const a=p(0,h,0),t=p(0,h+.46+random()*.58,1.11),b=p(0,h-.87+random(),2.64);
        const l=p(-.45,h+.2,1.25),r=p(.45,h+.22,1.25);
        const c=pick([0x446039,0x516f3f,0x718448]);
        tri(c,a,l,t);tri(c,t,l,b);tri(moss,a,t,r);tri(moss,t,b,r);
      });
    });
  }
  function houses(plots,roofs,walls,shutters=false){
    for(const [x,z,a,w,d,h] of plots)at(x,z,a,()=>{
      const color=pick(walls),tile=pick(roofs);
      box(ash,0,-.24,0,w+.33,.92,d+.32);
      box(color,0,.68,0,w,h-.68,d);
      box(dark,0,h-.18,0,w+.68,.23,d+.63);
      gable(tile,h+.05,w+.85,d+.91,d*.32,w*.16);
      box(tile,0,h+d*.31,.01,w*.74,.24,.26);
      for(const yaw of [0,pi])at(0,0,yaw,()=>{
        const face=d*.5+.013;
        for(let i=-1;i<=1;i++){
          panel(i===0?dark:glass,i*w*.29,i===0?.66:1.22,face,w*.17,i===0?2.15:1.19);
          if(shutters)for(const s of [-1,1])panel(copper,i*w*.29+w*s*.11,1.17,face+.06,w*.052,1.33);
        }
        if(h>4.2)openings(3,3.17,w-.37,face,Math.min(1.29,h-3.61),shutters?milk:timber);
      });
    });
  }
  const alleys=[[-19.9,-8,-.9,6,4,3.5],[-17.6,-13.4,-.51,6,4,4.85],[-11.9,-17.2,-.34,5.3,4,4.2],
    [-5.45,-19.42,-.23,6.6,5.3,5.1],[2.6,-20.2,.07,6.6,4,3.2],[10,-18.2,.3,5.3,4.1,4.34],
    [16.2,-14.12,.73,5,4,5.1],[20.2,-8.6,1.16,6.2,4.7,4.4],[21.89,-1.15,1.45,7.2,4.23,3.8],
    [-21.77,-.62,-1.31,6.37,4.78,4.61],[-21.07,6.56,-1.73,6.23,3.57,3.64],[21,6.21,1.83,5.85,4,4.97]];
  const fronts=[[-16.7,12.36,-.71,6.4,4.92,4.86],[-11.33,16.73,-.51,5.5,4.5,4.5],
    [-6.02,21.44,-.34,6.02,3.83,3.91],[6.3,21.2,.21,5.94,4.4,4.63],
    [12,16.85,.57,6.08,4.82,4.03],[17.93,12.62,.99,5.68,4.28,3.22]];
  function chhatri(x,y,z,r){
    round(cream,x,y,z,r,.27,r,8);
    for(let j=0;j<8;j++)at(x,z,pi*j/4,()=>round(milk,0,y+.26,r*.72,.119,r*1.05,.113,5));
    const h=y+.26+r*1.05;
    round(red,x,h,z,r*1.12,.23,r*.86);
    dome(x,h+.23,z,r*.74,lime,true);
  }
  function indore(){
    square();houses(alleys.concat(fronts),[red,timber,clay],[cream,0xde9c5c,0xb26541]);
    // A seven-storey timber gallery on a massive masonry gateway.
    at(0,-5.3,0,()=>{
      box(0xab6c44,0,0,0,15.2,8.86,10.21);
      for(const s of [-1,1]){
        round(cream,s*7.12,.27,4.66,1.72,9.53,1.52,10);
        for(let j=0;j<4;j++)round(red,s*7.12,1.18+j*2.67,4.66,1.77,.31,1.76,10);
        chhatri(s*7.12,9.8,4.66,1.85);
        for(let i=0;i<3;i++)openingsAt(s*4.16,1+i*2.61,5.13);
      }
      function openingsAt(x,y,z){at(x,z,0,()=>openings(2,y,3.05,0,1.55,cream));}
      box(dark,0,.42,5.14,4.89,6.2,.54);
      at(0,5.56,0,()=>arch(0,4.2,2.31,.6,cream,milk));
      for(const s of [-1,1]){
        box(cream,s*2.36,.46,5.66,.47,3.8,.88);
        for(let j=0;j<4;j++)panel(brass,s*1.05,1.11+j*.8,5.47,1.72,.078);
      }
      openings(5,7.36,6.9,5.2,1.07,cream);
      for(let j=0;j<4;j++){
        const w=13.55-1.9*j,d=9.25-1.18*j,y=8.75+2.73*j;
        box(red,0,y,0,w+1.6,.43,d+1.57);box(dark,0,y+.43,0,w,2.35,d);
        for(const a of [0,pi])at(0,0,a,()=>{
          for(let i=0;i<=8-j;i++)box(cream,(i/(8-j)-.5)*w,y+.36,d/2,.21,2.48,.29);
          box(0xc5622d,0,y+.43,d/2,w,.73,.4);
          box(brass,0,y+1.12,d/2,w,.12,.46);
          box(cream,0,y+2.38,d/2,w,.22,.43);
        });
      }
      gable(timber,19.65,10.4,7.35,1.72,2.4);
      chhatri(0,21.1,0,1.91);
    });
    for(const x of [-12,12]){
      terrace(x,1,7,6,6.3,0xe0a255);arcade(x,4.72,7,3,3,.43,cream);
      terrace(x,-8.2,6.6,7.52,5.93,0xce7446);
      chhatri(x,5.93,-8.2,2.91);streetTree(x,8.59,4.98);
    }
    for(const x of [-6.1,6.1])streetTree(x,16.82,4.2);
  }
  function guangzhou(){
    square();
    houses(alleys,[slate,grey,0x545553],[0xdcd0b8,0xccc5b7,ash]);
    // Tiered octagonal brick pagoda. Each roof has raised corner hips.
    at(-4.63,-6.18,.13,()=>{
      round(ash,0,0,0,6.17,1.21,5.96);
      round(milk,0,1.21,0,5.74,.38,5.49);
      for(let j=0;j<7;j++){
        const y=1.59+3.18*j,r=3.95-j*.337;
        round(0xb75232,0,y,0,r,2.83,r-.15);
        for(let i=0;i<8;i++)at(0,0,i*pi/4,()=>{
          panel(dark,0,y+.57,.925*r,.38*r,1.46);
          box(cream,0,y+.5,.934*r,.51*r,.18,.56);
          for(const s of [-1,1])box(timber,s*r*.304,y,.9*r,.16,2.47,.17);
          const a=p(-.46*(r+1),y+2.55,r+1),b=p(.46*(r+1),y+2.55,r+1);
          const m=p(0,y+2.15,r+1.18),l=p(-.36*r,y+3.28,r*.8),q=p(.36*r,y+3.28,r*.8);
          tri(slate,a,m,l);tri(0x46595b,l,m,q);tri(slate,m,b,q);
          tri(grey,l,p(-r*.36-.28,y+3.3,r*.8),a);
        });
        round(dark,0,y+2.04,0,r+1.27,.18,r+1.2);
      }
      round(brass,0,23.82,0,.72,3.95,.06);
      for(let j=0;j<5;j++)round(brass,0,24.18+j*.46,0,.91-j*.111,.17,.73-j*.111);
    });
    terrace(12,1,8.63,7.06,7.1,0xdfbb83);arcade(12,5.28,8.56,4,3,.45,milk);
    houses([[10.61,-8,.22,9,5.49,4.35],[-13.2,.98,0,8.61,6.21,5.36],[-13.9,7.59,0,7.91,4.22,3.79]],
      [grey,slate],[lime,milk]);
    for(const x of [-12.82,12.82]){
      terrace(x,13.74,10.8,5.4,6.3,x<0?0xe2b567:milk,5);
      arcade(x,17.22,10.73,5,3,.45,milk);
      for(let i=0;i<3;i++)box(i===1?milk:red,x-3+i*3,3.63,17.12,3,.14,1.54);
    }
    box(ash,0,.12,18.99,32,.42,1.72);box(0x477a81,0,.08,21.74,26,.32,3.81);
    box(oak,0,.4,21.74,3.61,.28,5.1);
    for(const x of [-8.24,7.65])at(x,21.55,(random()-.5)*.3,()=>{
      box(timber,0,.42,0,5.6,.51,1.53);box(dark,0,.93,0,5,.15,1.33);
      box(cream,0,1.08,0,2.4,.91,1.22);gable(slate,1.99,2.7,1.58,.53,.18);
      for(const s of [-1,1])tri(timber,p(s*2.63,.42,.75),p(s*2.98,1.27,0),p(s*2.63,.42,-.75));
    });
    for(const [x,z] of [[2.81,-2.16],[5.82,-11.1],[-7,5],[-17.4,3.48],[12,9]])streetTree(x,z,4.18);
  }
  function kolkata(){
    square();houses(alleys.concat(fronts),[clay,red,grey],[milk,lime,0xe6c993],true);
    // A domed portico and four smaller blocks surround Raj Bhavan.
    terrace(0,-7.6,16,10,9.24,0xe7b65f,7);
    box(lime,0,6.11,-7.6,16.55,.39,10.55);
    round(milk,0,9.24,-7.6,4.01,2.05,3.93,18);
    for(let j=0;j<14;j++)at(0,-7.6,j*pi/7,()=>panel(glass,0,9.65,3.94,.81,1.15));
    round(ash,0,11.27,-7.6,4.21,.3,4.28,18);
    dome(0,11.57,-7.6,4.15,copper);
    for(const x of [-12,12]){
      terrace(x,1,7.97,5.7,6.3,cream);
      terrace(x,-10.22,6.88,5.71,7.51,cream);
      arcade(x,4.31,7.97,3,2.89,.54,milk);
      for(let i=0;i<3;i++)palm(x+(x>0?1:-1)*3.61,7.25+i*2.64,6.8);
    }
    for(let j=0;j<6;j++)box(lime,0,.36+j*.17,3.62-j*.45,10,.21,.53);
    box(ash,0,0,-.53,10.56,1.42,3.47);
    for(let i=-5;i<=5;i+=2){
      round(milk,i,1.42,.66,.38,7.24,.27,9);
      for(const y of [1.42,8.2])box(milk,i,y,.66,.95,.52,.87);
    }
    box(milk,0,8.71,-.64,11.87,.77,4.51);
    at(0,-.5,quarter,()=>gable(ash,9.48,4,11.87,2.08));
    tri(cream,p(-5.91,9.44,1.73),p(5.91,9.44,1.73),p(0,12.03,1.73));
    for(const x of [-7.11,7.11])for(let z=5;z<16;z+=4.14)streetTree(x,z,3.05);
    at(11.94,9.82,0,()=>{
      box(milk,0,.13,0,4.26,7.8,4.26);
      for(let i=0;i<4;i++)at(0,0,quarter*i,()=>{panel(glass,0,5.2,2.15,1.11,1.91);});
      box(lime,0,7.93,0,4.84,.51,4.84);round(milk,0,8.44,0,2.16,3.28,1.39);
      round(slate,0,11.72,0,1.56,6.82,.055);round(brass,0,18.52,0,.18,.54,.07);
    });
  }
  function manila(){
    square();houses(alleys.concat(fronts),[red,timber,clay],[0xd3875a,milk,lime],true);
    // Intramuros, the cathedral and its stone bastions.
    terrace(-12,1,7.75,6.19,6.3,0xe8b069);arcade(-12,4.64,7.74,3,3,.42,milk);
    box(lime,0,.33,-7.12,12.59,8.94,16.94);
    at(0,-7.12,quarter,()=>gable(red,9.27,17.72,13.52,3.73,.0));
    round(cream,0,9.22,-10.66,5.74,3.36,5.36,16);
    dome(0,12.58,-10.66,5.31,0x527579);
    box(milk,0,.38,1.52,13.35,9.84,1.38);
    tri(cream,p(-6.56,10.21,2.21),p(6.56,10.21,2.21),p(0,14.36,2.21));
    for(const x of [-5.92,-2.26,2.26,5.92]){
      box(0xb88f65,x,.4,2.32,.67,9.48,.55);
      for(const y of [1.1,5.55,9.67])box(milk,x,y,2.42,1.06,.47,.86);
    }
    for(const i of [-1,0,1]){
      const x=i*4.17,h=i?3.43:4.23;
      box(dark,x,.54,2.35,2.56,h,.22);
      at(x,2.59,0,()=>arch(0,h-.63,1.33,.41,lime,cream));
    }
    const disc=(angle,r,z)=>p(Math.cos(angle)*r,8.06+Math.sin(angle)*r,z);
    for(let j=0;j<18;j++){
      const t=j*pi/9,u=(j+1)*pi/9;
      tri(j%2?glass:red,p(0,8.06,2.48),disc(t,1.64,2.48),disc(u,1.64,2.48));
      quad(0xbf9157,disc(t,1.64,2.48),disc(t,1.94,2.48),disc(u,1.94,2.48),disc(u,1.64,2.48));
    }
    for(const side of [-1,1])at(side*7.76,-1.88,0,()=>{
      for(let i=0;i<3;i++){
        const w=4.44-i*.52,y=i*5.12;
        box(0xcd9563,0,y,0,w,5.12,w);
        box(milk,0,y+4.57,0,w+.56,.55,w+.56);
        for(let j=0;j<4;j++)at(0,0,quarter*j,()=>{
          panel(dark,0,y+1.32,w/2+.02,1.42,2.3);
          for(const s of [-1,1])box(cream,s*(w*.5-.26),y,w/2,.45,4.72,.42);
        });
      }
      dome(0,15.36,0,1.87,red);
      box(brass,0,18.8,0,.14,1.84,.14);box(brass,0,19.89,0,1.26,.15,.14);
    });
    for(const s of [-1,1]){
      line(3*s,23,18*s,16.67,len=>{box(ash,0,-.4,0,len,3.48,1.66);box(lime,0,3.08,0,len,.36,1.89);});
      round(ash,16*s,-.27,17.44,3.67,3.77,3.13,6);round(lime,16*s,3.5,17.44,3.33,.67,3.21,6);
      for(let j=0;j<3;j++)palm(s*(10.4+j*2.57),7.92+(j%2)*1.66,6.19+random()*2);
    }
    houses([[14.1,1.68,.22,7.14,5.11,5.4],[-13.5,-7.39,.23,5.7,5.4,4.5],[14,-7.8,-.13,5.8,6.2,5.3]],[red,clay],[cream,milk],true);
  }
  return {indore,guangzhou,kolkata,manila};
};