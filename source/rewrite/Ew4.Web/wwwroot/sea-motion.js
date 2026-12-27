'use strict';
// Keep swells on the existing sea plane so ports, hulls, wakes, fog, shadows
// and the supply tint retain their normal order. The land mesh never moves.
window.GlorySea=(()=>{
  // The colour mask includes every lake and river. Start in open water near
  // navigable cells, then feather the effect into shallows along wet pixels
  // only. Store distance to shore (R) and exposure to open water (G).
  function mask(w,h,left,top,sample,wet,coast,active,cells){
    const water=active.filter(({i})=>cells[i]?.sea);
    if(!water.length)return null;
    const cols=w/2,rows=h/2,step=sample*2;
    // The atlas dimensions are multiples of four.
    const data=new Uint8Array(cols*rows*2);
    // Downsample with a dry bank at depth zero to avoid staircase breakers.
    const stride=cols*2;
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
      const k=2*(x+y*w),i=2*(x+y*cols);
      data[i]=Math.min(255,Math.round(2*sample*(wet[k]*coast[k]+wet[k+1]*coast[k+1]+
        wet[k+w]*coast[k+w]+wet[k+w+1]*coast[k+w+1])));
    }
    // Use one wet seed per hex. Disconnected ponds must not pick up waves
    // just because they lie inside the same hex as a harbour.
    for(const {p} of water){
      const cx=p.x-left,cz=p.y-top,r=19;
      const x0=Math.max(0,Math.floor((cx-r)/step)),x1=Math.min(cols,Math.ceil((cx+r)/step));
      const y0=Math.max(0,Math.floor((cz-r)/step)),y1=Math.min(rows,Math.ceil((cz+r)/step));
      let seed=-1,best=r*r;
      for(let y=y0;y<y1;y++){
        const z=(y+.5)*step-cz;
        for(let x=x0;x<x1;x++){
          const u=(x+.5)*step-cx,ds=z*z+u*u;
          if(ds>=best)continue;
          const i=2*(x+y*cols);
          if(data[i]>=40){seed=i+1;best=ds;}
        }
      }
      if(seed>=0)data[seed]=255;
    }
    // Water can round a headland but loses exposure quickly in a narrow
    // river mouth. Use the atlas's forward/backward chamfer convention.
    const deep=Math.round(255*step/85),shallow=Math.round(255*step/23);
    for(const dir of [1,-1]){
      let i=dir>0?0:data.length-2;
      for(let y=0;y<rows;y++)for(let x=0;x<cols;x++,i+=2*dir){
        if(data[i]<4||data[i+1]===255)continue;
        const decay=data[i]<44?shallow:deep;
        const u=i+1-dir*2,v=i+1-dir*stride;
        const near=Math.max(x?data[u]:0,y?data[v]:0);
        const corner=Math.max(y&&x?data[v-dir*2]:0,y&&x<cols-1?data[v+dir*2]:0);
        data[i+1]=Math.max(data[i+1],near-decay,corner-Math.round(decay*1.414));
      }
    }
    return {cols,rows,data,width:w*sample,height:h*sample,water,left,top,step};
  }

  // Use the exposed masonry at sea level for breaking, spray and ebb.
  // Edits to quays, urban blocks and batteries can overlap, in any order.
  // Preserve the exposure channel: it is also used to site later batteries.
  function shoreline(ocean,tex){
    const {left,top,step,cols,rows,data}=ocean;
    const saved=new Map();
    let previous=new Map();
    function stamp(line){
      const pixels=[];
      const xs=line.map(p=>p[0]),zs=line.map(p=>p[1]);
      // Outside the last breaker the shader only uses open-water exposure.
      const margin=20+step;
      const x0=Math.max(0,Math.floor((Math.min(...xs)-margin-left)/step));
      const x1=Math.min(cols,Math.ceil((Math.max(...xs)+margin-left)/step));
      const y0=Math.max(0,Math.floor((Math.min(...zs)-margin-top)/step));
      const y1=Math.min(rows,Math.ceil((Math.max(...zs)+margin-top)/step));
      const edges=line.map(([x,z],i)=>{
        const [u,v]=line[(i+1)%line.length],dx=u-x,dz=v-z;
        return {x,z,v,dx,dz,inv:1/(dx*dx+dz*dz||1)};
      });
      for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++){
        const k=2*(j*cols+i);
        if(!data[k]||!data[k+1])continue;
        const x=left+(i+.5)*step,z=top+(j+.5)*step;
        let inside=false,best=margin*margin;
        for(const e of edges){
          const a=x-e.x,b=z-e.z;
          if((z<e.z)!==(z<e.v)&&a<b*e.dx/e.dz)inside=!inside;
          const t=Math.min(1,Math.max(0,(a*e.dx+b*e.dz)*e.inv));
          best=Math.min(best,(a-t*e.dx)**2+(b-t*e.dz)**2);
        }
        if(!inside&&best>=margin*margin)continue;
        const depth=inside?0:Math.round(8*Math.sqrt(best));
        if(depth>=data[k])continue;
        pixels.push(k,depth);
      }
      return Uint32Array.from(pixels);
    }
    return (keeps,shores=[],plots=[])=>{
      const shapes=new Map();
      const add=line=>{if(line.length>=3)shapes.set(JSON.stringify(line),line);};
      for(const s of shores.values())s.waterline?.forEach(add);
      for(const p of plots.values())p.program?.waterTown?.waterline?.forEach(add);
      for(const m of keeps.values()){
        const wall=m.userData.bastion;
        wall?.links?.forEach(add);
        for(const arc of wall?.waterline||[]){
          // Only the battery apron extends back to the pivot. Do not
          // bridge a harbour entrance or a water town's two banks.
          const [x,z]=arc[0],[u,v]=arc.at(-1);
          add(x===u&&z===v?arc:[...arc,[m.position.x,m.position.z]]);
        }
      }
      if(previous.size===shapes.size&&[...shapes.keys()].every(k=>previous.has(k)))return;
      // Rasterize changed contours against the pristine beach. Cache
      // independent stamps so removing one never leaves a phantom shore.
      for(const [i,d] of saved)data[i]=d;
      saved.clear();
      for(const [key,line] of shapes)shapes.set(key,previous.get(key)??stamp(line));
      for(const pixels of shapes.values())for(let j=0;j<pixels.length;j+=2){
        const k=pixels[j],depth=pixels[j+1];
        if(depth>=data[k])continue;
        if(!saved.has(k))saved.set(k,data[k]);
        data[k]=depth;
      }
      previous=shapes;
      tex.needsUpdate=true;
    };
  }

  // Reuse the atlas grain for three differently oriented scales of wind.
  // The animated coordinates are attached to the board, not the camera.
  const breaker={rate:.289,start:17.4,travel:21.8};
  const fragment=`
    vec2 surfacePos=vec2(localPoint.x,-localPoint.y);
    vec2 depth=texture2D(coastalWater,.5+surfacePos*seaSize).rg;
    float d=depth.r*31.875;
    float tide=seaTime.x;
    float visibility=seaTime.y*smoothstep(.0,.55,depth.g)*smoothstep(.0,1.2,d);
    float nearDetail=seaTime.z;
    vec2 q=surfacePos*mat2(.979,-.204,.204,.979);
    float wind=texture2D(etch,(q+vec2(-1.44,.96)*tide)/794.).g-.5;
    vec2 chop=vec2(q.x*.47,q.y*1.43+wind*3.3)+vec2(-.52,1.78)*tide;
    float swell=texture2D(etch,chop/182.).g-.5;
    float catspaw=texture2D(etch,(vec2(q.x*.51,q.y*2.21-q.x*.23)+vec2(.83,1.56)*tide)/94.).g-.5;
    float rise=.5+.5*sin(q.y*.81+tide*1.25+wind*6.+swell*3.2);
    float curl=.5+.5*sin(q.y*2.14-q.x*.17+tide*2.36+wind*8.+catspaw*5.);
    float crest=smoothstep(.54,.82,rise*.39+curl*.19+swell*.81+catspaw*.49);
    float sparkle=smoothstep(.52,.89,curl*.44+catspaw*1.19+swell*.42);
    float shimmer=(.029*crest+.068*sparkle)*(.43+.57*nearDetail);
    vec3 litWater=diffuseColor.rgb*(1.+visibility*(.42*swell+.184*(rise-.5)+.085*wind));
    litWater+=visibility*vec3(.63,.89,.94)*shimmer;
    // A front starts out on the shelf, breaks, then runs back down the
    // beach. Distances follow the coast on either side of an island. Offset
    // the arrival by headland, so the breaking line travels along the bay.
    if(d<20.&&visibility>.0){
      vec3 weather=texture2D(etch,(surfacePos+vec2(.52,-.45)*tide)/2460.).rgb;
      vec3 flecks=texture2D(etch,(q+vec2(-.27,.65)*tide)/207.).rgb;
      float phase=fract(tide*${breaker.rate}+dot(q,vec2(.0024,-.0017))+.61*weather.g+.078*wind);
      float strength=smoothstep(.25,.68,weather.g+.42*wind);
      float front=${breaker.start}-${breaker.travel}*phase+.73*wind+.62*swell;
      float distanceOut=d-front+1.5*(flecks.g-.5)+.75*catspaw;
      float riseIn=smoothstep(.0,.22,phase)*(1.-smoothstep(.90,1.,phase));
      float breakIn=smoothstep(.12,.66,phase);
      float reverse=smoothstep(.70,1.,phase);
      float spread=.74+1.18*breakIn;
      float lace=smoothstep(.16,.68,flecks.r+.82*(flecks.g-.5)+.43*catspaw);
      float lip=1.-smoothstep(.11,spread,abs(distanceOut));
      float fringe=smoothstep(-.2,1.,distanceOut)*(1.-smoothstep(1.,3.6+spread,distanceOut));
      float crestFoam=lip*(.15+.73*breakIn)*(.09+.91*lace);
      float wakeFoam=fringe*breakIn*lace*lace*.44;
      float impact=smoothstep(.51,.74,phase)*(1.-smoothstep(.79,1.,phase));
      float ebb=d-1.1-6.4*reverse+2.46*(flecks.g-.5);
      float spray=(1.-smoothstep(.1,3.35,abs(ebb)))*impact*lace;
      float curlOff=smoothstep(.17,.61,.5+1.45*wind+.58*swell+weather.b-.5);
      float surf=riseIn*visibility*smoothstep(.1,.38,depth.g)*(1.-smoothstep(15.,20.,d))*
        (.36+.64*strength)*(.8+.2*nearDetail)*(.25+.75*curlOff);
      float sprayWhite=min(.94,crestFoam+wakeFoam+spray*.85);
      // Emerald face, small shadow in front of the crest and streaks of
      // bubbly white water behind it, all shaded by ships and harbours.
      float trough=1.-smoothstep(.2,2.8,abs(distanceOut+1.65));
      litWater*=1.-surf*.26*trough;
      litWater+=surf*vec3(.025,.092,.092)*(lip+fringe*.81);
      litWater=mix(litWater,vec3(.84,.95,.96),surf*sprayWhite);
    }
    diffuseColor.rgb=litWater;
  `;

  // Read the same repeating green noise as the surface shader. A point
  // is fixed to the mooring, so camera movement cannot reset a wave.
  function sampler(T,ocean,x,z){
    const {width,height,left,top,step,data,cols,rows}=ocean;
    const X=x-left-width/2,Z=z-top-height/2;
    const u=.979*X-.204*Z,v=.204*X+.979*Z;
    const index=2*(Math.max(0,Math.min(rows-1,Math.floor((z-top)/step)))*cols+
      Math.max(0,Math.min(cols-1,Math.floor((x-left)/step))));
    const grain=GloryAtlas.grainMap(T).image,n=grain.width,mask=n-1;
    const read=(i,j)=>grain.data[4*((j&mask)*n+(i&mask))+1]/255;
    function green(x,z){
      const a=x*n-.5,b=z*n-.5,i=Math.floor(a),j=Math.floor(b),s=a-i,t=b-j;
      return (read(i,j)*(1-s)+read(i+1,j)*s)*(1-t)+(read(i,j+1)*(1-s)+read(i+1,j+1)*s)*t;
    }
    return t=>{
      const d=data[index]/8;
      const wind=green((u-1.44*t)/794,(v+.96*t)/794)-.5;
      const weather=green((X+.52*t)/2460,(Z-.45*t)/2460);
      const phase=t*breaker.rate+u*.0024-v*.0017+.61*weather+.078*wind;
      const arrival=phase+(Math.min(d,breaker.start)-breaker.start)/breaker.travel;
      const crest=Math.cos(2*Math.PI*arrival);
      const chop=Math.sin(.81*v+1.25*t+6*wind);
      const offshore=Math.min(1,Math.max(0,(d-12)/8));
      return (.76+.24*data[index+1]/255)*((.77-.52*offshore)*crest+(.23+.52*offshore)*chop);
    };
  }

  // The contact patch stays on the surface while the hull heels above
  // it. A moored boat disturbs the water along its sides, without a wake.
  function contact(T,geo){
    geo.computeBoundingBox();
    const size=geo.boundingBox.getSize(new T.Vector3());
    const level=new T.Vector4();
    const mat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{level:{value:level}},
      vertexShader:`varying vec2 at;
        void main(){
          at=(uv-.5)*3.4;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`varying vec2 at;
        uniform vec4 level;
        void main(){
          float t=level.x;
          float y=level.y+at.x*level.z+at.y*level.w;
          float r=length(at*vec2(1.09,1.19))+.35*y;
          float glint=sin(11.*at.y+t*2.7)+.48*cos(24.*at.y-3.4*t);
          float edge=abs(r-1.01-.059*glint-.08*sin(4.*at.y+2.*t));
          float gleam=(1.-smoothstep(.012,.093,edge))*smoothstep(-.68,.71,glint);
          float shadow=1.-smoothstep(.56,1.31,r);
          gl_FragColor=vec4(mix(vec3(.024,.092,.13),vec3(.78,.9,.94),gleam),
                             .29*shadow+.24*gleam);
        }`
    });
    const patch=new T.Mesh(new T.PlaneGeometry(size.x*1.7,size.z*1.7),mat);
    patch.rotation.x=-Math.PI/2;patch.position.y=.042;
    patch.visible=false;
    return {patch,level};
  }

  // Orient each hull around its own waterline. Its local +Z is the bow;
  // the quay, the steps and the landward end of the painter stay put.
  function mooring(T,ocean,model,spec,cell){
    const {positions,colors,pivot,forward,sea,tie,berth=pivot}=spec;
    const yaw=Math.atan2(forward[0],forward[2]),up=new T.Vector3(0,1,0);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.translate(-pivot[0],-pivot[1],-pivot[2]);geo.rotateY(-yaw);geo.computeVertexNormals();
    const root=new T.Group(),hull=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    root.name=sea?'harbour-launch':'canal-skiff';
    root.userData.cell=cell;
    root.position.fromArray(berth).applyMatrix4(model.matrix);
    root.rotation.y=model.rotation.y+yaw;root.scale.copy(model.scale);
    hull.receiveShadow=true;root.add(hull);
    let rig;
    if(tie){
      const local=(point,origin)=>new T.Vector3().fromArray(point).sub(new T.Vector3(...origin)).applyAxisAngle(up,-yaw);
      const bow=local(tie[0],pivot),pin=local(tie[1],berth),delta=new T.Vector3();
      const rope=new T.Mesh(new T.CylinderGeometry(.065,.065,1,5),new T.MeshLambertMaterial({color:0x463b31}));
      root.add(rope);
      rig=()=>{
        delta.copy(bow).applyQuaternion(hull.quaternion).add(hull.position).sub(pin);
        rope.position.copy(pin).addScaledVector(delta,.5);
        rope.scale.y=delta.length();
        rope.quaternion.setFromUnitVectors(up,delta.normalize());
      };
    }
    const {patch,level}=contact(T,geo);
    root.add(patch);
    const {x,z}=root.position,a=root.rotation.y,s=Math.sin(a),c=Math.cos(a);
    const probe=(u,v)=>sampler(T,ocean,x+s*v+c*u,z+c*v-s*u);
    const exposed=sea&&ocean;
    const samples=exposed?[probe(0,0),probe(0,2.8),probe(0,-2.8),probe(1,0),probe(-1,0)]:null;
    const phase=.21*x+.34*z;
    function pose(t,gain){
      const run=phase+t*1.68,eddy=.49*phase+2.41*t;
      if(samples){
        const [centre,bow,stern,right,left]=samples;
        const mid=centre(t),front=bow(t),rear=stern(t);
        hull.position.y=gain*(.19*mid+.035*(front+rear));
        hull.rotation.x=gain*(.025*(rear-front)+.019*Math.sin(run));
        hull.rotation.z=gain*(.025*(right(t)-left(t))+.049*Math.sin(eddy));
      }else{
        // Sheltered canals carry a much smaller reflected swell.
        hull.position.y=gain*(.078*Math.sin(run)+.031*Math.cos(eddy));
        hull.rotation.x=gain*(.026*Math.cos(run)-.012*Math.sin(eddy));
        hull.rotation.z=gain*(.033*Math.sin(eddy+.65)+.011*Math.cos(run-.7));
      }
      patch.visible=gain>0;
      level.set(t+phase,hull.position.y,hull.rotation.z,3*hull.rotation.x);
      rig?.();
    }
    pose(0,0);
    return {root,pose,active:false};
  }

  function shaderTexture(T,material,ocean,clock){
    const {cols,rows,data,width,height}=ocean;
    const tex=new T.DataTexture(data,cols,rows,T.RGFormat);
    tex.minFilter=tex.magFilter=T.LinearFilter;
    tex.needsUpdate=true;
    const size=new T.Vector2(1/width,1/height);
    const base=material.onBeforeCompile,key=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>key+'.waves';
    material.onBeforeCompile=(shader,renderer)=>{
      base.call(material,shader,renderer);
      // Older contexts expose the same two-byte texture as luminance/alpha.
      const modern=renderer.capabilities.isWebGL2;
      tex.format=modern?T.RGFormat:T.LuminanceAlphaFormat;
      const waves=modern?fragment:fragment.replace(').rg;',').ra;');
      shader.uniforms.coastalWater={value:tex};
      shader.uniforms.seaTime={value:clock};
      shader.uniforms.seaSize={value:size};
      shader.fragmentShader='uniform sampler2D coastalWater; uniform vec3 seaTime; uniform vec2 seaSize;\n'+
        shader.fragmentShader.replace('#include <emissivemap_fragment>',waves+'\n#include <emissivemap_fragment>');
    };
    return tex;
  }
  function attach(T,material,ocean){
    const clock=new T.Vector3(),water=ocean?.water||[],boats=new Map();
    const tex=ocean&&shaderTexture(T,material,ocean,clock);
    function moor(list,model,cell,meshes){
      if(!list.length)return;
      model.updateMatrix();
      for(const spec of list){
        const boat=mooring(T,ocean,model,spec,cell);
        boats.set(boat.root,boat);meshes.push(boat.root);
      }
      list.length=0;
    }
    let timer=0,last=-Infinity;
    function cancel(){if(timer)clearTimeout(timer);timer=0;}
    function update(rect,time,zoom,allow,render){
      const x0=rect.left-64,z0=rect.top-64,x1=rect.left+rect.width+64,z1=rect.top+rect.height+64;
      // Use the water's existing wake-up, including on maps with only
      // inland canals. Skip hidden craft and return to rest at map scale.
      let moving=false,settled=false;
      const gain=allow?Math.min(1,Math.max(0,(zoom-.85)/1.25)):0;
      for(const boat of boats.values()){
        const {x,z}=boat.root.position;
        if(gain&&x>=x0&&x<=x1&&z>=z0&&z<=z1){
          boat.pose(time*.001,gain);boat.active=moving=true;
        }else if(boat.active){
          boat.pose(0,0);boat.active=false;settled=true;
        }
      }
      if(!moving&&(!allow||zoom<=.35||!water.some(({p})=>p.x>=x0&&p.x<=x1&&p.y>=z0&&p.y<=z1))){
        cancel();
        const dirty=clock.y!==0;
        clock.y=0;
        return dirty||settled;
      }
      const interval=zoom>=2?54:zoom>=.97?76:112;
      // The gameplay loop can be asleep when the camera is still. Only wake
      // the renderer if the ocean is visible, without recomputing shadows.
      const dirty=!clock.y||time-last>=interval-1||time<last;
      if(dirty){
        last=time;
        cancel();
      }
      clock.set(time*.001,Math.min(1,(zoom-.35)*1.6),Math.min(1,Math.max(0,(zoom-.69)*.65)));
      if(!timer)timer=setTimeout(()=>{timer=0;render();},Math.max(1,interval-(time-last)-6));
      return dirty||settled;
    }
    function dispose(){cancel();boats.clear();tex?.dispose();}
    return {update,moor,forget:mesh=>boats.delete(mesh),breakwaters:ocean?shoreline(ocean,tex):()=>{},dispose};
  }
  return {mask,attach};
})();
