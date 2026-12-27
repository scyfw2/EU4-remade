"use strict";
window.GloryThrownFlag = (() => {
  const { release, height, choreography } = GloryFlagDetail, half = height / 2;
  const ease = (t) => (t = Math.max(0, Math.min(1, t)), t * t * (3 - 2 * t));
  const launch = choreography(release);
  const cols = 16, rows = 8, footprint = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const u = i / cols, v = j / rows, fold = Math.sin(14 * u + 1.2 * v);
    footprint.push([8.67 - half - 4.78 * v - u * (0.27 + 0.28 * fold), 0.07 + u * (4.35 + 0.27 * fold), fold]);
  }
  function choose(floor, start, mast, solve) {
    var _a, _b, _c;
    let best;
    const yaw = (((_a = window.Glory3D) == null ? void 0 : _a.yaw) || 0) * Math.PI / 180;
    const pitch = ((_c = (_b = window.Glory3D) == null ? void 0 : _b.pitch) != null ? _c : 43) * Math.PI / 180;
    const sx = Math.sin(yaw), sz = Math.cos(yaw), rise = 1 / Math.tan(pitch);
    for (let n = 0; n < 36; n++) {
      const ray = n % 2 === 0 ? -n / 2 : (n + 1) / 2;
      const a = ray * Math.PI / 18 - mast.angle, dx = Math.cos(a), dz = Math.sin(a);
      for (let d = 8; d <= 32; d++) {
        const x = start.x + dx * d, z = start.z + dz * d, r = Math.hypot(x, z);
        if (r > 34 || r < 6) continue;
        const base = 0.26 * Math.abs(d - 16) + 0.94 * Math.abs(ray) + 3 * Math.max(0, Math.abs(ray) - 5) + 0.32 * Math.max(0, r - 27) - 2 * (dx * sx + dz * sz);
        if (best && base > best.cost) continue;
        const h = floor(x, z);
        if (best && base + 12 * Math.max(0, h - floor.ground(x, z) - 1.2) > best.cost) continue;
        for (const turn of [0, 1.16, -1.16, Math.PI / 2, -Math.PI / 2]) {
          const ux = Math.cos(a + turn), uz = Math.sin(a + turn);
          for (const sign of [1, -1]) {
            const vx = -uz * sign, vz = ux * sign;
            let cost = base + 0.35 * Math.abs(turn) + 0.56 * (1 - vx * Math.sign(mast.x || 1));
            const check = (i, j) => {
              const px = x + ux * i + vx * j, pz = z + uz * i + vz * j, level = floor(px, pz);
              cost += Math.max(0, Math.abs(level - h) - 0.44) * 4 + Math.max(0, level - floor.ground(px, pz) - 1.2) * 12 + (floor.dry(px, pz) ? 0 : 80) + Math.max(0, Math.hypot(px, pz) - 34) * 0.24;
            };
            for (let i = -5; i <= 5 && (!best || cost < best.cost); i++) {
              check(i, 0);
              if (i >= -1 && i <= 4) for (let j = 1; j <= 5; j++) check(i, j);
            }
            if (best && cost >= best.cost) continue;
            for (let t = 0.25; t < 1; t += 0.125) {
              const y = start.y + (h - start.y) * t * t + 9 * t * (1 - t);
              cost += Math.max(0, floor(start.x + dx * d * t, start.z + dz * d * t) + 2.3 - y) * 6;
            }
            if (best && cost >= best.cost) continue;
            const path = solve(x, z, ux, uz, vx, vz);
            cost += 4 * Math.max(0, path.arc - 3) + 32 * Math.max(0, path.roughness - 0.34);
            if (best && cost >= best.cost) continue;
            for (const [i, j] of footprint) {
              const px = x + path.dir.x * i + vx * j, pz = z + path.dir.z * i + vz * j;
              if (floor(px, pz) - floor.ground(px, pz) > 1.5 || !floor.dry(px, pz)) {
                cost += 80;
                break;
              }
            }
            for (const [i, j] of [[-3, 0], [2, 0], [2, 2.5], [2, 4]]) {
              const px = x + ux * i + vx * j, pz = z + uz * i + vz * j;
              for (let k = 1; k <= 24; k++) {
                if (floor(px + sx * k, pz + sz * k) > h + k * rise) {
                  cost += 9;
                  break;
                }
              }
            }
            if (!best || cost < best.cost) best = { ...path, cost };
          }
        }
      }
    }
    return best;
  }
  return function(T, plot, routeHeight, stem, map) {
    var _a;
    const floor = plot.landingFloor || GloryFlagLanding(plot, routeHeight), { mast, watch } = plot;
    const vec = (x, y, z) => new T.Vector3(x, y, z);
    const startRot = new T.Quaternion().setFromEuler(new T.Euler(0, mast.angle, launch.lean, "YXZ"));
    const base = vec(launch.shaft, launch.lift, 0).applyAxisAngle(vec(0, 1, 0), mast.angle).add(vec(mast.x, mast.y, mast.z));
    const start = vec(0, half, 0).applyQuaternion(startRot).add(base);
    startRot.multiply(new T.Quaternion().setFromAxisAngle(
      vec(0, 1, 0),
      ((_a = mast.breeze) != null ? _a : mast.x < 0 ? Math.PI - 0.12 : 0.12) - mast.angle
    ));
    const rot = new T.Quaternion(), axis = vec(), center = vec();
    function flight(t, { end: end2, endRot, arc: arc2 }) {
      rot.slerpQuaternions(startRot, endRot, t);
      axis.set(0, 1, 0).applyQuaternion(rot);
      center.lerpVectors(start, end2, t);
      center.y = start.y + (end2.y - start.y) * t * t + 4 * arc2 * t * (1 - t);
    }
    function solve(x, z, ux, uz, vx, vz) {
      const along = (i) => floor(x + ux * i, z + uz * i);
      const slope = (along(half) - along(-half)) / height;
      let h = along(0);
      let low = h;
      for (let i = -half; i <= half; i += 0.125) {
        const level = along(i) - i * slope;
        h = Math.max(h, level);
        low = Math.min(low, level);
      }
      const end2 = vec(x, h + 0.18, z), dir2 = vec(ux, slope, uz).normalize(), side2 = vec(vx, 0, vz);
      const endRot = new T.Quaternion().setFromRotationMatrix(
        new T.Matrix4().makeBasis(side2, dir2, side2.clone().cross(dir2))
      );
      const path2 = { end: end2, endRot, dir: dir2, side: side2, arc: 0, roughness: h - low };
      let arc2 = 2.2;
      for (let k = 1; k < 80; k++) {
        const t = k / 80;
        flight(t, path2);
        for (let j = 0; j <= 28; j++) {
          const i = height * j / 28 - half;
          const below = floor(center.x + axis.x * i, center.z + axis.z * i);
          arc2 = Math.max(arc2, (below + 0.34 - center.y - axis.y * i) / (4 * t * (1 - t)));
        }
      }
      path2.arc = arc2;
      return path2;
    }
    const path = plot.drop ? solve(...plot.drop) : choose(floor, start, mast, solve), { end, dir, side, arc } = path;
    const pole = new T.Mesh(stem.clone(), new T.MeshLambertMaterial({ vertexColors: true }));
    const cloth = new T.Mesh(
      new T.PlaneGeometry(1, 1, cols, rows),
      new T.MeshBasicMaterial({ map, side: T.DoubleSide, alphaTest: 0.09, vertexColors: true })
    );
    const { position, uv } = cloth.geometry.attributes;
    const color = new T.BufferAttribute(new Float32Array(uv.count * 3), 3);
    cloth.geometry.setAttribute("color", color);
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    cloth.userData.sharedTexture = true;
    cloth.frustumCulled = false;
    pole.name = "fallen-staff";
    cloth.name = "fallen-colours";
    watch.root.add(pole, cloth);
    const vertex = vec(), world = plot.mesh.position;
    const offset = (world.x + base.x) * 0.067 + (world.z + base.z) * 0.11;
    function update(p, wind) {
      const time = (p - release) / 0.248, t = Math.min(1, time);
      flight(t, path);
      const hop = Math.max(0, Math.min(1, (time - 1) / 0.21));
      const bounce = 4 * hop * (1 - hop);
      if (bounce) {
        center.y += 0.68 * bounce;
        rot.premultiply(new T.Quaternion().setFromAxisAngle(side, 0.087 * bounce));
      }
      pole.position.set(0, -half, 0).applyQuaternion(rot).add(center);
      pole.quaternion.copy(rot);
      const relax = ease((time - 0.77) / 0.49), opacity = 1 - ease((p - 0.901) / 0.096);
      const spread = (mast.width || 1) * (1 - 0.965 * launch.roll);
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i), v = uv.getY(i);
        const phase = wind * 4.1 - 6.95 * u + offset;
        const swell = Math.sin(phase) + 0.21 * Math.cos(phase * 2.1 - v * 2);
        const wave = u * spread * (0.93 * swell + 0.33 * Math.sin(phase - v * 2.4));
        const curl = Math.sin(13 * u) * (1 - spread) * 0.11 + spread * (0.85 + 1.28 * v) * u;
        const [along, across, fold] = footprint[i];
        vertex.set(
          (0.095 + u * (8.4 - 0.12 * swell)) * spread * (1 - relax) + across * relax * (mast.width || 1),
          (8.67 - 4.78 * v - u * (0.42 - 0.24 * swell) * spread) * (1 - relax) + (along + half) * relax,
          (wave + curl) * (1 - relax)
        ).applyQuaternion(rot).add(pole.position);
        vertex.addScaledVector(dir, -0.96 * u * Math.sin(Math.PI * t));
        const ground = floor(vertex.x, vertex.z);
        const hem = ground + 0.16 + 0.21 * fold * fold;
        const settle = relax * (1 - bounce) * ease(u * 1.6);
        vertex.y = Math.max(ground + 0.117, vertex.y + (hem - vertex.y) * settle);
        const light = 1 - relax * (0.31 + 0.15 * fold + 0.085 * Math.cos(25 * u - 2 * v));
        color.setXYZ(i, light, light, light);
        position.setXYZ(i, vertex.x, vertex.y, vertex.z);
      }
      position.needsUpdate = color.needsUpdate = true;
      for (const m of [pole, cloth]) {
        if (m.material.transparent !== opacity < 1) {
          m.material.transparent = opacity < 1;
          m.material.needsUpdate = true;
        }
        m.material.opacity = opacity;
        m.material.depthWrite = opacity === 1;
      }
    }
    function dispose() {
      for (const m of [pole, cloth]) {
        m.removeFromParent();
        m.geometry.dispose();
        m.material.dispose();
      }
    }
    return { update, dispose, end, arc };
  };
})();
