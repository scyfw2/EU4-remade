"use strict";
window.GloryRider = (() => {
  const steel = 11780551, gold = 14789958, white = 15919828, black = 2499114, red = 11608369, blue = 1586007;
  const cache = /* @__PURE__ */ new Map(), tau = 2 * Math.PI;
  const add = (a, b, k = 1) => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
  const sub = (a, b) => add(a, b, -1), mul = (a, k) => a.map((x) => x * k), mix = (a, b, t) => add(a, sub(b, a), t);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => Math.hypot(...a), unit = (a) => mul(a, 1 / (norm(a) || 1));
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const colors = [
    [[12197419, white, gold], [2114860, 2111530, red], [879157, 1135146, red], [1652570, white, blue], [2706033, 3297143, red], [blue, white, red], [2111275, white, red], [white, white, 2312246], [2640433, white, gold]],
    [[red, white, blue], [blue, 2834005, white], [1467701, 2184494, red], [blue, white, red], [2377589, 3100529, red], [5795478, 13741185, gold], [1914405, 2639146, white], [14538170, white, red], [3297336, white, red]],
    [[red, blue, gold], [3362086, gold, black], [1864248, 12262182, red], [blue, 13816525, gold], [3231379, white, white], [1650515, 3158587, gold], [1522469, white, gold], [4361386, 3037550, gold], [red, white, gold]]
  ];
  function kit(T, kind, v, officer, lancer) {
    const key = kind * 20 + v + (officer ? 10 : 0) + (lancer ? 60 : 0);
    if (cache.has(key)) return cache.get(key);
    const heavy = kind === 1, guard = kind === 2;
    const [cloth, pants, trim] = colors[kind][v];
    const base = GloryUniform.mannequin(T, 0, false);
    const parts = {}, palette = /* @__PURE__ */ new Map();
    const color = (c) => {
      if (!palette.has(c)) palette.set(c, new T.Color(c).toArray());
      return palette.get(c);
    };
    let xyz = [], rgb = [], indices = [];
    function vertex(p, c, k = 1) {
      xyz.push(...p);
      rgb.push(...mul(color(c), k));
      return xyz.length / 3 - 1;
    }
    function shape(rows, c, n = 10) {
      let prev;
      for (const [x, y, z, w, d, tone = c, l = 1] of rows) {
        const a = [];
        for (let j = 0; j < n; j++) {
          const t = tau * j / n;
          a.push(vertex([x + w * Math.cos(t), y, z + d * Math.sin(t)], tone, l * (0.93 + 0.18 * Math.cos(2 * t))));
        }
        if (prev) for (let j = 0; j < n; j++) {
          const k = (j + 1) % n;
          indices.push(prev[j], a[j], a[k], prev[j], a[k], prev[k]);
        }
        else for (let j = 2; j < n; j++) indices.push(a[0], a[j - 1], a[j]);
        prev = a;
      }
      for (let j = 2; j < n; j++) indices.push(prev[0], prev[j], prev[j - 1]);
    }
    function bar(a, b, r, c, end = r, n = 6) {
      const dir = unit(sub(b, a)), u = unit(cross(dir, Math.abs(dir[2]) < 0.9 ? Z : Y)), w = cross(dir, u);
      const k = xyz.length / 3;
      for (let j = 0; j < n; j++) {
        const t = tau * j / n, m = add(mul(u, Math.cos(t)), w, Math.sin(t));
        vertex(add(a, m, r), c, 0.81);
        vertex(add(b, m, end), c, 1.17);
        const p = k + j * 2, q = k + (j + 1) % n * 2;
        indices.push(p, q, q + 1, p, q + 1, p + 1);
      }
      for (let j = 2; j < n; j++) indices.push(k, k + 2 * j, k + 2 * j - 2, k + 1, k + 2 * j - 1, k + 2 * j + 1);
    }
    function line(path, r, c) {
      for (let i = 1; i < path.length; i++) bar(path[i - 1], path[i], r, c, r, 4);
    }
    function save(name, part, shade2, filter) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
      g.setIndex(indices);
      g.computeVertexNormals();
      const normals = Array.from(g.attributes.normal.array);
      g.dispose();
      if (part) {
        const points = /* @__PURE__ */ new Map();
        for (let i = 0; i < part.xyz.length; i += 3) {
          if (filter && !filter(part.xyz, i - i % 9)) continue;
          const p = part.xyz.slice(i, i + 3), c = part.color.slice(i, i + 3), n = part.n.slice(i, i + 3);
          const signature = p + "|" + c + "|" + n;
          if (!points.has(signature)) {
            points.set(signature, xyz.length / 3);
            xyz.push(...p);
            normals.push(...n);
            rgb.push(...shade2 ? shade2(c, p) : c);
          }
          indices.push(points.get(signature));
        }
      }
      parts[name] = { xyz: new Float32Array(xyz), n: new Float32Array(normals), rgb: new Float32Array(rgb), indices };
      xyz = [];
      rgb = [];
      indices = [];
    }
    function shade(c, p) {
      const [r, g, b] = c;
      if (r > g * 5) return mul(color(cloth), r / 0.53);
      if (r > g * 1.5 && g > b * 2.2) return mul(color(trim), r / 0.82);
      if (r > 0.35 && b > 0.39 && p[1] < 0.48) return mul(color(pants), r / 0.9);
      return c;
    }
    const bullion = officer || guard || heavy || v === 0 || v === 8 ? 16040024 : 14737097;
    const braid = officer ? 16767875 : bullion, lining = heavy ? 3679270 : guard ? 9839146 : v === 0 || v === 6 ? blue : red;
    const hide = 3679522;
    function band(points, away, width, tone) {
      let prev;
      for (const [j, p] of points.entries()) {
        const dir = sub(points[Math.min(points.length - 1, j + 1)], points[Math.max(0, j - 1)]);
        const edge = unit(cross(dir, away));
        const l = vertex(add(p, edge, -width), tone, 0.62);
        vertex(add(p, away, width * 0.34), tone, 1.36);
        vertex(add(p, edge, width), tone, 0.96);
        if (prev != null) for (let i = 0; i < 2; i++) indices.push(prev + i, l + i, l + i + 1, prev + i, l + i + 1, prev + i + 1);
        prev = l;
      }
    }
    function stud(p, axis, r, tone = gold) {
      const a = unit(cross(axis, Math.abs(axis[1]) > 0.95 ? X : Y)), b = cross(axis, a);
      const top = vertex(add(p, axis, r * 0.66), tone, 1.55);
      for (let i = 0; i < 6; i++) {
        const t = i * tau / 6;
        const q = vertex(add(add(p, a, r * Math.cos(t)), b, r * Math.sin(t)), tone, 0.68 + 0.25 * Math.cos(t));
        indices.push(top, q, i === 5 ? top + 1 : q + 1);
      }
    }
    if (heavy) {
      const metal = v === 5 ? 3752536 : 6648449;
      shape([
        [0.1, 3.47, 0, 5.12, 6.42],
        [0.21, 5.12, 0, 5.82, 6.85],
        [0.33, 12, 0, 6.8, 8.03],
        [0.44, 15.6, 0, 6.83, 8.58, metal, 1.27],
        [0.3, 18.8, 0, 5.66, 8.05],
        [0.1, 20.7, 0, 4.44, 6.42]
      ], metal, 16);
      shape([[0.1, 3.39, 0, 5.31, 6.72], [0.25, 4.27, 0, 5.65, 6.96]], gold, 16);
      band([[5.96, 4, 0], [7.32, 12, 0], [7.5, 15.6, 0], [6.22, 18.8, 0], [4.83, 20.4, 0]], X, 0.42, steel);
      for (const s of [-1, 1]) {
        const strap = [
          [6.57, 14.72, 3.85 * s],
          [6.32, 16.8, 3.9 * s],
          [5.14, 18.65, 4 * s],
          [3.63, 20.48, 4.38 * s],
          [-0.2, 21.95, 4.77 * s],
          [-3.57, 20.1, 4.25 * s],
          [-4.84, 18, 4.5 * s],
          [-5.41, 14.64, 4.48 * s]
        ];
        line(strap, 1.04, hide);
        for (const [i, p] of strap.entries()) stud(add(p, i < 4 ? X : i > 4 ? mul(X, -1) : Y, 0.9), i < 4 ? X : i > 4 ? mul(X, -1) : Y, 0.89, braid);
        for (const face of [1, -1]) {
          const u = mul(X, face);
          band([[5.1 * face + 0.3, 4.38, s * 2.67], [5.57 * face + 0.41, 9, 4 * s], [5.26 * face + 0.4, 15, 5.84 * s], [4.27 * face + 0.35, 19, 5.61 * s]], u, 0.34, 11106355);
          for (let i = 0; i < 3; i++) stud([face * (5.18 + i * 0.31) + 0.33, 7 + i * 3, 3.15 * s], u, 0.4);
        }
      }
      stud([7.46, 14.3, 0], X, 1.88, 10316070);
      stud([8.14, 14.3, 0], X, 1.23, braid);
    } else {
      const seam = [[5.8, 0, 5.38, 6], [9.4, 0, 5.89, 6.91], [14, 0, 6.65, 7.91], [17.15, 0, 6.04, 8.26], [19.44, 0, 5.1, 7.72], [20.8, 0, 3.98, 6.18]];
      const front = (y, z) => {
        const i = Math.max(1, seam.findIndex((row) => row[0] >= y)), a = seam[i - 1], b = seam[i];
        const t = (y - a[0]) / (b[0] - a[0]), r = a[2] + (b[2] - a[2]) * t, w = a[3] + (b[3] - a[3]) * t;
        return [r * Math.sqrt(Math.max(0.02, 1 - z * z / (w * w))), y, z];
      };
      band(seam.map(([y, z]) => front(y, z)), X, 0.32, braid);
      for (let j = 0; j < 6; j++) {
        const y = 6.4 + j * 2.32;
        stud(front(y, 0), X, 0.62, braid);
        for (const s of [-1, 1]) {
          const end = (4.07 + j * 0.29) * s;
          const loop = [front(y, 0.44 * s), front(y - 0.29, end * 0.46), front(y - 0.15, end * 0.76), front(y + 0.43, end)];
          band(loop, X, 0.42, braid);
          const [x, h, z] = loop[3];
          stud([x, h, z], X, 0.54, gold);
          if (!guard) band([front(y + 0.45, end), front(y + 0.81, end * 0.89), front(y + 0.77, end * 0.72)], X, 0.22, braid);
        }
      }
    }
    shape([[0, 0.43, 0, 5.38, 6.81], [0, 1.07, 0, 5.56, 6.94], [0, 2.73, 0, 5.39, 6.85], [0, 3.64, 0, 5.31, 6.68]], heavy ? hide : lining, 14);
    for (const y of [0.73, 3.02]) shape([[0, y, 0, 5.57, 7], [0, y + 0.4, 0, 5.61, 7.06]], braid, 14);
    shape([[5.27, 0.57, 0, 0.63, 1.6], [5.38, 0.96, 0, 0.83, 1.95], [5.38, 3.14, 0, 0.83, 1.95], [5.27, 3.54, 0, 0.63, 1.6]], gold, 8);
    stud([6.16, 2.06, 0], X, 0.94, braid);
    if (!heavy) {
      for (const s of [-1, 1]) {
        band([[-3.83, 3.52, s * 3.74], [-4.42, 9.6, 4.1 * s], [-4.47, 14, 5 * s], [-3.47, 19, 5.32 * s]], mul(X, -1), 0.26, trim);
      }
      stud([-5.65, 11.72, 0], mul(X, -1), 1.25);
    }
    const pack = guard ? black : hide;
    for (const f of [-1, 1]) {
      line([[-4.9, 4, 3.5 * f], [-5.54, 6.17, 3.38 * f], [-5.1, 10.14, 1.17 * f]], 0.47, hide);
    }
    shape([[-5.35, 2.69, 0, 1.24, 4.31], [-5.63, 3.04, 0, 1.49, 4.48], [-5.96, 7.03, 0, 1.32, 4.4], [-5.71, 7.55, 0, 1.12, 4]], pack, 10);
    shape([[-6.72, 4.44, 0, 0.83, 4.09], [-6.74, 5.37, 0, 0.98, 4.35], [-6.63, 7.1, 0, 0.92, 4.53], [-6.21, 7.74, 0, 0.68, 4.17]], 5521459, 10);
    band([[-7.15, 5.13, -3.82], [-7.73, 4.53, 0], [-7.15, 5.13, 3.82]], mul(X, -1), 0.22, braid);
    stud([-7.64, 4.94, 0], mul(X, -1), 0.79);
    for (const s of [-1, 1]) {
      const tip = guard ? red : officer ? gold : trim;
      shape([[0.08, 19.35, s * 7.4, 3.02, 2.75], [0.08, 20.63, s * 7.4, 3.76, 3.37], [0.08, 21.54, s * 7.4, 3.25, 3.04], [0.08, 21.96, s * 6.78, 2.63, 3.09]], tip, 10);
      shape([[0.08, 20.91, s * 7.4, 3.82, 3.44], [0.08, 21.5, s * 7.4, 3.63, 3.27]], braid, 10);
      stud([0.21, 22, s * 6.6], Y, 0.9);
      const count = guard || officer ? 9 : 7;
      if (guard || officer) {
        for (const d of [0, 1.46]) {
          const path = [
            [0.2, 21.38, s * 9.97],
            [2.48, 20.51, s * 9.42],
            [3.72, 18.63, s * 8.09],
            [4.27, 16.87 - d, s * 7.19],
            [5.18, 15.98 - d, s * 5.67],
            [5.98, 16.48 - d, s * 4.04],
            [5.39, 18.06 - d, s * 3.46]
          ];
          line(path, 0.265, d ? braid : gold);
        }
      }
      for (let n = 0; n < count; n++) {
        const a = 0.17 + n * 2.8 / (count - 1), z = s * (7.33 + Math.sin(a) * 3.19), x = Math.cos(a) * 3.52;
        bar([x, 20.9, z], [x * 0.96, officer ? 16.89 : guard ? 17.79 : 18.66, z * 1.02], 0.5, n % 2 ? braid : guard ? red : gold, 0.41, 4);
      }
    }
    save("body", base.coat, shade, (p, i) => {
      const y = Math.max(p[i + 1], p[i + 4], p[i + 7]);
      if (y < -3.25) return false;
      if (y < 3.6 || y > 21.3) return true;
      const [r, g, b] = base.coat.color.subarray(i, i + 3);
      if (r > g * 5) return true;
      if (!heavy && p[i] < 0 && b > r * 0.42) return true;
      return false;
    });
    for (const [y, r] of [[7.1, 3.39], [8.04, 3.47]]) {
      shape([[0.12, y, 0, r, r], [0.12, y + 0.51, 0, r + 0.06, r + 0.04]], braid, 10);
    }
    save("arm", base.sleeve, shade);
    shape([[0, 1.23, 0, 2.39, 2.42], [0, 3.34, 0, 2.51, 2.56], [0, 4.56, 0, 2.52, 2.62]], lining, 9);
    for (const y of [1.28, 4.37]) shape([[0, y, 0, 2.59, 2.66], [0, y + 0.49, 0, 2.62, 2.67]], braid, 9);
    for (const s of [-1, 1]) {
      band([[1.88, 4.52, s * 1.92], [0, 7.19, s * 2.9], [-1.88, 4.52, s * 1.92]], mul(Z, s), 0.35, braid);
      stud([0, 3.02, 2.59 * s], mul(Z, s), 0.63);
    }
    save("cuff", base.cuff, shade);
    save("hand", base.hand, ([r]) => mul(color(white), r / 0.84));
    save("thigh", base.thigh, ([r]) => mul(color(pants), r / 0.87));
    shape([[-0.03, 14.86, 0, 3.26, 3.1], [-0.02, 15.63, 0, 3.29, 3.13]], heavy ? hide : braid, 10);
    shape([[-0.09, 4.51, 0, 2.33, 2.24], [-0.03, 5.27, 0, 2.36, 2.24]], hide, 9);
    for (const s of [-1, 1]) {
      stud([0, 4.86, s * 2.19], mul(Z, s), 0.56);
      if (!heavy) band([[1.55, 10.52, 2.15 * s], [1.14, 12.2, 2.53 * s], [1.07, 14.96, 2.88 * s]], mul(Z, s), 0.23, gold);
    }
    save("calf", base.boot, (c, p) => p[1] > 15.2 && c[0] > 0.29 ? mul(color(pants), c[0] / 0.9) : c);
    bar([-1, 2, 0], [-4.45, 1.52, 0], 0.42, gold, 0.29);
    bar([-4.36, 1.54, -0.28], [-4.36, 1.54, 0.28], 0.51, gold);
    save("boot", base.foot);
    line([[4.48, 4.31, 0], [4.48, 2.9, 2.84], [4.48, -0.31, 2.84], [4.48, -0.31, -2.84], [4.48, 2.9, -2.84], [4.48, 4.31, 0]], 0.29, steel);
    save("iron");
    bar([0, 0, 0], [0, 1, 0], 0.43, 4402727, 0.43, 4);
    save("stirrup");
    if (heavy && !lancer) {
      shape([[0, 0, 0, 1.34, 0.77], [0, 18, 0, 1.19, 0.68], [0, 26.7, 0, 0.93, 0.56]], 6583681, 8);
      for (const y of [0, 4, 11, 25.8]) {
        const r = 1.46 - y * 0.013;
        shape([[0, y, 0, r, 0.89], [0, y + (y > 25 ? 1.2 : 0.81), 0, r, 0.89]], gold, 8);
        if (y === 4 || y === 11) bar([-1.29, y + 0.39, 0], [-1.85, y + 0.39, 0], 0.39, gold);
      }
      save("sheath");
    } else save("sheath", base.sheath);
    const helmet = heavy || !guard && v === 7 || v === 8 && guard;
    const bicorne = guard && v === 0 || !guard && !heavy && v === 5;
    const hat = GloryUniform.mannequin(T, bicorne ? 4 : guard ? [4, 3, 2, 3, 6, 5, 2, 1, 2][v] : v, false).head;
    if (bicorne) {
      for (const s of [-1, 1]) {
        bar([2.5, 10.2, 3.3 * s], [2.5, 10.2, 4.8 * s], 1.23, gold, 0.94, 8);
        bar([2.5, 10.2, 4.8 * s], [2.5, 10.2, 5.1 * s], 0.74, red, 0.69, 8);
      }
      bar([3.42, 10.1, 0], [6.3, 14.25, 0], 0.42, black, 0.94);
      bar([6.3, 14.22, 0], [6.82, 15.98, 0], 1.19, red, 0.85);
    }
    if (helmet) {
      const cap = v === 8 ? 8293523 : v === 7 || v === 5 ? 11764029 : 4739683;
      shape([
        [0.2, 6.4, 0, 4.45, 4.13],
        [0.2, 7.2, 0, 4.74, 4.37],
        [0.2, 9.34, 0, 4.27, 4.02, cap, 1.43],
        [0, 10.98, 0, 2.31, 2.56],
        [0, 11.23, 0, 1, 1]
      ], cap, 14);
      shape([[1.18, 6.18, 0, 4.8, 4.06], [1.42, 6.65, 0, 4.71, 4.12], [0.34, 7.1, 0, 4.26, 4.1]], black, 12);
      shape([[0.1, 7.06, 0, 4.79, 4.42], [0.16, 7.65, 0, 4.72, 4.46]], gold, 14);
      for (const s of [-1, 1]) {
        bar([0.07, 7.18, s * 3.71], [0.07, 7.18, s * 4.72], 0.91, gold, 0.66);
        line([[0.19, 7.24, s * 4.1], [2.91, 2.36, s * 2.68], [2.83, 0.98, s * 1.52], [2.77, 0.81, 0]], 0.27, gold);
      }
      if (v === 8) shape([[0, 10.22, 0, 3, 3], [0, 14.2, 0, 0.18, 0.18]], steel);
      else {
        const plume = v === 5 || v === 4 ? red : v === 2 ? 2446379 : 2761254;
        shape([[-0.14, 9.25, 0, 4.1, 0.78], [-0.33, 12.4, 0, 4.97, 1.14], [-0.82, 13.1, 0, 3.84, 0.94]], gold);
        for (let j = 0; j < 8; j++) {
          const x = 3.93 - j * 1.18, dx = (x - 1.5) * 0.48;
          bar([x, 11.54, 0], [x + dx, 15.5 - 0.12 * dx * dx, 0], 1.06, plume, 1.33, 7);
        }
        if (v === 5 || v === 7) for (let j = -1; j <= 1; j++) {
          bar([-4.1, 12, j], [-6.41, 6.31, j * 0.74], 1.11, black, 1.32);
          bar([-6.41, 6.31, j * 0.74], [-7.86, -0.95, j * 0.94], 1.27, black, 0.49);
        }
      }
      bar([4.13, 8.49, 0], [4.98, 8.49, 0], 1.18, gold, 0.86, 9);
    }
    if (guard && v === 5) {
      bar([2.15, 14, 0], [-1, 19, 0], 1.14, black, 1.29);
      bar([-1, 19, 0], [-4.5, 20, 0], 1.26, black, 1.11);
      bar([-4.5, 20, 0], [-5.86, 20, 0], 1.11, red, 1.32);
    }
    if (bicorne) {
      for (const s of [-1, 1]) {
        const edge = [];
        for (let j = 0; j <= 14; j++) {
          const a = j * Math.PI / 14;
          edge.push([5.86 * Math.cos(a) - 0.59, 7.41 + 0.46 * Math.cos(a) + 6.98 * Math.sin(a) ** 0.82, s * 4.68 * Math.sin(a)]);
        }
        band(edge, mul(Z, s), 0.33, braid);
        for (const t of [-1, 1]) band([[2.42, 10.59, 4.38 * s], [2.52 + 0.39 * t, 8.81, 4.14 * s], [2.56 + 0.69 * t, 7.42, 3.83 * s]], mul(Z, s), 0.25, braid);
        stud([2.52, 10.2, 5.1 * s], mul(Z, s), 0.43, white);
        line([[-4.32, 7.81, 2.91 * s], [-2.38, 6.92, 4.08 * s], [0.06, 6.88, 4.53 * s], [3.37, 7.91, 3.32 * s]], 0.22, gold);
      }
    } else if (helmet) {
      for (const s of [-1, 1]) {
        const side = mul(Z, s);
        band([
          [-4.28, 7.5, 1.78 * s],
          [-2.65, 9.27, 3.39 * s],
          [0.21, 10.18, 3.58 * s],
          [3.11, 9.29, 3.07 * s],
          [4.52, 7.37, 1.68 * s]
        ], side, 0.37, braid);
        for (const x of [-2.58, 0, 2.58]) stud([x, 8.34, (4.35 - Math.abs(x) * 0.26) * s], side, 0.48);
        if (v !== 8) {
          band([[-4.72, 11.82, s * 1.1], [-2.96, 11.49, s * 1.23], [-0.06, 11.28, s * 1.28], [3.44, 11.69, s * 1.19]], side, 0.38, hide);
          for (let j = -2; j < 3; j++) stud([j * 1.39, 11.82, 1.2 * s], side, 0.42, braid);
        }
      }
      if (v !== 8) {
        const crest = v === 5 || v === 4 ? 14694464 : v === 2 ? 4220741 : 4535351;
        for (let j = 0; j < 9; j++) {
          const x = 3.79 - j * 1.06, dx = (x - 1.5) * 0.48;
          const y = 15.5 - 0.12 * dx * dx + j % 3 * 0.43;
          bar([x + dx * 0.62, 13.2, 0], [x + dx - 0.65, y + 0.65, 0], 1.03, crest, 1.2, 5);
          bar([x + dx - 0.65, y + 0.52, 0], [x + dx - 1.88, y + 1.41, 0], 1.19, crest, 0.36, 5);
        }
      }
    } else if (v !== 8) {
      const id = guard ? [4, 3, 2, 3, 6, 5, 2, 1, 2][v] : v;
      const high = id === 3 ? 16.6 : id === 6 ? 11.35 : 14.38;
      const w = id === 3 || id === 5 ? 4.83 : id === 6 ? 4.98 : 4.34;
      const braidTone = guard && v === 5 ? 15746358 : braid;
      for (const s of [-1, 1]) {
        const side = mul(Z, s);
        const tab = [[-3.24, high - 0.74, w * 0.8 * s], [-2.2, high * 0.47 + 3.84, 4.12 * s], [-0.06, 8.62, 4.41 * s], [2.23, 9.18, 3.96 * s], [3.87, 10.91, 2.65 * s]];
        band(tab, side, 0.36, braidTone);
        band(tab.map(([x, y, z]) => [x, y + 0.95, z]), side, 0.18, braidTone);
        stud([0.1, 8.48, 4.21 * s], side, 0.78);
        if (id !== 3) line([[0.15, 7.54, 4.15 * s], [1.27, 5.29, 3.85 * s], [2.83, 2.52, 3.44 * s], [3.25, 1.12, 1.84 * s], [3.21, 0.84, 0]], 0.29, hide);
      }
      if (id !== 6) shape([[-0.38, high - 0.59, 0, w + 0.07, w * 0.93 + 0.2], [-0.38, high - 0.18, 0, w + 0.11, w * 0.93 + 0.34]], braidTone, 14);
    }
    function dressHat(c, p) {
      if (guard && v === 4 && p[1] > 7.13) return mul(color(3757719), 1 + c[0] * 0.22);
      if (guard && (v === 3 || v === 6) && p[1] > (v === 3 ? 16.74 : 14.62)) return mul(color(white), 0.7 + c[0] * 0.68);
      if (v === 0 && !guard && p[1] > 14.2 && c[0] > c[1] * 2) return mul(color(2392132), c[0] * 1.25);
      return c;
    }
    save("head", hat, dressHat, helmet ? (p, i) => Math.min(p[i + 1], p[i + 4], p[i + 7]) < 6.2 : null);
    if (lancer) {
      bar([-87, 0, 0], [161, 0, 0], 1.63, 5585202, 1.33, 8);
      bar([-88, 0, 0], [-78, 0, 0], 1.92, steel, 1.87);
      bar([155, 0, 0], [167, 0, 0], 1.64, steel, 1.48);
      bar([167, 0, 0], [172, 0, 0], 1.35, steel, 3.74, 4);
      bar([172, 0, 0], [188, 0, 0], 3.74, steel, 0.12, 4);
      for (const s of [-1, 1]) bar([7 * s, 0, 0], [9 * s, 0, 0], 1.87, gold);
    } else if (guard) {
      bar([-34, -4, 0], [7, -1, 0], 4.42, 8405802, 2.53, 8);
      bar([-36, -4, 0], [-34, -4, 0], 4.68, gold, 4.66, 8);
      bar([6, -1, 0], [66, -1, 0], 2.61, 7749158, 1.91);
      bar([-7, 1.75, 0], [83, 1.75, 0], 1.98, 6910842, 1.57, 9);
      for (const x of [9, 43, 64]) bar([x, 0.31, 0], [x + 2, 0.31, 0], 3.44, gold, 3.46, 8);
      bar([-4, 1, 2], [1, 5, 2], 1.34, black);
      bar([2, 1.2, 2], [10, 1.2, 2], 1.34, gold);
      bar([81, 1.75, 0], [83, 1.75, 0], 1.76, steel);
      bar([83, 1.75, 0], [83.1, 1.75, 0], 1.28, black);
      save("weapon");
    }
    if (!lancer) {
      bar([-8, 0, 0], [7, 0, 0], 1.84, black);
      for (const x of [-8, 6]) bar([x, 0, 0], [x + 1.73, 0, 0], 2.51, gold);
      line([[-7, 0, 0], [-7, -5, 0], [-4, -8, 0], [5, -8, 0], [7, -6, 0], [7, 5, 0]], 1.22, gold);
      if (heavy) {
        bar([7, 0, 0], [8.6, 0, 0], 5.7, gold, 4.7, 10);
        for (const s of [-1, 1]) {
          line([[-6, -6, 0], [-3, -6, 4.2 * s], [4, -5, 5.1 * s], [7, -1, 4.6 * s]], 0.9, gold);
          stud([4, -5, 5 * s], mul(Z, s), 1.18, 16767875);
        }
      }
      const bend = heavy ? 0 : guard ? 8 : v === 8 ? 21 : 16;
      const profile = [
        [-1, 0, 1.59],
        [-0.66, -0.82, 0.97],
        [0, -0.62, 0.48],
        [0.66, -1, 1.17],
        [1, 0, 1.5],
        [0.66, 1, 1.17],
        [0, 0.62, 0.48],
        [-0.66, 0.82, 0.97]
      ];
      const n = profile.length;
      let last;
      for (const t of [0, 0.16, 0.32, 0.48, 0.64, 0.76, 0.85, 0.92, 0.968, 1]) {
        const x = 8 + (heavy ? 96 : 86) * t, y = bend * t * t * (0.5 + 0.5 * t);
        const w = (heavy ? 2.55 - 0.68 * t : 2.28 + 0.52 * t) * (t < 0.85 ? 1 : Math.max(0.015, (1 - t) / 0.15));
        const first = xyz.length / 3;
        for (const [h, d, tone] of profile) vertex([x, y + w * h, w * d * 0.36], steel, tone);
        if (last != null) for (let j = 0; j < n; j++) {
          const k = (j + 1) % n;
          indices.push(last + j, last + k, first + k, last + j, first + k, first + j);
        }
        last = first;
      }
    }
    save(guard ? "sabre" : "weapon");
    if (!guard && officer) {
      bar([-6, -9, 0], [2, 3, 0], 3.7, 6636333, 3.1);
      bar([-7, -10, 0], [-6, -8, 0], 3.95, gold);
      bar([0, 3, 0], [28, 3, 0], 3, 8734506, 2);
      bar([-2, 5.4, 0], [35, 5.4, 0], 2.2, 8885663, 1.85, 8);
      bar([25, 4, 0], [27, 4, 0], 3.36, gold);
      bar([1, 5, 2], [4, 10, 2], 1.35, black);
      line([[3, 3, 0], [5, -2, 0], [10, -2, 0], [11, 3, 0]], 0.95, gold);
      save("pistol");
    }
    cache.set(key, parts);
    return parts;
  }
  function build(T, style) {
    var _a;
    const kind = style.kind === "guards_cavalry" ? 2 : style.kind === "heavy_cavalry" ? 1 : 0;
    const lancer = kind === 1 && style.country === "pol";
    const parts = kit(T, kind, (_a = style.variant) != null ? _a : 0, !!style.officer, lancer), rgb = [], indices = [], zones = {};
    for (const [name, part] of Object.entries(parts)) {
      if (style.standard && (name === "weapon" || name === "sabre")) continue;
      const twice = ["arm", "cuff", "hand", "thigh", "calf", "boot", "iron", "stirrup"].includes(name);
      for (const slot of twice ? [-1, 1] : [0]) {
        const start = rgb.length;
        zones[slot + name] = { part, start };
        for (const i of part.indices) indices.push(i + start / 3);
        rgb.push(...part.rgb);
      }
    }
    const g = new T.BufferGeometry(), attr = () => new T.BufferAttribute(new Float32Array(rgb.length), 3).setUsage(T.DynamicDrawUsage);
    g.setIndex(indices);
    g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    g.setAttribute("position", attr());
    g.setAttribute("normal", attr());
    g.boundingSphere = new T.Sphere(new T.Vector3(0, 28, 0), 270);
    const body = new T.Mesh(g, new T.MeshPhongMaterial({ vertexColors: true, side: T.DoubleSide, shininess: 17, specular: 2629920 }));
    body.castShadow = body.receiveShadow = true;
    body.name = "cavalryman";
    const group = new T.Group();
    group.add(body);
    group.userData = { kind, lancer, zones, hand: new T.Vector3(), muzzle: kind === 2 || style.officer ? new T.Vector3() : void 0 };
    if (kind === 2 && !style.standard) group.userData.makeGrenade = () => grenade(T, group);
    if (style.standard) {
      group.add(style.standard);
      group.userData.standard = style.standard;
    }
    pose(group, {});
    return group;
  }
  function spill(group, loss, verts, weapon, grip, tip, yaw) {
    const { back, side, t, release: release2, cast, kind, seed, skidX, skidZ, air, floor } = loss;
    const blast = kind === "shell", cut = kind === "blade", weak = kind === "attrition";
    const elapsed = Math.max(0, t - release2);
    const duration = weak ? 0.344 : blast ? 0.489 : 0.408;
    const u = Math.min(1, elapsed / duration);
    const settle = Math.min(1, Math.max(0, (elapsed - duration) / 0.094));
    const bounce = Math.sin(Math.PI * settle) * (blast ? 9 : 4);
    const anchor = group.position;
    const surf = anchor.y + air;
    const takeoff = blast ? 44 : weak ? 0 : cut ? 14 : 23;
    const x = anchor.x + skidX - back * ((cut ? 58 : weak ? 9 : 30) + 18 * (seed - 0.5)) * cast;
    const z = skidZ + (anchor.z * (1 - cast) + side * (76 + seed * 5) * Math.sin(cast * Math.PI / 2));
    const roll = group.rotation.z * (1 - cast) + back * ((Math.PI / 2 - 0.012 - 0.05 * seed) * cast + 0.015 * bounce);
    const cs = Math.cos(roll), sn = Math.sin(roll);
    let bottom = Infinity;
    for (let j = 0; j < weapon; j += 3) bottom = Math.min(bottom, sn * verts[j] + cs * verts[j + 1]);
    const y = Math.max(
      floor(x, z) * cast - bottom + bounce,
      surf + 4 * takeoff * u * (1 - u) - 181 * u * u
    );
    const handHeight = sn * grip[0] + cs * grip[1] + y;
    const handX = cs * grip[0] - sn * grip[1] + x;
    group.position.set(x, y, z);
    group.rotation.z = roll;
    const q = Math.min(1, elapsed / (duration * 0.84));
    const progress = q * q * (3 - 2 * q), end = back < 0 ? -Math.PI : 0;
    const phi = tip + roll + progress * (end - tip - roll) + 0.65 * Math.sin(Math.PI * q);
    const azimuth = 0.16 * side * Math.sin(Math.PI * q) + yaw * (1 - progress) + 0.28 * (seed - 0.5) * progress;
    const axis = unit([Math.cos(phi), Math.sin(phi), azimuth]);
    const up = unit(cross(Z, axis)), normal = cross(axis, up);
    const ax = handX + (x + 23 + seed * 12 - handX) * progress;
    const az = z + grip[2] + (side * 38 - grip[2]) * progress;
    const rebound = 6 * Math.sin(Math.PI * Math.min(1, Math.max(0, (elapsed - duration * 0.84) / 0.115)));
    const ground = floor(ax, az) + rebound;
    const v = handHeight + (ground - handHeight) * q * q + 58 * q * (1 - q);
    const inverse = (b) => [cs * b[0] + sn * b[1], cs * b[1] - sn * b[0], b[2]];
    return { grip: inverse([ax - x, v - y, az - z]), axis: inverse(axis), up: inverse(up), normal: inverse(normal), ground };
  }
  const release = [50, 97, 37], palm = [3.2, 6.9, 2.3];
  function grenade(T, group) {
    const part = GloryInfantryArms.get(T, 3, 0).grenade, geometry = new T.BufferGeometry();
    for (const [name, a] of [["position", part.xyz], ["normal", part.n], ["color", part.color]])
      geometry.setAttribute(name, new T.BufferAttribute(a, 3));
    const shell = new T.Mesh(geometry, new T.MeshPhongMaterial({ vertexColors: true, shininess: 22, side: T.DoubleSide }));
    shell.name = "mounted-grenade";
    const coal = new T.Mesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial({ color: 16755772 }));
    coal.position.set(0.87, 4.47, 0);
    shell.add(coal);
    group.add(shell);
    return shell;
  }
  function castBall(group, grip, toss) {
    var _a;
    const data = group.userData, t = toss == null ? void 0 : toss.elapsed;
    if (!toss || t < -0.49 || t >= toss.flight) {
      if (data.shell) data.shell.visible = false;
      return;
    }
    const shell = (_a = data.shell) != null ? _a : data.shell = data.makeGrenade(), u = Math.max(0, t / toss.flight);
    shell.visible = true;
    shell.rotation.z = -0.21 - 6.9 * u;
    shell.children[0].scale.setScalar(0.87 + 0.32 * Math.sin(84 * t));
    shell.scale.setScalar(3.25 * (1 + 0.26 * Math.sin(Math.PI * u)));
    if (t < 0) {
      shell.position.set(...add(grip, palm));
      return;
    }
    const point = group.localToWorld(shell.position.set(...add(release, palm)));
    const lift = 12 + 9 * (toss.flight - 0.665) / 0.195;
    point.lerp(toss.goal, u);
    point.y += 4 * u * (1 - u) * lift;
    group.worldToLocal(point);
  }
  function pose(group, p) {
    var _a, _b, _c, _d, _e;
    const { phase = 0, speed = 0, ready = 0, strike: shot = 0, rear = 0, fall = 0, time = 0, reload = 0, sabre } = p;
    const { reach = 0, draw = 0 } = sabre || {};
    const { zones, hand, muzzle, kind, lancer, standard } = group.userData;
    const chasing = Number.isFinite(p.chase) && !standard && !p.loss && !p.toss && (kind !== 2 || draw >= 0.999);
    const beat = chasing ? p.chase : 0;
    const strike = chasing ? Math.max(0, Math.min(1, 0.5 + beat / (beat < 0 ? 1.16 : 0.96))) : kind === 2 ? (sabre == null ? void 0 : sabre.strike) || 0 : shot;
    const guard = kind === 2, heavy = kind === 1, att = group.children[0].geometry.attributes;
    const verts = att.position.array, norms = att.normal.array;
    const scale = 2.48, loss = p.loss, cast = (loss == null ? void 0 : loss.cast) || 0;
    function place(name, pos, u, v, w, k = scale, slot = 0) {
      const { part, start } = zones[slot + name], { xyz, n } = part;
      let offset = start;
      for (let i = 0; i < xyz.length; i += 3) {
        const a2 = xyz[i] * k, b = xyz[i + 1] * k, c = xyz[i + 2] * k;
        const d = n[i], e = n[i + 1], f = n[i + 2];
        for (let j = 0; j < 3; j++) {
          verts[offset] = pos[j] + u[j] * a2 + v[j] * b + w[j] * c;
          norms[offset++] = u[j] * d + v[j] * e + w[j] * f;
        }
      }
    }
    function between(name, a2, b, h, side2 = 0, normal = Z) {
      const dir = sub(b, a2), v = unit(dir), u = unit(cross(v, normal));
      place(name, a2, u, mul(dir, 1 / (h * scale)), cross(u, v), scale, side2);
    }
    const ease = (a2, b, x) => {
      const t2 = Math.min(1, Math.max(0, (x - a2) / (b - a2)));
      return t2 * t2 * (3 - 2 * t2);
    };
    const cut = chasing ? ease(-0.29, -0.06, beat) * (1 - ease(0.03, 0.3, beat)) : 0;
    const toss = guard && !standard && !loss ? p.toss : null, t = toss == null ? void 0 : toss.elapsed;
    const sling = (_c = (_a = p.dismount) == null ? void 0 : _a.sling) != null ? _c : toss ? ease(-0.95, -0.645, t) * (1 - ease(0.51, 0.81, t)) : (_b = sabre == null ? void 0 : sabre.sling) != null ? _b : 0;
    const cock = toss ? ease(-0.55, -0.235, t) * (1 - ease(-0.185, -0.015, t)) : 0;
    const driveArm = toss ? ease(-0.184, 0.024, t) * (1 - ease(0.131, 0.431, t)) : 0;
    const { brace = (_d = p.brace) != null ? _d : 0, check = 0, kick = 0 } = p.attack || {};
    const { salute = 0, lift = 0, drive = 0 } = p;
    const wind = ease(0.012, 0.265, strike) * (1 - ease(0.34, 0.485, strike));
    const hit = ease(0.32, 0.512, strike) * (1 - ease(0.58, 0.94, strike));
    const follow = ease(0.486, 0.68, strike) * (1 - ease(0.71, 0.993, strike));
    const sweep = ease(0.342, 0.619, strike);
    const firing = ease(0.025, 0.335, shot) * (1 - ease(0.65, 1, shot));
    const load = ease(0.01, 0.28, reload) * (1 - ease(0.73, 0.99, reload));
    const ram = ease(0.24, 0.51, reload) * (1 - ease(0.56, 0.85, reload));
    const pistol = zones["0pistol"] && !loss && p.sidearm;
    const recoil = guard ? Math.max(kick, ease(0.5, 0.573, shot) * (1 - ease(0.573, 0.91, shot))) : pistol ? kick : 0;
    const step = speed * Math.sin(phase - 0.38), rise = lift - 0.4 * speed;
    const across = reach * (1 - draw);
    const free = 1 - Math.max(guard ? Math.max(firing, load, across) : 0, wind, hit, follow);
    const carry = free * speed;
    const shooting = guard ? 0.17 * firing - 0.215 * recoil + 0.18 * across : pistol ? 0.18 * pistol.aim - 0.26 * recoil : 0;
    const charge = 0.39 * driveArm - 0.22 * cock + shooting + (heavy ? 0.61 : 0.5) * hit * (lancer ? 1 - cut : 1) - 0.17 * wind + 0.13 * follow;
    const seat = 0.24 * speed + 0.105 * drive + 0.07 * rise;
    const duck = p.duck || 0;
    const tilt = (1 - cast) * (0.017 + 0.88 * duck + seat * (0.18 + 0.82 * free) + charge + 0.28 * rear + 0.24 * load + 0.15 * ram + 0.89 * fall + 0.08 * brace - 0.085 * salute) + 0.055 * cast;
    const twist = (guard ? 0.55 * firing + 0.34 * load - 0.54 * across + 0.5 * wind - 0.58 * hit - 0.2 * follow : heavy ? 0.38 * wind - 0.46 * hit + 0.12 * follow : 0.55 * wind - 0.59 * hit - 0.23 * follow) + (guard ? -0.24 : heavy ? 0.23 : 0.36) * salute + 0.083 * step * free + 0.67 * cock - 0.61 * driveArm;
    const lean = (guard ? 0.074 * firing - 0.14 * across + 0.17 * follow + 0.105 * hit : heavy ? 0.145 * hit : 0.2 * follow + 0.092 * hit) + 0.06 * salute + (lancer ? 0.08 : 0.25) * cut;
    const up = unit([Math.sin(tilt), Math.cos(tilt), (0.04 * rise + lean) * (1 - cast) + 0.63 * fall]);
    const face = unit(cross(up, [-Math.sin(twist), 0, Math.cos(twist)])), side = cross(face, up);
    const pelvis = [-3.2 * brace - 2 * recoil + 3.8 * hit + 1.9 * step, 9.9 + 3.6 * rise + 4.2 * hit - 2.3 * check, 0], neck = add(pelvis, up, 21.74 * scale);
    place("body", pelvis, face, up, side);
    const a = 0.04 + 0.83 * duck + 0.024 * Math.sin(time * 1.7) + 0.035 * speed - 0.055 * drive + 0.12 * hit + 0.18 * rear + 0.34 * load + 0.27 * ram - 0.1 * recoil + 0.72 * fall - 0.065 * salute + 0.32 * cut;
    const glance = (guard ? 0.23 * firing - 0.29 * across + 0.12 * wind + 0.13 * hit - 0.21 * follow : 0.15 * wind + 0.13 * hit - 0.21 * follow) + 0.17 * salute;
    const turn = glance + 0.41 * cut + ((loss == null ? void 0 : loss.side) || 0) * cast * 1.16;
    const eye = [Math.cos(a) * Math.cos(turn), -Math.sin(a), Math.sin(turn) * Math.cos(a)];
    const crown = unit(cross(Z, eye));
    place("head", neck, eye, crown, cross(eye, crown), 2.56);
    if (p.riderHead) p.riderHead.set(...add(neck, crown, 14));
    for (const s of [-1, 1]) {
      const hip = add(pelvis, [0, 0, 8.3 * s]);
      const knee = [21.7 + 1.65 * step, -22.6 + 2.7 * rise, 32.5 * s];
      const ankle = [6.71 + 3.3 * step - 7 * carry - 9.8 * hit + 5 * brace + 4 * rear, -63.4 + 3.3 * rise + 2 * speed, 35.2 * s];
      if (cast) {
        const near = s === loss.side;
        const fold = 4 * Math.sin(cast * Math.PI);
        knee[0] += (loss.back * (near ? 21 : 7) - knee[0]) * cast;
        knee[1] += (-29 - knee[1]) * cast;
        knee[2] += (s * (near ? 21 : 10) - knee[2]) * cast;
        ankle[0] += (loss.back * (near ? 4 : -1) - ankle[0]) * cast;
        ankle[1] += (-75 + fold * 3 - ankle[1]) * cast;
        ankle[2] += (s * (near ? 28 : 19) - ankle[2]) * cast;
      }
      if (p.dismount) p.dismount.leg(s, hip, knee, ankle);
      const foot = add(ankle, Y, -7.44);
      const toe = unit([1, 0.135 + 0.056 * step, s * 0.13]), lateral = unit(cross(toe, Y));
      between("thigh", knee, hip, 17.58, s);
      between("calf", ankle, knee, 17.5, s);
      place("boot", foot, toe, cross(lateral, toe), lateral, scale, s);
      const stirrup = add(add(foot, toe, 10.9), Y, 10.6);
      if (p.dismount) p.dismount.strap(s, stirrup, between, place);
      else {
        between("stirrup", stirrup, mix([10, -2, 29 * s], stirrup, ease(0, 0.26, cast)), 1, s);
        place("iron", foot, toe, cross(lateral, toe), lateral, scale, s);
      }
    }
    const straight = heavy && !lancer;
    const belt = add(pelvis, side, straight ? -23 : -19);
    const chape = mix([straight ? -86 : -61, -28 - 5 * step + 8 * speed + 14 * hit - 10 * rear, straight ? -43 : -33], [0, -55, -22], cast);
    between("sheath", belt, chape, 27);
    const present = ease(0.33, 0.9, ready);
    const gather = brace * (p.attack ? 0 : 1);
    let grip, tip, yaw, carbine, hilt;
    if (standard) {
      grip = [31 + 6 * speed, 43 + 13 * ready + 3 * rise, 45 + 2 * speed];
      tip = Math.PI / 2 + 0.035 + 0.115 * speed + 0.019 * step - 0.04 * ready;
      yaw = 0.048 + 0.012 * Math.sin(time * 2.15);
    } else if (lancer) {
      const draw2 = ease(0.03, 0.25, strike) * (1 - ease(0.314, 0.506, strike));
      const thrust = ease(0.33, 0.504, strike) * (1 - ease(0.612, 0.93, strike));
      grip = mix([29, 30, 37], [23, 64, 36], ready);
      grip = mix(grip, [20 + 16 * present, 60, 40], salute);
      grip = mix(grip, [31, 51, 37], carry);
      grip = mix(grip, [-17, 77, 39], draw2);
      grip = mix(grip, [84, 39, 40], thrust);
      grip = add(grip, [-7, -7, 3], follow);
      tip = -0.49 * (1 - ready) + 0.48 * draw2 - 0.094 * thrust + 0.19 * follow;
      tip += -0.11 * gather + salute * (1.15 - 0.63 * present) + carry * (0.49 * (1 - ready) + 0.31 - 0.078 * step);
      yaw = 0.025 + 0.066 * draw2 + 0.018 * follow + 0.04 * salute;
    } else if (heavy) {
      grip = mix([29, 36, 32], [48, 56, 36], ready);
      grip = mix(grip, [42, 60, 35], carry);
      grip = mix(grip, [17 + 37 * present, 96 - 19 * present, 34], salute);
      grip = mix(grip, [15, 68, 40], wind);
      grip = mix(grip, [102, 51, 36], hit);
      grip = add(grip, [-10, -9, 15], follow);
      tip = 1.38 - 0.87 * ready - 0.15 * gather;
      tip += (0.31 - 0.055 * step - tip) * carry;
      tip += (1.52 - 0.97 * present - tip) * salute;
      tip += (0.24 - tip) * wind;
      tip += (-0.075 - tip) * hit - 0.062 * follow;
      yaw = 0.035 + 0.055 * wind + 0.21 * follow;
    } else if (guard) {
      grip = mix([12, 27, 30], [31, 32, 30], ready);
      grip = mix(grip, [38 + 10 * present, 65, 33], salute);
      grip = mix(grip, [39, 41, 34], carry);
      grip = mix(grip, [36 - 9.4 * recoil, 62.8 + 1.8 * recoil, 25.8], firing);
      grip = mix(grip, [19 + 9.3 * ram, 36 - 8.4 * ram, 35], load);
      const shoulder = 2.31 * (1 - ready) + 0.63 * ready;
      tip = shoulder + (0.19 * recoil - 0.644) * firing + 0.69 * load - 0.39 * ram;
      tip += salute * (0.93 - 0.56 * present - shoulder) + carry * (0.94 - 0.12 * step - shoulder);
      yaw = -0.05 * firing + 0.08 * load;
      if (((_e = p.dismount) == null ? void 0 : _e.goal) && firing) {
        const [x, y, z] = sub(sub(p.dismount.goal, p.dismount.offset), grip);
        const aim = Math.min(1, firing);
        tip += (Math.atan2(y - 1.75, Math.max(1, x)) + 0.19 * recoil - tip) * aim;
        yaw += (z / Math.max(1, Math.hypot(x, y - 1.75)) - yaw) * aim;
      }
      const stowed = add(pelvis, [-12, 9 + 1.3 * step, 37]);
      grip = mix(grip, stowed, sling);
      grip[2] += 9 * Math.sin(Math.PI * sling);
      tip += (2.15 + 0.06 * step - tip) * sling;
      yaw += (0.04 - yaw) * sling;
      carbine = { grip, tip, yaw };
      hilt = add(belt, unit(sub(belt, chape)), 10);
    }
    if (!standard && !heavy && (!guard || reach > 0)) {
      const handoff = grip;
      const raise = ease(0, 0.268, strike);
      const recover = ease(0.69, 0.998, strike);
      const extension = ease(0.328, 0.51, strike);
      const lower = ease(0.49, 0.695, strike);
      let rest = mix([32, 31, 31], [57, 56, 32], ready);
      rest = mix(rest, [9 + 41 * present, 100 - 8 * present, 38], salute);
      rest = mix(rest, [47, 57, 39], carry);
      grip = mix(rest, [-14, 96, 39], raise);
      grip = mix(grip, [85, 57, 42], extension);
      grip = mix(grip, [31, 8, 49], lower);
      grip = mix(grip, rest, recover);
      tip = 0.79 * (1 - ready) + 2.69 * raise - 4.48 * sweep + 1.79 * recover;
      tip += salute * (1.81 - 1.48 * present) - 0.26 * gather + carry * (0.75 - 0.135 * step - 0.79 * (1 - ready));
      yaw = 0.034 + 0.092 * wind + 0.16 * hit + 0.46 * follow + 0.084 * salute;
      if (guard) {
        const clear = Math.sin(Math.PI * draw);
        const carryTip = 1.31 - 0.3 * speed + 0.08 * step;
        grip = mix(hilt, grip, draw);
        grip[0] += 19 * clear;
        grip[1] += 16 * clear;
        grip = mix(handoff, grip, reach);
        grip[2] += 5 * Math.sin(Math.PI * reach);
        tip = (Math.atan2(chape[1] - belt[1], chape[0] - belt[0]) + tau) * (1 - draw) + (carryTip * (1 - raise + recover) + 2.67 * raise - 4.46 * sweep + 1.79 * recover) * draw;
        yaw = -0.18 + (yaw + 0.18) * draw;
      }
    }
    if (toss) {
      const pick = ease(-0.68, -0.5, t) * (1 - ease(0.26, 0.55, t));
      const snap = ease(-0.244, 0.105, t), over = [-4, 131, 36];
      const back = mix([6, 9, 40], [-59, 86, 44], ease(-0.51, -0.224, t));
      const apex = ease(-0.224, 0, t);
      const swing = mix(mix(back, over, apex), mix(over, release, apex), apex);
      grip = mix(grip, mix(swing, [75, 34, 27], ease(0, 0.153, t)), pick);
      tip += (-0.41 + 2.38 * (1 - snap) - tip) * pick;
    }
    const signal = standard || loss || toss ? 0 : (p.signal || 0) * (guard ? draw : 1);
    if (signal) {
      grip = mix(grip, lancer ? [31, 79, 40] : [20, 108, 33], signal);
      tip += ((lancer ? 1.22 : 1.41) - tip) * signal;
      yaw += (0.1 - yaw) * signal;
    }
    grip[0] -= 8 * gather + 4 * step * free;
    grip[1] += 3 * step * free - 6 * gather;
    if (cut) {
      grip = mix(grip, lancer ? [-29, 68, 51] : [69, 14, 53], cut);
      const seat2 = group.position, c = Math.cos(group.rotation.z), s = Math.sin(group.rotation.z);
      const x = 120 - seat2.x, y = 136 - seat2.y;
      const dx = c * x + s * y - grip[0], dy = c * y - s * x - grip[1], dz = 80 - seat2.z - grip[2];
      const f = Math.min(1, (Math.hypot(dx, dy, dz) - 8) / 86);
      const bend = heavy ? 0 : (guard ? 8 : 16) * f * f * (0.5 + 0.5 * f);
      const planar = Math.hypot(dx, dy);
      const pitch = Math.atan2(dy, dx) - Math.asin(Math.min(1, bend / planar));
      tip += (pitch - (lancer ? 0.67 : 5.7) * beat - tip) * cut;
      yaw += (dz / Math.sqrt(Math.max(1, planar * planar - bend * bend)) - yaw) * cut;
    }
    if (pistol) {
      const { stow, reach: reach2, aim } = pistol;
      const rest = lancer ? [7, 41, 42] : add(belt, unit(sub(belt, chape)), 10);
      const down = lancer ? 1.51 : Math.atan2(chape[1] - belt[1], chape[0] - belt[0]) + tau;
      grip = mix(grip, rest, stow);
      grip[1] += 24 * Math.sin(stow * Math.PI);
      tip += (down - tip) * stow;
      yaw += (lancer ? -0.04 : -0.16) * stow;
      if (reach2) {
        const dir = lancer ? unit([Math.cos(tip), Math.sin(tip), yaw]) : unit(sub(chape, belt));
        const up2 = unit(cross(Z, dir));
        place("weapon", grip, dir, up2, cross(dir, up2), 1);
        hilt = grip;
        grip = mix(grip, [35, 10, 35], reach2);
        grip[0] += 17 * Math.sin(reach2 * Math.PI);
        grip = mix(grip, [73 - 12 * kick, 64 + 11 * kick, 33], aim);
        grip[1] += 19 * Math.sin(aim * Math.PI);
        tip = -1.27 + 1.12 * aim + 0.37 * kick;
        yaw = -0.032 * aim;
      }
    }
    const axis = unit([Math.cos(tip), Math.sin(tip), yaw]);
    const upper = unit(cross(Z, axis)), out = cross(axis, upper);
    let rein = [37 - 13 * rear + 12 * hit - 6 * brace - 8 * salute + 7 * speed + 4 * drive + 7 * duck, 32 - 7 * duck + 2.2 * step + 4.2 * rear - 5.3 * hit + 10 * salute, -9 - 7 * hit];
    function arm(s, wrist) {
      const shoulder = add(add(neck, up, -9.2), side, 17.3 * s);
      if (cast) {
        const side2 = s === loss.side, stretch = Math.sin(cast * Math.PI);
        wrist = mix(wrist, [loss.back * (side2 ? 14 : 5), side2 ? 14 : 41, s * (side2 ? 52 : 72)], cast);
        wrist[1] += 36 * stretch;
      }
      const relative = sub(wrist, shoulder), axis2 = unit(relative);
      const reach2 = Math.min(norm(relative), 60.5);
      const end = add(shoulder, axis2, reach2);
      const draw2 = s > 0 ? wind + Math.max(signal, salute) * 0.61 + cock * 0.95 : 0;
      const pole = add(add(mul(up, -1 + 0.65 * draw2), face, -0.72 - 0.35 * draw2), side, s * (0.54 + 0.82 * draw2));
      const bend = unit(cross(axis2, cross(pole, axis2)));
      const elbow = add(mix(shoulder, end, 0.5), bend, Math.sqrt(Math.max(0, 30.4 ** 2 - reach2 ** 2 * 0.25)));
      const seam = cross(bend, axis2);
      between("arm", elbow, shoulder, 11.62, s, seam);
      between("cuff", end, elbow, 11.65, s, seam);
      return end;
    }
    if (p.dismount) grip = p.dismount.right(grip);
    grip = arm(1, grip);
    if (guard) {
      const support = add(add(grip, axis, 14.1), upper, -2.84);
      rein = mix(rein, support, firing);
      rein = mix(rein, add(grip, axis, 9 + 16 * ram), load);
      if (!reach) muzzle.set(...add(add(grip, axis, 83.1), upper, 1.75));
    }
    if (p.dismount) rein = p.dismount.left(rein);
    rein = arm(-1, rein);
    place("hand", rein, X, Y, Z, scale, -1);
    place("hand", grip, mul(upper, -1), axis, out, scale, 1);
    const cutting = guard && draw > 0;
    const weaponName = cutting ? "sabre" : "weapon";
    if (guard && !standard) {
      if (toss || group.userData.shell) castBall(group, grip, toss);
      if (reach || toss) {
        const dir = unit([Math.cos(carbine.tip), Math.sin(carbine.tip), carbine.yaw]);
        const normal = unit(cross(Z, dir));
        place("weapon", carbine.grip, dir, normal, cross(dir, normal), 1);
        muzzle.set(...add(add(carbine.grip, dir, 83.1), normal, 1.75));
      }
      if (!draw) {
        const dir = unit(sub(chape, belt)), normal = unit(cross(Z, dir));
        place("sabre", hilt, dir, normal, cross(dir, normal), 1);
      }
    }
    if (standard) {
      standard.position.set(...grip);
      standard.rotation.set(Math.atan(yaw), 0, tip - Math.PI / 2, "ZXY");
    } else if (pistol == null ? void 0 : pistol.reach) {
      const visible = ease(0.85, 1, pistol.reach);
      place("pistol", grip, axis, upper, out, visible);
      muzzle.set(...add(add(grip, axis, 35), upper, 5.4));
      group.userData.pistol = true;
    } else if (loss) {
      const start = zones["0" + weaponName].start;
      const weapon = spill(group, loss, verts, start, grip, tip, yaw);
      place(weaponName, weapon.grip, weapon.axis, weapon.up, weapon.normal, 1);
      const c = Math.cos(group.rotation.z), s = Math.sin(group.rotation.z);
      let low = Infinity;
      const stop = start + zones["0" + weaponName].part.xyz.length;
      for (let j = start; j < stop; j += 3)
        low = Math.min(low, s * verts[j] + c * verts[j + 1] + group.position.y);
      const lift2 = Math.max(0, weapon.ground - low);
      if (lift2) for (let j = start; j < stop; j += 3) {
        verts[j] += s * lift2;
        verts[j + 1] += c * lift2;
      }
    } else if (!toss && (cutting || !reach)) place(weaponName, grip, axis, upper, out, 1);
    if (group.userData.pistol && !(pistol == null ? void 0 : pistol.reach)) {
      const { part, start } = zones["0pistol"];
      verts.fill(0, start, start + part.xyz.length);
      group.userData.pistol = false;
    }
    if (guard && !standard && draw < 1 || (pistol == null ? void 0 : pistol.stow) && !lancer) {
      const exposed = guard ? draw : 1 - pistol.stow;
      const { part, start } = zones[guard ? "0sabre" : "0weapon"], limit = 9 + (heavy ? 95 : 85) * exposed;
      const p2 = hilt && !exposed ? add(hilt, unit(sub(chape, belt)), limit) : add(grip, axis, limit);
      for (let j = 0; j < part.xyz.length; j += 3) if (part.xyz[j] > limit) {
        verts[start + j] = p2[0];
        verts[start + j + 1] = p2[1];
        verts[start + j + 2] = p2[2];
      }
    }
    if (!standard && (!guard || sabre || group.userData.glint)) {
      const shine = ease(0.345, 0.48, strike) * (1 - ease(0.53, 0.655, strike));
      if (shine || group.userData.glint) {
        const { part, start } = zones[guard ? "0sabre" : "0weapon"], rgb = att.color.array;
        const edge = lancer ? 171 : 8 + (heavy ? 96 : 86) * ease(0.37, 0.58, strike);
        const span = lancer ? 27 : 23;
        for (let j = 0; j < part.xyz.length; j += 3) {
          const x = part.xyz[j], glint = x >= (lancer ? 165 : 8) ? shine * Math.max(0, 1 - Math.abs(x - edge) / span) : 0;
          for (let k = 0; k < 3; k++) rgb[start + j + k] = part.rgb[j + k] + glint * 1.65;
        }
        group.userData.glint = shine;
        att.color.clearUpdateRanges();
        att.color.addUpdateRange(start, part.rgb.length);
        att.color.needsUpdate = true;
      }
    }
    att.position.needsUpdate = att.normal.needsUpdate = true;
    return hand.set(...rein);
  }
  return { build, pose };
})();
