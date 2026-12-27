"use strict";
window.GlorySeawall = (() => {
  const samples = 96, step = 2 * Math.PI / samples;
  const offset = (n, d) => (n + d + samples) % samples;
  function trace(r, plot, ports, lanes, neighbors) {
    const o = plot.origin, vertices = plot.mesh.geometry.attributes.position.array;
    const coast = [], reach2 = new Float32Array(samples);
    for (let n = 0; n < samples; n++) {
      const u = Math.cos(n * step), v = Math.sin(n * step);
      const wet = (d2) => r.wet(o.x + d2 * u, o.z + d2 * v);
      let d = 5;
      while (d < 46 && !wet(d)) d++;
      if (d >= 46 || !wet(d + 6) || !wet(d + 13) || !wet(d + 18)) continue;
      let open = 0;
      for (const t of [8, 15, 22, 28]) open = Math.max(open, r.exposure(o.x + u * (d + t), o.z + v * (d + t)));
      if (open < 48) continue;
      coast.push({ n, u, v, d });
    }
    if (coast.length < 4) return [];
    for (let j = 0; j < vertices.length; j += 3) {
      if (vertices[j + 1] < -0.075) continue;
      const x = vertices[j], z = vertices[j + 2], len = Math.sqrt(x * x + z * z);
      if (len < 14) continue;
      const k = offset(Math.round(Math.atan2(z, x) / step), 0);
      reach2[k] = Math.max(reach2[k], len);
    }
    const rim = Array(samples).fill(null);
    function clear(x, z) {
      for (const q of ports) {
        const a = x - q.x, b = z - q.y, s = Math.sin(q.angle), c = Math.cos(q.angle);
        const u = a * c - b * s, v = a * s + b * c;
        if (Math.abs(u) < 31 && v > -25 && v < 22) return false;
        if (Math.hypot(x - q.berth.x, z - q.berth.y) < 21) return false;
      }
      for (const b of r.spans) {
        const a = x - b.x, h = z - b.z;
        if (Math.abs(a) > 25 || Math.abs(h) > 25) continue;
        if (Math.abs(a * b.nx + h * b.nz) < b.width / 2 + 8 && Math.abs(h * b.nx - a * b.nz) < 21) return false;
      }
      for (const q of neighbors) if ((x - q.x) ** 2 + (z - q.y) ** 2 < q.r2) return false;
      for (const e of lanes) {
        const dx = x - e.x, dz = z - e.z;
        if (Math.abs(dx * e.dz - dz * e.dx) < 12 && Math.abs(dx * e.dx + dz * e.dz) < 19) return false;
      }
      return true;
    }
    for (const { n, u, v, d } of coast) {
      let outer = 0;
      for (let j = -5; j <= 5; j++) outer = Math.max(outer, reach2[offset(n, j)] * Math.cos(j * step));
      const a = Math.max(d + 0.8, outer + 1.75);
      if (!r.wet(o.x + u * (a + 4), o.z + v * (a + 4))) continue;
      if (!clear(o.x + u * a, o.z + v * a) || !clear(o.x + u * (a + 3), o.z + v * (a + 3))) continue;
      rim[n] = { u, v, a, d };
    }
    const start = rim.findIndex((q, i) => {
      var _a;
      return !q || Math.abs(q.a - ((_a = rim[offset(i, -1)]) == null ? void 0 : _a.a)) > 5.2;
    });
    const groups = [];
    let chain = [];
    const finish = () => {
      if (chain.length >= 4) {
        const line = chain.map((q, i) => {
          const get = (j) => chain[Math.max(0, Math.min(chain.length - 1, j))].a;
          const avg = (get(i - 2) + 2 * get(i - 1) + 3 * q.a + 2 * get(i + 1) + get(i + 2)) / 9;
          const d = Math.max(q.a - 0.43, avg);
          const back = Math.min(-2.35, q.d - d - 1.63);
          let heel = back;
          while (heel > back - 6 && d + heel > 5 && r.altitude(o.x + q.u * (d + heel), o.z + q.v * (d + heel)) < 2.92) heel -= 0.75;
          return { u: q.u, v: q.v, r: d, back, heel };
        });
        const length = line.slice(1).reduce((sum, b, j) => {
          const a = line[j];
          return sum + Math.hypot(b.u * b.r - a.u * a.r, b.v * b.r - a.v * a.r);
        }, 0);
        if (length > 6.8) groups.push({ line, length });
      }
      chain = [];
    };
    for (let j = 0; j < samples + (start < 0 ? 1 : 0); j++) {
      const q = rim[offset(Math.max(0, start), j)];
      if (!q || chain.length && Math.abs(q.a - chain.at(-1).a) > 5.2) finish();
      if (q) chain.push(q);
    }
    finish();
    return groups;
  }
  const toe = [3.96, -1.15, 2.48, 1.28];
  const reach = toe[0] + (toe[2] - toe[0]) * -toe[1] / (toe[3] - toe[1]);
  function waterline(o, line, city = false) {
    const at = (q, d) => [o.x + q.u * (q.r + d), o.z + q.v * (q.r + d)];
    const front = line.map((q) => at(q, reach));
    if (city && (line[0].u !== line.at(-1).u || line[0].v !== line.at(-1).v)) {
      for (let j = line.length - 1; j >= 0; j--) front.push(at(line[j], line[j].heel));
    }
    return front;
  }
  function revetment(k, line, level, regional, top) {
    var _a, _b, _c;
    const { quad, round, box, p, at, pick, random } = k;
    const chalk = regional ? 15257500 : 14010542, wall = regional ? 12032630 : 10458761;
    const stone = regional ? [12163699, 12691847, 13217408] : [10195587, 11182738, 11379084];
    const base = [5790038, 7235935, 6381400], iron = 3620157;
    const R = (q, x, y) => p(q.u * (q.r + x), y, q.v * (q.r + x));
    const end = line.length - 1;
    for (let j = 0; j < end; j++) {
      const a = line[j], b = line[j + 1], l = (_a = a.heel) != null ? _a : a.back, h = (_b = b.heel) != null ? _b : b.back;
      const band = (color, u, y, x, w) => quad(color, R(a, u, y), R(b, u, y), R(b, x, w), R(a, x, w));
      band(pick(base), ...toe);
      band(8551276, 2.48, 1.28, 1.9, 1.36);
      band(pick(stone), 1.9, 1.36, 1.14, top - 0.57);
      band(wall, 1.14, top - 0.57, 1.34, top - 0.46);
      band(chalk, 1.34, top - 0.46, 1.21, top + 0.12);
      band(chalk, 1.21, top + 0.12, -0.12, top + 0.12);
      band(wall, -0.12, top + 0.12, -0.12, top - 0.94);
      quad(pick(stone), R(a, -0.12, top - 0.94), R(b, -0.12, top - 0.94), R(b, h, top - 1.09), R(a, l, top - 1.09));
      quad(wall, R(a, l, top - 1.09), R(b, h, top - 1.09), R(b, h, -0.69), R(a, l, -0.69));
      for (const y of [2.09, 3.17, 4.25]) {
        if (y > top - 0.82) continue;
        const x = 1.946 - 0.76 * (y - 1.36) / (top - 0.57 - 1.36);
        band(8419171, x, y, x - 0.014, y + 0.082);
      }
      for (let d = 0; d < 2; d++) {
        const t = 0.18 + d * 0.53, rad = 2.4 + random() * 1.56;
        const x = a.u * (a.r + rad) * (1 - t) + b.u * (b.r + rad) * t;
        const z = a.v * (a.r + rad) * (1 - t) + b.v * (b.r + rad) * t;
        at(x, z, random() * 3, () => {
          const r = 0.64 + 0.64 * random();
          round(pick(base), 0, -0.53, 0, r, r * 1.33 + 0.54, r * 0.64, 5);
        });
      }
    }
    const closed = line[0].u === line[end].u && line[0].v === line[end].v;
    for (const [j, q] of line.entries()) {
      if (closed && j === end) continue;
      const last = !closed && (j === 0 || j === end);
      if (!last && j % 5) continue;
      if (last) {
        const outer = R(q, 1.14, top - 0.57), foot = R(q, 1.9, 1.36), heel = (_c = q.heel) != null ? _c : q.back;
        quad(base[1], R(q, 1.14, -1.15), R(q, 3.96, -1.15), R(q, 2.48, 1.28), foot);
        quad(wall, R(q, 1.14, -1.15), foot, outer, R(q, -0.12, top - 0.94));
        quad(wall, R(q, 1.14, -1.15), R(q, -0.12, top - 0.94), R(q, heel, top - 1.09), R(q, heel, -0.69));
      }
      at(q.u * q.r, q.v * q.r, Math.atan2(q.u, q.v), () => {
        box(wall, 0, -0.54, 1.24, 1.33, top - 0.07, 1.41);
        box(chalk, 0, top - 0.61, 0.92, 1.62, 0.91, 1.91);
        box(wall, 0, top + 0.3, 0.87, 1.24, 0.32, 1.44);
        if (last) {
          const cap = level === 0 ? top - 1.18 : top - 0.68;
          const back = level === 0 ? q.back : Math.max(q.back, -2.52);
          box(pick(stone), 0, -0.44, (back + 1.24) / 2, 1.48, cap + 0.44, 1.3 - back);
          box(level === 0 ? wall : chalk, 0, cap, (back + 1.24) / 2, 1.59, level === 0 ? 0.18 : 0.41, 1.37 - back);
        }
        if (level > 2 && (j % 10 === 0 || last && end > 12)) {
          round(iron, 0, top + 0.6, 0.78, 0.21, 1.17, 0.13, 6);
          round(iron, 0, top + 1.76, 0.78, 0.15, 0.23, 0.58, 6);
          round(16768390, 0, top + 1.99, 0.78, 0.42, 0.85, 0.51, 6);
          for (const i of [-1, 1]) box(iron, 0.4 * i, top + 1.94, 0.78, 0.08, 0.91, 0.11);
          round(4546905, 0, top + 2.82, 0.78, 0.69, 0.48, 0.1, 6);
        }
      });
    }
  }
  function ends(o, groups, top) {
    const list = [];
    for (const { line } of groups) {
      if (line.length < 2 || line[0].u === line.at(-1).u && line[0].v === line.at(-1).v) continue;
      for (const [j, t] of [[0, -1], [line.length - 1, 1]]) {
        const flank = {};
        for (let cut = 0; cut <= Math.min(12, (line.length - 2) * 0.5); cut += 3) {
          const n = j - cut * t, a = line[n], b = line[n - t], x = a.u * a.r, z = a.v * a.r;
          const dx = x - b.u * b.r, dz = z - b.v * b.r, l = Math.hypot(dx, dz) || 1;
          list.push({ x: o.x + x, z: o.z + z, u: a.u, v: a.v, dx: dx / l, dz: dz / l, top, cut, flank });
        }
      }
    }
    return list;
  }
  function seaDistance(r, x, z, u, v, limit) {
    for (let d = 4; d <= limit; d++) {
      if (!r.wet(x + d * u, z + d * v) || !r.wet(x + (d + 7) * u, z + (d + 7) * v) || !r.wet(x + (d + 14) * u, z + (d + 14) * v)) continue;
      for (const s of [9, 16, 24, 32]) if (r.exposure(x + (d + s) * u, z + (d + s) * v) > 37) return d;
    }
    return Infinity;
  }
  function facesSea(r, x, z) {
    if (!r.ocean || r.wet(x, z) || r.altitude(x, z) <= 0.5) return false;
    for (let n = 0; n < samples; n++) {
      if (seaDistance(r, x, z, Math.cos(n * step), Math.sin(n * step), 52) < Infinity) return true;
    }
    return false;
  }
  function apron(T, r, keep, i, neighbors, parts) {
    const gun = keep.name === "coastal_fort", o = keep.position;
    const radius = gun ? 29.15 : keep.name === "large_fortress" ? 33.5 : keep.name === "fortress" ? 30.85 : 23;
    const yaw = keep.rotation.y, forwardX = Math.sin(yaw), forwardZ = Math.cos(yaw);
    const top = Math.max(4.4, o.y + (gun ? 1.82 : 1.48)), rim = [];
    let first = Infinity, sea = Infinity;
    for (let n = 0; n < samples; n++) {
      const u = Math.cos(n * step), v = Math.sin(n * step), face = u * forwardX + v * forwardZ;
      const coast = seaDistance(r, o.x, o.z, u, v, gun ? 52 : radius + 14);
      sea = Math.min(sea, coast);
      if (face > 0.74) first = Math.min(first, coast);
      rim.push({ u, v, face, coast });
    }
    if (!Number.isFinite(sea) || !gun && sea > radius + 3) return;
    const island = !gun && rim.filter((a) => Number.isFinite(a.coast)).length > samples * 0.75;
    const limit = gun ? Infinity : r.clearance(o.x, o.z) - 5.5;
    const inner = (gun ? 16 : radius * 0.485) * keep.scale.x / (gun ? 1.21 : 1);
    if (limit < inner + 5) return;
    const shift = gun ? Math.min(15, Math.max(4, (isFinite(first) ? first : sea) + 9 - radius)) : 0;
    const blocked = (x, z) => {
      for (const { q, kind } of neighbors) {
        const u = x - q.x, v = z - q.y;
        if (kind !== "port") {
          if (u * u + v * v < 26 * 26) return true;
          continue;
        }
        const s = Math.sin(q.angle), c = Math.cos(q.angle);
        if (Math.abs(c * u - s * v) < 26.25 && s * u + c * v > -23 && s * u + c * v < 24) return true;
        if (q.berth && (x - q.berth.x) ** 2 + (z - q.berth.y) ** 2 < 22 ** 2) return true;
      }
      return false;
    };
    for (const a of rim) {
      const { u, v, face, coast } = a;
      const forward = shift * face;
      const d = forward + Math.sqrt(radius ** 2 - shift ** 2 + forward ** 2);
      a.r = Math.min(limit, Math.max(gun ? 27.45 : 0, d));
      a.back = inner - a.r;
      a.show = gun ? face > -0.13 || coast <= a.r + 3.5 : island || coast <= radius + 3;
    }
    const hits = rim.map((a) => a.show);
    for (const [n, a] of rim.entries()) {
      if (!a.show && !gun) {
        let l = 1, h = 1;
        while (l < 12 && !hits[offset(n, -l)]) l++;
        while (h < 12 && !hits[offset(n, h)]) h++;
        a.show = l + h <= 12 || Math.min(l, h) <= 2;
      }
      if (a.show && blocked(o.x + a.r * a.u, o.z + a.r * a.v)) a.show = false;
    }
    const segments = [];
    let line = [];
    const start = rim.findIndex((a) => !a.show);
    function finish() {
      if (line.length >= 3) segments.push({ line });
      line = [];
    }
    for (let j = 0; j < samples + (start < 0 ? 1 : 0); j++) {
      const a = rim[offset(Math.max(0, start), j)];
      if (a.show) line.push(a);
      else finish();
    }
    finish();
    if (!segments.length) return;
    const mesh = GloryArchitecture.street(T, 42177 + i, (k) => {
      const { p, quad, box, round, at } = k;
      for (const { line: line2 } of segments) {
        revetment(k, line2, 0, false, top);
        if (!gun) continue;
        for (let j = 1; j < line2.length; j++) {
          const a = line2[j - 1], b = line2[j];
          const pt = (q, x, h) => p(q.u * (q.r + x), top - 0.91 + h, q.v * (q.r + x));
          for (const [d, w, c] of [[-0.4, -0.96, 13615786], [-1, -3.49, j % 2 ? 11443846 : 12102292], [-3.52, -3.85, 8550245]]) {
            quad(c, pt(a, d, 0), pt(b, d, 0), pt(b, w, 0), pt(a, w, 0));
          }
          if (j % 8 || a.face < 0.21) continue;
          at(a.u * (a.r - 1.51), a.v * (a.r - 1.51), Math.atan2(a.u, a.v), () => {
            box(8682863, 0, top - 1, 0, 1.66, 0.26, 1.34);
            for (const s of [-1, 1]) {
              round(4737865, s * 0.39, top - 0.75, 0, 0.215, 0.78, 0.173, 7);
              round(2435368, s * 0.39, top, 0, 0.26, 0.14, 0.24, 7);
            }
          });
        }
      }
    });
    mesh.position.set(o.x, 0, o.z);
    parts.push(mesh);
    const live = segments.flatMap((s) => s.line);
    keep.userData.bastion = { segments, samples: live.length, offshore: live.filter((a) => r.wet(o.x + a.u * (a.r + 2), o.z + a.v * (a.r + 2))).length, joins: 0 };
    if (gun) keep.userData.bastion.waterline = segments.map(({ line: line2 }) => waterline(o, line2));
    return ends(o, segments, top);
  }
  function refresh(T, st, r, shores, plots, positions, groups, scene, combine, discard) {
    var _a;
    if (!r.ocean) return;
    for (const [i, s] of shores) {
      const c = st.cells[i];
      if (!["city", "industry", "factory", "stable"].includes(c.buildingKind)) continue;
      const o = plots.get(i).origin, ports = [], neighbors = [];
      for (let j = 0; j < 6; j++) {
        const id = Ew4Battlefield.neighbor(i, j, st.width, st.height), q = positions.get(id);
        if (!q) continue;
        if (q.berth) ports.push(q);
        else neighbors.push({ x: q.x, y: q.y, r2: st.cells[id].buildingKind ? 28 ** 2 : 24 ** 2 });
      }
      const lanes = ((_a = groups.find((g) => g.cells.includes(i))) == null ? void 0 : _a.links) || [];
      const key = JSON.stringify([ports, neighbors, lanes.map((e) => [e.x, e.z])]);
      if (s.key === key) continue;
      if (s.mesh) discard(s.mesh);
      s.key = key;
      s.mesh = null;
      const plot = plots.get(i), segments = trace(r, plot, ports, lanes, neighbors);
      s.corniche = segments;
      s.waterline = segments.map(({ line }) => waterline(o, line, true));
      s.sea = segments.map(({ line, length }) => ({ length, samples: line.length }));
      s.ends = ends(o, segments, Math.max(4.1, o.y + 1.14));
      if (!segments.length) continue;
      const parts = GloryArchitecture.street(T, 978521 + i, (k) => {
        for (const { line } of segments) revetment(k, line, c.buildingLevel, plot.region, Math.max(4.1, o.y + 1.14));
      });
      parts.position.set(o.x, 0, o.z);
      const mesh = combine([parts]);
      mesh.name = "Seawall " + i;
      scene.add(mesh);
      s.mesh = mesh;
    }
  }
  return { refresh, apron, facesSea };
})();
