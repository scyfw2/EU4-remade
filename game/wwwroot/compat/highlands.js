"use strict";
window.GloryHighlands = /* @__PURE__ */ (() => {
  function build(w, h, left, top, cells, features, rand, noise, sample = 1) {
    const field = new Float32Array(w * h);
    const nodes = cells.filter((c) => features.get(c.i) === "mountain").map(({ i, p }) => ({
      x: p.x - left + 16 * rand(i * 13) - 8,
      z: p.y - top + 16 * rand(i * 71) - 8,
      y: 26 + rand(i * 31) * 17 + (w < 2e3 && p.x > 1670 ? 5 : 0),
      i,
      links: 0
    }));
    let seed = 4833;
    const roll = () => rand(++seed * 487);
    function line(a, b, width, depth) {
      const u = b.x - a.x, v = b.z - a.z, len2 = u * u + v * v;
      if (depth) {
        const shift = (roll() - 0.5) * 0.42;
        const m = {
          x: (a.x + b.x) * 0.5 - shift * v,
          z: (a.z + b.z) * 0.5 + shift * u,
          y: (a.y + b.y) * 0.5 + Math.sqrt(len2) * (0.18 * roll() - 0.145)
        };
        line(a, m, width, depth - 1);
        line(m, b, width, depth - 1);
        return;
      }
      const radius = Math.max(a.y, b.y) * width + 2;
      const minX = Math.max(0, Math.floor((Math.min(a.x, b.x) - radius) / sample)), maxX = Math.min(w - 1, Math.ceil((Math.max(a.x, b.x) + radius) / sample));
      const minZ = Math.max(0, Math.floor((Math.min(a.z, b.z) - radius) / sample)), maxZ = Math.min(h - 1, Math.ceil((Math.max(a.z, b.z) + radius) / sample));
      for (let z = minZ; z <= maxZ; z++) for (let x = minX; x <= maxX; x++) {
        const dx = x * sample - a.x, dz = z * sample - a.z;
        const t = Math.max(0, Math.min(1, (dx * u + dz * v) / len2));
        const height = a.y + (b.y - a.y) * t;
        const dist = Math.sqrt((dx - t * u) ** 2 + (dz - t * v) ** 2);
        const falloff = Math.max(0, 1 - dist / (height * width + 2));
        const k = z * w + x;
        field[k] = Math.max(field[k], height * falloff * (0.72 + 0.28 * falloff));
      }
    }
    for (const a of nodes) {
      for (const b of nodes) {
        if (b.i >= a.i || Math.hypot(b.x - a.x, b.z - a.z) > 84) continue;
        a.links++;
        b.links++;
        const shift = (roll() - 0.5) * 0.34;
        const pass = {
          x: (a.x + b.x) * 0.5 + (b.z - a.z) * shift,
          z: (a.z + b.z) * 0.5 - (b.x - a.x) * shift,
          y: Math.min(a.y, b.y) * (0.43 + roll() * 0.32)
        };
        line(a, pass, 0.76, 3);
        line(pass, b, 0.76, 3);
      }
      const phase = roll() * 6.28, count = a.links ? 5 : 6;
      for (let i = 0; i < count; i++) {
        const t = phase + 6.28 * i / count + (roll() - 0.5) * 0.5, d = 21 + roll() * 21;
        const shoulder = { x: a.x + d * Math.cos(t), z: a.z + d * Math.sin(t), y: (0.16 + 0.42 * roll()) * a.y };
        line(a, shoulder, 0.56, 3);
        line(shoulder, { x: shoulder.x + Math.cos(t + 0.73) * 16, z: shoulder.z + Math.sin(t + 0.73) * 16, y: 1 }, 0.76, 2);
      }
    }
    const ridge = new Float32Array(w * h);
    for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
      const i = z * w + x;
      if (field[i] < 0.01) continue;
      const dx = (noise(z * 0.087, x * 0.064) - 0.5) * 4 + (noise(x * 0.22, z * 0.18) - 0.5) * 1.52;
      const dz = (noise(x * 0.081, z * 0.072) - 0.5) * 4 + (noise(z * 0.19, x * 0.24) - 0.5) * 1.52;
      const k = Math.max(0, Math.min(w - 1, Math.round(x + dx))) + w * Math.max(0, Math.min(h - 1, Math.round(z + dz)));
      const split = Math.abs(noise(0.103 * x + 0.064 * z, 0.145 * z) - 0.52);
      const h0 = field[i] * 0.35 + field[k] * 0.65;
      const fluting = Math.abs(noise(0.048 * x - 0.075 * z, 0.058 * z + 0.063 * x) - 0.48);
      const gully = Math.max(0, 0.45 - Math.abs(0.5 - noise(0.14 * x, 0.105 * z))) * fluting;
      ridge[i] = Math.max(0, h0 * (1.07 - 0.33 * split - 0.63 * gully) + 1.45 * (noise(x * 0.31, z * 0.31) - 0.5));
    }
    return ridge;
  }
  return { build };
})();
