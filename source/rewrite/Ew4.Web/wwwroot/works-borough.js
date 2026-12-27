// Extra streets leave the market on its four original axes. Turn at the
// outside of the arcade, then follow the exact bearing of the next gate.
// The same local survey trims both European and Mediterranean shop fronts.
'use strict';
window.GloryBoroughLanes=function(k,bearing=0){
  const exits=k.plan?.exits||[],roads=[];
  const eaves=k.region==='ottoman'?.72:.33; // projecting timber balconies
  const gates=[[0,-24.65],[0,25.04],[-24.13,.62],[24.57,-.42]];
  function road(x,z,a,b,w){
    const len=Math.hypot(a-x,b-z);
    roads.push({x,z,a,b,w,u:(a-x)/len,v:(b-z)/len,len});
  }
  for(const {angle} of exits){
    const u=Math.sin(angle-bearing),v=Math.cos(angle-bearing);
    if(Math.min(Math.abs(u),Math.abs(v))<.067){
      const i=Math.abs(v)>.5?(v<0?0:1):(u<0?2:3);
      const r=Math.hypot(...gates[i]);
      gates[i]=[r*u,r*v];
      continue;
    }
    const hall=u<0&&v<0,side=hall?u/19.96<v/16.49:Math.abs(u)>Math.abs(v);
    // In the rear corner two adjacent streets must pass outside the hall
    // or minaret, even if a river has turned the town off its usual axis.
    const x=hall&&side?Math.min(-19.96,22.63*u):22.63*u;
    const z=hall&&!side?Math.min(-16.49,22.63*v):22.63*v;
    const a=side?Math.sign(u)*19.96:0,b=side?0:Math.sign(v)*19.56;
    road(x,z,26.15*u,26.15*v,3.18);
    road(a,b,x,z,2.74);
  }
  // Small streets join the avenue with a cobbled flare on both sides.
  // The narrow gutter follows the radiused corner back to the main kerb.
  function branch(x,z,a,b,w){
    k.avenue(x,z,a,b,w);
    const length=Math.hypot(a-x,b-z),u=(a-x)/length,v=(b-z)/length;
    const radius=Math.min(2.22,w*.92,length*.4);
    for(const s of [-1,1]){
      const point=(t,d)=>k.p(x+u*t+v*d*s,.501,z+v*t-u*d*s);
      let prior;
      for(let j=0;j<=7;j++){
        const h=j*Math.PI/14,dist=radius*(1-Math.sin(h)),edge=w*.5+radius*(1-Math.cos(h));
        const row=[point(dist,w*.5-.37),point(dist,edge),point(dist,edge+.2)];
        if(prior){
          k.quad(0xb7a991,prior[0],prior[1],row[1],row[0]);
          k.quad(0xd9c8aa,prior[1],prior[2],row[2],row[1]);
        }
        prior=row;
      }
    }
  }
  function draw(){
    k.seeded(208,()=>{for(const {x,z,a,b,w} of roads){
      if(Math.min(Math.abs(x),Math.abs(z))<1)branch(x,z,a,b,w);
      else k.avenue(x,z,a,b,w);
      k.round(0xb7a991,x,.42,z,w*.5,.077,w*.5,12);
    }});
    k.avenue(...gates[0],...gates[1],4.46);
    k.avenue(...gates[2],...gates[3],3.93);
  }
  // Test the rotated plot against the finite lane, not the infinite axis.
  function clear(x,z,width,depth=width,angle=0){
    const c=Math.cos(angle),s=Math.sin(angle),h=width*.5,d=depth*.5;
    for(const r of roads){
      const dx=x-r.x,dz=z-r.z,rim=r.w*.5+eaves;
      const along=dx*r.u+dz*r.v,cross=dx*r.v-dz*r.u;
      const a=Math.abs(c*r.u-s*r.v),b=Math.abs(s*r.u+c*r.v);
      if(Math.abs(cross)>rim+h*b+d*a||Math.abs(along-r.len*.5)>r.len*.5+rim+h*a+d*b)continue;
      const u=x-(r.x+r.a)*.5,v=z-(r.z+r.b)*.5;
      if(Math.abs(u*c-v*s)<=h+rim+a*r.len*.5&&Math.abs(u*s+v*c)<=d+rim+b*r.len*.5)return false;
    }
    return true;
  }
  function frontage(x,z,yaw,w,d,count){
    if(clear(x,z,w,d,yaw))return {x,z,w,d,count};
    const c=Math.cos(yaw),s=Math.sin(yaw),sign=Math.sign(x*s+z*c);
    // Shift outer terraces to the far side of a lane, or end the row
    // at the corner. Keep the original number of bays wherever possible.
    const edge=Math.abs(x*s+z*c)>18.5;
    for(const move of (edge?[1.25,2.14,0]:[0,-.62])){
      const a=x+s*move*sign,b=z+c*move*sign,depth=Math.min(d,move?3.55:d);
      for(let loss=0;loss<=w-3.45;loss+=.48)for(const side of [-1,1]){
        const i=a+c*loss*.5*side,j=b-s*loss*.5*side;
        if(clear(i,j,w-loss,depth,yaw))
          return {x:i,z:j,w:w-loss,d:depth,count:Math.max(1,Math.round(count*(w-loss)/w))};
      }
    }
  }
  // The four roads flare into a round market. The gutter and fan of setts
  // stop at each street mouth, so carts have a full lane around the plinth.
  const eastern=k.region==='ottoman'||k.region==='maghreb';
  const emblem=eastern?'stele':(Number(k.seed)&1)?'victory':'eagle';
  function square(){
    const {p,quad,tri,cap,rect,box,link,round,at,panel}=k;
    const tau=Math.PI*2,stone=eastern?0xd3b389:0xb4ab9c,
      pale=eastern?0xffe7bf:0xe5ddc8,dark=eastern?0x936842:0x70685f,
      metal=0x34524e,patina=0x537c6c,bronze=0x32443e,gilt=0xd4a54e;
    const setts=eastern?[0xcfb592,0xd8ba93,0xceaf88]:[0xbbae9b,0xb6ab9b,0xc5b4a0];
    const ray=(r,a,y)=>p(r*Math.sin(a),y,r*Math.cos(a));
    const tile=(r,d,a,b,y,c)=>quad(c,ray(r,a,y),ray(d,a,y),ray(d,b,y),ray(r,b,y));
    // Two rings in running bond and a dressed outer kerb in the four corners.
    round(dark,0,.49,0,5.9,.081,5.9,36);
    for(let j=0;j<2;j++)for(let i=0;i<36;i++){
      const a=(i+j*.5)*tau/36;
      tile(2.42+1.65*j,4.04+1.65*j,a+.003,a+tau/36-.003,.581,setts[(i*7+j)%3]);
    }
    for(let i=0;i<4;i++){
      const start=i*tau/4;
      for(let j=0;j<10;j++){
        const a=start+.415+.074*j;
        tile(5.67,5.96,a,a+.073,.596,pale);
        tile(5.96,6.18,a,a+.073,.586,dark);
      }
    }
    // Broad ashlar steps and bronze dedications visible from all four gates.
    round(dark,0,.56,0,2.67,.28,2.66,12);
    round(stone,0,.84,0,2.53,.83,2.48,12);
    round(pale,0,1.67,0,2.58,.18,2.54,12);
    // The balustrade marks the outer step in both the miniature and
    // the height field used to steer the garrison out through the market.
    for(let i=0;i<12;i++){
      const a=(i+.5)*tau/12,b=a+tau/12;
      round(bronze,2.42*Math.sin(a),.85,2.42*Math.cos(a),.115,1.63,.088,5);
      round(gilt,2.42*Math.sin(a),2.48,2.42*Math.cos(a),.139,.17,.09,5);
      quad(bronze,ray(2.37,a,2.45),ray(2.52,a,2.45),ray(2.52,b,2.45),ray(2.37,b,2.45));
      quad(metal,ray(2.52,a,2.32),ray(2.52,b,2.32),ray(2.52,b,2.45),ray(2.52,a,2.45));
    }
    box(dark,0,1.85,0,2.91,.18,2.91);
    link(stone,rect(0,1.81,0,2.51,2.51),rect(0,4.08,0,2.23,2.23));
    for(let j=0;j<4;j++)at(0,0,j*tau/4,()=>{
      box(eastern?0x37676b:bronze,0,2.03,1.21,1.62,1.68,.15);
      for(let i=0;i<3;i++)panel(gilt,0,2.35+.19*i,1.29,.88+.14*i,.057);
      round(gilt,0,3.12,1.28,.17,.28,.12,6);
      for(const s of [-1,1])box(pale,1.06*s,1.8,1.12,.24,2.29,.29);
    });
    box(dark,0,4.08,0,2.57,.19,2.57);
    box(pale,0,4.27,0,2.86,.28,2.86);
    box(stone,0,4.55,0,2.41,.27,2.41);
    if(eastern){
      // A marble inscription stone above an octagonal tiled inscription band.
      round(0x2e6267,0,4.82,0,1.26,.46,1.16);
      round(gilt,0,5.28,0,1.18,.14,1.21);
      link(pale,rect(0,5.42,0,1.8,1.8),rect(0,10.04,0,1.09,1.09));
      link(gilt,rect(0,10.04,0,1.09,1.09),rect(0,11.23,0,.03,.03));
      return;
    }
    // Elliptical rings hold the folds of the bronze gown and the eagle's breast.
    function form(colour,rows,n=8){
      let last;
      for(const [x,y,z,w,d] of rows){
        const ring=Array.from({length:n},(_,j)=>p(x+w*Math.sin(j*tau/n),y,z+d*Math.cos(j*tau/n)));
        if(last)link(colour,last,ring);
        last=ring;
      }
      cap(colour,last);
    }
    round(bronze,0,4.82,0,1.14,.27,1.06,10);
    if(emblem==='eagle'){
      round(pale,0,5.09,0,.87,1.96,.73,10);
      round(dark,0,7.05,0,.85,.23,.98,10);
      round(gilt,0,7.28,0,.94,.13,.95,10);
      form(patina,[[0,7.41,0,.31,.31],[0,7.97,0,.76,.76],[0,8.22,0,.71,.71],[0,8.67,0,.25,.25]]);
      form(bronze,[[0,8.53,0,.34,.29],[0,9.52,0,.56,.58],[0,10.15,.13,.37,.39],[.27,10.43,.34,.15,.21]]);
      form(gilt,[[.59,9.97,.61,.05,.08],[.49,10.21,.5,.23,.26],[.31,10.29,.43,.19,.14]]);
      for(const s of [-1,1]){
        quad(metal,p(0,9.96,0),p(1.19*s,10.45,0),p(2.38*s,10.07,-.34),p(.35*s,9.19,0));
        for(let j=0;j<7;j++){
          const x=1.32+j*.17,h=9.17+.22*j;
          quad(j%2?metal:patina,p(.45*s,9.35,0),p(x*s,h-.46,-.46),p((x+.35)*s,h+.09,-.48),p(.81*s,10.16,.03));
        }
      }
      return;
    }
    // Winged figure in a windblown robe, holding up a gilt laurel.
    form(metal,[[0,5.09,-.14,1.02,.84],[-.18,6.19,0,.71,.61],[.12,7.57,0,.59,.53],
      [.13,7.91,0,.48,.38],[0,8.69,0,.72,.51],[0,8.94,0,.65,.37],[0,9.07,0,.22,.23]]);
    for(let j=0;j<6;j++){
      const a=-1.26+j*.46;
      tri(patina,p(.34*Math.sin(a),7.99,.42*Math.cos(a)),p(Math.sin(a),5.12,.95*Math.cos(a)-.12),
        p(Math.sin(a+.24),5.12,.95*Math.cos(a+.24)-.12));
    }
    form(bronze,[[0,8.96,0,.2,.2],[.02,9.31,.05,.23,.23],[.1,9.53,.12,.41,.43],[.09,9.88,0,.39,.38],[0,10.05,-.05,.18,.24]]);
    round(gilt,.06,9.84,-.02,.43,.102,.46);
    form(metal,[[.58,8.57,0,.2,.21],[1.31,9.32,.36,.18,.23],[1.52,10.22,.51,.11,.14]]);
    form(patina,[[-1.12,7.49,.49,.14,.13],[-.96,8.13,.09,.2,.21],[-.63,8.95,0,.27,.22]]);
    for(const s of [-1,1]){
      for(let j=0;j<5;j++){
        const x=1.42+.22*j,h=8.77+.34*j;
        quad(j%2?bronze:metal,p(.22*s,8.06,-.29),p(x*s,h-.29,-1.14),p((x+.13)*s,h+.33,-1.27),p(.42*s,8.93,-.22));
      }
    }
    const leaf=(j,r)=>p(1.52+Math.sin(j*tau/14)*r,10.81+Math.cos(j*tau/14)*r,.51);
    for(let i=0;i<14;i++)quad(gilt,leaf(i,.54),leaf(i,.71),leaf(i+1,.71),leaf(i+1,.54));
  }
  function court(scale){
    return {bearing,scale,floor:.558,line:true,monument:{r:2.55,emblem},
      foot:[7.15,.31,.171],horse:[7.34,.18,.18],gun:[0,7.2,.19],armor:[0,7.38,.16]};
  }
  return {draw,branch,clear,frontage,square,court};
};

