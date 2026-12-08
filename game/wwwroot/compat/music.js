"use strict";
(function(root) {
  class Player {
    constructor(configuration, volume) {
      var _a, _b;
      this.configuration = configuration;
      this.volume = volume;
      this.audio = new Audio();
      this.audio.preload = "none";
      this.audio.loop = true;
      this.key = null;
      this.file = null;
      this.playlist = [];
      this.index = -1;
      this.visible = true;
      this.unlocked = !!((_b = (_a = root.navigator) == null ? void 0 : _a.userActivation) == null ? void 0 : _b.hasBeenActive);
      this.pending = null;
      this.failed = false;
      this.generation = 0;
      this.retries = 0;
      this.lastRetry = 0;
      this.retryTimer = null;
      this.loadTimer = null;
      this.loading = null;
      this.controller = null;
      this.objectUrl = null;
      this.disposed = false;
      this.lastError = null;
      this.resumeRequested = false;
      this.audio.addEventListener("error", () => {
        if (this.audio.getAttribute("src") && this.audio.error) this.fail(this.audio.error);
      });
      this.audio.addEventListener("playing", () => {
        clearTimeout(this.loadTimer);
        this.loadTimer = null;
        this.retries = 0;
        this.lastError = null;
      });
      this.audio.addEventListener("ended", () => {
        if (!this.disposed && !this.audio.loop && this.playlist.length > 1) {
          this.index = (this.index + 1) % this.playlist.length;
          this.select(this.key, this.playlist[this.index], true);
        }
      });
      this.gesture = () => this.activate();
      this.gestures = ["pointerdown", "pointerup", "click", "keydown"];
      for (const event of this.gestures) document.addEventListener(event, this.gesture, { passive: true, capture: true });
      this.visibility = () => this.resume(true);
      document.addEventListener("visibilitychange", this.visibility);
    }
    entry(state, name) {
      var _a;
      const scenario = (_a = this.configuration.scenarios) == null ? void 0 : _a[state.scenario];
      return Object.prototype.hasOwnProperty.call(scenario || {}, name) ? scenario[name] : this.configuration[name];
    }
    start(key, entry, restart = false, random = false) {
      if (!restart && this.key === key) return;
      this.playlist = Array.isArray(entry) ? entry : entry ? [entry] : [];
      this.index = this.playlist.length ? random ? Math.floor(Math.random() * this.playlist.length) : 0 : -1;
      this.audio.loop = this.configuration.playlistMode !== "sequence" || this.playlist.length <= 1;
      this.select(key, this.playlist[this.index] || null, restart);
    }
    menu() {
      this.start("menu", this.configuration.menu);
    }
    sync(state, restart = false) {
      var _a;
      const outcome = (_a = state.battleResult) == null ? void 0 : _a.outcome;
      if (outcome === "Defeat") {
        this.start("defeat:" + state.battleResult.id, this.entry(state, "defeat"));
        return;
      }
      if (outcome === "Victory" && this.entry(state, "victory") !== void 0) {
        this.start("victory:" + state.battleResult.id, this.entry(state, "victory"));
        return;
      }
      const key = "battle:" + state.scenario;
      if (!restart && this.key === key) return;
      this.start(key, this.entry(state, "battle"), restart, true);
    }
    select(key, file, reset = false) {
      if (this.key === key && !reset) return;
      this.key = key;
      if (this.file !== file || reset) {
        this.releaseSource();
        this.file = file;
        this.failed = false;
        this.retries = 0;
        this.lastError = null;
        if (file) {
          this.audio.src = "/content/music/" + encodeURIComponent(file);
          this.audio.load();
        } else {
          this.audio.removeAttribute("src");
          this.audio.load();
        }
      }
      this.resume();
    }
    releaseSource() {
      var _a;
      this.generation++;
      this.audio.pause();
      this.pending = null;
      this.loading = null;
      this.resumeRequested = false;
      clearTimeout(this.retryTimer);
      clearTimeout(this.loadTimer);
      this.retryTimer = null;
      this.loadTimer = null;
      (_a = this.controller) == null ? void 0 : _a.abort();
      this.controller = null;
      this.audio.removeAttribute("src");
      if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
    fail(error) {
      var _a;
      if (this.disposed || this.failed || !this.file) return;
      this.failed = true;
      this.generation++;
      this.audio.pause();
      this.pending = null;
      this.loading = null;
      (_a = this.controller) == null ? void 0 : _a.abort();
      this.controller = null;
      clearTimeout(this.loadTimer);
      this.loadTimer = null;
      this.lastError = { file: this.file, name: (error == null ? void 0 : error.name) || "MediaError", code: (error == null ? void 0 : error.code) || 0, message: (error == null ? void 0 : error.message) || "Audio load failed" };
      console.warn("EW4 music", this.lastError);
      if (this.retries < 2) {
        this.retries++;
        this.retryTimer = setTimeout(() => {
          this.retryTimer = null;
          this.loadBlob();
        }, this.retries * 500);
      }
    }
    loadBlob() {
      if (this.disposed || !this.file || !this.visible || document.hidden || !Number(this.volume())) return;
      this.releaseSource();
      this.failed = false;
      this.lastRetry = Date.now();
      const generation = this.generation, controller = new AbortController();
      this.controller = controller;
      this.loadTimer = setTimeout(() => this.fail({ name: "TimeoutError", message: "Audio request timed out" }), 15e3);
      this.loading = (async () => {
        try {
          const response = await fetch("/content/music/" + encodeURIComponent(this.file), { signal: controller.signal });
          if (!response.ok) throw new Error("Audio HTTP " + response.status);
          const blob = await response.blob();
          if (this.disposed || generation !== this.generation || controller.signal.aborted) return;
          clearTimeout(this.loadTimer);
          this.loadTimer = null;
          this.controller = null;
          this.loading = null;
          this.objectUrl = URL.createObjectURL(blob);
          this.audio.src = this.objectUrl;
          this.audio.load();
          this.resume();
        } catch (error) {
          if (generation === this.generation && !this.disposed) this.fail(error);
        }
      })();
    }
    activate(forceRetry = false) {
      this.unlocked = true;
      if (forceRetry) this.lastRetry = 0;
      this.resume(true);
    }
    setVisible(visible) {
      this.visible = visible;
      if (visible) this.lastRetry = 0;
      this.resume(true);
    }
    resume(retry = false) {
      if (this.disposed) return;
      const volume = Number(this.volume());
      this.audio.volume = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume / 100)) : 0;
      if (!this.unlocked || !this.visible || document.hidden || !this.audio.volume || !this.file) {
        this.audio.pause();
        if (!this.loading) {
          clearTimeout(this.loadTimer);
          this.loadTimer = null;
        }
        return;
      }
      if (this.failed) {
        if (retry && !this.retryTimer && Date.now() - this.lastRetry >= 3e3) {
          this.retries = 0;
          this.loadBlob();
        }
        return;
      }
      if (this.loading || !this.audio.paused) return;
      if (this.pending) {
        this.resumeRequested = true;
        if (!this.loadTimer) this.loadTimer = setTimeout(() => this.fail({ name: "TimeoutError", message: "Audio resume did not start" }), 15e3);
        return;
      }
      const generation = this.generation;
      this.loadTimer = setTimeout(() => this.fail({ name: "TimeoutError", message: "Audio playback did not start" }), 15e3);
      const pending = this.audio.play();
      this.pending = pending;
      pending.catch((error) => {
        if (generation !== this.generation || this.disposed) return;
        clearTimeout(this.loadTimer);
        this.loadTimer = null;
        if (error.name !== "NotAllowedError" && error.name !== "AbortError") this.fail(error);
        else this.lastError = { file: this.file, name: error.name, message: error.message };
      }).finally(() => {
        if (this.pending !== pending) return;
        this.pending = null;
        if (this.resumeRequested) {
          this.resumeRequested = false;
          this.resume();
        }
      });
    }
    dispose() {
      this.disposed = true;
      this.releaseSource();
      this.audio.load();
      for (const event of this.gestures) document.removeEventListener(event, this.gesture, true);
      document.removeEventListener("visibilitychange", this.visibility);
    }
  }
  root.Ew4Music = { Player };
})(globalThis);
