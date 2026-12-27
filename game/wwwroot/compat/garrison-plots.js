"use strict";
window.GloryGarrisonPlots = /* @__PURE__ */ (() => {
  const squares = {
    fr: [1.27, 4.1, -64, 0.49, 0.103, 0.113, 0.14, 0.116],
    gb: [15.6, -2.4, 0, 0.49, 0.065, 0.047, 0.104, 0.049],
    common: [-7.57, 11.61, -48, 0.49, 0.071, 0.088, 0.071, 0.082],
    pu: [0.31, 8.63, -59, 0.49, 0.078, 0.113, 0.134, 0.107],
    au: [0.02, 19.16, -40, 0.53, 0.14, 0.17, 0.14, 0.144],
    ru: [-3.04, 7.28, 87, 0.49, 0.109, 0.16, 0.163, 0.155],
    es: [-5.41, 9.51, -53, 0.81, 0.14, 0.139, 0.139, 0.127],
    it: [6.47, 5.54, 80, 1.02, 0.13, 0.16, 0.13, 0.15],
    tk: [1.55, 19.93, -68, 0.49, 0.11, 0.098, 0.108, 0.094],
    eg: [-1.33, 6.67, 0, 0.49, 0.08, 0.13, 0.08, 0.108],
    us: [2.04, 11.8, 13, 0.65, 0.128, 0.149, 0.132, 0.142],
    ca: [2.03, 10.27, 99, 0.55, 0.106, 0.081, 0.119, 0.079]
  };
  function parade(x, z, bearing, floor, horse, gun, foot, armor) {
    const c = Math.cos(bearing), s = Math.sin(bearing), u = c * x - s * z, v = s * x + c * z;
    return {
      bearing,
      scale: 1,
      floor,
      line: true,
      horse: [u, v, horse],
      gun: [u, v, gun],
      foot: [u, v, foot],
      armor: [u, v, armor]
    };
  }
  return function(item, kind, special) {
    var _a, _b, _c, _d;
    const yard = (_a = item.userData.site) == null ? void 0 : _a.court;
    if (yard) {
      if (kind === "city") return { foot: [0.42, -0.19, 0.171], armor: [0, 0.14, 0.16], ...yard };
      if (kind === "stable") return { ...yard, foot: [0, 1.87, 0.25], armor: [0, 2.2, 0.233] };
      return { ...yard, foot: [0, 1.3, 0.248], armor: [0, 1.82, 0.21] };
    }
    const code = typeof special === "string" && ((_b = special.match(/^capital_(\w+)\.png$/)) == null ? void 0 : _b[1]);
    const square = squares[code] || ((_d = (_c = window.GloryAsia) == null ? void 0 : _c.cities[code]) == null ? void 0 : _d.square);
    if (square) {
      const [x, z, angle, ...rest] = square;
      return parade(x, z, angle * Math.PI / 180, ...rest);
    }
  };
})();
