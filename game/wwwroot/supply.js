'use strict';
// Keep server-selected routes and the normal client's animated 》artwork. A ribbon is
// a strip of cross sections in world space, projected with the same axes as the board.
// Projecting these small strips separately lets static terrain and shadows stay cached.
window.GlorySupply=(()=>{
  const B=Ew4Battlefield;
  let cache;
  function strip(band,board,half){
    const nodes=[];
    function sample(p,angle){
      const dx=-Math.sin(angle)*half,dz=Math.cos(angle)*half;
      const l={x:p.x+dx,y:p.y+dz},r={x:p.x-dx,y:p.y-dz};
      const height=q=>board.routeHeight(q.x,q.y);
      // Keep a ribbon straddling a bridge or a narrow bank on the deck.
      const h=height(p),edge=q=>h+Math.max(-1.8,Math.min(1.8,height(q)-h));
      nodes.push({p,l,r,h,lh:edge(l),rh:edge(r)});
    }
    for(const {a,b,length,angle,turn} of band.steps){
      const count=Math.ceil(length/2.8);
      for(let j=0;j<count;j++){
        const t=j/count;
        sample({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t},angle+turn*t);
      }
    }
    const tail=band.steps.at(-1);
    sample(tail.b,tail.angle+tail.turn);
    let length=0;
    // Low-pass both banks to avoid folding a chevron at a shoreline seam.
    const row=nodes.map((node,i)=>{
      const n=nodes[i-1]||node,m=nodes[i+1]||node;
      const smooth=k=>.6+(n[k]+node[k]*2+m[k])*.25;
      const h=smooth('h');
      if(i)length+=Math.hypot(node.p.x-n.p.x,node.p.y-n.p.y,(m.h+node.h-n.h-(nodes[i-2]||n).h)*.25);
      return {...node,h,lh:smooth('lh'),rh:smooth('rh'),s:length};
    });
    return {row,length,band};
  }
  function draw(b,lines,tile,board,project){
    const d=b.draw,z=b.zoom,scale=Math.max(.55,Math.min(1.35,1/z)),half=9*scale;
    if(cache?.lines!==lines||cache.board!==board||cache.half!==half){
      cache={lines,board,half,strips:lines.bands.map(band=>strip(band,board,half))};
    }
    d.save();
    // The HUD is drawn above the depth buffer. Stop at the outline
    // of the visible column, even when its lead company is a battery.
    const id=b.selected?.id,column=board.corps?.models.get(id)?.root;
    const subject=column?.visible?column:board.batteries.models.get(id);
    if(subject){
      const {x,y:h,z}=subject.position,k=subject.scale.x,packed=subject===column;
      const c=project({x,y:z},h+(packed?4:10)*k),radius=packed?Math.min(29,23*k):23*k;
      d.beginPath();d.rect(-5000,-5000,15000,15000);
      d.moveTo(c.x+radius,c.y);
      d.ellipse(c.x,c.y,radius,packed?radius*.84:21*k,0,0,2*Math.PI);d.clip('evenodd');
    }
    d.lineJoin=d.lineCap='round';
    const stroke=(color,w)=>{d.strokeStyle=color;d.lineWidth=w/z;d.stroke();};
    for(const {band,row,length} of cache.strips){
      if(!band.points.some(p=>b.visible(p)))continue;
      const {ghost,color}=band;
      const path=row.map(n=>({c:project(n.p,n.h),l:project(n.l,n.lh),r:project(n.r,n.rh),s:n.s}));
      const start=path[0],end=path.at(-1);
      d.beginPath();d.moveTo(start.l.x,start.l.y);
      for(const p of path)d.lineTo(p.l.x,p.l.y);
      function cap({c,l,r},near){
        const k=half/Math.max(.01,Math.hypot(c.x-near.x,c.y-near.y));
        const dx=(c.x-near.x)*k,dy=(c.y-near.y)*k;
        d.bezierCurveTo(l.x+dx,l.y+dy,r.x+dx,r.y+dy,r.x,r.y);
      }
      cap(end,path.at(-2).c);
      for(let i=path.length-2;i>=0;i--)d.lineTo(path[i].r.x,path[i].r.y);
      cap({c:start.c,l:start.r,r:start.l},path[1].c);
      d.closePath();
      d.globalAlpha=ghost?.14:.44;d.fillStyle=color;d.fill();
      d.globalAlpha=ghost?.23:.66;stroke('#233a34',2.4);stroke(color,1.2);d.globalAlpha=1;
      if(ghost){
        d.save();d.setLineDash([6/z,5/z]);
        d.beginPath();for(const p of path)d.lineTo(p.c.x,p.c.y);
        stroke('#491b16',3.6);stroke('#ffc6b2',1.9);d.restore();continue;
      }
      const step=24*scale,marker=tile(color);
      let i=0;
      for(let n=(b.time*.032*scale)%step;n<length;n+=step){
        while(i+2<path.length&&path[i+1].s<=n)i++;
        const p=path[i],q=path[i+1],t=(n-p.s)/(q.s-p.s);
        const mix=(a,b)=>a+(b-a)*t;
        // The two basis vectors include local grade and camber. No camera-angle
        // special cases, and arrow speed follows distance along the terrain.
        const a=path[Math.max(0,i-2)],e=path[Math.min(path.length-1,i+3)];
        const k=scale/(e.s-a.s);
        const cross=axis=>mix(p.l[axis]-p.r[axis],q.l[axis]-q.r[axis])/18;
        d.save();d.globalAlpha=Math.min(1,n/(8*scale),(length-n)/(8*scale));
        d.transform((e.c.x-a.c.x)*k,(e.c.y-a.c.y)*k,cross('x'),cross('y'),mix(p.c.x,q.c.x),mix(p.c.y,q.c.y));
        d.drawImage(marker,-13,-8,26,16);d.restore();
      }
    }
    d.restore();
  }
  function pins(b,{depots,pins,cuts},board,project){
    const d=b.draw,z=b.zoom,width=b.state.width;
    const point=cell=>{
      const p=B.point(cell,width);
      return project(p,board.routeHeight(p.x,p.y)+.6);
    };
    const stroke=(c,w)=>{d.lineWidth=w/z;d.strokeStyle=c;d.stroke();};
    d.save();d.lineCap='round';
    const size=Math.min(18,22/z);
    for(const [site,color] of pins){
      const p=point(site);
      d.beginPath();d.arc(p.x+13,p.y-14,size*.54+Math.sin(b.time*.005),0,Math.PI*2);
      d.save();d.globalAlpha=.33;stroke(color,9);d.restore();
      stroke('#202521',4);stroke(color,2);
    }
    const icon=b.api.image('ui/image_ui_hd/marker_food.png');
    if(icon.complete&&icon.naturalWidth)for(const cell of depots){
      const p=point(cell);d.drawImage(icon,p.x+13-size*.5,p.y-14-size*.5,size,size);
    }
    for(const cell of cuts){
      const p=point(cell),k=Math.min(12,9/z);
      d.beginPath();d.moveTo(p.x-k,p.y-k);d.lineTo(p.x+k,p.y+k);
      d.moveTo(p.x+k,p.y-k);d.lineTo(p.x-k,p.y+k);
      stroke('#391811',6);stroke(B.supplyColors.blocked,3.5);
    }
    d.restore();
  }
  return {draw,pins};
})();
