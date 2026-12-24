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
  function stations(kind, slots, scale) {
    const n = slots.length, files = [...slots.keys()].sort((i, j) => slots[j].z - slots[i].z);
    return slots.map((_, index) => {
      const file = files.indexOf(index), side = file * 2 < n - 1 ? -1 : 1;
      const u = file / (n - 1) - 0.5;
      let x = u * (n === 2 ? 26 : n === 3 ? 31 : 36);
      let edge = (kind === "trench" ? 14.8 : 16.45) - 0.012 * x * x;
      let type = kind;
      if (kind === "bunker") {
        if (!u) {
          x = 2.78;
          edge = 12.33;
          type = "fence";
        } else {
          x = side * (n < 4 ? 15 : Math.abs(u) === 0.5 ? 19 : 11.5);
          edge = 17.45 - (Math.abs(x) - 8.2) * 0.43;
        }
      }
      return { x, z: edge - (type === "bunker" ? 24 : 30) * scale, index, scale, side, type };
    });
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
        guards.push({ id, cell, kind: post.kind, yaw: Math.atan2(dx, dz) });
      }
      return guards;
    }
    function defend(guards, started, speed, impactAt, plans, charge) {
      for (const defense of guards) {
        const { id, cell, yaw } = defense, post = posts.get(cell);
        const counter = plans.find((p) => p.id === id);
        const impact = impactAt * speed * 1e-3;
        const square = (charge == null ? void 0 : charge.targetId) === id && charge.square;
        if (square) {
          square.x = post.x - 5 * Math.sin(yaw);
          square.y = post.z - 5 * Math.cos(yaw);
        }
        const hold = square ? charge.depart + 0.51 : Math.max(impact + 0.32, counter ? (counter.delay + counter.segments[0].end) * speed * 1e-3 : 0);
        orders.set(cell, { ...defense, started, speed, impact, hold, end: hold + 0.51 });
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
        const { building, yaw = post.home } = action;
        const weight = building ? 0 : ease(t / 0.47) * (1 - ease((t - action.hold) / 0.51));
        const progress = building ? ease((t - 0.27) / 2.11) : 1;
        const d = g == null ? void 0 : g.userData;
        if (building && d && !action.workers)
          action.workers = stations(post.kind, d.slots, d.scale * post.scale);
        const workers = action.workers;
        const blend = building ? ease(t / 0.37) * (1 - ease((t - 2.35) / 0.35)) : weight;
        const steps = 0.78 * Math.sin(Math.PI * blend);
        post.action = done ? null : { ...action, t, weight, progress, steps };
        GloryDefenses.poseWork(post.group, done ? {} : { t, progress, yaw, weight, workers }, height);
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
      const post = { group, kind: group.name, x, z, height, scale, home: group.rotation.y };
      posts.set(cell, post);
      GloryDefenses.poseWork(group, {}, height);
    }
    return { posts, place, clear, construct, incoming, defend, update, get moving() {
      return orders.size > 0;
    } };
  }
  return { create };
})();
