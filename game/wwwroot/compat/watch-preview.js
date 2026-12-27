(() => {
  "use strict";
  var _a, _b;
  const T = THREE, $ = (s) => document.querySelector(s), buttons = (s) => [...document.querySelectorAll(s)];
  const cities = [
    ["fr", 2158, "巴黎", "凯旋门前的林荫大道"],
    ["gb", 1601, "伦敦", "威斯敏斯特宫与泰晤士河岸"],
    ["common", 1609, "阿姆斯特丹", "城堡吊桥与运河南岸"],
    ["pu", 1620, "柏林", "勃兰登堡门前的双排树道"],
    ["au", 2491, "维也纳", "美泉宫前庭与花园"],
    ["ru", 778, "莫斯科", "钟楼与红场"],
    ["es", 3409, "马德里", "阿尔卡拉门与喷泉广场"],
    ["it", 3434, "罗马", "斗兽场西侧与古柱廊"],
    ["tk", 3457, "伊斯坦布尔", "蓝色清真寺外的城门"],
    ["eg", 934, "开罗", "清真寺前的市集街巷"],
    ["us", 2231, "华盛顿", "白宫草坪与喷泉"],
    ["ca", 621, "渥太华", "国会山南庭与河畔"]
  ].map(([nation, seed, name, detail]) => ({ kind: "capital", id: nation, nation, seed, name, detail, tier: 7 }));
  for (const { id, seed, zh, detail } of GloryAsia.list)
    cities.push({ kind: "capital", id, nation: id, seed, name: zh, detail, tier: 7 });
  const categories = {
    capital: { label: "名城", max: 7, edge: "城前", way: "街口" },
    city: { label: "城镇", max: 6, edge: "镇外", way: "市集路口" },
    industry: { label: "工厂", max: 4, edge: "厂门外", way: "装卸场" },
    stable: { label: "马场", max: 3, edge: "围场外", way: "场门" }
  };
  for (const [kind, raw, seed, name, tier, nation, detail, region] of [
    ["city", "NANCY", 2319, "南锡", 4, "fr", "钟楼与市集广场"],
    ["city", "STRASBOURG", 2401, "斯特拉斯堡", 4, "pu", "莱茵河畔的木构街屋"],
    ["city", "BRUSSELS", 1845, "布鲁塞尔", 5, "gb", "山墙街屋与商业街"],
    ["city", "MILAN", 2798, "米兰", 4, "au", "陶瓦屋顶与南欧街市"],
    ["city", "SOUTHAPTON", 1757, "南安普敦", 5, "gb", "砖砌街屋与钟楼"],
    ["city", "CLERMONT", 2629, "克莱蒙", 6, "fr", "密集街区与市政厅"],
    ["city", "SOFIA", 3136, "索非亚", 4, "tk", "市集与穹顶大厅", "ottoman"],
    ["city", "PLOVDIV", 3297, "普罗夫迪夫", 3, "tk", "拱廊广场与尖塔", "ottoman"],
    ["city", "USKUP", 3450, "斯科普里", 2, "tk", "奥斯曼街屋与市集", "ottoman"],
    ["city", "HERAKLION", 4482, "伊拉克利翁", 2, "tk", "克里特岛的奥斯曼城镇", "ottoman"],
    ["city", "ESKISEHIR", 3777, "埃斯基谢希尔", 3, "tk", "安纳托利亚的拱廊和市集", "ottoman"],
    ["city", "ANKARA", 3469, "安卡拉", 5, "tk", "穹顶大厅与尖顶高塔", "ottoman"],
    ["city", "ALGIERS", 4290, "阿尔及尔", 4, "tk", "北非的方塔、棕榈与市集", "maghreb"],
    ["city", "TUNISIA", 4300, "突尼斯", 2, "tk", "赭色平顶街屋与条纹布棚", "maghreb"],
    ["industry", "NANTES", 2390, "南特", 4, "fr", "砖砌主厂房与装卸场"],
    ["industry", "METZ", 2083, "梅斯", 4, "gb", "炉房烟道与货场"],
    ["industry", "LIVERPOOL", 1203, "利物浦", 3, "gb", "吊运工场与仓库"],
    ["industry", "BARCELONA", 3339, "巴塞罗那", 2, "es", "主厂房与两翼工棚"],
    ["stable", "LYON", 2713, "里昂", 3, "fr", "马厩、饮水槽与训练场"],
    ["stable", "WIESBADEN", 1928, "威斯巴登", 2, "pu", "门楼与双侧围栏"],
    ["stable", "LETTERKENNY", 1038, "莱特肯尼", 1, "gb", "牧马围场与草垛"]
  ]) cities.push({ kind, id: raw.toLowerCase(), raw, seed, name, tier, nation, detail, region });
  const offline = location.protocol === "file:";
  const args = new URLSearchParams(offline && ((_a = history.state) == null ? void 0 : _a.drill) || location.search);
  let start = cities.findIndex((c) => c.id === args.get("site"));
  if (["city", "industry", "stable"].includes(args.get("kind")) && /^\d{1,6}$/.test(args.get("cell"))) {
    const kind = args.get("kind"), seed = Number(args.get("cell")), raw = (args.get("name") || "").slice(0, 42);
    const region = kind === "city" && GloryArchitecture.regional(args.get("region")) ? args.get("region") : void 0;
    const entry = cities.find((c) => c.kind === kind && c.seed === seed && c.raw === raw && c.region === region);
    const nation = ((_b = cities.find((c) => c.kind === "capital" && c.nation === args.get("home"))) == null ? void 0 : _b.nation) || "fr";
    start = entry ? cities.indexOf(entry) : cities.length;
    cities[start] = {
      id: "map",
      kind,
      seed,
      raw,
      nation,
      region,
      name: (entry == null ? void 0 : entry.name) || raw || categories[kind].label,
      detail: "当前地图 · " + categories[kind].label,
      tier: Math.min(region ? 7 : categories[kind].max, Math.max(1, parseInt(args.get("level"), 10) || 1))
    };
  }
  let level, ambience = null, market = null;
  function kindOf() {
    return cities[index].kind;
  }
  function access() {
    return WatchColumn.access(kindOf() === "capital" ? cities[index].nation : null);
  }
  let exitAngle = 0;
  function onCourt() {
    return !legacy && !player.mode && branch !== "foot" && kindOf() !== "capital";
  }
  function roadView() {
    const q = ease(phase - 1);
    return onCourt() ? exitAngle + diff(exitAngle, direction) * q : approachAngle() * q;
  }
  function populate() {
    const kind = kindOf(), rows = cities.filter((c) => c.kind === kind), tiers = $("#tier");
    $("#cities").replaceChildren(...rows.map((c) => new Option(c.name, c.id)));
    $("#cities").value = cities[index].id;
    tiers.replaceChildren(...["I", "II", "III", "IV", "V", "VI", "VII"].slice(0, cities[index].region ? 7 : categories[kind].max).map((label2, i) => new Option(label2 + " 级", String(i + 1))));
    tiers.hidden = kind === "capital";
    tiers.value = level;
    buttons("[data-kind]").forEach((b) => pressed(b, b.dataset.kind === kind));
  }
  const canvas = $("#scene"), scene = new T.Scene(), camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 450);
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const field = WatchField(T, scene), PI = Math.PI;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
  const ease = (t) => (t = clamp(t), t * t * (3 - 2 * t)), diff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  const polar = (a, r, w = 0) => [r * Math.sin(a) + w * Math.cos(a), r * Math.cos(a) - w * Math.sin(a)];
  const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const pressed = (button, on) => button.setAttribute("aria-pressed", String(on));
  const heading = { fr: -0.27, gb: -0.18, pu: -0.23, ru: -0.2, es: -0.2, it: -0.34, common: -0.22, au: -0.25 };
  let index = 0, branch = "foot", direction = 0, legacy = false, plan = [], town, grid;
  let yaw = -0.27, pitch = 0.635, zoom = 1, panX = 0, panY = 0, orbit = false, last = 0, now = 0;
  let phase = 0, goal = 0, auto = false, hold = 0, engagement = -1, groupTime = 3.8, advanceTime = 2.9;
  let width, height, small, viewScale, frame = 0, viewAngle = 0, pending = null;
  let follow = false, tracking = 0, camX = 0, camZ = 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function dispose(group) {
    if (!group) return;
    scene.remove(group);
    const materials = /* @__PURE__ */ new Set(), shapes = /* @__PURE__ */ new Set();
    group.traverse((m) => {
      var _a2;
      if (m.isInstancedMesh) (_a2 = m.dispose) == null ? void 0 : _a2.call(m);
      if (m.geometry) shapes.add(m.geometry);
      if (m.material) materials.add(m.material);
    });
    shapes.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  }
  function resize() {
    width = innerWidth;
    height = innerHeight;
    small = width <= 800 || height <= 490;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
    renderer.setSize(width, height, false);
  }
  function resetCamera() {
    var _a2;
    if (player.work) {
      const { kind, front } = player.work;
      yaw = kind === "city" ? front.yaw - 0.4 : kind === "port" ? -0.29 : kind === "farmland" ? 0.36 : -0.36;
      pitch = kind === "port" ? 0.53 : kind === "farmland" ? 0.76 : 0.565;
    } else {
      yaw = player.mode ? 0.87 : (_a2 = heading[cities[index].nation]) != null ? _a2 : -0.25;
      pitch = player.mode ? 0.595 : 0.64;
    }
    zoom = 1;
    panX = panY = 0;
    orbit = false;
    pressed($("#orbit"), false);
    follow = false;
    tracking = 0;
    pressed($("#follow"), false);
    viewAngle = roadView();
  }
  function frameCamera(left, right, top, bottom, tx, eye, tz, a, elevation = pitch) {
    const x = panX - (left - right) / 2 / viewScale, y = panY + (top - bottom) / 2 / viewScale;
    camera.left = x - width / 2 / viewScale;
    camera.right = x + width / 2 / viewScale;
    camera.top = y + height / 2 / viewScale;
    camera.bottom = y - height / 2 / viewScale;
    const range = 155 * Math.cos(elevation);
    camera.position.set(tx + Math.sin(a) * range, eye + 155 * Math.sin(elevation), tz + Math.cos(a) * range);
    camera.lookAt(tx, eye, tz);
    camera.updateProjectionMatrix();
  }
  function project(dt) {
    tracking = mix(tracking, Number(follow), reduced ? 1 : 1 - Math.exp(-7 * dt));
    if (player.mode) return projectBattle();
    const left = small ? 0 : 287, right = small ? 28 : 45, top = small ? 103 : 0, bottom = small ? 66 : 79;
    const h = Math.max(60, height - top - bottom), w = Math.max(80, width - left - right);
    const yard = onCourt() ? 1 - ease(phase) : 0;
    const market2 = kindOf() === "city" ? yard : 0;
    const elevation = pitch + market2 * Math.min(0.38, 1.47 - pitch);
    viewScale = Math.min(w / 82, h / 65) * zoom * mix(1 + 0.22 * yard, legacy ? 1.66 : branch === "foot" ? 2.35 : 1.84 + 0.42 * market2, tracking);
    const center = legacy ? 0 : 3 + 4 * ease(phase) - market2 * 2.8;
    let px = 0, pz = 0;
    for (const m of plan) {
      px += m.root.position.x;
      pz += m.root.position.z;
    }
    const weight = reduced || frame < 2 || tracking < 0.05 ? 1 : 1 - Math.exp(-8 * dt);
    camX = mix(camX, px / plan.length, weight);
    camZ = mix(camZ, pz / plan.length, weight);
    const tx = mix(Math.sin(viewAngle) * center, camX, tracking), tz = mix(Math.cos(viewAngle) * center, camZ, tracking);
    const heightOfSite = kindOf() === "industry" ? 7.8 : kindOf() === "city" ? 5.7 : 4.2;
    const eye = mix(heightOfSite, legacy ? 5 : 2.93, tracking);
    frameCamera(left, right, top, bottom, tx, eye, tz, yaw + viewAngle, elevation);
  }
  function types() {
    const party = branch === "foot" ? Array(8).fill("soldier") : branch === "horse" ? Array(4).fill("horse") : ["gun", "gun"];
    return ["flag", "officer", ...party];
  }
  function oldPlace(i) {
    if (branch === "foot") return i < 2 ? [i ? -13.63 : 13.63, 12] : [((i - 2) % 4 - 1.5) * 5.45, i >= 6 ? 19 : 12];
    if (branch === "horse") return [plan[i].lane * 6.24, i < 2 ? 15 : 18];
    if (i < 2) return [i ? -2.9 : 2.9, 10];
    return [i === 2 ? -7 : 7, 18];
  }
  function insignia() {
    const badge = $("#badge");
    badge.querySelector("span").textContent = cities[index].name;
    badge.querySelector("i").replaceChildren($("[data-branch=" + branch + "] svg").cloneNode(true));
    plan[0].root.traverse((m) => {
      var _a2, _b2;
      const silk = (_b2 = (_a2 = m.material) == null ? void 0 : _a2.map) == null ? void 0 : _b2.image;
      if ((silk == null ? void 0 : silk.width) === 384 && silk.height === 240) {
        const ctx = $("#colors").getContext("2d");
        ctx.drawImage(silk, 0, 0);
      }
    });
    const actor = plan[1].root;
    const miniature = new T.Scene(), cam = new T.OrthographicCamera(-1.13, 1.13, 1.13, -1.13, 0.1, 50);
    miniature.background = new T.Color(8228494);
    const focus = plan[1].head || new T.Vector3(0, 3.91, 0);
    cam.position.set(plan[1].head ? 3 : -3.3, plan[1].head ? 1.7 : 0.49, 10).add(focus);
    cam.lookAt(focus);
    const key = new T.DirectionalLight(16773078, 2.85);
    key.position.set(-3, 4, 5);
    miniature.add(actor, key, new T.HemisphereLight(15792895, 16770752, 1.55));
    const px = 112 / renderer.getPixelRatio();
    renderer.setViewport(0, 0, px, px);
    renderer.render(miniature, cam);
    $("#portrait").getContext("2d").drawImage(canvas, 0, canvas.height - 112, 112, 112, 0, 0, 112, 112);
    renderer.setViewport(0, 0, width, height);
    scene.add(actor);
  }
  function distant() {
    const far = zoom < 0.65 && !follow && !legacy && idle() && goal === 0;
    const badge = $("#badge");
    badge.hidden = !far;
    for (const a of plan) a.root.visible = !far;
    if (!far) return;
    camera.updateMatrixWorld();
    const p = new T.Vector3(0, 0, 0).project(camera);
    badge.style.left = width * (1 + p.x) / 2 + "px";
    badge.style.top = Math.max(small ? 162 : 52, height * (1 - p.y) / 2 - 36 * viewScale - 7) + "px";
  }
  function roster() {
    for (const a of plan) dispose(a.root);
    const nation = cities[index].nation;
    plan = types().map((role, i) => {
      const factory = branch === "horse" ? WatchHorse : role === "gun" ? WatchGun : WatchFoot;
      const actor = factory(T, { nation, index: Math.max(0, i - 2), role });
      scene.add(actor.root);
      return { ...actor, role, i, step: 0, prior: null, yaw: 0 };
    });
  }
  function positions() {
    const kind = kindOf(), nation = kind === "capital" ? cities[index].nation : null;
    const route = WatchColumn.create({ branch, kind, nation, town, grid, plan });
    exitAngle = route.clock;
    groupTime = route.duration;
    advancement();
  }
  function advancement(clock = exitAngle) {
    advanceTime = clamp(Math.abs(diff(clock, direction)) * 2.43 + 1.25, 1.55, 8.55);
    for (const a of plan) {
      const front = a.front;
      const turns = diff(clock, direction), nodes = [a.muster];
      if (branch === "horse") {
        a.advance = { total: 40, point(q) {
          const t = clamp(q / 40), f = ease(t / 0.2) * ease((1 - t) / 0.23) * ease(Math.abs(turns) / 0.65);
          const sweep = turns * ease((t - 0.08) / 0.83);
          return polar(clock + sweep, mix(31.35, a.depth, ease(t)) + f * 2.8, a.lane * (4.22 + f * 2.2));
        } };
        continue;
      }
      for (let k = 1; k <= 40; k++) {
        const t = k / 40, rad = front ? 34.1 : 30.9;
        const line = polar(clock + t * turns, rad, a.lateral);
        const goal2 = polar(direction, a.depth, a.lateral);
        const u = ease(t / 0.24), v = ease((t - 0.74) / 0.26);
        nodes.push(line.map((x, j) => mix(mix(a.muster[j], x, u), goal2[j], v)));
      }
      a.advance = WatchColumn.path(nodes);
    }
  }
  function display(actor, dt) {
    const { i, role } = actor, gun = role === "gun", horse = branch === "horse";
    const gathering = phase <= 1;
    const raw = gathering ? clamp(phase) : clamp(phase - 1);
    const { pt, face, scale, backing } = WatchColumn.frame(actor, {
      branch,
      raw,
      gathering,
      exitAngle,
      direction,
      returning: onCourt() && gathering && goal < phase,
      reverse: goal < phase,
      legacy
    });
    if (legacy) [pt[0], pt[1]] = oldPlace(i);
    const time = engagement < 0 ? -1 : now - engagement;
    const volley = gun ? 0.27 * (i - 2) : 0.037 * (i % 4) + (actor.front ? 0 : 0.18);
    const fire = time < 0 || legacy ? -1 : time - volley;
    if (role === "horse" && fire > 0 && fire < 1.36) {
      const rush = 4.15 * Math.sin(PI * fire / 1.36) ** 2;
      pt[0] += Math.sin(direction) * rush;
      pt[1] += Math.cos(direction) * rush;
    }
    const dist = actor.prior ? distance(actor.prior, pt) : 0;
    actor.step += (backing ? -dist : dist) / scale;
    const walk = clamp(dist / Math.max(1e-3, dt) / (horse ? 7 : 4.35));
    actor.walk = mix(actor.walk || 0, walk, 1 - Math.exp(-dt * 18));
    if (actor.walk < 5e-3) actor.walk = 0;
    let h = legacy ? 0 : grid.surface(...pt);
    if (actor.prior) {
      actor.yaw += clamp(diff(actor.yaw, face), -dt * 8.5, dt * 8.5);
      h = mix(actor.root.position.y, h, 1 - Math.exp(-dt * 21));
    } else actor.yaw = face;
    actor.root.position.set(pt[0], h, pt[1]);
    actor.root.rotation.y = actor.yaw;
    actor.root.scale.setScalar(scale);
    const ready = legacy ? 0 : ease((phase - 0.72) / 0.28) * (1 - actor.walk);
    const aim = time < 0 || legacy ? 0 : ease(time / 0.42) * (1 - ease((time - 1.04) / 0.81));
    const squat = actor.front ? ready * (1 - actor.walk) : 0;
    actor.update({ time: now, dt, walk: actor.walk, travel: actor.step, ready, aim, kneel: squat, fire: fire < 0.57 ? -1 : fire - 0.57 });
    actor.prior = pt.slice();
  }
  function idle() {
    return phase === goal && (engagement < 0 || now - engagement > 2.65);
  }
  function label() {
    const t = legacy ? "旧式布局" : phase !== goal ? goal === 0 ? "回防中" : goal === 1 ? "集结中" : "出击迎战" : goal === 0 ? onCourt() ? "广场驻防" : "分散驻防" : goal === 1 ? "列队待命" : idle() ? "前沿防御" : branch === "horse" ? "骑兵冲锋" : branch === "gun" ? "炮组开火" : "两排齐射";
    const msg = legacy ? "将建筑缩小并后移，部队在前方列阵。" : goal === 0 && kindOf() === "city" && onCourt() ? branch === "horse" ? "六骑沿市集列队，从主街出镇。" : "炮车停在市集，依次穿过主街，在镇外展开。" : goal === 0 && kindOf() === "stable" && branch === "gun" ? "炮队驻守在围场之间的空地，依次通过场门。" : goal === 0 && kindOf() === "industry" && branch === "horse" ? "骑兵在厂内装卸场列队，由军官与旗手带队出厂。" : goal === 0 && branch === "horse" ? "军官骑灰马，旗手骑黑马。两人随骑兵一同出动。" : goal === 0 && branch === "gun" && kindOf() === "industry" ? "两门炮停在厂内广场，依次出厂，在外侧展开。" : goal === 0 ? "驻军分布在院内和外围哨位。旗手标明驻军所在。" : goal === 1 ? "各组沿通道向" + categories[kindOf()].edge + "集结，准备迎战。" : "部队向来袭一侧展开。再点「迎战」可重复动作。";
    const key = t + msg;
    if ($("#readout").dataset.key !== key) {
      $("#readout").dataset.key = key;
      $("#readout").innerHTML = "<strong>" + t + "</strong>　" + msg;
    }
  }
  function refresh() {
    $("#site").textContent = cities[index].detail;
    pressed($("#compact"), legacy);
    pressed($("#full"), !legacy);
    $("#old").hidden = !legacy;
    $("#play").disabled = legacy;
    $("#play span").textContent = auto ? "停止" : "演练";
    buttons("[data-branch]").forEach((b) => pressed(b, b.dataset.branch === branch));
    buttons("[data-bearing]").forEach((b) => {
      pressed(b, +b.dataset.bearing === direction);
      b.disabled = legacy;
    });
    buttons("[data-step]").forEach((b) => {
      pressed(b, !legacy && goal === +b.dataset.step);
      b.disabled = legacy;
    });
    town.scale.setScalar(legacy ? 0.63 : 1);
    town.position.z = legacy ? -9 : 0;
    field.marker.rotation.y = direction;
    label();
  }
  function preview(changeCity = false, changeType = false) {
    var _a2;
    if (changeCity) {
      dispose(town);
      const { nation, seed, name, kind, raw } = cities[index], capital = kind === "capital";
      town = GloryArchitecture.build(T, capital ? "city" : kind, level, seed, raw || name, capital ? "capital_" + nation + ".png" : null, null, 0, cities[index].region);
      town.traverse((m) => {
        if (m.isMesh) m.material.side = T.DoubleSide;
      });
      field.blend(town);
      grid = WatchStreets(town, capital ? nation : kind);
      market = ((_a2 = town.userData.site) == null ? void 0 : _a2.region) ? GloryMarket(T, town) : null;
      ambience = WatchSite(T, town, nation);
      if (capital) GloryRoofPost.display(T, town, nation);
      populate();
      scene.add(town);
      field.paint(cities[index].region || nation);
    }
    if (changeCity || changeType) {
      roster();
      insignia();
      positions();
    }
    pending = null;
    auto = false;
    phase = goal = 0;
    engagement = -1;
    hold = 0;
    viewAngle = roadView();
    if (changeCity) resetCamera();
    for (const a of plan) {
      a.prior = null;
      a.walk = 0;
    }
    refresh();
  }
  function order(n, repeat = false) {
    if (legacy) return;
    auto = repeat;
    goal = n;
    hold = 0;
    pending = null;
    engagement = n === 2 && phase === 2 ? now : -1;
    refresh();
  }
  function approachAngle() {
    const clock = Math.asin(access()[4] / 30);
    return clock + diff(clock, direction);
  }
  function advance(dt) {
    const old = phase;
    if (phase !== goal) {
      const duration = phase > 1 || phase === 1 && goal === 2 ? advanceTime : groupTime;
      const inc = Math.sign(goal - phase) * dt / duration;
      phase = clamp(phase + inc, Math.min(phase, goal), Math.max(phase, goal));
      if (old < 1 && phase > 1 || old > 1 && phase < 1) phase = 1;
      if (phase === 2) engagement = now;
    }
    if (phase === 1 && pending !== null) {
      direction = pending;
      advancement();
      order(2);
    }
    if (auto && phase === goal) {
      hold += dt;
      if (goal === 1 && hold > 1.45) order(2, true);
      else if (goal === 2 && hold > 3.12) order(0, true);
      else if (goal === 0 && hold > 1.22) order(1, true);
    }
    field.marker.visible = !legacy && (goal === 2 || phase > 1);
    if (field.marker.visible) for (const [i, m] of field.marker.children.entries()) m.material.opacity = 0.62 + 0.3 * Math.sin(now * 4 + i * 1.7);
    viewAngle = mix(viewAngle, roadView(), 1 - Math.exp(-dt * 6));
    for (const actor of plan) display(actor, dt);
    if (old !== phase || frame % 12 === 0) label();
    const width2 = (legacy ? 0 : phase * 49) + "%";
    if ($("#timeline").style.width !== width2) $("#timeline").style.width = width2;
  }
  function projectBattle() {
    const landscape = small && height <= 490 && width >= 580;
    const left = landscape ? 216 : small ? 0 : 289, right = small ? 21 : 57;
    const top = small && !landscape ? 148 : 0, bottom = small ? 94 : 127;
    const h = Math.max(90, height - top - bottom), w = Math.max(95, width - left - right);
    if (player.work) {
      const { kind, front } = player.work;
      const progress = reduced ? 0 : ease((player.time - 0.45) / 3.4) * (1 - ease((player.time - 8.4) / 3));
      const span = kind === "port" ? 75 : kind === "stable" ? 72 : kind === "farmland" ? 62 : 65;
      const standard = Math.min(w / span, h / (kind === "port" ? 57 : kind === "industry" ? 55 : 51));
      const close = Math.min(w / Math.max(17, front.width + 6), h / (front.height + 8));
      const push = kind === "farmland" ? 0.24 : kind === "stable" ? 0.19 : kind === "city" ? 0.092 : 0.106;
      const focus = mix(push * progress, 1, tracking);
      viewScale = mix(standard, close, focus) * zoom;
      const eye = mix(kind === "farmland" ? 1.35 : kind === "port" || kind === "industry" ? 9.45 : 6.6, front.y + front.height * 0.56 + 1, focus);
      const tx2 = front.x * focus, tz2 = mix(kind === "industry" || kind === "stable" ? -2.88 : 0, front.z, focus);
      return frameCamera(left, right, top, bottom, tx2, eye, tz2, yaw);
    }
    const framing = player.framing();
    const closeRange = player.mode === "infantry" ? 43 : player.mode === "cavalry" ? 36 : 30;
    const depth = mix(framing.center, closeRange, tracking);
    const vSpan = mix(framing.high, 25, tracking), hSpan = mix(framing.span, 36, tracking);
    viewScale = Math.min(w / (w < h ? hSpan * 0.76 : hSpan), h / vSpan) * zoom;
    const a = direction + yaw - (w < h ? 0.58 : 0), [tx, tz] = polar(direction, depth);
    frameCamera(left, right, top, bottom, tx, 3.5, tz, a);
  }
  function rememberScene() {
    const scene2 = player.mode || "garrison", q = new URLSearchParams();
    const place = player.work ? $("#workPlace").value : cities[index].id;
    q.set("site", place);
    if (place === "map") {
      for (const key of ["kind", "cell", "name", "home", "region"]) if (args.has(key)) q.set(key, args.get(key));
    }
    if (player.work || kindOf() !== "capital") q.set("level", player.work ? $("#workTier").value : level);
    if (!player.mode && branch !== "foot") q.set("branch", branch);
    const hash = "#" + scene2;
    if (offline) history.replaceState({ drill: String(q) }, "", hash);
    else history.replaceState(null, "", "?" + q + hash);
    window.dispatchEvent(new Event("drillchange"));
  }
  function changeBattle(name, keepView = false) {
    town.visible = name !== "upgrade";
    const focusLabel = name === "upgrade" ? "特写施工面" : "镜头跟随驻军";
    $("#follow").title = focusLabel + " · F";
    $("#follow").setAttribute("aria-label", focusLabel);
    if (name === "upgrade") {
      auto = legacy = false;
      for (const a of plan) a.root.visible = false;
      player.set(name, works);
      resetCamera();
      return rememberScene();
    }
    if (player.work) {
      const target = works.selected;
      player.set(null);
      if (target.index >= 0 && (index !== target.index || level !== target.level)) {
        index = target.index;
        level = target.level;
        preview(true);
      }
      field.paint(cities[index].region || cities[index].nation);
    }
    if (!name) {
      player.set(null);
      resetCamera();
      preview();
      return rememberScene();
    }
    auto = false;
    legacy = false;
    engagement = -1;
    phase = goal = 0;
    if (branch !== "foot") {
      branch = "foot";
      preview(false, true);
    }
    $("#badge").hidden = true;
    for (const a of plan) a.root.visible = false;
    town.scale.setScalar(1);
    town.position.z = 0;
    refresh();
    player.set(name, { direction, home: cities[index].nation, grid, posts: plan, site: town.userData.site, area: categories[kindOf()] });
    if (!keepView) resetCamera();
    rememberScene();
  }
  const works = WatchUpgrade(T, { cities, open: changeBattle, args });
  $("#building").onclick = () => player.work ? player.seek(0, true) : works.begin(cities[index], level);
  $("#flags").onclick = () => {
    const c = cities[player.work ? works.selected.index : index];
    const rank2 = player.work ? works.selected.level : level;
    const local = offline && !/\/(drills|garrison)\.html$/.test(location.pathname);
    const target = new URL(local ? "换旗演示.html" : "flags.html", location.href);
    const site = { cell: (c == null ? void 0 : c.id) === "map" ? c.seed : null, level: rank2, special: (c == null ? void 0 : c.kind) === "capital" ? "capital_" + c.id + ".png" : null };
    if (site.special || site.cell !== null) window.dispatchEvent(new CustomEvent("flagdrill", { detail: site }));
    if (site.url) target.href = new URL(site.url, location.href).href;
    else if (site.special) target.search = new URLSearchParams({ map: "atlas", cell: c.seed, model: c.id });
    else if (c) target.search = new URLSearchParams({
      map: "drill",
      cell: c.seed,
      kind: c.kind,
      level: rank2,
      name: c.raw || "",
      zh: c.name,
      home: c.nation,
      region: c.region || ""
    });
    target.searchParams.set("back", (offline ? "?" + history.state.drill : location.search) + location.hash);
    location.replace(target.href);
  };
  const player = WatchPlayer(T, { scene, field, dispose, open: changeBattle });
  function tick(ts) {
    if (!orbit && (player.mode ? !player.playing : !auto && idle()) && !pointers.size && ts - last < 38 && Math.abs(tracking - Number(follow)) < 0.01) {
      requestAnimationFrame(tick);
      return;
    }
    const dt = last ? clamp((ts - last) * 1e-3, 0, 0.08) : 0.016;
    last = ts;
    now += dt;
    frame++;
    if (orbit) yaw += dt * 0.22;
    if (player.mode) {
      player.update(dt);
      project(dt);
    } else {
      advance(dt);
      project(dt);
      distant();
    }
    if (!player.work) {
      const time = reduced ? 0 : player.mode ? player.time : now;
      ambience == null ? void 0 : ambience(time, player.mode);
      market == null ? void 0 : market(time);
    }
    renderer.render(scene, camera);
    if (frame === 1) $("#notice").hidden = true;
    requestAnimationFrame(tick);
  }
  function city(n, rank2) {
    const adjust = !!rank2, wasPlaying = player.playing, cue = player.time;
    const view = adjust ? [yaw, pitch, zoom, panX, panY, orbit, follow, tracking] : null;
    index = (n + cities.length) % cities.length;
    level = rank2 || cities[index].tier;
    preview(true);
    if (player.mode) {
      changeBattle(player.mode);
      if (adjust) player.seek(cue, wasPlaying);
    } else if (frame) rememberScene();
    if (view) {
      [yaw, pitch, zoom, panX, panY, orbit, follow, tracking] = view;
      pressed($("#follow"), follow);
      pressed($("#orbit"), orbit);
    }
  }
  function cycle(step) {
    if (player.work) {
      works.step(step);
      return;
    }
    const rows = cities.filter((c) => c.kind === kindOf());
    const row = rows[(rows.indexOf(cities[index]) + step + rows.length) % rows.length];
    city(cities.indexOf(row));
  }
  function compare(value) {
    legacy = value;
    preview();
  }
  function scaleBy(v) {
    zoom = clamp(zoom * v, 0.47, 3.5);
  }
  const pointers = /* @__PURE__ */ new Map();
  function fingers() {
    const [a, b] = pointers.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    orbit = false;
    pressed($("#orbit"), false);
  });
  canvas.addEventListener("pointermove", (e) => {
    const a = pointers.get(e.pointerId);
    if (!a) return;
    const span = pointers.size === 2 ? fingers() : 0;
    const dx = e.clientX - a.x, dy = e.clientY - a.y;
    a.x = e.clientX;
    a.y = e.clientY;
    if (span) {
      scaleBy(fingers() / span);
      return;
    }
    if (e.buttons === 2 || e.shiftKey) {
      panX = clamp(panX - dx / viewScale, -36, 36);
      panY = clamp(panY + dy / viewScale, -36, 36);
    } else {
      yaw -= dx * 7e-3;
      pitch = clamp(pitch + dy * 5e-3, 0.27, 1.47);
    }
  });
  for (const k of ["pointercancel", "pointerup", "lostpointercapture"]) canvas.addEventListener(k, (e) => pointers.delete(e.pointerId));
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    scaleBy(Math.exp(-e.deltaY * 14e-4));
  }, { passive: false });
  $("#plus").onclick = () => scaleBy(1.2);
  $("#minus").onclick = () => scaleBy(1 / 1.2);
  $("#reset").onclick = resetCamera;
  $("#follow").onclick = () => {
    follow = !follow;
    pressed($("#follow"), follow);
    zoom = 1;
    panX = panY = 0;
  };
  $("#orbit").onclick = () => {
    orbit = !orbit;
    pressed($("#orbit"), orbit);
  };
  $("#before").onclick = () => cycle(-1);
  $("#after").onclick = () => cycle(1);
  $("#cities").onchange = () => city(cities.findIndex((c) => c.id === $("#cities").value));
  $("#tier").onchange = () => city(index, Number($("#tier").value));
  for (const b of buttons("[data-kind]")) b.onclick = () => {
    if (b.dataset.kind !== kindOf()) city(cities.findIndex((c) => c.kind === b.dataset.kind));
  };
  $("#compact").onclick = () => compare(true);
  $("#full").onclick = () => compare(false);
  buttons("[data-branch]").forEach((b) => b.onclick = () => {
    branch = b.dataset.branch;
    preview(false, true);
    rememberScene();
  });
  buttons("[data-step]").forEach((b) => b.onclick = () => order(+b.dataset.step));
  for (const [dir, text, arrow] of [[-2, "西北", "↖"], [3, "北", "↑"], [2, "东北", "↗"], [-1, "西南", "↙"], [0, "南", "↓"], [1, "东南", "↘"]]) {
    const b = document.createElement("button"), a = dir * PI / 3;
    b.dataset.bearing = a;
    b.innerHTML = "<i>" + arrow + "</i>" + text;
    b.onclick = () => {
      if (player.mode) {
        direction = a;
        advancement();
        changeBattle(player.mode, true);
        return;
      }
      if (a === direction) {
        order(2);
        return;
      }
      if (phase > 1) {
        order(1);
        pending = a;
        for (const item of buttons("[data-bearing]")) pressed(item, item === b);
        return;
      }
      direction = a;
      advancement();
      order(2);
    };
    $("#bearings").append(b);
  }
  $("#play").onclick = () => auto ? order(Math.round(phase)) : order(phase === 2 ? 0 : 1, true);
  window.addEventListener("keydown", (e) => {
    if (e.target.matches("select,input[type=range]") || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      cycle(e.key === "ArrowLeft" ? -1 : 1);
      e.preventDefault();
    }
    if (!player.mode && /^[1-3]$/.test(e.key)) order(+e.key - 1);
    if (e.key.toLowerCase() === "r") resetCamera();
    if (e.key.toLowerCase() === "f") $("#follow").click();
  });
  window.addEventListener("resize", resize);
  const requested = args.get("branch");
  if (["horse", "gun"].includes(requested)) branch = requested;
  const current = start < 0 ? cities.findIndex((c) => c.kind === "city") : start;
  const rank = location.hash === "#upgrade" ? 0 : parseInt(args.get("level"), 10);
  resize();
  city(current, rank > 0 ? Math.min(rank, cities[current].region ? 7 : categories[cities[current].kind].max) : void 0);
  if (rank > 0) resetCamera();
  if (location.hash === "#upgrade") works.begin(cities[index], level);
  else changeBattle(location.hash === "#garrison" || !location.hash ? null : player.initial);
  requestAnimationFrame(tick);
})();
