'use strict';
// Corresponds to the nine army_artillery 70–78 figures and their 80–88 officers.
// All geometry is local to the joint just above the collar, in atlas pixels.
window.GloryGunnerHead=(()=>{
  const tau=Math.PI*2;
  const felt=0x383a46,leather=0x23232c,hair=0x402721,gold=0xefbe61,
    brass=0xc18639,cream=0xffebc6,red=0xd53736,scarlet=0xaa2137;
  const loop=(n,fn)=>Array.from({length:n},(_,i)=>fn(tau*i/n));
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  function build(T,variant,officer=false,branch=''){
    const id=variant|0;
    const positions=[],colors=[],indices=[],palette=new Map();
    // Shared vertices along each profile soften the face and cloth. Hard
    // edges on the peaks, badges and rims start new rings.
    function index(p,col){
      if(!palette.has(col))palette.set(col,new T.Color(col).toArray());
      const rgb=palette.get(col);
      const width=Math.abs(p[2]);
      // Gentle ambient occlusion under the jaw and the peak, boosted in
      // the cheeks to keep faces readable against the backlit uniforms.
      const ao=p[1]<1.1?.74:p[1]<5.6?1.13:p[1]<6.86?.9:1;
      const glint=p[1]>7.12?1+.13*Math.cos(p[0]*1.34+width*.89):1;
      colors.push(rgb[0]*ao*glint,rgb[1]*ao*glint,rgb[2]*ao*glint);
      const [x,y,z]=p,thickness=1+.12*Math.min(1,Math.max(0,y+.4));
      positions.push(x*thickness,y*1.045,z*thickness);
      return positions.length/3-1;
    }
    function loft(rows,col,closed=true){
      let last;
      for(const [row,shade] of rows){
        const ring=row.map(p=>index(p,shade??col));
        if(last){
          for(let i=0;i<ring.length;i++){
            const j=(i+1)%ring.length;
            indices.push(last[i],last[j],ring[j],last[i],ring[j],ring[i]);
          }
        }else if(closed){
          for(let i=2;i<ring.length;i++)indices.push(ring[0],ring[i],ring[i-1]);
        }
        last=ring;
      }
      if(closed)for(let i=2;i<last.length;i++)indices.push(last[0],last[i-1],last[i]);
    }
    function shape(rows,col,n=12,z=0,closed=true){
      loft(rows.map(([h,x,w,d,shade,slope=0])=>[
        loop(n,t=>[x+w*Math.cos(t),h+slope*Math.cos(t),z-d*Math.sin(t)]),shade]),col,closed);
    }
    function rod(a,b,r,c,end=r,n=5){
      const d=b.map((v,i)=>v-a[i]),l=Math.hypot(...d);
      const axis=d.map(k=>k/l),u=cross(axis,Math.abs(axis[1])>.8?[0,0,1]:[0,1,0]);
      const m=Math.hypot(...u),v=cross(axis,u);
      const ring=(p,w)=>loop(n,t=>p.map((k,j)=>k+w/m*(u[j]*Math.cos(t)+v[j]*Math.sin(t))));
      loft([[ring(a,r)],[ring(b,end)]],c);
    }
    // A swept, tapered trim, lock of hair or fold, with a continuous outer
    // highlight. Each control point carries its own width and colour.
    function sweep(stations,col,n=4){
      let right;
      loft(stations.map(([x,y,z,r,color],i)=>{
        const a=stations[Math.max(0,i-1)],b=stations[Math.min(i+1,stations.length-1)];
        const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d);
        const v=d.map(k=>k/l);
        if(!right)right=Math.abs(v[1])>.8?[0,0,1]:[0,1,0];
        const u=cross(v,right),m=Math.hypot(...u);
        right=cross(u,v).map(k=>k/m);
        return [loop(n,t=>[x,y,z].map((p,j)=>p+r*(Math.cos(t)*right[j]+Math.sin(t)*u[j]/m))),color];
      }),col,false);
    }

    function face(){
      const warm=id===8?0xaa6143:0xbf7554,tan=id===8?0xe09a68:0xefad79;
      const light=id===8?0xfab178:0xffc395,blush=id===8?0xd47c58:0xee956e;
      const beard=officer||[2,3,5,6,7,8].includes(id),locks=officer?0x745443:0x593932;
      shape([[-1.28,-.4,2.47,2.14,warm],[.66,-.32,2.35,2.23,tan],[2.8,-.02,2.69,2.52,0x964536]],warm,10);

      // Jaw, upper lip, cheekbones and inset eye sockets have separate
      // cross sections. Each row is the height and colour followed by
      // paired X/Z stations from the centre of the face to the nape.
      const contours=[
        [.74,warm, 3.88,0,3.71,.72,3.28,1.18,2.53,1.39,1.64,1.33,.86,1.19,.61,.71,.52,0],
        [1.12,light, 4.23,0,4.15,.81,3.52,1.52,2.55,1.96,1.12,2.14,.26,2.04,-.34,1.22,-.74,0],
        [1.72,tan, 4.01,0,3.98,.82,3.51,1.8,2.42,2.56,.86,2.83,-.61,2.38,-1.67,1.68,-2.36,0],
        [2.49,tan, 4.25,0,4.14,.97,3.54,1.91,2.48,2.53,.85,2.92,-1.18,2.86,-2.81,2,-3.43,0],
        [3.38,tan, 4.18,0,4.02,.95,3.55,1.93,2.56,2.72,.67,3.21,-1.27,3.11,-2.92,2,-3.55,0],
        [4.19,light, 4.28,0,4.09,1.08,3.94,1.9,3.13,2.77,.72,3.46,-1.33,3.24,-3.02,2,-3.67,0],
        [4.93,tan, 4.14,0,3.77,.83,3.49,1.88,2.98,2.74,.55,3.51,-1.39,3.29,-3.18,2,-3.75,0],
        [5.56,tan, 4.28,0,4.21,.82,3.99,1.87,3.22,2.8,.54,3.54,-1.5,3.34,-3.22,2,-3.86,0],
        [6.38,tan, 4.15,0,4.08,.86,3.8,1.91,3.02,2.79,.64,3.52,-1.61,3.32,-3.28,2.05,-3.78,0],
        [8.64,warm, 2.91,0,2.81,.85,2.42,1.61,1.65,2.23,.41,2.49,-1.42,2.41,-2.61,1.51,-2.98,0]
      ];
      loft(contours.map(([h,col,...p])=>{
        const row=Array.from({length:8},(_,j)=>[p[j*2],h,-p[j*2+1]]);
        return [row.concat(row.slice(1,-1).reverse().map(([x,y,z])=>[x,y,-z])),col];
      }),tan);
      shape([[1.69,-1.12,1.63,2.36],[3.21,-1.62,2.24,3.18,locks],
        [5.49,-1.46,2.69,3.53],[6.22,-.98,3.04,3.63,locks],[7.32,-.83,3.15,3.72]],hair,12);
      for(const f of [-1,1]){
        // Ear helix and the warm shadow inside the ear.
        shape([[2.91,-.07,.42,.36,warm],[3.68,-.19,.67,.6],
          [4.86,-.37,.81,.6,light],[5.33,-.36,.54,.39]],blush,6,f*3.32);
        shape([[3.53,-.06,.19,.1],[4.47,-.21,.44,.14],[4.89,-.36,.32,.06]],warm,5,f*3.91);
        sweep([[.19,6.87,f*3.22,.66],[.94,6.21,f*3.4,.69,locks],[.86,4.78,f*3.34,.5],
          [1.38,3.58,f*3.12,.31],[1.67,3.21,f*2.95,.064]],hair);
        // Tapered locks break up the silhouette behind the ears.
        for(let j=0;j<3;j++){
          const t=.24+j*.49,x=-1.15-2.72*Math.sin(t),z=f*Math.cos(t);
          sweep([[x+.41,6.87,z*3.23,.48],[x,5.04,z*3.31,.81,locks],
            [x-.25,3.49,z*2.97,.61],[x+.32,2.35-j*.16,z*2.47,.21,locks],
            [x+.74,2.13-j*.19,z*2.3,.07]],hair);
        }
        sweep([[4.16,5.43,f*.48,.1],[4.22,5.51,f*1.03,.26],[3.99,5.7,f*1.88,.215],
          [3.38,5.51,f*2.6,.065]],hair);
        // Tinted sclera, pupil, upper lid and a short fold below the socket.
        sweep([[4,4.9,f*.6,.05],[3.98,4.99,1.31*f,.228],[3.67,5.02,1.94*f,.16],
          [3.38,5.1,f*2.29,.05]],0xf9ddb3);
        rod([3.96,5,1.32*f],[4.235,5,1.34*f],.22,0x362727,.188,5);
        sweep([[4.08,5.03,.7*f,.05],[4.12,5.15,1.28*f,.124],[3.8,5.17,1.9*f,.11],
          [3.39,5.11,2.32*f,.045]],0x592f24);
        sweep([[4.06,4.57,f*.94,.05],[3.98,4.5,f*1.57,.087],[3.69,4.56,f*2.11,.03]],blush,3);
        shape([[3.27,4.16,.39,.24,warm],[3.59,4.31,.49,.412],[4.04,4.13,.24,.24]],blush,5,f*.5);
        rod([4.46,3.37,f*.39],[4.74,3.38,f*.53],.125,0x85392c,.09,4);
        if(beard)sweep([[4.14,3.01,.05*f,.131],[4.29,2.87,.57*f,.31,locks],
          [3.97,2.67,1.21*f,.265],[3.81,2.34,1.62*f,.188],[3.55,2.42,1.94*f,.035]],hair,4);
      }
      shape([[3.21,4.31,.25,.36,warm],[3.62,4.69,.72,.53,0xffbd89],[3.97,4.57,.58,.47,0xffdda7],
        [5.34,4.12,.31,.358,light],[5.8,4.07,.21,.29]],tan,8);
      sweep([[3.93,2.35,-1.17,.046],[4.31,2.37,0,.154],[3.93,2.35,1.17,.046]],0x8d4439);
      sweep([[4.02,2.23,-.84,.034],[4.255,2.15,0,.123],[4.02,2.23,.84,.034]],blush);
    }
    function plume(x,h,dx,height,col,w=1,z=0){
      const tip=col===cream?0xfff4d8:0xf24c40;
      const root=col===cream?0xc8a679:0x701833;
      const stem=t=>x+dx*t+.22*Math.sin(t*3.8);
      // The brush is swept back slightly at its tip, with offset tufts
      // to break the cylindrical silhouette even in a high camera view.
      const brush=(t,width)=>loop(9,a=>{
        const r=width*w*(1+Math.sin(4*a+6*t)*.087);
        return [stem(t)+r*Math.cos(a),h+height*t+.18*r*Math.sin(a*4),z-r*Math.sin(a)*.9];
      });
      loft([[brush(0,.29),root],[brush(.24,.69),root],[brush(.49,1),col],
        [brush(.73,1.07),col],[brush(.91,.91),tip],[brush(1,.32),tip]],col);
      for(let i=0;i<4;i++){
        const a=tau*i/4,dx=Math.cos(a)*w,dz=Math.sin(a)*w,t=.59+(i%3)*.135;
        sweep([[stem(.18)+.18*dx,h+.18*height,z+.18*dz,.15],
          [stem(t-.21)+.87*dx,h+(t-.21)*height,z+.85*dz,.31*w],
          [stem(t)+1.19*dx,h+t*height,z+1.18*dz,.065,tip]],i%2?tip:col,3);
      }
    }
    function peak(){
      shape([[6.58,1.08,4.73,4,leather,-.13],[6.74,1.13,4.84,4.14,0x78634b,-.15],
        [6.91,1.11,4.78,4.1,0x463c37,-.14],[7.19,.41,4.15,3.95,leather,-.05]],leather,14);
    }
    function chinstrap(f,col){
      sweep([[.43,7.08,3.88,.18],[1.95,4.46,3.32,.179],[2.93,2.16,2.39,.184],
        [3.01,1.12,2.02,.164],[2.94,.72,1.36,.148],[2.94,.71,0,.14]]
        .map(([x,y,z,r])=>[x,y,f*z,r]),col,4);
    }
    function badge(x,h,r,metal=gold){
      const disc=(d,w)=>loop(10,t=>[x+r*d,h+Math.cos(t)*w*r,Math.sin(t)*w*r]);
      loft([[disc(-.38,.81),brass],[disc(.11,1),brass],[disc(.19,.91),cream],
        [disc(.23,.74),brass],[disc(.24,.57),leather]],metal);
      for(const f of [-1,1]){
        rod([x+.31*r,h-.46*r,-.43*f*r],[x+.31*r,h+.4*r,.43*f*r],.082*r,metal,.149*r,5);
      }
    }
    // Anchored braid is visible from the sides where the shako plate is not.
    function cord(f,h,width,col){
      const stations=[[.28,h,0],[-.65,h-.64,.15],[-1.83,h-1.12,.415],[-2.92,h-1.29,.65],[-3.84,h-1.13,.82],[-4.34,h-.69,.963],[-4.53,h,1]];
      const path=stations.map(([x,y,b])=>[x,y,f*Math.sqrt(1-b*b)*width,.133]);
      sweep(path,col,3);
      if(f>0)rod([-4.26,h,0],[-4.74,h,0],.46,brass,.3,6);
      rod([.26,h,3.63*f],[.26,h,(width+.24)*f],.52,brass,.42,6);
      rod([.26,h,(width+.22)*f],[.26,h,(width+.31)*f],.32,cream,.25,5);
    }
    function shako(){
      const crimson=id===2||id===5,wide=id===3;
      const braid=crimson?scarlet:id===0?gold:0x59493a;
      const hi=[14.67,14.01,14.46,16.6,14,14.49][id];
      const width=wide?4.86:id===1?4.12:id===5?4.84:4.47;
      peak();
      shape([[6.86,0,4.1,3.79,leather],[7.84,0,4.18,3.83,leather],
        [10.32,-.08,4.3,4.06],[hi-.76,-.41,width,width*.93,0x434553],
        [hi,-.41,width-.08,width*.93-.13,leather]],wide?0x403d43:felt,14,0,false);
      const base=id===0?8.69:8.13;
      shape([[7.12,0,4.21,3.91,leather],[7.3,0,4.27,3.95],[base,0,4.34,4.02],
        [base+.17,0,4.3,4,id===0?cream:brass]],braid,14,0,false);
      const upper=hi-(id===5?1.12:.68);
      shape([[upper-.11,-.4,width+.08,width*.93+.09,leather],[upper,-.4,width+.1,width*.93+.12],
        [hi-.09,-.4,width+.13,width*.93+.15],[hi+.07,-.4,width+.07,width*.93+.09,id===5?red:0x767077],
        [hi+.16,-.4,width-.17,width*.93-.13,0x343744],[hi+.15,-.4,width-.43,width*.93-.46,0x535563],
        [hi+.17,-.4,width*.71,width*.65,0x3b3b45]],id===5?red:leather,14);
      for(const f of [-1,1]){
        if(crimson){
          rod([-.65,hi-.28,f*width*.93],[.33,7.48,f*3.91],.29,scarlet);
          sweep([[4.22,hi-.32,0,.16],[3.98,12,f*1.87,.171],[3.15,9.11,f*2.78,.14]],red);
        }
        if(wide)chinstrap(f,leather);
        else cord(f,10.59,4.23,crimson?red:gold);
      }
      if(wide)return;
      badge(4.24,10.56,id===1?1.1:1.47);
      rod([3.66,13.36,0],[4.48,13.36,0],1.06,brass,.99,10);
      rod([4.47,13.36,0],[4.63,13.36,0],.82,crimson?red:cream,.76,9);
      rod([4.61,13.36,0],[4.79,13.36,0],.52,id===5?0x255389:leather,.4,7);
      plume(3.58,hi-.72,id===1?.64:.49,id===1?7.46:id===2?3.73:5.01,crimson?0x9e1836:red,id===2?1.37:1.11);
    }
    function bicorne(){
      const domed=!officer&&id===7;
      const edge=officer&&id!==3?gold:0x747078;
      const w=officer?7.31:6.33,depth=4.25;
      // Paired upturned leaves, descending into the two points. The slit
      // along the top exposes the softer felt crown between them.
      shape([[7.12,0,4.04,3.58],[9.39,-.21,4.77,3.31],[12.6,-.26,3.26,2.29],
        [13.32,-.39,2.21,1.25]],leather);
      const arc=(t,j)=>Math.abs(Math.sin(t))**(domed?1.17:.82)*j;
      function brim(level,dy=0,inset=0){
        return loop(16,t=>{
          const y=6.97+.46*Math.cos(t)+level*(.52+arc(t,domed?6.58:6.97));
          return [(w-.49*level-inset)*Math.cos(t)-.59,y+dy,
            -(depth+level*.37-inset)*Math.sin(t)];
        });
      }
      // The two top faces fold toward each other rather than closing flat.
      const lip=brim(1,0,.48);
      const center=lip.map(([x,y,z])=>[x*.8,y-.17-.065*z*z,z*.53]);
      loft([[brim(0),leather],[brim(.18),0x33313b],[brim(.55),0x41424e],
        [brim(.94),0x2e2d38],[brim(1),edge],[lip,0x5b5661],[center,leather]],felt,false);
      loft([[brim(0,-.02,.02)],[brim(0,-.02,.68)]],leather,false);
      loft([[brim(.016,0,-.02),leather],[brim(.061,0,-.045),officer?brass:0x544f50]],edge,false);
      loft([[brim(.911,0,-.045),officer?brass:0x4d4f59],[brim(.944,0,-.058),edge],
        [brim(.99,0,-.06),edge],[brim(1,.04,-.042),officer?cream:edge]],edge,false);
      if(!officer)return;
      for(const f of [-1,1]){
        const rosette=(z,r)=>loop(12,t=>{
          const k=r*(1+Math.cos(t*6)*.12);
          return [2.03+k*Math.cos(t),10.69+k*Math.sin(t),z*f];
        });
        loft([[rosette(3.61,1.31),brass],[rosette(4.57,1.45),gold],[rosette(4.79,1.3),cream],
          [rosette(4.94,1.04),id===3?cream:0xc33e32]],gold);
        rod([2.03,10.69,4.9*f],[2.03,10.69,5.11*f],.78,leather,.68,7);
        rod([2.03,10.69,5.08*f],[2.03,10.69,5.29*f],.41,gold,.32,5);
        for(const d of [-.31,.31]){
          rod([2.03+d,9.84,f*4.4],[2.06+d*1.55,7.45,f*3.98],.178,gold,.144,4);
        }
      }
      if(id<=1||id===4){
        plume(3.48,10.84,1.55,5.48,id===0?cream:red,1.03);
        if(id===0)plume(4.72,15.12,.92,2.58,red,1.29);
      }
    }
    function officerCap(){
      if(id===2){
        peak();
        shape([[6.98,0,4.12,3.93],[14.78,-.29,5.03,4.62],[15.18,-.31,4.88,4.53]],0x433434);
        for(const y of [7.2,11.32,14.26]){
          const a=(y-7)/7;
          shape([[y,-.28*a,4.32+.87*a,4.04+.72*a],[y+.8,-.28*a,4.4+.87*a,4.12+.72*a]],gold);
        }
        for(const f of [-1,1])rod([-.78,14.6,f*4.68],[.51,7.71,f*4],.29,brass);
        badge(4.61,9.75,1.46);
        plume(3.69,14.5,.48,4.17,red,1.12);
      }else{
        peak();
        shape([[6.91,0,4.21,4.05],[9.5,-.11,4.98,4.56],[14.11,-.3,4.92,4.63],
          [16.4,-.42,4,3.86],[17.44,-.36,2.03,2.17]],0x364053);
        shape([[7.3,0,4.55,4.33],[8.11,0,4.65,4.42]],scarlet);
        for(const f of [-1,1]){
          rod([-1.88,15.52,f*3.94],[.35,11.77,f*4.71],.224,red);
          rod([.35,11.77,f*4.71],[2.11,9.56,f*4.18],.226,red);
          rod([2.11,9.56,f*4.18],[2.97,8.41,f*3.34],.226,red);
          chinstrap(f,gold);
        }
        rod([4.34,14.45,0],[4.97,14.45,0],1.08,red,.97,8);
        badge(4.87,10.38,1.26);
        for(let i=0;i<14;i++){
          const a=i*tau/14,dx=Math.cos(a),dz=Math.sin(a);
          sweep([[3.12*dx-.4,16.51,3.01*dz,.59],[4.47*dx-.51,14.25,4.13*dz,.76,0x475162],
            [4.82*dx-.26,11.3+.8*Math.sin(i*3),4.45*dz,.19]],0x323846,4);
        }
      }
    }
    function eastern(){
      if(officer){
        shape([[6.44,0,4.29,3.7],[11.36,-.52,4.44,4.22],[13.56,-.64,2.58,2.84]],0x6b7352);
        for(let i=0;i<3;i++){
          const y=6.23+1.73*i,w=4.89-.17*i,t=i%2?.68:-.68;
          shape([[y,-.36,w,4.06,0xb1aa8e,t],[y+1.22,-.35,w+.49,4.76,cream,t],
            [y+2.38,-.52,w-.35,4.15,0xd7d3b4,t]],cream);
        }
      }else{
        shape([[6.19,-.22,4.6,3.97],[10.71,-.73,4.27,3.94],[14.36,-1.26,3.65,3.58,felt,-.66],
          [15.25,-1.55,2.9,2.83,felt,-.68]],felt);
        shape([[1.57,-4.91,.48,2.17],[5.75,-4.37,1.16,3.36],[14.37,-3.8,.96,2.82]],leather,8);
        shape([[6.21,-.2,4.7,4.02],[6.6,-.21,4.72,4.08],[7.14,-.28,4.64,4.06,0x6f6450]],leather);
        rod([3.25,8.48,0],[4.36,8.48,0],.74,brass,.58,8);
      }
    }
    function heavyCap(){
      // Fur cap with a scarlet bag pulled over the left side. The broad
      // side plume is visible above the carriage in either firing direction.
      const trim=officer?gold:brass;
      const row=(h,r,c)=>[loop(12,t=>{
        const w=r*(1+.047*Math.cos(6*t+h));
        return [-.43+w*Math.cos(t),h+.27*Math.cos(4*t),-.91*w*Math.sin(t)];
      }),c];
      loft([row(6.92,4.31,leather),row(8.23,5.07,felt),row(13.08,5.25,leather),
        row(16.58,5.16,felt),row(17.38,4.23,scarlet),row(17.81,3.1,red)],felt);
      sweep([[-1.1,17.21,-2,1.13],[-1.84,16.39,-4.01,1.48],
        [-2.38,12.12,-4.61,.96],[-2.7,10.57,-4.49,.68,trim]],scarlet,6);
      badge(4.68,10.27,1.57,trim);
      plume(.5,11.54,-1.34,officer?11.42:9.2,officer?cream:red,1.58,4.28);
      for(const s of [-1,1])chinstrap(s,trim);
    }
    function siegeCap(){
      // A low folded fatigue cap with a rolled band and tasselled point.
      const cloth=[0x4e3547,0x274833,0x21354a,0x29374b,0x263e62,
        0x20325a,0x304431,0x594531,0x473d33][id];
      shape([[6.82,0,4.22,3.93,leather],[7.15,0,4.45,4.18,scarlet],[8.81,0,4.71,4.28,red],
        [9.23,0,4.59,4.27,officer?gold:cream],[9.49,-.18,4.49,4.08,cloth],
        [12.31,-1.02,3.88,3.37,cloth,.79],[13.51,-3.32,2.81,2.17,cloth,.62]],cloth,11);
      sweep([[-2.61,12.57,0,1.7],[-5.74,12.93,.19,1.24],[-6.52,9.6,.52,.57],
        [-6.47,8.42,.84,.99,officer?gold:red]],cloth,6);
      if(officer)badge(4.32,9.08,.97);
    }
    function rocketHelmet(){
      // Ridge helmet. A leather neck guard projects over the collar.
      const trim=officer?gold:0x9e6432;
      peak();
      shape([[6.61,-.32,4.32,3.89],[7.49,-.35,4.61,4.31,trim],
        [8.66,-.23,4.66,4.24,brass],[10.69,-.24,4.06,3.72,felt],
        [12.42,-.44,2.78,2.39],[13.13,-.67,1.21,1.19]],leather,11);
      shape([[4.39,-4.52,1.73,3.47,trim],[4.78,-4.62,1.88,3.51],
        [8.11,-3.28,1.32,3.42]],leather,8);
      sweep([[4.38,9.54,0,1.22],[3.57,12.17,0,1.74],[.41,14.24,0,2.11],
        [-3.31,13.61,0,1.95],[-5.57,11.4,0,1.49],[-6.5,7.48,0,.59]],officer?cream:scarlet,7);
      for(const s of [-1,1])chinstrap(s,leather);
      badge(4.53,8.89,1.15);
    }
    face();
    if(id===8){
      eastern();
      if(branch==='heavy_artillery')plume(-.22,10.46,-1.34,9.96,officer?cream:red,1.57,4.21);
      if(branch==='siege_artillery')shape([[7.15,-.39,5.02,4.79],[8.47,-.39,5.09,4.83,scarlet,.48],
        [8.84,-.39,5.03,4.75,brass,.48]],red,11,0,false);
      if(branch==='rocket')sweep([[3.29,10.1,0,1.37],[.49,14.23,0,2.11],[-2.47,15.87,0,1.62],[-5.76,10.11,0,.69]],scarlet,6);
    }else if(branch==='siege_artillery')siegeCap();
    else if(branch==='heavy_artillery')heavyCap();
    else if(branch==='rocket')rocketHelmet();
    else if(officer){
      if(id===2||id===5)officerCap();else bicorne();
    }else if(id===4||id===7)bicorne();
    else if(id===6){
      peak();
      shape([[6.85,0,4.18,3.86],[8.59,.15,4.43,4.19],[11.24,.48,5.33,4.9,0x392e34,1.08],
        [11.52,.48,5.24,4.78,felt,1.08]],felt);
      shape([[7.01,0,4.3,3.95],[8.57,.14,4.58,4.29]],scarlet);
      shape([[10.88,.47,5.31,4.9,leather,1.08],[11.13,.49,5.39,4.92,red,1.08]],scarlet);
      badge(5.18,9.55,.83);
    }else shako();

    const indexed=new T.BufferGeometry();
    indexed.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    indexed.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    indexed.setIndex(indices);
    indexed.computeVertexNormals();
    const mesh=new T.Mesh(indexed.toNonIndexed(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    mesh.name=officer?'officer-head':'gunner-head';
    mesh.castShadow=mesh.receiveShadow=true;
    return mesh;
  }
  return {build};
})();
