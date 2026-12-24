"use strict";
window.WatchBarrage = function(T, { kind, nation, home, targets }) {
  const root = new T.Group(), counter = kind === "counter";
  const pieces = [], rounds = [], scratch = new T.Object3D();
  const clamp = (x) => Math.max(0, Math.min(1, x));
  function smooth(a, b, x) {
    const f = clamp((x - a) / (b - a));
    return f * f * (3 - 2 * f);
  }
  function random(seed) {
    let k = seed;
    return () => (k = Math.imul(1664525, k) + 1013904223 >>> 0) / 4294967296;
  }
  const ballGeo = new T.SphereGeometry(0.314, 12, 8), rockGeo = new T.IcosahedronGeometry(1, 0);
  const iron = new T.MeshPhongMaterial({ color: 3352871, specular: 11504228, shininess: 14 });
  const soil = new T.MeshLambertMaterial({ color: 7358006 });
  const sparks = new T.MeshBasicMaterial({ color: 16760400 });
  const size = 96, rgba = new Uint8Array(size * size * 4), rng = random(8937);
  const lattice = Float32Array.from({ length: 64 * 64 }, () => rng());
  function noise(u, v) {
    const i = Math.floor(u), j = Math.floor(v), a = smooth(0, 1, u - i), b = smooth(0, 1, v - j), k = i + j * 64;
    return (1 - b) * ((1 - a) * lattice[k] + a * lattice[k + 1]) + b * ((1 - a) * lattice[k + 64] + a * lattice[k + 65]);
  }
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const u = i / size, v = j / size, k = 4 * (j * size + i), r = 2 * Math.hypot(u - 0.5, v - 0.5);
    const f = noise(u * 5, v * 5) * 0.56 + noise(u * 14, v * 14) * 0.31 + noise(u * 38, v * 38) * 0.13;
    rgba[k] = rgba[k + 1] = rgba[k + 2] = 255;
    rgba[k + 3] = 255 * clamp((1 - smooth(0.1, 0.95, r + (f - 0.5) * 0.45)) * (0.34 + f));
  }
  const texture = new T.DataTexture(rgba, size, size, T.RGBAFormat);
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  const plane = new T.PlaneGeometry(1, 1);
  function sprite(parent, color, glow = false) {
    const material = new T.SpriteMaterial({
      color,
      map: texture,
      transparent: true,
      depthWrite: false,
      blending: glow ? T.AdditiveBlending : T.NormalBlending
    });
    const m = new T.Sprite(material);
    parent.add(m);
    return m;
  }
  function burst(parent, pos, serial) {
    const g = new T.Group(), rand = random(41 + serial * 553);
    g.position.fromArray(pos);
    parent.add(g);
    const flash = sprite(g, 16750634, true), core = sprite(g, 16773806, true);
    const scorch = new T.Mesh(plane, new T.MeshBasicMaterial({ map: texture, color: 3745561, transparent: true, opacity: 0.74, depthWrite: false }));
    scorch.position.y = 0.058;
    scorch.rotation.x = -Math.PI / 2;
    scorch.scale.set(7.4, 9.6, 1);
    g.add(scorch);
    const dust = Array.from({ length: 20 }, (_, i) => {
      const low = i < 10, s = i % 10, az = i * 2.4 + serial, power = 0.7 + 0.53 * rand();
      const m = sprite(g, low ? i % 2 ? 12622445 : 10385231 : s < 4 ? 5457205 : 8812644);
      return {
        m,
        low,
        az,
        speed: (low ? 4.25 : 1.68) * power,
        delay: low ? 0.012 * s : 0.05 + s * 0.037,
        life: low ? 1.38 + rand() * 0.46 : 2.05 + rand() * 0.64,
        height: (low ? 0.61 : 3.78) * power,
        rotation: 6.28 * rand(),
        spin: rand() - 0.5,
        width: power * (low ? 4.55 : 5.62)
      };
    });
    function debris(material, n, light) {
      const mesh = new T.InstancedMesh(rockGeo, material, n);
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      g.add(mesh);
      const fragments2 = Array.from({ length: n }, (_, j) => {
        const a = j * 2.4 + serial, v = (0.4 + rand()) * (light ? 8 : 5.1);
        return {
          dx: v * Math.cos(a),
          dz: v * Math.sin(a),
          dy: (0.5 + rand()) * (light ? 9 : 10.5),
          size: (light ? 0.071 : 0.18) * (0.51 + rand()),
          lag: rand() * 0.082,
          spin: rand() * 6 - 3
        };
      });
      return (age) => {
        mesh.visible = age < (light ? 0.54 : 1.48);
        if (!mesh.visible) return;
        for (let i = 0; i < n; i++) {
          const f = fragments2[i], t = age - f.lag, h = 0.26 + f.dy * t - 11.6 * t * t;
          const r = t >= 0 && h > 0 ? f.size * (light ? 1 - smooth(0.21, 0.45, t) : 1) : 0;
          scratch.position.set(t * f.dx, h, t * f.dz);
          scratch.rotation.set(t * 9 + f.spin, t * 4 + f.spin, t * 5);
          scratch.scale.set(r, r * (light ? 3 : 1.42), r * 0.73);
          scratch.updateMatrix();
          mesh.setMatrixAt(i, scratch.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      };
    }
    const fragments = debris(soil, 27, false), embers = debris(sparks, 16, true);
    return (age) => {
      g.visible = age >= 0;
      if (!g.visible) return;
      flash.visible = core.visible = age < 0.36;
      if (flash.visible) {
        const s = 1.8 + 7.8 * smooth(0, 0.16, age);
        flash.position.y = 1 + age * 2.8;
        core.position.y = flash.position.y;
        flash.scale.set(s, s * 1.13, 1);
        core.scale.set(s * 0.63, s * 0.74, 1);
        flash.material.opacity = 1 - smooth(0.07, 0.36, age);
        core.material.opacity = 1 - smooth(0.05, 0.235, age);
      }
      fragments(age);
      embers(age);
      for (const f of dust) {
        const t = age - f.delay, u = t / f.life, m = f.m;
        m.visible = u >= 0 && u < 1;
        if (!m.visible) continue;
        const d = f.speed * (1 - Math.exp(-(f.low ? 4.8 : 2.4) * t)), r = f.width * (0.36 + 1.15 * Math.sqrt(u));
        m.position.set(Math.cos(f.az) * d + t * 0.87, 0.12 + f.height * (1 - Math.exp(-3.8 * t)) + t * (f.low ? 0.41 : 1.34), Math.sin(f.az) * d);
        m.material.rotation = f.rotation + t * f.spin;
        m.material.opacity = (f.low ? 0.72 : 0.82) * smooth(0, 0.105, t) * (1 - smooth(0.16, 1, u));
        m.scale.set(r, r * (f.low ? 0.74 : 1.15), 1);
      }
    };
  }
  function battery(i, friendly) {
    const x = i ? 6.5 : -6.5, z = friendly ? 34 : 68;
    const piece = WatchGun(T, { nation: friendly ? home : nation, index: i });
    const cannon = piece.root.children[0], data = cannon.userData, px = cannon.scale.x * data.scale;
    const p = {
      piece,
      x,
      z,
      shots: [],
      kickAt: friendly ? 3.45 + i * 0.9 : counter ? 7.7 + i * 0.73 : Infinity,
      friendly,
      side: i ? 1 : -1,
      pose: { time: 0, aim: 0, ready: 0, fire: -1 }
    };
    root.add(piece.root);
    pieces.push(p);
    function load(start, duration, point) {
      var _a, _b;
      const [tx, ty, tz] = point, yaw = Math.atan2(tx - x, tz - z);
      const bore = data.bore, reach = (bore.hinge[0] + bore.reach * Math.cos(bore.angle) - data.axle.x) * px;
      const from = [x + reach * Math.sin(yaw), (bore.hinge[1] + bore.reach * Math.sin(bore.angle)) * px, z + reach * Math.cos(yaw)];
      const end = [tx, ty + 0.25, tz], impact = burst(root, point, rounds.length);
      const inFlight = new T.Group(), ball = new T.Mesh(ballGeo, iron);
      ball.castShadow = true;
      inFlight.add(ball);
      root.add(inFlight);
      const halo = sprite(inFlight, 16760176, true);
      halo.scale.setScalar(1.48);
      halo.material.opacity = 0.67;
      const wake = Array.from({ length: 10 }, (_, j) => {
        const m = sprite(inFlight, j < 3 ? 16766602 : 15525070, j < 3);
        m.scale.setScalar(1.05 - 0.045 * j);
        m.material.opacity = 0.48 * (1 - j / 10);
        return m;
      });
      const dx = end[0] - from[0], dy = end[1] - from[1], dz = end[2] - from[2];
      const lift = Math.tan(bore.angle) * Math.hypot(dx, dz) - dy;
      function move(m, u) {
        m.position.set(from[0] + dx * u, from[1] + dy * u + lift * u * (1 - u), from[2] + dz * u);
      }
      const turn = yaw - ((_b = (_a = p.shots[0]) == null ? void 0 : _a.yaw) != null ? _b : yaw);
      p.shots.push({ start, yaw, turn: Math.atan2(Math.sin(turn), Math.cos(turn)) });
      rounds.push((t) => {
        const age = t - start, u = age / duration;
        impact(t - (start + duration));
        inFlight.visible = u >= 0 && u < 1;
        if (!inFlight.visible) return;
        move(ball, u);
        halo.position.copy(ball.position);
        for (let j = 0; j < wake.length; j++) {
          const v = u - 0.011 * (j + 1);
          wake[j].visible = v > 0;
          if (v > 0) move(wake[j], v);
        }
      });
    }
    if (friendly) load(i ? 7.38 : 6.65, 1.05, [p.side * 5.3, 0, 66.8]);
    else {
      load(i ? 3.25 : 2.35, 1.1, targets[i]);
      if (!counter && i === 0) load(7, 1.1, [targets[0][0] + 2.5, targets[0][1], targets[0][2]]);
    }
  }
  for (let i = 0; i < 2; i++) {
    battery(i, false);
    if (counter) battery(i, true);
  }
  function update(t) {
    for (const p of pieces) {
      const { piece, pose, shots } = p, second = shots[1], select = second && t > 5.26 ? 1 : 0;
      const shot = shots[select], age = t - shot.start, hit = t - p.kickAt;
      const jerk = hit >= 0 ? Math.sin(hit * 13) * Math.exp(-hit * 4.8) : 0;
      const shock = hit >= 0 ? smooth(0, 0.15, hit) * (1 - smooth(0.18, 1.05, hit)) : 0;
      const disabled = p.friendly ? 0 : smooth(0, 0.55, hit);
      const yaw = shots[0].yaw + (second ? smooth(4.98, 6.05, t) * second.turn : 0);
      piece.root.rotation.y = yaw + p.side * (0.011 * jerk + 0.109 * disabled);
      piece.root.rotation.z = 0.038 * jerk - 0.041 * p.side * disabled;
      piece.root.position.set(p.x + p.side * (0.19 * jerk + 0.29 * disabled), 0, p.z + 0.27 * jerk + 0.41 * disabled);
      pose.time = t;
      pose.aim = smooth(-1.13, -0.23, age) * (1 - smooth(0.21, 1.26, age)) * (1 - shock);
      pose.ready = smooth(-1.94, -0.58, age) * (1 - smooth(0.42, 1.57, age)) * (1 - shock);
      pose.fire = age >= 0 ? age : -1;
      piece.update(pose);
    }
    for (const apply of rounds) apply(t);
  }
  soil.addEventListener("dispose", () => texture.dispose());
  update(0);
  return { root, update };
};
