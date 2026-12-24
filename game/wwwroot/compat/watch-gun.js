"use strict";
window.WatchGun = function(T, { nation, index = 0 } = {}) {
  var _a, _b, _c;
  const root = new T.Group();
  const gun = GloryArtillery.build(T, "ew4.unit.others.light_artillery.0");
  const d = gun.userData;
  const px = 0.059, scale = px / d.scale;
  gun.rotation.y = -Math.PI / 2;
  gun.scale.setScalar(scale);
  root.add(gun);
  const lib = { items: [], elements: [] }, variant = (_c = {
    fr: 5,
    gb: 0,
    ca: 0,
    ru: 6,
    pu: 3,
    au: 7,
    tk: 8,
    eg: 8,
    es: 2,
    us: 4
  }[((_b = (_a = window.GloryAsia) == null ? void 0 : _a.cities[nation]) == null ? void 0 : _b.uniform) || nation]) != null ? _c : 1;
  function joint(parent, name, u = 0, v = 0) {
    const id = lib.items.length, m = [1, 0, 0, 1, 0, 0];
    const track = { name, duration: 1, layers: [], pivot: [-u, -v] };
    lib.elements.push({ transform: m, start_frame: 0, playback_mode: 2 });
    lib.items.push(track);
    parent.layers.push([{ key: 0, indices: [[id, id]] }]);
    track.set = (x, y, a = 0) => {
      m[0] = m[3] = Math.cos(a);
      m[1] = Math.sin(a);
      m[2] = -m[1];
      m[4] = x;
      m[5] = -y;
    };
    return track;
  }
  const ready = { name: 90 + variant + "组合预备", duration: 256, layers: [] };
  function man(name, tool) {
    const role = joint(ready, name);
    const body = joint(role, "身体", 7.45, 22.9), head = joint(role, "脸");
    const left = joint(role, "左下", 3.4, 11.2), right = joint(role, "右下", 3.4, 11.2);
    joint(role, "小腿1", 3.2, 18.4).set(-2, 2.58);
    joint(role, "小腿2", 3.2, 18.4).set(6, 2.58);
    return { role, body, head, left, right, tool: joint(role, tool, tool === "棒子" ? 2.5 : 0.5, 0) };
  }
  const gunner = man("点火手", "drum2");
  joint(ready, "90炮1").set(10, 0);
  const loader = man("装填手", "棒子");
  loader.role.set(23, 5);
  const clamp = (t) => Math.min(1, Math.max(0, t));
  function smooth(t) {
    const a = clamp(t);
    return a * a * (3 - 2 * a);
  }
  const sphere = new T.IcosahedronGeometry(1, 1);
  function puff(color, additive = false) {
    const mat = new T.MeshBasicMaterial({
      color,
      transparent: true,
      depthWrite: false,
      blending: additive ? T.AdditiveBlending : T.NormalBlending
    });
    const mesh = new T.Mesh(sphere, mat);
    mesh.visible = false;
    root.add(mesh);
    return mesh;
  }
  const ember = puff(16757851, true), core = puff(16774342, true), flare = puff(16742429, true);
  const powder = Array.from({ length: 9 }, (_, i) => puff(i % 2 ? 13682611 : 15196109));
  function blast(t) {
    const { exit, axis } = d.bore;
    const y = px * exit[1], z = px * (exit[0] - d.axle.x);
    const flash = t >= 0 && t < 0.21;
    core.visible = flare.visible = flash;
    if (flash) {
      for (const m of [core, flare]) {
        const w = m === core ? 0.52 : 1;
        const s = w * (0.56 + 0.44 * Math.sin(Math.PI * clamp(t / 0.14)));
        m.position.set(0, y + 1.14 * s * axis[1], z + 1.14 * s * axis[0]);
        m.rotation.x = -Math.atan2(axis[1], axis[0]);
        m.scale.set(0.78 * s, 0.78 * s, 1.65 * s);
        m.material.opacity = (1 - smooth((t - 0.071) / 0.139)) * (m === core ? 1 : 0.77);
      }
    }
    powder.forEach((m, j) => {
      const age = t - 0.019 * j;
      m.visible = age >= 0 && age < 1.52 && t >= 0;
      if (!m.visible) return;
      const a = j * 2.4 + index;
      const distance = (1 - Math.exp(-4 * age)) * (3.6 - 0.31 * j);
      const r = 0.27 + Math.sqrt(age) * (0.91 + 0.3 * Math.sin(a));
      m.position.set(Math.cos(a) * (0.1 + r * 0.7) + age * 0.52, y + 0.13 + age * 1.6 + Math.sin(a) * r * 0.65, z + distance + 0.3);
      m.scale.set(r, r * 0.84, r * 1.14);
      m.material.opacity = 0.34 * (1 - smooth(age / 1.52));
    });
  }
  let lastTravel, previousKick = 0, priorAction, priorBrace, priorReach, priorBreath, tick = 0;
  function update({ time = 0, travel = 0, walk = 0, ready: alert = 0, aim = 0, fire = -1 } = {}) {
    var _a2, _b2;
    const shot = fire >= 0;
    const kick = shot ? smooth(fire / 0.069) * (1 - smooth((fire - 0.075) / 0.63)) : 0;
    const brace = shot ? 1 - smooth((fire - 0.13) / 0.65) : 0;
    const action = clamp(0.38 * alert + 0.62 * aim) * (1 - walk);
    const linstock = action * (1 - (shot ? smooth(fire / 0.24) : 0));
    const breath = 0.21 * Math.cos(time * 2.3 + index);
    const frame = Math.round(breath * 17);
    if (walk > 0 || ((_a2 = d.team) == null ? void 0 : _a2.walking) || action !== priorAction || brace !== priorBrace || priorReach !== linstock || priorBreath !== frame) {
      priorAction = action;
      priorBrace = brace;
      priorReach = linstock;
      priorBreath = frame;
      const lateral = 28 - 11 * linstock;
      gunner.role.set(-18, -27 - (lateral - 30) / 0.3);
      gunner.body.set(0, 33 + breath, 0.016 + 0.18 * linstock - 0.08 * brace);
      gunner.head.set(0, 0, 0.13 + 0.25 * linstock);
      gunner.left.set(-0.5, 34 + action * 3);
      gunner.right.set(6 + linstock, 34 + 8.2 * linstock);
      gunner.tool.set(18, 52 - 7.1 * linstock);
      loader.body.set(0, 33 - breath, 0.06 - 0.14 * brace);
      loader.head.set(0, 0, 0.06 + 0.29 * brace);
      loader.left.set(6, 35 + 5 * action);
      loader.right.set(4, 35 + 19 * action);
      loader.tool.set(8, 69 + 5 * action, 0.18 - 0.11 * action);
      const march = { weight: walk, stride: travel / px, turn: 0 };
      tick = (tick + 1) % ready.duration;
      GloryGunners.update(T, gun, lib, ready, ready, tick, 1, void 0, march);
    }
    const delta = travel - (lastTravel != null ? lastTravel : travel);
    lastTravel = travel;
    GloryArtillery.roll(gun, delta / scale - 2.22 * (kick - previousKick), 0, walk);
    previousKick = kick;
    GloryArtillery.elevate(gun, 0.89 * (1 - action));
    gun.position.z = -px * d.axle.x - 2.22 * kick * scale;
    d.tube.position.x = (d.tube.userData.restX || 0) - 0.74 * kick;
    d.team.mesh.position.x = 2.22 * kick;
    const tip = (_b2 = d.team.actors[0].tools.find((t) => t.key === "match")) == null ? void 0 : _b2.tip;
    ember.visible = !!tip && walk < 0.5;
    if (ember.visible) {
      ember.position.set(-tip[2] * px, tip[1] * px, (tip[0] - d.axle.x) * px);
      ember.scale.setScalar(0.089 + 0.017 * Math.sin(time * 16));
    }
    blast(fire);
  }
  update({});
  return { root, update };
};
