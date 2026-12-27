'use strict';
window.Glory3D=(()=>{
  const scenario='campaign2_17',europe='conquest1',B=Ew4Battlefield;
  const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
  const ctl={pitch:43,yaw:0,enabled:true,editor:false};
  let tour=null,bareTowns=false;
  const names={PARIS:'巴黎',LONDON:'伦敦',AMSTERDAM:'阿姆斯特丹',BERLIN:'柏林',VIENNA:'维也纳',
    MADRID:'马德里',ROME:'罗马',ISTANBUL:'伊斯坦布尔',MOSCOW:'莫斯科',OTTAWA:'渥太华',CAIRO:'开罗',WASHINGTON:'华盛顿'};
  let renderer,board,overlay,layer,panel,previous='',fault=null,drawn=false,wasOn=false;
  let cs=1,sn=0,foreshorten=1,rise=0;
  // Rotate around a point above the city, preserving any manual pan.
  function cityPivot(sign){
    const offset=sign*6*rise/foreshorten;
    view.x+=sn*offset;view.y+=cs*offset;
  }
  function axes(){
    if(tour)cityPivot(1);
    const angle=ctl.yaw*Math.PI/180,tilt=ctl.pitch*Math.PI/180;
    cs=Math.cos(angle);sn=Math.sin(angle);foreshorten=Math.cos(tilt);rise=Math.sin(tilt);
    if(tour)cityPivot(-1);
  }
  axes();
  const demo=document.currentScript?.hasAttribute('data-glory-demo');
  const editing=()=>!!conquestEditor?.active;
  const isGlory=()=>!!(state?.cells?.length&&manifest?.maps?.[state.map]?.tiles?.length);
  const choosingBounds=()=>editing()&&conquestEditor.pickingBounds;
  const enabled=()=>editing()?ctl.editor:ctl.enabled;
  const active=()=>isGlory()&&enabled()&&!fault&&!choosingBounds();
  let cachedArea,areaState;
  function bounds(){
    if(areaState!==state){cachedArea=GloryTerrain.bounds(state);areaState=state;}
    return cachedArea;
  }
  function fit(w,h){
    const {W,H}=bounds();
    return Math.min(w/(W+84),Math.max(100,h-96)/((H+64)*foreshorten+65));
  }
  function delta(dx,dy){
    return {x:cs*dx+sn*dy/foreshorten,y:-sn*dx+cs*dy/foreshorten};
  }
  function project(p,h=4){
    const x=p.x-view.x,z=p.y-view.y;
    return {...p,x:view.x+x*cs-z*sn,y:view.y+(x*sn+z*cs)*foreshorten-(h-4)*rise};
  }
  function screen(p,h=4){
    const q=project(p,h);return {x:viewport.w/2+(q.x-view.x)*view.zoom,y:viewport.h/2+(q.y-view.y)*view.zoom};
  }
  function inverse(x,y){
    const dd=delta((x-viewport.w/2)/view.zoom,(y-viewport.h/2)/view.zoom);
    return {x:view.x+dd.x,y:view.y+dd.y};
  }
  function constrain(w,h){
    const {left,top,W,H}=bounds();
    view.zoom=clamp(view.zoom,Math.min(3,fit(w,h)*.85),tour?14:5.6);
    const dx=Math.min(24,W/2),dy=Math.min(24,H/2);
    view.x=clamp(view.x,left+dx,left+W-dx);
    view.y=clamp(view.y,top+dy,top+H-dy);
  }
  function focus(x,y,z){
    view.x=x;view.y=y;view.zoom=z;clampView();requestRender();
  }
  function overview(){
    ctl.yaw=0;axes();
    const {left,top,W,H}=bounds();
    focus(left+W/2,top+H/2,fit(innerWidth,innerHeight));refresh();
  }
  function homeCell(){
    const target=state.theater?.focus;
    if(state.cells[target]?.active)return target;
    let best=-1,home=-1;
    for(const [i,c] of state.cells.entries()){
      if(!c.active||c.owner!==state.playerFaction||c.buildingKind!=='city')continue;
      const score=(c.buildingImage?.startsWith('capital_')?16:0)+(c.buildingLevel||0);
      if(score>best){best=score;home=i;}
    }
    const first=state.units.find(u=>u.owner===state.playerFaction&&state.cells[u.cell]?.active);
    if(mode===1&&first)return first.cell;
    return home>=0?home:first?.cell??-1;
  }
  function reset(){
    stopTurn();tour=null;
    ctl.yaw=0;ctl.pitch=43;axes();
    if(editing())return overview();
    const home=homeCell();
    if(home<0)return overview();
    const p=B.point(home,state.width);
    const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight;
    const z=clamp(Math.min(w/1030,h/600),.83,2.35);
    // Keep the opening camera inside the map, leaving room for a border capital.
    // Manual panning can still center a unit right on the edge.
    const {left,top,W,H}=bounds();
    const dx=Math.min(W/2,.445*w/z),dy=Math.min(H/2,.42*h/(z*foreshorten));
    focus(clamp(p.x,left+dx,left+W-dx),clamp(p.y,top+dy,top+H-dy),z);refresh();
  }
  function fleet(){
    const cells=state.units.filter(u=>u.layer!=='air'&&state.cells[u.cell]?.sea);
    const wanted=selection?.cell??selected?.cell;
    const ship=cells.find(u=>u.cell===wanted)??cells.find(u=>u.owner===state.playerFaction&&u.category==='naval')??
      cells.find(u=>u.owner===state.playerFaction)??cells.find(u=>u.category==='naval')??cells[0];
    return ship?.cell??state.cells.findIndex(c=>c.active&&c.buildingKind==='port');
  }
  function drag(dx,dy){
    const p=delta(dx/view.zoom,dy/view.zoom);view.x-=p.x;view.y-=p.y;
  }
  function cell(x,y){
    if(tour||!board)return -1;
    // Pick on the board plane so towers, flagpoles and portraits never move a target into a neighbouring cell.
    const p=inverse(x,y);
    let index=-1,d2=Infinity;
    for(const {i,p:q} of board.active){
      const dx=p.x-q.x,dy=p.y-q.y;
      if(Math.abs(dx)>32.001||Math.abs(dy)>36.001-Math.abs(dx)*.5625)continue;
      const d=dx*dx+dy*dy;
      if(d<d2){index=i;d2=d;}
    }
    return index;
  }
  function onGrid(d,fn){
    d.save();
    d.translate(view.x,view.y);
    d.transform(cs,sn*foreshorten,-sn,cs*foreshorten,0,0);d.translate(-view.x,-view.y);
    fn();d.restore();
  }
  // Garrison offsets belong to the map. During a move, blend out of the
  // departure site and into the destination without snapping at cell edges.
  const formation=id=>board.batteries.models.get(id)??board.cavalry.models.get(id)??board.infantry.models.get(id)??board.armor.models.get(id);
  function combatPoint(u){
    const model=formation(u.id)??board.fleets.get(u.id)??board.keeps.get(u.id);
    if(!model)return B.unitPoint(state,u);
    return {x:model.position.x,y:model.position.z};
  }
  function position(p,u){
    if(u?.layer==='air')return project(p);
    const sea=u&&state.cells[p.cell??u.cell]?.sea;
    const gun=u?.category==='fort'?board.keeps.get(u.id):formation(u?.id);
    if(gun){
      const {x,y:h,z}=gun.position;
      return project({...p,x,y:z,depth:(x*sn+z*cs)*rise+h*foreshorten},h);
    }
    const ship=sea&&board.fleets.get(u.id);
    let x=ship?ship.position.x:p.x,y=ship?ship.position.z:p.y,scale=1;
    if(u&&!sea&&u.category!=='fort'&&u.layer!=='air'){
      const path=motions.get(u.id)?.path;
      const sites=path?.length>1?[path[0],path.at(-1)]:[u.cell];
      for(const cell of sites){
        if(!state.cells[cell]?.buildingKind||state.cells[cell].sea)continue;
        const c=B.point(cell,state.width),special=board.landmarks.has(cell);
        const t=clamp(1-Math.hypot(p.x-c.x,p.y-c.y)/30,0,1),w=t*t*(3-2*t);
        x+=w*(special?-9:6);y+=w*(special?9:7);scale-=w*(special?.24:.16);
      }
    }
    const h=sea?0:board.routeHeight(x,y);
    return project({...p,x,y,scale,depth:(x*sn+y*cs)*rise+h*foreshorten},h);
  }
  // Depth sorting and painting use the same projection for this frame.
  function order(b,units,projected){
    for(const u of units){
      const motion=b.motions.get(u.id);
      const p=B.unitPoint(b.state,u,motion?B.pose(motion,b.state.width,b.time):null);
      projected.set(u,position(p,u));
    }
    return [...units].sort((a,b)=>projected.get(a).depth-projected.get(b).depth);
  }
  const model=(u,sea)=>u.layer!=='air'&&(u.category==='fort'||!u.constructionTurns&&(sea||!!formation(u.id)));
  function mount(){
    if(renderer)return;
    renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:true});
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate=false;
    layer=renderer.domElement;layer.id='glory-field';layer.className='glory-layer';layer.setAttribute('aria-hidden','true');
    overlay=document.createElement('canvas');overlay.className='glory-layer';overlay.id='glory-ink';overlay.setAttribute('aria-hidden','true');
    canvas.after(layer,overlay);
    layer.addEventListener('webglcontextlost',()=>fallback(new Error('显卡上下文已中断')));
    document.documentElement.classList.add('has-glory');
  }
  function release(){
    playerOrders.skip();
    stopTurn();tour=null;ctl.clean=false;
    if(board){board.release();renderer?.renderLists.dispose();}
    board=null;areaState=null;cachedArea=null;previous='';drawn=false;
    if(layer)layer.hidden=overlay.hidden=true;
    if(panel)panel.hidden=true;
  }
  function visibility(on){
    if(!on){stopTurn();board?.training.clear();if(tour)leaveTour();for(const m of motions.values())delete m.travelProgress;}
    if(layer)layer.hidden=overlay.hidden=!on;
    if(panel){
      panel.hidden=!isGlory()||!!fault||!!choosingBounds();
      if(panel.dataset.flat!==String(!enabled()))refresh();
    }
    if(wasOn!==on){
      if(!on){board?.upgrades.clear();board?.fortWork.clear();board?.wildfire.clear();}
      // The 2D texture preloader must not run against the 3D annotation canvas.
      if(on)for(const key of ['warmTimer','markerWarmTimer','groundDetailTimer']){
        clearTimeout(battlefield[key]);battlefield[key]=0;
      }
      battlefield.visibleKey=null;battlefield.badgeOnly=false;
      battlefield.unitFrames.clear();battlefield.unitFramePixels=0;
      battlefield.invalidateGround();battlefieldNeedsFrame=true;
    }
    wasOn=on;
  }
  function fallback(error){
    playerOrders.skip();
    fault=error.message||String(error);
    console.error('Glory 3D:',error);visibility(false);
    notice('3D 画面不可用，已切回 2D。'+fault);requestRender();
  }
  let streaming=false;
  const stillWater=matchMedia('(prefers-reduced-motion: reduce)');
  function drawField(w,h,dpr,time,d,rect){
    const {camera,scene}=board;
    const density=Math.min(dpr,1.6,Math.sqrt(3400000/(w*h)));
    const key=[w,h,density,view.x,view.y,view.zoom,ctl.yaw,ctl.pitch].join(',');
    const unitsChanged=bareTowns!==(!!tour&&!tour.units);
    const picked=battlefield.pendingSelection?.unit??(battlefield.selection&&!battlefield.selection.groundOnly?battlefield.selected:null);
    const changed=board.sync(battlefield.state,tour?'scenery':mapViews.mode,motions,facings,time,combatMotions,deaths,
      picked?.id,!!tour,aiRunning&&skipAi,picked?selectedAt:0,rect);
    const ambient=!stillWater.matches&&!conquestEditor?.simulating&&!(aiRunning&&skipAi);
    const animated=board.animateSites(rect,time,!!tour||view.zoom>=3.3,!stillWater.matches);
    const waves=board.seaMotion.update(rect,time,view.zoom,ambient,requestRender);
    const labor=board.fortWork.animate(rect,time,ambient&&view.zoom>=.67,requestRender);
    const fire=board.wildfire.update(rect,time,ambient);
    const ink=window.CorpsMove?.footprints(battlefield,board,!!tour);
    if(key!==previous||changed||unitsChanged||animated||waves||labor||fire||ink){
      if(board.illuminate(view.x,view.y,.53*Math.hypot(w,h/foreshorten)/view.zoom+165,rect)||changed||unitsChanged)
        renderer.shadowMap.needsUpdate=true;
      camera.left=-w/2/view.zoom;camera.right=-camera.left;camera.top=h/2/view.zoom;camera.bottom=-camera.top;
      const {W,H}=bounds();
      const distance=Math.max(3400,Math.hypot(W,H)+400);
      camera.far=2*distance+600;
      camera.position.set(view.x+sn*rise*distance,4+foreshorten*distance,view.y+cs*rise*distance);
      camera.up.set(-sn*foreshorten,rise,-cs*foreshorten);
      camera.lookAt(view.x,4,view.y);camera.updateProjectionMatrix();
      if(layer.width!==Math.round(w*density)||layer.height!==Math.round(h*density))
        renderer.setSize(Math.round(w*density),Math.round(h*density),false);
      board.clipGround(rect,rise/foreshorten);
      bareTowns=!!tour&&!tour.units;
      if(bareTowns)board.renderTowns(renderer);
      else if(board.corps)board.corps.render(renderer,camera);
      else renderer.render(scene,camera);
      previous=key;
    }
    streaming=false;
    if(!stillWater.matches&&view.zoom>=.91){
      d.save();d.translate(0,4*rise);
      onGrid(d,()=>{streaming=GloryRivers.glints(d,board.streams,rect,time);});
      d.restore();
    }
  }
  function prepareOverlay(w,h,dpr){
    mount();
    if(!board)board=GloryTerrain.create(state,manifest.maps[state.map]);
    const W=Math.round(w*dpr),H=Math.round(h*dpr);
    if(overlay.width!==W||overlay.height!==H){overlay.width=W;overlay.height=H;}
    const d=overlay.getContext('2d');
    d.setTransform(1,0,0,1,0,0);d.clearRect(0,0,W,H);
    d.setTransform(dpr*view.zoom,0,0,dpr*view.zoom,dpr*(w/2-view.x*view.zoom),dpr*(h/2-view.y*view.zoom));
    return d;
  }
  function extent(w,h){
    const a=Math.abs(cs),b=Math.abs(sn),z=view.zoom;
    const halfW=Math.max(w,w*a+h*b/foreshorten)/(2*z)+70,halfH=Math.max(h,w*b+h*a/foreshorten)/(2*z)+80;
    return {left:view.x-halfW,top:view.y-halfH,width:2*halfW,height:2*halfH};
  }
  function groundMarks(b){
    const d=b.draw;
    d.save();b.grid();
    // Let the native sprite library advance the objective and moving-unit rings.
    if(!ctl.clean)b.objectives();
    if(!b.pendingSelection&&b.selection){
      const moves=b.corpsMarch?window.CorpsMove.bands(b.corpsMarch):[[b.selection.range,'#78e9c453','#d5ffe4']];
      for(const [list,fill,edge] of [...moves,[b.selection.targets,'#f5382b5a','#ff8969']]){
        for(const i of list||[]){
          if(i===b.selection.cell||!state.cells[i]?.active)continue;
          const p=point(i);d.save();d.translate(p.x,p.y);d.scale(.91,.91);
          d.beginPath();for(const [x,z] of [[0,-36],[32,-18],[32,18],[0,36],[-32,18],[-32,-18]])d.lineTo(x,z);
          d.closePath();d.fillStyle=fill;d.fill();d.strokeStyle=edge;d.lineWidth=1.2;d.stroke();d.restore();
        }
      }
    }
    d.restore();
  }
  function around(d,p,size){
    d.translate(p.x,p.y);d.scale(size,size);d.translate(-p.x,-p.y);
  }
  function marker(d,p,u,badge=false){
    const compact=u&&!motions.has(u.id)?board.garrison.compact(u.id):0;
    // Keep the work platform visible below the garrison. Move just the
    // lower badge, leaving morale, the officer and the flag in place.
    if(badge&&compact&&board.buildingSite(u.cell))d.translate(-12*compact,-2*compact);
    around(d,p,clamp(foreshorten+.035,.64,.86)*(1-.26*compact));
  }
  function figure(d,p,u){
    if(model(u,state.cells[p.cell??u.cell]?.sea))return;
    const scale=clamp(.84*foreshorten+.17,.63,.88)*(p.scale??1);
    around(d,p,scale);
    d.save();d.translate(p.x+1,p.y+6);d.scale(1,.57*foreshorten);
    const shade=d.createRadialGradient(0,0,0,0,0,20);
    shade.addColorStop(0,'#15130d78');shade.addColorStop(1,'#15130d00');
    d.fillStyle=shade;d.fillRect(-20,-20,40,40);d.restore();
  }
  // Let the drill read through the rank chevrons, portrait and city name.
  // The selection corners and other units stay visible.
  function labelWeight(id,cell){
    if(board.working(cell,id))return .15;
    const t=board.training.pose(id);
    return t==null?1:1-.9*clamp(Math.min(t,1-t)*9,0,1);
  }
  function markers(b){
    const d=b.draw;
    for(const {unit:u,p} of b.visibleUnitMarkers){
      d.save();d.globalAlpha*=labelWeight(u.id,u.cell)*(1-board.upgrades.focus(u.cell));marker(d,p,u);
      if(u.morale){
        const sprite=B.moraleSprite(u.morale);
        if(sprite)b.api.sprite('buildings',sprite,p.x+17,p.y-16,.68,d);
      }
      const faction=b.factions.get(u.owner);
      const gun=formation(u.id);
      const compact=!motions.has(u.id)?board.garrison.compact(u.id):0;
      const anchor=gun?{x:p.x-11*gun.scale.x-21*compact,y:p.y-6*gun.scale.x+3*compact}:p;
      // A friendly rank in front of its own flag needs no second pennant.
      const local=state.cells[u.cell],roof=local.owner===u.owner&&board.cityFlags.has(u.cell);
      const center=roof&&B.point(u.cell,state.width);
      if(!board.corps?.has(u.id)&&(!roof||motions.has(u.id)||gun&&Math.hypot(gun.position.x-center.x,gun.position.z-center.y)>42))
        b.flag(WatchFoot.flagCode(faction),anchor,B.flagAnimated(u,state),faction.flagImage);
      d.restore();
    }
    for(const {unit:u,p} of b.visibleUnitMarkers){
      if(!u.commanderImage||board.cityFlags.get(u.cell)?.previous)continue;
      // Raise the portrait clear of the hats and the drawn sabre.
      const gun=formation(u.id);
      const badge=(gun ? .76 : .82)*(1-.24*board.garrison.compact(u.id));
      let x=p.x;
      const y=p.y-11-(gun?14*gun.scale.x:0),roof=board.cityFlags.get(u.cell)?.plot;
      if(roof){
        const {mast,origin}=roof;
        const tip=project({x:origin.x+mast.x+(mast.x<0?-4:4),y:origin.z+mast.z-.48},origin.y+mast.y+6);
        const fx=tip.x,fy=tip.y;
        const gap=clamp(14-Math.abs(x-fx),0,14)*clamp((16-Math.abs(p.y-(p.y-y+9)*badge-fy))/8,0,1);
        x+=(x<fx?-1:1)*gap/badge;
      }
      d.save();d.globalAlpha*=labelWeight(u.id,u.cell)*(1-board.upgrades.focus(u.cell));around(d,p,badge);
      b.commanderMarker(u.commanderImage+'.png',x,y);d.restore();
    }
  }
  function titles(b){
    const d=b.draw,zoom=b.zoom;
    d.save();d.textAlign='center';d.textBaseline='middle';d.lineJoin='round';
    for(const {site,cell,p} of b.visibleCells){
      if(!site.active||!site.buildingKind||site.buildingKind==='farmland')continue;
      const u=b.stationed.get(cell),name=site.name;
      const pt=project(p,board.altitude(p.x,p.y));
      if(!u&&zoom>.92&&!board.cityFlags.has(cell)){d.save();d.globalAlpha*=1-board.upgrades.focus(cell);marker(d,pt);const f=b.factions.get(site.owner);b.flag(WatchFoot.flagCode(f),pt,false,f?.flagImage);d.restore();}
      if(!name||zoom<.91&&!site.objective&&site.buildingLevel<4)continue;
      const label=name==='SOUTHAPTON'?'Southampton':name===name.toUpperCase()?name[0]+name.slice(1).toLowerCase():name;
      const deployed=u&&board.garrison.show(u.id);
      // Leave the roof and the officer portrait clear. Slide the caption
      // opposite the column, and retire it while the firing line passes.
      const actor=deployed&&position(p,u);
      const ahead=actor?clamp((actor.y-pt.y)/9,0,1)*deployed:0;
      const shift=ahead?clamp((pt.x-actor.x)/13,-1,1)*18*ahead:0;
      const x=pt.x+shift,y=pt.y+(board.buildingSite(cell)?28:u?21:17);
      const opacity=(1-ahead*(1-Math.abs(shift)/18))*labelWeight(u?.id,cell);
      const size=clamp(13/zoom,8,16);
      d.font='bold '+size+'px Georgia, "Times New Roman", serif';
      const str=zoom>1.54&&site.buildingLevel?label+' '+['','Ⅰ','Ⅱ','Ⅲ','Ⅳ','Ⅴ','Ⅵ','Ⅶ'][site.buildingLevel]:label;
      d.strokeStyle='rgba(33,31,22,.9)';d.lineWidth=size*.25;d.fillStyle=site.objective?'#fff0b1':'#fffce6';
      d.globalAlpha=opacity;d.strokeText(str,x,y,79);d.fillText(str,x,y,79);d.globalAlpha=1;
    }
    d.restore();
  }
  function paint(b){
    const d=b.draw;
    drawField(viewport.w,viewport.h,viewport.dpr,b.time,d,b.visibleRect);
    if(tour)return;
    window.CorpsFog?.draw(d,b.state);
    onGrid(d,()=>groundMarks(b));
    b.supplyRoute();
    b.units();if(!ctl.clean){b.unitMarkers();titles(b);}
    if(b.selection?.supply?.routes?.length&&!b.pendingSelection)
      GlorySupply.pins(b,b.supplyLines,board,project);
    onGrid(d,()=>{b.highlights();b.playerOrders();b.tutorialArrow();
      if(conquestEditor?.campaign)conquestEditor.paintSelection(d,view.zoom);});
  }
  function travelTime(moves){
    let duration=485;
    for(const move of moves||[]){
      if(move.instant||move.path.length<2)continue;
      const u=state.units.find(u=>u.id===move.unit);
      if(u?.category==='infantry'&&move.path.some(c=>!state.cells[c].sea))
        duration=Math.max(duration,u.profile.includes('.machine_gun.')?
          1090+236/(move.path.length-1):975+738/(move.path.length-1));
      if(GloryArmor.isCar(u)&&move.path.some(c=>!state.cells[c].sea))
        duration=Math.max(duration,625+295/(move.path.length-1));
      if(u?.category==='cavalry'&&u.profile.includes('_cavalry.')&&move.path.some(c=>!state.cells[c].sea))
        duration=Math.max(duration,657+302/(move.path.length-1));
      if(u?.category==='artillery'&&move.path.some(c=>!state.cells[c].sea))
        duration=Math.max(duration,1240+410/(move.path.length-1));
    }
    return duration;
  }
  // Never retire a live path between its final two frames. Covered tabs
  // and skipped AI presentations must still be able to finish without RAF.
  function waitForArrival(){
    if(skipAi&&aiRunning||$('play').hidden)return false;
    const now=performance.now();
    for(const m of motions.values()){
      if(now-(m.frameTime??m.started)>1250)continue;
      if(m.pending||m.frameTime==null||m.frameTime-m.started<(m.path.length-1)*m.stepMs)return true;
    }
    return false;
  }
  function advanceTravel(time){
    B.advanceMotions(motions,time);
    for(const [id,m] of motions){
      const n=m.path.length-1;
      if(!n||aiRunning&&skipAi)continue;
      // Integrate a trapezoidal velocity curve once for the whole route.
      // Keep a short lead-in so the crew can turn before the wheels roll.
      const p=clamp((time-m.started)/m.stepMs,0,n);
      if(m.footColumn==null){
        const u=state.units.find(u=>u.id===id);
        m.footColumn=u?.category==='infantry'&&!u.profile.includes('.machine_gun.')&&m.path.some(c=>!state.cells[c].sea);
      }
      if(m.footColumn){m.travelProgress=GloryInfantry.marchProgress(p,n);continue;}
      const start=Math.min(n*.085,.12),ramp=Math.min(.21,n*.19);
      const t=Math.max(0,p-start),end=n-start,scale=n/(end-ramp);
      m.travelProgress=p>=n?n:scale*(t<ramp?t*t/(2*ramp):
        t>end-ramp?end-ramp-(end-t)**2/(2*ramp):t-ramp/2);
    }
  }
  function frame(w,h,dpr,time){
    const previousContext=ctx;
    try{
      if(tour&&(tour.revision!==state.revision||aiRunning||state.dialogue))leaveTour();
      advanceTravel(time);viewport={w,h,dpr};updateAiCamera(time);clampView();
      if(board&&board.scenario!==state.scenario)release();
      if(!board){
        const {left,top,W,H}=bounds();
        let waiting=false;
        for(const t of manifest.maps[state.map].tiles){
          if(t.x+t.width<left||t.x>left+W||t.y+t.height<top||t.y>top+H)continue;
          const im=image(t.file);
          if(!im.complete)waiting=true;
        }
        if(waiting){requestRender();return true;}
      }
      const d=prepareOverlay(w,h,dpr);ctx=d;
      visibility(true);
      const pending=pendingSelection?.state===state&&!aiControl.mode?pendingSelection:null;
      const rect=extent(w,h);
      battlefield.glory=api;
      battlefield.frame({draw:d,state:playerOrders.view(state),map:manifest.maps[state.map],visibleRect:rect,zoom:view.zoom,detailScale:1.02,
        showGrid:showGrid||editing(),selection:editing()&&conquestEditor.cell!=null?{cell:conquestEditor.cell}:pending?null:selection,pendingSelection:pending,selected,selectedAt,motions,facings,arrivals,
        arrivalSpeed:Math.sqrt(settings.speed),recruitSpeed:B.recruitSpeed(settings.speed,aiRunning),deaths,combatMotions,
        tutorialCell:!aiControl.mode&&tutorial?.wait?.name==='wait area'?Number(tutorial.wait.id):null,aiOverlay:aiControl.overlay()},time);
      if(!tour)onGrid(d,()=>{effects?.frame(d,time,'foreground',rect);damageNumbers?.frame(d,time,rect);});
      sceneResources.endFrame();battlefieldNeedsFrame=false;
      if(!drawn){drawn=true;refresh();}
      if(!renderRequest&&!conquestEditor?.simulating&&(streaming||board.moving||deaths.size||!tour&&battlefield.animated))requestRender();
      return true;
    }catch(e){fallback(e);return false;}
    finally{ctx=previousContext;battlefield.glory=null;}
  }
  const workNames={city:'城镇',industry:'工厂',stable:'马场',farmland:'农田',port:'港口'};
  // Keep the live map mounted while the isolated viewer owns the screen.
  function openDrills(source='drills.html'){
    if(document.getElementById('drill-viewer'))return;
    const viewer=document.createElement('dialog');
    viewer.id='drill-viewer';viewer.setAttribute('aria-label','演练观摩');
    const title=document.title,address=location.href,focused=document.activeElement,visible=appVisible;
    const frame=document.createElement('iframe');
    frame.title='演练观摩';frame.src=new URL(source,location.href).href;
    // A bookmark or reload should open only the drill, even on the demo server.
    function showAddress(url){
      const flagView=new URL(url).pathname.endsWith('/flags.html');
      viewer.classList.toggle('flags',flagView);
      document.title=frame.title=flagView?'换旗演示 · 演练观摩':'演练观摩 · 平衡版 3D';
      viewer.setAttribute('aria-label',frame.title);
      popout.href=url;
      if(location.href!==url)history.replaceState(history.state,'',url);
    }
    const actions=document.createElement('div');
    const back=document.createElement('button'),popout=document.createElement('a');
    back.type='button';back.title='退出演练观摩 · Esc';
    back.setAttribute('aria-label',tour?'返回近景':'返回菜单');
    back.onclick=()=>viewer.close();
    popout.target='_blank';popout.rel='noopener';
    popout.setAttribute('aria-label','独立打开');popout.title='在新标签页打开当前演练';
    frame.onload=()=>{
      if(!viewer.open)return;
      const preview=frame.contentWindow;
      const sync=()=>{if(viewer.open&&preview.location.origin===location.origin)showAddress(preview.location.href);};
      preview.addEventListener('drillchange',sync);sync();
      preview.addEventListener('flagdrill',e=>{
        if(!tour)return;
        const cell=tour.cells[tour.index],site=e.detail;
        if(site.special?site.special===board.landmarks.get(cell):site.cell===cell&&site.level===state.cells[cell].buildingLevel){
          site.url=GloryFlagLink.link(state,board,cell);
        }
      });
      preview.addEventListener('keydown',e=>{
        if(e.key==='Escape'&&!e.defaultPrevented){e.preventDefault();viewer.close();}
      });
      preview.focus();
    };
    actions.append(back,popout);viewer.append(frame,actions);
    viewer.onkeydown=e=>e.stopPropagation();
    viewer.onclose=()=>{
      viewer.remove();document.title=title;
      history.replaceState(history.state,'',address);
      if(visible)window.ew4SetAppVisible(true);
      focused?.focus({preventScroll:true});
    };
    document.body.appendChild(viewer);
    viewer.showModal();showAddress(frame.src);
    if(visible)window.ew4SetAppVisible(false);
  }
  function training(){
    const cell=tour.cells[tour.index],c=state.cells[cell],capital=board.landmarks.get(cell);
    const q=new URLSearchParams();
    if(c.buildingKind==='farmland'||c.buildingKind==='port'){
      q.set('site',c.buildingKind);q.set('level',Math.min(3,1+Number(c.buildingLevel||1)));
      return openDrills('drills.html?'+q+'#upgrade');
    }
    const garrison=state.units.find(u=>u.cell===cell&&!u.constructionTurns&&u.layer!=='air');
    if(garrison?.category==='artillery')q.set('branch','gun');
    if(garrison?.category==='cavalry')q.set('branch','horse');
    if(capital)q.set('site',capital.slice(8,-4));
    else{
      const nations={fra:'fr',gbr:'gb',pru:'pu',rus:'ru',spa:'es',koi:'it',aus:'au',ned:'common',tur:'tk',hre:'au',pie:'it',nap:'it',swe:'pu',den:'gb',por:'es',pol:'pu',mar:'tk',alg:'tk',tun:'tk'};
      const region=board.plot(cell)?.region;
      if(region)q.set('region',region);
      q.set('kind',c.buildingKind);q.set('level',c.buildingLevel);q.set('cell',cell);
      q.set('name',c.name||'');q.set('home',nations[c.owner?.split('.').at(-1)]||'fr');
    }
    openDrills('drills.html?'+q+'#garrison');
  }
  function refresh(){
    if(!panel)return;
    panel.dataset.flat=String(!enabled());
    const paris=panel.querySelector('[data-g="paris"]');
    paris.dataset.text=tour?'返回战局':'近景';
    paris.setAttribute('aria-pressed',String(!!tour));
    paris.title=tour?'返回原视角 · P':'查看所选城市、工厂、马场、港口或农田。按 P 浏览名城和据点';
    paris.setAttribute('aria-label',paris.title);
    const city=panel.querySelector('.g-city');
    const drill=panel.querySelector('[data-g=training]');
    city.hidden=!tour;drill.hidden=!tour;
    panel.querySelector('[data-g=flags]').hidden=!tour||!board.cityFlags.has(tour.cells[tour.index]);
    if(tour){
      const c=state.cells[tour.cells[tour.index]],title=c.name||workNames[c.buildingKind];
      drill.title=c.buildingKind==='farmland'||c.buildingKind==='port'?'观摩建筑升级':'观摩据点驻防与城防交战';
      city.dataset.text=names[title.toUpperCase()]||GloryAsia.find(title)?.zh||title;
      city.setAttribute('aria-label',city.dataset.text);
      city.title=title;
    }
    for(const b of panel.querySelectorAll('[data-g=prev],[data-g=next]'))b.hidden=!tour||tour.cells.length<2;
    for(const b of panel.querySelectorAll('[data-g=navy],[data-g=overview],[data-g=reset],[data-g=mode]'))b.hidden=!!tour;
    const detail=panel.querySelector('[data-g=detail]');
    detail.dataset.text=tour?'驻军':'标记';
    detail.title=tour?'显示或隐藏部队 · H':'隐藏或显示旗帜、标记与地名 · H';
    detail.setAttribute('aria-label',detail.title);
    detail.setAttribute('aria-pressed',String(tour?tour.units:!!ctl.clean));
    panel.querySelector('[data-g=navy]').hidden=!!tour||!state||fleet()<0;
    const mode=panel.querySelector('[data-g="mode"]');
    mode.dataset.text=enabled()?'2D':'3D';
    mode.title=enabled()?'切换为原版平面视图':'切换为立体沙盘';
    showElevation();
    panel.querySelector('.g-north').style.transform='rotate('+ctl.yaw+'deg)';
    mode.setAttribute('aria-label',mode.title);
    window.CorpsHex?.orient(active()?ctl.yaw:0);
    requestRender();
  }
  // The camera stores tilt away from the vertical, the HUD reads degrees
  // above the horizon. Keep a finite ground projection even at street level.
  const vertical=k=>k==='up'||k==='down';
  const rotates=k=>k==='left'||k==='right'||vertical(k);
  const bearing=k=>vertical(k)?ctl.pitch:ctl.yaw;
  const direction=k=>k==='left'||k==='up'?-1:1;
  const limitPitch=angle=>clamp(angle,0,80);
  function showElevation(){
    const badge=panel.querySelector('[data-g=tilt]');
    const text=Math.round(90-ctl.pitch)+'°';
    if(badge.dataset.text!==text)badge.dataset.text=text;
  }
  let turn=null;
  function stopTurn(){
    if(!turn)return;
    cancelAnimationFrame(turn.frame);
    turn.button?.classList.remove('turning');
    turn=null;
  }
  function turnTo(key,angle){
    if(vertical(key)){
      const next=limitPitch(angle);
      if(ctl.pitch===next)return;
      ctl.pitch=next;axes();showElevation();requestRender();
      return;
    }
    ctl.yaw=((angle%360)+360)%360;axes();
    window.CorpsHex?.orient(ctl.yaw);
    panel.querySelector('.g-north').style.transform='rotate('+ctl.yaw+'deg)';
    requestRender();
  }
  const canTurn=()=>active()&&!panel.hidden&&!$('play').hidden&&$('pause').hidden&&$('settings').hidden&&$('detail-modal').hidden;
  function tapTurn(key,remain=0){
    const from=bearing(key),step=direction(key)*(vertical(key)?5:15)+remain;
    const angle=vertical(key)?limitPitch(from+step)-from:step;
    if(!angle)return;
    if(!canTurn())return;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return turnTo(key,from+angle);
    const start=performance.now(),duration=215;
    turn={key,remain:angle};
    function tick(time){
      if(!canTurn())return stopTurn();
      const t=clamp((time-start)/duration,0,1),travel=angle*t*t*(3-2*t);
      turn.remain=angle-travel;
      turnTo(key,from+travel);
      if(t<1)turn.frame=requestAnimationFrame(tick);
      else stopTurn();
    }
    turn.frame=requestAnimationFrame(tick);
  }
  function beginTurn(key,button,id){
    const remain=turn&&vertical(turn.key)===vertical(key)?turn.remain:0;
    stopTurn();
    const start=performance.now()+175,dir=direction(key);
    turn={key,button,id,last:start,remain,moved:false};
    button.classList.add('turning');
    function tick(time){
      if(!canTurn())return stopTurn();
      if(time>turn.last){
        const elapsed=Math.min(95,time-turn.last);
        turn.last=time;turn.moved=true;
        const speed=(vertical(key)?.041:.067)*clamp((time-start)/125,.22,1);
        turnTo(key,bearing(key)+dir*speed*elapsed);
        if(vertical(key)&&ctl.pitch===(dir<0?0:80))return stopTurn();
      }
      turn.frame=requestAnimationFrame(tick);
    }
    turn.frame=requestAnimationFrame(tick);
  }
  function leaveTour(){
    if(!tour)return;
    const {x,y,zoom,yaw,pitch}=tour;
    tour=null;ctl.yaw=yaw;ctl.pitch=pitch;axes();
    focus(x,y,zoom);refresh();
  }
  function visitCity(step){
    tour.index=(tour.index+step+tour.cells.length)%tour.cells.length;
    const p=board.positions.get(tour.cells[tour.index]);
    const london=board.landmarks.get(tour.cells[tour.index])==='capital_gb.png';
    const zoom=step?view.zoom:london?Math.min(innerWidth/103,innerHeight/78,14):tour.units?Math.min(innerWidth/68,innerHeight/59,18):
        Math.min(innerWidth/85,innerHeight/68,14);
    view.x=p.x;view.y=p.y;cityPivot(-1);
    focus(view.x,view.y,zoom);refresh();
  }
  function command(k){
    stopTurn();
    if(!isGlory()||fault)return;
    if(tour&&k==='flags'){
      const link=GloryFlagLink.link(state,board,tour.cells[tour.index]);
      if(link)openDrills(link);
      return;
    }
    if(tour&&k==='training')return training();
    if(k==='paris'||k==='cities'){
      if(tour)return leaveTour();
      if(!active()||!board||aiRunning||busy||state.dialogue||playerOrders.size)return;
      // Stay in the same family when browsing. P still jumps to the capital tour.
      const pick=k==='cities'?(editing()?conquestEditor.cell:selection?.cell??selected?.cell):null;
      const kind=state.cells[pick]?.buildingKind;
      const minor=workNames[kind]&&!board.landmarks.has(pick);
      const cells=(minor?[...board.positions.keys()].filter(i=>state.cells[i].buildingKind===kind&&!board.landmarks.has(i)):
        [...board.landmarks.keys()]).sort((a,b)=>board.positions.get(a).x-board.positions.get(b).x);
      if(!cells.length)for(const i of board.positions.keys())if(workNames[state.cells[i].buildingKind])cells.push(i);
      if(!cells.length)return;
      let index=cells.indexOf(pick);
      if(index<0&&!demo)index=cells.indexOf(homeCell());
      if(index<0&&demo)index=cells.findIndex(cell=>board.landmarks.get(cell)==='capital_fr.png');
      if(index<0)index=cells.findIndex(i=>state.cells[i].owner===state.playerFaction);
      // Look down the actual approach so the front row of roofs does not
      // hide the garrison. The H control remains available in either view.
      const yard=state.cells[pick]&&!state.cells[pick].installationKind&&board.court(pick);
      const occupied=(!!yard||kind==='port'||kind==='farmland')&&state.units.some(u=>u.cell===pick&&!u.constructionTurns&&
        (formation(u.id)||board.fleets.has(u.id)));
      tour={...view,yaw:ctl.yaw,pitch:ctl.pitch,revision:state.revision,cells,index:Math.max(0,index),units:occupied};
      // The Westminster garrison is on the bridge. Look across the
      // Thames instead of sighting along the ranks behind the towers.
      const london=board.landmarks.get(tour.cells[tour.index])==='capital_gb.png';
      ctl.pitch=london?43:occupied?25:54;
      ctl.yaw=occupied&&yard&&!london?(yard.horse.angle*180/Math.PI+347)%360:351;
      axes();return visitCity(0);
    }
    if(tour&&(k==='prev'||k==='next'))return visitCity(k==='prev'?-1:1);
    if(tour&&k==='detail'){tour.units=!tour.units;refresh();return;}
    if(tour&&!rotates(k)&&k!=='tilt'){
      leaveTour();
    }
    if(k==='mode'){
      playerOrders.skip();
      if(editing())ctl.editor=!ctl.editor;
      else ctl.enabled=!ctl.enabled;
      visibility(active());clampView();
    }else if(rotates(k))return turnTo(k,bearing(k)+direction(k)*(vertical(k)?5:15));
    else if(k==='tilt')ctl.pitch=({0:43,43:54,54:25,25:0})[ctl.pitch]??43;
    else if(k==='navy'){
      const index=fleet();if(index<0)return;
      const p=B.point(index,state.width);
      ctl.yaw=345;ctl.pitch=54;axes();
      focus(p.x,p.y,Math.min(innerWidth/628,innerHeight/353));refresh();return;
    }
    else if(k==='overview')return overview();
    else if(k==='reset')return reset();
    else if(k==='detail')ctl.clean=!ctl.clean;
    axes();refresh();
  }
  function makePanel(){
    if(panel)return;
    panel=document.createElement('div');panel.id='glory-controls';panel.hidden=true;panel.setAttribute('aria-label','沙盘视角');
    panel.innerHTML='<button data-g="left" title="向左旋转 · 长按连续旋转 · Q" aria-label="向左旋转">↶</button>'+
      '<button data-g="reset" title="回到初始视角 · R" aria-label="回到初始视角"><svg class="g-north" width="26" height="26" viewBox="0 0 30 30"><circle cx="15" cy="15" r="13" stroke="currentColor" fill="none"/><path d="M15 3 10 19 15 16 20 19Z" fill="#f0d498"/><path d="M15 27 11 18 15 20 19 18Z" fill="#b46549"/></svg></button>'+
      '<button data-g="right" title="向右旋转 · 长按连续旋转 · E" aria-label="向右旋转">↷</button>'+
      '<button data-g="up" title="升高视角 · 长按连续调节 · W" aria-label="升高视角">▲</button>'+
      '<button data-g="tilt" title="切换预设俯角 · T" aria-label="切换预设俯角"></button>'+
      '<button data-g="down" title="降低视角 · 长按连续调节 · S" aria-label="降低视角">▼</button>'+
      '<button data-g="prev" hidden title="上一个据点" aria-label="上一个据点">‹</button>'+
      '<span class="g-city" aria-live="polite" hidden></span>'+
      '<button data-g="next" hidden title="下一个据点" aria-label="下一个据点">›</button>'+
      '<button data-g="flags" hidden title="观摩当前据点的换旗过程">换旗演示</button>'+
      '<button data-g="training" hidden title="打开演练观摩">演练观摩</button>'+
      '<button data-g="paris" title="查看所选据点 · P 浏览名城">近景</button>'+
      '<button data-g="navy" title="定位所选舰艇、己方舰队或港口">舰队</button>'+
      '<button data-g="overview" title="缩放至全图 · F">全图</button>'+
      '<button data-g="detail" title="隐藏或显示旗帜、标记与地名 · H">标记</button>'+
      '<button data-g="mode" title="切换视图"></button>';
    for(const button of panel.querySelectorAll('button')){
      if(button.dataset.g==='reset')continue;
      button.dataset.text=button.textContent;
      if(!button.hasAttribute('aria-label'))button.setAttribute('aria-label',button.textContent||button.title);
      button.textContent='';
    }
    panel.addEventListener('pointerdown',e=>{
      const button=e.target.closest('button'),key=button?.dataset.g;
      if(!rotates(key)||!active()||!e.isPrimary||e.button!==0)return;
      button.setPointerCapture(e.pointerId);
      beginTurn(key,button,e.pointerId);
    });
    const release=e=>{
      if(!turn||e.pointerId!==turn.id)return;
      const {button,key,moved,remain}=turn;stopTurn();
      if(!moved&&e.type==='pointerup'&&button.contains(document.elementFromPoint(e.clientX,e.clientY)))tapTurn(key,remain);
    };
    for(const event of ['pointerup','pointercancel','lostpointercapture'])panel.addEventListener(event,release);
    panel.addEventListener('contextmenu',e=>{if(rotates(e.target.closest('button')?.dataset.g))e.preventDefault();});
    panel.addEventListener('click',e=>{
      const key=e.target.closest('button')?.dataset.g;
      // Physical short taps were handled at pointerup. Keep keyboard/assistive clicks.
      if(key&&(!rotates(key)||!e.detail))command(key==='paris'?'cities':key);
    });
    window.addEventListener('blur',stopTurn);
    window.addEventListener('pagehide',stopTurn);
    document.addEventListener('visibilitychange',stopTurn);
    document.addEventListener('keyup',e=>{
      if(turn?.id!==e.key.toLowerCase())return;
      const {key,moved,remain}=turn;stopTurn();
      if(!moved)tapTurn(key,remain);
    });
    $('play').appendChild(panel);
    document.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.metaKey||e.altKey||e.repeat||!isGlory()||$('play').hidden||!$('pause').hidden||!$('settings').hidden||!$('detail-modal').hidden||
        e.target.closest('input,textarea,select,[contenteditable=true]'))return;
      if(tour&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){
        e.preventDefault();command(e.key==='ArrowLeft'?'prev':'next');return;
      }
      const key=({q:'left',e:'right',w:'up',s:'down',p:'paris',r:'reset',t:'tilt',f:'overview',h:'detail',v:'mode'})[e.key.toLowerCase()];
      if(key&&(active()||key==='mode')){
        e.preventDefault();
        if(!rotates(key))command(key);
        if(rotates(key))beginTurn(key,panel.querySelector('[data-g='+key+']'),e.key.toLowerCase());
      }
    });
    refresh();
  }
  async function enter(requested){
    if(busy||state)return;
    // A live session, including a pending dialogue, is newer than slot zero.
    const reply=await fetch('/api/action?q='+encodeURIComponent('{"op":"state"}'),{method:'POST',cache:'no-store'}).then(r=>r.json());
    if(reply.ok&&reply.data?.scenario){
      mode=catalog.scenarios.find(c=>c.id===reply.data.scenario)?.mode??(reply.data.scenario===europe?2:1);
      if(reply.viewToken)reply.data.viewToken=reply.viewToken;
      busy=true;
      try{
        await withLoading(async()=>{
          await installState(reply.data,true);
          if(mode===1&&state.revision===0)showStageIntro();
        });
      }finally{busy=false;}
      refreshHud();await runAi();return;
    }
    if(reply.ok&&reply.data){notice('试玩版中另有进行中的对局，请先保存并退出。');return;}
    if(!reply.ok&&reply.code!=='client.no_session')throw Error(reply.message||'无法读取当前对局');
    mode=requested===europe?2:1;
    const slot=(await rpc('saves',{mode})).find(t=>t.slot===0&&t.exists);
    if(slot?.scenario===requested&&slot.compatible!==false&&!slot.corrupt)return load(0,mode);
    if(requested===europe){
      conquestPage=0;
      await openMenuMode(document.querySelector('[data-mode="2"]'));
      if(!slot)await chooseScenario(catalog.scenarios.find(c=>c.id===europe&&c.mode===2));
      else notice('征服自动档已有其他进度，可从「继续」查看。');
      return;
    }
    if(!slot||confirm('开始《荣耀之战》将覆盖本试玩版的战役自动档，是否继续？'))await start(scenario,null);
  }
  function ready(){
    makePanel();
    const drills=document.createElement('button');
    drills.id='drills-open';drills.className='native-command blue';
    drills.textContent='演练观摩';drills.onclick=()=>openDrills();
    $('main-menu').appendChild(drills);
    if(!demo)return;
    function entry(id,text,target){
      const button=document.createElement('button');button.id=id;button.textContent=text;
      button.onclick=()=>enter(target).catch(e=>notice(e.message));
      $('main-menu').appendChild(button);return button;
    }
    const campaign=entry('glory-launch','荣耀之战  ·  3D',scenario);
    const conquest=entry('glory-europe','欧洲 1798  ·  3D',europe);
    const q=new URLSearchParams(location.search);
    const direct=q.has('1798')||location.port==='5400'&&!q.has('1815');
    document.title=(direct?'欧洲征服 · 1798':'荣耀之战 · 1815')+'｜混合 3D 沙盘';
    if(!q.has('menu')&&!q.has('commander')&&!q.has('editor'))setTimeout((direct?conquest:campaign).onclick,50);
  }
  // Project the smoke origin once for the stock effect player. Sound and
  // impact timing are still supplied by the active combat timeline.
  function muzzlePoint(m,yaw){
    const tilt=(m.y-4)*rise/foreshorten;
    return {x:m.x-sn*tilt,y:m.z-cs*tilt,rot:-yaw*180/Math.PI};
  }
  function salvo(id,q,charge,assault,guardCover){
    if(!active())return;
    // Each vehicle owns one original burst, including both cars in a pair.
    const column=board?.armor.models.get(id);
    if(column)return i=>{
      const car=column.children[i];
      if(!car)return;
      const {muzzle,turret}=car.userData,m=muzzle.getWorldPosition(new THREE.Vector3());
      return muzzlePoint(m,column.rotation.y+turret.rotation.y);
    };
    const ranks=board?.infantry.models.get(id);
    if(ranks){
      const emit=i=>{
        if(assault)i=assault.cover[i];
        const m=GloryInfantry.muzzle(ranks,i);
        if(m===null)return false;
        if(!m)return;
        return muzzlePoint(m,ranks.rotation.y+(ranks.userData.squad.actors[i].facing||0));
      };
      emit.soldiers=ranks.userData.slots.length;
      return emit;
    }
    const squad=board?.cavalry.models.get(id);
    if(squad?.name==='guards_cavalry'){
      const emit=i=>{
        const horse=squad.children[guardCover?.index??charge?.marksmen?.[i]??i],rider=horse?.userData.rider;
        if(!rider?.userData.muzzle)return;
        const m=rider.localToWorld(rider.userData.muzzle.clone());
        return muzzlePoint(m,guardCover?-Math.atan2(q.y-m.z,q.x-m.x):squad.rotation.y+horse.rotation.y+(charge?.marksmen?.length ? .05:0));
      };
      // Stationary volleys keep the stock shared final report.
      emit.soldiers=charge?.marksmen?.length??squad.userData.slots.length;
      return emit;
    }
    const gun=board?.batteries.models.get(id);
    if(!gun)return;
    const {x,y:h,z}=gun.position,angle=Math.atan2(q.y-z,q.x-x);
    const s=gun.scale.x,c=Math.cos(angle),b=Math.sin(angle);
    return gun.userData.muzzles.map(([u,height,v])=>
      muzzlePoint({x:x+(u*c-v*b)*s,y:h+height*s,z:z+(u*b+v*c)*s},-angle));
  }
  async function colours(st){
    const flags=new Set(st.factions.map(WatchFoot.flagPath).filter(Boolean));
    await Promise.all([...flags].map(path=>loadImage(path).catch(()=>null)));
  }
  const api={colours,salvo,combatPoint,ready,release,travelTime,waitForArrival,active,isGlory,frame,paint,cell,position,project,screen,marker,markers,figure,inverse,drag,constrain,reset,command,model,visibility,onGrid,
    order,
    hideBadge(u,death){
      return ctl.clean||death||board.upgrades.focus(u.cell)>.5||board.working(u.cell,u.id);
    },
    moveTarget(b,i,q){
      const d=b.draw;
      d.save();
      if(b.selection?.supply?.routes?.some(r=>r.path?.includes(i)))d.globalAlpha*=.32;
      b.api.sprite('buildings','move.png',q.x,q.y,.82,d);d.restore();
    },
    supply(b,lines,tile){GlorySupply.draw(b,lines,tile,board,project);},
    get yaw(){return ctl.yaw;},get pitch(){return ctl.pitch;},
    get clean(){return ctl.clean;},get scene(){return board;},get error(){return fault;},get rendered(){return drawn;},
    get stats(){return renderer?.info.render;}};
  return api;
})();
