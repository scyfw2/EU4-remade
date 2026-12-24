"use strict";
window.GloryWreckage = /* @__PURE__ */ (() => {
  const clamp = (t) => Math.max(0, Math.min(1, t));
  const ease = (t) => {
    t = clamp(t);
    return t * t * (3 - 2 * t);
  };
  function bind(_T, group, d) {
    const mesh = group.children[0], geo = mesh.geometry;
    const p = geo.attributes.position, n = geo.attributes.normal;
    const xyz = p.array.slice(), normals = n.array.slice();
    const c = Math.cos(group.rotation.y), s = Math.sin(group.rotation.y);
    const x = d.dx * c - d.dz * s, z = (d.dx * s + d.dz * c) * Math.sign(group.scale.z);
    const update = d.family === "ship" ? founder(group, mesh, xyz, x, z, d) : collapse(group, mesh, xyz, x, z, d);
    const culled = mesh.frustumCulled;
    mesh.frustumCulled = false;
    function pose(t) {
      mesh.visible = t < 0.96;
      if (!mesh.visible) return;
      update(t, p.array);
      p.needsUpdate = true;
      geo.computeVertexNormals();
    }
    function clear() {
      p.array.set(xyz);
      p.needsUpdate = true;
      n.array.set(normals);
      n.needsUpdate = true;
      mesh.visible = true;
      mesh.frustumCulled = culled;
      mesh.position.set(0, 0, 0);
      mesh.rotation.set(0, 0, 0);
      if (group.userData.rig && group.children[1]) group.children[1].visible = true;
    }
    return { pose, clear };
  }
  function founder(group, mesh, base, dx, dz, d) {
    const { fit, deck, spars } = group.userData.rig;
    const steam = fit === "ironclad", transport = fit === "transport";
    const hit = d.kind === "shell", burn = d.kind === "fire";
    const side = Math.abs(dz) > 0.23 ? Math.sign(dz) : d.seed < 0.5 ? -1 : 1;
    const end = Math.abs(dx) > 0.31 ? Math.sign(dx) : d.seed < 0.5 ? 1 : -1;
    const hinge = steam ? 7.1 : deck + 1.56;
    const points = steam ? [-5, 1.88] : spars.map((a) => a[0]);
    const masts = points.map((x) => ({ x, verts: [] }));
    for (let i = 0; i < base.length; i += 3) {
      if (base[i + 1] <= hinge) continue;
      let closest = masts[0];
      for (const m of masts) if (Math.abs(base[i] - m.x) < Math.abs(base[i] - closest.x)) closest = m;
      closest.verts.push(i);
    }
    const wake = group.children[1];
    return (t, a) => {
      if (wake) wake.visible = t < 0.13;
      const jolt = Math.sin(clamp(t / 0.245) * Math.PI) * (hit ? 0.16 : 0.061);
      const flood = ease((t - (burn ? 0.2 : 0.12)) / 0.82);
      const bow = ease((t - 0.29) / 0.665);
      const list = steam ? 0.63 : transport ? 1.02 : 0.88;
      mesh.rotation.set(side * (jolt + list * flood), 0, end * (0.054 * jolt + (steam ? 0.52 : 0.35) * bow), "ZXY");
      mesh.position.y = -0.61 * jolt - 3.4 * ease(t / 0.6) - (steam ? 24 : 26) * bow * bow;
      mesh.position.x = dx * (jolt * 7 + flood * 2.38);
      mesh.position.z = dz * (jolt * 5 + flood * 1.78);
      for (const m of masts) {
        const delay = 0.13 + (m.x * end + 16) * 6e-3 + (hit ? 0 : 0.105);
        const drop = clamp((t - delay) / 0.55);
        const fall = drop * drop * (2 - drop);
        const theta = side * fall * (steam ? 0.66 : burn ? 1.06 : 0.83);
        const c = Math.cos(theta), s = Math.sin(theta);
        for (const i of m.verts) {
          const y = base[i + 1] - hinge, z = base[i + 2];
          const k = clamp(y * 0.48);
          a[i + 1] = base[i + 1] + (y * (c - 1) - z * s) * k;
          a[i + 2] = z + (y * s + z * (c - 1)) * k;
        }
      }
    };
  }
  function collapse(group, mesh, base, dx, dz, d) {
    const sections = group.userData.sections;
    const fire = d.kind === "fire", siege = d.kind === "shell";
    const side = d.seed > 0.5 ? 1 : -1;
    const wall = [];
    for (let i = 0, part = 0; i < base.length; ) {
      const item = sections[part];
      if ((item == null ? void 0 : item.start) === i) {
        i = item.end;
        part++;
        continue;
      }
      const x = base[i], y = base[i + 1], z = base[i + 2];
      const reach = (x * dx + z * dz + 26) / 52, dist = Math.hypot(x, z);
      const jitter = 0.5 + 0.5 * Math.sin(x * 1.37 + z * 1.9);
      const delay = (fire ? 0.19 : 0.045) + clamp(reach) * 0.29 + 0.067 * jitter;
      if (y > 0) wall.push({
        i,
        delay,
        dx: x * 0.129 + 0.84 * dx,
        dz: z * 0.129 + 0.84 * dz,
        drop: Math.min(1, y * 0.21),
        floor: Math.min(y, 0.62 + 1.23 * jitter + 0.13 * Math.cos(dist))
      });
      i += 3;
    }
    const objects = sections.map((section) => {
      const [x, y, z] = section.pivot;
      const gun = section.role === "gun", keep = section.role === "keep";
      const delay = (gun && siege ? 0.03 : fire ? 0.2 : 0.105) + 0.17 * clamp(0.5 + (x * dx + z * dz) / 48);
      const yaw = Math.atan2(dz, dx) + side * (gun ? 0.55 : keep ? -0.37 : 0.085);
      return { ...section, x, y, z, delay, gun, keep, u: Math.cos(yaw), v: Math.sin(yaw) };
    });
    return (t, a) => {
      const subside = ease((t - 0.74) / 0.22);
      for (const m of wall) {
        const i = m.i, k = clamp((t - m.delay) / 0.367), drop = k * k;
        const shove = m.drop * drop * (1.45 - 0.45 * k);
        a[i] = base[i] + m.dx * shove;
        a[i + 2] = base[i + 2] + m.dz * shove;
        a[i + 1] = base[i + 1] * (1 - drop) + m.floor * drop;
      }
      for (const o of objects) {
        const k = clamp((t - o.delay) / (o.gun ? 0.43 : 0.49));
        const slide = k * k * (1.42 - 0.42 * k);
        const rad = (o.gun ? 0.982 : o.keep ? 1.405 : 1.07) * slide;
        const c = Math.cos(rad), s = Math.sin(rad);
        const h = o.y * (1 - slide) + (o.gun ? 2.28 : 1.16) * slide + (o.gun && siege ? 4.2 * Math.sin(Math.PI * k) : 0);
        const travel = (o.gun ? 4.2 : 1.87) * slide;
        for (let i = o.start; i < o.end; i += 3) {
          const x = base[i] - o.x, y = base[i + 1] - o.y, z = base[i + 2] - o.z;
          const along = x * o.u + z * o.v;
          const shift = travel + along * (c - 1) + y * s;
          a[i] = base[i] + shift * o.u;
          a[i + 1] = h + y * c - along * s;
          a[i + 2] = base[i + 2] + shift * o.v;
        }
      }
      mesh.position.y = -8 * subside;
    };
  }
  return { bind };
})();
