"use strict";
window.GloryThames = (() => {
  const scale = 1.36;
  function banks(x) {
    const t = Math.max(0, Math.min(1, (Math.abs(x) - 13.7) / 22));
    const bend = t * t * (3 - 2 * t) * (x < 0 ? 10.95 : 15.5);
    const north2 = 6.18 + 0.29 * Math.cos((x + 4) * 0.23) + bend;
    return [north2, north2 + 7.61 + 0.24 * Math.sin(0.26 * x) + 1.05 * Math.sin(Math.PI * t) ** 2];
  }
  function water(x, z) {
    if (Math.abs(x) > 27.5 || z < 5.8 || z > 25) return false;
    const [a, b] = banks(x);
    return z > a && z < b;
  }
  const bridgeX = 15.6, [north, south] = banks(bridgeX), bridgeZ = (north + south) / 2;
  const edge = (south - north) / 2, ramp = 2.41;
  const deck = (z) => 2.2 - 1.66 * Math.max(0, Math.min(1, (Math.abs(z - bridgeZ) - edge) / ramp));
  const southGate = bridgeZ + edge + ramp;
  const turn = Array.from({ length: 9 }, (_, j) => {
    const a = j * Math.PI / 16;
    return [bridgeX - 2.19 * (1 - Math.cos(a)), southGate - 1.25 + 2.19 * Math.sin(a)];
  });
  const stand = [7.52, 19.37];
  return { scale, banks, water, bridgeX, bridgeZ, edge, ramp, deck, southGate, turn, stand };
})();
window.GloryNorth = function(k) {
  const {
    pi,
    quarter,
    stone,
    chalk,
    ash,
    oak,
    shade,
    pane,
    brass,
    iron,
    random,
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
    line,
    avenue,
    paving,
    streetTree,
    terrace,
    arch
  } = k;
  const honey = 13939068, pale = 15849638, buff = 11639935, soot = 4801866;
  const lead = 4411747, leadCap = 6845307, copper = 4223078, jade = 6330505;
  const glass = 2767172, white = 16775400, marble = 15130835, pewter = 10001303;
  const both = [-1, 1], faces = [0, quarter, pi, -quarter];
  function lawn(c, x, z, w, d, y = 0.54) {
    cap(c, rect(x, y, z, w, d));
  }
  function path(x, z, u, v, w = 1.4, c = 14272682) {
    line(x, z, u, v, (l) => lawn(c, 0, 0, l, w, 0.58 + 0.012 * random()));
  }
  function trees(x, z, u, v, n, h) {
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) / n;
      streetTree(x + a * (u - x), z + a * (v - z), h * (0.87 + 0.26 * random()));
    }
  }
  function hip(x, z, w, d, y, rise, c) {
    at(x, z, 0, () => gable(c, y, w, d, rise, Math.min(0.35 * w, 0.43 * d)));
    box(c, x, y + rise - 0.08, z, w - 2 * Math.min(0.35 * w, 0.43 * d) + 0.26, 0.19, 0.28);
  }
  function needle(x, z, w, y, h, c, finial = true) {
    const a = rect(x, y, z, w, w), b = rect(x, y + h * 0.22, z, w * 0.69, w * 0.69);
    link(c, a, b);
    const tip = p(x, y + h, z);
    for (let i = 0; i < 4; i++) tri(c, b[i], b[(i + 1) % 4], tip);
    if (finial) round(brass, x, y + h * 0.91, z, 0.092, 0.39, 0, 5);
  }
  function lancet(x, y, z, w, h, c) {
    const bottom = h - w * 0.55;
    panel(glass, x, y, z, w, bottom);
    tri(glass, p(x - w / 2, y + bottom, z), p(x + w / 2, y + bottom, z), p(x, y + h, z));
    panel(c, x, y, z + 0.016, w * 0.096, h * 0.86);
    panel(c, x, y + h * 0.53, z + 0.025, w, 0.1);
    panel(c, x, y - 0.08, z + 0.034, w * 1.17, 0.1);
  }
  function dial(y, z, r) {
    function disc(c, r2, d, segments = 24) {
      const center = p(0, y, z + d);
      const edge = (a) => p(r2 * Math.cos(a), y + r2 * Math.sin(a), z + d);
      for (let i = 0; i < segments; i++) tri(c, center, edge(i * 2 * pi / segments), edge((i + 1) * 2 * pi / segments));
    }
    function stroke(a, begin, end, w, d, c) {
      const v = (l, b) => p(Math.sin(a) * l + Math.cos(a) * b, y + Math.cos(a) * l - Math.sin(a) * b, z + d);
      quad(c, v(begin, -w), v(begin, w), v(end, w), v(end, -w));
    }
    disc(iron, r * 1.1, 0.04);
    disc(brass, r * 1.035, 0.065);
    disc(white, r * 0.934, 0.094);
    for (let i = 0; i < 12; i++) stroke(i * pi / 6, 0.68 * r, 0.91 * r, 0.053 * r, 0.112, iron);
    stroke(-pi / 3, 0, 0.56 * r, 0.068 * r, 0.13, iron);
    stroke(pi / 3, -0.13 * r, 0.78 * r, 0.048 * r, 0.14, iron);
    disc(3417110, r * 0.12, 0.16, 8);
  }
  function stairs(x, z, w, h, n, depth) {
    for (let i = 0; i < n; i++) box(i % 2 ? marble : stone, x, 0.26, z - i * depth, w - i * 0.12, 0.34 + h * (i + 1) / n, depth + 0.02);
  }
  function pillar(x, z, r, base, h) {
    box(marble, x, base, z, r * 2.52, 0.21, r * 2.52);
    round(white, x, base + 0.21, z, r, h - 0.56, 0.86 * r, 8);
    round(marble, x, base + h - 0.35, z, r * 1.07, 0.19, r * 1.36, 8);
    box(white, x, base + h - 0.16, z, r * 2.68, 0.16, r * 2.68);
  }
  function dome(y, us) {
    const roof = us ? 15197145 : 6056054, edge = us ? white : 9935774;
    round(pewter, 0, y, 0, 4.66, 0.39, 4.75, 24);
    round(marble, 0, y + 0.39, 0, 4.69, 0.33, 4.69, 24);
    round(4737866, 0, y + 0.72, 0, 3.7, 3.71, 3.7, 24);
    for (let i = 0; i < 24; i++) at(0, 0, i * pi / 12, () => {
      round(white, 0, y + 0.72, 4.04, 0.25, 3.71, 0.205, 6);
      box(marble, 0, y + 4.11, 4.04, 0.55, 0.32, 0.55);
      if (i % 2 === 0) panel(12959661, 0.49, y + 0.83, 3.69, 0.59, 3.02);
    });
    round(pewter, 0, y + 4.43, 0, 4.38, 0.27, 4.64, 24);
    round(white, 0, y + 4.7, 0, 4.69, 0.32, 4.69, 24);
    round(marble, 0, y + 5.02, 0, 4.29, 1.29, 4.29, 24);
    for (let i = 0; i < 24; i++) at(0, 0, i * pi / 12, () => panel(pane, 0, y + 5.25, 4.3, 0.51, 0.7));
    round(roof, 0, y + 6.31, 0, 4.49, 0.29, 4.49, 24);
    const bands = us ? [[4.28, 6.6], [4.13, 8], [3.51, 9.66], [2.51, 10.89], [1.12, 11.79]] : [[4.33, 6.6], [4.05, 8.11], [3.44, 9.28], [2.42, 10.13], [1.12, 10.78]];
    for (let j = 1; j < bands.length; j++) {
      const [r, a] = bands[j - 1], [s, b] = bands[j];
      round(roof, 0, y + a, 0, r, b - a, s, 24);
      for (let i = 0; i < 16; i++) at(0, 0, i * pi / 8, () => {
        quad(
          edge,
          p(-0.085, y + a, r + 0.045),
          p(0.085, y + a, r + 0.045),
          p(0.061, y + b, s + 0.045),
          p(-0.061, y + b, s + 0.045)
        );
      });
    }
    const top = y + bands.at(-1)[1];
    round(edge, 0, top, 0, 1.23, 0.38, 1.23, 12);
    round(glass, 0, top + 0.38, 0, 0.75, 1.63, 0.75);
    for (let j = 0; j < 8; j++) at(0, 0, j * quarter / 2, () => box(marble, 0, top + 0.38, 0.79, 0.24, 1.63, 0.31));
    round(roof, 0, top + 2.01, 0, 1.02, 0.59, 0.39);
    round(us ? 6641734 : brass, 0, top + 2.6, 0, 0.23, 1.6, 0.08, 6);
    if (!us) box(brass, 0, top + 3.36, 0, 1.04, 0.16, 0.19);
    else round(5328448, 0, top + 2.88, 0, 0.3, 0.9, 0.38, 6);
  }
  function gothicHall(x, z, w, d, h, rise, wall, trim, roof, bays, levels = 2) {
    at(x, z, 0, () => {
      box(ash, 0, 0.1, 0, w + 0.56, 1.32, d + 0.56);
      box(wall, 0, 1.32, 0, w, h - 1.32, d);
      box(trim, 0, 1.24, 0, w + 0.49, 0.36, d + 0.49);
      box(trim, 0, h - 0.38, 0, w + 0.43, 0.38, d + 0.43);
      hip(0, 0, w + 0.4, d + 0.39, h, rise, roof);
      for (const a of faces) at(0, 0, a, () => {
        const side = Math.abs(a) === quarter;
        const depth = (side ? w : d) / 2, n = side ? Math.round(d / 2) : bays;
        const step = (side ? d : w) / n;
        for (let j = 0; j < n; j++) {
          const x2 = (j + 0.5 - n / 2) * step, dy = (h - 2) / levels;
          for (let i = 0; i < levels; i++) lancet(x2, 1.92 + i * dy, depth + 0.025, 0.57 * step, dy - 0.39, trim);
          if (!side || j) {
            const u = x2 - step / 2;
            box(wall, u, 1.4, depth, 0.38, h - 1.08, 0.48);
            box(trim, u, h + 0.29, depth, 0.43, 0.23, 0.51);
            needle(u, depth, 0.42, h + 0.52, 0.92, trim, false);
          }
        }
      });
    });
  }
  function clockTower(top, w, wall, trim, roof) {
    const center = top - w * 0.55;
    box(wall, 0, 0.38, 0, w, top - 0.38, w);
    for (const y of [1.4, top - w, top - w - 1.85, top - 0.37])
      box(trim, 0, y, 0, w + 0.51, 0.38, w + 0.51);
    for (const a of faces) at(0, 0, a, () => {
      const z = w / 2;
      box(trim, z - 0.16, 1.42, z - 0.15, 0.57, top - 1.18, 0.59);
      needle(z - 0.16, z - 0.15, 0.54, top + 0.21, 2.22, roof);
      for (const s of [-1, 0, 1]) {
        lancet(s * w * 0.197, 3.32, z + 0.024, 0.15 * w, top - w - 5.74, trim);
        panel(shade, s * w * 0.25, top - w - 1.29, z + 0.044, 0.17 * w, 1.02);
      }
      dial(center, z, w * 0.342);
    });
  }
  function towerBridge(channel) {
    const { bridgeZ, edge, ramp, deck } = GloryThames;
    const end = edge + ramp, pier = edge - 0.94, top = deck(bridgeZ), span = 2 * pier;
    const blue = 3176097, dark = 2184308, light = 7252424, ivory = 14736332;
    const granite = 9604485, ashlar = 12433578, slate = 3621977, gold = 13934651;
    const level = (x) => deck(bridgeZ - x);
    function beam(col, x, y, u, v, z, w, d) {
      const a = Math.atan2(v - y, u - x), dx = 0.5 * w * Math.sin(a), dy = 0.5 * w * Math.cos(a);
      const section = (x2, y2) => [
        p(x2 + dx, y2 - dy, z + d / 2),
        p(x2 + dx, y2 - dy, z - d / 2),
        p(x2 - dx, y2 + dy, z - d / 2),
        p(x2 - dx, y2 + dy, z + d / 2)
      ];
      const lo = section(x, y), hi = section(u, v);
      link(col, lo, hi);
      cap(col, lo.reverse());
      cap(col, hi);
    }
    for (const side of both) at(0, 0, side < 0 ? pi : 0, () => {
      box(dark, pier / 2, top - 0.38, 0, pier, 0.33, 3.41);
      box(granite, edge / 2, top - 0.13, 0, edge, 0.13, 3.25);
      box(iron, 0.034, top, 0, 0.065, 0.023, 3.08);
      beam(granite, edge, top - 0.12, end, 0.42, 0, 0.24, 3.25);
      for (const s of both) {
        const z = s * 1.61;
        for (const [a, b] of [[0, pier], [pier, edge], [edge, end]]) {
          const y = level(a), v = level(b);
          beam(blue, a, y - 0.2, b, v - 0.2, z, 0.29, 0.23);
          beam(ivory, a, y + 0.04, b, v + 0.04, z, 0.135, 0.31);
          beam(light, a, y + 0.48, b, v + 0.48, z, 0.113, 0.105);
          const n = Math.ceil((b - a) / 0.48);
          for (let j = 0; j < n; j++) {
            const x = a + (b - a) * j / n;
            box(blue, x, level(x) + 0.07, z, 0.062, 0.4, 0.073);
          }
        }
        box(granite, end - 0.08, -0.22, z, 0.51, 1.62, 0.52);
        box(ivory, end - 0.08, 1.38, z, 0.59, 0.14, 0.59);
        round(iron, end - 0.08, 1.52, z, 0.11, 0.53, 0.095);
        round(gold, end - 0.08, 2.05, z, 0.16, 0.25, 0.12);
        round(iron, end - 0.08, 2.3, z, 0.22, 0.14, 0.02, 6);
      }
    });
    for (const side of both) at(pier * side, 0, quarter, () => {
      const ring = (y, r, h) => [
        [-r, h - 0.67],
        [-r * 0.48, h],
        [r * 0.48, h],
        [r, h - 0.67],
        [r, -h + 0.67],
        [r * 0.48, -h],
        [-r * 0.48, -h],
        [-r, -h + 0.67]
      ].map(([d, x]) => p(x, y, d)).reverse();
      const foot = ring(channel ? -4.02 : 0.28, 1.28, 3.06), plinth = ring(1.3, 1.13, 2.91);
      link(8945524, foot, plinth);
      cap(granite, plinth);
      const lip = ring(1.52, 1.24, 2.96);
      link(ashlar, plinth, lip);
      cap(ashlar, lip);
      box(granite, 0, 1.52, 0, 5.33, 0.53, 1.98);
      box(ivory, 0, 2.05, 0, 5.4, 0.135, 2.09);
      arch(0, 5.73, 1.5, 1.82, ashlar, ivory);
      for (const s of both) {
        box(ashlar, s * 1.98, 2.18, 0, 0.97, 5.19, 1.82);
        box(granite, s * 1.95, 2.19, 0, 1.09, 0.6, 1.97);
        box(ivory, s * 1.95, 2.79, 0, 1.14, 0.15, 2.06);
      }
      box(ashlar, 0, 7.36, 0, 4.95, 2.61, 1.82);
      for (const y of [7.38, 8.56, 9.84]) box(ivory, 0, y, 0, 5.04, 0.15, 1.98);
      for (const a of [0, pi]) at(0, 0, a, () => {
        for (const s of both) {
          lancet(s * 1.76, 3.11, 0.932, 0.34, 1.05, ivory);
          lancet(s * 1.76, 4.59, 0.932, 0.34, 1.05, ivory);
          box(ivory, s * 1.55, 5.57, 0.94, 0.36, 0.15, 0.19);
          box(ashlar, s * 1.42, 7.52, 0.927, 0.13, 2.28, 0.19);
        }
        for (const x of [-0.91, -0.46, 0, 0.46, 0.91]) {
          lancet(x, 7.67, 0.936, 0.31, 0.68, ivory);
          lancet(x, 8.86, 0.936, 0.3, 0.79, ivory);
        }
        panel(granite, 0, 7.08, 1.02, 0.44, 0.27);
        box(ivory, 0, 7.28, 1.03, 0.64, 0.17, 0.19);
        for (const s of both) {
          const x = s * 2.26, z = 0.78;
          round(granite, x, 2.18, z, 0.35, 0.77, 0.32, 8);
          round(ashlar, x, 2.95, z, 0.29, 7.12, 0.29, 8);
          for (const y of [3.02, 7.35, 8.55, 9.81]) round(ivory, x, y, z, 0.34, 0.14, 0.33, 8);
          round(ashlar, x, 9.95, z, 0.32, 0.47, 0.34, 8);
          round(ivory, x, 10.42, z, 0.38, 0.14, 0.39, 8);
          round(slate, x, 10.56, z, 0.42, 1.24, 0.04, 8);
          round(gold, x, 11.78, z, 0.082, 0.31, 0.024, 6);
          panel(glass, x, 10.03, z + 0.343, 0.12, 0.24);
        }
        at(2.47, 0, quarter, () => {
          lancet(0, 3.21, 0.04, 0.53, 1.14, ivory);
          lancet(0, 4.72, 0.04, 0.53, 1.14, ivory);
          for (const s of both) {
            lancet(0.273 * s, 6.03, 0.05, 0.34, 0.83, ivory);
            lancet(0.273 * s, 7.68, 0.05, 0.34, 0.69, ivory);
            lancet(0.273 * s, 8.89, 0.05, 0.34, 0.76, ivory);
          }
        });
      });
      box(lead, 0, 9.94, 0, 4.46, 0.19, 1.83);
      gable(slate, 10.1, 4.29, 1.88, 1.25, 0.71);
      box(leadCap, 0, 11.31, 0, 2.9, 0.105, 0.16);
      for (const s of [-1, 0, 1]) needle(s * 1.16, 0, 0.37, 11.05, 0.66, slate);
    });
    for (const s of both) {
      const z = s * 1.36, l = span - 1.75;
      box(dark, 0, 8.55, z, l, 0.21, 0.62);
      box(blue, 0, 8.76, z, l, 0.08, 0.64);
      box(light, 0, 9.55, z, l, 0.11, 0.68);
      box(lead, 0, 9.66, z, l, 0.115, 0.72);
      const n = 5, bay = l / n;
      for (let i = 0; i < n; i++) {
        const x = i * bay - l / 2;
        box(blue, x, 8.79, z, 0.082, 0.76, 0.59);
        for (const k2 of both) beam(k2 === 1 ? ivory : light, x, 9.17 - k2 * 0.36, x + bay, 9.17 + k2 * 0.36, z + s * 0.27, 0.081, 0.112);
      }
      at(0, z, s < 0 ? pi : 0, () => {
        for (const x of [-1, 0, 1]) {
          const r = x === 0 ? 0.19 : 0.094;
          box(blue, x, 9.16, 0.345, r * 1.94, r * 2.14, 0.073);
          panel(gold, x, 9.16 - r * 0.68, 0.395, r * 1.23, r * 1.36);
        }
        for (let j = 1; j < n; j++) box(leadCap, j * bay - l / 2, 9.77, 0, 0.044, 0.035, 0.72);
      });
      for (const d of both) {
        const chain = (t) => [d * (pier + 0.9 + (end - pier - 0.97) * t), 9.11 - 7.57 * t - 6.88 * t * (1 - t)];
        for (let i = 0; i < 10; i++) {
          const [x, y] = chain(i / 10), [u, v] = chain((i + 1) / 10), a = z + s * 0.31;
          beam(blue, x, y, u, v, a, 0.31, 0.29);
          beam(light, x, y + 0.128, u, v + 0.128, a + 0.023 * s, 0.082, 0.31);
          if (i > 0 && i % 2 === 0) box(ivory, x, level(x), a, 0.094, y - level(x), 0.134);
        }
      }
    }
  }
  function london() {
    var _a, _b;
    const channel = (_a = k.river) == null ? void 0 : _a.thames, profile = GloryThames.banks;
    const { bridgeX, bridgeZ } = GloryThames;
    paving(25, 5.38);
    if (!channel) {
      for (let j = -44; j < 44; j++) {
        const x = j * 0.58, u = x + 0.58, [a, b] = profile(x), [c, d] = profile(u);
        quad(4747134, p(x, 0.57, b), p(u, 0.57, d), p(u, 0.57, c), p(x, 0.57, a));
      }
      for (let i = 0; i < 31; i++) {
        const x = 42 * random() - 21;
        lawn(6853538, x, profile(x)[0] + 1.9 + random() * 3.8, 0.37 + 1.41 * random(), 0.08, 0.61);
      }
    }
    for (const side of both) {
      let section = function(x) {
        const z = profile(x)[south ? 1 : 0], slope = (profile(x + 0.04)[south ? 1 : 0] - z) * 25;
        const fade = Math.min(1, Math.max(0, 1 - (limit - Math.abs(x)) / 5.47));
        const fall = channel ? fade * fade : 0;
        const h = 0.52 - 2.7 * fall;
        const width = (south ? 2.95 : 3.11) * (1 - 0.78 * fade) * Math.hypot(1, slope);
        return { x, z, slope, h, width, fade, pt: (d, y) => p(x, h + y, z + side * (d + 1.32 * fall)) };
      };
      const south = side === 1, limit = south ? 22.12 : 26.81;
      const n = Math.ceil(limit * 1.24);
      for (let j = -n; j < n; j++) {
        const a = section(j * limit / n), b = section((j + 1) * limit / n);
        const slab = (c, s, t, y) => quad(c, a.pt(s, y), b.pt(s, y), b.pt(t, y), a.pt(t, y));
        const wall = (c, d, y, z) => quad(c, a.pt(d, y), b.pt(d, y), b.pt(d, z), a.pt(d, z));
        const paved = 11970964, trim = 14865850;
        const base = channel ? -4.1 : -0.59;
        wall(j % 3 ? 9866104 : 9405549, 0, base, 0.03);
        if (channel) {
          wall(6841428, -0.026, -3.21, -2.13);
          wall(7235931, -0.021, -1.11, -0.99);
        }
        quad(ash, a.pt(a.width, base), b.pt(b.width, base), b.pt(b.width, -0.032), a.pt(a.width, -0.032));
        quad(paved, a.pt(0, -0.032), b.pt(0, -0.032), b.pt(b.width, -0.032), a.pt(a.width, -0.032));
        for (const u of [a, b]) if (u.fade > 0.99)
          quad(stone, u.pt(0, base), u.pt(u.width, base), u.pt(u.width, 0), u.pt(0, 0));
        if (Math.abs((a.x + b.x) / 2 - bridgeX) < 1.8) continue;
        wall(stone, -0.035, -0.28, 0.22);
        wall(trim, -0.09, 0.22, 0.34);
        slab(trim, -0.09, 0.36, 0.34);
        wall(stone, 0.36, -0.05, 0.34);
        slab(j % 2 ? 13615788 : 12826528, 0.42, 0.68, 0.016);
        if (!(j % 5) && a.fade < 0.33 && Math.abs(a.x - bridgeX) > 2.42) {
          at(a.x, a.z, -Math.atan(a.slope), () => {
            box(ash, 0, a.h + base, 0, 0.38, 0.33 - base, 0.52);
            box(trim, 0, a.h + 0.33, 0, 0.5, 0.12, 0.62);
            if (!south && j % 10 === 0) {
              round(iron, 0, a.h + 0.45, 0, 0.095, 1.77, 0.07, 6);
              round(brass, 0, a.h + 2.22, 0, 0.18, 0.37, 0.25, 5);
              round(iron, 0, a.h + 2.59, 0, 0.29, 0.22, 0.05, 5);
            }
          });
        }
      }
    }
    at(bridgeX, bridgeZ, quarter, () => towerBridge(channel));
    at(-8, profile(-8)[0] + 2.26, -0.045, () => {
      const y = channel ? -2.8 : 0;
      box(oak, 0, y + 0.43, 0, 5.7, 0.73, 1.47);
      box(soot, 0, y + 0.97, 0, 5.81, 0.23, 1.55);
      box(chalk, -0.38, y + 1.18, 0, 2.67, 0.46, 1.1);
      round(soot, 0.22, y + 1.64, 0, 0.22, 0.99, 0.19);
      for (const s of both) tri(oak, p(2.91 * s, y + 1.17, -0.75), p(2.91 * s, y + 1.17, 0.75), p(3.7 * s, y + 1.17, 0));
    });
    gothicHall(0, -1.18, 23.6, 7.25, 8.83, 2.27, honey, pale, lead, 13);
    at(11.82, 0.14, 0, () => {
      clockTower(19.5, 4.29, honey, pale, lead);
      box(lead, 0, 19.52, 0, 4.71, 0.32, 4.71);
      link(lead, rect(0, 19.83, 0, 4.65, 4.65), rect(0, 22.15, 0, 2.63, 2.63));
      box(brass, 0, 22.14, 0, 2.82, 0.29, 2.82);
      box(honey, 0, 22.4, 0, 2.42, 1.08, 2.42);
      for (const a of faces) at(0, 0, a, () => {
        for (const s of [-1, 0, 1]) panel(iron, s * 0.62, 22.47, 1.25, 0.32, 0.88);
      });
      needle(0, 0, 2.83, 23.47, 4.16, lead);
      round(brass, 0, 27.35, 0, 0.14, 1.09, 0);
    });
    at(-12.52, -0.72, 0, () => {
      box(honey, 0, 0.15, 0, 5.62, 14, 5.62);
      for (const y of [1.27, 6.28, 11.22, 13.73]) box(pale, 0, y, 0, 6.05, 0.47, 6.05);
      for (const a of faces) at(0, 0, a, () => {
        box(pale, 2.64, 1.3, 2.64, 0.69, 13.96, 0.69);
        needle(2.64, 2.64, 0.7, 15.22, 1.51, honey);
        for (let j = -2; j <= 2; j++) {
          for (const y of [1.99, 7.03, 11.78]) lancet(j * 0.87, y, 2.85, 0.63, y > 11 ? 1.57 : 3.89, pale);
          box(honey, j * 0.93, 14.2, 2.74, 0.56, 0.51, 0.43);
        }
      });
      hip(0, 0, 5.64, 5.64, 14.2, 1.29, leadCap);
    });
    box(honey, -1, 8.33, -1, 3.63, 3.73, 3.63);
    needle(-1, -1, 3.68, 12.06, 5.95, lead);
    for (const x of [-6.63, 4.76]) gothicHall(x, 2.12, 3.47, 2.38, 9.73, 1.77, honey, pale, lead, 2);
    at(-6.23, -11.57, -0.05, () => {
      box(chalk, 0, 0.13, 0, 13.67, 7.17, 7.4);
      box(marble, 0, 7.29, 0, 13.96, 0.47, 7.79);
      box(chalk, 0, 0.15, 0, 8.1, 7.76, 9.19);
      for (const s of both) {
        at(0, 0, s === 1 ? 0 : pi, () => {
          for (let j = -5; j <= 5; j++) lancet(j * 1.15, 2, Math.abs(j) < 4 ? 4.63 : 3.74, 0.67, 4.51, white);
        });
        at(6.88 * s, 0, s * quarter, () => {
          box(marble, 0, 7.08, 0.52, 7.94, 0.69, 1.36);
          for (let j = 0; j < 6; j++) pillar((j - 2.5) * 1.31, 0.82, 0.33, 0.37, 6.74);
        });
      }
      dome(7.89, false);
    });
    function row(points, depth, levels, shop = 0) {
      const runs = points.slice(1).map(([x, z], j) => Math.atan2(z - points[j][1], x - points[j][0]));
      const stations = points.map(([x, z], j) => {
        var _a2, _b2;
        const a = (_a2 = runs[j - 1]) != null ? _a2 : runs[0], b = (_b2 = runs[j]) != null ? _b2 : a;
        const nx = -(Math.sin(a) + Math.sin(b)) / (1 + Math.cos(b - a));
        const nz = (Math.cos(a) + Math.cos(b)) / (1 + Math.cos(b - a));
        return (r) => [x + nx * r, z + nz * r];
      });
      const w = 0.5 * depth;
      for (const [i, floors] of levels.entries()) {
        let bays = function(first, last, sign, store, end = false) {
          line(...first, ...last, (l) => {
            const n = Math.max(2, Math.round(l / 1.39)), span = l / n;
            if (store) {
              const paint = [2969672, 5583669, 3032146][q % 3];
              panel(paint, 0, 0.79, 0.037 * sign, l, 1.81);
              box(paint, 0, 2.43, 0.12 * sign, l, 0.39, 0.31);
              box(pale, 0, 2.59, 0.307 * sign, l * 0.52, 0.083, 0.03);
              box(marble, 0, 2.82, 0.15 * sign, l, 0.113, 0.38);
            }
            for (let j = 0; j < n; j++) for (let y = 0; y < floors; y++) {
              const door = (sign > 0 || store) && !end && j === 0 && !y, show = store && !y;
              const xx = (j + 0.5 - n * 0.5) * span, yy = door ? 0.81 : 1.12 + y * 1.54;
              const size = span * (show ? 0.84 : door ? 0.61 : 0.46);
              panel(door ? 4271140 : glass, xx, yy, 0.06 * sign, size, door ? 1.49 : show ? 1.15 : 0.83);
              if (!door) panel(chalk, xx, yy - 0.11, 0.075 * sign, size + 0.09, 0.11);
              if (show && !door) panel(buff, xx, yy, 0.079 * sign, 0.06, 1.15);
            }
          });
        };
        const a = stations[i], b = stations[i + 1], q = i + Math.round(Math.abs(points[0][0]));
        const v = (lot, r, y) => {
          const [x, z] = lot(r);
          return p(x, y, z);
        };
        const ring = (y, r) => [v(a, r, y), v(b, r, y), v(b, -r, y), v(a, -r, y)];
        const wall = [12027498, 10772553, 10246983, 11832950, 8802373][q % 5];
        const h = 0.94 + 1.54 * floors + (q % 3 === 1 ? 0.36 : 0);
        const roof = [leadCap, lead, 5331301, 5003365][q % 4];
        link(ash, ring(-0.63, w + 0.09), ring(0.82, w + 0.09));
        link(wall, ring(0.82, w), ring(h, w));
        link(marble, ring(h - 0.19, w + 0.12), ring(h, w + 0.12));
        link(roof, ring(h, w + 0.12), ring(h + 1.17, 0.21));
        cap(leadCap, ring(h + 1.17, 0.21));
        for (const d of both) bays(a(d * w), b(d * w), d, d === shop && floors > 1);
        if (!i) bays(a(-w), a(w), 1, false, true);
        if (i === levels.length - 1) bays(b(-w), b(w), -1, false, true);
        if (q % 3 === 2 && floors > 1) {
          for (const side of both) {
            const [u, v2] = a(side * w * 0.63), [x, z] = b(side * w * 0.63);
            at((u + x) * 0.5, (v2 + z) * 0.5, -runs[i] + (side < 0 ? pi : 0), () => {
              box(marble, 0, h + 0.13, 0, 0.87, 0.75, 0.85);
              panel(glass, 0, h + 0.26, 0.44, 0.52, 0.49);
              gable(leadCap, h + 0.87, 1.02, 1.05, 0.29, 0.27);
            });
          }
        }
        const [cx, cz] = a(0.16);
        at(cx, cz, -runs[i], () => {
          box(9914935, 0.42, h + 0.59, 0, 0.68, 1.48, 0.73);
          box(stone, 0.42, h + 2.07, 0, 0.76, 0.19, 0.79);
          for (const x of [0.26, 0.6]) round(10246208, x, h + 2.26, 0, 0.122, 0.35, 0.13, 5);
        });
        const inner = w + 0.02, outer = w + 0.53;
        quad(12365719, v(a, outer, 0.43), v(b, outer, 0.43), v(b, inner, 0.43), v(a, inner, 0.43));
      }
    }
    row([[-22.52, -7.77], [-22.21, -12.21], [-20.22, -15.95], [-16.48, -18.29]], 3.68, [3, 2, 3], 1);
    row([[-16.89, -7.69], [-16.89, -11.45], [-16.23, -14.54]], 3.11, [2, 2]);
    row([[-14.36, -20.66], [-10.1, -21.11], [-5.71, -20.85], [-1.48, -20.42]], 3.77, [3, 4, 3]);
    row([[-9.16, -24.96], [-5.28, -24.7], [-1.62, -24.28]], 2.77, [2, 2]);
    const northEast = (_b = k.plan) == null ? void 0 : _b.exits.some((e) => e.angle > 2.28 && e.angle < 2.91);
    if (northEast) row([[2.42, -23.33], [6.98, -23.05], [10.74, -21.8]], 3.78, [3, 3]);
    else row([[2.42, -23.33], [6.98, -23.05], [11.28, -21.8], [14.57, -19.35]], 3.78, [3, 3, 2]);
    row([[16.19, -17.86], [18.69, -15.57], [20.39, -11.81], [20.39, -7.73]], 4.05, [3, 2, 3], 1);
    row([[3.46, -9.25], [7.11, -9.25], [10.47, -9.25], [14.03, -9.25]], 3.37, [2, 3, 2], 1);
    row([[3.34, -16.69], [7.3, -16.13], [11.22, -15.45]], 3.02, [2, 3]);
    row([[13.63, -15.26], [13.69, -11.62]], 3.14, [2]);
    row([[-21.19, -4.19], [-21.19, -0.37], [-20.66, 3.51]], 3.93, [3, 3], 1);
    row([[-24.57, -3.91], [-24.61, 0.19], [-24.34, 3.81]], 2.56, [2, 2]);
    row([[-24.7, 6.36], [-20.78, 5.46]], 2.58, [2], 1);
    row([[19.59, 3.33], [19.86, -0.61], [19.86, -4.07]], 4.07, [3, 3], 1);
    row([[23.83, 4.51], [24.29, 0.72], [24.14, -3.18]], 3.42, [2, 2]);
    row([[19.44, 5.12], [22.86, 6.52]], 2.31, [2], 1);
    avenue(-23.41, -5.96, 23.41, -5.96, 1.9);
    avenue(-16.96, -6.1, -16.96, 4.41, 1.9);
    for (const x of [-16.96, bridgeX]) {
      round(stone, x, -0.11, 4.1, 2.07, 0.53, 2.07, 16);
      round(11970189, x, 0.42, 4.1, 1.89, 0.032, 1.89, 16);
    }
    avenue(bridgeX, -8.72, bridgeX, 4.54, 2.44);
    avenue(0.46, -23.88, 1.85, -6.03, 2.11);
    avenue(-20.44, 4.54, bridgeX, 4.54, 1.95);
    path(0.85, -19.42, 7.48, -19.06, 1.47);
    path(7.48, -19.06, 13.06, -17.36, 1.29);
    path(13.06, -17.36, 14.94, -17.13, 0.72);
    if (northEast) k.seeded(406, () => {
      avenue(13.06, -17.36, 13.03, -20.65, 1.66);
      avenue(13.03, -20.65, 14.17, -23.91, 1.93);
    });
    path(16.17, -14.21, 15.6, -8.72, 1.27);
    path(1.42, -12.83, 11.58, -12.35, 1.44);
    trees(-16.63, 5.54, -7.42, 5.54, 4, 3.22);
    trees(-19.49, -11.85, -19.76, -7.79, 2, 2.59);
    trees(22.98, -12.82, 23.27, -7.92, 2, 3.01);
    trees(-8.61, -18.28, -2.68, -19.44, 3, 2.84);
    row([[-17.74, 18.81], [-14.08, 17.95], [-10.29, 17.89], [-6.71, 17.63], [-3.53, 17.68]], 3.43, [2, 3, 2, 2], -1);
    row([[-0.36, 18.01], [2.25, 18.17]], 3.33, [2], -1);
    row([[-13.88, 21.78], [-10.56, 21.84], [-7.08, 22.11], [-3.41, 22.26]], 2.93, [1, 2, 2]);
    row([[-0.29, 22.61], [2.73, 22.57]], 3.02, [2], 1);
    row([[17.12, 20.82], [19.86, 21.52]], 3.08, [2], 1);
    path(-11.03, 20.03, -2.07, 20.08, 0.68);
    const pave = (color, y, points) => cap(color, points.map(([x, z]) => p(x, y, z)).reverse());
    const apron = [
      [2.38, 16.17],
      [13.98, 16.17],
      [15.68, 17.83],
      [13.64, 20.16],
      [8.03, 22.62],
      [3.49, 23.11],
      [2.38, 21.42]
    ];
    pave(9405040, 0.493, apron);
    pave(12102038, 0.506, apron.map(([x, z]) => [7.6 + (x - 7.6) * 0.96, 19.4 + (z - 19.4) * 0.93]));
    path(-2.07, 20.08, 3.18, 20.02, 1.23);
    path(3.18, 20.02, 8.04, 19.44, 1.28);
    path(8.04, 19.44, 13.56, 17.26, 1.42);
    avenue(-1.91, 14.65, -1.91, 23.92, 1.74);
    round(stone, bridgeX, -0.25, 17.48, 2.27, 0.7, 2.27, 16);
    round(11904657, bridgeX, 0.45, 17.48, 2.07, 0.046, 2.07, 16);
    at(15.57, 21.14, -0.37, () => {
      round(ash, 0, -0.39, 0, 1.61, 1.24, 1.61, 12);
      round(11102022, 0, 0.85, 0, 1.55, 3.76, 1.55, 12);
      round(chalk, 0, 4.59, 0, 1.69, 0.21, 1.69, 12);
      round(lead, 0, 4.8, 0, 1.74, 1.52, 0.21, 12);
      round(brass, 0, 6.32, 0, 0.13, 0.4, 0.053, 6);
      for (let j = 0; j < 12; j++) at(0, 0, j * pi / 6, () => {
        panel(glass, 0, 2.94, 1.51, 0.4, 1.12);
        panel(white, 0, 2.81, 1.53, 0.52, 0.11);
        panel(j === 6 ? oak : glass, 0, 1.02, 1.51, 0.59, 1.38);
        box(8144433, 0.37, 0.86, 1.49, 0.14, 1.74, 0.14);
      });
    });
    trees(-2.36, 16.1, -2.36, 18.37, 2, 2.48);
    trees(0.42, 15.52, 3.39, 15.47, 2, 2.91);
    streetTree(18.22, 5.37, 2.81);
    streetTree(-18.73, 6.13, 2.72);
  }
  function ottawa() {
    paving(23);
    const sandstone = 12033657, trim = 14798763, wall = 9930608;
    at(15.53, 0, -0.054, () => {
      for (let i = 0; i < 5; i++) {
        const z = (i - 2) * 7.19, h = 0.55 + i * 0.17;
        box(5210241, 0, 0.11, z, 3.62, h, 7.2);
        for (const s of both) {
          box(wall, 2.04 * s, 0, z, 0.61, h + 0.51, 7.2);
          box(chalk, 2.04 * s, h + 0.49, z, 0.69, 0.14, 7.21);
          line(1.83 * s, z - 3.59, 0, z - 3.07, (l) => box(oak, 0, h - 0.14, 0, l, 0.71, 0.24));
        }
        if (i === 1 || i === 3) {
          box(stone, 0, h + 0.66, z - 0.6, 7.18, 0.32, 2.39);
          for (const s of both) {
            box(iron, 0, h + 1.31, z - 0.6 + 1.02 * s, 6.89, 0.1, 0.1);
            for (let j = -3; j <= 3; j++) box(iron, j, h + 0.96, z - 0.6 + 1.02 * s, 0.12, 0.36, 0.12);
            for (let j = 0; j < 3; j++) box(stone, s * (3.73 + j * 0.35), 0.16, z - 0.6, 0.38, (h + 0.82) * (1 - j * 0.23), 2.42);
          }
        }
      }
    });
    lawn(7701569, -2.45, 9.33, 17.32, 15.71);
    path(-2.45, -1, -2.45, 21, 2.29);
    path(-10.98, 6.18, 6.38, 6.18, 1.36);
    path(-11, 15.77, 6.42, 15.77, 1.37);
    for (const x of [-9.61, 4.71]) path(x, 3, x, 17.67);
    round(stone, -2.45, 0.57, 12.06, 2.37, 0.13, 2.37, 16);
    round(ash, -2.45, 0.7, 12.06, 1.87, 0.26, 1.87, 16);
    round(5998477, -2.45, 0.96, 12.06, 1.57, 0.09, 1.57, 16);
    round(brass, -2.45, 1, 12.06, 0.33, 0.64, 0.58);
    gothicHall(-2.45, -3.36, 24.41, 6.88, 8.94, 3.01, sandstone, trim, copper, 15);
    at(-2.45, 1.04, 0, () => {
      clockTower(18, 5.15, sandstone, trim, copper);
      box(copper, 0, 18, 0, 5.79, 0.33, 5.79);
      for (const a of faces) at(0, 0, a, () => {
        link(jade, rect(0, 18.34, 2.57, 2.39, 0.69), rect(0, 20.07, 1.91, 0.07, 0.24));
        lancet(0, 18.36, 2.94, 0.91, 1.21, wall);
      });
      needle(0, 0, 5.68, 18.31, 7.79, copper);
      if (!window.GloryCityFlags) {
        round(iron, 0, 25.7, 0, 0.077, 2.89, 0.06, 5);
        panel(11551532, 1.33, 27.17, 0, 2.62, 1.36);
        for (const s of both) {
          panel(white, 1.33, 27.17, s * 0.021, 1.26, 1.36);
          for (const a of [0, pi / 3, -pi / 3]) {
            const tip = p(1.33 + 0.52 * Math.sin(a), 27.76 + 0.58 * Math.cos(a), s * 0.047);
            tri(11551532, p(1.11, 27.65, s * 0.047), p(1.55, 27.65, s * 0.047), tip);
          }
          panel(11551532, 1.33, 27.4, s * 0.048, 0.082, 0.29);
        }
      }
      box(wall, 0, 0.37, 2.62, 4.75, 5.01, 0.95);
      lancet(0, 1.03, 3.12, 3.11, 4.15, trim);
      for (const s of both) {
        box(trim, s * 1.74, 0.94, 3.12, 0.26, 2.74, 0.32);
        quad(
          trim,
          p(1.91 * s, 3.68, 3.17),
          p(1.63 * s, 3.68, 3.17),
          p(0, 5.29, 3.17),
          p(0, 5.58, 3.17)
        );
        for (let j = 0; j < 3; j++) {
          const x = s * (4.37 + j * 1.89);
          at(x, -1.51, 0, () => {
            box(trim, 0, 9, 0, 1.12, 0.99, 1.58);
            lancet(0, 9.02, 0.813, 0.63, 0.97, trim);
            needle(0, 0, 1.33, 9.99, 1.42, jade, false);
          });
        }
      }
      stairs(0, 5.04, 4.86, 0.49, 3, 0.36);
    });
    for (const s of both) {
      const x = -2.45 + 12.08 * s;
      at(x, -3.38, 0, () => {
        box(sandstone, 0, 0.48, 0, 4.69, 10.23, 5.97);
        box(trim, 0, 10.69, 0, 4.96, 0.46, 6.31);
        for (const a of faces) at(0, 0, a, () => {
          const side = Math.abs(a) === quarter;
          for (let j = -1; j <= 1; j++) for (const y of [2, 6.67])
            lancet(j * 1.22, y, side ? 2.38 : 3.02, 0.84, 3.48, trim);
          round(trim, 2.26, 1, 2.87, 0.39, 10.61, 0.38);
          round(copper, 2.26, 11.61, 2.87, 0.49, 1.6, 0);
        });
        link(copper, rect(0, 11.15, 0, 4.99, 6.3), rect(0, 14.77, 0, 1.43, 2.35));
        box(jade, 0, 14.76, 0, 1.48, 0.22, 2.42);
        needle(0, 0, 1.42, 14.98, 1.84, copper);
      });
      at(x, 7.05, quarter, () => gothicHall(0, 0, 12.44, 4.35, 6.83, 2.53, wall, trim, copper, 7));
      at(x, 12.76, 0, () => {
        const h = s < 0 ? 11.87 : 9.81;
        round(sandstone, 0, 0.31, 0, 2.77, h, 2.77);
        round(trim, 0, h, 0, 2.85, 0.56, 2.91);
        for (let j = 0; j < 8; j++) at(0, 0, j * pi / 4, () => {
          lancet(0, 1.91, 2.59, 1.25, 3.27, trim);
          lancet(0, h - 3.67, 2.59, 1.25, 3.14, trim);
          box(trim, 1.01, 0.59, 2.52, 0.27, h, 0.39);
        });
        round(copper, 0, h + 0.55, 0, 3.01, 1.04, 2.21);
        round(jade, 0, h + 1.59, 0, 2.21, 3.46, 0);
        round(brass, 0, h + 4.95, 0, 0.11, 0.82, 0);
      });
    }
    at(-6.66, -13.01, 0, () => {
      box(wall, 0, 0.4, 5.09, 3.52, 5.21, 3.26);
      hip(0, 5, 3.71, 3.58, 5.61, 1.36, copper);
      round(wall, 0, 0.24, 0, 5.46, 1.75, 5.46, 12);
      round(sandstone, 0, 1.99, 0, 5.11, 6.38, 5.11, 12);
      round(trim, 0, 8.37, 0, 5.23, 0.41, 5.44, 12);
      round(copper, 0, 8.78, 0, 5.46, 2.77, 3.31, 12);
      round(sandstone, 0, 11.55, 0, 3.31, 2.36, 3.31, 12);
      round(jade, 0, 13.91, 0, 3.59, 2.65, 1.58, 12);
      for (let j = 0; j < 12; j++) at(0, 0, j * pi / 6, () => {
        lancet(0, 2.32, 4.97, 1.62, 5.51, trim);
        lancet(0, 11.68, 3.23, 0.98, 2.09, trim);
        at(0, 0, pi / 12, () => {
          box(trim, 0, 0.54, 5.13, 0.45, 8.26, 1.09);
          needle(0, 5.13, 0.68, 8.8, 2.55, copper);
          link(trim, rect(0, 8.72, 5, 0.37, 0.57), rect(0, 12, 3.23, 0.32, 0.41));
        });
      });
      round(trim, 0, 16.56, 0, 1.48, 1.17, 1.48);
      round(copper, 0, 17.73, 0, 1.77, 3.91, 0);
      round(brass, 0, 21.57, 0, 0.14, 0.85, 0);
    });
    terrace(-11, -21.73, 6, -21.73, 3.99, 4, 2);
    terrace(1.25, -12.74, 10.65, -12.74, 4.31, 3, 3);
    terrace(-21.34, -9.3, -21.34, 7.85, 4.18, 4, 3);
    terrace(22.03, -11.36, 22.03, 11.6, 3.94, 5, 2);
    terrace(-14.08, 19.15, -5.41, 19.15, 3.87, 2, 2);
    terrace(0.59, 20.33, 12.62, 20.33, 4.14, 3, 2);
    for (const x of [-11.35, 6.45]) trees(x, 3.1, x, 16.82, 5, 3.36);
    trees(-18.73, -9.8, -13.77, -17.07, 4, 5.13);
    trees(10.73, -17.71, 2.13, -17.71, 4, 3.66);
    trees(-3.91, 22.98, -0.39, 22.98, 2, 4.07);
    trees(-19.97, 8.91, -19.97, 14.61, 3, 4.13);
  }
  function washington() {
    paving(22.6);
    const lawnGreen = 6915141, hedge = 4545072, aqua = 5870491;
    function pediment(w, d, y, h) {
      const v = (x, u, z) => p(x * w, y + h * u, 0.5 * d * z);
      for (const s of both) {
        tri(marble, v(-0.5, 0, s), v(0.5, 0, s), v(0, 1, s));
        tri(white, v(-0.42, 0.13, 1.02 * s), v(0.42, 0.13, 1.02 * s), v(0, 0.88, 1.02 * s));
        quad(pewter, v(0.52 * s, 0, -1.05), v(0.52 * s, 0, 1.05), v(0, 1, 1.05), v(0, 1, -1.05));
      }
      box(white, 0, y - 0.21, 0, w + 0.22, 0.28, d + 0.1);
    }
    function sash(x, y, z, h, w = 0.77) {
      panel(8290943, x, y - 0.1, z, w + 0.22, h + 0.24);
      panel(glass, x, y, z + 0.028, w, h);
      panel(chalk, x, y, z + 0.046, 0.092, h);
      panel(chalk, x, y + 0.51 * h, z + 0.05, w, 0.08);
      box(white, x, y - 0.24, z, w + 0.48, 0.16, 0.31);
      box(marble, x, y + h + 0.11, z, w + 0.39, 0.17, 0.29);
    }
    function oval(x, z, w, d, y, c) {
      const v = (a) => p(x + w * Math.sin(a), y, z + d * Math.cos(a));
      cap(c, Array.from({ length: 36 }, (_, i) => v(i * pi / 18)));
    }
    at(-3.97, 0, 0, () => {
      lawn(lawnGreen, 0, 10.21, 23.21, 15.45);
      oval(0, 13, 11.58, 7.44, 0.59, hedge);
      oval(0, 13, 11.11, 7.12, 0.62, 14142385);
      oval(0, 13, 9.59, 5.89, 0.64, lawnGreen);
      oval(0, 13, 3.61, 2.52, 0.67, 8889427);
      for (const s of both) {
        avenue(9 * s, 12, 15 * s, 14.89);
        avenue(9 * s, 13, 13.1 * s, 8.61);
        trees(10.76 * s, 5.61, 10.76 * s, 11.54, 3, 3.38);
        trees(8.64 * s, 16.13, 4.33 * s, 18.76, 3, 3.81);
      }
      round(marble, 0, 0.68, 13, 2.19, 0.31, 2.27, 24);
      round(aqua, 0, 0.99, 13, 1.97, 0.11, 1.97, 24);
      round(white, 0, 1.08, 13, 0.49, 1.06, 0.24);
      round(marble, 0, 2.14, 13, 0.27, 0.43, 1.07, 12);
      round(12376021, 0, 2.57, 13, 0.34, 1.15, 0.08);
      box(stone, 0, 0.17, 0, 17.41, 1.87, 8.91);
      box(white, 0, 1.97, 0, 17, 7.16, 8.47);
      box(marble, 0, 1.85, 0, 17.41, 0.43, 8.91);
      box(marble, 0, 5.71, 0, 17.17, 0.22, 8.62);
      box(pewter, 0, 8.89, 0, 17.63, 0.24, 8.91);
      box(white, 0, 9.13, 0, 17.97, 0.36, 9.19);
      hip(0, 0, 17.1, 8.58, 9.49, 1.26, 8752012);
      for (const yaw of faces) at(0, 0, yaw, () => {
        const end = Math.abs(yaw) === quarter, n = end ? 5 : 11;
        const z = end ? 8.53 : 4.25, width = end ? 8.47 : 17;
        for (let i = 0; i < n; i++) {
          const x = width * ((i + 0.5) / n - 0.5);
          if (yaw !== 0 || Math.abs(x) > 3.15) {
            sash(x, 2.95, z, 1.99);
            sash(x, 6.47, z, 1.67);
            panel(shade, x, 0.79, z + 0.24, 0.77, 0.66);
            if (!end && Math.abs(x) > 4)
              tri(marble, p(x - 0.67, 5.23, z + 0.14), p(x + 0.67, 5.23, z + 0.14), p(x, 5.63, z + 0.14));
          }
        }
        for (let i = 0; i < 2 * n; i++)
          box(marble, width * ((i + 0.5) / (2 * n) - 0.5), 9.49, z, 0.23, 0.64, 0.29);
        box(white, 0, 10.09, z, width + 0.37, 0.16, 0.38);
      });
      for (const s of both) {
        for (const z of [-2.41, 2.41]) {
          box(marble, s * 5.64, 9.73, z, 0.87, 1.79, 1.09);
          box(white, s * 5.64, 11.51, z, 1.06, 0.35, 1.25);
        }
        box(marble, s * 11.81, 0.29, 0, 6.64, 0.71, 3.14);
        box(marble, s * 11.81, 3.56, 0, 6.64, 0.47, 3.14);
        box(pewter, s * 11.81, 4.02, 0, 6.39, 0.13, 2.83);
        for (let i = 0; i < 5; i++) for (const z of [-1.26, 1.26])
          round(white, s * (9.47 + 1.27 * i), 0.99, z, 0.189, 2.58, 0.175, 6);
      }
      round(white, 0, 0.63, 3.83, 3.11, 8.58, 3.11, 20);
      round(marble, 0, 1.65, 3.83, 4.71, 0.61, 4.71, 24);
      round(stone, 0, 0.38, 3.83, 4.52, 1.27, 4.52, 24);
      round(white, 0, 9.24, 3.83, 4.65, 0.57, 4.65, 24);
      round(pewter, 0, 9.81, 3.83, 4.42, 0.18, 4.42, 24);
      round(marble, 0, 9.99, 3.83, 4.62, 0.18, 4.62, 24);
      for (let j = -10; j <= 10; j++) at(0, 3.83, j * pi / 20, () => {
        box(white, 0, 10.17, 4.44, 0.19, 0.55, 0.22);
        box(white, 0, 10.71, 4.44, 0.77, 0.14, 0.29);
      });
      for (let j = 0; j < 6; j++) at(0, 3.83, (j - 2.5) * pi / 6, () => pillar(0, 4.14, 0.31, 2.26, 7.01));
      for (let j = -3; j <= 3; j++) at(0, 3.83, j * pi / 8, () => {
        sash(0, 2.95, 3.15, 2, 0.67);
        sash(0, 6.47, 3.15, 1.62, 0.67);
      });
      for (const s of both) at(4.29 * s, 6.41, s * quarter, () => stairs(0, 1.92, 2.47, 1.65, 6, 0.35));
      at(0, -5.43, pi, () => {
        box(marble, 0, 0.36, 0, 8.61, 1.88, 3.31);
        box(white, 0, 8.96, 0, 8.91, 0.71, 3.5);
        for (let j = 0; j < 6; j++) pillar((j - 2.5) * 1.48, 1.23, 0.31, 2.24, 6.75);
        pediment(8.84, 3.61, 9.67, 1.92);
        stairs(0, 3.46, 8.63, 1.66, 5, 0.41);
      });
    });
    at(7.74, -14.51, -0.085, () => {
      box(stone, 0, 0.12, 0, 21.14, 2.12, 8.97);
      box(marble, 0, 2.23, 0, 20.61, 5.61, 8.29);
      box(pewter, 0, 7.82, 0, 20.75, 0.35, 8.53);
      box(white, 0, 8.16, 0, 21.03, 0.48, 8.83);
      for (const s of both) {
        hip(s * 7.66, 0, 5.08, 8.44, 8.64, 0.71, leadCap);
        at(0, 0, s === 1 ? 0 : pi, () => {
          for (const u of both) {
            panel(pewter, u * 7.68, 2.23, 4.18, 4.86, 5.59);
            for (let j = 0; j < 3; j++) {
              sash(u * (6 + j * 1.67), 3.36, 4.22, 2.95);
              pillar(u * (6.75 + j * 1.56), 4.53, 0.23, 2.24, 5.58);
            }
          }
          box(marble, 0, 0.23, 4.52, 10.07, 2.05, 3.29);
          box(white, 0, 7.78, 4.81, 10.41, 0.54, 2.98);
          for (let j = 0; j < 8; j++) pillar((j - 3.5) * 1.32, 5.74, 0.31, 2.28, 5.54);
          stairs(0, 8.4, 10.93, 1.67, 6, 0.41);
          at(0, 5.28, 0, () => pediment(10.53, 2.26, 8.32, 1.57));
        });
        at(s * 10.37, 0, s * quarter, () => {
          for (let j = -2; j <= 2; j++) sash(j * 1.49, 3.26, 0, 3.41);
        });
      }
      dome(8.64, true);
    });
    terrace(-16.41, -12.75, -7.61, -19.93, 4.33, 3, 3);
    terrace(-22.15, -9.9, -22.15, 5.34, 4.19, 4, 2);
    terrace(-20.27, 7.94, -16.35, 16.29, 3.86, 2, 2);
    terrace(-12.47, 22.28, -2.84, 22.28, 3.65, 3, 2);
    terrace(2.82, 21.32, 12.72, 17.46, 4.01, 3, 2);
    terrace(12.64, 14.23, 18.89, 4.66, 3.8, 3, 2);
    terrace(20.76, 1.31, 20.76, -10.76, 4.87, 3, 3);
    trees(-15.74, -6.31, -9.13, -6.31, 3, 4.04);
    trees(13.35, -4.51, 13.35, 5.79, 4, 4.51);
    trees(-18.67, 2.57, -13.91, 8.58, 3, 4.21);
    trees(-3.23, -22.83, 8.31, -23.35, 5, 4.47);
    trees(7.63, 15.11, 10.83, 11.19, 3, 4.12);
  }
  return { gb: london, ca: ottawa, us: washington };
};
