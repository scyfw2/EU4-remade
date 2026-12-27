'use strict';
// Mounted figures in centimetres. The origins of the saddle, bridle and hands
// remain in the same space through the entire strike and recovery.
window.GloryRider=(()=>{
  const steel=0xb3c1c7,gold=0xe1ad46,white=0xf2ead4,black=0x26222a,red=0xb12131,blue=0x183357;
  const cache=new Map(),tau=2*Math.PI;
  const add=(a,b,k=1)=>[a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]];
  const sub=(a,b)=>add(a,b,-1),mul=(a,k)=>a.map(x=>x*k),mix=(a,b,t)=>add(a,sub(b,a),t);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm=a=>Math.hypot(...a),unit=a=>mul(a,1/(norm(a)||1));
  const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
  // Tunic, breeches and facings in the nine national sprite families 50–78.
  const colors=[
    [[0xba1e2b,white,gold],[0x20452c,0x20382a,red],[0x0d6a35,0x11522a,red],[0x19375a,white,blue],[0x294a71,0x324f77,red],[blue,white,red],[0x20372b,white,red],[white,white,0x234836],[0x284a31,white,gold]],
    [[red,white,blue],[blue,0x2b3e55,white],[0x166535,0x21552e,red],[blue,white,red],[0x244775,0x2f4f71,red],[0x586e96,0xd1ac81,gold],[0x1d3625,0x28452a,white],[0xddd5ba,white,red],[0x325038,white,red]],
    [[red,blue,gold],[0x334d26,gold,black],[0x1c7238,0xbb1b26,red],[blue,0xd2d2cd,gold],[0x314e93,white,white],[0x192f53,0x30323b,gold],[0x173b25,white,gold],[0x428caa,0x2e596e,gold],[red,white,gold]]
  ];
  function kit(T,kind,v,officer,lancer){
    const key=kind*20+v+(officer?10:0)+(lancer?60:0);
    if(cache.has(key))return cache.get(key);
    const heavy=kind===1,guard=kind===2;
    const [cloth,pants,trim]=colors[kind][v];
    const base=GloryUniform.mannequin(T,0,false);
    const parts={},palette=new Map();
    const color=c=>{if(!palette.has(c))palette.set(c,new T.Color(c).toArray());return palette.get(c)};
    let xyz=[],rgb=[],indices=[];
    function vertex(p,c,k=1){
      xyz.push(...p);rgb.push(...mul(color(c),k));return xyz.length/3-1;
    }
    // Elliptical sections, with caps and shared normals around a station.
    function shape(rows,c,n=10){
      let prev;
      for(const [x,y,z,w,d,tone=c,l=1] of rows){
        const a=[];
        for(let j=0;j<n;j++){
          const t=tau*j/n;
          a.push(vertex([x+w*Math.cos(t),y,z+d*Math.sin(t)],tone,l*(.93+.18*Math.cos(2*t))));
        }
        if(prev)for(let j=0;j<n;j++){
          const k=(j+1)%n;
          indices.push(prev[j],a[j],a[k],prev[j],a[k],prev[k]);
        }else for(let j=2;j<n;j++)indices.push(a[0],a[j-1],a[j]);
        prev=a;
      }
      for(let j=2;j<n;j++)indices.push(prev[0],prev[j],prev[j-1]);
    }
    function bar(a,b,r,c,end=r,n=6){
      const dir=unit(sub(b,a)),u=unit(cross(dir,Math.abs(dir[2])<.9?Z:Y)),w=cross(dir,u);
      const k=xyz.length/3;
      for(let j=0;j<n;j++){
        const t=tau*j/n,m=add(mul(u,Math.cos(t)),w,Math.sin(t));
        vertex(add(a,m,r),c,.81);vertex(add(b,m,end),c,1.17);
        const p=k+j*2,q=k+(j+1)%n*2;
        indices.push(p,q,q+1,p,q+1,p+1);
      }
      for(let j=2;j<n;j++)indices.push(k,k+2*j,k+2*j-2,k+1,k+2*j-1,k+2*j+1);
    }
    function line(path,r,c){
      for(let i=1;i<path.length;i++)bar(path[i-1],path[i],r,c,r,4);
    }
    // Index the original cloth and face after recolouring. Keep the hard
    // edges and split normals of folds, brass buttons and polished leather.
    function save(name,part,shade,filter){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      g.setIndex(indices);g.computeVertexNormals();
      const normals=Array.from(g.attributes.normal.array);g.dispose();
      if(part){
        const points=new Map();
        for(let i=0;i<part.xyz.length;i+=3){
          if(filter&&!filter(part.xyz,i-i%9))continue;
          const p=part.xyz.slice(i,i+3),c=part.color.slice(i,i+3),n=part.n.slice(i,i+3);
          const signature=p+'|'+c+'|'+n;
          if(!points.has(signature)){
            points.set(signature,xyz.length/3);
            xyz.push(...p);normals.push(...n);rgb.push(...(shade?shade(c,p):c));
          }
          indices.push(points.get(signature));
        }
      }
      parts[name]={xyz:new Float32Array(xyz),n:new Float32Array(normals),rgb:new Float32Array(rgb),indices};
      xyz=[];rgb=[];indices=[];
    }
    function shade(c,p){
      const [r,g,b]=c;
      if(r>g*5)return mul(color(cloth),r/.53);
      if(r>g*1.5&&g>b*2.2)return mul(color(trim),r/.82);
      if(r>.35&&b>.39&&p[1]<.48)return mul(color(pants),r/.9);
      return c;
    }
    const bullion=officer||guard||heavy||v===0||v===8?0xf4c058:0xe0dec9;
    const braid=officer?0xffdb83:bullion, lining=heavy?0x382426:guard?0x96222a:(v===0||v===6?blue:red);
    const hide=0x382522;
    // A folded strip has a bright ridge and a shaded edge. Flat ribbons are
    // wide enough to read at map scale without a cylinder per stitch.
    function band(points,away,width,tone){
      let prev;
      for(const [j,p] of points.entries()){
        const dir=sub(points[Math.min(points.length-1,j+1)],points[Math.max(0,j-1)]);
        const edge=unit(cross(dir,away));
        const l=vertex(add(p,edge,-width),tone,.62);
        vertex(add(p,away,width*.34),tone,1.36);
        vertex(add(p,edge,width),tone,.96);
        if(prev!=null)for(let i=0;i<2;i++)indices.push(prev+i,l+i,l+i+1,prev+i,l+i+1,prev+i+1);
        prev=l;
      }
    }
    function stud(p,axis,r,tone=gold){
      const a=unit(cross(axis,Math.abs(axis[1])>.95?X:Y)),b=cross(axis,a);
      const top=vertex(add(p,axis,r*.66),tone,1.55);
      for(let i=0;i<6;i++){
        const t=i*tau/6;
        const q=vertex(add(add(p,a,r*Math.cos(t)),b,r*Math.sin(t)),tone,.68+.25*Math.cos(t));
        indices.push(top,q,i===5?top+1:q+1);
      }
    }
    if(heavy){
      // Steel cuirass with a bright ridge and contrasting armhole binding.
      const metal=v===5?0x394258:0x657281;
      shape([[.1,3.47,0,5.12,6.42],[.21,5.12,0,5.82,6.85],[.33,12,0,6.8,8.03],
        [.44,15.6,0,6.83,8.58,metal,1.27],[.3,18.8,0,5.66,8.05],[.1,20.7,0,4.44,6.42]],metal,16);
      shape([[.1,3.39,0,5.31,6.72],[.25,4.27,0,5.65,6.96]],gold,16);
      band([[5.96,4,0],[7.32,12,0],[7.5,15.6,0],[6.22,18.8,0],[4.83,20.4,0]],X,.42,steel);
      for(const s of [-1,1]){
        const strap=[[6.57,14.72,3.85*s],[6.32,16.8,3.9*s],[5.14,18.65,4*s],
          [3.63,20.48,4.38*s],[-.2,21.95,4.77*s],[-3.57,20.1,4.25*s],[-4.84,18,4.5*s],[-5.41,14.64,4.48*s]];
        line(strap,1.04,hide);
        for(const [i,p] of strap.entries())stud(add(p,i<4?X:i>4?mul(X,-1):Y,.9),i<4?X:i>4?mul(X,-1):Y,.89,braid);
        for(const face of [1,-1]){
          const u=mul(X,face);
          band([[5.1*face+.3,4.38,s*2.67],[5.57*face+.41,9,4*s],[5.26*face+.4,15,5.84*s],[4.27*face+.35,19,5.61*s]],u,.34,0xa97833);
          for(let i=0;i<3;i++)stud([face*(5.18+i*.31)+.33,7+i*3,3.15*s],u,.4);
        }
      }
      // Gilt centre boss and leather waist cinch.
      stud([7.46,14.3,0],X,1.88,0x9d6926);stud([8.14,14.3,0],X,1.23,braid);
    }else{
      // Frogging sweeps out from the centre fastening onto the ribs.
      const seam=[[5.8,0,5.38,6],[9.4,0,5.89,6.91],[14,0,6.65,7.91],[17.15,0,6.04,8.26],[19.44,0,5.1,7.72],[20.8,0,3.98,6.18]];
      const front=(y,z)=>{
        const i=Math.max(1,seam.findIndex(row=>row[0]>=y)),a=seam[i-1],b=seam[i];
        const t=(y-a[0])/(b[0]-a[0]),r=a[2]+(b[2]-a[2])*t,w=a[3]+(b[3]-a[3])*t;
        return [r*Math.sqrt(Math.max(.02,1-z*z/(w*w))),y,z];
      };
      band(seam.map(([y,z])=>front(y,z)),X,.32,braid);
      for(let j=0;j<6;j++){
        const y=6.4+j*2.32;
        stud(front(y,0),X,.62,braid);
        for(const s of [-1,1]){
          const end=(4.07+j*.29)*s;
          const loop=[front(y,.44*s),front(y-.29,end*.46),front(y-.15,end*.76),front(y+.43,end)];
          band(loop,X,.42,braid);
          const [x,h,z]=loop[3];
          stud([x,h,z],X,.54,gold);
          if(!guard)band([front(y+.45,end),front(y+.81,end*.89),front(y+.77,end*.72)],X,.22,braid);
        }
      }
    }
    // Contrasting wool sash or cuirass strap, raised edging and a brass buckle.
    shape([[0,.43,0,5.38,6.81],[0,1.07,0,5.56,6.94],[0,2.73,0,5.39,6.85],[0,3.64,0,5.31,6.68]],heavy?hide:lining,14);
    for(const y of [.73,3.02])shape([[0,y,0,5.57,7],[0,y+.4,0,5.61,7.06]],braid,14);
    shape([[5.27,.57,0,.63,1.6],[5.38,.96,0,.83,1.95],[5.38,3.14,0,.83,1.95],[5.27,3.54,0,.63,1.6]],gold,8);
    stud([6.16,2.06,0],X,.94,braid);
    if(!heavy){
      for(const s of [-1,1]){
        // Seam alongside the back vent and the crossed white buff leathers.
        band([[-3.83,3.52,s*3.74],[-4.42,9.6,4.1*s],[-4.47,14,5*s],[-3.47,19,5.32*s]],mul(X,-1),.26,trim);
      }
      stud([-5.65,11.72,0],mul(X,-1),1.25);
    }
    // Leather dispatch case, flap, buff sling, edging and clasp.
    const pack=guard?black:hide;
    for(const f of [-1,1]){
      line([[-4.9,4,3.5*f],[-5.54,6.17,3.38*f],[-5.1,10.14,1.17*f]],.47,hide);
    }
    shape([[-5.35,2.69,0,1.24,4.31],[-5.63,3.04,0,1.49,4.48],[-5.96,7.03,0,1.32,4.4],[-5.71,7.55,0,1.12,4]],pack,10);
    shape([[-6.72,4.44,0,.83,4.09],[-6.74,5.37,0,.98,4.35],[-6.63,7.1,0,.92,4.53],[-6.21,7.74,0,.68,4.17]],0x544033,10);
    band([[-7.15,5.13,-3.82],[-7.73,4.53,0],[-7.15,5.13,3.82]],mul(X,-1),.22,braid);
    stud([-7.64,4.94,0],mul(X,-1),.79);
    for(const s of [-1,1]){
      // Rounded shoulder rolls. Tightly grouped fringe carries the silhouette
      // beyond the sleeve even when the rider raises the weapon.
      const tip=guard?red:officer?gold:trim;
      shape([[.08,19.35,s*7.4,3.02,2.75],[.08,20.63,s*7.4,3.76,3.37],[.08,21.54,s*7.4,3.25,3.04],[.08,21.96,s*6.78,2.63,3.09]],tip,10);
      shape([[.08,20.91,s*7.4,3.82,3.44],[.08,21.5,s*7.4,3.63,3.27]],braid,10);
      stud([.21,22,s*6.6],Y,.9);
      const count=guard||officer?9:7;
      if(guard||officer){
        // Two braids loop under each shoulder wing to the breast fastening.
        for(const d of [0,1.46]){
          const path=[[.2,21.38,s*9.97],[2.48,20.51,s*9.42],[3.72,18.63,s*8.09],
            [4.27,16.87-d,s*7.19],[5.18,15.98-d,s*5.67],[5.98,16.48-d,s*4.04],[5.39,18.06-d,s*3.46]];
          line(path,.265,d?braid:gold);
        }
      }
      for(let n=0;n<count;n++){
        const a=.17+n*2.8/(count-1),z=s*(7.33+Math.sin(a)*3.19),x=Math.cos(a)*3.52;
        bar([x,20.9,z],[x*.96,officer?16.89:guard?17.79:18.66,z*1.02],.5,n%2?braid:guard?red:gold,.41,4);
      }
    }
    // The inherited coat supplied the gunner's white plastron and webbing.
    // Only retain the crossed buff belts on the cloth back, behind the straps.
    save('body',base.coat,shade,(p,i)=>{
      const y=Math.max(p[i+1],p[i+4],p[i+7]);
      if(y<-3.25)return false;
      if(y<3.6||y>21.3)return true;
      const [r,g,b]=base.coat.color.subarray(i,i+3);
      if(r>g*5)return true;
      if(!heavy&&p[i]<0&&b>r*.42)return true;
      return false;
    });
    for(const [y,r] of [[7.1,3.39],[8.04,3.47]]){
      shape([[.12,y,0,r,r],[.12,y+.51,0,r+.06,r+.04]],braid,10);
    }
    save('arm',base.sleeve,shade);
    shape([[0,1.23,0,2.39,2.42],[0,3.34,0,2.51,2.56],[0,4.56,0,2.52,2.62]],lining,9);
    for(const y of [1.28,4.37])shape([[0,y,0,2.59,2.66],[0,y+.49,0,2.62,2.67]],braid,9);
    for(const s of [-1,1]){
      band([[1.88,4.52,s*1.92],[0,7.19,s*2.9],[-1.88,4.52,s*1.92]],mul(Z,s),.35,braid);
      stud([0,3.02,2.59*s],mul(Z,s),.63);
    }
    save('cuff',base.cuff,shade);
    save('hand',base.hand,([r])=>mul(color(white),r/.84));
    save('thigh',base.thigh,([r])=>mul(color(pants),r/.87));
    // Folded boot tops and the spur straps are part of the moving calf.
    shape([[-.03,14.86,0,3.26,3.1],[-.02,15.63,0,3.29,3.13]],heavy?hide:braid,10);
    shape([[-.09,4.51,0,2.33,2.24],[-.03,5.27,0,2.36,2.24]],hide,9);
    for(const s of [-1,1]){
      stud([0,4.86,s*2.19],mul(Z,s),.56);
      if(!heavy)band([[1.55,10.52,2.15*s],[1.14,12.2,2.53*s],[1.07,14.96,2.88*s]],mul(Z,s),.23,gold);
    }
    save('calf',base.boot,(c,p)=>p[1]>15.2&&c[0]>.29?mul(color(pants),c[0]/.9):c);
    // Heel spurs and steel irons; attachment leathers stretch up to the saddle.
    bar([-1,2,0],[-4.45,1.52,0],.42,gold,.29);
    bar([-4.36,1.54,-.28],[-4.36,1.54,.28],.51,gold);
    save('boot',base.foot);
    line([[4.48,4.31,0],[4.48,2.9,2.84],[4.48,-.31,2.84],[4.48,-.31,-2.84],[4.48,2.9,-2.84],[4.48,4.31,0]],.29,steel);
    save('iron');
    bar([0,0,0],[0,1,0],.43,0x432e27,.43,4);save('stirrup');
    if(heavy&&!lancer){
      // Steel scabbard with two brass suspension mounts and a shoe.
      shape([[0,0,0,1.34,.77],[0,18,0,1.19,.68],[0,26.7,0,.93,.56]],0x647581,8);
      for(const y of [0,4,11,25.8]){
        const r=1.46-y*.013;
        shape([[0,y,0,r,.89],[0,y+(y>25?1.2:.81),0,r,.89]],gold,8);
        if(y===4||y===11)bar([-1.29,y+.39,0],[-1.85,y+.39,0],.39,gold);
      }
      save('sheath');
    }else save('sheath',base.sheath);
    const helmet=heavy||(!guard&&v===7)||v===8&&guard;
    const bicorne=(guard&&v===0)||(!guard&&!heavy&&v===5);
    const hat=GloryUniform.mannequin(T,bicorne?4:guard?[4,3,2,3,6,5,2,1,2][v]:v,false).head;
    if(bicorne){
      for(const s of [-1,1]){
        bar([2.5,10.2,3.3*s],[2.5,10.2,4.8*s],1.23,gold,.94,8);
        bar([2.5,10.2,4.8*s],[2.5,10.2,5.1*s],.74,red,.69,8);
      }
      bar([3.42,10.1,0],[6.3,14.25,0],.42,black,.94);
      bar([6.3,14.22,0],[6.82,15.98,0],1.19,red,.85);
    }
    if(helmet){
      const cap=v===8?0x7e8c93:v===7||v===5?0xb3813d:0x485263;
      shape([[.2,6.4,0,4.45,4.13],[.2,7.2,0,4.74,4.37],[.2,9.34,0,4.27,4.02,cap,1.43],
        [0,10.98,0,2.31,2.56],[0,11.23,0,1,1]],cap,14);
      shape([[1.18,6.18,0,4.8,4.06],[1.42,6.65,0,4.71,4.12],[.34,7.1,0,4.26,4.1]],black,12);
      shape([[.1,7.06,0,4.79,4.42],[.16,7.65,0,4.72,4.46]],gold,14);
      for(const s of [-1,1]){
        bar([.07,7.18,s*3.71],[.07,7.18,s*4.72],.91,gold,.66);
        line([[.19,7.24,s*4.1],[2.91,2.36,s*2.68],[2.83,.98,s*1.52],[2.77,.81,0]],.27,gold);
      }
      if(v===8)shape([[0,10.22,0,3,3],[0,14.2,0,.18,.18]],steel);
      else{
        const plume=v===5||v===4?red:v===2?0x25542b:0x2a2226;
        shape([[-.14,9.25,0,4.1,.78],[-.33,12.4,0,4.97,1.14],[-.82,13.1,0,3.84,.94]],gold);
        for(let j=0;j<8;j++){
          const x=3.93-j*1.18,dx=(x-1.5)*.48;
          bar([x,11.54,0],[x+dx,15.5-.12*dx*dx,0],1.06,plume,1.33,7);
        }
        if(v===5||v===7)for(let j=-1;j<=1;j++){
          bar([-4.1,12,j],[-6.41,6.31,j*.74],1.11,black,1.32);
          bar([-6.41,6.31,j*.74],[-7.86,-.95,j*.94],1.27,black,.49);
        }
      }
      bar([4.13,8.49,0],[4.98,8.49,0],1.18,gold,.86,9);
    }
    if(guard&&v===5){
      bar([2.15,14,0],[-1,19,0],1.14,black,1.29);
      bar([-1,19,0],[-4.5,20,0],1.26,black,1.11);
      bar([-4.5,20,0],[-5.86,20,0],1.11,red,1.32);
    }
    // Broad shako swags, split cockade ribbons on bicornes and the brass
    // fluted comb of the cuirassier. Keep the period silhouettes separate.
    if(bicorne){
      for(const s of [-1,1]){
        const edge=[];
        for(let j=0;j<=14;j++){
          const a=j*Math.PI/14;
          edge.push([5.86*Math.cos(a)-.59,7.41+.46*Math.cos(a)+6.98*Math.sin(a)**.82,s*4.68*Math.sin(a)]);
        }
        band(edge,mul(Z,s),.33,braid);
        for(const t of [-1,1])band([[2.42,10.59,4.38*s],[2.52+.39*t,8.81,4.14*s],[2.56+.69*t,7.42,3.83*s]],mul(Z,s),.25,braid);
        stud([2.52,10.2,5.1*s],mul(Z,s),.43,white);
        line([[-4.32,7.81,2.91*s],[-2.38,6.92,4.08*s],[.06,6.88,4.53*s],[3.37,7.91,3.32*s]],.22,gold);
      }
    }else if(helmet){
      for(const s of [-1,1]){
        const side=mul(Z,s);
        band([[-4.28,7.5,1.78*s],[-2.65,9.27,3.39*s],[.21,10.18,3.58*s],
          [3.11,9.29,3.07*s],[4.52,7.37,1.68*s]],side,.37,braid);
        for(const x of [-2.58,0,2.58])stud([x,8.34,(4.35-Math.abs(x)*.26)*s],side,.48);
        if(v!==8){
          band([[-4.72,11.82,s*1.1],[-2.96,11.49,s*1.23],[-.06,11.28,s*1.28],[3.44,11.69,s*1.19]],side,.38,hide);
          for(let j=-2;j<3;j++)stud([j*1.39,11.82,1.2*s],side,.42,braid);
        }
      }
      if(v!==8){
        // A swept horsehair silhouette threaded through the metal comb.
        const crest=v===5||v===4?0xe03840:v===2?0x406745:0x453437;
        for(let j=0;j<9;j++){
          const x=3.79-j*1.06,dx=(x-1.5)*.48;
          const y=15.5-.12*dx*dx+(j%3)*.43;
          bar([x+dx*.62,13.2,0],[x+dx-.65,y+.65,0],1.03,crest,1.2,5);
          bar([x+dx-.65,y+.52,0],[x+dx-1.88,y+1.41,0],1.19,crest,.36,5);
        }
      }
    }else if(v!==8){
      const id=guard?[4,3,2,3,6,5,2,1,2][v]:v;
      const high=id===3?16.6:id===6?11.35:14.38;
      const w=id===3||id===5?4.83:id===6?4.98:4.34;
      const braidTone=guard&&v===5?0xf04536:braid;
      for(const s of [-1,1]){
        const side=mul(Z,s);
        const tab=[[-3.24,high-.74,w*.8*s],[-2.2,high*.47+3.84,4.12*s],[-.06,8.62,4.41*s],[2.23,9.18,3.96*s],[3.87,10.91,2.65*s]];
        band(tab,side,.36,braidTone);
        band(tab.map(([x,y,z])=>[x,y+.95,z]),side,.18,braidTone);
        stud([.1,8.48,4.21*s],side,.78);
        if(id!==3)line([[.15,7.54,4.15*s],[1.27,5.29,3.85*s],[2.83,2.52,3.44*s],[3.25,1.12,1.84*s],[3.21,.84,0]],.29,hide);
      }
      if(id!==6)shape([[-.38,high-.59,0,w+.07,w*.93+.2],[-.38,high-.18,0,w+.11,w*.93+.34]],braidTone,14);
    }
    function dressHat(c,p){
      if(guard&&v===4&&p[1]>7.13)return mul(color(0x395697),1+c[0]*.22);
      if(guard&&(v===3||v===6)&&p[1]>(v===3?16.74:14.62))return mul(color(white),.7+c[0]*.68);
      if(v===0&&!guard&&p[1]>14.2&&c[0]>c[1]*2)return mul(color(0x248044),c[0]*1.25);
      return c;
    }
    save('head',hat,dressHat,helmet?(p,i)=>Math.min(p[i+1],p[i+4],p[i+7])<6.2:null);
    // Weapons are authored in cm down the +X axis, pivoted at the grip.
    if(lancer){
      bar([-87,0,0],[161,0,0],1.63,0x553932,1.33,8);
      bar([-88,0,0],[-78,0,0],1.92,steel,1.87);
      bar([155,0,0],[167,0,0],1.64,steel,1.48);
      bar([167,0,0],[172,0,0],1.35,steel,3.74,4);
      bar([172,0,0],[188,0,0],3.74,steel,.12,4);
      for(const s of [-1,1])bar([7*s,0,0],[9*s,0,0],1.87,gold);
    }else if(guard){
      bar([-34,-4,0],[7,-1,0],4.42,0x80432a,2.53,8);
      bar([-36,-4,0],[-34,-4,0],4.68,gold,4.66,8);
      bar([6,-1,0],[66,-1,0],2.61,0x763e26,1.91);
      bar([-7,1.75,0],[83,1.75,0],1.98,0x69737a,1.57,9);
      for(const x of [9,43,64])bar([x,.31,0],[x+2,.31,0],3.44,gold,3.46,8);
      bar([-4,1,2],[1,5,2],1.34,black);
      bar([2,1.2,2],[10,1.2,2],1.34,gold);
      bar([81,1.75,0],[83,1.75,0],1.76,steel);
      bar([83,1.75,0],[83.1,1.75,0],1.28,black);
      save('weapon');
    }
    if(!lancer){
      bar([-8,0,0],[7,0,0],1.84,black);
      for(const x of [-8,6])bar([x,0,0],[x+1.73,0,0],2.51,gold);
      line([[-7,0,0],[-7,-5,0],[-4,-8,0],[5,-8,0],[7,-6,0],[7,5,0]],1.22,gold);
      if(heavy){
        // Broad shell and bowed side branches around the sword hand.
        bar([7,0,0],[8.6,0,0],5.7,gold,4.7,10);
        for(const s of [-1,1]){
          line([[-6,-6,0],[-3,-6,4.2*s],[4,-5,5.1*s],[7,-1,4.6*s]],.9,gold);
          stud([4,-5,5*s],mul(Z,s),1.18,0xffdb83);
        }
      }
      // Sweep a bright bevel and a shadowed fuller along the blade.
      // Heavy cavalry have a straight thrusting point. Light sabres
      // sweep back towards the tip, with a broader belly at the cut.
      const bend=heavy?0:guard?8:v===8?21:16;
      const profile=[[-1,0,1.59],[-.66,-.82,.97],[0,-.62,.48],[.66,-1,1.17],
        [1,0,1.5],[.66,1,1.17],[0,.62,.48],[-.66,.82,.97]];
      const n=profile.length;
      let last;
      for(const t of [0,.16,.32,.48,.64,.76,.85,.92,.968,1]){
        const x=8+(heavy?96:86)*t,y=bend*t*t*(.5+.5*t);
        const w=(heavy?2.55-.68*t:2.28+.52*t)*(t<.85?1:Math.max(.015,(1-t)/.15));
        const first=xyz.length/3;
        for(const [h,d,tone] of profile)vertex([x,y+w*h,w*d*.36],steel,tone);
        if(last!=null)for(let j=0;j<n;j++){
          const k=(j+1)%n;
          indices.push(last+j,last+k,first+k,last+j,first+k,first+j);
        }
        last=first;
      }
    }
    save(guard?'sabre':'weapon');
    if(!guard&&officer){
      // Short flintlock drawn from the saddle only at a barricade.
      bar([-6,-9,0],[2,3,0],3.7,0x65432d,3.1);
      bar([-7,-10,0],[-6,-8,0],3.95,gold);
      bar([0,3,0],[28,3,0],3,0x85472a,2);
      bar([-2,5.4,0],[35,5.4,0],2.2,0x87959f,1.85,8);
      bar([25,4,0],[27,4,0],3.36,gold);
      bar([1,5,2],[4,10,2],1.35,black);
      line([[3,3,0],[5,-2,0],[10,-2,0],[11,3,0]],.95,gold);
      save('pistol');
    }
    cache.set(key,parts);return parts;
  }
  function build(T,style){
    const kind=style.kind==='guards_cavalry'?2:style.kind==='heavy_cavalry'?1:0;
    // Poland shares a uniform family with Russia. Use the actual owner.
    const lancer=kind===1&&style.country==='pol';
    const parts=kit(T,kind,style.variant??0,!!style.officer,lancer),rgb=[],indices=[],zones={};
    for(const [name,part] of Object.entries(parts)){
      if(style.standard&&(name==='weapon'||name==='sabre'))continue;
      const twice=['arm','cuff','hand','thigh','calf','boot','iron','stirrup'].includes(name);
      for(const slot of twice?[-1,1]:[0]){
        const start=rgb.length;
        zones[slot+name]={part,start};
        for(const i of part.indices)indices.push(i+start/3);
        rgb.push(...part.rgb);
      }
    }
    const g=new T.BufferGeometry(),attr=()=>new T.BufferAttribute(new Float32Array(rgb.length),3).setUsage(T.DynamicDrawUsage);
    g.setIndex(indices);g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.setAttribute('position',attr());g.setAttribute('normal',attr());
    g.boundingSphere=new T.Sphere(new T.Vector3(0,28,0),270);
    const body=new T.Mesh(g,new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:17,specular:0x282120}));
    body.castShadow=body.receiveShadow=true;body.name='cavalryman';
    const group=new T.Group();group.add(body);
    group.userData={kind,lancer,zones,hand:new T.Vector3(),muzzle:kind===2||style.officer?new T.Vector3():undefined};
    if(kind===2&&!style.standard)group.userData.makeGrenade=()=>grenade(T,group);
    if(style.standard){
      group.add(style.standard);
      group.userData.standard=style.standard;
    }
    pose(group,{});return group;
  }
  // After the rider slips clear, pitch him about the pelvis. Keep
  // his feet above the flank until the outside shoulder can take the
  // landing. The weapon has its own ballistic clock and short bounce.
  function spill(group,loss,verts,weapon,grip,tip,yaw){
    const {back,side,t,release,cast,kind,seed,skidX,skidZ,air,floor}=loss;
    const blast=kind==='shell',cut=kind==='blade',weak=kind==='attrition';
    const elapsed=Math.max(0,t-release);
    const duration=weak ? .344:blast ? .489:.408;
    const u=Math.min(1,elapsed/duration);
    const settle=Math.min(1,Math.max(0,(elapsed-duration)/.094));
    const bounce=Math.sin(Math.PI*settle)*(blast?9:4);
    const anchor=group.position;
    const surf=anchor.y+air;
    const takeoff=blast?44:weak?0:cut?14:23;
    const x=anchor.x+skidX-back*((cut?58:weak?9:30)+18*(seed-.5))*cast;
    const z=skidZ+(anchor.z*(1-cast)+side*(76+seed*5)*Math.sin(cast*Math.PI/2));
    const roll=group.rotation.z*(1-cast)+back*((Math.PI/2-.012-.05*seed)*cast+.015*bounce);
    const cs=Math.cos(roll),sn=Math.sin(roll);
    let bottom=Infinity;
    for(let j=0;j<weapon;j+=3)bottom=Math.min(bottom,sn*verts[j]+cs*verts[j+1]);
    const y=Math.max(floor(x,z)*cast-bottom+bounce,
      surf+4*takeoff*u*(1-u)-181*u*u);
    const handHeight=sn*grip[0]+cs*grip[1]+y;
    const handX=cs*grip[0]-sn*grip[1]+x;
    group.position.set(x,y,z);group.rotation.z=roll;
    const q=Math.min(1,elapsed/(duration*.84));
    const progress=q*q*(3-2*q),end=back<0?-Math.PI:0;
    const phi=tip+roll+progress*(end-tip-roll)+.65*Math.sin(Math.PI*q);
    const azimuth=.16*side*Math.sin(Math.PI*q)+yaw*(1-progress)+.28*(seed-.5)*progress;
    const axis=unit([Math.cos(phi),Math.sin(phi),azimuth]);
    const up=unit(cross(Z,axis)),normal=cross(axis,up);
    const ax=handX+(x+23+seed*12-handX)*progress;
    const az=z+grip[2]+(side*38-grip[2])*progress;
    const rebound=6*Math.sin(Math.PI*Math.min(1,Math.max(0,(elapsed-duration*.84)/.115)));
    const ground=floor(ax,az)+rebound;
    const v=handHeight+(ground-handHeight)*q*q+58*q*(1-q);
    const inverse=b=>[cs*b[0]+sn*b[1],cs*b[1]-sn*b[0],b[2]];
    return {grip:inverse([ax-x,v-y,az-z]),axis:inverse(axis),up:inverse(up),normal:inverse(normal),ground};
  }

  // Both drill poses and the airborne path use the very same release
  // socket. A skipped frame at release cannot move the start of the arc.
  const release=[50,97,37],palm=[3.2,6.9,2.3];
  function grenade(T,group){
    const part=GloryInfantryArms.get(T,3,0).grenade,geometry=new T.BufferGeometry();
    for(const [name,a] of [['position',part.xyz],['normal',part.n],['color',part.color]])
      geometry.setAttribute(name,new T.BufferAttribute(a,3));
    const shell=new T.Mesh(geometry,new T.MeshPhongMaterial({vertexColors:true,shininess:22,side:T.DoubleSide}));
    shell.name='mounted-grenade';
    const coal=new T.Mesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffac3c}));
    coal.position.set(.87,4.47,0);
    shell.add(coal);group.add(shell);
    return shell;
  }
  function castBall(group,grip,toss){
    const data=group.userData,t=toss?.elapsed;
    if(!toss||t<-.49||t>=toss.flight){
      if(data.shell)data.shell.visible=false;
      return;
    }
    const shell=data.shell??=data.makeGrenade(),u=Math.max(0,t/toss.flight);
    shell.visible=true;
    shell.rotation.z=-.21-6.9*u;
    shell.children[0].scale.setScalar(.87+.32*Math.sin(84*t));
    shell.scale.setScalar(3.25*(1+.26*Math.sin(Math.PI*u)));
    if(t<0){
      shell.position.set(...add(grip,palm));
      return;
    }
    // Resolve the arc in world units. Scale, facing and changes in ground
    // height affect neither its loft nor its exact endpoint at the target.
    const point=group.localToWorld(shell.position.set(...add(release,palm)));
    const lift=12+9*(toss.flight-.665)/.195;
    point.lerp(toss.goal,u);point.y+=4*u*(1-u)*lift;
    group.worldToLocal(point);
  }
  function pose(group,p){
    const {phase=0,speed=0,ready=0,strike:shot=0,rear=0,fall=0,time=0,reload=0,sabre}=p;
    const {reach=0,draw=0}=sabre||{};
    const {zones,hand,muzzle,kind,lancer,standard}=group.userData;
    // The pursuer waits for his own target to come within reach. Leave
    // the earlier carbine reports and the later sheathing motion intact.
    const chasing=Number.isFinite(p.chase)&&!standard&&!p.loss&&!p.toss&&
      (kind!==2||draw>=.999);
    const beat=chasing?p.chase:0;
    const strike=chasing?Math.max(0,Math.min(1,.5+beat/(beat<0?1.16:.96))):
      kind===2?sabre?.strike||0:shot;
    const guard=kind===2,heavy=kind===1,att=group.children[0].geometry.attributes;
    const verts=att.position.array,norms=att.normal.array;
    const scale=2.48,loss=p.loss,cast=loss?.cast||0;
    function place(name,pos,u,v,w,k=scale,slot=0){
      const {part,start}=zones[slot+name],{xyz,n}=part;
      let offset=start;
      for(let i=0;i<xyz.length;i+=3){
        const a=xyz[i]*k,b=xyz[i+1]*k,c=xyz[i+2]*k;
        const d=n[i],e=n[i+1],f=n[i+2];
        for(let j=0;j<3;j++){
          verts[offset]=pos[j]+u[j]*a+v[j]*b+w[j]*c;
          norms[offset++]=u[j]*d+v[j]*e+w[j]*f;
        }
      }
    }
    function between(name,a,b,h,side=0,normal=Z){
      const dir=sub(b,a),v=unit(dir),u=unit(cross(v,normal));
      place(name,a,u,mul(dir,1/(h*scale)),cross(u,v),scale,side);
    }
    const ease=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
    const cut=chasing?ease(-.29,-.06,beat)*(1-ease(.03,.30,beat)):0;
    const toss=guard&&!standard&&!loss?p.toss:null,t=toss?.elapsed;
    const sling=p.dismount?.sling??(toss?ease(-.95,-.645,t)*(1-ease(.51,.81,t)):sabre?.sling??0);
    const cock=toss?ease(-.55,-.235,t)*(1-ease(-.185,-.015,t)):0;
    const driveArm=toss?ease(-.184,.024,t)*(1-ease(.131,.431,t)):0;
    // Keep the shoulder loaded until a short release. The wrist crosses
    // the target on strike=.5 and the blade follows the body through.
    const {brace=p.brace??0,check=0,kick=0}=p.attack||{};
    const {salute=0,lift=0,drive=0}=p;
    const wind=ease(.012,.265,strike)*(1-ease(.34,.485,strike));
    const hit=ease(.32,.512,strike)*(1-ease(.58,.94,strike));
    const follow=ease(.486,.68,strike)*(1-ease(.71,.993,strike));
    const sweep=ease(.342,.619,strike);
    const firing=ease(.025,.335,shot)*(1-ease(.65,1,shot));
    const load=ease(.01,.28,reload)*(1-ease(.73,.99,reload));
    const ram=ease(.24,.51,reload)*(1-ease(.56,.85,reload));
    const pistol=zones['0pistol']&&!loss&&p.sidearm;
    const recoil=guard?Math.max(kick,ease(.5,.573,shot)*(1-ease(.573,.91,shot))):pistol?kick:0;
    // Follow the saddle once per stride. Take weight on the stirrups as
    // the forelegs land, then let the pelvis rise into suspension.
    const step=speed*Math.sin(phase-.38),rise=lift-.4*speed;
    const across=reach*(1-draw);
    const free=1-Math.max(guard?Math.max(firing,load,across):0,wind,hit,follow);
    const carry=free*speed;
    const shooting=guard?.17*firing-.215*recoil+.18*across:pistol?.18*pistol.aim-.26*recoil:0;
    const charge=.39*driveArm-.22*cock+shooting+(heavy?.61:.50)*hit*(lancer?1-cut:1)-.17*wind+.13*follow;
    const seat=.24*speed+.105*drive+.07*rise;
    const duck=p.duck||0;
    const tilt=(1-cast)*(.017+.88*duck+seat*(.18+.82*free)+charge+.28*rear+.24*load+.15*ram+.89*fall+.08*brace-.085*salute)+.055*cast;
    const twist=(guard ? .55*firing+.34*load-.54*across+.5*wind-.58*hit-.2*follow : heavy ? .38*wind-.46*hit+.12*follow : .55*wind-.59*hit-.23*follow)
      +(guard?-.24:heavy ? .23:.36)*salute+.083*step*free+.67*cock-.61*driveArm;
    const lean=(guard ? .074*firing-.14*across+.17*follow+.105*hit : heavy ? .145*hit:.20*follow+.092*hit)+.06*salute+(lancer?.08:.25)*cut;
    const up=unit([Math.sin(tilt),Math.cos(tilt),(.04*rise+lean)*(1-cast)+.63*fall]);
    const face=unit(cross(up,[-Math.sin(twist),0,Math.cos(twist)])),side=cross(face,up);
    const pelvis=[-3.2*brace-2*recoil+3.8*hit+1.9*step,9.9+3.6*rise+4.2*hit-2.3*check,0],neck=add(pelvis,up,21.74*scale);
    place('body',pelvis,face,up,side);
    const a=.04+.83*duck+.024*Math.sin(time*1.7)+.035*speed-.055*drive+.12*hit+.18*rear+.34*load+.27*ram-.10*recoil+.72*fall-.065*salute+.32*cut;
    const glance=(guard ? .23*firing-.29*across+.12*wind+.13*hit-.21*follow : .15*wind+.13*hit-.21*follow)+.17*salute;
    const turn=glance+.41*cut+(loss?.side||0)*cast*1.16;
    const eye=[Math.cos(a)*Math.cos(turn),-Math.sin(a),Math.sin(turn)*Math.cos(a)];
    const crown=unit(cross(Z,eye));
    place('head',neck,eye,crown,cross(eye,crown),2.56);
    if(p.riderHead)p.riderHead.set(...add(neck,crown,14));
    // The inside knee grips the saddle. The ankles swing a little behind
    // the knees, with each stirrup iron travelling with the sole.
    for(const s of [-1,1]){
      const hip=add(pelvis,[0,0,8.3*s]);
      const knee=[21.7+1.65*step,-22.6+2.7*rise,32.5*s];
      const ankle=[6.71+3.3*step-7*carry-9.8*hit+5*brace+4*rear,-63.4+3.3*rise+2*speed,35.2*s];
      if(cast){
        const near=s===loss.side;
        const fold=4*Math.sin(cast*Math.PI);
        knee[0]+=(loss.back*(near?21:7)-knee[0])*cast;
        knee[1]+=(-29-knee[1])*cast;
        knee[2]+=(s*(near?21:10)-knee[2])*cast;
        ankle[0]+=(loss.back*(near?4:-1)-ankle[0])*cast;
        ankle[1]+=((-75+fold*3)-ankle[1])*cast;
        ankle[2]+=(s*(near?28:19)-ankle[2])*cast;
      }
      if(p.dismount)p.dismount.leg(s,hip,knee,ankle);
      const foot=add(ankle,Y,-7.44);
      const toe=unit([1,.135+.056*step,s*.13]),lateral=unit(cross(toe,Y));
      between('thigh',knee,hip,17.58,s);
      between('calf',ankle,knee,17.5,s);
      place('boot',foot,toe,cross(lateral,toe),lateral,scale,s);
      const stirrup=add(add(foot,toe,10.9),Y,10.6);
      if(p.dismount)p.dismount.strap(s,stirrup,between,place);
      else{
        between('stirrup',stirrup,mix([10,-2,29*s],stirrup,ease(0,.26,cast)),1,s);
        place('iron',foot,toe,cross(lateral,toe),lateral,scale,s);
      }
    }
    const straight=heavy&&!lancer;
    const belt=add(pelvis,side,straight?-23:-19);
    const chape=mix([straight?-86:-61,-28-5*step+8*speed+14*hit-10*rear,straight?-43:-33],[0,-55,-22],cast);
    between('sheath',belt,chape,27);
    // The hand draws in before the weapon comes up. The tip trails the
    // wrist and rolls forward as the rider presents it over the reins.
    const present=ease(.33,.9,ready);
    const gather=brace*(p.attack?0:1);
    let grip,tip,yaw,carbine,hilt;
    if(standard){
      // The right fist carries the colours outside the stirrup. Keep the
      // ferrule clear of the horse's shoulder as the shaft inclines at speed.
      grip=[31+6*speed,43+13*ready+3*rise,45+2*speed];
      tip=Math.PI/2+.035+.115*speed+.019*step-.04*ready;
      yaw=.048+.012*Math.sin(time*2.15);
    }else if(lancer){
      // Draw the lance back alongside the shoulder, couch and extend it.
      const draw=ease(.03,.25,strike)*(1-ease(.314,.506,strike));
      const thrust=ease(.33,.504,strike)*(1-ease(.612,.93,strike));
      grip=mix([29,30,37],[23,64,36],ready);
      grip=mix(grip,[20+16*present,60,40],salute);
      grip=mix(grip,[31,51,37],carry);
      grip=mix(grip,[-17,77,39],draw);
      grip=mix(grip,[84,39,40],thrust);
      grip=add(grip,[-7,-7,3],follow);
      tip=-.49*(1-ready)+.48*draw-.094*thrust+.19*follow;
      tip+=(-.11*gather+salute*(1.15-.63*present))+carry*(.49*(1-ready)+.31-.078*step);
      yaw=.025+.066*draw+.018*follow+.04*salute;
    }else if(heavy){
      // Extend the sword arm behind the point. After contact the wrist
      // clears the horse's neck outwards, then returns to the guard.
      grip=mix([29,36,32],[48,56,36],ready);
      grip=mix(grip,[42,60,35],carry);
      grip=mix(grip,[17+37*present,96-19*present,34],salute);
      grip=mix(grip,[15,68,40],wind);
      grip=mix(grip,[102,51,36],hit);
      grip=add(grip,[-10,-9,15],follow);
      tip=1.38-.87*ready-.15*gather;
      tip+=(.31-.055*step-tip)*carry;
      tip+=(1.52-.97*present-tip)*salute;
      tip+=(.24-tip)*wind;
      tip+=(-.075-tip)*hit-.062*follow;
      yaw=.035+.055*wind+.21*follow;
    }else if(guard){
      grip=mix([12,27,30],[31,32,30],ready);
      grip=mix(grip,[38+10*present,65,33],salute);
      grip=mix(grip,[39,41,34],carry);
      grip=mix(grip,[36-9.4*recoil,62.8+1.8*recoil,25.8],firing);
      grip=mix(grip,[19+9.3*ram,36-8.4*ram,35],load);
      const shoulder=2.31*(1-ready)+.63*ready;
      tip=shoulder+(.19*recoil-.644)*firing+.69*load-.39*ram;
      tip+=salute*(.93-.56*present-shoulder)+carry*(.94-.12*step-shoulder);
      yaw=-.05*firing+.08*load;
      if(p.dismount?.goal&&firing){
        // Aim from the planted shooter's shoulder, not from his horse.
        // Account for the offset from the centre of the work and the
        // height of the parapet before adding the recoil impulse.
        const [x,y,z]=sub(sub(p.dismount.goal,p.dismount.offset),grip);
        const aim=Math.min(1,firing);
        tip+=(Math.atan2(y-1.75,Math.max(1,x))+.19*recoil-tip)*aim;
        yaw+=(z/Math.max(1,Math.hypot(x,y-1.75))-yaw)*aim;
      }
      // The carbine travels down the right flank, butt first, and stays
      // slung while the sword comes out of the scabbard on the left.
      const stowed=add(pelvis,[-12,9+1.3*step,37]);
      grip=mix(grip,stowed,sling);
      grip[2]+=9*Math.sin(Math.PI*sling);
      tip+=(2.15+.06*step-tip)*sling;
      yaw+=(.04-yaw)*sling;
      carbine={grip,tip,yaw};
      hilt=add(belt,unit(sub(belt,chape)),10);
    }
    if(!standard&&!heavy&&(!guard||reach>0)){
      const handoff=grip;
      // Tip leads the cut. The blade passes down the outside of the knee,
      // then rolls outward before the rider brings it back to the guard.
      const raise=ease(0,.268,strike);
      const recover=ease(.69,.998,strike);
      const extension=ease(.328,.51,strike);
      const lower=ease(.49,.695,strike);
      let rest=mix([32,31,31],[57,56,32],ready);
      rest=mix(rest,[9+41*present,100-8*present,38],salute);
      rest=mix(rest,[47,57,39],carry);
      grip=mix(rest,[-14,96,39],raise);
      grip=mix(grip,[85,57,42],extension);
      grip=mix(grip,[31,8,49],lower);
      grip=mix(grip,rest,recover);
      tip=.79*(1-ready)+2.69*raise-4.48*sweep+1.79*recover;
      tip+=salute*(1.81-1.48*present)-.26*gather+carry*(.75-.135*step-.79*(1-ready));
      yaw=.034+.092*wind+.16*hit+.46*follow+.084*salute;
      if(guard){
        // Draw across the waist, lift the point clear, then carry high
        // until the cut. Reverse this path when back with the squadron.
        const clear=Math.sin(Math.PI*draw);
        const carryTip=1.31-.3*speed+.08*step;
        grip=mix(hilt,grip,draw);
        grip[0]+=19*clear;grip[1]+=16*clear;
        grip=mix(handoff,grip,reach);
        grip[2]+=5*Math.sin(Math.PI*reach);
        tip=(Math.atan2(chape[1]-belt[1],chape[0]-belt[0])+tau)*(1-draw)+
          (carryTip*(1-raise+recover)+2.67*raise-4.46*sweep+1.79*recover)*draw;
        yaw=-.18+(yaw+.18)*draw;
      }
    }
    if(toss){
      // Right hand leaves the slung carbine, rises from the hip behind
      // the shoulder and sweeps forward while the left keeps the reins.
      const pick=ease(-.68,-.5,t)*(1-ease(.26,.55,t));
      const snap=ease(-.244,.105,t),over=[-4,131,36];
      const back=mix([6,9,40],[-59,86,44],ease(-.51,-.224,t));
      const apex=ease(-.224,0,t);
      const swing=mix(mix(back,over,apex),mix(over,release,apex),apex);
      grip=mix(grip,mix(swing,[75,34,27],ease(0,.153,t)),pick);
      tip+=(-.41+2.38*(1-snap)-tip)*pick;
    }
    // A leader can give a visible signal before charging and while
    // rallying. Never raise a slung carbine or interrupt the grenade toss.
    const signal=standard||loss||toss?0:(p.signal||0)*(guard?draw:1);
    if(signal){
      grip=mix(grip,lancer?[31,79,40]:[20,108,33],signal);
      tip+=((lancer?1.22:1.41)-tip)*signal;
      yaw+=(.10-yaw)*signal;
    }
    grip[0]-=8*gather+4*step*free;
    grip[1]+=3*step*free-6*gather;
    if(cut){
      // Lean over the right stirrup to cut at a running man's shoulder.
      // Invert the moving seat transform, including the horse's pitch,
      // and account for the curve of the sabre at the point of contact.
      grip=mix(grip,lancer?[-29,68,51]:[69,14,53],cut);
      const seat=group.position,c=Math.cos(group.rotation.z),s=Math.sin(group.rotation.z);
      const x=120-seat.x,y=136-seat.y;
      const dx=c*x+s*y-grip[0],dy=c*y-s*x-grip[1],dz=80-seat.z-grip[2];
      const f=Math.min(1,(Math.hypot(dx,dy,dz)-8)/86);
      const bend=heavy?0:(guard?8:16)*f*f*(.5+.5*f);
      const planar=Math.hypot(dx,dy);
      const pitch=Math.atan2(dy,dx)-Math.asin(Math.min(1,bend/planar));
      tip+=(pitch-(lancer?.67:5.7)*beat-tip)*cut;
      yaw+=(dz/Math.sqrt(Math.max(1,planar*planar-bend*bend))-yaw)*cut;
    }
    if(pistol){
      // Hang the sabre at the left hip or rest a lance upright beside
      // the stirrup before the right hand reaches for its holster.
      const {stow,reach,aim}=pistol;
      const rest=lancer?[7,41,42]:add(belt,unit(sub(belt,chape)),10);
      const down=lancer?1.51:Math.atan2(chape[1]-belt[1],chape[0]-belt[0])+tau;
      grip=mix(grip,rest,stow);
      grip[1]+=24*Math.sin(stow*Math.PI);
      tip+=(down-tip)*stow;
      yaw+=(lancer?-.04:-.16)*stow;
      if(reach){
        const dir=lancer?unit([Math.cos(tip),Math.sin(tip),yaw]):unit(sub(chape,belt));
        const up=unit(cross(Z,dir));
        place('weapon',grip,dir,up,cross(dir,up),1);
        hilt=grip;
        grip=mix(grip,[35,10,35],reach);
        grip[0]+=17*Math.sin(reach*Math.PI);
        grip=mix(grip,[73-12*kick,64+11*kick,33],aim);
        grip[1]+=19*Math.sin(aim*Math.PI);
        tip=-1.27+1.12*aim+.37*kick;
        yaw=-.032*aim;
      }
    }
    const axis=unit([Math.cos(tip),Math.sin(tip),yaw]);
    const upper=unit(cross(Z,axis)),out=cross(axis,upper);
    let rein=[37-13*rear+12*hit-6*brace-8*salute+7*speed+4*drive+7*duck,32-7*duck+2.2*step+4.2*rear-5.3*hit+10*salute,-9-7*hit];
    // Both elbows use a downward, outward pole in torso space. Limit the
    // reach of the wrist before binding either the weapon or the reins.
    function arm(s,wrist){
      const shoulder=add(add(neck,up,-9.2),side,17.3*s);
      if(cast){
        const side=s===loss.side,stretch=Math.sin(cast*Math.PI);
        wrist=mix(wrist,[loss.back*(side?14:5),side?14:41,s*(side?52:72)],cast);
        wrist[1]+=36*stretch;
      }
      const relative=sub(wrist,shoulder),axis=unit(relative);
      const reach=Math.min(norm(relative),60.5);
      const end=add(shoulder,axis,reach);
      const draw=s>0?wind+Math.max(signal,salute)*.61+cock*.95:0;
      const pole=add(add(mul(up,-1+.65*draw),face,-.72-.35*draw),side,s*(.54+.82*draw));
      const bend=unit(cross(axis,cross(pole,axis)));
      const elbow=add(mix(shoulder,end,.5),bend,Math.sqrt(Math.max(0,30.4**2-reach**2*.25)));
      // Keep the sleeve seam on the elbow plane through an overhead
      // salute, even when the upper arm points directly out to the side.
      const seam=cross(bend,axis);
      between('arm',elbow,shoulder,11.62,s,seam);
      between('cuff',end,elbow,11.65,s,seam);
      return end;
    }
    if(p.dismount)grip=p.dismount.right(grip);
    grip=arm(1,grip);
    if(guard){
      const support=add(add(grip,axis,14.1),upper,-2.84);
      rein=mix(rein,support,firing);
      rein=mix(rein,add(grip,axis,9+16*ram),load);
      if(!reach)muzzle.set(...add(add(grip,axis,83.1),upper,1.75));
    }
    if(p.dismount)rein=p.dismount.left(rein);
    rein=arm(-1,rein);
    place('hand',rein,X,Y,Z,scale,-1);
    place('hand',grip,mul(upper,-1),axis,out,scale,1);
    const cutting=guard&&draw>0;
    const weaponName=cutting?'sabre':'weapon';
    if(guard&&!standard){
      if(toss||group.userData.shell)castBall(group,grip,toss);
      if(reach||toss){
        const dir=unit([Math.cos(carbine.tip),Math.sin(carbine.tip),carbine.yaw]);
        const normal=unit(cross(Z,dir));
        place('weapon',carbine.grip,dir,normal,cross(dir,normal),1);
        muzzle.set(...add(add(carbine.grip,dir,83.1),normal,1.75));
      }
      if(!draw){
        const dir=unit(sub(chape,belt)),normal=unit(cross(Z,dir));
        place('sabre',hilt,dir,normal,cross(dir,normal),1);
      }
    }
    if(standard){
      // Use the constrained wrist, exactly matching the local +Y to axis.
      standard.position.set(...grip);
      standard.rotation.set(Math.atan(yaw),0,tip-Math.PI/2,'ZXY');
    }else if(pistol?.reach){
      const visible=ease(.85,1,pistol.reach);
      place('pistol',grip,axis,upper,out,visible);
      muzzle.set(...add(add(grip,axis,35),upper,5.4));
      group.userData.pistol=true;
    }else if(loss){
      const start=zones['0'+weaponName].start;
      const weapon=spill(group,loss,verts,start,grip,tip,yaw);
      place(weaponName,weapon.grip,weapon.axis,weapon.up,weapon.normal,1);
      // A lance is longer than the horse. Stop the falling tip on the
      // ground independently even when the hand was level at release.
      const c=Math.cos(group.rotation.z),s=Math.sin(group.rotation.z);
      let low=Infinity;
      const stop=start+zones['0'+weaponName].part.xyz.length;
      for(let j=start;j<stop;j+=3)
        low=Math.min(low,s*verts[j]+c*verts[j+1]+group.position.y);
      const lift=Math.max(0,weapon.ground-low);
      if(lift)for(let j=start;j<stop;j+=3){
        verts[j]+=s*lift;verts[j+1]+=c*lift;
      }
    }else if(!toss&&(cutting||!reach))place(weaponName,grip,axis,upper,out,1);
    if(group.userData.pistol&&!pistol?.reach){
      const {part,start}=zones['0pistol'];
      verts.fill(0,start,start+part.xyz.length);
      group.userData.pistol=false;
    }
    if(guard&&!standard&&draw<1||pistol?.stow&&!lancer){
      // Clip the hidden portion at the scabbard mouth. Leave the basket
      // and pommel at full size throughout the draw.
      const exposed=guard?draw:1-pistol.stow;
      const {part,start}=zones[guard?'0sabre':'0weapon'],limit=9+(heavy?95:85)*exposed;
      const p=hilt&&!exposed?add(hilt,unit(sub(chape,belt)),limit):add(grip,axis,limit);
      for(let j=0;j<part.xyz.length;j+=3)if(part.xyz[j]>limit){
        verts[start+j]=p[0];verts[start+j+1]=p[1];verts[start+j+2]=p[2];
      }
    }
    // Reflect a narrow, moving highlight off the cutting edge during
    // the fastest part of the stroke. Restore the authored colours at rest.
    if(!standard&&(!guard||sabre||group.userData.glint)){
      const shine=ease(.345,.48,strike)*(1-ease(.53,.655,strike));
      if(shine||group.userData.glint){
        const {part,start}=zones[guard?'0sabre':'0weapon'],rgb=att.color.array;
        const edge=lancer?171:8+(heavy?96:86)*ease(.37,.58,strike);
        const span=lancer?27:23;
        for(let j=0;j<part.xyz.length;j+=3){
          const x=part.xyz[j],glint=x>=(lancer?165:8)?shine*Math.max(0,1-Math.abs(x-edge)/span):0;
          for(let k=0;k<3;k++)rgb[start+j+k]=part.rgb[j+k]+glint*1.65;
        }
        group.userData.glint=shine;
        att.color.clearUpdateRanges();att.color.addUpdateRange(start,part.rgb.length);
        att.color.needsUpdate=true;
      }
    }

    att.position.needsUpdate=att.normal.needsUpdate=true;
    return hand.set(...rein);
  }
  return {build,pose};
})();

