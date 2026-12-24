"use strict";
window.GloryOrient = function(k) {
  const {
    pi,
    quarter,
    ash,
    shade,
    beams,
    oak,
    brass,
    stone,
    chalk,
    iron,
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
    paving
  } = k;
  const signs = [-1, 1];
  const cinnabar = 12137762, oxblood = 7939102, marble = 15787215, plaster = 15655370, blue = 3621971, jade = 2582363, bronze = 3695452, ink = 2370101, sandstone = 12561303;
  const imperial = [15180336, 16764503, 7680289, 2253401, cinnabar, 1400928, 6432294];
  const joseon = [4609636, 9474186, 5974818, 6987127, 10301731, 2254419, 4272940];
  const temple = [4540242, 7896699, 4140328, 9253154, 11813674, 4928556, 3154977];
  const castle = [3491139, 7508361, 3092783, 14603966, plaster, 5588284, 2696746];
  const guild = [5399154, 7634817, 4861992, 9924940, 6898734, 5585451, 3090214];
  function horizontal(tone, x, y, z, w, d) {
    cap(tone, rect(x, y, z, w, d));
  }
  function court(z, depth, width) {
    box(ash, 0, -0.14, z, width, 0.655, depth);
    horizontal(12891288, 0, 0.53, z, width - 0.32, depth - 0.32);
    for (let i = -3; i <= 3; i++)
      horizontal(i % 2 ? 13615272 : 14207927, i * 1.28, 0.55, z, 1.22, depth - 0.38);
    for (let i = -2; i <= 2; i++) horizontal(12102806, 0, 0.56, z + i * depth / 6, width - 0.42, 0.057);
  }
  function base(y, w, d, h, color, top = stone) {
    link(color, rect(0, y, 0, w, d), rect(0, y + h, 0, w - h * 0.34, d - h * 0.34));
    box(top, 0, y + h - 0.055, 0, w - h * 0.34 + 0.24, 0.21, d - h * 0.34 + 0.24);
  }
  function railing(x, z, u, v, y, paint, h = 1) {
    line(x, z, u, v, (len) => {
      box(paint, 0, y + 0.68 * h, 0, len, 0.15 * h, 0.16 * h);
      box(paint, 0, y + 0.29 * h, 0, len, 0.095 * h, 0.13 * h);
      const n = Math.ceil(len / (1.47 * h));
      for (let j = 0; j <= n; j++) box(paint, len * (j / n - 0.5), y, 0, 0.18 * h, h, 0.18 * h);
    });
  }
  function stair(x, z, y, w, rise, n) {
    for (let i = 0; i < n; i++) box(i % 2 ? marble : 14142392, x, y, z + (n - i - 0.5) * 0.39, w, rise * (i + 1) / n, 0.396);
  }
  function roof(y, w, d, h, style, flare = 0.75, bays = 8, ridge = w - d * 0.73) {
    const [tile, crest, soffit, band] = style;
    const rim = Math.min(flare, h * 0.54);
    const point = (s, t, u, v) => {
      const side = 1 - t, dx = (w * side + ridge * t) / 2, dz = d * side * 0.5 + 0.038 * t;
      const lift = rim * Math.pow(Math.abs(u * v), 3.4) * side ** 3;
      return p(s * u * dx, y + h * (0.33 * t + 0.67 * t * t) + lift, s * v * dz);
    };
    const ring = (t) => {
      const arr = [];
      for (const s of [1, -1]) {
        for (let i = 0; i < bays; i++) arr.push(point(s, t, 2 * i / bays - 1, 1));
        for (let i = 0; i < 4; i++) arr.push(point(s, t, 1, 1 - i * 0.5));
      }
      return arr;
    };
    const lower = (row, a) => row.map(([x, yy, z]) => [x, yy - a, z]);
    let prev = ring(0);
    link(soffit, lower(prev, 0.26), lower(prev, 0.095));
    link(band, lower(prev, 0.095), prev);
    const under = p(0, y - 0.16, 0);
    for (let i = 0; i < prev.length; i++) {
      const a = prev[i], b = prev[(i + 1) % prev.length];
      tri(soffit, under, [b[0], b[1] - 0.26, b[2]], [a[0], a[1] - 0.26, a[2]]);
    }
    for (const t of [0.24, 0.58, 1]) {
      const next = ring(t);
      link(tile, prev, next);
      const add = (a, b, q) => [a[0] + q * (b[0] - a[0]), a[1] + q * (b[1] - a[1]) + 0.026, a[2] + q * (b[2] - a[2])];
      const pigment = style === imperial ? 15709502 : style === joseon ? 6386299 : style === castle ? 4744288 : 5790050;
      for (const start of [0, bays + 4]) for (let i = start; i < start + bays; i++) {
        for (const r of [0.24, 0.71]) {
          const a = prev[i], b = prev[i + 1], c = next[i + 1], d2 = next[i];
          const q = r + 0.059;
          quad(pigment, add(a, b, r), add(a, b, q), add(a, c, q), add(a, c, r));
          quad(pigment, add(a, c, r), add(a, c, q), add(d2, c, q), add(d2, c, r));
        }
      }
      for (const i of [0, bays, bays + 4, 2 * bays + 4]) {
        const strip = (row, dir) => {
          const a = row[i], b = row[(i + dir + row.length) % row.length];
          return [a[0] + (b[0] - a[0]) * 0.075, a[1] + 0.093, a[2] + (b[2] - a[2]) * 0.075];
        };
        quad(crest, strip(prev, -1), strip(prev, 1), strip(next, 1), strip(next, -1));
      }
      prev = next;
    }
    box(crest, 0, y + h - 0.06, 0, ridge + 0.29, 0.29, 0.37);
    if (ridge > 2.4) for (const s of signs) {
      box(crest, s * ridge * 0.5, y + h + 0.18, 0, 0.24, 0.42, 0.27);
      if (style === imperial || style === castle) round(brass, s * ridge * 0.5, y + h + 0.55, 0, 0.25, 0.49, 0.07, 5);
    }
  }
  function hall(y, w, d, h, style, bays = 5) {
    const [, , soffit, band, paint, lintel, lattice] = style;
    box(paint, 0, y, 0, w - 0.64, h, d - 0.61);
    box(soffit, 0, y - 0.04, 0, w + 0.64, 0.33, d + 0.63);
    box(lintel, 0, y + h - 0.69, 0, w + 0.54, 0.35, d + 0.52);
    box(band, 0, y + h - 0.33, 0, w + 1.08, 0.41, d + 1.08);
    for (const a of [0, pi, quarter, -quarter]) at(0, 0, a, () => {
      const front = a === 0 || a === pi, span = front ? w : d, z = (front ? d : w) / 2;
      const n = front ? bays : Math.max(2, Math.ceil(bays * d / w));
      for (let j = 0; j <= n; j++) {
        const x = span * (j / n - 0.5);
        if (front || j > 0 && j < n) {
          box(paint, x, y + 0.15, z, 0.31, h - 0.68, 0.34);
          box(lintel, x, y + h - 0.91, z, 0.56, 0.23, 0.68);
          box(style === temple ? cinnabar : band, x, y + h - 0.72, z, 0.81, 0.17, 0.87);
        }
        if (j === n) break;
        const mid = x + span / (2 * n), gap = span / n - 0.34;
        panel(lattice, mid, y + 0.38, z - 0.277, gap, h - 1.16);
        panel(style === joseon ? 11777674 : style === imperial ? 15310143 : 10191454, mid, y + h - 1.1, z - 0.263, gap, 0.094);
        for (const r of [-0.18, 0.18]) panel(paint, mid + gap * r, y + 0.38, z - 0.25, 0.099, h - 1.18);
      }
    });
  }
  function plaque(y, z, style) {
    box(brass, 0, y, z, 2.62, 1.11, 0.16);
    panel(style === imperial ? 1327978 : 2830895, 0, y + 0.1, z + 0.091, 2.44, 0.91);
    for (let i = -1; i < 2; i++) panel(marble, i * 0.65, y + 0.31, z + 0.112, 0.24, 0.41);
  }
  function gate(y, w, d, h, tone, portals = 3) {
    box(tone, 0, y, 0, w, h, d);
    box(stone, 0, y, 0, w + 0.23, 0.54, d + 0.31);
    box(14076337, 0, y + h - 0.43, 0, w + 0.67, 0.57, d + 0.51);
    for (const a of [0, pi]) at(0, 0, a, () => {
      for (let i = 0; i < portals; i++) {
        const x = (i - (portals - 1) / 2) * w / (portals + 0.83), r = portals === 1 ? 1.72 : i === 1 ? 1.72 : 1.17;
        for (const n of [0, 1]) {
          const radius = r + (1 - n) * 0.23, z = d * 0.5 + 0.026 + n * 0.017;
          const stones = [p(x - radius, y, z), p(x + radius, y, z)];
          for (let t = 0; t <= 8; t++) stones.push(p(x + radius * Math.cos(pi * t / 8), y + h * 0.41 + radius * Math.sin(pi * t / 8), z));
          cap(n ? 2694938 : 14269849, stones);
        }
        for (const sign of signs) panel(oxblood, x + sign * r * 0.84, y + 0.44, d / 2 + 0.056, r * 0.22, h * 0.35);
      }
    });
  }
  function sentry(x, z, h, tone) {
    at(x, z, 0, () => {
      base(0, 5.93, 4.88, h, tone, marble);
      box(tone, 0, h + 0.13, 0, 5.59, 1.54, 4.21);
      box(7954762, 0, h + 1.67, 0, 5.84, 0.37, 4.46);
      for (const s of signs) {
        box(ash, 0, h + 2.04, s * 2.06, 5.79, 0.47, 0.31);
        for (let j = -2; j <= 2; j++) panel(shade, j * 0.87, h + 0.61, 2.12, 0.43, 0.62);
      }
    });
  }
  function block(x, z, a, n, w, d, kind) {
    at(x, z, a, () => {
      for (let i = 0; i < n; i++) at((i - (n - 1) * 0.5) * w, (random() - 0.5) * 0.39, 0, () => {
        const town = kind === "shop", korea = kind === "hanok", village = kind === "farm";
        const h = (town ? 3.52 : korea ? 2.44 : 2.83) + random() * (town ? 1.65 : 0.94);
        const paint = town ? pick([12559237, 14931908, 10056538]) : pick([11840408, 13615526, 14932155]);
        const tile = village ? 10847826 : pick([5857642, 3686730, 7105899, 5330010]);
        box(paint, 0, 0.12, 0, w - 0.13, h, d);
        box(beams, 0, h, 0, w + 0.05, 0.29, d + 0.51);
        gable(tile, h + 0.29, w + 0.08, d + 0.57, d * (village ? 0.48 : 0.32), town ? 0 : Math.min(0.86, w * 0.21));
        if (village) {
          panel(beams, -0.52, 0.45, d / 2 + 0.04, 1.13, h - 0.45);
          panel(iron, 0.75, 1.24, d / 2 + 0.031, 0.79, 0.96);
          box(9069375, 0, h - 0.17, d / 2 + 0.16, w, 0.24, 0.47);
          return;
        }
        box(ink, 0, h + 0.28 + d * 0.32, 0, town ? w : w - 1.29, 0.18, 0.24);
        panel(town ? beams : shade, 0, 0.39, d / 2 + 0.018, w * 0.86, h - 0.65);
        for (let j = -2; j <= 2; j++) panel(town ? oak : paint, j * w * 0.164, 0.46, d / 2 + 0.038, 0.115, h - 0.47);
        if (town) {
          const y = h * 0.56;
          box(iron, 0, y, d / 2 + 0.26, w - 0.23, 0.22, 0.92);
          const cloth = pick([2637657, 8533030, 14206878]);
          for (let j = -1; j <= 1; j++) panel(cloth, w * 0.205 * j, y - 0.93, d / 2 + 0.72, w * 0.189, 0.91);
        }
        at(0, 0, pi, () => {
          panel(shade, 0.04, h * 0.42, d / 2 + 0.026, w * 0.63, h * 0.39);
          for (const m of [-1, 0, 1]) panel(paint, m * w * 0.187, h * 0.42, d / 2 + 0.042, 0.122, h * 0.39);
          box(town ? beams : ash, 0.1, h * 0.82, d / 2 + 0.1, w * 0.84, 0.14, 0.34);
          box(town ? oak : sandstone, 0, 0.21, d / 2, w, 0.44, 0.17);
        });
        if (town) {
          for (const s of signs) box(plaster, s * (w - 0.27) / 2, 0.44, 0, 0.18, h + 0.05, d + 0.15);
          box(beams, 0, h - 0.32, d / 2 + 0.14, w, 0.21, 0.22);
          box(oak, 0, h * 0.68, d / 2 + 0.18, w, 0.18, 0.39);
          if (i % 2 === 0) {
            round(10432803, w * 0.36, h * 0.56 - 0.71, d * 0.5 + 0.65, 0.219, 0.69, 0.18, 6);
            round(ink, w * 0.36, h * 0.56 - 0.82, d * 0.5 + 0.65, 0.16, 0.1, 0.13, 5);
          }
        } else {
          box(9998461, 0, 0, d / 2, w, 0.61, 0.47);
          panel(5650738, 0, 0.43, d / 2 + 0.06, w * 0.29, h - 0.55);
          box(korea ? 9659975 : 4739163, 0, h - 0.54, d / 2 + 0.26, w * 0.64, 0.19, 0.76);
        }
      });
    });
  }
  function pine(x, z, h) {
    round(beams, x, 0, z, 0.22, h * 0.72, 0.12, 5);
    for (const [i, s] of [-1, 1, 0].entries()) {
      const y = h * (0.46 + i * 0.18), r = h * (0.31 - i * 0.047);
      round(i ? 3561275 : 2244148, x + s * r * 0.44, y, z, r, 0.21 * h, r * 0.35, 7);
      round(5402692, x + s * r * 0.44, y + h * 0.199, z, r * 0.38, h * 0.063, 0.08, 6);
    }
  }
  function water(x, z, u, v, w, color = 5469807) {
    line(x, z, u, v, (len) => {
      horizontal(7564126, 0, 0.499, 0, len + 0.22, w + 0.93);
      horizontal(color, 0, 0.516, 0, len, w);
      for (let i = 0; i < Math.floor(len / 2); i++) horizontal(8431776, (random() - 0.5) * (len - 2), 0.519, (random() - 0.5) * w * 0.83, 0.43 + random() * 1.35, 0.074);
    });
  }
  function bridge(x, z, w, d, color) {
    at(x, z, 0, () => {
      box(color, 0, 0.41, 0, w, 0.24, d);
      for (const side of signs) railing(side * w * 0.49, -d / 2, side * w * 0.49, d / 2, 0.65, color, 0.85);
      for (let i = 0; i < 8; i++) horizontal(ash, 0, 0.66, d * (i / 8 - 0.45), w - 0.22, 0.056);
    });
  }
  function beijing() {
    paving(26.4);
    avenue(0, 26, 0, -24, 5.2);
    avenue(-23, 12, 23, 12, 2.72);
    for (const s of signs) avenue(18 * s, 17, 18 * s, -18, 2.35);
    court(8.7, 11.9, 19.47);
    water(-18, 16, 18, 16, 3.35);
    for (const i of [-1, 0, 1]) bridge(i * 5.68, 16, i ? 2.46 : 4.74, 4.34, marble);
    at(0, -11.6, 0, () => {
      for (let j = 0; j < 3; j++) {
        const w = 22.3 - 1.59 * j, d = 12.66 - 1.3 * j, y = 0.23 + j * 1.22;
        base(y, w, d, 1.13, 13681066, marble);
        for (const s of signs) {
          railing(3.1 * s, d * 0.49, s * (w * 0.5 - 0.31), d * 0.49, y + 1.25, marble, 0.87);
          railing(s * (w * 0.5 - 0.31), d * 0.49, s * (w * 0.5 - 0.31), -d * 0.49, y + 1.25, marble, 0.87);
        }
      }
      stair(0, 5.02, 0.39, 4.93, 3.51, 9);
      hall(3.95, 15.55, 7.36, 5.72, imperial, 7);
      roof(9.85, 19.85, 10.81, 2.61, imperial, 0.9, 12);
      hall(11, 13.12, 6, 2.66, imperial, 7);
      roof(13.74, 18.76, 9.61, 4.74, imperial, 1.08, 12);
      plaque(8.21, 4.15, imperial);
      for (const sign of signs) round(bronze, sign * 6.55, 3.92, 4.35, 0.45, 1.18, 0.82, 8);
    });
    at(0, 0, 0, () => {
      gate(0, 22, 5.02, 5.66, cinnabar);
      hall(5.83, 14.51, 4.32, 3.42, imperial, 7);
      roof(9.44, 17.64, 7.55, 2.72, imperial, 0.79, 10);
      plaque(7.77, 2.56, imperial);
    });
    for (const s of signs) {
      const x = s * 13;
      box(cinnabar, x, 0, 2.79, 4.7, 5.66, 13.51);
      box(oxblood, x, 0.15, 2.79, 5.06, 1.24, 13.57);
      box(marble, x, 5.64, 2.79, 4.9, 0.24, 13.67);
      for (const z of [-1.85, 7.96]) at(x, z, 0, () => {
        hall(5.89, 4.35, 3.51, 2.78, imperial, 3);
        roof(8.75, 6.81, 5.42, 2.53, imperial, 0.78, 6);
      });
      if (s < 0) at(x, 3, quarter, () => {
        hall(5.87, 4.82, 2.1, 2.43, imperial, 3);
        roof(8.32, 5.88, 3.27, 1.03, imperial, 0.31, 6);
      });
      for (const z of [-13, -7]) at(s * 14.26, z, quarter, () => {
        box(oxblood, 0, 0.17, 0, 5.91, 3.98, 4.11);
        roof(4.3, 6.16, 5.19, 1.68, imperial, 0.43, 6);
      });
      block(s * 19.99, -0.2, -s * quarter, 6, 3.97, 3.48, "lane");
      block(s * 14.63, 18.65, s * 0.43, 3, 3.42, 3.18, "lane");
      block(s * 6.23, 22.08, s * 0.22, 2, 3.24, 3.21, "lane");
      for (const z of [-11, -4, 3, 11]) pine(s * 23, z, 3.52 + random() * 1.67);
      for (const z of [5.15, 10.94]) {
        round(marble, s * 8.89, 0.41, z, 0.26, 3.71, 0.22, 6);
        round(brass, s * 8.89, 4, z, 0.47, 0.76, 0.25, 6);
      }
    }
    sentry(13, 3, 5.88, oxblood);
    block(0, -21.17, 0, 5, 4.9, 3.43, "lane");
    for (const x of [-15, -12, 12, 15]) pine(x, -17.67, 4.13);
  }
  function kyoto() {
    paving(25.68);
    avenue(0.21, 26, 0.21, -21, 3.43);
    avenue(-23, 11, 22, 11, 2.24);
    avenue(-24, 1, 21, 1, 2.43);
    court(7.3, 10.81, 15.32);
    at(-9.37, -7.13, -0.09, () => {
      base(0.13, 12.57, 12.57, 1.12, sandstone, stone);
      stair(0, 5.25, 0.39, 3.19, 1.01, 4);
      for (let i = 0; i < 5; i++) {
        const y = 1.43 + 4.32 * i, w = 8.39 - 0.84 * i, d = 7.74 - 0.78 * i;
        box(oxblood, 0, y - 0.25, 0, w + 0.91, 0.47, d + 0.8);
        hall(y, w, d, 3.05, temple, 3);
        if (i) for (const a of [0, quarter, pi, -quarter]) at(0, 0, a, () => {
          const width = a === quarter || a === -quarter ? d : w, depth = w + d - width;
          railing(-width * 0.5 - 0.43, depth * 0.5 + 0.29, width * 0.5 + 0.43, depth * 0.5 + 0.29, y, cinnabar, 0.76);
        });
        roof(y + 3.13, w + 4.38, d + 4.51, 2.08, temple, 0.87, 8, 0.34);
      }
      round(bronze, 0, 23.79, 0, 0.51, 6.87, 0.13, 8);
      for (let i = 0; i < 9; i++) round(i === 8 ? brass : 10910517, 0, 24.66 + i * 0.49, 0, 1.08 - i * 0.056, 0.16, 1.02 - i * 0.056, 9);
      round(brass, 0, 30.55, 0, 0.37, 0.87, 0.053, 7);
    });
    at(8.31, -10.37, 0.16, () => {
      base(0.17, 13.1, 8.85, 4.85, ash, oak);
      for (let i = -3; i <= 3; i++) for (const z of [4.39, 6.71]) {
        box(beams, i * 2.04, 0, z, 0.45, 5.68, 0.43);
        box(oak, i * 2.04, 3.35, z, 1.09, 0.47, 0.48);
      }
      for (const z of [4.39, 6.71]) for (const y of [1.19, 2.65, 4.49]) box(8540221, 0, y, z, 13.41, 0.37, 0.51);
      box(oak, 0, 5.26, 1.06, 14.19, 0.47, 12.51);
      hall(5.74, 11.13, 7.61, 4.83, guild, 5);
      roof(10.68, 15.54, 11, 4.66, guild, 1.01, 10, 7.8);
      railing(-6.91, 7.11, 6.91, 7.11, 5.73, cinnabar, 1.15);
      for (const s of signs) railing(6.91 * s, 7.11, 6.91 * s, 1.84, 5.73, cinnabar, 1.15);
      for (const x of [-5, -2.63, 0, 2.63, 5]) round(13453098, x, 8.23, 4.02, 0.42, 1.01, 0.42, 6);
    });
    at(-13.95, 6.56, -0.18, () => {
      for (const x of [-3.47, 3.47]) {
        round(iron, x, 0.27, 0, 0.68, 1.32, 0.56, 7);
        round(cinnabar, x, 1.59, 0, 0.52, 7.42, 0.44, 7);
      }
      box(cinnabar, 0, 6.64, 0, 9.51, 0.54, 0.48);
      box(cinnabar, 0, 7.08, 0, 0.67, 1.79, 0.43);
      for (let i = -5; i <= 5; i++) {
        const h = 8.54 + 0.56 * (i / 5) ** 4;
        box(cinnabar, i * 1.07, h, 0, 1.11, 0.66, 0.71);
        box(ink, i * 1.07, h + 0.66, 0, 1.15, 0.25, 1.19);
      }
      box(7493185, 0, 6.85, 0.46, 1.07, 1.44, 0.17);
    });
    sentry(14, 7, 4.48, plaster);
    for (const s of signs) {
      block(s * 19.43, -0.56, -s * quarter, 6, 3.92, 4.42, "shop");
      block(s * 10.12, 15.43, pi, 4, 3.89, 4.1, "shop");
      block(s * 7.56, 20.92, s * 0.16, 3, 3.48, 3.41, "shop");
      block(s * 6.61, -20.09, 0, 3, 4.39, 4.17, "shop");
      for (const z of [-8, 4, 11]) pine(s * 22.66, z, 4.81);
    }
    for (const [x, z] of [[-16.32, -15.12], [-13, 11.61], [13.6, 1], [-7.7, 3.54], [16.31, -13.51], [3.4, -2.7]]) {
      round(beams, x, 0, z, 0.27, 3.82, 0.13, 5);
      for (const side of signs) {
        round(12149344, x + side * 0.92, 2.72, z, 0.65, 1.36, 1.83, 7);
        round(14984352, x + side * 0.92, 4.08, z, 1.83, 1.28, 0.57, 7);
      }
      round(16175299, x, 4.87, z, 1.25, 1.25, 0.43, 6);
    }
    for (const x of [-5.96, 5.96]) for (const z of [4.1, 10.47]) {
      round(ash, x, 0.39, z, 0.17, 1.68, 0.22, 5);
      round(chalk, x, 2.08, z, 0.42, 0.67, 0.45, 6);
      round(iron, x, 2.74, z, 0.82, 0.68, 0.13, 6);
    }
  }
  function seoul() {
    paving(26.07);
    avenue(0, 26, 0, -22, 4.8);
    avenue(-21, 13.7, 21, 13.7, 2.57);
    court(8.8, 10.79, 16.45);
    function rampart(x, z, u, v) {
      line(x, z, u, v, (w) => {
        base(0.05, w + 0.91, 4.51, 5.39, 9868170, 11974056);
        for (let i = 0; i < 3; i++) box(12565422, 0, 1.55 + 1.47 * i, 0, w - 0.31, 0.105, 4.065 - i * 0.5);
        box(plaster, 0, 5.52, 0.87, w, 1.27, 0.84);
        for (let i = 0; i < w / 1.89; i++) {
          const a = i * 1.83 - w / 2 + 0.71;
          box(12893096, a, 6.71, 0.87, 1.36, 0.61, 0.81);
          box(blue, a, 7.32, 0.87, 1.52, 0.19, 1.16);
          panel(ink, a, 5.95, 1.31, 0.34, 0.44);
        }
      });
    }
    rampart(-8, -1, -16, -1);
    rampart(-16, -1, -24, -6);
    rampart(8, -1, 17, -1);
    rampart(17, -1, 23, -8);
    sentry(-13, -1, 5.48, 10788491);
    at(0, -1, 0, () => {
      gate(0.09, 17.25, 7.82, 6.43, 11184023);
      hall(6.67, 14.62, 6.25, 3.41, joseon, 5);
      roof(10.31, 19.17, 9.83, 2.75, joseon, 1.28, 10);
      hall(11.62, 11.87, 4.94, 3.12, joseon, 5);
      roof(14.91, 16.72, 8.69, 3.18, joseon, 1.36, 10);
      plaque(13.28, 2.98, joseon);
      for (const s of signs) {
        railing(s * 8.28, 3.85, s * 8.28, -3.85, 6.62, marble);
        railing(s * 1.34, 3.85, s * 8.28, 3.85, 6.62, marble);
      }
    });
    water(-18.52, -11.63, -2.11, -11.63, 10.91, 4682853);
    at(-10.48, -11.44, 0.04, () => {
      for (let j = -2; j <= 2; j++) for (const z of [-3.02, 0, 3.02]) {
        box(marble, 2.66 * j, 0.47, z, 0.48, 3.75, 0.48);
        round(sandstone, 2.66 * j, 3.82, z, 0.53, 0.79, 0.41, 6);
      }
      box(oxblood, 0, 4.35, 0, 12.22, 0.58, 7.69);
      for (const s of signs) {
        railing(-5.86, s * 3.64, 5.86, s * 3.64, 4.8, cinnabar, 0.91);
        for (let j = -2; j <= 2; j++) round(9844265, j * 2.66, 4.83, s * 3.02, 0.26, 3.14, 0.21, 6);
      }
      box(jade, 0, 7.81, 0, 12.76, 0.56, 7.94);
      roof(8.53, 14.34, 9.68, 3.25, joseon, 1.08, 8);
    });
    at(7.45, -12.44, -0.06, () => {
      base(0.04, 15.87, 11.59, 1.81, sandstone, plaster);
      base(2, 13.67, 9.64, 1.44, 14076085, marble);
      stair(0, 4.72, 0.43, 3.59, 3.1, 7);
      hall(3.62, 11.57, 7.62, 5.62, joseon, 5);
      roof(9.41, 15.88, 11.86, 2.91, joseon, 0.89, 8);
      hall(11, 9.78, 6.12, 3, joseon, 5);
      roof(14.17, 14.6, 9.62, 3.99, joseon, 1.16, 8);
    });
    for (const s of signs) {
      block(18.23 * s, 7.49, -quarter * s, 4, 3.45, 4.35, "hanok");
      block(12.01 * s, 7.73, -quarter * s, 3, 3.66, 4.19, "farm");
      block(s * 10.38, 17.13, s * 0.22, 4, 3.81, 4.43, "hanok");
      block(s * 6.54, 22.15, s * 0.17, 3, 3.39, 3.66, "farm");
      block(s * 6.35, -20.74, 0, 3, 4.03, 3.61, "hanok");
      for (const z of [-9, 1, 6]) pine(s * 22.42, z, 3.57 + random() * 3.34);
      for (const z of [5.61, 9.54, 13.53]) {
        const x = s * 8.12;
        box(oak, x, 0.37, z, 1.63, 1.19, 1.64);
        round(z > 9 ? 12880445 : 9845545, x, 1.54, z, 1.55, 1.07, 0.32, 6);
      }
    }
    for (const [x, z] of [[-17.4, -15.23], [-1, -18.16], [17, -11.7], [-18.16, -7.53], [15.35, -16.18]]) pine(x, z, 6.49);
  }
  function dormer(x, y, z, w, h) {
    const v = p(x, y + h, z), a = p(x - w * 0.5, y, z), b = p(x + w * 0.5, y, z);
    tri(plaster, a, b, v);
    tri(ink, p(x - w * 0.23, y, z + 0.04), p(x + w * 0.23, y, z + 0.04), p(x, y + h * 0.57, z + 0.04));
    for (const s of signs) for (let i = 0; i < 4; i++) {
      const tip = (j, d) => p(x + s * w * j * 0.16, y + h * (1.12 - j * 0.34 + j * j * 0.022), z + d);
      const l = s === 1 ? i : i + 1, r = s === 1 ? i + 1 : i;
      quad(bronze, tip(l, 0.24), tip(r, 0.24), tip(r, -1.36), tip(l, -1.36));
      const edge = (j) => {
        const a2 = tip(j, 0.24);
        a2[1] -= 0.19;
        return a2;
      };
      quad(plaster, edge(l), edge(r), tip(r, 0.24), tip(l, 0.24));
    }
  }
  function tower(y, w, d, n) {
    for (let j = 0; j < n; j++) {
      const a = w - j * 1.88, b = d - j * 1.47, h = n === 1 ? 3.14 : 3.52;
      const z = y + 3.98 * j;
      box(iron, 0, z, 0, a + 0.36, 0.49, b + 0.29);
      box(plaster, 0, z + 0.45, 0, a, h - 0.45, b);
      for (const angle of [0, quarter, pi, -quarter]) at(0, 0, angle, () => {
        const front = angle === 0 || angle === pi, ww = front ? a : b, depth = (front ? b : a) / 2 + 0.034;
        const count = Math.floor(ww / 1.85);
        for (let i = 0; i < count; i++) {
          const x = ww * ((i + 0.5) / count - 0.5);
          panel(ink, x, z + 1.37, depth, 0.79, 1.05);
          panel(9536371, x, z + 1.37, depth + 0.04, 0.103, 0.99);
        }
        if (n > 1 && j % 2 === Number(front)) {
          const q = j >= 2 ? 1 : 2;
          for (let i = 0; i < q; i++) dormer((i - (q - 1) * 0.5) * ww * 0.46, z + 2.88, depth + 1.46, ww * 0.71 / q, 2.25);
        }
      });
      roof(z + h + 0.05, a + 3.51, b + 3.26, j === n - 1 ? 3.26 : 2.4, castle, 0.56, 8, Math.max(2, a * 0.64));
    }
  }
  function edo() {
    paving(26.57);
    avenue(0, 26, 0, -8, 4.16);
    avenue(-20, 14, 20, 14, 2.15);
    court(12, 9.04, 15.13);
    water(-16, 4.24, 17.61, 4.24, 5.22, 4417140);
    water(-17.67, 4.78, -21, -11, 4.01, 4286316);
    water(17.56, 4.42, 19.11, -10.66, 3.55, 4745589);
    bridge(0, 4.57, 5.54, 6.68, beams);
    at(-4.46, -8.92, -0.14, () => {
      link(7172466, rect(0, 0, 0, 21, 19.83), rect(0, 6.74, 0, 16.28, 14.97));
      for (let j = 0; j < 6; j++) {
        const a = 0.21 + j * 1.13;
        link(9998723, rect(0, a, 0, 21.2 - a * 0.7, 20.02 - a * 0.717), rect(0, a + 0.13, 0, 21.04 - a * 0.7, 19.89 - a * 0.717));
      }
      tower(6.68, 13.52, 11.43, 4);
    });
    at(12.06, -12.29, 0.21, () => {
      base(0.07, 9.78, 10.14, 4.47, 9012346, stone);
      tower(4.68, 7.17, 6.77, 2);
    });
    at(-13.66, -2.65, 0.14, () => {
      base(0.08, 6.87, 8.29, 5.79, 7172980, ash);
      tower(6.08, 5.58, 5.81, 1);
    });
    box(8881272, 3.04, 0.1, -2.94, 25.67, 5.26, 6.83);
    at(0, -0.91, 0, () => {
      gate(0.33, 11.4, 4.51, 4.64, 7300960, 1);
      box(4209203, 0, 5.07, 0, 10.61, 3.33, 3.98);
      for (let i = -4; i <= 4; i++) panel(plaster, i * 1.12, 6.43, 2.04, 0.84, 1.07);
      roof(8.54, 13.43, 6.14, 2.47, castle, 0.61, 8, 8.73);
    });
    sentry(9, -4, 6.68, plaster);
    at(14.3, -3.37, -quarter, () => tower(5.3, 6.56, 3.6, 1));
    for (const s of signs) {
      block(s * 14.33, 10.16, 0, 3, 4.11, 4.5, "shop");
      block(s * 12.34, 16.85, s * 0.15, 4, 3.66, 3.72, "shop");
      block(s * 6.72, 22.48, s * 0.18, 3, 3.26, 3.32, "shop");
      block(s * 6.06, -21.13, 0, 3, 3.98, 3.45, "shop");
      for (const z of [-7, -1, 5]) pine(s * 22.11, z, 4.65 + random() * 1.8);
    }
    for (const [x, z] of [[-17.46, -15.35], [6.43, -12.93], [-15.05, 16.23], [15.68, -9.11], [5.68, 1.14]]) pine(x, z, 5.54);
  }
  return { beijing, kyoto, seoul, edo };
};