// A provincial market town. The four open arms of the square form the
// muster route, including in the highest tier where the suburbs close in.
window.GloryBorough=function(k){
  const {tier,course,seeded,region,random,pick,p,at,scaled,tri,quad,rect,cap,box,round,panel,
    gable,streetTree,avenue,paving,terrace,arch}=k;
  const pi=Math.PI,q=pi/2,faces=[0,q,pi,-q];
  const low=tier<3,rich=tier>=5,south=region==='south',rhein=region==='rhine',
    english=region==='england',flemish=region==='flanders';
  const stone=0xb1a18c,granite=0x877f71,cream=0xf1e2bf,oak=0x69442e,glass=0x354352;
  const lead=0x454e5d,verdigris=0x47756b,gilt=0xe3b254;
  const wall=english?0xa76850:flemish?0xbe7753:rhein?0xdbbe91:south?0xe0b07d:0xdcccb2;
  const roof=south?0xb44f30:rhein?0x944732:flemish?0x4d5965:lead;
  const clockWall=rhein?0xba765e:english?0xe8dcc5:flemish?0xc38260:wall;
  const scale=.84+Math.min(6,tier-1)*.026;
  const bearing=english?-q:flemish?q:0;
  const lanes=GloryBoroughLanes(k,bearing);
  const posts=[];
  let banner;
  function post(x,z){
    const point=p(x,0,z);
    posts.push([point[0],point[2]]);
  }
  function tree(x,z,h){
    if(!lanes.clear(x,z,2.7))return;
    if(!south)return streetTree(x,z,h);
    // Clipped cypresses alongside the southern loggia.
    round(oak,x,0,z,.24,1.55,.19,5);
    round(0x35462a,x,1.35,z,.54,h*.46,.91,7);
    round(0x496036,x,h*.46+1.35,z,.91,h*.67,.13,7);
  }
  function dial(y,z){
    const ring=(a,r,lift)=>p(Math.cos(a)*r,y+Math.sin(a)*r,z+lift);
    const center=p(0,y,z+.04);
    for(let i=0;i<12;i++){
      const a=i*pi/6,b=a+pi/6;
      quad(gilt,ring(a,1.14,0),ring(b,1.14,0),ring(b,.94,.04),ring(a,.94,.04));
      tri(0x323a41,ring(a,.94,.04),ring(b,.94,.04),center);
      tri(cream,ring(a-.05,.9,.06),ring(a+.05,.9,.06),ring(a,.72,.06));
    }
    for(const a of [.57,2.3])
      quad(cream,ring(a-q,.1,.08),ring(a-.06,.75,.08),ring(a+.06,.75,.08),ring(a+q,.1,.08));
  }
  function clockTower(y){
    // The tower rises from the centre of the ridge. A deep reveal under
    // each cornice keeps the clock readable at a grazing view angle.
    const top=y+(low?4.1:rich?7.4:5.6);
    box(clockWall,0,y-2,0,4.18,top-y+2,4.18);
    box(stone,0,top-3.24,0,4.41,.26,4.41);
    for(const a of faces)at(0,0,a,()=>{
      box(cream,1.95,y-1.33,2.11,.31,top-y+1.33,.26);
      dial(top-1.55,2.135);
      if(!low)for(const x of [-.57,.57]){
        panel(glass,x,y+.36,2.12,.69,top-y-3.94);
        for(let j=0;j<(rich?5:2);j++)panel(lead,x,y+.63+j*.51,2.14,.72,.138);
      }
    });
    box(granite,0,top-.19,0,4.5,.23,4.5);
    box(cream,0,top,0,4.81,.37,4.81);
    let peak=top+.37;
    function step(color,h,r,s,n=8){
      round(color,0,peak,0,r,h,s,n);
      peak+=h;
    }
    if(english||south){
      step(roof,.86,3.58,2.33,4);
      box(0x3d3935,0,peak,0,2.74,2.53,2.74);
      for(const a of faces)at(0,0,a,()=>{
        for(let j=0;j<5;j++)panel(granite,0,peak+.19+j*.4,1.42,2.49,.13);
        box(cream,1.37,peak,1.37,.52,2.54,.52);
      });
      box(cream,0,peak+2.51,0,3.73,.35,3.73);peak+=2.86;
      if(south)step(roof,3.25,2.94,.22,4);
      else{
        step(verdigris,.86,2.02,1.81);
        step(verdigris,.77,1.81,1.32);
        step(verdigris,.53,1.32,.44);
      }
    }else if(flemish||rhein){
      step(lead,1.38,3.69,2.47,4);
      step(verdigris,.7,2.19,1.37);
      step(verdigris,.86,1.37,1.89);
      step(verdigris,1.11,1.89,1.66);
      step(verdigris,1.45,1.66,.61);
      if(flemish){
        step(lead,1.2,.52,.59);
        step(verdigris,1.71,.92,.13);
      }
    }else{
      step(lead,1.24,3.79,2.68,4);
      step(roof,low?2.72:4.71,2.68,.98,4);
      step(lead,.48,1.09,.44);
      step(verdigris,1.68,.5,.14);
    }
    step(gilt,.49,.36,.29,6);
    banner=p(0,peak,0);
  }
  function guildHall(){
    const height=low?6.84:rich?9.46:7.76;
    const rise=south?1.81:rhein||flemish?3.63:2.73;
    box(granite,0,-.2,0,14.64,.84,7.45);
    box(stone,0,.64,0,14.5,.22,7.28);
    box(wall,0,.86,-.91,14,height-.86,5.13);
    box(wall,0,3.98,0,14,height-3.98,7);
    // A continuous shadowed gallery. Both side arches open onto the steps.
    for(let i=-2;i<=2;i++){
      const x=i*2.67;
      at(x,3.19,0,()=>arch(0,2.78,1.06,.66,wall,cream));
      panel(i===0?oak:glass,x,.86,1.68,1.58,2.58);
      panel(stone,x,2.85,1.71,1.62,.11);
    }
    for(let j=0;j<6;j++){
      const x=(j-2.5)*2.67;
      box(stone,x,.86,3.19,.76,.4,.85);
      box(cream,x,1.26,3.19,.55,2.8,.66);
      box(stone,x,2.63,3.19,.76,.23,.91);
    }
    for(const a of faces)at(0,0,a,()=>{
      const long=a===0||a===pi,n=long?5:3,z=long?3.54:7.04;
      for(let j=0;j<n;j++){
        const x=(j-(n-1)/2)*(long?2.67:2.13);
        if(a!==0&&(a===pi||j!==0)){
          panel(glass,x,1.65,z,1.02,1.56);
          panel(cream,x,1.5,z+.02,1.32,.15);
        }
        for(const y of rich?[4.75,7.15]:[4.67]){
          panel(cream,x,y-.14,z,1.59,2.09);
          panel(glass,x,y,z+.03,1.23,1.78);
          panel(stone,x,y,z+.05,.1,1.79);
          panel(stone,x,y+1.14,z+.06,1.25,.09);
          if(a===0)box(cream,x,y-.22,z,1.9,.14,.41);
        }
        if(rhein){
          panel(oak,x-.98,4.31,z+.07,.18,height-4.31);
          const a=x-.84,b=x+.79;
          quad(oak,p(a,4.19,z+.08),p(a+.23,4.19,z+.08),
            p(b+.23,4.51,z+.08),p(b,4.51,z+.08));
        }
      }
    });
    box(cream,0,4.02,0,14.31,.29,7.28);
    box(granite,0,height-.24,0,14.24,.23,7.35);
    box(cream,0,height,0,14.53,.22,7.46);
    gable(roof,height+.22,14.9,7.75,rise,flemish||rhein?0:1.56);
    if(flemish)for(const side of [1,-1])for(let i=0;i<4;i++)
      box(wall,side*7.14,height+.21+i*.91,0,.51,1.09,7.83-1.75*i);
    if(!low)for(const x of [-5.61,5.61]){
      box(stone,x,height+1,0,.86,rise,.93);
      box(lead,x,height+rise+1,0,1.06,.26,1.18);
    }
    clockTower(height+rise+.33);
  }

  function stall(x,z,a,color){
    at(x,z,a,()=>{
      box(oak,0,.36,0,3.22,.95,1.64);
      for(const x of [-1.48,1.48])box(oak,x,.42,0,.15,2.99,.16);
      for(let i=0;i<7;i++){
        const left=i*.53-1.855,right=left+.53;
        const paint=i%2?cream:color;
        for(const sign of [1,-1]){
          const front=1.4*sign,a=sign===1?left:right,b=sign===1?right:left;
          const l=p(a,2.57,front),r=p(b,2.57,front);
          quad(paint,l,r,p(b,3.45,0),p(a,3.45,0));
          quad(paint,p(a,2.29,front),p(b,2.29,front),r,l);
        }
      }
      for(const x of [-.93,0,.93])
        box(pick([0x73893f,0xc38c45,0xaa5736]),x,1.31,.19,.78,.23,.98);
    });
  }
  function market(){
    // Leave the central thoroughfare free of tables and trees.
    const stripe=south?0x9d4134:english?0x455779:0x855047;
    cap(granite,rect(0,.515,0,26.5,10.3));
    cap(0xc2b49d,rect(0,.54,0,26.1,9.94));
    for(const x of [-10.37,-5.22,5.22,10.37]){
      for(const z of [-2.53,2.53]){
        const colour=pick([0xb0a490,0xb9ae98,0xbcaf96]);
        cap(colour,rect(x,.558,z,4.96,4.68));
      }
    }
    lanes.square();
    if(tier>=2)course(.28,3.5,()=>stall(-6.52,4.43,-.03,stripe),2);
    if(tier>=3)course(.28,3.5,()=>stall(-11.12,4.18,.05,0x5d7867),3);
    if(tier>=5)course(.28,3.5,()=>stall(10.78,-4.97,-.25,stripe),5);
  }
  function garden(x,z,a){
    if(!lanes.clear(x,z,6.44,4.21,a))return;
    at(x,z,a,()=>{
      cap(0x75804a,rect(0,.4,0,6.16,3.91));
      for(const s of [-1,1]){
        box(granite,s*3.03,.09,0,.21,1,4.15);
        box(stone,s*3.03,1.09,0,.28,.1,4.15);
        tree(s*1.46,-.51,3.1+random()*2.93);
      }
      for(let i=-2;i<=2;i++)
        round(pick([0x607339,0x4c5c30]),i*1.18,.18,1.43,.78,.89+random()*.9,.6,5);
    });
  }
  function customsPost(sign){
    if(!lanes.clear(sign*3.77,24.12,3.3))return;
    at(sign*3.77,24.12,-sign*.06,()=>{
      box(granite,0,0,0,2.89,.62,2.99);
      box(wall,0,.62,0,2.68,3.05,2.74);
      for(const a of faces)at(0,0,a,()=>{
        if(a===-sign*q)panel(oak,0,.61,1.39,1.26,2.39);
        else panel(glass,0,1.46,1.4,1.13,1.44);
        box(cream,1.22,.64,1.32,.26,2.97,.2);
      });
      box(cream,0,3.41,0,2.94,.32,2.96);
      round(roof,0,3.73,0,2.34,2.37,.58,4);
      round(gilt,0,6.1,0,.23,.53,.09,6);
    });
  }
  function quarters(){
    function row(stage,x,z,x2,z2,depth,count,stories){
      const dx=x2-x,dz=z2-z,length=Math.hypot(dx,dz);
      const lot=lanes.frontage((x+x2)/2,(z+z2)/2,Math.atan2(-dz,dx),length,depth,count);
      if(!lot)return;
      const a=dx*lot.w/(2*length),b=dz*lot.w/(2*length);
      // A row keeps its lot widths, plaster and roof tiles when its neighbours
      // gain a storey. Existing shop fronts stand while upper floors are rebuilt.
      const floor=k.upgrade===3&&stage<=2?3.44:0;
      const stages=stage===1?3:stage===2?[2,3]:stage;
      seeded(Math.round(x*100),()=>course(floor,11.9,()=>
        terrace(lot.x-a,lot.z-b,lot.x+a,lot.z+b,lot.d,lot.count,stories),stages));
    }
    const dense=tier>=4,floors=low?2:tier===7?4:3;
    const slant=(random()-.5)*1.4;
    // Height changes on the same plot read as an upgrade at map distance.
    const xHall=south?-9.23:-10.07,zHall=-9.24;
    course(3.32,28,()=>at(xHall,zHall,slant*.085,guildHall),[3,5]);
    if(english){
      row(1,15.93,-3.65,15.9,-12.34,4.55,2,floors);
      row(1,4.11,7.86,16.74,7.99,5.14,3,floors);
      if(!low)course(.2,4,()=>{for(let j=0;j<3;j++)tree(11.12,-7.89-j*2.4,3.49);},3);
    }else if(rhein||flemish){
      row(1,14.91,-3.68,17.41,-12.63,4.38,2,floors);
      row(1,4.27,7.58,16.06,10.11,4.78,3,floors);
    }else{
      row(1,15.87,-3.48,15.16+slant,-13.07,4.95,2,floors);
      row(1,4.07,9.87,16.32,7.88+slant,5.23,3,floors);
    }
    row(1,-16.83,8.34+slant,-4.26,10.85,4.44,3,floors);
    if(tier>=2){
      row(2,3.95,-16.55,12.75,-15.63,4.51,2,floors);
      row(2,-12.67,-16.55,-3.41,-17.71,4.61,2,floors);
    }else{
      course(0,7,()=>{
        garden(7.32,-15.44,.17);
        garden(-8.31,-14.91,-.24);
      },2);
    }
    seeded(20,()=>tree(-15.46,3.71,4.73));
    if(tier>=3){
      row(3,-17.61,12.98,-5.52,16.73,4.04,3,2);
      row(3,5.14,16.39,17.04,14.24,4.53,3,floors-1);
      course(0,5,()=>{tree(6.07,4.28,4.22);tree(9.69,3.57,4.39);},3);
    }else{
      seeded(21,()=>course(0,7,()=>{
        garden(11.71,14.88,.28);
        garden(-11.69,15.31,-.37);
      },3));
    }
    if(dense){
      row(4,-20.8,-11.38,-21.39,-3.42,4.21,2,3);
      row(4,21.91,-3.21,21.48,-11.41,3.68,2,3);
      row(4,-20.71,3.58,-20.15,10.8,4.07,2,3);
      row(4,20.82,11.61,21.66,3.73,4.18,2,3);
    }
    if(rich){
      row(5,-11.68,20.39,-3.89,22.07,3.72,2,3);
      row(5,3.72,21.67,12.32,20.11,3.66,2,3);
      row(5,3.32,-22.04,11.9,-20.64,3.73,2,3);
    }
    if(tier>=6){
      row(6,-12.45,-20.57,-3.47,-22.48,3.93,2,3);
      row(6,-18.91,-15.79,-15.38,-19.24,3.61,1,3);
      row(6,15.21,-19.19,18.81,-15.55,3.68,1,3);
    }
    if(tier===7)for(const sign of [-1,1])customsPost(sign);
    if(tier<=5)seeded(23,()=>course(0,6,()=>{
      tree(-16.85,-15.54,4.22);
      tree(15.72,-16.01,5.09);
    },6));
    seeded(22,()=>{
      for(const [x,z] of [[-4.05,6.37],[4.12,-11.25],[7.79,-11.85],[3.7,-8.4],
        [18.7,-13.22],[-19.02,13.83],[18.51,13.39],[-12.65,18.17]])
        tree(x,z,3.41+random()*1.31);
    });
    if(!low)course(0,7,()=>{
      for(const side of [-1,1])garden(15.92*side,17.99,side*.74);
    },3);
  }
  at(0,0,bearing,()=>scaled(scale,()=>{
    paving(21.45);
    lanes.draw();
    lanes.branch(-2.17,6.49,-19.65,3.69,2.05);
    lanes.branch(2.22,-11.79,12.08,-10.43,2.14);
    if(tier>=3)seeded(4,()=>course(0,.54,()=>lanes.branch(2.37,13.54,19.47,11.34,1.92),3));
    seeded(5,market);
    seeded(6,quarters);
    for(const z of [5.2,12.6,20.7,-8.67,-18.91])post(0,z);
    for(const x of [-19.51,-8.54,7.38,17.68])post(x,0);
  }));
  return {posts,banner,court:lanes.court(scale),radius:low?22.5:tier<=4?24:26};
};
