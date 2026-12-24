"use strict";
window.WatchColumn = (() => {
  var _a;
  const entries = {
    fr: [9, 2.4, 8, 16, 7],
    gb: [7, 4, 15.6, 11, 15],
    common: [-6, 6, -6, 14, -6],
    pu: [0, 4, 0, 14, 1],
    au: [0, 7, 0, 17, 0],
    ru: [-4, 4, -5, 12, -6],
    es: [1, 10, -4, 16, -5],
    it: [-10, 5, -6, 15, -5],
    tk: [1, 16, 1, 21, 1],
    eg: [1, 6, -2, 13, 0],
    us: [4, 13, 0, 19, 2],
    ca: [-2, 9, -3, 17, -3]
  };
  for (const city of ((_a = window.GloryAsia) == null ? void 0 : _a.list) || []) entries[city.id] = city.street;
  const access = (code) => entries[code] || [0, 0, 0, 10, 0];
  const PI = Math.PI;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
  const ease = (t) => (t = clamp(t), t * t * (3 - 2 * t)), diff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  const polar = (a, r, w = 0) => [r * Math.sin(a) + w * Math.cos(a), r * Math.cos(a) - w * Math.sin(a)];
  const angle = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
  const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  function path(points) {
    const lengths = [0];
    for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + distance(points[i - 1], points[i]));
    const total = lengths[lengths.length - 1];
    function point(d) {
      if (d <= 0) return points[0];
      for (let i = 1; i < points.length; i++) if (d < lengths[i]) {
        const f = (d - lengths[i - 1]) / (lengths[i] - lengths[i - 1]);
        return [mix(points[i - 1][0], points[i][0], f), mix(points[i - 1][1], points[i][1], f)];
      }
      return points[points.length - 1];
    }
    return { point, total };
  }
  function schedule(plan, grid) {
    const n = 86, occupied = [];
    const span = Math.max(...plan.map((a) => a.path.total));
    const sep = (a) => a.role === "gun" ? 3.2 : 0.95;
    const ordered = plan.slice().sort((a, b) => a.path.total - b.path.total);
    for (const a of ordered) {
      const m = a.path.total, ratio = m / span;
      const length = Math.ceil(10 + ratio * 51);
      let best = Infinity, points;
      const vars = sep(a);
      for (let d = length - 6; d <= Math.min(n, length + 14); d += 4) for (let t = 0; t <= n - d; t += 2) {
        let cost = (t - ratio * 15) ** 2 * 0.022 + 0.025 * (d - length) ** 2;
        const candidate = [];
        for (let i = 0; i <= n; i++) {
          const f = clamp((i - t) / d);
          const pt = a.path.point(f * m);
          candidate.push(pt);
          for (const b of occupied) {
            const q = b.track[i], sum = vars + sep(b), dd = (pt[0] - q[0]) ** 2 + (pt[1] - q[1]) ** 2;
            if (dd < sum * sum) cost += (sum - Math.sqrt(dd)) ** 2 * 32;
          }
          if (cost >= best) break;
        }
        if (cost < best) {
          best = cost;
          points = candidate;
        }
      }
      a.track = points.map((p) => p.slice());
      occupied.push(a);
    }
    const space = (x, z) => grid.clear[grid.id(x, z)] / grid.K;
    function nudge(a, p, dx, dz) {
      const room = a.role === "gun" ? 2.5 : 0.57;
      const [x, z] = p;
      if (space(x + dx, z + dz) >= room) {
        p[0] += dx;
        p[1] += dz;
      } else if (space(x + dx, z) >= room) p[0] += dx;
      else if (space(x, z + dz) >= room) p[1] += dz;
    }
    for (let k = 0; k < 25; k++) for (let t = 1; t < n; t++) {
      for (let i = 0; i < plan.length; i++) {
        const a = plan[i], pt = a.track[t];
        const before = a.track[t - 1], after = a.track[t + 1];
        const smooth = k > 21 ? 0.39 : 0.2;
        nudge(a, pt, (before[0] + after[0] - 2 * pt[0]) * smooth, (before[1] + after[1] - 2 * pt[1]) * smooth);
        for (let j = 0; j < i; j++) {
          const b = plan[j], q = b.track[t], dx = pt[0] - q[0], dz = pt[1] - q[1];
          const gap = sep(a) + sep(b);
          if (dx * dx + dz * dz >= gap * gap) continue;
          const d = Math.sqrt(dx * dx + dz * dz), amount = (gap - d) * 0.37;
          const u = d ? dx / d : 1, v = d ? dz / d : 0;
          nudge(a, pt, u * amount, v * amount);
          nudge(b, q, -u * amount, -v * amount);
        }
      }
    }
    for (const a of plan) {
      a.gather = { total: n, point(t) {
        const i = clamp(Math.floor(t), 0, n - 1), q = a.track[i], r = a.track[i + 1];
        return [mix(q[0], r[0], clamp(t - i)), mix(q[1], r[1], clamp(t - i))];
      } };
    }
  }
  function timedRoute(actor, points, start, end, yaw) {
    const travel = actor.path = path(points);
    actor.home = points[0];
    actor.homeYaw = yaw;
    actor.muster = points.at(-1);
    actor.prior = null;
    actor.yaw = yaw;
    const ticks = 96;
    actor.gather = { total: ticks, progress: (t) => travel.total * clamp((t / ticks - start) / (end - start)), point(t) {
      return travel.point(this.progress(t));
    } };
    actor.track = Array.from({ length: ticks + 1 }, (_, i) => actor.gather.point(i));
  }
  function mountedPosts(clock, plan, grid, compact) {
    for (const actor of plan) {
      const i = actor.i, side = i % 2 ? 1 : -1;
      const lane = side * (compact ? plan.length === 3 ? [1, 0] : [1.5, 0.5] : [2.5, 0.5, 1.5])[Math.floor(i / 2)];
      actor.lane = lane;
      actor.lateral = lane * 4.22;
      actor.depth = i < 2 ? 32.3 : 33.45;
      actor.front = i >= 2;
      const end = polar(clock, 31.35, lane * 4.22);
      const w = lane * 4.22;
      let depth = 31;
      for (let z = 31; z >= 15; z -= 0.25) {
        const id = grid.id(...polar(clock, z, w));
        if (grid.clear[id] < 1.55 * grid.K || grid.y[id] > 0.9) break;
        depth = z;
      }
      const post = polar(clock, Math.max(depth + 2.82, i < 2 ? 25.3 : 22.6), w);
      timedRoute(actor, [post, end], i < 2 ? 0 : 0.08, 1, clock);
    }
    return { clock, duration: 3 };
  }
  function factoryBattery(plan) {
    const routes = [
      [[2.67, -3.67], [1.36, 3.2], [1.65, 14.4], [4.53, 20.7], [10.75, 28.86]],
      [[-2.67, -3.67], [-1.49, 3.2], [-1.9, 15.5], [-4.53, 20.7], [-10.75, 28.86]],
      [[-2.67, 4.67], [-2.33, 10], [-2.33, 18], [-5.51, 31.88]],
      [[3.67, 4.67], [0.83, 10], [0.83, 18], [5.51, 31.88]]
    ];
    for (const actor of plan) {
      const { i } = actor, gun = i >= 2;
      const [start, end] = [[0.41, 1], [0.39, 0.98], [0, 0.54], [0.21, 0.76]][i];
      actor.lateral = [6.87, -6.87, -4.6, 4.6][i];
      actor.front = gun;
      actor.depth = gun ? 34.65 : 30.4;
      timedRoute(actor, routes[i], start, end, 0);
    }
    return { clock: 0, duration: 7.1 };
  }
  class BlockedLane extends Error {
  }
  function positions({ kind, nation, town, grid: g, plan, branch, compact }) {
    var _a2, _b;
    const pointOf = (i) => [g.x(i), g.z(i)];
    const [x1, z1, x2, z2, gate] = access(nation);
    const clock = Math.asin(gate / 30), busy = [];
    if (branch !== "foot" && !nation) {
      if (kind === "industry" && branch === "gun") return factoryBattery(plan);
      const layout = kind === "city" ? WatchMarket : WatchYard;
      return layout({ kind, branch, plan, town, grid: g, timedRoute, polar, ease, mix });
    }
    if (branch === "horse") return mountedPosts(clock, plan, g, compact);
    const out = polar(clock, 31.2);
    const exit = g.nearest(...out, 1.52);
    const flow = g.field(exit, 0.6);
    const sites = [
      [x1 + 1.3, z1],
      [x1 - 1.2, z1 + 0.8],
      [x1 - 3.8, z1 + 1.15],
      [x1 + 3.8, z1 + 1.15],
      [x2 - 1.42, z2 - 3],
      [x2 + 1.42, z2 - 3],
      [x2 - 1.38, z2 + 0.4],
      [x2 + 1.38, z2 + 0.4],
      [gate - 2.13, 24.9],
      [gate + 2.13, 24.9]
    ];
    const muster = (i, role) => {
      if (compact) {
        if (branch === "gun") return polar(clock, i < 2 ? 29.8 : 31.4, i < 2 ? i === 0 ? 4.8 : -4.8 : plan.length === 3 ? 0 : i === 2 ? -3.4 : 3.4);
        const n = plan.length - 2, front = Math.ceil(n / 2);
        if (i < 2) return polar(clock, 29.6, (i ? -1 : 1) * (front + 1) * 1.12);
        const j = i - 2, lead = j < front;
        return polar(clock, lead ? 31.45 : 29.1, ((lead ? front : n - front) - 1 - 2 * (lead ? j : j - front)) * 1.14);
      }
      if (role === "gun") return polar(clock, 31.88, (i === 2 ? -1 : 1) * 5.51);
      if (i < 2) return polar(clock, branch === "foot" ? 28.12 : 28.86, (i ? -1 : 1) * (branch === "foot" ? 6.16 : 10.75));
      return polar(clock, i >= 6 ? 31.3 : 28.12, ((i - 2) % 4 - 1.5) * 2.45);
    };
    const taken = (p, r) => busy.some(([q, s]) => distance(p, q) < r + s);
    const pick = (a, b, r, space, flow2, limit = 120) => {
      const id = g.nearest(a, b, r, (i) => flow2.dist[i] < limit * g.K && (g.y[i] <= 0.89 || nation === "gb" && Math.abs(g.x(i) - 15.6) < 1.54 || nation === "common" && Math.abs(g.x(i) + 6) < 1.6) && !taken(pointOf(i), space));
      if (id === void 0) throw new BlockedLane("No clear position at " + [a, b]);
      busy.push([pointOf(id), space]);
      return id;
    };
    const big = branch === "gun" ? g.field(exit, 2.05) : null;
    for (const actor of plan) {
      const { i, role } = actor, gun = role === "gun";
      const assembly = muster(i, role);
      let home, route;
      if (gun) {
        const angle2 = clock + (i === 2 ? -0.57 : 0.57);
        home = pick(...polar(angle2, 30.9), 3.54, 4.55, big, 56);
        route = [pointOf(home)];
      } else {
        const [a, b] = ((_b = (_a2 = town.userData.site) == null ? void 0 : _a2.posts) == null ? void 0 : _b[i]) || sites[i];
        home = pick(a, b, 0.87, i < 2 ? 1.13 : 1.02, flow, 80);
        route = g.trace(home, flow, 0.6).map(pointOf);
        if (route.length > 1) route.pop();
      }
      const from = route[route.length - 1];
      const radius = gun ? 2.9 : 0.62;
      let via = [...route];
      if (distance(from, assembly) > 1.8) {
        const dest = g.nearest(...assembly, Math.max(radius, 0.85));
        const toLine = g.field(dest, radius);
        const last = g.id(...from);
        if (Number.isFinite(toLine.dist[last])) via.push(...g.trace(last, toLine, radius).slice(1).map(pointOf));
        else via.push(out);
      }
      via.push(assembly);
      actor.path = path(via);
      actor.home = pointOf(home);
      actor.homeYaw = gun ? Math.atan2(actor.home[0], actor.home[1]) * 0.7 : (i % 2 ? -1 : 1) * 0.24;
      actor.muster = assembly;
      actor.front = i >= 6 || gun;
      actor.lateral = gun ? i === 2 ? -4.6 : 4.6 : i < 2 ? (i ? -1 : 1) * 6.87 : ((i - 2) % 4 - 1.5) * 2.65;
      actor.depth = branch === "foot" ? actor.front ? 34.74 : 31.68 : gun ? 34.65 : 30.4;
      actor.prior = null;
      actor.yaw = actor.homeYaw;
    }
    schedule(plan, g);
    return { clock, duration: clamp(Math.max(...plan.map((a) => a.path.total)) / 6.35 + 0.6, 3, 7.2) };
  }
  function frame(actor, { branch, raw, gathering, exitAngle, direction, returning, reverse, legacy = false }) {
    const { i, role } = actor, gun = role === "gun", horse = branch === "horse", flag = role === "flag";
    const p = gathering ? actor.gather : actor.advance;
    const edge = 0.13, percent = (raw < edge ? raw * raw / (edge * 2) : raw > 1 - edge ? 1 - edge - (1 - raw) ** 2 / (edge * 2) : raw - edge * 0.5) / (1 - edge);
    const d = percent * p.total;
    const pt = p.point(d).slice();
    const remaining = returning && actor.backtrack ? p.progress(d) : Infinity;
    const backing = returning && (gun || remaining < actor.backtrack + 1.5);
    const fwd = !reverse || backing ? 1 : -1;
    let face = legacy ? 0 : gathering ? actor.homeYaw + diff(actor.homeYaw, exitAngle) * percent : direction;
    if (!legacy && raw > 5e-3 && raw < 0.995) {
      const front = p.point(d + 1.4 * fwd), back = p.point(d - 1.25 * fwd);
      const heading = distance(front, back) > 0.06 ? angle(back, front) : face;
      const lock = ease((fwd > 0 ? 1 - raw : raw) / 0.12);
      if (remaining < Infinity) {
        const forward = distance(front, back) > 0.06 ? heading + (fwd < 0 ? PI : 0) : face;
        const turn = ease((remaining - actor.backtrack) / 3);
        face = forward + (i % 2 ? 1 : -1) * PI * turn;
      } else face += lock * diff(face, heading);
    }
    const openScale = gun ? 0.92 : horse ? 0.96 : flag ? 1.2 : 1.08;
    const depth = pt[0] * Math.sin(exitAngle) + pt[1] * Math.cos(exitAngle);
    const scale = legacy ? gun || horse ? 1.84 : 2.26 : !actor.courtScale || !gathering ? openScale : mix(actor.courtScale, openScale, ease((depth - 20) / 9));
    return { pt, backing, face, scale };
  }
  function create(options) {
    const { plan, branch, compact, nation } = options;
    plan.forEach((a, i) => a.i = i);
    const timing = positions(options);
    if (compact && !nation && branch !== "foot") {
      const { clock } = timing, sn = Math.sin(clock), cs = Math.cos(clock);
      const lateral = (a) => a.muster[0] * cs - a.muster[1] * sn;
      const order = plan.slice().sort((a, b) => lateral(a) - lateral(b));
      for (const a of plan) {
        const w = lateral(a), depth = a.muster[0] * sn + a.muster[1] * cs;
        const gun = a.role === "gun", horse = branch === "horse";
        const radius = horse ? 31.35 : gun ? 31.4 : 29.8;
        const lane = horse ? (order.indexOf(a) - (plan.length - 1) / 2) * 4.22 : Math.sign(w) * (gun ? plan.length === 3 ? 0 : 3.4 : 4.8);
        const source = a.gather;
        a.gather = { ...source, point(t) {
          const [x, z] = source.point(t), d = x * sn + z * cs, u = ease((d - 22) / (depth - 22));
          return polar(clock, d + (radius - depth) * u, x * cs - z * sn + (lane - w) * u);
        } };
        a.muster = a.gather.point(a.gather.total);
      }
    }
    return { ...timing, plan };
  }
  function streetModel(plot) {
    const { angle: angle2, scale, posts } = plot.columnSite, cs = Math.cos(angle2), sn = Math.sin(angle2);
    const world = plot.mesh.geometry.attributes.position.array, local = new Float32Array(world.length);
    for (let i = 0; i < world.length; i += 3) {
      local[i] = (cs * world[i] - sn * world[i + 2]) / scale;
      local[i + 1] = world[i + 1] / scale;
      local[i + 2] = (sn * world[i] + cs * world[i + 2]) / scale;
    }
    return { userData: { site: { posts } }, traverse(visit) {
      visit({ isMesh: true, geometry: { attributes: { position: { array: local } } } });
    } };
  }
  function sampler(table) {
    return function sample(i, t, reverse = false) {
      const row = table[i], k = clamp(t) * (row.length - 1), j = Math.min(Math.floor(k), row.length - 2);
      const p = row[j], q = row[j + 1], u = k - j, face = reverse ? "back" : "yaw";
      return {
        x: mix(p.x, q.x, u),
        y: mix(p.y, q.y, u),
        z: mix(p.z, q.z, u),
        yaw: p[face] + diff(p[face], q[face]) * u,
        scale: mix(p.scale, q.scale, u),
        walk: mix(p.walk, q.walk, u),
        travel: mix(p.travel, q.travel, u)
      };
    };
  }
  function coast(plan, g, route, dry, frontage, radius) {
    const base = route.clock;
    const fits = (clock2, d = 0) => [-frontage, 0, frontage].every((w) => dry(...polar(clock2, radius - d, w)));
    if (fits(base) && plan.every((a) => dry(...a.muster))) return route;
    const x = g.x, z = g.z;
    for (let i = 0; i < g.clear.length; i++) {
      if (g.clear[i] && !dry(x(i), z(i))) g.clear[i] = 0;
    }
    const lanes = plan.map((a) => {
      const [p, q] = a.muster;
      return [p * Math.sin(base) + q * Math.cos(base), p * Math.cos(base) - q * Math.sin(base)];
    });
    const clearance = (a) => a.role === "gun" ? 1.88 : a.role === "horse" ? 1.24 : 0.6;
    let clock, targets, inset;
    search: for (const pull of [0, 2, 4, 6, 8]) for (let j = 0; j < 48; j++) {
      const candidate = base + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * PI / 24;
      if (!fits(candidate, pull)) continue;
      const ends = lanes.map(([d, w]) => polar(candidate, d - pull, w));
      if (ends.some(([a, b], i) => !dry(a, b) || g.clear[g.id(a, b)] < clearance(plan[i]) * g.K)) continue;
      clock = candidate;
      targets = ends;
      inset = pull;
      break search;
    }
    if (clock === void 0) return null;
    const busy = [];
    for (const [i, a] of plan.entries()) {
      const end = targets[i], room = clearance(a), flow = g.field(g.id(...end), room);
      const spot = g.nearest(...a.home, room, (j) => Number.isFinite(flow.dist[j]) && busy.every(([k, r]) => Math.hypot(x(j) - x(k), z(j) - z(k)) >= room + r + 0.42));
      if (spot === void 0) return null;
      busy.push([spot, room]);
      const via = g.trace(spot, flow, room).map((j) => [x(j), z(j)]);
      a.home = via[0];
      a.muster = end;
      a.backtrack = 0;
      a.path = path([...via, end]);
    }
    schedule(plan, g);
    return { clock, inset, duration: clamp(Math.max(...plan.map((a) => a.path.total)) / 6.35 + 0.6, 3, 7.5) };
  }
  function forPlot(plot, branch, count, height) {
    if (!(plot == null ? void 0 : plot.columnSite)) return null;
    const code = plot.streets, nation = entries[code] ? code : null, kind = nation ? "capital" : code;
    if (!nation && !["city", "industry", "stable"].includes(code)) return null;
    const { angle: angle2, scale, posts } = plot.columnSite, origin = plot.origin;
    if (code === "city" && !(posts == null ? void 0 : posts.length)) return null;
    const horse = branch === "horse", battery = branch === "gun";
    const roles = horse ? ["officer", "flag", ...Array(count - 2).fill("horse")] : ["flag", "officer", ...Array(count).fill(battery ? "gun" : "soldier")];
    const plan = roles.map((role, i) => ({ role, i }));
    const town = streetModel(plot), grid = WatchStreets(town, code, 1.5);
    let route;
    try {
      route = create({ branch, kind, nation, town, grid, plan, compact: true });
    } catch (e) {
      if (e instanceof BlockedLane) return null;
      throw e;
    }
    const cs = Math.cos(angle2), sn = Math.sin(angle2);
    const dry = (x, z) => height(origin.x + scale * (cs * x + sn * z), origin.z + scale * (cs * z - sn * x)) >= 2.8;
    const reach = horse ? 31.35 : battery ? 31.4 : 30.5;
    route = coast(plan, grid, route, dry, horse ? 7 : 5, reach);
    if (!route) return null;
    const { duration, clock: exitAngle } = route, clock = exitAngle + angle2;
    const radius = (reach - (route.inset || 0)) * scale;
    const gate = { x: origin.x + Math.sin(clock) * radius, z: origin.z + Math.cos(clock) * radius };
    const ticks = 96, dt = duration / ticks;
    const table = plan.map((actor) => {
      const poses = [];
      let travel = 0;
      for (let j = 0; j <= ticks; j++) {
        const args = { branch, raw: j / ticks, gathering: true, exitAngle, direction: exitAngle };
        const f = frame(actor, args);
        const back = frame(actor, { ...args, returning: !nation && branch !== "foot", reverse: true });
        const [a, b] = f.pt, x = origin.x + scale * (cs * a + sn * b), z = origin.z + scale * (cs * b - sn * a);
        const deck = grid.surface(a, b), ground = height(x, z);
        const y = deck ? Math.max(ground, origin.y + deck * scale) : ground;
        const prev = poses.at(-1), step = prev ? Math.hypot(prev.x - x, prev.z - z) : 0;
        travel += step;
        const walk = clamp(step / (scale * dt * (horse ? 7 : 4.35)));
        poses.push({
          x,
          y,
          z,
          travel,
          walk,
          scale: scale * f.scale,
          yaw: angle2 + f.face - PI / 2,
          back: angle2 + back.face - PI / 2
        });
      }
      for (const key of ["yaw", "back"]) {
        const dir = key === "yaw" ? 1 : -1;
        for (let j = dir === 1 ? 1 : ticks - 1; j >= 0 && j <= ticks; j += dir) {
          const prev = poses[j - dir][key];
          poses[j][key] = prev + clamp(diff(prev, poses[j][key]), -dt * 8.5, dt * 8.5);
        }
      }
      for (let j = 1; j < ticks; j++) {
        const p = poses[j], before = poses[j - 1], after = poses[j + 1];
        p.y = (before.y + 2 * p.y + after.y) / 4;
        p.walk = (before.walk + 2 * p.walk + after.walk) / 4;
      }
      poses[ticks].walk = 0;
      return poses;
    });
    return { duration, clock, a: PI / 2 - clock, radius, gate, plan: roles.map((role, i) => ({ role, i })), sample: sampler(table) };
  }
  return { create, access, path, frame, forPlot };
})();
