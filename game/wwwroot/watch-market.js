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
      a.backtrack=[.26,.05,.61,.4,.59,.5][a.i]*scale;
      const route=[];
      if(row){
        if(row===2)route.push(post(side*10.25,side===1?-.58:.06));
        for(let j=0;j<=12;j++){
          // Round the open side of the plinth from both adjoining streets.
          const t=j/12,u=1-t;
          route.push(post(side*(5.91*u*u*u+3*4.84*t*u*u)+x*t*t*(3*u+t),
            3*4.21*t*t*u+5.82*t*t*t));
        }
      }else route.push(post(x,5.84));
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
    const route=gun?
      [[4.76,.37],[4.51,1.54],[3.95,2.88],[2.85,4.09],[1.61,5.05],[.54,6.55],[.09,8.47],[.09,23.6]]:
      [[4.22,-1.81],[4.38,.17],[4.01,1.98],[3.13,3.43],[2.29,4.03],[1.27,5.49],[1.27,27.27]];
    const [start,end]=[[.421,.992],[.396,.969],[0,.54],[.192,.732]][a.i];
    a.courtScale=(gun ? .56 : a.i ? .82 : .66)*scale;
    if(a.i===1)a.backtrack=.23;
    a.front=gun;a.depth=gun?34.65:30.4;a.lateral=side*(gun?4.6:6.87);
    const points=route.map(([x,z])=>[x*side*scale,z*scale]);
    fan(points,side*(gun?5.51:10.75),gun?33.95:28.65);
    timedRoute(a,points.map(([x,z])=>polar(clock,z,x)),start,end,clock);
  }
  return {clock,duration:8.5};
};
