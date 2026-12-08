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
  function setStatus(e, message, bad = false) {
    e.textContent = message;
    e.classList.toggle("ce-error", bad);
  }
  const kindNames = { city: "城市", industry: "工厂", stable: "马厩", port: "港口", farmland: "农田" };
  const tabNames = { building: "建筑", unit: "部队／要塞", commander: "将领" };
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
    get blockMap() {
      return !!this.dialog || this.busy && !this.simulating;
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
    read(response, settled = false) {
      var _a, _b, _c, _d;
      if (response.savedMap !== void 0) this.savedMap = response.savedMap;
      this.view = response.view;
      this.rounds = (_a = response.simulatedRounds) != null ? _a : 0;
      this.canReset = (_b = response.canReset) != null ? _b : this.rounds > 0;
      this.pendingTarget = (_c = response.targetRound) != null ? _c : null;
      this.grades = (_d = response.commandersByUnit) != null ? _d : {};
      const round = this.view.round;
      const period = this.view.phase === "Finished" ? "战局结束" : this.pendingTarget != null && !settled ? "进行中" : "开局";
      this.economyPeriod = "第 " + round + " 回合" + period;
    }
    updateEconomy() {
      if (!this.economy || this.economy.parentNode !== this.root) {
        this.economy = make("details", "ce-economy");
        this.economy.open = matchMedia("(min-width: 700px) and (min-height: 480px)").matches;
        const summary = make("summary"), heading = make("strong", "", "各国库存");
        this.economyRound = make("small", "ce-economy-round");
        summary.append(heading, this.economyRound);
        const scroll = make("div", "ce-economy-scroll"), table = make("table");
        table.setAttribute("aria-label", "各国金钱和工业库存");
        const header = table.createTHead().insertRow();
        for (const name of ["国家", "金钱库存", "工业库存"]) {
          const th = make("th", "", name);
          th.scope = "col";
          header.append(th);
        }
        this.economyRows = table.createTBody();
        scroll.append(table);
        this.economy.append(summary, scroll);
        this.root.append(this.economy);
      }
      if (this.economyView === this.view) return;
      this.economyView = this.view;
      this.economyRound.textContent = this.economyPeriod;
      const rows = this.view.factions.map((faction) => {
        const row = make("tr");
        row.dataset.faction = faction.id;
        const country = make("th");
        country.scope = "row";
        country.append(this.host.flag(faction.country, 20, 13, faction), document.createTextNode(faction.name));
        row.append(country, make("td", "", faction.resources.money), make("td", "", faction.resources.industry));
        return row;
      });
      this.economyRows.replaceChildren(...rows);
    }
    clear() {
      var _a;
      if (this.pageExit) window.removeEventListener("pagehide", this.pageExit);
      this.pageExit = null;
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
      this.root.setAttribute("aria-label", "地图编辑器");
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
      identity.append(make("small", "", "地图编辑器"), this.mapName);
      this.counter = make("span", "ce-round");
      this.exitButton = btn("退出", () => this.exit(), "ce-plain");
      this.simButton = btn("模拟", () => this.simulationDialog());
      this.resetButton = btn("还原开局", () => this.resetDialog());
      this.saveButton = btn("保存", () => this.saveCurrent(), "ce-primary");
      this.saveAsButton = btn("另存为", () => this.saveDialog());
      controls.append(this.exitButton, identity, this.counter, this.simButton, this.resetButton, this.saveButton, this.saveAsButton);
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
      if (!this.active || this.busy || this.blockMap || !((_a = this.view.cells[cell]) == null ? void 0 : _a.active)) return;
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
      this.folded = false;
      this.info("");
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
      const canSave = !this.busy && this.pendingTarget == null;
      this.saveButton.hidden = !this.savedMap;
      this.saveButton.disabled = !canSave || !this.savedMap;
      this.saveButton.title = this.savedMap ? "保存到「" + this.savedMap.name + "」" : "";
      this.saveAsButton.title = "另存为一张新地图";
      if (this.pendingTarget != null) this.saveButton.title = this.saveAsButton.title = "完成或还原模拟后可保存";
      this.saveAsButton.disabled = !canSave;
      this.saveAsButton.classList.toggle("ce-primary", !this.savedMap);
      this.exitButton.disabled = !!this.saving;
    }
    redraw() {
      var _a, _b;
      if (!this.active || !this.root) return;
      const v = this.view, cell = v.cells[this.cell];
      this.updateToolbar();
      this.updateEconomy();
      this.inspect.replaceChildren();
      this.inspect.hidden = this.folded;
      this.toggle.hidden = !this.folded;
      const title = make("header", "ce-panel-title");
      title.append(make("strong", "", "地块编辑"), btn("收起", () => {
        this.folded = true;
        this.redraw();
      }, "ce-plain"));
      this.inspect.append(title);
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
      if (!cell) {
        this.inspect.append(make("p", "ce-hint", "点击地图上的六边格，编辑建筑、部队或将领。"));
        return;
      }
      const faction = v.factions.find((f) => f.id === cell.owner);
      const port = cell.buildingKind === "port";
      const deploymentOwner = port ? faction : cell.sea ? null : v.factions.find((f) => f.id === this.owners[this.cell]);
      const at = make("div", "ce-location");
      if (faction) at.append(this.host.flag(faction.country, 29, 17, faction));
      const labels = make("div");
      labels.append(
        make("strong", "", cell.name || cell.geographyName || (cell.sea ? "海域" : "陆地")),
        make("small", "", ((faction == null ? void 0 : faction.name) || "无主") + " · " + this.cell % v.width + ", " + Math.floor(this.cell / v.width))
      );
      at.append(labels);
      this.inspect.append(at);
      const nav = make("div", "ce-tabs");
      nav.setAttribute("role", "tablist");
      for (const [id, name] of Object.entries(tabNames)) {
        const b = btn(name, () => {
          this.tab = id;
          this.info("");
          this.redraw();
        });
        b.setAttribute("role", "tab");
        b.setAttribute("aria-selected", String(this.tab === id));
        nav.append(b);
      }
      const pane = make("div", "ce-panel-content");
      pane.inert = this.busy;
      this.inspect.append(nav, pane);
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
      const owner = !cell.owner ? choices(this.view.factions.map((f) => [f.id, f.name])) : null;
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
      if (cell.sea && (cell.geographyType === "impassable_sea" || cell.geographyType === "impassable_mountain")) {
        pane.append(make("p", "ce-note", "此格无法通航，请选择其他海格部署部队。"));
        return;
      }
      const factions = deploymentOwner ? [deploymentOwner] : this.view.factions.filter((f) => {
        var _a2;
        return !f.defeated && ((_a2 = this.options.units[f.id]) == null ? void 0 : _a2.length);
      });
      const owner = choices(factions.map((f) => [f.id, f.name]), (_c = (_b = (_a = unit == null ? void 0 : unit.owner) != null ? _a : deploymentOwner == null ? void 0 : deploymentOwner.id) != null ? _b : cell.owner) != null ? _c : this.view.activeFaction);
      owner.disabled = !!deploymentOwner || !!unit;
      const ownerLabel = deploymentOwner ? cell.buildingKind === "port" ? "港口归属" : "初始领土" : "势力";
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
      const list = choices([["", "无将领"], ...officers.map((c) => [c.id, c.name])], (_a = current == null ? void 0 : current.id) != null ? _a : "");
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
      if (this.busy) return;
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
        await this.host.show(this.view);
        this.info("修改已应用");
      } catch (e) {
        if (this.token === token) this.info(e.message, true);
      } finally {
        if (this.token === token) {
          this.busy = false;
          this.redraw();
          this.host.render();
        }
      }
    }
    simulationDialog() {
      if (this.pendingTarget != null) {
        this.simulate(0);
        return;
      }
      const { body, d, status } = this.modal("自动模拟");
      const n = make("input");
      n.type = "number";
      n.min = "1";
      n.step = "1";
      n.value = "5";
      n.required = true;
      const run = btn("开始模拟", async () => {
        const count = Number(n.value);
        if (!Number.isSafeInteger(count) || count < 1) {
          setStatus(status, "请输入正整数回合数。", true);
          return;
        }
        d.close();
        await this.simulate(count);
      }, "ce-primary");
      body.append(field(this.rounds ? "继续模拟的回合数" : "模拟回合数", n), actions(run));
      n.select();
    }
    async showSimulation(response, settled) {
      var _a;
      const previous = this.view;
      this.read(response, settled);
      if (this.unitId != null) {
        const unit = this.view.units.find((u) => u.id === this.unitId);
        if (unit) this.cell = unit.cell;
        else this.unitId = null;
      }
      if (this.cell != null && !((_a = this.view.cells[this.cell]) == null ? void 0 : _a.active)) this.cell = null;
      this.move = null;
      if (previous.revision !== this.view.revision || previous.round !== this.view.round) {
        this.redraw();
        await this.host.show(this.view);
      }
    }
    async simulate(rounds) {
      var _a, _b, _c, _d;
      if (this.busy) return;
      if (rounds > 0 || this.simulationStart == null) this.simulationStart = this.view.round;
      const token = this.token, start = this.simulationStart, target = (_a = this.pendingTarget) != null ? _a : this.view.round + rounds;
      this.busy = true;
      this.simulating = true;
      this.redraw();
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
            this.dirty = true;
            await this.showSimulation(r, true);
            if (this.token !== token) return;
            if (r.done) {
              this.info(this.view.phase === "Finished" ? "战局已结束" : "模拟完成");
              break;
            }
          }
          const counter = "已模拟 " + r.simulatedRounds + " 回合";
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
          this.redraw();
          this.host.render();
        }
      }
    }
    resetDialog() {
      const { body, d, status } = this.modal("还原到模拟前");
      body.append(make("p", "", "还原到开始模拟前的编辑开局？"), btn("还原开局", async () => {
        try {
          body.inert = true;
          const r = await this.host.rpc("editor-reset", { token: this.token, revision: this.view.revision });
          this.dirty = true;
          await this.showSimulation(r, false);
          d.close();
          this.redraw();
          this.info("已还原编辑开局");
        } catch (e) {
          body.inert = false;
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
      if (this.busy || this.dialog || this.pendingTarget != null || !this.savedMap) return;
      try {
        await this.writeMap(this.savedMap.name, { overwrite: true, mapId: this.savedMap.id });
      } catch (e) {
        this.info(e.message, true);
      }
    }
    saveDialog() {
      if (this.busy || this.dialog || this.pendingTarget != null) return;
      const { body, d, status } = this.modal("另存为新地图");
      const name = textInput();
      name.placeholder = "输入新地图名称";
      name.required = true;
      const form = make("form"), save = make("button", "ce-primary", "保存新地图");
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
      form.append(field("地图名称", name), make("p", "ce-note", this.rounds ? "以当前模拟局势建立新地图，之后的修改将保存到新地图。" : "新地图会出现在征服菜单中，之后的修改将保存到新地图。"), save);
      body.append(form);
      name.focus();
    }
    async exit() {
      if (this.dialog || this.saving) return;
      const leave = async () => {
        const token = this.token;
        this.clear();
        this.host.leave();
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
