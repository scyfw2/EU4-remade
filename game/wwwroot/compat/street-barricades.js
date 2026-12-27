"use strict";
window.GloryStreetBarricades = /* @__PURE__ */ (() => {
  function hostile(a, b, player) {
    if (!a || !b || a.id === b.id) return false;
    const other = a.id === player ? b : b.id === player ? a : null;
    if (other == null ? void 0 : other.relation) return other.relation === "hostile";
    return !a.neutral && !b.neutral && a.relation !== "neutral" && b.relation !== "neutral" && a.camp != null && b.camp != null && a.camp !== b.camp;
  }
  function barricade({ box, round, p, rect, link, cap, at, pick, random }) {
    const oak = 8737585, iron = 3748659, bark = 6240548, cut = 15385479;
    function beam(c, x, y, u, v, z, w, d) {
      const a = Math.atan2(v - y, u - x), dx = Math.sin(a) * w / 2, dy = Math.cos(a) * w / 2;
      const end = (x2, y2) => [
        p(x2 - dx, y2 + dy, z + d / 2),
        p(x2 + dx, y2 - dy, z + d / 2),
        p(x2 + dx, y2 - dy, z - d / 2),
        p(x2 - dx, y2 + dy, z - d / 2)
      ];
      const lo = end(x, y), hi = end(u, v);
      link(c, lo, hi);
      cap(c, hi);
      cap(c, lo.reverse());
    }
    at(-0.68, 0, 0.13, () => {
      box(bark, 0, 0.64, 0, 3.23, 0.26, 1.28);
      for (const s of [-1, 1]) {
        for (let j = 0; j < 3; j++) box(j === 1 ? oak : 10180913, 0, 0.89 + j * 0.26, 0.61 * s, 3.21, 0.235, 0.14);
        for (const x of [-1.47, 1.47]) box(bark, x, 0.77, 0.69 * s, 0.16, 1.09, 0.11);
        const z = s * 0.84;
        for (let j = 0; j < 12; j++) {
          const a = j * Math.PI / 6, b = a + Math.PI / 6;
          const x = 0.69 * Math.sin(a), y = 0.68 + 0.69 * Math.cos(a);
          beam(iron, x, y, 0.69 * Math.sin(b), 0.68 + 0.69 * Math.cos(b), z, 0.14, 0.16);
          if (!(j % 2)) beam(11104576, 0, 0.68, x, y, z, 0.115, 0.135);
        }
        box(iron, 0, 0.52, z, 0.31, 0.32, 0.42);
      }
      for (let j = 0; j < 3; j++) for (let k = 0; k < 3 - j; k++) {
        const x = k + j * 0.5 - 0.98, y = 1.56 + j * 0.34, z = random() * 0.22 - 0.1;
        const a = rect(x, y, z, 0.81, 0.62), b = rect(x, y + 0.19, z, 0.98, 0.82), c = rect(x, y + 0.37, z, 0.77, 0.6);
        const cloth = pick([12625534, 14732446, 11966317]);
        link(cloth, a, b);
        link(cloth, b, c);
        cap(cloth, c);
      }
    });
    for (const [x, z] of [[2.12, -0.57], [1.36, 0.63], [-2.34, 0.52]]) {
      round(oak, x, -0.15, z, 0.4, 0.86, 0.53);
      round(10051125, x, 0.71, z, 0.53, 0.74, 0.43);
      for (const y of [0.19, 0.69, 1.17]) round(iron, x, y, z, y === 0.69 ? 0.55 : 0.5, 0.11);
      round(11830867, x, 1.45, z, 0.36, 0.03);
    }
    for (const x of [0.96, 1.99]) for (const s of [-1, 1]) {
      const u = x + 0.13 * s, v = u + 0.23 * s;
      const a = rect(u, -0.12, -s * 1.23, 0.33, 0.38), b = rect(v, 2.49, s * 1.05, 0.33, 0.38);
      link(bark, a, b);
      link(cut, b, rect(v, 2.98, s * 1.49, 0.04, 0.04));
    }
    for (const s of [-1, 1]) {
      const x = s > 0 ? -1.76 : 0.46;
      for (let i = 0; i < 10; i++) {
        round(
          pick([8549477, 11772558, 11834229, 7756875]),
          x + random() * 1.33 - 0.7,
          -0.23,
          (1.17 + random() * 0.43) * s,
          0.31,
          0.45 + random() * 0.23,
          0.24,
          5
        );
      }
      const a = rect(x, -0.1, 1.45 * s, 0.4, 0.15), b = rect(x - 0.81 * s, 2.57, 0.58 * s, 0.4, 0.15);
      link(oak, a, b);
      cap(cut, b);
    }
    box(oak, 1.54, 1, 0.2, 2.08, 0.29, 0.25);
    beam(bark, -2.54, 0.83, 0.75, 2.34, -0.97, 0.21, 0.21);
    beam(oak, -2.42, 2.15, 0.94, 0.36, 1, 0.19, 0.16);
  }
  function crater({ p, link, cap, round, random, pick }) {
    const N = 17, profile = Array.from({ length: N }, (_, j) => {
      const a = j * Math.PI * 2 / N, r = 0.84 + 0.3 * random();
      return [r * Math.sin(a), r * Math.cos(a) * 0.82, 0.72 + random() * 0.47];
    });
    const ring = (r, y) => profile.map(([x, z, h]) => p(r * x, h * y, r * z));
    const rim = ring(0.84, 0.25), inner = ring(0.57, 0.08), base = ring(1.28, 0.035);
    link(6639938, base, rim);
    link(3616038, rim, inner);
    cap(2367261, inner);
    for (let j = 0; j < N; j++) {
      const [x, z] = profile[j], s = 0.067 + random() * 0.136, k = 0.83 + random() * 0.48;
      round(pick([9205088, 7427907, 11771009, 5719611]), x * k, 0.037, z * k, s, 0.1 + random() * 0.19, s * 0.67, 5);
      if (j % 3 === 0) round(4799025, x * 1.49, 0.038, z * 1.45, s * 0.47, 0.094, 0.054, 5);
    }
  }
  function damage(p, road, grid, r) {
    const scars = [];
    for (const side of [-1, 1]) {
      for (const d of [6.68, 5.97, 7.8, 5.43, 8.85]) {
        const x = p.x + side * p.nx * d, z = p.z + side * p.nz * d;
        const q = road.reduce((a2, b) => Math.hypot(a2.x - x, a2.z - z) < Math.hypot(b.x - x, b.z - z) ? a2 : b);
        const ox = x - q.x, oz = z - q.z, k = ox * q.nx + oz * q.nz;
        const size = (side < 0 ? 1.41 : 1.14) * (d > 8 ? 0.76 : 1);
        const a = {
          x: q.x + k * q.nx + q.nz * side * 0.47,
          z: q.z + k * q.nz - q.nx * side * 0.47,
          nx: q.nx,
          nz: q.nz,
          w: 2.65 * size,
          d: 2.37 * size
        };
        if (r.wet(a.x, a.z) || !grid.footprint(a) || p.guards.some((g) => Math.hypot(g.x - a.x, g.z - a.z) < size + 1.17)) continue;
        scars.push({ x: a.x, y: q.y + 0.066, z: a.z, size });
        break;
      }
    }
    if (!scars.length) {
      for (const q of road) for (const lateral of [1.65, -1.65, 0]) {
        const x = q.x + q.nz * lateral, z = q.z - q.nx * lateral, size = 0.66;
        if (Math.hypot(p.x - x, p.z - z) < 3.19 || r.wet(x, z)) continue;
        if (p.guards.some((g) => Math.hypot(g.x - x, g.z - z) < 1.86)) continue;
        if (grid.footprint({ x, z, nx: q.nx, nz: q.nz, w: 1.91, d: 1.79 })) return [{ x, y: q.y + 0.073, z, size }];
      }
    }
    return scars;
  }
  function routes(e, r, cutSide) {
    var _a, _b, _c;
    if (e.promenade) {
      for (const i of [e.a, e.b]) for (const bank of r.banks.get(i) || []) {
        const run = (_a = bank.runs) == null ? void 0 : _a.find((q) => {
          var _a2;
          return ((_a2 = q.across) == null ? void 0 : _a2.includes(e.a)) && q.across.includes(e.b);
        });
        if (!run) continue;
        return [-1, 1].map((s) => run.line.filter((p) => p.s > 3 && p.s < run.len - 3).map((p) => {
          const d = s * (p.w + 3.52);
          return {
            x: p.x + p.nx * d,
            z: p.z + p.nz * d,
            y: bank.deck,
            nx: p.nz,
            nz: -p.nx,
            score: Math.abs(p.s - run.len * 0.5 - s * 3.8)
          };
        }));
      }
      return [];
    }
    const { from, to, court, dx, dz, lanes = [] } = e, road = [];
    if (e.frontage) {
      for (const { p, q, length, half: half2, grade } of lanes) {
        const u = (q.x - p.x) / length, v = (q.z - p.z) / length;
        const nx = dz * u + dx * v, nz = dz * v - dx * u;
        for (let d = 0.5; d < length - 2; d += 0.5) {
          road.push({
            x: e.x + dz * p.x + dx * p.z + nx * d,
            z: e.z + dz * p.z - dx * p.x + nz * d,
            y: e.floor + grade(d / length) + 0.04,
            nx,
            nz,
            width: half2 * 2 + 0.86,
            score: Math.abs(d - 4)
          });
        }
      }
      return [road];
    }
    const aim = cutSide && lanes.length ? cutSide * Math.max(...lanes.map((l) => cutSide * l.p.z + l.half + 2)) : 0;
    const island = e.islandAt;
    const mid = island != null ? island : (from.z + to.z) / 2, half = island == null ? Math.max(0, (to.z - from.z) / 2 - 1.24) : 9.5;
    for (let i = -Math.floor(2 * half); i <= Math.floor(2 * half); i++) {
      const d = mid + i / 2, at = Math.max(from.z, Math.min(to.z, d));
      const lip = d < from.z ? from : d > to.z ? to : null;
      const slope = lip ? lip.slope || 0 : court ? (court.center(d + 0.08) - court.center(d - 0.08)) / 0.16 : 0;
      const u = ((_b = court == null ? void 0 : court.center(at)) != null ? _b : 0) + (d - at) * slope;
      const length = Math.hypot(1, slope);
      const nx = (dx + dz * slope) / length, nz = (dz - dx * slope) / length;
      const end = d < 0 ? from : to;
      const x = e.x + dx * d + dz * u, z = e.z + dz * d - dx * u;
      const y = e.floor + (court ? court.height(at) : end.y * d / (end.z || 1)) + 0.06;
      const corner = lanes.some((l) => Math.abs(d - l.p.z) < l.half + 1.58);
      const width = 2 * ((_c = court == null ? void 0 : court.width(d)) != null ? _c : 2.25) + 0.86;
      const cost = island == null ? Math.abs(d - aim) : Math.abs(Math.abs(d - mid) - 6.42) + (cutSide * (d - mid) < 0 ? 4 : 0);
      road.push({ x, y, z, nx, nz, width, score: cost + (corner ? 3 : 0) + (r.wet(x, z) ? 6 : 0) });
    }
    return [road];
  }
  function sentries(p, scale, road, grid) {
    const guards = [];
    for (const side of [-1, 1]) {
      for (const lane of [-0.98, 0.98, 0]) {
        if (lane === 0 && guards.some((g) => g.side === side)) break;
        for (const d of [3.19, 3.79, 4.43]) {
          const x = p.x + side * scale * (p.nx * d + p.nz * lane);
          const z = p.z + side * scale * (p.nz * d - p.nx * lane);
          if (!grid.footprint({ x, z, nx: p.nx, nz: p.nz, w: 1.85 * scale, d: 2.42 * scale })) continue;
          let y = p.y, nearest = Infinity;
          for (const a of road) {
            const dist = (a.x - x) ** 2 + (a.z - z) ** 2;
            if (dist < nearest) {
              nearest = dist;
              y = a.y;
            }
          }
          guards.push({ x, y, z, side, kneel: lane < 0 });
          break;
        }
      }
    }
    return guards;
  }
  function survey({ x, y, z }, g, plots, positions, n = 108) {
    const grid = GloryRiverBlocks.grid(x, z, n);
    grid.stamp(g.mesh, y + 1.45);
    for (const o of g.ornaments || []) grid.lane(o.x, o.z, o.x, o.z, o.r + 0.27);
    for (const id of g.cells) {
      const plot = plots.get(id);
      if (!plot) {
        const q = positions.get(id);
        if (!(q == null ? void 0 : q.berth)) continue;
        const nx = Math.sin(q.angle), nz = Math.cos(q.angle);
        for (const [u, v, w, d] of [[-11, -17, 24, 9], [15, -17, 17, 9], [24, 3.8, 10, 10]]) {
          grid.footprint({ x: q.x + u * nz + v * nx, z: q.y - u * nx + v * nz, nx, nz, w, d }, true);
        }
        continue;
      }
      if (Math.hypot(plot.origin.x - x, plot.origin.z - z) > 74) continue;
      grid.stamp(plot.mesh, plot.origin.y + 1.43);
      for (const a of plot.outskirts || []) grid.footprint(a, true);
    }
    return grid;
  }
  function locate(road, g, plots, positions, r) {
    var _a;
    if (!road.length) return;
    road.sort((a, b) => a.score - b.score);
    const grid = survey(road[0], g, plots, positions);
    let best;
    scan: for (const fit of [1, 0.88, 0.75]) for (const p of road) {
      const scale = Math.max(0.66, Math.min(1.12, ((_a = p.width) != null ? _a : 5.71) / 5.45) * fit);
      if (!grid.footprint({ ...p, w: 5.55 * scale, d: 3.56 * scale })) continue;
      const guards = sentries(p, scale, road, grid);
      const sides = new Set(guards.map((g2) => g2.side)).size;
      if (sides === 2) {
        best = { ...p, scale, guards };
        break scan;
      }
      if (!best || guards.length > best.guards.length) best = { ...p, scale, guards };
    }
    if (best) best.scars = damage(best, road, grid, r);
    return best;
  }
  function create(T, scene, combine, discard, r) {
    let mesh = null, stamp = "";
    const embers = [], fires = [], active = /* @__PURE__ */ new Set();
    let breached = null;
    function open(edge) {
      if (breached === edge) return;
      breached = edge;
      showFires();
      ranges();
    }
    function showFires() {
      embers.length = 0;
      for (const fire of fires) if (fire.edge !== breached) embers.push(fire);
    }
    function ranges() {
      if (!mesh) return;
      const geo = mesh.geometry, mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      geo.clearGroups();
      mesh.material = mat;
      if (!active.size && !breached) return;
      let start = 0;
      function omit(first, count) {
        if (first > start) geo.addGroup(start, first - start, 0);
        start = first + count;
      }
      const sites = mesh.userData.barricades;
      if (breached) {
        for (const post of sites) if (breached === post.edge) omit(post.cart, post.span);
      }
      for (const post of sites) {
        if ((active.has(post.edge) || breached === post.edge) && post.count) omit(post.start, post.count);
      }
      if (start) {
        if (start < geo.attributes.position.count) geo.addGroup(start, geo.attributes.position.count - start, 0);
        mesh.material = [mat];
      }
    }
    function mobilize(edge, on) {
      if (on) active.add(edge);
      else active.delete(edge);
      ranges();
    }
    function sync(st, groups, plots, positions) {
      const factions = new Map(st.factions.map((f) => [f.id, f]));
      const faction = (i) => factions.get(st.cells[i].owner);
      const edges = [], cuts = /* @__PURE__ */ new Map();
      for (const g of groups) for (const e of g.links) {
        if (!hostile(faction(e.a), faction(e.b), st.playerFaction)) continue;
        edges.push({ e, g });
        for (const i of [e.a, e.b]) cuts.set(i, (cuts.get(i) || 0) + 1);
      }
      const key = edges.map(({ e, g }) => [g.mesh.id, e.a, e.b, faction(e.a).id, faction(e.b).id].join("/")).join(",");
      if (key === stamp) return false;
      if (mesh) {
        discard(mesh);
        mesh = null;
      }
      fires.length = 0;
      const parts = [], sentries2 = [], sites = [], uniforms = /* @__PURE__ */ new Map();
      let count = 0, offset = 0;
      const append = (part) => {
        parts.push(part);
        let len = 0;
        part.traverse((m) => {
          var _a, _b;
          if (m.isMesh) len += (_b = (_a = m.geometry.index) == null ? void 0 : _a.count) != null ? _b : m.geometry.attributes.position.count;
        });
        offset += len;
        return len;
      };
      for (const { e, g } of edges) for (const road of routes(e, r, Math.sign(cuts.get(e.b) - cuts.get(e.a)))) {
        const q = locate(road, g, plots, positions, r);
        if (!q) continue;
        const part = GloryArchitecture.street(T, e.a * 7919 + e.b, barricade);
        part.position.set(q.x, q.y, q.z);
        part.rotation.y = Math.atan2(q.nx, q.nz) + e.a % 2 * Math.PI;
        part.scale.set(q.scale, 1, q.scale);
        const cart = offset, span = append(part), edge = e.a + "/" + e.b;
        const phase = (e.a * 17 + e.b * 29) % 41, angle = part.rotation.y;
        for (const scar of q.scars) {
          const pit = GloryArchitecture.street(T, e.a + e.b + parts.length, crater);
          pit.position.set(scar.x, scar.y, scar.z);
          pit.scale.setScalar(scar.size);
          pit.rotation.y = angle + 0.33;
          append(pit);
        }
        for (const [x, z, h, size] of [[-2.17, -0.44, 0.67, 2.47], [-1.58, -0.78, 0.43, 1.59], [1.65, 0.17, 0.81, 1.31]]) {
          fires.push({
            edge,
            x: q.x + q.scale * (x * Math.cos(angle) + z * Math.sin(angle)),
            y: q.z + q.scale * (z * Math.cos(angle) - x * Math.sin(angle)),
            floor: q.y + h,
            size: size * q.scale,
            phase: phase + x * 7
          });
        }
        const a = positions.get(e.a), b = positions.get(e.b);
        const direction = (b.x - a.x) * q.nx + (b.y - a.y) * q.nz < 0 ? -1 : 1;
        const start = count;
        for (const post of q.guards) {
          const owner = post.owner = faction(post.side === direction ? e.b : e.a).id;
          if (!uniforms.has(owner)) uniforms.set(owner, GloryWorkDetail.uniform(st, owner));
          const team = GloryFoot.build(T, 1, uniforms.get(owner), 1, false);
          GloryFoot.pose(team, team.actors[0], [0, 0, 0], {
            walk: 0,
            crouch: post.kneel ? 0.68 : 0,
            ready: 0.82,
            aim: 0,
            fall: 0,
            load: 0,
            recoil: 0
          });
          team.commit();
          team.mesh.position.set(post.x, post.y, post.z);
          team.mesh.rotation.y = Math.atan2(post.side * q.nz, -post.side * q.nx);
          team.mesh.scale.setScalar(0.061 * Math.min(q.scale, 1));
          sentries2.push(team.mesh);
          count += team.mesh.geometry.attributes.position.count;
        }
        sites.push({ a: e.a, b: e.b, edge, cart, span, start, count: count - start, ...q });
      }
      if (parts.length) {
        mesh = combine(parts.concat(sentries2));
        mesh.name = "Street barricades";
        for (const site of sites) site.start += mesh.geometry.attributes.position.count - count;
        mesh.userData.barricades = sites;
        scene.add(mesh);
        ranges();
      }
      showFires();
      stamp = key;
      return true;
    }
    return { sync, embers, mobilize, open, get sites() {
      var _a;
      return (_a = mesh == null ? void 0 : mesh.userData.barricades) != null ? _a : [];
    } };
  }
  return { create, hostile, routes, survey };
})();
;
"use strict";
window.GloryStreetSkirmish = (T, scene, discard, r, districts, plots, positions, barricades) => {
  const battles = /* @__PURE__ */ new Map(), reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const F = GloryFoot, B = GloryStreetBarricades;
  const clamp = (t) => Math.max(0, Math.min(1, t));
  const ease = (t) => (t = clamp(t), t * t * (3 - 2 * t));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  function roads(e) {
    if (e.promenade) return B.routes(e, r, 0);
    const list = e.frontage ? [] : B.routes(e, r, 0);
    if (list.length && list[0].length < 13) {
      const { from, to } = e, mid = (from.z + to.z) / 2;
      list[0] = Array.from({ length: 23 }, (_, i) => {
        const d = mid + (i - 11) * 0.5, t = clamp((d - from.z) / Math.max(0.01, to.z - from.z));
        return {
          x: e.x + e.dx * d,
          z: e.z + e.dz * d,
          y: e.floor + from.y + (to.y - from.y) * t + 0.07,
          nx: e.dx,
          nz: e.dz,
          width: 4.3
        };
      });
    }
    for (const { p, q, length, half, grade } of e.lanes || []) {
      if (length < 0.1) continue;
      const nx = (e.dz * (q.x - p.x) + e.dx * (q.z - p.z)) / length;
      const nz = (e.dz * (q.z - p.z) - e.dx * (q.x - p.x)) / length;
      const road = [];
      for (let d = 0.45; d < length; d += 0.5) road.push({
        x: e.x + e.dz * p.x + e.dx * p.z + nx * d,
        z: e.z + e.dz * p.z - e.dx * p.x + nz * d,
        y: e.floor + grade(d / length) + 0.065,
        nx,
        nz,
        width: half * 2
      });
      list.push(road);
    }
    return list.filter((l) => l.length);
  }
  const depth = (line, p) => (p.x - line.x) * line.nx + (p.z - line.z) * line.nz;
  const face = (p, q) => Math.atan2(p.z - q.z, q.x - p.x);
  const surveys = /* @__PURE__ */ new WeakMap();
  function heights(plot) {
    const geo = plot.mesh.geometry;
    if (surveys.has(geo)) return surveys.get(geo);
    const n = 144, h = new Float32Array(n * n), v = geo.attributes.position.array;
    for (let i = 0; i < v.length; i += 9) {
      const y = v[i + 1], u = v[i + 4] - y, w = v[i + 7] - y;
      if (y + Math.max(0, u, w) < 2) continue;
      const x = v[i] * 2 + n / 2, z = v[i + 2] * 2 + n / 2;
      const ax = 2 * (v[i + 3] - v[i]), az = 2 * (v[i + 5] - v[i + 2]);
      const bx = 2 * (v[i + 6] - v[i]), bz = 2 * (v[i + 8] - v[i + 2]);
      const det = ax * bz - az * bx;
      if (Math.abs(det) < 1e-4) continue;
      const l = Math.max(0, Math.ceil(x + Math.min(0, ax, bx))), r2 = Math.min(n - 1, x + Math.max(0, ax, bx));
      const t = Math.max(0, Math.ceil(z + Math.min(0, az, bz))), b = Math.min(n - 1, z + Math.max(0, az, bz));
      for (let j = t; j <= b; j++) for (let k = l; k <= r2; k++) {
        const a = ((k - x) * bz - (j - z) * bx) / det, c = ((j - z) * ax - (k - x) * az) / det;
        if (a >= -1e-4 && c >= -1e-4 && a + c <= 1.0001) h[j * n + k] = Math.max(h[j * n + k], y + a * u + c * w);
      }
    }
    const o = plot.origin;
    const at = (x, z) => {
      const i = Math.round(2 * (x - o.x)) + n / 2, j = Math.round(2 * (z - o.z)) + n / 2;
      return o.y + (i < 0 || i >= n || j < 0 || j >= n ? 0 : h[j * n + i]);
    };
    surveys.set(geo, at);
    return at;
  }
  function rooftops(plot, d, line, posts) {
    var _a, _b, _c, _d;
    if (!((_a = plot == null ? void 0 : plot.mesh) == null ? void 0 : _a.geometry)) return;
    const { origin: o, mast } = plot, at = heights(plot), possible = [];
    const aim = (_b = line.aim) != null ? _b : { x: line.x - line.nx * 8, z: line.z - line.nz * 8 };
    const clear2 = (_c = line.keepClear) != null ? _c : [];
    for (let x = o.x - 31; x <= o.x + 31; x += 0.75) for (let z = o.z - 31; z <= o.z + 31; z += 0.75) {
      const y = at(x, z);
      if (y - o.y < 3.7 || y - o.y > 15 || mast && Math.hypot(x - o.x - mast.x, z - o.z - mast.z) < 5.4) continue;
      const p = { x, y, z }, forward = depth(line, p), range = dist(p, aim);
      if (forward < 2.35 || forward > 27 || range < 8 || range > 36 || clear2.some((q) => dist(q, p) < 4.8)) continue;
      const lateral = (x - line.x) * line.nz - (z - line.z) * line.nx;
      if (Math.abs(lateral) < 3.85) continue;
      const c = (aim.x - x) / range, s = (aim.z - z) / range;
      const height = (u, v) => at(x + c * u - s * v, z + s * u + c * v);
      const grade = Math.max(...[-0.8, 0, 0.8].flatMap((u) => [-0.65, 0.65].map((v) => Math.abs(height(u, v) - y))));
      if (grade > 0.64) continue;
      const pitch = Math.atan2(((_d = line.y) != null ? _d : o.y) + 2.58 - (y + 2.86), range);
      if (pitch < -0.62) continue;
      let open = true;
      for (let t = 1; t < range; t += 0.65) if (height(t, 0) > y + 2.46 + t * Math.tan(pitch)) {
        open = false;
        break;
      }
      if (!open) continue;
      const cornice = height(1.75, 0) < y - 2;
      const score = (cornice ? 4 : 0) - grade * 5 - Math.abs(forward - 7) * 0.3 - Math.abs(Math.abs(lateral) - 9) * 0.22 - Math.abs(y - o.y - 7) * 0.29;
      possible.push({
        x,
        y: y + 0.05,
        z,
        cell: d.cell,
        road: 0,
        kneel: true,
        roof: true,
        facing: face(p, aim),
        pitch,
        score,
        lateral
      });
    }
    possible.sort((p, q) => q.score - p.score);
    if (!possible.length) return;
    const first = possible[0];
    posts.push(first);
    const second = possible.find((p) => p.lateral * first.lateral < 0 && p.score > first.score - 4.2);
    if (second) posts.push(second);
  }
  function corner(plot, d, line, posts, { map, floor }) {
    const at = heights(plot);
    let best;
    for (const side of [-1, 1]) for (let j = 2.7; j < 13; j += 0.75) for (let k = 4.8; k <= 15; k += 0.75) {
      const x = line.x + j * line.nx + side * k * line.nz, z = line.z + j * line.nz - side * k * line.nx;
      const p = { x, z }, room = map.room(p);
      if (room < 1 || room > 2.75 || line.keepClear.some((q) => dist(q, p) < 3.4)) continue;
      const y = floor(x, z);
      if (at(x, z) > y + 1.6 || at(x + 2 * line.nz * side, z - 2 * line.nx * side) < y + 2.8) continue;
      const score = 10 - room - 0.28 * Math.abs(k - 7) - 0.23 * Math.abs(j - 5);
      if (best && score <= best.score || !map.clear(p, line.aim, 0.55)) continue;
      best = { x, y, z, cell: d.cell, road: 0, shield: true, kneel: true, facing: face(p, line.aim), score };
    }
    if (best) posts.push(best);
  }
  function deploy(g, e, edge, barrier, aUnit, dUnit) {
    var _a, _b, _c, _d;
    const a = positions.get(e.a), b = positions.get(e.b);
    const lanes = roads(e), posts = [], sites = barricades.sites.filter((s) => s.edge === edge);
    if (!a || !b || !lanes.length) return posts;
    const grid = B.survey(lanes[0][lanes[0].length >> 1], g, plots, positions, 216);
    if (barrier) {
      grid.footprint({ ...barrier, w: (barrier.width || 5) + 1.6, d: 6.75 }, true);
      for (const p of (_a = barrier.keepClear) != null ? _a : []) grid.lane(p.x, p.z, p.x, p.z, 2.28);
    }
    const reserve2 = (p) => grid.lane(p.x, p.z, p.x, p.z, 0.96);
    let line;
    const pickLine = (road) => {
      if (barrier) return barrier;
      const mid = road[road.length >> 1];
      if (!sites.length) return;
      const s = sites.reduce((u, v) => dist(mid, u) < dist(mid, v) ? u : v);
      const sign = depth(s, positions2D(dUnit.cell)) < depth(s, positions2D(aUnit.cell)) ? -1 : 1;
      return { x: s.x, z: s.z, nx: sign * s.nx, nz: sign * s.nz };
    };
    function positions2D(i) {
      const p = positions.get(i);
      return { x: p.x, z: p.y };
    }
    const safe = (p) => !line || Math.abs(depth(line, p)) > (barrier ? 1.75 : 1.48);
    const flank = (p) => {
      var _a2;
      return !barrier || Math.abs((p.x - line.x) * line.nz - (p.z - line.z) * line.nx) > ((_a2 = line.width) != null ? _a2 : 5) * 0.5 + 0.98;
    };
    const assign = (p, s, side, road, kneel) => {
      const along = (b.x - a.x) * s.nx + (b.y - a.y) * s.nz;
      const towards = side * (along < 0 ? -1 : 1);
      const cell = line ? (depth(line, p) > 0 ? dUnit : aUnit).cell : towards === 1 ? e.b : e.a;
      const facing = line ? face(p, line) : Math.atan2(side * s.nz, -side * s.nx);
      posts.push({ ...p, cell, road, kneel, facing, shield: !!line });
      reserve2(p);
    };
    const covered = /* @__PURE__ */ new Set();
    for (const s of sites) {
      const delta = (l) => Math.min(...l.map((p) => dist(p, s)));
      const road = lanes.reduce((l, m) => delta(l) < delta(m) ? l : m);
      grid.footprint({ ...s, w: s.scale * 5.5, d: s.scale * 3.3 }, true);
      if (barrier || !s.guards.length) continue;
      line = pickLine(road);
      for (const p of s.guards) assign(p, s, p.side, lanes.indexOf(road), p.kneel);
      if (new Set(s.guards.map((p) => p.side)).size === 2) covered.add(road);
    }
    for (const [index, road] of lanes.entries()) {
      if (covered.has(road)) continue;
      line = pickLine(road);
      const clear2 = (p2, k2) => safe(p2) && flank(p2) && grid.footprint({ ...p2, w: 1.55 * k2, d: 1.66 * k2 });
      const at = (p2, u) => ({ ...p2, x: p2.x + p2.nz * u, z: p2.z - p2.nx * u });
      let pair, best = -Infinity;
      search: for (const gap of [11, 8.6, 6.4, 4.2, 3]) for (const off of [1.42, -1.42, 0.86, -0.86, 0]) {
        const k2 = gap < 5 ? 0.71 : 0.94;
        for (let n = 0; n < road.length; n++) {
          const i = (road.length >> 1) + (n % 2 ? (n + 1) / 2 : -n / 2);
          const l = road[i - Math.round(gap)], h = road[i + Math.round(gap)];
          if (!l || !h || Math.abs(off) > ((_b = l.width) != null ? _b : 5) * 0.5 - 0.33) continue;
          const p2 = at(l, off), q2 = at(h, off);
          if (!clear2(p2, k2) || !clear2(q2, k2) || dist(p2, q2) < 2.6) continue;
          const wall = (v) => !grid.footprint({ ...at(v, off < 0 ? -1.36 : 1.36), w: 1.12, d: 1.34 });
          const score = gap * 0.32 + Math.abs(off) + (wall(p2) ? 3 : 0) + (wall(q2) ? 3 : 0) - n * 0.065;
          if (score > best) {
            best = score;
            pair = { p: p2, q: q2, k: k2 };
          }
          if (score > 10.1) break search;
        }
      }
      if (!pair && line) {
        shoulder: for (const p2 of road) {
          const limit = ((_c = p2.width) != null ? _c : 4.8) * 0.5 + 0.28;
          for (const off of [0, limit, -limit, limit * 0.7, -limit * 0.7]) {
            const spot = at(p2, off);
            if (clear2(spot, 0.84)) {
              assign(spot, p2, 1, index, true);
              break shoulder;
            }
          }
        }
      }
      if (!pair) continue;
      const { p, q, k } = pair, len = dist(p, q), axis = { nx: (q.x - p.x) / len, nz: (q.z - p.z) / len };
      for (const side of [-1, 1]) {
        const pos = side === 1 ? q : p;
        if (barrier && side > 0 && depth(line, p) * depth(line, q) > 0) continue;
        assign(pos, axis, side, index, side < 0);
        if (len < 7 || barrier || line && depth(line, p) * depth(line, q) > 0) continue;
        for (const lane of [-1.74, 1.74]) {
          const wing = at(pos, lane);
          if (!clear2(wing, k) || dist(wing, road.reduce((x, y) => dist(x, wing) < dist(y, wing) ? x : y)) > ((_d = pos.width) != null ? _d : 5) * 0.5 - 0.32) continue;
          assign(wing, axis, side, index, side > 0);
          break;
        }
      }
    }
    return posts;
  }
  function begin(st, a, d, key, now, speed, barrier, entry) {
    var _a;
    if (reduced.matches || !a || !d || battles.has(key)) return;
    const lo = Math.min(a.cell, d.cell), hi = Math.max(a.cell, d.cell);
    const g = districts.groups.find((g2) => g2.cells.includes(lo) && g2.cells.includes(hi));
    const e = g == null ? void 0 : g.links.find((l) => l.a === lo && l.b === hi || l.a === hi && l.b === lo);
    if (!e && !barrier) return;
    const edge = e && e.a + "/" + e.b;
    const posts = e ? deploy(g, e, edge, barrier, a, d) : [];
    if (barrier) {
      const plot = plots.get(d.cell);
      rooftops(plot, d, barrier, posts);
      if (!posts.length && plot && entry) corner(plot, d, barrier, posts, entry);
    }
    if (!posts.length && (!barrier || !edge)) return;
    const root = new T.Group(), ranks = [];
    root.name = "Cross-street volleys";
    root.userData.roads = new Set(posts.map((p) => p.road)).size;
    const center = (_a = posts[0]) != null ? _a : barrier, size = barrier ? 0.069 : 0.061;
    root.userData.rooftops = posts.filter((p) => p.roof).length;
    root.position.set(center.x, center.y, center.z);
    for (const u of [a, d]) {
      const file = posts.filter((p) => p.cell === u.cell);
      if (!file.length) continue;
      const team = F.build(T, 1, GloryWorkDetail.uniform(st, u.owner), file.length, false);
      team.mesh.scale.setScalar(size);
      team.mesh.frustumCulled = false;
      root.add(team.mesh);
      for (const [i, p] of file.entries()) {
        p.origin = [(p.x - center.x) / size, (p.y - center.y) / size, (p.z - center.z) / size];
        p.first = 0.51 + 0.117 * p.road + (u === a ? 0 : 0.43) + 0.15 * (i % 2);
        p.period = 2.54 + 0.12 * (p.road % 3) + 0.06 * (i % 2);
        F.pose(team, team.actors[i], p.origin, {
          facing: p.facing,
          ready: 0.84,
          walk: 0,
          fall: 0,
          aim: 1,
          aimPitch: p.pitch,
          recoil: 0,
          load: 0,
          crouch: p.kneel ? 0.78 : 0
        });
        p.muzzle = team.actors[i].muzzle.clone().multiplyScalar(size);
      }
      ranks.push({ team, file });
    }
    function batch(color, count, opacity) {
      const material = new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
      const mesh = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), material, Math.max(1, count));
      mesh.frustumCulled = false;
      root.add(mesh);
      return mesh;
    }
    const flash = batch(16757559, posts.length, 0.94), cloud = batch(15985108, posts.length * 3, 0.37);
    const battle = { root, edge, ranks, now, speed, flash, cloud };
    battles.set(key, battle);
    if (edge) barricades.mobilize(edge, true);
    animate(battle, 0);
    scene.add(root);
  }
  const transform = new T.Object3D();
  function puff(mesh, x, y, z, u, v, h, yaw, pitch = 0) {
    transform.position.set(x, y, z);
    transform.scale.set(u, v, h);
    transform.rotation.set(0, yaw, pitch, "YXZ");
    transform.updateMatrix();
    mesh.setMatrixAt(mesh.count++, transform.matrix);
  }
  function animate({ ranks, flash, cloud }, t) {
    flash.count = cloud.count = 0;
    for (const { team, file } of ranks) {
      for (const [i, p] of file.entries()) {
        const actor = team.actors[i], dt = t - p.first;
        const age = dt < 0 ? dt : dt % p.period;
        const raised = dt < 0 ? age : age > p.period - 0.45 ? age - p.period : age;
        const aim = ease((raised + 0.43) / 0.31) * (1 - ease((raised - 0.13) / 0.28));
        const recoil = age < 0 ? 0 : ease(age / 0.055) * (1 - ease((age - 0.055) / 0.2));
        const load = age > 0.5 && age < 2.06 ? (age - 0.5) / 1.56 : 0;
        const cover = p.roof || p.shield ? 1 - aim : age < 0 ? 0 : ease((age - 0.18) / 0.23) * (1 - ease((age - 1.94) / 0.22));
        F.pose(team, actor, p.origin, {
          facing: p.facing,
          ready: 0.84,
          walk: 0,
          fall: 0,
          aim,
          recoil,
          load,
          cover,
          aimPitch: p.pitch,
          crouch: p.kneel ? 0.78 : 0
        });
        if (age < 0 || age > 1.17) continue;
        const { x, y, z } = p.muzzle, c = Math.cos(p.facing), s = -Math.sin(p.facing);
        if (age < 0.135) {
          const size = 1 - ease(age / 0.135);
          puff(flash, x + c * 0.44, y, z + s * 0.44, 1.22 * size, 0.38 * size, 0.41 * size, p.facing, p.pitch);
        }
        for (let j = 0; j < 3; j++) {
          const q = (age - j * 0.051) / 1.05;
          if (q < 0 || q > 1) continue;
          const v = (0.36 + 1.28 * Math.sqrt(q)) * (1 - ease((q - 0.4) / 0.6));
          const u = 0.35 + 1.74 * q + 0.46 * j, w = (j - 1) * (0.34 + 0.65 * q);
          puff(cloud, x + c * u - s * w, y + 0.19 * j + 1.65 * q, z + s * u + c * w, v * 1.24, v * 0.88, v, p.facing);
        }
      }
      team.commit();
    }
    for (const m of [flash, cloud]) if (m.count) m.instanceMatrix.needsUpdate = true;
  }
  function finish(key) {
    if (key == null) {
      clear();
      return;
    }
    const b = battles.get(key);
    if (!b) return;
    battles.delete(key);
    if (b.edge) barricades.mobilize(b.edge, false);
    b.flash.dispose();
    b.cloud.dispose();
    discard(b.root);
  }
  function clear() {
    for (const key of battles.keys()) finish(key);
  }
  function sync(time, skip) {
    if (!battles.size) return false;
    if (skip || reduced.matches) clear();
    else for (const b of battles.values()) animate(b, Math.max(0, time - b.now) * b.speed / 1e3);
    return true;
  }
  function reserve(mask) {
    for (const s of barricades.sites) {
      mask.footprint({ ...s, w: 6.5 * s.scale + 2, d: 10 * s.scale + 3 }, true);
      for (const p of s.guards) mask.lane(p.x, p.z, p.x, p.z, 1.6);
    }
    for (const b of battles.values()) for (const { file } of b.ranks)
      for (const p of file) if (!p.roof) mask.lane(p.x, p.z, p.x, p.z, 1.7);
  }
  return { reserve, begin, finish, sync, clear, get sites() {
    return barricades.sites;
  }, get moving() {
    return battles.size > 0;
  } };
};
