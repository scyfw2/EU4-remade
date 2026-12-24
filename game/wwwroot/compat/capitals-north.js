"use strict";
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
  function london() {
    paving(23);
    const water = 4747134;
    const banks = [[-25, 6, 9], [-16, 5.6, 12.2], [8, 6.1, 13], [19, 6.1, 12.1], [24, 7, 9.3]];
    for (let i = 1; i < banks.length; i++) {
      const [x, a, b] = banks[i - 1], [u, c, d] = banks[i];
      quad(water, p(x, 0.57, b), p(u, 0.57, d), p(u, 0.57, c), p(x, 0.57, a));
      for (const [z, v] of [[a, c], [b, d]]) line(x, z, u, v, (l) => {
        box(ash, 0, 0.14, 0, l + 0.12, 0.81, 0.63);
        box(stone, 0, 0.95, 0, l + 0.12, 0.26, 0.77);
      });
    }
    for (let i = 0; i < 31; i++) lawn(6853538, -21 + 42 * random(), 7.2 + 2.85 * random(), 0.36 + 1.58 * random(), 0.085, 0.61);
    at(15.6, 9.3, quarter, () => {
      for (const x of [-2.38, 0, 2.38]) arch(x, 0.75, 0.99, 3.05, 4810331, 9413780);
      for (const x of [-3.57, -1.19, 1.19, 3.57]) {
        box(stone, x, 0.08, 0, 0.46, 1.84, 3.36);
        for (const s of both) {
          round(buff, x, 0.04, s * 1.64, 0.36, 1.88, 0.24, 6);
          box(iron, x, 1.93, s * 1.52, 0.14, 1.15, 0.14);
          round(brass, x, 3.08, s * 1.52, 0.21, 0.39, 0.15, 6);
        }
      }
      box(buff, 0, 1.91, 0, 7.63, 0.29, 3.3);
      for (const s of both) {
        box(4810331, 0, 2.19, s * 1.52, 7.61, 0.31, 0.18);
        for (let i = 0; i < 4; i++) box(stone, s * (3.99 + 0.47 * i), 0.1, 0, 0.48, 1.83 - i * 0.34, 3.2);
      }
    });
    at(-8, 8.71, 0.05, () => {
      box(oak, 0, 0.43, 0, 5.7, 0.73, 1.47);
      box(soot, 0, 0.97, 0, 5.81, 0.23, 1.55);
      box(chalk, -0.38, 1.18, 0, 2.67, 0.46, 1.1);
      round(soot, 0.22, 1.64, 0, 0.22, 0.99, 0.19);
      for (const s of both) tri(oak, p(2.91 * s, 1.17, -0.75), p(2.91 * s, 1.17, 0.75), p(3.7 * s, 1.17, 0));
    });
    avenue(-17, 4.36, 13.7, 4.36, 2.54);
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
    terrace(-12, -20, 6, -20, 3.83, 5, 3);
    terrace(8, -18.5, 21, -8.46, 4.25, 4, 3);
    terrace(19.71, -6.25, 19.71, 3.09, 4.18, 2, 3);
    terrace(3, -9, 13.41, -9, 4.32, 3, 2);
    terrace(-19.73, -12.12, -19.73, 2.1, 4.04, 4, 3);
    terrace(-19, 14.91, -4.51, 16.29, 3.75, 4, 2);
    terrace(-11.69, 20.64, 9.93, 20.64, 4.13, 5, 2);
    terrace(2, 15.91, 11.59, 15.91, 3.33, 3, 2);
    trees(-17, 4, -7, 4, 4, 3.11);
    trees(-2, 14.65, 1, 14.65, 2, 3.44);
    trees(-23, -6, -23, 4, 4, 4.27);
    trees(13, 17, 18, 16, 2, 3.35);
    trees(-22.89, 10.85, -20.61, 14.55, 3, 3.84);
    trees(19.55, 3.19, 24.65, 6.23, 3, 3.77);
    trees(21.53, 11.35, 18.46, 15.6, 3, 4.16);
    trees(1.11, -15.84, 8.83, -15.57, 3, 3.72);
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
