"use strict";
window.GloryArtillery = (() => {
  const tau = 2 * Math.PI;
  const add = (p, d, s = 1) => [p[0] + d[0] * s, p[1] + d[1] * s, p[2] + d[2] * s];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (v) => {
    const n = Math.hypot(...v);
    return v.map((k) => k / n);
  };
  const sides = (n, fn) => Array.from({ length: n }, (_, i) => fn(tau * i / n));
  const stock = 7358271, wood = 9528409, green = 4682860, jade = 6460812, iron = 3420984, steel = 5855334, band = 9013904, black = 1512986, copper = 10253111, gold = 12754518, bronze = 6636836;
  function build(T, profile) {
    var _a;
    const type = profile.split(".").at(-2);
    const light = type === "light_artillery", siege = type === "siege_artillery", rocket = type === "rocket";
    const scale = light ? 0.359 : siege ? 0.369 : rocket ? 0.314 : 0.333;
    const group = new T.Group(), palette = /* @__PURE__ */ new Map();
    group.name = type;
    const data = group.userData;
    data.scale = scale;
    data.muzzles = [];
    data.wheels = [];
    let xyz = [], rgb = [];
    function face(a, b, c, col, k = 1) {
      if (!palette.has(col)) palette.set(col, new T.Color(col));
      const t = palette.get(col);
      for (const [x2, y, z] of [a, b, c]) {
        xyz.push(x2 * scale, y * scale, z * scale);
        rgb.push(t.r * k, t.g * k, t.b * k);
      }
    }
    function mesh(name, metal = false) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
      g.computeVertexNormals();
      const mat = new T.MeshPhongMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        specular: metal ? 7299140 : 1512211,
        shininess: metal ? 24 : 8
      });
      const m = new T.Mesh(g, mat);
      m.name = name;
      m.receiveShadow = m.castShadow = true;
      group.add(m);
      xyz = [];
      rgb = [];
      return m;
    }
    function skin(a, b, col, gloss = 0) {
      for (let i = 0; i < a.length; i++) {
        const j = (i + 1) % a.length;
        const w = tau * (i + 0.5) / a.length;
        const k = gloss ? 1 + gloss * (Math.max(0, Math.cos(w - 0.85)) ** 23 + Math.max(0, Math.cos(w + 0.85)) ** 23) : 1;
        face(a[i], a[j], b[j], col, k);
        face(a[i], b[j], b[i], col, k);
      }
    }
    function cap(a, col) {
      for (let j = 2; j < a.length; j++) face(a[0], a[j - 1], a[j], col);
    }
    function block(a, b, col) {
      skin(a, b, col);
      cap(a.reverse(), col);
      cap(b, col);
    }
    function circle(p, u, v, r, n) {
      return sides(n, (a) => add(add(p, u, r * Math.cos(a)), v, r * Math.sin(a)));
    }
    function rod(a, b, r, col, end = r, n = 8) {
      const axis = unit(add(b, a, -1)), u = unit(cross(axis, Math.abs(axis[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]));
      const v = cross(axis, u);
      block(circle(a, u, v, r, n), circle(b, u, v, end, n), col);
    }
    function board(x2, y, X, Y, z, h2, w, col, h22 = h2) {
      const [dx2, dy] = unit([X - x2, Y - y, 0]);
      function rib(x3, y2, h3) {
        return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, q]) => [x3 - dy * s * h3 / 2, y2 + dx2 * s * h3 / 2, z + q * w / 2]);
      }
      block(rib(x2, y, h2), rib(X, Y, h22), col);
    }
    function eye(x2, y, z, col) {
      let prev;
      for (let j = 0; j <= 12; j++) {
        const a = j * tau / 12;
        const p = [x2 + 3.7 * Math.cos(a), y, z + 3 * Math.sin(a)];
        if (prev) rod(prev, p, 0.93, col, 0.93, 5);
        prev = p;
      }
    }
    function axle(x2, r, span) {
      rod([x2, r, -span - 2], [x2, r, span + 2], 3.1, iron, 3.1, 12);
      data.axle = { x: x2, r, span };
    }
    function wheel(name, x2, r, z) {
      const m = mesh(name);
      m.position.set(x2 * scale, r * scale, z * scale);
      m.userData.radius = r * scale;
      data.wheels.push(m);
      return m;
    }
    function wheels(x2, r, span) {
      const paint = light ? green : rocket ? 5912885 : 4534325;
      const trim = light ? jade : rocket ? 8738123 : 6440006;
      for (const s of [-1, 1]) {
        const rim = (rr, d) => circle([0, 0, d], [1, 0, 0], [0, 1, 0], rr, 36);
        let a = rim(r - 3.7, 2.1);
        for (const [rr, d, col] of [
          [r - 3.7, -2.1, paint],
          [r - 3.2, -2.5, trim],
          [r - 0.9, -2.5, paint],
          [r, -2.1, steel],
          [r, 2.1, iron],
          [r - 0.9, 2.5, steel],
          [r - 3.2, 2.5, paint],
          [r - 3.7, 2.1, trim]
        ]) {
          const b = rim(rr, d);
          skin(a, b, col);
          a = b;
        }
        for (let i = 0; i < 12; i++) {
          const t = tau * (i + 0.5) / 12;
          const point = (l, d = 0) => [l * Math.cos(t), l * Math.sin(t), s * d];
          rod(point(3.5, 1.2), point(r - 3.1), 1.16, paint, 0.76, 5);
          if (!(i % 2)) rod(point(r - 2, 2.4), point(r - 2, 2.76), 0.62, band, 0.52, 5);
        }
        rod([0, 0, -4.1], [0, 0, 4.1], 4.9, trim, 4.9, 14);
        rod([0, 0, s * 3.6], [0, 0, s * 5.2], 4.2, steel, 3.9, 14);
        rod([0, 0, s * 5.2], [0, 0, s * 6.4], 2.7, light ? band : iron, 2.05, 10);
        wheel("wheel", x2, r, s * span);
      }
    }
    function transport() {
      const xs = siege ? [-25, 36] : [-29.5, 27.5], span = siege ? 23 : 9.25, r = siege ? 7 : 4.25;
      for (const x2 of xs) {
        if (siege) board(x2 - 4, 0, x2 + 4, 0, 0, 4, 41, stock);
        rod([x2, 0, -span], [x2, 0, span], r * 0.22, iron);
      }
      const frame = mesh("transport-axles");
      frame.visible = false;
      const parts = [frame];
      for (const x2 of xs) for (const s of [-1, 1]) {
        const rim = (rr, z) => circle([0, 0, z * r], [1, 0, 0], [0, 1, 0], rr * r, 20);
        let ring = rim(1, -0.26);
        for (const [rr, z, col] of [
          [1, 0.26, iron],
          [0.85, 0.26, steel],
          [0.68, 0.26, wood],
          [0.68, -0.26, stock],
          [0.85, -0.26, wood],
          [1, -0.26, steel]
        ]) {
          const next = rim(rr, z);
          skin(ring, next, col);
          ring = next;
        }
        for (let i = 0; i < 6; i++) {
          const a = tau * i / 6;
          rod([0, 0, 0], [r * 0.74 * Math.cos(a), r * 0.74 * Math.sin(a), 0], r * 0.12, stock, r * 0.1, 5);
        }
        rod([0, 0, -r * 0.36], [0, 0, r * 0.36], r * 0.32, wood, r * 0.32, 10);
        rod([0, 0, s * r * 0.36], [0, 0, s * r * 0.46], r * 0.24, steel, r * 0.19, 8);
        const m = wheel("transport-wheel", x2, r, s * span);
        m.visible = false;
        m.userData.offsetZ = m.position.z;
        parts.push(m);
      }
      data.transport = { parts, radius: r * scale, lift: (siege ? 9 : 2) * scale };
    }
    function carriage() {
      const [tail, front, y] = light ? [-58, 39, 34] : [-67, 38, 38];
      for (const s of [-1, 1]) {
        const z = s * (light ? 7.4 : 10);
        const height = (x2) => 4 + (x2 - tail) * (y - 4) / (front - tail);
        const color = light ? green : stock;
        board(tail, 4, front, y, z, 6, 5.3, color, 13);
        board(tail, 7, front, y + 6, z, 1.2, 5.6, light ? jade : wood);
        board(tail - 2, 3, tail + 12, height(tail + 12), z, 6.4, 6.8, steel, 8.1);
        for (const x2 of [tail + 20, -15, 19, 35]) {
          const h2 = height(x2), d = 8.6 + 5.6 * (x2 - tail) / (front - tail);
          board(x2 - 1.7, h2 - 0.54, x2 + 1.7, h2 + 0.54, z, d, 6.3, x2 === 35 ? iron : steel);
          rod([x2, h2, z + 3 * s], [x2, h2, z + 3.8 * s], 1.1, band, 0.8, 6);
        }
        rod([tail - 2, 3, z], [tail - 7, 3, z], 1.4, steel);
        eye(tail - 8, 3, z, band);
      }
      for (const x2 of [tail + 7, 0, 27]) board(x2 - 3, 4 + (x2 - tail) * 0.292, x2 + 3, 5.8 + (x2 - tail) * 0.292, 0, 5, light ? 17 : 22, light ? green : stock);
      const y0 = light ? 41 : 48;
      rod([22, y0, -15], [22, y0, 15], 3.2, iron, 3.2, 14);
      for (const s of [-1, 1]) {
        const z = s * (light ? 7.4 : 10);
        board(11, light ? 32 : 36, 33, light ? 37 : 42, z, 13, 5.5, light ? green : stock, 14);
        rod([22, y0, z - 3.6], [22, y0, z + 3.6], 4.8, steel, 4.8, 12);
        rod([22, y0, z + s * 3.6], [22, y0, z + s * 4.4], 3.15, band, 2.9, 12);
      }
      axle(26, 24, light ? 17.3 : 19.1);
    }
    function barrel(start, angle, section, loop) {
      const axis = [Math.cos(angle), Math.sin(angle), 0], up = [-axis[1], axis[0], 0];
      const pt = (x2, y, z) => add(add(add(start, axis, x2), up, y), [0, 0, 1], z);
      let last;
      for (const [x2, r, col] of section) {
        const ring = circle(pt(x2, 0, 0), up, [0, 0, 1], r, 32);
        if (last) skin(last, ring, col, col === black ? 0 : 1.32);
        else cap(ring.slice().reverse(), col);
        last = ring;
      }
      cap(last, black);
      const length = Math.max(...section.map((p) => p[0]));
      const exit = pt(length, 0, 0);
      if (!rocket) data.muzzles.push(exit.map((v) => v * scale));
      if (!rocket) {
        const hinge = ((siege ? 16 : 22) - start[0]) / axis[0];
        data.bore = {
          angle,
          hinge: pt(hinge, 0, 0),
          reach: length - hinge,
          loadAngle: siege ? 0.157 : light ? 0.035 : 0.016,
          exit,
          axis
        };
      }
      if (loop) {
        const [a, r] = loop;
        for (const z of [-2.4, 2.4]) {
          let last2;
          for (const [x2, y] of [[a - 6, r - 1], [a - 5, r + 3], [a - 2, r + 4], [a + 4, r + 4], [a + 6, r + 2], [a + 6, r - 1]]) {
            const q = pt(x2, y, z);
            if (last2) rod(last2, q, 1.04, bronze, 1.04, 7);
            last2 = q;
          }
        }
      }
    }
    if (light || !rocket && !siege) {
      carriage();
      data.carriage = mesh("carriage");
      if (light) {
        barrel([-8, 39, 0], 0.066, [
          [-2, 1.2, gold],
          [0, 2.5, copper],
          [3, 1.9, bronze],
          [5, 4.5, copper],
          [7, 5.5, gold],
          [9, 5.5, copper],
          [10, 4.7, bronze],
          [27, 4.45, 12692353],
          [27, 5.15, bronze],
          [29, 5.15, gold],
          [30, 4.35, bronze],
          [59, 3.42, 11506537],
          [64, 4.2, gold],
          [67, 4.1, copper],
          [67, 2.8, gold],
          [36, 2.65, black]
        ], [37, 4.1]);
      } else {
        barrel([-15, 34.5, 0], 0.349, [
          [-2, 1.8, bronze],
          [0, 3.2, copper],
          [3, 2.6, bronze],
          [5, 6.8, bronze],
          [8, 8, gold],
          [10, 8, copper],
          [10.5, 7.3, bronze],
          [17, 7.2, copper],
          [17, 7.95, bronze],
          [19, 7.95, gold],
          [20, 7.1, bronze],
          [37, 6.7, copper],
          [37, 7.5, bronze],
          [39, 7.5, gold],
          [40, 6.6, bronze],
          [79, 5.4, copper],
          [80, 6.15, gold],
          [84, 6.36, copper],
          [85, 5.8, bronze],
          [85, 4.1, gold],
          [51, 3.92, black]
        ], [40, 6.9]);
      }
    } else if (siege) {
      for (const s of [-1, 1]) {
        const z = 16 * s;
        board(-43, 3.8, 54, 3.8, z, 7.5, 8, stock);
        eye(-48, 4, z, band);
        for (const x2 of [-36, -15, 32, 44]) board(x2 - 2, 4, x2 + 2, 4, z, 8.3, 8.8, steel);
        for (let j = 0; j < 3; j++) board(-2, 12 + j * 8, 27, 12 + j * 8, z, 7.8, 8, j % 2 ? 10711648 : wood);
        for (const x2 of [0, 27]) for (const y of [12, 26]) rod([x2, y, z + 3 * s], [x2, y, z + 5 * s], 1.2, iron, 0.85);
        for (const x2 of [0, 27]) board(x2 - 2, 20, x2 + 2, 20, z, 27, 9, stock);
        board(-2, 32, 30, 32, z, 4, 9, stock);
      }
      for (const x2 of [-27, 5, 23, 41]) board(x2 - 4, 5, x2 + 4, 5, 0, 7, 31, wood);
      rod([16, 33, -21], [16, 33, 21], 5, steel, 5, 14);
      data.bed = mesh("carriage");
      barrel([-5, 20, 0], 0.693, [
        [0, 9, iron],
        [4, 13, steel],
        [8, 13.6, band],
        [10, 13.6, iron],
        [11, 12.4, steel],
        [25, 12.1, 5460827],
        [25, 13.6, iron],
        [28, 13.6, band],
        [29, 12, iron],
        [57, 10.6, 5329756],
        [58, 12, iron],
        [61, 12, band],
        [66, 11, steel],
        [67, 10.6, band],
        [67, 7.8, steel],
        [36, 7.2, black]
      ]);
    } else {
      axle(0, 23, 18);
      for (const z of [-9, 9]) {
        board(-49, 7, 44, 49, z, 12, 5, stock, 14);
        board(-49, 14, 44, 56, z, 2, 5.4, wood);
        for (const x2 of [-44, -3, 32]) {
          const h2 = 7 + 0.45 * (x2 + 49);
          board(x2 - 2.8, h2 - 1.26, x2 + 2.8, h2 + 1.26, z, 17, 6.3, steel);
          rod([x2, h2, z - 3.8], [x2, h2, z + 3.8], 1.7, band, 1.7, 6);
        }
        rod([-47, 3, z], [66, 54, z], 1.7, steel);
        eye(69, 55, z, band);
      }
      board(-48, 8, 43, 49, 0, 6, 17, wood);
      for (const z of [-3, 3]) rod([-73, 1.7, z], [12, 40, z], 1.65, steel);
      data.carriage = mesh("carriage");
      const angle = 0.425, home = [8, 42.1, 0], pitch = 0.085, cradle = [8, 17.4, 0];
      const axis = [Math.cos(angle), Math.sin(angle), 0], up = [-axis[1], axis[0], 0];
      data.muzzles.push(add(home, axis, 47).map((v) => v * scale));
      const rounds = [], nozzles = [], collarRadius = 2.93;
      for (const [i, [z, rise, stagger]] of [[0, 5.49, 3.2], [3.23, 0, 0], [-3.23, 0, -3.2]].entries()) {
        const start = add(add(add(home, axis, stagger - 57), up, rise), [0, 0, z]);
        nozzles.push(add(start, axis, 62));
        barrel(start, angle, [
          [0, 0.91, bronze],
          [1, 1.22, wood],
          [50, 1.18, 12160086],
          [51, 1.3, steel],
          [61, 1.34, iron],
          [62, collarRadius, bronze],
          [64, 3.13, gold],
          [65, 3.11, iron],
          [68, 3.09, iron],
          [69, 3.07, 11022883],
          [86, 3.05, 12797994],
          [88, 3.2, gold],
          [90, 3.1, bronze],
          [91, 3.11, iron],
          [96, 2.95, steel],
          [99, 2.32, iron],
          [104, 0.29, black]
        ]);
        rounds.push(mesh(i ? "round-" + i : "ordnance", true));
      }
      const y = (x2) => cradle[1] + Math.tan(pitch) * (x2 - cradle[0]);
      for (const x2 of [-28, 29]) {
        for (const z of [-6.5, 6.5]) board(x2 - 1.7, 1, x2, y(x2) - 2, z, 3.6, 2.4, stock);
        board(x2 - 2.3, y(x2) - 4, x2 + 2.3, y(x2) - 3.61, 0, 3.2, 16, steel);
      }
      board(-49, y(-49) - 5, 55, y(55) - 5, 0, 2.8, 14, wood);
      for (const z of [-3.24, 3.24]) {
        rod([-48, y(-48) - 2, z], [17, y(17) - 2, z], 1.15, bronze);
        rod([16, y(16) - 1, z], [45, y(45) - 1, z], 2.87, 6695713);
        rod([45, y(45) - 1, z], [52, y(52) - 1, z], 2.81, iron, 0.2);
      }
      for (const z of [-7, 7]) {
        board(-49, y(-49) - 3, 54, y(54) - 3, z, 5.9, 1.8, stock);
        for (const x2 of [-40, -28, 29, 48]) board(x2 - 1.6, y(x2) - 2, x2 + 1.6, y(x2) - 1.7, z, 8.4, 2.4, band);
      }
      const stand = mesh("reserve");
      rod([0, 0, 0], [-7, 0, 0], 2.6, 16773016, 3.08, 9);
      rod([-7, 0, 0], [-16, 0, 0], 3.08, 16757034, 1.76, 9);
      rod([-16, 0, 0], [-31, 0, 0], 1.76, 14570533, 0.08, 9);
      const jet = mesh("exhaust");
      jet.material.emissive.setHex(11288583);
      jet.rotation.z = angle;
      jet.visible = false;
      const contacts = [-1, 1].map((side) => add(nozzles[0], [0, 0, side], collarRadius));
      rod([-1.24, 0, 0], [0, 0, 0], 0.21, 16750098, 1.18);
      rod([0, 0, 0], [1.24, 0, 0], 1.18, 16768104, 0.21);
      for (const [x2, y2, z] of [[-3.2, 1.7, 0.6], [0.6, 3.4, 0.6], [-0.7, 2.2, -2.4], [0.7, 0.1, 3.1]]) {
        rod([x2 * 0.43, y2 * 0.43, z * 0.43], [x2, y2, z], 0.27, 16756515, 0.06, 5);
      }
      const spark = mesh("ignition");
      spark.material.emissive.setHex(16736529);
      spark.castShadow = spark.receiveShadow = spark.visible = false;
      data.salvo = { rounds, home, angle, cradle, pitch, stand, nozzles, jet, contacts, spark };
    }
    data.tube = ((_a = data.salvo) == null ? void 0 : _a.rounds[0]) || mesh("ordnance", true);
    if (data.axle) wheels(data.axle.x, data.axle.r, data.axle.span);
    if (siege || rocket) transport();
    const x = light ? -10 : siege ? -13 : rocket ? -14 : -25;
    const socket = light ? [-16, 19, 7.4] : siege ? [-22, 5, 16] : rocket ? [-26, 17, 9] : [-30, 20, 10];
    const grip = [x, 39, 36], h = grip[1] - socket[1] - (siege ? 9 : 0), dx = x - socket[0];
    const joint = [dx, h, 25 - socket[2]];
    rod([0, 0, 0], joint, 1.6, stock, 1.36);
    rod([0, 0, 0], joint.map((v) => v * 0.24), 2, steel, 1.86);
    rod(joint, [dx, h, 42 - socket[2]], 1.34, wood);
    rod([dx, h, 24 - socket[2]], [dx, h, 28 - socket[2]], 1.7, steel);
    const bar = mesh("push-bar");
    bar.visible = false;
    data.push = { bar, socket, grip };
    return group;
  }
  function elevate(group, fraction) {
    const { bore, tube, scale, carriage } = group.userData;
    const tilt = (carriage == null ? void 0 : carriage.rotation.z) || 0;
    if (!bore || bore.fraction === fraction && bore.tilt === tilt) return;
    bore.fraction = fraction;
    bore.tilt = tilt;
    const { angle, loadAngle, hinge, reach } = bore;
    const delta = (loadAngle - angle) * fraction + tilt, a = angle + delta;
    const u = Math.cos(tilt), v = Math.sin(tilt);
    const pivot = tilt ? [
      carriage.position.x / scale + u * hinge[0] - v * hinge[1],
      carriage.position.y / scale + v * hinge[0] + u * hinge[1],
      0
    ] : hinge;
    bore.axis = [Math.cos(a), Math.sin(a), 0];
    bore.exit = add(pivot, bore.axis, reach);
    const c = Math.cos(delta), s = Math.sin(delta);
    tube.rotation.z = delta;
    tube.position.x = tube.userData.restX = (pivot[0] - c * hinge[0] + s * hinge[1]) * scale;
    tube.position.y = (pivot[1] - s * hinge[0] - c * hinge[1]) * scale;
  }
  function deploy(data, weight) {
    var _a;
    const { transport, salvo } = data, stand = salvo == null ? void 0 : salvo.stand;
    const lift = transport.lift * weight;
    if (stand) stand.position.y = lift;
    const alpha = Math.min(1, weight * 3) * ((_a = data.alpha) != null ? _a : 1);
    for (const part of transport.parts) {
      part.visible = weight > 0;
      if (!part.visible) continue;
      part.position.y = transport.radius - (stand ? 0 : lift);
      part.position.z = ((stand == null ? void 0 : stand.position.z) || 0) + (part.userData.offsetZ || 0);
      const mat = part.material;
      mat.opacity = alpha;
      part.castShadow = alpha > 0.4;
      if (mat.transparent !== alpha < 1) {
        mat.transparent = alpha < 1;
        mat.forceSinglePass = true;
        mat.needsUpdate = true;
      }
    }
    return stand ? 0 : lift;
  }
  function roll(group, distance, headingDelta = 0, weight = distance || headingDelta ? 1 : 0, street = false) {
    var _a, _b, _c;
    const data = group.userData, { carriage, axle, scale } = data;
    if (!weight && !data.travel && !distance && !headingDelta) return 0;
    if (carriage && (weight !== data.travel || data.salvo && weight)) {
      const tilt = -0.105 * weight, c = Math.cos(tilt), s = Math.sin(tilt);
      carriage.rotation.z = tilt;
      carriage.position.x = ((1 - c) * axle.x + s * axle.r) * scale;
      carriage.position.y = ((1 - c) * axle.r - s * axle.x) * scale;
      if (data.salvo) {
        for (const round of data.salvo.rounds) {
          round.rotation.z = tilt;
          round.position.copy(carriage.position);
        }
      } else elevate(group, (_a = data.bore.fraction) != null ? _a : 0);
    }
    const { bar, socket, grip } = data.push;
    bar.visible = weight > 0;
    if (bar.visible) {
      const side = (_c = (_b = data.team) == null ? void 0 : _b.flip) != null ? _c : 1;
      bar.position.set(socket[0] * scale, socket[1] * scale, socket[2] * scale * side);
      bar.scale.set(weight, weight, weight * side);
      if (street && carriage) {
        const tilt = carriage.rotation.z, c = Math.cos(tilt), s = Math.sin(tilt);
        const x = carriage.position.x / scale + c * socket[0] - s * socket[1];
        const y = carriage.position.y / scale + s * socket[0] + c * socket[1];
        bar.position.x = x * scale;
        bar.position.y = y * scale;
        bar.scale.x *= (grip[0] - x) / (grip[0] - socket[0]);
        bar.scale.y *= (grip[1] - y) / (grip[1] - socket[1]);
      }
    }
    if (street && bar.visible && !data.salvo) {
      if (!data.push.mate) {
        data.push.mate = bar.clone();
        group.add(data.push.mate);
      }
      const mate = data.push.mate;
      mate.visible = true;
      mate.position.copy(bar.position);
      mate.position.z *= -1;
      mate.scale.copy(bar.scale);
      mate.scale.z *= -1;
    } else if (data.push.mate) {
      data.push.mate.visible = false;
    }
    data.travel = weight;
    const lift = data.transport ? deploy(data, weight) : 0;
    if (distance || headingDelta) for (const m of data.wheels) {
      if (!m.visible) continue;
      const arc = distance + headingDelta * m.position.z;
      m.rotation.z = (m.rotation.z - arc / m.userData.radius) % tau;
    }
    return lift;
  }
  function wreck(T, group, death, t) {
    var _a, _b, _c, _d, _e, _f, _g;
    const d = group.userData, { team, salvo, scale, bore, tube, axle } = d;
    const chassis = d.carriage || d.bed;
    const { kind, seed = 0 } = death;
    const shell = kind === "shell", burn = kind === "fire", blade = kind === "blade", spent = kind === "attrition";
    const broken = shell || burn;
    const a = group.rotation.y, c = Math.cos(a), s = Math.sin(a);
    const dx = c * ((_a = death.dx) != null ? _a : -1) - s * ((_b = death.dz) != null ? _b : 0), dz = s * ((_c = death.dx) != null ? _c : -1) + c * ((_d = death.dz) != null ? _d : 0);
    const side = salvo ? (team == null ? void 0 : team.flip) || 1 : Math.abs(dz) > 0.25 ? Math.sign(dz) : seed < 0.5 ? -1 : 1;
    const wheels = d.wheels.filter((m) => m.name === "wheel");
    const loose = broken && wheels.find((m) => m.position.z * side > 0);
    const state = (_e = d.wreck) != null ? _e : d.wreck = new Map(group.children.map((m) => [m, { p: m.position.clone(), q: m.quaternion.clone() }]));
    const smooth = (a2, b, t2) => {
      const f = Math.min(1, Math.max(0, (t2 - a2) / (b - a2)));
      return f * f * (3 - 2 * f);
    };
    const impact = smooth(0, 0.077, t) * (1 - smooth(0.077, 0.347, t));
    const slip = smooth(0, broken ? 0.437 : 0.31, t);
    const buckle = broken ? smooth(burn ? 0.22 : 0.024, burn ? 0.66 : 0.49, t) : 0;
    const power = shell ? 1 : burn ? 0.42 : blade ? 0.31 : spent ? 0 : 0.126;
    const lift = 4 * buckle * (1 - buckle) * scale * power * 6.5;
    const skid = (12 * slip + 3 * impact) * power * scale;
    const bounce = Math.sin(buckle * Math.PI);
    const yaw = (blade ? 0.35 : 0.29) * side * power * slip;
    const roll2 = side * ((axle ? 0.92 : 0.047) * buckle + 0.085 * impact * power);
    const pitch = (axle ? -0.138 : 0) * buckle + 0.085 * impact * power;
    const q = new T.Quaternion().setFromEuler(new T.Euler(roll2, yaw, pitch, "YXZ"));
    const pivot = new T.Vector3((_f = axle == null ? void 0 : axle.x) != null ? _f : 0, (_g = axle == null ? void 0 : axle.r) != null ? _g : 0, 0).multiplyScalar(scale);
    const placed = [chassis, ...wheels.filter((m) => m !== loose)];
    function rigid(m) {
      const saved = state.get(m);
      m.position.copy(saved.p).sub(pivot).applyQuaternion(q).add(pivot);
      m.quaternion.copy(q).multiply(saved.q);
      m.position.x += dx * skid;
      m.position.z += dz * skid;
    }
    for (const m of placed) rigid(m);
    let bottom = Infinity;
    for (const m of placed) bottom = Math.min(bottom, sole(m));
    const h = (1 - smooth(0, 0.19, t)) * Math.max(-0.15, bottom) - bottom + lift;
    for (const m of placed) m.position.y += h;
    if (loose) {
      const u = smooth(burn ? 0.18 : 0.015, burn ? 0.79 : 0.745, t);
      const tip = smooth(0.36, 1, u);
      loose.rotation.set(side * tip * Math.PI * 0.5, side * 0.21 * u, 0, "YXZ");
      const spin = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), -3.31 * u);
      loose.quaternion.multiply(spin).multiply(state.get(loose).q);
      loose.position.copy(state.get(loose).p);
      loose.position.x += scale * (salvo ? 58 : 45) * u;
      loose.position.z += scale * side * (salvo ? 29 : 21) * u;
      loose.position.y += 4 * u * (1 - u) * scale * (shell ? 17 : 6) + scale * Math.sin(Math.PI * tip) * 4 - sole(loose);
    }
    if (bore) {
      rigid(tube);
      tube.position.y += h;
      const u = broken ? buckle : smooth(0.095, spent ? 0.74 : 0.51, t);
      const resting = d.bed && broken ? -0.62 : blade ? -0.25 : spent ? -0.07 : broken ? -0.24 : -0.116;
      const pitch2 = resting * u + 0.073 * impact * power;
      const hinge = new T.Vector3(...bore.hinge).multiplyScalar(scale);
      const rot = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), pitch2);
      const old = hinge.clone().applyQuaternion(tube.quaternion).add(tube.position);
      tube.quaternion.multiply(rot);
      tube.position.copy(old).sub(hinge.applyQuaternion(tube.quaternion));
      if (d.bed && broken) {
        tube.rotation.y += side * u * 0.44;
        tube.position.x += scale * 38 * u;
        tube.position.z += side * scale * 19 * u;
        tube.position.y += scale * (19 * bounce - 23 * smooth(0.29, 1, u));
      }
      tube.position.y -= Math.min(0, sole(tube));
    } else {
      salvo.spark.visible = salvo.jet.visible = false;
      for (const [i, round] of salvo.rounds.entries()) {
        if (!round.visible) continue;
        if (salvo.age > i * 200) {
          round.visible = false;
          continue;
        }
        rigid(round);
        round.position.y += h;
        if (broken) {
          const u = smooth(0.1 + 0.043 * i, 0.677 + 0.052 * i, t);
          round.rotation.set(side * u * 0.35, side * (i - 1) * 0.32 * u, -salvo.angle * u, "YXZ");
          round.position.x += (i * 8 + 7) * scale * u;
          round.position.z += side * scale * (15 + i * 6) * u;
          const floor = sole(round);
          round.position.y += scale * (14 + i * 4) * 4 * u * (1 - u) - floor * smooth(0.22, 1, u);
        }
      }
    }
    if (team) GloryGunners.scatter(T, group, death, t, dx, dz);
    const fade = smooth(0.81, 1, t);
    for (const m of group.children) if (m.visible) {
      const mat = m.material;
      if (m !== (team == null ? void 0 : team.mesh)) mat.color.setScalar(1 - (burn ? 0.84 : broken ? 0.55 : 0.13) * smooth(0.09, 0.71, t));
      if (mat.transparent !== fade > 0) {
        mat.transparent = fade > 0;
        mat.needsUpdate = true;
      }
      mat.opacity = 1 - fade;
      m.castShadow = fade < 0.67;
    }
    group.visible = t < 1;
  }
  function sole(m) {
    const p = m.geometry.attributes.position.array;
    m.updateMatrix();
    const a = m.matrix.elements;
    let y = Infinity;
    for (let i = 0; i < p.length; i += 3) y = Math.min(y, p[i] * a[1] + p[i + 1] * a[5] + p[i + 2] * a[9]);
    return y + a[13];
  }
  return { build, elevate, roll, wreck };
})();
