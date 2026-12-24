window.GloryStud = function(k) {
  "use strict";
  const { tier, upgrade, course, seeded, region, random, pick, p, at, scaled, line, tri, quad, rect, cap, link, box, round, panel, gable, streetTree, arch } = k;
  const pi = Math.PI, half = pi / 2, pace = 3.78, bays = tier < 2 ? 2 : 3;
  const oak = 8607033, wood = 11237704, dark = 5454382, pale = 15457468, stone = 10258804, glass = 3555658, coal = 2696746, brass = 14923609, hay = 13934931;
  const coat = pick(region === "england" ? [11564896, 11102540] : [14199672, 14728838, 14267787]);
  const tiles = pick(region === "south" || region === "rhine" ? [10373423, 11952960] : [5464434, 5331304, 6252390]);
  const copper = 5666930, shutter = pick([5399636, 4808274, 7228213]);
  function yard(x, z, w, d, base, tread, edge) {
    const n = 32, rings = [[], [], [], []];
    for (let i = 0; i < n; i++) {
      const a = 2 * pi * i / n, values = [0.66 + random() * 0.09, 0.83 + random() * 0.08, 0.96 + random() * 0.08, 1.12 + random() * 0.09];
      for (let j = 0; j < 4; j++) {
        const t = values[j], xx = x + w * t * Math.sin(a), zz = z + d * t * Math.cos(a);
        rings[j].push(p(xx, base - (j === 3 ? 0.75 : j * 0.018), zz));
      }
    }
    cap(tread, rings[0]);
    for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) {
      const b = (i + 1) % n;
      quad(j === 2 ? edge : j === 1 ? tread : 11636320, rings[j][i], rings[j + 1][i], rings[j + 1][b], rings[j][b]);
    }
    for (let i = 0; i < 32; i++) {
      const a = random() * 2 * pi, r = 0.3 + random() * 0.54;
      at(x + Math.sin(a) * w * r, z + Math.cos(a) * d * r, a, () => cap(i % 3 ? 13215347 : 11109466, rect(0, base + 0.012, 0, 0.23 + random() * 0.66, 0.1 + random() * 0.15)));
    }
  }
  yard(0, 1, 20.4, 20.6, 0.22, 12622696, 11048045);
  const horses = [], rails = [];
  let pen;
  function section(draw) {
    const from = k.mark();
    draw();
    return { from, to: k.mark() };
  }
  function remount(x, z, a, size, body, mane, grazing) {
    const from = k.mark();
    at(x, z, a, () => scaled(size, () => {
      function sweep(col, sections, n = 6) {
        let previous;
        for (let i = 0; i < sections.length; i++) {
          const [x2, y, z2, h2, w = h2] = sections[i], u = sections[Math.max(0, i - 1)], v = sections[Math.min(i + 1, sections.length - 1)];
          const angle = Math.atan2(v[1] - u[1], v[0] - u[0]);
          const ring2 = [];
          for (let j = 0; j < n; j++) {
            const t = j * 2 * pi / n, r = h2 * Math.cos(t);
            ring2.push(p(x2 - Math.sin(angle) * r, y + Math.cos(angle) * r, z2 + Math.sin(t) * w));
          }
          if (previous) link(col, previous, ring2);
          else cap(col, [...ring2].reverse());
          previous = ring2;
        }
        cap(col, previous);
      }
      const waist = 2.98;
      sweep(body, [
        [-1.91, waist + 0.04, 0, 0.28],
        [-1.53, waist, 0, 0.65, 0.63],
        [-0.99, waist, 0, 0.68, 0.64],
        [-0.24, waist - 0.15, 0, 0.72, 0.68],
        [0.57, waist - 0.04, 0, 0.76, 0.62],
        [1.06, waist + 0.04, 0, 0.61, 0.55],
        [1.36, waist, 0, 0.23]
      ], 8);
      sweep(mane, [[-1.69, 3.3, 0, 0.2], [-2.1, 2.99, 0, 0.22], [-2.2, 2.21, 0.06, 0.19], [-2.34, 1.4, 0.16, 0.15], [-2.51, 1.01, 0.23, 0.04]], 5);
      for (const side of [-1, 1]) for (const fore of [false, true]) {
        const xx = fore ? 0.92 : -1.23, s = side * 0.375, rest = side * (fore ? 0.16 : -0.18), foot = xx + rest - (fore ? 0.07 : 0.26);
        sweep(body, [
          [xx, 3.02, s, fore ? 0.3 : 0.4],
          [xx + (fore ? -0.12 : 0.18), 2.44, s, 0.27],
          [xx + rest * 0.68 - (fore ? 0.03 : 0.3), 1.64, s, 0.154],
          [foot - 0.09, 0.85, s, 0.1],
          [foot, 0.64, s, 0.135]
        ], 5);
        sweep(fore && side < 0 ? pale : mane, [[foot - 0.09, 0.99, s, 0.11], [foot + 0.01, 0.59, s, 0.12]], 5);
        round(coal, foot + 0.05, 0.36, s, 0.164, 0.25, 0.129, 6);
      }
      if (grazing) {
        sweep(body, [[0.77, 3.06, 0, 0.55], [1.46, 2.96, 0, 0.53, 0.41], [1.96, 2.37, 0, 0.38, 0.32], [2.22, 1.82, 0, 0.29, 0.24]]);
        sweep(mane, [[0.7, 3.57, 0, 0.14], [1.51, 3.4, 0, 0.15], [2.04, 2.83, 0, 0.12], [2.45, 1.88, 0, 0.1]], 5);
      } else {
        sweep(body, [[0.73, 3.05, 0, 0.61, 0.54], [1.19, 3.73, 0, 0.49, 0.39], [1.48, 4.27, 0, 0.38, 0.32], [1.69, 4.5, 0, 0.29, 0.27]]);
        sweep(mane, [[0.48, 3.65, 0, 0.16], [0.91, 4.17, 0, 0.2], [1.31, 4.62, 0, 0.14], [1.62, 4.68, 0, 0.11]], 5);
      }
      const h = grazing ? 1.74 : 4.43, b = grazing ? 2.23 : 1.71, run = grazing ? -0.03 : 0.69, drop = grazing ? 1.03 : 0.78;
      sweep(body, [
        [b - 0.19, h + 0.08, 0, 0.24],
        [b + 0.06, h - 0.05, 0, 0.35, 0.28],
        [b + run * 0.67, h - drop * 0.62, 0, 0.22, 0.19],
        [b + run, h - drop, 0, 0.19, 0.2]
      ]);
      sweep(mane, [[b + run * 0.88, h - drop * 0.89, 0, 0.209], [b + run + 0.03, h - drop - 0.026, 0, 0.19]], 5);
      for (const sign of [-1, 1]) {
        const ex = b + (grazing ? 0.24 : -0.09);
        sweep(body, [[ex, h + 0.12, sign * 0.13, 0.105], [ex + (grazing ? 0.29 : 0.06), h + (grazing ? 0.22 : 0.55), sign * 0.18, 0.018]], 4);
        round(coal, b + (grazing ? 0.25 : 0.22), h - 0.12, sign * 0.26, 0.058, 0.096, 0.066, 4);
      }
    }));
    horses.push({ from, to: k.mark(), x, z, yaw: a, size, grazing });
  }
  function fence(x, z, u, v, hinge = false) {
    line(x, z, u, v, (span) => {
      const n = Math.ceil(span / 4.65);
      for (let i = 0; i < n; i++) {
        const xx = span * (i / n - 0.5);
        box(dark, xx, 0, 0, 0.31, 2.63, 0.35);
        box(wood, xx, 2.59, 0, 0.34, 0.14, 0.37);
      }
      const slats = () => {
        for (const y of [1.12, 2.1]) box(wood, 0, y, 0.03, span, 0.23, 0.18);
      };
      if (hinge) Object.assign(hinge, section(slats));
      else slats();
    });
  }
  function ring(x, z, rx, rz, count) {
    const mark = upgrade === tier && x > 0;
    const fill = () => yard(x, z, rx * 1.02, rz * 1.015, 0.38, 12230771, 9015894);
    if (mark) pen = section(fill);
    else fill();
    const pts = Array.from({ length: count }, (_, i) => {
      const a = (i + (x > 0 ? 0 : 0.5)) * 2 * pi / count;
      return [x + rx * Math.sin(a), z + rz * Math.cos(a)];
    });
    pts.forEach((q, i) => {
      const end = pts[(i + 1) % count];
      if (!mark) return fence(...q, ...end);
      const hinge = i === 2 ? { x: q[0], z: q[1] } : null;
      rails.push({ ...section(() => fence(...q, ...end, hinge)), hinge });
    });
  }
  ring(-13.45, 6.95, 6.85, 7.21, 12);
  remount(-15.51, 9.3, 0.22, 1.03, 10375213, 3483169, false);
  remount(-11.98, 4.46, pi + 0.28, 0.94, 14735557, 8551285, true);
  if (tier >= 2) {
    ring(13.65, 9.56, 5.53, 5.43, 10);
    remount(13.81, 10.77, pi - 0.35, 1.04, 5386791, 2301728, false);
    if (tier >= 3) remount(12.86, 7.67, pi - 0.08, 0.92, 11691065, 4467747, false);
  }
  function brace(col, x, y, u, v, z, w) {
    const a = Math.atan2(v - y, u - x), s = 0.5 * w * Math.sin(a), c = 0.5 * w * Math.cos(a);
    quad(col, p(x + s, y - c, z), p(u + s, v - c, z), p(u - s, v + c, z), p(x - s, y + c, z));
  }
  function stall(x, z, r) {
    const spring = 3.75;
    at(x, z, 0, () => {
      panel(dark, 0, 0.6, 0.01, r * 2, spring - 0.6);
      for (let i = 0; i < 8; i++) {
        const curve = (j, radius, d) => p(radius * Math.cos(j * pi / 8), spring + radius * Math.sin(j * pi / 8), d);
        tri(glass, p(0, spring, 0.03), curve(i, r, 0.03), curve(i + 1, r, 0.03));
        quad(i === 3 || i === 4 ? stone : pale, curve(i, r, 0.05), curve(i, r + 0.26, 0.05), curve(i + 1, r + 0.26, 0.05), curve(i + 1, r, 0.05));
      }
      panel(pale, 0, 3.63, 0.08, 2 * r + 0.6, 0.18);
      for (const s of [-1, 1]) {
        panel(pale, s * (r + 0.13), 0.61, 0.07, 0.26, 3.13);
        panel(shutter, s * r * 0.48, 0.76, 0.05, r * 0.87, 2.19);
        panel(wood, s * r * 0.48, 2.82, 0.073, r * 0.9, 0.16);
        brace(wood, s * 0.11, 0.87, s * (r - 0.11), 2.76, 0.08, 0.12);
        for (let j = 0; j < 2; j++) panel(wood, s * (0.23 + j * 0.49), 2.92, 0.06, 0.095, 0.72);
      }
    });
  }
  function range(count) {
    const width = count * pace;
    box(stone, 0, -0.12, 0, width + 0.32, 1.12, 7.73);
    box(coat, 0, 0.91, 0, width, 5.61, 7.35);
    for (const h of [5.31, 6.37]) box(pale, 0, h, 0, width + 0.27, 0.24, 7.79);
    box(dark, 0, 6.6, 0, width + 0.63, 0.22, 8);
    gable(tiles, 6.8, width + 0.8, 8.3, 2.6, 1.23);
    box(dark, 0, 9.33, 0, width - 1.45, 0.19, 0.29);
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5) * pace - width / 2;
      stall(x, 3.7, 1.23);
      at(x, 0, 0, () => {
        panel(dark, 0, 5.7, 3.72, 1.27, 0.5);
        for (let i2 = -1; i2 <= 1; i2++) panel(wood, i2 * 0.31, 5.7, 3.75, 0.11, 0.5);
        at(0, -3.71, pi, () => {
          panel(pale, 0, 1.7, 0, 2.12, 2.93);
          panel(glass, 0, 1.95, 0.04, 1.59, 2.4);
          panel(wood, 0, 1.92, 0.07, 0.14, 2.44);
          panel(wood, 0, 3.07, 0.08, 1.6, 0.16);
          panel(dark, 0, 5.68, 0.06, 1.52, 0.55);
        });
        if (i % 2 || tier >= 4) at(0, 2.63, 0, () => {
          box(oak, 0, 6.8, 0, 1.71, 1.42, 1.89);
          panel(dark, 0, 7.03, 0.97, 1.25, 1.02);
          for (const x2 of [-0.3, 0, 0.3]) panel(wood, x2, 7.08, 0.99, 0.12, 0.95);
          at(0, 0, half, () => gable(tiles, 8.22, 2.24, 2.04, 0.79, 0.09));
        });
      });
    }
    for (const sign of [-1, 1]) at(sign * (width / 2 + 0.04), 0, sign * half, () => {
      for (const x of [-1.85, 1.85]) {
        panel(pale, x, 2, 0, 1.62, 2.65);
        panel(glass, x, 2.2, 0.035, 1.3, 2.21);
        panel(dark, x, 2.2, 0.078, 0.11, 2.21);
        panel(dark, x, 3.33, 0.09, 1.32, 0.15);
      }
    });
  }
  function gatehouse() {
    const top = 4.55 + 3.28 * 1.18;
    arch(0, 4.55, 3.28, 9.2, coat, pale);
    for (const s of [-1, 1]) {
      box(coat, s * 4.13, 0, 0, 1.7, top, 9.2);
      for (const a of [0, pi]) at(0, 0, a, () => {
        box(stone, s * 4.16, 0, 4.62, 1.94, 1.1, 0.72);
        box(pale, s * 3.6, 1, 4.66, 0.61, 3.58, 0.31);
        box(pale, s * 4.15, 4.34, 4.57, 1.9, 0.4, 0.83);
        for (let j = 0; j < 7; j++) panel(pale, s * 4.68, 1 + j, 4.69, 0.67, 0.88);
      });
    }
    box(pale, 0, top, 0, 10.33, 0.4, 9.75);
    box(oak, 0, top + 0.4, 0, 10.8, 0.24, 9.91);
    gable(tiles, top + 0.63, 11.36, 10.43, 3.5, 2.29);
    for (const a of [0, pi]) at(0, 0, a, () => {
      box(pale, 0, 7.27, 4.68, 0.82, 1.26, 0.52);
      if (tier >= 2) {
        tri(pale, p(-4.2, 8.96, 4.97), p(4.2, 8.96, 4.97), p(0, 11.84, 4.97));
        tri(coat, p(-3.08, 9.19, 5), p(3.08, 9.19, 5), p(0, 11.36, 5));
        at(0, 3.31, half, () => gable(tiles, 8.98, 3.87, 8.73, 2.98));
        const edge = (i, r, d) => p(r * Math.cos(i * pi / 8), 10.06 + r * Math.sin(i * pi / 8), d);
        for (let i = 0; i < 16; i++) {
          tri(pale, p(0, 10.06, 5.31), edge(i, 0.85, 5.31), edge(i + 1, 0.85, 5.31));
          quad(dark, edge(i, 0.85, 5.32), edge(i, 0.99, 5.32), edge(i + 1, 0.99, 5.32), edge(i + 1, 0.85, 5.32));
        }
        brace(coal, 0, 10.06, 0.42, 10.43, 5.34, 0.12);
        brace(coal, 0, 10.06, -0.29, 10.67, 5.35, 0.11);
      }
    });
    if (tier < 2) return;
    const tall = tier >= 3, y = tall ? 15 : 13;
    box(pale, 0, 10.36, 0, 3.28, y - 10.36, 3.28);
    for (let j = 0; j < 4; j++) at(0, 0, j * half, () => {
      panel(glass, 0, 11.98, 1.69, 2.09, y - 12.19);
      if (tall) for (let h = 12.1; h < 14.81; h += 0.36) panel(wood, 0, h, 1.74, 2.1, 0.11);
      box(pale, 1.43, 11.33, 1.43, 0.64, y - 11.33, 0.64);
    });
    box(dark, 0, y, 0, 3.94, 0.38, 3.94);
    round(copper, 0, y + 0.38, 0, 3.05, 1.34, 1.29, 4);
    round(copper, 0, y + 1.72, 0, 1.31, tall ? 2.7 : 1.6, 0.21, 8);
    const vane = y + (tall ? 4.42 : 3.32);
    round(brass, 0, vane, 0, 0.29, 0.53, 0.19, 6);
    if (tier >= 4) {
      round(dark, 0, vane, 0, 0.083, 1.83, 0.08, 5);
      box(brass, 0, vane + 1.21, 0, 2.78, 0.15, 0.16);
      for (const a of [0, pi]) at(0, 0, a, () => {
        tri(brass, p(-1.95, vane + 1.22, 0.13), p(-0.84, vane + 0.7, 0.13), p(-0.84, vane + 1.74, 0.13));
      });
    }
  }
  at(0, -11.83, 0, () => {
    for (const s of [-1, 1]) course(0, 9.52, () => at(s * (5 + bays * pace / 2), 0, 0, () => range(bays)), 2);
    course(upgrade === 2 ? 8.4 : 11.6, upgrade === 2 ? 17 : 20, gatehouse);
  });
  if (tier >= 3) course(0, 8.62, () => at(17.8, -2.09, -half, () => scaled(0.88, () => range(2))));
  if (tier >= 4) at(-17.95, -3.55, half, () => scaled(0.71, () => range(2)));
  function straw(x, z, r) {
    round(12026424, x, 0.08, z, r * 0.78, 1.19 * r, r, 10);
    round(hay, x, 0.08 + 1.19 * r, z, r * 1.09, 1.34 * r, r * 0.24, 10);
    round(oak, x, 0.08 + 2.53 * r, z, 0.109, 0.54, 0.1, 5);
    for (let i = 0; i < 8; i++) at(x, z, i * pi / 4, () => {
      tri(14989666, p(-0.18, r * 1.16, r * 1.07), p(0.09, r * 1.24, r * 1.11), p(0, r * 2.1, r * 0.57));
    });
  }
  if (tier < 4) {
    straw(-18, -4.09, 2.17);
    straw(-14.8, -2.54, 1.54);
  } else {
    straw(-20.35, -8.85, 1.82);
    straw(-18.55, -11.32, 1.38);
  }
  if (tier < 3) course(0, 6.54, () => {
    straw(16.97, -4.46, 2.31);
    straw(14.18, -1.61, 1.61);
  }, 3);
  if (tier === 1) course(0, 12.5, () => streetTree(15.8, 5.6, 8.23), 2);
  seeded(100, () => {
    for (const [x, z] of [[-21.4, 1.18], [-9.93, -18.36], [13.22, -18.36], [21.67, 3.25]]) {
      streetTree(x, z, 5.56 + random() * 2.42);
      for (let i = 0; i < 3; i++) round(i % 2 ? 8096060 : 5596215, x + i - 1, 0.04, z + 0.87, 0.84, 0.96 + random(), 0.39, 6);
    }
  });
  for (const [x, z] of [[-7.33, -6.58], [7.33, -6.58]]) {
    box(stone, x, 0.12, z, 3.51, 1.12, 1.46);
    box(6518902, x, 1.24, z, 3.06, 0.04, 1.12);
    for (const s of [-1, 1]) box(pale, x, 1.22, z + s * 0.66, 3.56, 0.22, 0.16);
  }
  for (const side of [-1, 1]) {
    const x = side * 4.93;
    box(stone, x, 0, 17.41, 1.76, 0.87, 1.74);
    box(coat, x, 0.85, 17.41, 1.29, 2.95, 1.37);
    box(pale, x, 3.8, 17.41, 1.62, 0.42, 1.65);
    round(stone, x, 4.22, 17.41, 1.1, 0.54, 0.43, 4);
    round(pale, x, 4.76, 17.41, 0.39, 0.51, 0.24, 8);
    fence(x + side * 0.73, 17.42, x + side * 6.26, 16.95);
    box(oak, x + side * 6.26, 0, 16.95, 0.35, 2.72, 0.36);
    at(x - side * 0.76, 17.26, half * side * 0.87, () => {
      const dx = side * 2.03;
      for (let j = 0; j <= 4; j++) box(oak, side * j * 1.02, 0.67, 0, 0.18, 2.33, 0.16);
      for (const y of [0.77, 2.5]) box(wood, dx, y, 0, 4.26, 0.29, 0.27);
      for (const angle of [0, pi]) at(dx, 0, angle, () => brace(wood, -2, 0.94, 2, 2.51, 0.096, 0.21));
    });
  }
  function lane(z) {
    const curve = Math.max(0, z - 10) / 15;
    return 0.45 * Math.sin(z * 0.26) + 1.26 * curve;
  }
  for (let j = -23; j < 25; j++) {
    const frame = (z) => {
      const x = lane(z), y = 0.262 - 0.34 * Math.max(0, (Math.abs(z - 1) - 20) / 4), r = 2.57 + 0.35 * Math.cos(0.54 * z);
      const end = Math.max(0, (Math.abs(z - 1) - 19) / 5);
      return [-r, -1.45, -1.06, 1.06, 1.45, r].map((dx) => p(x + dx * (1 - 0.44 * end), y - end * 0.053 * Math.abs(dx), z));
    };
    const back = frame(j), front = frame(j + 1);
    for (let i = 0; i < 5; i++) {
      const dirt = i === 1 || i === 3 ? 12030308 : i === 2 ? 13282425 : 12689004;
      quad(dirt, front[i], front[i + 1], back[i + 1], back[i]);
    }
  }
  seeded(101, () => {
    for (let i = 0; i < 72; i++) {
      const z = random() * 42 - 20, x = lane(z) + (i % 2 === 0 ? 1 : -1) * (0.37 + random() * 2.83);
      at(x, z, random() * 0.52 - 0.26, () => cap(
        i % 3 ? 12032105 : 14137473,
        rect(0, 0.283, 0, 0.21 + random() * 0.35, 0.11 + random() * 0.21)
      ));
    }
  });
  for (const side of [-1, 1]) for (let row = 0; row < 3; row++) seeded(108 + side * 4 + row, () => {
    for (let j = 0; j < bays * 3; j++) {
      const x = side * (5.48 + 1.25 * j) + row * 0.19;
      const paint = pick([11640448, 12166537, 12167831, 13153692]);
      const tile = () => cap(paint, rect(x, 0.315, -7.83 + 0.86 * row, 1.18, 0.78));
      if (j >= 6) course(0, 0.69, tile, 2);
      else tile();
    }
  });
  if (tier === 1) course(0, 2.06, () => {
    at(12.5, 9, 0.26, () => {
      for (const z of [-1.45, 1.45]) {
        for (const end of [-1, 1]) at(3.19 * end, z, half, () => {
          for (const a of [0, pi]) at(0, 0, a, () => {
            brace(oak, -0.71, 0.22, 0.63, 1.88, 0.08, 0.29);
            brace(wood, 0.71, 0.22, -0.63, 1.88, 0.11, 0.29);
          });
        });
        box(oak, 0, 1.14, z, 7.49, 0.32, 0.32);
      }
    });
  }, 2);
  return { horses, rails, pen, court: { floor: 0.262, horse: [0, 2, 0.24], gun: [0, 2.2, 0.24] }, posts: [
    [1.48, -4.17],
    [-1.49, -3.82],
    [-10.38, -4.35],
    [10.74, -4.35],
    [-4.86, 4.26],
    [5.23, 4.96],
    [-2.53, 12.66],
    [2.42, 12.66],
    [-3.17, 20.29],
    [3.17, 20.29]
  ], radius: 25 };
};
