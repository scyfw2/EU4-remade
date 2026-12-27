"use strict";
window.GloryUpgradeStud = function(T, { root, fresh, level, paint, ground: surface }) {
  const site = fresh.userData.site;
  if (!site.pen || level > 3) return () => {
  };
  const pi = Math.PI, { sin, cos } = Math, clamp = (t) => Math.max(0, Math.min(1, t));
  const ease = (t) => (t = clamp(t), t * t * (3 - 2 * t));
  const range = (t, start, end) => ease((t - start) / (end - start));
  function spans({ from, to }) {
    var _a, _b;
    const parts2 = [];
    for (const m of fresh.children) {
      const key = m.userData.paint, i = (_a = from.get(key)) != null ? _a : 0, j = (_b = to.get(key)) != null ? _b : 0;
      if (j <= i) continue;
      const { position, color } = m.geometry.attributes;
      position.setUsage(T.DynamicDrawUsage);
      parts2.push({ m, i, position, base: position.array.slice(i, j), color });
    }
    return parts2;
  }
  const gate = site.rails.find((r) => r.hinge).hinge, door = spans(gate);
  const entry = site.paddock, gateZ = entry.z, gateX = gate.x;
  const pen = spans(site.pen), rails = site.rails.map(spans);
  function raise(parts2, r, depth) {
    for (const { i, position, base } of parts2) {
      for (let j = 1; j < base.length; j += 3) position.array[i + j] = base[j] - depth * (1 - r);
      position.needsUpdate = true;
    }
  }
  function paddock(t) {
    if (level === 2) {
      raise(pen, range(t, 0.29, 0.36), 0.51);
      rails.forEach((parts2, n) => {
        const start = 0.313 + 0.015 * ((n + 8) % 10);
        raise(parts2, range(t, start, start + 0.086), 2.81);
      });
    }
    const swing = -pi * 0.48 * range(t, 0.491, 0.57) * range(t, 0.975, 0.854);
    const c2 = cos(swing), s2 = sin(swing);
    for (const { i, position, base } of door) {
      for (let j = 0; j < base.length; j += 3) {
        const x = base[j] - gate.x, z = base[j + 2] - gate.z;
        position.array[i + j] = gate.x + x * c2 + z * s2;
        position.array[i + j + 2] = gate.z - x * s2 + z * c2;
      }
      position.needsUpdate = true;
    }
  }
  const horse = site.horses.pop(), parts = spans(horse), xyz = [], rgb = [];
  const c = cos(horse.yaw), s = sin(horse.yaw), size = horse.size;
  for (const { m, i, color, base } of parts) {
    const { r, g, b } = m.material.color;
    for (let j = 0; j < base.length; j += 3) {
      const x = base[j] - horse.x, z = base[j + 2] - horse.z;
      xyz.push((x * c - z * s) / size, base[j + 1] / size, (z * c + x * s) / size);
      rgb.push(r * color.array[i + j], g * color.array[i + j + 1], b * color.array[i + j + 2]);
    }
  }
  const skin = new T.BufferGeometry(), pos = new T.Float32BufferAttribute(xyz, 3);
  skin.setAttribute("position", pos.setUsage(T.DynamicDrawUsage));
  skin.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  skin.computeVertexNormals();
  skin.computeBoundingSphere();
  skin.boundingSphere.radius += 0.82;
  const mount = new T.Mesh(skin, new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }));
  if (paint) GloryAtlas.finish(T, mount.material, "stone");
  mount.castShadow = mount.receiveShadow = true;
  mount.scale.setScalar(size);
  root.add(mount);
  let stood = true;
  function atRest(done) {
    if (stood === done) return;
    stood = done;
    for (const { i, position, base } of parts) {
      if (done) position.array.set(base, i);
      else position.array.fill(0, i, i + base.length);
      position.needsUpdate = true;
    }
  }
  function fade(obj, alpha) {
    obj.visible = alpha > 0;
    if (!obj.visible) return;
    obj.traverse((m) => {
      if (!m.isMesh) return;
      m.material.transparent = alpha < 1;
      m.material.opacity = alpha;
      m.castShadow = alpha > 0.46;
    });
  }
  function walk(q, a, terrain) {
    const nod = 0.09 * sin(2 * q + 0.31) * a, bob = 0.044 * cos(2 * q) * a;
    for (let j = 0; j < xyz.length; j += 3) {
      let x = xyz[j], y = xyz[j + 1], z = xyz[j + 2];
      const tail = clamp((-x - 1.81) * 3) * clamp((3.46 - y) / 2.5);
      const neck = clamp((x - 0.84) * 1.1) * clamp((y - 2.88) * 1.6 + (x - 1.31) * 1.87);
      if (y < 2.28 && x > -2 && Math.abs(x) > 0.58) {
        const fore = x > 0, phase = q + (z < 0 ? pi : 0) + (fore ? pi / 2 : 0);
        const lift = Math.max(0, -cos(phase)), weight = range(y, 2.28, 0.66) * a;
        const knee = Math.sin(pi * clamp((y - 0.61) / 1.67)) * lift * a;
        x += 0.55 * sin(phase) * weight + (fore ? 0.26 : -0.21) * knee;
        y += 0.34 * lift * lift * weight + bob * (1 - weight) + terrain(x) * range(y, 1.98, 0.63);
      } else {
        x -= nod * (y - 3.04) * neck;
        y += bob + nod * (x - 0.88) * neck;
        z += tail * 0.23 * sin(q + 0.22) * a;
      }
      pos.setXYZ(j / 3, x, y, z);
    }
    pos.needsUpdate = true;
    return bob + nod * 1.49;
  }
  const rod = new T.CylinderGeometry(1, 1, 1, 7);
  const up = new T.Vector3(0, 1, 0), axis = new T.Vector3();
  const skinTone = 13142364, leather = 3811100, linen = 14732205, oak = 10050864;
  function builder(group) {
    const colors = /* @__PURE__ */ new Map();
    return function(paint2, r) {
      if (!colors.has(paint2)) colors.set(paint2, new T.MeshLambertMaterial({ color: paint2 }));
      const a = new T.Mesh(rod, colors.get(paint2));
      group.add(a);
      a.receiveShadow = true;
      return (start, end) => {
        axis.set(end[0] - start[0], end[1] - start[1], end[2] - start[2]);
        a.scale.set(r, axis.length(), r);
        a.position.set(...start).addScaledVector(axis, 0.5);
        a.quaternion.setFromUnitVectors(up, axis.normalize());
      };
    };
  }
  function hand(mallet) {
    const actor = new T.Group(), torso = new T.Group(), build = builder(actor), body = builder(torso);
    root.add(actor);
    actor.add(torso);
    if (mallet) actor.scale.z = -1;
    const vest = mallet ? 8934713 : 3558486, breeches = mallet ? 5326905 : 11901026;
    body(breeches, 0.375)([0, 1.57, 0], [0, 2.04, 0]);
    body(linen, 0.392)([0, 1.99, 0], [-0.19, 2.93, 0]);
    body(vest, 0.43)([0, 1.98, 0], [-0.16, 2.83, 0]);
    body(leather, 0.44)([-0.031, 2.06, 0], [-0.025, 2.19, 0]);
    body(11356977, 0.285)([-0.16, 2.87, 0], [-0.22, 3.05, 0]);
    body(skinTone, 0.28)([-0.24, 3.03, 0], [-0.28, 3.5, 0]);
    body(6832428, 0.236)([-0.086, 3.175, 0], [-0.09, 3.47, 0]);
    body(3155748, 0.57)([-0.23, 3.46, 0], [-0.23, 3.55, 0]);
    body(4471604, 0.328)([-0.23, 3.55, 0], [-0.27, 3.79, 0]);
    body(11504469, 0.336)([-0.23, 3.55, 0], [-0.24, 3.62, 0]);
    const legs = [-1, 1].map((side) => {
      const thigh = build(breeches, 0.211), boot = build(leather, 0.159), foot = build(leather, 0.136);
      const sleeve = body(linen, 0.152), arm = body(skinTone, 0.114), glove = body(oak, 0.135);
      return (phase, a, hit, y) => {
        const z = side * 0.208, lift = Math.max(0, -side * cos(phase)) * a, step = side * 0.504 * sin(phase) * a;
        const ankle = [step + 0.16 * side * (1 - a), 0.162 + 0.26 * lift, z];
        const knee = [0.46 * step - 0.286 * lift - 0.11, 0.94 + 0.124 * lift, z];
        thigh([0, 1.89 + y, z], knee);
        boot(knee, ankle);
        foot([ankle[0] + 0.11, ankle[1], z], [ankle[0] - 0.372, ankle[1], z]);
        const elbow = side < 0 ? [0.09 - 0.41 * step, 2.19, -0.57] : mallet ? [-0.7, 2.49 + 0.47 * hit, 0.63] : [0.32, 2.31, 0.55];
        const tip = side < 0 ? [-0.18 - 0.84 * step, 1.78, -0.49] : mallet ? [-1.21, 2.36 + 0.74 * hit, 0.48] : [0.77, 2.48, 0.54];
        sleeve([-0.14, 2.826, side * 0.331], elbow);
        arm(elbow, tip);
        glove(tip, [tip[0] - 0.136, tip[1], tip[2]]);
      };
    });
    const shaft = mallet && body(oak, 0.077), head = mallet && body(5585187, 0.184);
    return (x, y, z, phase, a, hit, opacity) => {
      fade(actor, opacity);
      if (!actor.visible) return;
      const bounce = 0.072 * a * sin(2 * phase);
      actor.position.set(x, y, z);
      torso.position.y = bounce;
      for (const pose of legs) pose(phase, a, hit, bounce);
      if (mallet) {
        const height = 2.76 + 1.23 * hit;
        shaft([-1.17, 2.36 + 0.74 * hit, 0.48], [-1.78 + 0.73 * hit, height, 0.48]);
        head([-2 + 0.73 * hit, height, 0.48], [-1.51 + 0.73 * hit, height, 0.48]);
      }
    };
  }
  const groom = hand(false), carpenter = level === 2 && hand(true);
  const lead = new T.Group(), cord = builder(lead), links = Array.from({ length: 7 }, () => cord(14990199, 0.055));
  const halter = cord(11237442, 0.26);
  root.add(lead);
  function seek(t) {
    if (carpenter) carpenter(
      gateX + 3,
      0.06,
      gateZ + 2.23,
      0,
      0,
      t < 0.36 ? 1 : 0.5 + 0.5 * cos((t - 0.36) * pi * 34),
      range(t, 0.174, 0.225) * range(t, 0.531, 0.477)
    );
    if (t < 0.29) {
      mount.visible = lead.visible = false;
      groom(0, 0, 0, 0, 0, 0, 0);
      return;
    }
    paddock(t);
    atRest(t >= 0.889);
    const alpha = range(t, 0.508, 0.556), exit = range(t, 0.961, 0.9);
    fade(mount, stood ? 0 : alpha);
    fade(lead, alpha * range(t, 0.924, 0.861));
    const progress = range(t, 0.499, 0.887), x = 27.2 + (horse.x - 27.2) * progress;
    const inside = range(x, gateX + 0.58, horse.x), z = gateZ + (horse.z - gateZ) * inside;
    const yaw = pi + (horse.yaw - pi) * inside;
    const walkAmount = range(t, 0.517, 0.568) * range(t, 0.887, 0.834);
    const distance = 27.2 - x, phase = distance * 1.94, step = distance * 2.65;
    const driveway = (x2, z2) => {
      const turf = surface ? Math.max(-0.68, Math.min(1.18, surface(x2, z2))) : 0;
      const dirt = range(x2, gateX + 2.16, gateX + 0.98);
      return 0.012 + 0.36 * dirt + turf * (1 - dirt);
    };
    const ground = driveway(x, z);
    let nod = 0;
    if (mount.visible) {
      mount.position.set(x, ground - 0.36 * size, z);
      mount.rotation.y = yaw;
      const fore = (driveway(x - size * 0.91, z) - ground) / size;
      const hind = (driveway(x + size * 1.47, z) - ground) / size;
      nod = walk(phase, walkAmount, (x2) => x2 > 0 ? fore : hind);
    }
    const dx = x - 3.43 * size, dz = gateZ - 0.4 + (level === 3 ? -0.59 : -0.43) * inside;
    const road = driveway(dx, dz) + 0.016;
    groom(dx, road, dz, step, walkAmount, 0, alpha * exit);
    if (!lead.visible) return;
    const wrist = [dx + 0.713, road + 2.48 + 0.072 * walkAmount * sin(2 * step), dz + 0.54];
    const knot = [x + cos(yaw) * 2.226 * size, ground + (3.53 + nod) * size, z - sin(yaw) * 2.226 * size];
    halter([knot[0] - 0.081, knot[1] + 0.166, knot[2]], [knot[0] + 0.05, knot[1] + 0.336, knot[2]]);
    let prev = wrist;
    for (const [j, link] of links.entries()) {
      const f = (j + 1) / links.length;
      const next = wrist.map((v, k) => v + f * (knot[k] - v));
      next[1] -= 0.37 * sin(pi * f);
      link(prev, next);
      prev = next;
    }
  }
  return seek;
};
