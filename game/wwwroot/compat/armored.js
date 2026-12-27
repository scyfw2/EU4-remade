"use strict";
window.GloryArmor = (() => {
  const B = Ew4Battlefield, tau = 2 * Math.PI;
  const isCar = (u) => {
    var _a;
    return (_a = u == null ? void 0 : u.profile) == null ? void 0 : _a.includes(".armored_car.");
  };
  const steel = 5464946, blue = 4346467, pale = 8556698, slate = 3555918, iron = 2896186, dark = 1579552, tyre = 2368554, silver = 11778743, brass = 11567686, leather = 7225640;
  const clamp = (t) => Math.min(1, Math.max(0, t));
  function ease(t) {
    t = clamp(t);
    return t * t * (3 - 2 * t);
  }
  const delta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  const countries = ["gbr", "spa", "others", "pru", "usa", "fra", "rus", "aus", "tur"];
  function wheels(T, root, body) {
    const { beam, axle, rim, finish } = GloryMitrailleuse.metalwork(T, root);
    rim(12.9, 16.35, 2.64, tyre);
    rim(13.8, 15.7, 2.91, iron);
    rim(16.23, 16.62, 1.33, dark);
    rim(11.9, 13.22, 2.71, pale);
    rim(12.65, 13.38, 2.82, slate);
    for (let i = 0; i < 12; i++) {
      const th = tau * i / 12, c = Math.cos(th), s = Math.sin(th);
      beam([2 * c, 2 * s, i % 2 - 0.5], [12.3 * c, 12.3 * s, 0], 1.11, 1.18, i % 2 ? steel : pale);
      axle(2.64, 2.94, 0.32, silver, 12.28 * c, 12.28 * s, 5);
    }
    axle(-3, 3.05, 3.94, iron, 0, 0);
    axle(2.96, 3.48, 3.38, pale, 0, 0);
    axle(3.36, 4.13, 2.2, slate, 0, 0, 8);
    axle(4.12, 4.42, 1.17, brass, 0, 0, 6);
    const spare = finish("spare-wheel");
    body.add(spare);
    spare.position.set(1, 32, 24.1);
    const rolling = [];
    for (const x of [-45, 45]) for (const sign of [-1, 1]) {
      const swivel = new T.Group(), wheel = spare.clone();
      wheel.name = "road-wheel";
      wheel.position.set(0, 0, 0);
      if (sign < 0) wheel.rotation.y = Math.PI;
      swivel.position.set(x, 16.62, 24.3 * sign);
      swivel.add(wheel);
      root.add(swivel);
      rolling.push({ wheel, swivel, x, sign });
    }
    return rolling;
  }
  function chassis(T, body) {
    const { box, beam, axle, horizontal, spindle, finish } = GloryMitrailleuse.metalwork(T, body);
    box(-2, 16, 0, 118, 6, 26, iron);
    box(-19, 22, 0, 87, 7, 39, slate);
    box(-18, 35, 0, 87, 22, 40, blue);
    const panel = new T.Shape();
    panel.moveTo(-62, 45);
    panel.lineTo(25, 45);
    panel.lineTo(12, 62);
    panel.lineTo(-55, 62);
    panel.closePath();
    const cab = new T.Mesh(
      new T.ExtrudeGeometry(panel, { depth: 39.6, bevelEnabled: false }),
      new T.MeshLambertMaterial({ color: steel })
    );
    cab.position.z = -19.8;
    body.add(cab);
    box(-21.5, 62.2, 0, 68.6, 2.1, 40, pale);
    beam([25, 46, 0], [12, 62, 0], 2.6, 40, blue);
    beam([-62, 44, 0], [-55, 62, 0], 2.7, 40, steel);
    box(-62, 34, 0, 2, 21, 39, blue);
    box(41, 31, 0, 38, 23, 26, blue);
    beam([22, 45, 0], [60.6, 42, 0], 2.4, 27.3, steel);
    beam([22, 46.4, 0], [61, 43.4, 0], 0.94, 1.08, pale);
    box(60.7, 30, 0, 2.45, 26, 26.5, pale);
    box(62, 30, 0, 1.2, 22.7, 23.4, iron);
    for (let z = -10; z <= 10; z += 2) box(62.9, 29.8, z, 0.78, 21, 0.78, steel);
    box(63.45, 29.8, 0, 0.55, 21, 1, silver);
    box(63.37, 40.1, 0, 0.83, 1.5, 22.81, pale);
    spindle([56, 43, 0], [56, 45.3, 0], 1.51, brass);
    box(65.3, 13.7, 0, 2, 3.1, 55, slate);
    box(65.83, 14.96, 0, 1.65, 0.69, 55, pale);
    for (const x of [-45, 45]) {
      axle(-24, 24, 2.02, iron, x, 16.55);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const k = 10 - i * 2;
          for (const f of [-1, 1]) beam([x, 14 + i, s * 15], [x + f * k, 17 + i, s * 15], 0.91, 2.1, i === 0 ? steel : iron);
        }
        const lip = [[-20, 22], [-15, 33], [-9, 36.8], [9, 36.8], [15, 33], [20, 22]];
        for (let i = 1; i < lip.length; i++) {
          const [a, b] = lip[i - 1], [c, d] = lip[i];
          beam([x + a, b, 22 * s], [x + c, d, 22 * s], 1.46, 14, blue);
          beam([x + a, b, 29 * s], [x + c, d, 29 * s], 1.88, 0.9, pale);
        }
      }
    }
    for (const s of [-1, 1]) {
      box(-0.3, 12.7, 24 * s, 50, 1.9, 10, slate);
      for (let j = 0; j < 3; j++) box(0, 13.65, s * (22 + j * 2.4), 48, 0.4, 0.4, pale);
      beam([54, 14, s * 13], [65, 14, s * 13], 1.9, 3, iron);
      box(54, 36, 16 * s, 2, 2, 10, iron);
      horizontal(54, 58, 3.78, slate, 37.5, 18.3 * s, 12, 4.2);
      horizontal(58, 59.15, 4.3, brass, 37.5, 18.3 * s);
      horizontal(59.15, 59.93, 3.48, 16770476, 37.5, 18.3 * s, 14, 2.95);
      box(41, 38, 13.4 * s, 24, 9, 0.82, slate);
      for (let j = 0; j < 8; j++) beam([31 + 3 * j, 34, 13.8 * s], [30 + 3 * j, 41.5, 13.8 * s], 1.23, 1.17, pale);
      for (const x of [27.6, 55.7]) box(x, 33, 13.4 * s, 1.65, 18, 1.05, iron);
      box(-19, 40, 20.25 * s, 26, 29, 1, iron);
      box(-19, 40, 20.95 * s, 24.6, 27.8, 1, steel);
      box(-24, 49, 21.62 * s, 9, 1, 1.17, iron);
      for (const y of [32, 46]) box(-31, y, 21.61 * s, 3.91, 2, 1.2, pale);
      box(8.5, 51, 20.36 * s, 18, 5.38, 1, iron);
      box(8.5, 51, 20.85 * s, 15, 2.54, 1, dark);
      box(8.5, 54, 21.32 * s, 19.38, 1.19, 3.2, pale);
      beam([21.59, 51, 9 * s], [17.55, 56.2, 9 * s], 2.91, 14, dark);
      beam([18, 56, 9 * s], [21, 58, 9 * s], 1.58, 15.6, pale);
      for (const x of [-58, -35, 19]) box(x, 38, 20.39 * s, 1.32, 28, 0.94, slate);
      box(-20, 56.4, 20.22 * s, 72, 1.42, 0.9, slate);
      for (let j = 0; j < 14; j++)
        axle(20.4 * s, 21.19 * s, 0.54, silver, -56 + j * 5.25, 56.4, 6);
      for (const x of [-58, -35, 19]) for (let j = 0; j < 6; j++)
        axle(20.5 * s, 21.18 * s, 0.53, pale, x, 27 + j * 4.7, 6);
      box(-63.4, 34, 9 * s, 1.72, 18, 15.4, slate);
      box(-64.32, 35, 9 * s, 1.11, 15.81, 14, blue);
      horizontal(-65.5, -63.2, 1.77, 9908e3, 23, 16 * s);
    }
    for (const x of [-7, 9]) {
      box(x, 32, 27.15, 1.81, 30.6, 1.12, leather);
      for (const y of [17, 47]) box(x, y, 23.87, 1.81, 1.05, 7.55, leather);
      box(x, 27, 27.8, 2.01, 2.51, 0.7, brass);
    }
    box(-1, 23, -23, 31, 13, 6, slate);
    box(-1, 30, -23, 32, 1.68, 7, pale);
    for (const x of [-10, 8]) box(x, 24, -26.11, 2, 15, 1.12, leather);
    box(-52, 65.15, 0, 12, 4, 30, 7828573);
    for (const z of [-11, 11]) box(-52, 65.53, z, 12.5, 4.51, 2.3, leather);
    finish("riveted-hull");
  }
  function crew(T, turret, variant) {
    const team = GloryFoot.build(T, 5, variant, 1, false);
    const p = team.actors[0].parts;
    team.place(p.coat, [0, 0, 0]);
    team.place(p.head, [0, 21.7, 0]);
    for (const s of [-1, 1]) {
      const elbow = [4, 9, s * 9], grip = [14, 14.8, s * 3.6];
      team.align(p["sleeve" + s], elbow, [0, 18, s * 6.97], 11.55);
      team.align(p["cuff" + s], grip, elbow, 10);
      team.place(p["hand" + s], grip);
    }
    team.commit();
    team.mesh.name = "machine-gunner";
    team.mesh.position.set(-5.6, 7.9, 0);
    team.mesh.scale.setScalar(0.72);
    turret.add(team.mesh);
    return team.mesh;
  }
  function cupola(T, body, variant) {
    const turret = new T.Group();
    body.add(turret);
    turret.position.set(-16, 63.4, 0);
    const { box, beam, horizontal, spindle, finish } = GloryMitrailleuse.metalwork(T, turret);
    const plate = (bottom, top, r, c) => spindle([0, bottom, 0], [0, top, 0], r, c, 24);
    plate(0, 2.3, 21.8, iron);
    plate(2.3, 3.45, 21.55, pale);
    plate(3.45, 13.7, 20, blue);
    plate(13.7, 14.73, 20.5, pale);
    plate(14.75, 14.94, 18, iron);
    plate(14.95, 15, 13.5, dark);
    for (let i = 0; i < 20; i++) {
      const c = Math.cos(i * tau / 20), s = Math.sin(i * tau / 20);
      for (const y of [5.14, 12.22]) spindle([19.6 * c, y, 19.6 * s], [20.67 * c, y, 20.67 * s], 0.5, pale, 6);
    }
    for (const s of [-1, 1]) {
      box(15, 19.51, s * 9, 1.9, 11, 12, steel);
      box(15, 25.1, s * 9, 2.28, 1.1, 12.5, pale);
      box(16.01, 19.51, s * 7, 0.58, 7, 1.1, slate);
      box(4.55, 18.25, s * 2.74, 1.46, 5.6, 1.46, leather);
      for (const z of [5, 13]) horizontal(15.8, 16.67, 0.62, silver, 23, z * s, 6);
    }
    beam([-16, 13, 0], [-18.5, 24, 0], 2, 20, blue);
    box(-18.5, 24, 0, 2.22, 1.17, 20.6, pale);
    box(11, 18.49, 0, 11.96, 4.74, 5.2, iron);
    box(9, 20.88, 0, 8.33, 0.8, 4.5, pale);
    box(9, 17.5, 6.2, 6, 5.5, 6.29, 7695686);
    for (let i = 0; i < 7; i++) horizontal(8.2, 11.46, 0.36, brass, 20.48 + Math.sin(i * 0.44), 2.5 + i, 6);
    finish("armored-cupola");
    const man = crew(T, turret, variant);
    horizontal(16, 45, 2, slate, 0, 0, 16);
    horizontal(17, 43, 2.21, steel, 0, 0, 16);
    for (const x of [17.5, 19.1, 39, 41, 43]) horizontal(x, x + 0.9, 2.39, iron, 0, 0, 16);
    horizontal(44, 48.3, 1.1, iron, 0);
    horizontal(47, 49.5, 1.77, pale, 0);
    horizontal(49.5, 49.75, 1.28, dark, 0);
    box(42, 2.8, 0, 0.75, 2.18, 0.7, iron);
    const gun = finish("water-jacket");
    gun.position.y = 19.3;
    const muzzle = new T.Object3D();
    muzzle.position.x = 49.8;
    gun.add(muzzle);
    const flash = new T.Mesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial({ color: 16768643 }));
    flash.visible = false;
    muzzle.add(flash);
    return { turret, man, gun, muzzle, flash };
  }
  function build(T, variant) {
    const car = new T.Group(), body = new T.Group();
    car.name = "armored-car";
    car.add(body);
    chassis(T, body);
    car.userData = { body, wheels: wheels(T, car, body), ...cupola(T, body, variant) };
    return car;
  }
  function drive(car, distance, yaw, steering, pace, phase) {
    const { wheels: wheels2, body } = car.userData;
    for (const { wheel, swivel, x, sign } of wheels2) {
      if (x > 0) swivel.rotation.y = steering * 0.31;
      wheel.rotation.z -= sign * (distance + yaw * swivel.position.z) / 16.62;
    }
    body.position.y = pace * 0.66 * Math.sin(phase);
    body.rotation.x = pace * 0.014 * Math.sin(phase * 0.65) - steering * 0.025;
    body.rotation.z = pace * 0.011 * Math.sin(phase * 1.27);
  }
  function aim(car, yaw, pitch, elapsed) {
    const { turret, gun, man, flash } = car.userData;
    turret.rotation.y = yaw;
    const cycle = elapsed >= 0 && elapsed < 0.8 ? elapsed * 10 % 1 : 1;
    const kick = Math.sin(Math.PI * Math.sqrt(cycle)) * (1 - cycle);
    gun.position.x = -1.28 * kick;
    gun.rotation.z = pitch + 0.011 * kick;
    man.position.x = -5.6 - 0.56 * kick;
    flash.visible = cycle < 0.46;
    if (flash.visible) {
      const k = Math.sin((cycle + 0.048) * Math.PI / 0.526);
      flash.scale.set(7 * k, 2.7 * k, 2.7 * k);
      flash.position.x = 6 * k;
    }
  }
  function wreck(car, death, t, yaw = 0, pinned = false) {
    var _a, _b, _c, _d, _e;
    const d = car.userData, { body, turret, man, gun, flash, wheels: wheels2 } = d;
    const { kind, seed = 0 } = death;
    const shell = kind === "shell", fire = kind === "fire", blade = kind === "blade", spent = kind === "attrition";
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const dx = c * ((_a = death.dx) != null ? _a : -1) - s * ((_b = death.dz) != null ? _b : 0), dz = s * ((_c = death.dx) != null ? _c : -1) + c * ((_d = death.dz) != null ? _d : 0);
    const { base, azimuth, pitch, roll, spin, seat } = (_e = d.wreck) != null ? _e : d.wreck = {
      base: car.position.clone(),
      azimuth: turret.rotation.y,
      pitch: gun.rotation.z,
      roll: wheels2.map((w) => w.wheel.rotation.z),
      spin: man.rotation.z,
      seat: pinned ? man.position.y : 7.9
    };
    const sign = Math.sign(base.z) || Math.sign(dz) || 1;
    const wait = (base.z > 0 ? 0.089 : 6e-3) + 0.024 * seed;
    const p = clamp((t - wait) / (1 - wait));
    const shock = ease(p / 0.082) * (1 - ease((p - 0.082) / 0.23));
    const force = shell ? 1 : blade ? 0.64 : fire ? 0.41 : spent ? 0 : 0.29;
    const failing = ease((p - (fire ? 0.17 : 0)) / 0.59);
    const slide = 1 - (1 - clamp(p / 0.52)) ** 2;
    const settling = Math.sin(failing * Math.PI);
    const stagger = blade ? 14 : fire ? 5 : spent ? 0 : shell ? dx * 14 : 6;
    const arc = pinned ? 0 : stagger * slide + force * dx * shock * 4;
    const turn = pinned ? 0 : sign * force * slide * (blade ? 0.41 : 0.19);
    const side = pinned ? 0 : sign * (slide * force * 9 + failing * 3.4);
    car.position.x = base.x + arc * car.scale.x;
    car.position.z = base.z + side * car.scale.z;
    car.rotation.y = -turn;
    flash.visible = false;
    const collapse = shell ? failing : fire ? failing * 0.62 : blade ? failing * 0.36 : 0;
    body.rotation.z = -0.092 * collapse - 0.035 * shock * force;
    body.rotation.x = sign * (0.115 * collapse + 0.085 * force * shock - 0.035 * force * settling);
    body.position.y = -4.6 * collapse + force * 3.6 * shock;
    const dip = ease((p - 0.055) / 0.339);
    man.rotation.z = spin - 0.64 * dip + 0.131 * shock;
    man.position.y = seat + shock * 2.3 - (15.1 + seat) * dip;
    man.position.x = -5.6 - 6.1 * dip;
    gun.rotation.z = pitch + (-0.194 - pitch) * dip + 0.029 * shock;
    gun.position.x = -1.54 * shock;
    turret.rotation.y = azimuth + (blade ? -0.92 : 0.69) * sign * force * ease(p / 0.72);
    turret.rotation.x = sign * collapse * 0.082;
    turret.position.y = 63.4 + shell * 7.9 * ease(p / 0.12) * (1 - ease((p - 0.12) / 0.185)) - collapse * 1.72;
    turret.position.z = sign * collapse * 5.3;
    for (const [i, { wheel, swivel, x, sign: side2 }] of wheels2.entries()) {
      const wobble = x > 0 ? -sign * force * (0.45 * slide + 0.22 * shock) : 0;
      swivel.rotation.y = wobble;
      wheel.rotation.z = roll[i] - side2 * (arc - turn * swivel.position.z) / 16.62;
      if (x > 0 && sign === side2) {
        if (shell) {
          const u = ease((p - 0.046) / 0.69), tip = ease((u - 0.35) / 0.65);
          const theta = tip * Math.PI * 0.5;
          swivel.rotation.x = sign * theta;
          swivel.position.x = x + 21 * u;
          swivel.position.z = side2 * (24.3 + 35 * u);
          swivel.position.y = 16.62 * Math.cos(theta) + 4 * Math.sin(theta) + 13 * Math.sin(u * Math.PI) + 2.8 * Math.sin(tip * Math.PI);
          wheel.rotation.z = roll[i] - side2 * (arc + 30 * u) / 16.62;
        } else if (fire || blade) {
          swivel.rotation.x = sign * 0.67 * collapse;
          swivel.position.z = side2 * (24.3 + 8 * collapse);
          swivel.position.y = 16.62 - 3 * collapse;
        }
      }
    }
    const scar = ease((p - 0.09) / 0.57) * (fire ? 0.83 : shell ? 0.64 : spent ? 0 : 0.18);
    const fade = ease((p - 0.817) / 0.183);
    car.traverse((m) => {
      if (!m.isMesh || m === flash) return;
      const mat = m.material;
      mat.color.setScalar(1 - scar);
      if (mat.transparent !== fade > 0) {
        mat.transparent = fade > 0;
        mat.needsUpdate = true;
      }
      mat.opacity = 1 - fade;
      m.castShadow = fade < 0.69;
    });
    car.visible = t < 1;
  }
  function formation(T, u) {
    const g = new T.Group(), pair = u.profile.endsWith(".1");
    const variant = Math.max(0, countries.indexOf(u.profile.split(".")[2]));
    g.name = "armored_car";
    g.userData = { profile: u.profile };
    for (const [x, z] of pair ? [[4, -10.1], [-4, 10.1]] : [[0, 0]]) {
      const car = build(T, variant);
      car.scale.setScalar(pair ? 0.269 : 0.328);
      car.userData.offset = x;
      car.position.set(x, 0, z);
      g.add(car);
    }
    return g;
  }
  function create(T, scene, height, discard, berth) {
    const models = /* @__PURE__ */ new Map();
    let moving = false;
    function sync(st, motions, facings, time, combat, deaths, slots, training) {
      var _a, _b, _c, _d, _e, _f, _g, _h;
      const present = /* @__PURE__ */ new Set();
      let dirty = false;
      moving = false;
      for (const u of st.units) {
        if (!isCar(u) || u.constructionTurns) continue;
        const motion = motions.get(u.id), p = motion ? B.pose(motion, st.width, time) : B.point(u.cell, st.width);
        const cell = (_a = p.cell) != null ? _a : u.cell;
        if ((_b = st.cells[cell]) == null ? void 0 : _b.sea) continue;
        const profile = visualProfile(u, st), lib = libraries.get(profile.library);
        if (!lib) battlefield.requestLibrary(profile.library);
        present.add(u.id);
        const death = deaths == null ? void 0 : deaths.get(u.id);
        let g = models.get(u.id);
        if (g && (g.userData.profile !== u.profile || g.userData.lost && !death)) {
          discard(g);
          g = null;
        }
        if (!g) {
          g = formation(T, u);
          scene.add(g);
          models.set(u.id, g);
          g.rotation.y = ((_c = facings.get(u.id)) != null ? _c : u.facing === 0 ? -1 : 1) < 0 ? Math.PI : 0;
        }
        const d = g.userData;
        const pos = { x: p.x, z: p.y, scale: 1 };
        const court = berth(st, p, motion, slots, pos, "armor", u);
        const floor = court ? (x2, z2) => height(x2, z2) * (1 - court.blend) + court.y * court.blend : height;
        if (!death || pos.pinned) d.pinned = !!pos.pinned && !motion;
        const pinned = d.pinned && !motion && d.placed;
        const x = pinned ? g.position.x : pos.x, z = pinned ? g.position.z : pos.z;
        const scale = pinned ? g.scale.x : pos.scale, y = pinned ? g.position.y : floor(x, z);
        const facing = ((_d = facings.get(u.id)) != null ? _d : u.facing === 0 ? -1 : 1) < 0 ? Math.PI : 0;
        const rest = (_e = court == null ? void 0 : court.yaw) != null ? _e : court ? facing + delta(facing, court.angle - Math.PI / 2) * court.blend : facing;
        const fall = death ? clamp((time - death.started) / death.duration) : 0;
        if (death && d.placed) {
          d.lost = true;
          for (const car of g.children) wreck(car, death, fall, g.rotation.y, pinned);
          moving = moving || fall < 1;
          dirty = true;
          continue;
        }
        const fire = combat == null ? void 0 : combat.get(u.id);
        const selected = !pinned && ((_f = battlefield.motionSelection) == null ? void 0 : _f.id) === u.id && !((court == null ? void 0 : court.blend) > 0.02);
        if (!motion && !fire && lib && battlefield.unitMotions.has(u.id))
          battlefield.motionPose(u, profile, lib, (_g = facings.get(u.id)) != null ? _g : 1, time, false);
        const cover = motion || fire || death ? 0 : pos.cover || 0;
        const drill = pinned || motion || fire || death || cover || (court == null ? void 0 : court.walk) ? null : training == null ? void 0 : training.pose(u.id);
        const active = !!(motion || fire || death || cover || drill != null);
        const desired = selected ? 0.26 : 0;
        if (d.placed && !active && !d.active && (!court || g.rotation.y === rest) && d.rest === desired && g.position.x === x && g.position.z === z && g.position.y === y && g.scale.x === scale) continue;
        const dt = Math.max(0, Math.min(90, time - ((_h = d.last) != null ? _h : time)));
        let yaw = g.rotation.y, pace = 0, steer = 0, travel = 0, turn = 0;
        if ((motion == null ? void 0 : motion.path.length) > 1) {
          if (d.motion !== motion) d.startYaw = yaw;
          yaw = GloryBatteries.course(motion, st.width, time, d.startYaw);
          if (court && cell === motion.path.at(-1)) yaw += delta(yaw, rest) * court.blend;
          const t = (time - motion.started) / motion.stepMs, n = motion.path.length - 1;
          pace = ease((t - 0.06) / 0.24) * ease((n - t) / 0.2);
          turn = delta(g.rotation.y, yaw);
          steer = Math.tanh(turn * 87 / Math.max(1, dt));
          if (d.placed) travel = Math.hypot(x - g.position.x, z - g.position.z) / scale;
        }
        if (court && !motion && !pinned) {
          yaw = rest;
          pace = court.walk || 0;
          if (d.placed) {
            travel = Math.hypot(x - g.position.x, z - g.position.z) / scale;
            turn = delta(g.rotation.y, yaw);
          }
        }
        d.motion = motion;
        d.active = active;
        d.placed = true;
        d.last = time;
        g.position.set(x, y, z);
        g.rotation.y = yaw;
        g.scale.setScalar(scale);
        const c = Math.cos(yaw), s = Math.sin(yaw);
        d.rest = desired;
        for (const car of g.children) {
          const part = car.userData, k = car.scale.x * scale;
          if (!pinned) car.position.x = part.offset * (1 - 0.75 * ((court == null ? void 0 : court.frontage) || 0));
          const cx = x + scale * (c * car.position.x + s * car.position.z);
          const cz = z + scale * (c * car.position.z - s * car.position.x);
          if (!pinned) {
            const ground = (a, b) => floor(cx + k * (a * c + b * s), cz + k * (b * c - a * s));
            const fore = ground(45, 0), aft = ground(-45, 0);
            car.position.y = ((fore + aft) / 2 - y) / scale;
            car.rotation.set(Math.atan2(ground(0, -24) - ground(0, 24), 48 * k), 0, Math.atan2(fore - aft, 90 * k), "ZXY");
            const arc = (travel + turn * car.position.z) / car.scale.x;
            drive(car, arc, turn, steer, pace, -part.wheels[1].wheel.rotation.z * 3);
          }
          let azimuth = part.turret.rotation.y, pitch = part.gun.rotation.z, elapsed = -1, lean = 0;
          if (fire == null ? void 0 : fire.aim) {
            if (d.fire !== fire) {
              part.base = azimuth;
              part.startPitch = pitch;
            }
            const t = time - fire.started;
            const lock = ease(t / Math.max(1, fire.shot));
            elapsed = (t - fire.shot) * fire.speed * 1e-3;
            const dx = fire.aim.x - cx + 16 * k * c, dz = fire.aim.y - cz - 16 * k * s;
            const target = -Math.atan2(dz, dx) - yaw;
            azimuth = part.base + delta(part.base, target) * lock;
            const drop = height(fire.aim.x, fire.aim.y) + 7 - (y + scale * car.position.y + k * 82.7);
            const angle = Math.max(-0.19, Math.min(0.11, Math.atan2(drop, Math.hypot(dx, dz))));
            pitch = part.startPitch + (angle - part.startPitch) * lock;
          } else if (drill != null) {
            const t = drill * 3.6 - (car.position.z > 0 ? 0.15 : 0);
            const sector = car.position.z > 0 ? -1 : 1;
            const acquire = ease(t / 0.82), sweep = ease((t - 1.12) / 1.17), home = ease((t - 2.66) / 0.74);
            const outer = sector * 1.37, inner = -sector * (g.children.length > 1 ? 0.56 : 1.06);
            const angle = desired + (outer - desired) * acquire + (inner - outer) * sweep;
            azimuth = angle + (desired - angle) * home;
            pitch = 0.105 * ease((t - 0.29) / 0.48) - 0.254 * ease((t - 1.54) / 0.61) + 0.149 * home;
            lean = ease((t - 0.36) / 0.43) - ease((t - 0.98) / 0.38) + ease((t - 1.88) / 0.39) - ease((t - 2.55) / 0.42);
          } else {
            const gap = delta(azimuth, desired);
            azimuth += Math.sign(gap) * Math.min(Math.abs(gap), dt * 6e-3);
            pitch -= Math.sign(pitch) * Math.min(Math.abs(pitch), dt * 74e-5);
            if (Math.abs(gap) > 1e-3 || Math.abs(pitch) > 1e-3) d.rest = null;
          }
          aim(car, azimuth, pitch, elapsed);
          part.man.position.y = 7.9 - 16 * cover - 1.8 * lean;
          part.man.rotation.z = -0.46 * cover - 0.13 * lean;
        }
        d.fire = fire;
        if (death) {
          d.lost = true;
          for (const car of g.children) wreck(car, death, fall, g.rotation.y);
        }
        moving = moving || (death ? fall < 1 : active || d.rest == null);
        dirty = true;
      }
      for (const [id, g] of models) if (!present.has(id)) {
        discard(g);
        models.delete(id);
        dirty = true;
      }
      return dirty;
    }
    return { models, sync, get moving() {
      return moving;
    } };
  }
  return { isCar, create, build, drive, aim, wreck };
})();
