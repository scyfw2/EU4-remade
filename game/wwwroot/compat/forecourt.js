"use strict";
window.GloryForecourt = /* @__PURE__ */ (() => {
  const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
  const ease = (x) => (x = clamp(x, 0, 1), x * x * (3 - 2 * x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const sides = [-1, 1];
  function plan(info, ends, frame, junctions2) {
    var _a;
    const { x, z, dx, dz, floor } = frame, { from, to } = info;
    const project = (v) => ({ x: (v.x - x) * dz - (v.z - z) * dx, z: (v.x - x) * dx + (v.z - z) * dz, y: v.y - floor });
    const res = 2, limit = 33, margins = [], foundations = [];
    const bridge = ends.some((end) => end.gate.bank), mouths = [];
    const index = (u) => Math.round((limit + u) * res);
    for (const [i, { plot, gate }] of ends.entries()) {
      const sign = sides[i], dest = i ? to : from;
      const edge = new Float32Array(2 * limit * res + 1).fill(21);
      margins.push(edge);
      if (gate.bank) {
        edge.fill(0);
        continue;
      }
      const o = project(plot.origin), v = plot.mesh.geometry.attributes.position.array;
      const mask = (_a = plot.mesh.geometry.attributes.verge) == null ? void 0 : _a.array;
      let radius2 = 0, top = -Infinity;
      for (let j = 0; j < v.length; j += 9) {
        if (mask && (mask[j / 3] || mask[j / 3 + 1] || mask[j / 3 + 2])) {
          for (let k = j; k < j + 9; k += 3) {
            radius2 = Math.max(radius2, v[k] * v[k] + v[k + 2] * v[k + 2]);
            top = Math.max(top, o.y + v[k + 1]);
          }
          continue;
        }
        if (Math.max(v[j + 1], v[j + 4], v[j + 7]) < 1.1) continue;
        let lo2 = Infinity, hi2 = -Infinity, stop = 21;
        for (let k = j; k < j + 9; k += 3) {
          const u = o.x + v[k] * dz - v[k + 2] * dx;
          lo2 = Math.min(lo2, u);
          hi2 = Math.max(hi2, u);
          stop = Math.min(stop, sign * (o.z + v[k] * dx + v[k + 2] * dz));
        }
        if (stop >= 21) continue;
        const last = Math.min(edge.length - 1, Math.ceil(res * (hi2 + limit)));
        for (let k = Math.max(0, Math.floor(res * (lo2 + limit))); k <= last; k++) edge[k] = Math.min(edge[k], stop);
      }
      if (radius2) foundations.push({ x: o.x, z: o.z, r: Math.sqrt(radius2), top });
      if (info.frontage) {
        dest.z = sign * 5;
        continue;
      }
      let best = Infinity;
      for (const entry of plot.streetEnds || []) {
        const a = project(entry.to), b = project(entry.from), l = Math.hypot(a.x - b.x, a.z - b.z);
        if (l > 7 && Math.abs(a.x) > 11 && Math.abs(a.z) < 10 && entry.width > 2.2) mouths.push(a);
        const dot = sign * (b.z - a.z) / (l || 1);
        if (l < 1.5 || sign * (o.z - a.z) < 11 || dot < 0.45 || Math.abs(a.x) > 13) continue;
        const axis = gate.artery && entry.artery;
        const cost = (axis ? -100 : 0) + Math.abs(a.x) + 6 * (1 - dot) - 0.35 * entry.width;
        if (cost >= best) continue;
        const inset = clamp((5 - sign * a.z) / dot, 1.24, l * 0.72);
        const t = inset / l, w = entry.width / 2;
        best = cost;
        Object.assign(dest, {
          x: lerp(a.x, b.x, t),
          z: lerp(a.z, b.z, t),
          y: a.y + 0.014,
          w,
          slope: (b.x - a.x) / (b.z - a.z),
          assigned: true,
          tip: a.z
        });
      }
      if (best === Infinity) {
        let score = -Infinity;
        for (let u = -11; u <= 11; u += 0.5) {
          let depth = 21;
          for (let k = -4; k <= 4; k++) depth = Math.min(depth, edge[index(u) + k]);
          const value = depth - 0.47 * Math.abs(u);
          if (value > score) {
            score = value;
            dest.x = u;
            dest.w = 1.88;
            dest.z = sign * clamp(depth + 0.37, 1.6, Math.max(4, Math.abs(dest.z)));
          }
        }
      }
    }
    function streetBed(u, v, w, y) {
      for (const pad of foundations) {
        if (pad.top + 0.04 <= y) continue;
        const du = u - pad.x, dv = v - pad.z, edge = Math.sqrt(du * du + dv * dv) - pad.r - w - 0.78;
        y = lerp(y, pad.top + 0.04, 1 - ease(edge / 6));
      }
      return y;
    }
    const length = to.z - from.z;
    const phase = (d) => clamp((d - from.z) / (length || 1), 0, 1);
    const center = (d) => {
      const t = phase(d), u = ease(t);
      return lerp(from.x + (d - from.z) * (from.slope || 0) * (1 - t), to.x + (d - to.z) * (to.slope || 0) * t, u);
    };
    const width = (d) => lerp(from.w || 2.26, to.w || 2.26, ease(phase(d)));
    const bed = (d) => {
      var _a2, _b;
      const u = center(d), t = phase(d), w = width(d);
      return streetBed(u, d, w, Math.max(
        lerp(from.y, to.y, ease(t)) + 0.07 * Math.sin(Math.PI * t),
        from.y - ease((d - ((_a2 = from.tip) != null ? _a2 : from.z)) / 6) * 4,
        to.y - ease((((_b = to.tip) != null ? _b : to.z) - d) / 6) * 4,
        info.land(u, d) + 0.105,
        info.land(u + w, d) + 0.087,
        info.land(u - w, d) + 0.087
      ));
    };
    let height = bed;
    if (!info.frontage && length > 5 && Math.abs(to.y - from.y) > 1) {
      const n = Math.ceil(length / 0.4), step = length / n;
      const profile = Array.from({ length: n + 1 }, (_, j) => {
        const d = from.z + step * j, u = center(d), s = (center(d + 0.08) - center(d - 0.08)) / 0.16;
        const w = (width(d) + 0.68) / Math.hypot(1, s);
        return Math.max(bed(d), info.land(u + w, d - s * w) + 0.11, info.land(u - w, d + s * w) + 0.11);
      });
      const rise = Math.max(0.24, Math.abs(to.y - from.y) / length) * step;
      for (let i = 1; i <= n; i++) profile[i] = Math.max(profile[i], profile[i - 1] - rise);
      for (let i = n - 1; i >= 0; i--) profile[i] = Math.max(profile[i], profile[i + 1] - rise);
      height = (d) => {
        const t = phase(d) * n, i = Math.min(n - 1, Math.floor(t));
        return lerp(profile[i], profile[i + 1], t - i);
      };
    }
    const lanes = [];
    const lo = Math.max(-6, from.z + 0.45), hi = Math.min(6, to.z - 0.45);
    if (!bridge && hi > lo) {
      let course = function(side, d) {
        var _a2;
        const corner = nodes.find((p2) => p2.x * side > 6), half = corner ? 1.67 : 1.83;
        const a = center(d), p = { x: a, z: d, y: height(d) };
        const exits = corner ? [corner] : mouths.filter((m) => m.x * side > 10 && Math.abs(m.z - d) < 8.4);
        const end = side * (side === info.side ? 26 : 22);
        let best2 = null;
        for (const target of corner ? exits : [...exits, null]) {
          const span = side * (((_a2 = target == null ? void 0 : target.x) != null ? _a2 : end) - a);
          if (span < 8) continue;
          for (const slope of target ? [(target.z - d) / span] : [0, 0.14, -0.14, 0.29, -0.29]) {
            let reach = 0;
            for (let t = 0; t <= span + 0.01; t += 0.5) {
              const u = a + side * t, v = d + slope * t, k = index(u);
              if (k < 0 || k >= margins[0].length || v - half < -margins[0][k] || v + half > margins[1][k]) break;
              const h = info.land(u, v);
              if (Math.abs(h) > 2.7 || info.land(u, v - half) < -2.76 || info.land(u, v + half) < -2.76) break;
              reach = t;
            }
            if (reach < 9 || target && reach < span - 0.52) continue;
            const score = reach - 11 * Math.abs(slope) + (target ? 14 : 0);
            if (best2 && score <= best2.score) continue;
            const q = target || { x: a + side * reach, z: d + slope * reach };
            if (!target) q.y = info.land(q.x, q.z) + 0.24;
            best2 = { p, q, half, through: !!target, score };
          }
        }
        return best2;
      };
      const nodes = junctions2.map(project);
      let best = -Infinity;
      for (let j = 0; j <= 12; j++) {
        const d = lerp(lo, hi, j / 12), pair = sides.map((s) => course(s, d)).filter(Boolean);
        const score = pair.reduce((n, l) => n + l.score, 0) - 1.42 * Math.abs(d);
        if (score > best) {
          best = score;
          lanes.splice(0, lanes.length, ...pair);
        }
      }
    }
    for (const lane of lanes) {
      if (lane.through) continue;
      const { q } = lane;
      for (const m of mouths) {
        const len = Math.hypot(m.x - q.x, m.z - q.z);
        if (len < 1.25 || len > 8.7 || Math.abs(q.x - m.x) > 4.4) continue;
        let open = true;
        for (let i = 0; i <= 8 && open; i++) {
          const u = lerp(q.x, m.x, i / 8), v = lerp(q.z, m.z, i / 8);
          if (Math.abs(info.land(u, v)) > 2.51) open = false;
          for (const s of sides) {
            const j = index(u + s * 0.88);
            if (j < 0 || j >= margins[0].length || v < -margins[0][j] - 0.12 || v > margins[1][j] + 0.12) open = false;
          }
        }
        if (open) {
          lane.turn = m;
          lane.through = true;
          break;
        }
      }
    }
    for (const lane of lanes) {
      const { p, q } = lane, len = Math.hypot(q.x - p.x, q.z - p.z);
      lane.length = len;
      q.y = streetBed(q.x, q.z, lane.half, q.y);
      lane.grade = (t) => {
        const u = lerp(p.x, q.x, t), v = lerp(p.z, q.z, t), h = info.land(u, v) + 0.22;
        return streetBed(u, v, lane.half, lerp(p.y, lerp(q.y, h, ease((1 - t) * len / 5)), ease(t * len / 7)));
      };
    }
    return { center, height, width, lanes, frontage: info.frontage };
  }
  function draw(k, info, plan2) {
    const { quad, p } = k, { center, height, width, lanes } = plan2;
    const { from, to, eastern } = info;
    const stone = eastern ? 11242602 : 9010800, kerb = eastern ? 14860687 : 14075564;
    const road = eastern ? 13873540 : 12233878, edge = eastern ? 12491122 : 10983554;
    function pave(n, row, main) {
      const point = (a2, s, y) => p(a2.x + s * a2.nx, a2.y + y, a2.z + s * a2.nz);
      let a = row(0);
      for (let j = 1; j <= n; j++) {
        let strip = function(color, l, h, y) {
          quad(color, point(a, l(a), y), point(b, l(b), y), point(b, h(b), y), point(a, h(a), y));
        };
        const b = row(j / n);
        const top = main ? 0.067 : 0.037;
        strip(road, (q) => -q.w, (q) => q.w, top);
        for (const s of sides) {
          const u = (q) => s * q.w, v = (q) => s * (q.w + 0.44);
          const wet = info.land(a.x, a.z) < -2.45;
          const joining = main ? lanes.some((l) => (l.q.x - l.p.x) * s > 0 && Math.abs((a.z + b.z) * 0.5 - l.p.z) < l.half + 0.39) : !plan2.frontage && j <= 3 || a.join;
          strip(joining ? road : edge, u, v, top);
          if (!joining) {
            strip(kerb, u, (q) => s * (q.w + 0.21), top + 0.03);
            strip(stone, u, (q) => s * (q.w - 0.13), top + 0.021);
            strip(edge, (q) => s * q.w * 0.46, (q) => s * (q.w * 0.46 + 0.115), top + 0.012);
          }
          const border = (q) => v(q) + s * q.walk;
          if (!wet) {
            strip(kerb, v, border, top + 0.014);
            strip(edge, (q) => v(q) + s * 0.07, border, top + 0.031);
            if (j % 2 === 1) strip(kerb, (q) => v(q) + s * 0.079, (q) => v(q) + s * 0.145, top + 0.039);
          }
          const foot = wet ? -0.46 : -1.75;
          quad(stone, point(a, border(a), top), point(b, border(b), top), point(b, border(b), foot), point(a, border(a), foot));
          if (wet) {
            quad(6571314, point(a, u(a), 1.16), point(b, u(b), 1.16), point(b, u(b), 1), point(a, u(a), 1));
            if (j % 2) k.box(6571314, a.x + a.nx * u(a), -6, a.z + a.nz * u(a), 0.3, 7.23 + a.y, 0.3);
          }
        }
        a = b;
      }
    }
    if (plan2.frontage && lanes.length > 1) {
      const { p: p2, half } = lanes[0];
      k.round(road, p2.x, p2.y - 0.28, p2.z, half + 0.41, 0.31, half + 0.41, 12);
    }
    if (!plan2.frontage) pave(Math.max(10, Math.ceil((to.z - from.z) / 0.72)), (t) => {
      const z = lerp(from.z, to.z, t), x = center(z);
      const slope = (center(z + 0.08) - center(z - 0.08)) / 0.16, nx = 1 / Math.hypot(1, slope);
      const walk = info.land(x, z) < -2.45 ? 0 : 0.24 * Math.sin(Math.PI * t);
      return { x, z, y: height(z), w: width(z), nx, nz: -slope * nx, walk };
    }, true);
    for (const { p: a, q: b, half, through, turn, grade, length } of lanes) {
      const nx = (b.z - a.z) / length, nz = (a.x - b.x) / length;
      pave(Math.ceil(length / 0.8), (t) => {
        const x = lerp(a.x, b.x, t), z = lerp(a.z, b.z, t);
        const tail = ease((1 - t) * length / 5), y = grade(t);
        const walk = 0.13 * ease(t * length / 4) * (through ? tail : 1);
        return { x, z, y, w: half, nx, nz, walk, join: through && (1 - t) * length < 2.2 };
      }, false);
      if (turn) {
        const len = Math.hypot(turn.x - b.x, turn.z - b.z);
        pave(Math.ceil(len / 0.72), (t) => ({
          x: lerp(b.x, turn.x, t),
          z: lerp(b.z, turn.z, t),
          y: lerp(b.y, turn.y + 0.055, t),
          w: 1.21,
          nx: (turn.z - b.z) / len,
          nz: (b.x - turn.x) / len,
          walk: 0.08,
          join: t > 0.81
        }), false);
      }
    }
  }
  function crossroads(r, lots) {
    const x = lots.reduce((s, o) => s + o.q.x, 0) / 3, z = lots.reduce((s, o) => s + o.q.y, 0) / 3;
    const h = r.altitude(x, z);
    if (h < 3.2 || lots.some((o) => o.kind === "port" || Math.hypot(o.q.x - x, o.q.y - z) < 31)) return;
    return { x, z, y: h + 0.22, ids: lots.map((o) => o.i) };
  }
  function junctions(group, plots, r) {
    var _a;
    const forks = group.squares.map((s) => ({ ...s, arms: [], fork: true })), corners = [];
    for (const e of group.links) {
      e.islandAt = null;
      if (!((_a = e.lanes) == null ? void 0 : _a.length)) continue;
      const world = (p2) => ({ x: e.x + e.dz * p2.x + e.dx * p2.z, z: e.z + e.dz * p2.z - e.dx * p2.x, y: e.floor + p2.y });
      const p = e.lanes[0].p, start = world(p);
      const j = { ...start, ids: [e.a, e.b], arms: [], street: e };
      if (!e.frontage) {
        for (const end of [e.from, e.to]) {
          const d = end.z - p.z, s = Math.sign(d);
          const u = p.z + s * Math.min(1, Math.abs(d));
          const v = e.court.center(u) - p.x;
          const yaw = Math.atan2(e.dx * (u - p.z) + e.dz * v, e.dz * (u - p.z) - e.dx * v);
          j.arms.push({
            yaw,
            w: e.court.width(p.z) + 0.13,
            len: Math.abs(d),
            rise: (t) => e.floor + e.court.height(p.z + s * Math.min(Math.abs(d), t)) + 0.067
          });
        }
      }
      for (const { q, turn, half, length, grade } of e.lanes) {
        const stop = world(q), yaw = Math.atan2(stop.x - start.x, stop.z - start.z);
        const arm = { yaw, w: half + 0.14, len: length, rise: (t) => e.floor + grade(Math.min(1, t / length)) + 0.037 };
        j.arms.push(arm);
        const fork = forks.find((s) => Math.hypot(s.x - stop.x, s.z - stop.z) < 0.12);
        if (!fork && !turn) continue;
        const dst = fork || { ...stop, ids: j.ids, arms: [] };
        dst.arms.push({ ...arm, yaw: yaw + Math.PI, rise: (t) => arm.rise(length - t) });
        if (turn) {
          const t = world(turn), a = t.x - stop.x, b = t.z - stop.z, len = Math.hypot(a, b);
          dst.arms.push({ yaw: Math.atan2(a, b), w: 1.34, len, rise: (d) => lerp(stop.y, t.y, d / len) + 0.046 });
          corners.push(dst);
        }
      }
      corners.push(j);
    }
    const nodes = [...forks, ...corners].filter((n) => n.arms.length >= 2);
    const palette = ["memorial", "garden", "fountain"];
    group.ornaments = [];
    for (const n of nodes) {
      n.east = n.ids.some((i) => {
        var _a2;
        return (_a2 = plots.get(i)) == null ? void 0 : _a2.region;
      });
      for (const a of n.arms) {
        a.x = Math.sin(a.yaw);
        a.z = Math.cos(a.yaw);
        a.yaw = Math.atan2(a.x, a.z);
      }
      n.arms.sort((a, b) => a.yaw - b.yaw);
      if (n.fork) for (const a of n.arms) n.y = Math.max(n.y, a.rise(0) - 0.037);
      n.y += 0.115;
      if (n.arms.length < 3 || !palette.length || r.wet(n.x, n.z)) continue;
      if (group.ornaments.some((o) => Math.hypot(o.x - n.x, o.z - n.z) < 24)) continue;
      const space = Math.min(...n.arms.map((a) => a.len));
      if (space < 2.85 || n.arms.some((a) => Math.abs(a.rise(2.7) - n.y) > 0.88)) continue;
      const rad = n.fork ? 1.65 : clamp(space * 0.33, 1.18, 1.54);
      const mask = GloryRiverBlocks.grid(n.x, n.z, 32);
      for (const i of n.ids) {
        const p = plots.get(i);
        if (p) mask.stamp(p.mesh, p.origin.y + 1.36);
      }
      if (!mask.footprint({ x: n.x, z: n.z, nx: 0, nz: 1, w: 2 * rad + 3.35, d: 2 * rad + 3.35 })) continue;
      const town = n.ids.some((i) => {
        var _a2;
        return ((_a2 = plots.get(i)) == null ? void 0 : _a2.streets) === "city";
      });
      const sum = n.ids.reduce((s, i) => s + i, 0);
      const choice = (sum + (town ? 0 : 2)) % palette.length;
      const kind = palette.splice(choice, 1)[0];
      n.island = rad;
      if (n.street) n.street.islandAt = n.street.lanes[0].p.z;
      group.ornaments.push({ x: n.x, y: n.y + 0.024, z: n.z, kind, r: rad, yaw: n.arms[0].yaw });
    }
    return nodes;
  }
  function apron(k, n) {
    const { p, tri, quad } = k;
    const arms = n.arms.map((a) => {
      const samples = Array.from({ length: 17 }, (_, i) => a.rise(Math.min(i * 0.5, a.len)) - n.y);
      return { ...a, height: (d) => {
        const i = Math.min(15, Math.floor(d * 2));
        return lerp(samples[i], samples[i + 1], Math.min(1, d * 2 - i));
      } };
    });
    const road = n.east ? 13873540 : 12233878, stone = n.east ? 14860687 : 14075564;
    const hub = p(0, 0.045, 0);
    const reach = (a) => Math.min(a.len, (n.island ? 5.96 : 4.67) + 0.18 * a.w);
    function level(x, z) {
      let y = -Infinity;
      for (const a of arms) {
        const d = x * a.x + z * a.z;
        if (d < 0) continue;
        const side = Math.abs(x * a.z - z * a.x);
        const h = a.height(d);
        y = Math.max(y, h - 0.28 * Math.max(0, side - a.w));
      }
      return lerp(0.045, Math.max(-0.82, y) + 0.055, ease(Math.hypot(x, z) / 2.05));
    }
    const vertex = (x, z, h = 0) => p(x, level(x, z) + h, z);
    const xy = (a, d, s) => [d * a.x + s * a.z, d * a.z - s * a.x];
    function slice(pt, prev) {
      const [x, z] = pt;
      const row = [hub];
      for (let j = 1; j <= 5; j++) row.push(vertex(x * j / 5, z * j / 5));
      if (prev) {
        tri(road, hub, prev[1], row[1]);
        for (let j = 1; j < 5; j++) quad(road, prev[j], prev[j + 1], row[j + 1], row[j]);
      }
      return row;
    }
    for (let i = 0; i < arms.length; i++) {
      let curve = function(t) {
        const f = ease(t), c = 3 * t * (1 - t) * h;
        const x = lerp(u[0], v[0], f) - c * ((1 - t) * a.x + t * b.x);
        const z = lerp(u[1], v[1], f) - c * ((1 - t) * a.z + t * b.z);
        const d = Math.hypot(x, z) || 1, gap = n.island ? n.island + 1.95 - d : -1;
        const scale = 1 + Math.max(0, gap + 0.28 * ease((0.5 - gap) * 2)) / d;
        return [x * scale, z * scale];
      };
      const a = arms[i], b = arms[(i + 1) % arms.length];
      const l = reach(a), m = reach(b), phi = (b.yaw - a.yaw + Math.PI * 2) % (Math.PI * 2);
      let prev;
      for (let j = 0; j <= 6; j++) prev = slice(xy(a, l, a.w * (j / 3 - 1)), prev);
      if (phi > Math.PI + 0.2 || phi < 0.42) continue;
      const u = xy(a, l, a.w), v = xy(b, m, -b.w);
      const h = Math.min(l, m) * 0.54;
      let edge;
      for (let j = 0; j <= 12; j++) {
        const t = j / 12, [x, z] = curve(t), c = curve(t - 3e-3), d = curve(t + 3e-3);
        const dx = d[0] - c[0], dz = d[1] - c[1], len = Math.hypot(dx, dz) || 1;
        const point = (s, h2) => p(x - s * dz / len, level(x, z) + h2, z + s * dx / len);
        const row = [point(-0.07, 5e-3), point(0.13, 0.052), point(0.51, 0.051), point(0.51, -0.75)];
        if (j) {
          prev = slice([x, z], prev);
          for (let f = 0; f < 3; f++) quad(f === 0 ? stone : f === 1 ? 10918534 : 8549477, edge[f], edge[f + 1], row[f + 1], row[f]);
        }
        edge = row;
      }
    }
    if (n.island) {
      const at = (a, r, h) => vertex(Math.sin(a) * r, Math.cos(a) * r, h);
      for (let j = 0; j < 24; j++) {
        const a = j * Math.PI / 12, b = a + 0.245, s = n.island;
        quad(j % 3 === 0 ? 13745826 : 14469808, at(a, s, 0.046), at(a, s + 0.46, 0.046), at(b, s + 0.46, 0.046), at(b, s, 0.046));
      }
    }
  }
  return { plan, draw, crossroads, junctions, apron };
})();
