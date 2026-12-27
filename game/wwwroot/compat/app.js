"use strict";
var _a;
const $ = (id) => document.getElementById(id);
let canvas = $("map");
let ctx;
let catalog, manifest, cityNames = {}, state, selected, selection, busy = false, mode = 2;
let conquestPages, conquestPage = 0, conquestEntering = false, conquestRender = 0;
let templatePages, savedConquests = [], conquestEditor, editorScript;
const gamePageTitle = document.title, editorPageTitle = "地图编辑器 · 欧陆战争4";
const editorSource = new URL("conquest-editor.js", ((_a = document.currentScript) == null ? void 0 : _a.src) || document.baseURI).href;
const editorStyle = document.createElement("link");
editorStyle.rel = "stylesheet";
editorStyle.href = new URL("conquest-editor.css", editorSource).href;
document.head.append(editorStyle);
let originalTextRenderer, menuArt, imageRevision = 0, pendingGroundImages;
const resourceHud = ["money", "industry", "food"].map((key, index) => {
  const row = document.querySelector('#resources [data-resource="' + key + '"]');
  return { key, label: ["金钱", "工业", "粮食"][index], row, value: row.querySelector(".resource-value") };
});
let startupReady = false, startupRunning = false, startupError = "";
let effects, damageNumbers, music;
const uiAudio = new Ew4UiAudio.Feedback((file) => effects == null ? void 0 : effects.sound(file), () => effects == null ? void 0 : effects.unlockAudio());
let selectionRequest = 0, selectionFlight = null, pendingSelection = null, dialoguePresentationKey = null, dialoguePresentationTask = null;
let originalTextQueued = false;
const originalTextChanges = new MutationObserver(() => {
  if (!originalTextRenderer || originalTextQueued) return;
  originalTextQueued = true;
  requestAnimationFrame(() => {
    originalTextQueued = false;
    originalTextRenderer.paintTree(document.body);
  });
});
originalTextChanges.observe(document.body, { childList: true, characterData: true, attributes: true, attributeFilter: ["hidden"], subtree: true });
let view = { x: 0, y: 0, zoom: 1 }, viewport = { w: 0, h: 0, dpr: 1 };
const images = /* @__PURE__ */ new Map(), libraries = /* @__PURE__ */ new Map();
const imageLoads = /* @__PURE__ */ new Map(), waterImages = /* @__PURE__ */ new Map(), libraryLoads = /* @__PURE__ */ new Map(), performanceLog = new Ew4Performance();
const sceneResources = new Ew4ResourceLifetime.SceneResources({
  images,
  libraries,
  release: (source) => {
    var _a2;
    return (_a2 = ctx == null ? void 0 : ctx.release) == null ? void 0 : _a2.call(ctx, source);
  },
  releaseLibrary: (library) => battlefield.releaseLibrary(library)
});
const getLibrary = libraries.get.bind(libraries);
libraries.get = (name) => {
  sceneResources.touch(name);
  return getLibrary(name);
};
window.ew4Performance = performanceLog;
const movementDiagnostics = window.Ew4PerformanceReport ? new Ew4MovementDiagnostics(window.Ew4PerformanceReport, {
  notice,
  inBattle: () => !!state && !$("play").hidden,
  build: () => performanceLog.build,
  turns: () => [...performanceLog.records.filter((record) => record.kind === "turn"), ...performanceLog.turn ? [{
    ...performanceLog.turn,
    elapsedMs: performance.now() - performanceLog.turn.started,
    status: "in-progress",
    at: (/* @__PURE__ */ new Date()).toISOString()
  }] : []],
  experience: () => performanceLog.records,
  context: () => {
    var _a2, _b, _c, _d, _e, _f, _g, _h, _i, _j;
    return {
      screen: $("play").hidden ? "menu" : !$("pause").hidden ? "pause" : diplomacyUi.opened ? "diplomacy" : "battle",
      scenario: state == null ? void 0 : state.scenario,
      round: state == null ? void 0 : state.round,
      playerFaction: state == null ? void 0 : state.playerFaction,
      activeFaction: state == null ? void 0 : state.activeFaction,
      revision: state == null ? void 0 : state.revision,
      fast: fastSkipping(),
      busy,
      aiRunning,
      zoom: view.zoom,
      playerAiEnabled: (_b = (_a2 = state == null ? void 0 : state.playerAi) == null ? void 0 : _a2.enabled) != null ? _b : false,
      autoBattle: (_d = (_c = state == null ? void 0 : state.playerAi) == null ? void 0 : _c.autoBattle) != null ? _d : false,
      autoBattleTurnsRemaining: (_f = (_e = state == null ? void 0 : state.playerAi) == null ? void 0 : _e.autoBattleTurnsRemaining) != null ? _f : null,
      endingTurn: (_h = (_g = state == null ? void 0 : state.playerAi) == null ? void 0 : _g.endingTurn) != null ? _h : false,
      modal: (_j = (_i = document.querySelector(".modal:not([hidden])")) == null ? void 0 : _i.id) != null ? _j : null
    };
  },
  resume: () => {
    $("settings").hidden = true;
    if (!$("play").hidden) $("resume").click();
  }
}) : null;
function movementTestContext() {
  var _a2;
  const revision = /\/r-([a-f0-9]{64})\/$/.exec("/content/");
  return {
    scenario: state.scenario,
    map: state.map,
    round: state.round,
    playerFaction: state.playerFaction,
    activeFaction: state.activeFaction,
    revision: state.revision,
    contentRevision: (_a2 = revision == null ? void 0 : revision[1]) != null ? _a2 : null,
    speed: settings.speed,
    hd: settings.hd,
    zoom: view.zoom
  };
}
let preloadVersion = 0;
function cancelBattlePreload() {
  preloadVersion++;
}
async function preloadBattleResources() {
  const version = ++preloadVersion;
  const tasks = [
    ...["choose", "maptext", "anim_fire", "anim_upgrade", "anim_smoke"].map((name) => () => loadLibrary(name)),
    ...["images/tiles_hd.png", "images/buildings_hd.png"].map((path) => () => loadImage(path))
  ];
  for (const task of tasks) {
    await new Promise((resolve) => typeof requestIdleCallback === "function" ? requestIdleCallback(resolve, { timeout: 1e3 }) : setTimeout(resolve, 80));
    if (version !== preloadVersion || busy || $("countries").hidden || document.hidden) return;
    try {
      await task();
    } catch (_) {
      return;
    }
  }
}
let errorTimer, aiRunning = false;
const unitNavigation = new Ew4UnitNavigation.Cycle();
let movementNavigationFlight;
let navigationInputUntil = 0;
for (const event of ["pointerdown", "pointerup", "wheel", "keydown"]) document.addEventListener(event, () => {
  navigationInputUntil = performance.now() + 200;
}, { capture: true, passive: true });
let findingUnit = false;
let sessionTransition = false, aiTask = null, aiStopRequested = false;
let skipAi = false, aiFocus = null, mapBounds, finishPresentation;
const battleDialogues = [];
const presentationWaiters = /* @__PURE__ */ new Set();
const motions = /* @__PURE__ */ new Map(), facings = /* @__PURE__ */ new Map(), arrivals = /* @__PURE__ */ new Map(), combatMotions = /* @__PURE__ */ new Map();
const deaths = /* @__PURE__ */ new Map();
let renderRequest = 0, renderDirty = true, lastRenderTime = -Infinity, appVisible = true, cameraInputUntil = 0, battlefieldNeedsFrame = true;
function requestRender() {
  renderDirty = true;
  if (document.hidden || !appVisible) return;
  if (!renderRequest) renderRequest = requestAnimationFrame(render);
}
function suspendRendering() {
  cancelAnimationFrame(renderRequest);
  renderRequest = 0;
}
window.ew4SetAppVisible = (visible) => {
  appVisible = visible;
  music == null ? void 0 : music.setVisible(visible);
  effects == null ? void 0 : effects.setVisible(visible && !document.hidden);
  storyPlayer.setVisible(visible);
  if (visible) {
    battlefieldNeedsFrame = true;
    requestRender();
  } else {
    movementDiagnostics == null ? void 0 : movementDiagnostics.stop("background");
    suspendRendering();
  }
};
document.addEventListener("visibilitychange", () => {
  effects == null ? void 0 : effects.setVisible(appVisible && !document.hidden);
  if (document.hidden) suspendRendering();
  else {
    battlefieldNeedsFrame = true;
    requestRender();
  }
});
new MutationObserver(() => {
  if (mapInputBlocked()) resetMapGesture();
  requestRender();
}).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden"] });
for (const event of ["pointerdown", "pointermove", "pointerup", "wheel", "input", "change", "click"]) document.addEventListener(event, requestRender, { passive: true });
const mapViews = new Ew4MapViews.Controls($("map-view-controls"), requestRender);
const skillTargeting = new Ew4SkillTargeting.SkillTargeting({
  host: $("play"),
  state: () => state,
  render: requestRender,
  action: act,
  notice,
  blocked: () => busy || aiRunning || sessionTransition || stageIntroOpen || turnUi.open || aiControl.mode || diplomacyUi.opened || (state == null ? void 0 : state.phase) !== "Active" || !!state.dialogue || !!state.orderReaction || !!state.scenarioPopup || !!state.story || ["pause", "detail-modal", "loading-screen"].some((id) => !$(id).hidden) || $("play").hidden,
  interactionPoint: Ew4Battlefield.interactionPoint
});
const aiControl = new Ew4AiControl.Panel({
  state: () => state,
  busy: () => busy,
  transitioning: () => sessionTransition,
  notice,
  action: act,
  mapOverlay: () => skillTargeting.overlay(),
  selectedTask: () => selected == null ? void 0 : selected.aiTask,
  stop: async () => {
    await stopAi();
    while (busy && !sessionTransition) await new Promise((resolve) => setTimeout(resolve, 25));
    if (!sessionTransition) await act("player_ai_stop");
  },
  render: requestRender,
  beginPick: () => {
    mapViews.close();
    closeSingleAction();
    selectionRequest++;
    pendingSelection = null;
    resetSelectionActions();
    selected = void 0;
    selection = void 0;
    $("selection").hidden = true;
  },
  endPick: () => {
  },
  pauseSync: () => pauseObjectives.sync(),
  fitObjectives: () => pauseObjectives.fit(),
  cellAt,
  unitScreen: (unit) => {
    const p = point(unit.cell);
    if (Glory3D.active()) return Glory3D.screen(p);
    return { x: (p.x - view.x) * view.zoom + viewport.w / 2, y: (p.y - view.y) * view.zoom + viewport.h / 2 };
  },
  pan: (dx, dy) => {
    if (Glory3D.active()) Glory3D.drag(dx, dy);
    else {
      view.x -= dx / view.zoom;
      view.y -= dy / view.zoom;
    }
    clampView();
  },
  zoom: (factor, x, y) => zoom(factor, x, y)
});
const autoBattle = new Ew4AutoBattle.Controls({
  state: () => state,
  busy: () => busy,
  transitioning: () => sessionTransition,
  notice,
  action: act,
  suspend: async () => {
    await stopAi();
    while (busy && !sessionTransition) await new Promise((resolve) => setTimeout(resolve, 25));
  },
  resume: () => runAi().catch((e) => notice(e.message)),
  setup: () => {
    aiControl.openPause();
    $("pause").classList.add("ai-sidebar-expanded");
    aiControl.fit();
    pauseObjectives.fit();
  },
  clearSelection: () => {
    resetMapGesture();
    skillTargeting.close();
    mapViews.close();
    closeSingleAction();
    selectionRequest++;
    pendingSelection = null;
    selected = void 0;
    selection = void 0;
    resetSelectionActions();
    $("selection").hidden = true;
  }
});
const pauseObjectives = new Ew4PauseObjectives.Panel({
  rpc,
  state: () => state,
  notice,
  ready: (snapshot) => aiControl.revealPause(snapshot),
  label: (value) => (manifest == null ? void 0 : manifest.strings[value]) || value,
  image: (name) => uiImage(name, 16, 16),
  imagePath: (name) => {
    var _a2;
    return ((_a2 = Ew4NativeUI.resource(manifest, name)) == null ? void 0 : _a2.file) || "";
  },
  repaintMenu: () => {
    for (const element of document.querySelectorAll("#pause [data-label]")) element.replaceChildren(originalTextRenderer.forElement(element, element.getAttribute("aria-label")));
    $("turn").replaceChildren(originalTextRenderer.element("回合  " + state.round, "font_text_2_cn_hd", "#404040", void 0, "center", { size: 20 }));
  }
});
const diplomacyUi = new Ew4Diplomacy.Panel({
  rpc,
  state: () => state,
  presentation: () => catalog == null ? void 0 : catalog.diplomacyPresentation,
  notice,
  action: act,
  flag: flagSource,
  locatePort: locateDiplomacyPort,
  busy: () => busy,
  aiRunning: () => aiRunning,
  blocked: () => stageIntroOpen || sessionTransition || !!aiControl.mode || fastSkipping(),
  prepare: (text) => Ew4OriginalUI.prepareText(text),
  pause: stopAi,
  resume: () => runAi().catch((e) => notice(e.message))
});
const battlefield = new Ew4Battlefield.Renderer({ portrait: (name) => {
  var _a2;
  return (_a2 = window.ew4Portraits) == null ? void 0 : _a2.marker(name);
}, image, capturePendingGroundImages, sprite, animation, libraries, loadLibrary, requestFrame: requestRender, get mapMode() {
  return mapViews.mode;
}, get cameraActive() {
  return pointers.size > 0 || performance.now() < cameraInputUntil;
}, get warmingPaused() {
  return aiRunning || motions.size > 0 || combatMotions.size > 0;
}, get visible() {
  return appVisible;
}, get imageRevision() {
  return imageRevision;
}, get effects() {
  return effects;
}, get manifest() {
  return manifest;
}, get cityLanguage() {
  return settings.cityLanguage;
}, get geographicLanguage() {
  return settings.geographicLanguage;
}, cityLabelSize: (name, cell) => {
  const layout = originalTextRenderer.layout(cityLabelText(name, cell, state.map, settings.cityLanguage), "font_city_labels_hd");
  return { width: (layout.width + 8) / 2, height: (layout.height + 10) / 2 };
}, cityLabel: (name, cell, rasterScale = 1) => {
  return originalTextRenderer.element(cityLabelText(name, cell, state.map, settings.cityLanguage), "font_city_labels_hd", "#ffffff", void 0, "left", { rasterScale });
} });
function cityLabelText(name, cell, map, language) {
  var _a2;
  const translated = (_a2 = manifest.maps[map].cityNames) == null ? void 0 : _a2[cell];
  return (translated == null ? void 0 : translated.name) === name ? translated[language] : Ew4MenuArt.cityName(name, language, cityNames);
}
async function prepareMapFonts(next, preferences = settings) {
  const names = next.cells.flatMap((cell, index) => cell.name ? [cityLabelText(cell.name, index, next.map, preferences.cityLanguage)] : []);
  const geography = preferences.geographicLanguage === "zh" ? manifest.maps[next.map].labels || [] : [];
  await Promise.all([
    Ew4OriginalUI.prepareText(names.join("")),
    ...geography.map((label) => Ew4OriginalUI.prepareMapText(label.textZh || "", !label.sea))
  ]);
}
const menus = new Ew4Menus.Menus({
  rpc,
  button,
  uiImage,
  countryImage,
  labels: labelImage,
  text: (value, font, color, width, align, options) => (originalTextRenderer == null ? void 0 : originalTextRenderer.element(value, font, color, width, align, options)) || document.createTextNode(value),
  prose: (...args) => originalTextRenderer.prose(...args),
  detail: detailWindow,
  start,
  loadLibrary,
  image,
  animation,
  libraries,
  notice,
  main: showMain,
  get portraits() {
    return window.ew4Portraits;
  },
  get manifest() {
    return manifest;
  },
  get catalog() {
    return catalog;
  },
  state: () => state,
  refreshCatalog: async () => {
    catalog = await rpc("catalog");
  },
  tutorialUi,
  popup: popupOpen,
  load: (slot, mode2) => load(slot, mode2),
  deploy: (unit, commander) => act("deploy", { unit, commander }),
  act,
  updateResources: (resources) => {
    const player = state == null ? void 0 : state.factions.find((f) => f.id === state.playerFaction);
    if (player) {
      player.resources = resources;
      refreshResources();
    }
  },
  refresh: async () => {
    if (state && !$("play").hidden) {
      await installState(await rpc("action", { op: "state", revision: state.revision }));
    }
  },
  get menuArt() {
    return menuArt;
  },
  closeDetail,
  acquisitionEffect
});
window.ew4Portraits = new Ew4PortraitGallery.Library({ notice, changed: () => {
  imageRevision++;
  requestRender();
}, panelChanged: () => {
  var _a2;
  return (_a2 = menus.refreshCommanderSkinPanel) == null ? void 0 : _a2.call(menus);
}, regionalFieldCopies: () => manifest && manifest.regionalCommanderBases || {}, countryFlag: (id) => {
  var _a2;
  return ((_a2 = catalog == null ? void 0 : catalog.countries) == null ? void 0 : _a2[id]) ? countryImage(id, 22, 13) : null;
}, countryName: (id) => {
  var _a2, _b;
  return ((_b = (_a2 = catalog == null ? void 0 : catalog.countries) == null ? void 0 : _a2[id]) == null ? void 0 : _b.name) || (manifest == null ? void 0 : manifest.strings["name_" + id]) || id;
}, original: (name) => {
  const atlas = ["princesses_hd", "commanders1_hd", "commanders2_hd"].find((a) => {
    var _a2;
    return (_a2 = manifest == null ? void 0 : manifest.atlases[a]) == null ? void 0 : _a2[name];
  });
  return "/content/ui/" + (atlas ? atlas + "/" + name : "image_ui_hd/button_add_generals.png");
}, updated: () => {
  if (menus.data && !$("hq-screen").hidden) menus.drawRoster();
} });
window.ew4ItemTextures = new Ew4ItemGallery.Library({ notice, original: (name) => "/content/ui/image_item_hd/" + encodeURIComponent(name) });
let chosenScenario, chosenCountry, countryChoices = [], showGrid = false, selectedAt = 0;
const turnUi = new Ew4TurnUI.Turns({
  state: () => state,
  get manifest() {
    return manifest;
  },
  rpc,
  button,
  detail: detailWindow,
  close: closeDetail,
  notice,
  text: (...args) => originalTextRenderer.element(...args),
  uiImage,
  portrait: (name) => menus.portrait(name),
  campaign: (id) => {
    var _a2;
    return ((_a2 = catalog.scenarios.find((s) => s.id === id)) == null ? void 0 : _a2.mode) === 1;
  },
  ready: () => !busy && !aiRunning && !sessionTransition && !stageIntroOpen && !$("play").hidden && ["detail-modal", "pause", "settings", "loading-screen", "diplomacy-modal"].every((id) => $(id).hidden),
  end: () => act("end"),
  resume: () => {
    refreshHud();
    requestRender();
    void runAi();
  }
});
const victoryUi = new Ew4VictoryUI.Results({
  ready: (next) => !busy && !skipAi && !sessionTransition && $("pause").hidden && $("loading-screen").hidden && state === next && battlefield.state === next && [...images.values()].every((img) => img.complete),
  get manifest() {
    return manifest;
  },
  detail: detailWindow,
  button,
  uiImage,
  notice,
  tutorialUi,
  text: (...args) => originalTextRenderer.element(...args),
  portrait: (name) => menus.portrait(name),
  close: closeDetail,
  title: (key) => $("detail-title").replaceChildren(labelImage(key, manifest.strings[key] || key, $("detail-title"))),
  failureDialogue: (result) => {
    battleDialogues.push({ ...result.failureSpeaker, text: result.failureDescription, left: true });
    presentBattleDialogue();
    refreshHud();
    requestRender();
  },
  restart: () => {
    var _a2, _b, _c;
    return start((_a2 = state.customScenario) != null ? _a2 : state.scenario, ((_b = catalog.scenarios.find((s) => s.id === state.scenario)) == null ? void 0 : _b.mode) === 2 ? (_c = state.startCountry) != null ? _c : state.factions.find((f) => f.id === state.playerFaction).country : null, null);
  },
  continue: async (result) => {
    var _a2;
    if (((_a2 = state == null ? void 0 : state.theater) == null ? void 0 : _a2.laurelAwarded) && !state.theater.global && !state.theater.continuing) {
      await act("theater_continue");
      return;
    }
    if (result.nextScenario) await start(result.nextScenario, null, null);
    else await showMain();
  },
  exit: showMain
});
const localMultiplayerUi = new Ew4LocalMultiplayer.LocalMultiplayer({
  rpc,
  detail: detailWindow,
  button,
  close: closeDetail,
  main: showMain,
  text: (...args) => originalTextRenderer.element(...args),
  ready: () => !busy && !aiRunning && !skipAi && !sessionTransition && $("pause").hidden && $("loading-screen").hidden && battlefield.state === state && [...images.values()].every((img) => img.complete),
  restart: (next) => {
    var _a2;
    return start((_a2 = next.customScenario) != null ? _a2 : next.scenario, next.startCountry, next.localMultiplayer.humanFactions);
  }
});
const storyPlayer = new Ew4StoryUI.Player({ act, notice, prepare: (text) => Ew4OriginalUI.prepareText(text) });
let tutorial, tutorialRect, pendingStoryTutorial;
let settings = { music: 50, sound: 50, speed: 2, hd: true, screen: 100, eventSize: 100, cityLanguage: "en", geographicLanguage: "en", localMultiplayer: false, autoTurnFast: true, followAi: false };
try {
  settings = { ...settings, ...JSON.parse(localStorage.getItem("ew4.settings") || "{}") };
} catch (_) {
}
if (["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) {
  settings.music = 0;
  settings.sound = 0;
}
settings.eventSize = Number.isFinite(settings.eventSize) ? Math.max(60, Math.min(180, settings.eventSize)) : 100;
delete settings.skipTurnFast;
settings.autoTurnFast = settings.autoTurnFast !== false;
settings.followAi = settings.followAi === true;
try {
  showGrid = localStorage.getItem("ew4.showGrid") === "true";
} catch (_) {
}
let screenLayout;
function fitDetailWindow() {
  if (!screenLayout) return;
  const dialog = $("detail-modal").firstElementChild;
  const width = parseFloat(dialog.style.width) || 250, height = parseFloat(dialog.style.height) || 200;
  dialog.style.setProperty("--detail-fit-scale", Ew4ScreenLayout.fit(width + 2, height + 2, screenLayout.uiScale, screenLayout.safeWidth, screenLayout.safeHeight));
  dialog.style.setProperty("--effective-detail-scale", Math.min(screenLayout.uiScale, Number(dialog.style.getPropertyValue("--detail-fit-scale"))));
}
function sizeUi() {
  const reserve = startupReady && !$("startup-status").hidden ? Math.ceil($("startup-status").getBoundingClientRect().height) + 24 : 0;
  const root = document.documentElement, style = getComputedStyle(root);
  const insets = Object.fromEntries(["left", "right", "top", "bottom"].map((side) => [side, parseFloat(style.getPropertyValue("--screen-safe-" + side)) || 0]));
  screenLayout = Ew4ScreenLayout.measure({
    width: innerWidth,
    height: innerHeight,
    screen: settings.screen,
    reserve,
    insets,
    sizes: window.Ew4ModImport ? {} : Ew4UiSizes.normalize(settings.uiSizes),
    touch: matchMedia("(pointer:coarse)").matches || navigator.maxTouchPoints > 0
  });
  const { uiScale: scale, width, height, safeWidth, safeHeight } = screenLayout;
  root.dataset.screenProfile = screenLayout.profile;
  root.dataset.screenOrientation = screenLayout.orientation;
  root.style.setProperty("--startup-reserve", reserve + "px");
  for (const [name, value] of Object.entries({
    "ui-scale": scale,
    "menu-scale": screenLayout.menuScale,
    "battle-scale": screenLayout.battleScale,
    "battle-compact-scale": screenLayout.compactScale,
    "battle-hud-scale": screenLayout.hudScale,
    "ai-country-scale": screenLayout.aiCountryScale,
    "pause-scale": screenLayout.pauseScale,
    "talk-scale": screenLayout.talkScale
  })) root.style.setProperty("--" + name, value);
  for (const [name, value] of Object.entries({
    "screen-width": width,
    "screen-height": height,
    "screen-safe-width": safeWidth,
    "screen-safe-height": safeHeight,
    "screen-corner-inset": screenLayout.cornerInset,
    "screen-action-width": screenLayout.actionWidth,
    "menu-width": screenLayout.menuWidth,
    "menu-height": screenLayout.menuHeight,
    "menu-safe-left": screenLayout.menuSafeLeft,
    "menu-safe-right": screenLayout.menuSafeRight,
    "menu-safe-top": screenLayout.menuSafeTop,
    "menu-safe-bottom": screenLayout.menuSafeBottom
  })) root.style.setProperty("--" + name, value + "px");
  fitDetailWindow();
  window.dispatchEvent(new Event("ew4uiscale"));
  const baseEventScale = Math.min(1.5, safeWidth * 0.84 / 360, safeHeight * 0.74 / 264) * settings.screen / 100;
  const eventHeight = height >= width ? Math.min(400, safeHeight * 0.74 / baseEventScale) : 264;
  const maxEventSize = Math.min(180, Math.floor(Math.min(safeWidth * 0.96 / 360, safeHeight * 0.92 / eventHeight) / baseEventScale * 100));
  const eventSize = Math.min(settings.eventSize, maxEventSize);
  const eventScale = baseEventScale * eventSize / 100;
  document.documentElement.style.setProperty("--event-scale", eventScale);
  document.documentElement.style.setProperty("--event-available-height", eventHeight + "px");
  document.documentElement.style.setProperty("--settings-scale", Math.min(screenLayout.settingsScale, (safeWidth - 32) / 362, (safeHeight - 32) / 340));
  $("event-size").max = maxEventSize;
  $("event-size").value = eventSize;
  $("event-size-value").textContent = eventSize + "%";
  clampView();
  placeArmyCapacityHud();
}
function placeArmyCapacityHud() {
  const host = $("army-capacity");
  if (!host || $("play").hidden) return;
  const resourceBar = document.querySelector(".battle-resources"), menu = $("menu-button").getBoundingClientRect(), center = innerWidth / 2;
  const scale = Math.max(0.1, Math.min(
    screenLayout.hudScale,
    (center - resourceBar.getBoundingClientRect().left - 8) / (resourceBar.offsetWidth + host.offsetWidth / 2),
    (menu.left - center - 8) / (host.offsetWidth / 2)
  ));
  resourceBar.style.transform = "scale(" + scale + ")";
  host.style.transform = "translateX(-50%) scale(" + scale + ")";
  host.style.top = "env(safe-area-inset-top,0px)";
  const info = $("terrain-info");
  info.style.top = "";
  if (!$("selection").hidden) {
    const box = host.getBoundingClientRect(), terrain = info.getBoundingClientRect();
    if (box.left < terrain.right && box.right > terrain.left && box.top < terrain.bottom && box.bottom > terrain.top) info.style.top = box.bottom + 4 + "px";
  }
}
function labelImage(key, text, host) {
  if (!host && key.startsWith("country_")) return originalTextRenderer.element(text, "font_text_2_cn_hd", "#373737", 84, "left", { size: 11.5, singleLine: true });
  return host ? originalTextRenderer.forElement(host, text) : originalTextRenderer.element(text, "font_text_4_cn_hd", "#ffffff");
}
function originalLabels() {
  for (const element of document.querySelectorAll("[data-label]")) {
    const text = element.textContent;
    element.setAttribute("aria-label", text);
    element.replaceChildren(labelImage(element.dataset.label, text, element));
  }
}
async function showMain(immediate = false) {
  var _a2, _b;
  if (immediate !== true && startupReady) return menus.transitionPage(() => showMain(true));
  mapViews.close();
  diplomacyUi.reset();
  if (sessionTransition) return;
  sessionTransition = true;
  playerOrders.skip();
  cancelBattlePreload();
  const wasBusy = busy && !aiRunning;
  try {
    await stopAi();
    busy = true;
    if (state) await rpc("leave", { revision: state.revision });
    state = void 0;
    selected = void 0;
    selection = void 0;
    selectionRequest++;
    resetSelectionActions();
    tutorial = null;
    tutorialRect = null;
    refreshDialogue();
    storyPlayer.sync(null);
    pendingStoryTutorial = null;
    music == null ? void 0 : music.menu();
    battleDialogues.length = 0;
    detailReturn = null;
    victoryUi.reset();
    localMultiplayerUi.sync(null);
    closeSingleAction();
    menus.dismissSkillTip();
    menus.deployment = null;
    motions.clear();
    facings.clear();
    arrivals.clear();
    deaths.clear();
    combatMotions.clear();
    effects == null ? void 0 : effects.clear();
    damageNumbers == null ? void 0 : damageNumbers.clear();
    finishPresentation == null ? void 0 : finishPresentation();
    Glory3D.release();
    battlefield.releaseScene();
    sceneResources.reset();
    (_a2 = ctx == null ? void 0 : ctx.resetScene) == null ? void 0 : _a2.call(ctx);
    for (const [path, bitmap] of waterImages) {
      images.delete(path);
      (_b = ctx == null ? void 0 : ctx.release) == null ? void 0 : _b.call(ctx, bitmap);
    }
    waterImages.clear();
    $("detail-modal").hidden = true;
    $("pause").hidden = true;
    $("selection").hidden = true;
    $("play").hidden = true;
    $("menu").hidden = false;
    $("main-menu").hidden = false;
    $("scenario-menu").hidden = true;
    $("countries").hidden = true;
    $("campaign-screen").hidden = true;
    $("hq-screen").hidden = true;
    $("tutorial-talk").hidden = true;
    $("tutorial-focus").hidden = true;
  } catch (error) {
    notice(error.message);
  } finally {
    busy = wasBusy;
    sessionTransition = false;
  }
}
function notice(text) {
  $("notice").textContent = text;
  $("notice").hidden = false;
  clearTimeout(errorTimer);
  errorTimer = setTimeout(() => $("notice").hidden = true, 5500);
}
function atlasRegion(scenario) {
  return scenario === "conquestatlaseast" ? "east" : scenario === "conquestatlassouth" ? "south" : null;
}
async function rpc(route, args = {}, measurement = null) {
  var _a2, _b, _c, _d, _e, _f, _g, _h, _i;
  if (!measurement && (movementDiagnostics == null ? void 0 : movementDiagnostics.session))
    measurement = movementDiagnostics.beginRequest(route, args, state ? movementTestContext() : {});
  if (route === "action" && args.op !== "select") args = { ...args, delta: true, viewToken: state == null ? void 0 : state.viewToken };
  if (measurement) movementDiagnostics.mark(measurement, "requestSent");
  const region = atlasRegion((_a2 = args.scenario) != null ? _a2 : state == null ? void 0 : state.scenario);
  const prefix = region && !route.startsWith("editor-") ? "atlas-" + region + "-" : "";
  const response = await fetch("/api/" + prefix + route + "?q=" + encodeURIComponent(JSON.stringify(args)) + (measurement ? "&perf=1" : ""), { method: "POST", cache: "no-store" });
  if (measurement) {
    movementDiagnostics.mark(measurement, "responseHeaders");
    const dispatch = response.headers.get("X-Ew4-Dispatch-Ms");
    if (dispatch !== null && Number.isFinite(Number(dispatch))) measurement.dispatchMs = Number(dispatch);
    const phases = response.headers.get("X-Ew4-Phases");
    if (phases) {
      try {
        const values = JSON.parse(phases);
        if (values && typeof values === "object" && !Array.isArray(values) && Object.values(values).every((v) => Number.isFinite(v) && v >= 0))
          measurement.backendMs = values;
      } catch (_) {
      }
    }
    for (const [header, field] of [["X-Ew4-Counts", "backendCounts"], ["X-Ew4-Runtime", "backendRuntime"]]) {
      const raw = response.headers.get(header);
      if (raw) try {
        const values = JSON.parse(raw);
        if (values && typeof values === "object" && !Array.isArray(values) && Object.values(values).every((v) => v === null || Number.isFinite(v) && v >= 0))
          measurement[field] = values;
      } catch (_) {
      }
    }
  }
  if (!response.ok) throw Error("连接失败 (" + response.status + ")");
  const result = await response.json();
  if (measurement) movementDiagnostics.mark(measurement, "responseParsed");
  if (measurement == null ? void 0 : measurement.requestRecord) {
    measurement.steps = (_b = result.data) == null ? void 0 : _b.steps;
    measurement.progressOnly = !!((_c = result.data) == null ? void 0 : _c.progressOnly);
    const progress = (_e = (_d = result.data) == null ? void 0 : _d.state) != null ? _e : result.data;
    if (progress && typeof progress === "object") measurement.progressAfter = {
      revision: progress.revision,
      activeFaction: progress.activeFaction,
      playerFaction: progress.playerFaction,
      round: progress.round,
      planning: !!((_f = result.data) == null ? void 0 : _f.planning)
    };
    movementDiagnostics.finish(measurement, result.ok ? "complete" : "error");
  }
  if (!result.ok) throw Error(failure(result.code, result.message || result.error) || "游戏数据载入失败");
  const data = result.data, next = route === "action" ? args.op === "ai_batch" ? data.state : data : null;
  if (result.viewToken) {
    const delivered = next != null ? next : data;
    if (delivered && typeof delivered === "object") delivered.viewToken = result.viewToken;
  }
  if (next == null ? void 0 : next.presentationOnly) {
    if (!state || next.baseRevision !== state.revision) return rpc("action", { op: "state" });
    return { ...state, ...next, notices: [] };
  }
  if (next && (next.baseRevision != null || !next.cells && next.cellUpdates)) {
    if (!state || (next.baseViewToken != null ? next.baseViewToken !== state.viewToken : next.baseRevision != null && next.baseRevision !== state.revision)) {
      const full = await rpc("action", { op: "state" });
      if (args.op === "ai_batch") {
        data.state = full;
        data.baseRevision = state == null ? void 0 : state.revision;
        return data;
      }
      return full;
    }
    next.changedCells = (next.cellUpdates || []).map((u) => u.cell);
    if (!next.cells) {
      next.cells = next.changedCells.length ? state.cells.slice() : state.cells;
      for (const update of next.cellUpdates || []) next.cells[update.cell] = update.value;
    }
    if (!next.units) {
      const unchanged = !(((_g = next.removedUnits) == null ? void 0 : _g.length) || ((_h = next.unitUpdates) == null ? void 0 : _h.length)) && (!next.unitOrder || next.unitOrder.length === state.units.length && next.unitOrder.every((id, i) => id === state.units[i].id));
      if (unchanged) next.units = state.units;
      else {
        const units = new Map(state.units.map((u) => [u.id, u]));
        for (const id of next.removedUnits || []) units.delete(id);
        for (const unit of next.unitUpdates || []) units.set(unit.id, unit);
        next.units = next.unitOrder ? next.unitOrder.map((id) => units.get(id)) : [...units.values()];
      }
    }
    delete next.cellUpdates;
    delete next.unitUpdates;
    delete next.removedUnits;
    delete next.unitOrder;
  }
  if (route === "commander" || route === "objectives" || route === "action" && args.op !== "select" && !data.progressOnly) (_i = window.ew4Portraits) == null ? void 0 : _i.schedule();
  if (measurement) movementDiagnostics.mark(measurement, "responseApplied");
  return data;
}
function failure(code, message) {
  const labels = {
    "client.player_turn": "请等待己方回合",
    "client.stale": "状态已更新，请重新选择",
    "client.ai_turn": "当前并非电脑回合",
    "action.dialogue_pending": "请先确认当前对白",
    "action.phase": "回合尚未就绪",
    "turn.finished": "本局已经结束",
    "training.unit": "请先选择已任职将领的己方部队",
    "client.no_session": "请先开始游戏",
    "training.resources": "培训所需金币或粮食不足",
    "training.unavailable": "该部队当前无法培训",
    "training.limit": "已达到培训上限",
    "recruit.capacity": "总部队数已达到势力上限，请先占领或升级建筑，或减少现有部队",
    "upgrade.resources": "建筑升级所需资源不足",
    "upgrade.used": "该建筑本回合已升级",
    "upgrade.limit": "建筑已达到升级上限",
    "purchase.resources": "改装所需资源不足",
    "transport.unavailable": "该部队无法改装运输船",
    "client.undo_move": "该部队目前没有可以撤回的移动：已攻击、原位被占用或相关地块已发生变化"
  };
  return labels[code] || message;
}
function capturePendingGroundImages(paint) {
  const prior = pendingGroundImages, pending = /* @__PURE__ */ new Set();
  pendingGroundImages = pending;
  try {
    paint();
  } finally {
    pendingGroundImages = prior;
  }
  return pending;
}
function image(path) {
  var _a2;
  if (!images.has(path)) {
    const img = new Image();
    img.addEventListener("load", () => {
      imageRevision++;
      requestRender();
    });
    img.src = "/content/" + path;
    images.set(path, img);
  }
  if (path.includes("/water-detail/")) {
    waterImages.delete(path);
    waterImages.set(path, images.get(path));
    while (waterImages.size > 64) {
      const [old, bitmap2] = waterImages.entries().next().value;
      waterImages.delete(old);
      images.delete(old);
      (_a2 = ctx == null ? void 0 : ctx.release) == null ? void 0 : _a2.call(ctx, bitmap2);
    }
  }
  const bitmap = images.get(path);
  if (pendingGroundImages && (!bitmap.complete || !bitmap.naturalWidth)) pendingGroundImages.add(bitmap);
  return bitmap;
}
async function loadImage(path) {
  if (imageLoads.has(path)) return imageLoads.get(path);
  const task = loadImageCore(path);
  imageLoads.set(path, task);
  try {
    return await task;
  } catch (error) {
    images.delete(path);
    throw error;
  } finally {
    if (imageLoads.get(path) === task) imageLoads.delete(path);
  }
}
async function loadImageCore(path) {
  const img = image(path);
  if (img.complete && img.naturalWidth) return img;
  try {
    await img.decode();
  } catch (error) {
    if (!img.complete || !img.naturalWidth) throw Error("图像载入失败：" + path + " (" + error.message + ")");
  }
  return img;
}
function button(text, action, parent) {
  const result = document.createElement("button");
  result.textContent = text;
  result.onclick = async () => {
    var _a2;
    if (result.disabled) return;
    result.disabled = true;
    try {
      await action();
      await tutorialUi(result.dataset.tutorialId, Number((_a2 = result.dataset.tutorialRow) != null ? _a2 : -1));
    } catch (error) {
      notice(error.message);
    } finally {
      result.disabled = false;
    }
  };
  parent.append(result);
  return result;
}
function countryImage(id, width, height, definition) {
  const country = definition || ((catalog == null ? void 0 : catalog.countries) && Object.prototype.hasOwnProperty.call(catalog.countries, id) ? catalog.countries[id] : null), flag = document.createElement("img");
  flag.alt = "";
  flag.width = width;
  flag.height = height;
  if ((country == null ? void 0 : country.flag) === "others" && !country.flagImage) {
    flag.src = flagSource({ id, flag: country.flag });
    return flag;
  }
  flag.src = (country == null ? void 0 : country.flagImage) ? "/content/extensions/" + country.flagImage.slice("rewrite/".length).split("/").map(encodeURIComponent).join("/") : "/content/ui/image_flag_hd/" + encodeURIComponent((country == null ? void 0 : country.flag) || id) + "1.png";
  return flag;
}
function baseConquest(id) {
  var _a2, _b;
  return (_b = (_a2 = savedConquests.find((map) => map.id === id)) == null ? void 0 : _a2.baseScenario) != null ? _b : id;
}
async function refreshConquests() {
  const [nextCatalog, saved] = await Promise.all([rpc("catalog"), rpc("editor-maps")]);
  catalog = nextCatalog;
  savedConquests = saved;
  const pages = templatePages.pages.map((page) => ({ ...page, slots: Array.from({ length: 6 }, (_, i) => {
    var _a2;
    return (_a2 = page.slots[i]) != null ? _a2 : null;
  }) }));
  const arts = new Map(pages.flatMap((page) => page.slots).filter((slot) => slot == null ? void 0 : slot.scenario).map((slot) => [slot.scenario, slot.art]));
  for (const map of saved) {
    let page = pages.at(-1), idx = page.slots.indexOf(null);
    if (idx < 0) {
      page = { id: "saved-" + pages.length, slots: Array(6).fill(null) };
      pages.push(page);
      idx = 0;
    }
    page.slots[idx] = { scenario: map.id, art: arts.get(map.baseScenario), custom: true };
  }
  conquestPages = { pages };
}
function mountCampaignEditor() {
  const list = $("scenarios");
  if (!list.classList.contains("chapter-list") || $("campaign-editor-launch")) return;
  const marker = button("", () => {
    var _a2;
    (_a2 = document.querySelector(".chapter-preview")) == null ? void 0 : _a2.remove();
    return openConquestEditor(true);
  }, list);
  marker.id = "campaign-editor-launch";
  marker.className = "chapter-entry";
  marker.setAttribute("aria-label", "战役编辑器");
  marker.title = "战役编辑器";
  marker.innerHTML = '<svg viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="26" r="23" fill="#342b24" stroke="#e6cc8f" stroke-width="1.5"/><circle cx="27" cy="26" r="20.5" fill="#204651" stroke="#9c763a" stroke-width="2"/><path fill="#edd9a8" stroke="#70512e" d="M12 17l10-3 9 4 10-2v20l-10 2-9-4-10 3z"/><path fill="#bda373" d="M22 14l9 4v20l-9-4z"/><path d="M15 29q5-9 10-3t12-4" stroke="#7d4230" stroke-width="1.4" stroke-dasharray="2 1.5" fill="none"/><path fill="#faf1d7" stroke="#5e3820" d="M24 35l3-8 12-16 4 3-12 16z"/><path fill="#b84831" d="M37 13l3-4 5 4-3 4z"/><path d="M24 35l1-4 3 2z" fill="#443327"/></svg>';
}
function campaignBoundsMode(enabled) {
  if (!state) return;
  mapBounds = enabled ? { left: -52, top: -74, width: state.width * 64 + 72, height: (state.height - 1) * 54 + 112 } : Ew4Battlefield.cameraBounds(state, manifest.maps[state.map]);
  editorOverview();
}
async function openConquestEditor(campaign = false) {
  if (busy) return;
  if (!conquestEditor) {
    if (!window.Ew4ConquestEditor) {
      if (!editorScript) editorScript = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = editorSource;
        script.onload = resolve;
        script.onerror = () => {
          editorScript = null;
          script.remove();
          reject(Error("无法载入地图编辑器"));
        };
        document.head.append(script);
      });
      await editorScript;
    }
    conquestEditor = new Ew4ConquestEditor.ConquestEditor({
      rpc,
      notice,
      portrait: (name) => menus.portrait(name),
      show: presentEditorMap,
      leave: leaveEditorMap,
      refresh: refreshConquests,
      templates: () => conquestPages.pages.flatMap((p) => p.slots).filter((s) => s == null ? void 0 : s.scenario).map((s) => {
        var _a2, _b, _c;
        return { ...s, name: (_c = (_b = s.title) != null ? _b : (_a2 = catalog.scenarios.find((c) => c.id === s.scenario)) == null ? void 0 : _a2.name) != null ? _c : s.scenario };
      }),
      language: () => settings.cityLanguage,
      render: requestRender,
      flag: countryImage,
      zoom: (factor) => {
        zoom(factor);
        requestRender();
      },
      overview: editorOverview,
      boundsMode: campaignBoundsMode,
      playCampaign: (id) => start(id, null, null)
    });
  }
  if (campaign === true) await conquestEditor.chooseCampaign();
  else await conquestEditor.choose();
}
async function presentEditorMap(next, first = false) {
  var _a2, _b;
  const map = manifest.maps[next.map];
  if (first) {
    Glory3D.release();
    sceneResources.begin();
    battlefield.releaseScene();
    (_a2 = ctx == null ? void 0 : ctx.resetScene) == null ? void 0 : _a2.call(ctx);
    mapViews.close();
    cancelBattlePreload();
  }
  state = next;
  selected = void 0;
  selection = void 0;
  pendingSelection = null;
  mapBounds = Ew4Battlefield.cameraBounds(next, map);
  document.body.classList.add("editing-conquest");
  $("play").hidden = false;
  $("menu").hidden = true;
  if (first) {
    editorOverview();
    await Glory3D.colours(next);
  }
  const files = first ? [...map.tiles.map((t) => t.file), "images/map_pt@2x.png", (_b = manifest.mapDrawing) == null ? void 0 : _b.borderTexture, "images/tiles.png", "images/tiles_hd.png", "images/buildings.png", "images/buildings_hd.png"].filter(Boolean) : [];
  await Promise.all([
    prepareMapFonts(next),
    ...files.map(loadImage),
    ...[.../* @__PURE__ */ new Set([...battleLibraries(next, first), "choose", "maptext", "anim_fire", "anim_upgrade", "anim_smoke"])].map(loadLibrary)
  ]);
  battlefieldNeedsFrame = true;
  requestRender();
}
function leaveEditorMap(campaign = false) {
  var _a2;
  if (document.title === editorPageTitle) document.title = gamePageTitle;
  selected = void 0;
  selection = void 0;
  state = void 0;
  pendingSelection = null;
  mapBounds = null;
  Glory3D.release();
  resetMapGesture();
  battlefield.releaseScene();
  sceneResources.reset();
  (_a2 = ctx == null ? void 0 : ctx.resetScene) == null ? void 0 : _a2.call(ctx);
  document.body.classList.remove("editing-conquest");
  $("play").hidden = true;
  $("menu").hidden = false;
  $("main-menu").hidden = true;
  $("countries").hidden = true;
  $("scenario-menu").hidden = false;
  if (campaign) {
    mode = 1;
    mountCampaignEditor();
  } else scenarioList();
  requestRender();
}
function scenarioList() {
  var _a2, _b, _c;
  const list = $("scenarios"), render2 = ++conquestRender;
  list.replaceChildren();
  list.className = "scenario-list";
  $("conquest-pagination").hidden = mode !== 2;
  if (mode !== 2) {
    for (const scenario of catalog.scenarios.filter((s) => s.mode === mode)) {
      const row = button(scenario.name, () => chooseScenario(scenario), list);
      row.className = "scenario-entry";
    }
    return;
  }
  conquestPage = Math.min(conquestPage, conquestPages.pages.length - 1);
  const slots = conquestPages.pages[conquestPage].slots;
  const modeVictories = settings.localMultiplayer ? catalog.localMultiplayerConquestVictories : catalog.conquestVictories;
  for (let index = 0; index < 6; index++) {
    const slot = slots[index], scenario = slot && catalog.scenarios.find((s) => s.mode === 2 && s.id === slot.scenario);
    const row = (slot == null ? void 0 : slot.editor) ? button("", openConquestEditor, list) : scenario ? button("", () => chooseScenario(scenario), list) : document.createElement("div");
    row.className = "scenario-entry";
    row.style.setProperty("--entry-offset", index % 2 ? "568px" : "-568px");
    row.style.setProperty("--entry-delay", Math.floor(index / 2) * 60 + "ms");
    if (slot == null ? void 0 : slot.editor) {
      row.classList.add("editor-launch");
      row.dataset.editor = "true";
      row.setAttribute("aria-label", "地图编辑器");
      const caption = document.createElement("span");
      caption.className = "conquest-caption";
      caption.textContent = "地图编辑器";
      row.append(caption);
      continue;
    }
    if (!scenario) {
      row.classList.add("scenario-placeholder");
      row.setAttribute("aria-hidden", "true");
      list.append(row);
      continue;
    }
    const cardTitle = (_a2 = slot.title) != null ? _a2 : scenario.name;
    row.setAttribute("aria-label", cardTitle);
    row.dataset.scenario = scenario.id;
    if (slot.art) {
      const art = document.createElement("img");
      art.alt = "";
      art.className = "scenario-art";
      art.src = "/content/" + slot.art;
      row.append(art);
    } else row.classList.add("scenario-fallback");
    const label = document.createElement("span");
    label.className = "conquest-caption";
    for (const name of slot.labels || []) {
      const s = manifest.atlases.image_menu_hd["conquest_text_" + name + ".png"];
      if (!s) continue;
      const text = document.createElement("img");
      text.alt = "";
      text.src = "/content/ui/image_menu_hd/conquest_text_" + name + ".png";
      text.width = s.w / 2;
      text.height = s.h / 2;
      label.append(text);
    }
    if (slot.custom) {
      label.classList.add("custom-conquest-name");
      label.textContent = scenario.name;
    } else if (slot.captionArt) {
      const lettering = document.createElement("img");
      lettering.alt = "";
      lettering.onload = () => {
        lettering.width = Math.round(lettering.naturalWidth / 2);
        lettering.height = Math.round(lettering.naturalHeight / 2);
      };
      lettering.onerror = () => label.replaceChildren(originalTextRenderer.element(cardTitle, "font_text_2_cn_hd", "#ebe6e1"));
      lettering.src = "/content/" + slot.captionArt;
      label.replaceChildren(lettering);
    } else if (!label.childElementCount) label.append(originalTextRenderer.element(cardTitle, "font_text_2_cn_hd", "#ebe6e1"));
    const line = document.createElement("span");
    line.className = "conquest-line";
    row.append(label, line);
    const victories = (modeVictories == null ? void 0 : modeVictories[scenario.id]) || [];
    if (victories.length) {
      const flags = document.createElement("span");
      flags.className = "conquest-victories";
      flags.setAttribute("aria-label", "已通关国家");
      for (const id of victories) {
        const flag = countryImage(id, 26, 16), name = ((_b = catalog.countries[id]) == null ? void 0 : _b.name) || id;
        flag.alt = name + " 已通关";
        flag.title = flag.alt;
        flag.dataset.country = id;
        flags.append(flag);
      }
      row.append(flags);
    }
  }
  const animations = ((_c = list.getAnimations) == null ? void 0 : _c.call(list, { subtree: true })) || [];
  conquestEntering = animations.length > 0;
  updateConquestPagination();
  Promise.all(animations.map((a) => a.finished.catch(() => {
  }))).then(() => {
    if (render2 !== conquestRender) return;
    conquestEntering = false;
    updateConquestPagination();
  });
}
function updateConquestPagination() {
  const count = conquestPages.pages.length;
  $("conquest-page-number").replaceChildren(originalTextRenderer.element(conquestPage + 1 + " / " + count, "font_char_2_hd", "#ebe6e1", 42, "center"));
  $("conquest-page-number").setAttribute("aria-label", "第" + (conquestPage + 1) + "页，共" + count + "页");
  $("conquest-prev").disabled = conquestEntering || conquestPage === 0;
  $("conquest-next").disabled = conquestEntering || conquestPage === count - 1;
}
function turnConquestPage(offset) {
  const next = conquestPage + offset;
  if (mode !== 2 || conquestEntering || next < 0 || next >= conquestPages.pages.length) return;
  conquestPage = next;
  scenarioList();
}
let regionalSelection, regionalScript;
async function prepareRegionalSelection(definition, countries) {
  if (regionalSelection) {
    regionalSelection.detach();
    regionalSelection = null;
  }
  $("countries").classList.remove("regional-country-picker");
  if (!(definition == null ? void 0 : definition.openingCapitals) || !/^maps\/atlasea(?:east|south)\//.test(definition.preview)) return;
  if (!window.Ew4RegionalStrategy) {
    if (!regionalScript) regionalScript = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = new URL("regional-strategy.js", editorSource).href;
      script.onload = resolve;
      script.onerror = () => {
        script.remove();
        regionalScript = null;
        reject(Error("战略地图组件载入失败"));
      };
      document.head.append(script);
    });
    await regionalScript;
  }
  if (!$("regional-strategy-style")) {
    const link = document.createElement("link");
    link.id = "regional-strategy-style";
    link.rel = "stylesheet";
    link.href = new URL("regional-strategy.css", editorSource).href;
    document.head.append(link);
  }
  const rows = Array.from($("country-list").children).map((row, i) => {
    const country = countries[i], style = Ew4MapViews.regionalCampStyle(baseConquest(chosenScenario), "ew4.camp." + country.camp);
    row.title = style ? country.name + " · " + style.label : country.name;
    return { country, row };
  });
  const picker = new Ew4RegionalStrategy($("strategic-map"), definition, manifest.maps[definition.preview.split("/")[1]], rows, libraries.get("strategicmap"), menuArt, baseConquest(chosenScenario));
  await picker.prepare();
  regionalSelection = picker;
  picker.attach();
  $("countries").classList.add("regional-country-picker");
}
async function chooseScenario(scenario) {
  if (busy) return;
  if (atlasRegion(scenario.id)) return start(scenario.id, "gbr");
  if (scenario.mode !== 2) return start(scenario.id, null);
  busy = true;
  try {
    const countries = await rpc("countries", { scenario: scenario.id });
    countryChoices = countries;
    await loadLibrary("strategicmap");
    chosenScenario = scenario.id;
    chosenCountry = void 0;
    $("confirm-country").disabled = true;
    $("country-list").replaceChildren();
    $("country-list").scrollTop = 0;
    for (const country of countries) {
      const row = button("", () => {
        chosenCountry = country.id;
        for (const entry of $("country-list").children) entry.setAttribute("aria-pressed", String(entry === row));
        $("confirm-country").disabled = false;
        drawStrategicMap();
      }, $("country-list"));
      row.className = "country-entry";
      row.setAttribute("aria-label", country.name);
      row.setAttribute("aria-pressed", "false");
      const flag = countryImage(country.id, 51, 30, country);
      flag.className = "country-flag";
      row.append(flag, labelImage("country_" + country.id, country.name));
    }
    try {
      await prepareRegionalSelection(manifest.strategic[baseConquest(scenario.id)], countries);
    } catch (error) {
      notice(error.message);
    }
    await menus.transitionPage(() => {
      var _a2;
      menus.camera = null;
      $("countries").hidden = false;
      (_a2 = $("country-list").firstElementChild) == null ? void 0 : _a2.click();
      menus.slideInSidebar($("country-list"));
    });
  } finally {
    busy = false;
  }
  preloadBattleResources();
}
async function loadLibrary(name) {
  if (libraries.has(name)) {
    const data = libraries.get(name);
    sceneResources.claim(name, data, data.texturePath);
    return data;
  }
  if (libraryLoads.has(name)) return libraryLoads.get(name);
  const task = loadLibraryCore(name, sceneResources.ticket());
  libraryLoads.set(name, task);
  try {
    return await task;
  } finally {
    if (libraryLoads.get(name) === task) libraryLoads.delete(name);
  }
}
async function loadLibraryCore(name, ticket) {
  const response = await fetch("/content/animations/" + name + ".json");
  if (!response.ok) throw Error("图集载入失败：" + name + " (" + response.status + ")");
  const data = await response.json();
  data.byName = new Map(data.items.map((item) => [item.name, item]));
  data.sprites = new Map(data.atlas.sprites.map((sprite2) => [sprite2.name, sprite2]));
  data.texturePath = "images/" + data.atlas.textures[0].name.replace(/\.(?:pkm|pvr)$/i, ".png");
  data.texture = await loadImage(data.texturePath);
  if (sceneResources.current(ticket)) {
    images.set(data.texturePath, data.texture);
    libraries.set(name, data);
    sceneResources.claim(name, data, data.texturePath);
  } else sceneResources.discard(data, data.texturePath);
  return data;
}
function visualProfile(unit, world = state) {
  return unit && ((effects == null ? void 0 : effects.profile(unit.profile, world == null ? void 0 : world.factions.find((f) => f.id === unit.owner))) || manifest.profiles[unit.profile]);
}
function battleLibraries(next, center) {
  var _a2, _b, _c, _d, _e, _f, _g, _h;
  const width = canvas.clientWidth || innerWidth, height = canvas.clientHeight || innerHeight;
  let camera = view;
  if (center) {
    const cell = (_d = (_c = (_a2 = next.theater) == null ? void 0 : _a2.focus) != null ? _c : (_b = next.units.find((u) => u.owner === next.playerFaction)) == null ? void 0 : _b.cell) != null ? _d : next.cells.findIndex((c) => c.owner === next.playerFaction);
    camera = { ...Ew4Battlefield.point(Math.max(0, cell), next.width), zoom: Math.min(innerWidth / 568, innerHeight / 320) };
  }
  camera = Ew4Camera.constrain(camera, { w: width, h: height }, Ew4Battlefield.cameraBounds(next, manifest.maps[next.map]));
  const involved = /* @__PURE__ */ new Set([
    (_e = next.combat) == null ? void 0 : _e.attacker,
    (_f = next.combat) == null ? void 0 : _f.defender,
    (_g = next.combat) == null ? void 0 : _g.splashTarget,
    selected == null ? void 0 : selected.id,
    ...next.recruited || [],
    ...(next.movements || []).map((m) => m.unit),
    ...(((_h = next.combat) == null ? void 0 : _h.movements) || []).map((m) => m.unit)
  ]);
  const nearby = (unit) => {
    const p = Ew4Battlefield.point(unit.cell, next.width);
    return involved.has(unit.id) || Math.abs(p.x - camera.x) <= width / camera.zoom / 2 + 512 && Math.abs(p.y - camera.y) <= height / camera.zoom / 2 + 512;
  };
  return [...new Set([...next.units, ...(state == null ? void 0 : state.units) || []].filter(nearby).flatMap((u) => {
    const p = visualProfile(u, next);
    return p ? (effects == null ? void 0 : effects.profileLibraries(p)) || [p.library] : [];
  }).filter(Boolean))];
}
const playerOrders = /* @__PURE__ */ (() => {
  const active = /* @__PURE__ */ new Set(), supported = /* @__PURE__ */ new Set(["move", "attack", "train", "upgrade", "installation", "building", "recruit"]);
  const limits = { orders: 3, battles: 2 };
  const battles = () => [...active].filter((job) => job.combat && !job.settled).length;
  const reloads = /* @__PURE__ */ new WeakSet(), waiting = /* @__PURE__ */ new Set();
  let cached;
  function release() {
    cached = null;
    for (const wake of waiting) wake();
    waiting.clear();
    requestRender();
  }
  function view2(current) {
    if (!active.size || !current) return current;
    if ((cached == null ? void 0 : cached.source) === current && cached.units === current.units) return cached.display;
    const actors = /* @__PURE__ */ new Map();
    for (const j of active) if (j.combat)
      for (const u of j.actors) actors.set(u.id, u);
    if (!actors.size) return current;
    const units = current.units.map((u) => {
      const original = actors.get(u.id);
      actors.delete(u.id);
      return original || u;
    });
    units.push(...actors.values());
    const display = { ...current, units };
    cached = { source: current, units: current.units, display };
    return display;
  }
  function locked(id, cell) {
    for (const j of active) if (j.ids.has(id) || j.cells.has(cell)) return true;
    return false;
  }
  function blocked(op, extra) {
    var _a2;
    if (!active.size || !supported.has(op)) return false;
    const id = (_a2 = extra.unit) != null ? _a2 : selected == null ? void 0 : selected.id;
    return locked(id, extra.cell) || locked(extra.target, null);
  }
  function plan(before, next, order, entries) {
    var _a2, _b, _c;
    if (!order || !supported.has(order.op) || !before || !Glory3D.active() || !Glory3D.scene || aiRunning || skipAi || sessionTransition || (conquestEditor == null ? void 0 : conquestEditor.active) || tutorial || (entries == null ? void 0 : entries.length) || next.phase !== "Active" || next.activeFaction !== next.playerFaction || next.activeFaction !== before.activeFaction || next.round !== before.round || next.dialogue || next.story || next.scenarioPopup || next.orderReaction || next.revision <= before.revision || next.suppliedUnit || battleDialogues.length) return;
    const combat = next.combat, moves = next.movements || [], recruited = next.recruited || [];
    if (combat) {
      if (order.op !== "attack" || moves.length || ((_a2 = combat.movements) == null ? void 0 : _a2.length) || ((_b = next.notices) == null ? void 0 : _b.some((n) => {
        var _a3, _b2, _c2, _d;
        return n.kind === "battle.kill_dialogue" || n.kind === "battle.kill_context" && ((_d = (_c2 = (_b2 = catalog.commanderDialogues) == null ? void 0 : _b2[(_a3 = before.units.find((u) => u.id === n.subject)) == null ? void 0 : _a3.commanderDefinitionId]) == null ? void 0 : _c2.killRules) == null ? void 0 : _d.length);
      }))) return;
    } else if (order.op === "attack") return;
    if (order.op === "move" && (!moves.length || moves.some((m) => m.instant || m.path.length < 2))) return;
    if (moves.length && order.op !== "move") return;
    const ids = /* @__PURE__ */ new Set(), cells = /* @__PURE__ */ new Set(), gone = /* @__PURE__ */ new Set(), actors = [];
    if (order.unit != null) ids.add(order.unit);
    if (order.cell != null) cells.add(order.cell);
    if (combat) {
      for (const id of [combat.attacker, combat.defender, combat.splashTarget]) if (id != null) ids.add(id);
    }
    for (const move of moves) {
      ids.add(move.unit);
      for (const i of move.path) cells.add(i);
    }
    for (const id of recruited) ids.add(id);
    for (const n of next.notices || []) {
      if (n.kind === "unit.trained" || n.kind === "installation.built" || n.kind === "building.constructed") ids.add(n.subject);
      if (n.kind === "building.upgraded") cells.add(Number(n.subject));
    }
    const alive = new Set(next.units.map((u) => u.id));
    for (const u of before.units) {
      if (ids.has(u.id)) {
        cells.add(u.cell);
        if (combat) actors.push(u);
      }
      if (!alive.has(u.id)) {
        if (combat && ids.has(u.id)) gone.add(u.id);
        else if ((_c = next.notices) == null ? void 0 : _c.some((n) => n.kind === "unit.destroyed" && n.subject === u.id)) return;
      }
    }
    for (const u of next.units) if (ids.has(u.id)) cells.add(u.cell);
    if (combat && (!actors.some((u) => u.id === combat.attacker) || !actors.some((u) => u.id === combat.defender))) return;
    if (!ids.size && !cells.size) return;
    const timers = /* @__PURE__ */ new Set();
    const j = {
      ids,
      cells,
      gone,
      actors,
      combat,
      moves,
      recruited,
      sleep(ms) {
        if (j.cancelled) return Promise.resolve();
        return new Promise((resolve) => {
          const finish = () => {
            clearTimeout(timer);
            timers.delete(finish);
            resolve();
          };
          const timer = setTimeout(finish, Math.max(0, ms));
          timers.add(finish);
        });
      },
      cancel() {
        j.cancelled = true;
        for (const finish of timers) finish();
      }
    };
    return j;
  }
  function intersects(a, b) {
    for (const id of a.ids) if (b.ids.has(id)) return true;
    for (const i of a.cells) if (b.cells.has(i)) return true;
    return false;
  }
  async function wait(job) {
    while (active.size && (!job || active.size >= limits.orders || job.combat && battles() >= limits.battles || [...active].some((other) => intersects(other, job))))
      await new Promise((wake) => waiting.add(wake));
  }
  async function fight(j, before, measurement) {
    var _a2;
    try {
      await playCombat(j.combat, j.gone, measurement, j, before);
    } finally {
      if (!j.cancelled) (_a2 = Glory3D.scene) == null ? void 0 : _a2.garrison.finish(j.combat);
    }
    if (j.cancelled) return;
    for (const u of j.actors) {
      const clip = combatMotions.get(u.id);
      if (clip) reloads.add(clip);
    }
    if (!j.gone.size) return;
    for (const id of j.gone) {
      const c = j.combat, source = id === c.attacker ? c.defender : c.attacker;
      beginDeath(id, j.actors.find((u) => u.id === source), void 0, before);
    }
    j.settled = true;
    j.ids = j.gone;
    function retainCasualties() {
      j.actors = j.actors.filter((u) => j.gone.has(u.id));
      j.cells = new Set(j.actors.map((u) => u.cell));
      release();
    }
    retainCasualties();
    await Promise.all(j.actors.map(async (u) => {
      const d = deaths.get(u.id), left = d.started + d.duration - performance.now();
      if (left > 0) await j.sleep(left);
      if (j.cancelled) return;
      if (deaths.get(u.id) === d) deaths.delete(u.id);
      j.gone.delete(u.id);
      if (j.gone.size) retainCasualties();
    }));
  }
  async function until(j, pending, bound) {
    const deadline = performance.now() + bound;
    while (!j.cancelled && !document.hidden && appVisible && performance.now() < deadline && pending()) {
      requestRender();
      await j.sleep(32);
    }
  }
  async function animate(j, before, next, measurement, construction) {
    if (j.combat) return fight(j, before, measurement);
    const board = Glory3D.scene;
    let travel = 0;
    const paths = j.moves.map((m) => motions.get(m.unit)).filter(Boolean);
    const arrival = j.recruited.some((id) => arrivals.has(id)) ? Ew4Battlefield.recruitDuration(Ew4Battlefield.recruitSpeed(settings.speed, false)) : 0;
    for (const m of paths) travel = Math.max(travel, (m.path.length - 1) * m.stepMs);
    const duration = Math.max(travel, arrival, construction);
    if (duration > 0) await j.sleep(duration);
    if (j.cancelled) return;
    if (paths.length) await until(j, () => paths.some((m) => m.pending || m.frameTime == null || m.frameTime - m.started < (m.path.length - 1) * m.stepMs), travel + 1700);
    if (!board || j.cancelled) return;
    await until(j, () => {
      for (const id of j.ids) if (board.training.has(id)) return true;
      for (const cell of j.cells) if (board.upgrades.has(cell)) return true;
      return false;
    }, 9700);
  }
  function start2(j, before, next, measurement, construction, keepUnit, keepCell, move) {
    const stamp = selectionRequest;
    active.add(j);
    cached = null;
    for (const id of j.ids) if (reloads.has(combatMotions.get(id))) combatMotions.delete(id);
    animate(j, before, next, measurement, construction).catch((error) => {
      console.error("3D animation", error);
    }).finally(() => {
      var _a2;
      if (j.cancelled) return;
      for (const m of j.moves) motions.delete(m.unit);
      for (const id of j.recruited) arrivals.delete(id);
      for (const id of j.gone) deaths.delete(id);
      active.delete(j);
      if (move == null ? void 0 : move.measurement) movementDiagnostics.mark(move.measurement, "arrived");
      release();
      if (busy || sessionTransition || state !== next || stamp !== selectionRequest || pendingSelection || selection || !$("pause").hidden || !$("detail-modal").hidden || $("play").hidden) return;
      const unit = keepUnit && next.units.find((u) => u.id === keepUnit);
      const cell = (_a2 = unit == null ? void 0 : unit.cell) != null ? _a2 : keepUnit ? null : keepCell;
      if (cell != null && !locked(unit == null ? void 0 : unit.id, cell)) selectCell(cell, true, false, unit == null ? void 0 : unit.id).catch(() => {
      });
    });
    requestRender();
  }
  function skip() {
    let pending = active.size > 0;
    for (const [id, clip] of combatMotions) if (reloads.has(clip)) {
      combatMotions.delete(id);
      pending = true;
    }
    if (!pending) return;
    for (const j of active) {
      j.cancel();
      for (const id of j.ids) {
        motions.delete(id);
        combatMotions.delete(id);
        deaths.delete(id);
        arrivals.delete(id);
      }
    }
    active.clear();
    const board = Glory3D.scene;
    board == null ? void 0 : board.clearPresentation();
    board == null ? void 0 : board.upgrades.clear();
    board == null ? void 0 : board.fieldDrill.clear();
    effects == null ? void 0 : effects.clear();
    damageNumbers == null ? void 0 : damageNumbers.clear();
    release();
  }
  return { view: view2, locked, blocked, plan, wait, start: start2, skip, get size() {
    return active.size;
  }, get battles() {
    return battles();
  } };
})();
async function installState(next, center = false, move = null, measurement = null, parallelMarch = false, order = null, outside = false) {
  var _a2, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z;
  if (center) storyPlayer.reset();
  if (center) diplomacyUi.reset();
  skillTargeting.close();
  closeSingleAction();
  const resetPause = center;
  if (resetPause) mapViews.reset();
  const previous = state;
  const nextUnitIds = new Set(next.units.map((u) => u.id));
  center = center || !!(state && (state.map !== next.map || state.scenario !== next.scenario || state.width !== next.width || state.height !== next.height || state.playerFaction !== next.playerFaction));
  if (center) {
    Glory3D.release();
    effects == null ? void 0 : effects.clear();
    damageNumbers == null ? void 0 : damageNumbers.clear();
    facings.clear();
    deaths.clear();
    combatMotions.clear();
    battlefield.releaseScene();
    sceneResources.begin();
    libraryLoads.clear();
    (_a2 = ctx == null ? void 0 : ctx.resetScene) == null ? void 0 : _a2.call(ctx);
    battlefield.resetMotions();
    battleDialogues.length = 0;
    unitNavigation.reset();
  }
  const keepUnit = center ? null : selected == null ? void 0 : selected.id, keepCell = center ? null : selection == null ? void 0 : selection.cell;
  if (!center && order && (move || ((_b = next.movements) == null ? void 0 : _b.length) || ((_d = (_c = next.combat) == null ? void 0 : _c.movements) == null ? void 0 : _d.length))) {
    selectionRequest++;
    pendingSelection = selection = selected = void 0;
    $("selection").hidden = true;
    resetSelectionActions();
    refreshSelectionControls();
    requestRender();
  }
  if (next.dialogue && !next.story && !next.scenarioPopup) prepareDialogue(next);
  const simpleMove = move && !center && next.phase === "Active" && next.activeFaction === state.activeFaction && !next.combat && !next.dialogue && !next.story && !next.scenarioPopup && !next.orderReaction && !next.suppliedUnit && !((_e = next.recruited) == null ? void 0 : _e.length) && ((_f = next.movements) == null ? void 0 : _f.length) === 1 && next.movements[0].unit === move.unit && !next.movements[0].instant && next.movements[0].path.length > 1 && ((_g = next.notices) == null ? void 0 : _g.every((notice2) => notice2.kind === "unit.moved" || notice2.kind === "cell.owner_changed"));
  if (simpleMove) {
    const profile = visualProfile(next.units.find((u) => u.id === move.unit), next);
    const missing = (profile ? (effects == null ? void 0 : effects.profileLibraries(profile)) || [profile.library] : []).filter((name) => name && !libraries.has(name));
    if (missing.length) await Promise.all(missing.map(loadLibrary));
  } else if (!outside) {
    const used = battleLibraries(next, center);
    await performanceLog.stage("libraries", () => Promise.all([...used, "choose", "maptext", "anim_fire", "anim_upgrade", "anim_smoke"].map(loadLibrary)));
  }
  if (center) await performanceLog.stage("map-fonts", () => prepareMapFonts(next));
  if (measurement) movementDiagnostics.mark(measurement, "presentationAssetsReady");
  if (center || fastSkipping()) (_h = Glory3D.scene) == null ? void 0 : _h.fieldDrill.clear();
  if (!center) focusAiAction(next);
  const streetEntries = !center && !parallelMarch && !fastSkipping() && Glory3D.active() && Glory3D.scene && GloryCityEntry.find(previous, next);
  let job = !center && playerOrders.plan(previous, next, order, streetEntries);
  if (playerOrders.size) {
    await playerOrders.wait(job);
    if (!Glory3D.active() || !Glory3D.scene) job = null;
  }
  const presentedEntry = !!(streetEntries == null ? void 0 : streetEntries.length) && await GloryCityEntry.play(previous, next, streetEntries);
  if (!outside && !job && !center && next.combat && !(aiRunning && skipAi)) {
    selection = void 0;
    $("selection").hidden = true;
    const moves = ((_i = next.combat.movements) == null ? void 0 : _i.length) ? next.combat.movements : next.movements || [];
    if (moves.length) {
      state = { ...state, units: state.units.map((u) => {
        const move2 = moves.find((m) => m.unit === u.id);
        return move2 ? { ...u, cell: move2.path.at(-1) } : u;
      }) };
      if (!presentedEntry) await playMovements(moves);
      playOccupationSound(next, moves);
    }
    try {
      await playCombat(next.combat, new Set(state.units.filter((u) => !nextUnitIds.has(u.id)).map((u) => u.id)), measurement);
    } finally {
      (_j = Glory3D.scene) == null ? void 0 : _j.garrison.finish(next.combat);
    }
  }
  if (!outside && !job && !center && !(aiRunning && skipAi)) {
    const destroyed = (next.notices || []).filter((n) => n.kind === "unit.destroyed").map((n) => n.subject);
    const destroyedIds = new Set(destroyed);
    const victims = state.units.filter((u) => !nextUnitIds.has(u.id) && (next.combat || destroyedIds.has(u.id)));
    if (victims.length) {
      for (const unit of victims) {
        const c = next.combat;
        const src = unit.id === (c == null ? void 0 : c.attacker) ? c.defender : unit.id === (c == null ? void 0 : c.defender) || unit.id === (c == null ? void 0 : c.splashTarget) ? c.attacker : null;
        beginDeath(unit.id, src && state.units.find((u) => u.id === src));
      }
      await presentationDelay(Math.max(0, ...victims.map((u) => {
        const d = deaths.get(u.id);
        return d.started + d.duration - performance.now();
      })));
    }
  }
  if (!job) deaths.clear();
  if (!center && !(aiRunning && skipAi) && state && next.revision > state.revision) {
    const units = [...next.units, ...state.units], handled = /* @__PURE__ */ new Set();
    for (const notice2 of next.notices || []) {
      if (notice2.kind === "battle.medal_dropped") {
        const unit = units.find((u) => u.id === notice2.target);
        if (unit) {
          const p = point(unit.cell);
          effects == null ? void 0 : effects.timeline("getmedal", p.x, p.y, { speed: Math.sqrt(settings.speed) });
          effects == null ? void 0 : effects.sound("sfx_lvup.wav");
        }
        continue;
      }
      if (notice2.kind === "battle.kill_context") {
        const source = units.find((u) => u.id === notice2.subject), victim = state.units.find((u) => u.id === notice2.target);
        const speaker2 = source && !next.units.some((u) => u.id === source.id) ? { ...source, health: 0 } : source;
        if (!(speaker2 == null ? void 0 : speaker2.commanderImage) || !victim) continue;
        const rule = (_m = (_l = (_k = catalog.commanderDialogues) == null ? void 0 : _k[speaker2.commanderDefinitionId]) == null ? void 0 : _l.killRules) == null ? void 0 : _m.find((rule2) => killDialogueMatches(rule2, next, speaker2, victim) && rule2.chance > 0 && (rule2.chance === 100 || Math.random() * 100 < rule2.chance));
        if (rule) {
          queueBattleDialogue(speaker2, rule.lines[rule.selection === "first" ? 0 : Math.floor(Math.random() * rule.lines.length)]);
          handled.add(notice2.target);
        }
        continue;
      }
      if (notice2.kind !== "battle.kill_dialogue" || handled.has(notice2.target)) continue;
      const speaker = units.find((u) => u.commanderId === notice2.subject && u.commanderImage);
      if (!speaker) continue;
      const dedicated = (_o = (_n = catalog.commanderDialogues) == null ? void 0 : _n[speaker.commanderDefinitionId]) == null ? void 0 : _o.kill;
      const choices = (dedicated == null ? void 0 : dedicated.length) ? dedicated : Object.entries(manifest.strings).filter(([key, text]) => /^desc_destroy enemy [1-6]$/.test(key) && text).map(([, text]) => text);
      if (!choices.length) continue;
      queueBattleDialogue(speaker, choices[Math.floor(Math.random() * choices.length)]);
    }
  }
  if (center || fastSkipping() || !Glory3D.active()) {
    (_p = Glory3D.scene) == null ? void 0 : _p.clearPresentation();
    (_q = Glory3D.scene) == null ? void 0 : _q.upgrades.clear();
  } else if (Glory3D.scene) {
    const board = Glory3D.scene, speed = Math.sqrt(settings.speed);
    board.upgrades.queue(previous, next, speed, aiRunning);
    board.fortWork.queue(previous, next, speed, aiRunning);
    board.wildfire.queue(previous, next, speed);
  }
  battlefield.observeMorale(previous, next, { animate: !center && !skipAi, speed: settings.speed });
  state = next;
  selected = void 0;
  selection = void 0;
  pendingSelection = null;
  selectionRequest++;
  resetSelectionActions();
  $("selection").hidden = true;
  if (!center) diplomacyUi.showCapitalNotices(next);
  turnUi.observe(next, center);
  if (resetPause) {
    pauseObjectives.reset();
    aiControl.reset();
    autoBattle.reset();
  } else if (!$("pause").hidden) pauseObjectives.sync();
  music == null ? void 0 : music.sync(next, center);
  if (!simpleMove && !center && !skipAi && previous && next.revision > previous.revision) playAttachedEffects(previous, next);
  presentBattleDialogue();
  if (center || !mapBounds) mapBounds = Ew4Battlefield.cameraBounds(state, manifest.maps[state.map]);
  $("menu").hidden = true;
  $("play").hidden = false;
  if (resetPause) $("pause").hidden = true;
  if (center) centerPlayer();
  else clampView();
  if (center) {
    const map = manifest.maps[state.map];
    const files = [...map.tiles.map((t) => t.file), "images/map_pt@2x.png", (_r = manifest.mapDrawing) == null ? void 0 : _r.borderTexture, "images/tiles.png", "images/tiles_hd.png", "images/buildings.png", "images/buildings_hd.png"].filter(Boolean);
    if (Glory3D.isGlory()) await Glory3D.colours(state);
    await performanceLog.stage("images", () => Promise.all(files.map(loadImage)));
    await performanceLog.stage("templates", () => battlefield.prewarm(state, map));
  }
  if (!simpleMove) refreshHud();
  if (!job) {
    if (!parallelMarch) motions.clear();
    arrivals.clear();
  }
  const navigationSource = next.navigationPending ? state : null;
  const now = performance.now(), stepMs = movementStepMs(((_t = (_s = next.combat) == null ? void 0 : _s.movements) == null ? void 0 : _t.length) ? next.combat.movements : next.movements), recruitSpeed = Ew4Battlefield.recruitSpeed(settings.speed, aiRunning);
  if (!outside && !center && !fastSkipping()) {
    const moves = skipAi && ((_v = (_u = next.combat) == null ? void 0 : _u.movements) == null ? void 0 : _v.length) ? next.combat.movements : next.movements || [];
    if (!presentedEntry && (!next.combat || skipAi)) {
      for (const move2 of moves) if (!move2.instant && move2.path.length > 1) {
        combatMotions.delete(move2.unit);
        motions.set(move2.unit, { path: move2.path, started: now, stepMs, pending: true });
        const a = point(move2.path.at(-2)), b = point(move2.path.at(-1));
        facings.set(move2.unit, b.x < a.x ? -1 : 1);
        if (!skipAi) playMovementSound(move2);
      }
    }
    if ((move == null ? void 0 : move.measurement) && motions.has(move.unit)) {
      const record = move.measurement;
      record.steps = motions.get(move.unit).path.length - 1;
      record.occupation = !!((_w = next.notices) == null ? void 0 : _w.some((notice2) => notice2.kind === "cell.owner_changed"));
      movementDiagnostics.mark(record, "motionQueued");
    }
    if (!skipAi) for (const id of next.recruited || []) {
      const unit = state.units.find((u) => u.id === id);
      if (!unit || unit.category === "fort" || !((_x = next.notices) == null ? void 0 : _x.some((n) => n.kind === "unit.recruited" && n.subject === id))) continue;
      arrivals.set(id, now);
      const p = point(unit.cell);
      effects == null ? void 0 : effects.sound("sfx_draft.wav");
      effects == null ? void 0 : effects.effect("effect_recruit.xml", p.x, p.y, { speed: recruitSpeed });
    }
    const duration = Math.max(...[...motions.values()].map((m) => (m.path.length - 1) * stepMs), arrivals.size ? Ew4Battlefield.recruitDuration(recruitSpeed) : 0);
    updateAiCamera(now);
    if (duration && !parallelMarch && !job) {
      const settled = presentationDelay(duration);
      const unit = keepUnit && state.units.find((u) => u.id === keepUnit);
      const restoring = unit && moves.some((move2) => move2.unit === keepUnit) && state.activeFaction === state.playerFaction && !state.dialogue && !state.story;
      await Promise.all([settled, restoring ? selectCell(unit.cell, true, false, unit.id, settled).catch(() => {
      }) : null]);
    }
    if (!next.combat && !skipAi) playOccupationSound(next, moves);
  }
  if (!job) {
    if (!parallelMarch) motions.clear();
    arrivals.clear();
  }
  if (!center && !fastSkipping() && Glory3D.active()) {
    const construction = ((_y = Glory3D.scene) == null ? void 0 : _y.fieldDrill.construct(previous, next, Math.sqrt(settings.speed))) || 0;
    if (job) {
      playerOrders.start(job, previous, next, measurement, construction, keepUnit, keepCell, move);
      if (navigationSource) scheduleMovementNavigation(navigationSource);
      return;
    }
    if (construction) {
      requestRender();
      await presentationDelay(construction);
    }
  }
  if (move == null ? void 0 : move.measurement) movementDiagnostics.mark(move.measurement, "arrived");
  requestRender();
  if (!center && !selection && state.activeFaction === state.playerFaction && !state.dialogue) {
    const unit = state.units.find((u) => u.id === keepUnit);
    const cell = (_z = unit == null ? void 0 : unit.cell) != null ? _z : keepUnit ? null : keepCell;
    if (cell != null) await selectCell(cell, true);
  }
  if (dialoguePresentationTask) await dialoguePresentationTask;
  if (navigationSource) scheduleMovementNavigation(navigationSource);
}
function playAttachedEffects(previous, next) {
  var _a2;
  const oldUnits = new Map(previous.units.map((u) => [u.id, u])), units = new Map(next.units.map((u) => [u.id, u])), upgraded = /* @__PURE__ */ new Set(), healed = /* @__PURE__ */ new Set(), commanders = /* @__PURE__ */ new Set(), speed = Math.sqrt(settings.speed);
  for (const notice2 of next.notices || []) {
    if (notice2.kind === "building.constructed") {
      const unit = units.get(notice2.subject), profile = unit && visualProfile(unit);
      if (profile == null ? void 0 : profile.motions.build) {
        const now = performance.now();
        battlefield.unitMotions.set(unit.id, { action: "build", started: now, playing: true, until: now + 1e3 });
      }
    }
    if (["battle.experience", "unit.trained", "unit.item_used"].includes(notice2.kind)) {
      const unit = units.get(notice2.subject), old = oldUnits.get(notice2.subject);
      if (unit && old && unit.veterancy !== old.veterancy && !upgraded.has(unit.id)) {
        upgraded.add(unit.id);
        const promote = () => {
          const p = notice2.kind === "unit.trained" && Glory3D.active() && Glory3D.scene ? Glory3D.combatPoint(unit) : point(unit.cell);
          effects == null ? void 0 : effects.effect("effect_upgrade.xml", p.x, p.y, { speed });
        };
        if (notice2.kind !== "unit.trained" || !Glory3D.active() || !((_a2 = Glory3D.scene) == null ? void 0 : _a2.training.begin(unit, speed, promote))) promote();
        if (notice2.kind === "battle.experience") effects == null ? void 0 : effects.sound("sfx_lvup.wav");
      }
    }
    if (notice2.kind === "unit.healed") healed.add(notice2.subject);
    if (notice2.kind === "commander.rank_advanced" || notice2.kind === "commander.title_advanced") {
      const key = notice2.kind + ":" + notice2.subject, unit = next.units.find((u) => u.commanderId === notice2.subject);
      if (unit && !commanders.has(key)) {
        commanders.add(key);
        const p = point(unit.cell);
        effects == null ? void 0 : effects.timeline(notice2.kind === "commander.rank_advanced" ? "upgraderank" : "upgradenobility", p.x, p.y, { speed });
      }
    }
  }
  if (next.suppliedUnit) healed.add(next.suppliedUnit);
  for (const id of healed) {
    const unit = units.get(id), old = oldUnits.get(id);
    if (unit && old && unit.health > old.health && !upgraded.has(id)) {
      const p = point(unit.cell);
      effects == null ? void 0 : effects.sound("sfx_supply.wav");
      effects == null ? void 0 : effects.effect("effect_recover.xml", p.x, p.y, { speed });
    }
  }
}
function killDialogueMatches(rule, next, speaker, victim) {
  const when = rule.when;
  return (!when.victimCommanders.length || when.victimCommanders.includes(victim.commanderDefinitionId)) && (!when.victimCategories.length || when.victimCategories.some((type) => (victim.types || [victim.category]).includes(type))) && (when.victimHasCommander == null || when.victimHasCommander === !!victim.commanderId) && (!when.scenarios.length || when.scenarios.includes(next.scenario)) && next.round >= when.minRound && next.round <= when.maxRound && speaker.health * 100 <= speaker.maxHealth * when.killerHealthPercentAtMost;
}
function queueBattleDialogue(speaker, text) {
  const name = speaker.commanderImage;
  battleDialogues.push({ text, left: true, portrait: name + ".png", name: manifest.strings[name] || manifest.strings["name_" + name] || name });
}
function presentBattleDialogue() {
  if (!state.dialogue && battleDialogues.length) {
    const talk = battleDialogues[0];
    state = { ...state, dialogue: talk.text, dialoguePresentation: talk, localBattleDialogue: true };
  }
}
function fastSkipping() {
  return aiRunning && skipAi;
}
function movementStepMs(moves) {
  if (aiRunning && skipAi) return 65;
  const step = Glory3D.active() ? Glory3D.travelTime(moves) : 255;
  return step / Math.sqrt(settings.speed);
}
"use strict";
const GloryAi = /* @__PURE__ */ (() => {
  function observed(next) {
    var _a2;
    if (!state.corps || !next.corps) return next;
    const seen = new Set(state.units.map((u) => u.id));
    for (const u of next.units) seen.add(u.id);
    let combat = next.combat;
    if (combat && ![combat.attacker, combat.defender, combat.splashTarget].some((id) => seen.has(id))) combat = null;
    const movements = (next.movements || []).filter((m) => seen.has(m.unit));
    if ((_a2 = combat == null ? void 0 : combat.movements) == null ? void 0 : _a2.length) combat = { ...combat, movements: combat.movements.filter((m) => seen.has(m.unit)) };
    return { ...next, combat, movements };
  }
  function independent(m) {
    if (m.instant || m.path.length < 2 || motions.has(m.unit) || motions.size >= 3) return false;
    if (!state.units.some((u) => u.id === m.unit && u.cell === m.path[0])) return false;
    for (const prior of motions.values()) {
      for (const cell of prior.path) {
        if (m.path.includes(cell)) return false;
        if (settings.followAi) {
          const a = point(cell);
          for (const i of m.path) {
            const b = point(i);
            if ((Math.hypot(a.x - b.x, a.y - b.y) + 52) * view.zoom > Math.min(viewport.w, viewport.h) * 0.42) return false;
          }
        }
      }
    }
    return true;
  }
  async function drain() {
    if (!motions.size) return;
    await presentationDelay(0);
    motions.clear();
    requestRender();
  }
  function outsideView(next, plain) {
    var _a2, _b, _c, _d;
    const c = next.combat;
    if (!plain && !c || settings.followAi || !Glory3D.rendered || !Glory3D.active() || fastSkipping() || state.activeFaction === state.playerFaction || !viewport.w || !viewport.h || pointers.size || next.phase !== "Active" || next.round !== state.round || next.activeFaction !== state.activeFaction || next.scenario !== state.scenario || next.map !== state.map || next.story || next.dialogue || next.scenarioPopup || next.orderReaction || battleDialogues.length || next.suppliedUnit || ((_a2 = next.recruited) == null ? void 0 : _a2.length) || ((_b = next.notices) == null ? void 0 : _b.some((n) => n.kind === "battle.kill_dialogue" || n.kind === "battle.kill_context" || n.kind === "battle.medal_dropped"))) return false;
    const moves = ((_c = c == null ? void 0 : c.movements) == null ? void 0 : _c.length) ? c.movements : next.movements || [];
    if (!moves.length && !c || moves.length && GloryCityEntry.find(state, next, moves).length) return false;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    function add(cell) {
      var _a3;
      if (!Number.isInteger(cell) || !((_a3 = state.cells[cell]) == null ? void 0 : _a3.active)) return false;
      const p = Glory3D.screen(point(cell));
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
      return true;
    }
    if (c) for (const id of [c.attacker, c.defender, c.splashTarget]) {
      if (id == null) continue;
      const u = state.units.find((v2) => v2.id === id), v = next.units.find((v2) => v2.id === id);
      if (!add(u == null ? void 0 : u.cell) || v && !add(v.cell)) return false;
    }
    for (const m of moves) if (!((_d = m.path) == null ? void 0 : _d.length) || !m.path.every(add)) return false;
    const margin = 112 * view.zoom + 60;
    return minX !== Infinity && (maxX < -margin || minX > viewport.w + margin || maxY < -margin || minY > viewport.h + margin);
  }
  async function step(snapshot) {
    var _a2, _b;
    for (const [id, m] of motions)
      if (!m.pending && m.frameTime - m.started >= (m.path.length - 1) * m.stepMs) motions.delete(id);
    const next = observed(snapshot), moves = next.movements || [];
    const plain = Glory3D.active() && !fastSkipping() && next.phase === "Active" && next.round === state.round && next.activeFaction === state.activeFaction && next.scenario === state.scenario && next.map === state.map && !next.combat && !next.story && !next.dialogue && !next.scenarioPopup && !next.orderReaction && !next.suppliedUnit && !((_a2 = next.recruited) == null ? void 0 : _a2.length) && !battleDialogues.length && ((_b = next.notices) == null ? void 0 : _b.every((n) => ["unit.moved", "ai.unit_held", "ai.strategy_goal"].includes(n.kind)));
    const quiet = plain && !moves.length;
    const parallel = plain && moves.length === 1 && !GloryCityEntry.find(state, next, moves).length && independent(moves[0]) && next.units.some((u) => u.id === moves[0].unit && u.cell === moves[0].path.at(-1));
    const continuing = (quiet || parallel) && [...motions.keys()].every((id) => next.units.some((u) => u.id === id && u.cell === motions.get(id).path.at(-1)));
    if (!continuing) await drain();
    const outside = outsideView(next, plain);
    await installState(next, false, null, null, continuing, null, outside);
    return !quiet && !outside;
  }
  return { step, drain };
})();
function clearAiPresentation() {
  var _a2, _b;
  (_a2 = Glory3D.scene) == null ? void 0 : _a2.clearPresentation();
  (_b = Glory3D.scene) == null ? void 0 : _b.fieldDrill.clear();
  motions.clear();
  arrivals.clear();
  deaths.clear();
  combatMotions.clear();
  battlefield.resetMotions();
  effects == null ? void 0 : effects.clear();
  damageNumbers == null ? void 0 : damageNumbers.clear();
  finishPresentation == null ? void 0 : finishPresentation();
}
function followingAi() {
  var _a2;
  return aiRunning && settings.followAi && !fastSkipping() && aiFocus && !((_a2 = state == null ? void 0 : state.factions.find((f) => f.id === state.activeFaction)) == null ? void 0 : _a2.human);
}
function focusAiAction(next) {
  var _a2, _b, _c, _d, _e, _f, _g, _h;
  if (!aiRunning || !settings.followAi || fastSkipping() || ((_a2 = next.factions.find((f) => f.id === next.activeFaction)) == null ? void 0 : _a2.human)) {
    aiFocus = null;
    return;
  }
  const moves = ((_c = (_b = next.combat) == null ? void 0 : _b.movements) == null ? void 0 : _c.length) ? next.combat.movements : next.movements || [];
  const move = moves.find((m) => !m.instant && m.path.length > 1), id = (move == null ? void 0 : move.unit) || ((_d = next.combat) == null ? void 0 : _d.attacker) || ((_e = next.recruited) == null ? void 0 : _e[0]) || Glory3D.active() && ((_g = (_f = next.notices) == null ? void 0 : _f.find((n) => n.kind === "installation.built")) == null ? void 0 : _g.subject);
  const unit = state.units.find((u) => u.id === id) || next.units.find((u) => u.id === id);
  if (unit) {
    aiFocus = { unit: id, cell: (_h = move == null ? void 0 : move.path[0]) != null ? _h : unit.cell };
    updateAiCamera(performance.now());
  }
}
function updateAiCamera(time) {
  var _a2;
  if (!followingAi()) return;
  const entry = GloryCityEntry.frame(state);
  if ((entry == null ? void 0 : entry.focus) && Glory3D.active() && Glory3D.scene) {
    const q = Glory3D.combatPoint(entry.focus);
    view.x = q.x;
    view.y = q.y;
    clampView();
    return;
  }
  const motion = motions.get(aiFocus.unit), unit = state.units.find((u) => u.id === aiFocus.unit);
  const p = motion ? Ew4Battlefield.pose(motion, state.width, time) : point((_a2 = unit == null ? void 0 : unit.cell) != null ? _a2 : aiFocus.cell);
  view.x = p.x;
  view.y = p.y;
  clampView();
}
function presentationDelay(duration) {
  requestRender();
  return new Promise((resolve) => {
    let timer = setTimeout(checkTime, duration);
    function checkTime() {
      const remaining = appVisible && !document.hidden ? Math.max(0, ...[...motions.values()].map((m) => m.started + (m.path.length - 1) * m.stepMs - performance.now())) : 0;
      if (remaining > 1) {
        timer = setTimeout(checkTime, remaining);
        return;
      }
      if (appVisible && !document.hidden && Glory3D.active() && Glory3D.waitForArrival()) {
        requestRender();
        timer = setTimeout(checkTime, 16);
        return;
      }
      done();
    }
    function done() {
      clearTimeout(timer);
      presentationWaiters.delete(done);
      if (!presentationWaiters.size) finishPresentation = null;
      requestRender();
      resolve();
    }
    presentationWaiters.add(done);
    finishPresentation = () => {
      for (const finish of [...presentationWaiters]) finish();
    };
  });
}
function beginDeath(id, source, profile, snapshot = state) {
  if (deaths.has(id)) return;
  const speed = Math.sqrt(settings.speed), started = performance.now();
  deaths.set(id, Glory3D.active() ? GloryLoss.begin(snapshot, id, source, profile, speed, started) : { started, duration: 500 / speed });
}
function playMovementSound(move) {
  var _a2;
  const unit = state.units.find((u) => u.id === move.unit);
  if (unit) effects == null ? void 0 : effects.moveSound(visualProfile(unit), unit.category, (_a2 = state.cells[move.path.at(-1)]) == null ? void 0 : _a2.sea);
}
function playOccupationSound(next, moves) {
  var _a2;
  for (const move of moves) if (!move.instant && move.path.length > 1) {
    const cell = move.path.at(-1), site = next.cells[cell];
    if (site.buildingKind && site.buildingKind !== "farmland" && ((_a2 = next.notices) == null ? void 0 : _a2.some((n) => n.kind === "cell.owner_changed" && Number(n.subject) === cell))) effects == null ? void 0 : effects.sound("sfx_occupy.wav");
  }
}
async function playMovements(moves) {
  const started = performance.now(), stepMs = movementStepMs(moves);
  for (const move of moves) if (!move.instant && move.path.length > 1) {
    combatMotions.delete(move.unit);
    motions.set(move.unit, { path: move.path, started, stepMs, pending: true });
    playMovementSound(move);
  }
  await presentationDelay(Math.max(0, ...moves.filter((m) => !m.instant).map((m) => (m.path.length - 1) * stepMs)));
  motions.clear();
}
async function playCombat(combat, destroyed = /* @__PURE__ */ new Set(), measurement = null, job = null, snapshot = state) {
  var _a2, _b, _c, _d;
  const delayFor = job ? job.sleep : presentationDelay;
  selection = void 0;
  $("selection").hidden = true;
  requestRender();
  const pairs = [[combat.attacker, combat.defender, combat.damage, combat.critical, combat.attackLayer]];
  const burstUnit = Glory3D.active() && Glory3D.scene && destroyed.has(combat.defender) && snapshot.units.find((u) => u.id === combat.attacker);
  const directBurst = !!burstUnit && GloryArmor.isCar(burstUnit) && !snapshot.cells[burstUnit.cell].sea;
  if (directBurst) combatMotions.delete(combat.defender);
  if (combat.counterattack && !directBurst) pairs.push([combat.defender, combat.attacker, combat.counterDamage, combat.counterCritical, combat.counterLayer]);
  if (aiRunning && skipAi) return;
  const speed = Math.sqrt(settings.speed), plans = [];
  for (const [id, targetId, damage, critical, layer] of pairs) {
    const unit = snapshot.units.find((u) => u.id === id), target = snapshot.units.find((u) => u.id === targetId);
    if (!unit || !target) continue;
    const base = visualProfile(unit), parts = effects.parts(base, snapshot.cells[unit.cell].sea);
    const part = parts.find((p) => p.partLayer === layer) || parts.find((p) => p.partLayer == null);
    if (!part) continue;
    const profile = effects.attackProfile(part, layer), lib = libraries.get(profile == null ? void 0 : profile.library);
    if (!lib) continue;
    const facing = unitPoint(target).x < unitPoint(unit).x ? -1 : 1;
    const plan = effects.attackPlan(profile, lib, unit.category, facing, speed);
    if (!plan.duration) continue;
    plans.push({ id, targetId, damage, critical, unit, target, profile, facing, ...plan });
  }
  const scene3D = Glory3D.active() && Glory3D.scene;
  if (scene3D && !fastSkipping()) {
    const attack = plans.find((p) => p.id === combat.attacker);
    const wait = scene3D.garrison.begin(snapshot, combat, performance.now(), speed, attack == null ? void 0 : attack.profile, directBurst);
    if (wait > 0) {
      requestRender();
      await delayFor(wait + 24);
    }
    if (job == null ? void 0 : job.cancelled) return;
    if (fastSkipping()) {
      scene3D.garrison.clear();
      return;
    }
    if (scene3D.garrison.pending) {
      const pick = (_a2 = pendingSelection == null ? void 0 : pendingSelection.unit) != null ? _a2 : selection && !selection.groundOnly ? selected : null;
      scene3D.sync(playerOrders.view(state), mapViews.mode, motions, facings, performance.now(), combatMotions, deaths, pick == null ? void 0 : pick.id, false, false, pick ? selectedAt : 0);
    }
  }
  if (scene3D) for (const plan of plans) {
    GloryVolley.dress(plan, scene3D.infantry.models, effects.data.timelines, speed);
    plan.origin = Glory3D.combatPoint(plan.unit);
    plan.aim = Glory3D.combatPoint(plan.target);
  }
  const guards = scene3D && !directBurst ? scene3D.fieldDrill.incoming(snapshot, combat) : [];
  const alert = scene3D && (scene3D.garrison.takingCover || plans.some((p) => scene3D.armor.models.has(p.id)));
  const windup = guards.length ? 630 : alert ? 460 : 0;
  const wheel = scene3D ? Math.max(scene3D.broadside.prepare(plans, snapshot, effects.data.timelines), scene3D.fortWork.prepare(plans)) : 0;
  const firstShot = Math.max(windup / speed, wheel / speed, ...plans.map((p) => p.firstShot));
  for (const plan of plans) plan.delay = firstShot - plan.firstShot;
  const charge = Glory3D.active() && GloryCavalry.plan(plans, combat, (_b = Glory3D.scene) == null ? void 0 : _b.cavalry, speed, snapshot, destroyed);
  if (scene3D && !charge) GlorySkirmish.schedule(plans, combat, scene3D.infantry.models, speed);
  const assault = scene3D && !charge && GloryAssault.schedule(plans, combat, scene3D.infantry.models, speed, snapshot, destroyed);
  if (assault) for (const p of plans) {
    if (p.targetId !== combat.attacker) continue;
    p.aim = assault.contact;
    if (p.fortFire) Object.assign(p.fortFire.target, { x: p.aim.x, z: p.aim.y, y: scene3D.altitude(p.aim.x, p.aim.y) + 3.5 });
  }
  if (scene3D) GloryVolley.schedule(plans, scene3D.infantry.models, effects.data.timelines);
  const impactAt = Math.max(0, ...plans.map((p) => p.delay + p.hitAt));
  if (scene3D) {
    GloryShot.prepare(plans, snapshot, speed, impactAt);
    for (const p of plans) if (((_c = p.gunfire) == null ? void 0 : _c.kind) === "canister") {
      p.gunfire.origin = (_d = p.origin) != null ? _d : unitPoint(p.unit);
      p.gunfire.canisterHit = p.damage > 0 && !destroyed.has(p.targetId);
      if (p.gunfire.canisterHit) p.gunfire.end = Math.max(p.gunfire.end || 0, impactAt + 1600 / speed);
    }
  }
  const started = performance.now();
  if (scene3D) scene3D.garrison.brace(started, speed, firstShot, impactAt, combat);
  if (guards.length) scene3D.fieldDrill.defend(guards, started, speed, impactAt, plans, charge);
  if (charge == null ? void 0 : charge.flank) {
    const flank = charge.flank;
    delayFor(flank.fire * 1e3 / speed).then(() => {
      var _a3, _b2;
      if (!fastSkipping() && ((_b2 = (_a3 = combatMotions.get(combat.attacker)) == null ? void 0 : _a3.charge) == null ? void 0 : _b2.flank) === flank)
        effects == null ? void 0 : effects.sound("sfx_fire.wav");
    });
  }
  await Promise.all(plans.map(async (plan) => {
    var _a3, _b2, _c2, _d2, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p, _q, _r, _s;
    const { id, targetId, damage, critical, unit, target, profile, facing, timeline, segments, delay } = plan;
    facings.set(id, facing);
    if (((_a3 = plan.charge) == null ? void 0 : _a3.volleyEnd) != null) {
      const hoofAt = started + (plan.charge.contact - plan.charge.lead + 0.12) * 1e3 / speed;
      const ride = plan.charge;
      delayFor(Math.max(0, hoofAt - performance.now())).then(() => {
        var _a4;
        if (!fastSkipping() && ((_a4 = combatMotions.get(id)) == null ? void 0 : _a4.charge) === ride) effects == null ? void 0 : effects.moveSound(profile, unit.category, false);
      });
    } else if (plan.charge) effects == null ? void 0 : effects.moveSound(profile, unit.category, false);
    const origin = (_b2 = plan.origin) != null ? _b2 : unitPoint(unit), p = { x: origin.x + (profile.partX || 0), y: origin.y + (profile.partY || 0) }, q = (_c2 = plan.aim) != null ? _c2 : unitPoint(target);
    const throwing = !!plan.mountedThrow || !!((_d2 = plan.assault) == null ? void 0 : _d2.bombs);
    const burst = plan.mountedThrow ? plan.charge.burst : (_e = plan.assault) == null ? void 0 : _e.burst;
    const blast = (_g = (_f = plan.assault) == null ? void 0 : _f.blastPoint) != null ? _g : q;
    if (burst) effects == null ? void 0 : effects.timeline("strike1", blast.x, blast.y, { speed, scale: plan.mountedThrow ? 0.72 : 0.68, started: started + burst * 1e3 / speed });
    const shoot = plan.guardCover || (plan.assault ? plan.assault.cover.length > 0 : !throwing && !(((_h = plan.charge) == null ? void 0 : _h.guard) && !plan.charge.shooters));
    if (shoot) effects == null ? void 0 : effects.timeline(timeline, p.x + facing * profile.x, p.y + profile.y, { speed, scale: profile.scale, started: started + delay, audioOnly: !!(plan.fortFire || plan.gunfire), single: (_i = plan.volley) == null ? void 0 : _i.axial, shots: plan.guardCover ? [plan.guardCover.at] : (_l = (_k = (_j = plan.assault) != null ? _j : plan.skirmish) != null ? _k : plan.militia) == null ? void 0 : _l.shots, shooters: plan.guardCover ? 1 : ((_m = plan.assault) == null ? void 0 : _m.cover.length) || ((_n = plan.charge) == null ? void 0 : _n.shooters) || void 0, muzzles: Glory3D.salvo(id, q, plan.charge, plan.assault, plan.guardCover) });
    combatMotions.set(id, { started, delay, speed, segments, profile, part: profile.part, aim: q, timeline, throwing, directBurst, impact: impactAt, shot: delay + plan.firstShot, assault: plan.assault, militia: plan.militia, guardCover: plan.guardCover, skirmish: plan.skirmish, volley: plan.volley, fortFire: plan.fortFire, gunfire: plan.gunfire, charge: plan.charge, braced: !!plan.halt || !!charge && !plan.charge });
    if (scene3D && !plan.gunfire) scene3D.garrisonImpact.shot(snapshot, unit, target, combatMotions.get(id));
    if (measurement && id === combat.attacker) {
      measurement.windupMs = plan.firstShot + delay;
      measurement.impactDelayMs = impactAt;
      measurement.counterattack = !!combat.counterattack && !directBurst;
      Object.defineProperty(measurement, "shotTime", { value: started + delay + plan.firstShot });
      movementDiagnostics.mark(measurement, "attackQueued");
    }
    if (profile.aircraftFire === "gun") effects == null ? void 0 : effects.effect("effect_gunfire.xml", origin.x + facing * 28, origin.y - 20, { speed, scale: 0.5, started: started + delay + 100 / speed });
    await delayFor(Math.max(0, started + impactAt - performance.now()));
    if (!(job == null ? void 0 : job.cancelled) && !(aiRunning && skipAi)) {
      const contact = charge && (charge.raid ? targetId === charge.raidId : targetId === combat.attacker || charge.duel) && Glory3D.active() ? (_p = (_o = Glory3D.scene) == null ? void 0 : _o.cavalry.models.get(targetId)) == null ? void 0 : _p.position : null;
      const hit = contact ? { x: contact.x, y: contact.z } : q;
      const impactProfile = plan.assault && !plan.assault.volleyOnly || ((_q = plan.charge) == null ? void 0 : _q.guard) ? { ...profile, stats: { ...profile.stats, weapon: "cold" } } : profile;
      damageNumbers == null ? void 0 : damageNumbers.add(damage, critical, hit.x, hit.y, speed);
      if (measurement && id === combat.attacker) movementDiagnostics.mark(measurement, "damageQueued");
      if (destroyed.has(targetId)) beginDeath(targetId, unit, impactProfile, snapshot);
      if (!plan.gunfire && !plan.assault && !plan.mountedThrow && !((_r = plan.charge) == null ? void 0 : _r.works) && !(charge == null ? void 0 : charge.chase) && !((_s = plan.charge) == null ? void 0 : _s.corner)) playImpact(impactProfile, target, damage, facing, speed, hit);
      if (scene3D) {
        const now = performance.now();
        if (!directBurst) scene3D.infantry.hit(target, unit, damage, now, speed);
        if (!plan.gunfire) scene3D.garrisonImpact.hit(snapshot, target, unit, damage, now, speed);
      }
      if (id === combat.attacker && combat.splashTarget) {
        const splash = snapshot.units.find((u) => u.id === combat.splashTarget);
        if (splash) {
          const hit2 = scene3D ? Glory3D.combatPoint(splash) : unitPoint(splash);
          damageNumbers == null ? void 0 : damageNumbers.add(combat.splashDamage, false, hit2.x, hit2.y, speed);
          playImpact(profile, splash, combat.splashDamage, facing, speed, hit2);
          if (destroyed.has(splash.id)) beginDeath(splash.id, unit, profile, snapshot);
        }
      }
    }
  }));
  if (assault && (!assault.lethal || assault.casualty || assault.blastCasualty) && !fastSkipping()) {
    const left = started + assault.duration - performance.now();
    if (left > 0) await delayFor(left);
  }
  const returning = plans.find((q) => {
    var _a3;
    return q.charge && !q.charge.lethal && ((_a3 = combatMotions.get(q.id)) == null ? void 0 : _a3.charge) === q.charge;
  });
  if (returning && !fastSkipping()) {
    const remaining = started + returning.charge.duration - performance.now();
    if (remaining > 0) await delayFor(remaining);
  }
}
function playImpact(profile, target, damage, facing, speed, p = unitPoint(target)) {
  if (damage <= 0) return;
  const rocket = profile.kind === "Rocket";
  effects == null ? void 0 : effects.timeline(profile.aircraftFire === "bomb" ? "strike2" : rocket ? "rocketstrike" : Ew4Effects.impact(profile.stats.weapon, target.category, damage, state.cells[target.cell].sea && !(state.unitLayers && target.layer === "air"), facing), p.x + (rocket ? 30 * facing : 0), p.y, { speed });
}
async function start(scenario, country, localPlayers) {
  var _a2;
  if (busy) return;
  cancelBattlePreload();
  busy = true;
  $("countries").querySelectorAll("button").forEach((b) => b.disabled = true);
  try {
    const scenarioMode = (_a2 = catalog.scenarios.find((s) => s.id === scenario)) == null ? void 0 : _a2.mode;
    if (localPlayers === void 0 && settings.localMultiplayer && !atlasRegion(scenario) && [1, 2].includes(scenarioMode)) {
      localPlayers = await localMultiplayerUi.choose(scenario, country);
      if (localPlayers === null) return;
    } else if (Array.isArray(localPlayers) && [1, 2].includes(scenarioMode)) {
      const available = new Set((await rpc("local-players", { scenario, country })).map((f) => f.id));
      localPlayers = localPlayers.filter((id) => available.has(id));
    }
    performanceLog.beginEntry(scenario);
    try {
      await withLoading(async () => {
        tutorial = null;
        stageIntroOpen = false;
        stageIntroPending = false;
        const next = await performanceLog.stage("backend", () => rpc("start", { scenario, country, localPlayers }));
        await installState(next, true);
        showStageIntro();
        await beginTutorial();
      });
      performanceLog.endEntry("ready");
    } catch (error) {
      performanceLog.endEntry("error");
      throw error;
    }
  } finally {
    busy = false;
    $("countries").querySelectorAll("button").forEach((b) => b.disabled = false);
    if (state) refreshHud();
  }
}
async function withLoading(action) {
  var _a2;
  const started = performance.now(), tips = Object.entries(manifest.strings).filter(([key]) => /^text_tips_\d+$/.test(key));
  const tip = ((_a2 = tips[Math.floor(Math.random() * tips.length)]) == null ? void 0 : _a2[1]) || "";
  $("loading-tip").replaceChildren(originalTextRenderer.element(tip, "font_text_2_cn_hd", "#ebe6e1", 527));
  $("loading-word").replaceChildren(originalTextRenderer.element("LOADING...", "font_char_3_hd", "#ebe6e1"));
  $("loading-screen").hidden = false;
  try {
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await action();
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, 700 - (performance.now() - started))));
    if (state && !$("play").hidden) await performanceLog.stage("firstFrame", async () => {
      suspendRendering();
      render(performance.now(), true);
    });
  } finally {
    $("loading-screen").hidden = true;
  }
}
function flagSource(faction) {
  if (faction.flag === "others" && !faction.flagImage) {
    const path = WatchFoot.flagPath(faction);
    return path ? "/content/" + path : "data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22/%3E";
  }
  return faction.flagImage ? "/content/extensions/" + faction.flagImage.slice("rewrite/".length).split("/").map(encodeURIComponent).join("/") : "/content/ui/image_flag_hd/" + faction.flag + "1.png";
}
function refreshAiProgress() {
  const active = state.factions.find((f) => f.id === state.activeFaction);
  $("ai-action").hidden = active.human || state.phase === "Finished" || !!state.dialogue;
  const flag = $("ai-flag"), source = flagSource(active);
  if (flag.getAttribute("src") !== source) flag.src = source;
  flag.alt = flag.title = active.name;
}
async function presentAiProgress() {
  if (document.hidden || !appVisible) return;
  await new Promise((resolve) => {
    const timeout = setTimeout(resolve, 100);
    const paint = () => requestAnimationFrame(() => requestAnimationFrame(() => {
      clearTimeout(timeout);
      resolve();
    }));
    const flag = $("ai-flag");
    if (flag.complete) paint();
    else flag.decode().catch(() => {
    }).then(paint);
  });
}
function updateHudText(host, value, font, color, size) {
  const text = String(value);
  if (host.ew4HudText === text && host.ew4HudRenderer === originalTextRenderer && host.ew4HudSize === size) return false;
  host.replaceChildren(originalTextRenderer.element(text, font, color, void 0, void 0, size ? { size } : void 0));
  host.ew4HudText = text;
  host.ew4HudRenderer = originalTextRenderer;
  host.ew4HudSize = size;
  return true;
}
let preparedTalk;
function prepareDialogue(next) {
  const text = next.dialogue, talk = next.dialoguePresentation, name = (talk == null ? void 0 : talk.name) || "";
  const key = JSON.stringify([text, name, talk == null ? void 0 : talk.portrait, talk == null ? void 0 : talk.left]);
  if ((preparedTalk == null ? void 0 : preparedTalk.key) === key) return preparedTalk;
  const portrait = (talk == null ? void 0 : talk.portrait) ? menus.portrait(talk.portrait) : document.createElement("img");
  portrait.id = "dialogue-portrait";
  portrait.alt = name;
  portrait.hidden = !(talk == null ? void 0 : talk.portrait);
  const ready = Promise.all([Ew4OriginalUI.prepareText(text + name), (talk == null ? void 0 : talk.portrait) ? portrait.decode().catch(() => {
    portrait.hidden = true;
  }) : null]);
  return preparedTalk = { key, text, name, portrait, ready };
}
function refreshDialogue() {
  const host = $("dialogue"), talk = state == null ? void 0 : state.dialoguePresentation;
  if (!(state == null ? void 0 : state.dialogue) || state.scenarioPopup || state.story || stageIntroOpen) {
    host.hidden = true;
    preparedTalk = null;
    dialoguePresentationKey = null;
    dialoguePresentationTask = null;
    return;
  }
  const { key, text, name, portrait, ready } = prepareDialogue(state);
  if (dialoguePresentationKey === key) return;
  dialoguePresentationKey = key;
  $("dialogue-ok").disabled = true;
  const task = ready.then(() => {
    if (dialoguePresentationTask !== task || dialoguePresentationKey !== key) return;
    $("dialogue-ok").disabled = false;
    $("dialogue-ok").classList.toggle("speaker-right", (talk == null ? void 0 : talk.left) === false);
    $("dialogue-text").replaceChildren(originalTextRenderer.element(text, "font_text_1_cn_hd", "#404040", 216));
    $("dialogue-speaker").replaceChildren(originalTextRenderer.element(name, "font_text_2_cn_hd", "#646464", 216, "center"));
    $("dialogue-portrait").replaceWith(portrait);
    $("dialogue-text").scrollTop = 0;
    host.hidden = false;
    requestRender();
  });
  dialoguePresentationTask = task;
}
function refreshResources() {
  const player = state.factions.find((f) => f.id === state.playerFaction);
  for (const { key, label, row, value } of resourceHud) {
    if (updateHudText(value, player.resources[key], "font_char_2_hd", "#ffffff")) row.setAttribute("aria-label", label + " " + player.resources[key]);
  }
  const food = resourceHud.find((r) => r.key === "food").row, enabled = !!state.foodEconomy;
  food.classList.toggle("food-economy-enabled", enabled);
  food.onclick = enabled ? openFoodEconomy : null;
  if (enabled) {
    food.setAttribute("role", "button");
    food.tabIndex = 0;
    food.title = "粮食收支";
    food.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openFoodEconomy();
      }
    };
  } else {
    food.removeAttribute("role");
    food.removeAttribute("tabindex");
    food.removeAttribute("title");
    food.onkeydown = null;
  }
}
function openFoodEconomy() {
  const info = state == null ? void 0 : state.foodEconomy;
  if (!info || busy) return;
  const host = detailWindow("粮食收支", 320, 330), table = document.createElement("table");
  table.className = "food-economy-table";
  const t = info.treasury;
  for (const [label, value] of t ? [
    ["本回合地方产量", t.produced],
    ["地方供给", -t.spent],
    ["上缴国家粮", t.levy],
    ["国家救济", -t.relief],
    ["国家粮收支（补给）", t.levy - t.relief],
    ["地方现存", t.stored],
    ["预计下回合产量", info.total]
  ] : [
    ["势力基础", info.base],
    ["城镇征粮", info.settlements],
    ["农田产出", info.farmland],
    ...info.other ? [["其他产出", info.other]] : [],
    ...info.reduction ? [["超限减产", -info.reduction]] : [],
    ["每回合收入", info.total],
    ["军队消耗", -info.consumption],
    ["净结余", info.net]
  ]) {
    const row = table.insertRow();
    row.insertCell().textContent = label;
    row.insertCell().textContent = String(value);
  }
  host.append(table);
}
function refreshHud() {
  var _a2, _b;
  aiControl.sync();
  autoBattle.sync();
  if (!$("pause").hidden || (state == null ? void 0 : state.dialogue) || (state == null ? void 0 : state.scenarioPopup)) mapViews.close();
  const active = state.factions.find((f) => f.id === state.activeFaction);
  const player = state.factions.find((f) => f.id === state.playerFaction);
  let theaterButton = $("theater-report");
  if (state.theater && !theaterButton) {
    theaterButton = button("战区军情", showTheaterBriefing, $("player-flag").parentElement.parentElement);
    theaterButton.id = "theater-report";
    theaterButton.setAttribute("aria-label", "战区军情");
    Object.assign(theaterButton.style, { position: "absolute", left: "5px", top: "50px", width: "70px", height: "25px", color: "#eee4c8", background: "#423b2d" });
  }
  if (theaterButton) theaterButton.hidden = !state.theater;
  updateHudText($("turn"), "回合  " + state.round, "font_text_2_cn_hd", "#404040", $("pause").classList.contains("pause-objectives-active") ? 20 : void 0);
  const flag = $("player-flag"), source = flagSource(player);
  if (flag.getAttribute("src") !== source) flag.src = source;
  if (flag.alt !== player.name) flag.alt = flag.title = player.name;
  refreshResources();
  const capacity = $("army-capacity"), count = (_a2 = player.unitCount) != null ? _a2 : state.units.filter((u) => u.owner === player.id).length, limit = player.unitLimit;
  const capacityStatus = limit == null ? "normal" : count > limit ? "over" : count === limit ? "full" : "normal";
  const capacityText = count + "/" + (limit != null ? limit : "--"), capacityValue = $("army-capacity-value");
  if (capacity.dataset.status !== capacityStatus) {
    capacity.dataset.status = capacityStatus;
    capacityValue.ew4HudText = null;
  }
  updateHudText(capacityValue, capacityText, "font_char_2_hd", capacityStatus === "over" ? "#ff5b50" : capacityStatus === "full" ? "#f5cf70" : "#ffffff");
  const roundValue = $("army-capacity-round");
  updateHudText(roundValue, state.round, "font_char_2_hd", "#ffffff");
  for (const value of [capacityValue, roundValue]) {
    const glyphs = value.firstElementChild;
    if (glyphs) {
      glyphs.style.transform = "";
      const width = glyphs.getBoundingClientRect().width, available = value.getBoundingClientRect().width;
      if (width > available) glyphs.style.transform = "scale(" + available / width + ")";
    }
  }
  capacity.title = capacity.ariaLabel = player.name + "部队 " + capacityText + (capacityStatus === "over" ? "，超过上限，资源产出减半，粮食消耗翻倍" : capacityStatus === "full" ? "，已达上限" : "") + "，回合 " + state.round;
  placeArmyCapacityHud();
  $("end-turn").hidden = !active.human;
  $("end-turn").disabled = busy || !!((_b = state.playerAi) == null ? void 0 : _b.endingTurn) || !active.human || state.phase !== "Active" || !!state.dialogue;
  $("undo-move").hidden = !active.human;
  refreshSelectionControls();
  $("next-unit").hidden = !active.human;
  const unitCount = $("next-unit-count");
  const remainingUnits = state.navigationPending ? Number(unitCount.dataset.count || 0) : Ew4UnitNavigation.groups(state).reduce((sum, units) => sum + units.length, 0);
  $("next-unit").disabled = busy || findingUnit || !state.navigationPending && !remainingUnits;
  unitCount.hidden = !!state.navigationPending && !busy;
  if (unitCount.dataset.count !== String(remainingUnits)) {
    unitCount.dataset.count = String(remainingUnits);
    unitCount.replaceChildren(originalTextRenderer.element(remainingUnits, "font_char_2_hd", "#ffffff", 14, "right", { size: remainingUnits < 100 ? 8 : remainingUnits < 1e3 ? 6 : 4.5, singleLine: true }));
  }
  const navigationLabel = unitCount.hidden ? "寻找可行动部队" : "寻找可行动部队（剩余 " + remainingUnits + "）";
  if ($("next-unit").title !== navigationLabel) $("next-unit").title = $("next-unit").ariaLabel = navigationLabel;
  $("skip-ai").hidden = active.human || state.phase === "Finished" || !!state.dialogue || !!state.scenarioPopup || settings.autoTurnFast;
  $("skip-ai").disabled = skipAi;
  diplomacyUi.sync();
  refreshAiProgress();
  refreshDialogue();
  refreshOrderReaction();
  if (stageIntroPending && !state.story) showStageIntro();
  storyPlayer.sync(state.story, stageIntroOpen, busy).catch((error) => notice(error.message));
  $("scenario-event").hidden = !state.scenarioPopup || stageIntroOpen;
  if (state.scenarioPopup) {
    const popup = state.scenarioPopup;
    const content = $("scenario-event-content"), choices = $("scenario-event-choices"), event = $("scenario-event");
    const sameEvent = event.dataset.event === popup.id;
    const contentScroll = sameEvent ? content.scrollTop : 0, choicesScroll = sameEvent ? choices.scrollTop : 0;
    event.dataset.event = popup.id;
    content.classList.toggle("image-only", !!popup.image && !popup.text);
    $("scenario-event-title").textContent = popup.title;
    const picture = $("scenario-event-image");
    picture.hidden = !popup.image;
    if (popup.image) {
      const source2 = "/content/extensions/" + popup.image.slice("rewrite/".length).split("/").map(encodeURIComponent).join("/");
      if (picture.getAttribute("src") !== source2) picture.src = source2;
      picture.alt = popup.imageAlt || popup.title;
    } else picture.removeAttribute("src");
    const eventText = $("scenario-event-text");
    const proseWidth = Math.max(40, eventText.clientWidth || 300);
    if (eventText.ew4Text !== popup.text || eventText.ew4Width !== proseWidth) {
      eventText.replaceChildren(originalTextRenderer.prose(popup.text, "font_text_1_cn_hd", "#404040", proseWidth));
      eventText.ew4Text = popup.text;
      eventText.ew4Width = proseWidth;
    }
    $("scenario-event-text").hidden = !popup.text;
    choices.replaceChildren();
    for (const choice of popup.choices) {
      const b = button(choice.text, () => act("event_choice", { offer: popup.id, target: choice.id }), $("scenario-event-choices"));
      b.dataset.choice = choice.id;
      b.disabled = busy || !choice.available;
    }
    content.scrollTop = contentScroll;
    choices.scrollTop = choicesScroll;
  } else delete $("scenario-event").dataset.event;
  $("status").textContent = state.phase === "Finished" ? state.outcome === "Victory" ? "胜利" : "本局结束" : "";
  victoryUi.sync(state.localMultiplayer ? null : state);
  localMultiplayerUi.sync(state);
}
function refreshSelectionControls() {
  $("undo-move").disabled = busy || !!pendingSelection || $("actions").getAttribute("aria-busy") === "true" || !selected || !(selection == null ? void 0 : selection.undo);
}
let orderReactionRevision = -1;
function refreshOrderReaction() {
  if (busy || !(state == null ? void 0 : state.orderReaction) || orderReactionRevision === state.revision) return;
  orderReactionRevision = state.revision;
  const reaction = state.orderReaction;
  const body = detailWindow("info_label", 300, 220, () => act("order_response", { mode: 1 }));
  body.append(originalTextRenderer.element(reaction.name, "font_text_2_cn_hd", "#404040"), originalTextRenderer.element(reaction.description, "font_text_2_cn_hd", "#404040", 270));
  button("保留此次机会", () => act("order_response", { mode: 0 }), body);
}
async function act(op, extra = {}, touchStarted = null) {
  var _a2, _b, _c, _d, _e, _f, _g, _h, _i;
  if (busy || !state || stageIntroOpen || turnUi.open) return;
  if (playerOrders.blocked(op, extra)) return;
  if (op === "end" || op === "undo" || op.startsWith("player_ai_")) playerOrders.skip();
  const timedTurn = op === "end";
  const turnMeasurement = timedTurn ? performanceLog.beginTurn(state, settings) : null;
  const measurement = (op === "move" || op === "attack") && touchStarted !== null ? movementDiagnostics.begin(op, touchStarted, movementTestContext()) : null;
  try {
    if (state.localBattleDialogue) {
      if (op !== "dialogue") return;
      battleDialogues.shift();
      state = { ...state, dialogue: null, dialoguePresentation: null, localBattleDialogue: false };
      presentBattleDialogue();
      refreshHud();
      requestRender();
      await runAi();
      return;
    }
    closeSingleAction();
    const storyCommand = op.startsWith("story_");
    let presentationOnly = false;
    if (pendingSelection) {
      pendingSelection = null;
      selectionRequest++;
    }
    busy = true;
    const move = op === "move" ? { unit: (_a2 = extra.unit) != null ? _a2 : selected == null ? void 0 : selected.id, measurement } : null;
    if (measurement) {
      const unit = (_b = extra.unit) != null ? _b : selected == null ? void 0 : selected.id;
      Object.defineProperty(measurement, "unit", { value: unit });
      if (op === "attack") {
        measurement.attackerCategory = (_c = state.units.find((u) => u.id === unit)) == null ? void 0 : _c.category;
        measurement.targetCategory = (_d = state.units.find((u) => u.id === extra.target)) == null ? void 0 : _d.category;
      }
    }
    if (move) {
      $("end-turn").disabled = true;
      $("next-unit").disabled = true;
      refreshSelectionControls();
      requestRender();
    } else if (storyCommand) storyPlayer.sync(state.story, stageIntroOpen, true);
    else if (op !== "dialogue") refreshHud();
    try {
      const order = { op, unit: selected == null ? void 0 : selected.id, ...extra };
      const next = await rpc("action", {
        revision: state.revision,
        ...order,
        ...op === "move" ? { deferMoveNavigation: true } : {}
      }, measurement);
      if (op === "recruit" || op === "building" || op === "installation") closeDetail();
      presentationOnly = !!next.presentationOnly;
      if (presentationOnly) {
        state = next;
        await storyPlayer.sync(state.story, stageIntroOpen, true);
      } else await installState(next, false, move, measurement, false, order);
    } finally {
      busy = false;
      if (storyCommand && presentationOnly) storyPlayer.sync(state.story, stageIntroOpen, false);
      else refreshHud();
      if (measurement) movementDiagnostics.mark(measurement, "commandFinished");
      if (move || measurement) {
        requestRender();
      }
    }
    if (presentationOnly) return;
    if (!(state == null ? void 0 : state.story) && pendingStoryTutorial) {
      const saved = pendingStoryTutorial;
      pendingStoryTutorial = null;
      await beginTutorial(saved.checkpoint);
    }
    if (op === "end" || op === "dialogue" || op === "order_response" || op === "event_choice" || op.startsWith("story_") || op === "player_ai_start" && ((_e = state == null ? void 0 : state.playerAi) == null ? void 0 : _e.autoBattle)) await runAi();
  } catch (error) {
    if (turnMeasurement) turnMeasurement.failed = true;
    if (measurement) movementDiagnostics.finish(measurement, "error");
    throw error;
  } finally {
    if (timedTurn) {
      requestRender();
      if (!document.hidden) await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const status = turnMeasurement.failed ? "error" : document.hidden || turnMeasurement.interrupted ? "interrupted" : (state == null ? void 0 : state.phase) === "Finished" ? "finished" : state && !busy && $("pause").hidden && !state.dialogue && !state.scenarioPopup && ((_f = state.factions.find((f) => f.id === state.activeFaction)) == null ? void 0 : _f.human) ? "returned" : "interrupted";
      turnMeasurement.endContext = {
        round: state == null ? void 0 : state.round,
        activeFaction: state == null ? void 0 : state.activeFaction,
        playerFaction: state == null ? void 0 : state.playerFaction,
        phase: state == null ? void 0 : state.phase,
        dialogue: !!(state == null ? void 0 : state.dialogue),
        event: (_g = state == null ? void 0 : state.scenarioPopup) == null ? void 0 : _g.id,
        story: (_h = state == null ? void 0 : state.story) == null ? void 0 : _h.id,
        storyNode: (_i = state == null ? void 0 : state.story) == null ? void 0 : _i.node,
        pause: !$("pause").hidden,
        turnSummary: turnUi.open,
        background: document.hidden,
        busy,
        aiRunning
      };
      performanceLog.endTurn(status, turnMeasurement);
    }
  }
}
function runAi() {
  if (aiTask) return aiTask;
  if (sessionTransition || aiControl.mode || autoBattle.opened || diplomacyUi.opened || turnUi.open || !$("pause").hidden) return Promise.resolve();
  if (!aiCanContinue(state)) return Promise.resolve();
  if (playerOrders.size) playerOrders.skip();
  aiTask = runAiLoop().finally(() => {
    aiTask = null;
  });
  return aiTask;
}
async function stopAi() {
  if (!aiTask) return;
  aiStopRequested = true;
  skipAi = true;
  clearAiPresentation();
  await aiTask;
}
async function runAiLoop() {
  if (aiRunning) return;
  aiStopRequested = false;
  aiRunning = true;
  skipAi = settings.autoTurnFast;
  if (skipAi) {
    clearAiPresentation();
    aiFocus = null;
  }
  let progressOnly = false;
  try {
    busy = true;
    refreshHud();
    while (aiCanContinue(state) && $("pause").hidden && !diplomacyUi.opened && !aiStopRequested) {
      if (fastSkipping()) {
        const batch = await rpc("action", { op: "ai_batch", revision: state.revision, compact: true });
        if (batch.baseRevision !== state.revision) throw Error("回合状态不同步");
        if (batch.progressOnly) {
          const handoff = batch.activeFaction !== state.activeFaction;
          state = { ...state, revision: batch.revision, activeFaction: batch.activeFaction };
          progressOnly = true;
          if (handoff) {
            refreshAiProgress();
            await presentAiProgress();
          }
          continue;
        }
        const next = batch.state;
        if (!next.cells) {
          next.cells = state.cells.slice();
          for (const update of next.cellUpdates) next.cells[update.cell] = update.value;
        }
        delete next.cellUpdates;
        progressOnly = false;
        if (batch.error || !aiCanContinue(next)) await installState(next);
        else {
          const handoff = next.activeFaction !== state.activeFaction;
          state = next;
          refreshAiProgress();
          if (handoff) await presentAiProgress();
        }
        if (batch.error) throw Error(failure(batch.error.code, batch.error.message));
      } else {
        if (progressOnly) {
          await installState(await rpc("action", { op: "state" }));
          progressOnly = false;
        }
        const animate = await GloryAi.step(await rpc("action", { op: "ai", revision: state.revision }));
        if (!animate) continue;
      }
      if (!skipAi && $("pause").hidden && aiCanContinue(state)) await new Promise((resolve) => setTimeout(resolve, 180 / settings.speed));
    }
  } catch (error) {
    if (performanceLog.turn) performanceLog.turn.failed = true;
    await GloryAi.drain();
    try {
      await installState(await rpc("action", { op: "state" }));
      progressOnly = false;
    } catch (_) {
    }
    notice(error.message);
  } finally {
    try {
      await GloryAi.drain();
      if (progressOnly) await installState(await rpc("action", { op: "state" }));
    } finally {
      busy = false;
      aiRunning = false;
      skipAi = false;
      aiStopRequested = false;
      aiFocus = null;
      if (state) refreshHud();
      requestRender();
    }
  }
}
function aiCanContinue(next) {
  var _a2, _b, _c;
  return !aiControl.mode && !autoBattle.opened && !diplomacyUi.opened && !stageIntroOpen && next && !turnUi.hasNewTurn(next) && !next.dialogue && !next.orderReaction && !next.scenarioPopup && next.phase !== "Finished" && (!next.factions.find((f) => f.id === next.activeFaction).human || next.activeFaction === next.playerFaction && (((_a2 = next.playerAi) == null ? void 0 : _a2.autoBattle) || (((_b = next.playerAi) == null ? void 0 : _b.enabled) || next.theater) && ((_c = next.playerAi) == null ? void 0 : _c.endingTurn)));
}
function supplyRows(s, district) {
  var _a2, _b, _c;
  if (!s) return [];
  const row = (text, tone = null) => ({ text, tone, geography: true, icon: "marker_food.png" });
  if (s.relayKind) {
    const ship = s.relayKind === "ship";
    const rows2 = [row((ship ? "舰上储粮 " : "要塞储粮 ") + s.relayStock + "/" + s.relayMax)];
    if (ship) {
      if (s.need) rows2.push(row("每回合耗粮 " + s.need + " · 可用 " + Math.floor(s.relayStock / s.need) + " 回合"));
      for (const route of s.routes || []) {
        const cell = route.source, name = route.names[0];
        const port = ((_a2 = state.cells[cell]) == null ? void 0 : _a2.name) === name ? cityLabelText(name, cell, state.map, settings.cityLanguage) : name;
        rows2.push(row(port + " · " + (route.distance === 0 ? "靠港" : route.distance + " 格") + " · 预计 +" + route.amount, route.status));
      }
      if (s.relief > 0) rows2.push(row("其中应急粮 " + s.relief, "reserve"));
      if (s.raidPortName || s.fortLoad != null) {
        const destination = s.raidPortName ? "夺取 " + cityLabelText(s.raidPortName, s.raidPort, state.map, settings.cityLanguage) : "返港";
        const stop = s.fortLoad != null ? " · 要塞计划领粮 " + s.fortLoad : "";
        rows2.push(row(destination + stop + " · 航程预留 " + s.returnReserve));
      } else rows2.push(row(s.returnTurns == null ? "无可补粮的返航港 · 保留舰粮" : "返航补给港 " + s.returnTurns + " 回合 · 预留 " + s.returnReserve));
    }
    rows2.push(row(s.loading ? "本回合装粮中，暂停中转" : "可中转 " + s.transferable + " · 通路最多 4 格"));
    return rows2;
  }
  if (!s.carried) return [row("本土粮池供给")];
  if (!s.need) return [row("本队无需口粮")];
  const status = { normal: "补给正常", reserve: "国家储备救济 +" + s.relief, short: "粮道畅通，余粮不足", blocked: "补给线被切断", range: "超出补给范围" };
  const title = s.status === "range" && s.sea ? "海上运输 · 未接入补给" : status[s.status];
  const rows = [row(title + " · 每回合耗粮 " + s.need, s.status)];
  for (const route of s.routes) {
    const depot = route.depots[0], name = route.names[0];
    const source = ((_b = state.cells[depot]) == null ? void 0 : _b.name) === name ? cityLabelText(name, depot, state.map, settings.cityLanguage) : name;
    const d = route.distance, how = d === 0 ? "本格" : (route.coastal ? "近海 " : "") + d + " 格";
    rows.push(row((route.blocker != null ? "受阻 " : s.docked ? "靠港 " : "") + source + " · " + how, route.status));
  }
  if (Number.isInteger(s.blocker)) {
    const p = s.blocker, name = (_c = state.cells[p]) == null ? void 0 : _c.name;
    const where = name ? cityLabelText(name, p, state.map, settings.cityLanguage) + " " : "";
    rows.push(row("断点 " + where + "(" + p % state.width + ", " + Math.floor(p / state.width) + ")", "blocked"));
  }
  if ((district == null ? void 0 : district.available) !== s.available && s.routes.length && !s.routes.every((r) => r.kind === "ship" || r.kind === "fort")) rows.push(row("可调地方粮 " + s.available));
  if (s.relayAvailable > 0) rows.push(row("附近可中转 " + s.relayAvailable + " 粮"));
  rows.push(row("随身粮 " + s.rations + "/" + s.capacity + " · 可用 " + Math.floor(s.rations / s.need) + " 回合"));
  if (s.hunger) rows.push(row("连续缺粮 " + s.hunger + " 回合", "short"));
  return rows;
}
function districtRows(d) {
  if (!d) return [];
  const row = (text) => ({ geography: true, text });
  const link = d.mainland ? "连通首都" : "未连通首都";
  if (!d.depot) return [row(link + " · 可调粮 " + d.available)];
  if (d.guest) return [row("签约中转 · " + link), row("我方库存 " + d.local + " · 可调粮 " + d.available)];
  return [
    row(link + " · 本地库存 " + d.local),
    row("本回合产粮 " + d.produced + " · 支出 " + d.spent),
    row("上缴 " + d.levy + " · 净增 " + (d.net > 0 ? "+" : "") + d.net),
    row("可调粮 " + d.available + (d.relief > 0 ? " · 救济 " + d.relief : ""))
  ];
}
function refreshTerrainInfo(site, supply, district) {
  const host = $("terrain-info"), rows = Ew4Battlefield.terrainRows(site).concat(supplyRows(supply, district), districtRows(district)), key = JSON.stringify(rows);
  host.hidden = !rows.length;
  if (host.ew4TerrainKey === key && host.ew4TerrainRenderer === originalTextRenderer) return;
  const income = rows.filter((row) => !row.defense), defense = rows.filter((row) => row.defense), columns = [];
  host.classList.toggle("with-defense", defense.length > 0 && income.length > 0);
  for (const group of [income, defense]) {
    if (!group.length) continue;
    const column = document.createElement("div");
    column.className = "terrain-column";
    if (group.length > 5) column.style.gridAutoRows = "18px";
    for (const row of group) {
      const entry = document.createElement("div");
      entry.className = "terrain-row";
      if (row.icon) entry.append(uiImage(row.icon, 18));
      if (row.geography) {
        const label = document.createElement("span");
        label.textContent = row.text;
        if (row.tone) {
          label.style.color = Ew4Battlefield.supplyColors[row.tone];
          label.style.textShadow = "0 1px 1px #151918";
          label.style.maxWidth = "178px";
          label.style.overflow = "hidden";
          label.style.textOverflow = "ellipsis";
          label.title = row.text;
        }
        entry.append(label);
      } else entry.append(originalTextRenderer.element(row.text, "font_char_2_hd", "#eeeeee"));
      column.append(entry);
    }
    columns.push(column);
  }
  host.replaceChildren(...columns);
  host.ew4TerrainKey = key;
  host.ew4TerrainRenderer = originalTextRenderer;
}
async function latestSelection(args, request, measurement = null) {
  while (selectionFlight) {
    try {
      await selectionFlight;
    } catch (_) {
    }
    if (request !== selectionRequest) return null;
  }
  if (request !== selectionRequest) return null;
  const flight = rpc("action", args, measurement);
  selectionFlight = flight;
  try {
    return await flight;
  } finally {
    if (selectionFlight === flight) selectionFlight = null;
  }
}
function resetSelectionActions() {
  const actions = $("actions");
  actions.removeAttribute("aria-busy");
  actions.replaceChildren();
  actions.hidden = true;
}
function pendingSelectionActions(cell, source) {
  resetSelectionActions();
  $("selection").hidden = false;
  refreshTerrainInfo(source.cells[cell]);
  const actions = $("actions");
  actions.setAttribute("aria-busy", "true");
}
async function selectCell(cell, restore = false, selectOnly = false, unitId = null, publishAfter = null, touchStarted = null) {
  var _a2, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l;
  if (aiControl.mode || ((_a2 = state == null ? void 0 : state.playerAi) == null ? void 0 : _a2.endingTurn)) return;
  if (!restore && busy || !state || cell < 0 || cell >= state.cells.length || !state.cells[cell].active) return;
  closeSingleAction();
  if (!restore && ((_b = tutorial == null ? void 0 : tutorial.wait) == null ? void 0 : _b.name) === "wait area" && Number(tutorial.wait.id) !== cell) return;
  if (playerOrders.locked(unitId, cell)) return;
  const occupants = state.units.filter((u) => u.cell === cell).sort((a, b) => Number(a.layer === "air") - Number(b.layer === "air"));
  const same = !restore && !selectOnly && !pendingSelection && (selection == null ? void 0 : selection.cell) === cell;
  const nextIndex = occupants.findIndex((u) => u.id === (selected == null ? void 0 : selected.id)) + 1;
  const buildingSlot = !!state.unitLayers && !!(state.cells[cell].buildingKind || state.cells[cell].facility);
  const cycle = !!state.unitLayers && same && (!unitId || unitId === (selected == null ? void 0 : selected.id));
  const groundOnly = restore && !!(selection == null ? void 0 : selection.groundOnly) || cycle && buildingSlot && !!selected && nextIndex === occupants.length;
  if (same && (!state.unitLayers || cycle && (selection.groundOnly || nextIndex >= occupants.length && !groundOnly))) {
    selectionRequest++;
    selected = void 0;
    selection = void 0;
    $("selection").hidden = true;
    resetSelectionActions();
    refreshSelectionControls();
    requestRender();
    await (tutorial == null ? void 0 : tutorial.notify({ type: "area", cell }));
    return;
  }
  const preferred = unitId || (cycle ? (_c = occupants[nextIndex]) == null ? void 0 : _c.id : restore && (selected == null ? void 0 : selected.cell) === cell ? selected.id : null);
  const target = groundOnly ? void 0 : cycle ? occupants[nextIndex] : occupants.find((u) => u.id === preferred) || (state.unitLayers ? occupants.find((u) => u.layer !== "air") : null) || occupants[0];
  if (!restore && !selectOnly && !same && !pendingSelection && selected && selection && state.activeFaction === state.playerFaction && !state.dialogue) {
    const attackChoices = state.unitLayers ? occupants.filter((u) => {
      var _a3;
      return ((_a3 = selection.targetUnits) == null ? void 0 : _a3.includes(u.id)) && (!unitId || u.id === unitId);
    }) : [];
    if (attackChoices.length > 1) {
      const body = detailWindow("选择目标", 260, 150);
      body.className = "layer-targets";
      for (const u of attackChoices) button((u.layer === "air" ? "空中 · " : "地表 · ") + (((_d = visualProfile(u)) == null ? void 0 : _d.name) || u.id), async () => {
        const confirmed = (movementDiagnostics == null ? void 0 : movementDiagnostics.session) ? performance.now() : null;
        closeDetail();
        await act("attack", { target: u.id }, confirmed);
      }, body);
      return;
    }
    const attackTarget = state.unitLayers ? attackChoices[0] : target;
    if (attackTarget && ((_e = selection.targets) == null ? void 0 : _e.includes(cell)))
      return act("attack", { target: attackTarget.id }, touchStarted).then(() => tutorial == null ? void 0 : tutorial.notify({ type: "area", cell }));
    if (!unitId && (!target || state.unitLayers) && selection.range.includes(cell)) {
      const move = () => act("move", { cell }, touchStarted).then(() => tutorial == null ? void 0 : tutorial.notify({ type: "area", cell }));
      const landing = (_f = selection.landings) == null ? void 0 : _f[cell];
      if (!landing) return move();
      const atRevision = state.revision, unit = selected.id;
      detailWindow("登陆口粮", 300, 160, async () => {
        if (state.revision !== atRevision || (selected == null ? void 0 : selected.id) !== unit) throw new Error("局势已变化，请重新选择登陆点");
        await move();
      });
      const line = document.createElement("p");
      line.textContent = "上岸携粮 " + landing.carried + (landing.supplied ? "（中转补入 " + landing.supplied + "）" : "") + " · 入港 " + landing.deposited + " · 损耗 " + landing.lost;
      $("detail-content").append(line);
      return;
    }
  }
  const source = state, request = ++selectionRequest;
  const measurement = target && touchStarted !== null ? movementDiagnostics.begin("select", touchStarted, movementTestContext()) : null;
  if (!restore) {
    pendingSelection = { cell, unit: target, state: source };
    requestRender();
  }
  pendingSelectionActions(cell, source);
  refreshSelectionControls();
  let next;
  try {
    next = await latestSelection({ op: "select", cell, ...state.unitLayers && target ? { unit: target.id } : {}, revision: source.revision }, request, measurement);
    if (publishAfter) await publishAfter;
  } catch (error) {
    if (measurement) movementDiagnostics.finish(measurement, "error");
    if (request === selectionRequest && state === source) {
      resetSelectionActions();
      selected = void 0;
      selection = void 0;
      $("selection").hidden = true;
      throw error;
    }
    return;
  } finally {
    if (request === selectionRequest && pendingSelection) {
      pendingSelection = null;
      requestRender();
    }
  }
  if (request !== selectionRequest || state !== source || aiControl.mode) {
    if (request === selectionRequest && state === source) {
      resetSelectionActions();
      selected = void 0;
      selection = void 0;
      $("selection").hidden = true;
    }
    if (measurement) movementDiagnostics.finish(measurement, "superseded");
    return;
  }
  selection = groundOnly ? { ...next, supply: null, groundOnly: true, range: [], targets: [], targetUnits: [], deploy: false, items: false, disband: null, skills: [], undo: false, installationOffers: [], buildingOffers: [], actionQuotes: { upgrade: (_g = next.actionQuotes) == null ? void 0 : _g.upgrade } } : next;
  selected = target;
  if (!restore) selectedAt = performance.now();
  const site = state.cells[cell];
  $("selection").hidden = false;
  const own = (target == null ? void 0 : target.owner) === state.playerFaction;
  resetSelectionActions();
  refreshTerrainInfo(site, groundOnly ? null : next.supply, next.districtSupply);
  if (selection.deploy) toolButton("general", "任命将领", () => menus.deployGeneral(target.id, state.revision));
  if ((_h = selection.actionQuotes) == null ? void 0 : _h.upgrade) singleActionButton("buildupgrade", "升级建筑", "upgrade", selection.actionQuotes.upgrade, { cell });
  if (((_i = selection.installationOffers) == null ? void 0 : _i.length) || ((_j = selection.buildingOffers) == null ? void 0 : _j.length)) toolButton("builddefense", "建造", () => openDefense(cell));
  if ((_k = selection.actionQuotes) == null ? void 0 : _k.train) singleActionButton("training", "培训", "train", selection.actionQuotes.train);
  if (selection.items) toolButton("items", "使用物品", () => menus.useItems(target.id));
  if (selection.offers.length) toolButton({ city: "city", industry: "factory", stable: "stable", port: "dock", airfield: "city" }[site.buildingKind] || "buildfortress", site.buildingKind === "airfield" ? "招募空军" : site.buildingKind ? "雇佣" : "建造要塞", () => openRecruitment(cell));
  if ((_l = selection.actionQuotes) == null ? void 0 : _l.transport) singleActionButton("buyship", "改装运输船", "transport", selection.actionQuotes.transport);
  if (selection.tavern) toolButton("bar", "酒馆", () => menus.tavern(cell));
  if (selection.shop) toolButton("shop", "商店", () => menus.shop(cell));
  if (selection.market) toolButton("trade", "市场", () => menus.exchange(cell));
  if (target) toolButton("info", "部队信息", () => openUnitInfo(target));
  if (own && selection.disband) {
    const b = toolButton("disband", "解散部队", () => confirmDisband(target, selection.disband, b));
    b.dataset.action = "disband";
  }
  for (const entry of selection.skills || []) {
    const skill = entry.skill, b = button("", () => {
      closeSingleAction();
      mapViews.close();
      skillTargeting.start(target, entry, b);
    }, $("actions"));
    b.classList.add("active-skill-button");
    b.disabled = !entry.available;
    b.title = skill.name + (entry.remainingCooldown ? " (" + entry.remainingCooldown + ")" : "");
    b.setAttribute("aria-label", b.title);
    b.append(Ew4SkillUI.icon(skill, 23, uiImage, true));
  }
  $("actions").hidden = !$("actions").childElementCount;
  refreshSelectionControls();
  if ((measurement == null ? void 0 : measurement.status) === "pending") movementDiagnostics.selectionReady(measurement, selection);
  requestRender();
  if (!restore) await (tutorial == null ? void 0 : tutorial.notify({ type: "area", cell }));
}
function scheduleMovementNavigation(source) {
  const refresh = () => {
    if (state !== source || !source.navigationPending) return;
    if (busy || pendingSelection || selectionFlight || pointers.size || performance.now() < Math.max(navigationInputUntil, cameraInputUntil) || !appVisible || mapInputBlocked()) {
      setTimeout(refresh, 150);
      return;
    }
    void refreshMovementNavigation(source).catch((error) => notice(error.message));
  };
  if (window.requestIdleCallback) requestIdleCallback(refresh, { timeout: 500 });
  else setTimeout(refresh, 100);
}
function refreshMovementNavigation(source) {
  if (state !== source || !source.navigationPending) return Promise.resolve();
  if ((movementNavigationFlight == null ? void 0 : movementNavigationFlight.source) === source) return movementNavigationFlight.promise;
  const promise = rpc("unit-navigation", { revision: source.revision }).then((result) => {
    if (state !== source || result.revision !== source.revision) return;
    const movable = new Set(result.units);
    source.units = source.units.map((unit) => {
      const canNavigateMove = movable.has(unit.id);
      return unit.canNavigateMove === canNavigateMove ? unit : { ...unit, canNavigateMove };
    });
    source.navigationPending = false;
  }).finally(() => {
    if ((movementNavigationFlight == null ? void 0 : movementNavigationFlight.promise) === promise) movementNavigationFlight = void 0;
    if (state === source) refreshHud();
  });
  movementNavigationFlight = { source, promise };
  return promise;
}
async function findNextUnit() {
  if (busy || findingUnit || !state || $("play").hidden || ["pause", "settings", "detail-modal", "loading-screen"].some((id) => !$(id).hidden)) return;
  const source = state;
  findingUnit = true;
  busy = true;
  refreshHud();
  try {
    if (source.navigationPending) await refreshMovementNavigation(source);
    if (state !== source || state.navigationPending) return;
    const unit = unitNavigation.next(!playerOrders.size ? state : {
      ...state,
      units: state.units.filter((u) => !playerOrders.locked(u.id, u.cell))
    });
    if (!unit) return;
    await selectCell(unit.cell, true, true, unit.id);
    if ((selected == null ? void 0 : selected.id) !== unit.id) return;
    selectedAt = performance.now();
    const p = point(unit.cell);
    view.x = p.x;
    view.y = p.y;
    clampView();
    requestRender();
  } catch (error) {
    unitNavigation.reset();
    throw error;
  } finally {
    findingUnit = false;
    busy = false;
    refreshHud();
  }
}
function uiImage(name, width, height = width) {
  var _a2, _b;
  const atlas = ["image_recruit_hd", "image_recruit_hd2", "image_recruit_hd3", "image_ui_hd", "image_menu_hd", "image_item_hd", "image_newgame_hd", "princesses_hd", "princesses_sketch_hd", "commanders1_hd", "commanders2_hd", "image_ui"].find((a) => {
    var _a3;
    return (_a3 = manifest.atlases[a]) == null ? void 0 : _a3[name];
  });
  const img = document.createElement("img");
  img.alt = "";
  img.width = width;
  img.height = height;
  if (atlas) {
    const original = "/content/ui/" + atlas + "/" + name;
    if (atlas === "image_item_hd") {
      img.dataset.itemTexture = name;
      img.dataset.originalItemTexture = original;
      img.src = ((_a2 = window.ew4ItemTextures) == null ? void 0 : _a2.url(name)) || original;
    } else {
      img.dataset.commanderPortrait = name;
      img.dataset.originalPortrait = original;
      img.src = ((_b = window.ew4Portraits) == null ? void 0 : _b.url(name)) || original;
    }
  } else console.warn("Missing original UI image", name);
  return img;
}
function toolButton(icon, title, action) {
  const b = button("", action, $("actions"));
  b.title = title;
  b.setAttribute("aria-label", title);
  if (icon === "disband") {
    const img = new Image(33, 33);
    img.alt = "";
    img.src = "/disband.png";
    b.append(img);
  } else b.append(uiImage("button_" + (icon === "general" ? "generals" : icon) + ".png", 33));
  b.dataset.tutorialId = { general: "btn_general", items: "btn_item", city: "btn_city", factory: "btn_factory", stable: "btn_stable", dock: "btn_dock", buildfortress: "btn_fortress", builddefense: "btn_defense", buyship: "btn_ship", training: "btn_training", buildupgrade: "btn_upgrade", trade: "btn_trading" }[icon] || "";
  return b;
}
let detailReturn, detailRevision = 0, stageIntroOpen = false, stageIntroPending = false;
function showTheaterBriefing() {
  var _a2, _b, _c, _d;
  const t = state.theater, body = detailWindow("战区司令部", 420, 256);
  const sheet = document.createElement("section");
  Object.assign(sheet.style, { overflowY: "auto", height: "100%", boxSizing: "border-box", padding: "8px 18px", color: "#403627", textAlign: "left", lineHeight: "1.45" });
  body.append(sheet);
  const line = (tag, value) => {
    const row = document.createElement(tag);
    row.textContent = value;
    sheet.append(row);
    return row;
  };
  const locate = (caption, tile) => {
    const link = button(caption, () => {
      closeDetail();
      const p = point(tile);
      view.x = p.x;
      view.y = p.y;
      clampView();
      requestRender();
    }, sheet);
    link.setAttribute("aria-label", caption);
    link.style.margin = "2px";
    return link;
  };
  line("strong", t.briefing);
  line("p", t.global ? "全球征服 · 统一世界领土" : t.mission + "  连续控制目标 " + t.holdRounds + "/2 回合");
  locate(t.sectors[t.home].name + " · 司令部", t.focus);
  for (const g of t.objectives) locate((g.held ? "已控制 " : "未控制 ") + g.name, g.tile);
  line("h3", "部队编成");
  for (const corps of t.corps) line("div", corps.name + " · " + t.sectors[corps.sector].name + (corps.target ? " · " + corps.target : ""));
  if (t.decision) {
    line("h3", "本回合战区命令");
    const doctrine = { balanced: "均衡部署", continental_push: "大陆攻势", defensive_depth: "纵深防御", maritime_flank: "海上迂回", coalition_support: "同盟协同" };
    line("div", "国家方略 · " + (doctrine[t.decision.doctrine] || t.decision.doctrine));
    const missions = ["推进", "防守", "重整", "恢复补给"];
    for (const [sector, mission, tile, , , , , ...reserves] of t.decision.orders) {
      const label = t.sectors[sector].name + " · " + missions[mission] + (reserves.length ? " · 预备队 " + reserves.length : "");
      if (tile >= 0) locate(label, tile);
      else line("div", label);
    }
  }
  if ((_b = (_a2 = t.decision) == null ? void 0 : _a2.budgets) == null ? void 0 : _b.length) {
    line("h3", "战区预算");
    for (const [sector, money, industry] of t.decision.budgets)
      line("div", t.sectors[sector].name + " · 金钱 " + money + "，工业 " + industry);
  }
  const merits = ["攻占要地", "解围", "支援盟友", "保存部队", "重大胜利"];
  if (((_c = t.honors) == null ? void 0 : _c.length) || ((_d = t.merits) == null ? void 0 : _d.length)) {
    line("h3", "战功与荣誉");
    for (const h of t.honors) line("div", "第 " + h.round + " 回合 · " + t.countries[h.country] + " · " + h.title);
    for (const [round, country, , kind, , points] of t.merits.slice(-12).reverse())
      line("div", "第 " + round + " 回合 · " + t.countries[country] + " · " + merits[kind] + " +" + points);
  }
  line("h3", "战区地图");
  for (const sector of t.sectors) locate(sector.name, sector.center);
  const city = document.createElement("input");
  city.type = "search";
  city.placeholder = "查找城镇或港口";
  city.setAttribute("aria-label", city.placeholder);
  sheet.append(city);
  const matches = document.createElement("div");
  sheet.append(matches);
  city.oninput = () => {
    matches.replaceChildren();
    const term = city.value.trim();
    if (!term) return;
    for (const [tile, name] of Object.entries(t.names).filter(([, n]) => n.includes(term)).slice(0, 24))
      matches.append(locate(name, Number(tile)));
  };
  if (t.events.length) {
    line("h3", "外交战报");
    for (const e of t.events.slice(-12).reverse()) {
      const relation = theaterEventName(e.reason);
      line("div", "第 " + e.round + " 回合 · " + t.countries[e.a] + " / " + t.countries[e.b] + " · " + relation + (e.money || e.food || e.industry ? "（金钱 " + e.money + "，工业 " + e.industry + "，粮食 " + e.food + "）" : ""));
    }
  }
}
function theaterEventName(reason) {
  return {
    autonomous_war_declaration: "自主宣战",
    coalition_alignment_access: "开放军事通行",
    coalition_alliance_formed: "缔结同盟",
    coalition_relief_subsidy: "同盟救济",
    recurring_coalition_subsidy: "同盟定期援助",
    exhaustion_truce: "战事消耗促成停战",
    regional_unification_war: "地区统一战争",
    truce_expired: "停战期满",
    unification_pact_ended: "统一战争前解除协定",
    unification_war_declared: "统一战争宣战",
    player_diplomacy: "外交关系变动"
  }[reason] || reason;
}
function showStageIntro() {
  var _a2, _b;
  if ((state == null ? void 0 : state.theater) && state.phase !== "Finished") {
    showTheaterBriefing();
    return;
  }
  if (!(state == null ? void 0 : state.stageIntro) || state.phase === "Finished") return;
  if (((_b = (_a2 = manifest.campaignPresentation) == null ? void 0 : _a2[state.scenario]) == null ? void 0 : _b.autoStageIntro) === false) {
    stageIntroPending = false;
    return;
  }
  if (state.story) {
    stageIntroPending = true;
    return;
  }
  stageIntroPending = false;
  stageIntroOpen = true;
  menus.stageIntro(state.stageIntro, () => {
    stageIntroOpen = false;
    refreshHud();
    void runAi();
  });
  refreshHud();
}
function confirmDisband(unit, refund, anchor) {
  openSingleAction("disband", "解散部队", { cost: refund, affordable: true, warning: selection.disbandWarning }, anchor, { unit: unit.id }, true);
}
function popupOpen(element, sound = "sfx_pop.wav") {
  if (sound) effects == null ? void 0 : effects.sound(sound);
  element.classList.remove("popup-opening");
  void element.offsetWidth;
  element.classList.add("popup-opening");
}
function closeDetail() {
  const back = detailReturn;
  detailReturn = null;
  menus.dismissSkillTip();
  $("detail-modal").hidden = true;
  if (back) back();
}
function acquisitionEffect(body, current) {
  if (!effects) return;
  const canvas2 = document.createElement("canvas");
  canvas2.width = 152 * 2;
  canvas2.height = 184 * 2;
  Object.assign(canvas2.style, { position: "absolute", left: "0", top: "-27px", width: "152px", height: "184px", pointerEvents: "none", zIndex: "3" });
  body.append(canvas2);
  const particles = new Ew4Effects.Effects(effects.api, effects.data), draw = canvas2.getContext("2d");
  particles.effect("effect_getgeneral.xml", 76, 92);
  const frame = (time) => {
    if (!current()) {
      particles.dispose();
      canvas2.remove();
      return;
    }
    draw.setTransform(2, 0, 0, 2, 0, 0);
    draw.clearRect(0, 0, 152, 184);
    particles.frame(draw, time);
    if (particles.instances.length) requestAnimationFrame(frame);
    else {
      particles.dispose();
      canvas2.remove();
    }
  };
  requestAnimationFrame(frame);
}
function detailWindow(title, width, height, confirm, onClose, sound = "sfx_pop.wav") {
  var _a2;
  (_a2 = menus.closeHeadquartersFilter) == null ? void 0 : _a2.call(menus, true);
  closeSingleAction();
  const generation = ++detailRevision;
  menus.dismissSkillTip();
  detailReturn = onClose;
  const dialog = $("detail-modal").firstElementChild;
  dialog.style.width = width + "px";
  dialog.style.height = height + "px";
  dialog.classList.remove("native-dialog", "country-selection-dialog");
  $("detail-modal").classList.remove("country-selection-modal");
  dialog.style.removeProperty("--ui-scale");
  const titleText = { headquarters_label: "指挥部", tutorial_label: "教程", country_label: "选择国家", recruit_label: "招募", info_label: "信息", defense_label: "防御" }[title] || manifest.strings[title] || title;
  $("detail-title").replaceChildren(labelImage(title, titleText, $("detail-title")));
  $("detail-content").replaceChildren();
  $("detail-content").nativeLayout = null;
  $("detail-content").className = "";
  $("detail-modal").hidden = false;
  $("detail-confirm").dataset.tutorialId = "winbtn_ok";
  $("detail-confirm").hidden = !confirm;
  $("detail-confirm").onclick = async () => {
    try {
      await confirm();
      if (generation === detailRevision) $("detail-modal").hidden = true;
      await tutorialUi($("detail-confirm").dataset.tutorialId);
    } catch (e) {
      notice(e.message);
    }
  };
  $("detail-confirm").disabled = false;
  fitDetailWindow();
  popupOpen(dialog, sound);
  return $("detail-content");
}
const formationColors = ["#646464", "#326478", "#40803b"];
function tintedUi(name, color, width, height) {
  const source = uiImage(name, width, height), result = document.createElement("canvas");
  result.width = width * 2;
  result.height = height * 2;
  result.style.width = width + "px";
  result.style.height = height + "px";
  function paint() {
    const draw = result.getContext("2d");
    draw.clearRect(0, 0, result.width, result.height);
    draw.globalCompositeOperation = "source-over";
    draw.drawImage(source, 0, 0, result.width, result.height);
    draw.globalCompositeOperation = "multiply";
    draw.fillStyle = color;
    draw.fillRect(0, 0, result.width, result.height);
    draw.globalCompositeOperation = "destination-in";
    draw.drawImage(source, 0, 0, result.width, result.height);
    draw.globalCompositeOperation = "source-over";
  }
  if (source.complete && source.naturalWidth) paint();
  else source.onload = paint;
  return result;
}
function unitCard(profile, cost, owner = state == null ? void 0 : state.playerFaction) {
  var _a2, _b, _c;
  const p = visualProfile({ profile, owner }) || manifest.profiles[profile];
  const card = document.createElement("div");
  card.className = "unit-card";
  card.style.setProperty("--formation-color", formationColors[p.grade] || formationColors[0]);
  card.append(uiImage(p.card, 72, 54));
  const marker = uiImage(p.cardMarker, 19, 19);
  marker.className = "card-marker";
  card.append(marker);
  const strip = document.createElement("span");
  strip.className = "cost-strip";
  const balance = (_a2 = state == null ? void 0 : state.factions.find((f) => f.id === state.playerFaction)) == null ? void 0 : _a2.resources;
  for (const [kind, icon] of [["money", "money"], ["industry", "industry"]]) {
    strip.append(uiImage("marker_" + icon + ".png", 10));
    const value = document.createElement("span");
    value.textContent = (_b = cost == null ? void 0 : cost[kind]) != null ? _b : 0;
    if (balance && balance[kind] < ((_c = cost == null ? void 0 : cost[kind]) != null ? _c : 0)) value.style.color = "#ff3200";
    strip.append(value);
  }
  card.append(strip);
  const frame = tintedUi("build_frame.png", formationColors[p.grade] || formationColors[0], 72, 65);
  frame.className = "recruit-frame";
  card.append(frame);
  return card;
}
function abilityGrid(profile, unit) {
  var _a2, _b, _c, _d, _e, _f;
  const p = manifest.profiles[profile], s = p.stats, grid = document.createElement("div");
  grid.className = "ability-grid";
  const health = Number(s.strength) === -999 ? "一次性" : (_a2 = unit == null ? void 0 : unit.health) != null ? _a2 : s.strength;
  const attack = unit == null ? void 0 : unit.attack, attackText = ((_b = attack == null ? void 0 : attack.minimum) != null ? _b : s.minatk) + "-" + ((_c = attack == null ? void 0 : attack.maximum) != null ? _c : s.maxatk);
  for (const [icon, value] of [["attack", attackText], ["soldiernumber", (_e = (_d = catalog.formationCounts) == null ? void 0 : _d[profile]) != null ? _e : Number(p.grade) + 1], ["hp", health], ["food", s.consumption], ["range", s.maxatkrange], ["move", (_f = unit == null ? void 0 : unit.movement) != null ? _f : s.movement]]) {
    const marker = document.createElement("span");
    marker.className = "ability-icon";
    marker.append(uiImage("infomarker_" + icon + ".png", 21));
    const number = document.createElement("span");
    number.textContent = value;
    number.dataset.ability = icon;
    if (icon === "move") number.setAttribute("aria-label", "行动力 " + value);
    grid.append(marker, number);
    if (icon === "soldiernumber") {
      number.replaceChildren();
      number.className = "formation-count";
      number.dataset.count = String(value);
      number.setAttribute("aria-label", value + "编");
      if (value > 3) {
        number.append(tintedUi("infomarker_soldiernumber.png", "#404040", 14, 18), originalTextRenderer.element("×" + value, "font_char_2_hd", "#404040", 32, "center", { size: 13, singleLine: true, maxHeight: 22 }));
      } else for (let i = 0; i < 3; i++) {
        const marker2 = tintedUi("infomarker_soldiernumber.png", "#404040", 14, 18);
        marker2.dataset.filled = String(i < value);
        marker2.style.opacity = i < value ? "1" : ".2";
        number.append(marker2);
      }
    }
  }
  return grid;
}
function descriptionBox(parent, name, text) {
  const desc = document.createElement("section");
  desc.className = "unit-description";
  const h = document.createElement("h3");
  h.textContent = name;
  const p = document.createElement("p");
  p.textContent = text;
  desc.append(h, p);
  parent.append(desc);
}
function unitTypeEntries(unit) {
  const typeNames = { infantry: "步兵", cavalry: "骑兵", artillery: "炮兵", naval: "舰船", fort: "要塞" };
  return (unit.unitTypes || []).map((type) => ({ id: "unit-type." + type.id, name: (type.primary ? "主兵种：" : "副兵种：") + (typeNames[type.name] || type.name), description: type.primary ? "主兵种，保留适用的兵种加成。" : "副兵种，追加适用的兵种效果。" }));
}
async function openUnitInfo(unit) {
  var _a2, _b;
  const p = visualProfile(unit), entries = [...unitTypeEntries(unit), ...unit.traits || [], ...unit.skills || [], ...unit.statuses || []];
  const l = menus.native("form_unitinfo");
  l.body.classList.add("unit-detail");
  l.body.parentElement.style.height = "255px";
  const card = unitCard(unit.profile, void 0, unit.owner);
  card.classList.add("info-unit-card");
  l.fill("group_unit", card);
  card.querySelector(".card-marker").remove();
  for (let i = 0; i <= p.grade; i++) {
    const marker = document.createElement("span");
    marker.className = "info-formation-marker";
    marker.style.left = i * 4 + "px";
    marker.append(tintedUi("buildmaker.png", formationColors[p.grade] || formationColors[0], 19, 20), uiImage(p.cardMarker, 19, 19));
    card.append(marker);
  }
  const grid = abilityGrid(unit.profile, unit);
  grid.classList.add("info-abilities");
  l.fill("grid_ability", grid);
  l.text("intitle", p.name);
  l.text("text_desc", (state.unitLayers ? "作战层：" + (((_a2 = unit.occupiedLayers) == null ? void 0 : _a2.length) > 1 ? "空中＋地表" : unit.layer === "air" ? "空中" : "地表") + "\n" : "") + p.description);
  l.hide("group_info");
  const tags = document.createElement("section");
  tags.className = "unit-effect-region";
  tags.setAttribute("aria-label", "技能与效果");
  const title = document.createElement("div");
  title.className = "unit-effect-title";
  title.append(originalTextRenderer.element("技能 / 效果", "font_text_1_cn_hd", "#646464"));
  tags.append(title);
  l.body.append(tags);
  const list = document.createElement("div");
  list.className = "unit-skill-list";
  tags.append(list);
  if (entries.length) {
    for (const skill of entries) {
      const row = button("", () => openSkillDescription(skill, () => openUnitInfo(state.units.find((u) => u.id === unit.id) || unit)), list);
      row.className = "unit-skill-row";
      row.title = skill.description;
      row.append(Ew4SkillUI.icon(skill, 19, uiImage), originalTextRenderer.element(skill.name, "font_text_2_cn_hd", "#404040"));
    }
    Ew4SkillUI.layout(list, (_b = catalog.extensionLayouts) == null ? void 0 : _b.unit, entries);
  }
  const revision = state.revision;
  const info = await rpc("unit-info", { unit: unit.id, revision });
  if (!l.current() || revision !== state.revision) return;
  card.querySelector(".cost-strip").replaceChildren(...["money", "industry"].flatMap((key) => info.cost ? [uiImage("marker_" + key + ".png", 10), originalTextRenderer.element(info.cost[key], "font_char_2_hd", "#ebe6e1")] : []));
  if (!info.commander) return;
  menus.data = await rpc("headquarters");
  if (!l.current() || revision !== state.revision) return;
  const definition = menus.data.definitions.find((d) => d.id === info.commander.definitionId);
  if (!definition) return;
  const portrait = menus.card(definition, info.commander, () => {
  });
  portrait.querySelector(".commander-info").remove();
  delete portrait.dataset.locked;
  l.fill("tcmder", portrait);
  l.hide("group_info", false);
  l.action("btn_info", "查看" + definition.name + "将领信息", () => menus.commanderInfo(definition, info.commander, () => openUnitInfo(state.units.find((u) => u.id === unit.id) || unit)));
}
function openSkillDescription(skill, onClose) {
  const body = detailWindow("info_label", 300, 180);
  const box = document.createElement("div");
  box.className = "skill-action-description";
  box.append(originalTextRenderer.element(skill.name, "font_text_2_cn_hd", "#404040"), originalTextRenderer.element(skill.description, "font_text_2_cn_hd", "#404040", 270));
  body.append(box);
  detailReturn = onClose || (() => {
    if (selected) openUnitInfo(selected);
  });
}
let pendingAction = null;
function closeSingleAction() {
  pendingAction = null;
  $("single-action").hidden = true;
}
function singleActionButton(icon, title, op, quote, extra = {}) {
  const b = toolButton(icon, title, () => confirmUnitAction(op, title, extra, b));
  b.dataset.action = op;
  b.dataset.affordable = String(quote.affordable);
}
function confirmUnitAction(op, title, extra = {}, anchor) {
  var _a2;
  const quote = (_a2 = selection == null ? void 0 : selection.actionQuotes) == null ? void 0 : _a2[op];
  if (quote) openSingleAction(op, title, quote, anchor, extra);
}
function openSingleAction(op, title, quote, anchor, extra = {}, refund = false) {
  if (busy || !anchor || !selection) return;
  pendingAction = { op, title, quote, anchor, extra, refund, revision: state.revision, unit: selected == null ? void 0 : selected.id, cell: selection.cell };
  const host = $("single-action"), panel = $("single-action-cost"), confirm = $("single-action-confirm");
  host.dataset.action = op;
  panel.replaceChildren();
  const funds = state.factions.find((f) => f.id === state.playerFaction).resources;
  const keys = op === "train" ? ["money", "food"] : ["money", "industry"];
  for (const key of ["money", "industry", "food"]) if (quote.cost[key] && !keys.includes(key)) keys.push(key);
  const labels = { money: "金币", industry: "工业", food: "粮食" };
  panel.setAttribute("aria-label", (refund ? "返还" : "费用") + "：" + keys.map((k) => labels[k] + quote.cost[k]).join("，"));
  panel.style.height = 56 + Math.max(0, keys.length - 2) * 21 + "px";
  for (const key of keys) {
    const row = document.createElement("div");
    row.className = "action-cost-row";
    row.dataset.resource = key;
    row.dataset.value = quote.cost[key];
    const color = refund ? "#28733b" : funds[key] < quote.cost[key] ? "#ff3200" : "#404040";
    row.append(uiImage("marker_" + key + ".png", 19.5), originalTextRenderer.element((refund ? "+" : "") + quote.cost[key], "font_text_4", color, 50, "center", { singleLine: true }));
    panel.append(row);
  }
  confirm.disabled = !quote.affordable;
  confirm.title = "确认" + title;
  confirm.setAttribute("aria-label", "确认" + title);
  host.hidden = false;
  positionSingleAction();
}
function positionSingleAction() {
  if (!pendingAction) return;
  const { anchor, revision, cell } = pendingAction;
  if (!anchor.isConnected || revision !== (state == null ? void 0 : state.revision) || cell !== (selection == null ? void 0 : selection.cell)) {
    closeSingleAction();
    return;
  }
  const host = $("single-action"), panel = $("single-action-cost"), parent = $("selection").getBoundingClientRect(), rect = anchor.getBoundingClientRect();
  if (!rect.width) {
    closeSingleAction();
    return;
  }
  const scale = rect.width / 33, left = Math.max(2, Math.min(rect.left - parent.left, parent.width - rect.width - 2, innerWidth - parent.left - rect.width - 2));
  host.style.transform = "scale(" + scale + ")";
  host.style.left = left + "px";
  host.style.top = rect.top - parent.top + "px";
  const panelLeft = Math.max(2, Math.min(parent.width - 84 * scale - 2, left - 25.5 * scale));
  panel.style.left = (panelLeft - left) / scale + "px";
}
async function submitSingleAction(pending) {
  if (!pending || busy || !pending.quote.affordable) return;
  if (pending.revision !== state.revision || pending.cell !== (selection == null ? void 0 : selection.cell) || pending.unit !== (selected == null ? void 0 : selected.id)) {
    closeSingleAction();
    notice("状态已更新，请重新选择");
    return;
  }
  try {
    await act(pending.op, { ...pending.extra, unit: pending.unit, revision: pending.revision });
    await tutorialUi("btn_done");
  } catch (error) {
    notice(error.message);
  }
}
$("single-action-confirm").onclick = async () => {
  const pending = pendingAction;
  if (!pending || busy || !pending.quote.affordable) return;
  $("single-action-confirm").disabled = true;
  if (pending.quote.warning) {
    const body = detailWindow("解散要塞", 300, 160, async () => {
      if ($("detail-confirm").disabled) return;
      $("detail-confirm").disabled = true;
      await submitSingleAction(pending);
    });
    body.className = "fort-disband-warning";
    body.append(originalTextRenderer.element(pending.quote.warning, "font_text_2_cn_hd", "#404040", 260, "center"));
    return;
  }
  await submitSingleAction(pending);
};
document.addEventListener("pointerdown", (event) => {
  if (pendingAction && !$("single-action").contains(event.target)) closeSingleAction();
}, { capture: true });
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (skillTargeting.close(true)) {
    event.preventDefault();
    return;
  }
  if (pendingAction) {
    closeSingleAction();
    event.preventDefault();
  }
});
function openRecruitment(cell) {
  var _a2, _b;
  const offers = selection.offers;
  let chosen = offers[0];
  if (!chosen) return;
  const groups = /* @__PURE__ */ new Map();
  for (const offer of offers) {
    const p = manifest.profiles[offer.profile], key = (_b = (_a2 = p.recruitGroup) != null ? _a2 : p.kind) != null ? _b : p.unitIndex;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(offer);
  }
  const body = detailWindow("recruit_label", Math.max(441, groups.size * 73 + 3), 185, () => act("recruit", { cell, offer: chosen.id }));
  const row = document.createElement("div");
  row.className = "recruit-cards";
  body.append(row);
  const details = document.createElement("div");
  details.className = "recruit-description";
  body.append(details);
  function choose(offer, b) {
    chosen = offer;
    const profile = visualProfile({ profile: offer.profile, owner: state.playerFaction }), library = profile == null ? void 0 : profile.library;
    if (library) void loadLibrary(library).catch(() => {
    });
    for (const c of row.children) c.setAttribute("aria-pressed", String(c === b));
    details.replaceChildren(abilityGrid(offer.profile));
    descriptionBox(details, profile.name, profile.description);
    const funds = state.factions.find((f) => f.id === state.playerFaction).resources;
    $("detail-confirm").disabled = ["money", "industry", "food"].some((key) => (offer.cost[key] || 0) > funds[key]);
  }
  [...groups.values()].forEach((group, index) => {
    var _a3;
    group.sort((a, b2) => manifest.profiles[a.profile].grade - manifest.profiles[b2.profile].grade);
    let grade = 0;
    function render2(b2, animate) {
      const outgoing = animate ? b2.querySelector(".unit-card") : null;
      b2.replaceChildren(unitCard(group[grade].profile, group[grade].cost));
      for (let layer = 1; layer < group.length; layer++) {
        const next = manifest.profiles[group[(grade + layer) % group.length].profile];
        const side = tintedUi("build_side.png", formationColors[next.grade], 72 - layer * 2, 3);
        side.className = "formation-layer";
        side.style.left = layer * 2 + "px";
        side.style.top = -layer * 3 + "px";
        b2.append(side);
      }
      if (outgoing) {
        outgoing.querySelectorAll(".cost-strip,.card-marker").forEach((n) => n.remove());
        outgoing.classList.add("formation-outgoing");
        outgoing.setAttribute("aria-hidden", "true");
        b2.append(outgoing);
        outgoing.animate([{ transform: "translateY(0)", opacity: 1 }, { transform: "translateY(-39px)", opacity: 0 }], { duration: 240, easing: "ease-out" }).finished.then(() => outgoing.remove());
      }
    }
    const b = button("", () => {
      const cycle = chosen === group[grade] && group.length > 1;
      if (cycle) grade = (grade + 1) % group.length;
      chosen = group[grade];
      render2(b, cycle);
      choose(chosen, b);
    }, row);
    b.dataset.tutorialId = "lbox_unit";
    b.dataset.tutorialRow = index;
    b.dataset.recruitKind = (_a3 = manifest.profiles[group[0].profile].kind) != null ? _a3 : String(manifest.profiles[group[0].profile].unitIndex);
    b.setAttribute("aria-label", visualProfile({ profile: group[0].profile, owner: state.playerFaction }).name);
    render2(b, false);
  });
  while (row.children.length < 6) {
    const empty = document.createElement("div");
    empty.className = "empty-recruit-card";
    row.append(empty);
  }
  choose(chosen, row.firstElementChild);
}
function openDefense() {
  var _a2, _b;
  const offers = [...selection.installationOffers || [], ...(selection.buildingOffers || []).map((o) => ({ ...o, building: true }))];
  if (!offers.length) return;
  let chosen = offers[0];
  const unit = selected.id, revision = state.revision, cell = selection.cell;
  const body = detailWindow(((_a2 = selection.buildingOffers) == null ? void 0 : _a2.length) ? "建造" : "defense_label", 300, 185, async () => {
    if (!chosen.quote.affordable || chosen.available === false || busy) return;
    if (revision !== state.revision || cell !== (selection == null ? void 0 : selection.cell) || unit !== (selected == null ? void 0 : selected.id)) throw new Error("状态已更新，请重新选择");
    await act(chosen.building ? "building" : "installation", { offer: chosen.id, unit, revision });
  });
  const row = document.createElement("div");
  row.className = "defense-cards" + (((_b = selection.buildingOffers) == null ? void 0 : _b.length) ? " has-buildings" : "");
  body.append(row);
  function choose(offer, b) {
    var _a3;
    chosen = offer;
    for (const c of row.children) c.setAttribute("aria-pressed", String(c === b));
    (_a3 = body.querySelector(".unit-description")) == null ? void 0 : _a3.remove();
    descriptionBox(body, manifest.strings["name_" + offer.name] || offer.name, offer.building && offer.constructionTurns > 0 ? `施工${offer.constructionTurns}个所属方回合。工兵修筑一次后即可离开；施工完成前不能招募或升级。${offer.unavailableReason || ""}` : manifest.strings["desc_" + offer.name] || "");
    $("detail-confirm").disabled = !offer.quote.affordable || offer.available === false;
  }
  const funds = state.factions.find((f) => f.id === state.playerFaction).resources;
  for (const [index, offer] of offers.entries()) {
    const b = button("", () => choose(offer, b), row);
    b.dataset.tutorialId = "lbox_defense";
    b.dataset.tutorialRow = index;
    b.setAttribute("aria-label", manifest.strings["name_" + offer.name] || offer.name);
    if (offer.building) {
      const preview = document.createElement("canvas");
      preview.width = 188;
      preview.height = 128;
      preview.style.width = "94px";
      preview.style.height = "64px";
      sprite("buildings", offer.image, 94, 64, 1.5, preview.getContext("2d"));
      b.append(preview);
    } else b.append(uiImage("build_" + { trench: "moat", fence: "fences", bunker: "bunker" }[offer.kind] + ".png", 94, 64));
    const strip = document.createElement("span");
    strip.className = "cost-strip";
    for (const key of ["money", "industry", "food"]) {
      const value = offer.quote.cost[key] || 0;
      if (key === "food" && !value) continue;
      const amount = document.createElement("span");
      amount.textContent = value;
      amount.dataset.resource = key;
      if (value > funds[key]) amount.style.color = "#ff3200";
      strip.append(uiImage("marker_" + key + ".png", 10), amount);
    }
    b.append(strip);
  }
  choose(chosen, row.firstElementChild);
}
function locateDiplomacyPort(cell, panel, wide) {
  const port = point(cell), bounds = mapBounds || manifest.maps[state.map], map = canvas.getBoundingClientRect();
  const side = wide ? port.x > (bounds.left || 0) + bounds.width / 2 ? "left" : "right" : port.y > (bounds.top || 0) + bounds.height / 2 ? "top" : "bottom";
  const offsetX = wide ? (panel.width + 16) / 2 * (side === "left" ? 1 : -1) : 0;
  const offsetY = wide ? 0 : (panel.height + 16) / 2 * (side === "top" ? 1 : -1);
  if (Glory3D.active()) {
    view.x = port.x;
    view.y = port.y;
    Glory3D.drag(offsetX, offsetY);
    clampView();
    requestRender();
    const p = Glory3D.screen(port);
    return { side, x: map.left + p.x, y: map.top + p.y };
  }
  view.x = port.x - offsetX / view.zoom;
  view.y = port.y - offsetY / view.zoom;
  clampView();
  requestRender();
  return {
    side,
    x: map.left + map.width / 2 + (port.x - view.x) * view.zoom,
    y: map.top + map.height / 2 + (port.y - view.y) * view.zoom
  };
}
function centerPlayer() {
  var _a2, _b, _c;
  if (Glory3D.active()) return Glory3D.reset();
  const unit = state.units.find((u) => u.owner === state.playerFaction);
  const cell = (_c = (_b = (_a2 = state.theater) == null ? void 0 : _a2.focus) != null ? _b : unit == null ? void 0 : unit.cell) != null ? _c : state.cells.findIndex((c) => c.owner === state.playerFaction);
  const p = point(Math.max(0, cell));
  view.x = p.x;
  view.y = p.y;
  view.zoom = Math.min(innerWidth / 568, innerHeight / 320);
  clampView();
}
function editorOverview() {
  if (Glory3D.active()) return Glory3D.reset();
  const bounds = mapBounds;
  view = { x: (bounds.left || 0) + bounds.width / 2, y: (bounds.top || 0) + bounds.height / 2, zoom: 0 };
  clampView();
  requestRender();
}
function clampView() {
  if (!state || !manifest) return;
  const bounds = mapBounds || manifest.maps[state.map];
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
  if (Glory3D.active()) return Glory3D.constrain(w, h);
  if (conquestEditor == null ? void 0 : conquestEditor.active) {
    let axis = function(value, start2, size, visible) {
      return visible >= size ? start2 + size / 2 : Math.min(start2 + size - visible / 2, Math.max(start2 + visible / 2, value));
    };
    const minimum = Math.min(w / bounds.width, h / bounds.height) * 0.94;
    view.zoom = Math.max(minimum, Math.min(3, view.zoom));
    view.x = axis(view.x, bounds.left || 0, bounds.width, w / view.zoom);
    view.y = axis(view.y, bounds.top || 0, bounds.height, h / view.zoom);
  } else view = Ew4Camera.constrain(view, { w, h }, bounds);
}
function point(cell) {
  return Ew4Battlefield.point(cell, state.width);
}
function unitPoint(unit) {
  return Ew4Battlefield.unitPoint(state, unit);
}
function mapPick(x, y) {
  if (state == null ? void 0 : state.unitLayers) {
    const p = screenToWorld(x, y);
    const grid = cellAt(x, y), center = grid >= 0 ? point(grid) : null;
    if (center && Math.hypot(p.x - center.x, p.y - center.y) <= 12) return { cell: grid };
    if (selection && Math.hypot(p.x - point(selection.cell).x, p.y - point(selection.cell).y) <= 12) return { cell: selection.cell };
    for (const id of (selection == null ? void 0 : selection.targetUnits) || []) {
      const unit2 = state.units.find((u) => u.id === id);
      if (!unit2) continue;
      const q = Ew4Battlefield.interactionPoint(state, unit2);
      if (Math.hypot(p.x - q.x, p.y - q.y) <= 18) return { cell: unit2.cell, unit: id };
    }
    const unit = Ew4Battlefield.hitAirUnit(state, p, battlefield.visibleUnitMarkers);
    if (unit) return { cell: unit.cell, unit: unit.id };
    if ((selected == null ? void 0 : selected.layer) === "air") for (const cell of (selection == null ? void 0 : selection.range) || []) {
      if (cell === selected.cell) continue;
      const q = Ew4Battlefield.movementPoint(state, selected, cell);
      if (Math.hypot(p.x - q.x, p.y - q.y) <= 18) return { cell };
    }
  }
  return { cell: cellAt(x, y) };
}
function screenToWorld(x, y) {
  if (Glory3D.active()) return Glory3D.inverse(x, y);
  return { x: (x - viewport.w / 2) / view.zoom + view.x, y: (y - viewport.h / 2) / view.zoom + view.y };
}
function cellAt(x, y) {
  if (Glory3D.active() && Glory3D.scene) return Glory3D.cell(x, y);
  const p = screenToWorld(x, y);
  const approximateRow = Math.round((p.y + 18) / 54);
  let best = -1, distance = Infinity;
  for (let r = approximateRow - 1; r <= approximateRow + 1; r++) {
    if (r < 0 || r >= state.height) continue;
    const approximateCol = Math.round((p.x - r % 2 * 32) / 64);
    for (let col = approximateCol - 1; col <= approximateCol + 1; col++) {
      if (col < 0 || col >= state.width) continue;
      const cell = r * state.width + col, q = point(cell), d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
      if (d < distance) {
        best = cell;
        distance = d;
      }
    }
  }
  return best;
}
function hex(x, y) {
  ctx.beginPath();
  for (const [dx, dy] of [[0, -36], [32, -18], [32, 18], [0, 36], [-32, 18], [-32, -18]]) {
    if (dx === 0 && dy === -36) ctx.moveTo(x + dx, y + dy);
    else ctx.lineTo(x + dx, y + dy);
  }
  ctx.closePath();
}
function sprite(atlas, name, x, y, scale = 1, draw = ctx) {
  var _a2, _b;
  let ratio = 1;
  if ((_a2 = manifest.atlases[atlas + "_hd"]) == null ? void 0 : _a2[name]) {
    atlas += "_hd";
    ratio = 2;
  }
  const s = (_b = manifest.atlases[atlas]) == null ? void 0 : _b[name], texture = image("images/" + atlas + ".png");
  ratio = Ew4Battlefield.spritePixelRatio(s, ratio);
  if (s && texture.complete && texture.naturalWidth) draw.drawImage(...Ew4Battlefield.spriteSample(texture, s, ratio, draw, scale), x - s.refx * scale / ratio, y - s.refy * scale / ratio, s.w * scale / ratio, s.h * scale / ratio);
}
const unresolved = /* @__PURE__ */ new Set();
function animation(lib, item, tick, depth = 0, draw = ctx, frameFor = null) {
  var _a2;
  if (!item || depth > 20) return;
  draw.save();
  if (depth === 0) {
    const ratio = lib.pixelRatio || 1;
    draw.scale(1 / ratio, 1 / ratio);
  }
  if (item.kind) {
    const s = lib.sprites.get(item.name + ".png");
    if (s) draw.drawImage(lib.texture, +s.x, +s.y, +s.w, +s.h, item.pivot[0], item.pivot[1], +s.w, +s.h);
    else if (!unresolved.has(item.name)) {
      unresolved.add(item.name);
      console.warn("Unresolved original sprite", item.name);
    }
  } else {
    const frame = (_a2 = frameFor == null ? void 0 : frameFor(item)) != null ? _a2 : Math.floor(tick) % item.duration;
    for (const layer of [...item.layers].reverse()) {
      let entry = layer[0];
      for (const candidate of layer) {
        if (candidate.key <= frame) entry = candidate;
        else break;
      }
      for (const [elementId, childId] of entry.indices) {
        const e = lib.elements[elementId], child = lib.items[childId];
        if (!child) continue;
        const localTick = e.playback_mode === 2 ? e.start_frame : e.playback_mode === 1 ? Math.min(e.start_frame + frame - entry.key, child.duration - 1) : e.start_frame + frame - entry.key;
        draw.save();
        draw.transform(...e.transform);
        draw.globalAlpha *= e.alpha;
        animation(lib, child, localTick, depth + 1, draw, frameFor);
        draw.restore();
      }
    }
  }
  draw.restore();
}
function drawRegionalConquest(surface, draw, definition, country) {
  const rect = surface.getBoundingClientRect();
  const ratio = settings.hd ? Math.min(window.devicePixelRatio || 1, 3) : 1;
  const width = Math.max(1, Math.round(rect.width * ratio));
  const height = Math.max(1, Math.round(rect.height * ratio));
  if (surface.width !== width || surface.height !== height) {
    surface.width = width;
    surface.height = height;
  }
  draw.setTransform(ratio, 0, 0, ratio, 0, 0);
  draw.fillStyle = "#344d63";
  draw.fillRect(0, 0, rect.width, rect.height);
  const preview = image(definition.preview);
  if (!preview.complete || !preview.naturalWidth) return;
  const sidebar = document.getElementById("country-list").getBoundingClientRect();
  const available = Math.max(1, Math.min(rect.width, sidebar.left - rect.left));
  const scale = Math.min(available / preview.naturalWidth, rect.height / preview.naturalHeight);
  const w = preview.naturalWidth * scale, h = preview.naturalHeight * scale;
  const left = (available - w) / 2, top = (rect.height - h) / 2;
  draw.drawImage(preview, left, top, w, h);
  const marker = definition.openingCapitals[country];
  if (!marker) return;
  const x = left + w * marker[0], y = top + h * marker[1];
  draw.save();
  draw.strokeStyle = "#ffe776";
  draw.lineWidth = 2.5;
  draw.shadowColor = "#332e22";
  draw.shadowBlur = 3;
  const radius = Math.max(11, 14 * scale);
  draw.beginPath();
  draw.arc(x, y, radius, 0, 2 * Math.PI);
  draw.stroke();
  draw.restore();
  const camp = definition.openingCamps && definition.openingCamps[country];
  const style = camp && Ew4MapViews.regionalCampStyle && Ew4MapViews.regionalCampStyle(baseConquest(chosenScenario), "ew4.camp." + camp);
  if (style) {
    const members = Object.entries(definition.openingCamps).filter(([, group]) => group === camp).map(([tag]) => (catalog && catalog.countries && catalog.countries[tag] || {}).name || tag);
    const label = style.label + "　" + members.join("、");
    draw.save();
    draw.font = "bold 16px sans-serif";
    const box = Math.min(available - 8, draw.measureText(label).width + 24);
    if (box > 24) {
      const x2 = (available - box) / 2, y2 = Math.max(0, rect.height - 34);
      draw.fillStyle = "rgba(27,34,40,.9)";
      draw.fillRect(x2, y2, box, 28);
      draw.fillStyle = style.ink;
      draw.textAlign = "center";
      draw.textBaseline = "middle";
      draw.fillText(label, available / 2, y2 + 14, box - 12);
    }
    draw.restore();
  }
}
function drawStrategicMap(time = performance.now()) {
  var _a2, _b;
  const surface = $("strategic-map"), draw = surface.getContext("2d"), lib = libraries.get("strategicmap");
  if (!lib || !chosenScenario) return;
  const base = baseConquest(chosenScenario), definition = manifest.strategic[base] || {};
  if (regionalSelection) return regionalSelection.draw(draw, settings.hd, chosenCountry, time, animation);
  if (definition.openingCapitals) return drawRegionalConquest(surface, draw, definition, chosenCountry);
  if (definition.preview) {
    const rect2 = surface.getBoundingClientRect(), ratio2 = settings.hd ? Math.min(devicePixelRatio || 1, 3) : 1;
    surface.width = Math.max(1, Math.round(rect2.width * ratio2));
    surface.height = Math.max(1, Math.round(rect2.height * ratio2));
    draw.setTransform(ratio2, 0, 0, ratio2, 0, 0);
    draw.clearRect(0, 0, rect2.width, rect2.height);
    const preview = image(definition.preview), width2 = rect2.width - 158;
    if (preview.complete && preview.naturalWidth) {
      const scale2 = Math.min(width2 / preview.naturalWidth, rect2.height / preview.naturalHeight);
      const w = preview.naturalWidth * scale2, h = preview.naturalHeight * scale2;
      draw.drawImage(preview, (width2 - w) / 2, (rect2.height - h) / 2, w, h);
    }
    return;
  }
  const textureScale = ((_a2 = manifest.uiOverrides) == null ? void 0 : _a2.strategic) || definition.background ? 1 : 0.8;
  const logicalWidth = surface.clientWidth, logicalHeight = surface.clientHeight;
  const mapWidth = logicalWidth - 158, texture = menuArt.strategicTexture(definition);
  const scale = Math.max(
    Number(definition.scale || 1) * 0.92,
    ((_b = manifest.uiOverrides) == null ? void 0 : _b.strategic) || definition.background ? 0 : Math.max(mapWidth / (texture.image.naturalWidth / texture.ratio * textureScale), logicalHeight / ((texture.height || texture.image.naturalHeight / texture.ratio) * textureScale))
  );
  const camera = menuArt.strategicCamera(definition, scale, textureScale, mapWidth, logicalHeight);
  const rect = surface.getBoundingClientRect(), ratio = settings.hd ? Math.min(devicePixelRatio || 1, 3) : 1;
  const width = Math.max(1, Math.round(rect.width * ratio)), height = Math.max(1, Math.round(rect.height * ratio));
  if (surface.width !== width || surface.height !== height) {
    surface.width = width;
    surface.height = height;
  }
  draw.setTransform(surface.width / logicalWidth, 0, 0, surface.height / logicalHeight, 0, 0);
  draw.clearRect(0, 0, logicalWidth, logicalHeight);
  draw.save();
  menuArt.drawStrategic(draw, definition, scale, camera.x, camera.y, textureScale);
  draw.translate(camera.x, camera.y);
  draw.scale(scale, scale);
  const strategic = lib.byName.get(definition.name || "conquest " + base.slice(8));
  if (strategic) animation(lib, strategic, menus.strategicTick(lib, time), 0, draw);
  draw.restore();
}
function render(time, forceBattlefield = false) {
  var _a2, _b, _c, _d;
  const diagnosticStarted = (movementDiagnostics == null ? void 0 : movementDiagnostics.session) ? performance.now() : null;
  renderRequest = 0;
  if (document.hidden || !appVisible) return;
  if ((state == null ? void 0 : state.story) && !stageIntroOpen && !forceBattlefield) return;
  const touch = (navigator.maxTouchPoints || 0) > 0 || matchMedia("(pointer: coarse)").matches;
  const active = pointers.size || time < cameraInputUntil || motions.size || arrivals.size || deaths.size || combatMotions.size || (effects == null ? void 0 : effects.instances.length) || (damageNumbers == null ? void 0 : damageNumbers.instances.length);
  const interval = Glory3D.active() && !active ? 1e3 / 24 : touch && !active ? 1e3 / 30 : 0;
  if (!forceBattlefield && !renderDirty && time - lastRenderTime < interval - 0.75) {
    renderRequest = requestAnimationFrame(render);
    return;
  }
  lastRenderTime = interval > 0 && Number.isFinite(lastRenderTime) && !renderDirty && !forceBattlefield ? lastRenderTime + Math.max(1, Math.floor((time - lastRenderTime + 0.75) / interval)) * interval : time;
  renderDirty = false;
  const playVisible = state && !$("play").hidden;
  const menuVisible = !$("menu").hidden;
  if (playVisible && !(conquestEditor == null ? void 0 : conquestEditor.active)) turnUi.tick();
  const diplomacyModal = $("diplomacy-modal");
  const stillDialogue = playVisible && Glory3D.active() && Glory3D.rendered && !$("dialogue").hidden && battlefield.state === state && !playerOrders.size && !motions.size && !deaths.size && !arrivals.size;
  const covered = stillDialogue || ["pause", "settings", "detail-modal", "mod-manager", "loading-screen"].some((id) => !$(id).hidden) || !diplomacyModal.hidden && !diplomacyModal.hasAttribute("data-port-dock");
  const animated = menuVisible && (!$("campaign-screen").hidden || !$("countries").hidden) || playVisible && !covered && !fastSkipping() && !(conquestEditor == null ? void 0 : conquestEditor.simulating) && (battlefield.animated || motions.size || arrivals.size || deaths.size || combatMotions.size || (effects == null ? void 0 : effects.instances.length) || (damageNumbers == null ? void 0 : damageNumbers.instances.length) || selection);
  if (animated) renderRequest = requestAnimationFrame(render);
  if (manifest && menuVisible) menus.draw(time);
  positionSingleAction();
  if (tutorial) positionTutorial();
  if (!aiControl.mode && ((_a2 = tutorial == null ? void 0 : tutorial.wait) == null ? void 0 : _a2.name) === "wait action" && !busy && !aiRunning) tutorial.notify({ type: "action" }).catch((e) => notice(e.message));
  if (!$("countries").hidden && !$("menu").hidden) drawStrategicMap(time);
  if (!playVisible || fastSkipping()) return;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const dpr = Ew4RenderBudget.ratio(w, h, settings.hd);
  if (Glory3D.active()) {
    if (covered && !stageIntroOpen && viewport.w === w && viewport.h === h && !forceBattlefield && !battlefieldNeedsFrame) return;
    if (Glory3D.frame(w, h, dpr, time)) return;
  }
  Glory3D.visibility(false);
  const resized = canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr) || viewport.w !== w || viewport.h !== h || viewport.dpr !== dpr;
  if (covered && !stageIntroOpen && !resized && !forceBattlefield && !battlefieldNeedsFrame) return;
  if (!ctx) {
    try {
      ctx = Ew4Pixi.createContext(canvas, () => {
        battlefield.invalidateGround();
        battlefieldNeedsFrame = true;
        requestRender();
      });
      if (canvas !== ctx.canvas) {
        canvas = ctx.canvas;
        bindMapInput();
      }
    } catch (error) {
      notice("绘图初始化失败：" + error.message);
      suspendRendering();
      return;
    }
  }
  const diagnosticQuads = (_c = (_b = ctx.stats) == null ? void 0 : _b.quads) != null ? _c : 0;
  ctx.diagnosticsEnabled = !!(movementDiagnostics == null ? void 0 : movementDiagnostics.session);
  if (!ctx.begin(Math.round(w * dpr), Math.round(h * dpr))) return;
  Ew4Battlefield.advanceMotions(motions, time);
  viewport = { w, h, dpr };
  updateAiCamera(time);
  clampView();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#688e91";
  ctx.fillRect(0, 0, w, h);
  ctx.translate(w / 2, h / 2);
  ctx.scale(view.zoom, view.zoom);
  ctx.translate(-view.x, -view.y);
  const min = screenToWorld(0, 0), max = screenToWorld(w, h);
  const pending = (pendingSelection == null ? void 0 : pendingSelection.state) === state && !aiControl.mode ? pendingSelection : null;
  const nativeDetail = Math.max(1, Math.min(w / 568, h / 320, 3));
  const detail = (conquestEditor == null ? void 0 : conquestEditor.active) ? Math.min(nativeDetail, Math.max(0.44, view.zoom * 1.8)) : nativeDetail;
  battlefield.frame({
    draw: ctx,
    state,
    map: manifest.maps[state.map],
    visibleRect: { left: min.x, top: min.y, width: max.x - min.x, height: max.y - min.y },
    zoom: view.zoom,
    detailScale: detail,
    showGrid: showGrid || !!(conquestEditor == null ? void 0 : conquestEditor.active),
    selection: (conquestEditor == null ? void 0 : conquestEditor.active) && conquestEditor.cell != null ? { cell: conquestEditor.cell } : pending ? null : selection,
    pendingSelection: pending,
    selected,
    selectedAt,
    motions,
    facings,
    arrivals,
    arrivalSpeed: Math.sqrt(settings.speed),
    recruitSpeed: Ew4Battlefield.recruitSpeed(settings.speed, aiRunning),
    deaths,
    combatMotions,
    tutorialCell: !aiControl.mode && ((_d = tutorial == null ? void 0 : tutorial.wait) == null ? void 0 : _d.name) === "wait area" ? Number(tutorial.wait.id) : null,
    aiOverlay: aiControl.overlay()
  }, time);
  if (conquestEditor == null ? void 0 : conquestEditor.campaign) conquestEditor.paintSelection(ctx, view.zoom);
  effects == null ? void 0 : effects.frame(ctx, time, "foreground", battlefield.visibleRect);
  damageNumbers == null ? void 0 : damageNumbers.frame(ctx, time, battlefield.visibleRect);
  ctx.end();
  sceneResources.endFrame();
  if (diagnosticStarted !== null) movementDiagnostics.renderFrame(time, performance.now() - diagnosticStarted, ctx, battlefield, canvas, diagnosticQuads);
  if ((movementDiagnostics == null ? void 0 : movementDiagnostics.session) && !covered) movementDiagnostics.frame(selection, motions, time, ctx, canvas, combatMotions);
  battlefieldNeedsFrame = false;
  if (!animated && battlefield.animated && !(conquestEditor == null ? void 0 : conquestEditor.simulating)) requestRender();
}
async function tutorialUi(id, row = -1) {
  if (id) await (tutorial == null ? void 0 : tutorial.notify({ type: "ui", id, row }));
}
async function beginTutorial(checkpoint) {
  var _a2;
  if (state == null ? void 0 : state.story) {
    pendingStoryTutorial = { checkpoint };
    return;
  }
  $("tutorial-talk").hidden = true;
  $("tutorial-focus").hidden = true;
  tutorialRect = null;
  const source = (_a2 = manifest.tutorials) == null ? void 0 : _a2[state.scenario];
  if (!source) {
    tutorial = null;
    return;
  }
  tutorial = new Ew4Tutorial.Runner(source, async (command) => {
    const cell = Number(command.id);
    requestRender();
    switch (command.name) {
      case "rand seed":
        break;
      case "show text":
        $("tutorial-text").replaceChildren(originalTextRenderer.element(manifest.strings["desc_tutorials_word_" + command.id] || "", "font_text_1_cn_hd", "#404040", 216));
        $("tutorial-speaker").replaceChildren(originalTextRenderer.element(manifest.strings.name_Napoleon || "拿破仑", "font_text_2_cn_hd", "#646464"));
        $("tutorial-portrait").src = menus.portrait("Napoleon.png").src;
        $("tutorial-talk").hidden = false;
        break;
      case "hide text":
        $("tutorial-talk").hidden = true;
        break;
      case "moveto area": {
        const p = point(cell);
        view.x = p.x;
        view.y = p.y;
        clampView();
        break;
      }
      case "sel area":
        await selectCell(cell);
        break;
      case "unsel area":
        selected = void 0;
        selection = void 0;
        $("selection").hidden = true;
        break;
      case "draw rect":
      case "draw ui rect":
        tutorialRect = command;
        positionTutorial();
        break;
      case "clear rect":
        tutorialRect = null;
        $("tutorial-focus").hidden = true;
        break;
      case "exit":
        await showMain();
        break;
      default:
        throw Error("Unknown tutorial command " + command.name);
    }
  });
  await tutorial.begin(checkpoint);
}
function positionTutorial() {
  const focus = $("tutorial-focus");
  if (aiControl.mode || !tutorialRect || !state || !$("pause").hidden || !$("settings").hidden || !$("loading-screen").hidden) {
    focus.hidden = true;
    return;
  }
  const command = tutorialRect;
  let rect, target, scale = Number(getComputedStyle(document.documentElement).getPropertyValue("--battle-scale")) || 1;
  if (command.name === "draw rect") {
    if ($("play").hidden || !$("detail-modal").hidden) {
      focus.hidden = true;
      return;
    }
    const world = point(Number(command.id)), bounds = canvas.getBoundingClientRect();
    const p = Glory3D.active() ? Glory3D.project(world) : world;
    rect = Ew4Tutorial.frame({
      left: bounds.left + (p.x - view.x + Number(command.x || 0)) * view.zoom + viewport.w / 2,
      top: bounds.top + (p.y - view.y + Number(command.y || 0)) * view.zoom + viewport.h / 2,
      width: Number(command.w) * view.zoom,
      height: Number(command.h) * view.zoom
    }, {}, scale);
  } else {
    const controls = { group_res: "#resources", group_incom: "#terrain-info", btn_next: "#end-turn", btn_undo: "#undo-move", winbtn_close: "#close-detail", winbtn_ok: "#detail-confirm", btn_done: pendingAction ? "#single-action-confirm" : "#detail-confirm", winbtn_back: "#hq-back", grid_general: "#hq-roster", lbox_unit: ".recruit-cards>button", lbox_defense: ".defense-cards>button" };
    const selector = controls[command.string] || '[data-tutorial-id="' + command.string + '"]';
    let candidates = [...document.querySelectorAll(selector)].filter((e) => e.getClientRects().length);
    const rowTarget = command.row === void 0 ? null : candidates.find((e) => e.dataset.tutorialRow === String(command.row));
    if (candidates.length === 1 && command.row !== void 0 && (candidates[0].classList.contains("native-list") || command.string === "grid_general"))
      candidates = [...candidates[0].children];
    target = rowTarget || candidates[command.row === void 0 ? 0 : Number(command.row)];
    if (target && target.getClientRects().length) {
      const bounds = target.getBoundingClientRect();
      scale = target.offsetWidth ? bounds.width / target.offsetWidth : scale;
      rect = Ew4Tutorial.frame(bounds, command, scale);
    }
  }
  focus.hidden = !rect;
  if (!rect) return;
  const hand = Ew4Tutorial.pointer(rect, scale, innerWidth, innerHeight);
  Object.assign(focus.style, { left: rect.left + "px", top: rect.top + "px", width: rect.width + "px", height: rect.height + "px" });
  for (const [name, value] of Object.entries({ left: hand.left - rect.left, top: hand.top - rect.top, width: hand.width, height: hand.height, travel: hand.travel }))
    focus.style.setProperty("--tutorial-hand-" + name, value + "px");
  focus.style.setProperty("--tutorial-hand-flip", hand.flip);
  focus.style.setProperty("--tutorial-frame-width", Math.max(1, 2 * scale) + "px");
}
let tutorialTouchTime = -Infinity;
document.addEventListener("pointerup", (event) => {
  var _a2;
  if (aiControl.mode || !tutorial || $("play").hidden || !$("pause").hidden || ((_a2 = tutorial.wait) == null ? void 0 : _a2.name) !== "wait touch") return;
  tutorialTouchTime = performance.now();
  event.preventDefault();
  event.stopPropagation();
  tutorial.notify({ type: "touch" }).catch((e) => notice(e.message));
  pointers.clear();
  dragged = true;
}, true);
document.addEventListener("click", (event) => {
  if (performance.now() - tutorialTouchTime < 350) {
    event.preventDefault();
    event.stopPropagation();
  }
}, true);
let pointers = /* @__PURE__ */ new Map(), dragged = false, lastDistance = 0;
function mapInputBlocked() {
  if (conquestEditor == null ? void 0 : conquestEditor.active) return conquestEditor.blockMap || $("play").hidden;
  return sessionTransition || stageIntroOpen || turnUi.open || fastSkipping() || followingAi() || $("play").hidden || [...document.querySelectorAll(".modal")].some((modal) => !modal.hidden && modal.getClientRects().length > 0);
}
function resetMapGesture() {
  var _a2;
  for (const id of pointers.keys()) if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  pointers.clear();
  dragged = true;
  lastDistance = 0;
  if (((_a2 = aiControl.pointers) == null ? void 0 : _a2.size) || aiControl.gesture || aiControl.box && !aiControl.box.hidden) aiControl.resetGesture();
}
for (const event of ["pointerdown", "pointerup", "click", "wheel"]) document.addEventListener(event, (e) => {
  if (event === "pointerdown" && e.target !== canvas) resetMapGesture();
  if (fastSkipping() && !e.target.closest("#menu-button,#auto-battle-button,#auto-battle-modal,#skip-ai,#pause,#settings,#movement-diagnostics-modal")) {
    resetMapGesture();
    e.preventDefault();
    e.stopImmediatePropagation();
  }
}, { capture: true, passive: false });
window.addEventListener("blur", resetMapGesture);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) resetMapGesture();
});
function bindMapInput() {
  canvas.addEventListener("pointerdown", (e) => {
    if (mapInputBlocked()) {
      resetMapGesture();
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    if ((conquestEditor == null ? void 0 : conquestEditor.campaign) && conquestEditor.brushInput("down", e, () => cellAt(e.clientX, e.clientY))) return;
    if (aiControl.input("down", e)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY });
    if (pointers.size === 1) dragged = false;
    else {
      dragged = true;
      lastDistance = 0;
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (mapInputBlocked()) {
      resetMapGesture();
      return;
    }
    if ((conquestEditor == null ? void 0 : conquestEditor.campaign) && conquestEditor.brushInput("move", e, () => cellAt(e.clientX, e.clientY))) return;
    if (aiControl.input("move", e)) return;
    const last = pointers.get(e.pointerId);
    if (!last) return;
    cameraInputUntil = performance.now() + 120;
    const dx = e.clientX - last.x, dy = e.clientY - last.y;
    pointers.set(e.pointerId, { ...last, x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      if (Glory3D.active()) Glory3D.drag(dx, dy);
      else {
        view.x -= dx / view.zoom;
        view.y -= dy / view.zoom;
      }
      clampView();
      if (Math.hypot(e.clientX - last.startX, e.clientY - last.startY) > 4) dragged = true;
    } else {
      const [a, b] = [...pointers.values()], distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (lastDistance) zoom(distance / lastDistance, (a.x + b.x) / 2, (a.y + b.y) / 2);
      lastDistance = distance;
    }
  });
  canvas.addEventListener("pointerup", (e) => {
    if (mapInputBlocked()) {
      resetMapGesture();
      return;
    }
    if ((conquestEditor == null ? void 0 : conquestEditor.campaign) && conquestEditor.brushInput("up", e, () => cellAt(e.clientX, e.clientY))) return;
    if (aiControl.input("up", e)) return;
    const pressed = pointers.has(e.pointerId);
    pointers.delete(e.pointerId);
    if (!pressed || dragged || pointers.size) return;
    if (skillTargeting.current() && skillTargeting.tap(cellAt(e.clientX, e.clientY), screenToWorld(e.clientX, e.clientY))) return;
    const touchStarted = (movementDiagnostics == null ? void 0 : movementDiagnostics.session) ? performance.now() : null;
    const hit = mapPick(e.clientX, e.clientY);
    if (conquestEditor == null ? void 0 : conquestEditor.active) {
      conquestEditor.select(hit.cell, hit.unit);
      requestRender();
      return;
    }
    selectCell(hit.cell, false, false, hit.unit, null, touchStarted).catch((error) => notice(error.message));
  });
  canvas.addEventListener("pointercancel", (e) => {
    var _a2;
    (_a2 = conquestEditor == null ? void 0 : conquestEditor.cancelBrush) == null ? void 0 : _a2.call(conquestEditor);
    aiControl.input("cancel", e);
    pointers.delete(e.pointerId);
    dragged = true;
  });
  canvas.addEventListener("lostpointercapture", (e) => {
    pointers.delete(e.pointerId);
    dragged = true;
    lastDistance = 0;
  });
  canvas.addEventListener("contextmenu", (e) => {
    if (aiControl.mode) e.preventDefault();
  });
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    if (!mapInputBlocked()) zoom(Math.exp(-e.deltaY * 1e-3), e.clientX, e.clientY);
  }, { passive: false });
}
bindMapInput();
function zoom(factor, x = viewport.w / 2, y = viewport.h / 2) {
  cameraInputUntil = performance.now() + 120;
  const before = screenToWorld(x, y);
  view.zoom *= factor;
  clampView();
  const after = screenToWorld(x, y);
  view.x += before.x - after.x;
  view.y += before.y - after.y;
  clampView();
}
async function openMenuMode(button2, editorPage = false) {
  if (!startupReady) return;
  mode = Number(button2.dataset.mode);
  if (mode === 4) {
    menus.tutorialMenu();
    return;
  }
  await menus.transitionPage(async () => {
    if (mode === 2) {
      await refreshConquests();
      if (editorPage) conquestPage = Math.max(0, conquestPages.pages.findIndex((page) => page.slots.some((slot) => slot == null ? void 0 : slot.editor)));
    }
    $("main-menu").hidden = true;
    $("scenario-menu").hidden = false;
    $("countries").hidden = true;
    $("conquest-pagination").hidden = mode !== 2;
    $("scenario-menu").classList.toggle("campaign-mode", mode === 1);
    menuArt.apply(mode);
    $("mode-title").replaceChildren(labelImage(button2.dataset.label, button2.getAttribute("aria-label"), $("mode-title")));
    if (!await menus.open(mode)) scenarioList();
    else if (mode === 1) mountCampaignEditor();
  });
}
document.querySelectorAll("[data-mode]").forEach((button2) => button2.onclick = () => openMenuMode(button2));
$("conquest-prev").onclick = () => turnConquestPage(-1);
$("conquest-next").onclick = () => turnConquestPage(1);
$("cancel-country").onclick = () => menus.transitionPage(() => {
  cancelBattlePreload();
  $("countries").hidden = true;
});
$("confirm-country").onclick = () => {
  if (chosenScenario && chosenCountry && !busy) start(chosenScenario, chosenCountry).catch((e) => notice(e.message));
};
$("menu-back").onclick = showMain;
$("headquarters").onclick = () => {
  if (startupReady) menus.headquarters().catch((e) => notice(e.message));
};
const languageControls = [["city-language", "cityLanguage", "城市名称"], ["geographic-language", "geographicLanguage", "地理名称"]];
for (const [id, key, title] of languageControls) {
  const row = document.createElement("div");
  row.className = "setting-row language-row " + id;
  const caption = document.createElement("span");
  caption.textContent = title;
  row.append(caption);
  const choice = button("", async () => {
    choice.disabled = true;
    try {
      const language = settings[key] === "zh" ? "en" : "zh";
      if (state) await prepareMapFonts(state, { ...settings, [key]: language });
      settings[key] = language;
      syncLanguages();
      if (key === "cityLanguage") battlefield.cityLabels.clear();
      else battlefield.mapLabels.clear();
      persistSettings();
    } finally {
      choice.disabled = false;
    }
  }, row);
  choice.id = id;
  choice.title = title + "语言";
  $("settings-content").append(row);
}
function syncLanguages() {
  for (const [id, key, title] of languageControls) {
    const choice = $(id), text = settings[key] === "zh" ? "中文" : "English";
    choice.setAttribute("aria-label", title + "：" + text);
    choice.dataset.language = settings[key];
    if (originalTextRenderer) choice.replaceChildren(originalTextRenderer.element(text, "font_text_2_cn_hd", "#404040"));
    else choice.textContent = text;
  }
}
function openSettings() {
  for (const [id, key] of [["music-volume", "music"], ["sound-volume", "sound"], ["game-speed", "speed"], ["screen-size", "screen"]]) $(id).value = settings[key];
  syncLanguages();
  $("hd-mode").checked = settings.hd;
  $("show-grid").checked = showGrid;
  $("skip-turn-fast").checked = settings.autoTurnFast;
  $("follow-ai").checked = settings.followAi;
  const local = $("local-multiplayer-mode"), inGame = !$("play").hidden;
  local.disabled = inGame;
  local.checked = inGame ? !!(state == null ? void 0 : state.localMultiplayer) : !!settings.localMultiplayer;
  const opening = $("settings").hidden;
  $("settings").hidden = false;
  if (opening) popupOpen($("settings").firstElementChild);
}
$("main-settings").onclick = () => {
  if (startupReady) openSettings();
};
$("pause-settings").onclick = openSettings;
$("close-settings").onclick = () => $("settings").hidden = true;
$("confirm-settings").onclick = () => $("settings").hidden = true;
for (const [id, key] of [["music-volume", "music"], ["sound-volume", "sound"], ["game-speed", "speed"], ["screen-size", "screen"], ["event-size", "eventSize"]]) $(id).oninput = (e) => {
  settings[key] = Number(e.target.value);
  if (key === "music") music == null ? void 0 : music.activate(true);
  persistSettings();
  sizeUi();
};
$("hd-mode").onchange = (e) => {
  settings.hd = e.target.checked;
  persistSettings();
};
for (const [id, key] of [["skip-turn-fast", "autoTurnFast"], ["follow-ai", "followAi"]]) $(id).onchange = (e) => {
  settings[key] = e.target.checked;
  persistSettings();
  if (key === "autoTurnFast" && aiRunning) skipAi = settings.autoTurnFast;
  if (fastSkipping()) {
    clearAiPresentation();
    aiFocus = null;
  }
  if (key === "followAi") {
    aiFocus = null;
    pointers.clear();
  }
  if (state) refreshHud();
  requestRender();
};
$("local-multiplayer-mode").onchange = (e) => {
  if (!$("play").hidden) {
    e.target.checked = !!(state == null ? void 0 : state.localMultiplayer);
    return;
  }
  settings.localMultiplayer = e.target.checked;
  persistSettings();
};
function persistSettings() {
  try {
    localStorage.setItem("ew4.settings", JSON.stringify(settings));
    return true;
  } catch (_) {
    return false;
  }
}
Ew4UiSizes.mount({ settings, apply: () => {
  sizeUi();
  requestRender();
}, persist: persistSettings });
$("close-detail").onclick = async () => {
  closeDetail();
  await tutorialUi("winbtn_close");
};
$("show-grid").onchange = (e) => {
  showGrid = e.target.checked;
  try {
    localStorage.setItem("ew4.showGrid", String(showGrid));
  } catch (_) {
    notice("无法保存设定");
  }
};
$("menu-button").onclick = () => {
  resetMapGesture();
  skillTargeting.close();
  mapViews.close();
  aiControl.openPause();
};
$("resume").onclick = () => {
  $("pause").hidden = true;
  if (!busy) runAi().catch((e) => notice(e.message));
};
$("end-turn").onclick = () => turnUi.confirmEnd();
$("undo-move").onclick = () => {
  if (!selected || !(selection == null ? void 0 : selection.undo) || $("undo-move").disabled) return;
  return act("undo", { unit: selected.id }).then(() => tutorialUi("btn_undo")).catch((e) => notice(e.message));
};
$("next-unit").onclick = () => findNextUnit().catch((e) => notice(e.message));
$("skip-ai").onclick = () => {
  if (!aiRunning || !aiCanContinue(state) || skipAi) return;
  skipAi = true;
  clearAiPresentation();
  aiFocus = null;
  refreshHud();
  requestRender();
};
$("dialogue").onclick = () => {
  if ($("dialogue").hidden || $("dialogue-ok").disabled || !$("pause").hidden || !$("settings").hidden || (state == null ? void 0 : state.scenarioPopup)) return;
  act("dialogue").catch((e) => notice(e.message));
};
$("save").onclick = () => {
  if (busy || aiRunning || sessionTransition) {
    notice("请等待当前行动完成后再保存");
    return;
  }
  if (state) return menus.saveMenu(true, state.theater ? 5 : catalog.scenarios.find((s) => s.id === state.scenario).mode, tutorial == null ? void 0 : tutorial.checkpoint()).catch((e) => notice(e.message));
};
async function load(slot = 0, saveMode = mode) {
  if (busy) return;
  busy = true;
  playerOrders.skip();
  try {
    await withLoading(async () => {
      tutorial = null;
      stageIntroOpen = false;
      stageIntroPending = false;
      await installState(await rpc("load", { slot, mode: saveMode }), true);
      $("detail-modal").hidden = true;
      showStageIntro();
      await beginTutorial(state.tutorialCheckpoint);
    });
  } catch (e) {
    notice(e.message);
  } finally {
    busy = false;
    if (state) {
      refreshHud();
      await runAi();
    }
  }
}
$("continue").onclick = () => {
  var _a2;
  return menus.saveMenu(false, mode === 2 && ((_a2 = conquestPages.pages[conquestPage]) == null ? void 0 : _a2.id) === "theater1805" ? 5 : mode).catch((e) => notice(e.message));
};
$("restart").onclick = async () => {
  var _a2, _b, _c, _d, _e;
  if (!state || sessionTransition) return;
  if (busy && !aiRunning) {
    notice("请等待当前行动完成");
    return;
  }
  sessionTransition = true;
  playerOrders.skip();
  const scenario = (_a2 = state.customScenario) != null ? _a2 : state.scenario, country = ((_b = catalog.scenarios.find((s) => s.id === scenario)) == null ? void 0 : _b.mode) === 2 ? (_c = state.startCountry) != null ? _c : state.factions.find((f) => f.id === state.playerFaction).country : null;
  const players = (_e = (_d = state.localMultiplayer) == null ? void 0 : _d.humanFactions) != null ? _e : null;
  try {
    await stopAi();
    await start(scenario, country, players);
  } catch (e) {
    notice(e.message);
  } finally {
    sessionTransition = false;
  }
};
$("return-menu").onclick = () => {
  if (busy && !aiRunning) {
    notice("请等待当前行动完成");
    return;
  }
  return showMain();
};
const commanderRecords = new Ew4CommanderRecords(rpc, (name) => menus.portrait(name));
window.ew4Back = () => {
  var _a2;
  if (movementDiagnostics && !movementDiagnostics.modal.hidden) {
    movementDiagnostics.close();
    return "handled";
  }
  if (commanderRecords.close()) return "handled";
  if ((_a2 = window.ew4SaveManagerBack) == null ? void 0 : _a2.call(window)) return "handled";
  if (skillTargeting.close(true)) return "handled";
  if (diplomacyUi.back()) return "handled";
  if (aiControl.closeMission(true)) return "handled";
  if (!storyPlayer.host.hidden) {
    storyPlayer.back();
    return "handled";
  }
  if (mapViews.close()) return "handled";
  if (pendingAction) {
    closeSingleAction();
    return "handled";
  }
  if (!$("portrait-gallery").hidden) {
    window.ew4Portraits.close();
    return "handled";
  }
  if (!$("item-gallery").hidden) {
    window.ew4ItemTextures.close();
    return "handled";
  }
  const visible = (id) => !$(id).hidden;
  const modal = document.querySelector("dialog[open]");
  if (modal) {
    modal.close();
    return "handled";
  }
  for (const [panel, close] of [["settings", "close-settings"], ["detail-modal", "close-detail"], ["mod-manager", "mod-close"]]) {
    if (visible(panel)) {
      $(close).click();
      return "handled";
    }
  }
  if (autoBattle.opened) {
    autoBattle.close();
    return "handled";
  }
  if (visible("loading-screen")) return "handled";
  if (visible("hq-screen")) {
    $("hq-back").click();
    return "handled";
  }
  if (visible("play")) {
    $(visible("pause") ? "resume" : "menu-button").click();
    return "handled";
  }
  if (visible("campaign-screen")) {
    $("campaign-back").click();
    return "handled";
  }
  if (visible("countries")) {
    $("cancel-country").click();
    return "handled";
  }
  const preview = document.querySelector(".chapter-preview");
  if (preview) {
    preview.remove();
    return "handled";
  }
  if (visible("scenario-menu")) {
    $("menu-back").click();
    return "handled";
  }
  return visible("main-menu") ? "exit" : "handled";
};
window.addEventListener("resize", () => {
  sizeUi();
  requestRender();
});
sizeUi();
function startupStatus() {
  if (Ew4Startup.failed) return;
  const failures = Ew4OriginalUI.fontStatus.failures;
  $("startup-status").hidden = startupRunning || !startupError && !failures.length;
  $("startup-message").textContent = startupRunning ? "正在载入…" : startupError || (failures.length ? "字体载入失败，已使用内置备用字体：\n" + failures.map((face) => face.file + "：" + face.message).join("\n") : "");
  $("startup-retry").hidden = startupRunning || !startupError && !failures.length;
  sizeUi();
}
async function startupJson(url) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw Error("资源载入失败：" + url + " (" + response.status + ")");
  return response.json();
}
async function initializeClient() {
  var _a2, _b, _c;
  if (startupRunning) return;
  startupRunning = true;
  startupError = "";
  startupStatus();
  document.querySelectorAll(".main-entry").forEach((button2) => button2.disabled = true);
  $("continue").disabled = true;
  try {
    Ew4Startup.pending("游戏目录与资源索引");
    const [c, m, names, fx, pages, visuals, presentation, musicConfiguration, audioConfiguration] = await Promise.all([rpc("catalog"), startupJson("/content/manifest.json"), startupJson("city-names.json"), startupJson("/content/effects.json"), startupJson("conquest-pages.json"), startupJson("/content/unit-visuals.json"), startupJson("/content/presentation.json"), startupJson("/content/music.json"), startupJson("/content/audio.json")]);
    music == null ? void 0 : music.dispose();
    music = new Ew4Music.Player(musicConfiguration, () => settings.music);
    music.setVisible(appVisible);
    Ew4Startup.pending("内置字库");
    const text = new Ew4OriginalUI.TextRenderer(m);
    await text.prepare();
    Ew4Startup.pending("菜单图像");
    (_a2 = window.ew4UiSkin) == null ? void 0 : _a2.dispose();
    const art = new Ew4MenuArt.MenuArt({ manifest: m, image });
    await art.prepare();
    (_b = window.ew4UiSkin) == null ? void 0 : _b.dispose();
    catalog = c;
    manifest = m;
    cityNames = names;
    templatePages = conquestPages = pages;
    menuArt = art;
    await window.ew4Portraits.refresh().catch((error) => notice("头像图库暂不可用：" + error.message));
    await window.ew4ItemTextures.refresh().catch((error) => notice("物品图库暂不可用：" + error.message));
    window.ew4UiSkin = new Ew4UiPresentation.Skin(m);
    window.ew4UiSkin.apply();
    const buildInfo = await startupJson("/build-info.json");
    performanceLog.build = buildInfo.source.slice(0, 12) + "/" + (c.build || "unknown").slice(0, 8) + "/" + (c.buildVariant || "unknown");
    (_c = fx.elements) != null ? _c : fx.elements = presentation.elements;
    fx.sounds = [.../* @__PURE__ */ new Set([...fx.sounds, ...presentation.sounds])];
    effects == null ? void 0 : effects.dispose();
    effects = new Ew4Effects.Effects({ image, sprite, animation, libraries, get manifest() {
      return manifest;
    }, volume: () => settings.sound, audio: audioConfiguration }, fx, visuals);
    effects.setVisible(appVisible && !document.hidden);
    await effects.preloadSounds(presentation.sounds);
    Ew4Startup.pending("战斗图像与界面");
    const fightFont = "font_fight_num_hd";
    const [fightFonts, fightSheet] = await Promise.all([
      startupJson("/content/fight-font.json"),
      loadImage("images/" + fightFont + ".png"),
      Ew4OriginalUI.prepareText("-0123456789"),
      loadImage("images/eff.png"),
      ...resourceHud.map(({ row }) => row.querySelector("img").decode())
    ]);
    if (Ew4Startup.failed) return;
    originalTextRenderer = text;
    damageNumbers = new Ew4Effects.DamageNumbers(manifest.fonts[fightFont] || fightFonts[fightFont], fightSheet);
    originalLabels();
    await showMain();
    startupReady = true;
    Ew4Startup.ready();
    document.querySelectorAll(".main-entry").forEach((button2) => button2.disabled = false);
    $("continue").disabled = false;
    const launchParams = new URLSearchParams(location.search), commanderPreview = launchParams.get("commander");
    Glory3D.ready();
    if (/^\d+$/.test(commanderPreview || "")) {
      await menus.headquarters();
      const definition = menus.data.definitions.find((d) => d.legacyId === Number(commanderPreview) && d.recruitable);
      if (definition) menus.commanderInfo(definition, menus.data.roster.find((c2) => c2.definitionId === definition.id));
    } else if (launchParams.get("editor") === "campaign") {
      try {
        await openMenuMode(document.querySelector('[data-mode="1"]'));
        await openConquestEditor(true);
      } catch (error) {
        notice(error.message);
      }
    } else if (launchParams.get("editor") === "1") {
      try {
        await openMenuMode(document.querySelector('[data-mode="2"]'), true);
        await openConquestEditor();
        if (conquestEditor == null ? void 0 : conquestEditor.dialog) {
          document.title = editorPageTitle;
          conquestEditor.dialog.addEventListener("close", () => {
            if (!conquestEditor.active) document.title = gamePageTitle;
          }, { once: true });
        }
      } catch (error) {
        notice(error.message);
      }
    }
  } catch (error) {
    startupError = error.message || String(error);
    Ew4Startup.fail(startupError, error.name);
  } finally {
    Ew4Startup.stop();
    startupRunning = false;
    startupStatus();
  }
}
$("startup-retry").onclick = async () => {
  if (startupRunning) return;
  startupRunning = true;
  startupError = "";
  startupStatus();
  try {
    await Ew4OriginalUI.retryFonts();
  } catch (error) {
    startupError = error.message || String(error);
  } finally {
    startupRunning = false;
    startupStatus();
  }
  if (!startupReady && !startupError) {
    for (const [key, img] of images) if (img.complete && !img.naturalWidth) images.delete(key);
    await initializeClient();
  }
};
window.addEventListener("ew4fontstatus", startupStatus);
window.addEventListener("ew4fontsloaded", () => {
  battlefield.mapLabels.clear();
  battlefield.cityLabels.clear();
  requestRender();
});
void initializeClient();
requestRender();
