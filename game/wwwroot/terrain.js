'use strict';
// Local axes are East (+X), altitude (+Y) and South (+Z). One grid step is 64 by 54.
window.GloryTerrain=(()=>{
  const T=THREE, B=Ew4Battlefield;
  // Camera bounds use the same offset hex coordinates for stock campaigns,
  // editor crops and full conquests. Keep textures near the size of Europe
  // even on world maps. All public coordinates and distances remain unscaled.
  function bounds(st){
    const b=st.cameraBounds??{left:-32,top:-54,width:st.width*64+32,height:st.height*54+18};
    const area=(b.width+24)*(b.height+24);
    const compact=area<=3200000&&Math.max(b.width,b.height)<3000;
    const sample=Math.max(1,Math.ceil(Math.sqrt(area/21000000)),Math.ceil(Math.max(b.width,b.height)/8000));
    const step=compact?4:8*sample;
    const left=Math.floor((b.left-12)/step)*step,top=Math.floor((b.top-12)/step)*step;
    return {left,top,W:Math.ceil((b.left+b.width+12-left)/step)*step,
      H:Math.ceil((b.top+b.height+12-top)/step)*step,step,sample};
  }
  // Corrections to closely related stock inks, keyed by RGB, not by
  // which faction happens to own a cell. Never split an alliance colour.
  const accents={
    '0,0,0':[-4,-3,-1],       // Prussian graphite
    '55,0,102':[5,3,10],      // Austrian violet
    '195,155,255':[2,1,5],    // imperial lilac
    '153,204,255':[-6,5,12],  // Swedish blue
    '153,255,153':[1,7,-3],   // Dutch mint
    '0,255,0':[-4,-7,6],      // Polish green
    '102,255,0':[-3,2,-8],    // Swiss lime
    '204,255,51':[-6,8,-6],   // Neapolitan yellow-green
    '255,255,0':[3,-4,-2],    // British yellow
    '200,150,0':[-2,-6,-3],   // Ottoman ochre
    '255,0,102':[1,2,8],      // Danish rose
    '1,51,102':[0,10,6],      // Moroccan slate
    '0,0,102':[-4,-2,7]       // Tunisian indigo
  };
  function landInk(value,mode){
    const rgba=Ew4MapSurface.rgba(value),alpha=rgba.pop();
    if(!alpha)return 'transparent';
    // 2D prints on the grey map_pt texture. Invert the grass and daylight
    // contributions once per colour, keeping local relief, lighting and grain.
    const paper=[156,154,153],grass=[131,134,92],gain=[.93,.95,.96];
    const stock=mode!=='camp'&&alpha===40;
    const shift=stock?accents[rgba.join(',')]:null;
    const ink=stock?.19:alpha/255;
    // Fade the neutral base with low-alpha custom colours as well.
    const base=Math.min(alpha/40,1)*(1-ink),opacity=ink+.60*base;
    const rgb=rgba.map((channel,k)=>{
      const target=(paper[k]*base+channel*ink+(shift?.[k]||0))/gain[k];
      return Math.round((target-grass[k]*.40*base)/opacity);
    });
    return 'rgba('+[...rgb,opacity].join(',')+')';
  }
  function build(state,tiles){
    const {left,top,W,H,step,sample}=bounds(state),cols=W/step,rows=H/step;
    const tw=W/sample,th=H/sample;
    const cx=left+W/2,cz=top+H/2,wide=step>=8;
    const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
    const rand=n=>{n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);return ((n^(n>>>16))>>>0)/4294967296;};
    const stamp=()=>{const c=document.createElement('canvas');c.width=tw;c.height=th;return c.getContext('2d',{willReadFrequently:true});};
    const side=id=>id?.split('.').at(-1);
    function combine(parts,mode='stone',paintOnly=false){
      let count=0;
      for(const part of parts)part.traverse(m=>{
        if(m.isMesh)count+=m.geometry.index?.count??m.geometry.attributes.position.count;
      });
      const a=new Float32Array(count*3),b=new Float32Array(count*3),c=new Float32Array(count*3);
      const pos=new T.Vector3(),no=new T.Vector3(),nm=new T.Matrix3();
      let off=0;
      for(const part of parts){
        const from=off;
        part.updateMatrixWorld(true);
        part.traverse(mesh=>{
          if(!mesh.isMesh)return;
          const g=mesh.geometry,ix=g.index,mat=mesh.material,base=mat.color;
          if(!g.attributes.normal)g.computeVertexNormals();
          const {position,normal,color}=g.attributes;
          nm.getNormalMatrix(mesh.matrixWorld);
          for(let j=0,l=ix?ix.count:position.count;j<l;j++){
            const k=ix?ix.getX(j):j;
            pos.fromBufferAttribute(position,k).applyMatrix4(mesh.matrixWorld);
            no.fromBufferAttribute(normal,k).applyNormalMatrix(nm);
            pos.toArray(a,off);no.toArray(b,off);
            if(color){c[off]=base.r*color.getX(k);c[off+1]=base.g*color.getY(k);c[off+2]=base.b*color.getZ(k);}
            else base.toArray(c,off);
            off+=3;
          }
          if(!paintOnly){g.dispose();mat.dispose();}
        });
        if(mode==='stone')GloryAtlas.shelter(a,c,from,off,part.position);
      }
      if(paintOnly)return c;
      const geo=new T.BufferGeometry();
      for(const [key,list] of [['position',a],['normal',b],['color',c]])geo.setAttribute(key,new T.BufferAttribute(list,3));
      const mesh=new T.Mesh(geo,GloryAtlas.finish(T,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),mode));
      mesh.castShadow=mesh.receiveShadow=true;
      return mesh;
    }
    // Cull clusters outside the camera when inspecting a single town. Each
    // region stays a single draw call even with thousands of separate crowns.
    function clusters(parts,style){
      const blocks=new Map(),out=new T.Group();
      for(const item of parts){
        const key=Math.floor((item.position.x-left)/320)+Math.floor((item.position.z-top)/320)*Math.ceil(W/320);
        if(!blocks.has(key))blocks.set(key,[]);
        blocks.get(key).push(item);
      }
      for(const list of blocks.values())out.add(combine(list,style));
      return out;
    }
    function discard(root){
      root.traverse(m=>{if(m.isMesh){m.geometry.dispose();if(!m.userData.sharedTexture)m.material.map?.dispose();m.material.dispose();}else if(m.isSprite)m.material.dispose();});
      root.removeFromParent();
    }
    const hex=[[0,-36],[32,-18],[32,18],[0,36],[-32,18],[-32,-18]];
    function polygon(d,p){
      d.beginPath();for(const [x,z] of hex)d.lineTo(p.x+x,p.y+z);d.closePath();
    }
    function texture(canvas){
      const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
    }
    function basePlate(scene){
      // Felt backing with a soft contact shadow; the board and brass rim stay in 3D.
      const cloth=document.createElement('canvas');cloth.width=cloth.height=768;
      const d=cloth.getContext('2d'),pixels=d.createImageData(768,768);
      for(let y=0,j=0;y<768;y++)for(let x=0;x<768;x++,j++){
        const noise=13*(rand(j)-.5)+((x+2*y)%3)*1.6;
        pixels.data[4*j]=28+noise;pixels.data[4*j+1]=50+noise;pixels.data[4*j+2]=51+noise;
        pixels.data[4*j+3]=255;
      }
      d.putImageData(pixels,0,0);
      const fabric=texture(cloth);fabric.wrapS=fabric.wrapT=T.RepeatWrapping;fabric.repeat.set(28,28);
      const table=new T.Mesh(new T.PlaneGeometry(Math.max(18000,4*W),Math.max(18000,4*H)),new T.MeshBasicMaterial({map:fabric}));
      table.rotation.x=-Math.PI/2;table.position.set(cx,-39,cz);scene.add(table);
      const shadow=stamp();shadow.scale(1/sample,1/sample);shadow.shadowColor='#030c0d';shadow.shadowBlur=27;
      shadow.fillStyle='#041717';shadow.fillRect(61,61,W-122,H-122);
      const contact=new T.Mesh(new T.PlaneGeometry(W+175,H+175),new T.MeshBasicMaterial({map:texture(shadow.canvas),transparent:true,depthWrite:false}));
      contact.rotation.x=-Math.PI/2;contact.position.set(cx+8,-38,cz+12);scene.add(contact);
      function box(w,h,d,y,color){
        const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,roughness:.7}));
        m.position.set(cx,y,cz);m.receiveShadow=true;scene.add(m);
      }
      box(W+32,22,H+32,-24,0x603b24);box(W+38,4,H+38,-35,0x3a2418);
      box(W+33,3,H+33,-12,0xa67941);box(W+26,8,H+26,-8,0x71472b);
      box(W+10,3,H+10,-4,0xe1b469);box(W+3,2,H+3,-2,0x473328);
    }
    function relief(s,map){
      const mask=stamp(),sea=stamp(),land=stamp();
      let xmin=tw,ymin=th,xmax=0,ymax=0;
      // Decode the game's transparent land mask at its own map coordinates.
      for(const t of map.tiles){
        if(t.x+t.width<left||t.x>left+W||t.y+t.height<top||t.y>top+H)continue;
        const im=image(t.file);
        if(!im.naturalWidth)throw new Error('未载入地形 '+t.file);
        // Adjacent tiles must round to a shared pixel boundary. Otherwise
        // the downsampled world develops faint dry seams at every tile edge.
        const x=Math.round((t.x-left)/sample),y=Math.round((t.y-top)/sample);
        const x1=Math.round((t.x+t.width-left)/sample),y1=Math.round((t.y+t.height-top)/sample);
        mask.drawImage(im,x,y,x1-x,y1-y);
        xmin=Math.min(xmin,x);ymin=Math.min(ymin,y);
        xmax=Math.max(xmax,x1);ymax=Math.max(ymax,y1);
      }
      const pixels=mask.getImageData(0,0,tw,th).data;
      const water=new Uint8Array(tw*th),zone=new Float32Array(tw*th),cover=new Float32Array(tw*th);
      for(let i=0;i<water.length;i++)water[i]=pixels[4*i+3]>40&&pixels[4*i+2]-pixels[4*i]>18?1:0;
      // Extend edge samples into the small display margin instead of adding
      // a spurious land strip around an ocean ending at the edge of the PNG.
      xmin=Math.max(0,xmin);ymin=Math.max(0,ymin);
      xmax=Math.min(tw,xmax);ymax=Math.min(th,ymax);
      for(let y=ymin;y<ymax;y++){
        const row=y*tw;
        water.fill(water[row+xmin],row,row+xmin);
        water.fill(water[row+xmax-1],row+xmax,row+tw);
      }
      for(let y=0;y<ymin;y++)water.copyWithin(y*tw,ymin*tw,(ymin+1)*tw);
      for(let y=ymax;y<th;y++)water.copyWithin(y*tw,(ymax-1)*tw,ymax*tw);
      const clampIndex=(x,z)=>clamp(Math.round(x/sample),0,tw-1)+tw*clamp(Math.round(z/sample),0,th-1);
      const wet=(x,z)=>water[clampIndex(x-left,z-top)];
      const active=[],features=new Map();
      for(const o of map.overlays||[]){
        const k=o.image.split('_')[0],kind={mountain:'mountain',eastasia:'mountain',cypress:'forest',cedar:'forest',hill:'hill',
          pine:'pine',palm:'palm',desert:'desert',cactus:'cactus'}[k];
        if(kind&&s.cells[o.cell]?.active&&features.get(o.cell)!=='mountain')features.set(o.cell,kind);
      }
      // Some maps bake all landmarks into their base tiles. The matching
      // terrain records supply the features missing from the overlay list.
      const raw=window.GloryTerrainTypes?.[s.map],types=raw&&atob(raw);
      const terrain=[null,null,'cactus','forest','forest','palm','pine','desert','hill','mountain'];
      for(let i=0;i<s.cells.length;i++)if(s.cells[i].active){
        const p=B.point(i,s.width);
        active.push({i,p});
        const type=features.get(i)||(types?.length===s.cells.length&&terrain[types.charCodeAt(i)]);
        if(!type)continue;
        features.set(i,type);
        const peak={mountain:1,hill:4,desert:.17,cactus:.21}[type]??.66;
        for(let y=-50;y<=50;y+=sample)for(let x=-50;x<=50;x+=sample){
          const dst=1-(x*x+y*y)/2500;if(dst<=0)continue;
          const at=clampIndex(p.x-left+x,p.y-top+y);
          zone[at]+=peak*dst*dst;
          if(type==='forest'||type==='pine'||type==='palm')cover[at]+=.58*dst*dst;
        }
      }
      const ridge=GloryHighlands.build(tw,th,left,top,active,features,rand,GloryAtlas.noise,sample);
      const coast=GloryAtlas.shore(tw,th,water);
      for(let i=0;i<ridge.length;i++){
        if(!ridge[i]||coast[i]*sample>=16)continue;
        const t=water[i]?0:coast[i]*sample/16;
        ridge[i]*=t*t*(3-2*t);
      }
      // Leave room for earthworks and streets on occupied ridges.
      const built=new Set(s.units.filter(u=>u.category==='fort').map(u=>u.cell));
      for(const {i,p} of active){
        const c=s.cells[i];
        if(!c.buildingKind&&!built.has(i)&&!c.installationKind)continue;
        for(let z=-34;z<=34;z+=sample)for(let x=-34;x<=34;x+=sample){
          const d2=x*x+z*z;if(d2>1156)continue;
          const at=clampIndex(p.x-left+x,p.y-top+z);
          const t=clamp((d2-441)/715,0,1);
          zone[at]*=.08+.92*t;
          ridge[at]*=t*t*(3-2*t);
        }
      }
      // A short box filter gives sloping riverbanks, leaving broad water channels flat.
      const stride=tw+1,coverage=new Uint32Array(stride*(th+1));
      for(let z=0;z<th;z++){
        let sum=0;
        for(let x=0;x<tw;x++){
          sum+=water[z*tw+x];
          coverage[(z+1)*stride+x+1]=coverage[z*stride+x+1]+sum;
        }
      }
      const radius=Math.max(1,Math.round(3/sample));
      function heightAt(X,Z){
        const x=X/sample,z=Z/sample;
        const x0=Math.max(0,x-radius),x1=Math.min(tw,x+radius),y0=Math.max(0,z-radius),y1=Math.min(th,z+radius);
        const wet=(coverage[y1*stride+x1]-coverage[y0*stride+x1]-coverage[y1*stride+x0]+coverage[y0*stride+x0])/((x1-x0)*(y1-y0));
        const idx=clampIndex(X,Z);
        const h=GloryAtlas.height(X,Z,zone[idx])+ridge[idx]*Math.max(0,1-2*wet);
        // Ease into the water. The midpoint stays on the native coastline.
        const shore=4*wet*(1-wet);
        return (h*(1-wet)-wet*5)*(1-.39*shore)+shore*(rand(idx)-.5)*.8;
      }
      const corners=new Float32Array((cols+1)*(rows+1));
      for(let z=0;z<=rows;z++)for(let x=0;x<=cols;x++){
        corners[z*(cols+1)+x]=heightAt(x*step,z*step);
      }
      function altitude(X,Z){
        const x=clamp((X-left)/step,0,cols-.001),z=clamp((Z-top)/step,0,rows-.001);
        const ix=x|0,iz=z|0,dx=x-ix,dz=z-iz,k=iz*(cols+1)+ix;
        if(Math.max(corners[k],corners[k+1],corners[k+cols+1],corners[k+cols+2])>9){
          const half=step/2,ix2=Math.floor(x*2),iz2=Math.floor(z*2);
          const x0=half*ix2,z0=half*iz2,a=x*2-ix2,b=z*2-iz2;
          return Math.max(0,(heightAt(x0,z0)*(1-a)+heightAt(x0+half,z0)*a)*(1-b)+
            (heightAt(x0,z0+half)*(1-a)+heightAt(x0+half,z0+half)*a)*b);
        }
        return Math.max(0,(corners[k]*(1-dx)+corners[k+1]*dx)*(1-dz)+(corners[k+cols+1]*(1-dx)+corners[k+cols+2]*dx)*dz);
      }
      GloryAtlas.bake(land,sea,water,coast,cover,ridge,rand);
      const channels=GloryRivers.trace(tw,th,0,0,water,coast,rand);
      for(const c of channels){c.x=left+c.x*sample;c.y=top+c.y*sample;}
      const ocean=GlorySea.mask(tw,th,left,top,sample,water,coast,active,s.cells);
      return {ocean,active,altitude,corners,heightAt,features,land,sea,wet,channels,continental:sample>1};
    }
    // Subdivide the uplands, coast and river edges. A regular fine grid would make
    // movement and camera rotation needlessly expensive on integrated graphics.
    function topography(r){
      const half=step/2,stride=cols*2+1;
      const layout=new Uint32Array(stride*(rows*2+1)),xyz=[],uv=[],indices=[];
      function at(x,z){
        const k=z/half*stride+x/half;
        if(layout[k])return layout[k]-1;
        const index=xyz.length/3;layout[k]=index+1;
        const h=x%step||z%step?r.heightAt(x,z):r.corners[(z/step)*(cols+1)+x/step];
        xyz.push(x-W/2,h,z-H/2);uv.push(x/W,1-z/H);
        return index;
      }
      for(let z=0;z<H;z+=step)for(let x=0;x<W;x+=step){
        const a=at(x,z),b=at(x+step,z),c=at(x+step,z+step),d=at(x,z+step);
        const ha=xyz[a*3+1],hb=xyz[b*3+1],hc=xyz[c*3+1],hd=xyz[d*3+1];
        const upland=Math.max(ha,hb,hc,hd)>9;
        if(!upland&&(Math.min(ha,hb,hc,hd)>3||Math.max(ha,hb,hc,hd)<-3)){
          indices.push(a,d,b,b,d,c);continue;
        }
        const centre=at(x+step/2,z+step/2);
        function edge(i,j,hi,hj,X,Z){
          if(Math.max(hi,hj)<=9&&(hi<0)===(hj<0)){indices.push(centre,i,j);return;}
          const mid=at(X,Z);indices.push(centre,i,mid,centre,mid,j);
        }
        edge(a,d,ha,hd,x,z+step/2);edge(d,c,hd,hc,x+step/2,z+step);
        edge(c,b,hc,hb,x+step,z+step/2);edge(b,a,hb,ha,x+step/2,z);
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setIndex(indices);geo.computeVertexNormals();return geo;
    }
    function create(s,map){
      const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,10,8500);
      scene.background=new T.Color(0x203439);
      const hemi=new T.HemisphereLight(0xd2e6ff,0xdbc8ba,1.29);
      const sun=new T.DirectionalLight(0xffedcf,2.74);
      sun.position.set(cx-920,820,cz+317);sun.target.position.set(cx,0,cz);
      sun.castShadow=true;sun.shadow.mapSize.set(3072,3072);
      Object.assign(sun.shadow.camera,{left:-1010,right:1010,bottom:-1010,top:1010,near:60,far:2750});
      sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.000084;sun.shadow.normalBias=.16;
      scene.add(hemi,sun,sun.target);basePlate(scene);
      const r=relief(s,map),tex=stamp();
      if(!wide){tex.canvas.width=W*2;tex.canvas.height=H*2;}
      tex.scale(tex.canvas.width/W,tex.canvas.height/H);
      const surface=texture(tex.canvas);
      const ground=topography(r);
      const island=new T.Mesh(ground,GloryAtlas.finish(T,new T.MeshLambertMaterial({map:surface,color:new T.Color(1.04,1.12,1.20)}),'earth'));
      island.position.set(cx,0,cz);island.receiveShadow=true;scene.add(island);
      const water=new T.Mesh(new T.PlaneGeometry(W,H),GloryAtlas.finish(T,new T.MeshLambertMaterial({map:texture(r.sea.canvas),color:new T.Color(1.05,1.11,1.27)}),'sea'));
      water.position.set(cx,0,cz);water.rotation.x=-Math.PI/2;water.receiveShadow=true;scene.add(water);
      const seaMotion=GlorySea.attach(T,water.material,r.ocean);
      // The vertical cut of the terrain meets a wooden frame with brass edging.
      const sideFaces=[];
      function rim(x,z,u,v){
        const a=r.altitude(x,z),b=r.altitude(u,v);
        sideFaces.push(x,a,z,x,-3,z,u,b,v,u,b,v,x,-3,z,u,-3,v);
      }
      for(let x=left;x<left+W;x+=step){rim(x,top,x+step,top);rim(x,top+H,x+step,top+H);}
      for(let z=top;z<top+H;z+=step){rim(left,z,left,z+step);rim(left+W,z,left+W,z+step);}
      const rimGeo=new T.BufferGeometry();rimGeo.setAttribute('position',new T.Float32BufferAttribute(sideFaces,3));rimGeo.computeVertexNormals();
      scene.add(new T.Mesh(rimGeo,new T.MeshLambertMaterial({color:0x906b45,side:T.DoubleSide})));
      const fleets=new Map(),positions=new Map(),fields=new Map();
      const landmarks=new Map(),defenses=new Map(),bridges=[],projection=new Ew4MapViews.Projection();
      const plots=new Map(),bearings=new Map();
      const upgrades=GloryUpgrade.controller(T);
      const cityFlags=GloryCityFlags(T,scene,plots,upgrades,routeHeight);
      const garrisonImpact=GloryGarrisonImpact(T,scene,routeHeight);
      const woods=GloryWoodland.create(T,scene,r,combine,settle,discard,rand);
      const garrison=GloryGarrison.create(plots,positions,upgrades,routeHeight,woods);
      const batteries=GloryBatteries.create(T,scene,plots,routeHeight,discard,bearings,upgrades,garrison,woods);
      const cavalry=GloryCavalry.create(T,scene,routeHeight,discard,batteries.berth);
      const armor=GloryArmor.create(T,scene,routeHeight,discard,batteries.berth);
      const keeps=new Map();
      const training=GloryTraining.create(T,garrison,fleets,keeps);
      const fortWork=GloryFortWork.create(T,keeps,r.altitude);
      const loss=GloryLoss.create(T,scene,discard);
      const shipPick=GloryNavy.selection();
      const broadside=GloryBroadside.create(T,scene,fleets,positions,routeHeight,discard);
      const fieldDrill=GloryFieldDrill.create();
      const workDetail=GloryWorkDetail.create(T,scene,r.altitude,discard,positions,fieldDrill.posts);
      const wildfire=GloryWildfire.create(T,scene,r,positions,workDetail,rand);
      const infantry=GloryInfantry.create(T,scene,routeHeight,discard,batteries.berth);
      const marchDust=GloryMarchDust(T,scene,routeHeight,infantry.models,batteries.models,armor.models);
      let streams=[];
      // A farm, town or wood can make room for a battery without rebuilding the map.
      // The animated meshes keep separate draw ranges, but use the same baked
      // contact shadows and masonry shader as their neighbours at both ends.
      function sitePaint(group,item){
        group.position.copy(item.position);group.rotation.copy(item.rotation);group.scale.copy(item.scale);
        const colors=combine([group],'stone',true);
        group.position.set(0,0,0);group.rotation.set(0,0,0);group.scale.setScalar(1);
        let offset=0;
        for(const part of group.children){
          const n=part.geometry.attributes.position.count*3;
          part.geometry.setAttribute('color',new T.BufferAttribute(colors.subarray(offset,offset+n),3));
          part.material.vertexColors=true;part.material.color.setHex(0xffffff);
          GloryAtlas.finish(T,part.material,'stone');
          offset+=n;
        }
      }
      function localMesh(item,style){
        const mesh=combine([item],style),origin=item.position;
        mesh.geometry.translate(-origin.x,-origin.y,-origin.z);
        mesh.position.copy(origin);
        return mesh;
      }
      function plot(i,p,item,style,kind,field,special){
        const mesh=localMesh(item,style),origin=item.position.clone();
        // The designer's coordinates are relative to the frontage. Keep
        // the market's own rotation and scale when baking its street plan.
        const court=kind&&!field&&GloryGarrisonPlots(item,kind,special);
        let yard=null;
        if(court){
          const angle=item.rotation.y+(court.bearing||0),k=item.scale.x*(court.scale||1);
          const sn=Math.sin(angle),cs=Math.cos(angle);
          const post=([x,z,size])=>({
            x:origin.x+k*(cs*x+sn*z),z:origin.z+k*(cs*z-sn*x),
            y:origin.y+court.floor*k,scale:size*k,angle,line:court.line
          });
          yard={horse:post(court.horse),gun:post(court.gun),foot:post(court.foot),armor:post(court.armor)};
        }
        // Stand in the open strip clear of the farmhouse and hayricks.
        let fieldPost=null;
        if(field){
          const [x,z]=field.plot(-.34,-.135);
          const at=item.localToWorld(new T.Vector3(x,0,z));
          fieldPost={x:at.x,z:at.z};
        }
        const details=kind&&item.userData.site?GloryGarrison.details(T,item,mesh):null;
        const mast=(kind==='city'||kind==='industry'||kind==='stable')&&GloryRoofPost.mast(item,special,mesh,kind);
        const watch=mast&&GloryFlagDetail.build(T,mast,GloryRoofPost.frame(T,mast));
        if(watch)mesh.add(watch.root);
        const streets=typeof special==='string'?special.slice(8,-4):kind;
        const columnSite=yard&&{posts:item.userData.site?.posts,angle:item.rotation.y,scale:item.scale.x};
        plots.set(i,{mesh,origin,mast,watch,streets,weight:0,apron:batteries.layout(p),yard,fieldPost,details,columnSite});
        scene.add(mesh);
        return mesh;
      }
      let works,paletteKey='',worksKey='',priorState,oldMode;
      // Clusters share a mesh, so a building change invalidates at most its
      // own neighbourhood. A transfer of land only needs a new surface tint.
      const chunks=new Map();
      for(const entry of r.active){
        const {p}=entry,k=Math.floor((p.x-left)/320)+Math.floor((p.y-top)/320)*Math.ceil(W/320);
        let chunk=chunks.get(k);
        if(!chunk){chunk={entries:[],meshes:[]};chunks.set(k,chunk);}
        chunk.entries.push(entry);
      }
      // Fit the full frontage of the harbour to the coastline. The back of the
      // bonded stores belongs on land, the quay wall and the anchorage in water.
      function waterfront(p,level){
        let best,score=-Infinity;
        const limit=12+2*(Math.min(5,level||1)-1);
        for(let n=0;n<48;n++){
          const angle=n*Math.PI/24,dx=Math.sin(angle),dz=Math.cos(angle);
          for(let lateral=-15;lateral<=15;lateral+=3)for(let normal=-24;normal<=24;normal+=2){
            const x=p.x+normal*dx+lateral*dz,z=p.y+normal*dz-lateral*dx;
            if(!r.wet(x,z)||r.wet(x-dx*18,z-dz*18))continue;
            const wet=(u,v)=>r.wet(x+u*dz+v*dx,z-u*dx+v*dz);
            let quality=0;
            for(let u=-24;u<=24;u+=6){
              quality+=4*wet(u,-6)+6*wet(u,3)+4*wet(u,12)-3*wet(u,-13)-8*wet(u,-19);
              if(Math.abs(u)<=18)quality+=5*wet(u,21);
            }
            const berth={x:x+dx*limit,y:z+dz*limit};
            // Reserve space for the extended jetty from the start. Only the
            // berth advances when the pier grows, never the entire waterfront.
            const drift=Math.hypot(x+dx*16-p.x,z+dz*16-p.y);
            const value=quality-.75*Math.hypot(lateral,normal)-.47*drift-Math.max(0,drift-21)*6;
            if(value>score){
              score=value;best={x,y:z,angle,berth,access:{x:x-19*dx,y:z-19*dz}};
            }
          }
        }
        if(!best)best={...p,angle:0,berth:p,access:p};
        return best;
      }
      function anchor(p,margin=0){
        let best={x:p.x,y:p.y},score=-Infinity;
        for(let k=0;k<51;k++){
          const angle=k*2.39996,rad=15*Math.sqrt(k/50);
          const x=p.x+Math.sin(angle)*rad,z=p.y+Math.cos(angle)*rad;
          const h=r.altitude(x,z);
          let value=Math.min(5,h)*1.65-rad*.18;
          if(margin)for(let j=0;j<14;j++){
            const a=Math.PI*j/7;
            if(r.altitude(x+Math.sin(a)*margin,z+Math.cos(a)*margin)<3)value-=.82;
          }
          if(value>score){best={x,y:z};score=value;}
        }
        return best;
      }
      // Conform low, flexible features to the underlying land before batching.
      // Keep masonry, city buildings and hulls rigid.
      function settle(group){
        group.updateMatrixWorld(true);
        const v=new T.Vector3(),foot=r.altitude(group.position.x,group.position.z);
        group.traverse(mesh=>{
          if(!mesh.isMesh)return;
          const g=mesh.geometry,pos=g.attributes.position;
          for(let i=0;i<pos.count;i++){
            v.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
            const gain=r.altitude(v.x,v.z)-foot;
            pos.setY(i,pos.getY(i)+(group.userData.rooted?gain:clamp(gain,-2.4,2.4))/group.scale.y);
          }
          g.computeVertexNormals();
          const canopy=g.userData.canopy;
          if(canopy){
            const normals=g.attributes.normal.array;
            for(let i=0;i<normals.length;i+=3){
              if(!canopy[i+1])continue;
              for(let j=i;j<i+3;j++)normals[j]=.28*normals[j]+.72*canopy[j];
            }
            delete g.userData.canopy;
          }
        });
      }
      // +Z is the muzzle axis. Prefer broad stretches of water over a river behind the gun.
      function seaward(q){
        let best=-Infinity,angle=0;
        for(let j=0;j<32;j++){
          const a=Math.PI*j/16;
          let score=0;
          for(const offset of [-.38,0,.38])for(let d=12;d<76;d+=6)
            score+=r.wet(q.x+Math.sin(a+offset)*d,q.y+Math.cos(a+offset)*d)*(1-d/105);
          if(score>best){best=score;angle=a;}
        }
        return angle;
      }
      // Layered scenarios can supply a runway instead of a town. Batch
      // it like a port; aircraft themselves stay with the air-layer renderer.
      function airfield(){
        const item=new T.Group();
        function block(x,y,z,w,h,d,color){
          const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshLambertMaterial({color}));
          mesh.position.set(x,y,z);item.add(mesh);return mesh;
        }
        block(0,-.24,1,45,.64,9,0x846e53);
        for(let x=-18;x<=18;x+=6)block(x,.14,1,3,.16,.5,0xefe6d0);
        for(const x of [-7,7]){
          block(x,1.83,-9,12,4.1,8,0xad9e80);
          block(x,1.84,-4.95,9.6,3.72,.21,0x403f37);
          for(const side of [-1,1])block(x,4.51,-9+side*2.28,13,.57,4.91,0x626765).rotation.x=side*.31;
        }
        return item;
      }
      function landscape(st,forts,chunk){
        const parts=[],wild=[],groves=[];
        if(upgrades.moving)for(const {i} of chunk.entries)upgrades.detach(i);
        for(const mesh of chunk.meshes)discard(mesh);
        chunk.meshes.length=0;
        for(const {i,p} of chunk.entries){
          const old=plots.get(i);
          if(old){discard(old.mesh);plots.delete(i);}
          positions.delete(i);landmarks.delete(i);fields.delete(i);woods.remove(i);
          const c=st.cells[i],kind=c.buildingKind,feature=r.features.get(i);
          if(c.sea&&!kind)continue;
          const q=kind==='port'?waterfront(p,c.buildingLevel):
            !kind&&!forts.has(i)&&GloryWoodland.valid(feature)?p:anchor(p,kind==='farmland'?23:0);
          if(kind){
            const special=kind==='city'&&(GloryAsia.find(c.name)?.special||
              B.buildingLayers(st,i,c,manifest.capitals).find(file=>file?.startsWith('capital_')));
            if(special)landmarks.set(i,special);
            const field=kind==='farmland'?GloryFields.plan(i,rand):null;
            const item=kind==='airfield'?airfield():GloryArchitecture.build(T,kind,c.buildingLevel,i,c.name,special,field);
            item.scale.setScalar(special?1.04:kind==='city'?.94:1);
            item.rotation.y=kind==='port'?q.angle:special?0:(rand(i*34)-.5)*.72;
            item.position.set(q.x,kind==='port'?0:r.altitude(q.x,q.y)+.25,q.y);
            if(field){
              item.rotation.y=field.angle;
              item.position.y-=.35;
              fields.set(i,GloryFields.paint(field,r,q,i));
              settle(item);
            }
            positions.set(i,q);
            const batched=kind==='port'||kind==='airfield';
            if(batched&&!upgrades.has(i))parts.push(item);
            else{
              const mesh=batched?localMesh(item,'stone'):plot(i,p,item,'stone',kind,field,special);
              if(batched)chunk.meshes.push(mesh);
              if(upgrades.has(i))upgrades.attach(i,mesh,item,{
                kind,level:c.buildingLevel,seed:i,name:c.name,special,field,
                paint:group=>sitePaint(group,item),
                ground:(x,z)=>{
                  const c=Math.cos(item.rotation.y),s=Math.sin(item.rotation.y),k=item.scale.x;
                  return (r.altitude(q.x+k*(x*c+z*s),q.y+k*(z*c-x*s))-item.position.y)/k;
                },
                conform:field?group=>{
                  group.position.copy(item.position);group.rotation.copy(item.rotation);
                  settle(group);group.position.set(0,0,0);group.rotation.set(0,0,0);
                }:null
              });
            }
          }else if(forts.has(i)){
            positions.set(i,q);
          }else if(feature==='mountain'){
            // Keep the summit bare. Conifers gather on benches below the tree line.
            for(let j=0;j<(r.continental?1:7);j++){
              const angle=j*2.4+rand(i),rad=17+rand(i*79+j)*16;
              const x=p.x+rad*Math.sin(angle),z=p.y+rad*Math.cos(angle);
              const h=r.altitude(x,z);
              if(h<5||h>15||Math.abs(r.altitude(x-3,z)-r.altitude(x+3,z))>4)continue;
              const trees=GloryNature.build(T,'timberline',i*14+j);
              trees.position.set(x,h-.14,z);settle(trees);wild.push(trees);
            }
          }else if(GloryWoodland.valid(feature)){
            woods.grow(i,p,feature,groves);
          }else if(feature){
            const group=GloryNature.build(T,feature,i,null,r.continental);
            group.position.set(q.x,r.altitude(q.x,q.y)-.12,q.y);
            group.rotation.y=rand(i)*6.28;group.scale.setScalar(c.installationKind?.50:1);
            settle(group);
            wild.push(group);
          }
          if(!c.sea&&!feature&&!c.installationKind&&!positions.has(i)&&rand(i)>(r.continental?.97:.83)){
            const x=p.x+(rand(i+900)-.5)*47,z=p.y+(rand(i+300)-.5)*41;
            const y=r.altitude(x,z);if(y<3||y>14)continue;
            const group=GloryNature.build(T,'brush',i*7+1);group.position.set(x,y-.12,z);settle(group);wild.push(group);
          }
        }
        if(parts.length)chunk.meshes.push(combine(parts,'stone'));
        if(wild.length)chunk.meshes.push(combine(wild,'leaf'));
        if(groves.length)chunk.meshes.push(woods.batch(groves));
        for(const mesh of chunk.meshes)scene.add(mesh);
      }
      function bridge(parts,st,c,i,p,j){
        const k=B.neighbor(i,j,st.width,st.height);
        if(!st.cells[k]?.active)return;
        const b=B.point(k,st.width),len=Math.hypot(b.x-p.x,b.y-p.y);
        const dx=(b.x-p.x)/len,dz=(b.y-p.y)/len;
        let lo=len/2,hi=lo;
        for(let d=10;d<=len-10;d++){
          if(!r.wet(p.x+d*dx,p.y+d*dz))continue;
          lo=Math.min(lo,d);hi=Math.max(hi,d);
        }
        const mid=(lo+hi)/2,x=p.x+dx*mid,z=p.y+dz*mid;
        const length=clamp(hi-lo+13,26,43);
        const h=Math.max(5,r.altitude(x-length*dx/2,z-length*dz/2),r.altitude(x+length*dx/2,z+length*dz/2));
        const style=[0,1,2].find(s=>c['bridgeStyle'+s]&(1<<j))??0;
        const m=GloryDefenses.bridge(T,style,length);
        m.position.set(x,h,z);m.rotation.y=-Math.atan2(dz,dx);parts.push(m);
        bridges.push({x,z,h,dx,dz,length});
      }
      // Pick one stable bearing per site. Prefer a dry, level parapet and keep
      // the rear of the work open for the garrison, even at river bends.
      function parapet(i,p){
        const seed=rand(i*1153+731)*Math.PI*2;
        let best=seed,least=Infinity;
        for(let k=0;k<16;k++){
          const a=seed+k*2.399963;
          const u=Math.sin(a),v=Math.cos(a);
          let cost=k*.08;
          for(const [x,z] of [[-24,11],[-14,15],[0,17],[14,15],[24,11],[0,-13],[-13,-9],[13,-9]]){
            const h=r.altitude(p.x+x*v+z*u,p.y-x*u+z*v);
            cost+=Math.max(0,3.5-h)*4;
          }
          if(cost<least){least=cost;best=a;}
          if(cost===0)break;
        }
        return best%(2*Math.PI);
      }
      function fieldworks(st,forts){
        for(const post of fieldDrill.posts.values())discard(post.group);
        const oldKeeps=new Map(keeps);
        keeps.clear();
        fieldDrill.posts.clear();bearings.clear();
        const parts=[];defenses.clear();bridges.length=0;
        for(const {i,p} of r.active){
          const c=st.cells[i],fort=forts.get(i);
          for(let j=0;j<3;j++)if(c.bridgeEdges&(1<<j))bridge(parts,st,c,i,p,j);
          const kind=fort?.profile.split('.').at(-2)||c.installationKind;
          if(!kind)continue;
          const q=positions.get(i)||anchor(p);
          const key=fort&&[i,kind,fort.level,fort.owner,q.x,q.y].join('/');
          const existing=fort&&oldKeeps.get(fort.id);
          if(existing&&existing.userData.keepKey===key){
            defenses.set(i,kind);keeps.set(fort.id,existing);oldKeeps.delete(fort.id);continue;
          }
          const item=GloryDefenses.build(T,kind,i,fort?.level||1,fort?.owner);
          if(!fort){
            item.rotation.y=parapet(i,q);
            bearings.set(i,item.rotation.y);
          }else item.rotation.y=kind==='coastal_fort'?seaward(q):(rand(i*34)-.5)*.52;
          item.position.set(q.x,r.altitude(q.x,q.y)+.18,q.y);
          defenses.set(i,kind);
          if(fort){
            // Each stronghold is already one mesh. Keep its local pivots
            // and bake the same occlusion as the static scenery.
            const m=item.children[0],{position,color}=m.geometry.attributes;
            item.updateMatrixWorld(true);
            const world=position.clone().applyMatrix4(item.matrixWorld);
            GloryAtlas.shelter(world.array,color.array,0,world.array.length,item.position);
            GloryAtlas.finish(T,m.material,'stone');
            item.userData.keepKey=key;keeps.set(fort.id,item);scene.add(item);
          }else if(['trench','fence','bunker'].includes(kind)){
            // Each mobile work is already one mesh. Keep it out of the
            // static fort batches so it can turn without moving its neighbours.
            const {scale}=batteries.ground(i,p,kind);
            GloryAtlas.finish(T,item.children[0].material,'stone');
            fieldDrill.place(item,i,r.altitude,scale);
            scene.add(item);
          }else{
            settle(item);
            parts.push(item);
          }
        }
        for(const keep of oldKeeps.values())discard(keep);
        if(works)discard(works);
        works=clusters(parts,'stone');scene.add(works);

      }
      function routeHeight(x,z){
        let h=r.altitude(x,z);
        for(const b of bridges){
          const u=x-b.x,v=z-b.z;
          if(Math.abs(u*b.dz-v*b.dx)>8)continue;
          const t=(u*b.dx+v*b.dz)*2/b.length;
          if(Math.abs(t)<1)h=Math.max(h,b.h+1.6*(1-t*t));
        }
        return h;
      }
      let seaCoverage;
      function paint(st,mode){
        tex.drawImage(r.land.canvas,0,0,W,H);tex.save();tex.translate(-left,-top);
        const site=i=>projection.display(st.cells[i],i);
        const inks=new Map();
        const tint=c=>{
          const value=projection.color(c,mode);
          if(!inks.has(value))inks.set(value,landInk(value,mode));
          return inks.get(value);
        };
        // Paint ownership first. Roads and shadows must not be tinted twice where they cross a border.
        if(mode!=='scenery')for(const {i,p} of r.active){
          let c=site(i);
          if(c.sea){
            // Extend ownership under shoreline tiles where land occupies only
            // a fraction of a maritime cell. Never recolor water or game state.
            const around=Array.from({length:6},(_,j)=>site(B.neighbor(i,j,st.width,st.height)));
            const shores=around.filter(n=>n?.active&&!n.sea&&n.owner);
            if(!shores.length)continue;
            if(shores.some(n=>n.owner!==shores[0].owner)){
              for(let j=0;j<6;j++){
                const n=around[j];
                if(!n?.active||n.sea||!n.owner)continue;
                const a=hex[(j+1)%6],b=hex[(j+2)%6];
                tex.beginPath();tex.moveTo(p.x,p.y);tex.lineTo(p.x+a[0],p.y+a[1]);tex.lineTo(p.x+b[0],p.y+b[1]);tex.closePath();
                tex.fillStyle=tint(n);tex.fill();
              }
              continue;
            }
            c=shores[0];
          }
          if(!c.owner)continue;
          polygon(tex,p);tex.fillStyle=tint(c);tex.fill();
        }
        if(mode==='supply'&&st.supplyCoverage){
          const reach=new Set(st.supplyCoverage);
          seaCoverage??=stamp();
          seaCoverage.drawImage(r.sea.canvas,0,0);
          seaCoverage.save();seaCoverage.scale(1/sample,1/sample);seaCoverage.translate(-left,-top);
          for(const target of [tex,seaCoverage]){
            target.fillStyle='rgba(78,172,143,.33)';
            for(const {i,p} of r.active)if(reach.has(i)){polygon(target,p);target.fill();}
          }
          seaCoverage.restore();
          water.material.map.image=seaCoverage.canvas;water.material.map.needsUpdate=true;
        }else if(water.material.map.image!==r.sea.canvas){
          water.material.map.image=r.sea.canvas;water.material.map.needsUpdate=true;
        }
        for(const [i,patch] of fields){
          const {x,y}=positions.get(i);
          tex.drawImage(patch,x-patch.width/4,y-patch.height/4,patch.width/2,patch.height/2);
        }
        GloryRoads.paint(tex,r,positions,bridges);
        for(const {i,p} of r.active){
          const c=site(i);if(c.sea||fields.has(i))continue;
          if(woods.paint(tex,i,mode==='scenery'||!c.owner?1:.44))continue;
          const spot=positions.get(i)||p;
          if(['desert','cactus'].includes(r.features.get(i))){
            const dry=tex.createRadialGradient(p.x,p.y,8,p.x,p.y,53);
            dry.addColorStop(0,'#d6ac62ac');dry.addColorStop(1,'#d6ac6200');
            tex.fillStyle=dry;tex.fillRect(p.x-53,p.y-53,106,106);
          }
          if(positions.has(i)||r.features.has(i)&&r.features.get(i)!=='mountain'){
            const rad=c.buildingKind==='city'?36:positions.has(i)?31:27;
            const shade=tex.createRadialGradient(spot.x+2,spot.y+4,3,spot.x+2,spot.y+4,rad);
            shade.addColorStop(0,'#171a12a8');shade.addColorStop(.56,'#1b1b134e');shade.addColorStop(1,'#26251100');
            tex.fillStyle=shade;tex.fillRect(spot.x-rad,spot.y-rad,rad*2+5,rad*2+7);
          }
        }
        // Stamp the same two inward half-strokes as the 2D map, including
        // its curved junctions. Ink follows the relief, behind troops and roofs.
        const rules=manifest.mapDrawing,boundary=rules&&image(rules.borderTexture);
        if(mode!=='scenery')for(const {i,p} of r.active){
          const c=site(i);if(c.sea||!c.owner)continue;
          const owner=projection.borderOwner(c,mode);
          let mask=0,subdivision=0;
          for(let j=0;j<6;j++){
            const k=B.neighbor(i,j,st.width,st.height),n=site(k);
            if(!n?.active||n.sea)continue;
            if(owner!==projection.borderOwner(n,mode))mask|=1<<j;
            else if(mode==='district'&&Number.isInteger(c.jurisdictionCenter)&&c.jurisdictionCenter!==n.jurisdictionCenter&&
              (!Number.isInteger(n.jurisdictionCenter)||i<k))subdivision|=1<<j;
          }
          if(!mask&&!subdivision)continue;
          const stamp=mask&&boundary&&battlefield.surface.border(mask,rules,boundary);
          if(stamp){
            tex.drawImage(stamp,p.x-32,p.y-36,64,72);
            // Recover contrast lost to terrain grain and mipmaps at normal zoom.
            tex.globalAlpha=.32;tex.drawImage(stamp,p.x-32,p.y-36,64,72);tex.globalAlpha=1;
          }
          if(!subdivision&&(!mask||stamp))continue;
          for(let j=0;j<6;j++){
            const edge=1<<j,border=!stamp&&(mask&edge);
            if(!border&&!(subdivision&edge))continue;
            const a=hex[(j+1)%6],b=hex[(j+2)%6];
            tex.beginPath();tex.moveTo(p.x+a[0],p.y+a[1]);tex.lineTo(p.x+b[0],p.y+b[1]);
            tex.strokeStyle=border?'#282828a0':'#3c4846b8';tex.lineWidth=border?6:2.6;
            tex.setLineDash(border?[15,3]:[5,5]);tex.lineCap='round';tex.stroke();tex.setLineDash([]);
          }
        }
        tex.restore();surface.needsUpdate=true;
      }
      function sync(st,mode,motions,facings,time,combat,deaths,selected,tour,skip,selectedAt){
        let dirty=false;
        if(priorState!==st||oldMode!==mode){
          const forts=new Map(st.units.filter(u=>u.category==='fort').map(u=>[u.cell,u]));
          const colors=[mode,mode==='supply'?st.supplyCoverage?.join('.'):''],works=[];
          const newPalette=projection.sync(st,map,false);
          for(const {i} of r.active){
            const c=projection.display(st.cells[i],i),fort=forts.get(i);
            if(c.installationKind||fort||c.bridgeEdges)works.push([i,c.buildingKind,c.installationKind,fort?.id,fort?.profile,fort?.level,fort?.owner,c.bridgeEdges,c.bridgeStyle0,c.bridgeStyle1,c.bridgeStyle2]);
            colors.push(c.owner,mode==='district'?c.jurisdictionCenter:'');
          }
          const palette=colors.join(','),defenseKey=JSON.stringify(works);
          for(const chunk of chunks.values()){
            const list=[];
            for(const {i} of chunk.entries){
              const c=st.cells[i];
              if(c.buildingKind)list.push([i,c.buildingKind,c.buildingLevel,c.name,c.buildingImage,c.buildingStyle]);
              if(forts.has(i))list.push([i,'fort']);
              if(c.installationKind&&r.features.has(i))list.push([i,'clearing']);
            }
            const key=JSON.stringify(list);
            if(chunk.key===key)continue;
            landscape(st,forts,chunk);chunk.key=key;
            paletteKey='';dirty=true;
          }
          if(defenseKey!==worksKey){fieldworks(st,forts);worksKey=defenseKey;paletteKey='';dirty=true;}
          if(!paletteKey)streams=GloryRivers.visible(r.channels,r,bridges,positions);
          if(newPalette||palette!==paletteKey){paint(st,mode);paletteKey=palette;dirty=true;}
          wildfire.sites(st);
          priorState=st;oldMode=mode;
        }
        if(upgrades.sync(time))dirty=true;
        if(cityFlags.sync(st,time,skip,motions))dirty=true;
        if(garrison.sync(st,time,motions,combat,deaths,selected,tour,skip,training))dirty=true;
        if(garrisonImpact.sync(time))dirty=true;
        const afloat=new Set();
        for(const u of st.units){
          if(u.category==='fort'||u.layer==='air')continue;
          const motion=motions.get(u.id),moving=motion&&B.pose(motion,st.width,time);
          const cell=moving?.cell??u.cell;
          if(!st.cells[cell]?.sea)continue;
          const p=moving||B.point(cell,st.width);
          afloat.add(u.id);
          let ship=fleets.get(u.id);
          const sailing=motion?.path.length>1;
          const priorYaw=ship?.rotation.y,priorSide=ship&&Math.sign(ship.scale.z);
          const dock=sailing&&cell!==motion.path[0]&&cell!==motion.path.at(-1)?null:positions.get(cell);
          const moored=!!dock?.berth&&!p.moving;
          const key=[u.profile,u.owner,u.category,moored].join('/');
          if(ship&&ship.userData.key!==key){discard(ship);ship=null;}
          if(!ship){
            ship=GloryNavy.build(T,u.profile,side(u.owner),u.category!=='naval',moored);
            ship.userData.key=key;
            GloryAtlas.finish(T,ship.children[0].material,'ship');
            const foam=GloryAtlas.wake(T,ship);
            foam.userData.sharedTexture=true;
            if(moored)foam.material.opacity=.29;
            ship.add(foam);
            ship.children[0].castShadow=true;ship.children[0].receiveShadow=true;
            scene.add(ship);fleets.set(u.id,ship);dirty=true;
          }
          // Keep the last firing bearing until the wreck is fully submerged.
          if(deaths?.has(u.id)&&priorYaw!=null)continue;
          const facing=motion?p.facing:facings.get(u.id)??(u.facing===0?-1:1);
          let yaw=facing<0?Math.PI+.39:-.39,x=p.x,z=p.y,scale=1;
          let sideSign=facing<0?-1:1;
          if(sailing){
            // Keep the same hull and rig orientation through a turn. Changing
            // the facing flag mid-route would flip the sails in a single frame.
            const from=motion.departureYaw??=priorYaw??yaw;
            yaw=GloryBatteries.course(motion,st.width,time,from);
            sideSign=motion.departureSide??=priorSide??sideSign;
            ship.userData.sailed=true;
          }else if(ship.userData.sailed&&!moored){
            yaw=priorYaw;sideSign=priorSide;
          }
          if(dock?.berth){
            // Blend the model into its berth without changing the unit's cell.
            const center=moving?B.point(cell,st.width):p;
            const t=clamp(1-Math.hypot(x-center.x,z-center.y)/30,0,1),k=t*t*(3-2*t);
            x+=(dock.berth.x-center.x)*k;z+=(dock.berth.y-center.y)*k;
            const reverse=sailing||priorYaw!=null&&moored?
              Math.cos(dock.angle-(sailing?yaw:priorYaw))<0:Math.cos(dock.angle)*facing<0;
            const a=dock.angle+(reverse?Math.PI:0)-yaw;
            yaw+=Math.atan2(Math.sin(a),Math.cos(a))*k;
            // Keep the rigging furled while inspecting the moored hull.
            scale-=k*(1-garrison.show(u.id))*(1-Math.min(.81,34/ship.userData.waterline.length));
          }
          if(moored&&priorSide)sideSign=priorSide;
          const mirror=sideSign*scale;
          if(ship.position.x!==x||ship.position.z!==z||ship.rotation.y!==yaw||ship.scale.z!==mirror){
            ship.position.set(x,.09,z);ship.rotation.y=yaw;
            ship.scale.set(scale,scale,mirror);dirty=true;
          }
        }
        for(const [id,obj] of fleets)if(!afloat.has(id)){discard(obj);fleets.delete(id);dirty=true;}
        // Selection gives up the hull before travel, gun recoil or wreckage.
        const picked=selected!=null&&!training.has(selected)&&!tour&&!skip&&!motions.has(selected)&&!combat?.has(selected)&&!deaths?.has(selected)
          ?fleets.get(selected):null;
        if(shipPick.sync(time,picked,selectedAt))dirty=true;
        if(fortWork.sync(st,time,selected,selectedAt,training,motions,combat,deaths,tour||skip))dirty=true;
        if(training.sync(st,time,motions,combat,deaths,tour||skip))dirty=true;
        if(workDetail.sync(st,time,skip))dirty=true;
        const garrisons=new Map();
        woods.begin(time,selected);
        const riding=cavalry.sync(st,motions,facings,time,combat,deaths,garrisons,training);
        const driving=armor.sync(st,motions,facings,time,combat,deaths,garrisons,training);
        if(fieldDrill.update(st,time,motions,infantry.models,r.altitude))dirty=true;
        const marching=infantry.sync(st,motions,facings,time,combat,deaths,garrisons,fieldDrill.posts,training);
        const firing=batteries.sync(st,motions,facings,time,combat,deaths,garrisons,training);
        if(woods.sync(garrisons))dirty=true;
        if(marchDust(st,motions,time,skip||tour))dirty=true;
        const shooting=broadside.sync(time,combat,deaths,motions);
        const dying=loss.sync(time,deaths,formations);
        return dying||shooting||firing||riding||marching||driving||dirty;
      }
      let animatedSites=false;
      function animateSites(rect,time,near,allowMotion){
        const animate=near&&allowMotion;
        const visible=({x,z})=>x>=rect.left&&x<=rect.left+rect.width&&z>=rect.top&&z<=rect.top+rect.height;
        const redraw=animatedSites;animatedSites=cityFlags.animate(rect,time,near);
        animatedSites=woods.animate(rect,time,animate)||woods.moving||animatedSites;
        if(!redraw&&!animate)return animatedSites;
        for(const [id,plot] of plots){
          if(!plot.details)continue;
          const show=animate&&visible(plot.origin)&&!plot.weight&&!upgrades.has(id);
          plot.details(time*.001+id*.72,show);
          animatedSites||=show;
        }
        if(animate)for(const model of cavalry.models.values()){
          if(!model.userData.guard)continue;
          if(!visible(model.position))continue;
          model.children[1].userData.flutter?.(time*.001,0);animatedSites=true;
        }
        if(animate)for(const model of batteries.models.values()){
          const e=model.userData.escort;
          if(!e?.root.visible||e.weight!==1||e.actors[0].walk)continue;
          if(!visible(model.position))continue;
          e.actors[0].update({time:time*.001,cover:e.actors[0].cover});animatedSites=true;
        }
        if(animate)for(const [id,model] of infantry.models){
          const d=model.userData;
          if(d.guard!==1||d.onGate||!d.colours?.root.visible||d.impact)continue;
          if(!visible(model.position))continue;
          d.colours.update({time:time*.001,cover:garrison.cover(id)});animatedSites=true;
        }
        return animatedSites||redraw;
      }
      const animations=[wildfire,workDetail,fortWork,training,shipPick,garrison,garrisonImpact,
        batteries,cavalry,infantry,armor,fieldDrill,upgrades,broadside];
      function clearPresentation(){
        training.clear();fortWork.clear();wildfire.clear();
        garrison.clear();cityFlags.reset();garrisonImpact.clear();
      }
      const formations=[fleets,keeps,infantry.models,cavalry.models,armor.models,batteries.models];
      // Inspection hides only the unit meshes. Keep the original full-size site.
      function renderTowns(renderer){
        const hidden=[],moved=[];
        try{
          woods.camps.visible=false;
          for(const group of formations){
            if(group===keeps)continue;
            for(const model of group.values())if(model.visible){
              hidden.push(model);model.visible=false;
            }
          }
          for(const {mesh,origin,weight} of plots.values())if(weight){
            moved.push([mesh,mesh.position.clone(),mesh.scale.clone(),mesh.visible]);
            mesh.position.copy(origin);mesh.scale.setScalar(1);mesh.visible=true;
          }
          renderer.render(scene,camera);
        }finally{
          woods.camps.visible=true;
          for(const model of hidden)model.visible=true;
          for(const [mesh,pos,scale,visible] of moved){
            mesh.position.copy(pos);mesh.scale.copy(scale);mesh.visible=visible;
          }
        }
      }
      let lastLight='';
      function illuminate(x,y,span){
        if(!wide)return false;
        const scale=Math.min(3.32*sample,Math.max(.66,Math.ceil(span/256)*256/1010));
        const ax=Math.round(x/192)*192,ay=Math.round(y/192)*192;
        const key=[ax,ay,scale].join('/');
        if(lastLight===key)return false;
        lastLight=key;
        sun.position.set(ax-920*scale,820*scale,ay+317*scale);
        sun.target.position.set(ax,0,ay);
        const distance=1010*scale;
        Object.assign(sun.shadow.camera,{left:-distance,right:distance,top:distance,bottom:-distance,far:2750*scale});
        sun.shadow.camera.updateProjectionMatrix();return true;
      }
      function working(cell,id){
        return workDetail.has(cell)||fortWork.pose(id)?.kind==='build';
      }
      function release(){
        fortWork.clear();wildfire.dispose();workDetail.clear();seaMotion.dispose();
        training.clear();cityFlags.clear();upgrades.clear();garrison.clear();garrisonImpact.clear();broadside.clear();loss.sync(0,null,[]);
        sun.shadow.dispose();discard(scene);scene.clear();
      }
      return {scenario:s.scenario,scene,camera,sync,clearPresentation,
        get moving(){return animatedSites||animations.some(animation=>animation.moving);},
        training,seaMotion,wildfire,fortWork,workDetail,working,get shipsMoving(){return shipPick.moving;},animateSites,get animatedSites(){return animatedSites;},renderTowns,garrison,cityFlags,garrisonImpact,plot:i=>plots.get(i),court:i=>plots.get(i)?.yard,illuminate,release,batteries,cavalry,infantry,armor,fieldDrill,upgrades,keeps,loss,broadside,get streams(){return streams;},altitude:r.altitude,active:r.active,positions,fleets,landmarks,defenses,bearings,bridges,routeHeight,projection};
    }
    return create(state,tiles);
  }
  return {bounds,create:build};
})();

