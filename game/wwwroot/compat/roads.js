"use strict";
window.GloryRoads = /* @__PURE__ */ (() => {
  function paint(tex, r, positions, bridges) {
    tex.save();
    tex.lineCap = "round";
    function approach(x, z, dx, dz, length, width) {
      const seed = x * 0.082 + z * 0.32, side = Math.sin(seed);
      const path = new Path2D();
      path.moveTo(x, z);
      for (let i = 1; i <= length; i++) {
        const bend = side * i * i * 9e-3;
        const a = x + dx * i - dz * bend, b = z + dz * i + dx * bend;
        if (r.wet(a, b) || r.altitude(a, b) < 2.4) break;
        path.lineTo(a, b);
      }
      for (const [size, hue] of [[1.34, "91,73,42"], [1.04, "163,136,89"], [0.74, "211,185,136"]]) {
        const fade = tex.createLinearGradient(x, z, x + dx * length, z + dz * length);
        for (const [t, alpha] of [[0, 0.88], [0.47, 0.56], [1, 0]])
          fade.addColorStop(t, "rgba(" + hue + "," + alpha * (size > 1.1 ? 0.42 : 1) + ")");
        tex.strokeStyle = fade;
        tex.lineWidth = width * size;
        tex.stroke(path);
      }
    }
    for (const b of bridges) for (const sign of [-1, 1]) {
      const x = sign * b.dx, z = sign * b.dz;
      approach(b.x + x * (b.length / 2 - 1), b.z + z * (b.length / 2 - 1), x, z, 16, 5.7);
    }
    for (const q of positions.values()) if (q.access)
      approach(q.access.x, q.access.y, -Math.sin(q.angle), -Math.cos(q.angle), 14, 4.2);
    tex.restore();
  }
  return { paint };
})();
