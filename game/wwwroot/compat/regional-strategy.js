"use strict";
(function(root) {
  const charts = {
    atlaseaeast: { region: "east", image: "regional-strategy-east.webp", inset: [0.055, 0.066, 0.89, 0.868] },
    atlaseasouth: { region: "south", image: "regional-strategy-south.webp", inset: [0.055, 0.19, 0.89, 0.65] }
  };
  const openingSites = {
    conquestfareast14: { qin: [3326, 100], jap: [864, 2505], kor: [657, 2404], fra: [4621] },
    conquestnanyang7: { gbr: [1219, 3981], vnm: [3031, 943], mrt: [899, 449], brm: [1807], ned: [5263], sia: [1371, 4785], qin: [58, 88], spa: [3944, 3392] }
  };
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
  let chartLayout;
  function loadChartLayout() {
    if (!chartLayout) chartLayout = fetch("/regional-chart-labels.json").then((r) => {
      if (!r.ok) throw Error("选国图标注载入失败");
      return r.json();
    }).catch((e) => {
      chartLayout = null;
      throw e;
    });
    return chartLayout;
  }
  function overlap(box, other) {
    return Math.max(0, Math.min(box[2], other[2]) - Math.max(box[0], other[0])) * Math.max(0, Math.min(box[3], other[3]) - Math.max(box[1], other[1]));
  }
  const flagBox = (x, y) => [x - 13, y - 8, x + 18, y + 13];
  class RegionalStrategy {
    constructor(surface, definition, map, rows, library, art, scenario) {
      this.openingSites = openingSites[scenario] || {};
      this.surface = surface;
      this.definition = definition;
      this.map = map;
      this.rows = rows;
      this.lib = library;
      this.art = art;
      this.chart = charts[definition.preview.split("/")[1]];
      this.sheet = new Image();
      this.sheet.src = "/" + this.chart.image;
      this.stamps = /* @__PURE__ */ new Map();
      this.flags = [];
      this.layoutKey = "";
    }
    async prepare() {
      const [, regions] = await Promise.all([this.sheet.decode(), loadChartLayout()]);
      this.cityBoxes = regions[this.chart.region] || [];
      this.labelBoxes = (regions.lettering || {})[this.chart.region] || [];
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 178;
      const g = c.getContext("2d");
      g.drawImage(this.sheet, 0, 0, c.width, c.height);
      this.samples = g.getImageData(0, 0, c.width, c.height);
      const paper = document.createElement("canvas");
      paper.width = 115;
      paper.height = 86;
      const a = this.art.strategic.image, ratio = a.naturalWidth / 2048;
      paper.getContext("2d").drawImage(a, 1140 * ratio, 1145 * ratio, 115 * ratio, 86 * ratio, 0, 0, 115, 86);
      this.paper = paper;
    }
    attach() {
      const surface = this.surface;
      surface.style.pointerEvents = "auto";
      this.move = (e) => {
        const flag = this.hit(e);
        surface.style.cursor = flag ? "pointer" : "";
        surface.title = flag ? flag.row.title : "";
      };
      this.click = (e) => {
        const hit = this.hit(e);
        if (!hit) return;
        hit.row.click();
        const list = hit.row.parentElement, start = hit.row.offsetTop, end = start + hit.row.offsetHeight;
        if (start < list.scrollTop) list.scrollTop = start;
        else if (end > list.scrollTop + list.clientHeight) list.scrollTop = end - list.clientHeight;
      };
      surface.addEventListener("pointermove", this.move);
      surface.addEventListener("click", this.click);
    }
    detach() {
      this.surface.removeEventListener("pointermove", this.move);
      this.surface.removeEventListener("click", this.click);
      this.surface.style.pointerEvents = "";
      this.surface.style.cursor = "";
      this.surface.removeAttribute("title");
      this.flags = [];
    }
    hit(e) {
      const s = this.surface, r = s.getBoundingClientRect(), x = (e.clientX - r.left) * s.clientWidth / r.width, y = (e.clientY - r.top) * s.clientHeight / r.height;
      return this.flags.filter((f) => Math.abs(f.x - x) <= 15 && Math.abs(f.y - y) <= 11).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    }
    position(country) {
      if (!Object.prototype.hasOwnProperty.call(country, "capitalCell")) return this.definition.openingCapitals[country.id];
      return this.cellPosition(country.capitalCell);
    }
    cellPosition(cell) {
      if (!Number.isInteger(cell)) return null;
      const width = Math.round((this.map.width - 32) / 64), row = Math.floor(cell / width), col = cell % width;
      return [(col * 64 + row % 2 * 32 + 32) / this.map.width, (row * 54 + 36) / this.map.height];
    }
    isLand(u, v) {
      const { data, width, height } = this.samples;
      const i = (clamp(Math.floor(v * height), 0, height - 1) * width + clamp(Math.floor(u * width), 0, width - 1)) * 4;
      return data[i] > data[i + 2] + 6;
    }
    landAtMarker(u, v, w, h) {
      let samples = 0;
      for (const dx of [-7, 0, 7]) for (const dy of [-7, 0, 7]) {
        if (this.isLand(u + dx / w, v + dy / h)) samples++;
      }
      return samples >= 5;
    }
    layout(x, y, w, h) {
      const key = [x, y, w, h].join("/");
      if (key === this.layoutKey) return;
      this.layoutKey = key;
      this.flags = [];
      this.strongholds = [];
      const [left, top, iw, ih] = this.chart.inset;
      const projectBox = ([l, t, r, b]) => [
        x + w * l / this.sheet.naturalWidth,
        y + h * t / this.sheet.naturalHeight,
        x + w * r / this.sheet.naturalWidth,
        y + h * b / this.sheet.naturalHeight
      ];
      this.cities = this.cityBoxes.map(projectBox);
      const labels = this.labelBoxes.map(projectBox);
      for (const { country, row } of this.rows) {
        const pos = this.position(country);
        if (!pos) continue;
        const ax = x + (left + pos[0] * iw) * w, ay = y + (top + pos[1] * ih) * h;
        const side = pos[0] > 0.83 ? -1 : 1;
        const land = this.landAtMarker((ax - x) / w, (ay - y) / h, w, h);
        this.flags.push({ country, row, ax, ay, x: ax + side * 10, y: ay - 8, camp: Number(country.camp), land });
      }
      for (let pass = 0; pass < 3; pass++) for (const f of this.flags) {
        const preferred = f.ax < x + w / 2 ? 1 : -1;
        const others = this.flags.filter((other) => other !== f).map((other) => flagBox(other.x, other.y));
        let best = Infinity, px = f.x, py = f.y;
        for (const radius of [0, 10, 17, 25, 34, 44, 56]) {
          for (let step = 0; step < (radius ? 12 : 1); step++) {
            const angle = (step - 2) * Math.PI / 6;
            const fx = clamp(f.ax + preferred * (10 + radius * Math.cos(angle)), x + 14, x + w - 19);
            const fy = clamp(f.ay - 8 + radius * Math.sin(angle), y + 10, y + h - 14);
            const box = flagBox(fx, fy);
            const cost = radius + others.reduce((sum, r) => sum + overlap(box, r) * 60, 0) + this.cities.reduce((sum, r) => sum + overlap(box, r) * 16, 0) + labels.reduce((sum, r) => sum + overlap(box, r) * 0.8, 0);
            if (cost < best) {
              best = cost;
              px = fx;
              py = fy;
            }
          }
          if (best <= radius) break;
        }
        f.x = px;
        f.y = py;
      }
      for (const f of this.flags) {
        f.markCapital = !this.cities.some((b) => overlap(b, [f.ax - 12, f.ay - 11, f.ax + 12, f.ay + 13]));
        let t = 0;
        for (let step = 0; step <= 20; step++) {
          const k = step / 20, px = f.ax + k * (f.x - f.ax), py = f.ay + k * (f.y - f.ay);
          if (this.cities.some((b) => b[0] <= px && px <= b[2] && b[1] <= py && py <= b[3])) t = k;
        }
        f.leaderX = f.ax + t * (f.x - f.ax);
        f.leaderY = f.ay + t * (f.y - f.ay);
      }
      const counts = /* @__PURE__ */ new Map();
      for (let slot = 0; slot < 2; slot++) for (const f of this.flags) {
        const count = counts.get(f.camp) || 0;
        if (count >= 2) continue;
        const cells = Object.prototype.hasOwnProperty.call(f.country, "capitalCell") ? f.country.strategicCells || [] : this.openingSites[f.country.id] || [];
        const pos = this.cellPosition(cells[slot]);
        if (!pos) continue;
        const u = left + pos[0] * iw, v = top + pos[1] * ih, ax = x + u * w, ay = y + v * h;
        const stampBox = [ax - 13, ay - 13, ax + 13, ay + 13];
        if (this.cities.some((b) => overlap(b, stampBox)) || labels.some((b) => overlap(b, stampBox) > 38)) continue;
        if (!this.isLand(u, v) || !this.landAtMarker(u, v, w, h) || this.flags.some((m) => Math.hypot(ax - m.x, ay - m.y) < 27) || this.strongholds.some((m) => Math.hypot(ax - m.x, ay - m.y) < 30)) continue;
        this.strongholds.push({ x: ax, y: ay, camp: f.camp });
        counts.set(f.camp, count + 1);
      }
    }
    stamp(camp, kind) {
      const key = camp + "/" + kind;
      if (this.stamps.has(key)) return this.stamps.get(key);
      const sprite = this.lib.sprites.get("arrow_" + (camp === 2 ? "blue" : "red") + "_" + kind + ".png");
      if (!sprite) return null;
      const c = document.createElement("canvas");
      c.width = +sprite.w;
      c.height = +sprite.h;
      const g = c.getContext("2d");
      g.drawImage(this.lib.texture, +sprite.x, +sprite.y, +sprite.w, +sprite.h, 0, 0, c.width, c.height);
      if (camp === 3) {
        g.globalCompositeOperation = "source-in";
        g.fillStyle = "#344d37";
        g.fillRect(0, 0, c.width, c.height);
      }
      this.stamps.set(key, c);
      return c;
    }
    drawFlag(g, f, tick, animation) {
      const item = this.lib.byName.get(f.country.id), w = 24, h = 14;
      if (item && !f.country.flagImage) {
        g.save();
        g.translate(f.x - w / 2, f.y - h / 2);
        g.scale(w / 25.5, h / 15);
        animation(this.lib, item, tick, 0, g);
        g.restore();
        return;
      }
      const img = f.row.querySelector("img.country-flag");
      if (!img || !img.complete || !img.naturalWidth) return;
      const n = 10, phase = Math.floor(tick) % 4 * Math.PI / 2;
      for (let i = 0; i < n; i++) {
        const left = Math.round(img.naturalWidth * i / n), right = Math.round(img.naturalWidth * (i + 1) / n);
        const wave = 0.48 * (i / n) * Math.sin(i * 0.56 - phase);
        g.drawImage(img, left, 0, right - left, img.naturalHeight, f.x - w / 2 + w * i / n, f.y - h / 2 + wave, w / n + 0.1, h);
      }
    }
    draw(g, hd, selected, time, animation) {
      const s = this.surface, rect = s.getBoundingClientRect(), scale = hd ? Math.min(devicePixelRatio || 1, 3) : 1;
      const pixelW = Math.max(1, Math.round(rect.width * scale)), pixelH = Math.max(1, Math.round(rect.height * scale));
      if (s.width !== pixelW || s.height !== pixelH) {
        s.width = pixelW;
        s.height = pixelH;
      }
      const W = s.clientWidth, H = s.clientHeight;
      if (!W || !H) return;
      g.setTransform(s.width / W, 0, 0, s.height / H, 0, 0);
      const list = document.getElementById("country-list").getBoundingClientRect();
      const head = document.querySelector("#countries .menu-bar").getBoundingClientRect();
      const top = (head.bottom - rect.top) * H / rect.height, portrait = matchMedia("(orientation: portrait)").matches;
      const leftEdge = (list.left - rect.left) * W / rect.width;
      const areaW = portrait ? W : Math.min(W, leftEdge + 14), areaH = (portrait ? (list.top - rect.top) * H / rect.height : H) - top;
      const w = Math.min(areaW, areaH * 1.88), h = Math.min(areaH, w / 1.26);
      if (w <= 0 || h <= 0) return;
      const x = (areaW - w) / 2, y = top + (areaH - h) / 2;
      if (!this.paperPattern) this.paperPattern = g.createPattern(this.paper, "repeat");
      g.fillStyle = this.paperPattern;
      g.fillRect(0, 0, W, H);
      g.drawImage(this.sheet, x, y, w, h);
      if (y > top + 2 || h < areaH - 2) {
        g.fillStyle = "#5d5a4b";
        g.fillRect(x, y, w, 0.85);
        g.fillRect(x, y + h - 0.75, w, 0.75);
      }
      this.layout(x, y, w, h);
      const tick = (this.lib.fps || 10) * time / 1e3;
      for (const mark of this.strongholds) {
        const stamp = this.stamp(mark.camp, 6);
        if (stamp) g.drawImage(stamp, mark.x - 13, mark.y - 13, 26, 26);
      }
      for (const f of this.flags) {
        const stamp = this.stamp(f.camp, f.land ? f.camp === 3 ? 7 : 6 : 11);
        if (stamp && f.markCapital) {
          if (f.land) g.drawImage(stamp, f.ax - 12, f.ay - 11, 24, 24);
          else g.drawImage(stamp, f.ax - 4, f.ay - 4, 8, 8);
        }
        if (Math.hypot(f.ax - f.x, f.ay - f.y) > 17) {
          g.strokeStyle = "#575243";
          g.lineWidth = 0.65;
          g.beginPath();
          g.moveTo(f.leaderX, f.leaderY);
          g.lineTo(f.x, f.y);
          g.stroke();
        }
      }
      for (const f of this.flags) {
        this.drawFlag(g, f, tick, animation);
        if (f.country.id === selected) {
          const star = this.stamp(f.camp, 12);
          g.save();
          g.fillStyle = "#d9c79c";
          g.beginPath();
          g.arc(f.x + 10.5, f.y + 5.5, 6.6, 0, Math.PI * 2);
          g.fill();
          g.restore();
          if (star) g.drawImage(star, f.x + 3, f.y - 2, 15, 15);
        }
      }
    }
  }
  root.Ew4RegionalStrategy = RegionalStrategy;
})(globalThis);
