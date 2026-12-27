"use strict";
window.WatchMarket = function({ branch, plan, town, timedRoute, polar, ease, mix }) {
  const axis = town.userData.site.posts[0], clock = Math.atan2(...axis);
  const scale = Math.hypot(...axis) / 5.2;
  const post = (x, z) => [x * scale, z * scale];
  function fan(points, x, z) {
    const [a, b] = points.at(-1);
    for (let j = 1; j <= 16; j++) {
      const f = j / 16;
      points.push([mix(a, x, ease(f)), mix(b, z, f)]);
    }
  }
  if (branch === "horse") {
    for (const a of plan) {
      const side = a.i % 2 ? -1 : 1, row = Math.floor(a.i / 2);
      const lane = a.lane = side * [3.73, 2.25, 0.77][row];
      a.front = a.i >= 2;
      a.depth = a.front ? 33.45 : 32.3;
      a.lateral = lane * 4.22;
      a.courtScale = 0.61 * scale;
      const x = side * 1.36;
      a.backtrack = [0.26, 0.05, 0.61, 0.4, 0.59, 0.5][a.i] * scale;
      const route = [];
      if (row) {
        if (row === 2) route.push(post(side * 10.25, side === 1 ? -0.58 : 0.06));
        for (let j = 0; j <= 12; j++) {
          const t = j / 12, u = 1 - t;
          route.push(post(
            side * (5.91 * u * u * u + 3 * 4.84 * t * u * u) + x * t * t * (3 * u + t),
            3 * 4.21 * t * t * u + 5.82 * t * t * t
          ));
        }
      } else route.push(post(x, 5.84));
      route.push(post(x, 24.33));
      fan(route, a.lateral, 31.35);
      const delay = a.i % 2 ? 0.047 : 0;
      const start = [0, 0.026, 0.054][row], end = [0.662, 0.796, 0.913][row];
      const yaw = clock - (row ? side * Math.PI / 2 : 0);
      timedRoute(a, route.map(([x2, z]) => polar(clock, z, x2)), start + delay, end + delay, yaw);
    }
    return { clock, duration: 6.2 };
  }
  for (const a of plan) {
    const side = a.i % 2 ? -1 : 1, gun = a.i >= 2;
    const route = gun ? [[4.76, 0.37], [4.51, 1.54], [3.95, 2.88], [2.85, 4.09], [1.61, 5.05], [0.54, 6.55], [0.09, 8.47], [0.09, 23.6]] : [[4.22, -1.81], [4.38, 0.17], [4.01, 1.98], [3.13, 3.43], [2.29, 4.03], [1.27, 5.49], [1.27, 27.27]];
    const [start, end] = [[0.421, 0.992], [0.396, 0.969], [0, 0.54], [0.192, 0.732]][a.i];
    a.courtScale = (gun ? 0.56 : a.i ? 0.82 : 0.66) * scale;
    if (a.i === 1) a.backtrack = 0.23;
    a.front = gun;
    a.depth = gun ? 34.65 : 30.4;
    a.lateral = side * (gun ? 4.6 : 6.87);
    const points = route.map(([x, z]) => [x * side * scale, z * scale]);
    fan(points, side * (gun ? 5.51 : 10.75), gun ? 33.95 : 28.65);
    timedRoute(a, points.map(([x, z]) => polar(clock, z, x)), start, end, clock);
  }
  return { clock, duration: 8.5 };
};
