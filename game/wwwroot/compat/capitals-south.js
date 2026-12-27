window.GlorySouth = function(k) {
  "use strict";
  const {
    pi,
    quarter,
    slate,
    stone,
    chalk,
    ash,
    tiles,
    shade,
    pane,
    brass,
    random,
    p,
    at,
    tri,
    quad,
    box,
    round,
    panel,
    gable,
    scaled,
    avenue,
    paving,
    streetTree,
    fringe,
    terrace,
    arch
  } = k;
  const marble = 15983817, granite = 10851717, honey = 13675136, lead = 5661543;
  function cross(y) {
    round(brass, 0, y, 0, 0.36, 0.61, 0.24, 7);
    box(brass, 0, y + 0.6, 0, 0.15, 1.63, 0.16);
    box(brass, 0, y + 1.68, 0, 1.17, 0.16, 0.16);
  }
  function basin(x, z) {
    round(granite, x, 0.43, z, 2.54, 0.46, 2.67, 14);
    round(6391689, x, 0.9, z, 2.25, 0.09, 2.27, 14);
    round(stone, x, 0.97, z, 0.65, 1.07, 0.29);
    round(chalk, x, 2.04, z, 0.28, 0.45, 1.09);
    round(marble, x, 2.49, z, 0.39, 0.52, 0.14);
  }
  function alcala() {
    box(stone, 0, 0.24, 0, 27.5, 0.6, 5.8);
    const limestone = 13286315;
    for (const x of [-5.6, 0, 5.6]) arch(x, 5.31, 2.17, 3.6, limestone, marble);
    for (const side of [-1, 1]) {
      for (const [u, w, depth] of [[2.8, 1.26, 3.6], [8.3, 1.06, 3.6], [12.34, 1.72, 3.42]]) {
        const x = side * u;
        box(limestone, x, 0.84, 0, w, 7.05, depth);
        box(granite, x, 0.84, 0, w + 0.33, 1.12, depth + 0.4);
        box(marble, x, 5.04, 0, w + 0.25, 0.35, depth + 0.35);
      }
      box(limestone, side * 10.15, 5.09, 0, 2.66, 2.8, 3.42);
      box(chalk, side * 10.15, 5.05, 0, 3.18, 0.51, 3.9);
    }
    box(granite, 0, 7.87, 0, 26.8, 0.54, 4.27);
    box(limestone, 0, 8.41, 0, 26.46, 0.86, 4.12);
    box(marble, 0, 9.27, 0, 27.32, 0.46, 4.76);
    box(limestone, 0, 9.73, 0, 26.51, 0.69, 4.03);
    box(stone, 0, 9.73, 0, 8.5, 2.83, 4.39);
    box(marble, 0, 12.56, 0, 9.13, 0.41, 4.93);
    for (const a of [0, pi]) at(0, 0, a, () => {
      for (const x of [-12.64, -11.94, -8.31, -2.8, 2.8, 8.31, 11.94, 12.64]) {
        box(granite, x, 0.8, 2.01, 0.92, 1.49, 1.06);
        round(chalk, x, 2.29, 2.09, 0.42, 5.12, 0.34, 7);
        box(marble, x, 7.41, 2.05, 0.9, 0.46, 0.8);
        box(marble, x, 8.43, 2.1, 0.45, 0.8, 0.42);
      }
      for (const x of [-5.6, 0, 5.6]) {
        round(chalk, x, 7.03, 2.01, 0.25, 0.88, 0.53, 6);
        box(chalk, x, 8.62, 2.12, 2.93, 0.29, 0.16);
      }
      panel(granite, 0, 10.16, 2.22, 6.61, 1.98);
      for (let i = 0; i < 3; i++) panel(15060633, 0, 10.51 + i * 0.44, 2.25, 3.2 + i % 2 * 1.7, 0.14);
      tri(chalk, p(-4.5, 12.95, 2.34), p(4.5, 12.95, 2.34), p(0, 14.6, 2.34));
      round(marble, 0, 12.73, 2.47, 0.23, 1.5, 0.94, 7);
      round(brass, 0, 14.23, 2.47, 0.56, 0.49, 0.48);
    });
    for (const x of [-12.2, -8.22, -3.7, -2.38, 2.38, 3.7, 8.22, 12.2]) {
      const y = Math.abs(x) < 4 ? 12.97 : 10.42;
      box(granite, x, y, 0, 1.34, 0.37, 1.45);
      round(chalk, x, y + 0.37, 0, 0.29, 1.26, 0.67, 6);
      round(marble, x, y + 1.63, 0, 0.65, 0.68, 0.18, 6);
    }
    box(stone, 0, 12.96, 0, 4.1, 1.13, 3.52);
    round(chalk, 0, 14.09, 0, 1.03, 1.23, 0.8);
  }
  function palace() {
    function wing(x, z, w, d, eave, tower) {
      at(x, z, 0, () => {
        box(granite, 0, 0.2, 0, w, 3.11, d);
        box(14140581, 0, 3.31, 0, w, eave - 3.31, d);
        for (const y of [1, 3.06, eave - 1.15, eave - 0.45]) box(marble, 0, y, 0, w + 0.45, 0.28, d + 0.45);
        for (let i = 0; i < 4; i++) at(0, 0, i * quarter, () => {
          const span = i % 2 ? d : w, face = (i % 2 ? w : d) / 2 + 0.04, n = Math.round(span / 1.67);
          for (let j = 0; j < n; j++) {
            const u = span * ((j + 0.5) / n - 0.5);
            panel(shade, u, 1.16, face, 0.81, 1.46);
            panel(pane, u, 3.89, face, 0.81, 2.06);
            panel(pane, u, 6.58, face, 0.72, 1.07);
            if (tower) panel(shade, u, 8.27, face, 0.77, 1.23);
            panel(marble, u, 5.96, face + 0.04, 1.13, 0.21);
            if (j > 0) box(chalk, u - span / (2 * n), 3.33, face, 0.26, eave - 4.46, 0.42);
            box(chalk, u, eave - 0.2, face, 0.36, 0.65, 0.34);
          }
          box(marble, 0, eave + 0.41, face, span + 0.25, 0.15, 0.36);
        });
        gable(lead, eave - 0.19, w, d, tower ? 2.61 : 1.49, tower ? w * 0.46 : 1.37);
        if (tower) round(brass, 0, eave + 2.33, 0, 0.2, 0.93, 0.06);
      });
    }
    wing(0, -2.11, 15.2, 5.6, 9.2, false);
    for (const sign of [-1, 1]) wing(sign * 10.04, -0.33, 5.2, 9.2, 11.1, true);
    wing(0, 1.8, 6.34, 2.65, 11.1, true);
    for (const x of [-2.53, -1.58, 1.58, 2.53]) round(marble, x, 3.33, 3.45, 0.26, 6.64, 0.21, 6);
    box(chalk, 0, 9.94, 3.49, 6.55, 0.57, 1.07);
    panel(shade, 0, 0.61, 3.23, 1.74, 2.38);
    round(ash, 0, 10, -2, 3.16, 4.44, 3.16, 16);
    for (let j = 0; j < 12; j++) at(0, -2, j * pi / 6, () => box(chalk, 0, 10.44, 3.07, 0.64, 4.22, 0.51));
    round(marble, 0, 14.44, -2, 3.58, 0.52, 3.58, 16);
    const crown = [[3.46, 14.96], [3.29, 16.61], [2.58, 18.14], [1.72, 19.16], [0.88, 19.68]];
    for (let i = 1; i < crown.length; i++) {
      const [r, y] = crown[i - 1], [t, h] = crown[i];
      round(slate, 0, y, -2, r, h - y, t, 16);
      for (let j = 0; j < 8; j++) at(0, -2, j * pi / 4, () => {
        quad(9605768, p(-0.1, y, r), p(0.1, y, r), p(0.1, h, t), p(-0.1, h, t));
      });
    }
    round(chalk, 0, 19.68, -2, 0.84, 1.46, 0.84);
    round(lead, 0, 21.14, -2, 1.12, 1.12, 0.26);
    at(0, -2, 0, () => cross(22.26));
  }
  function madrid() {
    paving(26);
    avenue(-10, 25, 12, -21, 3.24);
    avenue(-26, 6, 25, -3, 2.43);
    avenue(-22, -7, 23, 13, 2.25);
    round(10194036, 3, 0.48, 5, 13, 0.15, 13, 28);
    round(13680547, 3, 0.63, 5, 12.54, 0.17, 12.54, 28);
    at(-3, -10.45, 0.11, palace);
    at(3, 5, -0.19, () => scaled(0.97, alcala));
    basin(-1, 14.41);
    for (const row of [
      [-19, -15, -5, -21.5, 4.83, 3, 3],
      [-3, -21.6, 11, -20.7, 4.52, 3, 4],
      [12.55, -19, 21, -11, 4.26, 3, 4],
      [14.2, -14, 19, -6, 4.3, 2, 3],
      // The Calle de Alcalá leaves a clear opening in the outer block.
      [22, -10.55, 23.23, -6.42, 3.82, 1, 4],
      [23.51, 0.4, 21.06, 8.67, 3.93, 2, 3],
      [15.68, 11.81, 11.2, 21.5, 4, 2, 3],
      [9, 12.3, 5.5, 22.9, 4.2, 2, 2],
      [-20.76, -12, -18.25, -2.9, 4.12, 2, 3],
      [-23.34, -7, -24.3, 4, 3.76, 2, 3],
      [-16.1, 1.06, -9.82, -0.93, 4, 2, 3],
      [-22.67, 8, -12.85, 6.6, 4.2, 2, 3],
      [-19.78, 13.2, -10.3, 11.53, 4.14, 2, 3],
      [-14.45, 19.65, -6.77, 17.31, 4.26, 2, 3],
      [-4.81, 23.31, 2.66, 23.32, 3.86, 2, 2]
    ]) terrace(...row);
    for (let i = 0; i < 4; i++) for (const sign of [-1, 1]) streetTree(3.4 - i * 1.52 + sign * 2.87, 9 + i * 3.39, 3 + random());
    for (const [x, z] of [[-16, 15.74], [-13, -3], [-21, 2], [14, -6.5], [11, -3.68], [18, 1.71], [12, 7], [18, 7], [-12, 2.8], [-19, -16.9], [-13, 22]]) streetTree(x, z, 4.13);
    fringe(26);
  }
  function colosseum() {
    const count = 24, step = 2 * pi / count;
    const point = (u, y, d = 0) => p((14 + d) * Math.sin(u * step), y, (10.85 + d) * Math.cos(u * step));
    const travertine = 15123610, soffit = 7954765;
    function course(i, base, top, out, inside, paint) {
      const a = i - 0.5, b = i + 0.5;
      const A = point(a, base, out), B = point(b, base, out), C = point(b, top, out), D = point(a, top, out);
      const E = point(a, base, inside), F = point(b, base, inside), G = point(b, top, inside), H = point(a, top, inside);
      quad(paint, A, B, C, D);
      quad(honey, F, E, H, G);
      quad(paint, D, C, G, H);
      quad(granite, A, E, F, B);
      quad(stone, A, D, H, E);
      quad(stone, B, F, G, C);
    }
    for (let i = 0; i < count; i++) {
      tri(12821637, p(0, 0.73, 0), point(i + 0.5, 0.73, -6.7), point(i - 0.5, 0.73, -6.7));
      for (let j = 0; j < 7; j++) {
        const y = 0.71 + j * 0.79, d = -6.86 + j * 0.81;
        course(i, y, y + 0.84, d + 0.81, d, j % 2 ? 13479046 : 11635305);
      }
    }
    for (let i = -2; i <= 2; i++) box(9794905, 0, 0.76, i * 1.19, 9 - Math.abs(i), 0.18, 0.49);
    box(soffit, 0, 0.77, 0, 12.07, 0.25, 0.42);
    const trim = 16046517;
    for (let i = 0; i < count; i++) {
      const height = Math.min(i, count - i);
      const rows = height <= 4 ? 2 : 3;
      course(i, 0.28, 0.91, 0.36, -1.38, granite);
      for (let j = 0; j < rows; j++) {
        const base = 0.91 + 4.36 * j, spring = base + 2.33, head = base + 4.02;
        const exterior = -j * 0.09, inside = exterior - 1.31;
        const r = 0.334;
        for (const side of [-1, 1]) {
          const a2 = i + side * r, b = i + side * 0.5;
          for (const [offset, color] of [[exterior, travertine], [inside, 11900017]])
            quad(color, point(a2, base, offset), point(b, base, offset), point(b, head, offset), point(a2, head, offset));
          quad(soffit, point(a2, base, exterior), point(a2, spring, exterior), point(a2, spring, inside), point(a2, base, inside));
          if (j === 2 && (i === 5 && side === -1 || i === count - 5 && side === 1))
            quad(honey, point(b, base, exterior), point(b, head, exterior), point(b, head, inside), point(b, base, inside));
        }
        const a = (i - 0.5) * step;
        at((14 + exterior) * Math.sin(a), (10.85 + exterior) * Math.cos(a), a, () => {
          round(chalk, 0, base, 0, 0.26, 3.68, 0.2, 6);
          box(trim, 0, base + 3.68, 0, 0.71, 0.31, 0.65);
        });
        const edge = (t, offset, lip = 0) => point(i - (r + lip * 0.058) * Math.cos(t), spring + (1.14 + 0.21 * lip) * Math.sin(t), offset);
        const upper = (t, d) => point(i - r * Math.cos(t), head, d);
        for (let n = 0; n < 6; n++) {
          const u = pi * n / 6, v = pi * (n + 1) / 6;
          for (const d of [inside, exterior])
            quad(d === inside ? honey : travertine, edge(u, d), edge(v, d), upper(v, d), upper(u, d));
          quad(soffit, edge(u, inside), edge(v, inside), edge(v, exterior), edge(u, exterior));
          const lip = exterior + 0.09;
          quad(trim, edge(u, lip), edge(v, lip), edge(v, lip, 1), edge(u, lip, 1));
        }
        course(i, head, head + 0.34, exterior + 0.28, inside - 0.13, trim);
      }
      if (i >= 7 && i <= 18) {
        const top = 14 + (i === 7 ? 1.08 : i === 18 ? 1.7 : 2.98);
        course(i, 13.99, top, -0.28, -1.53, travertine);
        course(i, top, top + 0.33, -0.02, -1.72, chalk);
        if (top > 16) for (const d of [-0.2, -1.61])
          quad(soffit, point(i - 0.14, 14.95, d), point(i + 0.14, 14.95, d), point(i + 0.14, 16, d), point(i - 0.14, 16, d));
        if (i > 7 && i < 18) for (const offset of [-0.27, 0.27]) {
          const a = step * (i + offset);
          at(14 * Math.sin(a), 10.85 * Math.cos(a), a, () => box(chalk, 0, 16.32, 0, 0.38, 0.41, 0.66));
        }
      }
    }
  }
  function basilica() {
    box(stone, 0, 0.24, 0, 13.48, 0.71, 12.56);
    box(honey, 0, 0.95, 0, 11.6, 7.12, 11.2);
    box(marble, 0, 8.07, 0, 12.14, 0.45, 11.61);
    at(0, 0, quarter, () => gable(tiles, 8.52, 11.8, 11.72, 2.43, 1.6));
    for (const sign of [-1, 1]) {
      box(chalk, sign * 5.59, 0.96, -1.38, 3.95, 7.73, 4.94);
      box(tiles, sign * 5.59, 8.69, -1.38, 4.3, 0.61, 5.28);
      for (const x of [1.44, 3.37, 5.36]) {
        panel(shade, x * sign, 1.01, 5.64, 1.37, 3.88);
        panel(pane, x * sign, 5.47, 5.64, 1.26, 2.07);
        round(marble, (x + 0.72) * sign, 0.93, 6.01, 0.38, 7.36, 0.31);
      }
    }
    panel(shade, 0, 1, 5.66, 1.72, 5.4);
    box(marble, 0, 8.28, 6, 13.8, 0.63, 1.79);
    box(chalk, 0, 8.91, 5.55, 13.14, 1.74, 1.67);
    box(marble, 0, 10.65, 5.55, 13.52, 0.34, 1.86);
    tri(marble, p(-4.03, 8.91, 6.94), p(4.03, 8.91, 6.94), p(0, 11.59, 6.94));
    tri(honey, p(-3.02, 9.24, 6.97), p(3.02, 9.24, 6.97), p(0, 11.21, 6.97));
    for (let i = -4; i <= 4; i++) {
      round(chalk, i * 1.54, 10.99, 5.74, 0.28, 1.08, 0.17, 6);
      round(marble, i * 1.54, 12.07, 5.74, 0.19, 0.31, 0.14, 6);
    }
    at(0, -1.4, 0, () => {
      round(stone, 0, 9, 0, 5, 1.51, 5, 20);
      round(shade, 0, 10.51, 0, 4.45, 4.03, 4.45, 20);
      for (let j = 0; j < 16; j++) at(0, 0, j * pi / 8, () => {
        box(honey, 0, 10.52, 4.47, 0.98, 4.02, 0.46);
        for (const x of [-0.36, 0.36]) round(marble, x, 10.54, 4.81, 0.21, 4, 0.18, 5);
      });
      round(marble, 0, 14.54, 0, 5.24, 0.66, 5.24, 24);
      const profile = [[4.86, 15.2], [4.78, 16.51], [4.31, 18.11], [3.5, 19.86], [2.52, 21.16], [1.15, 22.29]];
      for (let j = 1; j < profile.length; j++) {
        const [r, y] = profile[j - 1], [t, h] = profile[j];
        round(7767948, 0, y, 0, r, h - y, t, 32);
        for (let i = 0; i < 16; i++) at(0, 0, i * pi / 8, () => {
          quad(13747884, p(-0.13, y, r + 0.04), p(0.13, y, r + 0.04), p(0.11, h, t + 0.04), p(-0.11, h, t + 0.04));
        });
      }
      round(marble, 0, 22.29, 0, 1.34, 0.55, 1.34, 12);
      round(ash, 0, 22.84, 0, 0.94, 1.6, 0.94);
      for (let j = 0; j < 8; j++) at(0, 0, j * pi / 4, () => box(chalk, 0, 22.84, 0.92, 0.24, 1.6, 0.27));
      round(lead, 0, 24.44, 0, 1.21, 1.09, 0.24, 12);
      cross(25.53);
    });
  }
  function rome() {
    paving(26);
    avenue(-22, 14, 18, -17, 3.16);
    avenue(-6, -24, -11, 23, 2.67);
    avenue(-22, -2, 23, 16, 3.21);
    at(-8.62, -10.24, 0.29, basilica);
    at(6.78, 5.61, -0.31, colosseum);
    at(-13.98, 9.14, 0.48, () => {
      box(stone, 0, 0.36, 0, 8.68, 0.73, 3.21);
      box(chalk, 0, 1.09, 0, 8.12, 0.34, 2.7);
      for (let i = 0; i < 4; i++) {
        const x = i * 2 - 3;
        round(marble, x, 1.43, 0, 0.51, i === 0 ? 3.03 : 7.14, 0.39, 9);
        if (i) box(chalk, x, 8.57, 0, 1.22, 0.76, 1.16);
      }
      box(honey, 1, 9.33, 0, 5.75, 0.86, 1.41);
      box(marble, 1, 10.19, 0, 6, 0.45, 1.68);
    });
    basin(-11.86, 1.63);
    for (const row of [
      [-17.8, -16.28, -22.3, -5.52, 4.17, 3, 3],
      [-14, -20.17, 1, -23.23, 4.33, 3, 3],
      [3.1, -22.97, 16, -17.78, 4.71, 3, 4],
      [1, -16, 12, -13.54, 4.38, 3, 3],
      [0.27, -10.15, 11.7, -7.98, 4.77, 3, 4],
      [18, -15, 22, -5, 4.74, 2, 3],
      [24, -4.4, 24.6, 6.53, 4.11, 2, 3],
      [22.71, 9.2, 18.12, 15.99, 3.97, 2, 2],
      [-24.07, -3.63, -21.4, 9.21, 4.27, 3, 3],
      [-19.5, 13.19, -10.62, 19.52, 4.39, 2, 3],
      [-9.21, 21.6, 2.82, 24.64, 4.22, 3, 2],
      [4.26, 24.5, 14.36, 20.21, 4.36, 2, 2]
    ]) terrace(...row);
    for (const [x, z] of [[-18, 2], [-16, 3], [-13, 15], [-9, 14], [-17, -4], [12, 17.9], [18.6, -4.6], [15.1, -6.51], [3, 20], [6, 20.8]]) {
      const h = 5 + random() * 2;
      round(4798505, x, 0.12, z, 0.22, 1.46, 0.14, 5);
      round(3097383, x, 1.58, z, 0.58, h * 0.42, 0.88, 7);
      round(4281133, x, 1.58 + h * 0.42, z, 0.88, h * 0.58, 0.12, 7);
    }
    fringe(26.28);
  }
  return { es: madrid, it: rome };
};
