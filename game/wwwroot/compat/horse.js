"use strict";
window.GloryHorse = (() => {
  const tau = Math.PI * 2, cache = /* @__PURE__ */ new Map();
  const mix = (x, y, a) => x + (y - x) * a;
  const brass = 14462033, iron = 9343888, leather = 3416612, edge = 6635562;
  const coats = {
    black: [3289144, 2170662, 1381658, 3683392, 2170658],
    grey: [14539210, 9802640, 9471872, 6708576, 5261122],
    chestnut: [10966825, 7288614, 4334624, 5518644, 4207922]
  };
  function sculpt(T, style) {
    const [bay, point, hair, lip, hoof] = coats[style.coat];
    const heavy = style.kind === "heavy_cavalry", guard = style.kind === "guards_cavalry";
    const pad = heavy ? 2433834 : guard ? 13012263 : 7349290, trim = heavy ? 12960172 : guard ? 2563611 : 14522964;
    const pos = [], rgb = [], idx = [], parts = {}, palette = /* @__PURE__ */ new Map();
    let last;
    function bone(name) {
      if (last) last.end = pos.length;
      parts[name] = last = { first: pos.length };
    }
    function vertex(x, y, z, col, l = 1) {
      if (!palette.has(col)) palette.set(col, new T.Color(col));
      const c = palette.get(col);
      pos.push(x, y, z);
      rgb.push(c.r * l, c.g * l, c.b * l);
      return pos.length / 3 - 1;
    }
    function sweep(line, col, n = 9) {
      const start = pos.length / 3, axis = new T.Vector3(), U = new T.Vector3(), V = new T.Vector3();
      const ref = new T.Vector3(0, 0, 1);
      for (let i = 0; i < line.length; i++) {
        const [x, y, z, r, w = r, f = 1] = line[i], a = line[i ? i - 1 : 0], b = line[Math.min(line.length - 1, i + 1)];
        axis.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
        if (!i && Math.abs(axis.z) > 0.88) ref.set(0, 1, 0);
        U.crossVectors(ref, axis).normalize();
        V.crossVectors(axis, U);
        ref.copy(V);
        for (let j = 0; j < n; j++) {
          const u = r * Math.cos(tau * j / n), v = w * Math.sin(tau * j / n);
          const k = vertex(
            x + u * U.x + v * V.x,
            y + u * U.y + v * V.y,
            z + u * U.z + v * V.z,
            col,
            f * (1 + 0.12 * (U.y * Math.cos(tau * j / n) + V.y * Math.sin(tau * j / n)))
          );
          if (i) {
            const q = j === n - 1 ? k + 1 - n : k + 1;
            idx.push(k - n, q - n, k, k, q - n, q);
          }
        }
      }
      const end = pos.length / 3 - n;
      for (let j = 1; j < n - 1; j++) idx.push(start, start + j + 1, start + j, end, end + j, end + j + 1);
    }
    const tube = (path, r, col, n = 6) => sweep(path.map((p) => [...p, r]), col, n);
    function oval(x, y, z, l, h, w, col, n = 9) {
      sweep([[-0.99, 0.17], [-0.65, 0.76], [0, 1], [0.65, 0.76], [0.99, 0.17]].map(([t, r]) => [x + t * l, y, z, h * r, w * r]), col, n);
    }
    function jewel(x, y, z, r, col = brass) {
      oval(x, y, z, r, r, r * 0.59, col, 6);
    }
    bone("body");
    const body = [
      [-88, 128, 5, 9],
      [-83, 125, 18, 19],
      [-72, 123, 27, 26],
      [-58, 122, 31, 30],
      [-41, 120, 30, 29],
      [-25, 116, 31, 30],
      [-5, 115, 33, 32],
      [16, 117, 35, 33],
      [34, 119, 37, 31],
      [49, 119, 37, 29],
      [62, 119, 32, 25],
      [73, 120, 22, 19],
      [79, 123, 8, 9]
    ];
    sweep(body.map(([x, y, h, w]) => [x, y, 0, h, w, 1]), bay, 18);
    for (const s of [-1, 1]) {
      sweep([[-78, 129, 14 * s, 9, 10], [-64, 130, 15 * s, 20, 14], [-53, 124, 16 * s, 19, 14], [-42, 116, 15 * s, 13, 9]], bay, 10);
      sweep([[39, 143, s * 12, 10, 9], [47, 129, s * 16, 17, 13], [56, 110, s * 15, 15, 12], [54, 99, s * 16, 8, 8]], bay, 10);
    }
    const metal = heavy ? 13093060 : brass, welt = heavy ? 10331572 : guard ? 6889764 : 16173937;
    function boss(x, y, z, r, col, teeth = 8) {
      const s = Math.sign(z), m = vertex(x, y, z + s * 1.7, col, 1.42), n = teeth * 2;
      for (let j = 0; j < n; j++) {
        const a = tau * j / n, w = r * (j % 2 ? 0.72 : 1);
        const k = vertex(x + w * Math.cos(a), y + w * Math.sin(a), z, col, j % 2 ? 0.6 : 1.2);
        const l = j === n - 1 ? m + 1 : k + 1;
        if (s > 0) idx.push(m, k, l);
        else idx.push(m, l, k);
      }
    }
    for (const s of [-1, 1]) {
      const breast = [
        [25, 126, 33 * s],
        [40, 120, 31 * s],
        [53, 115, 29.5 * s],
        [61, 114, 27 * s],
        [71, 116, 21.4 * s],
        [78.3, 118, 12 * s],
        [80.16, 118, 0]
      ];
      tube(breast, 2.84, leather, 7);
      tube(breast.map(([x, y, z]) => [x + 0.4, y - 0.94, z + 1.94 * s]), 0.72, welt, 4);
      tube([[55, 115, 29 * s], [50, 129, 29 * s], [40, 144, 22 * s], [29, 152, 12 * s]], 2.12, leather);
      boss(55, 115, 31.6 * s, 5.6, metal);
      boss(55, 115, 32.6 * s, 3.45, guard ? 8923172 : edge);
      for (const [x, y, z] of [[39, 121, 33.4], [48, 117, 32.4], [65, 115, 27.1]]) boss(x, y, z * s, 1.6, metal, 5);
      const strap = [[-34, 151, 9 * s], [-51, 152, 11 * s], [-68, 145.5, 16 * s], [-79, 136, 17 * s], [-84, 129, 12 * s], [-86, 127, 4 * s]];
      tube(strap, 2.36, leather);
      tube([[-51, 135, 30 * s], [-65, 131, 30 * s], [-76, 129, 25 * s], [-82, 128, 19 * s], [-86, 129, 13 * s]], 2.06, leather);
      tube([[-53, 151.7, 12 * s], [-61, 144, 23 * s], [-65, 131, 30 * s]], 1.81, leather);
      boss(-65, 131, 31.6 * s, 3.6, metal);
      tube([[-59, 132, 31 * s], [-56, 132.5, 31.6 * s]], 2.33, metal, 5);
    }
    tube([[70, 102, 0], [77, 108, 0], [80, 117, 0], [79, 126, 0], [76, 131, 0]], 2.35, leather, 7);
    oval(79, 118, 0, 3.3, 7.8, 7.8, leather, 12);
    oval(81, 118, 0, 2.6, 6.29, 6.29, metal, 12);
    oval(83, 118, 0, 1.85, 4.28, 4.28, guard ? 8462374 : edge, 12);
    oval(84.4, 118, 0, 1.36, 2.32, 2.32, metal, 8);
    const girth = [];
    for (let i = 0; i <= 16; i++) {
      const a = tau * i / 16;
      girth.push([18, 117 + 35.4 * Math.cos(a), 33.2 * Math.sin(a)]);
    }
    tube(girth, 3.25, leather, 8);
    const hem = heavy ? [[-57, 119], [-56, 111], [-53, 106], [-48, 103], [-40, 102], [-28, 104], [-10, 106], [9, 104], [24, 105], [30, 109], [33, 117]] : guard ? [[-54, 100], [-51, 99], [-37, 100], [-21, 102], [-10, 107], [6, 105], [23, 102], [30, 104], [32, 116]] : [[-60, 94], [-49, 99], [-33, 104], [-21, 105], [-9, 108], [10, 105], [21, 103], [31, 110], [32, 119]];
    const saddleTop = (x) => 150.5 + Math.max(0, x) * 0.21 + Math.max(0, -29 - x) * 0.132;
    function drape(x, y, s, offset = 0) {
      const h = saddleTop(x), w = 33 + 1.2 * Math.cos((x + 8) * 0.054);
      const t = Math.max(0, y - 116) / (h - 116);
      return [x, y, s * (offset + (w + 0.48 * Math.sin(x * 0.34)) * Math.sqrt(Math.max(0, 1 - t * t)))];
    }
    for (const s of [-1, 1]) {
      const trimRows = [0, 2, 5.6, 7.6, 8.6];
      const layers = [leather, trim, pad, welt, pad, pad, pad, pad, pad, pad];
      const apron = (i, j) => {
        const [x, y] = hem[i], h = saddleTop(x);
        return drape(x, j < 5 ? y + trimRows[j] : mix(y + 8.6, h, [0.26, 0.53, 0.74, 0.9, 0.978, 1][j - 5]), s);
      };
      for (let j = 0; j < layers.length; j++) {
        for (let i = 0; i < hem.length; i++) {
          const col = layers[j], luminance = (j === 0 ? 0.75 : 1) * (0.93 + 0.12 * Math.cos(i * 2.5));
          const k = vertex(...apron(i, j), col, luminance);
          vertex(...apron(i, j + 1), col, luminance);
          if (!i) continue;
          if (s > 0) idx.push(k - 2, k, k + 1, k - 2, k + 1, k - 1);
          else idx.push(k - 2, k + 1, k, k - 2, k - 1, k + 1);
        }
      }
      for (const i of [0, hem.length - 1]) {
        const [x, y] = hem[i], dir = i ? -1 : 1;
        tube([drape(x, y, s), drape(x, 129, s), drape(x, 141, s), drape(x, 149, s), drape(x, saddleTop(x), s)], 1.3, leather, 5);
        tube([
          drape(x + 2 * dir, y + 3, s, 0.5),
          drape(x + 2 * dir, 129, s, 0.6),
          drape(x + 2 * dir, 141, s, 0.55),
          drape(x + 2 * dir, 149, s, 0.55)
        ], 1.23, trim, 5);
      }
      const X = heavy ? -41 : guard ? -39 : -43, Y = heavy ? 119 : guard ? 119 : 118;
      const badge = (a, b, d = 0.95) => drape(X + a, Y + b, s, d);
      if (heavy) {
        boss(...badge(0, -1), 5.65, metal, 13);
        for (const f of [-1, 0, 1]) sweep([[...badge(0, 2), 1.87], [...badge(f * 2, 6), 1.56], [...badge(f * 4, 8 - Math.abs(f)), 0.86], [...badge(f * 5, 11 - Math.abs(f) * 2), 0.25]], brass, 4);
      } else if (guard) {
        boss(...badge(0, 0), 10.65, leather, 8);
        boss(...badge(0, 0, 1.72), 7.42, 16770200, 8);
        boss(...badge(0, 0, 2.46), 4.1, 9250598, 8);
      } else {
        const horn = [[-9, 1], [-3, 0], [3, 0], [5, -3], [3, -5], [-1, -5], [-4, -3], [-4, 1], [-1, 4], [4, 4], [9, 0]];
        sweep(horn.map(([x, y], j) => [...badge(x, y), j === 10 ? 3.8 : 1.36]), metal, 5);
        tube([badge(-8, 0), badge(-2, 8), badge(7, 2)], 0.76, trim, 4);
      }
      sweep([[-6, 154, 17 * s, 21, 4], [-8, 142, 26 * s, 19, 5], [-11, 131, 32 * s, 18, 4], [-9, 120, 34 * s, 11, 2], [-8, 117, 34 * s, 5, 1.3]], leather, 8);
      tube([[-28, 148, 24 * s], [-30, 142, 27 * s], [-30, 134, 31 * s], [-25, 125, 34 * s], [-19, 121, 35 * s]], 1.8, heavy ? 9273446 : 11571564, 6);
      tube([[-26, 151, 22 * s], [-28, 143, 29 * s], [-27, 133, 33.7 * s], [-23, 126, 35.7 * s], [-15, 121, 35.5 * s]], 1.09, edge, 5);
      sweep([
        [-28, 148, 23 * s, 6, 2],
        [-32, 142, 28 * s, 8.2, 3.5],
        [-34, 133, 33 * s, 8.2, 4.4],
        [-34, 130, 34 * s, 6.6, 3.45],
        [-34, 129, 34 * s, 3, 1.82]
      ], 4335138, 8);
      sweep([
        [-29, 148, 24.5 * s, 7.15, 3.3],
        [-32, 141, 31 * s, 9, 4.4],
        [-34, 136, 34 * s, 7.8, 4.15],
        [-34, 134, 35 * s, 3.7, 3.5]
      ], 6766893, 8);
      tube([[-41, 137, 35 * s], [-37, 135, 38 * s], [-34, 134, 38.4 * s], [-29, 136, 37 * s], [-25, 140, 33 * s]], 0.63, 11039048, 5);
      tube([[-34, 142, 35 * s], [-34, 136, 38 * s], [-34, 131, 38 * s]], 1.63, leather, 5);
      tube([[-36, 132, 39 * s], [-36, 135, 39 * s], [-32, 135, 39 * s], [-32, 132, 39 * s], [-36, 132, 39 * s]], 0.67, metal, 4);
      boss(-34, 137.8, 39.2 * s, 1.15, metal, 5);
      sweep([[36, 122, 32 * s, 2.3, 2.6], [31, 134, 33 * s, 5, 4], [23, 146, 26 * s, 6, 5], [19, 151, 20 * s, 5.6, 5]], leather, 8);
      sweep([[32, 135, 34 * s, 5, 4.2], [26, 144, 31 * s, 7.2, 5], [21, 150, 23 * s, 7, 5.7]], pad, 8);
      tube([[24, 141, 36 * s], [31, 136, 37 * s], [35, 134, 35 * s]], 1.25, trim, 5);
      boss(28, 141, 36 * s, 2.34, metal);
    }
    oval(-5, 150, 0, 33, 6.9, 22, leather, 12);
    for (const x of [-30, 21]) oval(x, 155, 0, 5.5, 6, 19, edge);
    const roll = guard ? 3621990 : heavy ? 6645880 : 7234648;
    tube([[-43, 154, -29], [-43, 157, 0], [-43, 154, 29]], 8.7, roll, 12);
    for (const s of [-1, 1]) {
      tube([[-43, 155.66, s * 13], [-43, 155.24, s * 17]], 9.42, leather, 12);
      tube([[-43, 154.42, s * 25], [-43, 154.15, s * 27.5]], 9.3, edge, 12);
      tube([[-42, 163.7, s * 15], [-33, 160, s * 18], [-30, 152, s * 21], [-31, 144, s * 26]], 1.86, leather, 5);
      tube([[-46, 164, s * 15], [-42, 164.7, s * 15]], 1.9, brass, 5);
      const spiral = [];
      for (let j = 0; j <= 17; j++) {
        const a = j * 0.65, r = 7.3 - j * 0.34;
        spiral.push([-43 + r * Math.cos(a), 154 + r * Math.sin(a), s * (29.45 + 0.08 * r * Math.sin(a))]);
      }
      tube(spiral, 0.79, 3484970, 4);
    }
    bone("crest");
    sweep([
      [39, 126, 0, 21, 20],
      [54, 139, 0, 28, 23],
      [65, 151, 0, 26, 21],
      [72, 164, 0, 21, 17],
      [78, 177, 0, 17, 13],
      [87, 188, 0, 14.4, 10.7],
      [98, 190, 0, 10, 10]
    ], bay, 14);
    sweep([[33, 152, 0, 3, 5], [45, 166, 0, 5, 6], [58, 183, 0, 5, 5], [73, 196, 0, 5, 5], [92, 200, 0, 3, 4]], hair, 9);
    for (let j = 0; j < 13; j++) {
      const f = j / 12, x = 35 + 54 * f, y = 155 + 46 * Math.sin(f * 1.52);
      sweep([[x + 4, y - 2, 0, 2, 3], [x + 2, y, 3.8, 3.5, 4], [x - 5, y - 5, 8, 3.65, 2.8], [x - 10 - j % 4, y - 11 - j % 3, 10, 1, 0.4]], hair, 6);
    }
    bone("head");
    sweep([
      [87, 186, 0, 7, 8],
      [95, 185, 0, 15.5, 11.5],
      [102, 184, 0, 16, 12],
      [111, 180, 0, 13.1, 10.5],
      [118, 173, 0, 10, 8.7],
      [127, 163, 0, 8, 7.4],
      [133, 158, 0, 7.7, 8.1],
      [137, 155, 0, 5.4, 6]
    ], bay, 14);
    oval(101, 177, 0, 14.7, 13.4, 12.6, bay, 12);
    sweep([[124, 157, 0, 5.8, 7], [131, 154, 0, 7.1, 8.7], [137, 153, 0, 5.5, 8.8], [140, 154, 0, 3.2, 7]], lip, 12);
    sweep([[116, 161, 0, 4.3, 6], [124, 152, 0, 4.7, 6.5], [132, 147, 0, 3.6, 6.3], [135, 147, 0, 2, 5]], lip, 9);
    for (const s of [-1, 1]) {
      const z = s * 7;
      sweep([[93, 196, z, 4, 3.2], [93, 203, z * 1.25, 4.3, 3.3], [95, 209, z * 1.49, 2.75, 2.35], [97, 214, z * 1.57, 0.38, 0.5]], point, 8);
      sweep([[96, 201, z * 1.22, 1.24, 1.95], [96.5, 205, z * 1.33, 1.39, 1.8], [97.15, 211, z * 1.49, 0.3, 0.31]], 7491916, 6);
      oval(111, 184, s * 9.2, 4.8, 3.93, 2.72, point);
      oval(112, 184, s * 11.1, 2.85, 2.2, 1.69, 1314574);
      jewel(113, 184.55, s * 12.6, 0.71, 16775382);
      tube([[107, 186, s * 11.1], [110, 188, s * 11.7], [114, 187, s * 11.1], [116, 185, s * 10.1]], 0.87, bay);
      oval(134.6, 156, s * 8, 2.96, 2.23, 0.95, 2366496);
      tube([[127, 150, s * 7.1], [130, 149, s * 7.7], [136, 149.7, s * 7.1]], 0.72, 2365978);
      tube([[91, 198, 0], [92, 198, 8 * s], [98, 184, s * 13], [100, 176, s * 13.2], [105, 164, s * 8.6], [111, 162, 0]], 1.72, leather);
      tube([[97, 190, s * 12], [102, 178, s * 14.2], [114, 165, s * 10.5], [127, 151, s * 9.35]], 1.62, leather);
      tube([[103, 178, s * 15.34], [114, 165, s * 11.8], [124, 154, s * 10.6]], 0.61, welt, 4);
      tube([[96, 190, s * 12.85], [103, 193, s * 11], [110, 196, 0]], 2.1, leather);
      tube([[96, 191, s * 13.7], [103, 194, s * 12], [111, 197, 0]], 0.83, metal, 5);
      tube([[122, 153, 0], [121, 156, s * 7.3], [125, 162, s * 9.25], [131, 167, 0]], 1.92, leather);
      tube([[122, 157, s * 9.2], [126, 162, s * 10.7], [132, 167, 0]], 0.89, metal, 5);
      boss(98, 189, s * 14.3, 4.3, metal);
      boss(98, 189, s * 15.43, 2.75, guard ? 9445920 : pad);
      boss(103, 177, s * 15.8, 2.14, metal, 6);
      boss(125, 162, s * 11.4, 2.1, metal, 6);
      if (guard) {
        tube([[98, 189, s * 14.3], [95, 185, s * 14.3], [94, 179, s * 13.7]], 0.92, brass, 4);
        sweep([[94, 182, s * 14, 1], [93, 177, s * 14, 2.95], [92, 175, s * 14, 3.2]], 10823205, 6);
      }
      const ring = [];
      for (let k = 0; k <= 10; k++) ring.push([126 + 3.6 * Math.cos(tau * k / 10), 151 + 3.6 * Math.sin(tau * k / 10), s * 10]);
      tube(ring, 0.86, brass, 5);
    }
    sweep([[92, 198, 0, 3.4, 5.4], [101, 201, 0, 3.15, 4.4], [112, 195, 2, 1.65, 2.2], [116, 191, 2, 0.22, 0.4]], hair);
    if (!heavy) tube([[115, 191, 0], [123, 182, 0], [130, 172, 0]], 1.38, 15655884);
    bone("tail");
    for (let j = 0; j < 7; j++) {
      const side = (j - 3) * 1.85;
      sweep([
        [-77, 141, side * 0.34, 4, 2.4],
        [-89, 136, side, 6.7, 2.9],
        [-96, 116, side * 1.4, 8, 3.1],
        [-99 + 2 * (j % 3), 92, side * 1.4, 7, 3.4],
        [-104 + j % 4, 65, side * 1.7, 6.8, 2.9],
        [-110 + 2 * j, 48 + j % 4 * 3, side * 1.58, 4, 2],
        [-115 + j * 2, 37 + j * 5 % 14, side * 1.23, 0.44, 0.34]
      ], hair, 7);
    }
    for (const end of ["fore", "hind"]) for (const side of [-1, 1]) {
      const fore = end === "fore", key = end + side;
      bone(key + "Upper");
      const muscle = fore ? [
        [0, 12, 0, 7, 7],
        [2, -1, 0, 14, 12],
        [3, -13, 0, 13, 11.8],
        [0, -26, 0, 10, 8.8],
        [-1, -41, 0, 6.1, 5.7],
        [0, -53, 0, 4.5, 4.1]
      ] : [[-6, 13, 0, 9, 8], [-3, 2, 0, 19, 13], [3, -13, 0, 20, 13], [7, -24, 0, 14.9, 9.4], [2, -39, 0, 9, 7], [-2, -56, 0, 5.9, 5.55]];
      sweep(muscle, bay, 11);
      bone(key + "Lower");
      oval(fore ? 0 : -2, 0, 0, 6.4, 7.55, 5.3, point, 9);
      const socks = heavy ? 14211284 : point;
      sweep([
        [0, -2, 0, 5, 4.65],
        [0.3, -9, 0, 4.1, 3.9],
        [0, -22, 0, 3.4, 3.5],
        [0, -34, 0, 4, 3.68],
        [0, -39, 0, 4.85, 4.43]
      ], socks, 9);
      bone(key + "Foot");
      sweep([[-4, 18, 0, 4.95, 4.8], [-4.8, 15, 0, 5.9, 5.37], [-2, 10, 0, 5.1, 4.8], [0, 6.6, 0, 5.55, 5.2]], socks, 9);
      sweep([[-0.7, 8.1, 0, 5.87, 5.5], [0.5, 5.8, 0, 6.6, 6.1], [1, 1.3, 0, 7.8, 6.35]], hoof, 10);
      sweep([[1.2, 1.7, 0, 7.67, 6.4], [1.2, 0, 0, 7.96, 6.46]], iron, 10);
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        bone("rein" + s + ":" + i);
        tube([[0, 0, 0], [0, -1, 0]], 1.02, leather, 5);
      }
    }
    last.end = pos.length;
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geometry.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    geometry.setIndex(idx);
    geometry.computeVertexNormals();
    return { geometry, parts };
  }
  function build(T, style) {
    var _a;
    const coat = (_a = style.coat) != null ? _a : style.kind === "light_cavalry" ? "chestnut" : style.kind === "heavy_cavalry" ? "black" : "grey";
    const key = style.kind + ":" + coat;
    if (!cache.has(key)) cache.set(key, sculpt(T, { ...style, coat }));
    const shape = cache.get(key), geom = shape.geometry.clone();
    for (const attr of [geom.attributes.position, geom.attributes.normal]) attr.setUsage(T.DynamicDrawUsage);
    geom.boundingSphere = new T.Sphere(new T.Vector3(50, 125, 0), 270);
    const model = new T.Group();
    const mesh = new T.Mesh(geom, new T.MeshPhongMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      shininess: 14,
      specular: 1512725
    }));
    mesh.name = "mount";
    mesh.castShadow = mesh.receiveShadow = true;
    const rider = GloryRider.build(T, style);
    const dust = dustCloud(T);
    model.add(mesh, rider, dust);
    model.userData = { mesh, rider, dust, style, feet: [], shape };
    return model;
  }
  const frame = (angle, x, y, z = 0, px = 0, py = 0, k = 1) => {
    const c = Math.cos(angle), s = Math.sin(angle);
    return { x: x - c * px + s * py, y: y - c * py - s * px, z, c, s, k, angle };
  };
  function at(m, x, y, z = 0) {
    return [m.x + m.c * x - m.s * y, m.y + m.s * x + m.c * y, m.z + z];
  }
  function pivot(m, x, y, a) {
    const [X, Y] = at(m, x, y);
    return frame(m.angle + a, X, Y, 0, x, y);
  }
  const stride = 295, stance = 0.31;
  function hoofClock(phase, fore, side) {
    const cycle = phase / tau - (fore ? 0.415 : 0) - (side > 0 ? 0.165 : 0);
    return cycle - Math.floor(cycle);
  }
  const ramp = (t, a, b) => {
    const v = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return v * v * (3 - 2 * v);
  };
  const landing = (first) => first ? -0.089 : -0.051;
  function dustCloud(T) {
    const geo = new T.BufferGeometry(), centres = [], corners = [], indices = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) {
      const k = centres.length / 3;
      indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        centres.push(i, j, 0);
        corners.push(x, y);
      }
    }
    geo.setIndex(indices);
    geo.setAttribute("position", new T.Float32BufferAttribute(centres, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(corners, 2));
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { strength: { value: 1 }, marching: { value: false }, marks: { value: Array.from({ length: 4 }, () => new T.Vector4()) } },
      vertexShader: `
        uniform vec4 marks[4];
        uniform float strength;
        uniform bool marching;
        varying vec2 disc;
        varying float opacity;
        void main(){
          vec4 m=marks[int(position.x)];
          float j=position.y,a=j*2.4+position.x;
          float t=clamp((m.w-j*.009)*2.12,0.,1.);
          bool grit=j>5.5;
          float travel=t*(1.8-t);
          float radius=grit?1.45:(5.+21.*travel)*(1.+.22*cos(a));
          float height=grit?95.*t*(1.-t):travel*(9.+13.*abs(sin(a)));
          float drift=travel*(m.x<0.?-52.:10.);
          float scatter=marching?12.:23.;
          if(marching){radius*=.6;height*=.38;drift*=.48;}
          vec3 center=m.xyz+vec3(drift+scatter*cos(a)*travel,height,scatter*sin(a)*travel);
          vec4 v=modelViewMatrix*vec4(center,1.);
          v.xy+=uv*vec2(1.,grit?1.:.76)*radius*length(modelViewMatrix[0].xyz);
          gl_Position=projectionMatrix*v;
          opacity=strength*(grit ? .85 : .33)*smoothstep(0.,.14,t)*(1.-t)*(1.-t);
          disc=uv;
        }`,
      fragmentShader: `
        varying vec2 disc;
        varying float opacity;
        void main(){
          float r=max(0.,1.-dot(disc,disc));
          gl_FragColor=vec4(vec3(.76,.62,.42),opacity*r*r);
        }`
    });
    const dust = new T.Mesh(geo, mat);
    dust.name = "hoof-dust";
    dust.visible = false;
    dust.frustumCulled = false;
    return dust;
  }
  function dustPose(dust, a, phase, w, charge) {
    const { marks, strength, marching } = dust.material.uniforms;
    marching.value = !a && !charge;
    if (!a && w > 0.1) {
      dust.visible = true;
      strength.value = (charge ? 0.73 : 0.34) * w * w;
      for (const [i, mark] of marks.value.entries()) {
        const fore = i < 2, side = i % 2 ? 1 : -1;
        if (fore && !charge) {
          mark.w = 0;
          continue;
        }
        const elapsed = hoofClock(phase, fore, side) - stance;
        const x = fore ? 54 + 8 * side : -65 + 7 * side;
        mark.set(x - w * stride * (stance * 0.5 + elapsed), 2, side * (fore ? 15 : 16), elapsed * 1.12);
      }
      return;
    }
    strength.value = 1;
    dust.visible = !!a && !a.guard && a.beat > landing(true) && a.beat < 0.5;
    if (!dust.visible) return;
    for (const [i, mark] of marks.value.entries()) {
      const fore = i < 2, side = i % 2 ? 1 : -1;
      const x = fore ? 54 + 6 * side + a.reach : side > 0 ? -57 : -55;
      mark.set(x, 2, side * (fore ? 15 : 16), a.beat - landing(side === a.leadLeg));
    }
  }
  function combatStep(a, fore, side) {
    const { beat: t, reach, guard } = a, first = side === a.leadLeg;
    const advance = fore || !guard ? reach : 0;
    const plant = landing(first);
    let returnPhase = 0, returnLift = 0;
    if (guard) {
      const back = first ? 0.56 : 0.796;
      returnPhase = ramp(t, back, back + 0.226);
      returnLift = fore ? Math.sin(Math.PI * returnPhase) : 0;
    } else {
      const back = first === fore ? 0.155 : 0.305;
      for (const start of [back, back + 0.3]) {
        const u = ramp(t, start, start + 0.144);
        returnPhase += u * 0.5;
        returnLift += Math.sin(Math.PI * u);
      }
    }
    let x, y, curl;
    if (fore) {
      const lift = ramp(t, first ? -0.48 : -0.447, first ? -0.287 : -0.246);
      const forward = ramp(t, first ? -0.276 : -0.222, plant);
      const bent = lift * (1 - forward);
      const paw = Math.sin((t + 0.31) * 19 + (first ? 0 : 1.5));
      x = advance * forward + bent * ((first ? 33 : 9) + 10 * paw);
      y = bent * ((guard ? 83 : 105) + (first ? 10 : -10) + 5 * paw) + 16 * Math.sin(Math.PI * forward);
      curl = -bent * (1.09 - 0.21 * paw);
    } else {
      const gather = side === 1 && !guard ? ramp(t, -0.578, -0.451) : 0;
      const move = ramp(t, plant + 1e-3, first ? 0.075 : 0.143);
      x = mix(18 * gather, advance, move);
      y = guard ? 0 : 25 * Math.sin(Math.PI * move) + 8 * Math.sin(Math.PI * gather);
      curl = -0.023 * y;
    }
    return { x: x - advance * returnPhase, y: y + returnLift * (fore ? 19 : 14), curl: curl - 0.31 * returnLift };
  }
  function collapse(hit) {
    const { kind, t, side, lane, dx, dz, seed } = hit;
    const blast = kind === "shell", fire = kind === "fire", cut = kind === "blade", weak = kind === "attrition";
    const early = blast || cut;
    const lag = fire ? 0.135 : weak ? 0.072 : early ? -0.044 : 0;
    const f = ramp(t, 0.08 + lag, 0.418 + lag), hind = ramp(t, 0.218 + lag, 0.54 + lag);
    const roll = ramp(t, 0.28 + lag, 0.654 + lag);
    const start = fire ? 0.23 : weak ? 0.27 : early ? 0.041 : 0.109;
    const leap = ramp(t, 0, start) * (1 - ramp(t, start, start + 0.182));
    const rise = (weak ? -0.084 : fire ? 0.46 : blast ? 0.135 : cut ? 0.042 : 0.24) * leap * (0.86 + 0.24 * seed);
    const slide = ramp(t, 0, 0.66 + lag);
    const air = blast ? Math.sin(Math.PI * ramp(t, 0, 0.35)) * 28 : 0;
    const rock = Math.sin(Math.PI * ramp(t, 0.654 + lag, 0.748 + lag));
    const impulse = blast ? 55 : weak ? 0 : cut ? 28 : 17;
    const wrap = side * ((1.49 + 0.08 * seed) * roll - 0.088 * rock);
    return {
      ...hit,
      front: f,
      hind,
      roll,
      wrap,
      air,
      rock,
      leap,
      rise,
      skidX: (dx * impulse + (cut ? 21 : 12) * seed) * slide,
      skidZ: (dz * impulse * 0.57 + lane * 41 + side * 8) * slide,
      tip: rise - 0.263 * (f - hind) + 0.046 * rock,
      drop: 48 * (f + hind) * 0.5 + 4 * rise,
      neck: (weak ? -0.76 : 0.164) * leap - 1.106 * ramp(t, 0.21 + lag, 0.602 + lag),
      cast: ramp(t, start, start + 0.367),
      release: start + 0.024,
      back: cut || blast && (dx > 0.16 || seed > 0.78) ? -1 : 1
    };
  }
  function topple(mesh, loss, xyz, last, body) {
    const { wrap, air, skidX, skidZ, rock, roll, floor } = loss;
    const c = Math.cos(wrap), s = Math.sin(wrap);
    const [x, y] = at(body, 0, 117);
    let low = Infinity;
    for (let j = 1; j < last; j += 3) low = Math.min(low, c * xyz[j] - s * xyz[j + 1]);
    mesh.rotation.x = wrap;
    mesh.position.set(skidX, air + 3 * rock + floor(x + skidX, skidZ) * roll - low, skidZ - s * y);
  }
  function pose(model, p) {
    var _a, _b, _c, _d, _e, _f;
    const { mesh, rider, shape, feet } = model.userData;
    const source = shape.geometry.attributes, attr = mesh.geometry.attributes;
    const pos = source.position.array, xyz = attr.position.array, ns = source.normal.array, nor = attr.normal.array;
    function set(name, m) {
      const { first, end } = shape.parts[name], { x, y, z, c, s, k } = m;
      const a2 = m.dz || 0, d = Math.sqrt(1 - a2 * a2);
      for (let i = first; i < end; i += 3) {
        const u = pos[i], v = pos[i + 1] * k * d + pos[i + 2] * a2;
        xyz[i] = x + c * u - s * v;
        xyz[i + 1] = y + s * u + c * v;
        xyz[i + 2] = z + pos[i + 2] * d - pos[i + 1] * k * a2;
        const X = ns[i], Y = ns[i + 1] / k * d + ns[i + 2] * a2;
        nor[i] = c * X - s * Y;
        nor[i + 1] = s * X + c * Y;
        nor[i + 2] = ns[i + 2] * d - ns[i + 1] * a2 / k;
      }
    }
    const loss = p.loss ? collapse(p.loss) : null;
    const { phase, ready, salute = 0 } = p;
    const w = p.speed * (1 - ((loss == null ? void 0 : loss.front) || 0)), rear = p.rear * (1 - ((loss == null ? void 0 : loss.front) || 0));
    const a = p.runningAttack ? null : p.attack;
    const trot = p.sortie ? ramp(w, 0.03, 0.28) * (1 - ramp(w, 0.61, 0.92)) : 0;
    if (loss) model.userData.dust.visible = false;
    else dustPose(model.userData.dust, a, phase, w, p.runningAttack);
    const { check = 0, brace = (_a = p.brace) != null ? _a : 0, surge = 0, kick = (_c = (_b = p.attack) == null ? void 0 : _b.kick) != null ? _c : 0 } = a || {};
    const drive = a ? (a.heavy ? 1.08 : a.guard ? 0.37 : 1) * (a.thrust - ramp(a.beat, 0.055, 0.28)) : 0;
    const backstep = a && !a.guard && a.beat > 0.15 && a.beat < 0.75 ? Math.sin(tau * (a.beat - 0.15) / 0.6) : 0;
    const diagonal = Math.sin((p.passage || 0) * Math.PI * 3);
    const collected = diagonal * diagonal;
    const lift = w * ramp(Math.cos(phase - 0.945 * tau), -0.52, 1);
    const push = w * ramp(Math.cos(phase - 0.4 * tau), -0.33, 1);
    const bow = -w * Math.cos(phase - 0.12 * tau);
    const rock = -0.091 * bow - 8e-3 * w * Math.cos(2 * phase - 0.6 * tau);
    const pitch = ((loss == null ? void 0 : loss.tip) || 0) + ((a == null ? void 0 : a.guard) ? 0.42 : (a == null ? void 0 : a.heavy) ? 0.48 : 0.55) * rear + rock + 0.05 * brace - 0.078 * check + 0.031 * kick + 0.024 * backstep + 0.019 * collected;
    const bounce = 8 * lift - 2.3 * push + w * (-2.4 - 4 * Math.sin(phase) ** 2 + 1.3 * Math.cos(2 * phase - 0.98 * tau)) - 9 * brace - 6.4 * check + 2 * backstep * backstep + 2.7 * collected;
    const body = frame(pitch, -56 + surge - 6 * brace - 6 * rear - 3 * kick, 117 + bounce - 7 * rear - ((loss == null ? void 0 : loss.drop) || 0), 0, -56, 117);
    const neck = pivot(body, 48, 132, ((loss == null ? void 0 : loss.neck) || 0) - 0.136 * w - 0.049 * push + 0.061 * lift + 0.035 * ready - 0.29 * rear - 0.115 * brace - 0.15 * drive + 0.045 * check + 0.12 * kick + 0.094 * salute + 0.056 * collected);
    const head = pivot(neck, 96, 187, -0.21 * ((loss == null ? void 0 : loss.hind) || 0) - 0.077 * ready + 0.074 * w * Math.sin(phase + 0.29) - 0.18 * rear - 0.14 * brace + 0.146 * drive - 0.128 * check - 0.061 * kick - 0.18 * salute - 0.123 * collected);
    set("body", body);
    set("crest", neck);
    set("head", head);
    const swish = a ? -0.43 * ramp(a.beat, -0.23, 0.04) * (1 - ramp(a.beat, 0.08, 0.44)) + 0.12 * backstep : 0;
    set("tail", pivot(body, -78, 140, -0.81 * ((loss == null ? void 0 : loss.front) || 0) - pitch - 0.68 * w - 0.101 * w * Math.sin(phase - 0.4) - 0.073 * ready + swish - 0.14 * rear - 0.23 * salute));
    feet.length = 0;
    const bank = Math.tan(model.rotation.x), level = Math.sin(model.rotation.x);
    for (const fore of [true, false]) for (const side of [-1, 1]) {
      const key = (fore ? "fore" : "hind") + side;
      const t = hoofClock(phase, fore, side), u = Math.max(0, (t - stance) / (1 - stance));
      const fold = Math.sin(Math.PI * u) ** 1.46;
      const v = u + (fore ? 0.27 : -0.235) * u * (1 - u);
      const advance = w * (stride * (stance * 0.5 - t + v * v * (3 - 2 * v)) + side * (fore ? 8 : 7));
      const z = side * (fore ? 15 : 16);
      const base = fore ? 54 : -65;
      const hoof = a ? combatStep(a, fore, side) : null;
      const paw = fore ? rear * salute * side : 0;
      let x = base + side * (fore ? 6 : -10) * (1 - w) + advance + ((_d = hoof == null ? void 0 : hoof.x) != null ? _d : fore ? rear * (24 + side * 12) + 19 * paw : 0);
      let y = w * fold * (fore ? 45 : 36) + ((_e = hoof == null ? void 0 : hoof.y) != null ? _e : fore ? rear * (92 + side * 8) + 14 * paw : 0);
      let curl = -(fore ? 1.04 : 0.77) * w * fold * (1.54 - 1.15 * u) + ((_f = hoof == null ? void 0 : hoof.curl) != null ? _f : fore ? -0.93 * rear - 0.32 * paw : 0);
      if (trot) {
        const beat = phase + ((fore ? side : -side) > 0 ? Math.PI : 0);
        const lift2 = Math.max(0, Math.sin(beat));
        x = mix(x, base + side * (fore ? 6 : -10) - 28 * Math.cos(beat), trot);
        y = mix(y, (fore ? 26 : 21) * lift2, trot);
        curl = mix(curl, -lift2 * (fore ? 0.72 : 0.51), trot);
      }
      if ((fore ? side : -side) * diagonal > 0) {
        x += (fore ? 16 : 10) * collected;
        y += (fore ? 39 : 24) * collected;
        curl -= (fore ? 0.93 : 0.48) * collected;
      }
      if (loss) {
        const bend2 = fore ? loss.front : loss.hind;
        const kick2 = Math.sin(Math.PI * bend2);
        x += kick2 * (fore ? 21 : -13) + 34 * (fore ? loss.rise : 0);
        y += kick2 * (fore ? 21 : 9) + 120 * (fore ? Math.max(0, loss.rise) : 0);
        x = mix(x, surge + (fore ? 19 + side * 9 : -44 + side * 12), bend2);
        y = mix(y, 5 + loss.roll * (fore ? 14 : 9), bend2);
        curl = mix(curl, fore ? -0.93 : 0.47, bend2);
      }
      const foot = frame(curl, x, y + z * bank, z);
      foot.dz = level;
      feet.push([x, y, z]);
      set(key + "Foot", foot);
      const [ex, ey] = at(foot, -4, 16);
      const swing = hoof ? hoof.x - surge : advance;
      const [ax, ay] = at(body, (fore ? 49 : -54) + swing * (hoof ? 0.31 : 0.275), fore ? 107 : 110);
      const dx = ex - ax, dy = ey - ay, dist = Math.max(1, Math.hypot(dx, dy));
      const thigh = fore ? 53 : 57, shin = fore ? 39 : 41;
      const stretch = Math.max(1, dist / (thigh + shin - 0.22));
      const along = ((thigh * thigh - shin * shin) * stretch * stretch + dist * dist) / (2 * dist);
      const bend = Math.sqrt(Math.max(1e-3, (thigh * stretch) ** 2 - along ** 2)) * (fore ? 1 : -1);
      const kx = ax + (dx * along - dy * bend) / dist, ky = ay + (dy * along + dx * bend) / dist;
      set(key + "Upper", frame(Math.atan2(kx - ax, ay - ky), ax, ay, z, 0, 0, thigh * stretch / (fore ? 53 : 56)));
      set(key + "Lower", frame(Math.atan2(ex - kx, ky - ey), kx, ky, z, 0, 0, shin * stretch / 39));
    }
    if (loss) topple(mesh, loss, xyz, shape.parts["rein-1:0"].first, body);
    else {
      mesh.position.set(0, 0, 0);
      mesh.rotation.x = 0;
    }
    const seat = at(body, -4, 155);
    rider.position.set(seat[0], seat[1] + 3.6 * lift + 1.35 * (w + bow), 1.3 * w * Math.sin(phase));
    rider.rotation.z = 0.2 * rear + 0.4 * rock + 0.068 * brace - 0.047 * check;
    const dismount = loss ? null : p.dismount;
    if (dismount) dismount.seat(rider);
    const hand = GloryRider.pose(rider, { ...p, dismount, loss, lift, drive: bow });
    rider.updateMatrix();
    const grip = hand.clone().applyMatrix4(rider.matrix);
    if (dismount) dismount.reins(grip);
    if (loss) {
      const release = ramp(loss.t, loss.release, loss.release + 0.125);
      const loose = at(neck, 46, 153);
      grip.x = mix(grip.x, loose[0], release);
      grip.y = mix(grip.y, loose[1], release);
      grip.z = mix(grip.z, 0, release);
    }
    for (const s of [-1, 1]) {
      const bit = at(head, 126, 151, s * 10), path = [bit];
      for (const t of [0.35, 0.71, 1]) {
        const sag = Math.sin(t * Math.PI) * (1 - 0.45 * ready - 0.28 * rear + 0.17 * drive - 0.35 * w + 0.15 * lift);
        path.push([mix(bit[0], grip.x, t), mix(bit[1], grip.y, t) - sag * 12, mix(bit[2], grip.z, t) + sag * s * 16]);
      }
      for (let i = 0; i < 3; i++) {
        const [x, y, z] = path[i], b = path[i + 1], dx = b[0] - x, dy = b[1] - y, dz = b[2] - z;
        const len = Math.hypot(dx, dy, dz) || 1;
        const transform = frame(Math.atan2(dx, -dy), x, y, z, 0, 0, len);
        transform.dz = dz / len;
        set("rein" + s + ":" + i, transform);
      }
    }
    attr.position.needsUpdate = attr.normal.needsUpdate = true;
  }
  return { build, pose, stride };
})();
