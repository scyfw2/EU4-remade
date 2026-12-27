"use strict";
window.GloryCavalry = (() => {
  const B = Ew4Battlefield, tau = Math.PI * 2;
  const countries = ["gbr", "spa", "others", "pru", "usa", "fra", "rus", "aus", "tur"];
  const nations = ["英国", "西班牙", "通用", "普鲁士", "美国", "法国", "俄国", "奥地利", "奥斯曼"];
  const sat = (t) => Math.max(0, Math.min(1, t));
  const step = (t) => {
    t = sat(t);
    return t * t * (3 - 2 * t);
  };
  const delta = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
  const types = { army_lightcavalry: "light_cavalry", army_heavycavalry: "heavy_cavalry", army_guardscavalry: "guards_cavalry" };
  function mount(T, g, i) {
    const d = g.userData;
    const horse = GloryHorse.build(T, { kind: d.kind, variant: d.variant, country: d.country, officer: d.commander && i === 0 });
    horse.scale.setScalar(d.size);
    horse.userData.phase = i * 2.21 + d.variant * 0.77;
    g.add(horse);
    return horse;
  }
  function formation(T, profile, owner, key, commander) {
    const group = new T.Group(), kind = types[profile.library], name = profile.motions.ready;
    const index = nations.findIndex((n) => name.includes(n));
    const variant = index < 0 ? Math.max(0, countries.indexOf(owner)) : index;
    const cues = name.startsWith("2") ? 3 : 2;
    const slots = cues === 2 ? [[6, 0], [-3, 15.5], [-4, -15.5]] : [[6, 7.5], [4, -7.5], [-6, 22.5], [-7, -22.5]];
    const size = cues === 2 ? 0.143 : 0.138;
    group.name = kind;
    group.userData = { key, kind, slots, size, cues, variant, country: owner, commander, ready: 0, column: 0, line: 0 };
    for (const [i, [x, z]] of slots.entries()) mount(T, group, i).position.set(x, 0, z);
    return group;
  }
  function station(d, i, column) {
    const [x, z] = d.slots[i], small = d.cues === 2, lead = i < (small ? 1 : 2);
    const across = lead ? z : Math.sign(z) * (small ? 10 : 11);
    const along = lead ? small ? 19 : 17 : small ? -11 : -17;
    const base = x * (1 - d.line), file = z * (1 - 0.125 * d.line);
    return [base + (along - base) * column, file + (across - file) * column];
  }
  function support(horse, opacity) {
    const hd = horse.userData;
    horse.visible = opacity > 0;
    if (hd.cover === opacity) return;
    hd.cover = opacity;
    horse.traverse((m) => {
      if (!m.isMesh || m === hd.dust) return;
      if (m.material.transparent !== opacity < 1) {
        m.material.transparent = opacity < 1;
        m.material.needsUpdate = true;
      }
      m.material.opacity = opacity;
      m.castShadow = opacity > 0.62;
    });
  }
  function meeting(d, charge, i) {
    const file = i % d.slots.length, rank = Math.floor(i / d.slots.length);
    if (charge.corner) {
      const light = d.kind === "light_cavalry", outer = Math.abs(d.slots[file][1]) > 13;
      return charge.impact + (light ? 0.49 : 0.472) * rank - (outer ? light ? 0.158 : 0.059 : 0) + file * 0.013;
    }
    const stagger = [0.025, 0.111, 0, 0.067][file];
    return charge.flank.start + 0.307 * rank + (Math.abs(d.slots[file][1]) > 13 ? 0 : 0.175) + stagger - (charge.morale > 0 ? 0.12 : 0);
  }
  function dressRear(d, charge, ride, clock) {
    var _a;
    const { marksmen, square, contact, lead, firstShot, volleyEnd } = charge;
    const open = step((clock - 0.14) / (firstShot * 0.61));
    const close = step((clock - (contact - lead) + 0.16) / 0.92);
    const spread = open * (1 - close);
    if (!spread) return;
    const aim = open * (1 - step((clock - volleyEnd - 0.23) / 0.52));
    const width = Math.abs(d.slots.at(-1)[1]) / 15 + 1.49;
    for (const i of marksmen) {
      const row = ride[i], side = Math.sign(d.slots[i % d.slots.length][1]);
      const edge = side * width * square.pitch;
      const muzzleOffset = 25.8 * ((_a = d.ridingSize) != null ? _a : d.size) * square.scale;
      const flank = charge.corner ? 0.57 : 0.84;
      const range = d.distance - row.along - (charge.corner ? 0.84 * square.radius : 0);
      const yaw = Math.atan2(edge + muzzleOffset - side * flank * square.radius, range) - 0.05;
      row.across += (edge - row.across) * spread;
      row.yaw += aim * yaw;
      row.speed = Math.max(row.speed, 0.29 * (open * (1 - open) + close * (1 - close)) * 4);
      row.opacity = Math.max(row.opacity, open * (1 - close));
    }
  }
  function combatPose(d, fire, time, i) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i;
    const guard = d.kind === "guards_cavalry", heavy = d.kind === "heavy_cavalry";
    const t = (time - fire.started - fire.delay) * fire.speed * 1e-3;
    const a = fire.segments[0], b = fire.segments.at(-1);
    const first = a.end * 1e-3 * fire.speed, finish = b.start * 1e-3 * fire.speed, end = b.end * 1e-3 * fire.speed;
    if (guard && fire.throwing && (!((_a = fire.charge) == null ? void 0 : _a.raid) || t < fire.charge.mountAt)) return GloryDismount.pose(d, fire, time, i);
    const cue = Math.min(i, d.cues - 1);
    const contact = guard ? (_b = d.shots) == null ? void 0 : _b[cue] : (heavy ? 16 + 2 * cue : 14 + 3 * cue) / 24;
    if (guard && ((_c = fire.charge) == null ? void 0 : _c.volleyEnd) != null) {
      const charge = fire.charge, clock = t + fire.delay * fire.speed * 1e-3;
      const n = d.slots.length, file = i % n, rank = Math.floor(i / n);
      const report = (_e = (_d = charge.marksmen) == null ? void 0 : _d.indexOf(i)) != null ? _e : -1;
      const dt2 = report >= 0 ? t - d.shots[report] : 0;
      const strike2 = dt2 < 0 ? 0.5 * sat(1 + dt2 / 0.54) : 0.5 + 0.5 * sat(dt2 / 0.235);
      const kick2 = step(dt2 / 0.051) * (1 - step((dt2 - 0.051) / 0.162));
      const home = charge.rally;
      const late = 0.025 * file + 0.027 * rank;
      const exchange = Math.min(clock - charge.volleyEnd - late, (home + 1.09 - clock - late) * 1.19);
      const sling = step((exchange - 0.095) / 0.315);
      const reach2 = step((exchange - 0.409) / 0.285);
      const draw = step((exchange - 0.69) / 0.39);
      const cut = charge.raid ? clock - charge.impact - (Math.abs(d.slots[file][1]) > 13 ? charge.interval : 0) : charge.flank ? clock - meeting(d, charge, i) : clock - charge.impact - 0.04 * file - 0.076 * rank;
      const blade = cut < 0 ? 0.5 * sat(1 + cut / 0.62) : 0.5 + 0.5 * sat(cut / 0.47);
      const brace2 = envelope(clock - charge.contact + charge.lead, 0, 0.1, 0.137, 0.252);
      const pickup = charge.raid ? step((clock - charge.mountAt) / 0.31) : d.fromReady + (1 - d.fromReady) * step(clock / 0.255);
      const ready2 = pickup * (1 - step((clock - home - 0.87) / 0.38));
      return {
        runningAttack: true,
        ready: ready2,
        rear: 0,
        strike: report >= 0 ? strike2 : 0,
        brace: brace2,
        reload: 0,
        sabre: { sling, reach: reach2, draw, strike: blade },
        attack: { guard, brace: brace2, kick: report >= 0 ? kick2 : 0 }
      };
    }
    const dt = ((_f = fire.charge) == null ? void 0 : _f.works) ? (time - fire.started) * fire.speed * 1e-3 - fire.charge.impact - (Math.abs(d.slots[i][1]) > 13 ? fire.charge.interval : 0) : ((_g = fire.charge) == null ? void 0 : _g.flank) ? (time - fire.started) * fire.speed * 1e-3 - meeting(d, fire.charge, i) : t - contact;
    const lead = guard ? 0.45 : heavy ? 0.61 : 0.56;
    const strike = dt < 0 ? 0.5 * sat(1 + dt / lead) : 0.5 + 0.5 * sat(dt / Math.min(0.51, Math.max(0.115, first - contact)));
    const ready = (d.fromReady + (1 - d.fromReady) * step((time - fire.started) * fire.speed / 210)) * (1 - step((t - finish) / Math.max(0.01, end - finish)));
    const beat = dt + (guard ? 0.36 : 0);
    const brace = step((beat + 0.576) / 0.123) * (1 - step((beat + 0.453) / 0.156));
    const rear = step((beat + 0.475) / 0.211) * (1 - step((beat + 0.272) / 0.181));
    const reach = fire.charge ? 0 : fire.braced ? guard ? 9 : 18 : guard ? 22 : Math.min(98, (heavy ? 99 : 85) * ((_i = (_h = d.reach) == null ? void 0 : _h[i]) != null ? _i : 1));
    const thrust = step((beat + 0.242) / 0.32);
    const check = step((beat + 0.126) / 0.115) * (1 - step((beat + 0.011) / 0.17));
    const recover = step((beat - (guard ? 0.57 : 0.14)) / (guard ? 0.46 : 0.6));
    const surge = reach * thrust * (1 - recover);
    const kick = guard ? step(dt / 0.046) * (1 - step((dt - 0.046) / 0.215)) : 0;
    if (fire.charge) {
      const time2 = t + fire.delay * fire.speed * 1e-3;
      const runUp = fire.charge.contact - fire.charge.lead;
      const brace2 = envelope(time2 - runUp, 0, 0.1, 0.137, 0.252);
      const end2 = fire.charge.rally + 0.17;
      const rideReady = step((time2 - runUp) / 0.24) * (1 - step((time2 - end2) / 0.44));
      return {
        runningAttack: true,
        ready: Math.max(ready, rideReady),
        rear: 0,
        strike,
        brace: brace2,
        reload: guard ? sat((t - first) / Math.max(0.01, finish - first)) : 0,
        attack: { guard, heavy, beat, brace: brace2, reach: 0, thrust, check: guard ? 0 : check, surge: 0, kick }
      };
    }
    return {
      ready,
      rear,
      strike,
      reload: guard ? sat((t - first) / Math.max(0.01, finish - first)) : 0,
      attack: { guard, heavy, beat, brace, reach, thrust, check, surge, kick, leadLeg: i % 2 ? -1 : 1 }
    };
  }
  function attackPoint(post, centre, source) {
    var _a;
    if (!((_a = post == null ? void 0 : post.faces) == null ? void 0 : _a.length)) return centre;
    const x = source.x - centre.x, z = source.y - centre.y, r = Math.hypot(x, z) || 1;
    const score = (f2) => f2.nx * x + f2.nz * z;
    const f = post.faces.reduce((a, b) => score(a) >= score(b) ? a : b);
    const side = 13 * (f.nz * x - f.nx * z) / r, depth = post.kind === "trench" ? 2 : 4;
    return { x: centre.x + f.x + (f.nz * side - f.nx * depth) * post.fit, y: centre.y + f.z - (f.nx * side + f.nz * depth) * post.fit };
  }
  function plan(plans, combat, cavalry, speed, st, destroyed) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z;
    const cast = plans.find((q) => {
      var _a2;
      if (!types[q.profile.library] || !(cavalry == null ? void 0 : cavalry.models.has(q.id)) || ((_a2 = st.cells[q.unit.cell]) == null ? void 0 : _a2.sea)) return false;
      const guard2 = q.profile.library === "army_guardscavalry";
      if (q.target.category === "fort") return guard2;
      const c = st.cells[q.target.cell];
      return q.id === combat.attacker && (guard2 || q.target.category === "infantry") && !(c == null ? void 0 : c.sea) && ["trench", "fence", "bunker"].includes(c == null ? void 0 : c.installationKind);
    });
    if (cast) {
      const g2 = cavalry.models.get(cast.id);
      const raid = cast.profile.library === "army_guardscavalry", heavy2 = cast.profile.library === "army_heavycavalry";
      const fort = cast.target.category === "fort", kind = cast.target.profile || "";
      const post = !fort && ((_d = (_c = (_b = (_a = window.Glory3D) == null ? void 0 : _a.scene) == null ? void 0 : _b.fieldDrill) == null ? void 0 : _c.posts) == null ? void 0 : _d.get(cast.target.cell));
      const source2 = (_e = cast.origin) != null ? _e : { x: g2.position.x, y: g2.position.z };
      const centre = post ? { x: post.x, y: post.z } : (_f = cast.aim) != null ? _f : B.point(cast.target.cell, st.width);
      const dx = centre.x - source2.x, dz = centre.y - source2.y, distance = Math.hypot(dx, dz) || 1;
      const worksKind = !fort && ((_g = st.cells[cast.target.cell]) == null ? void 0 : _g.installationKind);
      const wall = fort ? /small/.test(kind) ? 18 : /large|coastal/.test(kind) ? 26 : 24 : (worksKind === "trench" ? 31.6 : worksKind === "fence" ? 30.1 : 28.7) * ((_h = post == null ? void 0 : post.fit) != null ? _h : 1);
      const space = Math.max(1, distance - wall), pitch = 15 * g2.scale.x;
      const mountAt = raid ? 4.52 : 0, interval = raid ? 0.67 : heavy2 ? 0.72 : 0.62;
      const contact2 = Math.max(raid ? 6.85 : heavy2 ? 2.53 : 2.27, ...plans.map((q) => q.hitAt * speed * 1e-3));
      const lead2 = contact2 - mountAt - (raid ? 1.08 : 0.26), depart2 = contact2 + 0.23, rally2 = contact2 + 2.8;
      const setback = Math.max(0, 2.76 * pitch - space);
      const edge = space + setback - 1.86 * pitch;
      const charge = cast.charge = {
        wall,
        pitch,
        edge,
        setback,
        source: source2,
        targetId: cast.target.id,
        mountAt,
        interval,
        contact: contact2,
        lead: lead2,
        depart: depart2,
        impact: contact2,
        lethal: destroyed.has(cast.id),
        morale: Number(cast.target.morale) || 0,
        shooters: 0,
        rally: rally2,
        duration: (rally2 + (raid ? 1.38 : 0.91)) * 1e3 / speed
      };
      if (!fort) {
        charge.works = true;
        charge.worksKind = worksKind;
        charge.workCenter = centre;
        charge.workPoint = cast.aim = attackPoint(post, centre, source2);
        charge.blastCasualty = raid && ((_i = cast.damage) != null ? _i : combat.damage) > 0 && !destroyed.has(cast.target.id) && (cast.target.category === "infantry" || cast.target.category === "artillery");
      }
      if (raid) {
        Object.assign(charge, { raid: true, raidId: cast.id, guard: true, burst: 3.2, volleyEnd: mountAt });
        cast.mountedThrow = true;
        cast.delay = 0;
        cast.firstShot = 2340 / speed;
        if (!fort) cast.guardCover = { index: g2.userData.slots.length - 1, at: 1.72 };
      } else {
        cast.delay = (contact2 - (heavy2 ? 16 : 14) / 24) * 1e3 / speed;
      }
      const at = contact2 * 1e3 / speed;
      cast.hitAt = at - cast.delay;
      for (const q of plans) if (q !== cast) {
        q.delay = Math.max(0, at - q.hitAt);
        const approach = (edge + 0.24 * pitch - setback) / distance;
        const x = source2.x + dx * approach, y = source2.y + dz * approach;
        q.aim = { x, y };
        if (q.fortFire) Object.assign(q.fortFire.target, { x, z: y, y: ((_m = (_l = (_k = (_j = window.Glory3D) == null ? void 0 : _j.scene) == null ? void 0 : _k.altitude) == null ? void 0 : _l.call(_k, x, y)) != null ? _m : 0) + 4.1 });
      }
      return charge;
    }
    const p = plans.find((p2) => p2.id === combat.attacker);
    const g = cavalry == null ? void 0 : cavalry.models.get(p == null ? void 0 : p.id);
    if (!g || !p || ((_n = st.cells[p.unit.cell]) == null ? void 0 : _n.sea) || ((_o = st.cells[p.target.cell]) == null ? void 0 : _o.sea) || !types[p.profile.library] || ((_p = p.target.profile) == null ? void 0 : _p.includes(".armored_car.")) || p.target.layer === "air") return;
    const from = B.point(p.unit.cell, st.width), to = B.point(p.target.cell, st.width);
    const range = Math.hypot(from.x - to.x, from.y - to.y);
    if (range < 60 || range > 65) return;
    const guard = g.name === "guards_cavalry", heavy = g.name === "heavy_cavalry";
    const contactTime = (q) => q.profile.library === "army_lightcavalry" ? 14 / 24 : q.profile.library === "army_heavycavalry" ? 16 / 24 : q.firstShot * speed * 1e-3;
    const foot = (_r = (_q = window.Glory3D) == null ? void 0 : _q.scene) == null ? void 0 : _r.infantry.models.get(p.target.id);
    const line = foot && foot.userData.kind < 5 ? GloryInfantry.frontage(foot.userData.slots.length) : null;
    const morale = Math.max(-3, Math.min(1, Number(p.target.morale) || 0));
    const reply = plans.find((q) => q.id === p.target.id && types[q.profile.library] && cavalry.models.has(q.id));
    const duel = !!reply && morale > -3 && !GloryArmor.isCar(reply.unit);
    const replyGuard = duel && reply.profile.library === "army_guardscavalry";
    const guns = p.target.category === "artillery";
    const corner = line && morale >= 0 ? Math.PI / 4 : 0;
    const lead = (guns ? 1.26 : duel ? 1.38 : heavy ? 1.65 : 1.49) + (line ? 0.46 : 0);
    let volleyEnd = guard ? 0 : void 0, firstShot = 0.65, salvo, shooters = 0;
    if (guard && line && morale >= 0) {
      const timeline = (_s = effects.data.timelines[p.timeline]) == null ? void 0 : _s.slice(0, 2);
      shooters = (timeline == null ? void 0 : timeline.length) || 0;
      if (shooters) {
        firstShot = Number(timeline[0].at);
        volleyEnd = Number(timeline.at(-1).at);
        if (((_t = p.damage) != null ? _t : combat.damage) > 0) salvo = timeline.map((e) => Number(e.at) + 0.104);
      }
    }
    const marksmen = shooters ? [2 * g.userData.slots.length - 2, 2 * g.userData.slots.length - 1].slice(0, shooters) : void 0;
    const draw = guard || replyGuard ? (volleyEnd || 0) + 1.08 : 0;
    const contact = Math.max(lead + draw + 0.31, ...plans.map(contactTime));
    for (const q of plans) {
      if (guard && q === p || replyGuard && q === reply) {
        q.delay = 0;
        q.hitAt = (contact + 0.055) * 1e3 / speed;
      } else {
        q.delay = (contact - contactTime(q)) * 1e3 / speed;
        if (duel) q.hitAt = (contactTime(q) + 0.055) * 1e3 / speed;
      }
    }
    const impact = Math.max(...plans.map((q) => q.delay + q.hitAt)) * speed * 1e-3;
    const lethal = destroyed.has(p.id);
    const breakthrough = !!line && !lethal && destroyed.has(p.target.id);
    const pursuit = !!line && !lethal && !breakthrough && morale <= -3;
    const chase = line && morale <= -2 && !lethal ? { hit: 1.12, advance: morale === -3 ? 0.57 : 0 } : null;
    if (chase) for (const q of plans) q.hitAt += chase.hit * 1e3 / speed;
    const depart = breakthrough || pursuit ? impact + 1.12 + ((chase == null ? void 0 : chase.hit) || 0) : duel ? impact + 0.36 : guard ? impact + 0.32 : Math.max(impact - 0.054, contact + 0.26);
    const defenders = ((_u = cavalry.models.get(p.target.id)) == null ? void 0 : _u.userData.cues) || 0;
    const square = line ? {
      x: foot.position.x,
      y: foot.position.z,
      radius: line.radius * foot.scale.x,
      pitch: line.scale * foot.scale.x * 44,
      scale: line.scale * foot.scale.x / GloryGarrison.soldier
    } : null;
    const source = (_v = p.origin) != null ? _v : { x: g.position.x, y: g.position.z };
    const shift = square ? 0 : cavalry.clearance(source, p.aim);
    const flank = square && !lethal && !breakthrough && !pursuit ? { start: impact - 0.133, fire: impact + (corner ? 0.7 : 1.12), end: impact + (chase ? 2.63 : 1.92), home: impact + (chase ? 4.82 : 4.16), banks: (_w = cavalry.banks) == null ? void 0 : _w.call(cavalry, source, square) } : null;
    const rally = (_x = flank == null ? void 0 : flank.home) != null ? _x : depart + (breakthrough || pursuit ? 1.69 : 1.31);
    const duration = (rally + 0.83 + (guard || replyGuard ? 0.54 : 0)) * 1e3 / speed;
    p.charge = {
      source,
      shift,
      square,
      corner,
      flank,
      chase,
      targetId: p.target.id,
      contact,
      lead,
      depart,
      impact,
      lethal,
      guard,
      firstShot,
      volleyEnd,
      shooters,
      marksmen,
      salvo,
      defenders,
      breakthrough,
      pursuit,
      morale,
      duel,
      guns,
      rally,
      duration
    };
    if (flank && !chase && ((_y = p.damage) != null ? _y : combat.damage) > 0) {
      const d = g.userData, index = d.slots.findIndex(([, z]) => z < 0);
      flank.blade = { index, at: meeting(d, p.charge, index) + 0.035 };
    }
    if (duel) {
      const other = cavalry.models.get(reply.id);
      reply.charge = {
        ...p.charge,
        shift: -shift,
        source: (_z = reply.origin) != null ? _z : { x: other.position.x, y: other.position.z },
        targetId: p.id,
        lethal: destroyed.has(reply.id),
        defenders: g.userData.cues,
        guard: replyGuard,
        volleyEnd: replyGuard ? 0 : void 0
      };
    }
    return p.charge;
  }
  function run(t) {
    const a = 0.23, b = 0.77;
    t = sat(t);
    return t < a ? t * t / (2 * a * b) : t > b ? 1 - (1 - t) ** 2 / (2 * a * b) : (t - a * 0.5) / b;
  }
  function leg(t, start, end) {
    return run((t - start) / (end - start));
  }
  const envelope = (t, a, b, c, d) => step((t - a) / (b - a)) * (1 - step((t - c) / (d - c)));
  function penetrate(t, start, impact, end, origin, front, exit) {
    const ramp = 0.78, push = 0.19, brake = 0.16;
    const a = impact - start - ramp / 2, b = end - impact - brake / 2;
    const cruise = (exit - origin) / (a + b);
    const v = Math.min(cruise, Math.max(0.37 * cruise, (front - origin) / a));
    const u = (exit - origin - v * (a + push / 2)) / (b - push / 2);
    const x = Math.max(0, t - start), y = t - impact;
    if (x < ramp) return origin + v * x * x / (2 * ramp);
    if (y <= 0) return origin + v * (x - ramp / 2);
    if (y < push) return origin + v * (a + y) + (u - v) * y * y / (2 * push);
    const left = Math.max(0, end - t);
    return exit - u * (left < brake ? left * left / (2 * brake) : left - brake / 2);
  }
  function wheelArc(knots, t, x, z, r, half, dir) {
    const v = 4 * Math.tan(Math.PI / 8) * r / half;
    knots.push(
      [t, x, z, dir * v, 0],
      [t + half, x + dir * r, z + dir * r, 0, dir * v],
      [t + 2 * half, x, z + 2 * dir * r, -dir * v, 0]
    );
  }
  function chaseRun(d, charge) {
    var _a, _b, _c, _d, _e;
    const { impact, chase, square, contact, lead, flank } = charge;
    const R = square.radius, P = square.pitch, D = d.distance;
    const [x, z] = d.slots[0], hx = x * d.homeScale, hz = z * d.homeScale;
    const [sx, sz] = station(d, 0, d.attackColumn || 0), start = contact - lead + 0.17;
    const unit = square.scale * ((_a = d.ridingSize) != null ? _a : d.size);
    const axis = D + chase.advance * R;
    const cut = impact + chase.hit, meetX = axis + 0.12 * R - 120 * unit, meetZ = 0.35 * R - 80 * unit;
    const lane = z / 15 * P, front = axis - R - 1.66 * P;
    const pace = 1.63 * R;
    const knots = [
      [start, sx * d.homeScale, lane, 0, 0],
      [impact - 0.52, front - 1.08 * R, lane, 2.64 * R, 0],
      [impact, front, lane * 0.68, 1.14 * R, -0.15 * R],
      [impact + 0.46, front + 0.5 * R, meetZ, 1.24 * R, 0],
      [cut - 0.13, meetX - 0.13 * pace, meetZ, pace, 0],
      [cut + 0.13, meetX + 0.13 * pace, meetZ, pace, 0]
    ];
    const homeR = Math.max(0.65 * P, Math.min(1.83 * P, (((_c = (_b = flank == null ? void 0 : flank.banks) == null ? void 0 : _b[1]) != null ? _c : 100) - 3.7 - hz) / 2));
    const returnAt = flank ? flank.home + 0.35 : charge.depart - 0.035;
    if (flank) {
      const track = Math.max(R + 0.83 * P, Math.min(R + 2.52 * P, ((_e = (_d = flank.banks) == null ? void 0 : _d[1]) != null ? _e : 100) - 3.7));
      knots.push(
        [cut + 0.42, D + 0.31 * R, meetZ + 0.16 * R, 1.16 * R, 1.28 * R],
        [cut + 0.8, D + 0.46 * R, R, 0, 1.98 * R],
        [cut + 1.39, D - 0.18 * R, track, -2.69 * R, 0]
      );
      wheelArc(knots, returnAt - 1.11, hx - 0.37 * homeR, hz + 2 * homeR, homeR, 0.45, -1);
      knots.push([returnAt, hx, hz, 0, 0]);
    } else {
      knots.push([returnAt - 0.32, axis + 0.99 * R, lane, 1.45 * R, 0], [returnAt, axis + 1.24 * R, lane, 0, 0]);
    }
    const path = WatchHorse.trajectory(knots, false);
    return (t, muster) => {
      const { p, speed } = path(t), moving = t > start && t < returnAt;
      const a = path(t - 0.085).p, b = path(t + 0.085).p;
      const yaw = moving ? -Math.atan2(b[1] - a[1], b[0] - a[0]) : 0;
      const across = p[1] + (sz * d.homeScale - lane) * (1 - muster) * (1 - step((t - start) / 0.55));
      const bank = flank ? -0.12 * (envelope(t, cut + 0.14, cut + 0.53, cut + 0.94, cut + 1.4) + envelope(t, returnAt - 1.25, returnAt - 1.01, returnAt - 0.36, returnAt - 0.09)) : 0;
      return { along: p[0], across, yaw, speed: moving ? sat(speed / (4.5 * P)) : 0, bank, opacity: 1, muster };
    };
  }
  function flankRoute(d, charge, i) {
    var _a, _b;
    const { square, flank, contact, lead } = charge;
    const n = d.slots.length, file = i % n, rank = Math.floor(i / n);
    const [x, z] = d.slots[file], side = Math.sign(z) || (rank === 1 ? -1 : 1);
    const D = d.distance, R = square.radius, P = square.pitch;
    const outer = Math.abs(z) > 13, corner = !!charge.corner, light = d.kind === "light_cavalry";
    const start = contact - lead + 0.17, meet = meeting(d, charge, i);
    const [sx, sz] = station(d, file, d.attackColumn || 0);
    const room = ((_b = (_a = flank.banks) == null ? void 0 : _a[side]) != null ? _b : 100) - 3.7;
    const hx = x * d.homeScale, hz = Math.abs(z) * d.homeScale;
    const check = charge.morale >= 0 && file === 1 && !rank;
    const width = corner ? light ? 1.32 : 1.06 : 1;
    const lane = Math.abs(z) * P / 15 * width;
    const origin = sx * d.homeScale - rank * (d.kind === "heavy_cavalry" ? 3.15 : corner && light ? 2.8 : 2.36) * P;
    const stand = charge.morale > 0 ? 0.73 : charge.morale < 0 ? -0.31 : 0;
    const apex = corner ? R * Math.SQRT2 : R;
    const reach = corner ? (light ? 1.07 : 0.83) + 0.18 * stand + (outer ? 0.19 : 0) : (outer ? 2.87 : 1.95) + stand;
    const front = D - apex - reach * P;
    const rise = corner ? (light ? 0.82 : 0.69) + (outer ? 0.29 : 0) : (outer ? 1.12 : 1.32) + (n === 3 ? 0.44 : 0);
    const span = Math.max(1, front - origin), run2 = Math.min(span * 0.41, (corner && light ? 3.17 : 2.43) * P);
    const angle = corner ? Math.PI / 4 : outer ? 0.78 : 1.04;
    const pace = Math.min(P * (corner ? light ? 6.21 : 5.47 : check ? 4.08 : 5.19), 3.14 * span / (meet - start));
    const bend = meet - 0.57 - 0.49 * sat(1 - span / (6 * P));
    const knots = [[start, origin, lane, 0, 0]];
    if (corner && bend - start > 0.78) {
      const stretch = span - run2;
      knots.push([
        start + 0.5 * (bend - start),
        origin + (light ? 0.46 : 0.27) * stretch,
        lane,
        1.18 * stretch / (bend - start),
        0
      ]);
    }
    knots.push(
      [bend, front - run2, lane, Math.min(1.65 * (span - run2) / (bend - start), 2.65 * run2), 0],
      [meet, front, lane + P * rise, pace * Math.cos(angle), pace * Math.sin(angle)]
    );
    let pass;
    if (corner) {
      const open = light ? 1.34 : 1.2;
      const space = sat((room / P - apex / P - 0.7) / 4.98);
      const outerR = 0.67 + 0.19 * space;
      const radius = (outerR + (outer ? 0 : open)) * P;
      const trim = Math.max(0, Math.min(apex / P - 2.61, apex / P + 1.21 + open + 2 * outerR - room / P));
      const track = apex + P * (1.21 + (outer ? open : 0) - trim);
      const tangent = D - P * (1.2 + trim);
      const arcTime = (light ? 0.247 : 0.273) * radius / P;
      pass = meet + Math.max(0.36, Math.hypot(tangent - front, track - lane - P * rise) / (P * (light ? 6.85 : 5.8)));
      wheelArc(knots, pass, tangent, track, radius, arcTime, 1);
    } else {
      const space = Math.max(0.4, Math.min(1, (room - R) / (5.74 * P)));
      const track = R + P * ((outer ? 2.25 : 1.2) * space + 0.36 * (1 - space));
      const radius = P * (outer ? 1.22 : 2.27) * space;
      pass = meet + (outer ? 0.83 : 0.74);
      wheelArc(knots, pass, D + 0.18 * R, track, radius, outer ? 0.366 : 0.496, 1);
    }
    const returnAt = flank.home + (outer ? -0.04 : 0.35) + rank * 0.307 + (side < 0 ? 0.055 : 0);
    const homeR = Math.max(0.65 * P, Math.min(P * (outer ? 1.42 : 1.83), (room - hz) / 2));
    wheelArc(knots, returnAt - 1.11, hx - 0.37 * homeR, hz + 2 * homeR, homeR, 0.45, -1);
    knots.push([returnAt, hx, hz, 0, 0]);
    const path = WatchHorse.trajectory(knots, false);
    return (t, muster) => {
      const { p, speed } = path(t);
      const moving = t > start && t < returnAt;
      const past = path(t - 0.11).p, next = path(t + 0.11).p;
      const face = moving ? -side * Math.atan2(next[1] - past[1], next[0] - past[0]) : 0;
      const recoil = check ? 0.22 * envelope(t, meet - 0.18, meet - 0.025, meet + 0.06, meet + 0.27) : 0;
      const fade = step((t - flank.end + 0.076 * rank) / 0.35);
      const opacity = rank ? step((t - (charge.guard ? 0 : start) - 0.21 - 0.073 * rank) / 0.35) * (1 - fade) : 1;
      const across = side * p[1] + (sz * d.homeScale - side * lane) * (1 - muster) * (1 - step((t - start) / 0.55));
      const bank = -side * (0.09 * envelope(t, meet - 0.58, meet - 0.29, meet - 0.04, meet + 0.17) - 0.08 * envelope(t, meet + 0.14, meet + 0.33, pass - 0.15, pass) + 0.15 * envelope(t, pass - 0.16, pass + 0.11, pass + (outer ? 0.62 : 0.88), pass + (outer ? 0.89 : 1.16)) + 0.11 * envelope(t, returnAt - 1.25, returnAt - 1.01, returnAt - 0.36, returnAt - 0.09));
      return { along: p[0], across, yaw: face, speed: moving ? sat(speed / (6 * P)) : 0, bank, opacity, muster, recoil };
    };
  }
  function mountedPass(d, charge, i) {
    const { mountAt, pitch: P, edge, interval, contact } = charge;
    const [x, z] = station(d, i, 0), rear = Math.abs(z) > 13, side = Math.sign(z) || 1;
    const hx = x * d.homeScale, hz = Math.abs(z) * d.homeScale;
    const turn = contact - 0.08 + (rear ? interval : 0);
    const lane = (rear ? 0.79 : z ? 0.6 : 0) * P;
    const track = 2.43 * P, radius = (track - lane) * 0.5, half = 0.34;
    const launch = (rear ? -2.04 : 0.05) * P;
    const start = Math.max(mountAt + 0.95, turn - (rear ? 1.38 : 2.18) * (edge - launch) * half / (1.66 * radius));
    const knots = [[mountAt, hx, hz, 0, 0]];
    if (rear) knots.push([mountAt + 0.49 * (start - mountAt), launch + 0.35 * P, hz - 0.11 * P, -1.23 * P, -0.82 * P]);
    knots.push([start, launch, lane, 0, 0]);
    wheelArc(knots, turn, edge, lane, radius, half, 1);
    const home = turn + 2 * half + (rear ? 0.8 : Math.min(0.55, 0.17 + 0.19 * edge / P));
    const finish = !rear && z ? 1.23 * P : hz;
    const back = (track - finish) * 0.5, rally = home + 2 * half;
    wheelArc(knots, home, hx - 0.44 * P, track, back, half, -1);
    const halt = rally + 0.21;
    knots.push([halt, hx, finish, 0, 0]);
    const path = WatchHorse.trajectory(knots, false);
    return (clock) => {
      const { p, speed } = path(clock);
      const a = path(Math.max(start, clock - 0.09)).p, b = path(clock + 0.09).p;
      const active = clock > start && clock < halt;
      const yaw = active ? -side * Math.atan2(b[1] - a[1], b[0] - a[0]) * step((clock - start) / 0.14) : 0;
      const close = step((clock - rally) / 0.59);
      const lean = (t) => envelope(clock, t - 0.12, t + 0.08, t + half * 2 - 0.08, t + half * 2 + 0.12);
      return {
        along: p[0],
        across: (p[1] + (hz - finish) * close) * side,
        yaw,
        opacity: 1,
        bank: -side * 0.15 * (lean(turn) + lean(home)),
        speed: Math.max(sat(speed / (5 * P)), 0.22 * Math.sin(close * Math.PI))
      };
    };
  }
  function sortie(d, charge, t, i) {
    var _a, _b, _c;
    if (charge.raid || charge.works) {
      (_a = charge.paths) != null ? _a : charge.paths = [];
      return ((_c = (_b = charge.paths)[i]) != null ? _c : _b[i] = mountedPass(d, charge, i))(t);
    }
    const r = advance(d, charge, t, i);
    if (i && d.kind === "heavy_cavalry") {
      const { contact, lead, square, impact } = charge;
      const ordered = step((t - contact + lead + 0.14) / 0.62) * (1 - step((t - impact + (square ? 0.82 : 0.37)) / (square ? 0.69 : 0.32)));
      if (ordered) {
        const leader = advance(d, charge, t, 0);
        const rear = square ? i >= d.slots.length : Math.abs(d.slots[i][1]) > 13;
        const gap = square ? 3.15 * square.pitch : (charge.duel ? 11.3 : 18.8) * d.homeScale;
        r.along += (leader.along - (rear ? gap : 0) - r.along) * ordered;
      }
    }
    return r;
  }
  function advance(d, charge, t, i) {
    var _a, _b, _c, _d, _e, _f;
    const { contact, lead, depart, guard, lethal, square, flank } = charge;
    const breakthrough = charge.breakthrough || charge.pursuit;
    const routing = charge.chase && charge.morale === -3;
    const pursuer = charge.chase && (!i || routing) ? (_b = (_a = charge.chase).path) != null ? _b : _a.path = chaseRun(d, charge) : null;
    if (flank) {
      (_c = flank.paths) != null ? _c : flank.paths = [];
      const route = pursuer != null ? pursuer : (_e = (_d = flank.paths)[i]) != null ? _e : _d[i] = flankRoute(d, charge, i);
      const form2 = guard ? step(t / Math.max(0.01, charge.firstShot * 0.86)) : step((t - contact + lead - 0.08) / 0.52);
      return route(t, form2 * (1 - step((t - flank.home + 0.82) / 1.14)));
    }
    const files = d.slots.length, file = i % files, rank = Math.floor(i / files);
    const [, z] = d.slots[file], side = Math.sign(z) || 1;
    const time = t - (contact - lead), light = d.kind === "light_cavalry";
    const heavy = d.kind === "heavy_cavalry";
    const start = contact - lead + 0.16 + (heavy ? 0 : file * 0.028);
    const arrive = heavy ? contact : charge.duel ? contact + 0.037 * file : (guard ? charge.impact : contact) + 0.06 + file * 0.045;
    const u = sat((t - start) / (arrive - start));
    const ramp = !square && light ? 0.39 : 0.66;
    const out = (u < ramp ? u * u / (2 * ramp) : u < 0.9 ? u - ramp / 2 : 0.95 - ramp / 2 - 5 * (1 - u) ** 2) / (0.95 - ramp / 2);
    const outside = Math.abs(z) > 13;
    const back = lethal ? -1 : t - depart - file * 0.04 - rank * 0.017 - (charge.duel && !outside ? 0.19 : 0);
    const wheel = step(back / 0.44), home = leg(back, 0.38, breakthrough ? 1.65 : 1.26);
    const dress = step((back - (breakthrough ? 1.6 : 1.21)) / 0.45);
    const ride = out * (1 - home);
    const form = guard ? step(t / Math.max(0.01, charge.firstShot * 0.86)) : step((time - 0.08) / 0.52);
    const muster = square || guard ? form * (1 - step((back - (breakthrough ? 1.2 : 0.82)) / 0.78)) : 0;
    const width = light ? 1.14 : 0.96;
    const duelLane = outside ? Math.sign(z) * (files === 3 ? 21.6 : 29.4) : Math.sign(z) * 10.8;
    const lane = square ? z / 15 * square.pitch * (charge.corner ? width : 1) : charge.duel ? (duelLane + (charge.defenders === d.cues ? 5.4 : 0)) * d.homeScale : z * width * d.homeScale;
    const column = (d.attackColumn || 0) * (1 - (guard ? form : step(time / 0.48)));
    const [hx, hz] = station(d, file, column);
    const rankGap = square ? square.pitch * (heavy ? 3.15 : light ? 2.75 : 2.44) : 0;
    const axis = d.distance + (charge.chase ? charge.chase.advance * square.radius : 0);
    const depth = charge.duel ? 0.5 * d.distance - 9.65 * d.homeScale : charge.guns ? d.distance - 20 * d.homeScale : square ? axis - (charge.corner ? Math.SQRT2 : 1) * square.radius - 1.52 * square.pitch : Math.max(d.distance - 29, Math.min(d.distance - 24, d.distance * (guard ? 0.58 : 0.604)));
    const offset = files === 3 && z === 0 ? 1.36 : -Math.abs(z) * 0.082;
    const stagger = (heavy ? charge.duel ? 11.3 : 18.8 : light ? 12.6 : 9.6) * d.homeScale;
    const dressRank = square ? heavy ? 0.22 * offset : offset : charge.guns || heavy && !charge.duel ? outside ? -stagger : 0 : stagger * (2 / files - (outside ? 1 : 0));
    const front = Math.max(2, depth + dressRank + (guard && !square && !charge.guns && !charge.duel ? 4 : 0));
    const end = depart - 0.035;
    const advance2 = pursuer == null ? void 0 : pursuer(t, muster);
    if (!i && advance2 && t < end) return advance2;
    let columnX = advance2 == null ? void 0 : advance2.along;
    if (routing && i) {
      const leadX = station(d, 0, column)[0];
      const formUp = step((t - start) / Math.max(0.32, charge.impact - start));
      const interval = (outside ? 1.12 : 0.8) * square.radius;
      columnX += (hx - leadX) * d.homeScale * (1 - formUp) - interval * formUp;
    }
    const forward = advance2 ? columnX * (1 - home) + hx * d.homeScale * home : breakthrough ? penetrate(
      t,
      start,
      charge.impact + (((_f = charge.chase) == null ? void 0 : _f.hit) || 0),
      end,
      station(d, file, d.attackColumn || 0)[0] * d.homeScale,
      front,
      axis + 0.82 * square.radius + offset
    ) * (1 - home) + hx * d.homeScale * home : hx * d.homeScale * (1 - ride) + front * ride;
    const spread = square ? muster * (1 - step((back - (breakthrough ? 1.1 : 0.71)) / 0.55)) : ride;
    const radius = square ? square.pitch * 0.6 : (charge.duel ? 1.42 : 3.65) * d.homeScale;
    const fan = outside ? (square ? 2.24 * square.pitch : (charge.duel ? 0.64 : 3.1) * d.homeScale) * envelope(back, -0.09, 0.19, 0.355, 0.86) : 0;
    const swivel = Math.sin(Math.PI * dress);
    const exit = breakthrough ? 1.6 : 1.21;
    const sweep = envelope(back, exit - 0.3, exit + 0.14, exit + 0.3, exit + 0.45);
    const wheelGap = radius * (1 - Math.cos(Math.PI * wheel)) * (1 - home) + fan;
    const check = charge.duel ? 8 * d.homeScale * step((back + 0.045) / 0.26) * (1 - home) : 0;
    const bend = radius * 0.58 * Math.sin(2 * Math.PI * wheel) - check;
    const along = forward - rank * rankGap + bend - (outside ? 12 : 2.6) * d.homeScale * swivel - (charge.duel && outside ? 7.5 * d.homeScale * envelope(back, -0.12, 0.19, 0.59, 0.9) : 0);
    const twist = lane - hz * d.homeScale;
    const avoid = (charge.shift || 0) * step(out / 0.76) * (1 - step((home - 0.44) / 0.56));
    const tuck = charge.duel && outside ? 7 * d.homeScale * envelope(back, 0.02, 0.2, 0.28, 0.49) : 0;
    const clearRunner = routing && i && z > 0 ? (outside ? 0.2 : -0.12) * square.radius * envelope(t, charge.impact + 0.23, charge.impact + 1.11, depart, depart + 0.53) : 0;
    const across = hz * d.homeScale + twist * spread + avoid + clearRunner + side * (wheelGap - tuck + (square ? outside ? 12 : 6 : outside ? 6 : 2) * sweep * d.homeScale);
    const steer = -Math.atan2(twist + (charge.shift || 0), Math.max(18, front - hx * d.homeScale));
    const yaw = -side * Math.PI * (wheel + dress) + steer * (Math.sin(Math.PI * out) + Math.sin(Math.PI * home));
    const drive = advance2 ? advance2.speed : breakthrough ? envelope(t, start, start + 0.78, end - 0.16, end) : Math.min(1, u / ramp, (1 - u) / 0.1);
    const turn = Math.sin(Math.PI * wheel) + Math.sin(Math.PI * dress);
    const gallop = Math.max(drive, envelope(back, 0.35, 0.52, breakthrough ? 1.49 : 1.1, breakthrough ? 1.65 : 1.26));
    const speed = Math.max(gallop, 0.59 * turn);
    const bank = side * (0.102 * turn - 0.035 * drive);
    const opacity = rank ? (guard ? step((form - 0.21 - 0.09 * rank) / 0.56) : step((time - 0.45 - 0.065 * rank) / 0.26)) * (1 - step((back - (breakthrough ? 1.22 : 0.82) + 0.077 * rank) / 0.29)) : 1;
    return { along, across, yaw, speed, bank, ride, muster, opacity };
  }
  function salutePose(d, i, time) {
    var _a;
    const release = (_a = d.releaseAt) != null ? _a : time;
    const t = (release - d.presentAt) * 1e-3 - i * 0.068;
    const k = 1 - step((time - release) / 150);
    const salute = envelope(t, 0.082, 0.347, 0.438, 0.82);
    const brace = envelope(t, 0, 0.09, 0.119, 0.258);
    const rear = (d.kind === "guards_cavalry" ? 0.55 : d.kind === "heavy_cavalry" ? 0.74 : 0.8) * envelope(t, 0.106, 0.364, 0.417, 0.71);
    return { salute: k * salute, brace: k * brace, rear: k * rear };
  }
  function drillPose(d, i, progress, ready) {
    const t = progress * 3.6 - i * 0.056, guard = d.kind === "guards_cavalry";
    const high = step(ready), attention = envelope(t, 0, 0.38, 2.95, 3.4);
    const salute = envelope(t, 0.045, 0.36, 0.46, 0.76);
    const rear = (i === 0 ? 0.68 : 0.42) * envelope(t, 0.14, 0.375, 0.44, 0.72);
    const brace = 0.76 * envelope(t, 0.012, 0.125, 0.157, 0.273) + 0.45 * envelope(t, 1.76, 1.92, 1.99, 2.15);
    const cut = 0.305 * step((t - 1.67) / 0.45) + 0.38 * step((t - 2.12) / 0.24) + 0.315 * step((t - 2.36) / 0.49);
    const pose = {
      ready: high + (1 - high) * attention,
      salute,
      rear,
      brace,
      passage: sat((t - 0.62) / 1.29),
      strike: cut,
      reload: 0
    };
    if (guard) {
      pose.strike = 0.39 * envelope(t, 0.59, 0.89, 0.99, 1.23);
      pose.sabre = {
        sling: envelope(t, 1.04, 1.29, 3.16, 3.39),
        reach: envelope(t, 1.27, 1.48, 3.01, 3.18),
        draw: envelope(t, 1.47, 1.78, 2.76, 3.02),
        strike: cut
      };
    }
    return pose;
  }
  function entryPose(d, i, court, fire, time) {
    var _a, _b;
    const guard = d.kind === "guards_cavalry", heavy = d.kind === "heavy_cavalry";
    const u = court.progress, pass = court.entryPass;
    if (court.rush) {
      const gap = (_b = (_a = court.column.people[i]) == null ? void 0 : _a.gap) != null ? _b : -20;
      const heavy2 = d.kind === "heavy_cavalry";
      const launch = envelope(gap, -5, -2.8, -1.4, 0.6);
      const ready2 = pass ? step(u / 0.24) : step((u - 0.25) / 0.62);
      return {
        ready: ready2,
        reload: 0,
        runningAttack: true,
        rear: (heavy2 ? 0.33 : 0.47) * launch,
        brace: 0.22 * launch,
        signal: ready2 * (1 - step((gap + 2.5) / 3.5)) * (i ? 0.47 : 0.85),
        strike: step((gap + 1.2) / 5.4) * ready2
      };
    }
    const dt = fire ? (time - fire.started - fire.shot) * fire.speed * 1e-3 : -0.65;
    const ready = pass ? step(u / 0.25) : step((u - 0.24) / 0.64);
    const check = pass ? 0 : step((u - 0.86) / 0.14) * (1 - step((dt + 0.65) / 0.28));
    const kick = fire && !i ? envelope(dt, 0, 0.053, 0.068, 0.24) : 0;
    const signal = pass ? step((u - 0.49 - i * 0.04) / 0.22) : step((dt - 0.72 - i * 0.06) / 0.29);
    const pose = {
      ready,
      reload: 0,
      strike: 0,
      brace: 0.58 * check,
      rear: (i ? 0.18 : heavy ? 0.39 : 0.56) * check,
      passage: fire ? sat((dt + 0.64 - i * 0.092) / 1.23) : 0,
      signal: signal * (i ? 0.54 : 1)
    };
    if (fire) {
      pose.runningAttack = true;
      pose.attack = { kick };
    }
    if (guard) {
      if (!i && fire) pose.strike = dt < 0 ? 0.5 * step((dt + 0.49) / 0.49) : 0.5 + 0.5 * step(dt / 0.27);
      const arm = pass ? u / 0.32 : step((dt - (i ? 0.05 : 0.18) - i * 0.029) / 0.65);
      pose.sabre = { sling: step(arm / 0.34), reach: step((arm - 0.33) / 0.31), draw: step((arm - 0.63) / 0.37) };
    } else if (!i && !pass) {
      pose.sidearm = {
        stow: step((u - 0.43) / 0.39) * (1 - step((dt - 0.5) / 0.28)),
        reach: step((u - 0.82) / 0.18) * (1 - step((dt - 0.35) / 0.15)),
        aim: envelope(dt, -0.55, -0.088, 0.095, 0.35)
      };
    }
    return pose;
  }
  function entrySmoke(fog, fire, rider, time) {
    var _a;
    const t = (time - fire.started - fire.shot) * fire.speed * 1e-3;
    if (t < 0 || t >= 1) return;
    if (!fire.reported) {
      fire.reported = true;
      effects == null ? void 0 : effects.sound("sfx_fire1.wav");
    }
    const { puff } = fog;
    const { x, y, z } = (_a = fire.discharge) != null ? _a : fire.discharge = rider.localToWorld(rider.userData.muzzle.clone());
    const angle = rider.parent.rotation.y + rider.parent.parent.rotation.y;
    const c = Math.cos(angle), s = Math.sin(angle);
    const flash = 1 - step(t / 0.15);
    puff(x + c * 0.46, y, z - s * 0.46, 1.34, 0.72, 0, 16753452, flash);
    puff(x + c * 0.24, y, z - s * 0.24, 0.78, 0.53, 0, 16775104, flash);
    for (let j = 0; j < 4; j++) {
      const a = sat((t - 0.025 * j) / 0.88), d = 0.47 + Math.sqrt(a) * (0.91 + 0.58 * j), w = (j - 1.5) * a;
      const r = 0.56 + 1.74 * Math.sqrt(a);
      puff(x + c * d + s * w, y + 0.12 * j + 1.58 * a, z - s * d + c * w, r, r * 0.82, j + 0.34 * a, 15723745, 0.6 * step(a / 0.08) * (1 - step(a)));
    }
  }
  function casualty(death, progress, yaw, i, slots) {
    const c = Math.cos(yaw), s = Math.sin(yaw), file = i % slots.length;
    const dx = c * (death.dx || 0) - s * (death.dz || 0), dz = c * (death.dz || 0) + s * (death.dx || 0);
    const seed = ((death.seed || 0) + i * 0.61803399) % 1;
    const lane = slots[file][1] / 15;
    const side = Math.abs(dz) > 0.6 ? Math.sign(dz) : Math.sign(lane) || (seed > 0.5 ? 1 : -1);
    const delay = 0.134 * seed + 0.044 * Math.floor(i / slots.length);
    return { kind: death.kind, dx, dz, seed, lane, side, t: sat((progress - delay) / (0.95 - delay)) };
  }
  function mountedGuard(T, horse, role, faction, variant) {
    var _a;
    const hd = horse.userData;
    if (role && !hd.guard) {
      const nation = ["gb", "es", "common", "pu", "us", "fr", "ru", "au", "tk"][variant];
      const flag = role === "flag" ? WatchGuidon(T, { nation, faction }) : null;
      hd.regular = hd.rider;
      hd.guard = GloryRider.build(T, { ...hd.style, officer: !flag, standard: flag == null ? void 0 : flag.staff });
      hd.guard.name = flag ? "mounted-standard" : "mounted-officer";
      hd.flutter = flag == null ? void 0 : flag.flutter;
      horse.add(hd.guard);
      (_a = hd.flutter) == null ? void 0 : _a.call(hd, 0, 0);
    }
    if (!hd.guard) return;
    hd.regular.visible = !role;
    hd.guard.visible = !!role;
    hd.rider = role ? hd.guard : hd.regular;
  }
  function create(T, scene, height, discard, berth, wet) {
    function banks(a, b) {
      if (!wet) return;
      const D = Math.hypot(b.x - a.x, b.y - a.y) || 1, dx = (b.x - a.x) / D, dz = (b.y - a.y) / D;
      function room(side) {
        let limit = 60;
        for (let s = -9; s < D + 19; s += 3) {
          const x = a.x + dx * s, z = a.y + dz * s;
          if (wet(x, z)) continue;
          for (let w = 14; w < limit; w += 1.5) {
            if (wet(x - side * dz * w, z + side * dx * w)) {
              limit = w;
              break;
            }
          }
        }
        return limit;
      }
      return { 1: room(1), "-1": room(-1) };
    }
    function clearance(a, b) {
      if (!wet || !a || !b) return 0;
      const dx = b.x - a.x, dy = b.y - a.y, D = Math.hypot(dx, dy) || 1;
      function free(side) {
        for (let r = 14; r <= 32; r += 2) for (let j = -12; j <= 12; j += 3) {
          const t = 0.5 + j / D;
          if (wet(a.x + dx * t - side * dy * r / D, a.y + dy * t + side * dx * r / D)) return r;
        }
        return 34;
      }
      return (free(1) - free(-1)) * 0.86;
    }
    const models = /* @__PURE__ */ new Map();
    let moving = false, powder;
    function sync(st, motions, facings, time, combat, deaths, slots, training) {
      var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z, _A, _B, _C, _D, _E, _F, _G, _H, _I, _J, _K, _L, _M, _N, _O, _P, _Q, _R, _S, _T;
      if (powder) powder.mesh.count = 0;
      const present = /* @__PURE__ */ new Set(), incoming = /* @__PURE__ */ new Map();
      for (const f of (combat == null ? void 0 : combat.values()) || []) {
        if ((_b = (_a = f.charge) == null ? void 0 : _a.salvo) == null ? void 0 : _b.length) incoming.set(f.charge.targetId, f);
        if ((_c = f.gunfire) == null ? void 0 : _c.canisterHit) incoming.set(f.gunfire.targetId, f);
      }
      let dirty = false;
      moving = false;
      for (const u of st.units) {
        if (u.category !== "cavalry" || u.constructionTurns) continue;
        const motion = motions.get(u.id), p = motion ? B.pose(motion, st.width, time) : B.point(u.cell, st.width);
        if ((_e = st.cells[(_d = p.cell) != null ? _d : u.cell]) == null ? void 0 : _e.sea) continue;
        const profile = visualProfile(u, st);
        if (!types[profile == null ? void 0 : profile.library] || !((_f = profile.motions) == null ? void 0 : _f.ready) || profile.motions.ready.includes("小安")) continue;
        const lib = libraries.get(profile.library);
        if (!lib) battlefield.requestLibrary(profile.library);
        const key = u.owner + "/" + profile.motions.ready + "/" + !!u.commanderId;
        present.add(u.id);
        let g = models.get(u.id);
        if (g && g.userData.key !== key) {
          discard(g);
          g = null;
        }
        if (!g) {
          g = formation(T, profile, u.owner.split(".").at(-1), key, !!u.commanderId);
          scene.add(g);
          models.set(u.id, g);
          dirty = true;
          g.rotation.y = ((_g = facings.get(u.id)) != null ? _g : u.facing === 0 ? -1 : 1) < 0 ? Math.PI + 0.06 : 0.06;
        }
        const position = { x: p.x, z: p.y, scale: 1 };
        const cell = (_h = p.cell) != null ? _h : u.cell;
        const court = berth(st, p, motion, slots, position, "horse", u);
        const facing = ((_i = facings.get(u.id)) != null ? _i : u.facing === 0 ? -1 : 1) < 0 ? Math.PI + 0.06 : 0.06;
        const rest = (_j = court == null ? void 0 : court.yaw) != null ? _j : court ? facing + delta(facing, court.angle - Math.PI / 2) * court.blend : 0;
        let { x, z, scale: size } = position;
        const d = g.userData, death = deaths == null ? void 0 : deaths.get(u.id);
        if (!death || position.pinned) d.pinned = !!position.pinned && !motion;
        const pinned = d.placed && !motion && (d.pinned || death && (court == null ? void 0 : court.blend) > 0);
        d.line = (court == null ? void 0 : court.line) ? court.blend : 0;
        if (court && !d.placed) g.rotation.y = rest;
        const current = combat == null ? void 0 : combat.get(u.id);
        if (death) (_k = d.lastStand) != null ? _k : d.lastStand = current != null ? current : d.fire;
        else d.lastStand = null;
        const fire = (_l = d.lastStand) != null ? _l : current;
        const at = death ? Math.min(time, death.started) : time;
        const fall = death ? sat((time - death.started) / death.duration) : 0;
        let yaw = g.rotation.y, speed = 0, turn = 0, ready = d.ready, ride = null, bank = 0;
        const count = d.slots.length, charge = fire == null ? void 0 : fire.charge;
        const entry = (court == null ? void 0 : court.streetFight) && !motion && !death && (!fire || fire.cityEntry);
        const pointRider = entry && entryPose(d, 0, court, fire, at);
        const gate = !motion && !(charge == null ? void 0 : charge.square) && (court == null ? void 0 : court.mounts);
        if (gate) {
          size = court.scale + (gate.size - court.scale) * court.show;
          position.aligned = court.show;
        }
        const clock = fire ? (at - fire.started) * fire.speed * 1e-3 : 0;
        const incomingFire = incoming.get(u.id);
        if (((_m = incomingFire == null ? void 0 : incomingFire.gunfire) == null ? void 0 : _m.canisterHit) && d.struck !== incomingFire) {
          d.rearOnly = !!charge || (court == null ? void 0 : court.blend) > 0.35;
          d.shockEnd = incomingFire.started + incomingFire.impact + (d.rearOnly ? 720 : 2070) / incomingFire.speed;
        }
        if (death || motion || time >= d.shockEnd || !incomingFire && fire && fire !== d.fire) d.shockEnd = 0;
        if (!death) d.struck = incomingFire != null ? incomingFire : d.shockEnd > time ? d.struck : null;
        const struck = d.struck, canister = !!((_n = struck == null ? void 0 : struck.gunfire) == null ? void 0 : _n.canisterHit) && !death;
        const sinceShot = canister ? (time - struck.started - struck.impact) * struck.speed * 1e-3 : ((_o = struck == null ? void 0 : struck.charge) == null ? void 0 : _o.salvo) ? (time - struck.started) * struck.speed * 1e-3 - struck.charge.salvo[0] : -1;
        const merge = (charge == null ? void 0 : charge.square) && ((_q = (_p = charge.flank) == null ? void 0 : _p.home) != null ? _q : charge.depart + (charge.breakthrough || charge.pursuit ? 1.72 : 1.34));
        const raid = (charge == null ? void 0 : charge.raid) && clock >= charge.mountAt;
        const ranks = (charge == null ? void 0 : charge.square) && (charge.lethal || clock < merge) ? 2 : 1;
        const total = count * ranks;
        while (g.children.length < total) mount(T, g, g.children.length);
        while (g.children.length > total) {
          const horse = g.children.at(-1);
          g.remove(horse);
          discard(horse);
        }
        const previousColumn = d.column;
        const dt = Math.max(0, Math.min(80, time - ((_r = d.last) != null ? _r : time)));
        const selected = !pinned && ((_s = battlefield.motionSelection) == null ? void 0 : _s.id) === u.id && (!((court == null ? void 0 : court.blend) > 0.02) || court.inspected);
        if (d.presentAt != null && (!selected || motion || fire || death)) (_t = d.releaseAt) != null ? _t : d.releaseAt = time;
        if (selected && !motion && !fire && !death && !d.selected && !d.motion && d.ready < 0.9) {
          d.presentAt = time;
          d.releaseAt = void 0;
        }
        d.selected = selected;
        if (time - d.presentAt > 1080 || time - d.releaseAt > 150) d.presentAt = void 0;
        const presenting = d.presentAt != null;
        if (entry) {
          yaw = rest;
          d.column = 0;
          d.fire = fire;
          moving = true;
          ready = pointRider.ready;
        } else if ((fire == null ? void 0 : fire.aim) && ((_u = fire.segments) == null ? void 0 : _u.length)) {
          const aim = (_y = (_x = (_v = fire.charge) == null ? void 0 : _v.square) != null ? _x : (_w = fire.charge) == null ? void 0 : _w.workCenter) != null ? _y : fire.aim;
          if (d.fire !== fire) {
            d.fire = fire;
            d.before = yaw;
            d.fromReady = d.ready;
            d.attackColumn = d.column;
            const distance = Math.hypot(aim.x - x, aim.y - z);
            const gap = distance / size;
            d.distance = distance;
            d.homeScale = size;
            d.ridingSize = d.size + (GloryGarrison.rider - d.size) * ((_z = position.aligned) != null ? _z : 0);
            d.reach = d.slots.map(([offset]) => Math.max(0.35, Math.min(
              1.12,
              (gap * 0.73 - offset - d.size * 145) / (d.size * 104)
            )));
            battlefield.unitMotions.set(u.id, { action: "ready", playing: false });
            if (d.kind === "guards_cavalry" && !fire.throwing) {
              const key2 = "guards cavalry " + (d.cues - 1) + (fire.aim.x < x ? " left" : " right");
              d.shots = effects.data.timelines[key2].map((e) => Number(e.at));
            }
          }
          d.column = d.attackColumn * (1 - step(clock / 0.48));
          const target = -Math.atan2(aim.y - z, aim.x - x);
          yaw = d.before + delta(d.before, target) * step(clock / (fire.charge ? 0.29 : 0.345));
          if (charge == null ? void 0 : charge.setback) {
            const room = charge.setback * envelope(clock, 0, 0.54, charge.rally, charge.rally + 0.75);
            x -= Math.cos(target) * room;
            z += Math.sin(target) * room;
          }
          if (fire.charge && (!charge.raid || raid)) {
            ride = g.children.map((_, i) => sortie(d, fire.charge, clock, i));
            if (charge.shooters) dressRear(d, charge, ride, clock);
            if (charge.square) GloryChargeLoss.apply(d, charge, clock, ride);
            let a = 0, b = 0;
            for (let i = 0; i < count; i++) {
              a += (ride[i].along - d.slots[i][0] * (1 - d.line) * size) / count;
              b += (ride[i].across - d.slots[i][1] * (1 - 0.125 * d.line) * size) / count;
            }
            x += Math.cos(yaw) * a + Math.sin(yaw) * b;
            z += Math.cos(yaw) * b - Math.sin(yaw) * a;
            const close = fire.charge.square;
            if (close) {
              const leaving = charge.flank ? clock > charge.flank.end : (charge.breakthrough || charge.pursuit) && clock > charge.depart;
              const weight = leaving ? ride[0].muster : GloryInfantry.defense(fire, at).weight;
              size += (close.scale - size) * weight;
            }
            for (const r of ride) {
              r.along = (r.along - a) / size;
              r.across = (r.across - b) / size;
            }
          }
          ready = combatPose(d, fire, at, 0).ready;
          moving = true;
        } else if ((motion == null ? void 0 : motion.path.length) > 1) {
          if (d.motion !== motion) {
            d.motion = motion;
            d.startYaw = yaw;
            d.moveReady = d.ready;
          }
          yaw = GloryBatteries.course(motion, st.width, time, d.startYaw);
          if (court && cell === motion.path.at(-1)) yaw += delta(yaw, rest) * court.blend;
          const t = Math.max(0, (time - motion.started) / motion.stepMs), n = motion.path.length - 1;
          d.column = step(t / 0.46);
          speed = envelope(t, 0.025, 0.26, n - 0.17, n);
          if (d.placed) {
            turn = delta(g.rotation.y, yaw);
            bank = (d.bank || 0) + (-0.12 * Math.tanh(turn * 75 / Math.max(1, dt)) * speed - (d.bank || 0)) * step(dt / 60);
            bank *= speed;
          }
          ready = d.moveReady * (1 - 0.47 * speed);
          moving = true;
        } else {
          if (d.motion && ((_A = battlefield.motionSelection) == null ? void 0 : _A.id) === u.id && d.moveReady > 0.96) {
            battlefield.unitMotions.set(u.id, { action: "attack", playing: false });
          }
          if (lib && battlefield.unitMotions.has(u.id))
            battlefield.motionPose(u, profile, lib, (_B = facings.get(u.id)) != null ? _B : 1, time, false);
          if (d.motion || d.fire) d.arrived = time;
          if (d.column > 0) {
            (_C = d.arrived) != null ? _C : d.arrived = time;
            d.column = Math.min(d.column, 1 - step((time - d.arrived - 60) / 330));
            if (d.column > 0) moving = true;
          }
          if (position.front && !death) {
            const f = position.front, from = (_D = f.from) != null ? _D : facing;
            yaw = from + delta(from, f.yaw) * f.weight;
            turn = delta(g.rotation.y, yaw);
          } else if (court && !death) {
            const turn2 = delta(yaw, rest);
            yaw = Math.abs(turn2) < 1e-3 ? rest : yaw + turn2 * Math.min(1, dt / 85);
            if (yaw !== rest) moving = true;
          }
          const target = selected ? 1 : 0;
          const name = selected ? profile.motions.ready : profile.motions.undoready;
          const duration = (((_E = lib == null ? void 0 : lib.byName.get(name)) == null ? void 0 : _E.duration) || (selected ? 24 : 11)) * 1e3 / ((lib == null ? void 0 : lib.fps) || 24);
          const amount = dt / (selected ? Math.min(940, duration) : duration);
          ready += Math.sign(target - ready) * Math.min(Math.abs(target - ready), amount);
          if (ready !== target) moving = true;
        }
        const stepping = !pinned && (court == null ? void 0 : court.walk) > 0 && !motion && !fire && !death;
        if (stepping) {
          speed = Math.max(speed, 0.72 * court.walk);
          d.column = (_F = court.file) != null ? _F : court.walk * court.blend;
          turn = delta(g.rotation.y, yaw);
          moving = true;
        }
        const dressing = d.column !== previousColumn;
        if (dressing) speed = Math.max(speed, 0.47 * Math.sin(Math.PI * d.column));
        if (!motion) d.motion = null;
        if (!fire) d.fire = null;
        d.last = time;
        d.bank = bank;
        const street = ((court == null ? void 0 : court.streetFight) || !death && !fire) && ((_G = court == null ? void 0 : court.column) == null ? void 0 : _G.people.length) === count ? court.column : null;
        const weightOnStreet = (_H = street == null ? void 0 : street.weight) != null ? _H : 0;
        const modelWeight = street && !motion ? court.blend : weightOnStreet;
        const guard = pinned ? d.guard : entry || court && (court.blend > 0.7 || weightOnStreet > 0.5) && !motion && !death && !fire;
        const leader = !!(guard || charge);
        if (d.guard !== !!guard || d.leader !== leader) {
          d.leader = leader;
          const faction = guard && st.factions.find((f) => f.id === u.owner);
          if (!d.commander) mountedGuard(T, g.children[0], leader && "officer", faction, d.variant);
          mountedGuard(T, g.children[1], guard && "flag", faction, d.variant);
          d.guard = !!guard;
          d.wasActive = true;
        }
        const floor = court ? (x2, z2) => court.y * court.blend + height(x2, z2) * (1 - court.blend) : height;
        if (pinned) {
          x = g.position.x;
          z = g.position.z;
          size = g.scale.x;
          yaw = g.rotation.y;
        }
        const y = pinned ? g.position.y : floor(x, z);
        if (!death) d.shelter = pinned ? position.cover || 0 : 0;
        const cover = pinned && death ? d.shelter * (1 - step(fall / 0.24)) : motion || death || fire ? 0 : position.cover || 0;
        const drill = pinned || motion || fire || death || struck || cover || stepping ? null : training == null ? void 0 : training.pose(u.id);
        if (presenting || struck || drill != null) moving = true;
        if (d.placed && !entry && drill == null && !stepping && !dressing && !motion && !fire && !death && !presenting && !struck && !cover && !d.wasActive && d.aligned === position.aligned && d.streetWeight === weightOnStreet && d.ready === ready && g.position.x === x && g.position.y === y && g.position.z === z && yaw === g.rotation.y && size === g.scale.x) continue;
        d.aligned = position.aligned;
        d.streetWeight = weightOnStreet;
        d.wasActive = !!(motion || fire || death || struck || presenting || dressing || stepping || cover || drill != null);
        d.placed = true;
        d.ready = ready;
        g.position.set(x, y, z);
        g.rotation.y = yaw;
        g.scale.setScalar(size);
        const cos = Math.cos(yaw), sin = Math.sin(yaw);
        for (const [i, horse] of g.children.entries()) {
          const file = i % count, hd = horse.userData, r = ride == null ? void 0 : ride[i];
          const [sx, sz] = station(d, file, d.column);
          const lead = i === (count === 4 ? 1 : 0);
          const shot = sinceShot >= 0 && (canister ? lead && !d.rearOnly : i === count - 1);
          const relief = shot && !death ? canister ? step((sinceShot - 1.46) / 0.58) : step(((time - struck.started) * struck.speed * 1e-3 - struck.charge.depart - 0.18) / 0.71) : 0;
          const down = shot && !relief;
          const loss = (_I = r == null ? void 0 : r.loss) != null ? _I : down ? casualty(
            { kind: "shot", dx: -Math.cos(yaw), dz: Math.sin(yaw), seed: 0.37 },
            sat(sinceShot / 0.76),
            yaw,
            i,
            d.slots
          ) : death ? casualty(death, fall, yaw + ((r == null ? void 0 : r.yaw) || 0), i, d.slots) : null;
          if (down) loss.lane = -0.88 * loss.side;
          if (i >= count || loss || d.fall || shot || hd.cover < 1) {
            const opacity = (r == null ? void 0 : r.loss) ? GloryInfantry.residue(fire, at) : down ? 1 - step((sinceShot - (canister ? 0.98 : 1.22)) / 0.48) : loss ? 1 - step((loss.t - 0.82) / 0.18) : shot ? relief : 1;
            support(horse, (i >= count ? (_J = r == null ? void 0 : r.opacity) != null ? _J : 0 : 1) * opacity);
            if (!horse.visible) continue;
          }
          const pose = entry ? i ? entryPose(d, i, court, fire, at) : pointRider : i >= count && !(charge == null ? void 0 : charge.guard) && !(charge == null ? void 0 : charge.flank) ? { ready: 1, rear: 0, reload: 0, strike: 0 } : (fire == null ? void 0 : fire.aim) && ((_K = fire.segments) == null ? void 0 : _K.length) ? combatPose(d, fire, at, i) : drill != null ? drillPose(d, i, drill, ready) : { ready: step(ready), strike: 0, rear: 0, reload: 0, ...presenting ? salutePose(d, i, time) : {} };
          if (!entry && presenting && pose.runningAttack && !pose.sabre) {
            const gesture = salutePose(d, i, time);
            pose.rear = gesture.rear;
            pose.salute = gesture.salute;
          }
          if (charge) {
            if (r == null ? void 0 : r.recoil) pose.rear += r.recoil;
            if (!i && charge.chase) pose.chase = clock - charge.impact - charge.chase.hit;
            if (!i && !loss) {
              const signal = charge.contact - charge.lead, home = charge.rally;
              pose.signal = Math.max(
                envelope(clock, signal - 0.29, signal - 0.04, signal + 0.14, signal + 0.55),
                envelope(clock, home - 0.23, home + 0.05, home + 0.19, home + 0.62)
              );
            }
          }
          if (canister && sinceShot >= 0 && !loss && !shot && !pose.dismount) {
            const startle = envelope(sinceShot - (lead ? 0 : 0.036 * (i + 1)), 0, 0.115, 0.16, 0.49);
            pose.rear = Math.max(pose.rear || 0, (lead ? 0.78 : 0.25) * startle);
            pose.duck = Math.max(pose.duck || 0, 0.37 * startle);
          }
          if (cover) {
            pose.duck = step((cover - 0.05 * (i % 3)) / (1 - 0.05 * (i % 3)));
            pose.brace = 0.56 * pose.duck;
          }
          let dx = (_L = r == null ? void 0 : r.along) != null ? _L : sx, dz = (_M = r == null ? void 0 : r.across) != null ? _M : sz, heading = (_N = r == null ? void 0 : r.yaw) != null ? _N : 0;
          let pace = (_O = r == null ? void 0 : r.speed) != null ? _O : speed, length = d.size;
          if ((fire == null ? void 0 : fire.throwing) && !raid) {
            const dress = envelope(clock, 0, 0.34, 4.14, 4.5);
            dz *= 1 - 0.215 * dress;
            pace = 0.24 * Math.sin(Math.PI * dress);
          }
          if (relief > 0 && relief < 1) {
            dx -= 13 * (1 - relief);
            pace = Math.sin(Math.PI * relief) * 0.51;
          }
          const mark = !pinned && (street == null ? void 0 : street.people[i]);
          if (mark) {
            const a = mark.x - x, b = mark.z - z, w = street.placement;
            dx += ((a * cos - b * sin) / size - dx) * w;
            dz += ((a * sin + b * cos) / size - dz) * w;
            heading += delta(heading + yaw, mark.yaw) * w;
            pace += (mark.walk - pace) * w;
            if (street.fieldScale != null) length = (0.0224 * mark.scale * modelWeight + length * street.fieldScale * (1 - modelWeight)) / size;
            else if (mark.scale) length += (0.0224 * mark.scale / size - length) * modelWeight;
          }
          let tall;
          if (gate) {
            const street2 = gate.scales[i] * (1 - court.show), field = GloryGarrison.rider * gate.size * court.show;
            length = (0.0224 * street2 + field) / size;
            tall = (0.0253 * street2 + field) / size;
          } else if (position.aligned) length += (GloryGarrison.rider - length) * position.aligned;
          if ((court == null ? void 0 : court.streetFight) && mark) {
            length = mark.width / size;
            tall = mark.height / size;
          }
          if (r == null ? void 0 : r.loss) length *= charge.square.scale / size;
          if (pinned) {
            dx = horse.position.x;
            dz = horse.position.z;
            pace = 0;
            length = horse.scale.x;
          }
          const along = dx + ((_Q = (_P = pose.attack) == null ? void 0 : _P.surge) != null ? _Q : 0) * d.size;
          const hx = x + size * (cos * along + sin * dz), hz = z + size * (cos * dz - sin * along);
          const ground = floor(hx, hz);
          let lift = (r == null ? void 0 : r.loss) ? (ground - y) / size : Math.max(-4, Math.min(4, (ground - y) / size));
          if (mark) lift += ((mark.y - y) / size - lift) * street.placement;
          if (!pinned) {
            horse.position.set(dx, lift, dz);
            horse.rotation.set((_R = r == null ? void 0 : r.bank) != null ? _R : bank, heading, 0, "YXZ");
            horse.scale.set(length, tall != null ? tall : length * (1 + (0.0253 / 0.0224 - 1) * modelWeight), length);
          }
          const path = mark && weightOnStreet === 1 && hd.streetTravel != null ? Math.abs(mark.travel - hd.streetTravel) : hd.x != null && (r && hd.riding === fire || relief > 0 || dressing || motion || stepping || mark) ? Math.hypot(hx - hd.x, hz - hd.z) : 0;
          hd.streetTravel = mark == null ? void 0 : mark.travel;
          hd.riding = r ? fire : null;
          hd.x = hx;
          hd.z = hz;
          const stride = ride ? 0.41 + 0.59 * step(pace / 0.91) : 1;
          hd.phase += tau * path / (size * length * GloryHorse.stride * stride);
          if (guard) (_S = hd.flutter) == null ? void 0 : _S.call(hd, at * 1e-3, pace);
          if (loss) {
            const cx = Math.cos(yaw + horse.rotation.y), cz = Math.sin(yaw + horse.rotation.y);
            const unit = size * length;
            loss.floor = pinned ? () => 0 : (u2, v) => Math.max(-18, Math.min(
              18,
              (floor(hx + unit * (u2 * cx + v * cz), hz + unit * (v * cx - u2 * cz)) - ground) / unit
            ));
          }
          if (pose.dismount) pose.dismount.floor = (u2, v) => (floor(hx + size * length * (u2 * cos + v * sin), hz + size * length * (v * cos - u2 * sin)) - y - lift * size) / (size * length);
          if ((_T = pose.dismount) == null ? void 0 : _T.cover) {
            const q = fire.aim, unit = size * length;
            pose.dismount.goal = [
              ((q.x - hx) * cos - (q.y - hz) * sin) / unit,
              (height(q.x, q.y) + 4 - y - lift * size) / unit,
              ((q.x - hx) * sin + (q.y - hz) * cos) / unit
            ];
          }
          if (pose.toss) {
            const aim = fire.aim;
            pose.toss.goal = new T.Vector3(aim.x, height(aim.x, aim.y) + 4, aim.y);
          }
          if (entry && !(court.rush && court.entryPass)) pace *= d.kind === "heavy_cavalry" ? 0.54 : 0.62;
          GloryHorse.pose(horse, { ...pose, sortie: !!charge || entry, phase: hd.phase, speed: pace, fall: 0, loss, time: at * 1e-3 });
          if (entry && fire && !i) {
            if (!powder) {
              powder = GloryLoss.haze(T, scene, 6);
              powder.mesh.count = 0;
              powder.mesh.name = "mounted-entry-powder";
            }
            entrySmoke(powder, fire, hd.rider, at);
          }
        }
        d.fall = fall;
        g.visible = fall < 1;
        moving = moving || !!death;
        dirty = true;
      }
      for (const [id, g] of models) if (!present.has(id)) {
        discard(g);
        models.delete(id);
        dirty = true;
      }
      if (powder) {
        const mesh = powder.mesh;
        mesh.visible = mesh.count > 0;
        if (mesh.visible) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      }
      return dirty;
    }
    return { models, sync, clearance, banks, get moving() {
      return moving;
    } };
  }
  return { create, combatPose, plan, sortie, salutePose };
})();
;
"use strict";
window.GloryDismount = /* @__PURE__ */ (() => {
  const sat = (x) => Math.max(0, Math.min(1, x));
  const ease = (a, b, x) => {
    const f = sat((x - a) / (b - a));
    return f * f * (3 - 2 * f);
  };
  const mix = (a, b, t) => a + (b - a) * t;
  const blend = (a, b, t) => a.map((v, j) => mix(v, b[j], t));
  function pose(d, fire, time, i) {
    var _a, _b, _c;
    const clock = (time - fire.started) * fire.speed * 1e-3, impact = (_b = (_a = fire.charge) == null ? void 0 : _a.burst) != null ? _b : fire.impact * fire.speed * 1e-3;
    const ready = mix(d.fromReady || 0, 1, ease(0, 0.39, clock)) * (1 - ease(0.91, 1.29, clock - impact));
    const posted = { ready, brace: 0, strike: 0, rear: 0, reload: 0 };
    const file = i - Math.max(1, d.slots.length - 2);
    if (file < 0 || file > 1) return posted;
    const side = Math.sign(d.slots[i][1]) || 1;
    const flight = 0.86 - 0.1 * file, elapsed = clock - impact + flight;
    const cover = ((_c = fire.guardCover) == null ? void 0 : _c.index) === i;
    let t = Math.min(clock - 0.085 * file, (impact + 1.28 + 0.04 * file - clock) * 1.42);
    if (cover) t += 0.36 * ease(0.92, 1.43, t);
    if (t <= 0) return posted;
    const vault = ease(0.2, 0.42, t) * (1 - ease(0.55, 0.82, t));
    const landing = ease(0.68, 0.91, t) * (1 - ease(0.91, 1.05, t));
    const rig = new Landing(t, side, elapsed, vault, landing);
    const duck = 0.41 * vault + 0.23 * landing + 0.074 * rig.walk;
    if (cover) {
      const dt = clock - fire.guardCover.at;
      rig.cover = true;
      rig.sling *= 1 - ease(0.84, 1.49, t);
      const strike = dt < 0 ? 0.5 * ease(-0.58, 0, dt) : 0.5 + 0.5 * sat(dt / 0.32);
      return { ...posted, duck, strike, dismount: rig };
    }
    return { ...posted, duck, toss: { elapsed, flight }, dismount: rig };
  }
  class Landing {
    constructor(t, side, elapsed, vault, landing) {
      this.t = t;
      this.side = side;
      this.elapsed = elapsed;
      this.vault = vault;
      this.landing = landing;
      this.sling = ease(0.014, 0.29, t);
      this.walk = ease(0.94, 1.1, t) * (1 - ease(1.61, 1.8, t));
      this.clear = ease(0.47, 0.82, t);
      this.off = ease(0.16, 0.36, t);
    }
    seat(rider) {
      const { t, side, vault, landing } = this;
      const seat = rider.position;
      const cross = ease(0.3, 0.77, t), drop = ease(0.65, 0.925, t);
      const travel = sat((t - 0.93) / 0.88), beat = this.beat = 4 * travel;
      const weave = this.walk * Math.sin(Math.PI * beat);
      const x = mix(seat.x, -4, cross) + 180 * travel;
      const z = mix(seat.z, side * 56, cross) + weave * 2.1;
      const ground = this.floor(x, z);
      const pelvis = ground + 78 + 3.4 * weave * weave - 12 * landing;
      const y = mix(seat.y + 18 * vault, pelvis, drop);
      this.saddle = [seat.x, seat.y, seat.z];
      this.offset = [x, y, z];
      seat.set(x, y, z);
      rider.rotation.z *= 1 - this.off;
    }
    leg(s, hip, knee, ankle) {
      const { t, side, beat, offset: o } = this;
      const near = s === side;
      const inIron = [2.71, 91.6, 35.2 * s];
      const toe = near ? ease(0.65, 0.9, t) : ease(0.55, 0.89, t);
      let point = inIron;
      if (!near) {
        const arc = ease(0.21, 0.516, t);
        point = blend(inIron, [-77, 181, 10 * side], arc);
        point[2] -= side * 34 * Math.sin(Math.PI * arc);
        point = blend(point, [-57, 159, 63 * side], ease(0.516, 0.646, t));
      }
      const half = near ? 1 : 0;
      const u = sat(beat - half), v = sat(beat - half - 2);
      const footX = -4 + (near ? 22.5 : -22.5) + 90 * (ease(0, 1, u) + ease(0, 1, v));
      const footZ = side * 56 + s * 11;
      const footY = this.floor(footX, footZ) + 8 + 15 * (Math.sin(Math.PI * u) + Math.sin(Math.PI * v));
      point = blend(point, [footX, footY, footZ], toe);
      const weight = ease(0.19, 0.33, t);
      if (!weight) return;
      const [x, y, z] = point.map((v2, j) => v2 - o[j] - hip[j]);
      const len = Math.hypot(x, y, z) || 1;
      const reach = Math.min(87, len);
      const ux = x / len, uy = y / len, uz = z / len;
      const away = s * (1 - this.clear) * 0.8;
      const dot = ux + uz * away, ax = 1 - dot * ux, ay = -dot * uy, az = away - dot * uz;
      const bend = Math.sqrt(Math.max(0, 43.55 ** 2 - reach ** 2 * 0.25)) / (Math.hypot(ax, ay, az) || 1);
      for (let j = 0; j < 3; j++) {
        const end = hip[j] + (point[j] - o[j] - hip[j]) * reach / len;
        ankle[j] = mix(ankle[j], end, weight);
        knee[j] = mix(knee[j], (hip[j] + end) * 0.5 + [ax, ay, az][j] * bend, weight);
      }
    }
    strap(s, stirrup, between, place) {
      const drift = this.offset.map((v, j) => this.saddle[j] - v);
      const loose = [17.3, -60.1, 36.6 * s].map((v, j) => v + drift[j]);
      const anchor = [10, -2, 29 * s].map((v, j) => v + drift[j]);
      const end = blend(stirrup, loose, this.off);
      between("stirrup", end, anchor, 1, s);
      const base = [end[0] - 11.1, end[1] - 10.7, end[2]];
      place("iron", base, [1, 0, 0], [0, 1, 0], [0, 0, 1], 2.48, s);
    }
    reins(grip) {
      grip.x = mix(grip.x, 37, this.off);
      grip.y = mix(grip.y, 168, this.off);
      grip.z = mix(grip.z, 0, this.off);
    }
    left(held) {
      const stride = Math.cos(this.beat * Math.PI) * this.walk;
      const brace = this.cover ? 0 : ease(-0.43, -0.16, this.elapsed) * (1 - ease(-0.16, 0.18, this.elapsed));
      const outside = this.side > 0;
      const planted = outside ? [25, 18, -32] : [23, 27, -18];
      const free = [20 + 23 * stride + 39 * brace, 12 + 8 * this.walk + 34 * brace, -24 - 5 * stride];
      const supporting = this.cover ? ease(1.09, 1.63, this.t) : 0;
      return blend(held, blend(planted, free, ease(0.54, 0.89, this.t)), this.off * (1 - supporting));
    }
    right(held) {
      if (this.cover) return held;
      const stride = Math.cos(this.beat * Math.PI) * this.walk;
      const carry = [19 - 23 * stride, 11 + 6 * this.walk, 25 + 4 * stride];
      const take = ease(-0.72, -0.51, this.elapsed) * (1 - ease(0.21, 0.58, this.elapsed));
      return blend(held, blend([18, 20, 30], carry, ease(0.59, 0.89, this.t)), this.off * (1 - take));
    }
  }
  return { pose };
})();
;
"use strict";
window.GloryChargeLoss = /* @__PURE__ */ (() => {
  const clamp = (t) => Math.max(0, Math.min(1, t));
  function smooth(t) {
    t = clamp(t);
    return t * t * (3 - 2 * t);
  }
  function apply(d, charge, clock, ride) {
    const { square, flank, impact } = charge;
    if (!flank || ride.length !== 2 * d.slots.length) return;
    const t = clock - impact - (charge.corner ? 0.69 : 1.02);
    if (t < -1.54) return;
    const r = ride.at(-1), P = square.pitch;
    const w = smooth((t + 1.54) / 1.49), stop = 0.43, u = clamp(t / stop);
    const side = 1;
    const remaining = Math.max(0, -t) + stop * 0.5 * (1 - u) ** 2;
    const runout = remaining * Math.min(P * 4.1, (d.distance - square.radius) * 0.53);
    const target = d.distance - square.radius * (charge.corner ? Math.SQRT2 : 1) - P * (charge.corner ? 1.84 : 2.08);
    r.along += (target - runout - r.along) * w;
    r.across += (-P * 0.33 - runout * 0.22 - r.across) * w;
    r.yaw += (-side * (0.217 + 0.08 * smooth(u)) - r.yaw) * w;
    r.speed += (0.79 * (1 - u) - r.speed) * w;
    r.bank *= 1 - w;
    r.recoil = 0;
    if (t < 0) return;
    r.opacity = 1;
    r.loss = { kind: "shot", dx: -1, dz: 0, lane: -side * 0.2, side, seed: 0.56, t: clamp(t / 1.07) };
  }
  return { apply };
})();
