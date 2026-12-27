window.WatchField = function(T, scene) {
  "use strict";
  const PI = Math.PI, sun = new T.DirectionalLight(16772819, 2.58);
  const hemi = new T.HemisphereLight(13952767, 15125681, 1.49);
  sun.position.set(-65, 94, 40);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.042;
  sun.shadow.bias = -14e-5;
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 49, bottom: -48, near: 6, far: 218 });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun, hemi);
  let seed = 104264;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
  const edge = 1536, c = document.createElement("canvas");
  c.width = c.height = edge;
  const ctx = c.getContext("2d"), pixels = ctx.createImageData(edge, edge), data = pixels.data;
  const step = new Float32Array(edge * edge);
  for (const [n, amp] of [[14, 16], [32, 14], [96, 12], [256, 8], [560, 8], [1330, 6]]) {
    const lattice = Float32Array.from({ length: (n + 1) * (n + 1) }, () => rand() * 2 - 1);
    for (let j = 0; j < edge; j++) {
      const z = j * n / edge, k = Math.floor(z) * (n + 1), t = z % 1, f = t * t * (3 - 2 * t);
      for (let i = 0; i < edge; i++) {
        const x = i * n / edge, b = k + Math.floor(x), u = x % 1, s = u * u * (3 - 2 * u);
        const top = lattice[b] * (1 - s) + lattice[b + 1] * s, base = lattice[b + n + 1] * (1 - s) + lattice[b + n + 2] * s;
        step[j * edge + i] += amp * ((1 - f) * top + f * base);
      }
    }
  }
  for (let j = 0; j < edge; j++) for (let i = 0; i < edge; i++) {
    const a = j * edge + i, x = (i - edge / 2) / 9, z = (j - edge / 2) / 9, r = Math.sqrt(x * x + z * z);
    const m = step[a] + rand() * 12 - 6, road = Math.min(1, Math.max(0, (31 - r + m * 0.17) * 0.19));
    data[4 * a] = 116 + m * 1.28 + road * 42;
    data[4 * a + 1] = 126 + m * 0.94 + road * 17;
    data[4 * a + 2] = 81 + m * 0.74 + road * 30;
    data[4 * a + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  ctx.translate(768, 768);
  ctx.scale(9, 9);
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate([0.04, 1.29, 2.86, 4.81][i]);
    for (const [w, c2] of [[4.6, "#a99d783a"], [3.2, "#c6b18468"], [1.92, "#e4c99e73"]]) {
      ctx.strokeStyle = c2;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(3, 18);
      ctx.bezierCurveTo(5, 39, -17, 42, -9, 60);
      ctx.quadraticCurveTo(-5, 67, -20, 85);
      ctx.stroke();
    }
    ctx.restore();
  }
  for (let i = 0; i < 63e3; i++) {
    ctx.fillStyle = i % 2 ? "#e2d09548" : "#273a3036";
    ctx.fillRect(rand() * 120 - 60, rand() * 120 - 60, 0.07 + rand() * 0.17, 0.06 + rand() * 0.12);
  }
  function shadow(r, a) {
    const g = ctx.createRadialGradient(0, 0, r * 0.64, 0, 0, r);
    g.addColorStop(0, "rgba(35,29,23," + a + ")");
    g.addColorStop(1, "rgba(35,29,23,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, 2 * r, 2 * r);
  }
  shadow(30, 0.31);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.wrapS = tex.wrapT = T.MirroredRepeatWrapping;
  tex.repeat.set(5, 5);
  const land = new T.Mesh(new T.PlaneGeometry(edge * 5 / 9, edge * 5 / 9), new T.MeshLambertMaterial({ map: tex }));
  land.rotation.x = -PI / 2;
  land.position.y = -0.035;
  land.receiveShadow = true;
  scene.add(land);
  const trees = [];
  for (let i = 0; i < 30; i++) {
    const a = i * 2.39996, r = 48 + rand() * 25;
    const group = GloryNature.build(T, i % 3 === 1 ? "pine" : "forest", 4231 + i * 63);
    group.position.set(Math.sin(a) * r, -0.18, Math.cos(a) * r);
    group.scale.setScalar(0.39 + rand() * 0.2);
    group.rotation.y = rand() * PI;
    group.children[0].geometry.computeVertexNormals();
    group.children[0].material.side = T.DoubleSide;
    group.children[0].castShadow = group.children[0].receiveShadow = true;
    scene.add(group);
    trees.push(group);
  }
  const hex = [];
  for (let i = 0; i < 7; i++) hex.push(new T.Vector3(Math.sin(i * PI / 3) * 36.94, 0.035, Math.cos(i * PI / 3) * 36.94));
  const line = new T.Line(
    new T.BufferGeometry().setFromPoints(hex),
    new T.LineDashedMaterial({ color: 16770476, transparent: true, opacity: 0.62, dashSize: 0.99, gapSize: 0.51 })
  );
  line.computeLineDistances();
  scene.add(line);
  const marker = new T.Group();
  scene.add(marker);
  for (let i = 0; i < 2; i++) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute([-3, 0, 1.4, 0, 0, -0.6, 0, 0, 0.18, 0, 0, 0.18, 0, 0, -0.6, 3, 0, 1.4], 3));
    const tip = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 16756081, side: T.DoubleSide, transparent: true }));
    tip.position.set(0, 0.08, 37.8 + i * 1.12);
    marker.add(tip);
  }
  scene.add(sun.target);
  let arid = false;
  const ground = { kind: "drill", texture: tex, tint: land.material.color, rect: new T.Vector4(0, 0, 9 / edge, -9 / edge) };
  function blend(group) {
    group.traverse((m) => {
      if (m.userData.verge) GloryArchitecture.blendSite(T, m, [m], ground);
    });
  }
  return { marker, blend, firingLane(angle, port = false) {
    const combat = angle !== null;
    const sn = Math.sin(angle), cs = Math.cos(angle);
    line.visible = !combat;
    marker.visible = false;
    for (const t of trees) {
      const { x, z } = t.position;
      const inLane = x * sn + z * cs > 16 && Math.abs(x * cs - z * sn) < 37;
      t.visible = !arid && !(combat && inLane) && !(port && z > -25);
    }
    const h = combat ? 69 : 48, d = combat ? 32 : 0;
    sun.target.position.set(sn * d, 0, cs * d);
    sun.position.set(sn * d - 65, 94, cs * d + 40);
    Object.assign(sun.shadow.camera, { left: -h, right: h, top: h, bottom: -h });
    sun.shadow.camera.updateProjectionMatrix();
  }, paint(code) {
    const egypt = arid = code === "eg" || code === "maghreb";
    land.material.color.set(egypt ? 16768429 : 16777215);
    for (const t of trees) t.visible = !egypt;
    scene.background = new T.Color(egypt ? 12098416 : 7569239);
  } };
};
