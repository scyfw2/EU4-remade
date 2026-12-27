// Preview actor adapter. The battle rig faces +X; the city planner faces +Z.
window.WatchFoot=(()=>{
  'use strict';
  const uniform={gb:0,es:1,common:2,it:2,pu:3,us:4,fr:5,ru:6,au:7,tk:8,ca:0,eg:8};
  const tau=2*Math.PI,scale=.061;
  const clamp=x=>Math.max(0,Math.min(1,x));
  function ease(x){const t=clamp(x);return t*t*(3-2*t);}

  // Regimental colours are part of the cloth geometry, with a stitched gold hem.
  function colour(country,u,v){
    const red=0xc82533,white=0xfff8df,blue=0x164491,dark=0x1a2430,gold=0xf5be54;
    const x=u-.5,y=v-.5;
    if(v<.028||v>.966||u>.978||u<.018)return gold;
    const band=(a,b,c,t=v)=>t<1/3?a:t<2/3?b:c;
    function union(x,y){
      const diagonal=Math.abs(Math.abs(x)-Math.abs(y));
      if(Math.abs(x)<.07||Math.abs(y)<.103)return red;
      if(Math.abs(x)<.116||Math.abs(y)<.164)return white;
      return diagonal<.038?red:diagonal<.113?white:blue;
    }
    switch(country){
      case 'gb':return union(x,y);
      case 'ca':return u<.5&&v<.5?union(2*u-.5,2*v-.5):red;
      case 'common':return band(red,white,blue);
      case 'ru':return band(white,blue,red);
      case 'es':return Math.abs(y)<.25?gold:red;
      case 'au':return y<0?dark:gold;
      case 'it':return band(0x29704b,white,red,u);
      case 'us':
        if(u<.46&&v<.54){
          const az=Math.atan2(v-.27,1.5*(u-.23));
          const ring=Math.hypot(1.5*(u-.23),v-.27);
          return (ring-.193)**2+.0069*(1-Math.cos(13*az))<.0006?white:blue;
        }
        return Math.floor(v*13)%2?white:red;
      case 'pu':{
        const wing=Math.abs(x);
        if(y<-.262&&y>-.339&&wing<.061)return gold;
        if(y<-.16&&y>-.23&&x<0&&x>-.087)return gold;
        if(wing<.052&&(x/.069)**2+((y+.033)/.261)**2<1)return dark;
        if(wing<.28&&y>.02-wing*.93&&y<.20-wing*.68&&
          (y<-.09||wing<.12||Math.cos(117*(wing-.42*y))>-.42))return dark;
        if(y>.145&&y<.31&&wing<.46*y)return dark;
        return white;
      }
      case 'tk':case 'eg':
        if(Math.hypot(1.5*(x+.08),y)<.313&&Math.hypot(1.5*x,y)>.244)return white;
        return Math.hypot(1.5*(x-.17),y)<.072+.026*Math.cos(5*Math.atan2(y,1.5*(x-.17)))?white:red;
      case 'fr':return band(blue,white,red,u);
      default:return white;
    }
  }

  const insignia=new Map();
  function swatch(nation){
    // Offline inspection has no faction manifest. Share its painted swatches
    // between actors, while each cloth owns a disposable texture.
    if(insignia.has(nation))return insignia.get(nation);
    const W=384,H=240,canvas=document.createElement('canvas');
    canvas.width=W;canvas.height=H;
    const ctx=canvas.getContext('2d'),image=ctx.createImageData(W,H),data=image.data;
    for(let j=0;j<H;j++)for(let i=0;i<W;i++){
      const color=colour(nation,(i+.5)/W,(j+.5)/H),k=(j*W+i)*4;
      data[k]=color>>16;data[k+1]=(color>>8)&255;data[k+2]=color&255;data[k+3]=255;
    }
    ctx.putImageData(image,0,0);insignia.set(nation,canvas);
    return canvas;
  }
  // The campaign's owner, not the uniform template, chooses the flag.
  // The worldwide scenario uses different country codes for three existing flags.
  const flagAliases={chi:'qin',mhr:'mrt',bur:'brm'};
  function flagCode(f){
    if(f?.flag!=='others')return f?.flag;
    return flagAliases[f.id?.split('.').at(-1)]||null;
  }
  function flagPath(f){
    if(f?.flagImage)return 'extensions/'+f.flagImage.slice('rewrite/'.length);
    const code=flagCode(f);
    return code?'ui/image_flag_hd/'+code+'1.png':null;
  }
  function standardTexture(T,source){
    const {faction,nation}=typeof source==='string'?{nation:source}:source;
    const path=flagPath(faction);
    const api=typeof battlefield!=='undefined'?battlefield.api:null;
    const image=path&&api?api.image(path):null;
    let silk;
    const regional=!faction&&window.GloryRegionalFlags?.[window.GloryAsia?.cities[nation]?.flag];
    if(regional){
      silk=new T.TextureLoader().load(regional,()=>window.dispatchEvent(new Event('standardready')));
    }else if(!faction)silk=new T.Texture(swatch(nation));
    else if(image?.complete&&image.naturalWidth)silk=new T.Texture(image);
    else{
      // WebGL2 fixes texture dimensions on first upload. Keep the same
      // canvas backing store if the country's large image arrives late.
      const canvas=document.createElement('canvas');
      canvas.width=384;canvas.height=240;
      silk=new T.CanvasTexture(canvas);
      const ctx=canvas.getContext('2d');
      function paint(img,x,y,w,h){
        ctx.clearRect(0,0,384,240);
        ctx.drawImage(img,x,y,w,h,0,0,384,240);
        silk.needsUpdate=true;
        api?.requestFrame?.();
      }
      // Reuse the owner's 2D map flag if the high resolution one is absent.
      // A mod with no assigned flag leaves its pole bare.
      const icon=faction.flag+'1.png',atlases=api?.manifest?.atlases;
      if(!faction.flagImage&&faction.flag)for(const name of ['buildings_hd','buildings']){
        const part=atlases?.[name]?.[icon];
        if(!part)continue;
        const sheet=api.image('images/'+name+'.png');
        if(sheet.complete&&sheet.naturalWidth){
          paint(sheet,+part.x,+part.y,+part.w,+part.h);
          break;
        }
      }
      if(image&&!image.complete){
        const ready=()=>paint(image,0,0,image.naturalWidth,image.naturalHeight);
        image.addEventListener('load',ready,{once:true});
        silk.addEventListener('dispose',()=>image.removeEventListener('load',ready));
      }
    }
    silk.flipY=false;silk.colorSpace=T.SRGBColorSpace;silk.generateMipmaps=true;
    silk.minFilter=T.LinearMipmapLinearFilter;silk.magFilter=T.LinearFilter;silk.needsUpdate=true;
    return silk;
  }
  function standard(T,group,nation){
    const staff=new T.Group();group.add(staff);
    const gold=new T.MeshPhongMaterial({color:0xe7b245,shininess:54});
    const walnut=new T.MeshLambertMaterial({color:0x6d3825});
    function shaft(material,r,R,y,h,n=8){
      const m=new T.Mesh(new T.CylinderGeometry(r,R,h,n),material);
      m.position.y=y+h/2;m.castShadow=true;staff.add(m);
    }
    shaft(walnut,.84,1.08,-31,110);
    for(const y of [-31,-6,5,47,76])shaft(gold,1.22,1.22,y,2.4);
    shaft(gold,2.36,.79,78.4,2.3,5);
    shaft(gold,0,2.36,80.7,6.2,5);
    const silk=standardTexture(T,nation);
    const w=28,h=9,g=new T.PlaneGeometry(1,1,w,h);
    const positions=g.attributes.position.setUsage(T.DynamicDrawUsage);
    g.boundingSphere=new T.Sphere(new T.Vector3(-6,57,21),38);
    // PlaneGeometry's first row is the top, DataTexture's is the bottom.
    for(let i=0;i<g.attributes.uv.count;i++)
      g.attributes.uv.setY(i,1-g.attributes.uv.getY(i));
    const material=new T.MeshLambertMaterial({map:silk,side:T.DoubleSide});
    material.addEventListener('dispose',()=>silk.dispose());
    const cloth=new T.Mesh(g,material);
    cloth.castShadow=cloth.receiveShadow=true;staff.add(cloth);
    const hand=new T.Vector3();
    const shaftAxis=new T.Vector3();
    return (a,time,walk,ready,cover,fall)=>{
      const wave=Math.sin(time*2.31);
      const tilt=.035+walk*.13+.022*wave-.063*ready;
      // Keep the pole inside the animated closed hand at every stride.
      staff.position.copy(hand.fromArray(a.parts.hand1.o));
      const down=ease(fall/.85);
      staff.rotation.set((.025+.02*wave)*(1-down),0,(tilt-.49*cover)*(1-down)-1.5*down);
      // As the colour-bearer ducks, let the shaft slide through his grip
      // until the ferrule rests just clear of the pavement.
      shaftAxis.set(0,1,0).applyQuaternion(staff.quaternion);
      const slide=clamp((31+(1.42-staff.position.y)/shaftAxis.y)/31);
      staff.position.addScaledVector(shaftAxis,31*slide);
      for(let i=0;i<=w;i++){
        const u=i/w,phase=time*4-u*8.84;
        const flutter=Math.sin(phase)+.29*Math.sin(phase*2.36+time*.8);
        for(let j=0;j<=h;j++){
          const v=j/h,k=3*(j*(w+1)+i);
          const grid=positions.array;
          grid[k]=u*(-11-6.4*walk+6*flutter+2.5*Math.cos(phase-v*1.6));
          grid[k+1]=76-27.5*v-u*(5.2-2.35*wave-1.52*flutter)+u*u*v*1.25*Math.sin(phase);
          grid[k+2]=.51+u*(41-1.36*flutter-walk*3.5)+1.1*u*u*v;
        }
      }
      positions.needsUpdate=true;g.computeVertexNormals();
    };
  }

  // The flash stays on the barrel. Once emitted, the powder cloud no
  // longer follows the stock as the man recoils and lowers his weapon.
  function powder(T,group,index){
    const glow=new T.Group(),smoke=new T.Group();
    group.add(glow,smoke);
    for(const [size,color] of [[1,0xffbd44],[.47,0xfff4c4]]){
      const m=new T.Mesh(new T.ConeGeometry(3.65*size,21*size,7),
        new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
      m.rotation.z=-Math.PI/2;m.position.x=10*size;glow.add(m);
    }
    const haze=new T.IcosahedronGeometry(1,2);
    for(let i=0;i<5;i++)smoke.add(new T.Mesh(haze,new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{density:{value:0}},
      vertexShader:`
        varying vec3 n;
        void main(){
          n=normalMatrix*normal;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec3 n;
        uniform float density;
        void main(){
          float thickness=pow(max(0.,normalize(n).z),2.8);
          gl_FragColor=vec4(vec3(.82,.78,.70)+n.y*.11,thickness*density);
          #include <colorspace_fragment>
        }`
    })));

    const right=new T.Vector3(1,0,0),direction=new T.Vector3();
    return (a,t,origin)=>{
      glow.visible=t>=0&&t<.118;
      smoke.visible=t>=0&&t<1.41;
      if(smoke.visible){
        smoke.position.copy(origin);
        if(glow.visible){
          glow.position.copy(a.muzzle);
          glow.quaternion.setFromUnitVectors(right,direction.fromArray(a.parts.gun.u));
          const f=Math.min(1,(.118-t)*13);
          glow.scale.set(.6+.7*f,.85+f,.85+f);
          for(const m of glow.children)m.material.opacity=f;
        }
        for(let i=0;i<smoke.children.length;i++){
          const m=smoke.children[i],phase=i*2.4+index;
          const s=1-Math.exp(-3.1*t),r=(3.9+14*s)*(1+i*.08);
          m.scale.set(r*1.24,r,r*.97);
          m.position.set((14+i*7.1)*s,11*t*t+Math.sin(phase)*s*8,s*10*Math.cos(phase)+t*7);
          m.material.uniforms.density.value=.57*(1-ease((t-.014)/(1.38-i*.09)));
        }
      }

    };
  }

  function WatchFoot(T,{nation='fr',faction,role='soldier',index=0}={}){
    const root=new T.Group(),group=new T.Group();
    group.rotation.y=-Math.PI/2;group.scale.setScalar(scale);root.add(group);
    const officer=role==='officer',flag=role==='flag';
    const team=GloryFoot.build(T,1,uniform[window.GloryAsia?.cities[nation]?.uniform||nation]??2,1,officer?'command':false);
    const a=team.actors[0];group.add(team.mesh);
    const banner=flag?standard(T,group,{nation,faction}):null;
    const volley=!flag&&!officer?powder(T,group,index):null;
    const level=()=>0;
    const side=index%2?1:-1;
    const smokePoint=new T.Vector3();
    let previous,shotKey;
    function update({time=0,walk=0,travel=0,ready=0,aim=0,kneel=0,fire=-1,
      hit=-1,fall=0,cover=0,brace=0,blast=false}={}){
      fall=clamp(fall);
      const shock=hit<0||fall>0?0:ease(hit/.093)*(1-ease((hit-.093)/.28));
      const buckle=hit<0||fall>0?0:ease(hit/.26)*(1-ease((hit-.26)/.54));
      const recover=hit<0||fall>0?0:ease((hit-.29)/.16)*(1-ease((hit-.45)/.33));
      // Build a fresh pre-impact pose from the inputs, including when the
      // timeline jumps backwards. At rest later aim orders cannot move a body.
      const live=1-ease(fall/.7);
      const duck=clamp(cover)*live,move=walk*live;
      const kick=volley&&fire>=0&&fire<.34?1-ease((fire-.055)/.285):0;
      const recoil=kick*live+1.62*shock-.29*recover;
      const firing=volley?Math.max(aim,kick)*live*(1-duck)*(1-.82*buckle):0;
      const order=officer?clamp(.25*ready+.75*aim)*live*(1-duck)*(1-buckle):0;
      const crouch=Math.max(volley?kneel*live:0,buckle*.49);
      const mount=flag?0:(officer?.14:1)*ready*live;
      const lock=volley?clamp(brace)*live*(1-firing)*(1-duck)*(1-buckle):0;
      const phase=move?tau*travel/(GloryFoot.stride*scale)+index*.33:0;
      const params={walk:move,ready:mount,crouch,aim:firing,recoil,order,load:0,fall:0,
        cover:duck,brace:lock,groundArms:lock*crouch,present:buckle*.84,facing:side*(.15*shock+.1*buckle)};
      // Solve a separate firing pose for the smoke origin. Its position must
      // not depend on whether the first rendered frame was before the shot.
      let recalc=false;
      if(volley&&fire>=0&&fire<1.41){
        const key=ready+','+kneel;
        if(key!==shotKey){
          shotKey=key;a.phase=0;
          GloryFoot.pose(team,a,[0,0,0],{walk:0,ready,crouch:kneel,aim:1,recoil:1,load:0,fall:0});
          smokePoint.copy(a.muzzle);
          recalc=true;
        }
      }
      if(recalc||!previous||phase!==a.phase||fall!==previous.progress||blast!==previous.blast||
         Object.keys(params).some(k=>params[k]!==previous[k])){
        a.phase=phase;
        previous={...params,progress:fall,blast};
        GloryFoot.pose(team,a,[-3.4*shock-2.3*buckle,0,side*2*buckle],params);
        if(fall>0){
          const path={base:GloryFoot.snapshot(a),dir:[-.985,0,side*.1726],spin:side*.68,
            force:blast?16:6.2,blast};
          GloryFoot.collapse(team,a,path,fall,level);
        }
        if(flag)team.hide(a.parts.gun);
        team.commit();
      }
      if(banner)banner(a,time,move,mount,duck,fall);
      if(volley)volley(a,fire,smokePoint);
    }
    update();
    return {root,update};
  }
  WatchFoot.powder=powder;
  WatchFoot.flagCode=flagCode;
  WatchFoot.flagPath=flagPath;
  WatchFoot.standardTexture=standardTexture;
  return WatchFoot;
})();
