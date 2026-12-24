"use strict";
window.GloryFoundry = function(k) {
  const {
    tier,
    upgrade,
    course,
    region,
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
    streetTree,
    avenue,
    paving
  } = k;
  const pi = Math.PI, Q = pi / 2, stacks = [];
  const rank = Math.min(4, tier), south = region === "south";
  const brick = pick(south ? [11956046, 12351317] : [11361090, 11032640, 11757132, 10245443]);
  const oxide = 8799030, clinker = 7421746, coal = 3486778, soot = 3222827, iron = 4278348;
  const slate = pick([4543329, 5398121, 5002336]), ridge = 6845050, blue = 5268082;
  const stone = 10655619, sill = 14403492, cream = 14865076, oak = 8672824, timber = 6570283;
  const brass = 13738571, patina = 5796459, cinder = 6971990;
  function rod(color, a, b, r, R = r, n = 4) {
    const [x, y, z] = a, dx = b[0] - x, dy = b[1] - y, dz = b[2] - z;
    const h = Math.hypot(dx, dz), l = Math.hypot(h, dy), u = h ? dz / h : 1, v = h ? -dx / h : 0;
    const ring = ([X, Y, Z], radius) => Array.from({ length: n }, (_, j) => {
      const t = (j * 2 - 1) * pi / n, s = radius * Math.sin(t), c = radius * Math.cos(t) / l;
      return p(X + u * s - v * dy * c, Y - h * c, Z + v * s + u * dy * c);
    });
    const start = ring(a, r), end = ring(b, R);
    link(color, start, end);
    cap(color, end);
    cap(color, start.reverse());
  }
  function archHead(x, y, z, r, rise, paint, trim) {
    const point = (i, offset) => p(x - (r + offset) * Math.cos(i * pi / 6), y + (rise + offset) * Math.sin(i * pi / 6), z);
    for (let i = 0; i < 6; i++) {
      const a = point(i, 0), b = point(i + 1, 0);
      tri(paint, b, a, p(x, y, z));
      quad(trim, a, b, point(i + 1, 0.18), point(i, 0.18));
    }
  }
  function sash(x, y, z, w, h) {
    const r = w * 0.5;
    panel(oxide, x, y - 0.05, z, w + 0.31, h + 0.05);
    panel(soot, x, y, z + 0.027, w, h);
    archHead(x, y + h, z + 0.027, r, 0.27, coal, sill);
    panel(blue, x, y + 0.105, z + 0.04, w - 0.21, h - 0.18);
    panel(coal, x, y, z + 0.057, 0.11, h + 0.22);
    panel(coal, x, y + h * 0.57, z + 0.07, w, 0.1);
    panel(soot, x, y + h - 0.1, z + 0.07, w, 0.1);
    panel(cream, x, y - 0.18, z + 0.081, w + 0.32, 0.18);
  }
  function portal(x, z, w, h, fire) {
    const r = w * 0.5;
    for (const s of [-1, 1]) {
      box(oxide, x + s * (r + 0.15), 0.42, z, 0.38, h - 0.42, 0.37);
      box(stone, x + s * (r + 0.15), 0.37, z, 0.54, 0.68, 0.52);
      box(sill, x + s * (r + 0.15), h - 0.21, z, 0.54, 0.23, 0.5);
      panel(timber, x + s * r * 0.62, 0.48, z + 0.07, r * 0.72, h - 0.48);
    }
    panel(soot, x, 0.47, z + 0.05, w, h - 0.47);
    archHead(x, h, z + 0.11, r, 0.68, coal, sill);
    panel(sill, x, h + 0.51, z + 0.14, 0.36, 0.5);
    for (const s of [-1, 1]) {
      for (const y of [1.05, h - 0.47]) panel(coal, x + s * r * 0.6, y, z + 0.09, r * 0.71, 0.12);
      rod(oak, [x + s * r * 0.93, 1.18, z + 0.12], [x + s * r * 0.32, h - 0.55, z + 0.12], 0.116);
    }
    if (fire) {
      panel(10174753, x, 0.64, z + 0.073, r * 0.52, 1.68);
      panel(15235117, x, 0.72, z + 0.08, r * 0.44, 1.36);
      panel(16763491, x, 0.78, z + 0.09, r * 0.33, 0.94);
      panel(iron, x, 1.47, z + 0.1, r * 0.52, 0.16);
    }
  }
  function stack(x, z, h, r) {
    at(x, z, 0, () => {
      box(cinder, 0, -0.21, 0, 4.08, 1.27, 4.08);
      box(clinker, 0, 1.06, 0, 3.61, 3.54, 3.61);
      box(oxide, 0, 4.6, 0, 3.93, 0.53, 3.93);
      box(sill, 0, 5.13, 0, 3.51, 0.29, 3.51);
      const top = r * 0.63;
      round(brick, 0, 5.42, 0, r, h - 5.42, top, 10);
      for (const f of [0.23, 0.56, 0.8]) {
        const radius = r + (top - r) * f + 0.042;
        round(iron, 0, 5.42 + (h - 5.42) * f, 0, radius, 0.17, radius, 10);
      }
      round(oxide, 0, h - 1.64, 0, top + 0.04, 0.56, top + 0.32, 10);
      round(clinker, 0, h - 1.08, 0, top + 0.32, 0.66, top + 0.31, 10);
      round(cinder, 0, h - 0.42, 0, top + 0.38, 0.42, top + 0.38, 10);
      round(soot, 0, h, 0, top - 0.04, 0.028, top - 0.04, 10);
      stacks.push(p(0, h + 0.035, 0));
    });
  }
  function lantern(width, y, depth) {
    const span = width * 0.83, rise = depth * 0.31;
    gable(slate, y, width + 0.69, depth + 0.68, rise, 0.64);
    const base = y + rise - 0.91;
    box(coal, 0, base, 0, span, 1.73, 2.72);
    for (const side of [0, pi]) at(0, 0, side, () => {
      const n = Math.round(span / 1.38);
      for (let j = 0; j < n; j++) panel(ridge, span * ((j + 0.5) / n - 0.5), base + 0.17, 1.384, span / n - 0.17, 1.43);
      for (let j = 1; j < 4; j++) panel(coal, 0, base + 0.08 + j * 0.36, 1.407, span, 0.11);
    });
    box(iron, 0, base + 1.68, 0, span + 0.67, 0.25, 3.35);
    gable(slate, base + 1.93, span + 0.64, 3.27, 0.81, 1.02);
    box(ridge, 0, base + 2.68, 0, span - 1.31, 0.17, 0.24);
    return base + 2.84;
  }
  function bell(y) {
    box(cream, 0, y - 0.91, 0, 3.3, 1.24, 3.24);
    box(iron, 0, y + 0.23, 0, 3.63, 0.28, 3.63);
    for (const side of [0, Q, pi, -Q]) at(0, 0, side, () => {
      box(cream, 1.27, y + 0.48, 1.27, 0.38, 2.25, 0.38);
      rod(cream, [1.22, y + 1.74, 1.27], [0.54, y + 2.51, 1.27], 0.13);
      rod(cream, [-1.22, y + 1.74, 1.27], [-0.54, y + 2.51, 1.27], 0.13);
    });
    round(brass, 0, y + 1, 0, 0.81, 0.44, 0.51);
    round(12488774, 0, y + 1.44, 0, 0.51, 0.78, 0.34);
    round(soot, 0, y + 2.22, 0, 0.14, 0.41);
    box(iron, 0, y + 2.57, 0, 3.76, 0.35, 3.76);
    round(patina, 0, y + 2.92, 0, 2.59, 1.52, 0.47, 4);
    round(brass, 0, y + 4.44, 0, 0.17, 1.11, 0.08, 6);
    panel(brass, 0.44, y + 5.17, 0, 0.97, 0.4);
  }
  function mill() {
    const bays = rank === 1 ? 5 : rank === 2 ? 7 : 9, w = bays * 2.77, d = 8.12;
    const floors = rank < 3 ? 2 : 3, eave = 4.57 + 2.63 * (floors - 1);
    const outer = (lo, hi, draw) => course(lo, hi, draw, [2, 3]);
    for (let j = 0; j < bays; j++) {
      const bay = j - (bays - 1) / 2, stage = Math.abs(bay) - 1, x = bay * 2.77;
      const place = (draw) => stage >= 2 ? course(0, 10, draw, stage) : draw();
      place(() => {
        box(cinder, x, -0.12, 0, 2.77, 1.18, d + 0.65);
        box(brick, x, 1, 0, 2.77, 5.67, d);
        box(sill, x, 4.05, 0, 2.77, 0.18, d + 0.23);
        for (const a of [0, pi]) at(x, 0, a, () => {
          const z = d * 0.5 + 0.016;
          if (!bay) portal(0, z, 2.3, 3.01, false);
          else sash(0, 1.39, z + 0.04, 1.61, 1.68);
          sash(0, 4.02, z + 0.04, 1.61, 1.68);
          box(oxide, -1.385, 1, z, 0.32, 5.62, 0.25);
        });
      });
    }
    outer(0, 10, () => {
      for (const a of [Q, -Q]) at(0, 0, a, () => {
        const z = w * 0.5 + 0.016;
        box(cinder, 0, -0.12, z, d + 0.65, 1.18, 0.49);
        for (let i = -1; i <= 1; i++) for (let j = 0; j < floors; j++)
          sash(i * d / 3, 1.39 + j * 2.63, z + 0.04, 1.61, 1.68);
        for (const s of [-1, 1]) box(oxide, s * d / 2, 1, z, 0.33, eave - 1.18, 0.26);
      });
    });
    outer(6.61, 20.5, () => {
      box(brick, 0, 6.65, 0, w, eave - 6.65, d);
      if (floors === 3) {
        box(sill, 0, 6.68, 0, w + 0.21, 0.18, d + 0.23);
        for (const a of [0, pi]) at(0, 0, a, () => {
          for (let j = 0; j < bays; j++) {
            const x = 2.77 * (j - bays / 2);
            sash(x + 1.385, 6.65, d / 2 + 0.056, 1.61, 1.68);
            box(oxide, x, 6.62, d * 0.5 + 0.016, 0.32, eave - 6.8, 0.25);
          }
        });
      }
      box(oxide, 0, eave - 0.51, 0, w + 0.33, 0.36, d + 0.35);
      box(sill, 0, eave - 0.15, 0, w + 0.51, 0.23, d + 0.53);
      const roof = lantern(w, eave + 0.09, d);
      if (rank >= 3) bell(roof - 0.22);
      const z = d * 0.5 + 0.34;
      tri(brick, p(-2.72, eave, z), p(2.72, eave, z), p(0, eave + 1.77, z));
      for (const s of [-1, 1]) rod(sill, [s * 2.79, eave, z], [0, eave + 1.81, z], 0.226);
      rod(iron, [0, eave + 0.71, z], [0, eave + 0.71, z + 0.18], 0.46, 0.46, 10);
      rod(brass, [0, eave + 0.71, z + 0.19], [0, eave + 0.71, z + 0.22], 0.32, 0.32, 10);
    });
  }
  function shop(w, d, h, forge) {
    const wall = forge ? brick : pick([12687221, 12157024, 12220761]), roof = forge ? slate : 8931384;
    box(cinder, 0, -0.24, 0, w + 0.5, 1.16, d + 0.49);
    box(wall, 0, 0.89, 0, w, h - 0.89, d);
    for (const a of [0, pi]) at(0, 0, a, () => {
      panel(oxide, 0, h - 0.49, d / 2 + 0.03, w, 0.35);
      for (let i = -2; i <= 2; i++) sash(i * w / 5, 1.54, d / 2 + 0.06, 1.43, h - 2.74);
      for (let i = -2; i < 2; i++) box(oxide, (i + 0.5) * w / 5, 0.82, d / 2, 0.26, h - 1.18, 0.39);
    });
    if (forge) lantern(w, h, d);
    else gable(roof, h, w + 0.58, d + 0.53, d * 0.37, 0.39);
    for (const a of [Q, -Q]) at(0, 0, a, () => {
      const z = w * 0.5 + 0.13;
      tri(wall, p(-d * 0.51, h, z), p(d * 0.51, h, z), p(0, h + d * 0.295, z));
      for (const s of [-1, 1]) {
        rod(oxide, [s * d * 0.54, h - 0.03, z], [0, h + d * 0.305, z], 0.21);
        box(oxide, s * (d * 0.5 - 0.14), 0.52, z, 0.5, h - 0.42, 0.41);
        panel(coal, s * 2.46, 1.25, z + 0.035, 0.71, 2.01);
        panel(sill, s * 2.46, 3.26, z + 0.061, 0.91, 0.17);
      }
      box(sill, 0, h - 0.25, z, d + 0.19, 0.29, 0.49);
      for (let j = 0; j < 3; j++) panel(coal, 0, h + 0.2 + j * 0.31, z + 0.18, 2.37 - 0.43 * j, 0.19);
      portal(0, z, 3.21, 3.26, forge && a === -Q);
    });
  }
  function derrick() {
    box(cinder, 0, -0.18, 0, 2.05, 1.22, 2.04);
    box(timber, 0, 1.02, 0, 0.76, 5.76, 0.73);
    box(oak, -1.72, 6.06, 0, 5.45, 0.44, 0.49);
    rod(oak, [0, 2.14, 0], [-3.64, 6.18, 0], 0.35);
    for (const y of [1.04, 2.45, 5.4, 6.5]) box(iron, 0, y, 0, 0.84, 0.25, 0.8);
    rod(coal, [-4.06, 6.27, 0.21], [-4.06, 3.45, 0.13], 0.058);
    rod(coal, [-4.06, 6.27, -0.21], [-4.06, 3.45, -0.13], 0.058);
    rod(brass, [-4.06, 3.47, -0.17], [-4.06, 3.47, 0.17], 0.29, 0.29, 8);
    for (const s of [-1, 1]) {
      const x = -4.06 + s * 1.34;
      box(timber, x, 0.33, 0, 0.72, 0.62, 1.88);
      rod(coal, [-4.06, 3.34, 0], [x, 1.34, 0.5], 0.053);
      rod(coal, [-4.06, 3.34, 0], [x, 1.34, -0.5], 0.053);
    }
    rod(iron, [-6.18, 1.48, 0], [-2.17, 1.48, 0], 0.43, 0.64, 9);
    rod(soot, [-6.38, 1.48, 0], [-6.05, 1.48, 0], 0.52, 0.52, 9);
    rod(soot, [-2.58, 1.48, 0], [-2.36, 1.48, 0], 0.69, 0.69, 9);
    rod(coal, [-4.07, 1.48, -0.84], [-4.07, 1.48, 0.84], 0.22, 0.22, 6);
  }
  function stores(x, z, angle) {
    at(x, z, angle, () => {
      for (let i = 0; i < 3; i++) {
        const xx = i * 1.62;
        round(oak, xx, 0.32, 0, 0.65, 1.01, 0.8);
        round(oak, xx, 1.33, 0, 0.8, 0.89, 0.65);
        for (const y of [0.62, 1.76]) round(iron, xx, y, 0, 0.756, 0.16);
      }
      for (let j = 0; j < 4; j++) box(j % 2 ? oak : timber, 1.55, 0.31 + j * 0.32, 1.6, 5.51 - j * 0.24, 0.29, 1.09);
    });
  }
  function cart() {
    for (const u of [-1, 1]) {
      box(oak, 1.15, 1.47, u * 0.63, 6.19, 0.23, 0.23);
      box(oak, 0, 1.85, u * 0.94, 4.26, 0.57, 0.17);
      for (const x of [-1.89, 0, 1.89]) box(timber, x, 1.49, u * 1.04, 0.16, 1.14, 0.17);
    }
    box(timber, 0, 1.63, 0, 4.28, 0.23, 2.01);
    for (const x of [-1.41, 1.41]) {
      rod(iron, [x, 1.39, -1.41], [x, 1.39, 1.41], 0.16, 0.16, 6);
      for (const s of [-1, 1]) {
        const hub = [x, 1.39, s * 1.22];
        const pt = (a) => [x + 0.83 * Math.cos(a), 1.39 + 0.83 * Math.sin(a), s * 1.22];
        for (let j = 0; j < 12; j++) {
          rod(iron, pt(j * pi / 6), pt((j + 1) * pi / 6), 0.11);
          if (j % 2 === 0) rod(oak, hub, pt(j * pi / 6), 0.077);
        }
      }
    }
    for (let j = -1; j <= 1; j++) rod(iron, [-1.88, 2.14, j * 0.53], [1.88, 2.14, j * 0.53], 0.28, 0.28, 6);
  }
  paving(21);
  avenue(0.08, 1.42, 0.12, 22.97, 4.16);
  avenue(-20.8, -4.22, 21.5, -4.22, 2.61);
  cap(stone, rect(0, 0.505, 0.37, 19.5, 11.63));
  for (const s of [-1, 1]) {
    for (let j = 0; j < 12; j++) {
      cap(cinder, rect(s * 9.42, 0.517, j * 0.96 - 4.94, 0.27, 0.88));
      cap(iron, rect(s * 9.42, 0.526, j * 0.96 - 4.94, 0.1, 0.63));
    }
    cap(8550757, rect(s * 1.17, 0.522, 8.16, 0.12, 28.31));
  }
  for (let j = 0; j < 110; j++) {
    const x = random() * 18 - 9, z = random() * 11 - 5;
    cap(pick([9142901, 11773329, 12035724]), rect(x, 0.511 + random() * 4e-3, z, 0.35 + random() * 0.73, 0.28));
  }
  at(0, -10.89, 0, mill);
  course(5.41, 24.6, () => stack(-5.3, -17.26, 16.2 + rank * 1.81 + random() * 0.63, 1.81));
  if (rank >= 2) course(upgrade === 2 ? 0 : 5.41, 21.6, () => stack(5.68, -17.26, 13.54 + rank * 1.78 + random() * 0.51, 1.59));
  if (rank >= 4) {
    course(0, 16.9, () => stack(17.82, -9.1, 16.14 + random() * 0.64, 1.56));
    course(0, 4, () => {
      box(clinker, 15.18, -0.12, -9.1, 5.03, 3.32, 2.59);
      box(cinder, 15.18, 3.19, -9.1, 5.03, 0.41, 2.85);
    }, 4);
  }
  course(0, 10.5, () => at(-15.1, 3.78, Q, () => shop(rank >= 3 ? 13.25 : 11.25, 6.71, rank >= 3 ? 5.76 : 4.88, true)), 3);
  if (rank >= 2) k.seeded(15, () => course(0, 9, () => at(15.1, 4.04, -Q, () => shop(rank >= 4 ? 12.81 : 11.53, 6.65, rank >= 4 ? 5.87 : 4.94, false)), [2, 4]));
  else {
    course(0, 5.6, () => at(15.5, 1.06, -Q, () => {
      for (const z of [-2.27, 2.27]) for (const x of [-4.21, 0, 4.21]) box(timber, x, 0, z, 0.41, 3.72, 0.41);
      gable(8931384, 3.53, 9.91, 5.88, 1.84, 0.53);
      for (const s of [-1, 1]) box(timber, 0, 3.21, s * 2.22, 9.52, 0.44, 0.54);
      for (const x of [-2.26, 2.26]) for (let j = 0; j < 6; j++) box(j % 2 ? timber : oak, x, 0.28 + j * 0.37, 0, 4.07, 0.34, 3.53);
    }));
  }
  at(10.27, 10.62, 0.17, derrick);
  if (rank >= 2) course(0, 3.42, () => at(-8.56, -0.49, -0.11, cart), 2);
  stores(-10.16, 9.8, -0.24);
  if (rank >= 3) course(0, 4, () => stores(-18, -10.34, Q), 3);
  if (rank >= 4) course(0, 4, () => stores(20.83, 10.75, -Q), 4);
  k.seeded(16, () => {
    for (const [x, z] of [
      [-20.26, 7.78],
      [-19.23, 11.96],
      [-9.61, 15.91],
      [13.72, 16.43],
      [19.75, 7.69],
      [20.46, 5.92],
      [12.09, -16.84],
      [-13.31, -16.96]
    ]) {
      streetTree(x, z, 3.7 + random() * 1.84);
    }
  });
  return { stacks, court: { floor: 0.524, horse: [0.4, 1.4, 0.21], gun: [0, 2.3, 0.21] }, posts: [
    [-4.5, -3.46],
    [4.5, -3.46],
    [-8.3, 3.63],
    [8.3, 2.59],
    [-3.85, 8.48],
    [3.22, 6.93],
    [-14.49, 14.22],
    [-5.34, 16.68],
    [6.44, 15.61],
    [9.03, -4.17]
  ], radius: 24.5 };
};
