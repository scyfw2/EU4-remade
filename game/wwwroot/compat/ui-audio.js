"use strict";
(function(root) {
  class Feedback {
    constructor(play, prepare = () => {
    }) {
      this.play = play;
      this.presses = /* @__PURE__ */ new Map();
      this.down = (e) => {
        var _a, _b;
        if (e.isTrusted) prepare();
        this.release = null;
        this.presses.clear();
        this.presses.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: false, button: (_b = (_a = e.target).closest) == null ? void 0 : _b.call(_a, "button,input[type=checkbox],[role=button]") });
      };
      this.key = (e) => {
        this.release = null;
        if (e.isTrusted && (e.key === "Enter" || e.key === " ")) prepare();
      };
      this.move = (e) => {
        const p = this.presses.get(e.pointerId);
        if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 6) p.moved = true;
      };
      this.cancel = (e) => this.presses.delete(e.pointerId);
      this.up = (e) => {
        const press = this.presses.get(e.pointerId), button = press == null ? void 0 : press.button;
        const target = document.elementFromPoint(e.clientX, e.clientY);
        if (e.button !== 0 || !e.isTrusted || !button || press.moved || !button.contains(target) || button.matches(":disabled") || button.closest("[hidden],[inert]")) return;
        const file = this.sound(button);
        if (!file) return;
        press.sounded = button;
        this.release = { button, at: e.timeStamp };
        this.play(file);
      };
      this.click = (e) => {
        var _a, _b, _c;
        const button = (_b = (_a = e.target).closest) == null ? void 0 : _b.call(_a, "button,input[type=checkbox],[role=button]");
        const press = this.presses.get(e.pointerId);
        this.presses.delete(e.pointerId);
        const sounded = (press == null ? void 0 : press.sounded) === button || e.detail > 0 && ((_c = this.release) == null ? void 0 : _c.button) === button && e.timeStamp - this.release.at < 1e3;
        this.release = null;
        if (!e.isTrusted || !button || button.matches(":disabled") || button.closest("[hidden],[inert]") || (press == null ? void 0 : press.moved) || sounded) return;
        const file = this.sound(button);
        if (!file) return;
        this.play(file);
      };
      document.addEventListener("pointerdown", this.down, true);
      document.addEventListener("keydown", this.key, true);
      document.addEventListener("pointermove", this.move, true);
      document.addEventListener("pointerup", this.up, true);
      document.addEventListener("pointercancel", this.cancel, true);
      document.addEventListener("click", this.click, true);
    }
    sound(button) {
      const owner = button.closest("[data-ui-sound]");
      if (owner) return owner.dataset.uiSound;
      for (let el = button; el; el = el.parentElement) {
        if (el.nativeAttributes && Object.prototype.hasOwnProperty.call(el.nativeAttributes, "sound")) return el.nativeAttributes.sound;
      }
      if (button.matches(".back-icon,.close-icon,[id^=cancel-],[id^=close-],#hq-back,#resume,#return-menu") || /btn_(cancel|close|back)$/.test(button.dataset.nativeId || "")) return "sfx_cancel.wav";
      if (button.matches(".country-entry,.chapter-entry,.commander-open,[role=tab],[role=menuitemradio],input[type=checkbox]")) return "sfx_select.wav";
      return "sfx_click.wav";
    }
    dispose() {
      document.removeEventListener("pointerdown", this.down, true);
      document.removeEventListener("pointermove", this.move, true);
      document.removeEventListener("keydown", this.key, true);
      document.removeEventListener("pointerup", this.up, true);
      document.removeEventListener("pointercancel", this.cancel, true);
      document.removeEventListener("click", this.click, true);
      this.presses.clear();
    }
  }
  root.Ew4UiAudio = { Feedback };
})(globalThis);
