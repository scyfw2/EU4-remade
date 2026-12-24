"use strict";
window.GloryWorkDetail = (() => {
  const F = GloryFoot, pi = Math.PI;
  const clamp = (x) => Math.min(1, Math.max(0, x));
  function ease(a, b, t) {
    const k = clamp((t - a) / (b - a));
    return k * k * (3 - 2 * k);
  }
  const pulse = (t, a, b, c, d) => ease(a, b, t) * (1 - ease(c, d, t));
  function uniform(st, owner) {
    var _a, _b, _c, _d, _e;
    const country = (_c = (_b = (_a = st.factions) == null ? void 0 : _a.find((f) => f.id === owner)) == null ? void 0 : _b.country) != null ? _c : owner;
    let ready = "";
    if (typeof visualProfile === "function") {
      for (const key of [country, "others"]) {
        const unit = { owner, profile: "ew4.unit." + key + ".line_infantry.0" };
        ready = (_e = (_d = visualProfile(unit, st)) == null ? void 0 : _d.motions) == null ? void 0 : _e.ready;
        if (ready) break;
      }
    }
    return GloryInfantry.uniform(ready || "", country);
  }
  function carry(t) {
    const dip = pulse(t, 0.42, 0.74, 0.78, 1.02), lift = pulse(t, 0.72, 1.02, 1.31, 1.82);
    const angle = 0.055 - 0.42 * dip + 1.88 * pulse(t, 0.81, 1.17, 1.36, 1.8);
    const c = Math.cos(angle), s = Math.sin(angle);
    const x = 14.3 + 2.6 * dip + 6.5 * lift, y = 38 - 10.9 * dip + 18.2 * lift;
    return { x, y, c, s, angle, dip, lipX: x + 6.67 * c + 6.5 * s, lipY: y - 6.67 * s + 6.5 * c };
  }
  function bucket(T, group) {
    const root = new T.Group();
    function ring(top, bottom, h, y, tone, open = false) {
      const g = new T.CylinderGeometry(top, bottom, h, 12, 1, open);
      const m = new T.Mesh(g, new T.MeshLambertMaterial({ color: tone, side: T.DoubleSide }));
      m.position.y = y;
      m.castShadow = true;
      root.add(m);
      return m;
    }
    const staves = ring(6.73, 5.04, 12.6, 0, 12679223, true);
    const p = staves.geometry.attributes.position, colors = [];
    for (let i = 0; i < p.count; i++) {
      const value = 0.77 + 0.18 * Math.cos(i % 13 * pi);
      colors.push(value, value, value);
    }
    staves.geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    staves.material.vertexColors = true;
    ring(5.28, 5.05, 0.85, -6.2, 7227943);
    ring(5.71, 5.54, 0.91, -4.31, 4539207, true);
    ring(6.88, 6.7, 1.04, 5.51, 5198420, true);
    ring(6.91, 6.9, 0.47, 6.22, 13870695, true);
    const water = ring(6.47, 6.4, 0.31, 5.41, 7851506);
    group.add(root);
    return { root, water };
  }
  function spray(T, root, wet) {
    const geo = wet ? new T.IcosahedronGeometry(1, 1) : new T.BoxGeometry(2, 2, 2);
    const mat = wet ? new T.MeshPhongMaterial({ transparent: true, opacity: 0.76, depthWrite: false, shininess: 56, specular: 6715289, emissive: 1386290 }) : new T.MeshLambertMaterial();
    const mesh = new T.InstancedMesh(geo, mat, 3 * 68), tint = new T.Color();
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    if (wet) mesh.renderOrder = 6;
    mesh.name = wet ? "bucket-spray" : "work-chips";
    root.add(mesh);
    const item = new T.Object3D();
    function put(x, y, z, w, h, d, tilt, yaw, color) {
      item.position.set(x, y, z);
      item.scale.set(w, h, d);
      item.rotation.set(0, yaw, tilt, "YXZ");
      item.updateMatrix();
      mesh.setColorAt(mesh.count, tint.setHex(color));
      mesh.setMatrixAt(mesh.count++, item.matrix);
    }
    function commit() {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    return { mesh, put, commit };
  }
  function hose(site, man, t) {
    const { size, ground, particles } = site;
    const { x, z, c, s, yaw, base, reach, index } = man;
    const { put } = particles;
    for (let j = 0; j < 44; j++) {
      const launch = 0.968 + 0.397 * j / 43;
      const spray2 = j % 3 === 0;
      const flight = 0.373 + (spray2 ? 0.014 : 2e-3) * Math.sin(j * 5.26 + index);
      const q = (t - launch) / flight;
      if (q < 0 || q >= 1) continue;
      const lip = carry(launch), phase = pi * j / 43, noise = 2.399 * j + index;
      const spread = (spray2 ? 0.52 + 2.12 * q : 0.12 + 0.47 * q) * Math.sin(noise);
      const arc = 7.3 + (spray2 ? 1.7 : 0.21) * Math.cos(noise * 0.63);
      const far = reach + (spray2 ? 2.1 : 0.19) * Math.cos(noise * 0.41) - 3.1 * j / 43;
      const u = lip.lipX * size * (1 - q) + far * q;
      const dx = x + u * c + spread * s, dz = z - u * s + spread * c;
      const first = base + lip.lipY * size, land = ground(x + far * c, z - far * s) + 0.25;
      const y = first * (1 - q) + land * q + arc * 4 * q * (1 - q);
      const tilt = Math.atan2(land - first + arc * 4 * (1 - 2 * q), far - lip.lipX * size);
      const radius = (0.32 + 0.59 * Math.sin(phase)) * (1 - 0.49 * q) * (spray2 ? 0.64 : 1);
      put(
        dx,
        y,
        dz,
        (spray2 ? 1.8 : 3.4) * radius,
        radius,
        radius * 1.53,
        tilt,
        yaw,
        spray2 ? 13168127 : j % 2 === 0 ? 4296643 : 6600664
      );
    }
    for (let j = 0; j < 24; j++) {
      const q = (t - 1.336 - j * 0.015) / 0.329;
      if (q < 0 || q >= 1) continue;
      const a = 2.399 * j + index, r = 0.5 + 0.5 * Math.sin(j * 13.18), k = q * (2.2 + 4.6 * r);
      const u = x + c * (reach - 1.4) + Math.cos(a) * k, v = z - s * (reach - 1.4) + Math.sin(a) * k;
      const radius = 0.51 * (1 - q);
      put(u, ground(u, v) + 0.27 + 4 * q * (1 - q) * (2.2 + 3.3 * r), v, radius, radius * 1.88, radius, q * pi, -a, 13956351);
    }
  }
  function douse(site, man, t, p) {
    const { x, y, c, s, angle, dip } = carry(t);
    const grips = {};
    for (const side of [-1, 1]) grips[side] = { point: [x + 1.9 * s, y + 1.9 * c, side * 6.43], hold: 1 };
    p.staff = { axis: [s, c, 0], grips };
    p.crouch = 0.49 * dip;
    p.cover = 0.44 * dip;
    F.pose(man.team, man.team.actors[0], [0, 0, 0], p);
    const { root, water } = man.pail;
    root.position.set(x, y, 0);
    root.rotation.z = -angle;
    const amount = 1 - ease(0.928, 1.34, t);
    water.visible = amount > 0.05;
    water.scale.setScalar(0.79 + 0.21 * amount);
    water.position.y = -5.83 + 11.24 * amount;
    hose(site, man, t);
  }
  function chip(site, man, t) {
    const soil = site.kind === "trench", cycle = soil ? 0.99 : 0.72, age = t - (soil ? 0.54 : 0.55);
    if (age < 0 || age > (soil ? 1 : 2) * cycle + 0.42) return;
    const q = age % cycle / 0.42;
    if (q > 1) return;
    const { x, z, base } = man, contact = z - 30 * site.size;
    for (let n = 0; n < 14; n++) {
      const a = n * 2.4 + Math.floor(age / cycle) + man.index;
      const r = 0.5 + 0.5 * Math.cos(13.42 * a), u = x + q * Math.cos(a) * (3 + 3.7 * r);
      const v = contact + q * (Math.sin(a) * 3 - 2.4);
      const y = site.ground(u, v) * q + (base + (soil ? 0.36 : 14 * site.size)) * (1 - q);
      const scale = (0.21 + 0.48 * r) * (1 - q);
      site.particles.put(
        u,
        y + 4 * q * (1 - q) * (1.8 + 3 * r),
        v,
        scale * (soil ? 1 : 2.2),
        scale * 0.66,
        scale * 0.8,
        q * 5.7,
        a,
        soil ? n % 2 ? 9789754 : 13081191 : n % 2 ? 14659438 : 8673074
      );
    }
  }
  function ruin(T, site) {
    const { kind, cell, group, ground, base } = site;
    const obj = GloryDefenses.build(T, kind, cell);
    obj.position.set(group.position.x, base + 0.18, group.position.z);
    obj.rotation.y = group.rotation.y;
    GloryDefenses.poseWork(obj, {}, site.height);
    obj.position.set(0, base + 0.18, 0);
    obj.rotation.y = 0;
    group.add(obj);
    const mesh = obj.children[0], geometry = mesh.geometry;
    const pos = geometry.attributes.position, flat = pos.array.slice(), y0 = new Float32Array(pos.count);
    for (let i = 0; i < flat.length; i += 3) y0[i / 3] = ground(flat[i], flat[i + 2]) - base - 0.18;
    mesh.frustumCulled = false;
    pos.setUsage(T.DynamicDrawUsage);
    if (window.GloryAtlas) GloryAtlas.finish(T, mesh.material, "stone");
    return (t) => {
      if (t < 0.51) return;
      if (t >= 2.34) {
        mesh.visible = false;
        return;
      }
      const a = pos.array;
      for (let i = 0; i < a.length; i += 3) {
        const x = flat[i], y = flat[i + 1] - y0[i / 3], z = flat[i + 2];
        const k = t - 0.088 * (1 + x / 16);
        const first = ease(0.55, 0.89, k), second = ease(1.27, 1.62, k);
        const last = ease(1.97, 2.21, k);
        const trench = kind === "trench", fence = kind === "fence";
        const fallen = fence ? 0.29 * first + 0.48 * second + 0.23 * last : trench ? 0.47 * ease(0.57, 1.15, k) + 0.53 * ease(1.52, 2.17, k) : 0.16 * first + 0.59 * second + 0.25 * last;
        const shift = fence ? Math.max(0, y) * Math.sin(1.47 * fallen) : trench ? Math.max(0, y) * fallen : Math.max(0, y) * 0.46 * fallen;
        const height = y * (fence ? Math.cos(1.47 * fallen) : 1 - 0.92 * fallen);
        a[i] = x;
        a[i + 1] = y0[i / 3] + height - 0.85 * fallen - 1.38 * last;
        a[i + 2] = z - shift;
      }
      pos.needsUpdate = true;
      geometry.computeVertexNormals();
    };
  }
  function lane(height, origin, radius) {
    let best = 0, score = Infinity;
    for (const a of [0, -0.58, 0.58, -1.17, 1.17, -1.93, 1.93, pi]) {
      let cost = Math.abs(a);
      for (const u of [-0.56, 0, 0.56]) {
        const at = (r) => height(origin.x + Math.sin(a + u) * r, origin.y + Math.cos(a + u) * r);
        const h = at(radius), g = at(radius + 4);
        cost += 4 * Math.max(0, 2 - h, 2 - g) + 0.64 * Math.abs(g - h);
      }
      if (cost < score) {
        best = a;
        score = cost;
      }
      if (!score) break;
    }
    return best;
  }
  function assemble(T, scene, st, job, height, positions) {
    var _a;
    const { cell, anchor, kind, owner } = job, wet = job.type === "fire";
    const origin = anchor || positions.get(cell) || Ew4Battlefield.point(cell, st.width);
    const built = !!st.cells[cell].buildingKind, radius = built ? 27.4 : 21.3;
    const yaw = wet ? lane(height, origin, radius) : (_a = anchor == null ? void 0 : anchor.yaw) != null ? _a : 0;
    const group = new T.Group(), c = Math.cos(yaw), s = Math.sin(yaw);
    group.name = wet ? "fire-brigade" : "pioneer-detail";
    group.position.set(origin.x, 0, origin.y);
    group.rotation.y = yaw;
    const ground = (x, z) => height(origin.x + x * c + z * s, origin.y + z * c - x * s);
    const size = wet ? 0.337 : 0.315;
    const site = { group, base: ground(0, 0), height, ground, kind, cell, size, wet, men: [], particles: spray(T, group, wet) };
    if (!wet) site.collapse = ruin(T, site);
    const nation = uniform(st, owner);
    for (let i = -1; i <= 1; i++) {
      const team = F.build(T, 1, nation, 1, false, !wet);
      const pivot = new T.Group();
      const turn = pi / 2 + (wet ? i * 0.55 : 0);
      const c2 = Math.cos(turn), s2 = Math.sin(turn);
      const reach = wet ? radius : 30 * size;
      const x = wet ? -c2 * radius : 14.6 * i;
      const lip = kind === "fence" ? i ? 14.89 : 16.74 : kind === "trench" ? i ? 12.63 : 14.46 : i ? 14.92 : 17.03;
      const z = wet ? s2 * radius : lip + reach;
      pivot.add(team.mesh);
      group.add(pivot);
      pivot.scale.setScalar(size);
      pivot.rotation.y = turn;
      const man = { pivot, team, index: i + 1, c: c2, s: s2, x, z, reach, yaw: turn, base: ground(x, z) };
      if (wet) man.pail = bucket(T, pivot);
      man.materials = [];
      pivot.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.material.transparent = true;
        obj.material.forceSinglePass = true;
        man.materials.push(obj.material);
      });
      site.men.push(man);
    }
    scene.add(group);
    return site;
  }
  function animate(site, t) {
    const { ground, particles, wet } = site;
    particles.mesh.count = 0;
    if (site.collapse) site.collapse(t);
    for (const man of site.men) {
      const time = t - man.index * (wet ? 0.184 : 0.086), end = wet ? 2.365 : 2.61;
      man.pivot.visible = time > 0 && time < end;
      if (!man.pivot.visible) continue;
      const { pivot, c, s, team, x, z } = man;
      const entered = pulse(time, 0, wet ? 0.58 : 0.41, end - 0.46, end);
      const step = (1 - entered) * (wet ? 6.4 : 4.3);
      const u = x - c * step, v = z + s * step;
      pivot.position.set(u, ground(u, v) + 0.055, v);
      const alpha = pulse(time, 0, 0.13, end - 0.15, end);
      for (const m of man.materials) m.opacity = alpha;
      const pose = {
        ready: 0,
        aim: 0,
        recoil: 0,
        load: 0,
        fall: 0,
        walk: 0.77 * Math.sin(entered * pi),
        cadence: man.index * 1.47 - step / site.size * 2 * pi / 57
      };
      if (wet) douse(site, man, time, pose);
      else {
        pose.work = {
          type: site.kind === "trench" ? "trench" : "fence",
          t: time,
          index: 0,
          side: man.index === 0 ? -1 : 1,
          weight: pulse(time, 0.07, 0.41, 2.17, 2.51)
        };
        F.pose(team, team.actors[0], [0, 0, 0], pose);
        chip(site, man, time);
      }
      team.commit();
    }
    particles.commit();
  }
  function create(T, scene, height, discard, positions, posts) {
    const jobs = /* @__PURE__ */ new Map();
    function finish(cell) {
      var _a;
      const site = (_a = jobs.get(cell)) == null ? void 0 : _a.site;
      if (site) {
        site.particles.mesh.dispose();
        discard(site.group);
      }
      jobs.delete(cell);
    }
    function start(type, cell, owner, speed = 1, started = performance.now(), priorKind) {
      if (type !== "fire" && type !== "remove" || !Number.isInteger(cell) || cell < 0) return 0;
      const wet = type === "fire", post = wet ? null : posts.get(cell);
      const kind = priorKind || (post == null ? void 0 : post.kind);
      if (!wet && !["fence", "trench", "bunker"].includes(kind)) return 0;
      if (jobs.has(cell)) finish(cell);
      const end = wet ? 2.74 : 2.8;
      const anchor = post && { x: post.x, y: post.z, yaw: post.group.rotation.y };
      speed = speed > 0 ? speed : 1;
      jobs.set(cell, { type, cell, owner, kind, speed, started, end, anchor, t: 0 });
      return end * 1e3 / speed;
    }
    function sync(st, time, skip) {
      if (!jobs.size) return false;
      for (const [cell, job] of jobs) {
        job.t = Math.max(0, (time - job.started) * job.speed * 1e-3);
        if (skip || job.t >= job.end || !st.cells[cell]) {
          finish(cell);
          continue;
        }
        if (!job.site) job.site = assemble(T, scene, st, job, height, positions);
        animate(job.site, job.t);
      }
      return true;
    }
    function flame(cell) {
      const job = jobs.get(cell);
      if ((job == null ? void 0 : job.type) !== "fire") return 1;
      if (job.t >= 2.12) return 0;
      return 1 - 0.42 * ease(1.21, 1.53, job.t) - 0.33 * ease(1.48, 1.79, job.t) - 0.25 * ease(1.66, 2.12, job.t);
    }
    function clear() {
      for (const cell of jobs.keys()) finish(cell);
    }
    function has(cell, type) {
      var _a;
      return type ? ((_a = jobs.get(cell)) == null ? void 0 : _a.type) === type : jobs.has(cell);
    }
    return { start, sync, clear, flame, has, get moving() {
      return !!jobs.size;
    } };
  }
  return { create };
})();
