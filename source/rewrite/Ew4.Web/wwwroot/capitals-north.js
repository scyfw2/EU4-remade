'use strict';
// Three waterfront and civic quarters. All frontages are modelled on both
// sides: the camera can orbit a town or see it from an adjacent harbour.
window.GloryNorth=function(k){
  const {pi,quarter,stone,chalk,ash,oak,shade,pane,brass,iron,random,
    p,at,tri,quad,rect,cap,link,box,round,panel,gable,line,avenue,paving,
    streetTree,terrace,arch}=k;
  const honey=0xd4b17c, pale=0xf1d8a6, buff=0xb19c7f, soot=0x49454a;
  const lead=0x435163, leadCap=0x68737b, copper=0x407066, jade=0x609889;
  const glass=0x2a3944, white=0xfff8e8, marble=0xe6e0d3, pewter=0x989b97;
  const both=[-1,1],faces=[0,quarter,pi,-quarter];
  function lawn(c,x,z,w,d,y=.54){cap(c,rect(x,y,z,w,d));}
  function path(x,z,u,v,w=1.4,c=0xd9c8aa){
    line(x,z,u,v,l=>lawn(c,0,0,l,w,.58+.012*random()));
  }
  function trees(x,z,u,v,n,h){
    for(let i=0;i<n;i++){
      const a=(i+.5)/n;
      streetTree(x+a*(u-x),z+a*(v-z),h*(.87+.26*random()));
    }
  }
  function hip(x,z,w,d,y,rise,c){
    at(x,z,0,()=>gable(c,y,w,d,rise,Math.min(.35*w,.43*d)));
    box(c,x,y+rise-.08,z,w-2*Math.min(.35*w,.43*d)+.26,.19,.28);
  }
  function needle(x,z,w,y,h,c,finial=true){
    const a=rect(x,y,z,w,w),b=rect(x,y+h*.22,z,w*.69,w*.69);
    link(c,a,b);
    const tip=p(x,y+h,z);
    for(let i=0;i<4;i++)tri(c,b[i],b[(i+1)%4],tip);
    if(finial)round(brass,x,y+h*.91,z,.092,.39,0,5);
  }
  // A pointed tracery window with a narrow mullion and stone drip mould.
  function lancet(x,y,z,w,h,c){
    const bottom=h-w*.55;
    panel(glass,x,y,z,w,bottom);
    tri(glass,p(x-w/2,y+bottom,z),p(x+w/2,y+bottom,z),p(x,y+h,z));
    panel(c,x,y,z+.016,w*.096,h*.86);
    panel(c,x,y+h*.53,z+.025,w,.10);
    panel(c,x,y-.08,z+.034,w*1.17,.10);
  }
  function dial(y,z,r){
    function disc(c,r,d,segments=24){
      const center=p(0,y,z+d);
      const edge=a=>p(r*Math.cos(a),y+r*Math.sin(a),z+d);
      for(let i=0;i<segments;i++)tri(c,center,edge(i*2*pi/segments),edge((i+1)*2*pi/segments));
    }
    function stroke(a,begin,end,w,d,c){
      const v=(l,b)=>p(Math.sin(a)*l+Math.cos(a)*b,y+Math.cos(a)*l-Math.sin(a)*b,z+d);
      quad(c,v(begin,-w),v(begin,w),v(end,w),v(end,-w));
    }
    disc(iron,r*1.10,.04);disc(brass,r*1.035,.065);disc(white,r*.934,.094);
    for(let i=0;i<12;i++)stroke(i*pi/6,.68*r,.91*r,.053*r,.112,iron);
    stroke(-pi/3,0,.56*r,.068*r,.13,iron);
    stroke(pi/3,-.13*r,.78*r,.048*r,.14,iron);
    disc(0x342416,r*.12,.16,8);
  }
  function stairs(x,z,w,h,n,depth){
    for(let i=0;i<n;i++)box(i%2?marble:stone,x,.26,z-i*depth,w-i*.12,.34+h*(i+1)/n,depth+.02);
  }
  function pillar(x,z,r,base,h){
    box(marble,x,base,z,r*2.52,.21,r*2.52);
    round(white,x,base+.21,z,r,h-.56,.86*r,8);
    round(marble,x,base+h-.35,z,r*1.07,.19,r*1.36,8);
    box(white,x,base+h-.16,z,r*2.68,.16,r*2.68);
  }
  // A drum surrounded by a peristyle. Ribbed lead in London and white
  // fluted iron in Washington give the two rotundas distinct silhouettes.
  function dome(y,us){
    const roof=us?0xe7e3d9:0x5c6876,edge=us?white:0x979b9e;
    round(pewter,0,y,0,4.66,.39,4.75,24);
    round(marble,0,y+.39,0,4.69,.33,4.69,24);
    round(0x484b4a,0,y+.72,0,3.70,3.71,3.70,24);
    for(let i=0;i<24;i++)at(0,0,i*pi/12,()=>{
      round(white,0,y+.72,4.04,.25,3.71,.205,6);
      box(marble,0,y+4.11,4.04,.55,.32,.55);
      if(i%2===0)panel(0xc5bfad,.49,y+.83,3.69,.59,3.02);
    });
    round(pewter,0,y+4.43,0,4.38,.27,4.64,24);
    round(white,0,y+4.70,0,4.69,.32,4.69,24);
    round(marble,0,y+5.02,0,4.29,1.29,4.29,24);
    for(let i=0;i<24;i++)at(0,0,i*pi/12,()=>panel(pane,0,y+5.25,4.30,.51,.70));
    round(roof,0,y+6.31,0,4.49,.29,4.49,24);
    const bands=us?[[4.28,6.6],[4.13,8],[3.51,9.66],[2.51,10.89],[1.12,11.79]]:
      [[4.33,6.6],[4.05,8.11],[3.44,9.28],[2.42,10.13],[1.12,10.78]];
    for(let j=1;j<bands.length;j++){
      const [r,a]=bands[j-1],[s,b]=bands[j];
      round(roof,0,y+a,0,r,b-a,s,24);
      for(let i=0;i<16;i++)at(0,0,i*pi/8,()=>{
        quad(edge,p(-.085,y+a,r+.045),p(.085,y+a,r+.045),
          p(.061,y+b,s+.045),p(-.061,y+b,s+.045));
      });
    }
    const top=y+bands.at(-1)[1];
    round(edge,0,top,0,1.23,.38,1.23,12);
    round(glass,0,top+.38,0,.75,1.63,.75);
    for(let j=0;j<8;j++)at(0,0,j*quarter/2,()=>box(marble,0,top+.38,.79,.24,1.63,.31));
    round(roof,0,top+2.01,0,1.02,.59,.39);
    round(us?0x655846:brass,0,top+2.60,0,.23,1.6,.08,6);
    if(!us)box(brass,0,top+3.36,0,1.04,.16,.19);
    else round(0x514e40,0,top+2.88,0,.30,.9,.38,6);
  }

  function gothicHall(x,z,w,d,h,rise,wall,trim,roof,bays,levels=2){
    at(x,z,0,()=>{
      box(ash,0,.1,0,w+.56,1.32,d+.56);
      box(wall,0,1.32,0,w,h-1.32,d);
      box(trim,0,1.24,0,w+.49,.36,d+.49);
      box(trim,0,h-.38,0,w+.43,.38,d+.43);
      hip(0,0,w+.4,d+.39,h,rise,roof);
      for(const a of faces)at(0,0,a,()=>{
        const side=Math.abs(a)===quarter;
        const depth=(side?w:d)/2, n=side?Math.round(d/2):bays;
        const step=(side?d:w)/n;
        for(let j=0;j<n;j++){
          const x=(j+.5-n/2)*step,dy=(h-2)/levels;
          for(let i=0;i<levels;i++)lancet(x,1.92+i*dy,depth+.025,.57*step,dy-.39,trim);
          if(!side||j){
            const u=x-step/2;
            box(wall,u,1.4,depth,.38,h-1.08,.48);
            box(trim,u,h+.29,depth,.43,.23,.51);
            needle(u,depth,.42,h+.52,.92,trim,false);
          }
        }
      });
    });
  }
  function clockTower(top,w,wall,trim,roof){
    const center=top-w*.55;
    box(wall,0,.38,0,w,top-.38,w);
    for(const y of [1.4,top-w,top-w-1.85,top-.37])
      box(trim,0,y,0,w+.51,.38,w+.51);
    for(const a of faces)at(0,0,a,()=>{
      const z=w/2;
      box(trim,z-.16,1.42,z-.15,.57,top-1.18,.59);
      needle(z-.16,z-.15,.54,top+.21,2.22,roof);
      for(const s of [-1,0,1]){
        lancet(s*w*.197,3.32,z+.024,.15*w,top-w-5.74,trim);
        panel(shade,s*w*.25,top-w-1.29,z+.044,.17*w,1.02);
      }
      dial(center,z,w*.342);
    });
  }
  function london(){
    paving(23);
    // Embanked Thames, the Westminster arches and the steamer landing.
    const water=0x486f7e;
    const banks=[[-25,6,9],[-16,5.6,12.2],[8,6.1,13],[19,6.1,12.1],[24,7,9.3]];
    for(let i=1;i<banks.length;i++){
      const [x,a,b]=banks[i-1],[u,c,d]=banks[i];
      quad(water,p(x,.57,b),p(u,.57,d),p(u,.57,c),p(x,.57,a));
      for(const [z,v] of [[a,c],[b,d]])line(x,z,u,v,l=>{
        box(ash,0,.14,0,l+.12,.81,.63);
        box(stone,0,.95,0,l+.12,.26,.77);
      });
    }
    for(let i=0;i<31;i++)lawn(0x6893a2,-21+42*random(),7.2+2.85*random(),.36+1.58*random(),.085,.61);
    at(15.6,9.3,quarter,()=>{
      for(const x of [-2.38,0,2.38])arch(x,.75,.99,3.05,0x49665b,0x8fa494);
      for(const x of [-3.57,-1.19,1.19,3.57]){
        box(stone,x,.08,0,.46,1.84,3.36);
        for(const s of both){
          round(buff,x,.04,s*1.64,.36,1.88,.24,6);
          box(iron,x,1.93,s*1.52,.14,1.15,.14);
          round(brass,x,3.08,s*1.52,.21,.39,.15,6);
        }
      }
      box(buff,0,1.91,0,7.63,.29,3.3);
      for(const s of both){
        box(0x49665b,0,2.19,s*1.52,7.61,.31,.18);
        for(let i=0;i<4;i++)box(stone,s*(3.99+.47*i),.1,0,.48,1.83-i*.34,3.2);
      }
    });
    at(-8,8.71,.05,()=>{
      box(oak,0,.43,0,5.7,.73,1.47);
      box(soot,0,.97,0,5.81,.23,1.55);
      box(chalk,-.38,1.18,0,2.67,.46,1.1);
      round(soot,.22,1.64,0,.22,.99,.19);
      for(const s of both)tri(oak,p(2.91*s,1.17,-.75),p(2.91*s,1.17,.75),p(3.7*s,1.17,0));
    });
    // The river facade. The broad, castellated Victoria Tower deliberately
    // contrasts with the tall, narrow clock and the openwork central spire.
    avenue(-17,4.36,13.7,4.36,2.54);
    gothicHall(0,-1.18,23.6,7.25,8.83,2.27,honey,pale,lead,13);
    at(11.82,.14,0,()=>{
      clockTower(19.5,4.29,honey,pale,lead);
      box(lead,0,19.52,0,4.71,.32,4.71);
      link(lead,rect(0,19.83,0,4.65,4.65),rect(0,22.15,0,2.63,2.63));
      box(brass,0,22.14,0,2.82,.29,2.82);
      box(honey,0,22.4,0,2.42,1.08,2.42);
      for(const a of faces)at(0,0,a,()=>{for(const s of [-1,0,1])panel(iron,s*.62,22.47,1.25,.32,.88);});
      needle(0,0,2.83,23.47,4.16,lead);
      round(brass,0,27.35,0,.14,1.09,0);
    });
    at(-12.52,-.72,0,()=>{
      box(honey,0,.15,0,5.62,14,5.62);
      for(const y of [1.27,6.28,11.22,13.73])box(pale,0,y,0,6.05,.47,6.05);
      for(const a of faces)at(0,0,a,()=>{
        box(pale,2.64,1.3,2.64,.69,13.96,.69);
        needle(2.64,2.64,.7,15.22,1.51,honey);
        for(let j=-2;j<=2;j++){
          for(const y of [1.99,7.03,11.78])lancet(j*.87,y,2.85,.63,y>11?1.57:3.89,pale);
          box(honey,j*.93,14.2,2.74,.56,.51,.43);
        }
      });
      hip(0,0,5.64,5.64,14.2,1.29,leadCap);
    });
    box(honey,-1,8.33,-1,3.63,3.73,3.63);
    needle(-1,-1,3.68,12.06,5.95,lead);
    for(const x of [-6.63,4.76])gothicHall(x,2.12,3.47,2.38,9.73,1.77,honey,pale,lead,2);
    // St Paul's and the fan of lanes behind Ludgate Hill.
    at(-6.23,-11.57,-.05,()=>{
      box(chalk,0,.13,0,13.67,7.17,7.4);
      box(marble,0,7.29,0,13.96,.47,7.79);
      box(chalk,0,.15,0,8.1,7.76,9.19);
      for(const s of both){
        at(0,0,s===1?0:pi,()=>{
          for(let j=-5;j<=5;j++)lancet(j*1.15,2,Math.abs(j)<4?4.63:3.74,.67,4.51,white);
        });
        at(6.88*s,0,s*quarter,()=>{
          box(marble,0,7.08,.52,7.94,.69,1.36);
          for(let j=0;j<6;j++)pillar((j-2.5)*1.31,.82,.33,.37,6.74);
        });
      }
      dome(7.89,false);
    });
    terrace(-12,-20,6,-20,3.83,5,3);
    terrace(8,-18.5,21,-8.46,4.25,4,3);
    terrace(19.71,-6.25,19.71,3.09,4.18,2,3);
    terrace(3,-9,13.41,-9,4.32,3,2);
    terrace(-19.73,-12.12,-19.73,2.1,4.04,4,3);
    terrace(-19,14.91,-4.51,16.29,3.75,4,2);
    terrace(-11.69,20.64,9.93,20.64,4.13,5,2);
    terrace(2,15.91,11.59,15.91,3.33,3,2);
    trees(-17,4,-7,4,4,3.11);trees(-2,14.65,1,14.65,2,3.44);
    trees(-23,-6,-23,4,4,4.27);trees(13,17,18,16,2,3.35);
    trees(-22.89,10.85,-20.61,14.55,3,3.84);
    trees(19.55,3.19,24.65,6.23,3,3.77);
    trees(21.53,11.35,18.46,15.6,3,4.16);
    trees(1.11,-15.84,8.83,-15.57,3,3.72);
  }

  function ottawa(){
    paving(23);
    const sandstone=0xb79e79,trim=0xe1cfab,wall=0x978770;
    // The stepped locks of the Rideau run down the east escarpment.
    at(15.53,0,-.054,()=>{
      for(let i=0;i<5;i++){
        const z=(i-2)*7.19,h=.55+i*.17;
        box(0x4f8081,0,.11,z,3.62,h,7.2);
        for(const s of both){
          box(wall,2.04*s,0,z,.61,h+.51,7.2);
          box(chalk,2.04*s,h+.49,z,.69,.14,7.21);
          line(1.83*s,z-3.59,0,z-3.07,l=>box(oak,0,h-.14,0,l,.71,.24));
        }
        if(i===1||i===3){
          box(stone,0,h+.66,z-.6,7.18,.32,2.39);
          for(const s of both){
            box(iron,0,h+1.31,z-.6+1.02*s,6.89,.1,.1);
            for(let j=-3;j<=3;j++)box(iron,j,h+.96,z-.6+1.02*s,.12,.36,.12);
            for(let j=0;j<3;j++)box(stone,s*(3.73+j*.35),.16,z-.6,.38,(h+.82)*(1-j*.23),2.42);
          }
        }
      }
    });
    // Ground plan of the Hill. The two side blocks frame the forecourt.
    lawn(0x758441,-2.45,9.33,17.32,15.71);
    path(-2.45,-1,-2.45,21,2.29);
    path(-10.98,6.18,6.38,6.18,1.36);
    path(-11,15.77,6.42,15.77,1.37);
    for(const x of [-9.61,4.71])path(x,3,x,17.67);
    round(stone,-2.45,.57,12.06,2.37,.13,2.37,16);
    round(ash,-2.45,.7,12.06,1.87,.26,1.87,16);
    round(0x5b878d,-2.45,.96,12.06,1.57,.09,1.57,16);
    round(brass,-2.45,1,12.06,.33,.64,.58);
    gothicHall(-2.45,-3.36,24.41,6.88,8.94,3.01,sandstone,trim,copper,15);
    // Peace Tower, a peaked open belfry over four clock faces.
    at(-2.45,1.04,0,()=>{
      clockTower(18,5.15,sandstone,trim,copper);
      box(copper,0,18,0,5.79,.33,5.79);
      for(const a of faces)at(0,0,a,()=>{
        link(jade,rect(0,18.34,2.57,2.39,.69),rect(0,20.07,1.91,.07,.24));
        lancet(0,18.36,2.94,.91,1.21,wall);
      });
      needle(0,0,5.68,18.31,7.79,copper);
      if(!window.GloryCityFlags){
        round(iron,0,25.7,0,.077,2.89,.06,5);
        panel(0xb0432c,1.33,27.17,0,2.62,1.36);
        for(const s of both){
          panel(white,1.33,27.17,s*.021,1.26,1.36);
          for(const a of [0,pi/3,-pi/3]){
            const tip=p(1.33+.52*Math.sin(a),27.76+.58*Math.cos(a),s*.047);
            tri(0xb0432c,p(1.11,27.65,s*.047),p(1.55,27.65,s*.047),tip);
          }
          panel(0xb0432c,1.33,27.4,s*.048,.082,.29);
        }
      }
      box(wall,0,.37,2.62,4.75,5.01,.95);
      lancet(0,1.03,3.12,3.11,4.15,trim);
      for(const s of both){
        box(trim,s*1.74,.94,3.12,.26,2.74,.32);
        quad(trim,p(1.91*s,3.68,3.17),p(1.63*s,3.68,3.17),
          p(0,5.29,3.17),p(0,5.58,3.17));
        for(let j=0;j<3;j++){
          const x=s*(4.37+j*1.89);
          at(x,-1.51,0,()=>{
            box(trim,0,9,0,1.12,.99,1.58);
            lancet(0,9.02,.813,.63,.97,trim);
            needle(0,0,1.33,9.99,1.42,jade,false);
          });
        }
      }
      stairs(0,5.04,4.86,.49,3,.36);
    });
    for(const s of both){
      const x=-2.45+12.08*s;
      at(x,-3.38,0,()=>{
        box(sandstone,0,.48,0,4.69,10.23,5.97);
        box(trim,0,10.69,0,4.96,.46,6.31);
        for(const a of faces)at(0,0,a,()=>{
          const side=Math.abs(a)===quarter;
          for(let j=-1;j<=1;j++)for(const y of [2,6.67])
            lancet(j*1.22,y,side?2.38:3.02,.84,3.48,trim);
          round(trim,2.26,1,2.87,.39,10.61,.38);
          round(copper,2.26,11.61,2.87,.49,1.6,0);
        });
        link(copper,rect(0,11.15,0,4.99,6.3),rect(0,14.77,0,1.43,2.35));
        box(jade,0,14.76,0,1.48,.22,2.42);
        needle(0,0,1.42,14.98,1.84,copper);
      });
      at(x,7.05,quarter,()=>gothicHall(0,0,12.44,4.35,6.83,2.53,wall,trim,copper,7));
      at(x,12.76,0,()=>{
        const h=s<0?11.87:9.81;
        round(sandstone,0,.31,0,2.77,h,2.77);
        round(trim,0,h,0,2.85,.56,2.91);
        for(let j=0;j<8;j++)at(0,0,j*pi/4,()=>{
          lancet(0,1.91,2.59,1.25,3.27,trim);
          lancet(0,h-3.67,2.59,1.25,3.14,trim);
          box(trim,1.01,.59,2.52,.27,h,.39);
        });
        round(copper,0,h+.55,0,3.01,1.04,2.21);
        round(jade,0,h+1.59,0,2.21,3.46,0);
        round(brass,0,h+4.95,0,.11,.82,0);
      });
    }
    // Library: three stacked octagonal volumes, flying buttresses and a
    // lantern above the copper roof. Only the passage touches Centre Block.
    at(-6.66,-13.01,0,()=>{
      box(wall,0,.4,5.09,3.52,5.21,3.26);
      hip(0,5,3.71,3.58,5.61,1.36,copper);
      round(wall,0,.24,0,5.46,1.75,5.46,12);
      round(sandstone,0,1.99,0,5.11,6.38,5.11,12);
      round(trim,0,8.37,0,5.23,.41,5.44,12);
      round(copper,0,8.78,0,5.46,2.77,3.31,12);
      round(sandstone,0,11.55,0,3.31,2.36,3.31,12);
      round(jade,0,13.91,0,3.59,2.65,1.58,12);
      for(let j=0;j<12;j++)at(0,0,j*pi/6,()=>{
        lancet(0,2.32,4.97,1.62,5.51,trim);
        lancet(0,11.68,3.23,.98,2.09,trim);
        at(0,0,pi/12,()=>{
          box(trim,0,.54,5.13,.45,8.26,1.09);
          needle(0,5.13,.68,8.8,2.55,copper);
          link(trim,rect(0,8.72,5,.37,.57),rect(0,12,3.23,.32,.41));
        });
      });
      round(trim,0,16.56,0,1.48,1.17,1.48);
      round(copper,0,17.73,0,1.77,3.91,0);
      round(brass,0,21.57,0,.14,.85,0);
    });
    terrace(-11,-21.73,6,-21.73,3.99,4,2);
    terrace(1.25,-12.74,10.65,-12.74,4.31,3,3);
    terrace(-21.34,-9.3,-21.34,7.85,4.18,4,3);
    terrace(22.03,-11.36,22.03,11.6,3.94,5,2);
    terrace(-14.08,19.15,-5.41,19.15,3.87,2,2);
    terrace(.59,20.33,12.62,20.33,4.14,3,2);
    for(const x of [-11.35,6.45])trees(x,3.1,x,16.82,5,3.36);
    trees(-18.73,-9.8,-13.77,-17.07,4,5.13);
    trees(10.73,-17.71,2.13,-17.71,4,3.66);
    trees(-3.91,22.98,-.39,22.98,2,4.07);
    trees(-19.97,8.91,-19.97,14.61,3,4.13);
  }

  function washington(){
    paving(22.6);
    const lawnGreen=0x698445, hedge=0x455a30, aqua=0x59939b;
    function pediment(w,d,y,h){
      const v=(x,u,z)=>p(x*w,y+h*u,.5*d*z);
      for(const s of both){
        tri(marble,v(-.5,0,s),v(.5,0,s),v(0,1,s));
        tri(white,v(-.42,.13,1.02*s),v(.42,.13,1.02*s),v(0,.88,1.02*s));
        quad(pewter,v(.52*s,0,-1.05),v(.52*s,0,1.05),v(0,1,1.05),v(0,1,-1.05));
      }
      box(white,0,y-.21,0,w+.22,.28,d+.1);
    }
    function sash(x,y,z,h,w=.77){
      panel(0x7e827f,x,y-.1,z,w+.22,h+.24);
      panel(glass,x,y,z+.028,w,h);
      panel(chalk,x,y,z+.046,.092,h);
      panel(chalk,x,y+.51*h,z+.05,w,.08);
      box(white,x,y-.24,z,w+.48,.16,.31);
      box(marble,x,y+h+.11,z,w+.39,.17,.29);
    }
    function oval(x,z,w,d,y,c){
      const v=a=>p(x+w*Math.sin(a),y,z+d*Math.cos(a));
      cap(c,Array.from({length:36},(_,i)=>v(i*pi/18)));
    }
    // The ellipse and radial avenues, wrapped by low townhouses so the
    // Executive Mansion stays visible from the player's usual direction.
    at(-3.97,0,0,()=>{
      lawn(lawnGreen,0,10.21,23.21,15.45);
      oval(0,13,11.58,7.44,.59,hedge);
      oval(0,13,11.11,7.12,.62,0xd7cbb1);
      oval(0,13,9.59,5.89,.64,lawnGreen);
      oval(0,13,3.61,2.52,.67,0x87a453);
      for(const s of both){
        avenue(9*s,12,15*s,14.89);
        avenue(9*s,13,13.1*s,8.61);
        trees(10.76*s,5.61,10.76*s,11.54,3,3.38);
        trees(8.64*s,16.13,4.33*s,18.76,3,3.81);
      }
      round(marble,0,.68,13,2.19,.31,2.27,24);
      round(aqua,0,.99,13,1.97,.11,1.97,24);
      round(white,0,1.08,13,.49,1.06,.24);
      round(marble,0,2.14,13,.27,.43,1.07,12);
      round(0xbcd7d5,0,2.57,13,.34,1.15,.08);
      // On the south side the columns follow the curved portico; on the
      // north they form a rectangular carriage porch with a pediment.
      box(stone,0,.17,0,17.41,1.87,8.91);
      box(white,0,1.97,0,17,7.16,8.47);
      box(marble,0,1.85,0,17.41,.43,8.91);
      box(marble,0,5.71,0,17.17,.22,8.62);
      box(pewter,0,8.89,0,17.63,.24,8.91);
      box(white,0,9.13,0,17.97,.36,9.19);
      hip(0,0,17.1,8.58,9.49,1.26,0x858b8c);
      for(const yaw of faces)at(0,0,yaw,()=>{
        const end=Math.abs(yaw)===quarter,n=end?5:11;
        const z=end?8.53:4.25,width=end?8.47:17;
        for(let i=0;i<n;i++){
          const x=width*((i+.5)/n-.5);
          if(yaw!==0||Math.abs(x)>3.15){
            sash(x,2.95,z,1.99);sash(x,6.47,z,1.67);
            panel(shade,x,.79,z+.24,.77,.66);
            if(!end&&Math.abs(x)>4)
              tri(marble,p(x-.67,5.23,z+.14),p(x+.67,5.23,z+.14),p(x,5.63,z+.14));
          }
        }
        for(let i=0;i<2*n;i++)
          box(marble,width*((i+.5)/(2*n)-.5),9.49,z,.23,.64,.29);
        box(white,0,10.09,z,width+.37,.16,.38);
      });
      for(const s of both){
        for(const z of [-2.41,2.41]){
          box(marble,s*5.64,9.73,z,.87,1.79,1.09);
          box(white,s*5.64,11.51,z,1.06,.35,1.25);
        }
        box(marble,s*11.81,.29,0,6.64,.71,3.14);
        box(marble,s*11.81,3.56,0,6.64,.47,3.14);
        box(pewter,s*11.81,4.02,0,6.39,.13,2.83);
        for(let i=0;i<5;i++)for(const z of [-1.26,1.26])
          round(white,s*(9.47+1.27*i),.99,z,.189,2.58,.175,6);
      }
      round(white,0,.63,3.83,3.11,8.58,3.11,20);
      round(marble,0,1.65,3.83,4.71,.61,4.71,24);
      round(stone,0,.38,3.83,4.52,1.27,4.52,24);
      round(white,0,9.24,3.83,4.65,.57,4.65,24);
      round(pewter,0,9.81,3.83,4.42,.18,4.42,24);
      round(marble,0,9.99,3.83,4.62,.18,4.62,24);
      for(let j=-10;j<=10;j++)at(0,3.83,j*pi/20,()=>{
        box(white,0,10.17,4.44,.19,.55,.22);
        box(white,0,10.71,4.44,.77,.14,.29);
      });
      for(let j=0;j<6;j++)at(0,3.83,(j-2.5)*pi/6,()=>pillar(0,4.14,.31,2.26,7.01));
      for(let j=-3;j<=3;j++)at(0,3.83,j*pi/8,()=>{
        sash(0,2.95,3.15,2,.67);sash(0,6.47,3.15,1.62,.67);
      });
      for(const s of both)at(4.29*s,6.41,s*quarter,()=>stairs(0,1.92,2.47,1.65,6,.35));
      at(0,-5.43,pi,()=>{
        box(marble,0,.36,0,8.61,1.88,3.31);
        box(white,0,8.96,0,8.91,.71,3.5);
        for(let j=0;j<6;j++)pillar((j-2.5)*1.48,1.23,.31,2.24,6.75);
        pediment(8.84,3.61,9.67,1.92);
        stairs(0,3.46,8.63,1.66,5,.41);
      });
    });
    // Capitol Hill. The east and west porticos frame the rotunda from
    // either approach. Grey recessed bays break up the long wing facades.
    at(7.74,-14.51,-.085,()=>{
      box(stone,0,.12,0,21.14,2.12,8.97);
      box(marble,0,2.23,0,20.61,5.61,8.29);
      box(pewter,0,7.82,0,20.75,.35,8.53);
      box(white,0,8.16,0,21.03,.48,8.83);
      for(const s of both){
        hip(s*7.66,0,5.08,8.44,8.64,.71,leadCap);
        at(0,0,s===1?0:pi,()=>{
          for(const u of both){
            panel(pewter,u*7.68,2.23,4.18,4.86,5.59);
            for(let j=0;j<3;j++){
              sash(u*(6+j*1.67),3.36,4.22,2.95);
              pillar(u*(6.75+j*1.56),4.53,.23,2.24,5.58);
            }
          }
          box(marble,0,.23,4.52,10.07,2.05,3.29);
          box(white,0,7.78,4.81,10.41,.54,2.98);
          for(let j=0;j<8;j++)pillar((j-3.5)*1.32,5.74,.31,2.28,5.54);
          stairs(0,8.4,10.93,1.67,6,.41);
          at(0,5.28,0,()=>pediment(10.53,2.26,8.32,1.57));
        });
        at(s*10.37,0,s*quarter,()=>{
          for(let j=-2;j<=2;j++)sash(j*1.49,3.26,0,3.41);
        });
      }
      dome(8.64,true);
    });
    terrace(-16.41,-12.75,-7.61,-19.93,4.33,3,3);
    terrace(-22.15,-9.9,-22.15,5.34,4.19,4,2);
    terrace(-20.27,7.94,-16.35,16.29,3.86,2,2);
    terrace(-12.47,22.28,-2.84,22.28,3.65,3,2);
    terrace(2.82,21.32,12.72,17.46,4.01,3,2);
    terrace(12.64,14.23,18.89,4.66,3.8,3,2);
    terrace(20.76,1.31,20.76,-10.76,4.87,3,3);
    trees(-15.74,-6.31,-9.13,-6.31,3,4.04);
    trees(13.35,-4.51,13.35,5.79,4,4.51);
    trees(-18.67,2.57,-13.91,8.58,3,4.21);
    trees(-3.23,-22.83,8.31,-23.35,5,4.47);
    trees(7.63,15.11,10.83,11.19,3,4.12);
  }

  return {gb:london,ca:ottawa,us:washington};
};
