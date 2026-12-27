"use strict";
window.GloryIndies = function(k) {
  const {
    pi,
    quarter,
    p,
    tri,
    quad,
    at,
    cap,
    rect,
    link,
    box,
    round,
    panel,
    gable,
    line,
    avenue,
    paving,
    random,
    pick,
    streetTree,
    ash,
    shade,
    oak
  } = k;
  const ivory = 16049345, marble = 16774364, ochre = 15119961, brass = 14590010, leaf = 16766324, gilt = 12089379, vermilion = 11286819, lacquer = 8596771, teak = 6698274, umber = 4796455, jade = 2715233, juniper = 4092499, blue = 3426387, sand = 12821623, red = 12144437, garnet = 8729635, water = 4355191, bank = 9668455;
  const pair = [-1, 1], tau = 2 * pi;
  function repeat(n, draw) {
    for (let i = 0; i < n; i++) at(0, 0, i * tau / n, () => draw(i));
  }
  function turning(y, r, h, rows, n, colors) {
    let prior;
    for (const [t, radius, tone] of rows) {
      const ring = Array.from({ length: n }, (_, i) => {
        const a = tau * (i - 0.5) / n;
        return p(r * radius * Math.sin(a), y + h * t, r * radius * Math.cos(a));
      });
      if (prior) for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        quad(tone != null ? tone : colors[i % colors.length], prior[i], prior[j], ring[j], ring[i]);
      }
      prior = ring;
    }
    cap(colors[0], prior);
  }
  function plaza(cx, color) {
    paving(25.2);
    avenue(cx, 1, cx, 25.8, 5.2);
    avenue(cx - 19, 14, cx + 19, 14, 2.35);
    box(bank, cx, 0.15, 10, 14.4, 0.35, 8.65);
    cap(color, rect(cx, 0.535, 10, 13.87, 8.16));
    for (const s of pair) {
      cap(ivory, rect(cx + s * 6.71, 0.541, 10, 0.16, 8.07));
      cap(ivory, rect(cx, 0.541, 10 + 3.8 * s, 13.5, 0.16));
      for (let i = 0; i < 6; i++) cap(bank, rect(cx + s * 6.25, 0.544, 7.14 + i * 1.14, 0.21, 0.47));
    }
    for (let i = -2; i <= 2; i++) cap(sand, rect(cx + i * 2.1, 0.54, 10, 0.034, 7.49));
  }
  function blockhouse(x, z, h, stone, trim) {
    at(x, z, 0, () => {
      box(ash, 0, -0.26, 0, 6.62, 1.53, 4.55);
      box(stone, 0, 1, 0, 6.16, h - 1, 4.07);
      box(trim, 0, h - 0.51, 0, 6.43, 0.25, 4.34);
      box(ash, 0, h - 0.26, 0, 6.53, 0.24, 4.51);
      box(13939340, 0, h - 0.02, 0, 6.48, 0.19, 4.46);
      for (const s of [0, pi]) at(0, 0, s, () => {
        for (let i = -2; i <= 2; i++) panel(shade, i * 1.1, h - 2.45, 2.046, 0.38, 1.29);
        box(stone, 0, h + 0.17, 2, 6.49, 0.56, 0.4);
        box(trim, 0, h + 0.73, 2, 6.55, 0.14, 0.46);
      });
    });
  }
  function palm(x, z, h) {
    at(x, z, random() * tau, () => {
      round(7557433, 0, 0.18, 0, h * 0.039, h, h * 0.025, 5);
      for (let i = 0; i < 8; i++) at(0, 0, i * 2.4, () => {
        const d = h * (0.29 + random() * 0.14), tip = p(0, h * (0.88 + random() * 0.2), d);
        const trunk = p(0, h, 0), mid = p(0, h * 1.142, 0.54 * d);
        const a = p(-0.171 * d, h * 1.095, 0.47 * d), b = p(0.171 * d, h * 1.095, 0.47 * d);
        tri(7967820, trunk, a, mid);
        tri(4616519, trunk, mid, b);
        tri(juniper, mid, a, tip);
        tri(3954736, mid, tip, b);
      });
    });
  }
  function grove(sites) {
    for (const [x, z, h] of sites) streetTree(x, z, h);
  }
  function quarterRow(x, z, u, v, n, style) {
    line(x, z, u, v, (total) => {
      const step = total / n;
      for (let j = 0; j < n; j++) at((j + 0.5) * step - total / 2, (random() - 0.5) * 0.47, 0, () => {
        const w = step - 0.41, d = 2.73 + random() * 0.87, flat = style === "stone";
        const wall = flat ? pick([sand, 15720902, 13077857, 13605228]) : pick([12292192, oak, teak, 13471839]);
        const h = flat ? 2.85 + random() * 2.89 : 2.14 + random() * 1.32;
        box(ash, 0, -0.18, 0, w + 0.21, 1, d + 0.23);
        box(wall, 0, 0.74, 0, w, h - 0.74, d);
        box(flat ? ivory : umber, 0, h - 0.28, 0, w + 0.35, 0.34, d + 0.38);
        if (flat) {
          box(12752227, 0, h + 0.06, 0, w, 0.13, d);
          box(wall, (w - 1.79) * 0.44, h + 0.18, -0.4, 1.46, 0.54, 1.5);
          box(ivory, (w - 1.79) * 0.44, h + 0.72, -0.4, 1.64, 0.14, 1.61);
        } else {
          const tile = pick(style);
          gable(tile, h + 0.05, w + 0.52, d + 0.58, 1.67, 0.61);
          box(umber, 0, h + 1.72, 0, w - 0.53, 0.18, 0.26);
        }
        for (const a of [0, pi]) at(0, 0, a, () => {
          panel(umber, 0, 0.75, d / 2 + 0.025, 0.86, h * 0.52);
          for (const s of pair) panel(blue, s * w * 0.297, h * 0.56, d / 2 + 0.026, 0.56, 0.72);
          if (flat && h > 4.5) for (const i of [-1, 0, 1]) panel(shade, i * w * 0.28, h - 1.3, d / 2 + 0.025, 0.42, 0.75);
        });
      });
    });
  }
  function district(rows, style) {
    for (const row of rows) quarterRow(...row, style);
  }
  function stream(x, z, u, v, w) {
    line(x, z, u, v, (d) => {
      cap(bank, rect(0, 0.493, 0, d + 0.33, w + 0.81));
      cap(3429722, rect(0, 0.495, 0, d + 0.27, w + 0.24));
      cap(water, rect(0, 0.499, 0, d + 0.19, w - 0.11));
      for (let i = 0; i < 12; i++) cap(pick([5671050, 8232850]), rect(
        (random() - 0.5) * (d - 2),
        0.504,
        (random() - 0.5) * (w - 0.65),
        0.64 + random() * 0.95,
        0.07
      ));
    });
  }
  function forebridge(cx, z, stone, trim) {
    box(ash, cx, 0.04, z, 6.5, 0.51, 4.82);
    box(stone, cx, 0.55, z, 6.12, 0.16, 4.84);
    for (const s of pair) {
      const x = cx + 2.98 * s;
      box(trim, x, 0.71, z, 0.23, 0.64, 4.81);
      for (let i = -2; i <= 2; i++) {
        box(stone, x, 0.71, z + i * 1.17, 0.41, 1.06, 0.41);
        round(trim, x, 1.77, z + i * 1.17, 0.33, 0.44, 0.086, 5);
      }
    }
  }
  function ogee(x, y, z, w, h, color) {
    const arch = [p(x - w / 2, y, z), p(x + w / 2, y, z)];
    for (let i = 0; i <= 8; i++) {
      const a = i * pi / 8;
      arch.push(p(x + Math.cos(a) * w * 0.5, y + h * (0.63 + 0.224 * Math.sin(a) + 0.146 * (1 - Math.abs(Math.cos(a)))), z));
    }
    cap(color, arch);
  }
  function cupola(y, r, fluted) {
    round(marble, 0, y, 0, r * 0.84, r * 0.37, r * 0.78, 12);
    round(gilt, 0, y + r * 0.35, 0, 0.84 * r, 0.105 * r, 0.84 * r, 12);
    turning(
      y + 0.455 * r,
      r,
      r * 1.25,
      [[0, 0.78], [0.21, 0.95], [0.4, 1], [0.55, 0.932], [0.74, 0.677], [0.95, 0.24], [1, 0.13]],
      fluted ? 32 : 10,
      fluted ? [marble, marble, 15725036, 9343626] : [marble]
    );
    round(brass, 0, y + r * 1.69, 0, r * 0.245, r * 0.24, r * 0.083);
    round(gilt, 0, y + r * 1.93, 0, 0.091 * r, 0.4 * r, 0.023 * r, 6);
  }
  function pavilion(y, r) {
    round(garnet, 0, y, 0, r * 1.07, 0.31, r * 0.98);
    repeat(6, () => box(ivory, 0, y + 0.31, r * 0.61, 0.16 * r, 1.14 * r, 0.16 * r));
    round(marble, 0, y + 0.31 + 1.14 * r, 0, r * 1.06, 0.18, r * 1.03);
    cupola(y + 0.49 + 1.14 * r, 0.73 * r, false);
  }
  function minaret() {
    round(garnet, 0, 0, 0, 1.79, 3.28, 1.56, 12);
    for (let i = 0; i < 3; i++) {
      const y = 3.27 + 4.63 * i, r = 1.34 - 0.133 * i;
      turning(y, r, 4.42, [[0, 1], [1, 0.89]], 12, [red, red, ivory]);
      round(marble, 0, y + 4.08, 0, r * 0.93, 0.31, r * 1.29, 12);
      round(garnet, 0, y + 4.39, 0, r * 1.3, 0.26, r * 1.32, 12);
    }
    pavilion(17.18, 1.58);
  }
  function delhi() {
    plaza(0, 14202762);
    avenue(-15.5, -16, -16, 17, 2.58);
    avenue(16, -16, 15, 17, 2.28);
    at(0, -11.46, 0, () => {
      box(garnet, 0, -0.2, 0, 25.18, 3.37, 10.6);
      box(ivory, 0, 3.14, 0, 25.66, 0.42, 10.85);
      box(red, 0, 3.54, 0, 20.8, 5.35, 7.75);
      box(marble, 0, 8.84, 0, 21.38, 0.57, 8.09);
      for (const side of [0, pi]) at(0, 0, side, () => {
        for (let i = -4; i <= 4; i++) {
          ogee(2.29 * i, 3.66, 3.9, 2.05, 4.54, ivory);
          ogee(2.29 * i, 3.66, 3.93, 1.57, 4.16, shade);
        }
      });
      for (const s of pair) {
        at(6.8 * s, 0, 0, () => cupola(9.4, 2.56, true));
        at(11.73 * s, 2.19, 0, minaret);
        at(9.83 * s, -3.68, 0, () => pavilion(9.41, 1.09));
      }
      cupola(9.4, 3.84, true);
      box(garnet, 0, 3.54, 3.21, 6.52, 8.53, 2.12);
      box(marble, 0, 12.07, 3.21, 6.94, 0.49, 2.55);
      ogee(0, 3.64, 4.301, 5.6, 7.82, marble);
      ogee(0, 3.64, 4.34, 4.92, 7.24, garnet);
      ogee(0, 3.64, 4.38, 4.32, 6.93, shade);
      for (const s of pair) at(s * 3.1, 3.11, 0, () => pavilion(12.58, 0.86));
      for (let i = 0; i < 7; i++) box(i % 2 ? red : ivory, 0, 0.46, 5.61 + i * 0.48, 7.55, 3.1 - i * 0.438, 0.52);
    });
    box(red, 0, 0, 0, 34.1, 4.65, 3.49);
    box(ivory, 0, 4.65, 0, 34.54, 0.28, 3.75);
    box(garnet, 0, 0, 0.25, 11.8, 8.63, 4.28);
    box(ivory, 0, 8.53, 0.25, 11.9, 0.23, 4.53);
    ogee(0, 0.49, 2.409, 5.3, 7.05, ivory);
    ogee(0, 0.49, 2.442, 4.7, 6.6, red);
    ogee(0, 0.49, 2.48, 4.1, 6.24, umber);
    box(red, 0, 8.04, 2.46, 11.27, 0.18, 0.37);
    box(red, 0, 7.53, 2.43, 10.43, 0.27, 0.26);
    panel(shade, 0, 0.49, 2.51, 0.094, 5.91);
    for (const s of pair) {
      for (const y of [1.12, 2.53, 3.94]) box(11040317, s * 0.95, y, 2.49, 1.71, 0.089, 0.16);
      for (const y of [1.31, 4.4]) {
        ogee(3.16 * s, y, 2.421, 0.95, 2.48, 13669988);
        ogee(3.16 * s, y + 0.05, 2.45, 0.73, 2.27, shade);
      }
    }
    for (let i = -2; i <= 2; i++) at(i * 1.68, 0.35, 0, () => pavilion(8.72, 0.786));
    for (const s of pair) {
      for (const x of [5.68, 17.9]) at(s * x, 0.11, 0, () => {
        const h = x < 10 ? 8.41 : 5.69;
        round(garnet, 0, 0, 0, 2.45, h, 2.17);
        round(red, 0, h - 0.17, 0, 2.17, 0.41, 2.56);
        round(ivory, 0, h + 0.24, 0, 2.51, 0.28);
        repeat(8, () => ogee(0, h - 3.35, 2.129, 0.68, 2.34, shade));
        pavilion(h + 0.52, 1.89);
      });
      for (let i = 0; i < 8; i++) box(red, s * (7.97 + i * 1.07), 4.93, 0, 0.68, 0.92, 3.4);
      for (let i = 0; i < 4; i++) ogee(s * (8.82 + i * 2.05), 1, 1.765, 1.11, 2.21, garnet);
    }
    blockhouse(-11, 0, 6.24, red, ivory);
    district([
      [-20, -10, -19, -3, 2],
      [19, -3, 20, -10, 2],
      [-10, -20, 10, -20, 4],
      [-22, 6, -19, 14, 2],
      [19, 13, 22, 6, 2],
      [-10, 5, -10, 15, 2],
      [10, 15, 10, 5, 2],
      [-15, 17, -4, 21, 3],
      [4, 21, 15, 17, 3]
    ], "stone");
    grove([
      [-19, 4, 5.1],
      [-15, 15, 4.66],
      [15, 14, 6.12],
      [18, -14, 4.82],
      [8, 17.41, 3.77],
      [-5.7, 18.2, 3.55],
      [-15, -15, 5.1]
    ]);
    palm(-13, 5, 5.76);
    palm(13, 4, 6.44);
  }
  function roof(y, w, d, rise, tile, trim, flare = 0.55, finial = false) {
    function belt(level, lift, width, depth) {
      const u = width * 0.5, v = depth * 0.5;
      return [
        [-u, v, 1],
        [-0.66 * u, v, 0.24],
        [0, v, 0],
        [0.66 * u, v, 0.24],
        [u, v, 1],
        [u, 0, 0.18],
        [u, -v, 1],
        [0.66 * u, -v, 0.24],
        [0, -v, 0],
        [-0.66 * u, -v, 0.24],
        [-u, -v, 1],
        [-u, 0, 0.18]
      ].map(([x, z, k2]) => p(x, level + lift * k2, z));
    }
    const outer = belt(y, flare, w, d);
    link(trim, belt(y - 0.235, flare, w, d), outer);
    const waist = belt(y + rise * 0.294, flare * 0.67, w - d * 0.39, d * 0.493);
    const top = belt(y + rise, flare * 0.22, w - d * 0.79, 0.14);
    link(tile, outer, waist);
    link(tile, waist, top);
    if (w > 7) {
      let between = function(a, b, t) {
        return [a[0] * (1 - t) + b[0] * t, a[1] * (1 - t) + b[1] * t + 0.038, a[2] * (1 - t) + b[2] * t];
      };
      const seam = tile === jade ? 4623479 : tile === brass ? leaf : tile === 9844521 ? red : 15774538;
      for (const side of [0, 6]) for (let i = side; i < side + 4; i++) {
        const n = Math.ceil(w * (i - side === 0 || i - side === 3 ? 0.17 : 0.33) / 0.78);
        for (let j = 0; j < n; j++) {
          const t = j / n, v = t + 0.125 / n;
          for (const [lo, hi] of [[outer, waist], [waist, top]]) {
            const a = (u) => between(lo[i], lo[i + 1], u);
            const b = (u) => between(lo[i], hi[i + 1], u);
            const c = (u) => between(hi[i], hi[i + 1], u);
            quad(seam, a(t), a(v), b(v), b(t));
            quad(seam, b(t), b(v), c(v), c(t));
          }
        }
      }
    }
    box(trim, 0, y + rise - 0.065, 0, w - d * 0.72, 0.285, 0.38);
    for (const s of pair) {
      const a = s * (w - d * 0.75) / 2;
      tri(trim, p(a, y + rise - 0.06, 0.13), p(a + s * 0.27, y + rise + 0.87, 0), p(a - s * 0.43, y + rise + 0.2, 0.06));
      for (const f of pair) {
        const x = s * w * 0.5, z = f * d * 0.5;
        const ridge = (xx, yy, zz) => [p(xx - s * 0.131, yy + 0.087, zz), p(xx, yy + 0.087, zz - f * 0.134)];
        const [l, r] = ridge(x, y + flare, z), [u, v] = ridge(s * (w - d * 0.39) / 2, y + rise * 0.294 + 0.67 * flare, z * 0.493);
        const crest = p(a, y + rise + 0.175, 0);
        if (f * s > 0) {
          quad(trim, l, r, v, u);
          tri(trim, u, v, crest);
        } else {
          quad(trim, r, l, u, v);
          tri(trim, v, u, crest);
        }
        if (finial) round(trim, x, y + flare, z, 0.178, 0.74, 0.023, 5);
      }
    }
  }
  function hall(y, w, d, h, body, post, trim, n) {
    box(body, 0, y, 0, w - 1.1, h, d - 1.18);
    box(trim, 0, y, 0, w + 0.31, 0.25, d + 0.28);
    box(trim, 0, y + h - 0.23, 0, w + 0.11, 0.25, d + 0.03);
    for (const a of [0, pi]) at(0, 0, a, () => {
      for (let i = 0; i < n; i++) {
        const x = w * ((i + 0.5) / n - 0.5);
        panel(shade, x, y + 0.32, d / 2 - 0.558, w * 0.67 / n, h - 0.8);
        panel(post, x, y + 0.36, d / 2 - 0.534, 0.117, h - 0.95);
      }
      for (let i = 0; i <= n; i++) {
        const x = w * (i / n - 0.5);
        box(post, x, y + 0.23, d / 2 - 0.1, 0.226, h - 0.27, 0.23);
        box(trim, x, y + h - 0.61, d / 2 - 0.1, 0.356, 0.29, 0.38);
      }
    });
    for (const s of pair) for (let i = 1; i < 4; i++) box(post, s * w * 0.5, y + 0.23, d * (i / 4 - 0.5), 0.224, h - 0.29, 0.22);
  }
  function stair(y, h, w, z, n, stone) {
    for (let i = 0; i < n; i++) {
      const level = h * (n - i) / n;
      box(stone, 0, y, z + i * 0.42, w, level, 0.43);
      for (const s of pair) box(ivory, s * w * 0.5, y, z + i * 0.42, 0.3, level + 0.42, 0.43);
    }
  }
  function needle(y, r, h, bells) {
    turning(y, r, h, [
      [0, 0.59],
      [0.048, 1],
      [0.106, 0.81],
      [0.159, 0.9],
      [0.215, 0.56],
      [0.272, 0.69],
      [0.345, 0.42],
      [0.45, 0.31],
      [0.79, 0.09],
      [1, 0.02]
    ], 10, [leaf, gilt, brass, brass, brass]);
    if (bells) for (let i = 0; i < 4; i++) round(brass, 0, y + h * (0.46 + 0.081 * i), 0, r * (0.44 - 0.08 * i), h * 0.033, r * (0.26 - 0.05 * i));
  }
  function stupa(y, r, h, burmese) {
    round(ash, 0, y, 0, r * 1.22, 0.6, r * 1.22, 12);
    const n = burmese ? 16 : 12;
    turning(y + 0.6, r, h, [
      [0, 1.12],
      [0.06, 1.09],
      [0.09, 0.926, gilt],
      [0.115, 0.962, leaf],
      [0.182, 0.784],
      [0.205, 0.823, leaf],
      [0.225, 0.733],
      [0.32, 0.632],
      [0.43, 0.356],
      [0.485, 0.329],
      [0.511, 0.546, leaf],
      [0.542, 0.484],
      [0.595, 0.357],
      [0.62, 0.446, leaf],
      [0.781, 0.201],
      [0.935, 0.084],
      [1, 0.034]
    ], n, [brass, 15842639]);
    for (let j = 0; j < 6; j++) round(leaf, 0, y + 0.6 + h * (0.65 + j * 0.043), 0, r * (0.411 - j * 0.048), 0.196, r * (0.353 - j * 0.043), n);
    if (burmese) {
      for (let i = 0; i < 3; i++) round(brass, 0, y + 0.6 + h * (0.921 + 0.038 * i), 0, r * (0.185 - i * 0.035), h * 0.032, r * 0.052, 10);
      round(leaf, 0, y + 0.58 + h, 0, 0.132, 1.43, 0.018, 5);
    }
  }
  function galleries(x, z, u, v, stone, tiles) {
    line(x, z, u, v, (w) => {
      box(stone, 0, 0.24, 0, w, 2.45, 1.65);
      for (const side of [0, pi]) at(0, 0, side, () => {
        const n = Math.round(w / 1.63);
        for (let j = 0; j < n; j++) panel(umber, w * ((j + 0.5) / n - 0.5), 1, 0.84, 0.737, 0.96);
      });
      box(umber, 0, 2.68, 0, w + 0.2, 0.23, 1.95);
      gable(tiles, 2.91, w + 0.52, 2.26, 1.14, 0.76);
      box(brass, 0, 4, 0, w - 0.51, 0.18, 0.26);
    });
  }
  function longboat(x, z, a) {
    at(x, z, a, () => k.afloat(0.499, [1, 0, 0], () => {
      const stem = (u, left) => p(u * 2.63, 0.77 + 0.64 * u * u, left * 0.66 * (1 - u * u));
      const keel = (u) => p(u * 2.3, 0.24, 0);
      for (let i = -3; i < 3; i++) {
        const a2 = i / 3, b = (i + 1) / 3;
        quad(teak, stem(a2, 1), stem(b, 1), stem(b, -1), stem(a2, -1));
        quad(teak, keel(a2), keel(b), stem(b, 1), stem(a2, 1));
        quad(teak, keel(b), keel(a2), stem(a2, -1), stem(b, -1));
      }
      for (let j = -1; j <= 1; j++) box(ochre, 0.61 * j, 0.86, 0, 0.17, 0.18, 0.84);
      gable(11171145, 1.03, 1.67, 1.1, 0.484, 0);
    }));
  }
  function sanctuary() {
    box(ivory, 0, 0, 0, 14.45, 2.32, 8.38);
    box(gilt, 0, 2.32, 0, 14.82, 0.32, 8.66);
    hall(2.64, 13.6, 7.82, 5.18, vermilion, ivory, brass, 7);
    for (let j = 0; j < 3; j++) {
      const x = 7.96 - j * 1.83, d = 5.52 - j * 0.87, y = 7.8 + j * 1.22, h = 5.36 + j * 0.43;
      const eave = (s, f, b) => p(f * x, y + h * b, s * d * (1 - b));
      for (const s of pair) {
        for (const f of pair) {
          let strip = function(tone, lo, hi) {
            if (f * s > 0) quad(tone, b(lo), a(lo), a(hi), b(hi));
          };
          const a = (c) => eave(s, f, c), b = (c) => eave(s, -f, c);
          strip(leaf, 0, 0.084);
          strip(jade, 0.084, 0.31);
          strip(ochre, 0.31, 0.36);
          strip(vermilion, 0.36, 0.91);
          strip(brass, 0.91, 1);
          const flare = p(f * (x + 0.34), y + 0.83, s * (d + 0.54));
          const corner = p(f * (x - 0.37), y, s * d);
          const peak = p(f * (x + 0.06), y + h + 0.21, 0);
          if (f * s > 0) tri(leaf, corner, flare, peak);
          else tri(leaf, flare, corner, peak);
        }
      }
      for (const f of pair) {
        const l = p(f * x, y, d), r = p(f * x, y, -d), tip = p(f * x, y + h, 0);
        if (f > 0) tri(gilt, l, r, tip);
        else tri(gilt, r, l, tip);
        at(f * (x + 0.038), 0, f * quarter, () => {
          tri(red, p(-d * 0.8, y + 0.26, 0), p(d * 0.8, y + 0.26, 0), p(0, y + 0.9 * h, 0));
          for (let i = -2; i <= 2; i++) panel(leaf, d * i * 0.211, y + 0.56, 0.034, 0.29, h * (0.65 - 0.217 * Math.abs(i)));
        });
        const base = p(f * x, y + h, 0), a = p(f * (x + 0.36), y + h + 0.69, 0), b = p(f * (x + 0.84), y + h + 1.78, 0);
        tri(leaf, base, a, b);
        tri(leaf, b, a, base);
        round(brass, x * f, y + h, 0, 0.284, 1.57, 0.015, 5);
      }
    }
  }
  function bangkok() {
    plaza(-2, 14797473);
    stream(17.22, -17.52, 19.47, 13.84, 5.07);
    avenue(13.11, -15.62, 15.03, 13.41, 1.94);
    longboat(17.72, -8.44, 1.46);
    longboat(18.85, 4.63, 1.39);
    longboat(20.14, 9.17, 1.61);
    at(-8.43, -8.58, quarter, sanctuary);
    at(6.14, -6.56, 0, () => {
      box(ivory, 0, 0.07, 0, 11.51, 1.78, 9.3);
      hall(1.85, 9.7, 7.51, 4.52, ivory, vermilion, brass, 5);
      stair(0.46, 1.42, 3.22, 4.8, 4, ochre);
      for (let i = 0; i < 3; i++) {
        roof(6.45 + i * 1.88, 13.3 - 2.47 * i, 9.69 - 2.06 * i, 3.35, jade, leaf, 0.67, true);
      }
      round(ivory, 0, 13.52, 0, 1.77, 1.36, 1.49, 8);
      needle(14.78, 2.16, 10.67, true);
    });
    at(0.66, -16.81, 0, () => stupa(0.37, 3.63, 16.08, false));
    for (const [x, z] of [[9.51, -14.72], [-17.11, -5.41], [-17.84, -10.25]]) at(x, z, 0.29, () => {
      round(ivory, 0, 0.14, 0, 1.73, 1.57, 1.63);
      turning(1.67, 1.74, 9.21, [[0, 0.99], [0.17, 0.86], [0.29, 0.94, gilt], [0.42, 0.81], [0.53, 0.89, brass], [0.72, 0.66], [0.93, 0.37], [1, 0.09]], 10, [ivory, ochre]);
      needle(10.88, 0.49, 1.52, false);
    });
    galleries(-14, 2, -5.41, 2, ivory, jade);
    galleries(1.4, 2, 12, 2, ivory, jade);
    blockhouse(-14, 3, 5.82, ivory, brass);
    for (const x of [-6.1, 2.06]) at(x, 2, 0, () => needle(3.61, 1.35, 5.06, false));
    for (const x of [10, 13.45]) palm(x, 4.39, 5.9);
    district([
      [-22, -6, -21, 2, 2],
      [-20, 4, -17, 13, 2],
      [-12, 6.96, -12, 14.61, 2],
      [9, 15, 9, 8, 2],
      [-15, 16, -6, 21, 2],
      [2, 22, 11, 19, 2],
      [-6, -20, 4, -21, 2]
    ], [teak, 9849143, 10970176, red]);
    grove([[-19, 1.04, 5.1], [-14.44, -14, 3.64], [-11, 17, 3.52], [5.33, 17.66, 4.83], [13, -12.4, 3.26]]);
    palm(-16.32, 7, 6.38);
    palm(12.85, 10.45, 6.11);
    palm(-3.77, -16.32, 6.48);
  }
  function pyatthat(y, w, n) {
    let level = y;
    for (let i = 0; i < n; i++) {
      const size = w * (1 - 0.68 * i / n), rise = 0.197 * size + 0.37;
      box(teak, 0, level - 0.27, 0, size * 0.64, rise + 0.54, size * 0.64);
      box(gilt, 0, level + 0.03, 0, size * 0.69, 0.26, size * 0.69);
      roof(level + 0.48, size, size * 0.984, rise, i % 2 ? gilt : brass, leaf, 0.27 + 0.035 * size, true);
      level += rise * 0.78 + 0.61;
    }
    needle(level - 0.13, 0.92, 3.71, true);
  }
  function mandalay() {
    plaza(0, 13609850);
    stream(-20, 16.72, 20, 16.72, 3.77);
    forebridge(0, 16.72, oak, teak);
    box(garnet, 0, 0.06, -6.47, 20.12, 1.94, 12.4);
    box(ochre, 0, 1.97, -6.47, 20.54, 0.26, 12.67);
    at(0, -7.03, 0, () => {
      hall(2.23, 18.64, 10.66, 4.21, vermilion, teak, leaf, 9);
      for (let i = 0; i < 2; i++) roof(
        6.56 + 1.56 * i,
        21.41 - 2.09 * i,
        13.3 - 2.4 * i,
        2.91,
        9844521,
        leaf,
        0.73,
        true
      );
      pyatthat(9.38, 10.31, 7);
    });
    for (const s of pair) at(s * 7.98, -4.23, 0, () => {
      pyatthat(8.01, 4.84, 3);
      for (let i = 0; i < 3; i++) {
        const x = -s * (1.7 + 1.71 * i);
        box(lacquer, x, 2.21, 5.16, 0.27, 3.15, 0.27);
        round(leaf, x, 5.36, 5.16, 0.87, 0.62, 0.14);
      }
    });
    at(0, 0, 0, () => stair(0.48, 1.76, 5.19, -0.17, 6, 9917236));
    at(12.62, -10.88, 0.08, () => {
      box(ivory, 0, 0.13, 0, 8.58, 1.72, 8.58);
      stupa(1.85, 3.41, 17.13, true);
      for (const s of pair) for (const f of pair) at(s * 3.51, f * 3.51, 0, () => needle(1.85, 0.66, 3.81, false));
    });
    at(-14.04, -9.46, 0.26, () => {
      hall(0.42, 6.83, 9.45, 4.22, teak, vermilion, brass, 4);
      at(0, 0, quarter, () => roof(4.7, 11.71, 8.31, 2.57, juniper, leaf, 0.58, true));
      pyatthat(6.39, 6.13, 3);
    });
    for (const s of pair) {
      line(s * 4, 2, s * 18, 2, (w) => {
        box(lacquer, 0, 0.07, 0, w, 3.54, 1.97);
        box(ochre, 0, 2.76, 0, w, 0.2, 2.11);
        for (let i = 0; i < 12; i++) {
          const x = w * ((i + 0.5) / 12 - 0.5);
          box(vermilion, x, 3.47, 0, 0.87, 0.92, 1.91);
          gableAt(x, 4.33, 0.91, 1.89, 0.57);
        }
      });
      at(s * 17.39, 2, 0, () => {
        box(garnet, 0, 0.25, 0, 4.03, 4.33, 4.03);
        hall(4.58, 3.62, 3.62, 1.91, teak, vermilion, leaf, 2);
        pyatthat(6.48, 5.45, 3);
      });
      at(s * 4.59, 2, 0, () => {
        box(garnet, 0, 0.38, 0, 1.74, 4.93, 2.27);
        round(brass, 0, 5.31, 0, 1.13, 1.27, 0.29);
      });
    }
    function gableAt(x, y, w, d, r) {
      at(x, 0, 0, () => gable(red, y, w, d, r, 0.26));
    }
    blockhouse(-11, 2, 6.36, vermilion, ochre);
    district([
      [-21, 6, -18, 12, 2],
      [-15, 6, -14, 13, 2],
      [14, 13, 15, 6, 2],
      [19, 13, 21, 6, 2],
      [-15, -16, -5, -20, 3],
      [-3, -20, 8, -20, 3],
      [19, -7, 21, -1, 2],
      [-21, -7, -20, -1, 2],
      [-14, 19.57, -5, 21.63, 2],
      [5, 21.63, 14, 19.57, 2]
    ], [teak, 7419684, 11627337]);
    grove([
      [-8.61, 6.77, 4.84],
      [8.15, 13.73, 4.01],
      [19.69, -12.57, 4.75],
      [-5.84, -14.52, 3.67],
      [0.49, -15.89, 4.1],
      [6.7, -14.61, 3.97]
    ]);
    palm(-12, 10.3, 6.45);
    palm(10, 6.74, 6.68);
    palm(19.28, -2.38, 5.25);
  }
  function hue() {
    plaza(0, 13221020);
    stream(-19.22, 16.91, 19.22, 16.91, 4.18);
    forebridge(0, 16.91, ivory, lacquer);
    for (const s of pair) for (let i = 0; i < 9; i++) {
      const x = s * (5.48 + random() * 12.9), z = 15.41 + 2.87 * random();
      round(6394447, x, 0.505, z, 0.42, 0.021, 0.39, 5);
      if (i % 3 === 1) round(15383736, x, 0.526, z, 0.058, 0.24, 0.129, 6);
    }
    function crest(y, span) {
      round(brass, 0, y, 0, 0.49, 0.61, 0.39);
      for (const s of pair) for (let i = 0; i < 9; i++) {
        const a = i / 8, x = s * (0.94 + a * span), h = y + 0.31 + 0.24 * Math.cos(a * tau * 2);
        box(jade, x, y - 0.18, 0, span / 8 + 0.053, h - y + 0.37, 0.32);
        round(6591618, x, h + 0.16, 0, 0.21, 0.28, 0.056, 5);
        if (!i) box(jade, x, h + 0.09, 0, 0.51, 0.59, 0.37);
      }
    }
    at(0, -12.14, 0, () => {
      box(ash, 0, 0.08, 0, 22.73, 1.86, 8.45);
      box(12955019, 0, 1.93, 0, 23.14, 0.33, 8.63);
      hall(2.25, 20.62, 7.82, 4.66, lacquer, vermilion, ochre, 11);
      roof(6.9, 24.33, 10.74, 3, 13993763, 9658411, 0.83);
      hall(8.63, 17.33, 4.1, 1.36, lacquer, ochre, brass, 9);
      roof(9.87, 20.42, 7.53, 3.56, 14259512, ochre, 0.61, true);
      crest(13.66, 4.76);
      stair(0.46, 1.81, 4.98, 4.47, 6, ivory);
    });
    for (const s of pair) {
      galleries(s * 13.79, -14.63, s * 13.79, -2.14, vermilion, jade);
      galleries(s * 18.18, 3.41, s * 18.18, 13.11, ivory, jade);
      at(s * 10.42, 0.99, quarter, () => {
        box(8877672, 0, 0.26, 0, 9.73, 4.23, 5.28);
        box(ivory, 0, 4.48, 0, 10.34, 0.32, 5.53);
        if (s < 0) {
          hall(4.8, 8.75, 4.49, 2.65, lacquer, vermilion, brass, 5);
          roof(7.52, 10.63, 5.84, 2.04, jade, 5407864, 0.44);
        } else {
          at(2.88, 0, 0, () => {
            box(8877672, 0, 0, 0, 5.77, 4.82, 4.55);
            hall(4.8, 4.02, 4.31, 2.57, lacquer, vermilion, brass, 3);
            roof(7.41, 5.84, 5.48, 2.21, jade, 5407864, 0.53);
          });
        }
      });
    }
    box(8877672, 0, -0.14, -0.97, 33.33, 4.97, 4.16);
    box(12102550, 0, 4.81, -0.97, 34.02, 0.39, 4.59);
    for (const s of [-1, 0, 1]) {
      const x = s * 4.36;
      ogee(x, 0.48, 1.135, s ? 2.54 : 3.13, s ? 3.45 : 4.13, ivory);
      ogee(x, 0.48, 1.174, s ? 2.03 : 2.63, s ? 3.12 : 3.8, shade);
    }
    at(0, -0.97, 0, () => {
      hall(5.21, 17.33, 4.18, 2.46, lacquer, vermilion, brass, 11);
      roof(7.78, 18.4, 5.89, 1.83, jade, juniper, 0.61);
      hall(9.26, 9.11, 3.79, 2.06, vermilion, teak, ochre, 5);
      roof(11.35, 11.37, 5.57, 2.39, ochre, 14059308, 0.62, true);
      crest(13.84, 2.42);
      for (const s of pair) at(7.36 * s, 0, 0, () => roof(9.46, 5.44, 4.51, 1.79, jade, 5213297, 0.45));
    });
    blockhouse(12, 3, 6.17, 10851969, ivory);
    box(11904137, 0, 4.33, 1.18, 16.45, 0.27, 0.32);
    for (const s of pair) {
      const x = s * 2.24;
      box(11904137, x, 0.57, 1.18, 0.38, 3.23, 0.3);
      box(10039588, x, 3.8, 1.18, 0.72, 0.28, 0.42);
      box(ochre, x, 4.08, 1.18, 0.81, 0.18, 0.51);
      box(9142899, s * 14.86, 0, 0.26, 3.4, 4.8, 4.88);
      box(ivory, s * 14.86, 4.8, 0.26, 3.5, 0.41, 5.07);
    }
    district(
      [
        [-19.38, -10.39, -20, 3, 3],
        [20.63, 3.76, 19.24, -10.46, 3],
        [-10, -18.96, 10, -18.96, 4],
        [-13, 19.52, -3.91, 21.83, 2],
        [3.91, 21.83, 13, 19.52, 2]
      ],
      [6706760, 5263175, 7100484]
    );
    for (const s of pair) {
      for (const z of [8.19, 11.13, 13.61]) streetTree(s * 9.13, z, 3.37 + random() * 0.8);
      palm(s * 16.82, -8.13, 6.12);
      palm(s * 15.23, 6.61, 5.84);
      for (const i of [0, 1]) box(juniper, s * 12.94, 0.39, 9.04 + i * 3.45, 4.68, 0.43, 2.45);
    }
  }
  return { delhi, bangkok, mandalay, hue };
};
