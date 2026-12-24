(function(root) {
  "use strict";
  const pennants = { gbr: 12791349, fra: 3499942, spa: 16034850, aus: 12003365, pru: 3422018 };
  const plans = {
    privateer: {
      length: 34,
      beam: 4.7,
      deck: 4.25,
      portCount: 7,
      gunDecks: [0.63],
      spars: [[-6.7, 29.8, 8.2, 2], [6.5, 25.8, 7.27, 2]],
      linen: [10709565, 15056772, 16770740]
    },
    frigate: {
      length: 41,
      beam: 5.73,
      deck: 5.84,
      portCount: 12,
      gunDecks: [0.65],
      spars: [[-13.2, 27.2, 6.4, 2], [-1.75, 37.7, 9.78, 3], [11.25, 32.6, 8.07, 2]],
      linen: [11372900, 16051156, 16776688]
    },
    battleship: {
      length: 45,
      beam: 6.98,
      deck: 8.08,
      portCount: 14,
      gunDecks: [0.273, 0.5, 0.735],
      spars: [[-14.42, 30.8, 7.59, 3], [-1.7, 40.4, 10.58, 4], [12.7, 36.4, 9.1, 3]],
      linen: [11306324, 16246206, 16775145]
    },
    ironclad: { length: 46.5, beam: 6.86, deck: 2.43, spars: [] },
    transport: { length: 33.3, beam: 5.4, deck: 4.63, spars: [[-8.8, 22.63, 5.95, 0], [4.34, 29.35, 8.65, 2]], linen: [10051640, 16110996, 16773060] }
  };
  const tau = Math.PI * 2;
  const point = (p, v, s = 1) => [p[0] + v[0] * s, p[1] + v[1] * s, p[2] + v[2] * s];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  function normal(v) {
    const m = Math.hypot(...v);
    return v.map((x) => x / m);
  }
  function build(T, profile, owner, transport = false, moored = false) {
    const parts = String(profile || "").toLowerCase().split(".");
    const country = (owner || parts[2] || "gbr").split(".").pop();
    const trim = pennants[country] || 9454394;
    const fit = transport ? "transport" : Object.keys(plans).find((name) => name !== "transport" && parts.includes(name)) || "frigate";
    const { beam, deck, portCount, gunDecks, spars, linen } = plans[fit];
    const heavy = fit === "battleship", steam = fit === "ironclad", cutter = fit === "privateer";
    const companies = transport ? 1 + Math.min(2, Math.max(0, parseInt(parts[parts.length - 1], 10) || 0)) : 1;
    const length = plans[fit].length + (companies - 1) * 2;
    const bow = length * 0.5, tail = -bow;
    const brass = 14856541, black = 1383201, wood = 6961443, oak = 10049846, rope = 3155230;
    const positions = [], colors = [], guns = [], palette = /* @__PURE__ */ new Map();
    function tri(a, b, c, tint) {
      positions.push(...a, ...b, ...c);
      if (!palette.has(tint)) palette.set(tint, new T.Color(tint).toArray());
      const color = palette.get(tint);
      colors.push(...color, ...color, ...color);
    }
    function quad(a, b, c, d, tint, both = false) {
      tri(a, b, c, tint);
      tri(a, c, d, tint);
      if (both) {
        tri(c, b, a, tint);
        tri(d, c, a, tint);
      }
    }
    function box(x, y, z, w, h, d, tint, yaw = 0) {
      const cs = Math.cos(yaw), sn = Math.sin(yaw);
      const corners = (sy) => [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([sx, sz]) => [x + (cs * w * sx - sn * d * sz) / 2, y + sy * h / 2, z + (sn * w * sx + cs * d * sz) / 2]);
      const top2 = corners(1), bottom = corners(-1);
      quad(...top2, tint);
      quad(...bottom.slice().reverse(), tint);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        quad(bottom[i], bottom[j], top2[j], top2[i], tint);
      }
    }
    function rod(a, b, r, tint, r2 = r, sides = 4) {
      const axis = normal(point(b, a, -1)), v = normal(cross(axis, Math.abs(axis[1]) < 0.85 ? [0, 1, 0] : [0, 0, 1])), w = cross(axis, v);
      const radial = (i) => point(v.map((x) => x * Math.cos(i * tau / sides)), w, Math.sin(i * tau / sides));
      let prev = radial(0);
      for (let i = 1; i <= sides; i++) {
        const next = radial(i);
        quad(point(a, prev, r), point(a, next, r), point(b, next, r2), point(b, prev, r2), tint);
        if (sides >= 6) tri(b, point(b, prev, r2), point(b, next, r2), tint);
        prev = next;
      }
    }
    function mountGun(base, muzzle, breech, lip, row) {
      const axis = normal(point(muzzle, base, -1)), at = (d) => point(muzzle, axis, -d);
      const start = positions.length, sides = steam ? 8 : 6;
      rod(base, at(lip * 0.48), breech, steam ? 3816513 : 3356228, lip * 0.83, sides);
      rod(at(lip * 0.63), at(0.016), lip, steam ? 9074504 : 5263706, lip * 0.97, sides);
      rod(at(0.022), muzzle, lip * 0.66, 593168, lip * 0.65, sides);
      const [x, y, z] = muzzle, [dx, dy, dz] = axis;
      guns.push({ x, y, z, dx, dy, dz, row, start, end: positions.length });
    }
    const stay = (a, b, r = 0.064) => rod(a, b, r, rope, r, 3);
    const line = (a, b, tint, r = 0.065) => rod(a, b, r, tint, r, 3);
    const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    const rail = steam ? 2370360 : 6829599;
    const stations = steam ? [0.036, 0.653, 0.936, 0.995, 1, 1, 1, 0.975, 0.841, 0.48, 0.018] : transport ? [0.349, 0.798, 0.96, 0.998, 1, 0.997, 0.968, 0.908, 0.725, 0.398, 0.011] : cutter ? [0.35, 0.717, 0.865, 0.993, 0.998, 1, 0.927, 0.81, 0.624, 0.31, 0.012] : [0.452, 0.745, 0.903, 0.958, 0.994, 1, 0.988, 0.944, 0.83, 0.548, 0.013];
    function half(x) {
      const t = Math.max(0, Math.min(10, (x / bow + 1) * 5)), i = Math.floor(t), u = t - i;
      const a = stations[Math.max(0, i - 1)], b = stations[i], c = stations[Math.min(10, i + 1)], d = stations[Math.min(10, i + 2)];
      return beam * (b + u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (-a + 3 * b - 3 * c + d))) * 0.5);
    }
    const sheer = (x) => (steam ? 0.39 : x < 0 ? 2.23 : 1.86) * Math.pow(Math.abs(x / bow), 3.38);
    const edge = (x, y, s, k) => [x + (x > 0 ? 1.82 : -1.69) * Math.pow(x / bow, 6) * y, y * deck + Math.max(0, y) * sheer(x), s * half(x) * k];
    const bands = steam ? [
      [-0.75, 0.75, 0],
      [0.08, 0.944, 7353386],
      [0.18, 0.989, 11298880],
      [0.34, 1, 1515049],
      [0.65, 0.995, 3356999],
      [0.77, 0.986, 1514016],
      [0.84, 1, 8885145],
      [1, 0.951, 2107954]
    ] : heavy ? [
      [-0.34, 0.716, 0],
      [0.07, 0.899, 8861473],
      [0.148, 0.971, black],
      [0.18, 0.989, 8998952],
      [0.35, 1, 14725467],
      [0.412, 1, black],
      [0.438, 0.99, 10050340],
      [0.567, 0.97, 15055210],
      [0.646, 0.954, black],
      [0.67, 0.948, 8672040],
      [0.813, 0.919, 15320190],
      [0.9, 0.883, black],
      [0.928, 0.885, brass],
      [0.976, 0.87, 6890516],
      [1, 0.865, brass]
    ] : transport ? [
      [-0.53, 0.723, 0],
      [0.105, 0.912, 9388071],
      [0.223, 0.961, 3415831],
      [0.364, 0.985, 7813397],
      [0.424, 1, 10574630],
      [0.489, 1, 3679517],
      [0.556, 0.99, brass],
      [0.763, 0.971, 2642766],
      [0.813, 0.96, 1256498],
      [0.895, 0.946, 13735491],
      [0.956, 0.945, wood],
      [1, 0.939, 16632938]
    ] : [
      [-0.48, 0.688, 0],
      [0.079, 0.912, 9451036],
      [0.131, 0.953, 11823666],
      [0.188, 0.973, 1643799],
      [0.272, 0.985, 3023392],
      [0.341, 1, 1513759],
      [0.394, 1, 6306345],
      [0.471, 0.996, 1316896],
      [0.506, 0.99, 11763765],
      [0.777, 0.951, cutter ? 14196049 : 16042886],
      [0.805, 0.943, 9527338],
      [0.905, 0.926, 1187887],
      [0.944, 0.927, brass],
      [0.98, 0.918, 7875092],
      [1, 0.904, 1183244]
    ];
    const plank = steam ? [7493446, 8876901, 9468267, 8809303, 9007709] : [7356970, 10316352, 12486738, 11762503, 11237186, 9856057, 11960659, 13868389];
    const planks = [...plank, ...plank.slice().reverse()];
    const top = bands[bands.length - 1][1];
    const slices = 32;
    const wale = (x, s, h, k) => edge(x, h, s, k);
    for (let i = 1; i <= slices; i++) {
      const x0 = -bow * Math.cos(Math.PI * (i - 1) / slices), x1 = -bow * Math.cos(Math.PI * i / slices);
      for (const s of [-1, 1]) for (let j = 1; j < bands.length; j++) {
        const [h, w, color] = bands[j], [prev, pw] = bands[j - 1];
        const a = edge(x0, prev, s, pw), b = edge(x1, prev, s, pw), c = edge(x1, h, s, w), d = edge(x0, h, s, w);
        if (s === 1) quad(a, b, c, d, color);
        else quad(d, c, b, a, color);
      }
      for (let p = 0; p < planks.length; p++) {
        const u = -top + 2 * top * p / planks.length, v = u + 2 * top / planks.length;
        quad(edge(x0, 1, u, 1), edge(x0, 1, v, 1), edge(x1, 1, v, 1), edge(x1, 1, u, 1), planks[p]);
      }
      if (!steam) for (const s of [-1, 1]) {
        const a = edge(x0, 1, s, top), b = edge(x1, 1, s, top);
        const c = point(b, [0, 0.7, 0]), d = point(a, [0, 0.7, 0]);
        quad(a, b, c, d, transport ? 1657416 : 7481367, true);
        line(a, b, black, 0.137);
        line(d, c, 15185757, 0.13);
        line(wale(x0, s, 0.43, 1), wale(x1, s, 0.43, 1), heavy ? black : 2299922, 0.098);
        if (i % 2 === 0) line(b, c, brass, 0.104);
        if (x0 > tail * 0.66 && x1 < bow * 0.66) {
          const toe = point(c, [0, 0.38, 0]);
          line(toe, point(d, [0, 0.38, 0]), rope, 0.046);
          line(c, toe, rail, 0.069);
        }
      }
    }
    for (const x of [tail, bow]) for (let j = 1; j < bands.length; j++) {
      const [h, w, color] = bands[j], [prev, pw] = bands[j - 1], s = x === tail ? 1 : -1;
      quad(edge(x, prev, -s, pw), edge(x, prev, s, pw), edge(x, h, s, w), edge(x, h, -s, w), x === tail && !steam ? j % 2 ? 3419174 : 2697254 : color);
    }
    if (transport) for (const s of [-1, 1]) for (let i = 0; i < 8; i++) {
      const x = length * (i - 3.57) * 0.097;
      const p = edge(x, 0.644, s, 0.98), d = [0, 0, s];
      rod(p, point(p, d, 0.15), 0.467, brass, 0.46, 9);
      rod(point(p, d, 0.15), point(p, d, 0.18), 0.333, 1252642, 0.31, 9);
      if (i === 1 || i === 6) {
        const h = edge(x, 0.985, s, 1);
        line(point(h, [0, 0, s * 0.24]), point(p, [0, -1.2, s * 0.24]), 5386781, 0.157);
      }
    }
    if (gunDecks) for (let row = 0; row < gunDecks.length; row++) {
      const y = gunDecks[row], w = heavy ? 1.188 - row * 0.041 : cutter ? 1.1 : 1.36;
      for (let i = 0; i < portCount; i++) for (const s of [-1, 1]) {
        const x = length * ((i + 0.5 + row % 2 * 0.38) * 0.826 / portCount - 0.426);
        const skin = heavy ? [1.005, 0.992, 0.952][row] : 0.985;
        const p = (dx, dy, k) => point(edge(x + dx, y, s, skin), [0, dy, s * k]);
        const hh = heavy ? 0.49 : cutter ? 0.45 : 0.594;
        const a = p(-w / 2, -hh, 0.109), b = p(w / 2, -hh, 0.109), c = p(w / 2, hh, 0.109), d = p(-w / 2, hh, 0.109);
        quad(a, b, c, d, 593168, true);
        quad(d, c, p(w / 2, hh + 0.295, 0.79), p(-w / 2, hh + 0.295, 0.79), 8729876, true);
        line(a, b, 7155993, 0.066);
        for (const u of [-1, 1]) line(p(u * w / 2, -hh, 0.12), p(u * w / 2, hh, 0.12), 5710358, 0.056);
        mountGun(p(0, -0.063, 0.08), p(0, 0.02, 0.99), 0.287, 0.27, row);
      }
    }
    if (!steam) {
      const y0 = deck + sheer(tail) + 0.32, n = heavy ? 3 : cutter ? 1 : 2;
      const transom = (u, y) => [tail - 1.74 + 0.92 * u * u - 0.16 * y, y0 + y, u * beam * (0.655 - 0.012 * y)];
      const rudder = point(edge(tail, 0.66, 0, 0), [-0.14, 0, 0]);
      rod([tail - 0.61, -0.63, 0], rudder, 0.375, 4141094, 0.28, 5);
      for (const side of [-1, 1]) {
        const p = edge(tail, 0.487, side, 0.63);
        box(p[0] - 0.094, p[1], p[2], 0.36, 0.71, 0.86, 1381911);
        rod(p, point(p, [-0.64, 0.06, 0]), 0.21, 4472372, 0.15, 6);
        line(point(p, [-0.19, 0.37, 0.48]), point(p, [-0.19, 0.37, -0.48]), brass, 0.061);
      }
      for (let layer = 0; layer < n; layer++) {
        const y = -1.28 * layer + 0.51;
        for (let j = 0; j < 9; j++) {
          const u = j / 4.5 - 1, v = (j + 1) / 4.5 - 1;
          quad(transom(u, y), transom(v, y), transom(v, y + 1.28), transom(u, y + 1.28), 2499364, true);
          const a = transom(u + 0.027, y + 0.2), b = transom(v - 0.027, y + 0.2);
          a[0] -= 0.067;
          b[0] -= 0.067;
          quad(a, b, point(b, [-0.106, 0.78, 0]), point(a, [-0.106, 0.78, 0]), j % 2 ? 16764023 : 6456989, true);
          line(transom(u, y + 0.04), transom(v, y + 0.04), brass, 0.086);
          line(transom(u, y + 1.16), transom(v, y + 1.16), brass, 0.064);
        }
        for (const s of [-1, 1]) {
          const a = transom(s, y), b = [tail + 2, y0 + y - 0.938, s * beam * 0.712];
          quad(a, b, point(b, [0, 1.28, 0]), transom(s, y + 1.28), 1582647, true);
          line(a, b, brass, 0.09);
          line(transom(s, y + 1.15), point(b, [0, 1.15, 0]), brass, 0.09);
          for (let j = 0; j < 3; j++) {
            const first = point(lerp(a, b, j / 3 + 0.04), [0, 0.2, 0.08 * s]), last = point(lerp(a, b, (j + 1) / 3 - 0.04), [0, 0.2, 0.08 * s]);
            quad(first, last, point(last, [0, 0.78, 0]), point(first, [0, 0.78, 0]), j % 2 ? 16767876 : 7443875, true);
          }
        }
      }
      for (let i = 0; i < 10; i++) {
        const u = i / 5 - 1, v = u + 0.2;
        const aft = [tail + 2, y0 + 0.87, 0];
        quad(transom(u, 1.79), transom(v, 1.79), point(aft, [0, 0, v * beam * 0.64]), point(aft, [0, 0, u * beam * 0.64]), i % 2 ? oak : 9465941, true);
        line(transom(u, 1.82), transom(v, 1.82), brass, 0.123);
        quad(
          point(aft, [0, 0, u * beam * 0.64]),
          point(aft, [0, 0, v * beam * 0.64]),
          [aft[0], deck, u * beam * 0.52 + 0.2 * beam * 0.52],
          [aft[0], deck, u * beam * 0.52],
          wood,
          true
        );
      }
      line(edge(tail, 0.72, -1, 0.93), edge(tail, 0.72, 1, 0.93), brass, 0.079);
      rod([bow - 3, deck + 0.38, 0], [bow - 3, deck + 1.69, 0], 0.6, wood, 0.74, 7);
      if (!transport) {
        rod([bow - 0.09, deck - 0.89, 0], [bow + 3.1, deck + 2.75, 0], 0.52, wood, 0.28, 6);
        rod([bow + 3.02, deck + 2.41, 0], [bow + 3.64, deck + 3.41, 0], 0.238, brass, 0.41, 6);
        rod([bow - 4, deck + 0.45, 0], [bow + 7.4, deck + 5.32, 0], 0.38, wood, 0.115, 7);
        for (const s of [-1, 1]) {
          const beak = [bow + 3.37, deck + 3.1, 0.14 * s];
          const start = edge(bow * 0.75, 0.87, s, 0.96);
          const bend = [bow + 0.51, deck + 1.08, s * 1.55];
          for (let j = 0; j < 3; j++) {
            const delta = [0, -j * 0.42, 0];
            line(point(start, delta), point(bend, delta), j === 1 ? black : brass, 0.14);
            line(point(bend, delta), beak, j === 1 ? black : brass, 0.105);
          }
          stay([bow + 6.9, deck + 5.12, 0], bend);
          stay([bow + 6.9, deck + 5.12, 0], edge(bow, 0.41, s, 0.98));
          const anchor = edge(0.713 * bow, 0.966, s, 1.13), foot = point(anchor, [-1.35, -2.5, s * 0.41]);
          line(anchor, foot, black, 0.162);
          line(point(anchor, [-0.59, 0.3, 0]), point(anchor, [0.59, -0.3, 0]), black, 0.15);
          for (const dir of [-1, 1]) line(foot, point(foot, [1.01 * dir, 0.51, s * 0.12]), black, 0.15);
        }
      }
    }
    const overrides = [];
    function canvas(at, n, m, linen2, brail = false) {
      const pts = [], light = [], norms = [];
      const fabric = linen2.map((c) => new T.Color(c).toArray());
      for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
        const u = i / n, v = j / m;
        const p = at(u, v);
        pts.push(p);
        const du = point(at(u + 1e-3, v), at(u - 1e-3, v), -1), dv = point(at(u, v + 1e-3), at(u, v - 1e-3), -1);
        norms.push(normal(cross(du, dv)));
        const depth = Math.sqrt(Math.max(0, Math.sin(Math.PI * u)));
        const fade = 0.224 + 0.55 * depth + 0.366 * Math.sin(2.37 * v) - 0.202 * (1 - v) ** 5;
        const col = fade < 0.85 ? lerp(fabric[0], fabric[1], Math.max(0, fade / 0.85)) : lerp(fabric[1], fabric[2], (fade - 0.85) * 3.385);
        const seam = (i % 2 ? 1 : 0.827) * (j === 1 && brail ? 0.826 : 1);
        const backlight = 1.28 + 0.43 * depth + 0.29 * Math.cos(u + 2 * v);
        light.push(col.map((k) => k * seam * backlight));
      }
      const begin = positions.length, normals = [];
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
        const a = j * (n + 1) + i, b = a + 1, d = a + n + 1, c = d + 1;
        for (const sign of [1, -1]) for (const k of sign === 1 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) {
          positions.push(...pts[k]);
          colors.push(...light[k]);
          const q = norms[k];
          normals.push(...normal([sign * q[0], sign * q[1] * 0.76 + 0.29, sign * q[2]]));
        }
      }
      overrides.push([begin, normals]);
    }
    function furled(a, b, size) {
      const pieces = 7;
      for (let i = 0; i < pieces; i++) {
        const lo = lerp(a, b, i / pieces), hi = lerp(a, b, (i + 1) / pieces);
        const mid = lerp(lo, hi, 0.49);
        mid[1] -= 0.16;
        const r = size * (0.74 + 0.28 * Math.sin((i + 0.5) / pieces * Math.PI));
        rod(lo, mid, r * 0.81, linen[1], r * 1.1, 6);
        rod(mid, hi, r * 1.1, linen[1], r * 0.81, 6);
        if (i) rod(lo, lerp(lo, hi, 0.088), r * 0.93, rope, r * 0.97, 6);
      }
    }
    function topsail(x, lo, hi, radius, yaw, level) {
      const yard = [-Math.sin(yaw), 0, Math.cos(yaw)], wind = [yard[2], 0, -yard[0]];
      const at = (u, v) => {
        const s = u * 2 - 1, t = 1 - s * s;
        const pressure = Math.sin(v * 2.42) * (0.39 + 0.61 * t);
        const scallop = (Math.sin(u * 13 * Math.PI + 0.62 * v) * 0.068 + Math.cos(u * 27 * Math.PI + 0.4 * v) * 0.027) * pressure;
        const furl = 0.52 * Math.cos(u * 4.5 * Math.PI + v) * v ** 5;
        const curl = 0.126 + radius * (0.39 * pressure + 0.046 * v * s) + scallop;
        const foot = t * (hi - lo) * (0.145 * v ** 3 - 0.068 * Math.sin(v * Math.PI));
        const p = point([x, hi + (lo - hi) * v + foot + 0.14 * s * v + furl, 0], yard, radius * s * (0.803 + 0.197 * v - 0.026 * Math.sin(v * Math.PI)));
        return point(p, wind, curl);
      };
      const ends = [-1, 1].map((s) => point([x, hi + 0.05, 0], yard, s * (radius * 0.872 + 0.42)));
      for (const corner of ends) {
        rod([x, hi + 0.05, 0], corner, 0.213, 5059358, 0.113, 5);
        stay([x, hi + 1.28, 0], corner, 0.033);
      }
      if (moored) {
        const foot = ends.map((c) => point(lerp([x, hi, 0], c, 0.89), [0, 0.38, 0]));
        furled(foot[0], foot[1], 0.58 - level * 0.065);
        if (!level) for (const [i, tip] of ends.entries()) stay(tip, [x - 1.65, deck + 0.32, (i ? 1 : -1) * half(x) * 0.74], 0.056);
        return;
      }
      canvas(at, level < 2 ? 16 : 12, 7, linen, true);
      for (const u of [0, 1]) {
        for (let j = 0; j < 7; j++) line(at(u, j / 7), at(u, (j + 1) / 7), 9728069, 0.052);
        const sheet = level === 0 ? [x - 1.57, deck + 0.52, (u ? 1 : -1) * half(x - 1.57) * 0.85] : [x - 1.2, lo - 1.74, 0];
        stay(at(u, 1), sheet, 0.067);
      }
      for (let i = 0; i < 8; i++) {
        line(at(i / 8, 0.27), at((i + 1) / 8, 0.27), 8939848, 0.038);
        line(at(i / 8, 1), at((i + 1) / 8, 1), 6504739, 0.046);
        if (i > 0 && level < 2) {
          const f = i / 8;
          const reef = point(at(f, 0.263), wind, 0.14);
          line(reef, point(at(f - 9e-3, 0.386), wind, 0.15), 6703918, 0.042);
        }
      }
    }
    function triangleSail(a, b, c) {
      if (moored) return;
      const at = (u, v) => {
        const p = lerp(a, lerp(b, c, u), 7e-3 + 0.993 * v);
        const billow = 4 * u * (1 - u) * Math.sin(v * 2.59);
        return point(p, [1.24, -0.32, 2.04], billow);
      };
      canvas(at, 10, 8, linen);
      for (const corner of [b, c]) line(a, corner, 7758408, 0.041);
    }
    const flags = [];
    function ensign(x, h, size) {
      const start = positions.length;
      const flag = (t, v) => [x - 6.43 * t * size, h - size * (v * 3.71 + 0.48 * t + 0.44 * Math.sin(t * tau - v * 0.56)), size * t * (1.08 * Math.sin(t * tau - v * 0.56) + 1.39)];
      const cols = country === "fra" ? 12 : 16, rows = 12;
      const ivory = 16775644, red = 14819364, blue = 1063028;
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const u = i / cols, v = j / rows;
        let c = trim;
        if (country === "fra") c = [blue, ivory, red][i >> 2];
        if (country === "gbr") {
          c = j === 5 || j === 6 || i === 7 || i === 8 ? red : ivory;
          if (j < 5 && i < 7) c = j === 2 || i === 3 ? red : Math.abs(i - 3) === Math.abs(j - 2) || Math.abs(i - 3) === 1.5 * Math.abs(j - 2) ? ivory : blue;
        }
        if (country === "aus" && j >= 4 && j < 8) c = ivory;
        if (country === "spa" && (j < 3 || j >= 9)) c = 12589096;
        if (country === "pru" && j >= 4 && j < 8) c = ivory;
        if (country === "rus") c = Math.abs(i - 7.5) * 0.71 - Math.abs(j - 5.5) > 0.76 || Math.abs(i - 7.5) * 0.71 - Math.abs(j - 5.5) < -0.76 ? ivory : blue;
        if (country === "usa") c = i < 7 && j < 6 ? blue : j % 2 ? ivory : red;
        quad(flag(u, v), flag(u + 1 / cols, v), flag(u + 1 / cols, v + 1 / rows), flag(u, v + 1 / rows), c, true);
      }
      flags.push({ x, len: 6.43 * size, start, end: positions.length });
    }
    function pennant(x, y, len, tint) {
      const start = positions.length;
      const tip = (t, v) => [x - len * t, y - 0.79 * Math.sin(2.9 * t) - 1.69 * v * (1 - t), 0.45 * Math.sin(tau * t)];
      for (let i = 0; i < 7; i++) quad(tip(i / 8, 0), tip((i + 1) / 8, 0), tip((i + 1) / 8, 1), tip(i / 8, 1), tint, true);
      tri(tip(0.875, 0), tip(1, 0), tip(0.875, 1), tint);
      tri(tip(0.875, 0), tip(0.875, 1), tip(1, 0), tint);
      flags.push({ x, len, start, end: positions.length });
    }
    for (let idx = 0; idx < spars.length; idx++) {
      const [x, h, r, n] = spars[idx], lo = heavy ? 11.35 : transport ? 7.21 : 8.43;
      const mast = [x, h, 0], step = (h - 2.87 - lo) / Math.max(1, n);
      const nest = lo + step;
      rod([x, deck - 0.1, 0], mast, 0.46, wood, 0.146, 6);
      if (n) rod([x, nest - 0.58, 0], [x, nest - 0.27, 0], 0.68, black, 1.18, 8);
      for (let j = 0; j < 3; j++) {
        const y = deck + 1 + j * (nest - deck - 2.1) / 3;
        rod([x, y, 0], [x, y + 0.265, 0], 0.45, black, 0.45, 6);
      }
      for (const s of [-1, 1]) {
        const ends = [-3.46, -2.27, -1.09, 0.15, 1.26].map((off) => edge(x + off, 0.984, s, 0.977));
        const tab = [x, nest - 0.05, s * 0.76];
        for (const p of ends) stay(p, tab, 0.066);
        for (let j = 1; j < 9; j++) {
          const f = j / 10;
          line(lerp(ends[0], tab, f), lerp(ends[4], tab, f), rope, 0.045);
        }
        stay(ends[0], [x, h - 1, 0]);
        for (let j = 1; j < n; j++) stay(ends[0], [x, nest + j * step - 0.52, 0], 0.034);
        line(ends[0], ends[4], black, 0.113);
      }
      if (idx > 0) {
        const [priorX, priorH] = spars[idx - 1];
        stay([priorX, priorH - 0.3, 0], [x, h - 0.93, 0], 0.047);
        stay([priorX, priorH - 0.6, 0], [x, nest, 0], 0.034);
        stay([priorX, priorH - 1.8, 0], [x - 1.2, deck + 2.1, 0], 0.029);
      }
      for (let j = 0; j < n; j++) {
        const low2 = lo + j * step;
        topsail(
          x,
          low2 + 0.046,
          low2 + step - 0.096,
          r * (1 - j * 0.146),
          transport ? 0.833 : 0.726 + 0.112 * idx + 0.026 * j,
          j
        );
      }
    }
    let signal;
    if (!steam && !transport) {
      const [fore, foreTop] = spars[spars.length - 1], [aft, aftTop] = spars[0];
      const beak = [bow + 7.4, deck + 5.32, 0];
      stay(beak, [fore, foreTop - 0.49, 0]);
      stay([bow - 0.89, deck + 1.68, 0], [fore, foreTop * 0.82, 0]);
      triangleSail([fore + 1.4, foreTop - 2.49, 0], [bow + 6.96, deck + 5.56, 0], [bow - 0.23, deck + 4.81, 0.3]);
      triangleSail([fore + 1.33, foreTop * 0.781, 0], [bow + 0.42, deck + 3.77, 0], [fore + 0.92, deck + 2.87, 0.61]);
      const gaff = [tail - 1.32, aftTop - 3.34, 0];
      signal = gaff;
      rod([aft, aftTop - 7.6, 0], gaff, 0.142, wood, 0.089);
      const clew = [tail - 1.88, deck + 6.43, 0.32];
      rod([aft, deck + 2.45, 0], clew, 0.139, wood, 0.112);
      if (moored) furled(clew, [aft, deck + 2.71, 0], 0.53);
      else canvas((u, v) => point(lerp(
        lerp(gaff, [aft - 0.35, aftTop - 7.72, 0], u),
        lerp(clew, [aft - 0.35, deck + 2.59, 0], u),
        v
      ), [0.67, -0.3, 2.63], Math.sin(Math.PI * u) * Math.sin(Math.PI * v)), 11, 8, linen);
      stay(gaff, [aft, aftTop - 1.26, 0]);
      stay(clew, [aft, deck + 0.62, 0.27]);
      for (const s of [-1, 1]) for (const x of cutter ? [-2.6, 2.9] : [-8.1, -4.1, 2.6, 6.6]) {
        const z = half(x) * 0.72 * s;
        box(x, deck + 0.35, z, 0.96, 0.58, 1.35, 6700072);
        mountGun([x, deck + 0.78, z - s * 0.52], [x, deck + 0.89, s * (half(x) + 0.27)], 0.28, 0.199, gunDecks.length);
      }
      for (const x of cutter ? [0] : [-7, 4.71]) {
        box(x, deck + 0.18, 0, 4.56, 0.35, 3.26, 5257001);
        for (let i = -2; i <= 2; i++) box(x + i * 0.73, deck + 0.416, 0, 0.189, 0.14, 3.13, 9729094);
      }
    }
    if (transport) {
      const [x, h] = spars[1], [aft, peak] = spars[0];
      const gaff = [tail - 1, peak + 0.11, 0.78], boom = [tail - 1.57, deck + 4.14, 1.47];
      signal = gaff;
      const tack = [aft - 0.24, deck + 3.08, 0], throat = [aft, peak - 3.6, 0];
      rod(throat, gaff, 0.206, wood, 0.121);
      rod(tack, boom, 0.229, wood, 0.164);
      const spanker = (u, v) => {
        const p = lerp(lerp(gaff, throat, u), lerp(boom, tack, u), v);
        const pressure = Math.sin(Math.PI * u) * Math.sin(v * 2.83);
        return point(p, [0.97, -0.74, 3.38], pressure);
      };
      if (moored) furled(tack, boom, 0.69);
      else canvas(spanker, 12, 8, linen);
      if (!moored) for (let j = 0; j <= 8; j++) {
        const f = j / 8;
        line(spanker(f, 0), spanker(f, 0.063), rope, 0.055);
        if (j < 8) line(spanker(f, 0.714), spanker(f + 0.125, 0.714), 10249264, 0.062);
      }
      for (const p of [gaff, boom]) stay(p, [aft, peak, 0]);
      const beak = [bow + 5.34, deck + 4.11, 0];
      rod([bow - 4, deck + 0.64, 0], beak, 0.29, wood, 0.113, 6);
      stay([x, h - 0.39, 0], beak);
      stay([x, h - 1.3, 0], [tail + 4, deck + 1.9, 0]);
      for (const s of [-1, 1]) stay(edge(0.785 * bow, 0.81, s, 0.969), beak);
      triangleSail([x + 1.4, h - 2.64, 0], point(beak, [-0.57, 0.42, 0]), [bow - 5.09, deck + 4.49, 0.14]);
      triangleSail([x + 0.39, h * 0.7, 0], [bow - 5.91, deck + 3.67, 0], [x + 0.42, deck + 2.19, 0.24]);
      const guns2 = /artillery|rocket/.test(profile), horses = /cavalry|armored_car/.test(profile);
      for (let i = 0; i < companies; i++) {
        const bay = -2.01 + (i - (companies - 1) / 2) * 3.92;
        if (guns2) {
          box(bay, deck + 0.67, 0, 2.13, 0.93, 4.72, 8400415);
          for (const s of [-1, 1]) {
            const x2 = bay + s * 1.34;
            rod([x2, deck + 1.33, 0.42], [x2 + s * 0.267, deck + 1.33, 0.42], 1.205, 5383958, 1.205, 12);
            for (let j = 0; j < 5; j++) {
              const angle = Math.PI * j / 5;
              const spoke = (t) => [x2 + s * 0.308, deck + 1.33 + t * Math.sin(angle), 0.42 + t * Math.cos(angle)];
              line(spoke(-1.08), spoke(1.08), oak, 0.107);
            }
            rod([x2, deck + 1.33, 0.42], [x2 + s * 0.49, deck + 1.33, 0.42], 0.289, brass, 0.25, 6);
          }
          rod([bay, deck + 1.66, -2.25], [bay, deck + 2.42, 3.76], 0.718, 3618612, 0.58, 9);
          rod([bay, deck + 2.36, 3.38], [bay, deck + 2.43, 3.81], 0.69, 9135412, 0.69, 9);
          rod([bay, deck + 2.41, 3.75], [bay, deck + 2.44, 3.85], 0.412, black, 0.415, 8);
        } else if (horses) {
          for (const s of [-1, 1]) {
            const z = s * 1.48;
            box(bay, deck + 0.76, z, 3.35, 1.59, 2.71, wood);
            rod([bay - 1.25, deck + 1.97, z], [bay + 1.06, deck + 2.14, z], 0.692, 6832168, 0.738, 7);
            rod([bay + 0.61, deck + 2.04, z], [bay + 1.11, deck + 3.94, z + s * 0.31], 0.781, 8537891, 0.409, 6);
            rod([bay + 1.11, deck + 3.89, z + s * 0.31], [bay + 1.96, deck + 3.41, z + s * 0.37], 0.514, 7617314, 0.267, 7);
            for (const q of [-1, 1]) rod([bay + 0.992, deck + 4.09, z + s * 0.31 + q * 0.232], [bay + 1.03, deck + 4.68, z + s * 0.3 + q * 0.26], 0.181, black, 0.02);
            line([bay - 1.9, deck + 2.2, z + s * 1.38], [bay + 1.9, deck + 2.2, z + s * 1.38], brass, 0.117);
            for (const q of [-1, 1]) line([bay + 1.55 * q, deck, z + s * 1.38], [bay + 1.55 * q, deck + 2.43, z + s * 1.38], oak, 0.142);
          }
        } else {
          const tent = (u, v) => [bay + 3.82 * (v - 0.5), deck + 1.27 + 1.32 * Math.sin(Math.PI * u), 5.63 * (u - 0.5)];
          canvas(tent, 8, 3, linen);
          for (const q of [0, 1]) for (let j = 0; j < 6; j++) line(tent(j / 6, q), tent((j + 1) / 6, q), wood, 0.094);
          for (const q of [0, 1]) line(tent(q, 0), tent(q, 1), black, 0.107);
        }
      }
      box(8.53, deck + 0.699, 0, 3.8, 1.2, 4.4, wood);
      for (let i = -3; i <= 3; i++) box(8.53, deck + 1.48 - 0.026 * i * i, i * 0.66, 4.17, 0.22, 0.664, i % 2 ? 9923640 : 12355409);
      for (const s of [-1, 1]) {
        const barrel = [11.48, deck + 0.48, s * 1.22];
        rod(barrel, point(barrel, [0, 1.64, 0]), 0.816, oak, 0.788, 8);
        for (const h2 of [0.36, 1.31]) rod(point(barrel, [0, h2, 0]), point(barrel, [0, h2 + 0.12, 0]), 0.823, black, 0.819, 8);
      }
    }
    function boat(x, y, z, scale) {
      const rim = (a, h = 1) => [x + Math.cos(a) * scale * (2.53 + 0.53 * h), y + (0.55 * h + 0.21 * Math.cos(a) ** 4) * scale, z + scale * (0.43 + 0.31 * h) * Math.sin(a)];
      for (let i = 0; i < 14; i++) {
        const a = i * tau / 14, b = (i + 1) * tau / 14;
        const u = rim(a), v = rim(b);
        quad(u, v, rim(b, 0), rim(a, 0), 12693386, true);
        line(u, v, 7362375, 0.079);
        tri([x, y + 0.22 * scale, z], v, u, 5848360);
      }
      for (let i = -2; i <= 2; i++) box(x + i * 0.958 * scale, y + 0.524 * scale, z, 0.241 * scale, 0.08, scale * (1.31 - 0.081 * i * i), 11966320);
    }
    if (steam) {
      let embrasure = function(x, z, dx, dz) {
        const p = (side, height, d) => [x + dx * (d - height * 0.59) + dz * side, deck + 2.39 + height, z + dz * (d - height * 0.59) - dx * side];
        quad(p(-1.03, -1.04, 0.151), p(1.03, -1.04, 0.151), p(1.03, 1.04, 0.151), p(-1.03, 1.04, 0.151), 593430, true);
        for (const side of [-1, 1]) line(p(side, -1.04, 0.16), p(side, 1.04, 0.16), 10190162, 0.088);
        line(p(-1.04, -1.04, 0.159), p(1.04, -1.04, 0.159), 1316900, 0.116);
        quad(p(-1.09, 1.07, 0.159), p(1.09, 1.07, 0.159), p(1.09, 1.43, 1.55), p(-1.09, 1.43, 1.55), 9607585, true);
        mountGun(p(0, 0, -0.14), p(0, 0.05, 2.109), 0.59, 0.54, 0);
      };
      const armor = [[-17, -1.65], [-17, 1.65], [-16.18, 3.59], [-14.6, 5.07], [-11.6, 5.89], [11.6, 5.89], [14.6, 5.07], [16.18, 3.59], [17, 1.65], [17, -1.65], [16.18, -3.59], [14.6, -5.07], [11.6, -5.89], [-11.6, -5.89], [-14.6, -5.07], [-16.18, -3.59]];
      const ring = (h, sx, sz) => armor.map(([x, z]) => [x * sx, deck + h, z * sz]);
      let last = ring(-0.06, 1, 1);
      for (const [h, sx, sz, color] of [[0.52, 1, 1, 1516335], [4.23, 0.823, 0.569, 5859961], [4.52, 0.827, 0.579, 1647924], [4.69, 0.827, 0.579, 12621150]]) {
        const next = ring(h, sx, sz);
        for (let i = 0; i < last.length; i++) {
          const j = (i + 1) % last.length;
          if (h === 4.23) {
            const count = Math.max(3, Math.ceil(Math.hypot(...point(last[i], last[j], -1)) / 0.76));
            const panels = [4609898, 5466235, 4873836, 5926520, 4347497, 5923955, 4676461];
            for (let q = 0; q < count; q++) {
              const u = q / count, v = (q + 1) / count;
              const a = lerp(last[i], last[j], u), b = lerp(next[i], next[j], u);
              quad(a, lerp(last[i], last[j], v), lerp(next[i], next[j], v), b, panels[(q + 2 * i) % panels.length]);
              line(a, b, 1845815, 0.056);
              if (q % 2 === 0) {
                for (const h2 of [0.1, 0.89]) {
                  const bolt = lerp(a, b, h2);
                  rod(point(bolt, [0, -0.087, 0]), point(bolt, [0, 0.089, 0]), 0.099, 10132371, 0.096, 4);
                }
              }
            }
          } else quad(last[i], last[j], next[j], next[i], color);
        }
        last = next;
      }
      for (let i = 0; i < last.length; i++) {
        const a = last[i], b = last[(i + 1) % last.length];
        tri([0, deck + 4.69, 0], a, b, 9336673);
        const posts = Math.ceil(Math.hypot(...point(a, b, -1)) / 2.31);
        for (const y of [0.61, 1.23]) line(point(a, [0, y, 0]), point(b, [0, y, 0]), rail, 0.056);
        for (let j = 0; j < posts; j++) {
          const p = lerp(a, b, j / posts);
          line(p, point(p, [0, 1.23, 0]), rail, 0.065);
        }
      }
      for (const s of [-1, 1]) {
        for (const z of [-1, 1]) {
          box(s * 8.22, deck + 4.86, z * 1.86, 4.03, 0.32, 0.92, 4210492);
          for (let x2 = 0; x2 < 8; x2++) box(s * (6.65 + x2 * 0.458), deck + 5.05, z * 1.86, 0.17, 0.08, 0.91, 7956823);
        }
        for (const x2 of [-9, -4.5, 0, 4.5, 9]) embrasure(x2, 4.64 * s, 0, s);
        embrasure(15.53 * s, 0, s, 0);
        const x = 3.42 * s - 1.54, funnel = (h) => [x - (h - 7.16) * 0.106, h, 0];
        rod(funnel(7.07), funnel(8.54), 1.97, 3424588, 1.54, 12);
        rod(funnel(8.49), funnel(20.4), 1.491, 2106673, 1.239, 14);
        for (let j = 0; j < 6; j++) {
          const h = 9.01 + 1.89 * j, r = 1.56 - 0.041 * j;
          rod(funnel(h), funnel(h + 0.179), r, 4674147, r, 12);
        }
        rod(funnel(17.02), funnel(18.03), 1.38, 12683067, 1.365, 14);
        rod(funnel(18.39), funnel(18.61), 1.359, 13937509, 1.35, 14);
        rod(funnel(20.07), funnel(20.73), 1.52, 1186081, 1.49, 14);
        rod(funnel(20.74), funnel(20.766), 1.16, 527119, 1.16, 14);
        for (const q of [-1, 1]) stay(funnel(16.52), [x + 3.3 * s, deck + 4.71, q * 3.24], 0.073);
        for (let j = -1; j <= 1; j++) box(s * 19.77 + j * 0.67, deck + 0.22, 0, 0.47, 0.32, 3.03, 4210492);
        for (let i = 0; i < 4; i++) {
          const a = 17.1 + i * 1.59, b = a + 1.59;
          for (const q of [-1, 1]) {
            const railAt = (x2) => [x2 * s, deck + 1.07, half(x2 * s) * q * 0.87];
            line(railAt(a), railAt(b), rail, 0.058);
            line(railAt(a), point(railAt(a), [0, -0.98, 0]), rail, 0.058);
          }
        }
        for (const dx of [-2.9, 2.9]) {
          const tip = [-3 + dx, deck + 6.14, s * 5.12];
          line([-3 + dx, deck + 4.72, s * 2.84], tip, black, 0.088);
          stay(tip, point(tip, [0, -2.36, 0]));
        }
        boat(-3, deck + 3.54, s * 5.16, 1.26);
        for (const xx of [-9.9, 5.52]) {
          const v = [xx, deck + 4.53, s * 1.88], top2 = point(v, [0, 2.17, 0]);
          rod(v, top2, 0.29, 6247755, 0.27, 7);
          rod(top2, point(top2, [0.23, 0.39, 0]), 0.298, 7693142, 0.41, 7);
          rod(point(top2, [0.23, 0.39, 0]), point(top2, [0.61, 0.43, 0]), 0.41, 10127478, 0.453, 7);
        }
      }
      const pilot = (h) => [8.3, deck + h, 0];
      rod(pilot(4.66), pilot(6.21), 1.95, 4675428, 1.38, 8);
      rod(pilot(6.21), pilot(6.54), 1.38, 1383457, 1.36, 8);
      rod(pilot(6.54), pilot(6.88), 1.47, 11373915, 1.23, 8);
      for (let i = 0; i < 8; i++) {
        const offset = [1.39 * Math.cos(i * tau / 8), 0, 1.39 * Math.sin(i * tau / 8)];
        line(point(pilot(6.24), offset), point(pilot(6.57), offset), 9534563, 0.079);
      }
      box(8.33, deck + 7.06, 0, 3.7, 0.15, 4.43, 7428162);
      for (const s of [-1, 1]) {
        for (const side of [-1, 1]) line([8.33 + s * 1.73, deck + 5.97, 2.03 * side], [8.33 + s * 1.73, deck + 7.03, 2.03 * side], rail, 0.079);
        line([8.33 + s * 1.69, deck + 7.16, -1.96], [8.33 + s * 1.69, deck + 7.16, 1.96], brass, 0.067);
      }
      rod([-12.53, deck + 4.41, 0], [-13.97, 19.19, 0], 0.198, wood, 0.124, 7);
      for (const s of [-1, 1]) stay([-13.77, 18.65, 0], [-9.68, deck + 4.96, 2.97 * s]);
      line([-13.64, 16.65, -3.3], [-13.64, 16.65, 3.3], wood, 0.122);
      pennant(-13.97, 19.19, 4.72, trim);
      rod([11, deck + 4.63, 0], [11, 24.05, 0], 0.235, 5783084, 0.121, 6);
      line([11, 19.69, -3.72], [11, 19.69, 3.72], rail, 0.12);
      for (const s of [-1, 1]) stay([11, 19.69, s * 3.72], [11, 23.81, 0]);
      stay([11, 23.87, 0], [-13.95, 18.87, 0]);
      pennant(11, 24.05, 5.94, trim);
      line([11, 15.4, -2.43], [11, 15.4, 2.43], rail, 0.083);
      for (const s of [-1, 1]) stay([11, 15.4, s * 2.43], [12.31, deck + 0.75, s * 5.36]);
      stay([11, 17.61, 0], [bow - 1, deck + 0.2, 0]);
      stay([11, 17.61, 0], [-14, deck + 5.26, 0]);
      for (let i = 0; i < 3; i++) {
        const a = [11, 15.24 - i, 2.21], b = point(a, [-1.38, 0, 0.15]);
        quad(a, b, point(b, [0, -0.82, 0]), point(a, [0, -0.82, 0]), i % 2 ? 15853257 : trim, true);
      }
    } else {
      if (!transport && !cutter) boat(4.46, deck + 0.57, 0, 1.33);
      const [x, h] = spars[cutter ? 0 : 1];
      pennant(x, h, transport ? 5.67 : 7.43, trim);
      if (!transport && !cutter) {
        const [front, height] = spars[2];
        pennant(front, height, 4.03, 15981745);
      }
    }
    const pole = [tail + (steam ? 2.37 : -2.64), deck + (steam ? 10.88 : 10.37), 0];
    rod([tail + (steam ? 3.2 : -0.05), deck + 0.35, 0], pole, 0.143, wood, 0.083);
    ensign(pole[0], pole[1], heavy ? 1.035 : 1.176);
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    for (const [begin, values] of overrides) geometry.attributes.normal.array.set(values, begin);
    const group = new T.Group();
    const [low, k0] = bands[0], [high, k1] = bands[1], ratio = k0 + (k1 - k0) * -low / (high - low);
    const waterStations = Array.from({ length: 41 }, (_, i) => {
      const x = tail + i * length / 40;
      return [x, half(x) * ratio];
    });
    group.userData.rig = { fit, deck, spars, guns, flags, moored, signal: signal || [-13.64, 16.65, 3.3] };
    group.userData.waterline = { length, beam: 2 * beam * ratio, halfWidth: beam * ratio, stations: waterStations, bottom: low * deck };
    group.add(new T.Mesh(geometry, new T.MeshLambertMaterial({ vertexColors: true })));
    return group;
  }
  function acknowledge(ship) {
    const [hull, wake] = ship.children, { flags, moored, fit } = ship.userData.rig;
    const damp = moored ? 0.48 : fit === "ironclad" ? 0.76 : 1;
    const attr = hull.geometry.attributes.position;
    const cloth = flags.map((f) => ({ ...f, base: attr.array.slice(f.start, f.end) }));
    function pose(t) {
      const rise = Math.min(1, t * 7), gust = rise * rise * (3 - 2 * rise) * (1 - t);
      const wave = t * tau * 1.5;
      hull.rotation.x = 0.154 * damp * gust * Math.sin(wave - 0.18);
      hull.rotation.z = 0.044 * damp * gust * Math.sin(wave + 0.18);
      hull.position.y = 0.58 * damp * gust * Math.sin(wave + 0.69);
      const wash = damp * gust * (0.58 + 0.42 * Math.sin(wave - 0.42));
      wake.scale.set(1 + 0.047 * wash, 1 + 0.31 * wash, 1);
      wake.position.z = 0.81 * wash;
      attr.clearUpdateRanges();
      for (const { x, len, start, base } of cloth) {
        for (let j = 0; j < base.length; j += 3) {
          const u = (x - base[j]) / len, phase = wave * 3.6 - u * 7.25 + x * 0.17;
          const lift = gust * u;
          attr.array[start + j + 1] = base[j + 1] + lift * (0.71 + 0.76 * Math.sin(phase));
          attr.array[start + j + 2] = base[j + 2] + lift * (0.73 + 1.16 * Math.cos(phase));
        }
        attr.addUpdateRange(start, base.length);
      }
      attr.needsUpdate = true;
    }
    function reset() {
      hull.rotation.x = hull.rotation.z = hull.position.y = wake.position.z = 0;
      wake.scale.setScalar(1);
      for (const f of cloth) attr.array.set(f.base, f.start);
      attr.clearUpdateRanges();
      attr.needsUpdate = true;
    }
    return { ship, pose, reset };
  }
  function selection() {
    let active, stamp;
    function sync(time, ship, selectedAt) {
      const elapsed = time - (selectedAt != null ? selectedAt : stamp);
      const picked = selectedAt > 0 && stamp !== selectedAt;
      const changed = !!active;
      if (active && (active.ship !== ship || picked || elapsed >= 1680)) {
        active.reset();
        active = null;
      }
      if (picked) {
        stamp = selectedAt;
        if (ship && elapsed < 1680 && !matchMedia("(prefers-reduced-motion: reduce)").matches)
          active = acknowledge(ship);
      }
      if (active) active.pose(Math.max(0, elapsed) / 1680);
      return changed || !!active;
    }
    return { sync, get moving() {
      return !!active;
    } };
  }
  root.GloryNavy = { build, selection };
})(window);
