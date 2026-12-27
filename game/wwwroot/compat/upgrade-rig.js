"use strict";
window.GloryUpgradeRig = function(T, { width, height, hoist = true, pace = 1 }) {
  const root = new T.Group(), ink = new T.Color(), pi = Math.PI;
  const oak = 9462591, bark = 7294002, pine = 11436115, ash = 12885097, iron = 4277059, cord = 7099451, hemp = 12689775;
  const turns = Math.max(2, Math.round(height / 3.7)), pitch = height / turns;
  const bays = Math.max(2, Math.round(width / 4.45)), span = width / bays;
  const xyz = [], rgb = [];
  function finish(parent) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true }));
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    xyz.length = rgb.length = 0;
    return m;
  }
  function beam(paint, a, b, w, n = 4, d = w) {
    const start = new T.Vector3(...a), end2 = new T.Vector3(...b);
    const axis = end2.clone().sub(start).normalize();
    const side = new T.Vector3(0, Math.abs(axis.y) > 0.96 ? 0 : 1, Math.abs(axis.y) > 0.96 ? 1 : 0);
    const u = side.cross(axis).normalize(), v = axis.clone().cross(u);
    const base = [], tip = [], r = n === 4 ? Math.SQRT1_2 : 0.5;
    for (let j = 0; j < n; j++) {
      const theta = (j + 0.5) * 2 * pi / n;
      const off = u.clone().multiplyScalar(w * r * Math.cos(theta)).addScaledVector(v, d * r * Math.sin(theta));
      base.push(start.clone().add(off));
      tip.push(end2.clone().add(off));
    }
    ink.setHex(paint);
    function tri(i, j, k) {
      for (const p of [i, j, k]) {
        xyz.push(p.x, p.y, p.z);
        rgb.push(ink.r, ink.g, ink.b);
      }
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      tri(base[i], base[j], tip[j]);
      tri(tip[j], tip[i], base[i]);
      if (i > 0 && j) {
        tri(base[0], base[j], base[i]);
        tri(tip[0], tip[i], tip[j]);
      }
    }
  }
  const horizontal = (color, x1, x2, y, z, depth, h) => beam(color, [x1, y, z], [x2, y, z], depth, 4, h);
  const end = width / 2;
  const steps = [];
  function mark(p) {
    steps.push([p, xyz.length / 3]);
  }
  for (let row = 0; row < turns; row++) {
    const y = row * pitch, h = y + pitch;
    const joint = (fraction) => mark((row + fraction) / turns);
    for (let i = 0; i <= bays; i++) {
      const x = i * span - end;
      for (const z of [0.11, 1.21]) {
        if (!row) beam(bark, [x, 0, z], [x, 0.17, z], 0.43);
        beam((i + row) % 2 ? oak : bark, [x, y, z], [x, h, z], 0.192);
        beam(hemp, [x, h - 0.58, z], [x, h - 0.36, z], 0.287, 7);
      }
      beam(bark, [x, h - 0.25, -0.07], [x, h - 0.25, 1.43], 0.21);
      joint(0.035 + 0.27 * i / bays);
    }
    for (const z of [0.1, 1.22]) horizontal(oak, -end - 0.21, end + 0.21, h - 0.44, z, 0.22, 0.23);
    joint(0.36);
    for (let i = 0; i < bays; i++) {
      const l = i * span - end, r = l + span;
      const a = (row + i) % 2 ? l : r, b = a === l ? r : l;
      beam(pine, [a, y + 0.09, 1.35], [b, h - 0.45, 1.35], 0.147);
      if (!i || i === bays - 1) beam(oak, [b, y + 0.1, 1.48], [a, h - 0.46, 1.48], 0.123);
      joint(0.39 + 0.24 * (i + 1) / bays);
    }
    const lx = -end + 0.34;
    for (const s of [0, 0.73]) beam(oak, [lx + s, y, 1.74], [lx + s + 0.92, h, 1.58], 0.1);
    const rungs = Math.floor(pitch / 0.44);
    for (let k = 1; k <= rungs; k++) {
      const f = k / (rungs + 1), x = lx + f * 0.92;
      horizontal(ash, x, x + 0.73, y + f * pitch, 1.74 - 0.16 * f, 0.092, 0.081);
    }
    joint(0.69);
    for (let j = 0; j < 3; j++) {
      horizontal([pine, ash, oak][j], -end - 0.19, end + 0.19, h - 0.067, 0.21 + j * 0.444, 0.419, 0.134);
      joint(0.72 + j * 0.078);
    }
    if (row === turns - 1) {
      const last = hoist ? Math.floor(bays / 2) : bays;
      for (let i = 0; i <= last; i++) {
        const x = i * span - end;
        beam(bark, [x, h, 1.21], [x, h + 1.1, 1.21], 0.14);
        if (i) beam(hemp, [x - span, h + 1, 1.21], [x, h + 1, 1.21], 0.068);
      }
    }
    joint(0.98);
  }
  const frame = finish(root);
  let mast, wheel, line, sling, bricks, firstBrick;
  const arm = 4.15, top = 3.65, drum = 0.69, hook = 1.87;
  if (hoist) {
    mast = new T.Group();
    mast.position.set(-1.8, height, 0.7);
    root.add(mast);
    beam(bark, [0, 0, 0], [0, 4.08, 0], 0.395);
    for (const y of [0.21, 1.17, 3.33, 3.94]) beam(iron, [0, y, 0], [0, y + 0.13, 0], 0.47);
    horizontal(oak, -0.78, arm + 0.26, top - 0.24, 0, 0.31, 0.31);
    beam(pine, [0.06, 0.81, 0], [3.23, top - 0.33, 0], 0.241);
    for (const x of [0, arm]) {
      beam(iron, [x, top, -0.2], [x, top, 0.2], 0.55, 10);
      beam(ash, [x, top, -0.215], [x, top, 0.215], 0.3, 8);
    }
    beam(cord, [0, top + 0.25, 0], [arm, top + 0.25, 0], 0.073);
    beam(cord, [-0.25, top, 0], [-drum, 1.04, 0], 0.073);
    beam(iron, [0, 1.07, -0.63], [0, 1.07, 0.82], 0.161, 8);
    finish(mast);
    beam(oak, [0, 0, -0.42], [0, 0, 0.42], drum * 2, 12);
    for (let i = 0; i < 8; i++) {
      const a = i * pi / 4, b = a + pi / 4;
      const p = (t) => [0.88 * Math.cos(t), 0.88 * Math.sin(t), 0.49];
      beam(bark, p(a), p(b), 0.102);
      beam(pine, [0, 0, 0.49], p(a), 0.086);
    }
    beam(iron, [0, 0, 0.45], [0, 0, 0.6], 0.28, 8);
    beam(ash, [0.81, 0, 0.47], [0.81, 0, 0.81], 0.117);
    wheel = finish(mast);
    wheel.position.set(0, 1.07, 0);
    beam(cord, [0, 0, 0], [0, -1, 0], 0.088);
    line = finish(mast);
    line.position.set(arm, top, 0);
    horizontal(bark, -0.96, 0.96, 0.1, 0, 0.74, 0.2);
    for (const side of [-1, 1]) {
      const x = side * 0.84;
      beam(ash, [x, 0.22, -0.43], [x, 0.22, 0.43], 0.116);
      for (const z of [-0.365, 0.365]) {
        beam(cord, [x, 0.19, z], [0, hook, 0], 0.051);
      }
      horizontal(pine, -0.89, 0.89, 0.4, side * 0.35, 0.067, 0.18);
    }
    firstBrick = xyz.length;
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 3; i++) {
        horizontal([11096631, 12219988, 9850170][(j + i) % 3], -0.705 + 0.475 * i, -0.25 + 0.475 * i, 0.33 + j * 0.217, 0, 0.602, 0.204);
      }
    }
    bricks = new Float32Array(xyz.slice(firstBrick));
    beam(iron, [0, hook, -0.107], [0, hook, 0.107], 0.274, 8);
    sling = finish(mast);
  }
  function carpenter() {
    const linen = 14010282, vest = 6836292, skin = 11827536, lace = 15129021, leather = 4206117, breeches = 4276288, hat = 4800307;
    const parts = [];
    function joint(x, y) {
      const begin = xyz.length / 3, m = new T.Matrix4();
      parts.push({ begin, m });
      return (a, parent) => {
        const c = Math.cos(a), s = Math.sin(a);
        m.makeRotationZ(a).setPosition(x - c * x + s * y, y - s * x - c * y, 0);
        if (parent) m.premultiply(parent);
        return m;
      };
    }
    const legs = [];
    for (const sign of [-1, 1]) {
      const ankle = -0.142 * sign, z = 0.146 * sign;
      legs.push([xyz.length / 3, sign]);
      beam(leather, [ankle - 0.196, 0.057, z], [ankle + 0.083, 0.057, z], 0.14, 4, 0.114);
      beam(11049857, [ankle, 0.101, z], [ankle - 0.054, 0.52, z], 0.126, 7);
      beam(leather, [ankle, 0.096, z], [ankle - 0.013, 0.204, z], 0.155, 7);
      beam(breeches, [ankle - 0.054, 0.454, z], [-0.062 * sign, 0.892, 0.1 * sign], 0.211, 8);
      beam(3157548, [ankle - 0.045, 0.431, z], [ankle - 0.049, 0.51, z], 0.175, 7);
    }
    beam(breeches, [0, 0.785, 0], [0, 0.986, 0], 0.298, 8, 0.416);
    const waist = joint(0, 0.92);
    beam(linen, [0, 0.93, 0], [-0.128, 1.462, 0], 0.267, 8, 0.366);
    beam(vest, [0, 0.949, 0], [-0.115, 1.404, 0], 0.298, 8, 0.403);
    beam(leather, [0, 0.953, 0], [-0.012, 1.026, 0], 0.31, 8, 0.422);
    beam(9658689, [0.014, 0.85, 0.22], [0.014, 1.011, 0.22], 0.127, 4, 0.174);
    beam(9652530, [-0.135, 1.439, 0], [-0.15, 1.518, 0], 0.226, 7);
    beam(skin, [-0.203, 1.514, 0], [-0.181, 1.744, 0], 0.232, 8);
    beam(6371883, [-0.119, 1.576, 0], [-0.119, 1.737, 0], 0.151, 8, 0.231);
    for (const side of [-1, 1]) {
      beam(skin, [-0.179, 1.587, 0.112 * side], [-0.179, 1.648, 0.112 * side], 0.044, 6);
      beam(leather, [-0.292, 1.645, 0.055 * side], [-0.286, 1.637, 0.067 * side], 0.018);
    }
    beam(skin, [-0.283, 1.626, 0], [-0.336, 1.605, 0], 0.052, 5);
    beam(hat, [-0.19, 1.697, 0], [-0.198, 1.729, 0], 0.534, 12, 0.448);
    beam(hat, [-0.198, 1.72, 0], [-0.224, 1.853, 0], 0.296, 9);
    beam(2697507, [-0.201, 1.73, 0], [-0.211, 1.777, 0], 0.31, 9);
    beam(linen, [-0.122, 1.407, -0.176], [-0.283, 1.115, -0.219], 0.175, 7);
    beam(skin, [-0.283, 1.115, -0.219], [-0.145, 0.993, -0.157], 0.106, 7);
    beam(leather, [-0.18, 1.026, -0.147], [-0.101, 0.977, -0.167], 0.128, 7);
    const shoulder = joint(-0.125, 1.417);
    beam(linen, [-0.125, 1.417, 0.17], [-0.325, 1.155, 0.326], 0.184, 8);
    beam(lace, [-0.261, 1.24, 0.274], [-0.304, 1.184, 0.315], 0.198, 8);
    const elbow = joint(-0.325, 1.155);
    beam(skin, [-0.325, 1.155, 0.326], [-0.586, 1.204, 0.364], 0.113, 7);
    const wrist = joint(-0.586, 1.204);
    beam(leather, [-0.565, 1.2, 0.364], [-0.695, 1.207, 0.37], 0.127, 7);
    horizontal(pine, -0.984, -0.504, 1.207, 0.37, 0.062, 0.064);
    beam(iron, [-0.95, 1.1, 0.37], [-0.95, 1.326, 0.37], 0.113);
    beam(8947846, [-0.95, 1.1, 0.37], [-0.95, 1.13, 0.37], 0.134);
    const worker = finish(root), g = worker.geometry;
    const { position: position2, normal } = g.attributes, bind = position2.clone(), norm = normal.clone();
    position2.setUsage(T.DynamicDrawUsage);
    normal.setUsage(T.DynamicDrawUsage);
    const v = new T.Vector3();
    g.computeBoundingSphere();
    g.boundingSphere.radius += 0.82;
    worker.name = "scaffold carpenter";
    return (t) => {
      var _a, _b;
      worker.visible = t > 0.176 && t < 0.853;
      if (!worker.visible) return;
      const enter = Math.min((t - 0.176) / 0.072, (0.853 - t) / 0.072, 1);
      const climb = 1 - ease(enter * 2);
      worker.material.transparent = climb > 0;
      worker.material.opacity = 1 - climb;
      worker.material.depthWrite = !worker.material.transparent;
      const stride = ease(enter), span2 = 0.48 * (1 - stride);
      worker.position.set(-end + 0.95 + span2, height - 1.19 * climb, 0.84 + 0.93 * climb);
      for (const [j, [start, sign]] of legs.entries()) {
        const until = j ? parts[0].begin : legs[1][0], p = ease(enter * 1.6 - (sign < 0 ? 0.6 : 0));
        for (let k = start; k < until; k++) {
          const y = bind.getY(k), weight = 1 - ease((y - 0.17) / 0.69);
          position2.setXYZ(
            k,
            bind.getX(k) + (0.48 * (1 - p) - span2) * weight,
            y + 0.108 * Math.sin(p * pi) * weight,
            bind.getZ(k)
          );
        }
      }
      const phase = Math.max(0, t - 0.248) * pace / 0.107 % 1;
      const back = enter < 1 ? 0.51 * (1 - stride) : phase < 0.62 ? ease(phase / 0.62) : 1 - ease((phase - 0.62) / 0.33);
      const chest = waist(-0.089 * back);
      const sleeve = shoulder(-0.17 * back, chest);
      const arm2 = elbow(-0.712 * back, sleeve);
      wrist(-0.278 * back, arm2);
      for (const [i, { begin, m }] of parts.entries()) {
        const stop = (_b = (_a = parts[i + 1]) == null ? void 0 : _a.begin) != null ? _b : bind.count;
        for (let k = begin; k < stop; k++) {
          v.fromBufferAttribute(bind, k).applyMatrix4(m).toArray(position2.array, k * 3);
          v.fromBufferAttribute(norm, k).transformDirection(m).toArray(normal.array, k * 3);
        }
      }
      position2.needsUpdate = normal.needsUpdate = true;
    };
  }
  const work = carpenter();
  function ease(x) {
    x = Math.max(0, Math.min(1, x));
    return x * x * (3 - 2 * x);
  }
  let previous = 1;
  function payload(load) {
    if (!hoist || previous === load) return;
    previous = load;
    const attr = sling.geometry.attributes.position;
    for (let i = 1; i < bricks.length; i += 3) attr.array[firstBrick + i] = 0.194 + (bricks[i] - 0.194) * load;
    attr.needsUpdate = true;
  }
  function position(lift, sweep) {
    mast.rotation.y = -0.37 * (1 - sweep);
    sling.position.set(arm, lift - height, 0);
    wheel.rotation.z = lift / drum;
    line.scale.y = top - hook - sling.position.y;
  }
  function seek(t) {
    payload(1);
    root.visible = t > 0 && t < 1;
    if (!root.visible) return;
    const f = Math.min(t / 0.178, (1 - t) / 0.146, 1);
    let count = 0;
    for (const [start, n] of steps) {
      if (start > f) break;
      count = n;
    }
    frame.geometry.setDrawRange(0, count);
    work(t);
    if (!hoist) return;
    mast.visible = t > 0.181 && t < 0.856;
    mast.scale.setScalar(Math.max(1e-3, ease(Math.min((t - 0.181) / 0.048, (0.856 - t) / 0.044))));
    const sweep = ease((t - 0.607) / 0.128), land = ease((t - 0.735) / 0.054);
    const lift = (height + 1.24) * ease((t - 0.238) / 0.367) - 1.24 * land;
    position(lift, sweep);
  }
  function cycle(clock, index) {
    const swing = (clock * (1.22 + 0.032 * index) + index * 0.37) % 1;
    work(0.248 + 0.107 * swing / pace);
    if (!hoist) return;
    const q = (clock / 5.8 + index * 0.183) % 1;
    const bell = (a, b, c, d) => ease((q - a) / (b - a)) * ease((d - q) / (d - c));
    const lift = (height + 1.24) * bell(0.322, 0.48, 0.73, 0.918) - 1.24 * bell(0.55, 0.581, 0.64, 0.67);
    position(lift, bell(0.48, 0.55, 0.67, 0.73));
    payload(bell(0.266, 0.328, 0.576, 0.633));
  }
  seek(0);
  return { root, seek, cycle };
};
