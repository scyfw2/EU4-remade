window.GloryStudHorse = function(k, x, z, a, size, body, mane, grazing) {
  "use strict";
  const { p, at, scaled, cap, link, round } = k;
  const pi = Math.PI, pale = 15457468, coal = 2696746;
  at(x, z, a, () => scaled(size, () => {
    function sweep(col, sections, n = 6) {
      let previous;
      for (let i = 0; i < sections.length; i++) {
        const [x2, y, z2, h2, w = h2] = sections[i], u = sections[Math.max(0, i - 1)], v = sections[Math.min(i + 1, sections.length - 1)];
        const angle = Math.atan2(v[1] - u[1], v[0] - u[0]);
        const ring = [];
        for (let j = 0; j < n; j++) {
          const t = j * 2 * pi / n, r = h2 * Math.cos(t);
          ring.push(p(x2 - Math.sin(angle) * r, y + Math.cos(angle) * r, z2 + Math.sin(t) * w));
        }
        if (previous) link(col, previous, ring);
        else cap(col, [...ring].reverse());
        previous = ring;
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
};
window.GloryStud = function(k) {
  "use strict";
  var _a, _b, _c;
  const { tier, upgrade, course, seeded, region, random, pick, p, at, scaled, line, tri, quad, rect, cap, box, round, panel, gable, streetTree, arch } = k;
  const pi = Math.PI, half = pi / 2, pace = 3.78, bays = tier < 2 ? 2 : 3;
  const east = region === "ottoman" || region === "maghreb" ? GloryEasternWorks(k) : null;
  const tree = (_a = east == null ? void 0 : east.palm) != null ? _a : streetTree;
  const oak = 8607033, wood = 11237704, dark = 5454382, pale = 15457468, stone = 10258804, glass = 3555658, coal = 2696746, brass = 14923609, hay = 13934931;
  const coat = (_b = east == null ? void 0 : east.wall) != null ? _b : pick(region === "england" ? [11564896, 11102540] : [14199672, 14728838, 14267787]);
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
  const { lane: access, build, onRoad, traffic, fieldGate } = GloryWorksCourt(k, true, east);
  access([[0, -22.42], [0, -18.43], [0, -15.32]], 0.259, 4.61);
  if (fieldGate) access([[0, 17], [0, 22.42]], 0.259, 4.42);
  seeded(381, () => {
    const slabs = east ? [14075299, 14467994, 13481358, 14733228] : [12959148, 12038825, 12433064, 11446685, 11511704, 13090218];
    for (let j = 0; j < 22; j++) {
      const z = j * 1.07 - 7.4;
      const halfWidth = z < -0.5 ? 14.15 : z < 2 ? 9.3 : z < 11 ? 6.6 : 5.82;
      let x = -halfWidth;
      while (x < halfWidth - 0.07) {
        const width = Math.min(halfWidth - x, x === -halfWidth && j % 2 ? 1.06 : 1.83 + 0.48 * random());
        cap(pick(slabs), rect(x + width / 2, 0.242, z, width - 0.07, 1));
        x += width;
      }
      for (const s of [-1, 1]) cap(9998719, rect((halfWidth + 0.19) * s, 0.246, z, 0.31, 1.02));
    }
  });
  const horses = [], rails = [];
  let pen;
  function section(draw) {
    const from = k.mark();
    draw();
    return { from, to: k.mark() };
  }
  function remount(x, z, a, size, body, mane, grazing) {
    const from = k.mark();
    GloryStudHorse(k, x, z, a, size, body, mane, grazing);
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
  function pasture(side) {
    const west = side < 0;
    const lots = west ? [[12.52, 6.67, 5.93, 6.3]] : [[12.69, 9.49, 5.22, 4.97]];
    lots.push(
      [11.41, 13.18, 5.27, 5.28],
      [11.17, 15.65, 5.22, 4.97],
      [10.31, 16.55, 4.68, 4.77],
      [14.63, 1.91, 5.22, 4.97],
      [14.81, 0.58, 4.79, 4.68]
    );
    const [u, z, rx, rz] = lots.find(([x, z2, rx2, rz2]) => !onRoad(side * x, z2, Math.max(rx2, rz2) + 0.45)) || lots.at(-1);
    return { x: side * u, z, rx, rz };
  }
  const left = pasture(-1), right = pasture(1);
  if (k.plan) k.plan.paddocks = [left, right];
  function occupied(x, z, r) {
    const lot = x < 0 ? left : right;
    return Math.hypot(x - lot.x, z - lot.z) < Math.max(lot.rx, lot.rz) + r + 0.28 || onRoad(x, z, r);
  }
  ring(left.x, left.z, left.rx, left.rz, 12);
  remount(left.x - 1.99, left.z + 2.09, 0.22, 1.03, 10375213, 3483169, false);
  remount(left.x + 0.54, left.z - 2.21, pi + 0.28, 0.94, 14735557, 8551285, true);
  if (tier >= 2) {
    ring(right.x, right.z, right.rx, right.rz, 10);
    remount(right.x + 0.74, right.z + 1.28, pi - 0.35, 1.04, 5386791, 2301728, false);
    if (tier >= 3) remount(right.x + 0.17, right.z - 1.82, pi - 0.08, 0.92, 11691065, 4467747, false);
  }
  function brace(col, x, y, u, v, z, w) {
    const a = Math.atan2(v - y, u - x), s = 0.5 * w * Math.sin(a), c = 0.5 * w * Math.cos(a);
    quad(col, p(x + s, y - c, z), p(u + s, v - c, z), p(u - s, v + c, z), p(x - s, y + c, z));
  }
  function stall(x, z, r) {
    const spring = 3.75;
    at(x, z, 0, () => {
      panel(dark, 0, 0.6, 0.01, r * 2, spring - 0.6);
      if (east) east.arch(0, spring, 0.04, r, r * 1.04, 0, glass);
      else for (let i = 0; i < 8; i++) {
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
    if (east) {
      east.cornice(width, 7.35, 6.69, east.africa);
      box(oak, 0, 5.54, 4.46, width, 0.17, 1.61);
      box(east.tile, 0, 5.71, 4.46, width + 0.12, 0.18, 1.79);
      for (let j = 0; j <= count; j++) {
        const x = (j / count - 0.5) * (width - 0.33);
        box(stone, x, 0.28, 5, 0.49, 0.72, 0.49);
        box(pale, x, 1, 5, 0.28, 4.19, 0.28);
        box(east.ashlar, x, 5.19, 5, 0.56, 0.35, 0.55);
      }
    } else {
      box(dark, 0, 6.6, 0, width + 0.63, 0.22, 8);
      gable(tiles, 6.8, width + 0.8, 8.3, 2.6, 1.23);
      box(dark, 0, 9.33, 0, width - 1.45, 0.19, 0.29);
    }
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
        if (east) {
          box(east.ashlar, 0, 7.1, -2.16, 1.58, 1.04, 1.32);
          panel(glass, 0, 7.48, -1.48, 1.16, 0.46);
          box(pale, 0, 8.14, -2.16, 1.77, 0.2, 1.53);
        } else if (i % 2 || tier >= 4) at(0, 2.63, 0, () => {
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
    if (east) east.arch(0, 4.55, 0, 3.28, 3.19, 9.2);
    else arch(0, 4.55, 3.28, 9.2, coat, pale);
    for (const s of [-1, 1]) {
      box(coat, s * 4.13, 0, 0, 1.7, top, 9.2);
      for (const a of [0, pi]) at(0, 0, a, () => {
        box(stone, s * 4.16, 0, 4.62, 1.94, 1.1, 0.72);
        box(pale, s * 3.6, 1, 4.66, 0.61, 3.58, 0.31);
        box(pale, s * 4.15, 4.34, 4.57, 1.9, 0.4, 0.83);
        for (let j = 0; j < 7; j++) panel(pale, s * 4.68, 1 + j, 4.69, 0.67, 0.88);
      });
    }
    if (east) {
      for (const a of [0, pi]) at(0, 0, a, () => {
        for (const s of [-1, 1]) {
          panel(east.tile, s * 4.14, 5.06, 4.63, 0.27, 2.88);
          box(pale, s * 4.67, 7.85, 4.74, 0.63, 0.35, 0.63);
        }
        panel(east.tile, 0, 8.03, 4.64, 8.73, 0.19);
      });
      const roof = east.cornice(9.97, 9.23, top, east.africa);
      if (tier === 1) return;
      const h = tier === 2 ? 1.49 : 3.17;
      box(coat, 0, roof - 0.62, 0, 5.6, h + 0.62, 5.6);
      for (let j = 0; j < 4; j++) at(0, 0, j * half, () => {
        for (const s of [-1, 1]) {
          const x = s * 1.17;
          panel(dark, x, roof - 0.28, 2.82, 1.21, h - 0.57);
          east.arch(x, roof + h - 0.86, 2.84, 0.61, 0.56, 0, dark);
          for (let t = 0; t < h - 0.66; t += 0.4) panel(wood, x, roof + t - 0.16, 2.87, 1.28, 0.1);
        }
      });
      east.cornice(5.61, 5.61, roof + h);
      east.dome(0, roof + h + 0.52, 0, 2.69);
      if (tier >= 3) for (const x of [-3.97, 3.97]) for (const z of [-3.58, 3.58]) {
        box(east.ashlar, x, roof - 0.65, z, 1.21, 2.3, 1.21);
        box(pale, x, roof + 1.65, z, 1.44, 0.19, 1.44);
        round(east.tile, x, roof + 1.84, z, 0.95, 0.86, 0.12, 4);
      }
      return;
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
    for (const side of [-1, 1]) at(side * (5 + pace), 0, 0, () => range(2));
    course(upgrade === 2 ? 8.4 : 11.6, upgrade === 2 ? 17 : 20, gatehouse);
  });
  if (tier >= 2) for (const side of [-1, 1]) {
    if (!occupied(side * 14.4, -9.27, 3.97))
      course(0, 9.52, () => at(side * 14.4, -9.27, -side * 0.78, () => scaled(0.91, () => range(1))), 2);
  }
  if (tier >= 3 && !occupied(17.12, -1.98, 4.22)) course(0, 8.62, () => at(17.12, -1.98, -1.43, () => scaled(0.84, () => range(2))), 3);
  if (tier >= 4 && !occupied(-17.23, -2.84, 3.59)) course(0, 8.62, () => at(-17.23, -2.84, 1.38, () => scaled(0.7, () => range(2))), 4);
  function straw(x, z, r) {
    round(12026424, x, 0.08, z, r * 0.78, 1.19 * r, r, 10);
    round(hay, x, 0.08 + 1.19 * r, z, r * 1.09, 1.34 * r, r * 0.24, 10);
    round(oak, x, 0.08 + 2.53 * r, z, 0.109, 0.54, 0.1, 5);
    for (let i = 0; i < 8; i++) at(x, z, i * pi / 4, () => {
      tri(14989666, p(-0.18, r * 1.16, r * 1.07), p(0.09, r * 1.24, r * 1.11), p(0, r * 2.1, r * 0.57));
    });
  }
  function stack(x, z, r) {
    if (!occupied(x, z, r + 0.13)) straw(x, z, r);
  }
  if (tier < 4) course(0, 6, () => {
    stack(-17.09, -3.69, 1.94);
    stack(-14.77, -1.34, 1.37);
  }, 4);
  if (tier < 3) course(0, 6.54, () => {
    stack(16.97, -3.67, 2.12);
    stack(14.18, -1.35, 1.56);
  }, 3);
  if (tier === 1 && !onRoad(right.x, right.z, 2.23)) course(0, 12.5, () => tree(right.x + 2.22, right.z - 2.33, 8.23), 2);
  seeded(100, () => {
    for (const [x, z] of [[-18.45, 0.62], [-13.26, -14.74], [13.41, -14.45], [18.47, 3.01]]) {
      if (!occupied(x, z, 2.2)) tree(x, z, 4.39 + random() * 1.38);
    }
    if (tier === 1) course(0, 6.92, () => {
      for (const side of [-1, 1]) if (!occupied(side * 15.74, -9.75, 2)) tree(side * 15.74, -9.75, 5.62);
    }, 2);
  });
  for (const [x, z] of [[-7.33, -6.58], [7.33, -6.58]]) {
    box(stone, x, 0.12, z, 3.51, 1.12, 1.46);
    box(6518902, x, 1.24, z, 3.06, 0.04, 1.12);
    for (const s of [-1, 1]) box(pale, x, 1.22, z + s * 0.66, 3.56, 0.22, 0.16);
  }
  function fodder(x, z, angle, stack2) {
    const gold = 15253353, cut = 12816704;
    at(x, z, angle, () => {
      function bundle(x2, y, z2, a) {
        at(x2, z2, a, () => {
          const n = 8;
          const ring2 = (u, r) => Array.from({ length: n }, (_, j) => {
            const t = (j + 0.5) * pi / 4;
            return p(u, y + r * Math.cos(t), r * Math.sin(t));
          });
          let prev = ring2(-1.56, 0.621);
          cap(cut, [...prev].reverse());
          for (const [u, r, paint] of [
            [-0.75, 0.5, hay],
            [-0.62, 0.502, oak],
            [0, 0.646, gold],
            [0.64, 0.501, hay],
            [0.78, 0.51, oak],
            [1.52, 0.617, gold]
          ]) {
            const row = ring2(u, r);
            k.link(paint, prev, row);
            prev = row;
          }
          cap(cut, prev);
          for (const s of [-1, 1]) for (let j = 0; j < 8; j++) {
            const u = s * (j % 2 ? 1.49 : 1.46), h = j % 3 * 0.14, v = 0.13 * (j - 3.5);
            tri(
              j % 2 ? gold : hay,
              p(u, y + h + 0.09, v - 0.08),
              p(u, y + h + 0.11, v + 0.074),
              p(s * (1.64 + 0.17 * Math.sin(j * 4)), y + h, v)
            );
          }
        });
      }
      bundle(0, 0.798, stack2 ? -0.632 : 0, 0.023);
      if (stack2) {
        bundle(-0.064, 0.797, 0.615, -0.018);
        bundle(0.17, 1.817, -0.011, 0.087);
      }
      for (let j = 0; j < 20; j++) {
        const a = 2.4 * j;
        at(
          Math.sin(a) * (1.43 + j % 4 * 0.17),
          Math.cos(a) * (stack2 ? 1.32 : 0.93),
          a * 0.7,
          () => cap(j % 2 ? gold : cut, rect(0, 0.266, 0, 0.18 + j % 6 * 0.077, 0.078))
        );
      }
    });
  }
  const ricks = [[8.07, -4.12], [-7.87, -4.08]].filter(([x, z]) => !occupied(x, z, 2.11));
  ricks.forEach(([x, z], i) => fodder(x, z, i ? 0.19 : -0.083, !i));
  for (const side of [-1, 1]) {
    const pasture2 = side < 0 ? left : right;
    const x = side * (pasture2.z > 14 ? 4.13 : 4.93);
    box(stone, x, 0, 17.41, 1.76, 0.87, 1.74);
    box(coat, x, 0.85, 17.41, 1.29, 2.95, 1.37);
    box(pale, x, 3.8, 17.41, 1.62, 0.42, 1.65);
    round((_c = east == null ? void 0 : east.tile) != null ? _c : stone, x, 4.22, 17.41, 1.1, 0.54, 0.43, 4);
    round(pale, x, 4.76, 17.41, 0.39, 0.51, 0.24, 8);
    const front = side < 0 ? -0.5 : 0.436;
    const xFront = Math.sin(front) * 18.73, zFront = Math.cos(front) * 18.73;
    if (!occupied(xFront, zFront, 3.34)) at(xFront, zFront, pi + front, () => {
      const w = side < 0 ? 6.74 : 5.84;
      box(stone, 0, 0.11, 0, w + 0.13, 0.42, 3.03);
      box(coat, 0, 0.51, -1.32, w, 2.98, 0.31);
      for (const end of [-1, 1]) {
        box(coat, end * (w / 2 - 0.12), 0.45, 0, 0.28, 3.21, 2.73);
        box(oak, end * (w / 2 - 0.14), 0.48, 1.32, 0.35, 3.06, 0.35);
        box(pale, end * (w / 2 - 0.14), 3.32, 1.32, 0.48, 0.33, 0.47);
      }
      box(wood, 0, 3.49, 0, w + 0.45, 0.31, 3.42);
      if (east) {
        east.cornice(w, 2.94, 3.56, east.africa);
        east.arch(0, 2.51, 1.37, w * 0.41, 0.81, 0, dark);
      } else gable(tiles, 3.76, w + 0.69, 3.79, 1.24, 0.79);
      for (const end of [-1, 1]) {
        at(end * w * 0.244, -1.49, pi, () => {
          panel(dark, 0, 1.52, 0, 1.53, 1.29);
          for (let j = -1; j <= 1; j++) panel(oak, j * 0.46, 1.53, 0.02, 0.16, 1.27);
        });
        box(11700561, end * w * 0.217, 0.52, 0.12, w * 0.39, 0.88, 1.95);
        box(hay, end * w * 0.217, 1.4, 0.12, w * 0.39, 0.19, 1.95);
      }
    });
    at(x - side * 0.76, 17.26, half * side * 0.87, () => {
      const dx = side * 2.03;
      for (let j = 0; j <= 4; j++) box(oak, side * j * 1.02, 0.67, 0, 0.18, 2.33, 0.16);
      for (const y of [0.77, 2.5]) box(wood, dx, y, 0, 4.26, 0.29, 0.27);
      for (const angle of [0, pi]) at(dx, 0, angle, () => brace(wood, -2, 0.94, 2, 2.51, 0.096, 0.21));
    });
  }
  seeded(101, () => {
    const earth = [13018486, 12887417, 12690555, 12691074, 12560266, 12297870, 12233108, 12233623];
    const ruts = [11898976, 11703146, 11572592, 11705209, 11705729, 11837061, 11837833, 11904398];
    const kerbs = [12820852, 12887161, 12888453, 13020816, 13284760, 13679777, 14009512, 14272682];
    const setts = [11967866, 12559749, 12626059, 12758675, 13153948, 12957087, 11838607];
    const fade = (t) => {
      t = Math.max(0, Math.min(1, t));
      return t * t * (3 - 2 * t);
    };
    const mix = (a, b, t) => a + (b - a) * t;
    function spine(z, v) {
      const open = z > 0 && !fieldGate;
      const stone2 = open ? 0 : fade((Math.abs(z) - 7.6) / 11.9), trail = open ? fade((z - 16.3) / 6.1) : 0;
      const x = 0.25 * Math.sin(z * 0.33) * (1 - stone2);
      const w = mix(2.6 + 0.19 * Math.cos(0.55 * z), z < 0 ? 2.61 : 2.52, stone2);
      const y = 0.27 + 0.247 * stone2 - trail * (0.076 + 0.09 * Math.abs(v));
      return p(x + w * v * (1 - 0.42 * trail), y, z);
    }
    function surface(rows, vertex, wear) {
      const tracks = [-1, -0.91, -0.53, -0.39, 0.39, 0.53, 0.91, 1];
      let old;
      for (let j = 0; j <= rows; j++) {
        const t = j / rows, edge = wear(t);
        const line2 = tracks.map((v) => vertex(t, v));
        if (old) for (let i = 0; i < 7; i++) {
          const palette = i === 0 || i === 6 ? kerbs : i === 2 || i === 4 ? ruts : earth;
          quad(palette[Math.round(7 * edge)], old[i], line2[i], line2[i + 1], old[i + 1]);
        }
        old = line2;
      }
      for (let j = 0; j < rows; j++) {
        const a = (j + 0.08) / rows, b = (j + 0.93) / rows, t = (a + b) / 2;
        const wearAt = wear(t);
        if (wearAt < 0.025) continue;
        const count = j % 2 ? 4 : 5;
        for (let i = 0; i < count; i++) {
          if (random() > wearAt * 0.93) continue;
          const u = -0.89 + 1.78 * i / count, v = u + 1.73 / count;
          const lift = (t2, v2) => {
            const a2 = vertex(t2, v2);
            a2[1] += 0.012;
            return a2;
          };
          quad(setts[Math.min(6, Math.floor(4 * wearAt + random() * 3))], lift(a, u), lift(b, u), lift(b, v), lift(a, v));
        }
      }
    }
    const trunk = () => surface(56, (t, v) => spine(t * 44.8 - 22.4, v), (t) => t > 0.5 && !fieldGate ? 0 : fade((Math.abs(t * 44.8 - 22.4) - 7.6) / 11.9));
    if (fieldGate) trunk();
    else k.verge(trunk, (x, y, z) => {
      const shoulder = Math.min(1, Math.abs(Math.abs(x) - 1.12));
      return 0.96 * fade((z - 12.9 + 1.64 * shoulder + 0.23 * Math.sin(x * 8)) / 9.6);
    });
    for (const { path, width } of traffic) {
      let lane = function(t, v) {
        const d = t * total;
        const y = rear ? 0.537 : 0.283 + 0.24 * fade((d - 5.2) / 14);
        const r = v * (w + 0.32 * fade((d - total + 6) / 5));
        if (!c && (length < 5.4 || Math.abs(ux) < 0.4))
          return p(d * ux + uz * r, y - 0.044 * (1 - fade(3 * t)), a[1] + d * uz - ux * r);
        if (d < mouth) {
          const h = d / mouth, x = side * 2.12;
          const z = a[1] + (x * uz - r) / ux;
          return p(
            arc(x, x, ux * mouth + uz * r, h),
            y,
            arc(z - side * v * 2.3, z, a[1] + uz * mouth - ux * r, h)
          );
        }
        if (c && d > length - bend && d < length + bend) {
          const h = (d - length + bend) / (2 * bend);
          return p(
            arc(b[0] - ux * bend + uz * r, b[0] + (uz + tz) * r / 2, b[0] + tx * bend + tz * r, h),
            y,
            arc(b[1] - uz * bend - ux * r, b[1] - (ux + tx) * r / 2, b[1] + tz * bend - tx * r, h)
          );
        }
        if (c && d >= length + bend) return p(stop[0] + tx * (d - total) + tz * r, y, stop[1] + tz * (d - total) - tx * r);
        return p(a[0] + d * ux + uz * r, y, a[1] + d * uz - ux * r);
      };
      if (path.at(-1)[0] === 0) continue;
      const [a, b, c] = path, dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
      const ux = dx / length, uz = dz / length, side = Math.sign(dx), w = width / 2;
      const rear = a[1] < -15, stop = c || b;
      const tail = c ? Math.hypot(c[0] - b[0], c[1] - b[1]) : 0, total = length + tail;
      const tx = c ? (c[0] - b[0]) / tail : ux, tz = c ? (c[1] - b[1]) / tail : uz;
      const bend = Math.min(2.2, tail * 0.42), cross = Math.max(0.25, Math.abs(ux));
      const mouth = Math.min((2.18 + w * Math.abs(uz)) / cross + 2.71, length - bend - 0.2);
      const arc = (u, v, w2, t) => mix(mix(u, v, t), mix(v, w2, t), t);
      surface(Math.ceil(total * 1.28), lane, (t) => rear ? 1 : fade((t * total - 4.8) / 13.4));
    }
    for (let i = 0; i < 56; i++) {
      const [x, y, z] = spine(random() * 22 - 10, (random() - 0.5) * 1.84);
      at(x, z, random() * 0.52 - 0.26, () => cap(
        i % 3 ? 12032105 : 14137473,
        rect(0, y + 0.024, 0, 0.21 + random() * 0.35, 0.11 + random() * 0.21)
      ));
    }
  });
  for (const side of [-1, 1]) for (let row = 0; row < 3; row++) seeded(108 + side * 4 + row, () => {
    for (let j = 0; j < bays * 3; j++) {
      const x = side * (5.48 + 1.25 * j) + row * 0.19;
      const paint = pick([10919312, 12169893, 12038565, 13222580]);
      const tile = () => cap(paint, rect(x, 0.315, -7.83 + 0.86 * row + Math.max(0, j - 5) * 0.59, 1.18, 0.78));
      if (j >= 6) course(0, 0.69, tile, 2);
      else tile();
    }
  });
  if (tier === 1) course(0, 2.06, () => {
    at(right.x - 0.19, right.z - 0.49, 0.26, () => {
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
  function hayloft(w, d, barn) {
    const f = d * 0.5, count = Math.max(2, Math.round(w / 2.97)), step = w / count;
    const h = barn ? 4.15 : 3.46;
    box(stone, 0, 0.34, 0, w + 0.19, 0.26, d + 0.17);
    box(coat, 0, 0.54, -f + 0.15, w, h - 0.58, 0.3);
    for (const side of [-1, 1]) {
      box(coat, side * (w / 2 - 0.18), 0.57, 0, 0.36, h - 0.57, d);
      at(side * w / 2, 0, side * half, () => {
        panel(wood, 0, 1.39, 0.017, d * 0.52, 1.33);
        panel(dark, 0, 1.48, 0.042, d * 0.44, 1.15);
        for (let i = -1; i <= 1; i++) panel(oak, i * d * 0.13, 1.48, 0.064, 0.12, 1.15);
      });
    }
    if (!barn) box(coat, 0, 0.57, 0, w - 0.52, h - 0.62, d - 0.04);
    for (let i = 0; i <= count; i++) {
      const u = i * step - w / 2;
      box(pale, u, 0.55, f - 0.12, 0.32, 0.82, 0.36);
      box(oak, u, 1.37, f - 0.11, 0.24, h - 1.34, 0.22);
      if (i === count) break;
      const x = u + step * 0.5;
      at(x, 0, pi, () => {
        panel(pale, 0, 1.01, f + 0.018, step * 0.7, 1.92);
        panel(barn ? oak : shutter, 0, 1.14, f + 0.043, step * 0.61, 1.64);
        brace(dark, -step * 0.25, 1.2, step * 0.25, 2.69, f + 0.09, 0.13);
      });
      if (barn) {
        for (let j = 0; j < (i % 2 ? 2 : 3); j++) {
          box(j === 1 ? 11568967 : hay, x, 0.61 + j * 0.72, -0.13, step - 0.53, 0.69, d * 0.64);
          for (const s of [-1, 1]) box(oak, x + s * step * 0.19, 0.61 + j * 0.72, -0.13, 0.096, 0.72, d * 0.65);
        }
        for (const s of [-1, 1]) brace(oak, x + s * (step * 0.5 - 0.1), h - 0.94, x + s * 0.3, h - 0.11, f, 0.19);
      } else {
        panel(pale, x, 0.65, f + 0.02, step * 0.8, 2.42);
        panel(wood, x, 0.67, f + 0.04, step * 0.7, 2.16);
        panel(shutter, x, 0.66, f + 0.06, step * 0.61, 1.46);
        panel(dark, x, 2.11, f + 0.08, step * 0.62, 0.65);
      }
    }
    box(wood, 0, h - 0.29, f, w + 0.33, 0.27, 0.29);
    if (east) east.cornice(w, d, h, false);
    else {
      const roof = barn ? 10704698 : tiles;
      box(dark, 0, h, 0, w + 0.31, 0.18, d + 0.36);
      gable(roof, h + 0.15, w + 0.56, d + 0.53, d * 0.38, 0.52);
      box(oak, 0, h + 0.12 + d * 0.38, 0, w - 0.44, 0.13, 0.16);
    }
  }
  for (const side of [-1, 1]) {
    build(side * 7.39, -19.38, pi - side * 0.16, 7.39, 3.73, (w, d) => hayloft(w, d, true));
    const tack = (w, d) => hayloft(w, d, false);
    if (!occupied(side * 21.62, -1.58, 3.41)) build(side * 21.62, -1.58, side * half, 8.37, 3.08, tack);
    build(side * 18.82, -10.86, side * 2.14, 7.29, 3.18, tack);
    if (side < 0 && !occupied(-18.59, 11.65, 2.09)) build(-18.59, 11.65, -0.982, 6.48, 3.2, (w, d) => hayloft(w, d, true));
  }
  const fronts = [];
  if (tier > 1) {
    fronts.push({ x: 0, z: -5.96, width: 9.56, height: tier === 2 ? 13.25 : 15.35, yaw: 0, y: 0 });
    if (tier === 2) for (const s of [-1, 1]) fronts.push({ x: s * 11.89, z: -6.36, width: 4.18, height: 8.62, yaw: -s * 0.78, y: 0 });
    else fronts.push({ x: tier === 3 ? 13.62 : -14.05, z: tier === 3 ? -1.41 : -2.36, width: 6.43, height: 7.25, yaw: tier === 3 ? -1.43 : 1.38, y: 0 });
  }
  return { horses, rails, pen, paddock: right, fronts, workStyle: east ? region : null, court: { floor: 0.262, horse: [0, 2, 0.24], gun: [0, 2.2, 0.24] }, posts: [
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
