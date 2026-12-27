"use strict";
window.GloryMarketStreet = (k, info) => {
  const { type, from, to, start, end, land, side, gap, eastern } = info;
  const { box, round, p, cap, quad, rect, scaled, pick, streetTree, terrace } = k;
  const port = type.includes("port"), stud = type.includes("stable");
  const stone = eastern ? 12428677 : 11049352, edge = eastern ? 15455138 : 14076851;
  const dark = port ? 6642768 : 8418921, iron = 3488828;
  const flags = eastern ? [13876890, 12099707, 14008477] : [10983299, 11707280, 12168344, 11904657];
  const available = Math.max(1, Math.min(-from.z, to.z));
  const tight = gap < 4.85 || available < 2.6;
  const scale = tight ? 0.56 : Math.min(1, (gap - 0.16) / 6.5, available / 3.9);
  const depth = Math.max(6.5, Math.min(11, (gap - 0.3) / scale, (available * 2 - 0.8) / scale));
  const half = tight ? Math.min(1.9, available) : depth * scale / 2, spread = tight ? 4.3 : 11.2 * scale;
  const wet = land(0, 0) < -3 && land(-5, 0) < -3 && land(5, 0) < -3;
  const lane = stud ? 2.3 : 2.14;
  const paving = port ? 11510420 : stud ? 12034435 : 12102294;
  function lamp(x, z) {
    round(dark, x, 0, z, 0.36, 0.42, 0.3, 6);
    round(iron, x, 0.39, z, 0.18, 2.78, 0.1, 6);
    round(iron, x, 3.12, z, 0.12, 0.21, 0.38, 4);
    round(16177045, x, 3.33, z, 0.33, 0.58, 0.4, 4);
    round(iron, x, 3.91, z, 0.5, 0.36, 0.06, 4);
  }
  function run(a, b, wa, wb) {
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz);
    if (l < 0.05) return;
    const at = (t, w, h = 0) => p(a.x + t * dx + dz * w / l, a.y + t * (b.y - a.y) + h, a.z + t * dz - dx * w / l);
    const strip = (col, t, u, x1, x2, x3, x4, y = 0) => {
      quad(col, at(t, x1, y), at(u, x2, y), at(u, x3, y), at(t, x4, y));
    };
    const n = Math.ceil(l / 1.52);
    for (let j = 0; j < n; j++) {
      const t = j / n, u = (j + 1) / n, v = (u + t) / 2;
      const w = wa + (wb - wa) * t, r = wa + (wb - wa) * u;
      const [x, y, z] = at(v, 0), span = y - land(x, z) > 2.7;
      strip(pick(flags), t, u, -w, -r, r, w);
      strip(paving, t, u, -lane, -lane, lane, lane, 0.042);
      for (const s of [-1, 1]) {
        strip(dark, t, u, s * (lane - 0.11), s * (lane - 0.11), s * lane, s * lane, 0.057);
        strip(edge, t, u, s * (w - 0.31), s * (r - 0.31), s * r, s * w, 0.088);
        strip(j % 3 ? stone : dark, t + 0.03 / n, u - 0.03 / n, s * 1.12, s * 1.12, s * 1.25, s * 1.25, 0.053);
        const depth2 = span ? 0.62 : 1.4;
        quad(dark, at(t, s * w, 0.07), at(u, s * r, 0.07), at(u, s * r, -depth2), at(t, s * w, -depth2));
        if (span) {
          const [px, py, pz] = at(v, s * ((w + r) / 2 - 0.29));
          box(iron, px, py, pz, 0.17, 1.05, 0.17);
          if (!(j % 4)) round(dark, px, -7, pz, 0.68, 7 + py, 0.49, 6);
          const i = s * (w - 0.29), q = s * (r - 0.29);
          quad(iron, at(t, i, 0.84), at(u, q, 0.84), at(u, q, 1), at(t, i, 1));
        }
      }
    }
  }
  function approach(origin, bend, s) {
    const d = Math.abs(origin.z), w = Math.min(4.55, spread);
    const near = { x: 0, z: s * Math.min(half, d), y: 0 };
    run(near, origin, w, 2.51);
    if (bend) run(origin, bend, 2.59, 2.52);
    const left = (s < 0 ? info.left : info.right) - half;
    if (left < 4.6) return;
    for (const sign of [-1, 1]) {
      const z = s * (half + 2.8);
      if (land(sign * 6, z) < -2) continue;
      if (left > 8.6 && sign === side && !eastern) {
        const reach = Math.min(16, left - 1);
        box(stone, sign * 6.87, -1.35, s * (half + reach / 2), 6, 1.34, reach + 0.5);
        terrace(sign * 6.9, s * (half + 0.1), sign * 6.9, s * (half + reach), 4.48, Math.max(1, Math.round(reach / 4.4)), 2);
      } else {
        box(dark, sign * 5.64, -1.21, z, 2.48, 1.39, 2.49);
        box(7895107, sign * 5.64, 0.18, z, 2.15, 0.13, 2.16);
        streetTree(sign * 5.64, z, 4.9);
      }
    }
  }
  box(dark, 0, wet ? -0.74 : -1.98, 0, spread * 2, wet ? 0.69 : 1.93, half * 2 + 0.5);
  const rows = Math.ceil(half * 1.76);
  for (let i = 0; i < rows; i++) {
    const z = half * ((2 * i + 1) / rows - 1);
    let x = -spread;
    while (x < spread - 0.02) {
      const next = Math.min(spread, x + (i % 2 && x === -spread ? 0.99 : 2.12));
      cap(pick(flags), rect((x + next) / 2, -0.016, z, next - x - 0.022, 2 * half / rows - 0.028));
      x = next;
    }
  }
  for (const s of [-1, 1]) {
    box(edge, s * (spread - 0.15), -0.12, 0, 0.38, 0.27, half * 2 + 0.56);
    box(stone, s * (lane + 0.29), -0.055, 0, 0.39, 0.103, half * 2 + 0.31);
    if (scale > 0.87) lamp(s * (lane + 0.59), s * (half - 0.6));
    if (wet) for (const j of [-1, 0, 1]) round(dark, s * (spread - 0.7), -7, j * half * 0.77, 0.87, 6.5, 0.7);
  }
  run({ x: 0, z: -half, y: 0 }, { x: 0, z: half, y: 0 }, lane + 0.19, lane + 0.19);
  approach(from, start, -1);
  approach(to, end, 1);
  if (!tight) scaled(scale, () => GloryExchangeYard(k, { type, depth, side, eastern }));
  else for (const s of [-1, 1]) {
    box(stone, s * 3.34, -0.15, 0, 1.52, 0.83, 2 * half);
    box(edge, s * 3.34, 0.68, 0, 1.64, 0.17, 2 * half + 0.09);
    if (gap > 1.6) {
      round(dark, s * 3.34, 0.85, 0, 0.48, 0.67, 0.45, 8);
      round(iron, s * 3.34, 1.52, 0, 0.33, 1.55, 0.22, 8);
      round(edge, s * 3.34, 3.07, 0, 0.42, 0.43, 0.13, 6);
    }
  }
};
