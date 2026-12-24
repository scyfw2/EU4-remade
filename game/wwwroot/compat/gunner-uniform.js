"use strict";
window.GloryUniform = (() => {
  const tau = 2 * Math.PI, cache = /* @__PURE__ */ new Map();
  const ivory = 16117724, leather = 3418154, sole = 1644832, oak = 8409140, steel = 11648707, brass = 15053908, gilt = 16768907, bronze = 9723945;
  const uniforms = [
    [12657968, 14850870, ivory, ivory, ivory],
    [2193206, 12001319, ivory, 14725937, 2253613],
    [1587293, 11937073, 2373972, ivory, 1389394],
    [1522526, 11809066, 13159386, 3681579, 1126217],
    [3432067, ivory, 14990212, ivory, ivory],
    [2440284, 12920371, 2308178, ivory, 2109771],
    [2704687, 11216162, ivory, ivory, 2374187],
    [13599803, 12201514, ivory, ivory, 13996609],
    [4809527, 13670943, ivory, 14657826, ivory]
  ];
  function partBuilder(T) {
    const xyz = [], rgb = [], indices = [], colors = /* @__PURE__ */ new Map();
    function vertex(x, y, z, col, k = 1) {
      if (!colors.has(col)) colors.set(col, new T.Color(col));
      const t = colors.get(col);
      rgb.push(t.r * k, t.g * k, t.b * k);
      xyz.push(x, y, z);
      return xyz.length / 3 - 1;
    }
    function finish() {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
      g.setIndex(indices);
      g.computeVertexNormals();
      const flat = g.toNonIndexed();
      const { position, normal, color } = flat.attributes;
      g.dispose();
      flat.dispose();
      xyz.length = rgb.length = indices.length = 0;
      return { xyz: position.array, n: normal.array, color: color.array };
    }
    function strip(a, b, wrap = false) {
      for (let i = 0; i < a.length - (wrap ? 0 : 1); i++) {
        const j = (i + 1) % a.length;
        indices.push(a[i], b[i], b[j], a[i], b[j], a[j]);
      }
    }
    return { xyz, rgb, indices, vertex, strip, finish };
  }
  function tailor(T, hide, polish) {
    const builder = partBuilder(T), { vertex, indices, strip } = builder;
    function loft(rows, col, n = 9, z = 0, caps = 3) {
      let last;
      for (const [y, r, w, x = 0, k = 1, tilt = 0, tone = col, rise = 0] of rows) {
        const ring = [];
        for (let i = 0; i < n; i++) {
          const a = tau * i / n, dx = Math.cos(a), dz = Math.sin(a);
          const shine = tone === hide || tone === polish ? 0.87 + 0.87 * Math.max(0, Math.cos(a - 0.59)) ** 12 : 1;
          const sheen = (1 + 0.085 * Math.cos(a * 2 - 0.8) + 0.038 * Math.sin(a * 3 + y * 0.13)) * shine;
          ring.push(vertex(x + r * dx, y + tilt * Math.sin(a + 0.73) + rise * dx, z + w * dz, tone, k * sheen));
        }
        if (last) strip(last, ring, true);
        else if (caps & 1) for (let i = 2; i < n; i++) indices.push(ring[0], ring[i - 1], ring[i]);
        last = ring;
      }
      if (caps & 2) for (let i = 2; i < n; i++) indices.push(last[0], last[i], last[i - 1]);
    }
    return { ...builder, loft };
  }
  const hands = /* @__PURE__ */ new Map();
  function hand(T, variant, officer) {
    const skin = variant === 8 ? 13338717 : officer ? ivory : 14719856;
    if (hands.has(skin)) return hands.get(skin);
    const { loft, finish } = tailor(T);
    loft([
      [-2.13, 0.94, 1.04, -0.17, 0.67],
      [-1.58, 1.52, 1.54, -0.26, 0.96],
      [0.49, 1.73, 1.62, -0.29, 1.05],
      [1.68, 1.53, 1.47, -0.18, 1.18],
      [2.24, 1.21, 1.31, 0, 0.71]
    ], skin, 7);
    for (let i = 0; i < 4; i++) {
      const y = -1.91 + i * 0.84, x = i === 0 ? 0.67 : 0.99;
      loft([[y, 0.59, 0.9, x, 0.69], [y + 0.31, 0.91, 1.34, x, 1.12], [y + 0.84, 0.68, 1.13, x, 0.89]], skin, 6, 0.23, 0);
    }
    loft([
      [-0.13, 0.43, 0.41, 1.23, 0.83],
      [0.42, 0.65, 0.64, 1.1, 1.16],
      [1.44, 0.81, 0.71, 0.35, 1.16],
      [1.78, 0.51, 0.38, -0.15, 0.88]
    ], skin, 6, 1.17);
    const mesh = finish();
    hands.set(skin, mesh);
    return mesh;
  }
  function mannequin(T, variant, officer = false, branch = "") {
    const key = branch + "/" + variant + "/" + Number(officer);
    if (cache.has(key)) return cache.get(key);
    const [coat, trim, trouser, belt, vest] = uniforms[variant];
    const oriental = variant === 8, french = variant === 5;
    const heavy = branch === "heavy_artillery", siege = branch === "siege_artillery", rockets = branch === "rocket";
    const pants = officer && variant !== 2 && variant !== 4 ? ivory : trouser;
    const hide = oriental ? 5121569 : officer ? 2696490 : 3354160;
    const polish = oriental ? 7877674 : officer ? 4537401 : 4798514;
    const lace = officer ? brass : trim;
    const braid = officer ? gilt : variant === 4 ? 10170405 : oriental ? brass : ivory;
    const facing = variant === 3 || variant === 6 ? coat : trim;
    const parts = { hand: hand(T, variant, officer) };
    const { vertex, indices, strip, loft, finish } = tailor(T, hide, polish);
    function save(name) {
      parts[name] = finish();
    }
    function stud(x, y, z, r, sign = 1) {
      const mid = vertex(x + 0.48 * r * sign, y, z, gilt, 1.36);
      const rim = [];
      for (let i = 0; i < 6; i++) {
        const a = tau * i / 6, c = Math.cos(a);
        rim.push(vertex(x, y + r * c, z + sign * r * Math.sin(a), brass, 0.86 + 0.47 * c));
      }
      for (let i = 0; i < 6; i++) indices.push(mid, rim[i], rim[(i + 1) % 6]);
    }
    function braidStrip(points, tone, face = 1) {
      let prev;
      for (let i = 0; i < points.length; i++) {
        const [x, y, z, w] = points[i];
        const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
        const dy = b[1] - a[1], dz = b[2] - a[2], k = w * face / Math.hypot(dy, dz);
        const row = [
          vertex(x, y + k * dz, z - k * dy, tone, 0.56),
          vertex(x + face * Math.min(w, 0.27), y, z, tone, 1.29),
          vertex(x, y - k * dz, z + k * dy, tone, 0.83)
        ];
        if (prev) strip(prev, row);
        prev = row;
      }
    }
    function chestCord(points, tone, height, face = 1) {
      braidStrip(points.map(([y, z, w]) => [surface(y, z, face) + height * face, y, z, w]), tone, face);
    }
    loft([
      [-3.77, 2.39, 3.24, -0.21, 0.63],
      [-2.52, 3.89, 5.57, -0.2, 0.91],
      [-0.88, 4.38, 6.08, -0.18, 0.93],
      [1.22, 4.36, 6.04, -0.13, 0.71]
    ], pants, 12, 0, 1);
    const tunic = [
      [0.33, 4.62, 6.03, -0.08, 0.74],
      [3.35, 4.48, 5.8, 0.03, 0.64],
      [4.53, 4.82, 6.18, 0.21, 1.13, 0.26],
      [5.55, 4.53, 6.05, 0.21, 0.77, -0.13],
      [9.6, 5.1, 6.98, 0.36, 0.94],
      [14.1, 5.74, 7.81, 0.48, 1.13],
      [17.25, 5.37, 8.2, 0.27, 1.02],
      [19.42, 4.66, 7.77, 0.05, 1.06],
      [20.86, 3.69, 6.22, 0.03, 0.97],
      [21.6, 3.23, 4.06, 0.1, 0.69]
    ];
    loft(tunic, coat, 16);
    function surface(y, z, f) {
      const i = tunic.findIndex((p) => p[0] >= y), a = tunic[i - 1], b = tunic[i];
      const u = (y - a[0]) / (b[0] - a[0]), v = (k) => a[k] + u * (b[k] - a[k]);
      return v(3) + f * v(1) * Math.sqrt(Math.max(0.03, 1 - (z / v(2)) ** 2));
    }
    function ribbon(path, f, col, lift) {
      let prev;
      for (const [y, c, w] of path) {
        const row = [];
        for (const p of [-1, -0.79, 0.79, 1]) {
          const z = c + w * p * f, edge = Math.abs(p) === 1;
          const x = surface(y, z, f) + f * (lift * (y <= 3 ? 0.12 : y > 21 ? 0.42 : 1) + (edge ? 0 : 0.17));
          row.push(vertex(x, y, z, col, edge ? 0.53 : p > 0 ? 0.94 : 1.1));
        }
        if (prev) strip(prev, row);
        prev = row;
      }
    }
    const plastron = [
      [3.36, 0, 1.34],
      [4.53, 0, 1.47],
      [5.55, 0, 1.57],
      [9.6, 0, 1.78],
      [14.1, 0, 2.12],
      [17.25, 0, 2.41],
      [19.42, 0, 2.68],
      [21, 0, 2.3]
    ];
    ribbon(plastron, 1, officer && variant === 4 ? 11807528 : vest, 0.32);
    for (const s of [-1, 1]) {
      chestCord(plastron.map(([y, , w]) => [y, s * w, officer ? 0.26 : 0.19]), officer ? brass : trim, 0.5);
      if (oriental) for (let j = 0; j < 4; j++) {
        const y = 8.7 + 2.97 * j;
        chestCord([[y, 0, 0.22], [y - 0.1, 1.89 * s, 0.2], [y + 0.28, 3.24 * s, 0.16]], brass, 0.63);
        stud(surface(y + 0.3, s * 3.19, 1) + 0.63, y + 0.3, s * 3.19, 0.39);
      }
    }
    if (!oriental && !siege) for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const y = 5.94 + i * 3.09, z = side * (1.1 + i * 0.175);
        const x = surface(y, z, 1);
        if (officer || variant === 0 || variant === 4) {
          const end = side * (2.45 + i * 0.39);
          chestCord([[y, z, 0.27], [y + 0.06, (z + end) / 2, 0.26], [y + 0.19, end, 0.2]], braid, 0.59);
        }
        stud(x + 0.72, y, z, 0.49);
      }
    }
    loft([
      [20.85, 3.54, 4.03, 0.25, 0.71],
      [21.28, 3.68, 4.2, 0.23, 1.02],
      [23.17, 3.46, 3.87, 0.22, 1.09],
      [23.33, 3.5, 3.93, 0.24, 0.84, 0, lace],
      [23.7, 3.41, 3.74, 0.2, 1.22, 0, lace]
    ], trim, 12, 0, 2);
    loft([
      [23.54, 3.31, 3.48, 0.16, 0.61],
      [24.11, 3.24, 3.47, 0.09, 0.97],
      [24.4, 3.18, 3.43, 0.06, 0.77]
    ], sole, 10, 0, 0);
    for (const s of [-1, 1]) {
      braidStrip([
        [3.95, 21.47, 0.28 * s, 0.26],
        [3.84, 22.16, 0.56 * s, 0.22],
        [3.43, 22.49, 2.03 * s, 0.21],
        [2.94, 22.54, 2.87 * s, 0.13]
      ], braid);
      stud(3.73, 22.28, 1.1 * s, 0.42);
      chestCord([
        [4.4, 2.05 * s, 0.13],
        [8.8, 3.24 * s, 0.15],
        [13.7, 4.41 * s, 0.17],
        [17.4, 5.26 * s, 0.19],
        [20.62, 4.73 * s, 0.17]
      ], officer ? trim : coat, 0.22, -1);
    }
    if (!oriental && !(officer && french)) for (const f of [1, -1]) {
      if (siege && f === 1) continue;
      const sides = officer || variant === 3 ? [-1] : [-1, 1];
      for (const s of sides) {
        const web2 = officer && variant !== 1 ? ivory : belt;
        const w = officer ? 0.97 : 1.09;
        const path = [
          [2.85, -3.94],
          [4.53, -3.32],
          [5.55, -2.94],
          [9.6, -1.03],
          [12.8, 0.63],
          [14.1, 1.33],
          [17.25, 3.13],
          [19.42, 4.35],
          [20.76, 4.79],
          [21.25, 4.13]
        ];
        ribbon(path.map(([y, z]) => [y, z * s, w]), f, web2, f < 0 ? 0.41 : s < 0 ? 0.7 : 0.98);
      }
    }
    if (officer && !siege) {
      for (const drop of [0, 1.22]) {
        chestCord([
          [20.44, 6.25, 0.29],
          [17.96, 6.12, 0.28],
          [15.32 - drop, 5.66, 0.27],
          [14.04 - drop, 4.79, 0.26],
          [13.79 - drop, 3.81, 0.25],
          [14.46 - drop * 0.74, 2.65, 0.24],
          [16.27, 1.77, 0.22]
        ], drop ? brass : gilt, 1.01);
        const y = 12.1 - drop, z = 4.84 - drop * 0.45;
        const x = surface(y, z, 1) + 1.17;
        braidStrip([[x, y, z, 0.17], [x + 0.22, y + 1.31, z, 0.19], [x + 0.25, y + 2.22, z, 0.21]], gilt);
        loft([[y - 0.64, 0.11, 0.13, x, 0.81], [y + 0.12, 0.36, 0.32, x, 1.19], [y + 0.44, 0.23, 0.21, x, 0.98]], brass, 5, z);
      }
    }
    const web = oriental ? 14789151 : officer ? 13737029 : belt;
    loft([
      [0.62, 4.79, 6.23, 0, 0.45],
      [1, 5.01, 6.4, 0, 0.89],
      [1.54, 5.07, 6.46, 0, 1.06],
      [3.13, 4.95, 6.29, 0, 1.03],
      [3.54, 4.82, 6.22, 0, 0.76]
    ], web, 14, 0, 0);
    if (!oriental) {
      loft([
        [0.92, 0.43, 1.27, 5.11, 0.58],
        [1.19, 0.6, 1.58, 5.11, 1],
        [2.94, 0.6, 1.58, 5.11, 0.84],
        [3.23, 0.39, 1.36, 5.11, 1.36]
      ], brass, 8);
      stud(5.68, 2.08, 0, 0.75);
      for (const s of [-1, 1]) {
        loft([
          [0.78, 0.15, 0.38, 4.08, 0.58],
          [1.21, 0.22, 0.42, 4.16, 1.14],
          [3.17, 0.22, 0.42, 4.04, 0.93],
          [3.4, 0.16, 0.41, 3.95, 0.76]
        ], officer ? gilt : leather, 5, 3.64 * s, 0);
      }
      if (!officer && !siege && variant !== 3) stud(7.09, 11.55, 0, 0.76);
    }
    if (!oriental) {
      const tail = variant === 0 || variant === 4 || french ? 1 : 0.61;
      for (const side of [-1, 1]) {
        loft([
          [-12.4 * tail, 1.02, 1.83, -5.55, 0.69, 0.28],
          [-11.1 * tail, 1.41, 2.52, -5.35, 1, 0.36],
          [-9.47 * tail, 1.62, 2.71, -5.04, 0.71, 0.52, coat],
          [-3.05, 2.35, 3.08, -3.96, 1.02, 0.23, coat],
          [1.6, 2.19, 2.91, -2.47, 0.73, 0, coat]
        ], trim, 8, side * 2.72, 1);
        const turnback = variant === 0 ? ivory : trim;
        braidStrip([
          [-6.19, -2.94, side * 2.67, 0.13],
          [-6.59, -6.89 * tail, side * 1.85, 0.5],
          [-6.75, -9.64 * tail, side * 1.98, 0.98],
          [-6.84, -11.1 * tail, side * 2.63, 1.34],
          [-6.74, -11.89 * tail, side * 3.23, 1.18]
        ], turnback, -1);
        stud(-6.32, -3.4, side * 3.25, 0.51, -1);
        stud(-7.01, -10.27 * tail, side * 2.52, 0.39, -1);
      }
      loft([
        [-1.31, 0.82, 2.02, -4.86, 0.64],
        [-0.89, 1.18, 2.49, -4.9, 0.88],
        [1.14, 1.31, 2.54, -4.92, 0.84],
        [1.29, 1.56, 2.67, -4.96, 0.56],
        [3.36, 1.51, 2.64, -4.84, 1.24],
        [3.9, 0.97, 2.48, -4.76, 0.93]
      ], leather, 8, -4.48);
      stud(-6.45, 1.72, -4.48, 0.46, -1);
    }
    if (siege) {
      const apron = officer ? 6505265 : 8672311;
      ribbon([
        [3.11, 0, 5.21],
        [5.57, 0, 5.42],
        [9.6, 0, 4.78],
        [14.1, 0, 3.72],
        [17.74, 0, 3.41],
        [18.4, 0, 3.08]
      ], 1, apron, 1.58);
      for (const s of [-1, 1]) ribbon([[16.82, 2.81 * s, 0.51], [19.52, 3.87 * s, 0.61], [21.13, 3.86 * s, 0.59]], 1, hide, 1.69);
      loft([
        [0.48, 0.93, 3.15, 5.28, 0.64],
        [4.32, 1.05, 3.27, 5.51, 1.09],
        [5.17, 1.18, 3.33, 5.62, 0.92, 0, hide]
      ], apron, 8);
      stud(6.77, 4.15, 0, 0.53);
    }
    if (rockets) {
      loft([
        [19.94, 4.86, 6.88, 0.06, 0.83],
        [20.81, 4.68, 6.12, 0.03, 1.14],
        [21.95, 4.24, 4.75, 0.03, 0.92, 0, brass]
      ], hide, 9, 0, 0);
      loft([
        [0.02, 1.37, 2.36, -5.87, 0.79],
        [5.83, 1.48, 2.48, -5.89, 1.08],
        [6.62, 1.67, 2.67, -5.82, 1.23, 0, brass]
      ], polish, 7, 3.14);
    }
    for (const side of [-1, 1]) {
      if (heavy) {
        loft([
          [16.62, 3.87, 3.08, 0, 0.71],
          [20.47, 4.11, 3.51, 0.12, 1.06],
          [21.44, 3.74, 3.04, 0.12, 1.15, 0, officer ? gilt : brass],
          [22.09, 2.36, 2.48, 0.16, 0.91]
        ], 11807528, 8, side * 7.64);
        continue;
      }
      if (siege && !officer) {
        loft([
          [19.12, 3.07, 2.98, 0.12, 0.83],
          [20.91, 3.18, 3.01, 0.12, 1.03],
          [21.31, 1.91, 1.98, 0.13, 0.85, 0, trim]
        ], coat, 7, side * 7.04);
        continue;
      }
      const wing = officer ? french || variant === 1 ? trim : brass : lace;
      if (officer) for (let j = 0; j < 9; j++) {
        const a = 0.21 + j * 0.34;
        const z = side * (7.3 + Math.sin(a) * 2.82), x = Math.cos(a) * 3.26;
        loft([[17.73, 0.31, 0.31, x, 0.51], [18.08, 0.45, 0.44, x, 1.13], [20.69, 0.39, 0.36, x, 0.81]], wing, 5, z, 1);
      }
      loft([
        [19.84, 2.88, 2.52, 0.13, 0.7],
        [20.5, 3.4, 3.15, 0.12, 0.93],
        [20.94, 3.42, 3.16, 0.12, 1.25],
        [21.16, 3.03, 2.95, 0.13, 0.86],
        [21.47, 1.98, 1.93, 0.23, 1.18]
      ], wing, 11, side * 7.08, 3);
      loft(
        [[20.47, 3.46, 3.2, 0.12, 0.88], [20.92, 3.47, 3.21, 0.12, 1.17]],
        officer ? gilt : variant === 4 ? trim : braid,
        11,
        side * 7.08,
        0
      );
      loft(
        [[21.07, 1.07, 2.08, 0.13, 0.82], [21.56, 1.05, 2.14, 0.13, 1.19]],
        officer ? brass : coat,
        8,
        side * 5.95,
        2
      );
      loft([[21.29, 0.97, 1.14, 0, 0.91], [21.56, 0.89, 1.05, 0, 1.19], [21.78, 0.51, 0.66]], officer ? gilt : brass, 6, side * 6.82, 2);
    }
    save("coat");
    loft([
      [-1.39, 1.78, 1.9, 0, 0.59],
      [0.09, 2.55, 2.62, -0.17, 0.92],
      [1.59, 2.84, 2.68, -0.15, 1.14, 0.5],
      [2.32, 2.45, 2.57, 0, 0.69, 0.27],
      [3.39, 2.95, 2.83, 0.07, 1.14, -0.29],
      [7.73, 3.13, 3.14, 0.23, 0.97],
      [10.4, 3.55, 3.31, 0.12, 1.08],
      [12.52, 3.35, 3.27, 0, 1.12],
      [13.93, 2.29, 2.34, 0, 0.97],
      [14.35, 1.2, 1.22, 0, 0.84]
    ], coat, 9);
    if (officer) {
      for (const y of [5.69, 6.61]) {
        braidStrip([
          [2.33, y + 0.72, -2.13, 0.23],
          [3.14, y + 0.29, -1.08, 0.24],
          [3.28, y, 0, 0.27],
          [3.14, y + 0.29, 1.08, 0.24],
          [2.33, y + 0.72, 2.13, 0.23]
        ], brass);
      }
    }
    save("sleeve");
    loft([
      [0.92, 1.68, 1.72, 0, 0.76],
      [1.28, 2.13, 2.19, 0, 0.88],
      [3.56, 2.25, 2.3, 0, 1.04],
      [3.79, 2.32, 2.37, 0, 1.35, 0, officer ? gilt : lace],
      [4.17, 2.26, 2.32, 0, 0.87, 0, lace],
      [4.3, 2.06, 2.08, 0, 0.56, 0, coat],
      [5.14, 2.42, 2.45, 0.04, 1.15, 0.5, coat],
      [7.73, 2.55, 2.61, 0.05, 0.95, 0.16, coat],
      [9.7, 2.69, 2.76, -0.09, 1.13, -0.45, coat],
      [10.73, 2.48, 2.58, -0.18, 0.74, 0.06, coat],
      [12.39, 2.65, 2.55, 0, 1.06, 0, coat],
      [13.23, 1.75, 1.82, 0, 0.84, 0, coat]
    ], facing, 8);
    loft([[0.62, 1.84, 1.9, 0, 0.71], [1.21, 2.05, 2.13, 0, 1.08]], ivory, 8, 0, 0);
    loft([[3.51, 2.38, 2.4, 0, 0.81], [3.99, 2.43, 2.44, 0, 1.16]], braid, 8, 0, 0);
    braidStrip([
      [2.18, 1.52, 0, 0.75],
      [2.39, 3.42, 0, 0.83],
      [2.29, 4.65, 0, 0.88],
      [2.62, 6.22, 0, 0.8],
      [2.6, 6.88, 0, 0.08]
    ], variant === 0 ? coat : facing);
    for (const y of [2.35, 4.12, 5.87]) stud(y < 3 ? 2.51 : y < 5 ? 2.7 : 2.92, y, 0, 0.42);
    if (officer) {
      loft([[1.58, 2.2, 2.21, 0, 0.87], [1.94, 2.21, 2.24, 0, 1.24]], brass, 8, 0, 0);
    }
    if (rockets) {
      loft([
        [0.57, 2.11, 2.09, 0, 0.72],
        [2.89, 2.63, 2.65, 0, 0.98],
        [6.94, 3.27, 3.16, 0, 1.12],
        [7.62, 3.36, 3.31, 0, 1.21, 0, brass],
        [7.94, 2.65, 2.67, 0, 0.84]
      ], 6830371, 8, 0, 0);
    }
    save("cuff");
    const full = oriental ? 1.22 : 1;
    loft([
      [-1.54, 2.09, 2.12, 0.15, 0.62],
      [0.04, 2.79, 2.66, 0.23, 1.02],
      [2.11, 2.96 * full, 2.76 * full, 0.15, 1.06, 0.4],
      [2.86, 2.71 * full, 2.67 * full, 0.04, 0.73, 0.29],
      [4.15, 3.14 * full, 2.96 * full, 0.07, 1.11, -0.5],
      [9.72, 3.58 * full, 3.17 * full, 0.17, 1.04],
      [13.25, 3.73 * full, 3.29 * full, 0.17, 0.91, -0.41],
      [14.57, 3.97, 3.43, -0.26, 1.12, 0.53],
      [16.39, 3.87, 3.42, -0.34, 0.75],
      [19.13, 3.22, 2.95, -0.45, 0.65]
    ], pants, 9);
    save("thigh");
    loft([
      [-0.75, 1.74, 1.74, -0.17, 0.66],
      [0.62, 2.03, 1.95, -0.06, 0.96],
      [1.46, 2.28, 2.11, 0.08, 1.28, 0.18],
      [2.04, 2.04, 1.94, 0.12, 0.58, -0.16],
      [2.61, 2.3, 2.09, -0.08, 1.21, -0.33],
      [3.27, 2.02, 1.97, -0.05, 0.72, 0.04],
      [4.01, 2.19, 2.03, 0.01, 1.09, 0.31],
      [5.18, 2.11, 2.1, -0.06, 0.98],
      [9.44, 2.89, 2.52, -0.48, 1.24],
      [11.52, 2.94, 2.63, -0.36, 0.99],
      [12.51, 2.79, 2.57, -0.22, 0.72, 0, hide, 0.46],
      [13.55, 2.71, 2.61, -0.09, 0.81, 0, hide, 0.63],
      [14.83, 2.65, 2.57, -0.04, 0.98, 0, hide, 0.8],
      [15.43, 2.64, 2.56, 0.03, 0.48, 0, pants, 0.74],
      [16.53, 2.98 * full, 2.72 * full, 0.1, 1.06, 0.21, pants],
      [18.28, 2.82, 2.74, 0.2, 0.93, 0, pants],
      [19.51, 1.98, 1.96, 0.21, 0.76, 0, pants]
    ], hide, 10);
    loft([
      [12.45, 2.84, 2.63, -0.21, 0.66, 0, hide, 0.57],
      [12.89, 3.09, 2.88, -0.2, 1.03, 0, polish, 0.64],
      [14.87, 3.15, 2.96, -0.06, 0.97, 0, polish, 0.87],
      [15.15, 3.25, 3.02, -0.04, 1.25, 0, officer ? brass : polish, 0.9],
      [15.55, 3.18, 2.97, -0.04, 0.96, 0, officer ? brass : hide, 0.89],
      [15.68, 2.54, 2.41, -0.04, 0.54, 0, hide, 0.84]
    ], polish, 10, 0, 0);
    braidStrip([
      [-2.22, 4.33, 0, 0.14],
      [-2.22, 5.18, 0, 0.15],
      [-3.43, 9.44, 0, 0.17],
      [-3.36, 11.52, 0, 0.19],
      [-3.11, 12.35, 0, 0.18]
    ], polish, -1);
    loft([
      [3.77, 2.25, 2.18, -0.04, 0.59],
      [4.26, 2.23, 2.21, -0.05, 1.29],
      [4.62, 2.2, 2.16, -0.04, 0.84]
    ], polish, 10, 0, 0);
    stud(2.17, 4.21, 0, 0.38);
    if (officer) {
      loft([
        [12.18, 0.37, 0.46, 3.23, 0.61],
        [12.65, 0.56, 0.69, 3.28, 1.13],
        [14.61, 0.27, 0.29, 3.23, 0.9],
        [15.49, 0.31, 0.26, 3.21, 0.87]
      ], brass, 6);
      stud(3.22, 15.37, 0, 0.58);
    }
    save("boot");
    loft([
      [0, 1.86, 1.85, -0.77, 0.62],
      [0.73, 2.07, 2.03, -0.7, 1.26],
      [1.24, 2.12, 2.1, -0.66, 0.93]
    ], sole, 8);
    loft([
      [0.06, 2.36, 2.02, 4.14, 0.72],
      [0.37, 3.02, 2.27, 4.14, 1.13],
      [0.98, 3.28, 2.34, 3.96, 0.96]
    ], sole, 10);
    loft([
      [0.81, 4.65, 2.13, 2.1, 0.7],
      [1.13, 5.09, 2.35, 2.11, 0.93],
      [1.38, 5.04, 2.33, 2.12, 1.45, 0, polish],
      [1.61, 4.86, 2.28, 2.12, 0.7, 0, hide],
      [2.23, 4.76, 2.26, 2.08, 1.3, 0.13, hide],
      [2.79, 4.37, 2.18, 1.85, 1.16, -0.11, polish],
      [3.08, 3.64, 2.06, 1.26, 0.81, 0.04, hide],
      [3.87, 2.51, 2.02, 0.19, 1.12, 0.12, hide],
      [4.73, 2.22, 2.04, -0.05, 0.85, 0, hide]
    ], sole, 10);
    save("foot");
    loft([
      [0, 0.62, 0.62, 0, 0.72],
      [0.68, 0.78, 0.78, 0, 1.23],
      [45.82, 0.72, 0.72, 0, 1.02],
      [46.4, 0.83, 0.83, 0, 0.88, 0, steel],
      [48.47, 0.91, 0.91, 0, 1.17, 0, steel],
      [49.18, 1.36, 1.36, 0, 0.54, 0, ivory],
      [49.86, 1.8, 1.8, 0, 0.93, 0, ivory],
      [51.9, 1.89, 1.89, 0, 1.08, 0.18, ivory],
      [53.47, 1.81, 1.81, 0, 0.84, -0.34, ivory],
      [55.5, 1.91, 1.91, 0, 1.07, 0.23, ivory],
      [58.18, 1.84, 1.84, 0, 0.89, -0.29, ivory],
      [60.61, 1.9, 1.9, 0, 1.13, 0.11, ivory],
      [63.41, 1.85, 1.85, 0, 0.99, 0, ivory],
      [64.58, 1.53, 1.53, 0, 1.12, 0, ivory],
      [65, 0.94, 0.94, 0, 1.1, 0, ivory]
    ], oak, 9);
    save("sponge");
    loft([
      [0, 0.53, 0.53],
      [10.82, 0.44, 0.44],
      [11.3, 0.71, 0.71, 0, 0.8, 0, bronze],
      [12, 0.77, 0.77, 0, 1.17, 0, 16747586],
      [12.8, 0.45, 0.45, 0, 1.18, 0, 16764790]
    ], oak, 6);
    save("match");
    loft([
      [-4, 0.61, 0.61],
      [-3.54, 0.85, 0.85],
      [-2.92, 0.63, 0.64, 0, 0.81, 0, leather],
      [1.16, 0.55, 0.55, 0, 1.14, 0, leather],
      [1.63, 0.84, 2.67],
      [2.09, 0.86, 2.54],
      [2.43, 0.72, 0.39, 0, 0.88, 0, steel],
      [19.6, 0.61, 0.38, 0, 1.14, 0, steel],
      [25.63, 0.51, 0.34, 0.53, 1.13, 0, ivory],
      [29, 0.07, 0.08, 1.29, 1.07, 0, steel]
    ], brass, 7);
    save("sword");
    const curve = oriental ? 2.65 : 1;
    loft([
      [0, 0.91, 0.92],
      [1.22, 1.09, 1.13],
      [2.55, 0.99, 0.99],
      [2.74, 0.9, 0.96, 0, 0.77, 0, leather],
      [9.7, 0.92, 0.91, 0.11 * curve, 1.22, 0, leather],
      [20, 0.82, 0.86, 0.63 * curve, 1.04, 0, leather],
      [24.27, 0.78, 0.82, curve, 0.68, 0, leather],
      [24.6, 0.88, 0.91, curve],
      [26.36, 0.86, 0.82, 1.21 * curve],
      [27, 0.46, 0.49, 1.35 * curve]
    ], brass, 7);
    save("sheath");
    const head = GloryGunnerHead.build(T, variant, officer, branch);
    const geom = head.geometry.index ? head.geometry.toNonIndexed() : head.geometry;
    parts.head = { xyz: geom.attributes.position.array, color: geom.attributes.color.array, n: geom.attributes.normal.array };
    if (geom !== head.geometry) geom.dispose();
    head.geometry.dispose();
    head.material.dispose();
    cache.set(key, parts);
    return parts;
  }
  return { partBuilder, hand, mannequin };
})();
