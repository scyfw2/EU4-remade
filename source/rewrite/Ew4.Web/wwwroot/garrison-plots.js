'use strict';
// A parade ground is described in the same local frame as the building.
// The bearing turns both the rank and the door it faces.
window.GloryGarrisonPlots=(()=>{
  // Centre (x,z), approach in degrees, deck height and scale by branch.
  // At Westminster the bridge deck lies above the Thames, between railings.
  const squares={
    fr:     [ 1.27, 4.10,-64,.49,.103,.113,.14,.116],
    gb:     [15.60, 9.30, 90,2.20,.065,.047,.104,.049],
    common: [-7.57,11.61,-48,.49,.071,.088,.071,.082],
    pu:     [  .31, 8.63,-59,.49,.078,.113,.134,.107],
    au:     [  .02,19.16,-40,.53,.14,.17,.14,.144],
    ru:     [-3.04, 7.28, 87,.49,.109,.16,.163,.155],
    es:     [-5.41, 9.51,-53,.81,.14,.139,.139,.127],
    it:     [ 6.47, 5.54, 80,1.02,.13,.16,.13,.15],
    tk:     [ 1.55,19.93,-68,.49,.11,.098,.108,.094],
    eg:     [-1.33, 6.67,  0,.49,.08,.13,.08,.108],
    us:     [ 2.04,11.80, 13,.65,.128,.149,.132,.142],
    ca:     [ 2.03,10.27, 99,.55,.106,.081,.119,.079]
  };
  function parade(x,z,bearing,floor,horse,gun,foot,armor){
    const c=Math.cos(bearing),s=Math.sin(bearing),u=c*x-s*z,v=s*x+c*z;
    return {bearing,scale:1,floor,line:true,
      horse:[u,v,horse],gun:[u,v,gun],foot:[u,v,foot],armor:[u,v,armor]};
  }
  return function(item,kind,special){
    const yard=item.userData.site?.court;
    if(yard){
      if(kind==='city')return {...yard,foot:[.42,-.19,.171],armor:[0,.14,.16]};
      if(kind==='stable')return {...yard,foot:[0,1.87,.25],armor:[0,2.2,.233]};
      return {...yard,foot:[0,1.30,.248],armor:[0,1.82,.21]};
    }
    const code=typeof special==='string'&&special.match(/^capital_(\w+)\.png$/)?.[1];
    const square=squares[code]||window.GloryAsia?.cities[code]?.square;
    if(square){
      const [x,z,angle,...rest]=square;
      return parade(x,z,angle*Math.PI/180,...rest);
    }
  };
})();
