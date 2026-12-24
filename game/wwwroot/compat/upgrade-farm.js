"use strict";
window.GloryUpgradeFarm = function(T, { root, seed, field, detail, ground }) {
  const pi = Math.PI, clamp = (x) => Math.max(0, Math.min(1, x));
  const smooth = (x) => (x = clamp(x), x * x * (3 - 2 * x));
  const work = new T.Group();
  work.name = "Field work";
  root.add(work);
  const { plot, width, depth, a } = field, bed = (a - 0.92) / 2;
  const surface = (x, z) => {
    var _a;
    return (_a = ground == null ? void 0 : ground(x, z)) != null ? _a : 0.065;
  };
  const noise = (i) => {
    const q = Math.sin(i * 83.71 + seed * 0.29) * 5746.17;
    return q - Math.floor(q);
  };
  const point = (s, lateral = 0) => {
    const [x, z] = plot(-s / width, bed + lateral / depth);
    return [x, surface(x, z), z];
  };
  const distance = (t, sower) => width * (sower ? 0.018 + 0.743 * clamp((t - 0.075) / 0.88) : 0.03 + 0.755 * clamp((t - 0.025) / 0.86));
  function path(t, sower) {
    const d = distance(t, sower), lane = sower ? -2.79 : 0;
    const [x, y, z] = point(d, lane), [u, , v] = point(d + 0.12, lane);
    const yaw = Math.atan2(z - v, u - x);
    return { x, y, z, yaw, d };
  }
  function show(m, k) {
    m.visible = k > 0;
    m.material.opacity = k;
    m.material.depthWrite = k >= 1;
  }
  function mesh(label, xyz, rgb, index) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    const mat = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, side: T.DoubleSide });
    const m = new T.Mesh(g, mat);
    m.name = label;
    m.receiveShadow = true;
    work.add(m);
    return m;
  }
  const share = 1.16, spacing = 0.84;
  function furrows() {
    const xyz = [], rgb = [], faces = [], tint = new T.Color();
    const strips = detail ? 132 : 63, sides = 12;
    const top = [0.024, 0.196, 0.122, 0.047], tone = [5847072, 10644288, 8738354, 5978915];
    const start = distance(0, false) + share, end = distance(1, false) + share;
    for (let i = 0; i <= strips; i++) for (let j = 0; j <= sides; j++) {
      const n = i * (sides + 1) + j;
      const lateral = (6 - j) * spacing / 4 + (noise(n + 811) - 0.5) * 0.181;
      const curl = 0.31 * (1 - smooth(i / 5)) * (1 + Math.sin(j * 1.6));
      const [x, y, z] = point(start + (end - start) * i / strips + curl, lateral);
      const h = top[j % 4] + noise(n) * 0.071;
      xyz.push(x, y + h, z);
      tint.setHex(tone[j % 4]).multiplyScalar(0.62 + noise(n + 143) * 0.713).toArray(rgb, n * 3);
      if (i && j) faces.push(n - sides - 2, n - sides - 1, n, n - sides - 2, n, n - 1);
    }
    const soil = mesh("Turned furrows", xyz, rgb, faces);
    return (t) => {
      show(soil, smooth((t - 0.023) / 0.07) * smooth((0.997 - t) / 0.103));
      const rows = Math.floor(strips * clamp((distance(t, false) + share - start) / (end - start)));
      soil.geometry.setDrawRange(0, rows * 6 * sides);
    };
  }
  const turn = furrows();
  function artisan(label, draw) {
    const xyz = [], rgb = [], faces = [], tint = new T.Color();
    const n = detail ? 8 : 5;
    let attr, vertex = 0;
    const axis = new T.Vector3(), u = new T.Vector3(), v = new T.Vector3();
    function rod(col, A, B, r, R = r, w = 1) {
      const [x, y, z] = A, [X, Y, Z] = B;
      axis.set(X - x, Y - y, Z - z).normalize();
      u.set(0, 0, 1);
      if (Math.abs(axis.z) > 0.91) u.set(1, 0, 0);
      v.crossVectors(axis, u).normalize();
      u.crossVectors(v, axis);
      if (!attr) tint.setHex(col);
      const base = vertex;
      for (let k = 0; k < n; k++) {
        const c = Math.cos(2 * pi * k / n) * w, s = Math.sin(2 * pi * k / n);
        const dx = u.x * c + v.x * s, dy = u.y * c + v.y * s, dz = u.z * c + v.z * s;
        if (attr) {
          attr.setXYZ(vertex++, x + r * dx, y + r * dy, z + r * dz);
          attr.setXYZ(vertex++, X + R * dx, Y + R * dy, Z + R * dz);
        } else {
          const i = vertex, j = base + (2 * k + 2) % (2 * n);
          xyz.push(x + r * dx, y + r * dy, z + r * dz, X + R * dx, Y + R * dy, Z + R * dz);
          for (let e = 0; e < 2; e++) tint.toArray(rgb, 3 * vertex++);
          faces.push(i, j, i + 1, i + 1, j, j + 1);
          if (k && k < n - 1) faces.push(base, j, i, base + 1, i + 1, j + 1);
        }
      }
    }
    draw(rod, 0.3, path(0.3, false));
    const m = mesh(label, xyz, rgb, faces), g = m.geometry;
    m.castShadow = true;
    m.frustumCulled = false;
    attr = g.attributes.position;
    attr.setUsage(T.DynamicDrawUsage);
    g.attributes.normal.setUsage(T.DynamicDrawUsage);
    return (t, p, k) => {
      show(m, k);
      if (!m.visible) return;
      m.position.set(p.x, p.y, p.z);
      m.rotation.y = p.yaw;
      vertex = 0;
      draw(rod, t, p);
      attr.needsUpdate = true;
      g.computeVertexNormals();
    };
  }
  const wood = 9656110, ash = 12684369, iron = 4735290;
  function plough(rod, p) {
    const axle = 2.03, r = 0.434;
    const h = (x) => point(p.d + x)[1] - p.y;
    const y = h(axle) + r, H = h(share);
    for (const sign of [-1, 1]) {
      rod(wood, [0.43, 1.31, sign * 0.31], [1.54, y, sign * 0.16], 0.071);
      rod(ash, [0.37, 1.345, sign * 0.31], [0.655, 1.176, sign * 0.28], 0.08);
      rod(wood, [0.985, 0.761, sign * 0.24], [axle, y, sign * 0.134], 0.052);
    }
    rod(iron, [share, H + 0.424, -1.03], [share, H + 0.424, 1.03], 0.083);
    for (const z of [-spacing, 0, spacing]) {
      rod(iron, [share, H + 0.47, z], [share - 0.12, H + 0.045, z], 0.061);
      rod(9670016, [share + 0.18, H + 0.016, z], [share - 0.24, H + 0.164, z], 0.053, 0.138, 1.97);
    }
    const a2 = -p.d / r, N = detail ? 12 : 8;
    const rim = (i) => [axle + r * Math.cos(a2 + i * 2 * pi / N), y + r * Math.sin(a2 + i * 2 * pi / N), 0];
    for (let i = 0; i < N; i++) {
      rod(iron, rim(i), rim(i + 1), 0.058);
      if (!(i % 2)) rod(ash, [axle, y, 0], rim(i), 0.039);
    }
    rod(iron, [axle, y, -0.219], [axle, y, 0.219], 0.092);
  }
  const period = 0.124, release = 0.19;
  function hand(t) {
    const time = Math.min(5.55, Math.max(-0.41, (t - release) / period));
    const phase = (time + 0.44 + 1) % 1;
    const k = smooth((phase - 0.11) / 0.37) * (1 - smooth((phase - 0.6) / 0.38));
    return [0.42 + 0.19 * Math.sin(k * pi), 1.2 + 0.5 * k - 0.171 * Math.sin(pi * k), 0.115 - 0.948 * k];
  }
  function farmer(sower) {
    const leather = 4796712, skin = 13008977, linen = 15655362, vest = sower ? 11557942 : 3756915;
    const breeches = 5327683, straw = sower ? 11892535 : 15449962;
    return artisan(sower ? "Spreading compost" : "Wheel plough", (rod, t, p) => {
      const stride = 1.58, cycle = p.d / stride;
      const hip = (sower ? 0.978 : 1.04) + 0.048 * Math.cos(cycle * pi * 4);
      for (const sign of [-1, 1]) {
        const phase = (cycle + (sign < 0 ? 0.5 : 0)) % 1;
        const swing = clamp((phase - 0.5) * 2);
        const dx = stride * (0.25 - phase + smooth(swing));
        const foot = (sower ? 0.089 : 0.213) + 0.205 * Math.sin(swing * pi) + point(p.d + dx, sower ? -2.79 : 0)[1] - p.y;
        const z = sign * 0.151, knee = [dx * 0.5 + Math.sqrt(Math.max(2e-3, 0.51 ** 2 - ((hip - foot) ** 2 + dx ** 2) / 4)), (hip + foot) * 0.5, z];
        rod(breeches, [0, hip, z * 0.78], knee, 0.139, 0.106);
        rod(7889742, knee, [dx, foot, z], 0.107, 0.079);
        rod(leather, [dx, foot - 0.016, z], [dx * 0.76 + knee[0] * 0.24, foot + 0.18, z], 0.107);
        rod(leather, [dx - 0.088, foot, z], [dx + 0.23, foot - 0.01, z], 0.1, 0.081, 1.15);
      }
      const sway = Math.sin(2 * pi * cycle), lean = sower ? 0.064 : 0.232;
      const shoulder = [lean, hip + 0.642, sway * 0.034], Y = shoulder[1];
      rod(vest, [0, hip - 0.032, 0], shoulder, 0.181, 0.203, 1.34);
      rod(leather, [0, hip - 0.024, 0], [lean * 0.17, hip + 0.073, 0], 0.189, 0.198, 1.38);
      rod(linen, [lean - 0.029, Y - 0.1, 0], [lean + 0.027, Y + 0.068, 0], 0.168, 0.119, 1.19);
      const head = lean + 0.073;
      rod(skin, [head, Y + 0.066, 0], [head, Y + 0.307, 0], 0.108, 0.154);
      rod(leather, [head - 0.081, Y + 0.131, 0], [head - 0.064, Y + 0.325, 0], 0.092, 0.124, 1.25);
      rod(skin, [head + 0.073, Y + 0.17, 0], [head + 0.168, Y + 0.167, 0], 0.053, 0.028);
      rod(straw, [head, Y + 0.273, 0], [head, Y + 0.313, 0], 0.456, 0.475);
      rod(straw, [head, Y + 0.31, 0], [head, Y + 0.49, 0], 0.226, 0.175);
      rod(9521452, [head, Y + 0.314, 0], [head, Y + 0.375, 0], 0.232, 0.211);
      for (const sign of [-1, 1]) {
        const wrist = sower ? sign > 0 ? [0.32, 1.31, 0.31] : hand(t) : [0.492, 1.269, sign * 0.31];
        const elbow = sign > 0 || !sower ? [lean - 0.044, Y - 0.362, 0.358 * sign] : [wrist[0] * 0.43, Y - 0.348 + (wrist[1] - 1.21) * 0.46, -0.34 + Math.min(0, wrist[2]) * 0.41];
        rod(linen, [lean, Y - 0.046, sign * 0.252], elbow, 0.118, 0.102);
        rod(skin, elbow, wrist, 0.081, 0.065);
        rod(leather, [wrist[0] - 0.06, wrist[1], wrist[2]], wrist, 0.082, 0.091);
      }
      if (sower) {
        rod(wood, [0.392, 0.766, 0.225], [0.407, 1.246, 0.213], 0.204, 0.316, 1.24);
        rod(5782567, [0.407, 1.23, 0.213], [0.407, 1.25, 0.213], 0.303, 0.301, 1.25);
        for (const h of [0.912, 1.08, 1.225]) rod(ash, [0.41, h, 0.22], [0.41, h + 0.036, 0.22], 0.24 + 0.216 * (h - 0.78), void 0, 1.25);
        rod(leather, [lean, Y, -0.205], [0.35, 1.219, 0.273], 0.041);
      } else plough(rod, p);
    });
  }
  const push = farmer(false), spread = farmer(true);
  function scatter() {
    const xyz = [], rgb = [], faces = [], tint = new T.Color(), arcs = [];
    function packet(begin, duration, start, end, lift, radius, tone) {
      arcs.push({ begin, duration, start, end, lift, radius });
      tint.setHex(tone);
      const n = xyz.length / 3;
      for (let i = 0; i < 6; i++) {
        tint.toArray(rgb, xyz.length);
        xyz.push(0, 0, 0);
      }
      for (let i = 0; i < 4; i++) {
        const j = n + (i + 1) % 4;
        faces.push(n + 4, j, n + i, n + 5, n + i, j);
      }
    }
    for (let i = 0; i < 6; i++) for (let j = 0; j < (detail ? 22 : 12); j++) {
      const key = i * 51 + j, t = release + i * period + (noise(key) - 0.5) * 0.021;
      const { x, y, z, d, yaw } = path(t, true), c = Math.cos(yaw), s = Math.sin(yaw);
      const [X, Y, Z] = hand(t), start = [x + X * c + Z * s, y + Y, z - X * s + Z * c];
      const end = point(d + 2.34 * (noise(key + 514) - 0.19), 2.29 * noise(key + 962) - 1.12);
      end[1] += 0.177;
      packet(
        t,
        0.067 + 0.023 * noise(key + 314),
        start,
        end,
        0.78 + noise(key + 276) * 0.91,
        0.076 + 0.051 * noise(key + 122),
        [15128999, 14002029, 16115384, 10314798][j % 4]
      );
    }
    for (let j = 0; j < (detail ? 147 : 72); j++) {
      const t = 0.046 + 0.839 * noise(j + 429), d = distance(t, false) + share, l = (j % 3 - 1) * spacing;
      const start = point(d, l), end = point(d - 0.82 * noise(j), l + 0.494 * (noise(j + 65) - 0.5));
      start[1] += 0.078;
      end[1] += 0.194;
      packet(t, 0.053, start, end, 0.43 + 0.56 * noise(j + 568), 0.12 + 0.073 * noise(j + 134), j % 2 ? 8537632 : 12091208);
    }
    const grains = mesh("Flying soil and fertiliser", xyz, rgb, faces), g = grains.geometry;
    grains.frustumCulled = false;
    const pos = g.attributes.position;
    pos.setUsage(T.DynamicDrawUsage);
    return (t) => {
      for (let i = 0; i < arcs.length; i++) {
        const { begin, duration, start, end, lift, radius } = arcs[i];
        const age = (t - begin) / duration, p = Math.min(1, age), n = 6 * i;
        if (p < 0) {
          pos.array.fill(0, n * 3, n * 3 + 18);
          continue;
        }
        const x = start[0] + p * (end[0] - start[0]), z = start[2] + p * (end[2] - start[2]);
        const y = start[1] + p * (end[1] - start[1]) + 4 * p * (1 - p) * lift;
        const settle = smooth((age - 0.85) / 0.26), r = radius * clamp(8 * p) * (1 - 0.52 * settle);
        const rise = r * (1 - 0.66 * settle);
        pos.setXYZ(n, x + r, y, z);
        pos.setXYZ(n + 1, x, y, z + r);
        pos.setXYZ(n + 2, x - r, y, z);
        pos.setXYZ(n + 3, x, y, z - r);
        pos.setXYZ(n + 4, x, y + rise, z);
        pos.setXYZ(n + 5, x, y - rise, z);
      }
      show(grains, smooth((0.996 - t) / 0.1));
      pos.needsUpdate = true;
      g.computeVertexNormals();
    };
  }
  const cast = scatter();
  return (t) => {
    work.visible = t > 0 && t < 1;
    if (!work.visible) return;
    turn(t);
    push(t, path(t, false), smooth((t - 3e-3) / 0.045) * smooth((0.912 - t) / 0.054));
    spread(t, path(t, true), smooth((t - 0.034) / 0.06) * smooth((0.99 - t) / 0.067));
    cast(t);
  };
};
