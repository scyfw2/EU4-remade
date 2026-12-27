// Miniature fieldworks and artillery. Y is altitude, the coast gun fires towards +Z.
// Static structures share the terrain batch. Fieldworks also retain the
// construction order of their sections for a temporary, articulated mesh.
window.GloryDefenses=(()=>{
  'use strict';
  const pi=Math.PI, tau=pi*2;
  const chalk=0xddd0b5, sandstone=0xb9ad96, brick=0x998f7c, stone=0x80786b, slate=0x575956;
  const iron=0x35373a, steel=0x53575b, dark=0x242325, brass=0xb78d50;
  const wood=0x805638, oak=0x603f2d, timber=0x9f7751, cut=0xd7b17e, clay=0x916b46;
  // Carry the facing colour onto copings and tower surrounds: the top of
  // the parapet is the most visible part of the fort at campaign zoom.
  const masonry={
    small_fortress:{
      wall:0xb75a3d, tower:0xc16a4b, joint:0x6f392f, plinth:0x794536,
      trim:0xf2be92, band:0xd69368, coping:0xe39367, cap:0xffc796,
      pier:0xaa513c, sill:0xe6a778, lowerPort:0x492f2c, roof:0x503e3a
    },
    fortress:{
      wall:0x7799b4, tower:0x86a7bf, joint:0x40596d, plinth:0x516b83,
      trim:0xcde2ec, band:0x89a9be, coping:0xa4c7dc, cap:0xd3e6ed,
      pier:0x627f99, sill:0xacc8dc, lowerPort:0x2b4151, roof:0x354b61
    },
    large_fortress:{
      wall:0xe2caa6, tower:0xdac8a5, joint:0x6e675d, plinth:stone,
      trim:0xffefce, band:sandstone, coping:0xffedce, cap:chalk,
      pier:0xa49b87, sill:0xffebbd, lowerPort:slate, roof:0x47525c,
      gateBand:0xead5af, archStone:0xffedc5, pilaster:0xffedca
    }
  };
  const ring=(n,r,a=0)=>Array.from({length:n},(_,i)=>[r*Math.cos(a+i*tau/n),r*Math.sin(a+i*tau/n)]);
  const rect=(w,d)=>[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]];
  // Four detached breastworks. Leave the diagonals open for reliefs,
  // attacking parties and guns. Construction and demolition target the
  // very same lip as the trays of sandbags, stakes and trench cut.
  const normals=[[0,1],[1,0],[0,-1],[-1,0]];
  const fronts={trench:14.55,fence:16.45,bunker:17};
  function faces(kind){
    const radius=kind==='trench'?24.8:25.1;
    return normals.map(([nx,nz],index)=>{
      const depth=radius+[0,.65,-.3,.14][index];
      const offset=[-1.05,.65,1.25,-.72][index];
      return {index,nx,nz,yaw:Math.atan2(nx,nz),depth,offset,
        x:nx*depth+nz*offset,z:nz*depth-nx*offset};
    });
  }
  // Lower bound on dry radius in world units. The chamfer metric can
  // overestimate diagonals by 8.3%. Allow for pixel rounding and the
  // interpolated beach, including on downsampled continental maps.
  function dryRadius(water,coast,index,left,top,w,h,sample){
    return (x,z)=>{
      const k=index(x-left,z-top);
      return water[k]?0:Math.max(0,Math.min(x-left,z-top,left+w-x,top+h-z,
        ((coast[k]-.5)/1.084-1.75)*sample));
    };
  }
  // The whole swept footprint must fit, including the foot of retaining
  // walls, scaffolding and stakes tipping outwards during demolition.
  const reach={trench:34,fence:35,bunker:32,small_fortress:31,fortress:32,large_fortress:34,coastal_fort:38};
  // Pointy hex with corners (0,36) and (32,18). Each shift consumes
  // space at the nearest edge, even if the adjoining cell is dry.
  const diagonal=Math.hypot(18,32);
  function fieldRadius(x,z){
    return Math.min(32-Math.abs(x),(1152-18*Math.abs(x)-32*Math.abs(z))/diagonal)-.35;
  }
  function fitBank(r,p,anchor,kind,feature){
    // A coastal gun sits on the original land pivot. Its forward masonry
    // can project over the sea. Inland guns still need a dry footprint.
    if(kind==='coastal_fort'&&GlorySeawall.facesSea(r,anchor.x,anchor.y))return anchor;
    const radius=reach[kind]||34,field=!!fronts[kind];
    const outer=h=>!field&&kind!=='coastal_fort'&&
      (feature==='mountain'||feature==='hill'||h+.18>9)?37:radius;
    if(field){
      const room=fieldRadius(0,0);
      if(r.clearance(p.x,p.y)>=room)return {x:p.x,y:p.y,fit:Math.min(1,room/radius)};
    }else if(r.clearance(anchor.x,anchor.y)>=outer(r.altitude(anchor.x,anchor.y)))return anchor;
    let best,score=-Infinity;
    for(let z=-28;z<=28;z++)for(let x=-28;x<=28;x++){
      const drift=Math.hypot(x,z);
      if(drift>28)continue;
      const X=p.x+x,Z=p.y+z,clear=r.clearance(X,Z);
      if(clear<=0)continue;
      const h=r.altitude(X,Z);
      if(!(h>.5))continue;
      const size=outer(h);
      const room=field?fieldRadius(x,z):47-drift;
      const fit=Math.min(1,clear/size,room/size);
      const value=fit*size-.31*drift+Math.min(h,4)*.55;
      if(value>score){score=value;best={x:X,y:Z,fit};}
    }
    // A cropped or fully flooded cell has no physical site. Do not put
    // a minimum-size model back into the water.
    return best||{...anchor,fit:0};
  }
  const bearing={small_fortress:.54,fortress:.22,large_fortress:.15},gunScale=1.21;
  const coping=.65;
  // Both surveys use the model's own orientation and scale. The uncut
  // survey includes the old retaining wall, even on an off-centre peak.
  function foundation(kind,site){
    const {x,z,altitude,feature}=site,a=site.angle+(bearing[kind]||0),c=Math.cos(a),s=Math.sin(a);
    const base=altitude(x,z)+.18;
    const k=(site.fit||1)*(kind==='coastal_fort'?gunScale:1);
    const height=(u,v)=>(altitude(x+k*(u*c+v*s),z+k*(v*c-u*s))-base)/k;
    let peak=0,drop=0;
    for(let i=0;i<16;i++){
      const u=Math.sin(i*pi/8),v=Math.cos(i*pi/8);
      drop=Math.max(drop,-height(24*u,24*v));
      for(const r of [6,12,17])peak=Math.max(peak,height(u*r,v*r)-(r>13?1:0));
    }
    // Ordinary coastal bluffs keep their seawall and existing access road.
    if(!(feature==='mountain'||feature==='hill'||base>9&&drop>3.5))return;
    if(drop<1.6&&peak<1.1&&feature!=='mountain')return;
    const rise=Math.max(feature==='mountain'&&!site.terraced?2.1:coping,peak-.45);
    return {deck:base+rise*k,rise:rise*k,trim:coping*k,floor:(u,v)=>height(u,v)-rise};
  }
  function mountainLevel(kind,site){
    const pad=foundation(kind,site);
    // Keep 60% of the uncut deck height, including the coping.
    return Math.max(5,pad.deck*.6-.18-pad.trim);
  }
  function build(THREE,kind,seed=0,level=1,owner='',site){
    const group=new THREE.Group(),coords=[],tints=[],palette=new Map();
    if(kind==='fort')kind=level<=1?'small_fortress':level>=3?'large_fortress':'fortress';
    const finish=masonry[kind];
    let key=2166136261;
    for(const c of kind+':'+seed)key=Math.imul(key^c.charCodeAt(0),16777619);
    const rand=()=>((key=Math.imul(key,1664525)+1013904223)>>>0)/4294967296;
    let ox=0,oy=0,oz=0,angle=0,scale=1,cos=1,sin=0;
    function point(x,y,z){return [ox+x*cos+z*sin,oy+scale*y,oz+z*cos-x*sin];}
    function at(x,y,z,a,k,fn){
      const old=[ox,oy,oz,angle,scale,cos,sin];
      [ox,oy,oz]=point(x,y,z);angle+=a;scale*=k;
      cos=Math.cos(angle)*scale;sin=Math.sin(angle)*scale;
      fn();
      [ox,oy,oz,angle,scale,cos,sin]=old;
    }
    function tri(tone,a,b,c,shade=1){
      if(!palette.has(tone))palette.set(tone,new THREE.Color(tone));
      const color=palette.get(tone);
      coords.push(...a,...b,...c);
      for(let i=0;i<3;i++)tints.push(color.r*shade,color.g*shade,color.b*shade);
    }
    function quad(tone,a,b,c,d,shade){
      tri(tone,a,b,c,shade);tri(tone,a,c,d,shade);
    }
    function strip(tone,lower,upper,variation=0){
      for(let i=0;i<lower.length;i++){
        const j=(i+1)%lower.length;
        quad(tone,lower[i],upper[i],upper[j],lower[j],1+(rand()-.5)*variation);
      }
    }
    const row=(poly,y,k=1,x=0,z=0)=>poly.map(([u,v])=>point(x+u*k,y,z+v*k));
    function block(poly,x,y,z,h,tone,lid=tone,ratio=1){
      const top=row(poly,y+h,ratio,x,z);
      strip(tone,row(poly,y,1,x,z),top,.1);
      if(lid==null)return;
      if(top.length===3)tri(lid,top[2],top[1],top[0]);
      else if(top.length===4)quad(lid,top[3],top[2],top[1],top[0]);
      else for(let i=0;i<top.length;i++)tri(lid,top[i],point(x,y+h,z),top[(i+1)%top.length]);
    }
    function box(tone,x,y,z,w,h,d,lid=tone,ratio=1){
      block(rect(w,d),x,y,z,h,tone,lid,ratio);
    }
    // A turned profile in the local YZ plane. The last section can turn
    // back into the muzzle to give the barrel a real recessed bore.
    function turned(x,y,z,pitch,profile,sides){
      const c=Math.cos(pitch),s=Math.sin(pitch);
      let previous;
      for(const [length,radius,color] of profile){
        const edge=ring(sides,radius).map(([u,v])=>point(x+u,y+length*s+v*c,z+length*c-v*s));
        if(previous)strip(color,edge,previous);
        else for(let i=2;i<sides;i++)tri(iron,edge[0],edge[i],edge[i-1]);
        previous=edge;
      }
      for(let i=2;i<sides;i++)tri(dark,previous[0],previous[i-1],previous[i]);
    }
    // Earth, timber and stone read differently in grazing light. The darker
    // surfaces lie at the toe of a wall or inside the excavation.
    const turf=0x737649,meadow=0x898a55,loam=0x63543e,
      dust=0xb5a081,mud=0x463f30,ashlar=0xa49b87,mortar=0x6e675d,roof=0x545859;
    // Cross-section along an open line. Use a shared mitre at each bend so
    // the revetment, firing step and ditch remain continuous on the hillside.
    function earthwork(path,profile,returnDepth=1.25){
      let last;
      for(let i=0;i<path.length;i++){
        const [x,z]=path[i],a=path[Math.max(0,i-1)],b=path[Math.min(i+1,path.length-1)];
        const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
        const points=profile.map(([d,h,,rough=0])=>point(x-d*dz/len,h+(rand()-.5)*rough,z+d*dx/len));
        if(last)for(let j=1;j<points.length;j++){
          const tone=profile[j][2];
          quad(tone,last[j-1],last[j],points[j],points[j-1],.85+rand()*.27);
        }
        // Fold the ends into the ground. A detached earthwork must also be
        // closed when viewed from its rear or on a sloping coastal site.
        if(i===0||i===path.length-1){
          const d=(i===0?-1:1)*returnDepth/len;
          const toe=profile.map(([u])=>point(x+dx*d-u*dz/len,-3,z+dz*d+u*dx/len));
          for(let j=1;j<points.length;j++){
            if(i===0)quad(loam,toe[j-1],toe[j],points[j],points[j-1]);
            else quad(loam,points[j-1],points[j],toe[j],toe[j-1]);
          }
        }
        last=points;
      }
    }
    function section(x,z,x2,z2,fn){
      at((x+x2)/2,0,(z+z2)/2,-Math.atan2(z2-z,x2-x),1,()=>fn(Math.hypot(x2-x,z2-z)));
    }
    function gabion(x,y,z,k=1){
      at(x,y,z,0,k,()=>{
        const side=ring(7,1.12);
        block(side,0,-.48,0,3.2,0x9b8058,loam,.94);
        for(const h of [.6,1.16,1.73,2.28])strip(h<2?wood:cut,row(side,h,1.02),row(side,h+.14,1.02),.21);
        for(let j=0;j<7;j+=2){
          const [u,v]=side[j];box(oak,u*.93,0,v*.93,.17,2.94,.17,cut);
        }
      });
    }
    function chest(x,y,z){
      box(oak,x,y,z,3.75,1.83,2.03,timber);
      box(wood,x,y+1.82,z,3.92,.31,2.17,timber);
      for(const a of [-1.26,1.26])box(steel,x+a,y,z,.22,2.19,2.21);
    }
    // Long narrow cast gun with reinforce rings, cascabel, recessed bore,
    // trunnions and a timber slide. The battery also has a traversing platform.
    // Keep ranges instead of splitting every intact stronghold into
    // dozens of draw calls. The collapse can hinge an intact tower or
    // carriage independently of the masonry supporting it.
    const sections=[];
    function rigid(role,pivot,draw){
      const start=coords.length;
      draw();
      sections.push({role,pivot,start,end:coords.length});
    }
    function gun(heavy){
      let barrel;
      rigid('gun',point(0,0,0),()=>{barrel=cannon(heavy);});
      // Keep each trunnion in the fort's local frame. Only the barrel
      // elevates; the carriage and its iron runners swivel on the deck.
      Object.assign(sections.at(-1),{barrel,angle,scale,heavy,
        trunnion:point(0,bore.height,0),reach:bore.length*scale,pitch:bore.pitch});
    }
    const bore=kind==='coastal_fort'?{height:2.73,length:7.48,pitch:.085}:{height:2.31,length:7.05,pitch:.066};
    function cannon(heavy){
      const n=heavy?24:7;
      for(const side of [-1,1]){
        box(oak,side*1.23,0,-1.48,.77,.62,heavy?10.8:6.4,wood);
        box(wood,side*1.29,.52,-.94,.73,1.15,5.58,timber,.94);
        box(wood,side*1.29,1.57,.24,.72,heavy?1.25:.83,2.78,timber,.91);
        box(iron,side*1.29,bore.height,.12,.79,.25,.91,steel);
        at(side*1.23,heavy?bore.height-.12:2.13,.12,side*pi/2,1,()=>turned(0,0,0,0,
          [[-.58,.35],[.55,.35,steel],[.6,.26,iron]],n));
        if(heavy){
          for(const z of [-2.94,1.23])box(iron,side*1.67,.41,z,.09,1.34,.24);
          for(const z of [-5.9,2.97])box(steel,side*1.24,.04,z,1.05,.64,.3);
          box(iron,side*1.21,.6,-5.02,.18,.09,3.37);
          // Strapped oak cheeks and bronze bushings on the traversing bed.
          box(iron,side*1.29,1.66,-.16,.77,.17,3.54,steel);
          box(wood,side*1.29,1.69,-1.67,.7,.44,1.21,timber,.95);
          for(const z of [-2.87,-.98,1.22]){
            const top=z<-2?1.67:2.72;
            box(iron,side*1.675,.53,z,.084,top-.52,.19,steel);
            for(const y of [.82,top-.19])at(side*1.7,y,z,side*pi/2,1,()=>
              turned(0,0,0,0,[[0,.098],[.062,.098,brass],[.089,.065,timber]],8));
          }
          at(side*1.79,bore.height-.12,.12,side*pi/2,1,()=>
            turned(0,0,0,0,[[0,.33],[.098,.31,brass],[.14,.235,steel],[.2,.12,iron]],12));
          for(const z of [-5.7,2.87])at(side*1.24,.37,z,side*pi/2,1,()=>
            turned(0,0,0,0,[[.41,.33],[.63,.33,iron],[.65,.23,steel],[.73,.12,brass]],10));
        }
      }
      box(wood,0,.58,-2.73,2.2,.5,1.17);
      box(timber,0,1.02,-2.78,1.46,.52,.83);
      const barrel=coords.length;
      if(heavy){
        // Raised reinforce bands, muzzle swell, a vent patch and a sight.
        // All of these features share the barrel's elevation and recoil.
        turned(0,bore.height,0,bore.pitch,[
          [-4.99,.22],[-4.84,.43,steel],[-4.58,.47,iron],[-4.43,.29,steel],
          [-4.18,.33,iron],[-4.06,.81,steel],[-3.87,1.19,iron],[-3.8,1.34,steel],
          [-3.6,1.34,iron],[-3.56,1.22,steel],[-3.38,1.2,iron],[-3.32,1.26,brass],
          [-3.24,1.26,brass],[-3.16,1.2,steel],[-.99,1.09,iron],[-.91,1.18,steel],
          [-.7,1.18,iron],[-.62,1.075,steel],[1.84,.978,iron],[1.91,1.074,steel],
          [2.09,1.074,iron],[2.17,.956,steel],[2.33,.94,iron],[6.21,.825,iron],
          [6.62,.897,steel],[6.92,1.04,iron],[7.16,1.05,steel],[7.23,.998,iron],
          [7.33,1.076,steel],[bore.length,1.076,iron],[bore.length,.835,steel],
          [bore.length,.52,0x2c3034],[6.15,.52,0x141b20]
        ],n);
        box(steel,0,3.54,-2.97,.76,.22,.76);
        block(ring(9,.151),0,3.75,-2.96,.08,brass,dark);
        box(brass,0,4.32,6.87,.105,.18,.19);
        return barrel;
      }
      turned(0,bore.height,0,bore.pitch,[
        [-4.92,.21],[-4.62,.44,steel],[-4.22,.29,iron],[-3.88,1.08,iron],
        [-3.73,1.23,steel],[-3.46,1.21,iron],[-3.39,1.11,steel],[-.86,1.012,iron],
        [-.8,1.09,steel],[-.61,1.09,iron],[-.57,.996,steel],[1.76,.89,iron],
        [1.88,.968,steel],[2.04,.89,steel],[6.22,.722,iron],[6.66,.862,steel],
        [bore.length,.846,iron],[bore.length,.398,steel],[5.83,.398,0x181d21]
      ],n);
      return barrel;
    }
    function shelter(w,d,h,color){
      // Long masonry barrack with hipped slate roof, ridge and chimneys.
      box(mortar,0,-.18,0,w+.4,.65,d+.32,ashlar);
      box(ashlar,0,.41,0,w,h-.41,d,sandstone);
      const x=w*.5+.28,z=d*.5+.27;
      const a=point(-x,h,-z),b=point(x,h,-z),c=point(x,h,z),e=point(-x,h,z);
      const l=point(-x+z*.63,h+z*.76,0),r=point(x-z*.63,h+z*.76,0);
      quad(color,e,c,r,l);quad(color,a,l,r,b,.83);
      tri(color,a,e,l,.9);tri(color,b,r,c,.93);
      box(slate,0,h+z*.76-.04,0,w-1.17*z,.15,.23);
      for(const sign of [-1,1]){
        const facade=sign*(d/2+.028);
        for(let i=-2;i<=2;i++){
          const dw=i===0?.53:.33,dy=i===0?.42:h*.47;
          const x=sign*i*w*.175;
          quad(0x302d2a,point(x-sign*dw,dy,facade),point(x+sign*dw,dy,facade),
            point(x+sign*dw,h-.58,facade),point(x-sign*dw,h-.58,facade));
          box(sandstone,x,h-.57,facade,2*dw+.21,.18,.19,chalk);
        }
        box(0x805e4d,sign*w*.3,h,-.38,.61,z*.95,.74,stone);
      }
    }
    function coast(){
      // Open rear, a recessed timber platform, an apron and a narrow throat
      // widening towards the water. The sole traversing gun is kept level.
      const floor=hillside();
      const plan=[[-20,-10],[-13,-17],[13,-17],[20,-10],[20,9],[10,17],[-10,17],[-20,9]];
      block(plan,0,-4,0,6.4,mortar,dust,.925);
      strip(stone,row(plan,-.7,1.02),row(plan,1.43,.964),.32);
      strip(ashlar,row(plan,1.43,.964),row(plan,2.15,.953),.18);
      strip(sandstone,row(plan,2.15,.953),row(plan,2.42,.93));
      for(const s of [-1,1]){
        // Mirrored flank parapets, tied into the lower revetment.
        const line=[[16,-12],[16,-5],[16,2],[16,7],[12.5,10],[8.65,13],[6,13],[3.5,13]];
        earthwork(s===1?line:line.reverse().map(([x,z])=>[-x,z]),
          [[-4,1],[-2.4,2.6,brick],[-1.2,6.41,turf,.18],[.9,6.72,meadow,.24],
          [2.7,6.3,turf,.26],[3,5.99,sandstone],[3.12,2.36,stone],[3.16,0,loam]]);
        for(const x of [4.7,7.4,10])gabion(x*s,2.35,9.16,1.19);
        for(let i=0;i<5;i++)box(i%2?timber:wood,s*11.5,2.39,1+i*1.26,3.87,.21,1.21);
        box(oak,s*11.5,2.56,2.83,2.37,.38,4.28,wood);
        for(const x of [-.5,.5])for(let j=0;j<4;j++)
          block(ring(7,.483),s*11.5+x,2.9,1.3+1.01*j,.81,iron,steel,.49);
      }
      // Two concentric iron racers; the pivot is at the front of the slide.
      for(let j=0;j<18;j++)box(j%2?0x86694e:0x937761,0,2.38,j*1.31-13,17,.38,1.27);
      for(const r of [11,14.5])for(let i=-8;i<8;i++){
        const rad=(i+.5)*.076;
        at(r*Math.sin(rad),2.77,6.31-r*Math.cos(rad),-rad,1,
          ()=>box(steel,0,0,0,r*.078,.19,.32));
      }
      box(wood,0,2.76,6.24,9.1,.34,1.25);
      at(0,2.97,2.33,.056,2.56,()=>gun(true));
      at(-11.24,2.4,-9.7,pi/2,.94,()=>shelter(8.4,4.55,2.91,roof));
      for(let j=0;j<3;j++)chest(11.11,2.4,-10.5+j*2.62);
      if(!floor)for(let j=0;j<6;j++)box(brick,0,-3,-20.14+j*.89,7.4,3.44+.41*j,1.03,sandstone);
      for(const side of [-1,1])for(let j=0;j<4;j++)
        box(mortar,side*18.89,.26+1.04*j,-3,.56,.18,14.5,ashlar);
      // A battery's entrance faces uphill, opposite the muzzle. Rotate
      // the stair and the ground query together, keeping the same deck.
      if(floor)at(0,0,0,pi,1,()=>retaining(plan.map(([x,z])=>[-x,-z]),
        -.7,1.02,16.54,(x,z)=>floor(-x,-z),2.38));
    }
    // Small fork-tailed guidon over the rear watchtower. The raised hoist
    // and pleated profile keep the silhouette visible in the reverse view.
    function standard(y){
      group.userData.signal={head:point(0,y+8.78,0),foot:point(0,y,0)[1]};
      const nation=String(owner||'').split('.').pop().toLowerCase();
      const [hoist,field,fly]=({
        fra:[0x264687,0xfffcdf,0xcc2931],gbr:[0x172e59,0xb8212d,0xb8212d],
        pru:[0x23252a,0xf1eee0,0x313941],aus:[0x292722,0xe4ac2e,0xe4ac2e],
        spa:[0xbf2523,0xe9b942,0xbc2321]
      })[nation]||[0xc29952,0xa52326,0xa52326];
      block(ring(6,.32),0,y-.6,0,9.84,oak,timber,.77);
      block(ring(6,.59),0,y+9.18,0,.99,brass,chalk,.24);
      function fabric(x,t){
        const sag=.29*Math.sin(x*1.13)+.053*x;
        return point(x,y+8.76-5.66*t-sag,.89*Math.sin(x*.79)+.33*t);
      }
      group.userData.signal.first=coords.length;
      const cuts=[0,1.1,2.6,3.74,4.44,5.44,6.98,8.35,9.64,11.06];
      for(let i=1;i<cuts.length;i++){
        const l=cuts[i-1],r=cuts[i],tone=r<4?hoist:nation==='gbr'&&r===4.44?chalk:r<=7?field:fly;
        for(const s of [0,1]){
          const h=s===0?1:-1;
          const edge=x=>s+h*Math.min(.5,(11.64-x)*.145);
          const a=fabric(l,s),b=fabric(l,edge(l)),c=fabric(r,edge(r)),d=fabric(r,s);
          if(s===0)quad(tone,a,b,c,d);
          else quad(tone,d,c,b,a);
        }
      }
      group.userData.signal.end=coords.length;
    }
    // The casemated lookout and the secondary sentry turrets all leave the
    // parade ground clear. Pale cornerstones frame deep, narrow apertures.
    function lookout(height,main){
      rigid(main?'keep':'turret',point(0,0,0),()=>tower(height,main));
    }
    function tower(height,main){
      const w=main?7.54:4.72,d=w*.5;
      box(finish.joint,0,0,0,w+1.13,height*.22,w+1.13,finish.plinth,.93);
      box(finish.tower,0,height*.2,0,w,height*.8,w);
      for(let j=0;j<4;j++)at(0,0,0,j*pi/2,1,()=>{
        box(finish.trim,-d+.27,height*.2,d,.66,height*.8,.39,finish.cap);
        for(const sign of [-1,1]){
          box(dark,sign*w*.18,height*.68,d,main?1.12:.65,height*.19,.25);
          if(main)box(finish.lowerPort,sign*w*.2,height*.39,d,.69,height*.14,.28);
        }
      });
      if(main)box(finish.band,0,height*.572,0,w+.6,.51,w+.6,finish.cap);
      box(finish.sill,0,height-.46,0,w+.73,.72,w+.73,finish.cap);
      box(0x353b42,0,height+.25,0,w+1.2,.55,w+1.2);
      box(finish.roof,0,height+.78,0,w+1.2,main?3.55:2.6,w+1.2,0x677077,.16);
      if(main)standard(height+4.27);
    }
    function hillside(){
      if(!site)return;
      const pad=foundation(kind,site);
      if(!pad)return;
      group.userData.foundation={rise:pad.rise};
      return pad.floor;
    }
    // Coursed masonry carries the curtain to the nearest rock shelf. Alternate
    // shallow ledges and battered faces. Stop each run below its own ground.
    function retaining(plan,top,radius,gateEnd,floor,landingHeight=1.79){
      const rim=[];
      for(let i=0;i<plan.length;i++){
        const [a,b]=plan[i],[c,d]=plan[(i+1)%plan.length];
        const n=Math.ceil(Math.hypot(a-c,b-d)*radius/3.9);
        for(let j=0;j<n;j++){
          const x=(a+(c-a)*j/n)*radius,z=(b+(d-b)*j/n)*radius,r=Math.hypot(x,z);
          const dist=(t)=>Math.min(36.3/group.scale.x,r+t)/r;
          const pos=(y,t)=>point(x*dist(t),y,z*dist(t));
          const ground=t=>floor(x*dist(t),z*dist(t));
          const toe=Math.min(ground(0),ground(2.3),ground(4.9),ground(7.6),ground(10),ground(13));
          const bench=-(5.7+3.8*Math.min(3,Math.max(0,Math.round(-toe/9))));
          rim.push({pos,toe,bench,corner:!j,x,z,r});
        }
      }
      let last=rim.map(p=>p.pos(top,0));
      const course=(tone,y,w,v=.18)=>{
        const lower=rim.map(p=>p.pos(typeof y==='function'?y(p):y,w));
        strip(tone,lower,last,v);last=lower;
      };
      course(0xbeb39b,top-.26,.18);
      course(0x8d816f,top-.75,.26);
      course(0x655e53,top-.92,.22);
      const deepest=Math.min(...rim.map(p=>p.bench));
      for(let y=-1;y>deepest;y-=3.8){
        const cut=(p,h)=>Math.max(p.bench,y+h);
        // A stepped coping at the next terrace is interrupted by the upslope.
        course(0x9e907a,p=>cut(p,-1.6),-y*.16+.23,.27);
        course(0x655e55,p=>cut(p,-1.76),-y*.16+.26);
        course(0x887c6d,p=>cut(p,-3.34),-y*.16+.51,.29);
        course(0xb3a58d,p=>cut(p,-3.53),-y*.16+.73);
        course(0x685f52,p=>cut(p,-3.8),-y*.16+.74);
      }
      // Broken stone and grass cover the toe. Keep adjacent facets joined
      // even where a sudden change of slope exposes a second course.
      const rock=(tone,f,width,noise)=>{
        const lower=rim.map((p,j)=>{
          const bed=Math.min(p.toe,rim[(j+1)%rim.length].toe,rim[(j+rim.length-1)%rim.length].toe)-3.1;
          return p.pos(p.bench+f*(Math.min(p.bench-1,bed)-p.bench),width+rand()*noise);
        });
        strip(tone,lower,last,.53);last=lower;
      };
      rock(0x74734e,.025,3.98,1.1);
      rock(0x99958a,.35,4.9,1.7);
      rock(0x888376,.69,7.15,1.82);
      rock(0x8f8a7b,1,9.9,2.6);
      for(const [i,p] of rim.entries()){
        if((!p.corner&&i%3)||p.toe>-2||(p.z>0&&Math.abs(p.x)<3.1))continue;
        const base=Math.max(p.bench-.43,p.toe-1.2),h=top-base-.57;
        if(h<1)continue;
        at(p.x,base,p.z,Math.atan2(p.x,p.z),1,()=>{
          const r=p.corner?1.09:.78;
          // Lean the buttress against the wall. A broad foot disappears
          // into stone, with a pale cap and dark projecting drip mould.
          const pier=(y,w,d)=>row(rect(w*r,d+1.2),y,1,0,(d-1.2)/2);
          strip(0x908371,pier(0,2.35,2.65+h*.18),pier(h,1.49,1.01),.26);
          box(0xb7aa95,0,h-.08,.13,1.83*r,.34,2.45,0xd0c2a5,.93);
          if(h>4.3)box(0x756959,0,.4,.62+h*.09,2.56*r,.62,4.2+h*.18,stone,.94);
        });
      }
      // On a steep face, turn across the slope rather than dropping a
      // near-vertical stair from the drawbridge. Stone landings tie the
      // flights to the projecting shoulders, with parapets on the outside.
      const run=Math.min(10.3,33-gateEnd);
      function step(x,z,w,d,y,side,parapet=true){
        const b=Math.min(y-.49,floor(x,z)-2.4,floor(x-w/2,z)-1.7,floor(x+w/2,z)-1.7);
        box(0x82796b,x,b,z,w,y-b,d,ashlar);
        if(!parapet)return;
        if(side)box(0x6e685e,x,b,z+d/2-.18,w,y+.47-b,.44,0xb2a693);
        else for(const sign of [-1,1])
          box(mortar,x+sign*(w/2-.21),b,z,.46,y+.4-b,d,0xb2a693);
      }
      const h=Math.max(0,landingHeight+.02-floor(0,gateEnd+run));
      if(h<10){
        const n=Math.ceil(run/.67);
        // Walk back up from the foot, so the next tread can never be
        // buried by a shoulder of rock or wind up higher than its parent.
        let y=landingHeight-h;
        for(let j=n-1;j>=-2;j--){
          const z=gateEnd+(j+.5)*run/n;
          y=Math.max(y,landingHeight-h*Math.max(0,j+1)/n);
          if(site?.terraced)y=Math.min(landingHeight,Math.max(y,floor(0,z)+.07,floor(-2.35,z),floor(2.35,z)));
          step(0,z,5.15,run/n+.02,y,false);
        }
        return;
      }
      const dir=floor(8,28)>floor(-8,28)?1:-1,front=gateEnd+2.22;
      const count=h>23?3:2;
      const landings=[0,7.7*dir,-8.1*dir,8.4*dir];
      let z=front,y=landingHeight;
      step(0,gateEnd-.26,4.62,2.06,y,false);
      for(let i=0;i<count;i++){
        const a=landings[i],b=landings[i+1],sign=Math.sign(b-a);
        const landing=i===0?4.62:3.31;
        const from=a+sign*landing/2,to=b-sign*1.65;
        const n=Math.ceil(Math.abs(to-from)/.53),stride=(to-from)/n;
        const end=i+1===count?floor(b,z):Math.max(floor(b,z),y-h*(i?.4:.2));
        for(let j=0;j<n;j++)
          step(from+stride*(j+.5),z,Math.abs(stride)+.015,3.25,y+(end-y)*(j+1)/(n+1),true);
        const edge=i===count-1;
        step(b,z+(edge?0:1.63),3.32,edge?3.25:6.51,end,true,!edge);
        if(!i)step(0,front,4.62,3.27,y,true);
        z+=3.26;y=end;
      }
    }
    function small(){
      const floor=hillside();
      // A compact, chamfered square redoubt. Masonry revetments and one
      // slate-roofed lookout distinguish it from a temporary line of stakes.
      const p=[[-16,-11],[-10,-16],[11,-16],[16,-11],[16,11],[10,16],[-10,16],[-16,11]];
      block(p,0,-3,0,5.01,mortar,dust);
      if(!floor)strip(loam,row(p,-1.8,1.37),row(p,.62,1.18),.29);
      strip(turf,row(p,.62,1.18),row(p,1.67,1.12),.21);
      strip(mud,row(p,1.67,1.12),row(p,.94,1.023),.16);
      strip(finish.plinth,row(p,-1.1,1.062),row(p,2.25,1.012));
      strip(finish.wall,row(p,2.25,1.012),row(p,7.81,.925),.16);
      strip(finish.trim,row(p,7.81,.94),row(p,8.45,.94));
      strip(finish.coping,row(p,8.45,.94),row(p,8.45,.83));
      strip(finish.pier,row(p,8.45,.83),row(p,6.6,.83));
      strip(0x99614a,row(p,6.6,.83),row(p,6.6,.68));
      strip(0xa75540,row(p,6.6,.68),row(p,1.81,.657));
      // Splayed rifle ports follow the batter of each wall.
      for(const t of [.31,.69]){
        const k=1.014-.087*t,y=2.25+5.56*t;
        strip(finish.joint,row(p,y,k),row(p,y+.14,k-.0021),.14);
      }
      for(let j=0;j<4;j++)at(0,0,0,j*pi/2,1,()=>{
        for(const x of [-7,-2.34,2.34,7]){
          if(!j&&Math.abs(x)<4)continue;
          quad(0x312d26,point(x-.6,4.14,15.77),point(x+.6,4.14,15.77),
            point(x+.64,6.13,15.27),point(x-.64,6.13,15.27));
        }
      });
      gate(15.28,7.79);
      at(-6.61,2,-7.11,0,.94,()=>lookout(12,true));
      at(6,2,-6.65,0,.88,()=>shelter(8.92,5.44,5.63,0x965441));
      box(oak,10.98,1.99,0,7.72,6.39,6.7,timber);
      at(11.06,8.39,0,pi/2,.94,()=>gun(false));
      chest(-8.4,2.01,4.2);chest(-8.4,2.01,6.53);
      if(floor)retaining(p,.62,1.18,22.08,floor);
    }
    function gate(d,h){rigid('gate',point(0,.49,d),()=>gatehouse(d,h));}
    function gatehouse(d,h){
      // High arched gatehouse with paired stone piers and a timber drawbridge.
      const rise=h*.55;
      box(finish.pier,0,.49,d,7.74,h+.63,2.96,0xe9dcbc);
      box(finish.gateBand??finish.sill,0,h+.95,d,8.28,.78,3.55,finish.cap);
      box(0x384451,0,h+1.72,d,8.53,1.78,3.72,slate,.48);
      box(dark,0,.56,d+1.53,4.04,rise-.49,.27);
      const arch=(a,r)=>point(Math.cos(a)*r,rise+Math.sin(a)*r,d+1.71);
      for(let i=0;i<11;i++){
        const a=i*pi/11,b=(i+1)*pi/11;
        tri(dark,arch(0,0),arch(a,2.03),arch(b,2.03));
        const r=i===5?3.08:2.68;
        quad(i%2?finish.cap:(finish.archStone??finish.sill),arch(a,2.03),arch(a,r),arch(b,r),arch(b,2.03));
      }
      // The timber leaves open out over the bridge. They remain part
      // of the gatehouse section when the fort is reduced to rubble.
      const doors=group.userData.doors=[];
      for(const side of [-1,1]){
        const pivot=point(side*1.78,1.9,d+1.85),start=coords.length;
        for(let j=0;j<4;j++){
          const u=.23+.44*j,cap=rise+Math.sqrt(3.87-u*u);
          box(j%2?oak:wood,side*u,1.91,d+1.84,.43,cap-1.91,.16);
        }
        for(const y of [2.42,rise+.14]){
          box(iron,side*.9,y,d+1.95,1.78,.22,.11);
          for(const u of [.24,1.52])box(brass,side*u,y+.05,d+2.02,.1,.1,.05);
        }
        doors.push({start,end:coords.length,pivot,side});
        box(finish.pilaster??finish.trim,side*2.86,.57,d+1.54,.91,h+.51,.76,finish.cap);
        box(oak,side*1.91,.24,d+3.74,.37,.88,6.55);
        for(const z of [1.61,4.22,6.62])box(wood,side*1.94,-1.65,d+z,.38,3.86,.41,cut);
        box(oak,side*1.94,1.98,d+4.18,.21,.22,5.43);
      }
      for(let k=0;k<8;k++)box(k%2?timber:wood,0,1.18,d+1.84+k*.71,4.27,.68,.7);
    }
    function bastions(large){
      const floor=hillside();
      // A four-front fort or five-front citadel. Each face has a retired
      // flank, a straight curtain, a projecting shoulder and a salient.
      const count=large?5:4,step=tau/count,size=large?1:.923;
      const plan=[];
      for(let i=0;i<count;i++)for(const [a,r] of
        [[-.34,17.4],[-.29,21.7],[-.076,24.44],[0,26.06],[.076,24.44],[.29,21.7],[.34,17.4]]){
        const t=step*(i+a+.5);
        plan.push([Math.sin(t)*r*size,Math.cos(t)*r*size]);
      }
      plan.reverse();
      const h=large?10.84:9.44;
      // Glacis, low covered way, dry ditch, battered scarp and stone cordon.
      const layers=[[-3.6,1.27],[.59,1.22,turf],[1.56,1.16,meadow],[1.66,1.127,turf],
        [.46,1.106,loam],[.46,1,mud],[1.43,.98,slate],[1.63,.972,finish.plinth],
        [h-.48,.935,finish.wall],[h-.44,.949,large?0xf9e8be:finish.trim],[h+.31,.949,finish.cap],
        [h+.31,.816,finish.coping],[h,.804,finish.pier],[h,.748,large?brick:0x637e92],
        [h-.39,.7,loam],[4.15,.606,finish.band]];
      for(let i=floor?2:1;i<layers.length;i++){
        const [prev,k]=layers[i-1],[y,m,tone]=layers[i];
        strip(tone,row(plan,prev,k),row(plan,y,m),.19);
      }
      for(const t of [.21,.42,.63,.84]){
        const y=1.63+(h-2.11)*t,k=.976-.037*t;
        strip(finish.joint,row(plan,y,k),row(plan,y+.126,k-.001),.22);
      }
      // Dressed quoins at changes of direction in the masonry. Dress the
      // outside corners only rather than painting a repetitive brick grid.
      for(let i=0;i<plan.length;i++){
        const a=plan[i],b=plan[(i+1)%plan.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
        const corner=(u,t)=>{
          const k=.977-.037*t;
          return point((a[0]+(b[0]-a[0])*u)*k,1.64+(h-2.15)*t,(a[1]+(b[1]-a[1])*u)*k);
        };
        for(let j=0;j<3;j++){
          const t=j/3,w=(j===1?.95:1.29)/len;
          const tone=large?(j===1?0xf5e1ba:0xfff3d9):(j===1?finish.coping:finish.trim);
          quad(tone,corner(0,t),corner(0,t+.31),corner(w,t+.31),corner(w,t));
        }
        if(len>3.3){
          const n=len>5.8?2:1;
          for(let k=0;k<n;k++){
            const u=(k+.68)/(n+.19),r=.54/len;
            quad(0x372d24,corner(u-r,.39),corner(u-r,.63),corner(u+r,.63),corner(u+r,.39));
          }
        }
      }
      block(plan,0,-2.5,0,6.65,loam,0xa99476,.635);
      for(let i=0;i<count;i++){
        at(0,h,0,(i+.5)*step,size,()=>{
          // Splayed stone embrasure flanking the elevated gun deck.
          box(oak,0,-.48,18.43,5.93,.99,7.1,timber);
          for(const s of [-1,1]){
            box(large?0xd9c39e:finish.wall,s*4.52,-.31,18.45,4.32,2.19,4.5,large?0xf8e6c7:finish.coping,.83);
            box(finish.band,s*2.91,.54,18.18,.52,.79,3.9,finish.pier);
          }
          at(0,.51,18.99,0,.91,()=>gun(false));
        });
        const depth=17.4*Math.cos(step*.16)*size;
        at(0,0,0,i*step,1,()=>{
          box(finish.band,0,h-.19,depth*.835,depth*.405,1.87,2.17,large?0xffebce:finish.coping,.86);
          if(i===0)gate(depth*.926,h);
          else if(large){
            // Detached triangular ravelins protecting the curtains.
            const face=[[-4.1,0],[4.1,0],[0,5.29]];
            const bed=floor?Math.min(-2.6,floor(Math.sin(i*step)*25,Math.cos(i*step)*25)-3):-2.6;
            block(face,0,bed,depth*1.18,1.82-bed,stone,turf,.92);
            strip(ashlar,row(face,1.47,.96,0,depth*1.18),row(face,1.78,.96,0,depth*1.18));
          }
          // Sentry towers stand on the curtain, not in the parade ground.
          if(i===1||large&&i===count-1)
            at(0,h-.49,depth*.824,0,large?.97:.89,()=>lookout(5.23,false));
        });
      }
      at(-2.58,4.12,-7.08,0,large?1:.88,()=>lookout(large?14.85:13.33,true));
      for(const side of [-1,1])at(side*7.3*size,4.1,.45,pi/2,size,()=>
        shelter(8.46,3.29,5.87,side<0?roof:0x93563e));
      if(floor)retaining(plan,.59,1.22,large?22.62:21.25,floor);
    }
    // Record contiguous runs in the original mesh. Neither the vertex order
    // nor the site seed changes when an animation is played or interrupted.
    const runs=[];
    function course(kind,start,span,base=0){
      runs.push({end:coords.length,kind,start,span,base});
    }
    function detached(make){
      const fit=group.userData.fit=site?.fit??1;
      const sides=group.userData.faces=faces(kind);
      for(const side of sides){
        side.x*=fit;side.z*=fit;side.depth*=fit;side.offset*=fit;
        const first=coords.length,courseStart=runs.length;
        // Keep the timber diameter and firing height legible at map zoom.
        // Compress the returns so adjacent wings never meet at a corner.
        make();
        const {nx,nz,index}=side;
        const width=[.57,.61,.59,.565][index];
        for(let i=first;i<coords.length;i+=3){
          const x=coords[i]*width*fit,z=(coords[i+2]-fronts[kind])*.56*fit;
          coords[i]=side.x+nz*x+nx*z;
          coords[i+1]*=.91*fit;
          coords[i+2]=side.z+nz*z-nx*x;
        }
        side.end=coords.length;
        for(let j=courseStart;j<runs.length;j++)runs[j].side=side;
      }
    }
    function fence(){
      // One broken line of chevaux de frise. Alternating pointed ends and
      // the long central beam remain legible even against a dark wood line.
      for(const line of [[-24,11,-10,17],[-8.8,16.65,8.81,16.23],[10,16.35,24.5,11.35]])
        section(...line,len=>{
          const r=len*.5,spikes=Math.round(len/2.72);
          earthwork([[-r,0],[-r*.45,.17],[0,-.18],[r*.5,.05],[r,0]],
            [[-3.71,-.5],[-1,.14,0x705637,.15],[1,.16,0x59432a,.12],[3.85,-.54,0x927149]]);
          course('earth',0,.26);
          const delay=Math.abs(ox)/160;
          at(0,2.74,0,pi/2,1,()=>turned(0,0,0,0,
            [[-r,.68],[-r*.78,.72,timber],[r*.66,.64,oak],[r,.56,cut]],6));
          course('rise',.07+delay,.25,3.62);
          for(let j=0;j<spikes;j++){
            const x=((j+.5)/spikes-.5)*len;
            for(const sign of [-1,1]){
              const tilt=pi/2+sign*(.66+rand()*.15),r=.42+rand()*.12;
              at(x+sign*.32,2.72,0,-.39+rand()*.12,1,()=>turned(0,0,0,tilt,
                [[-4.96,r],[.24,r,oak],[2.92,r*.85,sign<0?wood:timber],[4.78,.034,0xf1c785]],5));
              course('stake',.22+delay+.39*j/spikes+(sign>0 ? .074:0),.189,sign);
            }
          }
          for(const x of [-.74,.74])box(iron,x*r,2.07,0,.38,1.38,1.36);
          course('rise',.75+delay,.13,3.57);
        });
    }
    function bag(x,y,z,l){
      // Soft, pinched canvas corners; two staggered courses hide the joints.
      const shape=[[-.5,-.5],[-.38,-1],[.34,-.97],[.5,-.51],[.47,.51],[.38,.94],[-.33,1],[-.51,.55]]
        .map(([u,v])=>[u*l,v*1.2]);
      const low=row(shape,y,.84,x,z),belly=row(shape,y+.5,1.02,x,z),high=row(shape,y+1.12,.9,x,z);
      const tone=rand()<.5?0xb29365:0xc1a16b;
      strip(0x80613e,low,belly,.17);strip(tone,belly,high,.14);
      for(let i=0;i<8;i++)tri(0xd2b57c,high[i],point(x,y+1.29,z),high[(i+1)%8]);
    }
    function bunker(){
      // A single low, roofed rifle shelter flanked by canvas bags. The
      // flanks point forward; the rear is open to the rest of the hex.
      for(const s of [-1,1])section(s*8.2,17.45,s*24.38,10.51,len=>{
        box(loam,0,-2,0,len,2.87,4.66,clay,.81);
        course('earth',0,.2);
        for(let j=0;j<3;j++){
          const count=j===1?5:4,l=(len-j*.27)/count;
          for(let i=0;i<count;i++){
            const foot=.73+j*1.03;
            bag((i-(count-1)*.5)*l,foot,.093*rand(),l-.07);
            course('bag',.11+.211*j+.038*i+(s===1 ? .057:0),.165,foot);
          }
        }
      });
      const z=17;
      box(0x563b27,0,-2,z,17.36,5.8,6.48,wood,.92);
      course('rise',.06,.4,4.14);
      for(const side of [-1,1]){
        box(0x1c1c18,0,2.17,z+side*3.14,15.1,1.87,.24);
        for(const x of [-7.05,-2.78,2.78,7.05])box(timber,x,-.5,z+side*3.37,.68,4.62,.71,cut);
        box(0xb28553,0,1.56,z+side*3.25,15.87,.65,.56,cut);
      }
      course('rise',.33,.17,4.52);
      for(let j=0;j<6;j++){
        at(0,4.52,z-3.4+j*1.36,pi/2,1,
          ()=>turned(0,0,0,0,[[-8.44,.71],[8.62,.69,j%2?wood:timber]],7));
        course('roof',.46+j*.057,.145);
      }
      for(const x of [-6.55,6.55])box(oak,x,5.08,z,.72,.41,8.02,wood);
      course('roof',.887,.113);
      for(const x of [-8.92,8.92]){
        gabion(x,.1,z+1.95,1.28);
        course('rise',x<0 ? .24:.33,.27,4.32);
      }
    }
    function trench(){
      // A narrow, dark cut in the soil with spoil on the forward lip.
      // Nothing rises above knee height or closes the line into a redoubt.
      const corners=[[-25.1,9.32],[-21.83,12.42],[-15,12.38],[-10.73,17.23],[-4.81,17.15],
        [-2.2,14.46],[3.14,14.63],[5.63,17.39],[11.92,17.13],[15.15,12.12],[21.3,12.15],[25,8.13]];
      const path=[corners[0]];
      for(let j=1;j<corners.length;j++){
        const [x,z]=corners[j-1],[u,v]=corners[j];
        path.push([.5*(x+u)+rand()*.46-.23,.5*(z+v)+rand()*.57-.28],corners[j]);
      }
      earthwork(path,[
        [-4.06,-.67],[-3.22,.61,0x745330,.34],[-2.39,.87,0xb99261,.38],
        [-1.79,.25,0x5d3924,.11],[1.66,.26,0x32231c,.13],[2.09,1.64,0x6a432a,.37],
        [2.94,2.16,0xb58b53,.63],[3.96,1.92,0x99683e,.46],[5.62,.87,0x775536,.61],
        [6.36,-.67,0x64482b]],.86);
      course('earth',0,.81);
      for(let j=1;j<corners.length;j++){
        const [x,z]=corners[j-1],[u,v]=corners[j];
        section(x,z,u,v,len=>{
          const n=Math.floor(len/1.28);
          for(let i=0;i<n;i++){
            const r=.3+rand()*.53,pos=len*((i+.5)/n-.5);
            const front=rand()>.3;
            block(ring(5,r),pos,-.22,front?4.35+1.33*rand():-2.9-rand(),r+(front?1.37:.93),0x725034,
              i%2?0xb99260:0xa97548,.58);
            course('rise',.36+Math.abs(point(pos,0,0)[0])*.013+(i%3)*.059,.17,2.54);
          }
          if(j%3===1)for(const x of [-.89,.89])
            box(0x5d3923,x,.18,1.68,.36,1.68,.42,cut);
          if(j%3===1)course('rise',.52+Math.abs(ox)*.01,.192,2);
        });
      }
    }
    function crossing(style,length){
      const stonework=style===0,timberWork=style===2;
      const half=length/2,road=x=>1.6*(1-(x/half)**2);
      // Swept quadrilateral with independently varying top and soffit.
      function band(x0,x1,top0,top1,bottom0,bottom1,z,w,side,lid=side){
        const front=z+w/2,back=z-w/2;
        const a=point(x0,top0,front),b=point(x1,top1,front);
        const c=point(x1,top1,back),d=point(x0,top0,back);
        const e=point(x0,bottom0,front),f=point(x1,bottom1,front);
        const g=point(x1,bottom1,back),h=point(x0,bottom0,back);
        quad(lid,a,b,c,d);quad(side,e,f,b,a);quad(side,g,h,d,c);
        quad(side,h,e,a,d);quad(side,f,g,c,b);quad(side,e,h,g,f);
      }
      const count=timberWork?Math.round(length*.75):stonework?18:16;
      for(let i=0;i<count;i++){
        const x=length*i/count-half,u=length*(i+1)/count-half;
        const h=road(x),v=road(u);
        band(x,u,h,v,h-.68,v-.68,0,9,timberWork?oak:stonework?brick:slate,
          timberWork?(i%2?timber:0xaa8961):stonework?0xc9bb9f:0xb9b3a0);
        for(const dir of [-1,1]){
          const z=dir*4.18;
          if(stonework){
            band(x,u,h+.98,v+.98,h-.1,v-.1,z,.68,brick,chalk);
          }else{
            const color=timberWork?wood:steel;
            band(x,u,h+1.45,v+1.45,h+1.18,v+1.18,z,.32,color);
            band(x,u,h-.38,v-.38,h-1.12,v-1.12,z,.7,timberWork?oak:iron);
          }
        }
      }
      if(timberWork){
        for(let i=0;i<=4;i++){
          const x=(half-.68)*(i/2-1),y=road(x);
          box(oak,x,y-1.35,0,1.26,.74,9.68,timber);
          for(const side of [-1,1]){
            box(wood,x,-6,side*3.62,.91,5+y,.92);
            box(oak,x,y-.8,side*4.22,.53,2.48,.53,cut);
            const a=side>0?x:x-length/10,b=side>0?x+length/10:x;
            if(a>=-half&&b<=half)for(const z of [-3.65,3.65]){
              const h=side>0?y-4.11:road(a)-.77,v=side>0?road(b)-.77:y-4.11;
              band(a,b,h,v,h-.63,v-.63,z,.57,wood);
            }
          }
        }
        return;
      }
      const spans=stonework?3:1,steps=stonework?8:18;
      for(let i=0;i<=spans;i++){
        const x=-half+1.15+i*(length-2.3)/spans;
        box(stone,x,-6,0,2.26,road(x)+5.6,9.35,sandstone,.91);
        for(const side of [-1,1]){
          box(sandstone,x,road(x)-.32,side*4.21,1.42,1.85,1.08,chalk);
          box(chalk,x,road(x)+1.5,side*4.21,1.57,.23,1.24);
        }
        if(i===spans)continue;
        // Masonry has three separate vaults. The darker bridge spans the
        // whole river in a single sweep with a narrow rib on either face.
        const width=(length-2.3)/spans-1.96;
        let prev;
        for(let j=0;j<=steps;j++){
          const a=pi*j/steps,u=x+.98+(1-Math.cos(a))*width*.5;
          const rise=road(u)-1.68-(1-Math.sin(a))*(stonework?3.32:3.95);
          if(prev){
            band(prev.x,u,road(prev.x)-.55,road(u)-.55,prev.y,rise,0,8.49,stonework?stone:slate);
            for(const z of [-4.23,4.23]){
              band(prev.x,u,prev.y+.64,rise+.64,prev.y-.06,rise-.06,z,.71,
                stonework?(j%2?sandstone:chalk):0x445967);
            }
          }
          prev={x:u,y:rise};
        }
      }
      if(!stonework)for(let i=-4;i<=4;i++)for(const side of [-1,1]){
        const x=i*(half-1.4)/5;
        box(steel,x,road(x)-.31,side*4.18,.39,1.83,.45,brass);
      }
    }
    switch(kind){
      case 'small_fortress':at(0,0,0,bearing[kind],1,small);break;
      case 'fortress':at(0,0,0,bearing[kind],1,()=>bastions(false));break;
      case 'large_fortress':at(0,0,0,bearing[kind],1,()=>bastions(true));break;
      case 'coastal_fort':group.scale.setScalar(gunScale);coast();break;
      case 'fence':detached(fence);break;
      case 'bunker':detached(bunker);break;
      case 'trench':detached(trench);break;
      case 'bridge':crossing(seed,level);break;
      default:return group;
    }
    if(sections.length)group.userData.sections=sections;
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));
    g.computeVertexNormals();
    const mesh=new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
    mesh.castShadow=mesh.receiveShadow=true;group.name=kind;group.add(mesh);
    if(runs.length)sites.set(group,{runs,T:THREE});
    return group;
  }
  function bridge(THREE,style=0,length=32){return build(THREE,'bridge',style,length);}
  // During construction, work in the same local frame as the infantry:
  // +X runs along the parapet and +Z points out of the defended cell.
  const sites=new WeakMap();
  const clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};

  function poseWork(group,{progress=1,workers,t},height){
    const w=sites.get(group);
    if(!w)return;
    const mesh=group.children[0],g=mesh.geometry,p=g.attributes.position,xyz=p.array;
    if(!w.flat){
      w.flat=xyz.slice();
      // The first frame can have no exposed geometry. Keep culling stable
      // while the men dig, set stakes and finally lay the roof timbers.
      g.computeBoundingSphere();g.boundingSphere.radius+=9;
      p.setUsage(w.T.DynamicDrawUsage);
    }
    if(w.progress===progress&&progress===1)return;
    w.progress=progress;
    const origin=group.position,fit=group.userData.fit;
    const foot=height(origin.x,origin.z);
    const ground=(x,z)=>height(origin.x+x,origin.z+z)-foot;
    const floor=(x,z)=>Math.min(2.4,Math.max(-2.4,ground(x,z)));
    // Read the unposed mesh to avoid accumulating the ground offset.
    let first=0;
    for(const {kind,start,span,end,base,side} of w.runs){
      const u=smooth((progress-start)/span),v=1-u;
      if(u===0)xyz.fill(0,first,end);
      else for(let i=first;i<end;i+=3){
        let x=w.flat[i],y=w.flat[i+1],z=w.flat[i+2],slide=0;
        if(progress<1){
          if(kind==='earth'){
            // All adjoining faces of the same lip share a reveal time.
            // Start in the trench, continue up the spoil bank and outwards.
            const delay=.0036*Math.abs(side.nz*x-side.nx*z)+.027*Math.max(0,y);
            y-=(1-smooth((progress-delay)/span))*Math.max(0,y+.24);
          }else if(kind==='stake'){
            y-=6.9*v;slide=2.45*base*v;
          }else if(kind==='bag'){
            y-=v*(base+1.69)-1.81*Math.sin(pi*u);slide=-v*2.5;
          }else if(kind==='roof'){
            y-=v*6.25;slide=-v*1.7;
          }else y-=v*base;
          x+=side.nx*slide*fit;z+=side.nz*slide*fit;
        }
        xyz[i]=x;xyz[i+1]=y+floor(x,z);xyz[i+2]=z;
      }
      first=end;
    }
    mesh.visible=progress>0;
    p.needsUpdate=true;g.computeVertexNormals();
    // Match the ambient shadow normally baked by the static stone batch.
    // Use the settled surface once so the shading moves with the model.
    if(!w.shaded&&progress===1&&window.GloryAtlas){
      const world=new Float32Array(xyz.length),color=g.attributes.color;
      for(let i=0;i<xyz.length;i+=3){
        world[i]=origin.x+xyz[i];
        world[i+1]=origin.y+xyz[i+1];
        world[i+2]=origin.z+xyz[i+2];
      }
      GloryAtlas.shelter(world,color.array,0,world.length,origin);
      color.needsUpdate=w.shaded=true;
    }
    if(progress>0&&progress<1&&workers?.length){
      w.tools??=implementsAtSite(w.T,group);
      w.tools.animate(workers,t,progress,floor,ground);
    }else if(w.tools){
      w.tools.dispose();delete w.tools;
    }
  }

  // One small instance buffer for the strike marks and one for flying
  // clods or wood chips, allocated only while a project is underway.
  function implementsAtSite(T,group){
    const fence=group.name==='fence',bunker=group.name==='bunker',fit=group.userData.fit;
    const reachRadius=reach[group.name];
    const matrix=new T.Matrix4(),tint=new T.Color();
    const batches=[];
    function batch(geo,color,count){
      const mesh=new T.InstancedMesh(geo,new T.MeshLambertMaterial({color}),count);
      mesh.frustumCulled=false;mesh.count=0;mesh.receiveShadow=true;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      batches.push(mesh);group.add(mesh);
      return mesh;
    }
    const pegs=fence||bunker?batch(new T.CylinderGeometry(.96,1,1,8),timber,8):null;
    const bags=bunker?batch(new T.IcosahedronGeometry(1,1),0xc4a46b,8):null;
    const debris=batch(new T.DodecahedronGeometry(1,0),0xffffff,80);
    if(pegs)pegs.castShadow=true;
    if(bags)bags.castShadow=true;
    function put(mesh,x,y,z,sx,sy,sz,color){
      if(mesh.count>=mesh.instanceMatrix.count)return;
      matrix.makeScale(sx,sy,sz);matrix.setPosition(x,y,z);
      if(color)mesh.setColorAt(mesh.count,tint.setHex(color));
      mesh.setMatrixAt(mesh.count++,matrix);
    }
    function animate(workers,t,progress,floor,ground){
      for(const mesh of batches)mesh.count=0;
      const done=1-smooth((progress-.984)/.016);
      for(const {x,z,scale,index,nx,nz,side=1,type=group.name} of workers){
        const hammer=type==='fence',bag=type==='bunker';
        const {x:reach,y,z:offset,cycle,phase,age:landed}=GloryFoot.contact(type,t,index);
        const base=ground(x,z)-.18,py=base+y*scale;
        const px=x+(nx*reach-nz*offset)*scale,pz=z+(nz*reach+nx*offset)*scale;
        if(hammer){
          const bed=floor(px,pz)-.36;
          const top=(py-bed)*smooth(progress/.04)*done;
          put(pegs,px,bed+top/2,pz,.74*fit,top,.74*fit);
        }else if(bag&&cycle>=0){
          const k=done*smooth(landed/.07);
          put(bags,px,py-(1-k)*1.25,pz,(nx?4.5:8)*scale,3.7*scale*k,(nx?8:4.5)*scale);
        }
        if(cycle<0)continue;
        const throwing=type==='trench'&&phase>=.5;
        const age=throwing?(phase-.5)/.41:bag?landed/.21:phase/.31;
        if(age<0||age>=1)continue;
        const arc=4*age*(1-age);
        for(let j=0;j<9;j++){
          const angle=j*2.394+cycle+index;
          const r=Math.sin(angle*13)*.5+.5;
          const speed=age*(1.42+r*2.49)*fit;
          const range=44*scale+age*3*fit;
          const u=(throwing?x+nx*range+nz*4*side*scale:px)+Math.cos(angle)*speed;
          const v=(throwing?z+nz*range-nx*4*side*scale:pz)+Math.sin(angle)*speed;
          const h=(throwing?base+18*scale:py)*(1-age)+floor(u,v)*age+arc*(1.12+r*2.41);
          const radius=done*(1-age)*(.13+.44*r)*(throwing?1.38:1)*fit;
          // Keep loose earth and splinters inside the same dry footprint
          // as the emplacement, including at the end of the throw.
          const limit=fit*reachRadius-1.7*radius;
          const k=Math.min(1,limit/(Math.hypot(u,v)||1));
          put(debris,u*k,h,v*k,radius,radius*(hammer ? .37:.84),radius*(hammer?1.7:1),
            hammer?(j%2?cut:wood):bag?0xc5a572:j%2?clay:0x66503a);
        }
      }
      for(const mesh of batches){
        mesh.instanceMatrix.needsUpdate=true;
        if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      }
    }
    function dispose(){
      for(const m of batches){
        group.remove(m);m.dispose();m.geometry.dispose();m.material.dispose();
      }
    }
    return {animate,dispose};
  }
  return {build,bridge,poseWork,faces,fitBank,dryRadius,mountainLevel};
})();
