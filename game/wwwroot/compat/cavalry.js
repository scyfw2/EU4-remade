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
    const horse = GloryHorse.build(T, { kind: d.kind, variant: d.variant, country: countries[d.variant], officer: d.commander && i === 0 });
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
    group.userData = { key, kind, slots, size, cues, variant, commander, ready: 0, column: 0, line: 0 };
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
  function combatPose(d, fire, time, i) {
    var _a, _b, _c;
    const guard = d.kind === "guards_cavalry", heavy = d.kind === "heavy_cavalry";
    const t = (time - fire.started - fire.delay) * fire.speed * 1e-3;
    const a = fire.segments[0], b = fire.segments.at(-1);
    const first = a.end * 1e-3 * fire.speed, finish = b.start * 1e-3 * fire.speed, end = b.end * 1e-3 * fire.speed;
    const cue = Math.min(i, d.cues - 1);
    const contact = guard ? d.shots[cue] : (heavy ? 16 + 2 * cue : 14 + 3 * cue) / 24;
    if (guard && ((_a = fire.charge) == null ? void 0 : _a.volleyEnd) != null) {
      const charge = fire.charge, clock = t + fire.delay * fire.speed * 1e-3;
      const n = d.slots.length, file = i % n, rank = Math.floor(i / n);
      const dt2 = t - contact;
      const strike2 = dt2 < 0 ? 0.5 * sat(1 + dt2 / 0.54) : 0.5 + 0.5 * sat(dt2 / 0.235);
      const kick2 = step(dt2 / 0.051) * (1 - step((dt2 - 0.051) / 0.162));
      const home = charge.depart + (charge.breakthrough ? 1.64 : 1.28);
      const late = 0.033 * file;
      const exchange = Math.min(clock - charge.volleyEnd - late, (home + 1.09 - clock - late) * 1.19);
      const sling = step((exchange - 0.095) / 0.315);
      const reach2 = step((exchange - 0.409) / 0.285);
      const draw = step((exchange - 0.69) / 0.39);
      const cut = clock - charge.impact - 0.04 * file - 0.076 * rank;
      const blade = cut < 0 ? 0.5 * sat(1 + cut / 0.62) : 0.5 + 0.5 * sat(cut / 0.47);
      const brace2 = envelope(clock - charge.contact + charge.lead, 0, 0.1, 0.137, 0.252);
      const ready2 = (d.fromReady + (1 - d.fromReady) * step(clock / 0.255)) * (1 - step((clock - home - 0.87) / 0.38));
      return {
        runningAttack: true,
        ready: ready2,
        rear: 0,
        strike: rank ? 0 : strike2,
        brace: brace2,
        reload: 0,
        sabre: { sling, reach: reach2, draw, strike: blade },
        attack: { guard, brace: brace2, kick: rank ? 0 : kick2 }
      };
    }
    const dt = t - contact, lead = guard ? 0.45 : heavy ? 0.61 : 0.56;
    const strike = dt < 0 ? 0.5 * sat(1 + dt / lead) : 0.5 + 0.5 * sat(dt / Math.min(0.51, Math.max(0.115, first - contact)));
    const ready = (d.fromReady + (1 - d.fromReady) * step((time - fire.started) * fire.speed / 210)) * (1 - step((t - finish) / Math.max(0.01, end - finish)));
    const beat = dt + (guard ? 0.36 : 0);
    const brace = step((beat + 0.576) / 0.123) * (1 - step((beat + 0.453) / 0.156));
    const rear = step((beat + 0.475) / 0.211) * (1 - step((beat + 0.272) / 0.181));
    const reach = fire.charge ? 0 : fire.braced ? guard ? 9 : 18 : guard ? 22 : Math.min(98, (heavy ? 99 : 85) * ((_c = (_b = d.reach) == null ? void 0 : _b[i]) != null ? _c : 1));
    const thrust = step((beat + 0.242) / 0.32);
    const check = step((beat + 0.126) / 0.115) * (1 - step((beat + 0.011) / 0.17));
    const recover = step((beat - (guard ? 0.57 : 0.14)) / (guard ? 0.46 : 0.6));
    const surge = reach * thrust * (1 - recover);
    const kick = guard ? step(dt / 0.046) * (1 - step((dt - 0.046) / 0.215)) : 0;
    if (fire.charge) {
      const time2 = t + fire.delay * fire.speed * 1e-3;
      const runUp = fire.charge.contact - fire.charge.lead;
      const brace2 = envelope(time2 - runUp, 0, 0.1, 0.137, 0.252);
      const rideReady = step((time2 - runUp) / 0.24) * (1 - step((time2 - fire.charge.depart - 1.21) / 0.44));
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
  function plan(plans, combat, cavalry, speed, st, destroyed) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l;
    const p = plans.find((p2) => p2.id === combat.attacker);
    const g = cavalry == null ? void 0 : cavalry.models.get(p == null ? void 0 : p.id);
    if (!g || !p || ((_a = st.cells[p.unit.cell]) == null ? void 0 : _a.sea) || ((_b = st.cells[p.target.cell]) == null ? void 0 : _b.sea) || !types[p.profile.library] || ((_c = p.target.profile) == null ? void 0 : _c.includes(".armored_car.")) || p.target.layer === "air") return;
    const from = B.point(p.unit.cell, st.width), to = B.point(p.target.cell, st.width);
    const range = Math.hypot(from.x - to.x, from.y - to.y);
    if (range < 60 || range > 65) return;
    const guard = g.name === "guards_cavalry", heavy = g.name === "heavy_cavalry";
    const contactTime = (q) => q.profile.library === "army_lightcavalry" ? 14 / 24 : q.profile.library === "army_heavycavalry" ? 16 / 24 : q.firstShot * speed * 1e-3;
    const foot = (_e = (_d = window.Glory3D) == null ? void 0 : _d.scene) == null ? void 0 : _e.infantry.models.get(p.target.id);
    const line = foot && foot.userData.kind < 5 ? GloryInfantry.frontage(foot.userData.slots.length) : null;
    const lead = (guard ? 1.25 : heavy ? 1.12 : 1.02) + (line ? 0.46 : 0);
    let volleyEnd, firstShot, salvo;
    if (guard) {
      const timeline = typeof effects === "undefined" ? null : effects == null ? void 0 : effects.data.timelines[p.timeline];
      firstShot = Number((_g = (_f = timeline == null ? void 0 : timeline[0]) == null ? void 0 : _f.at) != null ? _g : p.firstShot * speed * 1e-3);
      volleyEnd = Number((_i = (_h = timeline == null ? void 0 : timeline.at(-1)) == null ? void 0 : _h.at) != null ? _i : Math.max(firstShot, p.hitAt * speed * 1e-3 - 0.2));
      if (((_j = p.damage) != null ? _j : combat.damage) > 0)
        salvo = ((timeline == null ? void 0 : timeline.length) ? timeline : [{ at: firstShot }]).map((e) => Number(e.at) + 0.104);
    }
    const contact = Math.max(lead + (guard ? volleyEnd + 1.09 : 0), ...plans.map(contactTime));
    for (const q of plans) {
      if (guard && q === p) {
        q.delay = 0;
        q.hitAt = (contact + 0.055) * 1e3 / speed;
      } else q.delay = (contact - contactTime(q)) * 1e3 / speed;
    }
    const impact = Math.max(...plans.map((q) => q.delay + q.hitAt)) * speed * 1e-3;
    const lethal = destroyed.has(p.id);
    const breakthrough = !!line && !lethal && destroyed.has(p.target.id);
    const depart = breakthrough ? impact + 1.12 : guard ? impact + 0.32 : Math.max(impact - 0.054, contact + 0.26);
    const defenders = ((_k = cavalry.models.get(p.target.id)) == null ? void 0 : _k.userData.cues) || 0;
    const square = line ? {
      x: foot.position.x,
      y: foot.position.z,
      radius: line.radius * foot.scale.x,
      pitch: line.scale * foot.scale.x * 44,
      scale: line.scale * foot.scale.x / (2.6 * g.userData.size)
    } : null;
    const source = (_l = p.origin) != null ? _l : { x: g.position.x, y: g.position.z };
    const end = lethal ? impact + 1.9 : depart + (breakthrough ? 2.29 : 1.94) + (guard ? 0.68 : 0);
    p.charge = { source, square, targetId: p.target.id, contact, lead, depart, impact, lethal, guard, firstShot, volleyEnd, salvo, defenders, breakthrough, duration: end * 1e3 / speed };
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
    const ramp = 0.23, push = 0.19, brake = 0.16;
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
  function sortie(d, charge, t, i) {
    const { contact, lead, depart, guard, lethal, square, breakthrough } = charge;
    const files = d.slots.length, file = i % files, rank = Math.floor(i / files);
    const [, z] = d.slots[file], side = Math.sign(z) || 1;
    const time = t - (contact - lead);
    const start = contact - lead + 0.16 + file * 0.028;
    const arrive = (guard && charge.impact != null ? charge.impact : contact) + 0.06 + file * 0.045;
    const out = leg(t, start, arrive);
    const back = lethal ? -1 : t - depart - file * 0.04 - rank * 0.017;
    const wheel = step(back / 0.44), home = leg(back, 0.38, breakthrough ? 1.65 : 1.26);
    const dress = step((back - (breakthrough ? 1.6 : 1.21)) / 0.45);
    const ride = out * (1 - home);
    const form = guard ? step(t / Math.max(0.01, charge.firstShot * 0.86)) : step((time - 0.08) / 0.52);
    const muster = square || guard ? form * (1 - step((back - (breakthrough ? 1.2 : 0.82)) / 0.78)) : 0;
    const lane = square ? z / 15 * square.pitch : z * (charge.defenders ? 1.16 : 1.04);
    const column = (d.attackColumn || 0) * (1 - (guard ? form : step(time / 0.48)));
    const [hx, hz] = station(d, file, column);
    const rankGap = square ? square.pitch * 2.58 : 0;
    const depth = square ? d.distance - square.radius - 1.52 * square.pitch : Math.max(d.distance - 29, Math.min(d.distance - 24, d.distance * (guard ? 0.58 : 0.604)));
    const offset = files === 3 && z === 0 ? 1.36 : -Math.abs(z) * 0.082;
    const front = Math.max(2, depth + offset + (guard && !square ? 4 : 0));
    const end = depart - 0.035;
    const forward = breakthrough ? penetrate(
      t,
      start,
      charge.impact,
      end,
      station(d, file, d.attackColumn || 0)[0] * d.homeScale,
      front,
      d.distance + 0.82 * square.radius + offset
    ) * (1 - home) + hx * d.homeScale * home : hx * d.homeScale * (1 - ride) + front * ride;
    const spread = square ? muster * (1 - step((back - (breakthrough ? 1.1 : 0.71)) / 0.55)) : ride;
    const radius = square ? square.pitch * 0.6 : 8.8;
    const outside = Math.abs(z) > 13;
    const fan = outside ? (square ? 2.24 * square.pitch : 18) * envelope(back, -0.09, 0.19, 0.355, 0.86) : 0;
    const swivel = Math.sin(Math.PI * dress);
    const exit = breakthrough ? 1.6 : 1.21;
    const sweep = envelope(back, exit - 0.3, exit + 0.14, exit + 0.3, exit + 0.45);
    const wheelGap = radius * (1 - Math.cos(Math.PI * wheel)) * (1 - home) + fan;
    const bend = radius * 0.58 * Math.sin(2 * Math.PI * wheel);
    const along = forward - rank * rankGap + bend - (outside ? 12 : 2.6) * d.homeScale * swivel;
    const twist = lane - hz * d.homeScale;
    const across = hz * d.homeScale + twist * spread + side * (wheelGap + (outside ? 12 : 6) * sweep * d.homeScale);
    const steer = -Math.atan2(twist, Math.max(18, front - hx * d.homeScale));
    const yaw = -side * Math.PI * (wheel + dress) + steer * (Math.sin(Math.PI * out) + Math.sin(Math.PI * home));
    const drive = breakthrough ? envelope(t, start, start + 0.23, end - 0.16, end) : envelope(t, start, start + 0.17, arrive - 0.15, arrive);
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
  function create(T, scene, height, discard, berth) {
    const models = /* @__PURE__ */ new Map();
    let moving = false;
    function sync(st, motions, facings, time, combat, deaths, slots, training) {
      var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z, _A, _B, _C, _D, _E, _F, _G, _H;
      const present = /* @__PURE__ */ new Set(), incoming = /* @__PURE__ */ new Map();
      for (const f of (combat == null ? void 0 : combat.values()) || []) if ((_b = (_a = f.charge) == null ? void 0 : _a.salvo) == null ? void 0 : _b.length) incoming.set(f.charge.targetId, f);
      let dirty = false;
      moving = false;
      for (const u of st.units) {
        if (u.category !== "cavalry" || u.constructionTurns) continue;
        const motion = motions.get(u.id), p = motion ? B.pose(motion, st.width, time) : B.point(u.cell, st.width);
        if ((_d = st.cells[(_c = p.cell) != null ? _c : u.cell]) == null ? void 0 : _d.sea) continue;
        const profile = visualProfile(u, st);
        if (!types[profile == null ? void 0 : profile.library] || !((_e = profile.motions) == null ? void 0 : _e.ready) || profile.motions.ready.includes("小安")) continue;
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
          g.rotation.y = ((_f = facings.get(u.id)) != null ? _f : u.facing === 0 ? -1 : 1) < 0 ? Math.PI + 0.06 : 0.06;
        }
        const position = { x: p.x, z: p.y, scale: 1 };
        const cell = (_g = p.cell) != null ? _g : u.cell;
        const court = berth(st, p, motion, slots, position, "horse", u);
        const facing = ((_h = facings.get(u.id)) != null ? _h : u.facing === 0 ? -1 : 1) < 0 ? Math.PI + 0.06 : 0.06;
        const rest = (_i = court == null ? void 0 : court.yaw) != null ? _i : court ? facing + delta(facing, court.angle - Math.PI / 2) * court.blend : 0;
        let { x, z, scale: size } = position;
        const d = g.userData, death = deaths == null ? void 0 : deaths.get(u.id);
        d.line = (court == null ? void 0 : court.line) ? court.blend : 0;
        if (court && !d.placed) g.rotation.y = rest;
        const current = combat == null ? void 0 : combat.get(u.id);
        if (death) (_j = d.lastStand) != null ? _j : d.lastStand = current != null ? current : d.fire;
        else d.lastStand = null;
        const fire = (_k = d.lastStand) != null ? _k : current;
        const at = death ? Math.min(time, death.started) : time;
        const fall = death ? sat((time - death.started) / death.duration) : 0;
        let yaw = g.rotation.y, speed = 0, turn = 0, ready = d.ready, ride = null, bank = 0;
        const count = d.slots.length, charge = fire == null ? void 0 : fire.charge;
        const clock = fire ? (at - fire.started) * fire.speed * 1e-3 : 0;
        const incomingFire = incoming.get(u.id);
        if (!death) d.struck = incomingFire;
        const struck = d.struck;
        const sinceShot = struck ? (time - struck.started) * struck.speed * 1e-3 - struck.charge.salvo[0] : -1;
        const columns = (charge == null ? void 0 : charge.square) && (charge.lethal || clock < charge.depart + (charge.breakthrough ? 1.72 : 1.34)) ? 3 : 1;
        while (g.children.length < count * columns) mount(T, g, g.children.length);
        while (g.children.length > count * columns) {
          const horse = g.children.at(-1);
          g.remove(horse);
          discard(horse);
        }
        const previousColumn = d.column;
        const dt = Math.max(0, Math.min(80, time - ((_l = d.last) != null ? _l : time)));
        const selected = ((_m = battlefield.motionSelection) == null ? void 0 : _m.id) === u.id && !((court == null ? void 0 : court.blend) > 0.02);
        if (d.presentAt != null && (!selected || motion || fire || death)) (_n = d.releaseAt) != null ? _n : d.releaseAt = time;
        if (selected && !motion && !fire && !death && !d.selected && !d.motion && d.ready < 0.9) {
          d.presentAt = time;
          d.releaseAt = void 0;
        }
        d.selected = selected;
        if (time - d.presentAt > 1080 || time - d.releaseAt > 150) d.presentAt = void 0;
        const presenting = d.presentAt != null;
        if ((fire == null ? void 0 : fire.aim) && ((_o = fire.segments) == null ? void 0 : _o.length)) {
          const aim = (_q = (_p = fire.charge) == null ? void 0 : _p.square) != null ? _q : fire.aim;
          if (d.fire !== fire) {
            d.fire = fire;
            d.before = yaw;
            d.fromReady = d.ready;
            d.attackColumn = d.column;
            const distance = Math.hypot(aim.x - x, aim.y - z);
            const gap = distance / size;
            d.distance = distance;
            d.homeScale = size;
            d.reach = d.slots.map(([offset]) => Math.max(0.35, Math.min(
              1.12,
              (gap * 0.73 - offset - d.size * 145) / (d.size * 104)
            )));
            battlefield.unitMotions.set(u.id, { action: "ready", playing: false });
            if (d.kind === "guards_cavalry") {
              const key2 = "guards cavalry " + (d.cues - 1) + (fire.aim.x < x ? " left" : " right");
              d.shots = effects.data.timelines[key2].map((e) => Number(e.at));
            }
          }
          d.column = d.attackColumn * (1 - step(clock / 0.48));
          const target = -Math.atan2(aim.y - z, aim.x - x);
          yaw = d.before + delta(d.before, target) * step(clock / (fire.charge ? 0.29 : 0.345));
          if (fire.charge) {
            ride = g.children.map((_, i) => sortie(d, fire.charge, clock, i));
            let a = 0, b = 0;
            for (let i = 0; i < count; i++) {
              a += (ride[i].along - d.slots[i][0] * (1 - d.line) * size) / count;
              b += (ride[i].across - d.slots[i][1] * (1 - 0.125 * d.line) * size) / count;
            }
            x += Math.cos(yaw) * a + Math.sin(yaw) * b;
            z += Math.cos(yaw) * b - Math.sin(yaw) * a;
            const open = ride.reduce((s, r) => s + r.ride, 0) / ride.length;
            const close = fire.charge.square;
            const contactScale = close ? close.scale : charge.guard ? size * 0.68 : Math.min(1, size + 0.29);
            size += (contactScale - size) * (close || charge.guard ? ride[0].muster : open);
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
          if (d.motion && ((_r = battlefield.motionSelection) == null ? void 0 : _r.id) === u.id && d.moveReady > 0.96) {
            battlefield.unitMotions.set(u.id, { action: "attack", playing: false });
          }
          if (lib && battlefield.unitMotions.has(u.id))
            battlefield.motionPose(u, profile, lib, (_s = facings.get(u.id)) != null ? _s : 1, time, false);
          if (d.motion || d.fire) d.arrived = time;
          if (d.column > 0) {
            (_t = d.arrived) != null ? _t : d.arrived = time;
            d.column = Math.min(d.column, 1 - step((time - d.arrived - 60) / 330));
            if (d.column > 0) moving = true;
          }
          if (court && !death) {
            const turn2 = delta(yaw, rest);
            yaw = Math.abs(turn2) < 1e-3 ? rest : yaw + turn2 * Math.min(1, dt / 85);
            if (yaw !== rest) moving = true;
          }
          const target = selected ? 1 : 0;
          const name = selected ? profile.motions.ready : profile.motions.undoready;
          const duration = (((_u = lib == null ? void 0 : lib.byName.get(name)) == null ? void 0 : _u.duration) || (selected ? 24 : 11)) * 1e3 / ((lib == null ? void 0 : lib.fps) || 24);
          const amount = dt / (selected ? Math.min(940, duration) : duration);
          ready += Math.sign(target - ready) * Math.min(Math.abs(target - ready), amount);
          if (ready !== target) moving = true;
        }
        const stepping = (court == null ? void 0 : court.walk) > 0 && !motion && !fire && !death;
        if (stepping) {
          speed = Math.max(speed, 0.72 * court.walk);
          d.column = (_v = court.file) != null ? _v : court.walk * court.blend;
          turn = delta(g.rotation.y, yaw);
          moving = true;
        }
        const dressing = d.column !== previousColumn;
        if (dressing) speed = Math.max(speed, 0.47 * Math.sin(Math.PI * d.column));
        if (!motion) d.motion = null;
        if (!fire) d.fire = null;
        d.last = time;
        d.bank = bank;
        const street = !death && !fire && ((_w = court == null ? void 0 : court.column) == null ? void 0 : _w.people.length) === count ? court.column : null;
        const weightOnStreet = (_x = street == null ? void 0 : street.weight) != null ? _x : 0;
        const modelWeight = street && !motion ? court.blend : weightOnStreet;
        const guard = court && (court.blend > 0.7 || weightOnStreet > 0.5) && !motion && !death && !fire;
        if (d.guard !== !!guard) {
          const faction = guard && st.factions.find((f) => f.id === u.owner);
          if (!d.commander) mountedGuard(T, g.children[0], guard && "officer", faction, d.variant);
          mountedGuard(T, g.children[1], guard && "flag", faction, d.variant);
          d.guard = !!guard;
          d.wasActive = true;
        }
        const floor = court ? (x2, z2) => court.y * court.blend + height(x2, z2) * (1 - court.blend) : height;
        const y = floor(x, z);
        const cover = motion || death || fire ? 0 : position.cover || 0;
        const drill = motion || fire || death || struck || cover || stepping ? null : training == null ? void 0 : training.pose(u.id);
        if (presenting || struck || drill != null) moving = true;
        if (d.placed && drill == null && !stepping && !dressing && !motion && !fire && !death && !presenting && !struck && !cover && !d.wasActive && d.streetWeight === weightOnStreet && d.ready === ready && g.position.x === x && g.position.y === y && g.position.z === z && yaw === g.rotation.y && size === g.scale.x) continue;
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
          const shot = i === count - 1 && sinceShot >= 0;
          const relief = shot && !death ? step(((time - struck.started) * struck.speed * 1e-3 - struck.charge.depart - 0.18) / 0.71) : 0;
          const down = shot && !relief;
          const loss = down ? casualty(
            { kind: "shot", dx: -Math.cos(yaw), dz: Math.sin(yaw), seed: 0.37 },
            sat(sinceShot / 0.76),
            yaw,
            i,
            d.slots
          ) : death ? casualty(death, fall, yaw + ((r == null ? void 0 : r.yaw) || 0), i, d.slots) : null;
          if (down) loss.lane = -0.88 * loss.side;
          if (i >= count || loss || d.fall || shot || hd.cover < 1) {
            const opacity = down ? 1 - step((sinceShot - 1.22) / 0.48) : loss ? 1 - step((loss.t - 0.82) / 0.18) : shot ? relief : 1;
            support(horse, (i >= count ? (_y = r == null ? void 0 : r.opacity) != null ? _y : 0 : 1) * opacity);
            if (!horse.visible) continue;
          }
          const pose = i >= count && !(charge == null ? void 0 : charge.guard) ? { ready: 1, rear: 0, reload: 0, strike: 0 } : (fire == null ? void 0 : fire.aim) && ((_z = fire.segments) == null ? void 0 : _z.length) ? combatPose(d, fire, at, i) : drill != null ? drillPose(d, i, drill, ready) : { ready: step(ready), strike: 0, rear: 0, reload: 0, ...presenting ? salutePose(d, i, time) : {} };
          if (presenting && pose.runningAttack && !pose.sabre) {
            const gesture = salutePose(d, i, time);
            pose.rear = gesture.rear;
            pose.salute = gesture.salute;
          }
          if (cover) {
            pose.duck = step((cover - 0.05 * (i % 3)) / (1 - 0.05 * (i % 3)));
            pose.brace = 0.56 * pose.duck;
          }
          let dx = (_A = r == null ? void 0 : r.along) != null ? _A : sx, dz = (_B = r == null ? void 0 : r.across) != null ? _B : sz, heading = (_C = r == null ? void 0 : r.yaw) != null ? _C : 0;
          let pace = (_D = r == null ? void 0 : r.speed) != null ? _D : speed, length = d.size;
          if (relief > 0 && relief < 1) {
            dx -= 13 * (1 - relief);
            pace = Math.sin(Math.PI * relief) * 0.51;
          }
          const mark = street == null ? void 0 : street.people[i];
          if (mark) {
            const a = mark.x - x, b = mark.z - z, w = weightOnStreet;
            dx += ((a * cos - b * sin) / size - dx) * w;
            dz += ((a * sin + b * cos) / size - dz) * w;
            heading += delta(heading + yaw, mark.yaw) * w;
            pace += (mark.walk - pace) * w;
            if (mark.scale) length += (0.0224 * mark.scale / size - length) * modelWeight;
          }
          const along = dx + ((_F = (_E = pose.attack) == null ? void 0 : _E.surge) != null ? _F : 0) * d.size;
          const hx = x + size * (cos * along + sin * dz), hz = z + size * (cos * dz - sin * along);
          const ground = floor(hx, hz);
          let lift = Math.max(-4, Math.min(4, (ground - y) / size));
          if (mark) lift += ((mark.y - y) / size - lift) * weightOnStreet;
          horse.position.set(dx, lift, dz);
          horse.rotation.set((_G = r == null ? void 0 : r.bank) != null ? _G : bank, heading, 0, "YXZ");
          horse.scale.set(length, length * (1 + (0.0253 / 0.0224 - 1) * modelWeight), length);
          const path = mark && weightOnStreet === 1 && hd.streetTravel != null ? Math.abs(mark.travel - hd.streetTravel) : hd.x != null && (r && hd.riding === fire || relief > 0 || dressing || motion || stepping || mark) ? Math.hypot(hx - hd.x, hz - hd.z) : 0;
          hd.streetTravel = mark == null ? void 0 : mark.travel;
          hd.riding = r ? fire : null;
          hd.x = hx;
          hd.z = hz;
          hd.phase += tau * path / (size * length * GloryHorse.stride);
          if (guard) (_H = hd.flutter) == null ? void 0 : _H.call(hd, at * 1e-3, pace);
          if (loss) {
            const cx = Math.cos(yaw + horse.rotation.y), cz = Math.sin(yaw + horse.rotation.y);
            const unit = size * d.size;
            loss.floor = (u2, v) => Math.max(-18, Math.min(
              18,
              (floor(hx + unit * (u2 * cx + v * cz), hz + unit * (v * cx - u2 * cz)) - ground) / unit
            ));
          }
          GloryHorse.pose(horse, { ...pose, phase: hd.phase, speed: pace, fall: 0, loss, time: at * 1e-3 });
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
      return dirty;
    }
    return { models, sync, get moving() {
      return moving;
    } };
  }
  return { create, combatPose, plan, sortie, salutePose };
})();
