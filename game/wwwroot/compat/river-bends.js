"use strict";
window.GloryRiverBends = /* @__PURE__ */ (() => {
  const clamp = (v, l, h) => Math.max(l, Math.min(v, h));
  const ease = (v) => (v = clamp(v, 0, 1), v * v * (3 - 2 * v));
  const point = (p, d) => ({ x: p.x + p.nx * d, z: p.z + p.nz * d });
  const length = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
  function stations(line) {
    let len = 0;
    for (let j = 0; j < line.length; j++) {
      if (j) len += length(line[j - 1], line[j]);
      line[j].s = len;
    }
    return len;
  }
  function station(line, s) {
    let j = 1;
    while (j < line.length - 1 && line[j].s < s) j++;
    const a = line[j - 1], b = line[j], t = clamp((s - a.s) / (b.s - a.s), 0, 1);
    const p = { s };
    for (const k of ["x", "z", "nx", "nz", "w"]) p[k] = a[k] + (b[k] - a[k]) * t;
    const n = Math.hypot(p.nx, p.nz);
    p.nx /= n;
    p.nz /= n;
    return p;
  }
  function reach(a, b, wet, across = false) {
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
    const turn = Math.atan2(a.nx * b.nz - b.nx * a.nz, a.nx * b.nx + a.nz * b.nz);
    if (!across && (turn < 0.42 || turn > 2.31 || d > 57 || dz * a.nx - dx * a.nz < d * 0.31 || dz * b.nx - dx * b.nz < d * 0.31)) return;
    const dir = across ? Math.sign(dz * a.nx - dx * a.nz) : 1;
    const h = dir * d / (3 * Math.cos(turn / 4) ** 2), n = Math.ceil(d * 1.24);
    const line = [];
    for (let j = 0; j <= n; j++) {
      const t = j / n, s = 1 - t, f = t * t * (1 + 2 * s);
      const x = a.x + f * dx + 3 * s * t * h * (t * b.nz - s * a.nz);
      const z = a.z + f * dz + 3 * s * t * h * (s * a.nx - t * b.nx);
      const u = 2 * s * t * dz + h * (s * (1 - 3 * t) * a.nx + t * (1 - 3 * s) * b.nx);
      const v = -2 * s * t * dx + h * (s * (1 - 3 * t) * a.nz + t * (1 - 3 * s) * b.nz);
      const m = Math.hypot(u, v);
      line.push({ x, z, nx: dir * u / m, nz: dir * v / m, w: (a.width + f * (b.width - a.width)) / 2 });
    }
    const len = stations(line), exits = [];
    let gap = 0;
    for (const p of line) {
      const test = (d2) => wet(p.x + p.nx * d2, p.z + p.nz * d2);
      let hit = false;
      for (let d2 = across ? -12 : -6; d2 <= 12; d2 += 1.5) if (test(d2)) {
        hit = true;
        break;
      }
      gap = hit ? 0 : gap + 1;
      if (gap > 3) return;
      if (p.s > 5 && len - p.s > 5 && test(18) && test(16)) exits.push(p.s);
    }
    let mouth = null;
    if (!across && exits.length >= 3) {
      const s = (exits[0] + exits.at(-1)) / 2;
      const half = clamp((exits.at(-1) - exits[0]) * 0.53, 2.8, 5.6);
      if (Math.min(s, len - s) > half + 6) mouth = { s, half };
    }
    return { line, len, mouth, across };
  }
  function frontage(bank, line, reverse) {
    const path = (reverse ? line.slice().reverse() : line).map((p) => ({ ...p, ...point(p, p.w + 3.45) }));
    stations(path);
    const t = (path[1].z - path[0].z) * bank.nx - (path[1].x - path[0].x) * bank.nz;
    bank.fronts[t > 0 ? 1 : 0] = [5, 7.84, 10].map((s) => {
      const p = station(path, s), x = p.x - bank.x, z = p.z - bank.z;
      return {
        x: x * bank.nx + z * bank.nz,
        z: z * bank.nx - x * bank.nz,
        yaw: Math.atan2(p.nx * bank.nz - p.nz * bank.nx, p.nx * bank.nx + p.nz * bank.nz)
      };
    });
  }
  function pose(bank, t, d = 3.45) {
    const f = bank.fronts[t > 0 ? 1 : 0][Math.abs(t) < 6 ? 0 : Math.abs(t) < 9 ? 1 : 2];
    return { x: f.x + (d - 3.45) * Math.cos(f.yaw), z: f.z - (d - 3.45) * Math.sin(f.yaw), yaw: f.yaw };
  }
  function continuation(run, banks, wet) {
    var _a;
    const { mouth, line } = run;
    const m = station(line, mouth.s), h = m.w + 5, start = point(m, h);
    let match;
    for (const b2 of banks) {
      const dx = b2.x - m.x, dz = b2.z - m.z, d2 = Math.hypot(dx, dz);
      if (d2 < 24 || d2 > 42 || d2 >= ((_a = match == null ? void 0 : match.d) != null ? _a : Infinity)) continue;
      const along = (dz * b2.nx - dx * b2.nz) / d2, arm2 = along > 0 ? 0 : 1;
      if (b2.linked[arm2] || Math.abs(along) < 0.8 || dx * m.nx + dz * m.nz < 0.93 * d2) continue;
      let clear = true;
      for (let i = 2; i <= 8; i++) {
        const x = m.x + i * dx / 10, z = m.z + i * dz / 10;
        if (![-6, -3, 0, 3, 6].some((u) => wet(x + u * m.nz, z - u * m.nx))) {
          clear = false;
          break;
        }
      }
      if (clear) match = { b: b2, d: d2, arm: arm2 };
    }
    if (!match) return;
    const { b, d, arm } = match, sign = arm ? -1 : 1;
    const n = Math.ceil(d - h), branch = [];
    for (let j = 0; j <= n; j++) {
      const t = j / n, s = 1 - t, f = t * t * (1 + 2 * s);
      const x = b.x + f * (start.x - b.x) + n * t * s * (s * sign * b.nz + t * m.nx);
      const z = b.z + f * (start.z - b.z) + n * t * s * (-s * sign * b.nx + t * m.nz);
      const dx = 6 * s * t * (start.x - b.x) + n * (s * (1 - 3 * t) * sign * b.nz + t * (2 - 3 * t) * m.nx);
      const dz = 6 * s * t * (start.z - b.z) + n * (-s * (1 - 3 * t) * sign * b.nx + t * (2 - 3 * t) * m.nz);
      const k = -sign / Math.hypot(dx, dz);
      branch.push({ x, z, nx: k * dz, nz: -k * dx, w: b.width / 2 });
    }
    b.linked[arm] = true;
    b.runs.push({ line: branch, len: stations(branch), branch: true });
    frontage(b, branch, false);
    mouth.half = b.width / 2 / 1.31;
    mouth.join = { ...start, nx: m.nx, nz: m.nz, w: b.width / 2 };
  }
  function neighbours(a, b, wet) {
    if (a.cell === b.cell) return;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
    if (d > 46) return;
    const u = (dz * a.nx - dx * a.nz) / d, v = (dz * b.nx - dx * b.nz) / d;
    if (Math.min(Math.abs(u), Math.abs(v)) < 0.61) return;
    const i = u > 0 ? 1 : 0, j = v > 0 ? 0 : 1, flip = u * v < 0;
    if (a.linked[i] || b.linked[j]) return;
    const run = reach(a, flip ? { ...b, nx: -b.nx, nz: -b.nz } : b, wet, true);
    if (!run) return;
    run.across = [a.cell, b.cell];
    a.linked[i] = b.linked[j] = true;
    a.runs.push(run);
    frontage(a, run.line, false);
    frontage(b, flip ? run.line.map((p) => ({ ...p, nx: -p.nx, nz: -p.nz })) : run.line, true);
  }
  function plan(spans, wet) {
    const banks = spans.filter((b) => !b.native);
    for (const a of banks) {
      a.runs = [];
      a.fronts = [];
      a.linked = [false, false];
    }
    const candidates = [];
    for (const a of banks) for (const b of banks) {
      if (a === b || a.cell !== b.cell) continue;
      const r = reach(a, b, wet);
      if (r) candidates.push({ a, b, r });
    }
    for (const { a, b, r } of candidates.sort((u, v) => u.r.len - v.r.len)) {
      if (a.linked[1] || b.linked[0]) continue;
      a.linked[1] = b.linked[0] = true;
      a.runs.push(r);
      frontage(a, r.line, false);
      frontage(b, r.line, true);
    }
    for (const b of banks) for (const r of b.runs) if (r.mouth) continuation(r, banks, wet);
    for (let i = 0; i < banks.length; i++) for (let j = 0; j < i; j++) neighbours(banks[j], banks[i], wet);
    for (const b of banks) {
      if (b.linked[b.side > 0 ? 1 : 0]) b.side *= -1;
      for (const sign of [-1, 1]) {
        const i = sign > 0 ? 1 : 0;
        if (b.linked[i]) {
          b.inner[i] = 0;
          continue;
        }
        const line = b.tail(sign), len = stations(line);
        b.runs.push({ line, len, tail: true });
        frontage(b, line, false);
      }
      delete b.tail;
    }
  }
  function grade({ line, len, mouth, tail, branch, across }, { left, top, tw, th, sample, step, water }, grades, deck) {
    const pad = tail || branch ? 11 : 18, inset = clamp(step * 0.112, 0.65, 2.1);
    const nearest = /* @__PURE__ */ new Map();
    for (let j = 1; j < line.length; j++) {
      const a = line[j - 1], b = line[j], dx = b.x - a.x, dz = b.z - a.z;
      const l = b.s - a.s;
      for (let t = across ? -pad : -11; t <= pad; t += sample) {
        const x = Math.round((a.x + a.nx * t - left) / sample), z = Math.round((a.z + a.nz * t - top) / sample);
        for (let v = Math.max(z - 1, 0); v <= z + 1 && v < th; v++) for (let u = Math.max(0, x - 1); u <= x + 1 && u < tw; u++) {
          const index = v * tw + u, px = left + u * sample - a.x, pz = top + v * sample - a.z;
          const f = clamp((dx * px + dz * pz) / (l * l), 0, 1);
          const dist = (px - f * dx) ** 2 + (pz - f * dz) ** 2;
          if (nearest.has(index) && nearest.get(index).dist <= dist) continue;
          nearest.set(index, { dist, s: a.s + f * l });
        }
      }
    }
    const start = line[0], end = line.at(-1);
    const dir = tail || branch || across ? Math.sign((end.z - start.z) * start.nx - (end.x - start.x) * start.nz) : 1;
    for (const [k, { s }] of nearest) {
      const x = left + k % tw * sample, z = top + Math.floor(k / tw) * sample;
      const side = (p2) => dir * ((z - p2.z) * p2.nx - (x - p2.x) * p2.nz);
      if (side(start) < -0.01 || side(end) > 0.01) continue;
      const p = station(line, s), d = (x - p.x) * p.nx + (z - p.z) * p.nz;
      if (d < (across ? -pad : -10.8) || d > pad) continue;
      let edge = Math.abs(d) - p.w;
      if (mouth && d > 0) {
        const u = Math.abs(s - mouth.s) - mouth.half;
        const l = u * 1.31;
        edge = l < 5 && edge < 5 ? 5 - Math.hypot(5 - l, 5 - edge) : Math.min(l, edge);
      }
      if (!tail || edge < 2) water[k] = edge <= 0 ? 1 : 0;
      const blend = tail ? ease((len - s - 1) / 7) : mouth ? ease((pad - d) / 6) : 1;
      const mix = blend * (1 - ease((edge - 5.6) / 4));
      if (mix) grades.set(k, { mix, y: edge < inset ? -5 : deck - 0.42 });
    }
  }
  function rails(run, sign) {
    const { line, len, mouth, tail, branch } = run;
    function sample(s, extra = 0) {
      const p = station(line, s), q = point(p, sign * (p.w + extra));
      return { ...q, nx: sign * p.nx, nz: sign * p.nz, s, bridge: tail || branch ? s : Math.min(s, len - s) };
    }
    function side(from, to, dir) {
      const n = Math.max(1, Math.ceil(Math.abs(to - from) / 1.54)), points = [];
      for (let j = 0; j <= n; j++) points.push(sample(from + (to - from) * j / n));
      if (dir) {
        for (let j = 1; j <= 9; j++) {
          const t = 0.5 * Math.PI * j / 9;
          const p = sample(to + dir * 5 * Math.sin(t) / 1.31, 5 * (1 - Math.cos(t)));
          const c = Math.cos(t), s = dir * Math.sin(t);
          points.push({ ...p, nx: c * p.nx + s * p.nz, nz: c * p.nz - s * p.nx });
        }
        if (mouth.join) {
          const t = mouth.join;
          const x = t.x + dir * t.nz * t.w, z = t.z - dir * t.nx * t.w, tip = points.at(-1);
          const dx = x - tip.x, dz = z - tip.z;
          for (let j = 0; j <= 8; j++) {
            const p = points[points.length - 1 - j], f = ease(1 - j / 8);
            p.x += f * dx;
            p.z += f * dz;
          }
          tip.nx = dir * t.nz;
          tip.nz = -dir * t.nx;
        } else {
          const tip = points.at(-1);
          for (let j = 1; j <= 4; j++) points.push({ ...tip, x: tip.x - dir * tip.nz * j * 1.52, z: tip.z + dir * tip.nx * j * 1.52 });
        }
      }
      const end = stations(points);
      for (const p of points) {
        p.fade = dir && !mouth.join ? ease(1 - (end - p.s) / 8) : tail ? ease(1 - (end - p.s) / 9.4) : 0;
      }
      return points;
    }
    if (!mouth || sign < 0) return [side(0, len, 0)];
    return [side(0, mouth.s - mouth.half - 5 / 1.31, 1), side(len, mouth.s + mouth.half + 5 / 1.31, -1)];
  }
  function build(T, span, seed, region, houses, works) {
    var _a;
    if (!((_a = span.runs) == null ? void 0 : _a.length)) return;
    const stone = region ? 13348487 : 12168605, trim = region ? 15915437 : 14931130;
    const wet = region ? 8678485 : 7368290, slab = region ? 13217417 : 11641998;
    const iron = 4276286;
    return GloryArchitecture.street(T, seed, (kit) => {
      var _a2;
      const { p, quad, at, round, box, streetTree } = kit;
      function local(x, z) {
        const dx = x - span.x, dz = z - span.z;
        return [dx * span.nx + dz * span.nz, dz * span.nx - dx * span.nz];
      }
      for (const run of span.runs) for (const sign of [-1, 1]) for (const row of rails(run, sign)) {
        const yard = run.across || sign > 0 && (houses || works);
        for (const a of row) {
          const exit = a.fade * a.fade;
          a.x += a.nx * exit * 1.92;
          a.z += a.nz * exit * 1.92;
          a.h = -0.055 - 1.49 * a.fade - 3.61 * exit * exit;
          a.width = (yard ? 6.62 : 5.26) * (1 - 0.79 * a.fade);
          const [x, z] = local(a.x, a.z);
          const dx = a.nx * span.nx + a.nz * span.nz, dz = a.nz * span.nx - a.nx * span.nz;
          a.pos = (d, y) => p(x + dx * d, a.h + y, z + dz * d);
          a.place = (d, draw) => at(x + dx * d, z + dz * d, Math.atan2(dx, dz), draw);
        }
        let marker = 3.8;
        for (let j = 1; j < row.length; j++) {
          const a = row[j - 1], b = row[j], w = a.width, v = b.width;
          const face = (c, d, y, h) => quad(c, a.pos(d, y), b.pos(d, y), b.pos(d, h), a.pos(d, h));
          const lane = (c, l, r, y) => quad(c, a.pos(l, y), b.pos(l, y), b.pos(r, y), a.pos(r, y));
          quad(slab, a.pos(0, 0), b.pos(0, 0), b.pos(v, 0), a.pos(w, 0));
          quad(wet, a.pos(w, 0), b.pos(v, 0), b.pos(v, -6), a.pos(w, -6));
          face(wet, 0, -6, -3.76);
          face(j % 4 ? stone : 9996660, 0, -3.76, -0.26);
          face(trim, -0.075, -0.32, 0.045);
          lane(trim, -0.075, 0.46, 0.045);
          if (j === row.length - 1 && b.fade)
            quad(wet, b.pos(0, 0), b.pos(v, 0), b.pos(v, -6), b.pos(0, -6));
          if (Math.min(a.bridge, b.bridge) < 2.05) continue;
          face(wet, -0.025, -2.33, -2.19);
          lane(j % 2 ? stone : trim, 0.54, 1.04, 0.018);
          if (a.s < marker || a.fade > 0.29) continue;
          marker = a.s + 4.4;
          a.place(0.07, () => {
            box(wet, 0, -5.97, 0, 0.44, 6.12, 0.52);
            box(trim, 0, 0.15, 0, 0.53, 0.15, 0.6);
          });
        }
        if (sign < 0) {
          if (!run.tail && !run.branch && !run.across && span.kind === "city") {
            let next2 = 6;
            for (const a of row) {
              if (a.s < next2 || a.bridge < 6) continue;
              a.place(0.39, () => {
                round(iron, 0, 0, 0, 0.24, 0.37, 0.17, 6);
                round(iron, 0, 0.29, 0, 0.11, 2.16, 0.083, 6);
                round(iron, 0, 2.41, 0, 0.31, 0.12, 0.23, 4);
                round(15582077, 0, 2.53, 0, 0.25, 0.56, 0.36, 4);
                round(iron, 0, 3.09, 0, 0.41, 0.27, 0.08, 4);
              });
              next2 = a.s + 8.6;
            }
          }
          continue;
        }
        let next = yard ? 12.7 : 6.6;
        for (const a of row) {
          if (run.across || run.branch || a.s < next || a.fade > 0.14 || a.bridge < (works ? 13.8 : houses ? 8.6 : 4.6)) continue;
          if (houses >= 3 && a.bridge < 13.5) continue;
          const end = row.at(-1).s;
          if (a.s > end - 2) break;
          if (((_a2 = run.mouth) == null ? void 0 : _a2.join) && a.s > end - 12) break;
          const garden = span.kind === "city" && a.bridge > 9 && a.fade < 0.02;
          a.place(garden ? 3.94 : 3.32, () => {
            const r = garden ? 1.43 : 1.15;
            round(8549470, 0, -0.36, 0, r, 0.53, r + 0.06, 9);
            round(8426322, 0, 0.17, 0, r - 0.12, 0.13, r - 0.2, 9);
            streetTree(0, 0, (garden ? 4.27 : 3.18) + kit.random() * 1.28);
            if (garden) {
              for (const u of [-0.64, 0.64]) box(iron, u, -0.1, -1.58, 0.19, 0.56, 0.57);
              for (const v of [-0.23, 0, 0.23]) box(9528128, 0, 0.46, v - 1.58, 1.69, 0.13, 0.19);
              box(7554091, 0, 0.55, -1.27, 1.69, 0.55, 0.14);
              for (const u of [-1, 1]) {
                box(9995114, u * 1.31, -0.09, -1.07, 0.65, 0.57, 0.72);
                for (const v of [-0.13, 0.14])
                  round(v > 0 ? 9931091 : 9583666, u * 1.31 + v, 0.49, -1.07, 0.22, 0.26, 0.13, 6);
              }
            }
          });
          next = a.s + 5.55 + kit.random() * 2.35;
        }
      }
    });
  }
  return { plan, grade, build, pose };
})();
