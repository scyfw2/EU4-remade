"use strict";
window.GloryPortFlags = function(T, scene, positions) {
  const posts = /* @__PURE__ */ new Map(), station = GloryHarbor.station;
  const { x, y, z, foot, top, rise } = station;
  function install(q) {
    const root = new T.Group(), a = q.angle, c = Math.cos(a), s = Math.sin(a);
    root.position.set(q.x, 0, q.y);
    root.name = "quay-watch";
    scene.add(root);
    const point = (u, v) => [c * u + s * v, c * v - s * u];
    const [dx, dz] = point(x, z);
    return {
      port: true,
      site: q,
      origin: root.position,
      mesh: root,
      watch: { root, doors() {
      } },
      mast: { x: dx, y, z: dz, angle: a, width: 1.1, breeze: (Math.abs(s) > 0.38 ? s : c) < 0 ? Math.PI - 0.12 : 0.12 },
      // Cast the old colours into the clear strip between steps and berth.
      drop: [...point(10, 1.6), -c, s, s, c],
      landingFloor: (u, v) => {
        const along = u * c - v * s, depth = u * s + v * c;
        if (depth < -8.1 || along > top && depth < -3.15) return y;
        if (depth < -3.94 && along > foot) return rise + (y - rise) * (along - foot) / (top - foot);
        return 0.06;
      }
    };
  }
  function sites(st, plots) {
    var _a, _b;
    const all = new Map(plots);
    for (const [i, plot] of posts) {
      const q = positions.get(i), old = plot.site;
      if (!(q == null ? void 0 : q.berth) || ((_a = st.cells[i]) == null ? void 0 : _a.buildingKind) !== "port" || q.x !== old.x || q.y !== old.y || q.angle !== old.angle) {
        plot.mesh.removeFromParent();
        posts.delete(i);
      } else plot.site = q;
    }
    for (const [i, q] of positions) if (q.berth && ((_b = st.cells[i]) == null ? void 0 : _b.buildingKind) === "port") {
      if (!posts.has(i)) posts.set(i, install(q));
      all.set(i, posts.get(i));
    }
    return all;
  }
  function clear() {
    for (const post of posts.values()) post.mesh.removeFromParent();
    posts.clear();
  }
  function landing(plot, ship) {
    var _a, _b;
    const site = plot.site, a = site.angle, c = Math.cos(a), s = Math.sin(a);
    const band = new T.Group(), size = 0.81;
    band.name = "port-landing";
    band.rotation.y = a;
    band.scale.setScalar(size);
    plot.mesh.add(band);
    const { ink, tar, honey, cream, red, blue, material, beads, planks, batches, drop, line, shift, blend, hull, sailor, arm, row } = GloryWreckage.launchKit(T, band);
    const u = ((_a = ship == null ? void 0 : ship.position.x) != null ? _a : site.berth.x) - site.x, v = ((_b = ship == null ? void 0 : ship.position.z) != null ? _b : site.berth.y) - site.y;
    const beam = ship ? ship.scale.x * ship.userData.waterline.halfWidth : 2;
    const deck = ship ? ship.scale.y * ship.userData.rig.deck * 0.78 : 0;
    const bx = u * c - v * s - 8.9, bz = Math.max(-0.8, u * s + v * c - beam - 2.3), end = foot - 4.96;
    const step = (t, l, r) => {
      const k = Math.max(0, Math.min(1, (t - l) / (r - l)));
      return k * k * (3 - 2 * k);
    };
    const local = new T.Vector3();
    function pose(t, q) {
      const at = (lo, hi) => step(t, lo, hi);
      const alpha = at(0, 0.035) * (1 - at(0.953, 1));
      material.opacity = hull.material.opacity = alpha;
      for (const mesh of batches) mesh.count = 0;
      const lower = at(0.01, 0.084), run = at(0.065, 0.354), cross = step(run, 0, 1);
      const depth = bz + (z - bz) * cross - 1.63 * at(0.036, 0.115) * (1 - cross);
      const launchY = deck * (1 - lower) + 0.09 * Math.sin(51 * t);
      const yaw = Math.atan2(6 * run * (1 - run) * (bz - z), end - bx);
      hull.position.set((bx + (end - bx) * run) / size, launchY / size, depth / size);
      hull.rotation.set(0.05 * Math.cos(t * 39), yaw, 0.026 * Math.sin(t * 57), "YXZ");
      hull.updateMatrix();
      const boat = (x2, y2, z2) => local.set(x2, y2, z2).applyMatrix4(hull.matrix).toArray();
      const rowing = at(0.082, 0.28), fold = 1 - at(0.066, 0.108) + at(0.203, 0.272);
      row(boat, rowing, rowing * 6 * Math.PI, 1 - fold, fold);
      const hop = at(0.323, 0.405), climb = at(0.388, 0.516);
      const walk = climb * (1 - climb) * 4 + q.walk;
      const stride = t * 157;
      const along = foot + 0.21 + (x + q.x - foot - 0.21) * climb;
      const height = rise + (y - rise) * Math.min(1, (along - foot) / (top - foot));
      const hip = blend(boat(3.95, 1.01, 0), [along / size, height / size + 2.28 - 0.51 * q.crouch, z / size], hop);
      hip[1] += Math.sin(Math.PI * hop) * 0.91 + 0.12 * walk * Math.abs(Math.sin(stride));
      const shoulders = sailor(hip, blue, ink, 0.18 + 0.32 * q.crouch, 1, yaw);
      line(honey, shift(hip, 0, 0.22, 0), shift(hip, 0, 0.33, 0), 0.5);
      drop(planks, ink, shift(shoulders, 0, 0.82, 0), 0.87, 0.35, 1.57, yaw);
      drop(beads, red, shift(shoulders, -0.76 * Math.sin(yaw), 0.86, -0.76 * Math.cos(yaw)), 0.13, 0.13, 0.065);
      for (const k of [-1, 1]) {
        const pace = k * walk * Math.sin(stride), raise = walk * Math.max(0, k * Math.cos(stride));
        const ankle = blend(
          boat(4.8, 0.68, 0.29 * k),
          [(along + 0.49 * pace) / size, height / size + 0.19 + 0.4 * raise, z / size + 0.28 * k],
          hop
        );
        const leg = shift(hip, 0, 0, k * 0.28), knee = shift(blend(leg, ankle), 0.29 + 0.4 * q.crouch + 0.28 * raise, 0.02, 0);
        line(cream, leg, knee, 0.246);
        line(ink, knee, ankle, 0.198);
        drop(planks, tar, shift(ankle, 0.13, 0, 0), 0.66, 0.34, 0.38);
        const gripY = 2.03 + 0.42 * k + 0.54 * q.haul - 0.43 * q.crouch;
        const staff = [(x + q.shaft - (gripY - q.lift) * Math.tan(q.lean)) / size, (y + gripY) / size, z / size];
        const hand = shift(shoulders, 0.46 - 0.46 * pace, -0.93, 0.56 * k);
        arm(shoulders, k, blend(hand, staff, q.grip), blue, null, yaw);
      }
      for (const mesh of batches) {
        mesh.visible = mesh.count > 0;
        if (mesh.visible) {
          mesh.instanceMatrix.needsUpdate = true;
          mesh.instanceColor.needsUpdate = true;
        }
      }
    }
    function dispose() {
      band.removeFromParent();
      for (const m of batches) {
        m.dispose();
        m.geometry.dispose();
      }
      material.dispose();
      hull.geometry.dispose();
      hull.material.dispose();
    }
    return { pose, dispose };
  }
  return { sites, landing, install, clear };
};
