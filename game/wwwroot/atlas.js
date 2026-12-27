'use strict';
// Aerial land cover. The battle supplies the rivers, coast, settlements and
// highland cells. Spatial noise is seeded so every reload has the same details.
window.GloryAtlas=(()=>{
  const clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=t=>t*t*(3-2*t);
  const mix=(a,b,t)=>a+(b-a)*t;
  const lattice=new Float32Array(65536);
  let seed=372839;
  for(let i=0;i<65536;i++){
    seed=Math.imul(1664525,seed)+1013904223|0;
    lattice[i]=(seed>>>0)/4294967296;
  }
  function n(x,y){
    const a=Math.floor(x),b=Math.floor(y),u=smooth(x-a),v=smooth(y-b);
    const k=(a+b*257)&65535;
    return mix(mix(lattice[k],lattice[(k+1)&65535],u),mix(lattice[(k+257)&65535],lattice[(k+258)&65535],u),v);
  }
  function height(x,z,zone){
    const p=x*.025+2*n(z*.012,x*.014),q=z*.026+n(x*.016,z*.022)*2;
    const ridge=(a,b)=>1-Math.abs(n(a,b)*2-1);
    const crag=.42*ridge(p,q)+.32*ridge(q*1.91,-p*2.15)+.18*ridge(4*p,4*q)+.08*ridge(q*8,-p*8);
    const rolling=(n(x*.02,z*.02)-.5)*1.55+(n(x*.058,z*.058)-.5)*.72;
    return 5.06+rolling+zone*(.42+crag*crag*2.9);
  }
  // Distance to the opposite side of the shoreline by two chamfer sweeps.
  function shore(w,h,wet){
    const d=new Float32Array(w*h);d.fill(60);
    for(const step of [1,-1]){
      let i=step===1?0:d.length-1;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++,i+=step){
        const a=i-step,b=i-w*step;
        if((x&&wet[i]!==wet[a])||(y&&wet[i]!==wet[b])){d[i]=.5;continue;}
        if(x)d[i]=Math.min(d[i],d[a]+1);
        if(y)d[i]=Math.min(d[i],d[b]+1);
        if(x&&y)d[i]=Math.min(d[i],d[b-step]+1.414);
        if(y&&x<w-1)d[i]=Math.min(d[i],d[b+step]+1.414);
      }
    }
    return d;
  }
  function bake(land,sea,water,coast,cover,ridge,rand){
    const W=land.canvas.width,H=land.canvas.height;
    const terrain=land.createImageData(W,H),ocean=sea.createImageData(W,H);
    const dst=terrain.data;
    for(let z=0,i=0;z<H;z++)for(let x=0;x<W;x++,i++){
      const m=i*4,d=coast[i],speck=rand(i+871)-.5;
      const wind=n(x*.013+47,z*.02),fine=n(x*.37,z*.47)-.5;
      const wet=n(x*.007,z*.009),brush=n(x*.038,z*.045),fold=n(z*.116,-x*.114);
      if(water[i]||d<5){
        const c=water[i]?d:0;
        const shelf=Math.exp(-c*.054)*(.85+.3*brush);
        const foam=c<4?Math.max(0,1-c*.31)*(.14+.86*fold)*81:0;
        const wave=n(x*.055+brush,z*.45+wind*1.28+x*.086);
        const ripple=n(x*.125-wind,z*.74+x*.17+wave*.27);
        const glint=clamp((wave*.6+ripple*.4-.69)*4.1)**3;
        const reflection=15*(wave-.5)+8*fine+speck*5+46*glint+foam;
        ocean.data[m]=14+wet*12+shelf*31+reflection;
        ocean.data[m+1]=45+wet*23+shelf*57+reflection;
        ocean.data[m+2]=65+wet*27+shelf*49+reflection;
        ocean.data[m+3]=255;
      }
      if(water[i]&&d>5){dst[m+3]=255;continue;}
      // Continuous grass, heath and wooded valleys. Crops and furrows only
      // exist on the actual agricultural models, never in the ground texture.
      const u=x+46*wet+18*wind+5*brush,v=z+58*n(z*.006,x*.004)+12*brush+2*fold;
      const moss=n(u*.0127,v*.0127),heath=n(u*.023,v*.021);
      const dryness=smooth(clamp(.48*wet+.55*heath+.28*moss-.12));
      const undergrowth=smooth(clamp((.36*brush+.39*wind+.25*heath+.13*fold+cover[i]*.53-.62)*3.7));
      const shade=6*speck+7*fine+(fold-.5)*8+(wind-.5)*9+(moss-.5)*16;
      const dense=undergrowth*(.78+.48*speck+.27*fine);
      const bank=smooth(clamp(1-d/(4.2+3*fold)))*(.6+brush*.32);
      let red=111+dryness*48+shade-dense*51;
      let green=126+dryness*17+shade-dense*46;
      let blue=83+dryness*19+shade-dense*28;
      const mtn=ridge[i];
      if(mtn>.3){
        const dx=(ridge[i+1]-ridge[i-1])*.5||0,dz=(ridge[i+W]-ridge[i-W])*.5||0;
        const grade=Math.sqrt(dx*dx+dz*dz);
        const stratum=n((x+z)*.18,(z-x)*.054+fold*.78);
        const gneiss=n((x+.42*z)*.43+fold*.28,z*.077+2*stratum);
        const exposure=clamp(.52*grade+.17*dz-.28*dx);
        const ice=smooth(clamp((mtn+11*stratum+6*speck-7*grade-19)/8.5))*(1-.66*exposure**3);
        const cliffs=smooth(clamp((mtn+grade*2+fold*3-4)/10));
        const rock=115+(stratum-.5)*74+(gneiss-.5)*54+fine*29+speck*21+Math.min(18,(dx-dz)*8);
        const snow=226+shade+fold*12;
        red=mix(red,mix(rock+5,snow,ice),cliffs);
        green=mix(green,mix(rock+2,snow+3,ice),cliffs);
        blue=mix(blue,mix(rock-2,snow+8,ice),cliffs);
      }
      dst[m]=mix(red,163+shade*1.5,bank);
      dst[m+1]=mix(green,153+shade*1.5,bank);
      dst[m+2]=mix(blue,120+shade*1.5,bank);
      dst[m+3]=255;
    }
    land.putImageData(terrain,0,0);sea.putImageData(ocean,0,0);
  }
  // Estimate open sky once per vertex on an orthographic height map of a single
  // structure. Courtyards, gun slits and the base of walls receive less skylight
  // than exposed roof ridges. Bake the result before merging the geometry.
  const sky=new Float32Array(160*160);
  function shelter(pos,c,start,end,center){
    sky.fill(-20);
    const ox=80-center.x*2,oz=80-center.z*2;
    for(let i=start;i<end;i+=9){
      const x=ox+2*pos[i],z=oz+2*pos[i+2],h=pos[i+1];
      const u=ox+2*pos[i+3],v=oz+2*pos[i+5],a=pos[i+4]-h;
      const r=ox+2*pos[i+6],t=oz+2*pos[i+8],b=pos[i+7]-h;
      const det=(u-x)*(t-z)-(v-z)*(r-x);if(Math.abs(det)<.01)continue;
      const l=Math.max(0,Math.ceil(Math.min(x,u,r))),m=Math.max(0,Math.ceil(Math.min(z,v,t)));
      const R=Math.min(159,Math.max(x,u,r)),T=Math.min(159,Math.max(z,v,t));
      for(let j=m;j<=T;j++)for(let k=l;k<=R;k++){
        const w=((k-x)*(t-z)-(j-z)*(r-x))/det;
        const y=((j-z)*(u-x)-(k-x)*(v-z))/det;
        if(w<0||y<0||w+y>1)continue;
        const off=j*160+k;
        sky[off]=Math.max(sky[off],h+w*a+y*b);
      }
    }
    const taps=[3,-3,480,-480,322,318,-322,-318];
    for(let i=start;i<end;i+=3){
      const k=Math.round(ox+2*pos[i])+160*Math.round(oz+2*pos[i+2]),h=pos[i+1];
      if(k<960||k>=sky.length-960)continue;
      let shade=0;
      for(const d of taps)shade+=clamp(Math.max(sky[k+d]-h-.32,(sky[k+2*d]-h-1.1)*.57)/3.2);
      const f=1-.068*shade;
      c[i]*=f;c[i+1]*=f;c[i+2]*=Math.sqrt(f)*f*.68+.32;
    }
  }
  // Micro-relief for late light, faded stone, sailcloth and foliage. Sample
  // in model coordinates, so turning a vessel never swims its surface grain.
  let grain;
  function grainMap(T){
    if(grain)return grain;
    const size=512,data=new Uint8Array(size*size*4);
    for(let y=0,k=0;y<size;y++)for(let x=0;x<size;x++,k+=4){
      const speck=lattice[(x+203*y)&65535];
      data[k]=255*(speck*.46+.34*n(x/2,y/2)+.20*n(x/5,y/5));
      data[k+1]=255*(.42*n(y/11,x/9)+.32*n(x/5,y/6)+.26*n(y/2,x/2));
      data[k+2]=255*(.35*speck+.65*n(x/4,y/2));
      data[k+3]=255;
    }
    grain=new T.DataTexture(data,size,size,T.RGBAFormat);
    grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.generateMipmaps=true;
    grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter;
    grain.needsUpdate=true;return grain;
  }
  function finish(T,mat,mode){
    mat.customProgramCacheKey=()=>'glory.surface.'+mode;
    // Each hull shares the shader but owns its flash uniform. No scene
    // lights are allocated or recompiled when a broadside begins.
    if(mode==='ship')mat.userData.gunLight=new T.Vector4(0,0,0,0);
    mat.onBeforeCompile=shader=>{
      shader.uniforms.etch={value:grainMap(T)};
      const vary='varying vec3 localPoint; varying vec3 faceAxis;\n';
      shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nlocalPoint=position;faceAxis=normal;');
      const flake=mode==='leaf'?
        'float variation=(g.r-.5)*1.31+(g.g-.5)*1.1+(detail.g-.5)*.75;if(g.r+.55*g.g<.36)discard;':
        mode==='earth'?'float variation=(g.r-.5)*.68+(g.g-.5)*.42+(detail.g-.5)*.41;':
        mode==='sea'?'float variation=(g.b-.5)*.17+(detail.r-.5)*.18;':
        'float variation=(g.r-.5)*.44+(g.g-.5)*.24+(detail.g-.5)*.18;';
      shader.fragmentShader='uniform sampler2D etch;\n'+vary+shader.fragmentShader.replace('#include <color_fragment>',
        '#include <color_fragment>\n'+
        'vec3 axis=abs(faceAxis);vec2 sheet=axis.y>max(axis.x,axis.z)?localPoint.xz:vec2(axis.x>axis.z?localPoint.z:localPoint.x,localPoint.y);\n'+
        (mode==='sea'?'sheet.y*=3.;\n':'')+
        'vec3 g=texture2D(etch,sheet/64.).rgb;vec3 detail=texture2D(etch,sheet/249.).rgb;\n'+flake+
        (mode==='stone'?
          'float dy=max(.01,fwidth(sheet.y));float layers=sheet.y*2.75;float joint=abs(fract(layers)-.5);'+
          'float bond=abs(fract(sheet.x*1.26+floor(layers)*.5)-.5);float fade=1.-smoothstep(.06,.37,dy);'+
          'float mortar=(1.-smoothstep(.025,.125,min(joint,bond*1.8)))*fade;'+
          'variation+=.145*(g.g-.5)-mortar*.21*(1.-smoothstep(.1,.75,axis.y));':'')+
        'diffuseColor.rgb*=max(.30,1.+variation);\n');
      if(mode==='ship'){
        shader.uniforms.gunLight={value:mat.userData.gunLight};
        shader.fragmentShader='uniform vec4 gunLight;\n'+shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n'+
          'float flash=max(0.,1.-length((localPoint-gunLight.xyz)*vec3(.083,.076,.11)));'+
          'totalEmissiveRadiance+=vec3(1.,.355,.066)*gunLight.w*flash*flash;');
      }
    };
    return mat;
  }
  // Thin white water at the bow and a broken, tapering trail astern.
  // Reuse a waterline decal across ships of the same hull form. The contact
  // shadow, broken reflection and both foam lines follow the real beam.
  const wakes=new Map();
  function wake(T,ship){
    const {length,beam,stations}=ship.userData.waterline;
    const key=[length,beam,stations[0][1]].join('/');
    const stern=stations[0][0],width=length*1.46,depth=beam+length*.53;
    const x0=stern-.38*length;
    if(!wakes.has(key)){
      const c=document.createElement('canvas');c.width=384;c.height=176;
      const ctx=c.getContext('2d'),im=ctx.createImageData(c.width,c.height);
      for(let x=0;x<c.width;x++){
        const u=(x0+x*width/c.width-stern)/length,t=clamp(u)*(stations.length-1);
        const k=Math.min(stations.length-2,t|0),h=mix(stations[k][1],stations[k+1][1],t-k);
        for(let y=0;y<c.height;y++){
          const i=(y*c.width+x)*4,z=(y/c.height-.5)*depth;
          const wave=n(x*.034,y*.17),fizz=n(x*.33,y*.4),ripple=(wave-.5)*1.24+(fizz-.5)*.58;
          const d=Math.abs(z)-h+ripple,dist=Math.hypot(Math.max(0,d),Math.max(0,-u,u-1)*length);
          const fade=clamp((u+.38)*3)*clamp((1.075-u)*15);
          const hull=Math.exp(-dist*dist*.18)*.85;
          const reflection=Math.exp(-Math.abs(d)*.18)*(.13+.62*wave)*clamp(1+z*.25)*clamp(1+u*5);
          const lip=u<.15?(.15-u)*length*.41:0;
          const foam=Math.exp(-Math.pow((d-.86-lip)*(.68+u*.29),2))*(.61+.39*clamp(u*3));
          const bow=Math.exp(-Math.pow(d-1.4-(1-u)*length*.23,2))*clamp((u-.44)*2.2);
          const froth=clamp(foam*.74+bow*.97+.31*clamp(-u*10)*clamp(1-d*.2))*(.1+.9*fizz);
          im.data[i]=mix(4,217,froth);im.data[i+1]=mix(24,250,froth);im.data[i+2]=mix(31,252,froth);
          im.data[i+3]=255*fade*Math.max(froth,reflection,hull);
        }
      }
      ctx.putImageData(im,0,0);
      const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;wakes.set(key,texture);
    }
    const spray=new T.Mesh(new T.PlaneGeometry(width,depth),new T.MeshBasicMaterial({map:wakes.get(key),transparent:true,depthWrite:false}));
    spray.rotation.x=-Math.PI/2;spray.position.set(x0+width/2,-.042,0);
    return spray;
  }
  return {bake,height,shore,finish,wake,shelter,grainMap,noise:n};
})();
