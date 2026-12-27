"use strict";
window.GloryWildfire = (() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const vertex = `
    attribute vec3 origin;
    attribute vec4 burn;
    varying vec2 local;
    varying vec3 curve;
    void main(){
      local=uv*vec2(2.,1.)-vec2(1.,0.);
      curve=burn.yzw;
      float rise=uv.y;
      // Lift out of the ground into the wind. A small view-plane component
      // preserves the silhouette even with the camera directly overhead.
      vec3 world=origin+burn.x*vec3(.55*rise*rise,1.65*rise,.19*rise*rise);
      vec4 mv=modelViewMatrix*vec4(world,1.);
      mv.xy+=burn.x*vec2(local.x,1.46*rise-.016);
      gl_Position=projectionMatrix*mv;
    }`;
  const fragment = `
    varying vec2 local;
    varying vec3 curve;
    uniform float clock;
    float hash(vec2 p){
      vec3 k=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
      k+=dot(k,k.yzx+33.33);
      return fract((k.x+k.y)*k.z);
    }
    float noise(vec2 p){
      vec2 k=floor(p),a=fract(p);
      a=a*a*(3.-2.*a);
      return mix(mix(hash(k),hash(k+vec2(1,0)),a.x),
        mix(hash(k+vec2(0,1)),hash(k+vec2(1,1)),a.x),a.y);
    }
    void main(){
      float t=clock+curve.x;
      float x=local.x,y=local.y,heat=curve.y,steam=curve.z;
      float edge=(1.-smoothstep(.74,1.,abs(x)))*(1.-smoothstep(.77,.99,y))*smoothstep(.0,.119,y-.075*x*x);
      if(edge<.002)discard;
      float n=noise(vec2(x*3.+curve.x,y*5.-t*1.82));
      float f=noise(vec2(6.*x+n,11.*y-t*5.61));
      float k=noise(vec2(x*14.+f,21.*y-t*8.3));
      float bent=x+.39*y*sin(5.*y-4.*t)+.49*(n-.5)*y;
      float l=max(.02,heat);
      float taper=1.02-abs(bent)*1.74-y*(1.91/l);
      float a=taper+.94*(f-.44)+.34*(k-.5);
      float fire=smoothstep(-.14,.32,a)*(1.-smoothstep(.44,.64,y/l))*heat;
      float core=smoothstep(.17,.86,a);
      vec3 inc=mix(vec3(.95,.26,.03),vec3(1.,.74,.16),core);
      inc=mix(inc,vec3(1.,.94,.54),smoothstep(.66,1.08,a));
      float haze=exp(-6.7*(bent*bent+y*y*2.4))*heat;
      float soot=smoothstep(.09,.34,y)*smoothstep(.09,.71,n+.34*f-abs(x)*.95)*(.5*heat+.58*steam);
      vec3 smoke=mix(vec3(.22,.19,.16)+n*.12,vec3(.87,.88,.84),steam);
      float spark=fract(t*.83);
      vec2 ember=vec2(x-.27*sin(t*3.5)-.4*(hash(vec2(curve.x,floor(t*.83)))-.5),y-.18-spark*.54);
      float mote=(1.-smoothstep(.008,.04,length(ember*vec2(.9,1.7))))*(1.-spark)*heat;
      vec3 tint=mix(smoke,vec3(1.,.33,.04),smoothstep(.0,.31,haze));
      tint=mix(tint,inc,fire);tint=mix(tint,vec3(1.,.88,.22),mote);
      float alpha=edge*max(max(soot,mote),max(.58*haze,fire));
      gl_FragColor=vec4(tint,alpha);
    }`;
  const groundVertex = `
    attribute vec3 origin;
    attribute vec4 burn;
    varying vec2 local;
    varying vec3 curve;
    void main(){
      local=uv*2.-1.;
      curve=burn.yzw;
      vec3 world=origin+vec3(local.x*burn.x*1.24,-.12,local.y*burn.x*1.24);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(world,1.);
    }`;
  const groundFragment = `
    uniform float clock;
    varying vec2 local;
    varying vec3 curve;
    void main(){
      float a=curve.x;
      float r=length(local)+.038*sin(local.x*14.+a)*sin(local.y*21.+a);
      float brightness=1.-smoothstep(.05,.65,r);
      float heat=curve.y*(.91+.09*sin(clock*11.+a));
      float alpha=(1.-smoothstep(.19,.91,r))*(.66*heat+.16*curve.z);
      vec3 base=mix(vec3(.19,.082,.02),vec3(1.,.36,.04),heat*brightness*brightness);
      gl_FragColor=vec4(base,alpha);
    }`;
  function flat(b) {
    const lib = b.api.libraries.get("anim_fire");
    if (!lib) return;
    const tick = reduce.matches ? 0 : b.time * 1e-3 * lib.fps;
    const d = b.draw;
    for (const { cell, p } of b.visibleCells) {
      const site = b.state.cells[cell], level = site == null ? void 0 : site.environment;
      if (!(site == null ? void 0 : site.active) || site.sea || !(level > 0)) continue;
      const clip = lib.byName.get(["1", "3", "2"][level - 1]);
      if (!clip) continue;
      const occupied = !!site.buildingKind || b.stationed.has(cell);
      const scale = occupied ? 0.77 : 0.87;
      d.save();
      d.translate(p.x + (occupied ? -11 : 0), p.y + (occupied ? -3 : 4));
      d.scale(scale, scale);
      d.globalAlpha *= occupied ? 0.81 : 0.92;
      b.api.animation(lib, clip, tick + cell % 19, 0, d);
      d.restore();
      if (!reduce.matches) b.animated = true;
    }
  }
  function create(T, scene, land, positions, crews, rand) {
    const fires = /* @__PURE__ */ new Map(), cooling = /* @__PURE__ */ new Map(), uniforms = { clock: { value: 0 } };
    let embers = [];
    let cloud, footprint, capacity = 0, changed = false, animate = false, latest = -1, rect, oldRect;
    const inside = (p, area) => !area || p.x >= area.left - 40 && p.x < area.left + area.width + 40 && p.y >= area.top - 48 && p.y < area.top + area.height + 48;
    function reserve(max) {
      if (max <= capacity) return;
      capacity = Math.max(32, 2 ** Math.ceil(Math.log2(max)));
      if (cloud) cloud.geometry.dispose();
      const base = new T.PlaneGeometry(), g = new T.InstancedBufferGeometry();
      g.setIndex(base.index);
      g.setAttribute("position", base.attributes.position);
      g.setAttribute("uv", base.attributes.uv);
      for (const [name, n] of [["origin", 3], ["burn", 4]])
        g.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(capacity * n), n).setUsage(T.DynamicDrawUsage));
      if (cloud) cloud.geometry = footprint.geometry = g;
      else {
        const m = new T.ShaderMaterial({
          uniforms,
          vertexShader: vertex,
          fragmentShader: fragment,
          transparent: true,
          side: T.DoubleSide,
          depthWrite: false,
          toneMapped: false
        });
        m.forceSinglePass = true;
        cloud = new T.Mesh(g, m);
        cloud.name = "terrain fire";
        cloud.frustumCulled = false;
        cloud.renderOrder = 4;
        const glow = new T.ShaderMaterial({
          uniforms,
          vertexShader: groundVertex,
          fragmentShader: groundFragment,
          transparent: true,
          side: T.DoubleSide,
          depthWrite: false,
          toneMapped: false
        });
        glow.forceSinglePass = true;
        footprint = new T.Mesh(g, glow);
        footprint.name = "firelight";
        footprint.frustumCulled = false;
        footprint.renderOrder = 3;
        scene.add(footprint, cloud);
      }
    }
    function sites(st, streetFires = []) {
      embers = streetFires;
      fires.clear();
      for (const { i, p } of land.active) {
        const c = st.cells[i];
        if (!c.sea && c.environment > 0) fires.set(i, {
          i,
          p: positions.get(i) || p,
          level: c.environment,
          built: !!c.buildingKind && c.buildingKind !== "farmland"
        });
      }
      changed = true;
    }
    function queue(before, after, speed) {
      var _a, _b, _c;
      if (!before || after.scenario !== before.scenario || !(after.revision > before.revision) || reduce.matches) return;
      const now = performance.now();
      for (const n of after.notices || []) {
        if (n.kind !== "installation.cleared") continue;
        const i = Number(n.subject), kind = (_a = before.cells[i]) == null ? void 0 : _a.installationKind;
        if (!kind || ((_b = after.cells[i]) == null ? void 0 : _b.installationKind) || !inside(Ew4Battlefield.point(i, before.width), rect)) continue;
        const attacker = after.combat && before.units.find((u) => u.id === after.combat.attacker);
        crews.start("remove", i, (attacker == null ? void 0 : attacker.owner) || before.activeFaction, speed, now, kind);
      }
      if (!fires.size) return;
      let units;
      for (const [i, site] of fires) {
        const old = before.cells[i], next = after.cells[i];
        if (!(next == null ? void 0 : next.active) || next.sea || !((old == null ? void 0 : old.environment) > next.environment) || !inside(site.p, rect) || crews.has(i, "remove")) continue;
        units != null ? units : units = new Map(before.units.filter((u2) => u2.layer !== "air").map((u2) => [u2.cell, u2]));
        const u = units.get(i), rescuer = (_c = u == null ? void 0 : u.skills) == null ? void 0 : _c.some((s) => s.id === "ew4.skill.2");
        const owner = rescuer && u.owner || old.owner || (u == null ? void 0 : u.owner) || next.owner;
        crews.start("fire", i, owner, speed, now + i * 73 % 219 / speed);
        cooling.set(i, site);
      }
    }
    function update(area, time, allow) {
      rect = area;
      const was = animate;
      animate = false;
      for (const i of cooling.keys()) if (!crews.has(i, "fire")) {
        cooling.delete(i);
        changed = true;
      }
      const redraw = changed || was !== allow && !!(cloud == null ? void 0 : cloud.visible);
      changed = false;
      if (!fires.size && !cooling.size && !embers.length) {
        const visible2 = !!(cloud == null ? void 0 : cloud.visible);
        oldRect = null;
        if (cloud) cloud.visible = footprint.visible = false;
        return visible2;
      }
      const tick = allow ? Math.floor(time / 42) : 0;
      if (!redraw && !cooling.size && oldRect && area.left === oldRect.left && area.top === oldRect.top && area.width === oldRect.width && area.height === oldRect.height) {
        animate = allow && cloud.visible;
        if (!animate || tick === latest) return false;
        latest = tick;
        uniforms.clock.value = tick * 0.042;
        return true;
      }
      oldRect = area;
      reserve((fires.size + cooling.size) * 5 + embers.length);
      const g = cloud.geometry, { origin, burn } = g.attributes;
      let count = 0;
      function plume(site, heat, steam) {
        const { p, i, built, level } = site;
        if (!inside(p, area)) return;
        const grade = Math.min(3, level);
        const N = 2 + grade;
        for (let j = 0; j < N; j++) {
          const seed = i * 73 + j * 19, angle = rand(i) * 6.28 + j * 2.4;
          const radius = (built ? 13 : 9) + rand(seed + 2) * 5;
          let x = p.x + radius * Math.cos(angle), z = p.y + radius * Math.sin(angle);
          if (land.wet(x, z)) {
            x = p.x;
            z = p.y;
          }
          const h = land.altitude(x, z) + (built ? 2.6 : 0) + 0.48;
          const scale = (5.8 + grade * 1.67 + rand(seed + 1) * 3.7) * (built ? 1.06 : 1);
          origin.setXYZ(count, x, h, z);
          burn.setXYZW(count++, scale, 42 * rand(seed + 7), heat, steam);
        }
      }
      for (const e of embers) if (inside(e, area)) {
        origin.setXYZ(count, e.x, e.floor, e.y);
        burn.setXYZW(count++, e.size, e.phase, 1, 0);
      }
      for (const [i, f] of fires) if (!cooling.has(i)) plume(f, 1, 0);
      for (const [i, f] of cooling) {
        const small = fires.get(i), k = crews.flame(i);
        plume(f, k, 1 - k);
        if (small && k < 1) plume(small, 1 - k, 0);
      }
      const visible = cloud.visible;
      cloud.visible = footprint.visible = count > 0;
      if (!count) return visible || was;
      g.instanceCount = count;
      animate = allow;
      latest = tick;
      uniforms.clock.value = tick * 0.042;
      origin.needsUpdate = burn.needsUpdate = true;
      return true;
    }
    function clear() {
      cooling.clear();
      crews.clear();
      animate = false;
      changed = true;
    }
    function dispose() {
      clear();
      fires.clear();
      if (cloud) {
        footprint.removeFromParent();
        footprint.material.dispose();
        cloud.removeFromParent();
        cloud.geometry.dispose();
        cloud.material.dispose();
        cloud = null;
        capacity = 0;
      }
    }
    return { sites, queue, update, clear, dispose, get moving() {
      return animate;
    }, get count() {
      return fires.size;
    } };
  }
  return { create, flat };
})();
