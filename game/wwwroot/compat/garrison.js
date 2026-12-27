"use strict";
window.GloryGarrison = (() => {
  const clamp = (t) => Math.max(0, Math.min(1, t));
  const ease = (t) => (t = clamp(t), t * t * (3 - 2 * t));
  const soldier = 0.372, rider = soldier / 2.6;
  const B = Ew4Battlefield, route = GloryGarrisonRoutes;
  function create(plots, positions, upgrades, height, woods, modelFor, terrain, districts, view, streetSkirmish) {
    const shelter = /* @__PURE__ */ new Map(), held = /* @__PURE__ */ new Set();
    const ranks = /* @__PURE__ */ new Map(), engaged = /* @__PURE__ */ new Set(), reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const surroundings = { plots, terrain, districts, woods, streetSkirmish };
    const streetColumns = /* @__PURE__ */ new WeakMap();
    let moving = false;
    function eligible(s, i) {
      var _a, _b;
      const c = s.cells[i];
      return c && !c.installationKind && (((_a = plots.get(i)) == null ? void 0 : _a.yard) || ((_b = positions.get(i)) == null ? void 0 : _b.berth));
    }
    function entry(u, cell) {
      const r = ranks.get(u.id);
      if ((r == null ? void 0 : r.cell) === cell) return r;
      if (r == null ? void 0 : r.light) paint(r.light, 0);
      const next = { cell, t: 0, target: 0, show: 0, until: 0, muster: 920, advance: 510 };
      ranks.set(u.id, next);
      return next;
    }
    function prepare(r, u, st) {
      var _a, _b;
      const plot = plots.get(r.cell);
      if (!(plot == null ? void 0 : plot.yard)) return;
      const key = GloryArmor.isCar(u) ? "armor" : u.category === "cavalry" ? "horse" : u.category === "artillery" ? "gun" : "foot";
      const post = plot.yard[key];
      if (!post) return;
      const profile = visualProfile(u, st), ready = (_a = profile == null ? void 0 : profile.motions) == null ? void 0 : _a.ready;
      const block = key === "foot" && ((_b = streetSkirmish == null ? void 0 : streetSkirmish.sites) == null ? void 0 : _b.find((s) => s.a === r.cell || s.b === r.cell));
      if (r.post === post && r.ready === ready && (r.block === block || r.t)) return;
      r.block = block;
      r.post = post;
      r.ready = ready;
      r.sortie = null;
      r.column = null;
      r.people = null;
      r.turnFrom = null;
      r.rest = null;
      r.branch = key;
      r.inspection = null;
      const count = key === "gun" ? 1 : key === "horse" ? (ready == null ? void 0 : ready.startsWith("2")) ? 4 : 3 : key === "foot" && (profile == null ? void 0 : profile.library) !== "army_armoredcar" ? Number(profile == null ? void 0 : profile.grade) + 3 : 0;
      if (count && ready) {
        let memo = streetColumns.get(plot);
        if (!memo || memo.branch !== key || memo.count !== count || memo.post !== post || memo.block !== block) {
          const p = B.point(r.cell, st.width);
          const sites = block && streetSkirmish.sites.filter((s) => s.a === r.cell || s.b === r.cell);
          const side = sites && route.homeSide(st, r.cell, sites);
          const column = WatchColumn.forPlot(plot, key, count, height, (x, z) => {
            var _a2;
            return route.inHex(x - p.x, z - p.y, 1.6) && (((_a2 = plot.river) == null ? void 0 : _a2.thames) || !(terrain == null ? void 0 : terrain.wet(x, z)) && height(x, z) >= 2.8) && (!side || side(x, z, 2.4)) && (!sites || sites.every((s) => Math.hypot(x - s.x, z - s.z) > 5.85 * s.scale + 2));
          });
          memo = { branch: key, count, post, column, block };
          streetColumns.set(plot, memo);
        }
        const c = memo.column;
        if (c && height(c.gate.x, c.gate.z) >= 2.8) {
          r.column = c;
          r.route = { origin: plot.origin, a: c.a, radius: c.radius, gate: c.gate };
          r.muster = Math.min(4700, Math.max(2600, c.duration * 620));
          return;
        }
      }
      r.route = route.exit(plot, post, height);
      r.muster = Math.min(2060, 1280 + 18 * r.route.lane.length);
    }
    function inspect(r, st, mouth) {
      if (r.inspection) return r.inspection.open;
      const { column, route: prior, muster, branch, cell } = r, plot = plots.get(cell);
      const base = r.inspection = { column, route: prior, muster, open: false };
      const survey = route.grounds(st, cell, branch, prior.a, surroundings, mouth);
      if (!survey) return false;
      if (column) {
        const c = WatchColumn.muster(plot, branch, height, column, survey);
        if (!c) return false;
        r.column = c;
        r.route = { origin: plot.origin, a: c.a, radius: c.radius, gate: c.gate, cell: c.cell };
        r.muster = Math.min(4700, Math.max(2600, c.duration * 620));
      } else {
        const lane = route.exit(plot, r.post, height, survey);
        if (!lane) return false;
        r.route = lane;
        r.muster = Math.min(3200, 1280 + 18 * lane.lane.length);
      }
      r.sortie = null;
      base.open = true;
      return true;
    }
    function change(r, target, time, speed = 1) {
      var _a;
      if (r.target === target) return;
      const direct = (_a = r.sortie) == null ? void 0 : _a.direct;
      if (!target && r.t === 2 && (direct == null ? void 0 : direct.home)) {
        direct.column = direct.home;
        direct.start = direct.show = 0;
        r.advance = r.sortie.advance = direct.duration + deployLine - r.muster;
      }
      r.target = target;
      r.start = time;
      r.from = r.t;
      r.reverse = target < r.t;
      r.pivot = 0;
      r.turnFrom = null;
      if (r.column && r.people && r.t > 0 && r.t < 0.69 && target !== r.t) {
        r.turnFrom = r.people;
        r.turnSpan = Math.min(0.083, Math.abs(target - r.from));
      }
      if (r.route && (!r.column || r.t > 1 && r.sortie) && r.heading != null && r.t !== target) {
        const first = route.sample(r.route, r.sortie, r.from, r.reverse, r.post.angle - Math.PI / 2);
        const delta = r.heading - first.yaw;
        r.pivot = Math.atan2(Math.sin(delta), Math.cos(delta));
        r.pivotSpan = Math.min(0.13, Math.abs(target - r.from));
      }
      r.first = Math.abs(Math.min(target, 1) - Math.min(r.from, 1)) * r.muster;
      r.last = Math.abs(Math.max(target, 1) - Math.max(r.from, 1)) * r.advance;
      r.duration = reduce.matches ? 0 : (r.first + r.last) / Math.max(1, speed);
    }
    const duels = /* @__PURE__ */ new Map();
    const battleSize = GloryWoodland.size("foot", 1);
    const urban = GloryStreetFight.create(surroundings, modelFor, height, battleSize * 0.8, view);
    const clearTools = 220, deployLine = 540;
    function approach(id) {
      const d = duels.get(id);
      if (!(d == null ? void 0 : d.cue) || d.release != null || d.cue.fade === 1) return;
      return d.cue;
    }
    function* preparing() {
      for (const id of duels.keys()) if (approach(id)) yield id;
    }
    function paired(combat) {
      var _a;
      const d = duels.get(combat.attacker);
      return !!(d == null ? void 0 : d.paired) && d.release == null && d.actors[0] === combat.attacker && d.actors[1] === combat.defender && ((_a = duels.get(combat.defender)) == null ? void 0 : _a.actors) === d.actors;
    }
    function match(st, pair, now, speed, fieldScale, spacing, gate, paired2) {
      var _a, _b, _c;
      if (pair.some((u) => !u || u.layer === "air")) return 0;
      const shared = fieldScale != null ? fieldScale : battleSize;
      const actors = pair.map((u) => u.id);
      const duration = reduce.matches ? 0 : 320 / speed;
      let wait = 0;
      for (const u of pair) {
        if (u.category === "fort" || u.constructionTurns || ((_a = shelter.get(u.id)) == null ? void 0 : _a.pinned)) continue;
        const size = st.cells[u.cell].sea ? GloryWoodland.size("sea", 1) : shared;
        const id = u.id, mesh = modelFor(id);
        const already = mesh && Math.abs(mesh.scale.x - size) < 1e-3;
        const last = duels.get(id);
        const body = (_c = (_b = mesh == null ? void 0 : mesh.userData.unit) == null ? void 0 : _b.scale) == null ? void 0 : _c.x;
        const adjust = !already || body != null && Math.abs(body - soldier) > 1e-4 || u.category === "cavalry" && (mesh == null ? void 0 : mesh.userData.size) != null && Math.abs(mesh.userData.size - rider) > 1e-4;
        const step = u === pair[0] ? spacing : null;
        const cue = gate && u === pair[0] ? gate : null;
        const durationMs = cue ? Math.min(540 / speed, cue.duration * 0.2) : step && !reduce.matches ? 780 / speed : adjust ? duration : 0;
        let lane;
        if (woods == null ? void 0 : woods.has(u.cell)) {
          const p = B.point(u.cell, st.width), q = B.point((u === pair[0] ? pair[1] : pair[0]).cell, st.width);
          const r = Math.max(1, Math.hypot(q.x - p.x, q.y - p.y));
          lane = { x: (q.x - p.x) / r, z: (q.y - p.y) / r, weight: 0 };
        }
        duels.set(id, {
          cell: u.cell,
          actors,
          lane,
          step,
          size,
          now,
          speed,
          gate,
          cue,
          paired: paired2,
          duration: durationMs,
          fresh: true,
          from: (last == null ? void 0 : last.amount) || 0,
          amount: durationMs ? (last == null ? void 0 : last.amount) || 0 : 1,
          previous: (last == null ? void 0 : last.amount) ? mesh == null ? void 0 : mesh.scale.x : null,
          release: null
        });
        wait = Math.max(wait, durationMs);
      }
      return wait;
    }
    function align(time, combat, motions, deaths, stop, st, selected, training) {
      var _a, _b, _c, _d, _e;
      let dirty = false;
      for (const [id, d] of duels) {
        if (stop || motions.has(id) || !st.units.some((u) => u.id === id && u.cell === d.cell)) {
          duels.delete(id);
          dirty = true;
          continue;
        }
        d.fresh = false;
        if (deaths == null ? void 0 : deaths.has(id)) continue;
        if (d.gate && d.returnAt == null) {
          const guard = d.actors[1], r = ranks.get(guard);
          if (!r || r.cell !== d.gate.targetCell || ((_a = duels.get(guard)) == null ? void 0 : _a.gate) !== d.gate || motions.has(guard) || (deaths == null ? void 0 : deaths.has(guard)) || selected === guard || (training == null ? void 0 : training.has(guard))) {
            d.gate = d.cue = null;
          } else if (d.cue) {
            const cue = d.cue, elapsed2 = time - d.now;
            const outside = (elapsed2 - cue.duration) * d.speed;
            cue.progress = clamp(elapsed2 / cue.duration);
            cue.fade = ease(outside / clearTools);
            cue.deploy = ease((outside - clearTools) / deployLine);
            cue.factor = ease((cue.progress - 0.2) / 0.115) * (1 - cue.fade);
            moving || (moving = cue.deploy < 1);
          }
        }
        if (d.release == null) {
          d.progress = d.duration && !(((_b = combat == null ? void 0 : combat.get(id)) == null ? void 0 : _b.started) >= d.now) ? ease((time - d.now) / d.duration) : 1;
          d.amount = d.from + (1 - d.from) * d.progress;
        } else if (!d.actors.some((actor) => combat == null ? void 0 : combat.has(actor))) {
          (_c = d.withdraw) != null ? _c : d.withdraw = Math.max(time, d.release);
          if (!d.gate || !((_d = ranks.get(d.actors[1])) == null ? void 0 : _d.t) || d.returnAt != null || reduce.matches) {
            (_e = d.returnAt) != null ? _e : d.returnAt = Math.max(time, d.release);
            d.amount = reduce.matches ? 0 : 1 - ease((time - d.returnAt) * d.speed / (d.cue ? 540 : d.step ? 780 : 350));
            if (!d.amount) duels.delete(id);
          }
        }
        if (d.step && d.cue && d.withdraw != null) d.retreat = ease((time - d.withdraw) * d.speed / 780);
        if (d.lane) d.lane.weight = d.amount;
        moving || (moving = d.progress < 1 || d.release != null);
        dirty = true;
      }
      return dirty;
    }
    function alignPose(id, pose) {
      var _a, _b, _c, _d, _e, _f, _g;
      const d = duels.get(id);
      if (!d) return;
      const k = d.amount * (1 - compact(id));
      const target = d.cue ? d.cue.waitSize + (d.size - d.cue.waitSize) * d.cue.show : d.size;
      if (d.previous != null && d.progress < 1 && !compact(id)) {
        pose.scale = d.previous + (target - d.previous) * d.progress;
      } else pose.scale += (target - pose.scale) * k;
      if (d.step || d.cue) {
        const t = (_b = (_a = d.cue) == null ? void 0 : _a.progress) != null ? _b : 1;
        const move = k * (1 - (d.retreat || 0)) * ((_d = (_c = d.cue) == null ? void 0 : _c.deploy) != null ? _d : 1);
        if (d.step) {
          pose.x += d.step.x * move;
          pose.z += d.step.z * move;
        }
        pose.front = {
          yaw: (_f = (_e = d.step) == null ? void 0 : _e.yaw) != null ? _f : d.cue.yaw,
          from: (_g = d.cue) == null ? void 0 : _g.from,
          weight: d.cue ? k : move,
          walk: d.step ? 4 * move * (1 - move) : 0,
          dress: d.cue ? ease((t - 0.15) / 0.16) * (1 - d.cue.fade) : 0
        };
      }
      pose.aligned = k;
    }
    function outflank(st, pair, lines, size) {
      const files = pair.map((u) => {
        const r = entry(u, u.cell);
        prepare(r, u, st);
        return r;
      });
      if (files.every((r, i) => {
        var _a, _b;
        return r.t && ((_b = (_a = r.sortie) == null ? void 0 : _a.direct) == null ? void 0 : _b.enemy) === pair[1 - i].cell;
      }))
        return files.map((r) => r.sortie);
      if (files.some((r) => !r.column || r.t > 1 || r.t && r.sortie)) return;
      const cells = new Set(pair.map((u) => u.cell));
      for (let n = 0; n < 2; n++) for (const cell of [...cells]) for (let d = 0; d < 6; d++) {
        const i = B.neighbor(cell, d, st.width, st.height);
        if (i >= 0) cells.add(i);
      }
      const plan = (r, i) => {
        const line = lines[i], plot = plots.get(r.cell);
        const survey = route.grounds(st, r.cell, r.branch, r.route.a, surroundings, null, { ...line, pair, cells });
        const start = r.t && r.people ? { plan: r.column.plan, sample: (i2) => r.people[i2] } : r.column;
        const column = WatchColumn.march(plot, height, start, survey, line);
        const home = r.t ? WatchColumn.march(plot, height, r.column, survey, line) : null;
        return { column, home };
      };
      let columns = files.map(plan);
      const blocked = (c, i) => !c.column || files[i].t && !c.home;
      if (columns.some(blocked)) {
        const reachable = files.map((r, i) => {
          const survey = route.grounds(st, r.cell, r.branch, r.route.a, surroundings, null, { ...lines[i], pair, cells, reach: 96 });
          return WatchColumn.reachable(plots.get(r.cell), r.column, survey);
        });
        lines = route.pairedLines(st, pair, size, surroundings, null, reachable);
        if (!lines) return;
        columns = files.map(plan);
        if (columns.some(blocked)) return;
      }
      const duration = Math.max(...columns.map((c) => c.column.duration * 1e3), ...files.map((r) => r.muster));
      return files.map((r, i) => {
        const { end, face } = lines[i];
        const direct = { ...columns[i], start: r.t, show: r.show, duration, enemy: pair[1 - i].cell };
        return { direct, at: () => end, face, file: true, advance: duration + deployLine - (1 - r.t) * r.muster };
      });
    }
    function elapsed(r) {
      return (Math.min(r.t, 1) - r.sortie.direct.start) * r.muster + Math.max(0, r.t - 1) * r.advance;
    }
    function begin(st, combat, now, speed, profile, directBurst = false) {
      var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p, _q, _r, _s, _t, _u, _v;
      const [attacker, defender, splash] = [combat.attacker, combat.defender, combat.splashTarget].map((id) => st.units.find((u) => u.id === id));
      urban.clear();
      if (directBurst) {
        for (const u of [attacker, defender]) if (u) {
          shelter.delete(u.id);
          held.add(u.id);
        }
        return 0;
      }
      const bombardment = attacker && defender && (attacker.category === "artillery" || ["shell", "fire"].includes(GloryLoss.cause(defender, attacker, profile, st.cells[defender.cell])));
      const siege = ((_a = attacker == null ? void 0 : attacker.profile) == null ? void 0 : _a.split(".").at(-2)) === "siege_artillery";
      const pair = [attacker, defender];
      const street = pair.every((u) => u && u.category !== "fort" && u.layer !== "air" && !st.cells[u.cell].sea) && pair.some((u) => {
        var _a2;
        return ((_a2 = plots.get(u.cell)) == null ? void 0 : _a2.yard) && !st.cells[u.cell].installationKind;
      });
      const sortie = street && ((_b = plots.get(defender.cell)) == null ? void 0 : _b.yard) && !st.cells[defender.cell].installationKind && !(bombardment && (!combat.counterattack || siege)) && !defender.constructionTurns && !GloryArmor.isCar(attacker) && !GloryArmor.isCar(defender);
      let wait = 0, fieldScale = street ? battleSize * (sortie ? 0.6 : 0.8) : void 0, spacing;
      const mounted = terrain && !["trench", "fence", "bunker"].includes((_c = st.cells[defender == null ? void 0 : defender.cell]) == null ? void 0 : _c.installationKind) && (attacker == null ? void 0 : attacker.category) === "cavalry" && !GloryArmor.isCar(attacker) && (defender == null ? void 0 : defender.category) === "infantry" && !st.cells[attacker.cell].sea && !st.cells[defender.cell].sea && ((_d = visualProfile(defender, st)) == null ? void 0 : _d.library) !== "army_armoredcar";
      const square = mounted && GloryInfantry.frontage(3 + Number(((_e = visualProfile(defender, st)) == null ? void 0 : _e.grade) || 0));
      const adjoining = pair.every((u) => u && u.category !== "fort" && u.layer !== "air" && !u.constructionTurns) && ((_f = districts == null ? void 0 : districts.site(attacker.cell)) == null ? void 0 : _f.near.some((p) => p.i === defender.cell));
      const neighbors = adjoining && pair.every((u) => {
        var _a2;
        return ((_a2 = plots.get(u.cell)) == null ? void 0 : _a2.yard) && !st.cells[u.cell].installationKind;
      });
      const lines = terrain && neighbors && sortie && route.pairedLines(st, pair, fieldScale, surroundings, square);
      const direct = lines && pair.every((u) => u.category === "infantry");
      if (direct) streetSkirmish == null ? void 0 : streetSkirmish.begin(st, attacker, defender, combat, now, speed);
      const files = direct && outflank(st, pair, lines, fieldScale);
      for (const u of /* @__PURE__ */ new Set([attacker, defender, splash])) {
        if (!u || u.constructionTurns || u.layer === "air" || u.category === "fort") continue;
        const prior = shelter.get(u.id);
        shelter.delete(u.id);
        const cell = st.cells[u.cell];
        const yard = (_g = plots.get(u.cell)) == null ? void 0 : _g.yard;
        const pinned = !!yard && !cell.sea && !cell.installationKind;
        if (bombardment && u !== attacker && (u !== defender || !combat.counterattack || siege && pinned) && !cell.sea && !cell.installationKind && (cell.buildingKind || (woods == null ? void 0 : woods.has(u.cell)))) {
          if (pinned) {
            duels.delete(u.id);
            prepare(entry(u, u.cell), u, st);
          }
          shelter.set(u.id, { cell: u.cell, pinned, siege, weight: (prior == null ? void 0 : prior.weight) || 0 });
          continue;
        }
        let front, rank;
        if (mounted && u === defender) {
          const at = (_k = (_i = (_h = ranks.get(attacker.id)) == null ? void 0 : _h.sortie) == null ? void 0 : _i.at(1)) != null ? _k : (_j = modelFor(attacker.id)) == null ? void 0 : _j.position;
          front = at ? { x: at.x, y: at.z } : B.point(attacker.cell, st.width);
          rank = square;
          fieldScale != null ? fieldScale : fieldScale = battleSize;
          if (!street && !((_l = plots.get(u.cell)) == null ? void 0 : _l.yard)) {
            const p = (_m = modelFor(u.id)) == null ? void 0 : _m.position;
            const centre = p ? { x: p.x, y: p.z } : B.point(u.cell, st.width);
            fieldScale = route.sweepScale(centre, front, rank, fieldScale, terrain);
          }
        }
        if (!eligible(st, u.cell)) continue;
        engaged.add(u.id);
        const r = entry(u, u.cell), enemy = u === attacker ? defender : attacker;
        prepare(r, u, st);
        const file2 = files && files[pair.indexOf(u)];
        if (file2) {
          r.sortie = file2;
          r.advance = file2.advance;
        } else if (r.route && enemy) {
          const target = B.point(enemy.cell, st.width);
          const post = u === defender && ((_q = (_o = (_n = ranks.get(enemy.id)) == null ? void 0 : _n.sortie) == null ? void 0 : _o.at(1)) != null ? _q : (_p = modelFor(enemy.id)) == null ? void 0 : _p.position);
          const facing = front != null ? front : post ? { x: post.x, y: post.z } : target;
          const line = lines && lines[pair.indexOf(u)];
          const mouth = (line == null ? void 0 : line.mouth) || terrain && street && pinned && pair.includes(u) && route.approach(plots.get(u.cell), facing, terrain);
          if (mouth && !r.t && !r.inspection) inspect(r, st, mouth);
          const field = line ? line.leave(r.route.gate) : terrain && street && pair.includes(u) && route.battleLine(st, u, enemy, r.route.gate, facing, rank, fieldScale, surroundings, r.branch, mouth, sortie && u === defender);
          if (u === defender) spacing = field == null ? void 0 : field.spacing;
          if ((field == null ? void 0 : field.mouth) && (!r.t || ((_r = r.sortie) == null ? void 0 : _r.file) && r.sortie.mounts)) {
            field.file = true;
            if (r.branch === "horse" && r.column) field.mounts = {
              size: fieldScale,
              scales: r.column.plan.map(({ i }) => r.column.sample(i, 1).scale)
            };
          }
          r.sortie = field || route.advance(r.route, target, height, !!((_s = plots.get(enemy.cell)) == null ? void 0 : _s.yard));
          r.advance = field ? Math.min(2350, 390 + 17 * r.sortie.length) : Math.min(1090, 340 + 12 * r.sortie.length);
          if (field == null ? void 0 : field.mouth) r.advance = Math.max(860, r.advance);
        }
        change(r, r.sortie ? 2 : 1, now, speed);
        wait = Math.max(wait, (r.start || now) + (r.duration || 0) - now);
      }
      const file = sortie && ranks.get(defender.id);
      let gate;
      const remaining = (file == null ? void 0 : file.route) && file.start + file.duration - now;
      if (remaining > 0 && !reduce.matches && !eligible(st, attacker.cell) && file.show === 0 && file.target > 0 && !st.cells[attacker.cell].installationKind) {
        const branch = attacker.category === "artillery" ? "gun" : attacker.category === "cavalry" ? "horse" : "foot";
        const native = branch === "gun" ? (_t = modelFor(attacker.id)) == null ? void 0 : _t.userData.scale : void 0;
        const from = B.point(attacker.cell, st.width), to = B.point(defender.cell, st.width);
        const yaw = (_u = spacing == null ? void 0 : spacing.yaw) != null ? _u : -Math.atan2(to.y - from.y, to.x - from.x);
        gate = {
          branch,
          yaw,
          from: (_v = modelFor(attacker.id)) == null ? void 0 : _v.rotation.y,
          targetCell: defender.cell,
          progress: 0,
          factor: 0,
          show: file.show,
          duration: remaining,
          fade: 0,
          deploy: 0,
          waitSize: 0.065 / (native || soldier)
        };
        wait = Math.max(wait, remaining + (clearTools + deployLine) / speed);
      }
      wait = Math.max(wait, match(st, pair, now, speed, fieldScale, spacing, gate, !!lines));
      const quay = adjoining && pair.some((u) => st.cells[u.cell].buildingKind === "port") && pair.some((u) => {
        var _a2;
        return (_a2 = plots.get(u.cell)) == null ? void 0 : _a2.yard;
      });
      if (!direct && (neighbors || quay)) streetSkirmish == null ? void 0 : streetSkirmish.begin(st, attacker, defender, combat, now, speed);
      return wait;
    }
    function involved(combat, id) {
      return !combat || id === combat.attacker || id === combat.defender || id === combat.splashTarget;
    }
    function brace(started, speed, firstShot, impactAt, combat) {
      for (const [id, h] of shelter) {
        if (h.start != null || !involved(combat, id)) continue;
        h.start = started + Math.max(0, Math.min(firstShot - 160 / speed, impactAt - 570 / speed));
        h.speed = speed;
        h.from = h.weight;
      }
    }
    function cover(id) {
      var _a;
      return ((_a = shelter.get(id)) == null ? void 0 : _a.weight) || 0;
    }
    function finish(combat) {
      var _a;
      streetSkirmish == null ? void 0 : streetSkirmish.finish(combat);
      const now = performance.now();
      for (const id of held) if (involved(combat, id)) held.delete(id);
      for (const [id, d] of duels) if (involved(combat, id)) (_a = d.release) != null ? _a : d.release = now + 140 / d.speed;
      for (const [id, h] of shelter) {
        if (!involved(combat, id)) continue;
        if (h.start == null) shelter.delete(id);
        else if (h.release == null) h.release = now + (h.pinned && h.siege ? 700 : 305) / h.speed;
      }
      for (const id of engaged) {
        if (!involved(combat, id)) continue;
        const r = ranks.get(id);
        if (r) r.until = now + 195;
        engaged.delete(id);
      }
    }
    function clear() {
      streetSkirmish == null ? void 0 : streetSkirmish.clear();
      for (const r of ranks.values()) if (r.light) paint(r.light, 0);
      urban.clear();
      duels.clear();
      ranks.clear();
      engaged.clear();
      held.clear();
      shelter.clear();
      moving = false;
    }
    function paint(light, amount) {
      for (const { color, base } of light.parts) color.copy(base).multiplyScalar(1 + 0.65 * amount);
      light.amount = amount;
    }
    function illuminate(motions, corps) {
      var _a, _b;
      let dirty = false;
      for (const [id, r] of ranks) {
        if (!r.post) continue;
        const packed = (_a = corps == null ? void 0 : corps.models.get(id)) == null ? void 0 : _a.root;
        const actor = (packed == null ? void 0 : packed.visible) ? packed : modelFor(id);
        const amount = motions.has(id) ? 0 : 1 - r.show;
        if (actor !== ((_b = r.light) == null ? void 0 : _b.actor)) {
          if (r.light) paint(r.light, 0);
          r.light = null;
          if (!actor || !amount) continue;
          const parts = [];
          actor.traverse((m) => {
            const mat = m.material;
            if ((mat == null ? void 0 : mat.isMeshPhongMaterial) && mat.vertexColors)
              parts.push({ color: mat.color, base: mat.color.clone() });
          });
          r.light = { actor, parts };
        }
        if (r.light && amount !== r.light.amount) {
          paint(r.light, amount);
          dirty = true;
        }
      }
      return dirty;
    }
    function update(r, time, instant) {
      const p = r.duration && !instant ? clamp((time - r.start) / r.duration) : 1;
      if (p === 1) return r.target;
      const elapsed2 = p * (r.first + r.last);
      if (r.reverse) {
        if (elapsed2 < r.last) return r.from - elapsed2 / r.advance;
        return Math.min(r.from, 1) - (elapsed2 - r.last) / r.muster;
      }
      if (elapsed2 < r.first) return r.from + elapsed2 / r.muster;
      return Math.max(r.from, 1) + (elapsed2 - r.first) / r.advance;
    }
    function sync(st, time, motions, combat, deaths, selected, tour, skip, training, rect) {
      var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j;
      moving = false;
      let dirty = align(time, combat, motions, deaths, tour || skip, st, selected, training);
      if (urban.sync(st, time, motions, tour || skip || reduce.matches)) dirty = true;
      moving || (moving = !!urban.current);
      const seen = /* @__PURE__ */ new Set();
      for (const [id, h] of shelter) {
        const done = h.release != null && (selected === id || (time - h.release) * h.speed >= 485);
        const ended = done && !(h.pinned && (combat == null ? void 0 : combat.has(id)));
        if (ended || skip || tour || reduce.matches || motions.has(id) || (deaths == null ? void 0 : deaths.has(id)) && !h.pinned || !st.units.some((u) => u.id === id && u.cell === h.cell)) {
          shelter.delete(id);
          dirty = true;
          continue;
        }
        if (h.start == null) continue;
        const low = h.from + (1 - h.from) * ease((time - h.start) * h.speed / 365);
        const weight = low * (h.release == null ? 1 : 1 - ease((time - h.release) * h.speed / 485));
        dirty || (dirty = h.weight !== weight);
        h.weight = weight;
        moving || (moving = !done);
      }
      for (const u of st.units) {
        if (u.constructionTurns || u.category === "fort" || u.layer === "air") continue;
        const path = (_a = motions.get(u.id)) == null ? void 0 : _a.path;
        const at = (_b = path == null ? void 0 : path[0]) != null ? _b : u.cell;
        if (!eligible(st, at) && !eligible(st, u.cell)) continue;
        seen.add(u.id);
        const r = entry(u, at);
        if (urban.team(u.id)) continue;
        const fight = engaged.has(u.id) || (combat == null ? void 0 : combat.has(u.id)) || time < r.until || ((_c = duels.get(u.id)) == null ? void 0 : _c.actors.some((id) => combat == null ? void 0 : combat.has(id)));
        if (!skip && !tour && !path && (held.has(u.id) || ((_d = combat == null ? void 0 : combat.get(u.id)) == null ? void 0 : _d.directBurst) || shelter.has(u.id) || (deaths == null ? void 0 : deaths.has(u.id)))) {
          r.until = 0;
          r.target = r.t;
          r.duration = 0;
          continue;
        }
        let target = 0;
        if (!tour && !skip) {
          if (fight) target = r.sortie ? 2 : 1;
          else if ((selected === u.id || (training == null ? void 0 : training.has(u.id))) && !upgrades.has(at)) target = 1;
        }
        if (rect && !path && !target && !r.route && !r.t && !fight && !r.inspection && !(training == null ? void 0 : training.has(u.id)) && !upgrades.has(at) && !(deaths == null ? void 0 : deaths.has(u.id))) {
          const p = (_e = plots.get(at)) == null ? void 0 : _e.origin;
          if (p && (p.x < rect.left - 70 || p.x > rect.left + rect.width + 70 || p.z < rect.top - 70 || p.z > rect.top + rect.height + 70)) continue;
        }
        if (!path || target > 0) prepare(r, u, st);
        if (!fight && ((_f = r.sortie) == null ? void 0 : _f.direct)) {
          if (!r.t) r.sortie = null;
          else if (target === 1) target = 0;
        }
        if (!r.t && !fight && !path && r.route && terrain) {
          if (target === 1 && (selected === u.id || (training == null ? void 0 : training.has(u.id)))) {
            if (!inspect(r, st)) target = 0;
            else r.inspection.selected = selected === u.id;
          } else if (r.inspection) {
            const { column, route: route2, muster } = r.inspection;
            Object.assign(r, { column, route: route2, muster, inspection: null, sortie: null });
          }
        }
        if (target === 1 && !fight && ((_g = r.sortie) == null ? void 0 : _g.file)) {
          if (r.t >= 1.94) r.sortie.file = false;
          else if (r.t <= 1) {
            r.sortie = null;
            if (r.inspection) r.inspection.selected = selected === u.id;
          }
        }
        if (path && !fight && !tour && !skip && !reduce.matches) {
          r.target = r.t;
          r.duration = 0;
        } else change(r, target, time);
        const old = r.t;
        r.t = update(r, time, tour || skip || reduce.matches);
        const duel = duels.get(u.id), gate = duel == null ? void 0 : duel.gate;
        const arriving = gate && duel.release == null && gate === ((_h = duels.get(duel.actors[0])) == null ? void 0 : _h.cue);
        const direct = (_i = r.sortie) == null ? void 0 : _i.direct;
        if (direct) {
          const ms = elapsed(r);
          r.show = ms < 0 ? route.scaleAt(r.t) : ms < direct.duration ? direct.show * (1 - ease(ms / 400)) : ease((ms - direct.duration) / deployLine);
        } else r.show = arriving ? gate.deploy : ((_j = r.sortie) == null ? void 0 : _j.file) ? ease((r.t - 1.32) / 0.62) : r.route ? route.scaleAt(r.t) : ease(r.t);
        dirty || (dirty = old !== r.t);
        moving || (moving = r.t !== r.target || r.until > time);
      }
      for (const [id, r] of ranks) if (!seen.has(id)) {
        if (r.light) paint(r.light, 0);
        ranks.delete(id);
      }
      for (const d of duels.values()) if (d.cue) d.cue.show = show(d.actors[1]);
      return dirty;
    }
    function assemble(r, weight, parade, fieldScale) {
      var _a, _b, _c;
      const t = r.t, direct = (_a = r.sortie) == null ? void 0 : _a.direct, through = direct && t >= direct.start;
      const c = through ? direct.column : r.column, gate = c.gate;
      const walk = through ? clamp(elapsed(r) / direct.duration) : clamp(t / 0.69);
      const dress = through ? ease((walk - 0.85) / 0.15) : ease((t - 0.69) / 0.084), scale = route.scaleAt(t);
      const release = parade ? scale : ((_b = r.inspection) == null ? void 0 : _b.open) && !r.sortie ? 0 : dress;
      const k = through ? (1 - ease((elapsed(r) - direct.duration) / deployLine)) * weight : (1 - release) * weight;
      if (!r.rest) r.rest = c.plan.map(({ i }) => c.sample(i, 0));
      const people = t === 0 ? r.rest : c.plan.map(({ i }) => c.sample(i, walk, r.reverse));
      if (r.turnFrom && t > 0) {
        const carry = 1 - ease(Math.abs(t - r.from) / r.turnSpan);
        if (!carry) r.turnFrom = null;
        else for (const [i, p] of people.entries()) {
          const d = r.turnFrom[i].yaw - p.yaw;
          p.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * carry;
        }
      }
      r.people = people;
      const leader = people[((_c = c.plan[2]) == null ? void 0 : _c.role) === "gun" ? 2 : 0];
      const x = gate.x + (leader.x - gate.x) * (1 - dress), z = gate.z + (leader.z - gate.z) * (1 - dress);
      const y = leader.y + (height(x, z) - leader.y) * dress;
      const dir = -c.a - leader.yaw;
      const line = parade && c.line;
      if (line && scale) for (const [i, p] of people.entries()) {
        const q = line[i];
        p.x += (q.x - p.x) * scale;
        p.y += (q.y - p.y) * scale;
        p.z += (q.z - p.z) * scale;
      }
      return {
        x,
        y,
        z,
        yaw: leader.yaw + Math.atan2(Math.sin(dir), Math.cos(dir)) * dress,
        // A fully dressed file is at rest. sin(PI) alone leaves a tiny
        // positive gait, which would keep overriding the next order.
        walk: dress === 1 ? 0 : Math.max(...people.map((p) => p.walk), Math.sin(Math.PI * dress)),
        file: 0,
        // Pickets hold the contested street. Keep the main sentry at
        // his own post until his file leaves, including its first frame.
        scale,
        column: { people, patrol: !t && !r.block && r.branch === "foot" ? c : null, weight: k, placement: line ? weight : k, fieldScale: parade ? fieldScale : null }
      };
    }
    function place(post, cell, center, weight, pose, u) {
      var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l;
      const r = ranks.get(u.id), work = upgrades.focus(cell);
      pose.pinned = !!((_a = shelter.get(u.id)) == null ? void 0 : _a.pinned);
      const active = (r == null ? void 0 : r.cell) === cell && r.route;
      const inspection = active && ((_b = r.inspection) == null ? void 0 : _b.open) && !r.sortie;
      const parade = inspection && r.inspection.selected;
      const pos = active && r.column && (r.t <= 1 || !r.sortie || r.sortie.direct) ? assemble(r, weight * (1 - work), parade, pose.scale) : active && r.t > 0 ? route.sample(r.route, r.sortie, r.t, r.reverse, post.angle - Math.PI / 2) : null;
      if (pos) {
        if (((_c = duels.get(u.id)) == null ? void 0 : _c.gate) || ((_d = r.sortie) == null ? void 0 : _d.file)) pos.scale = r.show;
        if ((_e = r.sortie) == null ? void 0 : _e.file) {
          if (r.t > 1 && !r.sortie.direct) {
            pos.y = height(pos.x, pos.z);
            pos.file = (1 - r.show) * pos.walk;
            pos.mounts = r.sortie.mounts;
          }
        }
        if ((held.has(u.id) || shelter.has(u.id)) && !r.duration) {
          pos.walk = 0;
          if (pos.column && r.t > 0) pos.column.people = pos.column.people.map((p) => ({ ...p, walk: 0 }));
        }
        if (r.pivot) pos.yaw += r.pivot * (1 - ease(Math.abs(r.t - r.from) / r.pivotSpan));
        r.heading = pos.yaw;
      } else if ((r == null ? void 0 : r.cell) === cell) r.heading = null;
      const blend = inspection && !parade ? weight : (1 - ((_f = pos == null ? void 0 : pos.scale) != null ? _f : 0)) * weight;
      pose.x += (((_g = pos == null ? void 0 : pos.x) != null ? _g : post.x) - center.x) * weight;
      pose.z += (((_h = pos == null ? void 0 : pos.z) != null ? _h : post.z) - center.y) * weight;
      if (work) {
        const { u: u2, v } = plots.get(cell).apron;
        pose.x += (center.x - post.x + u2 * 24) * work * blend;
        pose.z += (center.y - post.z + v * 24) * work * blend;
      }
      pose.scale += (post.scale - pose.scale) * blend;
      return {
        ...post,
        inspected: inspection && r.t === 1,
        frontage: parade && pos ? pos.scale * weight : 0,
        route: r == null ? void 0 : r.route,
        column: pos == null ? void 0 : pos.column,
        y: (_i = pos == null ? void 0 : pos.y) != null ? _i : post.y,
        blend,
        walk: (_j = pos == null ? void 0 : pos.walk) != null ? _j : 0,
        file: (_k = pos == null ? void 0 : pos.file) != null ? _k : 0,
        yaw: pos == null ? void 0 : pos.yaw,
        show: (_l = pos == null ? void 0 : pos.scale) != null ? _l : 0,
        mounts: pos == null ? void 0 : pos.mounts
      };
    }
    function show(id) {
      var _a;
      return ((_a = ranks.get(id)) == null ? void 0 : _a.show) || 0;
    }
    function compact(id) {
      return ranks.has(id) ? 1 - show(id) : 0;
    }
    return {
      sync,
      place,
      begin,
      brace,
      alignPose,
      urban,
      cover,
      finish,
      clear,
      show,
      compact,
      illuminate,
      approach,
      preparing,
      paired,
      lane: (id) => {
        var _a;
        return (_a = duels.get(id)) == null ? void 0 : _a.lane;
      },
      get takingCover() {
        for (const h of shelter.values()) if (h.start == null) return true;
        return false;
      },
      get moving() {
        return moving;
      },
      get pending() {
        var _a;
        for (const d of duels.values()) if (d.release == null && (d.fresh || d.progress < 1 || ((_a = d.cue) == null ? void 0 : _a.deploy) < 1)) return true;
        for (const id of engaged) {
          const r = ranks.get(id);
          if (r && r.t !== r.target) return true;
        }
        return false;
      }
    };
  }
  function details(T, item, mesh) {
    if (item.userData.site.region) return GloryMarket(T, item, mesh);
    const { stacks, horses } = item.userData.site;
    if (!stacks && !horses) return;
    const scale = item.scale.x, angle = item.rotation.y, c = Math.cos(angle), s = Math.sin(angle);
    const point = ([x, y, z]) => [scale * (c * x + s * z), scale * y, scale * (c * z - s * x)];
    const site = { stacks: stacks == null ? void 0 : stacks.map(point) };
    const pos = mesh.geometry.attributes.position;
    if (horses) {
      const spans = [];
      let start = 0;
      for (const child of item.children) {
        spans.push([child.userData.paint, start]);
        start += child.geometry.attributes.position.array.length;
      }
      site.horses = [];
      for (const h of horses) {
        const [x, , z] = point([h.x, 0, h.z]);
        for (const [color, offset] of spans) {
          const i = h.from.get(color) || 0, j = h.to.get(color) || 0;
          if (j <= i) continue;
          site.horses.push({
            ...h,
            x,
            z,
            yaw: h.yaw + angle,
            size: h.size * scale,
            serial: horses.indexOf(h),
            from: /* @__PURE__ */ new Map([[0, offset + i]]),
            to: /* @__PURE__ */ new Map([[0, offset + j]])
          });
        }
      }
      pos.setUsage(T.DynamicDrawUsage);
    }
    let layer, update;
    return (t, visible) => {
      if (!visible) {
        if (layer) layer.visible = false;
        return;
      }
      if (!layer) {
        layer = new T.Group();
        layer.userData.site = site;
        mesh.add(layer);
        const proxy = { geometry: mesh.geometry, userData: { paint: 0 } };
        update = WatchSite(T, layer, { nation: "common" }, [proxy]);
      }
      layer.visible = true;
      update(t, null);
    };
  }
  return { create, details, soldier, rider };
})();
