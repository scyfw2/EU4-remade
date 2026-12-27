"use strict";
function WatchGuidon(T, nation) {
  const staff = new T.Group();
  const gold = new T.MeshPhongMaterial({ color: 15644740, shininess: 42 });
  const walnut = new T.MeshLambertMaterial({ color: 6240549 });
  function shaft(material2, bottom, top, r1, r2 = r1, sides = 8) {
    const mesh = new T.Mesh(new T.CylinderGeometry(r2, r1, top - bottom, sides), material2);
    mesh.position.y = (top + bottom) / 2;
    mesh.castShadow = true;
    staff.add(mesh);
  }
  shaft(walnut, -85, 176, 2.03, 1.68);
  for (const y of [-85, -10, 8, 99, 169, 174]) shaft(gold, y, y + 3.3, 2.34);
  shaft(gold, 177, 182, 1.76, 4.84, 4);
  shaft(gold, 182, 196, 4.84, 0.07, 4);
  const w = 28, h = 10, geometry = new T.PlaneGeometry(1, 1, w, h);
  const pos = geometry.attributes.position.setUsage(T.DynamicDrawUsage);
  geometry.boundingSphere = new T.Sphere(new T.Vector3(-47, 127, 41), 109);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  const silk = WatchFoot.standardTexture(T, nation);
  const material = new T.MeshLambertMaterial({ map: silk, side: T.DoubleSide });
  material.addEventListener("dispose", () => silk.dispose());
  const flag = new T.Mesh(geometry, material);
  flag.castShadow = flag.receiveShadow = true;
  staff.add(flag);
  function flutter(t, speed) {
    const angle = 0.42 + 0.86 * speed + 0.13 * Math.cos(t * 1.71);
    const c = Math.cos(angle), s = Math.sin(angle);
    for (let j = 0; j <= h; j++) {
      const v = j / h;
      let x = 0, z = 0;
      for (let i = 0; i <= w; i++) {
        const u = i / w, phase = 4.27 * t - u * 9.81 - v * 0.86;
        if (i) {
          const bend = 0.47 * Math.sin(phase) + 0.19 * Math.cos(2.24 * phase + 0.7 * v);
          x += 112 / w * Math.cos(bend);
          z += 112 / w * Math.sin(bend);
        }
        const sag = u * (13 - 8 * speed - 3 * Math.cos(phase)) + u * u * (v - 0.5) * 6 * Math.sin(phase);
        pos.setXYZ(j * (w + 1) + i, -x * s + z * c, 170 - 69 * v - sag, x * c + z * s);
      }
    }
    pos.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  return { staff, flutter };
}
window.WatchHorse = function(T, { nation = "fr", index = 0, role } = {}) {
  var _a, _b, _c;
  const variant = (_c = { gb: 0, ca: 0, es: 1, common: 2, it: 2, pu: 3, us: 4, fr: 5, ru: 6, au: 7, tk: 8, eg: 8 }[((_b = (_a = window.GloryAsia) == null ? void 0 : _a.cities[nation]) == null ? void 0 : _b.uniform) || nation]) != null ? _c : 2;
  const root = new T.Group();
  const command = role === "officer", standard = role === "flag" ? WatchGuidon(T, nation) : null;
  const coat = command ? "grey" : standard ? "black" : "chestnut";
  const horse = GloryHorse.build(T, {
    kind: "light_cavalry",
    variant,
    coat,
    officer: command || !role && index === 0,
    standard: standard == null ? void 0 : standard.staff
  });
  const head = command ? new T.Vector3() : null;
  const lengthScale = 0.0224;
  horse.scale.set(lengthScale, 0.0253, lengthScale);
  horse.rotation.y = -Math.PI / 2;
  horse.position.z = -0.27;
  root.add(horse);
  horse.updateMatrix();
  const step = (t) => {
    const x = Math.max(0, Math.min(1, t));
    return x * x * (3 - 2 * x);
  };
  const pulse = (x, a, b, c, d) => step((x - a) / (b - a)) * (1 - step((x - c) / (d - c)));
  const start = (command ? 4 : standard ? 5 : index) * 2.21 + variant * 0.77;
  const stride = lengthScale * GloryHorse.stride;
  function update({ time = 0, travel = 0, walk = 0, ready = 0, aim = 0, fire = -1 }) {
    const phase = start + 2 * Math.PI * travel / stride;
    const speed = Math.max(0, Math.min(1, walk));
    const signal = command ? aim * (fire < 0 ? 1 : 1 - step(fire / 0.36)) : 0;
    const salute = standard ? 0 : (1 - speed) * Math.max(signal, 0.74 * pulse(ready, 0.09, 0.4, 0.54, 0.92));
    const brace = 0.34 * (1 - speed) * pulse(ready, 0, 0.14, 0.19, 0.36);
    const rear = 0.31 * salute * (1 - speed);
    const swing = !standard && !command && fire >= 0 && fire < 0.73;
    const strike = swing ? fire < 0.35 ? 0.5 * fire / 0.35 : 0.5 + 0.5 * (fire - 0.35) / 0.38 : 0;
    const check = swing ? pulse(fire, 0.21, 0.33, 0.36, 0.49) : 0;
    GloryHorse.pose(horse, {
      time: time + start,
      phase,
      speed,
      ready: Math.max(ready, aim),
      salute,
      brace,
      rear,
      runningAttack: swing,
      strike,
      attack: swing ? { check, brace: 0 } : null,
      riderHead: head
    });
    if (standard) standard.flutter(time, speed);
    if (head) head.applyMatrix4(horse.userData.rider.matrix).applyMatrix4(horse.matrix);
  }
  update({});
  return { root, update, head };
};
WatchHorse.trajectory = function(knots, measure = true) {
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const last = knots[knots.length - 1][0], hz = 80;
  function sample(t) {
    let n = 1;
    while (n < knots.length - 1 && t > knots[n][0]) n++;
    const p = knots[n - 1], q = knots[n], h = q[0] - p[0], u = clamp((t - p[0]) / h);
    const a = u * u * (3 - 2 * u), b = h * u * (1 - u) * (1 - u), c = h * u * u * (u - 1);
    return [p[1] + a * (q[1] - p[1]) + b * p[3] + c * q[3], p[2] + a * (q[2] - p[2]) + b * p[4] + c * q[4]];
  }
  const length = new Float32Array(measure ? Math.ceil(last * hz) + 1 : 0);
  let prev = sample(0);
  for (let i = 1; i < length.length; i++) {
    const q = sample(i / hz);
    length[i] = length[i - 1] + Math.hypot(q[0] - prev[0], q[1] - prev[1]);
    prev = q;
  }
  return (time) => {
    const t = Math.max(0, Math.min(last, time)), k = Math.floor(t * hz), f = t * hz - k;
    const from = sample(Math.min(last - 0.03, t - 0.035)), to = sample(t + 0.035);
    const dx = to[0] - from[0], dz = to[1] - from[1];
    const mixDistance = !measure ? 0 : f ? length[k] + f * (length[k + 1] - length[k]) : length[k];
    return { p: sample(t), dx, dz, travel: mixDistance, speed: Math.hypot(dx, dz) / 0.07 };
  };
};
