"use strict";
window.GloryEast = function(k) {
  const {
    pi,
    quarter,
    ash,
    shade,
    brass,
    iron,
    pane,
    beams,
    stone,
    oak,
    slate,
    random,
    pick,
    p,
    at,
    tri,
    quad,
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
    streetTree,
    fringe,
    terrace
  } = k;
  const cream = 15588543, alabaster = 16773076, gold = 13867058, red = 11094582, copper = 4224368, lead = 6256777, basalt = 4537399;
  const tau = 2 * pi, signs = [-1, 1];
  function around(n, f, offset = 0) {
    for (let j = 0; j < n; j++) at(0, 0, j * tau / n + offset, () => f(j));
  }
  function turn(y, r, h, profile, n, colors, twist = 0) {
    let last;
    for (const [level, radius] of profile) {
      const ring = Array.from({ length: n }, (_, i) => {
        const a = (i - 0.5) * tau / n + twist * level;
        return p(Math.sin(a) * radius * r, y + level * h, Math.cos(a) * radius * r);
      });
      if (last) for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        quad(colors[i % colors.length], last[i], last[j], ring[j], ring[i]);
      }
      last = ring;
    }
    cap(colors[0], last);
  }
  function opening(x, y, z, w, h, c = shade, pointed = false) {
    const a = w * 0.5, spring = y + h - a * (pointed ? 1.55 : 1);
    const ring = [p(x - a, y, z), p(x + a, y, z)];
    for (let i = 0; i <= 6; i++) {
      const b = i * pi / 6;
      ring.push(p(x + Math.cos(b) * a, spring + a * (Math.sin(b) + (pointed ? 0.55 * (1 - Math.abs(Math.cos(b))) : 0)), z));
    }
    cap(c, ring);
  }
  function wall(x, z, u, v, h, color) {
    line(x, z, u, v, (w) => {
      box(ash, 0, -0.22, 0, w + 0.33, 1.48, 1.87);
      box(color, 0, 1.16, 0, w, h - 1, 1.56);
      box(cream, 0, h - 0.42, 0, w + 0.13, 0.23, 1.68);
      box(basalt, 0, h + 0.1, 0, w + 0.2, 0.19, 1.89);
      const n = Math.ceil(w / 1.21);
      for (let i = 0; i < n; i++) box(color, w * ((i + 0.5) / n - 0.5), h + 0.24, 0, w * 0.68 / n, 0.98, 1.61);
    });
  }
  function cross(y) {
    round(gold, 0, y, 0, 0.24, 0.37, 0.15, 6);
    box(brass, 0, y + 0.28, 0, 0.115, 1.51, 0.12);
    box(brass, 0, y + 1.15, 0, 1.12, 0.14, 0.12);
    box(brass, 0, y + 1.58, 0, 0.56, 0.11, 0.1);
  }
  function crescent(y, r = 0.41) {
    round(gold, 0, y, 0, 0.21, 0.91, 0.1, 6);
    round(brass, 0, y + 0.69, 0, 0.26, 0.27, 0.14, 6);
    const tip = (i, s) => p(r * Math.sin(i * pi / 7) * s, y + 0.91 + r * (1 - Math.cos(i * pi / 7) * s), 0);
    for (let i = -5; i < 5; i++) {
      const lo = 0.57 + 0.012 * i * i, hi = 0.57 + 0.012 * (i + 1) * (i + 1);
      quad(brass, tip(i, 1), tip(i + 1, 1), tip(i + 1, hi), tip(i, lo));
    }
  }
  function rows(lots) {
    for (const [x, z, u, v, d, n, h] of lots) terrace(x, z, u, v, d, n, h);
  }
  function grove(coords) {
    for (const [x, z, h] of coords) streetTree(x, z, h);
  }
  function moscow() {
    paving(25.6);
    for (const a of [[-6, 24, -1, -24, 5.3], [-23, 15, 23, 5, 2.6], [-19, -8, 17, -15, 2.34], [10, 23, 24, -8, 2.45]]) avenue(...a);
    at(6.15, -4.68, -0.23, saintBasil);
    at(-13, -5, 0.27, spasskaya);
    wall(-16, -4, -24, 3, 5.8, red);
    wall(-10, -6, -8, -18.7, 6.25, red);
    for (const [x, z, h] of [[-8, -18.7, 7.45], [-24, 3, 6.9]]) at(x, z, 0.28, () => {
      round(red, 0, -0.1, 0, 1.86, h, 1.69);
      round(cream, 0, h - 0.52, 0, 1.8, 0.36);
      round(red, 0, h - 0.16, 0, 1.97, 0.86);
      round(copper, 0, h + 0.7, 0, 2.15, 4.65, 0.19);
      round(gold, 0, h + 5.35, 0, 0.19, 0.93, 0.07, 5);
      around(8, () => panel(shade, 0, h - 1.69, 1.61, 0.47, 0.84));
    });
    at(-16.3, -12.7, 0.32, () => {
      box(cream, 0, 0.21, 0, 6.6, 6.57, 4.35);
      gable(4876650, 6.78, 7.24, 4.93, 1.46, 1.73);
      for (const side of signs) {
        round(cream, side * 2, 6.66, 0, 1.26, 2.6);
        round(copper, side * 2, 9.26, 0, 1.52, 0.62, 0.87);
      }
      drum(7.6, 1.53, 2.8, alabaster);
      onion(10.5, 1.91, [gold, brass], 0);
    });
    at(20.37, -2.41, -1.39, () => {
      box(cream, 0, 0.11, 0, 19.4, 5.24, 4.53);
      box(ash, 0, 0.28, 0, 19.7, 0.52, 4.82);
      gable(copper, 5.35, 20.31, 5.13, 1.76, 1.64);
      for (const side of [0, pi]) at(0, 0, side, () => {
        box(alabaster, 0, 3.43, 2.35, 19.53, 0.23, 0.44);
        for (let i = -5; i <= 5; i++) {
          opening(i * 1.72, 0.79, 2.29, 1.31, 2.45, basalt);
          panel(pane, i * 1.72, 3.85, 2.29, 0.74, 1.05);
        }
      });
    });
    rows([
      [-5, -21, 9, -22, 4.3, 3, 3],
      [11, -20, 18, -14, 4, 2, 3],
      [-4, -16.4, 7, -16.76, 3.7, 3, 2],
      [-21, 6.8, -10, 2.4, 4, 3, 3],
      [-20, 12.36, -10, 8.29, 4.22, 3, 3],
      [-15, 18.55, -9, 14.87, 4, 2, 2],
      [0.33, 22.74, 13, 18.21, 4, 3, 2],
      [-0.43, 15.64, 10.6, 12.62, 4, 3, 2],
      [17.73, 15.6, 21.16, 8.49, 3.57, 2, 3]
    ]);
    for (const [x, z, a] of [[-7.12, 4, 0.24], [9.77, 9.28, -0.19], [18, -14.45, 0.54]]) at(x, z, a, () => {
      box(cream, 0, 0.12, 0, 2.4, 2.16, 2.17);
      gable(copper, 2.24, 2.81, 2.58, 1.11, 0.42);
      panel(beams, 0, 0.38, 1.12, 1.03, 1.46);
    });
    at(-8.42, 9.62, 0.11, () => {
      for (let i = 0; i < 3; i++) at(0, i * 2.36, 0, () => {
        box(beams, 0, 0.34, 0, 2.18, 1.71, 2.17);
        gable(copper, 2.05, 2.88, 2.33, 1.03, 0.34);
        panel(oak, 0, 0.47, 1.11, 1.41, 1.28);
      });
    });
    fringe(26.25);
    grove([
      [-12, 12, 3.6],
      [1, 10, 3.1],
      [4, 9.6, 3.45],
      [7, 9.1, 3.6],
      [-22, -7, 4.16],
      [-20, -10, 5],
      [-4, 16, 3.3],
      [-4.47, 20, 3.7],
      [-7.51, 21.04, 3.8],
      [12, 16, 3.5],
      [24, 3, 4],
      [23, -7, 4],
      [-5, -10, 4]
    ]);
  }
  function drum(y, r, h, color) {
    round(color, 0, y, 0, r, h, r, 12);
    round(cream, 0, y, 0, 1.1 * r, 0.24, 1.12 * r, 12);
    around(6, () => {
      opening(0, y + 0.35, r * 0.98, r * 0.49, h - 0.52, iron);
      box(cream, r * 0.43, y + 0.26, r * 0.91, 0.19, h - 0.29, 0.21);
    });
    round(cream, 0, y + h - 0.27, 0, r, 0.33, 1.11 * r, 12);
    round(copper, 0, y + h + 0.06, 0, 1.12 * r, 0.18, 1.02 * r, 12);
  }
  function onion(y, r, colors, twist) {
    const h = r * 1.47;
    turn(
      y,
      r,
      h,
      [[0, 0.75], [0.17, 0.967], [0.37, 1], [0.59, 0.82], [0.78, 0.43], [0.928, 0.16], [1, 0.094]],
      24,
      colors,
      twist
    );
    cross(y + h);
  }
  function saintBasil() {
    round(ash, 0, 0.04, 0, 10.53, 1.08, 10.3, 12);
    round(cream, 0, 1.12, 0, 10.28, 0.46, 10.24, 12);
    round(red, 0, 1.58, 0, 8.9, 3.23, 8.7, 12);
    round(copper, 0, 4.77, 0, 9.34, 0.67, 8.86, 12);
    around(12, () => {
      const face = 8.66;
      for (const x of [-1.12, 1.12]) {
        opening(x, 1.6, face, 1.73, 2.75, alabaster);
        opening(x, 1.6, face + 0.03, 1.33, 2.4, beams);
      }
      box(cream, 0, 4.25, face, 4.6, 0.32, 0.31);
    });
    round(red, 0, 4.8, 0, 3.75, 7.11, 3.36);
    for (const y of [6.3, 9.2, 11.71]) round(cream, 0, y, 0, 3.8, 0.46, 3.77);
    around(8, () => {
      box(alabaster, 1.28, 5.59, 3.21, 0.39, 6.19, 0.37);
      opening(0, 9.69, 3.38, 1.36, 1.86, shade, true);
      tri(cream, p(-1.47, 12, 3.58), p(1.47, 12, 3.58), p(0, 14.3, 3.37));
      tri(9581863, p(-1.03, 12.16, 3.62), p(1.03, 12.16, 3.62), p(0, 13.67, 3.48));
    });
    round(9716533, 0, 12.1, 0, 3.65, 1.35, 3.27);
    turn(13.45, 3.46, 8.39, [[0, 1], [0.48, 0.694], [1, 0.211]], 16, [cream, 9910828, 10109233, cream]);
    for (let j = 1; j <= 6; j++) {
      const r = 3.46 * (j < 4 ? 1 - j * 0.091 : 0.694 - (j - 3.36) * 0.132);
      round(j % 2 ? copper : cream, 0, 13.34 + j * 1.2, 0, r + 0.18, 0.27, r + 0.05, 8);
    }
    drum(21.72, 0.905, 1.48, cream);
    onion(23.42, 1.3, [gold, brass], 0.35);
    const palettes = [
      [3765587, 5735236, cream],
      [12007725, brass],
      [2190203, cream, 3299443],
      [gold, 4362635],
      [red, cream],
      [3698775, brass],
      [13190958, cream, 11284e3],
      [3636885, cream]
    ];
    around(8, (i) => {
      const major = i % 2 === 0, r = major ? 2.51 : 1.816, h = major ? 12.33 : 9.03;
      at(0, major ? 6.93 : 6.89, 0, () => {
        round(red, 0, 3.5, 0, r, h - 3.5, r * 0.83, 8);
        round(cream, 0, 5.61, 0, r * 1.016, 0.52, r * 0.94);
        round(cream, 0, h - 2.02, 0, r * 0.968, 0.32);
        around(8, () => {
          const z = r * 0.842;
          box(cream, r * 0.347, 5.81, z - 0.043, 0.21, h - 5.92, 0.27);
          opening(0, 6.21, z + 0.14, r * 0.41, h - 8.4, iron);
          tri(cream, p(-r * 0.36, h - 0.29, z), p(r * 0.36, h - 0.29, z), p(0, h + 1.09, z - 0.18));
        });
        round(4482649, 0, h - 0.12, 0, r, 0.82, r * 0.719);
        drum(h + 0.67, r * 0.72, major ? 2.62 : 1.82, alabaster);
        onion(h + (major ? 3.5 : 2.7), r * 1.015, palettes[i], i % 3 === 0 ? 1.553 : i % 3 === 1 ? 0 : -0.87);
      });
    }, 0.35);
    for (let i = 0; i < 6; i++) box(stone, 0, 0.18, 11.63 - i * 0.54, 4.19, 0.35 + i * 0.23, 0.58);
    for (const s of signs) box(cream, s * 2.18, 0.38, 10.66, 0.37, 1.23, 2.92);
  }
  function spasskaya() {
    const dial = 2370609;
    box(ash, 0, -0.3, 0, 7.57, 1.31, 7.57);
    box(red, 0, 0.93, 0, 7.15, 6.65, 7.15);
    box(cream, 0, 7.32, 0, 7.53, 0.42, 7.53);
    box(red, 0, 7.74, 0, 5.75, 5.29, 5.75);
    around(4, () => {
      opening(0, 0.5, 3.61, 3.86, 5.23, cream, true);
      opening(0, 0.5, 3.65, 3.23, 4.71, basalt, true);
      for (const s of signs) {
        box(cream, s * 2.94, 0.81, 3.59, 0.49, 6.53, 0.45);
        box(red, s * 2.52, 7.89, 2.94, 0.87, 5.58, 0.78);
        box(cream, s * 2.52, 12.56, 2.94, 1.12, 0.31, 1.04);
        round(copper, s * 2.52, 13.47, 2.94, 0.74, 2.39, 0.08, 5);
      }
      for (let j = -3; j <= 3; j++) opening(j * 0.73, 5.86, 3.6, 0.31, 1.06);
      function clock(r, z, color) {
        cap(color, Array.from({ length: 24 }, (_, i) => p(Math.cos(i * pi / 12) * r, 10.52 + Math.sin(i * pi / 12) * r, z)));
      }
      clock(2.01, 2.92, brass);
      clock(1.79, 2.95, dial);
      for (let j = 0; j < 12; j++) panel(brass, 1.51 * Math.sin(j * pi / 6), 10.37 + 1.51 * Math.cos(j * pi / 6), 2.98, 0.13, 0.27);
      tri(brass, p(-0.24, 10.5, 3), p(0.12, 10.28, 3), p(0.96, 11.67, 3));
      tri(brass, p(-0.08, 10.23, 3), p(0.21, 10.63, 3), p(-1.23, 10.93, 3));
    });
    box(cream, 0, 13, 0, 6.12, 0.43, 6.12);
    round(red, 0, 13.42, 0, 2.85, 3.74);
    around(8, () => {
      opening(0, 13.76, 2.67, 1.31, 2.91, cream, true);
      opening(0, 13.87, 2.7, 0.98, 2.51, basalt, true);
    });
    round(cream, 0, 17.16, 0, 3.24, 0.44);
    turn(17.6, 3.28, 7.69, [[0, 1], [0.21, 0.691], [1, 0.081]], 8, [3170134, copper]);
    around(8, () => {
      const a = p(-0.16, 17.6, 3.14), b = p(0.16, 17.6, 3.14), c = p(0.086, 19.22, 2.12), d = p(-0.086, 19.22, 2.12);
      quad(cream, a, b, c, d);
      tri(cream, d, c, p(0, 25.29, 0.27));
    });
    round(brass, 0, 25.29, 0, 0.37, 0.61, 0.35);
    round(gold, 0, 25.9, 0, 0.23, 1.06, 0.05);
  }
  function dome(y, r, h, n = 16, colors = [lead]) {
    turn(y, r, h, [[0, 1], [0.321, 0.95], [0.601, 0.8], [0.83, 0.56], [0.961, 0.28], [1, 0.08]], n, colors);
  }
  function minaret(h, balconies) {
    box(cream, 0, 0.34, 0, 2.36, 4.61, 2.36);
    round(stone, 0, 4.95, 0, 1.21, 1.65, 0.81);
    round(cream, 0, 6.6, 0, 0.81, h - 6.6, 0.505, 12);
    for (let j = 0; j < balconies; j++) {
      const y = h - 2.23 - 3.56 * j, r = 1.02 + 0.083 * j;
      round(stone, 0, y - 0.73, 0, r * 0.616, 0.42, r);
      round(alabaster, 0, y - 0.31, 0, r, 0.33, r * 1.16);
      round(ash, 0, y + 0.02, 0, r * 1.16, 0.18);
      round(cream, 0, y + 0.2, 0, r * 1.08, 0.45);
    }
    round(lead, 0, h, 0, 0.84, 4.85, 0.082);
    round(gold, 0, h + 4.85, 0, 0.17, 0.87, 0.04);
  }
  function blueMosque() {
    box(stone, 0, 0.1, 5.38, 19.53, 0.94, 30.02);
    box(cream, 0, 1.04, 0, 16.72, 5.93, 16.72);
    box(alabaster, 0, 6.93, 0, 17.08, 0.39, 17.08);
    box(slate, 0, 7.32, 0, 17.32, 0.27, 17.32);
    around(4, () => {
      for (let i = -3; i <= 3; i++) {
        const x = i * 2.21;
        box(stone, x, 1, 8.46, 0.38, 5.8, 0.55);
        if (i === 3) continue;
        for (const y of [1.7, 4.43]) opening(x + 1.1, y, 8.4, 1.06, 1.94, pane, true);
      }
      box(alabaster, 0, 1.03, 8.36, 4.39, 5.88, 1.15);
      opening(0, 1.04, 8.97, 3.72, 5.17, stone, true);
      opening(0, 1.04, 9, 2.9, 4.58, beams, true);
      box(cream, 0, 7.42, 5.74, 6.97, 2.98, 5.74);
      round(cream, 0, 9.95, 5.69, 3.74, 1.36, 3.68, 12);
      round(slate, 0, 11.21, 5.69, 3.92, 0.3);
      for (let i = -2; i <= 2; i++) opening(i * 1.28, 7.66, 8.67, 0.74, 1.87, pane, true);
      at(0, 5.69, 0, () => {
        dome(11.41, 3.81, 3.67);
        for (let i = -2; i <= 2; i++) at(0, 0, i * pi / 6, () => panel(pane, 0, 10.29, 3.65, 0.51, 0.7));
      });
      for (const s of signs) {
        round(cream, s * 3.39, 7.58, 8.5, 0.54, 3.1);
        round(slate, s * 3.39, 10.68, 8.5, 0.63, 0.83, 0.13);
      }
      at(5.76, 5.76, 0, () => {
        round(cream, 0, 7.53, 0, 2.55, 0.8);
        dome(8.33, 2.6, 2.17, 12);
      });
      at(8.53, 8.53, 0, () => minaret(21.06, 3));
    });
    round(cream, 0, 7.56, 0, 5.52, 6.6, 5.39, 16);
    round(stone, 0, 14, 0, 5.54, 0.41, 5.67, 16);
    around(16, () => {
      opening(0, 12.31, 5.33, 0.8, 1.53, pane, true);
      box(alabaster, 0.92, 11.11, 5.28, 0.38, 3.19, 0.42);
    });
    dome(14.41, 5.65, 5.33, 32, [lead, 6914963]);
    crescent(19.74, 0.58);
    for (const s of signs) {
      for (let i = 0; i < 4; i++) at(s * 7.73, 9.86 + 3.12 * i, 0, courtBay);
      at(s * 8.53, 19.31, 0, () => minaret(16.35, 2));
      for (let i = 0; i < 2; i++) at(s * (3.1 + i * 2.89), 19.22, 0, courtBay);
    }
    at(0, 19.22, 0, () => {
      for (const s of signs) box(cream, s * 1.61, 1, 0, 1.07, 4.76, 3.04);
      box(alabaster, 0, 5.75, 0, 4.51, 0.51, 3.26);
      gable(slate, 6.26, 5.24, 3.92, 1.12, 0.51);
    });
    for (let i = 0; i < 3; i++) box(cream, 0, 0.38, 20.96 + 0.47 * i, 4.83, 0.73 - 0.19 * i, 0.52);
    at(0, 14.17, 0, () => {
      round(stone, 0, 1.03, 0, 2.24, 0.51);
      round(copper, 0, 1.54, 0, 1.81, 0.062);
      around(6, () => round(cream, 0, 1.57, 1.47, 0.17, 2.07));
      round(slate, 0, 3.64, 0, 2.13, 0.36);
      dome(4, 1.94, 1.61, 12);
      round(brass, 0, 5.61, 0, 0.14, 0.76, 0.027);
    });
  }
  function courtBay() {
    for (const s of signs) box(stone, 1.21, 0.94, s * 1.02, 0.42, 3.21, 0.44);
    box(cream, 0, 4.1, 0, 3.16, 0.61, 3.16);
    dome(4.71, 1.49, 1.36, 8);
  }
  function galata() {
    round(ash, 0, 0.26, 0, 4.41, 1.56, 4.01, 12);
    round(11836281, 0, 1.82, 0, 4.01, 8.38, 3.74, 12);
    round(cream, 0, 10.2, 0, 3.76, 1.12, 4.53, 12);
    round(stone, 0, 11.32, 0, 4.58, 0.59, 4.52, 12);
    round(cream, 0, 11.91, 0, 3.53, 2.87, 3.53, 12);
    around(12, () => {
      opening(0, 4.04, 3.84, 0.59, 1.38);
      opening(0, 7.21, 3.78, 0.61, 1.52);
      opening(0, 12.19, 3.43, 1.16, 2.23, basalt, true);
      box(ash, 0, 9.69, 3.73, 0.58, 1.61, 0.56);
    });
    round(slate, 0, 14.78, 0, 4.46, 0.35, 4.45, 16);
    turn(15.13, 4.45, 7.93, [[0, 1], [0.17, 0.719], [1, 0.046]], 16, [slate, lead]);
    round(gold, 0, 23.06, 0, 0.25, 1, 0.11);
  }
  function istanbul() {
    paving(25.3);
    for (const a of [[-23, 3, 21, -5, 3], [-6, 24, -11, -21, 2.5], [1, 23, 13, -19, 3.4], [-15, -15, 14, -15, 3]]) avenue(...a);
    at(1.09, -5.64, 0.073, blueMosque);
    at(-16.69, -9.21, 0.19, galata);
    wall(-20, -7.41, -22.85, -2.2, 4.84, stone);
    wall(-14, -12.07, -12, -17.24, 5.08, stone);
    rows([
      [-9, -20.42, 4, -21.91, 4.44, 3, 3],
      [5, -22.11, 16, -17.48, 4, 3, 2],
      [-23, 0.63, -12, -2.16, 4.14, 3, 3],
      [-22.36, 5.78, -12.2, 3.29, 4.22, 3, 3],
      [-20, 11.47, -11, 9.04, 4, 2, 2],
      [-16.53, 16.71, -8.42, 13.36, 4.11, 2, 2],
      [-13.48, 20.16, -3.18, 22.44, 3.82, 3, 3],
      [4.68, 21.84, 14.91, 18.89, 4.17, 3, 2],
      [16.88, 14.61, 13.51, 4.73, 3.88, 3, 2],
      [21.29, 9.39, 20.16, -3.23, 4.2, 3, 3],
      [15.17, -2.01, 14.21, -13.7, 4.06, 3, 2],
      [21.68, -6.01, 18.97, -14.06, 3.77, 2, 2]
    ]);
    fringe(26.4);
    for (const [x, z, h] of [
      [-10, 1, 6.26],
      [-10.68, 3.1, 4.8],
      [-10.7, -9.8, 5.8],
      [13, 13.34, 5.8],
      [-18, -15.9, 5.42],
      [-16.1, -17.34, 5.11],
      [12, 1.3, 5.53],
      [16.73, 1.51, 6.37],
      [-7.32, 17.63, 6.02],
      [-4, 17.46, 4.99]
    ]) at(x, z, 0, () => {
      round(beams, 0, 0.06, 0, 0.34, h * 0.26, 0.21);
      turn(h * 0.19, 1.11, h, [[0, 0.66], [0.31, 1], [0.62, 0.72], [1, 0.04]], 7, [3496768]);
    });
    grove([[-21, -11, 3], [-22, -8, 3.3], [19.8, 12.44, 3.51], [-3.25, -17.45, 3.74], [4, -17.36, 4.27]]);
  }
  const sand = 13873528, clay = 12027221, lintel = 15782556, tan = 12819301;
  function pyramid(w, courses) {
    const dy = 0.679 * w / courses, dx = w / courses;
    box(tan, 0, 0.15, 0, w + 0.79, 0.64, w + 0.79);
    for (let i = 0; i < courses - 1; i++) {
      const width = w - dx * i, y = 0.79 + i * dy;
      const top = rect(0, y + dy, 0, width - dx * 0.77, width - dx * 0.77);
      link(pick([13675120, 14071166, 14201720]), rect(0, y, 0, width, width), top);
      cap(sand, top);
    }
    const ring = rect(0, 0.79 + dy * (courses - 1), 0, dx, dx);
    for (let i = 0; i < 4; i++) tri(lintel, ring[i], ring[(i + 1) % 4], p(0, 0.79 + dy * courses, 0));
  }
  function palm(x, z, h) {
    at(x, z, random() * pi, () => {
      const trunk = (y, r) => Array.from({ length: 6 }, (_, i) => p(Math.sin(i * pi / 3) * r, h * y, 0.58 * y + Math.cos(i * pi / 3) * r));
      link(oak, trunk(0, 0.42), trunk(1, 0.26));
      round(clay, 0, h - 0.43, 0.58, 0.42, 0.51, 0.49);
      for (let i = 0; i < 10; i++) at(0, 0.58, i * tau / 10, () => {
        const reach = 0.35 * h * (0.79 + random() * 0.47), rise = i % 2 ? 0.56 : 1.61;
        const a = p(0, h, 0), b = p(-0.45, h + rise - 0.21, reach * 0.6), c = p(0.45, h + rise - 0.21, reach * 0.6);
        const m = p(0, h + rise + 0.12, reach * 0.63), t = p(0, h + rise - 1.14, reach);
        tri(5927732, a, b, m);
        tri(8292409, a, m, c);
        tri(6913081, b, t, m);
        tri(4742963, m, t, c);
      });
    });
  }
  function suq(x, z, u, v, d, n) {
    line(x, z, u, v, (length) => {
      const slot = length / n;
      for (let i = 0; i < n; i++) at((i + 0.5) * slot - length * 0.5, (random() - 0.5) * 0.45, 0, () => {
        const w = slot - 0.14, height = 3.7 + 2.68 * random(), color = pick([tan, sand, 14991502, 12750434, 14462841]);
        box(color, 0, 0.09, 0, w, height, d);
        box(clay, 0, height - 0.14, 0, w + 0.24, 0.16, d + 0.11);
        box(sand, 0, height + 0.02, 0, w + 0.22, 0.14, d + 0.2);
        for (const s of signs) {
          box(color, 0, height + 0.16, s * (d * 0.5 - 0.11), w, 0.43, 0.22);
          box(color, s * (w * 0.5 - 0.12), height + 0.16, 0, 0.25, 0.43, d);
        }
        if (random() > 0.42) {
          box(cream, -w * 0.14, height + 0.16, 0.19, w * 0.49, 1.13, d * 0.41);
          box(lintel, -w * 0.14, height + 1.29, 0.19, w * 0.54, 0.16, d * 0.45);
          panel(ash, -w * 0.14, height + 0.36, d * 0.205 + 0.22, 0.58, 0.76);
        }
        for (const a of [0, pi]) at(0, 0, a, () => {
          const f = d * 0.5;
          opening(-w * 0.21, 0.39, f + 0.03, 1.03, 1.92, beams, true);
          panel(ash, w * 0.21, 1.39, f + 0.03, 0.49, 0.67);
          if (height > 4.85) {
            box(oak, 0.09, height - 2.43, f + 0.24, w * 0.59, 1.72, 0.53);
            box(beams, 0.09, height - 0.71, f + 0.24, w * 0.65, 0.23, 0.82);
            for (const s of [-1, 0, 1]) panel(shade, 0.09 + s * w * 0.17, height - 2.18, f + 0.54, w * 0.132, 1.05);
          } else for (const s of signs) panel(pane, w * 0.21 * s, height - 1.49, f + 0.026, 0.78, 0.87);
        });
      });
    });
  }
  function madrasa() {
    box(tan, 0, 0.52, 0, 13.83, 1.5, 13);
    box(cream, 0, 2.02, 0, 12.83, 6.23, 11.57);
    for (const z of signs) for (const x of signs) round(sand, x * 6, 2, z * 5.48, 0.91, 6.69);
    box(tan, 0, 7.99, 0, 13.35, 0.51, 12.25);
    for (const [a, w] of [[0, 5.8], [pi, 5.8], [quarter, 6.43], [-quarter, 6.43]]) at(0, 0, a, () => {
      for (let i = -4; i <= 4; i++) box(cream, 1.37 * i, 8.5, w, 0.79, 0.71, 0.48);
      for (const s of signs) {
        box(sand, s * 3.9, 2, w, 3.61, 5.9, 0.41);
        for (const y of [2.62, 5.34]) for (const x of [3.1, 4.59]) opening(x * s, y, w + 0.24, 0.79, 1.92, shade, true);
      }
      box(tan, 0, 2, w, 4.19, 7.35, 0.91);
      for (let i = 0; i < 5; i++) box(lintel, 0, 2.36 + i * 1.32, w + 0.48, 4.23, 0.32, 0.16);
      opening(0, 2.05, w + 0.62, 3.52, 6.91, cream, true);
      opening(0, 2.05, w + 0.66, 2.93, 6.54, basalt, true);
      opening(0, 2.05, w + 0.7, 1.68, 3.01, oak, true);
      box(lintel, 0, 9.35, w, 4.48, 0.34, 1.4);
    });
    at(1.13, -0.72, 0, () => {
      round(sand, 0, 8.48, 0, 4.89, 2.46, 4.68);
      round(cream, 0, 10.94, 0, 4.26, 2.65, 4.06, 16);
      round(tan, 0, 13.59, 0, 4.32, 0.41, 4.29, 16);
      around(8, () => {
        for (const s of signs) opening(s * 0.82, 11.14, 4.08, 0.84, 2.07, shade, true);
        box(lintel, 1.73, 10.61, 3.92, 0.41, 2.99, 0.42);
      });
      turn(14, 4.32, 6.19, [[0, 0.96], [0.19, 1], [0.48, 0.87], [0.71, 0.61], [0.91, 0.19], [1, 0.05]], 32, [4753021, copper]);
      crescent(20.19, 0.56);
    });
    at(-5.12, 3.91, 0, () => {
      box(sand, 0, 6, 0, 3.67, 4.68, 3.67);
      box(cream, 0, 10.68, 0, 3.88, 0.53, 3.88);
      round(sand, 0, 11.21, 0, 1.84, 5.14, 1.72);
      around(8, () => {
        opening(0, 11.78, 1.69, 0.81, 2.52, basalt, true);
        box(lintel, 0.63, 11.32, 1.51, 0.21, 3.96, 0.19);
      });
      for (const [y, r] of [[15.26, 2.13], [20.23, 1.77]]) {
        round(cream, 0, y, 0, r * 0.76, 0.69, r);
        round(clay, 0, y + 0.69, 0, r, 0.21, r * 1.12);
        round(lintel, 0, y + 0.9, 0, r * 1.12, 0.61);
      }
      round(sand, 0, 16.77, 0, 1.32, 3.53, 1.26);
      around(8, () => {
        opening(0, 17.16, 1.22, 0.62, 2.38, beams, true);
        round(cream, 0, 21.74, 1.11, 0.16, 2.59, 0.19, 5);
      });
      round(lintel, 0, 24.33, 0, 1.57, 0.51);
      dome(24.84, 1.24, 1.72, 12, [sand, lintel]);
      crescent(26.56);
    });
    for (let i = 0; i < 5; i++) box(sand, 0, 0.37, 6.57 + i * 0.47, 4.32, 1.71 - i * 0.33, 0.49);
  }
  function cairo() {
    paving(24.55);
    for (const a of [[-12, 1, 12, 23, 3.2], [2, -22, -2, 24, 2.7], [-24, 10, 24, 0.33, 2.25], [-14, 18, 21, 4, 2.69]]) avenue(...a);
    at(-9.43, -6.91, 0.135, () => pyramid(19.11, 24));
    at(-20.64, 5.71, 0.135, () => pyramid(8.08, 10));
    at(-7.39, -19.89, 0.135, () => pyramid(5.99, 7));
    at(10.52, -6.22, 0.27, madrasa);
    wall(2.83, -11.68, 5.11, -16.4, 4.04, tan);
    wall(5.11, -16.4, 13.4, -18.67, 4.51, tan);
    wall(13.4, -18.67, 17.62, -13.16, 4.16, tan);
    for (const [x, z] of [[5.11, -16.4], [13.4, -18.67], [17.62, -13.16]]) {
      round(sand, x, 0.18, z, 1.86, 5.71, 1.54);
      round(lintel, x, 5.89, z, 1.92, 0.47);
      at(x, z, 0, () => around(8, () => {
        box(sand, 0, 6.36, 1.43, 0.71, 0.78, 0.56);
        panel(ash, 0, 4.26, 1.57, 0.35, 1.07);
      }));
    }
    for (const lot of [
      [-14.93, 6.05, -4.09, 5.28, 3.51, 3],
      [-21.01, 12.6, -7.69, 10.14, 3.71, 3],
      [-16.87, 18.01, -6.13, 15.35, 4.05, 3],
      [-12.34, 21.8, 1.92, 22.43, 3.61, 3],
      [4.21, 21.83, 15.31, 17.39, 3.86, 3],
      [2.1, 16.92, 13.97, 12.24, 4, 3],
      [1.65, 11.54, 19.61, 4.61, 3.97, 4],
      [16.23, 15.74, 22.23, 8, 3.58, 2],
      [22.52, 4.43, 21.39, -10.71, 4.36, 4],
      [0.47, -22.33, 1.14, -12.07, 3.23, 3]
    ]) suq(...lot);
    at(4.77, 4.44, 0.4, () => {
      for (let i = -1; i <= 1; i++) {
        const x = 2.37 * i;
        for (const s of signs) {
          box(beams, x + s * 1.08, 0.22, 1.81, 0.13, 2.46, 0.12);
          box(beams, x + s * 1.08, 0.22, -0.72, 0.13, 3.16, 0.12);
        }
        box(oak, x, 0.35, 0, 2.22, 1.16, 1.48);
        quad([red, lintel, copper][i + 1], p(x - 1.16, 2.57, 2), p(x + 1.16, 2.57, 2), p(x + 1.16, 3.37, -0.77), p(x - 1.16, 3.37, -0.77));
      }
    });
    for (const a of [
      [-15.1, 2.72, 5.72],
      [-13.04, 3.03, 4.57],
      [-4.09, 11.78, 5.51],
      [-1.43, 16.61, 6.47],
      [19.42, 0.7, 6.32],
      [21.91, -13.32, 5.24],
      [15.27, 2.42, 5.95],
      [-6.18, 25.05, 4.59],
      [-21.27, -5.92, 4.36],
      [-21.81, -3.22, 5.57],
      [5.34, -20.99, 4.31]
    ]) palm(...a);
  }
  return { ru: moscow, tk: istanbul, eg: cairo };
};
