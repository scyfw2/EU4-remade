"use strict";
window.GloryUpgradeSigns = function(T, { root, kind, special, field, fresh, fronts, ground, level, approaches }) {
  const pi = Math.PI, clamp = (x) => Math.max(0, Math.min(1, x));
  const ease = (x) => (x = clamp(x), x * x * (3 - 2 * x));
  const props = [], ink = new T.Color();
  const red = 12926503, white = 16639150, oak = 7819577, honey = 11895115, iron = 3288617;
  function support(x, z, floor) {
    var _a, _b, _c;
    if (kind === "port") return floor;
    const earth = (_a = ground == null ? void 0 : ground(x, z)) != null ? _a : field ? 0.065 : 0;
    if (field) return earth;
    if (floor != null) return Math.max(floor, earth);
    const probe = new T.Raycaster(new T.Vector3(x, 0.69, z), new T.Vector3(0, -1, 0));
    return Math.max(earth, (_c = (_b = probe.intersectObjects(fresh.children)[0]) == null ? void 0 : _b.point.y) != null ? _c : earth);
  }
  function place(x, z, yaw, floor) {
    const badge = props.length === 0, c = Math.cos(yaw), s = Math.sin(yaw);
    const xyz = [], colors = [];
    function face(paint, a, b, d, e) {
      ink.setHex(paint);
      for (const p of e ? [a, b, d, a, d, e] : [a, b, d]) {
        xyz.push(...p);
        colors.push(ink.r, ink.g, ink.b);
      }
    }
    function timber(paint, u, y, v, w, h, d, spread = 0) {
      const rim = (j, k) => [u + j * w / 2, y, v + spread + k * d / 2];
      const bot = [rim(-1, 1), rim(1, 1), rim(1, -1), rim(-1, -1)];
      const top = bot.map(([X, Y, Z]) => [X, Y + h, Z - spread]);
      for (let i = 0; i < 4; i++) {
        const n = (i + 1) % 4;
        face(paint, bot[i], bot[n], top[n], top[i]);
      }
      face(paint, ...top);
      face(paint, ...bot.reverse());
    }
    const feet = [];
    for (const side of [-1, 1]) for (const f of [-1, 1]) {
      const u = side * 1.57, v = f * 0.49;
      const h = support(x + c * u + s * v, z - s * u + c * v, floor);
      feet.push({ u, f, h });
    }
    const base = Math.max(...feet.map((p) => p.h));
    for (const { u, f, h } of feet) {
      const low = h - base - 0.08;
      timber(oak, u, low, -f * 0.13, 0.19, 1.58 - low, 0.165, f * 0.62);
      timber(iron, u, 1.2, f * 0.206, 0.115, 0.115, 0.06);
    }
    timber(honey, 0, 0.56, 0, 3.29, 0.16, 0.13);
    timber(oak, 0, 0.77, 0, 4.57, 0.83, 0.27);
    for (const side of [-1, 1]) {
      const point = (u, h, d = 0.15) => [u, h, d * side];
      face(white, point(-2.23, 0.83), point(2.23, 0.83), point(2.23, 1.54), point(-2.23, 1.54));
      for (let i = -2; i <= 2; i++) {
        const a = i * 0.9, pt = (dx, h) => point(a + dx, h, 0.165);
        face(red, pt(-0.41, 0.83), pt(0.01, 0.83), pt(0.41, 1.54), pt(-0.01, 1.54));
      }
      for (const u of [-1.57, 1.57]) timber(iron, u, 1.13, 0.18 * side, 0.12, 0.12, 0.08);
    }
    if (badge) {
      for (const u of [-1.57, 1.57]) {
        timber(oak, u, 1.39, 0, 0.17, 2.63, 0.19);
        timber(honey, u, 3.98, 0, 0.25, 0.1, 0.24);
      }
      timber(honey, 0, 3.69, 0, 3.74, 0.21, 0.24);
      for (const u of [-0.74, 0.74]) timber(iron, u, 3.42, 0, 0.068, 0.32, 0.081);
      timber(oak, 0, 1.74, 0, 2.43, 1.76, 0.21);
      for (const f of [-1, 1]) {
        const p = (u, y, d = 0.16) => [u, 2.62 + y, f * d];
        face(white, p(-1.1, -0.78, 0.12), p(1.1, -0.78, 0.12), p(1.1, 0.78, 0.12), p(-1.1, 0.78, 0.12));
        for (const side of [-1, 1]) {
          const h = (u, y) => p(side * u, y);
          face(iron, h(-0.67, -0.51), h(-0.53, -0.63), h(0.66, 0.46), h(0.5, 0.58));
        }
        face(iron, p(-0.99, 0.27), p(-0.83, 0.11), p(-0.24, 0.55), p(-0.41, 0.72));
        face(iron, p(0.29, 0.71), p(0.33, 0.52), p(0.74, 0.32), p(0.8, 0.47));
        face(iron, p(0.74, 0.32), p(1, 0.09), p(0.8, 0.47));
      }
    } else {
      timber(oak, -1.57, 1.45, 0, 0.125, 2.39, 0.13);
      for (const y of [2.65, 3.56]) timber(white, -1.57, y, 0, 0.16, 0.09, 0.16);
    }
    const tail = xyz.length / 3;
    if (!badge) {
      const p = (u, h) => [u - 1.51, h - 0.14 * u, 0];
      for (let i = 0; i < 4; i++) {
        const a = i * 0.32, b = a + 0.32;
        face(red, p(a, 2.69), p(b, 2.69), p(b, 3.57), p(a, 3.57));
      }
      face(red, p(1.28, 2.69), p(1.95, 2.69), p(1.28, 3.13));
      face(red, p(1.28, 3.13), p(1.95, 3.57), p(1.28, 3.57));
    }
    const g = new T.BufferGeometry(), pos = new T.Float32BufferAttribute(xyz, 3);
    g.setAttribute("position", pos);
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    const mesh = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
    mesh.name = badge ? "Work notice" : "Warning pennant";
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.set(x, base, z);
    mesh.rotation.set(0, yaw, 0, "YXZ");
    root.add(mesh);
    props.push((t) => {
      const delay = badge ? 0 : 0.022;
      const k = ease((t - delay) / 0.083) * ease((1 - t - delay) / 0.087);
      mesh.visible = k > 0;
      if (!mesh.visible) return;
      mesh.scale.setScalar(k);
      mesh.rotation.x = (k - 1) * 0.85;
      if (badge) return;
      for (let i = tail; i < pos.count; i++) {
        const u = pos.getX(i) + 1.51;
        pos.setZ(i, 0.138 * u * Math.sin(t * 29 - u * 3.94));
      }
      pos.needsUpdate = true;
    });
  }
  if (approaches) {
    for (const point of approaches) place(...point);
  } else if (kind === "port") {
    for (const x of [-9.315, 9.315]) place(x, -9.14, 0, 5.7);
  } else if (kind === "farmland") {
    place(...field.plot(0.05, 0.64), 0.16);
    place(...field.plot(0.88, -0.045), 0.58);
  } else if (kind === "stable") {
    place(-3.61, 6.82, 0.04, 0.2);
    place(4.73, 7.1, -0.32, 0.21);
  } else if (kind === "industry") {
    place(-4.9, 13.92, 0.11);
    place(4.83, 14.54, -0.29);
  } else if (special) {
    for (const x of [-5, 5]) {
      let edge = fronts[0].z + 3;
      for (const m of fresh.children) {
        const p = m.geometry.attributes.position;
        for (let j = 0; j < p.count; j++) {
          if (Math.abs(p.getX(j) - x) < 3 && p.getY(j) > 0.55) edge = Math.max(edge, p.getZ(j) + 1.35);
        }
      }
      place(x, edge, x < 0 ? -0.14 : 0.14);
    }
  } else {
    const { bearing, scale } = fresh.userData.site.court;
    const a = fronts[0].yaw - bearing - 0.4, c = Math.cos(bearing), s = Math.sin(bearing);
    const street = (x, z, b) => place(scale * (c * x + s * z), scale * (c * z - s * x), bearing + b, 0.475 * scale);
    const east = Math.sin(a) > 0 ? 1 : -1, south = Math.cos(a) > 0 ? 1 : -1;
    street(0, (level === 2 ? 13.6 : 17.6) * south, (south < 0 ? pi : 0) + Math.sin(a) * south * 0.48);
    if (level === 4) place(c * 26.6 * east, -s * 26.6 * east, bearing + east * 1.32);
    else street(20.46 * east, -0.37 * east, east * 1.27);
  }
  return (t) => {
    for (const sample of props) sample(t);
  };
};
