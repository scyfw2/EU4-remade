// Hand-built quarters for the 3D map. Units are map coordinates, Y up.
// Static faces are grouped by paint so the map can bake them into its terrain batches.
(function () {
  'use strict';
  const pi=Math.PI, quarter=pi/2;
  const walls=[0xf0d8a7,0xdec198,0xf2e1be,0xc49672,0xf4d3a2];
  const roofs=[0xb74f31,0x9f3829,0xcd693f,0x983c29,0xbc5c35];
  const slate=0x46586a, stone=0xb6a793, chalk=0xe3d5b8, ash=0x796e60;
  const tiles=0x773c31, brick=0xb26850, oak=0x795139, beams=0x583828;
  const shade=0x443e40, pane=0x435260, brass=0xedb954, green=0x52745a;

  const regional=style=>style==='ottoman'||style==='maghreb';
  function build(THREE,kind,level,seed,name,landmark,field,upgrade=0,style=null,river=null,plan=null,boats=null) {
    return assemble(THREE,{kind,level,seed,name,landmark,field,upgrade,style,river,plan,boats});
  }
  function street(THREE,seed,draw,name,landmark){
    return assemble(THREE,{kind:'street',level:1,seed,draw,name,landmark});
  }
  function assemble(THREE,{kind,level,seed,name,landmark,field,upgrade,style,river,plan,draw,boats}){
    const tier=Math.min(7,Math.max(1,Math.floor(+level)||1));
    const title=String(name||'').toLowerCase();
    let rng=0x8779241;
    for(const c of String(seed??name??kind))rng=Math.imul(rng^c.charCodeAt(0),16777619);
    function random(){rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;}
    // Each block keeps its neighbours' paint and planting independent of
    // how many random details were added to this particular extension.
    const origin=rng;
    function seeded(id,draw){
      const saved=rng;
      rng=Math.imul(origin^id,2654435761)>>>0;
      draw();
      rng=saved;
    }
    const pick=colors=>colors[Math.floor(random()*colors.length)];
    let faces=new Map();
    let ox=0,oz=0,yaw=0,c=1,s=0,scale=1;
    const p=(x,y,z)=>[ox+scale*(c*x+s*z),scale*y,oz+scale*(-s*x+c*z)];
    function at(x,z,a,draw) {
      const x0=ox,z0=oz,a0=yaw,c0=c,s0=s;
      [ox,,oz]=p(x,0,z);
      yaw+=a;c=Math.cos(yaw);s=Math.sin(yaw);
      draw();
      ox=x0;oz=z0;yaw=a0;c=c0;s=s0;
    }
    // Keep the painter's local origin and heading even inside a rotated
    // street or scaled landmark. Standalone previews retain the whole model.
    function afloat(waterY,forward,draw){
      if(!boats)return draw();
      const solid=faces;
      faces=new Map();
      const pivot=p(0,waterY,0),[u,,v]=forward;
      draw();
      const positions=[],colors=[];
      for(const [paint,points] of faces){
        const tint=new THREE.Color(paint);
        positions.push(...points);
        for(let j=0;j<points.length;j+=3)colors.push(tint.r,tint.g,tint.b);
      }
      faces=solid;
      boats.push({positions,colors,pivot,forward:[c*u+s*v,0,c*v-s*u]});
    }
    function tri(color,a,b,d) {
      if(!faces.has(color))faces.set(color,[]);
      faces.get(color).push(...a,...b,...d);
    }
    function quad(color,a,b,d,e) {
      tri(color,a,b,d);
      if(d!==e)tri(color,a,d,e);
    }
    // Ring vertices run counter-clockwise viewed from above, starting at the near left.
    const rect=(x,y,z,w,d)=>[p(x-w/2,y,z+d/2),p(x+w/2,y,z+d/2),p(x+w/2,y,z-d/2),p(x-w/2,y,z-d/2)];
    function cap(color,points) {
      for(let i=2;i<points.length;i++)tri(color,points[0],points[i-1],points[i]);
    }
    function link(color,bottom,top) {
      for(let i=0;i<bottom.length;i++){
        const j=(i+1)%bottom.length;
        quad(color,bottom[i],bottom[j],top[j],top[i]);
      }
    }
    function box(color,x,y,z,w,h,d) {
      const top=rect(x,y+h,z,w,d);
      link(color,rect(x,y,z,w,d),top);
      cap(color,top);
    }
    function round(color,x,y,z,r,h,topR=r,n=8) {
      const circle=(r,yy)=>Array.from({length:n},(_,i)=>{
        const a=(2*i-1)*pi/n;
        return p(x+r*Math.sin(a),yy,z+r*Math.cos(a));
      });
      const top=topR?circle(topR,y+h):Array(n).fill(p(x,y+h,z));
      link(color,circle(r,y),top);
      if(topR)cap(color,top);
    }
    function panel(color,x,y,z,w,h) {
      quad(color,p(x-w/2,y,z),p(x+w/2,y,z),p(x+w/2,y+h,z),p(x-w/2,y+h,z));
    }
    function gable(color,y,w,d,rise,hip=0) {
      const a=p(-w/2+hip,y+rise,0),b=p(w/2-hip,y+rise,0);
      const [l,r,u,v]=rect(0,y,0,w,d);
      quad(color,l,r,b,a);quad(color,u,v,a,b);
      tri(hip?color:chalk,r,u,b);tri(hip?color:chalk,v,l,a);
    }
    function house(x,z,a,w,d,h,roof=pick(roofs),wall=pick(walls),barn=false) {
      at(x,z,a,()=>{
        box(ash,0,0,0,w+.6,.72,d+.6);
        box(wall,0,.72,0,w,h,d);
        box(tiles,0,h+.46,0,w+.92,.42,d+.9);
        const rise=d*(barn?.43:.37);
        gable(roof,h+.88,w+1,d+1,rise,barn?0:Math.min(w/5,1.4));
        if(!barn&&w>6.5)box(brick,-w*.29,h+rise*.7,-.5,.95,2.65,1.1);
        for(const side of [0,pi])at(0,0,side,()=>{
          const face=d/2+.04;
          panel(barn?beams:oak,0,.65,face,barn?w*.4:1.5,barn?h*.95:2.6);
          if(barn)panel(ash,0,.8,face+.025,.22,h*.9);
          for(const sign of [-1,1]){
            panel(pane,sign*w*.32,1.64,face,.92,1.32);
            if(h>=5.7)panel(pane,sign*w*.32,h-1.86,face,1,1.45);
          }
        });
        if(h>=5)for(const sign of [-1,1])at(0,0,sign*quarter,()=>{
          panel(pane,0,h-1.9,w/2+.04,1.1,1.5);
        });
      });
    }
    function tree(x,z,scale=1) {
      round(beams,x,.02,z,.5*scale,2.3*scale,.39*scale,5);
      round(green,x,1.55*scale,z,1.1*scale,2.5*scale,2.1*scale,6);
      round(0x819451,x,4.05*scale,z,2.1*scale,3.7*scale,.48*scale,6);
    }
    // Row houses, courtyards and churches share a metre-scale vocabulary.
    // The height of each roof and its stonework are seeded by the site, not the camera.
    const slateTiles=[0x48535e,0x5c6976,0x51606f,0x3e4a56,0x68737c];
    const clayTiles=[0xad523b,0x914734,0xa8654c,0x874337,0xae6149,0x914635];
    const limestone=[0xe3d4b9,0xcdbda7,0xe4dcca,0xcab7a0,0xe6d5b8,0xcab6a0];
    const limestoneTrim=0xebe1cb,iron=0x333b40;
    const district=typeof landmark==='string'&&landmark.match(/^capital_(\w+)\.png$/)?.[1];
    const regionalStyle={fr:'paris',gb:'england',ca:'england',us:'england',pu:'rhine',au:'france',
      common:'flanders',es:'south',it:'south',eg:'south',tk:'south',ru:'south'};
    const region=!landmark&&regional(style)?style:regionalStyle[district]||(
      /southa?m?pton|elgin|dublin|liverpool|letterkenny/.test(title)?'england':
      /brussels|christiania|goteborg|stockholm|copenhagen|danzig|riga|kiel/.test(title)?'flanders':
      /weilburg|karlsruhe|strasbourg|munich|zurich|wiesbaden|brunswick|oldenburg|brunn|buda|pest|warsaw/.test(title)?'rhine':
      /mil(an|ano)|torino|toulouse|marseille|zaragoza|bilbao|barcelona|seville|genoa|lisbon|naples|porto|ajaccio|palermo|athens|cagliari|eskisehir|algiers|tunisia/.test(title)?'south':'france');
    const mediterranean=region==='south';
    function scaled(k,draw) {
      const previous=scale;
      scale*=k;draw();scale=previous;
    }
    function line(x,z,x2,z2,draw) {
      const dx=x2-x,dz=z2-z;
      at((x+x2)/2,(z+z2)/2,Math.atan2(-dz,dx),()=>draw(Math.hypot(dx,dz)));
    }
    const avenues=[];
    function avenue(x,z,x2,z2,w=2.25) {
      // Remember the actual street mouths, including the local rotation of
      // the town plan. The district planner can then follow a radial avenue.
      if(kind==='city'||kind==='industry'||kind==='factory'||kind==='stable'){
        const a=p(x,.49,z),b=p(x2,.49,z2);
        for(const [to,from] of [[a,b],[b,a]])if(Math.hypot(to[0],to[2])>14)
          avenues.push({to,from,width:w*scale});
      }
      line(x,z,x2,z2,length=>{
        cap(0x998974,rect(0,.41,0,length,w+.65));
        cap(0xd9c8aa,rect(0,.45,0,length,w+.38));
        cap(0xb7a991,rect(0,.47,0,length,w-.19));
        for(let i=1;i<length;i+=.97+random())
          cap(pick([0xb3a38b,0xc9bca5]),rect(i-length/2,.491,(random()-.5)*w*.75,.29+random()*.71,.24));
      });
    }
    // Mark only the ground triangles. A road, sill or hoof in the same
    // paint batch stays solid, even at the very edge of the plot.
    const verges=new Map();
    function verge(draw,weight){
      const start=mark();
      draw();
      for(const [color,pts] of faces){
        const first=start.get(color)||0;
        if(first===pts.length)continue;
        const mix=new Uint8ClampedArray((pts.length-first)/3);
        for(let j=first;j<pts.length;j+=3)
          mix[(j-first)/3]=255*weight((pts[j]-ox)/scale,pts[j+1]/scale,(pts[j+2]-oz)/scale);
        verges.set(color,{start:first/3,mix});
      }
    }
    function paving(radius,front=Infinity) {
      verge(()=>basePaving(radius,front),(_,y)=>y<0?1:y<.34?.8:0);
    }
    function basePaving(radius,front) {
      // The outskirts feather into the ground; no round pedestal or raised disc.
      const n=31,ring=[];
      for(let i=0;i<n;i++){
        const a=i*2*pi/n,r=radius*(.75+.145*random()+.035*Math.sin(3*a));
        ring.push([Math.sin(a)*r,Math.min(front,Math.cos(a)*r)]);
      }
      const center=p(0,.36,0);
      for(let i=0;i<n;i++){
        const [x,z]=ring[i],[u,v]=ring[(i+1)%n];
        const a=p(x,.31,z),b=p(u,.31,v);
        tri(pick([0xa79a83,0xada18f,0xa6a08a]),center,a,b);
        quad(pick([0x928868,0xa29a80,0x91906d]),p(x*1.036,-.48,z*1.036),p(u*1.036,-.48,v*1.036),b,a);
      }
    }
    function streetTree(x,z,h=4) {
      at(x,z,random()*6,()=>{
        const base=h*.44,r=h*(.28+.06*random());
        const dark=pick([0x354622,0x43532d,0x485732]),light=pick([0x6f8243,0x657940,0x849048]);
        round(beams,0,0,0,r*.14,base+.35,r*.09,4);
        round(dark,0,base,0,r*.61,h*.20,r,6);
        round(light,0,h*.64,0,r,h*.24,r*.78,6);
        round(0x839353,0,h*.88,0,r*.78,h*.12,r*.32,6);
      });
    }
    function fringe(radius) {
      // Tiny enclosed gardens, hedges and stands of trees break the line of the lots.
      for(let i=0;i<12;i++){
        const a=(i+.23+random()*.52)*pi/6;
        const u=radius*Math.sin(a),v=radius*Math.cos(a);
        if(plan?.exits?.length){
          // Leave the junction open even on a short bend at a palace gate.
          const [x,,z]=p(u,0,v);
          if(avenues.some(({from,to,width})=>{
            const dx=to[0]-from[0],dz=to[2]-from[2],h=x-from[0],k=z-from[2];
            const t=Math.max(0,Math.min(1,(h*dx+k*dz)/(dx*dx+dz*dz||1)));
            return Math.hypot(h-t*dx,k-t*dz)<width/2+2.9*scale;
          }))continue;
        }
        at(u,v,a,()=>{
          if(i%2===0)box(0x857760,0,-.12,-.6,3+random()*3,1.03,.61);
          if(i%3===0)streetTree(-1.21,-.28,3.31+random()*2.35);
          for(let j=0;j<3;j++){
            const x=j*1.36-1.23,z=random()*.73,r=.57+random()*.82;
            round(pick([0x496139,0x637339,0x717b35]),x,-.32,z,r,1.24+random()*.96,r*.54,5);
          }
        });
      }
    }
    function terrace(x,z,x2,z2,depth,count,floors) {
      line(x,z,x2,z2,length=>{
        let start=-length/2;
        for(let i=0;i<count;i++){
          const end=length*((i+1)/count-.5)+(i===count-1?0:(random()-.5)*.69);
          const w=end-start;
          const h=floors+(random()>.83?1:random()<.29&&floors>2?-1:0);
          at(start+w/2,(random()-.5)*.37,0,
            ()=>townhouse(w-.04,depth*(.92+.12*random()),h,i===0,i===count-1));
          start=end;
        }
      });
    }
    function townhouse(w,d,floors,left,right) {
      const paris=region==='paris',flemish=region==='flanders',timber=region==='rhine';
      const tile=mediterranean||timber||!paris&&random()<(flemish?.53:region==='england'?.24:.48);
      const roof=pick(tile?clayTiles:slateTiles);
      const stucco=region==='england'?pick([0xa57860,0x946353,0xa0604b,0xd0bc9e]):
        mediterranean?pick([0xc39163,0xc99572,0xdba570,0xe4cda3,0xcfb384]):
        flemish?pick([0x975a43,0xa57762,0xc7b99e,0xbf9b74]):pick(limestone);
      const step=1.49+random()*.16,eave=.77+step*floors;
      const windowColor=pick([0x38434b,0x464c4c,0x41484d,0x36404b]);
      box(ash,0,-.36,0,w+.19,1.17,d+.17);
      box(stucco,0,.74,0,w,eave-.74,d);
      box(0x554b44,0,eave-.29,0,w+.21,.28,d+.34);
      box(limestoneTrim,0,eave-.14,0,w+.17,.23,d+.39);
      const cols=Math.max(2,Math.round(w/1.57));
      function bays(span,n,front) {
        const pitch=span/n;
        if(front&&(floors>=3||!landmark)){
          panel(limestoneTrim,0,.77+step,0,span,.23);
          if(paris)panel(iron,0,eave-1.47,.03,w,.22);
        }
        for(let col=0;col<n;col++){
          const x=(col+.5)*pitch-span/2;
          const door=front&&col===0;
          if(timber&&front)panel(oak,x-pitch*.43,.82,.014,.18,eave-1.05);
          for(let j=0;j<floors;j++){
            const entry=door&&j===0;
            panel(entry?beams:windowColor,x,entry?.71:1.08+step*j,.022,pitch*(entry?.66:.43),entry?1.48:step*.59);
          }
        }
      }
      at(0,d/2+.027,0,()=>bays(w,cols,true));
      at(0,-d/2-.027,pi,()=>bays(w,cols,false));
      if(left)at(-w/2-.027,0,-quarter,()=>bays(d,2,false));
      if(right)at(w/2+.027,0,quarter,()=>bays(d,2,false));
      const roofY=eave+.08;
      if(flemish||timber){
        at(0,0,quarter,()=>gable(roof,roofY,d+.33,w+.13,w*.54,0));
        if(flemish){
          for(let i=0;i<3;i++)
            box(stucco,0,eave+i*w*.157,d/2+.24,w*(.86-i*.24),w*.16,.41);
          panel(iron,0,eave+.32,d/2+.47,.6,.78);
        }else{
          panel(oak,0,eave+.1,d/2+.23,.22,w*.48);
          panel(oak,0,eave+w*.18,d/2+.23,w*.6,.2);
        }
      }else if(paris||(!tile&&floors>=3)){
        // Mansard break, dormers, paired chimney stacks and a leaded ridge.
        const lower=rect(0,roofY,0,w+.19,d+.38),upper=rect(0,roofY+1.29,0,w-.41,d-1.48);
        link(roof,lower,upper);
        gable(roof,roofY+1.29,w-.41,d-1.48,.67,.55);
        for(const facing of [0,pi])at(0,0,facing,()=>{
          for(let j=0;j<cols-1;j++){
            const x=w*((j+1)/cols-.5);
            panel(stucco,x,roofY,d*.5+.04,.83,.82);
            panel(pane,x,roofY,d*.5+.08,.53,.63);
            quad(0x969e9c,p(x-.52,roofY+.83,d*.5+.1),p(x+.52,roofY+.83,d*.5+.1),
              p(x+.52,roofY+1.02,d*.5-.68),p(x-.52,roofY+1.02,d*.5-.68));
          }
        });
      }else{
        const peak=d*(mediterranean?.24:.36);
        gable(roof,roofY,w+.22,d+.38,peak,Math.min(w*.24,.95));
        box(tiles,0,roofY+peak-.07,0,w-1.45,.14,.21);
      }
      if(random()<.71||paris){
        const x=w*.36,y=roofY+(paris?2.09:1.73)+random()*.5;
        box(pick([0x9c7157,0x967966,0x9f8168]),x,roofY,-.63,.68,y-roofY,1.14);
        box(0x655343,x,y,-.63,.82,.2,1.25);
        if(paris)for(const z of [-.29,-.96])box(tiles,x,y+.16,z,.26,.47,.24);
      }
    }
    // A masonry opening cut all the way through, with a contrasting stone archivolt.
    function arch(x,spring,r,depth,wall,trim) {
      const thickness=r*.18;
      const edge=(i,radius,z)=>p(x-Math.cos(pi*i/12)*radius,spring+Math.sin(pi*i/12)*radius,z);
      for(let i=0;i<12;i++){
        const face=depth/2;
        quad(ash,edge(i,r,face),edge(i,r,-face),edge(i+1,r,-face),edge(i+1,r,face));
        for(const side of [-1,1]){
          const a=side===1?i:i+1,b=side===1?i+1:i;
          const z=face*side;
          const u=edge(a,r,z),v=edge(b,r,z);
          const hd=j=>p(x-Math.cos(pi*j/12)*r,spring+r+thickness,z);
          quad(wall,u,v,hd(b),hd(a));
          quad(trim,edge(a,r,z+side*.09),edge(b,r,z+side*.09),
            edge(b,r+thickness,z+side*.09),edge(a,r+thickness,z+side*.09));
        }
      }
    }
    function arcDeTriomphe(){
      const limestone=0xe6dbbd,marble=0xfff4da,carve=0xb39b79;
      // The opening remains on the visible side of the central commander portrait.
        box(stone,0,0,0,32,1.24,17);
        box(chalk,0,1.24,0,30,.55,15);
        for(const side of [-1,1]){
          const x=9.6*side;
          box(limestone,x,1.79,0,8.8,17.35,12);
          box(chalk,x,1.79,0,9.5,1.68,12.75);
          box(marble,x,3.47,0,9.32,.52,12.62);
          box(marble,x,12.45,0,9.1,.66,12.38);
          for(const face of [0,pi])at(0,0,face,()=>{
            panel(carve,x,4.2,6.07,5.55,7.53);
            for(const offset of [-3.61,3.61])
              panel(marble,x+offset,4.02,6.09,.29,8.43);
            for(let j=0;j<4;j++)panel(0xdfceb3,x,5+j*2.1,6.04,8.7,.14);
            panel(marble,x,11.8,6.27,5.83,.41);
            // Groups of low-relief stone figures on both piers.
            for(const h of [-1,0,1]){
              const xx=x+h*1.55;
              const top=h===0?10.6:8.95;
              box(chalk,xx,4.23,6.35,1.28,top-4.23,.65);
              round(marble,xx,top,6.35,.8,.9,.4,5);
              const sign=h||1;
              tri(chalk,p(xx-sign*1.08,4.24,6.73),p(xx+.68,4.27,6.79),p(xx,top-.11,7.24));
              tri(marble,p(xx-.56,top-2.61,6.76),p(xx+.75,top-.61,7.09),p(xx+sign*1.54,top+.26,6.69));
            }
            panel(carve,x,14.57,6.05,6.45,2.57);
            for(let j=-2;j<=2;j++)panel(chalk,x+j*1.2,15,6.12,.7,1.65);
          });
          at(0,0,side*quarter,()=>{
            panel(ash,0,1.8,14.05,4.85,6.2);
            for(let j=0;j<8;j++){
              const a=j*pi/8,b=(j+1)*pi/8;
              tri(ash,p(0,8,14.05),p(2.43*Math.cos(a),8+2.43*Math.sin(a),14.05),
                p(2.43*Math.cos(b),8+2.43*Math.sin(b),14.05));
            }
          });
        }
        arch(0,13,5.2,12,limestone,marble);
        box(ash,0,19.13,0,28.76,.51,12.76);
        box(marble,0,19.64,0,29.3,.82,13.35);
        box(carve,0,20.46,0,27.9,2.56,12);
        for(const face of [0,pi])at(0,0,face,()=>{
          for(let i=-9;i<=9;i++)panel(chalk,i*1.42,20.77,6.05,.81,1.83);
        });
        box(marble,0,23.02,0,30.3,.96,13.82);
        box(limestone,0,23.98,0,28.38,3.66,12.12);
        for(const face of [0,pi])at(0,0,face,()=>{
          for(let i=-4;i<=4;i++){
            box(chalk,i*3.14,24.25,6.13,.8,2.79,.62);
            if(i<4)panel(ash,i*3.14+1.57,24.71,6.13,1.83,1.51);
          }
        });
        box(marble,0,27.64,0,29.2,.76,13.04);
        box(0x908773,0,28.4,0,27.7,.43,11.54);
        for(let j=-5;j<=5;j++){
          cap(j%2?0xb8af9b:0xc1b7a1,rect(j*2.41,28.86,0,2.28,10.76));
        }
        for(const edge of [-1,1]){
          box(ash,0,29.31,edge*5.66,27.7,.17,.32);
          for(let j=-6;j<=6;j++)box(chalk,j*2.2,29.32,edge*5.66,.48,.42,.39);
        }
        for(const side of [-1,1]){
          box(chalk,0,28.75,side*5.72,28,.58,.5);
          box(chalk,side*13.77,28.75,0,.5,.58,11);
        }
    }
    function invalides() {
      const stonework=0xe4d5b9,gold=0xdca647,roof=0x5e6662;
      box(stonework,0,.28,0,10.4,7.24,8.74);
      box(chalk,0,7.52,0,10.84,.5,9.02);
      box(roof,0,8.02,0,10.37,.52,8.53);
      for(const sign of [-1,1]) {
        box(stone,sign*5.2,.3,0,2.1,6.1,8.6);
        box(slate,sign*5.2,6.4,0,2.4,.88,8.7);
        for(let i=0;i<3;i++)panel(shade,sign*5.25,1.21+i*1.6,4.36,.65,1.1);
      }
      box(stone,0,.38,4.34,8.6,.73,2.4);
      panel(ash,0,1.11,4.41,2.7,5.16);
      for(const x of [-3.4,-2.2,2.2,3.4])round(chalk,x,1.11,5,.46,5.84,.34,6);
      box(chalk,0,6.95,5,8.6,.58,1.33);
      tri(stonework,p(-4.3,7.53,5.63),p(4.3,7.53,5.63),p(0,9.34,5.63));
      round(ash,0,8.5,0,4.32,3.47,4.32,16);
      for(let i=0;i<12;i++)at(0,0,i*pi/6,()=>box(stonework,0,8.53,4.32,.89,3.44,.47));
      round(stonework,0,11.97,0,4.73,.63,4.73,16);
      round(roof,0,12.6,0,4.35,1.76,4.35,16);
      round(gold,0,14.36,0,4.69,.43,4.69,16);
      const profile=[[4.56,14.79],[4.49,16.16],[4.05,17.78],[3.28,19.06],[2.13,20.08],[1.22,20.53]];
      for(let i=1;i<profile.length;i++){
        const [r,a]=profile[i-1],[s,b]=profile[i];
        round(i===1||i===5?gold:0xa88a4c,0,a,0,r,b-a,s,16);
        for(let j=0;j<12;j++)at(0,0,j*pi/6,()=>{
          quad(0xffd477,p(-.21,a,r+.07),p(.21,a,r+.07),p(.15,b,s+.07),p(-.15,b,s+.07));
        });
      }
      round(gold,0,20.53,0,1.35,.5);
      round(0x75664f,0,21.03,0,.91,1.61);
      round(gold,0,22.64,0,1.19,1.33,.32);
      round(brass,0,23.97,0,.23,2.33,.09,6);
      box(brass,0,25.47,0,1.36,.17,.17);
    }
    // The south and west blocks are laid out *between* the radiating roads.
    // A factory in a different hex therefore changes the blocks beside the
    // avenue, not just the piece of street outside the city boundary.
    function boulevards(main){
      const {sx,sz,heading}=main,ux=Math.sin(heading),uz=Math.cos(heading);
      const dot=sx*ux+sz*uz,len=Math.sqrt(dot*dot+26*26-sx*sx-sz*sz)-dot;
      const roads=[],lots=[];
      function survey(x,z,endX,endZ,w,artery=false){
        const dx=endX-x,dz=endZ-z,l=Math.hypot(dx,dz);
        const u=dx/l,v=dz/l;
        roads.push({x,z,u,v,l,w,artery});
        const dr=artery?1.35:0;
        avenue(x,z,endX+u*dr,endZ+v*dr,w);
        if(artery)avenues.at(-1).artery=true;
      }
      survey(sx,sz,sx+ux*len,sz+uz*len,4.27,true);
      if(sx!==11)survey(11,-7,sx,sz,4.26);
      for(const [x,z,w] of [[-26,-1,2.43],[-24,10,2.25],[-13,23,2.52],[4,26,3.04],[22,14,2.65],[26,0,2.25]]){
        const d=Math.abs(uz*(x-sx)-ux*(z-sz));
        if(d>6.3||ux*(x-sx)+uz*(z-sz)<0)survey(11,-7,x,z,w);
      }
      function slot(x,z,r){
        if(z< -3.18+r||Math.hypot(x,z)>25.93-r+1.24*Math.sin(.29*x+.17*z)||Math.hypot(x-11,z+7)<11.66+r)return false;
        for(const lane of roads){
          const u=(x-lane.x)*lane.v-(z-lane.z)*lane.u;
          if(Math.abs(u)<lane.w*.5+r+.41)return false;
        }
        return lots.every(q=>Math.abs((x-q.x)*q.u+(z-q.z)*q.v)>q.w+r||
          Math.abs((x-q.x)*q.v-(z-q.z)*q.u)>q.d+r);
      }
      // Sweep along the streets and develop the longest available party
      // walls first. Street trees occupy the tips of the triangular plots.
      for(const {x,z,u,v,l,w,artery} of roads)for(const side of [-1,1]){
        const depth=artery?4.7:3.96,offset=side*(w/2+depth/2+(artery?1.17:.79));
        const ok=t=>{
          for(const off of [-.5,0,.5]){
            const d=offset+depth*off;
            if(!slot(x+t*u+d*v,z+t*v-d*u,.31))return false;
          }
          return true;
        };
        for(let a=sx!==11&&artery?0:8;a<l;){
          if(!ok(a)){a+=.45;continue;}
          let b=a;
          while(b<=l+.6&&ok(b))b+=.43;
          b-=.43;
          if(b-a>3.65){
            const t=(a+b)*.5,h=(b-a)*.5,xx=x+t*u+offset*v,zz=z+t*v-offset*u;
            lots.push({x:xx,z:zz,u,v,w:h+.16,d:depth*.5+.26});
            const n=Math.max(1,Math.round(2*h/4.94));
            const start=side>0?1:-1;
            at(xx,zz,Math.atan2(-v*start,u*start),()=>{
              box(0xb5a992,0,-.32,0,2*h+.51,.77,depth+.98);
              terrace(-h,0,h,0,depth,n,artery?4:3);
            });
          }
          a=b+.47;
        }
      }
      // Only the surveyed avenues reach the outskirts. The district
      // planner supplies shared streets where there is an actual neighbour.
      for(const {x,z,u,v,l,w,artery} of roads){
        if(l<13)continue;
        for(const s of [-1,1])for(let t=l-1.1;t>10.75;t-=3.78){
          const off=s*(w/2+1.42),xx=x+u*t+v*off,zz=z+v*t-u*off;
          if(slot(xx,zz,.88))streetTree(xx,zz,artery?4.4:3.46);
        }
      }
    }
    function parisQuarter() {
      paving(26);
      const axis=plan?.boulevard;
      // The radial streets lead the eye back to the arch, even between garrison sprites.
      for(const [x,z,w] of [[4,28,3.7],[24,15,2.53],[28,-4,2.16],[22,-19,2.52],
        [6,-26,2.2],[-14,-21,2.47],[-28,-3,2.8],[-25,10,3.1],[-12,24,2.26]])if(!axis||z< -6)
          avenue(11,-7,x,z,w);
      round(0x8d857b,11,.49,-7,11.37,.12,11.37,24);
      round(0xc6b9a3,11,.61,-7,10.82,.13,10.82,24);
      at(11,-7,-.27,()=>scaled(.713,arcDeTriomphe));
      at(-8.4,-10.83,-.14,invalides);
      // Each street wall is continuous, with staggered ridges and roof lights.
      terrace(-20,-10,-15,-18,4.8,2,4);
      terrace(-14,-20,4,-23.1,5.8,4,4);
      terrace(8.7,-21.5,17.5,-18.8,4.36,2,4);
      terrace(20.5,-15.5,25,-8.4,4,2,4);
      if(axis){
        terrace(-25.3,-6.18,-20.3,-10.02,3.96,2,4);
        boulevards(axis);
        return;
      }
      terrace(24.64,-2.3,22.52,6.46,4.26,2,4);
      terrace(-25.3,-6.18,-20.3,-10.02,3.96,2,4);
      terrace(-24.55,2.7,-1.97,-1.87,4.55,5,4);
      terrace(-21.7,7.46,-5,2.52,3.93,4,3);
      terrace(-18.52,13.44,-1.21,6.76,4.54,4,4);
      terrace(-11.33,20.59,.49,12.8,4.48,3,4);
      terrace(-5.48,24.06,1.43,19.78,4.2,2,3);
      terrace(14.25,3.14,20.16,14.34,4.5,3,3);
      terrace(11.12,14.1,14.11,20.23,4.29,1,3);
      terrace(7.65,20.52,11.28,22.71,3.84,1,3);
      for(let j=0;j<7;j++){
        const z=3+j*3.32,x=11-(z+7)*.2;
        for(const sign of [-1,1])streetTree(x+sign*2.48,z,2.92+random()*.63);
      }
      fringe(26.5);
      for(const [x,z] of [[-25,6],[-21,13],[-16,17],[-19,15],[-11,-23],[0,-17],[19,17],[24,11],[26,6],[23,-3],[-14,20]])
        streetTree(x,z,3.1+random()*1.27);
    }
    // A quarter uses the same transformed geometry, materials and seeded
    // street builders as Paris. Only the requested district is instantiated.
    function capital(){
      if(district==='fr'){parisQuarter();return true;}
      const kits={
        gb:window.GloryNorth,ca:window.GloryNorth,us:window.GloryNorth,
        pu:window.GloryCentral,au:window.GloryCentral,common:window.GloryCentral,
        ru:window.GloryEast,tk:window.GloryEast,eg:window.GloryEast,
        it:window.GlorySouth,es:window.GlorySouth
      };
      const group=window.GloryAsia?.cities[district]?.group;
      const factory=group?window['Glory'+group]:kits[district];
      if(!factory)return false;
      const plans=factory({river,plan,afloat,seeded,pi,quarter,walls,roofs,slate,stone,chalk,ash,tiles,brick,oak,beams,shade,pane,brass,green,
        slateTiles,clayTiles,limestone,limestoneTrim,iron,random,pick,p,at,tri,quad,rect,cap,link,box,round,
        panel,gable,house,tree,scaled,line,avenue,paving,streetTree,fringe,terrace,townhouse,arch,title});
      plans[district]();return true;
    }
    // Ground cover is painted by GloryFields. Only objects with real height
    // are batched here, leaving the crop furrows flush with the terrain.
    function farm() {
      const {plot,a,c}=field||GloryFields.plan(seed,random);
      function hedge(u,v,h){
        const [x,z]=plot(u,v);
        const r=.52+h*.33;
        round(0x505b30,x,-.12,z,r*.81,h*.68,r,6);
        round(pick([0x74813e,0x839248,0x65783e]),x,h*.56,z,r,h*.44,r*.42,6);
      }
      for(let j=0;j<11;j++){
        if(random()<.27)continue;
        hedge(-.89+j*.076,a+random()*.036,1.13+random()*.89);
      }
      for(let j=0;j<6;j++)if(random()>.19)hedge(.42+j*.076,c,1.25+random()*.61);
      for(const [u,v] of [[-.81,a],[-.68,.68],[.76,.45],[.83,.33],[-.57,a]]){
        streetTree(...plot(u,v),2.86+random()*3.44);
      }
      const [x,z]=plot(.43,-.52);
      // Farmhouse, brick chimney and a lean-to. Keep the access lane open.
      at(x,z,-.04,()=>{
        house(0,0,0,8.6,5.6,3.5,pick(clayTiles),chalk);
        if(tier>=3)course(0,5.98,()=>{
          // The threshing loft extends the left gable without replacing the farmhouse.
          house(-6.36,.21,0,4.02,4.96,3.12,slate,0xc99a68,true);
          box(beams,-6.36,2.82,2.81,4.12,.17,.23);
          for(const x of [-8.19,-4.55])box(beams,x,.03,2.81,.21,2.86,.23);
        },3);
        box(ash,0,-.37,0,9.1,.52,6.12);
        if(tier>=2)course(0,4.63,()=>{
          house(4.72,3.42,pi*.51,4.92,3.42,2.27,slate,0xb7a079,true);
          for(let j=0;j<4;j++)round(beams,-3.84+j*1.73,0,5.42,.13,1.25,.11,4);
          for(const h of [.54,.97])box(0x856342,-1.24,h,5.42,5.39,.13,.12);
        },2);
      });
      if(tier>=3)for(const [u,v] of [[-.55,.52],[-.31,.61],[-.36,.34]]){
        const [x,z]=plot(u,v);
        course(0,3.58,()=>{
          round(0xc69a4e,x,-.14,z,1.65,1.81,1.52,8);
          round(0xd9b266,x,1.66,z,1.83,1.87,.18,8);
        });
      }
    }
    // Generic sites use exactly the same local coordinates in the map and the
    // watch viewer. Markers delimit runs in the paint batches for animated details.
    const mark=()=>new Map(Array.from(faces,([paint,data])=>[paint,data.length]));
    // During an upgrade only, tag complete wings before the paint batches
    // interleave their triangles. This keeps both halves of each roof together.
    const bands=upgrade?new Map():null;
    function course(lo,hi,draw,stage=upgrade){
      if(!upgrade||!(Array.isArray(stage)?stage.includes(upgrade):stage===upgrade))return draw();
      const start=mark();
      draw();
      for(const [color,points] of faces){
        const first=(start.get(color)||0)/3,last=points.length/3;
        if(first===last)continue;
        if(!bands.has(color))bands.set(color,[]);
        bands.get(color).push({first,last,lo:lo*scale,hi:hi*scale});
      }
    }
    const kit={tier,upgrade,course,plan,afloat,seeded,seed,name,region,random,pick,p,at,scaled,line,tri,quad,rect,cap,link,box,round,
      panel,gable,house,streetTree,avenue,paving,terrace,townhouse,arch,fringe,mark,verge};
    let site;
    switch(kind){
      case 'street':draw(kit);break;
      case 'industry':case 'factory':site=GloryFoundry(kit);break;
      case 'stable':site=GloryStud(kit);break;
      case 'farm':case 'farmland':farm();break;
      case 'port':return GloryHarbor.build(THREE,tier,seed,upgrade,boats);
      case 'city':
        if(plan?.waterTown){site=GloryChannelTowns.build(kit,plan.waterTown);break;}
        if(!landmark||!capital()){
          site=regional(region)?GloryRegionalBorough(kit):GloryBorough(kit);
          if(regional(region))site.region=region;
        }
        break;
    }
    const result=new THREE.Group();
    if(plan)result.userData.plan=plan;
    if(site)result.userData.site=site;
    if(avenues.length)result.userData.avenues=avenues;
    result.name=kind+' · '+(name||seed||'');
    for(const [color,positions] of faces){
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      geometry.computeVertexNormals();
      const urban=kind==='city'||kind==='street'||!!site,tinted=urban||kind==='farmland';
      if(tinted){
        const tint=new Float32Array(positions.length);
        // Damp masonry near the ground and gently mottled roofs, independent of sunlight.
        for(let i=0;i<positions.length;i+=3){
          const x=positions[i],y=positions[i+1],z=positions[i+2];
          const grain=.048*Math.sin(2.18*x+z*3.41)+.052*Math.cos(.89*x-z*.73);
          const k=(urban?.67+.36*Math.min(1,Math.max(0,y/6.35)):.88)+grain;
          tint[i]=k;tint[i+1]=k;tint[i+2]=k+.023;
        }
        geometry.setAttribute('color',new THREE.BufferAttribute(tint,3));
      }
      const mesh=new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({color,vertexColors:tinted}));
      mesh.userData.paint=color;
      if(verges.has(color))mesh.userData.verge=verges.get(color);
      if(upgrade)mesh.userData.courses=bands.get(color);
      mesh.castShadow=true;
      mesh.receiveShadow=true;
      result.add(mesh);
    }
    return result;
  }
  // Fit the built frontage after its local rotation. A point in a map hex
  // satisfies |x| <= 32 and |z| + 18/32 * |x| <= 36. Ignore buried paving
  // skirts, which would otherwise make an irregular verge set the scale.
  function mapScale(item,kind,special,angle){
    if(item.userData.plan?.waterTown)return 1;
    if(!['city','industry','factory','stable'].includes(kind))return 1;
    const c=Math.cos(angle),s=Math.sin(angle);
    let reach=0;
    for(const mesh of item.children){
      const v=mesh.geometry.attributes.position.array;
      for(let j=0;j<v.length;j+=3){
        if(v[j+1]<0)continue;
        const x=Math.abs(c*v[j]+s*v[j+2]),z=Math.abs(c*v[j+2]-s*v[j]);
        reach=Math.max(reach,x/32,z/36+x/64);
      }
    }
    if(special==='capital_fr.png'&&item.userData.plan?.boulevard)return 1.30;
    const extent=kind==='city'?(special?1.18:1.08):1;
    return reach?extent/reach:1;
  }
  // Project the ground beneath the model onto its foundation triangles.
  // Street, paving, rail and masonry triangles have zero mask even when
  // batched in the same material. Both upgrade stages use the same ground.
  function blendSite(T,mesh,parts,ground){
    let mask,base=0;
    for(const part of parts){
      const grade=part.userData.verge;
      if(grade){
        mask??=new Uint8Array(mesh.geometry.attributes.position.count);
        mask.set(grade.mix,base+grade.start);
        const normal=mesh.geometry.attributes.normal;
        for(let j=0;j<grade.mix.length;j++)normal.setXYZ(base+grade.start+j,0,1,0);
      }
      base+=part.geometry.attributes.position.count;
    }
    if(!mask)return;
    mesh.geometry.setAttribute('verge',new T.BufferAttribute(mask,1,true));
    const mat=mesh.material,finish=mat.onBeforeCompile;
    const {kind,texture,rect,tint}=ground;
    mat.customProgramCacheKey=()=>'glory.verge.'+kind;
    mat.onBeforeCompile=shader=>{
      finish.call(mat,shader);
      shader.uniforms.groundTint={value:tint};
      if(texture)shader.uniforms.groundMap={value:texture};
      shader.uniforms.groundRect={value:rect};
      const vary='varying vec3 edgeSample;\n';
      shader.vertexShader=vary+'uniform vec4 groundRect; attribute float verge;\n'+
        shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
          vec2 groundXZ=(modelMatrix*vec4(position,1.)).xz;
          edgeSample=vec3(groundXZ-groundRect.xy,verge);`);
      const sample=texture?'texture2D(groundMap,vec2(.5)+edgeSample.xy*groundRect.zw).rgb':'vec3(1.)';
      const finishGround=kind==='drill'?'float edge=smoothstep(.43,.81,edgeSample.z);':`
          vec3 mottling=texture2D(etch,edgeSample.xy/64.).rgb-.5;
          float fine=texture2D(etch,edgeSample.xy/249.).g-.5;
          float edge=smoothstep(.43,.81,edgeSample.z+.085*mottling.g+.09*fine);
          edge*=smoothstep(.045,.15,under.r+under.g+under.b);
          under*=1.+.68*mottling.r+.42*mottling.g+.41*fine;`;
      shader.fragmentShader=vary+'uniform vec3 groundTint; uniform sampler2D groundMap; uniform vec4 groundRect;\n'+
        shader.fragmentShader.replace('#include <alphamap_fragment>',`#include <alphamap_fragment>
          if(edgeSample.z>.32){
            vec3 under=${sample};
            ${finishGround}
            diffuseColor.rgb=mix(diffuseColor.rgb,under*groundTint,edge);
          }`);
    };
  }
  window.GloryArchitecture={build,street,mapScale,regional,blendSite};
})();
