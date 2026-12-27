"use strict";
window.GloryFoundry = function(k) {
  var _a, _b, _c;
  const {
    tier,
    upgrade,
    course,
    region,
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
    streetTree
  } = k;
  const pi = Math.PI, Q = pi / 2, stacks = [];
  const rank = Math.min(4, tier), south = region === "south";
  const east = region === "ottoman" || region === "maghreb" ? GloryEasternWorks(k) : null;
  const tree = (_a = east == null ? void 0 : east.palm) != null ? _a : streetTree;
  const brick = (_b = east == null ? void 0 : east.wall) != null ? _b : pick(south ? [11956046, 12351317] : [11361090, 11032640, 11757132, 10245443]);
  const oxide = (_c = east == null ? void 0 : east.ashlar) != null ? _c : 8799030, clinker = east ? 9655356 : 7421746, coal = 3486778, soot = 3222827, iron = 4278348;
  const slate = pick([4543329, 5398121, 5002336]), ridge = 6845050, blue = 5268082;
  const stone = 10655619, sill = 14403492, cream = 14865076, oak = 8672824, timber = 6570283;
  const brass = 13738571, patina = 5796459, cinder = 6971990;
  function rod(color, a, b, r, R = r, n = 4) {
    const [x, y, z] = a, dx = b[0] - x, dy = b[1] - y, dz = b[2] - z;
    const h = Math.hypot(dx, dz), l = Math.hypot(h, dy), u = h ? dz / h : 1, v = h ? -dx / h : 0;
    const ring = ([X, Y, Z], radius) => Array.from({ length: n }, (_, j) => {
      const t = (j * 2 - 1) * pi / n, s = radius * Math.sin(t), c = radius * Math.cos(t) / l;
      return p(X + u * s - v * dy * c, Y - h * c, Z + v * s + u * dy * c);
    });
    const start = ring(a, r), end = ring(b, R);
    link(color, start, end);
    cap(color, end);
    cap(color, start.reverse());
  }
  function archHead(x, y, z, r, rise, paint, trim) {
    const point = (i, offset) => p(x - (r + offset) * Math.cos(i * pi / 6), y + (rise + offset) * Math.sin(i * pi / 6), z);
    for (let i = 0; i < 6; i++) {
      const a = point(i, 0), b = point(i + 1, 0);
      tri(paint, b, a, p(x, y, z));
      quad(trim, a, b, point(i + 1, 0.18), point(i, 0.18));
    }
  }
  function sash(x, y, z, w, h) {
    const r = w * 0.5;
    panel(oxide, x, y - 0.05, z, w + 0.31, h + 0.05);
    panel(soot, x, y, z + 0.027, w, h);
    if (east) east.arch(x, y + h, z + 0.027, r, 0.51, 0, coal);
    else archHead(x, y + h, z + 0.027, r, 0.27, coal, sill);
    panel(blue, x, y + 0.105, z + 0.04, w - 0.21, h - 0.18);
    panel(coal, x, y, z + 0.057, 0.11, h + 0.22);
    panel(coal, x, y + h * 0.57, z + 0.07, w, 0.1);
    panel(soot, x, y + h - 0.1, z + 0.07, w, 0.1);
    panel(cream, x, y - 0.18, z + 0.081, w + 0.32, 0.18);
  }
  function portal(x, z, w, h, fire) {
    const r = w * 0.5;
    for (const s of [-1, 1]) {
      box(oxide, x + s * (r + 0.15), 0.42, z, 0.38, h - 0.42, 0.37);
      box(stone, x + s * (r + 0.15), 0.37, z, 0.54, 0.68, 0.52);
      box(sill, x + s * (r + 0.15), h - 0.21, z, 0.54, 0.23, 0.5);
      panel(timber, x + s * r * 0.62, 0.48, z + 0.07, r * 0.72, h - 0.48);
    }
    panel(soot, x, 0.47, z + 0.05, w, h - 0.47);
    if (east) east.arch(x, h, z + 0.11, r, 0.81, 0, coal);
    else archHead(x, h, z + 0.11, r, 0.68, coal, sill);
    panel(sill, x, h + 0.51, z + 0.14, 0.36, 0.5);
    for (const s of [-1, 1]) {
      for (const y of [1.05, h - 0.47]) panel(coal, x + s * r * 0.6, y, z + 0.09, r * 0.71, 0.12);
      rod(oak, [x + s * r * 0.93, 1.18, z + 0.12], [x + s * r * 0.32, h - 0.55, z + 0.12], 0.116);
    }
    if (fire) {
      panel(10174753, x, 0.64, z + 0.073, r * 0.52, 1.68);
      panel(15235117, x, 0.72, z + 0.08, r * 0.44, 1.36);
      panel(16763491, x, 0.78, z + 0.09, r * 0.33, 0.94);
      panel(iron, x, 1.47, z + 0.1, r * 0.52, 0.16);
    }
  }
  function stack(x, z, h, r) {
    at(x, z, 0, () => {
      box(cinder, 0, -0.21, 0, 4.08, 1.27, 4.08);
      box(clinker, 0, 1.06, 0, 3.61, 3.54, 3.61);
      box(oxide, 0, 4.6, 0, 3.93, 0.53, 3.93);
      box(sill, 0, 5.13, 0, 3.51, 0.29, 3.51);
      const top = r * 0.63;
      if (east) {
        round(clinker, 0, 5.42, 0, r, h - 5.42, top, 8);
        for (const t of [0.17, 0.39, 0.61, 0.83]) {
          const rr = r + (top - r) * t, y = 5.42 + (h - 5.42) * t;
          round(oxide, 0, y, 0, rr + 0.08, 0.47, rr + 0.04, 8);
          round(iron, 0, y + 0.48, 0, rr + 0.12, 0.16, rr + 0.11, 8);
        }
        round(east.tile, 0, h - 1.47, 0, top + 0.19, 0.37, top + 0.25, 8);
        round(sill, 0, h - 1.1, 0, top + 0.27, 0.39, top + 0.42, 8);
        round(cinder, 0, h - 0.71, 0, top + 0.4, 0.71, top + 0.33, 8);
        round(soot, 0, h, 0, top - 0.04, 0.028, top - 0.04, 8);
        stacks.push(p(0, h + 0.035, 0));
        return;
      }
      round(brick, 0, 5.42, 0, r, h - 5.42, top, 10);
      for (const f of [0.23, 0.56, 0.8]) {
        const radius = r + (top - r) * f + 0.042;
        round(iron, 0, 5.42 + (h - 5.42) * f, 0, radius, 0.17, radius, 10);
      }
      round(oxide, 0, h - 1.64, 0, top + 0.04, 0.56, top + 0.32, 10);
      round(clinker, 0, h - 1.08, 0, top + 0.32, 0.66, top + 0.31, 10);
      round(cinder, 0, h - 0.42, 0, top + 0.38, 0.42, top + 0.38, 10);
      round(soot, 0, h, 0, top - 0.04, 0.028, top - 0.04, 10);
      stacks.push(p(0, h + 0.035, 0));
    });
  }
  function lantern(width, y, depth) {
    const span = width * 0.83, rise = depth * 0.31;
    gable(slate, y, width + 0.69, depth + 0.68, rise, 0.64);
    const base = y + rise - 0.91;
    box(coal, 0, base, 0, span, 1.73, 2.72);
    for (const side of [0, pi]) at(0, 0, side, () => {
      const n = Math.round(span / 1.38);
      for (let j = 0; j < n; j++) panel(ridge, span * ((j + 0.5) / n - 0.5), base + 0.17, 1.384, span / n - 0.17, 1.43);
      for (let j = 1; j < 4; j++) panel(coal, 0, base + 0.08 + j * 0.36, 1.407, span, 0.11);
    });
    box(iron, 0, base + 1.68, 0, span + 0.67, 0.25, 3.35);
    gable(slate, base + 1.93, span + 0.64, 3.27, 0.81, 1.02);
    box(ridge, 0, base + 2.68, 0, span - 1.31, 0.17, 0.24);
    return base + 2.84;
  }
  function bell(y) {
    box(cream, 0, y - 0.91, 0, 3.3, 1.24, 3.24);
    box(iron, 0, y + 0.23, 0, 3.63, 0.28, 3.63);
    for (const side of [0, Q, pi, -Q]) at(0, 0, side, () => {
      box(cream, 1.27, y + 0.48, 1.27, 0.38, 2.25, 0.38);
      rod(cream, [1.22, y + 1.74, 1.27], [0.54, y + 2.51, 1.27], 0.13);
      rod(cream, [-1.22, y + 1.74, 1.27], [-0.54, y + 2.51, 1.27], 0.13);
    });
    round(brass, 0, y + 1, 0, 0.81, 0.44, 0.51);
    round(12488774, 0, y + 1.44, 0, 0.51, 0.78, 0.34);
    round(soot, 0, y + 2.22, 0, 0.14, 0.41);
    box(iron, 0, y + 2.57, 0, 3.76, 0.35, 3.76);
    round(patina, 0, y + 2.92, 0, 2.59, 1.52, 0.47, 4);
    round(brass, 0, y + 4.44, 0, 0.17, 1.11, 0.08, 6);
    panel(brass, 0.44, y + 5.17, 0, 0.97, 0.4);
  }
  function mill() {
    const bays = rank === 1 ? 5 : rank === 2 || narrow ? 7 : 9, w = bays * 2.77, d = 8.12;
    const floors = rank < 3 ? 2 : 3, eave = 4.57 + 2.63 * (floors - 1);
    const outer = (lo, hi, draw) => course(lo, hi, draw, [2, 3]);
    if (rearStreet) {
      if (east) east.arch(0, 1.93, 0, 1.9, 1.89, d);
      else k.arch(0, 1.93, 1.9, d, brick, sill);
      box(brick, 0, 4.16, 0, 8.31, 2.51, d);
      box(sill, 0, 4.11, 0, 8.31, 0.18, d + 0.23);
      for (const s of [-1, 1]) {
        box(cinder, s * 3.03, -0.12, 0, 2.25, 1.18, d + 0.65);
        box(brick, s * 3.03, 1, 0, 2.25, 3.16, d);
      }
      for (const angle of [0, pi]) at(0, 0, angle, () => {
        const z = d * 0.5 + 0.056;
        for (const s of [-1, 1]) {
          box(sill, s * 2.07, 0.51, z, 0.34, 1.46, 0.34);
          box(sill, s * 2.11, 1.83, z, 0.57, 0.22, 0.52);
          box(oxide, s * 3.82, 1, z, 0.32, 5.62, 0.25);
          panel(coal, s * 2.95, 1.26, z, 0.76, 1.76);
          panel(sill, s * 2.95, 3.02, z, 0.96, 0.17);
        }
        for (const i of [-1, 0, 1]) sash(i * 2.77, 4.46, z, 1.61, 1.46);
        box(sill, 0, 3.64, z, 0.4, 0.55, 0.39);
      });
    }
    for (let j = 0; j < bays; j++) {
      const bay2 = j - (bays - 1) / 2, stage = Math.abs(bay2) - 1, x = bay2 * 2.77;
      if (rearStreet && Math.abs(bay2) <= 1) continue;
      const place = (draw) => stage >= 2 ? course(0, 10, draw, stage) : draw();
      place(() => {
        box(cinder, x, -0.12, 0, 2.77, 1.18, d + 0.65);
        box(brick, x, 1, 0, 2.77, 5.67, d);
        box(sill, x, 4.05, 0, 2.77, 0.18, d + 0.23);
        for (const a of [0, pi]) at(x, 0, a, () => {
          const z = d * 0.5 + 0.016;
          if (!bay2) portal(0, z, 2.3, 3.01, false);
          else sash(0, 1.39, z + 0.04, 1.61, 1.68);
          sash(0, 4.02, z + 0.04, 1.61, 1.68);
          box(oxide, -1.385, 1, z, 0.32, 5.62, 0.25);
        });
      });
    }
    outer(0, 10, () => {
      for (const a of [Q, -Q]) at(0, 0, a, () => {
        const z = w * 0.5 + 0.016;
        box(cinder, 0, -0.12, z, d + 0.65, 1.18, 0.49);
        for (let i = -1; i <= 1; i++) for (let j = 0; j < floors; j++)
          sash(i * d / 3, 1.39 + j * 2.63, z + 0.04, 1.61, 1.68);
        for (const s of [-1, 1]) box(oxide, s * d / 2, 1, z, 0.33, eave - 1.18, 0.26);
      });
    });
    outer(6.61, 20.5, () => {
      box(brick, 0, 6.65, 0, w, eave - 6.65, d);
      if (floors === 3) {
        box(sill, 0, 6.68, 0, w + 0.21, 0.18, d + 0.23);
        for (const a of [0, pi]) at(0, 0, a, () => {
          for (let j = 0; j < bays; j++) {
            const x = 2.77 * (j - bays / 2);
            sash(x + 1.385, 6.65, d / 2 + 0.056, 1.61, 1.68);
            box(oxide, x, 6.62, d * 0.5 + 0.016, 0.32, eave - 6.8, 0.25);
          }
        });
      }
      box(oxide, 0, eave - 0.51, 0, w + 0.33, 0.36, d + 0.35);
      box(sill, 0, eave - 0.15, 0, w + 0.51, 0.23, d + 0.53);
      if (east) {
        east.cornice(w, d, eave + 0.07, east.africa);
        const n = rank < 3 ? 3 : 5, step = w / n;
        for (let i = 0; i < n; i++) {
          const j = i - (n - 1) / 2;
          east.dome(j * step, eave + 0.56, 0, step * (j ? 0.426 : 0.52), true);
        }
        const z2 = d / 2 + 0.32;
        box(timber, 0, 4.08, z2, 5.88, 0.19, 0.72);
        box(east.tile, 0, 4.27, z2, 6.08, 0.16, 0.84);
        for (const s of [-1, 1]) {
          box(oxide, s * 2.65, 0.54, z2 + 0.1, 0.52, 3.56, 0.52);
          box(sill, s * 2.65, 3.76, z2 + 0.1, 0.76, 0.32, 0.76);
        }
        return;
      }
      const roof = lantern(w, eave + 0.09, d);
      if (rank >= 3) bell(roof - 0.22);
      const z = d * 0.5 + 0.34;
      tri(brick, p(-2.72, eave, z), p(2.72, eave, z), p(0, eave + 1.77, z));
      for (const s of [-1, 1]) rod(sill, [s * 2.79, eave, z], [0, eave + 1.81, z], 0.226);
      rod(iron, [0, eave + 0.71, z], [0, eave + 0.71, z + 0.18], 0.46, 0.46, 10);
      rod(brass, [0, eave + 0.71, z + 0.19], [0, eave + 0.71, z + 0.22], 0.32, 0.32, 10);
    });
  }
  function shop(w, d, h, forge) {
    var _a2;
    const wall = forge ? brick : (_a2 = east == null ? void 0 : east.wall) != null ? _a2 : pick([12687221, 12157024, 12220761]), roof = forge ? slate : 8931384;
    box(cinder, 0, -0.24, 0, w + 0.5, 1.16, d + 0.49);
    box(wall, 0, 0.89, 0, w, h - 0.89, d);
    for (const a of [0, pi]) at(0, 0, a, () => {
      panel(oxide, 0, h - 0.49, d / 2 + 0.03, w, 0.35);
      for (let i = -2; i <= 2; i++) sash(i * w / 5, 1.54, d / 2 + 0.06, 1.43, h - 2.74);
      for (let i = -2; i < 2; i++) box(oxide, (i + 0.5) * w / 5, 0.82, d / 2, 0.26, h - 1.18, 0.39);
    });
    if (east) {
      east.cornice(w, d, h, east.africa);
      if (forge) east.dome(w * 0.27, h + 0.47, 0, 1.99, true);
      else for (const s of [-1, 1]) {
        const x = s * w * 0.235;
        box(oxide, x, h + 0.41, 0, 2.41, 1.29, 2.41);
        for (const a of [0, Q, pi, -Q]) at(x, 0, a, () => {
          panel(soot, 0, h + 0.91, 1.22, 1.72, 0.58);
          for (const i of [-1, 0, 1]) panel(oak, 0.47 * i, h + 0.91, 1.24, 0.12, 0.61);
        });
        box(east.tile, x, h + 1.7, 0, 2.81, 0.23, 2.81);
      }
    } else if (forge) lantern(w, h, d);
    else gable(roof, h, w + 0.58, d + 0.53, d * 0.37, 0.39);
    for (const a of [Q, -Q]) at(0, 0, a, () => {
      const z = w * 0.5 + 0.13;
      if (!east) tri(wall, p(-d * 0.51, h, z), p(d * 0.51, h, z), p(0, h + d * 0.295, z));
      for (const s of [-1, 1]) {
        if (!east) rod(oxide, [s * d * 0.54, h - 0.03, z], [0, h + d * 0.305, z], 0.21);
        box(oxide, s * (d * 0.5 - 0.14), 0.52, z, 0.5, h - 0.42, 0.41);
        panel(coal, s * 2.46, 1.25, z + 0.035, 0.71, 2.01);
        panel(sill, s * 2.46, 3.26, z + 0.061, 0.91, 0.17);
      }
      box(sill, 0, h - 0.25, z, d + 0.19, 0.29, 0.49);
      if (!east) for (let j = 0; j < 3; j++) panel(coal, 0, h + 0.2 + j * 0.31, z + 0.18, 2.37 - 0.43 * j, 0.19);
      portal(0, z, 3.21, 3.26, forge && a === -Q);
    });
  }
  function derrick() {
    box(cinder, 0, -0.18, 0, 2.05, 1.22, 2.04);
    box(timber, 0, 1.02, 0, 0.76, 5.76, 0.73);
    box(oak, -1.72, 6.06, 0, 5.45, 0.44, 0.49);
    rod(oak, [0, 2.14, 0], [-3.64, 6.18, 0], 0.35);
    for (const y of [1.04, 2.45, 5.4, 6.5]) box(iron, 0, y, 0, 0.84, 0.25, 0.8);
    rod(coal, [-4.06, 6.27, 0.21], [-4.06, 3.45, 0.13], 0.058);
    rod(coal, [-4.06, 6.27, -0.21], [-4.06, 3.45, -0.13], 0.058);
    rod(brass, [-4.06, 3.47, -0.17], [-4.06, 3.47, 0.17], 0.29, 0.29, 8);
    for (const s of [-1, 1]) {
      const x = -4.06 + s * 1.34;
      box(timber, x, 0.33, 0, 0.72, 0.62, 1.88);
      rod(coal, [-4.06, 3.34, 0], [x, 1.34, 0.5], 0.053);
      rod(coal, [-4.06, 3.34, 0], [x, 1.34, -0.5], 0.053);
    }
    rod(iron, [-6.18, 1.48, 0], [-2.17, 1.48, 0], 0.43, 0.64, 9);
    rod(soot, [-6.38, 1.48, 0], [-6.05, 1.48, 0], 0.52, 0.52, 9);
    rod(soot, [-2.58, 1.48, 0], [-2.36, 1.48, 0], 0.69, 0.69, 9);
    rod(coal, [-4.07, 1.48, -0.84], [-4.07, 1.48, 0.84], 0.22, 0.22, 6);
  }
  function stores(x, z, angle) {
    at(x, z, angle, () => {
      for (let i = 0; i < 3; i++) {
        const xx = i * 1.62;
        round(oak, xx, 0.32, 0, 0.65, 1.01, 0.8);
        round(oak, xx, 1.33, 0, 0.8, 0.89, 0.65);
        for (const y of [0.62, 1.76]) round(iron, xx, y, 0, 0.756, 0.16);
      }
      for (let j = 0; j < 4; j++) box(j % 2 ? oak : timber, 1.55, 0.31 + j * 0.32, 1.6, 5.51 - j * 0.24, 0.29, 1.09);
    });
  }
  function freight() {
    const pine = 13868130;
    function crate(x, y, z, a, w, h, d, banded = false) {
      at(x, z, a, () => {
        box(banded ? oak : 12024900, 0, y, 0, w, h, d);
        const c = banded ? iron : pine;
        for (const s of [-1, 1]) box(c, s * w * 0.397, y, 0, 0.125, h + 0.062, d + 0.074);
        for (const edge of [0, pi]) at(0, 0, edge, () => {
          for (const t of [0.054, h - 0.105]) panel(c, 0, y + t, d / 2 + 0.033, w, 0.103);
          if (!banded) rod(pine, [-w * 0.37, y + 0.15, d / 2 + 0.05], [w * 0.37, y + h - 0.16, d / 2 + 0.05], 0.099);
        });
        for (const s of [-1, 1]) cap(timber, rect(0, y + h + 0.011, s * d * 0.16, w, 0.039));
        if (banded) cap(sill, rect(0, y + h + 0.019, 0, w * 0.34, d * 0.38));
      });
    }
    for (const x of [-1.34, 0, 1.32]) box(timber, x, 0.29, 0, 0.26, 0.41, 2.66);
    for (const s of [-1, 1]) {
      crate(s * 0.923, 0.7, -0.548, 0, 1.766, 1.47, 1.403);
      crate(s * 0.911, 0.7, 0.795, 0, 1.741, 1.08, 1.11, true);
    }
    crate(0.39, 2.232, -0.45, 0.067, 1.96, 1.18, 1.13, true);
    crate(-0.68, 1.843, 0.77, -0.042, 1.41, 0.88, 0.88);
  }
  function cart() {
    for (const u of [-1, 1]) {
      box(oak, 1.15, 1.47, u * 0.63, 6.19, 0.23, 0.23);
      box(oak, 0, 1.85, u * 0.94, 4.26, 0.57, 0.17);
      for (const x of [-1.89, 0, 1.89]) box(timber, x, 1.49, u * 1.04, 0.16, 1.14, 0.17);
    }
    box(timber, 0, 1.63, 0, 4.28, 0.23, 2.01);
    for (const x of [-1.41, 1.41]) {
      rod(iron, [x, 1.39, -1.41], [x, 1.39, 1.41], 0.16, 0.16, 6);
      for (const s of [-1, 1]) {
        const hub = [x, 1.39, s * 1.22];
        const pt = (a) => [x + 0.83 * Math.cos(a), 1.39 + 0.83 * Math.sin(a), s * 1.22];
        for (let j = 0; j < 12; j++) {
          rod(iron, pt(j * pi / 6), pt((j + 1) * pi / 6), 0.11);
          if (j % 2 === 0) rod(oak, hub, pt(j * pi / 6), 0.077);
        }
      }
    }
    for (let j = -1; j <= 1; j++) rod(iron, [-1.88, 2.14, j * 0.53], [1.88, 2.14, j * 0.53], 0.28, 0.28, 6);
  }
  function lodge(side) {
    var _a2, _b2;
    const w = 8.12, d = 5.76, high = side < 0;
    const h = high ? 5.79 : 4.11, tone = (_a2 = east == null ? void 0 : east.wall) != null ? _a2 : high ? 12020041 : 12750441;
    const front = d * 0.5;
    box(cinder, 0, -0.08, 0, w + 0.38, 1.04, d + 0.42);
    box(tone, 0, 0.96, 0, w, h - 0.96, d);
    for (const a of [0, pi]) at(0, 0, a, () => {
      for (const j of [-1, 0, 1]) {
        const x = j * 2.54;
        if (high || j) {
          panel(sill, x, 1.1, front + 0.03, 1.38, 1.68);
          panel(coal, x, 1.21, front + 0.06, 1.12, 1.45);
          panel(timber, x, 1.21, front + 0.09, 0.1, 1.45);
          panel(oak, x, 2.19, front + 0.09, 1.1, 0.13);
        } else if (a === 0) {
          panel(timber, 0, 0.89, front + 0.03, 2.16, 2.31);
          for (const s of [-0.45, 0.45]) panel(oak, s, 0.99, front + 0.08, 0.76, 2.09);
        }
        if (high) {
          panel(cream, x, 3.42, front + 0.03, 1.72, 1.85);
          panel(coal, x, 3.55, front + 0.06, 1.46, 1.61);
          for (const t of [-0.24, 0.24]) panel(blue, x + t, 3.66, front + 0.09, 0.37, 1.31);
        }
      }
      if (high) box(sill, 0, 3.04, front, w + 0.1, 0.14, 0.23);
    });
    for (const s of [-1, 1]) at(0, 0, s * Q, () => {
      panel(timber, 0, 0.56, w * 0.5 + 0.05, 1.74, 2.65);
      box(cream, 0, 3.21, w * 0.5 + 0.16, 2.1, 0.24, 0.45);
      if (high) panel(coal, 0, 3.68, w * 0.5 + 0.04, 1.06, 1.26);
    });
    box((_b2 = east == null ? void 0 : east.ashlar) != null ? _b2 : oxide, 0, h - 0.26, 0, w + 0.27, 0.29, d + 0.32);
    if (east) {
      east.cornice(w, d, h, east.africa);
      if (!east.africa) for (const x of [-1.9, 1.9]) east.dome(x, h + 0.52, 0, 1.69, true);
    } else {
      box(iron, 0, h, 0, w + 0.51, 0.26, d + 0.56);
      gable(high ? slate : 9980980, h + 0.24, w + 0.69, d + 0.7, 1.76, 1.39);
      if (high) {
        box(oxide, 1.83, h + 0.85, -0.49, 0.92, 1.99, 0.84);
        box(cinder, 1.83, h + 2.84, -0.49, 1.11, 0.26, 1);
      }
    }
  }
  function coalBay(side) {
    const a = side * 1.06;
    const gate = sideStreet(side);
    if (onRoad(side * 17, -9.3, 2.76)) return;
    const corner = onRoad(side * 18.9, -10.8, 2.45);
    at(side * (corner ? 16.78 : gate ? 17.51 : 16.83), corner ? -8.92 : -10.07, -a, () => k.scaled(corner ? 0.65 : gate ? 1 : 1.15, () => {
      for (const x of [-2, 2]) for (const z of [-1.52, 1.52]) box(timber, x, 0.1, z, 0.31, 3.46, 0.31);
      for (const i of [-1, 1]) {
        box(cinder, 0, 0.37, i * 1.54, 3.75, 1.48, 0.17);
        box(oak, i * 1.98, 0.37, 0, 0.22, 1.74, 3.14);
        round(coal, i * 0.89, 0.37, 0.06, 1.31, 2.16, 0.58, 6);
      }
      box(iron, 0, 3.56, 0, 4.76, 0.19, 3.97);
      if (east) box(east.tile, 0, 3.74, 0, 4.88, 0.25, 4.02);
      else gable(7948352, 3.74, 4.88, 4.09, 0.9, 0.62);
    }));
  }
  const { lane: reserve, near, build, entries, onRoad } = GloryWorksCourt(k, false, east);
  const apron = east ? 12427902 : stone;
  const tones = east ? [11704179, apron, 12953731, 13413764, 13873540, 14860687] : [9997691, apron, 11247757, 11773327, 12233878, 14075564];
  const wear = (x, z) => Math.max(0, Math.min(1, Math.max(Math.abs(x) - 4.5, Math.abs(z) - 6) / 11));
  function lane(path, y, width, entry = false) {
    if (!entry) reserve(path, y, width);
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1], dx = path[i][0] - x, dz = path[i][1] - z;
      const span = Math.hypot(dx, dz);
      if (!span) continue;
      const n = Math.ceil(span / 1.45), ux = dz / span, uz = -dx / span;
      let prev;
      for (let j = 0; j <= n; j++) {
        const u = x + dx * j / n, v = z + dz * j / n;
        const row = [-0.5, -0.448, -0.27, -0.231, 0.231, 0.27, 0.448, 0.5].map((f) => p(u + width * f * ux, y, v + width * f * uz));
        if (prev) {
          const t = wear(u - dx / (2 * n), v - dz / (2 * n)), stone2 = 1 + Math.round(3 * t);
          const rim = t > 0.8 ? 5 : stone2 + (t > 0.33 ? 1 : 0), rut = t > 0.3 ? stone2 - 2 : 1;
          const paints = [rim, stone2, rut, stone2, rut, stone2, rim];
          for (let b = 0; b < 7; b++) quad(tones[paints[b]], prev[b], row[b], row[b + 1], prev[b + 1]);
        }
        prev = row;
      }
    }
  }
  const flank = (side) => entries.find((e) => e.s === side && e.b < 1.66);
  const sideStreet = (side) => entries.some((e) => e.s === side && e.b >= 1.82 && e.b < 2.71);
  const narrow = sideStreet(-1) || sideStreet(1);
  const cross = -4.33;
  for (const { b, s, end } of entries) {
    if (b < 1.66) {
      lane([[0, b < 0.81 ? 7.48 : b > 1.18 ? 2.26 : 0.48], end], 0.557, 3.68);
    } else if (b < 2.71) {
      const x = s * Math.min(21.16, Math.max(b > 2.48 ? 18.17 : 14.12, Math.abs(end[0]) * 0.76));
      lane([[x, cross], end], 0.546, 3.55);
    } else if (b < pi - 0.06) lane([[0, -21.59], end], 0.493, 3.68);
  }
  lane([[0, 5.76], [0, 20.45]], 0.522, 5.09, true);
  const rearStreet = near(pi, pi - 2.71);
  if (rearStreet) lane([[0, -4.86], [0, -17.08], [0, -19.28], [0, -22.48]], 0.483, 3.94);
  box(cinder, 0, 0.05, cross, 43.8, 0.477, 3.7);
  lane([[-21.9, cross], [-17, cross], [17, cross], [21.9, cross]], 0.536, 3.7);
  for (let row = -1; row <= 1; row++) for (let j = -16; j <= 16; j++) {
    const x = j * 1.29 + row * 0.3, t = wear(x, cross), i = (j + 16 + Math.abs(row)) % 3;
    const tile = Math.max(0, Math.min(5, Math.round(3 * t) + i));
    cap(tones[tile], rect(x, 0.543, cross + row * 0.56, 1.24, 0.52));
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 15; j++) {
      const x = s * (3.65 + j * 1.23), t = wear(x, cross), kerb = tones[1 + Math.round(4 * t)];
      if (!sideStreet(s) || Math.abs(Math.abs(x) - 12.7) > 2.18)
        box(kerb, x, 0.53, cross - 1.76, 1.19, 0.024 + 0.085 * t, 0.21);
      if (Math.abs(Math.abs(x) - 9.43) > 1.46)
        box(kerb, x, 0.53, cross + 1.76, 1.19, 0.024 + 0.081 * t, 0.21);
    }
    for (const z of [cross - 1.82, cross + 1.82]) {
      round(oxide, s * 20.6, 0.5, z, 0.24, 0.86, 0.21, 6);
      round(iron, s * 20.6, 1.36, z, 0.28, 0.14, 0.27, 6);
    }
  }
  for (let r = 0; r < 8; r++) for (let col = 0; col < 12; col++)
    cap(apron, rect((col - 5.5) * 1.625, 0.505, 0.37 + (r - 3.5) * 11.63 / 8, 1.625, 11.63 / 8));
  for (const s of [-1, 1]) {
    for (let j = 0; j < 12; j++) {
      cap(cinder, rect(s * 9.42, 0.517, j * 0.96 - 4.94, 0.27, 0.88));
      cap(iron, rect(s * 9.42, 0.526, j * 0.96 - 4.94, 0.1, 0.63));
    }
  }
  for (let j = 0; j < 9; j++) for (let i = -1; i <= 1; i++) {
    const z = 5.54 + j * 0.89, x = i * 1.29 + 0.16 * (j % 2 ? 1 : -1);
    cap(tones[1 + Math.round(3 * wear(x, z)) + (i + j + 2) % 2 - (j % 3 === 0 ? 1 : 0)], rect(x, 0.529, z, 1.22, 0.81));
  }
  const flecks = tones.slice(0, 3);
  for (let j = 0; j < 110; j++) {
    const x = random() * 18 - 9, z = random() * 11 - 5;
    cap(pick(flecks), rect(x, 0.511 + random() * 4e-3, z, 0.35 + random() * 0.73, 0.28));
  }
  at(0, -10.89, 0, mill);
  course(5.41, 24.6, () => stack(-5.3, -17.26, 16.2 + rank * 1.81 + random() * 0.63, 1.81));
  if (rank >= 2) course(upgrade === 2 ? 0 : 5.41, 21.6, () => stack(5.68, -17.26, 13.54 + rank * 1.78 + random() * 0.51, 1.59));
  const third = onRoad(17.43, -9.1, 3) ? rearStreet ? [11.69, -17.19] : [0, -17.26] : [narrow ? 17.43 : 16.38, -9.1];
  if (rank >= 4) {
    course(0, 16.9, () => stack(...third, 16.14 + random() * 0.64, 1.56));
    if (!narrow) course(0, 4, () => {
      box(clinker, 14.24, -0.12, -9.1, 3.57, 3.32, 2.59);
      box(cinder, 14.24, 3.19, -9.1, 3.57, 0.41, 2.85);
    }, 4);
  }
  const wingFaces = [];
  function wing(side, draw) {
    const e = flank(side);
    if (!e || e.b < 0.81) return at(side * 15.1, 4.82, -side * (Q + 0.171), draw);
    const north = e.b <= 1.18, z = north ? 0.81 : 11.24;
    wingFaces.push({ side, x: side * 15.84, z: z + (north ? 3.14 : -3.14), yaw: north ? 0 : pi });
    return at(side * 15.84, z, north ? 0 : pi, () => k.scaled(0.83, draw));
  }
  course(0, 10.5, () => wing(-1, () => shop(rank >= 3 ? 11.48 : 11.25, 6.71, rank >= 3 ? 5.76 : 4.88, true)), 3);
  if (rank >= 2) k.seeded(15, () => course(0, 9, () => wing(1, () => shop(rank >= 4 ? 11.62 : 11.53, 6.65, rank >= 4 ? 5.87 : 4.94, false)), [2, 4]));
  else {
    course(0, 5.6, () => wing(1, () => {
      for (const z of [-2.27, 2.27]) for (const x of [-4.21, 0, 4.21]) box(timber, x, 0, z, 0.41, 3.72, 0.41);
      if (east) {
        box(timber, 0, 3.53, 0, 9.91, 0.23, 5.88);
        box(east.tile, 0, 3.76, 0, 10.11, 0.16, 6.03);
      } else gable(8931384, 3.53, 9.91, 5.88, 1.84, 0.53);
      for (const s of [-1, 1]) box(timber, 0, 3.21, s * 2.22, 9.52, 0.44, 0.54);
      for (const x of [-2.26, 2.26]) for (let j = 0; j < 6; j++) box(j % 2 ? timber : oak, x, 0.28 + j * 0.37, 0, 4.07, 0.34, 3.53);
    }));
  }
  for (const side of [-1, 1]) {
    const road = flank(side);
    if (road) {
      if (road.b > 0.81) at(side * 8.48, 16.37, pi + side * 0.33, () => k.scaled(0.83, () => lodge(side)));
    } else at(side * 9.46, 15.46, pi + side * 0.549, () => lodge(side));
  }
  coalBay(-1);
  if (rank < 4) course(0, 5.21, () => coalBay(1), 4);
  if (!flank(1)) at(9.94, 9.48, 0.11, derrick);
  if (rank >= 2 && !flank(-1)) course(0, 3.42, () => at(-8.28, -0.08, -0.11, cart), 2);
  if (!flank(-1)) stores(-10.16, 8.54, -0.19);
  const bay = flank(-1) ? [5.56, 0.12, 7.16, 9.94] : [5.56];
  const landing = bay.find((z) => !onRoad(-7.42, z, 2.41));
  if (landing != null) at(-7.42, landing, -0.076, freight);
  function annex(w, d, glazed, side) {
    var _a2, _b2;
    const h = glazed ? 4.72 : side < 0 ? 3.76 : 3.27, f = d / 2;
    const trim = (_a2 = east == null ? void 0 : east.trim) != null ? _a2 : sill, body = (_b2 = east == null ? void 0 : east.wall) != null ? _b2 : glazed ? brick : 10840138;
    box(body, 0, 0.35, 0, w, h - 0.35, d);
    box(oxide, 0, 0.36, 0, w + 0.12, 0.43, d + 0.12);
    box(trim, 0, h - 0.24, 0, w + 0.29, 0.25, d + 0.28);
    const n = Math.max(2, Math.round(w / (glazed ? 2.32 : 2.8))), bay2 = w / n;
    for (const a of [0, pi]) at(0, 0, a, () => {
      for (let i = 0; i < n; i++) {
        const x = bay2 * (i + 0.5 - n / 2);
        if (glazed) {
          const ww = Math.min(1.36, bay2 - 0.69);
          panel(trim, x, 1.21, f + 0.025, ww + 0.29, 2.58);
          panel(blue, x, 1.37, f + 0.05, ww, 2.26);
          panel(soot, x, 1.37, f + 0.08, 0.13, 2.26);
          panel(iron, x, 2.71, f + 0.09, ww, 0.12);
        } else {
          panel(timber, x, 0.43, f + 0.026, bay2 - 0.43, 2.21);
          for (const s of [-1, 1]) panel(oak, x + s * 0.22 * (bay2 - 0.4), 0.44, f + 0.056, 0.39 * (bay2 - 0.4), 2.09);
          for (const y of [1.08, 2.24]) panel(soot, x, y, f + 0.092, bay2 - 0.51, 0.109);
          panel(cream, x, 2.63, f + 0.07, bay2 - 0.12, 0.17);
        }
      }
      for (let i = 0; i <= n; i++) box(oxide, (i - n / 2) * (w - 0.18) / n, 0.51, f, 0.21, h - 0.74, 0.28);
    });
    for (const a of [Q, -Q]) at(0, 0, a, () => {
      panel(soot, 0, 1.61, w * 0.5 + 0.04, d * 0.48, 1.05);
      for (let j = 0; j < 3; j++) panel(oak, 0, 1.71 + j * 0.31, w * 0.5 + 0.062, d * 0.49, 0.11);
      panel(trim, 0, 2.65, w * 0.5 + 0.07, d * 0.66, 0.16);
    });
    if (east) {
      east.cornice(w, d, h, false);
      if (glazed) east.dome(-side * w * 0.22, h + 0.36, 0, 1.08, true);
    } else {
      gable(glazed ? slate : side < 0 ? 7948605 : 9982014, h, w + 0.52, d + 0.49, 0.35 * d, 0.37);
      if (glazed && w > 5.2) {
        const y = h + d * 0.29;
        box(coal, 0, y, 0, w * 0.73, 0.72, 1.17);
        for (let j = 0; j < n; j++) box(ridge, (j + 0.5 - n / 2) * w * 0.69 / n, y + 0.13, 0, w * 0.57 / n, 0.49, 1.22);
        box(iron, 0, y + 0.72, 0, w * 0.79, 0.18, 1.48);
      }
    }
  }
  if (!rearStreet) build(0, -21.29, pi, 12.65, 3.44, (w, d) => annex(w, d, false, -1));
  else for (const s of [-1, 1]) build(s * 6.23, -20.69, pi - s * 0.14, 5.42, 2.74, (w, d) => annex(w, d, false, s));
  for (const s of [-1, 1]) {
    const row = (w, d) => annex(w, d, true, s), storage = (w, d) => annex(w, d, false, s);
    if (!flank(s)) build(s * 21.14, 3.49, s * (Q - 0.167), 9.04, 3.23, row);
    if (sideStreet(s) || !build(s * 13.48, -16.47, s * 2.457, 7.83, 3.29, s < 0 ? row : storage)) {
      const x = s * (narrow ? 9.47 : 11.33), height = 3.28 + random() * 1.27;
      if (!onRoad(x, -16.42, 1.74)) tree(x, -16.42, height);
    }
    if (!flank(s) && !build(s * 17.72, 12.8, s * 0.876, 7.06, 3.37, s < 0 ? storage : row) && !onRoad(s * 15.31, 12.07, 2.12))
      tree(s * 15.31, 12.07, 3.43 + random() * 0.96);
  }
  const fronts = [];
  if (upgrade && (wingFaces.length || rank === 4 && third[1] < -10)) {
    if (rank < 4) fronts.push({ x: 0, z: -6.18, y: 0, width: narrow ? 19.6 : 24.9, height: rank === 2 ? 10.15 : 13.65, yaw: 0 });
    const side = rank === 3 ? -1 : 1, wingFace = wingFaces.find((f) => f.side === side);
    fronts.push({
      y: 0,
      width: wingFace ? 10.14 : 12.53,
      height: 8.16,
      ...wingFace || { x: side * 11.29, z: 4.04, yaw: -side * Q }
    });
    for (const [x, , z] of stacks) {
      const back = z < -10;
      fronts.push({ x: back ? x : x + 2.55, z: back ? z - 2.31 : z, width: 4.46, height: 15.27, yaw: back ? pi : Q, y: 0 });
    }
  }
  return { stacks, fronts, workStyle: east ? region : null, court: { floor: 0.524, horse: [0.4, 1.4, 0.21], gun: [0, 2.3, 0.21] }, posts: [
    [-4.5, -3.46],
    [4.5, -3.46],
    [-7.99, 2.99],
    [8.3, 2.59],
    [-3.85, 8.48],
    [3.22, 6.93],
    [-14.49, 14.22],
    [-5.34, 16.68],
    [6.44, 15.61],
    [9.03, -4.17]
  ], radius: 24.5 };
};
