"use strict";
window.GloryExchangeYard = (k, { type, depth, side, eastern }) => {
  const { at, arch, box, round, tri, quad, p, panel, gable } = k;
  const half = Math.PI / 2, w = Math.min(depth - 0.82, 9.1), signs = [-1, 1];
  const stone = eastern ? 11832933 : 10457988, trim = eastern ? 15783585 : 15194556;
  const lime = eastern ? 14200951 : 14271389, brick = eastern ? 12219978 : 10047546;
  const tile = eastern ? 12678214 : 10962994, slate = eastern ? 4681840 : 4544100;
  const wood = 6373676, oak = 9593657, iron = 3685698, glass = 3556939, brass = 15250251;
  const wing = (s, draw) => at(s * 7, 0, -s * half, draw);
  const ends = (fn) => {
    for (const s of signs) at(0, 0, s * half, fn);
  };
  function windowBay(x, y, z) {
    panel(trim, x, y - 0.12, z, 1.1, 1.68);
    panel(glass, x, y, z + 0.035, 0.89, 1.42);
    panel(stone, x, y + 0.83, z + 0.061, 0.89, 0.1);
    panel(stone, x, y, z + 0.06, 0.075, 1.41);
    box(trim, x, y - 0.17, z, 1.26, 0.17, 0.3);
  }
  function roof(h, width, d, color, rise = 1.73) {
    box(wood, 0, h - 0.18, 0, width + 0.43, 0.23, d + 0.51);
    box(trim, 0, h - 0.4, 0, width + 0.31, 0.18, d + 0.25);
    gable(color, h + 0.05, width + 0.74, d + 0.81, rise, 0.93);
    box(color, 0, h + rise - 0.02, 0, width - 1, 0.16, 0.21);
  }
  function chimney(x, z, y) {
    const top = y + 3;
    box(brick, x, 0, z, 1.35, top, 1.35);
    box(stone, x, top - 0.52, z, 1.48, 0.28, 1.48);
    box(brick, x, top - 0.15, z, 1.62, 0.28, 1.62);
    box(iron, x, top + 0.14, z, 0.95, 0.04, 0.95);
  }
  function hall(style) {
    const civic = style === "customs", market = style === "market", hoist = style === "freight";
    const h = market ? 5.85 : civic ? 7.47 : 6.85, d = 5.86, f = d / 2;
    const wall = market || civic ? lime : brick;
    const n = w > 7.35 ? 3 : 2, bay = (w - 0.5) / n;
    const radius = (bay - 0.5) / 2, spring = 3.68 - 1.18 * radius;
    box(stone, 0, 0, 0, w + 0.26, 0.49, d + 0.26);
    box(wall, 0, 0.47, -0.57, w, 3.14, d - 1.14);
    box(wall, 0, 3.61, 0, w, h - 3.61, d);
    for (let j = 0; j <= n; j++) {
      const x = (j - n * 0.5) * bay;
      box(wall, x, 0.48, f - 0.5, 0.5, 3.15, 1);
      if (j === 0 || j === n) box(wall, x, 0.48, f - 1.07, 0.5, 3.15, 0.145);
      box(trim, x, 0.38, f - 0.5, 0.65, 0.36, 1.17);
      box(trim, x, spring - 0.18, f - 0.5, 0.64, 0.24, 1.15);
      if (j === n) break;
      const mid = x + bay / 2;
      at(mid, 0, 0, () => {
        at(0, f - 0.5, 0, () => arch(0, spring, radius, 1, wall, trim));
        panel(wood, 0, 0.49, f - 1.11, bay - 0.57, 2.38);
        if (market) {
          for (let i = 0; i < 5; i++) {
            const l = bay * (i * 0.2 - 0.5), r = l + 0.2 * bay;
            quad(i % 2 ? trim : tile, p(l, 1.89, f + 0.97), p(r, 1.89, f + 0.97), p(r, 2.48, f + 0.01), p(l, 2.48, f + 0.01));
          }
          box(oak, 0, 0.42, f + 0.53, bay - 0.22, 0.6, 0.72);
          for (let j2 = -1; j2 <= 1; j2++) round(j2 === 0 ? 8361800 : 13997891, j2 * 0.49, 1, f + 0.53, 0.31, 0.32, 0.18, 5);
        }
        if (!hoist || j !== Math.floor(n / 2)) windowBay(0, 4.1, f + 0.03);
        at(0, 0, Math.PI, () => windowBay(0, 4.1, f + 0.03));
      });
    }
    box(trim, 0, 3.53, 0, w + 0.28, 0.32, d + 0.32);
    ends(() => {
      for (const x of [-1.49, 1.49]) {
        windowBay(x, 1.11, w / 2 + 0.025);
        windowBay(x, 4.09, w / 2 + 0.025);
      }
      for (const x of signs) box(stone, x * (f - 0.32), 0.44, w / 2, 0.42, h - 0.79, 0.29);
    });
    roof(h, w, d, civic || style === "guild" ? slate : tile);
    if (civic) {
      at(0, f - 0.06, 0, () => {
        tri(trim, p(-2.49, h, 0.32), p(2.49, h, 0.32), p(0, h + 1.68, 0.32));
        tri(stone, p(-1.91, h + 0.16, 0.36), p(1.91, h + 0.16, 0.36), p(0, h + 1.42, 0.36));
        at(0, -0.33, half, () => gable(slate, h, 1.22, 4.98, 1.68));
        panel(brass, 0, h + 0.34, 0.41, 0.67, 0.49);
      });
    } else if (hoist) {
      at(n % 2 ? 0 : bay * 0.5, f, 0, () => {
        panel(wood, 0, 3.89, 0.04, 1.63, 2.23);
        panel(oak, 0, 3.89, 0.07, 0.1, 2.23);
        box(wood, 0, 6.12, 0.73, 0.26, 0.27, 1.97);
        box(iron, 0, 3.56, 0.88, 0.061, 2.56, 0.061);
        crate(0, 2.44, 0.88, 1.12);
      });
    } else if (!market) chimney(-w * 0.28, -1.26, h - 0.39);
  }
  function crate(x, y, z, r) {
    box(11763789, x, y, z, r, r, r);
    for (const s of signs) box(wood, x + s * 0.37 * r, y, z, 0.11, r + 0.05, r + 0.05);
  }
  function shed(mode) {
    const stable2 = mode === "stable", forge2 = mode === "forge", d = 5.03, h = 3.54;
    box(stone, 0, 0, 0, w + 0.21, 0.24, d + 0.12);
    box(forge2 ? brick : wood, 0, 0.21, -2.22, w, h, 0.63);
    for (const s of signs) {
      const z = s * 2.22;
      box(wood, 0, h - 0.41, z, w, 0.31, 0.34);
      for (const x of [-w * 0.46, 0, w * 0.46]) {
        box(wood, x, 0.22, z, 0.29, h - 0.43, 0.3);
        box(stone, x, 0, z, 0.47, 0.72, 0.46);
      }
    }
    ends(() => {
      for (const s of signs) {
        const x = s * 2.36, z = w * 0.46;
        quad(oak, p(x, h, z), p(x, h - 0.35, z), p(0, h + 1.12, z), p(0, h + 1.43, z));
      }
      box(wood, 0, h - 0.3, w * 0.46, 4.68, 0.26, 0.31);
      box(wood, 0, h - 0.2, w * 0.46, 0.21, 1.67, 0.25);
    });
    gable(forge2 ? slate : tile, h, w + 0.77, d + 0.63, 1.72, 0.46);
    if (forge2) {
      chimney(-w * 0.27, -0.68, 4.93);
      box(brick, -w * 0.27, 0.22, 0.22, 2.62, 2.68, 1.46);
      panel(iron, -w * 0.27, 0.89, 0.97, 1.62, 1.36);
      panel(15169578, -w * 0.27, 0.92, 1, 1.36, 0.31);
      round(wood, w * 0.22, 0.18, 1.67, 0.59, 0.82);
      box(iron, w * 0.22, 1, 1.67, 1.44, 0.4, 0.76);
    } else if (stable2) {
      box(wood, 0, 0.25, 0, 0.22, 1.43, 4.62);
      for (let j = 0; j < 3; j++) box(oak, 0, 0.54 + j * 0.43, 2.23, w - 0.33, 0.21, 0.13);
      for (const x of signs) for (let i = 0; i < 2; i++) {
        const z = -1.05 + i * 1.53;
        box(13804375, x * 0.24 * w, 0.22, z, 1.77, 0.78, 1.3);
        box(wood, x * 0.24 * w, 0.22, z, 0.13, 0.81, 1.32);
      }
      if (type !== "city-stable") {
        box(stone, 0, 0, 3.2, 3.67, 0.72, 1.12);
        box(5730933, 0, 0.72, 3.2, 3.18, 0.03, 0.69);
      }
    } else {
      for (const s of signs) {
        for (let j = 0; j < 2; j++) crate(s * w * 0.24, 0.24 + j * 1.18, -0.58, 1.18);
        crate(s * w * 0.24, 0.24, 0.74, 1.18);
      }
      for (let j = -1; j <= 1; j++) {
        round(oak, j * 1.16, 0, 3.07, 0.5, 1.17);
        for (const y of [0.17, 0.91]) round(iron, j * 1.16, y, 3.07, 0.53, 0.12);
      }
    }
  }
  function coachGate() {
    const r = 2.74, h = 7.15;
    for (const s of signs) {
      const x = s * 3.66;
      box(lime, x, 0, 0, 1.84, h, 2.47);
      box(stone, x, 0, 0, 2.08, 0.97, 2.69);
      box(trim, x, 3.42, 0, 2.02, 0.3, 2.58);
      for (const f of signs) at(x, f * 1.24, f > 0 ? 0 : Math.PI, () => {
        box(trim, 0, 1, 0, 0.61, 2.42, 0.29);
        panel(stone, 0, 4.38, 0.02, 1.23, 1.94);
        panel(slate, 0, 4.52, 0.05, 0.91, 1.64);
        panel(brass, 0, 5.01, 0.09, 0.5, 0.57);
      });
    }
    arch(0, 3.63, r, 2.47, lime, trim);
    box(trim, 0, 6.83, 0, 9.36, 0.51, 2.95);
    gable(slate, 7.34, 9.57, 3.44, 1.2, 1.19);
    round(trim, 0, 7.72, 0, 1.2, 0.77, 1.2);
    for (let j = 0; j < 8; j++) {
      const a = j * Math.PI / 4;
      round(wood, Math.sin(a) * 0.92, 8.46, Math.cos(a) * 0.92, 0.12, 1.31, 0.12, 4);
    }
    round(slate, 0, 9.74, 0, 1.36, 0.21, 1.29);
    round(5013882, 0, 9.95, 0, 1.26, 0.62, 0.93);
    round(6787462, 0, 10.57, 0, 0.93, 0.54, 0.24);
    round(brass, 0, 11.11, 0, 0.21, 0.89, 0.04);
  }
  const pair = (a, b) => {
    wing(side, a);
    wing(-side, b);
  };
  const freight = () => hall("freight"), goods = () => shed("goods");
  const stable = () => shed("stable"), forge = () => shed("forge");
  switch (type) {
    case "city-industry":
      pair(() => hall("guild"), goods);
      break;
    case "city-port":
      pair(() => hall("customs"), goods);
      break;
    case "city-city":
      pair(() => hall("market"), () => hall("customs"));
      break;
    case "city-stable":
      pair(stable, stable);
      coachGate();
      break;
    case "industry-stable":
      pair(forge, stable);
      break;
    case "industry-port":
      pair(freight, goods);
      break;
    case "industry-industry":
      pair(forge, freight);
      break;
    case "port-stable":
      pair(freight, stable);
      break;
    case "port-port":
      pair(freight, freight);
      break;
    case "stable-stable":
      pair(stable, stable);
      break;
  }
};
