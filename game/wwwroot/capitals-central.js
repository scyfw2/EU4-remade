'use strict';
// Miniature city quarters. The basis and pigments come from the same
// masonry workshop as Paris. +Z is the front elevation of a building.
window.GloryCentral=function(k){
  const {pi,quarter,stone,chalk,ash,brick,oak,beams,pane,brass,iron,
    limestoneTrim:ivory,random,pick,p,at,tri,quad,rect,cap,link,box,round,panel,
    gable,avenue,paving,streetTree,fringe,terrace,arch}=k;
  const copper=0x467066,patina=0x678f7e,lead=0x41505e,soot=0x353b40;
  const gold=0xecc167,shadow=0x373639,trim=0xe4dec8,granite=0x908477;
  const faces=[0,quarter,pi,-quarter];

  // A tapered shaft in any direction. Used for the figure group and
  // flying buttresses, as well as the usual rails and finials.
  function shaft(tone,a,b,r,end=r,n=5){
    const [x,y,z]=a,[u,v,w]=b,dx=u-x,dy=v-y,dz=w-z;
    const len=Math.hypot(dx,dy,dz),l=Math.hypot(dx,dz);
    const tx=l?dz/l:1,tz=l?-dx/l:0;
    const ring=(x,y,z,R)=>Array.from({length:n},(_,i)=>{
      const q=i*2*pi/n,c=R*Math.cos(q),s=R*Math.sin(q)/len;
      return p(x+tx*c+dy*tz*s,y+(dz*tx-dx*tz)*s,z+tz*c-dy*tx*s);
    });
    const base=ring(x,y,z,r),head=ring(u,v,w,end);
    link(tone,base,head);cap(tone,head);cap(tone,base.reverse());
  }
  function profile(x,z,y,r,steps,n=10){
    for(const [h,R,tone] of steps){
      round(tone,x,y,z,r,h,R,n);y+=h;r=R;
    }
  }
  function pediment(y,z,w,h,paint){
    const l=p(-w/2,y,z),r=p(w/2,y,z),v=p(0,y+h,z);
    tri(paint,l,r,v);
    box(ivory,0,y-.18,z,w+.48,.24,.41);
    for(const s of [-1,1])shaft(ivory,[s*(w/2+.1),y,z],[0,y+h,z],.2,.17,4);
    tri(ash,p(-w*.29,y+.29,z+.04),p(w*.29,y+.29,z+.04),p(0,y+h*.73,z+.04));
    round(gold,0,y+.3,z+.17,.27,.57,.17,6);
  }
  function bay(x,y,z,w,h,door=false){
    panel(ash,x,y-.03,z,w+.23,h+.17);
    panel(door?beams:shadow,x,y,z+.025,w,h);
    panel(door?oak:pane,x,y+.06,z+.042,w-.13,h-.15);
    panel(trim,x,y,z+.066,.072,h);
    panel(trim,x,y+h*.64,z+.077,w,.077);
    box(trim,x,y-.16,z+.035,w+.29,.15,.24);
  }
  function lancet(x,y,z,w,h,tone=shadow){
    const left=p(x-w/2,y+h-w*.59,z),right=p(x+w/2,y+h-w*.59,z);
    quad(tone,p(x-w/2,y,z),p(x+w/2,y,z),right,left);
    tri(tone,left,right,p(x,y+h,z));
    panel(stone,x,y,z+.05,w*.093,h-.12);
  }
  function clock(y,z,r){
    const dial=(a,R,d)=>p(R*Math.sin(a),y+R*Math.cos(a),z+d);
    for(let i=0;i<16;i++){
      const a=i*pi/8,b=a+pi/8;
      quad(gold,dial(a,r,0),dial(b,r,0),dial(b,r*.8,.064),dial(a,r*.8,.064));
      tri(shadow,dial(a,r*.8,.064),dial(b,r*.8,.064),p(0,y,z+.1));
    }
    for(const t of [1.02,-1.24])shaft(gold,[0,y,z+.16],[r*.63*Math.sin(t),y+r*.63*Math.cos(t),z+.16],.071,.046,4);
  }
  function crown(y,h=1){
    round(gold,0,y,0,.117*h,1.58*h,.086*h,6);
    box(gold,0,y+.93*h,0,1.03*h,.159*h,.174*h);
  }
  function courtyard(x,z,w,d,tone=0xb7a792){
    cap(ash,rect(x,.498,z,w+.4,d+.4));
    cap(tone,rect(x,.527,z,w,d));
  }
  function streets(rows){
    for(const args of rows)terrace(...args);
  }

  // Berlin. The chariot and horses are silhouettes in verdigris with
  // individual heads, necks, raised forelegs, harnesses and open wheels.
  function quadriga(y){
    const bronze=0x356960,deep=0x284d49;
    box(granite,0,y,0,7.72,.27,3.93);
    box(stone,0,y+.27,0,7.34,.46,3.67);
    box(bronze,0,y+.73,.08,6.99,.19,3.6);
    y+=.92;
    for(const [i,X] of [-2.16,-.72,.72,2.16].entries())at(X,0,(1.5-i)*.048,()=>{
      const lifted=i%2?1:-1,alt=i===0||i===3? .12:-.06;
      shaft(deep,[0,y+1.22,-.47],[0,y+1.41,.71],.485,.44,7);
      shaft(bronze,[0,y+1.34,.54],[0,y+2.37+alt,1.06],.41,.248,7);
      shaft(bronze,[0,y+2.32+alt,1.06],[0,y+1.99+alt,1.69],.278,.185,6);
      shaft(deep,[0,y+1.32,-.47],[0,y+.56,-1.06],.183,.08);
      for(const s of [-1,1]){
        shaft(deep,[.16*s,y+2.41+alt,1.05],[.21*s,y+2.78+alt,.98],.088,.024,4);
        shaft(bronze,[s*.27,y+1.21,-.31],[s*.29,y+.05,-.4+s*.22],.186,.10);
        const knee=[s*.29,y+(s===lifted? .99:.7),s===lifted?1.39:.55];
        shaft(bronze,[s*.24,y+1.4,.61],knee,.179,.137);
        shaft(bronze,knee,[s*.32,y+(s===lifted? .57:0),s===lifted?1.05:.89],.132,.069);
        shaft(0x91a38b,[s*.31,y+2.16,1.29],[s*.45,y+1.71,-.68],.04,.039,4);
      }
    });
    box(deep,0,y+.59,-1.1,1.99,.41,1.39);
    for(const s of [-1,1]){
      const pt=a=>[s*1.03,y+.66+.599*Math.cos(a),-1.16+.599*Math.sin(a)];
      for(let i=0;i<10;i++)shaft(bronze,pt(i*pi/5),pt((i+1)*pi/5),.103,.103,4);
      for(let i=0;i<5;i++)shaft(deep,[1.03*s,y+.66,-1.16],pt(i*2*pi/5),.066,.066,4);
      shaft(bronze,[s*.12,y+2.66,-1.31],[s*1.41,y+1.77,-1.57],.172,.105,5);
      for(let j=0;j<3;j++)shaft(bronze,[s*.21,y+2.23,-1.32],
        [s*(1.31-.19*j),y+3.72-.11*j,-1.7],.28,.067);
    }
    profile(0,-1.27,y+.82,.63,[[1.1,.27,bronze],[.76,.44,bronze],[.18,.18,deep],[.47,.29,bronze],[.18,.15,bronze]],7);
    shaft(bronze,[.6,y+1.3,-1.37],[.78,y+4.8,-1.11],.072,.071,5);
    for(const s of [-1,1])shaft(bronze,[.78,y+4.58,-1.13],[.78+.71*s,y+4.89,-1.2],.18,.094);
    round(gold,.73,y+3.81,-1.15,.26,.33,.24);
  }
  function brandenburg(){
    const wall=0xdbc49f,warm=0xbca789;
    box(stone,0,0,0,18,.56,6.14);
    for(const x of [-7.7,-4.66,-1.74,1.74,4.66,7.7]){
      box(warm,x,.54,0,.84,7.56,3.52);
      for(const s of [-1,1]){
        const z=s*2.25;
        box(stone,x,.56,z,1.55,.36,1.55);
        profile(x,z,.92,.705,[[.24,.698,ivory],[6.66,.52,wall],[.24,.66,trim]],10);
        box(trim,x,8,z,1.45,.44,1.45);
      }
    }
    for(const [y,w,h,d,c] of [[8.44,17.65,.48,6.13,stone],[8.92,17.35,.82,5.94,wall],
      [9.74,17.75,.22,6.28,trim],[9.96,18.2,.26,6.61,warm],[10.22,16.9,1.36,5.23,wall],
      [11.58,17.44,.27,5.71,ivory]])box(c,0,y,0,w,h,d);
    for(const a of [0,pi])at(0,0,a,()=>{
      for(let i=-8;i<=8;i++)box(stone,i,8.97,3.01,.32,.73,.22);
      for(let i=-12;i<=12;i++)box(chalk,i*.674,9.75,3.16,.38,.24,.29);
      panel(warm,0,10.46,2.64,12.4,.94);
      for(let i=-7;i<=7;i++){
        panel(trim,i*.81,10.49,2.69,.36,.53);
        panel(chalk,i*.81+.093,11.02,2.69,.224,.28);
      }
    });
    for(const s of [-1,1]){
      box(stone,s*6.13,11.85,0,4.63,.07,5.08);
      for(let i=0;i<5;i++)box(chalk,s*(4.13+i),11.92,0,.085,.103,5.08);
      box(trim,0,11.85,2.71*s,17.44,.27,.28);
    }
    quadriga(11.85);
    for(const s of [-1,1])at(s*11.88,0,0,()=>{
      box(stone,0,0,0,6.43,.6,5.55);
      box(wall,0,.6,0,5.84,4.84,3);
      for(const a of [0,pi])at(0,0,a,()=>{
        for(let i=0;i<4;i++){
          const x=(i-1.5)*1.69;
          round(trim,x,.6,2.16,.34,4.64,.27,7);
          box(chalk,x,5.24,2.16,.71,.33,.74);
        }
        for(const x of [-1.72,0,1.72])bay(x,1.06,1.53,.92,2.74,!x);
        pediment(6.01,2.81,6.52,1.32,wall);
      });
      box(warm,0,5.46,0,6.58,.48,5.41);
      gable(0x697a71,5.92,6.52,5.6,1.4);
    });
  }
  function frenchDome(){
    box(stone,0,.03,0,9.4,1.06,7.23);
    for(const s of [-1,1])box(stone,0,0,s*4.04,8.72,1.05,1.55);
    box(0xe1c99d,0,1.07,0,8.67,5.18,6.75);
    box(ivory,0,6.25,0,9.21,.44,7.31);
    gable(lead,6.68,9.36,7.42,2.14,1.92);
    for(const a of [0,pi])at(0,0,a,()=>{
      for(let i=-2;i<=2;i++){
        bay(i*1.61,1.31,3.42,.89,3.21,!i);
        round(trim,i*1.68,1.02,4.14,.32,4.7,.27,7);
      }
      box(ivory,0,5.72,4.1,8.38,.57,1.83);
      pediment(6.34,4.94,8.43,1.82,chalk);
    });
    profile(0,0,7.13,3.73,[[1.17,3.72,stone],[.37,3.97,trim],[.34,3.32,ash],
      [4.7,3.13,chalk],[.37,3.84,ash],[.47,3.96,ivory],[1.27,3.53,0x938469],
      [.29,3.89,trim],[1.97,3.47,copper],[2.07,2.38,patina],[1.06,1.05,patina],
      [.33,1.34,copper],[.21,1.17,gold],[1.58,.91,ash],[.56,.64,copper],[.42,.22,patina]],16);
    for(let i=0;i<12;i++)at(0,0,i*pi/6,()=>{
      round(ivory,0,8.94,3.41,.264,4.78,.22,7);
      round(trim,0,21.1,1.02,.103,1.71,.085,5);
      shaft(copper,[0,15.92,3.735],[0,18.03,3.41],.074);
      shaft(copper,[0,18.03,3.41],[0,19.87,2.46],.074);
      at(0,0,pi/12,()=>lancet(0,9.55,3.35,.77,3.4));
    });
    crown(23.36,1.1);
  }
  function berlin(){
    paving(26.2);
    avenue(-26.3,1.9,26.6,1.9,2.6);
    avenue(-21,-14.5,17.5,-5.86,2.17);
    avenue(-4,-25,2.3,26.4,4.9);
    // Leave a continuous passage from the north-east tradesmen's road
    // into the square behind the Brandenburg Gate.
    avenue(8.44,-6.28,13.91,-23.53,3.4);
    // A workshop south-east of the gate takes a turning off the end
    // of the promenade, outside the last houses and the rows of limes.
    if(k.plan?.exits.some(e=>e.angle>.31&&e.angle<.83))k.seeded(381,()=>{
      avenue(2.3,26.4,10.32,24.16,2.78);
      avenue(10.32,24.16,14.82,25.13,2.78);
    });
    courtyard(0,-2.14,31.8,11.61);
    at(0,-2.4,-.052,brandenburg);
    at(-8.63,-14.05,.09,frenchDome);
    streets([
      [-18.14,-13.2,-14.7,-20.1,3.41,2,3],[-12.5,-22.62,3,-23,3.75,4,3],
      [1.49,-17,9.19,-18.83,4.07,2,4],[15.93,-19.94,19.53,-18.6,3.67,1,3],[1.23,-10.72,7.92,-11.79,4.2,2,3],[13.52,-12.67,17.95,-13.31,4.2,1,3],
      [18.4,-9.72,21.47,2.25,4.11,3,4],[23.12,4.8,21.63,12,4.2,2,4],
      [-23,-7,-17.3,-10.06,4,2,4],[-20,1.71,-21.39,-4.52,4.12,2,3],
      [-18,4.77,-19,13.94,4.74,2,3],[-10.88,5.86,-11.86,18.02,4.69,3,3],
      [-16,18.4,-6.24,22.17,4.2,3,3],[8.94,5.5,10.14,16.82,4.2,3,3],
      [14.79,5,16.27,15.62,4.07,3,3],[7.15,22.44,16.71,18.82,4.14,3,3]
    ]);
    // The central promenade has two lime alleys and four stone milestones.
    for(const s of [-1,1]){
      for(let j=0;j<6;j++){
        const x=s*4.04+j*.41-.22,z=5.1+j*3.66;
        streetTree(x,z,3.29+.66*random());
      }
      for(const z of [4.45,19.66]){
        const x=s*2.37+.09*(z-3);
        profile(x,z,0,.42,[[.91,.49,granite],[.34,.353,ivory],[1.49,.213,stone],[.26,.36,trim],[.31,.19,copper]],6);
      }
    }
    fringe(26.5);
  }

  // Vienna. Three elevations of the ochre palace, with a double staircase,
  // a rusticated lower storey and projecting pavilions around the parterre.
  function palaceBlock(w,d,h,n,center=false){
    const plaster=0xe6b860,amber=0xc88f46;
    box(stone,0,.04,0,w+.21,.82,d+.23);
    box(plaster,0,.86,0,w,h-.86,d);
    for(const [y,H,t]of [[.77,.25,ivory],[3.38,.33,trim],[h-.68,.16,amber],[h-.45,.44,ivory]])
      box(t,0,y,0,w+.33,H,d+.33);
    const hip=rect(0,h+2.2,0,w-1.41,d-1.63);
    link(lead,rect(0,h,0,w+.39,d+.39),hip);
    link(0x627080,hip,rect(0,h+2.77,0,w-2.82,d-3.13));
    cap(soot,rect(0,h+2.77,0,w-2.82,d-3.13));
    for(const a of faces)at(0,0,a,()=>{
      const front=a===0||a===pi,z=(front?d:w)/2+.03;
      if(!front&&d<8)return; // internal party walls
      const span=front?w:d,N=front?n:Math.round(d/1.73),pitch=(span-.43)/N;
      for(let i=0;i<=N;i++){
        const x=(i-N/2)*pitch;
        box(trim,x,3.7,z,.23,h-4.25,.22);
        box(ivory,x,h-.94,z,.41,.37,.34);
        if(i===N)break;
        const X=x+pitch*.5;
        bay(X,1.07,z,pitch*.42,1.84,center&&front);
        bay(X,4.01,z,pitch*.52,h-5.81,center&&front&&i===(N-1)/2);
        panel(ivory,X,h-1.57,z+.065,pitch*.64,.36);
        if(!center){
          box(0x73828a,X,h+.11,z-.35,.66,1.04,.81);
          panel(shadow,X,h+.24,z+.064,.44,.78);
          box(lead,X,h+1.15,z-.35,.78,.14,.99);
        }
      }
      if(center&&front){
        box(stone,0,3.43,z+.48,w-.39,.31,1.11);
        for(let i=-7;i<=7;i++)round(trim,.49*i,3.74,z+.95,.083,.81,.082,4);
        box(trim,0,4.55,z+.95,w-.57,.13,.24);
        for(const s of [-1,1])for(const j of [1,2]){
          const X=s*(j===1?1.2:3.31);
          round(chalk,X,.79,z+.64,.25,2.64,.21,7);
          round(ivory,X,3.75,z+.48,.23,h-4.14,.19,7);
          box(trim,X,h-.73,z+.45,.64,.39,.57);
        }
        box(ivory,0,h-.42,z+.28,w+.2,.57,1.05);
        panel(plaster,0,h,z+.47,w,1.35);
        pediment(h+1.14,z+.56,w+.39,2.12,plaster);
        clock(h+1.79,z+.86,.73);
        for(const x of [-3.53,0,3.53]){
          profile(x,z+.21,h+(x?1.4:3.02),.38,[[.23,.42,ivory],[.68,.19,chalk],[.32,.28,trim],[.39,.12,ivory]],6);
        }
      }
    });
    for(const s of [-1,1])box(stone,s*w*.31,h+1.36,-.44,.73,2.04,.92);
  }

  // A diamond mosaic laid directly into both pitched faces of the nave.
  function stephansdom(){
    box(stone,0,.13,0,13.49,7.71,6.42);
    box(chalk,0,7.84,0,13.85,.55,6.81);
    gable(lead,8.39,14.13,7.17,5.61);
    for(const a of [0,pi])at(0,0,a,()=>{
      for(let i=-3;i<=3;i++){
        const x=i*1.86;
        lancet(x,1.88,3.24,1.13,5.41);
        box(chalk,x+.9,.2,3.41,.29,7.46,.58);
        round(ash,x+.9,7.5,3.41,.29,1.48,.01,5);
        shaft(chalk,[x+.9,4.37,3.79],[x+.9,7.21,3.58],.24,.14,4);
      }
      const facet=(x,t,d)=>p(x,8.39+5.61*t,3.585*(1-t)+d);
      for(let i=-3;i<=3;i++){
        const x=i*1.93;
        for(const [r,d,tint]of [[.93,.025,0xd7bc74],[.7,.041,copper],[.4,.058,ivory]]){
          quad(tint,facet(x-r,.5,d),facet(x,.5+.47*r,d),facet(x+r,.5,d),facet(x,.5-.47*r,d));
        }
      }
      for(const t of [.04,.91])quad(copper,facet(-7,t,.057),facet(7,t,.057),facet(7,t+.053,.057),facet(-7,t+.053,.057));
      at(0,0,quarter,()=>{
        for(const x of [-1.93,0,1.93])lancet(x,1.91,6.78,1.42,5.34);
        clock(10.17,7.11,.92);
      });
    });
    for(const z of [-2.72,2.72]){
      profile(-6.67,z,0,1.28,[[8.81,1.19,stone],[.42,1.49,ivory],[2.4,1.12,ash],
        [.41,1.33,trim],[3.23,.21,lead],[.54,.07,gold]],8);
    }
    at(3.45,2.38,0,()=>{
      box(stone,0,0,0,4.03,13.76,4.03);
      box(trim,0,8.17,0,4.28,.42,4.28);
      box(chalk,0,13.49,0,4.27,.35,4.27);
      profile(0,0,13.84,1.98,[[2.91,1.74,ash],[.3,1.96,chalk],[.46,1.81,stone],
        [7.84,.21,lead],[.51,.18,gold]],8);
      for(const a of faces)at(0,0,a,()=>{
        for(const x of [-.66,.66])lancet(x,8.96,2.04,.93,3.8);
        lancet(0,1.96,2.04,1.79,5.67);
        lancet(0,14.07,1.82,.98,2.38);
        profile(1.91,1.91,.04,.54,[[9.66,.51,chalk],[.34,.63,ash],[4.94,.4,stone],[2.9,.033,lead]],6);
        shaft(trim,[1.91,14.91,1.91],[1.11,17.1,1.11],.199,.149,4);
        for(const x of [-.68,.68])shaft(stone,[x,17.43,1.64],[x*.11,25.22,.22],.117,.045);
      });
      crown(25.68,.91);
    });
  }
  function parterre(){
    courtyard(0,10.59,22.1,17.6,0xd8be94);
    for(const s of [-1,1])for(const z of [7.25,15.84])at(6.97*s,z,0,()=>{
      box(0x596837,0,.55,0,6.55,.42,5.87);
      cap(0x8a9e52,rect(0,.99,0,5.92,5.26));
      for(const a of faces)at(0,0,a,()=>{
        round(0x385737,0,.98,1.19,1.06,.35,.92);
        round(0xc78966,0,1.33,1.19,.63,.07,.57);
        round(0x385737,2.42,.89,2.38,.49,1.47,.15);
      });
      round(stone,0,.95,0,.6,1.35,.45);
      round(trim,0,2.29,0,.48,.5,.31);
    });
    profile(0,11.2,.55,3.61,[[.24,3.53,stone],[.47,3.37,chalk],[.06,3.04,0x6c9da6]],16);
    profile(0,11.2,1.32,1.26,[[.49,.52,trim],[.55,1.32,chalk],[.13,1.42,ivory],[.13,.78,0x7ea8ac],[1.15,.29,stone],[.49,.41,trim]],10);
  }
  function vienna(){
    paving(26.2);
    // The three streets terminate at the garden gates, leaving the basin
    // and the palace stairs inside the pedestrian parterre.
    avenue(-25,-9.13,23.7,-9.13,2.04);
    avenue(-24,10.57,-10.93,10.57,2.94);
    avenue(10.93,10.57,24,10.57,2.94);
    avenue(0,18.9,0,26.28,3.86);
    if(k.plan?.exits.some(e=>e.angle>1.23&&e.angle<1.89))k.seeded(404,()=>{
      avenue(24,10.57,24,-9.13,2.51);
      avenue(24,1.21,28.71,1.21,2.51);
    });
    if(k.plan?.exits.some(e=>e.angle>.32&&e.angle<.86))k.seeded(405,()=>{
      avenue(0,25.38,14.36,26.03,2.74);
    });
    parterre();
    at(0,-3.8,0,()=>palaceBlock(8.36,7.25,10.46,5,true));
    for(const s of [-1,1]){
      at(s*7.92,-3.84,0,()=>palaceBlock(7.5,4.88,7.38,4));
      at(s*14.4,-1.78,0,()=>palaceBlock(5.51,10.36,8.17,3));
      for(let i=0;i<8;i++){
        const x=s*(2.31+i*.49);
        box(stone,x,.28,1.86,.54,3.42-i*.39,1.88);
        box(chalk,x,3.61-i*.39,1.86,.56,.15,1.96);
      }
      shaft(trim,[s*2.12,4.56,2.79],[s*6.09,1.52,2.79],.125);
      for(const z of [6.46,14.72])streetTree(s*12.97,z,4.15);
    }
    box(stone,0,0,1.35,4.18,3.75,2.98);
    for(let i=-5;i<=5;i++)round(trim,i*.39,3.74,2.81,.091,.79,.091,5);
    box(trim,0,4.53,2.81,4.21,.17,.27);
    panel(ash,0,.77,2.87,1.72,2.02);
    panel(beams,0,.81,2.91,1.39,1.79);
    at(6.64,-16.15,-.04,stephansdom);
    streets([
      [-21.48,7.01,-21.14,-6.54,4.11,3,3],[-19.5,-12.68,-14.2,-18.67,3.81,2,3],
      [-13.49,-19.83,-2.74,-23.85,4.17,3,4],[-13.38,-13.28,-2.81,-13.44,3.81,3,3],
      [1.58,-23.2,11.85,-22.67,3.13,3,3],[17.06,-17.75,20.48,-12.62,3.85,2,3],
      [19.88,-6.63,20.1,7.55,3.27,3,3],[-18.32,13.03,-15.6,18.41,3.98,2,3],
      [18.06,13.23,15.93,18.29,3.69,2,3],[4.18,21.24,13.46,19.58,3.49,2,2],
      [-13.61,19.84,-4.69,22.13,4.13,2,2]
    ]);
    fringe(26.2);
  }

  // The common fort retains its six towers. The surrounding houses,
  // drawbridge, canal quays and cap mill give the district a Dutch setting.
  function turret(main,gate){
    const r=main?3.19:2.27,h=gate?14.17:main?16.67:10.67;
    const masonry=main?0xbc8e75:0xae735c;
    profile(0,0,0,r+.33,[[1.41,r+.28,ash],[.74,r,stone],[4.64,r,masonry],
      [.33,r+.074,ivory],[h-8.84,r-.08,masonry],[.44,r+.29,granite],
      [.39,r+.36,chalk],[.89,r+.31,masonry],[.25,r+.54,ash],[.34,r+.65,lead]],12);
    for(let i=0;i<12;i++)at(0,0,i*pi/6,()=>{
      const z=r*.966;
      box(chalk,0,h-1.61,z+.32,.37,.46,.32);
      if(i%2)panel(soot,0,h-1.51,z+.35,.35,.45);
      if(!main||i%3)lancet(0,h-5.91,z,.59,2.44);
      else clock(h-4.67,z+.067,1.12);
      if(!gate||i>1&&i<11)panel(iron,0,3.68,z+.023,.24,1.41);
    });
    if(gate){
      at(0,2.97,0,()=>{
        panel(shadow,0,.72,.1,2.86,3.36);
        panel(beams,0,.76,.17,2.54,3.34);
        arch(0,4.07,1.4,.47,masonry,chalk);
        for(const s of [-1,1])box(trim,s*1.54,.7,.11,.31,3.37,.29);
        for(let i=-4;i<=4;i++)panel(ash,i*.28,.89,.25,.079,3.17);
        for(const y of [1.2,3.61])panel(soot,0,y,.27,2.62,.25);
        box(ash,0,5.72,0,3.58,.32,.77);
      });
    }
    const H=main?6.14:4.51;
    profile(0,0,h,r+.66,[[.64,r+.09,lead],[H,r*.24,0x485b6c],[.16,r*.33,lead],
      [.27,r*.25,copper],[.79,.14,lead],[.31,.2,gold],[.55,.06,gold]],12);
    if(main)for(const a of faces)at(0,0,a,()=>{
      shaft(0x63757c,[0,h+.58,r+.03],[0,h+H+.52,r*.239],.112,.055);
    });
  }
  function castle(){
    const warm=0xb38772;
    box(granite,0,.02,0,17.82,1.42,9.21);
    box(warm,0,1.44,0,17.25,7.74,8.88);
    for(const y of [2.14,5.47,8.86])box(chalk,0,y,0,17.48,.29,9.07);
    box(ash,0,9.18,0,17.83,.28,9.31);
    gable(0x4f6071,9.46,17.87,9.41,4.08,3.19);
    for(const a of [0,pi])at(0,0,a,()=>{
      for(const s of [-1,1]){
        const x=s*4.83;
        bay(x,2.64,4.51,1.2,2.27);
        bay(x,5.99,4.51,1.2,2.33);
        box(brick,x,11.08,-.66,.93,3.28,.89);
        box(chalk,x,14.36,-.66,1.12,.26,1.09);
        at(s*8,4.13,0,()=>turret(false,false));
      }
      at(0,4.68,0,()=>turret(true,!a));
      at(0,0,quarter,()=>{
        for(const x of [-1.12,1.12])for(const y of [2.66,6.14])bay(x,y,8.66,1.15,2.12);
      });
    });
  }
  function mill(){
    profile(0,0,0,4.01,[[1.15,3.94,ash],[4.24,3.31,brick],[.72,3.27,stone],[.41,4.76,beams],
      [.22,4.81,trim],[6.43,2.32,0x465449],[.53,2.67,chalk],[1.72,2.04,soot],[1.03,.52,lead]],8);
    for(let i=0;i<8;i++)at(0,0,i*pi/4,()=>{
      shaft(oak,[0,3.79,3.48],[0,6.15,4.29],.21,.16);
      box(trim,0,7.52,4.31,3.63,.16,.18);
      for(const x of [-1.48,-.72,0,.72,1.48])box(oak,x,6.62,4.31,.11,1.03,.11);
      bay(0,1.53,3.54,1.1,2.21,i===0||i===4);
      panel(trim,0,9.63,2.69,.82,1.23);
      panel(shadow,0,9.76,2.72,.62,.96);
    });
    shaft(beams,[0,13.85,1.42],[0,13.53,5.57],.47,.42,8);
    // Sail coordinates rotate around the hub. The rake increases blade
    // clearance at the balcony and exposes the lattice from the reverse.
    for(const a of faces){
      const c=Math.cos(a+.58),s=Math.sin(a+.58);
      const blade=(x,y)=>[x*c+y*s,13.57+y*c-x*s,5.23-(y*c-x*s)*.12];
      const spar=(x,y,u,v,r,tone)=>shaft(tone,blade(x,y),blade(u,v),r,r,4);
      spar(0,0,0,10.71,.19,beams);
      spar(1.71,2.35,1.71,10.61,.069,oak);
      spar(.84,2.35,.84,10.61,.061,oak);
      for(let i=0;i<=10;i++)spar(-.25,2.35+i*.83,1.78,2.35+i*.83,.058,oak);
      const sail=(x,y)=>{const [X,Y,Z]=blade(x,y);return p(X,Y,Z+.074);};
      quad(trim,sail(.21,4.39),sail(1.59,5.11),sail(1.59,10.53),sail(.21,10.53));
    }
    shaft(brass,[0,13.53,5.46],[0,13.51,5.82],.49,.36,8);
  }
  function canal(len,width,branch=null){
    cap(0x47787c,rect(0,.58,0,len,width));
    for(let i=0;i<len*1.5;i++){
      cap(pick([0x558386,0x759596,0x406e75]),rect((random()-.5)*(len-2),.61,(random()-.5)*(width-.6),.31+random()*1.12,.14));
    }
    for(const s of [-1,1]){
      const z=(width*.5+.22)*s;
      const bank=(x,X)=>{
        box(granite,(x+X)/2,.08,z,X-x,.88,.58);
        box(stone,(x+X)/2,.96,z,X-x,.19,.69);
        for(let i=x+.64;i<X-.31;i+=3.13)round(beams,i,.53,z-.44*s,.16,.89,.14,5);
      };
      if(s===1&&branch){bank(-len/2,branch[0]);bank(branch[1],len/2);}
      else bank(-len/2,len/2);
    }
  }
  function drawbridge(){
    for(let i=-10;i<=10;i++)box(i%2?oak:0x956948,0,1.19,i*.43,4,.29,.41);
    for(const s of [-1,1]){
      const x=1.84*s;
      box(0xc9b798,x,.28,-2.39,.42,6.11,.48);
      box(0xc9b798,x,.28,2.76,.42,2.15,.49);
      box(ash,x,6.18,-2.39,.63,.33,.68);
      box(soot,x,6.49,-2.39,.74,.19,.77);
      box(0xdfd8be,x,2.38,0,.18,.18,8.98);
      shaft(trim,[x,5.87,-5.79],[x,6.77,2.71],.21,.19,4);
      shaft(iron,[x,6.73,2.65],[x,1.46,3.46],.068);
      shaft(beams,[x,1.21,-3.94],[x,4.66,-2.39],.16);
    }
    box(oak,0,5.92,-2.39,4.21,.36,.47);
    box(beams,0,5.42,-5.68,4.13,.77,.59);
  }
  function barge(){
    k.afloat(.58,[1,0,0],()=>{
      const hull=(y,d)=>[[-3,0],[-2,.78],[2,.78],[3,0],[2,-.78],[-2,-.78]].map(([x,z])=>p(x*d,y,z*d));
      link(beams,hull(.31,.87),hull(1.15,1));
      cap(oak,hull(1.15,1));
      cap(shadow,hull(1.17,.85));
      for(const x of [-1.81,-.86,.92,1.84])box(stone,x,1.17,0,.26,.1,1.45);
      box(brick,-.84,1.24,0,1.56,.59,1.12);
      box(soot,-.84,1.83,0,1.72,.11,1.31);
    });
  }
  function merchant(w,h,front){
    const stucco=pick([0x774838,0xb16a47,0x814433,0x99604e,0xbb9174]);
    box(granite,0,0,0,w,1.07,4.36);
    box(stucco,0,1,0,w,h-1,4.23);
    at(0,0,quarter,()=>gable(lead,h,4.31,w+.04,2.22));
    box(brick,0,h+1.36,-1.31,.64,1.65,.68);
    box(ash,0,h+3.01,-1.31,.77,.18,.82);
    for(const a of [0,pi])at(0,0,a,()=>{
      for(let j=0;j<3;j++)for(const s of [-1,1])bay(s*w*.24,1.17+j*(h-1)/3,2.15,w*.264,(h-1)*.232,s===1&&!j);
      box(trim,0,h-.2,2.14,w,.19,.26);
      // Segmented stone scroll or a stepped shoulder around the attic hoist.
      let y=h,prev=w;
      const curve=front?[.94,.91,.83,.63,.55,.54,.51,.46,.33,.13]:[.91,.91,.73,.73,.57,.57,.45,.45,.29,.29];
      for(const r of curve){
        const next=w*r,Y=y+.27;
        const upper=rect(0,Y,2.29,next,.31);
        link(stucco,rect(0,y,2.29,prev,.31),upper);
        for(const s of [-1,1]){
          const border=(w,y,offset)=>p(s*(w/2+offset),y,2.47);
          quad(ivory,border(prev,y,-.08),border(prev,y,.08),border(next,Y,.08),border(next,Y,-.08));
        }
        prev=next;y=Y;
      }
      box(trim,0,y,2.29,prev+.21,.19,.47);
      bay(0,h+.26,2.46,.78,1.16);
      box(oak,0,h+1.76,2.71,.16,.18,1.11);
    });
  }
  function amsterdam(){
    paving(26.2);
    avenue(-21,-15.61,16,-15.61);
    avenue(-6,-20,-6,22.24,3.84);
    avenue(-24,8.2,23,8.2);
    at(0,3.61,0,()=>canal(48,5.88,[3.63,9.69]));
    at(6.66,15.34,quarter,()=>canal(17.58,5.46));
    at(-6,3.61,0,drawbridge);
    at(3.62,3.42,.13,barge);
    at(-18.39,2.64,-.21,barge);
    at(6.35,14.52,quarter-.07,barge);
    at(-6,-7.55,0,castle);
    at(13.78,-6.44,-.33,mill);
    for(const s of [-1,1])at(s*14.11,11.92,s*(quarter-.077),()=>{
      for(let i=0;i<3;i++)at((i-1)*3.61,0,0,()=>{
        const h=6.38+random()*1.71;
        merchant(3.58,h,!!(i%2));
        if(i!==1)at(0,0,i?quarter:-quarter,()=>{
          for(const x of [-1.07,1.07])for(let j=0;j<3;j++)bay(x,1.16+j*(h-1)/3,1.82,.79,(h-1)*.221);
          box(trim,0,h-.19,1.89,4.27,.19,.27);
        });
      });
    });
    streets([
      [-20.82,-2.24,-19.02,-14.54,4.03,3,3],[-15.08,-17.44,-4.76,-21,3.56,3,3],
      [-3.4,-22.91,8.31,-22.76,4.34,3,4],[1.36,-17.39,14.78,-17.37,3.71,3,3],
      [19.81,-12.62,22.77,-1.31,3.77,3,4],[-3,10.64,-.28,21.74,3.86,3,3],
      [-11.17,20.16,-4.77,22.59,4.14,2,3],[17.22,16.71,21.52,8,3.94,2,3],
      [-21.58,8.46,-18.33,16.83,4.02,2,3]
    ]);
    for(const x of [-10.14,2.01,10.55])for(const z of [9.22,14.11,18.83])streetTree(x,z,3.71);
    fringe(26.1);
  }
  return {au:vienna,pu:berlin,common:amsterdam};
};
