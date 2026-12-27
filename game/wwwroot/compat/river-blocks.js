"use strict";
window.GloryRiverBlocks = /* @__PURE__ */ (() => {
  const clamp = (x, l, h) => Math.max(l, Math.min(h, x));
  const sq = (x, z) => x * x + z * z;
  const ranges = [[12.1, 5.63], [9.35, 5.14], [7.2, 4.73], [5.25, 4.09], [4.19, 3.51], [3.41, 2.97], [4.67, 2.4], [3.07, 2.25]];
  function grid(x, z, n = 220) {
    const step = 0.5, filled = new Uint8Array(n * n);
    const X = (u) => Math.round((u - x) / step + n / 2), Z = (v) => Math.round((v - z) / step + n / 2);
    function line(a, b, k) {
      if (k >= 0 && k < n && a < n && b >= 0) filled.fill(1, k * n + Math.max(0, a), k * n + Math.min(n, b + 1));
    }
    function stamp(mesh, ground) {
      const v = mesh.geometry.attributes.position.array;
      const { x: ox, z: oz, y: oy } = mesh.position;
      for (let j = 0; j < v.length; j += 9) {
        if (oy + Math.max(v[j + 1], v[j + 4], v[j + 7]) < ground) continue;
        let a = X(ox + v[j]), b = X(ox + v[j + 3]), c = X(ox + v[j + 6]);
        if (Math.min(a, b, c) >= n || Math.max(a, b, c) < 0) continue;
        let h = Z(oz + v[j + 2]), k = Z(oz + v[j + 5]), l = Z(oz + v[j + 8]);
        if (h > k) {
          [h, k] = [k, h];
          [a, b] = [b, a];
        }
        if (k > l) {
          [k, l] = [l, k];
          [b, c] = [c, b];
        }
        if (h > k) {
          [h, k] = [k, h];
          [a, b] = [b, a];
        }
        if (l < 0 || h >= n) continue;
        if (l - h <= 1) {
          for (let t = h; t <= l; t++) line(Math.min(a, b, c), Math.max(a, b, c), t);
          continue;
        }
        for (let t = Math.max(0, h); t <= l && t < n; t++) {
          const u = a + (t - h) * (c - a) / (l - h);
          const w = t === k ? b : t < k ? a + (t - h) * (b - a) / (k - h) : b + (t - k) * (c - b) / (l - k);
          line(Math.floor(Math.min(u, w)), Math.ceil(Math.max(u, w)), t);
        }
      }
    }
    function lane(ax, az, bx, bz, h) {
      const dx = bx - ax, dz = bz - az, steps = Math.ceil(Math.hypot(dx, dz) / step) || 1;
      const m = Math.ceil(h / step);
      for (let t = 0; t <= steps; t++) {
        const u = X(ax + t / steps * dx), v = Z(az + t / steps * dz);
        for (let j = -m; j <= m; j++) {
          const w = Math.round(Math.sqrt(m * m - j * j));
          line(u - w, u + w, v + j);
        }
      }
    }
    function footprint(a, write = false, pad = 0) {
      const { x: x2, z: z2, nx, nz, w, d } = a;
      const W = w + pad, D = d + pad;
      const rows = Math.ceil(D / 0.39), cols = Math.ceil(W / 0.39);
      for (let row = 0; row <= rows; row++) {
        const t = D * (row / rows - 0.5);
        const px = x2 + nx * t, pz = z2 + nz * t;
        for (let j = 0; j <= cols; j++) {
          const s = W * (j / cols - 0.5), u = X(px + nz * s), v = Z(pz - nx * s);
          if (u < 0 || u >= n || v < 0 || v >= n) {
            if (write) continue;
            return false;
          }
          if (write) filled[v * n + u] = 1;
          else if (filled[v * n + u]) return false;
        }
      }
      return true;
    }
    return { footprint, stamp, lane, filled, step, n, X, Z };
  }
  function survey(i, plot, { st, r, plots, groups, positions, forts, woods }) {
    var _a, _b;
    const { x, z } = plot.origin;
    const { footprint, stamp, lane } = grid(x, z);
    for (const [id, p] of plots) {
      const o = p.origin;
      if (sq(x - o.x, z - o.z) > 98 ** 2) continue;
      stamp(p.mesh, o.y + 1.43);
      for (const s of p.streetEnds || []) lane(s.from.x, s.from.z, s.to.x, s.to.z, s.width * 0.5 + 0.21);
      if (((_a = p.program) == null ? void 0 : _a.traffic) && p.columnSite) {
        const { angle, scale } = p.columnSite, c = Math.cos(angle) * scale, s = Math.sin(angle) * scale;
        for (const { path, width } of p.program.traffic) {
          let last;
          for (const [u, v] of path) {
            const a = o.x + u * c + v * s, b = o.z + v * c - u * s;
            if (last) lane(last.x, last.z, a, b, width * scale / 2 + 0.45);
            last = { x: a, z: b };
          }
        }
      }
      for (const a of p.outskirts || []) footprint(a, true, 0.61);
      for (const b of r.banks.get(id) || []) {
        if (b.native) continue;
        const w = b.width / 2;
        const link = GloryRiverTown.returnLane(b, p.streetEnds);
        if (link) lane(link.a.x, link.a.z, link.end.x, link.end.z, 2.13);
        lane(b.x - b.nx * (w + 10), b.z - b.nz * (w + 10), b.x + b.nx * (w + 9), b.z + b.nz * (w + 9), 2.13);
        for (const q of b.fronts || []) for (const f of q) {
          const u = b.x + f.x * b.nx - f.z * b.nz, v = b.z + f.x * b.nz + f.z * b.nx;
          lane(u, v, u, v, 2.75);
        }
      }
    }
    for (let d = 0; d < 6; d++) {
      const id = Ew4Battlefield.neighbor(i, d, st.width, st.height);
      for (const stem of woods.stems(id) || []) lane(stem.x, stem.z, stem.x, stem.z, Math.max(2.7, stem.r * 0.82));
      if ((_b = st.cells[id]) == null ? void 0 : _b.installationKind) {
        const p = Ew4Battlefield.point(id, st.width);
        lane(p.x, p.y, p.x, p.y, 27.5);
      }
      const q = positions.get(id);
      if (!q) continue;
      if (forts.has(id)) {
        lane(q.x, q.y, q.x, q.y, 32);
        for (const { to } of plot.streetEnds || []) {
          if ((to.x - x) * (q.x - x) + (to.z - z) * (q.y - z) > 650) lane(q.x, q.y, to.x, to.z, 3.84);
        }
        lane(q.x, q.y, x + (q.x - x) * 0.36, z + (q.y - z) * 0.36, 11);
      } else if (q.berth) {
        const c = Math.cos(q.angle), s = Math.sin(q.angle);
        lane(q.x - c * 24 - s * 5, q.y + s * 24 - c * 5, q.x + c * 24 - s * 5, q.y - s * 24 - c * 5, 17.6);
      }
    }
    for (const g of groups) {
      if (!g.mesh || !g.cells.some((i2) => {
        var _a2;
        const o = (_a2 = plots.get(i2)) == null ? void 0 : _a2.origin;
        return o && sq(x - o.x, z - o.z) < 85 ** 2;
      })) continue;
      stamp(g.mesh, 3.84);
      for (const o of g.ornaments || []) lane(o.x, o.z, o.x, o.z, o.r + 0.45);
      for (const e of g.links) for (const { p, q, half, turn } of e.lanes || []) {
        const span = (a, b, radius) => lane(
          e.x + e.dz * a.x + e.dx * a.z,
          e.z + e.dz * a.z - e.dx * a.x,
          e.x + e.dz * b.x + e.dx * b.z,
          e.z + e.dz * b.z - e.dx * b.x,
          radius
        );
        span(p, q, half + 0.93);
        if (turn) span(q, turn, 2.1);
      }
    }
    return { footprint, lane };
  }
  function lots(i, plot, ctx, links, coast, banks) {
    var _a, _b, _c, _d;
    const { r, st, plots } = ctx, { x, z } = plot.origin;
    const city = st.cells[i].buildingKind === "city", houses = plot.outskirts;
    const { footprint, lane } = survey(i, plot, ctx);
    const scale = ((_a = plot.columnSite) == null ? void 0 : _a.scale) || 1;
    const minDist = (city ? 13.75 : 14.1) * scale;
    const wetLines = [];
    function shore(row, pad) {
      for (let j = 1; j < row.length; j++) {
        const p = row[j - 1], q = row[j];
        lane(p.x, p.z, q.x, q.z, pad);
      }
    }
    const seen = /* @__PURE__ */ new Set();
    for (const b of banks) for (const run of b.runs || []) {
      if (seen.has(run)) continue;
      seen.add(run);
      const line = run.line.map((p) => {
        const sign = (p.x - x) * p.nx + (p.z - z) * p.nz < 0 ? -1 : 1;
        const nx = sign * p.nx, nz = sign * p.nz;
        return { x: p.x - nx * p.w, z: p.z - nz * p.w, nx, nz };
      });
      shore(line, 2.1);
      wetLines.push({ line, deck: b.deck, sea: false });
    }
    for (const seg of coast) {
      const line = seg.line.map(({ u, v, r: r2 }) => ({ x: x + u * r2, z: z + v * r2, nx: u, nz: v }));
      shore(line, 1.54);
      wetLines.push({ line, deck: Math.max(4.1, plot.origin.y + 1.14) - 0.93, sea: true });
    }
    function fill(px, pz, nx, nz, w, d, style, h, water = false) {
      if (sq(px - x, pz - z) < (minDist + d * 0.4) ** 2 || sq(px - x, pz - z) > 44 ** 2) return false;
      const a = { x: px, z: pz, nx, nz, w, d, h, style };
      if (!footprint(a, false, 0.4)) return false;
      let min = 30, max = -30;
      for (const u of [-w / 2, 0, w / 2]) for (const v of [-d / 2, 0, d / 2]) {
        const X = px + u * nz + nx * v, Z = pz - u * nx + nz * v;
        if (!water && r.wet(X, Z)) return false;
        if (water && r.wet(X, Z)) {
          const dx = X - x, dz = Z - z, radius = Math.hypot(dx, dz);
          if (!coast.some((s) => s.line.some((q) => Math.abs(dx * q.v - dz * q.u) < 1.6 && dx * q.u + dz * q.v > 0 && radius < q.r - 1.42 && radius >= q.r + q.back - 0.37))) return false;
          continue;
        }
        const y = r.altitude(X, Z);
        min = Math.min(min, y);
        max = Math.max(max, y);
      }
      if (!water && (min < 2.9 || max - min > 2.35) || max > h + 1.5) return false;
      a.h = Math.max(h, max + 0.045);
      a.reclaimed = water && min < 3;
      if (!water) {
        for (let m = 0.55; m <= 3.9; m += 0.45) {
          const x2 = px + nx * (m + d / 2), z2 = pz + nz * (m + d / 2);
          if (r.wet(x2, z2) || Math.abs(r.altitude(x2, z2) - h) > 1 || !footprint({ x: x2, z: z2, nx, nz, w: w * 0.88, d: 0.39 })) break;
          a.path = m;
        }
      }
      footprint(a, true, 0.61);
      houses.push(a);
      return true;
    }
    for (const { line, sea, deck } of wetLines) {
      const limit = houses.length + Math.min(11, Math.ceil(line.length * 0.59));
      for (const [w, d] of ranges) {
        if (houses.length >= limit) break;
        for (let j = 1; j < line.length - 1 && houses.length < limit; j++) {
          const a = line[Math.max(0, j - 2)], b = line[Math.min(line.length - 1, j + 2)], p = line[j];
          const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz);
          if (L < 1 || sq(p.x - x, p.z - z) > 48 ** 2) continue;
          const sign = dz * p.nx - dx * p.nz < 0 ? -1 : 1, nx = sign * dz / L, nz = -sign * dx / L;
          for (const inset of [sea ? 2.3 : 2.82, 4.55, 6.05, 8.92, 11.2, 13.84]) {
            if (d < 2.8 && inset > 5.5) break;
            const dist = inset + d / 2, px = p.x - dist * nx, pz = p.z - dist * nz;
            if (sq(px - x, pz - z) > (d < 2.8 ? 33 : 38.6) ** 2) continue;
            if (fill(px, pz, nx, nz, w, d, sea ? "sea" : "quay", deck, sea)) break;
          }
        }
      }
    }
    for (const l of links) {
      if (!((_b = l.lanes) == null ? void 0 : _b.length)) continue;
      const dir = l.a === i ? 1 : -1;
      for (const { p, q, half, through } of l.lanes) {
        const u = q.x - p.x, v = q.z - p.z, len = Math.hypot(u, v);
        const tx = (l.dz * u + l.dx * v) / len, tz = (l.dz * v - l.dx * u) / len;
        const sign = dir * Math.sign(u), nx = -tz * sign, nz = tx * sign;
        const x0 = l.x + l.dz * p.x + l.dx * p.z, z0 = l.z + l.dz * p.z - l.dx * p.x;
        const end = len + (through ? -4.18 : 1.94);
        let start = l.frontage ? 0.43 : l.court.width(p.z) + 0.95;
        while (start < end - 2.75) {
          let success = false;
          for (const [w, d] of ranges) {
            if (start + w > end) continue;
            const t = start + w / 2;
            for (const setback of [0.89, 2.45, 4.12]) {
              const depth = half + setback + d / 2;
              const px = x0 + tx * t - nx * depth, pz = z0 + tz * t - nz * depth;
              if (!fill(px, pz, nx, nz, w, d, "lane", r.altitude(px, pz) + 0.21)) continue;
              start += w + 0.89;
              success = true;
              break;
            }
            if (success) break;
          }
          if (!success) start += 1.25;
        }
      }
    }
    for (const l of links) {
      if (l.promenade || l.frontage || l.x == null) continue;
      const other = plots.get(l.a === i ? l.b : l.a);
      if ((_c = other == null ? void 0 : other.river) == null ? void 0 : _c.native) continue;
      const dir = l.a === i ? 1 : -1;
      const dx = l.dx * dir, dz = l.dz * dir;
      const length = (l.x - x) * dx + (l.z - z) * dz;
      if (length < 12 || length > 49) continue;
      const port = l.type.includes("port");
      for (const sign of [-1, 1]) {
        const limit = houses.length + (port ? 3 : 5);
        const end = clamp(35.8 - length, -6, 7);
        for (const [w, d] of ranges.slice(0, 5)) {
          if (houses.length >= limit) break;
          const maxDepth = port ? 18 : sign < 0 && city ? 27 : 24.5;
          for (let front = 4.95; front <= maxDepth && houses.length < limit; front += 2.28) {
            for (let along = end; along >= -17.5; along -= 1.76) {
              const s = length + along;
              if (s < 14 || s > 36 || s * s + front * front > 39.95 ** 2) continue;
              const curve = (((_d = l.court) == null ? void 0 : _d.center(along * dir)) || 0) * dir;
              const f = sign * (front + d / 2) + curve;
              const px = l.x + dx * along + dz * f, pz = l.z + dz * along - dx * f;
              if (other && sq(px - other.origin.x, pz - other.origin.z) < 19 ** 2) continue;
              const turn = front > 13.5 && w < 8 && along < -6;
              const nx = turn ? dx : -sign * dz, nz = turn ? dz : sign * dx;
              if (wetLines.some((row) => row.line.some((q) => sq(px - q.x, pz - q.z) < (d * 0.5 + 2.55) ** 2))) continue;
              if (fill(px, pz, nx, nz, w, d, city ? "terrace" : "yard", plot.origin.y + 0.24)) break;
            }
          }
        }
      }
    }
  }
  function build(T, plot, a, c, id) {
    const { x, z, w, d, h, nx, nz, style } = a;
    const east = !!plot.region || ["eg", "tk"].includes(plot.streets), city = c.buildingKind === "city";
    const special = plot.streets && city && plot.streets !== "city" ? "capital_" + plot.streets + ".png" : null;
    const item = GloryArchitecture.street(T, id, (k) => {
      const { box, round, at, gable, panel, terrace, pick, random, scaled } = k;
      const base = east ? 11966578 : 8813675, cream = east ? 15913877 : 14930357;
      const slate = pick([4871525, 5465200, 4804439]), oak = 6701875;
      const f = d / 2;
      box(base, 0, -2.02, 0, w + 0.3, 2.26, d + 0.47);
      if (!a.reclaimed) {
        const length = a.path || 0;
        box(east ? 13019265 : city ? 10260865 : 9798764, 0, -0.93, length * 0.5, w + 1.28, 1.09, d + 1.63 + length);
        if (length > 1.2) for (const side of [-1, 1])
          box(11970960, side * w * 0.47, 0.155, f + 0.63 + length * 0.5, 0.13, 0.042, length + 0.28);
      }
      box(east ? 13742468 : 12167829, 0, 0.14, 0.32, w + 0.43, 0.16, d + 1.45);
      if (city && !east) {
        const tall = w > 8 && c.buildingLevel >= 4;
        const size = tall ? 1.12 : w < 4 ? 0.87 : 1;
        scaled(size, () => terrace(-w * 0.49 / size, 0, w * 0.49 / size, 0, d / size, Math.max(1, Math.round(w / 4.46)), w < 5 ? 2 : tall ? 4 : 3));
        if (w > 5.9 && (style === "lane" || random() > 0.38)) {
          const cover = pick([9254185, 4284758, 4412778]);
          for (let j = 0; j < 7; j++) {
            const u = w * (j - 3) * 0.117;
            box(j % 2 ? cream : cover, u, 2.26, f + 0.51, w * 0.119, 0.15, 1.02);
            box(j % 2 ? cream : cover, u, 2.07, f + 1, w * 0.119, 0.21, 0.12);
          }
        }
        return;
      }
      const red = c.buildingKind === "industry" || c.buildingKind === "factory";
      const wall = east ? pick([14859910, 15848090, 13477240]) : red ? pick([11098944, 10375221, 11692098]) : 14005121;
      const loft = w > 8 && id % 3 === 0;
      if (style === "lane" && w > 4.5) {
        const trim = red ? 7356976 : 3692116;
        box(oak, 0, 2.59, f + 0.51, w * 0.82, 0.1, 1.08);
        for (let i = -3; i <= 3; i++) {
          box(i % 2 ? trim : cream, i * w * 0.115, 2.64, f + 0.58, w * 0.116, 0.08, 1.08);
          box(i % 2 ? trim : cream, i * w * 0.115, 2.37, f + 1.11, w * 0.116, 0.34, 0.07);
        }
      }
      const y = loft ? 5.65 : w > 7 && id % 3 === 1 ? 4.76 : 3.61;
      box(wall, 0, 0.3, 0, w, y - 0.3, d);
      for (const angle of [0, Math.PI]) at(0, 0, angle, () => {
        const n = Math.max(2, Math.round(w / 2.11)), step = w / n;
        for (let i = 0; i < n; i++) {
          const u = (i - (n - 1) * 0.5) * step;
          const gate = i === 0 || red && i === n - 1;
          panel(cream, u, 0.36, f + 0.014, step * 0.77, 2.61);
          panel(gate ? oak : 3425105, u, 0.36, f + 0.06, step * 0.64, 2.43);
          if (!gate) box(wall, u, 0.31, f + 0.073, step * 0.75, 0.72, 0.06);
          box(cream, u, 2.91, f + 0.081, step * 0.84, 0.14, 0.14);
          if (y > 4) panel(3751746, u, 3.46, f + 0.035, step * 0.43, 0.96);
          for (const k2 of [1.44, 2.19]) box(gate ? 4797222 : base, u, k2, f + 0.12, step * 0.58, 0.082, 0.053);
        }
      });
      box(cream, 0, y - 0.13, 0, w + 0.41, 0.21, d + 0.35);
      if (!east) {
        const roof = red && random() > 0.31 ? slate : pick([9127479, 10046775, 6967621]);
        if (loft) {
          for (const s of [-1, 1]) at(s * w * 0.25, 0, Math.PI / 2, () => {
            gable(roof, y + 0.08, d + 0.54, w * 0.5 + 0.26, 1.68, 0);
            for (const side of [-1, 1])
              box(4280667, side * (f + 0.31), y + 0.21, 0, 0.11, 0.79, 1.07);
          });
        } else {
          gable(roof, y + 0.08, w + 0.38, d + 0.44, 1.34, 0.53);
          if (red && w > 8.2 && id % 3 === 2) {
            box(4212040, 0, y + 1.15, 0, w * 0.62, 1.06, 1.33);
            for (let j = -2; j <= 2; j++) box(8491928, j * w * 0.116, y + 1.54, 0, w * 0.086, 0.53, 1.38);
            box(slate, 0, y + 2.21, 0, w * 0.67, 0.18, 1.83);
          }
        }
        if (w > 7.5) {
          for (const s of [-1, 0, 1]) {
            box(4536627, s * w * 0.29, 2.84, f + 0.38, 0.125, 0.14, 1.08);
          }
          box(roof, 0, 2.97, f + 0.49, w * 0.71, 0.14, 0.91);
          box(9725752, w * 0.31, 0.25, f + 0.37, 0.87, 0.67, 0.79);
        }
        if (red && w > 6.8 && !loft) {
          box(wall, -w * 0.28, y + 0.43, -0.37, 0.81, 1.85, 0.83);
          box(5588793, -w * 0.28, y + 2.28, -0.37, 1.05, 0.19, 1.04);
        }
      } else {
        box(12161384, 0, y + 0.06, 0, w, 0.18, d);
        for (const s of [-1, 1]) {
          box(cream, 0, y + 0.11, s * (f - 0.09), w, 0.49, 0.21);
          box(cream, s * (w / 2 - 0.12), y + 0.11, 0, 0.23, 0.49, d);
        }
        if (w > 6.8 && random() > 0.58) {
          round(10057038, 0, y + 0.19, 0, 1.1, 0.46, 1.09);
          round(4030584, 0, y + 0.65, 0, 1.09, 0.9, 0.24, 10);
        } else {
          box(wall, -0.23 * w, y + 0.18, 0, 0.42 * w, 1.29, d * 0.61);
          box(cream, -0.23 * w, y + 1.47, 0, 0.43 * w, 0.18, d * 0.64);
        }
      }
    }, c.name, special);
    item.position.set(x, h - 0.25, z);
    item.rotation.y = Math.atan2(nx, nz);
    return item;
  }
  function sidewalks(T, l, ctx) {
    var _a, _b;
    const { plots, r } = ctx;
    const mask = survey(l.a, plots.get(l.a), ctx);
    const ground = (x, z) => r.altitude(l.x + l.dz * x + l.dx * z, l.z - l.dx * x + l.dz * z) - l.floor;
    const stone = ((_a = plots.get(l.a)) == null ? void 0 : _a.region) || ((_b = plots.get(l.b)) == null ? void 0 : _b.region) ? 13020299 : 10984587;
    const item = GloryArchitecture.street(T, l.a + l.b, (k) => {
      for (const { p, q, half, through, grade } of l.lanes) {
        const len = Math.hypot(q.x - p.x, q.z - p.z), tx = (q.x - p.x) / len, tz = (q.z - p.z) / len;
        const point = (t, u) => ({ x: p.x + tx * t + tz * u, z: p.z + tz * t - tx * u });
        const clear = (t, u, w) => {
          const { x, z } = point(t, u), v = { x: l.x + l.dz * x + l.dx * z, z: l.z - l.dx * x + l.dz * z, nx: l.dx, nz: l.dz, w, d: w };
          return !r.wet(v.x, v.z) && mask.footprint(v);
        };
        for (const side of [-1, 1]) {
          const inner = side * (half + 0.39);
          const start = l.frontage ? 0 : l.court.width(p.z) + 0.36, end = len - (through ? 2.04 : 0.12);
          const n = Math.ceil((end - start) / 1.26);
          let prev, lit = false;
          for (let j = 0; j <= n; j++) {
            const t = start + (end - start) * j / n;
            const y = grade(t / len);
            let depth = 0.99;
            while (depth < 3.06 && clear(t, inner + side * depth, 0.34)) depth += 0.4;
            const far = inner + side * depth, edge = point(t, far);
            if (Math.abs(ground(edge.x, edge.z) - y) > 1.73) depth = 0.6;
            const pos = (u, h) => {
              const a = point(t, inner + side * u);
              return k.p(a.x, y + h, a.z);
            };
            const row = [pos(-0.09, 0.049), pos(0.12, 0.061), pos(depth, 0.065), pos(depth, -1.67)];
            if (prev) {
              for (let i = 0; i < 3; i++) k.quad(i === 1 ? stone : i === 2 ? 7694683 : 14338734, prev[i], row[i], row[i + 1], prev[i + 1]);
            }
            prev = row;
            if (lit || t < 7 || t > end - 3 || depth < 2.4 || !clear(t, inner + side * 1.41, 1.38)) continue;
            const post = point(t, inner + side * 1.41);
            k.at(post.x, post.z, 0, () => {
              k.box(8681061, 0, y - 0.43, 0, 0.87, 1.06, 0.87);
              k.round(3949638, 0, y + 0.62, 0, 0.24, 3.32, 0.11, 7);
              k.round(3555396, 0, y + 3.94, 0, 0.29, 0.23, 0.44, 5);
              k.round(16307855, 0, y + 4.17, 0, 0.37, 0.68, 0.46, 5);
              k.round(3489862, 0, y + 4.85, 0, 0.61, 0.46, 0.07, 5);
            });
            lit = true;
          }
        }
      }
    });
    item.rotation.y = Math.atan2(l.dx, l.dz);
    item.position.set(l.x, l.floor, l.z);
    return item;
  }
  function ornament(T, site) {
    const { kind, x, y, z, r, yaw } = site;
    const part = GloryArchitecture.street(T, kind, (k) => {
      const { round, box, p, quad, at, link, rect } = k;
      const granite = 8418664, trim = 14799278, bronze = 4285020;
      round(10391936, 0, -0.65, 0, 2.24, 0.72, 2.24, 16);
      round(granite, 0, 0.07, 0, 2.16, 0.05, 2.16, 12);
      round(12299412, 0, 0.12, 0, 2.14, 0.14, 2.06, 12);
      if (kind === "memorial") {
        for (const [y2, w, h, c] of [[0.26, 2.62, 0.24, granite], [0.5, 2.25, 0.26, trim], [0.76, 1.89, 1.32, 10193010], [2.08, 2.18, 0.27, trim]]) {
          box(c, 0, y2, 0, w, h, w);
        }
        for (let i = 0; i < 4; i++) at(0, 0, i * Math.PI / 2, () => {
          box(bronze, 0, 0.94, 0.95, 1.28, 0.94, 0.06);
          for (const y2 of [1.21, 1.4, 1.59]) box(13083239, 0, y2, 1, 0.68, 0.05, 0.03);
        });
        for (let j = 0; j < 4; j++) at(0, 0, j * Math.PI / 2, () => {
          round(5465655, 1.22, 0.26, 1.22, 0.48, 0.72, 0.45, 6);
          round(7635529, 1.22, 0.98, 1.22, 0.45, 0.38, 0.17, 6);
        });
        const top = rect(0, 5.8, 0, 0.85, 0.85);
        link(15193525, rect(0, 2.35, 0, 1.36, 1.36), top);
        link(12620102, top, rect(0, 6.61, 0, 0.03, 0.03));
      } else if (kind === "fountain") {
        round(granite, 0, 0.26, 0, 1.74, 0.63, 1.9, 12);
        round(trim, 0, 0.89, 0, 1.93, 0.14, 1.94, 12);
        round(5801610, 0, 1.03, 0, 1.68, 0.04, 1.68, 12);
        round(bronze, 0, 1.07, 0, 0.55, 1.7, 0.28);
        round(7774354, 0, 2.38, 0, 0.37, 0.47, 0.97, 12);
        round(trim, 0, 2.85, 0, 0.98, 0.15, 1.02, 12);
        round(14398821, 0, 3, 0, 0.24, 0.61, 0.08);
        for (let i = 0; i < 6; i++) at(0, 0, i * Math.PI / 3, () => {
          const water = (s, t) => p(s, 2.97 - 1.93 * t * t, 0.88 + t * 0.59);
          for (let j = 0; j < 4; j++) quad(
            10801615,
            water(-0.051, j / 4),
            water(0.051, j / 4),
            water(0.051, (j + 1) / 4),
            water(-0.051, (j + 1) / 4)
          );
        });
      } else {
        round(trim, 0, 0.26, 0, 1.92, 0.37, 1.89, 12);
        round(4216115, 0, 0.63, 0, 1.74, 0.31, 1.68, 12);
        for (let i = 0; i < 11; i++) at(0, 0, i * Math.PI * 2 / 11, () => {
          round(6584128, 0, 0.94, 1.3, 0.43, 0.38, 0.29, 6);
          for (const side of [-1, 1]) round(i % 2 ? 16767337 : 15033925, side * 0.175, 1.26, 1.25, 0.229, 0.24, 0.21, 6);
        });
        round(3362616, 0, 0.94, 0, 0.74, 0.73, 0.83);
        round(6455103, 0, 1.67, 0, 0.86, 1.08, 0.16);
      }
    });
    part.scale.setScalar(r / 2.24);
    part.position.set(x, y, z);
    part.rotation.y = yaw;
    return part;
  }
  function layout(T, r, st, plots, groups, shores, positions, forts, woods, changes, include, add) {
    var _a, _b;
    const ctx = { r, st, plots, groups, positions, forts, woods };
    const links = groups.flatMap((g) => g.links);
    const sites = [];
    for (const [i, p] of plots) {
      if (!changes || changes.has(i)) p.outskirts = [];
      if (!include(i)) continue;
      const c = st.cells[i];
      if (!["industry", "factory", "city", "stable"].includes(c == null ? void 0 : c.buildingKind)) continue;
      const banks = r.banks.get(i) || [], coast = ((_a = shores.get(i)) == null ? void 0 : _a.corniche) || [];
      const edges = links.filter((l) => l.a === i || l.b === i);
      if (!edges.length && !coast.length && !banks.length || banks.some((b) => b.native)) continue;
      sites.push({ i, p, c, banks, coast, edges });
    }
    for (const g of groups) if (include(g.cells[0])) for (const o of g.ornaments) add(g.cells[0], ornament(T, o));
    const rank = (v) => v.banks.length ? 0 : v.coast.length ? 1 : v.c.buildingKind === "city" ? 2 : 3;
    sites.sort((a, b) => rank(a) - rank(b) || a.i - b.i);
    for (const { i, p, c, banks, coast, edges } of sites) {
      if (!changes || changes.has(i)) lots(i, p, ctx, edges, coast, banks);
      let j = 0;
      for (const a of p.outskirts || []) add(i, build(T, p, a, c, i * 133 + j++));
    }
    for (const link of links) if (((_b = link.lanes) == null ? void 0 : _b.length) && include(link.a)) add(link.a, sidewalks(T, link, ctx));
  }
  return { layout, grid };
})();
