window.GloryDefenses = (() => {
  "use strict";
  const pi = Math.PI, tau = pi * 2;
  const chalk = 14536885, sandstone = 12168598, brick = 10063740, stone = 8419435, slate = 5724502;
  const iron = 3487546, steel = 5461851, dark = 2368293, brass = 12029264;
  const wood = 8410680, oak = 6307629, timber = 10450769, cut = 14135678, clay = 9530182;
  const masonry = {
    small_fortress: {
      wall: 12016189,
      tower: 12675659,
      joint: 7289135,
      plinth: 7947574,
      trim: 15908498,
      band: 14062440,
      coping: 14914407,
      cap: 16762774,
      pier: 11161916,
      sill: 15116152,
      lowerPort: 4796204,
      roof: 5258810
    },
    fortress: {
      wall: 7838132,
      tower: 8824767,
      joint: 4217197,
      plinth: 5335939,
      trim: 13492972,
      band: 9021886,
      coping: 10799068,
      cap: 13887213,
      pier: 6455193,
      sill: 11323612,
      lowerPort: 2834769,
      roof: 3492705
    },
    large_fortress: {
      wall: 14863014,
      tower: 14338213,
      joint: 7235421,
      plinth: stone,
      trim: 16773070,
      band: sandstone,
      coping: 16772558,
      cap: chalk,
      pier: 10787719,
      sill: 16772029,
      lowerPort: slate,
      roof: 4674140,
      gateBand: 15390127,
      archStone: 16772549,
      pilaster: 16772554
    }
  };
  const ring = (n, r, a = 0) => Array.from({ length: n }, (_, i) => [r * Math.cos(a + i * tau / n), r * Math.sin(a + i * tau / n)]);
  const rect = (w, d) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
  const normals = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  const fronts = { trench: 14.55, fence: 16.45, bunker: 17 };
  function faces(kind) {
    const radius = kind === "trench" ? 24.8 : 25.1;
    return normals.map(([nx, nz], index) => {
      const depth = radius + [0, 0.65, -0.3, 0.14][index];
      const offset = [-1.05, 0.65, 1.25, -0.72][index];
      return {
        index,
        nx,
        nz,
        yaw: Math.atan2(nx, nz),
        depth,
        offset,
        x: nx * depth + nz * offset,
        z: nz * depth - nx * offset
      };
    });
  }
  function dryRadius(water, coast, index, left, top, w, h, sample) {
    return (x, z) => {
      const k = index(x - left, z - top);
      return water[k] ? 0 : Math.max(0, Math.min(
        x - left,
        z - top,
        left + w - x,
        top + h - z,
        ((coast[k] - 0.5) / 1.084 - 1.75) * sample
      ));
    };
  }
  const reach = { trench: 34, fence: 35, bunker: 32, small_fortress: 31, fortress: 32, large_fortress: 34, coastal_fort: 38 };
  const diagonal = Math.hypot(18, 32);
  function fieldRadius(x, z) {
    return Math.min(32 - Math.abs(x), (1152 - 18 * Math.abs(x) - 32 * Math.abs(z)) / diagonal) - 0.35;
  }
  function fitBank(r, p, anchor, kind, feature) {
    if (kind === "coastal_fort" && GlorySeawall.facesSea(r, anchor.x, anchor.y)) return anchor;
    const radius = reach[kind] || 34, field = !!fronts[kind];
    const outer = (h) => !field && kind !== "coastal_fort" && (feature === "mountain" || feature === "hill" || h + 0.18 > 9) ? 37 : radius;
    if (field) {
      const room = fieldRadius(0, 0);
      if (r.clearance(p.x, p.y) >= room) return { x: p.x, y: p.y, fit: Math.min(1, room / radius) };
    } else if (r.clearance(anchor.x, anchor.y) >= outer(r.altitude(anchor.x, anchor.y))) return anchor;
    let best, score = -Infinity;
    for (let z = -28; z <= 28; z++) for (let x = -28; x <= 28; x++) {
      const drift = Math.hypot(x, z);
      if (drift > 28) continue;
      const X = p.x + x, Z = p.y + z, clear = r.clearance(X, Z);
      if (clear <= 0) continue;
      const h = r.altitude(X, Z);
      if (!(h > 0.5)) continue;
      const size = outer(h);
      const room = field ? fieldRadius(x, z) : 47 - drift;
      const fit = Math.min(1, clear / size, room / size);
      const value = fit * size - 0.31 * drift + Math.min(h, 4) * 0.55;
      if (value > score) {
        score = value;
        best = { x: X, y: Z, fit };
      }
    }
    return best || { ...anchor, fit: 0 };
  }
  const bearing = { small_fortress: 0.54, fortress: 0.22, large_fortress: 0.15 }, gunScale = 1.21;
  const coping = 0.65;
  function foundation(kind, site) {
    const { x, z, altitude, feature } = site, a = site.angle + (bearing[kind] || 0), c = Math.cos(a), s = Math.sin(a);
    const base = altitude(x, z) + 0.18;
    const k = (site.fit || 1) * (kind === "coastal_fort" ? gunScale : 1);
    const height = (u, v) => (altitude(x + k * (u * c + v * s), z + k * (v * c - u * s)) - base) / k;
    let peak = 0, drop = 0;
    for (let i = 0; i < 16; i++) {
      const u = Math.sin(i * pi / 8), v = Math.cos(i * pi / 8);
      drop = Math.max(drop, -height(24 * u, 24 * v));
      for (const r of [6, 12, 17]) peak = Math.max(peak, height(u * r, v * r) - (r > 13 ? 1 : 0));
    }
    if (!(feature === "mountain" || feature === "hill" || base > 9 && drop > 3.5)) return;
    if (drop < 1.6 && peak < 1.1 && feature !== "mountain") return;
    const rise = Math.max(feature === "mountain" && !site.terraced ? 2.1 : coping, peak - 0.45);
    return { deck: base + rise * k, rise: rise * k, trim: coping * k, floor: (u, v) => height(u, v) - rise };
  }
  function mountainLevel(kind, site) {
    const pad = foundation(kind, site);
    return Math.max(5, pad.deck * 0.6 - 0.18 - pad.trim);
  }
  function build(THREE, kind, seed = 0, level = 1, owner = "", site) {
    const group = new THREE.Group(), coords = [], tints = [], palette = /* @__PURE__ */ new Map();
    if (kind === "fort") kind = level <= 1 ? "small_fortress" : level >= 3 ? "large_fortress" : "fortress";
    const finish = masonry[kind];
    let key = 2166136261;
    for (const c of kind + ":" + seed) key = Math.imul(key ^ c.charCodeAt(0), 16777619);
    const rand = () => ((key = Math.imul(key, 1664525) + 1013904223) >>> 0) / 4294967296;
    let ox = 0, oy = 0, oz = 0, angle = 0, scale = 1, cos = 1, sin = 0;
    function point(x, y, z) {
      return [ox + x * cos + z * sin, oy + scale * y, oz + z * cos - x * sin];
    }
    function at(x, y, z, a, k, fn) {
      const old = [ox, oy, oz, angle, scale, cos, sin];
      [ox, oy, oz] = point(x, y, z);
      angle += a;
      scale *= k;
      cos = Math.cos(angle) * scale;
      sin = Math.sin(angle) * scale;
      fn();
      [ox, oy, oz, angle, scale, cos, sin] = old;
    }
    function tri(tone, a, b, c, shade = 1) {
      if (!palette.has(tone)) palette.set(tone, new THREE.Color(tone));
      const color = palette.get(tone);
      coords.push(...a, ...b, ...c);
      for (let i = 0; i < 3; i++) tints.push(color.r * shade, color.g * shade, color.b * shade);
    }
    function quad(tone, a, b, c, d, shade) {
      tri(tone, a, b, c, shade);
      tri(tone, a, c, d, shade);
    }
    function strip(tone, lower, upper, variation = 0) {
      for (let i = 0; i < lower.length; i++) {
        const j = (i + 1) % lower.length;
        quad(tone, lower[i], upper[i], upper[j], lower[j], 1 + (rand() - 0.5) * variation);
      }
    }
    const row = (poly, y, k = 1, x = 0, z = 0) => poly.map(([u, v]) => point(x + u * k, y, z + v * k));
    function block(poly, x, y, z, h, tone, lid = tone, ratio = 1) {
      const top = row(poly, y + h, ratio, x, z);
      strip(tone, row(poly, y, 1, x, z), top, 0.1);
      if (lid == null) return;
      if (top.length === 3) tri(lid, top[2], top[1], top[0]);
      else if (top.length === 4) quad(lid, top[3], top[2], top[1], top[0]);
      else for (let i = 0; i < top.length; i++) tri(lid, top[i], point(x, y + h, z), top[(i + 1) % top.length]);
    }
    function box(tone, x, y, z, w, h, d, lid = tone, ratio = 1) {
      block(rect(w, d), x, y, z, h, tone, lid, ratio);
    }
    function turned(x, y, z, pitch, profile, sides) {
      const c = Math.cos(pitch), s = Math.sin(pitch);
      let previous;
      for (const [length, radius, color] of profile) {
        const edge = ring(sides, radius).map(([u, v]) => point(x + u, y + length * s + v * c, z + length * c - v * s));
        if (previous) strip(color, edge, previous);
        else for (let i = 2; i < sides; i++) tri(iron, edge[0], edge[i], edge[i - 1]);
        previous = edge;
      }
      for (let i = 2; i < sides; i++) tri(dark, previous[0], previous[i - 1], previous[i]);
    }
    const turf = 7566921, meadow = 9013845, loam = 6509630, dust = 11903105, mud = 4603696, ashlar = 10787719, mortar = 7235421, roof = 5527641;
    function earthwork(path, profile, returnDepth = 1.25) {
      let last;
      for (let i = 0; i < path.length; i++) {
        const [x, z] = path[i], a = path[Math.max(0, i - 1)], b = path[Math.min(i + 1, path.length - 1)];
        const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
        const points = profile.map(([d, h, , rough = 0]) => point(x - d * dz / len, h + (rand() - 0.5) * rough, z + d * dx / len));
        if (last) for (let j = 1; j < points.length; j++) {
          const tone = profile[j][2];
          quad(tone, last[j - 1], last[j], points[j], points[j - 1], 0.85 + rand() * 0.27);
        }
        if (i === 0 || i === path.length - 1) {
          const d = (i === 0 ? -1 : 1) * returnDepth / len;
          const toe = profile.map(([u]) => point(x + dx * d - u * dz / len, -3, z + dz * d + u * dx / len));
          for (let j = 1; j < points.length; j++) {
            if (i === 0) quad(loam, toe[j - 1], toe[j], points[j], points[j - 1]);
            else quad(loam, points[j - 1], points[j], toe[j], toe[j - 1]);
          }
        }
        last = points;
      }
    }
    function section(x, z, x2, z2, fn) {
      at((x + x2) / 2, 0, (z + z2) / 2, -Math.atan2(z2 - z, x2 - x), 1, () => fn(Math.hypot(x2 - x, z2 - z)));
    }
    function gabion(x, y, z, k = 1) {
      at(x, y, z, 0, k, () => {
        const side = ring(7, 1.12);
        block(side, 0, -0.48, 0, 3.2, 10190936, loam, 0.94);
        for (const h of [0.6, 1.16, 1.73, 2.28]) strip(h < 2 ? wood : cut, row(side, h, 1.02), row(side, h + 0.14, 1.02), 0.21);
        for (let j = 0; j < 7; j += 2) {
          const [u, v] = side[j];
          box(oak, u * 0.93, 0, v * 0.93, 0.17, 2.94, 0.17, cut);
        }
      });
    }
    function chest(x, y, z) {
      box(oak, x, y, z, 3.75, 1.83, 2.03, timber);
      box(wood, x, y + 1.82, z, 3.92, 0.31, 2.17, timber);
      for (const a of [-1.26, 1.26]) box(steel, x + a, y, z, 0.22, 2.19, 2.21);
    }
    const sections = [];
    function rigid(role, pivot, draw) {
      const start = coords.length;
      draw();
      sections.push({ role, pivot, start, end: coords.length });
    }
    function gun(heavy) {
      let barrel;
      rigid("gun", point(0, 0, 0), () => {
        barrel = cannon(heavy);
      });
      Object.assign(sections.at(-1), {
        barrel,
        angle,
        scale,
        heavy,
        trunnion: point(0, bore.height, 0),
        reach: bore.length * scale,
        pitch: bore.pitch
      });
    }
    const bore = kind === "coastal_fort" ? { height: 2.73, length: 7.48, pitch: 0.085 } : { height: 2.31, length: 7.05, pitch: 0.066 };
    function cannon(heavy) {
      const n = heavy ? 24 : 7;
      for (const side of [-1, 1]) {
        box(oak, side * 1.23, 0, -1.48, 0.77, 0.62, heavy ? 10.8 : 6.4, wood);
        box(wood, side * 1.29, 0.52, -0.94, 0.73, 1.15, 5.58, timber, 0.94);
        box(wood, side * 1.29, 1.57, 0.24, 0.72, heavy ? 1.25 : 0.83, 2.78, timber, 0.91);
        box(iron, side * 1.29, bore.height, 0.12, 0.79, 0.25, 0.91, steel);
        at(side * 1.23, heavy ? bore.height - 0.12 : 2.13, 0.12, side * pi / 2, 1, () => turned(
          0,
          0,
          0,
          0,
          [[-0.58, 0.35], [0.55, 0.35, steel], [0.6, 0.26, iron]],
          n
        ));
        if (heavy) {
          for (const z of [-2.94, 1.23]) box(iron, side * 1.67, 0.41, z, 0.09, 1.34, 0.24);
          for (const z of [-5.9, 2.97]) box(steel, side * 1.24, 0.04, z, 1.05, 0.64, 0.3);
          box(iron, side * 1.21, 0.6, -5.02, 0.18, 0.09, 3.37);
          box(iron, side * 1.29, 1.66, -0.16, 0.77, 0.17, 3.54, steel);
          box(wood, side * 1.29, 1.69, -1.67, 0.7, 0.44, 1.21, timber, 0.95);
          for (const z of [-2.87, -0.98, 1.22]) {
            const top = z < -2 ? 1.67 : 2.72;
            box(iron, side * 1.675, 0.53, z, 0.084, top - 0.52, 0.19, steel);
            for (const y of [0.82, top - 0.19]) at(side * 1.7, y, z, side * pi / 2, 1, () => turned(0, 0, 0, 0, [[0, 0.098], [0.062, 0.098, brass], [0.089, 0.065, timber]], 8));
          }
          at(side * 1.79, bore.height - 0.12, 0.12, side * pi / 2, 1, () => turned(0, 0, 0, 0, [[0, 0.33], [0.098, 0.31, brass], [0.14, 0.235, steel], [0.2, 0.12, iron]], 12));
          for (const z of [-5.7, 2.87]) at(side * 1.24, 0.37, z, side * pi / 2, 1, () => turned(0, 0, 0, 0, [[0.41, 0.33], [0.63, 0.33, iron], [0.65, 0.23, steel], [0.73, 0.12, brass]], 10));
        }
      }
      box(wood, 0, 0.58, -2.73, 2.2, 0.5, 1.17);
      box(timber, 0, 1.02, -2.78, 1.46, 0.52, 0.83);
      const barrel = coords.length;
      if (heavy) {
        turned(0, bore.height, 0, bore.pitch, [
          [-4.99, 0.22],
          [-4.84, 0.43, steel],
          [-4.58, 0.47, iron],
          [-4.43, 0.29, steel],
          [-4.18, 0.33, iron],
          [-4.06, 0.81, steel],
          [-3.87, 1.19, iron],
          [-3.8, 1.34, steel],
          [-3.6, 1.34, iron],
          [-3.56, 1.22, steel],
          [-3.38, 1.2, iron],
          [-3.32, 1.26, brass],
          [-3.24, 1.26, brass],
          [-3.16, 1.2, steel],
          [-0.99, 1.09, iron],
          [-0.91, 1.18, steel],
          [-0.7, 1.18, iron],
          [-0.62, 1.075, steel],
          [1.84, 0.978, iron],
          [1.91, 1.074, steel],
          [2.09, 1.074, iron],
          [2.17, 0.956, steel],
          [2.33, 0.94, iron],
          [6.21, 0.825, iron],
          [6.62, 0.897, steel],
          [6.92, 1.04, iron],
          [7.16, 1.05, steel],
          [7.23, 0.998, iron],
          [7.33, 1.076, steel],
          [bore.length, 1.076, iron],
          [bore.length, 0.835, steel],
          [bore.length, 0.52, 2895924],
          [6.15, 0.52, 1317664]
        ], n);
        box(steel, 0, 3.54, -2.97, 0.76, 0.22, 0.76);
        block(ring(9, 0.151), 0, 3.75, -2.96, 0.08, brass, dark);
        box(brass, 0, 4.32, 6.87, 0.105, 0.18, 0.19);
        return barrel;
      }
      turned(0, bore.height, 0, bore.pitch, [
        [-4.92, 0.21],
        [-4.62, 0.44, steel],
        [-4.22, 0.29, iron],
        [-3.88, 1.08, iron],
        [-3.73, 1.23, steel],
        [-3.46, 1.21, iron],
        [-3.39, 1.11, steel],
        [-0.86, 1.012, iron],
        [-0.8, 1.09, steel],
        [-0.61, 1.09, iron],
        [-0.57, 0.996, steel],
        [1.76, 0.89, iron],
        [1.88, 0.968, steel],
        [2.04, 0.89, steel],
        [6.22, 0.722, iron],
        [6.66, 0.862, steel],
        [bore.length, 0.846, iron],
        [bore.length, 0.398, steel],
        [5.83, 0.398, 1580321]
      ], n);
      return barrel;
    }
    function shelter(w, d, h, color) {
      box(mortar, 0, -0.18, 0, w + 0.4, 0.65, d + 0.32, ashlar);
      box(ashlar, 0, 0.41, 0, w, h - 0.41, d, sandstone);
      const x = w * 0.5 + 0.28, z = d * 0.5 + 0.27;
      const a = point(-x, h, -z), b = point(x, h, -z), c = point(x, h, z), e = point(-x, h, z);
      const l = point(-x + z * 0.63, h + z * 0.76, 0), r = point(x - z * 0.63, h + z * 0.76, 0);
      quad(color, e, c, r, l);
      quad(color, a, l, r, b, 0.83);
      tri(color, a, e, l, 0.9);
      tri(color, b, r, c, 0.93);
      box(slate, 0, h + z * 0.76 - 0.04, 0, w - 1.17 * z, 0.15, 0.23);
      for (const sign of [-1, 1]) {
        const facade = sign * (d / 2 + 0.028);
        for (let i = -2; i <= 2; i++) {
          const dw = i === 0 ? 0.53 : 0.33, dy = i === 0 ? 0.42 : h * 0.47;
          const x2 = sign * i * w * 0.175;
          quad(
            3157290,
            point(x2 - sign * dw, dy, facade),
            point(x2 + sign * dw, dy, facade),
            point(x2 + sign * dw, h - 0.58, facade),
            point(x2 - sign * dw, h - 0.58, facade)
          );
          box(sandstone, x2, h - 0.57, facade, 2 * dw + 0.21, 0.18, 0.19, chalk);
        }
        box(8412749, sign * w * 0.3, h, -0.38, 0.61, z * 0.95, 0.74, stone);
      }
    }
    function coast() {
      const floor = hillside();
      const plan = [[-20, -10], [-13, -17], [13, -17], [20, -10], [20, 9], [10, 17], [-10, 17], [-20, 9]];
      block(plan, 0, -4, 0, 6.4, mortar, dust, 0.925);
      strip(stone, row(plan, -0.7, 1.02), row(plan, 1.43, 0.964), 0.32);
      strip(ashlar, row(plan, 1.43, 0.964), row(plan, 2.15, 0.953), 0.18);
      strip(sandstone, row(plan, 2.15, 0.953), row(plan, 2.42, 0.93));
      for (const s of [-1, 1]) {
        const line = [[16, -12], [16, -5], [16, 2], [16, 7], [12.5, 10], [8.65, 13], [6, 13], [3.5, 13]];
        earthwork(
          s === 1 ? line : line.reverse().map(([x, z]) => [-x, z]),
          [
            [-4, 1],
            [-2.4, 2.6, brick],
            [-1.2, 6.41, turf, 0.18],
            [0.9, 6.72, meadow, 0.24],
            [2.7, 6.3, turf, 0.26],
            [3, 5.99, sandstone],
            [3.12, 2.36, stone],
            [3.16, 0, loam]
          ]
        );
        for (const x of [4.7, 7.4, 10]) gabion(x * s, 2.35, 9.16, 1.19);
        for (let i = 0; i < 5; i++) box(i % 2 ? timber : wood, s * 11.5, 2.39, 1 + i * 1.26, 3.87, 0.21, 1.21);
        box(oak, s * 11.5, 2.56, 2.83, 2.37, 0.38, 4.28, wood);
        for (const x of [-0.5, 0.5]) for (let j = 0; j < 4; j++)
          block(ring(7, 0.483), s * 11.5 + x, 2.9, 1.3 + 1.01 * j, 0.81, iron, steel, 0.49);
      }
      for (let j = 0; j < 18; j++) box(j % 2 ? 8808782 : 9664353, 0, 2.38, j * 1.31 - 13, 17, 0.38, 1.27);
      for (const r of [11, 14.5]) for (let i = -8; i < 8; i++) {
        const rad = (i + 0.5) * 0.076;
        at(
          r * Math.sin(rad),
          2.77,
          6.31 - r * Math.cos(rad),
          -rad,
          1,
          () => box(steel, 0, 0, 0, r * 0.078, 0.19, 0.32)
        );
      }
      box(wood, 0, 2.76, 6.24, 9.1, 0.34, 1.25);
      at(0, 2.97, 2.33, 0.056, 2.56, () => gun(true));
      at(-11.24, 2.4, -9.7, pi / 2, 0.94, () => shelter(8.4, 4.55, 2.91, roof));
      for (let j = 0; j < 3; j++) chest(11.11, 2.4, -10.5 + j * 2.62);
      if (!floor) for (let j = 0; j < 6; j++) box(brick, 0, -3, -20.14 + j * 0.89, 7.4, 3.44 + 0.41 * j, 1.03, sandstone);
      for (const side of [-1, 1]) for (let j = 0; j < 4; j++)
        box(mortar, side * 18.89, 0.26 + 1.04 * j, -3, 0.56, 0.18, 14.5, ashlar);
      if (floor) at(0, 0, 0, pi, 1, () => retaining(
        plan.map(([x, z]) => [-x, -z]),
        -0.7,
        1.02,
        16.54,
        (x, z) => floor(-x, -z),
        2.38
      ));
    }
    function standard(y) {
      group.userData.signal = { head: point(0, y + 8.78, 0), foot: point(0, y, 0)[1] };
      const nation = String(owner || "").split(".").pop().toLowerCase();
      const [hoist, field, fly] = {
        fra: [2508423, 16776415, 13379889],
        gbr: [1519193, 12067117, 12067117],
        pru: [2303274, 15855328, 3225921],
        aus: [2696994, 14986286, 14986286],
        spa: [12526883, 15317314, 12329761]
      }[nation] || [12753234, 10822438, 10822438];
      block(ring(6, 0.32), 0, y - 0.6, 0, 9.84, oak, timber, 0.77);
      block(ring(6, 0.59), 0, y + 9.18, 0, 0.99, brass, chalk, 0.24);
      function fabric(x, t) {
        const sag = 0.29 * Math.sin(x * 1.13) + 0.053 * x;
        return point(x, y + 8.76 - 5.66 * t - sag, 0.89 * Math.sin(x * 0.79) + 0.33 * t);
      }
      group.userData.signal.first = coords.length;
      const cuts = [0, 1.1, 2.6, 3.74, 4.44, 5.44, 6.98, 8.35, 9.64, 11.06];
      for (let i = 1; i < cuts.length; i++) {
        const l = cuts[i - 1], r = cuts[i], tone = r < 4 ? hoist : nation === "gbr" && r === 4.44 ? chalk : r <= 7 ? field : fly;
        for (const s of [0, 1]) {
          const h = s === 0 ? 1 : -1;
          const edge = (x) => s + h * Math.min(0.5, (11.64 - x) * 0.145);
          const a = fabric(l, s), b = fabric(l, edge(l)), c = fabric(r, edge(r)), d = fabric(r, s);
          if (s === 0) quad(tone, a, b, c, d);
          else quad(tone, d, c, b, a);
        }
      }
      group.userData.signal.end = coords.length;
    }
    function lookout(height, main) {
      rigid(main ? "keep" : "turret", point(0, 0, 0), () => tower(height, main));
    }
    function tower(height, main) {
      const w = main ? 7.54 : 4.72, d = w * 0.5;
      box(finish.joint, 0, 0, 0, w + 1.13, height * 0.22, w + 1.13, finish.plinth, 0.93);
      box(finish.tower, 0, height * 0.2, 0, w, height * 0.8, w);
      for (let j = 0; j < 4; j++) at(0, 0, 0, j * pi / 2, 1, () => {
        box(finish.trim, -d + 0.27, height * 0.2, d, 0.66, height * 0.8, 0.39, finish.cap);
        for (const sign of [-1, 1]) {
          box(dark, sign * w * 0.18, height * 0.68, d, main ? 1.12 : 0.65, height * 0.19, 0.25);
          if (main) box(finish.lowerPort, sign * w * 0.2, height * 0.39, d, 0.69, height * 0.14, 0.28);
        }
      });
      if (main) box(finish.band, 0, height * 0.572, 0, w + 0.6, 0.51, w + 0.6, finish.cap);
      box(finish.sill, 0, height - 0.46, 0, w + 0.73, 0.72, w + 0.73, finish.cap);
      box(3488578, 0, height + 0.25, 0, w + 1.2, 0.55, w + 1.2);
      box(finish.roof, 0, height + 0.78, 0, w + 1.2, main ? 3.55 : 2.6, w + 1.2, 6778999, 0.16);
      if (main) standard(height + 4.27);
    }
    function hillside() {
      if (!site) return;
      const pad = foundation(kind, site);
      if (!pad) return;
      group.userData.foundation = { rise: pad.rise };
      return pad.floor;
    }
    function retaining(plan, top, radius, gateEnd, floor, landingHeight = 1.79) {
      const rim = [];
      for (let i = 0; i < plan.length; i++) {
        const [a, b] = plan[i], [c, d] = plan[(i + 1) % plan.length];
        const n = Math.ceil(Math.hypot(a - c, b - d) * radius / 3.9);
        for (let j = 0; j < n; j++) {
          const x = (a + (c - a) * j / n) * radius, z2 = (b + (d - b) * j / n) * radius, r = Math.hypot(x, z2);
          const dist = (t) => Math.min(36.3 / group.scale.x, r + t) / r;
          const pos = (y2, t) => point(x * dist(t), y2, z2 * dist(t));
          const ground = (t) => floor(x * dist(t), z2 * dist(t));
          const toe = Math.min(ground(0), ground(2.3), ground(4.9), ground(7.6), ground(10), ground(13));
          const bench = -(5.7 + 3.8 * Math.min(3, Math.max(0, Math.round(-toe / 9))));
          rim.push({ pos, toe, bench, corner: !j, x, z: z2, r });
        }
      }
      let last = rim.map((p) => p.pos(top, 0));
      const course2 = (tone, y2, w, v = 0.18) => {
        const lower = rim.map((p) => p.pos(typeof y2 === "function" ? y2(p) : y2, w));
        strip(tone, lower, last, v);
        last = lower;
      };
      course2(12497819, top - 0.26, 0.18);
      course2(9273711, top - 0.75, 0.26);
      course2(6643283, top - 0.92, 0.22);
      const deepest = Math.min(...rim.map((p) => p.bench));
      for (let y2 = -1; y2 > deepest; y2 -= 3.8) {
        const cut2 = (p, h2) => Math.max(p.bench, y2 + h2);
        course2(10391674, (p) => cut2(p, -1.6), -y2 * 0.16 + 0.23, 0.27);
        course2(6643285, (p) => cut2(p, -1.76), -y2 * 0.16 + 0.26);
        course2(8944749, (p) => cut2(p, -3.34), -y2 * 0.16 + 0.51, 0.29);
        course2(11773325, (p) => cut2(p, -3.53), -y2 * 0.16 + 0.73);
        course2(6840146, (p) => cut2(p, -3.8), -y2 * 0.16 + 0.74);
      }
      const rock = (tone, f, width, noise) => {
        const lower = rim.map((p, j) => {
          const bed = Math.min(p.toe, rim[(j + 1) % rim.length].toe, rim[(j + rim.length - 1) % rim.length].toe) - 3.1;
          return p.pos(p.bench + f * (Math.min(p.bench - 1, bed) - p.bench), width + rand() * noise);
        });
        strip(tone, lower, last, 0.53);
        last = lower;
      };
      rock(7631694, 0.025, 3.98, 1.1);
      rock(10065290, 0.35, 4.9, 1.7);
      rock(8946550, 0.69, 7.15, 1.82);
      rock(9407099, 1, 9.9, 2.6);
      for (const [i, p] of rim.entries()) {
        if (!p.corner && i % 3 || p.toe > -2 || p.z > 0 && Math.abs(p.x) < 3.1) continue;
        const base = Math.max(p.bench - 0.43, p.toe - 1.2), h2 = top - base - 0.57;
        if (h2 < 1) continue;
        at(p.x, base, p.z, Math.atan2(p.x, p.z), 1, () => {
          const r = p.corner ? 1.09 : 0.78;
          const pier = (y2, w, d) => row(rect(w * r, d + 1.2), y2, 1, 0, (d - 1.2) / 2);
          strip(9470833, pier(0, 2.35, 2.65 + h2 * 0.18), pier(h2, 1.49, 1.01), 0.26);
          box(12036757, 0, h2 - 0.08, 0.13, 1.83 * r, 0.34, 2.45, 13681317, 0.93);
          if (h2 > 4.3) box(7694681, 0, 0.4, 0.62 + h2 * 0.09, 2.56 * r, 0.62, 4.2 + h2 * 0.18, stone, 0.94);
        });
      }
      const run = Math.min(10.3, 33 - gateEnd);
      function step(x, z2, w, d, y2, side, parapet = true) {
        const b = Math.min(y2 - 0.49, floor(x, z2) - 2.4, floor(x - w / 2, z2) - 1.7, floor(x + w / 2, z2) - 1.7);
        box(8550763, x, b, z2, w, y2 - b, d, ashlar);
        if (!parapet) return;
        if (side) box(7235678, x, b, z2 + d / 2 - 0.18, w, y2 + 0.47 - b, 0.44, 11708051);
        else for (const sign of [-1, 1])
          box(mortar, x + sign * (w / 2 - 0.21), b, z2, 0.46, y2 + 0.4 - b, d, 11708051);
      }
      const h = Math.max(0, landingHeight + 0.02 - floor(0, gateEnd + run));
      if (h < 10) {
        const n = Math.ceil(run / 0.67);
        let y2 = landingHeight - h;
        for (let j = n - 1; j >= -2; j--) {
          const z2 = gateEnd + (j + 0.5) * run / n;
          y2 = Math.max(y2, landingHeight - h * Math.max(0, j + 1) / n);
          if (site == null ? void 0 : site.terraced) y2 = Math.min(landingHeight, Math.max(y2, floor(0, z2) + 0.07, floor(-2.35, z2), floor(2.35, z2)));
          step(0, z2, 5.15, run / n + 0.02, y2, false);
        }
        return;
      }
      const dir = floor(8, 28) > floor(-8, 28) ? 1 : -1, front = gateEnd + 2.22;
      const count = h > 23 ? 3 : 2;
      const landings = [0, 7.7 * dir, -8.1 * dir, 8.4 * dir];
      let z = front, y = landingHeight;
      step(0, gateEnd - 0.26, 4.62, 2.06, y, false);
      for (let i = 0; i < count; i++) {
        const a = landings[i], b = landings[i + 1], sign = Math.sign(b - a);
        const landing = i === 0 ? 4.62 : 3.31;
        const from = a + sign * landing / 2, to = b - sign * 1.65;
        const n = Math.ceil(Math.abs(to - from) / 0.53), stride = (to - from) / n;
        const end = i + 1 === count ? floor(b, z) : Math.max(floor(b, z), y - h * (i ? 0.4 : 0.2));
        for (let j = 0; j < n; j++)
          step(from + stride * (j + 0.5), z, Math.abs(stride) + 0.015, 3.25, y + (end - y) * (j + 1) / (n + 1), true);
        const edge = i === count - 1;
        step(b, z + (edge ? 0 : 1.63), 3.32, edge ? 3.25 : 6.51, end, true, !edge);
        if (!i) step(0, front, 4.62, 3.27, y, true);
        z += 3.26;
        y = end;
      }
    }
    function small() {
      const floor = hillside();
      const p = [[-16, -11], [-10, -16], [11, -16], [16, -11], [16, 11], [10, 16], [-10, 16], [-16, 11]];
      block(p, 0, -3, 0, 5.01, mortar, dust);
      if (!floor) strip(loam, row(p, -1.8, 1.37), row(p, 0.62, 1.18), 0.29);
      strip(turf, row(p, 0.62, 1.18), row(p, 1.67, 1.12), 0.21);
      strip(mud, row(p, 1.67, 1.12), row(p, 0.94, 1.023), 0.16);
      strip(finish.plinth, row(p, -1.1, 1.062), row(p, 2.25, 1.012));
      strip(finish.wall, row(p, 2.25, 1.012), row(p, 7.81, 0.925), 0.16);
      strip(finish.trim, row(p, 7.81, 0.94), row(p, 8.45, 0.94));
      strip(finish.coping, row(p, 8.45, 0.94), row(p, 8.45, 0.83));
      strip(finish.pier, row(p, 8.45, 0.83), row(p, 6.6, 0.83));
      strip(10051914, row(p, 6.6, 0.83), row(p, 6.6, 0.68));
      strip(10966336, row(p, 6.6, 0.68), row(p, 1.81, 0.657));
      for (const t of [0.31, 0.69]) {
        const k = 1.014 - 0.087 * t, y = 2.25 + 5.56 * t;
        strip(finish.joint, row(p, y, k), row(p, y + 0.14, k - 21e-4), 0.14);
      }
      for (let j = 0; j < 4; j++) at(0, 0, 0, j * pi / 2, 1, () => {
        for (const x of [-7, -2.34, 2.34, 7]) {
          if (!j && Math.abs(x) < 4) continue;
          quad(
            3222822,
            point(x - 0.6, 4.14, 15.77),
            point(x + 0.6, 4.14, 15.77),
            point(x + 0.64, 6.13, 15.27),
            point(x - 0.64, 6.13, 15.27)
          );
        }
      });
      gate(15.28, 7.79);
      at(-6.61, 2, -7.11, 0, 0.94, () => lookout(12, true));
      at(6, 2, -6.65, 0, 0.88, () => shelter(8.92, 5.44, 5.63, 9851969));
      box(oak, 10.98, 1.99, 0, 7.72, 6.39, 6.7, timber);
      at(11.06, 8.39, 0, pi / 2, 0.94, () => gun(false));
      chest(-8.4, 2.01, 4.2);
      chest(-8.4, 2.01, 6.53);
      if (floor) retaining(p, 0.62, 1.18, 22.08, floor);
    }
    function gate(d, h) {
      rigid("gate", point(0, 0.49, d), () => gatehouse(d, h));
    }
    function gatehouse(d, h) {
      var _a, _b, _c;
      const rise = h * 0.55;
      box(finish.pier, 0, 0.49, d, 7.74, h + 0.63, 2.96, 15326396);
      box((_a = finish.gateBand) != null ? _a : finish.sill, 0, h + 0.95, d, 8.28, 0.78, 3.55, finish.cap);
      box(3687505, 0, h + 1.72, d, 8.53, 1.78, 3.72, slate, 0.48);
      box(dark, 0, 0.56, d + 1.53, 4.04, rise - 0.49, 0.27);
      const arch = (a, r) => point(Math.cos(a) * r, rise + Math.sin(a) * r, d + 1.71);
      for (let i = 0; i < 11; i++) {
        const a = i * pi / 11, b = (i + 1) * pi / 11;
        tri(dark, arch(0, 0), arch(a, 2.03), arch(b, 2.03));
        const r = i === 5 ? 3.08 : 2.68;
        quad(i % 2 ? finish.cap : (_b = finish.archStone) != null ? _b : finish.sill, arch(a, 2.03), arch(a, r), arch(b, r), arch(b, 2.03));
      }
      const doors = group.userData.doors = [];
      for (const side of [-1, 1]) {
        const pivot = point(side * 1.78, 1.9, d + 1.85), start = coords.length;
        for (let j = 0; j < 4; j++) {
          const u = 0.23 + 0.44 * j, cap = rise + Math.sqrt(3.87 - u * u);
          box(j % 2 ? oak : wood, side * u, 1.91, d + 1.84, 0.43, cap - 1.91, 0.16);
        }
        for (const y of [2.42, rise + 0.14]) {
          box(iron, side * 0.9, y, d + 1.95, 1.78, 0.22, 0.11);
          for (const u of [0.24, 1.52]) box(brass, side * u, y + 0.05, d + 2.02, 0.1, 0.1, 0.05);
        }
        doors.push({ start, end: coords.length, pivot, side });
        box((_c = finish.pilaster) != null ? _c : finish.trim, side * 2.86, 0.57, d + 1.54, 0.91, h + 0.51, 0.76, finish.cap);
        box(oak, side * 1.91, 0.24, d + 3.74, 0.37, 0.88, 6.55);
        for (const z of [1.61, 4.22, 6.62]) box(wood, side * 1.94, -1.65, d + z, 0.38, 3.86, 0.41, cut);
        box(oak, side * 1.94, 1.98, d + 4.18, 0.21, 0.22, 5.43);
      }
      for (let k = 0; k < 8; k++) box(k % 2 ? timber : wood, 0, 1.18, d + 1.84 + k * 0.71, 4.27, 0.68, 0.7);
    }
    function bastions(large) {
      const floor = hillside();
      const count = large ? 5 : 4, step = tau / count, size = large ? 1 : 0.923;
      const plan = [];
      for (let i = 0; i < count; i++) for (const [a, r] of [[-0.34, 17.4], [-0.29, 21.7], [-0.076, 24.44], [0, 26.06], [0.076, 24.44], [0.29, 21.7], [0.34, 17.4]]) {
        const t = step * (i + a + 0.5);
        plan.push([Math.sin(t) * r * size, Math.cos(t) * r * size]);
      }
      plan.reverse();
      const h = large ? 10.84 : 9.44;
      const layers = [
        [-3.6, 1.27],
        [0.59, 1.22, turf],
        [1.56, 1.16, meadow],
        [1.66, 1.127, turf],
        [0.46, 1.106, loam],
        [0.46, 1, mud],
        [1.43, 0.98, slate],
        [1.63, 0.972, finish.plinth],
        [h - 0.48, 0.935, finish.wall],
        [h - 0.44, 0.949, large ? 16378046 : finish.trim],
        [h + 0.31, 0.949, finish.cap],
        [h + 0.31, 0.816, finish.coping],
        [h, 0.804, finish.pier],
        [h, 0.748, large ? brick : 6520466],
        [h - 0.39, 0.7, loam],
        [4.15, 0.606, finish.band]
      ];
      for (let i = floor ? 2 : 1; i < layers.length; i++) {
        const [prev, k] = layers[i - 1], [y, m, tone] = layers[i];
        strip(tone, row(plan, prev, k), row(plan, y, m), 0.19);
      }
      for (const t of [0.21, 0.42, 0.63, 0.84]) {
        const y = 1.63 + (h - 2.11) * t, k = 0.976 - 0.037 * t;
        strip(finish.joint, row(plan, y, k), row(plan, y + 0.126, k - 1e-3), 0.22);
      }
      for (let i = 0; i < plan.length; i++) {
        const a = plan[i], b = plan[(i + 1) % plan.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const corner = (u, t) => {
          const k = 0.977 - 0.037 * t;
          return point((a[0] + (b[0] - a[0]) * u) * k, 1.64 + (h - 2.15) * t, (a[1] + (b[1] - a[1]) * u) * k);
        };
        for (let j = 0; j < 3; j++) {
          const t = j / 3, w = (j === 1 ? 0.95 : 1.29) / len;
          const tone = large ? j === 1 ? 16114106 : 16774105 : j === 1 ? finish.coping : finish.trim;
          quad(tone, corner(0, t), corner(0, t + 0.31), corner(w, t + 0.31), corner(w, t));
        }
        if (len > 3.3) {
          const n = len > 5.8 ? 2 : 1;
          for (let k = 0; k < n; k++) {
            const u = (k + 0.68) / (n + 0.19), r = 0.54 / len;
            quad(3616036, corner(u - r, 0.39), corner(u - r, 0.63), corner(u + r, 0.63), corner(u + r, 0.39));
          }
        }
      }
      block(plan, 0, -2.5, 0, 6.65, loam, 11113590, 0.635);
      for (let i = 0; i < count; i++) {
        at(0, h, 0, (i + 0.5) * step, size, () => {
          box(oak, 0, -0.48, 18.43, 5.93, 0.99, 7.1, timber);
          for (const s of [-1, 1]) {
            box(large ? 14271390 : finish.wall, s * 4.52, -0.31, 18.45, 4.32, 2.19, 4.5, large ? 16312007 : finish.coping, 0.83);
            box(finish.band, s * 2.91, 0.54, 18.18, 0.52, 0.79, 3.9, finish.pier);
          }
          at(0, 0.51, 18.99, 0, 0.91, () => gun(false));
        });
        const depth = 17.4 * Math.cos(step * 0.16) * size;
        at(0, 0, 0, i * step, 1, () => {
          box(finish.band, 0, h - 0.19, depth * 0.835, depth * 0.405, 1.87, 2.17, large ? 16772046 : finish.coping, 0.86);
          if (i === 0) gate(depth * 0.926, h);
          else if (large) {
            const face = [[-4.1, 0], [4.1, 0], [0, 5.29]];
            const bed = floor ? Math.min(-2.6, floor(Math.sin(i * step) * 25, Math.cos(i * step) * 25) - 3) : -2.6;
            block(face, 0, bed, depth * 1.18, 1.82 - bed, stone, turf, 0.92);
            strip(ashlar, row(face, 1.47, 0.96, 0, depth * 1.18), row(face, 1.78, 0.96, 0, depth * 1.18));
          }
          if (i === 1 || large && i === count - 1)
            at(0, h - 0.49, depth * 0.824, 0, large ? 0.97 : 0.89, () => lookout(5.23, false));
        });
      }
      at(-2.58, 4.12, -7.08, 0, large ? 1 : 0.88, () => lookout(large ? 14.85 : 13.33, true));
      for (const side of [-1, 1]) at(side * 7.3 * size, 4.1, 0.45, pi / 2, size, () => shelter(8.46, 3.29, 5.87, side < 0 ? roof : 9655870));
      if (floor) retaining(plan, 0.59, 1.22, large ? 22.62 : 21.25, floor);
    }
    const runs = [];
    function course(kind2, start, span, base = 0) {
      runs.push({ end: coords.length, kind: kind2, start, span, base });
    }
    function detached(make) {
      var _a;
      const fit = group.userData.fit = (_a = site == null ? void 0 : site.fit) != null ? _a : 1;
      const sides = group.userData.faces = faces(kind);
      for (const side of sides) {
        side.x *= fit;
        side.z *= fit;
        side.depth *= fit;
        side.offset *= fit;
        const first = coords.length, courseStart = runs.length;
        make();
        const { nx, nz, index } = side;
        const width = [0.57, 0.61, 0.59, 0.565][index];
        for (let i = first; i < coords.length; i += 3) {
          const x = coords[i] * width * fit, z = (coords[i + 2] - fronts[kind]) * 0.56 * fit;
          coords[i] = side.x + nz * x + nx * z;
          coords[i + 1] *= 0.91 * fit;
          coords[i + 2] = side.z + nz * z - nx * x;
        }
        side.end = coords.length;
        for (let j = courseStart; j < runs.length; j++) runs[j].side = side;
      }
    }
    function fence() {
      for (const line of [[-24, 11, -10, 17], [-8.8, 16.65, 8.81, 16.23], [10, 16.35, 24.5, 11.35]])
        section(...line, (len) => {
          const r = len * 0.5, spikes = Math.round(len / 2.72);
          earthwork(
            [[-r, 0], [-r * 0.45, 0.17], [0, -0.18], [r * 0.5, 0.05], [r, 0]],
            [[-3.71, -0.5], [-1, 0.14, 7362103, 0.15], [1, 0.16, 5849898, 0.12], [3.85, -0.54, 9597257]]
          );
          course("earth", 0, 0.26);
          const delay = Math.abs(ox) / 160;
          at(0, 2.74, 0, pi / 2, 1, () => turned(
            0,
            0,
            0,
            0,
            [[-r, 0.68], [-r * 0.78, 0.72, timber], [r * 0.66, 0.64, oak], [r, 0.56, cut]],
            6
          ));
          course("rise", 0.07 + delay, 0.25, 3.62);
          for (let j = 0; j < spikes; j++) {
            const x = ((j + 0.5) / spikes - 0.5) * len;
            for (const sign of [-1, 1]) {
              const tilt = pi / 2 + sign * (0.66 + rand() * 0.15), r2 = 0.42 + rand() * 0.12;
              at(x + sign * 0.32, 2.72, 0, -0.39 + rand() * 0.12, 1, () => turned(
                0,
                0,
                0,
                tilt,
                [[-4.96, r2], [0.24, r2, oak], [2.92, r2 * 0.85, sign < 0 ? wood : timber], [4.78, 0.034, 15845253]],
                5
              ));
              course("stake", 0.22 + delay + 0.39 * j / spikes + (sign > 0 ? 0.074 : 0), 0.189, sign);
            }
          }
          for (const x of [-0.74, 0.74]) box(iron, x * r, 2.07, 0, 0.38, 1.38, 1.36);
          course("rise", 0.75 + delay, 0.13, 3.57);
        });
    }
    function bag(x, y, z, l) {
      const shape = [[-0.5, -0.5], [-0.38, -1], [0.34, -0.97], [0.5, -0.51], [0.47, 0.51], [0.38, 0.94], [-0.33, 1], [-0.51, 0.55]].map(([u, v]) => [u * l, v * 1.2]);
      const low = row(shape, y, 0.84, x, z), belly = row(shape, y + 0.5, 1.02, x, z), high = row(shape, y + 1.12, 0.9, x, z);
      const tone = rand() < 0.5 ? 11703141 : 12689771;
      strip(8413502, low, belly, 0.17);
      strip(tone, belly, high, 0.14);
      for (let i = 0; i < 8; i++) tri(13809020, high[i], point(x, y + 1.29, z), high[(i + 1) % 8]);
    }
    function bunker() {
      for (const s of [-1, 1]) section(s * 8.2, 17.45, s * 24.38, 10.51, (len) => {
        box(loam, 0, -2, 0, len, 2.87, 4.66, clay, 0.81);
        course("earth", 0, 0.2);
        for (let j = 0; j < 3; j++) {
          const count = j === 1 ? 5 : 4, l = (len - j * 0.27) / count;
          for (let i = 0; i < count; i++) {
            const foot = 0.73 + j * 1.03;
            bag((i - (count - 1) * 0.5) * l, foot, 0.093 * rand(), l - 0.07);
            course("bag", 0.11 + 0.211 * j + 0.038 * i + (s === 1 ? 0.057 : 0), 0.165, foot);
          }
        }
      });
      const z = 17;
      box(5651239, 0, -2, z, 17.36, 5.8, 6.48, wood, 0.92);
      course("rise", 0.06, 0.4, 4.14);
      for (const side of [-1, 1]) {
        box(1842200, 0, 2.17, z + side * 3.14, 15.1, 1.87, 0.24);
        for (const x of [-7.05, -2.78, 2.78, 7.05]) box(timber, x, -0.5, z + side * 3.37, 0.68, 4.62, 0.71, cut);
        box(11699539, 0, 1.56, z + side * 3.25, 15.87, 0.65, 0.56, cut);
      }
      course("rise", 0.33, 0.17, 4.52);
      for (let j = 0; j < 6; j++) {
        at(
          0,
          4.52,
          z - 3.4 + j * 1.36,
          pi / 2,
          1,
          () => turned(0, 0, 0, 0, [[-8.44, 0.71], [8.62, 0.69, j % 2 ? wood : timber]], 7)
        );
        course("roof", 0.46 + j * 0.057, 0.145);
      }
      for (const x of [-6.55, 6.55]) box(oak, x, 5.08, z, 0.72, 0.41, 8.02, wood);
      course("roof", 0.887, 0.113);
      for (const x of [-8.92, 8.92]) {
        gabion(x, 0.1, z + 1.95, 1.28);
        course("rise", x < 0 ? 0.24 : 0.33, 0.27, 4.32);
      }
    }
    function trench() {
      const corners = [
        [-25.1, 9.32],
        [-21.83, 12.42],
        [-15, 12.38],
        [-10.73, 17.23],
        [-4.81, 17.15],
        [-2.2, 14.46],
        [3.14, 14.63],
        [5.63, 17.39],
        [11.92, 17.13],
        [15.15, 12.12],
        [21.3, 12.15],
        [25, 8.13]
      ];
      const path = [corners[0]];
      for (let j = 1; j < corners.length; j++) {
        const [x, z] = corners[j - 1], [u, v] = corners[j];
        path.push([0.5 * (x + u) + rand() * 0.46 - 0.23, 0.5 * (z + v) + rand() * 0.57 - 0.28], corners[j]);
      }
      earthwork(path, [
        [-4.06, -0.67],
        [-3.22, 0.61, 7623472, 0.34],
        [-2.39, 0.87, 12161633, 0.38],
        [-1.79, 0.25, 6109476, 0.11],
        [1.66, 0.26, 3285788, 0.13],
        [2.09, 1.64, 6964010, 0.37],
        [2.94, 2.16, 11897683, 0.63],
        [3.96, 1.92, 10053694, 0.46],
        [5.62, 0.87, 7820598, 0.61],
        [6.36, -0.67, 6572075]
      ], 0.86);
      course("earth", 0, 0.81);
      for (let j = 1; j < corners.length; j++) {
        const [x, z] = corners[j - 1], [u, v] = corners[j];
        section(x, z, u, v, (len) => {
          const n = Math.floor(len / 1.28);
          for (let i = 0; i < n; i++) {
            const r = 0.3 + rand() * 0.53, pos = len * ((i + 0.5) / n - 0.5);
            const front = rand() > 0.3;
            block(
              ring(5, r),
              pos,
              -0.22,
              front ? 4.35 + 1.33 * rand() : -2.9 - rand(),
              r + (front ? 1.37 : 0.93),
              7491636,
              i % 2 ? 12161632 : 11105608,
              0.58
            );
            course("rise", 0.36 + Math.abs(point(pos, 0, 0)[0]) * 0.013 + i % 3 * 0.059, 0.17, 2.54);
          }
          if (j % 3 === 1) for (const x2 of [-0.89, 0.89])
            box(6109475, x2, 0.18, 1.68, 0.36, 1.68, 0.42, cut);
          if (j % 3 === 1) course("rise", 0.52 + Math.abs(ox) * 0.01, 0.192, 2);
        });
      }
    }
    function crossing(style, length) {
      const stonework = style === 0, timberWork = style === 2;
      const half = length / 2, road = (x) => 1.6 * (1 - (x / half) ** 2);
      function band(x0, x1, top0, top1, bottom0, bottom1, z, w, side, lid = side) {
        const front = z + w / 2, back = z - w / 2;
        const a = point(x0, top0, front), b = point(x1, top1, front);
        const c = point(x1, top1, back), d = point(x0, top0, back);
        const e = point(x0, bottom0, front), f = point(x1, bottom1, front);
        const g2 = point(x1, bottom1, back), h = point(x0, bottom0, back);
        quad(lid, a, b, c, d);
        quad(side, e, f, b, a);
        quad(side, g2, h, d, c);
        quad(side, h, e, a, d);
        quad(side, f, g2, c, b);
        quad(side, e, h, g2, f);
      }
      const count = timberWork ? Math.round(length * 0.75) : stonework ? 18 : 16;
      for (let i = 0; i < count; i++) {
        const x = length * i / count - half, u = length * (i + 1) / count - half;
        const h = road(x), v = road(u);
        band(
          x,
          u,
          h,
          v,
          h - 0.68,
          v - 0.68,
          0,
          9,
          timberWork ? oak : stonework ? brick : slate,
          timberWork ? i % 2 ? timber : 11176289 : stonework ? 13220767 : 12170144
        );
        for (const dir of [-1, 1]) {
          const z = dir * 4.18;
          if (stonework) {
            band(x, u, h + 0.98, v + 0.98, h - 0.1, v - 0.1, z, 0.68, brick, chalk);
          } else {
            const color = timberWork ? wood : steel;
            band(x, u, h + 1.45, v + 1.45, h + 1.18, v + 1.18, z, 0.32, color);
            band(x, u, h - 0.38, v - 0.38, h - 1.12, v - 1.12, z, 0.7, timberWork ? oak : iron);
          }
        }
      }
      if (timberWork) {
        for (let i = 0; i <= 4; i++) {
          const x = (half - 0.68) * (i / 2 - 1), y = road(x);
          box(oak, x, y - 1.35, 0, 1.26, 0.74, 9.68, timber);
          for (const side of [-1, 1]) {
            box(wood, x, -6, side * 3.62, 0.91, 5 + y, 0.92);
            box(oak, x, y - 0.8, side * 4.22, 0.53, 2.48, 0.53, cut);
            const a = side > 0 ? x : x - length / 10, b = side > 0 ? x + length / 10 : x;
            if (a >= -half && b <= half) for (const z of [-3.65, 3.65]) {
              const h = side > 0 ? y - 4.11 : road(a) - 0.77, v = side > 0 ? road(b) - 0.77 : y - 4.11;
              band(a, b, h, v, h - 0.63, v - 0.63, z, 0.57, wood);
            }
          }
        }
        return;
      }
      const spans = stonework ? 3 : 1, steps = stonework ? 8 : 18;
      for (let i = 0; i <= spans; i++) {
        const x = -half + 1.15 + i * (length - 2.3) / spans;
        box(stone, x, -6, 0, 2.26, road(x) + 5.6, 9.35, sandstone, 0.91);
        for (const side of [-1, 1]) {
          box(sandstone, x, road(x) - 0.32, side * 4.21, 1.42, 1.85, 1.08, chalk);
          box(chalk, x, road(x) + 1.5, side * 4.21, 1.57, 0.23, 1.24);
        }
        if (i === spans) continue;
        const width = (length - 2.3) / spans - 1.96;
        let prev;
        for (let j = 0; j <= steps; j++) {
          const a = pi * j / steps, u = x + 0.98 + (1 - Math.cos(a)) * width * 0.5;
          const rise = road(u) - 1.68 - (1 - Math.sin(a)) * (stonework ? 3.32 : 3.95);
          if (prev) {
            band(prev.x, u, road(prev.x) - 0.55, road(u) - 0.55, prev.y, rise, 0, 8.49, stonework ? stone : slate);
            for (const z of [-4.23, 4.23]) {
              band(
                prev.x,
                u,
                prev.y + 0.64,
                rise + 0.64,
                prev.y - 0.06,
                rise - 0.06,
                z,
                0.71,
                stonework ? j % 2 ? sandstone : chalk : 4479335
              );
            }
          }
          prev = { x: u, y: rise };
        }
      }
      if (!stonework) for (let i = -4; i <= 4; i++) for (const side of [-1, 1]) {
        const x = i * (half - 1.4) / 5;
        box(steel, x, road(x) - 0.31, side * 4.18, 0.39, 1.83, 0.45, brass);
      }
    }
    switch (kind) {
      case "small_fortress":
        at(0, 0, 0, bearing[kind], 1, small);
        break;
      case "fortress":
        at(0, 0, 0, bearing[kind], 1, () => bastions(false));
        break;
      case "large_fortress":
        at(0, 0, 0, bearing[kind], 1, () => bastions(true));
        break;
      case "coastal_fort":
        group.scale.setScalar(gunScale);
        coast();
        break;
      case "fence":
        detached(fence);
        break;
      case "bunker":
        detached(bunker);
        break;
      case "trench":
        detached(trench);
        break;
      case "bridge":
        crossing(seed, level);
        break;
      default:
        return group;
    }
    if (sections.length) group.userData.sections = sections;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(coords, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(tints, 3));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    mesh.castShadow = mesh.receiveShadow = true;
    group.name = kind;
    group.add(mesh);
    if (runs.length) sites.set(group, { runs, T: THREE });
    return group;
  }
  function bridge(THREE, style = 0, length = 32) {
    return build(THREE, "bridge", style, length);
  }
  const sites = /* @__PURE__ */ new WeakMap();
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const smooth = (x) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  };
  function poseWork(group, { progress = 1, workers, t }, height) {
    var _a;
    const w = sites.get(group);
    if (!w) return;
    const mesh = group.children[0], g = mesh.geometry, p = g.attributes.position, xyz = p.array;
    if (!w.flat) {
      w.flat = xyz.slice();
      g.computeBoundingSphere();
      g.boundingSphere.radius += 9;
      p.setUsage(w.T.DynamicDrawUsage);
    }
    if (w.progress === progress && progress === 1) return;
    w.progress = progress;
    const origin = group.position, fit = group.userData.fit;
    const foot = height(origin.x, origin.z);
    const ground = (x, z) => height(origin.x + x, origin.z + z) - foot;
    const floor = (x, z) => Math.min(2.4, Math.max(-2.4, ground(x, z)));
    let first = 0;
    for (const { kind, start, span, end, base, side } of w.runs) {
      const u = smooth((progress - start) / span), v = 1 - u;
      if (u === 0) xyz.fill(0, first, end);
      else for (let i = first; i < end; i += 3) {
        let x = w.flat[i], y = w.flat[i + 1], z = w.flat[i + 2], slide = 0;
        if (progress < 1) {
          if (kind === "earth") {
            const delay = 36e-4 * Math.abs(side.nz * x - side.nx * z) + 0.027 * Math.max(0, y);
            y -= (1 - smooth((progress - delay) / span)) * Math.max(0, y + 0.24);
          } else if (kind === "stake") {
            y -= 6.9 * v;
            slide = 2.45 * base * v;
          } else if (kind === "bag") {
            y -= v * (base + 1.69) - 1.81 * Math.sin(pi * u);
            slide = -v * 2.5;
          } else if (kind === "roof") {
            y -= v * 6.25;
            slide = -v * 1.7;
          } else y -= v * base;
          x += side.nx * slide * fit;
          z += side.nz * slide * fit;
        }
        xyz[i] = x;
        xyz[i + 1] = y + floor(x, z);
        xyz[i + 2] = z;
      }
      first = end;
    }
    mesh.visible = progress > 0;
    p.needsUpdate = true;
    g.computeVertexNormals();
    if (!w.shaded && progress === 1 && window.GloryAtlas) {
      const world = new Float32Array(xyz.length), color = g.attributes.color;
      for (let i = 0; i < xyz.length; i += 3) {
        world[i] = origin.x + xyz[i];
        world[i + 1] = origin.y + xyz[i + 1];
        world[i + 2] = origin.z + xyz[i + 2];
      }
      GloryAtlas.shelter(world, color.array, 0, world.length, origin);
      color.needsUpdate = w.shaded = true;
    }
    if (progress > 0 && progress < 1 && (workers == null ? void 0 : workers.length)) {
      (_a = w.tools) != null ? _a : w.tools = implementsAtSite(w.T, group);
      w.tools.animate(workers, t, progress, floor, ground);
    } else if (w.tools) {
      w.tools.dispose();
      delete w.tools;
    }
  }
  function implementsAtSite(T, group) {
    const fence = group.name === "fence", bunker = group.name === "bunker", fit = group.userData.fit;
    const reachRadius = reach[group.name];
    const matrix = new T.Matrix4(), tint = new T.Color();
    const batches = [];
    function batch(geo, color, count) {
      const mesh = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ color }), count);
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.receiveShadow = true;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      batches.push(mesh);
      group.add(mesh);
      return mesh;
    }
    const pegs = fence || bunker ? batch(new T.CylinderGeometry(0.96, 1, 1, 8), timber, 8) : null;
    const bags = bunker ? batch(new T.IcosahedronGeometry(1, 1), 12887147, 8) : null;
    const debris = batch(new T.DodecahedronGeometry(1, 0), 16777215, 80);
    if (pegs) pegs.castShadow = true;
    if (bags) bags.castShadow = true;
    function put(mesh, x, y, z, sx, sy, sz, color) {
      if (mesh.count >= mesh.instanceMatrix.count) return;
      matrix.makeScale(sx, sy, sz);
      matrix.setPosition(x, y, z);
      if (color) mesh.setColorAt(mesh.count, tint.setHex(color));
      mesh.setMatrixAt(mesh.count++, matrix);
    }
    function animate(workers, t, progress, floor, ground) {
      for (const mesh of batches) mesh.count = 0;
      const done = 1 - smooth((progress - 0.984) / 0.016);
      for (const { x, z, scale, index, nx, nz, side = 1, type = group.name } of workers) {
        const hammer = type === "fence", bag = type === "bunker";
        const { x: reach2, y, z: offset, cycle, phase, age: landed } = GloryFoot.contact(type, t, index);
        const base = ground(x, z) - 0.18, py = base + y * scale;
        const px = x + (nx * reach2 - nz * offset) * scale, pz = z + (nz * reach2 + nx * offset) * scale;
        if (hammer) {
          const bed = floor(px, pz) - 0.36;
          const top = (py - bed) * smooth(progress / 0.04) * done;
          put(pegs, px, bed + top / 2, pz, 0.74 * fit, top, 0.74 * fit);
        } else if (bag && cycle >= 0) {
          const k = done * smooth(landed / 0.07);
          put(bags, px, py - (1 - k) * 1.25, pz, (nx ? 4.5 : 8) * scale, 3.7 * scale * k, (nx ? 8 : 4.5) * scale);
        }
        if (cycle < 0) continue;
        const throwing = type === "trench" && phase >= 0.5;
        const age = throwing ? (phase - 0.5) / 0.41 : bag ? landed / 0.21 : phase / 0.31;
        if (age < 0 || age >= 1) continue;
        const arc = 4 * age * (1 - age);
        for (let j = 0; j < 9; j++) {
          const angle = j * 2.394 + cycle + index;
          const r = Math.sin(angle * 13) * 0.5 + 0.5;
          const speed = age * (1.42 + r * 2.49) * fit;
          const range = 44 * scale + age * 3 * fit;
          const u = (throwing ? x + nx * range + nz * 4 * side * scale : px) + Math.cos(angle) * speed;
          const v = (throwing ? z + nz * range - nx * 4 * side * scale : pz) + Math.sin(angle) * speed;
          const h = (throwing ? base + 18 * scale : py) * (1 - age) + floor(u, v) * age + arc * (1.12 + r * 2.41);
          const radius = done * (1 - age) * (0.13 + 0.44 * r) * (throwing ? 1.38 : 1) * fit;
          const limit = fit * reachRadius - 1.7 * radius;
          const k = Math.min(1, limit / (Math.hypot(u, v) || 1));
          put(
            debris,
            u * k,
            h,
            v * k,
            radius,
            radius * (hammer ? 0.37 : 0.84),
            radius * (hammer ? 1.7 : 1),
            hammer ? j % 2 ? cut : wood : bag ? 12952946 : j % 2 ? clay : 6705210
          );
        }
      }
      for (const mesh of batches) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
    function dispose() {
      for (const m of batches) {
        group.remove(m);
        m.dispose();
        m.geometry.dispose();
        m.material.dispose();
      }
    }
    return { animate, dispose };
  }
  return { build, bridge, poseWork, faces, fitBank, dryRadius, mountainLevel };
})();
