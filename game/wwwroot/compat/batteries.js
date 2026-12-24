"use strict";
window.GloryBatteries = (() => {
  const clamp = (t) => Math.max(0, Math.min(1, t));
  const smooth = (t) => t * t * (3 - 2 * t);
  const B = Ew4Battlefield;
  const angleDelta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  function course(m, width, time, initial) {
    var _a, _b, _c, _d;
    const n = m.path.length - 1;
    if (n < 1) return initial;
    const p = (_a = m.travelProgress) != null ? _a : clamp((time - m.started) / (m.stepMs * n)) * n;
    const probe = (_b = m.courseProbe) != null ? _b : m.courseProbe = { path: m.path, started: 0, stepMs: 1 };
    const a = B.pose(probe, width, p - 0.45), b = B.pose(probe, width, p + 0.45);
    const angle = -Math.atan2(b.y - a.y, b.x - a.x);
    const desired = ((_c = m.courseAngle) != null ? _c : initial) + angleDelta((_d = m.courseAngle) != null ? _d : initial, angle);
    m.courseAngle = desired;
    const blend = smooth(clamp((time - m.started) / m.stepMs / Math.min(0.31, n * 0.24)));
    return initial + (desired - initial) * blend;
  }
  function march(model, m, pose, heading, time, step) {
    var _a, _b;
    const d = model.userData;
    let walk = d.march;
    if (!walk || walk.motion !== m) {
      walk = d.march = {
        motion: m,
        from: heading,
        x: pose.x,
        z: pose.z,
        heading,
        stride: 0,
        turn: 0,
        weight: 0,
        item: (_a = d.team) == null ? void 0 : _a.item,
        tick: (_b = d.team) == null ? void 0 : _b.tick
      };
    }
    const distance = Math.hypot(pose.x - walk.x, pose.z - walk.z) / pose.scale;
    const turn = angleDelta(walk.heading, heading);
    if (step != null) walk.weight = step;
    else {
      const t = Math.max(0, (time - m.started) / m.stepMs), n = m.path.length - 1;
      walk.weight = smooth(clamp(t / 0.18)) * smooth(clamp((n - t) / 0.18));
    }
    walk.delta = distance;
    walk.angle = turn;
    walk.turn += turn;
    walk.stride += distance / d.scale;
    walk.heading += turn;
    walk.x = pose.x;
    walk.z = pose.z;
    return walk;
  }
  function batchStaff(T, flag) {
    const pieces = [];
    flag.traverse((m) => {
      var _a;
      if (((_a = m.geometry) == null ? void 0 : _a.type) === "CylinderGeometry") pieces.push(m);
    });
    if (pieces.length < 2) return;
    const staff = pieces[0].parent, xyz = [], normal = [], color = [], index = [];
    for (const m of pieces) {
      m.updateMatrix();
      const g2 = m.geometry.applyMatrix4(m.matrix), base = xyz.length / 3;
      for (const i of g2.index.array) index.push(base + i);
      xyz.push(...g2.attributes.position.array);
      normal.push(...g2.attributes.normal.array);
      const { r, g: green, b } = m.material.color;
      for (let i = 0; i < g2.attributes.position.count; i++) color.push(r, green, b);
      m.removeFromParent();
      g2.dispose();
    }
    for (const mat of new Set(pieces.map((m) => m.material))) mat.dispose();
    const g = new T.BufferGeometry();
    g.setIndex(index);
    g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(color, 3));
    staff.add(new T.Mesh(g, new T.MeshPhongMaterial({ vertexColors: true, shininess: 42 })));
  }
  function escort(T, model, column, st, u, ready, time, changed, cover) {
    var _a, _b, _c, _d;
    const weight = column.weight;
    let guard = model.userData.escort;
    if (!weight) {
      if (!(guard == null ? void 0 : guard.root.visible)) return false;
      guard.root.visible = false;
      return true;
    }
    if (!guard) {
      const root2 = new T.Group(), meshes = [];
      root2.name = "battery-escort";
      root2.matrixAutoUpdate = false;
      const nation = (_a = ["gb", "es", "common", "pu", "us", "fr", "ru", "au", "tk"][parseInt(ready, 10) % 10]) != null ? _a : "common";
      const faction = (_b = st.factions) == null ? void 0 : _b.find((f) => f.id === u.owner);
      const actors2 = ["flag", "officer"].map((role, index) => {
        const actor = WatchFoot(T, { role, index, nation, faction });
        root2.add(actor.root);
        return actor;
      });
      batchStaff(T, actors2[0].root);
      root2.traverse((m) => {
        if (m.isMesh) meshes.push(m);
      });
      model.add(root2);
      guard = model.userData.escort = { root: root2, actors: actors2, meshes };
      changed = true;
    }
    const { root, actors } = guard;
    if (changed || !root.visible) {
      root.visible = true;
      model.updateMatrix();
      root.matrix.copy(model.matrix).invert();
      root.matrixWorldNeedsUpdate = true;
      changed = true;
    }
    if (guard.weight !== weight) {
      const fade = weight < 1;
      for (const m of guard.meshes) {
        const mat = m.material;
        if (mat.transparent !== fade) {
          mat.transparent = fade;
          mat.needsUpdate = true;
        }
        mat.opacity = weight;
        mat.depthWrite = !fade;
        m.castShadow = weight > 0.54;
      }
      guard.weight = weight;
      changed = true;
    }
    for (let i = 0; i < actors.length; i++) {
      const actor = actors[i], m = actor.root, p = column.people[i];
      const yaw = p.yaw + Math.PI / 2;
      if (actor.walk !== p.walk || actor.travel !== p.travel || actor.cover !== cover) {
        const ahead = (p.x - m.position.x) * Math.cos(p.yaw) - (p.z - m.position.z) * Math.sin(p.yaw);
        const stride = Math.abs(p.travel - ((_c = actor.travel) != null ? _c : 0)) / p.scale;
        actor.step = p.walk ? ((_d = actor.step) != null ? _d : 0) + (ahead < 0 ? -stride : stride) : 0;
        actor.update({ time: time * 1e-3, walk: p.walk, travel: actor.step, cover });
        actor.cover = cover;
        actor.walk = p.walk;
        actor.travel = p.travel;
        changed = true;
      }
      if (m.position.x !== p.x || m.position.y !== p.y || m.position.z !== p.z || m.rotation.y !== yaw || m.scale.x !== p.scale) {
        m.position.set(p.x, p.y, p.z);
        m.rotation.y = yaw;
        m.scale.setScalar(p.scale);
        changed = true;
      }
    }
    return changed;
  }
  function create(T, scene, plots, height, discard, bearings, upgrades, garrison, woods) {
    const models = /* @__PURE__ */ new Map(), footing = /* @__PURE__ */ new Map();
    let moving = false;
    function layout(p) {
      let best, score = -Infinity;
      for (const [u, v, priority] of [[0, 1, 6], [1, 0, 3], [-1, 0, 2], [0, -1, 0]]) {
        let value = priority;
        for (const k of [-13, 0, 13]) {
          const h = height(p.x + u * 17 + v * k, p.y + v * 17 - u * k);
          if (h < 3) value -= 14;
          value -= Math.abs(h - 5) * 0.3;
        }
        if (value > score) {
          score = value;
          best = { u, v };
        }
      }
      return best;
    }
    function ground(cell, center, emplacement) {
      var _a, _b;
      const key = cell * 2 + Number(!!emplacement);
      const a = (_a = bearings.get(cell)) != null ? _a : 0;
      if (((_b = footing.get(key)) == null ? void 0 : _b.a) !== a) {
        const base = emplacement ? -5 : 0, size = emplacement ? 0.78 : 1;
        const u = Math.sin(a), v = Math.cos(a);
        let best, least = Infinity;
        for (const scale of [size, size - 0.08, size - 0.16]) {
          for (let dz = -6; dz <= (emplacement ? 3 : 6); dz += 3) for (let dx = -6; dx <= 6; dx += 3) {
            let cost = Math.hypot(dx, dz) + (size - scale) * 45;
            const x = dx * v + (base + dz) * u, z = (base + dz) * v - dx * u;
            if (cost >= least) continue;
            for (let j = 0; j < 16; j++) {
              const a2 = j * Math.PI / 8;
              const h = height(center.x + x + 20 * scale * Math.sin(a2), center.y + z + 20 * scale * Math.cos(a2));
              if (h < 2.9) cost += 10;
            }
            if (cost < least) {
              best = { dx: x, dz: z, scale, a };
              least = cost;
            }
          }
        }
        footing.set(key, best);
      }
      return footing.get(key);
    }
    function berth(st, p, motion, slots, pose, branch, unit) {
      var _a, _b;
      const cell = (_a = p.cell) != null ? _a : unit.cell;
      if (motion && cell !== motion.path[0] && cell !== motion.path.at(-1)) return;
      const center = motion ? B.point(cell, st.width) : p;
      const weight = motion ? smooth(clamp(1 - Math.hypot(pose.x - center.x, pose.z - center.y) / 29)) : 1;
      if (!weight) return;
      pose.cover = garrison.cover(unit.id);
      const plot = plots.get(cell);
      const c = st.cells[cell], post = branch && !c.installationKind && ((_b = plot == null ? void 0 : plot.yard) == null ? void 0 : _b[branch]);
      if (post) return garrison.place(post, cell, center, weight, pose, unit);
      if ((plot == null ? void 0 : plot.fieldPost) && !c.installationKind) {
        const field = plot.fieldPost;
        pose.x += (field.x - center.x) * weight;
        pose.z += (field.z - center.y) * weight;
        woods.scaleUnit(field, weight, pose, branch, unit);
        return;
      }
      if (c.installationKind || !plot) {
        const { dx, dz, scale } = ground(cell, center, c.installationKind);
        pose.x += dx * weight;
        pose.z += dz * weight;
        pose.scale -= (1 - scale) * weight;
        if (!c.installationKind) woods == null ? void 0 : woods.berth(cell, weight, slots, pose, branch, unit);
        if (plot) slots.set(cell, weight * (1 - 0.91 * upgrades.focus(cell)));
      } else {
        const { u, v } = plot.apron;
        const work = upgrades.focus(cell), offset = (15 + 9 * work) * weight;
        pose.x += u * offset;
        pose.z += v * offset;
        pose.scale -= (0.38 + 0.29 * work) * weight;
        slots.set(cell, weight * (1 - 0.82 * work));
      }
    }
    function roadHeight(x, z, w) {
      const h = height(x, z);
      if (!w) return h;
      const neighbors = height(x + 3, z) + height(x - 3, z) + height(x, z + 3) + height(x, z - 3);
      return h + (neighbors * 0.25 - h) * w * 0.78;
    }
    function sync(st, motions, facings, time, combat, deaths, slots = /* @__PURE__ */ new Map(), training) {
      var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p, _q, _r, _s;
      const present = /* @__PURE__ */ new Set();
      let incoming;
      if (combat == null ? void 0 : combat.size) {
        for (const f of combat.values()) if ((_b = (_a = f.charge) == null ? void 0 : _a.salvo) == null ? void 0 : _b.length) {
          incoming = f;
          break;
        }
      }
      let dirty = false;
      moving = false;
      const library = libraries.get("army_artillery");
      if (!library && st.units.some((u) => u.category === "artillery")) battlefield.requestLibrary("army_artillery");
      for (const u of st.units) {
        if (u.category !== "artillery" || u.constructionTurns) continue;
        const motion = motions.get(u.id), p = motion ? B.pose(motion, st.width, time) : B.point(u.cell, st.width);
        if ((_d = st.cells[(_c = p.cell) != null ? _c : u.cell]) == null ? void 0 : _d.sea) continue;
        const profile = visualProfile(u, st), ready = (_e = profile == null ? void 0 : profile.motions) == null ? void 0 : _e.ready;
        const key = u.profile + "/" + u.owner + "/" + ready;
        const death = deaths == null ? void 0 : deaths.get(u.id);
        let model = models.get(u.id);
        if (model && (model.userData.key !== key || model.userData.wreck && !death)) {
          discard(model);
          model = null;
        }
        if (!model) {
          model = GloryArtillery.build(T, u.profile);
          model.userData.key = key;
          model.userData.flip = u.facing === 0 ? -1 : 1;
          models.set(u.id, model);
          scene.add(model);
          dirty = true;
        }
        present.add(u.id);
        const pose = { x: p.x, z: p.y, scale: 1 };
        const cell = (_f = p.cell) != null ? _f : u.cell;
        const yard = berth(st, p, motion, slots, pose, "gun", u);
        const fire = combat == null ? void 0 : combat.get(u.id);
        const column = !motion && !fire && !death && (yard == null ? void 0 : yard.column);
        const cover = motion || fire || death ? 0 : pose.cover || 0;
        if (!column && model.userData.escort) {
          discard(model.userData.escort.root);
          delete model.userData.escort;
          dirty = true;
        }
        if (death && model.userData.recoil != null && (model.userData.team || !library || !ready)) {
          const t = clamp((time - death.started) / death.duration);
          GloryArtillery.wreck(T, model, death, t);
          moving = moving || t < 1;
          dirty = true;
          continue;
        }
        const facing = motion ? p.facing : (_g = facings.get(u.id)) != null ? _g : u.facing === 0 ? -1 : 1;
        const work = bearings.get(cell);
        const angle = work != null ? work : 0.06;
        const standing = Math.cos(angle) * facing < 0 ? angle + Math.PI : angle;
        const rest = (_h = yard == null ? void 0 : yard.yaw) != null ? _h : yard ? standing + angleDelta(standing, yard.angle - Math.PI / 2) * yard.blend : standing;
        const previous = model.userData.march;
        let yaw = (_i = model.userData.lastYaw) != null ? _i : rest, recoil = 0, walk;
        if (fire == null ? void 0 : fire.aim) {
          const target = -Math.atan2(fire.aim.y - pose.z, fire.aim.x - pose.x);
          if (model.userData.fire !== fire) {
            model.userData.fire = fire;
            model.userData.before = model.rotation.y;
          }
          const t = time - fire.started, from = model.userData.before;
          const arc = Math.atan2(Math.sin(target - from), Math.cos(target - from));
          yaw = from + arc * smooth(clamp(t / Math.max(1, Math.min(320, fire.shot * 0.72))));
          const age = (t - fire.shot) * fire.speed;
          if (!model.userData.salvo && age > 0 && age < 475) recoil = Math.min(1, age / 63) * (1 - smooth(clamp((age - 63) / 412)));
          moving = moving || age < 475;
          model.userData.lastYaw = yaw;
        } else if (motion && motion.path.length > 1) {
          const from = (previous == null ? void 0 : previous.motion) === motion ? previous.from : model.rotation.y;
          let heading = course(motion, st.width, time, from);
          if (yard && cell === motion.path.at(-1)) heading += angleDelta(heading, rest) * yard.blend;
          walk = march(model, motion, pose, heading, time);
          yaw = model.userData.lastYaw = walk.heading;
          moving = true;
        } else if ((yard == null ? void 0 : yard.walk) > 0 && !death) {
          walk = march(model, yard.route, pose, rest, time, yard.walk);
          yaw = model.userData.lastYaw = walk.heading;
          moving = true;
        } else if (yard && !death) {
          const turn = angleDelta(yaw, rest), dt = Math.max(0, time - ((_j = model.userData.lastTick) != null ? _j : time));
          yaw = Math.abs(turn) < 1e-3 ? rest : yaw + turn * Math.min(1, dt / 85);
          if (yaw !== rest) moving = true;
          model.userData.lastYaw = yaw;
        }
        model.userData.lastTick = time;
        if (!walk) model.userData.march = null;
        if (library && ready) {
          const idle = library.byName.get(ready);
          let item = idle, tick = 0;
          if (fire) {
            battlefield.unitMotions.set(u.id, { action: "ready", playing: false });
            const t = time - fire.started - (fire.delay || 0);
            const segment = t >= 0 && ((_k = fire.segments) == null ? void 0 : _k.find((s2) => t < s2.end));
            if (segment) {
              item = library.byName.get(segment.name) || idle;
              tick = (t - segment.start) * segment.speed * library.fps / 1e3;
            }
          } else if (walk) {
            if (((_l = walk.item) == null ? void 0 : _l.name.endsWith("捂耳朵")) && walk.tick === 0) item = walk.item;
            else if (motion && walk.item === idle && time - motion.started < 0.21 * motion.stepMs) tick = walk.tick;
          } else if (!cover && (battlefield.unitMotions.has(u.id) || p.moving)) {
            if (((_m = previous == null ? void 0 : previous.item) == null ? void 0 : _m.name.endsWith("捂耳朵")) && previous.tick === 0 && ((_n = battlefield.motionSelection) == null ? void 0 : _n.id) === u.id && !previous.weight) {
              battlefield.unitMotions.set(u.id, { action: "attack", playing: false });
            }
            const pose2 = battlefield.motionPose(u, profile, library, facing, time, !!p.moving);
            item = pose2.item || idle;
            tick = pose2.tick;
          }
          const shotAge = (fire == null ? void 0 : fire.aim) ? (time - fire.started - fire.shot) * fire.speed : void 0;
          const struck = (incoming == null ? void 0 : incoming.charge.targetId) === u.id && !death && !walk ? (time - incoming.started) * incoming.speed * 1e-3 - incoming.charge.salvo[0] : -1;
          const practice = walk || motion || fire || cover || death || struck >= 0 ? null : training == null ? void 0 : training.pose(u.id);
          if (practice != null) moving = true;
          if (GloryGunners.update(T, model, library, idle, item, tick, model.userData.flip, shotAge, walk, struck, cover, practice)) dirty = true;
        }
        const s = pose.scale;
        const x = pose.x - Math.cos(yaw) * recoil * 1.32 * s, z = pose.z + Math.sin(yaw) * recoil * 1.32 * s;
        const lift = GloryArtillery.roll(model, (_o = walk == null ? void 0 : walk.delta) != null ? _o : 0, (_p = walk == null ? void 0 : walk.angle) != null ? _p : 0, (_q = walk == null ? void 0 : walk.weight) != null ? _q : 0);
        if (model.userData.team) model.userData.team.mesh.position.y = -lift;
        const groundY = roadHeight(x, z, (_r = walk == null ? void 0 : walk.weight) != null ? _r : 0) - 0.12;
        const y = lift * s + ((yard == null ? void 0 : yard.column) ? yard.y : groundY + (yard ? (yard.y - groundY) * yard.blend : 0));
        const changed = model.position.x !== x || model.position.y !== y || model.position.z !== z || model.rotation.y !== yaw || model.scale.x !== s || model.userData.recoil !== recoil;
        if (changed) {
          model.position.set(x, y, z);
          model.scale.setScalar(s);
          model.rotation.y = yaw;
          const tube = model.userData.tube;
          if (!model.userData.salvo) tube.position.x = (tube.userData.restX || 0) - recoil * 0.87;
          model.userData.recoil = recoil;
          dirty = true;
        }
        if (column && escort(T, model, column, st, u, ready, time, changed, cover)) dirty = true;
        if (death) {
          const t = clamp((time - death.started) / death.duration);
          GloryArtillery.wreck(T, model, death, t);
          moving = moving || t < 1;
          dirty = true;
        }
      }
      for (const [id, model] of models) if (!present.has(id)) {
        discard(model);
        models.delete(id);
        dirty = true;
      }
      for (const [cell, plot] of plots) {
        const w = (_s = slots.get(cell)) != null ? _s : 0;
        if (w === plot.weight) continue;
        plot.weight = w;
        dirty = true;
        const { mesh, origin, apron } = plot;
        if (plot.yard || plot.fieldPost) {
          mesh.visible = true;
          mesh.position.copy(origin);
          mesh.scale.setScalar(1);
        } else if (st.cells[cell].installationKind) {
          mesh.scale.setScalar(1 - 0.96 * w);
          mesh.visible = w < 0.99;
        } else {
          mesh.visible = true;
          mesh.position.set(origin.x - apron.u * w * 9, origin.y, origin.z - apron.v * w * 9);
          mesh.scale.setScalar(1 - 0.37 * w);
        }
      }
      return dirty;
    }
    return { models, layout, ground, berth, sync, get moving() {
      return moving;
    } };
  }
  return { create, course };
})();
