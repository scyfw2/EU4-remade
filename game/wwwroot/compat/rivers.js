"use strict";
window.GloryRivers = /* @__PURE__ */ (() => {
  function trace(w, h, left, top, water, shore, rand) {
    const distances = new Uint16Array(w * h), queue = new Int32Array(w * h);
    let head = 0, tail = 0;
    for (let i = w; i < water.length - w; i++) if (water[i] && shore[i] > 10) {
      distances[i] = 1;
      queue[tail++] = i;
    }
    const steps = [1, -1, w, -w, w + 1, w - 1, 1 - w, -1 - w];
    while (head < tail) {
      const i = queue[head++];
      if (i % w === 0 || i % w === w - 1) continue;
      for (const step of steps) {
        const j = i + step;
        if (!water[j] || distances[j]) continue;
        distances[j] = distances[i] + 1;
        queue[tail++] = j;
      }
    }
    const result = [], taken = new Uint8Array(w * h);
    for (let z = 15; z < h - 15; z += 2) for (let x = 15; x < w - 15; x += 2) {
      const i = z * w + x;
      if (taken[i] || distances[i] < 25 || shore[i] < 2.65 || shore[i] > 6.8 || rand(i) < 0.47) continue;
      let xx = 0, zz = 0, xz = 0;
      for (let j = -8; j <= 8; j += 2) for (let k = -8; k <= 8; k += 2) {
        if (k * k + j * j > 69 || !water[i + j * w + k]) continue;
        xx += k * k;
        zz += j * j;
        xz += k * j;
      }
      const a = 0.5 * Math.atan2(2 * xz, xx - zz);
      let dx = Math.cos(a), dz = Math.sin(a);
      const at = (d) => i + Math.round(dx * d) + Math.round(dz * d) * w;
      if (distances[at(5)] > distances[at(-5)]) {
        dx = -dx;
        dz = -dz;
      }
      let open = true;
      for (let d = -7; d <= 7; d++) {
        const k = at(d);
        if (!water[k] || shore[k] < 1.85) {
          open = false;
          break;
        }
      }
      if (!open) continue;
      const gap = 14 + Math.floor(rand(i + 2) * 10);
      for (let row = Math.max(0, z - gap); row <= Math.min(h - 1, z + gap); row++) {
        taken.fill(1, row * w + Math.max(0, x - gap), row * w + Math.min(w, x + gap + 1));
      }
      result.push({ x: x + left, y: z + top, dx, dz, start: rand(i + 1), speed: 0.21 + 0.13 * rand(i + 4), size: rand(i + 5) });
    }
    return result;
  }
  function visible(runs, r, bridges, positions) {
    return runs.filter(({ x, y, dx, dz }) => {
      for (const b of bridges) if (Math.hypot(x - b.x, y - b.z) < 15) return false;
      for (const p of positions.values()) if (Math.hypot(x - p.x, y - p.y) < (p.berth ? 37 : 22)) return false;
      for (let n = -5; n <= 5; n++) if (r.altitude(x + n * dx, y + n * dz) > 0) return false;
      return true;
    });
  }
  function glints(d, stretches, rect, time) {
    let seen = false;
    d.save();
    d.lineCap = "round";
    for (const { x, y, dx, dz, start, speed, size } of stretches) {
      if (x < rect.left || y < rect.top || x > rect.left + rect.width || y > rect.top + rect.height) continue;
      seen = true;
      const t = (time * 1e-3 * speed + start) % 1;
      const fade = Math.sin(t * Math.PI) ** 2;
      if (fade < 0.03) continue;
      const advance = (t - 0.5) * 8.5, drift = Math.sin(6.28 * (t + size)) * 0.32;
      const u = x + dx * advance - dz * drift, v = y + dz * advance + dx * drift;
      const length = 0.77 + 1.24 * size + 0.53 * fade;
      d.beginPath();
      d.moveTo(u - dx * length, v - dz * length);
      d.quadraticCurveTo(u - dz * 0.46, v + dx * 0.46, u + dx * length, v + dz * length);
      d.strokeStyle = "#bcf3f5";
      d.lineWidth = 1.35;
      d.globalAlpha = fade * 0.11;
      d.stroke();
      d.strokeStyle = "#e0fcff";
      d.lineWidth = 0.38 + 0.25 * size;
      d.globalAlpha = fade * (0.32 + 0.2 * size);
      d.stroke();
      d.beginPath();
      d.moveTo(u + dz * 0.84, v - dx * 0.84);
      d.lineTo(u + dz * 0.84 + dx * length * 0.8, v - dx * 0.84 + dz * length * 0.8);
      d.globalAlpha = fade * 0.22;
      d.lineWidth = 0.39;
      d.stroke();
    }
    d.restore();
    return seen;
  }
  function banks({ wet }, p) {
    const q = p, candidates = [];
    if (wet(q.x, q.y)) return candidates;
    for (let j = 0; j < 36; j++) {
      let section = function(t, guess) {
        const x = q.x - nz * t, z = q.y + nx * t;
        const water = (d2) => wet(x + d2 * nx, z + d2 * nz);
        let d = guess;
        if (!t) {
          while (d < 42 && !water(d)) d++;
          if (d === 42) return null;
        } else if (!water(d)) {
          for (let k = 1; k <= 6; k++) {
            if (water(d - k)) {
              d -= k;
              break;
            }
            if (water(d + k)) {
              d += k;
              break;
            }
            if (k === 6) return null;
          }
        }
        let lo = d, hi = d;
        while (water(lo - 1) && hi - lo < 20) lo--;
        while (water(hi + 1) && hi - lo < 20) hi++;
        const width = hi - lo + 1;
        if (width < 3 || width > 19 || water(lo - 4) || water(hi + 4)) return null;
        return { d: (lo + hi) / 2, width };
      }, at = function(t) {
        if (t < min || t > max) return null;
        const k = (t - min) / 2, a = chain[Math.floor(k)], b = chain[Math.ceil(k)], f = k % 1;
        return { d: a.d + f * (b.d - a.d), width: a.width + f * (b.width - a.width) };
      };
      const nx = Math.cos(j * Math.PI / 18), nz = Math.sin(j * Math.PI / 18);
      const center = section(0, 1);
      if (!center || center.width > 15 || center.d > 41) continue;
      const hitX = q.x + nx * center.d, hitZ = q.y + nz * center.d;
      if (Math.hypot(hitX - p.x, hitZ - p.y) > 41) continue;
      const chain = [center];
      let variation = 0;
      for (const sign of [-1, 1]) {
        let last = center;
        for (let t = 2; t <= 48; t += 2) {
          const a = section(sign * t, last.d);
          if (!a || Math.abs(a.d - last.d) > 4 || Math.abs(a.width - last.width) > 5) break;
          if (t <= 16) variation += Math.abs(a.width - center.width);
          if (sign < 0) chain.unshift(a);
          else chain.push(a);
          last = a;
        }
      }
      const i = chain.indexOf(center), min = -2 * i, max = 2 * (chain.length - i - 1);
      if (min > -10 || max < 10 || max - min < 30) continue;
      const long = min <= -16 && max >= 16 && max - min >= 52;
      const slope = Math.abs(chain[i + 5].d - chain[i - 5].d);
      const cost = center.d + 0.53 * slope + 0.22 * variation + 0.07 * (96 - max + min);
      if (!long && slope > 8) continue;
      candidates.push({
        nx,
        nz,
        ...center,
        min,
        max,
        at,
        cost,
        long,
        slope,
        edge: Math.round(j / 6) % 6
      });
    }
    candidates.sort((a, b) => Number(b.long) - Number(a.long) || a.cost - b.cost);
    const chosen = [];
    for (const b of candidates) {
      if (chosen.some((a) => {
        if (a.edge === b.edge) return true;
        const cos = a.nx * b.nx + a.nz * b.nz;
        const gap = Math.hypot(a.nx * a.d - b.nx * b.d, a.nz * a.d - b.nz * b.d);
        if (cos > 0.68 || gap < 26) return true;
        if (cos < 0.12) return false;
        const t = (a.nx * b.nz - a.nz * b.nx) * b.d, at = a.at(t);
        return !!at && Math.abs(b.d * cos - at.d) < at.width * 0.6 + 1.6;
      })) continue;
      chosen.push(b);
    }
    return chosen;
  }
  return { trace, visible, glints, banks, bank: (r, p) => banks(r, p)[0] || null };
})();
