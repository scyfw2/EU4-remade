"use strict";
window.GloryQuayBridge = function(T, bank, boats) {
  const { width, level, region, seed, houses = 0, side = 1, inner } = bank;
  const half = width / 2, span = half + 1, high = level >= 4;
  const west = region === "maghreb", east = west || region === "ottoman";
  const stone = east ? 12820855 : 11247756, trim = east ? 15914918 : 14800317;
  const wet = east ? 8415566 : 7366745, shadow = 5261890, iron = 3618359;
  const positions = [], colors = [], tint = new T.Color();
  function face(paint, a, b, c, d) {
    positions.push(...a, ...b, ...c);
    if (d) positions.push(...a, ...c, ...d);
    tint.setHex(paint);
    for (let i = 0; i < (d ? 6 : 3); i++) colors.push(tint.r, tint.g, tint.b);
  }
  function opening(paint, x, y, z, s, w, h, flank = false) {
    const corner = (u, v) => flank ? [x + s * u, y + v, z] : [x, y + v, z - s * u];
    face(paint, corner(-w / 2, 0), corner(w / 2, 0), corner(w / 2, h), corner(-w / 2, h));
  }
  function block(paint, x, y, z, w, h, d) {
    const left = x - w * 0.5, right = x + w * 0.5, near = z + d * 0.5, far = z - d * 0.5;
    const row = (t) => [[left, t, near], [right, t, near], [right, t, far], [left, t, far]];
    const b = row(y), a = row(y + h);
    for (let j = 0; j < 4; j++) face(paint, b[j], b[(j + 1) % 4], a[(j + 1) % 4], a[j]);
    face(paint, ...a);
  }
  const radius = half - 0.53, segments = 13;
  const spring = -Math.min(4, radius + 0.32), foot = -5.75;
  const crown = (x) => 0.04 + 0.21 * (1 - x * x / (span * span));
  function arch(i) {
    const a = Math.PI * (i / segments - 0.5), s = Math.sin(a), c = Math.cos(a);
    return { x: radius * s, y: spring - (spring + 0.35) * c, u: (radius + 0.39) * s, v: spring - (spring - 0.05) * c };
  }
  for (let i = 0; i < segments; i++) {
    const a = arch(i), b = arch(i + 1), key = i === 6;
    face(shadow, [a.x, a.y, -1.98], [b.x, b.y, -1.98], [b.x, b.y, 1.98], [a.x, a.y, 1.98]);
    for (const s of [-1, 1]) {
      const z = s * 1.96, j = s * (key ? 2.1 : 1.99);
      const quad = (color, l, r, u, v) => s > 0 ? face(color, l, r, u, v) : face(color, r, l, v, u);
      quad(i % 2 ? stone : trim, [a.x, a.y, j], [b.x, b.y, j], [b.u, b.v, j], [a.u, a.v, j]);
      quad(wet, [a.u, a.v, z], [b.u, b.v, z], [b.u, crown(b.u), z], [a.u, crown(a.u), z]);
    }
  }
  for (const s of [-1, 1]) {
    block(wet, s * (half - 0.26), foot, 0, 0.54, spring - foot + 0.02, 4.02);
    block(stone, s * (half + 0.43), foot, 0, 1.14, 0.03 - foot, 3.96);
    block(trim, s * (half - 0.26), spring - 0.08, 0, 0.67, 0.17, 4.19);
    block(shadow, s * (half - 0.28), foot, 0, 0.68, 0.67, 4.36);
    for (const z of [-1.9, 1.9]) {
      block(stone, s * half, foot, z, 0.75, 0.72 - foot, 0.65);
      block(trim, s * half, 0.72, z, 0.85, 0.17, 0.78);
      if (high) {
        block(iron, s * half, 0.89, z, 0.15, 0.88, 0.15);
        block(15184984, s * half, 1.77, z, 0.3, 0.38, 0.3);
        block(iron, s * half, 2.15, z, 0.39, 0.12, 0.39);
      }
    }
  }
  const bays = Math.ceil(2 * span);
  for (let i = 0; i < bays; i++) {
    const a = span * (2 * i / bays - 1), b = span * (2 * (i + 1) / bays - 1);
    const p = (x, z, y = 0) => [x, crown(x) + y, z];
    const strip = (color, l, r, dy) => face(color, p(a, r, dy), p(b, r, dy), p(b, l, dy), p(a, l, dy));
    strip(i % 3 === 0 ? 12957343 : 12430999, -1.8, 1.8, 0);
    for (const s of [-1, 1]) {
      const l = s * 1.86 - 0.14, r = l + 0.28;
      face(stone, p(a, r, -0.03), p(b, r, -0.03), p(b, r, 0.51), p(a, r, 0.51));
      face(stone, p(b, l, -0.03), p(a, l, -0.03), p(a, l, 0.51), p(b, l, 0.51));
      strip(trim, l - 0.04, r + 0.04, 0.51);
      if (!i) face(stone, p(a, l), p(a, r), p(a, r, 0.51), p(a, l, 0.51));
      if (i === bays - 1) face(stone, p(b, r), p(b, l), p(b, l, 0.51), p(b, r, 0.51));
    }
  }
  if (level >= 3 && (!inner || inner[side > 0 ? 1 : 0] >= 13)) {
    const stairs = -half + 0.55;
    for (let j = 0; j < 14; j++) {
      const z2 = side * (3.26 + j * 0.51), h = -0.24 - j * 0.346;
      block(j % 3 ? stone : wet, stairs, foot, z2, 1.21, h - foot, 0.53);
      block(trim, stairs, h, z2, 1.23, 0.082, 0.53);
    }
    block(wet, stairs, foot, side * 10.87, 1.36, 0.83, 1.75);
    const first = positions.length;
    const x = -half + 2.26, z = side * 9.8, oak = 7686444, rail = 12422491;
    const ring = (i, size, y) => {
      const f = i * Math.PI / 5;
      return [x + 0.92 * Math.sin(f) * size, y + 0.19 * Math.cos(f) ** 4, z + 3.23 * Math.cos(f) * size];
    };
    for (let j = 0; j < 10; j++) {
      face(oak, ring(j, 0.61, -6.14), ring(j + 1, 0.61, -6.14), ring(j + 1, 1, -5.07), ring(j, 1, -5.07));
      face(rail, ring(j, 1, -5.07), ring(j + 1, 1, -5.07), ring(j + 1, 0.87, -5.07), ring(j, 0.87, -5.07));
      face(shadow, ring(j, 0.87, -5.07), ring(j + 1, 0.87, -5.07), [x, -5.41, z], [x, -5.41, z]);
    }
    for (const t of [-1.81, -0.63, 1.63]) block(rail, x, -5.19, z + t, 1.52, 0.14, 0.29);
    block(11236163, x, -5.32, z + 0.56, 1.1, 0.74, 1.23);
    for (const s of [-1, 1]) block(6309168, x + s * 0.31, -4.58, z + 0.56, 0.11, 0.04, 1.24);
    if (boats) boats.push({
      positions: positions.splice(first),
      colors: colors.splice(first),
      pivot: [x, -bank.deck, z],
      forward: [0, 0, 1]
    });
  }
  function house(i) {
    const x = half + 3.5, z = side * [5, -5, 10][i], variant = (Math.abs(seed | 0) + i) % 3;
    const floors = i === 1 ? 3 : 2, top = floors * 1.44 + 0.38;
    const wall = (west ? [15056775, 16048316, 13211244] : east ? [15981751, 14069377, 16773079] : [14072467, 15062713, 12948340])[variant];
    const roof = east ? 11163708 : [5662325, 11229507, 4278615][variant];
    block(wet, x, -0.44, z, 4.1, 0.85, 3.99);
    block(wall, x, 0.41, z, 3.88, top - 0.41, 3.81);
    block(trim, x, top - 0.16, z, 4.06, 0.22, 4.02);
    for (let j = 0; j < floors; j++) {
      const y = 0.47 + j * 1.44;
      for (const k of [-1, 0, 1]) {
        const door = !j && !k, lo = door ? 0.21 : y + 0.22;
        for (const s of [-1, 1]) {
          const u = x + s * 1.96;
          opening(door ? 6701105 : 3555402, u + s * 0.02, lo, z + k * 1.19, s, door ? 0.78 : 0.48, door ? 1.33 : 0.76);
          if (!door) opening(trim, u + s * 0.025, lo - 0.09, z + k * 1.19, s, 0.62, 0.1);
        }
      }
      for (const s of [-1, 1]) for (const k of [-1, 1])
        opening(4080969, x + k * 0.83, y + 0.22, z + s * 1.95, s, 0.52, 0.78, true);
    }
    if (west) {
      block(11900014, x, top + 0.06, z, 3.91, 0.05, 3.88);
      for (const s of [-1, 1]) {
        block(trim, x + s * 1.9, top + 0.07, z, 0.17, 0.39, 4);
        block(trim, x, top + 0.07, z + s * 1.9, 3.64, 0.39, 0.17);
      }
      block(wall, x + 0.72, top + 0.1, z - 0.7, 1.64, 0.84, 1.46);
      block(4751740, x + 0.72, top + 0.94, z - 0.7, 1.77, 0.11, 1.58);
    } else {
      const y = top + 0.18;
      block(6439480, x, top + 0.06, z, 4.45, 0.12, 4.29);
      const hip = east ? 0.49 : 1.37, h = y + (east ? 0.93 : 1.38);
      for (const s of [-1, 1]) {
        const a = [x + s * 2.23, y, z + s * 2.15], b = [x + s * 2.23, y, z - s * 2.15];
        face(roof, a, b, [x, h, z - s * hip], [x, h, z + s * hip]);
        face(roof, [x - s * 2.23, y, z + s * 2.15], a, [x, h, z + s * hip]);
      }
      if (east) {
        block(8409401, x - 2.14, top - 1.38, z, 0.53, 1.14, 1.9);
        for (const k of [-1, 0, 1]) opening(3622725, x - 2.44, top - 1.17, z + 0.55 * k, -1, 0.39, 0.74);
      } else {
        block(10049606, x + 0.75, y + 0.55, z + 0.92, 0.46, 1.28, 0.55);
        block(stone, x + 0.75, y + 1.83, z + 0.92, 0.55, 0.15, 0.65);
      }
    }
  }
  const root = new T.Group(), geometry = new T.BufferGeometry();
  for (let i = 0; i < Math.min(3, houses); i++) {
    const start = positions.length / 3;
    const t = side * [5, -5, 10][i], pose = GloryRiverBends.pose(bank, t, 3.5);
    house(i);
    const c = Math.cos(pose.yaw), s = Math.sin(pose.yaw);
    for (let j = start * 3; j < positions.length; j += 3) {
      const x = positions[j] - half - 3.5, z = positions[j + 2] - t;
      positions[j] = pose.x + c * x + s * z;
      positions[j + 2] = pose.z - s * x + c * z;
    }
    if (level === 4 + i) root.userData.extension = { start, end: positions.length / 3, ...GloryRiverBends.pose(bank, t, 1.26) };
  }
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mesh = new T.Mesh(geometry, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
  mesh.castShadow = mesh.receiveShadow = true;
  root.add(mesh);
  return root;
};
