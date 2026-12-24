window.WatchStreets = function(group, code, density) {
  "use strict";
  var _a, _b, _c, _d;
  const K = density || 3, C = Math.round(128 * K / 3), N = 2 * C + 1, L = N * N;
  const x = (i) => (i % N - C) / K, z = (i) => (Math.floor(i / N) - C) / K;
  const id = (a, b) => Math.round(b * K + C) * N + Math.round(a * K + C);
  const y = new Float32Array(L), clear = new Float32Array(L);
  const clamp = (n) => Math.max(0, Math.min(N - 1, Math.floor(n * K + C)));
  group.traverse((m) => {
    if (!m.isMesh || group.isMesh && m !== group) return;
    const v = m.geometry.attributes.position.array;
    for (let i = 0; i < v.length; i += 9) {
      const a = v[i], b = v[i + 2], h = v[i + 1], u = v[i + 3] - a, w = v[i + 5] - b, r = v[i + 6] - a, s = v[i + 8] - b;
      const d = u * s - r * w;
      if (Math.abs(d) < 1e-5) continue;
      const right = clamp(a + Math.max(0, u, r)), bottom = clamp(b + Math.max(0, w, s));
      for (let j = clamp(b + Math.min(0, w, s)); j <= bottom; j++) {
        const dz = (j - C) / K - b;
        for (let t = clamp(a + Math.min(0, u, r)); t <= right; t++) {
          const dx = (t - C) / K - a, alpha = (s * dx - r * dz) / d, beta = (u * dz - w * dx) / d;
          if (alpha < -1e-3 || beta < -1e-3 || alpha + beta > 1.001) continue;
          const k = j * N + t;
          y[k] = Math.max(y[k], h * (1 - alpha - beta) + v[i + 4] * alpha + v[i + 7] * beta);
        }
      }
    }
  });
  for (let i = 0; i < L; i++) {
    const a = x(i), b = z(i);
    const river = code === "gb" && a > -25 && a < 24 && b > 5.65 && b < 13 && y[i] < 0.93;
    const canal = code === "common" && (Math.abs(b - 3.61) < 3.22 && Math.abs(a) < 24 || Math.abs(a - 6.66) < 3.21 && b > 6 && b < 24) && y[i] < 1;
    const bridge = code === "gb" && Math.abs(a - 15.6) < 1.49 && b >= 3 && b <= 15;
    const lock = code === "ca" && a > 12.9 && a < 18.2 && Math.abs(b) < 18.2;
    const draw = code === "common" && Math.abs(a + 6) < 1.6 && b > -0.7 && b < 8.3;
    if (draw) y[i] = 1.48;
    if (code === "stable" && Math.abs(a) < 2.72 && b > -17.5 && b < -6.3) y[i] = 0.26;
    clear[i] = !bridge && !draw && y[i] > 1.41 || river || canal && !draw || lock ? 0 : 99;
  }
  for (const dir of [1, -1]) for (let k = 0; k < L; k++) {
    const i = dir > 0 ? k : L - k - 1;
    if (clear[i]) clear[i] = Math.min(
      clear[i],
      ((_a = clear[i - dir]) != null ? _a : 99) + 1,
      ((_b = clear[i - dir * N]) != null ? _b : 99) + 1,
      ((_c = clear[i - dir * (N + 1)]) != null ? _c : 99) + 1.414,
      ((_d = clear[i - dir * (N - 1)]) != null ? _d : 99) + 1.414
    );
  }
  function nearest(a, b, r = 0, valid = () => true) {
    let best, score = Infinity;
    for (let j = 0; j < L; j++) {
      if (clear[j] < r * K || !clear[j]) continue;
      const d = (x(j) - a) ** 2 + (z(j) - b) ** 2;
      if (d >= score || !valid(j)) continue;
      best = j;
      score = d;
    }
    return best;
  }
  function field(target, r) {
    const dist = new Float32Array(L).fill(Infinity), prev = new Int32Array(L).fill(-1);
    const open = [], dirs = [-1, 1, N, -N, N + 1, -N - 1, N - 1, 1 - N];
    function push(i, d) {
      let pos = open.length;
      while (pos > 0) {
        const par = pos - 1 >> 1;
        if (open[par][0] <= d) break;
        open[pos] = open[par];
        pos = par;
      }
      open[pos] = [d, i];
    }
    function pop() {
      const top = open[0], end = open.pop();
      if (open.length) {
        let p = 0;
        while (true) {
          let c = p * 2 + 1;
          if (c >= open.length) break;
          if (c + 1 < open.length && open[c + 1][0] < open[c][0]) c++;
          if (open[c][0] >= end[0]) break;
          open[p] = open[c];
          p = c;
        }
        open[p] = end;
      }
      return top;
    }
    dist[target] = 0;
    push(target, 0);
    while (open.length) {
      const [d, i] = pop();
      if (d !== dist[i]) continue;
      if (i < N || i >= L - N || i % N === 0 || i % N === N - 1) continue;
      for (let t = 0; t < dirs.length; t++) {
        const j = i + dirs[t];
        if (clear[j] < r * K || dist[j] <= d) continue;
        const cost = (t < 4 ? 1 : 1.414) * (1 + 2.2 / (1 + clear[j] - r * K)) + Math.abs(y[i] - y[j]) * 2;
        const next = Math.fround(d + cost);
        if (next >= dist[j]) continue;
        dist[j] = next;
        prev[j] = i;
        push(j, next);
      }
    }
    return { prev, dist };
  }
  const at = (a, b) => id(Math.min(42, Math.max(-42, a)), Math.min(42, Math.max(-42, b)));
  function surface(a, b) {
    const i = at(a, b), v = y[i];
    return v < 2.7 ? v : 0;
  }
  function sight(a, b, r) {
    const n = Math.ceil(Math.hypot(x(a) - x(b), z(a) - z(b)) * K * 1.5);
    for (let j = 1; j < n; j++) if (clear[id(x(a) + (x(b) - x(a)) * j / n, z(a) + (z(b) - z(a)) * j / n)] < r * K) return false;
    return true;
  }
  function trace(i, flow, r) {
    const line = [i];
    while (flow.prev[i] !== -1) {
      i = flow.prev[i];
      line.push(i);
    }
    const out = [line[0]];
    for (let j = 0; j < line.length - 1; ) {
      let t = line.length - 1;
      while (t > j + 1 && !sight(line[j], line[t], r)) t--;
      out.push(line[t]);
      j = t;
    }
    return out;
  }
  return { x, z, id, y, clear, surface, nearest, field, trace, K, N };
};
