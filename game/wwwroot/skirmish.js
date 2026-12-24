'use strict';
// Extended order. Use a shared clock for the footsteps, the musket and
// the existing muzzle events. Never create an attack or roll damage here.
window.GlorySkirmish=(()=>{
  const sat=t=>Math.max(0,Math.min(1,t));
  function ease(t){t=sat(t);return t*t*(3-2*t);}
  const pulse=(t,a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)));

  function schedule(plans,combat,models,speed){
    for(const p of plans){
      if(p.profile.library!=='army_lightinfantry')continue;
      const team=models.get(p.id)?.userData;
      if(team?.kind!==2)continue;
      const count=team.slots.length,front=Math.ceil(count/2);
      const counter=p.id===combat.defender;
      const first=p.firstShot*speed*.001+(counter ? .29 : 0);
      // In an odd section the extra forward man covers the open flank
      // (or the centre). The other two files each have a loaded partner.
      const shots=team.slots.map((_,i)=>i<front?
        first+.156*i:first+1.16+.224*(i-front));
      p.skirmish={shots,counter};
      p.hitAt=Math.max(p.hitAt,(shots.at(-1)+.155)*1000/speed);
    }
  }

  function drill(d,fire,i,t,ready,finish,end){
    const {shots,counter}=fire.skirmish;
    const n=d.slots.length,{front,lateral}=d.slots[i],dt=t-shots[i];
    const lead=shots[0],side=n===3&&!front?1:lateral;
    const lane=front?side*(n===3?54:62):(n===3?19:side*31);
    const spread=pulse(t,.02+.034*i,lead-.25,finish-.04,end-.10);
    const advance=front?pulse(dt,-.77,-.29,.13,.88):
      pulse(dt,-.96,-.315,.15,.86);
    // The foremost man clears the line of fire and withdraws along
    // the OUTSIDE of the pair. His partner passes on the inside.
    const off=pulse(dt,.08,.37,1.14,1.57);
    const x=(front?-9:-31)+(front?(counter?30:58):(counter?51:75))*advance;
    const z=lane+(front?side*9*off:side*3*advance)+(i%2?2:-2);
    const step=Math.max(pulse(t,.015,.16,lead-.46,lead-.21),
      front?0:pulse(dt,-.965,-.815,-.51,-.294),
      pulse(dt,.13,.315,.685,.885),pulse(t,finish-.04,finish+.23,end-.36,end-.09));
    const walk=step*(counter ? .73 : 1);
    const low=counter?pulse(t,.01,.22,lead-.51,lead-.24):0;
    const wait=front?0:pulse(t,.065,.34,shots[i]-1.01,shots[i]-.74);
    const crouch=Math.max(low,wait,pulse(dt,-.41,-.145,.14,.36)*
      (counter||front&&i%2===0?1:.16));
    const aim=pulse(dt,-.51,-.15,.102,.31);
    const recoil=pulse(dt,-.004,.042,.082,.257);
    const load=sat((dt-.235)/(front ? .89 : 1.05));
    return {ready,aim,recoil,load,cover:Math.max(low,.58*wait),
      scout:{spread,x,z,walk,crouch,turn:side*(.41*off-.25*step)*(1-aim)}};
  }

  function officer(fire,time){
    const t=(time-fire.started-fire.delay)*fire.speed*.001;
    const last=fire.segments.at(-1),finish=last.start*fire.speed*.001,end=last.end*fire.speed*.001;
    const first=fire.skirmish.shots[0];
    return {weight:pulse(t,0,.61,finish,end-.1),
      walk:Math.max(pulse(t,0,.11,.46,.65),pulse(t,finish,finish+.19,end-.3,end-.1)),
      order:pulse(t,.04,.27,.48,.82)+pulse(t,first+.12,first+.36,first+.57,first+.91)};
  }
  return {schedule,drill,officer};
})();
