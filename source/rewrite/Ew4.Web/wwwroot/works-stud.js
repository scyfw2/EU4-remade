// One shared horse silhouette for the paddock and the riverside towpath.
window.GloryStudHorse=function(k,x,z,a,size,body,mane,grazing){
  'use strict';
  const {p,at,scaled,cap,link,round}=k;
  const pi=Math.PI,pale=0xebdcbc,coal=0x29262a;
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
};

// Remount depot. The front paddocks leave an unobstructed route from the
// gatehouse to the muster ground, with two cross passages behind the rails.
window.GloryStud=function(k){
  'use strict';
  const {tier,upgrade,course,seeded,region,random,pick,p,at,scaled,line,tri,quad,rect,cap,box,round,panel,gable,streetTree,arch}=k;
  const pi=Math.PI,half=pi/2,pace=3.78,bays=tier<2?2:3;
  const east=region==='ottoman'||region==='maghreb'?GloryEasternWorks(k):null;
  const tree=east?.palm??streetTree;
  const oak=0x835539,wood=0xab7948,dark=0x533a2e,pale=0xebdcbc,stone=0x9c8974,
    glass=0x36414a,coal=0x29262a,brass=0xe3b759,hay=0xd4a153;
  const coat=east?.wall??pick(region==='england'?[0xb07760,0xa9694c]:[0xd8ab78,0xe0be86,0xd9b58b]);
  const tiles=pick(region==='south'||region==='rhine'?[0x9e492f,0xb66340]:[0x536172,0x515968,0x5f6766]);
  const copper=0x567872,shutter=pick([0x526454,0x495e52,0x6e4b35]);

  // The turnout pens retain their sand footing. The muster court is paved.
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
  const {lane:access,build,onRoad,traffic,fieldGate}=GloryWorksCourt(k,true,east);
  access([[0,-22.42],[0,-18.43],[0,-15.32]],.259,4.61);
  if(fieldGate)access([[0,17],[0,22.42]],.259,4.42);
  // Broken-bond limestone setts laid under the existing wagon track.
  // Step the paving in towards the gate so the two sand pens stay open.
  seeded(381,()=>{
    const slabs=east?[0xd6c5a3,0xdcc39a,0xcdb58e,0xe0cfac]:[0xc5bdac,0xb7b2a9,0xbdb6a8,0xaea99d,0xafa798,0xc7bdaa];
    for(let j=0;j<22;j++){
      const z=j*1.07-7.4;
      const halfWidth=z<-.5?14.15:z<2?9.3:z<11?6.6:5.82;
      let x=-halfWidth;
      while(x<halfWidth-.07){
        const width=Math.min(halfWidth-x,x===-halfWidth&&j%2?1.06:1.83+.48*random());
        cap(pick(slabs),rect(x+width/2,.242,z,width-.07,1));
        x+=width;
      }
      for(const s of [-1,1])cap(0x98917f,rect((halfWidth+.19)*s,.246,z,.31,1.02));
    }
  });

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
    GloryStudHorse(k,x,z,a,size,body,mane,grazing);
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
  // Reserve both pens at the first level. A later upgrade then opens
  // the same gate and brings a new horse to the same plot without moving
  // the first paddock. Prefer the original pasture, then the gate lodge
  // site to the south, then the northern hay store on steeper approaches.
  function pasture(side){
    const west=side<0;
    const lots=west?[[12.52,6.67,5.93,6.3]]:[[12.69,9.49,5.22,4.97]];
    lots.push([11.41,13.18,5.27,5.28],[11.17,15.65,5.22,4.97],
      [10.31,16.55,4.68,4.77],[14.63,1.91,5.22,4.97],[14.81,.58,4.79,4.68]);
    const [u,z,rx,rz]=lots.find(([x,z,rx,rz])=>!onRoad(side*x,z,Math.max(rx,rz)+.45))||lots.at(-1);
    return {x:side*u,z,rx,rz};
  }
  const left=pasture(-1),right=pasture(1);
  if(k.plan)k.plan.paddocks=[left,right];
  function occupied(x,z,r){
    const lot=x<0?left:right;
    return Math.hypot(x-lot.x,z-lot.z)<Math.max(lot.rx,lot.rz)+r+.28||onRoad(x,z,r);
  }
  ring(left.x,left.z,left.rx,left.rz,12);
  remount(left.x-1.99,left.z+2.09,.22,1.03,0x9e502d,0x352621,false);
  remount(left.x+.54,left.z-2.21,pi+.28,.94,0xe0d8c5,0x827b75,true);
  if(tier>=2){
    ring(right.x,right.z,right.rx,right.rz,10);
    remount(right.x+.74,right.z+1.28,pi-.35,1.04,0x523227,0x231f20,false);
    if(tier>=3)remount(right.x+.17,right.z-1.82,pi-.08,.92,0xb26439,0x442c23,false);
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
      if(east)east.arch(0,spring,.04,r,r*1.04,0,glass);
      else for(let i=0;i<8;i++){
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
    if(east){
      east.cornice(width,7.35,6.69,east.africa);
      // Shelter the stall fronts beneath a timber gallery. Keep the centre
      // of each wing clear for the flag bearer and the roof access hatch.
      box(oak,0,5.54,4.46,width,.17,1.61);
      box(east.tile,0,5.71,4.46,width+.12,.18,1.79);
      for(let j=0;j<=count;j++){
        const x=(j/count-.5)*(width-.33);
        box(stone,x,.28,5,.49,.72,.49);
        box(pale,x,1,5,.28,4.19,.28);
        box(east.ashlar,x,5.19,5,.56,.35,.55);
      }
    }else{
      box(dark,0,6.6,0,width+.63,.22,8);
      gable(tiles,6.8,width+.8,8.3,2.6,1.23);
      box(dark,0,9.33,0,width-1.45,.19,.29);
    }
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
        if(east){
          // Small exhaust hoods above each stall run along the rear wall.
          box(east.ashlar,0,7.1,-2.16,1.58,1.04,1.32);
          panel(glass,0,7.48,-1.48,1.16,.46);
          box(pale,0,8.14,-2.16,1.77,.2,1.53);
        }else if(i%2||tier>=4)at(0,2.63,0,()=>{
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
    if(east)east.arch(0,4.55,0,3.28,3.19,9.2);
    else arch(0,4.55,3.28,9.2,coat,pale);
    for(const s of [-1,1]){
      box(coat,s*4.13,0,0,1.7,top,9.2);
      for(const a of [0,pi])at(0,0,a,()=>{
        box(stone,s*4.16,0,4.62,1.94,1.1,.72);
        box(pale,s*3.6,1,4.66,.61,3.58,.31);
        box(pale,s*4.15,4.34,4.57,1.9,.4,.83);
        for(let j=0;j<7;j++)panel(pale,s*4.68,1+j,4.69,.67,.88);
      });
    }
    if(east){
      for(const a of [0,pi])at(0,0,a,()=>{
        for(const s of [-1,1]){
          panel(east.tile,s*4.14,5.06,4.63,.27,2.88);
          box(pale,s*4.67,7.85,4.74,.63,.35,.63);
        }
        panel(east.tile,0,8.03,4.64,8.73,.19);
      });
      const roof=east.cornice(9.97,9.23,top,east.africa);
      if(tier===1)return;
      // The watch pavilion is raised in stages without blocking the arch.
      const h=tier===2?1.49:3.17;
      box(coat,0,roof-.62,0,5.6,h+.62,5.6);
      for(let j=0;j<4;j++)at(0,0,j*half,()=>{
        for(const s of [-1,1]){
          const x=s*1.17;
          panel(dark,x,roof-.28,2.82,1.21,h-.57);
          east.arch(x,roof+h-.86,2.84,.61,.56,0,dark);
          for(let t=0;t<h-.66;t+=.4)panel(wood,x,roof+t-.16,2.87,1.28,.1);
        }
      });
      east.cornice(5.61,5.61,roof+h);
      east.dome(0,roof+h+.52,0,2.69);
      if(tier>=3)for(const x of [-3.97,3.97])for(const z of [-3.58,3.58]){
        box(east.ashlar,x,roof-.65,z,1.21,2.3,1.21);
        box(pale,x,roof+1.65,z,1.44,.19,1.44);
        round(east.tile,x,roof+1.84,z,.95,.86,.12,4);
      }
      return;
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
  // A pair of diagonal bays joins the long range to the side stables.
  // The flag terrace and the tower keep their old sockets as wings grow.
  at(0,-11.83,0,()=>{
    for(const side of [-1,1])at(side*(5+pace),0,0,()=>range(2));
    course(upgrade===2?8.4:11.6,upgrade===2?17:20,gatehouse);
  });
  if(tier>=2)for(const side of [-1,1]){
    if(!occupied(side*14.4,-9.27,3.97))
      course(0,9.52,()=>at(side*14.4,-9.27,-side*.78,()=>scaled(.91,()=>range(1))),2);
  }
  // Saddlery, straw ricks and troughs sit off the cross-passage.
  if(tier>=3&&!occupied(17.12,-1.98,4.22))course(0,8.62,()=>at(17.12,-1.98,-1.43,()=>scaled(.84,()=>range(2))),3);
  if(tier>=4&&!occupied(-17.23,-2.84,3.59))course(0,8.62,()=>at(-17.23,-2.84,1.38,()=>scaled(.70,()=>range(2))),4);
  function straw(x,z,r){
    round(0xb78238,x,.08,z,r*.78,1.19*r,r,10);
    round(hay,x,.08+1.19*r,z,r*1.09,1.34*r,r*.24,10);
    round(oak,x,.08+2.53*r,z,.109,.54,.1,5);
    for(let i=0;i<8;i++)at(x,z,i*pi/4,()=>{
      tri(0xe4b962,p(-.18,r*1.16,r*1.07),p(.09,r*1.24,r*1.11),p(0,r*2.1,r*.57));
    });
  }
  function stack(x,z,r){
    if(!occupied(x,z,r+.13))straw(x,z,r);
  }
  if(tier<4)course(0,6,()=>{stack(-17.09,-3.69,1.94);stack(-14.77,-1.34,1.37);},4);
  if(tier<3)course(0,6.54,()=>{stack(16.97,-3.67,2.12);stack(14.18,-1.35,1.56);},3);
  if(tier===1&&!onRoad(right.x,right.z,2.23))course(0,12.5,()=>tree(right.x+2.22,right.z-2.33,8.23),2);
  seeded(100,()=>{
    for(const [x,z] of [[-18.45,.62],[-13.26,-14.74],[13.41,-14.45],[18.47,3.01]]){
      if(!occupied(x,z,2.2))tree(x,z,4.39+random()*1.38);
    }
    if(tier===1)course(0,6.92,()=>{
      for(const side of [-1,1])if(!occupied(side*15.74,-9.75,2))tree(side*15.74,-9.75,5.62);
    },2);
  });
  for(const [x,z] of [[-7.33,-6.58],[7.33,-6.58]]){
    box(stone,x,.12,z,3.51,1.12,1.46);
    box(0x637876,x,1.24,z,3.06,.04,1.12);
    for(const s of [-1,1])box(pale,x,1.22,z+s*.66,3.56,.22,.16);
  }
  // Loose-cut fodder is pinched by two turns of rope. Leave the troughs,
  // turnout gates and the mounted column's two files unobstructed.
  function fodder(x,z,angle,stack){
    const gold=0xe8bf69,cut=0xc39140;
    at(x,z,angle,()=>{
      function bundle(x,y,z,a){
        at(x,z,a,()=>{
          const n=8;
          const ring=(u,r)=>Array.from({length:n},(_,j)=>{
            const t=(j+.5)*pi/4;
            return p(u,y+r*Math.cos(t),r*Math.sin(t));
          });
          let prev=ring(-1.56,.621);
          cap(cut,[...prev].reverse());
          for(const [u,r,paint] of [[-.75,.50,hay],[-.62,.502,oak],[0,.646,gold],[.64,.501,hay],
              [.78,.51,oak],[1.52,.617,gold]]){
            const row=ring(u,r);
            k.link(paint,prev,row);prev=row;
          }
          cap(cut,prev);
          // Individual straw tips keep the ends from reading as logs.
          for(const s of [-1,1])for(let j=0;j<8;j++){
            const u=s*(j%2?1.49:1.46),h=(j%3)*.14,v=.13*(j-3.5);
            tri(j%2?gold:hay,p(u,y+h+.09,v-.08),p(u,y+h+.11,v+.074),
              p(s*(1.64+.17*Math.sin(j*4)),y+h,v));
          }
        });
      }
      bundle(0,.798,stack?-.632:0,.023);
      if(stack){
        bundle(-.064,.797,.615,-.018);
        bundle(.17,1.817,-.011,.087);
      }
      for(let j=0;j<20;j++){
        const a=2.4*j;
        at(Math.sin(a)*(1.43+j%4*.17),Math.cos(a)*(stack?1.32:.93),a*.7,
          ()=>cap(j%2?gold:cut,rect(0,.266,0,.18+(j%6)*.077,.078)));
      }
    });
  }
  const ricks=[[8.07,-4.12],[-7.87,-4.08]].filter(([x,z])=>!occupied(x,z,2.11));
  ricks.forEach(([x,z],i)=>fodder(x,z,i?.19:-.083,!i));
  // Open field gates. Both leaves fold back to keep the mounted column clear.
  for(const side of [-1,1]){
    const pasture=side<0?left:right;
    const x=side*(pasture.z>14?4.13:4.93);
    box(stone,x,0,17.41,1.76,.87,1.74);
    box(coat,x,.85,17.41,1.29,2.95,1.37);
    box(pale,x,3.8,17.41,1.62,.42,1.65);
    round(east?.tile??stone,x,4.22,17.41,1.1,.54,.43,4);
    round(pale,x,4.76,17.41,.39,.51,.24,8);
    // Open brick shelters follow the flank of the paddock. Their low
    // eaves preserve a clear view of the horses behind the entrance.
    const front=side<0?-.50:.436;
    const xFront=Math.sin(front)*18.73,zFront=Math.cos(front)*18.73;
    if(!occupied(xFront,zFront,3.34))at(xFront,zFront,pi+front,()=>{
      const w=side<0?6.74:5.84;
      box(stone,0,.11,0,w+.13,.42,3.03);
      box(coat,0,.51,-1.32,w,2.98,.31);
      for(const end of [-1,1]){
        box(coat,end*(w/2-.12),.45,0,.28,3.21,2.73);
        box(oak,end*(w/2-.14),.48,1.32,.35,3.06,.35);
        box(pale,end*(w/2-.14),3.32,1.32,.48,.33,.47);
      }
      box(wood,0,3.49,0,w+.45,.31,3.42);
      if(east){
        east.cornice(w,2.94,3.56,east.africa);
        east.arch(0,2.51,1.37,w*.41,.81,0,dark);
      }else gable(tiles,3.76,w+.69,3.79,1.24,.79);
      for(const end of [-1,1]){
        at(end*w*.244,-1.49,pi,()=>{
          panel(dark,0,1.52,0,1.53,1.29);
          for(let j=-1;j<=1;j++)panel(oak,j*.46,1.53,.02,.16,1.27);
        });
        box(0xb28951,end*w*.217,.52,.12,w*.39,.88,1.95);
        box(hay,end*w*.217,1.4,.12,w*.39,.19,1.95);
      }
    });
    at(x-side*.76,17.26,half*side*.87,()=>{
      const dx=side*2.03;
      for(let j=0;j<=4;j++)box(oak,side*j*1.02,.67,0,.18,2.33,.16);
      for(const y of [.77,2.5])box(wood,dx,y,0,4.26,.29,.27);
      for(const angle of [0,pi])at(dx,0,angle,()=>brace(wood,-2,.94,2,2.51,.096,.21));
    });
  }
  // A cart arriving from a paved street loses its kerbs and rolls over
  // increasingly sandy setts before reaching the hoof-worn centre track.
  seeded(101,()=>{
    const earth=[0xc6a576,0xc4a579,0xc1a47b,0xc1a682,0xbfa78a,0xbba68e,0xbaa994,0xbaab97];
    const ruts=[0xb59060,0xb2936a,0xb09570,0xb29b79,0xb29d81,0xb49e85,0xb4a189,0xb5a58e];
    const kerbs=[0xc3a174,0xc4a479,0xc4a985,0xc6ae90,0xcab598,0xd0bca1,0xd5c4a8,0xd9c8aa];
    const setts=[0xb69d7a,0xbfa585,0xc0a88b,0xc2ae93,0xc8b69c,0xc5b59f,0xb4a48f];
    const fade=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
    const mix=(a,b,t)=>a+(b-a)*t;
    // One continuous profile through the arch. Only a road that really
    // meets the field gate is surfaced; the other runs out into meadow.
    function spine(z,v){
      const open=z>0&&!fieldGate;
      const stone=open?0:fade((Math.abs(z)-7.6)/11.9),trail=open?fade((z-16.3)/6.1):0;
      const x=.25*Math.sin(z*.33)*(1-stone);
      const w=mix(2.6+.19*Math.cos(.55*z),z<0?2.61:2.52,stone);
      const y=.27+.247*stone-trail*(.076+.09*Math.abs(v));
      return p(x+w*v*(1-.42*trail),y,z);
    }
    function surface(rows,vertex,wear){
      const tracks=[-1,-.91,-.53,-.39,.39,.53,.91,1];
      let old;
      for(let j=0;j<=rows;j++){
        const t=j/rows,edge=wear(t);
        const line=tracks.map(v=>vertex(t,v));
        if(old)for(let i=0;i<7;i++){
          const palette=i===0||i===6?kerbs:i===2||i===4?ruts:earth;
          quad(palette[Math.round(7*edge)],old[i],line[i],line[i+1],old[i+1]);
        }
        old=line;
      }
      // Offset the joints in the last courses. Setts thin out towards
      // the crossing and a few broken pieces remain in the wheel grooves.
      for(let j=0;j<rows;j++){
        const a=(j+.08)/rows,b=(j+.93)/rows,t=(a+b)/2;
        const wearAt=wear(t);
        if(wearAt<.025)continue;
        const count=j%2?4:5;
        for(let i=0;i<count;i++){
          if(random()>wearAt*.93)continue;
          const u=-.89+1.78*i/count,v=u+1.73/count;
          const lift=(t,v)=>{const a=vertex(t,v);a[1]+=.012;return a;};
          quad(setts[Math.min(6,Math.floor(4*wearAt+random()*3))],lift(a,u),lift(b,u),lift(b,v),lift(a,v));
        }
      }
    }
    const trunk=()=>surface(56,(t,v)=>spine(t*44.8-22.4,v),t=>
      t>.5&&!fieldGate?0:fade((Math.abs(t*44.8-22.4)-7.6)/11.9));
    if(fieldGate)trunk();
    else k.verge(trunk,(x,y,z)=>{
      // Grass reclaims the softer shoulders first. The two wheel lines
      // outlast the centre of the track by about one paving course.
      const shoulder=Math.min(1,Math.abs(Math.abs(x)-1.12));
      return .96*fade((z-12.9+1.64*shoulder+.23*Math.sin(x*8))/9.6);
    });
    for(const {path,width} of traffic){
      if(path.at(-1)[0]===0)continue;
      const [a,b,c]=path,dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
      const ux=dx/length,uz=dz/length,side=Math.sign(dx),w=width/2;
      const rear=a[1]<-15,stop=c||b;
      const tail=c?Math.hypot(c[0]-b[0],c[1]-b[1]):0,total=length+tail;
      const tx=c?(c[0]-b[0])/tail:ux,tz=c?(c[1]-b[1])/tail:uz;
      const bend=Math.min(2.2,tail*.42),cross=Math.max(.25,Math.abs(ux));
      const mouth=Math.min((2.18+w*Math.abs(uz))/cross+2.71,length-bend-.2);
      const arc=(u,v,w,t)=>mix(mix(u,v,t),mix(v,w,t),t);
      function lane(t,v){
        const d=t*total;
        const y=rear?.537:.283+.24*fade((d-5.2)/14);
        const r=v*(w+.32*fade((d-total+6)/5));
        // An almost parallel gate is already inside the central lane.
        // Start under its surface instead of folding a flared kerb back.
        if(!c&&(length<5.4||Math.abs(ux)<.4))
          return p(d*ux+uz*r,y-.044*(1-fade(3*t)),a[1]+d*uz-ux*r);
        if(d<mouth){
          // Both kerbs flare out with a tangent onto the main track. On
          // an oblique approach the inner and outer radii are different.
          const h=d/mouth,x=side*2.12;
          const z=a[1]+(x*uz-r)/ux;
          return p(arc(x,x,ux*mouth+uz*r,h),y,
            arc(z-side*v*2.3,z,a[1]+uz*mouth-ux*r,h));
        }
        if(c&&d>length-bend&&d<length+bend){
          const h=(d-length+bend)/(2*bend);
          return p(arc(b[0]-ux*bend+uz*r,b[0]+(uz+tz)*r/2,b[0]+tx*bend+tz*r,h),y,
            arc(b[1]-uz*bend-ux*r,b[1]-(ux+tx)*r/2,b[1]+tz*bend-tx*r,h));
        }
        if(c&&d>=length+bend)return p(stop[0]+tx*(d-total)+tz*r,y,stop[1]+tz*(d-total)-tx*r);
        return p(a[0]+d*ux+uz*r,y,a[1]+d*uz-ux*r);
      }
      surface(Math.ceil(total*1.28),lane,t=>rear?1:fade((t*total-4.8)/13.4));
    }
    for(let i=0;i<56;i++){
      const [x,y,z]=spine(random()*22-10,(random()-.5)*1.84);
      at(x,z,random()*.52-.26,()=>cap(i%3?0xb79869:0xd7b881,
        rect(0,y+.024,0,.21+random()*.35,.11+random()*.21)));
    }
  });
  // Flagstones outside each stall and at the water troughs.
  for(const side of [-1,1])for(let row=0;row<3;row++)seeded(108+side*4+row,()=>{
    for(let j=0;j<bays*3;j++){
      const x=side*(5.48+1.25*j)+row*.19;
      const paint=pick([0xa69d90,0xb9b2a5,0xb7b1a5,0xc9c2b4]);
      const tile=()=>cap(paint,rect(x,.315,-7.83+.86*row+Math.max(0,j-5)*.59,1.18,.78));
      if(j>=6)course(0,.69,tile,2);else tile();
    }
  });
  if(tier===1)course(0,2.06,()=>{
    // Two cavalletti in the future second paddock.
    at(right.x-.19,right.z-.49,.26,()=>{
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
  // The haylofts behind the main range have open timber bays, with a
  // smaller tack room attached only on a sheltered flank of the yard.
  function hayloft(w,d,barn){
    const f=d*.5,count=Math.max(2,Math.round(w/2.97)),step=w/count;
    const h=barn?4.15:3.46;
    box(stone,0,.34,0,w+.19,.26,d+.17);
    box(coat,0,.54,-f+.15,w,h-.58,.3);
    for(const side of [-1,1]){
      box(coat,side*(w/2-.18),.57,0,.36,h-.57,d);
      at(side*w/2,0,side*half,()=>{
        panel(wood,0,1.39,.017,d*.52,1.33);
        panel(dark,0,1.48,.042,d*.44,1.15);
        for(let i=-1;i<=1;i++)panel(oak,i*d*.13,1.48,.064,.12,1.15);
      });
    }
    if(!barn)box(coat,0,.57,0,w-.52,h-.62,d-.04);
    for(let i=0;i<=count;i++){
      const u=i*step-w/2;
      box(pale,u,.55,f-.12,.32,.82,.36);
      box(oak,u,1.37,f-.11,.24,h-1.34,.22);
      if(i===count)break;
      const x=u+step*.5;
      // The loft hatch faces outward, directly above the loading bay.
      at(x,0,pi,()=>{
        panel(pale,0,1.01,f+.018,step*.7,1.92);
        panel(barn?oak:shutter,0,1.14,f+.043,step*.61,1.64);
        brace(dark,-step*.25,1.2,step*.25,2.69,f+.09,.13);
      });
      if(barn){
        for(let j=0;j<(i%2?2:3);j++){
          box(j===1?0xb08747:hay,x,.61+j*.72,-.13,step-.53,.69,d*.64);
          for(const s of [-1,1])box(oak,x+s*step*.19,.61+j*.72,-.13,.096,.72,d*.65);
        }
        for(const s of [-1,1])brace(oak,x+s*(step*.5-.10),h-.94,x+s*.3,h-.11,f,.19);
      }else{
        panel(pale,x,.65,f+.02,step*.8,2.42);
        panel(wood,x,.67,f+.04,step*.7,2.16);
        panel(shutter,x,.66,f+.06,step*.61,1.46);
        panel(dark,x,2.11,f+.08,step*.62,.65);
      }
    }
    box(wood,0,h-.29,f,w+.33,.27,.29);
    if(east)east.cornice(w,d,h,false);
    else{
      const roof=barn?0xa3573a:tiles;
      box(dark,0,h,0,w+.31,.18,d+.36);
      gable(roof,h+.15,w+.56,d+.53,d*.38,.52);
      box(oak,0,h+.12+d*.38,0,w-.44,.13,.16);
    }
  }
  for(const side of [-1,1]){
    // Leave the full rear arch clear and avoid both paddock entrances.
    build(side*7.39,-19.38,pi-side*.16,7.39,3.73,(w,d)=>hayloft(w,d,true));
    const tack=(w,d)=>hayloft(w,d,false);
    if(!occupied(side*21.62,-1.58,3.41))build(side*21.62,-1.58,side*half,8.37,3.08,tack);
    build(side*18.82,-10.86,side*2.14,7.29,3.18,tack);
    if(side<0&&!occupied(-18.59,11.65,2.09))build(-18.59,11.65,-.982,6.48,3.2,(w,d)=>hayloft(w,d,true));
  }
  const fronts=[];
  if(tier>1){
    fronts.push({x:0,z:-5.96,width:9.56,height:tier===2?13.25:15.35,yaw:0,y:0});
    if(tier===2)for(const s of [-1,1])fronts.push({x:s*11.89,z:-6.36,width:4.18,height:8.62,yaw:-s*.78,y:0});
    else fronts.push({x:tier===3?13.62:-14.05,z:tier===3?-1.41:-2.36,width:6.43,height:7.25,yaw:tier===3?-1.43:1.38,y:0});
  }
  return {horses,rails,pen,paddock:right,fronts,workStyle:east?region:null,court:{floor:.262,horse:[0,2,.24],gun:[0,2.2,.24]},posts:[[1.48,-4.17],[-1.49,-3.82],[-10.38,-4.35],[10.74,-4.35],
    [-4.86,4.26],[5.23,4.96],[-2.53,12.66],[2.42,12.66],[-3.17,20.29],[3.17,20.29]],radius:25};
};
