window.WatchSite = function(T, group, nation, paintMeshes) {
  "use strict";
  var _a;
  const site = group.userData.site;
  if (!site) return null;
  const { sin, cos } = Math, clamp = (x) => Math.max(0, Math.min(1, x));
  const updates = [];
  const add = (g, m, p) => {
    const a = new T.Mesh(g, m);
    a.position.set(...p);
    a.castShadow = a.receiveShadow = true;
    group.add(a);
    return a;
  };
  if (site.banner) {
    const [x, y, z] = site.banner;
    add(new T.CylinderGeometry(0.071, 0.107, 4, 8), new T.MeshLambertMaterial({ color: 7426354 }), [x, y + 1.84, z]);
    add(new T.SphereGeometry(0.168, 8, 6), new T.MeshPhongMaterial({ color: 16435555 }), [x, y + 3.85, z]);
    const silk = WatchFoot.standardTexture(T, nation);
    const cloth = new T.MeshLambertMaterial({ map: silk, side: T.DoubleSide });
    cloth.addEventListener("dispose", () => silk.dispose());
    const geom = new T.PlaneGeometry(1, 1, 24, 8), a = geom.attributes.position;
    a.setUsage(T.DynamicDrawUsage);
    geom.boundingSphere = new T.Sphere(new T.Vector3(1.7, -1.25, 0), 4);
    for (let i = 0; i < a.count; i++) geom.attributes.uv.setY(i, 1 - geom.attributes.uv.getY(i));
    const flag = add(geom, cloth, [x, y + 3.62, z]);
    updates.push((t, shock, open) => {
      flag.position.y = y + 1.96 + 1.66 * open;
      flag.scale.x = 0.08 + 0.92 * open;
      for (let u = 0; u <= 24; u++) {
        const f = u / 24, phase = 4.61 * t - 7.4 * f, wind = sin(phase) + 0.27 * sin(phase * 2.24 - t);
        for (let v = 0; v <= 8; v++) {
          const d = v / 8;
          a.setXYZ(
            v * 25 + u,
            f * (3.48 - 0.12 * wind),
            -2.05 * d - 0.31 * f + 0.13 * f * wind + shock * 0.34 * f,
            f * (0.48 * wind + 0.21 * cos(phase - 2 * d) - 0.39) + shock * 0.42 * f * sin(phase * 3)
          );
        }
      }
      a.needsUpdate = true;
      geom.computeVertexNormals();
    });
  }
  if (site.stacks) {
    const c = document.createElement("canvas");
    c.height = c.width = 96;
    const ctx = c.getContext("2d");
    for (let i = 0; i < 17; i++) {
      const x = 48 + Math.sin(i * 7) * i * 1.27, y = 48 + Math.cos(i * 7) * i * 1.14;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, 22 + i * 0.23);
      grad.addColorStop(0, "rgba(255,255,255,.35)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 96, 96);
    }
    const haze = new T.CanvasTexture(c);
    site.stacks.forEach(([x, y, z], i) => {
      for (let j = 0; j < 13; j++) {
        const mat = new T.SpriteMaterial({ map: haze, depthWrite: false, transparent: true, color: j % 2 ? 9143420 : 6709083 });
        if (!i && !j) mat.addEventListener("dispose", () => haze.dispose());
        const particle = new T.Sprite(mat);
        group.add(particle);
        updates.push((t, shock, open) => {
          const a = (t / 4 + j / 13 + i * 0.21) % 1, s = 2.2 + 6.9 * a, dx = sin(2.64 * t - 6 * a + i) * a;
          particle.position.set(x + 7.7 * a * a + dx + a * shock, y + 0.13 + a * 10.6, z - 1.56 * a + 0.53 * dx);
          mat.opacity = 0.43 * clamp(15 * a) * (1 - a) ** 1.44 * open;
          mat.rotation = j * 2.39 + t * 0.28;
          particle.scale.set(s, s * 1.32, 1);
        });
      }
    });
  }
  for (const [n, h] of (site.horses || []).entries()) {
    const serial = (_a = h.serial) != null ? _a : n;
    const c = cos(h.yaw), s = sin(h.yaw), size = h.size, parts = [];
    for (const mesh of paintMeshes || group.children) {
      const key = mesh.userData.paint, end = h.to.get(key), start = h.from.get(key) || 0;
      if (!end || end === start) continue;
      const pos = mesh.geometry.attributes.position, base = pos.array.slice(start, end);
      pos.setUsage(T.DynamicDrawUsage);
      const joints = [];
      for (let i = 0; i < base.length; i += 3) {
        const dx = (base[i] - h.x) / size, dz = (base[i + 2] - h.z) / size;
        const x = c * dx - s * dz, y = base[i + 1] / size;
        const neck = clamp((x - 0.84) * 1.1) * clamp((y - 2.88) * 1.6 + (x - 1.31) * 1.87);
        const tail = clamp((-x - 1.81) * 2.8) * clamp((3.46 - y) / 2.5);
        if (neck || tail) joints.push({ i, x: x - 0.88, y: y - 3.04, neck, tail });
      }
      if (joints.length) parts.push({ pos, start, base, joints });
    }
    updates.push((t, shock) => {
      const phase = t * (1.87 + 0.16 * serial) + serial * 4.39;
      const nod = h.grazing ? 0.065 * (sin(phase) + 1) + 0.54 * shock : 0.097 * sin(phase) + 0.15 * shock;
      const a = sin(nod), b = cos(nod) - 1;
      const swish = sin(phase * 2.51) * (0.22 + 0.74 * shock + 0.58 * Math.max(0, sin(phase * 1.34)) ** 6);
      for (const { pos, start, base, joints } of parts) {
        for (const { i, x, y, neck, tail } of joints) {
          const dx = (x * b - y * a) * neck * size, dy = (x * a + y * b) * neck * size;
          const dz = (tail * swish + neck * 0.089 * sin(phase * 0.73)) * size;
          pos.array[start + i] = base[i] + dx * c + dz * s;
          pos.array[start + i + 1] = base[i + 1] + dy;
          pos.array[start + i + 2] = base[i + 2] + dz * c - dx * s;
        }
        pos.needsUpdate = true;
      }
    });
  }
  let last = -1, lastOpen = -1;
  return (t, mode, open = 1) => {
    if (last === t && lastOpen === open) return;
    last = t;
    lastOpen = open;
    const start = mode === "bombard" ? [3.45, 4.35, 8.1] : mode === "counter" ? [3.45, 4.35, 6.6, 7.35] : mode === "cavalry" ? [4.65, 6.04] : mode === "infantry" ? [4.55, 6.31, 9.07] : [];
    let shock = 0;
    for (const time of start) {
      const a = t - time;
      if (a >= 0 && a < 1.76) shock = Math.max(shock, Math.min(1, a * 7) * Math.exp(-1.85 * a));
    }
    for (const run of updates) run(t, shock, open);
  };
};
