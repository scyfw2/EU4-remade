"use strict";
(function(root) {
  const node = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== void 0) el.textContent = text;
    return el;
  };
  const format = (text, values) => String(text || "").replace(/\{(\w+)\}/g, (match, key) => {
    var _a;
    return (_a = values[key]) != null ? _a : match;
  });
  const resources = [["money", "金币"], ["industry", "工业"], ["food", "粮食"]];
  class Panel {
    constructor(api) {
      this.api = api;
      this.opened = false;
      this.serial = 0;
      this.order = [];
      this.context = null;
      this.revision = null;
      this.entry = node("button", "diplomacy-entry");
      this.entry.id = "open-diplomacy";
      this.entry.type = "button";
      this.entry.hidden = true;
      this.entry.title = this.entry.ariaLabel = "外交";
      this.entryFace = node("span", "diplomacy-entry-face");
      this.entryFace.append(this.icon("client/ui/diplomacy/handshake.png"));
      this.entry.append(this.entryFace);
      this.entry.onclick = () => this.open();
      this.modal = node("div", "modal diplomacy-modal");
      this.modal.id = "diplomacy-modal";
      this.modal.hidden = true;
      this.dialog = node("section", "dialog diplomacy-dialog");
      this.dialog.setAttribute("role", "dialog");
      this.dialog.setAttribute("aria-modal", "true");
      this.dialog.setAttribute("aria-labelledby", "diplomacy-title");
      this.header = node("header", "menu-bar");
      this.title = node("h2", "", "外交");
      this.title.id = "diplomacy-title";
      this.closeButton = node("button", "close-icon");
      this.closeButton.type = "button";
      this.closeButton.title = this.closeButton.ariaLabel = "关闭";
      this.closeButton.onclick = () => this.close();
      this.header.append(this.title, this.closeButton);
      this.player = node("div", "diplomacy-player");
      this.list = node("div", "diplomacy-list");
      this.list.tabIndex = 0;
      this.list.ariaLabel = "国家列表";
      this.confirm = node("section", "diplomacy-confirm");
      this.confirm.hidden = true;
      this.confirmCopy = node("p", "");
      this.confirmStats = node("p", "");
      this.aidFields = node("fieldset", "diplomacy-aid-fields");
      this.aidFields.ariaLabel = "援助数量";
      this.aidFields.hidden = true;
      this.aidInputs = resources.map(([key, label]) => {
        const field = node("label", "diplomacy-aid-field"), limit = node("span", "diplomacy-aid-limit"), input = node("input", "");
        input.type = "text";
        input.inputMode = "numeric";
        input.autocomplete = "off";
        input.maxLength = 19;
        input.placeholder = "0";
        input.setAttribute("aria-label", label);
        limit.id = "diplomacy-aid-limit-" + key;
        input.setAttribute("aria-describedby", limit.id);
        input.addEventListener("input", () => this.updateAid());
        field.append(node("span", "", label), input, limit);
        this.aidFields.append(field);
        return { key, input, limit };
      });
      this.transitSelect = node("select", "");
      this.transitSelect.ariaLabel = "选择转运协议或港口";
      this.transitSelect.hidden = true;
      this.transitSelect.onchange = () => {
        this.updateTransit();
        this.fit();
      };
      this.confirmActions = node("div", "diplomacy-confirm-actions");
      this.cancel = node("button", "native-command blue", "取消");
      this.submit = node("button", "native-command", "确认");
      this.cancel.type = this.submit.type = "button";
      this.cancel.onclick = () => this.cancelConfirmation();
      this.submit.onclick = () => this.execute();
      this.confirmActions.append(this.cancel, this.submit);
      this.confirm.append(this.confirmCopy, this.confirmStats, this.aidFields, this.transitSelect, this.confirmActions);
      this.result = node("p", "diplomacy-result");
      this.result.hidden = true;
      this.result.setAttribute("role", "status");
      this.result.setAttribute("aria-live", "polite");
      this.dialog.append(this.header, this.player, this.list, this.confirm, this.result);
      this.portMarker = node("span", "diplomacy-port-marker");
      this.portMarker.setAttribute("aria-hidden", "true");
      this.modal.append(this.dialog, this.portMarker);
      this.report = new ResourceReport(this);
      document.getElementById("play").append(this.entry, this.report.entry, this.modal);
      this.modal.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          this.back();
        } else if (e.key === "Tab") {
          const controls = [...this.dialog.querySelectorAll('button:not(:disabled),input:not(:disabled),[tabindex="0"]')].filter((el) => el.getClientRects().length), first = controls[0], last = controls[controls.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last == null ? void 0 : last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first == null ? void 0 : first.focus();
          }
        }
      });
      addEventListener("resize", () => this.fit());
      addEventListener("ew4uiscale", () => this.fit());
    }
    path(value) {
      return (value == null ? void 0 : value.startsWith("client/")) ? "/content/" + value.slice(7) : value;
    }
    icon(path) {
      const image = node("img", "");
      image.src = this.path(path);
      image.alt = "";
      return image;
    }
    get state() {
      return this.api.state();
    }
    sync() {
      const s = this.state, enabled = !!(s == null ? void 0 : s.diplomacyEnabled) && s.phase !== "Finished";
      this.entry.hidden = !enabled;
      this.entry.disabled = !!(s == null ? void 0 : s.dialogue) || !!(s == null ? void 0 : s.scenarioPopup) || this.api.blocked() || this.api.busy() && !this.api.aiRunning();
      const context = (s == null ? void 0 : s.battleId) + "/" + (s == null ? void 0 : s.playerFaction);
      if (this.context !== context) {
        this.reset();
        this.context = context;
      }
      const presentation = this.api.presentation();
      if (!this.snapshot && presentation) this.style(presentation);
      this.report.sync(s);
      if (this.opened && ((this.report.active ? this.report.entry.hidden : !enabled) || s.dialogue || s.scenarioPopup)) {
        this.close(false);
        return;
      }
      this.fit();
    }
    reset() {
      delete this.modal.dataset.portDock;
      this.serial++;
      this.opened = false;
      this.modal.hidden = true;
      this.pending = null;
      this.snapshot = null;
      this.revision = null;
      this.order = [];
      this.confirm.hidden = true;
      this.list.hidden = false;
      this.result.hidden = true;
      this.report.reset();
    }
    async open() {
      if (this.opened || this.entry.disabled || this.entry.hidden) return;
      this.opened = true;
      this.order = [];
      this.revision = null;
      this.result.hidden = true;
      this.modal.hidden = false;
      this.dialog.setAttribute("aria-busy", "true");
      this.closeButton.focus();
      try {
        await this.api.pause();
        if (!this.opened) return;
        await this.refresh();
      } catch (e) {
        this.api.notice(e.message);
        this.close();
      } finally {
        this.dialog.removeAttribute("aria-busy");
      }
    }
    close(resume = true) {
      if (this.submitting) return;
      const entry = this.report.active ? this.report.entry : this.entry;
      this.reset();
      if (!entry.hidden) entry.focus();
      if (resume) this.api.resume();
    }
    back() {
      if (!this.opened) return false;
      if (this.submitting) return true;
      if (this.pending) this.cancelConfirmation();
      else this.close();
      return true;
    }
    async refresh() {
      const serial = ++this.serial, context = this.context;
      const data = await this.api.rpc("diplomacy", {});
      await this.api.prepare(JSON.stringify(data.presentation) + JSON.stringify(this.state.factions.map((f) => f.name)));
      if (serial !== this.serial || !this.opened || context !== this.context) return;
      if (data.revision !== this.state.revision) {
        this.api.notice("战局已变化，请重新打开外交");
        this.close();
        return;
      }
      this.snapshot = data;
      this.revision = data.revision;
      this.render();
    }
    style(p) {
      this.presentation = p;
      const style = this.dialog.style;
      for (const key of ["textColor", "headerColor", "headerTextColor", "rowColor", "borderColor"]) style.setProperty("--diplomacy-" + key.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase()), p[key]);
      for (const key of ["fontSize", "titleFontSize", "gap", "rowHeight", "buttonSize"]) style.setProperty("--diplomacy-" + key.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase()), p[key] + "px");
      style.setProperty("--diplomacy-action-hit", Math.max(44, p.buttonSize) + "px");
      for (const key of ["backgroundImage", "titleImage", "closeImage", "patternImage", "warBackground", "demandBackground"]) style.setProperty("--diplomacy-" + key.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase()), 'url("' + this.path(p[key]) + '")');
      style.backgroundImage = p.backgroundImage === "client/ui/image_ui_hd/form_back.png" ? "none" : 'url("' + this.path(p.backgroundImage) + '")';
      style.backgroundSize = "100% 100%";
      this.dialog.dataset.originalFont = p.font;
      this.entryFace.style.setProperty("--diplomacy-entry-background", 'url("' + this.path(p.entryBackground) + '")');
      this.entryFace.firstElementChild.src = this.path(p.entryIcon);
      this.entry.title = this.entry.ariaLabel = p.title;
      if (!this.report.active) this.title.textContent = p.title;
      this.cancel.textContent = p.cancelText;
      this.submit.textContent = p.confirmText;
    }
    identity(f) {
      const el = node("div", "diplomacy-identity"), flag = this.icon(this.api.flag(f)), name = node("span", "diplomacy-name", f.name);
      flag.alt = f.name;
      el.append(flag, name);
      return el;
    }
    resources(f) {
      const el = node("div", "diplomacy-resources");
      if (f.id !== this.state.playerFaction && f.relation !== "allied") {
        el.hidden = true;
        return el;
      }
      for (const [key, label] of resources) {
        const item = node("span", "diplomacy-resource"), image = this.icon("client/ui/image_ui_hd/marker_" + key + ".png");
        item.ariaLabel = label + " " + f.resources[key];
        item.append(image, node("span", "", f.resources[key]));
        el.append(item);
      }
      return el;
    }
    capitalText(data, q) {
      var _a, _b;
      const p = this.presentation;
      return format(p.capitalText, { name: (data == null ? void 0 : data.capitalName) || p.noCapitalText, percent: (_a = q == null ? void 0 : q.lootPercent) != null ? _a : 0, used: ((_b = data == null ? void 0 : data.capital) == null ? void 0 : _b.treasuryCaptured) ? p.capturedText : "" });
    }
    showCapitalNotices(s) {
      var _a, _b;
      const p = this.presentation || this.api.presentation();
      if (!p) return;
      for (const capture of s.notices || []) {
        if (capture.kind !== "capital.captured" || capture.target !== s.playerFaction && capture.subject !== s.playerFaction) continue;
        const values = { name: ((_a = s.factions.find((f) => f.id === capture.subject)) == null ? void 0 : _a.name) || capture.subject, percent: capture.value };
        for (const resource of ["money", "industry", "food"]) values[resource] = ((_b = s.notices.find((n) => n.kind === "capital.loot." + resource && n.target === capture.subject)) == null ? void 0 : _b.value) || 0;
        this.api.notice(format(capture.target === s.playerFaction ? p.lootedText : p.lostTreasuryText, values));
      }
    }
    render() {
      var _a;
      const p = this.snapshot.presentation, s = this.state, scroll = this.list.scrollTop;
      this.style(p);
      const player = s.factions.find((f) => f.id === s.playerFaction), playerDetails = node("div", "diplomacy-player-details");
      playerDetails.append(this.resources(player), node("div", "diplomacy-capital", this.snapshot.playerCapitalName || p.noCapitalText));
      this.player.replaceChildren(this.identity(player), playerDetails);
      const quotes = new Map(this.snapshot.factions.map((f) => [f.id, f]));
      const score = (f) => f.defeated ? 3 : f.relation === "hostile" ? 0 : f.relation === "neutral" ? 1 : 2;
      if (!this.order.length) this.order = s.factions.filter((f) => f.id !== s.playerFaction).map((f, index) => ({ f, index })).sort((a, b) => score(a.f) - score(b.f) || a.index - b.index).map((e) => e.f.id);
      const rows = [];
      for (const id of this.order) {
        const f = s.factions.find((f2) => f2.id === id), data = quotes.get(id), q = data == null ? void 0 : data.quote;
        if (!f || !q) continue;
        const row = node("div", "diplomacy-row");
        row.dataset.faction = id;
        row.dataset.relation = f.defeated ? "defeated" : f.relation;
        const identity = this.identity(f), relation = node("span", "diplomacy-relation", p.relations[f.defeated ? 3 : f.relation === "allied" ? 0 : f.relation === "neutral" ? 1 : 2]);
        identity.append(relation);
        const details = node("div", "diplomacy-details"), stats = node("div", "diplomacy-stats", q.demandBlocked === "legacy" ? p.reasons.legacy : format(p.buildingsText, { remaining: q.remaining, initial: q.initial }));
        const progress = node("div", "diplomacy-progress", format(p.occupiedText, { count: q.occupied }));
        const reason = node("div", "diplomacy-reason");
        const enemy = f.relation === "hostile", block = enemy ? q.demandBlocked : q.warBlocked;
        reason.textContent = block ? p.reasons[block] || block : enemy ? format(p.chanceText, { chance: q.chance }) : "";
        const capital = node("div", "diplomacy-capital", this.capitalText(data, q));
        details.append(this.resources(f), stats, progress, capital, reason);
        const action = node("button", "diplomacy-action");
        action.type = "button";
        action.title = action.ariaLabel = enemy ? p.demandText : p.warText;
        action.disabled = !!block || this.submitting;
        const face = node("span", "native-command diplomacy-action-face " + (enemy ? "" : "red"));
        face.append(this.icon(enemy ? p.demandIcon : p.warIcon));
        action.dataset.op = enemy ? "demand_surrender" : "declare_war";
        action.dataset.target = id;
        action.append(face);
        action.onclick = () => this.ask(f, q, action.dataset.op);
        const actions = node("div", "diplomacy-actions");
        if (enemy && data.purchase) {
          const paid = node("button", "diplomacy-action");
          paid.type = "button";
          paid.title = paid.ariaLabel = "招降（支付金币与工业）";
          paid.dataset.op = "purchase_surrender";
          paid.dataset.target = id;
          paid.disabled = !!data.purchase.blocked && data.purchase.blocked !== "resources" || this.submitting;
          const face2 = node("span", "native-command diplomacy-action-face");
          face2.append(this.icon("client/ui/image_ui_hd/marker_money.png"));
          paid.append(face2);
          paid.onclick = () => this.ask(f, data.purchase, "purchase_surrender");
          actions.append(paid);
          details.append(node("div", "diplomacy-stats", "招降：金币 " + data.purchase.cost.money + " / 工业 " + data.purchase.cost.industry + (data.purchase.blocked === "resources" ? "（资源不足）" : data.purchase.blocked === "unpriced" ? "（部队缺少造价）" : "")));
          action.title = action.ariaLabel = p.demandText + "（概率）";
        }
        actions.append(action);
        if (data.aid) {
          row.classList.add("diplomacy-row-with-aid");
          const aid = node("button", "diplomacy-action");
          aid.type = "button";
          aid.dataset.op = "send_aid";
          aid.dataset.target = id;
          aid.disabled = this.submitting || resources.every(([key]) => data.aid[key] === "0");
          aid.title = aid.ariaLabel = aid.disabled ? "援助资源（暂无可转出的资源）" : "援助资源";
          aid.append(node("span", "native-command diplomacy-action-face diplomacy-aid-face", "援助"));
          aid.onclick = () => this.ask(f, data.aid, "send_aid");
          actions.append(aid);
        }
        if ((_a = data.transit) == null ? void 0 : _a.length) {
          row.classList.add("diplomacy-row-with-transit");
          const button = node("button", "diplomacy-action");
          button.type = "button";
          button.dataset.op = "sign_transit";
          button.dataset.target = id;
          button.title = button.ariaLabel = f.name + " 转运协议";
          button.disabled = this.submitting;
          const face2 = node("span", "native-command diplomacy-action-face diplomacy-aid-face");
          face2.append(this.icon("client/ui/image_recruit_hd/button_buyship.png"));
          button.append(face2);
          button.onclick = () => this.ask(f, data.transit, "sign_transit");
          actions.append(button);
          for (const t of data.transit.filter((t2) => t2.turns > 0))
            details.append(node("div", "diplomacy-stats", t.name + " · 剩余 " + t.turns + " 回合"));
        }
        row.append(identity, details, actions);
        rows.push(row);
      }
      this.list.replaceChildren(...rows);
      this.fit();
      this.list.scrollTop = scroll;
    }
    ask(f, q, op) {
      if (this.submitting || this.revision !== this.state.revision) return;
      const p = this.presentation;
      this.pending = { id: f.id, op, revision: this.revision };
      this.result.hidden = true;
      this.submit.disabled = false;
      this.aidFields.hidden = op !== "send_aid";
      this.transitSelect.hidden = op !== "sign_transit";
      if (op === "sign_transit") {
        this.pending.offers = q;
        this.confirmCopy.textContent = "与" + f.name + "签订转运协议";
        this.transitSelect.replaceChildren(...q.map((t) => {
          const opt = node("option", "", t.name + " · " + t.cost + " 金币 / 10 回合");
          opt.value = String(t.cell);
          return opt;
        }));
        this.updateTransit();
        this.confirmStats.hidden = false;
        this.list.hidden = true;
        this.confirm.hidden = false;
        this.transitSelect.focus();
        this.fit();
        return;
      }
      if (op === "send_aid") {
        this.pending.limit = q;
        this.confirmCopy.textContent = "向 " + f.name + " 援助资源";
        this.confirmStats.hidden = true;
        for (const { key, input, limit } of this.aidInputs) {
          input.value = "";
          input.disabled = q[key] === "0";
          limit.textContent = "最多 " + q[key];
        }
        this.updateAid();
        this.list.hidden = true;
        this.confirm.hidden = false;
        this.cancel.focus();
        this.fit();
        return;
      }
      if (op === "purchase_surrender") {
        this.submit.disabled = !!q.blocked;
        const percent = (n) => (n >= 0 ? "+" : "") + n + "%";
        this.confirmCopy.textContent = "招降 " + f.name + "？";
        this.confirmStats.textContent = "存活单位造价合计：金 " + q.baseCost.money + " / 工 " + q.baseCost.industry + "\n指挥官阵亡 " + percent(q.commanderPercent) + " · 阵营军团多 " + q.legionLead + " 支 " + percent(q.legionPercent) + " · 建筑 " + q.buildingLevels + " 级 " + percent(q.buildingPercent) + " · 兵力占优 " + percent(q.superiorityPercent) + " · 合计 " + percent(q.totalPercent) + "\n应付：金 " + q.cost.money + " / 工 " + q.cost.industry + "　现有：金 " + q.available.money + " / 工 " + q.available.industry + "\n招降后该军团直接战败：所有单位解散，名下城市、工厂、机场与港口由你接管，其余无设施领土转为无主。";
        this.confirmStats.hidden = false;
        this.list.hidden = true;
        this.confirm.hidden = false;
        this.cancel.focus();
        this.fit();
        return;
      }
      this.confirmCopy.textContent = format(op === "declare_war" ? p.warConfirmation : p.demandConfirmation, { name: f.name }) + (op === "declare_war" && f.relation === "allied" ? " " + p.alliedWarning : "");
      this.confirmStats.textContent = op === "declare_war" ? "" : format(p.buildingsText, { remaining: q.remaining, initial: q.initial }) + " · " + format(p.occupiedText, { count: q.occupied }) + " · " + format(p.chanceText, { chance: q.chance });
      if (op !== "declare_war") this.confirmStats.textContent += "\n" + format(p.coreText, { count: q.sharedCores, initial: q.initial, bonus: q.breakdown ? Number(q.breakdown.corePercent.toFixed(2)) : q.coreBonus, pair: q.pairBonus > 0 ? "+" + q.pairBonus : q.pairBonus }) + "\n" + this.capitalText(this.snapshot.factions.find((d) => d.id === f.id), q);
      if (op === "demand_surrender" && q.breakdown) {
        const b = q.breakdown, points = (n) => (n > 0 ? "+" : "") + Number(n.toFixed(2)) + " 个百分点";
        this.confirmStats.textContent += "\n核心失守 " + points(b.lossPercent) + " · 我方占领 " + points(b.occupationPercent) + " · 重叠核心 " + points(b.corePercent) + "\n将领阵亡 " + (b.initialCommanders == null ? "（初始记录缺失）" : b.deadCommanders + "/" + b.initialCommanders) + " " + points(b.commanderPercent) + " · 阵营军团多 " + b.legionLead + " 支 " + points(b.legionPercent) + "\n建筑 " + b.buildingLevels + " 级 " + points(b.buildingPercent) + " · 兵力占优 " + points(b.superiorityPercent) + " · 概率上限 " + b.maximumChance + "%";
      }
      this.confirmStats.hidden = op === "declare_war";
      this.list.hidden = true;
      this.confirm.hidden = false;
      this.cancel.focus();
      this.fit();
    }
    updateTransit() {
      var _a;
      if (((_a = this.pending) == null ? void 0 : _a.op) !== "sign_transit") return;
      const t = this.pending.offers.find((o) => o.cell === Number(this.transitSelect.value));
      if (!t) return;
      this.pending.cell = t.cell;
      this.pending.treatyName = t.name;
      const rights = t.cell < 0 ? "可使用对方的城市、工厂、马厩转运我方粮食。" : "可在该港装卸及停靠补给。我方港存 " + t.stock + "。";
      this.confirmStats.textContent = rights + " 支付 " + t.cost + " 金币，" + (t.turns ? "剩余期限由 " + t.turns + " 增至 " + (t.turns + 10) : "生效 10") + " 回合。" + (t.affordable ? "" : " 金币不足或对方无法收款。");
      this.submit.disabled = this.submitting || !t.affordable;
    }
    updateAid() {
      var _a;
      if (((_a = this.pending) == null ? void 0 : _a.op) !== "send_aid") return;
      const aid = {};
      let valid = true;
      for (const { key, input } of this.aidInputs) {
        const raw = input.value.trim(), value = raw.replace(/^0+/, "") || "0", limit = this.pending.limit[key];
        const fits = /^\d*$/.test(raw) && (value.length < limit.length || value.length === limit.length && value <= limit);
        input.setAttribute("aria-invalid", String(!fits));
        valid = valid && fits;
        aid[key] = value;
      }
      this.pending.aid = valid && resources.some(([key]) => aid[key] !== "0") ? aid : null;
      this.submit.disabled = this.submitting || !this.pending.aid;
    }
    cancelConfirmation() {
      if (this.submitting) return;
      this.pending = null;
      this.confirm.hidden = true;
      this.list.hidden = false;
      this.closeButton.focus();
      this.fit();
    }
    async execute() {
      var _a, _b;
      if (this.submitting || this.submit.disabled || !this.pending || this.api.busy()) return;
      if (this.pending.revision !== this.state.revision) {
        this.cancelConfirmation();
        await this.refresh();
        return;
      }
      this.submitting = true;
      this.submit.disabled = this.cancel.disabled = this.closeButton.disabled = true;
      const pending = this.pending, name = ((_a = this.state.factions.find((f) => f.id === pending.id)) == null ? void 0 : _a.name) || pending.id;
      const sendingAid = pending.op === "send_aid";
      if (sendingAid) this.aidFields.disabled = true;
      try {
        await this.api.action(pending.op, sendingAid ? { target: pending.id, aid: pending.aid } : pending.op === "sign_transit" ? { target: pending.id, cell: pending.cell } : { target: pending.id });
        const notice = (_b = this.state.notices) == null ? void 0 : _b.find((n) => ["diplomacy.war", "diplomacy.accepted", "diplomacy.refused"].includes(n.kind));
        this.pending = null;
        this.confirm.hidden = true;
        this.list.hidden = false;
        if (this.state.phase === "Finished") {
          this.reset();
          return;
        }
        await this.refresh();
        if (this.opened) {
          this.result.textContent = pending.op === "sign_transit" ? name + " · " + pending.treatyName + "协议已生效" : sendingAid ? "已援助 " + name + "　" + resources.filter(([key]) => pending.aid[key] !== "0").map(([key, label]) => label + " " + pending.aid[key]).join("、") : format((notice == null ? void 0 : notice.kind) === "diplomacy.war" ? this.presentation.declaredText : (notice == null ? void 0 : notice.kind) === "diplomacy.accepted" ? this.presentation.acceptedText : this.presentation.refusedText, { name });
          this.result.hidden = false;
          this.closeButton.focus();
          this.fit();
        }
      } catch (e) {
        this.api.notice(e.message);
        this.pending = null;
        this.confirm.hidden = true;
        this.list.hidden = false;
        try {
          await this.refresh();
        } catch (_) {
        }
      } finally {
        this.submitting = false;
        this.aidFields.disabled = false;
        this.submit.disabled = this.cancel.disabled = this.closeButton.disabled = false;
        if (this.snapshot && this.opened) this.render();
      }
    }
    fit() {
      var _a;
      const p = this.presentation, rootStyle = getComputedStyle(document.documentElement), scale = Number(rootStyle.getPropertyValue("--battle-scale")) || 1;
      const anchor = ["undo-move", "skip-ai"].map((id) => document.getElementById(id)).find((el) => !el.hidden), rect = anchor == null ? void 0 : anchor.getBoundingClientRect();
      const size = ((rect == null ? void 0 : rect.width) || 20 * scale) * ((p == null ? void 0 : p.entrySize) || 27) / 27, hit = Math.max(44, size), left = parseFloat(rootStyle.getPropertyValue("--screen-corner-inset")) || 2;
      this.entry.style.width = this.entry.style.height = hit + "px";
      this.entryFace.style.width = this.entryFace.style.height = size + "px";
      this.entry.style.left = left + "px";
      this.entry.style.bottom = (rect ? innerHeight - rect.top + Math.max(4, ((p == null ? void 0 : p.entryGap) || 8) - (hit - size) / 2) : size + 12) + "px";
      this.report.fit(size, hit, left, (p == null ? void 0 : p.entryGap) || 8);
      if (!this.opened || !p) return;
      const safeWidth = Number.parseFloat(rootStyle.getPropertyValue("--screen-safe-width")) || innerWidth, safeHeight = Number.parseFloat(rootStyle.getPropertyValue("--screen-safe-height")) || innerHeight;
      const preview = ((_a = this.pending) == null ? void 0 : _a.op) === "sign_transit" && this.pending.cell >= 0 && !this.confirm.hidden;
      const wide = safeWidth >= 560 && safeWidth > safeHeight;
      if (preview) this.modal.dataset.portDock = wide ? "right" : "bottom";
      else delete this.modal.dataset.portDock;
      const width = preview && wide ? Math.floor(safeWidth / 2) - 12 : safeWidth - 16;
      this.dialog.style.width = Math.min(this.report.active ? 820 : p.width, Math.max(240, width)) + "px";
      this.dialog.style.maxHeight = (preview && !wide ? Math.floor(safeHeight / 2) : safeHeight - 16) + "px";
      if (preview) {
        const target = this.api.locatePort(this.pending.cell, this.dialog.getBoundingClientRect(), wide);
        this.modal.dataset.portDock = target.side;
        this.portMarker.style.left = target.x + "px";
        this.portMarker.style.top = target.y + "px";
      }
    }
  }
  class ResourceReport {
    constructor(panel) {
      this.panel = panel;
      this.entry = node("button", "diplomacy-entry resource-report-entry");
      this.entry.type = "button";
      this.entry.id = "open-resource-report";
      this.entry.hidden = true;
      this.entry.setAttribute("aria-haspopup", "dialog");
      this.entry.setAttribute("aria-controls", "diplomacy-modal");
      this.entry.title = this.entry.ariaLabel = "资源来源";
      this.face = node("span", "diplomacy-entry-face");
      const bars = node("span", "report-bars");
      bars.setAttribute("aria-hidden", "true");
      bars.append(node("i"), node("i"), node("i"));
      this.face.append(bars);
      this.entry.append(this.face);
      this.entry.onclick = () => this.open();
      this.body = node("section", "resource-report");
      this.body.id = "resource-report";
      this.body.hidden = true;
      panel.dialog.append(this.body);
      this.active = false;
    }
    sync(s) {
      this.entry.hidden = !s || s.phase === "Finished" || !s.playerFaction || !!s.tutorialCheckpoint;
      this.entry.disabled = this.panel.entry.disabled || !!(s == null ? void 0 : s.story) || !!(s == null ? void 0 : s.orderReaction);
    }
    fit(size, hit, left, gap) {
      if (this.entry.hidden) return;
      const base = this.panel.entry.style;
      const above = parseFloat(base.bottom) + (this.panel.entry.hidden ? 0 : hit + Math.max(3, gap - (hit - size) / 2));
      this.entry.style.width = this.entry.style.height = hit + "px";
      this.entry.style.left = left + "px";
      this.entry.style.bottom = above + "px";
      this.face.style.width = this.face.style.height = size + "px";
      this.face.style.setProperty("--diplomacy-entry-background", this.panel.entryFace.style.getPropertyValue("--diplomacy-entry-background"));
    }
    reset() {
      var _a;
      if (!this.active) return;
      this.active = false;
      this.data = null;
      this.panel.dialog.removeAttribute("aria-busy");
      this.panel.dialog.classList.remove("show-resource-report");
      this.panel.title.textContent = ((_a = this.panel.presentation) == null ? void 0 : _a.title) || "外交";
      this.body.hidden = true;
      this.body.replaceChildren();
    }
    async open() {
      const p = this.panel;
      if (p.opened || this.entry.hidden || this.entry.disabled) return;
      const serial = ++p.serial;
      this.active = p.opened = true;
      p.modal.hidden = this.body.hidden = false;
      p.dialog.classList.add("show-resource-report");
      p.title.textContent = "资源来源";
      this.body.replaceChildren(node("div", "report-status", "正在统计…"));
      p.dialog.setAttribute("aria-busy", "true");
      p.fit();
      p.closeButton.focus();
      try {
        await p.api.pause();
        if (p.serial !== serial) return;
        const data = await p.api.rpc("resource-sources", {});
        if (p.serial !== serial) return;
        if (!p.state || data.round !== p.state.round || data.revision != null && data.revision !== p.state.revision) throw new Error("战局已变化，请重新打开资源来源");
        this.data = data;
        this.render();
      } catch (e) {
        if (p.serial === serial) {
          p.api.notice(e.message);
          p.close();
        }
      } finally {
        if (p.serial === serial) p.dialog.removeAttribute("aria-busy");
      }
    }
    render() {
      const p = this.panel, player = p.state.factions.find((f) => f.id === p.state.playerFaction);
      const strip = node("div", "report-stock"), country = node("div", "report-owner");
      country.append(p.icon(p.api.flag(player)), node("span", "", player.name), node("small", "", "第 " + this.data.round + " 回合"));
      strip.append(country);
      const main = node("div", "report-main");
      main.tabIndex = 0;
      const choose = (key) => {
        for (const button of strip.querySelectorAll("button")) button.setAttribute("aria-pressed", String(button.dataset.stat === key));
        this.show(main, key, "value");
        main.scrollTop = 0;
      };
      for (const [key, label] of [["money", "现有金钱"], ["industry", "现有工业"], ["food", "国家粮储"]]) {
        const tab = this.button(void 0, "report-stock-tab", () => choose(key));
        tab.dataset.stat = key;
        tab.append(p.icon("client/ui/image_ui_hd/marker_" + key + ".png"), node("span", "", label), node("b", "", this.format(this.data.resources[key].stock)));
        strip.append(tab);
      }
      this.body.replaceChildren(strip, main);
      choose("money");
    }
    site(row) {
      const type = { city: "城市", industry: "工厂", stable: "马厩", farmland: "农田", port: "港口" }[row.kind] || row.kind || "其他";
      const pos = row.cell >= 0 ? "(" + row.cell % this.panel.state.width + ", " + Math.floor(row.cell / this.panel.state.width) + ")" : "";
      return { type, position: pos, label: row.name || [type, pos].join(" ").trim() };
    }
    show(main, key, metric) {
      const data = this.data.resources[key], districts = key === "food" && this.data.regionalSupply !== false, rows = data.rows || [];
      const summary = node("div", "report-summary");
      const metrics = [["value", "上缴国库"], ["relief", "国家救济"], ["local", "地方产量"], ["delivered", "地方支出"], ["stored", "地方存粮"]];
      if (districts) {
        for (const [field, label] of metrics) {
          const total = field === "value" ? data.income : field === "relief" ? data.spent : rows.reduce((acc, r) => acc + (r[field] || 0), 0);
          const pick = this.button(void 0, "report-metric", () => {
            this.show(main, key, field);
            main.querySelector('[data-field="' + field + '"]').focus();
          });
          pick.dataset.field = field;
          pick.setAttribute("aria-pressed", String(field === metric));
          pick.append(node("span", "", label), node("b", "", this.format(total)));
          summary.append(pick);
        }
      }
      const caption = districts ? metrics.find(([key2]) => metric === key2)[1] : "预计收入";
      const note = districts ? this.data.round === 1 ? "第 1 回合尚未结算产粮。国家粮、地方存粮和部队口粮分别计算。" : "上缴、救济、产量和支出为本回合实绩，存粮为当前余量。" : key === "food" ? "下回合预计产粮 " + this.format(data.income) + "，部队预计消耗 " + this.format(data.spent) + "。" : "按现有据点与加成估算下回合收入。";
      const list = rows.map((r) => ({ ...r, ...this.site(r), amount: r[metric] || 0 })).filter((r) => r.amount > 0 || districts).sort((a, b) => b.amount - a.amount || a.cell - b.cell);
      const sum = list.reduce((n, row) => n + row.amount, 0);
      const groups = [];
      for (const r of list) {
        if (!r.amount) continue;
        const i = Math.min(groups.length, 5);
        if (!groups[i]) groups.push({ name: i === 5 ? "其余据点" : r.label, value: 0 });
        groups[i].value += r.amount;
        r.group = i;
      }
      const grid = node("div", "report-columns"), details = node("section", "report-details");
      const tools = node("div", "report-tools"), filter = node("input", "report-filter");
      filter.type = "search";
      filter.placeholder = "搜索地名或建筑";
      filter.setAttribute("aria-label", "搜索地名或建筑");
      const count = node("span", "report-count");
      tools.append(count, filter);
      const ledger = node("div", "report-list");
      ledger.tabIndex = 0;
      ledger.setAttribute("aria-label", caption + "明细");
      let group = null;
      const draw = () => {
        const query = filter.value.trim().toLowerCase();
        const shown = list.filter((r) => (group === null || r.group === group) && (!query || (r.label + " " + r.type + " " + r.position).toLowerCase().includes(query)));
        count.textContent = "明细 · " + shown.length + " 项";
        ledger.replaceChildren();
        ledger.scrollTop = 0;
        if (!shown.length) {
          ledger.append(node("p", "report-status", list.length ? "没有匹配的据点" : "暂无来源"));
          return;
        }
        for (const r of shown) {
          const line = node("div", "report-line"), place = node("div", "report-place");
          const hint = [r.name ? r.type : "", r.level > 0 ? r.level + "级" : "", r.name ? r.position : "", districts && r.cell >= 0 && r.connected != null ? r.connected ? "通往首都" : "与首都隔离" : ""].filter(Boolean);
          place.append(node("b", "", r.label), node("small", "", hint.join(" · ")));
          const share = sum ? r.amount / sum : 0;
          const bar = node("span", "report-bar"), fill = node("i");
          fill.style.width = 100 * share + "%";
          if (groups[r.group]) fill.style.backgroundColor = groups[r.group].color;
          bar.append(fill);
          line.append(place, bar, node("b", "report-value", this.format(r.amount)), node("span", "report-share", this.percent(share)));
          ledger.append(line);
        }
      };
      filter.oninput = draw;
      const chart = this.breakdown(groups, caption, (id) => {
        group = id;
        filter.value = "";
        draw();
      });
      details.append(tools, ledger);
      grid.append(chart, details);
      draw();
      main.replaceChildren();
      if (districts) main.append(summary);
      main.append(grid, node("p", "report-footnote", note));
    }
    button(text, cls, activate) {
      const b = node("button", cls, text);
      b.type = "button";
      b.onclick = activate;
      return b;
    }
    breakdown(groups, caption, detail) {
      const sum = groups.reduce((s, g) => s + g.value, 0);
      const chart = node("div", "report-chart"), legend = node("div", "report-legend");
      const colors = ["#b47526", "#3f7579", "#a14b38", "#627e43", "#58628a", "#875476", "#7e7462"];
      const pie = node("div", "report-ring"), center = node("div", "report-total");
      center.append(node("span", "", caption), node("b", "", this.format(sum)));
      pie.append(center);
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 120 120");
      svg.setAttribute("aria-hidden", "true");
      let offset = 0;
      groups.forEach(({ name, value }, i) => {
        const share = sum ? value / sum : 0, color = colors[i % colors.length];
        groups[i].color = color;
        if (share) {
          const c = document.createElementNS(svg.namespaceURI, "circle"), length = 2 * Math.PI * 50;
          for (const [attr, val] of Object.entries({
            cx: 60,
            cy: 60,
            r: 50,
            fill: "none",
            stroke: color,
            "stroke-width": 16,
            "stroke-dasharray": share * length + " " + length,
            "stroke-dashoffset": -length * offset,
            transform: "rotate(-90 60 60)"
          })) c.setAttribute(attr, val);
          svg.append(c);
          offset += share;
        }
        const row = this.button(void 0, "report-slice", () => {
          const shown = row.getAttribute("aria-pressed") === "true";
          for (const other of legend.children) other.setAttribute("aria-pressed", String(!shown && other === row));
          detail(shown ? null : i);
        });
        row.setAttribute("aria-pressed", "false");
        row.style.setProperty("--ink", color);
        row.title = "筛选" + name + "明细";
        row.append(node("span", "", name), node("b", "", this.format(value)), node("small", "", this.percent(share)));
        legend.append(row);
      });
      if (!groups.length) legend.append(node("span", "report-no-source", "暂无来源"));
      pie.prepend(svg);
      chart.append(pie, legend);
      return chart;
    }
    format(n) {
      return Number(n).toLocaleString("zh-CN");
    }
    percent(share) {
      return share > 0 && share < 1e-3 ? "<0.1%" : Number((share * 100).toFixed(1)) + "%";
    }
  }
  root.Ew4Diplomacy = { Panel };
})(window);
