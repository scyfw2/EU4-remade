"use strict";
(async () => {
  var _a;
  const $ = (id) => document.getElementById(id);
  const { cities, factions, images } = GloryFlagCatalog;
  const names = "Christiania:克里斯蒂安尼亚 Riga:里加 Elgin:埃尔金 Stockholm:斯德哥尔摩 Goteborg:哥德堡 Moscow:莫斯科 Dublin:都柏林 Copenhagen:哥本哈根 Kiel:基尔 Danzig:但泽 Oldenburg:奥尔登堡 London:伦敦 Amsterdam:阿姆斯特丹 Berlin:柏林 Warsaw:华沙 Southampton:南安普敦 Kiev:基辅 Lviv:利沃夫 Paris:巴黎 Brunn:布尔诺 Munich:慕尼黑 Vienna:维也纳 Clermont:克莱蒙 Zurich:苏黎世 Buda:布达 Cluj-Napoca:克卢日 Lyon:里昂 Bordeaux:波尔多 Milan:米兰 Belgrade:贝尔格莱德 Porto:波尔图 Zaragoza:萨拉戈萨 Madrid:马德里 Ajaccio:阿雅克肖 Rome:罗马 Istanbul:伊斯坦布尔 Lisbon:里斯本 Naples:那不勒斯 Eskisehir:埃斯基谢希尔 Cagliari:卡利亚里 Athens:雅典 Palermo:巴勒莫 Algiers:阿尔及尔 Tunisia:突尼斯 Brussels:布鲁塞尔 Weilburg:魏尔堡 Karlsruhe:卡尔斯鲁厄 Nancy:南锡 Strasbourg:斯特拉斯堡 Dijon:第戎 Torino:都灵 Bilbao:毕尔巴鄂 Toulouse:图卢兹 Marseille:马赛 Cairo:开罗 Washington:华盛顿 Ottawa:渥太华 Letterkenny:莱特肯尼 Liverpool:利物浦 Vilnius:维尔纽斯 Brunswick:不伦瑞克 Pest:佩斯 Barcelona:巴塞罗那 Seville:塞维利亚 Wiesbaden:威斯巴登 Metz:梅斯 Nantes:南特 Genoa:热那亚";
  const title = Object.fromEntries(names.split(" ").map((a) => a.split(":")));
  const nations = { usa: "美国", fra: "法国", gbr: "英国", pru: "普鲁士", aus: "奥地利", koi: "意大利", rus: "俄国", tur: "奥斯曼", hre: "神圣罗马帝国", pol: "波兰", spa: "西班牙", por: "葡萄牙", den: "丹麦", swe: "瑞典", ned: "荷兰", nap: "那不勒斯", pie: "皮埃蒙特", che: "瑞士", mar: "摩洛哥", alg: "阿尔及尔", tun: "突尼斯" };
  const us = { id: "sample.usa", flag: "usa" };
  factions[us.id] = us;
  const silk = WatchFoot.standardTexture(THREE, "us");
  images[WatchFoot.flagPath(us)] = silk.image.toDataURL();
  silk.dispose();
  Object.assign(nations, { qin: "清朝", jap: "日本", kor: "朝鲜", mrt: "马拉塔", brm: "缅甸", sia: "暹罗", vnm: "越南" });
  for (const [flag, uri] of Object.entries(GloryRegionalFlags)) {
    const id = "sample." + flag;
    const faction = factions[id] = { id, flag };
    images[WatchFoot.flagPath(faction)] = uri;
  }
  const choices = new Map(Object.values(factions).map((f) => [f.flag, f]));
  const samples = [["eg", "Cairo", 934, "tur"], ["us", "Washington", 2231, "usa"], ["ca", "Ottawa", 621, "gbr"]].map(([code, label, seed, f]) => ({
    label,
    cell: seed,
    seed,
    special: "capital_" + code + ".png",
    owner: choices.get(f).id,
    name: label.toUpperCase(),
    level: 7,
    angle: 0,
    scenario: "sample"
  }));
  for (const { seed, special, zh, en, flag } of GloryAsia.list) {
    samples.push({
      label: en,
      zh,
      cell: seed,
      seed,
      special,
      owner: choices.get(flag).id,
      name: en,
      level: 5,
      angle: 0,
      scenario: "sample"
    });
  }
  const kinds = { city: "城市", industry: "工厂", stable: "马场", port: "港口" };
  const kind = (c) => kinds[c.kind || "city"];
  const cityName = (c) => c.zh || title[c.label] || kind(c) + " " + c.cell;
  const symbol = (c) => ["", "I", "II", "III", "IV", "V", "VI", "VII"][c.level] || c.level;
  const source = (c) => factions[c.owner];
  const picture = (f) => images[WatchFoot.flagPath(f)];
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const offline = location.protocol === "file:";
  const canvas = $("viewer"), q = new URLSearchParams(offline && ((_a = history.state) == null ? void 0 : _a.flags) || location.search);
  const tabs = Array.from(document.querySelectorAll("nav button")), key = location.hash;
  const back = q.get("back") || "";
  const homeFlags = { fr: "fra", gb: "gbr", pu: "pru", au: "aus", ru: "rus", it: "koi", es: "spa", tk: "tur", common: "ned" };
  $("drills").onclick = () => {
    const target = offline && !location.pathname.endsWith("/flags.html") ? "演练观摩.html" : "drills.html";
    if (back.startsWith("?")) return location.replace(target + back);
    const c = current;
    if (!c) return location.replace(target);
    const home = Object.keys(homeFlags).find((k) => homeFlags[k] === source(c).flag) || "fr";
    const args = c.special ? { site: c.special.slice(8, -4) } : { kind: c.kind || "city", cell: c.cell, level: c.level, name: c.name || "", home, region: c.region || "" };
    location.replace(target + "?" + new URLSearchParams(args) + "#garrison");
  };
  function addTab(id, name) {
    const tab2 = document.createElement("button");
    tab2.dataset.tab = id;
    tab2.textContent = name;
    tabs[0].parentNode.prepend(tab2);
    tabs.unshift(tab2);
  }
  const live = await GloryFlagLink.receive();
  const cell = Number(q.get("cell"));
  let map = q.get("map");
  const expired = !live && (/^#[a-f0-9]{32}$/.test(key) || map === "current");
  const index = cities.findIndex((c) => c.scenario === map && c.cell === cell);
  if (live) {
    const f = { id: "current." + live.nation, flag: live.flag || live.nation, flagImage: "rewrite/current.png", name: live.owner };
    factions[f.id] = f;
    images[WatchFoot.flagPath(f)] = live.icon;
    const c = { ...live.city, scenario: index < 0 ? "current" : map, cell, seed: cell, owner: f.id, live: true };
    if (index < 0) addTab("current", "当前");
    cities.push(c);
  } else if (map === "drill" && ["city", "industry", "stable", "port"].includes(q.get("kind")) && /^\d{1,6}$/.test(q.get("cell"))) {
    const region = GloryArchitecture.regional(q.get("region")) ? q.get("region") : null;
    const type = q.get("kind"), limit = { city: region ? 7 : 6, industry: 4, stable: 3, port: 5 }[type];
    const label = (q.get("name") || "").slice(0, 42);
    const owner = choices.get(homeFlags[q.get("home")]) || choices.get("fra");
    cities.push({
      scenario: map,
      kind: type,
      region,
      cell,
      seed: cell,
      name: label,
      label,
      zh: (q.get("zh") || "").slice(0, 42),
      level: clamp(parseInt(q.get("level"), 10) || 1, 1, limit),
      angle: 0,
      owner: owner.id
    });
    addTab("drill", "演练");
  } else if (!tabs.some((b) => b.dataset.tab === map)) map = "conquest1";
  const country = (f) => f.name || nations[f.flag] || f.flag;
  const textures = {};
  window.battlefield = { api: { image: (key2) => textures[key2] } };
  await Promise.all(Object.entries(images).map(([path, uri]) => {
    const im = textures[path] = new Image();
    im.src = uri;
    return im.decode();
  }));
  const stage = GloryFlagStage(THREE, canvas);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let length = 5120;
  let tab = live && index < 0 ? "current" : map || "conquest1", all = [], list = [], current;
  let yaw = 0, pitch = 43, zoom = 1, drag = null, playing = false, clock = 0, last = 0, wind = 0, banner = "", dirty = true;
  if (choices.has(q.get("to")) && q.get("to") !== us.flag) banner = q.get("to");
  function remember() {
    const view = new URLSearchParams({ map: tab, cell: current.cell, to: $("newOwner").value });
    if (back) view.set("back", back);
    if (tab === "atlas") view.set("model", current.special.slice(8, -4));
    if (tab === "drill") for (const k of ["kind", "level", "name", "zh", "home", "region"]) view.set(k, q.get(k) || "");
    const hash = current.live ? key : "";
    if (offline) history.replaceState({ flags: String(view) }, "", hash || "#flags");
    else history.replaceState(null, "", "?" + view + hash);
    window.dispatchEvent(new Event("drillchange"));
  }
  function badge() {
    $("play").innerHTML = '<svg viewBox="0 0 24 24" style="fill:currentColor">' + (playing ? '<path d="M6 5h3v14H6zm9 0h3v14h-3z"/>' : '<path d="M6 4v16l13-8z"/>') + "</svg>";
    $("play").setAttribute("aria-label", playing ? "暂停" : "播放");
  }
  function play(value) {
    playing = value;
    badge();
    last = performance.now();
    dirty = true;
  }
  function reset() {
    yaw = 0;
    pitch = 43;
    zoom = 1;
    dirty = true;
  }
  function start(run = true) {
    const f = choices.get($("newOwner").value);
    $("to").src = picture(f);
    $("to").title = nations[f.flag];
    stage.load(current, source(current), f);
    clock = -450;
    play(run);
    remember();
  }
  function toggle() {
    if (clock >= length) clock = 0;
    play(!playing);
  }
  function select(c, manual = false) {
    var _a2;
    current = c;
    length = c.kind === "port" ? 8340 : 5120;
    const f = source(c);
    $("zh").textContent = cityName(c);
    $("en").textContent = c.name && cityName(c) !== c.label ? c.label : "";
    const origin = c.live ? "当前战局 · 格号 " + c.cell : c.scenario === "sample" || c.scenario === "drill" ? "独立模型 · 示例旗帜" : (c.scenario === "conquest1" ? "欧洲 1798" : "战役 1815") + "  ·  开局格号 " + c.cell;
    $("detail").textContent = (expired ? "战局快照已失效，现展示示例。" : "") + origin + "  ·  " + (c.special ? "专属建筑" : kind(c) + " " + symbol(c));
    $("owner").textContent = country(f);
    $("from").src = picture(f);
    const sel = $("newOwner");
    sel.replaceChildren();
    for (const flag of choices.keys()) if (flag !== f.flag && flag !== us.flag) sel.add(new Option(nations[flag], flag));
    sel.value = banner && banner !== f.flag ? banner : f.flag === "fra" ? "gbr" : "fra";
    const i = list.indexOf(c), entries = $("list").children;
    for (const a of entries) a.setAttribute("aria-current", String(a === entries[i]));
    (_a2 = entries[i]) == null ? void 0 : _a2.scrollIntoView({ block: "nearest" });
    $("counter").textContent = i + 1 + " / " + list.length;
    if (manual) $("rail").classList.remove("open");
    start(!reduce || $("auto").checked);
  }
  function step(d) {
    if (!list.length) return;
    select(list[(list.indexOf(current) + d + list.length) % list.length], true);
  }
  function filter(wanted) {
    const term = $("search").value.trim().toLowerCase();
    const type = $("kind").value;
    list = all.filter((c) => (!type || type === (c.kind || "city")) && (kind(c) + " " + cityName(c) + " " + c.label + " " + c.cell).toLowerCase().includes(term));
    $("total").textContent = tab === "atlas" && !term ? list.length + " 座专属模型" : "共 " + list.length + " 处";
    $("prev").disabled = $("next").disabled = list.length < 2;
    $("list").replaceChildren();
    for (const c of list) {
      const btn = document.createElement("button");
      btn.innerHTML = '<img class="flag" alt=""><span></span><b></b>';
      btn.firstChild.src = picture(source(c));
      btn.firstChild.title = country(source(c));
      btn.children[1].textContent = cityName(c);
      const text = document.createElement("em");
      text.textContent = c.name ? c.label + (c.kind ? " · " + kind(c) : "") : c.label;
      btn.children[1].append(text);
      btn.lastChild.textContent = symbol(c);
      btn.onclick = () => select(c, true);
      $("list").append(btn);
    }
    if (list.length) select(list.includes(wanted) ? wanted : list[0]);
    else $("counter").textContent = "0 / 0";
  }
  function openTab(map2, cell2, model) {
    tab = map2;
    for (const b of tabs) b.setAttribute("aria-pressed", String(b.dataset.tab === map2));
    const spec = tab === "atlas";
    all = spec ? cities.filter((c) => !c.live && c.scenario === "conquest1" && c.special).concat(samples) : cities.filter((c, i) => c.scenario === tab && (!live || i !== index));
    const rank = (c) => c.live || c.label === "Paris" ? 0 : c.special ? 1 : c.name ? 2 : 3;
    all.sort((a, b) => rank(a) - rank(b) || (a.name && b.name ? a.label.localeCompare(b.label, "en") : a.cell - b.cell));
    $("kind").hidden = spec;
    $("kind").value = "";
    $("search").value = "";
    filter(spec && model ? all.find((c) => c.special === "capital_" + model + ".png") : all.find((c) => c.cell === cell2));
  }
  tabs.forEach((b) => b.onclick = () => openTab(b.dataset.tab));
  $("newOwner").onchange = () => {
    banner = $("newOwner").value;
    start();
  };
  $("kind").onchange = () => {
    $("search").value = "";
    filter(current);
  };
  $("search").oninput = () => filter(current);
  $("prev").onclick = () => step(-1);
  $("next").onclick = () => step(1);
  $("menu").onclick = () => $("rail").classList.add("open");
  $("close").onclick = () => $("rail").classList.remove("open");
  $("play").onclick = toggle;
  $("replay").onclick = () => {
    clock = 0;
    play(true);
  };
  $("seek").oninput = () => {
    clock = length * Number($("seek").value) / 1e3;
    play(false);
  };
  $("reset").onclick = reset;
  $("focus").onclick = () => {
    if (zoom >= 2) reset();
    else {
      zoom = 2.5;
      pitch = 49;
      dirty = true;
    }
  };
  $("auto").onchange = () => {
    if ($("auto").checked) play(true);
  };
  canvas.onpointerdown = (e) => {
    $("rail").classList.remove("open");
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, yaw, pitch };
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    yaw = drag.yaw - (e.clientX - drag.x) * 0.45;
    pitch = clamp(drag.pitch + (e.clientY - drag.y) * 0.35, 10, 78);
    dirty = true;
  };
  canvas.onlostpointercapture = () => {
    drag = null;
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom = clamp(zoom * Math.exp(-e.deltaY * 12e-4), 0.72, 4);
    dirty = true;
  };
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && $("rail").classList.contains("open")) {
      $("rail").classList.remove("open");
      e.preventDefault();
      return;
    }
    if (e.ctrlKey || e.altKey || e.metaKey || e.target.matches("input,select")) return;
    if (e.code === "Space" && !e.target.matches("button")) toggle();
    else if (e.key === "ArrowRight") step(1);
    else if (e.key === "ArrowLeft") step(-1);
    else if (e.code === "KeyR") $("replay").click();
    else return;
    e.preventDefault();
  });
  const observer = new ResizeObserver(() => {
    dirty = true;
  });
  observer.observe(canvas);
  openTab(tab, cell, q.get("model"));
  $("status").hidden = true;
  let raf;
  function frame(now) {
    const dt = clamp(now - last, 0, 140);
    last = now;
    if (playing) {
      clock += dt;
      wind += dt;
      dirty = true;
      if (clock > length + 900) {
        if ($("auto").checked && list.length > 1) step(1);
        else clock = -350;
      }
    }
    if (dirty) {
      const p = clamp(clock / length, 0, 1);
      $("seek").value = Math.round(p * 1e3);
      $("stamp").textContent = (p * length / 1e3).toFixed(2) + "s";
      const f = current.kind === "port" ? 2 * p - 1 : p;
      $("phase").textContent = f < -0.84 ? "放艇" : f < -0.34 ? "划桨" : f < 0 ? "登岸" : f < 0.15 ? "登台" : f < 0.376 ? "拔旗" : f < 0.505 ? "抛旗" : f < 0.665 ? "接旗" : f < 0.77 ? "插旗" : f < 0.89 ? "展旗" : "换防";
      $("focus").setAttribute("aria-pressed", String(zoom >= 2));
      stage.render(p, wind / 1e3, yaw, pitch, zoom);
      dirty = false;
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  window.addEventListener("pagehide", (e) => {
    if (e.persisted) return;
    cancelAnimationFrame(raf);
    observer.disconnect();
    stage.dispose();
  });
})().catch((error) => {
  const status = document.getElementById("status");
  status.hidden = false;
  status.textContent = "无法打开三维预览。" + error.message;
  console.error(error);
});
