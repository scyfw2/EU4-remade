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
    return {cols,rows,data,width:w*sample,height:h*sample,water};
  }

  // Reuse the atlas grain for three differently oriented scales of wind.
  // The animated coordinates are attached to the board, not the camera.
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
      float phase=fract(tide*.289+dot(q,vec2(.0024,-.0017))+.61*weather.g+.078*wind);
      float strength=smoothstep(.25,.68,weather.g+.42*wind);
      float front=17.4-21.8*phase+.73*wind+.62*swell;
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

  function attach(T,material,ocean){
    if(!ocean)return {update:()=>false,dispose(){}};
    const {cols,rows,data,width,height,water}=ocean;
    const tex=new T.DataTexture(data,cols,rows,T.RGFormat);
    tex.minFilter=tex.magFilter=T.LinearFilter;
    tex.needsUpdate=true;
    const clock=new T.Vector3(),size=new T.Vector2(1/width,1/height);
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
    let timer=0,last=-Infinity;
    function cancel(){if(timer)clearTimeout(timer);timer=0;}
    function update(rect,time,zoom,allow,render){
      const x0=rect.left-64,z0=rect.top-64,x1=rect.left+rect.width+64,z1=rect.top+rect.height+64;
      if(!allow||zoom<=.35||!water.some(({p})=>p.x>=x0&&p.x<=x1&&p.y>=z0&&p.y<=z1)){
        cancel();
        const dirty=clock.y!==0;
        clock.y=0;
        return dirty;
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
      return dirty;
    }
    function dispose(){cancel();tex.dispose();}
    return {update,dispose};
  }
  return {mask,attach};
})();
