"use strict";
window.GloryGarrisonImpact = function(T, scene, height) {
  const queue = [], ray = new T.Raycaster(), down = new T.Vector3(), origin = new T.Vector3();
  const temp = new T.Object3D(), paint = new T.Color(), position = new T.Vector3(), tip = new T.Vector3();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const point = (st, u) => {
    var _a, _b, _c;
    return (_c = (_b = (_a = window.Glory3D) == null ? void 0 : _a.combatPoint) == null ? void 0 : _b.call(_a, u)) != null ? _c : Ew4Battlefield.point(u.cell, st.width);
  };
  const site = (st, u) => {
    var _a;
    return ["city", "industry", "stable"].includes((_a = st.cells[u == null ? void 0 : u.cell]) == null ? void 0 : _a.buildingKind);
  };
  const cap = (n) => Math.max(0, Math.min(1, n));
  const fade = (n) => (n = cap(n), n * n * (3 - 2 * n));
  let root, cloud, chips, rounds;
  function init() {
    if (root) return;
    root = new T.Group();
    root.name = "garrison impacts";
    scene.add(root);
    cloud = GloryLoss.haze(T, root, 128);
    cloud.mesh.count = 0;
    function batch(name, g, material, capacity) {
      const m = new T.InstancedMesh(g, material, capacity);
      m.name = name;
      m.frustumCulled = false;
      m.count = 0;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      root.add(m);
      return m;
    }
    chips = batch("masonry", new T.OctahedronGeometry(1), new T.MeshLambertMaterial(), 96);
    rounds = batch("round shot", new T.SphereGeometry(1, 10, 7), new T.MeshPhongMaterial({ specular: 12162928, shininess: 18 }), 12);
  }
  function stamp(m, color) {
    if (m.count >= m.instanceMatrix.count) return;
    temp.updateMatrix();
    m.setMatrixAt(m.count, temp.matrix);
    m.setColorAt(m.count++, paint.setHex(color));
  }
  function contact(st, target, source, charge, p = point(st, target)) {
    var _a, _b, _c, _d, _e, _f;
    const board = (_a = window.Glory3D) == null ? void 0 : _a.scene, plot = (_b = board == null ? void 0 : board.plot) == null ? void 0 : _b.call(board, target.cell);
    const q = point(st, source), r = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    const dx = (q.x - p.x) / r, dz = (q.y - p.y) / r;
    if (((_c = board == null ? void 0 : board.garrison) == null ? void 0 : _c.show(target.id)) > 0) {
      return { x: p.x, z: p.y, y: height(p.x, p.y) + (charge ? 0.23 : 1.75), dx, dz, ground: true };
    }
    const m = plot == null ? void 0 : plot.mesh;
    const center = m == null ? void 0 : m.position;
    let x = (_d = center == null ? void 0 : center.x) != null ? _d : p.x, z = (_e = center == null ? void 0 : center.z) != null ? _e : p.y;
    if (!charge && (m == null ? void 0 : m.visible) && m.material.visible && m.scale.x > 0.5) {
      m.updateWorldMatrix(true, false);
      origin.set(x + dx * 33, center.y + 1.13, z + dz * 33);
      down.set(-dx, 0, -dz);
      ray.set(origin, down);
      ray.far = 35;
      const wall = ray.intersectObject(m, false).find((h) => Math.abs(h.face.normal.y) < 0.64);
      if (wall) {
        x = wall.point.x + 0.22 * dx;
        z = wall.point.z + 0.22 * dz;
      } else {
        x += 5 * dx;
        z += 5 * dz;
      }
    } else {
      x += dx * (charge ? 10 : 5);
      z += dz * (charge ? 10 : 5);
    }
    return { x, z, y: Math.max(height(x, z), (_f = center == null ? void 0 : center.y) != null ? _f : 0) + (charge ? 0.23 : 1.07), dx, dz };
  }
  function hit(st, target, source, damage, time, speed) {
    var _a, _b;
    if (!(damage > 0) || !source || !site(st, target) || reduced.matches || target.layer === "air") return;
    const cavalry = source.category === "cavalry" && !((_a = source.profile) == null ? void 0 : _a.includes("guards_cavalry"));
    const heavy = ["artillery", "fort", "naval"].includes(source.category) || ((_b = source.profile) == null ? void 0 : _b.includes("armored_car"));
    const spot = contact(st, target, source, cavalry);
    const { x, y, z, dx, dz } = spot;
    const power = (heavy ? 1 : cavalry ? 0.64 : 0.52) * (0.85 + 0.32 * cap(damage / 65));
    const timber = !spot.ground && st.cells[target.cell].buildingKind === "stable";
    const tints = cavalry || spot.ground ? [7358770, 9990737] : timber ? [8801068, 11832921] : [8547156, 13873031, 8732461];
    let seed = target.cell * 157 + (st.round || 0) * 17 + source.cell;
    const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
    const count = heavy ? 18 : cavalry ? 7 : 5;
    const pieces = Array.from({ length: count }, (_, i) => {
      const side = heavy ? (rand() - 0.5) * 2.2 : (i % 3 - 1) * (cavalry ? 5.4 : 2.93);
      const forward = (2 + rand() * 6) * power, cross = (rand() - 0.5) * 12 * power;
      const vx = forward * dx + cross * dz, vz = forward * dz - cross * dx;
      const size = (0.25 + 0.48 * rand()) * power;
      return {
        x: x + dz * side,
        z: z - dx * side,
        vx,
        vz,
        vy: (6.9 + rand() * 8.6) * power,
        size,
        angle: rand() * 6.28,
        delay: heavy ? 0.087 * rand() : 0.043 * (i % 3),
        tint: tints[i % tints.length]
      };
    });
    const duration = heavy ? 1.46 : 0.81;
    queue.push({ start: time, speed, duration, sample(age) {
      for (const [i, f] of pieces.entries()) {
        const t = age - f.delay;
        if (t < 0) continue;
        const Y = y + t * (f.vy - 15.5 * t), X = f.x + t * f.vx, Z = f.z + t * f.vz;
        if (t < 1.04 && Y > height(X, Z)) {
          temp.position.set(X, Y, Z);
          temp.rotation.set(t * 9, f.angle + t * 7, t * 6);
          const s = f.size * (1 - fade((t - 0.77) / 0.27));
          temp.scale.set(s * (timber ? 2.32 : 1.55), s, s * 0.74);
          stamp(chips, f.tint);
        }
        if (i >= 11) continue;
        const u = t / (duration - 0.11);
        if (u >= 1) continue;
        const rise = heavy && i > 4, travel = (1 - Math.exp(-t * 4)) * 0.38;
        const X0 = f.x + f.vx * travel + t * 1.16, Z0 = f.z + f.vz * travel;
        const h = y + (rise ? 8.9 : 2.3) * power * (1 - Math.exp(-t * 3.2));
        const width = power * (0.72 + 4.7 * Math.sqrt(u));
        cloud.puff(
          X0,
          h,
          Z0,
          width,
          width * (rise ? 1.35 : 0.73),
          f.angle + t * 0.51,
          rise ? 8549479 : i % 2 ? 13941397 : 11046769,
          (rise ? 0.61 : 0.67) * fade(t / 0.07) * (1 - fade(u))
        );
      }
    } });
  }
  function shot(st, unit, target, fire) {
    var _a, _b, _c;
    if (reduced.matches || unit.category !== "artillery" || !(fire == null ? void 0 : fire.aim) || fire.volley) return;
    const board = (_a = window.Glory3D) == null ? void 0 : _a.scene, gun = board == null ? void 0 : board.batteries.models.get(unit.id);
    if (!gun || !((_b = gun.userData.muzzles) == null ? void 0 : _b.length)) return;
    const { salvo, bore, scale, muzzles } = gun.userData, { started, speed } = fire;
    const total = (fire.impact - fire.shot) * speed / 1e3;
    if (!(total > 0.045)) return;
    const q = fire.aim;
    const end = site(st, target) ? contact(st, target, unit, false, q) : { x: q.x, z: q.y, y: height(q.x, q.y) + 1.75 };
    const defender = (_c = board.cavalry) == null ? void 0 : _c.models.get(target.id);
    const n = salvo ? salvo.rounds.length : 1;
    for (let i = 0; i < n; i++) {
      const delay = salvo ? 0.188 + i * 0.2 : 0;
      const duration = total - (salvo ? 0.188 + (n - 1) * 0.2 : 0);
      if (!(duration > 0.04)) continue;
      const start = started + fire.shot + delay * 1e3 / speed;
      const from = new T.Vector3(), to = new T.Vector3(end.x, end.y, end.z);
      let ready = false, lift;
      queue.push({ start, speed, duration, sample(t) {
        var _a2, _b2;
        if (!ready) {
          if (salvo) {
            const a = salvo.angle;
            from.fromArray(salvo.nozzles[i]);
            from.x += 169 * Math.cos(a);
            from.y += 169 * Math.sin(a);
            from.multiplyScalar(scale);
          } else if (bore) from.fromArray(bore.exit).multiplyScalar(scale);
          else from.fromArray(muzzles[0]);
          gun.localToWorld(from);
          if (salvo && (to.x - from.x) * Math.cos(gun.rotation.y) - (to.z - from.z) * Math.sin(gun.rotation.y) < 0) {
            to.x = q.x;
            to.z = q.y;
          }
          const dx = to.x - from.x, dz = to.z - from.z, span = Math.hypot(dx, dz);
          lift = salvo ? 0 : Math.max(span * 0.055, Math.tan((_a2 = bore == null ? void 0 : bore.angle) != null ? _a2 : 0) * span + from.y - to.y);
          for (let j = 1; j < 10; j++) {
            const v = j / 10;
            const floor = height(from.x + dx * v, from.z + dz * v) + 0.88;
            lift = Math.max(lift, (floor - from.y - (to.y - from.y) * v) / (v * (1 - v)));
          }
          ready = true;
        }
        if ((_b2 = defender == null ? void 0 : defender.userData.fire) == null ? void 0 : _b2.charge) {
          const p = defender.position;
          to.set(p.x, p.y + 4.2, p.z);
        }
        const u = cap(t / duration);
        const r = salvo ? 0.86 : gun.name === "siege_artillery" ? 1.19 : 0.87;
        tip.subVectors(to, from);
        tip.y += lift * (1 - 2 * u);
        temp.position.lerpVectors(from, to, u);
        temp.position.y += lift * u * (1 - u);
        temp.rotation.set(0, -Math.atan2(tip.z, tip.x), Math.atan2(tip.y, Math.hypot(tip.x, tip.z)), "YXZ");
        temp.scale.set(r * (salvo ? 2.7 : 1), r, r);
        stamp(rounds, salvo ? 10304545 : 3287846);
        const step = Math.min(0.036, 2.25 / Math.max(1, tip.length()));
        for (let j = 1; j <= 7; j++) {
          const v = u - j * step;
          if (v < 0) break;
          position.lerpVectors(from, to, v);
          position.y += lift * v * (1 - v);
          const w = r * (1.02 - j * 0.058);
          cloud.puff(
            position.x,
            position.y,
            position.z,
            w,
            w,
            0,
            salvo && j < 4 ? 16757559 : 15127727,
            (1 - j / 8) * (salvo ? 0.77 : 0.51)
          );
        }
      } });
    }
  }
  function sync(time) {
    if (!queue.length) return false;
    if (root) for (const m of root.children) m.count = 0;
    for (let i = queue.length - 1; i >= 0; i--) {
      const event = queue[i], age = (time - event.start) * event.speed / 1e3;
      if (age >= event.duration) {
        queue.splice(i, 1);
        continue;
      }
      if (age < 0) continue;
      init();
      event.sample(age);
    }
    if (root) for (const m of root.children) {
      m.visible = m.count > 0;
      if (m.visible) {
        m.instanceMatrix.needsUpdate = true;
        m.instanceColor.needsUpdate = true;
      }
    }
    return true;
  }
  function clear() {
    queue.length = 0;
    if (!root) return;
    root.removeFromParent();
    for (const m of root.children) {
      m.dispose();
      m.geometry.dispose();
      m.material.dispose();
    }
    root = cloud = chips = rounds = null;
  }
  return { hit, shot, sync, clear, get moving() {
    return queue.length > 0;
  } };
};
