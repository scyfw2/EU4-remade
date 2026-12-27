"use strict";
window.GloryCoastLinks = (T, st, r, forts, keeps, positions, plots, parts, shores, groups = []) => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const turn = (x, z, a, u, v) => ({ x: x + u * Math.cos(a) + v * Math.sin(a), z: z + v * Math.cos(a) - u * Math.sin(a) });
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  function bridgehead(m) {
    const [a, b] = m.userData.doors.map((d) => d.pivot);
    const x = (a[0] + b[0]) * 0.5, z = (a[2] + b[2]) * 0.5, k = 1 + 5.21 / Math.hypot(x, z);
    const p = turn(m.position.x, m.position.z, m.rotation.y, x * k * m.scale.x, z * k * m.scale.x);
    return { ...p, rear: true, deck: m.position.y + 1.82 * m.scale.x };
  }
  function approach(m, q, plot, kind) {
    var _a;
    const p = m.position, port = kind === "port";
    const aim = Math.atan2(p.x - q.x, p.z - q.y);
    const front = (a, u, v) => turn(q.x, q.y, a, u, v);
    const entries = [];
    if (port) {
      const u = (p.x - q.x) * Math.cos(q.angle) - (p.z - q.y) * Math.sin(q.angle);
      for (const x of [clamp(u, -20, 20), 4, -20, 20]) entries.push(front(q.angle, x, -22.1));
      for (const s of [-1, 1]) entries.push(front(q.angle, s * 24.32, -13.4));
    } else {
      for (const { from, to, width } of (plot == null ? void 0 : plot.streetEnds) || []) {
        const d = dist(to, from), along = Math.sin(aim), out = Math.cos(aim);
        const mouth = (to.x - q.x) * along + (to.z - q.y) * out;
        const off = Math.abs((to.x - q.x) * out - (to.z - q.y) * along);
        if (d < 1.3 || mouth < 13 || off > 24) continue;
        const u = (from.x - to.x) / d, v = (from.z - to.z) / d;
        if (u * along + v * out > -0.24) continue;
        entries.push({ x: to.x + 1.2 * u, z: to.z + 1.2 * v, y: to.y + 0.06, u, v, width, off });
      }
      const site = plot == null ? void 0 : plot.columnSite, a = (_a = site == null ? void 0 : site.angle) != null ? _a : 0;
      const yaw = a + Math.round((aim - a) / (Math.PI / 2)) * Math.PI / 2;
      const size = clamp(((site == null ? void 0 : site.scale) || 1) * (kind === "city" ? 21 : 20), 20, 27);
      if (Math.cos(aim - yaw) > 0.86) entries.push(front(yaw, 0, size));
      entries.push(front(aim, 0, size), front(aim - 0.23, 0, size), front(aim + 0.23, 0, size));
    }
    const angle = m.rotation.y, sector = aim + Math.PI - angle;
    const sign = Math.sin(sector) < 0 ? -1 : 1;
    const dock = (u, v) => turn(p.x, p.z, angle, u * m.scale.x, v * m.scale.x);
    const gates = [];
    if (m.name !== "coastal_fort") {
      if (!m.userData.doors) return;
      gates.push(bridgehead(m));
    } else if (Math.cos(sector) < -0.36) gates.push({ ...dock(0, -20.44), rear: true });
    if (m.name === "coastal_fort" && (Math.abs(Math.sin(sector)) > 0.6 || Math.cos(sector) > 0)) {
      gates.push(dock(sign * 19.54, clamp(Math.cos(sector) * 21, -9, 7)));
      if (Math.cos(sector) > 0.37) gates.push(dock(sign * 14, 13.15));
    }
    let best;
    for (const [i, a] of gates.entries()) for (const [j, b] of entries.entries()) {
      const len = dist(a, b);
      if (len < 1.9) continue;
      const dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
      if ((a.x - p.x) * dx + (a.z - p.z) * dz < 3) continue;
      let cost = len * 0.28 + i * 7, wet = 0;
      if (b.width) {
        const facing = b.u * dx + b.v * dz;
        if (facing < -0.09) continue;
        cost += b.off * 0.28 - 12 * facing - b.width - 11;
      } else cost += j * 2.6;
      for (let step = 0; step <= Math.ceil(len); step++) {
        const d = Math.min(len, step), x = a.x + dx * d, z = a.z + dz * d;
        if (r.clearance(x, z) < 5) wet++;
      }
      if (wet > 0) continue;
      cost += Math.max(0, 7 - len);
      if (best && best.cost <= cost) continue;
      const v = plot == null ? void 0 : plot.mesh.geometry.attributes.position.array;
      let stop = len;
      if (v) {
        const x = plot.origin.x - a.x, z = plot.origin.z - a.z;
        for (let k = 0; k < v.length; k += 9) {
          if (Math.max(v[k + 1], v[k + 4], v[k + 7]) < 1.52) continue;
          let lo = Infinity, hi = -Infinity, depth = len;
          for (let s = k; s < k + 9; s += 3) {
            const cx = x + v[s], cz = z + v[s + 2], u = cx * dz - cz * dx;
            lo = Math.min(lo, u);
            hi = Math.max(hi, u);
            depth = Math.min(depth, cx * dx + cz * dz);
          }
          if (lo < 1.55 && hi > -1.55) stop = Math.min(stop, depth);
        }
        for (const e of plot.outskirts || []) {
          const across = Math.abs(dx * e.nx + dz * e.nz), along = Math.abs(dx * e.nz - dz * e.nx);
          const x2 = e.x - a.x, z2 = e.z - a.z;
          if (Math.abs(x2 * dz - z2 * dx) > 2.54 + 0.5 * (e.w * across + e.d * along)) continue;
          const depth = x2 * dx + z2 * dz - 0.5 * (e.w * along + e.d * across);
          if (depth >= 0) stop = Math.min(stop, depth - 0.56);
        }
        if (stop < 3.8) continue;
        cost += Math.max(0, len - stop) * 4;
      }
      if (!best || cost < best.cost) best = { a, b, dx, dz, len: stop, cost, city: q, fort: p };
    }
    return best;
  }
  function build(k, route, kind, region) {
    const { p, quad, box, round, at, pick, arch } = k;
    const { a, b, dx, dz, len } = route;
    const dock = kind === "port", mill = kind === "industry" || kind === "factory";
    const stone = region ? 11966577 : 10325111, edge = region ? 14730391 : 14141871;
    const joint = 7168078, iron = 3883077, oak = 7554863;
    const flags = [11245952, 12693140, 12102291, 12166795];
    const ground = (x, z) => r.altitude(a.x + dz * x + dx * z, a.z - dx * x + dz * z);
    const n = Math.max(2, Math.ceil(len / 1.36)), w = Math.min(2.66, 1.43 + len * 0.12);
    const path = Array.from({ length: n + 1 }, (_, j) => {
      var _a;
      const z = len * j / n;
      const h = Math.max(ground(-w, z), ground(w, z), ground(0, z)) + 0.17;
      const y = dock ? 5.37 : (_a = b.y) != null ? _a : h;
      return { z, y: Math.max(h, y - 0.22 * (len - z), (a.deck || 0) - 0.31 * z) };
    });
    for (let j = 0; j < n; j++) {
      const u = path[j], v = path[j + 1];
      const rail = (x, h, b2, g, c) => quad(c, p(x, u.y + h, u.z), p(x, v.y + h, v.z), p(b2, v.y + g, v.z), p(b2, u.y + g, u.z));
      rail(-w, 0, w, 0, pick(flags));
      for (const s of [-1, 1]) {
        rail(s * 0.97, 0.041, s * 1.12, 0.041, mill ? iron : joint);
        const inside = s * (w - 0.08), outside = s * (w + 0.66);
        const high = dock ? 0.49 : j >= n - 2 ? 0.23 : 1.4;
        rail(inside, -1.9, inside, high, stone);
        rail(outside, high, outside, -2.56, j % 2 ? stone : joint);
        rail(outside, high, inside, high, edge);
        if (j === n - 1) quad(
          stone,
          p(inside, v.y - 2, v.z),
          p(outside, v.y - 2, v.z),
          p(outside, v.y + high, v.z),
          p(inside, v.y + high, v.z)
        );
        const x = s * (w + 0.27), z = (u.z + v.z) / 2, y = (u.y + v.y) / 2;
        if (!dock && j < n - 2 && j % 4 < 2 && Math.abs(z - len / 2) > 1.6) box(stone, x, y + 1.25, z, 0.89, 1.13, len / n + 0.04, edge);
        if (dock && j % 3 === 0) {
          round(iron, x, y + 0.41, z, 0.29, 0.89, 0.21, 8);
          round(iron, x, y + 1.29, z, 0.35, 0.17, 0.36, 8);
        }
      }
    }
    if (!a.rear) {
      const y = path[0].y;
      box(stone, 0, y - 2.61, -0.55, 5.8, 6.62, 3.74);
      box(edge, 0, y + 3.97, -0.55, 6.09, 0.43, 3.98);
      box(joint, 0, y - 0.21, 1.38, 2.92, 3.36, 0.25);
      at(0, 1.47, 0, () => arch(0, y + 1.91, 1.49, 0.5, stone, edge));
      for (const f of [-1, 1]) {
        box(edge, f * 1.71, y - 0.24, 1.44, 0.43, 2.22, 0.5);
        box(oak, f * 0.67, y + 0.11, 1.54, 1.28, 2.41, 0.12);
        for (const h of [0.46, 1.57]) box(iron, f * 0.67, y + h, 1.64, 1.25, 0.13, 0.09);
      }
      box(edge, 0, y - 0.35, 1.48, 3.74, 0.45, 0.79);
    }
    const gate = path[Math.min(2, Math.floor(n / 3))];
    for (const s of [-1, 1]) {
      const x = s * (w + 0.33), y = gate.y, z = gate.z;
      box(stone, x, y - 2.65, z, 1.69, 5.94, 1.8, edge, 0.89);
      box(edge, x, y + 3.29, z, 1.86, 0.42, 1.95);
      round(iron, x, y + 3.7, z, 0.21, 0.81, 0.19, 6);
      round(15189129, x, y + 4.45, z, 0.35, 0.61, 0.39, 4);
      round(iron, x, y + 5.06, z, 0.55, 0.44, 0.09, 4);
    }
  }
  function arsenal(k, lot, region) {
    const { at, box, round, gable, panel, arch } = k;
    const { width: w, depth: d, role } = lot, f = d * 0.5;
    const powder = role === "magazine", guard = role === "guard", open = role === "yard";
    const wall = region ? 13808263 : powder ? 12297868 : guard ? 14731425 : 10178877;
    const stone = region ? 9991493 : 9404782, edge = region ? 16044438 : 14931384, joint = 5984582;
    const oak = 7554863, iron = 3357507, roof = region ? 10048572 : powder ? 4478568 : guard ? 10636598 : 5988966;
    const keg = (x, z) => {
      round(oak, x, 0.27, z, 0.61, 1.44, 0.64, 9);
      for (const h of [0.48, 1.27]) round(iron, x, h, z, 0.67, 0.16, 0.67, 9);
      round(11432772, x, 1.71, z, 0.59, 0.07, 0.59, 9);
    };
    box(stone, 0, -2.4, 0, w + 0.49, 2.55, d + 0.39);
    box(12890517, 0, 0.15, 0, w + 0.53, 0.12, d + 0.47);
    if (open) {
      for (const side of [-1, 1]) {
        box(stone, side * (w / 2 - 0.14), 0.27, 0, 0.33, 1.48, d);
        box(edge, side * (w / 2 - 0.14), 1.75, 0, 0.41, 0.19, d + 0.13);
        keg(side * (w / 2 - 1.04), f - 0.89);
      }
      box(stone, 0, 0.27, -f + 0.19, w, 1.92, 0.39);
      box(edge, 0, 2.19, -f + 0.19, w + 0.14, 0.2, 0.61);
      const n = Math.floor((w - 1.18) / 1.03);
      box(oak, 0, 0.27, -0.24, n * 1.03 + 0.2, 0.48, 1.39);
      for (let j = 0; j < 2; j++) for (let l = 0; l < n - j; l++) {
        const x = (l - (n - j - 1) * 0.5) * 1.03;
        round(iron, x, 0.75 + j * 0.8, -0.24, 0.31, 0.42, 0.54, 7);
        round(4343889, x, 1.17 + j * 0.8, -0.24, 0.54, 0.45, 0.26, 7);
      }
      return;
    }
    if (lot.apron) {
      const h = lot.apron;
      box(stone, 0, -2.13, f + h / 2, w + 0.14, 2.39, h + 0.24);
      box(11838340, 0, 0.24, f + h / 2, w + 0.21, 0.04, h);
      for (const side of [-1, 1]) {
        box(stone, side * (w / 2 - 0.09), 0.28, f + h / 2, 0.31, 1.24, h);
        box(edge, side * (w / 2 - 0.09), 1.51, f + h / 2, 0.4, 0.16, h + 0.06);
        if (w > 6.4) keg(side * (w / 2 - 1.06), f + 0.87);
        if (h > 3 && w > 7.2) {
          keg(side * (w / 2 - 1.06), f + 2.32);
          box(oak, side * (w / 2 - 2.25), 0.28, f + 1.18, 1.22, 1.09, 1.55);
        }
      }
    }
    const y = guard ? 4.46 : powder ? 5.14 : 5.63;
    box(joint, 0, 0.26, 0, w, 0.64, d);
    box(wall, 0, 0.84, 0, w, y - 0.84, d);
    box(edge, 0, y - 0.21, 0, w + 0.34, 0.24, d + 0.35);
    gable(roof, y, w + 0.54, d + 0.58, guard ? 1.85 : 2.22, powder ? 0.28 : 1.04);
    box(roof, 0, y + (guard ? 1.79 : 2.14), 0, w - (powder ? 0 : 1.38), 0.19, 0.29);
    for (const s of [0, Math.PI]) at(0, 0, s, () => {
      for (const side of [-1, 1]) {
        const u = side * (w / 2 - 0.35);
        box(edge, u, 0.44, f, 0.54, y - 0.69, 0.54);
        if (powder) {
          box(stone, u, 0.34, f + 0.14, 0.81, 1.82, 0.77);
          box(edge, u, 2.13, f + 0.14, 0.87, 0.26, 0.82);
        }
        if (w < 6.5) continue;
        const x = side * w * 0.315, h = powder ? 2.73 : 1.62;
        box(edge, x, h - 0.17, f, 1.15, 1.54, 0.18);
        panel(iron, x, h, f + 0.12, 0.84, 1.21);
        for (const offset of [-0.19, 0.19]) box(joint, x + offset, h, f + 0.16, 0.07, 1.23, 0.09);
      }
      if (s && !powder) return;
      if (powder) for (const side of [-1, 1]) {
        const x = side * w * 0.247;
        box(stone, x, 0.34, f + 0.17, 0.46, 3.46, 0.62);
        box(edge, x, 3.8, f + 0.17, 0.64, 0.22, 0.71);
      }
      box(edge, 0, 0.3, f, 3.04, 2.38, 0.42);
      at(0, f + 0.07, 0, () => arch(0, 2.61, 1.19, 0.37, stone, edge));
      panel(iron, 0, 0.35, f + 0.23, 2.5, 2.49);
      for (const sign of [-1, 1]) {
        box(oak, sign * 0.57, 0.32, f + 0.24, 1.06, 2.45, 0.14);
        for (const h of [0.84, 2.38]) box(iron, sign * 0.57, h, f + 0.34, 1.14, 0.16, 0.08);
      }
    });
    for (const s of [-1, 1]) at(0, 0, s * Math.PI / 2, () => {
      const u = w / 2;
      if (powder) {
        for (const x of [-0.65, 0.65]) panel(iron, x, 2.16, u + 0.04, 0.48, 1.19);
        if (s === -1) return;
        for (const z of [-w * 0.23, w * 0.23]) {
          box(stone, 0, y + 1.64, z, 1.23, 1.18, 1.43);
          box(iron, 0, y + 2.59, z, 1.36, 0.39, 1.48);
          box(roof, 0, y + 2.97, z, 1.59, 0.28, 1.76);
        }
      } else {
        box(edge, 0, 1.22, u, 1.64, 2.13, 0.14);
        panel(iron, 0, 1.4, u + 0.09, 1.34, 1.76);
        box(edge, 0, 1.36, u + 0.14, 0.14, 1.86, 0.09);
        box(edge, 0, 2.34, u + 0.14, 1.36, 0.11, 0.09);
      }
    });
    if (!guard && !powder) {
      box(wall, -w * 0.27, y + 0.56, -1, 1.27, 3.18, 1.16);
      box(stone, -w * 0.27, y + 3.64, -1, 1.51, 0.34, 1.41);
      box(iron, -w * 0.27, y + 3.98, -1, 1.16, 0.04, 1.1);
    }
  }
  function survey(m) {
    var _a;
    const n = 232, o = m.position;
    const { footprint, stamp, filled: used, step } = GloryRiverBlocks.grid(o.x, o.z, n);
    const rect = (x, z, nx, nz, w, d) => footprint({ x, z, nx, nz, w, d }, true);
    for (const [i, p] of plots) {
      if (dist(o, p.origin) > 105) continue;
      stamp(p.mesh, p.origin.y + 1);
      for (const e of p.outskirts || []) footprint(e, true, 0.75);
      for (const e of p.streetEnds || []) {
        const length = dist(e.from, e.to);
        if (!length) continue;
        rect((e.from.x + e.to.x) / 2, (e.from.z + e.to.z) / 2, (e.from.x - e.to.x) / length, (e.from.z - e.to.z) / length, e.width + 0.81, length + 0.86);
      }
      const shore = (_a = shores.get(i)) == null ? void 0 : _a.mesh;
      if (shore) stamp(shore, 4.2);
      for (const a of r.banks.get(i) || []) rect(a.x, a.z, a.nx, a.nz, 32, a.width + 16);
    }
    for (const g of groups) if (g.mesh && g.cells.some((i) => {
      const p = positions.get(i);
      return p && Math.hypot(o.x - p.x, o.z - p.y) < 110;
    })) stamp(g.mesh, 3.87);
    for (const q of positions.values()) if (q.berth && Math.hypot(o.x - q.x, o.z - q.y) < 100) {
      const u = Math.sin(q.angle), v = Math.cos(q.angle);
      rect(q.x - 4 * u, q.y - 4 * v, u, v, 52, 37);
    }
    for (const item of parts) {
      const p = item.position;
      if (dist(o, p) > 81) continue;
      item.updateMatrixWorld(true);
      item.traverse((obj) => {
        if (!obj.isMesh) return;
        const position = obj.geometry.attributes.position.clone().applyMatrix4(obj.matrixWorld);
        stamp({ position: { x: 0, y: 0, z: 0 }, geometry: { attributes: { position } } }, 4.05);
      });
    }
    const gun = m.name === "coastal_fort", yaw = m.rotation.y, s = Math.sin(yaw), c = Math.cos(yaw);
    const range = m.name === "small_fortress" ? 20 : m.name === "large_fortress" ? 29.85 : 27.5;
    if (!gun && m.userData.doors) {
      const { x, z } = bridgehead(m);
      rect(x, z, (x - o.x) / 22, (z - o.z) / 22, 5.3, 15);
    }
    for (const other of keeps.values()) if (other !== m && dist(o, other.position) < 87) {
      const a = other.position;
      rect(a.x, a.z, 0, 1, 50, 50);
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i - n / 2) * step, z = (j - n / 2) * step, u = Math.abs(c * x - s * z), v = s * x + c * z;
      if (gun ? u < 24.9 && Math.abs(v) < 21 && u + Math.abs(v) < 37.4 || u < 5.12 && v < 0 && v > -29 || v > 0 && u < 12 + v * 0.43 : x * x + z * z < range * range) used[j * n + i] = 1;
    }
    return (x, z, nx, nz, w, d, write = false) => footprint({ x, z, nx, nz, w, d }, write);
  }
  const plans = [];
  function infill({ m, sites, id }) {
    const free = survey(m), o = m.position;
    const built = [];
    for (const { route, q, plot, kind, j } of sites) {
      let place = function(axis, side, w, d, front, t) {
        const u = -axis.v * side, v = axis.u * side;
        const x = axis.x + axis.u * t - u * (front + d / 2), z = axis.z + axis.v * t - v * (front + d / 2);
        const D = Math.hypot(x - o.x, z - o.z);
        if (D > 45 || Math.hypot(x - goal.x, z - goal.z) > 44 || D < (m.name === "small_fortress" ? 20 : 24)) return;
        if (r.clearance(x, z) < Math.hypot(w, d) / 2 + 1.4 || !free(x, z, u, v, w + 1.16, d + 1.46, false)) return;
        let low = 100, high = 0;
        for (const a of [-0.5, 0, 0.5]) for (const b of [-0.5, 0, 0.5]) {
          const X = x + u * d * a + v * w * b, Z = z + v * d * a - u * w * b, y = r.altitude(X, Z);
          if (r.wet(X, Z) || y < 2.87) return;
          low = Math.min(y, low);
          high = Math.max(y, high);
        }
        if (high - low > 1.98) return;
        const role = w < 5 ? "yard" : w < 7 || row.some((a) => a.role === "workshop") ? "guard" : row.some((a) => a.role === "magazine") ? "workshop" : "magazine";
        const lot = { x, z, u, v, width: w, depth: d, y: high + 0.04, role };
        if (role !== "yard") for (const h of [3.73, 2.43, 1.61]) {
          const a = x + u * (d + h) / 2, b = z + v * (d + h) / 2;
          if (r.clearance(a, b) < Math.hypot(w, h) / 2 + 1 || r.altitude(a + u * h * 0.5, b + v * h * 0.5) < 3.7 || !free(a, b, u, v, w + 0.55, h + 0.63, false)) continue;
          lot.apron = h;
          free(a, b, u, v, w + 0.55, h + 0.36, true);
          break;
        }
        free(x, z, u, v, w + 1.01, d + 1.46, true);
        built.push({ cell: j, role });
        row.push(lot);
        return true;
      };
      const dock = kind === "port", goal = dock ? turn(q.x, q.y, q.angle, 0, -17) : { x: q.x, z: q.y };
      const len = dist(goal, o) || 1, dx = (goal.x - o.x) / len, dz = (goal.z - o.z) / len;
      const pivot = { x: o.x + 0.485 * len * dx, z: o.z + 0.485 * len * dz };
      const axes = [];
      if (route) axes.push({ x: route.a.x + route.dx * route.len * 0.5, z: route.a.z + route.dz * route.len * 0.5, u: route.dx, v: route.dz });
      if (!route || Math.abs(dx * route.dz - dz * route.dx) > 0.12) axes.push({ ...pivot, u: dx, v: dz });
      if (!route) free(pivot.x, pivot.z, dx, dz, 3.21, 28, true);
      const row = [], shapes = [[12.38, 6.3], [9.26, 5.67], [7.48, 4.91], [5.83, 4.24], [4.63, 3.48]];
      const size = dock ? 3 : 5, first = route && route.a.rear ? 4.4 : 4.21;
      outer: for (const [w, d] of shapes) for (const side of [-1, 1]) {
        if (row.length >= size) break outer;
        search: for (const axis of axes) for (const front of [first, 6.3, 8.4, 10.6, 12.8, 15.1, 17.4, 19.4]) {
          for (const t of [0, -2, 2, -4, 4, -6, 6, -8, 8, -10, 10, -12, 12]) {
            if (place(axis, side, w, d, front, t)) break search;
          }
        }
      }
      if (!row.length) continue;
      for (const a of row) {
        const item = GloryArchitecture.street(T, 7321 * id + j, (k) => arsenal(k, a, plot == null ? void 0 : plot.region));
        item.position.set(a.x, a.y, a.z);
        item.rotation.y = Math.atan2(a.u, a.v);
        parts.push(item);
      }
    }
    if (m.userData.bastion) m.userData.bastion.stores = built;
  }
  function mooring(q) {
    const exits = [];
    const sx = Math.sin(q.angle), cz = Math.cos(q.angle);
    for (const s of [-1, 1]) for (const z of [-9.23, -15.76]) {
      const p = turn(q.x, q.y, q.angle, s * 23.8, z);
      exits.push({ ...p, u: sx, v: cz, dx: s * cz, dz: -s * sx, top: 6.33 });
    }
    return exits;
  }
  const connected = /* @__PURE__ */ new Set();
  function linkWall(m, ends, other, kind, q, seed) {
    const port = kind === "port";
    const candidates = port ? mooring(q) : other == null ? void 0 : other.ends;
    if (!(candidates == null ? void 0 : candidates.length) || !(ends == null ? void 0 : ends.length)) return;
    let best;
    for (const a2 of ends) for (const b2 of candidates) {
      const l2 = dist(a2, b2);
      if (l2 > 43 || l2 < 0.66 || connected.has(a2.flank) || connected.has(b2.flank)) continue;
      const dx = (b2.x - a2.x) / l2, dz = (b2.z - a2.z) / l2;
      const on = a2.dx * dx + a2.dz * dz, off = -b2.dx * dx - b2.dz * dz;
      if (port ? on < -0.44 || off < -0.53 : on < 0.06 || off < 0.06) continue;
      const cross = a2.u * b2.u + a2.v * b2.v;
      if (cross < -0.67) continue;
      const wing2 = Math.sign(a2.u * dz - a2.v * dx) || 1;
      const water = (d, t) => r.wet(a2.x + d * dx + t * dz * wing2, a2.z + d * dz - t * dx * wing2);
      let sea = 0, blocked = false;
      for (let s = 1; s < l2; s += 2) {
        if (water(s, 4) || water(s, 9) || water(s, 15)) sea++;
        const x = a2.x + s * dx, z = a2.z + s * dz;
        if (port) {
          const v = Math.sin(q.angle), u = Math.cos(q.angle);
          if (Math.abs((x - q.x) * u - (z - q.y) * v) < 22 && (x - q.x) * v + (z - q.y) * u > -22) blocked = true;
        } else if ((x - q.x) ** 2 + (z - q.y) ** 2 < 22 ** 2) blocked = true;
        if ((x - m.position.x) ** 2 + (z - m.position.z) ** 2 < (m.name === "coastal_fort" ? 23 : 16) ** 2) blocked = true;
      }
      if (blocked || !sea && l2 > 16) continue;
      if (m.name !== "coastal_fort") for (let j = 0; j <= Math.ceil(l2); j++) {
        const t = j / Math.ceil(l2), s = 1 - t, f = t * t * (1 + 2 * s), g = l2 * s * t * 1.08;
        const x = a2.x + (b2.x - a2.x) * f + g * (s * a2.dx + t * b2.dx);
        const z = a2.z + (b2.z - a2.z) * f + g * (s * a2.dz + t * b2.dz);
        if (r.clearance(x, z) < 6) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      const cost = l2 + 5 * (2 - on - off) + 6 * (1 - cross) - sea * 0.55 + (a2.cut + (b2.cut || 0)) * (port ? 2.8 : 1.3);
      if (!best || cost < best.cost) best = { a: a2, b: b2, l: l2, wing: wing2, cost };
    }
    if (!best) return;
    const { a, b, l, wing } = best;
    connected.add(a.flank);
    if (b.flank) connected.add(b.flank);
    const item = GloryArchitecture.street(T, seed, (k) => {
      var _a, _b;
      const { quad, p, round, pick } = k, n = Math.max(4, Math.ceil(l / 1.42));
      const pt = (t) => {
        const s = 1 - t, f = t * t * (1 + 2 * s), g = l * s * t * 1.08;
        return { x: (b.x - a.x) * f + g * (s * a.dx + t * b.dx), z: (b.z - a.z) * f + g * (s * a.dz + t * b.dz), h: a.top + (b.top - a.top) * f };
      };
      const line = Array.from({ length: n + 1 }, (_, j) => {
        const t = j / n, q2 = pt(t), l2 = pt(Math.max(0, t - 5e-3)), h = pt(Math.min(1, t + 5e-3)), d = dist(l2, h) || 1;
        const u = j === 0 ? a.u : j === n ? b.u : wing * (h.z - l2.z) / d;
        const v = j === 0 ? a.v : j === n ? b.v : wing * (l2.x - h.x) / d;
        return { h: q2.h, at: (w, y) => p(q2.x + u * w, q2.h + y, q2.z + v * w) };
      });
      const faceTop = 1.26, faceBottom = 2.54, back = -4.12;
      if (m.name === "coastal_fort") {
        const section = (q2, u) => {
          const [x, , z] = q2.at(u, -q2.h);
          return [a.x + x, a.z + z];
        };
        const belt = line.map((q2) => section(q2, faceTop + (faceBottom - faceTop) * clamp((q2.h - 0.45) / (8.24 - 0.45), 0, 1)));
        for (let j = n; j >= 0; j--) belt.push(section(line[j], back));
        ((_b = (_a = m.userData.bastion).links) != null ? _b : _a.links = []).push(belt);
      }
      for (let j = 1; j <= n; j++) {
        const a2 = line[j - 1], b2 = line[j];
        const face = (u, h, v, y, c) => quad(c, a2.at(u, h), b2.at(u, h), b2.at(v, y), a2.at(v, y));
        face(faceTop, -0.45, faceBottom, -8.24, j % 2 ? 10721673 : 11839126);
        face(1.36, 0.06, 1.26, -0.45, 14141357);
        face(-0.12, 0.06, 1.36, 0.06, 14141357);
        face(-0.12, -0.94, -0.12, 0.06, 9602938);
        face(back, -0.96, -0.12, -0.94, pick([12101005, 11772295]));
        face(back, -0.96, back, -8.3, 8551536);
        if (j % 4 === 2 && l > 8) {
          const [x, y, z] = a2.at(0.55, 0.02);
          round(10261374, x, y, z, 0.59, 0.35, 0.5, 6);
          round(15062461, x, y + 0.34, z, 0.57, 0.16, 0.6, 6);
        }
      }
    });
    item.position.set(a.x, 0, a.z);
    parts.push(item);
    m.userData.bastion.joins++;
    return l;
  }
  for (const [i, unit] of forts) {
    const m = keeps.get(unit.id);
    if (!m) continue;
    const links = m.userData.connections = [], near = [];
    delete m.userData.bastion;
    for (let d = 0; d < 6; d++) {
      const j = Ew4Battlefield.neighbor(i, d, st.width, st.height), cell = st.cells[j];
      if (!(cell == null ? void 0 : cell.active) || !GloryDistricts.belongs(cell.buildingKind)) continue;
      const q = positions.get(j);
      if (q) near.push({ j, q, kind: cell.buildingKind, plot: plots.get(j) });
    }
    const wall = GlorySeawall.apron(T, r, m, i, near, parts);
    if (m.name !== "coastal_fort" && !wall) continue;
    const sites = [];
    for (const { j, q, kind, plot } of near) {
      const seed = i * 1321 + j;
      const seawall = linkWall(m, wall, shores.get(j), kind, q, seed);
      const route = approach(m, q, plot, kind);
      sites.push({ route, q, kind, plot, j });
      if (!route && !seawall) continue;
      if (route && !(seawall && kind === "port" && route.len < 12)) {
        const link = GloryArchitecture.street(T, seed, (k) => build(k, route, kind, plot == null ? void 0 : plot.region));
        link.position.set(route.a.x, 0, route.a.z);
        link.rotation.y = Math.atan2(route.dx, route.dz);
        parts.push(link);
      }
      links.push({ cell: j, kind, length: (route == null ? void 0 : route.len) || seawall, seawall });
    }
    if (sites.length) plans.push({ m, sites, id: i });
  }
  plans.forEach(infill);
};
