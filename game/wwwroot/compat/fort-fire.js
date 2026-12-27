"use strict";
window.GloryFortFire = /* @__PURE__ */ (() => {
  const ease = (t) => {
    t = Math.max(0, Math.min(1, t));
    return t * t * (3 - 2 * t);
  };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function create(T, scene, keeps, height, discard, rig) {
    const live = /* @__PURE__ */ new Map();
    function train(model, target) {
      model.updateMatrixWorld(true);
      const rounds = [];
      for (const gun of model.userData.sections) {
        if (gun.role !== "gun") continue;
        const pivot = new T.Vector3().fromArray(gun.trunnion).applyMatrix4(model.matrixWorld);
        const x = target.x - pivot.x, z = target.z - pivot.z, distance = Math.hypot(x, z);
        const yaw = Math.atan2(x, z), turn = wrap(yaw - model.rotation.y - gun.angle);
        const reach = gun.reach * model.scale.x;
        const overWall = model.name === "small_fortress" && Math.cos(turn) < -0.45;
        const rise = target.y - pivot.y;
        const slope = Math.max(
          overWall ? 0.65 : 0.19 + Math.min(0.15, distance * 83e-5),
          rise / Math.max(1, distance) + 0.105
        );
        const pitch = Math.atan(slope), dx = Math.sin(yaw) * Math.cos(pitch), dy = Math.sin(pitch), dz = Math.cos(yaw) * Math.cos(pitch);
        rounds.push({
          gun,
          turn,
          elevation: pitch - gun.pitch,
          x: pivot.x + reach * dx,
          y: pivot.y + reach * dy,
          z: pivot.z + reach * dz,
          dx,
          dy,
          dz,
          endX: target.x,
          endY: target.y,
          endZ: target.z,
          peak: (distance * slope - rise) / 4
        });
      }
      rounds.sort((a, b) => Math.abs(a.turn) - Math.abs(b.turn));
      rounds.length = rounds[1] && Math.abs(rounds[1].turn) < 1.23 ? 2 : 1;
      return rounds;
    }
    function prepare(plans) {
      var _a, _b, _c, _d;
      let windup = 0;
      for (const p of plans) {
        const model = keeps.get(p.id);
        if (!model || p.unit.constructionTurns || !p.aim || !((_a = model.userData.sections) == null ? void 0 : _a.some((s) => s.role === "gun"))) continue;
        const enemy = (_b = plans.find((q) => q.id === p.target.id)) == null ? void 0 : _b.volley;
        const x = (_c = enemy == null ? void 0 : enemy.tx) != null ? _c : p.aim.x, z = (_d = enemy == null ? void 0 : enemy.tz) != null ? _d : p.aim.y;
        const y = p.target.category === "naval" ? 5.5 : height(x, z) + (p.target.category === "fort" ? 8 : 4.1);
        const target = { x, y, z }, rounds = train(model, target);
        const turn = Math.max(...rounds.map((p2) => Math.abs(p2.turn)));
        windup = Math.max(windup, 418 + turn * 242);
        p.fortFire = { target, targetId: p.target.id };
      }
      return windup;
    }
    function start(model, fire, enemy) {
      const { target } = fire.fortFire;
      const impact = (fire.impact - fire.shot) * fire.speed * 1e-3;
      let aim = target;
      if ((enemy == null ? void 0 : enemy.charge) && !enemy.charge.raid) {
        const dx = target.x - model.position.x, dz = target.z - model.position.z;
        const k = Math.min(1, 29 / Math.max(1, Math.hypot(dx, dz)));
        aim = { x: model.position.x + k * dx, y: target.y, z: model.position.z + k * dz };
      }
      const rounds = train(model, aim), mounts = rig(T, model);
      for (const [i, p] of rounds.entries()) {
        p.at = i * Math.min(0.117, impact * 0.34);
        p.flight = Math.max(1e-3, impact - p.at);
        p.seed = i ? 0.19 : 0.63;
      }
      const scale = (rounds[0].gun.heavy ? 1.81 : 1.08) * model.scale.x;
      const fx = GloryBroadside.effects(T, scene, { fit: "fort", rounds, scale }, impact);
      return { model, fire, rounds, mounts, fx };
    }
    function seek(clip, t) {
      const { rounds, mounts, fx, fire } = clip;
      const prep = Math.max(0.01, fire.shot * fire.speed * 1e-3);
      for (const { gun, turn, elevation, at } of rounds) {
        const age = t - at;
        const settle = 1 - ease((age - 0.37) / 0.6);
        const yaw = turn * ease((t + prep) / (0.85 * prep)) * settle;
        const up = ease((t + prep * 0.91) / (0.82 * prep)) * settle;
        const recoil = ease(age / 0.067) * (1 - ease((age - 0.145) / 0.44));
        mounts.aim(gun, yaw, elevation * up + 0.061 * recoil, (gun.heavy ? -1.58 : -2.23) * recoil);
      }
      fx.draw(t);
      clip.time = t;
    }
    function remove(id, clip) {
      clip.mounts.reset();
      clip.fx.dispose();
      discard(clip.fx.group);
      live.delete(id);
    }
    function clear() {
      for (const [id, clip] of live) remove(id, clip);
    }
    function sync(time, combat, deaths, motions, training, sites, skip) {
      let changed = false;
      const blocked = (id) => skip || (deaths == null ? void 0 : deaths.has(id)) || motions.has(id) || training.has(id) || sites.has(id);
      for (const [id, c] of live) {
        if (c.fire === (combat == null ? void 0 : combat.get(id)) && c.model === keeps.get(id) && !blocked(id)) continue;
        remove(id, c);
        changed = true;
      }
      if (skip) return changed;
      for (const [id, fire] of combat || []) {
        const model = keeps.get(id);
        if (!fire.fortFire || !model || blocked(id)) continue;
        const t = (time - fire.started - fire.shot) * fire.speed * 1e-3;
        let clip = live.get(id);
        if (t >= 1.16) {
          if (clip) {
            remove(id, clip);
            changed = true;
          }
          continue;
        }
        if (!clip) {
          clip = start(model, fire, combat.get(fire.fortFire.targetId));
          live.set(id, clip);
        }
        if (t !== clip.time) {
          seek(clip, t);
          changed = true;
        }
      }
      return changed;
    }
    function pose(id) {
      const c = live.get(id);
      if (c) return { kind: "fire", time: c.time, rounds: c.rounds };
    }
    return { prepare, sync, clear, pose, get moving() {
      return !!live.size;
    } };
  }
  return { create };
})();
