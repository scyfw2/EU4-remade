'use strict';
// The loading court opens onto three horse lanes. The stud's field gates
// admit just one gun and its two crewmen abreast. Reverse the same tracks
// when returning, so nobody turns through a fence or the suspended barrel.
window.WatchYard=function({kind,branch,plan,timedRoute,ease,mix}){
  function bend(points,x,z,n=16){
    const [u,v]=points.at(-1);
    for(let j=1;j<=n;j++){
      const f=j/n;
      points.push([mix(u,x,ease(f)),mix(v,z,f)]);
    }
  }
  if(branch==='horse'){
    const stable=kind==='stable';
    // The rear rank is staggered to the east of the cart. Narrow to
    // three files between the timber pile and the suspended barrel.
    const files=[-1,1,0,0,-1,1];
    for(const a of plan){
      const i=a.i,side=i%2?1:-1;
      a.lane=side*1.295*[2.5,.5,1.5][Math.floor(i/2)];
      a.lateral=a.lane*4.22;a.front=i>=2;a.depth=i<2?32.3:33.45;
      let points,start,end;
      if(stable){
        // Leave room behind the posts to wheel about on the return leg.
        // The leading pair peels off first, then the middle rank.
        a.courtScale=.867;
        const x=side*2.68,z=i<2?8.55:i<4?-2.93:2.78;
        points=[[x,z],[x,19.65]];
        start=i<2?0:i<4?.056:.023;
        end=i<2?.638:i<4?1:.797;
      }else{
        a.courtScale=.824;
        const lead=i<3,file=files[i];
        const post=(lead?2.13:3.42)+5.08*file,x=-.28+2.89*file;
        points=[[post,lead?3.18:-2.91],[post,lead?4.92:-1.46]];
        bend(points,x,lead?9.69:9.09);
        points.push([x,15.74]);
        start=lead?0:.045;end=lead?.768:1;
      }
      // Finish straight so that the riders are parallel before they turn.
      bend(points,a.lateral,stable?29.5:29.46,stable?13:16);
      points.push([a.lateral,31.35]);
      timedRoute(a,points,start,end,0);
    }
    return {duration:stable?5.3:5.66,clock:0};
  }

  // The west section takes the centre line first. Open out only when the
  // trails have cleared the gateposts. The command pair follows on foot.
  for(const a of plan){
    const i=a.i,gun=i>=2,side=i===0||i===3?1:-1;
    a.front=gun;a.lateral=side*(gun?4.6:6.87);a.depth=gun?34.65:30.4;
    const points=[[side*(gun?3.3:2.92),gun?5.32:-3.38]];
    const lane=side*(gun?.42:1.51);
    bend(points,lane,gun?13.22:9);
    points.push([lane,gun?22.56:19.65]);
    bend(points,side*(gun?5.51:10.75),gun?31.88:28.86);
    const start=gun?(i===2?0:.21):.418;
    timedRoute(a,points,start,gun?start+.54:1,0);
  }
  return {duration:7.44,clock:0};
};
