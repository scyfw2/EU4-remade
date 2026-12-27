"use strict";
window.GloryRegionalBorough = function(k) {
  const {
    tier,
    region,
    seeded,
    random,
    pick,
    p,
    at,
    scaled,
    tri,
    quad,
    rect,
    cap,
    box,
    round,
    panel,
    gable,
    avenue,
    paving,
    course,
    mark
  } = k;
  const pi = Math.PI, q = pi / 2, sides = [0, q, pi, -q], west = region === "maghreb";
  const scale = 0.84 + (tier - 1) * 0.026;
  const lanes = GloryBoroughLanes(k);
  const plaster = west ? 14791802 : 14861980, ivory = 16773588, sand = 13148277, marble = 16049608, ash = 10191206, shadow = 4799283, windowPane = 3161410, wood = 8145709, scarlet = west ? 11748903 : 10696239, tile = west ? 2518633 : 3959167, gold = 15579462;
  const posts = [], fronts = [], awnings = [];
  let banner, fountain;
  function build(level, x, z, w, h, angle, draw, base = 0) {
    const stages = Array.isArray(level) ? level : [level];
    if (tier < stages[0]) return;
    if (stages.includes(tier))
      fronts.push({ x: x * scale, z: z * scale, width: w * scale, height: h * scale, yaw: angle, y: 0 });
    course(base, h, draw, stages);
  }
  function opening(x, y, z, w, h, color, frame, striped = false) {
    const r = w / 2, neck = y + h - r * 1.14;
    panel(color, x, y, z, w, neck - y);
    for (const sign of [-1, 1]) {
      panel(frame, x + sign * r * 1.1, y, z + 0.018, r * 0.21, neck - y);
      let last = p(x + sign * r, neck, z), edge = p(x + sign * r * 1.207, neck, z + 0.018);
      for (let i = 1; i <= 4; i++) {
        const a = i * pi / 8, u = Math.cos(a), v = Math.sin(a) * (0.79 + 0.35 * (1 - u));
        const next = p(x + sign * r * u, neck + r * v, z), outer = p(x + sign * r * u * 1.207, neck + r * v * 1.18, z + 0.018);
        const cut = striped && i % 2 ? sand : frame;
        if (sign > 0) {
          tri(color, p(x, neck, z), last, next);
          quad(cut, last, edge, outer, next);
        } else {
          tri(color, p(x, neck, z), next, last);
          quad(cut, next, outer, edge, last);
        }
        last = next;
        edge = outer;
      }
    }
  }
  function cupola(x, y, z, r, color, full) {
    const n = full ? 16 : 8, height = r * (west ? 0.84 : 0.97);
    round(ash, x, y, z, r * 1.07, 0.16, r * 1.07, n);
    round(marble, x, y + 0.16, z, r * 1.05, 0.23, r, n);
    let a = 0;
    const courses = full ? 5 : 3;
    for (let i = 1; i <= courses; i++) {
      const b = q * i / courses;
      round(
        color,
        x,
        y + 0.39 + height * Math.sin(a),
        z,
        r * Math.cos(a),
        height * (Math.sin(b) - Math.sin(a)),
        i === courses ? 0 : r * Math.cos(b),
        n
      );
      a = b;
    }
    const crown = y + 0.39 + height;
    round(gold, x, crown - 0.11, z, r * 0.086, r * 0.3, 0.048, 6);
    if (full) {
      round(gold, x, crown + 0.5, z, 0.31, 0.37, 0.21, 8);
      round(gold, x, crown + 0.87, z, 0.21, 0.66, 0.025, 8);
    }
  }
  function tower(x, z, top, square) {
    const base = top - (square ? 4.42 : 5.8);
    at(x, z, 0, () => {
      if (square) {
        box(plaster, 0, -0.12, 0, 3.15, base + 0.12, 3.15);
        box(ivory, 0, base - 3.74, 0, 3.38, 0.35, 3.38);
        for (const a of sides) at(0, 0, a, () => {
          panel(tile, 0, base - 0.91, 1.59, 3.16, 0.58);
          opening(0, base - 3.28, 1.6, 1.14, 1.93, shadow, ivory);
          for (const j of [-1, 1]) {
            panel(ash, j * 0.54, base - 7.84, 1.6, 0.49, 2.49);
            panel(ivory, j * 1.38, 1.14, 1.6, 0.22, base - 2.08);
            box(marble, j * 0.79, base + 0.3, 1.48, 0.46, 0.57, 0.46);
          }
        });
        box(marble, 0, base, 0, 3.65, 0.36, 3.65);
        box(ivory, 0, base + 0.36, 0, 1.81, 1.95, 1.81);
        for (const a of sides) at(0, 0, a, () => panel(shadow, 0, base + 0.8, 0.93, 0.54, 1.18));
        round(tile, 0, base + 2.31, 0, 1.67, 1.49, 0.14, 4);
      } else {
        box(plaster, 0, -0.09, 0, 2.45, 4.25, 2.45);
        round(marble, 0, 3.98, 0, 1.84, 1.23, 1.04);
        round(ivory, 0, 5.21, 0, 1.04, base - 6.23, 0.78, 10);
        round(ash, 0, base - 1.02, 0, 0.78, 0.48, 1.26, 10);
        round(marble, 0, base - 0.54, 0, 1.24, 0.54, 1.55, 10);
        round(tile, 0, base, 0, 1.54, 0.69, 1.54, 10);
        round(marble, 0, base + 0.69, 0, 1.61, 0.19, 1.61, 10);
        round(ivory, 0, base + 0.87, 0, 0.76, 2.05, 0.67);
        for (const a of sides) at(0, 0, a, () => panel(shadow, 0, base + 1.07, 0.72, 0.4, 1.36));
        round(west ? tile : 5858679, 0, base + 2.92, 0, 0.99, 2.27, 0.1);
      }
      round(gold, 0, top - 0.64, 0, 0.2, 0.74, 0.04, 6);
    });
  }
  function hall() {
    const rich = tier >= 5, base = rich ? 10.46 : 7.42;
    const stone = rich ? ivory : plaster;
    box(ash, 0, -0.16, 0, 14.99, 0.94, 8.64);
    box(stone, 0, 0.78, -0.56, 14.44, base - 0.78, 7.32);
    for (const a of [0, pi]) at(0, 0, a, () => {
      const face = a ? 4.26 : 3.14;
      for (let i = -2; i <= 2; i++) {
        const x = i * 2.77;
        opening(x, 0.78, face, 1.99, 3.08, i ? windowPane : wood, marble, true);
        if (!a) {
          box(sand, x - 1.39, 0.78, 3.42, 0.57, 3.14, 1.42);
          box(marble, x - 1.39, 3.87, 3.42, 0.79, 0.44, 1.57);
        }
        for (let j = 0; j < (rich ? 2 : 1); j++) for (const d of [-0.5, 0.5])
          opening(x + d, 5 + j * 2.56, face, 0.58, 1.37, windowPane, marble);
      }
    });
    box(sand, 6.94, 0.78, 3.42, 0.57, 3.14, 1.42);
    box(marble, 6.94, 3.87, 3.42, 0.79, 0.44, 1.57);
    box(tile, 0, 4.22, 3.55, 14.66, 0.29, 1.54);
    box(marble, 0, 4.51, 3.55, 14.83, 0.22, 1.67);
    for (const sign of [-1, 1]) at(0, 0, q * sign, () => {
      for (const x of [-2.51, -0.51, 1.49]) opening(x, 1.63, 7.26, 0.88, 2.03, windowPane, marble);
      panel(tile, 0, base - 1.59, 7.26, 6.17, 0.56);
    });
    box(ash, 0, base - 0.12, 0, 14.53, 0.24, 8.64);
    box(stone, 0, base + 0.12, 0, 14.95, 0.31, 8.89);
    for (const side of [-1, 1]) box(marble, 0, base + 0.43, 4.22 * side, 14.91, 0.45, 0.29);
    banner = p(-5.15, base + 0.43, 0.82);
    if (tier < 4) {
      box(sand, 0.99, base + 0.43, -0.71, 5.73, 1.64, 3.16);
      box(marble, 0.99, base + 2.07, -0.71, 6, 0.33, 3.39);
      for (let j = -1; j <= 1; j++) panel(windowPane, 0.99 + j * 1.44, base + 0.82, 0.91, 0.61, 0.94);
    } else {
      const drum = rich ? 2.84 : 1.35, r = rich ? 4.31 : 3.54, x = 1.38, z = -0.18;
      round(sand, x, base + 0.43, z, r + 0.12, drum, r, 12);
      if (rich) at(x, z, 0, () => {
        for (let j = 0; j < 12; j++) at(0, 0, j * pi / 6, () => {
          opening(0, base + 0.86, 4.29, 0.83, 1.68, windowPane, ivory);
        });
      });
      cupola(x, base + 0.43 + drum, z, r, tier === 6 ? gold : rich ? 13486267 : 14332531, true);
    }
  }
  function residence(w, d, stories, rich, crowned) {
    const clay = pick(west ? [14260317, 15715731, 15117683, 13208665] : [13019782, 16768164, 14992784, 14003844]);
    const wall = rich ? pick([ivory, marble, 15062208]) : clay;
    const door = west ? pick([tile, wood, 3434112]) : wood, h = stories * 2.69 + 0.43;
    box(ash, 0, -0.23, 0, w, 0.86, d);
    box(wall, 0, 0.63, 0, w, h - 0.63, d);
    for (const a of sides) at(0, 0, a, () => {
      const front = a === 0 || a === pi, u = front ? w : d, v = (front ? d : w) / 2;
      if (front) panel(door, 0, 0.63, v + 0.026, 1.09, 1.93);
      for (const side of [-1, 1]) {
        const x = side * u * 0.287;
        panel(shadow, x, 1.25, v + 0.034, 0.55, 0.92);
        for (let j = 1; j < stories; j++) {
          const y = j * 2.69 + 1.04;
          panel(windowPane, x, y, v + 0.032, 0.84, 1.32);
          panel(rich ? sand : ivory, x, y - 0.14, v + 0.046, 1.04, 0.13);
        }
      }
    });
    if (!west && stories > 1 && random() > 0.27) {
      const y = 3.03;
      box(wood, 0, y, d / 2, w * 0.6, 2.22, 1.27);
      box(shadow, 0, y + 2.13, d / 2, w * 0.7, 0.24, 1.55);
      for (let i = -2; i <= 2; i++) panel(windowPane, i * w * 0.105, y + 0.71, d / 2 + 0.65, w * 0.073, 1.16);
    }
    box(marble, 0, h, 0, w + 0.32, 0.19, d + 0.32);
    if (crowned) {
      cupola(0, h + 0.19, 0, Math.min(w, d) * 0.441, gold, false);
    } else if (!west && random() > 0.55) {
      gable(11032633, h + 0.19, w + 0.44, d + 0.42, d * 0.27, w * 0.29);
    } else {
      cap(rich ? 14010030 : 13081705, rect(0, h + 0.21, 0, w, d));
      for (const side of [-1, 1]) {
        box(wall, 0, h + 0.19, side * (d - 0.18) / 2, w, 0.51, 0.22);
        box(wall, side * (w - 0.22) / 2, h + 0.19, 0, 0.24, 0.51, d - 0.36);
      }
      if (random() > 0.41) box(wall, w * 0.2, h + 0.19, -d * 0.18, w * 0.4, 0.74 + random() * 0.82, d * 0.42);
    }
  }
  function row(stage, x, z, yaw, w, d, count, stories) {
    const lot = lanes.frontage(x, z, yaw, w, d, count);
    if (!lot) return;
    ({ x, z, w, d, count } = lot);
    const a = Math.sin(yaw), b = Math.cos(yaw), royal = stage === 5;
    build(royal ? [5, 7] : stage, x + a * (d / 2 + 0.56), z + b * (d / 2 + 0.56), w, stories * 2.69 + (royal && tier === 7 ? 4.3 : 2.3), yaw, () => {
      seeded(Math.round(x * 117 + z * 246), () => {
        for (let i = 0; i < count; i++) {
          const px = (i - (count - 1) / 2) * w / count, pz = (random() - 0.5) * 0.49;
          const crowned = royal && tier === 7 && i === (x < 0 ? 1 : 0);
          const high = stories > 1 && !crowned && random() < 0.28 ? stories - 1 : stories;
          at(x + b * px + a * pz, z + b * pz - a * px, yaw, () => residence(w / count - 0.12, d, high, stage >= 5, crowned));
        }
      });
    });
  }
  function canopy(x, z, a, w, color) {
    at(x, z, a, () => {
      const span = 2.18;
      for (const sign of [-1, 1]) box(wood, sign * (w / 2 - 0.11), 0.44, span, 0.13, 2.51, 0.13);
      box(wood, 0, 2.93, span, w, 0.14, 0.17);
      box(wood, 0, 0.56, 0.43, w, 0.78, 0.86);
      for (let j = -1; j <= 1; j++) box([12010791, 15052360, 7569716][j + 1], j * 1.28, 1.34, 0.51, 1.13, 0.24, 0.65);
      const from = mark(), a2 = p(0, 3.49, 0), b = p(0, 3.04, span);
      const hem = (x2, t) => p(x2, 3.49 - 0.45 * t - 0.19 * Math.sin(t * pi), span * t);
      for (let i = 0; i < 9; i++) {
        const tint = i % 2 ? ivory : color, x0 = w * (i / 9 - 0.5), x1 = x0 + w / 9;
        for (let j = 0; j < 3; j++) quad(tint, hem(x0, (j + 1) / 3), hem(x1, (j + 1) / 3), hem(x1, j / 3), hem(x0, j / 3));
        quad(tint, hem(x0, 1), p(x0, 2.68, span + 0.06), p(x1, 2.68, span + 0.06), hem(x1, 1));
      }
      awnings.push({ from, to: mark(), a: a2, b });
    });
  }
  function palm(x, z, height) {
    at(x, z, random() * pi, () => {
      round(wood, 0, 0.06, 0, 0.36, height, 0.2, 6);
      for (let j = 0; j < 9; j++) at(0, 0, j * 2.4, () => {
        const tip = j % 2 ? 2.32 : 3.45, h = j % 2 ? 1.55 : 0.75;
        const base = p(0, height, 0), end = p(0, height + h - 1.26, tip);
        const left = p(-0.68, height + h, tip * 0.61), right = p(0.68, height + h, tip * 0.61);
        const top = p(0, height + h + 0.29, tip * 0.53);
        const leaf = j % 2 ? 9346120 : 5268532;
        tri(leaf, base, left, top);
        tri(leaf, end, top, left);
        tri(6584889, base, top, right);
        tri(6584889, end, right, top);
      });
    });
  }
  function garden(x, z, h) {
    if (!lanes.clear(x, z, west ? 6.1 : 2.46)) return;
    if (west) return palm(x, z, h);
    round(wood, x, 0.07, z, 0.27, h * 0.41, 0.16, 5);
    round(3754795, x, h * 0.3, z, 0.69, h * 0.52, 1.19, 7);
    round(6321220, x, h * 0.82, z, 1.19, h * 0.78, 0.12, 7);
  }
  function basin() {
    const x = 7.69, z = -6.3;
    round(ash, x, 0.21, z, 2.87, 0.51, 2.87, 8);
    round(marble, x, 0.72, z, 2.59, 0.49, 2.59, 8);
    round(tile, x, 1.21, z, 2.33, 0.15, 2.33, 8);
    round(6200989, x, 1.36, z, 2.05, 0.03, 2.05, 12);
    fountain = p(x, 1.39, z);
  }
  function market() {
    cap(ash, rect(0, 0.515, 0, 26.5, 10.3));
    cap(14072722, rect(0, 0.54, 0, 26.1, 9.94));
    for (const x of [-10.37, -5.22, 5.22, 10.37]) for (const z of [-2.53, 2.53])
      cap(pick([12891032, 13417118, 13943206]), rect(x, 0.558, z, 4.96, 4.68));
    lanes.square();
    canopy(-7.63, -5.37, 0, 5.18, scarlet);
    build(2, -13.54, -2.91, 5.12, 3.63, 0, () => canopy(-13.54, -5.37, 0, 4.96, tile));
    build(3, 7.69, -3.11, 5.71, 2.13, 0, basin);
    build(5, 10.44, -8.17, 4.61, 3.63, -q, () => canopy(13.63, -8.17, -q, 4.42, 12944433));
  }
  function quarter() {
    const base = k.upgrade === 4 ? 7.85 : k.upgrade === 5 ? 4.73 : k.upgrade >= 6 ? 13.73 : 0;
    build(
      [1, 4, 5, 6, 7],
      -10.47,
      -4.79,
      14.89,
      tier >= 5 ? 20.07 : tier === 4 ? 15 : 10.83,
      0,
      () => at(-10.47, -9.73, 0, hall),
      base
    );
    row(1, 15.94, -8.31, -q, 10, 4.77, 2, 2);
    row(1, 10.31, 9.31, pi + 0.06, 12.27, 4.74, 3, 2);
    row(1, -10.34, 9.48, pi - 0.08, 12.54, 4.74, 3, 2);
    row(2, 8.39, -16.61, 0.09, 9.38, 4.72, 2, 2);
    row(2, -8.62, -16.97, -0.04, 9.04, 4.47, 2, 2);
    row(3, -10.34, 14.77, -0.08, 12.76, 4.74, 3, 2);
    row(3, 10.15, 14.48, 0.07, 12.45, 4.68, 3, 2);
    build(
      [3, 5],
      -18.39,
      -12,
      4.28,
      tier >= 5 ? 23.71 : 18.8,
      -q,
      () => tower(-16.03, -12.24, tier >= 5 ? 23.16 : 18.51, west)
    );
    for (const x of [-20.73, 20.73]) {
      row(4, x, -7.41, x < 0 ? -q : q, 9.23, 4.21, 2, 3);
      row(4, x, 7.64, x < 0 ? -q : q, 9.21, 4.26, 2, 3);
    }
    row(5, -8.41, 19.78, -0.19, 9.93, 4.46, 2, 3);
    row(5, 8.31, 19.65, 0.18, 9.81, 4.44, 2, 3);
    build(5, -2.84, -12.36, 4.16, 22.7, q, () => tower(-4.78, -12.36, 22.51, false));
    row(6, 8.19, -21.55, pi + 0.19, 9.21, 4.23, 2, 3);
    row(6, -8.06, -21.96, pi - 0.16, 9.26, 4.12, 2, 3);
    const [nx, nz] = lanes.clear(15.83, -16.46, 3.87) ? [15.83, -16.46] : [11.02, -13.65];
    const [sx, sz] = lanes.clear(14.64, 15.97, 3.38) ? [14.64, 15.97] : [11.14, 13.34];
    build(6, nx, nz - 2.35, 4.5, 19.84, pi, () => tower(nx, nz, 19.38, west));
    build(7, sx + 0.17, sz + 2.24, 4.28, 20.61, 0.3, () => tower(sx, sz, 20.31, false));
    seeded(46, () => {
      for (const [x, z] of [[-16.85, 4.22], [12.25, -4.21], [-4.29, 4.02], [4.12, -11.4], [-18.51, 13.07], [18.77, 13.11]])
        garden(x, z, 4.18 + random() * 1.63);
    });
  }
  scaled(scale, () => {
    paving(21.45);
    lanes.draw();
    lanes.branch(-2.17, 6.49, -19.65, 3.69, 2.05);
    lanes.branch(2.22, -11.79, 12.08, -10.43, 2.14);
    if (tier >= 3) seeded(4, () => course(0, 0.54, () => lanes.branch(2.37, 13.54, 19.47, 11.34, 1.92), 3));
    seeded(5, market);
    seeded(6, quarter);
    for (const z of [5.2, 12.6, 20.7, -8.67, -18.91]) posts.push([0, z * scale]);
    for (const x of [-19.51, -8.54, 7.38, 17.68]) posts.push([x * scale, 0]);
  });
  return {
    posts,
    banner,
    roof: [banner[0], banner[2], 0],
    awnings,
    fountain,
    fronts,
    court: lanes.court(scale),
    radius: tier < 3 ? 22.5 : tier <= 4 ? 24 : 26
  };
};
