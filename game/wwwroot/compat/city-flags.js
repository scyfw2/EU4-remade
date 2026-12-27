"use strict";
window.GloryCityFlags = (() => {
  const Drill = GloryFlagDetail, rest = Drill.choreography(1);
  function clipToDeck(shader, geometry) {
    shader.vertexShader = "varying float aboveDeck;\n" + shader.vertexShader.replace("#include <begin_vertex>", `
      ${geometry}
      float visibleLength=length(instanceMatrix[1].xyz);
      aboveDeck=transformed.y-(1.-visibleLength)*9.4;
      transformed.y=aboveDeck/max(.001,visibleLength);
    `);
    shader.fragmentShader = "varying float aboveDeck;\n" + shader.fragmentShader.replace(
      "#include <color_fragment>",
      "#include <color_fragment>\nif(aboveDeck<-.03) discard;"
    );
  }
  function staff(T) {
    const points = [
      [0.14, 0],
      [0.14, 0.41],
      [0.16, 0.49],
      [0.116, 8.65],
      [0.19, 8.73],
      [0.16, 8.87],
      [0.29, 8.94],
      [0.25, 9.15],
      [0, 9.4]
    ];
    const g = new T.LatheGeometry(points.map((p) => new T.Vector2(...p)), 8);
    const brass = new T.Color(15251284), wood = new T.Color(5849384), colours = [];
    for (let j = 0; j <= 8; j++) for (const [, y] of points) (y === 0.49 || y === 8.65 ? wood : brass).toArray(colours, colours.length);
    g.setAttribute("color", new T.Float32BufferAttribute(colours, 3));
    return g;
  }
  function create(T, scene, plots, upgrades, routeHeight, positions, fleets) {
    const ports = positions && GloryPortFlags(T, scene, positions);
    const posts = /* @__PURE__ */ new Map(), silks = /* @__PURE__ */ new Map(), batches = /* @__PURE__ */ new Map();
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const stem = staff(T), metal = new T.MeshLambertMaterial({ vertexColors: true });
    metal.onBeforeCompile = (shader) => clipToDeck(shader, "vec3 transformed=position;");
    const fabric = new T.PlaneGeometry(1, 1, 16, 6), uv = fabric.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    const wind = { value: 0 }, pose = new T.Object3D();
    let capacity = 0, last = null, revision = -1, moving = false, dirty = true, poseKey = "";
    function cloth(f) {
      const key = f.id;
      if (silks.has(key)) return silks.get(key);
      const map = WatchFoot.standardTexture(T, { faction: f });
      const m = new T.MeshBasicMaterial({ map, side: T.DoubleSide, alphaTest: 0.23 });
      m.onBeforeCompile = (shader) => {
        shader.uniforms.windTime = wind;
        shader.vertexShader = "uniform float windTime;\n" + shader.vertexShader;
        clipToDeck(shader, `
          float u=uv.x,v=uv.y;
          float spread=length(instanceMatrix[0].xyz);
          float phase=windTime*4.1-6.95*u+instanceMatrix[3].x*.067+instanceMatrix[3].z*.11;
          float swell=sin(phase)+.21*cos(phase*2.1-v*2.);
          float breeze=u*spread*(.93*swell+.33*sin(phase-v*2.4));
          float twist=sin(13.*u)*(1.-spread)*.11;
          vec3 transformed=vec3(.095+u*(8.4-.12*swell),8.67-4.78*v-u*(.42-.24*swell)*spread,
            breeze+twist+spread*(.85+1.28*v)*u);
          // Wind lifts the free edge of a flag flown on an inclined pole.
          float slant=smoothstep(.08,.29,1.-abs(normalize(instanceMatrix[1].xyz).y));
          transformed.y+=slant*u*spread*3.45;
        `);
      };
      silks.set(key, m);
      return m;
    }
    function batch(mat) {
      let b = batches.get(mat);
      if (!b) {
        b = new T.InstancedMesh(mat === metal ? stem : fabric, mat, capacity);
        b.name = mat === metal ? "city-flagstaff" : "city-colours";
        b.instanceMatrix.setUsage(T.DynamicDrawUsage);
        b.frustumCulled = false;
        b.count = 0;
        batches.set(mat, b);
        scene.add(b);
      }
      pose.updateMatrix();
      b.setMatrixAt(b.count++, pose.matrix);
    }
    function drop() {
      for (const b of batches.values()) {
        b.removeFromParent();
        b.dispose();
      }
      batches.clear();
    }
    function retire(r) {
      var _a, _b;
      (_a = r.landing) == null ? void 0 : _a.dispose();
      r.landing = null;
      (_b = r.thrown) == null ? void 0 : _b.dispose();
      r.thrown = null;
      Drill.retire(r.plot.watch);
    }
    function sync(st, time, skip, motions) {
      var _a, _b, _c;
      const instant = skip || reduce.matches;
      if (last !== st || revision !== st.revision) {
        const direct = instant || !last || revision > st.revision || last.scenario !== st.scenario;
        const end = /* @__PURE__ */ new Map();
        for (const m of (motions == null ? void 0 : motions.values()) || []) if (((_a = m.path) == null ? void 0 : _a.length) > 1)
          end.set(m.path.at(-1), m.started + (m.path.length - 1) * m.stepMs);
        const owners = new Map(st.factions.map((f) => [f.id, f]));
        const sites = ports ? ports.sites(st, plots) : plots;
        for (const [i, plot] of sites) {
          if (!plot.mast) continue;
          const faction = owners.get(st.cells[i].owner);
          if (!faction) continue;
          const old = posts.get(i), owner = faction.id;
          if (!old || old.owner !== owner || old.plot !== plot || direct) dirty = true;
          if (!old || direct || old.owner !== owner) {
            const previous = !direct && (old == null ? void 0 : old.owner) !== owner ? old == null ? void 0 : old.faction : null;
            const speed = typeof settings === "undefined" ? 1 : Math.sqrt(settings.speed || 1);
            const start = Math.max(time, end.get(i) || 0);
            if (old == null ? void 0 : old.previous) retire(old);
            const shipId = previous && plot.port ? (_b = st.units.find((u) => u.owner === owner && u.cell === i && u.layer !== "air")) == null ? void 0 : _b.id : null;
            const duration = plot.port ? Math.max(4100, 8340 / speed) : Math.max(2440, 5120 / speed);
            posts.set(i, { plot, owner, faction, previous, start, duration, shipId });
            if (previous) moving = true;
          } else {
            if (old.plot !== plot) retire(old);
            old.plot = plot;
          }
        }
        for (const i of posts.keys()) if (!((_c = sites.get(i)) == null ? void 0 : _c.mast) || !owners.has(st.cells[i].owner)) {
          retire(posts.get(i));
          posts.delete(i);
          dirty = true;
        }
        if (posts.size > capacity) {
          drop();
          capacity = posts.size;
        }
        last = st;
        revision = st.revision;
      }
      for (const [i, r] of posts) r.plot.watch.root.visible = !upgrades.has(i);
      if (moving) {
        moving = false;
        dirty = true;
        for (const r of posts.values()) if (r.previous) {
          if (instant || time - r.start >= r.duration) {
            retire(r);
            r.previous = null;
          } else moving = true;
        }
      }
      for (const m of silks.values()) if (m.userData.textureVersion !== m.map.version) {
        m.userData.textureVersion = m.map.version;
        dirty = true;
      }
      return dirty;
    }
    function place(record, time) {
      var _a, _b, _c, _d;
      const { plot, previous, start, duration } = record, { mesh, mast, watch } = plot;
      if (!watch.root.visible) return;
      const progress = (_a = record.phase) != null ? _a : previous ? Math.min(1, Math.max(0, (time - start) / duration)) : 1;
      const p = plot.port && previous ? Math.max(0, 2 * progress - 1) : progress;
      const q = previous || mast.lean ? Drill.choreography(p, mast) : rest;
      if (previous && plot.port && progress > 0) {
        (_b = record.landing) != null ? _b : record.landing = ports.landing(plot, plot.ship || fleets.get(record.shipId));
        record.landing.pose(progress, q);
      } else if (previous && p > 0) Drill.move(T, watch, record.faction, q);
      if (previous && p >= Drill.release) {
        (_c = record.thrown) != null ? _c : record.thrown = GloryThrownFlag(T, plot, routeHeight, stem, cloth(previous).map);
        record.thrown.update(p, wind.value);
        if (q.old) return;
      }
      const exposed = 1 + Math.min(0, q.lift) / Drill.height;
      if (exposed < 1e-3) return;
      const c = Math.cos(mast.angle), s = Math.sin(mast.angle);
      pose.position.set(
        mesh.position.x + mast.x + c * q.shaft,
        mesh.position.y + mast.y + Math.max(0, q.lift),
        mesh.position.z + mast.z - s * q.shaft
      );
      pose.rotation.set(0, mast.angle, q.lean, "YXZ");
      pose.scale.set(1, exposed, 1);
      batch(metal);
      const breeze = (_d = mast.breeze) != null ? _d : mast.x < 0 ? Math.PI - 0.12 : 0.12;
      pose.rotateY(breeze - mast.angle);
      pose.scale.x = (mast.width || 1) * (1 - 0.965 * q.roll);
      batch(cloth(q.old ? previous : record.faction));
    }
    function animate(rect, time, near) {
      var _a, _b;
      if (!reduce.matches) wind.value = 1e-3 * time;
      const yaw = (((_a = window.Glory3D) == null ? void 0 : _a.yaw) || 0) * Math.PI / 180;
      const zoom = typeof view !== "undefined" ? view.zoom : near ? 4 : 1;
      const key = [rect.left, rect.top, rect.width, rect.height, yaw, zoom, upgrades.moving].join();
      if (dirty || poseKey !== key || upgrades.moving) {
        poseKey = key;
        dirty = false;
        for (const mesh of batches.values()) mesh.count = 0;
        for (const r of posts.values()) {
          const { x, z } = r.plot.origin;
          if (x < rect.left || x > rect.left + rect.width || z < rect.top || z > rect.top + rect.height) continue;
          place(r, time);
        }
        for (const mesh of batches.values()) {
          mesh.visible = mesh.count > 0;
          if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
        }
      }
      return moving || !!(near && !reduce.matches && ((_b = batches.get(metal)) == null ? void 0 : _b.visible));
    }
    function preview(i, faction, previous, p) {
      let r = posts.get(i);
      if (!r) {
        r = { plot: plots.get(i) };
        posts.set(i, r);
        capacity = Math.max(1, posts.size);
      }
      if (p === 0 || p >= 1 || r.previous !== previous || r.faction !== faction) retire(r);
      else if (p < (r.plot.port ? 0.5 + Drill.release / 2 : Drill.release) && r.thrown) {
        r.thrown.dispose();
        r.thrown = null;
      }
      r.faction = faction;
      r.previous = p < 1 ? previous : null;
      r.phase = p;
      dirty = true;
    }
    function reset() {
      for (const r of posts.values()) retire(r);
      ports == null ? void 0 : ports.clear();
      posts.clear();
      last = null;
      dirty = true;
      moving = false;
    }
    function clear() {
      reset();
      drop();
      stem.dispose();
      metal.dispose();
      fabric.dispose();
      for (const m of silks.values()) {
        m.map.dispose();
        m.dispose();
      }
      silks.clear();
    }
    return { sync, animate, preview, reset, clear, get: (i) => posts.get(i), has: (i) => posts.has(i) };
  }
  return create;
})();
