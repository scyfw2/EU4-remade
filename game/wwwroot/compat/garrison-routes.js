"use strict";
window.GloryGarrisonRoutes = /* @__PURE__ */ (() => {
  const clamp = (t) => Math.min(1, Math.max(0, t)), mix = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => (t = clamp(t), t * t * (3 - 2 * t));
  const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  const angleAt = (a, b) => -Math.atan2(b.z - a.z, b.x - a.x);
  const radial = (o, a, r) => ({ x: o.x + r * Math.cos(a), z: o.z + r * Math.sin(a) });
  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const depart = 0.08, halt = 0.64, dressed = 0.755, enlarge = 0.78;
  const scaleAt = (t) => smooth((t - enlarge) / (1 - enlarge));
  function coast(height, o, a, r) {
    const q = radial(o, a, r), dx = Math.cos(a), dz = Math.sin(a);
    let cost = 0;
    for (const [u, v, w] of [[0, 0, 8], [-6, 0, 2], [5, 0, 2], [0, 9, 1], [0, -9, 1], [5, -6, 1], [5, 6, 1]]) {
      const h = height(q.x + u * dx - v * dz, q.z + u * dz + v * dx);
      cost += w * (h < 2.8 ? 22 : Math.abs(h - o.y) * 0.35);
    }
    return cost;
  }
  function street(points) {
    let length = 0;
    const stops = points.map((p, i) => ({ x: p.x, z: p.z, d: i ? length += distance(p, points[i - 1]) : 0 }));
    function at(t) {
      const d = clamp(t) * length;
      let i = 1;
      while (i < stops.length - 1 && stops[i].d < d) i++;
      const p = stops[i - 1], q = stops[i], k = clamp((d - p.d) / Math.max(1e-3, q.d - p.d));
      return { x: mix(p.x, q.x, k), z: mix(p.z, q.z, k) };
    }
    return { length, at };
  }
  function exit(plot, post, height) {
    var _a, _b, _c, _d, _e;
    if (post.route) return post.route;
    const o = plot.origin, g = WatchStreets(plot.mesh, plot.streets, 1.5);
    const home = g.nearest(post.x - o.x, post.z - o.z, 0.6);
    const flow = g.field(home, 0.56);
    let best;
    const front = Math.PI / 2 - (((_a = window.Glory3D) == null ? void 0 : _a.yaw) || 0) * Math.PI / 180;
    const pitch = ((_c = (_b = window.Glory3D) == null ? void 0 : _b.pitch) != null ? _c : 43) * Math.PI / 180;
    const dx = Math.cos(front), dz = Math.sin(front), rise = 1 / Math.tan(pitch);
    function occlusion(i) {
      if (!pitch) return 0;
      let hidden = 0, count = 0;
      for (let j = i; j !== -1; j = flow.prev[j]) {
        const x = g.x(j), z = g.z(j), eye = g.y[j] + 1.9;
        count++;
        for (let d = 1; d < 22; d++) {
          const px = x + d * dx, pz = z + d * dz;
          if (Math.abs(px) > 40 || Math.abs(pz) > 40) break;
          if (g.y[g.id(px, pz)] > eye + d * rise) {
            hidden++;
            break;
          }
        }
      }
      return 68 * hidden / count;
    }
    for (let j = 0; j < 36; j++) {
      const a2 = j * Math.PI / 18, screen = turn(front, a2);
      for (const radius2 of [26, 29, 31]) {
        const x = radius2 * Math.cos(a2), z = radius2 * Math.sin(a2), i = g.id(x, z);
        if (!isFinite(flow.dist[i])) continue;
        const room = g.clear[i] / g.K;
        const score = 0.42 * flow.dist[i] / g.K + coast(height, o, a2, radius2) + occlusion(i) + Math.abs(Math.abs(screen) - 0.98) * 23 + Math.max(0, 10 - room) * 5 + Math.abs(28 - radius2) * 1.4;
        if (!best || score < best.score) best = { score, a: a2, radius: radius2, i };
      }
    }
    const a = (_d = best == null ? void 0 : best.a) != null ? _d : Math.atan2(plot.apron.v, plot.apron.u), radius = (_e = best == null ? void 0 : best.radius) != null ? _e : 27;
    const gate = radial(o, a, radius);
    const via = best ? g.trace(best.i, flow, 0.56).reverse().slice(1, -1).map((i) => ({ x: o.x + g.x(i), z: o.z + g.z(i) })) : [];
    const lane = street([post, ...via, gate]);
    const n = Math.max(2, Math.ceil(lane.length * 1.5));
    const levels = new Float32Array(n + 1);
    for (let j = 1; j < n; j++) {
      const p = lane.at(j / n), h = height(p.x, p.z), deck = g.surface(p.x - o.x, p.z - o.z);
      levels[j] = deck > 0 ? Math.max(h, o.y + deck) : h;
    }
    levels[0] = post.y;
    levels[n] = height(gate.x, gate.z);
    function floor(t) {
      const k = t * n, i = Math.min(n - 1, Math.floor(k));
      return mix(levels[i], levels[i + 1], k - i);
    }
    return post.route = { lane, floor, a, radius, gate, origin: o };
  }
  function advance(route, target, height, otherTown) {
    const { a, radius, origin: o } = route;
    const toward = Math.atan2(target.y - o.z, target.x - o.x);
    let best;
    for (let j = 0; j < 48; j++) {
      const b = j * Math.PI / 24, arc2 = turn(a, b), alignment = Math.cos(toward - b);
      if (alignment < (otherTown ? 0.09 : 0.19) || alignment > (otherTown ? 0.54 : 0.93)) continue;
      for (const r2 of [30, 33, 35]) {
        const travel2 = Math.hypot(arc2 * radius, r2 - radius);
        const cost = coast(height, o, b, r2) + Math.abs(travel2 - 15) * 0.43 + Math.abs(alignment - (otherTown ? 0.44 : 0.78)) * 16 + Math.max(0, 10 - travel2) * 2 + Math.abs(r2 - 32) * 0.6;
        if (!best || cost < best.cost) best = { arc: arc2, r: r2, travel: travel2, cost };
      }
    }
    const { arc, r, travel } = best;
    const at = (t) => radial(o, a + arc * clamp(t), mix(radius, r, clamp(t)) + Math.sin(Math.PI * clamp(t)) * Math.min(3, travel * 0.09));
    return { length: travel, at, face: angleAt(at(1), { x: target.x, z: target.y }) };
  }
  function sample(route, sortie, t, reverse, homeYaw) {
    const forward = t > 1 && sortie, track = forward ? sortie : route.lane;
    const u = forward ? t - 1 : Math.min(1, t), p = smooth(forward ? u : (u - depart) / (halt - depart));
    const pos = track.at(p), from = track.at(p - 0.072), to = track.at(p + 0.072);
    const dressing = smooth((u - 0.62) / (dressed - 0.62));
    const file = forward ? 0 : smooth(u / 0.15) * (1 - dressing);
    const walk = forward ? smooth(u / 0.18) * smooth((1 - u) / 0.2) : smooth(u / 0.065) * (1 - dressing);
    const rank = -route.a, first = forward ? rank : homeYaw, last = forward ? sortie.face : rank;
    const heading = angleAt(from, to) + (reverse ? Math.PI : 0);
    let yaw = first + turn(first, heading) * smooth(u / (forward ? 0.23 : 0.15));
    yaw += turn(yaw, last) * (forward ? smooth((u - 0.72) / 0.28) : dressing);
    return { ...pos, scale: scaleAt(t), y: forward ? void 0 : route.floor(p), walk, file, yaw };
  }
  return { exit, advance, sample, scaleAt };
})();
