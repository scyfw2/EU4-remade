// The Prado and the Roman Forum. Measurements in local map units.
window.GlorySouth=function(k){
  'use strict';
  const {pi,quarter,slate,stone,chalk,ash,tiles,shade,pane,brass,random,p,at,tri,quad,
    box,round,panel,gable,scaled,avenue,paving,streetTree,fringe,terrace,arch}=k;
  const marble=0xf3e4c9,granite=0xa59585,honey=0xd0aa80,lead=0x566367;
  function cross(y){
    round(brass,0,y,0,.36,.61,.24,7);
    box(brass,0,y+.6,0,.15,1.63,.16);
    box(brass,0,y+1.68,0,1.17,.16,.16);
  }
  function basin(x,z){
    round(granite,x,.43,z,2.54,.46,2.67,14);
    round(0x618789,x,.9,z,2.25,.09,2.27,14);
    round(stone,x,.97,z,.65,1.07,.29);
    round(chalk,x,2.04,z,.28,.45,1.09);
    round(marble,x,2.49,z,.39,.52,.14);
  }
  function alcala(){
    // Three vaulted carriageways and two flat-headed pedestrian passages.
    box(stone,0,.24,0,27.5,.6,5.8);
    const limestone=0xcabbab;
    for(const x of [-5.6,0,5.6])arch(x,5.31,2.17,3.6,limestone,marble);
    for(const side of [-1,1]){
      for(const [u,w,depth] of [[2.8,1.26,3.6],[8.3,1.06,3.6],[12.34,1.72,3.42]]){
        const x=side*u;
        box(limestone,x,.84,0,w,7.05,depth);
        box(granite,x,.84,0,w+.33,1.12,depth+.4);
        box(marble,x,5.04,0,w+.25,.35,depth+.35);
      }
      box(limestone,side*10.15,5.09,0,2.66,2.8,3.42);
      box(chalk,side*10.15,5.05,0,3.18,.51,3.9);
    }
    box(granite,0,7.87,0,26.8,.54,4.27);
    box(limestone,0,8.41,0,26.46,.86,4.12);
    box(marble,0,9.27,0,27.32,.46,4.76);
    box(limestone,0,9.73,0,26.51,.69,4.03);
    box(stone,0,9.73,0,8.5,2.83,4.39);
    box(marble,0,12.56,0,9.13,.41,4.93);
    for(const a of [0,pi])at(0,0,a,()=>{
      for(const x of [-12.64,-11.94,-8.31,-2.8,2.8,8.31,11.94,12.64]){
        box(granite,x,.8,2.01,.92,1.49,1.06);
        round(chalk,x,2.29,2.09,.42,5.12,.34,7);
        box(marble,x,7.41,2.05,.9,.46,.8);
        box(marble,x,8.43,2.1,.45,.8,.42);
      }
      for(const x of [-5.6,0,5.6]){
        round(chalk,x,7.03,2.01,.25,.88,.53,6);
        box(chalk,x,8.62,2.12,2.93,.29,.16);
      }
      panel(granite,0,10.16,2.22,6.61,1.98);
      for(let i=0;i<3;i++)panel(0xe5ce99,0,10.51+i*.44,2.25,3.2+i%2*1.7,.14);
      tri(chalk,p(-4.5,12.95,2.34),p(4.5,12.95,2.34),p(0,14.6,2.34));
      round(marble,0,12.73,2.47,.23,1.5,.94,7);
      round(brass,0,14.23,2.47,.56,.49,.48);
    });
    for(const x of [-12.2,-8.22,-3.7,-2.38,2.38,3.7,8.22,12.2]){
      const y=Math.abs(x)<4?12.97:10.42;
      box(granite,x,y,0,1.34,.37,1.45);
      round(chalk,x,y+.37,0,.29,1.26,.67,6);
      round(marble,x,y+1.63,0,.65,.68,.18,6);
    }
    box(stone,0,12.96,0,4.1,1.13,3.52);
    round(chalk,0,14.09,0,1.03,1.23,.8);
  }
  function palace(){
    // Court wings with rusticated bases, a full piano nobile and square corner pavilions.
    function wing(x,z,w,d,eave,tower){
      at(x,z,0,()=>{
        box(granite,0,.2,0,w,3.11,d);
        box(0xd7c4a5,0,3.31,0,w,eave-3.31,d);
        for(const y of [1,3.06,eave-1.15,eave-.45])box(marble,0,y,0,w+.45,.28,d+.45);
        for(let i=0;i<4;i++)at(0,0,i*quarter,()=>{
          const span=i%2?d:w,face=(i%2?w:d)/2+.04,n=Math.round(span/1.67);
          for(let j=0;j<n;j++){
            const u=span*((j+.5)/n-.5);
            panel(shade,u,1.16,face,.81,1.46);
            panel(pane,u,3.89,face,.81,2.06);
            panel(pane,u,6.58,face,.72,1.07);
            if(tower)panel(shade,u,8.27,face,.77,1.23);
            panel(marble,u,5.96,face+.04,1.13,.21);
            if(j>0)box(chalk,u-span/(2*n),3.33,face,.26,eave-4.46,.42);
            box(chalk,u,eave-.2,face,.36,.65,.34);
          }
          box(marble,0,eave+.41,face,span+.25,.15,.36);
        });
        gable(lead,eave-.19,w,d,tower?2.61:1.49,tower?w*.46:1.37);
        if(tower)round(brass,0,eave+2.33,0,.2,.93,.06);
      });
    }
    wing(0,-2.11,15.2,5.6,9.2,false);
    for(const sign of [-1,1])wing(sign*10.04,-.33,5.2,9.2,11.1,true);
    wing(0,1.8,6.34,2.65,11.1,true);
    for(const x of [-2.53,-1.58,1.58,2.53])round(marble,x,3.33,3.45,.26,6.64,.21,6);
    box(chalk,0,9.94,3.49,6.55,.57,1.07);
    panel(shade,0,.61,3.23,1.74,2.38);
    // Chapel cupola with alternating lead sheets and pale stone lantern.
    round(ash,0,10,-2,3.16,4.44,3.16,16);
    for(let j=0;j<12;j++)at(0,-2,j*pi/6,()=>box(chalk,0,10.44,3.07,.64,4.22,.51));
    round(marble,0,14.44,-2,3.58,.52,3.58,16);
    const crown=[[3.46,14.96],[3.29,16.61],[2.58,18.14],[1.72,19.16],[.88,19.68]];
    for(let i=1;i<crown.length;i++){
      const [r,y]=crown[i-1],[t,h]=crown[i];
      round(slate,0,y,-2,r,h-y,t,16);
      for(let j=0;j<8;j++)at(0,-2,j*pi/4,()=>{
        quad(0x929288,p(-.1,y,r),p(.1,y,r),p(.1,h,t),p(-.1,h,t));
      });
    }
    round(chalk,0,19.68,-2,.84,1.46,.84);
    round(lead,0,21.14,-2,1.12,1.12,.26);
    at(0,-2,0,()=>cross(22.26));
  }
  function madrid(){
    paving(26);
    avenue(-10,25,12,-21,3.24);
    avenue(-26,6,25,-3,2.43);
    avenue(-22,-7,23,13,2.25);
    round(0x9b8c74,3,.48,5,13,.15,13,28);
    round(0xd0bfa3,3,.63,5,12.54,.17,12.54,28);
    at(-3,-10.45,.11,palace);
    at(3,5,-.19,()=>scaled(.97,alcala));
    basin(-1,14.41);
    for(const row of [
      [-19,-15,-5,-21.5,4.83,3,3],[-3,-21.6,11,-20.7,4.52,3,4],
      [12.55,-19,21,-11,4.26,3,4],[14.2,-14,19,-6,4.3,2,3],
      // The Calle de Alcalá leaves a clear opening in the outer block.
      [22,-10.55,23.23,-6.42,3.82,1,4],[23.51,.4,21.06,8.67,3.93,2,3],
      [15.68,11.81,11.2,21.5,4,2,3],[9,12.3,5.5,22.9,4.2,2,2],
      [-20.76,-12,-18.25,-2.9,4.12,2,3],[-23.34,-7,-24.3,4,3.76,2,3],
      [-16.1,1.06,-9.82,-.93,4,2,3],[-22.67,8,-12.85,6.6,4.2,2,3],
      [-19.78,13.2,-10.3,11.53,4.14,2,3],[-14.45,19.65,-6.77,17.31,4.26,2,3],
      [-4.81,23.31,2.66,23.32,3.86,2,2]])terrace(...row);
    for(let i=0;i<4;i++)for(const sign of [-1,1])streetTree(3.4-i*1.52+sign*2.87,9+i*3.39,3+random());
    for(const [x,z] of [[-16,15.74],[-13,-3],[-21,2],[14,-6.5],[11,-3.68],[18,1.71],[12,7],[18,7],[-12,2.8],[-19,-16.9],[-13,22]])streetTree(x,z,4.13);
    fringe(26);
  }
  function colosseum(){
    // Every bay is curved on two concentric ellipses. The lost outer wall
    // exposes the seating, with broken end faces instead of a closed cylinder.
    const count=24,step=2*pi/count;
    const point=(u,y,d=0)=>p((14+d)*Math.sin(u*step),y,(10.85+d)*Math.cos(u*step));
    const travertine=0xe6c49a,soffit=0x79614d;
    function course(i,base,top,out,inside,paint){
      const a=i-.5,b=i+.5;
      const A=point(a,base,out),B=point(b,base,out),C=point(b,top,out),D=point(a,top,out);
      const E=point(a,base,inside),F=point(b,base,inside),G=point(b,top,inside),H=point(a,top,inside);
      quad(paint,A,B,C,D);quad(honey,F,E,H,G);quad(paint,D,C,G,H);
      quad(granite,A,E,F,B);quad(stone,A,D,H,E);quad(stone,B,F,G,C);
    }
    // Sand floor, hypogeum and stepped cavea, open towards the sky.
    for(let i=0;i<count;i++){
      tri(0xc3a485,p(0,.73,0),point(i+.5,.73,-6.7),point(i-.5,.73,-6.7));
      for(let j=0;j<7;j++){
        const y=.71+j*.79,d=-6.86+j*.81;
        course(i,y,y+.84,d+.81,d,j%2?0xcdac86:0xb18a69);
      }
    }
    for(let i=-2;i<=2;i++)box(0x957559,0,.76,i*1.19,9-Math.abs(i),.18,.49);
    box(soffit,0,.77,0,12.07,.25,.42);
    const trim=0xf4d9b5;
    for(let i=0;i<count;i++){
      const height=Math.min(i,count-i);
      const rows=height<=4?2:3;
      course(i,.28,.91,.36,-1.38,granite);
      for(let j=0;j<rows;j++){
        const base=.91+4.36*j,spring=base+2.33,head=base+4.02;
        const exterior=-j*.09,inside=exterior-1.31;
        const r=.334;
        // A pier between adjacent openings, including its return and engaged shaft.
        for(const side of [-1,1]){
          const a=i+side*r,b=i+side*.5;
          for(const [offset,color] of [[exterior,travertine],[inside,0xb59471]])
            quad(color,point(a,base,offset),point(b,base,offset),point(b,head,offset),point(a,head,offset));
          quad(soffit,point(a,base,exterior),point(a,spring,exterior),point(a,spring,inside),point(a,base,inside));
          if(j===2&&(i===5&&side===-1||i===count-5&&side===1))
            quad(honey,point(b,base,exterior),point(b,head,exterior),point(b,head,inside),point(b,base,inside));
        }
        const a=(i-.5)*step;
        at((14+exterior)*Math.sin(a),(10.85+exterior)*Math.cos(a),a,()=>{
          round(chalk,0,base,0,.26,3.68,.2,6);
          box(trim,0,base+3.68,0,.71,.31,.65);
        });
        const edge=(t,offset,lip=0)=>point(i-(r+lip*.058)*Math.cos(t),spring+(1.14+.21*lip)*Math.sin(t),offset);
        const upper=(t,d)=>point(i-r*Math.cos(t),head,d);
        for(let n=0;n<6;n++){
          const u=pi*n/6,v=pi*(n+1)/6;
          for(const d of [inside,exterior])
            quad(d===inside?honey:travertine,edge(u,d),edge(v,d),upper(v,d),upper(u,d));
          quad(soffit,edge(u,inside),edge(v,inside),edge(v,exterior),edge(u,exterior));
          const lip=exterior+.09;
          quad(trim,edge(u,lip),edge(v,lip),edge(v,lip,1),edge(u,lip,1));
        }
        course(i,head,head+.34,exterior+.28,inside-.13,trim);
      }
      if(i>=7&&i<=18){
        const top=14+(i===7?1.08:i===18?1.7:2.98);
        course(i,13.99,top,-.28,-1.53,travertine);
        course(i,top,top+.33,-.02,-1.72,chalk);
        if(top>16)for(const d of [-.2,-1.61])
          quad(soffit,point(i-.14,14.95,d),point(i+.14,14.95,d),point(i+.14,16,d),point(i-.14,16,d));
        if(i>7&&i<18)for(const offset of [-.27,.27]){
          const a=step*(i+offset);
          at(14*Math.sin(a),10.85*Math.cos(a),a,()=>box(chalk,0,16.32,0,.38,.41,.66));
        }
      }
    }
  }
  function basilica(){
    box(stone,0,.24,0,13.48,.71,12.56);
    box(honey,0,.95,0,11.6,7.12,11.2);
    box(marble,0,8.07,0,12.14,.45,11.61);
    at(0,0,quarter,()=>gable(tiles,8.52,11.8,11.72,2.43,1.6));
    for(const sign of [-1,1]){
      box(chalk,sign*5.59,.96,-1.38,3.95,7.73,4.94);
      box(tiles,sign*5.59,8.69,-1.38,4.3,.61,5.28);
      for(const x of [1.44,3.37,5.36]){
        panel(shade,x*sign,1.01,5.64,1.37,3.88);
        panel(pane,x*sign,5.47,5.64,1.26,2.07);
        round(marble,(x+.72)*sign,.93,6.01,.38,7.36,.31);
      }
    }
    panel(shade,0,1,5.66,1.72,5.4);
    box(marble,0,8.28,6,13.8,.63,1.79);
    box(chalk,0,8.91,5.55,13.14,1.74,1.67);
    box(marble,0,10.65,5.55,13.52,.34,1.86);
    tri(marble,p(-4.03,8.91,6.94),p(4.03,8.91,6.94),p(0,11.59,6.94));
    tri(honey,p(-3.02,9.24,6.97),p(3.02,9.24,6.97),p(0,11.21,6.97));
    for(let i=-4;i<=4;i++){
      round(chalk,i*1.54,10.99,5.74,.28,1.08,.17,6);
      round(marble,i*1.54,12.07,5.74,.19,.31,.14,6);
    }
    at(0,-1.4,0,()=>{
      round(stone,0,9,0,5,1.51,5,20);
      round(shade,0,10.51,0,4.45,4.03,4.45,20);
      for(let j=0;j<16;j++)at(0,0,j*pi/8,()=>{
        box(honey,0,10.52,4.47,.98,4.02,.46);
        for(const x of [-.36,.36])round(marble,x,10.54,4.81,.21,4,.18,5);
      });
      round(marble,0,14.54,0,5.24,.66,5.24,24);
      const profile=[[4.86,15.2],[4.78,16.51],[4.31,18.11],[3.5,19.86],[2.52,21.16],[1.15,22.29]];
      for(let j=1;j<profile.length;j++){
        const [r,y]=profile[j-1],[t,h]=profile[j];
        round(0x76878c,0,y,0,r,h-y,t,32);
        for(let i=0;i<16;i++)at(0,0,i*pi/8,()=>{
          quad(0xd1c6ac,p(-.13,y,r+.04),p(.13,y,r+.04),p(.11,h,t+.04),p(-.11,h,t+.04));
        });
      }
      round(marble,0,22.29,0,1.34,.55,1.34,12);
      round(ash,0,22.84,0,.94,1.6,.94);
      for(let j=0;j<8;j++)at(0,0,j*pi/4,()=>box(chalk,0,22.84,.92,.24,1.6,.27));
      round(lead,0,24.44,0,1.21,1.09,.24,12);
      cross(25.53);
    });
  }
  function rome(){
    paving(26);
    avenue(-22,14,18,-17,3.16);
    avenue(-6,-24,-11,23,2.67);
    avenue(-22,-2,23,16,3.21);
    at(-8.62,-10.24,.29,basilica);
    at(6.78,5.61,-.31,colosseum);
    // The surviving entablature of a temple beside the Via Sacra.
    at(-13.98,9.14,.48,()=>{
      box(stone,0,.36,0,8.68,.73,3.21);
      box(chalk,0,1.09,0,8.12,.34,2.7);
      for(let i=0;i<4;i++){
        const x=i*2-3;
        round(marble,x,1.43,0,.51,i===0?3.03:7.14,.39,9);
        if(i)box(chalk,x,8.57,0,1.22,.76,1.16);
      }
      box(honey,1,9.33,0,5.75,.86,1.41);
      box(marble,1,10.19,0,6,.45,1.68);
    });
    basin(-11.86,1.63);
    for(const row of [
      [-17.8,-16.28,-22.3,-5.52,4.17,3,3],[-14,-20.17,1,-23.23,4.33,3,3],
      [3.1,-22.97,16,-17.78,4.71,3,4],[1,-16,12,-13.54,4.38,3,3],
      [.27,-10.15,11.7,-7.98,4.77,3,4],[18,-15,22,-5,4.74,2,3],
      [24,-4.4,24.6,6.53,4.11,2,3],[22.71,9.2,18.12,15.99,3.97,2,2],
      [-24.07,-3.63,-21.4,9.21,4.27,3,3],[-19.5,13.19,-10.62,19.52,4.39,2,3],
      [-9.21,21.6,2.82,24.64,4.22,3,2],[4.26,24.5,14.36,20.21,4.36,2,2]])terrace(...row);
    for(const [x,z] of [[-18,2],[-16,3],[-13,15],[-9,14],[-17,-4],[12,17.9],[18.6,-4.6],[15.1,-6.51],[3,20],[6,20.8]]){
      const h=5+random()*2;
      round(0x493829,x,.12,z,.22,1.46,.14,5);
      round(0x2f4327,x,1.58,z,.58,h*.42,.88,7);
      round(0x41532d,x,1.58+h*.42,z,.88,h*.58,.12,7);
    }
    fringe(26.28);
  }
  return {es:madrid,it:rome};
};
