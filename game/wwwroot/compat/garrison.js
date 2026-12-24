"use strict";
window.GloryGarrison = (() => {
  const clamp = (t) => Math.max(0, Math.min(1, t));
  const ease = (t) => (t = clamp(t), t * t * (3 - 2 * t));
  const B = Ew4Battlefield, route = GloryGarrisonRoutes;
  function create(plots, positions, upgrades, height, woods) {
    const shelter = /* @__PURE__ */ new Map();
    const ranks = /* @__PURE__ */ new Map(), engaged = /* @__PURE__ */ new Set(), reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let moving = false;
    function eligible(s, i) {
      var _a, _b;
      const c = s.cells[i];
      return c && !c.installationKind && (((_a = plots.get(i)) == null ? void 0 : _a.yard) || ((_b = positions.get(i)) == null ? void 0 : _b.berth));
    }
    function entry(u, cell) {
      const r = ranks.get(u.id);
      if ((r == null ? void 0 : r.cell) === cell) return r;
      const next = { cell, t: 0, target: 0, show: 0, until: 0, muster: 920, advance: 510 };
      ranks.set(u.id, next);
      return next;
    }
    function prepare(r, u, st) {
      var _a;
      const plot = plots.get(r.cell);
      if (!(plot == null ? void 0 : plot.yard)) return;
      const key = GloryArmor.isCar(u) ? "armor" : u.category === "cavalry" ? "horse" : u.category === "artillery" ? "gun" : "foot";
      const post = plot.yard[key];
      if (!post) return;
      const profile = visualProfile(u, st), ready = (_a = profile == null ? void 0 : profile.motions) == null ? void 0 : _a.ready;
      if (r.post === post && r.ready === ready) return;
      r.post = post;
      r.ready = ready;
      r.sortie = null;
      r.column = null;
      r.people = null;
      r.turnFrom = null;
      r.rest = null;
      const count = key === "gun" ? 1 : key === "horse" ? (ready == null ? void 0 : ready.startsWith("2")) ? 4 : 3 : key === "foot" && (profile == null ? void 0 : profile.library) !== "army_armoredcar" ? Number(profile == null ? void 0 : profile.grade) + 3 : 0;
      if (count && ready) {
        const c = WatchColumn.forPlot(plot, key, count, height);
        if (c && height(c.gate.x, c.gate.z) >= 2.8) {
          r.column = c;
          r.route = { origin: plot.origin, a: c.a, radius: c.radius, gate: c.gate };
          r.muster = Math.min(4700, Math.max(2600, c.duration * 620));
          return;
        }
      }
      r.route = route.exit(plot, post, height);
      r.muster = Math.min(2060, 1280 + 18 * r.route.lane.length);
    }
    function change(r, target, time, speed = 1) {
      if (r.target === target) return;
      r.target = target;
      r.start = time;
      r.from = r.t;
      r.reverse = target < r.t;
      r.pivot = 0;
      r.turnFrom = null;
      if (r.column && r.people && r.t > 0 && r.t < 0.69 && target !== r.t) {
        r.turnFrom = r.people;
        r.turnSpan = Math.min(0.083, Math.abs(target - r.from));
      }
      if (r.route && (!r.column || r.t > 1 && r.sortie) && r.heading != null && r.t !== target) {
        const first = route.sample(r.route, r.sortie, r.from, r.reverse, r.post.angle - Math.PI / 2);
        const delta = r.heading - first.yaw;
        r.pivot = Math.atan2(Math.sin(delta), Math.cos(delta));
        r.pivotSpan = Math.min(0.13, Math.abs(target - r.from));
      }
      r.first = Math.abs(Math.min(target, 1) - Math.min(r.from, 1)) * r.muster;
      r.last = Math.abs(Math.max(target, 1) - Math.max(r.from, 1)) * r.advance;
      r.duration = reduce.matches ? 0 : (r.first + r.last) / Math.max(1, speed);
    }
    function begin(st, combat, now, speed, profile) {
      var _a;
      const orders = [combat.attacker, combat.defender, combat.splashTarget];
      const [attacker, defender] = orders.map((id) => st.units.find((u) => u.id === id));
      const bombardment = attacker && defender && (attacker.category === "artillery" || ["shell", "fire"].includes(GloryLoss.cause(defender, attacker, profile, st.cells[defender.cell])));
      let wait = 0;
      for (const u of st.units) {
        if (!orders.includes(u.id) || u.constructionTurns || u.layer === "air" || u.category === "fort") continue;
        const prior = shelter.get(u.id);
        shelter.delete(u.id);
        const cell = st.cells[u.cell];
        if (bombardment && u !== attacker && (u !== defender || !combat.counterattack) && !cell.sea && !cell.installationKind && (cell.buildingKind || (woods == null ? void 0 : woods.has(u.cell)))) {
          if (!reduce.matches) shelter.set(u.id, { cell: u.cell, weight: (prior == null ? void 0 : prior.weight) || 0 });
          continue;
        }
        if (!eligible(st, u.cell)) continue;
        engaged.add(u.id);
        const r = entry(u, u.cell), enemy = u === attacker ? defender : attacker;
        prepare(r, u, st);
        if (r.route && enemy) {
          const target = B.point(enemy.cell, st.width);
          r.sortie = route.advance(r.route, target, height, !!((_a = plots.get(enemy.cell)) == null ? void 0 : _a.yard));
          r.advance = Math.min(1090, 340 + 12 * r.sortie.length);
        }
        change(r, r.sortie ? 2 : 1, now, speed);
        wait = Math.max(wait, (r.start || now) + (r.duration || 0) - now);
      }
      return wait;
    }
    function brace(started, speed, firstShot, impactAt) {
      for (const h of shelter.values()) {
        if (h.start != null) continue;
        h.start = started + Math.max(0, Math.min(firstShot - 160 / speed, impactAt - 570 / speed));
        h.speed = speed;
        h.from = h.weight;
      }
    }
    function cover(id) {
      var _a;
      return ((_a = shelter.get(id)) == null ? void 0 : _a.weight) || 0;
    }
    function finish() {
      const now = performance.now();
      for (const [id, h] of shelter) {
        if (h.start == null) shelter.delete(id);
        else if (h.release == null) h.release = now + 305 / h.speed;
      }
      for (const id of engaged) {
        const r = ranks.get(id);
        if (r) r.until = now + 195;
      }
      engaged.clear();
    }
    function clear() {
      ranks.clear();
      engaged.clear();
      shelter.clear();
      moving = false;
    }
    function update(r, time, instant) {
      const p = r.duration && !instant ? clamp((time - r.start) / r.duration) : 1;
      if (p === 1) return r.target;
      const elapsed = p * (r.first + r.last);
      if (r.reverse) {
        if (elapsed < r.last) return r.from - elapsed / r.advance;
        return Math.min(r.from, 1) - (elapsed - r.last) / r.muster;
      }
      if (elapsed < r.first) return r.from + elapsed / r.muster;
      return Math.max(r.from, 1) + (elapsed - r.first) / r.advance;
    }
    function sync(st, time, motions, combat, deaths, selected, tour, skip, training) {
      var _a, _b;
      let dirty = false;
      moving = false;
      const seen = /* @__PURE__ */ new Set();
      for (const [id, h] of shelter) {
        const ended = h.release != null && (selected === id || (time - h.release) * h.speed >= 485);
        if (ended || skip || tour || reduce.matches || motions.has(id) || (deaths == null ? void 0 : deaths.has(id)) || !st.units.some((u) => u.id === id && u.cell === h.cell)) {
          shelter.delete(id);
          dirty = true;
          continue;
        }
        if (h.start == null) continue;
        const low = h.from + (1 - h.from) * ease((time - h.start) * h.speed / 365);
        const weight = low * (h.release == null ? 1 : 1 - ease((time - h.release) * h.speed / 485));
        dirty || (dirty = h.weight !== weight);
        h.weight = weight;
        moving = true;
      }
      for (const u of st.units) {
        if (u.constructionTurns || u.category === "fort" || u.layer === "air") continue;
        const path = (_a = motions.get(u.id)) == null ? void 0 : _a.path;
        const at = (_b = path == null ? void 0 : path[0]) != null ? _b : u.cell;
        if (!eligible(st, at) && !eligible(st, u.cell)) continue;
        seen.add(u.id);
        const r = entry(u, at);
        const fight = engaged.has(u.id) || (combat == null ? void 0 : combat.has(u.id)) || time < r.until;
        if (!skip && !tour && !path && (shelter.has(u.id) || (deaths == null ? void 0 : deaths.has(u.id)))) {
          r.until = 0;
          r.target = r.t;
          r.duration = 0;
          continue;
        }
        let target = 0;
        if (!tour && !skip) {
          if (fight) target = r.sortie ? 2 : 1;
          else if ((selected === u.id || (training == null ? void 0 : training.has(u.id))) && !upgrades.has(at)) target = 1;
        }
        if (!path || target > 0) prepare(r, u, st);
        if (path && !fight && !tour && !skip && !reduce.matches) {
          r.target = r.t;
          r.duration = 0;
        } else change(r, target, time);
        const old = r.t;
        r.t = update(r, time, tour || skip || reduce.matches);
        r.show = r.route ? route.scaleAt(r.t) : ease(r.t);
        dirty || (dirty = old !== r.t);
        moving || (moving = r.t !== r.target || r.until > time);
      }
      for (const id of ranks.keys()) if (!seen.has(id)) ranks.delete(id);
      return dirty;
    }
    function assemble(r, weight) {
      var _a;
      const t = r.t, c = r.column, gate = c.gate, walk = clamp(t / 0.69);
      const dress = ease((t - 0.69) / 0.084), k = (1 - dress) * weight;
      if (!r.rest) r.rest = c.plan.map(({ i }) => c.sample(i, 0));
      const people = t === 0 ? r.rest : c.plan.map(({ i }) => c.sample(i, walk, r.reverse));
      if (r.turnFrom && t > 0) {
        const carry = 1 - ease(Math.abs(t - r.from) / r.turnSpan);
        if (!carry) r.turnFrom = null;
        else for (const [i, p] of people.entries()) {
          const d = r.turnFrom[i].yaw - p.yaw;
          p.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * carry;
        }
      }
      r.people = people;
      const leader = people[((_a = c.plan[2]) == null ? void 0 : _a.role) === "gun" ? 2 : 0];
      const x = gate.x + (leader.x - gate.x) * (1 - dress), z = gate.z + (leader.z - gate.z) * (1 - dress);
      const y = leader.y + (height(x, z) - leader.y) * dress;
      const dir = -c.a - leader.yaw;
      return {
        x,
        y,
        z,
        yaw: leader.yaw + Math.atan2(Math.sin(dir), Math.cos(dir)) * dress,
        // A fully dressed file is at rest. sin(PI) alone leaves a tiny
        // positive gait, which would keep overriding the next order.
        walk: dress === 1 ? 0 : Math.max(...people.map((p) => p.walk), Math.sin(Math.PI * dress)),
        file: 0,
        scale: route.scaleAt(t),
        column: { people, weight: k }
      };
    }
    function place(post, cell, center, weight, pose, u) {
      var _a, _b, _c, _d, _e, _f, _g;
      const r = ranks.get(u.id), work = upgrades.focus(cell);
      const active = (r == null ? void 0 : r.cell) === cell && r.route;
      const pos = active && r.column && (r.t <= 1 || !r.sortie) ? assemble(r, weight * (1 - work)) : active && r.t > 0 ? route.sample(r.route, r.sortie, r.t, r.reverse, post.angle - Math.PI / 2) : null;
      if (pos) {
        if (shelter.has(u.id)) {
          pos.walk = 0;
          if (pos.column && r.t > 0) pos.column.people = pos.column.people.map((p) => ({ ...p, walk: 0 }));
        }
        if (r.pivot) pos.yaw += r.pivot * (1 - ease(Math.abs(r.t - r.from) / r.pivotSpan));
        r.heading = pos.yaw;
      } else if ((r == null ? void 0 : r.cell) === cell) r.heading = null;
      const blend = (1 - ((_a = pos == null ? void 0 : pos.scale) != null ? _a : 0)) * weight;
      pose.x += (((_b = pos == null ? void 0 : pos.x) != null ? _b : post.x) - center.x) * weight;
      pose.z += (((_c = pos == null ? void 0 : pos.z) != null ? _c : post.z) - center.y) * weight;
      if (work) {
        const { u: u2, v } = plots.get(cell).apron;
        pose.x += (center.x - post.x + u2 * 24) * work * blend;
        pose.z += (center.y - post.z + v * 24) * work * blend;
      }
      pose.scale -= (1 - post.scale) * blend;
      return {
        ...post,
        route: r == null ? void 0 : r.route,
        column: pos == null ? void 0 : pos.column,
        y: (_d = pos == null ? void 0 : pos.y) != null ? _d : post.y,
        blend,
        walk: (_e = pos == null ? void 0 : pos.walk) != null ? _e : 0,
        file: (_f = pos == null ? void 0 : pos.file) != null ? _f : 0,
        yaw: pos == null ? void 0 : pos.yaw,
        show: (_g = pos == null ? void 0 : pos.scale) != null ? _g : 0
      };
    }
    function show(id) {
      var _a;
      return ((_a = ranks.get(id)) == null ? void 0 : _a.show) || 0;
    }
    function compact(id) {
      return ranks.has(id) ? 1 - show(id) : 0;
    }
    return {
      sync,
      place,
      begin,
      brace,
      cover,
      finish,
      clear,
      show,
      compact,
      get takingCover() {
        for (const h of shelter.values()) if (h.start == null) return true;
        return false;
      },
      get moving() {
        return moving;
      },
      get pending() {
        for (const id of engaged) {
          const r = ranks.get(id);
          if (r && r.t !== r.target) return true;
        }
        return false;
      }
    };
  }
  function details(T, item, mesh) {
    const { stacks, horses } = item.userData.site;
    if (!stacks && !horses) return;
    const scale = item.scale.x, angle = item.rotation.y, c = Math.cos(angle), s = Math.sin(angle);
    const point = ([x, y, z]) => [scale * (c * x + s * z), scale * y, scale * (c * z - s * x)];
    const site = { stacks: stacks == null ? void 0 : stacks.map(point) };
    const pos = mesh.geometry.attributes.position;
    if (horses) {
      const spans = [];
      let start = 0;
      for (const child of item.children) {
        spans.push([child.userData.paint, start]);
        start += child.geometry.attributes.position.array.length;
      }
      site.horses = [];
      for (const h of horses) {
        const [x, , z] = point([h.x, 0, h.z]);
        for (const [color, offset] of spans) {
          const i = h.from.get(color) || 0, j = h.to.get(color) || 0;
          if (j <= i) continue;
          site.horses.push({
            ...h,
            x,
            z,
            yaw: h.yaw + angle,
            size: h.size * scale,
            serial: horses.indexOf(h),
            from: /* @__PURE__ */ new Map([[0, offset + i]]),
            to: /* @__PURE__ */ new Map([[0, offset + j]])
          });
        }
      }
      pos.setUsage(T.DynamicDrawUsage);
    }
    let layer, update;
    return (t, visible) => {
      if (!visible) {
        if (layer) layer.visible = false;
        return;
      }
      if (!layer) {
        layer = new T.Group();
        layer.userData.site = site;
        mesh.add(layer);
        const proxy = { geometry: mesh.geometry, userData: { paint: 0 } };
        update = WatchSite(T, layer, { nation: "common" }, [proxy]);
      }
      layer.visible = true;
      update(t, null);
    };
  }
  return { create, details };
})();
