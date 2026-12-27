"use strict";
window.GloryFieldDrill = (() => {
  const B = Ew4Battlefield;
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  };
  const kinds = /* @__PURE__ */ new Set(["trench", "fence", "bunker"]);
  const buildSeconds = 2.7;
  function stations(post, slots, scale) {
    const order = [1, 3, 0, 2, 1];
    return slots.map((slot, index) => {
      const f = post.faces[order[index]], { nx, nz, yaw } = f;
      const side = index === 4 || index % 2 ? 1 : -1;
      const bag = post.kind === "bunker";
      const u = (bag ? side * 8.7 : slots.length === 5 && (index === 0 || index === 4) ? index === 0 ? -6 : 6 : 0) * post.fit;
      const depth = (bag ? 24 : 30) * scale + (bag ? 1.6 * post.fit : 0);
      return {
        x: f.x + nz * u - nx * depth,
        z: f.z - nx * u - nz * depth,
        nx,
        nz,
        index,
        scale,
        side,
        type: post.kind,
        facing: yaw - Math.PI / 2
      };
    });
  }
  function cover(post, action, slots) {
    const ux = Math.sin(action.yaw), uz = Math.cos(action.yaw);
    const visible = post.faces.map((f) => ({ f, dot: f.nx * ux + f.nz * uz })).sort((a, b) => b.dot - a.dot);
    const gun = !!slots[0].piece, n = slots.length;
    const split = !gun && visible[1].dot >= 0.43;
    const marks = [];
    for (let j = 0; j < (split ? 2 : 1); j++) {
      const { f } = visible[j], { nx, nz } = f;
      const count = split ? j ? Math.floor(n / 2) : Math.ceil(n / 2) : n;
      const side = nz * ux - nx * uz;
      for (let k = 0; k < count; k++) {
        const second = !split && !gun && k >= Math.ceil(count / 2);
        const row = gun || split ? count : second ? Math.floor(count / 2) : Math.ceil(count / 2);
        const i = second ? k - Math.ceil(count / 2) : k;
        const wing = row === 1 ? 0 : (2 * i / (row - 1) - 1) * (second ? 5.3 : count === 2 ? 7.7 : 10.8);
        const offset = wing + side * (split ? 3 : 1.8);
        const retreat = (post.kind === "trench" ? 1.2 : post.kind === "bunker" ? 3.8 : 4.1) + 0.021 * offset * offset + (second ? 8.4 : 0) + (gun ? 11 : 0);
        const x = f.x + (nz * offset - nx * retreat) * post.fit, z = f.z - (nx * offset + nz * retreat) * post.fit;
        const forward = x * ux + z * uz, lateral = z * ux - x * uz;
        marks.push({
          x: forward,
          z: lateral,
          face: f.index,
          kneel: !second,
          turn: Math.atan2(lateral, Math.max(32, action.range - forward))
        });
      }
    }
    const order = slots.map((_, i) => i).sort((i, j) => slots[i].z - slots[j].z);
    marks.sort((a, b) => a.z - b.z);
    return slots.map((_, i) => marks[order.indexOf(i)]);
  }
  function guard(action, mark, i, pose) {
    const { kind, weight, interval } = action;
    const age = action.t - action.impact - 0.019 * i;
    const duck = (t) => ease((t + 0.11) / 0.16) * (1 - ease((t - 0.14) / 0.27));
    const shock = Math.max(duck(age), interval ? duck(age - interval) : 0);
    const shelter = weight * (1 - pose.aim);
    const idle = shelter * (1 - ease(pose.load / 0.16) * (1 - ease((pose.load - 0.81) / 0.18)));
    const front = mark.kneel;
    const fence = kind === "fence", trench = kind === "trench";
    const low = front ? fence ? 0.42 : trench ? 1 : 0.93 - 0.44 * pose.aim : 0.24;
    const cover2 = front ? fence ? 0.19 : trench ? 0.78 : 0.97 : 0.52;
    pose.cover = shelter * (cover2 + (1 - cover2) * shock);
    if (fence && front) pose.groundArms = idle * (0.29 + 0.16 * shock);
    return {
      kneel: low + (1 - low) * shock * (1 - pose.aim),
      brace: idle * (front ? fence ? 1 : trench ? 0.76 : 0.24 : 0.28) * (1 - 0.55 * shock),
      recoil: shelter * shock * (fence ? 1.3 : trench ? 0.48 : 0.83)
    };
  }
  function create() {
    const posts = /* @__PURE__ */ new Map(), orders = /* @__PURE__ */ new Map();
    function construct(previous, st, speed) {
      var _a, _b;
      if (!previous || previous.revision >= st.revision) return 0;
      let duration = 0;
      for (const notice of st.notices || []) {
        if (notice.kind !== "installation.built") continue;
        const u = st.units.find((u2) => u2.id === notice.subject);
        if (!u || u.category !== "infantry") continue;
        const cell = u.cell, kind = (_a = st.cells[cell]) == null ? void 0 : _a.installationKind;
        if (!kinds.has(kind) || ((_b = previous.cells[cell]) == null ? void 0 : _b.installationKind) === kind) continue;
        const started = performance.now();
        orders.set(cell, { id: u.id, cell, kind, started, speed, building: true, end: buildSeconds });
        duration = buildSeconds * 1e3 / speed;
      }
      return duration;
    }
    function incoming(st, combat) {
      var _a, _b, _c;
      const from = st.units.find((u) => u.id === combat.attacker);
      const guards = [];
      if (!from) return guards;
      const source = (_c = (_b = (_a = window.Glory3D) == null ? void 0 : _a.combatPoint) == null ? void 0 : _b.call(_a, from)) != null ? _c : B.point(from.cell, st.width);
      for (const u of st.units) {
        if (u.category !== "infantry" || u.id !== combat.defender && u.id !== combat.splashTarget) continue;
        const { cell, id } = u, post = posts.get(cell);
        if (!post) continue;
        const dx = source.x - post.x, dz = source.y - post.z;
        if (Math.hypot(dx, dz) < 1) continue;
        guards.push({ id, cell, kind: post.kind, yaw: Math.atan2(dx, dz), range: Math.hypot(dx, dz) });
      }
      return guards;
    }
    function defend(guards, started, speed, impactAt, plans, charge) {
      var _a;
      for (const defense of guards) {
        const { id, cell } = defense, post = posts.get(cell);
        const counter = plans.find((p) => p.id === id);
        const impact = impactAt * speed * 1e-3;
        const riders = !!(charge == null ? void 0 : charge.works) && charge.targetId === id;
        const attack = (_a = plans.find((p) => {
          var _a2;
          return ((_a2 = p.assault) == null ? void 0 : _a2.victimId) === id;
        })) == null ? void 0 : _a.assault;
        if (attack == null ? void 0 : attack.bombs) {
          const ux = Math.sin(defense.yaw), uz = Math.cos(defense.yaw);
          const dot = (f2) => f2.nx * ux + f2.nz * uz;
          const f = post.faces.reduce((a, b) => dot(a) > dot(b) ? a : b);
          const depth = post.kind === "trench" ? 3.8 : 5.4;
          attack.blastPoint = {
            x: post.x + f.x + (f.nz * 6.5 - f.nx * depth) * post.fit,
            y: post.z + f.z - (f.nx * 6.5 + f.nz * depth) * post.fit
          };
        }
        const interval = riders ? charge.interval || 0 : 0;
        const hold = Math.max(
          impact + (riders ? interval + 1.05 : 0.32),
          counter ? (counter.delay + counter.segments[0].end) * speed * 1e-3 : 0
        );
        orders.set(cell, { ...defense, started, speed, impact, hold, end: hold + 0.51, riders, interval });
      }
    }
    function update(st, time, motions, models, height) {
      let dirty = false;
      for (const [cell, action] of orders) {
        const post = posts.get(cell), g = models.get(action.id);
        const t = (time - action.started) * action.speed * 1e-3;
        const done = t >= action.end || !post || post.kind !== action.kind || motions.has(action.id) || !st.units.some((u) => u.id === action.id && u.cell === cell);
        if (done) orders.delete(cell);
        if (!post || post.kind !== action.kind) continue;
        const { building } = action;
        const weight = building ? 0 : ease(t / 0.47) * (1 - ease((t - action.hold) / 0.51));
        const progress = building ? ease((t - 0.27) / 2.11) : 1;
        const d = g == null ? void 0 : g.userData;
        if (building && d && !action.workers)
          action.workers = stations(post, d.slots, d.scale * post.scale);
        if (!building && d && !action.marks) {
          action.marks = cover(post, action, d.slots);
          action.from = g.rotation.y;
        }
        const workers = action.workers;
        const blend = building ? ease(t / 0.37) * (1 - ease((t - 2.35) / 0.35)) : weight;
        const steps = 0.78 * Math.sin(Math.PI * blend);
        post.action = done ? null : { ...action, t, weight, progress, steps };
        if (building) GloryDefenses.poseWork(post.group, done ? {} : { t, progress, workers }, height);
        dirty = true;
      }
      return dirty;
    }
    function clear() {
      for (const cell of orders.keys()) {
        const post = posts.get(cell);
        if (post) {
          post.action = null;
          GloryDefenses.poseWork(post.group, {}, post.height);
        }
      }
      orders.clear();
    }
    function place(group, cell, height, scale) {
      const { x, z } = group.position;
      const { fit, faces } = group.userData;
      const post = { group, kind: group.name, x, z, height, fit, scale: scale * fit, faces };
      posts.set(cell, post);
      GloryDefenses.poseWork(group, {}, height);
    }
    return { posts, place, clear, construct, incoming, defend, update, get moving() {
      return orders.size > 0;
    } };
  }
  return { create, guard };
})();
