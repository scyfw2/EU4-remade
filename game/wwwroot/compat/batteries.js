"use strict";
window.GloryShot = /* @__PURE__ */ (() => {
  const cap = (t) => Math.max(0, Math.min(1, t));
  const ease = (t) => {
    t = cap(t);
    return t * t * (3 - 2 * t);
  };
  const mix = (a, b, k) => a + (b - a) * k;
  function prepare(plans, st, speed, impact) {
    var _a, _b;
    for (const p of plans) {
      const { unit, target, segments, delay, firstShot } = p;
      if (unit.category !== "artillery" || st.cells[unit.cell].sea || !p.aim || !(segments == null ? void 0 : segments.length)) continue;
      const type = unit.profile.split(".").at(-2);
      if (!["light_artillery", "heavy_artillery", "siege_artillery"].includes(type)) continue;
      const site = st.cells[target.cell], siege = type === "siege_artillery";
      const fort = target.category === "fort", work = !!site.installationKind;
      const street = !!p.cityEntry;
      const wall = !street && (fort || work || ["city", "stable", "industry", "port"].includes(site.buildingKind));
      let near = false;
      for (let d = 0; d < 6; d++) if (Ew4Battlefield.neighbor(unit.cell, d, st.width, st.height) === target.cell) near = true;
      const close = !siege && near && !wall && !site.sea && target.layer !== "air" && ["infantry", "cavalry", "artillery"].includes(target.category) && !target.profile.includes(".armored_car.");
      const kind = street ? "canister" : siege ? "shell" : close ? "canister" : "round";
      const enemy = plans[0];
      const away = p !== enemy && enemy.unit.category === "infantry" ? (_b = (_a = enemy.assault) == null ? void 0 : _a.duration) != null ? _b : enemy.delay + enemy.segments.at(-1).end : 0;
      const hold = firstShot + 476 / speed;
      const reloadWait = away ? Math.max(0, away + 55 / speed - delay - hold) : 0;
      const total = segments.at(-1).end;
      const end = Math.max(impact + 1300 / speed, delay + total + reloadWait + (kind === "shell" ? (total - hold) * 0.22 : 0));
      p.gunfire = {
        kind,
        near,
        wall,
        work,
        fort,
        street,
        sea: !!site.sea,
        targetId: target.id,
        cell: target.cell,
        incoming: !!(enemy.charge && enemy.targetId === unit.id),
        light: type === "light_artillery",
        hold,
        reloadWait,
        end
      };
    }
  }
  function drillTime(fire, time) {
    const t = time - fire.started - (fire.delay || 0), g = fire.gunfire;
    if (!g || t <= g.hold) return t;
    return g.hold + Math.max(0, t - g.hold - g.reloadWait) / (g.kind === "shell" ? 1.22 : 1);
  }
  function recoil(g, t) {
    if (t <= 0) return 0;
    if (g.kind === "shell") {
      const kick = 1 - (1 - cap(t / 80)) ** 3;
      return kick * (1 - 0.17 * ease((t - 79) / 97) + 0.055 * ease((t - 176) / 64)) * (1 - ease((t - 248) / 573));
    }
    return ease(t / 65) * (1 - ease((t - 90) / 426));
  }
  function create(T, scene, height, discard) {
    let group, haze, shot, rubble, glow;
    const point = new T.Object3D(), tint = new T.Color();
    const ray = new T.Raycaster();
    function batch(name, geometry, n) {
      const mesh = new T.InstancedMesh(geometry, new T.MeshLambertMaterial(), n);
      mesh.name = name;
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      group.add(mesh);
      return mesh;
    }
    function init() {
      group = new T.Group();
      group.name = "battery-fire";
      scene.add(group);
      haze = GloryLoss.haze(T, group, 204);
      shot = batch("iron shot", new T.SphereGeometry(1, 10, 7), 64);
      rubble = batch("splinters", new T.OctahedronGeometry(1), 96);
    }
    function stamp(mesh, x, y, z, r, color, spin = 0) {
      if (mesh.count >= mesh.instanceMatrix.count || r <= 0) return;
      point.position.set(x, y, z);
      point.rotation.set(spin * 0.78, spin, spin * 0.54);
      point.scale.set(r * (spin ? 1.66 : 1), r, r * (spin ? 0.73 : 1));
      point.updateMatrix();
      mesh.setMatrixAt(mesh.count, point.matrix);
      mesh.setColorAt(mesh.count++, tint.setHex(color));
    }
    function track(g, fire, gun) {
      var _a, _b, _c, _d, _e, _f, _g;
      const board = (_a = window.Glory3D) == null ? void 0 : _a.scene;
      const lead = g.incoming && ((_b = board == null ? void 0 : board.cavalry.models.get(g.targetId)) == null ? void 0 : _b.position);
      const aim = lead ? { x: lead.x, y: lead.z } : fire.aim;
      const x = gun.position.x, z = gun.position.z, y = gun.position.y;
      const yaw = Math.atan2(aim.y - z, aim.x - x), c = Math.cos(yaw), s = Math.sin(yaw);
      const { bore, scale } = gun.userData, k = scale * gun.scale.x;
      const mortar = g.kind === "shell";
      const [u, h] = mortar ? gun.userData.muzzles[0].map((a) => a / scale) : bore.exit;
      const reach = u * k + (gun.userData.rollback || 0) * gun.scale.x;
      const start = { x: x + reach * c, y: y + h * k, z: z + reach * s };
      const base = { x: start.x - u * k * c, y, z: start.z - u * k * s };
      const end = { x: aim.x, y: g.sea ? 4.1 : height(aim.x, aim.y) + 3.26, z: aim.y };
      if (g.wall) {
        const model = g.fort ? (_c = board == null ? void 0 : board.keeps) == null ? void 0 : _c.get(g.targetId) : g.work ? (_f = (_e = (_d = board == null ? void 0 : board.fieldDrill) == null ? void 0 : _d.posts) == null ? void 0 : _e.get(g.cell)) == null ? void 0 : _f.group : (_g = board == null ? void 0 : board.plot(g.cell)) == null ? void 0 : _g.mesh;
        if (model == null ? void 0 : model.visible) {
          const center = model.position;
          const high = g.work ? 1.54 : g.fort ? 6.2 : 4.3;
          const origin = new T.Vector3(start.x, center.y + high, start.z);
          const delta = new T.Vector3(center.x - origin.x, 0, center.z - origin.z);
          ray.far = delta.length() + 3;
          delta.normalize();
          model.updateWorldMatrix(true, true);
          const walls = [];
          model.traverseVisible((part) => {
            if (part.isMesh) walls.push(part);
          });
          let face;
          for (const k2 of g.work || g.fort ? [0] : mortar ? [0, -5, 5, -9, 9, -14, 14] : [0, -6, 6, -10, 10]) {
            origin.x = start.x - delta.z * k2;
            origin.z = start.z + delta.x * k2;
            ray.set(origin, delta);
            const hit = ray.intersectObjects(walls, false).find((h2) => h2.face && Math.abs(h2.face.normal.y) < 0.84);
            if (hit && (!face || hit.distance < face.distance)) face = hit;
          }
          if (face) Object.assign(end, { x: face.point.x - delta.x, y: face.point.y, z: face.point.z - delta.z });
          if (mortar && !g.work && !g.fort && (!face || Math.hypot(end.x - center.x, end.z - center.z) < 12)) {
            const edge = Math.min(18, (ray.far - 3) * 0.72);
            Object.assign(end, { x: center.x - delta.x * edge, y: origin.y, z: center.z - delta.z * edge });
          }
        }
      }
      const dx = end.x - start.x, dz = end.z - start.z, span = Math.hypot(dx, dz);
      let bounce;
      if (g.kind === "round" && !g.near && !g.wall && !g.sea) {
        for (const f of [0.66, 0.72, 0.59, 0.78, 0.54]) {
          const bx = start.x + dx * f, bz = start.z + dz * f, ground = height(bx, bz);
          if (ground < 2.9) continue;
          bounce = { x: bx, z: bz, y: ground + 0.69, f };
          break;
        }
      }
      function arc(a, b, peak2) {
        for (let i = 1; i < 10; i++) {
          const f = i / 10, floor = height(mix(a.x, b.x, f), mix(a.z, b.z, f)) + 0.68;
          peak2 = Math.max(peak2, (floor - mix(a.y, b.y, f)) / (4 * f * (1 - f)));
        }
        return peak2;
      }
      const peak = arc(start, bounce || end, g.kind === "shell" ? Math.max(8, span * 0.21) : span * 0.032);
      const jump = bounce && arc(bounce, end, 2.25);
      return { start, end, bounce, peak, jump, c, s, span, base };
    }
    function detonate(line, t, k, impact) {
      if (t < 0 || t > 1.08) return;
      if (!glow) {
        glow = GloryLoss.haze(T, group, 160);
        glow.mesh.name = "mortar sparks";
        glow.mesh.count = 0;
        glow.mesh.material.blending = T.AdditiveBlending;
        glow.mesh.renderOrder = 5;
      }
      const p = impact ? line.end : line.start, side = impact ? -1 : 1;
      const c = line.c * side, s = line.s * side;
      const plume = impact ? 1.22 : k;
      const flash2 = 1 - ease((t - 0.045) / (impact ? 0.255 : 0.158));
      if (flash2 > 0) {
        const reach = plume * (0.48 + 0.52 * ease(t / 0.084));
        for (let i = 0; i < 9; i++) {
          const a = reach * (1 + i * (impact ? 0.88 : 1.52));
          const v = reach * Math.sin(2.4 * i) * i * (impact ? 0.89 : 0.37);
          const rise = impact ? 1.2 + 0.69 * a + 3.4 * Math.sin(i) : 0.82 * a;
          const x = p.x + c * a - s * v, y = p.y + rise, z = p.z + s * a + c * v;
          const r = plume * (6.8 - 0.42 * i) * (0.26 + 0.74 * flash2);
          haze.puff(x, y, z, r, r * 1.1, i, i < 3 ? 16764788 : 15820829, 0.86 * flash2);
          glow.puff(x, y, z, r * 0.71, r * 0.78, i, i < 4 ? 16772271 : 16742946, flash2 * (0.96 - 0.075 * i));
        }
        glow.puff(p.x + c * 3, p.y + 2, p.z + s * 3, 17 * plume, 15 * plume, 0, 16747059, 0.29 * flash2);
      }
      for (let i = 0; i < (impact ? 21 : 12); i++) {
        const f = t - i % 6 * 0.011, life = (impact ? 0.42 : 0.24) + 0.015 * (i % 7);
        if (f <= 0 || f >= life) continue;
        const spread = Math.sin(i * 2.4), speed = plume * (20 + i * 13 % 31);
        for (let j = 0; j < 3; j++) {
          const dt = Math.max(0, f - 0.013 * j), a = dt * speed, v = a * spread * (impact ? 0.88 : 0.46);
          const up = dt * (plume * (26 + i % 8 * 3) - 53 * dt);
          const r = plume * (0.73 - j * 0.12);
          glow.puff(p.x + c * a - s * v, p.y + up, p.z + s * a + c * v, r, r, 0, j ? 16741908 : 16764784, (1 - ease(f / life)) * (1 - j * 0.22));
        }
      }
      const ground = impact ? p : line.base;
      for (let i = 0; i < 16; i++) {
        const f = (t - 0.024 - 0.013 * (i % 8)) / (impact ? 0.78 : 0.94);
        if (f <= 0 || f >= 1) continue;
        const u = Math.sqrt(f), roll = i * 2.4 + f * 3.4;
        const skirt = i < 6;
        const q = skirt ? ground : p;
        const a = plume * (skirt ? impact ? 13 * u : 2 - 5 * u : 2 + u * (10 + i % 6) + 2 * Math.cos(roll));
        const v = plume * (skirt ? (i % 2 ? -1 : 1) * (5 + u * (9 + i)) : Math.sin(roll) * (2 + 7 * u));
        const up = skirt ? 1 + 3 * f : impact ? 4 + f * (12 + i % 5) : 0.74 * a + f * 8;
        const r = plume * (skirt ? 2 + u * 4.3 : 2.7 + u * 6.4);
        const color = skirt ? 12953217 : impact ? i % 2 ? 8546641 : 4931642 : i % 2 ? 15000021 : 11051418;
        const alpha = ease(f / 0.11) * (1 - ease((f - 0.12) / 0.76)) * (skirt ? 0.55 : impact ? 0.46 : 0.64);
        haze.puff(q.x + c * a - s * v, q.y + up, q.z + s * a + c * v, r * 1.21, r * (skirt ? 0.61 : 1), roll, color, alpha);
      }
    }
    function flash(line, g, t, k) {
      const { start: p, c, s } = line;
      if (g.kind === "shell") return detonate(line, t, k, false);
      const radius = k * (g.light ? 0.87 : 1.09);
      const flash2 = 1 - ease(t / 0.104);
      for (let j = 0; j < 5 && flash2; j++) {
        const a = radius * (0.66 + j * 1.21), r = radius * (3.57 - j * 0.47) * flash2;
        haze.puff(p.x + c * a, p.y + a * 0.12, p.z + s * a, r, r, 0, j < 3 ? 16773035 : 16746029, 0.97 * flash2);
      }
      for (let j = 0; j < 11; j++) {
        const f = (t - j * 8e-3) / (g.kind === "canister" ? 0.66 : 0.81);
        if (f < 0 || f >= 1) continue;
        const a = radius * (1.2 + (0.54 + 0.055 * j) * 10 * Math.sqrt(f));
        const side = radius * Math.sin(j * 7.46) * (1 + 5 * f);
        const r = radius * (1.2 + 3.76 * Math.sqrt(f));
        haze.puff(
          p.x + c * a - s * side,
          p.y + f * (6 + 0.32 * j) + 0.82 * Math.cos(j * 2),
          p.z + s * a + c * side,
          r * 1.18,
          r,
          0.23 * j + f,
          j % 2 ? 15526625 : 13027007,
          0.67 * (1 - ease(f))
        );
      }
    }
    function strike(p, age, power, g, salt = 0) {
      if (age < 0 || age >= 1.27) return;
      const small = g.kind === "canister", wall = g.wall, { c, s } = g.trace;
      const siege = g.kind === "shell" && wall;
      const life = small ? 0.58 : siege ? 0.92 : wall ? 1.23 : 0.83;
      const push = wall ? -1 : 1;
      for (let i = 0; i < (small ? 4 : 15); i++) {
        const t = (age - i * 7e-3) / life;
        if (t < 0 || t >= 1) continue;
        const a = salt + i * 2.4, d = power * (0.45 + Math.sqrt(t) * (1.9 + i * 0.24));
        const advance = push * d * (1.28 + 0.68 * Math.cos(a)), side = d * Math.sin(a);
        const r = power * (1.28 + 6.55 * Math.sqrt(t));
        const color = g.sea ? 12773099 : wall ? i % 2 ? 6575430 : 14272685 : i % 2 ? 8346943 : 15122572;
        const rise = power * (1 - Math.exp(-6 * t)) * (small ? 4 + i * 0.53 : 5 + i * 0.59);
        haze.puff(p.x + c * advance - s * side, p.y + rise, p.z + s * advance + c * side, r, r * (small ? 1.56 : 1.14), a + t, color, 0.84 * (1 - ease(t)));
      }
      if (g.sea) return;
      for (let i = 0; i < (small ? 3 : siege ? 44 : wall ? 31 : 14); i++) {
        const t = age - 3e-3 * i;
        if (t < 0 || t > 0.95) continue;
        const a = salt + i * 2.4, v = power * (6 + i % 11);
        const advance = push * (2 + v * t * ((siege ? 1.64 : 1.22) + 0.73 * Math.cos(a))), side = v * t * Math.sin(a) * (siege ? 1.49 : 1);
        const x = p.x + c * advance - s * side, z = p.z + s * advance + c * side;
        const y = p.y + t * (power * ((siege ? 16 : 13) + i % 15) - (siege ? 41 : 32) * t);
        if (y < height(x, z)) continue;
        const color = wall ? [7295298, 13023131, 8797220][i % 3] : 6177061;
        const size = small ? 0.38 + i * 0.12 : (siege ? 0.54 : 0.42) + i % 5 * 0.153;
        stamp(rubble, x, y, z, size * power * (1 - ease((t - 0.54) / 0.41)), color, a + t * 7);
      }
    }
    function draw(fire, gun, t) {
      var _a;
      const g = fire.gunfire, line = (_a = g.trace) != null ? _a : g.trace = track(g, fire, gun);
      const { start: p, end, bounce, peak, jump, c, s, span } = line;
      const flight = Math.max(0.055, (fire.impact - fire.shot) * fire.speed * 1e-3);
      flash(line, g, t, gun.scale.x);
      if (g.kind === "canister") {
        const count = g.light ? 15 : 21;
        const spread = g.street ? Math.min(10, Math.max(6, span * 0.74)) : Math.min(34, Math.max(24, span * 0.74));
        for (let i = 0; i < count; i++) {
          const q = i / (count - 1) - 0.5, side = q * spread;
          const depth = span * (0.71 + 0.44 * (i * 7 % 11) / 10);
          const x = p.x + c * depth - s * side, z = p.z + s * depth + c * side;
          const y = height(x, z) + (i % 3 === 1 ? 2.9 : 0.17);
          const at = flight + (i % 3 === 1 ? 0 : Math.min(0.085, flight * 0.22) * Math.sin(i * 3.77));
          const u = t / at;
          if (u < 1) stamp(shot, mix(p.x, x, u), mix(p.y, y, u) + (peak + i % 5 * 0.47) * 4 * u * (1 - u), mix(p.z, z, u), 0.4, 3681569);
          if (i % 3 !== 1) strike({ x, y, z }, t - at, g.street ? 0.42 : span < 15 ? 0.74 : 1, g, i);
        }
        return;
      }
      const f = t / flight;
      if (bounce) strike(bounce, t - flight * bounce.f, 0.86, g);
      if (f < 1) {
        const after = bounce && f > bounce.f;
        const a = after ? bounce : p, b = after || !bounce ? end : bounce;
        const u = after ? (f - bounce.f) / (1 - bounce.f) : bounce ? f / bounce.f : f;
        const r = g.kind === "shell" ? 1.48 : 0.95;
        for (let i = 0; i < 7; i++) {
          const v = u - i * 0.019;
          if (v < 0) break;
          const x = mix(a.x, b.x, v), z = mix(a.z, b.z, v), y = mix(a.y, b.y, v) + (after ? jump : peak) * 4 * v * (1 - v);
          if (!i) stamp(shot, x, y, z, r, 3484967);
          else haze.puff(x, y, z, r, r, 0, 15719868, 0.41 * (1 - i / 7));
        }
      } else {
        const age = t - flight;
        if (g.kind === "shell") detonate(line, age, 1, true);
        strike(end, age, g.kind === "shell" ? 1.31 : 1, g);
      }
    }
    function clear() {
      if (!group) return false;
      for (const item of [haze.mesh, shot, rubble]) item.dispose();
      glow == null ? void 0 : glow.mesh.dispose();
      discard(group);
      group = haze = shot = rubble = glow = null;
      return true;
    }
    function sync(time, combat, models, skip) {
      let active = false;
      if (!skip) for (const [id, fire] of combat || []) {
        if (!fire.gunfire) continue;
        const gun = models.get(id);
        if (!gun) continue;
        const t = (time - fire.started - fire.shot) * fire.speed * 1e-3;
        if (t < 0 || (time - fire.started - fire.impact) * fire.speed > 1300) continue;
        if (!group) init();
        if (!active) {
          haze.mesh.count = shot.count = rubble.count = 0;
          if (glow) glow.mesh.count = 0;
        }
        draw(fire, gun, t);
        active = true;
      }
      if (!active) return clear();
      for (const mesh of [haze.mesh, shot, rubble, glow == null ? void 0 : glow.mesh]) {
        if (!mesh) continue;
        mesh.visible = !!mesh.count;
        if (mesh.visible) {
          mesh.instanceMatrix.needsUpdate = true;
          mesh.instanceColor.needsUpdate = true;
        }
      }
      return true;
    }
    return { sync, clear };
  }
  return { prepare, create, recoil, drillTime };
})();
;
"use strict";
window.GloryBatteries = (() => {
  const clamp = (t) => Math.max(0, Math.min(1, t));
  const smooth = (t) => t * t * (3 - 2 * t);
  const ease = (t) => smooth(clamp(t));
  const B = Ew4Battlefield;
  const angleDelta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  function course(m, width, time, initial) {
    var _a, _b, _c, _d;
    const n = m.path.length - 1;
    if (n < 1) return initial;
    const p = (_a = m.travelProgress) != null ? _a : clamp((time - m.started) / (m.stepMs * n)) * n;
    const probe = (_b = m.courseProbe) != null ? _b : m.courseProbe = { path: m.path, started: 0, stepMs: 1 };
    const a = B.pose(probe, width, p - 0.45), b = B.pose(probe, width, p + 0.45);
    const angle = -Math.atan2(b.y - a.y, b.x - a.x);
    const desired = ((_c = m.courseAngle) != null ? _c : initial) + angleDelta((_d = m.courseAngle) != null ? _d : initial, angle);
    m.courseAngle = desired;
    const blend = smooth(clamp((time - m.started) / m.stepMs / Math.min(0.31, n * 0.24)));
    return initial + (desired - initial) * blend;
  }
  function march(model, m, pose, heading, time, step, street) {
    var _a, _b;
    const d = model.userData;
    let walk = d.march;
    if (!walk || walk.motion !== m) {
      walk = d.march = {
        motion: m,
        from: heading,
        x: pose.x,
        z: pose.z,
        heading,
        stride: 0,
        turn: 0,
        weight: 0,
        item: (_a = d.team) == null ? void 0 : _a.item,
        tick: (_b = d.team) == null ? void 0 : _b.tick
      };
    }
    const dx = pose.x - walk.x, dz = pose.z - walk.z;
    const turn = angleDelta(walk.heading, heading);
    const axis = walk.heading + 0.5 * turn;
    const distance = (street ? dx * Math.cos(axis) - dz * Math.sin(axis) : Math.hypot(dx, dz)) / pose.scale;
    if (street) {
      walk.street = street;
      walk.launcher = !!d.salvo;
    }
    if (step != null) walk.weight = step;
    else {
      const t = Math.max(0, (time - m.started) / m.stepMs), n = m.path.length - 1;
      walk.weight = smooth(clamp(t / 0.18)) * smooth(clamp((n - t) / 0.18));
    }
    walk.delta = distance;
    walk.angle = turn;
    walk.turn += turn;
    walk.stride += distance / d.scale;
    walk.heading += turn;
    walk.x = pose.x;
    walk.z = pose.z;
    return walk;
  }
  function streetBore(model, street, weight, fire, age) {
    const { bore, carriage, bed } = model.userData;
    if (!bore) return;
    const tilt = (carriage == null ? void 0 : carriage.rotation.z) || 0, rest = bore.angle + tilt;
    const carry = rest + ((bed ? 0.42 : 0.09) - rest) * weight;
    const halt = street.entryPass ? 0 : ease((street.progress - 0.72) / 0.28);
    const aim = fire ? 1 - ease((age - 175) / 546) : halt;
    const settle = fire ? ease((age + 1060) / 797) : 0;
    const kick = fire ? ease(age / 84) * (1 - ease((age - 90) / 296)) : 0;
    const pitch = carry + (0.039 - 0.127 * settle - carry) * aim + (bed ? 0.094 : 0.062) * kick;
    GloryArtillery.elevate(model, (pitch - rest) / (bore.loadAngle - bore.angle));
  }
  function batchStaff(T, flag) {
    const pieces = [];
    flag.traverse((m) => {
      var _a;
      if (((_a = m.geometry) == null ? void 0 : _a.type) === "CylinderGeometry") pieces.push(m);
    });
    if (pieces.length < 2) return;
    const staff = pieces[0].parent, xyz = [], normal = [], color = [], index = [];
    for (const m of pieces) {
      m.updateMatrix();
      const g2 = m.geometry.applyMatrix4(m.matrix), base = xyz.length / 3;
      for (const i of g2.index.array) index.push(base + i);
      xyz.push(...g2.attributes.position.array);
      normal.push(...g2.attributes.normal.array);
      const { r, g: green, b } = m.material.color;
      for (let i = 0; i < g2.attributes.position.count; i++) color.push(r, green, b);
      m.removeFromParent();
      g2.dispose();
    }
    for (const mat of new Set(pieces.map((m) => m.material))) mat.dispose();
    const g = new T.BufferGeometry();
    g.setIndex(index);
    g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(color, 3));
    staff.add(new T.Mesh(g, new T.MeshPhongMaterial({ vertexColors: true, shininess: 42 })));
  }
  function escort(T, model, column, st, u, ready, time, changed, cover) {
    var _a, _b, _c, _d;
    const weight = column.weight;
    let guard = model.userData.escort;
    if (!weight) {
      if (!(guard == null ? void 0 : guard.root.visible)) return false;
      guard.root.visible = false;
      return true;
    }
    if (!guard) {
      const root2 = new T.Group(), meshes = [];
      root2.name = "battery-escort";
      root2.matrixAutoUpdate = false;
      const nation = (_a = ["gb", "es", "common", "pu", "us", "fr", "ru", "au", "tk"][parseInt(ready, 10) % 10]) != null ? _a : "common";
      const faction = (_b = st.factions) == null ? void 0 : _b.find((f) => f.id === u.owner);
      const actors2 = ["flag", "officer"].map((role, index) => {
        const actor = WatchFoot(T, { role, index, nation, faction });
        root2.add(actor.root);
        return actor;
      });
      batchStaff(T, actors2[0].root);
      root2.traverse((m) => {
        if (m.isMesh) meshes.push(m);
      });
      model.add(root2);
      guard = model.userData.escort = { root: root2, actors: actors2, meshes };
      changed = true;
    }
    const { root, actors } = guard;
    if (changed || !root.visible) {
      root.visible = true;
      model.updateMatrix();
      root.matrix.copy(model.matrix).invert();
      root.matrixWorldNeedsUpdate = true;
      changed = true;
    }
    if (guard.weight !== weight) {
      const fade = weight < 1;
      for (const m of guard.meshes) {
        const mat = m.material;
        if (mat.transparent !== fade) {
          mat.transparent = fade;
          mat.needsUpdate = true;
        }
        mat.opacity = weight;
        mat.depthWrite = !fade;
        m.castShadow = weight > 0.54;
      }
      guard.weight = weight;
      changed = true;
    }
    for (let i = 0; i < actors.length; i++) {
      const actor = actors[i], m = actor.root, p = column.people[i];
      const yaw = p.yaw + Math.PI / 2;
      if (actor.walk !== p.walk || actor.travel !== p.travel || actor.cover !== cover) {
        const ahead = (p.x - m.position.x) * Math.cos(p.yaw) - (p.z - m.position.z) * Math.sin(p.yaw);
        const stride = Math.abs(p.travel - ((_c = actor.travel) != null ? _c : 0)) / p.scale;
        actor.step = p.walk ? ((_d = actor.step) != null ? _d : 0) + (ahead < 0 ? -stride : stride) : 0;
        actor.update({ time: time * 1e-3, walk: p.walk, travel: actor.step, cover });
        actor.cover = cover;
        actor.walk = p.walk;
        actor.travel = p.travel;
        changed = true;
      }
      if (m.position.x !== p.x || m.position.y !== p.y || m.position.z !== p.z || m.rotation.y !== yaw || m.scale.x !== p.scale) {
        m.position.set(p.x, p.y, p.z);
        m.rotation.y = yaw;
        m.scale.setScalar(p.scale);
        changed = true;
      }
    }
    return changed;
  }
  function create(T, scene, plots, height, discard, upgrades, garrison, woods, posts) {
    const models = /* @__PURE__ */ new Map(), footing = /* @__PURE__ */ new Map();
    const shot = GloryShot.create(T, scene, height, discard);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let moving = false;
    function layout(p) {
      let best, score = -Infinity;
      for (const [u, v, priority] of [[0, 1, 6], [1, 0, 3], [-1, 0, 2], [0, -1, 0]]) {
        let value = priority;
        for (const k of [-13, 0, 13]) {
          const h = height(p.x + u * 17 + v * k, p.y + v * 17 - u * k);
          if (h < 3) value -= 14;
          value -= Math.abs(h - 5) * 0.3;
        }
        if (value > score) {
          score = value;
          best = { u, v };
        }
      }
      return best;
    }
    function ground(cell, center, emplacement) {
      const key = cell * 2 + Number(!!emplacement);
      if (!footing.has(key)) {
        const size = emplacement ? 0.78 : 1;
        let best, least = Infinity;
        for (const scale of [size, size - 0.08, size - 0.16]) {
          for (let z = -6; z <= 6; z += 3) for (let x = -6; x <= 6; x += 3) {
            let cost = Math.hypot(x, z) + (size - scale) * 45;
            if (cost >= least) continue;
            for (let j = 0; j < 16; j++) {
              const a = j * Math.PI / 8;
              const h = height(center.x + x + 20 * scale * Math.sin(a), center.y + z + 20 * scale * Math.cos(a));
              if (h < 2.9) cost += 10;
            }
            if (cost < least) {
              best = { dx: x, dz: z, scale };
              least = cost;
            }
          }
        }
        footing.set(key, best);
      }
      return footing.get(key);
    }
    function berth(st, p, motion, slots, pose, branch, unit) {
      const street = !motion && garrison.urban.place(unit.id, pose);
      if (street) return street;
      pose.scale = woods.scaleUnit(unit.id, branch, motion);
      const yard = place(st, p, motion, slots, pose, branch, unit);
      if (!motion) garrison.alignPose(unit.id, pose);
      return yard;
    }
    function place(st, p, motion, slots, pose, branch, unit) {
      var _a, _b;
      const cell = (_a = p.cell) != null ? _a : unit.cell;
      if (motion && cell !== motion.path[0] && cell !== motion.path.at(-1)) return;
      const center = motion ? B.point(cell, st.width) : p;
      const weight = motion ? smooth(clamp(1 - Math.hypot(pose.x - center.x, pose.z - center.y) / 29)) : 1;
      if (!weight) return;
      pose.cover = garrison.cover(unit.id);
      const plot = plots.get(cell);
      const c = st.cells[cell], post = branch && !c.installationKind && ((_b = plot == null ? void 0 : plot.yard) == null ? void 0 : _b[branch]);
      if (post) return garrison.place(post, cell, center, weight, pose, unit);
      if ((plot == null ? void 0 : plot.fieldPost) && !c.installationKind) {
        const field = plot.fieldPost;
        pose.x += (field.x - center.x) * weight;
        pose.z += (field.z - center.y) * weight;
        return;
      }
      if (c.installationKind || !plot) {
        const work = c.installationKind && (posts == null ? void 0 : posts.get(cell));
        if (work) {
          pose.x += (work.x - center.x) * weight;
          pose.z += (work.z - center.y) * weight;
          pose.scale *= 1 + (work.fit - 1) * weight;
        } else {
          const site = ground(cell, center, c.installationKind);
          pose.x += site.dx * weight;
          pose.z += site.dz * weight;
        }
        if (!c.installationKind) woods.berth(cell, weight, slots, unit.id);
        if (plot) slots.set(cell, weight * (1 - 0.91 * upgrades.focus(cell)));
      } else {
        const { u, v } = plot.apron;
        const work = upgrades.focus(cell), offset = (15 + 9 * work) * weight;
        pose.x += u * offset;
        pose.z += v * offset;
        pose.scale += (0.33 - pose.scale) * work * weight;
        slots.set(cell, weight * (1 - 0.82 * work));
      }
    }
    function roadHeight(x, z, w) {
      const h = height(x, z);
      if (!w) return h;
      const neighbors = height(x + 3, z) + height(x - 3, z) + height(x, z + 3) + height(x, z - 3);
      return h + (neighbors * 0.25 - h) * w * 0.78;
    }
    function sync(st, motions, facings, time, combat, deaths, slots = /* @__PURE__ */ new Map(), training, skip = false) {
      var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z, _A, _B, _C, _D, _E, _F, _G, _H, _I, _J, _K, _L;
      const present = /* @__PURE__ */ new Set();
      let salvos, assaults, impacts;
      if (combat == null ? void 0 : combat.size) for (const f of combat.values()) {
        if ((_b = (_a = f.charge) == null ? void 0 : _a.salvo) == null ? void 0 : _b.length) (salvos != null ? salvos : salvos = /* @__PURE__ */ new Map()).set(f.charge.targetId, f);
        if (!reduced.matches) {
          if (((_c = f.assault) == null ? void 0 : _c.guns) && !f.assault.volleyOnly) (assaults != null ? assaults : assaults = /* @__PURE__ */ new Map()).set(f.assault.victimId, f);
          const bomb = ((_d = f.assault) == null ? void 0 : _d.blastCasualty) ? f.assault : ((_e = f.charge) == null ? void 0 : _e.blastCasualty) ? f.charge : null;
          if (bomb || ((_f = f.gunfire) == null ? void 0 : _f.canisterHit)) {
            const id = (_i = (_g = bomb == null ? void 0 : bomb.victimId) != null ? _g : bomb == null ? void 0 : bomb.targetId) != null ? _i : (_h = f.gunfire) == null ? void 0 : _h.targetId;
            (impacts != null ? impacts : impacts = /* @__PURE__ */ new Map()).set(id, { fire: f, bomb });
          }
        }
      }
      let dirty = false;
      moving = false;
      const library = libraries.get("army_artillery");
      if (!library && st.units.some((u) => u.category === "artillery")) battlefield.requestLibrary("army_artillery");
      for (const u of st.units) {
        if (u.category !== "artillery" || u.constructionTurns) continue;
        const motion = motions.get(u.id), p = motion ? B.pose(motion, st.width, time) : B.point(u.cell, st.width);
        if ((_k = st.cells[(_j = p.cell) != null ? _j : u.cell]) == null ? void 0 : _k.sea) continue;
        const profile = visualProfile(u, st), ready = (_l = profile == null ? void 0 : profile.motions) == null ? void 0 : _l.ready;
        const key = u.profile + "/" + u.owner + "/" + ready;
        const death = deaths == null ? void 0 : deaths.get(u.id);
        let model = models.get(u.id);
        if (model && (model.userData.key !== key || model.userData.wreck && !death)) {
          discard(model);
          model = null;
        }
        if (!model) {
          model = GloryArtillery.build(T, u.profile);
          model.userData.key = key;
          model.userData.flip = u.facing === 0 ? -1 : 1;
          models.set(u.id, model);
          scene.add(model);
          dirty = true;
        }
        present.add(u.id);
        const pose = { x: p.x, z: p.y, scale: 1 };
        const cell = (_m = p.cell) != null ? _m : u.cell;
        const yard = berth(st, p, motion, slots, pose, "gun", u);
        const fire = combat == null ? void 0 : combat.get(u.id);
        const street = !death && (yard == null ? void 0 : yard.streetFight) && yard.progress != null ? yard : null;
        const column = !motion && (!fire || pose.pinned) && !death && (yard == null ? void 0 : yard.column);
        const shelter = motion || death || fire && !pose.pinned ? 0 : pose.cover || 0;
        const since = fire ? (time - fire.started - fire.shot) * fire.speed : 0;
        const cover = fire ? shelter * smooth(clamp((since - 54) / 135)) : shelter;
        if (!column && model.userData.escort) {
          discard(model.userData.escort.root);
          delete model.userData.escort;
          dirty = true;
        }
        if (death && ((_n = model.userData.team) == null ? void 0 : _n.bayonet)) GloryGunners.release(model.userData.team);
        if (death && model.userData.recoil != null && (model.userData.team || !library || !ready)) {
          const t = clamp((time - death.started) / death.duration);
          GloryArtillery.wreck(T, model, death, t);
          moving = moving || t < 1;
          dirty = true;
          continue;
        }
        const facing = motion ? p.facing : (_o = facings.get(u.id)) != null ? _o : u.facing === 0 ? -1 : 1;
        const angle = ((_p = st.cells[cell]) == null ? void 0 : _p.installationKind) ? 0 : 0.06;
        const standing = Math.cos(angle) * facing < 0 ? angle + Math.PI : angle;
        const rest = (_q = yard == null ? void 0 : yard.yaw) != null ? _q : yard ? standing + angleDelta(standing, yard.angle - Math.PI / 2) * yard.blend : standing;
        const previous = model.userData.march;
        let yaw = (_r = model.userData.lastYaw) != null ? _r : rest, recoil = 0, walk;
        if (fire == null ? void 0 : fire.aim) {
          const target = -Math.atan2(fire.aim.y - pose.z, fire.aim.x - pose.x);
          if (model.userData.fire !== fire) {
            model.userData.fire = fire;
            model.userData.before = model.rotation.y;
          }
          const t = time - fire.started, from = model.userData.before;
          const arc = Math.atan2(Math.sin(target - from), Math.cos(target - from));
          yaw = from + arc * smooth(clamp(t / Math.max(1, Math.min(320, fire.shot * 0.72))));
          const age = (t - fire.shot) * fire.speed;
          if (fire.gunfire) recoil = GloryShot.recoil(fire.gunfire, age);
          else if (!model.userData.salvo && age > 0 && age < 475) recoil = Math.min(1, age / 63) * (1 - smooth(clamp((age - 63) / 412)));
          moving = moving || age < 475 || recoil > 0;
          model.userData.lastYaw = yaw;
        } else if (motion && motion.path.length > 1) {
          const from = (previous == null ? void 0 : previous.motion) === motion ? previous.from : model.rotation.y;
          let heading = course(motion, st.width, time, from);
          if (yard && cell === motion.path.at(-1)) heading += angleDelta(heading, rest) * yard.blend;
          walk = march(model, motion, pose, heading, time);
          yaw = model.userData.lastYaw = walk.heading;
          moving = true;
        } else if (pose.front && !death) {
          const f = pose.front, from = (_s = f.from) != null ? _s : standing;
          yaw = model.userData.lastYaw = from + angleDelta(from, f.yaw) * f.weight;
        } else if (street) {
          const { entryPass, progress, entryAim } = street;
          let heading = rest;
          if (!entryPass && entryAim) {
            const target = -Math.atan2(entryAim.z - pose.z, entryAim.x - pose.x);
            heading += angleDelta(heading, target) * ease((progress - 0.76) / 0.24);
          }
          const weight = Math.min(street.walk, ease((1 - progress) / (entryPass ? 0.14 : 0.18)));
          walk = march(model, street.route, pose, heading, time, weight, street);
          yaw = model.userData.lastYaw = walk.heading;
          moving = true;
        } else if ((yard == null ? void 0 : yard.walk) > 0 && !death) {
          walk = march(model, yard.route, pose, rest, time, yard.walk);
          yaw = model.userData.lastYaw = walk.heading;
          moving = true;
        } else if (yard && !death) {
          const turn = angleDelta(yaw, rest), dt = Math.max(0, time - ((_t = model.userData.lastTick) != null ? _t : time));
          yaw = Math.abs(turn) < 1e-3 ? rest : yaw + turn * Math.min(1, dt / 85);
          if (yaw !== rest) moving = true;
          model.userData.lastYaw = yaw;
        }
        model.userData.lastTick = time;
        if (!walk) model.userData.march = null;
        if (library && ready) {
          const idle = library.byName.get(ready);
          let item = idle, tick = 0;
          if (fire) {
            battlefield.unitMotions.set(u.id, { action: "ready", playing: false });
            const t = GloryShot.drillTime(fire, time);
            const rack = street && model.userData.salvo && since >= 808 && ((_u = fire.segments) == null ? void 0 : _u[1]);
            const segment = street ? rack || ((_v = fire.segments) == null ? void 0 : _v[0]) : t >= 0 && ((_w = fire.segments) == null ? void 0 : _w.find((s2) => t < s2.end));
            if (segment) {
              item = library.byName.get(segment.name) || idle;
              tick = (t - segment.start) * segment.speed * library.fps / 1e3;
              if (rack) tick = (item.duration - 1) * clamp((since - 808) / 1470);
              else if (street && since > 0) {
                const at = (fire.shot - segment.start) * segment.speed * library.fps / 1e3;
                tick = at + (item.duration - 1 - at) * clamp(since / 808);
              }
            }
          } else if (street) {
            const { progress, entryPass } = street;
            const selected = ((_x = walk.item) == null ? void 0 : _x.name.endsWith("捂耳朵")) ? 1 : (walk.tick || 0) / (idle.duration - 1);
            if (!entryPass) tick = (idle.duration - 1) * (ease((progress - 0.8) / 0.19) + clamp(selected) * (1 - ease(progress / 0.16)));
          } else if (walk) {
            if (((_y = walk.item) == null ? void 0 : _y.name.endsWith("捂耳朵")) && walk.tick === 0) item = walk.item;
            else if (motion && walk.item === idle && time - motion.started < 0.21 * motion.stepMs) tick = walk.tick;
          } else if (!cover && (battlefield.unitMotions.has(u.id) || p.moving)) {
            if (((_z = previous == null ? void 0 : previous.item) == null ? void 0 : _z.name.endsWith("捂耳朵")) && previous.tick === 0 && ((_A = battlefield.motionSelection) == null ? void 0 : _A.id) === u.id && !previous.weight) {
              battlefield.unitMotions.set(u.id, { action: "attack", playing: false });
            }
            const pose2 = battlefield.motionPose(u, profile, library, facing, time, !!p.moving);
            item = pose2.item || idle;
            tick = pose2.tick;
          }
          const shotAge = (fire == null ? void 0 : fire.aim) ? (time - fire.started - fire.shot) * fire.speed : void 0;
          const hit = impacts == null ? void 0 : impacts.get(u.id), shell = hit == null ? void 0 : hit.fire, incoming = salvos == null ? void 0 : salvos.get(u.id);
          const struck = death || walk ? -1 : shell ? (time - shell.started) * shell.speed * 1e-3 - ((_C = (_B = hit.bomb) == null ? void 0 : _B.burst) != null ? _C : shell.impact * shell.speed * 1e-3) : incoming ? (time - incoming.started) * incoming.speed * 1e-3 - incoming.charge.salvo[0] : -1;
          const practice = walk || motion || fire || cover || death || struck >= 0 ? null : training == null ? void 0 : training.pose(u.id);
          if (practice != null) moving = true;
          if (GloryGunners.update(T, model, library, idle, item, tick, model.userData.flip, shotAge, walk, struck, cover, practice, (_D = hit == null ? void 0 : hit.bomb) != null ? _D : !!shell, !!street)) dirty = true;
        }
        const s = pose.scale;
        const g = fire == null ? void 0 : fire.gunfire, heavy = (g == null ? void 0 : g.kind) === "shell";
        const shift = recoil * (street && g ? model.userData.bed ? 3.97 : g.light ? 3.02 : 4.28 : heavy ? 5.08 : g ? g.light ? 1.95 : 2.72 : 1.32);
        const x = pose.x - Math.cos(yaw) * shift * s, z = pose.z + Math.sin(yaw) * shift * s;
        const rollback = ((_E = model.userData.rollback) != null ? _E : 0) - shift;
        model.userData.rollback = shift;
        const lift = GloryArtillery.roll(model, (_F = walk == null ? void 0 : walk.delta) != null ? _F : rollback, (_G = walk == null ? void 0 : walk.angle) != null ? _G : 0, (_H = walk == null ? void 0 : walk.weight) != null ? _H : 0, !!street);
        if (model.userData.team) {
          const crew = model.userData.team.mesh.position;
          crew.y = -lift;
          crew.x = street ? shift : heavy ? shift * 0.76 : 0;
        }
        if (heavy) {
          const age = (time - fire.started - fire.shot) * fire.speed;
          if (age >= 0 && age < 405) {
            const kick = smooth(clamp(age / 86)) * (1 - smooth(clamp((age - 96) / 283)));
            GloryArtillery.elevate(model, -0.151 * kick);
          }
        }
        if (street) {
          streetBore(model, street, (_I = walk == null ? void 0 : walk.weight) != null ? _I : 0, fire, since);
        } else if (g && !heavy) {
          const age = (time - fire.started - fire.shot) * fire.speed;
          if (age < 457) {
            const bore = model.userData.bore;
            const pitch = g.kind === "canister" ? -0.088 : 0.105;
            const level = smooth(clamp((age + 612) / 479)) * (1 - smooth(clamp((age - 113) / 344)));
            GloryArtillery.elevate(model, (pitch - bore.angle) / (bore.loadAngle - bore.angle) * level);
          }
        }
        const groundY = roadHeight(x, z, (_J = walk == null ? void 0 : walk.weight) != null ? _J : 0) - 0.12;
        const y = lift * s + ((yard == null ? void 0 : yard.column) ? yard.y : groundY + (yard ? (yard.y - groundY) * yard.blend : 0));
        const changed = model.position.x !== x || model.position.y !== y || model.position.z !== z || model.rotation.y !== yaw || model.scale.x !== s || model.userData.recoil !== recoil;
        if (changed) {
          model.position.set(x, y, z);
          model.scale.setScalar(s);
          model.rotation.y = yaw;
          model.userData.recoil = recoil;
          dirty = true;
        }
        if (!model.userData.salvo) model.userData.tube.position.x = (model.userData.tube.userData.restX || 0) - recoil * (heavy ? 2.51 : 0.87);
        const stab = !death && !motion ? assaults == null ? void 0 : assaults.get(u.id) : null;
        if (stab || ((_K = model.userData.team) == null ? void 0 : _K.bayonet)) {
          if (GloryGunners.bayonet(T, model, stab, time)) dirty = moving = true;
        }
        if (column && escort(T, model, column, st, u, ready, time, changed, shelter)) dirty = true;
        if (death) {
          const t = clamp((time - death.started) / death.duration);
          GloryArtillery.wreck(T, model, death, t);
          moving = moving || t < 1;
          dirty = true;
        }
      }
      for (const [id, model] of models) if (!present.has(id)) {
        discard(model);
        models.delete(id);
        dirty = true;
      }
      for (const [cell, plot] of plots) {
        const w = (_L = slots.get(cell)) != null ? _L : 0;
        if (w === plot.weight) continue;
        plot.weight = w;
        dirty = true;
        const { mesh, origin, apron } = plot;
        if (plot.yard || plot.fieldPost) {
          mesh.visible = true;
          mesh.position.copy(origin);
          mesh.scale.setScalar(1);
        } else if (st.cells[cell].installationKind) {
          mesh.scale.setScalar(1 - 0.96 * w);
          mesh.visible = w < 0.99;
        } else {
          mesh.visible = true;
          mesh.position.set(origin.x - apron.u * w * 9, origin.y, origin.z - apron.v * w * 9);
          mesh.scale.setScalar(1 - 0.37 * w);
        }
      }
      return shot.sync(time, combat, models, skip) || dirty;
    }
    return { models, layout, ground, berth, sync, clear: shot.clear, get moving() {
      return moving;
    } };
  }
  return { create, course };
})();
