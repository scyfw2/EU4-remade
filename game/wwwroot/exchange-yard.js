'use strict';
// A two-sided exchange. The long axes of the buildings follow the traffic
// lane, so both frontages are readable from either end of the neighbourhood.
window.GloryExchangeYard=(k,{type,depth,side,eastern})=>{
  const {at,arch,box,round,tri,quad,p,panel,gable}=k;
  const half=Math.PI/2,w=Math.min(depth-.82,9.1),signs=[-1,1];
  const stone=eastern?0xb48e65:0x9f9384,trim=eastern?0xf0d6a1:0xe7d9bc;
  const lime=eastern?0xd8b077:0xd9c39d,brick=eastern?0xba764a:0x99503a;
  const tile=eastern?0xc17446:0xa74832,slate=eastern?0x477070:0x455664;
  const wood=0x61412c,oak=0x926339,iron=0x383d42,glass=0x36464b,brass=0xe8b34b;
  const wing=(s,draw)=>at(s*7,0,-s*half,draw);
  const ends=fn=>{for(const s of signs)at(0,0,s*half,fn);};

  function windowBay(x,y,z){
    panel(trim,x,y-.12,z,1.1,1.68);
    panel(glass,x,y,z+.035,.89,1.42);
    panel(stone,x,y+.83,z+.061,.89,.1);
    panel(stone,x,y,z+.06,.075,1.41);
    box(trim,x,y-.17,z,1.26,.17,.3);
  }
  function roof(h,width,d,color,rise=1.73){
    box(wood,0,h-.18,0,width+.43,.23,d+.51);
    box(trim,0,h-.4,0,width+.31,.18,d+.25);
    gable(color,h+.05,width+.74,d+.81,rise,.93);
    box(color,0,h+rise-.02,0,width-1,.16,.21);
  }
  function chimney(x,z,y){
    const top=y+3;
    box(brick,x,0,z,1.35,top,1.35);
    box(stone,x,top-.52,z,1.48,.28,1.48);
    box(brick,x,top-.15,z,1.62,.28,1.62);
    box(iron,x,top+.14,z,.95,.04,.95);
  }
  function hall(style){
    const civic=style==='customs',market=style==='market',hoist=style==='freight';
    const h=market?5.85:civic?7.47:6.85,d=5.86,f=d/2;
    const wall=market||civic?lime:brick;
    const n=w>7.35?3:2,bay=(w-.5)/n;
    const radius=(bay-.5)/2,spring=3.68-1.18*radius;
    box(stone,0,0,0,w+.26,.49,d+.26);
    box(wall,0,.47,-.57,w,3.14,d-1.14);
    box(wall,0,3.61,0,w,h-3.61,d);
    // The arcade is recessed by a full cart step. The keystone course also
    // carries the loading floor or the customs office above.
    for(let j=0;j<=n;j++){
      const x=(j-n*.5)*bay;
      box(wall,x,.48,f-.5,.5,3.15,1);
      if(j===0||j===n)box(wall,x,.48,f-1.07,.5,3.15,.145);
      box(trim,x,.38,f-.5,.65,.36,1.17);
      box(trim,x,spring-.18,f-.5,.64,.24,1.15);
      if(j===n)break;
      const mid=x+bay/2;
      at(mid,0,0,()=>{
        at(0,f-.5,0,()=>arch(0,spring,radius,1,wall,trim));
        panel(wood,0,.49,f-1.11,bay-.57,2.38);
        if(market){
          for(let i=0;i<5;i++){
            const l=bay*(i*.2-.5),r=l+.2*bay;
            quad(i%2?trim:tile,p(l,1.89,f+.97),p(r,1.89,f+.97),p(r,2.48,f+.01),p(l,2.48,f+.01));
          }
          box(oak,0,.42,f+.53,bay-.22,.6,.72);
          for(let j=-1;j<=1;j++)round(j===0?0x7f9748:0xd59743,j*.49,1,f+.53,.31,.32,.18,5);
        }
        if(!hoist||j!==Math.floor(n/2))windowBay(0,4.1,f+.03);
        at(0,0,Math.PI,()=>windowBay(0,4.1,f+.03));
      });
    }
    box(trim,0,3.53,0,w+.28,.32,d+.32);
    ends(()=>{
      for(const x of [-1.49,1.49]){
        windowBay(x,1.11,w/2+.025);
        windowBay(x,4.09,w/2+.025);
      }
      for(const x of signs)box(stone,x*(f-.32),.44,w/2,.42,h-.79,.29);
    });
    roof(h,w,d,civic||style==='guild'?slate:tile);
    if(civic){
      at(0,f-.06,0,()=>{
        tri(trim,p(-2.49,h,.32),p(2.49,h,.32),p(0,h+1.68,.32));
        tri(stone,p(-1.91,h+.16,.36),p(1.91,h+.16,.36),p(0,h+1.42,.36));
        at(0,-.33,half,()=>gable(slate,h,1.22,4.98,1.68));
        panel(brass,0,h+.34,.41,.67,.49);
      });
    }else if(hoist){
      at(n%2?0:bay*.5,f,0,()=>{
        panel(wood,0,3.89,.04,1.63,2.23);
        panel(oak,0,3.89,.07,.1,2.23);
        box(wood,0,6.12,.73,.26,.27,1.97);
        box(iron,0,3.56,.88,.061,2.56,.061);
        crate(0,2.44,.88,1.12);
      });
    }else if(!market)chimney(-w*.28,-1.26,h-.39);
  }
  function crate(x,y,z,r){
    box(0xb3804d,x,y,z,r,r,r);
    for(const s of signs)box(wood,x+s*.37*r,y,z,.11,r+.05,r+.05);
  }
  function shed(mode){
    const stable=mode==='stable',forge=mode==='forge',d=5.03,h=3.54;
    box(stone,0,0,0,w+.21,.24,d+.12);
    box(forge?brick:wood,0,.21,-2.22,w,h,.63);
    for(const s of signs){
      const z=s*2.22;
      box(wood,0,h-.41,z,w,.31,.34);
      for(const x of [-w*.46,0,w*.46]){
        box(wood,x,.22,z,.29,h-.43,.3);
        box(stone,x,0,z,.47,.72,.46);
      }
    }
    // Exposed end trusses, with a deep overhang above the hitching rail.
    ends(()=>{
      for(const s of signs){
        const x=s*2.36,z=w*.46;
        quad(oak,p(x,h,z),p(x,h-.35,z),p(0,h+1.12,z),p(0,h+1.43,z));
      }
      box(wood,0,h-.3,w*.46,4.68,.26,.31);
      box(wood,0,h-.2,w*.46,.21,1.67,.25);
    });
    gable(forge?slate:tile,h,w+.77,d+.63,1.72,.46);
    if(forge){
      chimney(-w*.27,-.68,4.93);
      box(brick,-w*.27,.22,.22,2.62,2.68,1.46);
      panel(iron,-w*.27,.89,.97,1.62,1.36);
      panel(0xe7782a,-w*.27,.92,1,1.36,.31);
      round(wood,w*.22,.18,1.67,.59,.82);
      box(iron,w*.22,1,1.67,1.44,.4,.76);
    }else if(stable){
      box(wood,0,.25,0,.22,1.43,4.62);
      for(let j=0;j<3;j++)box(oak,0,.54+j*.43,2.23,w-.33,.21,.13);
      for(const x of signs)for(let i=0;i<2;i++){
        const z=-1.05+i*1.53;
        box(0xd2a357,x*.24*w,.22,z,1.77,.78,1.3);
        box(wood,x*.24*w,.22,z,.13,.81,1.32);
      }
      if(type!=='city-stable'){
        box(stone,0,0,3.2,3.67,.72,1.12);
        box(0x577275,0,.72,3.2,3.18,.03,.69);
      }
    }else{
      for(const s of signs){
        for(let j=0;j<2;j++)crate(s*w*.24,.24+j*1.18,-.58,1.18);
        crate(s*w*.24,.24,.74,1.18);
      }
      for(let j=-1;j<=1;j++){
        round(oak,j*1.16,0,3.07,.5,1.17);
        for(const y of [.17,.91])round(iron,j*1.16,y,3.07,.53,.12);
      }
    }
  }
  function coachGate(){
    const r=2.74,h=7.15;
    for(const s of signs){
      const x=s*3.66;
      box(lime,x,0,0,1.84,h,2.47);
      box(stone,x,0,0,2.08,.97,2.69);
      box(trim,x,3.42,0,2.02,.3,2.58);
      for(const f of signs)at(x,f*1.24,f>0?0:Math.PI,()=>{
        box(trim,0,1,0,.61,2.42,.29);
        panel(stone,0,4.38,.02,1.23,1.94);
        panel(slate,0,4.52,.05,.91,1.64);
        panel(brass,0,5.01,.09,.5,.57);
      });
    }
    arch(0,3.63,r,2.47,lime,trim);
    box(trim,0,6.83,0,9.36,.51,2.95);
    gable(slate,7.34,9.57,3.44,1.2,1.19);
    round(trim,0,7.72,0,1.2,.77,1.2);
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4;
      round(wood,Math.sin(a)*.92,8.46,Math.cos(a)*.92,.12,1.31,.12,4);
    }
    round(slate,0,9.74,0,1.36,.21,1.29);
    round(0x4c817a,0,9.95,0,1.26,.62,.93);
    round(0x679186,0,10.57,0,.93,.54,.24);
    round(brass,0,11.11,0,.21,.89,.04);
  }
  const pair=(a,b)=>{
    wing(side,a);
    wing(-side,b);
  };
  const freight=()=>hall('freight'),goods=()=>shed('goods');
  const stable=()=>shed('stable'),forge=()=>shed('forge');
  switch(type){
    case 'city-industry':pair(()=>hall('guild'),goods);break;
    case 'city-port':pair(()=>hall('customs'),goods);break;
    case 'city-city':pair(()=>hall('market'),()=>hall('customs'));break;
    case 'city-stable':pair(stable,stable);coachGate();break;
    case 'industry-stable':pair(forge,stable);break;
    case 'industry-port':pair(freight,goods);break;
    case 'industry-industry':pair(forge,freight);break;
    case 'port-stable':pair(freight,stable);break;
    case 'port-port':pair(freight,freight);break;
    case 'stable-stable':pair(stable,stable);break;
  }
};
