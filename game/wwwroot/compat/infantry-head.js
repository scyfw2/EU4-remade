"use strict";
window.GloryInfantryHead = (() => {
  const cache = /* @__PURE__ */ new Map(), tau = 2 * Math.PI;
  const ink = 1908006, felt = 3420732, rim = 5460314, red = 13181234, ruby = 8918058, gold = 16301396, bronze = 11760172, ivory = 16772558, green = 3245638, silver = 13160148;
  const hats = [
    ["round", "slouch", "slouch", "landwehr", "round", "liberty", "winter", "slouch", "wrap"],
    ["shako", "bicorne", "shako", "shako", "tricorn", "bicorne", "cap", "shako", "drape"],
    ["rifle", "helmet", "rifle", "rifle", "rifle", "rifle", "rifle", "rifle", "wrap"],
    ["fur", "fur", "helmet", "shako", "mitre", "shako", "mitre", "fur", "wrap"],
    ["bonnet", "bicorne", "fur", "mitre", "helmet", "fur", "cap", "fur", "wrap"],
    Array(9).fill("forage")
  ];
  function get(T, variant, kind, officer = false) {
    const command = officer === "command";
    const key = variant + kind * 10 + (command ? 200 : officer ? 100 : 0);
    if (cache.has(key)) return cache.get(key);
    const { indices, vertex, finish } = GloryUniform.partBuilder(T);
    const v = variant, model = command && v !== 8 ? "bicorne" : hats[kind][v], guard = kind === 4, elite = guard || kind === 3, light = kind === 2;
    const loop = (n, fn) => Array.from({ length: n }, (_, i) => fn(i * tau / n, i));
    function point([x, y, z], col) {
      const shade = y < 1 ? 0.77 : y < 5.8 ? 1.08 : y < 7.35 ? 0.87 : 1 + 0.085 * Math.sin(x + 1.6 * z);
      return vertex(x, y, z, col, shade);
    }
    function loft(rows, cap = true) {
      let previous;
      for (const [points, col] of rows) {
        const ids = points.map((p) => point(p, col)), n = ids.length;
        if (previous) for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          indices.push(previous[i], previous[j], ids[j], previous[i], ids[j], ids[i]);
        }
        else if (cap) for (let i = 2; i < n; i++) indices.push(ids[0], ids[i], ids[i - 1]);
        previous = ids;
      }
      if (cap) for (let i = 2; i < previous.length; i++) indices.push(previous[0], previous[i - 1], previous[i]);
    }
    const ring = (rows, n = 10, cap = true, z = 0) => loft(rows.map(([y, x, w, d, col, slope = 0]) => [loop(n, (t) => [x + w * Math.cos(t), y + slope * Math.cos(t), z - d * Math.sin(t)]), col]), cap);
    function rod(a, b, w, c, r = w, n = 4) {
      const norm = (p) => {
        const l2 = Math.hypot(...p);
        return p.map((x2) => x2 / l2);
      };
      const axis = norm(b.map((x2, i) => x2 - a[i]));
      const u = norm(Math.abs(axis[1]) > 0.9 ? [axis[1], -axis[0], 0] : [axis[2], 0, -axis[0]]);
      const [x, y, z] = axis, [h, k, l] = u, q = [y * l - z * k, z * h - x * l, x * k - y * h];
      const disc = (p, s) => loop(n, (t) => p.map((e, i) => e + s * (Math.cos(t) * u[i] + Math.sin(t) * q[i])));
      loft([[disc(a, w), c], [disc(b, r), c]]);
    }
    const line = (path, width, c) => path.slice(1).forEach((p, i) => rod(path[i], p, width, c));
    function braid(path, c, shade, across, ridge) {
      let prev;
      for (const p of path) {
        const a = point(p.map((x, i) => x - across[i]), shade);
        const b = point(p.map((x, i) => x + ridge[i]), c);
        const d = point(p.map((x, i) => x + across[i]), shade);
        if (prev) {
          indices.push(prev[0], a, b, prev[0], b, prev[1], prev[1], b, d, prev[1], d, prev[2]);
        }
        prev = [a, b, d];
      }
    }
    function tassel(x, y, z, c) {
      const base = c === gold ? bronze : c === red ? ruby : c === green ? 1130286 : 11182471;
      ring([
        [y - 2, x, 0.67, 0.61, base],
        [y - 0.66, x, 0.3, 0.31, c],
        [y - 0.48, x, 0.46, 0.46, base],
        [y - 0.27, x, 0.55, 0.51, c],
        [y, x, 0.31, 0.29, c]
      ], 5, true, z);
    }
    function face() {
      const skin = v === 8 ? 14652003 : v === 1 ? 15180914 : 15971458, hi = v === 8 ? 16363123 : 16764577;
      const jaw = v === 8 ? 11362372 : 13468253, hair = officer ? 6833719 : v === 8 ? 3022885 : v === 3 || v === 6 ? 7751475 : 4663584;
      ring([[-1.26, -0.35, 2.5, 2.24, jaw], [1.9, -0.2, 2.79, 2.52, skin]], 8);
      const rows = [
        [0.81, jaw, 4.2, 3.9, 1.33, 2.3, 1.67, 1, 1.36, -0.3, 0.8, -0.5],
        [1.66, skin, 4.56, 4.11, 1.76, 2.8, 2.64, 0.7, 3.01, -1.9, 1.84, -2.6],
        [3.33, skin, 4.69, 4.26, 1.87, 2.8, 3.02, 0.44, 3.52, -2.8, 2.28, -4],
        [4.42, hi, 4.74, 4.32, 2.11, 3.42, 3.12, 0.55, 3.89, -2.91, 2.84, -4.12],
        [5.17, skin, 4.57, 3.98, 2.09, 3.19, 3.17, 0.51, 3.89, -2.94, 2.74, -4.16],
        [5.95, hi, 4.8, 4.39, 2.11, 3.55, 3.2, 0.44, 3.92, -3.19, 2.75, -4.24],
        [7.41, jaw, 4.48, 4.13, 2.08, 3.29, 3.1, 0.42, 3.83, -3.09, 2.7, -4.11]
      ];
      loft(rows.map(([y, c, ...data]) => {
        const r = [[data[0], y, 0]];
        for (let i = 1; i < 9; i += 2) r.push([data[i], y, -data[i + 1]]);
        r.push([data[9], y, 0]);
        return [r.concat(r.slice(1, -1).reverse().map(([x, h, z]) => [x, h, -z])), c];
      }));
      ring([
        [1.78, -1.9, 1.61, 2.42, hair],
        [3.52, -1.74, 2.67, 3.68, 6374199],
        [5.85, -1.42, 3.17, 4.05, hair],
        [7.56, -1.14, 3.4, 4.13, hair]
      ], 10);
      ring([[3.54, 4.53, 0.4, 0.59, jaw], [3.85, 5, 0.87, 0.64, hi], [4.27, 4.91, 0.67, 0.52, hi], [5.92, 4.46, 0.36, 0.32, skin]], 7);
      for (const s of [-1, 1]) {
        ring([[3.29, -0.2, 0.51, 0.31, jaw], [4.25, -0.28, 0.81, 0.61, skin], [5.46, -0.45, 0.72, 0.44, hi]], 6, true, s * 3.72);
        rod([0.42, 7.15, 3.88 * s], [1.36, 3.46, 3.47 * s], 0.78, hair, 0.19, 5);
        rod([-2.92, 5.3, 3.17 * s], [-3.23, 1.94, 2.21 * s], 0.79, hair, 0.17);
        rod([4.57, 5.18, 0.68 * s], [3.93, 5.29, 2.41 * s], 0.189, ivory, 0.148);
        rod([4.32, 5.23, 1.41 * s], [4.65, 5.23, 1.41 * s], 0.24, 3154474, 0.19, 5);
        rod([4.77, 5.71, 0.53 * s], [4.23, 5.99, 2.34 * s], 0.19, hair, 0.113);
        rod([4.77, 2.46, 0], [4.19, 2.45, 1.14 * s], 0.126, 9977142, 0.06);
        if (officer || elite || v === 8 || v === 6 || v === 3 && kind === 1) {
          rod([4.92, 3.09, 0], [4.52, 2.85, 1.16 * s], 0.19, hair, 0.34, 5);
          rod([4.51, 2.87, 1.15 * s], [3.76, 2.46, 2.45 * s], 0.35, hair, 0.05, 5);
        }
      }
    }
    function feather(x, h, z, dx, height, c, w = 1) {
      const tip = c === ivory ? 16775399 : c === red ? 16404802 : c === green ? 8305736 : c === ink ? rim : gold;
      const root = c === red ? ruby : c === green ? 1593395 : bronze;
      const row = (t, r, col) => [loop(8, (a, i) => {
        const s = r * w * (1 + 0.08 * Math.cos(4 * a + 5 * t));
        return [x + dx * t + s * Math.cos(a), h + height * t + 0.19 * s * (i % 2), z - 0.93 * s * Math.sin(a)];
      }), col];
      loft([row(0, 0.33, root), row(0.22, 0.89, c), row(0.61, 1.13, c), row(0.88, 0.97, tip), row(1, 0.39, tip)]);
      for (const side of [-1, 1]) rod(
        [x + dx * 0.28, h + 0.28 * height, z + side * w * 0.6],
        [x + dx * 0.81, h + 0.81 * height, z + side * w * 1.28],
        0.36 * w,
        c,
        0.055
      );
    }
    function badge(x, y, w, col = gold) {
      const disc = (d, r) => loop(8, (t) => [x + w * d, y + w * r * Math.cos(t), w * r * Math.sin(t)]);
      const enamel = v === 8 ? 2126450 : v === 5 ? 2375276 : v === 4 ? ruby : 4993827;
      loft([
        [disc(-0.34, 0.96), bronze],
        [disc(0, 1), col],
        [disc(0.12, 0.79), ivory],
        [disc(0.13, 0.71), enamel],
        [disc(0.155, 0.39), enamel]
      ], true);
      const relief = (h, z, d, c) => point([x + w * d, y + w * h, w * z], c);
      if (kind === 3 && v !== 8) {
        const centre = relief(-0.19, 0, 0.27, ivory);
        const edge = loop(8, (t) => relief(-0.19 + 0.405 * Math.cos(t), 0.405 * Math.sin(t), 0.17, col));
        for (let i = 0; i < 8; i++) indices.push(centre, edge[i], edge[(i + 1) % 8]);
        for (const s of [-1, 0, 1]) indices.push(
          relief(0, -0.19, 0.21, col),
          relief(0, 0.19, 0.21, col),
          relief(s ? 0.51 : 0.76, s * 0.46, 0.23, ivory)
        );
      } else {
        const a = relief(0, 0, 0.36, ivory);
        const edge = loop(16, (t, i) => {
          const r = i % 2 ? 0.29 : i % 4 ? 0.56 : 0.75;
          return relief(r * Math.cos(t), r * Math.sin(t), 0.175, i % 2 ? bronze : col);
        });
        for (let i = 0; i < 16; i++) indices.push(a, edge[i], edge[(i + 1) % 16]);
      }
    }
    function brim() {
      ring([
        [6.74, 1.37, 5.37, 4.54, ink, -0.34],
        [6.96, 1.46, 5.37, 4.61, 7560002, -0.34],
        [7.28, 0.48, 4.74, 4.37, ink, -0.09]
      ], 12);
    }
    function chin(c) {
      for (const s of [-1, 1]) {
        const metal = c === bronze;
        const path = [
          [0.54, 7.64, 4.38 * s],
          [1.62, 5.83, 4.02 * s],
          [2.34, 4.67, 3.74 * s],
          [2.92, 3.08, 3.16 * s],
          [3.35, 1.28, 2.18 * s],
          [3.28, 0.76, 0]
        ];
        braid(path, metal ? gold : 7033155, metal ? bronze : ink, [0.29, 0.08, 0], [0.05, 0.01, 0.11 * s]);
        rod([0.51, 7.76, 4 * s], [0.51, 7.76, 4.58 * s], 0.65, bronze, 0.59, 6);
        rod([0.51, 7.76, 4.54 * s], [0.51, 7.76, 4.69 * s], 0.45, gold, 0.35, 5);
      }
    }
    function cords(c, y, w) {
      for (const s of [-1, 1]) {
        const path = [
          [1.22, y, 0.97 * w * s],
          [-0.73, y - 1.39, w * s],
          [-3.33, y - 1.96, 0.83 * w * s],
          [-4.93, y - 1.46, 0.45 * w * s],
          [-5.46, y - 0.67, 0]
        ];
        const shade = c === ivory ? 9866099 : c === red ? ruby : c === green ? 1652260 : bronze;
        braid(path, c, shade, [0, 0.28, 0], [-0.08, 0, 0.19 * s]);
        if (elite || officer) braid(
          path.map(([x, y2, z], i) => [x, y2 + 0.9 * Math.sin(i * Math.PI / 4), z]),
          c,
          shade,
          [0, 0.18, 0],
          [-0.06, 0, 0.14 * s]
        );
        rod([1.25, y, 0.78 * w * s], [1.25, y, 1.04 * w * s], 0.64, bronze, 0.51, 6);
      }
      if (elite || officer) tassel(-4.8, y - 1.34, -0.6 * w, c);
    }
    function forage() {
      const militia = model === "landwehr";
      const wool = militia ? 2635086 : [
        9970480,
        14734258,
        2640949,
        2504274,
        1979480,
        1782104,
        2506295,
        9601905,
        11745831
      ][v];
      const band = militia ? 7753778 : v === 8 ? gold : red;
      brim();
      ring([
        [7.03, 0, 4.66, 4.25, ink],
        [8.47, 0, 4.92, 4.56, wool],
        [8.69, 0, 4.96, 4.61, band],
        [9.43, 0, 5.05, 4.74, band],
        [9.53, 0, 5.1, 4.79, wool],
        [militia ? 10.89 : 12.14, militia ? -1.5 : 0.63, militia ? 6.56 : 5.35, militia ? 5.48 : 4.94, wool, 0.89],
        [militia ? 11.59 : 12.31, militia ? -1.51 : 0.61, 5.04, 4.66, ink, 0.89],
        [militia ? 11.65 : 12.42, militia ? -1.51 : 0.61, 4.89, 4.48, wool, 0.89]
      ], 12);
      if (militia) {
        rod([5.09, 8.01, 0], [5.09, 10.39, 0], 0.27, ivory);
        rod([5.09, 9.2, -1], [5.09, 9.2, 1], 0.27, ivory);
      } else {
        badge(5.19, 9.9, 0.86);
        line([[0.1, 8.22, -4.6], [3.57, 7.75, -3.33], [4.85, 7.46, 0], [3.57, 7.75, 3.33], [0.1, 8.22, 4.6]], 0.29, ink);
      }
    }
    function irregular() {
      if (model === "slouch") {
        const c = v === 1 ? 7819835 : v === 7 ? 7235417 : 3748395;
        const leaf = (q, col, h) => [loop(16, (t) => {
          const f = Math.sin(t), curl = Math.max(0, f) ** 3;
          return [
            -0.5 + (4.7 + q * 3.31) * Math.cos(t),
            7.29 + h + q * (curl * 3.96 - 0.52),
            -(4.4 + q * (3.06 - curl * 1.72)) * f
          ];
        }), col];
        loft([leaf(0, ink, 0), leaf(1, c, 0), leaf(1, 11835756, 0.39), leaf(0, c, 0.47)], false);
        ring([
          [6.8, 0, 4.64, 4.19, ink],
          [8.8, -0.28, 4.85, 4.39, 5783342],
          [9, -0.33, 4.81, 4.31, c],
          [12.81, -0.69, 4.29, 3.87, c, 0.58],
          [13.28, -0.8, 3.63, 3.34, c, 0.48]
        ]);
        rod([0, 10.3, -4.08], [0, 10.5, -5.87], 0.82, bronze);
      } else if (model === "winter") {
        ring([
          [6.94, -0.15, 5.04, 4.47, ink],
          [8.14, -0.07, 5.92, 5.23, 5125676],
          [10.94, -0.42, 5.77, 5.14, 7885627],
          [11.38, -0.38, 5.13, 4.48, 4536624],
          [13.07, -0.36, 4.37, 3.98, 6840903],
          [14.17, -0.6, 2.74, 2.06, 8876632]
        ], 12);
        badge(5.56, 9.63, 0.81, bronze);
      } else {
        ring([
          [6.89, 0, 4.73, 4.41, ink],
          [8.92, 0, 5.21, 4.77, 3295086],
          [9.24, -0.23, 5.12, 4.66, ivory],
          [9.66, -0.34, 5.16, 4.57, ruby],
          [12.84, -1.39, 4.19, 3.97, red],
          [14.68, -3.16, 2.89, 2.63, red],
          [15.16, -5.48, 1.39, 1.83, ruby]
        ], 11);
        rod([-5.27, 14.37, 0], [-7.13, 10.43, 0.8], 1.71, red, 0.83, 7);
        rod([-7.13, 10.42, 0.8], [-7.33, 8.85, 0.94], 0.65, ivory, 0.98, 7);
      }
    }
    function rifle() {
      const shape = (q, tint, h) => [loop(14, (t) => {
        const z = Math.sin(t), lift = Math.max(0, z) ** 2;
        return [
          (4.57 + q * 2.46) * Math.cos(t) - 0.41,
          7.21 + h + q * (4.72 * lift - 0.32),
          -z * (4.36 + q * (1.81 - 1.44 * lift))
        ];
      }), tint];
      loft([shape(0, ink, 0), shape(1, felt, 0), shape(1, green, 0.38), shape(0, rim, 0.51)], false);
      ring([
        [6.99, 0, 4.67, 4.21, ink],
        [8.97, 0, 4.88, 4.48, 1396780],
        [9.21, 0, 4.87, 4.48, green],
        [13.06, -0.72, 4.18, 4.07, felt, 0.64],
        [13.77, -0.84, 3.74, 3.57, ink, 0.57]
      ], 12);
      badge(4.62, 9.91, 1.1);
      feather(1.23, 10.33, -4.24, -6.87, 8.88, green, 1.35);
      feather(1.02, 10.51, -4.12, -3.74, 6.89, green, 0.81);
    }
    function shako() {
      const short = model === "cap", brit = v === 0, braided = elite && v === 5;
      const band = officer || v === 7 ? gold : braided ? red : light && brit ? bronze : v === 3 && light ? ivory : rim;
      const h = short ? 11.97 : v === 3 ? 16.51 : 14.78;
      const r = short ? 5.88 : v === 3 ? 5.27 : 4.99;
      const slope = short ? 1.59 : 0.54;
      const shift = short ? 0.4 : -0.51;
      brim();
      ring([
        [7, 0, 4.66, 4.23, ink],
        [8.04, 0, 4.7, 4.27, ink],
        [h - 1.23, shift, r, r * 0.94, felt, slope],
        [h - 0.87, shift, r + 0.04, r * 0.94 + 0.04, band, slope],
        [h - 0.22, shift, r + 0.07, r * 0.94 + 0.07, band, slope],
        [h, shift, r - 0.07, r * 0.94 - 0.06, ink, slope],
        [h + 0.03, shift, r - 0.46, r * 0.94 - 0.44, rim, slope]
      ], 12);
      const welt = braided || v === 7 ? band : officer ? gold : 7427911;
      ring([[7.29, 0, 4.78, 4.33, ink], [7.85, 0, 4.81, 4.42, welt], [8.16, 0, 4.76, 4.33, ink]], 12, false);
      for (const s of [-1, 1]) {
        const seam = v === 3 && light ? ivory : elite && braided ? red : officer ? gold : 6511961;
        braid([
          [0.28, 8.02, 4.34 * s],
          [shift, h - 1.16, 0.954 * r * s],
          [shift, h, 0.948 * r * s],
          [shift, h + 0.12, 0.82 * r * s],
          [shift, h + 0.12, 0]
        ], seam, ink, [0.19, 0, 0], [0, 0.09, 0.06 * s]);
        if (!short && (elite || v === 7 || brit && kind !== 0)) {
          const thread = braided ? red : officer || v === 7 ? gold : ivory;
          braid(
            [[0.53, 8.24, 4.35 * s], [2.47, 8.09, 3.86 * s], [4.13, 8.01, 2.3 * s], [4.87, 8.1, 0]],
            thread,
            bronze,
            [0, 0.28, 0],
            [0.12, 0, 0.06 * s]
          );
        }
      }
      const color = kind === 0 && !officer ? bronze : gold;
      badge(short ? 5.68 : 4.74, short ? 9.71 : 10.4, brit && !light ? 1.78 : 1.28, color);
      if (short || v === 3 || v === 7 || elite || light) chin(v === 3 || !elite && v !== 7 ? ink : bronze);
      if (elite || v === 2 || light && (v === 6 || v === 0) || officer) cords(braided ? red : v === 2 && kind === 1 ? green : officer ? gold : ivory, 11.31, 4.69);
      const plume = !short || v === 6;
      if (plume) {
        const col = short ? ink : v === 3 ? ivory : braided ? red : green;
        const l = short ? 8.96 : braided ? 9.12 : v === 3 ? 3.44 : 5.11;
        const x = short ? 5.01 : 3.95;
        const y = h + slope - 1.42;
        rod([x - 0.18, y, 0], [x + 1.27, y, 0], 1.02, bronze, 0.94, 7);
        const outer = v === 3 || v === 2 ? ivory : red;
        rod([x + 1.26, y, 0], [x + 1.48, y, 0], 0.83, outer, 0.77, 8);
        rod([x + 1.47, y, 0], [x + 1.57, y, 0], 0.46, v === 3 ? ink : v === 5 ? 3098233 : gold, 0.4, 6);
        feather(x + 0.21, y, 0, short ? 3.44 : 0.68, l, col, short ? 0.67 : elite ? 1.46 : 1.03);
      }
    }
    function folded() {
      const three = model === "tricorn", round = model === "round", gilt = elite || officer;
      const shade = round ? 10064257 : felt;
      ring([
        [6.92, 0, 4.62, 4.21, ink],
        [9.67, -0.32, 4.59, 3.96, shade],
        [11.92, -0.43, 3.88, 3.56, shade],
        [12.73, -0.46, 2.03, 1.81, round ? 13090721 : rim]
      ]);
      const row = (q, col, inset = 0) => [loop(18, (t) => {
        const lift = round ? 0.1 : three ? 0.53 + 0.47 * Math.cos(t * 3 + 0.5) : 0.077 + 0.92 * Math.abs(Math.sin(t)) ** 0.92;
        const w = round ? 7.69 : three ? 7.09 : 7.45, d = round ? 6.39 : three ? 6.11 : 4.68;
        return [
          -0.34 + (w - inset - q * 0.95 * lift) * Math.cos(t),
          6.89 + q * (0.43 + 7.35 * lift) - inset * 0.39,
          -(d - inset + 0.47 * q * lift) * Math.sin(t)
        ];
      }), col];
      const edge = round ? 13286551 : gilt ? gold : v === 5 && kind === 1 ? 12887672 : 6907766;
      loft([row(0, ink), row(0.53, shade), row(0.89, ink), row(0.928, edge), row(1, edge), row(1, shade, 0.53), row(1, ink, 1.49)], false);
      loft([0, 2.23, 4.07].map((inset, i) => [
        loop(18, (t) => [
          -0.34 + ((round ? 7.68 : 7.07) - inset) * Math.cos(t),
          7.14 - 0.06 * i,
          -((round ? 6.36 : three ? 6.1 : 4.65) - inset) * Math.sin(t)
        ]),
        i === 2 ? ink : shade
      ]), false);
      if (round) {
        ring([[7.77, -0.01, 4.77, 4.31, 6834489], [8.74, -0.11, 4.79, 4.26, 7754554]], 14, false);
        for (const s of [-1, 1]) rod([1 + s * 0.68, 7.94, 4.29], [1 + s * 0.68, 8.84, 4.23], 0.15, bronze);
        for (const y of [7.96, 8.82]) rod([0.32, y, 4.27], [1.68, y, 4.27], 0.13, gold);
        return;
      }
      const z = three ? 5.83 : 4.93;
      rod([1.54, 11.85, z - 0.64], [1.54, 11.85, z + 0.37], 1.21, bronze, 1.16, 8);
      const brass = officer || v === 1 || elite;
      rod([1.54, 11.85, z + 0.35], [1.54, 11.85, z + 0.56], 1.02, light && v === 2 ? gold : red, 0.91, 9);
      rod([1.54, 11.85, z + 0.52], [1.54, 11.85, z + 0.64], 0.73, v === 5 || v === 4 ? ivory : ruby, 0.69, 8);
      rod([1.54, 11.85, z + 0.54], [1.54, 11.85, z + 0.74], 0.49, v === 5 ? 3431073 : gold, 0.37, 6);
      for (const s of [-1, 1]) braid([
        [1.54 + 0.65 * s, 12, z + 0.52],
        [1.29 + 0.41 * s, 10.76, z + 0.29],
        [0.91 + 0.11 * s, 9.14, z + 0.09]
      ], brass ? gold : ivory, bronze, [0.18, 0, 0], [0, 0.05, 0.13]);
      rod([0.91, 9.18, z - 0.22], [0.91, 9.18, z + 0.19], 0.46, bronze, 0.35, 6);
      if (!three) chin(ink);
      if (!command && v === 5 && kind > 0) feather(1.65, 11.91, 4.54, 0.92, light ? 6.32 : 4.67, light ? gold : ivory, 0.99);
    }
    function fur() {
      const bonnet = model === "bonnet", guard2 = kind === 4;
      const h = bonnet ? 17.2 : v === 1 ? 20.45 : guard2 ? 19.6 : 18.6;
      const s = bonnet ? 1.13 : v === 1 ? 0.91 : 1;
      const row = (y, w, c) => [loop(14, (t, i) => {
        const r = s * w * (1 + 0.038 * Math.cos(7 * t + y));
        return [r * Math.cos(t) - 0.3, y + 0.27 * (i % 2), -r * 0.9 * Math.sin(t)];
      }), c];
      loft([
        row(6.79, 4.81, ink),
        row(8.76, 5.86, 2499890),
        row(h * 0.69, 6.13, 3355712),
        row(h * 0.87, bonnet ? 6.52 : 5.83, ink),
        row(h - 0.98, 4.83, 3683908),
        row(h, 2.94, felt)
      ]);
      for (let row2 = 0; row2 < 3; row2++) for (let i = 0; i < 19; i++) {
        const t = (i + row2 * 0.43) * tau / 19, b = 0.174, y = h * (0.63 + row2 * 0.13) + 0.41 * Math.cos(2.3 * i + row2);
        const r = [5.87, 5.88, bonnet ? 6.13 : 5.5][row2], l = 2.29 + 0.6 * Math.sin(3 * row2 + i * 1.42);
        const p = (a, w, h2, c) => point([-0.3 + w * Math.cos(a) * s, h2, -w * 0.9 * Math.sin(a) * s], c);
        const u = p(t - b, r - 0.27, y, ink), v2 = p(t + b, r - 0.27, y, ink);
        const m = p(t, r + 0.46, y - 0.45, i % 3 === 0 ? 4604753 : 3618624);
        const tip = p(t + 0.08, r + 0.28, y - l, ink), top = p(t, r - 0.51, y + 1.1, felt);
        indices.push(u, m, top, top, m, v2, tip, m, u, v2, m, tip);
      }
      if (bonnet) {
        ring([[6.89, 0, 5.71, 4.95, red], [8.26, 0, 6.06, 5.36, ruby]], 14, false);
        for (let i = 0; i < 18; i++) {
          const t = i * tau / 18, c = i % 2 ? ivory : ink;
          const p = (a2, h2) => point([-0.12 + 6.12 * Math.cos(a2), h2, -5.44 * Math.sin(a2)], c);
          const a = p(t, 7.01), b = p(t + 0.153, 7.69), d = p(t, 8.35), e = p(t - 0.153, 7.69);
          indices.push(a, b, d, a, d, e);
        }
        badge(5.91, 9.37, 1.05, silver);
        feather(1.51, 10.65, 5.78, -1.67, 6.1, ink, 1.31);
      } else {
        if (guard2 || v === 7) {
          brim();
          ring([
            [7.8, 5.38, 0.46, 2.84, bronze],
            [9.38, 5.53, 0.67, 3.29, gold],
            [12.1, 5.41, 0.53, 2.51, bronze],
            [13.89, 5.33, 0.33, 0.52, gold]
          ], 8);
          badge(6.04, 10.23, 1.58);
          cords(gold, 11.37, 5.74);
        }
        if (guard2) feather(1.46, 12.2, -5.18, -0.42, 8.67, red, 1.43);
        if (v === 0 || v === 1) {
          ring([[7.17, 0, 5.12, 4.38, ink], [8.08, 0, 5.79, 5.08, v === 1 ? red : 3296634]], 12, false);
          badge(v === 0 ? 5.87 : 5.54, 9.46, 1.22, v === 0 ? silver : gold);
        }
        chin(guard2 ? bronze : ink);
      }
    }
    function mitre() {
      const colour = v === 4 ? red : gold;
      ring([
        [6.91, 0, 4.83, 4.32, ruby],
        [9.12, 0.44, 4.94, 4.46, red],
        [14.5, 1.62, 3.69, 3.39, ruby],
        [19.81, 3.65, 1.12, 1.21, red],
        [20.83, 4.01, 0.45, 0.49, red]
      ], 12);
      ring([[7.08, 0, 4.89, 4.41, bronze], [8.95, 0.41, 5.09, 4.59, colour], [9.29, 0.46, 5.09, 4.59, ivory]], 12, false);
      ring([[8.2, 4.32, 1.09, 4.23, bronze], [11.35, 4.76, 1.08, 4.31, colour], [15.71, 4.76, 0.72, 2.99, colour], [20.62, 4.31, 0.52, 0.54, ivory]], 8);
      for (const s of [-1, 1]) {
        line([[3.65, 8.01, 4.02 * s], [4.39, 12.27, 4.19 * s], [4.64, 15.74, 3.06 * s], [4.21, 20.74, 0]], 0.21, ivory);
        rod([-0.8, 8.96, s * 4.32], [4, 20.16, s * 0.46], 0.32, bronze, 0.14);
      }
      badge(5.56, 12.35, 1.94, v === 4 ? gold : ivory);
      for (const s of [-1, 1]) {
        braid(
          [[5.83, 12.23, 1.38 * s], [5.42, 12.92, 2.38 * s], [5.01, 14.24, 3.28 * s]],
          gold,
          bronze,
          [0, 0.44, 0],
          [0.09, 0.02, 0]
        );
        rod([5.51, 14.63, 0.25 * s], [5, 17.85, 1.39 * s], 0.29, ivory, 0.07);
      }
      feather(4.19, 20.32, 0, 0, 2.01, ivory, 1.24);
      chin(ink);
    }
    function helmet() {
      const c = light ? green : red;
      brim();
      chin(bronze);
      ring([
        [7.05, -0.08, 4.79, 4.22, ink],
        [9.05, -0.21, 5.14, 4.71, bronze],
        [9.39, -0.24, 5.13, 4.71, ink],
        [12.06, -0.41, 4.16, 3.91, rim],
        [13.37, -0.47, 2.29, 2.16, felt]
      ], 12);
      const band = kind === 4 ? red : felt;
      for (let i = 0; i < 8; i++) {
        const t = i * 0.38, x = 5.06 * Math.cos(t) - 0.37, y = 9.05 + 4.22 * Math.sin(t);
        rod([x * 0.87, y, 0], [x * 1.19, y + 2.04, 0], 2.36, band, 1.82, 6);
      }
      for (const s of [-1, 1]) {
        braid([
          [5, 9.1, 0],
          [4.33, 9.4, 2.41 * s],
          [2.57, 9.34, 4.16 * s],
          [-0.18, 9.26, 4.85 * s],
          [-2.89, 9.21, 4.17 * s],
          [-4.85, 9.2, 2.41 * s],
          [-5.5, 9.18, 0]
        ], gold, bronze, [0, 0.31, 0], [0, 0.04, 0.14 * s]);
        rod([-0.26, 9.03, 4.2 * s], [-0.26, 9.03, 4.97 * s], 0.94, bronze, 0.74, 7);
      }
      badge(4.94, 9.31, 1.37);
      feather(1.42, 12.37, 0, v === 2 ? -3 : 0.16, 5.61, c, 1.18);
    }
    function eastern() {
      if (model === "drape") {
        ring([[6.42, -0.34, 4.98, 4.3, ruby], [8.17, -0.24, 5.05, 4.44, red], [14.1, -0.91, 4.23, 3.98, red], [15.67, -1.09, 3.41, 3.37, ruby]], 12);
        ring([[1.71, -5.46, 0.41, 2.16, ruby], [6.87, -4.92, 1.07, 4, red], [14.6, -3.94, 0.83, 2.91, ruby]], 8);
        for (const s of [-1, 1]) braid(
          [
            [4.96, 7.61, 0],
            [4.24, 7.73, 2.36 * s],
            [2.32, 7.92, 4 * s],
            [-0.29, 8.21, 4.58 * s],
            [-2.82, 8.38, 4 * s],
            [-4.57, 8.61, 4.12 * s],
            [-5.77, 8.49, 2.04 * s],
            [-6.05, 6.43, 1.87 * s]
          ],
          gold,
          bronze,
          [0, 0.31, 0],
          [0, 0.02, 0.08 * s]
        );
        badge(4.87, 8.02, 0.95);
        rod([2.06, 14.64, 0], [3.85, 15.71, 0], 0.61, gold, 0.41);
        return;
      }
      if (guard) {
        const shade = 12757894;
        ring([
          [6.58, 0, 4.66, 4.27, bronze],
          [7.56, 0, 5.14, 4.65, ruby],
          [8.32, 0, 5.25, 4.78, red],
          [9.17, 0, 5.44, 4.87, gold],
          [9.65, 0, 5.22, 4.72, bronze],
          [10.02, 0, 5.18, 4.7, shade],
          [15.32, -0.49, 4.62, 4.44, ivory],
          [18.24, -1.58, 4.46, 4.17, ivory],
          [19.14, -2.04, 3.67, 3.61, shade],
          [19.47, -2.33, 2.72, 2.88, ivory]
        ], 14);
        ring([
          [4.71, -6.46, 0.37, 3.09, bronze],
          [5.18, -6.4, 0.54, 3.34, gold],
          [5.5, -6.36, 0.58, 3.26, shade],
          [11, -5.31, 1.13, 3.58, ivory],
          [16.67, -5.08, 1.5, 3.77, ivory],
          [18.86, -4.11, 1, 2.84, shade]
        ], 10);
        for (const side of [-1, 1]) {
          braid(
            [[5.26, 9, 0], [4.12, 9.67, 3.1 * side], [-0.24, 10.3, 4.72 * side], [-4.25, 11.51, 2.84 * side]],
            gold,
            bronze,
            [0, 0.31, 0],
            [0.09, 0, 0.09 * side]
          );
        }
        rod([5.18, 8.86, 0], [4.11, 14.82, 0], 0.46, gold, 0.77, 7);
        badge(5.4, 9.61, 1.2);
        return;
      }
      const c = elite ? red : light ? 1536601 : ivory;
      ring([[6.59, 0, 4.75, 4.37, bronze], [11.47, -0.31, 4.66, 4.14, c], [13.93, -0.82, 2.56, 2.37, elite ? gold : ruby]]);
      for (let i = 0; i < 3; i++) {
        const y = 6.54 + 1.74 * i, k = i % 2 ? -0.94 : 0.93, w = 5.33 - i * 0.24;
        const col = i === 1 && (kind === 3 || light) ? gold : c, low = col === red ? ruby : col === gold ? bronze : light ? 1199420 : 12102796;
        ring([[y, -0.46, w, 4.44, low, k], [y + 1.17, -0.45, w + 0.52, 5.21, col, k], [y + 2.21, -0.53, w - 0.36, 4.59, low, k]], 12);
      }
      for (const s of [-1, 1]) {
        braid([
          [4.87, 9.31, 0],
          [3.89, 10.1, s * 3.46],
          [-0.39, 10.96, 5.25 * s],
          [-3.86, 10.18, 4.13 * s],
          [-5.87, 9.01, 1.04 * s]
        ], elite ? gold : ivory, elite ? bronze : 11376487, [0, 0.28, 0], [0.03, 0.06, 0.08 * s]);
      }
      badge(5.13, 9.25, 1.13);
      if (kind === 0) rod([0.64, 7.11, 4.88], [0.41, 1.81, 5.2], 0.13, bronze, 0.29);
    }
    face();
    if (model === "forage" || model === "landwehr") forage();
    else if (model === "slouch" || model === "liberty" || model === "winter") irregular();
    else if (model === "rifle") rifle();
    else if (model === "fur" || model === "bonnet") fur();
    else if (model === "mitre") mitre();
    else if (model === "helmet") helmet();
    else if (model === "shako" || model === "cap") shako();
    else if (model === "wrap" || model === "drape") eastern();
    else folded();
    if (!command && kind === 3) {
      const y = { fur: 13, mitre: 11, shako: 12, helmet: 9, wrap: 9 }[model], z = model === "fur" ? -4.93 : -4.19;
      rod([-0.83, y, z + 0.44], [-1.62, y + 0.74, z - 0.68], 0.8, bronze, 0.7, 6);
      feather(-1.62, y + 0.62, z - 0.69, -2.69, model === "wrap" ? 10.21 : 7.15, red, 1.48);
    }
    if (!command && guard) {
      const roots = {
        bonnet: [1.55, 10.77, -5.61],
        fur: [0.4, 13.26, 4.96],
        mitre: [3.66, 16.74, -1.51],
        cap: [0.43, 9.49, -4.42],
        bicorne: [1.41, 11.89, 4.83],
        wrap: [4.12, 14.48, 0],
        helmet: [0.28, 11.41, 1.92]
      };
      const [x, y, z] = roots[model];
      rod([x, y - 0.87, z * 0.87], [x, y + 0.87, z], 0.88, bronze, 0.57, 7);
      feather(x, y, z, -1.97, model === "mitre" ? 9.12 : model === "wrap" ? 10.4 : 12.08, ivory, 1.84);
      feather(x - 0.36, y, z * 0.96, -4.7, 8.15, v === 6 ? ink : red, 1.08);
    }
    if (!command && light && model === "wrap") feather(0.15, 10.69, -4.37, -6.24, 7.73, green, 1.63);
    if (command) {
      const x = v === 8 ? 4.1 : 1.54, y = v === 8 ? 10.1 : 12.3, z = v === 8 ? 0 : 4.78;
      rod([x, y - 0.38, z], [x - 0.57, y + 2.22, z], 0.69, bronze, 0.94, 8);
      rod([x - 0.55, y + 1.86, z], [x - 0.69, y + 2.47, z], 1.06, gold, 0.93, 8);
      feather(x - 0.58, y + 1.94, z - 0.45, -7.87, 6.5, v === 8 ? green : red, 1.68);
      feather(x - 0.65, y + 2.17, z - 0.08, -4.94, 10.44, ivory, 2.11);
      feather(x - 0.74, y + 2.36, z + 0.52, -1.24, 7.89, ivory, 1.32);
    }
    const head = finish();
    cache.set(key, head);
    return head;
  }
  return { get };
})();
