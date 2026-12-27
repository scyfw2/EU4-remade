"use strict";
window.GloryMarket = function(T, item, mesh) {
  const site = item.userData.site;
  const size = (mesh ? item.scale.x : 1) * site.court.scale;
  const transform = (v) => {
    const p = new T.Vector3(...v);
    return mesh ? p.multiplyScalar(item.scale.x).applyQuaternion(item.quaternion) : p;
  };
  const bands = [], buffers = /* @__PURE__ */ new Set();
  let offset = 0;
  for (const part of item.children) {
    if (!part.isMesh) continue;
    const key = part.userData.paint;
    for (const [serial, cloth] of site.awnings.entries()) {
      const start = cloth.from.get(key) || 0, end = cloth.to.get(key) || 0;
      if (end <= start) continue;
      const a = transform(cloth.a), b = transform(cloth.b);
      const width = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / width, dz = (b.z - a.z) / width;
      const pos = (mesh || part).geometry.attributes.position;
      const from = (mesh ? offset : 0) + start, to = from + end - start;
      const knots = [];
      for (let i = from; i < to; i += 3) {
        const x = pos.array[i], y = pos.array[i + 1], z = pos.array[i + 2];
        const depth = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / width));
        const hem = depth > 0.99 ? Math.max(0, b.y - y) : 0;
        const bow = Math.sin(Math.PI * depth) * size;
        const phase = serial * 2.4 + ((x - a.x) * dz - (z - a.z) * dx) * 1.4 / size - depth * 1.7;
        knots.push({ i, x, y, z, hem, bow, phase });
      }
      pos.setUsage(T.DynamicDrawUsage);
      bands.push({ pos, from, to, knots, dx, dz });
      buffers.add(pos);
    }
    offset += part.geometry.attributes.position.array.length;
  }
  function water() {
    const n = 8, steps = 12, rim = 16, vertices = n * (steps + rim) * 4;
    const g = new T.BufferGeometry(), index = [];
    const xyz = new T.BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(T.DynamicDrawUsage);
    for (let i = 0; i < vertices; i += 4) index.push(i, i + 1, i + 2, i, i + 2, i + 3);
    g.setIndex(index);
    g.setAttribute("position", xyz);
    g.boundingSphere = new T.Sphere(new T.Vector3(0, 0.7, 0), 2.55);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({
      color: 12906998,
      transparent: true,
      opacity: 0.8,
      side: T.DoubleSide,
      depthWrite: false
    }));
    m.name = "market-fountain";
    m.position.copy(transform(site.fountain));
    m.scale.setScalar(size);
    (mesh || item).add(m);
    function seek(t) {
      let v = 0;
      for (let j = 0; j < n; j++) {
        const a = j * 2 * Math.PI / n, c = Math.cos(a), s = Math.sin(a), r = 1.31 + 0.11 * Math.sin(j * 1.57);
        const cycle = (t * 1.48 + j * 0.337) % 1, peak = 1.16 + 0.11 * Math.sin(3.08 * t + j * 1.57);
        for (let i = 0; i <= steps; i++) {
          const u = i / steps, d = r * u, y = 0.04 + 4 * u * (1 - u) * peak;
          const w = 0.038 + 0.043 * Math.max(0, 1 - 7 * Math.abs(u - cycle));
          if (i > 0) {
            xyz.setXYZ(v++, d * c - s * w, y, d * s + c * w);
            xyz.setXYZ(v++, d * c + s * w, y, d * s - c * w);
          }
          if (i < steps) {
            xyz.setXYZ(v++, d * c + s * w, y, d * s - c * w);
            xyz.setXYZ(v++, d * c - s * w, y, d * s + c * w);
          }
        }
        for (let i = 0; i <= rim; i++) {
          const angle = i * 2 * Math.PI / rim, u = Math.cos(angle), l = Math.sin(angle);
          const x = c * r + u * (0.08 + cycle * 0.38), z = s * r + l * (0.08 + cycle * 0.38), w = 0.055 * (1 - cycle);
          if (i > 0) {
            xyz.setXYZ(v++, x, 0.038, z);
            xyz.setXYZ(v++, x + w * u, 0.038, z + w * l);
          }
          if (i < rim) {
            xyz.setXYZ(v++, x + w * u, 0.038, z + w * l);
            xyz.setXYZ(v++, x, 0.038, z);
          }
        }
      }
      xyz.needsUpdate = true;
    }
    return { m, seek };
  }
  let fountain, active = false;
  return (t, show = true) => {
    var _a, _b;
    if (!show && !active) return;
    active = show;
    if (show && site.fountain) fountain != null ? fountain : fountain = water();
    if (fountain) {
      fountain.m.visible = show;
      if (show) fountain.seek(t);
    }
    const breeze = 0.68 + 0.32 * Math.sin(1.52 * t);
    for (const pos of buffers) (_a = pos.clearUpdateRanges) == null ? void 0 : _a.call(pos);
    for (const { pos, from, to, knots, dx, dz } of bands) {
      for (const { i, x, y, z, hem, bow, phase } of knots) {
        const wave = show ? breeze * (0.78 * Math.sin(4.27 * t + phase) + 0.22 * Math.sin(7.85 * t + 1.3 * phase)) : 0;
        const curl = 0.72 * wave;
        pos.array[i] = x + hem * Math.sin(curl) * dx;
        pos.array[i + 1] = y + bow * 0.134 * wave + hem * (1 - Math.cos(curl));
        pos.array[i + 2] = z + hem * Math.sin(curl) * dz;
      }
      (_b = pos.addUpdateRange) == null ? void 0 : _b.call(pos, from, to - from);
    }
    for (const pos of buffers) pos.needsUpdate = true;
  };
};
