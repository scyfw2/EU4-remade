"use strict";
window.WatchAssault = function(T, { kind, nation }) {
  const root = new T.Group(), actors = [];
  const clamp = (x) => Math.min(1, Math.max(0, x));
  function ramp(t, a, b) {
    const u = clamp((t - a) / (b - a));
    return u * u * (3 - 2 * u);
  }
  const pulse = (t, a, b, c, d) => ramp(t, a, b) * (1 - ramp(t, c, d));
  const files = [
    [
      [0, 8.6, 65, 0, 0],
      [1.9, 8.2, 62.5, 0, -2],
      [4.55, 8.23, 45.7, 2.2, -9.6],
      [5.38, 10.15, 38.1, 0.3, -9.2],
      [6.31, 10.56, 30.79, 3.26, -5.3],
      [7.17, 15.54, 29.14, 6.5, 2.4],
      [8.21, 20.79, 36.72, 3.1, 10.9],
      [10.34, 22.84, 63.55, 0.2, 10.76],
      [11.43, 22.94, 70.3, 0, 1]
    ],
    [
      [0, 5.02, 68.14, 0, 0],
      [1.91, 4.92, 65.4, 0, -2.01],
      [4.49, 4.83, 50.72, 0.47, -8.84],
      [5.36, 6.65, 44.68, 4.6, -4.77],
      [6.34, 10.09, 38.74, 1.33, -7.8],
      [7.31, 11.36, 33.75, 3.16, -2.03],
      [8.12, 15.71, 34.64, 5.25, 4.65],
      [9.17, 18.15, 44.36, 0.3, 13.2],
      [10.61, 18.41, 63.42, 0.06, 9.16],
      [11.43, 18.48, 68.16, 0, 1.2]
    ],
    [
      [0, 1.65, 70.3, 0, 0],
      [1.99, 1.73, 67.14, 0, -2.11],
      [4.68, 1.63, 50.66, 0.2, -9.01],
      [5.55, 2.96, 45.16, 4.71, -1.77],
      [6.52, 8.23, 44.22, 5.1, -2.83],
      [7.64, 10.64, 38.65, 2.12, -3.4],
      [8.21, 13.09, 38.28, 3.5, 2.73],
      [9.17, 14.04, 46.48, -0.5, 12.27],
      [10.64, 13.75, 62.1, -0.1, 7.41],
      [11.43, 13.72, 65.9, 0, 1]
    ]
  ];
  function trajectory(knots) {
    const last = knots[knots.length - 1][0], hz = 80;
    function sample(t) {
      let n = 1;
      while (n < knots.length - 1 && t > knots[n][0]) n++;
      const p = knots[n - 1], q = knots[n], h = q[0] - p[0], u = clamp((t - p[0]) / h);
      const a = u * u * (3 - 2 * u), b = h * u * (1 - u) * (1 - u), c = h * u * u * (u - 1);
      return [p[1] + a * (q[1] - p[1]) + b * p[3] + c * q[3], p[2] + a * (q[2] - p[2]) + b * p[4] + c * q[4]];
    }
    const length = new Float32Array(Math.ceil(last * hz) + 1);
    let prev = sample(0);
    for (let i = 1; i < length.length; i++) {
      const q = sample(i / hz);
      length[i] = length[i - 1] + Math.hypot(q[0] - prev[0], q[1] - prev[1]);
      prev = q;
    }
    return (time) => {
      const t = Math.max(0, Math.min(last, time)), k = Math.floor(t * hz), f = t * hz - k;
      const from = sample(Math.min(last - 0.03, t - 0.035)), to = sample(t + 0.035);
      const dx = to[0] - from[0], dz = to[1] - from[1];
      return { p: sample(t), dx, dz, travel: length[k] + f * (length[k + 1] - length[k]), speed: Math.hypot(dx, dz) / 0.07 };
    };
  }
  function mounted() {
    files.forEach((knots, i) => {
      const route = trajectory(knots);
      for (const side of [-1, 1]) {
        const actor = WatchHorse(T, { nation, index: i * 2 + (side > 0 ? 1 : 0) }), m = actor.root;
        const delay = (side < 0 ? 0.085 : 0) + (i === 2 ? 0.16 : 0), size = 0.96;
        m.scale.set(-side * size, size, size);
        root.add(m);
        actors.push((t) => {
          const s = t - delay, { p, dx, dz, speed, travel } = route(s);
          m.position.set(side * p[0], 0, p[1]);
          m.rotation.y = Math.atan2(dx * side, dz);
          const ready = ramp(s, 0.46 + 0.09 * i, 2.14) * (1 - ramp(s, 8, 9.71));
          const strike = s - [5.12, 6.09, 7.26][i];
          actor.update({
            time: s,
            travel: travel / size,
            walk: clamp(speed / 8.3) * (1 - ramp(s, 11.04, 11.43)),
            ready,
            aim: pulse(strike, -0.29, -0.01, 0.45, 0.9),
            fire: strike
          });
        });
      }
    });
  }
  function pace(t) {
    const a = 0.16, u = clamp(t);
    return (u < a ? 0.5 * u * u / a : u > 1 - a ? 1 - a - 0.5 * (1 - u) ** 2 / a : u - a * 0.5) / (1 - a);
  }
  function line() {
    for (let i = 0; i < 12; i++) {
      const rank = i < 5 ? 0 : 1, slot = i % 5, rifle = i < 10;
      const role = rifle ? "soldier" : i === 10 ? "officer" : "flag";
      const actor = WatchFoot(T, { nation, role, index: i }), m = actor.root;
      const flank = rifle ? (slot - 2) * 2.83 + (rank - 0.5) * 0.62 : i === 10 ? -8.44 : 8.44;
      const z = 52.5 + rank * 2.9;
      const start = 0.03 * (i % 3) + rank * 0.085, duration = 3.19 - start + 0.03 * (slot % 2);
      const size = role === "flag" ? 1.16 : 1.065;
      const step = 13.2 + 0.43 * Math.abs(slot - 2) + 0.56 * rank;
      const killed = i === 1 || i === 8, wounded = killed || i === 4 || i === 5;
      const when = i === 1 ? 6.47 : i === 8 ? 6.76 : 6.55 + 0.026 * slot;
      const second = rifle && !wounded && rank === 1;
      const shot = 4.29 + 0.069 * slot + 0.148 * rank;
      const reply = 8.72 + 0.071 * slot;
      m.scale.setScalar(size);
      root.add(m);
      actors.push((t) => {
        const f = (t - start) / duration, march = pace(f);
        const back = (t - 9.53 - 0.06 * slot) / 1.73, retreat = killed ? 0 : pace(back);
        const distance = (rank ? 4.9 : 3.82) + (rifle ? 0.28 * (i % 3) : 1.57);
        const dz = retreat * distance;
        m.position.set(flank * (1 + 0.071 * (1 - march) + retreat * 0.12), 0, z + step * (1 - march) + dz);
        m.rotation.y = Math.PI + 8e-3 * flank * (1 - march);
        const walk = pulse(f, 0, 0.14, 0.86, 1) + (killed ? 0 : pulse(back, 0, 0.15, 0.83, 1) * 0.63);
        const hit = wounded && t >= when ? t - when : -1;
        const fall = killed ? ramp(t, when, when + 0.81) : 0;
        const aim = pulse(t, shot - 0.85, shot - 0.19, shot + 0.13, shot + 0.76) + (second || role === "officer" ? pulse(t, reply - 0.75, reply - 0.17, reply + 0.17, reply + 0.63) : 0);
        const kneel = rank === 0 ? pulse(t, 2.98 + 0.022 * slot, 3.68 + 0.02 * slot, 8.78, 9.48) : 0;
        const ready = pulse(t, 2.79, 3.61, 5.04, 5.77) + pulse(t, 7.61, 8.33, 9.1, 9.65);
        const fire = second && t >= reply ? t - reply : t < shot ? -1 : t - shot;
        actor.update({ time: t, walk, travel: (step * march - dz) / size, ready, aim, kneel, fire, hit, fall });
      });
    }
  }
  if (kind === "cavalry") mounted();
  else line();
  function update(t) {
    for (const pose of actors) pose(t);
  }
  update(0);
  return { root, update };
};
