"use strict";
window.GloryFoot = (() => {
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], tau = Math.PI * 2;
  const add = (a, b, k = 1) => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
  const mul = (v, k) => [v[0] * k, v[1] * k, v[2] * k], sub = (a, b) => add(a, b, -1);
  const mix = (a, b, k) => add(a, sub(b, a), k), length = (v) => Math.hypot(...v);
  const unit = (v) => mul(v, 1 / (length(v) || 1));
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const clamp = (x) => Math.max(0, Math.min(1, x));
  function ease(a, b, x) {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  }
  const pulse = (x, a, b, c, d) => ease(a, b, x) * (1 - ease(c, d, x));
  const stride = 57;
  const legs = ["thigh", "boot", "foot"], arms = ["sleeve", "cuff", "hand"];
  let kit;
  function tools(T) {
    if (kit) return kit;
    const wood = 12748357, iron = 4343636, steel = 10003886, edge = 14013895;
    const { xyz, rgb, indices: index, finish } = GloryUniform.partBuilder(T);
    function lathe(direction, offset, rows) {
      const base = xyz.length / 3, n = 10;
      for (const [j, [x, h, w, hex, lift = 0]] of rows.entries()) {
        const color = new T.Color(hex);
        for (let k = 0; k < n; k++) {
          const c = Math.cos(k * tau / n), s = Math.sin(k * tau / n), tone = 0.95 + 0.16 * c + 0.09 * s;
          const y = h * c + lift, z = w * s;
          if (direction === X) xyz.push(x, y, z);
          if (direction === Y) xyz.push(offset - y, x, z);
          if (direction === Z) xyz.push(-z, y, x);
          rgb.push(color.r * tone, color.g * tone, color.b * tone);
          if (!j) continue;
          const a = base + (j - 1) * n + k, b = a + (k + 1) % n - k;
          index.push(a, b, a + n, b, b + n, a + n);
        }
      }
      const last = base + n * (rows.length - 1);
      for (let k = 2; k < n; k++) index.push(base, base + k, base + k - 1, last, last + k - 1, last + k);
    }
    lathe(X, 0, [
      [-3, 1.24, 1.24, iron],
      [-2, 1.19, 1.19, wood],
      [24, 0.93, 0.93, wood],
      [24.5, 1.19, 1.19, iron],
      [29, 1.41, 1.41, steel],
      [30, 1.26, 4.6, iron],
      [32, 0.93, 4.73, steel, -0.22],
      [38, 0.54, 3.31, steel, -0.3],
      [39, 0.12, 1.36, edge]
    ]);
    const spade = finish();
    lathe(X, 0, [[-3, 1.26, 1.26, iron], [-2, 1.06, 1.06, wood], [16, 0.89, 0.89, wood], [20, 1.3, 1.3, iron]]);
    lathe(Y, 20, [
      [-5, 2.37, 2.37, steel],
      [-4.5, 2.96, 2.96, iron],
      [-3.58, 2.98, 2.98, iron],
      [-3.53, 2.93, 2.93, wood],
      [3.53, 2.93, 2.93, wood],
      [3.58, 2.98, 2.98, iron],
      [4.5, 2.96, 2.96, iron],
      [5, 2.37, 2.37, steel]
    ]);
    const mallet = finish();
    lathe(Z, 0, [
      [-8, 0.49, 0.83, 10319950],
      [-7, 2.72, 3.73, 11964755],
      [-4, 3.39, 4.13, 12887147],
      [0.37, 3.7, 4.54, 14071672],
      [5, 3.24, 4.14, 13083495],
      [7, 2.26, 3.6, 12226907],
      [7.8, 1.02, 0.99, 7821892],
      [8.31, 1.24, 1.24, 7688761],
      [9.5, 1.31, 2.1, 13675630]
    ]);
    return kit = { spade, mallet, bag: finish() };
  }
  function build(T, kind, variant, count, commander, detail = false) {
    const actors = [];
    let capacity = 0;
    const mg = kind === 5;
    const weapon = mg ? null : GloryInfantryArms.get(T, kind, variant);
    for (let i = 0; i < count; i++) {
      let part = function(key, source) {
        parts[key] = { source, offset: capacity };
        capacity += source.color.length;
      };
      const officer = i === 0 ? commander : false;
      const kit2 = GloryInfantryKit.get(T, variant, kind, officer);
      const parts = {};
      part("coat", kit2.coat);
      if (kit2.kilt) {
        part("kilt", kit2.kilt);
        part("sporran", kit2.sporran);
        const size = kit2.kilt.cuts.length * kit2.kilt.levels.length * 3;
        parts.kilt.grid = new Float32Array(size);
        parts.kilt.normal = new Float32Array(size);
      }
      part("head", GloryInfantryHead.get(T, variant, kind, officer));
      for (const sign of [-1, 1]) for (const key of [...legs, ...arms]) part(key + sign, kit2[key]);
      if (kit2.sabre && !mg) part("sabre", kit2.sabre);
      else if (!mg) {
        for (const key of ["gun", "rod", "cartridge"]) part(key, weapon[key]);
        if (kind >= 3) part("grenade", weapon.grenade);
      }
      if (detail && !kit2.sabre) for (const [name, tool] of Object.entries(tools(T))) part(name, tool);
      actors.push({ kind, i, parts, weapon, feet: [], muzzle: new T.Vector3(), phase: 0 });
    }
    const geometry = new T.BufferGeometry(), coords = new Float32Array(capacity);
    const normals = new Float32Array(capacity), colors = new Float32Array(capacity);
    for (const a of actors) for (const p of Object.values(a.parts))
      colors.set(p.source.color, p.offset);
    for (const [name, data] of [["position", coords], ["normal", normals], ["color", colors]]) {
      const attribute = new T.BufferAttribute(data, 3);
      if (name !== "color") attribute.setUsage(T.DynamicDrawUsage);
      geometry.setAttribute(name, attribute);
    }
    geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 38, 0), 220);
    const mesh = new T.Mesh(geometry, new T.MeshPhongMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      shininess: 14,
      specular: 1579297,
      emissive: 526086
    }));
    mesh.name = "rank-and-file";
    mesh.castShadow = mesh.receiveShadow = true;
    let pivot, sine = 0, cosine = 1;
    function orient(base, heading) {
      pivot = base;
      sine = Math.sin(heading);
      cosine = Math.cos(heading);
    }
    function turn(v) {
      return [cosine * v[0] + sine * v[2], v[1], cosine * v[2] - sine * v[0]];
    }
    function point(v) {
      return sine || cosine !== 1 ? add(pivot, turn(sub(v, pivot))) : v;
    }
    function place(part, o, u = X, v = Y, w = Z) {
      if (sine || cosine !== 1) {
        o = point(o);
        u = turn(u);
        v = turn(v);
        w = turn(w);
      }
      part.o = o;
      part.u = u;
      part.v = v;
      part.w = w;
      const { source: { xyz, n }, offset } = part;
      for (let j = 0, k = offset; j < xyz.length; j += 3, k += 3) {
        const x = xyz[j], y = xyz[j + 1], z = xyz[j + 2], a = n[j], b = n[j + 1], c = n[j + 2];
        coords[k] = o[0] + x * u[0] + y * v[0] + z * w[0];
        coords[k + 1] = o[1] + x * u[1] + y * v[1] + z * w[1];
        coords[k + 2] = o[2] + x * u[2] + y * v[2] + z * w[2];
        normals[k] = a * u[0] + b * v[0] + c * w[0];
        normals[k + 1] = a * u[1] + b * v[1] + c * w[1];
        normals[k + 2] = a * u[2] + b * v[2] + c * w[2];
      }
    }
    function hide(p) {
      if (p) coords.fill(0, p.offset, p.offset + p.source.xyz.length);
    }
    function align(part, a, b, span, side = Z) {
      const v = sub(b, a), u = unit(cross(v, side));
      place(part, a, u, mul(v, 1 / span), cross(u, unit(v)));
    }
    function commit() {
      geometry.attributes.position.needsUpdate = geometry.attributes.normal.needsUpdate = true;
    }
    return { mesh, actors, place, hide, align, commit, orient, point };
  }
  function hinge(a, b, pole, span) {
    const v = sub(b, a), axis = unit(v);
    const bend = unit(cross(axis, cross(pole, axis)));
    return add(mix(a, b, 0.5), bend, Math.sqrt(Math.max(0.04, span * span - length(v) ** 2 / 4)));
  }
  function foot(phase, s, speed, ready, kneel, mg, mark) {
    const q = phase / tau + (s === 1 ? 0.5 : 0), t = q - Math.floor(q), swing = clamp((t - 0.505) / 0.495);
    const shift = stride * (0.2525 - t + swing * swing * (3 - 2 * swing));
    const lift = Math.sin(Math.PI * swing);
    const pitch = -0.63 * pulse(t, 0.39, 0.59, 0.62, 0.82) + 0.23 * pulse(t, 0.77, 0.91, 0.95, 1);
    const roll = pitch * speed;
    const heel = roll > 0 ? 3 : 7;
    const stand = -s * (2.25 + ready * 5.1 + kneel * (mg ? 7 : 11.6 - 4.9 * ready));
    if (mark) {
      const high = lift * lift * speed;
      return { position: [-s * 2.25 + 8.1 * high, 13.35 * high + Math.sin(0.36 * high) * 7, s * 4.9], roll: -0.36 * high };
    }
    const position = [
      stand * (1 - speed) + shift * speed,
      7.6 * lift * lift * speed + Math.abs(Math.sin(roll)) * heel,
      s * (3.5 + (1 - speed) * (1.4 + ready * 0.7))
    ];
    return { position, roll };
  }
  function drape(team, parts, hip, front, up, side, knees) {
    const { source, offset, grid } = parts.kilt;
    const { cuts, levels, index } = source;
    const top = add(hip, up, 0.7);
    const left = mix(add(hip, side, -3.15), knees[0], 0.97);
    const right = mix(add(hip, side, 3.15), knees[1], 0.97);
    const across = unit(sub(right, left));
    const mid = mix(left, right, 0.5), out = unit(cross(across, sub(mid, top)));
    const down = knees.map((p, i) => unit(sub(p, add(hip, side, i ? 3.15 : -3.15))));
    const forward = down.map((q) => unit(cross(Z, q)));
    const lateral = down.map((q, i) => unit(cross(q, forward[i])));
    const dip = Math.min(3, 0.6 + Math.max(0, length(sub(right, left)) - 10) * 0.18);
    const rim = add(add(mid, out, 4.42), Y, -dip);
    const axis = unit(sub(add(top, front, 4.76), rim));
    const normal = unit(cross(axis, mix(side, across, 0.31)));
    const anchor = add(top, front, 5.02);
    team.place(parts.sporran, add(anchor, normal, -5), normal, axis, cross(normal, axis));
    const mesh = team.mesh.geometry.attributes;
    const pos = mesh.position.array, normals = mesh.normal.array;
    const dist = cuts.length * 3;
    for (let i = 0; i < cuts.length; i++) {
      const { c, s, w, x, z, fullness } = cuts[i];
      const radial = unit(mix(forward[0], forward[1], w)), span = unit(mix(lateral[0], lateral[1], w));
      const hem = add(add(mix(left, right, w), radial, x), span, z);
      hem[1] -= dip * (1 - Math.abs(w * 2 - 1));
      const belt = team.point(add(add(top, front, 4.71 * c), side, 6.21 * s));
      const line = sub(team.point(hem), belt);
      const ridge = sub(team.point(add(add(top, front, c), side, s)), team.point(top));
      for (let j = 0, h = i * 3; j < levels.length; j++, h += dist) {
        for (let k = 0; k < 3; k++)
          grid[h + k] = belt[k] + levels[j] * line[k] + fullness[j] * ridge[k];
      }
    }
    const norm = parts.kilt.normal;
    for (let i = 0; i < grid.length; i += 3) {
      const l = i % dist === 0 ? i + dist - 3 : i - 3, r = (i + 3) % dist === 0 ? i + 3 - dist : i + 3;
      const hi = i < dist ? i : i - dist, lo = i + dist >= grid.length ? i : i + dist;
      const x = grid[r] - grid[l], y = grid[r + 1] - grid[l + 1], z = grid[r + 2] - grid[l + 2];
      const dx = grid[lo] - grid[hi], dy = grid[lo + 1] - grid[hi + 1], dz = grid[lo + 2] - grid[hi + 2];
      const nx = y * dz - z * dy, ny = z * dx - x * dz, nz = x * dy - y * dx;
      const scale = 1 / (Math.hypot(nx, ny, nz) || 1);
      norm[i] = nx * scale;
      norm[i + 1] = ny * scale;
      norm[i + 2] = nz * scale;
    }
    for (let i = 0, k = offset; i < index.length; i++) {
      const j = index[i] * 3;
      for (let v = 0; v < 3; v++, k++) {
        pos[k] = grid[j + v];
        normals[k] = norm[j + v];
      }
    }
  }
  function contact(type, t, index = 0) {
    const local = t - index * 0.061;
    if (type === "fence" || type === "trench") {
      const post = type === "fence", q = (local - (post ? 0.55 : 0.54)) / (post ? 0.72 : 0.99);
      return { x: 30, y: post ? 14 : 0, z: 0, cycle: Math.floor(q), phase: q - Math.floor(q) };
    }
    return { x: 24, y: 10, z: 0, cycle: local < 1.67 ? -1 : 0, phase: clamp(local / 1.67), age: local - 1.67 };
  }
  function workPose(work) {
    const { type, t, weight: w, index = 0, side = 1 } = work;
    const { x, y, z, phase: q } = contact(type, t, index);
    if (type === "fence") {
      const strike = pulse((q + 0.31) % 1, 0, 0.31, 0.355, 0.795);
      const angle = 1.19 * (1 - strike), c = Math.cos(angle), s = Math.sin(angle);
      const axis = [c * 0.96, s, -c * 0.28], up = [-s * 0.96, c, s * 0.28];
      const hit = add(add([x, y, z], axis, -20), up, 5);
      const grip2 = mix([13, 52, 5.6], hit, strike);
      return {
        w,
        prop: "mallet",
        grip: grip2,
        axis,
        up,
        reach: 10.1,
        tip: add(add(grip2, axis, 20), up, -5),
        kneel: 0.21 + 0.76 * strike,
        bend: 0.13 + 0.61 * strike
      };
    }
    if (type === "trench") {
      const pry = pulse(q, 0.02, 0.235, 0.31, 0.56);
      const toss = pulse(q, 0.245, 0.53, 0.575, 0.82);
      const rise = pulse(q, 0.27, 0.63, 0.705, 1);
      const a = 1.063 - 0.342 * pry - 0.431 * toss - 0.108 * rise;
      const tip2 = [
        x + 6.5 * pry + 14.25 * toss + 3.7 * rise,
        y + pry + 4.1 * toss + 17.3 * rise,
        -4 * side * toss + 2.3 * pry
      ];
      const lateral = (tip2[2] - 5.75 + toss) / 39;
      const axis = [Math.sqrt(Math.cos(a) ** 2 - lateral * lateral), -Math.sin(a), lateral];
      const up = unit(cross(Z, axis));
      const grip2 = add(tip2, axis, -39);
      return {
        w,
        prop: "spade",
        grip: grip2,
        axis,
        up,
        reach: 12.1 - 3.3 * toss,
        tip: tip2,
        kneel: 0.71 + 0.21 * pry - 0.37 * rise,
        bend: 0.68 + 0.15 * pry - 0.33 * rise + 0.068 * toss
      };
    }
    const time = t - index * 0.061;
    const lift = pulse(time, 0.42, 0.99, 1.15, 1.67);
    const reach = ease(1, 1.67, time), release = ease(1.72, 2.08, time);
    const tip = mix([21.64, 3.71, 0], [x, y, z], reach);
    tip[1] += 21 * lift;
    const grip = add(tip, [-2.12 - 11.4 * release, 2.5 + 1.42 * lift + 12 * release, 0]);
    const scale = 1 - ease(1.67, 1.74, time);
    return {
      w,
      prop: "bag",
      grip,
      tip,
      axis: X,
      up: Y,
      span: 7.3 + 3 * release,
      scale,
      kneel: 1 - 0.64 * lift - 0.58 * release,
      bend: 1.11 - 0.74 * lift - 0.27 * reach - 0.56 * release
    };
  }
  function labor(team, a, job, origin, arm, shoulder) {
    var _a;
    const { axis, up, grip, tip, w, prop } = job;
    const held = prop === "bag", at = add(origin, held ? tip : grip);
    a.workTip = team.point(add(origin, tip));
    const span = ease(0.31, 0.82, w) * ((_a = job.scale) != null ? _a : 1);
    if (span) team.place(a.parts[prop], at, mul(axis, span), mul(up, span), mul(cross(axis, up), span));
    for (const s of [-1, 1]) {
      const target = held ? add(grip, Z, s * job.span) : add(grip, axis, s < 0 ? job.reach : 0);
      const rest = add(shoulder(s), [3, -20, s * 1.8]);
      const carry = s === 1 && job.park;
      const restHand = carry ? mix(carry, rest, ease(0.14, 0.48, w)) : rest;
      const hand = mix(restHand, add(origin, target), ease(0.32, 0.87, w));
      const top = shoulder(s), d = length(sub(hand, top));
      arm(s, d > 23.31 ? mix(top, hand, 23.31 / d) : hand, held ? Y : axis, held ? 0 : Math.max(0, axis[1]) * 0.54);
    }
  }
  function pose(team, a, origin, p) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p, _q, _r, _s, _t, _u;
    const { parts, kind, weapon } = a, { place, align, hide } = team;
    const mg = kind === 5, light = kind === 2, phase = (_a = p.cadence) != null ? _a : a.phase;
    team.orient(origin, (_b = p.facing) != null ? _b : 0);
    const ready = p.ready, walk = p.walk, fall = p.fall, load = p.load, aim = p.aim, fire = p.recoil;
    const t = p.throwTime, throwing = t != null, wind = throwing ? pulse(t, -0.58, -0.27, -0.185, 8e-3) : 0;
    const cast = throwing ? pulse(t, -0.19, 0.025, 0.155, 0.51) : 0;
    const brace = (_c = p.brace) != null ? _c : 0, ground = (_d = p.groundArms) != null ? _d : 0;
    const level = (_f = (_e = p.bayonet) == null ? void 0 : _e.weight) != null ? _f : 0, drive = level * ((_h = (_g = p.bayonet) == null ? void 0 : _g.thrust) != null ? _h : 0);
    const windup = level * ((_j = (_i = p.bayonet) == null ? void 0 : _i.coil) != null ? _j : 0);
    const planted = level * ((_l = (_k = p.bayonet) == null ? void 0 : _k.plant) != null ? _l : 0);
    const job = parts.spade && ((_m = p.work) == null ? void 0 : _m.weight) > 0 ? workPose(p.work) : null;
    const laboring = (_n = job == null ? void 0 : job.w) != null ? _n : 0;
    if (parts.spade) {
      hide(parts.spade);
      hide(parts.mallet);
      hide(parts.bag);
      a.workTip = null;
    }
    const standUp = Math.max(pulse(load, 0, 0.14, 0.82, 1), throwing ? pulse(t, -0.84, -0.58, 0.35, 0.62) : 0);
    const cover = ((_o = p.cover) != null ? _o : 0) * (1 - walk) * (1 - standUp) * (1 - fall);
    const duck = cover * (1 - aim);
    const crouch = Math.max(((_p = p.crouch) != null ? _p : light ? aim : 0) * (1 - standUp) * (1 - walk), 0.78 * cover);
    const stance = mg ? (0.74 + 0.26 * ready) * (1 - walk) : crouch + 0.08 * aim * (1 - crouch);
    const kneel = job ? stance + (job.kneel - stance) * laboring : stance;
    const wave = Math.sin(phase), bob = Math.cos(2 * phase);
    const bobY = walk * (-2.16 - 1.34 * bob);
    const lower = pulse(load, 0, 0.2, 0.77, 0.99);
    const pick = pulse(load, 0.13, 0.285, 0.32, 0.47);
    const handover = pulse(load, 0.226, 0.34, 0.786, 0.91);
    const readyDip = p.present || 0;
    const hip = add(origin, [
      -0.6 + 1.7 * wave * walk - 1.9 * fire + 2 * aim + 1.35 * kneel - 2.4 * wind + 4.1 * cast - 5 * fall + 6.5 * drive - 3.7 * windup,
      37.4 + bobY - 1.7 * ready * (1 - kneel) - 1.8 * readyDip * (1 - kneel) - (mg ? 15.65 : 16.8) * kneel - 2 * lower - 22 * fall - 5.8 * drive - 1.5 * windup,
      0.85 * walk * wave + 0.72 * aim
    ]);
    if (job) hip[1] += (37.4 - 16.8 * job.kneel - (job.prop === "bag" ? 1.7 : 0) - hip[1] + origin[1]) * laboring;
    hip[1] -= 1.53 * duck;
    const lean = 0.028 + 0.15 * walk + 0.067 * ready + 0.099 * aim - 0.142 * fire + 0.227 * lower - 0.17 * wind + 0.35 * cast + (mg ? 0.28 : 0.155) * kneel + 0.1 * brace * (1 - aim) - 1.27 * fall;
    const pitch = job ? lean + (job.bend - lean) * laboring : lean + 0.294 * duck + 0.052 * level + 0.266 * drive - 0.143 * windup;
    const yaw = 0.115 + ready * 0.34 + aim * 0.49 + (0.35 * crouch + 0.29 * brace) * (1 - aim) * (1 - 0.55 * ready) - walk * (0.16 + 0.19 * wave) - 0.41 * lower + 0.7 * wind - 0.83 * cast - 0.24 * duck + 0.27 * level - 0.28 * drive + 0.156 * windup;
    const up = unit([Math.sin(pitch), Math.cos(pitch), 0.052 * walk * wave + 0.072 * aim + fall * 0.5]);
    const side = unit(cross([Math.cos(yaw), 0, Math.sin(yaw)], up));
    const front = cross(up, side), neck = add(hip, up, 21.7);
    place(parts.coat, hip, front, up, side);
    const sight = 0.05 + ready * 0.02 + 0.1 * wave * walk - 0.216 * aim + 0.29 * wind - 0.26 * cast - 0.63 * ((_q = p.inspect) != null ? _q : 0);
    const nod = 0.04 + 0.063 * walk + 0.092 * aim + 0.34 * lower - 0.17 * readyDip - 0.12 * wind + 0.28 * cast + 0.88 * fall + 0.24 * duck + ((_r = job == null ? void 0 : job.bend) != null ? _r : 0) * 0.59 * laboring + 0.23 * drive + 0.42 * planted;
    const face = unit([Math.cos(sight), -Math.sin(nod - ((_s = p.elevation) != null ? _s : 0)), Math.sin(sight)]);
    const ear = unit(cross(face, [0, 1, 0.14 * aim]));
    place(parts.head, neck, face, cross(ear, face), ear);
    a.feet.length = 0;
    const knees = parts.kilt ? [] : null;
    for (const s of [-1, 1]) {
      const { position, roll: roll2 } = foot(phase, s, walk, ready, kneel, mg, p.mark);
      if (s < 0) position[0] += 8.7 * Math.max(drive, planted);
      if ((job == null ? void 0 : job.prop) === "bag" && s < 0) position[0] -= 7.35 * laboring;
      const sole = add(origin, position), ankle = add(sole, Y, 3.05), joint = add(hip, side, s * 3.15);
      const knee = hinge(joint, ankle, [1, 0, 0.21 * s], 17.9);
      if (knees) knees.push(knee);
      const heading = s * (0.175 - 0.138 * walk + 0.09 * kneel);
      const toe = [Math.cos(heading), 0, Math.sin(heading)], c = Math.cos(roll2), r = Math.sin(roll2);
      place(parts["foot" + s], sole, add(mul(toe, c), Y, r), add(mul(Y, c), toe, -r), cross(toe, Y));
      align(parts["thigh" + s], knee, joint, 17.6);
      align(parts["boot" + s], ankle, knee, 18, cross(toe, Y));
      a.feet.push(team.point(sole));
    }
    if (knees) drape(team, parts, hip, front, up, side, knees);
    const lowered = Math.max(crouch, brace, aim, level);
    const shoulder = (s) => add(add(neck, up, -3.7), side, s * 6.97);
    function arm(s, grip2, axis2 = Y, raised = 0) {
      const top2 = shoulder(s);
      const hold2 = job || p.staff || mg || throwing || parts.sabre ? 0 : (1 - lowered) * (1 - lower) * (s > 0 ? 1 : ready);
      const support = job || p.staff || mg || throwing || parts.sabre ? 0 : Math.max(lowered, lower);
      const spread = support * (1 - lower);
      const elbow = hinge(top2, grip2, [-0.65 - 0.33 * hold2, -1 + 0.9 * raised, s * (0.48 + 0.6 * raised) + (s > 0 ? 1.6 * spread : 0)], 11.72);
      align(parts["sleeve" + s], elbow, top2, 11.55);
      const wrist = add(grip2, unit(sub(elbow, grip2)), 1.25);
      wrist[0] -= 2.47 * hold2;
      wrist[2] += s * 1.27 * hold2;
      wrist[1] -= support * (2.1 + 0.88 * aim);
      wrist[2] += s * (support * 1.22 + 1.35 * spread);
      if (s > 0) {
        wrist[2] += 2.15 * lower + 1.3 * ground;
        wrist[1] += 4.35 * ground;
      }
      align(parts["cuff" + s], wrist, elbow, 10);
      const palm = unit(cross(axis2, Z));
      const hand = add(add(grip2, [-0.94, 0, s * 0.34], hold2), [0, s > 0 ? -1 + 2 * ground : -1, s * 0.85], support);
      const fist = s > 0 && ground ? mix(hand, wrist, 0.36 * ease(0, 0.47, ground)) : hand;
      const normal = cross(palm, axis2);
      place(parts["hand" + s], fist, palm, axis2, normal);
      if (parts.sabre && s > 0) place(parts.sabre, fist, palm, axis2, normal);
    }
    if (p.staff) {
      hide(parts.gun);
      hide(parts.grenade);
      hide(parts.cartridge);
      hide(parts.rod);
      for (const s of [-1, 1]) {
        const { axis: axis2, grips } = p.staff, g = grips[s];
        const free2 = add(shoulder(s), [5 + 6 * s * walk * wave, -19, 0.9 * s]);
        arm(s, mix(free2, g.point, g.hold), axis2, g.hold * 0.26);
      }
      return;
    }
    if (job) {
      if (parts.gun) {
        const rise = ease(0, 0.53, laboring);
        const anchor = add(add(add(hip, front, light ? -9.19 : -13.36), up, 3.9), side, 3.77);
        const mount2 = ready * (1 - walk);
        const park = mix(add(hip, [9.85 + 1.45 * mount2, 1.23 + 3.27 * mount2, 13.42 - 4.12 * mount2]), anchor, rise);
        park[2] += 9.72 * Math.sin(rise * Math.PI);
        const shaft = unit(mix([-0.147, 1, 0.012], add(add(up, side, -0.174), front, -0.145), rise));
        const spine = unit(cross(Z, shaft));
        const top2 = add(mul(spine, Math.cos(1.18 * (1 - rise))), cross(shaft, spine), Math.sin(1.18 * (1 - rise)));
        place(parts.gun, park, shaft, top2, cross(shaft, top2));
        job.park = park;
        hide(parts.grenade);
        hide(parts.rod);
        hide(parts.cartridge);
      }
      labor(team, a, job, origin, arm, shoulder);
      return;
    }
    if (mg) {
      for (const s of [-1, 1]) {
        const grip2 = add(origin, [14 - 1.6 * fire, 31, 4 * s]);
        if (p.handle) {
          grip2[0] += (9 - 12.5 * Math.cos(p.elevation)) * p.handle;
          grip2[1] -= 12.5 * Math.sin(p.elevation);
        }
        const carry = add(origin, [9, 39, s * 5.2]);
        arm(s, mix(grip2, carry, walk), Y);
      }
      return;
    }
    if (parts.sabre) {
      const order = ((_t = p.order) != null ? _t : 0) * (1 - fall);
      const grip2 = add(shoulder(1), mix([12.1 + 1.24 * walk * wave, -4.1 - 2.6 * walk - 8 * fall, 5.2], [22, 2.9, 2.3], order));
      const axis2 = unit(mix([0.24 + 0.22 * walk * wave + 0.56 * fall, 1 - 0.82 * fall, 0.11], [0.966, 0.259, 0.02], order));
      arm(1, grip2, axis2, 0.43);
      arm(-1, add(add(add(hip, up, 4.4), side, -5.8), front, 4.67));
      return;
    }
    const mount = ready * (1 - walk);
    const low = Math.max(crouch, brace, cover);
    const attention = light ? 0.83 : 1.762;
    let angle = attention + mount * (1.34 - attention) + readyDip * 0.087;
    angle += (1.692 + 0.032 * wave - angle) * walk;
    angle += (0.72 - 0.23 * mount - (0.62 - 0.23 * mount) * brace - angle) * low;
    angle += (0.102 - angle) * duck;
    angle += (8e-3 + ((_u = p.aimPitch) != null ? _u : 0) + fire * 0.143 - angle) * aim;
    angle += (1.47 - angle) * lower;
    let grip = add(hip, [9.85 + 1.45 * mount, 1.23 + 3.27 * mount, 13.42 - 4.12 * mount]);
    grip = mix(grip, add(hip, [9.94 + 0.58 * wave, 3.1 + 0.78 * wave, 13.7]), walk);
    grip = mix(grip, add(hip, [12.8 + 2 * brace, 5.1 + 3.3 * brace, 7.55]), low);
    grip = mix(grip, add(hip, [10.4, 11.3, 7.6]), duck);
    grip = mix(grip, add(shoulder(1), [18.5 + 0.28 * fire, 2.3, 3.44]), aim);
    grip[0] += 4 * Math.sin(Math.PI * aim);
    grip = mix(grip, add(origin, [15.6, 13.1, 2.1]), lower);
    if (throwing) {
      const sling = pulse(t, -0.83, -0.5, 0.36, 0.61);
      angle += (0.97 - angle) * sling;
      grip = mix(grip, add(hip, [-1.5, -8.2, -9]), sling);
    }
    if (level) {
      angle += (p.bayonet.pitch + 0.025 * wave * walk - angle) * level;
      grip = mix(grip, add(hip, [
        9.3 + (11.8 - 7 * planted) * drive - 3.7 * windup,
        8.4 + 0.8 * wave * walk + 13.7 * drive + 9.6 * windup + 6 * planted,
        7.6 - 3.1 * drive + 3.4 * windup
      ]), level);
    }
    angle += (0.706 - angle) * ground;
    const drag = ((-0.038 * mount - 0.19 * low) * (1 - aim) * (1 - lower) - 0.045 * aim) * (1 - level) - 0.054 * level;
    const axis = unit([Math.cos(angle), Math.sin(angle), drag + (-0.076 - drag) * ground]);
    const roll = 1.18 * (1 - aim) * (1 - lower) * (1 - low) * (throwing ? 0 : 1) * (1 - level) + 1.24 * lower;
    const perpendicular = unit(cross(Z, axis));
    const top = add(mul(perpendicular, Math.cos(roll)), cross(axis, perpendicular), Math.sin(roll));
    const across = cross(axis, top);
    if (ground) {
      const heel = add(origin, [-8.1, 0, 12.65]);
      grip = mix(grip, add(add(heel, axis, 12.15), top, 3), ground);
      const arc = Math.sin(Math.PI * ground);
      grip[1] += 4 * arc;
      grip[2] += 3 * arc;
    }
    place(parts.gun, grip, axis, top, across);
    const muzzle = add(add(grip, axis, weapon.muzzle[0]), top, weapon.muzzle[1]);
    a.muzzle.set(...team.point(muzzle));
    const free = add(shoulder(-1), [2.2 + 10 * wave * walk, -20.25 + 4 * walk, -1.6]);
    const hold = add(add(grip, axis, 12 + 14.8 * lower - 5.38 * aim - brace * (1 - aim) - 4.3 * drive), top, -0.7);
    let left = mix(free, hold, Math.max(mount, low, aim, lower, level, throwing ? pulse(t, -0.84, -0.53, 0.38, 0.63) : 0));
    let right = grip;
    if (ground) {
      right = add(grip, axis, 14 * ground);
      left = add(left, axis, 10.3 * ground);
    }
    hide(parts.grenade);
    hide(parts.cartridge);
    hide(parts.rod);
    if (throwing) {
      const draw = pulse(t, -0.75, -0.48, 0.28, 0.61);
      const pull = add(hip, [1, 1, 10]), cock = add(shoulder(1), [-15, 13, 4]);
      const toss = add(shoulder(1), [16, 15, 4]);
      const high = add(shoulder(1), [0, 22, 5]);
      const swing = ease(-0.222, 0, t);
      let hand = mix(pull, cock, ease(-0.51, -0.22, t));
      hand = mix(mix(hand, high, swing), mix(high, toss, swing), swing);
      hand = mix(hand, add(shoulder(1), [19, -12, 2]), ease(0, 0.18, t));
      right = mix(grip, hand, draw);
      if (t < -0.48) a.launch = null;
      if (t >= -0.48 && t < 0) place(parts.grenade, add(right, Y, 2.6));
      if (t >= 0 && t < p.flight) {
        if (!a.launch || a.volley !== p.volley) {
          a.volley = p.volley;
          a.launch = add(toss, Y, 2.6);
        }
        const u = clamp(t / p.flight), ball = mix(a.launch, p.goal, u);
        ball[1] += 4 * u * (1 - u) * 55;
        place(parts.grenade, ball);
      }
    } else if (load > 0) {
      const mouth = add(neck, [6, 3, 4]);
      const tip = add(muzzle, axis, 2.24);
      const pouch = add(hip, [0, 0, 10]);
      const reach = pulse(load, 0.018, 0.115, 0.883, 0.998);
      const draw = pulse(load, 0.42, 0.535, 0.552, 0.66) + 0.66 * pulse(load, 0.615, 0.69, 0.703, 0.81);
      const length2 = 1.3 + draw * 7.4;
      const ram = pulse(load, 0.406, 0.52, 0.74, 0.84);
      let hand = mix(pouch, mouth, pick);
      hand = mix(hand, add(tip, axis, length2 - 1.5), handover);
      right = mix(grip, hand, reach);
      if (load > 0.13 && load < 0.405) place(parts.cartridge, add(right, Y, 1.35), axis, top, across);
      if (ram > 0.01) place(parts.rod, muzzle, mul(axis, (length2 + 1) * ram / weapon.length), top, across);
    }
    arm(-1, left, unit(mix(Y, axis, Math.max(aim, lower, low, level))));
    arm(1, right, axis, wind + cast + 0.55 * windup + 0.49 * drive);
  }
  function snapshot(actor) {
    const joints = {};
    for (const [key, p] of Object.entries(actor.parts)) {
      const { o, u, v, w } = p;
      if (o) joints[key] = { o, u, v, w };
    }
    return joints;
  }
  function rotate(v, axis, angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const dot = v[0] * axis[0] + v[1] * axis[1] + v[2] * axis[2];
    return add(add(mul(v, c), cross(axis, v), s), axis, dot * (1 - c));
  }
  function drop(team, a, base, path, u, impulse, floor) {
    const sabre = !!a.parts.sabre;
    const weapon = base.gun || base.sabre;
    const grip = weapon.o;
    const axis = sabre ? weapon.v : weapon.u;
    const { spin, force, dir, blast } = path;
    const end = add(add(grip, dir, force * 0.92), [6, 0, 6 * spin]);
    const tip = sabre ? 35 : a.weapon.length + 11, butt = sabre ? 4 : 12;
    const along = unit([1.11 - 0.41 * spin, 0, (blast ? 1.12 : 0.69) * spin]);
    const contact2 = (k2) => floor(end[0] + along[0] * k2, end[2] + along[2] * k2);
    const tail = contact2(-butt) + (sabre ? 4.25 : 3.7), head = contact2(tip) + (sabre ? 3.75 : 1.91);
    const slope = (head - tail) / (tip + butt);
    end[1] = tail + butt * slope;
    const land = unit(add(along, Y, slope));
    const k = unit(cross(axis, land));
    const rotation = Math.acos(Math.max(-1, Math.min(
      1,
      axis[0] * land[0] + axis[1] * land[1] + axis[2] * land[2]
    )));
    const swing = ease(0.08, blast ? 0.76 : 0.57, u), release = ease(0, 0.16, u);
    const roll = (v) => rotate(v, k, swing * rotation);
    const struck = add(grip, impulse, 1 - release);
    const time = clamp((u - 0.073) / (blast ? 0.687 : 0.498));
    const o = mix(struck, end, time);
    o[1] = struck[1] + (end[1] - struck[1]) * time * time + (blast ? 77 : 8) * time * (1 - time) + pulse(u, 0.76, 0.815, 0.815, 0.92) * 2;
    team.place(sabre ? a.parts.sabre : a.parts.gun, o, roll(weapon.u), roll(weapon.v), roll(weapon.w));
    team.hide(a.parts.cartridge);
    team.hide(a.parts.rod);
    team.hide(a.parts.grenade);
  }
  function collapse(team, a, path, u, floor) {
    const { base, dir, spin, force, blast, burn, spent, cut } = path;
    const parts = a.parts, { place, align } = team;
    team.orient(base.coat.o, 0);
    const lead = spent ? 0.32 : burn ? 0.25 : blast ? 0.04 : 0.16;
    const sink = ease(lead, 0.81, u), flight = clamp((u - 0.026) / 0.732);
    const push = blast ? 1 - (1 - flight) ** 2 : ease(0.03, 0.72, u);
    const tilt = ease(lead, 0.845, u);
    const tuck = ease(0, 0.51, u);
    const stumble = pulse(u, 0, 0.152, 0.194, 0.434);
    const shock = spent ? 0 : stumble;
    const recoil = add(mul(dir, (burn ? 3 : cut ? 7 : 5) * shock), Z, spin * shock * (burn ? 4 : 1.9));
    const lurch = add(mul(dir, force * push), recoil);
    const arc = blast ? flight * (1 - flight) * (54 + 22 * Math.abs(spin)) : 0;
    const bounce = pulse(u, 0.77, 0.816, 0.828, 0.93) * (blast ? 2.9 : 1.27);
    const hip = add(base.coat.o, lurch);
    const h = floor(hip[0], hip[2]);
    const seat = h + 7.4;
    const bent = blast ? base.coat.o[1] : Math.min(base.coat.o[1], h + 21);
    hip[1] += (bent - hip[1]) * ease(0, spent ? 0.46 : 0.332, u);
    hip[1] += (seat - hip[1]) * sink + arc + bounce;
    const axis = [dir[2], 0, -dir[0]], ahead = add(hip, dir, 22);
    const slope = (floor(ahead[0], ahead[2]) - h) / 22;
    const lean = (1.61 - Math.atan(slope)) * tilt + (0.115 + (cut ? 0.078 : 0)) * shock;
    const up = rotate(unit(mix(base.coat.v, Y, tuck)), axis, lean);
    const twist = spin * (cut ? 0.84 : 0.4) * tuck + spin * 0.26 * shock;
    const across = rotate(rotate(base.coat.w, Y, twist), axis, lean);
    const front = unit(cross(up, across)), side = cross(front, up);
    if (u > 0.53) {
      const pos = parts.coat.source.xyz;
      let low = 0;
      for (let i = 0; i < pos.length; i += 3) {
        const y = pos[i] * front[1] + pos[i + 1] * (up[1] - slope * tilt) + pos[i + 2] * side[1];
        if (y < low) low = y;
      }
      hip[1] += Math.max(0, h - low - hip[1] - 0.31) * ease(0.53, 0.72, u);
    }
    const neck = add(hip, up, 21.7);
    place(parts.coat, hip, front, up, side);
    const gaze = rotate(front, up, spin * 0.66);
    const chin = rotate(gaze, cross(gaze, up), -(0.12 + 0.36 * shock));
    const face = unit(mix(base.head.u, chin, ease(0, 0.46, u)));
    const ear = unit(cross(face, unit(mix(base.head.v, up, tuck))));
    place(parts.head, neck, face, cross(ear, face), ear);
    const knees = parts.kilt ? [] : null;
    a.feet.length = 0;
    for (const s of [-1, 1]) {
      const sign = s * spin > 0 ? 1 : -1;
      const outside = mul(axis, dir[0] < 0 ? s : -s);
      const boot = base["boot" + s], shoe = base["foot" + s];
      const joint = add(hip, side, s * 3.15);
      const release = ease((blast ? 0.06 : 0.24) + sign * 0.032, 0.814, u);
      const reach = sign < 0 ? 29 : 32.4;
      const toe = add(add(hip, dir, -reach), outside, 7.7 + spin * sign * 2);
      toe[1] = floor(toe[0], toe[2]) + 3.8;
      let ankle = mix(boot.o, toe, release);
      ankle[1] += arc * (0.93 + sign * 0.22) + Math.sin(Math.PI * release) * (blast ? 6 : 2.1);
      const stride2 = sub(ankle, joint);
      if (length(stride2) > 35.72) ankle = add(joint, unit(stride2), 35.72);
      const old = sub(base["thigh" + s].o, mix(boot.o, add(base.coat.o, base.coat.w, s * 3.15), 0.5));
      const pole = unit(mix(unit(old), add(outside, Y, dir[0] < 0 ? 0.91 : 0.32), ease(0.01, 0.52, u)));
      const knee = hinge(joint, ankle, pole, 17.9);
      if (knees) knees.push(knee);
      const soleAxis = unit(mix(shoe.v, dir, release));
      const tip = unit(mix(shoe.u, add(Y, outside, 0.64), release));
      const edge = unit(cross(tip, soleAxis)), toeAxis = cross(soleAxis, edge);
      const sole = add(ankle, soleAxis, -3.05);
      place(parts["foot" + s], sole, toeAxis, soleAxis, edge);
      align(parts["thigh" + s], knee, joint, 17.6);
      align(parts["boot" + s], ankle, knee, 18, edge);
      a.feet.push(sole);
      const shoulder = add(add(hip, up, 18), side, s * 6.97);
      const hand = base["hand" + s], elbow0 = base["sleeve" + s].o;
      const protect = burn ? pulse(u, 0.035, 0.232, 0.36, 0.62) : 0;
      const rest = add(add(shoulder, outside, 11 + 4 * sign), dir, sign * (blast ? 13 : 8) - 6);
      rest[1] = floor(rest[0], rest[2]) + 2.8;
      const lift = blast ? Math.sin(Math.PI * clamp(u / 0.76)) : 0;
      const fling = add(add(shoulder, front, 7), side, 13 * s);
      fling[1] += lift * 9;
      const handoff = ease(0.025, 0.72, u);
      let grip = mix(add(hand.o, recoil), rest, handoff);
      grip = mix(grip, fling, lift);
      grip = mix(grip, add(add(add(neck, front, 7), side, s * 5), up, 6), protect);
      if (length(sub(grip, shoulder)) > 23.24)
        grip = add(shoulder, unit(sub(grip, shoulder)), 23.24);
      const target = add(outside, Y, -1 + 1.38 * tilt);
      const poleArm = mix(unit(sub(elbow0, mix(shoulder, hand.o, 0.5))), target, tuck);
      const elbow = hinge(shoulder, grip, poleArm, 11.72);
      const ground = floor(elbow[0], elbow[2]) + 3.64;
      if (elbow[1] < ground) {
        const v = unit(sub(grip, shoulder)), b = unit(cross(v, Y)), a2 = cross(b, v);
        const mid = mix(grip, shoulder, 0.5), r = sub(elbow, mid);
        const radius = length(r), y = Math.min(radius, (ground - mid[1]) / Math.max(1e-6, a2[1]));
        const sign2 = b[0] * r[0] + b[2] * r[2] < 0 ? -1 : 1;
        const lateral = sign2 * Math.sqrt(Math.max(0, radius * radius - y * y));
        for (let i = 0; i < 3; i++) elbow[i] = mid[i] + y * a2[i] + lateral * b[i];
      }
      const wrist = add(grip, unit(sub(elbow, grip)), 1.25);
      align(parts["sleeve" + s], elbow, shoulder, 11.55);
      align(parts["cuff" + s], wrist, elbow, 10);
      place(parts["hand" + s], grip, hand.u, hand.v, hand.w);
    }
    if (knees) drape(team, parts, hip, front, up, side, knees);
    if (parts.gun || parts.sabre) drop(team, a, base, path, u, recoil, floor);
  }
  return { build, pose, stride, contact, snapshot, collapse };
})();
