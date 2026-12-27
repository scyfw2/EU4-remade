"use strict";
window.WatchUpgrade = function(T, { cities, open, args }) {
  const $ = (s) => document.querySelector(s), work = $("#workPlace"), tier = $("#workTier");
  const names = ["", "Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ", "Ⅴ", "Ⅵ", "Ⅶ"];
  const rows = cities.filter((c) => c.kind !== "capital").concat([
    { id: "port", kind: "port", name: "商港", seed: 1755 },
    { id: "farmland", kind: "farmland", name: "农庄", seed: 1922 }
  ]);
  const buttons = [...document.querySelectorAll("[data-work]")];
  const detail = {
    city: ["沿市集北侧增建街屋", "扩建市政厅和南侧街屋", "沿街区两翼增建排屋", "在南侧修建新街区", "向城北扩建街区"],
    industry: ["增建第二座烟囱和东侧工坊", "加高主厂房，扩建西侧工坊", "加建炉房烟囱和东侧工坊"],
    stable: ["扩建马厩，围出右侧马圈后牵入新马", "增建侧厩，再牵一匹栗马进圈"],
    port: ["在码头后方修建货栈，延长栈桥", "扩建东侧货栈，延长码头"],
    farmland: ["翻耕田垄并施肥，添建库棚和木栏", "翻土追肥，扩建谷仓并堆放干草"]
  };
  const regional = [
    "在市集两侧加盖店铺和布棚",
    "兴建高塔、喷泉和南侧街屋",
    "扩建穹顶大厅和两翼街区",
    "加高城中主塔，在东市搭起布棚",
    "向北扩建街区与塔楼",
    "在南侧街口增建穹顶门楼"
  ];
  const stages = (c) => c.region ? regional : detail[c.kind];
  let chosen, level;
  function select(c, n) {
    chosen = c;
    const max = stages(c).length + 1;
    level = Math.max(2, Math.min(max, n || 2));
    work.replaceChildren(...rows.filter((r) => r.kind === c.kind).map((r) => new Option(r.name, r.id)));
    work.value = c.id;
    tier.replaceChildren(...stages(c).map((_, i) => new Option(names[i + 1] + " → " + names[i + 2], i + 2)));
    tier.value = level;
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.work === c.kind)));
    const out = document.querySelectorAll("#workLevels b");
    out[0].textContent = names[level - 1];
    out[1].textContent = names[level];
    open("upgrade");
  }
  function begin(site, current) {
    const linked = !chosen && location.hash === "#upgrade";
    const initial = linked && rows.find((r) => r.id === args.get("site"));
    const row = initial || rows.find((r) => r === site) || rows[0];
    const request = linked ? parseInt(args.get("level"), 10) : 0;
    select(row, request || (row === site ? current + 1 : 2));
  }
  for (const b of buttons) b.onclick = () => select(rows.find((c) => c.kind === b.dataset.work), 2);
  work.onchange = () => select(rows.find((c) => c.id === work.value), level);
  tier.onchange = () => select(chosen, +tier.value);
  function make() {
    const { kind, seed, name, raw, nation } = chosen;
    const coast = kind === "port", crop = kind === "farmland";
    const field = crop ? GloryFields.plan(seed, (x) => GloryAtlas.noise(x, 31)) : null;
    const site = GloryUpgrade.build(T, { kind, seed, level, name: raw || name, region: chosen.region, detail: true, field });
    const { root, fresh, front } = site;
    const ground = coast || crop ? WatchShore(T, { kind, field, seed }) : null;
    if (ground) root.add(ground.root);
    const decor = new T.Group();
    const siteInfo = fresh.userData.site;
    const market = chosen.region ? GloryMarket(T, fresh) : null;
    if ((siteInfo == null ? void 0 : siteInfo.banner) || (siteInfo == null ? void 0 : siteInfo.stacks)) {
      decor.userData.site = siteInfo;
      fresh.add(decor);
    }
    const ambient = WatchSite(T, decor.userData.site ? decor : fresh, nation);
    const brief = stages(chosen)[level - 2];
    const stable = kind === "stable";
    const script = crop ? {
      chapters: [[0, "下田", 1.48], [2.19, "翻地", 3.86], [4.71, "施肥", 6.22], [9.42, "收工", 11.65]],
      captions: ["扶犁入田，沿田边下铧", "轮犁翻开表土，留下新沟", "从肩篮取肥，撒进犁沟", "农人收工，撤走路障"],
      text: brief + "。按 F 查看耕地，拖动时间轴回看。"
    } : stable ? {
      chapters: [[0, "搭架", 2.24], [2.86, level === 2 ? "围栏" : "侧厩", 4.87], [6.13, "牵马", 7.89], [9.66, "关门", 10.49]],
      captions: ["立起路障，搭设马厩木架", level === 2 ? "钉立木桩，围起右侧马圈" : "加高钟楼，扩建侧厩", "打开栏门，牵马进入右侧围场", "收缰关门，安置新马"],
      text: brief + "。按 F 跟随施工和牵马动作。"
    } : {
      chapters: [[0, "搭设木架", 2.55], [3.05, "吊运材料", 4.54], [5.91, "扩建", 7.47], [9.17, "撤架竣工", 11.65]],
      captions: ["沿施工面搭起木架", "转动绞盘，吊起砖料", brief, "拆除脚手架，工程完工"],
      text: brief + "。按 F 拉近到施工处，拖动时间轴回看。"
    };
    const focus = { ...front };
    if (crop) {
      Object.assign(focus, { y: -2.1, width: 19, height: 6.5 });
    }
    return { root, script, kind, region: chosen.region, front: focus, update(time) {
      const t = Math.max(0, Math.min(1, (time - 0.64) / 10.46));
      if (market && t < 0.8) market(time, false);
      site.seek(t);
      ground == null ? void 0 : ground.seek(time / 12);
      if (market && t >= 0.8) market(time, true);
      if (crop) {
        const travel = Math.max(0, Math.min(1, (t - 0.04) / 0.86));
        [focus.x, focus.z] = field.plot(-0.05 - 0.69 * travel, (field.a - 0.92) / 2 - 0.045);
      }
      if (stable) {
        const u = Math.max(0, Math.min(1, (t - 0.166) / 0.316)), s = u * u * (3 - 2 * u);
        const center = 16.2 - 3.2 * Math.max(0, Math.min(1, (t - 0.64) / 0.26));
        focus.x = front.x + (center - front.x) * s;
        focus.z = front.z + (9.44 - front.z) * s;
        focus.width = 28 - 9 * s;
        focus.height = front.height + (5.5 - front.height) * s;
        focus.y = -1.49 * s;
      }
      if (ambient) {
        const s = Math.max(0, Math.min(1, (t - 0.793) / 0.126)), open2 = s * s * (3 - 2 * s);
        decor.visible = open2 > 0;
        if (siteInfo.banner) {
          const h = siteInfo.banner[1];
          decor.scale.y = open2;
          decor.position.y = h * (1 - open2);
        }
        ambient(Math.max(0, time - 8.93), null, open2);
      }
    } };
  }
  return { make, begin, get selected() {
    return { index: cities.indexOf(chosen), level };
  }, step(n) {
    const items = rows.filter((r) => r.kind === chosen.kind);
    if (items.length > 1) select(items[(items.indexOf(chosen) + n + items.length) % items.length], level);
    else select(chosen, level === 2 ? 3 : 2);
  } };
};
