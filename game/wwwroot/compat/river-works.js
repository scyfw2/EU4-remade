"use strict";
window.GloryRiverWorks = /* @__PURE__ */ (() => {
  function front(T, span, level, region, seed, houses) {
    const s = span.side;
    const stable = span.kind === "stable" || span.partner === "stable";
    const industry = [span.kind, span.partner].some((k) => k === "industry" || k === "factory");
    const east = GloryArchitecture.regional(region), south = region === "maghreb";
    return GloryArchitecture.street(T, seed, (k) => {
      const { at, box, round, arch, panel, gable, rect, cap } = k;
      const oak = 7753781, beam = 5717034, wheat = 13869899, trim = east ? 15783840 : 15194302;
      const color = east ? 13411190 : stable ? 13874057 : 11229504, stone = east ? 11769971 : 9798514;
      const tile = east ? 3572099 : stable ? 9785658 : 4478306;
      function roof(w, d, y) {
        box(beam, 0, y - 0.23, 0, w + 0.54, 0.23, d + 0.51);
        if (!south) {
          gable(tile, y, w + 0.69, d + 0.67, east ? 0.94 : 1.53, 0.82);
          box(tile, 0, y + (east ? 0.88 : 1.45), 0, w - 0.7, 0.16, 0.19);
        } else {
          box(trim, 0, y, 0, w + 0.67, 0.26, d + 0.61);
          for (const j of [-1, 1]) {
            box(trim, 0, y + 0.23, j * d * 0.5, w, 0.51, 0.29);
            box(trim, j * w * 0.5, y + 0.23, 0, 0.29, 0.51, d);
          }
        }
      }
      function shed() {
        const w = 8.4, d = 4.48;
        box(stone, 0, -0.44, 0, w + 0.31, 0.74, d + 0.34);
        box(color, 0, 0.29, -d / 2 + 0.08, w, 3.59, 0.29);
        for (const a of [-1, 1]) box(color, a * (w / 2 - 0.12), 0.3, 0, 0.24, 3.43, d);
        for (let i = -1; i <= 1; i++) {
          const x = i * 2.57;
          box(oak, x, 0.3, -1.81, 2.4, 2.04, 0.15);
          box(beam, x - 1.13, 0.28, 0, 0.14, 1.26, 3.8);
          if (east) at(x, d / 2, 0, () => arch(0, 2.1, 1.09, 0.36, color, trim));
          if (i !== 1 || level >= 3) {
            GloryStudHorse(k, x, 0.28, Math.PI / 2, 0.61, i ? 9787182 : 5260347, 3352352, i === 0);
          }
        }
        for (let i = 0; i <= 3; i++) {
          const x = (i - 1.5) * 2.57;
          box(east ? color : oak, x, 0.23, 2.08, 0.37, 3.26, 0.36);
          box(stone, x, 0.23, 2.08, 0.53, 0.53, 0.52);
          box(trim, x, 2.95, 2.08, 0.52, 0.21, 0.53);
        }
        box(east ? trim : oak, 0, 3.29, 2.08, w, 0.47, 0.4);
        roof(w, d, 3.8);
      }
      function mill() {
        const w = 8.68, d = 4.79, h = level >= 3 ? 6.25 : 4.78;
        box(stone, 0, -0.7, 0, w + 0.25, 1.32, d + 0.29);
        box(color, 0, 0.58, 0, w, h - 0.58, d);
        for (const a of [0, Math.PI]) at(0, 0, a, () => {
          const z = d / 2 + 0.03;
          box(trim, 0, h - 0.49, z, w + 0.15, 0.24, 0.17);
          for (let i = -2; i <= 2; i++) {
            const x = i * 1.65;
            panel(trim, x, 0.62, z, 1.17, 2.64);
            panel(i ? 3687498 : beam, x, 0.64, z + 0.03, 0.89, 2.45);
            for (const height of [1.38, 2.33]) panel(oak, x, height, z + 0.05, 1.06, 0.13);
            if (level >= 3) {
              panel(3163219, x, 3.92, z, 0.96, 1.32);
              panel(trim, x, 3.81, z + 0.025, 1.08, 0.16);
            }
          }
        });
        roof(w, d, h);
        for (const g of [-1, 1]) at(0, 0, g * Math.PI / 2, () => {
          for (const j of [-1, 1]) panel(3753803, j * 1.02, 1.62, w / 2 + 0.04, 0.86, 1.27);
        });
        if (east) {
          round(trim, -2.47, h + 0.66, -0.1, 1.05, 0.45);
          round(4686201, -2.47, h + 1.08, -0.1, 1.04, 0.86, 0.56);
          round(tile, -2.47, h + 1.94, -0.1, 0.56, 0.29, 0.09);
        } else {
          round(9848112, -2.41, h, -0.56, 0.78, 3.95, 0.51);
          round(6700082, -2.41, h + 3.89, -0.56, 0.65, 0.38);
          round(4206896, -2.41, h + 4.26, -0.56, 0.43, 0.1);
        }
      }
      const wharf = GloryRiverBends.pose(span, -s * 7.84);
      at(wharf.x, wharf.z, wharf.yaw - Math.PI / 2, industry ? mill : shed);
      if (houses) return;
      const lot = GloryRiverBends.pose(span, s * 7.84);
      at(lot.x, lot.z, lot.yaw - Math.PI / 2, () => {
        if (stable) {
          box(12294506, 0, -0.11, 0, 8.93, 0.24, 5.12);
          const post = (x, z) => box(beam, x, 0.12, z, 0.22, 1.54, 0.21);
          for (const j of [-1, 1]) {
            for (let i = -2; i <= 2; i++) post(2.11 * i, 2.27 * j);
            for (const h of [0.69, 1.26]) {
              box(oak, 0, h, 2.27 * j, 8.58, 0.16, 0.15);
              box(oak, 4.22 * j, h, 0, 0.15, 0.16, 4.6);
            }
          }
          box(stone, 2.93, 0.13, 0.19, 1.15, 0.86, 3.14);
          cap(5538186, rect(2.93, 1, 0.19, 0.86, 2.82));
          GloryStudHorse(k, 0.13, 0.14, 0.08, 0.86, 9721649, 3876124, true);
          for (let j = 0; j < 2; j++) round(wheat, -3.22, 0.12, j * 1.38 - 0.76, 0.78, 1.09, 0.72);
        } else {
          box(stone, 0, -0.36, 0, 8.7, 0.52, 4.74);
          for (const a of [-1, 1]) for (const b of [-1, 1]) {
            box(beam, a * 3.76, 0.1, b * 1.87, 0.32, 3.68, 0.31);
            for (let i = 0; i < (a * b === 1 ? 2 : 1); i++) {
              box(oak, a * 2.36, 0.12 + i * 1.31, b * 1.08, 1.97, 1.29, 1.58);
              for (const u of [-0.62, 0.62]) box(beam, a * 2.36 + u, 0.12 + i * 1.31, b * 1.08, 0.14, 1.32, 1.64);
            }
          }
          for (let i = -1; i < 2; i++) {
            round(9528378, 0, 0.16, i * 1.5, 0.61, 1.32);
            for (const y of [0.32, 1.18]) round(5063996, 0, y, i * 1.5, 0.66, 0.13);
          }
          roof(8.22, 4.45, 3.66);
        }
      });
    });
  }
  function wheel(T, b) {
    const colors = [], points = [], ink = new T.Color();
    const at = (x, r, t) => [x, Math.cos(t) * r, Math.sin(t) * r];
    function sector(color, l, h, r, R, a, c) {
      const p = [at(l, r, a), at(l, R, a), at(l, R, c), at(l, r, c), at(h, r, a), at(h, R, a), at(h, R, c), at(h, r, c)];
      ink.setHex(color);
      for (const [i, j, k, m] of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) {
        for (const n of [i, j, k, i, k, m]) {
          points.push(...p[n]);
          colors.push(ink.r, ink.g, ink.b);
        }
      }
    }
    for (let j = 0; j < 24; j++) {
      const a = j * Math.PI / 12, c = a + Math.PI / 12;
      for (const i of [-0.73, 0.73]) {
        sector(7814945, i - 0.085, i + 0.085, 2.25, 2.54, a, c);
        sector(4340015, i - 0.1, i + 0.1, 2.54, 2.61, a, c);
        if (!(j % 2)) sector(10904628, i - 0.068, i + 0.068, 0.29, 2.29, a, a + 0.092);
      }
      sector(j % 2 ? 10049585 : 11365429, -0.96, 0.96, 2.21, 2.88, a + 0.016, a + 0.081);
      sector(5125672, -1.18, 2.06, 0.01, 0.42, a, c);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    const wheel2 = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
    const { x: u, z: v, yaw } = GloryRiverBends.pose(b, -b.side * 7.84, -1.19);
    wheel2.position.set(b.x + u * b.nx - v * b.nz, 2.64, b.z + u * b.nz + v * b.nx);
    wheel2.rotation.order = "YXZ";
    wheel2.rotation.y = yaw - Math.atan2(b.nz, b.nx);
    wheel2.castShadow = wheel2.receiveShadow = true;
    wheel2.name = "Mill wheel";
    return wheel2;
  }
  return { front, wheel };
})();
