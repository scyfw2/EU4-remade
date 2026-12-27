"use strict";
window.GlorySupply = (() => {
  const B = Ew4Battlefield;
  let cache;
  function strip(band, board, half) {
    const nodes = [];
    function sample(p, angle) {
      const dx = -Math.sin(angle) * half, dz = Math.cos(angle) * half;
      const l = { x: p.x + dx, y: p.y + dz }, r = { x: p.x - dx, y: p.y - dz };
      const height = (q) => board.routeHeight(q.x, q.y);
      const h = height(p), edge = (q) => h + Math.max(-1.8, Math.min(1.8, height(q) - h));
      nodes.push({ p, l, r, h, lh: edge(l), rh: edge(r) });
    }
    for (const { a, b, length: length2, angle, turn } of band.steps) {
      const count = Math.ceil(length2 / 2.8);
      for (let j = 0; j < count; j++) {
        const t = j / count;
        sample({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, angle + turn * t);
      }
    }
    const tail = band.steps.at(-1);
    sample(tail.b, tail.angle + tail.turn);
    let length = 0;
    const row = nodes.map((node, i) => {
      const n = nodes[i - 1] || node, m = nodes[i + 1] || node;
      const smooth = (k) => 0.6 + (n[k] + node[k] * 2 + m[k]) * 0.25;
      const h = smooth("h");
      if (i) length += Math.hypot(node.p.x - n.p.x, node.p.y - n.p.y, (m.h + node.h - n.h - (nodes[i - 2] || n).h) * 0.25);
      return { ...node, h, lh: smooth("lh"), rh: smooth("rh"), s: length };
    });
    return { row, length, band };
  }
  function draw(b, lines, tile, board, project) {
    var _a, _b, _c;
    const d = b.draw, z = b.zoom, scale = Math.max(0.55, Math.min(1.35, 1 / z)), half = 9 * scale;
    if ((cache == null ? void 0 : cache.lines) !== lines || cache.board !== board || cache.half !== half) {
      cache = { lines, board, half, strips: lines.bands.map((band) => strip(band, board, half)) };
    }
    d.save();
    const id = (_a = b.selected) == null ? void 0 : _a.id, column = (_c = (_b = board.corps) == null ? void 0 : _b.models.get(id)) == null ? void 0 : _c.root;
    const subject = (column == null ? void 0 : column.visible) ? column : board.batteries.models.get(id);
    if (subject) {
      const { x, y: h, z: z2 } = subject.position, k = subject.scale.x, packed = subject === column;
      const c = project({ x, y: z2 }, h + (packed ? 4 : 10) * k), radius = packed ? Math.min(29, 23 * k) : 23 * k;
      d.beginPath();
      d.rect(-5e3, -5e3, 15e3, 15e3);
      d.moveTo(c.x + radius, c.y);
      d.ellipse(c.x, c.y, radius, packed ? radius * 0.84 : 21 * k, 0, 0, 2 * Math.PI);
      d.clip("evenodd");
    }
    d.lineJoin = d.lineCap = "round";
    const stroke = (color, w) => {
      d.strokeStyle = color;
      d.lineWidth = w / z;
      d.stroke();
    };
    for (const { band, row, length } of cache.strips) {
      let cap = function({ c, l, r }, near) {
        const k = half / Math.max(0.01, Math.hypot(c.x - near.x, c.y - near.y));
        const dx = (c.x - near.x) * k, dy = (c.y - near.y) * k;
        d.bezierCurveTo(l.x + dx, l.y + dy, r.x + dx, r.y + dy, r.x, r.y);
      };
      if (!band.points.some((p) => b.visible(p))) continue;
      const { ghost, color } = band;
      const path = row.map((n) => ({ c: project(n.p, n.h), l: project(n.l, n.lh), r: project(n.r, n.rh), s: n.s }));
      const start = path[0], end = path.at(-1);
      d.beginPath();
      d.moveTo(start.l.x, start.l.y);
      for (const p of path) d.lineTo(p.l.x, p.l.y);
      cap(end, path.at(-2).c);
      for (let i2 = path.length - 2; i2 >= 0; i2--) d.lineTo(path[i2].r.x, path[i2].r.y);
      cap({ c: start.c, l: start.r, r: start.l }, path[1].c);
      d.closePath();
      d.globalAlpha = ghost ? 0.14 : 0.44;
      d.fillStyle = color;
      d.fill();
      d.globalAlpha = ghost ? 0.23 : 0.66;
      stroke("#233a34", 2.4);
      stroke(color, 1.2);
      d.globalAlpha = 1;
      if (ghost) {
        d.save();
        d.setLineDash([6 / z, 5 / z]);
        d.beginPath();
        for (const p of path) d.lineTo(p.c.x, p.c.y);
        stroke("#491b16", 3.6);
        stroke("#ffc6b2", 1.9);
        d.restore();
        continue;
      }
      const step = 24 * scale, marker = tile(color);
      let i = 0;
      for (let n = b.time * 0.032 * scale % step; n < length; n += step) {
        while (i + 2 < path.length && path[i + 1].s <= n) i++;
        const p = path[i], q = path[i + 1], t = (n - p.s) / (q.s - p.s);
        const mix = (a2, b2) => a2 + (b2 - a2) * t;
        const a = path[Math.max(0, i - 2)], e = path[Math.min(path.length - 1, i + 3)];
        const k = scale / (e.s - a.s);
        const cross = (axis) => mix(p.l[axis] - p.r[axis], q.l[axis] - q.r[axis]) / 18;
        d.save();
        d.globalAlpha = Math.min(1, n / (8 * scale), (length - n) / (8 * scale));
        d.transform((e.c.x - a.c.x) * k, (e.c.y - a.c.y) * k, cross("x"), cross("y"), mix(p.c.x, q.c.x), mix(p.c.y, q.c.y));
        d.drawImage(marker, -13, -8, 26, 16);
        d.restore();
      }
    }
    d.restore();
  }
  function pins(b, { depots, pins: pins2, cuts }, board, project) {
    const d = b.draw, z = b.zoom, width = b.state.width;
    const point = (cell) => {
      const p = B.point(cell, width);
      return project(p, board.routeHeight(p.x, p.y) + 0.6);
    };
    const stroke = (c, w) => {
      d.lineWidth = w / z;
      d.strokeStyle = c;
      d.stroke();
    };
    d.save();
    d.lineCap = "round";
    const size = Math.min(18, 22 / z);
    for (const [site, color] of pins2) {
      const p = point(site);
      d.beginPath();
      d.arc(p.x + 13, p.y - 14, size * 0.54 + Math.sin(b.time * 5e-3), 0, Math.PI * 2);
      d.save();
      d.globalAlpha = 0.33;
      stroke(color, 9);
      d.restore();
      stroke("#202521", 4);
      stroke(color, 2);
    }
    const icon = b.api.image("ui/image_ui_hd/marker_food.png");
    if (icon.complete && icon.naturalWidth) for (const cell of depots) {
      const p = point(cell);
      d.drawImage(icon, p.x + 13 - size * 0.5, p.y - 14 - size * 0.5, size, size);
    }
    for (const cell of cuts) {
      const p = point(cell), k = Math.min(12, 9 / z);
      d.beginPath();
      d.moveTo(p.x - k, p.y - k);
      d.lineTo(p.x + k, p.y + k);
      d.moveTo(p.x + k, p.y - k);
      d.lineTo(p.x - k, p.y + k);
      stroke("#391811", 6);
      stroke(B.supplyColors.blocked, 3.5);
    }
    d.restore();
  }
  return { draw, pins };
})();
