'use strict';
// Clothing uses the artillery rig's joint centres, with the waist at y=0.
// Colours follow the national ready poses in the infantry animation libraries.
window.GloryInfantryKit=(()=>{
  const cache=new Map(),tau=Math.PI*2;
  const red=0xb82533,blue=0x18395c,navy=0x142d47,green=0x195236,hunter=0x253e2a,
    white=0xf4efdc,gold=0xeaba59,black=0x27232a,hide=0x503428,grey=0xa7a9a6;
  // Coat, facings, trousers, gaiters and baldric. Zero denotes an open front.
  // Britain, Spain, generic, Prussia, USA, France, Russia, Austria, Ottoman.
  const dress=[
    [[red,white,0xc5cddd,0x898b9c,white],[white,red,white,black,white],[green,red,green,hunter,gold],
     [navy,black,navy,grey,black],[blue,white,0xe0bc8f,grey,white],[navy,red,white,white,white],
     [hunter,red,hunter,black,hide],[grey,black,white,black,black],[0xa03c1c,0x427578,white,white,0x54888f]],
    [[red,white,white,black,white],[white,0x36678a,white,black,white],[green,gold,white,white,gold],
     [blue,red,0x8e989c,black,black],[blue,white,white,white,white],[navy,red,white,white,white],
     [hunter,red,white,white,hide],[white,navy,0x357594,0x357594,white],[red,hunter,0x3a2a42,black,black]],
    [[red,green,white,black,white],[hunter,red,white,black,0],[green,red,0xb7a89b,black,black],
     [navy,red,white,black,black],[blue,red,white,black,white],[navy,green,navy,black,white],
     [hunter,gold,hunter,black,hide],[grey,green,grey,black,black],[green,gold,white,white,gold]],
    [[red,blue,white,black,white],[white,0x603b63,white,black,white],[green,gold,green,hunter,gold],
     [blue,red,white,white,grey],[blue,white,white,black,white],[navy,red,white,black,white],
     [hunter,red,white,white,hide],[white,red,white,black,white],[0x8c2029,red,white,white,gold]],
    [[red,navy,navy,white,0],[navy,red,navy,white,0],[green,red,0xb09c88,black,0],
     [navy,red,white,black,0],[blue,red,0xe5c394,0xba8753,0],[navy,red,white,white,red],
     [hunter,red,white,black,0],[white,navy,0x367393,black,0],[red,hunter,0x30243a,black,0]]
  ];

  function get(T,variant,kind,officer=false){
    const command=officer==='command';
    const key=variant+kind*10+(command?200:officer?100:0);
    if(cache.has(key))return cache.get(key);
    const crew=kind===5;
    const [coat,trim,pants,boot,webbing]=dress[crew?1:kind][variant];
    const belt=command?0:crew?hide:kind===0?0x805734:webbing;
    const silk=coat===red?0x21416c:0xaf2036;
    const militia=kind===0,light=kind===2,gren=kind===3,guard=kind===4;
    const eastern=variant===8,highland=guard&&variant===0;
    const braid=officer||guard?gold:light?green:gren?red:variant===0?white:trim;
    const trimMetal=guard||officer?gold:white;
    const brass=0xc38b42,shadow=0x37282a;
    const piping=officer||guard||eastern?gold:light?0x98ac66:coat===white?trim:white;
    const thread=trim===white?navy:piping;
    const kit={hand:GloryUniform.hand(T,variant,officer)};
    const {rgb:col,indices:idx,vertex,strip,finish}=GloryUniform.partBuilder(T);
    function save(name){kit[name]=finish();}
    // Elliptical cuts: height, radii, offset, light, dye, seam slope.
    // Turning the local axis places the blanket roll across the pack.
    function loft(rows,dye,n=7,z=0,caps=3,roll=false){
      let prev;
      for(const [y,r,w,x=0,k=1,c=dye,tilt=0] of rows){
        const row=[];
        for(let i=0;i<n;i++){
          const a=tau*i/n,f=Math.cos(a),s=Math.sin(a);
          const shade=k*(1+.09*Math.cos(2*a-.73)+.045*Math.sin(a*3+y*.6));
          const u=x+r*f,v=y+tilt*f,t=z+w*s;
          row.push(roll?vertex(u,-t,v,c,shade):vertex(u,v,t,c,shade));
        }
        if(prev)strip(prev,row,true);
        else if(caps&1)for(let j=2;j<n;j++)idx.push(row[0],row[j-1],row[j]);
        prev=row;
      }
      if(caps&2)for(let i=2;i<n;i++)idx.push(prev[0],prev[i],prev[i-1]);
    }
    function stud(x,y,z,r,side=1,c=gold){
      const center=vertex(x+.42*r*side,y,z,c,1.58);
      const ring=[];
      for(let i=0;i<5;i++){
        const a=tau*i/5;
        ring.push(vertex(x,y+r*Math.cos(a),z+side*r*Math.sin(a),c,.79+.44*Math.cos(a)));
      }
      for(let i=0;i<5;i++)idx.push(center,ring[i],ring[(i+1)%5]);
    }
    function band(points,c,side=1){
      let last;
      for(let i=0;i<points.length;i++){
        const [x,y,z,w]=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
        const dy=b[1]-a[1],dz=b[2]-a[2],k=w*side/Math.hypot(dy,dz);
        const row=[vertex(x,y+k*dz,z-k*dy,c,.72),vertex(x,y-k*dz,z+k*dy,c,1.24)];
        if(last)strip(last,row);
        last=row;
      }
    }

    // Raised hardware, with a recessed centre and a tongue. The same
    // frame fits the cross-belt, greatcoat straps and cartridge pouch.
    function buckle(x,y,z,w,h,f=1){
      band([[x,y-h,z,w],[x,y+h,z,w]],brass,f);
      band([[x+f*.08,y-h*.69,z,w*.69],[x+f*.08,y+h*.69,z,w*.69]],shadow,f);
      band([[x+f*.14,y,z-w*.72,h*.17],[x+f*.14,y,z+w*.88,h*.17]],gold,f);
      band([[x+f*.17,y+h*.84,z-w,h*.16],[x+f*.17,y+h*.84,z+w,h*.16]],0xffdb8b,f);
    }
    const chest=[[.25,4.61,6.08,0,.7],[4.16,4.7,6.22,.2,.92],
      [5.33,4.58,6.02,.21,.71],[10.3,5.27,7.28,.38,1.03],
      [14.5,5.66,7.88,.48,1.14],[17.44,5.32,8.17,.23,.97],
      [19.8,4.43,7.52,.06,1.1],[21.67,3.21,4.09,.08,.77]];
    function face(y,z){
      const i=chest.findIndex(a=>a[0]>=y),a=chest[i-1],b=chest[i];
      const f=(y-a[0])/(b[0]-a[0]),r=n=>a[n]+(b[n]-a[n])*f;
      return r(3)+r(1)*Math.sqrt(Math.max(.01,1-(z/r(2))**2));
    }
    function web(path,c,w,lift){
      let last;
      for(const [y,z] of path){
        const row=[-1,0,1].map(s=>vertex(face(y,z+s*w)+lift+(s?0:.25),y,z+s*w,c,s<0 ? .76:s>0 ? .88:1.13));
        if(last)strip(last,row);
        last=row;
      }
    }
    loft([[-3.49,2.67,3.64,-.2,.66],[-1.42,4.38,6.04,-.13,1],[.9,4.4,6.13,-.12,.72]],pants,9,0,1);
    loft(chest,coat,12);
    const bib=militia?0xc5ad86:crew?0x604332:variant===0&&!guard&&!light||variant===5&&guard||variant===4&&!guard?white:
      (guard||light)&&variant===1||guard&&variant===4?red:eastern?trim:coat;
    web([[3.36,0],[5.4,0],[10.3,0],[14.5,0],[17.4,0],[20,0],[21.1,0]],bib,2.1,.26);
    loft([[20.71,3.55,4.14,.2,.78],[21.53,3.68,4.12,.2,1.07],[23.1,3.55,3.94,.2,.98],
      [23.48,3.44,3.87,.2,1.15,braid],[24.25,3.19,3.48,.1,.77,black]],trim,9);
    // The neck stock is inset between the two standing tabs.
    loft([[22.85,3.68,4.05,.22,.6],[23.24,3.68,4.05,.22,1.25]],thread,10,0,0);
    band([[3.94,21.35,0,.31],[4.02,22.98,0,.24],[3.58,23.54,0,.59]],black);
    for(const side of [-1,1]){
      const s=side;
      band([[3.97,21.04,s*.59,.21],[3.98,22.94,s*.52,.22],[3.24,23.2,s*2.33,.17]],thread);
      stud(3.75,22.04,1.51*s,.38,1,brass);
      // Pointed lapel at the top of the plastron.
      band([[6.31,16.8,s*1.76,.19],[5.09,19.77,s*2.33,.74],
        [3.38,21.11,s*2.63,.63]],guard?braid:trim);
      band([[5.22,4.33,2.16*s,.21],[5.86,10.5,2.16*s,.24],[6.34,14.55,2.16*s,.22],
        [5.78,17.5,2.17*s,.25],[4.55,20.12,2.2*s,.21]],guard?gold:trim);
      for(let i=0;i<4;i++){
        const y=6.28+i*3.87,z=(1.43+i*.12)*s;
        if(guard||eastern||officer||light&&variant===1){
          band([[face(y,z)+.65,y,z,.33],[face(y,3*s)+.54,y,3*s,.33],
            [face(y+.48,4*s)+.34,y+.48,4*s,.17]],gold);
        }
        if(guard||officer||eastern){
          // Looped buttonholes give the guard a wider braided chest.
          band([[face(y,z)+.71,y+.28,z,.11],[face(y+.61,3*s)+.64,y+.61,3*s,.16],
            [face(y+.48,4*s)+.59,y+.48,4*s,.19],[face(y,3*s)+.58,y,3*s,.16]],piping);
        }
        stud(face(y,z)+.73,y,z,guard ? .6:.52);
      }
      if(belt&&(s<0||!militia&&!light&&!eastern&&variant!==3&&variant!==6&&!guard)){
        web([[3.46,-4.01],[5.4,-3.1],[10.3,-.78],[14.5,1.4],
          [17.4,3],[19.8,4.38],[20.7,4.67],[21.31,3.8]].map(([y,z])=>[y,z*s]),belt,1.08,s<0 ? .78:1.07);
        // Leather edge and keeper above the intersection of the straps.
        for(const edge of [-1,1]){
          const path=[[3.5,-4],[10.3,-.78],[14.5,1.4],[17.4,3],[19.8,4.38]];
          band(path.map(([y,z])=>{
            const u=z*s+edge*1.04;
            return [face(y,u)+(s<0 ? .84:1.13),y,u,.088];
          }),belt===white?0xb7a988:brass);
        }
        band([[6.93,15.06,s*.63,.25],[6.4,15.97,s*2.97,.25]],brass);
        band([[6.98,15.43,s*.43,.2],[6.51,16.39,s*2.8,.2]],belt);
        if(s<0)stud(6.36,17.78,s*3.2,.48,1,brass);
      }
      if((militia||crew)&&!officer){
        // Unpadded jacket seams, without the line battalion's metal tabs.
        loft([[18.6,3.08,2.83,0,.79],[20.12,3.55,3.04,0,1.13],
          [21.22,1.72,2.23,0,.98]],coat,7,s*7.04);
        if(crew)loft([[20.42,3.01,.84,.21,.77],[21.47,2.91,.98,.27,1.11]],hide,6,s*5.47);
      }else{
        const wing=officer?gold:guard?red:braid;
        loft([[19.41,3.16,2.7,.12,.58],[20.36,3.64,3.15,.1,1.12],[20.83,3.61,3.1,.1,1.16,trimMetal],
          [21.41,2.15,2.25,.18,1,wing]],wing,8,s*7.24);
        // Shoulder tabs follow the top plane, visible also from overhead.
        loft([[21.17,1.17,2.47,.03,.64],[21.54,1.14,2.43,.02,1]],thread,6,s*6.32,2);
        loft([[21.55,.69,1.96,.02,1.27],[21.69,.45,1.74,.02,.96]],wing,6,s*6.24,2);
        loft([[21.46,.57,.58,0,.56],[21.87,.49,.5,0,1.65]],gold,5,s*4.82,2);
        stud(2.46,20.85,6.44*s,.55);
        if(light||gren||guard){
          // Contrasting crescent-shaped wing sewn to the shoulder seam.
          band([[3.09,20.5,5.32*s,.23],[3.72,19.93,7.22*s,.26],
            [3.11,19.84,9.03*s,.31],[1.31,20.22,10.18*s,.18]],piping);
        }
        if(command){
          // Padded crescents, a red velvet inset and a falling fringe of
          // twisted bullion. Keep the inner edge clear of the collar.
          loft([[19.63,4.21,3.66,0,.68,brass],[20.98,4.35,3.74,0,1.16],
            [21.87,3.91,3.46,0,1.39],[22.16,3.32,2.88,0,.78,brass],
            [22.28,2.74,2.36,0,.91,0x942132]],gold,12,s*8.23,2);
          loft([[22.06,1.61,2.68,0,.87],[22.59,1.36,2.61,0,1.16],
            [22.74,.73,2.37,0,1.37]],gold,8,s*6.59,2);
          for(let i=-5;i<=5;i++){
            const a=i*.37,x=Math.sin(a),z=Math.cos(a);
            loft([[15.46-.7*z,.45,.45,4.6*x,.77,brass],[16.24-.7*z,.79,.73,4.53*x,1.11],
              [19.38,.52,.57,4.24*x,.74],[20.47,.81,.69,4.1*x,1.24]],gold,5,s*(8.32+3.68*z));
          }
        }else if(gren||guard||officer){
          // A padded crescent and a falling fringe extend past the sleeve.
          const edge=guard?gold:gren?red:wing;
          loft([[19.18,3.92,3.2,0,.68],[20.77,4.21,3.71,0,1.17,edge],
            [21.81,3.48,3.24,0,1.41,edge],[22.19,2.69,2.17,0,.93]],wing,8,s*8.02,2);
          for(let i=-3;i<=3;i++){
            const x=3.93*Math.sin(i*.49),z=s*(8.31+3.51*Math.cos(i*.49));
            loft([[guard?15.14:16.35,.44,.52,x,.71],[20.46,.78,.76,x,1.06]],edge,4,z,1);
          }
        }
      }
      if(!highland){
        const l=guard||eastern?1.18:light ? .57:militia ? .75:.93;
        loft([[-12.8*l,1.2,2.32,-5.71,.84],[-10.57*l,1.57,2.6,-5.22,1.13],
          [-8.32*l,1.82,2.78,-4.69,.73,coat],[1.37,2.22,3.15,-2.71,.94,coat]],trim,7,s*2.65,1);
        band([[-6.13,-2.17,s*3.52,.19],[-6.85,-8.8*l,s*2,.85],[-7.04,-11.51*l,s*2.5,1.36]],guard?gold:trim,-1);
        // Paired turnbacks, a lining edge and a rear waist button.
        band([[-4.61,.43,4.17*s,.13],[-5.76,-2.17,s*3.32,.25],
          [-6.68,-7.83*l,s*1.11,.25],[-7.06,-12.45*l,s*1.33,.21]],piping,-1);
        band([[-3.53,.42,5.57*s,.23],[-4.95,-7.32*l,s*5.23,.5],
          [-5.47,-11.11*l,s*4.94,.54]],trim,-1);
        stud(-5.71,-.13,s*2.68,.61,-1);
        stud(-7.17,-10.9*l,s*2.4,.61,-1);
      }
    }
    if(militia&&!officer){
      // The knotted neckcloth and rolled collar read as a civilian jacket.
      const scarf=coat===red?0x424d5c:0x9a342d;
      loft([[19.91,4.41,5.39,.34,.74],[21.35,4.73,5.67,.36,1.26],
        [22.23,4.38,4.59,.41,.91],[23.25,4,4.35,.41,1.1]],scarf,9,0,0);
      band([[5.21,21.13,-1,1.24],[7.03,17.71,-1.17,1.09],[7.71,14.51,-2.48,.27]],scarf);
      band([[5.13,21.4,-1.04,1.26],[6.91,18.47,.27,1.02],[7.18,16.31,1.19,.47]],scarf);
    }
    if(light&&!officer){
      // Green shoulder cape, split at the front so both firing arms
      // remain free, with its edging tracing the curved lower hem.
      let last;
      for(const [y,r,w,tone,dye] of [[15.14,6.98,11.04,.67,green],[15.66,6.99,11.08,1.16,0xaaba66],
        [16.04,6.91,11,1.08,green],[20.85,4.39,8.43,1.18,green],[22.04,3.99,4.32,.93,hunter]]){
        const row=[];
        for(let i=0;i<=14;i++){
          const a=.63+i*(tau-1.26)/14,c=Math.cos(a),fold=1+.034*(i%2);
          row.push(vertex(r*c*fold,y+(c-.11)*(22-y)*.54,w*Math.sin(a)*fold,dye,tone*(.87+.17*(i%2))));
        }
        if(last)strip(last,row);
        last=row;
      }
    }
    const sash=command?gold:guard?(variant===1?gold:white):eastern?trim:belt||red;
    loft([[.27,4.78,6.26,0,.51],[.96,5.05,6.53,0,1.06],[3.41,4.99,6.33,.06,.98],[3.65,4.84,6.22,.09,.69]],sash,10,0,0);
    loft([[.85,.61,1.59,5.08,.68],[3.26,.58,1.59,5.08,1.14]],gold,6);
    buckle(5.71,2.08,0,1.63,1.25);
    for(const s of [-1,1])band([[4.7,1,s*2.75,.39],[4.71,3.53,s*2.68,.4]],sash===white?hide:brass);
    if(crew&&!officer){
      // A heavy leather apron and twin rigid cartridge carriers. Keep
      // the hem short of the thighs when the gunner sits at the handles.
      web([[3.53,0],[6.22,0],[11.93,0],[16.42,0],[19.27,0]],0x5c3929,3.91,1.52);
      for(const s of [-1,1]){
        loft([[.29,1.24,2.72,4.83,.6],[4.44,1.33,2.74,4.92,.94],
          [5.23,1.57,2.87,5.05,1.37],[5.52,1.31,2.61,4.91,.96]],black,6,s*3.02);
        buckle(6.31,3.91,3*s,.67,.72);
      }
    }
    if(belt&&!crew&&!militia){
      // Plate on the baldric. The marks differ by the arm of service.
      const x=7.64;
      stud(x-.27,11.86,0,1.43,1,0x704d29);
      stud(x,11.86,0,1.19,1,gold);
      if(gren||guard){
        stud(x+.34,11.67,0,.66,1,shadow);
        band([[x+.41,12,0,.28],[x+.25,12.56,.23,.39],[x+.1,13.15,-.19,.04]],red);
      }else if(light){
        band([[x+.41,12.43,-.54,.16],[x+.58,11.53,-.42,.17],
          [x+.61,11.44,.26,.2],[x+.37,12.41,.68,.45]],hunter);
      }else stud(x+.35,11.86,0,.56,1,brass);
    }
    if(officer||eastern){
      // Silk waist sash and a short knot on the left hip.
      loft([[3.51,5.11,6.52,.12,.68],[4.22,5.26,6.49,.13,1.26],
        [5.21,4.97,6.43,.08,.8]],silk,10,0,0);
      loft([[-4.26,.79,.82,1.16,1.21,gold],[-3.17,.91,.97,.73,1.2],
        [3.72,1.08,1.22,.09,.63],[4.56,1.26,1.23,.13,1.17],[5.09,.61,.84,.22,1,gold]],silk,6,-6.05);
    }
    if(command){
      // Silk grand cordon, laid over the breast and across the back in
      // place of marching equipment. Follow the curved coat at each edge.
      const ribbon=coat===red?0x3078ac:0xdb2631;
      for(const side of [1,-1]){
        let previous;
        for(const [y,z] of [[4.33,-4.04],[6.38,-3.13],[9.02,-1.69],[12.12,0],
          [15.41,1.73],[18.28,3.22],[19.8,4.15],[20.94,4.73]]){
          const row=[-2.31,-2.03,-1.72,-1.59,-.57,.13,.93,1.59,1.72,2.03,2.31].map((w,i)=>{
            const u=z+w*side,rim=Math.abs(w)>1.61;
            const lift=[.88,1.06,.99,.93,1.02,1.11,.98,.93,.99,1.06,.88][i];
            return vertex(side*(face(y,u)+lift),y,u,rim?gold:ribbon,(lift-.56)*2.31);
          });
          if(previous)strip(previous,row);
          previous=row;
        }
      }
      // Breast star above the sash and an enamel centre.
      for(let i=0;i<8;i++){
        const a=i*tau/8;
        band([[6.28,15.53,-3.19,.65],[6.06,15.53+1.84*Math.cos(a),-3.19+1.84*Math.sin(a),.06]],white);
      }
      stud(6.39,15.53,-3.19,.98);
      stud(6.76,15.53,-3.19,.58,1,red);
    }else{
      // Pagoda flap, brass clasp and a cartridge box at the hip.
      loft([[-1.86,1.08,2.54,-5.16,.77],[-.95,1.68,2.86,-5.6,1.02],
        [1.38,1.87,2.94,-5.6,.59],[3.6,1.65,2.77,-5.37,1.31]],black,7,-4.41);
      band([[-7.43,3.31,-4.41,2.4],[-7.63,1.31,-4.41,2.57],
        [-7.67,.43,-4.41,1.37]],0x463338,-1);
      buckle(-7.76,1.33,-4.41,.71,.84,-1);
      // Water bottle rides low behind the belt, clear of the musket arm.
      const flask=variant===0?0x57799a:light?0x868556:variant===5?0xa78356:0x86796b;
      band([[-5.31,5.32,3.78,.46],[-6.09,2.33,4.65,.56],[-6.41,-1.51,5.47,.59]],hide,-1);
      loft([[4.02,2.3,2.21,-5.12,.63],[4.62,3.14,3.02,-5.21,1.14],
        [6.45,3.16,3.07,-5.2,.81],[6.72,3.16,3.07,-5.2,1.07,brass],
        [7.04,2.57,2.43,-5.2,1.13,flask]],flask,8,1.45,3,true);
      loft([[1.22,.72,.71,-5.2,.83],[1.85,.69,.71,-5.2,1.1,brass],[2.42,.54,.55,-5.2,1.19]],hide,5,5.45,2);
      band([[-7.98,.13,5.53,.57],[-8.46,-1.46,5.53,.53],[-7.99,-3.18,5.53,.51]],hide,-1);
      // Recessed centre of the canteen and a leather band at its rim.
      loft([[7.04,1.96,1.89,-5.2,.69],[7.19,1.59,1.59,-5.2,1.14]],flask,8,1.45,2,true);
      loft([[7.19,.54,.54,-5.2,.59],[7.36,.36,.34,-5.2,1.31]],brass,6,1.45,2,true);
      loft([[5.21,3.19,3.09,-5.2,.78],[5.72,3.2,3.1,-5.2,1.18]],hide,8,1.45,0,true);
      // The militia carry a soft folded bag, skirmishers a lighter roll.
      // Other units have a rigid pack with straps running over the greatcoat.
      const bag=guard?0x2a2730:variant===0?black:0x523c31;
      const wool=light?0x65704f:guard?0xe3d3a7:gren?0x72645d:variant===0?0x8d877c:variant===6?0xa38664:0x7e817f;
      const x=light?-7.5:-8.57;
      if(militia){
        // A sagging linen haversack hangs off one shoulder. The lack of a
        // rigid pack leaves the entire collar visible from above.
        band([[-4.31,20.19,4.68,.88],[-5.34,15.24,1.98,.83],[-5.85,9.87,-2.54,.91]],hide,-1);
        loft([[3.9,1.79,3.79,-6.44,.56],[5.93,2.75,4.43,-7.16,1.02],
          [10.39,2.47,4.16,-7.25,.88],[11.26,2.78,4.26,-7.13,1.27],
          [13.52,1.85,3.42,-6.71,1.11]],0xb5976b,7,-1.9);
        band([[-8.52,13.19,-2.41,.54],[-10.07,11.06,-2.41,.61],[-10,7.76,-2.41,.62]],hide,-1);
        buckle(-10.21,9.47,-2.41,.72,.81,-1);
      }else if(crew){
        // Box ammunition reserve, no rolled blanket to foul the crank.
        loft([[4.52,2.18,6.13,-7.19,.69],[12.7,2.59,6.43,-7.2,.94],
          [13.06,2.8,6.54,-7.26,1.24,brass],[14.03,2.66,6.41,-7.21,.91]],0x514233,8);
        for(const s of [-1,1]){
          band([[-9.23,4.92,3.28*s,.67],[-9.99,13.5,3.28*s,.63]],black,-1);
          buckle(-10.11,11.12,3.28*s,.79,.75,-1);
        }
      }else if(!light){
        const h=17.42;
        loft([[4.03,2.35,5.82,x,.69],[5.29,3.55,6.16,x,1.05],[h-4.27,3.58,6.25,x,.7],
          [h-3.69,3.94,6.45,x,1.23],[h,3.31,6.12,x,1.05]],bag,8);
        for(const s of [-1,1]){
          band([[-11.32,4.6,s*3.8,.68],[-11.78,h-4.4,s*3.8,.68],[-11.86,h-3.3,s*3.8,.68],
            [-11.46,h,s*3.8,.66]],white,-1);
          buckle(-12.1,h-3.84,s*3.77,.88,.85,-1);
          band([[-11.47,4.74,s*3.8,.62],[-11.94,8.05,s*3.8,.71]],white,-1);
          band([[-12.33,h-3.62,s*4.22,.24],[-12.61,h-3.99,s*2.34,.24],[-12.65,h-4.24,0,.18]],brass,-1);
        }
        // Braid marks on the pack lid. Two raised seam lines frame a
        // separate contrasting bottom reinforcement panel.
        for(const f of [5.31,6.11]){
          band([[-11.19,f,4.82,.2],[-12.2,f,2.13,.19],[-12.36,f,0,.19],
            [-12.2,f,-2.13,.19],[-11.19,f,-4.82,.2]],bag===black?hide:black,-1);
        }
        if(gren){
          // A broad black grenade wallet hangs below the pack lid.
          loft([[5.82,1.36,3.02,-12.49,.71],[9.18,1.62,3.34,-12.57,.96],
            [10.26,1.89,3.56,-12.57,1.31],[11.4,1.44,3.17,-12.43,.83]],black,6);
          stud(-14.47,9.08,0,1.2,-1,gold);
        }
        const t=gren||guard?gold:trimMetal;
        stud(-12.57,14.17,0,1.55,-1,t);
        if(gren)band([[-12.33,14.93,0,1],[-12.26,16.2,.32,.95],[-12.01,17.33,-.07,.02]],gold,-1);
        if(guard)for(const s of [-1,1])band([[-12.62,13.86,0,.72],[-12.39,14.77,1.32*s,.57],[-12,15.53,2.77*s,.09]],gold,-1);
      }else{
        for(const s of [-1,1])band([[-4.76,3.17,-s*2.99,.7],[-5.51,12,.28*s,.76],[-4.58,18.37,4*s,.76]],belt||hide,-1);
      }
      if(!militia&&!crew){
        const z=light?-13.83:-19.78;
        loft([[-8.8,2,2,x,.72],[-8.12,2.6,2.71,x,1.06],[-6.59,2.49,2.62,x,1.1],
          [0,2.64,2.94,x,.93],[6.59,2.49,2.62,x,1.14],[8.12,2.6,2.71,x,1.03],[8.8,2,2,x,.71]],wool,6,z,3,true);
        for(const s of [-1,1]){
          loft([[s*4.3-.65,2.82,2.96,x,.62],[s*4.3+.65,2.82,2.96,x,1.2]],hide,6,z,0,true);
          buckle(x-2.81,-z,s*4.29,.78,.89,-1);
          // Spiral folds at the ends of the greatcoat roll.
          let last;
          for(let j=0;j<=12;j++){
            const t=j*.74,r=.29+.116*j;
            const row=[-.18,.18].map(k=>vertex(x+(r+k)*Math.cos(t),-z+(r+k)*Math.sin(t),s*8.87,wool,k<0 ? .39:1.29));
            if(last)strip(last,row);
            last=row;
          }
        }
      }
    }
    save('coat');

    if(command){
      // The palm is the origin, +Y runs along the grip. The knuckle bow
      // clears the curled fingers and the blade bends away from the face.
      loft([[-3.91,.69,.65,0,.83,brass],[-3.41,1.16,1.13,0,1.29,gold],
        [-2.41,.83,.83],[2.43,.87,.81],[2.9,1.17,1.16,0,1.2,gold]],hide,7);
      loft([[-3.67,.52,.5,.43,.67],[-2.82,1.31,.52,1.79,1.26],
        [-2.12,.59,.48,3.04,.91],[1.78,.51,.47,3.29,1.19],[2.99,.68,.58,3.03,.86]],gold,6);
      loft([[2.22,2.39,1.49,.31,.7,brass],[2.72,3.49,1.67,.48,1.21],
        [3.29,3.14,.99,.43,1.03],[3.84,1.19,.67,0,.67,brass]],gold,8);
      const steel=0xb0c0c8;
      loft([[3.49,1.11,.47,0,.58],[6.07,1.04,.37,0,1.38],[19.91,.97,.32,.32,.83],
        [28.14,.97,.27,1.33,1.41],[31.48,.78,.23,2.11,.89],[35.47,.03,.04,3.86,1.51]],steel,4);
      save('sabre');
    }

    if(highland){
      // The warp runs from the waist to the hem. Cache the tartan and
      // pleat profile once so each check follows the cloth during a stride.
      const columns=32,levels=[0,.145,.255,.28,.435,.56,.7,.73,.86,.964,1],cuts=[];
      const warp=[0x185640,0x1b433d,0x113038,0x192f49,0x103147,0x0f273a,0x155543,0x135037];
      const fill=[0x14283e,0x143837,0x627256,0x194644,0x082738,0x1a3654,0x65704d,0x104b3b,0x173446,0x081d2c];
      for(let i=0;i<columns;i++){
        const a=i*tau/columns,c=Math.cos(a),s=Math.sin(a);
        const u=Math.min(i,columns-i)*4/columns,sign=i<columns/2?1:-1;
        const edge=Math.PI*Math.max(0,Math.min(1,u-.5));
        const w=.5+Math.min(u,2-u,.5)*sign;
        const fold=(i&1?-.35:.42)*(c>.73 ? .18:1);
        const fullness=levels.map(t=>Math.sin(t*Math.PI)*.88+t*fold);
        cuts.push({c,s,w,x:4.6*Math.cos(edge),z:sign*4.85*Math.sin(edge),fullness});
        const thread=new T.Color(warp[(i+1)%warp.length]);
        for(let j=0;j<levels.length-1;j++){
          const color=new T.Color(fill[j]).lerp(thread,j===2||j===6 ? .64:.52);
          const h=j*columns+i,k=j*columns+(i+1)%columns;
          for(const point of [h,k,h+columns,h+columns,k,k+columns]){
            const shade=(point&1 ? .77:1.23)*(j===levels.length-2 ? .67:1);
            idx.push(point);col.push(shade*color.r,shade*color.g,shade*color.b);
          }
        }
      }
      kit.kilt={color:new Float32Array(col),index:new Uint16Array(idx),cuts,levels};
      col.length=idx.length=0;
      // A pale leather sporran hangs in front of the kilt.
      loft([[-8.53,.49,1.53,6.33,.7],[-7.42,.95,2.92,6.18,.97],
        [-4.24,1.16,3.16,5.95,1.2],[-3.85,1.21,3.2,5.88,.7,black],
        [-2.33,.97,2.77,5.67,1,hide]],0xdfcfaa,7);
      for(const k of [-1,0,1]){
        band([[7.25,-4.16,1.51*k,.2],[7.33,-7.65,1.72*k,.38]],black);
        stud(7.25,-4.12,1.51*k,.38);
      }
      for(const s of [-1,1])band([[5.91,1.11,2.83*s,.23],[5.97,-2.73,1.7*s,.31]],black);
      save('sporran');
    }

    const sleeve=eastern&&light?white:coat;
    loft([[-1.27,1.73,1.87,0,.68],[.12,2.63,2.62,-.16,1.12],[2.7,2.56,2.45,0,.65],
      [3.6,3.02,2.85,.06,1.12],[8.9,3.38,3.22,.24,.96],[11.74,3.58,3.32,.04,1.13],
      [14.42,1.48,1.58,0,.8]],sleeve,6);
    // Sleeve lace follows the upper arm, cuff tabs follow the wrist.
    if(!militia){
      loft([[9.53,3.54,3.41,.21,.65],[10.37,3.64,3.47,.16,1.15]],
        guard||gren?braid:trim,7,0,0);
      for(const s of [-1,1]){
        // Wrap the sleeve seam around the six-sided cut. Leave the
        // elbow fold and front of the musket arm free.
        let last;
        for(const [y,x,r] of [[4.27,.1,2.56],[7.22,.2,2.73],[9.65,.2,2.93]]){
          const row=[-.24,.24].map(k=>vertex(x+s*k,y,r*s,guard?gold:trim,k<0 ? .61:1.28));
          if(last)strip(last,row);
          last=row;
        }
        if(officer||guard||gren){
          // Double lace on the outside of the sleeve.
          for(const y of [5.84,7.13]){
            let prev;
            for(const [x,dy,z] of [[-1.38,.79,2.77],[.13,0,2.94],[1.78,.79,2.79]]){
              const row=[-.19,.19].map(k=>vertex(x,y+s*k+dy,z*s,piping,k<0 ? .77:1.23));
              if(prev)strip(prev,row);
              prev=row;
            }
          }
        }
      }
    }
    if(officer)for(const y of [5.43,6.6])band([[2.11,y+.84,-2.28,.28],[3.57,y,0,.32],[2.11,y+.84,2.28,.28]],gold);
    save('sleeve');
    loft([[.68,1.73,1.78,0,.67],[1.26,2.21,2.17],[3.57,2.39,2.41,0,1.08],
      [4.14,2.45,2.51,0,1.31,trimMetal],[4.46,2.06,2.1,0,.68,sleeve],
      [8.36,2.67,2.63,.09,1.09,sleeve],[11.08,2.6,2.55,0,.83,sleeve],
      [13.15,1.71,1.75,0,.85,sleeve]],trim,6);
    loft([[1.17,2.32,2.31,0,.71],[1.75,2.37,2.39,0,1.35]],thread,7,0,0);
    if(!militia){
      const tab=guard?trim:coat;
      band([[2.53,1.64,0,.89],[2.65,4.28,0,1.02],[2.83,6.41,0,.95],[2.86,7.58,0,.06]],tab);
      for(const s of [-1,1])band([[2.38,1.57,s*.92,.16],[2.55,4.29,s*1.06,.2],
        [2.68,6.39,s*.95,.21],[2.87,7.55,0,.18]],piping);
    }
    for(const y of [2.23,3.87,5.67])stud(y<3?2.59:y<5?2.77:2.92,y,0,.44);
    if(guard||officer)loft([[4.92,2.38,2.32,0,.85],[5.41,2.52,2.44,0,1.41]],gold,7,0,0);
    save('cuff');
    const full=eastern?1.25:militia?1.11:1;
    if(highland){
      // Only the knee and the short return inside the hem are visible.
      loft([[-1.45,2.21,2.06,.14,.64],[.21,2.91,2.74,.2,1.07],
        [1.65,2.68,2.59,.11,.88],[2.67,2.22,2.09,0,.58],[4.64,1.52,1.53,0,.55,navy]],0xcb885e,7);
    }else{
      loft([[-1.45,2.21,2.06,.14,.64],[.21,2.91,2.74,.2,1.07],[2.67,2.8,2.77,.11,.71],
      [4.22,3.25*full,3.08*full,.09,1.11],[12.53,3.91*full,3.42*full,.14,1.05],
      [16.51,3.94,3.49,-.33,.76],[19.2,3.18,2.88,-.45,.62]],pants,7);
      // Breeches: a welt beside the outside seam and a knee closure.
      const welt=eastern||officer?trim:pants===white?0xc1bcc1:pants;
      for(const s of [-1,1])band([[.54,3.71,s*3.01*full,.19],[.68,11.52,s*3.48*full,.23],
        [.58,15.17,s*3.62,.17]],welt);
      if(!eastern){
        loft([[1.45,2.87,2.8,0,.68],[2.17,2.96,2.86,0,1.21]],pants,7,0,0);
        stud(2.97,1.82,0,.37,1,brass);
      }
    }
    save('thigh');
    const leg=highland?red:boot;
    loft([[-.72,1.81,1.87,-.12,.64],[1.67,2.32,2.1,.07,1.13],[2.52,2.01,1.9,.06,.73],
      [4.56,2.35,2.16,0,1.07],[10.1,3.01,2.69,-.46,1.19],[12.93,2.86,2.71,-.2,.85],
      [14.68,3.15,3.08,-.1,1.17,leg,.72],[15.38,3.07,2.94,-.02,.84,highland?navy:boot,.72],
      [16.06,2.72,2.63,.02,.74,highland?0xcb885e:pants],[17.72,2.91,2.68,.18,1.03,highland?0xcb885e:pants],
      [19.47,2.06,2.02,.27,.68,highland?0xcb885e:pants]],leg,6);
    if(highland)for(let i=0;i<3;i++){
      const y=2.34+i*3.87;
      loft([[y,2.77,2.89,-.31,.91,white,1.4],[y+1.66,3.04,2.92,-.23,1.16,white,1.4]],white,7,0,0);
    }else{
      const strap=leg===black?0x49322a:0x393033;
      // Calf strap, buckle and closely spaced gaiter studs.
      loft([[12.36,2.99,2.8,-.25,.64],[13.56,3.05,2.95,-.2,1.19]],strap,7,0,0);
      buckle(2.91,12.97,0,.83,.64);
      band([[2.41,3.21,0,.36],[2.71,10.16,0,.34],[2.86,12.46,0,.32]],leg===black?hide:leg);
      for(const y of [4.52,6.77,8.93,11.21])stud(y<6?2.44:y<8?2.59:2.74,y,0,.46,1,leg===black?gold:shadow);
    }
    save('boot');
    loft([[0,1.77,1.75,-.77,.65],[1.19,2.11,2.12,-.67,1.06]],black,6,0,1);
    loft([[.07,2.49,2.18,4.14,.7],[1.12,3.22,2.38,3.92,1.09]],black,6,0,1);
    loft([[.92,4.79,2.19,2.07,.84],[1.45,5.1,2.36,2.13,1.27,hide],[2.65,4.56,2.18,2.02,1.13],
      [3.29,3.39,2.04,1.1,.93],[4.64,2.28,2.02,0,.85]],black,7,0,2);
    // Instep strap.
    let arch;
    for(const [y,z] of [[1.51,-2.24],[3.02,-1.94],[3.96,0],[3.02,1.94],[1.51,2.24]]){
      const edge=[-.48,.48].map(k=>vertex(3.11+k,y-.35*k,z,hide,k>0?1.25:.83));
      if(arch)strip(arch,edge);
      arch=edge;
    }
    save('foot');
    cache.set(key,kit);
    return kit;
  }
  return {get};
})();
