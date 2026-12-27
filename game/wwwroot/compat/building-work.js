"use strict";
window.GloryBuildingWork = /* @__PURE__ */ (() => {
  const projects = (st) => {
    var _a, _b, _c, _d, _e;
    return (_e = (_d = (_a = st.corps) == null ? void 0 : _a.projects) != null ? _d : (_c = (_b = st.corps) == null ? void 0 : _b.budget) == null ? void 0 : _c.builds) != null ? _e : [];
  };
  let encoded, coverage;
  function visible(st, i) {
    var _a;
    const levels = (_a = st.corps) == null ? void 0 : _a.levels;
    if (!levels) return true;
    if (typeof levels !== "string") return !!levels[i];
    if (encoded !== levels) {
      encoded = levels;
      coverage = atob(levels);
    }
    return !!coverage.charCodeAt(i);
  }
  function street(plot, ground) {
    const { mesh, outskirts } = plot, { x: X, y: Y, z: Z } = mesh.position;
    const grid = GloryRiverBlocks.grid(X, Z, 160);
    grid.stamp(mesh, Y + 1.37);
    for (const post of Object.values(plot.yard || {})) grid.lane(post.x, post.z, post.x, post.z, 5.5);
    for (const house of outskirts || []) grid.footprint(house, true);
    let best;
    for (const width of [13, 10, 8]) {
      const narrow = width === 8, steps = narrow ? 48 : 24;
      const shifts = narrow ? [0, -3, 3, -6, 6, -9, 9, -12, 12, -15, 15, -18, 18] : [0, -6, 6, -11, 11];
      for (let j = 0; j < steps; j++) {
        const yaw = j * 2 * Math.PI / steps, nx = Math.sin(yaw), nz = Math.cos(yaw);
        for (const across of shifts) for (let r = narrow ? 6.5 : 10; r < 27; r += narrow ? 1 : 1.5) {
          const x = nx * r + nz * across, z = nz * r - nx * across;
          const radius = x * x + z * z;
          if (radius < 11 * 11 || radius > 28 * 28) continue;
          const priority = nz * 4.1 + z * 0.16 + width * 0.32 - Math.abs(r - 18) * 0.12 - Math.max(0, radius - 23 * 23) * 0.022;
          if (best && best.score >= priority + 4.2) continue;
          const clear = (u, v, w, d) => grid.footprint({ x: X + x + u * nz + v * nx, z: Z + z - u * nx + v * nz, w, d, nx, nz });
          if (!clear(0, narrow ? 2.27 : 2.8, width + 0.65, narrow ? 4.54 : 5.6)) continue;
          const back = width * 0.32;
          const close = [-back, 0, back].filter((u) => !clear(u, -1.45, 2, 2.8)).length;
          const score = close * 1.4 + priority;
          if (best && best.score >= score) continue;
          let low = 0, high = 0;
          for (const u of [-width / 2, 0, width / 2]) for (const v of [0, 2.6, 5.4]) {
            const h = ground(x + u * nz + v * nx, z - u * nx + v * nz);
            low = Math.min(h, low);
            high = Math.max(h, high);
          }
          if (high - low > 1.55) continue;
          best = { x, z, yaw, width, score, y: low };
        }
      }
      if ((best == null ? void 0 : best.score) > 13.5) return best;
    }
    return best || { x: 0, z: 19, y: 0, yaw: 0, width: 8 };
  }
  function create(T, scene, plots, altitude, discard) {
    const lots = /* @__PURE__ */ new Map(), sites = /* @__PURE__ */ new Map();
    function release(i) {
      const site = sites.get(i);
      if (!site) return;
      discard(site.root);
      sites.delete(i);
    }
    function remove(i) {
      release(i);
      lots.delete(i);
    }
    function locate(i, item, field) {
      lots.set(i, { origin: item.position, yaw: item.rotation.y, k: item.scale.x, field });
    }
    function assemble(i, kind, turns, depot) {
      var _a;
      const { origin, yaw, k, field } = lots.get(i), mesh = (_a = plots.get(i)) == null ? void 0 : _a.mesh;
      const root = new T.Group(), rigs = [], late = turns === 1;
      root.name = depot ? "Depot construction" : "Building construction";
      root.userData.cell = i;
      if (mesh) mesh.add(root);
      else {
        root.position.copy(origin);
        scene.add(root);
      }
      if (kind !== "city") {
        root.rotation.y = yaw;
        root.scale.setScalar(k);
      }
      const a = Math.cos(root.rotation.y), b = Math.sin(root.rotation.y), scale = root.scale.x;
      const ground = (x, z) => (altitude(origin.x + scale * (a * x + b * z), origin.z + scale * (a * z - b * x)) - origin.y) / scale;
      function face(x, z, width, height, y = 0, yaw2 = 0, size = 1.36) {
        const reach = late ? height : height * 0.75;
        const rig = GloryUpgradeRig(T, { width: width / size, height: reach / size, hoist: !rigs.length });
        rig.root.position.set(x, y, z);
        rig.root.rotation.y = yaw2;
        rig.root.scale.setScalar(size);
        root.add(rig.root);
        rigs.push(rig);
      }
      let approaches;
      if (kind === "city") {
        const { x, y, z, width, yaw: yaw2 } = street(plots.get(i), ground), nx = Math.sin(yaw2), nz = Math.cos(yaw2);
        face(x, z, width, (depot ? 9.6 : 12.8) - y, y, yaw2, Math.min(1.5, width / 7));
        const offset2 = width === 8 ? 3.98 : 4.85;
        approaches = [-0.29, 0.29].map((k2) => [x + nz * k2 * width + nx * offset2, z - nx * k2 * width + nz * offset2, yaw2 + k2 * 0.35, y]);
      } else if (kind === "stable") {
        face(0, -5.96, 10.64, 13.25);
      } else if (kind === "industry" || kind === "factory") {
        face(-4.3, -6.18, 11.6, 12.6);
        approaches = [[-3.7, 12.04, 0.11, 0.45], [3.75, 12.31, -0.29, 0.45]];
      } else if (kind === "port") {
        face(-8, -12.04, 16.4, 8.84, 5.41, 0, 1.15);
      } else if (field) {
        const [x, z] = field.plot(0.43, -0.52);
        face(x, z + 3.42, 8.64, 5.51, ground(x, z + 3.42), -0.04, 1);
      } else {
        const airfield = kind === "airfield", x = airfield ? -7 : 0, z = airfield ? -4.69 : -9;
        face(x, z, 11.2, airfield ? 5.72 : 8.6, ground(x, z), 0, 1.15);
        approaches = [[-5, 7, -0.07, 0], [5, 7, 0.07, 0]];
      }
      const signs = GloryUpgradeSigns(T, { root, kind, field, ground, approaches });
      const phase = late ? 0.63 : 0.36, offset = i * 0.731 % 5.8;
      for (const rig of rigs) rig.seek(phase);
      signs(phase);
      function animate(phase2, seconds) {
        const clock = seconds + offset;
        for (let j = 0; j < rigs.length; j++) rigs[j].cycle(clock, j);
        signs(0.5 + 0.25 * Math.sin(clock * 1.6));
      }
      return { root, model: mesh || root, phase, action: { animate }, late, depot };
    }
    function sync(st) {
      const active = /* @__PURE__ */ new Set();
      let dirty = false;
      function work(i, turns, depot) {
        if (!lots.has(i) || active.has(i) || !(turns > 0)) return;
        active.add(i);
        const old = sites.get(i);
        if (old && old.late === (turns === 1) && old.depot === depot) return;
        release(i);
        sites.set(i, assemble(i, st.cells[i].buildingKind, turns, depot));
        dirty = true;
      }
      for (const p of projects(st)) if (!p.paused) work(p.cell, p.turns, p.level === 0);
      for (const i of lots.keys()) {
        const turns = st.cells[i].buildingConstructionTurns;
        if (turns > 0 && visible(st, i)) work(i, turns, false);
      }
      for (const i of sites.keys()) if (!active.has(i)) {
        release(i);
        dirty = true;
      }
      return dirty;
    }
    function clear() {
      for (const i of sites.keys()) release(i);
      lots.clear();
    }
    return { locate, remove, sync, clear, sites };
  }
  return { create, projects, visible };
})();
