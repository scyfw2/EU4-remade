"use strict";
window.WatchPlayer = function(T, { scene, field, open, dispose }) {
  const $ = (s) => document.querySelector(s), all = (s) => [...document.querySelectorAll(s)];
  const steps = all("[data-fight]"), play = $("#toggle"), scrub = $("#scrub");
  const scripts = {
    cavalry: {
      text: "军官与旗手留在阵心。前排架起刺刀，后排开火，两翼接应。",
      chapters: [[0, "展开方阵", 1.5], [3.06, "正面齐射", 4.83], [5.45, "两翼交锋", 6.27], [8.15, "骑兵脱离", 9.74]],
      captions: ["城前列阵，军旗入阵心", "前排架枪，后排齐射", "骑兵绕向两翼，侧列开火", "骑兵退去，守军仍在阵地"]
    },
    infantry: {
      text: "守军排成两列，承受首轮射击后举枪还击。伤员留在原地。",
      chapters: [[0, "两军列阵", 2.4], [3.36, "敌军先射", 4.56], [5.52, "守军还击", 6.56], [8.18, "补射撤离", 9.14]],
      captions: ["两军展开横队", "敌军先射，守军受击", "前排跪射，后排跟进", "敌军补射后撤"]
    },
    bombard: {
      text: "守军就地隐蔽。观察炮弹落在街口时，近处和远处士兵的反应。",
      chapters: [[0, "敌炮瞄准", 1.62], [2.1, "第一轮炮击", 3.67], [4.23, "街口隐蔽", 4.78], [6.83, "再次中弹", 8.35]],
      captions: ["敌军炮组瞄准街口", "炮弹落入守军阵地", "第二处落点，守军伏身", "敌炮再次射击"]
    },
    counter: {
      text: "同一轮炮击后，守军军官下令，两门城防炮先后向敌方炮位还击。",
      chapters: [[0, "敌军开炮", 2.54], [3.35, "守军受击", 4.63], [5.48, "城防炮还击", 6.78], [7.62, "命中炮位", 8.64]],
      captions: ["敌军炮组开火", "街口中弹，炮手隐蔽", "军官发令，城防炮还击", "敌方炮位受击，停止射击"]
    }
  };
  const pressed = (b, v) => b.setAttribute("aria-pressed", String(v));
  const title = $("#battleTitle"), readout = $("#elapsed"), chapters = $("#chapters");
  let mode = null, unit = null, t = 0, run = true, loop = true, speed = 1, at = -1, rendered = -1, chosen = "cavalry";
  const fromHash = () => {
    var _a;
    return (_a = steps.find((b) => "#" + b.dataset.fight === location.hash)) == null ? void 0 : _a.dataset.fight;
  };
  function playing(v) {
    run = v;
    play.textContent = run ? "暂停" : t >= 12 ? "重播" : "播放";
  }
  function toggle() {
    if (t >= 12) t = 0;
    playing(!run);
  }
  function seek(n, resume = false) {
    t = Math.min(12, Math.max(0, n));
    playing(resume);
    update(0);
  }
  function release() {
    if (unit) {
      dispose(unit.root);
      unit = null;
    }
    rendered = -1;
  }
  let area, site;
  function localize(text) {
    return mode === "upgrade" ? text : text.replace("城前", area.edge).replace("街口", area.way);
  }
  function set(name, options) {
    release();
    mode = name;
    at = -1;
    t = 0;
    document.body.classList.toggle("battle", !!mode);
    const upgrade = name === "upgrade";
    document.body.classList.toggle("upgrading", upgrade);
    pressed($("#fighting"), !!name && !upgrade);
    pressed($("#building"), upgrade);
    pressed($("#drills"), !name);
    scrub.setAttribute("aria-label", upgrade ? "施工时间" : "交战时间");
    chapters.setAttribute("aria-label", upgrade ? "跳到施工阶段" : "跳到交战阶段");
    if (!name) {
      field.firingLane(null);
      return;
    }
    area = options.area;
    site = options.site;
    if (upgrade) {
      unit = options.make();
      field.paint(unit.region || "fr");
      field.blend(unit.root);
      field.firingLane(null, unit.kind === "port");
    } else {
      chosen = name;
      field.firingLane(options.direction);
      unit = WatchEngagement(T, { kind: mode, ...options });
    }
    scene.add(unit.root);
    const script = unit.script || scripts[name];
    $("#defender").textContent = name === "counter" ? "步兵与炮兵" : "步兵";
    $("#attacker").textContent = name === "cavalry" ? "骑兵" : name === "infantry" ? "步兵" : "炮兵";
    $("#battleNote").textContent = localize(script.text);
    steps.forEach((b) => pressed(b, b.dataset.fight === name));
    chapters.replaceChildren();
    for (const [, label, sample] of script.chapters) {
      const b = document.createElement("button");
      b.textContent = localize(label);
      b.title = "暂停在 " + sample.toFixed(2) + " 秒";
      b.onclick = () => seek(sample);
      chapters.appendChild(b);
    }
    playing(true);
    update(0);
  }
  function update(dt) {
    if (!unit) return;
    if (run) {
      t += speed * dt;
      if (t >= 12) {
        if (loop) t %= 12;
        else {
          t = 12;
          playing(false);
        }
      }
    }
    if (t === rendered) return;
    rendered = t;
    unit.update(t);
    const script = unit.script || scripts[mode];
    let i = 0;
    for (let k = 1; k < script.chapters.length; k++) if (t >= script.chapters[k][0]) i = k;
    if (i !== at) {
      at = i;
      title.textContent = localize(script.captions[i]);
      Array.from(chapters.children).forEach((b, k) => b.setAttribute("aria-current", String(i === k)));
    }
    scrub.value = t;
    readout.textContent = t.toFixed(1) + "s";
  }
  function framing() {
    const ease = (x) => (x = Math.min(1, Math.max(x, 0)), x * x * (3 - 2 * x));
    const guns = mode === "bombard" || mode === "counter";
    const k = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : ease((t - 0.3) / 3.56) * (1 - ease((t - 8.33) / 3.36));
    if (site) {
      const impact = guns && mode === "bombard" ? ease((t - 2.15) / 1.73) * (1 - ease((t - 8.6) / 2.7)) : 0;
      if (guns) return { center: 24 + 15 * k - 14 * impact, span: 111 - 27 * k - 10 * impact, high: 84 - 24 * k - 6 * impact };
      return { center: 21 + 14 * k, span: 104 - (mode === "cavalry" ? 37 : 35) * k, high: 79 - 29 * k };
    }
    if (guns) {
      const impact = mode === "bombard" ? ease((t - 2.15) / 1.73) * (1 - ease((t - 8.6) / 2.7)) : 0;
      return { center: 28 + 16 * k - 7 * impact, span: 108 - 39 * k - 4 * impact, high: 78 - 29 * k - 3 * impact };
    }
    const close = mode === "cavalry";
    return { center: 25 + (close ? 13 : 18) * k, span: 102 - (close ? 47 : 57) * k, high: 78 - (close ? 40 : 46) * k };
  }
  $("#drills").onclick = () => mode && open(null);
  $("#fighting").onclick = () => {
    if (!mode || mode === "upgrade") open(chosen);
  };
  for (const b of steps) b.onclick = () => b.dataset.fight === mode ? seek(0, true) : open(b.dataset.fight);
  play.onclick = toggle;
  $("#resetTime").onclick = () => seek(0, true);
  $("#loop").onclick = () => {
    loop = !loop;
    pressed($("#loop"), loop);
  };
  $("#tempo").onclick = () => {
    speed = { 1: 0.5, 0.5: 0.25, 0.25: 1.5, 1.5: 1 }[speed];
    $("#tempo").textContent = speed + "×";
  };
  scrub.oninput = () => seek(+scrub.value);
  scrub.onpointerdown = () => playing(false);
  window.addEventListener("keydown", (e) => {
    if (!mode || e.target.matches("select") || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.code === "Space") {
      e.preventDefault();
      if (!e.repeat) toggle();
    }
    if (/^[1-4]$/.test(e.key)) (mode === "upgrade" ? chapters.children : steps)[Number(e.key) - 1].click();
    if (e.key === "," || e.key === ".") seek(t + (e.key === "." ? 0.05 : -0.05));
  });
  return { set, update, framing, seek, get work() {
    return mode === "upgrade" ? unit : null;
  }, get time() {
    return t;
  }, initial: fromHash() || "cavalry", get mode() {
    return mode;
  }, get playing() {
    return run;
  } };
};
