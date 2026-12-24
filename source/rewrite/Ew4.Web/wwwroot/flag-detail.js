'use strict';
// The rooftop watch is built in the local coordinates of the actual roof.
// The hatch centre is behind the socket, ready for the replacement staff.
window.GloryFlagDetail=(()=>{
  const k=.061,release=.376,swap=.514,height=9.4;
  const ease=x=>(x=Math.max(0,Math.min(1,x)),x*x*(3-2*x));
  function choreography(p,mast){
    const step=(a,b)=>ease((p-a)/(b-a));
    const pulse=(a,b,c,d)=>step(a,b)-step(c,d);
    const enter=pulse(.042,.148,.863,.969);
    const open=pulse(0,.061,.205,.257)+pulse(.762,.81,.949,1);
    const lower=step(.441,.51),raise=step(.518,.621);
    const part=lower-raise,haul=pulse(.292,.356,.68,.73);
    const pull=pulse(.304,.344,.344,release),push=pulse(.344,.391,.394,.437);
    const crossing=pulse(.413,.504,.613,.684);
    const approach=pulse(.145,.216,.793,.856);
    // Catch the inclined staff near its pin, bring it upright to lift it
    // free. The replacement is set vertically and then eased outwards.
    const pivot=mast?.lean ? 1-pulse(.207,.291,.733,.807) : 0;
    const reach=pivot*pulse(.14,.212,.794,.852);
    const x=-2.17+1.19*approach-1.64*crossing-.23*pull+.17*push+.64*reach;
    const y=-5.32*(1-enter);
    // Wind up, drive the hands forward, then follow through with empty hands.
    const shaft=-1.64*crossing-.23*pull-.19*push;
    const lift=.62*haul+.49*push-(height+.66)*part;
    const lean=.057*pull-.15*push+.04*pulse(.608,.641,.658,.689)+pivot*(mast?.lean||0);
    const roll=p<=release ? .39*step(.226,.316) : 1-step(.706,.799);
    const climb=pulse(.042,.065,.134,.154)+pulse(.856,.875,.954,.981);
    const walk=.76*(pulse(.147,.169,.202,.22)+pulse(.408,.43,.485,.51)
      +pulse(.606,.629,.666,.692)+pulse(.79,.808,.84,.867))+.57*climb;
    const crouch=Math.max(.92*reach,.44*(pulse(.203,.279,.329,.371)+pulse(.677,.726,.759,.814))+
      .64*part+.32*climb);
    return {x,y,shaft,lift,lean,roll,open,walk,crouch,reach,old:p<swap,
      grip:pulse(.18,.235,.394,.439)+pulse(.505,.523,.772,.818),haul,part,enter};
  }
  function build(T,mast,frame){
    const root=new T.Group();
    root.name='roof-watch';root.add(frame);
    const socket=new T.Group();socket.position.set(mast.x,mast.y,mast.z);
    socket.rotation.y=mast.angle;root.add(socket);
    // Two lids, separated by the narrow slot that receives a furled pole.
    const hatch=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshLambertMaterial(),7);
    hatch.position.x=-2.19;hatch.receiveShadow=true;socket.add(hatch);
    const pose=new T.Object3D();
    let last=-1;
    function doors(open){
      if(last===open)return;
      let n=0;
      function panel(x,y,z,w,h,d,angle,tint){
        pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.x=angle;
        pose.updateMatrix();hatch.setMatrixAt(n,pose.matrix);
        if(last<0)hatch.setColorAt(n,new T.Color(tint));
        n++;
      }
      panel(0,-.13,0,1.71,.06,1.4,0,0x1e1915);
      for(const side of [-1,1]){
        const a=side*open*1.56,c=Math.cos(a),s=Math.sin(a);
        function piece(x,y,w,h,tint){
          panel(x,c*y+s*side*.27,side*.69+s*y-c*side*.27,w,h,.54,a,tint);
        }
        piece(0,-.028,1.69,.077,0x61422e);
        for(const x of [-.53,.56])piece(x,.018,.076,.02,0x302f2b);
      }
      last=open;hatch.instanceMatrix.needsUpdate=true;
    }
    doors(0);
    const dispose=()=>hatch.dispose();
    hatch.geometry.addEventListener('dispose',dispose);
    return {root,socket,doors};
  }
  function retire(detail){
    if(!detail)return;
    detail.doors(0);
    const m=detail.team?.mesh;
    if(m){
      m.removeFromParent();m.geometry.dispose();m.material.dispose();
      detail.team=null;
    }
  }
  function guard(T,faction){
    const id=faction.id.split('.').at(-1);
    const variant={gbr:0,spa:1,por:1,pru:3,usa:4,fra:5,rus:6,aus:7,hre:7,tur:8,egy:8}[id]??2;
    return GloryFoot.build(T,1,variant,1,false);
  }
  function move(T,detail,faction,q){
    detail.doors(q.open);
    if(!detail.team){
      const team=detail.team=guard(T,faction);
      const m=team.mesh;
      m.scale.setScalar(k);m.name='roof-flag-bearer';m.castShadow=false;
      // Clip the figure to the opening during the ladder ascent/descent.
      m.material.onBeforeCompile=shader=>{
        shader.vertexShader='varying float deckY;\n'+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\ndeckY=position.y;');
        shader.fragmentShader='varying float deckY;\n'+shader.fragmentShader.replace('#include <color_fragment>',
          '#include <color_fragment>\nif(deckY<0.)discard;');
      };
      detail.socket.add(m);
    }
    const {team}=detail,a=team.actors[0],grips={};
    const axis=[-Math.sin(q.lean),Math.cos(q.lean),0];
    const travel=Math.abs(q.x+2.17)+q.enter*3.7;
    a.phase=2*Math.PI*travel/(GloryFoot.stride*k);
    const shaftTop=height+q.lift;
    for(const s of [-1,1]){
      const adjust=q.part*Math.sin(2*Math.PI*(q.part*2+s*.22))*.22;
      const upright=3.04+.55*s+.33*q.haul-1.24*q.crouch+adjust;
      const y=upright+(.83+.17*s-upright)*Math.min(1,q.reach*1.55);
      const hold=q.grip*ease((shaftTop-y+.1)/.53);
      const x=q.shaft-Math.tan(q.lean)*(y-q.lift);
      grips[s]={point:[x/k,y/k,0],hold};
    }
    GloryFoot.pose(team,a,[q.x/k,q.y/k,0],{walk:q.walk,crouch:q.crouch,
      ready:0,aim:0,fall:0,load:0,recoil:0,staff:{axis,grips}});
    team.commit();
  }
  return {build,move,retire,choreography,height,release};
})();
