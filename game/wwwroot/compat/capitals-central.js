"use strict";
window.GloryCentral = function(k) {
  const {
    pi,
    quarter,
    stone,
    chalk,
    ash,
    brick,
    oak,
    beams,
    pane,
    brass,
    iron,
    limestoneTrim: ivory,
    random,
    pick,
    p,
    at,
    tri,
    quad,
    rect,
    cap,
    link,
    box,
    round,
    panel,
    gable,
    avenue,
    paving,
    streetTree,
    fringe,
    terrace,
    arch
  } = k;
  const copper = 4616294, patina = 6786942, lead = 4280414, soot = 3488576;
  const gold = 15516007, shadow = 3618361, trim = 14999240, granite = 9471095;
  const faces = [0, quarter, pi, -quarter];
  function shaft(tone, a, b, r, end = r, n = 5) {
    const [x, y, z] = a, [u, v, w] = b, dx = u - x, dy = v - y, dz = w - z;
    const len = Math.hypot(dx, dy, dz), l = Math.hypot(dx, dz);
    const tx = l ? dz / l : 1, tz = l ? -dx / l : 0;
    const ring = (x2, y2, z2, R) => Array.from({ length: n }, (_, i) => {
      const q = i * 2 * pi / n, c = R * Math.cos(q), s = R * Math.sin(q) / len;
      return p(x2 + tx * c + dy * tz * s, y2 + (dz * tx - dx * tz) * s, z2 + tz * c - dy * tx * s);
    });
    const base = ring(x, y, z, r), head = ring(u, v, w, end);
    link(tone, base, head);
    cap(tone, head);
    cap(tone, base.reverse());
  }
  function profile(x, z, y, r, steps, n = 10) {
    for (const [h, R, tone] of steps) {
      round(tone, x, y, z, r, h, R, n);
      y += h;
      r = R;
    }
  }
  function pediment(y, z, w, h, paint) {
    const l = p(-w / 2, y, z), r = p(w / 2, y, z), v = p(0, y + h, z);
    tri(paint, l, r, v);
    box(ivory, 0, y - 0.18, z, w + 0.48, 0.24, 0.41);
    for (const s of [-1, 1]) shaft(ivory, [s * (w / 2 + 0.1), y, z], [0, y + h, z], 0.2, 0.17, 4);
    tri(ash, p(-w * 0.29, y + 0.29, z + 0.04), p(w * 0.29, y + 0.29, z + 0.04), p(0, y + h * 0.73, z + 0.04));
    round(gold, 0, y + 0.3, z + 0.17, 0.27, 0.57, 0.17, 6);
  }
  function bay(x, y, z, w, h, door = false) {
    panel(ash, x, y - 0.03, z, w + 0.23, h + 0.17);
    panel(door ? beams : shadow, x, y, z + 0.025, w, h);
    panel(door ? oak : pane, x, y + 0.06, z + 0.042, w - 0.13, h - 0.15);
    panel(trim, x, y, z + 0.066, 0.072, h);
    panel(trim, x, y + h * 0.64, z + 0.077, w, 0.077);
    box(trim, x, y - 0.16, z + 0.035, w + 0.29, 0.15, 0.24);
  }
  function lancet(x, y, z, w, h, tone = shadow) {
    const left = p(x - w / 2, y + h - w * 0.59, z), right = p(x + w / 2, y + h - w * 0.59, z);
    quad(tone, p(x - w / 2, y, z), p(x + w / 2, y, z), right, left);
    tri(tone, left, right, p(x, y + h, z));
    panel(stone, x, y, z + 0.05, w * 0.093, h - 0.12);
  }
  function clock(y, z, r) {
    const dial = (a, R, d) => p(R * Math.sin(a), y + R * Math.cos(a), z + d);
    for (let i = 0; i < 16; i++) {
      const a = i * pi / 8, b = a + pi / 8;
      quad(gold, dial(a, r, 0), dial(b, r, 0), dial(b, r * 0.8, 0.064), dial(a, r * 0.8, 0.064));
      tri(shadow, dial(a, r * 0.8, 0.064), dial(b, r * 0.8, 0.064), p(0, y, z + 0.1));
    }
    for (const t of [1.02, -1.24]) shaft(gold, [0, y, z + 0.16], [r * 0.63 * Math.sin(t), y + r * 0.63 * Math.cos(t), z + 0.16], 0.071, 0.046, 4);
  }
  function crown(y, h = 1) {
    round(gold, 0, y, 0, 0.117 * h, 1.58 * h, 0.086 * h, 6);
    box(gold, 0, y + 0.93 * h, 0, 1.03 * h, 0.159 * h, 0.174 * h);
  }
  function courtyard(x, z, w, d, tone = 12035986) {
    cap(ash, rect(x, 0.498, z, w + 0.4, d + 0.4));
    cap(tone, rect(x, 0.527, z, w, d));
  }
  function streets(rows) {
    for (const args of rows) terrace(...args);
  }
  function quadriga(y) {
    const bronze = 3500384, deep = 2641225;
    box(granite, 0, y, 0, 7.72, 0.27, 3.93);
    box(stone, 0, y + 0.27, 0, 7.34, 0.46, 3.67);
    box(bronze, 0, y + 0.73, 0.08, 6.99, 0.19, 3.6);
    y += 0.92;
    for (const [i, X] of [-2.16, -0.72, 0.72, 2.16].entries()) at(X, 0, (1.5 - i) * 0.048, () => {
      const lifted = i % 2 ? 1 : -1, alt = i === 0 || i === 3 ? 0.12 : -0.06;
      shaft(deep, [0, y + 1.22, -0.47], [0, y + 1.41, 0.71], 0.485, 0.44, 7);
      shaft(bronze, [0, y + 1.34, 0.54], [0, y + 2.37 + alt, 1.06], 0.41, 0.248, 7);
      shaft(bronze, [0, y + 2.32 + alt, 1.06], [0, y + 1.99 + alt, 1.69], 0.278, 0.185, 6);
      shaft(deep, [0, y + 1.32, -0.47], [0, y + 0.56, -1.06], 0.183, 0.08);
      for (const s of [-1, 1]) {
        shaft(deep, [0.16 * s, y + 2.41 + alt, 1.05], [0.21 * s, y + 2.78 + alt, 0.98], 0.088, 0.024, 4);
        shaft(bronze, [s * 0.27, y + 1.21, -0.31], [s * 0.29, y + 0.05, -0.4 + s * 0.22], 0.186, 0.1);
        const knee = [s * 0.29, y + (s === lifted ? 0.99 : 0.7), s === lifted ? 1.39 : 0.55];
        shaft(bronze, [s * 0.24, y + 1.4, 0.61], knee, 0.179, 0.137);
        shaft(bronze, knee, [s * 0.32, y + (s === lifted ? 0.57 : 0), s === lifted ? 1.05 : 0.89], 0.132, 0.069);
        shaft(9544587, [s * 0.31, y + 2.16, 1.29], [s * 0.45, y + 1.71, -0.68], 0.04, 0.039, 4);
      }
    });
    box(deep, 0, y + 0.59, -1.1, 1.99, 0.41, 1.39);
    for (const s of [-1, 1]) {
      const pt = (a) => [s * 1.03, y + 0.66 + 0.599 * Math.cos(a), -1.16 + 0.599 * Math.sin(a)];
      for (let i = 0; i < 10; i++) shaft(bronze, pt(i * pi / 5), pt((i + 1) * pi / 5), 0.103, 0.103, 4);
      for (let i = 0; i < 5; i++) shaft(deep, [1.03 * s, y + 0.66, -1.16], pt(i * 2 * pi / 5), 0.066, 0.066, 4);
      shaft(bronze, [s * 0.12, y + 2.66, -1.31], [s * 1.41, y + 1.77, -1.57], 0.172, 0.105, 5);
      for (let j = 0; j < 3; j++) shaft(
        bronze,
        [s * 0.21, y + 2.23, -1.32],
        [s * (1.31 - 0.19 * j), y + 3.72 - 0.11 * j, -1.7],
        0.28,
        0.067
      );
    }
    profile(0, -1.27, y + 0.82, 0.63, [[1.1, 0.27, bronze], [0.76, 0.44, bronze], [0.18, 0.18, deep], [0.47, 0.29, bronze], [0.18, 0.15, bronze]], 7);
    shaft(bronze, [0.6, y + 1.3, -1.37], [0.78, y + 4.8, -1.11], 0.072, 0.071, 5);
    for (const s of [-1, 1]) shaft(bronze, [0.78, y + 4.58, -1.13], [0.78 + 0.71 * s, y + 4.89, -1.2], 0.18, 0.094);
    round(gold, 0.73, y + 3.81, -1.15, 0.26, 0.33, 0.24);
  }
  function brandenburg() {
    const wall = 14402719, warm = 12363657;
    box(stone, 0, 0, 0, 18, 0.56, 6.14);
    for (const x of [-7.7, -4.66, -1.74, 1.74, 4.66, 7.7]) {
      box(warm, x, 0.54, 0, 0.84, 7.56, 3.52);
      for (const s of [-1, 1]) {
        const z = s * 2.25;
        box(stone, x, 0.56, z, 1.55, 0.36, 1.55);
        profile(x, z, 0.92, 0.705, [[0.24, 0.698, ivory], [6.66, 0.52, wall], [0.24, 0.66, trim]], 10);
        box(trim, x, 8, z, 1.45, 0.44, 1.45);
      }
    }
    for (const [y, w, h, d, c] of [
      [8.44, 17.65, 0.48, 6.13, stone],
      [8.92, 17.35, 0.82, 5.94, wall],
      [9.74, 17.75, 0.22, 6.28, trim],
      [9.96, 18.2, 0.26, 6.61, warm],
      [10.22, 16.9, 1.36, 5.23, wall],
      [11.58, 17.44, 0.27, 5.71, ivory]
    ]) box(c, 0, y, 0, w, h, d);
    for (const a of [0, pi]) at(0, 0, a, () => {
      for (let i = -8; i <= 8; i++) box(stone, i, 8.97, 3.01, 0.32, 0.73, 0.22);
      for (let i = -12; i <= 12; i++) box(chalk, i * 0.674, 9.75, 3.16, 0.38, 0.24, 0.29);
      panel(warm, 0, 10.46, 2.64, 12.4, 0.94);
      for (let i = -7; i <= 7; i++) {
        panel(trim, i * 0.81, 10.49, 2.69, 0.36, 0.53);
        panel(chalk, i * 0.81 + 0.093, 11.02, 2.69, 0.224, 0.28);
      }
    });
    for (const s of [-1, 1]) {
      box(stone, s * 6.13, 11.85, 0, 4.63, 0.07, 5.08);
      for (let i = 0; i < 5; i++) box(chalk, s * (4.13 + i), 11.92, 0, 0.085, 0.103, 5.08);
      box(trim, 0, 11.85, 2.71 * s, 17.44, 0.27, 0.28);
    }
    quadriga(11.85);
    for (const s of [-1, 1]) at(s * 11.88, 0, 0, () => {
      box(stone, 0, 0, 0, 6.43, 0.6, 5.55);
      box(wall, 0, 0.6, 0, 5.84, 4.84, 3);
      for (const a of [0, pi]) at(0, 0, a, () => {
        for (let i = 0; i < 4; i++) {
          const x = (i - 1.5) * 1.69;
          round(trim, x, 0.6, 2.16, 0.34, 4.64, 0.27, 7);
          box(chalk, x, 5.24, 2.16, 0.71, 0.33, 0.74);
        }
        for (const x of [-1.72, 0, 1.72]) bay(x, 1.06, 1.53, 0.92, 2.74, !x);
        pediment(6.01, 2.81, 6.52, 1.32, wall);
      });
      box(warm, 0, 5.46, 0, 6.58, 0.48, 5.41);
      gable(6912625, 5.92, 6.52, 5.6, 1.4);
    });
  }
  function frenchDome() {
    box(stone, 0, 0.03, 0, 9.4, 1.06, 7.23);
    for (const s of [-1, 1]) box(stone, 0, 0, s * 4.04, 8.72, 1.05, 1.55);
    box(14797213, 0, 1.07, 0, 8.67, 5.18, 6.75);
    box(ivory, 0, 6.25, 0, 9.21, 0.44, 7.31);
    gable(lead, 6.68, 9.36, 7.42, 2.14, 1.92);
    for (const a of [0, pi]) at(0, 0, a, () => {
      for (let i = -2; i <= 2; i++) {
        bay(i * 1.61, 1.31, 3.42, 0.89, 3.21, !i);
        round(trim, i * 1.68, 1.02, 4.14, 0.32, 4.7, 0.27, 7);
      }
      box(ivory, 0, 5.72, 4.1, 8.38, 0.57, 1.83);
      pediment(6.34, 4.94, 8.43, 1.82, chalk);
    });
    profile(0, 0, 7.13, 3.73, [
      [1.17, 3.72, stone],
      [0.37, 3.97, trim],
      [0.34, 3.32, ash],
      [4.7, 3.13, chalk],
      [0.37, 3.84, ash],
      [0.47, 3.96, ivory],
      [1.27, 3.53, 9667689],
      [0.29, 3.89, trim],
      [1.97, 3.47, copper],
      [2.07, 2.38, patina],
      [1.06, 1.05, patina],
      [0.33, 1.34, copper],
      [0.21, 1.17, gold],
      [1.58, 0.91, ash],
      [0.56, 0.64, copper],
      [0.42, 0.22, patina]
    ], 16);
    for (let i = 0; i < 12; i++) at(0, 0, i * pi / 6, () => {
      round(ivory, 0, 8.94, 3.41, 0.264, 4.78, 0.22, 7);
      round(trim, 0, 21.1, 1.02, 0.103, 1.71, 0.085, 5);
      shaft(copper, [0, 15.92, 3.735], [0, 18.03, 3.41], 0.074);
      shaft(copper, [0, 18.03, 3.41], [0, 19.87, 2.46], 0.074);
      at(0, 0, pi / 12, () => lancet(0, 9.55, 3.35, 0.77, 3.4));
    });
    crown(23.36, 1.1);
  }
  function berlin() {
    var _a;
    paving(26.2);
    avenue(-26.3, 1.9, 26.6, 1.9, 2.6);
    avenue(-21, -14.5, 17.5, -5.86, 2.17);
    avenue(-4, -25, 2.3, 26.4, 4.9);
    avenue(8.44, -6.28, 13.91, -23.53, 3.4);
    if ((_a = k.plan) == null ? void 0 : _a.exits.some((e) => e.angle > 0.31 && e.angle < 0.83)) k.seeded(381, () => {
      avenue(2.3, 26.4, 10.32, 24.16, 2.78);
      avenue(10.32, 24.16, 14.82, 25.13, 2.78);
    });
    courtyard(0, -2.14, 31.8, 11.61);
    at(0, -2.4, -0.052, brandenburg);
    at(-8.63, -14.05, 0.09, frenchDome);
    streets([
      [-18.14, -13.2, -14.7, -20.1, 3.41, 2, 3],
      [-12.5, -22.62, 3, -23, 3.75, 4, 3],
      [1.49, -17, 9.19, -18.83, 4.07, 2, 4],
      [15.93, -19.94, 19.53, -18.6, 3.67, 1, 3],
      [1.23, -10.72, 7.92, -11.79, 4.2, 2, 3],
      [13.52, -12.67, 17.95, -13.31, 4.2, 1, 3],
      [18.4, -9.72, 21.47, 2.25, 4.11, 3, 4],
      [23.12, 4.8, 21.63, 12, 4.2, 2, 4],
      [-23, -7, -17.3, -10.06, 4, 2, 4],
      [-20, 1.71, -21.39, -4.52, 4.12, 2, 3],
      [-18, 4.77, -19, 13.94, 4.74, 2, 3],
      [-10.88, 5.86, -11.86, 18.02, 4.69, 3, 3],
      [-16, 18.4, -6.24, 22.17, 4.2, 3, 3],
      [8.94, 5.5, 10.14, 16.82, 4.2, 3, 3],
      [14.79, 5, 16.27, 15.62, 4.07, 3, 3],
      [7.15, 22.44, 16.71, 18.82, 4.14, 3, 3]
    ]);
    for (const s of [-1, 1]) {
      for (let j = 0; j < 6; j++) {
        const x = s * 4.04 + j * 0.41 - 0.22, z = 5.1 + j * 3.66;
        streetTree(x, z, 3.29 + 0.66 * random());
      }
      for (const z of [4.45, 19.66]) {
        const x = s * 2.37 + 0.09 * (z - 3);
        profile(x, z, 0, 0.42, [[0.91, 0.49, granite], [0.34, 0.353, ivory], [1.49, 0.213, stone], [0.26, 0.36, trim], [0.31, 0.19, copper]], 6);
      }
    }
    fringe(26.5);
  }
  function palaceBlock(w, d, h, n, center = false) {
    const plaster = 15120480, amber = 13143878;
    box(stone, 0, 0.04, 0, w + 0.21, 0.82, d + 0.23);
    box(plaster, 0, 0.86, 0, w, h - 0.86, d);
    for (const [y, H, t] of [[0.77, 0.25, ivory], [3.38, 0.33, trim], [h - 0.68, 0.16, amber], [h - 0.45, 0.44, ivory]])
      box(t, 0, y, 0, w + 0.33, H, d + 0.33);
    const hip = rect(0, h + 2.2, 0, w - 1.41, d - 1.63);
    link(lead, rect(0, h, 0, w + 0.39, d + 0.39), hip);
    link(6451328, hip, rect(0, h + 2.77, 0, w - 2.82, d - 3.13));
    cap(soot, rect(0, h + 2.77, 0, w - 2.82, d - 3.13));
    for (const a of faces) at(0, 0, a, () => {
      const front = a === 0 || a === pi, z = (front ? d : w) / 2 + 0.03;
      if (!front && d < 8) return;
      const span = front ? w : d, N = front ? n : Math.round(d / 1.73), pitch = (span - 0.43) / N;
      for (let i = 0; i <= N; i++) {
        const x = (i - N / 2) * pitch;
        box(trim, x, 3.7, z, 0.23, h - 4.25, 0.22);
        box(ivory, x, h - 0.94, z, 0.41, 0.37, 0.34);
        if (i === N) break;
        const X = x + pitch * 0.5;
        bay(X, 1.07, z, pitch * 0.42, 1.84, center && front);
        bay(X, 4.01, z, pitch * 0.52, h - 5.81, center && front && i === (N - 1) / 2);
        panel(ivory, X, h - 1.57, z + 0.065, pitch * 0.64, 0.36);
        if (!center) {
          box(7570058, X, h + 0.11, z - 0.35, 0.66, 1.04, 0.81);
          panel(shadow, X, h + 0.24, z + 0.064, 0.44, 0.78);
          box(lead, X, h + 1.15, z - 0.35, 0.78, 0.14, 0.99);
        }
      }
      if (center && front) {
        box(stone, 0, 3.43, z + 0.48, w - 0.39, 0.31, 1.11);
        for (let i = -7; i <= 7; i++) round(trim, 0.49 * i, 3.74, z + 0.95, 0.083, 0.81, 0.082, 4);
        box(trim, 0, 4.55, z + 0.95, w - 0.57, 0.13, 0.24);
        for (const s of [-1, 1]) for (const j of [1, 2]) {
          const X = s * (j === 1 ? 1.2 : 3.31);
          round(chalk, X, 0.79, z + 0.64, 0.25, 2.64, 0.21, 7);
          round(ivory, X, 3.75, z + 0.48, 0.23, h - 4.14, 0.19, 7);
          box(trim, X, h - 0.73, z + 0.45, 0.64, 0.39, 0.57);
        }
        box(ivory, 0, h - 0.42, z + 0.28, w + 0.2, 0.57, 1.05);
        panel(plaster, 0, h, z + 0.47, w, 1.35);
        pediment(h + 1.14, z + 0.56, w + 0.39, 2.12, plaster);
        clock(h + 1.79, z + 0.86, 0.73);
        for (const x of [-3.53, 0, 3.53]) {
          profile(x, z + 0.21, h + (x ? 1.4 : 3.02), 0.38, [[0.23, 0.42, ivory], [0.68, 0.19, chalk], [0.32, 0.28, trim], [0.39, 0.12, ivory]], 6);
        }
      }
    });
    for (const s of [-1, 1]) box(stone, s * w * 0.31, h + 1.36, -0.44, 0.73, 2.04, 0.92);
  }
  function stephansdom() {
    box(stone, 0, 0.13, 0, 13.49, 7.71, 6.42);
    box(chalk, 0, 7.84, 0, 13.85, 0.55, 6.81);
    gable(lead, 8.39, 14.13, 7.17, 5.61);
    for (const a of [0, pi]) at(0, 0, a, () => {
      for (let i = -3; i <= 3; i++) {
        const x = i * 1.86;
        lancet(x, 1.88, 3.24, 1.13, 5.41);
        box(chalk, x + 0.9, 0.2, 3.41, 0.29, 7.46, 0.58);
        round(ash, x + 0.9, 7.5, 3.41, 0.29, 1.48, 0.01, 5);
        shaft(chalk, [x + 0.9, 4.37, 3.79], [x + 0.9, 7.21, 3.58], 0.24, 0.14, 4);
      }
      const facet = (x, t, d) => p(x, 8.39 + 5.61 * t, 3.585 * (1 - t) + d);
      for (let i = -3; i <= 3; i++) {
        const x = i * 1.93;
        for (const [r, d, tint] of [[0.93, 0.025, 14138484], [0.7, 0.041, copper], [0.4, 0.058, ivory]]) {
          quad(tint, facet(x - r, 0.5, d), facet(x, 0.5 + 0.47 * r, d), facet(x + r, 0.5, d), facet(x, 0.5 - 0.47 * r, d));
        }
      }
      for (const t of [0.04, 0.91]) quad(copper, facet(-7, t, 0.057), facet(7, t, 0.057), facet(7, t + 0.053, 0.057), facet(-7, t + 0.053, 0.057));
      at(0, 0, quarter, () => {
        for (const x of [-1.93, 0, 1.93]) lancet(x, 1.91, 6.78, 1.42, 5.34);
        clock(10.17, 7.11, 0.92);
      });
    });
    for (const z of [-2.72, 2.72]) {
      profile(-6.67, z, 0, 1.28, [
        [8.81, 1.19, stone],
        [0.42, 1.49, ivory],
        [2.4, 1.12, ash],
        [0.41, 1.33, trim],
        [3.23, 0.21, lead],
        [0.54, 0.07, gold]
      ], 8);
    }
    at(3.45, 2.38, 0, () => {
      box(stone, 0, 0, 0, 4.03, 13.76, 4.03);
      box(trim, 0, 8.17, 0, 4.28, 0.42, 4.28);
      box(chalk, 0, 13.49, 0, 4.27, 0.35, 4.27);
      profile(0, 0, 13.84, 1.98, [
        [2.91, 1.74, ash],
        [0.3, 1.96, chalk],
        [0.46, 1.81, stone],
        [7.84, 0.21, lead],
        [0.51, 0.18, gold]
      ], 8);
      for (const a of faces) at(0, 0, a, () => {
        for (const x of [-0.66, 0.66]) lancet(x, 8.96, 2.04, 0.93, 3.8);
        lancet(0, 1.96, 2.04, 1.79, 5.67);
        lancet(0, 14.07, 1.82, 0.98, 2.38);
        profile(1.91, 1.91, 0.04, 0.54, [[9.66, 0.51, chalk], [0.34, 0.63, ash], [4.94, 0.4, stone], [2.9, 0.033, lead]], 6);
        shaft(trim, [1.91, 14.91, 1.91], [1.11, 17.1, 1.11], 0.199, 0.149, 4);
        for (const x of [-0.68, 0.68]) shaft(stone, [x, 17.43, 1.64], [x * 0.11, 25.22, 0.22], 0.117, 0.045);
      });
      crown(25.68, 0.91);
    });
  }
  function parterre() {
    courtyard(0, 10.59, 22.1, 17.6, 14204564);
    for (const s of [-1, 1]) for (const z of [7.25, 15.84]) at(6.97 * s, z, 0, () => {
      box(5859383, 0, 0.55, 0, 6.55, 0.42, 5.87);
      cap(9084498, rect(0, 0.99, 0, 5.92, 5.26));
      for (const a of faces) at(0, 0, a, () => {
        round(3692343, 0, 0.98, 1.19, 1.06, 0.35, 0.92);
        round(13076838, 0, 1.33, 1.19, 0.63, 0.07, 0.57);
        round(3692343, 2.42, 0.89, 2.38, 0.49, 1.47, 0.15);
      });
      round(stone, 0, 0.95, 0, 0.6, 1.35, 0.45);
      round(trim, 0, 2.29, 0, 0.48, 0.5, 0.31);
    });
    profile(0, 11.2, 0.55, 3.61, [[0.24, 3.53, stone], [0.47, 3.37, chalk], [0.06, 3.04, 7118246]], 16);
    profile(0, 11.2, 1.32, 1.26, [[0.49, 0.52, trim], [0.55, 1.32, chalk], [0.13, 1.42, ivory], [0.13, 0.78, 8300716], [1.15, 0.29, stone], [0.49, 0.41, trim]], 10);
  }
  function vienna() {
    var _a, _b;
    paving(26.2);
    avenue(-25, -9.13, 23.7, -9.13, 2.04);
    avenue(-24, 10.57, -10.93, 10.57, 2.94);
    avenue(10.93, 10.57, 24, 10.57, 2.94);
    avenue(0, 18.9, 0, 26.28, 3.86);
    if ((_a = k.plan) == null ? void 0 : _a.exits.some((e) => e.angle > 1.23 && e.angle < 1.89)) k.seeded(404, () => {
      avenue(24, 10.57, 24, -9.13, 2.51);
      avenue(24, 1.21, 28.71, 1.21, 2.51);
    });
    if ((_b = k.plan) == null ? void 0 : _b.exits.some((e) => e.angle > 0.32 && e.angle < 0.86)) k.seeded(405, () => {
      avenue(0, 25.38, 14.36, 26.03, 2.74);
    });
    parterre();
    at(0, -3.8, 0, () => palaceBlock(8.36, 7.25, 10.46, 5, true));
    for (const s of [-1, 1]) {
      at(s * 7.92, -3.84, 0, () => palaceBlock(7.5, 4.88, 7.38, 4));
      at(s * 14.4, -1.78, 0, () => palaceBlock(5.51, 10.36, 8.17, 3));
      for (let i = 0; i < 8; i++) {
        const x = s * (2.31 + i * 0.49);
        box(stone, x, 0.28, 1.86, 0.54, 3.42 - i * 0.39, 1.88);
        box(chalk, x, 3.61 - i * 0.39, 1.86, 0.56, 0.15, 1.96);
      }
      shaft(trim, [s * 2.12, 4.56, 2.79], [s * 6.09, 1.52, 2.79], 0.125);
      for (const z of [6.46, 14.72]) streetTree(s * 12.97, z, 4.15);
    }
    box(stone, 0, 0, 1.35, 4.18, 3.75, 2.98);
    for (let i = -5; i <= 5; i++) round(trim, i * 0.39, 3.74, 2.81, 0.091, 0.79, 0.091, 5);
    box(trim, 0, 4.53, 2.81, 4.21, 0.17, 0.27);
    panel(ash, 0, 0.77, 2.87, 1.72, 2.02);
    panel(beams, 0, 0.81, 2.91, 1.39, 1.79);
    at(6.64, -16.15, -0.04, stephansdom);
    streets([
      [-21.48, 7.01, -21.14, -6.54, 4.11, 3, 3],
      [-19.5, -12.68, -14.2, -18.67, 3.81, 2, 3],
      [-13.49, -19.83, -2.74, -23.85, 4.17, 3, 4],
      [-13.38, -13.28, -2.81, -13.44, 3.81, 3, 3],
      [1.58, -23.2, 11.85, -22.67, 3.13, 3, 3],
      [17.06, -17.75, 20.48, -12.62, 3.85, 2, 3],
      [19.88, -6.63, 20.1, 7.55, 3.27, 3, 3],
      [-18.32, 13.03, -15.6, 18.41, 3.98, 2, 3],
      [18.06, 13.23, 15.93, 18.29, 3.69, 2, 3],
      [4.18, 21.24, 13.46, 19.58, 3.49, 2, 2],
      [-13.61, 19.84, -4.69, 22.13, 4.13, 2, 2]
    ]);
    fringe(26.2);
  }
  function turret(main, gate) {
    const r = main ? 3.19 : 2.27, h = gate ? 14.17 : main ? 16.67 : 10.67;
    const masonry = main ? 12357237 : 11432796;
    profile(0, 0, 0, r + 0.33, [
      [1.41, r + 0.28, ash],
      [0.74, r, stone],
      [4.64, r, masonry],
      [0.33, r + 0.074, ivory],
      [h - 8.84, r - 0.08, masonry],
      [0.44, r + 0.29, granite],
      [0.39, r + 0.36, chalk],
      [0.89, r + 0.31, masonry],
      [0.25, r + 0.54, ash],
      [0.34, r + 0.65, lead]
    ], 12);
    for (let i = 0; i < 12; i++) at(0, 0, i * pi / 6, () => {
      const z = r * 0.966;
      box(chalk, 0, h - 1.61, z + 0.32, 0.37, 0.46, 0.32);
      if (i % 2) panel(soot, 0, h - 1.51, z + 0.35, 0.35, 0.45);
      if (!main || i % 3) lancet(0, h - 5.91, z, 0.59, 2.44);
      else clock(h - 4.67, z + 0.067, 1.12);
      if (!gate || i > 1 && i < 11) panel(iron, 0, 3.68, z + 0.023, 0.24, 1.41);
    });
    if (gate) {
      at(0, 2.97, 0, () => {
        panel(shadow, 0, 0.72, 0.1, 2.86, 3.36);
        panel(beams, 0, 0.76, 0.17, 2.54, 3.34);
        arch(0, 4.07, 1.4, 0.47, masonry, chalk);
        for (const s of [-1, 1]) box(trim, s * 1.54, 0.7, 0.11, 0.31, 3.37, 0.29);
        for (let i = -4; i <= 4; i++) panel(ash, i * 0.28, 0.89, 0.25, 0.079, 3.17);
        for (const y of [1.2, 3.61]) panel(soot, 0, y, 0.27, 2.62, 0.25);
        box(ash, 0, 5.72, 0, 3.58, 0.32, 0.77);
      });
    }
    const H = main ? 6.14 : 4.51;
    profile(0, 0, h, r + 0.66, [
      [0.64, r + 0.09, lead],
      [H, r * 0.24, 4741996],
      [0.16, r * 0.33, lead],
      [0.27, r * 0.25, copper],
      [0.79, 0.14, lead],
      [0.31, 0.2, gold],
      [0.55, 0.06, gold]
    ], 12);
    if (main) for (const a of faces) at(0, 0, a, () => {
      shaft(6518140, [0, h + 0.58, r + 0.03], [0, h + H + 0.52, r * 0.239], 0.112, 0.055);
    });
  }
  function castle() {
    const warm = 11765618;
    box(granite, 0, 0.02, 0, 17.82, 1.42, 9.21);
    box(warm, 0, 1.44, 0, 17.25, 7.74, 8.88);
    for (const y of [2.14, 5.47, 8.86]) box(chalk, 0, y, 0, 17.48, 0.29, 9.07);
    box(ash, 0, 9.18, 0, 17.83, 0.28, 9.31);
    gable(5202033, 9.46, 17.87, 9.41, 4.08, 3.19);
    for (const a of [0, pi]) at(0, 0, a, () => {
      for (const s of [-1, 1]) {
        const x = s * 4.83;
        bay(x, 2.64, 4.51, 1.2, 2.27);
        bay(x, 5.99, 4.51, 1.2, 2.33);
        box(brick, x, 11.08, -0.66, 0.93, 3.28, 0.89);
        box(chalk, x, 14.36, -0.66, 1.12, 0.26, 1.09);
        at(s * 8, 4.13, 0, () => turret(false, false));
      }
      at(0, 4.68, 0, () => turret(true, !a));
      at(0, 0, quarter, () => {
        for (const x of [-1.12, 1.12]) for (const y of [2.66, 6.14]) bay(x, y, 8.66, 1.15, 2.12);
      });
    });
  }
  function mill() {
    profile(0, 0, 0, 4.01, [
      [1.15, 3.94, ash],
      [4.24, 3.31, brick],
      [0.72, 3.27, stone],
      [0.41, 4.76, beams],
      [0.22, 4.81, trim],
      [6.43, 2.32, 4609097],
      [0.53, 2.67, chalk],
      [1.72, 2.04, soot],
      [1.03, 0.52, lead]
    ], 8);
    for (let i = 0; i < 8; i++) at(0, 0, i * pi / 4, () => {
      shaft(oak, [0, 3.79, 3.48], [0, 6.15, 4.29], 0.21, 0.16);
      box(trim, 0, 7.52, 4.31, 3.63, 0.16, 0.18);
      for (const x of [-1.48, -0.72, 0, 0.72, 1.48]) box(oak, x, 6.62, 4.31, 0.11, 1.03, 0.11);
      bay(0, 1.53, 3.54, 1.1, 2.21, i === 0 || i === 4);
      panel(trim, 0, 9.63, 2.69, 0.82, 1.23);
      panel(shadow, 0, 9.76, 2.72, 0.62, 0.96);
    });
    shaft(beams, [0, 13.85, 1.42], [0, 13.53, 5.57], 0.47, 0.42, 8);
    for (const a of faces) {
      const c = Math.cos(a + 0.58), s = Math.sin(a + 0.58);
      const blade = (x, y) => [x * c + y * s, 13.57 + y * c - x * s, 5.23 - (y * c - x * s) * 0.12];
      const spar = (x, y, u, v, r, tone) => shaft(tone, blade(x, y), blade(u, v), r, r, 4);
      spar(0, 0, 0, 10.71, 0.19, beams);
      spar(1.71, 2.35, 1.71, 10.61, 0.069, oak);
      spar(0.84, 2.35, 0.84, 10.61, 0.061, oak);
      for (let i = 0; i <= 10; i++) spar(-0.25, 2.35 + i * 0.83, 1.78, 2.35 + i * 0.83, 0.058, oak);
      const sail = (x, y) => {
        const [X, Y, Z] = blade(x, y);
        return p(X, Y, Z + 0.074);
      };
      quad(trim, sail(0.21, 4.39), sail(1.59, 5.11), sail(1.59, 10.53), sail(0.21, 10.53));
    }
    shaft(brass, [0, 13.53, 5.46], [0, 13.51, 5.82], 0.49, 0.36, 8);
  }
  function canal(len, width, branch = null) {
    cap(4683900, rect(0, 0.58, 0, len, width));
    for (let i = 0; i < len * 1.5; i++) {
      cap(pick([5604230, 7706006, 4222581]), rect((random() - 0.5) * (len - 2), 0.61, (random() - 0.5) * (width - 0.6), 0.31 + random() * 1.12, 0.14));
    }
    for (const s of [-1, 1]) {
      const z = (width * 0.5 + 0.22) * s;
      const bank = (x, X) => {
        box(granite, (x + X) / 2, 0.08, z, X - x, 0.88, 0.58);
        box(stone, (x + X) / 2, 0.96, z, X - x, 0.19, 0.69);
        for (let i = x + 0.64; i < X - 0.31; i += 3.13) round(beams, i, 0.53, z - 0.44 * s, 0.16, 0.89, 0.14, 5);
      };
      if (s === 1 && branch) {
        bank(-len / 2, branch[0]);
        bank(branch[1], len / 2);
      } else bank(-len / 2, len / 2);
    }
  }
  function drawbridge() {
    for (let i = -10; i <= 10; i++) box(i % 2 ? oak : 9791816, 0, 1.19, i * 0.43, 4, 0.29, 0.41);
    for (const s of [-1, 1]) {
      const x = 1.84 * s;
      box(13219736, x, 0.28, -2.39, 0.42, 6.11, 0.48);
      box(13219736, x, 0.28, 2.76, 0.42, 2.15, 0.49);
      box(ash, x, 6.18, -2.39, 0.63, 0.33, 0.68);
      box(soot, x, 6.49, -2.39, 0.74, 0.19, 0.77);
      box(14670014, x, 2.38, 0, 0.18, 0.18, 8.98);
      shaft(trim, [x, 5.87, -5.79], [x, 6.77, 2.71], 0.21, 0.19, 4);
      shaft(iron, [x, 6.73, 2.65], [x, 1.46, 3.46], 0.068);
      shaft(beams, [x, 1.21, -3.94], [x, 4.66, -2.39], 0.16);
    }
    box(oak, 0, 5.92, -2.39, 4.21, 0.36, 0.47);
    box(beams, 0, 5.42, -5.68, 4.13, 0.77, 0.59);
  }
  function barge() {
    k.afloat(0.58, [1, 0, 0], () => {
      const hull = (y, d) => [[-3, 0], [-2, 0.78], [2, 0.78], [3, 0], [2, -0.78], [-2, -0.78]].map(([x, z]) => p(x * d, y, z * d));
      link(beams, hull(0.31, 0.87), hull(1.15, 1));
      cap(oak, hull(1.15, 1));
      cap(shadow, hull(1.17, 0.85));
      for (const x of [-1.81, -0.86, 0.92, 1.84]) box(stone, x, 1.17, 0, 0.26, 0.1, 1.45);
      box(brick, -0.84, 1.24, 0, 1.56, 0.59, 1.12);
      box(soot, -0.84, 1.83, 0, 1.72, 0.11, 1.31);
    });
  }
  function merchant(w, h, front) {
    const stucco = pick([7817272, 11627079, 8471603, 10051662, 12292468]);
    box(granite, 0, 0, 0, w, 1.07, 4.36);
    box(stucco, 0, 1, 0, w, h - 1, 4.23);
    at(0, 0, quarter, () => gable(lead, h, 4.31, w + 0.04, 2.22));
    box(brick, 0, h + 1.36, -1.31, 0.64, 1.65, 0.68);
    box(ash, 0, h + 3.01, -1.31, 0.77, 0.18, 0.82);
    for (const a of [0, pi]) at(0, 0, a, () => {
      for (let j = 0; j < 3; j++) for (const s of [-1, 1]) bay(s * w * 0.24, 1.17 + j * (h - 1) / 3, 2.15, w * 0.264, (h - 1) * 0.232, s === 1 && !j);
      box(trim, 0, h - 0.2, 2.14, w, 0.19, 0.26);
      let y = h, prev = w;
      const curve = front ? [0.94, 0.91, 0.83, 0.63, 0.55, 0.54, 0.51, 0.46, 0.33, 0.13] : [0.91, 0.91, 0.73, 0.73, 0.57, 0.57, 0.45, 0.45, 0.29, 0.29];
      for (const r of curve) {
        const next = w * r, Y = y + 0.27;
        const upper = rect(0, Y, 2.29, next, 0.31);
        link(stucco, rect(0, y, 2.29, prev, 0.31), upper);
        for (const s of [-1, 1]) {
          const border = (w2, y2, offset) => p(s * (w2 / 2 + offset), y2, 2.47);
          quad(ivory, border(prev, y, -0.08), border(prev, y, 0.08), border(next, Y, 0.08), border(next, Y, -0.08));
        }
        prev = next;
        y = Y;
      }
      box(trim, 0, y, 2.29, prev + 0.21, 0.19, 0.47);
      bay(0, h + 0.26, 2.46, 0.78, 1.16);
      box(oak, 0, h + 1.76, 2.71, 0.16, 0.18, 1.11);
    });
  }
  function amsterdam() {
    paving(26.2);
    avenue(-21, -15.61, 16, -15.61);
    avenue(-6, -20, -6, 22.24, 3.84);
    avenue(-24, 8.2, 23, 8.2);
    at(0, 3.61, 0, () => canal(48, 5.88, [3.63, 9.69]));
    at(6.66, 15.34, quarter, () => canal(17.58, 5.46));
    at(-6, 3.61, 0, drawbridge);
    at(3.62, 3.42, 0.13, barge);
    at(-18.39, 2.64, -0.21, barge);
    at(6.35, 14.52, quarter - 0.07, barge);
    at(-6, -7.55, 0, castle);
    at(13.78, -6.44, -0.33, mill);
    for (const s of [-1, 1]) at(s * 14.11, 11.92, s * (quarter - 0.077), () => {
      for (let i = 0; i < 3; i++) at((i - 1) * 3.61, 0, 0, () => {
        const h = 6.38 + random() * 1.71;
        merchant(3.58, h, !!(i % 2));
        if (i !== 1) at(0, 0, i ? quarter : -quarter, () => {
          for (const x of [-1.07, 1.07]) for (let j = 0; j < 3; j++) bay(x, 1.16 + j * (h - 1) / 3, 1.82, 0.79, (h - 1) * 0.221);
          box(trim, 0, h - 0.19, 1.89, 4.27, 0.19, 0.27);
        });
      });
    });
    streets([
      [-20.82, -2.24, -19.02, -14.54, 4.03, 3, 3],
      [-15.08, -17.44, -4.76, -21, 3.56, 3, 3],
      [-3.4, -22.91, 8.31, -22.76, 4.34, 3, 4],
      [1.36, -17.39, 14.78, -17.37, 3.71, 3, 3],
      [19.81, -12.62, 22.77, -1.31, 3.77, 3, 4],
      [-3, 10.64, -0.28, 21.74, 3.86, 3, 3],
      [-11.17, 20.16, -4.77, 22.59, 4.14, 2, 3],
      [17.22, 16.71, 21.52, 8, 3.94, 2, 3],
      [-21.58, 8.46, -18.33, 16.83, 4.02, 2, 3]
    ]);
    for (const x of [-10.14, 2.01, 10.55]) for (const z of [9.22, 14.11, 18.83]) streetTree(x, z, 3.71);
    fringe(26.1);
  }
  return { au: vienna, pu: berlin, common: amsterdam };
};
