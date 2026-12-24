'use strict';
// Atlas-pixel scale, chin at y=1 and eyes towards +X. The vertex colours and
// normals are baked once, then copied into the animated formation buffer.
window.GloryInfantryHead=(()=>{
  const cache=new Map(),tau=2*Math.PI;
  const ink=0x1d1d26,felt=0x34323c,rim=0x53515a,red=0xc92132,ruby=0x88142a,
    gold=0xf8bd54,bronze=0xb3722c,ivory=0xffedce,green=0x318646,silver=0xc8ced4;
  // Militia, line, light, grenadiers, guard and gun crew.
  // Columns use the uniform index; the atlas sprite numbers differ by row.
  const hats=[
    ['round','slouch','slouch','landwehr','round','liberty','winter','slouch','wrap'],
    ['shako','bicorne','shako','shako','tricorn','bicorne','cap','shako','drape'],
    ['rifle','helmet','rifle','rifle','rifle','rifle','rifle','rifle','wrap'],
    ['fur','fur','helmet','shako','mitre','shako','mitre','fur','wrap'],
    ['bonnet','bicorne','fur','mitre','helmet','fur','cap','fur','wrap'],
    Array(9).fill('forage')
  ];
  function get(T,variant,kind,officer=false){
    const command=officer==='command';
    const key=variant+kind*10+(command?200:officer?100:0);
    if(cache.has(key))return cache.get(key);
    const {indices,vertex,finish}=GloryUniform.partBuilder(T);
    const v=variant,model=command&&v!==8?'bicorne':hats[kind][v],guard=kind===4,elite=guard||kind===3,light=kind===2;
    const loop=(n,fn)=>Array.from({length:n},(_,i)=>fn(i*tau/n,i));
    function point([x,y,z],col){
      const shade=y<1 ? .77:y<5.8?1.08:y<7.35 ? .87:1+.085*Math.sin(x+1.6*z);
      return vertex(x,y,z,col,shade);
    }
    function loft(rows,cap=true){
      let previous;
      for(const [points,col] of rows){
        const ids=points.map(p=>point(p,col)),n=ids.length;
        if(previous)for(let i=0;i<n;i++){
          const j=(i+1)%n;
          indices.push(previous[i],previous[j],ids[j], previous[i],ids[j],ids[i]);
        }
        else if(cap)for(let i=2;i<n;i++)indices.push(ids[0],ids[i],ids[i-1]);
        previous=ids;
      }
      if(cap)for(let i=2;i<previous.length;i++)indices.push(previous[0],previous[i-1],previous[i]);
    }
    const ring=(rows,n=10,cap=true,z=0)=>loft(rows.map(([y,x,w,d,col,slope=0])=>
      [loop(n,t=>[x+w*Math.cos(t),y+slope*Math.cos(t),z-d*Math.sin(t)]),col]),cap);
    function rod(a,b,w,c,r=w,n=4){
      const norm=p=>{const l=Math.hypot(...p);return p.map(x=>x/l);};
      const axis=norm(b.map((x,i)=>x-a[i]));
      const u=norm(Math.abs(axis[1])>.9?[axis[1],-axis[0],0]:[axis[2],0,-axis[0]]);
      const [x,y,z]=axis,[h,k,l]=u,q=[y*l-z*k,z*h-x*l,x*k-y*h];
      const disc=(p,s)=>loop(n,t=>p.map((e,i)=>e+s*(Math.cos(t)*u[i]+Math.sin(t)*q[i])));
      loft([[disc(a,w),c],[disc(b,r),c]]);
    }
    const line=(path,width,c)=>path.slice(1).forEach((p,i)=>rod(path[i],p,width,c));
    // Raised embroidery. Three rows give the thread a bright crest and
    // shaded border at a fraction of the cost of individual metal links.
    function braid(path,c,shade,across,ridge){
      let prev;
      for(const p of path){
        const a=point(p.map((x,i)=>x-across[i]),shade);
        const b=point(p.map((x,i)=>x+ridge[i]),c);
        const d=point(p.map((x,i)=>x+across[i]),shade);
        if(prev){
          indices.push(prev[0],a,b,prev[0],b,prev[1],prev[1],b,d,prev[1],d,prev[2]);
        }
        prev=[a,b,d];
      }
    }
    function tassel(x,y,z,c){
      const base=c===gold?bronze:c===red?ruby:c===green?0x113f2e:0xaaa187;
      ring([[y-2,x,.67,.61,base],[y-.66,x,.3,.31,c],[y-.48,x,.46,.46,base],
        [y-.27,x,.55,.51,c],[y,x,.31,.29,c]],5,true,z);
    }
    function face(){
      const skin=v===8?0xdf9263:v===1?0xe7a472:0xf3b482,hi=v===8?0xf9ae73:0xffcea1;
      const jaw=v===8?0xad6044:0xcd825d,hair=officer?0x684637:v===8?0x2e2025:v===3||v===6?0x764733:0x472920;
      ring([[-1.26,-.35,2.5,2.24,jaw],[1.9,-.2,2.79,2.52,skin]],8);
      // Jaw, cheekbone and recessed socket rings. Preserve the front plane
      // of the face so eyes remain visible from the map camera.
      const rows=[
        [.81,jaw,4.2,3.9,1.33,2.3,1.67,1,1.36,-.3,.8,-.5],
        [1.66,skin,4.56,4.11,1.76,2.8,2.64,.7,3.01,-1.9,1.84,-2.6],
        [3.33,skin,4.69,4.26,1.87,2.8,3.02,.44,3.52,-2.8,2.28,-4],
        [4.42,hi,4.74,4.32,2.11,3.42,3.12,.55,3.89,-2.91,2.84,-4.12],
        [5.17,skin,4.57,3.98,2.09,3.19,3.17,.51,3.89,-2.94,2.74,-4.16],
        [5.95,hi,4.8,4.39,2.11,3.55,3.2,.44,3.92,-3.19,2.75,-4.24],
        [7.41,jaw,4.48,4.13,2.08,3.29,3.1,.42,3.83,-3.09,2.7,-4.11]
      ];
      loft(rows.map(([y,c,...data])=>{
        const r=[[data[0],y,0]];
        for(let i=1;i<9;i+=2)r.push([data[i],y,-data[i+1]]);
        r.push([data[9],y,0]);
        return [r.concat(r.slice(1,-1).reverse().map(([x,h,z])=>[x,h,-z])),c];
      }));
      ring([[1.78,-1.9,1.61,2.42,hair],[3.52,-1.74,2.67,3.68,0x614337],
        [5.85,-1.42,3.17,4.05,hair],[7.56,-1.14,3.4,4.13,hair]],10);
      ring([[3.54,4.53,.4,.59,jaw],[3.85,5,.87,.64,hi],[4.27,4.91,.67,.52,hi],[5.92,4.46,.36,.32,skin]],7);
      for(const s of [-1,1]){
        ring([[3.29,-.2,.51,.31,jaw],[4.25,-.28,.81,.61,skin],[5.46,-.45,.72,.44,hi]],6,true,s*3.72);
        rod([.42,7.15,3.88*s],[1.36,3.46,3.47*s],.78,hair,.19,5);
        rod([-2.92,5.3,3.17*s],[-3.23,1.94,2.21*s],.79,hair,.17);
        rod([4.57,5.18,.68*s],[3.93,5.29,2.41*s],.189,ivory,.148);
        rod([4.32,5.23,1.41*s],[4.65,5.23,1.41*s],.24,0x30222a,.19,5);
        rod([4.77,5.71,.53*s],[4.23,5.99,2.34*s],.19,hair,.113);
        rod([4.77,2.46,0],[4.19,2.45,1.14*s],.126,0x983d36,.06);
        if(officer||elite||v===8||v===6||v===3&&kind===1){
          rod([4.92,3.09,0],[4.52,2.85,1.16*s],.19,hair,.34,5);
          rod([4.51,2.87,1.15*s],[3.76,2.46,2.45*s],.35,hair,.05,5);
        }
      }
    }
    function feather(x,h,z,dx,height,c,w=1){
      const tip=c===ivory?0xfff8e7:c===red?0xfa5142:c===green?0x7ebc48:c===ink?rim:gold;
      const root=c===red?ruby:c===green?0x185033:bronze;
      const row=(t,r,col)=>[loop(8,(a,i)=>{
        const s=r*w*(1+.08*Math.cos(4*a+5*t));
        return [x+dx*t+s*Math.cos(a),h+height*t+.19*s*(i%2),z-.93*s*Math.sin(a)];
      }),col];
      loft([row(0,.33,root),row(.22,.89,c),row(.61,1.13,c),row(.88,.97,tip),row(1,.39,tip)]);
      for(const side of [-1,1])rod([x+dx*.28,h+.28*height,z+side*w*.6],
        [x+dx*.81,h+.81*height,z+side*w*1.28],.36*w,c,.055);
    }
    function badge(x,y,w,col=gold){
      const disc=(d,r)=>loop(8,t=>[x+w*d,y+w*r*Math.cos(t),w*r*Math.sin(t)]);
      const enamel=v===8?0x207272:v===5?0x243e6c:v===4?ruby:0x4c3323;
      loft([[disc(-.34,.96),bronze],[disc(0,1),col],[disc(.12,.79),ivory],
        [disc(.13,.71),enamel],[disc(.155,.39),enamel]],true);
      // Star on the plate, or a small flaming bomb for grenadiers.
      const relief=(h,z,d,c)=>point([x+w*d,y+w*h,w*z],c);
      if(kind===3&&v!==8){
        const centre=relief(-.19,0,.27,ivory);
        const edge=loop(8,t=>relief(-.19+.405*Math.cos(t),.405*Math.sin(t),.17,col));
        for(let i=0;i<8;i++)indices.push(centre,edge[i],edge[(i+1)%8]);
        for(const s of [-1,0,1])indices.push(relief(0,-.19,.21,col),relief(0,.19,.21,col),
          relief(s ? .51:.76,s*.46,.23,ivory));
      }else{
        const a=relief(0,0,.36,ivory);
        const edge=loop(16,(t,i)=>{
          const r=i%2 ? .29:i%4 ? .56:.75;
          return relief(r*Math.cos(t),r*Math.sin(t),.175,i%2?bronze:col);
        });
        for(let i=0;i<16;i++)indices.push(a,edge[i],edge[(i+1)%16]);
      }
    }
    function brim(){
      ring([[6.74,1.37,5.37,4.54,ink,-.34],[6.96,1.46,5.37,4.61,0x735b42,-.34],
        [7.28,.48,4.74,4.37,ink,-.09]],12);
    }
    function chin(c){
      for(const s of [-1,1]){
        const metal=c===bronze;
        const path=[[.54,7.64,4.38*s],[1.62,5.83,4.02*s],[2.34,4.67,3.74*s],
          [2.92,3.08,3.16*s],[3.35,1.28,2.18*s],[3.28,.76,0]];
        braid(path,metal?gold:0x6b5143,metal?bronze:ink,[.29,.08,0],[.05,.01,.11*s]);
        rod([.51,7.76,4*s],[.51,7.76,4.58*s],.65,bronze,.59,6);
        rod([.51,7.76,4.54*s],[.51,7.76,4.69*s],.45,gold,.35,5);
      }
    }
    function cords(c,y,w){
      for(const s of [-1,1]){
        const path=[[1.22,y,.97*w*s],[-.73,y-1.39,w*s],[-3.33,y-1.96,.83*w*s],
          [-4.93,y-1.46,.45*w*s],[-5.46,y-.67,0]];
        const shade=c===ivory?0x968b73:c===red?ruby:c===green?0x193624:bronze;
        braid(path,c,shade,[0,.28,0],[-.08,0,.19*s]);
        if(elite||officer)braid(path.map(([x,y,z],i)=>[x,y+.9*Math.sin(i*Math.PI/4),z]),
          c,shade,[0,.18,0],[-.06,0,.14*s]);
        rod([1.25,y,.78*w*s],[1.25,y,1.04*w*s],.64,bronze,.51,6);
      }
      if(elite||officer)tassel(-4.8,y-1.34,-.6*w,c);
    }
    // Peaked field caps leave the nape uncovered. The Landwehr wear a
    // wider cloth crown while the gun crew have a dark visor and chinstrap.
    function forage(){
      const militia=model==='landwehr';
      const wool=militia?0x28354e:[0x982330,0xe0d3b2,0x284c35,0x263652,0x1e3458,
        0x1b3158,0x263e37,0x928371,0xb33a27][v];
      const band=militia?0x765032:v===8?gold:red;
      brim();
      ring([[7.03,0,4.66,4.25,ink],[8.47,0,4.92,4.56,wool],[8.69,0,4.96,4.61,band],
        [9.43,0,5.05,4.74,band],[9.53,0,5.1,4.79,wool],
        [militia?10.89:12.14,militia?-1.5:.63,militia?6.56:5.35,militia?5.48:4.94,wool,.89],
        [militia?11.59:12.31,militia?-1.51:.61,5.04,4.66,ink,.89],
        [militia?11.65:12.42,militia?-1.51:.61,4.89,4.48,wool,.89]],12);
      if(militia){
        rod([5.09,8.01,0],[5.09,10.39,0],.27,ivory);
        rod([5.09,9.2,-1],[5.09,9.2,1],.27,ivory);
      }else{
        badge(5.19,9.9,.86);
        line([[.1,8.22,-4.6],[3.57,7.75,-3.33],[4.85,7.46,0],[3.57,7.75,3.33],[.1,8.22,4.6]],.29,ink);
      }
    }
    function irregular(){
      if(model==='slouch'){
        // Felt brim tipped up on the left with a leather retaining strap.
        const c=v===1?0x77523b:v===7?0x6e6759:0x39322b;
        const leaf=(q,col,h)=>[loop(16,t=>{
          const f=Math.sin(t),curl=Math.max(0,f)**3;
          return [-.5+(4.7+q*3.31)*Math.cos(t),7.29+h+q*(curl*3.96-.52),
            -(4.4+q*(3.06-curl*1.72))*f];
        }),col];
        loft([leaf(0,ink,0),leaf(1,c,0),leaf(1,0xb4996c,.39),leaf(0,c,.47)],false);
        ring([[6.8,0,4.64,4.19,ink],[8.8,-.28,4.85,4.39,0x583f2e],
          [9,-.33,4.81,4.31,c],[12.81,-.69,4.29,3.87,c,.58],[13.28,-.8,3.63,3.34,c,.48]]);
        rod([0,10.3,-4.08],[0,10.5,-5.87],.82,bronze);
      }else if(model==='winter'){
        ring([[6.94,-.15,5.04,4.47,ink],[8.14,-.07,5.92,5.23,0x4e362c],[10.94,-.42,5.77,5.14,0x78533b],
          [11.38,-.38,5.13,4.48,0x453930],[13.07,-.36,4.37,3.98,0x686247],[14.17,-.6,2.74,2.06,0x877258]],12);
        badge(5.56,9.63,.81,bronze);
      }else{
        // Soft forage bonnet with a drooping red point and wool tassel.
        ring([[6.89,0,4.73,4.41,ink],[8.92,0,5.21,4.77,0x32476e],
          [9.24,-.23,5.12,4.66,ivory],[9.66,-.34,5.16,4.57,ruby],
          [12.84,-1.39,4.19,3.97,red],[14.68,-3.16,2.89,2.63,red],
          [15.16,-5.48,1.39,1.83,ruby]],11);
        rod([-5.27,14.37,0],[-7.13,10.43,.8],1.71,red,.83,7);
        rod([-7.13,10.42,.8],[-7.33,8.85,.94],.65,ivory,.98,7);
      }
    }
    function rifle(){
      // A slanted, turned-up brim and the swept green hackle distinguish
      // light infantry even when country colours match the line.
      const shape=(q,tint,h)=>[loop(14,t=>{
        const z=Math.sin(t),lift=Math.max(0,z)**2;
        return [(4.57+q*2.46)*Math.cos(t)-.41,7.21+h+q*(4.72*lift-.32),
          -z*(4.36+q*(1.81-1.44*lift))];
      }),tint];
      loft([shape(0,ink,0),shape(1,felt,0),shape(1,green,.38),shape(0,rim,.51)],false);
      ring([[6.99,0,4.67,4.21,ink],[8.97,0,4.88,4.48,0x15502c],[9.21,0,4.87,4.48,green],
        [13.06,-.72,4.18,4.07,felt,.64],[13.77,-.84,3.74,3.57,ink,.57]],12);
      badge(4.62,9.91,1.1);
      feather(1.23,10.33,-4.24,-6.87,8.88,green,1.35);
      feather(1.02,10.51,-4.12,-3.74,6.89,green,.81);
    }
    function shako(){
      const short=model==='cap',brit=v===0,braided=elite&&v===5;
      const band=officer||v===7?gold:braided?red:light&&brit?bronze:v===3&&light?ivory:rim;
      const h=short?11.97:v===3?16.51:14.78;
      const r=short?5.88:v===3?5.27:4.99;
      const slope=short?1.59:.54;
      const shift=short ? .4:-.51;
      brim();
      ring([[7,0,4.66,4.23,ink],[8.04,0,4.7,4.27,ink],[h-1.23,shift,r,r*.94,felt,slope],
        [h-.87,shift,r+.04,r*.94+.04,band,slope],[h-.22,shift,r+.07,r*.94+.07,band,slope],
        [h,shift,r-.07,r*.94-.06,ink,slope],[h+.03,shift,r-.46,r*.94-.44,rim,slope]],12);
      const welt=braided||v===7?band:officer?gold:0x715747;
      ring([[7.29,0,4.78,4.33,ink],[7.85,0,4.81,4.42,welt],[8.16,0,4.76,4.33,ink]],12,false);
      // Raised piping over each seam follows the actual tilted top of
      // the shako. Cross to the plume socket over the leather crown.
      for(const s of [-1,1]){
        const seam=v===3&&light?ivory:elite&&braided?red:officer?gold:0x635d59;
        braid([[.28,8.02,4.34*s],[shift,h-1.16,.954*r*s],[shift,h,.948*r*s],
          [shift,h+.12,.82*r*s],[shift,h+.12,0]],seam,ink,[.19,0,0],[0,.09,.06*s]);
        if(!short&&(elite||v===7||brit&&kind!==0)){
          const thread=braided?red:officer||v===7?gold:ivory;
          braid([[.53,8.24,4.35*s],[2.47,8.09,3.86*s],[4.13,8.01,2.3*s],[4.87,8.1,0]],
            thread,bronze,[0,.28,0],[.12,0,.06*s]);
        }
      }
      const color=kind===0&&!officer?bronze:gold;
      badge(short?5.68:4.74,short?9.71:10.4,brit&&!light?1.78:1.28,color);
      if(short||v===3||v===7||elite||light)chin(v===3||!elite&&v!==7?ink:bronze);
      if(elite||v===2||light&&(v===6||v===0)||officer)cords(braided?red:v===2&&kind===1?green:officer?gold:ivory,11.31,4.69);
      const plume=!short||v===6;
      if(plume){
        const col=short?ink:v===3?ivory:braided?red:green;
        const l=short?8.96:braided?9.12:v===3?3.44:5.11;
        const x=short?5.01:3.95;
        const y=h+slope-1.42;
        rod([x-.18,y,0],[x+1.27,y,0],1.02,bronze,.94,7);
        const outer=v===3||v===2?ivory:red;
        rod([x+1.26,y,0],[x+1.48,y,0],.83,outer,.77,8);
        rod([x+1.47,y,0],[x+1.57,y,0],.46,v===3?ink:v===5?0x2f4679:gold,.4,6);
        feather(x+.21,y,0,short?3.44:.68,l,col,short ? .67:elite?1.46:1.03);
      }
    }
    function folded(){
      // A folded felt brim exposes the centre crown. Use two lobes for
      // French and Spanish bicornes and three on the American cocked hat.
      const three=model==='tricorn',round=model==='round',gilt=elite||officer;
      const shade=round?0x999181:felt;
      ring([[6.92,0,4.62,4.21,ink],[9.67,-.32,4.59,3.96,shade],
        [11.92,-.43,3.88,3.56,shade],[12.73,-.46,2.03,1.81,round?0xc7bfa1:rim]]);
      const row=(q,col,inset=0)=>[loop(18,t=>{
        const lift=round ? .1:three?(.53+.47*Math.cos(t*3+.5)):.077+.92*Math.abs(Math.sin(t))**.92;
        const w=round?7.69:three?7.09:7.45,d=round?6.39:three?6.11:4.68;
        return [-.34+(w-inset-q*.95*lift)*Math.cos(t),6.89+q*(.43+7.35*lift)-inset*.39,
          -(d-inset+.47*q*lift)*Math.sin(t)];
      }),col];
      const edge=round?0xcabc97:gilt?gold:v===5&&kind===1?0xc4a678:0x696776;
      loft([row(0,ink),row(.53,shade),row(.89,ink),row(.928,edge),row(1,edge),row(1,shade,.53),row(1,ink,1.49)],false);
      // The underside also closes the small gap around the crown.
      loft([0,2.23,4.07].map((inset,i)=>[
        loop(18,t=>[-.34+((round?7.68:7.07)-inset)*Math.cos(t),7.14-.06*i,
          -((round?6.36:three?6.1:4.65)-inset)*Math.sin(t)]),i===2?ink:shade]),false);
      if(round){
        ring([[7.77,-.01,4.77,4.31,0x684939],[8.74,-.11,4.79,4.26,0x76533a]],14,false);
        for(const s of [-1,1])rod([1+s*.68,7.94,4.29],[1+s*.68,8.84,4.23],.15,bronze);
        for(const y of [7.96,8.82])rod([.32,y,4.27],[1.68,y,4.27],.13,gold);
        return;
      }
      const z=three?5.83:4.93;
      rod([1.54,11.85,z-.64],[1.54,11.85,z+.37],1.21,bronze,1.16,8);
      const brass=officer||v===1||elite;
      rod([1.54,11.85,z+.35],[1.54,11.85,z+.56],1.02,light&&v===2?gold:red,.91,9);
      rod([1.54,11.85,z+.52],[1.54,11.85,z+.64],.73,v===5||v===4?ivory:ruby,.69,8);
      rod([1.54,11.85,z+.54],[1.54,11.85,z+.74],.49,v===5?0x345aa1:gold,.37,6);
      // Flat cockade loops are sewn to the folded side, clear of the
      // musket when it is brought from the shoulder to the cheek.
      for(const s of [-1,1])braid([[1.54+.65*s,12,z+.52],[1.29+.41*s,10.76,z+.29],
        [.91+.11*s,9.14,z+.09]],brass?gold:ivory,bronze,[.18,0,0],[0,.05,.13]);
      rod([.91,9.18,z-.22],[.91,9.18,z+.19],.46,bronze,.35,6);
      if(!three)chin(ink);
      if(!command&&v===5&&kind>0)feather(1.65,11.91,4.54,.92,light?6.32:4.67,light?gold:ivory,.99);
    }
    function fur(){
      const bonnet=model==='bonnet',guard=kind===4;
      const h=bonnet?17.2:v===1?20.45:guard?19.6:18.6;
      const s=bonnet?1.13:v===1 ? .91:1;
      // Ripple the sidewall and scallop the silhouette of the bearskin.
      const row=(y,w,c)=>[loop(14,(t,i)=>{
        const r=s*w*(1+.038*Math.cos(7*t+y));
        return [r*Math.cos(t)-.3,y+.27*(i%2),-r*.9*Math.sin(t)];
      }),c];
      loft([row(6.79,4.81,ink),row(8.76,5.86,0x262532),row(h*.69,6.13,0x333440),
        row(h*.87,bonnet?6.52:5.83,ink),row(h-.98,4.83,0x383644),row(h,2.94,felt)]);
      // Layer low ridges of fur, offsetting the locks between rows.
      // Four triangles per lock keep the texture legible on a large army.
      for(let row=0;row<3;row++)for(let i=0;i<19;i++){
        const t=(i+row*.43)*tau/19,b=.174,y=h*(.63+row*.13)+.41*Math.cos(2.3*i+row);
        const r=[5.87,5.88,bonnet?6.13:5.5][row],l=2.29+.6*Math.sin(3*row+i*1.42);
        const p=(a,w,h,c)=>point([-.3+w*Math.cos(a)*s,h,-w*.9*Math.sin(a)*s],c);
        const u=p(t-b,r-.27,y,ink),v=p(t+b,r-.27,y,ink);
        const m=p(t,r+.46,y-.45,i%3===0?0x464351:0x373740);
        const tip=p(t+.08,r+.28,y-l,ink),top=p(t,r-.51,y+1.1,felt);
        indices.push(u,m,top,top,m,v,tip,m,u,v,m,tip);
      }
      if(bonnet){
        ring([[6.89,0,5.71,4.95,red],[8.26,0,6.06,5.36,ruby]],14,false);
        for(let i=0;i<18;i++){
          const t=i*tau/18,c=i%2?ivory:ink;
          const p=(a,h)=>point([-.12+6.12*Math.cos(a),h,-5.44*Math.sin(a)],c);
          const a=p(t,7.01),b=p(t+.153,7.69),d=p(t,8.35),e=p(t-.153,7.69);
          indices.push(a,b,d,a,d,e);
        }
        badge(5.91,9.37,1.05,silver);
        feather(1.51,10.65,5.78,-1.67,6.1,ink,1.31);
      }else{
        if(guard||v===7){
          brim();
          ring([[7.8,5.38,.46,2.84,bronze],[9.38,5.53,.67,3.29,gold],[12.1,5.41,.53,2.51,bronze],
            [13.89,5.33,.33,.52,gold]],8);
          badge(6.04,10.23,1.58);
          cords(gold,11.37,5.74);
        }
        if(guard)feather(1.46,12.2,-5.18,-.42,8.67,red,1.43);
        if(v===0||v===1){
          ring([[7.17,0,5.12,4.38,ink],[8.08,0,5.79,5.08,v===1?red:0x324d7a]],12,false);
          badge(v===0?5.87:5.54,9.46,1.22,v===0?silver:gold);
        }
        chin(guard?bronze:ink);
      }
    }
    function mitre(){
      const colour=v===4?red:gold;
      ring([[6.91,0,4.83,4.32,ruby],[9.12,.44,4.94,4.46,red],[14.5,1.62,3.69,3.39,ruby],
        [19.81,3.65,1.12,1.21,red],[20.83,4.01,.45,.49,red]],12);
      ring([[7.08,0,4.89,4.41,bronze],[8.95,.41,5.09,4.59,colour],[9.29,.46,5.09,4.59,ivory]],12,false);
      ring([[8.2,4.32,1.09,4.23,bronze],[11.35,4.76,1.08,4.31,colour],[15.71,4.76,.72,2.99,colour],[20.62,4.31,.52,.54,ivory]],8);
      for(const s of [-1,1]){
        line([[3.65,8.01,4.02*s],[4.39,12.27,4.19*s],[4.64,15.74,3.06*s],[4.21,20.74,0]],.21,ivory);
        rod([-.8,8.96,s*4.32],[4,20.16,s*.46],.32,bronze,.14);
      }
      badge(5.56,12.35,1.94,v===4?gold:ivory);
      for(const s of [-1,1]){
        braid([[5.83,12.23,1.38*s],[5.42,12.92,2.38*s],[5.01,14.24,3.28*s]],gold,bronze,
          [0,.44,0],[.09,.02,0]);
        rod([5.51,14.63,.25*s],[5,17.85,1.39*s],.29,ivory,.07);
      }
      feather(4.19,20.32,0,0,2.01,ivory,1.24);
      chin(ink);
    }
    function helmet(){
      const c=light?green:red;
      brim();chin(bronze);
      ring([[7.05,-.08,4.79,4.22,ink],[9.05,-.21,5.14,4.71,bronze],
        [9.39,-.24,5.13,4.71,ink],[12.06,-.41,4.16,3.91,rim],[13.37,-.47,2.29,2.16,felt]],12);
      const band=kind===4?red:felt;
      for(let i=0;i<8;i++){
        const t=i*.38,x=5.06*Math.cos(t)-.37,y=9.05+4.22*Math.sin(t);
        rod([x*.87,y,0],[x*1.19,y+2.04,0],2.36,band,1.82,6);
      }
      for(const s of [-1,1]){
        braid([[5,9.1,0],[4.33,9.4,2.41*s],[2.57,9.34,4.16*s],[-.18,9.26,4.85*s],
          [-2.89,9.21,4.17*s],[-4.85,9.2,2.41*s],[-5.5,9.18,0]],gold,bronze,[0,.31,0],[0,.04,.14*s]);
        rod([-.26,9.03,4.2*s],[-.26,9.03,4.97*s],.94,bronze,.74,7);
      }
      badge(4.94,9.31,1.37);
      feather(1.42,12.37,0,v===2?-3:.16,5.61,c,1.18);
    }
    function eastern(){
      if(model==='drape'){
        ring([[6.42,-.34,4.98,4.3,ruby],[8.17,-.24,5.05,4.44,red],[14.1,-.91,4.23,3.98,red],[15.67,-1.09,3.41,3.37,ruby]],12);
        ring([[1.71,-5.46,.41,2.16,ruby],[6.87,-4.92,1.07,4,red],[14.6,-3.94,.83,2.91,ruby]],8);
        for(const s of [-1,1])braid([[4.96,7.61,0],[4.24,7.73,2.36*s],[2.32,7.92,4*s],[-.29,8.21,4.58*s],
          [-2.82,8.38,4*s],[-4.57,8.61,4.12*s],[-5.77,8.49,2.04*s],[-6.05,6.43,1.87*s]],
          gold,bronze,[0,.31,0],[0,.02,.08*s]);
        badge(4.87,8.02,.95);
        rod([2.06,14.64,0],[3.85,15.71,0],.61,gold,.41);return;
      }
      if(guard){
        // Tall folded white felt, with the fall behind the neck and a gilt socket.
        const shade=0xc2ab86;
        ring([[6.58,0,4.66,4.27,bronze],[7.56,0,5.14,4.65,ruby],[8.32,0,5.25,4.78,red],
          [9.17,0,5.44,4.87,gold],[9.65,0,5.22,4.72,bronze],[10.02,0,5.18,4.7,shade],
          [15.32,-.49,4.62,4.44,ivory],[18.24,-1.58,4.46,4.17,ivory],
          [19.14,-2.04,3.67,3.61,shade],[19.47,-2.33,2.72,2.88,ivory]],14);
        ring([[4.71,-6.46,.37,3.09,bronze],[5.18,-6.4,.54,3.34,gold],
          [5.5,-6.36,.58,3.26,shade],[11,-5.31,1.13,3.58,ivory],
          [16.67,-5.08,1.5,3.77,ivory],[18.86,-4.11,1,2.84,shade]],10);
        for(const side of [-1,1]){
          braid([[5.26,9,0],[4.12,9.67,3.1*side],[-.24,10.3,4.72*side],[-4.25,11.51,2.84*side]],
            gold,bronze,[0,.31,0],[.09,0,.09*side]);
        }
        rod([5.18,8.86,0],[4.11,14.82,0],.46,gold,.77,7);
        badge(5.4,9.61,1.2);return;
      }
      const c=elite?red:light?0x177259:ivory;
      ring([[6.59,0,4.75,4.37,bronze],[11.47,-.31,4.66,4.14,c],[13.93,-.82,2.56,2.37,elite?gold:ruby]]);
      for(let i=0;i<3;i++){
        const y=6.54+1.74*i,k=i%2?-.94:.93,w=5.33-i*.24;
        const col=i===1&&(kind===3||light)?gold:c,low=col===red?ruby:col===gold?bronze:light?0x124d3c:0xb8ac8c;
        ring([[y,-.46,w,4.44,low,k],[y+1.17,-.45,w+.52,5.21,col,k],[y+2.21,-.53,w-.36,4.59,low,k]],12);
      }
      for(const s of [-1,1]){
        braid([[4.87,9.31,0],[3.89,10.1,s*3.46],[-.39,10.96,5.25*s],[-3.86,10.18,4.13*s],
          [-5.87,9.01,1.04*s]],elite?gold:ivory,elite?bronze:0xad9767,[0,.28,0],[.03,.06,.08*s]);
      }
      badge(5.13,9.25,1.13);
      if(kind===0)rod([.64,7.11,4.88],[.41,1.81,5.2],.13,bronze,.29);
    }
    face();
    if(model==='forage'||model==='landwehr')forage();
    else if(model==='slouch'||model==='liberty'||model==='winter')irregular();
    else if(model==='rifle')rifle();
    else if(model==='fur'||model==='bonnet')fur();
    else if(model==='mitre')mitre();
    else if(model==='helmet')helmet();
    else if(model==='shako'||model==='cap')shako();
    else if(model==='wrap'||model==='drape')eastern();
    else folded();
    if(!command&&kind===3){
      const y=({fur:13,mitre:11,shako:12,helmet:9,wrap:9})[model],z=model==='fur'?-4.93:-4.19;
      rod([-.83,y,z+.44],[-1.62,y+.74,z-.68],.8,bronze,.7,6);
      feather(-1.62,y+.62,z-.69,-2.69,model==='wrap'?10.21:7.15,red,1.48);
    }
    if(!command&&guard){
      const roots={bonnet:[1.55,10.77,-5.61],fur:[.4,13.26,4.96],mitre:[3.66,16.74,-1.51],
        cap:[.43,9.49,-4.42],bicorne:[1.41,11.89,4.83],wrap:[4.12,14.48,0],helmet:[.28,11.41,1.92]};
      const [x,y,z]=roots[model];
      rod([x,y-.87,z*.87],[x,y+.87,z],.88,bronze,.57,7);
      feather(x,y,z,-1.97,model==='mitre'?9.12:model==='wrap'?10.4:12.08,ivory,1.84);
      feather(x-.36,y,z*.96,-4.7,8.15,v===6?ink:red,1.08);
    }
    if(!command&&light&&model==='wrap')feather(.15,10.69,-4.37,-6.24,7.73,green,1.63);
    if(command){
      // The socket sits on the cockade of the folded hat or at the
      // turban clasp. Let the two lower plumes sweep back along the brim.
      const x=v===8?4.1:1.54,y=v===8?10.1:12.3,z=v===8?0:4.78;
      rod([x,y-.38,z],[x-.57,y+2.22,z],.69,bronze,.94,8);
      rod([x-.55,y+1.86,z],[x-.69,y+2.47,z],1.06,gold,.93,8);
      feather(x-.58,y+1.94,z-.45,-7.87,6.5,v===8?green:red,1.68);
      feather(x-.65,y+2.17,z-.08,-4.94,10.44,ivory,2.11);
      feather(x-.74,y+2.36,z+.52,-1.24,7.89,ivory,1.32);
    }
    const head=finish();
    cache.set(key,head);
    return head;
  }
  return {get};
})();
