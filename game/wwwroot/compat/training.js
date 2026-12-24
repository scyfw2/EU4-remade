"use strict";
window.GloryTraining = (() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const ease = (t) => {
    t = Math.max(0, Math.min(1, t));
    return t * t * (3 - 2 * t);
  };
  const span = (a, b, c, d, t) => ease((t - a) / (b - a)) * ease((d - t) / (d - c));
  const traverse = (t) => span(0.09, 0.28, 0.34, 0.54, t) - span(0.44, 0.64, 0.72, 0.95, t);
  function signals(T, mesh, head, foot, size) {
    const root = new T.Group();
    const [x, y, z] = head;
    const length = y - foot;
    root.position.set(x, y, z);
    const rope = new T.Mesh(new T.CylinderGeometry(0.056, 0.056, length, 4), new T.MeshBasicMaterial({ color: 5849382 }));
    rope.position.y = -length / 2;
    root.add(rope);
    mesh.add(root);
    const colors = [[16106311, 2375273], [12067364, 16772541], [1653878, 16774604]];
    const count = Math.max(1, Math.min(3, Math.floor(length / (3.5 * size))));
    const flags = [];
    const cuts = 10;
    for (let i = 0; i < count; i++) {
      const geometry = new T.BufferGeometry(), rgb = [], indices = [];
      const pos = new T.BufferAttribute(new Float32Array((cuts + 1) * 6), 3);
      for (let j = 0; j <= cuts; j++) {
        for (let k = 0; k < 2; k++) rgb.push(...new T.Color(colors[i][i === 0 ? k : Number(j >= 4 && j <= 6)]).toArray());
        const a = 2 * j;
        if (j < cuts) indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      geometry.setAttribute("position", pos);
      geometry.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
      geometry.setIndex(indices);
      const flag = new T.Mesh(geometry, new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }));
      flag.frustumCulled = false;
      root.add(flag);
      flags.push(flag);
    }
    function pose(t) {
      const raised = span(0, 0.23, 0.76, 1, t);
      root.visible = raised > 0;
      for (const [i, flag] of flags.entries()) {
        const cloth = flag.geometry.attributes.position;
        const hoist = length * raised - 3.42 * size * i;
        flag.visible = hoist > 0;
        if (!flag.visible) continue;
        flag.position.y = hoist - length;
        const open = ease(hoist / (size * 3.42));
        for (let j = 0; j <= cuts; j++) {
          const u = j / cuts, wave = 37 * t - 6.4 * u + 2 * i;
          const h = 2.86 * (1 - u * (i === 0 ? 0.95 : 0.11));
          for (let k = 0; k < 2; k++) cloth.setXYZ(
            2 * j + k,
            -size * u * (5.5 + 0.21 * Math.sin(wave)) * open,
            -size * open * (h * k + u * (0.28 + 0.32 * Math.sin(wave))),
            size * u * open * (1.31 * Math.cos(wave + k * 0.24) + 0.34)
          );
        }
        cloth.needsUpdate = true;
        flag.geometry.computeVertexNormals();
      }
    }
    return { pose, reset() {
      mesh.remove(root);
      for (const o of root.children) {
        o.geometry.dispose();
        o.material.dispose();
      }
    } };
  }
  function battery(T, fort) {
    const model = fort.children[0], attrs = model.geometry.attributes;
    const guns = (fort.userData.sections || []).filter((p) => p.role === "gun").map((p) => ({
      ...p,
      xyz: attrs.position.array.slice(p.start, p.end),
      normal: attrs.normal.array.slice(p.start, p.end)
    }));
    const mast = fort.userData.signal;
    const hoist = mast && signals(T, model, mast.head, mast.foot, 0.91);
    function turn(t) {
      for (const [i, g] of guns.entries()) {
        const s = guns.length === 1 ? 0.33 : 0.16;
        const a = s * traverse(t - i * 0.055 / Math.max(1, guns.length - 1)), c = Math.cos(a), sn = Math.sin(a);
        const [cx, , cz] = g.pivot;
        for (let j = 0; j < g.xyz.length; j += 3) {
          const at = g.start + j, dx = g.xyz[j] - cx, dz = g.xyz[j + 2] - cz;
          attrs.position.array[at] = cx + c * dx + sn * dz;
          attrs.position.array[at + 2] = cz + c * dz - sn * dx;
          attrs.normal.array[at] = c * g.normal[j] + sn * g.normal[j + 2];
          attrs.normal.array[at + 2] = c * g.normal[j + 2] - sn * g.normal[j];
        }
      }
      attrs.position.needsUpdate = attrs.normal.needsUpdate = true;
    }
    return { pose(t) {
      turn(t);
      hoist == null ? void 0 : hoist.pose(t);
    }, reset() {
      for (const g of guns) {
        attrs.position.array.set(g.xyz, g.start);
        attrs.normal.array.set(g.normal, g.start);
      }
      attrs.position.needsUpdate = attrs.normal.needsUpdate = true;
      hoist == null ? void 0 : hoist.reset();
    } };
  }
  function naval(T, ship) {
    const [hull, wake] = ship.children, { signal, guns, deck, moored } = ship.userData.rig;
    const wakeX = wake.position.x;
    const flags = signals(T, hull, signal, deck + 5, 1.24);
    const attr = hull.geometry.attributes.position;
    const pieces = guns.map((g) => ({ ...g, base: attr.array.slice(g.start, g.end) }));
    function pose(t) {
      flags.pose(t);
      const sweep = traverse(t), turn = moored ? 0.15 : 1;
      hull.rotation.y = 0.276 * turn * sweep;
      hull.rotation.x = (moored ? 0.047 : 0.108) * sweep;
      hull.rotation.z = 0.026 * Math.sin(12.57 * t) * span(0, 0.18, 0.79, 1, t);
      wake.rotation.z = hull.rotation.y;
      wake.position.x = wakeX * Math.cos(hull.rotation.y);
      wake.position.z = -wakeX * Math.sin(hull.rotation.y);
      wake.scale.y = 1 + 0.29 * turn * Math.abs(sweep);
      attr.clearUpdateRanges();
      for (const g of pieces) {
        const phase = t - 0.055 * (g.x / ship.userData.waterline.length + 0.5) - (g.dz < 0 ? 0.33 : 0);
        const back = span(0.09, 0.19, 0.31, 0.47, phase) * 1.31;
        for (let i = 0; i < g.base.length; i += 3) {
          attr.array[g.start + i] = g.base[i] - back * g.dx;
          attr.array[g.start + i + 1] = g.base[i + 1] - back * g.dy;
          attr.array[g.start + i + 2] = g.base[i + 2] - back * g.dz;
        }
        attr.addUpdateRange(g.start, g.base.length);
      }
      if (pieces.length) attr.needsUpdate = true;
    }
    return { pose, reset() {
      hull.rotation.set(0, 0, 0);
      wake.rotation.z = 0;
      wake.scale.y = 1;
      wake.position.x = wakeX;
      wake.position.z = 0;
      for (const g of pieces) attr.array.set(g.base, g.start);
      attr.clearUpdateRanges();
      attr.needsUpdate = true;
      flags.reset();
    } };
  }
  function create(T, garrison, fleets, keeps) {
    const live = /* @__PURE__ */ new Map();
    function end(id) {
      var _a, _b;
      (_b = (_a = live.get(id)) == null ? void 0 : _a.action) == null ? void 0 : _b.reset();
      live.delete(id);
    }
    function clear() {
      for (const id of live.keys()) end(id);
    }
    function begin(unit, speed, onPromote) {
      if (reduce.matches || unit.layer === "air" || unit.constructionTurns) return false;
      const { id, cell, owner, veterancy } = unit;
      end(id);
      live.set(id, { cell, owner, veterancy, duration: 3600 / speed, onPromote, phase: null });
      return true;
    }
    function sync(st, time, motions, combat, deaths, skip) {
      var _a;
      if (!live.size) return false;
      for (const [id, d] of live) {
        const u = st.units.find((v) => v.id === id);
        if (skip || reduce.matches || !u || u.owner !== d.owner || u.cell !== d.cell || u.veterancy !== d.veterancy || u.owner !== st.activeFaction || motions.has(id) || (combat == null ? void 0 : combat.has(id)) || (deaths == null ? void 0 : deaths.has(id))) {
          end(id);
          continue;
        }
        const object = fleets.get(id) || keeps.get(id);
        if (d.start == null) {
          if (garrison.compact(id) > 1e-3) continue;
          d.start = time;
          d.object = object;
          if (object) d.action = fleets.has(id) ? naval(T, object) : battery(T, object);
        }
        if (d.object !== object) {
          end(id);
          continue;
        }
        d.phase = Math.max(0, Math.min(1, (time - d.start) / d.duration));
        if (d.phase >= 0.88 && d.onPromote) {
          d.onPromote();
          d.onPromote = null;
        }
        if (d.phase >= 1) {
          end(id);
          continue;
        }
        (_a = d.action) == null ? void 0 : _a.pose(d.phase);
      }
      return true;
    }
    return {
      begin,
      sync,
      clear,
      has: (id) => live.has(id),
      pose: (id) => {
        var _a, _b;
        return (_b = (_a = live.get(id)) == null ? void 0 : _a.phase) != null ? _b : null;
      },
      get moving() {
        return live.size > 0;
      }
    };
  }
  return { create };
})();
