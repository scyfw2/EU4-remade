"use strict";
window.GloryGarrisonRoutes = /* @__PURE__ */ (() => {
  const clamp = (t) => Math.min(1, Math.max(0, t)), mix = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => (t = clamp(t), t * t * (3 - 2 * t));
  const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  const angleAt = (a, b) => -Math.atan2(b.z - a.z, b.x - a.x);
  const radial = (o, a, r) => ({ x: o.x + r * Math.cos(a), z: o.z + r * Math.sin(a) });
  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const inHex = (x, z, pad = 0) => Math.abs(x) <= 32 - pad && Math.abs(z) + Math.abs(x) * 0.5625 <= 36 - pad;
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
  function approach(plot, source, terrain) {
    const o = plot.origin, dx = source.x - o.x, dz = source.y - o.z, d = Math.hypot(dx, dz) || 1;
    let best;
    for (const { to, from, width } of plot.streetEnds || []) {
      const x = to.x - o.x, z = to.z - o.z, r = Math.hypot(x, z), len = distance(to, from);
      const u = (to.x - from.x) / len, v = (to.z - from.z) / len;
      const facing = (x * dx + z * dz) / (r * d), exit2 = (u * dx + v * dz) / d;
      if (len < 3 || r < 14 || facing < 0.18 || exit2 < 0.05 || u * x + v * z < r * 0.33) continue;
      const clear = [1, 4, 7].every((k) => !terrain.wet(to.x + u * k, to.z + v * k) && terrain.altitude(to.x + u * k, to.z + v * k) >= 2.8);
      if (!clear) continue;
      const score = 42 * facing + 10 * exit2 + width + Math.min(32, r) * 0.56;
      if (!best || best.score < score) best = { x: to.x, z: to.z, u, v, score };
    }
    return best;
  }
  function homeSide(st, cell, sites, enemy) {
    const home = Ew4Battlefield.point(cell, st.width), limits = [];
    for (const site of sites || []) {
      const other = site.a === cell ? site.b : site.b === cell ? site.a : null;
      if (other == null || enemy != null && other !== enemy) continue;
      const p = Ew4Battlefield.point(other, st.width);
      const dx = p.x - home.x, dz = p.y - home.y, d = Math.hypot(dx, dz), u = dx / d, v = dz / d;
      const stop = Math.min(d / 2, (site.x - home.x) * u + (site.z - home.y) * v);
      limits.push({ u, v, stop });
      const sign = site.nx * u + site.nz * v < 0 ? -1 : 1;
      const a = sign * site.nx, b = sign * site.nz;
      limits.push({ u: a, v: b, stop: (site.x - home.x) * a + (site.z - home.y) * b });
    }
    if (limits.length === 0) return;
    return (x, z, pad) => limits.every((l) => (x - home.x) * l.u + (z - home.y) * l.v <= l.stop - pad);
  }
  function grounds(st, cell, branch, preferred, { plots, terrain, districts, woods, streetSkirmish }, mouth, crossing) {
    var _a, _b, _c;
    const plot = plots.get(cell), o = plot.origin, home = Ew4Battlefield.point(cell, st.width);
    const side = branch === "foot" && homeSide(st, cell, streetSkirmish == null ? void 0 : streetSkirmish.sites, (_a = crossing == null ? void 0 : crossing.pair.find((u) => u.cell !== cell)) == null ? void 0 : _a.cell);
    const reach = crossing ? Math.max(48, distance(o, crossing.end) + 14, crossing.reach || 0) : 42 + Math.hypot(home.x - o.x, home.y - o.z);
    const mask = crossing ? GloryRiverBlocks.grid(o.x, o.z, 4 * Math.ceil(reach + 3)) : GloryRiverBlocks.grid(home.x, home.y, 180);
    const nearby = (p) => p && distance(o, p.origin) < (crossing ? reach + 52 : 96);
    for (const p of plots.values()) if (nearby(p)) {
      if (p !== plot) mask.stamp(p.mesh, p.origin.y + 1.38);
      for (const a of p.outskirts || []) mask.footprint(a, true, 0.5);
    }
    for (const g of districts.groups) if (g.cells.includes(cell) || crossing && g.cells.some((i) => nearby(plots.get(i)))) {
      if (g.mesh) mask.stamp(g.mesh, o.y + 1.52);
      for (const t of g.ornaments || []) mask.lane(t.x, t.z, t.x, t.z, t.r + 0.25);
    }
    if (branch === "foot") (_b = streetSkirmish == null ? void 0 : streetSkirmish.reserve) == null ? void 0 : _b.call(streetSkirmish, mask);
    if (crossing) {
      for (const u of st.units) if (u.layer !== "air" && !crossing.pair.includes(u)) {
        const p = Ew4Battlefield.point(u.cell, st.width);
        if (Math.hypot(p.x - o.x, p.y - o.z) < reach + 25) mask.lane(p.x, p.y, p.x, p.y, u.category === "fort" ? 26 : 12);
      }
      for (const i of crossing.cells)
        for (const p of (woods == null ? void 0 : woods.stems(i)) || []) mask.lane(p.x, p.z, p.x, p.z, p.r + 0.8);
    }
    const faces = [];
    for (let i = 0; i < 6; i++) {
      const id = Ew4Battlefield.neighbor(cell, i, st.width, st.height);
      if (!(id >= 0) || !st.cells[id]) continue;
      const p = Ew4Battlefield.point(id, st.width);
      const dx = p.x - home.x, dz = p.y - home.y, d = Math.hypot(dx, dz);
      const occupied = ((_c = plots.get(id)) == null ? void 0 : _c.yard) || st.cells[id].buildingKind === "port";
      faces.push({ u: dx / d, v: dz / d, cost: occupied ? 38 : st.cells[id].sea ? 4 : 0 });
    }
    return function survey(angle, scale) {
      const c = Math.cos(angle), s = Math.sin(angle);
      function inside(u, v, pad) {
        const x = o.x + scale * (c * u + s * v), z = o.z + scale * (c * v - s * u);
        return (!!crossing || inHex(x - home.x, z - home.y, pad)) && (!side || side(x, z, pad));
      }
      function blocked(u, v, bridge) {
        const x = o.x + scale * (c * u + s * v), z = o.z + scale * (c * v - s * u);
        if (crossing ? Math.hypot(x - o.x, z - o.z) > reach : !inHex(x - home.x, z - home.y, 0.35)) return true;
        if (side && !side(x, z, 1.2)) return true;
        if (mask.filled[mask.X(x) + mask.n * mask.Z(z)]) return true;
        if (crossing) for (const b of crossing.spans) {
          const a = x - b.x, d = z - b.z;
          if (Math.abs(a * b.nx + d * b.nz) < b.width / 2 + 4 && Math.abs(a * b.nz - d * b.nx) < 1.25) return false;
        }
        return !bridge && (terrain.wet(x, z) || terrain.altitude(x, z) < 2.8);
      }
      function choices(g) {
        var _a2, _b2, _c2, _d, _e, _f, _g;
        const sectors = /* @__PURE__ */ new Map(), ideal = branch === "horse" ? 5.5 : branch === "gun" ? 5 : 4.6;
        const sight = Math.PI / 2 - (((_a2 = window.Glory3D) == null ? void 0 : _a2.yaw) || 0) * Math.PI / 180;
        const fx = Math.cos(sight), fz = Math.sin(sight);
        const rise = 1 / Math.tan(((_c2 = (_b2 = window.Glory3D) == null ? void 0 : _b2.pitch) != null ? _c2 : 43) * Math.PI / 180);
        for (let j = 0; j < g.clear.length; j++) {
          const room = g.clear[j] * scale / g.K;
          if (room < 2.18) continue;
          const u = g.x(j) * scale, v = g.z(j) * scale, dx = c * u + s * v, dz = c * v - s * u;
          const x = o.x + dx, z = o.z + dz, radius = Math.hypot(dx, dz);
          const hx = x - home.x, hz = z - home.y;
          const depth = Math.min(32 - Math.abs(hx), (36 - Math.abs(hz) - 0.5625 * Math.abs(hx)) / 1.147);
          if (radius < 4 || depth < 3.1 || terrain.altitude(x, z) < 2.8 || terrain.wet(x, z)) continue;
          const a = Math.atan2(dz, dx), radial2 = Math.hypot(hx, hz) || 1;
          let backing = 0;
          for (const f of faces) if (f.cost) backing = Math.max(backing, f.cost * clamp(((hx * f.u + hz * f.v) / radial2 - 0.67) / 0.22));
          const side2 = Math.round(a * 15 / Math.PI) + (depth < 7 ? 0 : depth < 11 ? 32 : 64);
          let score = 1.8 * Math.abs(turn(preferred, a)) + Math.abs(depth - ideal) * 1.15 + Math.max(0, depth - 7) * 8 - Math.min(ideal + 1, room) * 2.4 + backing;
          if (mouth) score += 4 * Math.hypot(x - mouth.x, z - mouth.z);
          if (((_e = (_d = sectors.get(side2)) == null ? void 0 : _d.score) != null ? _e : Infinity) <= score) continue;
          for (let d = 1; d < 12; d++) {
            const at = g.id((u + d * (c * fx - s * fz)) / scale, (v + d * (s * fx + c * fz)) / scale);
            if ((g.y[at] - g.y[j]) * scale > 2 + rise * d) {
              score += 12;
              break;
            }
          }
          if (((_g = (_f = sectors.get(side2)) == null ? void 0 : _f.score) != null ? _g : Infinity) <= score) continue;
          sectors.set(side2, { i: j, gate: { x, z }, cell, score, a, radius, room });
        }
        return [...sectors.values()].sort((a, b) => a.score - b.score);
      }
      return { cell, inside, blocked, choices, extent: reach / scale };
    };
  }
  function londonVehicle(plot, post, height, survey) {
    const { angle, scale } = plot.columnSite, o = plot.origin, c = Math.cos(angle), s = Math.sin(angle);
    const { stand, turn: turn2, deck, bridgeZ, edge, ramp } = GloryThames;
    const world = ([x, z]) => ({ x: o.x + scale * (c * x + s * z), z: o.z + scale * (c * z - s * x) });
    const gate = world(stand), lane = street([post, ...turn2.map(world), gate]);
    const floor = (t) => {
      const { x, z } = lane.at(t), v = ((x - o.x) * s + (z - o.z) * c) / scale;
      const h = Math.abs(v - bridgeZ) <= edge + ramp ? deck(v) : 0.49;
      return Math.max(height(x, z), o.y + h * scale);
    };
    return { gate, lane, floor, a: Math.atan2(gate.z - o.z, gate.x - o.x), radius: distance(o, gate), origin: o, cell: survey == null ? void 0 : survey(angle, scale).cell };
  }
  function exit(plot, post, height, survey) {
    var _a, _b, _c, _d, _e;
    if (plot.streets === "gb" && post === plot.yard.armor) return londonVehicle(plot, post, height, survey);
    if (survey) {
      const area = survey(0, 1), g2 = WatchStreets(plot.mesh, plot.streets, 1.5, area), o2 = plot.origin;
      const first = g2.nearest(post.x - o2.x, post.z - o2.z, 0.9);
      if (first == null || Math.hypot(g2.x(first) + o2.x - post.x, g2.z(first) + o2.z - post.z) > 2) return;
      const flow2 = g2.field(first, 0.9);
      const best2 = area.choices(g2).find((a2) => Number.isFinite(flow2.dist[a2.i]));
      if (best2) return passage(post, height, o2, g2, flow2, best2, best2.a, best2.radius, 0.9);
      return;
    }
    if (post.route) return post.route;
    const o = plot.origin, g = WatchStreets(plot.mesh, plot.streets, 1.5);
    for (const bank of plot.river ? [plot.river, ...plot.river.more || []] : []) {
      if (bank.native) continue;
      for (let i = 0; i < g.clear.length; i++) {
        if (g.x(i) * bank.nx + g.z(i) * bank.nz > bank.d - bank.width / 2 - 0.75) g.clear[i] = 0;
      }
    }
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
      for (const radius2 of [35, 38, 41]) {
        const x = radius2 * Math.cos(a2), z = radius2 * Math.sin(a2), i = g.id(x, z);
        if (!isFinite(flow.dist[i])) continue;
        const room = g.clear[i] / g.K;
        const score = 0.42 * flow.dist[i] / g.K + coast(height, o, a2, radius2) + occlusion(i) + Math.abs(Math.abs(screen) - 0.98) * 23 + Math.max(0, 10 - room) * 5 + Math.abs(38 - radius2) * 1.4;
        if (!best || score < best.score) best = { score, a: a2, radius: radius2, i };
      }
    }
    const a = (_d = best == null ? void 0 : best.a) != null ? _d : Math.atan2(plot.apron.v, plot.apron.u), radius = (_e = best == null ? void 0 : best.radius) != null ? _e : 38;
    return post.route = passage(post, height, o, g, flow, best, a, radius, 0.56);
  }
  function passage(post, height, o, g, flow, best, a, radius, room) {
    const gate = radial(o, a, radius);
    const via = best ? g.trace(best.i, flow, room).reverse().slice(1, -1).map((i) => ({ x: o.x + g.x(i), z: o.z + g.z(i) })) : [];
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
    return { lane, floor, a, radius, gate, origin: o, cell: best == null ? void 0 : best.cell };
  }
  function sweepScale(centre, source, rank, size, terrain) {
    const a = Math.atan2(source.y - centre.y, source.x - centre.x), c = Math.cos(a), s = Math.sin(a);
    const width = rank.radius + 3.52 * rank.scale * 44;
    trial: for (let i = 0; i < 4; i++) {
      const scale = Math.min(size, Math.max(0.7, size * (1 - i * 0.075))), r = rank.radius * scale;
      for (const side of [-1, 1]) for (let u = -r - 2; u <= r * 1.55 + 2; u += 2.5) {
        for (let v = r * 0.8; v <= width * scale + 3; v += 2) {
          const x = centre.x + c * u - s * v * side, z = centre.y + s * u + c * v * side;
          if (terrain.wet(x, z) || terrain.altitude(x, z) < 2.8) continue trial;
        }
      }
      return scale;
    }
    return Math.min(0.7, size);
  }
  function fieldGrid(st, unit, enemy, o, extent, { plots, terrain, districts, woods }, both = false) {
    const B = Ew4Battlefield, mask = GloryRiverBlocks.grid(o.x, o.y, extent * 4 + 24);
    const near = (p) => Math.hypot(p.x - o.x, p.z - o.y) < extent + 58;
    for (const p of plots.values()) if (near(p.origin)) {
      mask.stamp(p.mesh, p.origin.y + 1.38);
      for (const a of p.outskirts || []) mask.footprint(a, true, 0.5);
    }
    for (const g of districts.groups) {
      const plot = g.cells.find((i) => plots.has(i) && near(plots.get(i).origin));
      if (!g.mesh || plot == null) continue;
      mask.stamp(g.mesh, plots.get(plot).origin.y + 1.52);
      for (const p of g.ornaments || []) mask.lane(p.x, p.z, p.x, p.z, p.r + 0.5);
    }
    for (const u of st.units) if (u !== unit && u !== enemy && u.layer !== "air") {
      const p = B.point(u.cell, st.width);
      if (Math.hypot(p.x - o.x, p.y - o.y) < 165) mask.lane(p.x, p.y, p.x, p.y, u.category === "fort" ? 26 : 15);
    }
    const patch = /* @__PURE__ */ new Set([unit.cell]);
    if (both) patch.add(enemy.cell);
    for (let j = 0; j < 2; j++) for (const i of [...patch]) for (let d = 0; d < 6; d++) {
      const id = B.neighbor(i, d, st.width, st.height);
      if (id >= 0) patch.add(id);
    }
    for (const id of patch) {
      const p = B.point(id, st.width), cell = st.cells[id];
      if (!cell.active || cell.installationKind) mask.lane(p.x, p.y, p.x, p.y, cell.active ? 23 : 36);
      for (const tree of (woods == null ? void 0 : woods.stems(id)) || []) mask.lane(tree.x, tree.z, tree.x, tree.z, tree.r + 2.2);
    }
    return WatchStreets({ traverse() {
    } }, "field", 0.5, { extent, blocked(u, v) {
      const x = o.x + u, z = o.y + v;
      if (mask.filled[mask.X(x) + mask.Z(z) * mask.n] || terrain.wet(x, z)) return true;
      const level = terrain.altitude(x, z);
      return level < 2.8 || level > 8.4;
    } });
  }
  function battleLine(st, unit, enemy, gate, source, rank, size, scene, branch, mouth, sortie) {
    var _a;
    const stepBack = mouth && enemy.category === "infantry" && !scene.plots.has(enemy.cell) && !st.cells[enemy.cell].installationKind && !GloryArmor.isCar(enemy);
    const extent = rank ? 120 : stepBack ? 94 : 76;
    const B = Ew4Battlefield, o = B.point(unit.cell, st.width), g = fieldGrid(st, unit, enemy, o, extent, scene);
    const start = g.nearest(gate.x - o.x, gate.z - o.y, 0.5);
    if (start == null) return;
    const path = g.field(start, 0.5);
    const axis = Math.atan2(source.y - o.y, source.x - o.x), cx = Math.cos(axis), cz = Math.sin(axis);
    const room = (x, z) => Math.abs(x) > extent || Math.abs(z) > extent ? 0 : g.clear[g.id(x, z)] / g.K;
    const halfWidth = (branch === "horse" ? 26 : branch === "foot" ? mouth ? 19 : 22 : 18) * size;
    const halfDepth = (branch === "foot" ? mouth ? 10 : 12 : 17) * size;
    const home = stepBack && B.point(enemy.cell, st.width);
    function retreat(a, b, d) {
      const limit = Math.min(15, 44 - d);
      let gap = 0;
      for (let s = 1; s <= limit; s += 2) {
        const x = source.x + s * a, z = source.y + s * b;
        if (!inHex(x - home.x, z - home.y, 16)) break;
        let clear = true;
        for (let w = -9; w <= 9; w += 3) {
          if (room(x - o.x - b * w, z - o.y + a * w) < 3) {
            clear = false;
            break;
          }
        }
        if (!clear) break;
        gap = s;
      }
      return gap;
    }
    const view = (90 - (((_a = window.Glory3D) == null ? void 0 : _a.yaw) || 0)) * Math.PI / 180, sx = Math.cos(view), sz = Math.sin(view);
    let best;
    for (let j = 0; j < g.clear.length; j += 2) {
      if (g.clear[j] / g.K < 5) continue;
      const x = g.x(j), z = g.z(j), r = Math.hypot(x, z);
      if (r < (mouth ? 23 : 30) || r > (rank ? 90 : 60)) continue;
      const dx = source.x - o.x - x, dz = source.y - o.y - z, d = Math.hypot(dx, dz);
      if (d < (stepBack && sortie ? 18 : stepBack ? 25 : mouth ? 30 : 28) || rank && d > 125) continue;
      const a = dx / d, b = dz / d, space = (u, v) => room(x + a * u - b * v, z + b * u + a * v);
      const gap = stepBack && d < 43 ? retreat(a, b, d) : 0;
      if (sortie && stepBack && d + gap < 30) continue;
      const facing = x * cx + z * cz;
      const journey = Number.isFinite(path.dist[j]) ? path.dist[j] : 1e4 + distance(gate, { x: o.x + x, z: o.y + z });
      const interval = sortie ? d + gap : d;
      let cost = journey * 0.35 + Math.max(0, 14 - facing) * 4 + Math.max(0, 42 - interval) * 5;
      if (mouth) {
        const pad = rank ? rank.radius * size + 5 : sortie ? halfDepth + (branch === "horse" ? 7 : 5) : branch === "foot" ? 5 : 8;
        const ahead = x + o.x - mouth.x, across = z + o.y - mouth.z;
        const depth = ahead * mouth.u + across * mouth.v;
        cost += Math.hypot(depth - pad, 1.55 * (across * mouth.u - ahead * mouth.v)) * (rank ? 5 : 12) + Math.max(0, pad - depth) * 5 - Math.max(0, 40 - d) * 4;
      }
      if (!rank) {
        cost += 1.7 * Math.abs(r - (sortie ? 45 : 40)) + 0.65 * Math.abs(interval - 56);
        if (cost >= (best == null ? void 0 : best.cost)) continue;
        for (let h = -2; h <= 2; h++) for (let l = -4; l <= 4; l++)
          cost += Math.max(0, 3.4 - space(h * halfDepth / 2, l * halfWidth / 4)) * 6;
        for (let t = halfDepth; t < d - 7; t += 4) for (const l of [-0.5, 0, 0.5])
          cost += Math.max(0, 3 - space(t, halfWidth * l * (1 - t / d))) * 5;
        for (let t = 6; t <= 18; t += 6) for (let l = -2; l <= 2; l++)
          cost += Math.max(0, 4 - room(x + sx * t - b * l * halfWidth / 2, z + sz * t + a * l * halfWidth / 2)) * 1.5;
      } else {
        const w = rank.radius * size, step = rank.scale * size * 44;
        cost += 0.43 * r + 0.78 * Math.abs(d - 68) + Math.max(0, 18 - facing) * 3 + Math.max(0, d - 91) * 3 + Math.max(0, 3.1 * w - d) * 9;
        if (cost >= (best == null ? void 0 : best.cost)) continue;
        for (let h = -3; h <= 3; h++) for (let l = -3; l <= 3; l++)
          cost += Math.max(0, Math.max(2.6, w * 0.26) - space(w * h / 3, w * l / 3)) * 8;
        for (let u = -w; u <= w + step; u += 4) for (const side of [-1, 1])
          for (let v = w + step; v <= w + step * 3.5; v += step * 0.75)
            cost += Math.max(0, 4 - space(u, v * side)) * 1.25;
        for (let u = w + step; u < d - 7; u += 5) for (const v of [-step, 0, step])
          cost += Math.max(0, 4 - space(u, v)) * (v ? 1.8 : 5.1);
      }
      if (!best || cost < best.cost) best = {
        j,
        cost,
        face: -Math.atan2(dz, dx),
        spacing: gap > 1 ? { x: a * gap, z: b * gap, yaw: -Math.atan2(-dz, -dx) } : null
      };
    }
    if (!best) return;
    return { ...fieldLane(g, o, gate, best.j, path), face: best.face, mouth, spacing: best.spacing };
  }
  function fieldLane(g, o, gate, index, path) {
    let line;
    if (path && Number.isFinite(path.dist[index])) line = g.trace(index, path, 0.5).reverse();
    else {
      const back = g.field(index, 0.5);
      const edge = g.nearest(gate.x - o.x, gate.z - o.y, 0.5, (i) => Number.isFinite(back.dist[i]));
      line = g.trace(edge, back, 0.5);
    }
    const points = line.map((i) => ({ x: o.x + g.x(i), z: o.y + g.z(i) }));
    return street([gate, ...points]);
  }
  function pairedLines(st, pair, size, scene, square, reachable) {
    var _a;
    const [a, b] = pair.map((u) => Ew4Battlefield.point(u.cell, st.width));
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (!d || d > 66) return;
    const o = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, c = (b.x - a.x) / d, s = (b.y - a.y) / d;
    const extent = 96, g = fieldGrid(st, pair[0], pair[1], o, extent, scene, true);
    const index = (u, v) => g.id(c * u - s * v, s * u + c * v);
    const yaw = (((_a = window.Glory3D) == null ? void 0 : _a.yaw) || 0) * Math.PI / 180;
    const front = c * Math.cos(yaw) - s * Math.sin(yaw);
    const width = pair.map((u) => size * (u.category === "cavalry" ? 26 : u.category === "infantry" ? 22 : 18));
    const sides = pair.every((u) => u.category === "infantry") && pair.map((u, i) => {
      var _a2;
      return homeSide(st, u.cell, (_a2 = scene.streetSkirmish) == null ? void 0 : _a2.sites, pair[1 - i].cell);
    });
    if (square) width[1] = Math.max(width[1], size * (square.radius + 3.52 * square.scale * 44));
    let best;
    for (const sign of [1, -1]) for (let v = 30; v <= 68; v += 2) {
      const side = sign * v, rows = [[], []];
      for (let i = 0; i < 2; i++) for (let x = 8; x <= (reachable ? 60 : 42); x += 2) {
        const u = i ? x : -x, j = index(u, side), room = g.clear[j] / g.K;
        if (room < 4 || Math.hypot(d / 2 - x, v) < 34) continue;
        if (sides && sides[i] && !sides[i](o.x + g.x(j), o.y + g.z(j), 5)) continue;
        if (reachable && !reachable[i](o.x + g.x(j), o.y + g.z(j))) continue;
        let cost = Math.abs(x - 26) * 0.54 + Math.max(0, width[i] - room) * 2;
        for (let k = -1; k <= 1; k++) for (let w = -2; w <= 2; w++) {
          const r = g.clear[index(u + k * 7, side + w * width[i] / 2)] / g.K;
          cost += Math.max(0, 3.6 - r) * 5;
        }
        rows[i].push({ j, u, cost });
      }
      for (const p of rows[0]) for (const q of rows[1]) {
        const gap = q.u - p.u;
        if (gap < (square ? 44 : 34) || gap > 72) continue;
        let cost = p.cost + q.cost + Math.abs(v - 44) * 1.6 + Math.abs(gap - (square ? 60 : 50)) * 0.8 - 20 * sign * front;
        if (cost >= (best == null ? void 0 : best.cost)) continue;
        for (let u = p.u + 6; u < q.u - 6; u += 3) for (const w of [-5, 0, 5])
          cost += Math.max(0, 3 - g.clear[index(u, side + w)] / g.K) * (w ? 3 : 10);
        if (!best || cost < best.cost) best = { cost, indices: [p.j, q.j] };
      }
    }
    if (!best) return;
    const ends = best.indices.map((j) => ({ x: o.x + g.x(j), z: o.y + g.z(j) }));
    const spans = scene.terrain.spans.filter((b2) => !b2.native && Math.abs(b2.x - o.x) < extent - 12 && Math.abs(b2.z - o.y) < extent - 12);
    for (const b2 of spans) for (let k = -b2.width / 2 - 5; k <= b2.width / 2 + 5; k += 0.5) {
      const j = g.id(b2.x - o.x + k * b2.nx, b2.z - o.y + k * b2.nz);
      g.clear[j] = Math.max(1, g.clear[j]);
    }
    return pair.map((u, i) => {
      var _a2;
      const end = ends[i], face = angleAt(end, ends[1 - i]);
      const plot = scene.plots.get(u.cell);
      const span = spans.find((b2) => b2.cell === u.cell && (end.x - b2.x) * b2.nx + (end.z - b2.z) * b2.nz > b2.width / 2);
      const mouth = span ? { x: span.x - span.nx * (span.width / 2 + 3), z: span.z - span.nz * (span.width / 2 + 3) } : (_a2 = approach(plot, { x: end.x, y: end.z }, scene.terrain)) != null ? _a2 : end;
      return { mouth, end, face, spans, leave: (gate) => ({ ...fieldLane(g, o, gate, best.indices[i]), mouth, face }) };
    });
  }
  function advance(route, target, height, otherTown) {
    const { a, radius, origin: o } = route;
    const toward = Math.atan2(target.y - o.z, target.x - o.x);
    let best;
    for (let j = 0; j < 48; j++) {
      const b = j * Math.PI / 24, arc2 = turn(a, b), alignment = Math.cos(toward - b);
      if (alignment < (otherTown ? 0.09 : 0.19) || alignment > (otherTown ? 0.36 : 0.82)) continue;
      for (const r2 of [38, 41, 44]) {
        const travel2 = Math.hypot(arc2 * radius, r2 - radius);
        const cost = coast(height, o, b, r2) + Math.abs(travel2 - 15) * 0.43 + Math.abs(alignment - (otherTown ? 0.29 : 0.68)) * 16 + Math.max(0, 10 - travel2) * 2 + Math.abs(r2 - 41) * 0.6;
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
  return { exit, advance, sample, scaleAt, approach, grounds, inHex, homeSide, battleLine, pairedLines, sweepScale };
})();
