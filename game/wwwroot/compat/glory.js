"use strict";
window.Glory3D = (() => {
  var _a;
  const scenario = "campaign2_17", europe = "conquest1", B = Ew4Battlefield;
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const ctl = { pitch: 43, yaw: 0, enabled: true, editor: false };
  let tour = null, bareTowns = false;
  const names = {
    PARIS: "巴黎",
    LONDON: "伦敦",
    AMSTERDAM: "阿姆斯特丹",
    BERLIN: "柏林",
    VIENNA: "维也纳",
    MADRID: "马德里",
    ROME: "罗马",
    ISTANBUL: "伊斯坦布尔",
    MOSCOW: "莫斯科",
    OTTAWA: "渥太华",
    CAIRO: "开罗",
    WASHINGTON: "华盛顿"
  };
  let renderer, board, overlay, layer, panel, previous = "", fault = null, drawn = false, wasOn = false;
  let cs = 1, sn = 0, foreshorten = 1, rise = 0;
  function cityPivot(sign) {
    const offset = sign * 6 * rise / foreshorten;
    view.x += sn * offset;
    view.y += cs * offset;
  }
  function axes() {
    if (tour) cityPivot(1);
    const angle = ctl.yaw * Math.PI / 180, tilt = ctl.pitch * Math.PI / 180;
    cs = Math.cos(angle);
    sn = Math.sin(angle);
    foreshorten = Math.cos(tilt);
    rise = Math.sin(tilt);
    if (tour) cityPivot(-1);
  }
  axes();
  const demo = (_a = document.currentScript) == null ? void 0 : _a.hasAttribute("data-glory-demo");
  const editing = () => !!(conquestEditor == null ? void 0 : conquestEditor.active);
  const isGlory = () => {
    var _a2, _b, _c, _d;
    return !!(((_a2 = state == null ? void 0 : state.cells) == null ? void 0 : _a2.length) && ((_d = (_c = (_b = manifest == null ? void 0 : manifest.maps) == null ? void 0 : _b[state.map]) == null ? void 0 : _c.tiles) == null ? void 0 : _d.length));
  };
  const choosingBounds = () => editing() && conquestEditor.pickingBounds;
  const enabled = () => editing() ? ctl.editor : ctl.enabled;
  const active = () => isGlory() && enabled() && !fault && !choosingBounds();
  let cachedArea, areaState;
  function bounds() {
    if (areaState !== state) {
      cachedArea = GloryTerrain.bounds(state);
      areaState = state;
    }
    return cachedArea;
  }
  function fit(w, h) {
    const { W, H } = bounds();
    return Math.min(w / (W + 84), Math.max(100, h - 96) / ((H + 64) * foreshorten + 65));
  }
  function delta(dx, dy) {
    return { x: cs * dx + sn * dy / foreshorten, y: -sn * dx + cs * dy / foreshorten };
  }
  function project(p, h = 4) {
    const x = p.x - view.x, z = p.y - view.y;
    return { ...p, x: view.x + x * cs - z * sn, y: view.y + (x * sn + z * cs) * foreshorten - (h - 4) * rise };
  }
  function screen(p, h = 4) {
    const q = project(p, h);
    return { x: viewport.w / 2 + (q.x - view.x) * view.zoom, y: viewport.h / 2 + (q.y - view.y) * view.zoom };
  }
  function inverse(x, y) {
    const dd = delta((x - viewport.w / 2) / view.zoom, (y - viewport.h / 2) / view.zoom);
    return { x: view.x + dd.x, y: view.y + dd.y };
  }
  function constrain(w, h) {
    const { left, top, W, H } = bounds();
    view.zoom = clamp(view.zoom, Math.min(3, fit(w, h) * 0.85), tour ? 14 : 5.6);
    const dx = Math.min(24, W / 2), dy = Math.min(24, H / 2);
    view.x = clamp(view.x, left + dx, left + W - dx);
    view.y = clamp(view.y, top + dy, top + H - dy);
  }
  function focus(x, y, z) {
    view.x = x;
    view.y = y;
    view.zoom = z;
    clampView();
    requestRender();
  }
  function overview() {
    ctl.yaw = 0;
    axes();
    const { left, top, W, H } = bounds();
    focus(left + W / 2, top + H / 2, fit(innerWidth, innerHeight));
    refresh();
  }
  function homeCell() {
    var _a2, _b, _c, _d;
    const target = (_a2 = state.theater) == null ? void 0 : _a2.focus;
    if ((_b = state.cells[target]) == null ? void 0 : _b.active) return target;
    let best = -1, home = -1;
    for (const [i, c] of state.cells.entries()) {
      if (!c.active || c.owner !== state.playerFaction || c.buildingKind !== "city") continue;
      const score = (((_c = c.buildingImage) == null ? void 0 : _c.startsWith("capital_")) ? 16 : 0) + (c.buildingLevel || 0);
      if (score > best) {
        best = score;
        home = i;
      }
    }
    const first = state.units.find((u) => {
      var _a3;
      return u.owner === state.playerFaction && ((_a3 = state.cells[u.cell]) == null ? void 0 : _a3.active);
    });
    if (mode === 1 && first) return first.cell;
    return home >= 0 ? home : (_d = first == null ? void 0 : first.cell) != null ? _d : -1;
  }
  function reset() {
    stopTurn();
    tour = null;
    ctl.yaw = 0;
    ctl.pitch = 43;
    axes();
    if (editing()) return overview();
    const home = homeCell();
    if (home < 0) return overview();
    const p = B.point(home, state.width);
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    const z = clamp(Math.min(w / 1030, h / 600), 0.83, 2.35);
    const { left, top, W, H } = bounds();
    const dx = Math.min(W / 2, 0.445 * w / z), dy = Math.min(H / 2, 0.42 * h / (z * foreshorten));
    focus(clamp(p.x, left + dx, left + W - dx), clamp(p.y, top + dy, top + H - dy), z);
    refresh();
  }
  function fleet() {
    var _a2, _b, _c, _d, _e, _f;
    const cells = state.units.filter((u) => {
      var _a3;
      return u.layer !== "air" && ((_a3 = state.cells[u.cell]) == null ? void 0 : _a3.sea);
    });
    const wanted = (_a2 = selection == null ? void 0 : selection.cell) != null ? _a2 : selected == null ? void 0 : selected.cell;
    const ship = (_e = (_d = (_c = (_b = cells.find((u) => u.cell === wanted)) != null ? _b : cells.find((u) => u.owner === state.playerFaction && u.category === "naval")) != null ? _c : cells.find((u) => u.owner === state.playerFaction)) != null ? _d : cells.find((u) => u.category === "naval")) != null ? _e : cells[0];
    return (_f = ship == null ? void 0 : ship.cell) != null ? _f : state.cells.findIndex((c) => c.active && c.buildingKind === "port");
  }
  function drag(dx, dy) {
    const p = delta(dx / view.zoom, dy / view.zoom);
    view.x -= p.x;
    view.y -= p.y;
  }
  function cell(x, y) {
    if (tour || !board) return -1;
    const p = inverse(x, y);
    let index = -1, d2 = Infinity;
    for (const { i, p: q } of board.active) {
      const dx = p.x - q.x, dy = p.y - q.y;
      if (Math.abs(dx) > 32.001 || Math.abs(dy) > 36.001 - Math.abs(dx) * 0.5625) continue;
      const d = dx * dx + dy * dy;
      if (d < d2) {
        index = i;
        d2 = d;
      }
    }
    return index;
  }
  function onGrid(d, fn) {
    d.save();
    d.translate(view.x, view.y);
    d.transform(cs, sn * foreshorten, -sn, cs * foreshorten, 0, 0);
    d.translate(-view.x, -view.y);
    fn();
    d.restore();
  }
  const formation = (id) => {
    var _a2, _b, _c;
    return (_c = (_b = (_a2 = board.batteries.models.get(id)) != null ? _a2 : board.cavalry.models.get(id)) != null ? _b : board.infantry.models.get(id)) != null ? _c : board.armor.models.get(id);
  };
  function combatPoint(u) {
    var _a2, _b;
    const model2 = (_b = (_a2 = formation(u.id)) != null ? _a2 : board.fleets.get(u.id)) != null ? _b : board.keeps.get(u.id);
    if (!model2) return B.unitPoint(state, u);
    return { x: model2.position.x, y: model2.position.z };
  }
  function position(p, u) {
    var _a2, _b, _c, _d;
    if ((u == null ? void 0 : u.layer) === "air") return project(p);
    const sea = u && ((_b = state.cells[(_a2 = p.cell) != null ? _a2 : u.cell]) == null ? void 0 : _b.sea);
    const gun = (u == null ? void 0 : u.category) === "fort" ? board.keeps.get(u.id) : formation(u == null ? void 0 : u.id);
    if (gun) {
      const { x: x2, y: h2, z } = gun.position;
      return project({ ...p, x: x2, y: z, depth: (x2 * sn + z * cs) * rise + h2 * foreshorten }, h2);
    }
    const ship = sea && board.fleets.get(u.id);
    let x = ship ? ship.position.x : p.x, y = ship ? ship.position.z : p.y, scale = 1;
    if (u && !sea && u.category !== "fort" && u.layer !== "air") {
      const path = (_c = motions.get(u.id)) == null ? void 0 : _c.path;
      const sites = (path == null ? void 0 : path.length) > 1 ? [path[0], path.at(-1)] : [u.cell];
      for (const cell2 of sites) {
        if (!((_d = state.cells[cell2]) == null ? void 0 : _d.buildingKind) || state.cells[cell2].sea) continue;
        const c = B.point(cell2, state.width), special = board.landmarks.has(cell2);
        const t = clamp(1 - Math.hypot(p.x - c.x, p.y - c.y) / 30, 0, 1), w = t * t * (3 - 2 * t);
        x += w * (special ? -9 : 6);
        y += w * (special ? 9 : 7);
        scale -= w * (special ? 0.24 : 0.16);
      }
    }
    const h = sea ? 0 : board.routeHeight(x, y);
    return project({ ...p, x, y, scale, depth: (x * sn + y * cs) * rise + h * foreshorten }, h);
  }
  function order(b, units, projected) {
    for (const u of units) {
      const motion = b.motions.get(u.id);
      const p = B.unitPoint(b.state, u, motion ? B.pose(motion, b.state.width, b.time) : null);
      projected.set(u, position(p, u));
    }
    return [...units].sort((a, b2) => projected.get(a).depth - projected.get(b2).depth);
  }
  const model = (u, sea) => u.layer !== "air" && (u.category === "fort" || !u.constructionTurns && (sea || !!formation(u.id)));
  function mount() {
    if (renderer) return;
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    layer = renderer.domElement;
    layer.id = "glory-field";
    layer.className = "glory-layer";
    layer.setAttribute("aria-hidden", "true");
    overlay = document.createElement("canvas");
    overlay.className = "glory-layer";
    overlay.id = "glory-ink";
    overlay.setAttribute("aria-hidden", "true");
    canvas.after(layer, overlay);
    layer.addEventListener("webglcontextlost", () => fallback(new Error("显卡上下文已中断")));
    document.documentElement.classList.add("has-glory");
  }
  function release() {
    playerOrders.skip();
    stopTurn();
    tour = null;
    ctl.clean = false;
    if (board) {
      board.release();
      renderer == null ? void 0 : renderer.renderLists.dispose();
    }
    board = null;
    areaState = null;
    cachedArea = null;
    previous = "";
    drawn = false;
    if (layer) layer.hidden = overlay.hidden = true;
    if (panel) panel.hidden = true;
  }
  function visibility(on) {
    if (!on) {
      stopTurn();
      board == null ? void 0 : board.training.clear();
      if (tour) leaveTour();
      for (const m of motions.values()) delete m.travelProgress;
    }
    if (layer) layer.hidden = overlay.hidden = !on;
    if (panel) {
      panel.hidden = !isGlory() || !!fault || !!choosingBounds();
      if (panel.dataset.flat !== String(!enabled())) refresh();
    }
    if (wasOn !== on) {
      if (!on) {
        board == null ? void 0 : board.upgrades.clear();
        board == null ? void 0 : board.fortWork.clear();
        board == null ? void 0 : board.wildfire.clear();
      }
      if (on) for (const key of ["warmTimer", "markerWarmTimer", "groundDetailTimer"]) {
        clearTimeout(battlefield[key]);
        battlefield[key] = 0;
      }
      battlefield.visibleKey = null;
      battlefield.badgeOnly = false;
      battlefield.unitFrames.clear();
      battlefield.unitFramePixels = 0;
      battlefield.invalidateGround();
      battlefieldNeedsFrame = true;
    }
    wasOn = on;
  }
  function fallback(error) {
    playerOrders.skip();
    fault = error.message || String(error);
    console.error("Glory 3D:", error);
    visibility(false);
    notice("3D 画面不可用，已切回 2D。" + fault);
    requestRender();
  }
  let streaming = false;
  const stillWater = matchMedia("(prefers-reduced-motion: reduce)");
  function drawField(w, h, dpr, time, d, rect) {
    var _a2, _b, _c;
    const { camera, scene } = board;
    const density = Math.min(dpr, 1.6, Math.sqrt(34e5 / (w * h)));
    const key = [w, h, density, view.x, view.y, view.zoom, ctl.yaw, ctl.pitch].join(",");
    const unitsChanged = bareTowns !== (!!tour && !tour.units);
    const picked = (_b = (_a2 = battlefield.pendingSelection) == null ? void 0 : _a2.unit) != null ? _b : battlefield.selection && !battlefield.selection.groundOnly ? battlefield.selected : null;
    const changed = board.sync(
      battlefield.state,
      tour ? "scenery" : mapViews.mode,
      motions,
      facings,
      time,
      combatMotions,
      deaths,
      picked == null ? void 0 : picked.id,
      !!tour,
      aiRunning && skipAi,
      picked ? selectedAt : 0,
      rect
    );
    const ambient = !stillWater.matches && !(conquestEditor == null ? void 0 : conquestEditor.simulating) && !(aiRunning && skipAi);
    const animated = board.animateSites(rect, time, !!tour || view.zoom >= 3.3, !stillWater.matches);
    const waves = board.seaMotion.update(rect, time, view.zoom, ambient, requestRender);
    const labor = board.fortWork.animate(rect, time, ambient && view.zoom >= 0.67, requestRender);
    const fire = board.wildfire.update(rect, time, ambient);
    const ink = (_c = window.CorpsMove) == null ? void 0 : _c.footprints(battlefield, board, !!tour);
    if (key !== previous || changed || unitsChanged || animated || waves || labor || fire || ink) {
      if (board.illuminate(view.x, view.y, 0.53 * Math.hypot(w, h / foreshorten) / view.zoom + 165, rect) || changed || unitsChanged)
        renderer.shadowMap.needsUpdate = true;
      camera.left = -w / 2 / view.zoom;
      camera.right = -camera.left;
      camera.top = h / 2 / view.zoom;
      camera.bottom = -camera.top;
      const { W, H } = bounds();
      const distance = Math.max(3400, Math.hypot(W, H) + 400);
      camera.far = 2 * distance + 600;
      camera.position.set(view.x + sn * rise * distance, 4 + foreshorten * distance, view.y + cs * rise * distance);
      camera.up.set(-sn * foreshorten, rise, -cs * foreshorten);
      camera.lookAt(view.x, 4, view.y);
      camera.updateProjectionMatrix();
      if (layer.width !== Math.round(w * density) || layer.height !== Math.round(h * density))
        renderer.setSize(Math.round(w * density), Math.round(h * density), false);
      board.clipGround(rect, rise / foreshorten);
      bareTowns = !!tour && !tour.units;
      if (bareTowns) board.renderTowns(renderer);
      else if (board.corps) board.corps.render(renderer, camera);
      else renderer.render(scene, camera);
      previous = key;
    }
    streaming = false;
    if (!stillWater.matches && view.zoom >= 0.91) {
      d.save();
      d.translate(0, 4 * rise);
      onGrid(d, () => {
        streaming = GloryRivers.glints(d, board.streams, rect, time);
      });
      d.restore();
    }
  }
  function prepareOverlay(w, h, dpr) {
    mount();
    if (!board) board = GloryTerrain.create(state, manifest.maps[state.map]);
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (overlay.width !== W || overlay.height !== H) {
      overlay.width = W;
      overlay.height = H;
    }
    const d = overlay.getContext("2d");
    d.setTransform(1, 0, 0, 1, 0, 0);
    d.clearRect(0, 0, W, H);
    d.setTransform(dpr * view.zoom, 0, 0, dpr * view.zoom, dpr * (w / 2 - view.x * view.zoom), dpr * (h / 2 - view.y * view.zoom));
    return d;
  }
  function extent(w, h) {
    const a = Math.abs(cs), b = Math.abs(sn), z = view.zoom;
    const halfW = Math.max(w, w * a + h * b / foreshorten) / (2 * z) + 70, halfH = Math.max(h, w * b + h * a / foreshorten) / (2 * z) + 80;
    return { left: view.x - halfW, top: view.y - halfH, width: 2 * halfW, height: 2 * halfH };
  }
  function groundMarks(b) {
    var _a2;
    const d = b.draw;
    d.save();
    b.grid();
    if (!ctl.clean) b.objectives();
    if (!b.pendingSelection && b.selection) {
      const moves = b.corpsMarch ? window.CorpsMove.bands(b.corpsMarch) : [[b.selection.range, "#78e9c453", "#d5ffe4"]];
      for (const [list, fill, edge] of [...moves, [b.selection.targets, "#f5382b5a", "#ff8969"]]) {
        for (const i of list || []) {
          if (i === b.selection.cell || !((_a2 = state.cells[i]) == null ? void 0 : _a2.active)) continue;
          const p = point(i);
          d.save();
          d.translate(p.x, p.y);
          d.scale(0.91, 0.91);
          d.beginPath();
          for (const [x, z] of [[0, -36], [32, -18], [32, 18], [0, 36], [-32, 18], [-32, -18]]) d.lineTo(x, z);
          d.closePath();
          d.fillStyle = fill;
          d.fill();
          d.strokeStyle = edge;
          d.lineWidth = 1.2;
          d.stroke();
          d.restore();
        }
      }
    }
    d.restore();
  }
  function around(d, p, size) {
    d.translate(p.x, p.y);
    d.scale(size, size);
    d.translate(-p.x, -p.y);
  }
  function marker(d, p, u, badge = false) {
    const compact = u && !motions.has(u.id) ? board.garrison.compact(u.id) : 0;
    if (badge && compact && board.buildingSite(u.cell)) d.translate(-12 * compact, -2 * compact);
    around(d, p, clamp(foreshorten + 0.035, 0.64, 0.86) * (1 - 0.26 * compact));
  }
  function figure(d, p, u) {
    var _a2, _b, _c;
    if (model(u, (_b = state.cells[(_a2 = p.cell) != null ? _a2 : u.cell]) == null ? void 0 : _b.sea)) return;
    const scale = clamp(0.84 * foreshorten + 0.17, 0.63, 0.88) * ((_c = p.scale) != null ? _c : 1);
    around(d, p, scale);
    d.save();
    d.translate(p.x + 1, p.y + 6);
    d.scale(1, 0.57 * foreshorten);
    const shade = d.createRadialGradient(0, 0, 0, 0, 0, 20);
    shade.addColorStop(0, "#15130d78");
    shade.addColorStop(1, "#15130d00");
    d.fillStyle = shade;
    d.fillRect(-20, -20, 40, 40);
    d.restore();
  }
  function labelWeight(id, cell2) {
    if (board.working(cell2, id)) return 0.15;
    const t = board.training.pose(id);
    return t == null ? 1 : 1 - 0.9 * clamp(Math.min(t, 1 - t) * 9, 0, 1);
  }
  function markers(b) {
    var _a2, _b, _c;
    const d = b.draw;
    for (const { unit: u, p } of b.visibleUnitMarkers) {
      d.save();
      d.globalAlpha *= labelWeight(u.id, u.cell) * (1 - board.upgrades.focus(u.cell));
      marker(d, p, u);
      if (u.morale) {
        const sprite = B.moraleSprite(u.morale);
        if (sprite) b.api.sprite("buildings", sprite, p.x + 17, p.y - 16, 0.68, d);
      }
      const faction = b.factions.get(u.owner);
      const gun = formation(u.id);
      const compact = !motions.has(u.id) ? board.garrison.compact(u.id) : 0;
      const anchor = gun ? { x: p.x - 11 * gun.scale.x - 21 * compact, y: p.y - 6 * gun.scale.x + 3 * compact } : p;
      const local = state.cells[u.cell], roof = local.owner === u.owner && board.cityFlags.has(u.cell);
      const center = roof && B.point(u.cell, state.width);
      if (!((_a2 = board.corps) == null ? void 0 : _a2.has(u.id)) && (!roof || motions.has(u.id) || gun && Math.hypot(gun.position.x - center.x, gun.position.z - center.y) > 42))
        b.flag(WatchFoot.flagCode(faction), anchor, B.flagAnimated(u, state), faction.flagImage);
      d.restore();
    }
    for (const { unit: u, p } of b.visibleUnitMarkers) {
      if (!u.commanderImage || ((_b = board.cityFlags.get(u.cell)) == null ? void 0 : _b.previous)) continue;
      const gun = formation(u.id);
      const badge = (gun ? 0.76 : 0.82) * (1 - 0.24 * board.garrison.compact(u.id));
      let x = p.x;
      const y = p.y - 11 - (gun ? 14 * gun.scale.x : 0), roof = (_c = board.cityFlags.get(u.cell)) == null ? void 0 : _c.plot;
      if (roof) {
        const { mast, origin } = roof;
        const tip = project({ x: origin.x + mast.x + (mast.x < 0 ? -4 : 4), y: origin.z + mast.z - 0.48 }, origin.y + mast.y + 6);
        const fx = tip.x, fy = tip.y;
        const gap = clamp(14 - Math.abs(x - fx), 0, 14) * clamp((16 - Math.abs(p.y - (p.y - y + 9) * badge - fy)) / 8, 0, 1);
        x += (x < fx ? -1 : 1) * gap / badge;
      }
      d.save();
      d.globalAlpha *= labelWeight(u.id, u.cell) * (1 - board.upgrades.focus(u.cell));
      around(d, p, badge);
      b.commanderMarker(u.commanderImage + ".png", x, y);
      d.restore();
    }
  }
  function titles(b) {
    const d = b.draw, zoom = b.zoom;
    d.save();
    d.textAlign = "center";
    d.textBaseline = "middle";
    d.lineJoin = "round";
    for (const { site, cell: cell2, p } of b.visibleCells) {
      if (!site.active || !site.buildingKind || site.buildingKind === "farmland") continue;
      const u = b.stationed.get(cell2), name = site.name;
      const pt = project(p, board.altitude(p.x, p.y));
      if (!u && zoom > 0.92 && !board.cityFlags.has(cell2)) {
        d.save();
        d.globalAlpha *= 1 - board.upgrades.focus(cell2);
        marker(d, pt);
        const f = b.factions.get(site.owner);
        b.flag(WatchFoot.flagCode(f), pt, false, f == null ? void 0 : f.flagImage);
        d.restore();
      }
      if (!name || zoom < 0.91 && !site.objective && site.buildingLevel < 4) continue;
      const label = name === "SOUTHAPTON" ? "Southampton" : name === name.toUpperCase() ? name[0] + name.slice(1).toLowerCase() : name;
      const deployed = u && board.garrison.show(u.id);
      const actor = deployed && position(p, u);
      const ahead = actor ? clamp((actor.y - pt.y) / 9, 0, 1) * deployed : 0;
      const shift = ahead ? clamp((pt.x - actor.x) / 13, -1, 1) * 18 * ahead : 0;
      const x = pt.x + shift, y = pt.y + (board.buildingSite(cell2) ? 28 : u ? 21 : 17);
      const opacity = (1 - ahead * (1 - Math.abs(shift) / 18)) * labelWeight(u == null ? void 0 : u.id, cell2);
      const size = clamp(13 / zoom, 8, 16);
      d.font = "bold " + size + 'px Georgia, "Times New Roman", serif';
      const str = zoom > 1.54 && site.buildingLevel ? label + " " + ["", "Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ", "Ⅴ", "Ⅵ", "Ⅶ"][site.buildingLevel] : label;
      d.strokeStyle = "rgba(33,31,22,.9)";
      d.lineWidth = size * 0.25;
      d.fillStyle = site.objective ? "#fff0b1" : "#fffce6";
      d.globalAlpha = opacity;
      d.strokeText(str, x, y, 79);
      d.fillText(str, x, y, 79);
      d.globalAlpha = 1;
    }
    d.restore();
  }
  function paint(b) {
    var _a2, _b, _c, _d;
    const d = b.draw;
    drawField(viewport.w, viewport.h, viewport.dpr, b.time, d, b.visibleRect);
    if (tour) return;
    (_a2 = window.CorpsFog) == null ? void 0 : _a2.draw(d, b.state);
    onGrid(d, () => groundMarks(b));
    b.supplyRoute();
    b.units();
    if (!ctl.clean) {
      b.unitMarkers();
      titles(b);
    }
    if (((_d = (_c = (_b = b.selection) == null ? void 0 : _b.supply) == null ? void 0 : _c.routes) == null ? void 0 : _d.length) && !b.pendingSelection)
      GlorySupply.pins(b, b.supplyLines, board, project);
    onGrid(d, () => {
      b.highlights();
      b.playerOrders();
      b.tutorialArrow();
      if (conquestEditor == null ? void 0 : conquestEditor.campaign) conquestEditor.paintSelection(d, view.zoom);
    });
  }
  function travelTime(moves) {
    let duration = 485;
    for (const move of moves || []) {
      if (move.instant || move.path.length < 2) continue;
      const u = state.units.find((u2) => u2.id === move.unit);
      if ((u == null ? void 0 : u.category) === "infantry" && move.path.some((c) => !state.cells[c].sea))
        duration = Math.max(duration, u.profile.includes(".machine_gun.") ? 1090 + 236 / (move.path.length - 1) : 975 + 738 / (move.path.length - 1));
      if (GloryArmor.isCar(u) && move.path.some((c) => !state.cells[c].sea))
        duration = Math.max(duration, 625 + 295 / (move.path.length - 1));
      if ((u == null ? void 0 : u.category) === "cavalry" && u.profile.includes("_cavalry.") && move.path.some((c) => !state.cells[c].sea))
        duration = Math.max(duration, 657 + 302 / (move.path.length - 1));
      if ((u == null ? void 0 : u.category) === "artillery" && move.path.some((c) => !state.cells[c].sea))
        duration = Math.max(duration, 1240 + 410 / (move.path.length - 1));
    }
    return duration;
  }
  function waitForArrival() {
    var _a2;
    if (skipAi && aiRunning || $("play").hidden) return false;
    const now = performance.now();
    for (const m of motions.values()) {
      if (now - ((_a2 = m.frameTime) != null ? _a2 : m.started) > 1250) continue;
      if (m.pending || m.frameTime == null || m.frameTime - m.started < (m.path.length - 1) * m.stepMs) return true;
    }
    return false;
  }
  function advanceTravel(time) {
    B.advanceMotions(motions, time);
    for (const [id, m] of motions) {
      const n = m.path.length - 1;
      if (!n || aiRunning && skipAi) continue;
      const p = clamp((time - m.started) / m.stepMs, 0, n);
      if (m.footColumn == null) {
        const u = state.units.find((u2) => u2.id === id);
        m.footColumn = (u == null ? void 0 : u.category) === "infantry" && !u.profile.includes(".machine_gun.") && m.path.some((c) => !state.cells[c].sea);
      }
      if (m.footColumn) {
        m.travelProgress = GloryInfantry.marchProgress(p, n);
        continue;
      }
      const start2 = Math.min(n * 0.085, 0.12), ramp = Math.min(0.21, n * 0.19);
      const t = Math.max(0, p - start2), end = n - start2, scale = n / (end - ramp);
      m.travelProgress = p >= n ? n : scale * (t < ramp ? t * t / (2 * ramp) : t > end - ramp ? end - ramp - (end - t) ** 2 / (2 * ramp) : t - ramp / 2);
    }
  }
  function frame(w, h, dpr, time) {
    var _a2;
    const previousContext = ctx;
    try {
      if (tour && (tour.revision !== state.revision || aiRunning || state.dialogue)) leaveTour();
      advanceTravel(time);
      viewport = { w, h, dpr };
      updateAiCamera(time);
      clampView();
      if (board && board.scenario !== state.scenario) release();
      if (!board) {
        const { left, top, W, H } = bounds();
        let waiting = false;
        for (const t of manifest.maps[state.map].tiles) {
          if (t.x + t.width < left || t.x > left + W || t.y + t.height < top || t.y > top + H) continue;
          const im = image(t.file);
          if (!im.complete) waiting = true;
        }
        if (waiting) {
          requestRender();
          return true;
        }
      }
      const d = prepareOverlay(w, h, dpr);
      ctx = d;
      visibility(true);
      const pending = (pendingSelection == null ? void 0 : pendingSelection.state) === state && !aiControl.mode ? pendingSelection : null;
      const rect = extent(w, h);
      battlefield.glory = api;
      battlefield.frame({
        draw: d,
        state: playerOrders.view(state),
        map: manifest.maps[state.map],
        visibleRect: rect,
        zoom: view.zoom,
        detailScale: 1.02,
        showGrid: showGrid || editing(),
        selection: editing() && conquestEditor.cell != null ? { cell: conquestEditor.cell } : pending ? null : selection,
        pendingSelection: pending,
        selected,
        selectedAt,
        motions,
        facings,
        arrivals,
        arrivalSpeed: Math.sqrt(settings.speed),
        recruitSpeed: B.recruitSpeed(settings.speed, aiRunning),
        deaths,
        combatMotions,
        tutorialCell: !aiControl.mode && ((_a2 = tutorial == null ? void 0 : tutorial.wait) == null ? void 0 : _a2.name) === "wait area" ? Number(tutorial.wait.id) : null,
        aiOverlay: aiControl.overlay()
      }, time);
      if (!tour) onGrid(d, () => {
        effects == null ? void 0 : effects.frame(d, time, "foreground", rect);
        damageNumbers == null ? void 0 : damageNumbers.frame(d, time, rect);
      });
      sceneResources.endFrame();
      battlefieldNeedsFrame = false;
      if (!drawn) {
        drawn = true;
        refresh();
      }
      if (!renderRequest && !(conquestEditor == null ? void 0 : conquestEditor.simulating) && (streaming || board.moving || deaths.size || !tour && battlefield.animated)) requestRender();
      return true;
    } catch (e) {
      fallback(e);
      return false;
    } finally {
      ctx = previousContext;
      battlefield.glory = null;
    }
  }
  const workNames = { city: "城镇", industry: "工厂", stable: "马场", farmland: "农田", port: "港口" };
  function openDrills(source = "drills.html") {
    if (document.getElementById("drill-viewer")) return;
    const viewer = document.createElement("dialog");
    viewer.id = "drill-viewer";
    viewer.setAttribute("aria-label", "演练观摩");
    const title = document.title, address = location.href, focused = document.activeElement, visible = appVisible;
    const frame2 = document.createElement("iframe");
    frame2.title = "演练观摩";
    frame2.src = new URL(source, location.href).href;
    function showAddress(url) {
      const flagView = new URL(url).pathname.endsWith("/flags.html");
      viewer.classList.toggle("flags", flagView);
      document.title = frame2.title = flagView ? "换旗演示 · 演练观摩" : "演练观摩 · 平衡版 3D";
      viewer.setAttribute("aria-label", frame2.title);
      popout.href = url;
      if (location.href !== url) history.replaceState(history.state, "", url);
    }
    const actions = document.createElement("div");
    const back = document.createElement("button"), popout = document.createElement("a");
    back.type = "button";
    back.title = "退出演练观摩 · Esc";
    back.setAttribute("aria-label", tour ? "返回近景" : "返回菜单");
    back.onclick = () => viewer.close();
    popout.target = "_blank";
    popout.rel = "noopener";
    popout.setAttribute("aria-label", "独立打开");
    popout.title = "在新标签页打开当前演练";
    frame2.onload = () => {
      if (!viewer.open) return;
      const preview = frame2.contentWindow;
      const sync = () => {
        if (viewer.open && preview.location.origin === location.origin) showAddress(preview.location.href);
      };
      preview.addEventListener("drillchange", sync);
      sync();
      preview.addEventListener("flagdrill", (e) => {
        if (!tour) return;
        const cell2 = tour.cells[tour.index], site = e.detail;
        if (site.special ? site.special === board.landmarks.get(cell2) : site.cell === cell2 && site.level === state.cells[cell2].buildingLevel) {
          site.url = GloryFlagLink.link(state, board, cell2);
        }
      });
      preview.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !e.defaultPrevented) {
          e.preventDefault();
          viewer.close();
        }
      });
      preview.focus();
    };
    actions.append(back, popout);
    viewer.append(frame2, actions);
    viewer.onkeydown = (e) => e.stopPropagation();
    viewer.onclose = () => {
      viewer.remove();
      document.title = title;
      history.replaceState(history.state, "", address);
      if (visible) window.ew4SetAppVisible(true);
      focused == null ? void 0 : focused.focus({ preventScroll: true });
    };
    document.body.appendChild(viewer);
    viewer.showModal();
    showAddress(frame2.src);
    if (visible) window.ew4SetAppVisible(false);
  }
  function training() {
    var _a2, _b;
    const cell2 = tour.cells[tour.index], c = state.cells[cell2], capital = board.landmarks.get(cell2);
    const q = new URLSearchParams();
    if (c.buildingKind === "farmland" || c.buildingKind === "port") {
      q.set("site", c.buildingKind);
      q.set("level", Math.min(3, 1 + Number(c.buildingLevel || 1)));
      return openDrills("drills.html?" + q + "#upgrade");
    }
    const garrison = state.units.find((u) => u.cell === cell2 && !u.constructionTurns && u.layer !== "air");
    if ((garrison == null ? void 0 : garrison.category) === "artillery") q.set("branch", "gun");
    if ((garrison == null ? void 0 : garrison.category) === "cavalry") q.set("branch", "horse");
    if (capital) q.set("site", capital.slice(8, -4));
    else {
      const nations = { fra: "fr", gbr: "gb", pru: "pu", rus: "ru", spa: "es", koi: "it", aus: "au", ned: "common", tur: "tk", hre: "au", pie: "it", nap: "it", swe: "pu", den: "gb", por: "es", pol: "pu", mar: "tk", alg: "tk", tun: "tk" };
      const region = (_a2 = board.plot(cell2)) == null ? void 0 : _a2.region;
      if (region) q.set("region", region);
      q.set("kind", c.buildingKind);
      q.set("level", c.buildingLevel);
      q.set("cell", cell2);
      q.set("name", c.name || "");
      q.set("home", nations[(_b = c.owner) == null ? void 0 : _b.split(".").at(-1)] || "fr");
    }
    openDrills("drills.html?" + q + "#garrison");
  }
  function refresh() {
    var _a2, _b;
    if (!panel) return;
    panel.dataset.flat = String(!enabled());
    const paris = panel.querySelector('[data-g="paris"]');
    paris.dataset.text = tour ? "返回战局" : "近景";
    paris.setAttribute("aria-pressed", String(!!tour));
    paris.title = tour ? "返回原视角 · P" : "查看所选城市、工厂、马场、港口或农田。按 P 浏览名城和据点";
    paris.setAttribute("aria-label", paris.title);
    const city = panel.querySelector(".g-city");
    const drill = panel.querySelector("[data-g=training]");
    city.hidden = !tour;
    drill.hidden = !tour;
    panel.querySelector("[data-g=flags]").hidden = !tour || !board.cityFlags.has(tour.cells[tour.index]);
    if (tour) {
      const c = state.cells[tour.cells[tour.index]], title = c.name || workNames[c.buildingKind];
      drill.title = c.buildingKind === "farmland" || c.buildingKind === "port" ? "观摩建筑升级" : "观摩据点驻防与城防交战";
      city.dataset.text = names[title.toUpperCase()] || ((_a2 = GloryAsia.find(title)) == null ? void 0 : _a2.zh) || title;
      city.setAttribute("aria-label", city.dataset.text);
      city.title = title;
    }
    for (const b of panel.querySelectorAll("[data-g=prev],[data-g=next]")) b.hidden = !tour || tour.cells.length < 2;
    for (const b of panel.querySelectorAll("[data-g=navy],[data-g=overview],[data-g=reset],[data-g=mode]")) b.hidden = !!tour;
    const detail = panel.querySelector("[data-g=detail]");
    detail.dataset.text = tour ? "驻军" : "标记";
    detail.title = tour ? "显示或隐藏部队 · H" : "隐藏或显示旗帜、标记与地名 · H";
    detail.setAttribute("aria-label", detail.title);
    detail.setAttribute("aria-pressed", String(tour ? tour.units : !!ctl.clean));
    panel.querySelector("[data-g=navy]").hidden = !!tour || !state || fleet() < 0;
    const mode2 = panel.querySelector('[data-g="mode"]');
    mode2.dataset.text = enabled() ? "2D" : "3D";
    mode2.title = enabled() ? "切换为原版平面视图" : "切换为立体沙盘";
    showElevation();
    panel.querySelector(".g-north").style.transform = "rotate(" + ctl.yaw + "deg)";
    mode2.setAttribute("aria-label", mode2.title);
    (_b = window.CorpsHex) == null ? void 0 : _b.orient(active() ? ctl.yaw : 0);
    requestRender();
  }
  const vertical = (k) => k === "up" || k === "down";
  const rotates = (k) => k === "left" || k === "right" || vertical(k);
  const bearing = (k) => vertical(k) ? ctl.pitch : ctl.yaw;
  const direction = (k) => k === "left" || k === "up" ? -1 : 1;
  const limitPitch = (angle) => clamp(angle, 0, 80);
  function showElevation() {
    const badge = panel.querySelector("[data-g=tilt]");
    const text = Math.round(90 - ctl.pitch) + "°";
    if (badge.dataset.text !== text) badge.dataset.text = text;
  }
  let turn = null;
  function stopTurn() {
    var _a2;
    if (!turn) return;
    cancelAnimationFrame(turn.frame);
    (_a2 = turn.button) == null ? void 0 : _a2.classList.remove("turning");
    turn = null;
  }
  function turnTo(key, angle) {
    var _a2;
    if (vertical(key)) {
      const next = limitPitch(angle);
      if (ctl.pitch === next) return;
      ctl.pitch = next;
      axes();
      showElevation();
      requestRender();
      return;
    }
    ctl.yaw = (angle % 360 + 360) % 360;
    axes();
    (_a2 = window.CorpsHex) == null ? void 0 : _a2.orient(ctl.yaw);
    panel.querySelector(".g-north").style.transform = "rotate(" + ctl.yaw + "deg)";
    requestRender();
  }
  const canTurn = () => active() && !panel.hidden && !$("play").hidden && $("pause").hidden && $("settings").hidden && $("detail-modal").hidden;
  function tapTurn(key, remain = 0) {
    const from = bearing(key), step = direction(key) * (vertical(key) ? 5 : 15) + remain;
    const angle = vertical(key) ? limitPitch(from + step) - from : step;
    if (!angle) return;
    if (!canTurn()) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return turnTo(key, from + angle);
    const start2 = performance.now(), duration = 215;
    turn = { key, remain: angle };
    function tick(time) {
      if (!canTurn()) return stopTurn();
      const t = clamp((time - start2) / duration, 0, 1), travel = angle * t * t * (3 - 2 * t);
      turn.remain = angle - travel;
      turnTo(key, from + travel);
      if (t < 1) turn.frame = requestAnimationFrame(tick);
      else stopTurn();
    }
    turn.frame = requestAnimationFrame(tick);
  }
  function beginTurn(key, button, id) {
    const remain = turn && vertical(turn.key) === vertical(key) ? turn.remain : 0;
    stopTurn();
    const start2 = performance.now() + 175, dir = direction(key);
    turn = { key, button, id, last: start2, remain, moved: false };
    button.classList.add("turning");
    function tick(time) {
      if (!canTurn()) return stopTurn();
      if (time > turn.last) {
        const elapsed = Math.min(95, time - turn.last);
        turn.last = time;
        turn.moved = true;
        const speed = (vertical(key) ? 0.041 : 0.067) * clamp((time - start2) / 125, 0.22, 1);
        turnTo(key, bearing(key) + dir * speed * elapsed);
        if (vertical(key) && ctl.pitch === (dir < 0 ? 0 : 80)) return stopTurn();
      }
      turn.frame = requestAnimationFrame(tick);
    }
    turn.frame = requestAnimationFrame(tick);
  }
  function leaveTour() {
    if (!tour) return;
    const { x, y, zoom, yaw, pitch } = tour;
    tour = null;
    ctl.yaw = yaw;
    ctl.pitch = pitch;
    axes();
    focus(x, y, zoom);
    refresh();
  }
  function visitCity(step) {
    tour.index = (tour.index + step + tour.cells.length) % tour.cells.length;
    const p = board.positions.get(tour.cells[tour.index]);
    const london = board.landmarks.get(tour.cells[tour.index]) === "capital_gb.png";
    const zoom = step ? view.zoom : london ? Math.min(innerWidth / 103, innerHeight / 78, 14) : tour.units ? Math.min(innerWidth / 68, innerHeight / 59, 18) : Math.min(innerWidth / 85, innerHeight / 68, 14);
    view.x = p.x;
    view.y = p.y;
    cityPivot(-1);
    focus(view.x, view.y, zoom);
    refresh();
  }
  function command(k) {
    var _a2, _b, _c;
    stopTurn();
    if (!isGlory() || fault) return;
    if (tour && k === "flags") {
      const link = GloryFlagLink.link(state, board, tour.cells[tour.index]);
      if (link) openDrills(link);
      return;
    }
    if (tour && k === "training") return training();
    if (k === "paris" || k === "cities") {
      if (tour) return leaveTour();
      if (!active() || !board || aiRunning || busy || state.dialogue || playerOrders.size) return;
      const pick = k === "cities" ? editing() ? conquestEditor.cell : (_a2 = selection == null ? void 0 : selection.cell) != null ? _a2 : selected == null ? void 0 : selected.cell : null;
      const kind = (_b = state.cells[pick]) == null ? void 0 : _b.buildingKind;
      const minor = workNames[kind] && !board.landmarks.has(pick);
      const cells = (minor ? [...board.positions.keys()].filter((i) => state.cells[i].buildingKind === kind && !board.landmarks.has(i)) : [...board.landmarks.keys()]).sort((a, b) => board.positions.get(a).x - board.positions.get(b).x);
      if (!cells.length) {
        for (const i of board.positions.keys()) if (workNames[state.cells[i].buildingKind]) cells.push(i);
      }
      if (!cells.length) return;
      let index = cells.indexOf(pick);
      if (index < 0 && !demo) index = cells.indexOf(homeCell());
      if (index < 0 && demo) index = cells.findIndex((cell2) => board.landmarks.get(cell2) === "capital_fr.png");
      if (index < 0) index = cells.findIndex((i) => state.cells[i].owner === state.playerFaction);
      const yard = state.cells[pick] && !state.cells[pick].installationKind && board.court(pick);
      const occupied = (!!yard || kind === "port" || kind === "farmland") && state.units.some((u) => u.cell === pick && !u.constructionTurns && (formation(u.id) || board.fleets.has(u.id)));
      tour = { ...view, yaw: ctl.yaw, pitch: ctl.pitch, revision: state.revision, cells, index: Math.max(0, index), units: occupied };
      const london = board.landmarks.get(tour.cells[tour.index]) === "capital_gb.png";
      ctl.pitch = london ? 43 : occupied ? 25 : 54;
      ctl.yaw = occupied && yard && !london ? (yard.horse.angle * 180 / Math.PI + 347) % 360 : 351;
      axes();
      return visitCity(0);
    }
    if (tour && (k === "prev" || k === "next")) return visitCity(k === "prev" ? -1 : 1);
    if (tour && k === "detail") {
      tour.units = !tour.units;
      refresh();
      return;
    }
    if (tour && !rotates(k) && k !== "tilt") {
      leaveTour();
    }
    if (k === "mode") {
      playerOrders.skip();
      if (editing()) ctl.editor = !ctl.editor;
      else ctl.enabled = !ctl.enabled;
      visibility(active());
      clampView();
    } else if (rotates(k)) return turnTo(k, bearing(k) + direction(k) * (vertical(k) ? 5 : 15));
    else if (k === "tilt") ctl.pitch = (_c = { 0: 43, 43: 54, 54: 25, 25: 0 }[ctl.pitch]) != null ? _c : 43;
    else if (k === "navy") {
      const index = fleet();
      if (index < 0) return;
      const p = B.point(index, state.width);
      ctl.yaw = 345;
      ctl.pitch = 54;
      axes();
      focus(p.x, p.y, Math.min(innerWidth / 628, innerHeight / 353));
      refresh();
      return;
    } else if (k === "overview") return overview();
    else if (k === "reset") return reset();
    else if (k === "detail") ctl.clean = !ctl.clean;
    axes();
    refresh();
  }
  function makePanel() {
    if (panel) return;
    panel = document.createElement("div");
    panel.id = "glory-controls";
    panel.hidden = true;
    panel.setAttribute("aria-label", "沙盘视角");
    panel.innerHTML = '<button data-g="left" title="向左旋转 · 长按连续旋转 · Q" aria-label="向左旋转">↶</button><button data-g="reset" title="回到初始视角 · R" aria-label="回到初始视角"><svg class="g-north" width="26" height="26" viewBox="0 0 30 30"><circle cx="15" cy="15" r="13" stroke="currentColor" fill="none"/><path d="M15 3 10 19 15 16 20 19Z" fill="#f0d498"/><path d="M15 27 11 18 15 20 19 18Z" fill="#b46549"/></svg></button><button data-g="right" title="向右旋转 · 长按连续旋转 · E" aria-label="向右旋转">↷</button><button data-g="up" title="升高视角 · 长按连续调节 · W" aria-label="升高视角">▲</button><button data-g="tilt" title="切换预设俯角 · T" aria-label="切换预设俯角"></button><button data-g="down" title="降低视角 · 长按连续调节 · S" aria-label="降低视角">▼</button><button data-g="prev" hidden title="上一个据点" aria-label="上一个据点">‹</button><span class="g-city" aria-live="polite" hidden></span><button data-g="next" hidden title="下一个据点" aria-label="下一个据点">›</button><button data-g="flags" hidden title="观摩当前据点的换旗过程">换旗演示</button><button data-g="training" hidden title="打开演练观摩">演练观摩</button><button data-g="paris" title="查看所选据点 · P 浏览名城">近景</button><button data-g="navy" title="定位所选舰艇、己方舰队或港口">舰队</button><button data-g="overview" title="缩放至全图 · F">全图</button><button data-g="detail" title="隐藏或显示旗帜、标记与地名 · H">标记</button><button data-g="mode" title="切换视图"></button>';
    for (const button of panel.querySelectorAll("button")) {
      if (button.dataset.g === "reset") continue;
      button.dataset.text = button.textContent;
      if (!button.hasAttribute("aria-label")) button.setAttribute("aria-label", button.textContent || button.title);
      button.textContent = "";
    }
    panel.addEventListener("pointerdown", (e) => {
      const button = e.target.closest("button"), key = button == null ? void 0 : button.dataset.g;
      if (!rotates(key) || !active() || !e.isPrimary || e.button !== 0) return;
      button.setPointerCapture(e.pointerId);
      beginTurn(key, button, e.pointerId);
    });
    const release2 = (e) => {
      if (!turn || e.pointerId !== turn.id) return;
      const { button, key, moved, remain } = turn;
      stopTurn();
      if (!moved && e.type === "pointerup" && button.contains(document.elementFromPoint(e.clientX, e.clientY))) tapTurn(key, remain);
    };
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) panel.addEventListener(event, release2);
    panel.addEventListener("contextmenu", (e) => {
      var _a2;
      if (rotates((_a2 = e.target.closest("button")) == null ? void 0 : _a2.dataset.g)) e.preventDefault();
    });
    panel.addEventListener("click", (e) => {
      var _a2;
      const key = (_a2 = e.target.closest("button")) == null ? void 0 : _a2.dataset.g;
      if (key && (!rotates(key) || !e.detail)) command(key === "paris" ? "cities" : key);
    });
    window.addEventListener("blur", stopTurn);
    window.addEventListener("pagehide", stopTurn);
    document.addEventListener("visibilitychange", stopTurn);
    document.addEventListener("keyup", (e) => {
      if ((turn == null ? void 0 : turn.id) !== e.key.toLowerCase()) return;
      const { key, moved, remain } = turn;
      stopTurn();
      if (!moved) tapTurn(key, remain);
    });
    $("play").appendChild(panel);
    document.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || !isGlory() || $("play").hidden || !$("pause").hidden || !$("settings").hidden || !$("detail-modal").hidden || e.target.closest("input,textarea,select,[contenteditable=true]")) return;
      if (tour && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault();
        command(e.key === "ArrowLeft" ? "prev" : "next");
        return;
      }
      const key = { q: "left", e: "right", w: "up", s: "down", p: "paris", r: "reset", t: "tilt", f: "overview", h: "detail", v: "mode" }[e.key.toLowerCase()];
      if (key && (active() || key === "mode")) {
        e.preventDefault();
        if (!rotates(key)) command(key);
        if (rotates(key)) beginTurn(key, panel.querySelector("[data-g=" + key + "]"), e.key.toLowerCase());
      }
    });
    refresh();
  }
  async function enter(requested) {
    var _a2, _b, _c;
    if (busy || state) return;
    const reply = await fetch("/api/action?q=" + encodeURIComponent('{"op":"state"}'), { method: "POST", cache: "no-store" }).then((r) => r.json());
    if (reply.ok && ((_a2 = reply.data) == null ? void 0 : _a2.scenario)) {
      mode = (_c = (_b = catalog.scenarios.find((c) => c.id === reply.data.scenario)) == null ? void 0 : _b.mode) != null ? _c : reply.data.scenario === europe ? 2 : 1;
      if (reply.viewToken) reply.data.viewToken = reply.viewToken;
      busy = true;
      try {
        await withLoading(async () => {
          await installState(reply.data, true);
          if (mode === 1 && state.revision === 0) showStageIntro();
        });
      } finally {
        busy = false;
      }
      refreshHud();
      await runAi();
      return;
    }
    if (reply.ok && reply.data) {
      notice("试玩版中另有进行中的对局，请先保存并退出。");
      return;
    }
    if (!reply.ok && reply.code !== "client.no_session") throw Error(reply.message || "无法读取当前对局");
    mode = requested === europe ? 2 : 1;
    const slot = (await rpc("saves", { mode })).find((t) => t.slot === 0 && t.exists);
    if ((slot == null ? void 0 : slot.scenario) === requested && slot.compatible !== false && !slot.corrupt) return load(0, mode);
    if (requested === europe) {
      conquestPage = 0;
      await openMenuMode(document.querySelector('[data-mode="2"]'));
      if (!slot) await chooseScenario(catalog.scenarios.find((c) => c.id === europe && c.mode === 2));
      else notice("征服自动档已有其他进度，可从「继续」查看。");
      return;
    }
    if (!slot || confirm("开始《荣耀之战》将覆盖本试玩版的战役自动档，是否继续？")) await start(scenario, null);
  }
  function ready() {
    makePanel();
    const drills = document.createElement("button");
    drills.id = "drills-open";
    drills.className = "native-command blue";
    drills.textContent = "演练观摩";
    drills.onclick = () => openDrills();
    $("main-menu").appendChild(drills);
    if (!demo) return;
    function entry(id, text, target) {
      const button = document.createElement("button");
      button.id = id;
      button.textContent = text;
      button.onclick = () => enter(target).catch((e) => notice(e.message));
      $("main-menu").appendChild(button);
      return button;
    }
    const campaign = entry("glory-launch", "荣耀之战  ·  3D", scenario);
    const conquest = entry("glory-europe", "欧洲 1798  ·  3D", europe);
    const q = new URLSearchParams(location.search);
    const direct = q.has("1798") || location.port === "5400" && !q.has("1815");
    document.title = (direct ? "欧洲征服 · 1798" : "荣耀之战 · 1815") + "｜混合 3D 沙盘";
    if (!q.has("menu") && !q.has("commander") && !q.has("editor")) setTimeout((direct ? conquest : campaign).onclick, 50);
  }
  function muzzlePoint(m, yaw) {
    const tilt = (m.y - 4) * rise / foreshorten;
    return { x: m.x - sn * tilt, y: m.z - cs * tilt, rot: -yaw * 180 / Math.PI };
  }
  function salvo(id, q, charge, assault, guardCover) {
    var _a2, _b;
    if (!active()) return;
    const column = board == null ? void 0 : board.armor.models.get(id);
    if (column) return (i) => {
      const car = column.children[i];
      if (!car) return;
      const { muzzle, turret } = car.userData, m = muzzle.getWorldPosition(new THREE.Vector3());
      return muzzlePoint(m, column.rotation.y + turret.rotation.y);
    };
    const ranks = board == null ? void 0 : board.infantry.models.get(id);
    if (ranks) {
      const emit = (i) => {
        if (assault) i = assault.cover[i];
        const m = GloryInfantry.muzzle(ranks, i);
        if (m === null) return false;
        if (!m) return;
        return muzzlePoint(m, ranks.rotation.y + (ranks.userData.squad.actors[i].facing || 0));
      };
      emit.soldiers = ranks.userData.slots.length;
      return emit;
    }
    const squad = board == null ? void 0 : board.cavalry.models.get(id);
    if ((squad == null ? void 0 : squad.name) === "guards_cavalry") {
      const emit = (i) => {
        var _a3, _b2, _c, _d;
        const horse = squad.children[(_c = (_b2 = guardCover == null ? void 0 : guardCover.index) != null ? _b2 : (_a3 = charge == null ? void 0 : charge.marksmen) == null ? void 0 : _a3[i]) != null ? _c : i], rider = horse == null ? void 0 : horse.userData.rider;
        if (!(rider == null ? void 0 : rider.userData.muzzle)) return;
        const m = rider.localToWorld(rider.userData.muzzle.clone());
        return muzzlePoint(m, guardCover ? -Math.atan2(q.y - m.z, q.x - m.x) : squad.rotation.y + horse.rotation.y + (((_d = charge == null ? void 0 : charge.marksmen) == null ? void 0 : _d.length) ? 0.05 : 0));
      };
      emit.soldiers = (_b = (_a2 = charge == null ? void 0 : charge.marksmen) == null ? void 0 : _a2.length) != null ? _b : squad.userData.slots.length;
      return emit;
    }
    const gun = board == null ? void 0 : board.batteries.models.get(id);
    if (!gun) return;
    const { x, y: h, z } = gun.position, angle = Math.atan2(q.y - z, q.x - x);
    const s = gun.scale.x, c = Math.cos(angle), b = Math.sin(angle);
    return gun.userData.muzzles.map(([u, height, v]) => muzzlePoint({ x: x + (u * c - v * b) * s, y: h + height * s, z: z + (u * b + v * c) * s }, -angle));
  }
  async function colours(st) {
    const flags = new Set(st.factions.map(WatchFoot.flagPath).filter(Boolean));
    await Promise.all([...flags].map((path) => loadImage(path).catch(() => null)));
  }
  const api = {
    colours,
    salvo,
    combatPoint,
    ready,
    release,
    travelTime,
    waitForArrival,
    active,
    isGlory,
    frame,
    paint,
    cell,
    position,
    project,
    screen,
    marker,
    markers,
    figure,
    inverse,
    drag,
    constrain,
    reset,
    command,
    model,
    visibility,
    onGrid,
    order,
    hideBadge(u, death) {
      return ctl.clean || death || board.upgrades.focus(u.cell) > 0.5 || board.working(u.cell, u.id);
    },
    moveTarget(b, i, q) {
      var _a2, _b, _c;
      const d = b.draw;
      d.save();
      if ((_c = (_b = (_a2 = b.selection) == null ? void 0 : _a2.supply) == null ? void 0 : _b.routes) == null ? void 0 : _c.some((r) => {
        var _a3;
        return (_a3 = r.path) == null ? void 0 : _a3.includes(i);
      })) d.globalAlpha *= 0.32;
      b.api.sprite("buildings", "move.png", q.x, q.y, 0.82, d);
      d.restore();
    },
    supply(b, lines, tile) {
      GlorySupply.draw(b, lines, tile, board, project);
    },
    get yaw() {
      return ctl.yaw;
    },
    get pitch() {
      return ctl.pitch;
    },
    get clean() {
      return ctl.clean;
    },
    get scene() {
      return board;
    },
    get error() {
      return fault;
    },
    get rendered() {
      return drawn;
    },
    get stats() {
      return renderer == null ? void 0 : renderer.info.render;
    }
  };
  return api;
})();
