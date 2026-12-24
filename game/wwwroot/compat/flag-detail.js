"use strict";
window.GloryFlagDetail = /* @__PURE__ */ (() => {
  const k = 0.061, release = 0.376, swap = 0.514, height = 9.4;
  const ease = (x) => (x = Math.max(0, Math.min(1, x)), x * x * (3 - 2 * x));
  function choreography(p, mast) {
    const step = (a, b) => ease((p - a) / (b - a));
    const pulse = (a, b, c, d) => step(a, b) - step(c, d);
    const enter = pulse(0.042, 0.148, 0.863, 0.969);
    const open = pulse(0, 0.061, 0.205, 0.257) + pulse(0.762, 0.81, 0.949, 1);
    const lower = step(0.441, 0.51), raise = step(0.518, 0.621);
    const part = lower - raise, haul = pulse(0.292, 0.356, 0.68, 0.73);
    const pull = pulse(0.304, 0.344, 0.344, release), push = pulse(0.344, 0.391, 0.394, 0.437);
    const crossing = pulse(0.413, 0.504, 0.613, 0.684);
    const approach = pulse(0.145, 0.216, 0.793, 0.856);
    const pivot = (mast == null ? void 0 : mast.lean) ? 1 - pulse(0.207, 0.291, 0.733, 0.807) : 0;
    const reach = pivot * pulse(0.14, 0.212, 0.794, 0.852);
    const x = -2.17 + 1.19 * approach - 1.64 * crossing - 0.23 * pull + 0.17 * push + 0.64 * reach;
    const y = -5.32 * (1 - enter);
    const shaft = -1.64 * crossing - 0.23 * pull - 0.19 * push;
    const lift = 0.62 * haul + 0.49 * push - (height + 0.66) * part;
    const lean = 0.057 * pull - 0.15 * push + 0.04 * pulse(0.608, 0.641, 0.658, 0.689) + pivot * ((mast == null ? void 0 : mast.lean) || 0);
    const roll = p <= release ? 0.39 * step(0.226, 0.316) : 1 - step(0.706, 0.799);
    const climb = pulse(0.042, 0.065, 0.134, 0.154) + pulse(0.856, 0.875, 0.954, 0.981);
    const walk = 0.76 * (pulse(0.147, 0.169, 0.202, 0.22) + pulse(0.408, 0.43, 0.485, 0.51) + pulse(0.606, 0.629, 0.666, 0.692) + pulse(0.79, 0.808, 0.84, 0.867)) + 0.57 * climb;
    const crouch = Math.max(0.92 * reach, 0.44 * (pulse(0.203, 0.279, 0.329, 0.371) + pulse(0.677, 0.726, 0.759, 0.814)) + 0.64 * part + 0.32 * climb);
    return {
      x,
      y,
      shaft,
      lift,
      lean,
      roll,
      open,
      walk,
      crouch,
      reach,
      old: p < swap,
      grip: pulse(0.18, 0.235, 0.394, 0.439) + pulse(0.505, 0.523, 0.772, 0.818),
      haul,
      part,
      enter
    };
  }
  function build(T, mast, frame) {
    const root = new T.Group();
    root.name = "roof-watch";
    root.add(frame);
    const socket = new T.Group();
    socket.position.set(mast.x, mast.y, mast.z);
    socket.rotation.y = mast.angle;
    root.add(socket);
    const hatch = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial(), 7);
    hatch.position.x = -2.19;
    hatch.receiveShadow = true;
    socket.add(hatch);
    const pose = new T.Object3D();
    let last = -1;
    function doors(open) {
      if (last === open) return;
      let n = 0;
      function panel(x, y, z, w, h, d, angle, tint) {
        pose.position.set(x, y, z);
        pose.scale.set(w, h, d);
        pose.rotation.x = angle;
        pose.updateMatrix();
        hatch.setMatrixAt(n, pose.matrix);
        if (last < 0) hatch.setColorAt(n, new T.Color(tint));
        n++;
      }
      panel(0, -0.13, 0, 1.71, 0.06, 1.4, 0, 1972501);
      for (const side of [-1, 1]) {
        let piece = function(x, y, w, h, tint) {
          panel(x, c * y + s * side * 0.27, side * 0.69 + s * y - c * side * 0.27, w, h, 0.54, a, tint);
        };
        const a = side * open * 1.56, c = Math.cos(a), s = Math.sin(a);
        piece(0, -0.028, 1.69, 0.077, 6373934);
        for (const x of [-0.53, 0.56]) piece(x, 0.018, 0.076, 0.02, 3157803);
      }
      last = open;
      hatch.instanceMatrix.needsUpdate = true;
    }
    doors(0);
    const dispose = () => hatch.dispose();
    hatch.geometry.addEventListener("dispose", dispose);
    return { root, socket, doors };
  }
  function retire(detail) {
    var _a;
    if (!detail) return;
    detail.doors(0);
    const m = (_a = detail.team) == null ? void 0 : _a.mesh;
    if (m) {
      m.removeFromParent();
      m.geometry.dispose();
      m.material.dispose();
      detail.team = null;
    }
  }
  function guard(T, faction) {
    var _a;
    const id = faction.id.split(".").at(-1);
    const variant = (_a = { gbr: 0, spa: 1, por: 1, pru: 3, usa: 4, fra: 5, rus: 6, aus: 7, hre: 7, tur: 8, egy: 8 }[id]) != null ? _a : 2;
    return GloryFoot.build(T, 1, variant, 1, false);
  }
  function move(T, detail, faction, q) {
    detail.doors(q.open);
    if (!detail.team) {
      const team2 = detail.team = guard(T, faction);
      const m = team2.mesh;
      m.scale.setScalar(k);
      m.name = "roof-flag-bearer";
      m.castShadow = false;
      m.material.onBeforeCompile = (shader) => {
        shader.vertexShader = "varying float deckY;\n" + shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\ndeckY=position.y;"
        );
        shader.fragmentShader = "varying float deckY;\n" + shader.fragmentShader.replace(
          "#include <color_fragment>",
          "#include <color_fragment>\nif(deckY<0.)discard;"
        );
      };
      detail.socket.add(m);
    }
    const { team } = detail, a = team.actors[0], grips = {};
    const axis = [-Math.sin(q.lean), Math.cos(q.lean), 0];
    const travel = Math.abs(q.x + 2.17) + q.enter * 3.7;
    a.phase = 2 * Math.PI * travel / (GloryFoot.stride * k);
    const shaftTop = height + q.lift;
    for (const s of [-1, 1]) {
      const adjust = q.part * Math.sin(2 * Math.PI * (q.part * 2 + s * 0.22)) * 0.22;
      const upright = 3.04 + 0.55 * s + 0.33 * q.haul - 1.24 * q.crouch + adjust;
      const y = upright + (0.83 + 0.17 * s - upright) * Math.min(1, q.reach * 1.55);
      const hold = q.grip * ease((shaftTop - y + 0.1) / 0.53);
      const x = q.shaft - Math.tan(q.lean) * (y - q.lift);
      grips[s] = { point: [x / k, y / k, 0], hold };
    }
    GloryFoot.pose(team, a, [q.x / k, q.y / k, 0], {
      walk: q.walk,
      crouch: q.crouch,
      ready: 0,
      aim: 0,
      fall: 0,
      load: 0,
      recoil: 0,
      staff: { axis, grips }
    });
    team.commit();
  }
  return { build, move, retire, choreography, height, release };
})();
