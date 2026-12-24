"use strict";
window.WatchEngagement = function(T, { kind, home, direction, grid, posts, site }) {
  const pi = Math.PI, sn = Math.sin(direction), cs = Math.cos(direction);
  const root = new T.Group();
  root.rotation.y = direction;
  const nation = home === "fr" || home === "es" || home === "it" ? "gb" : "fr";
  const rush = kind === "cavalry", line = kind === "infantry", counter = kind === "counter";
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const ease = (v) => {
    v = clamp(v);
    return v * v * (3 - 2 * v);
  };
  const ramp = (t, a, b) => ease((t - a) / (b - a));
  const pulse = (t, a, b, c, d) => ramp(t, a, b) * (1 - ramp(t, c, d));
  const world = (x, z) => [cs * x + sn * z, cs * z - sn * x];
  const local = (x, z) => [cs * x - sn * z, cs * z + sn * x];
  const actors = [], bursts = [];
  function man(role, x, z, params = {}) {
    const i = actors.length;
    const actor = WatchFoot(T, { nation: home, role, index: i });
    const scale = role === "flag" ? 1.16 : role === "officer" ? 1.1 : 1.04;
    actor.root.scale.setScalar(scale);
    root.add(actor.root);
    actors.push({ ...actor, role, x, z, scale, i, ...params });
  }
  function square() {
    for (let j = 0; j < 6; j++) {
      const x = (j - 2.5) * 2.4;
      man("soldier", x, 39.85, { row: 0, slot: j });
      man("soldier", x, 37.27, { row: 1, slot: j });
      man("soldier", x, 28.74, { row: 2, slot: j, yaw: pi });
    }
    for (const sign of [-1, 1]) for (let j = 0; j < 3; j++)
      man("soldier", sign * 6.05, 30.89 + 2.19 * j, { side: sign, slot: j, yaw: sign * pi * 0.5 });
    man("officer", -1.65, 33.16);
    man("flag", 1.36, 33.08);
  }
  function infantry() {
    for (let row = 0; row < 2; row++) for (let j = 0; j < 7; j++) {
      man("soldier", (j - 3) * 2.52, 35.82 - row * 2.87, { row, slot: j });
    }
    man("flag", 10.08, 32.95, { row: 1 });
    man("officer", -10.08, 32.95, { row: 1 });
  }
  const offGrid = [];
  function apron(x, z, radius = 1.05) {
    const where = grid.nearest(...world(x, z), radius, (i) => {
      const [a, b] = local(grid.x(i), grid.z(i));
      return grid.y[i] < 0.85 && b > 18.6 && b < 32.5 && !(Math.abs(Math.abs(a) - 6.5) < 3.7 && b > 26.7) && offGrid.every((p) => Math.hypot(a - p[0], b - p[1]) > 2.21);
    });
    const xy = local(grid.x(where), grid.z(where));
    offGrid.push(xy);
    return xy;
  }
  const targets = [];
  function streets() {
    const front = site ? site.radius - 3.4 : 26.62;
    const first = apron(-1.55, front, 0.85), second = apron(12.48, front + 2.54, 0.86);
    for (const [x, z] of [first, second]) targets.push([x, grid.surface(...world(x, z)) + 0.06, z]);
    const spots = [
      [first[0] + 1.25, first[1] + 2.13],
      [second[0] - 2.2, second[1] + 0.51],
      [-1.5, 31.6],
      [1.73, 31.1],
      [-11.42, 28.51],
      [-14.18, 25.77],
      [-10.54, 25.33],
      [14.96, 26.32]
    ];
    for (const [i, [x, z]] of spots.entries()) man("soldier", ...apron(x, z), { slot: i });
    man("officer", ...apron(-12.21, 31.12));
    man("flag", ...apron(-15.13, 29));
    for (const a of posts.slice(0, 6)) {
      const [x, z] = local(...a.home);
      if (offGrid.some(([u, v]) => Math.hypot(x - u, z - v) < 2.3)) continue;
      if (z > 24 && Math.abs(Math.abs(x) - 6.5) < 4.3) continue;
      offGrid.push([x, z]);
      man("soldier", x, z, { inside: true });
    }
  }
  if (rush) square();
  else if (line) infantry();
  else streets();
  if (site && (rush || line)) {
    let allowance = 9;
    for (const a of actors) {
      const dx = rush ? a.x * (a.side ? 0.34 : 0.19) : a.x * 0.23;
      const dz = rush ? a.row === 0 ? 3.08 : a.row === 1 ? 2.34 : a.row === 2 ? -0.61 : a.side ? 0.35 : 1.01 : a.row === 0 ? 5.72 : a.row === 1 ? 4 : 1.2;
      const x = a.x - dx, z = a.z - dz;
      let length = 0;
      for (let d = 0.3; d < Math.min(9, z - site.radius + 5); d += 0.3) {
        const spot = grid.id(...world(x, z - d));
        if (grid.clear[spot] < grid.K * 1.26 || grid.y[spot] > 0.8) break;
        length = d;
      }
      allowance = Math.min(allowance, length);
    }
    for (const a of actors) a.march = allowance;
  }
  const enemy = rush || line ? WatchAssault(T, { nation, kind }) : WatchBarrage(T, { kind, nation, home, targets });
  root.add(enemy.root);
  function soil(x, z, start, n) {
    const part = new T.Group();
    root.add(part);
    const material = new T.MeshLambertMaterial({ color: 11573875, transparent: true, depthWrite: false });
    const stone = new T.MeshLambertMaterial({ color: 7557687 });
    const shape = new T.IcosahedronGeometry(1, 0);
    for (let i = 0; i < 8; i++) part.add(new T.Mesh(shape, i < 4 ? material : stone));
    part.position.set(x, 0, z);
    bursts.push((t) => {
      const age = t - start;
      part.visible = age >= 0 && age < 0.84;
      if (!part.visible) return;
      material.opacity = 0.6 * (1 - ease(age / 0.84));
      part.children.forEach((m, i) => {
        const a = i * 2.4 + n, b = i < 4;
        const lift = b ? age * (1.5 + i * 0.23) + 0.14 : age * (4.8 + i * 0.69 - 16 * age);
        const r = b ? 0.18 + age * (0.53 + i * 0.14) : 0.09;
        m.visible = lift >= 0;
        m.position.set(age * Math.cos(a) * 2.03, lift, age * Math.sin(a) * 1.44);
        m.scale.set(r, r * (b ? 1.49 : 1), r);
      });
    });
  }
  if (line) {
    for (let i = 0; i < 8; i++) soil(-9.3 + 2.69 * i, 37.8 + Math.sin(i) * 1.58, 4.51 + 0.058 * i, i);
    for (let i = 0; i < 7; i++) soil(-8.53 + 2.87 * i, 51.21 + Math.sin(i) * 1.22, 6.57 + 0.053 * i, i);
    for (let i = 0; i < 4; i++) soil(-6.9 + 3.4 * i, 37.42, 8.96 + 0.056 * i, i);
  } else if (rush) {
    for (let i = 0; i < 6; i++) soil(-7.65 + 3.14 * i, 44.5 + 0.68 * Math.sin(i), 4.79 + 0.031 * i, i);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) soil(s * 10.66, 31.3 + i * 2.46, 6.08 + 0.05 * i, i);
  }
  function update(t) {
    enemy.update(t);
    for (const event of bursts) event(t);
    for (const actor of actors) {
      const { i, role, slot: j, row, side } = actor;
      const soldier = role === "soldier", leader = role === "officer";
      let x = actor.x, z = actor.z, yaw = actor.yaw || 0;
      let ready = 0, aim = 0, brace = 0, cover = 0, fall = 0, kneel = 0, walk = 0, travel = 0;
      let hit = -1, fire = -1;
      if (rush) {
        const start = 0.12 + i % 4 * 0.08, arrive = side ? 2.29 : row === 2 ? 1.85 : 2.46;
        const k = ramp(t, start, arrive);
        const dx = actor.x * (side ? 0.34 : 0.19), dz = row === 0 ? 3.08 : row === 1 ? 2.34 : row === 2 ? -0.61 : side ? 0.35 : 1.01;
        const march = actor.march || 0;
        x -= dx * (1 - k);
        z -= dz * (1 - k) + march * (1 - ramp(t, 0, 1.97));
        yaw *= ramp(t, 0.49, 2.03);
        travel = k * Math.hypot(dx, dz) + march * ramp(t, 0, 1.97);
        walk = Math.min(1, travel / (k || 1) * k * (1 - k) * 1.25);
        ready = ramp(t, 1.58, 2.88);
        brace = soldier ? pulse(t, 1.97, 3.19, 8.21, 9.9) : 0;
        kneel = row === 0 || side || row === 2 ? pulse(t, 1.89, 2.97, 8.63, 9.79) : 0;
        const shot = side ? 5.95 + 0.055 * j + (side > 0 ? 0.12 : 0) : row === 1 ? 4.65 + 0.039 * j : Infinity;
        if (Number.isFinite(shot)) {
          aim = pulse(t, shot - 0.8, shot - 0.09, shot + 0.16, shot + 0.66);
          if (t >= shot) fire = t - shot;
        }
        if (leader) {
          aim = Math.max(pulse(t, 1.03, 1.47, 2.26, 2.7), pulse(t, 3.53, 4.35, 4.86, 5.59));
          yaw = (ramp(t, 4.88, 5.8) - ramp(t, 7.12, 8.52)) * 1.28;
        }
        if (side && j === 2) {
          const impact = 6.12 + (side > 0 ? 0.26 : 0);
          if (t >= impact) hit = t - impact;
        }
      } else if (line) {
        const dt = t - 0.042 * (i % 5);
        const k = ramp(dt, 0, 2.73);
        const dx = x * 0.23, dz = (row === 0 ? 5.72 : row === 1 ? 4 : 1.2) + (actor.march || 0);
        x -= dx * (1 - k);
        z -= dz * (1 - k);
        travel = Math.hypot(dx, dz) * k;
        walk = (soldier ? 1 : 0.53) * pulse(dt, 0.03, 0.6, 2.07, 2.73);
        yaw = Math.atan2(dx, dz) * (1 - ramp(dt, 1.88, 2.78));
        ready = ramp(dt, 1.84, 3.22);
        kneel = row === 0 ? pulse(dt, 2.29, 3.31, 9.36, 10.57) : 0;
        if (soldier) {
          const shot = 6.25 + j * 0.041 + row * 0.18;
          aim = pulse(t, shot - 1.01, shot - 0.13, shot + 0.22, shot + 0.86);
          if (t >= shot) fire = t - shot;
          const impact = row === 0 && j === 2 ? 4.66 : row === 1 && j === 5 ? 4.91 : row === 0 && j === 4 ? 9.11 : row === 1 && j === 0 ? 4.82 : Infinity;
          if (t >= impact) {
            hit = t - impact;
            if (row === 0 && j === 2 || row === 1 && j === 5) {
              fall = ease(hit / 0.89);
              aim = 0;
              fire = -1;
            }
          }
          if (row === 1 && j === 2) cover = pulse(t, 4.69, 4.96, 5.13, 5.61);
        } else if (leader) {
          yaw = 0.37 * pulse(t, 3.22, 4.54, 6.53, 7.32);
          aim = pulse(t, 5.18, 5.81, 6.48, 7.21);
        }
      } else {
        const blast1 = 3.45 + 0.025 * Math.hypot(x - targets[0][0], z - targets[0][2]);
        const blast2 = 4.35 + 0.024 * Math.hypot(x - targets[1][0], z - targets[1][2]);
        const alarm = actor.inside ? blast1 : 2.61 + 0.07 * (i % 5);
        const shelter = pulse(t, alarm, alarm + 0.61, counter ? 7.91 : 9.24, counter ? 9.33 : 10.63);
        cover = shelter * (leader && counter ? 1 - 0.8 * pulse(t, 5.15, 5.99, 7.45, 8.16) : 1);
        if (leader && counter) aim = pulse(t, 5.27, 6.12, 7.34, 8.11);
        const impact = !counter && t >= 8.16 && Math.abs(x) < 9 ? 8.16 : x > 6 ? blast2 : blast1;
        if (t >= impact && !actor.inside && Math.abs(x) < 13.5) hit = t - impact;
        if (j === 0 && t >= blast1) {
          fall = ease((t - blast1) / 0.94);
          hit = t - blast1;
        }
        yaw = actor.inside ? 0.18 : actor.x * 0.018;
      }
      actor.root.position.set(x, grid.surface(...world(x, z)), z);
      actor.root.rotation.y = yaw;
      actor.update({ time: t, dt: 0, walk, travel: travel / actor.scale, ready, aim, kneel, fire, hit, fall, cover, brace, blast: !line && !rush });
    }
  }
  return { root, update };
};
