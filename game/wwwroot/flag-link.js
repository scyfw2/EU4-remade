'use strict';
// One preview gets a single site's drawing inputs, never a session, save or
// player token. The random channel is same-origin and lives for one exchange.
window.GloryFlagLink=(()=>{
  const prefix='ew4-flag-';
  function picture(faction){
    const silk=WatchFoot.standardTexture(THREE,{faction});
    try{
      const c=document.createElement('canvas');
      c.width=384;c.height=240;
      c.getContext('2d').drawImage(silk.image,0,0,c.width,c.height);
      return c.toDataURL();
    }finally{silk.dispose();}
  }
  function open(state,board,cell){
    const site=state.cells[cell],f=state.factions.find(f=>f.id===site?.owner);
    if(!f||!board.cityFlags.has(cell))return;
    const key=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
    const q=new URLSearchParams({map:['conquest1','campaign2_17'].includes(state.scenario)?state.scenario:'current',cell});
    const name=site.name||'';
    const label=language=>name&&(cityLabelText(name,cell,state.map,language)||name);
    const payload={
      city:{name,zh:label('zh'),label:label('en'),kind:site.buildingKind,level:site.buildingLevel,
        angle:board.plot(cell)?.columnSite?.angle||0,special:board.landmarks.get(cell)||null},
      nation:f.id.split('.').at(-1),owner:f.name,flag:f.flag,icon:picture(f)
    };
    const channel=new BroadcastChannel(prefix+key);
    const timer=setTimeout(()=>channel.close(),20000);
    channel.onmessage=({data})=>{
      if(data!=='ready')return;
      channel.postMessage(payload);channel.close();clearTimeout(timer);
    };
    window.open('flags.html?'+q+'#'+key,'_blank','noopener');
  }
  function receive(){
    const key=location.hash.slice(1);
    if(!/^[a-f0-9]{32}$/.test(key))return null;
    return new Promise((resolve,reject)=>{
      const channel=new BroadcastChannel(prefix+key);
      const timer=setTimeout(()=>{
        channel.close();reject(Error('预览已过期，请从战局重新打开换旗。'));
      },5000);
      channel.onmessage=({data})=>{
        if(!data?.icon?.startsWith('data:image/png;base64,'))return;
        channel.close();clearTimeout(timer);resolve(data);
      };
      channel.postMessage('ready');
    });
  }
  return {open,receive};
})();