window.GloryTerrainTypes={"world1805": "AwEBAQEDAQEBAQEDAwMDAwMDAwMDAwMDAwMDAwMDAQMDAwMDAwMDAwMDAQEBAQEBAQEDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAQEBAwEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwEBAwMBAQEBAQEDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAQEBAQEDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAQMDAwMBAQEBAQEBAwMDAwMBAQMDAQMDAwEDAwEBAQMDAwEBAwMBAwEBAwMDAwMDAwMDAwMDAwMDAwMDAQEBAQEBAQMDAwMDAwMDAwEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAwMDAwMDAwMDAwMDAwMDAwEBAQEBAQEBAQEBAwMBAwMDAQMDAwMDAwMDAwMDAwEDAQEDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwEBAwMDAwMDAwMDAwMBAwEBAwMBAwMDAwMBAQEBAQEBAQMDAwMDAwMDAwMDAwMDAwMDAwMDAQEBAQEDAwMDAwEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAwMBAQEJCQkJAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwEDAQMDAwMDAwMDAwEDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMBAQMDAwMDAwMBAQMDAwMDAwMDAQMDAQEBAQEBAQEBAQEBAQEBAQMDAwMDAQEBAQMDAwMDAwMBAQMDAwMDAQEBAQMBAQEDAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQkJCQMDAwMDAwMDAwMDAwMDAwMDAwEBAwMDAQMDAwMJCQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAQMBAwMDAwMDAwMDAQMDAwMDAwMDAQMDAQEBAQEBAQEDAwMDAwMDAwMDAwMDAQEDAwMDAwMBAQMBAQEDAwMBAQEBAQEDAwMDAwMBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQkJCQkJAwMDAwMDAwMDAwMBAQEBAwMDAwMDAwMDAwEBAQMDAwMJCQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAQEBAQMDAwMDAwMDAwMDAwMDAwEBAwMBAwMDAwEBAQEBAQEBAQEBAQEBAwMDAwMDAwMDAwMDAQEBAQEDAwEBAQEBAQMDAwMBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQkJCAkJCQkJAwMDAwMBAwMDAwMDAwEBAwMDAwMDAwMDAwMDAwMDAwMDAwMJCQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAQEBAQMDAwMDAwMDAwMDAwEDAwEBAQEBAQMBAQEBAQEBAQEBAQEBAQEBAQEBAQMDAwMDAwEDAwEBAQEBAwMBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEJCQkJCQkJCQMDAwMDAwMDAwMDAwMBAQEDAwMDAwEBAQMDAwMDAwMDAwMDAwMDCQkDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAQEBAwMDAwMDAwMDAwEDAwMDAQEBAQEBAQEBAwMBAQMDAwMDAwMDAwMDAwEBAQEBAQEBAQMDAQEBAQEDAwEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQkJAwMDAQMDAwMDAwMDAwMDAQEBAQEDAwMDAQMBAQMDAwMBAwMDAwMDAwMJCQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMBAQEBAwMDAQMDAwMDAwEDAwMDAQEBAQEBAQEBAQEBAQEDAwMDAwMDAwMDAwMDAwMBAQEBAQEBAQEBAQEBAwEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQMDAwMDAwMDAwMDAwMDAwMDAQEBAQEDAwMDAQMBAwEBAQMDAQMDAwMDAwMDCQADAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMBAQEBAwMDAwEDAwMDAwMDAwMBAQEBAQEBAQEBAQEBAQEBAwMDAwMDAwMDAwMDAwMDAQEBAQEBAQEBAQEBAwEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMBAQEBAQEBAQEBAQMDAwMDAwMDAwMDAwMJAAMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwEDAQEBAQEBAQMDAQEBAwMDAwMDAQMDAQEBAQEBAQEBAQEBAQEDAwMDAwMDAwMDAwMDAwMDAwEBAQEDAwEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAwEBAQEBAQEBAQEBAwMDAwMDAQEDAwMDAQEBAwMDAQEAAQEBAQEBAQMDAwMDAwMDAwMDAwMBAwMDAwMDCQADAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwEBAQEDAQEBAQEBAQMBAQEBAwMDAwMDAQMDAQEBAQEBAQEBAQEBAQMDAwMDAwMDAwMDAwMDAwMDAwMDAQMDAwMBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAwMDAQEBAQEBAQEBAQEBAwMDAQEBAQEDAwEBAQMDAQMDAwMBAQEBAQEDAQMDAwEDAwMDAwMDAwEDAwMDAwMJAAMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAQEBAQEDAQEBAQEBAQEDAQEBAwMDAwMDAwMDAQEBAQEBAQEBAQEBAQEBAQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAwMBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQMDAwMDAwMDAwMBAQEDAQEBAQEDAwMDAwMDAwMDAwMDAwMDAwMDCQADAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAQEBAQEDAQEBAQEBAQMDAQEBAwMDAwMDAwEDAwEBAQEBAQEBAQEBAQEBAQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAwMDAwMBAQEBAQEBAQEBAQEBAwMDAQEBAQMDAwMDAwMDAwEBAQEBAQEDAQMDAwMDAwMDAwMDAwMDAwMDAwMJCQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMBAQEBAQMBAQEBAQEBAQEBAQEBAQMDAwMDAwMDAwMBAQEBAQEBAQEDAwEBAQEBAwMDAwMDAwMDAwMDAwEDAwMDAwMBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQMDAwEBAQEBAQEBAQEBAQEBAAAAAAMBAQEDAwMDAwMDAwEBAQEBAQEDAwMDAwMDAwMDAwMDAwMDAwMDAwMJCQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMBAQEBAQMDAQEBAQEBAQEBAQEBAwMDAwMBAwMDAwMDAQEBAQEBAQMBAQEBAQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEDAwMDAwEBAQEBAQEBAQEBAQEDAwMBAwEBAwEBAwADAQEBAQEBAQEBAQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMJAAMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwEBAQEBAQMBAQEBAQEBAQEBAQEBAQMDAwMDAwMBAwMDAwMDAQEBAQEBAQEDAwMDAwMDAwMDAwEDAwMDAwMDAwMDAwMDAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQMDAQMDAwMDAQEBAQEBAQEBAQEBAwMDAwEAAAABAQEBAQMBAQEBAQEBAQMDAwMDAwMDAwMDAwMDAwMDAwMDAQMJCQMDAwMDAwAAAwMDAAAAAAMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAQMDAwMDAwMDAwMDAwMDAwMDAwMDAwEBAQEBAQMDAwEBAQEBAQEBAQEBAQAGBgYGBgYGAAYGAAAABgEBAQEGBgYABgYGBgYGBgYAAAAGBgYBBgYAAAYBBgAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBBgYGAQEGBgYGBgEBAQEBAQEBAQEBBgYBAQEBAQEBBgEBAQEBAQEGBgABBgYGAAYGBgYGAAAGBgYGAAYAAAYAAAgJAAAAAAAAAAAAAAAAAAAAAAYGBgYGBgYGBgAGBgAGBgYGBgYGBgYBAAYGBgAGBgYABgAGBgYGBgYGBgYABgEBAQEBAQYBAQEBAQEBAQEBAQEBAQEGBgYGBgAABgAABgYGBgEBAQEBBgYGAAYBBgYGAAAGBgYGBgYGBgAGBgYGAQYABgEBAQEBAQEBAQEBAQEBAQEBAQEGAAYGAQYBAAAGBgYBAQEBAQEBAQEBBgYGBgYBAQYGBgEBAQEBAAYGBgYGAAYABgYGBgYGBgAGBgYABgYGBgAGAAAJAAAAAAAAAAAAAAAAAAAAAAYAAAAGAAYABgYABgYABgAGBgYABgYBAQYGBgYGAAYGBgAGAAYGBgYAAAYGAAYGAQEBAQYGAQEBAQEBAQEBAQEBAQYICAAGBgEGBgYGBgYAAAEBAQEBBgYGAQEBAQEGAAYAAAYGAQAGAAYGBgABAAYABgEBAQEBAQEBAQEBAQEBAQEBAQAGAAYGAQEBBgYGAAYBAQEBAQEBAQYGBgYGBgYABgAGAAYGBgYABgYGBgYGBgYGBgYGAAYGAAYGBgYGBgYGBgYAAAgJAAAAAAAAAAAAAAAAAAAAAAAABgYAAAAGAAYGAAYGBgAGAAYGAAEBBgYGBgYABgYABgYGBgYGBgAGBgYGBgYGAQEBAQYBAQEBAQEBAQEBAQEBAQEICAYAAAYGBgYGAAYABgYGAQEBBgYGBgAGBgAABgAAAAYGAAAGBgYGBgYGBgYGBgABAQEBAQEBAQEBAQEBAQEBAQEBBgAAAQYGBgYABgYAAQEBAQEBAQAGBgAGBgAABgYGBgYABgAABgYABgYGBgYABgAGBgAGBgAAAAYABgYGBgYAAAAJAAAAAAYGAAAAAAAAAAAAAAAGBgYGBgYGBgAGBgAABgYGBgYGBgEGAAYGBgAGBgAGBgYABgYABgYGBgYGBgYGBgEBAQABAQEBAQEBAQEBAQEBAQAICAAAAAEABgYABgYAAAEGAQEBBgYGBgYGAAYAAAYGBgYAAAEGBgYGBgYGBgYGBgEBAQEBAQEBAQEBAQEBAQEBAQEGAAYGAQYGAAAABgYGBgEBAQEABgYGBgYGBgYGAAAABgYGBgAGBgYABgYAAAAGAAAABgAABgYGBgYGBgYABgAGAAAJAAAAAAAAAAAAAAAAAAAAAAAGBgYAAAYGBgAGBgAABgYGBgYGAQYABgAGBgYAAAAGAAYAAAYGBgYGBgYABgYGAQEBAQYBAQEBAQYBAQEBAQEBAQAICAgAAAYGBgYGBgAGBgYGAQEBAQYGAAYABgYAAAYGBgYGAAAGBgAGAAAGBgYGBgEBAQEBAQEBAQEBAQEBAQEBAQEGBgYBAQYAAAYGBgYGAAEBAQEABgAGBgYGAAYGAAAABgYGBgAGBgYGBgYGBgYABgAGBgYABgYGBgYGBgYGBgAAAAADAAAAAAAAAAAAAAAAAAAAAAAGAAAGBgYGAAAGBgYGBgAGBgABAAAABgYGAAYGBgYGAAAABgAGBgYGBgYGBgYGBgEBAQEBAQEBBgEBAQEBAQEBAQEDAwYAAAEGBgYGAAYGBgYAAQEBBgYGBgAGBgYABgYABgAGBgYGAQEGBgYGBgYGAAEBAQEBAQEBAQEBAQEBAQEBAQYGAQEBBgYABgYGBgYGAQEBAQAGBgYGBgYGBgAABgAAAAAGBgYAAAYGAAAGBgAGBgYGBgYGBgAGBgAABgYGAAAAAAAAAAAAAAAABgAAAAAAAAAABgYGAAYAAAYGBgYGBgAGBgYGAQEGBgYABgAGAAYGBgYGAAYGAAYGBgYGAAAGBgYAAQEBAQEBAQEBAQEBAQEBAQEBAQEJAwgAAAYGAAAGAAYGBgYGAAEGBgAGBgEGBgYGBgYAAQAGBgYGBgEBBgYGBgYGBgEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAYGBgYGBgEBBgYABgAGAAYABgYGBgAAAAAABgYGAAYGBgYABgYGAAYGBgYGBgYGBgYGBgAGAAAGAAAIAAAAAAAAAAAAAAAAAAAAAAYGBgAGAAAABgYGAAYAAAYGAAYABgYGBgYAAAYGBgYAAAAGBgAGBgAGAAYGAAYAAQEBAQEBAQEBAQEBAQEBAQEBAQEJCQgAAAAGBgYGBgYGBgYAAAAGBgAGBgYGAAYGBgEABgYGAAAGBgEAAAAGBgAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAAAAYABgYGAQAGBgYABgYGBgYGAAYGBgYABgYGBgYGAAYGCAgIBgYGAAYGBgYGBgYGBgYAAAYAAAAAAAAAAAAAAAAAAAYGBgAAAAAGAAYICAgIBgYGBgYGBgYGAAYGAAAGBgYGBgYABgYABgYGBgYGAAAABgYAAAYGAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEJCQMAAAAGBgYGBgAGBgYGBgYGAAYABgYABgYAAAEGBgYGAAYGAAYGBgYGAAYAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAGBgAGAAYABgYGBgYABgYGBgYGAAYABgYGCAgDCAAGBgAGAAAABgYGAAYGBgAAAAAGAAAAAAAAAAEAAAAGBgAABgAGAAgIAwMICAYGAQYABgYGAAYGBgYGBgAGAAYGBgAGBgYGBgYGBgAGAAAABgYGBgYGBgEBAQABAQEBAQEBAQEBAQEBAQEJCQMAAAYAAAEGBgYGBgYGAAYABgYGBgAGBgYGAAYGBgYGBgYGBgYGAAEBAQEBBgEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBgAGAAYABgAGAAYABgYGBgAGAAYGBgAGBgYICAMDCAYGAAAGBgAABgAGBgAAAAAAAAAAAAAAAAAAAAAAAAAAAAYAAAAACAgDCQMDCAgICAYGBgYGBgYGBgYGBgYABgYAAAYGBgYGBgYGBgYABgYGBgYABgYABgEBAQEBAQEBAQEBAQEBAQEBAQEJCQkABgAGAAAGBgYGBgYGBgYGBgAGAAYGBgYABgYGBgYGBgYBBgYGBgEBAQYBAQYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEGBgEBBgYGAAYGAAAGBgYAAAAAAAYGBgYABgYGBgAICAMJCQgIAAYGBgYABgYAAAAAAAAAAAAABgAAAAAAAAAAAAAGAAYGBgAABgEDCQkJCQMDAwgGAAYGBgYGBgYAAAYGBgYGBgYGBgYABgYAAAYGBgYGBgYGBgAABgEBAQEBAQEBAQEBAQEBAQEBAQEJCQkAAAAAAAYGBgAABgAGAAYGAAYGAAYGBgYGAAYABgYABgYGAAYBAQYGAQYBBgABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEGBgYGBgYABgAGBgYGBgYAAAAABgYGBgAACAgICAYIAwkJCQgIAAYGAAYGBgYAAQAAAAAAAAAABgAAAAAAAAAAAAYABgYGAAYGCAEJCQkJCQkJAQMICAAGAAYAAAYGAAYABgYGBgYGAAAGAQYGBgAGBgYGBgYGAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkDAAAAAAYBAQYGBgYGAAEBBgYABgAABgYGAAYGBgYGBgAGBgEBBgAAAAEBAQYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEABgEBBgYGAAAGAAYGAAYGBgYGBgYGBgAAAAAICAgICAAGAAMJCQkDCAYGBgAGBgYGAAAAAAAAAAAABgAAAAAABgAABgAGAAAGBgYGCAEJCQkJCQkJCQkJAwgICAgIBgYGAAAAAAYGBgAGBgYGBgYGAAYABgAABgYGAAAGBgABAQEBAQEBAQEBAQEBAQEBAQEJCQkIAAAAAAEBBgYBAAYAAAAGBgYGBgYGBgEBAQYGBgYGAAYGBgYGBgYGAQEBBgYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAABgYGBgAABgAABgYABgYGAAAABgYGBgAGCAgICAMDCAgICAMJCQkDCAYGBgYGBgYAAAAAAAAGAAAGBgAAAAAGAAAAAAYGAAYGAAAGCAMJCQkJCQkBCQkJCQMDAwMICAYGAAAAAAAABgYGAAYGBgYGBgYGBgYGBgYAAAYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJAAYGAAEBAQEGBgYGBgYABgYABgAGBgAGBgYABgYGAAAGAAYGBgABAAEBBgYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQYGBgYGBgAGAAAAAAYABgAGBgYGBgAABgAICAgDCQkJCQMIAAAICQkACQgIAAYGAAAAAAAAAAAGAAAGBgYGBgAABgAGBgYGBgAGBgYGBggDCQkJCQkJCQkJCQkJCQkJAwgIBgAAAAYGBgYGBgYGAQYABgYABgYGBgAGBgYGBgEBAQEBAQEBAQEBAQEBAQEBAQEJCQkIAAAAAQEBAQEABgYGBgYGBgYGBgEGBgYGAAYGAAYGAAYGBgAGAAAAAQEBBgYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBgYGBgYGBgYGBgAGAAYGAAEICAgICAMDCQkJCQkJCQMIAAAICQAJCQgGAAAGAAAAAAABAAAAAAAGBgAGAAYGAAAABgYGAAAGBgYGBggDCQkJCQkJCQkJCQkJCQkJAwgAAAAAAAAGBgYABgAGBgYGBgYGBgYABgYGBgABAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJAAAAAAEBAQEGBgAGAAYGAAYGBgYGBgYGBgYGBgYAAAYGAAYGAAYAAQEAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEGBgYABgYGAAYGBgYGCAgIAwMDCQkJCQkJCQkJCQkDCAYGAAAJCQkDCAYGAAAAAAAAAAYAAAAGBgYGAAYAAAAABgYABgYGAAAGAAgICAMDAwkJCQkJCQkJCQkJCQMIBgAAAAAABgYGAAYGBgYGBgYGBgYGBgYABgYBBgEBAQEBAQEBAQEBAQEBAQEBAQEJCQkICAAGAQEBAQEGBgAGBgYGBgAABgYGAQYGAAYGBgYAAAYGAAYGAAYGBgEGAQYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEABgAGBgYGBgYGBggACQkJCQkJCQkJCQkJCQkJCQMIAQAGAAMJCQkDCAYAAAAAAAAAAAEAAAAGBgYGBgAGAAAABgABBgYBBgYGBggICAgICAMDCQkJCQkJCQkJCQgGBgYGBgYGBgYGBgYGAAYGBgYGAAYGBgYGBgEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJAAAGBgAAAQYBBgYAAAYABgYABgYGBgYGBgYABgYAAAAGBgYABgAGAQYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBgYGBgYGBgYGCAEDCQkJCQkJCQkJCQkJCQkJCQkIBgYABgADCQkJCQgAAAABAAAAAAEAAAAGBgAAAQYGBgYGBgEABgEBBgAAAAYGCAgICAgICAMDAwMJCQkJCQgIBgAGBgYAAAYGAAYGBgYGAAYGBgYGBgYGBgYBBgEBAQEBAQEBAQEBAQEBAQEBAQEJCQkDAAAGBgAGBgEBAQEABgYABgYGBgAGBgYGAAYGBgAGAAYGAAYGBgAAAAYGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBgYABgAGAAYIAwkJCQkJCQgJCQkJCQkJAwMICAAGAAAABgAIAwkJCQgAAAEBAQABAQEAAAAABgYABgYGAAYGBgYGAAYGBgYBAAYABgYGBgYACAgICAMDCQkJAwgGAAAAAAAABgYGBgYGAAYGBgYABgYGBgYGBgEBAQEGAQEBAQEBAQEBAQEBAQEBAQEBCQkJCAAGBgYGAQEBAQEBAQYGBgAGBgAGBgYABgYGAAYGBgYGBgYGAQYAAQYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQYGBgYGBgAIAwkJCQkJCQkJCQkJAAMDCAgICAgAAAAAAAYGCAMJCQkAAAEBAQAGAQEGAAAABgYGAAYABgAGBgEGAAYGAAYGBgAGBgYABgYABggGBggIAwkDAwgIBgAABgYGAAYGBgAGBgYGBgYGBgYGBgYGBgYBAQEBAQEBAQEBAQEBAQEBAQEBAQEJCQkJAAYABgYBAQYGAQEBAQYABgAGAAYGAAAGBgYGBggICAAGAAYGBgEBBgYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBgYGBgAGBgAICQkJCQkAAAADAwEBAQAAAQYGBgYGBgAABgYGAAMJCQAGAQEBAQYGBgYAAAYGBgYBBgYGBgYGAAYGAAYGAAYGAAYGBgAGBgAICAAGBgYGCAgICAgGBgYGBgAABgYABgYGBgYGBgYGBgYAAAEGBgEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJAwAGBgYAAQEAAQEGAQEABgAABgYGBgYGBgYBCAgICAgICAAGBgEBBgABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQYABgYGBgYICQkJCQkJAwAAAAYGAQEGAAYGAAYGBgAACAYGBggDCQAIAAEBAQEGAQEGBgAGAAAGBgAAAAYAAAYAAAYABgAGAAYGBggICAgICAgGBgAGBggICAYGBgYGBgYGAAYGAAYGBgYABgYGAAYGBgYAAAEBAAEBAQEBAQEBAQEBAQEBAQEBAQEJCQkJCAYGBgABBgYGAQEGAQYBBgYAAAAGBgAACAgIAwkJAwMIAAYAAQEGAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAABgAGAAYICQkDCAADCAgIBgEBAQEBAQYGAAYABggDCAgGBggDAAABAQEBAQYBAQEICAAABgYGBgAGAAYGBgYGBgYGBgYGBgYGAAgICAgDAwgGBgAGBgAGBgYGBgYABgAABgYGBgYGBgYGBgYGAAYGBgYGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJAAAABgYAAQYGAQEGBgYBAAYGBgYGAQAGCAgICQkJCQkDCAgGAQEABgEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAEAAQEBAQIAwkJAQgJCQMIBAABAQEBAQEEBAQEBAgDAwgEBAAIAAAAAQEBAQEBAQEBAwgABgYGBgAGBgYABgYGBgYABgYGBgYICAgIAwMJCQMIBgYAAAAAAAQEAAQEBAQEAAAEAAQABAQEAAQEBAQABAQEAAEBBAEBAQEBAQEBAQEBAQEBAQEBAQEJCQkJCAAGBgYBAAYBAQEGAAYGBgEBBgEABggICAgJCQkJCQgIAQEBAQYGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBAQEBAAEBAAACAgBAQEJCQgICAQBAQEBAQAEBAAECAgJCAgIBAQIBAQBAQEBAQEBAQEBCQAGBgYGBgYGAAYABgYABgYAAAAGBggICAgJCQkJCQgGBgAGAAAAAAQABAAEBAAABAQEBAQEBAAAAAQEBAAEBAAEAQEBBgEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCAAGBgYGAQYABgEAAAYGAQEBAQEAAAgICAgBCQkJCQkBCAEBAQEGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAQEBAAEBAQACAgEAQEBCQkICAQEBAEBAQEBBAQEBAgICQgIAAQACAQAAQEBAQEBAQEBCQgABgYGBgYGBgYGBgAAAAYGAAYAAAgICAgJCQkJCQkIAAAAAAAABgQEBAQEBAQABAQEBAAEBAAABAQEBAQEBAQEAQEBBgYBAQEBAQEBAQEBAQEBAQEBAQEJAQkJCAAGBgABBgYGAQEGBgEBAQEBAQEGBggICAkJCQkJCQgBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBAAEBAQBAAEECAgICAgIAAEEBAEBAQEBCQkJCAQABAEBAQEBAQEEAAgJCQgIBAAEBAQBAQEBAQEBAQEBCQgGBgYGAAYGBgYGBgYGBgAAAAYICAgICQkJCQkJCQgGBgYAAAAABAQEBAQEBAAEBAQEBAQEBAAABAQABAQEBAQEAQEBBgEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCAYGBgYBAQYGBgEGBgABAAYGAAYAAQgICAkJCQkJCAgBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBAAEBAQEBAgICAgICAgICAEBAQEBAQEBCQkJCQgEAAQBAQEBAQEEBAgICQkIAAAEAAQBAQEBAQEBAQEBAQkIBgAABgYGBgAGBgYGAAYAAAYICAgICQkJCQkJCQkIBgYAAAAAAAQAAAAEBAQABAAEAAQAAAAAAAQABAQEAAQEAQEBBAYBAQEBAQEBAQEBAQEBAQEBAQEICQkJCAYGBgABAQYGBgYABgYBBgYGAAEICAgICQkJCQkICAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAAQABAAICAkJCQkJCQkJAQEBAQEBAQEBAQkJCQgIBAQBAQEBAQEBBAQICQkICAQEBAQBAQEBAQEBAQEBAQkGBgYGAAYABgYABgYGBgYICAgICAkJCQkJCQkJCAgGBgAAAAAAAAAEBAAEBAQEBAQAAAAEAAAABAQEAAAEBAQBAQEEBgEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQAGAAYGAQYGAQEBAQEABgYGCAgICAgJCQkJCQkICAYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAABAQECAkJCQkJCQkJCQEBAQEBAAQBAQEBCQkJAAQAAAEBAQEBAQEBCAkJCQgEBAQBAQEBAQEBAQEBAQkJBgYBAAYGBgAGCAgIAQEICAkJCQkJCQkJCQkJCQgIAAAAAAAABgQEBAQAAAAEBAQEBAAEAAQABAQAAAQEBAEBAQEBBgEBAQEBAQEBAQEBAQEBAQEBAQEICQkJCAAGBgYBBgAGAQEGBgYGBggICAgJCQkJCQkJCQgIBgYAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEABAQECAAICAgICAgJCQkJAQEBAQEBAAEBAQEBAQkJCQgABAQEBAEBAQEBBAgJCQgIBAQBAQEBAAAEAQEBAQkJAAYGBgYGBgYIAQkJCQkJCQkJCQkJCQkJCAgICAYGBgYAAAAGBAAABAQABAQEBAQAAAQEBAQEBAQEAAAEAQEBAQEEAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQgABgYGBgAGBgYGBgYGCAgICAkJCQkJCQkJAAgAAQYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBAQICAgICAgICAgICAgBAQEBAQEBAQEBAQEBAQEBCQkICAAEAAEBAQEBBAQICQkIBAAEAQEBBAAABAEBAQgJCAYGAAAGBgYICAkJCQkJCQkJCQkJCAgICAgICAgABgYGAAYAAAAABAQEBAQEAAAEAAQEBAAABAQEAAQAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEICQkJCQAGBgYABgYGBgYGBgYICAgICAkJCQkJCAgIAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBAgICQgICAgICAgIAQEBAQEBAQEBBAEBAQEBAQEBAQEJAAQEBAQEAQEBBAQICQgEAAEBBAQEBAQEBAQEBAkJCAAGAAAAAAYICQkJCQkJCQkJCQgIAAgICAgICAgICAgGCAgGAAAABAQEBAQEBAQEBAAEAAQEBAQEBAAEAQEBAQEEAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAkJCQAIBgYAAAAGBgAABgYACAgICAkJCQkICAgGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAICQkJCQkJCQkIAQEBAQEBAQEBAAABAQEBAQEBAQEBCQgIBAQEAAQBBAAECAEBAQEBBAQEBAAICAQICAgJCQgAAAAAAAYICQkJCQkJCQkJCQgIAAAIBgAICAgICAgICAgIAAAAAAAEBAQAAAAAAAQABAAEBAEABAQEAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEACQkJAAAABgAABgYGBgAAAAAICAgICQAJCAgIBgEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEEAAgJCQkJCQkJCQkBAQEBAQEBAQEABAEBAQEBAQEBAQEBAQgIBAQBAQABAAQECAEBAQQEAAQICAgICAgICAgJCQAAAAAAAAgJCQkJCQkICAgICAgIAAYGBggICAgICAgICAgIAAAAAAAAAAAAAAAAAAAEBAQEAQQEBAABAQEBAQEEAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAkJCQgABgYAAAYGBgYAAAAICAgICQkICAgAAAYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAICQkJCQkJCQkIAQEBAQEBAQEBBAQBAQEBAQEBAQEBAQEBAQgBAQEBBAAEBAEBAQQECAgICAgICAgICQkJCQgAAAAAAAAICQkJCAgICAgICAgGBgYGAAgICAgICAgICAgICAAAAAAAAAAAAAAAAAAAAAQBAQQBBAQBAQEBAQEBBAEBAQEBAQEBAQEBAQEBAQEBAQEACAkJCAAAAAAAAAYGAAYACAgICAkJCAgICAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEEAAgICAkJCQkJCQgBAQEBAQEBAQEABAEBAQEBAQEBAQEBAQEBCQgEAQEBBAAEAQEBAQQICAgIAAgJCQkJCQkICAAAAAAAAAgICQkICAgAAAAACAYIBgAICAgICAgICAgICAgICAAAAAAAAAAAAAAAAAAAAAQBAQQBBAEBAQEBAQEEAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAkJCQgAAAYABgAABgAACAgICAkJCAgIAAEGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAAAACAgICAgICAgBAQEBAQEBAQEBAQQBAQEBAQEBAQEBAQEBAQkIAQEBAQQEBAEBBAAICAkJCQkJCQkJCQkJCAYAAAAAAAgICAgIAAAAAAAAAAYICAgICAgICAgICAkJCAgICAgAAAAAAAAAAAAAAAAABAEBAQEBAAQBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEACAkJCQAABgYAAAAAAAAICAgJCQgICAAAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEEAAAAAAgICAgICAABBAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAgBAQEBAQQEAQEBAQgICQkJCQkJCQkJCQkJCAAAAAAICAgICAgAAAAAAAAAAAgICAgICAgICAgJCQkJCAgICAgAAAAAAAAAAAAAAAAAAQEBAQEBBAABAQEBAQEEAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAkJCQgAAAYGAAAAAAgICAkJCQkICAAAAAYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAAAAAAAAAAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQgBAQEBAQQEAAABBAgICQkJCQkJCQkJCQkJCAAABgAACAgICAgICAAAAAAAAAgICAgICAgICAgJCQkJCQgICAgIAAAAAAAAAAAAAAAABAEBAQEBBAABAQEBAQEAAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAkJCQAAAAYGBgAACAgJCQkJCQAAAAABBgEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAAAAAAAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQEEAAAABAQBAQEBAQEBAQQEAQQBAQgJCQkJCQkJCQkJCQkIBgAAAAAICQkJCAgICAgICAgICAgICAgICAgJCQkJCQkJCQkICAgIAAAAAAAAAAAAAAAABAEBAQEEBAQBAQEBAQEEAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAkJCQAIAAAABgAICAgJCQkJCAgAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAAAAAAAAAEBAQBAQEBAQEBAQEBAQEBAQEBAQEBAAQEBAQBAQEBAQEBAQEABAEBAQQICQkJCQkJCQkJCQkICAAAAAgACQkJCQgICAgICAgICAgICAgIAQgJCQkJCQkJCQkJCAgICAAAAAAAAAAAAAAAAAQBBAEBAQQEAQEBAQQAAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAkJCQkAAAAAAAAICAkJCQkJCAAAAAAGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEEAAAAAAAAAAQBAQEBAQEBAQEBAQEBBAQBAQEBAQEBAQAABAEBAQEBAQEBAQEAAQEBAQgICQkJCQkJCQkICAgICAAACAgACQkJCQgICAgICAgICAgICAgJCAkJCQkJCQkBCQkJCAgIAAAAAAAAAAAAAAAAAAEEBAQBAQABAQEBAQQEAQEBAQEBAQEBAQEBAQEBAQEBAQEBBgkJCQAIAAAAAAAICAkJCQkJAAAAAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAEAAEBAQEBAQEBAAAAAQAEBAQEAAQBAQEBAQEBAQQBAQEBAQEBAQEBBAEEAQEBCAgBCAgICAgICAgJCAAAAAgICQkJCQkICAgICAgICAgICAkJCQkJCQkJCQkJCQkJCAgICAAAAAAAAAAAAAAAAAAAAAEBAQQEAQEBAQQAAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAkJCQkIAAAAAAYICQkJCQkIAAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAQEBAQEBAQEBAAAACAgIAAQAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQQBCAEBCAgBAAgICAkJAAAACAgICQkJCQkJCAgICAgICAgJCQkJCQkJCQkJCQkJCQkJCAgIAAAAAAAAAAAAAAAAAAAEAQEBBAABAQEBBAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAgJCQkAAAAAAAgICQkJCQAICAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAICAgICAAAAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAACAAJCQgACAgICQkJCQkJCQkICAgICAkJCQkJCQkJCQkJCQkJCQkJCAgICAgIAAAAAAAAAAAAAAAAAQEBAQAEAQEBAQAEAQEBAQEBAQEBAQEBAQEBAQEBAQEBBgkJCQAIAAAAAAgJCQkICAgAAAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAEBAQEBAAAICAgJCQkJCAAAAAAAAAQBAQEBAQEBAQEBAQEBAQEBAQEBBAEBAQEBAQEBAQEBAAAAAAkJCAAACAgJCQkJCQkJCQkJCQkICQkJCQkJCQkJCQkJCQkJCQkJCAgICAgICAAAAAAAAAAAAAABAQEBAAABAQQEAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQgJCQkAAAAAAAgICQkIAAAAAAAAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAAAAAAAAgICAkJCQkJCQAAAAAAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEEAQEBAQEBAAABAQAAAAgJCQgACAgICQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQEJCQkJCAgICAkJCAgIAAAAAAAAAAABAQEBAQAEAQEAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAgJCQgAAAAAAAgICAgAAAAAAAAAAQABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAAAAAAAICAgJCQkJCQkJCAAAAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAAAAgJCQAACAgICQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCAgICQkJCAgIAAAAAAAAAAABAQEBAAEEAQABAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQgICQkAAAAABAAIAAgIAAAAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAAAAAAgICAgJCQkJCQkICAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAAAAgJCQAAAAgICAkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCAgACQkJCQgICAAAAAAAAAAAAQEBAQEBAQAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQgJCQAAAAAABAAAAAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAABwgICAgJCQkJCQkJCAgAAAAAAAAAAQQBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAAAAAJCQgAAAgICAkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQAICAgJCQkJCAgICAAAAAAAAAAAAQEBAQEBAQAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAICAgAAAAAAAQAAAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAHBwcHCQkJCQkJCQkICAAAAAAAAAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAcHBwAICQgHBwcICAgICQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCAgACAkJCQkJCQgACAAAAAAAAAEAAAEBAQEBAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAgICAAAAAQAAAAAAAAAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQABAQEBAQEAAAcHBwkJCQkJCQkJBwcIAAAAAAAAAAAAAAAAAAAAAAABAQEBAQEBAQEBAQAAAQEBAQEBAQEBAQEABwcHBwAJCQgHBwcICAgICQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCAgICQkJCQkJCAgAAAAAAAAAAAEAAQEBAQEACAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQIICAAAAAAABAAAAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAAcHBwkJCQkJCQkJBwcHBwcAAAAAAAAAAAAAAAAAAAAAAAABAQEBAQEBAQAHBwEBAQEBAQEBAQEBAAcHBwcACQkHBwcHAAgICQAJCQkJCQkJCQkJCQkJCQkJCQkJCQkICAgICQkJCQkJCAgIAAQAAAAAAAAAAAEBAQEBAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQcCBwAAAAAAAAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEABwcHCQkJCQkJCQkHBwcHBwcHBwAAAAAAAAAAAAAAAAAABwcBAQEBAQEBBwcHBwcBAQEBAQEBAQEABwcHBwcACQcHBwcHBwcHAAABCQkJCQkJCQkJCQkBCQkJCQkICAgICAgJCQkJCQkICAgIBAQEAAAAAAAAAAEBAQEBCAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQIHBwAAAAAAAAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwAHCQkJCQkHBwcHBwcHBwcHBwcHBwcHAAcHBwcHBwcHBwcHBwEBAQEBAQcHBwcHBwEBAQAHAQEHAQcHBwcHCQkHBwcHBwcHAAAJCQkJCQkJCQkJCQkJCQkJCQkICAgICAkJCQkJCQgICAgIBAgEBAgEAAAAAAABAQEBAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHAgAAAAAAAAAAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAHBwcHCQkJBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwEBBwcHBwcHBwcBBwAHBwcHBwcHBwcHCQkHBwcHBwcAAAAACQkJCQkJCQkBCQkJCQkJCQkICAgICQkJCQAJCAgICAgIAAAEBAgEBAQBAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHAgAAAAAAAQAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwkHBwcHBwcHAAAACQkJCQkJCQkJCQkJCQkJCQkJCQgICQkJCQAEBAQICAgIAAAABAgECAgIAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEIBwABAAEBAQABAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwAHBwcHBwcHBwcHCQkHBwcHBwcHAAAAAAkJCQkJCQkJCQkJCQgJCQkJCQkJCQkJCQAECAgICAgAAAQECAQICAgICAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQECCQcAAQEBAQEBAQAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQABAQEBAQcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHAQkJBwcHBwcHBwAAAAAAAAkJCQgICQkJCQEJCQkJCQkJCAgICAQACAgICAgEAAAICAAACAQICAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQIICQABAQEBAQEBAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAHBwEHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwkJBwcHBwcHBwkJCQAAAAAJCAgICAkJCQkJCQkJCQkJCAgICAgICAgIBAQIBAQEAAAICAgIBAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkBAQEBAQEBAQAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcBBwcHBwcHAQkJBwcHBwcHBwcJCQAAAAAAAAgICAgJCQkJCQkJCQkJCAgICAgIBAQECAQIBAAEBAQECAQIBAEBAQEAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQIICQABAQEBAQEBAQAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwEBBwcHBwcHAQkJBwcHBwcHBwAAAAAAAAAAAAgICAgICAkJCQkJCQkJCAgICAgIBAQEBAgICAgECAgIBAgIAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkBAQEBAQEBAQAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcBAQcHBwcHBwEHBwcHBwcHBwAAAAAAAAAAAAAACAgICAgICQkJCQkJCAgIAAgIBAgECAgICAQEAAAECAgIAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEACQABAQEBAQEBAQAAAAEBAQEBAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcBAQcHBwcHAQEHBwcHBwcHBwAAAAAAAAAAAAAAAAAAAAAACQkJCQkJCAgICAQECAgIBAgAAAgICAgECAgBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQECCQkBAQEBAQEBAQEAAAgBAQEBAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcBAQcHBwcHBwEHBwcHBwcHBwAAAAAAAAAAAAAAAAAAAAQICAkJCQkJCAgIAAgIBAgIBAAICAQIBAQICAgBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEACQABAQEBAQEBAQEAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcBAQcHBwcHBwEHBwcHBwcHAAAAAAAAAAAAAAAAAAAACAgICAkJCQkICAgICAQICAgICAgECAQICAgICAgBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQECAAkBAQEBAQEBAQEBAAEBAQEBAQEAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHAQEHBwcHBwEBAQcBBwcHAAAAAAAAAAAEAAAABAAAAAQICAgJCQkICAgECAgIBAgICAQECAgIBAQECAQBAQgBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkBAQEBAQEBAQEEAQEBAQABAQEIAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHAQcHBwcHBwcBAQEBBwcHCAAAAAQABAQEBAAIBAAAAAAACAgIBAgICAQICAgICAgECAQIBAAEBAgICAEBCAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQECCAkBAQEBAQEBAQEBAQEBAQEAAQEBAQABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHAQEHBwcHBwEBAQEBAQcHAAAAAAAABAQEBAQIBAQAAAAECAgIBAgICAgECAgICAgIAAgECAgIBAQEBAEBCAgBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkBAQEBAQEBAQEBAQEBAQEAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHAQEHBwcHBwcBAQEBBwcAAAAABAAEBAQABAQEAAAAAAAECAQECAgICAgIBAgICAQECAQACAgIBAgIAQEBCAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAkBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwEBBwcHBwcHAQEBAQcAAAAAAAAIBAQIBAQAAAAAAAAACAgIAAgICAgICAgICAgIBAQEBAAACAQAAQEBCAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkBAQEBAQEIAAQABAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHAQcHAQEHBwcHBwcHAQEBAQAAAAAABAAIBAAABAgIBAAAAAAACAgECAgICAgICAgICAQABAgEAAAEBAEBAQEBCAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQkBAQEBAQEEAQEECAgEBAAAAQEBAQEBCAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcBBwcHBwcHAQEBAQEAAAAAAAQEAAgIAAQICAAAAAAABAgACAQICAgICAgIBAQABAQIBAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAkBAQAAAQEBAQEBAQEBAQAABAgIAQEBAQgIAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwEBBwcHBwcHAQEBAQEAAAQACAQEBAAAAAQIAAEBAQEBCAQECAgICAgICAQABAEBAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQgBAQAAAQEBAQEBAQEBAQEBAQAEBAQICAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcBBwcHBwcHAQEBAQEBAQgACAAEAAAEBAAEAAEBAQEBAQgECAgICAgICAgAAQEBAQQBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAkBAAABAQEBAQEBAQEBAQEAAQEBAQEBAQEICAEBCAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwEBBwcHBwcBAQEBAQEBCAAAAAUFAAgFBQgBAQEBAQEBAQgFBQgFCAgICAgBAQEBAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAQEBAQEBAQEBAQgJAQUAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAICAgFCAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcBAQcHBwcHAQEBAQEBAQgAAAAFCAUIAAgBAQEBAQEBAQAFCAgICAgICAgBAQEBCAUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQkAAAABAQEBAQEBAQEBAQAAAAEBAQEBAAAAAAABAAAAAAABAAABAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwABAQcHBwcBAQEBAQEBAAAAAAUFBQgICAEBAQEBAQEBAQgICAgFCAUICAgBAQEABQEBAQEBAQEBAQEBCAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAJAAABAQEBAQEBAQEBAQEBAQABAQEBAQEBAQEBAQEBAQEBAQEBAQEFAQEBAQEBAQEBAQEBAQEBBwcHAAAAAAcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwAHBwcHBwcHBwcAAQAHBwcBAQEBAQEBAQAAAAAAAAUACAEBAQEBAQEBAQEIAAgICAUAAAgIAAEBAQEBAQEBAQEBAQEBCAUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQgJCAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEABwcAAAAAAAcHBwcHBwcHBwcAAAAHBwAABwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHAAAABwcHBwcHBwcBAQcHBwEBAQEBAQEBAQAAAAAAAAAAAQEBAQEBAQEBAQEAAQAAAAAFBQUIAQEBAQEBAQEBAQEBAQEBCAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEJCAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAAcAAAAAAAAAAAcHBwcHBwcAAAAAAAAAAAAABwcHBwcHBwcHBwAAAAAAAAAHBwcHBwcHBwcHAAAAAAAHBwcHBwcHAQEHBwEBAQEBAQEBAQAAAAAAAAAAAAEBAQEBAQEBAQEAAAAAAAAABQUACAABAQEBAQEBAQEBAQEBAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAAAAAFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHBwcHBwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAQAAAAEBAQEBAQEBAQAAAAAAAAEBAQEBAQEBAQEBAQEBAQAAAAAAAAAAAAABAQEBAQEBAQEBAQEAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgIAAEAAAEBAQEBAQEBAQAAAAAAAAEBAQEBAQEBAQEBAQEBAQAAAAAAAAAAAAAAAQEBAQEBAQEBAQEBAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAAAAAFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAAAAAAICAgIAAAAAQEBAQEBAQEBAQAABQUFBQEBAQEBAQEBAQEBAQEBAQAAAAAAAAAAAAAAAQEBAQEBAQEBAQEBAAUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQUFAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEFAAAAAAAAAAAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAAAAAAACAgICAEAAQEBAQEBAQEBAQEFAAAFAAUBAQEBAQEBAQEBAQEBAQEABQAAAAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEFBQAFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEFBQAFBQUFBQUAAAUFBQUFBQUFAAAAAAAAAAAFBQUFBQUFBQUFBQAFAAAAAAAAAAUAAAAAAAAABQAFAAAAAAAACQgIAAUBAQEBAQEBAQEBAQAFBQUFBQEBAQEBAQEBAQEBAQEBAQUBAQUAAQAAAAUAAQEBAQEBAQEBAQEBBQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAQEBAQEBAQEBAQEBAQEBAQEBAQEFAAEAAAEBAQEBAQEFAQEBAQEBAQEBAQEBAQEFBQUFBQAFBQAFBQUFBQAFAAUFAAUAAAAABQAABQUFBQUABQUFAAUFBQAFAAAFBQUAAAAABQUFBQAFAAAAAAgACQkJCAABAQEBAQEBAQEBAQEFBQAFBQEBAQEBAQEBAQEBAAEBAQEAAQEFAAUAAAAFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQEBAQEBAQEBAQEBAQEBAQEBBQUAAAUBAQUFBQEBAQEBAQEFAQEBAQEBAQEBAQEBAQEABQUABQUFAAUFBQUABQUFBQUFBQUAAAAFAAAFBQUFBQUFBQUFAAUABQAFBQUFBQUFBQUFAAUFBQUABQAAAAgJCQkJCAEBAQEBAQEBAQEBAQEFAAAFAAEBAQEBAQEBAQEBAQEBAQUBAQEFBQUFBQUFAQEBAQEBAQEBAQEBAQAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQUAAQEBAQEBAQEBAQEBAQgICAgIBQUFBQAAAAUFAAUBBQUFAQEBAQEBAQEBAQEBAQEBAQUFBQUABQUFBQAFBQUFBQUFBQUFAAABBQAFAAAFBQUFBQUFAAUFBQAFBQAFBQUFBQUFBQUABQAABQUAAAAICQkJCQgABQEBAQEBAQEBAQEBBQAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQUAAAEBAQEBAQEBAQEBAQEBAQEAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEFBQEBAQUABQEBAQEICAgAAAgICAUBAQAABQUAAAAAAAABAQEBAQEBAQEBAQEBAQEBAQAFAAUFAAUABQUFAAAABQAAAAUFAAUFAAUFBQUFAAAFBQAAAAUABQUABQUFBQUFBQUFBQUFBQUFBQAFAAgICQkJCQgAAQEBAQEBAQEBAQEBBQUFAQUBAQEBAQEBAQEBAQEBAQAAAQEBAQAFAQEBAQEBAQEBAQEBBQEBAQUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQUABQABAQgIAQgICAkACQkICAAIBQAAAAAAAAAABQAFAQEBAQEBAQEBAQEBAQEBAQEFBQUFBQUFBQAABQUBAQEFBQAFAAAFBQUFBQUFBQUFBQUFBQUAAAUFAAAFBQUFBQUABQUFBQUABQAFBQAICAkJCQkIAAEBAQEBAQEBAQEBBQUBAQUFAQEBAQEBAQEBAQEBAQEFAQEBAQEBAQEBAQEBAQEBAQEBAAEBAQEFBQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAABQEBAQgICQkJCQkJCQkJCAgICAAAAAAAAAAFAAUAAQEBAQEBAQEBAQEBAQEBAQEFAAAFAAUABQAFBQUFBQUBBQUFAAUABQUFAAUFBQUFBQUFAAUFBQUFBQAABQAABQUAAAUABQUABQUFBQUICAkJCQkIAQEBAQEBAQEBAQEBAQEBBQAFAQEBAQEBAQEBAQEBAQEFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQUFAQEBAQEFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQkJCQkJCQkIAAAAAAAAAAUABQUABQEBAQEBAQEBAQEBAQEBAQEBAQUFBQUFBQUFAAUFAAABBQAFBQUFBQUFBQUFAAAFAAAFBQUFBQUFAAUABQUFAAUAAAAFBQUFBQUFBQUACAgJCQkIAQEBAQEBAQEBAQEBAQEBAQAFAQEBAQEBAQEBAQEBAQEBBQEBAQEBAQEBAQEBAQEBAQEFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQkJCQkJCQkAAAAAAAAABQUABQAABQEBAQEBAQEBAQEBAQEBAQEBAQUFAAUFAAUFBQUFBQAFAQEBAQEBBQUABQAFAAUFBQAFBQUFBQAFBQAAAAUFBQUABQUFBQUFBQAFBQUFCAgJCQkFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAAUBAQEBAQEBAQEBAQEBAQUFBQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQkJCQgJCQAAAAAAAAAFBQUFBQAABQUBAQEBAQEBAQEBAQEBAQEBAQEBAQUBAQEBAQEBAQEBAQEBAQEBAQUABQUFAAAFBQUABQUFBQAFAAUFBQUFBQUAAAUFBQUABQUFBQUFCAgICQkFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQABBQAFAQEBAQEBAQEBAQEFAAAFBQUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQkJCQkAAAAAAAAAAAAFBQUFAAAFBQUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAABQUFBQUFBQUFBQUFAAAFBQUFBQUFAAUFBQAABQUFBQUAAQgICQgBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQUBAAAFAQEBAQUBAQEBAQUFBQAFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQgJCQkJCQkJCQkACQkAAAgAAAAAAAUABQAAAAAFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEFBQAFBQUFAAUFBQUFAAUABQUFBQUFBQUFBQUABQUBAAAFBQUICAgFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAUFBQEABQEBAQEBAQEFBQUFBQAFBQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAgJCQkJCQAAAAAJCQAAAAAAAAAAAAUFAAAFBQABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQUFBQAFBQUFBQUFBQUABQUFBQUFBQUFBQUABQUFAAEFAQUABQAAAAUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQUFAAUBBQEBAQEBBQUFBQUABQUFAAEBBQEFAQUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQUICAgICQkAAAAAAAAACQkAAAgAAAAABQUABQAFBQUFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQUFAAUABQUABQAFBQUFBQUFBQUFBQUFBQUFBQAFBQUFAQEFBQUFAAUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQUFAAEBAQEBBQUFBQUABQUFAQEBAQEBAQUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQEBAQEBAQEBAAUICAgICAAAAAAAAAAAAAAAAAAAAAAABQUFBQUFBQAFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQUABQAFBQUFBQAFBQAFBQUABQUABQAABQUABQUFAAUAAQEFBQUAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQABBQUABQEBAQEBBQAFBQUFBQUBAQEFBQABAQEBBQUBAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAFCAgIAAAAAAAAAAAAAAAAAAAAAAAAAAUFAAAAAAAABQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQAFBQUAAAUFAAAFBQUFBQUFBQUFAAUFBQAFBQUFBQUFAAUFBQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAFBQUFBQUBAQAFBQUAAAUBAQEFBQUBAQEBAQEFAQUFAQEBBQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEFBQUICAgIAAAAAAAAAAAAAAAAAAAAAAAAAAUFBQUABQAFBQUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEFAAUABQUABQUFBQAFBQUABQUFBQUFBQUFBQAAAAUFBQAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEFBQUBAQEBAQEBAQEBAQEBAQEFAQABAQEBAQEBBQUFBQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQUFBQgICAgJAAkAAAAAAAAAAAAAAAAAAAAFBQAFBQUABQUFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAFAAUFBQAFAAUABQUFAAUFBQUABQUAAQUFAAUFBQUFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAFAAEBAQEBAQEBAQEBAQEAAQEBAQEBAQEBAQEFBQAFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEFBQgICAgICQkJAAAAAAAAAAAAAAAAAAAFBQAAAAUFBQAFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQUFBQUFBQUAAAUFBQUABQUABQUFBQUFBQUFBQAFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQAABQUFAAEBAQEBAQEBAQEBAQEBAQEBAQEFAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQUFCAgICAkJCQAAAAAAAAAAAAAAAAAABQAABQUFBQUFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAUFBQUABQUFBQUABQUFBQAABQUFBQUFAAAFBQUFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQEBAQUBAAEBAQEBAQEBAAEAAQEFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQUFAAUICAgJCQkJCQkJCQAAAAAAAAAAAAAABQUFBQUAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQUAAAUFBQUFBQUFBQUFBQUABQAAAAAFBQUABQUFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEFAAgICAkJCQkJCQkJAAAAAAAAAAAAAAAFAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAUFBQAABQAAAAAAAAAABQAAAAAAAAAAAAABBQAFBQEBBQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQUFBQEBBQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAgICAkJCQkJCQkJCQkJCQAAAAAAAAAAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQUAAAAAAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAUAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAEFAAAAAQEBBQEBAQEBAQEBBQEBAQEBAQUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEICQkJCQkJAQEJCQkIAAAACAAAAAABAQEBAQEBAQEBAQEBAQEBAQEBAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAICAAAAAAAAAAABQEAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAAABAAAAAAABAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQkJCQkICAAFCAgFCAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAAAAAAAAcAAAAAAAAAAAAAAAAACAgIAAAACAAFAAEBAQAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAAAAAAAAAAAAAAAAEBAQEBAQEAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEJCQkJCQkJCAgAAAAFBQgBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBwcHBwcHBwcHBwcAAAAAAAAAAAAAAAAACAgAAQEBAQEIAQEAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAAAAAAAAcHBwcAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEJCQkJCQkJCAAABAAACAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQcHBwcHBwcHBwcHBwcHBwcHBwcHAAAAAAAAAQEBAQAIAQgBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQcHBwcHBwcHBwcHBwcHBwcHBwABAQEBAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEJCQkJCQkJCQAAAAQEBAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBwcHBwcHBwcHBwcHBwcHBwcHAAgAAAAACAEBAQEEAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwcAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQkJCQkJCQkJAAAABAgEAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQcHBwcHBwcHBwcHBwcIAAAICAgAAAEBAQEBAQgBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQkJCQkJCQkJAAAAAAQEAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcAAAAAAAgACAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwcAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQkJBwcAAAAAAAQBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcAAAAICAgBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBwcHBwEHBwcHBwcHBwcHBwcHBwcAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQkJBwcACAAAAAQAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQcHBwcHBwcHAAgICAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQcHBwcHBwcHBwcHBwcHBwABAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQkHBwgAAAAAAAQBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcIAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAAAAAAAAAAAQEBAQEHAAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEJCQkJCQkIAAgAAAAAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAABAABAQEBAQEBAQEBAQEAAAAGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQkJCQgICAAAAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEABgYGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEICQkJCQkJCQkICAAABgYGAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBgEBAQEBAQEGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQgJCQkJCQkJCQgIBgYGBgABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBgEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQgIAQkJCQkJCQgICAYGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEJCQkJCQkJCQgIBgAGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAgJCQkJCQkJCQkIBgEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAMJCQkJCQkJCQMIBgYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBgEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQYACAMJAQEJCQkJCQgIAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEIAwMJCQkJCQkJCAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEIAwMDAwEICAgGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAwMDAwMDAwMDAwEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEB"};
