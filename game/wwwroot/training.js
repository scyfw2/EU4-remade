'use strict';
// Presentation only. Each drill is attached to the unit that received a
// confirmed promotion, independent of subsequent clicks and camera changes.
window.GloryTraining=(()=>{
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
  const span=(a,b,c,d,t)=>ease((t-a)/(b-a))*ease((d-t)/(d-c));
  const traverse=t=>span(.09,.28,.34,.54,t)-span(.44,.64,.72,.95,t);

  // The upper block is fixed to a real mast. The flags travel on the
  // halyard and open from the hoist outwards as they catch the wind.
  function signals(T,mesh,head,foot,size){
    const root=new T.Group();
    const [x,y,z]=head;
    const length=y-foot;
    root.position.set(x,y,z);
    const rope=new T.Mesh(new T.CylinderGeometry(.056,.056,length,4),new T.MeshBasicMaterial({color:0x594126}));
    rope.position.y=-length/2;
    root.add(rope);mesh.add(root);
    const colors=[[0xf5c347,0x243e69],[0xb82224,0xffedbd],[0x193c76,0xfff5cc]];
    const count=Math.max(1,Math.min(3,Math.floor(length/(3.5*size))));
    const flags=[];
    const cuts=10;
    for(let i=0;i<count;i++){
      const geometry=new T.BufferGeometry(),rgb=[],indices=[];
      const pos=new T.BufferAttribute(new Float32Array((cuts+1)*6),3);
      for(let j=0;j<=cuts;j++){
        for(let k=0;k<2;k++)rgb.push(...new T.Color(colors[i][i===0?k:Number(j>=4&&j<=6)]).toArray());
        const a=2*j;
        if(j<cuts)indices.push(a,a+1,a+2,a+1,a+3,a+2);
      }
      geometry.setAttribute('position',pos);
      geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      geometry.setIndex(indices);
      const flag=new T.Mesh(geometry,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}));
      flag.frustumCulled=false;root.add(flag);flags.push(flag);
    }
    function pose(t){
      const raised=span(0,.23,.76,1,t);
      root.visible=raised>0;
      for(const [i,flag] of flags.entries()){
        const cloth=flag.geometry.attributes.position;
        const hoist=length*raised-3.42*size*i;
        flag.visible=hoist>0;
        if(!flag.visible)continue;
        flag.position.y=hoist-length;
        const open=ease(hoist/(size*3.42));
        for(let j=0;j<=cuts;j++){
          const u=j/cuts,wave=37*t-6.4*u+2*i;
          const h=2.86*(1-u*(i===0?.95:.11));
          for(let k=0;k<2;k++)cloth.setXYZ(2*j+k,
            -size*u*(5.5+.21*Math.sin(wave))*open,
            -size*open*(h*k+u*(.28+.32*Math.sin(wave))),
            size*u*open*(1.31*Math.cos(wave+k*.24)+.34));
        }
        cloth.needsUpdate=true;flag.geometry.computeVertexNormals();
      }
    }
    return {pose,reset(){mesh.remove(root);for(const o of root.children){o.geometry.dispose();o.material.dispose();}}};
  }

  // Rotate each complete carriage about its own platform. The enclosing
  // rampart remains still. Save exact vertex values for cancellation.
  function battery(T,fort){
    const model=fort.children[0],attrs=model.geometry.attributes;
    const guns=(fort.userData.sections||[]).filter(p=>p.role==='gun').map(p=>({
      ...p,xyz:attrs.position.array.slice(p.start,p.end),normal:attrs.normal.array.slice(p.start,p.end)
    }));
    const mast=fort.userData.signal;
    const hoist=mast&&signals(T,model,mast.head,mast.foot,.91);
    function turn(t){
      for(const [i,g] of guns.entries()){
        const s=guns.length===1?.33:.16;
        const a=s*traverse(t-i*.055/Math.max(1,guns.length-1)),c=Math.cos(a),sn=Math.sin(a);
        const [cx,,cz]=g.pivot;
        for(let j=0;j<g.xyz.length;j+=3){
          const at=g.start+j,dx=g.xyz[j]-cx,dz=g.xyz[j+2]-cz;
          attrs.position.array[at]=cx+c*dx+sn*dz;
          attrs.position.array[at+2]=cz+c*dz-sn*dx;
          attrs.normal.array[at]=c*g.normal[j]+sn*g.normal[j+2];
          attrs.normal.array[at+2]=c*g.normal[j+2]-sn*g.normal[j];
        }
      }
      attrs.position.needsUpdate=attrs.normal.needsUpdate=true;
    }
    return {pose(t){turn(t);hoist?.pose(t);},reset(){
      for(const g of guns){
        attrs.position.array.set(g.xyz,g.start);attrs.normal.array.set(g.normal,g.start);
      }
      attrs.position.needsUpdate=attrs.normal.needsUpdate=true;hoist?.reset();
    }};
  }

  function naval(T,ship){
    const [hull,wake]=ship.children,{signal,guns,deck,moored}=ship.userData.rig;
    const wakeX=wake.position.x;
    const flags=signals(T,hull,signal,deck+5,1.24);
    const attr=hull.geometry.attributes.position;
    const pieces=guns.map(g=>({...g,base:attr.array.slice(g.start,g.end)}));
    // Dry run. Run the two gun banks in and out in sequence. Sails,
    // ensign and flags all heel with the hull, never with the wake.
    function pose(t){
      flags.pose(t);
      const sweep=traverse(t),turn=moored?.15:1;
      hull.rotation.y=.276*turn*sweep;
      hull.rotation.x=(moored?.047:.108)*sweep;
      hull.rotation.z=.026*Math.sin(12.57*t)*span(0,.18,.79,1,t);
      wake.rotation.z=hull.rotation.y;
      wake.position.x=wakeX*Math.cos(hull.rotation.y);
      wake.position.z=-wakeX*Math.sin(hull.rotation.y);
      wake.scale.y=1+.29*turn*Math.abs(sweep);
      attr.clearUpdateRanges();
      for(const g of pieces){
        const phase=t-.055*(g.x/ship.userData.waterline.length+.5)-(g.dz<0?.33:0);
        const back=span(.09,.19,.31,.47,phase)*1.31;
        for(let i=0;i<g.base.length;i+=3){
          attr.array[g.start+i]=g.base[i]-back*g.dx;
          attr.array[g.start+i+1]=g.base[i+1]-back*g.dy;
          attr.array[g.start+i+2]=g.base[i+2]-back*g.dz;
        }
        attr.addUpdateRange(g.start,g.base.length);
      }
      if(pieces.length)attr.needsUpdate=true;
    }
    return {pose,reset(){
      hull.rotation.set(0,0,0);wake.rotation.z=0;wake.scale.y=1;wake.position.x=wakeX;wake.position.z=0;
      for(const g of pieces)attr.array.set(g.base,g.start);
      attr.clearUpdateRanges();attr.needsUpdate=true;flags.reset();
    }};
  }

  function create(T,garrison,fleets,keeps){
    const live=new Map();
    function end(id){
      live.get(id)?.action?.reset();
      live.delete(id);
    }
    function clear(){for(const id of live.keys())end(id);}
    function begin(unit,speed,onPromote){
      if(reduce.matches||unit.layer==='air'||unit.constructionTurns)return false;
      const {id,cell,owner,veterancy}=unit;
      end(id);
      live.set(id,{cell,owner,veterancy,duration:3600/speed,onPromote,phase:null});
      return true;
    }
    function sync(st,time,motions,combat,deaths,skip){
      if(!live.size)return false;
      for(const [id,d] of live){
        const u=st.units.find(v=>v.id===id);
        if(skip||reduce.matches||!u||u.owner!==d.owner||u.cell!==d.cell||u.veterancy!==d.veterancy||
          u.owner!==st.activeFaction||motions.has(id)||combat?.has(id)||deaths?.has(id)){
          end(id);continue;
        }
        const object=fleets.get(id)||keeps.get(id);
        if(d.start==null){
          // Give each file time to leave the streets before the first order.
          if(garrison.compact(id)>.001)continue;
          d.start=time;d.object=object;
          if(object)d.action=fleets.has(id)?naval(T,object):battery(T,object);
        }
        if(d.object!==object){end(id);continue;}
        d.phase=Math.max(0,Math.min(1,(time-d.start)/d.duration));
        if(d.phase>=.88&&d.onPromote){d.onPromote();d.onPromote=null;}
        if(d.phase>=1){end(id);continue;}
        d.action?.pose(d.phase);
      }
      return true;
    }
    return {begin,sync,clear,has:id=>live.has(id),pose:id=>live.get(id)?.phase??null,
      get moving(){return live.size>0;}};
  }
  return {create};
})();
