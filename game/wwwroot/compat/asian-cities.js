"use strict";
window.GloryAsia = (() => {
  const entries = [
    ["beijing", 711, "北京", "Beijing", "紫禁城 · 午门", "Orient", "qin", [0, 8.7, 0.57], [13, 3, 0, 7.92], ["Peking", "北京城"]],
    ["seoul", 1532, "首尔", "Seoul", "汉城门 · 王宫", "Orient", "kor", [0, 8.8, 0.57], [-13, -1, 0, 7.52], ["汉城", "漢城", "首爾", "Hanseong", "Hansong", "Hanyang", "汉阳"]],
    ["kyoto", 2428, "京都", "Kyoto", "塔寺 · 町屋", "Orient", "jap", [0, 7.3, 0.57], [14, 7, 0, 6.52], ["Kyōto", "Kioto"]],
    ["edo", 2202, "江户", "Edo / Tokyo", "江户城 · 城濠", "Orient", "jap", [0, 12, 0.57], [9, -4, 0, 8.72], ["江戶", "东京", "東京", "Tokyo", "Tōkyō", "Yedo"]],
    ["delhi", 17002, "德里", "Delhi", "红堡 · 圆顶清真寺", "Indies", "gbr", [0, 10, 0.54], [-11, 0, 0, 6.41], ["新德里", "New Delhi", "Old Delhi", "Shahjahanabad"]],
    ["mandalay", 707, "曼德勒", "Mandalay", "缅甸王宫 · 金塔", "Indies", "brm", [0, 10, 0.54], [-11, 2, 0, 6.53], ["阿玛拉补罗", "阿马拉布拉", "阿玛拉布拉", "Amarapura"]],
    ["bangkok", 2474, "曼谷", "Bangkok", "大皇宫 · 金佛塔", "Indies", "sia", [-2, 10, 0.54], [-14, 3, 0, 5.99], ["Krung Thep"]],
    ["hue", 1935, "顺化", "Huế", "皇城 · 午门", "Indies", "vnm", [0, 10, 0.54], [12, 3, 0, 6.34], ["順化", "Hue", "Phu Xuan", "富春"]],
    ["indore", 454, "印多尔", "Indore", "拉杰瓦达宫 · 穹亭", "Riverside", "mrt", [0, 10, 0.55], [-12, 1, 0, 6.3], ["印多爾", "Indur"]],
    ["guangzhou", 515, "广州", "Guangzhou", "花塔 · 十三行商馆", "Riverside", "qin", [0, 10, 0.55], [12, 1, 0, 7.1], ["廣州", "Canton"]],
    ["kolkata", 584, "加尔各答", "Kolkata", "总督府 · 钟楼", "Riverside", "gbr", [0, 10, 0.55], [-12, 1, 0, 6.3], ["加爾各答", "Calcutta"]],
    ["manila", 2287, "马尼拉", "Manila", "城墙 · 双塔教堂", "Riverside", "spa", [0, 10, 0.55], [-12, 1, 0, 6.3], ["馬尼拉"]]
  ];
  const byName = /* @__PURE__ */ new Map(), cities = {};
  const key = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f\s_.-]/g, "").toLowerCase();
  for (const [id, seed, zh, en, detail, group, flag, plaza, roof, aliases] of entries) {
    const [x, z, floor] = plaza;
    const uniform = { gbr: "gb", spa: "es", qin: "common", kor: "it", jap: "pu", vnm: "au", mrt: "tk", brm: "eg", sia: "common" }[flag];
    const entry = cities[id] = {
      id,
      seed,
      zh,
      en,
      detail,
      group,
      flag,
      roof,
      uniform,
      special: "capital_" + id + ".png",
      square: [x, z, -90, floor, 0.115, 0.125, 0.135, 0.114],
      street: [x, z - 1, x, z + 5, x]
    };
    for (const name of [id, zh, en, ...aliases]) byName.set(key(name), entry);
  }
  const find = (name) => byName.get(key(name));
  return { cities, find, list: Object.values(cities) };
})();
