'use strict';
// Each quarter is laid out in map units, with the main processional street
// running towards +Z. Keep the parade ground and the flag decks clear.
window.GloryOrient=function(k){
  const {pi,quarter,ash,shade,beams,oak,brass,stone,chalk,iron,
    random,pick,p,at,tri,quad,cap,rect,link,box,round,panel,gable,line,avenue,paving}=k;
  const signs=[-1,1];
  const cinnabar=0xb93522,oxblood=0x79241e,marble=0xf0e4cf,plaster=0xeee1ca,
    blue=0x374453,jade=0x27675b,bronze=0x38635c,ink=0x242a35,
    sandstone=0xbfab97;
  // Field, ridge, underside, fascia, doors, beams and lattice.
  const imperial=[0xe7a230,0xffce57,0x753121,0x226259,cinnabar,0x156060,0x622626];
  const joseon=[0x465664,0x90908a,0x5b2b22,0x6a9d77,0x9d3123,0x226653,0x41332c];
  const temple=[0x454752,0x787e7b,0x3f2d28,0x8d3122,0xb4432a,0x4b342c,0x302421];
  const castle=[0x354543,0x729189,0x2f312f,0xded6be,plaster,0x55453c,0x29262a];
  const guild=[0x526272,0x747f81,0x4a3028,0x97714c,0x69442e,0x553a2b,0x2f2726];
  function horizontal(tone,x,y,z,w,d){cap(tone,rect(x,y,z,w,d));}
  function court(z,depth,width){
    box(ash,0,-.14,z,width,.655,depth);
    horizontal(0xc4b498,0,.53,z,width-.32,depth-.32);
    for(let i=-3;i<=3;i++)
      horizontal(i%2?0xcfc0a8:0xd8cbb7,i*1.28,.55,z,1.22,depth-.38);
    for(let i=-2;i<=2;i++)horizontal(0xb8ac96,0,.56,z+i*depth/6,width-.42,.057);
  }
  function base(y,w,d,h,color,top=stone){
    link(color,rect(0,y,0,w,d),rect(0,y+h,0,w-h*.34,d-h*.34));
    box(top,0,y+h-.055,0,w-h*.34+.24,.21,d-h*.34+.24);
  }
  function railing(x,z,u,v,y,paint,h=1){
    line(x,z,u,v,len=>{
      box(paint,0,y+.68*h,0,len,.15*h,.16*h);
      box(paint,0,y+.29*h,0,len,.095*h,.13*h);
      const n=Math.ceil(len/(1.47*h));
      for(let j=0;j<=n;j++)box(paint,len*(j/n-.5),y,0,.18*h,h,.18*h);
    });
  }
  function stair(x,z,y,w,rise,n){
    for(let i=0;i<n;i++)box(i%2?marble:0xd7cbb8,x,y,z+(n-i-.5)*.39,w,rise*(i+1)/n,.396);
  }
  // Four connected tile skirts. The outer edge scoops up at the corners,
  // whereas the upper courses steepen towards a straight, capped ridge.
  function roof(y,w,d,h,style,flare=.75,bays=8,ridge=w-d*.73){
    const [tile,crest,soffit,band]=style;
    const rim=Math.min(flare,h*.54);
    const point=(s,t,u,v)=>{
      const side=(1-t),dx=(w*side+ridge*t)/2,dz=d*side*.5+.038*t;
      const lift=rim*Math.pow(Math.abs(u*v),3.4)*side**3;
      return p(s*u*dx,y+h*(.33*t+.67*t*t)+lift,s*v*dz);
    };
    const ring=t=>{
      const arr=[];
      for(const s of [1,-1]){
        for(let i=0;i<bays;i++)arr.push(point(s,t,2*i/bays-1,1));
        for(let i=0;i<4;i++)arr.push(point(s,t,1,1-i*.5));
      }
      return arr;
    };
    const lower=(row,a)=>row.map(([x,yy,z])=>[x,yy-a,z]);
    let prev=ring(0);
    link(soffit,lower(prev,.26),lower(prev,.095));
    link(band,lower(prev,.095),prev);
    const under=p(0,y-.16,0);
    for(let i=0;i<prev.length;i++){
      const a=prev[i],b=prev[(i+1)%prev.length];
      tri(soffit,under,[b[0],b[1]-.26,b[2]],[a[0],a[1]-.26,a[2]]);
    }
    for(const t of [.24,.58,1]){
      const next=ring(t);
      link(tile,prev,next);
      // Trace thin glazed tile ribs on the actual facets. Keeping the
      // two ends on the same facets avoids a detached rail above the curve.
      const add=(a,b,q)=>[a[0]+q*(b[0]-a[0]),a[1]+q*(b[1]-a[1])+.026,a[2]+q*(b[2]-a[2])];
      const pigment=style===imperial?0xefb53e:style===joseon?0x61727b:style===castle?0x486460:0x585962;
      for(const start of [0,bays+4])for(let i=start;i<start+bays;i++){
        for(const r of [.24,.71]){
          const a=prev[i],b=prev[i+1],c=next[i+1],d=next[i];
          const q=r+.059;
          // The diagonal in link() runs from a to c.
          quad(pigment,add(a,b,r),add(a,b,q),add(a,c,q),add(a,c,r));
          quad(pigment,add(a,c,r),add(a,c,q),add(d,c,q),add(d,c,r));
        }
      }

      for(const i of [0,bays,bays+4,2*bays+4]){
        const strip=(row,dir)=>{
          const a=row[i],b=row[(i+dir+row.length)%row.length];
          return [a[0]+(b[0]-a[0])*.075,a[1]+.093,a[2]+(b[2]-a[2])*.075];
        };
        quad(crest,strip(prev,-1),strip(prev,1),strip(next,1),strip(next,-1));
      }
      prev=next;
    }
    box(crest,0,y+h-.06,0,ridge+.29,.29,.37);
    if(ridge>2.4)for(const s of signs){
      box(crest,s*ridge*.5,y+h+.18,0,.24,.42,.27);
      if(style===imperial||style===castle)round(brass,s*ridge*.5,y+h+.55,0,.25,.49,.07,5);
    }
  }
  function hall(y,w,d,h,style,bays=5){
    const [,,soffit,band,paint,lintel,lattice]=style;
    box(paint,0,y,0,w-.64,h,d-.61);
    box(soffit,0,y-.04,0,w+.64,.33,d+.63);
    box(lintel,0,y+h-.69,0,w+.54,.35,d+.52);
    box(band,0,y+h-.33,0,w+1.08,.41,d+1.08);
    for(const a of [0,pi,quarter,-quarter])at(0,0,a,()=>{
      const front=a===0||a===pi,span=front?w:d,z=(front?d:w)/2;
      const n=front?bays:Math.max(2,Math.ceil(bays*d/w));
      for(let j=0;j<=n;j++){
        const x=span*(j/n-.5);
        if(front||j>0&&j<n){
          box(paint,x,y+.15,z,.31,h-.68,.34);
          box(lintel,x,y+h-.91,z,.56,.23,.68);
          box(style===temple?cinnabar:band,x,y+h-.72,z,.81,.17,.87);
        }
        if(j===n)break;
        const mid=x+span/(2*n),gap=span/n-.34;
        panel(lattice,mid,y+.38,z-.277,gap,h-1.16);
        panel(style===joseon?0xb3b68a:style===imperial?0xe99d3f:0x9b825e,mid,y+h-1.1,z-.263,gap,.094);
        for(const r of [-.18,.18])panel(paint,mid+gap*r,y+.38,z-.25,.099,h-1.18);
      }
    });
  }
  function plaque(y,z,style){
    box(brass,0,y,z,2.62,1.11,.16);
    panel(style===imperial?0x14436a:0x2b322f,0,y+.1,z+.091,2.44,.91);
    for(let i=-1;i<2;i++)panel(marble,i*.65,y+.31,z+.112,.24,.41);
  }
  function gate(y,w,d,h,tone,portals=3){
    box(tone,0,y,0,w,h,d);
    box(stone,0,y,0,w+.23,.54,d+.31);
    box(0xd6c9b1,0,y+h-.43,0,w+.67,.57,d+.51);
    for(const a of [0,pi])at(0,0,a,()=>{
      for(let i=0;i<portals;i++){
        const x=(i-(portals-1)/2)*w/(portals+.83),r=portals===1?1.72:i===1?1.72:1.17;
        for(const n of [0,1]){
          const radius=r+(1-n)*.23,z=d*.5+.026+n*.017;
          const stones=[p(x-radius,y,z),p(x+radius,y,z)];
          for(let t=0;t<=8;t++)stones.push(p(x+radius*Math.cos(pi*t/8),y+h*.41+radius*Math.sin(pi*t/8),z));
          cap(n?0x291f1a:0xd9bd99,stones);
        }
        for(const sign of signs)panel(oxblood,x+sign*r*.84,y+.44,d/2+.056,r*.22,h*.35);
      }
    });
  }
  // Flat sentry platform. Its clear centre doubles as the flag detail's deck.
  function sentry(x,z,h,tone){
    at(x,z,0,()=>{
      base(0,5.93,4.88,h,tone,marble);
      box(tone,0,h+.13,0,5.59,1.54,4.21);
      box(0x79614a,0,h+1.67,0,5.84,.37,4.46);
      for(const s of signs){
        box(ash,0,h+2.04,s*2.06,5.79,.47,.31);
        for(let j=-2;j<=2;j++)panel(shade,j*.87,h+.61,2.12,.43,.62);
      }
    });
  }
  // Street façades: grey-tiled hutongs, shop curtains and plaster firewalls.
  function block(x,z,a,n,w,d,kind){
    at(x,z,a,()=>{
      for(let i=0;i<n;i++)at((i-(n-1)*.5)*w,(random()-.5)*.39,0,()=>{
        const town=kind==='shop',korea=kind==='hanok',village=kind==='farm';
        const h=(town?3.52:korea?2.44:2.83)+random()*(town?1.65:.94);
        const paint=town?pick([0xbfa385,0xe3d7c4,0x99735a]):pick([0xb4ab98,0xcfc1a6,0xe3d8bb]);
        const tile=village?0xa58652:pick([0x59616a,0x38414a,0x6c6d6b,0x51545a]);
        box(paint,0,.12,0,w-.13,h,d);
        box(beams,0,h,0,w+.05,.29,d+.51);
        gable(tile,h+.29,w+.08,d+.57,d*(village?.48:.32),town?0:Math.min(.86,w*.21));
        if(village){
          panel(beams,-.52,.45,d/2+.04,1.13,h-.45);
          panel(iron,.75,1.24,d/2+.031,.79,.96);
          box(0x8a633f,0,h-.17,d/2+.16,w,.24,.47);
          return;
        }
        box(ink,0,h+.28+d*.32,0,town?w:w-1.29,.18,.24);
        panel(town?beams:shade,0,.39,d/2+.018,w*.86,h-.65);
        for(let j=-2;j<=2;j++)panel(town?oak:paint,j*w*.164,.46,d/2+.038,.115,h-.47);
        if(town){
          const y=h*.56;
          box(iron,0,y, d/2+.26,w-.23,.22,.92);
          const cloth=pick([0x283f59,0x823426,0xd8c79e]);
          for(let j=-1;j<=1;j++)panel(cloth,w*.205*j,y-.93,d/2+.72,w*.189,.91);
        }
        // Render the backs of the street as well; the player can turn
        // the board through 360 degrees and approach from any side.
        at(0,0,pi,()=>{
          panel(shade,.04,h*.42,d/2+.026,w*.63,h*.39);
          for(const m of [-1,0,1])panel(paint,m*w*.187,h*.42,d/2+.042,.122,h*.39);
          box(town?beams:ash,.1,h*.82,d/2+.1,w*.84,.14,.34);
          box(town?oak:sandstone,0,.21,d/2,w,.44,.17);
        });
        if(town){
          for(const s of signs)box(plaster,s*(w-.27)/2,.44,0,.18,h+.05,d+.15);
          box(beams,0,h-.32,d/2+.14,w,.21,.22);
          box(oak,0,h*.68,d/2+.18,w,.18,.39);
          if(i%2===0){
            round(0x9f3123,w*.36,h*.56-.71,d*.5+.65,.219,.69,.18,6);
            round(ink,w*.36,h*.56-.82,d*.5+.65,.16,.1,.13,5);
          }
        }else{
          box(0x98907d,0,0,d/2,w,.61,.47);
          panel(0x563932,0,.43,d/2+.06,w*.29,h-.55);
          box(korea?0x936647:0x48505b,0,h-.54,d/2+.26,w*.64,.19,.76);
        }
      });
    });
  }
  function pine(x,z,h){
    round(beams,x,0,z,.22,h*.72,.12,5);
    for(const [i,s] of [-1,1,0].entries()){
      const y=h*(.46+i*.18),r=h*(.31-i*.047);
      round(i?0x36573b:0x223e34,x+s*r*.44,y,z,r,.21*h,r*.35,7);
      round(0x527044,x+s*r*.44,y+h*.199,z,r*.38,h*.063,.08,6);
    }
  }
  function water(x,z,u,v,w,color=0x53766f){
    line(x,z,u,v,len=>{
      horizontal(0x736b5e,0,.499,0,len+.22,w+.93);
      horizontal(color,0,.516,0,len,w);
      for(let i=0;i<Math.floor(len/2);i++)horizontal(0x80a8a0,(random()-.5)*(len-2),.519,(random()-.5)*w*.83,.43+random()*1.35,.074);
    });
  }
  function bridge(x,z,w,d,color){
    at(x,z,0,()=>{
      box(color,0,.41,0,w,.24,d);
      for(const side of signs)railing(side*w*.49,-d/2,side*w*.49,d/2,.65,color,.85);
      for(let i=0;i<8;i++)horizontal(ash,0,.66,d*(i/8-.45),w-.22,.056);
    });
  }
  function beijing(){
    paving(26.4);
    avenue(0,26,0,-24,5.2);
    avenue(-23,12,23,12,2.72);
    for(const s of signs)avenue(18*s,17,18*s,-18,2.35);
    court(8.7,11.9,19.47);
    water(-18,16,18,16,3.35);
    for(const i of [-1,0,1])bridge(i*5.68,16,i?2.46:4.74,4.34,marble);
    // The three marble terraces recede by a different depth at every stair.
    at(0,-11.6,0,()=>{
      for(let j=0;j<3;j++){
        const w=22.3-1.59*j,d=12.66-1.3*j,y=.23+j*1.22;
        base(y,w,d,1.13,0xd0c1aa,marble);
        for(const s of signs){
          railing(3.1*s,d*.49,s*(w*.5-.31),d*.49,y+1.25,marble,.87);
          railing(s*(w*.5-.31),d*.49,s*(w*.5-.31),-d*.49,y+1.25,marble,.87);
        }
      }
      stair(0,5.02,.39,4.93,3.51,9);
      hall(3.95,15.55,7.36,5.72,imperial,7);
      roof(9.85,19.85,10.81,2.61,imperial,.9,12);
      hall(11,13.12,6,2.66,imperial,7);
      roof(13.74,18.76,9.61,4.74,imperial,1.08,12);
      plaque(8.21,4.15,imperial);
      for(const sign of signs)round(bronze,sign*6.55,3.92,4.35,.45,1.18,.82,8);
    });
    // Meridian Gate and the four corner towers. The eastern rampart supports
    // a flat guard platform between the towers rather than on a glazed roof.
    at(0,0,0,()=>{
      gate(0,22,5.02,5.66,cinnabar);
      hall(5.83,14.51,4.32,3.42,imperial,7);
      roof(9.44,17.64,7.55,2.72,imperial,.79,10);
      plaque(7.77,2.56,imperial);
    });
    for(const s of signs){
      const x=s*13;
      box(cinnabar,x,0,2.79,4.7,5.66,13.51);
      box(oxblood,x,.15,2.79,5.06,1.24,13.57);
      box(marble,x,5.64,2.79,4.9,.24,13.67);
      for(const z of [-1.85,7.96])at(x,z,0,()=>{
        hall(5.89,4.35,3.51,2.78,imperial,3);
        roof(8.75,6.81,5.42,2.53,imperial,.78,6);
      });
      if(s<0)at(x,3,quarter,()=>{
        hall(5.87,4.82,2.1,2.43,imperial,3);
        roof(8.32,5.88,3.27,1.03,imperial,.31,6);
      });
      for(const z of [-13,-7])at(s*14.26,z,quarter,()=>{
        box(oxblood,0,.17,0,5.91,3.98,4.11);
        roof(4.3,6.16,5.19,1.68,imperial,.43,6);
      });
      block(s*19.99,-.2,-s*quarter,6,3.97,3.48,'lane');
      block(s*14.63,18.65,s*.43,3,3.42,3.18,'lane');
      block(s*6.23,22.08,s*.22,2,3.24,3.21,'lane');
      for(const z of [-11,-4,3,11])pine(s*23,z,3.52+random()*1.67);
      for(const z of [5.15,10.94]){
        round(marble,s*8.89,.41,z,.26,3.71,.22,6);
        round(brass,s*8.89,4,z,.47,.76,.25,6);
      }
    }
    sentry(13,3,5.88,oxblood);
    block(0,-21.17,0,5,4.9,3.43,'lane');
    for(const x of [-15,-12,12,15])pine(x,-17.67,4.13);
  }
  function kyoto(){
    paving(25.68);
    avenue(.21,26,.21,-21,3.43);
    avenue(-23,11,22,11,2.24);
    avenue(-24,1,21,1,2.43);
    court(7.3,10.81,15.32);
    // Five timber storeys with separate exposed balconies, diminishing
    // eaves and a bronze nine-ring finial. Keep the upper spire light.
    at(-9.37,-7.13,-.09,()=>{
      base(.13,12.57,12.57,1.12,sandstone,stone);
      stair(0,5.25,.39,3.19,1.01,4);
      for(let i=0;i<5;i++){
        const y=1.43+4.32*i,w=8.39-.84*i,d=7.74-.78*i;
        box(oxblood,0,y-.25,0,w+.91,.47,d+.8);
        hall(y,w,d,3.05,temple,3);
        if(i)for(const a of [0,quarter,pi,-quarter])at(0,0,a,()=>{
          const width=a===quarter||a===-quarter?d:w,depth=w+d-width;
          railing(-width*.5-.43,depth*.5+.29,width*.5+.43,depth*.5+.29,y,cinnabar,.76);
        });
        roof(y+3.13,w+4.38,d+4.51,2.08,temple,.87,8,.34);
      }
      round(bronze,0,23.79,0,.51,6.87,.13,8);
      for(let i=0;i<9;i++)round(i===8?brass:0xa67b35,0,24.66+i*.49,0,1.08-i*.056,.16,1.02-i*.056,9);
      round(brass,0,30.55,0,.37,.87,.053,7);
    });
    // A temple veranda projected over a dense timber trestle.
    at(8.31,-10.37,.16,()=>{
      base(.17,13.1,8.85,4.85,ash,oak);
      for(let i=-3;i<=3;i++)for(const z of [4.39,6.71]){
        box(beams,i*2.04,0,z,.45,5.68,.43);
        box(oak,i*2.04,3.35,z,1.09,.47,.48);
      }
      for(const z of [4.39,6.71])for(const y of [1.19,2.65,4.49])box(0x82503d,0,y,z,13.41,.37,.51);
      box(oak,0,5.26,1.06,14.19,.47,12.51);
      hall(5.74,11.13,7.61,4.83,guild,5);
      roof(10.68,15.54,11,4.66,guild,1.01,10,7.8);
      railing(-6.91,7.11,6.91,7.11,5.73,cinnabar,1.15);
      for(const s of signs)railing(6.91*s,7.11,6.91*s,1.84,5.73,cinnabar,1.15);
      for(const x of [-5,-2.63,0,2.63,5])round(0xcd472a,x,8.23,4.02,.42,1.01,.42,6);
    });
    // Vermilion torii. The upper lintel has separate, upturned end pieces.
    at(-13.95,6.56,-.18,()=>{
      for(const x of [-3.47,3.47]){
        round(iron,x,.27,0,.68,1.32,.56,7);
        round(cinnabar,x,1.59,0,.52,7.42,.44,7);
      }
      box(cinnabar,0,6.64,0,9.51,.54,.48);
      box(cinnabar,0,7.08,0,.67,1.79,.43);
      for(let i=-5;i<=5;i++){
        const h=8.54+.56*(i/5)**4;
        box(cinnabar,i*1.07,h,0,1.11,.66,.71);
        box(ink,i*1.07,h+.66,0,1.15,.25,1.19);
      }
      box(0x725641,0,6.85,.46,1.07,1.44,.17);
    });
    sentry(14,7,4.48,plaster);
    for(const s of signs){
      block(s*19.43,-.56,-s*quarter,6,3.92,4.42,'shop');
      block(s*10.12,15.43,pi,4,3.89,4.1,'shop');
      block(s*7.56,20.92,s*.16,3,3.48,3.41,'shop');
      block(s*6.61,-20.09,0,3,4.39,4.17,'shop');
      for(const z of [-8,4,11])pine(s*22.66,z,4.81);
    }
    for(const [x,z] of [[-16.32,-15.12],[-13,11.61],[13.6,1],[-7.7,3.54],[16.31,-13.51],[3.4,-2.7]]){
      round(beams,x,0,z,.27,3.82,.13,5);
      for(const side of signs){
        round(0xb96260,x+side*.92,2.72,z,.65,1.36,1.83,7);
        round(0xe4a4a0,x+side*.92,4.08,z,1.83,1.28,.57,7);
      }
      round(0xf6d0c3,x,4.87,z,1.25,1.25,.43,6);
    }
    for(const x of [-5.96,5.96])for(const z of [4.1,10.47]){
      round(ash,x,.39,z,.17,1.68,.22,5);
      round(chalk,x,2.08,z,.42,.67,.45,6);
      round(iron,x,2.74,z,.82,.68,.13,6);
    }
  }
  function seoul(){
    paving(26.07);
    avenue(0,26,0,-22,4.8);
    avenue(-21,13.7,21,13.7,2.57);
    court(8.8,10.79,16.45);
    // Granite city walls run from the gate into the hills on either side.
    function rampart(x,z,u,v){
      line(x,z,u,v,w=>{
        base(.05,w+.91,4.51,5.39,0x96938a,0xb6b5a8);
        for(let i=0;i<3;i++)box(0xbfbbae,0,1.55+1.47*i,0,w-.31, .105,4.065-i*.5);
        box(plaster,0,5.52,.87,w,1.27,.84);
        for(let i=0;i<w/1.89;i++){
          const a=i*1.83-w/2+.71;
          box(0xc4bba8,a,6.71,.87,1.36,.61,.81);
          box(blue,a,7.32,.87,1.52,.19,1.16);
          panel(ink,a,5.95,1.31,.34,.44);
        }
      });
    }
    rampart(-8,-1,-16,-1);rampart(-16,-1,-24,-6);
    rampart(8,-1,17,-1);rampart(17,-1,23,-8);
    sentry(-13,-1,5.48,0xa49e8b);
    at(0,-1,0,()=>{
      gate(.09,17.25,7.82,6.43,0xaaa797);
      hall(6.67,14.62,6.25,3.41,joseon,5);
      roof(10.31,19.17,9.83,2.75,joseon,1.28,10);
      hall(11.62,11.87,4.94,3.12,joseon,5);
      roof(14.91,16.72,8.69,3.18,joseon,1.36,10);
      plaque(13.28,2.98,joseon);
      for(const s of signs){
        railing(s*8.28,3.85,s*8.28,-3.85,6.62,marble);
        railing(s*1.34,3.85,s*8.28,3.85,6.62,marble);
      }
    });
    // Open banquet hall on dressed stone piers above the lotus pond.
    water(-18.52,-11.63,-2.11,-11.63,10.91,0x477465);
    at(-10.48,-11.44,.04,()=>{
      for(let j=-2;j<=2;j++)for(const z of [-3.02,0,3.02]){
        box(marble,2.66*j,.47,z,.48,3.75,.48);
        round(sandstone,2.66*j,3.82,z,.53,.79,.41,6);
      }
      box(oxblood,0,4.35,0,12.22,.58,7.69);
      for(const s of signs){
        railing(-5.86,s*3.64,5.86,s*3.64,4.8,cinnabar,.91);
        for(let j=-2;j<=2;j++)round(0x963629,j*2.66,4.83,s*3.02,.26,3.14,.21,6);
      }
      box(jade,0,7.81,0,12.76,.56,7.94);
      roof(8.53,14.34,9.68,3.25,joseon,1.08,8);
    });
    at(7.45,-12.44,-.06,()=>{
      base(.04,15.87,11.59,1.81,sandstone,plaster);
      base(2,13.67,9.64,1.44,0xd6c8b5,marble);
      stair(0,4.72,.43,3.59,3.1,7);
      hall(3.62,11.57,7.62,5.62,joseon,5);
      roof(9.41,15.88,11.86,2.91,joseon,.89,8);
      hall(11,9.78,6.12,3,joseon,5);
      roof(14.17,14.6,9.62,3.99,joseon,1.16,8);
    });
    // Low hanok compounds face the market street. Straw roofs cluster
    // outside the walls, slate ridges inside.
    for(const s of signs){
      block(18.23*s,7.49,-quarter*s,4,3.45,4.35,'hanok');
      block(12.01*s,7.73,-quarter*s,3,3.66,4.19,'farm');
      block(s*10.38,17.13,s*.22,4,3.81,4.43,'hanok');
      block(s*6.54,22.15,s*.17,3,3.39,3.66,'farm');
      block(s*6.35,-20.74,0,3,4.03,3.61,'hanok');
      for(const z of [-9,1,6])pine(s*22.42,z,3.57+random()*3.34);
      for(const z of [5.61,9.54,13.53]){
        const x=s*8.12;
        box(oak,x,.37,z,1.63,1.19,1.64);
        round(z>9?0xc48a3d:0x963b29,x,1.54,z,1.55,1.07,.32,6);
      }
    }
    for(const [x,z] of [[-17.4,-15.23],[-1,-18.16],[17,-11.7],[-18.16,-7.53],[15.35,-16.18]])pine(x,z,6.49);
  }
  // Curved bargeboards with plaster tympana above the castle windows.
  function dormer(x,y,z,w,h){
    const v=p(x,y+h,z),a=p(x-w*.5,y,z),b=p(x+w*.5,y,z);
    tri(plaster,a,b,v);
    tri(ink,p(x-w*.23,y,z+.04),p(x+w*.23,y,z+.04),p(x,y+h*.57,z+.04));
    for(const s of signs)for(let i=0;i<4;i++){
      const tip=(j,d)=>p(x+s*w*j*.16,y+h*(1.12-j*.34+j*j*.022),z+d);
      const l=s===1?i:i+1,r=s===1?i+1:i;
      quad(bronze,tip(l,.24),tip(r,.24),tip(r,-1.36),tip(l,-1.36));
      const edge=j=>{const a=tip(j,.24);a[1]-=.19;return a;};
      quad(plaster,edge(l),edge(r),tip(r,.24),tip(l,.24));
    }
  }
  function tower(y,w,d,n){
    for(let j=0;j<n;j++){
      const a=w-j*1.88,b=d-j*1.47,h=n===1?3.14:3.52;
      const z=y+3.98*j;
      box(iron,0,z,0,a+.36,.49,b+.29);
      box(plaster,0,z+.45,0,a,h-.45,b);
      for(const angle of [0,quarter,pi,-quarter])at(0,0,angle,()=>{
        const front=angle===0||angle===pi,ww=front?a:b,depth=(front?b:a)/2+.034;
        const count=Math.floor(ww/1.85);
        for(let i=0;i<count;i++){
          const x=ww*((i+.5)/count-.5);
          panel(ink,x,z+1.37,depth,.79,1.05);
          panel(0x918373,x,z+1.37,depth+.04,.103,.99);
        }
        if(n>1&&j%2===Number(front)){
          const q=j>=2?1:2;
          for(let i=0;i<q;i++)dormer((i-(q-1)*.5)*ww*.46,z+2.88,depth+1.46,ww*.71/q,2.25);
        }
      });
      roof(z+h+.05,a+3.51,b+3.26,j===n-1?3.26:2.4,castle,.56,8,Math.max(2,a*.64));
    }
  }
  function edo(){
    paving(26.57);
    avenue(0,26,0,-8,4.16);
    avenue(-20,14,20,14,2.15);
    court(12,9.04,15.13);
    water(-16,4.24,17.61,4.24,5.22,0x436674);
    water(-17.67,4.78,-21,-11,4.01,0x41676c);
    water(17.56,4.42,19.11,-10.66,3.55,0x486975);
    bridge(0,4.57,5.54,6.68,beams);
    // Tapered retaining walls with off-set courses. The upper storeys step
    // back behind their tiled eaves, leaving the silhouette of the keep clear.
    at(-4.46,-8.92,-.14,()=>{
      link(0x6d7172,rect(0,0,0,21,19.83),rect(0,6.74,0,16.28,14.97));
      for(let j=0;j<6;j++){
        const a=.21+j*1.13;
        link(0x989183,rect(0,a,0,21.2-a*.7,20.02-a*.717),rect(0,a+.13,0,21.04-a*.7,19.89-a*.717));
      }
      tower(6.68,13.52,11.43,4);
    });
    at(12.06,-12.29,.21,()=>{
      base(.07,9.78,10.14,4.47,0x89847a,stone);
      tower(4.68,7.17,6.77,2);
    });
    at(-13.66,-2.65,.14,()=>{
      base(.08,6.87,8.29,5.79,0x6d7374,ash);
      tower(6.08,5.58,5.81,1);
    });
    box(0x878478,3.04,.1,-2.94,25.67,5.26,6.83);
    at(0,-.91,0,()=>{
      gate(.33,11.4,4.51,4.64,0x6f6760,1);
      box(0x403a33,0,5.07,0,10.61,3.33,3.98);
      for(let i=-4;i<=4;i++)panel(plaster,i*1.12,6.43,2.04,.84,1.07);
      roof(8.54,13.43,6.14,2.47,castle,.61,8,8.73);
    });
    sentry(9,-4,6.68,plaster);
    at(14.3,-3.37,-quarter,()=>tower(5.3,6.56,3.6,1));
    for(const s of signs){
      block(s*14.33,10.16,0,3,4.11,4.5,'shop');
      block(s*12.34,16.85,s*.15,4,3.66,3.72,'shop');
      block(s*6.72,22.48,s*.18,3,3.26,3.32,'shop');
      block(s*6.06,-21.13,0,3,3.98,3.45,'shop');
      for(const z of [-7,-1,5])pine(s*22.11,z,4.65+random()*1.8);
    }
    for(const [x,z] of [[-17.46,-15.35],[6.43,-12.93],[-15.05,16.23],[15.68,-9.11],[5.68,1.14]])pine(x,z,5.54);
  }
  return {beijing,kyoto,seoul,edo};
};
