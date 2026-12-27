"use strict";
window.GloryRiverTown = /* @__PURE__ */ (() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (v) => (v = clamp(v, 0, 1), v * v * (3 - 2 * v));
  const deck = 5.64;
  function chart(active, grid, style) {
    var _a;
    const { left, top, sample, tw, th, water, wet } = grid;
    const towns = /* @__PURE__ */ new Map(), banks = /* @__PURE__ */ new Map(), spans = [], grades = /* @__PURE__ */ new Map();
    const sites = [];
    for (const { i, p } of active) {
      const c = style(i);
      if (c) sites.push({ i, p, ...c });
    }
    const priority = (c) => c.special ? 0 : c.kind === "city" ? 1 : 2;
    sites.sort((a, b) => priority(a) - priority(b));
    for (const c of sites) {
      const { i, p } = c, fronts = [], shared = [];
      for (const b of GloryRivers.banks(grid, p)) {
        const sx = p.x + b.d * b.nx, sz = p.y + b.d * b.nz;
        const peer = spans.find((s) => s.cell !== i && Math.hypot(s.sx - sx, s.sz - sz) < 25);
        if (peer) {
          if (peer.nx * b.nx + peer.nz * b.nz < -0.4) shared.push(peer);
          continue;
        }
        const span = plan(c, b, fronts[0]);
        if (spans.some((s) => Math.hypot(s.x - span.x, s.z - span.z) < 24)) continue;
        Object.assign(span, { sx, sz, cell: i, kind: c.kind, edge: b.edge });
        spans.push(span);
        fronts.push(span);
      }
      if (fronts.length) {
        const first = fronts[0];
        first.more = fronts.slice(1);
        towns.set(i, first);
      } else if (c.kind !== "city" && shared.length) {
        for (const b of shared) if (!b.native && !b.partner) b.partner = c.kind;
      }
      if (fronts.length || shared.length) banks.set(i, fronts.concat(shared));
    }
    function plan(c, b, primary) {
      const { p } = c;
      const { nx, nz } = b, thames = !primary && c.special === "capital_gb.png", canal = !primary && c.special === "capital_common.png";
      const native = thames || canal;
      const width = native ? thames ? 11.6 : 6.3 : clamp(b.width * 0.92, 7.65, 9.2);
      const shift = native ? 0 : primary ? (p.x - primary.q.x) * nx + (p.y - primary.q.y) * nz : 6.3;
      const q = (primary == null ? void 0 : primary.q) || { x: p.x - nx * shift, y: p.y - nz * shift };
      const mid = native ? thames ? 13.96 : 4 : primary ? Math.max(26.4 + width / 2 - shift, Math.min(b.d, 36)) : 17.35 + width / 2;
      const x = p.x + nx * mid, z = p.y + nz * mid;
      const span = {
        nx,
        nz,
        x,
        z,
        q,
        width,
        d: mid + shift,
        native,
        thames,
        secondary: !!primary,
        inner: [18.15, 18.15],
        deck: thames ? 3.85 : deck,
        side: b.max >= -b.min ? 1 : -1
      };
      const tail = [];
      if (!native) for (const sign of [-1, 1]) {
        const end = sign < 0 ? -b.min : b.max, len = clamp(end * 0.8, 14, 24);
        const delta = [0.69, 0.82, 0.96].reduce((sum, k) => sum + b.at(sign * Math.min(end, k * len)).d - mid, 0) / 3;
        tail.push({ len, drift: clamp(delta, -5, 5) });
      }
      const section = (t) => {
        const s = Math.abs(t), end = t < 0 ? -b.min : b.max;
        if (native) {
          if (s >= end) return null;
          const old2 = b.at(t);
          if (thames) {
            const scale2 = GloryThames.scale, [near, far] = GloryThames.banks(-t / scale2);
            const blend3 = ease((s - 36) / Math.max(1, end - 36));
            const m2 = scale2 * (near + far) / 2, w = scale2 * (far - near);
            return { old: old2, m: m2 + (old2.d - m2) * blend3, w: w + (old2.width - w) * blend3 };
          }
          const straight = Math.min(34, end * 0.72);
          const blend2 = 1 - ease((s - straight) / (end - straight));
          return { old: old2, m: old2.d + (mid - old2.d) * blend2, w: old2.width + (width - old2.width) * blend2 };
        }
        const { len, drift } = tail[t < 0 ? 0 : 1];
        if (s > Math.max(end, len)) return null;
        const old = b.at(clamp(t, b.min, b.max));
        const f = clamp((s - 6) / (len - 6), 0, 1);
        const m = mid + drift * f * f;
        const blend = ease((s - len * 0.85) / Math.max(1, end - len * 0.85));
        return { old, m: m + (old.d - m) * blend, w: width + (old.width - width) * blend };
      };
      if (canal) span.outlet = section;
      if (!native) span.tail = (sign) => {
        const { len } = tail[sign > 0 ? 1 : 0], n = Math.ceil(len);
        return Array.from({ length: n + 1 }, (_, j) => {
          const t = sign * (j / n) * len, { m, w } = section(t);
          return { x: p.x + nx * m - nz * t, z: p.y + nz * m + nx * t, nx, nz, w: w / 2 };
        });
      };
      span.cut = () => {
        var _a2;
        const radius = Math.ceil(68 / sample), u = Math.round((p.x - left) / sample), v = Math.round((p.y - top) / sample);
        for (let j = Math.max(0, v - radius); j <= Math.min(th - 1, v + radius); j++) {
          for (let k = Math.max(0, u - radius); k <= Math.min(tw - 1, u + radius); k++) {
            const a = left + sample * k - p.x, h = top + sample * j - p.y;
            const t = nx * h - nz * a, s = Math.abs(t), d = nx * a + nz * h;
            const index = j * tw + k, reach = ((_a2 = span.linked) == null ? void 0 : _a2[t > 0 ? 1 : 0]) ? null : section(t);
            if (reach) {
              const { old, m, w } = reach;
              if (Math.abs(d - old.d) <= old.width / 2 + 0.6) water[index] = 0;
              if (Math.abs(d - m) <= w / 2) water[index] = 1;
            }
            const radius2 = Math.hypot(d + shift, s);
            if (thames) {
              const edge = Math.hypot(t, d) - 33.5;
              if (edge < 8 && !water[index]) grades.set(index, { mix: 1 - ease(edge / 8), y: span.deck - 0.81 });
            } else if (!primary && radius2 < 31 && !water[index]) grades.set(index, { mix: 1 - ease((radius2 - 22) / 9), y: deck - 0.64 });
            if (thames && reach && s < 43) {
              const edge = Math.abs(d - reach.m) - reach.w / 2;
              const limit = d > reach.m ? 25 : 31;
              const mix = (1 - ease((s - limit) / 9)) * (1 - ease((edge - 3.6) / 3.2));
              const bank = ease((edge + 0.86) / 3.3);
              if (mix) grades.set(index, { mix, y: -5 + (span.deck + 4.16) * bank });
            }
          }
        }
      };
      return span;
    }
    GloryRiverBends.plan(spans, wet);
    for (const span of spans) {
      span.cut();
      delete span.cut;
    }
    for (const span of spans) if (span.thames) {
      const y = span.deck - 0.81;
      for (const { i, p } of sites) {
        if (towns.has(i) || Math.hypot(p.x - span.q.x, p.y - span.q.y) > 65) continue;
        const u = (p.x - left) / sample, v = (p.y - top) / sample, r = 43 / sample;
        for (let j = Math.max(0, Math.ceil(v - r)); j <= Math.min(th - 1, v + r); j++) {
          for (let k = Math.max(0, Math.ceil(u - r)); k <= Math.min(tw - 1, u + r); k++) {
            const index = j * tw + k, old = grades.get(index);
            if (water[index] || old && old.y !== y) continue;
            const mix = 1 - ease((sample * Math.hypot(k - u, j - v) - 33.5) / 9.5);
            if (mix > ((_a = old == null ? void 0 : old.mix) != null ? _a : 0)) grades.set(index, { mix, y });
          }
        }
      }
    }
    const runs = spans.flatMap((s) => s.runs || []);
    runs.sort((a, b) => Number(!!a.branch) - Number(!!b.branch));
    for (const run of runs) GloryRiverBends.grade(run, grid, grades, deck);
    return { towns, banks, spans, grades };
  }
  function scale(item, angle, k, span) {
    var _a;
    if (span == null ? void 0 : span.thames) return GloryThames.scale;
    if (!span || span.native) return k;
    for (const other of span.more || []) k = scale(item, angle, k, other);
    const c = Math.cos(angle), s = Math.sin(angle);
    const dx = c * span.nx - s * span.nz, dz = s * span.nx + c * span.nz;
    let reach = 0;
    for (const m of item.children) {
      const a = m.geometry.attributes.position.array;
      for (let j = 0; j < a.length; j += 3) reach = Math.max(reach, dx * a[j] + dz * a[j + 2]);
    }
    const work = span.kind !== "city";
    const setback = work ? 3.17 : ((_a = span.more) == null ? void 0 : _a.length) ? 1.31 : 0.47;
    return Math.min(k, (span.d - span.width / 2 - setback) / Math.max(0.1, reach));
  }
  function place(item, span, special, kind, street) {
    if (!special || span.native) item.rotation.y = kind !== "city" && street != null ? street : Math.atan2(span.nx, span.nz);
    const angle = item.rotation.y, k = GloryArchitecture.mapScale(item, kind, special, angle);
    item.scale.setScalar(scale(item, angle, k, span));
    item.position.set(span.q.x, span.deck - 0.45 * item.scale.x, span.q.y);
  }
  function joins(T, span, item) {
    if (!span.outlet) return null;
    const k = item.scale.x;
    const root = new T.Group(), v = [], colors = [], ink = new T.Color();
    const face = (tone, a, b, c, d) => {
      v.push(...a, ...b, ...c, ...a, ...c, ...d);
      ink.setHex(tone);
      for (let j = 0; j < 6; j++) colors.push(ink.r, ink.g, ink.b);
    };
    for (const sign of [-1, 1]) {
      const lo = 0.67, hi = 6.55, start = 24 * k;
      let prev;
      for (let j = 0; j <= 20; j++) {
        const t = (start + j * 0.56) * sign, section = span.outlet(t);
        if (!section) break;
        const f = ease(j / 14), base = item.position.y + 0.58 * k;
        const h = base - (base + 0.07) * ease(j / 20);
        const ends = [lo, hi].map((d, i) => [
          d * k * (1 - f) + (section.m + (i ? 1 : -1) * section.w * 0.47) * f - span.d,
          h,
          t
        ]);
        if (prev) {
          face(j % 5 ? 4552841 : 5670807, prev[0], prev[1], ends[1], ends[0]);
          for (let side = 0; side < 2; side++) {
            const offset = ([x, y, z], d, b2) => [x + (side ? d : -d), y + b2, z];
            const a = prev[side], b = ends[side];
            face(8879725, a, b, offset(b, 0, 0.58), offset(a, 0, 0.58));
            face(13022104, offset(a, 0, 0.58), offset(b, 0, 0.58), offset(b, 0.55, 0.58), offset(a, 0.55, 0.58));
            face(9273451, offset(a, 0.55, 0.58), offset(b, 0.55, 0.58), offset(b, 0.55, -6), offset(a, 0.55, -6));
          }
        }
        prev = ends;
      }
    }
    if (!v.length) return null;
    root.position.set(span.x, 0, span.z);
    root.rotation.y = -Math.atan2(span.nz, span.nx);
    root.add(masonry(T, v, colors));
    return root;
  }
  function masonry(T, a, colors) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(a, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
  }
  function returnLane(span, streets) {
    if (!span.secondary || span.kind === "city" || !(streets == null ? void 0 : streets.length)) return null;
    const { x, z, nx, nz } = span, start = span.width / 2 + 5.84;
    const a = { x: x - start * nx, z: z - start * nz };
    let end = null, best = Infinity;
    for (const { to, from, width } of streets) {
      const u = to.x - from.x, v = to.z - from.z;
      if (u * nx + v * nz < 0.72 * Math.hypot(u, v)) continue;
      const dist = Math.hypot(a.x - to.x, a.z - to.z);
      if (dist >= best) continue;
      best = dist;
      const t = Math.min(0.53, 1.1 / (Math.hypot(u, v) || 1));
      end = { x: to.x - u * t, z: to.z - v * t, y: to.y, width };
    }
    return end && best < 28 ? { a, end } : null;
  }
  function make(T, span, level, region, seed, streets, boats) {
    var _a;
    const works = span.kind !== "city" || !!span.partner, half = span.width / 2;
    const houses = span.kind === "city" ? clamp(level - 3, span.secondary || ((_a = span.more) == null ? void 0 : _a.length) ? 1 : 0, works ? 1 : 3) : 0;
    const root = GloryQuayBridge(T, { ...span, deck, level, region, seed, houses }, boats);
    if (works) root.add(GloryRiverWorks.front(T, span, level, region, seed, houses));
    root.position.set(span.x, deck, span.z);
    root.rotation.y = -Math.atan2(span.nz, span.nx);
    const a = [], colors = [], tone = new T.Color();
    function quad(paint, p, q, r, s) {
      a.push(...p, ...q, ...r, ...p, ...r, ...s);
      tone.setHex(paint);
      for (let j = 0; j < 6; j++) colors.push(tone.r, tone.g, tone.b);
    }
    const trim = region ? 15388835 : 14075306;
    const quays = GloryRiverBends.build(T, span, seed, region, houses, works);
    if (quays) root.add(quays);
    for (const sign of [-1, 1]) {
      for (let j = 0; j < 6; j++) {
        const lane = (k, z) => [sign * (half + 0.94 + k * 0.84), 0.042 - k * 9e-3, z];
        quad(j % 2 ? 13088670 : 12168341, lane(j, 1.78), lane(j + 1, 1.78), lane(j + 1, -1.78), lane(j, -1.78));
      }
      const link = sign < 0 && returnLane(span, streets);
      if (link) {
        const { end } = link, dx = end.x - span.x, dz = end.z - span.z, from = half + 5.84;
        const reach = -(dx * span.nx + dz * span.nz) - from, offset = dz * span.nx - dx * span.nz;
        const lane = (t, z) => [-from - reach * t, 0.018 + (end.y - deck + 0.013) * t, offset * ease(t) + z * (1 + (end.width / 3.44 - 1) * t)];
        if (reach > 0.02) for (let j = 0; j < 8; j++) {
          for (const [l, r, c] of [[-2, -1.72, trim], [-1.72, 1.72, j % 2 ? 13088670 : 12168341], [1.72, 2, trim]])
            quad(c, lane(j / 8, l), lane((j + 1) / 8, l), lane((j + 1) / 8, r), lane(j / 8, r));
        }
      }
      if (sign < 0 && span.secondary && span.kind === "city") {
        const tx = span.q.x - span.x, tz = span.q.y - span.z;
        const offset = (tz * span.nx - tx * span.nz) * 0.72, from = half + 5.88;
        const reach = Math.max(1, span.d - from - 13), n = Math.ceil(reach / 1.7);
        for (let j = 0; j < n; j++) {
          const lane = (k, z) => [-from - reach * k / n, 0.015 - 0.037 * k / n, z + offset * ease(k / n)];
          for (const [l, r, c] of [[-2, -1.72, trim], [-1.72, 1.72, j % 2 ? 13088670 : 12168341], [1.72, 2, trim]])
            quad(c, lane(j, l), lane(j + 1, l), lane(j + 1, r), lane(j, r));
        }
      }
    }
    root.add(masonry(T, a, colors));
    return { root, houses };
  }
  function extension(item, mesh, block) {
    const { start, end, x, z, yaw } = block.userData.extension;
    const angle = block.rotation.y - item.rotation.y, k = item.scale.x;
    const dx = block.position.x - item.position.x + Math.cos(block.rotation.y) * x + Math.sin(block.rotation.y) * z;
    const dz = block.position.z - item.position.z + Math.cos(block.rotation.y) * z - Math.sin(block.rotation.y) * x;
    const cs = Math.cos(item.rotation.y), sn = Math.sin(item.rotation.y);
    const attr = mesh.geometry.attributes.position, bind = attr.array.slice(start * 3, end * 3);
    let peak = 0;
    for (let i = 1; i < bind.length; i += 3) peak = Math.max(peak, bind[i]);
    const front = {
      x: (cs * dx - sn * dz) / k,
      z: (cs * dz + sn * dx) / k,
      y: (block.position.y - item.position.y) / k,
      yaw: angle + yaw - Math.PI / 2,
      width: 4.16 / k,
      height: peak / k
    };
    return { front, raise(t) {
      const ceiling = -0.15 + (peak + 0.15) * t;
      for (let j = start; j < end; j++) attr.setY(j, Math.min(ceiling, bind[3 * (j - start) + 1]));
      attr.needsUpdate = true;
    } };
  }
  return { chart, place, make, scale, joins, extension, returnLane };
})();
