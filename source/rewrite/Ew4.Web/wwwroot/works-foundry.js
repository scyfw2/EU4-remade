'use strict';
// An ordnance works with a clerestory, casting shops and a loading yard.
// All elevations are local to the works, including the chimney outlets.
window.GloryFoundry=function(k){
  const {tier,upgrade,course,region,random,pick,p,at,tri,quad,rect,cap,link,box,round,panel,gable,
    streetTree}=k;
  const pi=Math.PI,Q=pi/2,stacks=[];
  const rank=Math.min(4,tier),south=region==='south';
  const east=region==='ottoman'||region==='maghreb'?GloryEasternWorks(k):null;
  const tree=east?.palm??streetTree;
  const brick=east?.wall??pick(south?[0xb66f4e,0xbc7755]:[0xad5b42,0xa85840,0xb3664c,0x9c5543]);
  const oxide=east?.ashlar??0x864336,clinker=east?0x93543c:0x713f32,coal=0x35343a,soot=0x312d2b,iron=0x41484c;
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
    if(east)east.arch(x,y+h,z+.027,r,.51,0,coal);
    else archHead(x,y+h,z+.027,r,.27,coal,sill);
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
    if(east)east.arch(x,h,z+.11,r,.81,0,coal);
    else archHead(x,h,z+.11,r,.68,coal,sill);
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
      if(east){
        // Tapered octagonal brick flues. Keep the soot-black aperture at
        // the same elevation as the existing plume emitter.
        round(clinker,0,5.42,0,r,h-5.42,top,8);
        for(const t of [.17,.39,.61,.83]){
          const rr=r+(top-r)*t,y=5.42+(h-5.42)*t;
          round(oxide,0,y,0,rr+.08,.47,rr+.04,8);
          round(iron,0,y+.48,0,rr+.12,.16,rr+.11,8);
        }
        round(east.tile,0,h-1.47,0,top+.19,.37,top+.25,8);
        round(sill,0,h-1.1,0,top+.27,.39,top+.42,8);
        round(cinder,0,h-.71,0,top+.4,.71,top+.33,8);
        round(soot,0,h,0,top-.04,.028,top-.04,8);
        stacks.push(p(0,h+.035,0));
        return;
      }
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
    const bays=rank===1?5:(rank===2||narrow)?7:9,w=bays*2.77,d=8.12;
    const floors=rank<3?2:3,eave=4.57+2.63*(floors-1);
    // Keep the five original bays intact. Each extension adds a new
    // window at both ends and takes down the old end wall under scaffold.
    const outer=(lo,hi,draw)=>course(lo,hi,draw,[2,3]);
    // A porter's arch carries the rear road through the middle three
    // bays. Stacks and staging stay outside the opening at every tier.
    if(rearStreet){
      if(east)east.arch(0,1.93,0,1.9,1.89,d);
      else k.arch(0,1.93,1.9,d,brick,sill);
      box(brick,0,4.16,0,8.31,2.51,d);
      box(sill,0,4.11,0,8.31,.18,d+.23);
      for(const s of [-1,1]){
        box(cinder,s*3.03,-.12,0,2.25,1.18,d+.65);
        box(brick,s*3.03,1,0,2.25,3.16,d);
      }
      for(const angle of [0,pi])at(0,0,angle,()=>{
        const z=d*.5+.056;
        for(const s of [-1,1]){
          box(sill,s*2.07,.51,z,.34,1.46,.34);
          box(sill,s*2.11,1.83,z,.57,.22,.52);
          box(oxide,s*3.82,1,z,.32,5.62,.25);
          panel(coal,s*2.95,1.26,z,.76,1.76);
          panel(sill,s*2.95,3.02,z,.96,.17);
        }
        for(const i of [-1,0,1])sash(i*2.77,4.46,z,1.61,1.46);
        box(sill,0,3.64,z,.4,.55,.39);
      });
    }
    for(let j=0;j<bays;j++){
      const bay=j-(bays-1)/2,stage=Math.abs(bay)-1,x=bay*2.77;
      if(rearStreet&&Math.abs(bay)<=1)continue;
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
      if(east){
        east.cornice(w,d,eave+.07,east.africa);
        // Three lead-covered furnace vaults, separately vented. The long
        // wings added later are roofed with smaller auxiliary vaults.
        const n=rank<3?3:5,step=w/n;
        for(let i=0;i<n;i++){
          const j=i-(n-1)/2;
          east.dome(j*step,eave+.56,0,step*(j?.426:.52),true);
        }
        // The loading portal has a short projecting tiled canopy.
        const z=d/2+.32;
        box(timber,0,4.08,z,5.88,.19,.72);
        box(east.tile,0,4.27,z,6.08,.16,.84);
        for(const s of [-1,1]){
          box(oxide,s*2.65,.54,z+.1,.52,3.56,.52);
          box(sill,s*2.65,3.76,z+.1,.76,.32,.76);
        }
        return;
      }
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
    const wall=forge?brick:east?.wall??pick([0xc19775,0xb98060,0xba7959]),roof=forge?slate:0x884838;
    box(cinder,0,-.24,0,w+.5,1.16,d+.49);
    box(wall,0,.89,0,w,h-.89,d);
    for(const a of [0,pi])at(0,0,a,()=>{
      panel(oxide,0,h-.49,d/2+.03,w,.35);
      for(let i=-2;i<=2;i++)sash(i*w/5,1.54,d/2+.06,1.43,h-2.74);
      for(let i=-2;i<2;i++)box(oxide,(i+.5)*w/5,.82,d/2,.26,h-1.18,.39);
    });
    if(east){
      east.cornice(w,d,h,east.africa);
      // The flag is on the flat western workshop terrace. Its roof vent
      // occupies the opposite end, beyond the flag party's walkway.
      if(forge)east.dome(w*.27,h+.47,0,1.99,true);
      else for(const s of [-1,1]){
        const x=s*w*.235;
        box(oxide,x,h+.41,0,2.41,1.29,2.41);
        for(const a of [0,Q,pi,-Q])at(x,0,a,()=>{
          panel(soot,0,h+.91,1.22,1.72,.58);
          for(const i of [-1,0,1])panel(oak,.47*i,h+.91,1.24,.12,.61);
        });
        box(east.tile,x,h+1.7,0,2.81,.23,2.81);
      }
    }else if(forge)lantern(w,h,d);else gable(roof,h,w+.58,d+.53,d*.37,.39);
    for(const a of [Q,-Q])at(0,0,a,()=>{
      const z=w*.5+.13;
      if(!east)tri(wall,p(-d*.51,h,z),p(d*.51,h,z),p(0,h+d*.295,z));
      for(const s of [-1,1]){
        if(!east)rod(oxide,[s*d*.54,h-.03,z],[0,h+d*.305,z],.21);
        box(oxide,s*(d*.5-.14),.52,z,.5,h-.42,.41);
        panel(coal,s*2.46,1.25,z+.035,.71,2.01);
        panel(sill,s*2.46,3.26,z+.061,.91,.17);
      }
      box(sill,0,h-.25,z,d+.19,.29,.49);
      if(!east)for(let j=0;j<3;j++)panel(coal,0,h+.2+j*.31,z+.18,2.37-.43*j,.19);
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

  // Braced pine packing cases and a smaller iron-strapped consignment.
  // Build on timber skids rather than burying the bottom course in stone.
  function freight(){
    const pine=0xd39c62;
    function crate(x,y,z,a,w,h,d,banded=false){
      at(x,z,a,()=>{
        box(banded?oak:0xb77c44,0,y,0,w,h,d);
        const c=banded?iron:pine;
        for(const s of [-1,1])box(c,s*w*.397,y,0,.125,h+.062,d+.074);
        for(const edge of [0,pi])at(0,0,edge,()=>{
          for(const t of [.054,h-.105])panel(c,0,y+t,d/2+.033,w,.103);
          if(!banded)rod(pine,[-w*.37,y+.15,d/2+.05],[w*.37,y+h-.16,d/2+.05],.099);
        });
        for(const s of [-1,1])cap(timber,rect(0,y+h+.011,s*d*.16,w,.039));
        if(banded)cap(sill,rect(0,y+h+.019,0,w*.34,d*.38));
      });
    }
    for(const x of [-1.34,0,1.32])box(timber,x,.29,0,.26,.41,2.66);
    for(const s of [-1,1]){
      crate(s*.923,.70,-.548,0,1.766,1.47,1.403);
      crate(s*.911,.70,.795,0,1.741,1.08,1.11,true);
    }
    crate(.39,2.232,-.45,.067,1.96,1.18,1.13,true);
    crate(-.68,1.843,.77,-.042,1.41,.88,.88);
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

  // Delivery lodges beside the main gate face the loading apron.
  function lodge(side){
    const w=8.12,d=5.76,high=side<0;
    const h=high?5.79:4.11,tone=east?.wall??(high?0xb76949:0xc28e69);
    const front=d*.5;
    box(cinder,0,-.08,0,w+.38,1.04,d+.42);
    box(tone,0,.96,0,w,h-.96,d);
    for(const a of [0,pi])at(0,0,a,()=>{
      for(const j of [-1,0,1]){
        const x=j*2.54;
        if(high||j){
          panel(sill,x,1.1,front+.03,1.38,1.68);
          panel(coal,x,1.21,front+.06,1.12,1.45);
          panel(timber,x,1.21,front+.09,.1,1.45);
          panel(oak,x,2.19,front+.09,1.1,.13);
        }else if(a===0){
          panel(timber,0,.89,front+.03,2.16,2.31);
          for(const s of [-.45,.45])panel(oak,s,.99,front+.08,.76,2.09);
        }
        if(high){
          panel(cream,x,3.42,front+.03,1.72,1.85);
          panel(coal,x,3.55,front+.06,1.46,1.61);
          for(const t of [-.24,.24])panel(blue,x+t,3.66,front+.09,.37,1.31);
        }
      }
      if(high)box(sill,0,3.04,front,w+.1,.14,.23);
    });
    for(const s of [-1,1])at(0,0,s*Q,()=>{
      panel(timber,0,.56,w*.5+.05,1.74,2.65);
      box(cream,0,3.21,w*.5+.16,2.1,.24,.45);
      if(high)panel(coal,0,3.68,w*.5+.04,1.06,1.26);
    });
    box(east?.ashlar??oxide,0,h-.26,0,w+.27,.29,d+.32);
    if(east){
      east.cornice(w,d,h,east.africa);
      if(!east.africa)for(const x of [-1.9,1.9])east.dome(x,h+.52,0,1.69,true);
    }else{
      box(iron,0,h,0,w+.51,.26,d+.56);
      gable(high?slate:0x984c34,h+.24,w+.69,d+.7,1.76,1.39);
      if(high){
        box(oxide,1.83,h+.85,-.49,.92,1.99,.84);
        box(cinder,1.83,h+2.84,-.49,1.11,.26,1);
      }
    }
  }
  // At low tiers the western kiln is still a covered fuel stack. The
  // open bays curve around the stack bases, keeping the rear access clear.
  function coalBay(side){
    const a=side*1.06;
    const gate=sideStreet(side);
    // The fuel store sits in the wedge between the through lane and
    // the diagonal approach. Give way to the turning cart at the corner.
    if(onRoad(side*17,-9.3,2.76))return;
    const corner=onRoad(side*18.9,-10.8,2.45);
    at(side*(corner?16.78:gate?17.51:16.83),corner?-8.92:-10.07,-a,()=>k.scaled(corner?.65:gate?1:1.15,()=>{
      for(const x of [-2,2])for(const z of [-1.52,1.52])box(timber,x,.1,z,.31,3.46,.31);
      for(const i of [-1,1]){
        box(cinder,0,.37,i*1.54,3.75,1.48,.17);
        box(oak,i*1.98,.37,0,.22,1.74,3.14);
        round(coal,i*.89,.37,.06,1.31,2.16,.58,6);
      }
      box(iron,0,3.56,0,4.76,.19,3.97);
      if(east)box(east.tile,0,3.74,0,4.88,.25,4.02);
      else gable(0x794840,3.74,4.88,4.09,.9,.62);
    }));
  }
  const {lane:reserve,near,build,entries,onRoad}=GloryWorksCourt(k,false,east);
  // The same stone wears from a dark, soot-polished centre to the lighter
  // paving of the streets outside. Wheel grooves and kerbs die away first.
  const apron=east?0xbda27e:stone;
  const tones=east?[0xb29773,apron,0xc5a883,0xccad84,0xd3b184,0xe2c18f]:
    [0x988d7b,apron,0xaba08d,0xb3a58f,0xbaac96,0xd6c6ac];
  const wear=(x,z)=>Math.max(0,Math.min(1,Math.max(Math.abs(x)-4.5,Math.abs(z)-6)/11));
  // Subdivide the long straight approaches without changing the centre
  // line used by carriages or the neighbouring frontage.
  function lane(path,y,width,entry=false){
    if(!entry)reserve(path,y,width);
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i-1],dx=path[i][0]-x,dz=path[i][1]-z;
      const span=Math.hypot(dx,dz);
      if(!span)continue;
      const n=Math.ceil(span/1.45),ux=dz/span,uz=-dx/span;
      let prev;
      for(let j=0;j<=n;j++){
        const u=x+dx*j/n,v=z+dz*j/n;
        const row=[-.5,-.448,-.27,-.231,.231,.27,.448,.5].map(f=>p(u+width*f*ux,y,v+width*f*uz));
        if(prev){
          const t=wear(u-dx/(2*n),v-dz/(2*n)),stone=1+Math.round(3*t);
          const rim=t>.8?5:stone+(t>.33?1:0),rut=t>.3?stone-2:1;
          const paints=[rim,stone,rut,stone,rut,stone,rim];
          for(let b=0;b<7;b++)quad(tones[paints[b]],prev[b],row[b],row[b+1],prev[b+1]);
        }
        prev=row;
      }
    }
  }
  // Continue the front streets into the open loading court. A rear
  // entrance joins the cross-street alongside a shorter mill wing.
  const flank=side=>entries.find(e=>e.s===side&&e.b<1.66);
  const sideStreet=side=>entries.some(e=>e.s===side&&e.b>=1.82&&e.b<2.71);
  const narrow=sideStreet(-1)||sideStreet(1);
  const cross=-4.33;
  for(const {b,s,end} of entries){
    if(b<1.66){
      lane([[0,b<.81?7.48:b>1.18?2.26:.48],end],.557,3.68);
    }else if(b<2.71){
      const x=s*Math.min(21.16,Math.max(b>2.48?18.17:14.12,Math.abs(end[0])*.76));
      lane([[x,cross],end],.546,3.55);
    }else if(b<pi-.06)lane([[0,-21.59],end],.493,3.68);
  }
  // The gate drive is already surveyed as an avenue. Re-surface it
  // through the edge of the yard so its light sandstone has no blunt end.
  lane([[0,5.76],[0,20.45]],.522,5.09,true);
  const rearStreet=near(pi,pi-2.71);
  if(rearStreet)lane([[0,-4.86],[0,-17.08],[0,-19.28],[0,-22.48]],.483,3.94);
  // Two lateral gates serve every tier. Carry the loading road across the
  // apron, with dropped kerbs at the straight and diagonal entrances.
  box(cinder,0,.05,cross,43.8,.477,3.7);
  lane([[-21.9,cross],[-17,cross],[17,cross],[21.9,cross]],.536,3.7);
  // Broken bond at the loading doors. The through street gradually
  // loses its dressed kerb as it enters the apron from either side.
  for(let row=-1;row<=1;row++)for(let j=-16;j<=16;j++){
    const x=j*1.29+row*.3,t=wear(x,cross),i=(j+16+Math.abs(row))%3;
    const tile=Math.max(0,Math.min(5,Math.round(3*t)+i));
    cap(tones[tile],rect(x,.543,cross+row*.56,1.24,.52));
  }
  for(const s of [-1,1]){
    for(let j=0;j<15;j++){
      const x=s*(3.65+j*1.23),t=wear(x,cross),kerb=tones[1+Math.round(4*t)];
      if(!sideStreet(s)||Math.abs(Math.abs(x)-12.7)>2.18)
        box(kerb,x,.53,cross-1.76,1.19,.024+.085*t,.21);
      if(Math.abs(Math.abs(x)-9.43)>1.46)
        box(kerb,x,.53,cross+1.76,1.19,.024+.081*t,.21);
    }
    for(const z of [cross-1.82,cross+1.82]){
      round(oxide,s*20.6,.5,z,.24,.86,.21,6);
      round(iron,s*20.6,1.36,z,.28,.14,.27,6);
    }
  }
  // Keep occlusion local to the foot of each facade. A single quad would
  // carry the shadows of all four corners right across the sunlit entrance.
  for(let r=0;r<8;r++)for(let col=0;col<12;col++)
    cap(apron,rect((col-5.5)*1.625,.505,.37+(r-3.5)*11.63/8,1.625,11.63/8));
  for(const s of [-1,1]){
    for(let j=0;j<12;j++){
      cap(cinder,rect(s*9.42,.517,j*.96-4.94,.27,.88));
      cap(iron,rect(s*9.42,.526,j*.96-4.94,.1,.63));
    }
  }
  for(let j=0;j<9;j++)for(let i=-1;i<=1;i++){
    const z=5.54+j*.89,x=i*1.29+.16*(j%2?1:-1);
    cap(tones[1+Math.round(3*wear(x,z))+((i+j+2)%2)-(j%3===0?1:0)],rect(x,.529,z,1.22,.81));
  }
  const flecks=tones.slice(0,3);
  for(let j=0;j<110;j++){
    const x=random()*18-9,z=random()*11-5;
    cap(pick(flecks),rect(x,.511+random()*.004,z,.35+random()*.73,.28));
  }
  at(0,-10.89,0,mill);
  course(5.41,24.6,()=>stack(-5.3,-17.26,16.2+rank*1.81+random()*.63,1.81));
  if(rank>=2)course(upgrade===2?0:5.41,21.6,()=>stack(5.68,-17.26,13.54+rank*1.78+random()*.51,1.59));
  const third=onRoad(17.43,-9.1,3)
    ?rearStreet?[11.69,-17.19]:[0,-17.26]
    :[narrow?17.43:16.38,-9.1];
  if(rank>=4){
    course(0,16.9,()=>stack(...third,16.14+random()*.64,1.56));
    if(!narrow)course(0,4,()=>{
      box(clinker,14.24,-.12,-9.1,3.57,3.32,2.59);
      box(cinder,14.24,3.19,-9.1,3.57,.41,2.85);
    },4);
  }
  // Turn crosswise workshops to face the new street, retaining both
  // wings of the foundry without filling in the entrance to the yard.
  const wingFaces=[];
  function wing(side,draw){
    const e=flank(side);
    if(!e||e.b<.81)return at(side*15.1,4.82,-side*(Q+.171),draw);
    const north=e.b<=1.18,z=north?.81:11.24;
    wingFaces.push({side,x:side*15.84,z:z+(north?3.14:-3.14),yaw:north?0:pi});
    return at(side*15.84,z,north?0:pi,()=>k.scaled(.83,draw));
  }
  course(0,10.5,()=>wing(-1,()=>shop(rank>=3?11.48:11.25,6.71,rank>=3?5.76:4.88,true)),3);
  if(rank>=2)k.seeded(15,()=>course(0,9,()=>wing(1,()=>shop(rank>=4?11.62:11.53,6.65,rank>=4?5.87:4.94,false)),[2,4]));
  else {
    // Open-sided timber store before construction of the second shop.
    course(0,5.6,()=>wing(1,()=>{
      for(const z of [-2.27,2.27])for(const x of [-4.21,0,4.21])box(timber,x,0,z,.41,3.72,.41);
      if(east){
        box(timber,0,3.53,0,9.91,.23,5.88);
        box(east.tile,0,3.76,0,10.11,.16,6.03);
      }else gable(0x884838,3.53,9.91,5.88,1.84,.53);
      for(const s of [-1,1])box(timber,0,3.21,s*2.22,9.52,.44,.54);
      for(const x of [-2.26,2.26])for(let j=0;j<6;j++)box(j%2?timber:oak,x,.28+j*.37,0,4.07,.34,3.53);
    }));
  }
  for(const side of [-1,1]){
    const road=flank(side);
    if(road){
      if(road.b>.81)at(side*8.48,16.37,pi+side*.33,()=>k.scaled(.83,()=>lodge(side)));
    }else at(side*9.46,15.46,pi+side*.549,()=>lodge(side));
  }
  coalBay(-1);
  if(rank<4)course(0,5.21,()=>coalBay(1),4);
  if(!flank(1))at(9.94,9.48,.11,derrick);
  if(rank>=2&&!flank(-1))course(0,3.42,()=>at(-8.28,-.08,-.11,cart),2);
  if(!flank(-1))stores(-10.16,8.54,-.19);
  // A diagonal service road can cross the usual unloading bay. Move
  // the stack to the other side of the road, never onto the carriageway.
  const bay=flank(-1)?[5.56,.12,7.16,9.94]:[5.56];
  const landing=bay.find(z=>!onRoad(-7.42,z,2.41));
  if(landing!=null)at(-7.42,landing,-.076,freight);
  // Distinct workshops close the block around the casting floor. A
  // narrow fit beside a diagonal gate gives a two-bay store instead of
  // a long shop. The back row has solid masonry facing the furnaces.
  function annex(w,d,glazed,side){
    const h=glazed?4.72:side<0?3.76:3.27,f=d/2;
    const trim=east?.trim??sill,body=east?.wall??(glazed?brick:0xa5684a);
    box(body,0,.35,0,w,h-.35,d);
    box(oxide,0,.36,0,w+.12,.43,d+.12);
    box(trim,0,h-.24,0,w+.29,.25,d+.28);
    const n=Math.max(2,Math.round(w/(glazed?2.32:2.8))),bay=w/n;
    for(const a of [0,pi])at(0,0,a,()=>{
      for(let i=0;i<n;i++){
        const x=bay*((i+.5)-n/2);
        if(glazed){
          const ww=Math.min(1.36,bay-.69);
          panel(trim,x,1.21,f+.025,ww+.29,2.58);
          panel(blue,x,1.37,f+.05,ww,2.26);
          panel(soot,x,1.37,f+.08,.13,2.26);
          panel(iron,x,2.71,f+.09,ww,.12);
        }else{
          panel(timber,x,.43,f+.026,bay-.43,2.21);
          for(const s of [-1,1])panel(oak,x+s*.22*(bay-.4),.44,f+.056,.39*(bay-.4),2.09);
          for(const y of [1.08,2.24])panel(soot,x,y,f+.092,bay-.51,.109);
          panel(cream,x,2.63,f+.07,bay-.12,.17);
        }
      }
      for(let i=0;i<=n;i++)box(oxide,(i-n/2)*(w-.18)/n,.51,f,.21,h-.74,.28);
    });
    for(const a of [Q,-Q])at(0,0,a,()=>{
      panel(soot,0,1.61,w*.5+.04,d*.48,1.05);
      for(let j=0;j<3;j++)panel(oak,0,1.71+j*.31,w*.5+.062,d*.49,.11);
      panel(trim,0,2.65,w*.5+.07,d*.66,.16);
    });
    if(east){
      east.cornice(w,d,h,false);
      if(glazed)east.dome(-side*w*.22,h+.36,0,1.08,true);
    }else{
      gable(glazed?slate:side<0?0x79493d:0x98503e,h,w+.52,d+.49,.35*d,.37);
      if(glazed&&w>5.2){
        const y=h+d*.29;
        box(coal,0,y,0,w*.73,.72,1.17);
        for(let j=0;j<n;j++)box(ridge,(j+.5-n/2)*w*.69/n,y+.13,0,w*.57/n,.49,1.22);
        box(iron,0,y+.72,0,w*.79,.18,1.48);
      }
    }
  }
  // The long workshops continue along the alignment of the main hall;
  // loading sheds turn to the street where a neighbouring lot begins.
  if(!rearStreet)build(0,-21.29,pi,12.65,3.44,(w,d)=>annex(w,d,false,-1));
  else for(const s of [-1,1])build(s*6.23,-20.69,pi-s*.14,5.42,2.74,(w,d)=>annex(w,d,false,s));
  for(const s of [-1,1]){
    const row=(w,d)=>annex(w,d,true,s),storage=(w,d)=>annex(w,d,false,s);
    if(!flank(s))build(s*21.14,3.49,s*(Q-.167),9.04,3.23,row);
    if(sideStreet(s)||!build(s*13.48,-16.47,s*2.457,7.83,3.29,s<0?row:storage)){
      const x=s*(narrow?9.47:11.33),height=3.28+random()*1.27;
      if(!onRoad(x,-16.42,1.74))tree(x,-16.42,height);
    }
    if(!flank(s)&&!build(s*17.72,12.8,s*.876,7.06,3.37,s<0?storage:row)&&!onRoad(s*15.31,12.07,2.12))
      tree(s*15.31,12.07,3.43+random()*.96);
  }
  // Scaffolds follow the moved wing or flue during the same upgrade.
  const fronts=[];
  if(upgrade&&(wingFaces.length||rank===4&&third[1]<-10)){
    if(rank<4)fronts.push({x:0,z:-6.18,y:0,width:narrow?19.6:24.9,height:rank===2?10.15:13.65,yaw:0});
    const side=rank===3?-1:1,wingFace=wingFaces.find(f=>f.side===side);
    fronts.push({y:0,width:wingFace?10.14:12.53,height:8.16,
      ...(wingFace||{x:side*11.29,z:4.04,yaw:-side*Q})});
    for(const [x,,z] of stacks){
      const back=z<-10;
      fronts.push({x:back?x:x+2.55,z:back?z-2.31:z,width:4.46,height:15.27,yaw:back?pi:Q,y:0});
    }
  }
  return {stacks,fronts,workStyle:east?region:null,court:{floor:.524,horse:[.4,1.4,.21],gun:[0,2.3,.21]},posts:[[-4.5,-3.46],[4.5,-3.46],[-7.99,2.99],[8.3,2.59],[-3.85,8.48],
    [3.22,6.93],[-14.49,14.22],[-5.34,16.68],[6.44,15.61],[9.03,-4.17]],radius:24.5};
};
