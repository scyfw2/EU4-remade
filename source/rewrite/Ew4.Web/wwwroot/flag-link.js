'use strict';
// Pass only a site's drawing inputs. Keep one snapshot per tab for reloads,
// and answer independent viewers on a random same-origin channel.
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
  function link(state,board,cell){
    const site=state.cells[cell],f=state.factions.find(f=>f.id===site?.owner);
    if(!f||!board.cityFlags.has(cell))return;
    const key=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
    const q=new URLSearchParams({map:['conquest1','campaign2_17'].includes(state.scenario)?state.scenario:'current',cell});
    const name=site.name||'';
    const label=language=>name&&(cityLabelText(name,cell,state.map,language)||name);
    const payload={
      city:{name,profile:site.buildingKind==='port'?state.units.find(u=>u.cell===cell&&u.category==='naval')?.profile:null,zh:label('zh'),label:label('en'),kind:site.buildingKind,level:site.buildingLevel,
        waterTown:GloryChannelTowns.snapshot(board.plot(cell)?.program?.waterTown),
        region:board.plot(cell)?.region,angle:board.plot(cell)?.columnSite?.angle||0,special:board.landmarks.get(cell)||null},
      nation:f.id.split('.').at(-1),owner:f.name,flag:WatchFoot.flagCode(f),icon:picture(f)
    };
    cache(key,payload);
    share(key,payload,20000);
    return 'flags.html?'+q+'#'+key;
  }
  function cache(key,payload){
    try{sessionStorage.setItem(prefix+'preview',JSON.stringify({key,payload}));}catch{}
  }
  function share(key,payload,timeout){
    if(!window.BroadcastChannel)return;
    const channel=new BroadcastChannel(prefix+key);
    channel.onmessage=({data})=>{if(data==='ready')channel.postMessage(payload);};
    if(timeout)setTimeout(()=>channel.close(),timeout);
    else window.addEventListener('pagehide',()=>channel.close(),{once:true});
  }
  async function receive(){
    const key=location.hash.slice(1);
    if(!/^[a-f0-9]{32}$/.test(key))return null;
    let payload;
    try{
      const saved=JSON.parse(sessionStorage.getItem(prefix+'preview'));
      if(saved?.key===key)payload=saved.payload;
    }catch{}
    if(!payload&&window.BroadcastChannel){
      payload=await new Promise(resolve=>{
        const channel=new BroadcastChannel(prefix+key);
        const timer=setTimeout(()=>{channel.close();resolve(null);},1800);
        channel.onmessage=({data})=>{
          if(!data?.icon?.startsWith('data:image/png;base64,'))return;
          channel.close();clearTimeout(timer);resolve(data);
        };
        channel.postMessage('ready');
      });
    }
    if(payload){
      cache(key,payload);share(key,payload);
    }
    return payload;
  }
  return {link,receive};
})();
