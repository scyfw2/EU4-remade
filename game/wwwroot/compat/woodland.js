"use strict";
window.GloryWoodland = /* @__PURE__ */ (() => {
  const valid = (kind) => kind === "forest" || kind === "pine" || kind === "palm";
  const sat = (x) => Math.min(1, Math.max(0, x));
  function ease(x) {
    x = sat(x);
    return x * x * (3 - 2 * x);
  }
  function tent(T, grove, height) {
    const { p, stems } = grove;
    let best = -Infinity, place;
    for (let i = 0; i < 24; i++) {
      const a = (i + 0.34) * Math.PI / 12, c = Math.cos(a), s = Math.sin(a);
      const x = p.x - c * 22.5, z = p.y + s * 22.5;
      const gap = Math.min(16, ...stems.map((t) => Math.hypot(t.x - x, t.z - z) - 0.52 * t.r));
      const h = height(x, z);
      let cost = 0;
      for (const u of [-5, 5]) for (const v of [-4.5, 4.5]) {
        const y = height(x + c * u + s * v, z - s * u + c * v);
        cost += Math.abs(h - y) + (y < 2.4 ? 40 : 0);
      }
      const score = gap - cost - 2 * s + 2 * c - 19 * Math.max(0, 0.94 - Math.abs(c));
      if (score > best) {
        best = score;
        place = { x, z, a, h };
      }
    }
    if (best < -24) return null;
    return canvasTent(T, place, height);
  }
  function size(branch, focus = 0) {
    const normal = branch === "sea" ? 1 : branch === "foot" ? 0.74 : 0.69;
    return normal * (1 + 0.1 * focus);
  }
  function canvasTent(T, { x, z, a, h, scale = 1 }, height, medical = false, aboard = false) {
    const c = Math.cos(a), s = Math.sin(a);
    const floor = (u, v) => (height(x + (c * u + s * v) * scale, z + (-s * u + c * v) * scale) - h) / scale;
    const canvas = [], colors = [], pigment = new T.Color();
    function panel(color, b, d, e, f) {
      pigment.setHex(color);
      for (const q of f ? [b, d, e, b, e, f] : [b, d, e]) {
        canvas.push(...q);
        colors.push(pigment.r, pigment.g, pigment.b);
      }
    }
    const point = (x2, z2, lift = 0) => [x2, floor(x2, z2) + lift, z2];
    function timber(a2, b, w, color) {
      const A = new T.Vector3(...a2), B = new T.Vector3(...b), axis = B.clone().sub(A).normalize();
      const v = new T.Vector3(0, 1, 0);
      if (Math.abs(axis.y) > 0.94) v.set(1, 0, 0);
      v.cross(axis).setLength(w);
      const u = axis.clone().cross(v);
      const rim = (p) => [v, u, v.clone().negate(), u.clone().negate()].map((r2) => r2.clone().add(p).toArray());
      const l = rim(A), r = rim(B);
      for (let k = 0; k < 4; k++) panel(color, l[k], l[(k + 1) % 4], r[(k + 1) % 4], r[k]);
      panel(11701340, ...r);
    }
    const peak = medical ? 7.25 : 7.65, roof = (u) => [u, peak - (medical ? 0.36 : 0.44) * (1 - (u / 4.9) ** 2), 0];
    for (const side of [-1, 1]) {
      const edge = (u) => point(u, side * 4.25, medical ? 1.45 : -0.19);
      for (let j = 0; j < 4; j++) {
        const u = (j - 2) * 2.45, v = u + 2.45;
        if (medical) {
          panel(j % 2 ? 13813162 : 14800059, point(u, side * 4.25, -0.26), point(v, side * 4.25, -0.26), edge(v), edge(u));
          timber(point(u, side * 4.27, -0.08), edge(u), 0.085, 8546377);
          const along = (w, t) => [w, roof(w)[1] * (1 - t) + edge(w)[1] * t, side * 4.25 * t];
          const cuts = [u, ...[-3, -1, 1, 3].filter((w) => w > u && w < v), v];
          const rows = [0, 0.092, 0.364, 0.636, 0.908, 1];
          for (let k = 1; k < cuts.length; k++) for (let l = 1; l < rows.length; l++) {
            const b = cuts[k - 1], e = cuts[k], d = rows[l - 1], f = rows[l], m = Math.abs((b + e) * 0.5);
            const red = m < 1 && l > 1 && l < 5 || m < 3 && l === 3;
            panel(red ? 13441060 : j % 2 ? 16249831 : 16776694, along(b, d), along(e, d), along(e, f), along(b, f));
          }
        } else panel(j % 2 ? 14074525 : 14733490, edge(u), edge(v), roof(v), roof(u));
        if (!medical || u === -4.9) timber(edge(u), roof(u), 0.059, medical ? 13944490 : 10915438);
        timber(point(u, side * 4.15, medical ? 1.4 : 0.2), point(u, side * 5.16), 0.055, 6639925);
      }
      if (medical) {
        for (const end of [-4.9, 4.9]) {
          const at = point(end, side * 4.25, -0.26);
          panel(15392713, edge(end), at, point(end, side * 2.1, -0.26));
          if (end < 0) panel(14734778, edge(end), at, roof(end));
        }
      }
      const flap = point(4.96, side * 2.1, 0.05);
      panel(medical ? 14997955 : 12823943, roof(4.9), edge(4.9), flap);
      timber(point(4.95, side * 4.32), roof(4.95), 0.074, 8546377);
      timber(roof(4.95), point(6.73, side * 2.4), 0.046, 8942676);
    }
    panel(4470310, point(4.82, 4.25), point(4.82, -4.25), roof(4.82));
    panel(medical ? 14734778 : 11574141, point(-4.9, 4.25), point(-4.9, -4.25), roof(-4.9));
    if (medical) {
      if (!aboard) {
        for (const v of [5.55, 7.18]) timber(point(-4.6, v, 0.43), point(3.9, v, 0.43), 0.16, 9134136);
        panel(14339757, point(-3.6, 5.55, 0.44), point(2.9, 5.55, 0.44), point(2.9, 7.18, 0.44), point(-3.6, 7.18, 0.44));
      }
      timber(roof(-4.95), roof(4.95), 0.085, 14999249);
    }
    timber(point(5, 0), [5, 8.17, 0], 0.146, 6702637);
    timber(point(-5, 0), [-5, 8.17, 0], 0.146, 6702637);
    if (!medical) for (let i = 0; i < 4; i++) {
      const v = 5.75 + i * 0.63;
      timber(point(-2, v, 0.32), point(2 + i % 2, v + 0.09, 0.37), 0.39, 6508601);
    }
    if (!aboard) {
      const corner = (x2, z2) => [x2, floor(3.1, -5.3) + 2.18, z2];
      const a1 = corner(1.5, -4.26), a2 = corner(1.5, -6.4), a3 = corner(4.7, -6.4), a4 = corner(4.7, -4.26);
      panel(11370577, a1, a2, a3, a4);
      for (const [a5, b] of [[a1, a2], [a2, a3], [a3, a4], [a4, a1]])
        panel(8805429, a5, b, point(b[0], b[2], -0.12), point(a5[0], a5[2], -0.12));
      for (const k of [2, 4.2]) {
        const l = corner(k, -4.24), r = corner(k, -6.42);
        timber(l, r, 0.125, 4603444);
        for (const v of [l, r]) timber(point(k, v[2]), v, 0.12, 4603444);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(canvas, 3));
    geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const mesh = new T.Mesh(geometry, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
    mesh.name = medical ? "field-hospital" : "bivouac";
    mesh.scale.setScalar(scale);
    mesh.position.set(x, h, z);
    mesh.rotation.y = a;
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
  function station(T, p, plot, grove, terrain, keep, works, groups) {
    var _a, _b, _c, _d;
    const urban = !!(plot == null ? void 0 : plot.yard), site = urban || keep, grid = plot && GloryRiverBlocks.grid(p.x, p.y, 148);
    const streets = [];
    if (grid) {
      grid.stamp(plot.mesh, plot.origin.y + 1.36);
      for (const lot of plot.outskirts || []) grid.footprint(lot, true, 0.5);
      for (const entry of groups) if (entry.mesh && entry.cells.includes(p.cell)) {
        grid.stamp(entry.mesh, plot.origin.y + 1.5);
        for (const o of entry.ornaments || []) grid.lane(o.x, o.z, o.x, o.z, o.r + 0.5);
      }
      for (const { from, to, width } of plot.streetEnds || []) streets.push([from, to, width]);
      if (plot.columnSite) {
        const { angle, scale } = plot.columnSite, c = Math.cos(angle) * scale, s = Math.sin(angle) * scale;
        for (const { path, width } of ((_a = plot.program) == null ? void 0 : _a.traffic) || []) {
          let from;
          for (const [u, v] of path) {
            const to = { x: plot.origin.x + u * c + v * s, z: plot.origin.z + v * c - u * s };
            if (from) streets.push([from, to, width * scale]);
            from = to;
          }
        }
      }
      for (const post of Object.values(plot.yard || {}))
        grid.lane(post.x, post.z, post.x, post.z, Math.max(4.8, post.scale * 21));
    }
    const ground = terrain.altitude;
    let chosen, high = -Infinity;
    const camp = grove == null ? void 0 : grove.camp;
    const centre = (keep == null ? void 0 : keep.position) || (plot == null ? void 0 : plot.fieldPost) || { x: p.x, z: p.y };
    for (const size2 of site ? [0.81, 0.65, 0.5] : [1.08, 0.9, 0.72]) {
      for (const d of urban ? [23, 18, 26, 13, 9] : keep ? [26, 28, 24] : works ? [25, 22, 27] : [22, 25, 19]) {
        for (let i = 0; i < 32; i++) {
          const a = i * Math.PI / 16, c = Math.cos(a), s = Math.sin(a);
          const x2 = p.x - d * c, z2 = p.y + d * s;
          const dx = Math.abs(x2 - p.x), dz = Math.abs(z2 - p.y);
          const margin = Math.min(32 - dx, (36 - 0.5625 * dx - dz) * 0.87);
          if (margin < 6.45 * size2) continue;
          const gap = Math.hypot(centre.x - x2, centre.z - z2);
          if (keep && gap < 22 || !site && gap < 18) continue;
          const h2 = ground(x2, z2);
          if (h2 < 2 || terrain.wet(x2, z2)) continue;
          let cost = 0;
          for (const u of [-5, 5]) for (const v of [-5, 6]) {
            const ax = x2 + (c * u + s * v) * size2, az = z2 + (-s * u + c * v) * size2;
            const y = ground(ax, az);
            cost += Math.abs(y - h2) + (y < 2 || terrain.wet(ax, az) ? 50 : 0);
          }
          let score = 1.8 * s + 3.2 * c + Math.abs(c) * 4 - cost * 4 - Math.abs(22 - d) * 0.16;
          if (camp) score -= 0.18 * Math.hypot(x2 - camp.position.x, z2 - camp.position.z);
          if (grove) for (const t of grove.stems) score -= Math.max(0, t.r * 0.78 + 6 * size2 - Math.hypot(x2 - t.x, z2 - t.z)) * 3;
          if (keep || (plot == null ? void 0 : plot.fieldPost)) score += Math.min(29, gap) - 25;
          for (const [from, to, width] of streets) {
            const dx2 = to.x - from.x, dz2 = to.z - from.z;
            const t = sat(((x2 - from.x) * dx2 + (z2 - from.z) * dz2) / (dx2 * dx2 + dz2 * dz2 || 1));
            const d2 = Math.hypot(x2 - from.x - t * dx2, z2 - from.z - t * dz2);
            score -= Math.max(0, 5 * size2 + width * 0.5 - d2) * 5;
          }
          if (score <= high) continue;
          if (grid && !grid.footprint({ x: x2, z: z2, nx: c, nz: -s, w: 13 * size2, d: 10.5 * size2 })) continue;
          high = score;
          chosen = { x: x2, z: z2, a, h: h2, scale: size2 };
        }
      }
      if (high > -24) break;
    }
    if (!chosen) {
      const post = (_b = plot == null ? void 0 : plot.yard) == null ? void 0 : _b.foot;
      const x2 = (_c = post == null ? void 0 : post.x) != null ? _c : centre.x, z2 = (_d = post == null ? void 0 : post.z) != null ? _d : centre.z;
      const a = Math.atan2(z2 - p.y, p.x - x2);
      const u = x2 - 5 * Math.cos(a), v = z2 + 5 * Math.sin(a);
      chosen = { x: u, z: v, a, h: ground(u, v), scale: 0.42 };
    }
    const { x, z, h } = chosen;
    let floor = h;
    if (plot) {
      const ray = new T.Raycaster(new T.Vector3(x, Math.max(h, plot.origin.y) + 1.38, z), new T.Vector3(0, -1, 0), 0, 2.7);
      plot.mesh.updateMatrixWorld();
      const hit = ray.intersectObject(plot.mesh, false)[0];
      if (hit) floor = Math.max(floor, hit.point.y);
    }
    return canvasTent(T, { ...chosen, h: floor }, floor > h ? ((x2, z2) => Math.max(floor, ground(x2, z2))) : ground, true);
  }
  function sickBay(T, ship) {
    const { fit, deck } = ship.userData.rig;
    const [x, z, scale] = {
      privateer: [-0.3, 0.56, 0.58],
      transport: [8.25, 0, 0.5],
      ironclad: [-18.55, 0, 0.48],
      frigate: [3.25, 1.65, 0.63],
      battleship: [3.93, 2.08, 0.74]
    }[fit];
    const h = deck + (fit === "ironclad" ? 0.18 : fit === "transport" ? 0.26 : 0.13);
    const mesh = canvasTent(T, { x, z, h, a: Math.PI, scale }, () => h, true, true);
    ship.children[0].add(mesh);
    return mesh;
  }
  function create(T, scene, terrain, combine, settle, discard, rand) {
    const cells = /* @__PURE__ */ new Map(), occupied = /* @__PURE__ */ new Set(), wind = { value: 0 };
    const camps = new T.Group();
    camps.name = "forest-camps";
    scene.add(camps);
    let time = 0, selected, moving = false;
    function remove(i) {
      const grove = cells.get(i);
      if (grove == null ? void 0 : grove.camp) discard(grove.camp);
      cells.delete(i);
      occupied.delete(i);
    }
    function grow(i, p, kind, parts) {
      const a = rand(i) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const ground = (u, v) => [p.x + c * u + s * v, p.y - s * u + c * v];
      const group = GloryNature.build(T, kind, i, (u, v) => {
        const [x, z] = ground(u, v);
        return !terrain.wet(x, z) && !terrain.quayside(x, z) && terrain.altitude(x, z) > 2.55;
      }, terrain.continental);
      const stems = group.userData.stems;
      if (!stems.length) return;
      for (const stem of stems) [stem.x, stem.z] = ground(stem.x, stem.z);
      group.position.set(p.x, terrain.altitude(p.x, p.y) - 0.12, p.y);
      group.rotation.y = a;
      settle(group);
      cells.set(i, { p, stems, amount: 0 });
      parts.push({ i, group });
    }
    function batch(parts) {
      const mesh = combine(parts.map((p) => p.group), "leaf");
      const pos = mesh.geometry.attributes.position;
      const foliage = new T.BufferAttribute(new Float32Array(pos.count * 4), 4);
      mesh.geometry.setAttribute("grove", foliage);
      mesh.name = "woodland";
      let offset = 0;
      for (const { i, group } of parts) {
        const g = cells.get(i);
        g.attribute = foliage;
        g.start = offset;
        for (const t of g.stems) {
          const h = terrain.altitude(t.x, t.z);
          for (let j = t.start; j < t.end; j++) {
            const k = offset + j;
            foliage.setXYZW(k, t.x - g.p.x, t.z - g.p.y, sat((pos.getY(k) - h) / t.h), 0);
          }
        }
        offset += group.children[0].geometry.attributes.position.count;
        g.end = offset;
      }
      const mat = mesh.material, finish = mat.onBeforeCompile;
      mat.customProgramCacheKey = () => "glory.woodland";
      mat.onBeforeCompile = (shader) => {
        finish(shader);
        shader.uniforms.wind = wind;
        shader.vertexShader = "attribute vec4 grove;uniform float wind;varying float thin;\n" + shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
          vec2 face=vec2(viewMatrix[0][2],viewMatrix[2][2]);
          float front=dot(grove.xy,face);
          float side=abs(dot(grove.xy,vec2(face.y,-face.x)));
          float bend=grove.z*grove.z;
          float depth=length(face);
          float clear=front*viewMatrix[1][2]/max(.01,depth)-grove.z*20.*depth;
          thin=min(grove.w,1.)*smoothstep(10.,19.,front)*(1.-smoothstep(6.,16.,side))*
            smoothstep(.2,.78,grove.z)*(1.-smoothstep(2.,12.,clear));
          // Above 1, the grove weight identifies foliage in the firing lane.
          thin=max(thin,max(0.,grove.w-1.)*smoothstep(.04,.34,grove.z));
          transformed.xz+=bend*vec2(.34,.15)*sin(wind+position.x*.066+position.z*.091);
          `);
        shader.fragmentShader = "varying float thin;\n" + shader.fragmentShader.replace(
          "if(g.r+.55*g.g<.36)discard;",
          "if(g.r+.55*g.g<.36+.63*thin)discard;"
        );
      };
      return mesh;
    }
    function paint(tex, i, cover = 1) {
      const grove = cells.get(i);
      if (!grove) return false;
      const { p } = grove;
      function moss(x, y, r, a, b) {
        const wash = tex.createRadialGradient(x, y, 0, x, y, r);
        wash.addColorStop(0, a);
        wash.addColorStop(0.57, b);
        wash.addColorStop(1, "#63703a00");
        tex.globalAlpha = cover;
        tex.fillStyle = wash;
        tex.fillRect(x - r, y - r, 2 * r, 2 * r);
        tex.globalAlpha = 1;
      }
      moss(p.x, p.y, 37, "#89925557", "#69753a77");
      let seed = i * 53 + 187;
      for (const { x, z, r } of grove.stems) {
        moss(x, z, 13 + r, "#55653291", "#66713967");
        for (let j = 0; j < 3; j++) {
          const a = rand(seed++) * 6.283, d = 4 + rand(seed++) * 7;
          const u = x + d * Math.cos(a), v = z + d * Math.sin(a);
          moss(u, v, 5 + rand(seed++) * 6, "#9999446e", "#84944729");
          for (let k = 0; k < 7; k++) {
            tex.fillStyle = ["#c79e5c80", "#d7c17b77", "#393e246e"][k % 3];
            tex.fillRect(u + rand(seed++) * 7 - 3.5, v + rand(seed++) * 7 - 3.5, 1 + rand(seed++), 0.83);
          }
        }
        const rad = r * 1.61 + 3;
        const shade = tex.createRadialGradient(x + 1, z + 1, 0, x + 1, z + 1, rad);
        shade.addColorStop(0, "#1d2912a6");
        shade.addColorStop(0.49, "#36422054");
        shade.addColorStop(1, "#42572b00");
        tex.fillStyle = shade;
        tex.fillRect(x - rad, z - rad, 2 * rad + 2, 2 * rad + 2);
      }
      return true;
    }
    function begin(now, id) {
      time = now;
      selected = id;
      moving = false;
    }
    const focus = /* @__PURE__ */ new Map();
    function scaleUnit(id, branch, motion) {
      const rest = size(branch);
      let f = focus.get(id);
      if (!f) {
        if (id !== selected) return rest;
        f = { amount: 0 };
        focus.set(id, f);
      }
      f.seen = time;
      const target = id === selected || motion && f.target ? 1 : 0;
      if (target !== f.target) {
        f.from = f.amount;
        f.target = target;
        f.changed = time;
      }
      const k = ease((time - f.changed) / 320);
      f.amount = f.from + (target - f.from) * k;
      if (f.amount !== target && k < 1) moving = true;
      return size(branch, f.amount);
    }
    function berth(cell, weight, slots, id) {
      const g = cells.get(cell);
      if (!g) return;
      g.id = id;
      slots.set(cell, weight);
      occupied.add(cell);
    }
    function sync(slots, lineOfFire) {
      for (const [id, f] of focus) if (f.seen !== time || !f.target && !f.amount) focus.delete(id);
      let dirty = false;
      for (const i of occupied) {
        const g = cells.get(i), w = slots.get(i) || 0;
        const lane = w && (lineOfFire == null ? void 0 : lineOfFire(g.id)), weight = (lane == null ? void 0 : lane.weight) || 0;
        if (g.amount === w && g.lane === lane && g.weight === weight) continue;
        g.lane = lane;
        g.weight = weight;
        const attr = g.attribute;
        for (const t of g.stems) {
          const x = t.x - g.p.x, z = t.z - g.p.y;
          const along = lane ? x * lane.x + z * lane.z : 0;
          const cut = along > 0 ? weight * ease(along / 9) * ease((19 - Math.abs(x * lane.z - z * lane.x)) / 7) : 0;
          for (let j = g.start + t.start; j < g.start + t.end; j++) attr.setW(j, w + cut);
        }
        attr.needsUpdate = true;
        g.amount = w;
        if (w > 0) {
          if (g.camp === void 0) {
            g.camp = tent(T, g, terrain.altitude);
            if (g.camp) camps.add(g.camp);
          }
          if (g.camp) {
            g.camp.visible = w > 0.1;
            g.camp.scale.y = ease(w);
          }
        } else {
          if (g.camp) discard(g.camp);
          g.camp = void 0;
          g.id = null;
          occupied.delete(i);
        }
        dirty = true;
      }
      return dirty;
    }
    const aid = /* @__PURE__ */ new Map();
    function pack(id, record) {
      var _a;
      discard(record.mesh);
      if ((_a = record.grove) == null ? void 0 : _a.camp) record.grove.camp.visible = record.grove.amount > 0.1;
      aid.delete(id);
    }
    function hospitals(st, sites, motions, combat, deaths, skip) {
      var _a;
      const { plots, keeps, fleets, groups } = sites;
      let dirty = false;
      for (const u of st.units) {
        if (!u.canRecover || !(u.health > 0 && u.health < u.maxHealth) || u.layer === "air" || motions.has(u.id) || (combat == null ? void 0 : combat.has(u.id)) || (deaths == null ? void 0 : deaths.has(u.id)) || !((_a = st.cells[u.cell]) == null ? void 0 : _a.active)) continue;
        const i = u.cell, grove = cells.get(i), plot = plots.get(i), keep = keeps.get(u.id), ship = fleets.get(u.id);
        const works = st.cells[i].installationKind;
        let rec = aid.get(u.id);
        if (rec && (rec.i !== i || rec.ship !== ship || rec.grove !== grove || rec.plot !== plot || rec.keep !== keep || rec.works !== works)) {
          pack(u.id, rec);
          rec = null;
        }
        if (!rec) {
          const p = { ...Ew4Battlefield.point(i, st.width), cell: i };
          const mesh = ship ? sickBay(T, ship) : station(T, p, plot, grove, terrain, keep, works, groups);
          if (!ship) camps.add(mesh);
          mesh.userData.unit = u.id;
          rec = { mesh, i, grove, ship, plot, keep, works, from: 0, weight: 0, target: 1, start: time };
          aid.set(u.id, rec);
          dirty = true;
        }
        if (grove == null ? void 0 : grove.camp) grove.camp.visible = false;
        rec.present = true;
      }
      for (const [id, rec] of aid) {
        const { mesh, ship } = rec;
        const target = rec.present ? 1 : 0;
        rec.present = false;
        if (!target && (ship || (deaths == null ? void 0 : deaths.has(id)) || motions.has(id) || (combat == null ? void 0 : combat.has(id)) || !st.units.some((u) => u.id === id && u.cell === rec.i))) {
          pack(id, rec);
          dirty = true;
          continue;
        }
        if (rec.target !== target) {
          rec.start = time;
          rec.from = rec.weight;
          rec.target = target;
        }
        const k = skip ? 1 : ease((time - rec.start) / (target ? 350 : 180));
        if (!target && k === 1) {
          pack(id, rec);
          dirty = true;
          continue;
        }
        if (rec.weight === target && k === 1) continue;
        rec.weight = rec.from + (target - rec.from) * k;
        mesh.visible = rec.weight > 0.045;
        mesh.scale.y = mesh.scale.x * rec.weight;
        if (k < 1) moving = true;
        dirty = true;
      }
      return dirty;
    }
    function animate(rect, time2, enabled) {
      if (!enabled) return false;
      for (const { p } of cells.values()) {
        if (p.x < rect.left - 36 || p.y < rect.top - 36 || p.x > rect.left + rect.width + 36 || p.y > rect.top + rect.height + 36) continue;
        wind.value = time2 * 165e-5;
        return true;
      }
      return false;
    }
    return { grow, remove, batch, paint, has: (i) => cells.has(i), stems: (i) => {
      var _a;
      return (_a = cells.get(i)) == null ? void 0 : _a.stems;
    }, begin, scaleUnit, berth, sync, hospitals, animate, camps, get moving() {
      return moving;
    } };
  }
  return { valid, create, size };
})();
