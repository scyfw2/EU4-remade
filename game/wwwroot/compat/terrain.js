"use strict";
window.GloryTerrain = (() => {
  const T = THREE, B = Ew4Battlefield;
  function bounds(st) {
    var _a;
    const b = (_a = st.cameraBounds) != null ? _a : { left: -32, top: -54, width: st.width * 64 + 32, height: st.height * 54 + 18 };
    const area = (b.width + 24) * (b.height + 24);
    const compact = area <= 32e5 && Math.max(b.width, b.height) < 3e3;
    const sample = Math.max(1, Math.ceil(Math.sqrt(area / 21e6)), Math.ceil(Math.max(b.width, b.height) / 8e3));
    const step = compact ? 4 : 8 * sample;
    const left = Math.floor((b.left - 12) / step) * step, top = Math.floor((b.top - 12) / step) * step;
    return {
      left,
      top,
      W: Math.ceil((b.left + b.width + 12 - left) / step) * step,
      H: Math.ceil((b.top + b.height + 12 - top) / step) * step,
      step,
      sample
    };
  }
  const accents = {
    "0,0,0": [-4, -3, -1],
    // Prussian graphite
    "55,0,102": [5, 3, 10],
    // Austrian violet
    "195,155,255": [2, 1, 5],
    // imperial lilac
    "153,204,255": [-6, 5, 12],
    // Swedish blue
    "153,255,153": [1, 7, -3],
    // Dutch mint
    "0,255,0": [-4, -7, 6],
    // Polish green
    "102,255,0": [-3, 2, -8],
    // Swiss lime
    "204,255,51": [-6, 8, -6],
    // Neapolitan yellow-green
    "255,255,0": [3, -4, -2],
    // British yellow
    "200,150,0": [-2, -6, -3],
    // Ottoman ochre
    "255,0,102": [1, 2, 8],
    // Danish rose
    "1,51,102": [0, 10, 6],
    // Moroccan slate
    "0,0,102": [-4, -2, 7]
    // Tunisian indigo
  };
  function landInk(value, mode) {
    const rgba = Ew4MapSurface.rgba(value), alpha = rgba.pop();
    if (!alpha) return "transparent";
    const paper = [156, 154, 153], grass = [131, 134, 92], gain = [0.93, 0.95, 0.96];
    const stock = mode !== "camp" && alpha === 40;
    const shift = stock ? accents[rgba.join(",")] : null;
    const ink = stock ? 0.19 : alpha / 255;
    const base = Math.min(alpha / 40, 1) * (1 - ink), opacity = ink + 0.6 * base;
    const rgb = rgba.map((channel, k) => {
      const target = (paper[k] * base + channel * ink + ((shift == null ? void 0 : shift[k]) || 0)) / gain[k];
      return Math.round((target - grass[k] * 0.4 * base) / opacity);
    });
    return "rgba(" + [...rgb, opacity].join(",") + ")";
  }
  function build(state, tiles) {
    const { left, top, W, H, step, sample } = bounds(state), cols = W / step, rows = H / step;
    const tw = W / sample, th = H / sample;
    const cx = left + W / 2, cz = top + H / 2, wide = step >= 8;
    const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
    const rand = (n) => {
      n = Math.imul(n ^ n >>> 16, 2146121005);
      n = Math.imul(n ^ n >>> 15, 2221713035);
      return ((n ^ n >>> 16) >>> 0) / 4294967296;
    };
    const stamp = () => {
      const c = document.createElement("canvas");
      c.width = tw;
      c.height = th;
      return c.getContext("2d", { willReadFrequently: true });
    };
    const side = (id) => id == null ? void 0 : id.split(".").at(-1);
    function combine(parts, mode = "stone", paintOnly = false) {
      let count = 0;
      for (const part of parts) part.traverse((m) => {
        var _a, _b;
        if (m.isMesh) count += (_b = (_a = m.geometry.index) == null ? void 0 : _a.count) != null ? _b : m.geometry.attributes.position.count;
      });
      const a = new Float32Array(count * 3), b = new Float32Array(count * 3), c = new Float32Array(count * 3);
      const pos = new T.Vector3(), no = new T.Vector3(), nm = new T.Matrix3();
      let off = 0;
      for (const part of parts) {
        const from = off;
        part.updateMatrixWorld(true);
        part.traverse((mesh2) => {
          if (!mesh2.isMesh) return;
          const g = mesh2.geometry, ix = g.index, mat = mesh2.material, base = mat.color;
          if (!g.attributes.normal) g.computeVertexNormals();
          const { position, normal, color } = g.attributes;
          nm.getNormalMatrix(mesh2.matrixWorld);
          for (let j = 0, l = ix ? ix.count : position.count; j < l; j++) {
            const k = ix ? ix.getX(j) : j;
            pos.fromBufferAttribute(position, k).applyMatrix4(mesh2.matrixWorld);
            no.fromBufferAttribute(normal, k).applyNormalMatrix(nm);
            pos.toArray(a, off);
            no.toArray(b, off);
            if (color) {
              c[off] = base.r * color.getX(k);
              c[off + 1] = base.g * color.getY(k);
              c[off + 2] = base.b * color.getZ(k);
            } else base.toArray(c, off);
            off += 3;
          }
          if (!paintOnly) {
            g.dispose();
            mat.dispose();
          }
        });
        if (mode === "stone") GloryAtlas.shelter(a, c, from, off, part.position);
      }
      if (paintOnly) return c;
      const geo = new T.BufferGeometry();
      for (const [key, list] of [["position", a], ["normal", b], ["color", c]]) geo.setAttribute(key, new T.BufferAttribute(list, 3));
      const mesh = new T.Mesh(geo, GloryAtlas.finish(T, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), mode));
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    }
    function clusters(parts, style) {
      const blocks = /* @__PURE__ */ new Map(), out = new T.Group();
      for (const item of parts) {
        const key = Math.floor((item.position.x - left) / 320) + Math.floor((item.position.z - top) / 320) * Math.ceil(W / 320);
        if (!blocks.has(key)) blocks.set(key, []);
        blocks.get(key).push(item);
      }
      for (const list of blocks.values()) out.add(combine(list, style));
      return out;
    }
    function discard(root) {
      root.traverse((m) => {
        var _a;
        if (m.isMesh) {
          m.geometry.dispose();
          for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
            if (!m.userData.sharedTexture) (_a = mat.map) == null ? void 0 : _a.dispose();
            mat.dispose();
          }
        } else if (m.isSprite) m.material.dispose();
      });
      root.removeFromParent();
    }
    const hex = [[0, -36], [32, -18], [32, 18], [0, 36], [-32, 18], [-32, -18]];
    function polygon(d, p) {
      d.beginPath();
      for (const [x, z] of hex) d.lineTo(p.x + x, p.y + z);
      d.closePath();
    }
    function texture(canvas) {
      const t = new T.CanvasTexture(canvas);
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    }
    function basePlate(scene) {
      const cloth = document.createElement("canvas");
      cloth.width = cloth.height = 768;
      const d = cloth.getContext("2d"), pixels = d.createImageData(768, 768);
      for (let y = 0, j = 0; y < 768; y++) for (let x = 0; x < 768; x++, j++) {
        const noise = 13 * (rand(j) - 0.5) + (x + 2 * y) % 3 * 1.6;
        pixels.data[4 * j] = 28 + noise;
        pixels.data[4 * j + 1] = 50 + noise;
        pixels.data[4 * j + 2] = 51 + noise;
        pixels.data[4 * j + 3] = 255;
      }
      d.putImageData(pixels, 0, 0);
      const fabric = texture(cloth);
      fabric.wrapS = fabric.wrapT = T.RepeatWrapping;
      fabric.repeat.set(28, 28);
      const table = new T.Mesh(new T.PlaneGeometry(Math.max(18e3, 4 * W), Math.max(18e3, 4 * H)), new T.MeshBasicMaterial({ map: fabric }));
      table.rotation.x = -Math.PI / 2;
      table.position.set(cx, -39, cz);
      scene.add(table);
      const shadow = stamp();
      shadow.scale(1 / sample, 1 / sample);
      shadow.shadowColor = "#030c0d";
      shadow.shadowBlur = 27;
      shadow.fillStyle = "#041717";
      shadow.fillRect(61, 61, W - 122, H - 122);
      const contact = new T.Mesh(new T.PlaneGeometry(W + 175, H + 175), new T.MeshBasicMaterial({ map: texture(shadow.canvas), transparent: true, depthWrite: false }));
      contact.rotation.x = -Math.PI / 2;
      contact.position.set(cx + 8, -38, cz + 12);
      scene.add(contact);
      function box(w, h, d2, y, color) {
        const m = new T.Mesh(new T.BoxGeometry(w, h, d2), new T.MeshStandardMaterial({ color, roughness: 0.7 }));
        m.position.set(cx, y, cz);
        m.receiveShadow = true;
        scene.add(m);
      }
      box(W + 32, 22, H + 32, -24, 6306596);
      box(W + 38, 4, H + 38, -35, 3810328);
      box(W + 33, 3, H + 33, -12, 10910017);
      box(W + 26, 8, H + 26, -8, 7423787);
      box(W + 10, 3, H + 10, -4, 14791785);
      box(W + 3, 2, H + 3, -2, 4666152);
    }
    function urban(kind) {
      return kind === "city" || kind === "industry" || kind === "factory" || kind === "stable";
    }
    function cityStyle(st, i, c) {
      var _a;
      const site = c.buildingKind === "factory" ? { ...c, buildingKind: "industry" } : c;
      const layers = B.buildingLayers(st, i, site, manifest.capitals);
      const row = Math.floor(i / st.width), col = i % st.width, europe = st.map === "europe" && st.width === 79;
      const balkans = europe && col >= 45 && col <= 62 && row >= 30 && row <= 58;
      const eastern = balkans && c.buildingStyle === 2 || /^(?:city|factory|stable)_east_/.test(layers == null ? void 0 : layers[0]);
      const special = c.buildingKind === "city" && (((_a = GloryAsia.find(c.name)) == null ? void 0 : _a.special) || (layers == null ? void 0 : layers.find((file) => (file == null ? void 0 : file.startsWith("capital_")) && (!eastern || file !== "capital_common.png"))));
      const africa = europe && (row >= 60 || row >= 52 && col <= 44);
      return { special, region: eastern && !special ? africa ? "maghreb" : "ottoman" : null };
    }
    function relief(s, map) {
      var _a, _b, _c;
      const mask = stamp(), sea = stamp(), land = stamp();
      let xmin = tw, ymin = th, xmax = 0, ymax = 0;
      for (const t of map.tiles) {
        if (t.x + t.width < left || t.x > left + W || t.y + t.height < top || t.y > top + H) continue;
        const im = image(t.file);
        if (!im.naturalWidth) throw new Error("未载入地形 " + t.file);
        const x = Math.round((t.x - left) / sample), y = Math.round((t.y - top) / sample);
        const x1 = Math.round((t.x + t.width - left) / sample), y1 = Math.round((t.y + t.height - top) / sample);
        mask.drawImage(im, x, y, x1 - x, y1 - y);
        xmin = Math.min(xmin, x);
        ymin = Math.min(ymin, y);
        xmax = Math.max(xmax, x1);
        ymax = Math.max(ymax, y1);
      }
      const pixels = mask.getImageData(0, 0, tw, th).data;
      const water = new Uint8Array(tw * th), zone = new Float32Array(tw * th), cover = new Float32Array(tw * th);
      for (let i = 0; i < water.length; i++) water[i] = pixels[4 * i + 3] > 40 && pixels[4 * i + 2] - pixels[4 * i] > 18 ? 1 : 0;
      xmin = Math.max(0, xmin);
      ymin = Math.max(0, ymin);
      xmax = Math.min(tw, xmax);
      ymax = Math.min(th, ymax);
      for (let y = ymin; y < ymax; y++) {
        const row = y * tw;
        water.fill(water[row + xmin], row, row + xmin);
        water.fill(water[row + xmax - 1], row + xmax, row + tw);
      }
      for (let y = 0; y < ymin; y++) water.copyWithin(y * tw, ymin * tw, (ymin + 1) * tw);
      for (let y = ymax; y < th; y++) water.copyWithin(y * tw, (ymax - 1) * tw, ymax * tw);
      const clampIndex = (x, z) => clamp(Math.round(x / sample), 0, tw - 1) + tw * clamp(Math.round(z / sample), 0, th - 1);
      const wet = (x, z) => water[clampIndex(x - left, z - top)];
      const active = [], features = /* @__PURE__ */ new Map();
      for (const o of map.overlays || []) {
        const k = o.image.split("_")[0], kind = {
          mountain: "mountain",
          eastasia: "mountain",
          cypress: "forest",
          cedar: "forest",
          hill: "hill",
          pine: "pine",
          palm: "palm",
          desert: "desert",
          cactus: "cactus"
        }[k];
        if (kind && ((_a = s.cells[o.cell]) == null ? void 0 : _a.active) && features.get(o.cell) !== "mountain") features.set(o.cell, kind);
      }
      const raw = (_b = window.GloryTerrainTypes) == null ? void 0 : _b[s.map], types = raw && atob(raw);
      const terrain = [null, null, "cactus", "forest", "forest", "palm", "pine", "desert", "hill", "mountain"];
      for (let i = 0; i < s.cells.length; i++) if (s.cells[i].active) {
        const p = B.point(i, s.width);
        active.push({ i, p });
        const type = features.get(i) || (types == null ? void 0 : types.length) === s.cells.length && terrain[types.charCodeAt(i)];
        if (!type) continue;
        features.set(i, type);
        const peak = (_c = { mountain: 1, hill: 4, desert: 0.17, cactus: 0.21 }[type]) != null ? _c : 0.66;
        for (let y = -50; y <= 50; y += sample) for (let x = -50; x <= 50; x += sample) {
          const dst = 1 - (x * x + y * y) / 2500;
          if (dst <= 0) continue;
          const at = clampIndex(p.x - left + x, p.y - top + y);
          zone[at] += peak * dst * dst;
          if (type === "forest" || type === "pine" || type === "palm") cover[at] += 0.58 * dst * dst;
        }
      }
      const ridge = GloryHighlands.build(tw, th, left, top, active, features, rand, GloryAtlas.noise, sample);
      const { towns, grades, banks, spans } = GloryRiverTown.chart(
        active,
        { left, top, tw, th, sample, step, water, wet },
        (i) => urban(s.cells[i].buildingKind) && { kind: s.cells[i].buildingKind, ...cityStyle(s, i, s.cells[i]) }
      );
      const waterTowns = GloryChannelTowns.survey(s, active, { left, top, tw, th, sample, water, wet, grades }, towns, cityStyle);
      const coast = GloryAtlas.shore(tw, th, water);
      const clearance = GloryDefenses.dryRadius(water, coast, clampIndex, left, top, W, H, sample);
      for (let i = 0; i < ridge.length; i++) {
        if (!ridge[i] || coast[i] * sample >= 16) continue;
        const t = water[i] ? 0 : coast[i] * sample / 16;
        ridge[i] *= t * t * (3 - 2 * t);
      }
      const stride4 = Math.ceil(W / 4) + 2, aprons = new Uint8Array(stride4 * (Math.ceil(H / 4) + 2));
      const apronAt = (x, z) => Math.round(z / 4) * stride4 + Math.round(x / 4);
      const built = new Set(s.units.filter((u) => u.category === "fort").map((u) => u.cell));
      for (const { i, p } of active) {
        const c = s.cells[i];
        if (!c.buildingKind && !built.has(i) && !c.installationKind) continue;
        if (built.has(i) && !c.buildingKind && ["mountain", "hill"].includes(features.get(i))) continue;
        const pad = urban(c.buildingKind) ? 30 : 21, edge = pad + 13;
        if (pad === 30) {
          const cx2 = Math.round((p.x - left) / 4), cz2 = Math.round((p.y - top) / 4);
          for (let u = -11; u <= 11; u++) for (let v = -11; v <= 11; v++) {
            if (cx2 + u < 0 || cx2 + u >= stride4 || cz2 + v < 0) continue;
            const k = (cz2 + v) * stride4 + cx2 + u;
            const w = clamp((44 - 4 * Math.hypot(u, v)) / 11, 0, 1);
            aprons[k] = Math.max(aprons[k], Math.round(255 * w * w * (3 - 2 * w)));
          }
        }
        for (let z = -edge; z <= edge; z += sample) for (let x = -edge; x <= edge; x += sample) {
          const d2 = x * x + z * z;
          if (d2 > edge * edge) continue;
          const at = clampIndex(p.x - left + x, p.y - top + z);
          const t = clamp((d2 - pad * pad) / (edge * edge - pad * pad), 0, 1);
          zone[at] *= 0.08 + 0.92 * t;
          ridge[at] *= t * t * (3 - 2 * t);
        }
      }
      const stride = tw + 1, coverage = new Uint32Array(stride * (th + 1));
      for (let z = 0; z < th; z++) {
        let sum = 0;
        for (let x = 0; x < tw; x++) {
          sum += water[z * tw + x];
          coverage[(z + 1) * stride + x + 1] = coverage[z * stride + x + 1] + sum;
        }
      }
      const radius = Math.max(1, Math.round(3 / sample));
      function heightAt(X, Z) {
        const x = X / sample, z = Z / sample;
        const x0 = Math.max(0, x - radius), x1 = Math.min(tw, x + radius), y0 = Math.max(0, z - radius), y1 = Math.min(th, z + radius);
        const wet2 = (coverage[y1 * stride + x1] - coverage[y0 * stride + x1] - coverage[y1 * stride + x0] + coverage[y0 * stride + x0]) / ((x1 - x0) * (y1 - y0));
        const idx = clampIndex(X, Z);
        const h = GloryAtlas.height(X, Z, zone[idx]) + ridge[idx] * Math.max(0, 1 - 2 * wet2);
        const shore = 4 * wet2 * (1 - wet2);
        const raw2 = (h * (1 - wet2) - wet2 * 5) * (1 - 0.39 * shore) + shore * (rand(idx) - 0.5) * 0.8;
        const grade = grades.get(idx);
        if (grade) return raw2 + grade.mix * (grade.y - raw2);
        const mix = aprons[apronAt(X, Z)] / 255;
        return mix && wet2 === 0 && coast[idx] * sample > 4 ? raw2 + mix * (5 - raw2) : raw2;
      }
      const detail = new Uint8Array(cols * rows);
      for (const { x, z } of [...spans, ...waterTowns.values()]) {
        const col = Math.floor((x - left) / step), row = Math.floor((z - top) / step);
        const n = Math.ceil(52 / step);
        for (let b = Math.max(0, row - n); b <= Math.min(rows - 1, row + n); b++)
          for (let a = Math.max(0, col - n); a <= Math.min(cols - 1, col + n); a++) {
            const i = b * cols + a;
            detail[i] |= 16;
            if (a > 0) detail[i - 1] |= 4;
            if (b > 0) detail[i - cols] |= 2;
            if (a + 1 < cols) detail[i + 1] |= 1;
            if (b + 1 < rows) detail[i + cols] |= 8;
          }
      }
      const corners = new Float32Array((cols + 1) * (rows + 1));
      for (let z = 0; z <= rows; z++) for (let x = 0; x <= cols; x++) {
        corners[z * (cols + 1) + x] = heightAt(x * step, z * step);
      }
      function altitude(X, Z) {
        const x = clamp((X - left) / step, 0, cols - 1e-3), z = clamp((Z - top) / step, 0, rows - 1e-3);
        const ix = x | 0, iz = z | 0, dx = x - ix, dz = z - iz, k = iz * (cols + 1) + ix;
        const urbanReach = detail[iz * cols + ix] & 16;
        if (urbanReach || Math.max(corners[k], corners[k + 1], corners[k + cols + 1], corners[k + cols + 2]) > 9) {
          const n = urbanReach ? 4 : 2;
          const half = step / n, ix2 = Math.floor(x * n), iz2 = Math.floor(z * n);
          const x0 = half * ix2, z0 = half * iz2, a = x * n - ix2, b = z * n - iz2;
          return Math.max(0, (heightAt(x0, z0) * (1 - a) + heightAt(x0 + half, z0) * a) * (1 - b) + (heightAt(x0, z0 + half) * (1 - a) + heightAt(x0 + half, z0 + half) * a) * b);
        }
        return Math.max(0, (corners[k] * (1 - dx) + corners[k + 1] * dx) * (1 - dz) + (corners[k + cols + 1] * (1 - dx) + corners[k + cols + 2] * dx) * dz);
      }
      GloryAtlas.bake(land, sea, water, coast, cover, ridge, rand);
      const channels = GloryRivers.trace(tw, th, 0, 0, water, coast, rand);
      for (const c of channels) {
        c.x = left + c.x * sample;
        c.y = top + c.y * sample;
      }
      const ocean = GlorySea.mask(tw, th, left, top, sample, water, coast, active, s.cells);
      function quayside(x, z) {
        for (const b of spans) {
          const u = x - b.x, v = z - b.z;
          if (Math.abs(u) > 56 || Math.abs(v) > 56) continue;
          for (const r of b.runs || []) {
            if (r.tail) continue;
            for (let j = 0; j < r.line.length; j += 4) {
              const p = r.line[j];
              if ((p.x - x) ** 2 + (p.z - z) ** 2 < 18 * 18) return true;
            }
          }
          const d = u * b.nx + v * b.nz, t = Math.abs(u * b.nz - v * b.nx);
          if (d > -b.width / 2 - 10 && d < b.width / 2 + (t < 13 ? 17 : 11) && t < 22) return true;
        }
        return false;
      }
      function exposure(x, z) {
        if (!ocean) return 0;
        const i = Math.floor((x - left) / (2 * sample)), j = Math.floor((z - top) / (2 * sample));
        if (i < 0 || j < 0 || i >= ocean.cols || j >= ocean.rows) return 0;
        return ocean.data[2 * (j * ocean.cols + i) + 1];
      }
      return { ocean, exposure, clearance, active, towns, waterTowns, banks, spans, quayside, detail, altitude, corners, heightAt, features, land, sea, wet, channels, continental: sample > 1 };
    }
    function topography(r) {
      const half = step / 2, stride = cols * 2 + 1;
      const layout = new Uint32Array(stride * (rows * 2 + 1)), xyz = [], uv = [], indices = [];
      const fine = /* @__PURE__ */ new Map(), delta = step / 4;
      function vertex(x, z) {
        if (!(x % half || z % half)) return at(x, z);
        const key = z * (W + 1) + x;
        if (fine.has(key)) return fine.get(key);
        const index = xyz.length / 3;
        fine.set(key, index);
        xyz.push(x - W / 2, r.heightAt(x, z), z - H / 2);
        uv.push(x / W, 1 - z / H);
        return index;
      }
      function at(x, z) {
        const k = z / half * stride + x / half;
        if (layout[k]) return layout[k] - 1;
        const index = xyz.length / 3;
        layout[k] = index + 1;
        const h = x % step || z % step ? r.heightAt(x, z) : r.corners[z / step * (cols + 1) + x / step];
        xyz.push(x - W / 2, h, z - H / 2);
        uv.push(x / W, 1 - z / H);
        return index;
      }
      const strip = 32 * step, bands = Math.ceil(W / strip);
      const starts = new Uint32Array(rows * bands + 1);
      for (let z = 0; z < H; z += step) for (let x = 0; x < W; x += step) {
        let edge = function(i, j, hi, hj, X, Z, side2) {
          if (detail & side2) {
            const dx = side2 === 2 ? delta : side2 === 8 ? -delta : 0, dz = side2 === 1 ? delta : side2 === 4 ? -delta : 0;
            const a2 = vertex(X - dx, Z - dz), b2 = at(X, Z), c2 = vertex(X + dx, Z + dz);
            indices.push(centre, i, a2, centre, a2, b2, centre, b2, c2, centre, c2, j);
            return;
          }
          if (Math.max(hi, hj) <= 9 && hi < 0 === hj < 0) {
            indices.push(centre, i, j);
            return;
          }
          const mid = at(X, Z);
          indices.push(centre, i, mid, centre, mid, j);
        };
        if (x % strip === 0) starts[z / step * bands + x / strip] = indices.length;
        const detail = r.detail[z / step * cols + x / step];
        if (detail & 16) {
          for (let j = z; j < z + step; j += delta) for (let i = x; i < x + step; i += delta) {
            const a2 = vertex(i, j), b2 = vertex(i + delta, j), c2 = vertex(i + delta, j + delta), d2 = vertex(i, j + delta);
            indices.push(a2, d2, b2, b2, d2, c2);
          }
          continue;
        }
        const a = at(x, z), b = at(x + step, z), c = at(x + step, z + step), d = at(x, z + step);
        const ha = xyz[a * 3 + 1], hb = xyz[b * 3 + 1], hc = xyz[c * 3 + 1], hd = xyz[d * 3 + 1];
        const upland = Math.max(ha, hb, hc, hd) > 9;
        if (!detail && !upland && (Math.min(ha, hb, hc, hd) > 3 || Math.max(ha, hb, hc, hd) < -3)) {
          indices.push(a, d, b, b, d, c);
          continue;
        }
        const centre = at(x + step / 2, z + step / 2);
        edge(a, d, ha, hd, x, z + step / 2, 1);
        edge(d, c, hd, hc, x + step / 2, z + step, 2);
        edge(c, b, hc, hb, x + step, z + step / 2, 4);
        edge(b, a, hb, ha, x + step / 2, z, 8);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
      geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      const ix = geo.index.array, offsets = new Uint32Array(starts.length);
      starts[starts.length - 1] = ix.length;
      let dest = 0;
      for (let b = 0; b < bands; b++) for (let z = 0; z < rows; z++) {
        const k = z * bands + b;
        offsets[b * rows + z] = dest;
        for (let j = starts[k]; j < starts[k + 1]; j++) ix[dest++] = indices[j];
      }
      offsets[offsets.length - 1] = dest;
      geo.addGroup(0, dest, 0);
      return {
        geo,
        clipGround: groundClip(geo, offsets, strip, bands),
        inkSurface: { ground: geo, offsets, bands, strip, rows, step, cx, cz, left, top }
      };
    }
    function groundClip(geo, offsets, strip, bands) {
      geo.computeBoundingBox();
      const relief2 = Math.max(Math.abs(geo.boundingBox.min.y - 4), Math.abs(geo.boundingBox.max.y - 4));
      let west = -1, east = -1, north = -1, south = -1;
      return (rect, slope) => {
        const extra = relief2 * slope;
        const x0 = clamp(Math.floor((rect.left - left - extra) / strip), 0, bands);
        const x1 = clamp(Math.ceil((rect.left + rect.width - left + extra) / strip), 0, bands);
        const z0 = clamp(Math.floor((rect.top - top - extra) / step), 0, rows);
        const z1 = clamp(Math.ceil((rect.top + rect.height - top + extra) / step), 0, rows);
        if (west === x0 && east === x1 && north === z0 && south === z1) return;
        west = x0;
        east = x1;
        north = z0;
        south = z1;
        geo.clearGroups();
        if (z0 === 0 && z1 === rows) {
          geo.addGroup(offsets[x0 * rows], offsets[x1 * rows] - offsets[x0 * rows], 0);
          return;
        }
        for (let b = x0; b < x1; b++) {
          const start = offsets[b * rows + z0];
          geo.addGroup(start, offsets[b * rows + z1] - start, 0);
        }
      };
    }
    function create(s, map) {
      var _a, _b;
      const scene = new T.Scene(), camera = new T.OrthographicCamera(-1, 1, 1, -1, 10, 8500);
      scene.background = new T.Color(2110521);
      const hemi = new T.HemisphereLight(13821695, 14403770, 1.29);
      const sun = new T.DirectionalLight(16772559, 2.74);
      sun.position.set(cx - 920, 820, cz + 317);
      sun.target.position.set(cx, 0, cz);
      sun.castShadow = true;
      sun.shadow.mapSize.set(3072, 3072);
      Object.assign(sun.shadow.camera, { left: -1010, right: 1010, bottom: -1010, top: 1010, near: 60, far: 2750 });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.bias = -84e-6;
      sun.shadow.normalBias = 0.16;
      scene.add(hemi, sun, sun.target);
      basePlate(scene);
      const r = relief(s, map), tex = stamp();
      if (!wide) {
        tex.canvas.width = W * 2;
        tex.canvas.height = H * 2;
      }
      tex.scale(tex.canvas.width / W, tex.canvas.height / H);
      const surface = texture(tex.canvas);
      const { geo: ground, clipGround, inkSurface } = topography(r);
      const terraces = GloryHighlands.terraces(T, r, inkSurface), summits = /* @__PURE__ */ new Map();
      let terraceKey = "";
      function fitSummits(st, forts) {
        const sites = [];
        for (const [i, u] of forts) {
          const f = r.features.get(i);
          if ((f === "mountain" || f === "hill") && !st.cells[i].buildingKind)
            sites.push([i, u.profile.split(".").at(-2)]);
        }
        const key = sites.sort((a, b) => a[0] - b[0]).join("/");
        if (key === terraceKey) return;
        terraceKey = key;
        terraces.restore();
        summits.clear();
        for (const [i, kind] of sites) {
          const p = B.point(i, st.width), q = GloryDefenses.fitBank(r, p, anchor(p), kind, r.features.get(i));
          const radius = kind === "small_fortress" ? 26 : kind === "large_fortress" ? 30 : 29;
          const feature = r.features.get(i);
          const level = feature === "mountain" && q.fit !== 0 ? GloryDefenses.mountainLevel(kind, {
            x: q.x,
            z: q.y,
            fit: q.fit,
            feature,
            angle: fortAngle(kind, q, i, st, true),
            altitude: r.altitude
          }) : null;
          summits.set(i, { ...q, radius, level });
        }
        terraces.grade(summits.values());
      }
      const soil = GloryAtlas.finish(T, new T.MeshLambertMaterial({ map: surface, color: new T.Color(1.04, 1.12, 1.2) }), "earth");
      const island = new T.Mesh(ground, [soil]);
      island.position.set(cx, 0, cz);
      island.receiveShadow = true;
      scene.add(island);
      const water = new T.Mesh(new T.PlaneGeometry(W, H), GloryAtlas.finish(T, new T.MeshLambertMaterial({ map: texture(r.sea.canvas), color: new T.Color(1.05, 1.11, 1.27) }), "sea"));
      water.position.set(cx, 0, cz);
      water.rotation.x = -Math.PI / 2;
      water.receiveShadow = true;
      scene.add(water);
      const seaMotion = GlorySea.attach(T, water.material, r.ocean);
      const sideFaces = [];
      function rim(x, z, u, v) {
        const a = r.altitude(x, z), b = r.altitude(u, v);
        sideFaces.push(x, a, z, x, -3, z, u, b, v, u, b, v, x, -3, z, u, -3, v);
      }
      for (let x = left; x < left + W; x += step) {
        rim(x, top, x + step, top);
        rim(x, top + H, x + step, top + H);
      }
      for (let z = top; z < top + H; z += step) {
        rim(left, z, left, z + step);
        rim(left + W, z, left + W, z + step);
      }
      const rimGeo = new T.BufferGeometry();
      rimGeo.setAttribute("position", new T.Float32BufferAttribute(sideFaces, 3));
      rimGeo.computeVertexNormals();
      scene.add(new T.Mesh(rimGeo, new T.MeshLambertMaterial({ color: 9464645, side: T.DoubleSide })));
      const fleets = /* @__PURE__ */ new Map(), positions = /* @__PURE__ */ new Map(), fields = /* @__PURE__ */ new Map();
      const landmarks = /* @__PURE__ */ new Map(), defenses = /* @__PURE__ */ new Map(), bridges = [], projection = new Ew4MapViews.Projection();
      const plots = /* @__PURE__ */ new Map(), shores = /* @__PURE__ */ new Map(), wheels = /* @__PURE__ */ new Set();
      const districts = GloryDistricts.controller(T, r, anchor, waterfront, plots, scene, combine, discard, cityStyle);
      const recruiting = (_a = window.GloryCorpsCamp) == null ? void 0 : _a.call(window, T, scene, r, plots, districts, combine, discard);
      const barricades = GloryStreetBarricades.create(T, scene, combine, discard, r);
      const breach = GloryBreach(T, scene, discard);
      const streetSkirmish = GloryStreetSkirmish(T, scene, discard, r, districts, plots, positions, barricades);
      const upgrades = GloryUpgrade.controller(T);
      const cityFlags = GloryCityFlags(T, scene, plots, upgrades, routeHeight, positions, fleets);
      const garrisonImpact = GloryGarrisonImpact(T, scene, routeHeight);
      const woods = GloryWoodland.create(T, scene, r, combine, settle, discard, rand);
      const modelFor = (id) => {
        var _a2, _b2, _c, _d;
        return (_d = (_c = (_b2 = (_a2 = fleets.get(id)) != null ? _a2 : infantry.models.get(id)) != null ? _b2 : cavalry.models.get(id)) != null ? _c : batteries.models.get(id)) != null ? _d : armor.models.get(id);
      };
      const garrison = GloryGarrison.create(
        plots,
        positions,
        upgrades,
        routeHeight,
        woods,
        modelFor,
        r,
        districts,
        GloryStreetView(T, plots, districts),
        streetSkirmish
      );
      const gateDetail = GloryWorkDetail.gateDetail(T, scene, routeHeight, r, discard, garrison, modelFor);
      const fieldDrill = GloryFieldDrill.create();
      const batteries = GloryBatteries.create(T, scene, plots, routeHeight, discard, upgrades, garrison, woods, fieldDrill.posts);
      const cavalry = GloryCavalry.create(T, scene, routeHeight, discard, batteries.berth, r.wet);
      const armor = GloryArmor.create(T, scene, routeHeight, discard, batteries.berth);
      const keeps = /* @__PURE__ */ new Map();
      const training = GloryTraining.create(T, garrison, fleets, keeps);
      const buildingWork = GloryBuildingWork.create(T, scene, plots, r.altitude, discard);
      const fortWork = GloryFortWork.create(T, keeps, r.altitude, scene, discard, buildingWork.sites);
      const loss = GloryLoss.create(T, scene, discard, r.wet);
      const shipPick = GloryNavy.selection();
      const broadside = GloryBroadside.create(T, scene, fleets, positions, routeHeight, discard);
      const workDetail = GloryWorkDetail.create(T, scene, r.altitude, discard, positions, fieldDrill.posts);
      const wildfire = GloryWildfire.create(T, scene, r, positions, workDetail, rand);
      const infantry = GloryInfantry.create(T, scene, routeHeight, discard, batteries.berth);
      const corps = (_b = window.GloryCorpsModel) == null ? void 0 : _b.call(
        window,
        T,
        scene,
        routeHeight,
        discard,
        (id) => {
          var _a2, _b2, _c;
          return (_c = (_b2 = (_a2 = infantry.models.get(id)) != null ? _a2 : cavalry.models.get(id)) != null ? _b2 : batteries.models.get(id)) != null ? _c : armor.models.get(id);
        },
        garrison
      );
      const powder = GloryVolley.powder(T, scene, infantry.models);
      const marchDust = GloryMarchDust(T, scene, routeHeight, infantry.models, batteries.models, armor.models);
      let streams = [];
      const baseGround = {
        kind: "map",
        texture: surface,
        tint: soil.color,
        rect: new T.Vector4(cx, cz, 1 / W, -1 / H)
      };
      const blendSite = (mesh, parts) => GloryArchitecture.blendSite(T, mesh, parts, baseGround);
      function sitePaint(group, item) {
        group.position.copy(item.position);
        group.rotation.copy(item.rotation);
        group.scale.copy(item.scale);
        const colors = combine([group], "stone", true);
        group.position.set(0, 0, 0);
        group.rotation.set(0, 0, 0);
        group.scale.setScalar(1);
        let offset = 0;
        for (const part of group.children) {
          const n = part.geometry.attributes.position.count * 3;
          part.geometry.setAttribute("color", new T.BufferAttribute(colors.subarray(offset, offset + n), 3));
          part.material.vertexColors = true;
          part.material.color.setHex(16777215);
          GloryAtlas.finish(T, part.material, "stone");
          blendSite(part, [part]);
          offset += n;
        }
      }
      function localMesh(item, style) {
        const mesh = combine([item], style), origin = item.position;
        mesh.geometry.translate(-origin.x, -origin.y, -origin.z);
        mesh.position.copy(origin);
        return mesh;
      }
      function plot(i, p, item, style, kind, field, special) {
        var _a2, _b2, _c, _d, _e;
        const mesh = localMesh(item, style), origin = item.position.clone();
        if (urban(kind)) blendSite(mesh, item.children);
        const court = kind && !field && GloryGarrisonPlots(item, kind, special);
        let yard = null;
        if (court) {
          const angle = item.rotation.y + (court.bearing || 0), k = item.scale.x * (court.scale || 1);
          const sn = Math.sin(angle), cs = Math.cos(angle);
          const post = ([x, z, size]) => ({
            x: origin.x + k * (cs * x + sn * z),
            z: origin.z + k * (cs * z - sn * x),
            y: origin.y + court.floor * k,
            scale: size * k,
            angle,
            line: court.line
          });
          yard = { horse: post(court.horse), gun: post(court.gun), foot: post(court.foot), armor: post(court.armor) };
        }
        let fieldPost = null;
        if (field) {
          const [x, z] = field.plot(-0.34, -0.135);
          const at = item.localToWorld(new T.Vector3(x, 0, z));
          fieldPost = { x: at.x, z: at.z };
        }
        const details = kind && item.userData.site ? GloryGarrison.details(T, item, mesh) : null;
        const mast = urban(kind) && GloryRoofPost.mast(item, special, mesh, kind === "factory" ? "industry" : kind);
        const watch = mast && GloryFlagDetail.build(T, mast, GloryRoofPost.frame(T, mast));
        if (watch) mesh.add(watch.root);
        const streets = typeof special === "string" ? special.slice(8, -4) : kind;
        const columnSite = yard && { posts: (_a2 = item.userData.site) == null ? void 0 : _a2.posts, angle: item.rotation.y, scale: item.scale.x };
        const streetEnds = (_b2 = item.userData.avenues) == null ? void 0 : _b2.map(({ to, from, width, artery }) => ({
          artery,
          to: item.localToWorld(new T.Vector3(...to)),
          from: item.localToWorld(new T.Vector3(...from)),
          width: width * item.scale.x
        }));
        plots.set(i, { mesh, origin, mast, watch, streets, streetEnds, program: item.userData.plan, region: (_e = (_c = item.userData.site) == null ? void 0 : _c.region) != null ? _e : (_d = item.userData.site) == null ? void 0 : _d.workStyle, weight: 0, apron: batteries.layout(p), yard, fieldPost, details, columnSite });
        scene.add(mesh);
        return mesh;
      }
      let works, paletteKey = "", worksKey = "", priorState, oldMode;
      const chunks = /* @__PURE__ */ new Map();
      for (const entry of r.active) {
        const { p } = entry, k = Math.floor((p.x - left) / 320) + Math.floor((p.y - top) / 320) * Math.ceil(W / 320);
        let chunk = chunks.get(k);
        if (!chunk) {
          chunk = { entries: [], meshes: [] };
          chunks.set(k, chunk);
        }
        chunk.entries.push(entry);
      }
      function waterfront(p, neighbours = []) {
        let best, score = -Infinity;
        for (let n = 0; n < 48; n++) {
          const angle = n * Math.PI / 24, dx = Math.sin(angle), dz = Math.cos(angle);
          for (let lateral = -15; lateral <= 15; lateral += 3) for (let normal = -24; normal <= 24; normal += 2) {
            const x = p.x + normal * dx + lateral * dz, z = p.y + normal * dz - lateral * dx;
            if (!r.wet(x, z) || r.wet(x - dx * 18, z - dz * 18)) continue;
            const wet = (u, v) => r.wet(x + u * dz + v * dx, z - u * dx + v * dz);
            let quality = 0;
            for (let u = -24; u <= 24; u += 6) {
              quality += 4 * wet(u, -6) + 6 * wet(u, 3) + 4 * wet(u, 12) - 3 * wet(u, -13) - 8 * wet(u, -19);
              if (Math.abs(u) <= 18) quality += 5 * wet(u, 21);
            }
            for (const near of neighbours) {
              const vx = near.q.x - x, vz = near.q.y - z;
              if (near.kind === "port") {
                quality -= Math.max(0, 64 - Math.hypot(vx, vz)) * 4 + Math.max(0, Math.abs(vx * dx + vz * dz) - 8) * 1.7;
                if (near.q.angle != null) quality -= 24 * (1 - Math.cos(angle - near.q.angle));
                continue;
              }
              quality -= Math.max(0, vx * dx + vz * dz + 7) * 2.2;
              const along = Math.max(0, Math.abs(vx * dz - vz * dx) - 23);
              const rear = Math.max(0, Math.abs(vx * dx + vz * dz + 15) - 7);
              quality -= Math.max(0, 38 - Math.hypot(along, rear)) * 3.8;
            }
            const drift = Math.hypot(x + dx * 16 - p.x, z + dz * 16 - p.y);
            const value = quality - 0.75 * Math.hypot(lateral, normal) - 0.47 * drift - Math.max(0, drift - 21) * 6;
            if (value > score) {
              score = value;
              best = { x, y: z, angle, access: { x: x - 19 * dx, y: z - 19 * dz } };
            }
          }
        }
        if (!best) best = { ...p, angle: 0, access: p, landlocked: true };
        return best;
      }
      function anchor(p, margin = 0, drift = 15) {
        let best = { x: p.x, y: p.y }, score = -Infinity;
        for (let k = 0; k < 51; k++) {
          const angle = k * 2.39996, rad = drift * Math.sqrt(k / 50);
          const x = p.x + Math.sin(angle) * rad, z = p.y + Math.cos(angle) * rad;
          const h = r.altitude(x, z);
          let value = Math.min(5, h) * 1.65 - rad * 0.18;
          if (margin) for (let j = 0; j < 14; j++) {
            const a = Math.PI * j / 7;
            if (r.altitude(x + Math.sin(a) * margin, z + Math.cos(a) * margin) < 3) value -= 0.82;
          }
          if (value > score) {
            best = { x, y: z };
            score = value;
          }
        }
        return best;
      }
      function embankment(mesh, parts) {
        const o = mesh.position;
        let exposed = false;
        for (let a = 0; a < 2 * Math.PI; a += Math.PI / 8) {
          if (r.altitude(o.x + 30 * Math.cos(a), o.z + 30 * Math.sin(a)) < o.y - 1.7) {
            exposed = true;
            break;
          }
        }
        if (!exposed) return;
        const v = mesh.geometry.attributes.position.array, points = /* @__PURE__ */ new Map();
        for (let j = 0; j < v.length; j += 3) {
          if (v[j + 1] < -0.01 || v[j + 1] > 1.5) continue;
          const x = Math.round(4 * v[j]), z = Math.round(4 * v[j + 2]);
          points.set(x * 1024 + z, [x * 0.257, z * 0.257]);
        }
        const edge = [...points.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        function chain(list) {
          const line = [];
          for (const p of list) {
            while (line.length > 1) {
              const b = line[line.length - 1], a = line[line.length - 2];
              if ((b[0] - a[0]) * (p[1] - a[1]) > (b[1] - a[1]) * (p[0] - a[0])) break;
              line.pop();
            }
            line.push(p);
          }
          line.pop();
          return line;
        }
        const rim2 = chain(edge).concat(chain(edge.reverse())), top2 = -0.27, floor = -o.y - 1;
        if (rim2.length < 3 || rim2.every(([x, z]) => r.altitude(o.x + x, o.z + z) > o.y - 1.7)) return;
        const faces = [];
        const crest = (x, z) => {
          const delta = r.altitude(o.x + x, o.z + z) - o.y;
          return delta < -1.7 ? top2 : Math.min(top2, delta - 0.45);
        };
        let [u, w] = rim2[rim2.length - 1], prev = crest(u, w);
        for (const [x, z] of rim2) {
          const h = crest(x, z);
          faces.push(
            0,
            top2,
            0,
            x,
            h,
            z,
            u,
            prev,
            w,
            u,
            prev,
            w,
            x,
            h,
            z,
            x,
            floor,
            z,
            u,
            prev,
            w,
            x,
            floor,
            z,
            u,
            floor,
            w
          );
          u = x;
          w = z;
          prev = h;
        }
        const g = new T.BufferGeometry();
        g.setAttribute("position", new T.Float32BufferAttribute(faces, 3));
        const wall = new T.Mesh(g, new T.MeshLambertMaterial({ color: 9800055 }));
        wall.position.copy(o);
        parts.push(wall);
      }
      function settle(group) {
        group.updateMatrixWorld(true);
        const v = new T.Vector3(), foot = r.altitude(group.position.x, group.position.z);
        group.traverse((mesh) => {
          if (!mesh.isMesh) return;
          const g = mesh.geometry, pos = g.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
            const gain = r.altitude(v.x, v.z) - foot;
            pos.setY(i, pos.getY(i) + (group.userData.rooted ? gain : clamp(gain, -2.4, 2.4)) / group.scale.y);
          }
          g.computeVertexNormals();
          const canopy = g.userData.canopy;
          if (canopy) {
            const normals = g.attributes.normal.array;
            for (let i = 0; i < normals.length; i += 3) {
              if (!canopy[i + 1]) continue;
              for (let j = i; j < i + 3; j++) normals[j] = 0.28 * normals[j] + 0.72 * canopy[j];
            }
            delete g.userData.canopy;
          }
        });
      }
      function fortAngle(kind, q, i, st, survey = false) {
        if (kind !== "coastal_fort") return (rand(i * 34) - 0.5) * 0.52;
        return seaward(q, i, st, survey);
      }
      function seaward(q, i, st, survey) {
        const sectors = [];
        if (!survey) for (let d = 0; d < 6; d++) {
          const p = positions.get(B.neighbor(i, d, st.width, st.height));
          if (!(p == null ? void 0 : p.berth)) continue;
          sectors.push(Math.atan2(p.x - 16 * Math.sin(p.angle) - q.x, p.y - 16 * Math.cos(p.angle) - q.y));
        }
        let best = -Infinity, angle = 0;
        for (let j = 0; j < 32; j++) {
          const a = Math.PI * j / 16;
          let score = 0;
          for (const offset of [-0.38, 0, 0.38]) for (let d = 12; d < 76; d += 6)
            score += r.wet(q.x + Math.sin(a + offset) * d, q.y + Math.cos(a + offset) * d) * (1 - d / 105);
          for (const direction of sectors) score -= Math.max(0, Math.cos(a - direction) - 0.78) * 36;
          if (score > best) {
            best = score;
            angle = a;
          }
        }
        return angle;
      }
      function airfield() {
        const item = new T.Group();
        function block(x, y, z, w, h, d, color) {
          const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshLambertMaterial({ color }));
          mesh.position.set(x, y, z);
          item.add(mesh);
          return mesh;
        }
        block(0, -0.24, 1, 45, 0.64, 9, 8678995);
        for (let x = -18; x <= 18; x += 6) block(x, 0.14, 1, 3, 0.16, 0.5, 15722192);
        for (const x of [-7, 7]) {
          block(x, 1.83, -9, 12, 4.1, 8, 11378304);
          block(x, 1.84, -4.95, 9.6, 3.72, 0.21, 4210487);
          for (const side2 of [-1, 1]) block(x, 4.51, -9 + side2 * 2.28, 13, 0.57, 4.91, 6448997).rotation.x = side2 * 0.31;
        }
        return item;
      }
      function landscape(st, forts, chunk) {
        var _a2, _b2, _c;
        const parts = [], wild = [], groves = [], boats = [];
        if (upgrades.moving) for (const { i } of chunk.entries) upgrades.detach(i);
        for (const { i } of chunk.entries) buildingWork.remove(i);
        for (const mesh of chunk.meshes) {
          wheels.delete(mesh);
          seaMotion.forget(mesh);
          discard(mesh);
        }
        chunk.meshes.length = 0;
        for (const { i, p } of chunk.entries) {
          const old = plots.get(i);
          if (old) {
            discard(old.mesh);
            plots.delete(i);
          }
          const wall = (_a2 = shores.get(i)) == null ? void 0 : _a2.mesh;
          if (wall) discard(wall);
          positions.delete(i);
          shores.delete(i);
          landmarks.delete(i);
          fields.delete(i);
          woods.remove(i);
          const c = st.cells[i], kind = c.buildingKind, feature = r.features.get(i);
          if (c.sea && !kind) continue;
          const river = urban(kind) ? r.towns.get(i) : null;
          const lot = districts.site(i), waterTown = kind === "city" && r.waterTowns.get(i);
          const q = waterTown ? waterTown.q : lot ? lot.q : river ? river.q : kind === "port" ? waterfront(p) : urban(kind) ? anchor(p, 25, r.altitude(p.x, p.y) < 3 ? 10 : 4) : !kind && !forts.has(i) && GloryWoodland.valid(feature) ? p : anchor(p, kind === "farmland" ? 23 : 0);
          if (kind) {
            if (kind === "port") {
              const d = 12 + 2 * (Math.min(5, c.buildingLevel || 1) - 1);
              q.berth = q.landlocked ? p : { x: q.x + d * Math.sin(q.angle), y: q.y + d * Math.cos(q.angle) };
            }
            const { special, region } = urban(kind) ? cityStyle(st, i, c) : {};
            if (special) landmarks.set(i, special);
            const field = kind === "farmland" ? GloryFields.plan(i, rand) : null;
            const angle = waterTown ? waterTown.angle : special ? 0 : river && (kind === "city" || !lot) ? Math.atan2(river.nx, river.nz) : (_b2 = lot == null ? void 0 : lot.angle) != null ? _b2 : (rand(i * 34) - 0.5) * 0.72;
            const plan = waterTown ? { angle, exits: [], waterTown } : urban(kind) ? GloryDistricts.design(lot, q, angle, river, i) : null;
            const item = kind === "airfield" ? airfield() : GloryArchitecture.build(T, kind, c.buildingLevel, i, c.name, special, field, 0, region, river, plan, boats);
            if (river) GloryRiverTown.place(item, river, special, kind, lot == null ? void 0 : lot.angle);
            else {
              item.rotation.y = kind === "port" ? q.angle : angle;
              item.scale.setScalar(GloryArchitecture.mapScale(item, kind, special, item.rotation.y));
              item.position.set(q.x, waterTown ? 4.62 : kind === "port" ? 0 : r.altitude(q.x, q.y) + 0.25, q.y);
            }
            if (field) {
              item.rotation.y = field.angle;
              item.position.y -= 0.35;
              fields.set(i, GloryFields.paint(field, r, q, i));
              settle(item);
            }
            const moored = boats.length > 0;
            if (kind === "port" && moored && !GloryHarbor.fitLaunch(q, r, boats[0])) boats.length = 0;
            if (boats.length) seaMotion.moor(boats, item, i, chunk.meshes);
            positions.set(i, q);
            buildingWork.locate(i, item, field);
            const batched = kind === "port" || kind === "airfield";
            if (batched && !upgrades.has(i)) parts.push(item);
            else {
              const mesh = batched ? localMesh(item, "stone") : plot(i, p, item, "stone", kind, field, special);
              if (batched) chunk.meshes.push(mesh);
              if (urban(kind) && !waterTown && !(river == null ? void 0 : river.thames)) embankment(mesh, parts);
              const extensions = [];
              if (urban(kind) && !waterTown) shores.set(i, { rivers: r.banks.get(i) || [], sea: [] });
              if (river) {
                let houses = 0;
                for (const bank of [river, ...river.more]) {
                  if (bank.native) {
                    const outlet = GloryRiverTown.joins(T, bank, item);
                    if (outlet) parts.push(outlet);
                    continue;
                  }
                  const block = GloryRiverTown.make(T, { ...bank, kind }, c.buildingLevel, region, i, (_c = plots.get(i)) == null ? void 0 : _c.streetEnds, boats);
                  seaMotion.moor(boats, block.root, i, chunk.meshes);
                  if (bank === river) houses = block.houses;
                  if (kind === "industry" || kind === "factory" || bank.partner === "industry" || bank.partner === "factory") {
                    const wheel = GloryRiverWorks.wheel(T, bank);
                    chunk.meshes.push(wheel);
                    wheels.add(wheel);
                  }
                  if (upgrades.has(i) && block.root.userData.extension) {
                    const addition = localMesh(block.root, "stone");
                    chunk.meshes.push(addition);
                    extensions.push(GloryRiverTown.extension(item, addition, block.root));
                  } else parts.push(block.root);
                }
                if (river.thames) mesh.userData.thames = true;
                plots.get(i).river = { ...river, houses };
              }
              const extension = extensions.length ? { fronts: extensions.map((x) => x.front), raise: (t) => extensions.forEach((x) => x.raise(t)) } : null;
              if (upgrades.has(i)) upgrades.attach(i, mesh, item, {
                kind,
                level: c.buildingLevel,
                seed: i,
                name: c.name,
                special,
                region,
                field,
                river,
                extension,
                moored,
                mapItem: item,
                paint: (group) => sitePaint(group, item),
                ground: (x, z) => {
                  const c2 = Math.cos(item.rotation.y), s2 = Math.sin(item.rotation.y), k = item.scale.x;
                  return (r.altitude(q.x + k * (x * c2 + z * s2), q.y + k * (z * c2 - x * s2)) - item.position.y) / k;
                },
                conform: field ? (group) => {
                  group.position.copy(item.position);
                  group.rotation.copy(item.rotation);
                  settle(group);
                  group.position.set(0, 0, 0);
                  group.rotation.set(0, 0, 0);
                } : null
              });
            }
            const current = plots.get(i);
            if ((old == null ? void 0 : old.outskirts) && current) current.outskirts = old.outskirts;
          } else if (forts.has(i)) {
            const kind2 = forts.get(i).profile.split(".").at(-2);
            positions.set(i, summits.get(i) || GloryDefenses.fitBank(r, p, q, kind2, feature));
          } else if (feature === "mountain") {
            for (let j = 0; j < (r.continental ? 1 : 7); j++) {
              const angle = j * 2.4 + rand(i), rad = 17 + rand(i * 79 + j) * 16;
              const x = p.x + rad * Math.sin(angle), z = p.y + rad * Math.cos(angle);
              const h = r.altitude(x, z);
              if (h < 5 || h > 15 || r.quayside(x, z) || Math.abs(r.altitude(x - 3, z) - r.altitude(x + 3, z)) > 4) continue;
              const trees = GloryNature.build(T, "timberline", i * 14 + j);
              trees.position.set(x, h - 0.14, z);
              settle(trees);
              wild.push(trees);
            }
          } else if (GloryWoodland.valid(feature)) {
            woods.grow(i, p, feature, groves);
          } else if (feature) {
            const group = GloryNature.build(T, feature, i, null, r.continental);
            group.position.set(q.x, r.altitude(q.x, q.y) - 0.12, q.y);
            group.rotation.y = rand(i) * 6.28;
            group.scale.setScalar(c.installationKind ? 0.5 : 1);
            settle(group);
            wild.push(group);
          }
          if (!c.sea && !feature && !c.installationKind && !positions.has(i) && rand(i) > (r.continental ? 0.97 : 0.83)) {
            const x = p.x + (rand(i + 900) - 0.5) * 47, z = p.y + (rand(i + 300) - 0.5) * 41;
            const y = r.altitude(x, z);
            if (y < 3 || y > 14 || r.quayside(x, z)) continue;
            const group = GloryNature.build(T, "brush", i * 7 + 1);
            group.position.set(x, y - 0.12, z);
            settle(group);
            wild.push(group);
          }
        }
        if (parts.length) chunk.meshes.push(combine(parts, "stone"));
        if (wild.length) chunk.meshes.push(combine(wild, "leaf"));
        if (groves.length) chunk.meshes.push(woods.batch(groves));
        for (const mesh of chunk.meshes) scene.add(mesh);
      }
      function bridge(parts, st, c, i, p, j) {
        var _a2, _b2, _c;
        const k = B.neighbor(i, j, st.width, st.height);
        if (!((_a2 = st.cells[k]) == null ? void 0 : _a2.active)) return;
        const b = B.point(k, st.width), len = Math.hypot(b.x - p.x, b.y - p.y);
        const dx = (b.x - p.x) / len, dz = (b.y - p.y) / len;
        let lo = len / 2, hi = lo;
        for (let d = 10; d <= len - 10; d++) {
          if (!r.wet(p.x + d * dx, p.y + d * dz)) continue;
          lo = Math.min(lo, d);
          hi = Math.max(hi, d);
        }
        const mid = (lo + hi) / 2, x = p.x + dx * mid, z = p.y + dz * mid;
        for (const id of [i, k]) {
          if ((_b2 = shores.get(id)) == null ? void 0 : _b2.rivers.some((b2) => !b2.native && Math.hypot(b2.x - x, b2.z - z) < 19)) return;
        }
        const length = clamp(hi - lo + 13, 26, 43);
        const h = Math.max(5, r.altitude(x - length * dx / 2, z - length * dz / 2), r.altitude(x + length * dx / 2, z + length * dz / 2));
        const style = (_c = [0, 1, 2].find((s2) => c["bridgeStyle" + s2] & 1 << j)) != null ? _c : 0;
        const m = GloryDefenses.bridge(T, style, length);
        m.position.set(x, h, z);
        m.rotation.y = -Math.atan2(dz, dx);
        parts.push(m);
        bridges.push({ x, z, h, dx, dz, length });
      }
      function nearKeep(changes) {
        for (const i of changes) {
          const q = positions.get(i);
          if (!q) continue;
          for (const m of keeps.values()) if ((q.berth || m.userData.bastion || m.name === "coastal_fort") && Math.hypot(m.position.x - q.x, m.position.z - q.y) < 116) return true;
        }
        return false;
      }
      function fieldworks(st, forts) {
        var _a2;
        const oldPosts = new Map(fieldDrill.posts), oldKeeps = new Map(keeps);
        keeps.clear();
        fieldDrill.posts.clear();
        const parts = [];
        defenses.clear();
        bridges.length = 0;
        for (const { i, p } of r.active) {
          const c = st.cells[i], fort = forts.get(i);
          for (let j = 0; j < 3; j++) if (c.bridgeEdges & 1 << j) bridge(parts, st, c, i, p, j);
          const kind = (fort == null ? void 0 : fort.profile.split(".").at(-2)) || c.installationKind;
          if (!kind) continue;
          const field = ["trench", "fence", "bunker"].includes(kind);
          let q = positions.get(i) || anchor(p);
          const prior = field && oldPosts.get(i);
          if (prior && prior.kind === kind) {
            oldPosts.delete(i);
            fieldDrill.posts.set(i, prior);
            defenses.set(i, kind);
            continue;
          }
          if (field || fort && c.buildingKind) q = GloryDefenses.fitBank(r, p, q, kind, r.features.get(i));
          if (q.fit === 0) continue;
          const aim = fortAngle(kind, q, i, st);
          const key = fort && [
            i,
            kind,
            fort.level,
            fort.owner,
            q.x,
            q.y,
            q.fit,
            aim,
            summits.has(i) ? ground.attributes.position.version : 0
          ].join("/");
          const existing = fort && oldKeeps.get(fort.id);
          if (existing && existing.userData.keepKey === key) {
            defenses.set(i, kind);
            keeps.set(fort.id, existing);
            oldKeeps.delete(fort.id);
            continue;
          }
          const item = GloryDefenses.build(
            T,
            kind,
            i,
            (fort == null ? void 0 : fort.level) || 1,
            fort == null ? void 0 : fort.owner,
            { x: q.x, z: q.y, fit: q.fit, angle: aim, altitude: r.altitude, feature: r.features.get(i), terraced: summits.has(i) }
          );
          if (fort) {
            item.rotation.y = aim;
            item.scale.multiplyScalar(q.fit || 1);
          }
          item.position.set(q.x, r.altitude(q.x, q.y) + 0.18 + (((_a2 = item.userData.foundation) == null ? void 0 : _a2.rise) || 0), q.y);
          defenses.set(i, kind);
          if (fort) {
            const m = item.children[0], { position, color } = m.geometry.attributes;
            item.updateMatrixWorld(true);
            const world = position.clone().applyMatrix4(item.matrixWorld);
            GloryAtlas.shelter(world.array, color.array, 0, world.array.length, item.position);
            GloryAtlas.finish(T, m.material, "stone");
            item.userData.keepKey = key;
            keeps.set(fort.id, item);
            scene.add(item);
          } else if (field) {
            const { scale } = batteries.ground(i, p, kind);
            GloryAtlas.finish(T, item.children[0].material, "stone");
            fieldDrill.place(item, i, r.altitude, scale);
            scene.add(item);
          } else {
            settle(item);
            parts.push(item);
          }
        }
        GloryCoastLinks(T, st, r, forts, keeps, positions, plots, parts, shores, districts.groups);
        for (const post of oldPosts.values()) discard(post.group);
        for (const keep of oldKeeps.values()) discard(keep);
        if (works) discard(works);
        works = clusters(parts, "stone");
        scene.add(works);
      }
      function routeHeight(x, z) {
        let h = r.altitude(x, z);
        for (const b of r.spans) {
          const u = x - b.x, v = z - b.z;
          if (b.native || Math.abs(u) > 19 || Math.abs(v) > 19) continue;
          const t = Math.abs(u * b.nz - v * b.nx), a = Math.abs(u * b.nx + v * b.nz);
          if (t < 2.1 && a < b.width / 2 + 1) h = Math.max(h, b.deck + 0.25 - 0.21 * (a / (b.width / 2 + 1)) ** 2);
          else if (t < 13 && a >= b.width / 2 && a < b.width / 2 + 5) h = Math.max(h, b.deck);
        }
        for (const b of bridges) {
          const u = x - b.x, v = z - b.z;
          if (Math.abs(u * b.dz - v * b.dx) > 8) continue;
          const t = (u * b.dx + v * b.dz) * 2 / b.length;
          if (Math.abs(t) < 1) h = Math.max(h, b.h + 1.6 * (1 - t * t));
        }
        return districts.height(x, z, h);
      }
      let seaCoverage;
      function paint(st, mode) {
        tex.drawImage(r.land.canvas, 0, 0, W, H);
        tex.save();
        tex.translate(-left, -top);
        const site = (i) => projection.display(st.cells[i], i);
        const inks = /* @__PURE__ */ new Map();
        const tint = (c) => {
          const value = projection.color(c, mode);
          if (!inks.has(value)) inks.set(value, landInk(value, mode));
          return inks.get(value);
        };
        if (mode !== "scenery") for (const { i, p } of r.active) {
          let c = site(i);
          if (c.sea) {
            const around = Array.from({ length: 6 }, (_, j) => site(B.neighbor(i, j, st.width, st.height)));
            const shores2 = around.filter((n) => (n == null ? void 0 : n.active) && !n.sea && n.owner);
            if (!shores2.length) continue;
            if (shores2.some((n) => n.owner !== shores2[0].owner)) {
              for (let j = 0; j < 6; j++) {
                const n = around[j];
                if (!(n == null ? void 0 : n.active) || n.sea || !n.owner) continue;
                const a = hex[(j + 1) % 6], b = hex[(j + 2) % 6];
                tex.beginPath();
                tex.moveTo(p.x, p.y);
                tex.lineTo(p.x + a[0], p.y + a[1]);
                tex.lineTo(p.x + b[0], p.y + b[1]);
                tex.closePath();
                tex.fillStyle = tint(n);
                tex.fill();
              }
              continue;
            }
            c = shores2[0];
          }
          if (!c.owner) continue;
          polygon(tex, p);
          tex.fillStyle = tint(c);
          tex.fill();
        }
        if (mode === "supply" && st.supplyCoverage) {
          const reach = new Set(st.supplyCoverage);
          seaCoverage != null ? seaCoverage : seaCoverage = stamp();
          seaCoverage.drawImage(r.sea.canvas, 0, 0);
          seaCoverage.save();
          seaCoverage.scale(1 / sample, 1 / sample);
          seaCoverage.translate(-left, -top);
          for (const target of [tex, seaCoverage]) {
            target.fillStyle = "rgba(78,172,143,.33)";
            for (const { i, p } of r.active) if (reach.has(i)) {
              polygon(target, p);
              target.fill();
            }
          }
          seaCoverage.restore();
          water.material.map.image = seaCoverage.canvas;
          water.material.map.needsUpdate = true;
        } else if (water.material.map.image !== r.sea.canvas) {
          water.material.map.image = r.sea.canvas;
          water.material.map.needsUpdate = true;
        }
        for (const [i, patch] of fields) {
          const { x, y } = positions.get(i);
          tex.drawImage(patch, x - patch.width / 4, y - patch.height / 4, patch.width / 2, patch.height / 2);
        }
        GloryRoads.paint(tex, r, positions, bridges);
        for (const { i, p } of r.active) {
          const c = site(i);
          if (c.sea || fields.has(i)) continue;
          if (woods.paint(tex, i, mode === "scenery" || !c.owner ? 1 : 0.44)) continue;
          const spot = positions.get(i) || p;
          if (["desert", "cactus"].includes(r.features.get(i))) {
            const dry = tex.createRadialGradient(p.x, p.y, 8, p.x, p.y, 53);
            dry.addColorStop(0, "#d6ac62ac");
            dry.addColorStop(1, "#d6ac6200");
            tex.fillStyle = dry;
            tex.fillRect(p.x - 53, p.y - 53, 106, 106);
          }
          if (positions.has(i) || r.features.has(i) && r.features.get(i) !== "mountain") {
            const rad = urban(c.buildingKind) ? landmarks.has(i) ? 44 : 40 : positions.has(i) ? 31 : 27;
            const shade = tex.createRadialGradient(spot.x + 2, spot.y + 4, 3, spot.x + 2, spot.y + 4, rad);
            shade.addColorStop(0, "#171a12a8");
            shade.addColorStop(0.56, "#1b1b134e");
            shade.addColorStop(1, "#26251100");
            tex.fillStyle = shade;
            tex.fillRect(spot.x - rad, spot.y - rad, rad * 2 + 5, rad * 2 + 7);
          }
        }
        const rules = manifest.mapDrawing, boundary = rules && image(rules.borderTexture);
        if (mode !== "scenery") for (const { i, p } of r.active) {
          const c = site(i);
          if (c.sea || !c.owner) continue;
          const owner = projection.borderOwner(c, mode);
          let mask = 0, subdivision = 0;
          for (let j = 0; j < 6; j++) {
            const k = B.neighbor(i, j, st.width, st.height), n = site(k);
            if (!(n == null ? void 0 : n.active) || n.sea) continue;
            if (owner !== projection.borderOwner(n, mode)) mask |= 1 << j;
            else if (mode === "district" && Number.isInteger(c.jurisdictionCenter) && c.jurisdictionCenter !== n.jurisdictionCenter && (!Number.isInteger(n.jurisdictionCenter) || i < k)) subdivision |= 1 << j;
          }
          if (!mask && !subdivision) continue;
          const stamp2 = mask && boundary && battlefield.surface.border(mask, rules, boundary);
          if (stamp2) {
            tex.drawImage(stamp2, p.x - 32, p.y - 36, 64, 72);
            tex.globalAlpha = 0.32;
            tex.drawImage(stamp2, p.x - 32, p.y - 36, 64, 72);
            tex.globalAlpha = 1;
          }
          if (!subdivision && (!mask || stamp2)) continue;
          for (let j = 0; j < 6; j++) {
            const edge = 1 << j, border = !stamp2 && mask & edge;
            if (!border && !(subdivision & edge)) continue;
            const a = hex[(j + 1) % 6], b = hex[(j + 2) % 6];
            tex.beginPath();
            tex.moveTo(p.x + a[0], p.y + a[1]);
            tex.lineTo(p.x + b[0], p.y + b[1]);
            tex.strokeStyle = border ? "#282828a0" : "#3c4846b8";
            tex.lineWidth = border ? 6 : 2.6;
            tex.setLineDash(border ? [15, 3] : [5, 5]);
            tex.lineCap = "round";
            tex.stroke();
            tex.setLineDash([]);
          }
        }
        tex.restore();
        surface.needsUpdate = true;
      }
      function sync(st, mode, motions, facings, time, combat, deaths, selected, tour, skip, selectedAt, visibleRect) {
        var _a2, _b2, _c, _d, _e, _f, _g;
        const entry = GloryCityEntry.frame(st);
        if (entry && !tour && !skip) {
          st = entry.world;
          combat = entry.fire;
          deaths = entry.falls;
          selected = void 0;
        }
        let dirty = false;
        if (priorState !== st || oldMode !== mode) {
          const forts = new Map(st.units.filter((u) => u.category === "fort").map((u) => [u.cell, u]));
          const colors = [mode, mode === "supply" ? (_a2 = st.supplyCoverage) == null ? void 0 : _a2.join(".") : ""], works2 = [], lots = [];
          const newPalette = projection.sync(st, map, false);
          for (const { i } of r.active) {
            const c = projection.display(st.cells[i], i), fort = forts.get(i);
            if (c.installationKind || fort || c.bridgeEdges) works2.push([i, c.buildingKind, c.installationKind, fort == null ? void 0 : fort.id, fort == null ? void 0 : fort.profile, fort == null ? void 0 : fort.level, fort == null ? void 0 : fort.owner, c.bridgeEdges, c.bridgeStyle0, c.bridgeStyle1, c.bridgeStyle2]);
            if (GloryDistricts.belongs(st.cells[i].buildingKind)) lots.push(i, st.cells[i].buildingKind);
            colors.push(c.owner, mode === "district" ? c.jurisdictionCenter : "");
          }
          fitSummits(st, forts);
          districts.prepare(st, lots.join(","));
          const palette = colors.join(","), defenseKey = JSON.stringify(works2);
          const tiers = /* @__PURE__ */ new Set();
          let tierOnly = !!priorState && defenseKey === worksKey;
          for (const chunk of chunks.values()) {
            const list = [];
            for (const { i } of chunk.entries) {
              const c = st.cells[i];
              if (c.buildingKind) list.push([i, c.buildingKind, c.buildingLevel, c.name, c.buildingImage, c.buildingStyle, (_b2 = districts.site(i)) == null ? void 0 : _b2.stamp]);
              if (forts.has(i)) list.push([i, "fort", forts.get(i).profile]);
              if (c.installationKind && r.features.has(i)) list.push([i, "clearing"]);
            }
            const key = JSON.stringify(list);
            if (chunk.key === key) continue;
            const shape = JSON.stringify(list.map((row) => {
              if (row.length !== 7) return row;
              const [i, kind, , name, , style, stamp2] = row;
              return [i, kind, name, style, stamp2, urban(kind) ? cityStyle(st, i, st.cells[i]) : null];
            }));
            const sameLayout = !!priorState && shape === chunk.shape;
            if (!sameLayout) tierOnly = false;
            const changed = sameLayout ? chunk.entries.filter(({ i }) => {
              var _a3, _b3;
              return st.cells[i].buildingLevel !== ((_a3 = priorState.cells[i]) == null ? void 0 : _a3.buildingLevel) || st.cells[i].buildingImage !== ((_b3 = priorState.cells[i]) == null ? void 0 : _b3.buildingImage);
            }) : [];
            for (const { i } of changed) tiers.add(i);
            if (changed.length && changed.every(({ i }) => st.cells[i].buildingKind === "farmland"))
              landscape(st, forts, { entries: changed, meshes: [] });
            else landscape(st, forts, chunk);
            chunk.key = key;
            chunk.shape = shape;
            dirty = true;
          }
          if (dirty) {
            districts.refresh(st);
            GlorySeawall.refresh(T, st, r, shores, plots, positions, districts.groups, scene, combine, discard);
          }
          const local = tierOnly && tiers.size ? tiers : null;
          if (dirty || defenseKey !== worksKey) districts.expand(st, shores, positions, forts, woods, local);
          if (dirty && !local) paletteKey = "";
          if (defenseKey !== worksKey || dirty && forts.size && (!local || nearKeep(local))) {
            fieldworks(st, forts);
            worksKey = defenseKey;
            dirty = true;
            if (!local) paletteKey = "";
          }
          if (dirty) seaMotion.breakwaters(keeps, shores, plots);
          if (barricades.sync(st, districts.groups, plots, positions)) dirty = true;
          if (recruiting == null ? void 0 : recruiting.sync(st)) dirty = true;
          if (buildingWork.sync(st)) dirty = true;
          if (!paletteKey) streams = GloryRivers.visible(r.channels, r, bridges, positions);
          if (newPalette || palette !== paletteKey) {
            paint(st, mode);
            paletteKey = palette;
            dirty = true;
          }
          wildfire.sites(st, barricades.embers);
          priorState = st;
          oldMode = mode;
        }
        if (upgrades.sync(time)) dirty = true;
        if (cityFlags.sync(st, time, skip, motions)) dirty = true;
        if (garrison.sync(st, time, motions, combat, deaths, selected, tour, skip, training, visibleRect)) dirty = true;
        if (garrisonImpact.sync(time)) dirty = true;
        woods.begin(time, selected);
        const afloat = /* @__PURE__ */ new Set();
        for (const u of st.units) {
          if (u.category === "fort" || u.layer === "air") continue;
          const motion = motions.get(u.id), moving = motion && B.pose(motion, st.width, time);
          const cell = (_c = moving == null ? void 0 : moving.cell) != null ? _c : u.cell;
          if (!((_d = st.cells[cell]) == null ? void 0 : _d.sea)) continue;
          const p = moving || B.point(cell, st.width);
          afloat.add(u.id);
          let ship = fleets.get(u.id);
          const sailing = (motion == null ? void 0 : motion.path.length) > 1;
          const priorYaw = ship == null ? void 0 : ship.rotation.y, priorSide = ship && Math.sign(ship.scale.z);
          const dock = sailing && cell !== motion.path[0] && cell !== motion.path.at(-1) ? null : positions.get(cell);
          const moored = !!(dock == null ? void 0 : dock.berth) && !p.moving;
          const key = [u.profile, u.owner, u.category, moored].join("/");
          if (ship && ship.userData.key !== key) {
            discard(ship);
            ship = null;
          }
          if (!ship) {
            ship = GloryNavy.build(T, u.profile, side(u.owner), u.category !== "naval", moored);
            ship.userData.key = key;
            GloryAtlas.finish(T, ship.children[0].material, "ship");
            const foam = GloryAtlas.wake(T, ship);
            foam.userData.sharedTexture = true;
            if (moored) foam.material.opacity = 0.29;
            ship.add(foam);
            ship.children[0].castShadow = true;
            ship.children[0].receiveShadow = true;
            scene.add(ship);
            fleets.set(u.id, ship);
            dirty = true;
          }
          if ((deaths == null ? void 0 : deaths.has(u.id)) && priorYaw != null) continue;
          const facing = motion ? p.facing : (_e = facings.get(u.id)) != null ? _e : u.facing === 0 ? -1 : 1;
          let yaw = facing < 0 ? Math.PI + 0.39 : -0.39, x = p.x, z = p.y, scale = woods.scaleUnit(u.id, "sea", motion);
          let sideSign = facing < 0 ? -1 : 1;
          if (sailing) {
            const from = (_f = motion.departureYaw) != null ? _f : motion.departureYaw = priorYaw != null ? priorYaw : yaw;
            yaw = GloryBatteries.course(motion, st.width, time, from);
            sideSign = (_g = motion.departureSide) != null ? _g : motion.departureSide = priorSide != null ? priorSide : sideSign;
            ship.userData.sailed = true;
          } else if (ship.userData.sailed && !moored) {
            yaw = priorYaw;
            sideSign = priorSide;
          }
          if (dock == null ? void 0 : dock.berth) {
            const center = moving ? B.point(cell, st.width) : p;
            const t = clamp(1 - Math.hypot(x - center.x, z - center.y) / 30, 0, 1), k = t * t * (3 - 2 * t);
            x += (dock.berth.x - center.x) * k;
            z += (dock.berth.y - center.y) * k;
            const reverse = sailing || priorYaw != null && moored ? Math.cos(dock.angle - (sailing ? yaw : priorYaw)) < 0 : Math.cos(dock.angle) * facing < 0;
            const a = dock.angle + (reverse ? Math.PI : 0) - yaw;
            yaw += Math.atan2(Math.sin(a), Math.cos(a)) * k;
            scale -= k * (1 - garrison.show(u.id)) * (scale - Math.min(0.81, 34 / ship.userData.waterline.length));
          }
          if (!motion) {
            const pose = { scale };
            garrison.alignPose(u.id, pose);
            scale = pose.scale;
          }
          if (moored && priorSide) sideSign = priorSide;
          const mirror = sideSign * scale;
          if (ship.position.x !== x || ship.position.z !== z || ship.rotation.y !== yaw || ship.scale.z !== mirror) {
            ship.position.set(x, 0.09, z);
            ship.rotation.y = yaw;
            ship.scale.set(scale, scale, mirror);
            dirty = true;
          }
        }
        for (const [id, obj] of fleets) if (!afloat.has(id)) {
          discard(obj);
          fleets.delete(id);
          dirty = true;
        }
        const picked = selected != null && !training.has(selected) && !tour && !skip && !motions.has(selected) && !(combat == null ? void 0 : combat.has(selected)) && !(deaths == null ? void 0 : deaths.has(selected)) ? fleets.get(selected) : null;
        if (shipPick.sync(time, picked, selectedAt)) dirty = true;
        if (fortWork.sync(st, time, selected, selectedAt, training, motions, combat, deaths, tour || skip)) dirty = true;
        if (training.sync(st, time, motions, combat, deaths, tour || skip)) dirty = true;
        if (workDetail.sync(st, time, skip)) dirty = true;
        const garrisons = /* @__PURE__ */ new Map();
        const riding = cavalry.sync(st, motions, facings, time, combat, deaths, garrisons, training);
        const driving = armor.sync(st, motions, facings, time, combat, deaths, garrisons, training);
        if (fieldDrill.update(st, time, motions, infantry.models, r.altitude)) dirty = true;
        const marching = infantry.sync(st, motions, facings, time, combat, deaths, garrisons, fieldDrill.posts, training);
        if (powder.sync(time, combat, tour || skip)) dirty = true;
        const firing = batteries.sync(st, motions, facings, time, combat, deaths, garrisons, training, tour || skip);
        if (woods.sync(garrisons, garrison.lane)) dirty = true;
        if (woods.hospitals(st, { plots, keeps, fleets, groups: districts.groups }, motions, combat, deaths, skip)) dirty = true;
        if (marchDust(st, motions, time, skip || tour)) dirty = true;
        const shooting = broadside.sync(time, combat, deaths, motions);
        const dying = loss.sync(time, deaths, formations, tour || skip);
        if (corps == null ? void 0 : corps.sync(st, motions, time, combat, deaths, selected, training)) dirty = true;
        if (gateDetail.sync(st, tour || skip)) dirty = true;
        if (streetSkirmish.sync(time, tour || skip)) dirty = true;
        if (breach.sync(time)) dirty = true;
        if (garrison.illuminate(motions, corps)) dirty = true;
        return dying || shooting || firing || riding || marching || driving || dirty;
      }
      let animatedSites = false;
      function animateSites(rect, time, near, allowMotion) {
        var _a2, _b2, _c;
        const animate = near && allowMotion;
        const visible = ({ x, z }) => x >= rect.left && x <= rect.left + rect.width && z >= rect.top && z <= rect.top + rect.height;
        const redraw = animatedSites;
        animatedSites = cityFlags.animate(rect, time, near);
        animatedSites = woods.animate(rect, time, animate) || woods.moving || animatedSites;
        if (!redraw && !animate) return animatedSites;
        if (animate) {
          for (const wheel of wheels) if (visible(wheel.position)) {
            wheel.rotation.x = -time * 47e-5;
            animatedSites = true;
          }
        }
        for (const [id, plot2] of plots) {
          if (!plot2.details) continue;
          const show = animate && visible(plot2.origin) && !plot2.weight && !upgrades.has(id);
          plot2.details(time * 1e-3 + id * 0.72, show);
          animatedSites || (animatedSites = show);
        }
        if (animate) for (const model of cavalry.models.values()) {
          if (!model.userData.guard) continue;
          if (!visible(model.position)) continue;
          (_b2 = (_a2 = model.children[1].userData).flutter) == null ? void 0 : _b2.call(_a2, time * 1e-3, 0);
          animatedSites = true;
        }
        if (animate && (corps == null ? void 0 : corps.animate(visible, time))) animatedSites = true;
        if (animate) for (const model of batteries.models.values()) {
          const e = model.userData.escort;
          if (!(e == null ? void 0 : e.root.visible) || e.weight !== 1 || e.actors[0].walk) continue;
          if (!visible(model.position)) continue;
          e.actors[0].update({ time: time * 1e-3, cover: e.actors[0].cover });
          animatedSites = true;
        }
        if (animate) for (const [id, model] of infantry.models) {
          const d = model.userData;
          if (d.guard !== 1 || d.onGate || !((_c = d.colours) == null ? void 0 : _c.root.visible) || d.impact) continue;
          if (!visible(model.position)) continue;
          const cover = garrison.cover(id);
          if (!cover) infantry.patrol(d, time);
          d.colours.update({ time: time * 1e-3, cover });
          animatedSites = true;
        }
        return animatedSites || redraw;
      }
      const animations = [
        loss,
        powder,
        wildfire,
        workDetail,
        gateDetail,
        streetSkirmish,
        breach,
        fortWork,
        training,
        shipPick,
        garrison,
        garrisonImpact,
        batteries,
        cavalry,
        infantry,
        armor,
        fieldDrill,
        upgrades,
        broadside
      ];
      function clearPresentation() {
        batteries.clear();
        powder.clear();
        training.clear();
        fortWork.clear();
        wildfire.clear();
        loss.clear();
        breach.clear();
        barricades.open(null);
        gateDetail.clear();
        garrison.clear();
        cityFlags.reset();
        garrisonImpact.clear();
      }
      const formations = [fleets, keeps, infantry.models, cavalry.models, armor.models, batteries.models];
      function renderTowns(renderer) {
        const hidden = [], moved = [];
        try {
          woods.camps.visible = false;
          for (const group of formations) {
            if (group === keeps) continue;
            for (const model of group.values()) if (model.visible) {
              hidden.push(model);
              model.visible = false;
            }
          }
          for (const { mesh, origin, weight } of plots.values()) if (weight) {
            moved.push([mesh, mesh.position.clone(), mesh.scale.clone(), mesh.visible]);
            mesh.position.copy(origin);
            mesh.scale.setScalar(1);
            mesh.visible = true;
          }
          renderer.render(scene, camera);
        } finally {
          woods.camps.visible = true;
          for (const model of hidden) model.visible = true;
          for (const [mesh, pos, scale, visible] of moved) {
            mesh.position.copy(pos);
            mesh.scale.copy(scale);
            mesh.visible = visible;
          }
        }
      }
      let lastLight = "";
      function illuminate(x, y, span, rect) {
        if (!wide) return false;
        const scale = Math.min(3.32 * sample, Math.max(0.66, Math.ceil(span / 256) * 256 / 1010));
        const ax = Math.round(x / 192) * 192, ay = Math.round(y / 192) * 192;
        const distance = 1010 * scale, flat = Math.hypot(920, 317);
        const east = rect.width / 2 + 96, south = rect.height / 2 + 96;
        const spanX = (317 * east + 920 * south) / flat;
        const spanY = (920 * east + 317 * south) / flat * 820 / Math.hypot(flat, 820) + 64;
        const limit = (d) => Math.min(distance, Math.max(384, Math.ceil(d / 64) * 64));
        const right = limit(spanX), top2 = limit(spanY);
        const key = [ax, ay, scale, right, top2].join("/");
        if (lastLight === key) return false;
        lastLight = key;
        sun.position.set(ax - 920 * scale, 820 * scale, ay + 317 * scale);
        sun.target.position.set(ax, 0, ay);
        Object.assign(sun.shadow.camera, { left: -right, right, top: top2, bottom: -top2, far: 2750 * scale });
        sun.shadow.camera.updateProjectionMatrix();
        return true;
      }
      function working(cell, id) {
        var _a2;
        return workDetail.has(cell) || ((_a2 = fortWork.pose(id)) == null ? void 0 : _a2.kind) === "build";
      }
      function release() {
        batteries.clear();
        fortWork.clear();
        buildingWork.clear();
        wildfire.dispose();
        workDetail.clear();
        seaMotion.dispose();
        training.clear();
        cityFlags.clear();
        upgrades.clear();
        breach.clear();
        gateDetail.clear();
        garrison.clear();
        garrisonImpact.clear();
        broadside.clear();
        loss.clear();
        sun.shadow.dispose();
        discard(scene);
        scene.clear();
      }
      return {
        scenario: s.scenario,
        scene,
        camera,
        inkSurface,
        shores,
        sync,
        corps,
        clearPresentation,
        get ensembles() {
          return districts.groups;
        },
        get moving() {
          return animatedSites || woods.moving || animations.some((animation) => animation.moving);
        },
        training,
        seaMotion,
        wildfire,
        fortWork,
        workDetail,
        working,
        buildingSite: (i) => buildingWork.sites.has(i),
        get shipsMoving() {
          return shipPick.moving;
        },
        animateSites,
        get animatedSites() {
          return animatedSites;
        },
        clipGround,
        renderTowns,
        garrison,
        streetSkirmish,
        breach,
        barricades,
        cityFlags,
        garrisonImpact,
        plot: (i) => plots.get(i),
        court: (i) => {
          var _a2;
          return (_a2 = plots.get(i)) == null ? void 0 : _a2.yard;
        },
        illuminate,
        release,
        batteries,
        cavalry,
        infantry,
        armor,
        fieldDrill,
        upgrades,
        keeps,
        loss,
        broadside,
        get streams() {
          return streams;
        },
        altitude: r.altitude,
        active: r.active,
        positions,
        fleets,
        landmarks,
        defenses,
        bridges,
        routeHeight,
        projection
      };
    }
    return create(state, tiles);
  }
  return { bounds, create: build };
})();
window.GloryTerrainTypes = { "world1805": "AwEBAQEDAQEBAQEDAwMDAwMDAwMDAwMDAwMDAwMDAQMDAwMDAwMDAwMDAQEBAQEBAQEDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAQEBAwEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwEBAwMBAQEBAQEDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAQEBAQEDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAQMDAwMBAQEBAQEBAwMDAwMBAQMDAQMDAwEDAwEBAQMDAwEBAwMBAwEBAwMDAwMDAwMDAwMDAwMDAwMDAQEBAQEBAQMDAwMDAwMDAwEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAwMDAwMDAwMDAwMDAwMDAwEBAQEBAQEBAQEBAwMBAwMDAQMDAwMDAwMDAwMDAwEDAQEDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwEBAwMDAwMDAwMDAwMBAwEBAwMBAwMDAwMBAQEBAQEBAQMDAwMDAwMDAwMDAwMDAwMDAwMDAQEBAQEDAwMDAwEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAwMBAQEJCQkJAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwEDAQMDAwMDAwMDAwEDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMBAQMDAwMDAwMBAQMDAwMDAwMDAQMDAQEBAQEBAQEBAQEBAQEBAQMDAwMDAQEBAQMDAwMDAwMBAQMDAwMDAQEBAQMBAQEDAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQkJCQMDAwMDAwMDAwMDAwMDAwMDAwEBAwMDAQMDAwMJCQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAQMBAwMDAwMDAwMDAQMDAwMDAwMDAQMDAQEBAQEBAQEDAwMDAwMDAwMDAwMDAQEDAwMDAwMBAQMBAQEDAwMBAQEBAQEDAwMDAwMBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQkJCQkJAwMDAwMDAwMDAwMBAQEBAwMDAwMDAwMDAwEBAQMDAwMJCQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAQEBAQMDAwMDAwMDAwMDAwMDAwEBAwMBAwMDAwEBAQEBAQEBAQEBAQEBAwMDAwMDAwMDAwMDAQEBAQEDAwEBAQEBAQMDAwMBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQkJCAkJCQkJAwMDAwMBAwMDAwMDAwEBAwMDAwMDAwMDAwMDAwMDAwMDAwMJCQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAQEBAQMDAwMDAwMDAwMDAwEDAwEBAQEBAQMBAQEBAQEBAQEBAQEBAQEBAQEBAQMDAwMDAwEDAwEBAQEBAwMBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEJCQkJCQkJCQMDAwMDAwMDAwMDAwMBAQEDAwMDAwEBAQMDAwMDAwMDAwMDAwMDCQkDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAQEBAwMDAwMDAwMDAwEDAwMDAQEBAQEBAQEBAwMBAQMDAwMDAwMDAwMDAwEBAQEBAQEBAQMDAQEBAQEDAwEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQkJAwMDAQMDAwMDAwMDAwMDAQEBAQEDAwMDAQMBAQMDAwMBAwMDAwMDAwMJCQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMBAQEBAwMDAQMDAwMDAwEDAwMDAQEBAQEBAQEBAQEBAQEDAwMDAwMDAwMDAwMDAwMBAQEBAQEBAQEBAQEBAwEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQMDAwMDAwMDAwMDAwMDAwMDAQEBAQEDAwMDAQMBAwEBAQMDAQMDAwMDAwMDCQADAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMBAQEBAwMDAwEDAwMDAwMDAwMBAQEBAQEBAQEBAQEBAQEBAwMDAwMDAwMDAwMDAwMDAQEBAQEBAQEBAQEBAwEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMBAQEBAQEBAQEBAQMDAwMDAwMDAwMDAwMJAAMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwEDAQEBAQEBAQMDAQEBAwMDAwMDAQMDAQEBAQEBAQEBAQEBAQEDAwMDAwMDAwMDAwMDAwMDAwEBAQEDAwEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAwEBAQEBAQEBAQEBAwMDAwMDAQEDAwMDAQEBAwMDAQEAAQEBAQEBAQMDAwMDAwMDAwMDAwMBAwMDAwMDCQADAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwEBAQEDAQEBAQEBAQMBAQEBAwMDAwMDAQMDAQEBAQEBAQEBAQEBAQMDAwMDAwMDAwMDAwMDAwMDAwMDAQMDAwMBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAwMDAQEBAQEBAQEBAQEBAwMDAQEBAQEDAwEBAQMDAQMDAwMBAQEBAQEDAQMDAwEDAwMDAwMDAwEDAwMDAwMJAAMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAQEBAQEDAQEBAQEBAQEDAQEBAwMDAwMDAwMDAQEBAQEBAQEBAQEBAQEBAQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAwMBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQMDAwMDAwMDAwMBAQEDAQEBAQEDAwMDAwMDAwMDAwMDAwMDAwMDCQADAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAQEBAQEDAQEBAQEBAQMDAQEBAwMDAwMDAwEDAwEBAQEBAQEBAQEBAQEBAQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAwMDAwMBAQEBAQEBAQEBAQEBAwMDAQEBAQMDAwMDAwMDAwEBAQEBAQEDAQMDAwMDAwMDAwMDAwMDAwMDAwMJCQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMBAQEBAQMBAQEBAQEBAQEBAQEBAQMDAwMDAwMDAwMBAQEBAQEBAQEDAwEBAQEBAwMDAwMDAwMDAwMDAwEDAwMDAwMBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQMDAwEBAQEBAQEBAQEBAQEBAAAAAAMBAQEDAwMDAwMDAwEBAQEBAQEDAwMDAwMDAwMDAwMDAwMDAwMDAwMJCQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMBAQEBAQMDAQEBAQEBAQEBAQEBAwMDAwMBAwMDAwMDAQEBAQEBAQMBAQEBAQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEDAwMDAwEBAQEBAQEBAQEBAQEDAwMBAwEBAwEBAwADAQEBAQEBAQEBAQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMJAAMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAQMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwEBAQEBAQMBAQEBAQEBAQEBAQEBAQMDAwMDAwMBAwMDAwMDAQEBAQEBAQEDAwMDAwMDAwMDAwEDAwMDAwMDAwMDAwMDAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQMDAQMDAwMDAQEBAQEBAQEBAQEBAwMDAwEAAAABAQEBAQMBAQEBAQEBAQMDAwMDAwMDAwMDAwMDAwMDAwMDAQMJCQMDAwMDAwAAAwMDAAAAAAMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAQMDAwMDAwMDAwMDAwMDAwMDAwMDAwEBAQEBAQMDAwEBAQEBAQEBAQEBAQAGBgYGBgYGAAYGAAAABgEBAQEGBgYABgYGBgYGBgYAAAAGBgYBBgYAAAYBBgAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBBgYGAQEGBgYGBgEBAQEBAQEBAQEBBgYBAQEBAQEBBgEBAQEBAQEGBgABBgYGAAYGBgYGAAAGBgYGAAYAAAYAAAgJAAAAAAAAAAAAAAAAAAAAAAYGBgYGBgYGBgAGBgAGBgYGBgYGBgYBAAYGBgAGBgYABgAGBgYGBgYGBgYABgEBAQEBAQYBAQEBAQEBAQEBAQEBAQEGBgYGBgAABgAABgYGBgEBAQEBBgYGAAYBBgYGAAAGBgYGBgYGBgAGBgYGAQYABgEBAQEBAQEBAQEBAQEBAQEBAQEGAAYGAQYBAAAGBgYBAQEBAQEBAQEBBgYGBgYBAQYGBgEBAQEBAAYGBgYGAAYABgYGBgYGBgAGBgYABgYGBgAGAAAJAAAAAAAAAAAAAAAAAAAAAAYAAAAGAAYABgYABgYABgAGBgYABgYBAQYGBgYGAAYGBgAGAAYGBgYAAAYGAAYGAQEBAQYGAQEBAQEBAQEBAQEBAQYICAAGBgEGBgYGBgYAAAEBAQEBBgYGAQEBAQEGAAYAAAYGAQAGAAYGBgABAAYABgEBAQEBAQEBAQEBAQEBAQEBAQAGAAYGAQEBBgYGAAYBAQEBAQEBAQYGBgYGBgYABgAGAAYGBgYABgYGBgYGBgYGBgYGAAYGAAYGBgYGBgYGBgYAAAgJAAAAAAAAAAAAAAAAAAAAAAAABgYAAAAGAAYGAAYGBgAGAAYGAAEBBgYGBgYABgYABgYGBgYGBgAGBgYGBgYGAQEBAQYBAQEBAQEBAQEBAQEBAQEICAYAAAYGBgYGAAYABgYGAQEBBgYGBgAGBgAABgAAAAYGAAAGBgYGBgYGBgYGBgABAQEBAQEBAQEBAQEBAQEBAQEBBgAAAQYGBgYABgYAAQEBAQEBAQAGBgAGBgAABgYGBgYABgAABgYABgYGBgYABgAGBgAGBgAAAAYABgYGBgYAAAAJAAAAAAYGAAAAAAAAAAAAAAAGBgYGBgYGBgAGBgAABgYGBgYGBgEGAAYGBgAGBgAGBgYABgYABgYGBgYGBgYGBgEBAQABAQEBAQEBAQEBAQEBAQAICAAAAAEABgYABgYAAAEGAQEBBgYGBgYGAAYAAAYGBgYAAAEGBgYGBgYGBgYGBgEBAQEBAQEBAQEBAQEBAQEBAQEGAAYGAQYGAAAABgYGBgEBAQEABgYGBgYGBgYGAAAABgYGBgAGBgYABgYAAAAGAAAABgAABgYGBgYGBgYABgAGAAAJAAAAAAAAAAAAAAAAAAAAAAAGBgYAAAYGBgAGBgAABgYGBgYGAQYABgAGBgYAAAAGAAYAAAYGBgYGBgYABgYGAQEBAQYBAQEBAQYBAQEBAQEBAQAICAgAAAYGBgYGBgAGBgYGAQEBAQYGAAYABgYAAAYGBgYGAAAGBgAGAAAGBgYGBgEBAQEBAQEBAQEBAQEBAQEBAQEGBgYBAQYAAAYGBgYGAAEBAQEABgAGBgYGAAYGAAAABgYGBgAGBgYGBgYGBgYABgAGBgYABgYGBgYGBgYGBgAAAAADAAAAAAAAAAAAAAAAAAAAAAAGAAAGBgYGAAAGBgYGBgAGBgABAAAABgYGAAYGBgYGAAAABgAGBgYGBgYGBgYGBgEBAQEBAQEBBgEBAQEBAQEBAQEDAwYAAAEGBgYGAAYGBgYAAQEBBgYGBgAGBgYABgYABgAGBgYGAQEGBgYGBgYGAAEBAQEBAQEBAQEBAQEBAQEBAQYGAQEBBgYABgYGBgYGAQEBAQAGBgYGBgYGBgAABgAAAAAGBgYAAAYGAAAGBgAGBgYGBgYGBgAGBgAABgYGAAAAAAAAAAAAAAAABgAAAAAAAAAABgYGAAYAAAYGBgYGBgAGBgYGAQEGBgYABgAGAAYGBgYGAAYGAAYGBgYGAAAGBgYAAQEBAQEBAQEBAQEBAQEBAQEBAQEJAwgAAAYGAAAGAAYGBgYGAAEGBgAGBgEGBgYGBgYAAQAGBgYGBgEBBgYGBgYGBgEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAYGBgYGBgEBBgYABgAGAAYABgYGBgAAAAAABgYGAAYGBgYABgYGAAYGBgYGBgYGBgYGBgAGAAAGAAAIAAAAAAAAAAAAAAAAAAAAAAYGBgAGAAAABgYGAAYAAAYGAAYABgYGBgYAAAYGBgYAAAAGBgAGBgAGAAYGAAYAAQEBAQEBAQEBAQEBAQEBAQEBAQEJCQgAAAAGBgYGBgYGBgYAAAAGBgAGBgYGAAYGBgEABgYGAAAGBgEAAAAGBgAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAAAAYABgYGAQAGBgYABgYGBgYGAAYGBgYABgYGBgYGAAYGCAgIBgYGAAYGBgYGBgYGBgYAAAYAAAAAAAAAAAAAAAAAAAYGBgAAAAAGAAYICAgIBgYGBgYGBgYGAAYGAAAGBgYGBgYABgYABgYGBgYGAAAABgYAAAYGAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEJCQMAAAAGBgYGBgAGBgYGBgYGAAYABgYABgYAAAEGBgYGAAYGAAYGBgYGAAYAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAGBgAGAAYABgYGBgYABgYGBgYGAAYABgYGCAgDCAAGBgAGAAAABgYGAAYGBgAAAAAGAAAAAAAAAAEAAAAGBgAABgAGAAgIAwMICAYGAQYABgYGAAYGBgYGBgAGAAYGBgAGBgYGBgYGBgAGAAAABgYGBgYGBgEBAQABAQEBAQEBAQEBAQEBAQEJCQMAAAYAAAEGBgYGBgYGAAYABgYGBgAGBgYGAAYGBgYGBgYGBgYGAAEBAQEBBgEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBgAGAAYABgAGAAYABgYGBgAGAAYGBgAGBgYICAMDCAYGAAAGBgAABgAGBgAAAAAAAAAAAAAAAAAAAAAAAAAAAAYAAAAACAgDCQMDCAgICAYGBgYGBgYGBgYGBgYABgYAAAYGBgYGBgYGBgYABgYGBgYABgYABgEBAQEBAQEBAQEBAQEBAQEBAQEJCQkABgAGAAAGBgYGBgYGBgYGBgAGAAYGBgYABgYGBgYGBgYBBgYGBgEBAQYBAQYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEGBgEBBgYGAAYGAAAGBgYAAAAAAAYGBgYABgYGBgAICAMJCQgIAAYGBgYABgYAAAAAAAAAAAAABgAAAAAAAAAAAAAGAAYGBgAABgEDCQkJCQMDAwgGAAYGBgYGBgYAAAYGBgYGBgYGBgYABgYAAAYGBgYGBgYGBgAABgEBAQEBAQEBAQEBAQEBAQEBAQEJCQkAAAAAAAYGBgAABgAGAAYGAAYGAAYGBgYGAAYABgYABgYGAAYBAQYGAQYBBgABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEGBgYGBgYABgAGBgYGBgYAAAAABgYGBgAACAgICAYIAwkJCQgIAAYGAAYGBgYAAQAAAAAAAAAABgAAAAAAAAAAAAYABgYGAAYGCAEJCQkJCQkJAQMICAAGAAYAAAYGAAYABgYGBgYGAAAGAQYGBgAGBgYGBgYGAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkDAAAAAAYBAQYGBgYGAAEBBgYABgAABgYGAAYGBgYGBgAGBgEBBgAAAAEBAQYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEABgEBBgYGAAAGAAYGAAYGBgYGBgYGBgAAAAAICAgICAAGAAMJCQkDCAYGBgAGBgYGAAAAAAAAAAAABgAAAAAABgAABgAGAAAGBgYGCAEJCQkJCQkJCQkJAwgICAgIBgYGAAAAAAYGBgAGBgYGBgYGAAYABgAABgYGAAAGBgABAQEBAQEBAQEBAQEBAQEBAQEJCQkIAAAAAAEBBgYBAAYAAAAGBgYGBgYGBgEBAQYGBgYGAAYGBgYGBgYGAQEBBgYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAABgYGBgAABgAABgYABgYGAAAABgYGBgAGCAgICAMDCAgICAMJCQkDCAYGBgYGBgYAAAAAAAAGAAAGBgAAAAAGAAAAAAYGAAYGAAAGCAMJCQkJCQkBCQkJCQMDAwMICAYGAAAAAAAABgYGAAYGBgYGBgYGBgYGBgYAAAYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJAAYGAAEBAQEGBgYGBgYABgYABgAGBgAGBgYABgYGAAAGAAYGBgABAAEBBgYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQYGBgYGBgAGAAAAAAYABgAGBgYGBgAABgAICAgDCQkJCQMIAAAICQkACQgIAAYGAAAAAAAAAAAGAAAGBgYGBgAABgAGBgYGBgAGBgYGBggDCQkJCQkJCQkJCQkJCQkJAwgIBgAAAAYGBgYGBgYGAQYABgYABgYGBgAGBgYGBgEBAQEBAQEBAQEBAQEBAQEBAQEJCQkIAAAAAQEBAQEABgYGBgYGBgYGBgEGBgYGAAYGAAYGAAYGBgAGAAAAAQEBBgYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBgYGBgYGBgYGBgAGAAYGAAEICAgICAMDCQkJCQkJCQMIAAAICQAJCQgGAAAGAAAAAAABAAAAAAAGBgAGAAYGAAAABgYGAAAGBgYGBggDCQkJCQkJCQkJCQkJCQkJAwgAAAAAAAAGBgYABgAGBgYGBgYGBgYABgYGBgABAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJAAAAAAEBAQEGBgAGAAYGAAYGBgYGBgYGBgYGBgYAAAYGAAYGAAYAAQEAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEGBgYABgYGAAYGBgYGCAgIAwMDCQkJCQkJCQkJCQkDCAYGAAAJCQkDCAYGAAAAAAAAAAYAAAAGBgYGAAYAAAAABgYABgYGAAAGAAgICAMDAwkJCQkJCQkJCQkJCQMIBgAAAAAABgYGAAYGBgYGBgYGBgYGBgYABgYBBgEBAQEBAQEBAQEBAQEBAQEBAQEJCQkICAAGAQEBAQEGBgAGBgYGBgAABgYGAQYGAAYGBgYAAAYGAAYGAAYGBgEGAQYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEABgAGBgYGBgYGBggACQkJCQkJCQkJCQkJCQkJCQMIAQAGAAMJCQkDCAYAAAAAAAAAAAEAAAAGBgYGBgAGAAAABgABBgYBBgYGBggICAgICAMDCQkJCQkJCQkJCQgGBgYGBgYGBgYGBgYGAAYGBgYGAAYGBgYGBgEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJAAAGBgAAAQYBBgYAAAYABgYABgYGBgYGBgYABgYAAAAGBgYABgAGAQYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBgYGBgYGBgYGCAEDCQkJCQkJCQkJCQkJCQkJCQkIBgYABgADCQkJCQgAAAABAAAAAAEAAAAGBgAAAQYGBgYGBgEABgEBBgAAAAYGCAgICAgICAMDAwMJCQkJCQgIBgAGBgYAAAYGAAYGBgYGAAYGBgYGBgYGBgYBBgEBAQEBAQEBAQEBAQEBAQEBAQEJCQkDAAAGBgAGBgEBAQEABgYABgYGBgAGBgYGAAYGBgAGAAYGAAYGBgAAAAYGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBgYABgAGAAYIAwkJCQkJCQgJCQkJCQkJAwMICAAGAAAABgAIAwkJCQgAAAEBAQABAQEAAAAABgYABgYGAAYGBgYGAAYGBgYBAAYABgYGBgYACAgICAMDCQkJAwgGAAAAAAAABgYGBgYGAAYGBgYABgYGBgYGBgEBAQEGAQEBAQEBAQEBAQEBAQEBAQEBCQkJCAAGBgYGAQEBAQEBAQYGBgAGBgAGBgYABgYGAAYGBgYGBgYGAQYAAQYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQYGBgYGBgAIAwkJCQkJCQkJCQkJAAMDCAgICAgAAAAAAAYGCAMJCQkAAAEBAQAGAQEGAAAABgYGAAYABgAGBgEGAAYGAAYGBgAGBgYABgYABggGBggIAwkDAwgIBgAABgYGAAYGBgAGBgYGBgYGBgYGBgYGBgYBAQEBAQEBAQEBAQEBAQEBAQEBAQEJCQkJAAYABgYBAQYGAQEBAQYABgAGAAYGAAAGBgYGBggICAAGAAYGBgEBBgYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBgYGBgAGBgAICQkJCQkAAAADAwEBAQAAAQYGBgYGBgAABgYGAAMJCQAGAQEBAQYGBgYAAAYGBgYBBgYGBgYGAAYGAAYGAAYGAAYGBgAGBgAICAAGBgYGCAgICAgGBgYGBgAABgYABgYGBgYGBgYGBgYAAAEGBgEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJAwAGBgYAAQEAAQEGAQEABgAABgYGBgYGBgYBCAgICAgICAAGBgEBBgABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQYABgYGBgYICQkJCQkJAwAAAAYGAQEGAAYGAAYGBgAACAYGBggDCQAIAAEBAQEGAQEGBgAGAAAGBgAAAAYAAAYAAAYABgAGAAYGBggICAgICAgGBgAGBggICAYGBgYGBgYGAAYGAAYGBgYABgYGAAYGBgYAAAEBAAEBAQEBAQEBAQEBAQEBAQEBAQEJCQkJCAYGBgABBgYGAQEGAQYBBgYAAAAGBgAACAgIAwkJAwMIAAYAAQEGAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAABgAGAAYICQkDCAADCAgIBgEBAQEBAQYGAAYABggDCAgGBggDAAABAQEBAQYBAQEICAAABgYGBgAGAAYGBgYGBgYGBgYGBgYGAAgICAgDAwgGBgAGBgAGBgYGBgYABgAABgYGBgYGBgYGBgYGAAYGBgYGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJAAAABgYAAQYGAQEGBgYBAAYGBgYGAQAGCAgICQkJCQkDCAgGAQEABgEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAEAAQEBAQIAwkJAQgJCQMIBAABAQEBAQEEBAQEBAgDAwgEBAAIAAAAAQEBAQEBAQEBAwgABgYGBgAGBgYABgYGBgYABgYGBgYICAgIAwMJCQMIBgYAAAAAAAQEAAQEBAQEAAAEAAQABAQEAAQEBAQABAQEAAEBBAEBAQEBAQEBAQEBAQEBAQEBAQEJCQkJCAAGBgYBAAYBAQEGAAYGBgEBBgEABggICAgJCQkJCQgIAQEBAQYGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBAQEBAAEBAAACAgBAQEJCQgICAQBAQEBAQAEBAAECAgJCAgIBAQIBAQBAQEBAQEBAQEBCQAGBgYGBgYGAAYABgYABgYAAAAGBggICAgJCQkJCQgGBgAGAAAAAAQABAAEBAAABAQEBAQEBAAAAAQEBAAEBAAEAQEBBgEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCAAGBgYGAQYABgEAAAYGAQEBAQEAAAgICAgBCQkJCQkBCAEBAQEGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAQEBAAEBAQACAgEAQEBCQkICAQEBAEBAQEBBAQEBAgICQgIAAQACAQAAQEBAQEBAQEBCQgABgYGBgYGBgYGBgAAAAYGAAYAAAgICAgJCQkJCQkIAAAAAAAABgQEBAQEBAQABAQEBAAEBAAABAQEBAQEBAQEAQEBBgYBAQEBAQEBAQEBAQEBAQEBAQEJAQkJCAAGBgABBgYGAQEGBgEBAQEBAQEGBggICAkJCQkJCQgBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBAAEBAQBAAEECAgICAgIAAEEBAEBAQEBCQkJCAQABAEBAQEBAQEEAAgJCQgIBAAEBAQBAQEBAQEBAQEBCQgGBgYGAAYGBgYGBgYGBgAAAAYICAgICQkJCQkJCQgGBgYAAAAABAQEBAQEBAAEBAQEBAQEBAAABAQABAQEBAQEAQEBBgEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCAYGBgYBAQYGBgEGBgABAAYGAAYAAQgICAkJCQkJCAgBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBAAEBAQEBAgICAgICAgICAEBAQEBAQEBCQkJCQgEAAQBAQEBAQEEBAgICQkIAAAEAAQBAQEBAQEBAQEBAQkIBgAABgYGBgAGBgYGAAYAAAYICAgICQkJCQkJCQkIBgYAAAAAAAQAAAAEBAQABAAEAAQAAAAAAAQABAQEAAQEAQEBBAYBAQEBAQEBAQEBAQEBAQEBAQEICQkJCAYGBgABAQYGBgYABgYBBgYGAAEICAgICQkJCQkICAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAAQABAAICAkJCQkJCQkJAQEBAQEBAQEBAQkJCQgIBAQBAQEBAQEBBAQICQkICAQEBAQBAQEBAQEBAQEBAQkGBgYGAAYABgYABgYGBgYICAgICAkJCQkJCQkJCAgGBgAAAAAAAAAEBAAEBAQEBAQAAAAEAAAABAQEAAAEBAQBAQEEBgEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQAGAAYGAQYGAQEBAQEABgYGCAgICAgJCQkJCQkICAYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAABAQECAkJCQkJCQkJCQEBAQEBAAQBAQEBCQkJAAQAAAEBAQEBAQEBCAkJCQgEBAQBAQEBAQEBAQEBAQkJBgYBAAYGBgAGCAgIAQEICAkJCQkJCQkJCQkJCQgIAAAAAAAABgQEBAQAAAAEBAQEBAAEAAQABAQAAAQEBAEBAQEBBgEBAQEBAQEBAQEBAQEBAQEBAQEICQkJCAAGBgYBBgAGAQEGBgYGBggICAgJCQkJCQkJCQgIBgYAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEABAQECAAICAgICAgJCQkJAQEBAQEBAAEBAQEBAQkJCQgABAQEBAEBAQEBBAgJCQgIBAQBAQEBAAAEAQEBAQkJAAYGBgYGBgYIAQkJCQkJCQkJCQkJCQkJCAgICAYGBgYAAAAGBAAABAQABAQEBAQAAAQEBAQEBAQEAAAEAQEBAQEEAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQgABgYGBgAGBgYGBgYGCAgICAkJCQkJCQkJAAgAAQYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBAQICAgICAgICAgICAgBAQEBAQEBAQEBAQEBAQEBCQkICAAEAAEBAQEBBAQICQkIBAAEAQEBBAAABAEBAQgJCAYGAAAGBgYICAkJCQkJCQkJCQkJCAgICAgICAgABgYGAAYAAAAABAQEBAQEAAAEAAQEBAAABAQEAAQAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEICQkJCQAGBgYABgYGBgYGBgYICAgICAkJCQkJCAgIAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBAgICQgICAgICAgIAQEBAQEBAQEBBAEBAQEBAQEBAQEJAAQEBAQEAQEBBAQICQgEAAEBBAQEBAQEBAQEBAkJCAAGAAAAAAYICQkJCQkJCQkJCQgIAAgICAgICAgICAgGCAgGAAAABAQEBAQEBAQEBAAEAAQEBAQEBAAEAQEBAQEEAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAkJCQAIBgYAAAAGBgAABgYACAgICAkJCQkICAgGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAICQkJCQkJCQkIAQEBAQEBAQEBAAABAQEBAQEBAQEBCQgIBAQEAAQBBAAECAEBAQEBBAQEBAAICAQICAgJCQgAAAAAAAYICQkJCQkJCQkJCQgIAAAIBgAICAgICAgICAgIAAAAAAAEBAQAAAAAAAQABAAEBAEABAQEAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEACQkJAAAABgAABgYGBgAAAAAICAgICQAJCAgIBgEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEEAAgJCQkJCQkJCQkBAQEBAQEBAQEABAEBAQEBAQEBAQEBAQgIBAQBAQABAAQECAEBAQQEAAQICAgICAgICAgJCQAAAAAAAAgJCQkJCQkICAgICAgIAAYGBggICAgICAgICAgIAAAAAAAAAAAAAAAAAAAEBAQEAQQEBAABAQEBAQEEAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAkJCQgABgYAAAYGBgYAAAAICAgICQkICAgAAAYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAICQkJCQkJCQkIAQEBAQEBAQEBBAQBAQEBAQEBAQEBAQEBAQgBAQEBBAAEBAEBAQQECAgICAgICAgICQkJCQgAAAAAAAAICQkJCAgICAgICAgGBgYGAAgICAgICAgICAgICAAAAAAAAAAAAAAAAAAAAAQBAQQBBAQBAQEBAQEBBAEBAQEBAQEBAQEBAQEBAQEBAQEACAkJCAAAAAAAAAYGAAYACAgICAkJCAgICAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEEAAgICAkJCQkJCQgBAQEBAQEBAQEABAEBAQEBAQEBAQEBAQEBCQgEAQEBBAAEAQEBAQQICAgIAAgJCQkJCQkICAAAAAAAAAgICQkICAgAAAAACAYIBgAICAgICAgICAgICAgICAAAAAAAAAAAAAAAAAAAAAQBAQQBBAEBAQEBAQEEAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAkJCQgAAAYABgAABgAACAgICAkJCAgIAAEGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAAAACAgICAgICAgBAQEBAQEBAQEBAQQBAQEBAQEBAQEBAQEBAQkIAQEBAQQEBAEBBAAICAkJCQkJCQkJCQkJCAYAAAAAAAgICAgIAAAAAAAAAAYICAgICAgICAgICAkJCAgICAgAAAAAAAAAAAAAAAAABAEBAQEBAAQBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEACAkJCQAABgYAAAAAAAAICAgJCQgICAAAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEEAAAAAAgICAgICAABBAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAgBAQEBAQQEAQEBAQgICQkJCQkJCQkJCQkJCAAAAAAICAgICAgAAAAAAAAAAAgICAgICAgICAgJCQkJCAgICAgAAAAAAAAAAAAAAAAAAQEBAQEBBAABAQEBAQEEAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAkJCQgAAAYGAAAAAAgICAkJCQkICAAAAAYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAAAAAAAAAAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQgBAQEBAQQEAAABBAgICQkJCQkJCQkJCQkJCAAABgAACAgICAgICAAAAAAAAAgICAgICAgICAgJCQkJCQgICAgIAAAAAAAAAAAAAAAABAEBAQEBBAABAQEBAQEAAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAkJCQAAAAYGBgAACAgJCQkJCQAAAAABBgEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAAAAAAAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQEEAAAABAQBAQEBAQEBAQQEAQQBAQgJCQkJCQkJCQkJCQkIBgAAAAAICQkJCAgICAgICAgICAgICAgICAgJCQkJCQkJCQkICAgIAAAAAAAAAAAAAAAABAEBAQEEBAQBAQEBAQEEAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAkJCQAIAAAABgAICAgJCQkJCAgAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAAAAAAAAAEBAQBAQEBAQEBAQEBAQEBAQEBAQEBAAQEBAQBAQEBAQEBAQEABAEBAQQICQkJCQkJCQkJCQkICAAAAAgACQkJCQgICAgICAgICAgICAgIAQgJCQkJCQkJCQkJCAgICAAAAAAAAAAAAAAAAAQBBAEBAQQEAQEBAQQAAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAkJCQkAAAAAAAAICAkJCQkJCAAAAAAGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEEAAAAAAAAAAQBAQEBAQEBAQEBAQEBBAQBAQEBAQEBAQAABAEBAQEBAQEBAQEAAQEBAQgICQkJCQkJCQkICAgICAAACAgACQkJCQgICAgICAgICAgICAgJCAkJCQkJCQkBCQkJCAgIAAAAAAAAAAAAAAAAAAEEBAQBAQABAQEBAQQEAQEBAQEBAQEBAQEBAQEBAQEBAQEBBgkJCQAIAAAAAAAICAkJCQkJAAAAAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAEAAEBAQEBAQEBAAAAAQAEBAQEAAQBAQEBAQEBAQQBAQEBAQEBAQEBBAEEAQEBCAgBCAgICAgICAgJCAAAAAgICQkJCQkICAgICAgICAgICAkJCQkJCQkJCQkJCQkJCAgICAAAAAAAAAAAAAAAAAAAAAEBAQQEAQEBAQQAAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAkJCQkIAAAAAAYICQkJCQkIAAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAQEBAQEBAQEBAAAACAgIAAQAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQQBCAEBCAgBAAgICAkJAAAACAgICQkJCQkJCAgICAgICAgJCQkJCQkJCQkJCQkJCQkJCAgIAAAAAAAAAAAAAAAAAAAEAQEBBAABAQEBBAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAgJCQkAAAAAAAgICQkJCQAICAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAICAgICAAAAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAACAAJCQgACAgICQkJCQkJCQkICAgICAkJCQkJCQkJCQkJCQkJCQkJCAgICAgIAAAAAAAAAAAAAAAAAQEBAQAEAQEBAQAEAQEBAQEBAQEBAQEBAQEBAQEBAQEBBgkJCQAIAAAAAAgJCQkICAgAAAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAEBAQEBAAAICAgJCQkJCAAAAAAAAAQBAQEBAQEBAQEBAQEBAQEBAQEBBAEBAQEBAQEBAQEBAAAAAAkJCAAACAgJCQkJCQkJCQkJCQkICQkJCQkJCQkJCQkJCQkJCQkJCAgICAgICAAAAAAAAAAAAAABAQEBAAABAQQEAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQgJCQkAAAAAAAgICQkIAAAAAAAAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAAAAAAAAgICAkJCQkJCQAAAAAAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEEAQEBAQEBAAABAQAAAAgJCQgACAgICQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQEJCQkJCAgICAkJCAgIAAAAAAAAAAABAQEBAQAEAQEAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAgJCQgAAAAAAAgICAgAAAAAAAAAAQABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAAAAAAAICAgJCQkJCQkJCAAAAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAAAAgJCQAACAgICQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCAgICQkJCAgIAAAAAAAAAAABAQEBAAEEAQABAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQgICQkAAAAABAAIAAgIAAAAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAAAAAAgICAgJCQkJCQkICAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAAAAgJCQAAAAgICAkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCAgACQkJCQgICAAAAAAAAAAAAQEBAQEBAQAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQgJCQAAAAAABAAAAAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAABwgICAgJCQkJCQkJCAgAAAAAAAAAAQQBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAAAAAJCQgAAAgICAkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQAICAgJCQkJCAgICAAAAAAAAAAAAQEBAQEBAQAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAICAgAAAAAAAQAAAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAHBwcHCQkJCQkJCQkICAAAAAAAAAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAcHBwAICQgHBwcICAgICQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCAgACAkJCQkJCQgACAAAAAAAAAEAAAEBAQEBAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAgICAAAAAQAAAAAAAAAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQABAQEBAQEAAAcHBwkJCQkJCQkJBwcIAAAAAAAAAAAAAAAAAAAAAAABAQEBAQEBAQEBAQAAAQEBAQEBAQEBAQEABwcHBwAJCQgHBwcICAgICQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCAgICQkJCQkJCAgAAAAAAAAAAAEAAQEBAQEACAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQIICAAAAAAABAAAAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAAcHBwkJCQkJCQkJBwcHBwcAAAAAAAAAAAAAAAAAAAAAAAABAQEBAQEBAQAHBwEBAQEBAQEBAQEBAAcHBwcACQkHBwcHAAgICQAJCQkJCQkJCQkJCQkJCQkJCQkJCQkICAgICQkJCQkJCAgIAAQAAAAAAAAAAAEBAQEBAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQcCBwAAAAAAAAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEABwcHCQkJCQkJCQkHBwcHBwcHBwAAAAAAAAAAAAAAAAAABwcBAQEBAQEBBwcHBwcBAQEBAQEBAQEABwcHBwcACQcHBwcHBwcHAAABCQkJCQkJCQkJCQkBCQkJCQkICAgICAgJCQkJCQkICAgIBAQEAAAAAAAAAAEBAQEBCAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQIHBwAAAAAAAAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwAHCQkJCQkHBwcHBwcHBwcHBwcHBwcHAAcHBwcHBwcHBwcHBwEBAQEBAQcHBwcHBwEBAQAHAQEHAQcHBwcHCQkHBwcHBwcHAAAJCQkJCQkJCQkJCQkJCQkJCQkICAgICAkJCQkJCQgICAgIBAgEBAgEAAAAAAABAQEBAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHAgAAAAAAAAAAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAHBwcHCQkJBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwEBBwcHBwcHBwcBBwAHBwcHBwcHBwcHCQkHBwcHBwcAAAAACQkJCQkJCQkBCQkJCQkJCQkICAgICQkJCQAJCAgICAgIAAAEBAgEBAQBAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHAgAAAAAAAQAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwkHBwcHBwcHAAAACQkJCQkJCQkJCQkJCQkJCQkJCQgICQkJCQAEBAQICAgIAAAABAgECAgIAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEIBwABAAEBAQABAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwAHBwcHBwcHBwcHCQkHBwcHBwcHAAAAAAkJCQkJCQkJCQkJCQgJCQkJCQkJCQkJCQAECAgICAgAAAQECAQICAgICAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQECCQcAAQEBAQEBAQAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQABAQEBAQcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHAQkJBwcHBwcHBwAAAAAAAAkJCQgICQkJCQEJCQkJCQkJCAgICAQACAgICAgEAAAICAAACAQICAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQIICQABAQEBAQEBAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAHBwEHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwkJBwcHBwcHBwkJCQAAAAAJCAgICAkJCQkJCQkJCQkJCAgICAgICAgIBAQIBAQEAAAICAgIBAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkBAQEBAQEBAQAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcBBwcHBwcHAQkJBwcHBwcHBwcJCQAAAAAAAAgICAgJCQkJCQkJCQkJCAgICAgIBAQECAQIBAAEBAQECAQIBAEBAQEAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQIICQABAQEBAQEBAQAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwEBBwcHBwcHAQkJBwcHBwcHBwAAAAAAAAAAAAgICAgICAkJCQkJCQkJCAgICAgIBAQEBAgICAgECAgIBAgIAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkBAQEBAQEBAQAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcBAQcHBwcHBwEHBwcHBwcHBwAAAAAAAAAAAAAACAgICAgICQkJCQkJCAgIAAgIBAgECAgICAQEAAAECAgIAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEACQABAQEBAQEBAQAAAAEBAQEBAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcBAQcHBwcHAQEHBwcHBwcHBwAAAAAAAAAAAAAAAAAAAAAACQkJCQkJCAgICAQECAgIBAgAAAgICAgECAgBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQECCQkBAQEBAQEBAQEAAAgBAQEBAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcBAQcHBwcHBwEHBwcHBwcHBwAAAAAAAAAAAAAAAAAAAAQICAkJCQkJCAgIAAgIBAgIBAAICAQIBAQICAgBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEACQABAQEBAQEBAQEAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcBAQcHBwcHBwEHBwcHBwcHAAAAAAAAAAAAAAAAAAAACAgICAkJCQkICAgICAQICAgICAgECAQICAgICAgBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQECAAkBAQEBAQEBAQEBAAEBAQEBAQEAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHAQEHBwcHBwEBAQcBBwcHAAAAAAAAAAAEAAAABAAAAAQICAgJCQkICAgECAgIBAgICAQECAgIBAQECAQBAQgBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkBAQEBAQEBAQEEAQEBAQABAQEIAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHAQcHBwcHBwcBAQEBBwcHCAAAAAQABAQEBAAIBAAAAAAACAgIBAgICAQICAgICAgECAQIBAAEBAgICAEBCAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQECCAkBAQEBAQEBAQEBAQEBAQEAAQEBAQABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHAQEHBwcHBwEBAQEBAQcHAAAAAAAABAQEBAQIBAQAAAAECAgIBAgICAgECAgICAgIAAgECAgIBAQEBAEBCAgBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkBAQEBAQEBAQEBAQEBAQEAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHAQEHBwcHBwcBAQEBBwcAAAAABAAEBAQABAQEAAAAAAAECAQECAgICAgIBAgICAQECAQACAgIBAgIAQEBCAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAkBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwEBBwcHBwcHAQEBAQcAAAAAAAAIBAQIBAQAAAAAAAAACAgIAAgICAgICAgICAgIBAQEBAAACAQAAQEBCAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkBAQEBAQEIAAQABAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHAQcHAQEHBwcHBwcHAQEBAQAAAAAABAAIBAAABAgIBAAAAAAACAgECAgICAgICAgICAQABAgEAAAEBAEBAQEBCAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQkBAQEBAQEEAQEECAgEBAAAAQEBAQEBCAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcBBwcHBwcHAQEBAQEAAAAAAAQEAAgIAAQICAAAAAAABAgACAQICAgICAgIBAQABAQIBAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAkBAQAAAQEBAQEBAQEBAQAABAgIAQEBAQgIAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwEBBwcHBwcHAQEBAQEAAAQACAQEBAAAAAQIAAEBAQEBCAQECAgICAgICAQABAEBAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQgBAQAAAQEBAQEBAQEBAQEBAQAEBAQICAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcBBwcHBwcHAQEBAQEBAQgACAAEAAAEBAAEAAEBAQEBAQgECAgICAgICAgAAQEBAQQBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAkBAAABAQEBAQEBAQEBAQEAAQEBAQEBAQEICAEBCAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwEBBwcHBwcBAQEBAQEBCAAAAAUFAAgFBQgBAQEBAQEBAQgFBQgFCAgICAgBAQEBAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAQEBAQEBAQEBAQgJAQUAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAICAgFCAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcBAQcHBwcHAQEBAQEBAQgAAAAFCAUIAAgBAQEBAQEBAQAFCAgICAgICAgBAQEBCAUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQkAAAABAQEBAQEBAQEBAQAAAAEBAQEBAAAAAAABAAAAAAABAAABAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwABAQcHBwcBAQEBAQEBAAAAAAUFBQgICAEBAQEBAQEBAQgICAgFCAUICAgBAQEABQEBAQEBAQEBAQEBCAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAJAAABAQEBAQEBAQEBAQEBAQABAQEBAQEBAQEBAQEBAQEBAQEBAQEFAQEBAQEBAQEBAQEBAQEBBwcHAAAAAAcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwAHBwcHBwcHBwcAAQAHBwcBAQEBAQEBAQAAAAAAAAUACAEBAQEBAQEBAQEIAAgICAUAAAgIAAEBAQEBAQEBAQEBAQEBCAUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQgJCAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEABwcAAAAAAAcHBwcHBwcHBwcAAAAHBwAABwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHAAAABwcHBwcHBwcBAQcHBwEBAQEBAQEBAQAAAAAAAAAAAQEBAQEBAQEBAQEAAQAAAAAFBQUIAQEBAQEBAQEBAQEBAQEBCAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEJCAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAAcAAAAAAAAAAAcHBwcHBwcAAAAAAAAAAAAABwcHBwcHBwcHBwAAAAAAAAAHBwcHBwcHBwcHAAAAAAAHBwcHBwcHAQEHBwEBAQEBAQEBAQAAAAAAAAAAAAEBAQEBAQEBAQEAAAAAAAAABQUACAABAQEBAQEBAQEBAQEBAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAAAAAFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHBwcHBwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAQAAAAEBAQEBAQEBAQAAAAAAAAEBAQEBAQEBAQEBAQEBAQAAAAAAAAAAAAABAQEBAQEBAQEBAQEAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgIAAEAAAEBAQEBAQEBAQAAAAAAAAEBAQEBAQEBAQEBAQEBAQAAAAAAAAAAAAAAAQEBAQEBAQEBAQEBAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAAAAAFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAAAAAAICAgIAAAAAQEBAQEBAQEBAQAABQUFBQEBAQEBAQEBAQEBAQEBAQAAAAAAAAAAAAAAAQEBAQEBAQEBAQEBAAUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQUFAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEFAAAAAAAAAAAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAAAAAAACAgICAEAAQEBAQEBAQEBAQEFAAAFAAUBAQEBAQEBAQEBAQEBAQEABQAAAAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEFBQAFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEFBQAFBQUFBQUAAAUFBQUFBQUFAAAAAAAAAAAFBQUFBQUFBQUFBQAFAAAAAAAAAAUAAAAAAAAABQAFAAAAAAAACQgIAAUBAQEBAQEBAQEBAQAFBQUFBQEBAQEBAQEBAQEBAQEBAQUBAQUAAQAAAAUAAQEBAQEBAQEBAQEBBQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAQEBAQEBAQEBAQEBAQEBAQEBAQEFAAEAAAEBAQEBAQEFAQEBAQEBAQEBAQEBAQEFBQUFBQAFBQAFBQUFBQAFAAUFAAUAAAAABQAABQUFBQUABQUFAAUFBQAFAAAFBQUAAAAABQUFBQAFAAAAAAgACQkJCAABAQEBAQEBAQEBAQEFBQAFBQEBAQEBAQEBAQEBAAEBAQEAAQEFAAUAAAAFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQEBAQEBAQEBAQEBAQEBAQEBBQUAAAUBAQUFBQEBAQEBAQEFAQEBAQEBAQEBAQEBAQEABQUABQUFAAUFBQUABQUFBQUFBQUAAAAFAAAFBQUFBQUFBQUFAAUABQAFBQUFBQUFBQUFAAUFBQUABQAAAAgJCQkJCAEBAQEBAQEBAQEBAQEFAAAFAAEBAQEBAQEBAQEBAQEBAQUBAQEFBQUFBQUFAQEBAQEBAQEBAQEBAQAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQUAAQEBAQEBAQEBAQEBAQgICAgIBQUFBQAAAAUFAAUBBQUFAQEBAQEBAQEBAQEBAQEBAQUFBQUABQUFBQAFBQUFBQUFBQUFAAABBQAFAAAFBQUFBQUFAAUFBQAFBQAFBQUFBQUFBQUABQAABQUAAAAICQkJCQgABQEBAQEBAQEBAQEBBQAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQUAAAEBAQEBAQEBAQEBAQEBAQEAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEFBQEBAQUABQEBAQEICAgAAAgICAUBAQAABQUAAAAAAAABAQEBAQEBAQEBAQEBAQEBAQAFAAUFAAUABQUFAAAABQAAAAUFAAUFAAUFBQUFAAAFBQAAAAUABQUABQUFBQUFBQUFBQUFBQUFBQAFAAgICQkJCQgAAQEBAQEBAQEBAQEBBQUFAQUBAQEBAQEBAQEBAQEBAQAAAQEBAQAFAQEBAQEBAQEBAQEBBQEBAQUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQUABQABAQgIAQgICAkACQkICAAIBQAAAAAAAAAABQAFAQEBAQEBAQEBAQEBAQEBAQEFBQUFBQUFBQAABQUBAQEFBQAFAAAFBQUFBQUFBQUFBQUFBQUAAAUFAAAFBQUFBQUABQUFBQUABQAFBQAICAkJCQkIAAEBAQEBAQEBAQEBBQUBAQUFAQEBAQEBAQEBAQEBAQEFAQEBAQEBAQEBAQEBAQEBAQEBAAEBAQEFBQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAABQEBAQgICQkJCQkJCQkJCAgICAAAAAAAAAAFAAUAAQEBAQEBAQEBAQEBAQEBAQEFAAAFAAUABQAFBQUFBQUBBQUFAAUABQUFAAUFBQUFBQUFAAUFBQUFBQAABQAABQUAAAUABQUABQUFBQUICAkJCQkIAQEBAQEBAQEBAQEBAQEBBQAFAQEBAQEBAQEBAQEBAQEFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQUFAQEBAQEFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQkJCQkJCQkIAAAAAAAAAAUABQUABQEBAQEBAQEBAQEBAQEBAQEBAQUFBQUFBQUFAAUFAAABBQAFBQUFBQUFBQUFAAAFAAAFBQUFBQUFAAUABQUFAAUAAAAFBQUFBQUFBQUACAgJCQkIAQEBAQEBAQEBAQEBAQEBAQAFAQEBAQEBAQEBAQEBAQEBBQEBAQEBAQEBAQEBAQEBAQEFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQkJCQkJCQkAAAAAAAAABQUABQAABQEBAQEBAQEBAQEBAQEBAQEBAQUFAAUFAAUFBQUFBQAFAQEBAQEBBQUABQAFAAUFBQAFBQUFBQAFBQAAAAUFBQUABQUFBQUFBQAFBQUFCAgJCQkFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAAUBAQEBAQEBAQEBAQEBAQUFBQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQkJCQgJCQAAAAAAAAAFBQUFBQAABQUBAQEBAQEBAQEBAQEBAQEBAQEBAQUBAQEBAQEBAQEBAQEBAQEBAQUABQUFAAAFBQUABQUFBQAFAAUFBQUFBQUAAAUFBQUABQUFBQUFCAgICQkFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQABBQAFAQEBAQEBAQEBAQEFAAAFBQUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQkJCQkAAAAAAAAAAAAFBQUFAAAFBQUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAABQUFBQUFBQUFBQUFAAAFBQUFBQUFAAUFBQAABQUFBQUAAQgICQgBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQUBAAAFAQEBAQUBAQEBAQUFBQAFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQgJCQkJCQkJCQkACQkAAAgAAAAAAAUABQAAAAAFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEFBQAFBQUFAAUFBQUFAAUABQUFBQUFBQUFBQUABQUBAAAFBQUICAgFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAUFBQEABQEBAQEBAQEFBQUFBQAFBQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAgJCQkJCQAAAAAJCQAAAAAAAAAAAAUFAAAFBQABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQUFBQAFBQUFBQUFBQUABQUFBQUFBQUFBQUABQUFAAEFAQUABQAAAAUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQUFAAUBBQEBAQEBBQUFBQUABQUFAAEBBQEFAQUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQUICAgICQkAAAAAAAAACQkAAAgAAAAABQUABQAFBQUFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQUFAAUABQUABQAFBQUFBQUFBQUFBQUFBQUFBQAFBQUFAQEFBQUFAAUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQUFAAEBAQEBBQUFBQUABQUFAQEBAQEBAQUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQEBAQEBAQEBAAUICAgICAAAAAAAAAAAAAAAAAAAAAAABQUFBQUFBQAFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQUABQAFBQUFBQAFBQAFBQUABQUABQAABQUABQUFAAUAAQEFBQUAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQABBQUABQEBAQEBBQAFBQUFBQUBAQEFBQABAQEBBQUBAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAFCAgIAAAAAAAAAAAAAAAAAAAAAAAAAAUFAAAAAAAABQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQAFBQUAAAUFAAAFBQUFBQUFBQUFAAUFBQAFBQUFBQUFAAUFBQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAFBQUFBQUBAQAFBQUAAAUBAQEFBQUBAQEBAQEFAQUFAQEBBQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEFBQUICAgIAAAAAAAAAAAAAAAAAAAAAAAAAAUFBQUABQAFBQUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEFAAUABQUABQUFBQAFBQUABQUFBQUFBQUFBQAAAAUFBQAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEFBQUBAQEBAQEBAQEBAQEBAQEFAQABAQEBAQEBBQUFBQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQUFBQgICAgJAAkAAAAAAAAAAAAAAAAAAAAFBQAFBQUABQUFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAFAAUFBQAFAAUABQUFAAUFBQUABQUAAQUFAAUFBQUFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAFAAEBAQEBAQEBAQEBAQEAAQEBAQEBAQEBAQEFBQAFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEFBQgICAgICQkJAAAAAAAAAAAAAAAAAAAFBQAAAAUFBQAFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQUFBQUFBQUAAAUFBQUABQUABQUFBQUFBQUFBQAFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQAABQUFAAEBAQEBAQEBAQEBAQEBAQEBAQEFAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQUFCAgICAkJCQAAAAAAAAAAAAAAAAAABQAABQUFBQUFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAUFBQUABQUFBQUABQUFBQAABQUFBQUFAAAFBQUFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBQEBAQUBAAEBAQEBAQEBAAEAAQEFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQUFAAUICAgJCQkJCQkJCQAAAAAAAAAAAAAABQUFBQUAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQUAAAUFBQUFBQUFBQUFBQUABQAAAAAFBQUABQUFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEFAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEFAAgICAkJCQkJCQkJAAAAAAAAAAAAAAAFAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAUFBQAABQAAAAAAAAAABQAAAAAAAAAAAAABBQAFBQEBBQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQUFBQEBBQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAgICAkJCQkJCQkJCQkJCQAAAAAAAAAAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQUAAAAAAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAAUAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAEFAAAAAQEBBQEBAQEBAQEBBQEBAQEBAQUBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEICQkJCQkJAQEJCQkIAAAACAAAAAABAQEBAQEBAQEBAQEBAQEBAQEBAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAICAAAAAAAAAAABQEAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAAABAAAAAAABAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQkJCQkICAAFCAgFCAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAAAAAAAAcAAAAAAAAAAAAAAAAACAgIAAAACAAFAAEBAQAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAAAAAAAAAAAAAAAAEBAQEBAQEAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEJCQkJCQkJCAgAAAAFBQgBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBwcHBwcHBwcHBwcAAAAAAAAAAAAAAAAACAgAAQEBAQEIAQEAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAAAAAAAAcHBwcAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEJCQkJCQkJCAAABAAACAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQcHBwcHBwcHBwcHBwcHBwcHBwcHAAAAAAAAAQEBAQAIAQgBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQcHBwcHBwcHBwcHBwcHBwcHBwABAQEBAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEJCQkJCQkJCQAAAAQEBAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBwcHBwcHBwcHBwcHBwcHBwcHAAgAAAAACAEBAQEEAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwcAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQkJCQkJCQkJAAAABAgEAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQcHBwcHBwcHBwcHBwcIAAAICAgAAAEBAQEBAQgBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQkJCQkJCQkJAAAAAAQEAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcAAAAAAAgACAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcHBwcHBwcHBwcHBwcAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQkJBwcAAAAAAAQBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcHBwcAAAAICAgBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBwcHBwEHBwcHBwcHBwcHBwcHBwcAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQkJBwcACAAAAAQAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQcHBwcHBwcHAAgICAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQcHBwcHBwcHBwcHBwcHBwABAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQkHBwgAAAAAAAQBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEHBwcHBwcIAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAAAAAAAAAAAQEBAQEHAAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEJCQkJCQkIAAgAAAAAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAABAABAQEBAQEBAQEBAQEAAAAGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCQkJCQkJCQgICAAAAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEABgYGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEICQkJCQkJCQkICAAABgYGAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBgEBAQEBAQEGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQgJCQkJCQkJCQgIBgYGBgABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBgEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQgIAQkJCQkJCQgICAYGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEJCQkJCQkJCQgIBgAGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAgJCQkJCQkJCQkIBgEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBCAMJCQkJCQkJCQMIBgYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBBgEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQYACAMJAQEJCQkJCQgIAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQYBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEIAwMJCQkJCQkJCAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEIAwMDAwEICAgGAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAwMDAwMDAwMDAwEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEB" };
