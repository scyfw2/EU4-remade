"use strict";
window.GloryStreetFight = (() => {
  const B = Ew4Battlefield;
  const clamp = (t) => Math.max(0, Math.min(1, t));
  const ease = (t) => (t = clamp(t), t * t * (3 - 2 * t));
  const mix = (x, y, t) => x + (y - x) * t;
  const turn = (x, y, t) => x + Math.atan2(Math.sin(y - x), Math.cos(y - x)) * t;
  const distance = (p, q) => Math.hypot(q.x - p.x, q.z - p.z);
  const face = (p, q) => -Math.atan2(q.z - p.z, q.x - p.x);
  const depth = (b, p) => (p.x - b.x) * b.nx + (p.z - b.z) * b.nz;
  const offset = (b, d, w = 0) => ({ x: b.x + b.nx * d + b.nz * w, z: b.z + b.nz * d - b.nx * w, nx: b.nx, nz: b.nz });
  function survey(a, d, st, { plots, terrain, districts, woods }) {
    const home = (u) => B.point(u.cell, st.width), A = home(a), D = home(d);
    const x = (A.x + D.x) / 2, z = (A.y + D.y) / 2, extent = 77;
    const mask = GloryRiverBlocks.grid(x, z, 4 * extent + 12);
    const near = (p) => p && Math.abs(p.origin.x - x) < extent + 53 && Math.abs(p.origin.z - z) < extent + 53;
    for (const plot of plots.values()) if (near(plot)) {
      mask.stamp(plot.mesh, plot.origin.y + 1.42);
      if (plot.streets === "stable" && plot.columnSite) {
        const { scale, angle } = plot.columnSite, c = Math.cos(angle) * scale, s = Math.sin(angle) * scale;
        for (let z2 = -18; z2 < -5; z2 += 0.25) for (let x2 = -2.53; x2 < 2.53; x2 += 0.25) {
          const i = mask.X(plot.origin.x + c * x2 + s * z2), j = mask.Z(plot.origin.z + c * z2 - s * x2);
          if (i >= 0 && j >= 0 && i < mask.n && j < mask.n) mask.filled[j * mask.n + i] = 0;
        }
      }
      for (const house of plot.outskirts || []) mask.footprint(house, true);
    }
    for (const g2 of districts.groups) {
      const i = g2.cells.find((id2) => near(plots.get(id2)));
      if (!g2.mesh || i == null) continue;
      mask.stamp(g2.mesh, plots.get(i).origin.y + 1.52);
      for (const p of g2.ornaments || []) mask.lane(p.x, p.z, p.x, p.z, p.r);
    }
    for (const u of st.units) if (u !== a && u !== d && u.layer !== "air") {
      const p = home(u);
      if (Math.hypot(p.x - x, p.y - z) < 100) mask.lane(p.x, p.y, p.x, p.y, u.category === "fort" ? 25 : 12);
    }
    const tiles = /* @__PURE__ */ new Set([a.cell, d.cell]);
    for (const i of [a.cell, d.cell]) for (let j = 0; j < 6; j++) tiles.add(B.neighbor(i, j, st.width, st.height));
    for (const id2 of tiles) if (st.cells[id2]) {
      for (const t of (woods == null ? void 0 : woods.stems(id2)) || []) mask.lane(t.x, t.z, t.x, t.z, t.r + 0.5);
      if (id2 !== a.cell && id2 !== d.cell && st.cells[id2].installationKind) {
        const p = B.point(id2, st.width);
        mask.lane(p.x, p.y, p.x, p.y, 23);
      }
    }
    const bridges = terrain.spans.filter((b) => !b.native && Math.abs(b.x - x) < extent + 10 && Math.abs(b.z - z) < extent + 10);
    const g = WatchStreets({ traverse() {
    } }, "field", 1.5, { extent, blocked(u, v) {
      const px = x + u, pz = z + v;
      if (mask.filled[mask.X(px) + mask.Z(pz) * mask.n]) return true;
      if (!terrain.wet(px, pz) && terrain.altitude(px, pz) >= 2.8) return false;
      return !bridges.some((b) => {
        const dx = px - b.x, dz = pz - b.z;
        return Math.abs(dx * b.nz - dz * b.nx) < 1.8 && Math.abs(dx * b.nx + dz * b.nz) < b.width / 2 + 2;
      });
    } });
    const at = (i) => ({ x: x + g.x(i), z: z + g.z(i) });
    const id = (p) => g.id(p.x - x, p.z - z);
    const room = (p) => Math.max(Math.abs(p.x - x), Math.abs(p.z - z)) < extent ? g.clear[id(p)] / g.K : 0;
    function clear(p, q, r) {
      const steps = Math.max(1, Math.ceil(distance(p, q) * 2.5));
      for (let i = 0; i <= steps; i++) if (room({ x: mix(p.x, q.x, i / steps), z: mix(p.z, q.z, i / steps) }) < r) return false;
      return true;
    }
    return { x, z, at, id, room, clear, g };
  }
  function street(plot, enemy, gun, map, away, guard, sites) {
    var _a;
    const { origin: o } = plot, roads = [];
    function avenue(from, to, width) {
      const len = distance(from, to);
      if (len < 5) return;
      const u = (to.x - from.x) / len, v = (to.z - from.z) / len;
      for (const sign of [1, -1]) roads.push({ u: u * sign, v: v * sign, width, end: sign > 0 ? to : from, len, paved: true });
    }
    for (const { from, to, width } of plot.streetEnds || []) avenue(from, to, width);
    const works = ((_a = plot.program) == null ? void 0 : _a.traffic) && plot.columnSite;
    if (works) {
      const { angle: angle2, scale } = works, c = Math.cos(angle2) * scale, s = Math.sin(angle2) * scale;
      const at = ([x, z]) => ({ x: o.x + c * x + s * z, z: o.z + c * z - s * x });
      for (const { path, width } of plot.program.traffic) {
        for (let i = 1; i < path.length; i++) avenue(at(path[i - 1]), at(path[i]), width * scale);
      }
      if (plot.streets === "stable") {
        avenue(at([0, -22.4]), at([0, 22.4]), 4.9 * scale);
        avenue(at([-14, -3]), at([14, -3]), 3.7 * scale);
      }
    }
    const angle = Math.atan2(enemy.z - o.z, enemy.x - o.x);
    for (let i = 0; i < 24; i++) {
      const u = Math.cos(angle + i * Math.PI / 12), v = Math.sin(angle + i * Math.PI / 12);
      roads.push({ u, v, width: 2, end: { x: o.x + u * 23, z: o.z + v * 23 }, len: 36 });
    }
    const { g } = map;
    function approach(home) {
      var _a2;
      const p = (_a2 = home.people[2]) != null ? _a2 : home.people[0];
      const start = g.nearest(p.x - map.x, p.z - map.z, 0.62);
      if (start == null) return;
      const { dist } = g.field(start, 0.62);
      return (q) => {
        const route = dist[map.id(q)] / g.K;
        return Number.isFinite(route) ? route : 160 + distance(p, q);
      };
    }
    const advance = approach(away), response = approach(guard);
    if (!advance || !response) return;
    let best;
    for (const site of sites) {
      for (const sign of [-1, 1]) {
        const nx = sign * site.nx, nz = sign * site.nz;
        const frame = { x: site.x, z: site.z, nx, nz };
        if (depth(frame, enemy) > -2 || depth(frame, o) < 1) continue;
        for (const shift of [0, 1.5, -1.5, 3, -3]) {
          const centre = offset(frame, shift);
          const barrier = { ...centre, nx, nz, width: 5.55 * site.scale };
          for (const ahead of gun ? [14, 12, 10.5, 9.3] : [11.2, 9.2, 7.6, 6.1]) for (const behind of [3.4, 2.85]) {
            const A = offset(barrier, -ahead), D = offset(barrier, behind);
            if (!map.clear(A, D, 0.66) || map.room(A) < (gun ? 1.43 : 0.75)) continue;
            const value = 128 + ahead + behind - 10 * Math.abs(shift) - 0.24 * advance(A) - 0.32 * response(D);
            if (!best || value > best.value) best = {
              A,
              D,
              u: -nx,
              v: -nz,
              width: barrier.width,
              value,
              paved: true,
              barrier,
              shared: true
            };
          }
        }
      }
    }
    if (best) return best;
    for (const { u, v, width, end, len, paved } of roads) {
      const facing = (u * (enemy.x - o.x) + v * (enemy.z - o.z)) / (distance(o, enemy) || 1);
      if (facing < -0.2 && !(works && paved)) continue;
      for (const gap of gun ? [18, 16, 13] : [15, 12.6, 9.3, 7.6]) {
        for (let inset = gun ? -3 : 2; inset <= (gun ? works ? 11 : 7 : Math.min(20, len - 3)); inset += 2) {
          const point = (s) => ({ x: end.x - u * s, z: end.z - v * s });
          const A = point(inset), D = point(inset + gap);
          if (distance(A, o) > (gun ? 34 : 31) || distance(D, o) > 22 || distance(A, o) < distance(D, o) + 1) continue;
          if (!map.clear(A, D, 0.76)) continue;
          if (works && gun && paved && map.room(A) < 1.8) continue;
          const room = Math.min(3, map.room(A)) + Math.min(3.5, map.room(D));
          const C = point(inset + gap - Math.min(3.58, gap * 0.35));
          const barrier = { ...C, nx: -u, nz: -v };
          const homeSide = depth(barrier, enemy), townSide = depth(barrier, o);
          if (homeSide > -3) continue;
          const value = (paved ? works ? 37 : 20 : 0) + facing * 29 + room * 3 + width + gap * 0.65 - (works ? Math.max(0, distance(D, o) - 10) * 3 : 0) - Math.abs(inset - (gun ? 0 : 6)) * (gun ? 1.45 : 0.62) - Math.abs(distance(D, o) - 8) * 0.65 - advance(A) * 0.27 - response(D) * 0.61 + (gun ? Math.min(4, map.room(A)) * 3 : 0);
          const score = value + Math.min(townSide, 3) * 1.45 + Math.min(3, map.room(C)) * 2;
          if (!best || score > best.value) best = { A, D, u, v, width, value: score, paved, barrier };
        }
      }
    }
    if (!best) {
      for (let i = -21; i <= 21; i++) {
        const az = angle + i * Math.PI / 36;
        for (let r = 13; r <= 35; r += 2) {
          const D = { x: o.x + r * Math.cos(az), z: o.z + r * Math.sin(az) };
          if (map.room(D) < 0.64) continue;
          for (let j = -6; j <= 6; j++) {
            const a = az + j * Math.PI / 16, u = Math.cos(a), v = Math.sin(a);
            const gap = gun ? 12.55 : 11.4, A = { x: D.x + gap * u, z: D.z + gap * v };
            const barrier = { x: D.x + 3.15 * u, z: D.z + 3.15 * v, nx: -u, nz: -v };
            if (depth(barrier, enemy) > -4 || map.room(A) < (gun ? 1.25 : 0.8) || !map.clear(A, D, 0.63)) continue;
            const value = 4 * Math.min(map.room(A), 3) + 2 * Math.min(map.room(D), 3) + 3 * Math.min(map.room(barrier), 3) - 0.28 * advance(A) - 0.48 * response(D) - 0.8 * r - 0.7 * Math.abs(j) - 4 * Math.max(0, r - 27);
            if (!best || value > best.value) best = {
              A,
              D,
              u,
              v,
              width: Math.min(5.8, map.room(barrier) * 2),
              value,
              paved: false,
              barrier
            };
          }
        }
      }
    }
    return best;
  }
  function capture(model, horse, gun) {
    var _a, _b, _c;
    const { x, y, z } = model.position, yaw = model.rotation.y, size = model.scale.x;
    const c = Math.cos(yaw), s = Math.sin(yaw), d = model.userData;
    const people = [], n = (_a = d.slots) == null ? void 0 : _a.length;
    function person(a, scale, angle) {
      return {
        x: x + scale * (a.x * c + a.z * s),
        y: y + scale * (a.y || 0),
        z: z + scale * (a.z * c - a.x * s),
        yaw: yaw + angle
      };
    }
    if (gun) people.push({ x, y, z, yaw });
    else if (horse) {
      for (const h of model.children.slice(0, n)) {
        const p = person(h.position, size, h.rotation.y);
        people.push({ ...p, width: h.scale.x * size, height: h.scale.y * size });
      }
    } else {
      const scale = d.unit.scale.x * size;
      const flag = (_b = d.colours) == null ? void 0 : _b.root;
      people.push((flag == null ? void 0 : flag.visible) ? person(flag.position, scale, flag.rotation.y + flag.children[0].rotation.y) : person({ x: -36, z: -43 }, scale, 0));
      const officer = d.officer.actors[0];
      people.push(person(officer, scale, 0));
      for (const [i, actor] of d.squad.actors.entries()) {
        const k = Math.ceil(n / 2) - 1 - i + (d.slots[i].front ? 0 : n);
        people[k + 2] = person(actor, scale, actor.facing || 0);
      }
    }
    return { x, y, z, yaw, size, people, scale: gun || horse ? 0 : d.unit.scale.x * size, gunScale: gun ? d.scale : 0, flag: !!((_c = d.colours) == null ? void 0 : _c.root.visible) };
  }
  function deploy(map, base, enemy, home, horse, spacing, gun, barrier, side, fixed) {
    const { g, at, clear, room } = map;
    const radius = 0.62, anchor = map.id(base);
    let flow;
    if (fixed) flow = g.field(map.id(barrier), radius);
    else {
      const saved = g.clear.slice();
      try {
        for (let j = 0; j < g.clear.length; j++) {
          if (g.clear[j] && side * ((map.x + g.x(j) - barrier.x) * barrier.nx + (map.z + g.z(j) - barrier.z) * barrier.nz) < 1.45) g.clear[j] = 0;
        }
        flow = g.field(anchor, radius);
      } finally {
        g.clear.set(saved);
      }
    }
    const dir = face(base, enemy), u = Math.cos(dir), v = -Math.sin(dir);
    const occupied = [], spots = fixed != null ? fixed : gun ? [base] : [], available = (i) => Number.isFinite(flow.dist[i]);
    const order = fixed || gun ? [] : horse ? home.people.map((_, i) => i) : home.people.slice(2).map((_, i) => i + 2).concat(1, 0);
    for (const [j, i] of order.entries()) {
      const forward = horse ? j === 0 : j < Math.ceil((order.length - 2) / 2);
      const setback = horse ? j * 6.2 : j < 2 ? 0 : 2.62 * Math.floor(j / 2);
      const lateral = horse ? 0 : (j % 2 ? 1 : -1) * (j < 2 ? 1.21 : 1.33);
      const ideal = { x: base.x - u * setback - v * lateral, z: base.z - v * setback + u * lateral };
      let best, cost = Infinity;
      for (let h = -20; h <= 20; h++) for (let l = -20; l <= 20; l++) {
        const index = anchor + h * g.N + l, p = at(index), space = room(p);
        if (space < radius || !available(index)) continue;
        const ahead = (p.x - base.x) * u + (p.z - base.z) * v;
        const behind = side * depth(barrier, p);
        if (ahead > 1.39 || behind < (horse ? 3.8 : 2.03)) continue;
        let value = distance(p, ideal) + Math.max(0, (horse ? 1.8 : 1.22) - space) * 6;
        if (!horse && j < 2 && side === 1) value += Math.abs(behind - 2.73) * 2;
        if (!horse && j >= 2 && i >= 2) value += Math.max(0, space - 1.85) * 1.31;
        if (value >= cost) continue;
        for (const q of occupied) {
          const min = horse ? Math.hypot(((p.x - q.x) * u + (p.z - q.z) * v) * 0.51, (p.x - q.x) * v - (p.z - q.z) * u) : distance(p, q);
          value += Math.max(0, spacing - min) * 35;
        }
        if (value >= cost) continue;
        if (!clear(base, p, radius)) value += 15;
        if (!clear(p, enemy, radius)) value += forward ? 26 : 9;
        if (horse && !clear({ x: p.x - u * 3.1, z: p.z - v * 3.1 }, { x: p.x + u * 3.75, z: p.z + v * 3.75 }, 0.84)) value += 19;
        if (value < cost) {
          cost = value;
          best = p;
        }
      }
      if (!best) return;
      occupied.push(best);
      spots[i] = best;
    }
    const tracks = [];
    for (const [i, homePoint] of home.people.entries()) {
      const q = spots[i];
      let p = homePoint;
      if (!fixed && side * depth(barrier, p) < 1.45) {
        if (side === 1) p = { ...p, ...q, y: barrier.y, yaw: face(q, enemy) };
        else {
          const j = g.nearest(p.x - map.x, p.z - map.z, radius, available);
          if (j == null) return;
          p = { ...p, ...at(j) };
        }
      }
      const start = g.nearest(p.x - map.x, p.z - map.z, radius, available);
      if (start == null) return;
      let route, throat, postDistance;
      if (fixed) {
        const half = (sign) => {
          const end = sign > 0 ? start : map.id(q);
          return g.trace(end, flow, radius).map(at).slice(0, -1);
        };
        const wing = (horse || gun ? 0 : i % 2 ? 0.68 : -0.68) * Math.min(1, barrier.width / 5.6);
        const mouth = offset(barrier, 0, wing);
        throat = clear(offset(mouth, -1), offset(mouth, 1), radius) ? mouth : barrier;
        route = [...half(1), offset(throat, 1.05), throat, offset(throat, -1.05), ...half(-1).reverse()];
      } else {
        route = g.trace(start, flow, radius).map(at);
        const cut = route.findIndex((x) => clear(x, q, radius));
        if (cut >= 0) route.length = cut + 1;
        else route.push(...g.trace(map.id(q), flow, radius).reverse().map(at));
        if (route.length > 1 && clear(p, route[1], radius)) route.shift();
      }
      const points = [p, ...route, q];
      let length = 0;
      const legs = [];
      for (let k = 1; k < points.length; k++) {
        const a = points[k - 1], b = points[k], span = distance(a, b);
        if (span < 0.04) continue;
        legs.push({ a, b, span, start: length, yaw: face(a, b) });
        length += span;
        if (b === throat) postDistance = length;
      }
      tracks.push({ legs, length, p, q, yaw: face(q, enemy), postDistance });
    }
    return { base, dir, home, horse, gun, tracks };
  }
  function sample(track, t, back, height) {
    const { p, q, yaw, legs, length } = track;
    const travel = length * t;
    if (!legs.length) return { ...q, y: height(q.x, q.z), walk: 0, yaw, travel };
    const j = legs.findIndex((l2) => l2.start + l2.span >= travel);
    const k = j < 0 ? legs.length - 1 : j, l = legs[k];
    const f = clamp((travel - l.start) / l.span);
    const x = mix(l.a.x, l.b.x, f), z = mix(l.a.z, l.b.z, f);
    let heading = l.yaw;
    const prior = legs[k - 1], next = legs[k + 1];
    if (prior && f < 0.5) heading = turn(prior.yaw, heading, 0.5 + 0.5 * ease(f * l.span / Math.min(1, l.span * 0.5)));
    if (next && f > 0.5) heading = turn(next.yaw, heading, 0.5 + 0.5 * ease((1 - f) * l.span / Math.min(1, l.span * 0.5)));
    const a = ease(t / 0.085), b = ease((1 - t) / 0.11);
    heading = turn(p.yaw, heading + (back ? Math.PI : 0), a);
    return {
      x,
      y: mix(p.y, height(x, z), a),
      z,
      yaw: turn(yaw, heading, b),
      travel,
      walk: a * b * clamp(length / 5)
    };
  }
  function create(env, modelFor, height, scale, view) {
    let plan;
    const team = (id) => plan == null ? void 0 : plan.teams.get(id);
    function clear() {
      if (!plan) return;
      plan = null;
      view.sync();
    }
    function begin(st, a, d, now, speed, sites = []) {
      var _a;
      const plot = env.plots.get(d.cell);
      const A = modelFor(a.id), D = modelFor(d.id), gun = a.category === "artillery", horse = a.category === "cavalry";
      if (!A || !(D == null ? void 0 : D.userData.squad) || !(plot == null ? void 0 : plot.yard) || (gun ? !A.userData.bore && !A.userData.salvo : horse ? !A.userData.cues : !A.userData.squad || A.userData.kind === 5)) return;
      const enemy = B.point(a.cell, st.width), map = survey(a, d, st, env);
      const moving = capture(A, horse, gun), defending = capture(D, false, false);
      const lane = street(plot, { x: enemy.x, z: enemy.y }, gun, map, moving, defending, sites);
      if (!lane) return;
      const barrier = lane.barrier;
      barrier.aim = lane.A;
      (_a = barrier.width) != null ? _a : barrier.width = Math.min(7.2, Math.max(3.6, 2 * map.room(barrier) + 0.75));
      barrier.y = Math.max(height(barrier.x, barrier.z), plot.origin.y + 0.19);
      const away = deploy(map, lane.A, lane.D, moving, horse, horse ? 3.4 : 2.8, gun, barrier, -1);
      const guard = deploy(map, lane.D, lane.A, defending, false, 2.65, false, barrier, 1);
      if (!away || !guard) return;
      barrier.keepClear = [...away.tracks, ...guard.tracks].map((t) => t.q);
      const teams = /* @__PURE__ */ new Map([[a.id, { ...away, cell: a.cell }], [d.id, { ...guard, cell: d.cell }]]);
      const length = Math.max(...[...away.tracks, ...guard.tracks].map((r) => r.length));
      const duration = Math.min(2850, Math.max(1160, 590 + length * 24)) / speed;
      const size = Math.min(0.088, 0.075 + lane.width * 23e-4);
      const floor = (x, z) => Math.max(height(x, z), plot.origin.y + 0.39 * ease((30 - Math.hypot(x - plot.origin.x, z - plot.origin.z)) / 6));
      const rush = horse && /\.(?:light|heavy)_cavalry\./.test(a.profile);
      plan = { teams, cell: d.cell, defender: d.id, now, speed, duration, lane, barrier, size, floor, map, progress: 0, rush };
      return duration;
    }
    function occupy(f, a, now) {
      const last = f.teams.get(a.id), model = modelFor(a.id);
      if (!last || !model) return;
      const { horse, gun } = last;
      const home = capture(model, horse, gun);
      const marks = last.tracks.map((t2) => t2.q);
      if (home.people.length !== marks.length) return;
      const t = deploy(f.map, f.lane.A, f.lane.D, home, horse, 0, gun, f.barrier, -1, marks);
      if (!t) return;
      const light = f.rush && a.profile.includes(".light_cavalry.");
      const pace = f.rush ? light ? 51 : 61 : horse ? 36 : gun ? 68 : 40;
      const queue = t.tracks.slice().sort((p, q) => p.length - p.postDistance - (q.length - q.postDistance));
      let next = 0, total = 0;
      for (const track of queue) {
        const approach = (track.length - track.postDistance) * pace;
        track.delay = Math.max(0, next - approach);
        track.span = track.length * pace;
        next = track.delay + approach + (f.rush ? pace * 7.55 : horse ? 298 : 112);
        total = Math.max(total, track.delay + track.span);
      }
      const teams = /* @__PURE__ */ new Map([[a.id, { ...t, cell: a.cell }]]);
      const duration = Math.min(f.rush ? 4650 : 3450, Math.max(1260, total)) / f.speed;
      plan = { ...f, teams, back: now, passage: total, duration: duration / 0.84 };
      if (f.rush) {
        const lead = queue[0];
        const reach = Math.min(2.95, (lead.length - lead.postDistance) * 0.63);
        plan.contact = (lead.length - lead.postDistance - reach) * pace / total * duration;
        for (const track of queue) track.throat = track.delay + (track.length - track.postDistance) * pace;
        plan.pace = pace;
        teams.set(f.defender, f.teams.get(f.defender));
      }
      return duration;
    }
    function sync(st, now, motions, skip) {
      if (!plan) return false;
      if (skip) {
        clear();
        return true;
      }
      const f = plan;
      for (const [id, t] of f.teams) {
        if (motions.has(id) || !st.units.some((u) => u.id === id && u.cell === t.cell)) f.teams.delete(id);
      }
      if (!f.teams.size) {
        clear();
        return true;
      }
      const returning = f.back != null;
      f.progress = returning ? 1 - clamp((now - f.back) / (f.duration * 0.84)) : clamp((now - f.now) / f.duration);
      if (returning && !f.progress && !f.teams.has(f.defender)) {
        clear();
        return true;
      }
      const focus = [{ x: f.barrier.x, y: f.barrier.y + 1.4, z: f.barrier.z, radius: 5 }];
      for (const [id, t] of f.teams) {
        const back = returning && id !== f.defender;
        const u = id === f.defender ? returning ? 1 : clamp(f.progress / 0.8) : f.progress, home = t.home, k = ease(u / 0.35);
        const people = t.tracks.map((track, i) => {
          const lag = (t.gun || t.horse ? i : i < 2 ? 3 + i : i - 2) * 0.032;
          const raw = clamp((u - lag) / (1 - lag));
          const step = back ? 1 - clamp(((1 - u) * f.passage - track.delay) / track.span) : raw * 0.64 + 0.36 * ease(raw);
          const p = sample(track, step, back, f.floor);
          if (!back && !t.gun && !t.horse && i >= 2) {
            const defending = id === f.defender;
            const shelter = defending || f.map.room(track.q) < 2.5;
            if (shelter) p.cover = ease((step - 0.68) / 0.32) * (defending ? i % 2 ? 0.96 : 0.75 : 0.66);
          }
          if (t.horse) {
            if (back && f.rush) {
              const gap = ((1 - u) * f.passage - track.throat) / f.pace;
              p.gap = gap;
              const leap = ease((gap + 3.75) / 3.95) * (1 - ease((gap - 0.2) / 3.9));
              p.y += leap * 0.72;
              p.walk *= 0.64 + 0.36 * ease((gap + 10) / 5) * (1 - ease((gap - 4) / 7));
            }
            p.width = mix(track.p.width, f.size / 2.6, k);
            p.height = mix(track.p.height, f.size / 2.6 * 1.08, k);
          }
          if (t.gun || t.horse || i >= 2) focus.push({ x: p.x, z: p.z, y: p.y + 2.7, radius: 6.4 });
          return p;
        });
        const leader = people[t.gun || t.horse ? 0 : 2];
        if (t.gun) {
          const { x: x2, y: y2, z: z2, yaw: yaw2, walk: walk2 } = leader;
          t.pose = { x: x2, z: z2, scale: mix(home.size, f.size / home.gunScale, ease(u / 0.19)) };
          t.court = {
            streetFight: true,
            entryPass: back,
            progress: u,
            entryAim: f.barrier,
            angle: yaw2 + Math.PI / 2,
            yaw: yaw2,
            y: y2,
            walk: walk2,
            blend: 1,
            route: t
          };
          continue;
        }
        const close = ease((u - 0.76) / 0.24);
        const axis = (key) => mix(mix(home[key], leader[key], k), t.base[key], close);
        const x = axis("x"), z = axis("z"), y = mix(home.y, f.floor(x, z), k);
        const yaw = turn(turn(home.yaw, leader.yaw, k), t.dir, close);
        const walk = Math.max(...people.map((p) => p.walk));
        t.pose = { x, z, scale: mix(home.size, scale, k) };
        t.court = {
          streetFight: true,
          entryPass: back,
          rush: f.rush,
          progress: u,
          angle: yaw + Math.PI / 2,
          yaw,
          y,
          walk,
          blend: 1,
          file: 0,
          show: 0,
          column: { weight: 1, placement: 1, people, size: mix(home.scale, f.size, k), flag: home.flag ? 1 : k }
        };
      }
      view.sync(f.cell, focus, ease(f.progress / 0.35));
      return true;
    }
    function place(id, pose) {
      const t = team(id);
      if (!(t == null ? void 0 : t.court)) return;
      Object.assign(pose, t.pose);
      return t.court;
    }
    return { clear, begin, occupy, sync, place, team, get current() {
      return plan;
    } };
  }
  return { create };
})();
;
"use strict";
window.GloryBreach = (T, scene, discard) => {
  const pi = Math.PI, clamp = (t) => Math.max(0, Math.min(1, t));
  const transform = new T.Object3D(), joint = new T.Object3D(), matrix = new T.Matrix4(), color = new T.Color();
  let live;
  function build(root, seed) {
    const batches = [], chunks = [];
    let state = seed | 0;
    const random = () => (state = Math.imul(state, 1664525) + 1013904223 >>> 0) / 4294967296;
    function batch(geometry, capacity) {
      const mesh = new T.InstancedMesh(geometry, new T.MeshLambertMaterial(), capacity);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.count = 0;
      root.add(mesh);
      batches.push(mesh);
      return mesh;
    }
    const wood = batch(new T.BoxGeometry(), 176);
    const barrels = batch(new T.CylinderGeometry(0.5, 0.5, 1, 12), 16);
    const cloth = batch(new T.IcosahedronGeometry(0.5, 1), 10);
    const iron = 4340278, oak = 9459246, cut = 14789479;
    let chunk;
    function part(x, y, z, u, v, w, rx, ry, rz, h, delay = 0) {
      chunk = { x, y, z, u, v, w, rx, ry, rz, h, delay, duration: 0.44 + random() * 0.16, items: [] };
      chunks.push(chunk);
    }
    function item(mesh, c, x, y, z, w, h, d, rz = 0, ry = 0) {
      joint.position.set(x, y, z);
      joint.scale.set(w, h, d);
      joint.rotation.set(0, ry, rz);
      joint.updateMatrix();
      const id = mesh.count++;
      mesh.setColorAt(id, color.setHex(c));
      chunk.items.push({ mesh, id, local: joint.matrix.clone() });
    }
    for (const side of [-1, 1]) {
      part(side * 0.88, 0.77, 0, side * 2.1, 0.119, side * 0.71, 0.03, side * 1.507, side * 0.025, 0.98);
      for (let j = 0; j < 4; j++) item(wood, j % 2 ? 7684394 : oak, 0, 0, (j - 1.5) * 0.336, 1.74, 0.19, 0.322);
      for (const face of [-1, 1]) {
        const z = face * 0.646;
        for (let j = 0; j < 3; j++) {
          part(
            side * 0.88,
            1.03 + j * 0.288,
            z,
            side * (1.79 + j * 0.34),
            0.323 + 0.165 * (face + 1) * 0.5,
            side * (0.62 + random() * 0.33),
            face * 1.58,
            side * 1.58,
            0.142 * side,
            1.35 - j * 0.17,
            0.02 * j
          );
          item(wood, j === 1 ? 8864548 : 10775100, 0, 0, 0, 1.74, 0.264, 0.135);
          item(wood, cut, -side * 0.84, 0, 0, 0.069, 0.258, 0.14);
          item(wood, iron, side * 0.58, 0, 0, 0.144, 0.274, 0.176);
          item(wood, 11244660, side * 0.58, 0, face * 0.1, 0.076, 0.076, 0.045);
        }
      }
      part(0, 0.72, side * 0.827, side * 2.1, 0.144, -side * 1.02, side * 1.5, 0.17, -side * 3.28, 0.51, 0.048);
      for (let j = 0; j < 16; j++) {
        const a = j * pi / 8, c = Math.cos(a), s = Math.sin(a);
        item(wood, iron, c * 0.677, s * 0.677, 0, 0.105, 0.282, 0.165, a);
        item(wood, oak, c * 0.599, s * 0.599, 0, 0.09, 0.249, 0.125, a);
        if (j % 2 === 0) item(wood, 11826496, c * 0.304, s * 0.304, 0, 0.586, 0.09, 0.097, a);
      }
      item(wood, iron, 0, 0, 0, 0.292, 0.284, 0.292, pi / 4);
      item(wood, cut, 0, 0, side * 0.13, 0.128, 0.13, 0.083);
      part(side * 2.244, 0.756, -side * 0.267, side * 2.12, 1.06, side * 0.78, side * 1.57, side < 0 ? 0.38 : -0.17, 0.16, 0.32, 0.12);
      item(barrels, 9918247, 0, 0, 0, 1, 1.51, 1);
      for (const y of [-0.58, 0, 0.58]) item(barrels, iron, 0, y, 0, 1.041, 0.1, 1.041);
      item(barrels, 13210454, 0, 0.761, 0, 0.882, 0.035, 0.882);
      item(wood, 6766635, 0, 0.79, 0, 0.76, 0.032, 0.036, 0, 0.24);
      part(side * 2.03, 1.26, side * 0.42, side * 2.61, 0.24, -side * 0.16, -1.52, -side * 0.23, 0, 0.34, 0.09);
      item(wood, 6109476, 0, 0, 0, 0.226, 2.53, 0.238, side * 0.24);
      item(wood, cut, -side * 0.286, 1.18, 0, 0.215, 0.18, 0.229, side * 0.24);
    }
    const stacks = [0, 0];
    for (let row = 0; row < 2; row++) for (let j = 0; j < 4 - row; j++) {
      const x = (j - 1.5 + row * 0.5) * 0.85, side = x > 0 ? 1 : -1;
      const h = stacks[side < 0 ? 0 : 1]++;
      part(
        x,
        1.89 + row * 0.405,
        random() * 0.11,
        side * (2.01 + 0.22 * random()),
        0.57 + 0.392 * Math.floor(h / 2),
        -side * (h % 2 ? 0.56 : 1.32),
        0.23,
        side * 0.12,
        side * pi,
        1.14 + random() * 0.81,
        0.018 + random() * 0.075
      );
      item(cloth, j % 2 ? 12296825 : 13810839, 0, 0, 0, 1.14, 0.594, 1.02, 0.12 * random(), 0.19 * random());
    }
    for (let i = 0; i < 23; i++) {
      const side = i % 2 ? 1 : -1;
      part(
        side * random(),
        0.87 + random() * 0.73,
        random() * 0.42,
        side * (1.82 + 0.66 * random()),
        0.079,
        random() * 2.7 - 1.12,
        pi * (1 + Math.floor(4 * random())),
        random() * pi,
        side * pi,
        0.96 + random() * 3.06,
        0.018 * random()
      );
      item(wood, i % 3 ? cut : oak, 0, 0, 0, 0.13 + random() * 0.53, 0.073, 0.077);
      chunk.splinter = true;
    }
    const { mesh: mist, puff } = GloryLoss.haze(T, root, 24);
    function pose(t, mounted = false) {
      const elapsed = mounted ? t * 1.62 : t;
      for (const p of chunks) {
        const q = clamp((elapsed - p.delay) / p.duration), bounce = clamp((elapsed - p.delay - p.duration) / 0.22);
        const slide = q * (1.29 - 0.29 * q), tilt = q + 0.061 * Math.sin(pi * bounce);
        const y = p.y + (p.v - p.y) * q + (mounted ? 2 : 4) * p.h * q * (1 - q) + 0.48 * p.h * bounce * (1 - bounce);
        transform.position.set(p.x + (p.u - p.x) * slide, y, p.z + (p.w - p.z + (mounted ? 1.21 : 0)) * slide);
        transform.rotation.set(p.rx * tilt, p.ry * tilt, p.rz * tilt, "YXZ");
        transform.scale.setScalar(p.splinter && q === 0 ? 0 : 1);
        transform.updateMatrix();
        for (const { mesh, id, local } of p.items) mesh.setMatrixAt(id, matrix.multiplyMatrices(transform.matrix, local));
      }
      for (const mesh of batches) mesh.instanceMatrix.needsUpdate = true;
      mist.count = 0;
      if (!mounted && t > 0 && t < 0.154) puff(0, 1.32, -0.64, 2, 1.88, 0.1, 16764008, 0.97 * (1 - t / 0.154));
      for (let i = 0; i < 18; i++) {
        const delay = i < 10 ? i % 3 * 0.035 : 0.45 + i % 4 * 0.046;
        const u = clamp((t - delay) / (1.2 - delay));
        if (!u || u >= 1) continue;
        const side = i % 2 ? 1 : -1, s = i * 0.73, fine = i < 10;
        const x = side * (fine ? 0.45 + 1.66 * u : 2) + 0.32 * Math.sin(s + u);
        const radius = (fine ? 1.17 : 0.75) + u * (fine ? 1.32 : 1.05);
        puff(
          x,
          (fine ? 1.25 : 0.24) + u * (1.81 + 0.73 * Math.sin(s)),
          Math.cos(2 * s) + u * 0.81,
          radius,
          radius * 0.82,
          s + side * u,
          i % 3 ? 13218708 : 9995124,
          0.61 * (1 - u) * clamp(9 * u)
        );
      }
      mist.visible = mist.count > 0;
      if (mist.visible) mist.instanceMatrix.needsUpdate = mist.instanceColor.needsUpdate = true;
    }
    pose(0);
    return { root, pose, batches: [...batches, mist] };
  }
  function begin(point, width, seed) {
    clear();
    const root = new T.Group(), k = Math.max(2, Math.min(10, width || 5.6)) / 5.6;
    root.name = "Breachable street cart";
    root.position.set(point.x, point.y, point.z);
    root.rotation.y = Math.atan2(point.nx, point.nz);
    root.scale.set(k, Math.min(1.19, 0.88 + 0.27 * k), 1);
    live = build(root, seed);
    scene.add(root);
    return root;
  }
  function breakAt(now, speed = 1, mounted = false) {
    if (!live) return 0;
    live.start = now;
    live.speed = speed;
    live.mounted = mounted;
    live.running = true;
    return 1200 / speed;
  }
  function sync(time) {
    if (!(live == null ? void 0 : live.running)) return false;
    const t = Math.max(0, time - live.start) * live.speed / 1e3;
    live.pose(t, live.mounted);
    if (t >= 1.2) live.running = false;
    return true;
  }
  function clear() {
    if (!live) return;
    for (const mesh of live.batches) mesh.dispose();
    discard(live.root);
    live = null;
  }
  return { begin, breakAt, sync, clear, get moving() {
    return !!(live == null ? void 0 : live.running);
  } };
};
