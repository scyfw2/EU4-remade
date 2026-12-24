"use strict";
window.GloryRiverside = function(k) {
  const {
    pi,
    quarter,
    p,
    at,
    tri,
    quad,
    rect,
    cap,
    round,
    box,
    gable,
    panel,
    pick,
    random,
    line,
    paving,
    streetTree,
    avenue,
    arch,
    brass,
    oak,
    pane
  } = k;
  const milk = 16773070, lime = 14863773, cream = 16767633, red = 11617836, clay = 13200195, dark = 4400928, timber = 8601643, ash = 9931131, grey = 6710374, slate = 4344149, copper = 5276278, moss = 4743486, glass = 2569794;
  function square() {
    paving(25);
    avenue(-17, 10, 17, 10, 3.1);
    avenue(0, 2, 0, 26, 3.6);
    for (const side of [-1, 1]) avenue(8 * side, -12, 8 * side, 16, 1.95);
    box(ash, 0, 0.29, 10, 16, 0.24, 10);
    cap(14862756, rect(0, 0.55, 10, 15.6, 9.6));
    for (let z = 6; z <= 14; z += 2) {
      for (let x = -7; x <= 7; x += 2) cap(pick([13351061, 14469028, 14797223]), rect(x, 0.555, z, 1.97, 1.96));
    }
  }
  function dome(x, y, z, r, tint, bulb = false) {
    let level = y, rad = r;
    const curve = bulb ? [[0.16, 1.08], [0.42, 1.14], [0.68, 1.04], [0.98, 0.77], [1.26, 0.34], [1.53, 0.08]] : [[0.21, 0.976], [0.46, 0.883], [0.675, 0.749], [0.865, 0.523], [0.98, 0.29], [1, 0.06]];
    for (const [h, s] of curve) {
      round(tint, x, level, z, rad, y + h * r - level, s * r, 14);
      level = y + h * r;
      rad = r * s;
    }
    round(brass, x, level, z, r * 0.16, r * 0.28, r * 0.1);
    round(brass, x, level + r * 0.28, z, r * 0.068, r * 0.61, 0.014, 6);
  }
  function openings(n, y, width, z, h, trim = milk) {
    const step = width / n;
    for (let j = 0; j < n; j++) {
      const x = step * (j - (n - 1) * 0.5);
      panel(trim, x, y - 0.09, z, step * 0.68, h + 0.18);
      panel(pane, x, y, z + 0.035, step * 0.48, h);
      panel(trim, x, y, z + 0.06, 0.072, h);
      box(trim, x, y - 0.11, z, step * 0.73, 0.14, 0.33);
    }
  }
  function arcade(x, z, width, n, h, y, trim) {
    const step = width / n;
    at(x, z, 0, () => {
      box(trim, 0, y + h, 0, width + 0.44, 0.3, 1.88);
      for (let i = 0; i <= n; i++) {
        const x2 = (i - n * 0.5) * step;
        round(trim, x2, y, 0.55, 0.235, h, 0.183, 6);
        for (const dy of [0, h - 0.34]) box(trim, x2, y + dy, 0.55, 0.62, 0.34, 0.62);
      }
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5 - n * 0.5) * step, r = 0.5 * step - 0.15;
        at(u, 0.53, 0, () => arch(0, y + h - r * 1.15, r, 0.32, trim, trim));
      }
    });
  }
  function terrace(x, z, w, d, h, color, n = 4) {
    at(x, z, 0, () => {
      box(ash, 0, -0.25, 0, w + 0.65, 1, d + 0.45);
      box(color, 0, 0.75, 0, w, h - 1.08, d);
      for (const a of [0, pi]) at(0, 0, a, () => {
        openings(n, 1.23, w - 0.64, d / 2 + 0.01, 1.72);
        openings(n, 3.7, w - 0.67, d / 2 + 0.01, 1.58);
      });
      box(milk, 0, 3.19, 0, w + 0.19, 0.24, d + 0.19);
      box(milk, 0, h - 0.33, 0, w + 0.68, 0.33, d + 0.68);
      for (const s of [-1, 1]) {
        box(color, 0, h, s * d * 0.49, w, 0.48, 0.24);
        box(milk, s * w * 0.49, h, 0, 0.25, 0.55, d);
      }
    });
  }
  function palm(x, z, h) {
    at(x, z, random() * pi, () => {
      round(oak, 0, -0.4, 0, 0.26, h + 0.4, 0.137, 6);
      for (let j = 0; j < 9; j++) at(0, 0, j * 2.4, () => {
        const a = p(0, h, 0), t = p(0, h + 0.46 + random() * 0.58, 1.11), b = p(0, h - 0.87 + random(), 2.64);
        const l = p(-0.45, h + 0.2, 1.25), r = p(0.45, h + 0.22, 1.25);
        const c = pick([4481081, 5336895, 7439432]);
        tri(c, a, l, t);
        tri(c, t, l, b);
        tri(moss, a, t, r);
        tri(moss, t, b, r);
      });
    });
  }
  function houses(plots, roofs, walls, shutters = false) {
    for (const [x, z, a, w, d, h] of plots) at(x, z, a, () => {
      const color = pick(walls), tile = pick(roofs);
      box(ash, 0, -0.24, 0, w + 0.33, 0.92, d + 0.32);
      box(color, 0, 0.68, 0, w, h - 0.68, d);
      box(dark, 0, h - 0.18, 0, w + 0.68, 0.23, d + 0.63);
      gable(tile, h + 0.05, w + 0.85, d + 0.91, d * 0.32, w * 0.16);
      box(tile, 0, h + d * 0.31, 0.01, w * 0.74, 0.24, 0.26);
      for (const yaw of [0, pi]) at(0, 0, yaw, () => {
        const face = d * 0.5 + 0.013;
        for (let i = -1; i <= 1; i++) {
          panel(i === 0 ? dark : glass, i * w * 0.29, i === 0 ? 0.66 : 1.22, face, w * 0.17, i === 0 ? 2.15 : 1.19);
          if (shutters) for (const s of [-1, 1]) panel(copper, i * w * 0.29 + w * s * 0.11, 1.17, face + 0.06, w * 0.052, 1.33);
        }
        if (h > 4.2) openings(3, 3.17, w - 0.37, face, Math.min(1.29, h - 3.61), shutters ? milk : timber);
      });
    });
  }
  const alleys = [
    [-19.9, -8, -0.9, 6, 4, 3.5],
    [-17.6, -13.4, -0.51, 6, 4, 4.85],
    [-11.9, -17.2, -0.34, 5.3, 4, 4.2],
    [-5.45, -19.42, -0.23, 6.6, 5.3, 5.1],
    [2.6, -20.2, 0.07, 6.6, 4, 3.2],
    [10, -18.2, 0.3, 5.3, 4.1, 4.34],
    [16.2, -14.12, 0.73, 5, 4, 5.1],
    [20.2, -8.6, 1.16, 6.2, 4.7, 4.4],
    [21.89, -1.15, 1.45, 7.2, 4.23, 3.8],
    [-21.77, -0.62, -1.31, 6.37, 4.78, 4.61],
    [-21.07, 6.56, -1.73, 6.23, 3.57, 3.64],
    [21, 6.21, 1.83, 5.85, 4, 4.97]
  ];
  const fronts = [
    [-16.7, 12.36, -0.71, 6.4, 4.92, 4.86],
    [-11.33, 16.73, -0.51, 5.5, 4.5, 4.5],
    [-6.02, 21.44, -0.34, 6.02, 3.83, 3.91],
    [6.3, 21.2, 0.21, 5.94, 4.4, 4.63],
    [12, 16.85, 0.57, 6.08, 4.82, 4.03],
    [17.93, 12.62, 0.99, 5.68, 4.28, 3.22]
  ];
  function chhatri(x, y, z, r) {
    round(cream, x, y, z, r, 0.27, r, 8);
    for (let j = 0; j < 8; j++) at(x, z, pi * j / 4, () => round(milk, 0, y + 0.26, r * 0.72, 0.119, r * 1.05, 0.113, 5));
    const h = y + 0.26 + r * 1.05;
    round(red, x, h, z, r * 1.12, 0.23, r * 0.86);
    dome(x, h + 0.23, z, r * 0.74, lime, true);
  }
  function indore() {
    square();
    houses(alleys.concat(fronts), [red, timber, clay], [cream, 14589020, 11691329]);
    at(0, -5.3, 0, () => {
      box(11234372, 0, 0, 0, 15.2, 8.86, 10.21);
      for (const s of [-1, 1]) {
        round(cream, s * 7.12, 0.27, 4.66, 1.72, 9.53, 1.52, 10);
        for (let j = 0; j < 4; j++) round(red, s * 7.12, 1.18 + j * 2.67, 4.66, 1.77, 0.31, 1.76, 10);
        chhatri(s * 7.12, 9.8, 4.66, 1.85);
        for (let i = 0; i < 3; i++) openingsAt(s * 4.16, 1 + i * 2.61, 5.13);
      }
      function openingsAt(x, y, z) {
        at(x, z, 0, () => openings(2, y, 3.05, 0, 1.55, cream));
      }
      box(dark, 0, 0.42, 5.14, 4.89, 6.2, 0.54);
      at(0, 5.56, 0, () => arch(0, 4.2, 2.31, 0.6, cream, milk));
      for (const s of [-1, 1]) {
        box(cream, s * 2.36, 0.46, 5.66, 0.47, 3.8, 0.88);
        for (let j = 0; j < 4; j++) panel(brass, s * 1.05, 1.11 + j * 0.8, 5.47, 1.72, 0.078);
      }
      openings(5, 7.36, 6.9, 5.2, 1.07, cream);
      for (let j = 0; j < 4; j++) {
        const w = 13.55 - 1.9 * j, d = 9.25 - 1.18 * j, y = 8.75 + 2.73 * j;
        box(red, 0, y, 0, w + 1.6, 0.43, d + 1.57);
        box(dark, 0, y + 0.43, 0, w, 2.35, d);
        for (const a of [0, pi]) at(0, 0, a, () => {
          for (let i = 0; i <= 8 - j; i++) box(cream, (i / (8 - j) - 0.5) * w, y + 0.36, d / 2, 0.21, 2.48, 0.29);
          box(12935725, 0, y + 0.43, d / 2, w, 0.73, 0.4);
          box(brass, 0, y + 1.12, d / 2, w, 0.12, 0.46);
          box(cream, 0, y + 2.38, d / 2, w, 0.22, 0.43);
        });
      }
      gable(timber, 19.65, 10.4, 7.35, 1.72, 2.4);
      chhatri(0, 21.1, 0, 1.91);
    });
    for (const x of [-12, 12]) {
      terrace(x, 1, 7, 6, 6.3, 14721621);
      arcade(x, 4.72, 7, 3, 3, 0.43, cream);
      terrace(x, -8.2, 6.6, 7.52, 5.93, 13530182);
      chhatri(x, 5.93, -8.2, 2.91);
      streetTree(x, 8.59, 4.98);
    }
    for (const x of [-6.1, 6.1]) streetTree(x, 16.82, 4.2);
  }
  function guangzhou() {
    square();
    houses(alleys, [slate, grey, 5526867], [14471352, 13419959, ash]);
    at(-4.63, -6.18, 0.13, () => {
      round(ash, 0, 0, 0, 6.17, 1.21, 5.96);
      round(milk, 0, 1.21, 0, 5.74, 0.38, 5.49);
      for (let j = 0; j < 7; j++) {
        const y = 1.59 + 3.18 * j, r = 3.95 - j * 0.337;
        round(12014130, 0, y, 0, r, 2.83, r - 0.15);
        for (let i = 0; i < 8; i++) at(0, 0, i * pi / 4, () => {
          panel(dark, 0, y + 0.57, 0.925 * r, 0.38 * r, 1.46);
          box(cream, 0, y + 0.5, 0.934 * r, 0.51 * r, 0.18, 0.56);
          for (const s of [-1, 1]) box(timber, s * r * 0.304, y, 0.9 * r, 0.16, 2.47, 0.17);
          const a = p(-0.46 * (r + 1), y + 2.55, r + 1), b = p(0.46 * (r + 1), y + 2.55, r + 1);
          const m = p(0, y + 2.15, r + 1.18), l = p(-0.36 * r, y + 3.28, r * 0.8), q = p(0.36 * r, y + 3.28, r * 0.8);
          tri(slate, a, m, l);
          tri(4610395, l, m, q);
          tri(slate, m, b, q);
          tri(grey, l, p(-r * 0.36 - 0.28, y + 3.3, r * 0.8), a);
        });
        round(dark, 0, y + 2.04, 0, r + 1.27, 0.18, r + 1.2);
      }
      round(brass, 0, 23.82, 0, 0.72, 3.95, 0.06);
      for (let j = 0; j < 5; j++) round(brass, 0, 24.18 + j * 0.46, 0, 0.91 - j * 0.111, 0.17, 0.73 - j * 0.111);
    });
    terrace(12, 1, 8.63, 7.06, 7.1, 14662531);
    arcade(12, 5.28, 8.56, 4, 3, 0.45, milk);
    houses(
      [[10.61, -8, 0.22, 9, 5.49, 4.35], [-13.2, 0.98, 0, 8.61, 6.21, 5.36], [-13.9, 7.59, 0, 7.91, 4.22, 3.79]],
      [grey, slate],
      [lime, milk]
    );
    for (const x of [-12.82, 12.82]) {
      terrace(x, 13.74, 10.8, 5.4, 6.3, x < 0 ? 14857575 : milk, 5);
      arcade(x, 17.22, 10.73, 5, 3, 0.45, milk);
      for (let i = 0; i < 3; i++) box(i === 1 ? milk : red, x - 3 + i * 3, 3.63, 17.12, 3, 0.14, 1.54);
    }
    box(ash, 0, 0.12, 18.99, 32, 0.42, 1.72);
    box(4684417, 0, 0.08, 21.74, 26, 0.32, 3.81);
    box(oak, 0, 0.4, 21.74, 3.61, 0.28, 5.1);
    for (const x of [-8.24, 7.65]) at(x, 21.55, (random() - 0.5) * 0.3, () => {
      box(timber, 0, 0.42, 0, 5.6, 0.51, 1.53);
      box(dark, 0, 0.93, 0, 5, 0.15, 1.33);
      box(cream, 0, 1.08, 0, 2.4, 0.91, 1.22);
      gable(slate, 1.99, 2.7, 1.58, 0.53, 0.18);
      for (const s of [-1, 1]) tri(timber, p(s * 2.63, 0.42, 0.75), p(s * 2.98, 1.27, 0), p(s * 2.63, 0.42, -0.75));
    });
    for (const [x, z] of [[2.81, -2.16], [5.82, -11.1], [-7, 5], [-17.4, 3.48], [12, 9]]) streetTree(x, z, 4.18);
  }
  function kolkata() {
    square();
    houses(alleys.concat(fronts), [clay, red, grey], [milk, lime, 15124883], true);
    terrace(0, -7.6, 16, 10, 9.24, 15185503, 7);
    box(lime, 0, 6.11, -7.6, 16.55, 0.39, 10.55);
    round(milk, 0, 9.24, -7.6, 4.01, 2.05, 3.93, 18);
    for (let j = 0; j < 14; j++) at(0, -7.6, j * pi / 7, () => panel(glass, 0, 9.65, 3.94, 0.81, 1.15));
    round(ash, 0, 11.27, -7.6, 4.21, 0.3, 4.28, 18);
    dome(0, 11.57, -7.6, 4.15, copper);
    for (const x of [-12, 12]) {
      terrace(x, 1, 7.97, 5.7, 6.3, cream);
      terrace(x, -10.22, 6.88, 5.71, 7.51, cream);
      arcade(x, 4.31, 7.97, 3, 2.89, 0.54, milk);
      for (let i = 0; i < 3; i++) palm(x + (x > 0 ? 1 : -1) * 3.61, 7.25 + i * 2.64, 6.8);
    }
    for (let j = 0; j < 6; j++) box(lime, 0, 0.36 + j * 0.17, 3.62 - j * 0.45, 10, 0.21, 0.53);
    box(ash, 0, 0, -0.53, 10.56, 1.42, 3.47);
    for (let i = -5; i <= 5; i += 2) {
      round(milk, i, 1.42, 0.66, 0.38, 7.24, 0.27, 9);
      for (const y of [1.42, 8.2]) box(milk, i, y, 0.66, 0.95, 0.52, 0.87);
    }
    box(milk, 0, 8.71, -0.64, 11.87, 0.77, 4.51);
    at(0, -0.5, quarter, () => gable(ash, 9.48, 4, 11.87, 2.08));
    tri(cream, p(-5.91, 9.44, 1.73), p(5.91, 9.44, 1.73), p(0, 12.03, 1.73));
    for (const x of [-7.11, 7.11]) for (let z = 5; z < 16; z += 4.14) streetTree(x, z, 3.05);
    at(11.94, 9.82, 0, () => {
      box(milk, 0, 0.13, 0, 4.26, 7.8, 4.26);
      for (let i = 0; i < 4; i++) at(0, 0, quarter * i, () => {
        panel(glass, 0, 5.2, 2.15, 1.11, 1.91);
      });
      box(lime, 0, 7.93, 0, 4.84, 0.51, 4.84);
      round(milk, 0, 8.44, 0, 2.16, 3.28, 1.39);
      round(slate, 0, 11.72, 0, 1.56, 6.82, 0.055);
      round(brass, 0, 18.52, 0, 0.18, 0.54, 0.07);
    });
  }
  function manila() {
    square();
    houses(alleys.concat(fronts), [red, timber, clay], [13862746, milk, lime], true);
    terrace(-12, 1, 7.75, 6.19, 6.3, 15249513);
    arcade(-12, 4.64, 7.74, 3, 3, 0.42, milk);
    box(lime, 0, 0.33, -7.12, 12.59, 8.94, 16.94);
    at(0, -7.12, quarter, () => gable(red, 9.27, 17.72, 13.52, 3.73, 0));
    round(cream, 0, 9.22, -10.66, 5.74, 3.36, 5.36, 16);
    dome(0, 12.58, -10.66, 5.31, 5404025);
    box(milk, 0, 0.38, 1.52, 13.35, 9.84, 1.38);
    tri(cream, p(-6.56, 10.21, 2.21), p(6.56, 10.21, 2.21), p(0, 14.36, 2.21));
    for (const x of [-5.92, -2.26, 2.26, 5.92]) {
      box(12095333, x, 0.4, 2.32, 0.67, 9.48, 0.55);
      for (const y of [1.1, 5.55, 9.67]) box(milk, x, y, 2.42, 1.06, 0.47, 0.86);
    }
    for (const i of [-1, 0, 1]) {
      const x = i * 4.17, h = i ? 3.43 : 4.23;
      box(dark, x, 0.54, 2.35, 2.56, h, 0.22);
      at(x, 2.59, 0, () => arch(0, h - 0.63, 1.33, 0.41, lime, cream));
    }
    const disc = (angle, r, z) => p(Math.cos(angle) * r, 8.06 + Math.sin(angle) * r, z);
    for (let j = 0; j < 18; j++) {
      const t = j * pi / 9, u = (j + 1) * pi / 9;
      tri(j % 2 ? glass : red, p(0, 8.06, 2.48), disc(t, 1.64, 2.48), disc(u, 1.64, 2.48));
      quad(12554583, disc(t, 1.64, 2.48), disc(t, 1.94, 2.48), disc(u, 1.94, 2.48), disc(u, 1.64, 2.48));
    }
    for (const side of [-1, 1]) at(side * 7.76, -1.88, 0, () => {
      for (let i = 0; i < 3; i++) {
        const w = 4.44 - i * 0.52, y = i * 5.12;
        box(13473123, 0, y, 0, w, 5.12, w);
        box(milk, 0, y + 4.57, 0, w + 0.56, 0.55, w + 0.56);
        for (let j = 0; j < 4; j++) at(0, 0, quarter * j, () => {
          panel(dark, 0, y + 1.32, w / 2 + 0.02, 1.42, 2.3);
          for (const s of [-1, 1]) box(cream, s * (w * 0.5 - 0.26), y, w / 2, 0.45, 4.72, 0.42);
        });
      }
      dome(0, 15.36, 0, 1.87, red);
      box(brass, 0, 18.8, 0, 0.14, 1.84, 0.14);
      box(brass, 0, 19.89, 0, 1.26, 0.15, 0.14);
    });
    for (const s of [-1, 1]) {
      line(3 * s, 23, 18 * s, 16.67, (len) => {
        box(ash, 0, -0.4, 0, len, 3.48, 1.66);
        box(lime, 0, 3.08, 0, len, 0.36, 1.89);
      });
      round(ash, 16 * s, -0.27, 17.44, 3.67, 3.77, 3.13, 6);
      round(lime, 16 * s, 3.5, 17.44, 3.33, 0.67, 3.21, 6);
      for (let j = 0; j < 3; j++) palm(s * (10.4 + j * 2.57), 7.92 + j % 2 * 1.66, 6.19 + random() * 2);
    }
    houses([[14.1, 1.68, 0.22, 7.14, 5.11, 5.4], [-13.5, -7.39, 0.23, 5.7, 5.4, 4.5], [14, -7.8, -0.13, 5.8, 6.2, 5.3]], [red, clay], [cream, milk], true);
  }
  return { indore, guangzhou, kolkata, manila };
};
