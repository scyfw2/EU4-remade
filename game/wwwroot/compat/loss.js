"use strict";
window.GloryLoss = (() => {
  const tau = 2 * Math.PI;
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const ease = (x) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  };
  const unitType = (u) => {
    var _a;
    return (_a = u == null ? void 0 : u.profile) == null ? void 0 : _a.split(".").at(-2);
  };
  function cause(victim, source, profile, cell) {
    var _a;
    if (!source) return victim.burning || cell.environment ? "fire" : "attrition";
    const weapon = (_a = profile == null ? void 0 : profile.stats) == null ? void 0 : _a.weapon, name = unitType(source);
    if (name === "rocket" || weapon === "rocket") return "fire";
    if (weapon === "cannon" || (profile == null ? void 0 : profile.aircraftFire) === "bomb" || victim.category === "fort" && ["grenadier", "guards"].includes(name)) return "shell";
    if (weapon === "cold") return "blade";
    if (weapon) return "ball";
    if (source.category === "naval" || source.category === "artillery" || source.category === "fort" && name !== "small_fortress") return "shell";
    return ["light_cavalry", "heavy_cavalry"].includes(name) ? "blade" : "ball";
  }
  function begin(st, id, source, profile, speed, started) {
    const victim = st.units.find((u) => u.id === id);
    if (!victim) return { started, duration: 500 / speed };
    const cell = st.cells[victim.cell], kind = cause(victim, source, profile, cell);
    const car = unitType(victim) === "armored_car";
    const family = victim.category === "fort" ? "fort" : cell.sea ? "ship" : car ? "armor" : victim.category;
    const ms = family === "ship" ? 2480 : family === "fort" ? 2180 : family === "infantry" ? 1650 : 1850;
    const p = Ew4Battlefield.point(victim.cell, st.width);
    const q = source && Ew4Battlefield.point(source.cell, st.width);
    const length = q && Math.hypot(p.x - q.x, p.y - q.y);
    const dx = length ? (p.x - q.x) / length : victim.facing === 0 ? 1 : -1;
    const dz = length ? (p.y - q.y) / length : 0;
    const seed = (victim.cell * 137 + (st.round || 0) * 97 + id.length * 53) % 997 / 997;
    return { started, duration: ms / speed, kind, dx, dz, seed, family };
  }
  function haze(T, root, capacity = 146) {
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec3 tint; varying vec2 shape; varying float opacity;
        void main(){
          vec4 eye=modelViewMatrix*instanceMatrix[3];
          eye.xy+=length(modelViewMatrix[0].xyz)*mat2(instanceMatrix[0].xy,instanceMatrix[1].xy)*position.xy;
          shape=position.xy;tint=instanceColor;opacity=instanceMatrix[2].z;
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader: `
        varying vec3 tint; varying vec2 shape; varying float opacity;
        void main(){
          vec2 p=shape;
          float r=length(p)+.052*sin(p.x*13.+cos(p.y*6.))*sin(p.y*15.)+.036*cos(p.x*21.+p.y*8.);
          float mask=1.-smoothstep(.11,1.,r);
          gl_FragColor=vec4(tint*(.97+.24*p.y-.12*p.x),mask*opacity);
          #include <colorspace_fragment>
        }`
    });
    const mesh = new T.InstancedMesh(new T.PlaneGeometry(2, 2), material, capacity);
    mesh.frustumCulled = false;
    mesh.name = "impact-cloud";
    mesh.renderOrder = 4;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    root.add(mesh);
    const color = new T.Color(), m = new T.Matrix4();
    function puff(x, y, z, w, h, roll, tint, alpha) {
      if (alpha <= 3e-3 || mesh.count >= mesh.instanceMatrix.count) return;
      const c = Math.cos(roll), s = Math.sin(roll);
      m.set(w * c, -h * s, 0, x, w * s, h * c, 0, y, 0, 0, alpha, z, 0, 0, 0, 1);
      mesh.setMatrixAt(mesh.count, m);
      mesh.setColorAt(mesh.count++, color.setHex(tint));
    }
    return { mesh, puff };
  }
  function wake(T, root, heading, seed) {
    const verts = [], colors = [], indices = [];
    const layers = [[0.71, 0], [0.83, 0.22], [0.952, 0.52], [0.991, 0.94], [1.046, 0.22], [1.105, 0]];
    for (let i = 0; i <= 136; i++) {
      const a = i * tau / 136, phase = seed * tau;
      const swell = 0.04 * Math.sin(5 * a + phase) + 0.023 * Math.sin(13 * a) + 0.011 * Math.cos(39 * a + phase);
      const strength = clamp(0.59 + 0.32 * Math.cos(9 * a) + 0.26 * Math.sin(23 * a + phase) + 0.16 * Math.sin(42 * a));
      for (let j = 0; j < layers.length; j++) {
        const [r, alpha] = layers[j], v = verts.length / 3;
        const radius = r + swell + 6e-3 * Math.sin(24 * a + j);
        verts.push(radius * Math.cos(a), 0, radius * Math.sin(a));
        colors.push(0.57 + 0.23 * alpha, 0.85, 0.93, alpha * strength);
        if (i && j) {
          const u = v - layers.length;
          indices.push(u - 1, u, v, v, v - 1, u - 1);
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
    geo.setIndex(indices);
    const rings = [0, 1].map((i) => {
      const band = new T.Mesh(geo, new T.MeshBasicMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        depthWrite: false,
        transparent: true
      }));
      band.rotation.y = heading + i * Math.PI;
      band.position.y = 0.18 + i * 0.06;
      root.add(band);
      return band;
    });
    return (t) => rings.forEach((ring, i) => {
      const q = clamp((t - (i ? 0.34 : 0.05)) / (i ? 0.66 : 0.82));
      ring.visible = q > 0 && q < 1;
      ring.scale.set(13 + q * 19, 1, 4 + q * 17);
      ring.material.opacity = Math.sin(q * Math.PI) * 0.83;
    });
  }
  function aftermath(T, group, d) {
    const { family, kind, dx, dz } = d;
    const stone = family === "fort", sea = family === "ship", car = family === "armor";
    const metal = car || family === "artillery", heavy = stone || metal || sea;
    const burn = kind === "fire", blast = kind === "shell", sword = kind === "blade";
    const quiet = kind === "attrition";
    const root = new T.Group();
    root.name = "loss-" + family + "-" + kind;
    root.position.copy(group.position);
    if (sea) root.position.y = 0.19;
    const scale = group.scale.x;
    root.scale.setScalar(scale);
    const surf = sea && wake(T, root, group.rotation.y, d.seed);
    const { mesh: smoke, puff } = haze(T, root);
    const chips = new T.InstancedMesh(sea ? new T.OctahedronGeometry(0.93) : new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial(), 96);
    chips.frustumCulled = false;
    chips.castShadow = true;
    chips.name = "fragments";
    root.add(chips);
    const tr = new T.Object3D(), color = new T.Color();
    let seed = Math.floor(d.seed * 2147483647) || 41;
    const rnd = () => ((seed = Math.imul(1664525, seed) + 1013904223 | 0) >>> 0) / 4294967296;
    const front = stone ? 14 : sea ? 4 : metal ? 6 : 3;
    const x = -dx * front, z = -dz * front, y = stone ? 7 : sea ? 6 : car ? 15 : metal ? 9 : family === "cavalry" ? 10 : 5;
    const broken = sea ? 56 : stone ? 72 : quiet ? 0 : metal ? 31 : blast || burn ? 15 : 0;
    const shards = Array.from({ length: broken }, (_, i) => {
      const ripple = sea && i >= 12;
      const angle = rnd() * tau, r = (stone ? 17 : ripple ? 11 : 6) * rnd();
      const speed = ripple ? 3 + rnd() * 10 : rnd() * (stone ? 10 : 14) + 3;
      const sign = rnd() - 0.5;
      const at = ripple ? 0.18 + 0.46 * rnd() : stone ? 0.01 + 0.39 * rnd() : 0.18 * rnd();
      const size = stone ? 0.62 + 1.82 * rnd() : sea ? 0.28 + rnd() * 0.67 : 0.19 + 0.84 * rnd();
      const tint = stone ? [6574909, 9271393, 9202769, 11573620, 5787200][i % 5] : ripple ? [13494764, 14810111, 8433598][i % 3] : car ? i % 2 ? 3160646 : 6516858 : i % 2 ? 5257771 : 8807241;
      return {
        at,
        span: 0.27 + rnd() * 0.21,
        angle,
        x: (ripple ? 0 : x * (1 - at * 2)) + r * Math.cos(angle),
        z: (ripple ? 0 : z * (1 - at * 2)) + r * Math.sin(angle),
        y: ripple ? 0 : y * (0.3 + 0.8 * rnd()),
        u: speed * Math.cos(angle) + dx * 6,
        v: speed * Math.sin(angle) + dz * 6,
        lift: (ripple ? 9 : stone ? 14 : blast ? 13 : 7) * (0.48 + 0.8 * rnd()),
        spin: sign * 16,
        size,
        tint,
        ripple
      };
    });
    const clouds = Array.from({ length: 70 }, () => [rnd(), rnd(), rnd(), rnd(), rnd(), rnd()]);
    function fragments(t) {
      chips.count = 0;
      for (const p of shards) {
        if (t < p.at) continue;
        const elapsed = (t - p.at) / p.span, q = Math.min(1, elapsed);
        if (p.ripple && elapsed >= 1) continue;
        const hop = clamp((elapsed - 1) * 3.4);
        const travel = q + hop * 0.117;
        const h = 0.31 * p.size + p.y * (1 - q) + 4 * p.lift * (q - q * q + 0.105 * hop * (1 - hop));
        const k = p.size * (p.ripple ? 1 - q * q : 1 - ease((t - 0.695) / 0.275));
        tr.position.set(p.x + travel * p.u, h, p.z + travel * p.v);
        tr.rotation.set(p.spin * travel, p.angle + 2 * travel, p.angle + p.spin * travel * 0.62);
        tr.scale.set(k * (stone ? 1.46 : p.ripple ? 0.62 : 1.93), k * (p.ripple ? 1.74 : 0.65), 0.74 * k);
        tr.updateMatrix();
        chips.setMatrixAt(chips.count, tr.matrix);
        chips.setColorAt(chips.count++, color.setHex(p.tint));
      }
    }
    function powder(t) {
      const fireball = burn || !quiet && (blast || metal || stone || sea);
      if (!fireball) return;
      const height = sea ? (y + 2.5) * (1 - ease((t - 0.25) / 0.47)) : y;
      const small = !heavy && !blast;
      const strength = small ? 0.53 : burn ? 0.93 : blast ? 1 : 0.69;
      const beats = burn ? 18 : heavy ? 9 : 4;
      for (let i = 0; i < beats; i++) {
        const [u, v, r, w, k, b] = clouds[i];
        const life = (t - (burn ? 0.52 : 0.125) * i / beats) / (burn ? 0.245 : 0.163);
        if (life < 0 || life >= 1) continue;
        const a = Math.sin(life * Math.PI), span = (3.51 + 4.85 * v) * a * strength;
        const ox = x + (r - 0.5) * (stone ? 19 : 11) + dx * life * 3, oz = z + (b - 0.5) * (stone ? 20 : 11) + dz * life * 3;
        const h = height + life * (6 + 7 * w);
        puff(ox, h, oz, span, span * (1.12 + k), u - 0.5, life < 0.43 ? 16768386 : 15033121, (1 - life) * 0.96);
        puff(ox - dx, h - 1, oz - dz, span * 0.53, span * 1.21, 0.17 - u * 0.43, 16774849, (1 - life) * 0.85);
      }
      for (let i = 0; i < (heavy ? 26 : 13); i++) {
        const [u, v, r, w, k, b] = clouds[25 + i];
        const age = (t - r * (burn ? 0.46 : 0.14)) / (0.28 + 0.32 * w);
        if (age < 0 || age > 1) continue;
        const rx = x + (u - 0.5) * (stone ? 32 : 12) + age * 6, rz = z + (v - 0.5) * (stone ? 26 : 10) + dz * age * 3;
        const col = age < 0.23 ? 4471609 : age < 0.57 ? 6904659 : 9604225;
        const h = height + age * (10 + 13 * b), size = (2 + 6 * k + 6 * age) * strength;
        puff(rx, h, rz, size, size * 1.2, u - 0.5, col, (0.65 - 0.32 * age) * Math.sin(age * Math.PI));
      }
      if (!burn && !blast) return;
      for (let i = 0; i < (burn ? 27 : 6); i++) {
        const [u, v, r, w, k] = clouds[18 + i];
        const age = (t - (burn ? 0.022 : 0.013) * i) / (burn ? 0.176 : 0.102);
        if (age <= 0 || age >= 1) continue;
        const span = (2.3 + 2.2 * v) * strength * Math.sin(age * Math.PI);
        const h = height + age * (6 + 6 * k);
        const px = x + (r - 0.5) * (heavy ? 13 : 6) + age * 2, pz = z + (w - 0.5) * (heavy ? 12 : 7);
        puff(px, h, pz, span, span * (1.5 + u), 0.39 - u * 0.84, 16734225, 0.92 - 0.35 * age);
        puff(px, h - 0.6, pz, span * 0.74, span * 1.17, 0.29 - u * 0.64, 16765018, 0.96 - 0.54 * age);
      }
    }
    function dust(t) {
      if (sea) {
        surf(t);
        for (let i = 0; i < 19; i++) {
          const [u, v, r, w, k, b] = clouds[11 + i], age = (t - 0.16 - 0.53 * k) / 0.28;
          if (age <= 0 || age >= 1) continue;
          const radius = 1.35 + 2.5 * b + 2 * age;
          puff(
            (u - 0.5) * 28 + dx * age * 5,
            1 + 4 * w * Math.sin(age * Math.PI),
            (v - 0.5) * 13 + dz * age * 4,
            radius,
            radius * (0.73 + 0.91 * r),
            u - 0.5,
            12245989,
            0.6 * Math.sin(age * Math.PI)
          );
        }
      } else {
        const count = stone ? 39 : metal ? 19 : 12;
        for (let i = 0; i < count; i++) {
          const [u, v, r, w, k, b] = clouds[21 + i];
          const age = (t - (stone ? 0.17 : blast ? 0.03 : 0.21) - 0.33 * k) / 0.43;
          if (age < 0 || age >= 1) continue;
          const span = (stone ? 10 : metal ? 6.6 : 3.9) * (0.54 + age) * (0.68 + 0.45 * r);
          const extent = stone ? 42 : metal ? 27 : 22;
          const amount = quiet ? 0.2 : stone ? 0.76 : blast ? 0.64 : sword ? 0.46 : 0.32;
          puff(
            extent * (u - 0.5) + age * dx * 6,
            1 + age * (stone ? 9 : 4) * b,
            extent * (v - 0.5) + age * dz * 6,
            span * 1.24,
            span * 0.86,
            w - 0.5,
            stone ? 11507835 : 12229490,
            amount * Math.sin(Math.PI * age)
          );
        }
      }
    }
    function pose(t) {
      if (sea && t >= 1) {
        surf(1);
        smoke.visible = chips.visible = false;
        return;
      }
      root.visible = t < 1;
      if (!root.visible) return;
      smoke.count = 0;
      fragments(t);
      powder(t);
      dust(t);
      for (const mesh of [chips, smoke]) {
        mesh.visible = mesh.count > 0;
        if (!mesh.visible) continue;
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
      }
    }
    function dispose() {
      chips.dispose();
      smoke.dispose();
    }
    return { root, pose, dispose };
  }
  function create(T, scene, discard, wet) {
    const live = /* @__PURE__ */ new Map(), adrift = /* @__PURE__ */ new Set();
    function retire({ wreck, fx, death }, time) {
      const launch = wreck == null ? void 0 : wreck.launch;
      const age = (time - death.started) / death.duration;
      const carry = launch && age >= 0.96 && age < launch.end;
      if (carry) {
        const { band } = launch;
        band.position.copy(fx.root.position);
        band.scale.multiply(fx.root.scale);
        scene.add(band);
        adrift.add({ launch, death });
      }
      wreck == null ? void 0 : wreck.clear(carry);
      fx.dispose();
      discard(fx.root);
    }
    function removeBoat(item) {
      item.launch.dispose();
      discard(item.launch.band);
      adrift.delete(item);
    }
    function clear() {
      const dirty = !!(live.size || adrift.size);
      for (const clip of live.values()) retire(clip, -Infinity);
      live.clear();
      for (const item of adrift) removeBoat(item);
      return dirty;
    }
    function sync(time, deaths, formations, skip = false) {
      var _a, _b, _c, _d;
      if (skip || !time && !deaths) return clear();
      let dirty = false;
      for (const [id, clip] of live) {
        if (clip.death === (deaths == null ? void 0 : deaths.get(id)) && clip.target.parent) continue;
        retire(clip, time);
        live.delete(id);
        dirty = true;
      }
      for (const item of adrift) {
        const { launch, death } = item, t = (time - death.started) / death.duration;
        if (t >= launch.end || t < 0.96) removeBoat(item);
        else launch.pose(t);
        dirty = true;
      }
      for (const [id, death] of deaths || []) {
        if (!death.family) continue;
        let clip = live.get(id);
        if (!clip) {
          let target;
          for (const table of formations) if (target = table.get(id)) break;
          if (!target) continue;
          const fx = aftermath(T, target, death);
          scene.add(fx.root);
          const wreck = ["fort", "ship"].includes(death.family) ? GloryWreckage.bind(T, target, death, fx.root, wet) : null;
          clip = { target, death, fx, wreck };
          live.set(id, clip);
        }
        const t = Math.min((_c = (_b = (_a = clip.wreck) == null ? void 0 : _a.launch) == null ? void 0 : _b.end) != null ? _c : 1, Math.max(0, (time - death.started) / death.duration));
        if (t === clip.last) continue;
        clip.last = t;
        (_d = clip.wreck) == null ? void 0 : _d.pose(t);
        clip.fx.pose(t);
        dirty = true;
      }
      return dirty;
    }
    return { live, sync, clear, get moving() {
      return adrift.size > 0;
    } };
  }
  return { create, begin, cause, haze };
})();
