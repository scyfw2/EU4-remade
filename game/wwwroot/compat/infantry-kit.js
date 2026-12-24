"use strict";
window.GloryInfantryKit = (() => {
  const cache = /* @__PURE__ */ new Map(), tau = Math.PI * 2;
  const red = 12068147, blue = 1587548, navy = 1322311, green = 1659446, hunter = 2440746, white = 16052188, gold = 15383129, black = 2564906, hide = 5256232, grey = 10987942;
  const dress = [
    [
      [red, white, 12963293, 9014172, white],
      [white, red, white, black, white],
      [green, red, green, hunter, gold],
      [navy, black, navy, grey, black],
      [blue, white, 14728335, grey, white],
      [navy, red, white, white, white],
      [hunter, red, hunter, black, hide],
      [grey, black, white, black, black],
      [10501148, 4355448, white, white, 5539983]
    ],
    [
      [red, white, white, black, white],
      [white, 3565450, white, black, white],
      [green, gold, white, white, gold],
      [blue, red, 9345180, black, black],
      [blue, white, white, white, white],
      [navy, red, white, white, white],
      [hunter, red, white, white, hide],
      [white, navy, 3503508, 3503508, white],
      [red, hunter, 3811906, black, black]
    ],
    [
      [red, green, white, black, white],
      [hunter, red, white, black, 0],
      [green, red, 12036251, black, black],
      [navy, red, white, black, black],
      [blue, red, white, black, white],
      [navy, green, navy, black, white],
      [hunter, gold, hunter, black, hide],
      [grey, green, grey, black, black],
      [green, gold, white, white, gold]
    ],
    [
      [red, blue, white, black, white],
      [white, 6306659, white, black, white],
      [green, gold, green, hunter, gold],
      [blue, red, white, white, grey],
      [blue, white, white, black, white],
      [navy, red, white, black, white],
      [hunter, red, white, white, hide],
      [white, red, white, black, white],
      [9183273, red, white, white, gold]
    ],
    [
      [red, navy, navy, white, 0],
      [navy, red, navy, white, 0],
      [green, red, 11574408, black, 0],
      [navy, red, white, black, 0],
      [blue, red, 15057812, 12224339, 0],
      [navy, red, white, white, red],
      [hunter, red, white, black, 0],
      [white, navy, 3568531, black, 0],
      [red, hunter, 3155002, black, 0]
    ]
  ];
  function get(T, variant, kind, officer = false) {
    const command = officer === "command";
    const key = variant + kind * 10 + (command ? 200 : officer ? 100 : 0);
    if (cache.has(key)) return cache.get(key);
    const crew = kind === 5;
    const [coat, trim, pants, boot, webbing] = dress[crew ? 1 : kind][variant];
    const belt = command ? 0 : crew ? hide : kind === 0 ? 8410932 : webbing;
    const silk = coat === red ? 2179436 : 11477046;
    const militia = kind === 0, light = kind === 2, gren = kind === 3, guard = kind === 4;
    const eastern = variant === 8, highland = guard && variant === 0;
    const braid = officer || guard ? gold : light ? green : gren ? red : variant === 0 ? white : trim;
    const trimMetal = guard || officer ? gold : white;
    const brass = 12815170, shadow = 3614762;
    const piping = officer || guard || eastern ? gold : light ? 10005606 : coat === white ? trim : white;
    const thread = trim === white ? navy : piping;
    const kit = { hand: GloryUniform.hand(T, variant, officer) };
    const { rgb: col, indices: idx, vertex, strip, finish } = GloryUniform.partBuilder(T);
    function save(name) {
      kit[name] = finish();
    }
    function loft(rows, dye, n = 7, z = 0, caps = 3, roll = false) {
      let prev;
      for (const [y, r, w, x = 0, k = 1, c = dye, tilt = 0] of rows) {
        const row = [];
        for (let i = 0; i < n; i++) {
          const a = tau * i / n, f = Math.cos(a), s = Math.sin(a);
          const shade = k * (1 + 0.09 * Math.cos(2 * a - 0.73) + 0.045 * Math.sin(a * 3 + y * 0.6));
          const u = x + r * f, v = y + tilt * f, t = z + w * s;
          row.push(roll ? vertex(u, -t, v, c, shade) : vertex(u, v, t, c, shade));
        }
        if (prev) strip(prev, row, true);
        else if (caps & 1) for (let j = 2; j < n; j++) idx.push(row[0], row[j - 1], row[j]);
        prev = row;
      }
      if (caps & 2) for (let i = 2; i < n; i++) idx.push(prev[0], prev[i], prev[i - 1]);
    }
    function stud(x, y, z, r, side = 1, c = gold) {
      const center = vertex(x + 0.42 * r * side, y, z, c, 1.58);
      const ring = [];
      for (let i = 0; i < 5; i++) {
        const a = tau * i / 5;
        ring.push(vertex(x, y + r * Math.cos(a), z + side * r * Math.sin(a), c, 0.79 + 0.44 * Math.cos(a)));
      }
      for (let i = 0; i < 5; i++) idx.push(center, ring[i], ring[(i + 1) % 5]);
    }
    function band(points, c, side = 1) {
      let last;
      for (let i = 0; i < points.length; i++) {
        const [x, y, z, w] = points[i], a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
        const dy = b[1] - a[1], dz = b[2] - a[2], k = w * side / Math.hypot(dy, dz);
        const row = [vertex(x, y + k * dz, z - k * dy, c, 0.72), vertex(x, y - k * dz, z + k * dy, c, 1.24)];
        if (last) strip(last, row);
        last = row;
      }
    }
    function buckle(x, y, z, w, h, f = 1) {
      band([[x, y - h, z, w], [x, y + h, z, w]], brass, f);
      band([[x + f * 0.08, y - h * 0.69, z, w * 0.69], [x + f * 0.08, y + h * 0.69, z, w * 0.69]], shadow, f);
      band([[x + f * 0.14, y, z - w * 0.72, h * 0.17], [x + f * 0.14, y, z + w * 0.88, h * 0.17]], gold, f);
      band([[x + f * 0.17, y + h * 0.84, z - w, h * 0.16], [x + f * 0.17, y + h * 0.84, z + w, h * 0.16]], 16767883, f);
    }
    const chest = [
      [0.25, 4.61, 6.08, 0, 0.7],
      [4.16, 4.7, 6.22, 0.2, 0.92],
      [5.33, 4.58, 6.02, 0.21, 0.71],
      [10.3, 5.27, 7.28, 0.38, 1.03],
      [14.5, 5.66, 7.88, 0.48, 1.14],
      [17.44, 5.32, 8.17, 0.23, 0.97],
      [19.8, 4.43, 7.52, 0.06, 1.1],
      [21.67, 3.21, 4.09, 0.08, 0.77]
    ];
    function face(y, z) {
      const i = chest.findIndex((a2) => a2[0] >= y), a = chest[i - 1], b = chest[i];
      const f = (y - a[0]) / (b[0] - a[0]), r = (n) => a[n] + (b[n] - a[n]) * f;
      return r(3) + r(1) * Math.sqrt(Math.max(0.01, 1 - (z / r(2)) ** 2));
    }
    function web(path, c, w, lift) {
      let last;
      for (const [y, z] of path) {
        const row = [-1, 0, 1].map((s) => vertex(face(y, z + s * w) + lift + (s ? 0 : 0.25), y, z + s * w, c, s < 0 ? 0.76 : s > 0 ? 0.88 : 1.13));
        if (last) strip(last, row);
        last = row;
      }
    }
    loft([[-3.49, 2.67, 3.64, -0.2, 0.66], [-1.42, 4.38, 6.04, -0.13, 1], [0.9, 4.4, 6.13, -0.12, 0.72]], pants, 9, 0, 1);
    loft(chest, coat, 12);
    const bib = militia ? 12955014 : crew ? 6308658 : variant === 0 && !guard && !light || variant === 5 && guard || variant === 4 && !guard ? white : (guard || light) && variant === 1 || guard && variant === 4 ? red : eastern ? trim : coat;
    web([[3.36, 0], [5.4, 0], [10.3, 0], [14.5, 0], [17.4, 0], [20, 0], [21.1, 0]], bib, 2.1, 0.26);
    loft([
      [20.71, 3.55, 4.14, 0.2, 0.78],
      [21.53, 3.68, 4.12, 0.2, 1.07],
      [23.1, 3.55, 3.94, 0.2, 0.98],
      [23.48, 3.44, 3.87, 0.2, 1.15, braid],
      [24.25, 3.19, 3.48, 0.1, 0.77, black]
    ], trim, 9);
    loft([[22.85, 3.68, 4.05, 0.22, 0.6], [23.24, 3.68, 4.05, 0.22, 1.25]], thread, 10, 0, 0);
    band([[3.94, 21.35, 0, 0.31], [4.02, 22.98, 0, 0.24], [3.58, 23.54, 0, 0.59]], black);
    for (const side of [-1, 1]) {
      const s = side;
      band([[3.97, 21.04, s * 0.59, 0.21], [3.98, 22.94, s * 0.52, 0.22], [3.24, 23.2, s * 2.33, 0.17]], thread);
      stud(3.75, 22.04, 1.51 * s, 0.38, 1, brass);
      band([
        [6.31, 16.8, s * 1.76, 0.19],
        [5.09, 19.77, s * 2.33, 0.74],
        [3.38, 21.11, s * 2.63, 0.63]
      ], guard ? braid : trim);
      band([
        [5.22, 4.33, 2.16 * s, 0.21],
        [5.86, 10.5, 2.16 * s, 0.24],
        [6.34, 14.55, 2.16 * s, 0.22],
        [5.78, 17.5, 2.17 * s, 0.25],
        [4.55, 20.12, 2.2 * s, 0.21]
      ], guard ? gold : trim);
      for (let i = 0; i < 4; i++) {
        const y = 6.28 + i * 3.87, z = (1.43 + i * 0.12) * s;
        if (guard || eastern || officer || light && variant === 1) {
          band([
            [face(y, z) + 0.65, y, z, 0.33],
            [face(y, 3 * s) + 0.54, y, 3 * s, 0.33],
            [face(y + 0.48, 4 * s) + 0.34, y + 0.48, 4 * s, 0.17]
          ], gold);
        }
        if (guard || officer || eastern) {
          band([
            [face(y, z) + 0.71, y + 0.28, z, 0.11],
            [face(y + 0.61, 3 * s) + 0.64, y + 0.61, 3 * s, 0.16],
            [face(y + 0.48, 4 * s) + 0.59, y + 0.48, 4 * s, 0.19],
            [face(y, 3 * s) + 0.58, y, 3 * s, 0.16]
          ], piping);
        }
        stud(face(y, z) + 0.73, y, z, guard ? 0.6 : 0.52);
      }
      if (belt && (s < 0 || !militia && !light && !eastern && variant !== 3 && variant !== 6 && !guard)) {
        web([
          [3.46, -4.01],
          [5.4, -3.1],
          [10.3, -0.78],
          [14.5, 1.4],
          [17.4, 3],
          [19.8, 4.38],
          [20.7, 4.67],
          [21.31, 3.8]
        ].map(([y, z]) => [y, z * s]), belt, 1.08, s < 0 ? 0.78 : 1.07);
        for (const edge of [-1, 1]) {
          const path = [[3.5, -4], [10.3, -0.78], [14.5, 1.4], [17.4, 3], [19.8, 4.38]];
          band(path.map(([y, z]) => {
            const u = z * s + edge * 1.04;
            return [face(y, u) + (s < 0 ? 0.84 : 1.13), y, u, 0.088];
          }), belt === white ? 12036488 : brass);
        }
        band([[6.93, 15.06, s * 0.63, 0.25], [6.4, 15.97, s * 2.97, 0.25]], brass);
        band([[6.98, 15.43, s * 0.43, 0.2], [6.51, 16.39, s * 2.8, 0.2]], belt);
        if (s < 0) stud(6.36, 17.78, s * 3.2, 0.48, 1, brass);
      }
      if ((militia || crew) && !officer) {
        loft([
          [18.6, 3.08, 2.83, 0, 0.79],
          [20.12, 3.55, 3.04, 0, 1.13],
          [21.22, 1.72, 2.23, 0, 0.98]
        ], coat, 7, s * 7.04);
        if (crew) loft([[20.42, 3.01, 0.84, 0.21, 0.77], [21.47, 2.91, 0.98, 0.27, 1.11]], hide, 6, s * 5.47);
      } else {
        const wing = officer ? gold : guard ? red : braid;
        loft([
          [19.41, 3.16, 2.7, 0.12, 0.58],
          [20.36, 3.64, 3.15, 0.1, 1.12],
          [20.83, 3.61, 3.1, 0.1, 1.16, trimMetal],
          [21.41, 2.15, 2.25, 0.18, 1, wing]
        ], wing, 8, s * 7.24);
        loft([[21.17, 1.17, 2.47, 0.03, 0.64], [21.54, 1.14, 2.43, 0.02, 1]], thread, 6, s * 6.32, 2);
        loft([[21.55, 0.69, 1.96, 0.02, 1.27], [21.69, 0.45, 1.74, 0.02, 0.96]], wing, 6, s * 6.24, 2);
        loft([[21.46, 0.57, 0.58, 0, 0.56], [21.87, 0.49, 0.5, 0, 1.65]], gold, 5, s * 4.82, 2);
        stud(2.46, 20.85, 6.44 * s, 0.55);
        if (light || gren || guard) {
          band([
            [3.09, 20.5, 5.32 * s, 0.23],
            [3.72, 19.93, 7.22 * s, 0.26],
            [3.11, 19.84, 9.03 * s, 0.31],
            [1.31, 20.22, 10.18 * s, 0.18]
          ], piping);
        }
        if (command) {
          loft([
            [19.63, 4.21, 3.66, 0, 0.68, brass],
            [20.98, 4.35, 3.74, 0, 1.16],
            [21.87, 3.91, 3.46, 0, 1.39],
            [22.16, 3.32, 2.88, 0, 0.78, brass],
            [22.28, 2.74, 2.36, 0, 0.91, 9707826]
          ], gold, 12, s * 8.23, 2);
          loft([
            [22.06, 1.61, 2.68, 0, 0.87],
            [22.59, 1.36, 2.61, 0, 1.16],
            [22.74, 0.73, 2.37, 0, 1.37]
          ], gold, 8, s * 6.59, 2);
          for (let i = -5; i <= 5; i++) {
            const a = i * 0.37, x = Math.sin(a), z = Math.cos(a);
            loft([
              [15.46 - 0.7 * z, 0.45, 0.45, 4.6 * x, 0.77, brass],
              [16.24 - 0.7 * z, 0.79, 0.73, 4.53 * x, 1.11],
              [19.38, 0.52, 0.57, 4.24 * x, 0.74],
              [20.47, 0.81, 0.69, 4.1 * x, 1.24]
            ], gold, 5, s * (8.32 + 3.68 * z));
          }
        } else if (gren || guard || officer) {
          const edge = guard ? gold : gren ? red : wing;
          loft([
            [19.18, 3.92, 3.2, 0, 0.68],
            [20.77, 4.21, 3.71, 0, 1.17, edge],
            [21.81, 3.48, 3.24, 0, 1.41, edge],
            [22.19, 2.69, 2.17, 0, 0.93]
          ], wing, 8, s * 8.02, 2);
          for (let i = -3; i <= 3; i++) {
            const x = 3.93 * Math.sin(i * 0.49), z = s * (8.31 + 3.51 * Math.cos(i * 0.49));
            loft([[guard ? 15.14 : 16.35, 0.44, 0.52, x, 0.71], [20.46, 0.78, 0.76, x, 1.06]], edge, 4, z, 1);
          }
        }
      }
      if (!highland) {
        const l = guard || eastern ? 1.18 : light ? 0.57 : militia ? 0.75 : 0.93;
        loft([
          [-12.8 * l, 1.2, 2.32, -5.71, 0.84],
          [-10.57 * l, 1.57, 2.6, -5.22, 1.13],
          [-8.32 * l, 1.82, 2.78, -4.69, 0.73, coat],
          [1.37, 2.22, 3.15, -2.71, 0.94, coat]
        ], trim, 7, s * 2.65, 1);
        band([[-6.13, -2.17, s * 3.52, 0.19], [-6.85, -8.8 * l, s * 2, 0.85], [-7.04, -11.51 * l, s * 2.5, 1.36]], guard ? gold : trim, -1);
        band([
          [-4.61, 0.43, 4.17 * s, 0.13],
          [-5.76, -2.17, s * 3.32, 0.25],
          [-6.68, -7.83 * l, s * 1.11, 0.25],
          [-7.06, -12.45 * l, s * 1.33, 0.21]
        ], piping, -1);
        band([
          [-3.53, 0.42, 5.57 * s, 0.23],
          [-4.95, -7.32 * l, s * 5.23, 0.5],
          [-5.47, -11.11 * l, s * 4.94, 0.54]
        ], trim, -1);
        stud(-5.71, -0.13, s * 2.68, 0.61, -1);
        stud(-7.17, -10.9 * l, s * 2.4, 0.61, -1);
      }
    }
    if (militia && !officer) {
      const scarf = coat === red ? 4345180 : 10105901;
      loft([
        [19.91, 4.41, 5.39, 0.34, 0.74],
        [21.35, 4.73, 5.67, 0.36, 1.26],
        [22.23, 4.38, 4.59, 0.41, 0.91],
        [23.25, 4, 4.35, 0.41, 1.1]
      ], scarf, 9, 0, 0);
      band([[5.21, 21.13, -1, 1.24], [7.03, 17.71, -1.17, 1.09], [7.71, 14.51, -2.48, 0.27]], scarf);
      band([[5.13, 21.4, -1.04, 1.26], [6.91, 18.47, 0.27, 1.02], [7.18, 16.31, 1.19, 0.47]], scarf);
    }
    if (light && !officer) {
      let last;
      for (const [y, r, w, tone, dye] of [
        [15.14, 6.98, 11.04, 0.67, green],
        [15.66, 6.99, 11.08, 1.16, 11188838],
        [16.04, 6.91, 11, 1.08, green],
        [20.85, 4.39, 8.43, 1.18, green],
        [22.04, 3.99, 4.32, 0.93, hunter]
      ]) {
        const row = [];
        for (let i = 0; i <= 14; i++) {
          const a = 0.63 + i * (tau - 1.26) / 14, c = Math.cos(a), fold = 1 + 0.034 * (i % 2);
          row.push(vertex(r * c * fold, y + (c - 0.11) * (22 - y) * 0.54, w * Math.sin(a) * fold, dye, tone * (0.87 + 0.17 * (i % 2))));
        }
        if (last) strip(last, row);
        last = row;
      }
    }
    const sash = command ? gold : guard ? variant === 1 ? gold : white : eastern ? trim : belt || red;
    loft([[0.27, 4.78, 6.26, 0, 0.51], [0.96, 5.05, 6.53, 0, 1.06], [3.41, 4.99, 6.33, 0.06, 0.98], [3.65, 4.84, 6.22, 0.09, 0.69]], sash, 10, 0, 0);
    loft([[0.85, 0.61, 1.59, 5.08, 0.68], [3.26, 0.58, 1.59, 5.08, 1.14]], gold, 6);
    buckle(5.71, 2.08, 0, 1.63, 1.25);
    for (const s of [-1, 1]) band([[4.7, 1, s * 2.75, 0.39], [4.71, 3.53, s * 2.68, 0.4]], sash === white ? hide : brass);
    if (crew && !officer) {
      web([[3.53, 0], [6.22, 0], [11.93, 0], [16.42, 0], [19.27, 0]], 6043945, 3.91, 1.52);
      for (const s of [-1, 1]) {
        loft([
          [0.29, 1.24, 2.72, 4.83, 0.6],
          [4.44, 1.33, 2.74, 4.92, 0.94],
          [5.23, 1.57, 2.87, 5.05, 1.37],
          [5.52, 1.31, 2.61, 4.91, 0.96]
        ], black, 6, s * 3.02);
        buckle(6.31, 3.91, 3 * s, 0.67, 0.72);
      }
    }
    if (belt && !crew && !militia) {
      const x = 7.64;
      stud(x - 0.27, 11.86, 0, 1.43, 1, 7359785);
      stud(x, 11.86, 0, 1.19, 1, gold);
      if (gren || guard) {
        stud(x + 0.34, 11.67, 0, 0.66, 1, shadow);
        band([[x + 0.41, 12, 0, 0.28], [x + 0.25, 12.56, 0.23, 0.39], [x + 0.1, 13.15, -0.19, 0.04]], red);
      } else if (light) {
        band([
          [x + 0.41, 12.43, -0.54, 0.16],
          [x + 0.58, 11.53, -0.42, 0.17],
          [x + 0.61, 11.44, 0.26, 0.2],
          [x + 0.37, 12.41, 0.68, 0.45]
        ], hunter);
      } else stud(x + 0.35, 11.86, 0, 0.56, 1, brass);
    }
    if (officer || eastern) {
      loft([
        [3.51, 5.11, 6.52, 0.12, 0.68],
        [4.22, 5.26, 6.49, 0.13, 1.26],
        [5.21, 4.97, 6.43, 0.08, 0.8]
      ], silk, 10, 0, 0);
      loft([
        [-4.26, 0.79, 0.82, 1.16, 1.21, gold],
        [-3.17, 0.91, 0.97, 0.73, 1.2],
        [3.72, 1.08, 1.22, 0.09, 0.63],
        [4.56, 1.26, 1.23, 0.13, 1.17],
        [5.09, 0.61, 0.84, 0.22, 1, gold]
      ], silk, 6, -6.05);
    }
    if (command) {
      const ribbon = coat === red ? 3176620 : 14362161;
      for (const side of [1, -1]) {
        let previous;
        for (const [y, z] of [
          [4.33, -4.04],
          [6.38, -3.13],
          [9.02, -1.69],
          [12.12, 0],
          [15.41, 1.73],
          [18.28, 3.22],
          [19.8, 4.15],
          [20.94, 4.73]
        ]) {
          const row = [-2.31, -2.03, -1.72, -1.59, -0.57, 0.13, 0.93, 1.59, 1.72, 2.03, 2.31].map((w, i) => {
            const u = z + w * side, rim = Math.abs(w) > 1.61;
            const lift = [0.88, 1.06, 0.99, 0.93, 1.02, 1.11, 0.98, 0.93, 0.99, 1.06, 0.88][i];
            return vertex(side * (face(y, u) + lift), y, u, rim ? gold : ribbon, (lift - 0.56) * 2.31);
          });
          if (previous) strip(previous, row);
          previous = row;
        }
      }
      for (let i = 0; i < 8; i++) {
        const a = i * tau / 8;
        band([[6.28, 15.53, -3.19, 0.65], [6.06, 15.53 + 1.84 * Math.cos(a), -3.19 + 1.84 * Math.sin(a), 0.06]], white);
      }
      stud(6.39, 15.53, -3.19, 0.98);
      stud(6.76, 15.53, -3.19, 0.58, 1, red);
    } else {
      loft([
        [-1.86, 1.08, 2.54, -5.16, 0.77],
        [-0.95, 1.68, 2.86, -5.6, 1.02],
        [1.38, 1.87, 2.94, -5.6, 0.59],
        [3.6, 1.65, 2.77, -5.37, 1.31]
      ], black, 7, -4.41);
      band([
        [-7.43, 3.31, -4.41, 2.4],
        [-7.63, 1.31, -4.41, 2.57],
        [-7.67, 0.43, -4.41, 1.37]
      ], 4600632, -1);
      buckle(-7.76, 1.33, -4.41, 0.71, 0.84, -1);
      const flask = variant === 0 ? 5732762 : light ? 8815958 : variant === 5 ? 10978134 : 8812907;
      band([[-5.31, 5.32, 3.78, 0.46], [-6.09, 2.33, 4.65, 0.56], [-6.41, -1.51, 5.47, 0.59]], hide, -1);
      loft([
        [4.02, 2.3, 2.21, -5.12, 0.63],
        [4.62, 3.14, 3.02, -5.21, 1.14],
        [6.45, 3.16, 3.07, -5.2, 0.81],
        [6.72, 3.16, 3.07, -5.2, 1.07, brass],
        [7.04, 2.57, 2.43, -5.2, 1.13, flask]
      ], flask, 8, 1.45, 3, true);
      loft([[1.22, 0.72, 0.71, -5.2, 0.83], [1.85, 0.69, 0.71, -5.2, 1.1, brass], [2.42, 0.54, 0.55, -5.2, 1.19]], hide, 5, 5.45, 2);
      band([[-7.98, 0.13, 5.53, 0.57], [-8.46, -1.46, 5.53, 0.53], [-7.99, -3.18, 5.53, 0.51]], hide, -1);
      loft([[7.04, 1.96, 1.89, -5.2, 0.69], [7.19, 1.59, 1.59, -5.2, 1.14]], flask, 8, 1.45, 2, true);
      loft([[7.19, 0.54, 0.54, -5.2, 0.59], [7.36, 0.36, 0.34, -5.2, 1.31]], brass, 6, 1.45, 2, true);
      loft([[5.21, 3.19, 3.09, -5.2, 0.78], [5.72, 3.2, 3.1, -5.2, 1.18]], hide, 8, 1.45, 0, true);
      const bag = guard ? 2762544 : variant === 0 ? black : 5389361;
      const wool = light ? 6647887 : guard ? 14930855 : gren ? 7496797 : variant === 0 ? 9275260 : variant === 6 ? 10716772 : 8290687;
      const x = light ? -7.5 : -8.57;
      if (militia) {
        band([[-4.31, 20.19, 4.68, 0.88], [-5.34, 15.24, 1.98, 0.83], [-5.85, 9.87, -2.54, 0.91]], hide, -1);
        loft([
          [3.9, 1.79, 3.79, -6.44, 0.56],
          [5.93, 2.75, 4.43, -7.16, 1.02],
          [10.39, 2.47, 4.16, -7.25, 0.88],
          [11.26, 2.78, 4.26, -7.13, 1.27],
          [13.52, 1.85, 3.42, -6.71, 1.11]
        ], 11900779, 7, -1.9);
        band([[-8.52, 13.19, -2.41, 0.54], [-10.07, 11.06, -2.41, 0.61], [-10, 7.76, -2.41, 0.62]], hide, -1);
        buckle(-10.21, 9.47, -2.41, 0.72, 0.81, -1);
      } else if (crew) {
        loft([
          [4.52, 2.18, 6.13, -7.19, 0.69],
          [12.7, 2.59, 6.43, -7.2, 0.94],
          [13.06, 2.8, 6.54, -7.26, 1.24, brass],
          [14.03, 2.66, 6.41, -7.21, 0.91]
        ], 5325363, 8);
        for (const s of [-1, 1]) {
          band([[-9.23, 4.92, 3.28 * s, 0.67], [-9.99, 13.5, 3.28 * s, 0.63]], black, -1);
          buckle(-10.11, 11.12, 3.28 * s, 0.79, 0.75, -1);
        }
      } else if (!light) {
        const h = 17.42;
        loft([
          [4.03, 2.35, 5.82, x, 0.69],
          [5.29, 3.55, 6.16, x, 1.05],
          [h - 4.27, 3.58, 6.25, x, 0.7],
          [h - 3.69, 3.94, 6.45, x, 1.23],
          [h, 3.31, 6.12, x, 1.05]
        ], bag, 8);
        for (const s of [-1, 1]) {
          band([
            [-11.32, 4.6, s * 3.8, 0.68],
            [-11.78, h - 4.4, s * 3.8, 0.68],
            [-11.86, h - 3.3, s * 3.8, 0.68],
            [-11.46, h, s * 3.8, 0.66]
          ], white, -1);
          buckle(-12.1, h - 3.84, s * 3.77, 0.88, 0.85, -1);
          band([[-11.47, 4.74, s * 3.8, 0.62], [-11.94, 8.05, s * 3.8, 0.71]], white, -1);
          band([[-12.33, h - 3.62, s * 4.22, 0.24], [-12.61, h - 3.99, s * 2.34, 0.24], [-12.65, h - 4.24, 0, 0.18]], brass, -1);
        }
        for (const f of [5.31, 6.11]) {
          band([
            [-11.19, f, 4.82, 0.2],
            [-12.2, f, 2.13, 0.19],
            [-12.36, f, 0, 0.19],
            [-12.2, f, -2.13, 0.19],
            [-11.19, f, -4.82, 0.2]
          ], bag === black ? hide : black, -1);
        }
        if (gren) {
          loft([
            [5.82, 1.36, 3.02, -12.49, 0.71],
            [9.18, 1.62, 3.34, -12.57, 0.96],
            [10.26, 1.89, 3.56, -12.57, 1.31],
            [11.4, 1.44, 3.17, -12.43, 0.83]
          ], black, 6);
          stud(-14.47, 9.08, 0, 1.2, -1, gold);
        }
        const t = gren || guard ? gold : trimMetal;
        stud(-12.57, 14.17, 0, 1.55, -1, t);
        if (gren) band([[-12.33, 14.93, 0, 1], [-12.26, 16.2, 0.32, 0.95], [-12.01, 17.33, -0.07, 0.02]], gold, -1);
        if (guard) for (const s of [-1, 1]) band([[-12.62, 13.86, 0, 0.72], [-12.39, 14.77, 1.32 * s, 0.57], [-12, 15.53, 2.77 * s, 0.09]], gold, -1);
      } else {
        for (const s of [-1, 1]) band([[-4.76, 3.17, -s * 2.99, 0.7], [-5.51, 12, 0.28 * s, 0.76], [-4.58, 18.37, 4 * s, 0.76]], belt || hide, -1);
      }
      if (!militia && !crew) {
        const z = light ? -13.83 : -19.78;
        loft([
          [-8.8, 2, 2, x, 0.72],
          [-8.12, 2.6, 2.71, x, 1.06],
          [-6.59, 2.49, 2.62, x, 1.1],
          [0, 2.64, 2.94, x, 0.93],
          [6.59, 2.49, 2.62, x, 1.14],
          [8.12, 2.6, 2.71, x, 1.03],
          [8.8, 2, 2, x, 0.71]
        ], wool, 6, z, 3, true);
        for (const s of [-1, 1]) {
          loft([[s * 4.3 - 0.65, 2.82, 2.96, x, 0.62], [s * 4.3 + 0.65, 2.82, 2.96, x, 1.2]], hide, 6, z, 0, true);
          buckle(x - 2.81, -z, s * 4.29, 0.78, 0.89, -1);
          let last;
          for (let j = 0; j <= 12; j++) {
            const t = j * 0.74, r = 0.29 + 0.116 * j;
            const row = [-0.18, 0.18].map((k) => vertex(x + (r + k) * Math.cos(t), -z + (r + k) * Math.sin(t), s * 8.87, wool, k < 0 ? 0.39 : 1.29));
            if (last) strip(last, row);
            last = row;
          }
        }
      }
    }
    save("coat");
    if (command) {
      loft([
        [-3.91, 0.69, 0.65, 0, 0.83, brass],
        [-3.41, 1.16, 1.13, 0, 1.29, gold],
        [-2.41, 0.83, 0.83],
        [2.43, 0.87, 0.81],
        [2.9, 1.17, 1.16, 0, 1.2, gold]
      ], hide, 7);
      loft([
        [-3.67, 0.52, 0.5, 0.43, 0.67],
        [-2.82, 1.31, 0.52, 1.79, 1.26],
        [-2.12, 0.59, 0.48, 3.04, 0.91],
        [1.78, 0.51, 0.47, 3.29, 1.19],
        [2.99, 0.68, 0.58, 3.03, 0.86]
      ], gold, 6);
      loft([
        [2.22, 2.39, 1.49, 0.31, 0.7, brass],
        [2.72, 3.49, 1.67, 0.48, 1.21],
        [3.29, 3.14, 0.99, 0.43, 1.03],
        [3.84, 1.19, 0.67, 0, 0.67, brass]
      ], gold, 8);
      const steel = 11583688;
      loft([
        [3.49, 1.11, 0.47, 0, 0.58],
        [6.07, 1.04, 0.37, 0, 1.38],
        [19.91, 0.97, 0.32, 0.32, 0.83],
        [28.14, 0.97, 0.27, 1.33, 1.41],
        [31.48, 0.78, 0.23, 2.11, 0.89],
        [35.47, 0.03, 0.04, 3.86, 1.51]
      ], steel, 4);
      save("sabre");
    }
    if (highland) {
      const columns = 32, levels = [0, 0.145, 0.255, 0.28, 0.435, 0.56, 0.7, 0.73, 0.86, 0.964, 1], cuts = [];
      const warp = [1594944, 1786685, 1126456, 1650505, 1061191, 993082, 1398083, 1265719];
      const fill = [1321022, 1325111, 6451798, 1656388, 534328, 1717844, 6647885, 1067835, 1520710, 531756];
      for (let i = 0; i < columns; i++) {
        const a = i * tau / columns, c = Math.cos(a), s = Math.sin(a);
        const u = Math.min(i, columns - i) * 4 / columns, sign = i < columns / 2 ? 1 : -1;
        const edge = Math.PI * Math.max(0, Math.min(1, u - 0.5));
        const w = 0.5 + Math.min(u, 2 - u, 0.5) * sign;
        const fold = (i & 1 ? -0.35 : 0.42) * (c > 0.73 ? 0.18 : 1);
        const fullness = levels.map((t) => Math.sin(t * Math.PI) * 0.88 + t * fold);
        cuts.push({ c, s, w, x: 4.6 * Math.cos(edge), z: sign * 4.85 * Math.sin(edge), fullness });
        const thread2 = new T.Color(warp[(i + 1) % warp.length]);
        for (let j = 0; j < levels.length - 1; j++) {
          const color = new T.Color(fill[j]).lerp(thread2, j === 2 || j === 6 ? 0.64 : 0.52);
          const h = j * columns + i, k = j * columns + (i + 1) % columns;
          for (const point of [h, k, h + columns, h + columns, k, k + columns]) {
            const shade = (point & 1 ? 0.77 : 1.23) * (j === levels.length - 2 ? 0.67 : 1);
            idx.push(point);
            col.push(shade * color.r, shade * color.g, shade * color.b);
          }
        }
      }
      kit.kilt = { color: new Float32Array(col), index: new Uint16Array(idx), cuts, levels };
      col.length = idx.length = 0;
      loft([
        [-8.53, 0.49, 1.53, 6.33, 0.7],
        [-7.42, 0.95, 2.92, 6.18, 0.97],
        [-4.24, 1.16, 3.16, 5.95, 1.2],
        [-3.85, 1.21, 3.2, 5.88, 0.7, black],
        [-2.33, 0.97, 2.77, 5.67, 1, hide]
      ], 14667690, 7);
      for (const k of [-1, 0, 1]) {
        band([[7.25, -4.16, 1.51 * k, 0.2], [7.33, -7.65, 1.72 * k, 0.38]], black);
        stud(7.25, -4.12, 1.51 * k, 0.38);
      }
      for (const s of [-1, 1]) band([[5.91, 1.11, 2.83 * s, 0.23], [5.97, -2.73, 1.7 * s, 0.31]], black);
      save("sporran");
    }
    const sleeve = eastern && light ? white : coat;
    loft([
      [-1.27, 1.73, 1.87, 0, 0.68],
      [0.12, 2.63, 2.62, -0.16, 1.12],
      [2.7, 2.56, 2.45, 0, 0.65],
      [3.6, 3.02, 2.85, 0.06, 1.12],
      [8.9, 3.38, 3.22, 0.24, 0.96],
      [11.74, 3.58, 3.32, 0.04, 1.13],
      [14.42, 1.48, 1.58, 0, 0.8]
    ], sleeve, 6);
    if (!militia) {
      loft(
        [[9.53, 3.54, 3.41, 0.21, 0.65], [10.37, 3.64, 3.47, 0.16, 1.15]],
        guard || gren ? braid : trim,
        7,
        0,
        0
      );
      for (const s of [-1, 1]) {
        let last;
        for (const [y, x, r] of [[4.27, 0.1, 2.56], [7.22, 0.2, 2.73], [9.65, 0.2, 2.93]]) {
          const row = [-0.24, 0.24].map((k) => vertex(x + s * k, y, r * s, guard ? gold : trim, k < 0 ? 0.61 : 1.28));
          if (last) strip(last, row);
          last = row;
        }
        if (officer || guard || gren) {
          for (const y of [5.84, 7.13]) {
            let prev;
            for (const [x, dy, z] of [[-1.38, 0.79, 2.77], [0.13, 0, 2.94], [1.78, 0.79, 2.79]]) {
              const row = [-0.19, 0.19].map((k) => vertex(x, y + s * k + dy, z * s, piping, k < 0 ? 0.77 : 1.23));
              if (prev) strip(prev, row);
              prev = row;
            }
          }
        }
      }
    }
    if (officer) for (const y of [5.43, 6.6]) band([[2.11, y + 0.84, -2.28, 0.28], [3.57, y, 0, 0.32], [2.11, y + 0.84, 2.28, 0.28]], gold);
    save("sleeve");
    loft([
      [0.68, 1.73, 1.78, 0, 0.67],
      [1.26, 2.21, 2.17],
      [3.57, 2.39, 2.41, 0, 1.08],
      [4.14, 2.45, 2.51, 0, 1.31, trimMetal],
      [4.46, 2.06, 2.1, 0, 0.68, sleeve],
      [8.36, 2.67, 2.63, 0.09, 1.09, sleeve],
      [11.08, 2.6, 2.55, 0, 0.83, sleeve],
      [13.15, 1.71, 1.75, 0, 0.85, sleeve]
    ], trim, 6);
    loft([[1.17, 2.32, 2.31, 0, 0.71], [1.75, 2.37, 2.39, 0, 1.35]], thread, 7, 0, 0);
    if (!militia) {
      const tab = guard ? trim : coat;
      band([[2.53, 1.64, 0, 0.89], [2.65, 4.28, 0, 1.02], [2.83, 6.41, 0, 0.95], [2.86, 7.58, 0, 0.06]], tab);
      for (const s of [-1, 1]) band([
        [2.38, 1.57, s * 0.92, 0.16],
        [2.55, 4.29, s * 1.06, 0.2],
        [2.68, 6.39, s * 0.95, 0.21],
        [2.87, 7.55, 0, 0.18]
      ], piping);
    }
    for (const y of [2.23, 3.87, 5.67]) stud(y < 3 ? 2.59 : y < 5 ? 2.77 : 2.92, y, 0, 0.44);
    if (guard || officer) loft([[4.92, 2.38, 2.32, 0, 0.85], [5.41, 2.52, 2.44, 0, 1.41]], gold, 7, 0, 0);
    save("cuff");
    const full = eastern ? 1.25 : militia ? 1.11 : 1;
    if (highland) {
      loft([
        [-1.45, 2.21, 2.06, 0.14, 0.64],
        [0.21, 2.91, 2.74, 0.2, 1.07],
        [1.65, 2.68, 2.59, 0.11, 0.88],
        [2.67, 2.22, 2.09, 0, 0.58],
        [4.64, 1.52, 1.53, 0, 0.55, navy]
      ], 13338718, 7);
    } else {
      loft([
        [-1.45, 2.21, 2.06, 0.14, 0.64],
        [0.21, 2.91, 2.74, 0.2, 1.07],
        [2.67, 2.8, 2.77, 0.11, 0.71],
        [4.22, 3.25 * full, 3.08 * full, 0.09, 1.11],
        [12.53, 3.91 * full, 3.42 * full, 0.14, 1.05],
        [16.51, 3.94, 3.49, -0.33, 0.76],
        [19.2, 3.18, 2.88, -0.45, 0.62]
      ], pants, 7);
      const welt = eastern || officer ? trim : pants === white ? 12696769 : pants;
      for (const s of [-1, 1]) band([
        [0.54, 3.71, s * 3.01 * full, 0.19],
        [0.68, 11.52, s * 3.48 * full, 0.23],
        [0.58, 15.17, s * 3.62, 0.17]
      ], welt);
      if (!eastern) {
        loft([[1.45, 2.87, 2.8, 0, 0.68], [2.17, 2.96, 2.86, 0, 1.21]], pants, 7, 0, 0);
        stud(2.97, 1.82, 0, 0.37, 1, brass);
      }
    }
    save("thigh");
    const leg = highland ? red : boot;
    loft([
      [-0.72, 1.81, 1.87, -0.12, 0.64],
      [1.67, 2.32, 2.1, 0.07, 1.13],
      [2.52, 2.01, 1.9, 0.06, 0.73],
      [4.56, 2.35, 2.16, 0, 1.07],
      [10.1, 3.01, 2.69, -0.46, 1.19],
      [12.93, 2.86, 2.71, -0.2, 0.85],
      [14.68, 3.15, 3.08, -0.1, 1.17, leg, 0.72],
      [15.38, 3.07, 2.94, -0.02, 0.84, highland ? navy : boot, 0.72],
      [16.06, 2.72, 2.63, 0.02, 0.74, highland ? 13338718 : pants],
      [17.72, 2.91, 2.68, 0.18, 1.03, highland ? 13338718 : pants],
      [19.47, 2.06, 2.02, 0.27, 0.68, highland ? 13338718 : pants]
    ], leg, 6);
    if (highland) for (let i = 0; i < 3; i++) {
      const y = 2.34 + i * 3.87;
      loft([[y, 2.77, 2.89, -0.31, 0.91, white, 1.4], [y + 1.66, 3.04, 2.92, -0.23, 1.16, white, 1.4]], white, 7, 0, 0);
    }
    else {
      const strap = leg === black ? 4796970 : 3747891;
      loft([[12.36, 2.99, 2.8, -0.25, 0.64], [13.56, 3.05, 2.95, -0.2, 1.19]], strap, 7, 0, 0);
      buckle(2.91, 12.97, 0, 0.83, 0.64);
      band([[2.41, 3.21, 0, 0.36], [2.71, 10.16, 0, 0.34], [2.86, 12.46, 0, 0.32]], leg === black ? hide : leg);
      for (const y of [4.52, 6.77, 8.93, 11.21]) stud(y < 6 ? 2.44 : y < 8 ? 2.59 : 2.74, y, 0, 0.46, 1, leg === black ? gold : shadow);
    }
    save("boot");
    loft([[0, 1.77, 1.75, -0.77, 0.65], [1.19, 2.11, 2.12, -0.67, 1.06]], black, 6, 0, 1);
    loft([[0.07, 2.49, 2.18, 4.14, 0.7], [1.12, 3.22, 2.38, 3.92, 1.09]], black, 6, 0, 1);
    loft([
      [0.92, 4.79, 2.19, 2.07, 0.84],
      [1.45, 5.1, 2.36, 2.13, 1.27, hide],
      [2.65, 4.56, 2.18, 2.02, 1.13],
      [3.29, 3.39, 2.04, 1.1, 0.93],
      [4.64, 2.28, 2.02, 0, 0.85]
    ], black, 7, 0, 2);
    let arch;
    for (const [y, z] of [[1.51, -2.24], [3.02, -1.94], [3.96, 0], [3.02, 1.94], [1.51, 2.24]]) {
      const edge = [-0.48, 0.48].map((k) => vertex(3.11 + k, y - 0.35 * k, z, hide, k > 0 ? 1.25 : 0.83));
      if (arch) strip(arch, edge);
      arch = edge;
    }
    save("foot");
    cache.set(key, kit);
    return kit;
  }
  return { get };
})();
