"use strict";
window.GloryFlagLink = /* @__PURE__ */ (() => {
  const prefix = "ew4-flag-";
  function picture(faction) {
    const silk = WatchFoot.standardTexture(THREE, { faction });
    try {
      const c = document.createElement("canvas");
      c.width = 384;
      c.height = 240;
      c.getContext("2d").drawImage(silk.image, 0, 0, c.width, c.height);
      return c.toDataURL();
    } finally {
      silk.dispose();
    }
  }
  function link(state, board, cell) {
    var _a, _b, _c, _d, _e, _f;
    const site = state.cells[cell], f = state.factions.find((f2) => f2.id === (site == null ? void 0 : site.owner));
    if (!f || !board.cityFlags.has(cell)) return;
    const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, "0")).join("");
    const q = new URLSearchParams({ map: ["conquest1", "campaign2_17"].includes(state.scenario) ? state.scenario : "current", cell });
    const name = site.name || "";
    const label = (language) => name && (cityLabelText(name, cell, state.map, language) || name);
    const payload = {
      city: {
        name,
        profile: site.buildingKind === "port" ? (_a = state.units.find((u) => u.cell === cell && u.category === "naval")) == null ? void 0 : _a.profile : null,
        zh: label("zh"),
        label: label("en"),
        kind: site.buildingKind,
        level: site.buildingLevel,
        waterTown: GloryChannelTowns.snapshot((_c = (_b = board.plot(cell)) == null ? void 0 : _b.program) == null ? void 0 : _c.waterTown),
        region: (_d = board.plot(cell)) == null ? void 0 : _d.region,
        angle: ((_f = (_e = board.plot(cell)) == null ? void 0 : _e.columnSite) == null ? void 0 : _f.angle) || 0,
        special: board.landmarks.get(cell) || null
      },
      nation: f.id.split(".").at(-1),
      owner: f.name,
      flag: WatchFoot.flagCode(f),
      icon: picture(f)
    };
    cache(key, payload);
    share(key, payload, 2e4);
    return "flags.html?" + q + "#" + key;
  }
  function cache(key, payload) {
    try {
      sessionStorage.setItem(prefix + "preview", JSON.stringify({ key, payload }));
    } catch (e) {
    }
  }
  function share(key, payload, timeout) {
    if (!window.BroadcastChannel) return;
    const channel = new BroadcastChannel(prefix + key);
    channel.onmessage = ({ data }) => {
      if (data === "ready") channel.postMessage(payload);
    };
    if (timeout) setTimeout(() => channel.close(), timeout);
    else window.addEventListener("pagehide", () => channel.close(), { once: true });
  }
  async function receive() {
    const key = location.hash.slice(1);
    if (!/^[a-f0-9]{32}$/.test(key)) return null;
    let payload;
    try {
      const saved = JSON.parse(sessionStorage.getItem(prefix + "preview"));
      if ((saved == null ? void 0 : saved.key) === key) payload = saved.payload;
    } catch (e) {
    }
    if (!payload && window.BroadcastChannel) {
      payload = await new Promise((resolve) => {
        const channel = new BroadcastChannel(prefix + key);
        const timer = setTimeout(() => {
          channel.close();
          resolve(null);
        }, 1800);
        channel.onmessage = ({ data }) => {
          var _a;
          if (!((_a = data == null ? void 0 : data.icon) == null ? void 0 : _a.startsWith("data:image/png;base64,"))) return;
          channel.close();
          clearTimeout(timer);
          resolve(data);
        };
        channel.postMessage("ready");
      });
    }
    if (payload) {
      cache(key, payload);
      share(key, payload);
    }
    return payload;
  }
  return { link, receive };
})();
