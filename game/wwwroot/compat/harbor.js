"use strict";
window.GloryHarbor = /* @__PURE__ */ (() => {
  function build(T, level, seed, upgrade = 0, boats = null) {
    const tier = Math.max(1, Math.min(5, level | 0));
    let s = (seed | 0) ^ 1640531527;
    const rand = () => ((s = Math.imul(1664525, s) + 1013904223 | 0) >>> 0) / 4294967296;
    const iron = 3422265, oak = 7095598, honey = 11697481, cable = 4602673, slate = 5069670, clay = 10702646, stone = 11443847, cap = 13746855, lime = 15128760, shade = 5326910, glass = 3359561;
    const positions = [], colors = [], palette = /* @__PURE__ */ new Map(), courses = [];
    function tri(a, b, c, col, k = 1) {
      if (!palette.has(col)) palette.set(col, new T.Color(col));
      const tint = palette.get(col);
      for (const p of [a, b, c]) {
        positions.push(...p);
        colors.push(tint.r * k, tint.g * k, tint.b * k);
      }
    }
    function quad(a, b, c, d, col, k) {
      tri(a, b, c, col, k);
      tri(a, c, d, col, k);
    }
    const loop = (n, fn) => Array.from({ length: n }, (_, i) => fn(i, Math.PI * 2 * i / n));
    function skin(a, b, col, grain = 0) {
      for (let i = 0; i < a.length; i++) {
        const j = (i + 1) % a.length;
        quad(a[i], a[j], b[j], b[i], col, grain ? 1 + (rand() - 0.5) * grain : 1);
      }
    }
    function lid(ring, col) {
      for (let i = 2; i < ring.length; i++) tri(ring[0], ring[i - 1], ring[i], col);
    }
    function rect(x, y, z, w, d) {
      return [[x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2]];
    }
    function block(x, y, z, w, h, d, col) {
      const a = rect(x, y, z, w, d), b = rect(x, y + h, z, w, d);
      skin(a, b, col);
      lid(b, col);
    }
    function circle(x, y, z, r, n) {
      return loop(n, (_, t) => [x + r * Math.sin(t), y, z + r * Math.cos(t)]);
    }
    function drum(x, y, z, r, h, col, top = r, n = 10) {
      const a = circle(x, y, z, r, n), b = circle(x, y + h, z, top, n);
      skin(a, b, col);
      lid(b, col);
    }
    function beam(p, q, r, col, n = 5) {
      const axis = new T.Vector3().subVectors(new T.Vector3(...q), new T.Vector3(...p)).normalize();
      const u = new T.Vector3(0, Math.abs(axis.y) > 0.9 ? 0 : 1, Math.abs(axis.y) > 0.9 ? 1 : 0).cross(axis).normalize();
      const v = new T.Vector3().crossVectors(axis, u);
      const ring = (point) => loop(n, (_, t) => new T.Vector3(...point).addScaledVector(u, r * Math.cos(t)).addScaledVector(v, r * Math.sin(t)).toArray());
      const a = ring(p), b = ring(q);
      skin(a, b, col);
      lid(a.reverse(), col);
      lid(b, col);
    }
    function crate(x, y, z, d = 1.15) {
      block(x, y, z, d, d, d, honey);
      for (const f of [-1, 1]) block(x + f * d * 0.41, y, z, d * 0.095, d + 0.05, d + 0.09, oak);
      beam([x - d * 0.4, y + 0.08, z + d * 0.51], [x + d * 0.4, y + d - 0.08, z + d * 0.51], 0.063, cap, 4);
    }
    function keg(x, y, z) {
      drum(x, y, z, 0.45, 0.65, oak, 0.53, 8);
      drum(x, y + 0.65, z, 0.53, 0.65, oak, 0.45, 8);
      for (const h of [0.21, 0.98]) drum(x, y + h, z, 0.51, 0.09, iron, 0.51, 8);
    }
    function bollard(x, y, z) {
      drum(x, y, z, 0.43, 0.2, shade);
      drum(x, y + 0.18, z, 0.25, 0.74, iron);
      drum(x, y + 0.89, z, 0.39, 0.22, iron, 0.34);
    }
    function quay() {
      block(0, -1, -15.25, 48, 6.35, 13.1, 7958369);
      for (let row = 0; row < 8; row++) {
        const z = -13.2 - row * 1.14;
        for (let i = 0; i <= 20; i++) {
          const x = -24 + i * 2.39 + row % 2 * 1.19;
          const a = Math.max(-24, x - 1.17), b = Math.min(24, x + 1.17);
          if (b > a) lid(rect((a + b) / 2, 5.363, z, b - a, 1.09), rand() < 0.53 ? 11245953 : 11706245);
        }
      }
      for (const side of [-1, 1]) lid(rect(4 + side * 1.28, 5.377, -16.7, 0.17, 9.2), 8680547);
      for (let row = 0; row < 6; row++) {
        const y = -0.45 + row * 0.97, front = -8.21 - row * 0.072;
        let a = -24;
        while (a < 23.99) {
          const b = Math.min(24, a + (row % 2 && a === -24 ? 1.44 : 2.7 + rand() * 1.04));
          const col = row === 0 ? 5857368 : row === 1 ? 8813934 : stone;
          quad([a, y, front], [b - 0.035, y, front], [b - 0.035, y + 0.93, front - 0.066], [a, y + 0.93, front - 0.066], col, 0.76 + rand() * 0.39);
          a = b;
        }
      }
      for (let i = 0; i < 20; i++) block(-22.8 + 2.4 * i, 5.27, -9.12, 2.35, 0.43, 1.68, i % 3 ? cap : 13088412);
      for (let i = -11; i <= 11; i++) {
        const x = i * 2.07;
        block(x, 5.34, -11.35, 2.04, 0.08, 2.75, rand() < 0.5 ? 11904397 : 12496788);
        if (i % 3 === 0) bollard(x, 5.7, -9.25);
      }
      for (let i = -2; i <= 2; i++) {
        const x = 7.1 * i;
        block(x, -0.55, -8.12, 0.56, 6, 0.45, oak);
        block(x, 4.4, -8.1, 0.62, 0.37, 0.53, iron);
      }
      for (let i = 0; i < 8; i++) block(-22, 2.73, -8.44 + i * 0.68, 4, 0.38 * (8 - i), 0.7, cap);
    }
    function course(lo, hi, draw) {
      const first = positions.length / 3;
      draw();
      if (upgrade) courses.push({ first, last: positions.length / 3, lo, hi });
    }
    function storehouse(x, z, w, d, h, roof, wall) {
      const first = positions.length / 3;
      warehouse(x, z, w, d, h, roof, wall);
      if (upgrade) courses.push({ first, last: positions.length / 3, lo: upgrade === 2 && x > 6 || upgrade === 3 && x > 15 ? 5.35 : 9.36, hi: 18.12 });
    }
    function warehouse(x, z, w, d, h, roof, wall) {
      const y = 5.35, Y = y + h, Z = z + d / 2, H = Y + w * 0.365;
      block(x, y, z, w, h, d, wall);
      block(x, y, z, w + 0.4, 0.56, d + 0.45, stone);
      for (const f of [-1, 1]) {
        const l = x + f * w / 2;
        tri([x - w / 2, Y, z + f * d / 2], [x + w / 2, Y, z + f * d / 2], [x, H, z + f * d / 2], wall);
        quad([l + f * 0.4, Y - 0.1, Z + 0.48], [x, H + 0.24, Z + 0.48], [x, H + 0.24, Z - d - 0.48], [l + f * 0.4, Y - 0.1, Z - d - 0.48], roof);
        block(l, Y - 0.34, z, 0.53, 0.34, d + 0.8, oak);
        beam([l + f * 0.42, Y - 0.12, Z + 0.49], [x, H + 0.26, Z + 0.49], 0.135, cap, 5);
        block(l - f * 0.27, y, Z, 0.57, h, 0.26, stone);
        for (let j = 0; j < 3; j++) {
          const p = z - d * 0.31 + j * d * 0.31;
          block(l, y + 1.35, p, 0.13, 1.65, 1, glass);
          block(l, y + 1.25, p, 0.35, 0.2, 1.44, cap);
          block(l, y + 1.35, p, 0.19, 1.65, 0.08, cap);
        }
        const a = x + f * w * 0.315;
        for (const u of [Z, Z - d]) {
          block(a, y + 1.42, u, 0.98, 1.63, 0.15, glass);
          block(a, y + 1.38, u, 0.12, 1.7, 0.19, cap);
          block(a, y + 1.2, u, 1.3, 0.22, 0.36, cap);
        }
      }
      block(x, H + 0.13, z, 0.34, 0.28, d + 1, roof === clay ? 12086863 : 7437441);
      for (const dz of [-d * 0.29, 0, d * 0.29]) {
        for (const f of [-1, 1]) {
          beam([x, H + 0.25, z + dz], [x + f * (w / 2 + 0.38), Y - 0.1, z + dz], 0.06, roof === clay ? 9520431 : 4083031, 4);
        }
      }
      block(x, y + 0.18, Z - d, w * 0.34, 3.45, 0.26, oak);
      block(x, y + 3.6, Z - d, w * 0.4, 0.3, 0.6, stone);
      block(x, Y - 0.26, Z - d, 1.76, 1.64, 0.23, glass);
      block(x, Y - 0.25, Z - d, 0.13, 1.75, 0.28, cap);
      block(x, Y - 0.46, Z - d, 2.1, 0.21, 0.46, stone);
      block(x, y + 0.15, Z, w * 0.36, 3.45, 0.36, shade);
      for (const f of [-1, 1]) block(x + f * w * 0.081, y + 0.15, Z + 0.19, w * 0.15, 3.22, 0.12, oak);
      block(x, y + 3.55, Z, w * 0.39, 0.3, 0.56, stone);
      block(x, Y - 0.88, Z, 1.83, 2.28, 0.22, oak);
      block(x, Y - 0.95, Z, 2.16, 0.24, 0.53, cap);
      block(x, Y + 1.44, Z + 0.7, 0.27, 0.29, 2.24, oak);
      beam([x, Y + 1.59, Z + 1.62], [x, Y + 2.23, Z], 0.09, iron);
      beam([x, Y + 1.48, Z + 1.6], [x, Y - 0.56, Z + 1.6], 0.05, cable, 4);
      if (h > 6) {
        block(x - w * 0.19, H - 1.68, z - 1.84, 1, 3.1, 1.05, 9524799);
        block(x - w * 0.19, H + 1.4, z - 1.84, 1.25, 0.36, 1.24, cap);
      }
    }
    function mole() {
      const x = 24, z = 3.77, h = 3.68;
      const plan = [[20.7, -5], [20.7, z - 2.5], [27, z - 2.5], [24.8, -12], [17, -12], [17, -8.7]];
      const pier = (y, s2) => plan.map(([a2, b2]) => [a2 + (a2 - 23) * s2, y, b2]);
      const a = pier(-1, 0.25), b = pier(h, 0);
      skin(a, b, 9537399);
      lid(b, stone);
      skin(pier(h, 0.095), pier(h + 0.35, 0.095), cap);
      lid(pier(h + 0.35, 0.095), cap);
      for (let i = 0; i < 4; i++) block(22, 3.96, -9.04 + i * 0.7, 4, 0.46 * (4 - i), 0.74, cap);
      for (let j = 0; j < 6; j++) {
        const r = 5.63 - j * 0.26, y = -0.65 + 0.8 * j;
        const a2 = circle(x, y, z, r, 12), b2 = circle(x, y + 0.8, z, r - 0.2, 12);
        skin(a2, b2, j === 0 ? 5792090 : j === 1 ? 8815474 : stone, 0.23);
        lid(b2, stone);
      }
      drum(x, 4.08, z, 4.67, 0.52, cap, 4.64, 12);
      const h0 = 4.6, L = 11 + tier * 1.6, top = h0 + L;
      drum(x, h0, z, 3.6, 0.68, 7892318, 3.4, 14);
      drum(x, h0 + 0.66, z, 3.41, 1.37, stone, 3.16, 14);
      drum(x, h0 + 1.94, z, 3.26, 0.31, cap, 3.26, 14);
      const start = positions.length / 3;
      const radius = (t) => 3.18 - 1.12 * t;
      for (const [a2, b2, c] of [[2.2 / L, 0.57, lime], [0.57, 0.77, 10827559], [0.77, 1, lime]]) {
        drum(x, h0 + L * a2, z, radius(a2), L * (b2 - a2), c, radius(b2), 14);
      }
      block(x, h0, z - 3.23, 1.28, 3.3, 0.27, oak);
      block(x, h0 + 3.2, z - 2.99, 1.79, 0.27, 0.62, cap);
      for (const t of [0.38, 0.68, 0.89]) for (const side of [-1, 1]) {
        block(x + side * (radius(t) - 0.08), h0 + L * t - 0.57, z, 0.21, 1.14, 0.58, glass);
        block(x, h0 + L * t - 0.57, z + (radius(t) - 0.06) * side, 0.58, 1.14, 0.21, glass);
      }
      drum(x, top, z, 2.1, 0.84, stone, 3.16, 14);
      drum(x, top + 0.84, z, 3.19, 0.46, iron, 3.19, 14);
      const deck = top + 1.3;
      const rail = circle(x, deck + 1.54, z, 2.98, 14);
      rail.forEach((p, i) => {
        beam([p[0], deck, p[2]], p, 0.074, iron, 4);
        beam(p, rail[(i + 1) % rail.length], 0.09, iron, 4);
      });
      drum(x, deck, z, 1.82, 0.76, 4347476, 1.82, 12);
      drum(x, deck + 0.76, z, 1.63, 2.53, 16762204, 1.63, 12);
      for (const p of circle(x, deck + 0.76, z, 1.64, 12)) drum(p[0], p[1], p[2], 0.1, 2.53, iron, 0.1, 5);
      drum(x, deck + 3.29, z, 2.12, 0.28, iron, 2.18, 12);
      drum(x, deck + 3.57, z, 2.18, 1.44, 4286307, 0.56, 12);
      drum(x, deck + 5.01, z, 0.56, 0.32, 3031872, 0.32, 12);
      drum(x, deck + 5.33, z, 0.2, 1.58, 11373640, 0.05, 6);
      if (upgrade) courses.push({ first: start, last: positions.length / 3, lo: 6.81, hi: top + 8.25 });
    }
    function wharf() {
      const x = -22;
      for (let rank = 1; rank <= tier; rank++) {
        const add = () => {
          const start = rank === 1 ? 0 : 12 + rank * 2, count = rank === 1 ? 16 : 2;
          for (let i = start; i < start + count; i++) block(x, 2.7, i - 5.55, 5.95, 0.45, 0.95, i % 4 ? 10909772 : 11766618);
          for (const sign of [-1, 1]) {
            const a2 = x + sign * 2.59;
            block(a2, 2.06, start - 6 + count / 2, 0.45, 0.66, count, oak);
            for (let i = 0; i < (rank === 1 ? 4 : 1); i++) {
              const z = rank === 1 ? -5.55 + 5 * i : start + count - 6.55;
              drum(a2, -0.5, z, 0.35, 4.17, oak, 0.31, 7);
              drum(a2, 3.44, z, 0.34, 0.12, iron, 0.34, 7);
              if (rank !== 1 || i > 0) beam([a2, 0.42, z], [a2, 2.25, z - (rank === 1 ? 5 : 2)], 0.18, oak, 5);
            }
          }
        };
        if (rank === upgrade) course(-0.5, 3.62, add);
        else add();
      }
      const a = -22.5, b = 0.8;
      drum(a, 3.15, b, 1.56, 0.55, shade, 1.29, 10);
      drum(a, 3.7, b, 0.57, 11.8, oak, 0.38, 8);
      for (const y of [4.32, 9.8, 14.66]) drum(a, y, b, 0.59, 0.4, iron, 0.59, 8);
      for (const sign of [-1, 1]) {
        beam([a + sign * 1.57, 3.18, b - 1.73], [a, 8.5, b], 0.29, honey, 5);
        beam([a + sign * 0.47, 5.12, b], [a + sign * 0.28, 12.4, b + 8.5], 0.32, honey, 5);
      }
      beam([a, 7.1, b], [a, 8.31, b + 3.57], 0.25, oak, 5);
      beam([a, 15, b], [a, 12.35, b + 8.48], 0.104, cable);
      beam([a, 14.78, b], [a, 3.57, -5.14], 0.09, cable);
      beam([a - 0.62, 12.35, b + 8.48], [a + 0.62, 12.35, b + 8.48], 0.44, iron, 8);
      beam([a, 12.44, b + 8.5], [a, 7.68, b + 8.5], 0.09, cable);
      for (const f of [-1, 1]) beam([a, 7.72, b + 8.5], [a + f * 0.74, 6.79, b + 8.5], 0.07, cable);
      crate(a, 5.26, b + 8.5, 1.62);
      keg(x + 1, 3.15, 7.9);
      const first = positions.length, pivot = [-27.2, 0, 2];
      const hull = (y, s2) => [[-0.1, 4], [1.03, 2.08], [1.31, -0.84], [0.86, -3.63], [-0.8, -3.63], [-1.31, -0.84], [-1.03, 2.08]].map(([u, v]) => [pivot[0] + s2 * u, y, pivot[2] + s2 * v]);
      const bottom = boats ? hull(-0.6, 0.44) : hull(-0.27, 0.58), deck = hull(0.72, 1), rim = hull(0.99, 1.04);
      skin(bottom, deck, oak);
      lid(deck, shade);
      skin(deck, rim, cap);
      for (const z of [-0.15, 1.71, 3.59]) block(pivot[0], 0.83, z, 2.27, 0.14, 0.44, honey);
      if (boats) {
        boats.push({
          positions: positions.splice(first),
          colors: colors.splice(first),
          pivot,
          forward: [0, 0, 1],
          sea: true,
          tie: [rim[0], [-24.86, 3.53, 4.45]]
        });
      } else beam([-27.3, 0.89, 6], [-24.59, 3.53, 4.45], 0.065, cable);
    }
    function landing() {
      const { x, y, z, foot, top, rise } = station;
      block(15.63, -0.4, z, 6, 5.76, 5.22, 8747111);
      for (let j = 0; j < 4; j++) block(13.35 + 1.52 * j, 5.34, z, 1.48, y - 5.34, 5.45, cap);
      const w = (top - foot) / 10;
      for (let j = 0; j < 10; j++) {
        const h = rise + (y - rise) * j / 10;
        block(foot + (j + 0.5) * w, -0.45, z, w + 0.012, h + 0.26, 3.9, stone);
        block(foot + (j + 0.5) * w, h - 0.19, z, w + 0.075, 0.19, 4.05, cap);
      }
      for (const [u, h] of [[foot + 0.2, rise], [top + 0.45, y], [18.1, y]]) {
        drum(u, -0.3, z + 2.08, 0.22, h + 1.16, oak);
        drum(u, h + 0.47, z + 2.08, 0.235, 0.23, iron);
      }
      beam([foot + 0.2, rise + 0.65, z + 2.08], [top + 0.45, y + 0.65, z + 2.08], 0.076, cable);
      drum(x, y, z, 0.57, 0.23, shade, 0.54);
      drum(x, y + 0.23, z, 0.33, 0.44, iron, 0.29);
      drum(x, y + 0.62, z, 0.35, 0.1, honey);
    }
    quay();
    mole();
    wharf();
    const tile = rand() > 0.5 ? slate : clay;
    storehouse(-12.7, -16.66, 8.4, 7.8, 5.22 + tier * 0.4, tile, lime);
    storehouse(-3.55, -17.46, 8.74, 8.6, 6.31 + tier * 0.4, tile, 12817264);
    if (tier > 1) storehouse(11.25, -16.95, 8.82, 7.8, 5.7 + tier * 0.55, tile === clay ? slate : clay, lime);
    if (tier > 2) storehouse(19.6, -16.98, 7.11, 8.54, 5.2 + tier * 0.48, slate, 12552296);
    landing();
    const stacks = [-20.34];
    if (tier === 1) stacks.push(10.39);
    if (tier < 3) stacks.push(19.34);
    const crateSeed = s;
    for (const x of stacks) {
      const first = positions.length / 3;
      for (const dz of [-1.63, 1.63]) block(x, 5.38, -17.57 + dz, 4.47, 0.36, 0.4, oak);
      for (let row = 0; row < 5; row++) {
        for (let i = 0; i < 3; i++) {
          block(
            x + (i - 1) * 1.25,
            5.74 + 0.31 * row,
            -17.57 + (rand() - 0.5) * 0.35,
            1.18,
            0.28,
            5.5 + rand() * 0.51,
            [10382917, 11699537, 12162145][(i + row) % 3]
          );
        }
      }
      for (const dz of [-1.63, 1.63]) block(x, 5.66, -17.57 + dz, 3.84, 1.7, 0.12, iron);
      if (upgrade && (upgrade === 2 && x === 10.39 || upgrade === 3 && x === 19.34))
        courses.push({ first, last: positions.length / 3, lo: 5.34, hi: 7.47 });
    }
    s = crateSeed;
    for (const [x, z] of [[-18.58, -14], [-8.19, -11.55], [4.6, -11.77], [12.86, -11.47], [17.6, -11.7]]) {
      crate(x, 5.41, z);
      crate(x + 1.26, 5.41, z);
      if (rand() < 0.72) crate(x + 0.5, 6.56, z);
      keg(x - 1.08, 5.41, z + 0.24);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
    mesh.castShadow = mesh.receiveShadow = true;
    const group = new T.Group();
    if (upgrade) mesh.userData.courses = courses;
    group.add(mesh);
    return group;
  }
  const station = { x: 15.7, y: 5.72, z: -6, foot: 7.25, top: 12.7, rise: 1.1 };
  function fitLaunch(site, r, boat) {
    const c = Math.cos(site.angle), s = Math.sin(site.angle);
    const free = (u, v) => {
      const x = site.x + c * u + s * v, z = site.y - s * u + c * v;
      return r.wet(x, z) && r.altitude(x, z) < 0.04;
    };
    for (const sign of [-1, 1]) for (const z of [2, 4, 6, 8, 10]) {
      const x = -22 + 5.2 * sign;
      if (![-3.55, -2, 0, 2, 3.55].every((d) => free(x, z + d) && free(x - 0.96, z + d) && free(x + 0.96, z + d))) continue;
      boat.berth = [x, 0, z];
      boat.tie[1] = [-22 + 2.86 * sign, 3.53, z <= 3 ? 4.45 : 9.45];
      return true;
    }
    return false;
  }
  return { build, station, fitLaunch };
})();
