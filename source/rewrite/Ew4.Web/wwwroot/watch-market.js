'use strict';
// The exchange is stretched across the market street. Use the first post
// as a compass so the same drill fits the rotated English and Flemish towns.
window.WatchMarket=function({branch,plan,town,timedRoute,polar,ease,mix}){
  const axis=town.userData.site.posts[0],clock=Math.atan2(...axis);
  const scale=Math.hypot(...axis)/5.2;
  const post=(x,z)=>[x*scale,z*scale];
  // The paired files fan out only after the last set of shop fronts.
  function fan(points,x,z){
    const [a,b]=points.at(-1);
    for(let j=1;j<=16;j++){
      const f=j/16;
      points.push([mix(a,x,ease(f)),mix(b,z,f)]);
    }
  }
  if(branch==='horse'){
    for(const a of plan){
      const side=a.i%2?-1:1,row=Math.floor(a.i/2);
      const lane=a.lane=side*[3.73,2.25,.77][row];
      a.front=a.i>=2;a.depth=a.front?33.45:32.3;a.lateral=lane*4.22;
      a.courtScale=.61*scale;
      // The inner and outer pairs turn into the central avenue behind
      // the mounted command pair. All six remain on the paving at rest.
      const x=side*1.36;
      a.backtrack=[2.26,.05,1.71,.4,.59,.5][a.i]*scale;
      const route=[];
      if(row){
        if(row===2)route.push(post(side*10.25,side===1?-.58:.06));
        for(let j=0;j<=12;j++){
          const t=j/12,u=1-t;
          route.push(post(x+side*3.8*u*u,.06+3.39*t*t));
        }
      }else route.push(post(x,.68));
      route.push(post(x,24.33));
      fan(route,a.lateral,31.35);
      const delay=a.i%2 ? .047 : 0;
      const start=[0,.026,.054][row],end=[.662,.796,.913][row];
      const yaw=clock-(row?side*Math.PI/2:0);
      timedRoute(a,route.map(([x,z])=>polar(clock,z,x)),start+delay,end+delay,yaw);
    }
    return {clock,duration:6.2};
  }
  // Wheel each piece onto the centre line in turn. Allow the whole trail
  // to pass before bringing the dismounted command pair out of the square.
  for(const a of plan){
    const side=a.i%2?-1:1,gun=a.i>=2;
    const lane=a.i ? 1.49 : .77;
    const route=gun?
      [[2.31,1.51],[1.51,2.38],[.36,4.01],[.09,6.15],[.09,23.6]]:
      [[lane,-3.83],[lane,27.27]];
    const [start,end]=[[.421,.992],[.396,.969],[0,.54],[.192,.732]][a.i];
    a.courtScale=(gun ? .56 : a.i ? .82 : .66)*scale;
    if(a.i===1)a.backtrack=1.55;
    a.front=gun;a.depth=gun?34.65:30.4;a.lateral=side*(gun?4.6:6.87);
    const points=route.map(([x,z])=>[x*side*scale,z*scale]);
    fan(points,side*(gun?5.51:10.75),gun?33.95:28.65);
    timedRoute(a,points.map(([x,z])=>polar(clock,z,x)),start,end,clock);
  }
  return {clock,duration:8.5};
};
