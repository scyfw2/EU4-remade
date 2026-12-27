"use strict";
window.GloryEasternWorks = function(k) {
  const { region, p, at, tri, quad, box, round, panel } = k;
  const africa = region === "maghreb", pi = Math.PI;
  const wall = africa ? 14660992 : 14797476, ashlar = africa ? 12290135 : 12361340;
  const tile = africa ? 2520172 : 4027009, lead = africa ? 3695193 : 5663094;
  const trim = 16049609, iron = 4077876, brick = africa ? 10638386 : 10441020;
  const brass = 14131774, shade = 4798773;
  function arch(x, y, z, r, rise, d, fill) {
    const top = p(x, y + rise * 1.2, z)[1];
    const edge = (j, outer, side) => {
      const t = pi * j / 12, u = Math.cos(t), v = Math.sin(t), a = outer ? 1.17 : 1;
      return p(x - r * a * u, y + rise * a * v * (0.82 + 0.18 * (1 - Math.abs(u))), z + d * side / 2);
    };
    for (let i = 0; i < 12; i++) {
      const a = edge(i, false, 1), b = edge(i + 1, false, 1);
      if (d) quad(shade, a, edge(i, false, -1), edge(i + 1, false, -1), b);
      else tri(fill, p(x, y, z), b, a);
      for (const sign of d ? [1, -1] : [1]) {
        const u = sign === 1 ? i : i + 1, v = sign === 1 ? i + 1 : i;
        const c = edge(u, true, sign), e = edge(v, true, sign);
        quad(i % 2 ? trim : africa ? brick : ashlar, edge(u, false, sign), edge(v, false, sign), e, c);
        if (d) quad(wall, c, e, [e[0], top, e[2]], [c[0], top, c[2]]);
      }
    }
  }
  function cornice(w, d, y, merlons = false) {
    box(shade, 0, y - 0.27, 0, w + 0.32, 0.18, d + 0.32);
    box(trim, 0, y - 0.09, 0, w + 0.57, 0.24, d + 0.57);
    box(tile, 0, y + 0.15, 0, w + 0.32, 0.15, d + 0.32);
    box(wall, 0, y + 0.3, 0, w + 0.22, 0.16, d + 0.22);
    for (const s of [-1, 1]) {
      box(ashlar, 0, y + 0.45, s * d / 2, w + 0.27, 0.43, 0.31);
      box(trim, 0, y + 0.88, s * d / 2, w + 0.41, 0.15, 0.45);
      box(ashlar, s * w / 2, y + 0.45, 0, 0.31, 0.43, d);
      box(trim, s * w / 2, y + 0.88, 0, 0.45, 0.15, d);
      if (merlons) {
        const n = Math.max(2, Math.floor(w / 1.68));
        for (let j = 0; j <= n; j++) {
          const x = (j / n - 0.5) * (w - 0.44);
          box(wall, x, y + 1, s * d / 2, 0.77, 0.48, 0.48);
          box(trim, x, y + 1.48, s * d / 2, 0.54, 0.14, 0.43);
        }
      }
    }
    return y + 1.03;
  }
  function dome(x, y, z, r, vent = false) {
    const n = r > 2 ? 12 : 8, h = vent ? r * 0.62 : r * 0.91;
    round(shade, x, y, z, r * 1.04, 0.18, r * 1.04, n);
    round(vent ? iron : trim, x, y + 0.18, z, r, 0.76, r, n);
    for (let i = 0; i < n; i++) {
      const a = 2 * pi * i / n;
      at(x, z, a, () => panel(vent ? ashlar : tile, 0, y + 0.2, r * Math.cos(pi / n) + 0.025, vent ? 0.19 : r * 0.21, 0.7));
    }
    round(brass, x, y + 0.94, z, r * 1.035, 0.12, r * 1.035, n);
    const spring = y + 1.06;
    for (let j = 0; j < 4; j++) {
      const a = j * pi / 8, b = (j + 1) * pi / 8;
      round(vent ? lead : tile, x, spring + h * Math.sin(a), z, r * Math.cos(a), h * (Math.sin(b) - Math.sin(a)), j === 3 ? 0 : r * Math.cos(b), n);
    }
    const top = spring + h;
    if (vent) {
      round(iron, x, top - 0.13, z, r * 0.29, 0.62, r * 0.3, n);
      round(ashlar, x, top + 0.49, z, r * 0.36, 0.14, r * 0.36, n);
      round(shade, x, top + 0.63, z, r * 0.27, 0.036, r * 0.27, n);
    } else {
      round(brass, x, top - 0.08, z, r * 0.11, 0.55, 0.15, 8);
      round(brass, x, top + 0.47, z, 0.19, 0.63, 0.028, 6);
    }
  }
  function palm(x, z, h) {
    const trunk = h * 0.74;
    round(ashlar, x, -0.8, z, 1.08, 1.08, 1.02, 8);
    round(trim, x, 0.28, z, 1.1, 0.19, 1.1, 8);
    round(6906940, x, 0.47, z, 0.86, 0.045, 0.86, 8);
    round(8544325, x, 0.5, z, 0.32, trunk - 0.5, 0.22, 7);
    for (let j = 0; j < 9; j++) at(x, z, j * 2.4, () => {
      const d = h * (0.34 + j % 3 * 0.041), y = trunk + h * (0.17 + j % 3 * 0.034);
      const a = p(0, trunk, 0), b = p(0, y, d * 0.54), c = p(0, y - h * (0.14 + j % 4 * 0.039), d);
      for (const s of [-1, 1]) {
        const f = p(s * d * 0.17, y - 0.26, d * 0.49);
        tri(s > 0 ? 5268280 : 7504710, a, b, f);
        tri(s > 0 ? 6781241 : 9017162, b, c, f);
      }
    });
  }
  return { africa, wall, ashlar, tile, trim, arch, cornice, dome, palm };
};
window.GloryWorksCourt = function(k, stable, east) {
  var _a, _b, _c, _d;
  const { p, quad, tri, seeded, avenue, verge, at, box, round } = k;
  const openings = [0], pi = Math.PI;
  const delta = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const near = (a, w) => openings.some((t) => Math.abs(delta(a, t)) < w);
  const fronts = [];
  for (const { angle, frontage } of ((_a = k.plan) == null ? void 0 : _a.exits) || []) {
    if (frontage) fronts.push(angle);
    else if (!near(angle, 0.19)) openings.push(angle);
  }
  const fieldGate = (_c = (_b = k.plan) == null ? void 0 : _b.exits) == null ? void 0 : _c.some((e) => !e.frontage && Math.abs(e.angle) < 0.19);
  const bearing = ((_d = k.plan) == null ? void 0 : _d.angle) || 0, radius = (a) => 22.36 + 0.38 * Math.cos(6 * (a + bearing));
  const edge = stable ? 0.222 : 0.329;
  const traffic = [];
  if (k.plan) k.plan.traffic = traffic;
  const stones = east ? [13020551, 12560257, 13811100] : stable ? [9932413, 10261121, 9471604] : [11115912, 11707793, 10655876];
  const curb = east ? 14139807 : 12629150, course = east ? 12822400 : stable ? 11573883 : 10918531;
  verge(() => {
    const centre = p(0, edge + 0.013, 0);
    const corner = (j) => {
      const a2 = j * pi / 27, x = Math.sin(a2), z = Math.cos(a2), r = radius(a2);
      const apron = Math.min((stable ? 14 : 15) / Math.max(Math.abs(x), Math.abs(z)), 18);
      return [[apron, edge], [r + 1.94, 0.082], [r + 2.47, -0.63]].map(([d, h]) => p(x * d, h, z * d));
    };
    let a = corner(0);
    for (let j = 1; j <= 54; j++) {
      const b = corner(j);
      tri(stones[(j >> 2) % 3], centre, a[0], b[0]);
      quad(course, a[0], a[1], b[1], b[0]);
      quad(stones[1], a[1], a[2], b[2], b[1]);
      a = b;
    }
  }, (x, y, z) => y < 0.1 ? 1 : Math.hypot(x, z) > 0.01 ? 0.32 + 0.059 * Math.sin(1.3 * x + z) : 0);
  seeded(921, () => {
    for (const a of openings) {
      const x = Math.sin(a), z = Math.cos(a), r = radius(a);
      if (stable && a === 0 && !fieldGate) continue;
      const rear = stable && Math.abs(a) > pi - 0.06;
      const start = !stable && a === 0 ? 1.35 : r - 0.58;
      avenue(x * start, z * start, x * (r + 2.07), z * (r + 2.07), rear ? 4.61 : a === 0 ? 4.42 : 3.69);
    }
  });
  if (!stable) for (const side of [-1, 1]) {
    const x = side * 4.72;
    at(x, 14.11, 0, () => {
      var _a2;
      box(8089697, 0, 0.07, 0, 1.35, 0.95, 1.35);
      box((_a2 = east == null ? void 0 : east.ashlar) != null ? _a2 : 9523771, 0, 1.02, 0, 1.08, 2.18, 1.08);
      box(curb, 0, 3.2, 0, 1.4, 0.31, 1.4);
      round(4276547, 0, 3.51, 0, 0.47, 0.28, 0.26, 5);
      round(15251816, 0, 3.79, 0, 0.29, 0.53, 0.4, 5);
      round(4144697, 0, 4.32, 0, 0.52, 0.39, 0.11, 5);
    });
  }
  function lane(path, y, width = 3.68) {
    traffic.push({ path, width });
  }
  const entries = [];
  for (const a of openings.slice(1)) {
    const b = Math.abs(a), s = Math.sign(a), r = radius(a) - 0.21;
    const end = [Math.sin(a) * r, Math.cos(a) * r];
    if (stable) {
      if (b > pi - 0.06) continue;
      if (b > 2.05) {
        const start = [0, -19.8], corner = [s * Math.min(12.42, Math.abs(end[0]) - 3.7), -19.8];
        lane(b < 2.5 ? [start, corner, end] : [start, end], 0.392, 3.69);
      } else lane([[0, b > 1.61 ? 2.52 : 0], end], 0.392, 3.69);
    } else entries.push({ a, b, s, end });
  }
  function onRoad(x, z, r) {
    for (const { path, width } of traffic) for (let i = 1; i < path.length; i++) {
      const [a, b] = path[i - 1], dx = path[i][0] - a, dz = path[i][1] - b;
      const t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - a - t * dx, z - b - t * dz) < r + width / 2) return true;
    }
    return false;
  }
  function build(x, z, angle, width, depth, draw) {
    const cs = Math.cos(angle), sn = Math.sin(angle);
    for (const w of [width, width - 2.39, width - 4.78]) {
      if (w < 3.73) break;
      let ok = true, lo = 0, hi = 0;
      const angle0 = Math.atan2(x, z);
      for (const s of [-0.5, 0, 0.5]) for (const t of [-0.5, 0.5]) {
        const u = (w + 0.6) * s, v = (depth + 0.6) * t;
        const X = x + cs * u + sn * v, Z = z - sn * u + cs * v;
        const a = Math.atan2(X, Z), r = Math.hypot(X, Z);
        if (r > radius(a) + 1.93) ok = false;
        const theta = delta(a, angle0);
        lo = Math.min(lo, theta);
        hi = Math.max(hi, theta);
      }
      const axis = angle0 + (lo + hi) / 2, half = (hi - lo) / 2;
      if (!ok || near(axis, half + 0.113)) continue;
      if (fronts.some((a) => Math.abs(delta(axis, a)) < half + 0.04) && Math.hypot(x, z) + depth * 0.5 > 22.58) continue;
      for (const u of [-w * 0.5, 0, w * 0.5]) if (onRoad(x + cs * u, z - sn * u, depth * 0.5 + 0.49)) ok = false;
      if (!ok) continue;
      at(x, z, angle, () => {
        box(stones[1], 0, -0.68, 0, w + 0.48, 1.04, depth + 0.64);
        draw(w, depth);
      });
      return true;
    }
    return false;
  }
  return { lane, near, build, entries, onRoad, traffic, fieldGate };
};
