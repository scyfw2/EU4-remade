"use strict";
window.GloryDistricts = /* @__PURE__ */ (() => {
  const shape = (kind) => kind === "factory" ? "industry" : kind;
  const belongs = (kind) => ["city", "port", "stable", "industry", "factory"].includes(kind);
  const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function target(lot, other) {
    var _a;
    const { q, river } = lot, dx = other.q.x - q.x, dz = other.q.y - q.y;
    if (lot.kind === "port") {
      const s = Math.sin(q.angle), c = Math.cos(q.angle);
      const u = c * dx - s * dz, v = s * dx + c * dz;
      const end = Math.abs(u) > 26 || v > -24;
      const x = end ? u < 0 ? -23.6 : 23.6 : 4, z = end ? -13.25 : -21.42;
      const corner = v > -8 ? Math.sign(x) * 37 : x * 1.21;
      const bend = other.kind !== "port" && end && (v > -8 || Math.abs(u) < 39) ? { x: q.x + c * corner + s * z, y: q.y - s * corner + c * z } : null;
      return { x: q.x + c * x + s * z, y: q.y - s * x + c * z, bend, quay: true };
    }
    if (river) {
      const bank = [river, ...river.more].find((b) => !b.native && b.nx * dx + b.nz * dz > b.d + b.width / 2);
      if (bank) {
        const reach = bank.width / 2 + 4.66;
        return { x: bank.x + bank.nx * reach, y: bank.z + bank.nz * reach, bank: true };
      }
    }
    return ((_a = lot.boulevard) == null ? void 0 : _a.id) === other.i ? lot.boulevard.hub : q;
  }
  function promenade(a, b, u, v) {
    var _a;
    if (!u.bank || !v.bank) return;
    for (const lot of [a, b]) for (const bank of [lot.river, ...lot.river.more]) {
      const walk = (_a = bank.runs) == null ? void 0 : _a.find((s) => {
        var _a2;
        return ((_a2 = s.across) == null ? void 0 : _a2.includes(a.i)) && s.across.includes(b.i);
      });
      if (walk) return walk;
    }
  }
  function frontage(a, b) {
    return !!a.face && a.face === b.face && [a, b].every((o) => o.kind === "industry" || o.kind === "stable") && [a, b, a.face].every((o) => o.kind !== "port" && !o.river);
  }
  function design(lot, q, angle, river, id) {
    if (!lot && !river) return null;
    const exits = [];
    function add(x, z, kind, i) {
      const a = Math.atan2(x - q.x, z - q.y) - angle;
      exits.push({ angle: Math.atan2(Math.sin(a), Math.cos(a)), kind, id: i, x, z });
    }
    for (const other of (lot == null ? void 0 : lot.near) || []) {
      const t = target(other, lot), p = t.bend || t;
      if (t.bank && promenade(lot, other, target(lot, other), t)) continue;
      add(p.x, p.y, other.kind, other.i);
      exits.at(-1).frontage = frontage(lot, other);
    }
    if (river) for (const b of [river, ...river.more]) {
      if (!b.native) add(b.x - b.nx * (b.width / 2 + 2), b.z - b.nz * (b.width / 2 + 2), "bridge", id);
    }
    return { angle, exits, boulevard: lot == null ? void 0 : lot.boulevard };
  }
  function plan(st, r, anchor, waterfront, style) {
    var _a, _b;
    const nodes = /* @__PURE__ */ new Map(), groups = [];
    const get = (i) => {
      if (!nodes.has(i)) {
        const p = Ew4Battlefield.point(i, st.width), kind = shape(st.cells[i].buildingKind);
        const river = r.towns.get(i);
        const q = r.waterTowns.has(i) ? p : river ? river.q : kind === "port" ? p : anchor(p, 25, r.altitude(p.x, p.y) < 3 ? 10 : 4);
        nodes.set(i, { i, kind, river, p, q, near: [] });
      }
      return nodes.get(i);
    };
    for (const { i } of r.active) {
      if (!belongs(st.cells[i].buildingKind)) continue;
      for (let d = 0; d < 6; d++) {
        const j = Ew4Battlefield.neighbor(i, d, st.width, st.height);
        if (j <= i || !((_a = st.cells[j]) == null ? void 0 : _a.active) || !belongs(st.cells[j].buildingKind)) continue;
        const a = get(i), b = get(j);
        a.near.push(b);
        b.near.push(a);
      }
    }
    for (const lot of nodes.values()) if (lot.kind === "port") {
      lot.q = waterfront(lot.p, lot.near);
    }
    for (const lot of nodes.values()) {
      if (lot.kind === "port" || lot.river || r.waterTowns.has(lot.i)) continue;
      let ox = 0, oz = 0;
      for (const other of lot.near) {
        const t = target(other, lot);
        const dest = t.bend || t, l = distance(dest, lot.q);
        const required = t.quay ? 40 : t.bank ? 37 : lot.kind === "city" && other.kind === "city" ? 69 : 66;
        const f = clamp(required - l, 0, t.quay || t.bank ? 6 : 3) / Math.max(1, l);
        ox += f * (lot.q.x - dest.x);
        oz += f * (lot.q.y - dest.y);
      }
      const k = Math.min(1, 6 / (Math.hypot(ox, oz) || 1));
      if (k * (Math.abs(ox) + Math.abs(oz)) > 0.1) {
        const q = { x: lot.q.x + k * ox, y: lot.q.y + k * oz };
        if (r.altitude(q.x, q.y) > 3 && distance(lot.p, q) < 8) lot.q = q;
      }
    }
    for (const lot of nodes.values()) {
      if (lot.kind !== "city" || style(st, lot.i, st.cells[lot.i]).special !== "capital_fr.png") continue;
      const o = lot.near.find((v) => v.kind === "industry") || lot.near.find((v) => v.kind === "stable");
      if (!o || o.q.y < lot.q.y - 12) continue;
      const side = Math.abs(o.q.y - lot.q.y) < 16;
      const sx = side ? 1 : 11, sz = side ? -4 : -7;
      const hub = { x: lot.q.x + sx * 1.3, y: lot.q.y + sz * 1.3, artery: true };
      lot.boulevard = { sx, sz, heading: Math.atan2(o.q.x - hub.x, o.q.y - hub.y), id: o.i, hub };
    }
    const seen = /* @__PURE__ */ new Set();
    for (const lot of nodes.values()) lot.face = lot.near.find((o) => o.kind === "city") || lot.kind === "stable" && lot.near.find((o) => o.kind === "industry") || lot.near.find((o) => o.kind === "port") || lot.near[0];
    for (const lot of nodes.values()) {
      const toward = lot.face;
      const gate = target(toward, lot), to = gate.bend || gate;
      lot.angle = Math.atan2(to.x - lot.q.x, to.y - lot.q.y);
      if (lot.kind === "stable" && toward.kind !== "port" && !gate.bank) lot.angle += Math.PI;
      lot.stamp = [lot.q.x, lot.q.y, (_b = lot.q.angle) != null ? _b : lot.angle, ...lot.near.flatMap((o) => [o.i, o.kind, o.q.x, o.q.y, frontage(lot, o)])];
      if (seen.has(lot.i)) continue;
      const queue = /* @__PURE__ */ new Set([lot]), links = [], cells = [];
      for (const a of queue) {
        seen.add(a.i);
        cells.push(a.i);
        for (const b of a.near) {
          queue.add(b);
          if (a.i < b.i) links.push({ a: a.i, b: b.i, type: [a.kind, b.kind].sort().join("-") });
        }
      }
      groups.push({ cells, links });
    }
    return { nodes, groups };
  }
  function clearance(plot, dx, dz) {
    const v = plot.mesh.geometry.attributes.position.array;
    let front = 0;
    for (let i = 0; i < v.length; i += 3) {
      if (v[i + 1] < 1.86 || Math.abs(v[i] * dz - v[i + 2] * dx) > 11.7) continue;
      front = Math.max(front, v[i] * dx + v[i + 2] * dz);
    }
    return Math.max(front, 15);
  }
  function approach(lot, gate, plot, dx, dz, quayside) {
    var _a;
    if (gate.quay) {
      let project = function(i, j) {
        const x = q.x + c * i + s * j - center.x, z = q.y - s * i + c * j - center.y;
        if (Math.abs(x * dz - z * dx) < 11.9) out2 = Math.max(out2, x * dx + z * dz);
      };
      const q = lot.q, c = Math.cos(q.angle), s = Math.sin(q.angle);
      const center = gate.bend || gate;
      let out2 = 0;
      for (let i = -24.5; i <= 24.5; i++) {
        project(i, -22.6);
        project(i, -11.4);
      }
      for (let j = -22; j <= -12; j++) {
        project(-24.5, j);
        project(24.5, j);
      }
      for (let i = 0; i < 20; i++) project(24 + 5 * Math.cos(i * Math.PI / 10), 3.77 + 5 * Math.sin(i * Math.PI / 10));
      for (let j = -5.5; j <= 10.5; j++) {
        project(-24.4, j);
        project(-20.6, j);
      }
      return { out: Math.max(out2, gate.bend ? 0.6 : 2.1), h: 5.38, reach: 0 };
    }
    if (gate.bank) return { out: 4, h: lot.river.deck + 0.04, reach: 0 };
    const shift = (plot.origin.x - gate.x) * dx + (plot.origin.z - gate.y) * dz;
    const out = clearance(plot, dx, dz) + shift, scale = ((_a = plot.columnSite) == null ? void 0 : _a.scale) || 1;
    const work = lot.kind === "stable" || lot.kind === "industry";
    const front = work && Math.sin(lot.angle) * dx + Math.cos(lot.angle) * dz > 0.94;
    const local = work && !front ? 22.2 : lot.kind === "stable" ? 14 : lot.kind === "industry" ? 13 : 16;
    if (quayside) {
      let tip = 0;
      for (const { to, from } of plot.streetEnds || []) {
        const x = to.x - gate.x, z = to.z - gate.y;
        if (Math.abs(x * dz - z * dx) > 1.15) continue;
        if ((to.x - from.x) * dx + (to.z - from.z) * dz < 0.8) continue;
        tip = Math.max(tip, x * dx + z * dz);
      }
      if (tip > 13) return { out, h: plot.origin.y + scale * 0.49, reach: tip - 0.8 };
    }
    const reach = work && !front ? local * scale : Math.min(out - 1, Math.max(12, local * scale));
    return { out, h: plot.origin.y + scale * (lot.kind === "stable" ? 0.255 : 0.49), reach };
  }
  function join(T, r, link, nodes, plots, st, squares) {
    const a = nodes.get(link.a), b = nodes.get(link.b);
    const u = target(a, b), v = target(b, a), f = u.bend || u, t = v.bend || v;
    const walk = promenade(a, b, u, v);
    if (walk) {
      const p = walk.line[Math.floor(walk.line.length / 2)];
      const item2 = GloryArchitecture.street(T, a.i + b.i, ({ round, streetTree }) => {
        for (const side of [-1, 1]) {
          const d = side * (p.w + 3.86);
          round(9799028, d, -0.16, 0, 1.39, 0.37, 1.48);
          round(7766600, d, 0.21, 0, 1.35, 0.11);
          streetTree(d, 0, 4.36);
        }
      });
      item2.position.set(p.x, a.river.deck, p.z);
      item2.rotation.y = -Math.atan2(p.nz, p.nx);
      link.promenade = true;
      return item2;
    }
    const length = Math.max(1e-3, distance(f, t)), dx = (t.x - f.x) / length, dz = (t.y - f.y) / length;
    const A = plots.get(a.i), B = plots.get(b.i);
    const l = approach(a, u, A, dx, dz, v.quay), h = approach(b, v, B, -dx, -dz, u.quay);
    const gap = length - l.out - h.out;
    const mid = clamp((length + l.out - h.out) / 2, l.reach, length - h.reach);
    const x = f.x + dx * mid, z = f.y + dz * mid;
    const floor = Math.max((l.h + h.h) / 2, r.altitude(x, z) + 0.33);
    const local = (p, y) => ({ x: (p.x - x) * dz - (p.y - z) * dx, z: (p.x - x) * dx + (p.y - z) * dz, y: y - floor });
    const from = { x: 0, y: l.h - floor, z: l.reach - mid }, to = { x: 0, y: h.h - floor, z: length - h.reach - mid };
    const seed = a.i * 7919 + b.i, type = link.type;
    const info = {
      from,
      to,
      gap,
      type,
      frontage: frontage(a, b),
      left: mid - l.out,
      right: length - h.out - mid,
      side: seed % 2 ? 1 : -1,
      eastern: !!((A == null ? void 0 : A.region) || (B == null ? void 0 : B.region)),
      start: u.bend ? local(u, l.h) : null,
      end: v.bend ? local(v, h.h) : null,
      land: (i, j) => r.altitude(x + dz * i + dx * j, z - dx * i + dz * j) - floor
    };
    let item;
    link.court = null;
    if (type.includes("port")) item = GloryArchitecture.street(T, seed, (k) => GloryMarketStreet(k, info));
    else {
      const ends = [{ lot: a, plot: A, gate: u }, { lot: b, plot: B, gate: v }];
      const nearby = squares.filter((s) => s.ids.includes(a.i) && s.ids.includes(b.i));
      const plan2 = GloryForecourt.plan(info, ends, { x, z, dx, dz, floor }, nearby);
      link.frontage = plan2.frontage;
      const town = ends.find((e) => e.lot.kind === "city");
      const code = town == null ? void 0 : town.plot.streets;
      const special = code && code !== "city" ? "capital_" + code + ".png" : null;
      item = GloryArchitecture.street(
        T,
        seed,
        (k) => GloryForecourt.draw(k, info, plan2),
        town && st.cells[town.lot.i].name,
        special
      );
      link.court = { center: plan2.center, height: plan2.height, width: plan2.width };
      link.lanes = plan2.lanes;
    }
    item.position.set(x, floor, z);
    item.rotation.y = Math.atan2(dx, dz);
    Object.assign(link, { x, z, dx, dz, floor, gap, from, to });
    return item;
  }
  function controller(T, r, anchor, waterfront, plots, scene, combine, discard, style) {
    let layout = "", groups = [], nodes = /* @__PURE__ */ new Map(), frontageKey = "";
    const frontages = /* @__PURE__ */ new Map();
    function prepare(st, key) {
      if (layout === key) return;
      const id = (g, map) => g.cells.map((i) => i + map.get(i).kind).join(",");
      const old = new Map(groups.map((g) => [id(g, nodes), g]));
      ({ nodes, groups } = plan(st, r, anchor, waterfront, style));
      groups = groups.map((g) => {
        const k = id(g, nodes), keep = old.get(k);
        old.delete(k);
        return keep || g;
      });
      for (const g of old.values()) if (g.mesh) discard(g.mesh);
      layout = key;
    }
    function refresh(st) {
      for (const g of groups) {
        const key = JSON.stringify(g.cells.map((i) => {
          const c = st.cells[i];
          return [c.buildingLevel, c.name, c.buildingStyle, c.buildingImage];
        }));
        if (g.key === key) continue;
        if (g.mesh) discard(g.mesh);
        const squares = [];
        for (const link of g.links) {
          const a = nodes.get(link.a), b = nodes.get(link.b);
          for (const c of a.near) if (c.i > b.i && b.near.includes(c)) {
            const square = GloryForecourt.crossroads(r, [a, b, c]);
            if (square) squares.push(square);
          }
        }
        g.squares = squares;
        const parts = g.links.map((link) => join(T, r, link, nodes, plots, st, squares));
        g.junctions = GloryForecourt.junctions(g, plots, r);
        for (const n of g.junctions) {
          const p = GloryArchitecture.street(T, n.ids[0], (k) => GloryForecourt.apron(k, n));
          p.position.set(n.x, n.y, n.z);
          parts.push(p);
        }
        g.mesh = combine(parts);
        g.mesh.name = "District " + g.cells.join("/");
        g.key = key;
        scene.add(g.mesh);
      }
    }
    function expand(st, shores, positions, forts, woods, changes) {
      var _a;
      const key = layout + groups.map((g) => g.key).join("|") + [...shores.keys()].sort((a, b) => a - b).map((i) => {
        var _a2, _b;
        return [i, (_a2 = st.cells[i]) == null ? void 0 : _a2.buildingLevel, (_b = st.cells[i]) == null ? void 0 : _b.buildingImage].join(":");
      }).join(",") + "#" + [...forts.keys()].join(",") + "#" + r.active.filter(({ i }) => st.cells[i].installationKind).map(({ i }) => i).join(",");
      if (!changes && frontageKey === key) return;
      if (changes) for (const i of changes) {
        const group = groups.find((g) => g.cells.includes(i));
        if (group) for (const id of group.cells) changes.add(id);
        const q = (_a = plots.get(i)) == null ? void 0 : _a.origin;
        if (!q) continue;
        for (const [id, p] of plots) if (!changes.has(id) && belongs(st.cells[id].buildingKind) && Math.hypot(p.origin.x - q.x, p.origin.z - q.z) <= 98) changes.add(id);
      }
      const bucket = (i) => {
        const q = Ew4Battlefield.point(i, st.width);
        return Math.floor(q.x / 320) + "/" + Math.floor(q.y / 320);
      };
      const affected = changes && new Set([...changes].map(bucket)), parts = /* @__PURE__ */ new Map();
      for (const [k, m] of frontages) if (!affected || affected.has(k)) {
        discard(m);
        frontages.delete(k);
      }
      const include = (i) => !affected || affected.has(bucket(i));
      const add = (i, part) => {
        const k = bucket(i);
        if (!parts.has(k)) parts.set(k, []);
        parts.get(k).push(part);
      };
      GloryRiverBlocks.layout(T, r, st, plots, groups, shores, positions, forts, woods, changes, include, add);
      for (const [k, list] of parts) {
        const mesh = combine(list, "stone");
        mesh.name = "Quay houses and adjoining streets";
        scene.add(mesh);
        frontages.set(k, mesh);
      }
      frontageKey = key;
    }
    function height(x, z, y) {
      var _a, _b;
      for (const g of groups) if (g.mesh) for (const e of g.links) {
        if (e.promenade) continue;
        const u = x - e.x, v = z - e.z;
        if (Math.abs(u) > 60 || Math.abs(v) > 60) continue;
        const d = u * e.dx + v * e.dz, cross = u * e.dz - v * e.dx;
        for (const { p, q, length, half, grade } of e.lanes || []) {
          const a = q.x - p.x, b = q.z - p.z;
          if (Math.abs((cross - p.x) * b - (d - p.z) * a) > (half + 0.5) * length) continue;
          const t = ((cross - p.x) * a + (d - p.z) * b) / (length * length);
          if (t >= 0 && t <= 1) y = Math.max(y, e.floor + grade(t));
        }
        if (e.frontage || d < e.from.z || d > e.to.z) continue;
        if (Math.abs(cross - ((_b = (_a = e.court) == null ? void 0 : _a.center(d)) != null ? _b : 0)) > (e.court ? e.court.width(d) + 0.56 : 3.1)) continue;
        const end = d < 0 ? e.from : e.to;
        y = Math.max(y, e.floor + (e.court ? e.court.height(d) : end.y * d / (end.z || 1)));
      }
      return y;
    }
    return { prepare, refresh, expand, height, get groups() {
      return groups;
    }, site: (i) => nodes.get(i) };
  }
  return { belongs, controller, design };
})();
