"use strict";
window.GloryInfantryArms = (() => {
  const kits = /* @__PURE__ */ new Map(), tau = Math.PI * 2;
  const walnut = [8864805, 8208421, 7553841, 6828576, 9524275, 8601894, 6304799, 9653805, 7813156];
  const steel = 8687771, iron = 3948616, bore = 1512988, brass = 14855766, silver = 14410467;
  function get(T, kind, variant) {
    const key = kind * 9 + variant;
    if (kits.has(key)) return kits.get(key);
    const militia = kind === 0, light = kind === 2, guard = kind === 4;
    const wood = militia ? 9920569 : guard ? 6040092 : walnut[variant], metal = militia ? iron : guard || light || variant === 0 || variant === 8 ? brass : 11646128;
    const leather = kind === 0 || light || variant === 3 ? 5321513 : 14930862;
    const tip = [40, 44, 35, 45, 46][kind], length = tip - 3;
    const { indices, vertex, finish } = GloryUniform.partBuilder(T);
    function strip(rings, caps) {
      const n = rings[0].length;
      for (let j = 1; j < rings.length; j++) {
        const a = rings[j - 1], b = rings[j];
        for (let i = 0; i < n; i++) {
          const k = (i + 1) % n;
          indices.push(a[i], a[k], b[i], b[i], a[k], b[k]);
        }
      }
      const start = rings[0], end = rings.at(-1);
      for (let i = 2; i < n; i++) {
        if (caps & 1) indices.push(start[0], start[i], start[i - 1]);
        if (caps & 2) indices.push(end[0], end[i - 1], end[i]);
      }
    }
    function loft(rows, tone, n = 7, caps = 3, vertical = false) {
      strip(rows.map(([x, y, r, w = r, z = 0, k = 1, c = tone]) => {
        const ring = [];
        for (let i = 0; i < n; i++) {
          const s = Math.sin(tau * i / n), h = Math.cos(tau * i / n), u = y + r * h;
          const shine = c === wood ? 1 + 0.13 * Math.sin(i * 3 + 0.5 * x) + 0.15 * h : c === bore ? 1 : 0.75 + 0.25 * h + 0.55 * Math.max(0, Math.cos(tau * i / n - 0.77)) ** 10;
          ring.push(vertex(vertical ? -u : x, vertical ? x : u, z + w * s, c, k * shine));
        }
        return ring;
      }), caps);
    }
    function band(path, thick, width, tone) {
      strip(path.map(([x, y, z = 0, k = 1], i) => {
        const a = path[Math.max(i - 1, 0)], b = path[Math.min(i + 1, path.length - 1)];
        const dx = b[0] - a[0], dy = b[1] - a[1], r = thick / Math.hypot(dx, dy);
        const xx = -dy * r, yy = dx * r;
        return [
          vertex(x + xx, y + yy, z - width, tone, k),
          vertex(x + xx, y + yy, z + width, tone, k),
          vertex(x - xx, y - yy, z + width, tone, k * 0.64),
          vertex(x - xx, y - yy, z - width, tone, k * 0.64)
        ];
      }), 3);
    }
    loft([
      [-12, -0.45, 2.56, 1.34],
      [-11.59, -0.45, 2.67, 1.41],
      [-6.4, 0.18, 1.98, 1.27],
      [-4.7, 0.29, 1.41, 1.16],
      [-2.9, -0.16, 1.1, 0.97],
      [0.56, 0.05, 1.24, 1.13],
      [2.27, 0.42, 1.44, 1.27],
      [8, 0.46, 1.27, 1.18],
      [tip - 5, 0.56, 0.91, 0.92]
    ], wood, 8, 2);
    loft([[-12.15, -0.45, 2.55, 1.4], [-11.55, -0.45, 2.75, 1.48]], metal, 8, 1);
    if (light || guard) {
      loft([
        [-11.4, -0.34, 0.69, 0.16, 1.29],
        [-10.4, -0.14, 1.07, 0.21, 1.29],
        [-7.1, 0.24, 0.41, 0.12, 1.25]
      ], metal, 6);
    }
    loft([
      [0.55, 2, 1.05],
      [7, 2, 0.98],
      [tip - 1.1, 2, 0.84],
      [tip - 0.64, 2, 0.99, 0.99, 0, 1.2, steel],
      [tip, 2, 0.97, 0.97, 0, 1.45, steel],
      [tip, 2, 0.65, 0.65, 0, 0.66, iron],
      [tip - 0.85, 2, 0.58, 0.58, 0, 0.34, bore]
    ], light ? iron : 6714237, 8);
    const bands = militia ? [tip - 6] : light ? [9, tip - 6] : guard ? [9, tip * 0.52, tip * 0.74, tip - 5.2] : [9, tip * 0.56, tip - 6];
    for (const x of bands) {
      const h = 2.13 - 0.31 * x / tip, w = 1.45 - 0.24 * x / tip;
      loft([[x, 0.98, h, w], [x + 0.84, 0.98, h, w, 0, 1.28]], metal, 8);
    }
    band([[tip - 3.4, 2.78], [tip - 2.6, 3.31], [tip - 1.97, 3.01]], 0.24, 0.23, metal);
    loft([
      [0.42, 0.55, 0.36, 0.15, 1.07],
      [2.31, 0.92, 1.09, 0.24, 1.19],
      [6.34, 0.96, 0.77, 0.23, 1.13],
      [8.04, 1.1, 0.18, 0.17, 1]
    ], 9607578, 6);
    band([
      [2.42, 0.93, 1.47],
      [2.59, 2.04, 1.47],
      [1.4, 3.34, 1.47],
      [1.76, 4.39, 1.47],
      [3.45, 4.45, 1.47]
    ], 0.34, 0.35, iron);
    band([[2.1, 4.05, 1.49], [3.84, 3.91, 1.49]], 0.29, 0.32, silver);
    band([[3.79, 1.56, 1.3], [5.11, 1.52, 1.3], [5.72, 3.55, 1.3]], 0.31, 0.42, metal);
    band([[0.1, -0.77], [1.26, -2.25], [3.73, -2.17], [4.81, -0.81]], 0.22, 0.46, metal);
    band([[2.71, -0.49], [2.15, -1.48], [1.56, -1.55]], 0.16, 0.21, iron);
    band([
      [5.04, -0.55],
      [5.36, -1.77],
      [11, -3.13],
      [18, -3.26],
      [tip - 10, -1.98],
      [tip - 6, -0.91],
      [tip - 5.5, -0.19]
    ], 0.176, 0.56, leather);
    band([[7.46, -2.34], [8.57, -2.59]], 0.31, 0.67, brass);
    if (!light && !militia) {
      band([[tip - 1.58, 1.67, 0.68], [tip - 0.85, 0.82, 1.54], [tip + 0.76, 0.89, 1.61]], 0.39, 0.38, steel);
      const blade = guard ? 16 : kind === 3 ? 14.9 : 13.7;
      loft([
        [tip + 0.36, 0.88, 0.63, 0.34, 1.6],
        [tip + 2, 1.08, 0.72, 0.4, 1.6, 1.19],
        [tip + blade - 3, 1.28, 0.43, 0.27, 1.6],
        [tip + blade, 1.38, 0.036, 0.03, 1.6]
      ], silver, 4);
    }
    const gun = finish();
    loft([[0, 0, 0.42], [1.12, 0, 0.42], [1.64, 0, 0.187], [length, 0, 0.187]], steel, 5);
    const rod = finish();
    loft([
      [-1.6, 0, 0.55, 0.55, 0, 0.8, 12163699],
      [-1.38, 0, 0.61],
      [0.92, 0, 0.57],
      [1.22, 0, 0.27],
      [1.57, 0, 0.41]
    ], 15851438, 5);
    const cartridge = finish();
    loft([
      [-2.42, 0, 0.46],
      [-1.99, 0, 1.48],
      [-1.12, 0, 2.18],
      [0, 0, 2.45],
      [1.12, 0, 2.18],
      [1.99, 0, 1.48],
      [2.42, 0, 0.46]
    ], iron, 7, 3, true);
    loft([[1.98, 0, 0.89], [2.78, 0, 0.8]], 9397560, 5, 2, true);
    band([[0, 2.72], [-0.17, 3.49], [0.87, 4.5]], 0.22, 0.18, 13935965);
    loft([[4.08, -0.87, 0.37, 0.37, 0, 1.65], [4.81, -0.87, 0.08]], 16738595, 5, 3, true);
    const grenade = finish();
    const kit = { gun, rod, cartridge, grenade, muzzle: [tip, 2, 0], length };
    kits.set(key, kit);
    return kit;
  }
  return { get };
})();
