"use strict";
window.GloryBroadside = /* @__PURE__ */ (() => {
  const clamp = (t) => Math.min(1, Math.max(0, t));
  const ease = (t) => {
    t = clamp(t);
    return t * t * (3 - 2 * t);
  };
  const diff = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const arc = (t, start, width) => Math.sin(Math.PI * clamp((t - start) / width));
  function train(ship, dock, target, cues) {
    var _a, _b, _c, _d;
    const { guns, fit } = ship.userData.rig;
    const yaw = ship.rotation.y, mirror = Math.sign(ship.scale.z), scale = ship.scale.x;
    const x = (_b = (_a = dock == null ? void 0 : dock.berth) == null ? void 0 : _a.x) != null ? _b : ship.position.x, z = (_d = (_c = dock == null ? void 0 : dock.berth) == null ? void 0 : _c.y) != null ? _d : ship.position.z;
    const bearing = Math.atan2(target.x - x, target.z - z);
    const local = diff(bearing - yaw);
    const iron = fit === "ironclad";
    const axial = iron && Math.abs(Math.sin(local)) > 0.887;
    const side = axial ? Math.sign(Math.sin(local)) : Math.cos(local) >= 0 ? 1 : -1;
    const bank = axial ? side * Math.PI / 2 : side > 0 ? 0 : Math.PI;
    const pivot = (dock == null ? void 0 : dock.berth) ? Math.abs(Math.sin(bearing - yaw - bank)) * 11 : 0;
    const tx = x + (pivot ? Math.sin(dock.angle) * pivot : 0);
    const tz = z + (pivot ? Math.cos(dock.angle) * pivot : 0);
    const azimuth = Math.atan2(target.x - tx, target.z - tz);
    const turn = diff(azimuth - bank - yaw);
    const armament = guns.filter((g) => (axial ? g.dx : g.dz * mirror) * side > 0.7);
    armament.sort((a, b) => side * (b.x - a.x) || b.row - a.row);
    const beats = axial ? [0] : cues.length ? cues : [0, 0.2, 0.3, 0.4];
    const rounds = armament.map((gun, i) => {
      const frac = i / armament.length * beats.length, beat = Math.floor(frac);
      const seed = (0.313 + i * 0.61803399) % 1;
      const lag = i === 0 || iron ? 0 : 0.058 * (frac - beat) + 0.027 * seed + 9e-3 * gun.row;
      return { gun, at: beats[beat] + lag, seed };
    });
    const windup = 200 + Math.abs(turn) * 493 + (pivot ? 110 : 0);
    return {
      rounds,
      windup,
      tx,
      tz,
      x,
      z,
      scale,
      yaw,
      turn,
      mirror,
      axial,
      side,
      iron,
      fit,
      moored: !!(dock == null ? void 0 : dock.berth),
      target,
      azimuth,
      last: beats.at(-1)
    };
  }
  function aimPose(v, t, prep, impact) {
    const ready = ease(1 + t / prep);
    const settle = v.moored ? ease((t - impact) / (0.41 + 0.34 * Math.abs(v.turn))) : 0;
    const swing = ready * (1 - settle);
    const drift = ease(ready * 1.6) * (1 - ease((settle - 0.14) / 0.86));
    return {
      x: v.x + (v.tx - v.x) * drift,
      z: v.z + (v.tz - v.z) * drift,
      yaw: v.yaw + v.turn * swing,
      mirror: v.mirror
    };
  }
  function battery(hull, v) {
    const attr = hull.geometry.attributes.position;
    const barrels = v.rounds.map(({ gun, at }) => ({ gun, at, base: attr.array.slice(gun.start, gun.end), offset: 0 }));
    function translate(b, offset) {
      if (b.offset === offset) return;
      const { gun, base } = b;
      const x = gun.dx * offset, y = gun.dy * offset, z = gun.dz * offset;
      for (let i = gun.start, j = 0; i < gun.end; i += 3, j += 3) {
        attr.array[i] = base[j] - x;
        attr.array[i + 1] = base[j + 1] - y;
        attr.array[i + 2] = base[j + 2] - z;
      }
      b.offset = offset;
      attr.needsUpdate = true;
    }
    function kick(t, frame) {
      let roll = 0, travel = 0, weight = 0, cx = 0, cy = 0, cz = 0;
      for (const b of barrels) {
        const a = Math.max(0, t - b.at);
        const light2 = arc(a, 0, 0.175);
        cx += b.gun.x * light2;
        cy += b.gun.y * light2;
        cz += b.gun.z * light2;
        weight += light2;
        const recoil = ease(a / 0.068) * (1 - ease((a - 0.186) / 0.55));
        translate(b, recoil * (v.iron ? 1.16 : 0.61));
        roll += Math.sin(a * 10.8) * Math.exp(-3.9 * a) * (1 - ease((a - 0.87) / 0.39));
        travel += arc(a, 0, 0.67);
      }
      const count = barrels.length;
      const light = hull.material.userData.gunLight;
      if (light) {
        if (weight > 1e-3) light.set(cx / weight, cy / weight, cz / weight, Math.min(1.94, weight * (v.iron ? 1.85 : 0.67)));
        else light.w = 0;
      }
      const push = travel / count * (v.iron ? 1.19 : 1.43);
      const angle = roll / count * (v.iron ? 0.083 : 0.124);
      const bank = Math.sin(v.turn) * 0.034 * arc(t, -frame, frame);
      const sign = v.side * v.mirror;
      hull.rotation.x = bank - (v.axial ? 0 : sign * angle);
      hull.rotation.z = v.axial ? v.side * angle : 0;
      hull.position.set(v.axial ? -v.side * push : 0, -push * 0.21, v.axial ? 0 : -sign * push);
    }
    function reset() {
      for (const b of barrels) translate(b, 0);
      if (hull.material.userData.gunLight) hull.material.userData.gunLight.w = 0;
      hull.rotation.set(0, 0, 0);
      hull.position.set(0, 0, 0);
    }
    return { kick, reset };
  }
  function reflection(T, group) {
    const mat = new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      uniforms: { strength: { value: 0 }, phase: { value: 0 } },
      vertexShader: `
        varying vec2 sheet;
        void main(){
          sheet=uv*2.-1.;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec2 sheet;
        uniform float strength,phase;
        void main(){
          float y=sheet.y+.023*sin(9.*sheet.x+phase)+.019*cos(sheet.x*14.-phase);
          float band=sin(68.*y+phase*1.9)*.24+.31*cos(26.*y+sheet.x*2.-phase)+.17*cos(97.*y+12.*sheet.x);
          float gleam=(1.-smoothstep(.05,1.,length(sheet)))*max(.0,.29+band);
          gl_FragColor=vec4(1.,.54,.14,strength*gleam);
        }`
    });
    const plane = new T.Mesh(new T.PlaneGeometry(1, 1), mat);
    plane.rotation.x = -Math.PI / 2;
    plane.renderOrder = 2;
    group.add(plane);
    return (x, z, t, w, scale) => {
      plane.visible = w > 5e-3;
      if (!plane.visible) return;
      mat.uniforms.strength.value = Math.min(0.93, 0.42 * w);
      mat.uniforms.phase.value = t * 21;
      plane.position.set(x / w, 0.22, z / w);
      plane.scale.set(16 * scale, 17 * scale, 1);
    };
  }
  function effects(T, scene, v, impact) {
    const ashore = v.fit === "fort";
    const group = new T.Group();
    group.name = ashore ? "fort-salvo" : "naval-broadside";
    scene.add(group);
    const { mesh, puff } = GloryLoss.haze(T, group, Math.max(90, 16 * v.rounds.length));
    const ball = new T.InstancedMesh(
      new T.IcosahedronGeometry(1, 1),
      new T.MeshStandardMaterial({ color: 3420466, roughness: 0.57, metalness: 0.31 }),
      v.rounds.length
    );
    group.add(ball);
    ball.frustumCulled = false;
    const matrix = new T.Matrix4(), point = new T.Vector3(), axis = new T.Vector3();
    const thick = v.fit === "battleship", iron = v.iron, scale = v.scale;
    const radius = (iron ? 1.53 : thick ? 0.87 : v.fit === "privateer" ? 0.91 : 1.08) * scale;
    const active = ashore ? v.rounds : [], glint = ashore ? null : reflection(T, group);
    function ignite(hull, t) {
      hull.parent.updateMatrix();
      hull.updateMatrix();
      matrix.multiplyMatrices(hull.parent.matrix, hull.matrix);
      for (const shot of v.rounds) {
        if (shot.fired || t < shot.at) continue;
        shot.fired = true;
        const { gun, seed, at } = shot;
        point.set(gun.x, gun.y, gun.z).applyMatrix4(matrix);
        axis.set(gun.dx, gun.dy, gun.dz).transformDirection(matrix);
        const { x, y, z } = point;
        const spread = (seed - 0.5) * 13;
        const spray = v.target.sea && !v.axial && seed < 0.28;
        const off = spray ? 8 + seed * 21 : 0;
        const endX = v.target.x + spread * axis.z - off * axis.x;
        const endZ = v.target.z - spread * axis.x - off * axis.z;
        const endY = spray ? 0.28 : v.target.y + seed * 3;
        const range = Math.hypot(endX - x, endZ - z);
        const flight = Math.max(0.1, impact - at - 0.59 * Math.max(0, v.last - at));
        active.push({
          x,
          y,
          z,
          dx: axis.x,
          dy: axis.y,
          dz: axis.z,
          endX,
          endY,
          endZ,
          seed,
          at,
          flight,
          spread,
          spray,
          peak: Math.min(10, range * 0.067 + 1.2)
        });
      }
    }
    function draw(t) {
      mesh.count = ball.count = 0;
      let wx = 0, wz = 0, weight = 0;
      for (const p of active) {
        const { x, y, z, dx, dy, dz, at, seed: s, flight } = p;
        const a = t - at;
        if (a < 0) continue;
        const size = radius * (0.79 + 0.43 * s);
        const drift = 1.03 + Math.sin(13 * s);
        const age = clamp(a / (ashore ? 1.03 : 1.31));
        if (age < 1) {
          const spread = 1 - Math.pow(1 - age, 4);
          const reach = (1.14 + spread * (7.6 + s * 5)) * size;
          const loft = age * (6.4 + 7.1 * s) + 2 * spread;
          const width = (1.25 + spread * (3.4 + 2 * s) + 3.7 * age) * size;
          const alpha = (thick ? 0.285 : iron ? 0.73 : 0.55) * ease(a / 0.085) * (1 - ease((age - 0.12) / 0.88));
          puff(
            x + dx * reach + age * 5,
            y + loft,
            z + dz * reach + drift * age,
            width * 1.34,
            width,
            s * 5,
            13814976,
            alpha
          );
          puff(
            x + dx * reach * 0.62 + age * 3,
            y + 0.7 * loft,
            z + dz * reach * 0.62,
            width,
            width * 0.88,
            s * 3,
            8551281,
            alpha * 0.84
          );
          puff(
            x + dx * (reach + 1.6) + age * 5,
            y + loft * (1.12 + 0.3 * s),
            z + dz * (reach + 1.6) + drift * age,
            width * 0.91,
            width * 0.72,
            s * 2,
            16775657,
            alpha * 0.91
          );
        }
        if (a < flight) {
          const q = a / flight, h = 4 * p.peak * q * (1 - q);
          const u = x + (p.endX - x) * q, w = z + (p.endZ - z) * q;
          const py = y + (p.endY - y) * q + h;
          const k = ashore ? 0.76 * scale : iron ? 0.74 : thick ? 0.41 : 0.52;
          matrix.makeScale(k, k, k);
          matrix.setPosition(u, py, w);
          ball.setMatrixAt(ball.count++, matrix);
        } else if (p.spray) {
          const q = (a - flight) / 0.49;
          if (q < 1) {
            const jet = Math.sin(Math.PI * q), h = jet * (6 + 7 * s);
            puff(p.endX, 1, p.endZ, 3 + q * 6, 1.45 + q * 2, s, 14087414, 0.81 * jet);
            for (let j = -1; j <= 1; j++) {
              puff(
                p.endX + j * q * 5,
                0.35 + h * (j ? 0.38 : 0.67),
                p.endZ + j * q * 2,
                1.2 + 2 * q,
                1 + h * (j ? 0.35 : 0.63),
                -j * 0.43,
                15597567,
                jet * (1 - 0.43 * q)
              );
            }
          }
        }
        if (a < 0.173) {
          const w = arc(a, 0, 0.173) * (iron ? 1.9 : 1);
          wx += (x + dx * 4) * w;
          wz += (z + dz * 4) * w;
          weight += w;
        }
        const span = 0.092 + 0.052 * s;
        if (a < span) {
          const q = a / span, fire = (1 - q * q) * size;
          const length = (2.6 + (4.2 + s * 1.9) * Math.sin(q * 2.26)) * size;
          for (let i = 3; i >= 0; i--) {
            const reach = 0.45 + i / 3 * length;
            const px = x + dx * reach, py = y + dy * reach + q * (0.24 + s * i * 0.55), pz = z + dz * reach;
            const r = fire * (1.84 + 0.53 * Math.sin(i + 1.6 * s));
            puff(px, py, pz, r * 1.71, r * 1.54, s, 16738583, 0.92);
            puff(px, py, pz, r * 1.36, r * 1.21, s, 16768900, 0.92 - 0.081 * i);
            if (i < 2) puff(px, py, pz, r * 1.02, r * 0.89, s, 16776428, 0.95 - q * 0.47);
          }
        }
      }
      glint == null ? void 0 : glint(wx, wz, t, weight, scale);
      mesh.visible = mesh.count > 0;
      ball.visible = ball.count > 0;
      if (mesh.visible) {
        mesh.instanceColor.needsUpdate = mesh.instanceMatrix.needsUpdate = true;
      }
      if (ball.visible) ball.instanceMatrix.needsUpdate = true;
    }
    function dispose() {
      mesh.dispose();
      ball.dispose();
    }
    return { group, ignite, draw, dispose };
  }
  function create(T, scene, fleets, positions, height, discard) {
    const live = /* @__PURE__ */ new Map();
    function prepare(plans, state, timelines) {
      var _a, _b, _c;
      let windup = 0;
      const origins = /* @__PURE__ */ new Map();
      for (const plan of plans) {
        const { id, unit, target } = plan, ship = fleets.get(id);
        if (unit.category !== "naval" || !(ship == null ? void 0 : ship.userData.rig.guns.length)) continue;
        const p = (_a = plan.aim) != null ? _a : Ew4Battlefield.unitPoint(state, target);
        const enemy = fleets.get(target.id);
        const x = (_b = enemy == null ? void 0 : enemy.position.x) != null ? _b : p.x, z = (_c = enemy == null ? void 0 : enemy.position.z) != null ? _c : p.y;
        const point = { x, z, y: enemy ? enemy.userData.rig.deck * enemy.scale.y * 0.63 : height(x, z) + 3, sea: !!enemy };
        const beats = (timelines[plan.timeline] || []).map((e) => Number(e.at));
        const v = train(ship, positions.get(unit.cell), point, beats);
        if (!v.rounds.length) continue;
        plan.volley = v;
        origins.set(id, v);
      }
      for (const plan of plans) {
        let v = plan.volley;
        if (!v) continue;
        const enemy = origins.get(plan.target.id);
        if (enemy == null ? void 0 : enemy.moored) {
          const point = { ...v.target, x: enemy.tx, z: enemy.tz };
          const beats = (timelines[plan.timeline] || []).map((e) => Number(e.at));
          v = train(fleets.get(plan.id), positions.get(plan.unit.cell), point, beats);
          plan.volley = v;
        }
        windup = Math.max(windup, v.windup);
      }
      return windup;
    }
    function remove(id, c) {
      if (!c.released) c.battery.reset();
      c.smoke.dispose();
      discard(c.smoke.group);
      live.delete(id);
    }
    function clear() {
      for (const [id, c] of live) remove(id, c);
    }
    function sync(time, combat, deaths, motions) {
      let changed = false;
      for (const [id, c] of live) {
        if (fleets.get(id) === c.ship && (combat == null ? void 0 : combat.get(id)) === c.fire && !motions.has(id)) continue;
        remove(id, c);
        changed = true;
      }
      for (const [id, fire] of combat || []) {
        const v = fire.volley, ship = fleets.get(id);
        if (!v || !ship || motions.has(id)) continue;
        const t = (time - fire.started - fire.shot) * fire.speed * 1e-3;
        const death = deaths == null ? void 0 : deaths.get(id), hull = ship.children[0];
        const impact = (fire.impact - fire.shot) * fire.speed * 1e-3;
        let clip = live.get(id);
        if (!clip) {
          clip = { ship, fire, smoke: effects(T, scene, v, impact), battery: battery(hull, v) };
          live.set(id, clip);
        }
        const prep = Math.max(0.01, fire.shot * fire.speed * 1e-3);
        const pose = aimPose(v, death ? Math.min(t, impact) : t, prep, impact);
        ship.rotation.y = pose.yaw;
        ship.position.set(pose.x, 0.09, pose.z);
        ship.scale.z = v.scale * pose.mirror;
        if (!v.moored) ship.userData.sailed = true;
        if (!clip.released) {
          clip.battery.kick(t, prep);
          clip.smoke.ignite(hull, t);
          if (death) {
            clip.battery.reset();
            clip.released = true;
          }
        }
        clip.smoke.draw(t);
        changed = true;
      }
      return changed;
    }
    return { prepare, sync, clear, live, get moving() {
      return !!live.size;
    } };
  }
  return { create, effects };
})();
