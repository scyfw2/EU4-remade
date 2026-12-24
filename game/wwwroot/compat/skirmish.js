"use strict";
window.GlorySkirmish = /* @__PURE__ */ (() => {
  const sat = (t) => Math.max(0, Math.min(1, t));
  function ease(t) {
    t = sat(t);
    return t * t * (3 - 2 * t);
  }
  const pulse = (t, a, b, c, d) => ease((t - a) / (b - a)) * (1 - ease((t - c) / (d - c)));
  function schedule(plans, combat, models, speed) {
    var _a;
    for (const p of plans) {
      if (p.profile.library !== "army_lightinfantry") continue;
      const team = (_a = models.get(p.id)) == null ? void 0 : _a.userData;
      if ((team == null ? void 0 : team.kind) !== 2) continue;
      const count = team.slots.length, front = Math.ceil(count / 2);
      const counter = p.id === combat.defender;
      const first = p.firstShot * speed * 1e-3 + (counter ? 0.29 : 0);
      const shots = team.slots.map((_, i) => i < front ? first + 0.156 * i : first + 1.16 + 0.224 * (i - front));
      p.skirmish = { shots, counter };
      p.hitAt = Math.max(p.hitAt, (shots.at(-1) + 0.155) * 1e3 / speed);
    }
  }
  function drill(d, fire, i, t, ready, finish, end) {
    const { shots, counter } = fire.skirmish;
    const n = d.slots.length, { front, lateral } = d.slots[i], dt = t - shots[i];
    const lead = shots[0], side = n === 3 && !front ? 1 : lateral;
    const lane = front ? side * (n === 3 ? 54 : 62) : n === 3 ? 19 : side * 31;
    const spread = pulse(t, 0.02 + 0.034 * i, lead - 0.25, finish - 0.04, end - 0.1);
    const advance = front ? pulse(dt, -0.77, -0.29, 0.13, 0.88) : pulse(dt, -0.96, -0.315, 0.15, 0.86);
    const off = pulse(dt, 0.08, 0.37, 1.14, 1.57);
    const x = (front ? -9 : -31) + (front ? counter ? 30 : 58 : counter ? 51 : 75) * advance;
    const z = lane + (front ? side * 9 * off : side * 3 * advance) + (i % 2 ? 2 : -2);
    const step = Math.max(
      pulse(t, 0.015, 0.16, lead - 0.46, lead - 0.21),
      front ? 0 : pulse(dt, -0.965, -0.815, -0.51, -0.294),
      pulse(dt, 0.13, 0.315, 0.685, 0.885),
      pulse(t, finish - 0.04, finish + 0.23, end - 0.36, end - 0.09)
    );
    const walk = step * (counter ? 0.73 : 1);
    const low = counter ? pulse(t, 0.01, 0.22, lead - 0.51, lead - 0.24) : 0;
    const wait = front ? 0 : pulse(t, 0.065, 0.34, shots[i] - 1.01, shots[i] - 0.74);
    const crouch = Math.max(low, wait, pulse(dt, -0.41, -0.145, 0.14, 0.36) * (counter || front && i % 2 === 0 ? 1 : 0.16));
    const aim = pulse(dt, -0.51, -0.15, 0.102, 0.31);
    const recoil = pulse(dt, -4e-3, 0.042, 0.082, 0.257);
    const load = sat((dt - 0.235) / (front ? 0.89 : 1.05));
    return {
      ready,
      aim,
      recoil,
      load,
      cover: Math.max(low, 0.58 * wait),
      scout: { spread, x, z, walk, crouch, turn: side * (0.41 * off - 0.25 * step) * (1 - aim) }
    };
  }
  function officer(fire, time) {
    const t = (time - fire.started - fire.delay) * fire.speed * 1e-3;
    const last = fire.segments.at(-1), finish = last.start * fire.speed * 1e-3, end = last.end * fire.speed * 1e-3;
    const first = fire.skirmish.shots[0];
    return {
      weight: pulse(t, 0, 0.61, finish, end - 0.1),
      walk: Math.max(pulse(t, 0, 0.11, 0.46, 0.65), pulse(t, finish, finish + 0.19, end - 0.3, end - 0.1)),
      order: pulse(t, 0.04, 0.27, 0.48, 0.82) + pulse(t, first + 0.12, first + 0.36, first + 0.57, first + 0.91)
    };
  }
  return { schedule, drill, officer };
})();
