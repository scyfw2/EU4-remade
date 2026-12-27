(function() {
  "use strict";
  const pi = Math.PI, quarter = pi / 2;
  const walls = [15784103, 14598552, 15917502, 12883570, 16044962];
  const roofs = [12013361, 10434601, 13461823, 9976873, 12344373];
  const slate = 4610154, stone = 11970451, chalk = 14931384, ash = 7958112;
  const tiles = 7814193, brick = 11692112, oak = 7950649, beams = 5781544;
  const shade = 4472384, pane = 4412e3, brass = 15579476, green = 5403738;
  const regional = (style) => style === "ottoman" || style === "maghreb";
  function build(THREE, kind, level, seed, name, landmark, field, upgrade = 0, style = null, river = null, plan = null, boats = null) {
    return assemble(THREE, { kind, level, seed, name, landmark, field, upgrade, style, river, plan, boats });
  }
  function street(THREE, seed, draw, name, landmark) {
    return assemble(THREE, { kind: "street", level: 1, seed, draw, name, landmark });
  }
  function assemble(THREE, { kind, level, seed, name, landmark, field, upgrade, style, river, plan, draw, boats }) {
    var _a, _b;
    const tier = Math.min(7, Math.max(1, Math.floor(+level) || 1));
    const title = String(name || "").toLowerCase();
    let rng = 142053953;
    for (const c2 of String((_a = seed != null ? seed : name) != null ? _a : kind)) rng = Math.imul(rng ^ c2.charCodeAt(0), 16777619);
    function random() {
      rng = Math.imul(rng, 1664525) + 1013904223 >>> 0;
      return rng / 4294967296;
    }
    const origin = rng;
    function seeded(id, draw2) {
      const saved = rng;
      rng = Math.imul(origin ^ id, 2654435761) >>> 0;
      draw2();
      rng = saved;
    }
    const pick = (colors) => colors[Math.floor(random() * colors.length)];
    let faces = /* @__PURE__ */ new Map();
    let ox = 0, oz = 0, yaw = 0, c = 1, s = 0, scale = 1;
    const p = (x, y, z) => [ox + scale * (c * x + s * z), scale * y, oz + scale * (-s * x + c * z)];
    function at(x, z, a, draw2) {
      const x0 = ox, z0 = oz, a0 = yaw, c0 = c, s0 = s;
      [ox, , oz] = p(x, 0, z);
      yaw += a;
      c = Math.cos(yaw);
      s = Math.sin(yaw);
      draw2();
      ox = x0;
      oz = z0;
      yaw = a0;
      c = c0;
      s = s0;
    }
    function afloat(waterY, forward, draw2) {
      if (!boats) return draw2();
      const solid = faces;
      faces = /* @__PURE__ */ new Map();
      const pivot = p(0, waterY, 0), [u, , v] = forward;
      draw2();
      const positions = [], colors = [];
      for (const [paint, points] of faces) {
        const tint = new THREE.Color(paint);
        positions.push(...points);
        for (let j = 0; j < points.length; j += 3) colors.push(tint.r, tint.g, tint.b);
      }
      faces = solid;
      boats.push({ positions, colors, pivot, forward: [c * u + s * v, 0, c * v - s * u] });
    }
    function tri(color, a, b, d) {
      if (!faces.has(color)) faces.set(color, []);
      faces.get(color).push(...a, ...b, ...d);
    }
    function quad(color, a, b, d, e) {
      tri(color, a, b, d);
      if (d !== e) tri(color, a, d, e);
    }
    const rect = (x, y, z, w, d) => [p(x - w / 2, y, z + d / 2), p(x + w / 2, y, z + d / 2), p(x + w / 2, y, z - d / 2), p(x - w / 2, y, z - d / 2)];
    function cap(color, points) {
      for (let i = 2; i < points.length; i++) tri(color, points[0], points[i - 1], points[i]);
    }
    function link(color, bottom, top) {
      for (let i = 0; i < bottom.length; i++) {
        const j = (i + 1) % bottom.length;
        quad(color, bottom[i], bottom[j], top[j], top[i]);
      }
    }
    function box(color, x, y, z, w, h, d) {
      const top = rect(x, y + h, z, w, d);
      link(color, rect(x, y, z, w, d), top);
      cap(color, top);
    }
    function round(color, x, y, z, r, h, topR = r, n = 8) {
      const circle = (r2, yy) => Array.from({ length: n }, (_, i) => {
        const a = (2 * i - 1) * pi / n;
        return p(x + r2 * Math.sin(a), yy, z + r2 * Math.cos(a));
      });
      const top = topR ? circle(topR, y + h) : Array(n).fill(p(x, y + h, z));
      link(color, circle(r, y), top);
      if (topR) cap(color, top);
    }
    function panel(color, x, y, z, w, h) {
      quad(color, p(x - w / 2, y, z), p(x + w / 2, y, z), p(x + w / 2, y + h, z), p(x - w / 2, y + h, z));
    }
    function gable(color, y, w, d, rise, hip = 0) {
      const a = p(-w / 2 + hip, y + rise, 0), b = p(w / 2 - hip, y + rise, 0);
      const [l, r, u, v] = rect(0, y, 0, w, d);
      quad(color, l, r, b, a);
      quad(color, u, v, a, b);
      tri(hip ? color : chalk, r, u, b);
      tri(hip ? color : chalk, v, l, a);
    }
    function house(x, z, a, w, d, h, roof = pick(roofs), wall = pick(walls), barn = false) {
      at(x, z, a, () => {
        box(ash, 0, 0, 0, w + 0.6, 0.72, d + 0.6);
        box(wall, 0, 0.72, 0, w, h, d);
        box(tiles, 0, h + 0.46, 0, w + 0.92, 0.42, d + 0.9);
        const rise = d * (barn ? 0.43 : 0.37);
        gable(roof, h + 0.88, w + 1, d + 1, rise, barn ? 0 : Math.min(w / 5, 1.4));
        if (!barn && w > 6.5) box(brick, -w * 0.29, h + rise * 0.7, -0.5, 0.95, 2.65, 1.1);
        for (const side of [0, pi]) at(0, 0, side, () => {
          const face = d / 2 + 0.04;
          panel(barn ? beams : oak, 0, 0.65, face, barn ? w * 0.4 : 1.5, barn ? h * 0.95 : 2.6);
          if (barn) panel(ash, 0, 0.8, face + 0.025, 0.22, h * 0.9);
          for (const sign of [-1, 1]) {
            panel(pane, sign * w * 0.32, 1.64, face, 0.92, 1.32);
            if (h >= 5.7) panel(pane, sign * w * 0.32, h - 1.86, face, 1, 1.45);
          }
        });
        if (h >= 5) for (const sign of [-1, 1]) at(0, 0, sign * quarter, () => {
          panel(pane, 0, h - 1.9, w / 2 + 0.04, 1.1, 1.5);
        });
      });
    }
    function tree(x, z, scale2 = 1) {
      round(beams, x, 0.02, z, 0.5 * scale2, 2.3 * scale2, 0.39 * scale2, 5);
      round(green, x, 1.55 * scale2, z, 1.1 * scale2, 2.5 * scale2, 2.1 * scale2, 6);
      round(8492113, x, 4.05 * scale2, z, 2.1 * scale2, 3.7 * scale2, 0.48 * scale2, 6);
    }
    const slateTiles = [4739934, 6056310, 5333103, 4082262, 6845308];
    const clayTiles = [11358779, 9520948, 11035980, 8864567, 11428169, 9520693];
    const limestone = [14931129, 13483431, 14998730, 13285280, 15127992, 13285024];
    const limestoneTrim = 15458763, iron = 3357504;
    const district = typeof landmark === "string" && ((_b = landmark.match(/^capital_(\w+)\.png$/)) == null ? void 0 : _b[1]);
    const regionalStyle = {
      fr: "paris",
      gb: "england",
      ca: "england",
      us: "england",
      pu: "rhine",
      au: "france",
      common: "flanders",
      es: "south",
      it: "south",
      eg: "south",
      tk: "south",
      ru: "south"
    };
    const region = !landmark && regional(style) ? style : regionalStyle[district] || (/southa?m?pton|elgin|dublin|liverpool|letterkenny/.test(title) ? "england" : /brussels|christiania|goteborg|stockholm|copenhagen|danzig|riga|kiel/.test(title) ? "flanders" : /weilburg|karlsruhe|strasbourg|munich|zurich|wiesbaden|brunswick|oldenburg|brunn|buda|pest|warsaw/.test(title) ? "rhine" : /mil(an|ano)|torino|toulouse|marseille|zaragoza|bilbao|barcelona|seville|genoa|lisbon|naples|porto|ajaccio|palermo|athens|cagliari|eskisehir|algiers|tunisia/.test(title) ? "south" : "france");
    const mediterranean = region === "south";
    function scaled(k, draw2) {
      const previous = scale;
      scale *= k;
      draw2();
      scale = previous;
    }
    function line(x, z, x2, z2, draw2) {
      const dx = x2 - x, dz = z2 - z;
      at((x + x2) / 2, (z + z2) / 2, Math.atan2(-dz, dx), () => draw2(Math.hypot(dx, dz)));
    }
    const avenues = [];
    function avenue(x, z, x2, z2, w = 2.25) {
      if (kind === "city" || kind === "industry" || kind === "factory" || kind === "stable") {
        const a = p(x, 0.49, z), b = p(x2, 0.49, z2);
        for (const [to, from] of [[a, b], [b, a]]) if (Math.hypot(to[0], to[2]) > 14)
          avenues.push({ to, from, width: w * scale });
      }
      line(x, z, x2, z2, (length) => {
        cap(10062196, rect(0, 0.41, 0, length, w + 0.65));
        cap(14272682, rect(0, 0.45, 0, length, w + 0.38));
        cap(12036497, rect(0, 0.47, 0, length, w - 0.19));
        for (let i = 1; i < length; i += 0.97 + random())
          cap(pick([11772811, 13221029]), rect(i - length / 2, 0.491, (random() - 0.5) * w * 0.75, 0.29 + random() * 0.71, 0.24));
      });
    }
    const verges = /* @__PURE__ */ new Map();
    function verge(draw2, weight) {
      const start = mark();
      draw2();
      for (const [color, pts] of faces) {
        const first = start.get(color) || 0;
        if (first === pts.length) continue;
        const mix = new Uint8ClampedArray((pts.length - first) / 3);
        for (let j = first; j < pts.length; j += 3)
          mix[(j - first) / 3] = 255 * weight((pts[j] - ox) / scale, pts[j + 1] / scale, (pts[j + 2] - oz) / scale);
        verges.set(color, { start: first / 3, mix });
      }
    }
    function paving(radius, front = Infinity) {
      verge(() => basePaving(radius, front), (_, y) => y < 0 ? 1 : y < 0.34 ? 0.8 : 0);
    }
    function basePaving(radius, front) {
      const n = 31, ring = [];
      for (let i = 0; i < n; i++) {
        const a = i * 2 * pi / n, r = radius * (0.75 + 0.145 * random() + 0.035 * Math.sin(3 * a));
        ring.push([Math.sin(a) * r, Math.min(front, Math.cos(a) * r)]);
      }
      const center = p(0, 0.36, 0);
      for (let i = 0; i < n; i++) {
        const [x, z] = ring[i], [u, v] = ring[(i + 1) % n];
        const a = p(x, 0.31, z), b = p(u, 0.31, v);
        tri(pick([10984067, 11379087, 10920074]), center, a, b);
        quad(pick([9603176, 10656384, 9539693]), p(x * 1.036, -0.48, z * 1.036), p(u * 1.036, -0.48, v * 1.036), b, a);
      }
    }
    function streetTree(x, z, h = 4) {
      at(x, z, random() * 6, () => {
        const base = h * 0.44, r = h * (0.28 + 0.06 * random());
        const dark = pick([3491362, 4412205, 4740914]), light = pick([7307843, 6650176, 8687688]);
        round(beams, 0, 0, 0, r * 0.14, base + 0.35, r * 0.09, 4);
        round(dark, 0, base, 0, r * 0.61, h * 0.2, r, 6);
        round(light, 0, h * 0.64, 0, r, h * 0.24, r * 0.78, 6);
        round(8622931, 0, h * 0.88, 0, r * 0.78, h * 0.12, r * 0.32, 6);
      });
    }
    function fringe(radius) {
      var _a2;
      for (let i = 0; i < 12; i++) {
        const a = (i + 0.23 + random() * 0.52) * pi / 6;
        const u = radius * Math.sin(a), v = radius * Math.cos(a);
        if ((_a2 = plan == null ? void 0 : plan.exits) == null ? void 0 : _a2.length) {
          const [x, , z] = p(u, 0, v);
          if (avenues.some(({ from, to, width }) => {
            const dx = to[0] - from[0], dz = to[2] - from[2], h = x - from[0], k = z - from[2];
            const t = Math.max(0, Math.min(1, (h * dx + k * dz) / (dx * dx + dz * dz || 1)));
            return Math.hypot(h - t * dx, k - t * dz) < width / 2 + 2.9 * scale;
          })) continue;
        }
        at(u, v, a, () => {
          if (i % 2 === 0) box(8746848, 0, -0.12, -0.6, 3 + random() * 3, 1.03, 0.61);
          if (i % 3 === 0) streetTree(-1.21, -0.28, 3.31 + random() * 2.35);
          for (let j = 0; j < 3; j++) {
            const x = j * 1.36 - 1.23, z = random() * 0.73, r = 0.57 + random() * 0.82;
            round(pick([4809017, 6517561, 7437109]), x, -0.32, z, r, 1.24 + random() * 0.96, r * 0.54, 5);
          }
        });
      }
    }
    function terrace(x, z, x2, z2, depth, count, floors) {
      line(x, z, x2, z2, (length) => {
        let start = -length / 2;
        for (let i = 0; i < count; i++) {
          const end = length * ((i + 1) / count - 0.5) + (i === count - 1 ? 0 : (random() - 0.5) * 0.69);
          const w = end - start;
          const h = floors + (random() > 0.83 ? 1 : random() < 0.29 && floors > 2 ? -1 : 0);
          at(
            start + w / 2,
            (random() - 0.5) * 0.37,
            0,
            () => townhouse(w - 0.04, depth * (0.92 + 0.12 * random()), h, i === 0, i === count - 1)
          );
          start = end;
        }
      });
    }
    function townhouse(w, d, floors, left, right) {
      const paris = region === "paris", flemish = region === "flanders", timber = region === "rhine";
      const tile = mediterranean || timber || !paris && random() < (flemish ? 0.53 : region === "england" ? 0.24 : 0.48);
      const roof = pick(tile ? clayTiles : slateTiles);
      const stucco = region === "england" ? pick([10844256, 9724755, 10510411, 13679774]) : mediterranean ? pick([12816739, 13210994, 14394736, 14994851, 13611908]) : flemish ? pick([9919043, 10844002, 13089182, 12557172]) : pick(limestone);
      const step = 1.49 + random() * 0.16, eave = 0.77 + step * floors;
      const windowColor = pick([3687243, 4607052, 4278349, 3555403]);
      box(ash, 0, -0.36, 0, w + 0.19, 1.17, d + 0.17);
      box(stucco, 0, 0.74, 0, w, eave - 0.74, d);
      box(5589828, 0, eave - 0.29, 0, w + 0.21, 0.28, d + 0.34);
      box(limestoneTrim, 0, eave - 0.14, 0, w + 0.17, 0.23, d + 0.39);
      const cols = Math.max(2, Math.round(w / 1.57));
      function bays(span, n, front) {
        const pitch = span / n;
        if (front && (floors >= 3 || !landmark)) {
          panel(limestoneTrim, 0, 0.77 + step, 0, span, 0.23);
          if (paris) panel(iron, 0, eave - 1.47, 0.03, w, 0.22);
        }
        for (let col = 0; col < n; col++) {
          const x = (col + 0.5) * pitch - span / 2;
          const door = front && col === 0;
          if (timber && front) panel(oak, x - pitch * 0.43, 0.82, 0.014, 0.18, eave - 1.05);
          for (let j = 0; j < floors; j++) {
            const entry = door && j === 0;
            panel(entry ? beams : windowColor, x, entry ? 0.71 : 1.08 + step * j, 0.022, pitch * (entry ? 0.66 : 0.43), entry ? 1.48 : step * 0.59);
          }
        }
      }
      at(0, d / 2 + 0.027, 0, () => bays(w, cols, true));
      at(0, -d / 2 - 0.027, pi, () => bays(w, cols, false));
      if (left) at(-w / 2 - 0.027, 0, -quarter, () => bays(d, 2, false));
      if (right) at(w / 2 + 0.027, 0, quarter, () => bays(d, 2, false));
      const roofY = eave + 0.08;
      if (flemish || timber) {
        at(0, 0, quarter, () => gable(roof, roofY, d + 0.33, w + 0.13, w * 0.54, 0));
        if (flemish) {
          for (let i = 0; i < 3; i++)
            box(stucco, 0, eave + i * w * 0.157, d / 2 + 0.24, w * (0.86 - i * 0.24), w * 0.16, 0.41);
          panel(iron, 0, eave + 0.32, d / 2 + 0.47, 0.6, 0.78);
        } else {
          panel(oak, 0, eave + 0.1, d / 2 + 0.23, 0.22, w * 0.48);
          panel(oak, 0, eave + w * 0.18, d / 2 + 0.23, w * 0.6, 0.2);
        }
      } else if (paris || !tile && floors >= 3) {
        const lower = rect(0, roofY, 0, w + 0.19, d + 0.38), upper = rect(0, roofY + 1.29, 0, w - 0.41, d - 1.48);
        link(roof, lower, upper);
        gable(roof, roofY + 1.29, w - 0.41, d - 1.48, 0.67, 0.55);
        for (const facing of [0, pi]) at(0, 0, facing, () => {
          for (let j = 0; j < cols - 1; j++) {
            const x = w * ((j + 1) / cols - 0.5);
            panel(stucco, x, roofY, d * 0.5 + 0.04, 0.83, 0.82);
            panel(pane, x, roofY, d * 0.5 + 0.08, 0.53, 0.63);
            quad(
              9871004,
              p(x - 0.52, roofY + 0.83, d * 0.5 + 0.1),
              p(x + 0.52, roofY + 0.83, d * 0.5 + 0.1),
              p(x + 0.52, roofY + 1.02, d * 0.5 - 0.68),
              p(x - 0.52, roofY + 1.02, d * 0.5 - 0.68)
            );
          }
        });
      } else {
        const peak = d * (mediterranean ? 0.24 : 0.36);
        gable(roof, roofY, w + 0.22, d + 0.38, peak, Math.min(w * 0.24, 0.95));
        box(tiles, 0, roofY + peak - 0.07, 0, w - 1.45, 0.14, 0.21);
      }
      if (random() < 0.71 || paris) {
        const x = w * 0.36, y = roofY + (paris ? 2.09 : 1.73) + random() * 0.5;
        box(pick([10252631, 9861478, 10453352]), x, roofY, -0.63, 0.68, y - roofY, 1.14);
        box(6640451, x, y, -0.63, 0.82, 0.2, 1.25);
        if (paris) for (const z of [-0.29, -0.96]) box(tiles, x, y + 0.16, z, 0.26, 0.47, 0.24);
      }
    }
    function arch(x, spring, r, depth, wall, trim) {
      const thickness = r * 0.18;
      const edge = (i, radius, z) => p(x - Math.cos(pi * i / 12) * radius, spring + Math.sin(pi * i / 12) * radius, z);
      for (let i = 0; i < 12; i++) {
        const face = depth / 2;
        quad(ash, edge(i, r, face), edge(i, r, -face), edge(i + 1, r, -face), edge(i + 1, r, face));
        for (const side of [-1, 1]) {
          const a = side === 1 ? i : i + 1, b = side === 1 ? i + 1 : i;
          const z = face * side;
          const u = edge(a, r, z), v = edge(b, r, z);
          const hd = (j) => p(x - Math.cos(pi * j / 12) * r, spring + r + thickness, z);
          quad(wall, u, v, hd(b), hd(a));
          quad(
            trim,
            edge(a, r, z + side * 0.09),
            edge(b, r, z + side * 0.09),
            edge(b, r + thickness, z + side * 0.09),
            edge(a, r + thickness, z + side * 0.09)
          );
        }
      }
    }
    function arcDeTriomphe() {
      const limestone2 = 15129533, marble = 16774362, carve = 11770745;
      box(stone, 0, 0, 0, 32, 1.24, 17);
      box(chalk, 0, 1.24, 0, 30, 0.55, 15);
      for (const side of [-1, 1]) {
        const x = 9.6 * side;
        box(limestone2, x, 1.79, 0, 8.8, 17.35, 12);
        box(chalk, x, 1.79, 0, 9.5, 1.68, 12.75);
        box(marble, x, 3.47, 0, 9.32, 0.52, 12.62);
        box(marble, x, 12.45, 0, 9.1, 0.66, 12.38);
        for (const face of [0, pi]) at(0, 0, face, () => {
          panel(carve, x, 4.2, 6.07, 5.55, 7.53);
          for (const offset of [-3.61, 3.61])
            panel(marble, x + offset, 4.02, 6.09, 0.29, 8.43);
          for (let j = 0; j < 4; j++) panel(14667443, x, 5 + j * 2.1, 6.04, 8.7, 0.14);
          panel(marble, x, 11.8, 6.27, 5.83, 0.41);
          for (const h of [-1, 0, 1]) {
            const xx = x + h * 1.55;
            const top = h === 0 ? 10.6 : 8.95;
            box(chalk, xx, 4.23, 6.35, 1.28, top - 4.23, 0.65);
            round(marble, xx, top, 6.35, 0.8, 0.9, 0.4, 5);
            const sign = h || 1;
            tri(chalk, p(xx - sign * 1.08, 4.24, 6.73), p(xx + 0.68, 4.27, 6.79), p(xx, top - 0.11, 7.24));
            tri(marble, p(xx - 0.56, top - 2.61, 6.76), p(xx + 0.75, top - 0.61, 7.09), p(xx + sign * 1.54, top + 0.26, 6.69));
          }
          panel(carve, x, 14.57, 6.05, 6.45, 2.57);
          for (let j = -2; j <= 2; j++) panel(chalk, x + j * 1.2, 15, 6.12, 0.7, 1.65);
        });
        at(0, 0, side * quarter, () => {
          panel(ash, 0, 1.8, 14.05, 4.85, 6.2);
          for (let j = 0; j < 8; j++) {
            const a = j * pi / 8, b = (j + 1) * pi / 8;
            tri(
              ash,
              p(0, 8, 14.05),
              p(2.43 * Math.cos(a), 8 + 2.43 * Math.sin(a), 14.05),
              p(2.43 * Math.cos(b), 8 + 2.43 * Math.sin(b), 14.05)
            );
          }
        });
      }
      arch(0, 13, 5.2, 12, limestone2, marble);
      box(ash, 0, 19.13, 0, 28.76, 0.51, 12.76);
      box(marble, 0, 19.64, 0, 29.3, 0.82, 13.35);
      box(carve, 0, 20.46, 0, 27.9, 2.56, 12);
      for (const face of [0, pi]) at(0, 0, face, () => {
        for (let i = -9; i <= 9; i++) panel(chalk, i * 1.42, 20.77, 6.05, 0.81, 1.83);
      });
      box(marble, 0, 23.02, 0, 30.3, 0.96, 13.82);
      box(limestone2, 0, 23.98, 0, 28.38, 3.66, 12.12);
      for (const face of [0, pi]) at(0, 0, face, () => {
        for (let i = -4; i <= 4; i++) {
          box(chalk, i * 3.14, 24.25, 6.13, 0.8, 2.79, 0.62);
          if (i < 4) panel(ash, i * 3.14 + 1.57, 24.71, 6.13, 1.83, 1.51);
        }
      });
      box(marble, 0, 27.64, 0, 29.2, 0.76, 13.04);
      box(9471859, 0, 28.4, 0, 27.7, 0.43, 11.54);
      for (let j = -5; j <= 5; j++) {
        cap(j % 2 ? 12103579 : 12695457, rect(j * 2.41, 28.86, 0, 2.28, 10.76));
      }
      for (const edge of [-1, 1]) {
        box(ash, 0, 29.31, edge * 5.66, 27.7, 0.17, 0.32);
        for (let j = -6; j <= 6; j++) box(chalk, j * 2.2, 29.32, edge * 5.66, 0.48, 0.42, 0.39);
      }
      for (const side of [-1, 1]) {
        box(chalk, 0, 28.75, side * 5.72, 28, 0.58, 0.5);
        box(chalk, side * 13.77, 28.75, 0, 0.5, 0.58, 11);
      }
    }
    function invalides() {
      const stonework = 14996921, gold = 14460487, roof = 6186594;
      box(stonework, 0, 0.28, 0, 10.4, 7.24, 8.74);
      box(chalk, 0, 7.52, 0, 10.84, 0.5, 9.02);
      box(roof, 0, 8.02, 0, 10.37, 0.52, 8.53);
      for (const sign of [-1, 1]) {
        box(stone, sign * 5.2, 0.3, 0, 2.1, 6.1, 8.6);
        box(slate, sign * 5.2, 6.4, 0, 2.4, 0.88, 8.7);
        for (let i = 0; i < 3; i++) panel(shade, sign * 5.25, 1.21 + i * 1.6, 4.36, 0.65, 1.1);
      }
      box(stone, 0, 0.38, 4.34, 8.6, 0.73, 2.4);
      panel(ash, 0, 1.11, 4.41, 2.7, 5.16);
      for (const x of [-3.4, -2.2, 2.2, 3.4]) round(chalk, x, 1.11, 5, 0.46, 5.84, 0.34, 6);
      box(chalk, 0, 6.95, 5, 8.6, 0.58, 1.33);
      tri(stonework, p(-4.3, 7.53, 5.63), p(4.3, 7.53, 5.63), p(0, 9.34, 5.63));
      round(ash, 0, 8.5, 0, 4.32, 3.47, 4.32, 16);
      for (let i = 0; i < 12; i++) at(0, 0, i * pi / 6, () => box(stonework, 0, 8.53, 4.32, 0.89, 3.44, 0.47));
      round(stonework, 0, 11.97, 0, 4.73, 0.63, 4.73, 16);
      round(roof, 0, 12.6, 0, 4.35, 1.76, 4.35, 16);
      round(gold, 0, 14.36, 0, 4.69, 0.43, 4.69, 16);
      const profile = [[4.56, 14.79], [4.49, 16.16], [4.05, 17.78], [3.28, 19.06], [2.13, 20.08], [1.22, 20.53]];
      for (let i = 1; i < profile.length; i++) {
        const [r, a] = profile[i - 1], [s2, b] = profile[i];
        round(i === 1 || i === 5 ? gold : 11045452, 0, a, 0, r, b - a, s2, 16);
        for (let j = 0; j < 12; j++) at(0, 0, j * pi / 6, () => {
          quad(16766071, p(-0.21, a, r + 0.07), p(0.21, a, r + 0.07), p(0.15, b, s2 + 0.07), p(-0.15, b, s2 + 0.07));
        });
      }
      round(gold, 0, 20.53, 0, 1.35, 0.5);
      round(7693903, 0, 21.03, 0, 0.91, 1.61);
      round(gold, 0, 22.64, 0, 1.19, 1.33, 0.32);
      round(brass, 0, 23.97, 0, 0.23, 2.33, 0.09, 6);
      box(brass, 0, 25.47, 0, 1.36, 0.17, 0.17);
    }
    function boulevards(main) {
      const { sx, sz, heading } = main, ux = Math.sin(heading), uz = Math.cos(heading);
      const dot = sx * ux + sz * uz, len = Math.sqrt(dot * dot + 26 * 26 - sx * sx - sz * sz) - dot;
      const roads = [], lots = [];
      function survey(x, z, endX, endZ, w, artery = false) {
        const dx = endX - x, dz = endZ - z, l = Math.hypot(dx, dz);
        const u = dx / l, v = dz / l;
        roads.push({ x, z, u, v, l, w, artery });
        const dr = artery ? 1.35 : 0;
        avenue(x, z, endX + u * dr, endZ + v * dr, w);
        if (artery) avenues.at(-1).artery = true;
      }
      survey(sx, sz, sx + ux * len, sz + uz * len, 4.27, true);
      if (sx !== 11) survey(11, -7, sx, sz, 4.26);
      for (const [x, z, w] of [[-26, -1, 2.43], [-24, 10, 2.25], [-13, 23, 2.52], [4, 26, 3.04], [22, 14, 2.65], [26, 0, 2.25]]) {
        const d = Math.abs(uz * (x - sx) - ux * (z - sz));
        if (d > 6.3 || ux * (x - sx) + uz * (z - sz) < 0) survey(11, -7, x, z, w);
      }
      function slot(x, z, r) {
        if (z < -3.18 + r || Math.hypot(x, z) > 25.93 - r + 1.24 * Math.sin(0.29 * x + 0.17 * z) || Math.hypot(x - 11, z + 7) < 11.66 + r) return false;
        for (const lane of roads) {
          const u = (x - lane.x) * lane.v - (z - lane.z) * lane.u;
          if (Math.abs(u) < lane.w * 0.5 + r + 0.41) return false;
        }
        return lots.every((q) => Math.abs((x - q.x) * q.u + (z - q.z) * q.v) > q.w + r || Math.abs((x - q.x) * q.v - (z - q.z) * q.u) > q.d + r);
      }
      for (const { x, z, u, v, l, w, artery } of roads) for (const side of [-1, 1]) {
        const depth = artery ? 4.7 : 3.96, offset = side * (w / 2 + depth / 2 + (artery ? 1.17 : 0.79));
        const ok = (t) => {
          for (const off of [-0.5, 0, 0.5]) {
            const d = offset + depth * off;
            if (!slot(x + t * u + d * v, z + t * v - d * u, 0.31)) return false;
          }
          return true;
        };
        for (let a = sx !== 11 && artery ? 0 : 8; a < l; ) {
          if (!ok(a)) {
            a += 0.45;
            continue;
          }
          let b = a;
          while (b <= l + 0.6 && ok(b)) b += 0.43;
          b -= 0.43;
          if (b - a > 3.65) {
            const t = (a + b) * 0.5, h = (b - a) * 0.5, xx = x + t * u + offset * v, zz = z + t * v - offset * u;
            lots.push({ x: xx, z: zz, u, v, w: h + 0.16, d: depth * 0.5 + 0.26 });
            const n = Math.max(1, Math.round(2 * h / 4.94));
            const start = side > 0 ? 1 : -1;
            at(xx, zz, Math.atan2(-v * start, u * start), () => {
              box(11905426, 0, -0.32, 0, 2 * h + 0.51, 0.77, depth + 0.98);
              terrace(-h, 0, h, 0, depth, n, artery ? 4 : 3);
            });
          }
          a = b + 0.47;
        }
      }
      for (const { x, z, u, v, l, w, artery } of roads) {
        if (l < 13) continue;
        for (const s2 of [-1, 1]) for (let t = l - 1.1; t > 10.75; t -= 3.78) {
          const off = s2 * (w / 2 + 1.42), xx = x + u * t + v * off, zz = z + v * t - u * off;
          if (slot(xx, zz, 0.88)) streetTree(xx, zz, artery ? 4.4 : 3.46);
        }
      }
    }
    function parisQuarter() {
      paving(26);
      const axis = plan == null ? void 0 : plan.boulevard;
      for (const [x, z, w] of [
        [4, 28, 3.7],
        [24, 15, 2.53],
        [28, -4, 2.16],
        [22, -19, 2.52],
        [6, -26, 2.2],
        [-14, -21, 2.47],
        [-28, -3, 2.8],
        [-25, 10, 3.1],
        [-12, 24, 2.26]
      ]) if (!axis || z < -6)
        avenue(11, -7, x, z, w);
      round(9274747, 11, 0.49, -7, 11.37, 0.12, 11.37, 24);
      round(13023651, 11, 0.61, -7, 10.82, 0.13, 10.82, 24);
      at(11, -7, -0.27, () => scaled(0.713, arcDeTriomphe));
      at(-8.4, -10.83, -0.14, invalides);
      terrace(-20, -10, -15, -18, 4.8, 2, 4);
      terrace(-14, -20, 4, -23.1, 5.8, 4, 4);
      terrace(8.7, -21.5, 17.5, -18.8, 4.36, 2, 4);
      terrace(20.5, -15.5, 25, -8.4, 4, 2, 4);
      if (axis) {
        terrace(-25.3, -6.18, -20.3, -10.02, 3.96, 2, 4);
        boulevards(axis);
        return;
      }
      terrace(24.64, -2.3, 22.52, 6.46, 4.26, 2, 4);
      terrace(-25.3, -6.18, -20.3, -10.02, 3.96, 2, 4);
      terrace(-24.55, 2.7, -1.97, -1.87, 4.55, 5, 4);
      terrace(-21.7, 7.46, -5, 2.52, 3.93, 4, 3);
      terrace(-18.52, 13.44, -1.21, 6.76, 4.54, 4, 4);
      terrace(-11.33, 20.59, 0.49, 12.8, 4.48, 3, 4);
      terrace(-5.48, 24.06, 1.43, 19.78, 4.2, 2, 3);
      terrace(14.25, 3.14, 20.16, 14.34, 4.5, 3, 3);
      terrace(11.12, 14.1, 14.11, 20.23, 4.29, 1, 3);
      terrace(7.65, 20.52, 11.28, 22.71, 3.84, 1, 3);
      for (let j = 0; j < 7; j++) {
        const z = 3 + j * 3.32, x = 11 - (z + 7) * 0.2;
        for (const sign of [-1, 1]) streetTree(x + sign * 2.48, z, 2.92 + random() * 0.63);
      }
      fringe(26.5);
      for (const [x, z] of [[-25, 6], [-21, 13], [-16, 17], [-19, 15], [-11, -23], [0, -17], [19, 17], [24, 11], [26, 6], [23, -3], [-14, 20]])
        streetTree(x, z, 3.1 + random() * 1.27);
    }
    function capital() {
      var _a2, _b2;
      if (district === "fr") {
        parisQuarter();
        return true;
      }
      const kits = {
        gb: window.GloryNorth,
        ca: window.GloryNorth,
        us: window.GloryNorth,
        pu: window.GloryCentral,
        au: window.GloryCentral,
        common: window.GloryCentral,
        ru: window.GloryEast,
        tk: window.GloryEast,
        eg: window.GloryEast,
        it: window.GlorySouth,
        es: window.GlorySouth
      };
      const group = (_b2 = (_a2 = window.GloryAsia) == null ? void 0 : _a2.cities[district]) == null ? void 0 : _b2.group;
      const factory = group ? window["Glory" + group] : kits[district];
      if (!factory) return false;
      const plans = factory({
        river,
        plan,
        afloat,
        seeded,
        pi,
        quarter,
        walls,
        roofs,
        slate,
        stone,
        chalk,
        ash,
        tiles,
        brick,
        oak,
        beams,
        shade,
        pane,
        brass,
        green,
        slateTiles,
        clayTiles,
        limestone,
        limestoneTrim,
        iron,
        random,
        pick,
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
        house,
        tree,
        scaled,
        line,
        avenue,
        paving,
        streetTree,
        fringe,
        terrace,
        townhouse,
        arch,
        title
      });
      plans[district]();
      return true;
    }
    function farm() {
      const { plot, a, c: c2 } = field || GloryFields.plan(seed, random);
      function hedge(u, v, h) {
        const [x2, z2] = plot(u, v);
        const r = 0.52 + h * 0.33;
        round(5266224, x2, -0.12, z2, r * 0.81, h * 0.68, r, 6);
        round(pick([7635262, 8622664, 6649918]), x2, h * 0.56, z2, r, h * 0.44, r * 0.42, 6);
      }
      for (let j = 0; j < 11; j++) {
        if (random() < 0.27) continue;
        hedge(-0.89 + j * 0.076, a + random() * 0.036, 1.13 + random() * 0.89);
      }
      for (let j = 0; j < 6; j++) if (random() > 0.19) hedge(0.42 + j * 0.076, c2, 1.25 + random() * 0.61);
      for (const [u, v] of [[-0.81, a], [-0.68, 0.68], [0.76, 0.45], [0.83, 0.33], [-0.57, a]]) {
        streetTree(...plot(u, v), 2.86 + random() * 3.44);
      }
      const [x, z] = plot(0.43, -0.52);
      at(x, z, -0.04, () => {
        house(0, 0, 0, 8.6, 5.6, 3.5, pick(clayTiles), chalk);
        if (tier >= 3) course(0, 5.98, () => {
          house(-6.36, 0.21, 0, 4.02, 4.96, 3.12, slate, 13212264, true);
          box(beams, -6.36, 2.82, 2.81, 4.12, 0.17, 0.23);
          for (const x2 of [-8.19, -4.55]) box(beams, x2, 0.03, 2.81, 0.21, 2.86, 0.23);
        }, 3);
        box(ash, 0, -0.37, 0, 9.1, 0.52, 6.12);
        if (tier >= 2) course(0, 4.63, () => {
          house(4.72, 3.42, pi * 0.51, 4.92, 3.42, 2.27, slate, 12034169, true);
          for (let j = 0; j < 4; j++) round(beams, -3.84 + j * 1.73, 0, 5.42, 0.13, 1.25, 0.11, 4);
          for (const h of [0.54, 0.97]) box(8741698, -1.24, h, 5.42, 5.39, 0.13, 0.12);
        }, 2);
      });
      if (tier >= 3) for (const [u, v] of [[-0.55, 0.52], [-0.31, 0.61], [-0.36, 0.34]]) {
        const [x2, z2] = plot(u, v);
        course(0, 3.58, () => {
          round(13015630, x2, -0.14, z2, 1.65, 1.81, 1.52, 8);
          round(14266982, x2, 1.66, z2, 1.83, 1.87, 0.18, 8);
        });
      }
    }
    const mark = () => new Map(Array.from(faces, ([paint, data]) => [paint, data.length]));
    const bands = upgrade ? /* @__PURE__ */ new Map() : null;
    function course(lo, hi, draw2, stage = upgrade) {
      if (!upgrade || !(Array.isArray(stage) ? stage.includes(upgrade) : stage === upgrade)) return draw2();
      const start = mark();
      draw2();
      for (const [color, points] of faces) {
        const first = (start.get(color) || 0) / 3, last = points.length / 3;
        if (first === last) continue;
        if (!bands.has(color)) bands.set(color, []);
        bands.get(color).push({ first, last, lo: lo * scale, hi: hi * scale });
      }
    }
    const kit = {
      tier,
      upgrade,
      course,
      plan,
      afloat,
      seeded,
      seed,
      name,
      region,
      random,
      pick,
      p,
      at,
      scaled,
      line,
      tri,
      quad,
      rect,
      cap,
      link,
      box,
      round,
      panel,
      gable,
      house,
      streetTree,
      avenue,
      paving,
      terrace,
      townhouse,
      arch,
      fringe,
      mark,
      verge
    };
    let site;
    switch (kind) {
      case "street":
        draw(kit);
        break;
      case "industry":
      case "factory":
        site = GloryFoundry(kit);
        break;
      case "stable":
        site = GloryStud(kit);
        break;
      case "farm":
      case "farmland":
        farm();
        break;
      case "port":
        return GloryHarbor.build(THREE, tier, seed, upgrade, boats);
      case "city":
        if (plan == null ? void 0 : plan.waterTown) {
          site = GloryChannelTowns.build(kit, plan.waterTown);
          break;
        }
        if (!landmark || !capital()) {
          site = regional(region) ? GloryRegionalBorough(kit) : GloryBorough(kit);
          if (regional(region)) site.region = region;
        }
        break;
    }
    const result = new THREE.Group();
    if (plan) result.userData.plan = plan;
    if (site) result.userData.site = site;
    if (avenues.length) result.userData.avenues = avenues;
    result.name = kind + " · " + (name || seed || "");
    for (const [color, positions] of faces) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geometry.computeVertexNormals();
      const urban = kind === "city" || kind === "street" || !!site, tinted = urban || kind === "farmland";
      if (tinted) {
        const tint = new Float32Array(positions.length);
        for (let i = 0; i < positions.length; i += 3) {
          const x = positions[i], y = positions[i + 1], z = positions[i + 2];
          const grain = 0.048 * Math.sin(2.18 * x + z * 3.41) + 0.052 * Math.cos(0.89 * x - z * 0.73);
          const k = (urban ? 0.67 + 0.36 * Math.min(1, Math.max(0, y / 6.35)) : 0.88) + grain;
          tint[i] = k;
          tint[i + 1] = k;
          tint[i + 2] = k + 0.023;
        }
        geometry.setAttribute("color", new THREE.BufferAttribute(tint, 3));
      }
      const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color, vertexColors: tinted }));
      mesh.userData.paint = color;
      if (verges.has(color)) mesh.userData.verge = verges.get(color);
      if (upgrade) mesh.userData.courses = bands.get(color);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      result.add(mesh);
    }
    return result;
  }
  function mapScale(item, kind, special, angle) {
    var _a, _b;
    if ((_a = item.userData.plan) == null ? void 0 : _a.waterTown) return 1;
    if (!["city", "industry", "factory", "stable"].includes(kind)) return 1;
    const c = Math.cos(angle), s = Math.sin(angle);
    let reach = 0;
    for (const mesh of item.children) {
      const v = mesh.geometry.attributes.position.array;
      for (let j = 0; j < v.length; j += 3) {
        if (v[j + 1] < 0) continue;
        const x = Math.abs(c * v[j] + s * v[j + 2]), z = Math.abs(c * v[j + 2] - s * v[j]);
        reach = Math.max(reach, x / 32, z / 36 + x / 64);
      }
    }
    if (special === "capital_fr.png" && ((_b = item.userData.plan) == null ? void 0 : _b.boulevard)) return 1.3;
    const extent = kind === "city" ? special ? 1.18 : 1.08 : 1;
    return reach ? extent / reach : 1;
  }
  function blendSite(T, mesh, parts, ground) {
    let mask, base = 0;
    for (const part of parts) {
      const grade = part.userData.verge;
      if (grade) {
        mask != null ? mask : mask = new Uint8Array(mesh.geometry.attributes.position.count);
        mask.set(grade.mix, base + grade.start);
        const normal = mesh.geometry.attributes.normal;
        for (let j = 0; j < grade.mix.length; j++) normal.setXYZ(base + grade.start + j, 0, 1, 0);
      }
      base += part.geometry.attributes.position.count;
    }
    if (!mask) return;
    mesh.geometry.setAttribute("verge", new T.BufferAttribute(mask, 1, true));
    const mat = mesh.material, finish = mat.onBeforeCompile;
    const { kind, texture, rect, tint } = ground;
    mat.customProgramCacheKey = () => "glory.verge." + kind;
    mat.onBeforeCompile = (shader) => {
      finish.call(mat, shader);
      shader.uniforms.groundTint = { value: tint };
      if (texture) shader.uniforms.groundMap = { value: texture };
      shader.uniforms.groundRect = { value: rect };
      const vary = "varying vec3 edgeSample;\n";
      shader.vertexShader = vary + "uniform vec4 groundRect; attribute float verge;\n" + shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
          vec2 groundXZ=(modelMatrix*vec4(position,1.)).xz;
          edgeSample=vec3(groundXZ-groundRect.xy,verge);`);
      const sample = texture ? "texture2D(groundMap,vec2(.5)+edgeSample.xy*groundRect.zw).rgb" : "vec3(1.)";
      const finishGround = kind === "drill" ? "float edge=smoothstep(.43,.81,edgeSample.z);" : `
          vec3 mottling=texture2D(etch,edgeSample.xy/64.).rgb-.5;
          float fine=texture2D(etch,edgeSample.xy/249.).g-.5;
          float edge=smoothstep(.43,.81,edgeSample.z+.085*mottling.g+.09*fine);
          edge*=smoothstep(.045,.15,under.r+under.g+under.b);
          under*=1.+.68*mottling.r+.42*mottling.g+.41*fine;`;
      shader.fragmentShader = vary + "uniform vec3 groundTint; uniform sampler2D groundMap; uniform vec4 groundRect;\n" + shader.fragmentShader.replace("#include <alphamap_fragment>", `#include <alphamap_fragment>
          if(edgeSample.z>.32){
            vec3 under=${sample};
            ${finishGround}
            diffuseColor.rgb=mix(diffuseColor.rgb,under*groundTint,edge);
          }`);
    };
  }
  window.GloryArchitecture = { build, street, mapScale, regional, blendSite };
})();
