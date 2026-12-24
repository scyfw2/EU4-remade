"use strict";
(function(root) {
  const make = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const btn = (text, fn, cls = "") => {
    const b = make("button", cls, text);
    b.type = "button";
    b.onclick = fn;
    return b;
  };
  const field = (caption, input) => {
    input.setAttribute("aria-label", caption);
    const label = make("label", "ce-field");
    label.append(make("span", "", caption), input);
    return label;
  };
  function newSaveRequestId() {
    if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = bytes[6] & 15 | 64;
    bytes[8] = bytes[8] & 63 | 128;
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  function choices(items, value) {
    const s = make("select");
    for (const [key, label] of items) {
      const o = make("option", "", label);
      o.value = String(key);
      s.append(o);
    }
    if (value != null && Array.from(s.options).some((o) => o.value === String(value))) s.value = String(value);
    return s;
  }
  function textInput(value = "", maxLength = 80) {
    const i = make("input");
    i.type = "text";
    i.value = value;
    i.maxLength = maxLength;
    return i;
  }
  function actions(...items) {
    const row = make("div", "ce-actions");
    row.append(...items);
    return row;
  }
  function namedItems(entries) {
    return entries.map((e) => [e.id, e.name]);
  }
  function speakerItems(actors, original) {
    const items = namedItems(actors);
    if (original != null && !actors.some((c) => c.id === original)) items.unshift([original, "原将领 " + original]);
    return items;
  }
  function speechFields(items, commander, left, text, rows) {
    const speaker = choices(items, commander), seats = choices([["left", "左侧"], ["right", "右侧"]], left ? "left" : "right");
    const talk = make("textarea");
    talk.maxLength = 1e3;
    talk.rows = rows;
    talk.value = text;
    talk.required = true;
    talk.placeholder = "输入战报或对话";
    const content = field("内容", talk);
    content.classList.add("ce-field-text");
    return {
      talk,
      fields: [field("发言将领", speaker), field("头像位置", seats), content],
      read: () => ({ commander: Number(speaker.value), left: seats.value === "left", text: talk.value })
    };
  }
  function setStatus(e, message, bad = false) {
    e.textContent = message;
    e.classList.toggle("ce-error", bad);
  }
  const kindNames = { city: "城市", industry: "工厂", stable: "马厩", port: "港口", farmland: "农田" };
  const tabNames = { building: "建筑", unit: "部队／要塞", commander: "将领", nationalFood: "国家粮" };
  const campaignTabs = { bounds: "范围", territory: "圈地", faction: "势力", building: "建筑", unit: "部队", commander: "将领", objective: "胜利条件", orders: "AI 行为", dialogue: "事件" };
  const orderModes = { free: "自由行动", guard: "原地驻守", wait: "待命" };
  const orderTasks = { auto: "自主决策", advance: "方向偏好", defend: "区域防守" };
  const orderStrengths = ["", "弱", "中", "强"];
  const eventTriggers = {
    objective: "指定红圈丢失",
    remaining: "剩余红圈数量",
    lost: "据点失守",
    recapture: "据点收复",
    capture: "据点易主",
    destroy: "部队被击溃",
    enter: "敌军进入区域",
    round: "回合开始",
    opening: "战役开局",
    victory: "战役胜利"
  };
  const moraleEffects = { moraleUp: "全体士气上升 +1", moraleDown: "全体士气下降 −1" };
  const changesMorale = (group) => group.action === "moraleUp" || group.action === "moraleDown";
  const needsEventTarget = (key) => !["round", "remaining", "opening", "victory"].includes(key);
  const eventActions = {
    release: "解除待命或驻守",
    advance: "改变方向偏好",
    defend: "转入区域防守",
    guard: "原地驻守",
    wait: "进入待命",
    free: "恢复自主决策"
  };
  const eventHelp = {
    release: "解除待命或驻守，保留原本设定的后续任务。",
    advance: "解除待命或驻守，向指定方向推进，沿途仍可交战和绕行。",
    defend: "解除待命或驻守，在目标附近防守。",
    guard: "留在当前格，可主动攻击射程内的敌军。",
    wait: "留在当前格，只在遭受攻击时反击。",
    free: "解除待命或驻守，并清除方向偏好或区域防守。"
  };
  function orderDefaults(order) {
    var _a, _b, _c, _d, _e, _f, _g;
    return {
      mode: (_a = order == null ? void 0 : order.mode) != null ? _a : "free",
      release: (_b = order == null ? void 0 : order.release) != null ? _b : 0,
      alert: (_c = order == null ? void 0 : order.alert) != null ? _c : 0,
      task: (_d = order == null ? void 0 : order.task) != null ? _d : "auto",
      target: (_e = order == null ? void 0 : order.target) != null ? _e : null,
      strength: (_f = order == null ? void 0 : order.strength) != null ? _f : 2,
      radius: (_g = order == null ? void 0 : order.radius) != null ? _g : 3
    };
  }
  const triggers = { opening: "开局", round: "回合开始", capture: "据点易主", destroy: "部队被击溃", victory: "胜利后" };
  function numberField(value, min = 0, max = 2147483647) {
    const i = make("input");
    i.type = "number";
    i.min = String(min);
    i.max = String(max);
    i.step = "1";
    i.value = String(value);
    i.required = true;
    return i;
  }
  function boxOf(first, last, width) {
    const a = first % width, b = last % width, c = Math.floor(first / width), d = Math.floor(last / width);
    return { x: Math.min(a, b), y: Math.min(c, d), width: Math.abs(a - b) + 1, height: Math.abs(c - d) + 1 };
  }
  function inBox(id, box, width) {
    const x = id % width, y = Math.floor(id / width);
    return x >= box.x && x < box.x + box.width && y >= box.y && y < box.y + box.height;
  }
  function sameBox(a, b) {
    return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
  }
  function inPolygon(points, p) {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const a = points[i], b = points[j];
      if ((a.x - p.x) * (b.y - p.y) === (b.x - p.x) * (a.y - p.y) && (a.x - p.x) * (b.x - p.x) <= 0 && (a.y - p.y) * (b.y - p.y) <= 0) return true;
      if (a.y > p.y !== b.y > p.y && p.x < a.x + (b.x - a.x) * (p.y - a.y) / (b.y - a.y)) inside = !inside;
    }
    return inside;
  }
  function troopName(profile, sea) {
    return sea && !profile.air && profile.category !== "naval" && profile.category !== "fort" ? profile.name + "（运输）" : profile.name;
  }
  let cityData;
  async function loadCities() {
    if (!cityData) cityData = fetch("/editor-city-names.json").then((r) => {
      if (!r.ok) throw Error("城市地名库载入失败");
      return r.json();
    }).catch((e) => {
      cityData = null;
      throw e;
    });
    return cityData;
  }
  class ConquestEditor {
    constructor(host) {
      this.host = host;
      this.tab = "building";
      this.busy = false;
      this.root = null;
      this.dialog = null;
    }
    get active() {
      return !!this.token;
    }
    get observing() {
      return !!this.campaign && (this.simulating || this.canReset || this.pendingTarget != null);
    }
    get pickingEvent() {
      return !!(this.eventDraft || this.dialogueDraft);
    }
    get blockMap() {
      var _a;
      return !!((_a = this.dialog) == null ? void 0 : _a.open) || this.busy && !this.simulating;
    }
    modal(title, onCancel) {
      var _a;
      (_a = this.dialog) == null ? void 0 : _a.close();
      const d = make("dialog", "ce-dialog");
      d.setAttribute("aria-label", title);
      const head = make("header", "ce-dialog-header");
      head.append(make("h2", "", title), btn("关闭", () => d.close(), "ce-plain"));
      const body = make("div", "ce-dialog-body");
      const status = make("p", "ce-status");
      status.setAttribute("role", "status");
      d.append(head, body, status);
      document.body.append(d);
      this.dialog = d;
      d.onclose = () => {
        d.remove();
        if (this.dialog === d) this.dialog = null;
        onCancel == null ? void 0 : onCancel();
      };
      d.showModal();
      return { d, body, status };
    }
    async choose() {
      if (this.dialog || this.active) return;
      const { d, body, status } = this.modal("选择编辑地图");
      try {
        await this.host.refresh();
      } catch (e) {
        setStatus(status, "地图列表刷新失败：" + e.message, true);
      }
      if (!d.open) return;
      const maps = this.host.templates(), saved = maps.filter((map) => map.custom).reverse();
      let opening = false;
      const card = (map) => {
        const b = btn("", async () => {
          if (opening) return;
          opening = true;
          body.inert = true;
          d.oncancel = (e) => e.preventDefault();
          d.querySelector("header button").disabled = true;
          setStatus(status, "正在载入地图…");
          try {
            const db = await loadCities();
            const opened = await this.host.rpc("editor-open", { scenario: map.scenario });
            this.token = opened.token;
            this.base = map;
            this.savedMap = null;
            this.options = opened.options;
            this.owners = opened.initialOwners;
            this.cities = db.maps;
            this.cell = null;
            this.unitId = null;
            this.move = null;
            this.foodOwner = null;
            this.dirty = false;
            this.tab = "building";
            this.folded = false;
            this.read(opened);
            this.mount();
            await this.host.show(this.view, true);
            this.redraw();
            d.close();
          } catch (e) {
            if (this.token) {
              await this.host.rpc("editor-close", { token: this.token }).catch(() => {
              });
              this.clear();
              this.host.leave();
            }
            opening = false;
            body.inert = false;
            d.oncancel = null;
            d.querySelector("header button").disabled = false;
            setStatus(status, e.message, true);
          }
        }, "ce-template");
        b.dataset.template = map.scenario;
        b.setAttribute("aria-label", map.name);
        b.title = map.name;
        if (map.art) {
          const img = make("img");
          img.alt = "";
          img.src = "/content/" + map.art;
          b.append(img);
        }
        b.append(make("span", "", map.name));
        return b;
      };
      if (saved.length) {
        const section = make("details", "ce-saved-maps");
        section.open = true;
        section.append(make("summary", "", "已保存的地图（" + saved.length + "）"));
        const grid2 = make("div", "ce-template-grid");
        grid2.append(...saved.map(card));
        section.append(grid2);
        body.append(section, make("h3", "ce-group-title", "内置地图"));
      }
      const grid = make("div", "ce-template-grid");
      grid.append(...maps.filter((map) => !map.custom).map(card));
      body.append(grid);
    }
    async chooseCampaign() {
      if (this.dialog || this.active) return;
      const { d, body, status } = this.modal("战役编辑器");
      d.classList.add("ce-scenarios");
      setStatus(status, "正在读取战役…");
      let templates;
      try {
        templates = await this.host.rpc("editor-campaigns", {});
      } catch (e) {
        setStatus(status, e.message, true);
        return;
      }
      if (!d.open) return;
      setStatus(status, "");
      const saved = templates.filter((t) => t.custom), blank = templates.filter((t) => t.blank && !t.custom), stock = templates.filter((t) => !t.blank && !t.custom), groups = /* @__PURE__ */ new Map();
      for (const t of stock) {
        const group = t.chapter || "其他战役";
        if (!groups.has(group)) groups.set(group, []);
        groups.get(group).push(t);
      }
      let type = saved.length ? "saved" : "stock";
      const tabs = make("div", "ce-choices"), list = make("div", "ce-scenario-list"), filter = make("div", "ce-choices");
      const search = textInput();
      search.type = "search";
      search.placeholder = "按战役名称筛选";
      search.setAttribute("aria-label", "查找战役");
      const chapters = choices([["", "全部章节"], ...Array.from(groups.keys(), (k) => [k, k])]);
      chapters.setAttribute("aria-label", "按章节筛选");
      const hint = make("p", "ce-note");
      const lock = (value) => {
        body.inert = value;
        d.oncancel = value ? (e) => e.preventDefault() : null;
        d.querySelector("header button").disabled = value;
      };
      const open = async (t) => {
        if (body.inert) return;
        lock(true);
        setStatus(status, "正在载入「" + t.name + "」…");
        try {
          const db = await loadCities(), r = await this.host.rpc("editor-open", { scenario: t.scenario, campaign: true });
          this.token = r.token;
          this.base = t;
          this.cities = db.maps;
          this.savedMap = null;
          this.options = r.options;
          this.owners = r.initialOwners;
          this.campaign = r.campaign;
          this.cell = null;
          this.unitId = null;
          this.move = null;
          this.dirty = false;
          this.folded = false;
          this.factionId = this.campaign.player;
          this.territoryOwner = this.campaign.player;
          this.territoryMode = "polygon";
          this.brushSize = 1;
          this.preview = /* @__PURE__ */ new Set();
          this.points = [];
          this.pickingBounds = false;
          this.tab = t.blank && !t.custom ? "bounds" : "building";
          this.read(r);
          this.mount();
          await this.host.show(this.view, true);
          if (this.tab === "bounds") this.startBounds();
          this.redraw();
          d.close();
        } catch (e) {
          if (this.token) {
            await this.host.rpc("editor-close", { token: this.token }).catch(() => {
            });
            this.clear();
            this.host.leave(true);
          }
          lock(false);
          setStatus(status, e.message, true);
        }
      };
      const play = async (t) => {
        if (body.inert) return;
        lock(true);
        setStatus(status, "正在进入战役…");
        try {
          await this.host.playCampaign(t.scenario);
          d.close();
        } catch (e) {
          setStatus(status, e.message, true);
          lock(false);
        }
      };
      const render = () => {
        for (const t of tabs.children) t.setAttribute("aria-pressed", String(type === t.dataset.tab));
        filter.hidden = type === "blank";
        chapters.hidden = type !== "stock";
        hint.textContent = type === "blank" ? "从空白地形开始，先选择战役范围，再分配领土和部队。" : type === "saved" ? "可继续编辑或直接游玩。开局将更新战役自动存档。" : "编辑内置战役会生成副本，原战役保持不变。";
        list.replaceChildren();
        list.classList.toggle("ce-blank-grid", type === "blank");
        const rows = type === "blank" ? blank : type === "saved" ? saved : stock;
        const q = search.value.trim().toLowerCase();
        let group;
        for (const row of rows) {
          if (type === "stock" && chapters.value && chapters.value !== row.chapter) continue;
          if (type !== "blank" && q && !row.name.toLowerCase().includes(q)) continue;
          const header = type === "stock" ? row.chapter : null;
          if (header && group !== header) {
            list.append(make("h3", "ce-group-title", header));
            group = header;
          }
          const line = make("div", "ce-scenario-row"), pick = btn("", () => open(row), "ce-open-scenario");
          pick.dataset.template = row.scenario;
          pick.setAttribute("aria-label", row.name);
          if (type === "blank") {
            const art = {
              europe: "tex_conquest_1793@2x",
              america: "tex_conquest_1775@2x",
              eastasia: "button_conquest_asia",
              atlaseaeast: "tex_conquest_east_asia_1805@2x",
              atlaseasouth: "tex_conquest_nanyang_1805@2x"
            }[row.map];
            if (art) {
              const img = make("img");
              img.alt = "";
              img.src = "/content/images/" + art + ".png";
              pick.append(img);
            }
          }
          pick.append(make("span", "ce-scenario-name", row.name), make("span", "ce-scenario-action", type === "blank" ? "新建" : "编辑"));
          line.append(pick);
          if (row.custom) line.append(btn("游玩", () => play(row), "ce-primary"));
          list.append(line);
        }
        if (!list.children.length) list.append(make("p", "ce-hint", type === "saved" && !saved.length ? "还没有保存的自定义战役。" : "没有找到符合条件的战役。"));
        list.scrollTop = 0;
      };
      for (const [id, title] of [["stock", "已有战役"], ["blank", "空白地图"], ["saved", "我的战役 · " + saved.length]]) {
        const b = btn(title, () => {
          type = id;
          search.value = "";
          chapters.value = "";
          render();
        });
        b.dataset.tab = id;
        tabs.append(b);
      }
      search.oninput = chapters.onchange = render;
      filter.append(chapters, search);
      body.append(tabs, hint, filter, list);
      render();
    }
    campaignReady() {
      const assigned = new Set(this.view.units.map((u) => u.owner));
      for (const cell of this.view.cells) if (cell.active && cell.buildingKind && cell.owner) assigned.add(cell.owner);
      const side = this.campaign.factions.find((f) => f.id === this.campaign.player);
      if (!side || !assigned.has(side.id) || !this.campaign.factions.some((f) => f.camp !== side.camp && f.camp !== 4 && assigned.has(f.id))) {
        this.info("请先给玩家和敌方分别部署部队或建筑，并在「势力」中检查所属阵营。", true);
        return false;
      }
      return true;
    }
    async launchSaved() {
      if (!this.savedMap || this.busy || this.dialog || this.observing || !this.campaignReady()) return;
      const launch = async () => {
        try {
          if (this.dirty) await this.writeMap(this.savedMap.name, { overwrite: true, mapId: this.savedMap.id });
          const token = this.token, id = this.savedMap.id;
          await this.host.rpc("editor-close", { token });
          this.clear();
          this.host.leave(true);
          await this.host.playCampaign(id);
        } catch (e) {
          if (this.active) this.info(e.message, true);
          else this.host.notice(e.message);
        }
      };
      if (!this.dirty) {
        await launch();
        return;
      }
      const { body, d } = this.modal("保存后试玩");
      body.append(
        make("p", "", "将修改保存到「" + this.savedMap.name + "」并开始游玩？"),
        actions(btn("返回编辑", () => d.close()), btn("保存并试玩", () => {
          d.close();
          launch();
        }, "ce-primary"))
      );
    }
    coord(index) {
      return index % this.view.width + ", " + Math.floor(index / this.view.width);
    }
    location(index) {
      const cell = this.view.cells[index];
      return ((cell == null ? void 0 : cell.name) || (cell == null ? void 0 : cell.geographyName) || "地格") + " (" + this.coord(index) + ")";
    }
    countryName(owner) {
      var _a;
      return ((_a = this.view.factions.find((f) => f.id === owner)) == null ? void 0 : _a.name) || "无主";
    }
    factionChoices(owner, clear = false) {
      const entries = this.view.factions.map((f) => [f.id, f.name + (f.id === this.campaign.player ? " · 玩家" : "")]);
      return choices(clear ? [...entries, ["", "清除归属"]] : entries, owner != null ? owner : "");
    }
    startBounds() {
      this.pickingBounds = true;
      this.pendingBox = { ...this.campaign.bounds };
      this.corners = [];
      this.host.boundsMode(true);
      this.host.render();
    }
    stopBounds() {
      if (!this.pickingBounds) return;
      this.pickingBounds = false;
      this.corners = [];
      this.pendingBox = null;
      this.host.boundsMode(false);
      this.host.render();
    }
    pickCorner(index) {
      const extent = this.campaign.extent;
      if (!inBox(index, extent, this.view.width)) {
        this.info("请在底图范围内选择地格。", true);
        return;
      }
      if (this.corners.length === 2) this.corners = [];
      this.corners.push(index);
      if (this.corners.length === 2) this.pendingBox = boxOf(this.corners[0], index, this.view.width);
      this.info("");
      this.redraw();
      this.host.render();
    }
    boundsPanel(pane) {
      const { bounds: b, extent } = this.campaign;
      pane.append(make("p", "ce-note", "当前范围　" + b.width + " × " + b.height + " 格 · 左上角 " + b.x + ", " + b.y));
      if (!this.pickingBounds) {
        pane.append(btn("重新划定范围", () => {
          this.startBounds();
          this.redraw();
        }, "ce-primary"));
        return;
      }
      const endX = extent.x + extent.width - 1, endY = extent.y + extent.height - 1;
      const x = numberField(0, extent.x, endX), y = numberField(0, extent.y, endY), w = numberField(1, 1, extent.width), h = numberField(1, 1, extent.height);
      const coords = make("div", "ce-coords");
      coords.append(field("左", x), field("上", y), field("宽", w), field("高", h));
      const apply = btn("应用范围", () => this.applyBox(), "ce-primary"), note = make("p", "ce-note");
      const update = () => {
        const box = this.pendingBox;
        note.textContent = this.corners.length === 1 ? "已选 " + this.coord(this.corners[0]) + "，请点对角的另一格。" : !box ? "坐标和宽高须在底图范围内。" : "在地图上依次点两个对角，或修改下面的坐标和宽高。";
        apply.disabled = !box || sameBox(b, box) || this.corners.length === 1;
        this.host.render();
      };
      const populate = (box) => {
        this.pendingBox = { ...box };
        x.value = box.x;
        y.value = box.y;
        w.value = box.width;
        h.value = box.height;
        update();
      };
      for (const input of [x, y, w, h]) input.oninput = () => {
        this.corners = [];
        const box = { x: Number(x.value), y: Number(y.value), width: Number(w.value), height: Number(h.value) };
        this.pendingBox = [x, y, w, h].every((i) => i.validity.valid) && box.x + box.width <= endX + 1 && box.y + box.height <= endY + 1 ? box : null;
        update();
      };
      populate(this.pendingBox || b);
      pane.append(note, coords, actions(btn("整个底图", () => {
        this.corners = [];
        populate(extent);
      }), btn("取消框选", () => {
        this.stopBounds();
        this.redraw();
      })), apply);
    }
    applyBox() {
      const box = this.pendingBox, width = this.view.width;
      if (!box || sameBox(box, this.campaign.bounds)) return;
      const first = box.y * width + box.x, last = (box.y + box.height - 1) * width + box.x + box.width - 1;
      const drop = (id) => !inBox(id, box, width);
      const outside = this.view.cells.filter((c, i) => c.active && drop(i));
      const save = async () => {
        await this.change({ op: "bounds", first, last, confirm: true }, () => {
          this.stopBounds();
          this.move = null;
          if (this.cell != null && drop(this.cell)) {
            this.cell = null;
            this.unitId = null;
          }
        });
      };
      if (!outside.length) {
        save();
        return;
      }
      const { body, d } = this.modal("确认战役范围");
      const sites = outside.filter((c) => c.buildingKind).length, units = this.view.units.filter((u) => drop(u.cell)).length;
      body.append(
        make("p", "", "保留 " + box.width + " × " + box.height + " 格。范围外的领地、" + sites + " 座建筑、" + units + " 支部队和关联事件可能被移除。目标点在范围外的部队将改为自主行动，原有解除条件保留。扩大范围不会自动恢复它们。"),
        actions(btn("重新选择", () => d.close()), btn("确认裁切", () => {
          d.close();
          save();
        }, "ce-danger"))
      );
    }
    paintSelection(draw, zoom) {
      if (!this.campaign || !this.view || this.observing) return;
      if (this.eventDraft) this.paintEventTrigger(draw, zoom);
      if (this.ai) {
        this.paintOrders(draw, zoom);
        return;
      }
      const { point, hex } = root.Ew4Battlefield, width = this.view.width;
      if (!this.pickingBounds && this.tab !== "territory") return;
      draw.save();
      draw.lineWidth = 1.8 / zoom;
      const outline = (points, closed) => {
        if (points.length < 2) return;
        draw.beginPath();
        draw.moveTo(points[0].x, points[0].y);
        for (const p of points.slice(1)) draw.lineTo(p.x, p.y);
        if (closed) draw.closePath();
        draw.strokeStyle = "#2a2118";
        draw.lineWidth = 3 / zoom;
        draw.stroke();
        draw.strokeStyle = "#ffdd75";
        draw.lineWidth = 1.6 / zoom;
        draw.stroke();
      };
      if (this.pickingBounds && this.pendingBox) {
        const box = this.pendingBox, x = box.x * 64 - 16, y = box.y * 54 - 48, w = box.width * 64, h = box.height * 54 + 6;
        draw.fillStyle = "#fee58e20";
        draw.fillRect(x, y, w, h);
        outline([{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }], true);
      } else if (this.tab === "territory") {
        draw.fillStyle = "#ffe58a87";
        for (const id of this.preview) {
          const p = point(id, width);
          hex(draw, p.x, p.y);
          draw.fill();
        }
        if (this.territoryMode === "polygon") outline(this.points.map((id) => point(id, width)), this.points.length >= 3);
      }
      const handles = this.pickingBounds ? this.corners : this.territoryMode === "polygon" ? this.points : [];
      for (const id of handles) {
        const p = point(id, width);
        draw.fillStyle = "#30251a";
        draw.fillRect(p.x - 5 / zoom, p.y - 5 / zoom, 10 / zoom, 10 / zoom);
        draw.fillStyle = "#fff2bd";
        draw.fillRect(p.x - 3 / zoom, p.y - 3 / zoom, 6 / zoom, 6 / zoom);
      }
      draw.restore();
    }
    canPaint(index) {
      const c = this.view.cells[index];
      return (c == null ? void 0 : c.active) && (!c.sea || c.buildingKind === "port") && c.geographyType !== "impassable_mountain" && c.geographyType !== "impassable_sea";
    }
    resetRegion() {
      this.preview.clear();
      this.points = [];
      this.cancelBrush();
      this.host.render();
    }
    enterTab(id, explicitUnit = null) {
      var _a;
      if (this.tab === id) return;
      this.stopBounds();
      this.resetRegion();
      this.dialogueDraft = null;
      this.ai = null;
      this.tab = id;
      this.info("");
      if (id === "orders") {
        const current = explicitUnit != null ? explicitUnit : this.view.units.find((u) => u.cell === this.cell && (!this.unitId || u.id === this.unitId) && u.owner !== this.campaign.player);
        this.ai = { filter: (explicitUnit == null ? void 0 : explicitUnit.owner) === this.campaign.player ? explicitUnit.owner : "", tool: "box", selected: [], picking: false };
        this.orderSelection(current ? [current] : []);
      }
      if (id === "bounds") this.startBounds();
      if (id === "faction") this.factionId = ((_a = this.view.cells[this.cell]) == null ? void 0 : _a.owner) || this.factionId;
      this.redraw();
    }
    pickRegion(index) {
      if (this.territoryMode === "polygon") {
        if (this.points.includes(index)) this.points = this.points.filter((i) => i !== index);
        else this.points.push(index);
        this.updatePolygon();
      } else if (this.territoryMode === "brush") this.paintBrush(index, !this.preview.has(index));
      else if (this.canPaint(index)) {
        if (this.preview.has(index)) this.preview.delete(index);
        else this.preview.add(index);
      } else this.info("仅可划归陆地与港口。", true);
      this.host.render();
    }
    updatePolygon() {
      this.preview.clear();
      if (this.points.length < 3) return;
      const points = this.points.map((id) => root.Ew4Battlefield.point(id, this.view.width));
      for (let i = 0; i < this.view.cells.length; i++) if (this.canPaint(i) && inPolygon(points, root.Ew4Battlefield.point(i, this.view.width))) this.preview.add(i);
    }
    paintBrush(index, add) {
      const { width, height } = this.view, visited = /* @__PURE__ */ new Set([index]);
      let ring = [index];
      for (let r = 1; r < this.brushSize; r++) {
        const next = [];
        for (const c of ring) for (let d = 0; d < 6; d++) {
          const k = root.Ew4Battlefield.neighbor(c, d, width, height);
          if (k >= 0 && !visited.has(k)) {
            visited.add(k);
            next.push(k);
          }
        }
        ring = next;
      }
      for (const i of visited) if (this.canPaint(i)) {
        if (add) this.preview.add(i);
        else this.preview.delete(i);
      }
    }
    brushInput(kind, e, pick) {
      var _a, _b;
      if (this.observing) return false;
      if (this.ai) return this.orderInput(kind, e, pick);
      if (this.tab !== "territory" || this.territoryMode !== "brush" || this.blockMap) return false;
      if (kind === "down") {
        if (this.brushStroke || e.button !== 0 || e.shiftKey) return false;
        const id = pick();
        if (!((_a = this.view.cells[id]) == null ? void 0 : _a.active)) return false;
        this.brushStroke = { id: e.pointerId, add: !this.preview.has(id), last: -1 };
        this.info("");
      }
      const stroke = this.brushStroke;
      if (!stroke || stroke.id !== e.pointerId) return false;
      const index = pick();
      if (index !== stroke.last && ((_b = this.view.cells[index]) == null ? void 0 : _b.active)) {
        this.paintBrush(index, stroke.add);
        stroke.last = index;
        this.cell = index;
        if (this.regionCount) this.regionCount.textContent = "选中 " + this.preview.size + " 格";
        this.host.render();
      }
      if (kind === "up") {
        this.cancelBrush();
        this.redraw();
      }
      return true;
    }
    cancelBrush() {
      var _a;
      this.brushStroke = null;
      if ((_a = this.ai) == null ? void 0 : _a.drag) {
        this.ai.drag = null;
        this.host.render();
      }
    }
    orderFor(id) {
      var _a, _b, _c;
      return (_c = (_a = this.campaign.orders) == null ? void 0 : _a.find((o) => o.unitId === id)) != null ? _c : (_b = this.campaign.nativeOrders) == null ? void 0 : _b.find((o) => o.unitId === id);
    }
    orderSummary(order) {
      const d = orderDefaults(order), parts = [];
      if (d.mode !== "free") {
        const until = [];
        if (d.release) until.push("第 " + d.release + " 回合");
        if (d.alert) until.push("敌近 " + d.alert + " 格");
        parts.push(orderModes[d.mode] + (until.length ? "（" + until.join(" 或 ") + "解除）" : ""));
      }
      if (d.task !== "auto" && d.target != null) {
        const level = d.task === "defend" ? d.radius + " 格" : orderStrengths[d.strength];
        parts.push(orderTasks[d.task] + " · " + this.location(d.target) + " · " + level);
      }
      return parts.join(" → ") || orderModes.free;
    }
    orderLabel(unit) {
      var _a;
      const id = (_a = this.grades[unit.id]) == null ? void 0 : _a.id, person = id != null && this.options.commanders.find((c) => c.id === id);
      return (person ? person.name + " · " : "") + this.unitName(unit) + " (" + this.coord(unit.cell) + ")";
    }
    orderSelection(units, keepDraft = false) {
      const ai = this.ai;
      ai.selected = units;
      ai.picking = false;
      ai.drag = null;
      this.cell = units.length === 1 ? units[0].cell : null;
      this.unitId = units.length === 1 ? units[0].id : null;
      if (!ai.action && (!units.length || !keepDraft || !ai.edited)) {
        ai.draft = orderDefaults(units.length ? this.orderFor(units[0].id) : null);
        ai.edited = false;
      }
      this.info("");
      this.host.render();
    }
    orderEligible(u) {
      var _a;
      if ((_a = this.ai.excluded) == null ? void 0 : _a.has(u.id)) return false;
      return this.ai.filter ? u.owner === this.ai.filter : !!this.ai.action || u.owner !== this.campaign.player;
    }
    selectOrders(units, how) {
      const ai = this.ai;
      const available = units.filter((u) => this.orderEligible(u));
      if (!available.length) {
        if (units.some((u) => {
          var _a;
          return (_a = ai.excluded) == null ? void 0 : _a.has(u.id);
        })) {
          this.info("选中部队已有本事件的其他指令，不能重复下令。", true);
          return;
        }
        this.info(!units.length ? "未选中部队。" : ai.filter ? "选区内没有指定势力的部队。" : "默认跳过玩家部队，可在「选择势力」中单独指定玩家。", true);
        return;
      }
      const prior = how === "replace" ? [] : ai.selected;
      const apply = (group) => {
        const chosen = new Map(prior.map((u) => [u.id, u]));
        for (const u of group) {
          if (how === "toggle" && chosen.has(u.id)) chosen.delete(u.id);
          else chosen.set(u.id, u);
        }
        this.orderSelection([...chosen.values()], prior.length > 0);
        this.folded = false;
        this.redraw();
      };
      if (prior.length) {
        const same = available.filter((u) => u.owner === prior[0].owner);
        if (!same.length) {
          this.info("只能批量设置同一势力。请先清空选择，或重新框选。", true);
          return;
        }
        apply(same);
        return;
      }
      const owners = new Set(available.map((u) => u.owner));
      if (owners.size === 1) {
        apply(available);
        return;
      }
      const { body, d } = this.modal("选择一个势力");
      body.append(make("p", "ce-note", "选区内有多个势力，只会选中下方指定的部队。"));
      for (const owner of owners) {
        const group = available.filter((u) => u.owner === owner);
        body.append(btn(this.countryName(owner) + " · " + group.length + " 支", () => {
          d.close();
          apply(group);
        }));
      }
    }
    pickOrder(cell, unitId) {
      const ai = this.ai;
      if (ai.picking) {
        ai.draft.target = cell;
        ai.picking = false;
        ai.edited = true;
        this.folded = false;
        this.info(ai.action ? "目标已选定，请确认指令。" : "已选目标，点击「应用行为」生效。");
        this.redraw();
        this.host.render();
        return;
      }
      const at = this.view.units.filter((u) => u.cell === cell && (!unitId || u.id === unitId));
      const how = ai.tool === "single" ? "replace" : "toggle";
      if (at.length > 1) {
        const { body, d } = this.modal("选择部队");
        for (const u of at) {
          const pick = btn(this.eventUnit(u), () => {
            d.close();
            this.selectOrders([u], how);
          });
          pick.disabled = !this.orderEligible(u);
          body.append(pick);
        }
      } else this.selectOrders(at, how);
    }
    // Use full map coordinates so cropping and zooming do not shift the selection.
    orderInput(kind, e, pick) {
      const ai = this.ai;
      if (!ai || ai.tool !== "box" || ai.picking || this.blockMap) return false;
      if (kind === "down") {
        if (e.button !== 0 || e.shiftKey || e.isPrimary === false) return false;
        const start = pick();
        if (start < 0) return false;
        ai.drag = { id: e.pointerId, start, append: e.ctrlKey || e.metaKey };
        this.info("");
      }
      const drag = ai.drag;
      if (!drag || drag.id !== e.pointerId) return false;
      const end = pick();
      if (end >= 0 && drag.end !== end) {
        drag.end = end;
        drag.box = boxOf(drag.start, end, this.view.width);
        drag.units = this.view.units.filter((u) => inBox(u.cell, drag.box, this.view.width));
        this.host.render();
      }
      if (kind === "up") {
        this.cancelBrush();
        if (drag.start === drag.end) this.pickOrder(drag.start);
        else this.selectOrders(drag.units, drag.append ? "add" : "replace");
      }
      return true;
    }
    paintArea(draw, center, radius, color) {
      var _a;
      const { point, hex, neighbor } = root.Ew4Battlefield, { width, height } = this.view;
      const area = /* @__PURE__ */ new Set([center]);
      let ring = [center];
      for (let r = 0; r < radius; r++) {
        const next = [];
        for (const i of ring) for (let dir = 0; dir < 6; dir++) {
          const id = neighbor(i, dir, width, height);
          if (id >= 0 && !area.has(id)) {
            area.add(id);
            next.push(id);
          }
        }
        ring = next;
      }
      draw.fillStyle = color;
      for (const id of area) if ((_a = this.view.cells[id]) == null ? void 0 : _a.active) {
        const q = point(id, width);
        hex(draw, q.x, q.y);
        draw.fill();
      }
    }
    paintEventTrigger(draw, zoom) {
      var _a, _b;
      const { row } = this.eventDraft;
      const center = row.unitId ? (_a = this.view.units.find((u) => u.id === row.unitId)) == null ? void 0 : _a.cell : row.cell;
      if (center == null || !((_b = this.view.cells[center]) == null ? void 0 : _b.active)) return;
      const { point, hex } = root.Ew4Battlefield, p = point(center, this.view.width);
      draw.save();
      if (row.trigger === "enter") this.paintArea(draw, center, row.radius, "#ff9e713a");
      hex(draw, p.x, p.y);
      draw.strokeStyle = "#4c2418";
      draw.lineWidth = 4 / zoom;
      draw.stroke();
      draw.strokeStyle = "#ffad80";
      draw.lineWidth = 2.2 / zoom;
      draw.stroke();
      draw.restore();
    }
    paintOrders(draw, zoom) {
      var _a, _b;
      const ai = this.ai;
      if (!ai) return;
      const { point, hex } = root.Ew4Battlefield, width = this.view.width;
      const pos = (i) => point(i, width), d = ai.draft;
      const stroke = (color, size) => {
        draw.strokeStyle = "#332918";
        draw.lineWidth = (size + 1.8) / zoom;
        draw.stroke();
        draw.strokeStyle = color;
        draw.lineWidth = size / zoom;
        draw.stroke();
      };
      const selected = new Set(ai.selected.map((u) => u.id)), marked = new Set((_a = this.campaign.orders) == null ? void 0 : _a.map((o) => o.unitId));
      draw.save();
      for (const u of this.view.units) {
        if (!selected.has(u.id) && !marked.has(u.id)) continue;
        const p = pos(u.cell);
        if (selected.has(u.id)) {
          hex(draw, p.x, p.y);
          stroke("#ffe38d", 2.2);
        } else {
          draw.fillStyle = "#142c2a";
          draw.fillRect(p.x - 4 / zoom, p.y - 25 - 4 / zoom, 8 / zoom, 8 / zoom);
          draw.fillStyle = "#82e1cf";
          draw.fillRect(p.x - 2.5 / zoom, p.y - 25 - 2.5 / zoom, 5 / zoom, 5 / zoom);
        }
      }
      if (ai.selected.length && d.task !== "auto" && d.target != null) {
        const p = pos(d.target);
        if (d.task === "defend") {
          this.paintArea(draw, d.target, d.radius, "#83eddb44");
        } else {
          const centre = { x: 0, y: 0 };
          for (const u of ai.selected) {
            const q = pos(u.cell);
            centre.x += q.x / ai.selected.length;
            centre.y += q.y / ai.selected.length;
          }
          const angle = Math.atan2(p.y - centre.y, p.x - centre.x);
          if (Math.hypot(p.x - centre.x, p.y - centre.y) > 40) {
            draw.beginPath();
            draw.moveTo(centre.x, centre.y);
            draw.lineTo(p.x, p.y);
            for (const offset of [-0.5, 0.5]) {
              draw.moveTo(p.x, p.y);
              draw.lineTo(p.x - 12 * Math.cos(angle + offset) / zoom, p.y - 12 * Math.sin(angle + offset) / zoom);
            }
            stroke("#98f1e5", 1.5);
          }
        }
        hex(draw, p.x, p.y);
        stroke("#86efdc", 2.5);
      }
      if ((_b = ai.drag) == null ? void 0 : _b.box) {
        const { x, y, width: w, height: h } = ai.drag.box, l = x * 64 - 16, t = y * 54 - 48;
        draw.fillStyle = "#f4dc7727";
        draw.fillRect(l, t, w * 64, h * 54 + 6);
        draw.beginPath();
        draw.moveTo(l, t);
        draw.lineTo(l + w * 64, t);
        draw.lineTo(l + w * 64, t + h * 54 + 6);
        draw.lineTo(l, t + h * 54 + 6);
        draw.lineTo(l, t);
        stroke("#ffe796", 1.5);
        draw.fillStyle = "#ffe6836b";
        for (const u of ai.drag.units) if (this.orderEligible(u)) {
          const p = pos(u.cell);
          hex(draw, p.x, p.y);
          draw.fill();
        }
      }
      draw.restore();
    }
    orderPanel(pane) {
      var _a, _b;
      const ai = this.ai, d = ai.draft, units = ai.selected;
      pane.classList.add("ce-order-panel");
      const countries = new Set(this.view.units.map((u) => u.owner));
      const filter = choices([["", ai.action ? "全部势力 · 含玩家" : "自动识别 · 跳过玩家"], ...this.view.factions.filter((f) => countries.has(f.id)).map((f) => [f.id, f.name + (f.id === this.campaign.player ? " · 玩家" : "")])], ai.filter);
      filter.onchange = () => {
        ai.filter = filter.value;
        this.orderSelection([]);
        this.redraw();
      };
      const tools = make("div", "ce-choices");
      for (const [id, title] of [["single", "单选"], ["point", "多选"], ["box", "框选"]]) {
        const b = btn(title, () => {
          ai.tool = id;
          ai.picking = false;
          this.info("");
          this.redraw();
        });
        b.setAttribute("aria-pressed", String(ai.tool === id));
        tools.append(b);
      }
      pane.append(field("选择势力", filter), tools);
      const hint = ai.tool === "box" ? "拖动框选，点部队可增减。Ctrl 追加框选，Shift 拖动地图。" : ai.tool === "point" ? "逐个点选同一势力的部队，再点一次可取消。" : "点选一支部队查看或更改行为。";
      if (!units.length) {
        pane.append(make("p", "ce-note", hint), make("p", "ce-note", "金色边框为选中部队，青色方点表示已设置 AI 行为。"));
        if (!ai.action && ((_a = this.campaign.orders) == null ? void 0 : _a.length)) {
          const listing = make("details", "ce-order-list");
          listing.append(make("summary", "", "已设置行为 · " + this.campaign.orders.length + " 支"));
          for (const u of this.view.units) {
            const order = this.campaign.orders.find((o) => o.unitId === u.id);
            if (!order) continue;
            listing.append(btn(this.eventUnit(u) + "\n" + this.orderSummary(order), () => {
              ai.filter = u.owner;
              this.orderSelection([u]);
              this.redraw();
            }));
          }
          pane.append(listing);
        }
        return;
      }
      const head = make("div", "ce-order-heading");
      head.append(
        make("strong", "ce-region-count", this.countryName(units[0].owner) + " · 已选 " + units.length + " 支"),
        btn("清空选择", () => {
          this.orderSelection([]);
          this.redraw();
        }, "ce-plain")
      );
      pane.append(head);
      if (units.length === 1) {
        const u = units[0], custom = (_b = this.campaign.orders) == null ? void 0 : _b.some((o) => o.unitId === u.id);
        const status = make("p", "ce-note ce-order-caption");
        status.append(make("span", "", this.orderLabel(u)), make("span", "", (custom ? "已设置 · " : "原行为 · ") + this.orderSummary(this.orderFor(u.id))));
        pane.append(status);
      } else {
        const list = make("details", "ce-order-list");
        const mixed = new Set(units.map((u) => this.orderSummary(this.orderFor(u.id)))).size > 1;
        list.append(make("summary", "", mixed ? "已有不同行为，应用后统一设置" : "查看或移除选中部队"));
        for (const u of units) {
          const row = make("div", "ce-order-item"), info = make("div");
          info.append(make("div", "", this.orderLabel(u)), make("small", "", this.orderSummary(this.orderFor(u.id))));
          const drop = btn("×", () => {
            this.orderSelection(units.filter((a) => a.id !== u.id), true);
            this.redraw();
          });
          drop.setAttribute("aria-label", "从选区移除 " + this.orderLabel(u));
          row.append(info, drop);
          list.append(row);
        }
        pane.append(list);
      }
      if (units[0].owner === this.campaign.player) pane.append(make("p", "ce-note", "已选择玩家部队。行为设置只在 AI 控制时生效。"));
      if (ai.action) {
        this.eventActionPanel(pane, hint);
        return;
      }
      const form = make("form", "ce-order-form");
      const reset = btn("恢复原行为", () => this.writeOrders(true));
      const edited = () => {
        ai.edited = true;
        reset.disabled = false;
      };
      const change = (key, value) => {
        d[key] = value;
        ai.edited = true;
        ai.picking = false;
        this.info("");
        this.redraw();
        this.host.render();
      };
      const mode = choices(Object.entries(orderModes), d.mode);
      mode.onchange = () => change("mode", mode.value);
      form.append(field("初始行为", mode));
      if (d.mode !== "free") {
        const release = numberField(d.release, 0, 999), alert = choices([[0, "关闭"], ...Array.from({ length: 6 }, (_, i) => [i + 1, i + 1 + " 格"])], d.alert);
        release.oninput = () => {
          d.release = release.value === "" ? "" : Number(release.value);
          edited();
        };
        alert.onchange = () => {
          d.alert = Number(alert.value);
          edited();
        };
        const conditions = make("div", "ce-order-conditions");
        conditions.append(field("解除回合", release), field("警戒半径", alert));
        form.append(conditions, make("p", "ce-note", (d.mode === "guard" ? "驻守可主动攻击。" : "待命时只反击。") + "到指定回合或敌军进入警戒范围即解除。回合填 0 则不按时间解除，警戒也关闭时将一直保持。"));
      }
      const task = choices(Object.entries(orderTasks), d.task);
      task.onchange = () => change("task", task.value);
      form.append(field(d.mode === "free" ? "行动目标" : "解除后", task));
      this.orderTarget(form, change, edited);
      const apply = make("button", "ce-primary", "应用行为");
      apply.type = "submit";
      reset.disabled = !units.some((u) => {
        var _a2;
        return (_a2 = this.campaign.orders) == null ? void 0 : _a2.some((o) => o.unitId === u.id);
      }) && !ai.edited;
      form.onsubmit = (e) => {
        e.preventDefault();
        this.writeOrders(false);
      };
      form.append(actions(reset, apply));
      pane.append(form, make("p", "ce-note", hint));
    }
    orderTarget(form, change, edited) {
      const ai = this.ai, d = ai.draft;
      if (d.task !== "auto") {
        const line = make("div", "ce-order-target");
        const pick = btn(ai.picking ? "取消选取" : "地图选取", () => {
          ai.picking = !ai.picking;
          this.info(ai.picking ? "请在地图上点击目标格。" : "");
          this.redraw();
        }, ai.picking ? "ce-primary" : "");
        line.append(make("span", "", ai.picking ? "点击地图指定目标" : d.target == null ? "尚未选定目标" : this.location(d.target)), pick);
        form.append(line);
        if (d.task === "advance") {
          const strength = choices([[1, "弱"], [2, "中"], [3, "强"]], d.strength);
          strength.onchange = () => {
            d.strength = Number(strength.value);
            edited();
          };
          form.append(field("倾向强度", strength), make("p", "ce-note", ai.action ? eventHelp.advance : "优先考虑往该方向推进，仍可沿途交战和绕行。"));
        } else {
          const radius = choices([[0, "只守该格"], ...Array.from({ length: 6 }, (_, i) => [i + 1, i + 1 + " 格"])], d.radius);
          radius.onchange = () => change("radius", Number(radius.value));
          form.append(field("防守半径", radius));
        }
      }
    }
    async writeOrders(reset) {
      const ai = this.ai, d = ai.draft;
      if (!ai.selected.length || this.busy) return;
      const units = ai.selected.map((u) => u.id);
      const payload = { op: "aiOrders", units };
      if (reset) payload.reset = true;
      else {
        if (d.task !== "auto" && d.target == null) {
          this.info("请先在地图上选取目标地格。", true);
          return;
        }
        if (d.mode !== "free" && !d.release && !d.alert && d.task !== "auto") {
          this.info("请填写解除回合或打开警戒，才能执行后续任务。", true);
          return;
        }
        Object.assign(payload, d, {
          release: d.mode === "free" ? 0 : d.release,
          alert: d.mode === "free" ? 0 : d.alert,
          target: d.task === "auto" ? null : d.target,
          strength: d.task === "advance" ? d.strength : 2,
          radius: d.task === "defend" ? d.radius : 3
        });
      }
      if (await this.change(payload, () => {
        if (this.ai === ai) this.orderSelection(this.view.units.filter((u) => units.includes(u.id)));
      }))
        this.info(units.length + " 支部队" + (reset ? "已恢复原行为。" : "已应用 AI 行为。"));
    }
    regionPanel(pane) {
      const owner = this.factionChoices(this.territoryOwner, true);
      owner.onchange = () => {
        this.territoryOwner = owner.value;
        this.redraw();
      };
      const modes = make("div", "ce-choices");
      for (const [id, title] of [["polygon", "圈地"], ["point", "点选"], ["brush", "笔刷"]]) {
        const b = btn(title, () => {
          if (this.territoryMode !== id) {
            this.resetRegion();
            this.territoryMode = id;
            this.redraw();
          }
        });
        b.setAttribute("aria-pressed", String(id === this.territoryMode));
        modes.append(b);
      }
      pane.append(field("领地归属", owner), modes);
      const polygon = this.territoryMode === "polygon";
      if (polygon) pane.append(make("p", "ce-note", "依次点击至少三个角点，自动圈选其间陆地和港口。再次点击角点可移除。"));
      else if (this.territoryMode === "brush") {
        const radius = choices([[1, "单格"], [2, "一圈"], [3, "两圈"], [4, "三圈"]], this.brushSize);
        radius.onchange = () => {
          this.brushSize = Number(radius.value);
        };
        pane.append(field("笔刷大小", radius), make("p", "ce-note", "按住拖动涂选。由选中格起笔可擦除，按 Shift 拖动地图。"));
      } else pane.append(make("p", "ce-note", "连续点击地块加入选区，再点一次可移除。"));
      this.regionCount = make("strong", "ce-region-count", (polygon ? this.points.length + " 个角点 · " : "") + "选中 " + this.preview.size + " 格");
      const clear = btn("清空选区", () => {
        this.resetRegion();
        this.redraw();
      });
      clear.disabled = !this.preview.size && !this.points.length;
      const undo = btn("撤销角点", () => {
        this.points.pop();
        this.updatePolygon();
        this.redraw();
        this.host.render();
      });
      undo.disabled = !this.points.length;
      const apply = btn(this.territoryOwner ? "划归" + this.countryName(this.territoryOwner) : "清除地块归属", () => {
        const cells = Array.from(this.preview);
        if (cells.length) this.change({ op: "territory", owner: this.territoryOwner || null, cells }, () => this.resetRegion());
      }, "ce-primary");
      apply.disabled = !this.preview.size;
      pane.append(this.regionCount, actions(...polygon ? [undo, clear] : [clear]), apply);
      const conflicts = this.view.units.filter((u) => this.preview.has(u.cell) && u.owner !== this.territoryOwner);
      if (conflicts.length) pane.append(make("p", "ce-note", "选区有 " + conflicts.length + " 支其他势力的驻军。请先移走驻军，或缩小选区。"));
    }
    nationalFoodPanel(pane) {
      if (!this.openingFood) {
        pane.append(make("p", "ce-note", this.canReset ? "还原开局后可设置国家粮。" : "仅第 1 回合的开局地图可设置国家粮。"));
        return;
      }
      const factions = this.view.factions;
      const selected = factions.find((f) => f.id === this.foodOwner) || factions.find((f) => f.id === this.view.playerFaction) || factions[0];
      if (!selected) {
        pane.append(make("p", "ce-note", "未找到可用势力。"));
        return;
      }
      const owner = choices(namedItems(factions), selected.id);
      owner.onchange = () => {
        this.foodOwner = owner.value;
        this.info("");
        this.redraw();
      };
      const identity = make("div", "ce-nation");
      identity.append(this.host.flag(selected.country, 28, 18, selected), field("编辑势力", owner));
      const original = this.openingFood[selected.id], food = numberField(original);
      const form = make("form", "ce-nation-form"), submit = make("button", "ce-primary", "应用设置");
      food.name = "food";
      submit.type = "submit";
      form.onsubmit = (e) => {
        e.preventDefault();
        if (+food.value === original) {
          this.info("当前设置已应用。");
          return;
        }
        this.change({ op: "setNationalFood", owner: selected.id, food: +food.value });
      };
      form.append(field("初始国家粮", food), make("p", "ce-note", "各国分别设置。部队随身口粮和地方存粮单独计算。"), submit);
      pane.append(identity, form);
    }
    factionPanel(pane) {
      const { factions, player } = this.campaign;
      const f = factions.find((a) => a.id === this.factionId) || factions.find((a) => a.id === player) || factions[0];
      if (!f) {
        pane.append(make("p", "ce-hint", "未找到可用势力。"));
        return;
      }
      const owner = this.factionChoices(f.id), camp = choices([[1, "第一阵营"], [2, "第二阵营"], [3, "第三阵营"], [4, "中立"]], f.camp);
      const faction = this.view.factions.find((a) => a.id === f.id);
      owner.onchange = () => {
        this.factionId = owner.value;
        this.redraw();
      };
      const identity = make("div", "ce-nation");
      if (faction) identity.append(this.host.flag(faction.country, 28, 18, faction));
      identity.append(field("编辑势力", owner));
      pane.append(identity);
      const human = make("input");
      human.type = "checkbox";
      human.checked = player === f.id;
      const money = numberField(f.money), industry = numberField(f.industry), food = numberField(f.food);
      const sync = () => {
        if (camp.value === "4") human.checked = false;
        human.disabled = camp.value === "4" || f.id === player;
        if (f.id === player && camp.value !== "4") human.checked = true;
      };
      camp.onchange = sync;
      sync();
      const form = make("form", "ce-nation-form"), submit = make("button", "ce-primary", "应用设置");
      submit.type = "submit";
      form.onsubmit = async (e) => {
        e.preventDefault();
        if (f.id === player && camp.value === "4") {
          this.info("请先选定其他玩家势力。", true);
          return;
        }
        const resourceChange = f.money !== +money.value || f.industry !== +industry.value || f.food !== +food.value;
        const campChange = f.camp !== +camp.value || human.checked !== (player === f.id);
        if (!resourceChange && !campChange) {
          this.info("当前设置已应用。");
          return;
        }
        if (campChange && !await this.change({ op: "faction", owner: f.id, camp: +camp.value, player: human.checked })) return;
        if (resourceChange) await this.change({ op: "resources", owner: f.id, money: +money.value, industry: +industry.value, food: +food.value });
      };
      form.append(
        field("所属阵营", camp),
        field("玩家控制", human),
        make("h4", "", "初始资源"),
        field("金钱", money),
        field("工业", industry),
        field("国家粮", food),
        make("p", "ce-note", "部队随身口粮和地方存粮单独计算。"),
        submit
      );
      pane.append(form, btn("编辑胜利回合", () => this.timingForm()));
    }
    campaignForm(title, submitText) {
      const { d, body, status } = this.modal(title);
      const form = make("form", "ce-dialogue-form"), save = make("button", "ce-primary", submitText);
      save.type = "submit";
      body.append(form);
      const apply = async (payload) => {
        if (this.busy) return;
        const close = d.querySelector("header button");
        body.inert = close.disabled = save.disabled = true;
        d.oncancel = (e) => e.preventDefault();
        if (await this.change(payload)) d.close();
        else {
          body.inert = close.disabled = save.disabled = false;
          d.oncancel = null;
          setStatus(status, this.status.textContent, true);
        }
      };
      return { form, save, status, apply };
    }
    timingForm() {
      const { five, limit } = this.campaign;
      const { form, save, status, apply } = this.campaignForm("胜利回合", "应用回合设置");
      const star = numberField(five, 1, 999), end = numberField(limit, 1, 999);
      const note = make("p", "ce-note");
      const sync = () => {
        var _a;
        const past = [...this.campaign.dialogues, ...(_a = this.campaign.aiEvents) != null ? _a : []].filter((e) => e.trigger === "round" && e.round > +end.value).length;
        star.max = String(+end.value || 999);
        setStatus(note, +star.value > +end.value ? "五星回合不能超过最晚获胜回合。" : past ? past + " 条事件或对话超出时限。设置会保留，但本关无法触发。" : "最晚获胜回合仍能取胜，逾期判负。两个回合数均可设为 1 至 999。", !!past || +star.value > +end.value);
      };
      star.oninput = end.oninput = sync;
      sync();
      form.append(field("五星回合", star), field("最晚获胜回合", end), note, save);
      form.onsubmit = (e) => {
        e.preventDefault();
        if (+star.value > +end.value) {
          setStatus(status, "五星回合不能超过最晚获胜回合。", true);
          return;
        }
        apply({ op: "timing", five: +star.value, limit: +end.value });
      };
    }
    briefingForm() {
      var _a, _b, _c;
      const report = (_b = this.campaign.briefing) != null ? _b : { commander: (_a = this.campaign.dialogues.find((e) => e.trigger === "opening")) == null ? void 0 : _a.commander, text: "" };
      const { form, save, apply } = this.campaignForm("开场战报", "应用战报");
      const actors = this.options.commanders, items = speakerItems(actors, report.commander);
      const speaker = choices([["", "不显示头像"], ...items], (_c = report.commander) != null ? _c : "");
      const identity = make("div", "ce-nation"), image = make("div", "ce-report-face");
      const sync = () => {
        const actor = actors.find((c) => String(c.id) === speaker.value);
        image.replaceChildren();
        if (actor == null ? void 0 : actor.portrait) image.append(this.host.portrait(actor.portrait + ".png"));
        image.hidden = !image.childElementCount;
      };
      speaker.onchange = sync;
      sync();
      identity.append(image, field("战报头像", speaker));
      const text = make("textarea");
      text.maxLength = 1e3;
      text.rows = 6;
      text.value = report.text || "";
      text.placeholder = "输入战报正文，留空仅显示任务目标";
      const row = field("战报正文", text);
      row.classList.add("ce-field-text");
      form.append(identity, row, make("p", "ce-note", "任务目标和回合限制自动附在战报下方。关闭战报后，按顺序播放开局对话。"), save);
      form.onsubmit = (e) => {
        e.preventDefault();
        apply({ op: "briefing", text: text.value.trim(), commander: speaker.value === "" ? null : Number(speaker.value) });
      };
    }
    objectivePanel(pane, cell) {
      pane.append(
        make("strong", "ce-region-count", "五星 ≤ " + this.campaign.five + " 回合 · 最晚第 " + this.campaign.limit + " 回合获胜"),
        btn("编辑胜利回合", () => this.timingForm()),
        make("h4", "", "红圈目标")
      );
      const markedCells = this.view.cells.filter((c) => c.active && c.objective).length;
      const markedUnits = this.view.units.filter((u) => u.objective).length;
      const camps = new Map(this.campaign.factions.map((f) => [f.id, f.camp])), team = camps.get(this.campaign.player);
      const marks = [...this.view.cells.filter((c) => c.active && c.objective), ...this.view.units.filter((u) => u.objective)];
      const defend = marks.some((t) => camps.get(t.owner) === team), invalid = marks.some((t) => !camps.has(t.owner) || camps.get(t.owner) === 4);
      const capture = marks.some((t) => camps.get(t.owner) !== team && camps.get(t.owner) !== 4);
      const win = (defend ? "保住至少一个己方红圈，同时" : "") + (capture ? "占领全部敌方红圈据点并击溃标记敌军。" : "消灭全部敌军。");
      pane.append(make("strong", "ce-region-count", markedCells + " 处据点 · " + markedUnits + " 支部队"), make("p", "ce-note", win));
      if (invalid) pane.append(make("p", "ce-note", "请在试玩前移除中立或无主红圈，或改由参战势力控制。"));
      const targets = [];
      if ((cell == null ? void 0 : cell.objective) || (cell == null ? void 0 : cell.owner) && cell.buildingKind)
        targets.push({ label: cell.name || kindNames[cell.buildingKind] || "地格", owner: cell.owner, marked: cell.objective, unit: null });
      for (const u of this.view.units.filter((u2) => u2.cell === this.cell))
        targets.push({ label: this.unitName(u), owner: u.owner, marked: u.objective, unit: u.id });
      if (!targets.length) pane.append(make("p", "ce-hint", "在地图上选择有归属的建筑或部队。"));
      for (const t of targets) {
        const line = make("div", "ce-objective");
        line.append(make("span", "", this.countryName(t.owner) + " · " + t.label), btn(t.marked ? "取消红圈" : "标为红圈", () => {
          this.change({ op: "objective", cell: this.cell, unit: t.unit, value: !t.marked });
        }, t.marked ? "ce-danger" : "ce-primary"));
        pane.append(line);
      }
    }
    entryActions(rows, i, write, title, description) {
      const move = (delta) => {
        const next = rows.slice();
        next.splice(i, 1);
        next.splice(i + delta, 0, rows[i]);
        write(next);
      };
      const up = btn("上移", () => move(-1), "ce-plain"), down = btn("下移", () => move(1), "ce-plain");
      up.disabled = !i;
      down.disabled = i === rows.length - 1;
      const remove = btn("删除", () => {
        const { d, body } = this.modal(title);
        body.append(...description(), actions(
          btn("取消", () => d.close()),
          btn(title, () => {
            d.close();
            write(rows.filter((_, j) => j !== i));
          }, "ce-danger")
        ));
      }, "ce-danger");
      return actions(up, down, remove);
    }
    async saveEntry({ d, body, status }, rows, index, updated, write) {
      const all = rows.slice();
      if (index < 0) all.push(updated);
      else all[index] = updated;
      const close = d.querySelector("header button");
      body.inert = true;
      d.oncancel = (event) => event.preventDefault();
      close.disabled = true;
      if (await write(all)) d.close();
      else {
        body.inert = false;
        d.oncancel = null;
        close.disabled = false;
        setStatus(status, this.status.textContent, true);
      }
    }
    writeEvents(events) {
      return this.change({ op: "aiEvents", events });
    }
    eventUnit(u) {
      return this.countryName(u.owner) + " · " + this.orderLabel(u);
    }
    eventLabel(row) {
      const unit = row.unitId && this.view.units.find((u) => u.id === row.unitId);
      const place = unit ? this.eventUnit(unit) : row.cell != null && row.cell >= 0 ? this.location(row.cell) : "未指定";
      const team = this.countryName(row.owner) + (row.camp ? "阵营" : "");
      switch (row.trigger) {
        case "opening":
        case "victory":
          return eventTriggers[row.trigger];
        case "round":
          return "第 " + row.round + " 回合开始";
        case "remaining":
          return team + "剩余红圈 ≤ " + row.count;
        case "enter":
          return team + "的敌军进入 " + place + " 周围 " + row.radius + " 格";
        case "objective":
          return "失去红圈 · " + place;
        case "destroy":
          return place + " 被击溃";
        default:
          return eventTriggers[row.trigger] + " · " + place;
      }
    }
    groupLabel(group) {
      if (changesMorale(group)) return this.countryName(group.owner) + " → " + moraleEffects[group.action];
      const first = this.view.units.find((u) => u.id === group.units[0]);
      const target = group.units.length === 1 && first ? this.eventUnit(first) : this.countryName(first == null ? void 0 : first.owner) + " · " + group.units.length + " 支";
      let task = eventActions[group.action];
      if (group.action === "advance") task += " · " + this.location(group.target) + "（" + orderStrengths[group.strength] + "）";
      if (group.action === "defend") task += " · " + this.location(group.target) + "（" + group.radius + " 格）";
      return target + " → " + task;
    }
    eventPanel(pane) {
      var _a;
      const events = (_a = this.campaign.aiEvents) != null ? _a : [], add = btn("新增事件", () => this.eventForm(-1), "ce-primary");
      add.disabled = events.length >= 256;
      if (add.disabled) add.title = "每关最多设置 256 个行为事件";
      const talk = btn("新增对话", () => this.dialogueForm(-1));
      talk.disabled = this.campaign.dialogues.length >= 256;
      pane.append(
        btn("开场战报", () => this.briefingForm()),
        actions(add, talk),
        make("p", "ce-note", "开局和胜利后均可添加将领对话。胜利对白结束后进入结算。"),
        make("strong", "ce-region-count", "行为事件 · " + events.length)
      );
      if (!events.length) pane.append(make("p", "ce-note", "可为任意势力设置部队指令、全体士气变化或对话。"));
      else pane.append(make("p", "ce-note", "点击事件修改。同一时刻多条行动指令影响同一部队时，靠后的指令优先。"));
      events.forEach((row, i) => {
        var _a2;
        const card = make("section", "ce-speech ce-event-card"), edit = btn("", () => this.eventForm(i), "ce-edit-speech");
        const summary = row.groups.length ? row.groups.length + " 项效果" + (row.speech ? " · 含对话" : "") : "仅对话";
        edit.append(
          make("small", "", i + 1 + " · " + (row.repeat ? "重复触发" : "仅触发一次") + " · " + summary),
          make("strong", "", this.eventLabel(row)),
          make("span", "", row.groups.map((g) => this.groupLabel(g)).join("\n") || ((_a2 = row.speech) == null ? void 0 : _a2.text))
        );
        card.append(edit, this.entryActions(
          events,
          i,
          (next) => this.writeEvents(next),
          "删除事件",
          () => [make("p", "", "确认删除「" + this.eventLabel(row) + "」及关联指令和对话？")]
        ));
        pane.append(card);
      });
      pane.append(make("strong", "ce-region-count", "独立对话"));
      this.dialoguePanel(pane);
    }
    eventPickHint(row) {
      if (row.trigger === "objective") return "在地图上点选标有红圈的据点或部队。";
      if (row.trigger === "destroy") return "在地图上点选部队，可以选择未标红圈的部队。";
      if (row.trigger === "enter") return "点击地图指定检测区域的中心。";
      return row.trigger === "capture" ? "点击地图指定发生易主的地格。" : "点击地图选取有归属的地格，按开局所属阵营判定。";
    }
    eventForm(index, draft) {
      var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j;
      const events = (_a = this.campaign.aiEvents) != null ? _a : [], units = this.view.units, cells = this.view.cells;
      const current = units.find((u) => u.id === this.unitId) || units.find((u) => u.cell === this.cell);
      const selected = this.cell, original = draft != null ? draft : events[index];
      const row = original ? { ...original, groups: original.groups.slice() } : {
        trigger: "round",
        round: Math.min(2, this.campaign.limit),
        owner: this.campaign.player,
        cell: selected,
        unitId: current == null ? void 0 : current.id,
        groups: [],
        count: 1,
        radius: 2
      };
      const { d, body, status } = this.modal(index < 0 ? "新增事件" : "编辑事件");
      d.classList.add("ce-event-dialog");
      const form = make("form", "ce-event-form"), condition = make("section", "ce-event-section");
      const trigger = choices(Object.entries(eventTriggers), row.trigger), details = make("div", "ce-event-fields");
      const repeat = make("input");
      repeat.type = "checkbox";
      repeat.checked = !!row.repeat;
      const repeatNote = make("p", "ce-note");
      const once = () => {
        repeat.disabled = ["opening", "victory", "round", "destroy"].includes(trigger.value) || trigger.value === "objective" && !!row.unitId;
        if (repeat.disabled) repeat.checked = false;
        repeatNote.textContent = repeat.disabled ? "此条件只能触发一次。" : repeat.checked ? "条件重新满足时再次触发，不会在持续满足时反复下令。" : "仅在首次满足条件时触发。";
      };
      repeat.onchange = once;
      const drawCondition = () => {
        var _a2, _b2;
        const key = trigger.value;
        details.replaceChildren();
        if (key === "round") {
          const round = numberField(row.round > 0 ? row.round : 1, 1, this.campaign.limit);
          row.round = +round.value;
          round.oninput = () => row.round = +round.value;
          details.append(field("触发回合", round));
        }
        if (key === "remaining" || key === "enter") {
          const owner = this.factionChoices(row.owner || this.campaign.player);
          row.owner = owner.value;
          owner.onchange = () => row.owner = owner.value;
          details.append(field(key === "remaining" ? "统计势力" : "防守势力", owner));
        }
        if (key === "remaining") {
          const scope = choices([["country", "仅本国"], ["camp", "整个阵营"]], row.camp ? "camp" : "country");
          scope.onchange = () => row.camp = scope.value === "camp";
          const count = numberField((_a2 = row.count) != null ? _a2 : 1, 0, 999);
          row.count = +count.value;
          count.oninput = () => row.count = +count.value;
          details.append(
            field("统计范围", scope),
            field("剩余红圈 ≤", count),
            make("p", "ce-note", "据点与部队合并计数。若开局已经达到条件，事件会立即触发。")
          );
        }
        if (needsEventTarget(key)) {
          const pick = btn("地图选取", () => toMap(null));
          const options = [["", "请选择"]], objective = key === "objective", loss = key === "lost" || key === "recapture";
          const eligible = (c) => c.active && (!(loss || objective) || !!c.owner) && (!objective || c.objective);
          let value = "", label = "目标地格";
          if (key !== "destroy") {
            cells.forEach((c, i) => {
              if (eligible(c) && (c.buildingKind || objective || i === row.cell))
                options.push(["cell:" + i, this.countryName(c.owner) + " · " + this.location(i)]);
            });
            if (row.cell != null && cells[row.cell] && eligible(cells[row.cell])) value = "cell:" + row.cell;
          }
          if (objective || key === "destroy") {
            const targets = units.filter((u) => !objective || u.objective);
            for (const u of targets) options.push(["unit:" + u.id, this.eventUnit(u)]);
            if (targets.some((u) => u.id === row.unitId)) value = "unit:" + row.unitId;
            label = objective ? "指定红圈" : "目标部队";
          }
          if (key === "enter") label = "区域中心";
          const selection = choices(options, value);
          selection.onchange = () => {
            row.unitId = selection.value.startsWith("unit:") ? selection.value.slice(5) : null;
            row.cell = selection.value.startsWith("cell:") ? Number(selection.value.slice(5)) : null;
            once();
          };
          selection.onchange();
          const line = make("div", "ce-dialogue-target");
          line.append(field(label, selection), pick);
          details.append(line);
          if (key === "enter") {
            const radius = choices(Array.from({ length: 7 }, (_, n) => [n, n === 0 ? "仅中心格" : n + " 格"]), (_b2 = row.radius) != null ? _b2 : 2);
            row.radius = +radius.value;
            radius.onchange = () => row.radius = +radius.value;
            details.append(field("检测半径", radius), make("p", "ce-note", "所选势力的敌军进入该区域时触发，开局已在区域内也会触发。"));
          }
          if (loss) details.append(make("p", "ce-note", "以开局所属阵营为准，可选择普通地格。"));
          if (objective) details.append(make("p", "ce-note", options.length === 1 ? "请先在「胜利条件」中标记红圈据点或部队。" : "红圈据点失守或部队被击溃时触发。失去最后一个红圈可能直接结束战役。"));
        }
        once();
        setStatus(status, "");
      };
      trigger.onchange = () => {
        row.trigger = trigger.value;
        row.cell = selected;
        row.unitId = current == null ? void 0 : current.id;
        drawCondition();
      };
      condition.append(field("触发条件", trigger), details, field("重复触发", repeat), repeatNote);
      const effects = make("section", "ce-event-section"), list = make("div", "ce-event-groups");
      const moraleTargets = () => new Set(row.groups.filter(changesMorale).map((g) => g.owner));
      const addMorale = btn("全体士气", () => {
        const used = moraleTargets();
        const owner = [this.campaign.player, ...this.view.factions.map((f) => f.id)].find((id) => !used.has(id));
        if (!owner) return;
        row.groups.push({ action: "moraleUp", owner, units: [] });
        renderGroups();
        list.children[row.groups.length - 1].querySelector("select").focus();
      });
      const renderGroups = () => {
        list.replaceChildren();
        const used = moraleTargets();
        addMorale.disabled = this.view.factions.every((f) => used.has(f.id));
        if (!row.groups.length) list.append(make("p", "ce-note", "部队指令需要在地图选兵。全体士气只需选择势力。也可以只设置对话。"));
        row.groups.forEach((g, j) => {
          const item = make("div", "ce-order-item");
          if (changesMorale(g)) {
            const owner = this.factionChoices(g.owner), effect = choices(Object.entries(moraleEffects), g.action);
            for (const option of owner.options) option.disabled = option.value !== g.owner && used.has(option.value);
            owner.onchange = () => {
              row.groups[j] = { ...row.groups[j], owner: owner.value };
              renderGroups();
              list.children[j].querySelector("select").focus();
            };
            effect.onchange = () => row.groups[j] = { ...row.groups[j], action: effect.value };
            item.classList.add("ce-morale-effect");
            item.append(field("作用势力", owner), field("士气变化", effect));
          } else item.append(btn(this.groupLabel(g), () => toMap(j), "ce-edit-group"));
          item.append(btn("移除", () => {
            row.groups.splice(j, 1);
            renderGroups();
          }, "ce-danger"));
          list.append(item);
        });
        if (used.size) list.append(make("p", "ce-note", "触发时对该势力的全部部队生效。同一事件中，每个势力只能设置一次士气变化。"));
      };
      renderGroups();
      const head = make("div", "ce-order-heading");
      head.append(make("strong", "ce-region-count", "触发后执行"), actions(btn("添加指令", () => toMap(-1)), addMorale));
      effects.append(head, list);
      const withSpeech = make("input");
      withSpeech.type = "checkbox";
      withSpeech.checked = !!row.speech;
      const speech = make("section", "ce-event-section"), fields = make("div", "ce-event-fields");
      const actors = this.options.commanders, player = (_b = this.view.factions.find((f) => f.id === this.campaign.player)) == null ? void 0 : _b.country;
      const commander = (_g = (_e = (_c = row.speech) == null ? void 0 : _c.commander) != null ? _e : (_d = this.grades[current == null ? void 0 : current.id]) == null ? void 0 : _d.id) != null ? _g : (_f = actors.find((a) => a.country === player)) == null ? void 0 : _f.id;
      const { talk, fields: inputs, read } = speechFields(namedItems(actors), commander, ((_h = row.speech) == null ? void 0 : _h.left) !== false, (_j = (_i = row.speech) == null ? void 0 : _i.text) != null ? _j : "", 3);
      withSpeech.onchange = () => {
        fields.hidden = !withSpeech.checked;
        talk.required = withSpeech.checked;
      };
      withSpeech.onchange();
      fields.append(...inputs);
      speech.append(field("附加对话", withSpeech), fields);
      const get = () => {
        const key = trigger.value, result = { trigger: key, repeat: repeat.checked, groups: row.groups };
        if (key === "round") result.round = row.round;
        else if (key === "remaining") Object.assign(result, { owner: row.owner, camp: !!row.camp, count: row.count });
        else if (key === "destroy" || key === "objective" && row.unitId) result.unitId = row.unitId;
        else if (needsEventTarget(key)) {
          result.cell = row.cell;
          if (key === "enter") Object.assign(result, { owner: row.owner, radius: row.radius });
        }
        if (withSpeech.checked) result.speech = read();
        return result;
      };
      const toMap = (groupIndex) => {
        this.eventDraft = { index, row: get(), groupIndex, cell: this.cell, unitId: this.unitId };
        d.close();
        this.folded = false;
        this.inspect.scrollTop = 0;
        if (groupIndex != null) this.startEventGroup(groupIndex);
        else this.info(this.eventPickHint(row));
        this.redraw();
        this.host.render();
      };
      const save = make("button", "ce-primary", index < 0 ? "添加事件" : "应用修改");
      save.type = "submit";
      form.append(condition, effects, speech, save);
      form.onsubmit = async (e) => {
        e.preventDefault();
        const updated = get(), key = updated.trigger;
        if (needsEventTarget(key) && !updated.unitId && updated.cell == null) {
          setStatus(status, "请选择用于触发事件的目标。", true);
          return;
        }
        if (!updated.groups.length && !updated.speech) {
          setStatus(status, "请设置部队指令、全体士气或对话。", true);
          return;
        }
        if (updated.speech) {
          updated.speech.text = updated.speech.text.trim();
          if (!updated.speech.text) {
            setStatus(status, "请输入对话内容。", true);
            talk.focus();
            return;
          }
        }
        await this.saveEntry({ d, body, status }, events, index, updated, (next) => this.writeEvents(next));
      };
      body.append(form);
      drawCondition();
    }
    pickEventTrigger(cell) {
      const { row } = this.eventDraft, c = this.view.cells[cell];
      const choose = (unit) => {
        var _a;
        row.unitId = (_a = unit == null ? void 0 : unit.id) != null ? _a : null;
        row.cell = unit ? null : cell;
        this.resumeEvent();
      };
      if (row.trigger === "destroy" || row.trigger === "objective") {
        const marked = row.trigger === "objective", site = !!(marked && c.objective && c.owner);
        const units = this.view.units.filter((u) => u.cell === cell && (!marked || u.objective));
        if (units.length + Number(site) > 1) {
          const { d, body } = this.modal("选择触发目标");
          if (site) body.append(btn(this.location(cell), () => {
            d.close();
            choose(null);
          }));
          for (const u of units) body.append(btn(this.eventUnit(u), () => {
            d.close();
            choose(u);
          }));
        } else if (site || units.length) choose(units[0]);
        else this.info(marked ? "此格没有红圈，请重新选择。" : "此格没有部队，请重新选择。", true);
        return;
      }
      if ((row.trigger === "lost" || row.trigger === "recapture") && !c.owner) {
        this.info("此格没有初始归属，请重新选择。", true);
        return;
      }
      choose(null);
    }
    resumeEvent() {
      const { index, row, cell, unitId } = this.eventDraft;
      this.cell = cell;
      this.unitId = unitId;
      this.eventDraft = null;
      this.ai = null;
      this.info("");
      this.folded = false;
      this.redraw();
      this.host.render();
      this.eventForm(index, row);
    }
    startEventGroup(groupIndex) {
      var _a, _b, _c;
      const groups = this.eventDraft.row.groups, group = groups[groupIndex];
      const selected = group ? this.view.units.filter((u) => group.units.includes(u.id)) : [];
      const excluded = new Set(groups.flatMap((g, i) => i === groupIndex ? [] : g.units));
      const action = (_a = group == null ? void 0 : group.action) != null ? _a : "release", task = ["advance", "defend"].includes(action) ? action : "auto";
      this.ai = {
        action,
        excluded,
        filter: (_c = (_b = selected[0]) == null ? void 0 : _b.owner) != null ? _c : "",
        tool: "box",
        selected: [],
        picking: false,
        draft: orderDefaults({ task, target: group == null ? void 0 : group.target, strength: action === "advance" ? group.strength : 2, radius: action === "defend" ? group.radius : 3 })
      };
      this.orderSelection(selected);
    }
    eventActionPanel(pane, hint) {
      const ai = this.ai, d = ai.draft;
      const form = make("div", "ce-order-form"), action = choices(Object.entries(eventActions), ai.action);
      const change = (key, value) => {
        d[key] = value;
        ai.picking = false;
        this.info("");
        this.redraw();
        this.host.render();
      };
      action.onchange = () => {
        ai.action = action.value;
        change("task", ["advance", "defend"].includes(ai.action) ? ai.action : "auto");
      };
      form.append(field("执行指令", action));
      this.orderTarget(form, change, () => {
      });
      if (d.task !== "advance") form.append(make("p", "ce-note", eventHelp[ai.action]));
      const confirm = btn("确认指令", () => {
        const { row, groupIndex } = this.eventDraft;
        const group = { units: ai.selected.map((u) => u.id), action: ai.action };
        if (d.task !== "auto") {
          if (d.target == null) {
            this.info("请先在地图上选取目标地格。", true);
            return;
          }
          group.target = d.target;
          if (ai.action === "advance") group.strength = d.strength;
          else group.radius = d.radius;
        }
        if (groupIndex < 0) row.groups.push(group);
        else row.groups[groupIndex] = group;
        this.resumeEvent();
      }, "ce-primary");
      form.append(confirm);
      pane.append(form, make("p", "ce-note", hint));
    }
    dialogueTitle(row) {
      if (row.trigger === "round") return "第 " + row.round + " 回合";
      if (row.trigger === "capture") return this.location(row.cell) + " 易主";
      if (row.trigger === "destroy") {
        const unit = this.view.units.find((u) => u.id === row.unitId);
        return unit ? this.unitName(unit) + " (" + this.coord(unit.cell) + ") 被击溃" : "缺少目标部队";
      }
      return triggers[row.trigger] || "开局";
    }
    writeDialogues(dialogues) {
      return this.change({ op: "dialogues", dialogues });
    }
    dialoguePanel(pane) {
      const rows = this.campaign.dialogues;
      pane.append(make("p", "ce-note", "共 " + rows.length + " 句。同一事件的对话按列表顺序出现。"));
      if (!rows.length) pane.append(make("p", "ce-note", "可添加开局、回合开始、据点易主或单位被击溃时的对话。"));
      rows.forEach((row, i) => {
        var _a;
        const person = ((_a = this.options.commanders.find((c) => c.id === row.commander)) == null ? void 0 : _a.name) || "将领 " + row.commander;
        const item = make("section", "ce-speech");
        const edit = btn("", () => this.dialogueForm(i), "ce-edit-speech");
        edit.append(make("small", "", i + 1 + " · " + this.dialogueTitle(row)), make("strong", "", person), make("span", "", row.text));
        item.append(edit, this.entryActions(
          rows,
          i,
          (next) => this.writeDialogues(next),
          "删除对话",
          () => [make("p", "", "删除第 " + (i + 1) + " 句对话？"), make("p", "ce-note", row.text)]
        ));
        pane.append(item);
      });
    }
    dialogueForm(index, draft) {
      var _a, _b, _c, _d, _e, _f, _g, _h;
      const rows = this.campaign.dialogues;
      const units = this.view.units, actors = this.options.commanders;
      const current = units.find((u) => u.id === this.unitId) || units.find((u) => u.cell === this.cell);
      const player = (_a = this.view.factions.find((f) => f.id === this.campaign.player)) == null ? void 0 : _a.country;
      const firstSpeaker = current && ((_b = this.grades[current.id]) == null ? void 0 : _b.id) || ((_c = actors.find((a) => a.country === player)) == null ? void 0 : _c.id) || ((_d = actors[0]) == null ? void 0 : _d.id);
      const row = draft || rows[index] || {
        trigger: "opening",
        left: true,
        round: 2,
        commander: firstSpeaker,
        cell: (_e = this.cell) != null ? _e : -1,
        unitId: (_f = current == null ? void 0 : current.id) != null ? _f : "",
        text: ""
      };
      const { d, body, status } = this.modal(index < 0 ? "新增对话" : "编辑第 " + (index + 1) + " 句对话");
      const form = make("form", "ce-dialogue-form"), trigger = choices(Object.entries(triggers), row.trigger);
      const round = numberField(Math.max(1, row.round || 2), 1, this.campaign.limit);
      const roundRow = field("触发回合", round);
      const { talk, fields, read } = speechFields(speakerItems(actors, row.commander), row.commander, row.left, row.text, 4);
      const targets = make("div", "ce-dialogue-target");
      let cell = row.cell >= 0 && ((_g = this.view.cells[row.cell]) == null ? void 0 : _g.active) ? row.cell : this.cell;
      const unitLabel = (u) => this.countryName(u.owner) + " · " + this.unitName(u) + " (" + this.coord(u.cell) + ")";
      const army = choices([["", "选择部队"], ...units.map((u) => [u.id, unitLabel(u)])], row.unitId || (current == null ? void 0 : current.id) || "");
      const places = this.view.cells.flatMap((c, i) => c.active && c.buildingKind ? [[i, this.location(i)]] : []);
      if (cell != null && !((_h = this.view.cells[cell]) == null ? void 0 : _h.buildingKind)) places.unshift([cell, this.location(cell)]);
      const place = choices([["", "选择据点"], ...places], cell != null ? cell : "");
      place.onchange = () => {
        cell = place.value === "" ? null : Number(place.value);
      };
      const get = () => ({
        ...row,
        ...read(),
        trigger: trigger.value,
        round: trigger.value === "round" ? Number(round.value) : trigger.value === "opening" ? 1 : 0,
        cell: trigger.value === "capture" ? cell != null ? cell : -1 : -1,
        unitId: trigger.value === "destroy" ? army.value : ""
      });
      const pick = btn("地图选取", () => {
        this.dialogueDraft = { index, row: get() };
        d.close();
        this.redraw();
        this.info(trigger.value === "capture" ? "请点击目标地格。" : "请点击目标部队。");
      });
      const sync = () => {
        targets.replaceChildren();
        roundRow.hidden = round.disabled = trigger.value !== "round";
        if (trigger.value === "capture") targets.append(field("目标地格", place), pick);
        if (trigger.value === "destroy") targets.append(field("目标部队", army), pick);
        targets.hidden = !targets.children.length;
      };
      trigger.onchange = sync;
      sync();
      const save = make("button", "ce-primary", index < 0 ? "添加对话" : "应用修改");
      save.type = "submit";
      form.append(field("触发事件", trigger), roundRow, targets, ...fields, save);
      form.onsubmit = async (e) => {
        e.preventDefault();
        const updated = get();
        updated.text = updated.text.trim();
        if (!updated.text) {
          setStatus(status, "请输入对话内容。", true);
          talk.focus();
          return;
        }
        if (updated.trigger === "capture" && updated.cell < 0) {
          setStatus(status, "请选择触发对话的地格。", true);
          return;
        }
        if (updated.trigger === "destroy" && !updated.unitId) {
          setStatus(status, "请选择触发对话的部队。", true);
          return;
        }
        await this.saveEntry({ d, body, status }, rows, index, updated, (next) => this.writeDialogues(next));
      };
      body.append(form);
    }
    pickDialogue(index, unitId) {
      const draft = this.dialogueDraft;
      if (index != null) {
        if (draft.row.trigger === "capture") draft.row.cell = index;
        else {
          const u = this.view.units.find((u2) => u2.cell === index && (!unitId || unitId === u2.id));
          if (!u) {
            this.info("此格没有部队，请重新选择。", true);
            return;
          }
          draft.row.unitId = u.id;
        }
      }
      this.dialogueDraft = null;
      this.info("");
      this.redraw();
      this.dialogueForm(draft.index, draft.row);
    }
    read(response, settled = false) {
      var _a, _b, _c, _d, _e;
      if (response.campaign) {
        this.campaign = response.campaign;
        this.owners = response.view.cells.map((c) => c.owner);
        if (response.options) this.options = response.options;
      }
      if (response.savedMap !== void 0) this.savedMap = response.savedMap;
      this.openingFood = (_a = response.openingFood) != null ? _a : null;
      this.view = response.view;
      this.rounds = (_b = response.simulatedRounds) != null ? _b : 0;
      this.canReset = (_c = response.canReset) != null ? _c : this.rounds > 0;
      this.pendingTarget = (_d = response.targetRound) != null ? _d : null;
      this.grades = (_e = response.commandersByUnit) != null ? _e : {};
      const round = this.view.round;
      const period = this.view.phase === "Finished" ? "战局结束" : this.pendingTarget != null && !settled ? "进行中" : "开局";
      this.economyPeriod = "第 " + round + " 回合" + period;
    }
    updateEconomy() {
      if (this.campaign && !this.observing) {
        if (this.economy) this.economy.hidden = true;
        return;
      }
      if (!this.economy || this.economy.parentNode !== this.root) {
        this.economy = make("details", "ce-economy");
        this.economy.open = matchMedia("(min-width: 700px) and (min-height: 480px)").matches;
        const summary = make("summary"), heading = make("strong", "", "各国库存");
        this.economyRound = make("small", "ce-economy-round");
        summary.append(heading, this.economyRound);
        const scroll = make("div", "ce-economy-scroll"), table = make("table");
        table.setAttribute("aria-label", "各国金钱和工业库存");
        const header = table.createTHead().insertRow();
        const columns = ["国家", "金钱库存", "工业库存"];
        if (this.campaign) columns.push("部队", "红圈");
        for (const name of columns) {
          const th = make("th", "", name);
          th.scope = "col";
          header.append(th);
        }
        this.economyRows = table.createTBody();
        scroll.append(table);
        this.economy.append(summary, scroll);
        this.root.append(this.economy);
      }
      this.economy.hidden = false;
      if (this.economyView === this.view) return;
      this.economyView = this.view;
      this.economyRound.textContent = this.economyPeriod;
      const targets = /* @__PURE__ */ new Map();
      if (this.campaign) {
        if (!this.observedCountries) this.observedCountries = /* @__PURE__ */ new Set();
        const count = (o) => {
          this.observedCountries.add(o.owner);
          if (o.objective) targets.set(o.owner, (targets.get(o.owner) || 0) + 1);
        };
        for (const u of this.view.units) count(u);
        for (const c of this.view.cells) if (c.buildingKind || c.objective) count(c);
      }
      const rows = this.view.factions.filter((f) => !this.campaign || this.observedCountries.has(f.id)).map((faction) => {
        const row = make("tr");
        row.dataset.faction = faction.id;
        const country = make("th");
        country.scope = "row";
        country.append(this.host.flag(faction.country, 20, 13, faction), document.createTextNode(faction.name));
        row.append(country, make("td", "", faction.resources.money), make("td", "", faction.resources.industry));
        if (this.campaign) {
          row.append(make("td", "", faction.unitCount), make("td", "", targets.get(faction.id) || 0));
          row.classList.toggle("ce-player-row", faction.id === this.campaign.player);
          row.classList.toggle("ce-defeated", !!faction.defeated);
        }
        return row;
      });
      this.economyRows.replaceChildren(...rows);
    }
    clear() {
      var _a;
      if (this.pageExit) window.removeEventListener("pagehide", this.pageExit);
      this.pageExit = null;
      this.stopBounds();
      this.campaign = null;
      this.cancelBrush();
      this.preview = null;
      this.dialogueDraft = null;
      this.eventDraft = null;
      this.ai = null;
      this.observedCountries = null;
      this.pauseRequested = false;
      this.token = null;
      this.savedMap = null;
      this.saving = false;
      this.simulating = false;
      this.simulationStart = null;
      (_a = this.root) == null ? void 0 : _a.remove();
      this.root = null;
      this.economy = null;
      this.economyRows = null;
      this.economyRound = null;
      this.economyView = null;
      this.cell = null;
      this.view = null;
      this.busy = false;
      this.move = null;
    }
    mount() {
      this.pageExit = (e) => {
        if (this.token && !e.persisted) navigator.sendBeacon("/api/editor-close?q=" + encodeURIComponent(JSON.stringify({ token: this.token })));
      };
      window.addEventListener("pagehide", this.pageExit);
      this.root = make("section", "ce-workbench");
      const title = this.campaign ? "战役编辑器" : "地图编辑器";
      this.root.setAttribute("aria-label", title);
      this.root.classList.toggle("ce-campaign", !!this.campaign);
      const top = make("header", "ce-bar"), identity = make("div", "ce-identity");
      const controls = make("div", "ce-bar-controls");
      controls.id = "ce-toolbar-controls";
      const foldTools = btn("", () => {
        controls.hidden = !controls.hidden;
        top.classList.toggle("ce-bar-folded", controls.hidden);
        foldTools.setAttribute("aria-expanded", String(!controls.hidden));
        foldTools.title = controls.hidden ? "展开工具栏" : "收起工具栏";
        foldTools.setAttribute("aria-label", foldTools.title);
      }, "ce-bar-toggle");
      foldTools.title = "收起工具栏";
      foldTools.setAttribute("aria-label", foldTools.title);
      foldTools.setAttribute("aria-expanded", "true");
      foldTools.setAttribute("aria-controls", controls.id);
      foldTools.append(make("span", "", "工具栏"));
      this.mapName = make("strong", "", this.base.name);
      identity.append(make("small", "", title), this.mapName);
      this.counter = make("span", "ce-round");
      this.exitButton = btn("退出", () => this.exit(), "ce-plain");
      this.simButton = btn("模拟", () => {
        if (this.campaign && this.simulating) {
          this.pauseRequested = true;
          this.simButton.disabled = true;
          this.simButton.textContent = "本回合结束后暂停";
        } else this.simulationDialog();
      });
      this.resetButton = btn("还原开局", () => this.resetDialog());
      this.saveButton = btn("保存", () => this.saveCurrent(), "ce-primary");
      this.saveAsButton = btn("另存为", () => this.saveDialog());
      controls.append(this.exitButton, identity, this.counter);
      if (this.campaign) {
        this.playButton = btn("试玩", () => this.launchSaved());
        controls.append(this.playButton);
      }
      controls.append(this.simButton, this.resetButton);
      controls.append(this.saveButton, this.saveAsButton);
      top.append(foldTools, controls);
      this.inspect = make("aside", "ce-inspector");
      this.inspect.setAttribute("aria-label", "地块编辑");
      this.toggle = btn("地块编辑", () => {
        this.folded = !this.folded;
        this.redraw();
      }, "ce-toggle");
      this.status = make("output", "ce-message");
      this.status.setAttribute("role", "status");
      const camera = make("div", "ce-camera");
      camera.append(btn("−", () => this.host.zoom(0.8)), btn("全图", () => this.host.overview()), btn("+", () => this.host.zoom(1.25)));
      camera.firstChild.setAttribute("aria-label", "缩小地图");
      camera.lastChild.setAttribute("aria-label", "放大地图");
      this.root.append(top, this.inspect, this.toggle, camera, this.status);
      document.body.append(this.root);
    }
    info(message, error = false) {
      if (this.status) setStatus(this.status, message, error);
    }
    select(cell, unitId) {
      var _a;
      if (!this.active || this.busy || this.blockMap || this.observing || !this.view.cells[cell]) return;
      if (this.pickingBounds) {
        this.pickCorner(cell);
        return;
      }
      if (!this.view.cells[cell].active) return;
      if (this.ai) {
        this.pickOrder(cell, unitId);
        return;
      }
      if (this.eventDraft) {
        this.pickEventTrigger(cell);
        return;
      }
      if (this.dialogueDraft) {
        this.pickDialogue(cell, unitId);
        return;
      }
      if (this.move) {
        const { op, unitId: unitId2, cell: from } = this.move;
        if (from === cell) {
          this.move = null;
          this.redraw();
          this.info("已取消移动");
          return;
        }
        this.change({ op, cell: from, unitId: unitId2, to: cell }, () => {
          this.cell = cell;
          this.move = null;
          this.folded = false;
        });
        return;
      }
      this.cell = cell;
      this.unitId = unitId != null ? unitId : null;
      this.info("");
      if (this.campaign) {
        if (this.tab === "territory") {
          this.pickRegion(cell);
          this.redraw();
          return;
        }
        if (this.tab === "faction") this.factionId = this.view.cells[cell].owner || this.factionId;
      }
      if (this.tab === "nationalFood") this.foodOwner = ((_a = this.view.cells[cell]) == null ? void 0 : _a.owner) || this.foodOwner;
      this.folded = false;
      this.redraw();
    }
    updateToolbar() {
      var _a;
      this.mapName.textContent = ((_a = this.savedMap) == null ? void 0 : _a.name) || this.base.name;
      this.mapName.title = this.mapName.textContent;
      this.counter.textContent = this.rounds ? "已模拟 " + this.rounds + " 回合" : "初始开局";
      this.simButton.textContent = this.pendingTarget != null && !this.busy ? "继续模拟" : "模拟";
      this.resetButton.disabled = this.busy || !this.canReset;
      this.simButton.disabled = this.busy || this.view.phase === "Finished";
      const canSave = !this.busy && this.pendingTarget == null && !this.pickingEvent && !this.observing;
      this.saveButton.hidden = !this.savedMap;
      this.saveButton.disabled = !canSave || !this.savedMap;
      this.saveButton.title = this.savedMap ? "保存到「" + this.savedMap.name + "」" : "";
      this.saveAsButton.title = "另存为一张新地图";
      if (this.pendingTarget != null) this.saveButton.title = this.saveAsButton.title = "完成或还原模拟后可保存";
      this.saveAsButton.disabled = !canSave;
      this.saveAsButton.classList.toggle("ce-primary", !this.savedMap);
      if (this.campaign) {
        const sim = this.observing;
        this.root.classList.toggle("ce-observing", sim);
        this.counter.textContent = sim ? this.campaignProgress() : this.countryName(this.campaign.player) + " · " + this.campaign.limit + " 回合";
        this.saveButton.hidden = sim || !this.savedMap;
        this.saveAsButton.hidden = this.playButton.hidden = sim;
        this.resetButton.hidden = !sim;
        this.simButton.disabled = this.busy && !this.simulating || this.pickingEvent || !!this.move || this.pauseRequested || this.view.phase === "Finished";
        this.simButton.textContent = this.simulating ? this.pauseRequested ? "本回合结束后暂停" : "暂停" : this.view.phase === "Finished" ? "战役结束" : sim ? "继续模拟" : "模拟";
        this.simButton.title = sim ? "所有参战方由 AI 控制" : "从当前部署开始自动模拟";
        this.saveAsButton.title = "另存为新战役";
        this.playButton.title = this.savedMap ? "试玩将更新战役自动存档" : "请先另存为新战役";
        this.playButton.disabled = this.busy || !this.savedMap || this.pickingEvent || sim;
      }
      this.exitButton.disabled = !!this.saving || !!this.eventDraft || !!this.campaign && this.busy;
    }
    campaignProgress() {
      var _a;
      const side = this.countryName(this.campaign.player), v = this.view, stars = (_a = v.battleResult) == null ? void 0 : _a.stars;
      const result = v.outcome === "Victory" ? "胜利" : v.outcome === "Defeat" ? "战败" : "战役结束";
      return side + " · 第 " + v.round + " 回合" + (v.phase === "Finished" ? " · " + result + (stars ? " · " + stars + " 星" : "") : "");
    }
    redraw() {
      var _a, _b;
      if (!this.active || !this.root) return;
      const v = this.view, cell = v.cells[this.cell];
      this.updateToolbar();
      this.updateEconomy();
      if (this.observing) {
        this.inspect.hidden = this.toggle.hidden = true;
        return;
      }
      this.inspect.replaceChildren();
      this.inspect.hidden = this.folded;
      this.toggle.hidden = !this.folded;
      const title = make("header", "ce-panel-title");
      title.append(make("strong", "", this.campaign ? "战役工具" : "地块编辑"), btn("收起", () => {
        this.folded = true;
        this.redraw();
      }, "ce-plain"));
      this.inspect.append(title);
      if (this.eventDraft) {
        const pane2 = make("div", "ce-panel-content");
        this.inspect.append(pane2);
        pane2.append(btn("返回事件", () => this.resumeEvent(), "ce-plain"));
        if (this.ai) {
          pane2.append(make("strong", "ce-region-count", this.eventDraft.groupIndex < 0 ? "添加指令" : "编辑指令"));
          if (this.eventDraft.row.trigger === "enter" && this.eventDraft.row.cell != null)
            pane2.append(make("p", "ce-note", "橙色为敌军进入后触发事件的区域。"));
          if (this.ai.excluded.size) pane2.append(make("p", "ce-note", "自动跳过已有本事件其他指令的 " + this.ai.excluded.size + " 支部队。"));
          this.orderPanel(pane2);
        } else pane2.append(make("p", "ce-note", this.eventPickHint(this.eventDraft.row)));
        return;
      }
      if (this.dialogueDraft) {
        const note = make("div", "ce-panel-content");
        note.append(
          make("p", "", "在地图上点击" + (this.dialogueDraft.row.trigger === "capture" ? "目标地格" : "目标部队") + "。"),
          btn("返回对话", () => this.pickDialogue(null))
        );
        this.inspect.append(note);
        return;
      }
      if (this.move) {
        const note = make("div", "ce-panel-content");
        note.append(make("p", "", "请选择目标地块。"), btn("取消移动", () => {
          this.move = null;
          this.info("");
          this.redraw();
        }));
        this.inspect.append(note);
        return;
      }
      const faction = v.factions.find((f) => f.id === (cell == null ? void 0 : cell.owner));
      const port = (cell == null ? void 0 : cell.buildingKind) === "port";
      const deploymentOwner = port ? faction : (cell == null ? void 0 : cell.sea) ? null : v.factions.find((f) => f.id === this.owners[this.cell]);
      if (cell && this.tab !== "orders" && this.tab !== "nationalFood") {
        const at = make("div", "ce-location");
        if (faction) at.append(this.host.flag(faction.country, 29, 17, faction));
        const labels = make("div");
        labels.append(
          make("strong", "", cell.name || cell.geographyName || (cell.sea ? "海域" : "陆地")),
          make("small", "", ((faction == null ? void 0 : faction.name) || "无主") + " · " + this.cell % v.width + ", " + Math.floor(this.cell / v.width))
        );
        at.append(labels);
        this.inspect.append(at);
      }
      const nav = make("div", "ce-tabs");
      nav.setAttribute("role", "tablist");
      for (const [id, name] of Object.entries(this.campaign ? campaignTabs : tabNames)) {
        const b = btn(name, () => {
          if (this.campaign) this.enterTab(id);
          else {
            if (id === "nationalFood" && this.tab !== id) this.foodOwner = (faction == null ? void 0 : faction.id) || this.foodOwner;
            this.tab = id;
            this.info("");
            this.redraw();
          }
        });
        b.setAttribute("role", "tab");
        b.setAttribute("aria-selected", String(this.tab === id));
        nav.append(b);
      }
      const pane = make("div", "ce-panel-content");
      pane.inert = this.busy;
      this.inspect.append(nav, pane);
      if (!this.campaign && this.tab === "nationalFood") return this.nationalFoodPanel(pane);
      if (!this.campaign && !cell) {
        pane.append(make("p", "ce-hint", "点击地图上的六边格编辑建筑、部队或将领，也可切换至「国家粮」设置各国初始储备。"));
        return;
      }
      if (this.campaign) {
        if (this.tab === "territory") return this.regionPanel(pane);
        if (this.tab === "bounds") return this.boundsPanel(pane);
        if (this.tab === "faction") return this.factionPanel(pane);
        if (this.tab === "orders") return this.orderPanel(pane);
        if (this.tab === "objective") return this.objectivePanel(pane, cell);
        if (this.tab === "dialogue") return this.eventPanel(pane);
        if (!cell) {
          pane.append(make("p", "ce-note", "点击地图上的地格，编辑" + campaignTabs[this.tab] + "。"));
          return;
        }
      }
      const stationed = v.units.filter((u) => u.cell === this.cell);
      if (this.tab === "building") this.buildings(pane, cell);
      else {
        let unit = (_a = stationed.find((u) => u.id === this.unitId)) != null ? _a : stationed[0];
        this.unitId = unit == null ? void 0 : unit.id;
        if (stationed.length > 1) {
          const list = choices(stationed.map((u) => [u.id, this.unitName(u)]), unit.id);
          list.onchange = () => {
            this.unitId = list.value;
            this.redraw();
          };
          pane.append(field("驻军", list));
        }
        if (port && deploymentOwner && unit && unit.owner !== deploymentOwner.id) {
          const country = v.factions.find((f) => f.id === unit.owner);
          pane.append(
            make("p", "ce-note", ((_b = country == null ? void 0 : country.name) != null ? _b : unit.owner) + "驻军 · " + this.unitName(unit)),
            make("p", "ce-note", "此港属于" + deploymentOwner.name + "。请移出或移除驻军。"),
            this.unitActions(unit)
          );
          return;
        }
        if (this.tab === "unit") this.units(pane, unit, cell, deploymentOwner);
        else this.commanders(pane, unit, deploymentOwner);
      }
    }
    unitName(u) {
      var _a;
      const profile = (_a = this.options.units[u.owner]) == null ? void 0 : _a.find((p) => p.profile === u.profile);
      return profile ? troopName(profile, this.view.cells[u.cell].sea) + " · " + profile.grade + " 编" : u.profile;
    }
    buildings(pane, cell) {
      var _a, _b;
      const list = this.options.buildings;
      if (!list.length) return;
      const kind = choices(list.map((x) => [x.kind, x.name || kindNames[x.kind] || x.kind]), (_a = cell.buildingKind) != null ? _a : cell.sea ? "port" : "city");
      const level = choices([]);
      const name = textInput(cell.name || "");
      const match = (_b = this.cities[this.view.map]) == null ? void 0 : _b[this.cell];
      const suggested = (match == null ? void 0 : match[this.host.language()]) || (match == null ? void 0 : match.en) || (match == null ? void 0 : match.zh) || "";
      const sync = () => {
        const max = list.find((x) => x.kind === kind.value).maxLevel;
        const levels = choices(Array.from({ length: max }, (_, i) => [i + 1, String(i + 1)]), kind.value === cell.buildingKind ? cell.buildingLevel : 1);
        level.replaceChildren(...levels.children);
        level.value = String(kind.value === cell.buildingKind ? Math.min(cell.buildingLevel, max) : 1);
        if (!cell.name) name.value = kind.value === "city" ? suggested : "";
        name.placeholder = suggested && kind.value === "city" ? suggested : "可留空或自定义";
      };
      kind.onchange = sync;
      sync();
      const owner = !cell.owner ? choices(namedItems(this.view.factions)) : null;
      if (owner) pane.append(field("建筑归属", owner));
      pane.append(field("建筑", kind), field("等级", level), field("名称", name));
      if (!cell.buildingKind && kind.value === "city" && suggested) pane.append(make("p", "ce-note", "附近地名 · " + suggested));
      const save = btn(cell.buildingKind ? "应用修改" : "新建建筑", () => {
        var _a2;
        return this.change({ op: "setBuilding", cell: this.cell, kind: kind.value, level: Number(level.value), name: name.value.trim(), owner: (_a2 = owner == null ? void 0 : owner.value) != null ? _a2 : cell.owner });
      }, "ce-primary");
      pane.append(save);
      if (cell.buildingKind) pane.append(actions(btn("移动建筑", () => this.beginMove("moveBuilding")), btn("拆除建筑", () => this.change({ op: "removeBuilding", cell: this.cell }), "ce-danger")));
    }
    beginMove(op, unitId) {
      this.move = { op, cell: this.cell, unitId };
      this.info("");
      this.redraw();
    }
    unitActions(unit) {
      return actions(btn("移动部队", () => this.beginMove("moveUnit", unit.id)), btn("移除部队", () => this.change({ op: "removeUnit", cell: this.cell, unitId: unit.id }), "ce-danger"));
    }
    units(pane, unit, cell, deploymentOwner) {
      var _a, _b, _c;
      if (this.campaign && !cell.sea && !deploymentOwner && !unit) {
        pane.append(
          make("p", "ce-note", "此处尚无领土归属。请将本格划归一方，再部署陆军。"),
          btn("在圈地中选中本格", () => {
            this.enterTab("territory");
            this.territoryMode = "point";
            this.pickRegion(this.cell);
            this.redraw();
          })
        );
        return;
      }
      if (cell.sea && (cell.geographyType === "impassable_sea" || cell.geographyType === "impassable_mountain")) {
        pane.append(make("p", "ce-note", "此格无法通航，请选择其他海格部署部队。"));
        return;
      }
      const factions = deploymentOwner ? [deploymentOwner] : this.view.factions.filter((f) => {
        var _a2;
        return !f.defeated && ((_a2 = this.options.units[f.id]) == null ? void 0 : _a2.length);
      });
      const owner = choices(namedItems(factions), (_c = (_b = (_a = unit == null ? void 0 : unit.owner) != null ? _a : deploymentOwner == null ? void 0 : deploymentOwner.id) != null ? _b : cell.owner) != null ? _c : this.view.activeFaction);
      owner.disabled = !!deploymentOwner || !!unit;
      const ownerLabel = deploymentOwner ? cell.buildingKind === "port" ? "港口归属" : this.campaign ? "地块归属" : "初始领土" : "势力";
      pane.append(field(ownerLabel, owner));
      if (unit && deploymentOwner && unit.owner !== deploymentOwner.id) {
        pane.append(make("p", "ce-note", "本格驻军不属于此处初始领土的势力。"));
        return;
      }
      const troop = choices([]), grade = choices([]);
      const save = btn(unit ? "调整驻军" : "部署单位", () => this.change({ op: "setUnit", cell: this.cell, owner: owner.value, profile: grade.value, unitId: unit == null ? void 0 : unit.id }), "ce-primary");
      function updateGrades(profiles, selectedProfile) {
        var _a2, _b2;
        const versions = profiles.filter((p) => p.kind === troop.value);
        const opts = choices(versions.map((p) => [p.profile, p.grade + " 编"]), selectedProfile);
        grade.replaceChildren(...Array.from(opts.children));
        grade.value = versions.some((p) => p.profile === selectedProfile) ? selectedProfile : (_b2 = (_a2 = versions[0]) == null ? void 0 : _a2.profile) != null ? _b2 : "";
        save.disabled = !grade.value;
      }
      const sync = () => {
        var _a2, _b2;
        const profiles = ((_a2 = this.options.units[owner.value]) != null ? _a2 : []).filter((p) => cell.sea ? p.category !== "fort" : p.category !== "naval");
        const current = profiles.find((p) => p.profile === (unit == null ? void 0 : unit.profile));
        const kinds = Array.from(new Map(profiles.map((p) => [p.kind, troopName(p, cell.sea)])).entries());
        const opts = choices(kinds, (_b2 = current == null ? void 0 : current.kind) != null ? _b2 : troop.value), selectedKind = opts.value;
        troop.replaceChildren(...Array.from(opts.children));
        troop.value = selectedKind;
        updateGrades(profiles, unit == null ? void 0 : unit.profile);
        troop.onchange = () => updateGrades(profiles, null);
      };
      owner.onchange = sync;
      sync();
      pane.append(field("兵种", troop), field("编制", grade));
      pane.append(save);
      if (unit) pane.append(this.unitActions(unit));
      if (unit && this.campaign) {
        const order = this.orderFor(unit.id);
        pane.append(btn("AI 行为 · " + this.orderSummary(order), () => this.enterTab("orders", unit), "ce-unit-order"));
      }
    }
    commanders(pane, unit, origin) {
      var _a;
      if (!unit) {
        pane.append(make("p", "ce-note", "先在此格部署部队或要塞，再任命将领。"));
        return;
      }
      if (origin && unit.owner !== origin.id) {
        pane.append(make("p", "ce-note", "仅可调整初始领土所属势力的驻军。"));
        return;
      }
      const faction = this.view.factions.find((f) => f.id === unit.owner), current = this.grades[unit.id];
      const assigned = new Set(Object.entries(this.grades).filter(([id]) => id !== unit.id).map(([, g]) => Number(g.id)));
      const available = this.options.commanders.filter((c) => Number(c.id) === Number(current == null ? void 0 : current.id) || !assigned.has(Number(c.id)));
      const local = available.filter((c) => c.country === (faction == null ? void 0 : faction.country)), foreign = available.filter((c) => c.country !== (faction == null ? void 0 : faction.country));
      const officers = [...local, ...foreign];
      const list = choices([["", "无将领"], ...namedItems(officers)], (_a = current == null ? void 0 : current.id) != null ? _a : "");
      const foreignGroup = make("optgroup");
      foreignGroup.label = "其他国家的将领";
      for (const o of Array.from(list.options).slice(local.length + 1)) foreignGroup.append(o);
      if (foreignGroup.children.length) list.append(foreignGroup);
      if (current) list.value = String(current.id);
      const rank = choices(this.options.ranks.map((x) => [x.level, x.name])), title = choices(this.options.titles.map((x) => [x.level, x.name]));
      function gradeField(label, select, levels) {
        const row = field(label, select), badge = make("img", "ce-grade-icon");
        badge.alt = "";
        row.classList.add("ce-grade-field");
        row.append(badge);
        const update = () => {
          const g = levels.find((x) => String(x.level) === select.value);
          badge.hidden = select.disabled || !(g == null ? void 0 : g.icon);
          if (!badge.hidden) badge.src = "/content/ui/image_ui_hd/" + encodeURIComponent(g.icon);
        };
        select.onchange = update;
        return { row, update };
      }
      const military = gradeField("军衔", rank, this.options.ranks), nobility = gradeField("爵位", title, this.options.titles);
      const sync = () => {
        var _a2, _b;
        const choice = officers.find((c) => String(c.id) === list.value);
        const record = choice && Number(choice.id) === Number(current == null ? void 0 : current.id) ? current : choice;
        rank.disabled = title.disabled = !choice;
        rank.value = String((_a2 = record == null ? void 0 : record.rank) != null ? _a2 : 0);
        title.value = String((_b = record == null ? void 0 : record.title) != null ? _b : 0);
        military.update();
        nobility.update();
      };
      list.onchange = sync;
      sync();
      pane.append(
        make("p", "ce-note", this.unitName(unit)),
        field("指挥将领", list),
        military.row,
        nobility.row,
        btn("应用任命", () => this.change({ op: "setCommander", cell: this.cell, unitId: unit.id, commander: list.value ? Number(list.value) : null, rank: Number(rank.value), title: Number(title.value) }), "ce-primary")
      );
    }
    async change(order, success = () => {
    }) {
      if (this.busy || this.observing) return false;
      const token = this.token;
      this.busy = true;
      this.info("");
      this.redraw();
      try {
        const response = await this.host.rpc("editor-edit", { token: this.token, revision: this.view.revision, ...order });
        if (this.token !== token) return;
        this.read(response);
        this.dirty = true;
        success();
        await this.host.show(this.view, order.op === "bounds");
        this.info("修改已应用");
        return true;
      } catch (e) {
        if (this.token === token) this.info(e.message, true);
        return false;
      } finally {
        if (this.token === token) {
          this.busy = false;
          this.redraw();
          this.host.render();
        }
      }
    }
    simulationDialog() {
      if (this.busy || this.dialog || this.pickingEvent || this.view.phase === "Finished") return;
      if (this.pendingTarget != null) {
        this.simulate(0);
        return;
      }
      if (this.campaign && !this.canReset && !this.campaignReady()) return;
      const { body, d, status } = this.modal("自动模拟");
      const n = make("input");
      n.type = "number";
      n.min = "1";
      n.step = "1";
      n.value = "5";
      n.required = true;
      if (this.campaign) {
        const remaining = Math.max(1, this.campaign.limit - this.view.round + 1);
        n.value = String(Math.min(5, remaining));
        body.append(
          make("p", "", "AI 接管所有参战方，按战役目标判定胜负。"),
          make("p", "ce-note", "按已应用的部署模拟，最多 " + remaining + " 回合，不影响存档。点击「还原开局」即可继续编辑。")
        );
      }
      const run = btn("开始模拟", async () => {
        const count = Number(n.value);
        if (!Number.isSafeInteger(count) || count < 1) {
          setStatus(status, "请输入正整数回合数。", true);
          return;
        }
        const rounds = this.campaign ? Math.min(count, Math.max(1, this.campaign.limit - this.view.round + 1)) : count;
        d.close();
        await this.simulate(rounds);
      }, "ce-primary");
      body.append(field(this.rounds ? "继续模拟的回合数" : "模拟回合数", n), actions(run));
      n.select();
    }
    async showSimulation(response, settled) {
      var _a;
      const previous = this.view;
      this.read(response, settled);
      if (!this.campaign && this.unitId != null) {
        const unit = this.view.units.find((u) => u.id === this.unitId);
        if (unit) this.cell = unit.cell;
        else this.unitId = null;
      }
      if (this.cell != null && !((_a = this.view.cells[this.cell]) == null ? void 0 : _a.active)) this.cell = null;
      this.move = null;
      if (this.campaign || previous.revision !== this.view.revision || previous.round !== this.view.round) {
        this.redraw();
        await this.host.show(this.view);
      }
    }
    async simulate(rounds) {
      var _a, _b, _c, _d;
      if (this.busy) return;
      if (rounds > 0 || this.simulationStart == null) this.simulationStart = this.view.round;
      const token = this.token, start = this.simulationStart, target = (_a = this.pendingTarget) != null ? _a : this.view.round + rounds;
      this.pauseRequested = false;
      this.busy = true;
      this.simulating = true;
      this.redraw();
      if (this.campaign) {
        this.cancelBrush();
        if (this.pickingBounds) this.host.boundsMode(false);
        this.host.render();
      }
      const progress = (round, faction) => {
        const message = "本次已完成 " + (round - start) + " / " + (target - start) + " 回合" + (faction ? " · 第 " + round + " 回合，" + faction + "行动中" : " · 各国依次行动中");
        if (this.status.textContent !== message) this.info(message);
      };
      progress(this.view.round, (_b = this.view.factions.find((f) => f.id === this.view.activeFaction)) == null ? void 0 : _b.name);
      try {
        let revision = this.view.revision, requested = rounds;
        while (this.token === token) {
          const r = await this.host.rpc("editor-simulate", { token, revision, rounds: requested, roundCheckpoints: true });
          if (this.token !== token) return;
          if (r.done || r.roundCheckpoint) {
            if (!this.campaign) this.dirty = true;
            await this.showSimulation(r, true);
            if (this.token !== token) return;
            if (r.done) {
              this.info(this.campaign ? this.view.phase === "Finished" ? this.campaignProgress() : "模拟完成，点击「还原开局」继续编辑。" : this.view.phase === "Finished" ? "战局已结束" : "模拟完成");
              break;
            }
            if (this.pauseRequested) {
              this.info("已暂停，点击「继续模拟」完成剩余回合。");
              break;
            }
          }
          const counter = this.campaign ? this.campaignProgress() : "已模拟 " + r.simulatedRounds + " 回合";
          if (this.counter.textContent !== counter) this.counter.textContent = counter;
          progress(r.round, r.activeFactionName || ((_d = (_c = r.view) == null ? void 0 : _c.factions.find((f) => f.id === r.view.activeFaction)) == null ? void 0 : _d.name));
          revision = r.revision;
          requested = 0;
        }
      } catch (e) {
        if (this.token === token) {
          try {
            const r = await this.host.rpc("editor-state", { token });
            if (this.token !== token) return;
            await this.showSimulation(r, false);
          } catch (_) {
          }
          this.info(e.message, true);
        }
      } finally {
        if (this.token === token) {
          this.simulating = false;
          this.busy = false;
          this.pauseRequested = false;
          if (this.campaign && !this.canReset) {
            this.observedCountries = null;
            if (this.pickingBounds) this.host.boundsMode(true);
          }
          this.redraw();
          this.host.render();
        }
      }
    }
    resetDialog() {
      const { body, d, status } = this.modal("还原到模拟前");
      body.append(make("p", "", "还原到开始模拟前的编辑开局？"), btn("还原开局", async () => {
        const close = d.querySelector("header button");
        body.inert = true;
        close.disabled = true;
        d.oncancel = (e) => e.preventDefault();
        try {
          const r = await this.host.rpc("editor-reset", { token: this.token, revision: this.view.revision });
          if (!this.campaign) this.dirty = true;
          this.observedCountries = null;
          this.simulationStart = null;
          await this.showSimulation(r, false);
          if (this.campaign && this.pickingBounds) this.host.boundsMode(true);
          d.close();
          this.redraw();
          this.info("已还原编辑开局");
        } catch (e) {
          body.inert = false;
          close.disabled = false;
          d.oncancel = null;
          setStatus(status, e.message, true);
        }
      }, "ce-primary"));
    }
    async writeMap(name, options) {
      const camera = this.root.querySelector(".ce-camera");
      this.saving = true;
      this.busy = true;
      this.inspect.inert = true;
      camera.inert = true;
      this.updateToolbar();
      this.info("正在保存…");
      try {
        const saved = await this.host.rpc("editor-save", { token: this.token, revision: this.view.revision, name, ...options });
        this.savedMap = saved;
        this.dirty = false;
        if (this.campaign) {
          this.info("已保存「" + saved.name + "」。试玩将更新战役自动存档。");
          return;
        }
        try {
          await this.host.refresh();
          this.info("已保存「" + saved.name + "」");
        } catch (e) {
          this.info("「" + saved.name + "」已保存，重新进入征服菜单时会刷新列表。");
        }
      } finally {
        this.saving = false;
        this.busy = false;
        this.inspect.inert = false;
        camera.inert = false;
        this.updateToolbar();
      }
    }
    async saveCurrent() {
      if (this.busy || this.dialog || this.pendingTarget != null || !this.savedMap || this.observing) return;
      try {
        await this.writeMap(this.savedMap.name, { overwrite: true, mapId: this.savedMap.id });
      } catch (e) {
        this.info(e.message, true);
      }
    }
    saveDialog() {
      if (this.busy || this.dialog || this.pendingTarget != null || this.observing) return;
      const { body, d, status } = this.modal(this.campaign ? "另存为新战役" : "另存为新地图");
      const name = textInput();
      name.placeholder = this.campaign ? "输入战役名称" : "输入新地图名称";
      name.required = true;
      const form = make("form"), save = make("button", "ce-primary", this.campaign ? "保存新战役" : "保存新地图");
      save.type = "submit";
      let attempt;
      form.onsubmit = async (e) => {
        e.preventDefault();
        if (this.busy) return;
        const title = name.value.trim();
        if (!title) {
          setStatus(status, "请为地图命名。", true);
          name.focus();
          return;
        }
        body.inert = true;
        save.disabled = true;
        d.querySelector("header button").disabled = true;
        d.oncancel = (e2) => e2.preventDefault();
        try {
          if (!attempt || attempt.title !== title || attempt.revision !== this.view.revision) {
            attempt = { title, revision: this.view.revision, id: newSaveRequestId() };
          }
          await this.writeMap(title, { overwrite: false, requestId: attempt.id });
          d.close();
        } catch (error) {
          body.inert = false;
          save.disabled = false;
          d.querySelector("header button").disabled = false;
          d.oncancel = null;
          setStatus(status, error.message, true);
          this.info("");
          name.focus();
        }
      };
      form.append(field(this.campaign ? "战役名称" : "地图名称", name), make("p", "ce-note", this.campaign ? "保存后可从战役编辑器的「我的战役」继续编辑或游玩。" : this.rounds ? "以当前模拟局势建立新地图，之后的修改将保存到新地图。" : "新地图会出现在征服菜单中，之后的修改将保存到新地图。"), save);
      body.append(form);
      name.focus();
    }
    async exit() {
      if (this.dialog || this.saving || this.campaign && this.busy) return;
      const leave = async () => {
        const token = this.token, wasCampaign = !!this.campaign;
        this.clear();
        this.host.leave(wasCampaign);
        try {
          await this.host.rpc("editor-close", { token });
        } catch (e) {
          this.host.notice(e.message);
        }
      };
      if (!this.dirty && !this.busy) {
        await leave();
        return;
      }
      const { body, d } = this.modal("退出编辑器");
      body.append(
        make("p", "", this.busy ? "结束本次编辑及模拟？" : "离开后会丢弃尚未保存的改动。"),
        actions(btn("继续编辑", () => d.close()), btn("退出", () => {
          d.close();
          leave();
        }, "ce-danger"))
      );
    }
  }
  root.Ew4ConquestEditor = { ConquestEditor };
})(globalThis);
