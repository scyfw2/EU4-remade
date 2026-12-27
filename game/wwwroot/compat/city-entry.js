"use strict";
window.GloryCityEntry = (() => {
  let active;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const movements = (next) => {
    var _a, _b;
    return ((_b = (_a = next.combat) == null ? void 0 : _a.movements) == null ? void 0 : _b.length) ? next.combat.movements : next.movements || [];
  };
  const surface = (u) => {
    var _a, _b;
    return (_b = (_a = u.occupiedLayers) == null ? void 0 : _a.includes("surface")) != null ? _b : u.layer !== "air";
  };
  const yards = /* @__PURE__ */ new Set(["city", "industry", "factory", "stable"]);
  function find(previous, next, moves = movements(next)) {
    var _a, _b, _c, _d, _e;
    const list = [];
    if (!previous || !moves.length || reduced.matches) return list;
    for (const m of moves) {
      if (m.instant || m.path.length < 2) continue;
      const to = m.path.at(-1), from = m.path.at(-2), site = previous.cells[to];
      if (!yards.has(site == null ? void 0 : site.buildingKind) || site.sea || site.installationKind || !site.owner || ((_a = next.cells[to]) == null ? void 0 : _a.owner) === site.owner || ((_b = previous.cells[from]) == null ? void 0 : _b.sea) || list.some((row) => row.to === to)) continue;
      const unit = (_c = previous.units.find((u) => u.id === m.unit)) != null ? _c : next.units.find((u) => u.id === m.unit);
      if (!unit || !surface(unit) || unit.constructionTurns || ((_d = next.cells[to]) == null ? void 0 : _d.owner) !== unit.owner || !["infantry", "artillery", "cavalry"].includes(unit.category) || GloryArmor.isCar(unit) || unit.profile.includes(".machine_gun.") || ((_e = visualProfile(unit, previous)) == null ? void 0 : _e.library) === "army_armoredcar") continue;
      const faction = (id) => previous.factions.find((f) => f.id === id);
      if (!GloryStreetBarricades.hostile(faction(unit.owner), faction(site.owner), previous.playerFaction)) continue;
      if (previous.units.some((u) => u.cell === to && surface(u))) continue;
      list.push({ m, to, from, unit, owner: site.owner });
    }
    return list;
  }
  function volley(unit, target, started, speed) {
    var _a, _b;
    const base = visualProfile(unit, active.world);
    const part = (_a = effects.parts(base, false).find((p2) => p2.partLayer == null)) != null ? _a : base;
    const profile = effects.attackProfile(part), lib = libraries.get(profile == null ? void 0 : profile.library);
    if (!lib) return;
    const barrier = Glory3D.scene.garrison.urban.current.barrier;
    const mounted = unit.category === "cavalry";
    const origin = Glory3D.combatPoint(unit);
    const aim = unit.category === "artillery" ? { x: barrier.x, y: barrier.z } : Glory3D.combatPoint(target);
    const facing = aim.x < origin.x ? -1 : 1;
    const plan = effects.attackPlan(profile, lib, unit.category, facing, speed);
    if (!(plan == null ? void 0 : plan.duration) || !((_b = plan.segments) == null ? void 0 : _b.length)) return;
    const p = { ...plan, unit, id: unit.id, target, targetId: target.id, profile, facing, aim, origin, delay: 0, cityEntry: true };
    if (mounted) {
      p.firstShot = 650 / speed;
      p.hitAt = 1210 / speed;
    }
    const impact = Math.max(p.hitAt, p.firstShot + 175 / speed);
    GloryShot.prepare([p], active.world, speed, impact);
    const fire = { ...p, impact, shot: p.firstShot, speed, started };
    active.fire.set(unit.id, fire);
    if (!mounted) {
      const scale = profile.scale * (Glory3D.scene.garrison.urban.current.rush ? 0.21 : unit.profile.includes(".rocket.") ? 0.33 : 0.64);
      effects.timeline(p.timeline, origin.x + facing * profile.x, origin.y + profile.y, {
        speed,
        scale,
        started,
        audioOnly: !!p.gunfire,
        muzzles: Glory3D.salvo(unit.id, aim)
      });
    }
    return fire;
  }
  function localGuard(st, owner, cell) {
    var _a, _b, _c, _d;
    const nation = (_b = (_a = st.factions.find((f) => f.id === owner)) == null ? void 0 : _a.country) != null ? _b : owner;
    const guard = {
      id: "entry-guard-" + cell,
      owner,
      cell,
      category: "infantry",
      layer: "surface",
      facing: 0,
      constructionTurns: 0,
      morale: 0,
      commanderId: null,
      veterancy: 0
    };
    for (const key of [nation, "others"]) {
      guard.profile = "ew4.unit." + key + ".line_infantry.0";
      if ((_d = (_c = visualProfile(guard, st)) == null ? void 0 : _c.motions) == null ? void 0 : _d.ready) return guard;
    }
  }
  async function play(previous, next, entries) {
    var _a, _b, _c;
    const board = Glory3D.scene;
    if (!board || !Glory3D.active() || fastSkipping()) return false;
    const urban = board.garrison.urban;
    const stop = () => fastSkipping() || Glory3D.scene !== board || !Glory3D.active();
    const speed = Math.sqrt(settings.speed);
    const moves = movements(next), rows = [];
    for (const row of entries) {
      if (!board.court(row.to)) continue;
      const guard = localGuard(previous, row.owner, row.to);
      if (!guard) continue;
      rows.push({ ...row, guard });
    }
    if (!rows.length) return false;
    const libs = new Set(rows.flatMap((r) => [r.unit, r.guard].map((u) => {
      var _a2;
      return (_a2 = visualProfile(u, previous)) == null ? void 0 : _a2.library;
    }).filter(Boolean)));
    await Promise.all([...libs].map(loadLibrary));
    if (stop()) return false;
    const approach = moves.map((m) => rows.some((r) => r.m === m) ? { ...m, path: m.path.slice(0, -1) } : m);
    const positions = new Map(approach.map((m) => [m.unit, m.path.at(-1)]));
    const units = previous.units.map((u) => positions.has(u.id) ? { ...u, cell: positions.get(u.id) } : u);
    for (const r of rows) if (!units.some((u) => u.id === r.unit.id)) units.push({ ...r.unit, cell: r.from });
    const sync = () => board.sync(previous, mapViews.mode, motions, facings, performance.now(), combatMotions, deaths, void 0, false, false);
    const wait = async (ms) => {
      requestRender();
      await presentationDelay(ms);
      if (!stop()) sync();
    };
    for (const m of moves) if (!m.instant && m.path.length > 1) {
      const a = point(m.path.at(-2)), b = point(m.path.at(-1));
      facings.set(m.unit, b.x < a.x ? -1 : 1);
      combatMotions.delete(m.unit);
    }
    if (approach.some((m) => !m.instant && m.path.length > 1)) await playMovements(approach);
    if (stop()) return true;
    active = { base: previous, world: previous, fire: /* @__PURE__ */ new Map(), falls: /* @__PURE__ */ new Map() };
    const stage = (units2) => {
      active.world = { ...previous, units: units2 };
      sync();
    };
    try {
      for (const row of rows) {
        if (stop()) break;
        const { guard: d, to } = row, index = units.findIndex((u) => u.id === row.unit.id), a = units[index];
        active.focus = a;
        if (row.m.path.length === 2) playMovementSound(row.m);
        stage([...units, d]);
        const sites = board.barricades.sites.filter((s) => s.a === a.cell && s.b === to || s.b === a.cell && s.a === to);
        const duration = urban.begin(active.world, a, d, performance.now(), speed, sites);
        if (!duration) {
          active.world = { ...previous, units: units.slice() };
          await playMovements([{ ...row.m, path: row.m.path.slice(-2) }]);
          units[index] = { ...a, cell: to };
          continue;
        }
        const barrier = urban.current.barrier;
        board.barricades.open((_b = (_a = sites[0]) == null ? void 0 : _a.edge) != null ? _b : null);
        board.breach.begin(barrier, barrier.width, to * 7919 + a.cell);
        board.streetSkirmish.begin(active.world, a, d, row, performance.now(), speed, barrier, urban.current);
        await wait(duration + 16);
        if (stop() || !urban.current) break;
        const now = performance.now();
        const response = volley(d, a, now, speed);
        const approach2 = urban.current;
        const shot = approach2.rush ? null : volley(a, d, now, speed);
        const enter = () => {
          urban.clear();
          active.focus = units[index] = { ...a, cell: to };
          stage(approach2.rush ? [...units, d] : units.slice());
          return urban.occupy(approach2, units[index], performance.now());
        };
        let finish = 0, hit;
        if (approach2.rush) {
          const run = Math.hypot(approach2.lane.A.x - barrier.x, approach2.lane.A.z - barrier.z);
          const lead = Math.max(0, Math.min(240, (run - 7) * 60));
          await wait(Math.max(0, ((_c = response == null ? void 0 : response.shot) != null ? _c : 520 / speed) - lead / speed));
          if (stop() || !urban.current) break;
          const step = enter();
          if (!step) {
            active.fire.clear();
            board.streetSkirmish.finish(row);
            board.breach.clear();
            stage(units.slice());
            continue;
          }
          const rush = urban.current;
          sync();
          hit = rush.back + rush.contact;
          finish = rush.back + step;
          await wait(rush.contact);
        } else {
          await wait(Math.max((response == null ? void 0 : response.shot) || 0, (shot == null ? void 0 : shot.impact) || 0, 420 / speed));
          hit = performance.now();
        }
        if (stop() || !urban.current) break;
        const opening = board.breach.breakAt(hit, speed, approach2.rush);
        board.streetSkirmish.finish(row);
        const fall = GloryLoss.begin(active.world, d.id, a, shot == null ? void 0 : shot.profile, speed, hit);
        active.falls.set(d.id, fall);
        await wait(Math.max(0, hit + Math.max(opening, fall.duration) - performance.now()));
        if (stop()) break;
        active.fire.clear();
        active.falls.clear();
        if (approach2.rush) {
          stage(units.slice());
          const remaining = finish - performance.now();
          if (remaining > 0) await wait(remaining + 16);
        } else {
          const step = enter();
          if (step) await wait(step + 16);
        }
        urban.clear();
        board.breach.clear();
      }
    } finally {
      board.breach.clear();
      board.barricades.open(null);
      for (const row of rows) board.streetSkirmish.finish(row);
      urban.clear();
      active = void 0;
    }
    return true;
  }
  return { find, play, frame: (st) => (active == null ? void 0 : active.base) === st ? active : void 0 };
})();
