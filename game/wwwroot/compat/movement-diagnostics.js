"use strict";
window.Ew4MovementDiagnostics = class {
  constructor(bridge, { notice, inBattle, build, resume, turns, experience, context }) {
    Object.assign(this, { bridge, notice, inBattle, build, resume, turns, experience, context });
    this.session = null;
    this.report = null;
    try {
      const saved = JSON.parse(localStorage.getItem("ew4.movementReport") || "null");
      if ((saved == null ? void 0 : saved.schema) === 1 && Array.isArray(saved.actions)) this.report = saved;
    } catch (_) {
    }
    this.modal = document.createElement("div");
    this.modal.id = "movement-diagnostics-modal";
    this.modal.className = "modal";
    this.modal.hidden = true;
    this.modal.innerHTML = '<section class="movement-diagnostics-panel" role="dialog" aria-modal="true" aria-labelledby="movement-diagnostics-title"><header><h2 id="movement-diagnostics-title">性能采样</h2><button id="movement-diagnostics-close" type="button" aria-label="关闭性能采样">返回游戏</button></header><p>开始后正常游玩：进入对局、拖动缩放、点选、移动、攻击、过回合和打开菜单都会记录。结束时点“停止并导出记录”。</p><p id="movement-diagnostics-status" role="status"></p><div class="movement-diagnostics-actions"><button id="movement-diagnostics-start" type="button">开始采样</button><button id="movement-diagnostics-stop" type="button">停止采样</button><button id="movement-diagnostics-export" type="button">导出采样记录</button></div><p id="movement-diagnostics-help">单次最长十分钟，切出游戏会结束采样。最近一份记录会保存在测试版内，重开后仍可导出。</p></section>';
    document.body.append(this.modal);
    const get = (id) => document.getElementById(id);
    this.status = get("movement-diagnostics-status");
    this.startButton = get("movement-diagnostics-start");
    this.stopButton = get("movement-diagnostics-stop");
    this.exportButton = get("movement-diagnostics-export");
    this.startButton.onclick = () => this.start();
    this.stopButton.onclick = () => this.stop();
    this.exportButton.onclick = () => {
      if (this.session) this.stop();
      if (this.report) {
        try {
          bridge.save(JSON.stringify(this.report));
        } catch (_) {
          this.status.textContent = "无法打开保存窗口，请重试";
        }
      }
    };
    get("movement-diagnostics-close").onclick = () => this.close();
    this.modal.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        this.close();
      }
      if (event.key === "Tab") {
        const buttons = [...this.modal.querySelectorAll("button:not(:disabled)")];
        const first = buttons[0], last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });
    const row = document.createElement("div");
    row.className = "setting-row settings-action-row";
    row.id = "movement-diagnostics";
    const caption = document.createElement("span");
    caption.textContent = "性能采样";
    const actions = document.createElement("div");
    actions.className = "save-transfer-actions";
    this.openButton = document.createElement("button");
    this.openButton.id = "movement-diagnostics-open";
    this.openButton.type = "button";
    this.openButton.className = "native-command blue";
    this.openButton.textContent = "采样与导出";
    this.openButton.onclick = () => this.open();
    actions.append(this.openButton);
    row.append(caption, actions);
    get("settings-content").prepend(row);
    const pauseButton = document.createElement("button");
    pauseButton.id = "pause-movement-diagnostics";
    pauseButton.className = "native-command blue";
    pauseButton.type = "button";
    pauseButton.textContent = "性能采样";
    pauseButton.onclick = () => this.open();
    get("pause-settings").after(pauseButton);
    get("pause-settings").parentElement.classList.add("has-movement-diagnostics");
    window.ew4PerformanceExportStatus = (message) => {
      this.status.textContent = message;
      if (!this.modal.hidden) this.notice(message);
    };
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.stop("background");
    });
    document.addEventListener("click", (event) => this.input(event), { capture: true, passive: true });
    document.addEventListener("change", (event) => this.input(event), { capture: true, passive: true });
    document.addEventListener("pointerdown", (event) => {
      if (this.session && event.target.id === "map") this.gesture = { x: event.clientX, y: event.clientY, started: performance.now(), id: event.pointerId };
    }, { capture: true, passive: true });
    document.addEventListener("pointerup", (event) => {
      var _a;
      if (this.session && ((_a = this.gesture) == null ? void 0 : _a.id) === event.pointerId) {
        const gesture = this.gesture;
        this.gesture = null;
        this.input(event, {
          kind: "mapGesture",
          distancePx: this.round(Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y)),
          durationMs: this.round(performance.now() - gesture.started)
        });
      }
    }, { capture: true, passive: true });
    document.addEventListener("pointercancel", () => {
      this.gesture = null;
    }, { capture: true, passive: true });
    this.sync();
  }
  open() {
    this.returnFocus = document.activeElement;
    this.sync();
    this.modal.hidden = false;
    (this.session ? this.exportButton : this.startButton).focus();
  }
  close() {
    var _a;
    this.modal.hidden = true;
    if ((_a = this.returnFocus) == null ? void 0 : _a.isConnected) this.returnFocus.focus();
  }
  sync() {
    var _a, _b, _c, _d;
    this.startButton.disabled = !!this.session;
    this.stopButton.disabled = !this.session;
    this.exportButton.disabled = !this.session && !this.report;
    this.exportButton.textContent = this.session ? "停止并导出记录" : "导出采样记录";
    const count = (_d = (_c = (_a = this.session) == null ? void 0 : _a.actions.length) != null ? _c : (_b = this.report) == null ? void 0 : _b.actions.length) != null ? _d : 0;
    this.status.textContent = this.session ? "正在后台采样，返回战场正常操作即可。" : this.report ? "已有 " + count + " 次操作记录，点击“导出采样记录”保存到手机。" : "尚未采样，请点击“开始采样”。";
  }
  start() {
    var _a, _b, _c, _d;
    if (this.session) return;
    try {
      const device = JSON.parse(this.bridge.start());
      device.browser = {
        userAgent: navigator.userAgent,
        hardwareConcurrency: (_a = navigator.hardwareConcurrency) != null ? _a : null,
        approximateDeviceMemoryGiB: (_b = navigator.deviceMemory) != null ? _b : null,
        maxTouchPoints: navigator.maxTouchPoints,
        viewportWidth: innerWidth,
        viewportHeight: innerHeight,
        devicePixelRatio,
        screenWidth: screen.width,
        screenHeight: screen.height,
        colorDepth: screen.colorDepth,
        orientation: (_d = (_c = screen.orientation) == null ? void 0 : _c.type) != null ? _d : null
      };
      this.previousStats = null;
      this.session = {
        device,
        started: performance.now(),
        startedAt: (/* @__PURE__ */ new Date()).toISOString(),
        build: this.build(),
        actions: [],
        requests: [],
        turnRequests: [],
        requestSequence: 0,
        dropped: 0,
        droppedRequests: 0,
        droppedTurnRequests: 0
      };
      Object.assign(this.session, {
        interactions: [],
        droppedInteractions: 0,
        frameGaps: { count: 0, totalMs: 0, maxMs: 0, over33Ms: 0, over50Ms: 0, over100Ms: 0, longest: [] },
        longTasks: { count: 0, totalMs: 0, maxMs: 0, longest: [] },
        resources: { count: 0, totalMs: 0, transferBytes: 0, longest: [] },
        observed: { longtask: false, resource: false },
        rendering: { frames: 0, totalCpuMs: 0, maxCpuMs: 0, maxQuads: 0, uploads: 0, evictions: 0, maxTexturePixels: 0, longest: [] }
      });
      this.observe(this.session);
      this.timer = setTimeout(() => this.stop("time-limit"), 6e5);
      this.sync();
      this.close();
      this.resume();
      this.notice("性能采样已开始。结束后打开暂停菜单中的“性能采样”导出记录。");
    } catch (_) {
      this.status.textContent = "无法开始性能采样，请重试";
    }
  }
  stop(reason = "manual") {
    var _a, _b, _c, _d, _e, _f, _g;
    const session = this.session;
    if (!session) return;
    clearTimeout(this.timer);
    cancelAnimationFrame(this.frameObserver);
    (_a = this.longTaskObserver) == null ? void 0 : _a.disconnect();
    (_b = this.resourceObserver) == null ? void 0 : _b.disconnect();
    this.gesture = null;
    if (this.selection) this.finish(this.selection.record, "interrupted");
    if (this.move) this.finish(this.move, "interrupted");
    if (this.attack) this.finish(this.attack, "interrupted");
    for (const record of /* @__PURE__ */ new Set([...session.actions, ...session.requests, ...session.turnRequests, ...(_c = session.pendingRequests) != null ? _c : []])) {
      if (record.status === "pending") this.finish(record, "interrupted");
    }
    this.session = null;
    let deviceSamples = null;
    try {
      deviceSamples = JSON.parse(this.bridge.stop());
    } catch (_) {
    }
    this.report = {
      schema: 1,
      metricsVersion: 3,
      version: session.build,
      startedAt: session.startedAt,
      endedBecause: reason,
      device: session.device,
      deviceSamples,
      actions: session.actions,
      droppedActions: session.dropped,
      requests: session.requests,
      droppedRequests: session.droppedRequests,
      turnRequests: session.turnRequests,
      droppedTurnRequests: session.droppedTurnRequests,
      requestTotals: session.requestTotals,
      requestGroups: session.requestGroups,
      requestRetention: {
        requests: "first 256 plus latest 768",
        turnRequests: "first 128 plus latest 384",
        totals: "All finished requests, including evicted details; groups bounded at 128 plus overflow. Inclusive phases overlap; .max and managedHeapBytesAfter use maximum."
      },
      metricNotes: {
        rendering: "drawCalls counts drawArrays/drawElements and textureUploadCalls counts texImage2D/texSubImage2D during renderer submission. sourceAllocationRgbaBytes estimates newly created source pixels times four, not actual GPU transfer or resident memory. resourceFrames retains up to 20 frames ranked by that estimate.",
        backendMs: "Inclusive phase totals in milliseconds; .max is the largest invocation, not an additional phase.",
        backendCounts: "Actual work counts during the request; absent counters mean that path was not recorded.",
        backendRuntime: "Includes sampling overhead. Allocations are request-thread bytes, CPU is all process threads, GC counts are process-wide; heap size is not live-object or GPU memory."
      },
      interactions: session.interactions,
      droppedInteractions: session.droppedInteractions,
      frameGaps: session.frameGaps,
      longTasks: session.longTasks,
      resources: session.resources,
      observed: session.observed,
      rendering: session.rendering,
      experience: ((_e = (_d = this.experience) == null ? void 0 : _d.call(this)) != null ? _e : []).filter((record) => record.at >= session.startedAt),
      turns: ((_g = (_f = this.turns) == null ? void 0 : _f.call(this)) != null ? _g : []).filter((turn) => turn.at >= session.startedAt).map(({ started, ...turn }) => turn)
    };
    let persisted = true;
    try {
      localStorage.setItem("ew4.movementReport", JSON.stringify(this.report));
    } catch (_) {
      persisted = false;
    }
    this.sync();
    if (!persisted) this.status.textContent = "采样已结束，应用内保存失败，请现在导出记录。";
    if (reason === "manual") this.notice("采样已结束，可以导出记录");
  }
  begin(op, started, context) {
    const session = this.session;
    if (!session || started < session.started) return null;
    if (session.actions.length >= 150) {
      session.dropped++;
      return null;
    }
    const record = {
      id: session.actions.length + 1,
      op,
      context,
      offsetMs: this.round(started - session.started),
      stages: {},
      status: "pending"
    };
    Object.defineProperty(record, "started", { value: started });
    Object.defineProperty(record, "lastFrame", { value: null, writable: true });
    if (op === "move") {
      if (this.move) this.finish(this.move, "superseded");
      this.move = record;
      record.frameIntervalsMs = [];
    }
    if (op === "attack") {
      if (this.attack) this.finish(this.attack, "superseded");
      this.attack = record;
      record.frameIntervalsMs = [];
    }
    session.actions.push(record);
    return record;
  }
  beginRequest(route, args, context) {
    var _a, _b;
    const session = this.session;
    if (!session) return null;
    const turnRequest = route === "action" && ["end", "ai", "ai_batch"].includes(args.op);
    const started = performance.now(), record = {
      id: ++session.requestSequence,
      route,
      op: (_a = args.op) != null ? _a : route,
      requestRecord: true,
      turnRequest,
      context,
      offsetMs: this.round(started - session.started),
      stages: {},
      status: "pending"
    };
    Object.defineProperty(record, "started", { value: started });
    if (session.requests.length >= 1024) {
      session.requests.splice(256, 1);
      session.droppedRequests++;
    }
    session.requests.push(record);
    if (turnRequest) {
      if (session.turnRequests.length >= 512) {
        session.turnRequests.splice(128, 1);
        session.droppedTurnRequests++;
      }
      session.turnRequests.push(record);
    }
    ((_b = session.pendingRequests) != null ? _b : session.pendingRequests = /* @__PURE__ */ new Set()).add(record);
    return record;
  }
  aggregateRequest(record) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l;
    const session = this.session;
    if (!session) return;
    (_a = session.pendingRequests) == null ? void 0 : _a.delete(record);
    const create = () => ({ count: 0, statuses: {}, dispatchMs: 0, maxDispatchMs: 0, backendMs: {}, backendCounts: {}, backendRuntime: {} });
    const totals = (_b = session.requestTotals) != null ? _b : session.requestTotals = create(), groups = (_c = session.requestGroups) != null ? _c : session.requestGroups = {};
    let key = JSON.stringify([record.route, record.op, (_e = (_d = record.context) == null ? void 0 : _d.round) != null ? _e : null]);
    if (!groups[key] && Object.keys(groups).length >= 128) key = "overflow";
    const group = (_f = groups[key]) != null ? _f : groups[key] = create();
    for (const target of [totals, group]) {
      target.count++;
      target.statuses[record.status] = ((_g = target.statuses[record.status]) != null ? _g : 0) + 1;
      target.dispatchMs += (_h = record.dispatchMs) != null ? _h : 0;
      target.maxDispatchMs = Math.max(target.maxDispatchMs, (_i = record.dispatchMs) != null ? _i : 0);
      for (const field of ["backendMs", "backendCounts", "backendRuntime"]) for (const [name, value] of Object.entries((_j = record[field]) != null ? _j : {})) {
        if (!Number.isFinite(value)) continue;
        const maximum = name.endsWith(".max") || name === "managedHeapBytesAfter";
        target[field][name] = maximum ? Math.max((_k = target[field][name]) != null ? _k : 0, value) : ((_l = target[field][name]) != null ? _l : 0) + value;
      }
    }
  }
  currentContext() {
    var _a, _b;
    try {
      return (_b = (_a = this.context) == null ? void 0 : _a.call(this)) != null ? _b : {};
    } catch (_) {
      return {};
    }
  }
  renderFrame(time, duration, ctx, battlefield, canvas, quadsBefore = 0) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o;
    const session = this.session;
    if (!session) return;
    const rendering = session.rendering, stats = (_a = ctx.stats) != null ? _a : {};
    if (!session.device.graphics && ((_b = ctx.renderer) == null ? void 0 : _b.gl)) {
      const gl = ctx.renderer.gl;
      try {
        const debug = gl.getExtension("WEBGL_debug_renderer_info");
        session.device.graphics = {
          vendor: gl.getParameter(gl.VENDOR),
          renderer: gl.getParameter(gl.RENDERER),
          version: gl.getParameter(gl.VERSION),
          shadingLanguageVersion: gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
          unmaskedVendor: debug ? gl.getParameter(debug.UNMASKED_VENDOR_WEBGL) : null,
          unmaskedRenderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : null,
          maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
          width: canvas.width,
          height: canvas.height
        };
      } catch (_) {
        session.device.graphics = { unavailable: true };
      }
    }
    rendering.frames++;
    rendering.totalCpuMs = this.round(rendering.totalCpuMs + duration);
    rendering.maxCpuMs = Math.max(rendering.maxCpuMs, this.round(duration));
    const quads = Math.max(0, ((_c = stats.quads) != null ? _c : 0) - quadsBefore);
    rendering.maxQuads = Math.max(rendering.maxQuads, quads);
    rendering.maxTexturePixels = Math.max(rendering.maxTexturePixels, (_d = ctx.sourcePixels) != null ? _d : 0);
    const frame = ctx.frameDiagnostics;
    if (frame) {
      rendering.drawCalls = ((_e = rendering.drawCalls) != null ? _e : 0) + frame.drawCalls;
      rendering.textureUploadCalls = ((_f = rendering.textureUploadCalls) != null ? _f : 0) + frame.textureUploadCalls;
      rendering.sourceAllocationRgbaBytes = ((_g = rendering.sourceAllocationRgbaBytes) != null ? _g : 0) + frame.sourceAllocationRgbaBytes;
      if (frame.uploads || frame.evictions || frame.textureUploadCalls) this.longest((_h = rendering.resourceFrames) != null ? _h : rendering.resourceFrames = [], {
        offsetMs: this.round(time - session.started),
        durationMs: this.round(duration),
        ...frame,
        context: this.currentContext()
      }, "sourceAllocationRgbaBytes");
    }
    if (((_i = this.previousStats) == null ? void 0 : _i.ctx) === ctx) {
      rendering.uploads += Math.max(0, ((_j = stats.uploads) != null ? _j : 0) - this.previousStats.uploads);
      rendering.evictions += Math.max(0, ((_k = stats.evictions) != null ? _k : 0) - this.previousStats.evictions);
    }
    this.previousStats = { ctx, uploads: (_l = stats.uploads) != null ? _l : 0, evictions: (_m = stats.evictions) != null ? _m : 0 };
    if (duration > 16.7) this.longest(rendering.longest, {
      offsetMs: this.round(time - session.started),
      durationMs: this.round(duration),
      quads,
      ...frame,
      texturePixels: ctx.sourcePixels,
      visibleUnits: (_n = battlefield.visibleUnits) == null ? void 0 : _n.length,
      visibleCells: (_o = battlefield.visibleCells) == null ? void 0 : _o.length,
      width: canvas.width,
      height: canvas.height,
      context: this.currentContext()
    });
  }
  longest(list, record, key = "durationMs") {
    list.push(record);
    list.sort((a, b) => b[key] - a[key]);
    if (list.length > 20) list.length = 20;
  }
  observe(session) {
    let previous = performance.now();
    const frame = (time) => {
      if (this.session !== session) return;
      const duration = time - previous;
      previous = time;
      if (duration >= 0) {
        const gaps = session.frameGaps;
        gaps.count++;
        gaps.totalMs = this.round(gaps.totalMs + duration);
        gaps.maxMs = Math.max(gaps.maxMs, this.round(duration));
        for (const threshold of [33, 50, 100]) if (duration > threshold) gaps["over" + threshold + "Ms"]++;
        if (duration > 50) this.longest(gaps.longest, { offsetMs: this.round(time - session.started), durationMs: this.round(duration), context: this.currentContext() });
      }
      this.frameObserver = requestAnimationFrame(frame);
    };
    this.frameObserver = requestAnimationFrame(frame);
    if (typeof PerformanceObserver === "undefined") return;
    try {
      this.longTaskObserver = new PerformanceObserver((list) => {
        if (this.session !== session) return;
        for (const entry of list.getEntries()) {
          const tasks = session.longTasks;
          tasks.count++;
          tasks.totalMs = this.round(tasks.totalMs + entry.duration);
          tasks.maxMs = Math.max(tasks.maxMs, this.round(entry.duration));
          this.longest(tasks.longest, { offsetMs: this.round(entry.startTime - session.started), durationMs: this.round(entry.duration), context: this.currentContext() });
        }
      });
      this.longTaskObserver.observe({ type: "longtask", buffered: false });
      session.observed.longtask = true;
    } catch (_) {
    }
    try {
      this.resourceObserver = new PerformanceObserver((list) => {
        if (this.session !== session) return;
        for (const entry of list.getEntries()) {
          if (!entry.name.startsWith(location.origin + "/content/")) continue;
          const resources = session.resources;
          resources.count++;
          resources.totalMs = this.round(resources.totalMs + entry.duration);
          resources.transferBytes += entry.transferSize || 0;
          this.longest(resources.longest, {
            path: new URL(entry.name).pathname,
            durationMs: this.round(entry.duration),
            offsetMs: this.round(entry.startTime - session.started),
            transferBytes: entry.transferSize || 0
          });
        }
      });
      this.resourceObserver.observe({ type: "resource", buffered: false });
      session.observed.resource = true;
    } catch (_) {
    }
  }
  input(event, extra = {}) {
    var _a, _b;
    const session = this.session;
    if (!session) return;
    const target = (_b = (_a = event.target).closest) == null ? void 0 : _b.call(_a, 'button,input,select,[role="button"],canvas');
    if (!target) return;
    if (session.interactions.length >= 256) {
      session.droppedInteractions++;
      return;
    }
    const started = performance.now(), record = {
      kind: event.type,
      target: target.id || target.getAttribute("role") || target.tagName.toLowerCase(),
      offsetMs: this.round(started - session.started),
      context: this.currentContext(),
      ...extra
    };
    session.interactions.push(record);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      record.feedbackSubmittedMs = this.round(performance.now() - started);
      record.after = this.currentContext();
    }));
  }
  round(ms) {
    return Math.round(ms * 1e3) / 1e3;
  }
  mark(record, stage) {
    if ((record == null ? void 0 : record.status) === "pending" && record.stages[stage] == null)
      record.stages[stage] = this.round(performance.now() - record.started);
  }
  selectionReady(record, selection) {
    if (this.selection) this.finish(this.selection.record, "superseded");
    this.selection = { record, selection };
    this.mark(record, "selectionReady");
  }
  finish(record, status) {
    var _a;
    if ((record == null ? void 0 : record.status) !== "pending") return;
    this.mark(record, "completed");
    record.status = status;
    if (record.requestRecord) this.aggregateRequest(record);
    if (((_a = this.selection) == null ? void 0 : _a.record) === record) this.selection = null;
    if (this.move === record) this.move = null;
    if (this.attack === record) this.attack = null;
  }
  frame(selection, motions, time, ctx, canvas, combatMotions) {
    if (this.selection) {
      const ready = this.selection;
      if (ready.selection === selection) {
        this.renderContext(ready.record, ctx, canvas);
        this.mark(ready.record, "selectionSubmitted");
        this.finish(ready.record, "complete");
      } else this.finish(ready.record, "superseded");
    }
    const move = this.move, motion = move && motions.get(move.unit);
    if (move && motion && move.stages.motionQueued != null && move.stages.arrived == null) {
      this.renderContext(move, ctx, canvas);
      this.mark(move, "animationSubmitted");
      if (time > motion.started) this.mark(move, "firstDisplacementSubmitted");
      this.recordFrame(move, time);
    }
    if ((move == null ? void 0 : move.stages.commandFinished) != null) {
      this.renderContext(move, ctx, canvas);
      this.mark(move, "readySubmitted");
      this.finish(move, "complete");
    }
    const attack = this.attack, combat = attack && (combatMotions == null ? void 0 : combatMotions.get(attack.unit));
    if (!attack) return;
    if (combat && time >= combat.started + combat.delay) {
      this.renderContext(attack, ctx, canvas);
      this.mark(attack, "attackAnimationSubmitted");
      if (time >= attack.shotTime) this.mark(attack, "firstShotSubmitted");
      this.recordFrame(attack, time);
    }
    if (attack.stages.damageQueued != null) this.mark(attack, "damageSubmitted");
    if (attack.stages.commandFinished != null) {
      this.renderContext(attack, ctx, canvas);
      this.mark(attack, "readySubmitted");
      this.finish(attack, "complete");
    }
  }
  recordFrame(record, time) {
    if (record.lastFrame != null) {
      if (record.frameIntervalsMs.length < 180) record.frameIntervalsMs.push(this.round(time - record.lastFrame));
      else record.framesTruncated = true;
    }
    record.lastFrame = time;
  }
  renderContext(record, ctx, canvas) {
    if (!record.render) record.render = { renderer: ctx.renderer ? "webgl" : "canvas", width: canvas.width, height: canvas.height };
  }
};
