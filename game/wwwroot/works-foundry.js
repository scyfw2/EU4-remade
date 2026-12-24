'use strict';
// An ordnance works with a clerestory, casting shops and a loading yard.
// All elevations are local to the works, including the chimney outlets.
window.GloryFoundry=function(k){
  const {tier,upgrade,course,region,random,pick,p,at,tri,quad,rect,cap,link,box,round,panel,gable,
    streetTree,avenue,paving}=k;
  const pi=Math.PI,Q=pi/2,stacks=[];
  const rank=Math.min(4,tier),south=region==='south';
  const brick=pick(south?[0xb66f4e,0xbc7755]:[0xad5b42,0xa85840,0xb3664c,0x9c5543]);
  const oxide=0x864336,clinker=0x713f32,coal=0x35343a,soot=0x312d2b,iron=0x41484c;
  const slate=pick([0x455361,0x525e69,0x4c5460]),ridge=0x68727a,blue=0x506272;
  const stone=0xa29783,sill=0xdbc7a4,cream=0xe2d2b4,oak=0x845638,timber=0x64412b;
  const brass=0xd1a24b,patina=0x58726b,cinder=0x6a6256;

  // Beams, stays, trunnions and iron castings with arbitrary axes.
  function rod(color,a,b,r,R=r,n=4){
    const [x,y,z]=a,dx=b[0]-x,dy=b[1]-y,dz=b[2]-z;
    const h=Math.hypot(dx,dz),l=Math.hypot(h,dy),u=h?dz/h:1,v=h?-dx/h:0;
    const ring=([X,Y,Z],radius)=>Array.from({length:n},(_,j)=>{
      const t=(j*2-1)*pi/n,s=radius*Math.sin(t),c=radius*Math.cos(t)/l;
      return p(X+u*s-v*dy*c,Y-h*c,Z+v*s+u*dy*c);
    });
    const start=ring(a,r),end=ring(b,R);
    link(color,start,end);cap(color,end);cap(color,start.reverse());
  }

  // Keystones, recessed fanlights and narrow glazing bars read at a distance.
  function archHead(x,y,z,r,rise,paint,trim){
    const point=(i,offset)=>p(x-(r+offset)*Math.cos(i*pi/6),y+(rise+offset)*Math.sin(i*pi/6),z);
    for(let i=0;i<6;i++){
      const a=point(i,0),b=point(i+1,0);
      tri(paint,b,a,p(x,y,z));
      quad(trim,a,b,point(i+1,.18),point(i,.18));
    }
  }
  function sash(x,y,z,w,h){
    const r=w*.5;
    panel(oxide,x,y-.05,z,w+.31,h+.05);
    panel(soot,x,y,z+.027,w,h);
    archHead(x,y+h,z+.027,r,.27,coal,sill);
    panel(blue,x,y+.105,z+.04,w-.21,h-.18);
    panel(coal,x,y,z+.057,.11,h+.22);
    panel(coal,x,y+h*.57,z+.07,w,.10);
    panel(soot,x,y+h-.1,z+.07,w,.1);
    panel(cream,x,y-.18,z+.081,w+.32,.18);
  }
  function portal(x,z,w,h,fire){
    const r=w*.5;
    for(const s of [-1,1]){
      box(oxide,x+s*(r+.15),.42,z,.38,h-.42,.37);
      box(stone,x+s*(r+.15),.37,z,.54,.68,.52);
      box(sill,x+s*(r+.15),h-.21,z,.54,.23,.5);
      panel(timber,x+s*r*.62,.48,z+.07,r*.72,h-.48);
    }
    panel(soot,x,.47,z+.05,w,h-.47);
    archHead(x,h,z+.11,r,.68,coal,sill);
    panel(sill,x,h+.51,z+.14,.36,.5);
    for(const s of [-1,1]){
      for(const y of [1.05,h-.47])panel(coal,x+s*r*.6,y,z+.09,r*.71,.12);
      rod(oak,[x+s*r*.93,1.18,z+.12],[x+s*r*.32,h-.55,z+.12],.116);
    }
    if(fire){
      panel(0x9b4121,x,.64,z+.073,r*.52,1.68);
      panel(0xe8782d,x,.72,z+.08,r*.44,1.36);
      panel(0xffca63,x,.78,z+.09,r*.33,.94);
      panel(iron,x,1.47,z+.10,r*.52,.16);
    }
  }
  function stack(x,z,h,r){
    at(x,z,0,()=>{
      box(cinder,0,-.21,0,4.08,1.27,4.08);
      box(clinker,0,1.06,0,3.61,3.54,3.61);
      box(oxide,0,4.6,0,3.93,.53,3.93);
      box(sill,0,5.13,0,3.51,.29,3.51);
      const top=r*.63;
      round(brick,0,5.42,0,r,h-5.42,top,10);
      for(const f of [.23,.56,.80]){
        const radius=r+(top-r)*f+.042;
        round(iron,0,5.42+(h-5.42)*f,0,radius,.17,radius,10);
      }
      round(oxide,0,h-1.64,0,top+.04,.56,top+.32,10);
      round(clinker,0,h-1.08,0,top+.32,.66,top+.31,10);
      round(cinder,0,h-.42,0,top+.38,.42,top+.38,10);
      round(soot,0,h,0,top-.04,.028,top-.04,10);
      stacks.push(p(0,h+.035,0));
    });
  }
  function lantern(width,y,depth){
    const span=width*.83,rise=depth*.31;
    gable(slate,y,width+.69,depth+.68,rise,.64);
    const base=y+rise-.91;
    box(coal,0,base,0,span,1.73,2.72);
    for(const side of [0,pi])at(0,0,side,()=>{
      const n=Math.round(span/1.38);
      for(let j=0;j<n;j++)panel(ridge,span*((j+.5)/n-.5),base+.17,1.384,span/n-.17,1.43);
      for(let j=1;j<4;j++)panel(coal,0,base+.08+j*.36,1.407,span,.11);
    });
    box(iron,0,base+1.68,0,span+.67,.25,3.35);
    gable(slate,base+1.93,span+.64,3.27,.81,1.02);
    box(ridge,0,base+2.68,0,span-1.31,.17,.24);
    return base+2.84;
  }
  function bell(y){
    box(cream,0,y-.91,0,3.3,1.24,3.24);
    box(iron,0,y+.23,0,3.63,.28,3.63);
    for(const side of [0,Q,pi,-Q])at(0,0,side,()=>{
      box(cream,1.27,y+.48,1.27,.38,2.25,.38);
      rod(cream,[1.22,y+1.74,1.27],[.54,y+2.51,1.27],.13);
      rod(cream,[-1.22,y+1.74,1.27],[-.54,y+2.51,1.27],.13);
    });
    round(brass,0,y+1,0,.81,.44,.51);
    round(0xbe9046,0,y+1.44,0,.51,.78,.34);
    round(soot,0,y+2.22,0,.14,.41);
    box(iron,0,y+2.57,0,3.76,.35,3.76);
    round(patina,0,y+2.92,0,2.59,1.52,.47,4);
    round(brass,0,y+4.44,0,.17,1.11,.08,6);
    panel(brass,.44,y+5.17,0,.97,.4);
  }
  function mill(){
    const bays=rank===1?5:rank===2?7:9,w=bays*2.77,d=8.12;
    const floors=rank<3?2:3,eave=4.57+2.63*(floors-1);
    // Keep the five original bays intact. Each extension adds a new
    // window at both ends and takes down the old end wall under scaffold.
    const outer=(lo,hi,draw)=>course(lo,hi,draw,[2,3]);
    for(let j=0;j<bays;j++){
      const bay=j-(bays-1)/2,stage=Math.abs(bay)-1,x=bay*2.77;
      const place=draw=>stage>=2?course(0,10,draw,stage):draw();
      place(()=>{
        box(cinder,x,-.12,0,2.77,1.18,d+.65);
        box(brick,x,1,0,2.77,5.67,d);
        box(sill,x,4.05,0,2.77,.18,d+.23);
        for(const a of [0,pi])at(x,0,a,()=>{
          const z=d*.5+.016;
          if(!bay)portal(0,z,2.3,3.01,false);
          else sash(0,1.39,z+.04,1.61,1.68);
          sash(0,4.02,z+.04,1.61,1.68);
          box(oxide,-1.385,1,z,.32,5.62,.25);
        });
      });
    }
    outer(0,10,()=>{
      for(const a of [Q,-Q])at(0,0,a,()=>{
        const z=w*.5+.016;
        box(cinder,0,-.12,z,d+.65,1.18,.49);
        for(let i=-1;i<=1;i++)for(let j=0;j<floors;j++)
          sash(i*d/3,1.39+j*2.63,z+.04,1.61,1.68);
        for(const s of [-1,1])box(oxide,s*d/2,1,z,.33,eave-1.18,.26);
      });
    });
    outer(6.61,20.5,()=>{
      box(brick,0,6.65,0,w,eave-6.65,d);
      if(floors===3){
        box(sill,0,6.68,0,w+.21,.18,d+.23);
        for(const a of [0,pi])at(0,0,a,()=>{
          for(let j=0;j<bays;j++){
            const x=2.77*(j-bays/2);
            sash(x+1.385,6.65,d/2+.056,1.61,1.68);
            box(oxide,x,6.62,d*.5+.016,.32,eave-6.8,.25);
          }
        });
      }
      box(oxide,0,eave-.51,0,w+.33,.36,d+.35);
      box(sill,0,eave-.15,0,w+.51,.23,d+.53);
      const roof=lantern(w,eave+.09,d);
      if(rank>=3)bell(roof-.22);
      // The centre bay projects in front of the eaves with a triangular pediment.
      const z=d*.5+.34;
      tri(brick,p(-2.72,eave,z),p(2.72,eave,z),p(0,eave+1.77,z));
      for(const s of [-1,1])rod(sill,[s*2.79,eave,z],[0,eave+1.81,z],.226);
      rod(iron,[0,eave+.71,z],[0,eave+.71,z+.18],.46,.46,10);
      rod(brass,[0,eave+.71,z+.19],[0,eave+.71,z+.22],.32,.32,10);
    });
  }

  function shop(w,d,h,forge){
    const wall=forge?brick:pick([0xc19775,0xb98060,0xba7959]),roof=forge?slate:0x884838;
    box(cinder,0,-.24,0,w+.5,1.16,d+.49);
    box(wall,0,.89,0,w,h-.89,d);
    for(const a of [0,pi])at(0,0,a,()=>{
      panel(oxide,0,h-.49,d/2+.03,w,.35);
      for(let i=-2;i<=2;i++)sash(i*w/5,1.54,d/2+.06,1.43,h-2.74);
      for(let i=-2;i<2;i++)box(oxide,(i+.5)*w/5,.82,d/2,.26,h-1.18,.39);
    });
    if(forge)lantern(w,h,d);else gable(roof,h,w+.58,d+.53,d*.37,.39);
    for(const a of [Q,-Q])at(0,0,a,()=>{
      const z=w*.5+.13;
      tri(wall,p(-d*.51,h,z),p(d*.51,h,z),p(0,h+d*.295,z));
      for(const s of [-1,1]){
        rod(oxide,[s*d*.54,h-.03,z],[0,h+d*.305,z],.21);
        box(oxide,s*(d*.5-.14),.52,z,.5,h-.42,.41);
        panel(coal,s*2.46,1.25,z+.035,.71,2.01);
        panel(sill,s*2.46,3.26,z+.061,.91,.17);
      }
      box(sill,0,h-.25,z,d+.19,.29,.49);
      for(let j=0;j<3;j++)panel(coal,0,h+.2+j*.31,z+.18,2.37-.43*j,.19);
      portal(0,z,3.21,3.26,forge&&a===-Q);
    });
  }

  // A timber derrick with iron straps, a suspended tackle and a barrel
  // resting on sleepers. Leave the central way free for a gun carriage.
  function derrick(){
    box(cinder,0,-.18,0,2.05,1.22,2.04);
    box(timber,0,1.02,0,.76,5.76,.73);
    box(oak,-1.72,6.06,0,5.45,.44,.49);
    rod(oak,[0,2.14,0],[-3.64,6.18,0],.35);
    for(const y of [1.04,2.45,5.4,6.5])box(iron,0,y,0,.84,.25,.8);
    rod(coal,[-4.06,6.27,.21],[-4.06,3.45,.13],.058);
    rod(coal,[-4.06,6.27,-.21],[-4.06,3.45,-.13],.058);
    rod(brass,[-4.06,3.47,-.17],[-4.06,3.47,.17],.29,.29,8);
    for(const s of [-1,1]){
      const x=-4.06+s*1.34;
      box(timber,x,.33,0,.72,.62,1.88);
      rod(coal,[-4.06,3.34,0],[x,1.34,.5],.053);
      rod(coal,[-4.06,3.34,0],[x,1.34,-.5],.053);
    }
    rod(iron,[-6.18,1.48,0],[-2.17,1.48,0],.43,.64,9);
    rod(soot,[-6.38,1.48,0],[-6.05,1.48,0],.52,.52,9);
    rod(soot,[-2.58,1.48,0],[-2.36,1.48,0],.69,.69,9);
    rod(coal,[-4.07,1.48,-.84],[-4.07,1.48,.84],.22,.22,6);
  }
  function stores(x,z,angle){
    at(x,z,angle,()=>{
      for(let i=0;i<3;i++){
        const xx=i*1.62;
        round(oak,xx,.32,0,.65,1.01,.8);
        round(oak,xx,1.33,0,.8,.89,.65);
        for(const y of [.62,1.76])round(iron,xx,y,0,.756,.16);
      }
      for(let j=0;j<4;j++)box(j%2?oak:timber,1.55,.31+j*.32,1.6,5.51-j*.24,.29,1.09);
    });
  }

  function cart(){
    for(const u of [-1,1]){
      box(oak,1.15,1.47,u*.63,6.19,.23,.23);
      box(oak,0,1.85,u*.94,4.26,.57,.17);
      for(const x of [-1.89,0,1.89])box(timber,x,1.49,u*1.04,.16,1.14,.17);
    }
    box(timber,0,1.63,0,4.28,.23,2.01);
    for(const x of [-1.41,1.41]){
      rod(iron,[x,1.39,-1.41],[x,1.39,1.41],.16,.16,6);
      for(const s of [-1,1]){
        const hub=[x,1.39,s*1.22];
        const pt=a=>[x+.83*Math.cos(a),1.39+.83*Math.sin(a),s*1.22];
        for(let j=0;j<12;j++){
          rod(iron,pt(j*pi/6),pt((j+1)*pi/6),.11);
          if(j%2===0)rod(oak,hub,pt(j*pi/6),.077);
        }
      }
    }
    for(let j=-1;j<=1;j++)rod(iron,[-1.88,2.14,j*.53],[1.88,2.14,j*.53],.28,.28,6);
  }

  // The loading court and approach road sit just above the feathered surface.
  paving(21);
  avenue(.08,1.42,.12,22.97,4.16);
  avenue(-20.8,-4.22,21.5,-4.22,2.61);
  cap(stone,rect(0,.505,.37,19.5,11.63));
  for(const s of [-1,1]){
    for(let j=0;j<12;j++){
      cap(cinder,rect(s*9.42,.517,j*.96-4.94,.27,.88));
      cap(iron,rect(s*9.42,.526,j*.96-4.94,.1,.63));
    }
    cap(0x827965,rect(s*1.17,.522,8.16,.12,28.31));
  }
  for(let j=0;j<110;j++){
    const x=random()*18-9,z=random()*11-5;
    cap(pick([0x8b8275,0xb3a591,0xb7a68c]),rect(x,.511+random()*.004,z,.35+random()*.73,.28));
  }
  at(0,-10.89,0,mill);
  course(5.41,24.6,()=>stack(-5.3,-17.26,16.2+rank*1.81+random()*.63,1.81));
  if(rank>=2)course(upgrade===2?0:5.41,21.6,()=>stack(5.68,-17.26,13.54+rank*1.78+random()*.51,1.59));
  if(rank>=4){
    course(0,16.9,()=>stack(17.82,-9.1,16.14+random()*.64,1.56));
    course(0,4,()=>{
      box(clinker,15.18,-.12,-9.1,5.03,3.32,2.59);
      box(cinder,15.18,3.19,-9.1,5.03,.41,2.85);
    },4);
  }
  course(0,10.5,()=>at(-15.1,3.78,Q,()=>shop(rank>=3?13.25:11.25,6.71,rank>=3?5.76:4.88,true)),3);
  if(rank>=2)k.seeded(15,()=>course(0,9,()=>at(15.1,4.04,-Q,()=>shop(rank>=4?12.81:11.53,6.65,rank>=4?5.87:4.94,false)),[2,4]));
  else {
    // Open-sided timber store before construction of the second shop.
    course(0,5.6,()=>at(15.5,1.06,-Q,()=>{
      for(const z of [-2.27,2.27])for(const x of [-4.21,0,4.21])box(timber,x,0,z,.41,3.72,.41);
      gable(0x884838,3.53,9.91,5.88,1.84,.53);
      for(const s of [-1,1])box(timber,0,3.21,s*2.22,9.52,.44,.54);
      for(const x of [-2.26,2.26])for(let j=0;j<6;j++)box(j%2?timber:oak,x,.28+j*.37,0,4.07,.34,3.53);
    }));
  }
  at(10.27,10.62,.17,derrick);
  if(rank>=2)course(0,3.42,()=>at(-8.56,-.49,-.11,cart),2);
  stores(-10.16,9.8,-.24);
  if(rank>=3)course(0,4,()=>stores(-18,-10.34,Q),3);
  if(rank>=4)course(0,4,()=>stores(20.83,10.75,-Q),4);
  k.seeded(16,()=>{
    for(const [x,z] of [[-20.26,7.78],[-19.23,11.96],[-9.61,15.91],[13.72,16.43],
      [19.75,7.69],[20.46,5.92],[12.09,-16.84],[-13.31,-16.96]]){
      streetTree(x,z,3.7+random()*1.84);
    }
  });
  return {stacks,court:{floor:.524,horse:[.4,1.4,.21],gun:[0,2.3,.21]},posts:[[-4.5,-3.46],[4.5,-3.46],[-8.3,3.63],[8.3,2.59],[-3.85,8.48],
    [3.22,6.93],[-14.49,14.22],[-5.34,16.68],[6.44,15.61],[9.03,-4.17]],radius:24.5};
};
