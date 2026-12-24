// Remount depot. The front paddocks leave an unobstructed route from the
// gatehouse to the muster ground, with two cross passages behind the rails.
window.GloryStud=function(k){
  'use strict';
  const {tier,upgrade,course,seeded,region,random,pick,p,at,scaled,line,tri,quad,rect,cap,link,box,round,panel,gable,streetTree,arch}=k;
  const pi=Math.PI,half=pi/2,pace=3.78,bays=tier<2?2:3;
  const oak=0x835539,wood=0xab7948,dark=0x533a2e,pale=0xebdcbc,stone=0x9c8974,
    glass=0x36414a,coal=0x29262a,brass=0xe3b759,hay=0xd4a153;
  const coat=pick(region==='england'?[0xb07760,0xa9694c]:[0xd8ab78,0xe0be86,0xd9b58b]);
  const tiles=pick(region==='south'||region==='rhine'?[0x9e492f,0xb66340]:[0x536172,0x515968,0x5f6766]);
  const copper=0x567872,shutter=pick([0x526454,0x495e52,0x6e4b35]);

  // Light ochre in the school, darker soil worked by the horses near the rails.
  function yard(x,z,w,d,base,tread,edge){
    const n=32,rings=[[],[],[],[]];
    for(let i=0;i<n;i++){
      const a=2*pi*i/n,values=[.66+random()*.09,.83+random()*.08,.96+random()*.08,1.12+random()*.09];
      for(let j=0;j<4;j++){
        const t=values[j],xx=x+w*t*Math.sin(a),zz=z+d*t*Math.cos(a);
        rings[j].push(p(xx,base-(j===3?.75:j*.018),zz));
      }
    }
    cap(tread,rings[0]);
    for(let j=0;j<3;j++)for(let i=0;i<n;i++){
      const b=(i+1)%n;
      quad(j===2?edge:j===1?tread:0xb18e60,rings[j][i],rings[j+1][i],rings[j+1][b],rings[j][b]);
    }
    for(let i=0;i<32;i++){
      const a=random()*2*pi,r=.3+random()*.54;
      at(x+Math.sin(a)*w*r,z+Math.cos(a)*d*r,a,()=>
        cap(i%3?0xc9a673:0xa9845a,rect(0,base+.012,0,.23+random()*.66,.1+random()*.15)));
    }
  }
  yard(0,1,20.4,20.6,.22,0xc09b68,0xa8946d);

  // Short swept sections keep a readable horse profile at map scale. The
  // stance is asymmetric, with one hind hoof relaxed and one foreleg advanced.
  const horses=[],rails=[];
  let pen;
  function section(draw){
    const from=k.mark();
    draw();
    return {from,to:k.mark()};
  }
  function remount(x,z,a,size,body,mane,grazing){
    const from=k.mark();
    at(x,z,a,()=>scaled(size,()=>{
      function sweep(col,sections,n=6){
        let previous;
        for(let i=0;i<sections.length;i++){
          const [x,y,z,h,w=h]=sections[i],u=sections[Math.max(0,i-1)],v=sections[Math.min(i+1,sections.length-1)];
          const angle=Math.atan2(v[1]-u[1],v[0]-u[0]);
          const ring=[];
          for(let j=0;j<n;j++){
            const t=j*2*pi/n,r=h*Math.cos(t);
            ring.push(p(x-Math.sin(angle)*r,y+Math.cos(angle)*r,z+Math.sin(t)*w));
          }
          if(previous)link(col,previous,ring);else cap(col,[...ring].reverse());
          previous=ring;
        }
        cap(col,previous);
      }
      const waist=2.98;
      sweep(body,[[-1.91,waist+.04,0,.28],[-1.53,waist,0,.65,.63],[-.99,waist,0,.68,.64],
        [-.24,waist-.15,0,.72,.68],[.57,waist-.04,0,.76,.62],[1.06,waist+.04,0,.61,.55],[1.36,waist,0,.23]],8);
      sweep(mane,[[-1.69,3.3,0,.2],[-2.1,2.99,0,.22],[-2.2,2.21,.06,.19],[-2.34,1.4,.16,.15],[-2.51,1.01,.23,.04]],5);
      for(const side of [-1,1])for(const fore of [false,true]){
        const xx=fore?.92:-1.23,s=side*.375,rest=side*(fore?.16:-.18),foot=xx+rest-(fore?.07:.26);
        sweep(body,[[xx,3.02,s,fore?.3:.4],[xx+(fore?-.12:.18),2.44,s,.27],
          [xx+rest*.68-(fore?.03:.3),1.64,s,.154],[foot-.09,.85,s,.1],[foot,.64,s,.135]],5);
        sweep(fore&&side<0?pale:mane,[[foot-.09,.99,s,.11],[foot+.01,.59,s,.12]],5);
        round(coal,foot+.05,.36,s,.164,.25,.129,6);
      }
      if(grazing){
        sweep(body,[[.77,3.06,0,.55],[1.46,2.96,0,.53,.41],[1.96,2.37,0,.38,.32],[2.22,1.82,0,.29,.24]]);
        sweep(mane,[[.7,3.57,0,.14],[1.51,3.4,0,.15],[2.04,2.83,0,.12],[2.45,1.88,0,.1]],5);
      }else{
        sweep(body,[[.73,3.05,0,.61,.54],[1.19,3.73,0,.49,.39],[1.48,4.27,0,.38,.32],[1.69,4.5,0,.29,.27]]);
        sweep(mane,[[.48,3.65,0,.16],[.91,4.17,0,.2],[1.31,4.62,0,.14],[1.62,4.68,0,.11]],5);
      }
      const h=grazing?1.74:4.43,b=grazing?2.23:1.71,run=grazing?-.03:.69,drop=grazing?1.03:.78;
      sweep(body,[[b-.19,h+.08,0,.24],[b+.06,h-.05,0,.35,.28],
        [b+run*.67,h-drop*.62,0,.22,.19],[b+run,h-drop,0,.19,.2]]);
      sweep(mane,[[b+run*.88,h-drop*.89,0,.209],[b+run+.03,h-drop-.026,0,.19]],5);
      for(const sign of [-1,1]){
        const ex=b+(grazing?.24:-.09);
        sweep(body,[[ex,h+.12,sign*.13,.105],[ex+(grazing?.29:.06),h+(grazing?.22:.55),sign*.18,.018]],4);
        round(coal,b+(grazing?.25:.22),h-.12,sign*.26,.058,.096,.066,4);
      }
    }));
    horses.push({from,to:k.mark(),x,z,yaw:a,size,grazing});
  }

  // Pale rail caps and mortised posts around two non-identical turnout rings.
  function fence(x,z,u,v,hinge=false){
    line(x,z,u,v,span=>{
      const n=Math.ceil(span/4.65);
      for(let i=0;i<n;i++){
        const xx=span*(i/n-.5);
        box(dark,xx,0,0,.31,2.63,.35);
        box(wood,xx,2.59,0,.34,.14,.37);
      }
      const slats=()=>{for(const y of [1.12,2.1])box(wood,0,y,.03,span,.23,.18);};
      if(hinge)Object.assign(hinge,section(slats));else slats();
    });
  }
  function ring(x,z,rx,rz,count){
    const mark=upgrade===tier&&x>0;
    const fill=()=>yard(x,z,rx*1.02,rz*1.015,.38,0xbaa073,0x899256);
    if(mark)pen=section(fill);else fill();
    const pts=Array.from({length:count},(_,i)=>{
      // Centre the right-hand gate on the access lane, with a post on each side.
      const a=(i+(x>0?0:.5))*2*pi/count;
      return [x+rx*Math.sin(a),z+rz*Math.cos(a)];
    });
    pts.forEach((q,i)=>{
      const end=pts[(i+1)%count];
      if(!mark)return fence(...q,...end);
      const hinge=i===2?{x:q[0],z:q[1]}:null;
      rails.push({...section(()=>fence(...q,...end,hinge)),hinge});
    });
  }
  ring(-13.45,6.95,6.85,7.21,12);
  remount(-15.51,9.3,.22,1.03,0x9e502d,0x352621,false);
  remount(-11.98,4.46,pi+.28,.94,0xe0d8c5,0x827b75,true);
  if(tier>=2){
    ring(13.65,9.56,5.53,5.43,10);
    remount(13.81,10.77,pi-.35,1.04,0x523227,0x231f20,false);
    if(tier>=3)remount(12.86,7.67,pi-.08,.92,0xb26439,0x442c23,false);
  }

  // Facade boards, stable doors and upper-storey slatted loft vents. The
  // fanlights are inset, while the centre arch is open all the way through.
  function brace(col,x,y,u,v,z,w){
    const a=Math.atan2(v-y,u-x),s=.5*w*Math.sin(a),c=.5*w*Math.cos(a);
    quad(col,p(x+s,y-c,z),p(u+s,v-c,z),p(u-s,v+c,z),p(x-s,y+c,z));
  }
  function stall(x,z,r){
    const spring=3.75;
    at(x,z,0,()=>{
      panel(dark,0,.6,.01,r*2,spring-.6);
      for(let i=0;i<8;i++){
        const curve=(j,radius,d)=>p(radius*Math.cos(j*pi/8),spring+radius*Math.sin(j*pi/8),d);
        tri(glass,p(0,spring,.03),curve(i,r,.03),curve(i+1,r,.03));
        quad(i===3||i===4?stone:pale,curve(i,r,.05),curve(i,r+.26,.05),curve(i+1,r+.26,.05),curve(i+1,r,.05));
      }
      panel(pale,0,3.63,.08,2*r+.6,.18);
      for(const s of [-1,1]){
        panel(pale,s*(r+.13),.61,.07,.26,3.13);
        panel(shutter,s*r*.48,.76,.05,r*.87,2.19);
        panel(wood,s*r*.48,2.82,.073,r*.9,.16);
        brace(wood,s*.11,.87,s*(r-.11),2.76,.08,.12);
        for(let j=0;j<2;j++)panel(wood,s*(.23+j*.49),2.92,.06,.095,.72);
      }
    });
  }
  function range(count){
    const width=count*pace;
    box(stone,0,-.12,0,width+.32,1.12,7.73);
    box(coat,0,.91,0,width,5.61,7.35);
    for(const h of [5.31,6.37])box(pale,0,h,0,width+.27,.24,7.79);
    box(dark,0,6.6,0,width+.63,.22,8);
    gable(tiles,6.8,width+.8,8.3,2.6,1.23);
    box(dark,0,9.33,0,width-1.45,.19,.29);
    for(let i=0;i<count;i++){
      const x=(i+.5)*pace-width/2;
      stall(x,3.7,1.23);
      at(x,0,0,()=>{
        panel(dark,0,5.7,3.72,1.27,.5);
        for(let i=-1;i<=1;i++)panel(wood,i*.31,5.7,3.75,.11,.5);
        at(0,-3.71,pi,()=>{
          panel(pale,0,1.7,0,2.12,2.93);
          panel(glass,0,1.95,.04,1.59,2.4);
          panel(wood,0,1.92,.07,.14,2.44);
          panel(wood,0,3.07,.08,1.6,.16);
          panel(dark,0,5.68,.06,1.52,.55);
        });
        if(i%2||tier>=4)at(0,2.63,0,()=>{
          box(oak,0,6.8,0,1.71,1.42,1.89);
          panel(dark,0,7.03,.97,1.25,1.02);
          for(const x of [-.3,0,.3])panel(wood,x,7.08,.99,.12,.95);
          at(0,0,half,()=>gable(tiles,8.22,2.24,2.04,.79,.09));
        });
      });
    }
    for(const sign of [-1,1])at(sign*(width/2+.04),0,sign*half,()=>{
      for(const x of [-1.85,1.85]){
        panel(pale,x,2,0,1.62,2.65);
        panel(glass,x,2.2,.035,1.3,2.21);
        panel(dark,x,2.2,.078,.11,2.21);
        panel(dark,x,3.33,.09,1.32,.15);
      }
    });
  }
  function gatehouse(){
    const top=4.55+3.28*1.18;
    arch(0,4.55,3.28,9.2,coat,pale);
    for(const s of [-1,1]){
      box(coat,s*4.13,0,0,1.7,top,9.2);
      for(const a of [0,pi])at(0,0,a,()=>{
        box(stone,s*4.16,0,4.62,1.94,1.1,.72);
        box(pale,s*3.6,1,4.66,.61,3.58,.31);
        box(pale,s*4.15,4.34,4.57,1.9,.4,.83);
        for(let j=0;j<7;j++)panel(pale,s*4.68,1+j,4.69,.67,.88);
      });
    }
    box(pale,0,top,0,10.33,.4,9.75);
    box(oak,0,top+.4,0,10.8,.24,9.91);
    gable(tiles,top+.63,11.36,10.43,3.5,2.29);
    for(const a of [0,pi])at(0,0,a,()=>{
      box(pale,0,7.27,4.68,.82,1.26,.52);
      if(tier>=2){
        tri(pale,p(-4.2,8.96,4.97),p(4.2,8.96,4.97),p(0,11.84,4.97));
        tri(coat,p(-3.08,9.19,5),p(3.08,9.19,5),p(0,11.36,5));
        at(0,3.31,half,()=>gable(tiles,8.98,3.87,8.73,2.98));
        // Octagonal clock with gilt bezel and two hands.
        const edge=(i,r,d)=>p(r*Math.cos(i*pi/8),10.06+r*Math.sin(i*pi/8),d);
        for(let i=0;i<16;i++){
          tri(pale,p(0,10.06,5.31),edge(i,.85,5.31),edge(i+1,.85,5.31));
          quad(dark,edge(i,.85,5.32),edge(i,.99,5.32),edge(i+1,.99,5.32),edge(i+1,.85,5.32));
        }
        brace(coal,0,10.06,.42,10.43,5.34,.12);
        brace(coal,0,10.06,-.29,10.67,5.35,.11);
      }
    });
    if(tier<2)return;
    const tall=tier>=3,y=tall?15:13;
    box(pale,0,10.36,0,3.28,y-10.36,3.28);
    for(let j=0;j<4;j++)at(0,0,j*half,()=>{
      panel(glass,0,11.98,1.69,2.09,y-12.19);
      if(tall)for(let h=12.1;h<14.81;h+=.36)panel(wood,0,h,1.74,2.1,.11);
      box(pale,1.43,11.33,1.43,.64,y-11.33,.64);
    });
    box(dark,0,y,0,3.94,.38,3.94);
    round(copper,0,y+.38,0,3.05,1.34,1.29,4);
    round(copper,0,y+1.72,0,1.31,tall?2.7:1.6,.21,8);
    const vane=y+(tall?4.42:3.32);
    round(brass,0,vane,0,.29,.53,.19,6);
    if(tier>=4){
      round(dark,0,vane,0,.083,1.83,.08,5);
      box(brass,0,vane+1.21,0,2.78,.15,.16);
      for(const a of [0,pi])at(0,0,a,()=>{
        tri(brass,p(-1.95,vane+1.22,.13),p(-.84,vane+.7,.13),p(-.84,vane+1.74,.13));
      });
    }
  }
  at(0,-11.83,0,()=>{
    for(const s of [-1,1])course(0,9.52,()=>at(s*(5+bays*pace/2),0,0,()=>range(bays)),2);
    course(upgrade===2?8.4:11.6,upgrade===2?17:20,gatehouse);
  });

  // Saddlery, straw ricks and troughs sit off the cross-passage.
  if(tier>=3)course(0,8.62,()=>at(17.8,-2.09,-half,()=>scaled(.88,()=>range(2))));
  if(tier>=4)at(-17.95,-3.55,half,()=>scaled(.71,()=>range(2)));
  function straw(x,z,r){
    round(0xb78238,x,.08,z,r*.78,1.19*r,r,10);
    round(hay,x,.08+1.19*r,z,r*1.09,1.34*r,r*.24,10);
    round(oak,x,.08+2.53*r,z,.109,.54,.1,5);
    for(let i=0;i<8;i++)at(x,z,i*pi/4,()=>{
      tri(0xe4b962,p(-.18,r*1.16,r*1.07),p(.09,r*1.24,r*1.11),p(0,r*2.1,r*.57));
    });
  }
  if(tier<4){
    straw(-18,-4.09,2.17);straw(-14.8,-2.54,1.54);
  }else{
    straw(-20.35,-8.85,1.82);straw(-18.55,-11.32,1.38);
  }
  if(tier<3)course(0,6.54,()=>{straw(16.97,-4.46,2.31);straw(14.18,-1.61,1.61);},3);
  if(tier===1)course(0,12.5,()=>streetTree(15.8,5.6,8.23),2);
  seeded(100,()=>{for(const [x,z] of [[-21.4,1.18],[-9.93,-18.36],[13.22,-18.36],[21.67,3.25]]){
    streetTree(x,z,5.56+random()*2.42);
    for(let i=0;i<3;i++)round(i%2?0x7b893c:0x556437,x+i-1,.04,z+.87,.84,.96+random(),.39,6);
  }});
  for(const [x,z] of [[-7.33,-6.58],[7.33,-6.58]]){
    box(stone,x,.12,z,3.51,1.12,1.46);
    box(0x637876,x,1.24,z,3.06,.04,1.12);
    for(const s of [-1,1])box(pale,x,1.22,z+s*.66,3.56,.22,.16);
  }
  // Open field gates. Both leaves fold back to keep the mounted column clear.
  for(const side of [-1,1]){
    const x=side*4.93;
    box(stone,x,0,17.41,1.76,.87,1.74);
    box(coat,x,.85,17.41,1.29,2.95,1.37);
    box(pale,x,3.8,17.41,1.62,.42,1.65);
    round(stone,x,4.22,17.41,1.1,.54,.43,4);
    round(pale,x,4.76,17.41,.39,.51,.24,8);
    fence(x+side*.73,17.42,x+side*6.26,16.95);
    box(oak,x+side*6.26,0,16.95,.35,2.72,.36);
    at(x-side*.76,17.26,half*side*.87,()=>{
      const dx=side*2.03;
      for(let j=0;j<=4;j++)box(oak,side*j*1.02,.67,0,.18,2.33,.16);
      for(const y of [.77,2.5])box(wood,dx,y,0,4.26,.29,.27);
      for(const angle of [0,pi])at(dx,0,angle,()=>brace(wood,-2,.94,2,2.51,.096,.21));
    });
  }
  // A hoof-worn lane runs under the arch and through both open gates. Two
  // tracks curve gently toward the road. They fade to turf at the perimeter.
  function lane(z){
    const curve=Math.max(0,z-10)/15;
    return .45*Math.sin(z*.26)+1.26*curve;
  }
  for(let j=-23;j<25;j++){
    const frame=z=>{
      const x=lane(z),y=.262-.34*Math.max(0,(Math.abs(z-1)-20)/4),r=2.57+.35*Math.cos(.54*z);
      const end=Math.max(0,(Math.abs(z-1)-19)/5);
      return [-r,-1.45,-1.06,1.06,1.45,r].map(dx=>
        p(x+dx*(1-.44*end),y-end*.053*Math.abs(dx),z));
    };
    const back=frame(j),front=frame(j+1);
    for(let i=0;i<5;i++){
      const dirt=i===1||i===3?0xb79164:i===2?0xcaac79:0xc19e6c;
      quad(dirt,front[i],front[i+1],back[i+1],back[i]);
    }
  }
  seeded(101,()=>{for(let i=0;i<72;i++){
    const z=random()*42-20,x=lane(z)+(i%2===0?1:-1)*(.37+random()*2.83);
    at(x,z,random()*.52-.26,()=>cap(i%3?0xb79869:0xd7b881,
      rect(0,.283,0,.21+random()*.35,.11+random()*.21)));
  }});
  // Flagstones outside each stall and at the water troughs.
  for(const side of [-1,1])for(let row=0;row<3;row++)seeded(108+side*4+row,()=>{
    for(let j=0;j<bays*3;j++){
      const x=side*(5.48+1.25*j)+row*.19;
      const paint=pick([0xb19e80,0xb9a589,0xb9aa97,0xc8b59c]);
      const tile=()=>cap(paint,rect(x,.315,-7.83+.86*row,1.18,.78));
      if(j>=6)course(0,.69,tile,2);else tile();
    }
  });
  if(tier===1)course(0,2.06,()=>{
    // Two cavalletti in the future second paddock.
    at(12.5,9,.26,()=>{
      for(const z of [-1.45,1.45]){
        for(const end of [-1,1])at(3.19*end,z,half,()=>{
          for(const a of [0,pi])at(0,0,a,()=>{
            brace(oak,-.71,.22,.63,1.88,.08,.29);
            brace(wood,.71,.22,-.63,1.88,.11,.29);
          });
        });
        box(oak,0,1.14,z,7.49,.32,.32);
      }
    });
  },2);
  return {horses,rails,pen,court:{floor:.262,horse:[0,2,.24],gun:[0,2.2,.24]},posts:[[1.48,-4.17],[-1.49,-3.82],[-10.38,-4.35],[10.74,-4.35],
    [-4.86,4.26],[5.23,4.96],[-2.53,12.66],[2.42,12.66],[-3.17,20.29],[3.17,20.29]],radius:25};
};
