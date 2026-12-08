"use strict";
(function(root) {
  class SceneResources {
    constructor({ images, libraries, release, releaseLibrary, budget = 96 * 1024 * 1024 }) {
      Object.assign(this, { images, libraries, release, releaseLibrary, budget });
      this.generation = 0;
      this.frame = 0;
      this.active = false;
      this.entries = /* @__PURE__ */ new Map();
      this.textures = /* @__PURE__ */ new Map();
      this.bytes = 0;
      this.retained = /* @__PURE__ */ new Set(["choose", "maptext", "anim_fire", "anim_upgrade", "anim_smoke", "strategicmap"]);
    }
    ticket() {
      return this.generation;
    }
    current(ticket) {
      return ticket === this.generation;
    }
    begin() {
      this.reset();
      this.active = true;
    }
    claim(name, data, path) {
      var _a, _b, _c, _d;
      if (!this.active || this.retained.has(name)) return;
      let entry = this.entries.get(name);
      if (!entry || entry.data !== data) {
        if (entry) this.drop(name);
        entry = { data, path };
        this.entries.set(name, entry);
        let texture = this.textures.get(data.texture);
        if (!texture) {
          texture = { owners: 0, bytes: (((_a = data.texture) == null ? void 0 : _a.naturalWidth) || ((_b = data.texture) == null ? void 0 : _b.width) || 0) * (((_c = data.texture) == null ? void 0 : _c.naturalHeight) || ((_d = data.texture) == null ? void 0 : _d.height) || 0) * 4 };
          this.textures.set(data.texture, texture);
          this.bytes += texture.bytes;
        }
        texture.owners++;
      }
      entry.used = this.frame;
    }
    touch(name) {
      const entry = this.entries.get(name);
      if (entry) entry.used = this.frame;
    }
    discard(data, path) {
      var _a;
      if ([...this.libraries.values()].some((lib) => lib.texture === data.texture)) return;
      if (this.images.get(path) === data.texture) this.images.delete(path);
      (_a = this.release) == null ? void 0 : _a.call(this, data.texture);
    }
    drop(name) {
      var _a;
      const entry = this.entries.get(name);
      if (!entry) return;
      this.entries.delete(name);
      const texture = this.textures.get(entry.data.texture);
      if (texture && !--texture.owners) {
        this.textures.delete(entry.data.texture);
        this.bytes -= texture.bytes;
      }
      if (this.libraries.get(name) === entry.data) this.libraries.delete(name);
      (_a = this.releaseLibrary) == null ? void 0 : _a.call(this, entry.data);
      this.discard(entry.data, entry.path);
    }
    endFrame() {
      this.frame++;
      if (this.bytes <= this.budget) return;
      const oldest = [...this.entries].sort((a, b) => a[1].used - b[1].used);
      for (const [name, entry] of oldest) {
        if (this.frame - entry.used <= 2) continue;
        this.drop(name);
        if (this.bytes <= this.budget * 0.8) break;
      }
    }
    reset() {
      this.generation++;
      this.active = false;
      for (const name of [...this.entries.keys()]) this.drop(name);
    }
  }
  root.Ew4ResourceLifetime = { SceneResources };
})(globalThis);
