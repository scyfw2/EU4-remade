"use strict";
window.GloryRoofPost = (() => {
  const pi = Math.PI;
  const decks = {
    au: [14.32, -1.46, 0],
    common: [-9.65, -7.48, 0],
    ru: [-20, -0.5, 0.719],
    es: [6.95, -9.51, 0.11],
    tk: [-21.43, -4.6, 1.035],
    eg: [15.97, -2.62, 0.27],
    ca: [-8.15, -3, 0]
  };
  const supports = [-2.92, -1.36, 0.27].flatMap((x) => [-0.78, 0.78].map((z) => [x, z]));
  function centre(item, special, kind) {
    var _a, _b, _c;
    if (kind === "industry" || kind === "factory") return [-15.1, 6, 0];
    if (kind === "stable") return [-8.86, -11.83, 0];
    const code = typeof special === "string" && ((_a = special.match(/^capital_(\w+)\.png$/)) == null ? void 0 : _a[1]);
    if (decks[code]) return decks[code];
    const deck = (_c = (_b = window.GloryAsia) == null ? void 0 : _b.cities[code]) == null ? void 0 : _c.roof;
    if (deck) return deck;
    const site = item.userData.site;
    if (site == null ? void 0 : site.roof) return site.roof;
    if (!(site == null ? void 0 : site.banner)) return;
    const [x, , z] = site.banner, { bearing: b, scale: s } = site.court;
    if (b) return [x, z + s * (s < 0.88 ? 3.96 : 3.89), 0];
    return [x - s * 5.15, z + s * 2.22, 0];
  }
  function fit(mesh, m) {
    const a = mesh.geometry.attributes.position.array;
    const c = Math.cos(m.angle), s = Math.sin(m.angle);
    const feet = supports.map(() => 0);
    let top = 0;
    for (let j = 0; j < a.length; j += 9) {
      const x0 = a[j] - m.x, x1 = a[j + 3] - m.x, x2 = a[j + 6] - m.x;
      if (Math.min(x0, x1, x2) > 3.36 || Math.max(x0, x1, x2) < -3.36) continue;
      const z0 = a[j + 2] - m.z, z1 = a[j + 5] - m.z, z2 = a[j + 8] - m.z;
      if (Math.min(z0, z1, z2) > 3.36 || Math.max(z0, z1, z2) < -3.36) continue;
      const x = x0 * c - z0 * s, z = x0 * s + z0 * c;
      const u = x1 * c - z1 * s - x, v = x1 * s + z1 * c - z, r = x2 * c - z2 * s - x, t = x2 * s + z2 * c - z;
      if (Math.max(0, u, r) + x < -3.15 || Math.min(0, u, r) + x > 0.48 || Math.max(0, v, t) + z < -0.95 || Math.min(0, v, t) + z > 0.95) continue;
      const det = u * t - r * v;
      if (Math.abs(det) < 1e-6) continue;
      const h = a[j + 1], dy = a[j + 4] - h, dh = a[j + 7] - h;
      for (let i = 0; i < supports.length; i++) {
        const dx = supports[i][0] - x, dz = supports[i][1] - z;
        const l = (dx * t - dz * r) / det, k = (dz * u - dx * v) / det;
        if (l >= -1e-5 && k >= -1e-5 && l + k <= 1.00001) feet[i] = Math.max(feet[i], h + l * dy + k * dh);
      }
      if (Math.max(h, h + dy, h + dh) <= top) continue;
      let p = [[x, z, h], [x + u, z + v, h + dy], [x + r, z + t, h + dh]];
      for (const [axis, edge, dir] of [[0, -3.15, 1], [0, 0.48, -1], [1, -0.95, 1], [1, 0.95, -1]]) {
        const q = [];
        let last = p.at(-1);
        for (const next of p) {
          const b = (last[axis] - edge) * dir, d = (next[axis] - edge) * dir;
          if (b < 0 !== d < 0) q.push(last.map((n, i) => n + (next[i] - n) * b / (b - d)));
          if (d >= 0) q.push(next);
          last = next;
        }
        p = q;
      }
      for (const vertex of p) top = Math.max(top, vertex[2]);
    }
    m.y = top + 0.18;
    m.supports = feet.map((y) => m.y - y + 0.08);
    return m;
  }
  const terraces = {
    //                             centre X, Z, yaw, local X, Z, height, wind
    "capital_fr.png": [-8.4, -10.83, -0.14, -6.38, 4.31, 8.54, 1],
    // Les Invalides
    "capital_pu.png": [-8.63, -14.05, 0.09, -5.25, 4.38, 8.16, 1.13],
    // Französischer Dom
    "capital_gb.png": [-6.23, -11.57, -0.05, -7.8, -2.41, 7.79, 1.14],
    // St Paul's
    "capital_it.png": [-8.62, -10.24, 0.29, -6.32, 5.67, 12.38, 1.1]
    // St Peter's
  };
  function landmark(special, k) {
    if (special === "capital_us.png") {
      return {
        x: -17.52 * k,
        z: 0.08 * k,
        y: 4.15 * k + 0.18,
        angle: pi,
        width: 0.84,
        breeze: pi + 0.32,
        supports: supports.map(() => 0.26)
      };
    }
    const row = terraces[special];
    if (!row) return;
    const [ox, oz, a, u, v, h, wind] = row, c = Math.cos(a), s = Math.sin(a);
    return {
      x: (ox + c * u + s * v) * k,
      z: (oz - s * u + c * v) * k,
      y: h * k + 0.18,
      angle: pi + a,
      lean: -pi / 4,
      width: 0.87,
      breeze: pi + wind
    };
  }
  function mast(item, special, mesh, kind) {
    const socket = landmark(special, item.scale.x);
    if (socket) return socket;
    const deck = centre(item, special, kind);
    if (!deck) return;
    const [x, z, b] = deck, k = item.scale.x, a = item.rotation.y, c = Math.cos(a), s = Math.sin(a);
    const side = x * c + z * s, angle = a + b + (side < 0 ? pi : 0);
    return fit(mesh, {
      x: k * side + 1.335 * Math.cos(angle),
      z: k * (z * c - x * s) - 1.335 * Math.sin(angle),
      angle
    });
  }
  function frame(T, m) {
    const xyz = [], colours = [], c = new T.Color();
    function quad(color, a, b, d, e) {
      c.setHex(color);
      for (const v of [a, b, d, a, d, e]) {
        xyz.push(...v);
        colours.push(c.r, c.g, c.b);
      }
    }
    function box(color, x, X, y, Y, z, Z) {
      const a = [x, y, z], b = [X, y, z], d = [X, y, Z], e = [x, y, Z];
      const f = [x, Y, z], g2 = [X, Y, z], h = [X, Y, Z], i = [x, Y, Z];
      quad(color, a, b, d, e);
      quad(color, f, i, h, g2);
      quad(color, a, f, g2, b);
      quad(color, e, d, h, i);
      quad(color, a, e, i, f);
      quad(color, b, g2, h, d);
    }
    const oak = 7818804, iron = 4538427, brass = 13214823;
    if (m.lean) {
      box(11904137, -3.26, 0.58, -0.73, -0.22, -1.08, 1.08);
      box(14734266, -3.32, 0.63, -0.24, -0.08, -1.11, 1.11);
      for (const z of [-0.87, 0.87]) {
        box(12363911, -2.88, -0.25, -1.63, -0.72, z - 0.16, z + 0.16);
        box(13680802, -2.88, 0.16, -1.11, -0.72, z - 0.18, z + 0.18);
      }
    } else {
      supports.forEach(([x, z], i) => {
        const h = m.supports[i];
        box(oak, x - 0.089, x + 0.089, -h, -0.095, z - 0.089, z + 0.089);
        if (h > 0.47) box(iron, x - 0.108, x + 0.108, -h + 0.064, -h + 0.18, z - 0.108, z + 0.108);
      });
    }
    box(oak, -3.15, 0.48, -0.205, 0, -0.95, -0.69);
    box(oak, -3.15, 0.48, -0.205, 0, 0.69, 0.95);
    box(oak, -3.15, -3.04, -0.18, 0, -0.69, 0.69);
    box(oak, -1.34, 0.48, -0.176, -0.1, -0.69, 0.69);
    for (let i = 0; i < 6; i++) {
      const x = -1.34 + i * 0.303;
      box([10777934, 9855292, 9726794][i % 3], x, x + 0.292, -0.11, 0, -0.69, 0.69);
    }
    if (m.lean) {
      box(iron, -0.31, 0.34, 0, 0.07, -0.35, 0.35);
      for (const z of [-0.235, 0.235]) {
        box(5851448, -0.19, 0.22, 0.07, 0.33, z - 0.058, z + 0.058);
        box(brass, -0.075, 0.075, 0.127, 0.264, z - 0.084, z + 0.084);
      }
    } else {
      const ring = [
        [0.17, 4e-3],
        [0.302, 4e-3],
        [0.302, 0.072],
        [0.22, 0.083],
        [0.22, 0.24],
        [0.258, 0.246],
        [0.258, 0.312],
        [0.24, 0.34],
        [0.17, 0.34],
        [0.17, 4e-3]
      ];
      const metals = [iron, iron, brass, 5590082, iron, brass, 10911824, iron, 2301724];
      const at = ([r, y], i) => [r * Math.sin(i * pi / 6), y, r * Math.cos(i * pi / 6)];
      for (let j = 0; j < metals.length; j++) for (let i = 0; i < 12; i++) {
        const a = ring[j], b = ring[j + 1];
        quad(metals[j], at(a, i), at(a, i + 1), at(b, i + 1), at(b, i));
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(colours, 3));
    g.rotateY(m.angle);
    g.translate(m.x, m.y, m.z);
    g.computeVertexNormals();
    const result = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true }));
    result.name = m.lean ? "inclined-flag-bracket" : "roof-flag-platform";
    result.castShadow = result.receiveShadow = true;
    return result;
  }
  function display(T, model, code) {
    var _a, _b;
    let m = landmark("capital_" + code + ".png", 1);
    const roof = (_b = (_a = window.GloryAsia) == null ? void 0 : _a.cities[code]) == null ? void 0 : _b.roof;
    if (roof) {
      const [x, z, b, y] = roof, angle = b + (x < 0 ? pi : 0);
      m = {
        x: x + 1.335 * Math.cos(angle),
        z: z - 1.335 * Math.sin(angle),
        y: y + 0.18,
        angle,
        width: 0.91,
        breeze: angle + 0.36,
        supports: supports.map(() => 0.26)
      };
    }
    if (!m) return;
    model.add(frame(T, m));
    const staff = new T.Group();
    staff.name = "landmark-standard";
    staff.position.set(m.x, m.y, m.z);
    staff.rotation.set(0, m.angle, m.lean || 0, "YXZ");
    const post = new T.Mesh(new T.CylinderGeometry(0.11, 0.15, 8.9, 8), new T.MeshLambertMaterial({ color: 5849384 }));
    post.position.y = 4.45;
    const finial = new T.Mesh(new T.SphereGeometry(0.29, 8, 6), new T.MeshLambertMaterial({ color: 15251284 }));
    finial.position.y = 9.04;
    const shape = new T.PlaneGeometry(1, 1, 16, 8);
    const { uv, position } = shape.attributes;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i), v = 1 - uv.getY(i), span = m.width * u;
      uv.setY(i, v);
      position.setXYZ(
        i,
        0.095 + 8.4 * span,
        8.67 - 4.78 * v + span * (m.lean ? 3.03 : -0.42),
        span * (0.85 + 1.28 * v + Math.sin(1.5 - 6.95 * u - 0.65 * v))
      );
    }
    const map = WatchFoot.standardTexture(T, code);
    const cloth = new T.Mesh(shape, new T.MeshBasicMaterial({ map, side: T.DoubleSide }));
    cloth.material.addEventListener("dispose", () => map.dispose());
    cloth.rotation.y = m.breeze - m.angle;
    staff.add(post, finial, cloth);
    model.add(staff);
  }
  return { mast, frame, display };
})();
