"use strict";
window.GloryFortWork = (() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const ease = (x) => (x = clamp(x), x * x * (3 - 2 * x));
  const bell = (t, a, b, c, d) => ease((t - a) / (b - a)) * ease((d - t) / (d - c));
  const turns = { small_fortress: 2, fortress: 3, large_fortress: 4, coastal_fort: 3 };
  const type = (u) => u.profile.split(".").at(-2);
  const fort = (u) => u.category === "fort" && u.layer !== "air" && turns[type(u)];
  const stage = (n, kind) => n > 0 ? 0.31 + 0.4 * (1 - clamp((n - 1) / (turns[kind] - 1))) : 1;
  function watch(T, group) {
    const { position, normal } = group.children[0].geometry.attributes;
    const { doors = [], signal, sections } = group.userData;
    const guns = sections.filter((s) => s.role === "gun");
    const pieces = [...guns, ...doors, ...signal ? [{ start: signal.first, end: signal.end }] : []];
    const xyz = position.array.slice(), norm = normal.array.slice();
    const m = new T.Matrix4(), rx = new T.Matrix4(), ry = new T.Matrix4(), v = new T.Vector3();
    function rotate(start, end, [x, y, z], yaw, a = 0, elevation = 0, slide = 0) {
      m.makeRotationY(yaw + a);
      const dx = x + slide * m.elements[8], dz = z + slide * m.elements[10];
      if (elevation) m.multiply(rx.makeRotationX(-elevation)).multiply(ry.makeRotationY(-a));
      for (let i = start; i < end; i += 3) {
        v.set(xyz[i] - x, xyz[i + 1] - y, xyz[i + 2] - z).applyMatrix4(m);
        position.array[i] = v.x + dx;
        position.array[i + 1] = v.y + y;
        position.array[i + 2] = v.z + dz;
        v.fromArray(norm, i).applyMatrix4(m).toArray(normal.array, i);
      }
    }
    function seek(t) {
      for (const d of doors) rotate(d.start, d.end, d.pivot, d.side * 1.27 * bell(t, 0, 0.27, 0.68, 0.98));
      for (const [i, g] of guns.entries()) {
        const u = t - 0.16 * i / Math.max(1, guns.length - 1);
        const ready = bell(u, 0.025, 0.23, 0.55, 0.83);
        const yaw = (g.heavy ? 0.42 : guns.length === 1 ? 0.32 : 0.177) * (bell(u, 0, 0.17, 0.24, 0.48) - 0.81 * bell(u, 0.24, 0.48, 0.61, 0.84));
        rotate(g.start, g.barrel, g.pivot, yaw);
        const [x, y, z] = g.pivot;
        rotate(g.barrel, g.end, [x, y + 2.31 * g.scale, z], yaw, g.angle, 0.256 * ready, 0.82 * ready * g.scale);
      }
      if (signal) {
        const k = bell(t, 0, 0.17, 0.71, 1), [x, , z] = signal.head;
        for (let i = signal.first; i < signal.end; i += 3) {
          const along = Math.hypot(xyz[i] - x, xyz[i + 2] - z) / 11;
          const wave = along * k, phase = t * 15.7 - along * 6.1;
          position.array[i + 1] = xyz[i + 1] + wave * (2 + 0.93 * Math.sin(phase));
          position.array[i + 2] = xyz[i + 2] + wave * 1.81 * Math.cos(phase);
        }
      }
      position.needsUpdate = normal.needsUpdate = true;
    }
    function reset() {
      for (const { start, end } of pieces) {
        position.array.set(xyz.subarray(start, end), start);
        normal.array.set(norm.subarray(start, end), start);
      }
      position.needsUpdate = normal.needsUpdate = true;
    }
    return { seek, reset };
  }
  function carrier(T, front, floor, coast) {
    const xyz = new T.Vector3(), tip = new T.Vector3(), up = new T.Vector3(0, 1, 0);
    const item = new T.Object3D(), tint = new T.Color();
    function batch(geo, n, name) {
      const m = new T.InstancedMesh(geo, new T.MeshLambertMaterial(), n);
      m.name = name;
      m.frustumCulled = false;
      m.count = 0;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      front.add(m);
      return m;
    }
    const man = batch(new T.CylinderGeometry(1, 1, 1, 8), 33, "mason");
    const bricks = batch(new T.BoxGeometry(1, 1, 1), 16, "masonry");
    const chips = batch(new T.IcosahedronGeometry(1, 0), 20, "mortar");
    const parts = [man, bricks, chips], tau = 2 * Math.PI;
    let amount;
    function put(m, color) {
      item.scale.multiplyScalar(amount);
      item.updateMatrix();
      m.setColorAt(m.count, tint.setHex(color));
      m.setMatrixAt(m.count++, item.matrix);
    }
    function limb(a, b, r, color) {
      tip.copy(b).sub(a);
      item.position.copy(a).lerp(b, 0.5);
      item.scale.set(r, tip.length(), r);
      item.quaternion.setFromUnitVectors(up, tip.normalize());
      put(man, color);
    }
    function box(x, y, z, w, h, d, c, a) {
      item.position.set(x, y, z);
      item.scale.set(w, h, d);
      item.rotation.set(0, a, 0);
      put(bricks, c);
    }
    function hide() {
      for (const m of parts) m.visible = false;
    }
    function seek(t, cycle) {
      amount = bell(t, 0.225, 0.298, 0.748, 0.848);
      if (!amount) {
        hide();
        return;
      }
      for (const m of parts) {
        m.count = 0;
        m.visible = true;
      }
      const q = cycle, forward = ease(q / 0.274), back = ease((q - 0.538) / 0.285);
      const angle = Math.PI * (ease((q - 0.363) / 0.178) + ease((q - 0.822) / 0.16));
      const ca = Math.cos(angle), sa = Math.sin(angle);
      const near = forward - back, travel = (forward + back) * tau * 2;
      const weight = bell(q, 0, 0.069, 0.154, 0.274) + bell(q, 0.538, 0.64, 0.752, 0.823);
      const dip = bell(q, 0.242, 0.313, 0.347, 0.413) + bell(q, 0.877, 0.933, 0.956, 0.999);
      const load = 1 - ease((q - 0.301) / 0.049) + ease((q - 0.931) / 0.049);
      const u = 0.84 * near, v = 27.9 - (coast ? 7.65 : 6.85) * near;
      const ground = floor(u, v), bounce = 0.078 * weight * Math.sin(2 * travel);
      const origin = (x, y2, z) => new T.Vector3(u + ca * x + sa * z, ground + y2 + bounce, v + ca * z - sa * x);
      for (const side of [-1, 1]) {
        const stride = 0.68 * weight * side * Math.sin(travel);
        const heel = origin(side * 0.29, 0, stride);
        heel.y = floor(heel.x, heel.z) + 0.15 + 0.3 * weight * Math.max(0, side * Math.cos(travel));
        const toe = heel.clone().add(xyz.set(-0.45 * sa, 0, -0.45 * ca));
        const knee = origin(0.31 * side, 1.22 - 0.25 * dip, stride * 0.52 - 0.18 - 0.52 * dip);
        limb(heel, toe, 0.16, 3614749);
        limb(heel, knee, 0.178, 5588531);
        limb(knee, origin(0.25 * side, 2.15 - 0.77 * dip, 0), 0.247, 4407354);
      }
      const bend = 0.26 + 0.49 * dip + 0.06 * load;
      limb(origin(0, 1.94 - 0.77 * dip, 0), origin(0, 3.24 - 0.97 * dip, -bend), 0.54, 7422764);
      limb(origin(0, 2.14 - 0.77 * dip, -0.045), origin(0, 2.29 - 0.77 * dip, -0.07), 0.56, 3351321);
      const y = 3.23 - 0.98 * dip;
      const head = (lo, hi, r, c) => limb(origin(0, y + lo, -bend - 0.17), origin(0, y + hi, -bend - 0.17), r, c);
      head(0, 0.61, 0.31, 12684383);
      head(0.52, 0.59, 0.65, 13146456);
      head(0.55, 0.94, 0.38, 9987383);
      head(0.62, 0.74, 0.392, 4927523);
      const basket = origin(0, y - 0.73 - 0.3 * dip, -1.06);
      for (const side of [-1, 1]) {
        const swing = (1 - load) * weight * 0.55 * Math.sin(travel) * side;
        const shoulder = origin(0.45 * side, y, -bend);
        const elbow = origin(0.59 * side, y - 0.73, -0.29 + swing * 0.61);
        const hand = origin(0.55 * side, basket.y - ground - bounce - 0.62 * (1 - load), -1.04 + 0.62 * (1 - load) + swing);
        limb(shoulder, elbow, 0.202, 15655103);
        limb(elbow, hand, 0.14, 12749408);
      }
      if (load > 2e-3) {
        for (let layer = 0; layer < 3; layer++)
          box(
            basket.x,
            basket.y + layer * 0.26 * load,
            basket.z,
            1.09,
            0.24 * load,
            0.58,
            [11230265, 13400400, 9389869][layer],
            angle
          );
      }
      for (let row = 0; row < 2; row++) for (let n = 0; n < 3; n++) {
        const x = 1.62 + row * 0.72;
        box(x, floor(x, 27.6) + 0.18 + 0.35 * n, 27.6, 0.684, 0.335, 1.35, n === 1 ? 9585964 : 12284232, 0.06);
      }
      for (let j = 0; j < 16; j++) {
        const k = (q * 4 + j / 16) % 1, a = j * 2.4;
        const r = 0.48 + k * 1.66, p = 0.215 * Math.sin(k * Math.PI) * weight;
        item.position.set(u + r * Math.sin(a), ground + 0.18 + k * 0.77, v + r * Math.cos(a));
        item.rotation.set(a, k * 3, a);
        item.scale.set(p, p * 0.79, p);
        put(chips, j % 3 ? 12097904 : 14796188);
      }
      for (const m of parts) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    }
    hide();
    return { seek, hide, dispose() {
      for (const m of parts) m.dispose();
    } };
  }
  function frontage(T, rig, local, pace, index) {
    const mast = rig.root.children.find((o) => o.isGroup);
    const [, wheel, line, sling] = (mast == null ? void 0 : mast.children) || [];
    const attr = sling == null ? void 0 : sling.geometry.attributes.position, color = sling == null ? void 0 : sling.geometry.attributes.color;
    const cargo = [];
    if (attr) {
      const paint = new T.Color(), clay = /* @__PURE__ */ new Set([11096631, 12219988, 9850170]);
      for (let i = 0; i < attr.count; i++) {
        if (clay.has(paint.fromBufferAttribute(color, i).getHex()))
          cargo.push([i, attr.getY(i)]);
      }
    }
    let previous = 1;
    function payload(load) {
      if (load === previous) return;
      previous = load;
      for (const [i, y] of cargo) attr.setY(i, 0.194 + (y - 0.194) * load);
      attr.needsUpdate = true;
    }
    function update(t, clock) {
      const k = local(t);
      if (clock == null || k < 0.243 || k > 0.79) {
        if (mast) payload(1);
        rig.seek(k);
        return;
      }
      const swing = (clock * (1.22 + 0.032 * index) + index * 0.37) % 1;
      rig.seek(0.248 + 0.107 * swing / pace);
      if (!mast) return;
      const q = (clock / 5.8 + index * 0.183) % 1;
      const sweep = bell(q, 0.48, 0.55, 0.67, 0.73);
      const land = bell(q, 0.55, 0.581, 0.64, 0.67);
      const height = mast.position.y, lift = (height + 1.24) * bell(q, 0.322, 0.48, 0.73, 0.918) - 1.24 * land;
      mast.rotation.y = -0.37 * (1 - sweep);
      sling.position.y = lift - height;
      wheel.rotation.z = lift / 0.69;
      line.scale.y = 3.65 - 1.87 - sling.position.y;
      payload(bell(q, 0.266, 0.328, 0.576, 0.633));
    }
    return update;
  }
  function works(T, group, height) {
    const mesh = group.children[0], attr = mesh.geometry.attributes.position;
    const xyz = attr.array, bind = xyz.slice(), { signal, sections } = group.userData;
    mesh.geometry.computeBoundingSphere();
    const small = group.name === "small_fortress", coast = group.name === "coastal_fort";
    const large = group.name === "large_fortress", angle = coast ? 0 : small ? 0.54 : large ? 0.15 : 0.22;
    const wall = coast ? 6.9 : small ? 8.45 : large ? 11.15 : 9.75;
    const root = new T.Group(), rigs = [];
    const { x, y, z } = group.position, ca = Math.cos(group.rotation.y), sa = Math.sin(group.rotation.y);
    const ground = (u, v) => height(x + ca * u + sa * v, z + ca * v - sa * u) - y;
    function scaffold(bearing, r, width, h, hoist = false, shift = 0) {
      const a = angle + bearing, u = r * Math.sin(a), v = r * Math.cos(a);
      const floor = Math.min(
        0,
        ground(u, v),
        ground(u + Math.cos(a) * width / 2, v - Math.sin(a) * width / 2),
        ground(u - Math.cos(a) * width / 2, v + Math.sin(a) * width / 2)
      ) - 0.24;
      const k = 1.58, pace = 1.36 + rigs.length * 0.08, rig = GloryUpgradeRig(T, { width: width / k, height: (h - floor) / k, hoist, pace });
      rig.root.position.set(u, floor, v);
      rig.root.rotation.y = a;
      rig.root.scale.setScalar(k);
      root.add(rig.root);
      rigs.push(frontage(T, rig, (t) => clamp((t - shift) / 0.927), pace, rigs.length));
    }
    if (coast) {
      for (const side of [-1, 1]) scaffold(side * Math.PI / 2, 20.3, 17.5, 6.35, side < 0, side < 0 ? 0 : 0.04);
    } else {
      const faces = large ? 5 : 4;
      for (let i = 0; i < faces; i++) {
        scaffold(
          i * 2 * Math.PI / faces,
          small ? 17.7 : large ? 18.86 : 17.54,
          i ? 12 : 14,
          wall + (i ? -0.15 : 1.22),
          i === 0,
          0.032 * i / faces
        );
      }
    }
    const keep = sections.find((s) => s.role === "keep");
    if (keep) {
      const [u, b, v] = keep.pivot, k = 1.51;
      const rig = GloryUpgradeRig(T, { width: 6.52, height: (signal.foot - b - 2.04) / k, pace: 1.25 });
      rig.root.position.set(u + Math.sin(angle) * 4.78, b, v + Math.cos(angle) * 4.78);
      rig.root.rotation.y = angle;
      rig.root.scale.setScalar(k);
      root.add(rig.root);
      rigs.push(frontage(T, rig, (t) => clamp((t - 0.34) / 0.645), 1.25, rigs.length));
    }
    const signRoot = new T.Group();
    signRoot.rotation.y = coast ? Math.PI : angle;
    root.add(signRoot);
    const cs = Math.cos(signRoot.rotation.y), sn = Math.sin(signRoot.rotation.y);
    const signs = GloryUpgradeSigns(T, {
      root: signRoot,
      kind: "fort",
      special: true,
      fresh: signRoot,
      fronts: [{ z: coast ? 20 : 21.6 }],
      ground: (u, v) => ground(cs * u + sn * v, cs * v - sn * u)
    });
    const approach = (u, v) => {
      const grade = ground(cs * u + sn * v, cs * v - sn * u);
      const start = coast ? 17.3 : small ? 22.08 : large ? 21.7 : 19.91;
      return Math.max(grade, (coast ? 2.51 : 1.86) * ease((start + 4.1 - v) / 4.1));
    };
    const labourer = carrier(T, signRoot, approach, coast);
    const offset = Math.abs((x * 0.119 + z * 0.27) % 5.8);
    function animate(t, seconds) {
      if (seconds == null) labourer.hide();
      else {
        seconds += offset;
        labourer.seek(t, seconds / 5.8 % 1);
        if (t > 0.21 && t < 0.81) signs(0.5 + 0.25 * Math.sin(seconds * 1.6));
      }
      for (const rig of rigs) rig(t, seconds);
    }
    group.add(root);
    function course(start, end, top) {
      for (let i = start; i < end; i += 9) {
        if (Math.min(bind[i + 1], bind[i + 4], bind[i + 7]) > top) xyz.fill(0, i, i + 9);
        else for (let j = i; j < i + 9; j += 3) {
          xyz[j] = bind[j];
          xyz[j + 1] = Math.min(top, bind[j + 1]);
          xyz[j + 2] = bind[j + 2];
        }
      }
    }
    function seek(t) {
      signs(t);
      animate(t, null);
      const top = -0.64 + (wall + 3.05) * ease((t - 0.024) / 0.68);
      let prev = 0, n = 0;
      for (const piece of sections) {
        const { start, end, role } = piece;
        course(prev, start, top);
        if (role === "gun") {
          const u = ease((t - 0.748 - n++ * 0.022) / 0.117);
          if (!u) xyz.fill(0, start, end);
          else {
            const dx = (1 - u) * 3.71 * Math.sin(piece.angle), dz = (1 - u) * 3.71 * Math.cos(piece.angle);
            for (let i = start; i < end; i += 3) {
              xyz[i] = bind[i] - dx;
              xyz[i + 1] = bind[i + 1] + (1 - u) * 1.92;
              xyz[i + 2] = bind[i + 2] - dz;
            }
          }
        } else if (role === "keep") {
          course(start, signal.first, Math.min(top, 4) + (signal.head[1] - 2) * ease((t - 0.29) / 0.591));
          const hoist = ease((t - 0.854) / 0.124);
          if (!hoist) xyz.fill(0, signal.first, signal.end);
          else for (let i = signal.first; i < signal.end; i += 3) {
            const [hx, , hz] = signal.head;
            xyz[i] = hx + (bind[i] - hx) * hoist;
            xyz[i + 1] = signal.foot + (bind[i + 1] - signal.foot) * hoist;
            xyz[i + 2] = hz + (bind[i + 2] - hz) * hoist;
          }
        } else course(start, end, role === "turret" ? top + 7.2 * ease((t - 0.535) / 0.255) : top);
        prev = end;
      }
      course(prev, xyz.length, top);
      attr.needsUpdate = true;
    }
    function reset() {
      xyz.set(bind);
      attr.needsUpdate = true;
      labourer.dispose();
      root.removeFromParent();
      root.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
    }
    return { seek, reset, animate };
  }
  function create(T, keeps, height) {
    const jobs = /* @__PURE__ */ new Map(), sites = /* @__PURE__ */ new Map();
    let stamped = 0, watching = null, dirty = false, prior, units;
    function unitMap(st) {
      if (st !== prior) {
        prior = st;
        units = /* @__PURE__ */ new Map();
        for (const u of st.units) if (fort(u)) units.set(u.id, u);
      }
      return units;
    }
    function standDown() {
      if (!watching) return;
      watching.action.reset();
      watching = null;
      dirty = true;
    }
    function release(id) {
      const site = sites.get(id);
      if (!site) return;
      site.action.reset();
      sites.delete(id);
      dirty = true;
    }
    let timer = 0, last = -Infinity;
    function cancel() {
      if (timer) clearTimeout(timer);
      timer = 0;
    }
    function animate(rect, time, allow, render) {
      if (!allow || reduce.matches || !sites.size) {
        cancel();
        last = -Infinity;
        return false;
      }
      let active = false, changed = false;
      const interval = 58, due = time < last || time - last >= interval - 1;
      for (const site of sites.values()) {
        const { x, z } = site.model.position;
        if (x < rect.left - 32 || x > rect.left + rect.width + 32 || z < rect.top - 32 || z > rect.top + rect.height + 32) continue;
        active = true;
        if (due || site.sample !== site.phase) {
          site.sample = site.phase;
          site.action.animate(site.phase, time * 1e-3);
          changed = true;
        }
      }
      if (!active) {
        cancel();
        last = -Infinity;
        return false;
      }
      if (due) {
        cancel();
        last = time;
      }
      if (!timer && render) timer = setTimeout(() => {
        timer = 0;
        render();
      }, Math.max(1, interval - (time - last)));
      return changed;
    }
    function clear() {
      cancel();
      last = -Infinity;
      standDown();
      jobs.clear();
      for (const id of sites.keys()) release(id);
      prior = units = null;
    }
    function queue(before, after, speed, ai) {
      var _a, _b;
      if (!before || before.scenario !== after.scenario || before.revision > after.revision || reduce.matches) {
        clear();
        return;
      }
      if (!(after.revision > before.revision)) return;
      const existing = unitMap(before), current = unitMap(after);
      const recruited = new Set((after.notices || []).filter((n) => n.kind === "unit.recruited").map((n) => n.subject));
      for (const [id, u] of current) {
        const old = existing.get(id), kind = type(u);
        if (old) {
          if (old.owner !== u.owner || old.cell !== u.cell || old.profile !== u.profile || !(old.constructionTurns > u.constructionTurns)) continue;
        } else if (!recruited.has(id)) continue;
        const start = (_b = (_a = sites.get(id)) == null ? void 0 : _a.phase) != null ? _b : old ? stage(old.constructionTurns, kind) : 0;
        const end = stage(u.constructionTurns, kind);
        if (start >= end) continue;
        const ms = !old && !u.constructionTurns ? 4190 : !old ? 2320 : u.constructionTurns ? 1390 : 2030;
        jobs.set(id, { u, start, end, duration: ms * (ai ? 0.57 : 1) / speed });
      }
    }
    function sync(st, time, selected, selectedAt, training, motions, combat, deaths, skip) {
      var _a;
      const forts = unitMap(st), quiet = skip || reduce.matches;
      const picked = selectedAt > 0 && stamped !== selectedAt;
      if (picked) stamped = selectedAt;
      const busy = (id) => training.has(id) || motions.has(id) || (combat == null ? void 0 : combat.has(id)) || (deaths == null ? void 0 : deaths.has(id));
      const model = !quiet && forts.has(selected) && !busy(selected) ? keeps.get(selected) : null;
      if (watching && (picked || watching.model !== model || watching.id !== selected)) standDown();
      for (const [id, job] of jobs) {
        const u = forts.get(id);
        if (quiet || !u || !keeps.has(id) || busy(id) || u.owner !== job.u.owner || u.cell !== job.u.cell || u.profile !== job.u.profile || u.constructionTurns !== job.u.constructionTurns) jobs.delete(id);
      }
      for (const [id, site] of sites) if (!forts.has(id) || site.model !== keeps.get(id)) release(id);
      for (const [id, u] of forts) {
        const item = keeps.get(id), job = jobs.get(id);
        if (!item || !job && !u.constructionTurns) {
          release(id);
          continue;
        }
        let phase = stage(u.constructionTurns, type(u));
        if (job) {
          (_a = job.time) != null ? _a : job.time = time;
          const t = clamp((time - job.time) / job.duration);
          phase = job.start + (job.end - job.start) * t;
          if (t === 1) jobs.delete(id);
        }
        if (phase >= 1) {
          release(id);
          continue;
        }
        let site = sites.get(id);
        if (!site) {
          site = { model: item, action: works(T, item, height) };
          sites.set(id, site);
        }
        if (site.phase !== phase) {
          site.phase = phase;
          site.action.seek(phase);
          dirty = true;
        }
      }
      if (picked && model && !sites.has(selected) && time - selectedAt < 1740) {
        watching = { model, id: selected, action: watch(T, model) };
      }
      if (watching) {
        const t = clamp((time - stamped) / 1740);
        if (t >= 1) standDown();
        else {
          watching.phase = t;
          watching.action.seek(t);
          dirty = true;
        }
      }
      const changed = dirty;
      dirty = false;
      return changed;
    }
    function pose(id) {
      if (watching && watching.id === id) return { kind: "watch", phase: watching.phase };
      const site = sites.get(id);
      return site ? { kind: jobs.has(id) ? "build" : "site", phase: site.phase } : null;
    }
    return { queue, sync, clear, pose, animate, get moving() {
      return !!watching || jobs.size > 0;
    } };
  }
  return { create };
})();
