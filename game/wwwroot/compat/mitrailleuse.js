"use strict";
window.GloryMitrailleuse = (() => {
  const tau = Math.PI * 2, steel = 8687771, black = 2697258, brass = 14395226, copper = 10706995, oak = 6443068, ash = 8680026, iron = 4342087;
  function metalwork(T, carriage) {
    const yAxis = new T.Vector3(0, 1, 0), xAxis = new T.Vector3(1, 0, 0), axis = new T.Vector3();
    const rot = new T.Quaternion(), point = new T.Vector3(), tint = new T.Color();
    let xyz = [], normal = [], colors = [], index = [];
    function add(geometry, color, x, y, z) {
      const { position: p, normal: n } = geometry.attributes, base = xyz.length / 3;
      tint.setHex(color);
      for (let i = 0; i < p.count; i++) {
        point.fromBufferAttribute(p, i).applyQuaternion(rot);
        xyz.push(x + point.x, y + point.y, z + point.z);
        point.fromBufferAttribute(n, i).applyQuaternion(rot);
        normal.push(point.x, point.y, point.z);
        const k = 0.94 + 0.11 * point.y + 0.09 * point.z;
        colors.push(tint.r * k, tint.g * k, tint.b * k);
      }
      for (const i of geometry.index.array) index.push(i + base);
      geometry.dispose();
    }
    function finish(name) {
      const g = new T.BufferGeometry();
      for (const [key, values] of [["position", xyz], ["normal", normal], ["color", colors]])
        g.setAttribute(key, new T.Float32BufferAttribute(values, 3));
      g.setIndex(index);
      const mesh = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true }));
      mesh.name = name;
      mesh.castShadow = mesh.receiveShadow = true;
      carriage.add(mesh);
      xyz = [];
      normal = [];
      colors = [];
      index = [];
      return mesh;
    }
    function box(x, y, z, w, h, d, col) {
      rot.identity();
      add(new T.BoxGeometry(w, h, d), col, x, y, z);
    }
    function beam(a, b, w, d, c) {
      axis.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const length = axis.length();
      rot.setFromUnitVectors(xAxis, axis.normalize());
      add(new T.BoxGeometry(length, w, d), c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    }
    function spindle(a, b, r, c, n = 10, end = r) {
      axis.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const length = axis.length();
      rot.setFromUnitVectors(yAxis, axis.normalize());
      add(new T.CylinderGeometry(end, r, length, n), c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    }
    function horizontal(x1, x2, r, c, y = 31, z = 0, n = 12, end = r) {
      spindle([x1, y, z], [x2, y, z], r, c, n, end);
    }
    function axle(z1, z2, r, c, x = 0, y = 18, n = 12) {
      spindle([x, y, z1], [x, y, z2], r, c, n);
    }
    function rim(inner, outer, depth, color) {
      const section = [
        new T.Vector2(inner, -depth),
        new T.Vector2(outer, -depth),
        new T.Vector2(outer, depth),
        new T.Vector2(inner, depth),
        new T.Vector2(inner, -depth)
      ];
      rot.setFromAxisAngle(xAxis, Math.PI / 2);
      add(new T.LatheGeometry(section, 28), color, 0, 0, 0);
    }
    return { box, beam, spindle, horizontal, axle, rim, finish };
  }
  function build(T) {
    const carriage = new T.Group();
    const { box, beam, horizontal, axle, rim, finish } = metalwork(T, carriage);
    rim(15.5, 17.72, 1.17, oak);
    rim(17.49, 18, 1.34, iron);
    for (let i = 0; i < 12; i++) {
      const t = i * tau / 12, c = Math.cos(t), s = Math.sin(t);
      beam([2 * c, 2 * s, -0.33], [16 * c, 16 * s, 0.35], 1.1, 1.28, i % 3 === 0 ? ash : oak);
      axle(1.09, 1.42, 0.36, steel, 16.53 * c, 16.53 * s, 5);
    }
    axle(-2.7, 2.7, 3.22, oak, 0, 0);
    for (const s of [-1, 1]) {
      axle(s * 2.23, s * 2.98, 3.36, iron, 0, 0);
      axle(s * 2.92, s * 3.61, 2.34, brass, 0, 0);
      axle(s * 3.59, s * 4, 0.95, black, 0, 0, 6);
    }
    const left = finish("spoked-wheel"), right = left.clone();
    right.geometry = left.geometry.clone();
    right.material = left.material.clone();
    carriage.add(right);
    left.position.set(0, 18, 12);
    right.position.set(0, 18, -12);
    right.rotation.x = Math.PI;
    axle(-13, 13, 1.87, iron);
    box(0, 20, 0, 8, 4.2, 18, oak);
    for (const side of [-1, 1]) {
      beam([-38, 1.64, side * 5.7], [-4, 20, side * 7.65], 2.52, 1.86, oak);
      beam([-35, 2.15, side * 5.85], [-5, 18.62, side * 7.55], 0.65, 2, iron);
      beam([-38, 1.42, side * 5.7], [-32.5, 4.34, side * 6], 2.62, 2.08, iron);
      beam([-15, 14.62, side * 7], [-8, 23.8, side * 6.04], 1.68, 1.55, ash);
      box(-4, 23.21, side * 6.25, 15.2, 3.65, 2.9, oak);
      beam([-10.6, 23.67, side * 6.24], [-6.4, 30.75, side * 5.35], 3.88, 1.63, iron);
      beam([2.5, 23.61, side * 6.24], [-5.64, 30.44, side * 5.35], 3.36, 1.65, iron);
      axle(side * 4, side * 7.38, 1.74, brass, -6, 31);
    }
    box(-38, 1.08, 0, 4.91, 2.13, 13.92, iron);
    horizontal(-42, -39.7, 1.05, ash, 1.39);
    finish("field-carriage");
    horizontal(-17, 0.3, 5.19, copper);
    horizontal(-17.4, -15.42, 5.47, brass);
    horizontal(-15.38, -13.98, 5.58, iron);
    horizontal(-2.1, 0.44, 5.53, brass);
    horizontal(-18.55, -17.4, 3.41, iron);
    for (const side of [-1, 1]) {
      horizontal(-20.6, -16.4, 0.88, oak, 31, side * 4);
      horizontal(-20.99, -20.31, 1.1, brass, 31, side * 4);
      box(-8.53, 31, side * 5.04, 6.15, 2.52, 0.58, 8733227);
      for (const x of [-11, -6]) axle(side * 5.3, side * 5.65, 0.43, brass, x, 31, 6);
    }
    box(-8.8, 36, 0, 5.57, 3.95, 3.65, black);
    horizontal(-10.84, -6.76, 5.47, 5522740, 41.27, 0, 16);
    for (const x of [-10.8, -7.2]) {
      horizontal(x - 0.32, x + 0.32, 5.57, brass, 41.27, 0, 16);
      horizontal(x - 0.48, x + 0.48, 3.69, iron, 41.27);
      horizontal(x - 0.63, x + 0.63, 1.41, copper, 41.27);
    }
    horizontal(0, 32, 2.1, black);
    for (let j = 0; j < 6; j++) {
      const t = tau * j / 6, y = 31 + Math.cos(t) * 2.65, z = Math.sin(t) * 2.65;
      horizontal(0.25, 33.93, 1.23, j % 2 ? 7042174 : steel, y, z, 8);
      horizontal(33.92, 34, 0.85, black, y, z, 8);
    }
    for (const x of [0.32, 25.4, 31.45]) {
      horizontal(x, x + 1.7, 4.28, iron);
      horizontal(x + 0.1, x + 0.58, 4.33, steel);
    }
    box(27.8, 35, 0, 2.23, 1.87, 0.74, brass);
    const barrel = finish("cluster");
    carriage.userData = { left, right, barrel, muzzle: new T.Vector3(34, 31, 0) };
    return carriage;
  }
  function elevate(barrel, pitch) {
    barrel.rotation.z = pitch;
    barrel.position.set(
      -6 + 6 * Math.cos(pitch) + 31 * Math.sin(pitch),
      31 + 6 * Math.sin(pitch) - 31 * Math.cos(pitch),
      0
    );
  }
  function pose(group, rollRadians, shotPhase, pitch = 0) {
    const { left, right, barrel, muzzle } = group.userData;
    left.rotation.z = -rollRadians;
    right.rotation.z = rollRadians;
    if (pitch) {
      elevate(barrel, pitch);
      muzzle.set(-6 + 40 * Math.cos(pitch), 31 + 40 * Math.sin(pitch), 0);
    } else {
      if (barrel.rotation.z) elevate(barrel, 0);
      barrel.position.x = -1.6 * shotPhase;
      muzzle.set(34 + barrel.position.x, 31, 0);
    }
  }
  function disable(group, path, t) {
    const { left, right, barrel } = group.userData;
    const { blast, spin, spent, dir } = path;
    const side = spin > 0 ? 1 : -1;
    const roll = Math.min(1, t * 1.74);
    const settle = roll * roll * (3 - 2 * roll);
    const strike = Math.sin(Math.PI * roll);
    const lift = blast ? 6.4 * strike : 0;
    const travel = spent ? 0 : blast ? 12 * settle : 0.67 * strike;
    const { x, y, z } = path.piece;
    group.position.set(x + dir[0] * travel, y + lift, z + dir[2] * travel);
    group.rotation.y = (blast ? 0.23 : 0.018) * strike * side;
    const pitch = -settle * (blast ? 0.64 : spent ? 0.18 : 0.11) - 0.16 * strike;
    elevate(barrel, pitch);
    if (!blast) return;
    const wheel = side > 0 ? left : right;
    const tip = Math.min(1, Math.max(0, (t - 0.22) / 0.65));
    const fall = tip * tip * (3 - 2 * tip), lean = fall * 1.53;
    wheel.position.set(
      -12 * tip,
      18 * Math.cos(lean) + 4 * Math.sin(lean),
      side * (12 + 27 * fall)
    );
    wheel.rotation.set((side > 0 ? 0 : Math.PI) + side * lean, 0, side * tip * 1.23);
  }
  function restore(group) {
    const { left, right, barrel } = group.userData;
    group.rotation.y = 0;
    barrel.position.set(0, 0, 0);
    barrel.rotation.z = 0;
    left.position.set(0, 18, 12);
    right.position.set(0, 18, -12);
    left.rotation.set(0, 0, 0);
    right.rotation.set(Math.PI, 0, 0);
  }
  return { build, pose, metalwork, disable, restore };
})();
