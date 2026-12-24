"use strict";
window.GloryNature = (() => {
  const broad = [5335374, 5926736, 6518353, 6846806];
  const fir = [4349516, 4809805, 5138254];
  const rock = [10657170, 9406846, 12038561, 7960944, 6908260];
  const palette = /* @__PURE__ */ new Map();
  const oak = [[0.26, 0.48, 0.34, -0.48], [0.49, 1, 0.68, 0.16], [0.76, 0.9, 0.96, 0.64], [0.92, 0.54, 1.09, 0.94]];
  const spruce = [[0.13, 0.76, 0.45, -0.14], [0.29, 1, 0.66, 0.37], [0.61, 0.73, 0.88, 0.54], [0.88, 0.36, 1, 0.73]];
  const youngSpruce = spruce.slice(1);
  const shrub = [[0.02, 0.75, 0.48, 0.08], [0.43, 1, 0.74, 0.48], [0.84, 0.69, 1, 0.86]];
  function build(T, kind, seed, accept, continental = false) {
    let key = (Math.imul(seed + 91, 1274126177) ^ 1365458477) >>> 0;
    const rnd = () => {
      key ^= key << 13;
      key ^= key >>> 17;
      key ^= key << 5;
      return (key >>> 0) / 4294967296;
    };
    const pick = (a) => a[Math.floor(rnd() * a.length)], tau = Math.PI * 2;
    const pos = [], colors = [], shading = [], group = new T.Group();
    function face(a, b, c, hue, light = 1) {
      if (!palette.has(hue)) palette.set(hue, new T.Color(hue));
      const t = palette.get(hue);
      for (const v of [a, b, c]) {
        pos.push(v[0], v[1], v[2]);
        shading.push(v[4] || 0, v[5] || 0, v[6] || 0);
        const f = v[3] * light;
        colors.push(t.r * f, t.g * f, t.b * f);
      }
    }
    function crag(x, z, r, hue) {
      const start = rnd() * tau, peak = [x + (rnd() - 0.5) * r * 0.7, r - 0.41, z + (rnd() - 0.5) * r * 0.7, 1.27];
      const rim = [], base = [];
      for (const row of [base, rim]) {
        const top = row === rim;
        for (let k = 0; k < 7; k++) {
          const a = start + tau * k / 7 + (top ? 0.26 : 0), size = r * (0.74 + 0.52 * rnd()) * (top ? 0.93 : 0.8);
          const h = (top ? 0.61 : -0.06) + 0.18 * (rnd() - 0.5);
          row.push([x + Math.cos(a) * size, h * r - 0.41, z + Math.sin(a) * size * 0.68, top ? 0.93 : 0.26]);
        }
      }
      for (let i = 0; i < 7; i++) {
        const j = (i + 1) % 7;
        face(base[i], rim[i], base[j], hue, 0.88 + 0.24 * rnd());
        face(base[j], rim[i], rim[j], hue, 0.88 + 0.24 * rnd());
        face(rim[i], peak, rim[j], hue, 0.88 + 0.24 * rnd());
      }
    }
    function bole(x, z, h, r, drift, a) {
      const base = [], fork = [], bark = 7493437;
      for (let i = 0; i < 5; i++) {
        const dx = Math.cos(a + tau * i / 5), dz = Math.sin(a + tau * i / 5);
        base.push([x + dx * h * 0.049, -0.35, z + dz * h * 0.049, 0.63]);
        fork.push([x + drift * 0.48 + dx * h * 0.026, h * 0.55, z + dz * h * 0.026, 0.83]);
      }
      for (let i = 0; i < 5; i++) {
        const j = (i + 1) % 5;
        face(base[i], fork[i], base[j], bark);
        face(base[j], fork[i], fork[j], bark);
      }
      for (const side of [-1, 1]) {
        const bough = [x + drift * 0.66 + side * Math.cos(a) * r * 0.79, h * (0.63 + side * 0.084), z + side * Math.sin(a) * r * 0.79, 0.68];
        const ring = [];
        for (let i = 0; i < 3; i++) {
          const t = a + tau * i / 3;
          ring.push([x + drift * 0.31 + Math.cos(t) * h * 0.032, h * (0.22 + 0.057 * side), z + Math.sin(t) * h * 0.032, 0.77]);
        }
        for (let i = 0; i < 3; i++) face(ring[i], bough, ring[(i + 1) % 3], bark);
      }
    }
    function tree(x, z, h, r, hue, shape) {
      const profile = continental ? shape.slice(1) : shape === spruce && h < 6 ? youngSpruce : shape;
      const sides = continental ? 5 : shape === oak ? h < 6.8 ? 8 : 10 : profile === youngSpruce ? 6 : 7;
      const start = rnd() * tau, phase = rnd() * tau;
      const drift = (rnd() - 0.5) * r * 0.42, aspect = 0.82 + 0.24 * rnd();
      if (shape !== shrub) {
        const trunk = [x, 0.63 * h, z, 0.85], s = h * 0.057;
        const a = [x - s, -0.35, z - s, 0.59], b = [x + s, -0.35, z - s, 0.59], c = [x, -0.35, z + s, 0.54];
        face(a, trunk, b, 6376760);
        face(b, trunk, c, 6376760);
        face(c, trunk, a, 6376760);
      }
      crown(x, z, h, r, hue, profile, sides, start, phase, drift, aspect, 0);
    }
    function crown(x, z, h, r, hue, profile, sides, start, phase, drift, aspect, lift) {
      let last;
      for (const [height, spread, light, up] of profile) {
        const row = [];
        for (let k = 0; k < sides; k++) {
          const a = start + tau * k / sides + height * 0.41, dx = Math.cos(a), dz = Math.sin(a);
          const lobe = 0.1 * Math.sin(3 * a + phase) + 0.07 * Math.sin(5 * a + start);
          const radius = r * spread * (1 + lobe * (lift ? 1.33 : 1) + 0.13 * (rnd() - 0.5));
          const y = h * (lift + (1 - lift) * (height + 0.34 * lobe + 0.103 * (rnd() - 0.5)));
          const side = Math.sqrt(1 - up * up);
          row.push([
            x + drift * height + dx * radius,
            y,
            z + dz * radius * aspect,
            light * (0.96 + 0.08 * rnd()),
            dx * side,
            up,
            dz * side
          ]);
        }
        if (!last && lift) {
          const base = [x + drift * 0.43, h * (lift - 0.053), z, 0.31, 0, -1, 0];
          for (let k = 0; k < sides; k++) face(row[k], row[(k + 1) % sides], base, hue);
        }
        if (last) for (let k = 0; k < sides; k++) {
          const m = (k + 1) % sides;
          face(last[k], row[k], last[m], hue);
          face(last[m], row[k], row[m], hue);
        }
        last = row;
      }
      const top = [x + drift, h, z, 1.11, 0, 1, 0];
      for (let k = 0; k < sides; k++) face(last[k], top, last[(k + 1) % sides], hue);
    }
    function stand(x, z, angle, count, shape, height) {
      const pine = shape === spruce, step = height * (pine ? 0.53 : 0.79);
      const hue = pick(pine ? fir : broad);
      for (let j = 0; j < count; j++) {
        const offset = j - (count - 1) / 2, run = offset * step, across = (rnd() - 0.5) * step;
        const h = height * (0.97 - 0.7 * Math.abs(offset) / count + 0.18 * rnd());
        tree(
          x + Math.cos(angle) * run - Math.sin(angle) * across,
          z + Math.sin(angle) * run + Math.cos(angle) * across,
          h,
          h * (pine ? 0.42 : 0.78),
          hue,
          shape
        );
      }
    }
    function grove() {
      const stems = group.userData.stems = [];
      const start = tau * rnd(), count = 6 + (rnd() * 3 | 0), tint = rnd() * 2 | 0;
      const sizes = continental ? [2, 1, 1] : [3, 2, count - 5], arcs = [start, start + 1.53 + 0.55 * rnd(), start + 3.3 + 1.13 * rnd()];
      for (let i = 0; i < 3; i++) {
        const n = sizes[i], step = 0.305 + 0.088 * rnd();
        const green = pick(fir), hue = broad[tint + (rnd() * 2 | 0)];
        for (let j = 0; j < n; j++) {
          const side = j - (n - 1) * 0.5, t = arcs[i] + side * step + 0.063 * (rnd() - 0.5);
          const d = 23.5 + 5.25 * rnd(), x = d * Math.cos(t), z = d * Math.sin(t);
          if (accept && !accept(x, z)) continue;
          const pine = kind === "pine" || kind === "forest" && rnd() < 0.14;
          const h = (pine ? 20.7 : 18.5) + rnd() * 4.9 - 3.1 * Math.abs(side) - i * 0.84;
          const r = Math.min(h * ((pine ? 0.23 : 0.33) + 0.032 * rnd()), d - 18.1);
          const a = rnd() * tau, k = pos.length / 3;
          if (continental) {
            if (kind === "palm") palm(x, z, h, tau * rnd());
            else tree(x, z, h, r, pine ? green : hue, pine ? spruce : oak);
            stems.push({ x, z, h, r: kind === "palm" ? h * 0.52 : r, start: k, end: pos.length / 3 });
            continue;
          }
          if (kind === "palm") palm(x, z, h, tau * rnd());
          else if (pine) firTree(x, z, h, r, green, a);
          else {
            const drift = (rnd() - 0.5) * r * 0.4, splay = r * 0.79;
            bole(x, z, h, r, drift, a);
            crown(x, z, h, r, hue, oak, 8, a, t, drift, 0.87 + 0.18 * rnd(), 0.364);
            crown(
              x + Math.cos(a) * splay,
              z + Math.sin(a) * splay,
              h * (0.78 + 0.105 * rnd()),
              r * 0.59,
              broad[tint + 1],
              shrub,
              6,
              a + 1,
              t + 1,
              drift,
              0.91,
              0.585
            );
            crown(
              x - Math.cos(a) * splay,
              z - Math.sin(a) * splay,
              h * (0.67 + 0.12 * rnd()),
              r * 0.54,
              hue,
              shrub,
              5,
              a + 2,
              t + 2,
              drift,
              0.94,
              0.645
            );
          }
          const brush = kind === "palm" ? 8883282 : pine ? 6649170 : 7767628;
          const l = a + 1.8, bx = x + 2.88 * Math.cos(l), bz = z + 2.88 * Math.sin(l);
          if (rnd() < 0.7 && (!accept || accept(bx, bz))) {
            const s = 1.64 + rnd() * 0.8;
            crown(bx, bz, s, s * 1.04, brush, shrub, 6, t, l, 0.17, 0.71, 0);
          }
          for (let tuft = 0; tuft < 3; tuft++) {
            const v = tuft * 2.4 + l, gx = x + 2.4 * Math.cos(v), gz = z + 2.4 * Math.sin(v);
            for (let j2 = 0; j2 < 3; j2++) {
              const b = v + j2 * 2.4, c = Math.cos(b), s = Math.sin(b);
              face(
                [gx + 0.33 * s, -0.23, gz - 0.33 * c, 0.4],
                [gx + 1.13 * c, 0.69 + rnd(), gz + 1.13 * s, 1.3],
                [gx - 0.33 * s, -0.23, gz + 0.33 * c, 0.47],
                brush
              );
            }
          }
          stems.push({ x, z, h, r: kind === "palm" ? h * 0.52 : r, start: k, end: pos.length / 3 });
        }
      }
    }
    function firTree(x, z, h, r, hue, a) {
      shaft([[x, -0.45, z, 0.67, 0.6], [x, h * 0.35, z, 0.46, 0.83], [x, h * 0.78, z, 0.23, 0.78]], 7295287, 5);
      for (let j = 0; j < 3; j++) {
        const b = 0.27 + 0.174 * j, shift = 0.26 * j, point = [x - shift, (b + 0.38) * h, z, 1.13, 0, 1, 0];
        const rim = [], shoulder = [];
        for (let k = 0; k < 8; k++) {
          const t = a + 0.42 * j + tau * k / 8, u = Math.cos(t), v = Math.sin(t);
          const d = r * (1 - 0.232 * j) * ((k % 2 ? 0.68 : 0.92) + 0.2 * rnd());
          rim.push([x + u * d - shift, (b + 0.065 * rnd()) * h, z + v * d, 0.45 + 0.1 * j, u, 0.24, v]);
          shoulder.push([x + 0.55 * u * d - shift, (b + 0.113 + 0.032 * rnd()) * h, z + 0.55 * v * d, 0.79 + 0.11 * j, u, 0.49, v]);
        }
        for (let k = 0; k < 8; k++) {
          const l = (k + 1) % 8;
          face(rim[k], shoulder[k], rim[l], hue);
          face(rim[l], shoulder[k], shoulder[l], hue);
          face(shoulder[k], point, shoulder[l], hue);
          const t = a + 0.42 * j + tau * (k + 0.46) / 8, d = r * (1 - 0.232 * j);
          const tip = [
            x + 1.09 * d * Math.cos(t) - shift,
            (b - 0.036 - 0.04 * Math.cos(k * 6.9 + a)) * h,
            z + 1.09 * d * Math.sin(t),
            0.67 + 0.1 * j,
            Math.cos(t),
            0.25,
            Math.sin(t)
          ];
          face(shoulder[k], rim[k], tip, hue, 0.84);
          face(shoulder[k], tip, shoulder[l], hue, 0.91);
          face(shoulder[l], tip, rim[l], hue, 0.85);
        }
      }
    }
    function shaft(points, hue, sides) {
      let last;
      const a = tau * rnd();
      for (const [x2, y2, z2, r2, shade] of points) {
        const row = [];
        for (let j = 0; j < sides; j++) {
          const t = a + tau * j / sides, dx = Math.cos(t), dz = Math.sin(t);
          row.push([x2 + r2 * dx, y2, z2 + r2 * dz, shade, dx, 0.22, dz]);
        }
        if (last) for (let j = 0; j < sides; j++) {
          const k = (j + 1) % sides;
          face(last[j], row[j], last[k], hue);
          face(last[k], row[j], row[k], hue);
        }
        last = row;
      }
      const [x, y, z, r] = points.at(-1), cap = [x, y + r * 0.58, z, 1.13, 0, 1, 0];
      for (let j = 0; j < sides; j++) face(last[j], cap, last[(j + 1) % sides], hue);
    }
    function palm(x, z, h, angle) {
      const dx = h * 0.19 * Math.cos(angle), dz = h * 0.19 * Math.sin(angle);
      const u = x + dx, v = z + dz;
      shaft([[x, -0.5, z, 0.77, 0.53], [x + 0.37 * dx, h * 0.6, z + 0.37 * dz, 0.47, 0.9], [u, h, v, 0.62, 0.65]], 10053954, 5);
      const crown2 = [u, h, v, 0.48, 0, 1, 0], green = pick([6848065, 6586951, 8227146]);
      for (let i = 0; i < 8; i++) {
        const a = angle + i * 2.39996, s = Math.sin(a), c = Math.cos(a);
        const length = h * (0.53 + 0.13 * rnd() - 0.024 * i), rise = h * (0.09 + i * 0.03);
        const leaflet = (run, w, y, tint) => [u + length * (c * run - s * w), h + y, v + length * (s * run + c * w), tint];
        const mid = leaflet(0.42, 0, rise, 1.2), tip = leaflet(1, 0, rise - 0.48 * h + 0.12 * h * rnd(), 0.69);
        for (const side of [-1, 1]) {
          const l = leaflet(0.37, 0.18 * side, rise - 0.72, 0.91);
          const outer = leaflet(0.76, 0.117 * side, rise - h * 0.18, 0.82);
          const edge = leaflet(0.72, 0, rise - h * 0.093, 1.16);
          for (const [b, c2, d] of [[crown2, l, mid], [mid, l, outer], [mid, outer, edge], [edge, outer, tip]])
            face(b, side > 0 ? c2 : d, side > 0 ? d : c2, i === 0 ? 9928780 : green);
        }
      }
    }
    function cactus(x, z, h, angle) {
      const green = pick([7503681, 7899464, 7373896]);
      const dx = Math.cos(angle), dz = Math.sin(angle), r = h * 0.117;
      shaft([[x, -0.41, z, r * 0.86, 0.55], [x, h - r, z, r, 1.05]], green, 6);
      for (const side of [-1, 1]) {
        const tip = h * (0.63 + 0.22 * rnd()), base = h * (side === 1 ? 0.23 : 0.33);
        const reach = side * h * (0.24 + 0.066 * rnd());
        const at = (t, y, radius, shade) => [x + reach * t * dx, y, z + reach * t * dz, radius, shade];
        shaft([
          at(0, base, r * 0.7, 0.61),
          at(0.94, base + 0.18 * h, r * 0.76, 0.85),
          at(1, tip, r * 0.68, 1.07)
        ], green, 5);
      }
    }
    function dune(x, z, span, h, tone) {
      let last;
      const phase = tau * rnd();
      for (let i = 0; i <= 10; i++) {
        const t = i * 0.2 - 1, k = 1 - t * t, crest = z + span * (0.52 * t * t + 0.072 * Math.sin(6 * t + phase));
        const row = [], width = 0.32 + 0.68 * k, curve = 5 * t + phase, wind = 1 + 0.068 * Math.cos(curve);
        const slope = h / span * (-2 * t * wind - 0.34 * k * Math.sin(curve));
        const bend = 1.04 * t + 0.432 * Math.cos(6 * t + phase);
        for (const [depth, y, shade, grade] of [
          [-1.61, 0, 0.72, 0.22],
          [-0.71, 0.56, 0.96, 0.62],
          [0, 1, 1.24, 0.06],
          [0.46, 0.55, 0.79, -1.15],
          [0.8, 0, 0.64, -0.63]
        ]) {
          const dz = grade * k * wind / width, dx = y * slope - (bend - 1.36 * t * depth * h / span) * dz;
          const up = 1 / Math.hypot(dx, 1, dz);
          row.push([x + span * t, h * k * y * wind - 0.51, crest + depth * h * width, shade, -dx * up, up, -dz * up]);
        }
        if (last) for (let j = 0; j < 4; j++) {
          face(last[j], last[j + 1], row[j], tone);
          face(row[j], last[j + 1], row[j + 1], tone);
        }
        last = row;
      }
    }
    if (kind === "forest" || kind === "pine" || kind === "palm") {
      grove();
    } else if (kind === "cactus") {
      const angle = tau * rnd(), n = 2 + (rnd() > 0.53 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const t = angle + (tau * i + 0.42 * rnd()) / n, r = 7.1 + 5 * rnd(), x = Math.cos(t) * r, z = Math.sin(t) * r;
        cactus(x, z, 9.67 - i * 1.75 + 1.65 * rnd(), t);
      }
    } else if (kind === "desert") {
      const sand = pick([13874815, 13941383, 13677179]);
      dune(1, -6, 14 + 5 * rnd(), 6.2 + 1.9 * rnd(), sand);
      dune(-6 + 9 * rnd(), 6, 8 + 6 * rnd(), 3.6 + 1.6 * rnd(), sand);
    } else if (kind === "timberline") {
      stand(0, 0, rnd() * tau, 3 + (rnd() * 2 | 0), spruce, 4.2 + 1.2 * rnd());
    } else if (kind === "brush") {
      stand(0, 0, rnd() * tau, 2 + (rnd() * 2 | 0), shrub, 2.25 + 1.4 * rnd());
    } else {
      for (let j = 0; j < (continental ? 4 : 20); j++) {
        const t = rnd() * tau, r = Math.sqrt(rnd()) * 15, size = 0.55 + rnd() * 1.08;
        crag(r * Math.cos(t), r * Math.sin(t), size, pick(rock));
      }
      const axis = rnd() * tau;
      for (let j = 0; j < (continental ? 1 : 3); j++) {
        const t = axis + j * tau / 3 + 0.6 * rnd(), r = 16 + 6 * rnd(), count = 4 + (rnd() * 3 | 0);
        const shape = j === 0 ? spruce : oak, hue = pick(j === 0 ? fir : broad);
        for (let i = 0; i < count; i++) {
          const angle = t + i * 2.4, offset = 2.44 * Math.sqrt(i);
          const h = 5.6 - i * 0.39 + rnd();
          tree(
            r * Math.cos(t) + Math.cos(angle) * offset,
            r * Math.sin(t) + Math.sin(angle) * offset,
            h,
            h * (j === 0 ? 0.4 : 0.57),
            hue,
            shape
          );
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.userData.canopy = shading;
    group.add(new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true })));
    group.userData.rooted = true;
    return group;
  }
  return { build };
})();
