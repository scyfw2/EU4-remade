'use strict';
// One atlas pixel is one local unit. Waist at y=0, collar at 22, front at +X.
// The animation owns the joints. Each disconnected piece is made only once.
window.GloryUniform=(()=>{
  const tau=2*Math.PI,cache=new Map();
  const ivory=0xf5efdc,leather=0x34282a,sole=0x191920,oak=0x805034,
    steel=0xb1bec3,brass=0xe5b454,gilt=0xffdf8b,bronze=0x946029;
  // Coat, facings, breeches, webbing and plastron in the original atlas order.
  const uniforms=[
    [0xc12530,0xe29b36,ivory,ivory,ivory],
    [0x217736,0xb72027,ivory,0xe0b331,0x22632d],
    [0x18385d,0xb62531,0x243954,ivory,0x153352],
    [0x173b5e,0xb4312a,0xc8cbda,0x382d2b,0x112f49],
    [0x345e83,ivory,0xe4bb84,ivory,ivory],
    [0x253c5c,0xc52633,0x233852,ivory,0x20314b],
    [0x29452f,0xab2522,ivory,ivory,0x243a2b],
    [0xcf843b,0xba2e2a,ivory,ivory,0xd59241],
    [0x496337,0xd09a1f,ivory,0xdfa922,ivory]
  ];
  // Reuse each set of scratch arrays across a whole kit. Finish computes
  // normals on the shared vertices before expanding to the pose buffer.
  function partBuilder(T){
    const xyz=[],rgb=[],indices=[],colors=new Map();
    function vertex(x,y,z,col,k=1){
      if(!colors.has(col))colors.set(col,new T.Color(col));
      const t=colors.get(col);
      rgb.push(t.r*k,t.g*k,t.b*k);xyz.push(x,y,z);
      return xyz.length/3-1;
    }
    function finish(){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      g.setIndex(indices);g.computeVertexNormals();
      const flat=g.toNonIndexed();
      const {position,normal,color}=flat.attributes;
      g.dispose();flat.dispose();
      xyz.length=rgb.length=indices.length=0;
      return {xyz:position.array,n:normal.array,color:color.array};
    }
    function strip(a,b,wrap=false){
      for(let i=0;i<a.length-(wrap?0:1);i++){
        const j=(i+1)%a.length;
        indices.push(a[i],b[i],b[j],a[i],b[j],a[j]);
      }
    }
    return {xyz,rgb,indices,vertex,strip,finish};
  }

  function tailor(T,hide,polish){
    const builder=partBuilder(T),{vertex,indices,strip}=builder;
    // Section = height, front radius, side radius, forward offset, light,
    // fold slope, colour and height gain at the front. Neighbouring rings share
    // normals so the light rolls over the fabric instead of its triangles.
    function loft(rows,col,n=9,z=0,caps=3){
      let last;
      for(const [y,r,w,x=0,k=1,tilt=0,tone=col,rise=0] of rows){
        const ring=[];
        for(let i=0;i<n;i++){
          const a=tau*i/n,dx=Math.cos(a),dz=Math.sin(a);
          // A narrow highlight follows polished boots around the calf.
          const shine=(tone===hide||tone===polish) ? .87+.87*Math.max(0,Math.cos(a-.59))**12 : 1;
          const sheen=(1+.085*Math.cos(a*2-.8)+.038*Math.sin(a*3+y*.13))*shine;
          ring.push(vertex(x+r*dx,y+tilt*Math.sin(a+.73)+rise*dx,z+w*dz,tone,k*sheen));
        }
        if(last)strip(last,ring,true);
        else if(caps&1)for(let i=2;i<n;i++)indices.push(ring[0],ring[i-1],ring[i]);
        last=ring;
      }
      if(caps&2)for(let i=2;i<n;i++)indices.push(last[0],last[i],last[i-1]);
    }
    return {...builder,loft};
  }

  // Artillery and infantry share three immutable hand meshes.
  const hands=new Map();
  function hand(T,variant,officer){
    const skin=variant===8?0xcb885d:officer?ivory:0xe09b70;
    if(hands.has(skin))return hands.get(skin);
    const {loft,finish}=tailor(T);
    // Rounded metacarpals, four curled fingers and an overlapping thumb.
    loft([[-2.13,.94,1.04,-.17,.67],[-1.58,1.52,1.54,-.26,.96],
      [.49,1.73,1.62,-.29,1.05],[1.68,1.53,1.47,-.18,1.18],[2.24,1.21,1.31,0,.71]],skin,7);
    for(let i=0;i<4;i++){
      const y=-1.91+i*.84,x=i===0?.67:.99;
      loft([[y,.59,.9,x,.69],[y+.31,.91,1.34,x,1.12],[y+.84,.68,1.13,x,.89]],skin,6,.23,0);
    }
    loft([[-.13,.43,.41,1.23,.83],[.42,.65,.64,1.1,1.16],
      [1.44,.81,.71,.35,1.16],[1.78,.51,.38,-.15,.88]],skin,6,1.17);
    const mesh=finish();
    hands.set(skin,mesh);
    return mesh;
  }
  function mannequin(T,variant,officer=false,branch=''){
    const key=branch+'/'+variant+'/'+Number(officer);
    if(cache.has(key))return cache.get(key);
    const [coat,trim,trouser,belt,vest]=uniforms[variant];
    const oriental=variant===8,french=variant===5;
    const heavy=branch==='heavy_artillery',siege=branch==='siege_artillery',rockets=branch==='rocket';
    const pants=officer&&variant!==2&&variant!==4?ivory:trouser;
    const hide=oriental?0x4e2621:officer?0x29252a:0x332e30;
    const polish=oriental?0x78342a:officer?0x453c39:0x493832;
    const lace=officer?brass:trim;
    const braid=officer?gilt:variant===4?0x9b3025:oriental?brass:ivory;
    const facing=variant===3||variant===6?coat:trim;
    const parts={hand:hand(T,variant,officer)};
    const {vertex,indices,strip,loft,finish}=tailor(T,hide,polish);
    function save(name){parts[name]=finish();}
    // Small convex metal studs on the front or back of a surface.
    function stud(x,y,z,r,sign=1){
      const mid=vertex(x+.48*r*sign,y,z,gilt,1.36);
      const rim=[];
      for(let i=0;i<6;i++){
        const a=tau*i/6,c=Math.cos(a);
        rim.push(vertex(x,y+r*c,z+sign*r*Math.sin(a),brass,.86+.47*c));
      }
      for(let i=0;i<6;i++)indices.push(mid,rim[i],rim[(i+1)%6]);
    }
    // Piping, hanging cords and folded turnbacks. The central ridge
    // catches the sun, while the two outer edges sit against the cloth.
    function braidStrip(points,tone,face=1){
      let prev;
      for(let i=0;i<points.length;i++){
        const [x,y,z,w]=points[i];
        const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
        const dy=b[1]-a[1],dz=b[2]-a[2],k=w*face/Math.hypot(dy,dz);
        const row=[vertex(x,y+k*dz,z-k*dy,tone,.56),
          vertex(x+face*Math.min(w,.27),y,z,tone,1.29),
          vertex(x,y-k*dz,z+k*dy,tone,.83)];
        if(prev)strip(prev,row);
        prev=row;
      }
    }
    function chestCord(points,tone,height,face=1){
      braidStrip(points.map(([y,z,w])=>[surface(y,z,face)+height*face,y,z,w]),tone,face);
    }
    // The short front of the tunic ends at the waist. A rounded seat joins
    // the two breeches behind the belt when the legs are spread apart.
    loft([[-3.77,2.39,3.24,-.21,.63],[-2.52,3.89,5.57,-.2,.91],
      [-.88,4.38,6.08,-.18,.93],[1.22,4.36,6.04,-.13,.71]],pants,12,0,1);
    const tunic=[[.33,4.62,6.03,-.08,.74],[3.35,4.48,5.8,.03,.64],[4.53,4.82,6.18,.21,1.13,.26],
      [5.55,4.53,6.05,.21,.77,-.13],[9.6,5.1,6.98,.36,.94],
      [14.1,5.74,7.81,.48,1.13],[17.25,5.37,8.2,.27,1.02],
      [19.42,4.66,7.77,.05,1.06],[20.86,3.69,6.22,.03,.97],
      [21.6,3.23,4.06,.1,.69]];
    loft(tunic,coat,16);
    // Sample both sides of the chest so straps follow its curvature.
    function surface(y,z,f){
      const i=tunic.findIndex(p=>p[0]>=y),a=tunic[i-1],b=tunic[i];
      const u=(y-a[0])/(b[0]-a[0]),v=k=>a[k]+u*(b[k]-a[k]);
      return v(3)+f*v(1)*Math.sqrt(Math.max(.03,1-(z/v(2))**2));
    }
    function ribbon(path,f,col,lift){
      let prev;
      for(const [y,c,w] of path){
        const row=[];
        for(const p of [-1,-.79,.79,1]){
          const z=c+w*p*f,edge=Math.abs(p)===1;
          const x=surface(y,z,f)+f*(lift*(y<=3?.12:y>21?.42:1)+(edge?0:.17));
          row.push(vertex(x,y,z,col,edge?.53:p>0?.94:1.1));
        }
        if(prev)strip(prev,row);
        prev=row;
      }
    }
    const plastron=[[3.36,0,1.34],[4.53,0,1.47],[5.55,0,1.57],[9.6,0,1.78],
      [14.1,0,2.12],[17.25,0,2.41],[19.42,0,2.68],[21,0,2.3]];
    ribbon(plastron,1,officer&&variant===4?0xb42b28:vest,.32);
    for(const s of [-1,1]){
      // Coloured piping outlines the opening even under the cross belts.
      chestCord(plastron.map(([y,,w])=>[y,s*w,officer?.26:.19]),officer?brass:trim,.5);
      if(oriental)for(let j=0;j<4;j++){
        const y=8.7+2.97*j;
        chestCord([[y,0,.22],[y-.1,1.89*s,.2],[y+.28,3.24*s,.16]],brass,.63);
        stud(surface(y+.3,s*3.19,1)+.63,y+.3,s*3.19,.39);
      }
    }
    if(!oriental&&!siege)for(const side of [-1,1]){
      for(let i=0;i<5;i++){
        const y=5.94+i*3.09,z=side*(1.1+i*.175);
        const x=surface(y,z,1);
        if(officer||variant===0||variant===4){
          const end=side*(2.45+i*.39);
          chestCord([[y,z,.27],[y+.06,(z+end)/2,.26],[y+.19,end,.2]],braid,.59);
        }
        stud(x+.72,y,z,.49);
      }
    }
    loft([[20.85,3.54,4.03,.25,.71],[21.28,3.68,4.2,.23,1.02],
      [23.17,3.46,3.87,.22,1.09],[23.33,3.5,3.93,.24,.84,0,lace],
      [23.7,3.41,3.74,.2,1.22,0,lace]],trim,12,0,2);
    // Contrasting collar tabs and a black neck stock behind the jaw.
    loft([[23.54,3.31,3.48,.16,.61],[24.11,3.24,3.47,.09,.97],
      [24.4,3.18,3.43,.06,.77]],sole,10,0,0);
    for(const s of [-1,1]){
      braidStrip([[3.95,21.47,.28*s,.26],[3.84,22.16,.56*s,.22],[3.43,22.49,2.03*s,.21],
        [2.94,22.54,2.87*s,.13]],braid);
      stud(3.73,22.28,1.1*s,.42);
      chestCord([[4.4,2.05*s,.13],[8.8,3.24*s,.15],[13.7,4.41*s,.17],
        [17.4,5.26*s,.19],[20.62,4.73*s,.17]],officer?trim:coat,.22,-1);
    }
    // White buff leather braces or a single baldric according to the uniform.
    if(!oriental&&!(officer&&french))for(const f of [1,-1]){
      if(siege&&f===1)continue;
      const sides=officer||variant===3?[-1]:[-1,1];
      for(const s of sides){
        const web=officer&&variant!==1?ivory:belt;
        const w=officer?.97:1.09;
        const path=[[2.85,-3.94],[4.53,-3.32],[5.55,-2.94],[9.6,-1.03],[12.8,.63],
          [14.1,1.33],[17.25,3.13],[19.42,4.35],[20.76,4.79],[21.25,4.13]];
        ribbon(path.map(([y,z])=>[y,z*s,w]),f,web,f<0?.41:s<0?.7:.98);
      }
    }
    // A paired shoulder cord drapes from the right epaulette. The two
    // loops hang clear of the breast, ending in weighted metal points.
    if(officer&&!siege){
      for(const drop of [0,1.22]){
        chestCord([[20.44,6.25,.29],[17.96,6.12,.28],[15.32-drop,5.66,.27],
          [14.04-drop,4.79,.26],[13.79-drop,3.81,.25],[14.46-drop*.74,2.65,.24],
          [16.27,1.77,.22]],drop?brass:gilt,1.01);
        const y=12.1-drop, z=4.84-drop*.45;
        const x=surface(y,z,1)+1.17;
        braidStrip([[x,y,z,.17],[x+.22,y+1.31,z,.19],[x+.25,y+2.22,z,.21]],gilt);
        loft([[y-.64,.11,.13,x,.81],[y+.12,.36,.32,x,1.19],[y+.44,.23,.21,x,.98]],brass,5,z);
      }
    }
    // Slight bevel, dark lower stitching and an inset brass waist plate.
    const web=oriental?0xe1aa1f:officer?0xd19c45:belt;
    loft([[.62,4.79,6.23,0,.45],[1,5.01,6.4,0,.89],[1.54,5.07,6.46,0,1.06],
      [3.13,4.95,6.29,0,1.03],[3.54,4.82,6.22,0,.76]],web,14,0,0);
    if(!oriental){
      loft([[.92,.43,1.27,5.11,.58],[1.19,.6,1.58,5.11,1],[2.94,.6,1.58,5.11,.84],
        [3.23,.39,1.36,5.11,1.36]],brass,8);
      stud(5.68,2.08,0,.75);
      for(const s of [-1,1]){
        loft([[.78,.15,.38,4.08,.58],[1.21,.22,.42,4.16,1.14],
          [3.17,.22,.42,4.04,.93],[3.4,.16,.41,3.95,.76]],officer?gilt:leather,5,3.64*s,0);
      }
      if(!officer&&!siege&&variant!==3)stud(7.09,11.55,0,.76);
    }
    if(!oriental){
      const tail=variant===0||variant===4||french?1:.61;
      for(const side of [-1,1]){
        loft([[-12.4*tail,1.02,1.83,-5.55,.69,.28],[-11.1*tail,1.41,2.52,-5.35,1,.36],
          [-9.47*tail,1.62,2.71,-5.04,.71,.52,coat],[-3.05,2.35,3.08,-3.96,1.02,.23,coat],
          [1.6,2.19,2.91,-2.47,.73,0,coat]],trim,8,side*2.72,1);
        const turnback=variant===0?ivory:trim;
        braidStrip([[-6.19,-2.94,side*2.67,.13],[-6.59,-6.89*tail,side*1.85,.5],
          [-6.75,-9.64*tail,side*1.98,.98],[-6.84,-11.1*tail,side*2.63,1.34],[-6.74,-11.89*tail,side*3.23,1.18]],turnback,-1);
        stud(-6.32,-3.4,side*3.25,.51,-1);
        stud(-7.01,-10.27*tail,side*2.52,.39,-1);
      }
      // Flap and clasp on the cartridge pouch behind the left hip.
      loft([[-1.31,.82,2.02,-4.86,.64],[-.89,1.18,2.49,-4.9,.88],
        [1.14,1.31,2.54,-4.92,.84],[1.29,1.56,2.67,-4.96,.56],
        [3.36,1.51,2.64,-4.84,1.24],[3.9,.97,2.48,-4.76,.93]],leather,8,-4.48);
      stud(-6.45,1.72,-4.48,.46,-1);
    }
    if(siege){
      // Waxed leather apron with a narrow bib, two ties and a hanging
      // tool pocket. End it above the thighs so the loader can kneel.
      const apron=officer?0x634331:0x845437;
      ribbon([[3.11,0,5.21],[5.57,0,5.42],[9.6,0,4.78],[14.1,0,3.72],
        [17.74,0,3.41],[18.4,0,3.08]],1,apron,1.58);
      for(const s of [-1,1])ribbon([[16.82,2.81*s,.51],[19.52,3.87*s,.61],[21.13,3.86*s,.59]],1,hide,1.69);
      loft([[.48,.93,3.15,5.28,.64],[4.32,1.05,3.27,5.51,1.09],
        [5.17,1.18,3.33,5.62,.92,0,hide]],apron,8);
      stud(6.77,4.15,0,.53);
    }
    if(rockets){
      // Insulated collar and a metal-edged fuse tin on the back belt.
      loft([[19.94,4.86,6.88,.06,.83],[20.81,4.68,6.12,.03,1.14],
        [21.95,4.24,4.75,.03,.92,0,brass]],hide,9,0,0);
      loft([[.02,1.37,2.36,-5.87,.79],[5.83,1.48,2.48,-5.89,1.08],
        [6.62,1.67,2.67,-5.82,1.23,0,brass]],polish,7,3.14);
    }
    for(const side of [-1,1]){
      if(heavy){
        loft([[16.62,3.87,3.08,0,.71],[20.47,4.11,3.51,.12,1.06],
          [21.44,3.74,3.04,.12,1.15,0,officer?gilt:brass],
          [22.09,2.36,2.48,.16,.91]],0xb42b28,8,side*7.64);
        continue;
      }
      if(siege&&!officer){
        loft([[19.12,3.07,2.98,.12,.83],[20.91,3.18,3.01,.12,1.03],
          [21.31,1.91,1.98,.13,.85,0,trim]],coat,7,side*7.04);
        continue;
      }
      // Rounded shoulder wings with a raised rim and officer bullion fringe.
      const wing=officer?(french||variant===1?trim:brass):lace;
      if(officer)for(let j=0;j<9;j++){
        const a=.21+j*.34;
        const z=side*(7.3+Math.sin(a)*2.82),x=Math.cos(a)*3.26;
        loft([[17.73,.31,.31,x,.51],[18.08,.45,.44,x,1.13],[20.69,.39,.36,x,.81]],wing,5,z,1);
      }
      loft([[19.84,2.88,2.52,.13,.7],[20.5,3.4,3.15,.12,.93],
        [20.94,3.42,3.16,.12,1.25],[21.16,3.03,2.95,.13,.86],
        [21.47,1.98,1.93,.23,1.18]],wing,11,side*7.08,3);
      // Braided edge and a short shoulder tab, visible at steep map angles.
      loft([[20.47,3.46,3.2,.12,.88],[20.92,3.47,3.21,.12,1.17]],
        officer?gilt:variant===4?trim:braid,11,side*7.08,0);
      loft([[21.07,1.07,2.08,.13,.82],[21.56,1.05,2.14,.13,1.19]],
        officer?brass:coat,8,side*5.95,2);
      loft([[21.29,.97,1.14,0,.91],[21.56,.89,1.05,0,1.19],[21.78,.51,.66]],officer?gilt:brass,6,side*6.82,2);
    }
    save('coat');
    // Upper arm, wrist and elbow overlap enough to allow a full bend.
    loft([[-1.39,1.78,1.9,0,.59],[.09,2.55,2.62,-.17,.92],
      [1.59,2.84,2.68,-.15,1.14,.5],[2.32,2.45,2.57,0,.69,.27],
      [3.39,2.95,2.83,.07,1.14,-.29],[7.73,3.13,3.14,.23,.97],
      [10.4,3.55,3.31,.12,1.08],[12.52,3.35,3.27,0,1.12],
      [13.93,2.29,2.34,0,.97],[14.35,1.2,1.22,0,.84]],coat,9);
    // The two sleeve chevrons bend with the upper arm.
    if(officer){
      for(const y of [5.69,6.61]){
        braidStrip([[2.33,y+.72,-2.13,.23],[3.14,y+.29,-1.08,.24],
          [3.28,y,0,.27],[3.14,y+.29,1.08,.24],[2.33,y+.72,2.13,.23]],brass);
      }
    }
    save('sleeve');
    loft([[.92,1.68,1.72,0,.76],[1.28,2.13,2.19,0,.88],[3.56,2.25,2.3,0,1.04],
      [3.79,2.32,2.37,0,1.35,0,officer?gilt:lace],[4.17,2.26,2.32,0,.87,0,lace],
      [4.3,2.06,2.08,0,.56,0,coat],[5.14,2.42,2.45,.04,1.15,.5,coat],
      [7.73,2.55,2.61,.05,.95,.16,coat],[9.7,2.69,2.76,-.09,1.13,-.45,coat],
      [10.73,2.48,2.58,-.18,.74,.06,coat],[12.39,2.65,2.55,0,1.06,0,coat],
      [13.23,1.75,1.82,0,.84,0,coat]],facing,8);
    loft([[.62,1.84,1.9,0,.71],[1.21,2.05,2.13,0,1.08]],ivory,8,0,0);
    loft([[3.51,2.38,2.4,0,.81],[3.99,2.43,2.44,0,1.16]],braid,8,0,0);
    // Shaped cuff flap, with raised buttons continuing onto the sleeve.
    braidStrip([[2.18,1.52,0,.75],[2.39,3.42,0,.83],[2.29,4.65,0,.88],
      [2.62,6.22,0,.8],[2.6,6.88,0,.08]],variant===0?coat:facing);
    for(const y of [2.35,4.12,5.87])stud(y<3?2.51:y<5?2.7:2.92,y,0,.42);
    if(officer){
      loft([[1.58,2.2,2.21,0,.87],[1.94,2.21,2.24,0,1.24]],brass,8,0,0);
    }
    if(rockets){
      // Heavy gauntlet attached to the moving forearm, clear of the hand.
      loft([[.57,2.11,2.09,0,.72],[2.89,2.63,2.65,0,.98],
        [6.94,3.27,3.16,0,1.12],[7.62,3.36,3.31,0,1.21,0,brass],
        [7.94,2.65,2.67,0,.84]],0x683923,8,0,0);
    }
    save('cuff');

    const full=oriental?1.22:1;
    loft([[-1.54,2.09,2.12,.15,.62],[.04,2.79,2.66,.23,1.02],
      [2.11,2.96*full,2.76*full,.15,1.06,.4],[2.86,2.71*full,2.67*full,.04,.73,.29],
      [4.15,3.14*full,2.96*full,.07,1.11,-.5],[9.72,3.58*full,3.17*full,.17,1.04],
      [13.25,3.73*full,3.29*full,.17,.91,-.41],[14.57,3.97,3.43,-.26,1.12,.53],
      [16.39,3.87,3.42,-.34,.75],[19.13,3.22,2.95,-.45,.65]],pants,9);
    save('thigh');
    // The ankle joint sits inside the vamp, 3.05 above the sole. The
    // turned boot top slopes away behind the knee to let it flex.
    loft([[-.75,1.74,1.74,-.17,.66],[.62,2.03,1.95,-.06,.96],
      [1.46,2.28,2.11,.08,1.28,.18],[2.04,2.04,1.94,.12,.58,-.16],
      [2.61,2.3,2.09,-.08,1.21,-.33],[3.27,2.02,1.97,-.05,.72,.04],
      [4.01,2.19,2.03,.01,1.09,.31],[5.18,2.11,2.1,-.06,.98],
      [9.44,2.89,2.52,-.48,1.24],[11.52,2.94,2.63,-.36,.99],
      [12.51,2.79,2.57,-.22,.72,0,hide,.46],
      [13.55,2.71,2.61,-.09,.81,0,hide,.63],
      [14.83,2.65,2.57,-.04,.98,0,hide,.8],
      [15.43,2.64,2.56,.03,.48,0,pants,.74],
      [16.53,2.98*full,2.72*full,.1,1.06,.21,pants],[18.28,2.82,2.74,.2,.93,0,pants],
      [19.51,1.98,1.96,.21,.76,0,pants]],hide,10);
    loft([[12.45,2.84,2.63,-.21,.66,0,hide,.57],
      [12.89,3.09,2.88,-.2,1.03,0,polish,.64],
      [14.87,3.15,2.96,-.06,.97,0,polish,.87],
      [15.15,3.25,3.02,-.04,1.25,0,officer?brass:polish,.9],
      [15.55,3.18,2.97,-.04,.96,0,officer?brass:hide,.89],
      [15.68,2.54,2.41,-.04,.54,0,hide,.84]],polish,10,0,0);
    // Stitched rear panels follow the full shape of the calf.
    braidStrip([[-2.22,4.33,0,.14],[-2.22,5.18,0,.15],[-3.43,9.44,0,.17],
      [-3.36,11.52,0,.19],[-3.11,12.35,0,.18]],polish,-1);
    // Ankle ties, heel counter and a drop at the officer's front boot peak.
    loft([[3.77,2.25,2.18,-.04,.59],[4.26,2.23,2.21,-.05,1.29],
      [4.62,2.2,2.16,-.04,.84]],polish,10,0,0);
    stud(2.17,4.21,0,.38);
    if(officer){
      loft([[12.18,.37,.46,3.23,.61],[12.65,.56,.69,3.28,1.13],
        [14.61,.27,.29,3.23,.9],[15.49,.31,.26,3.21,.87]],brass,6);
      stud(3.22,15.37,0,.58);
    }
    save('boot');

    // Separate stacked heel and forefoot leave a small arch under the sole.
    loft([[0,1.86,1.85,-.77,.62],[.73,2.07,2.03,-.7,1.26],
      [1.24,2.12,2.1,-.66,.93]],sole,8);
    loft([[.06,2.36,2.02,4.14,.72],[.37,3.02,2.27,4.14,1.13],
      [.98,3.28,2.34,3.96,.96]],sole,10);
    loft([[.81,4.65,2.13,2.1,.7],[1.13,5.09,2.35,2.11,.93],
      [1.38,5.04,2.33,2.12,1.45,0,polish],[1.61,4.86,2.28,2.12,.7,0,hide],
      [2.23,4.76,2.26,2.08,1.3,.13,hide],[2.79,4.37,2.18,1.85,1.16,-.11,polish],
      [3.08,3.64,2.06,1.26,.81,.04,hide],[3.87,2.51,2.02,.19,1.12,.12,hide],
      [4.73,2.22,2.04,-.05,.85,0,hide]],sole,10);
    save('foot');

    // Tools along +Y. The sponge clears the bore even during the ram stroke.
    loft([[0,.62,.62,0,.72],[.68,.78,.78,0,1.23],[45.82,.72,.72,0,1.02],
      [46.4,.83,.83,0,.88,0,steel],[48.47,.91,.91,0,1.17,0,steel],
      [49.18,1.36,1.36,0,.54,0,ivory],[49.86,1.8,1.8,0,.93,0,ivory],
      [51.9,1.89,1.89,0,1.08,.18,ivory],[53.47,1.81,1.81,0,.84,-.34,ivory],
      [55.5,1.91,1.91,0,1.07,.23,ivory],[58.18,1.84,1.84,0,.89,-.29,ivory],
      [60.61,1.9,1.9,0,1.13,.11,ivory],[63.41,1.85,1.85,0,.99,0,ivory],
      [64.58,1.53,1.53,0,1.12,0,ivory],[65,.94,.94,0,1.1,0,ivory]],oak,9);
    save('sponge');
    loft([[0,.53,.53],[10.82,.44,.44],[11.3,.71,.71,0,.8,0,bronze],
      [12,.77,.77,0,1.17,0,0xff8c42],[12.8,.45,.45,0,1.18,0,0xffcf76]],oak,6);
    save('match');
    loft([[-4,.61,.61],[-3.54,.85,.85],[-2.92,.63,.64,0,.81,0,leather],
      [1.16,.55,.55,0,1.14,0,leather],[1.63,.84,2.67],[2.09,.86,2.54],
      [2.43,.72,.39,0,.88,0,steel],[19.6,.61,.38,0,1.14,0,steel],
      [25.63,.51,.34,.53,1.13,0,ivory],[29,.07,.08,1.29,1.07,0,steel]],brass,7);
    save('sword');
    const curve=oriental?2.65:1;
    loft([[0,.91,.92],[1.22,1.09,1.13],[2.55,.99,.99],
      [2.74,.9,.96,0,.77,0,leather],[9.7,.92,.91,.11*curve,1.22,0,leather],
      [20,.82,.86,.63*curve,1.04,0,leather],[24.27,.78,.82,curve,.68,0,leather],
      [24.6,.88,.91,curve],[26.36,.86,.82,1.21*curve],[27,.46,.49,1.35*curve]],brass,7);
    save('sheath');
    const head=GloryGunnerHead.build(T,variant,officer,branch);
    const geom=head.geometry.index?head.geometry.toNonIndexed():head.geometry;
    parts.head={xyz:geom.attributes.position.array,color:geom.attributes.color.array,n:geom.attributes.normal.array};
    if(geom!==head.geometry)geom.dispose();
    head.geometry.dispose();head.material.dispose();
    cache.set(key,parts);return parts;
  }
  return {partBuilder,hand,mannequin};
})();
