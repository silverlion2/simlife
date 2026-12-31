"use strict";
// A camp preview owns only its temporary pose and camera. No simulation,
// game clock, inventory or local save is touched until the player commits.
const FrostCampingUI = (() => {
  const C = FrostCamping,
    O = FrostOutlands,
    R = FrostReach;
  const { PI, sin, cos, abs, min, max } = Math;
  const align = ["南", "东南", "东", "东北", "北", "西北", "西", "西南"];
  const vision = (view, t) => view.chase?.yaw ?? 0.1;
  const dir = (a) => align[C.turn(a)];
  const seasons = ["麦浪原", "灰烬炉谷", "寒杉雪岭"];
  const on = (b) => `aria-pressed="${!!b}"`;
  const row = (cmd, name, labels, key) =>
    `<div class="rw-row" role="group" aria-label="${name}">${labels.map((label, i) => `<button data-act="${cmd}:${i}" ${on(key === i)}>${label}</button>`).join("")}</div>`;
  // Frame the complete, breathing animal or just the selected piece. Heights,
  // fore/aft offsets and the visible span are in metres in the hart's frame.
  const whole = { y: 1.52, z: 0.12, span: 4.24, spin: -0.96 };
  const parts = [
    {
      beast: "苔原狼王", y: 2.4, z: 0.94, span: 2.06, spin: -0.24,
      mark: "M4 16 2 5l6 6 4-9 4 9 6-6-2 11-8 5z M4 16l5-2 3 3 3-3 5 2 M12 7v6",
    },
    {
      beast: "铸心蛛母", y: 0.87, z: -0.35, span: 1.29, spin: -1.59,
      mark: "M5 4h14l3 13-6 3-4-2-4 2-6-3z M5 8h14 M10 8 8 20m6-12 2 12 M4 13l5 2 3-2 3 2 5-2",
    },
    {
      beast: "月冕夜枭", y: 1, z: -0.92, span: 1.63, spin: -2.34,
      mark: "M6 18C4 10 12 2 22 2l-2 7-5 2h4l-3 4-5 1 3 1-8 1z M2 22 17 7m-6 5 1-4",
    },
  ];
  const ranks = ["卸下", ...FrostStorm.levels.slice(1)];
  const mark = (path) =>
    `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
  const lock = mark("M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3");
  const lens = mark("M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M15 15l6 6 M7 10h6 M10 7v6");
  const earned = (s) => s.storm?.ranks ?? [0, 0, 0];
  const allowed = (s, pieces) => pieces.every((n, i) => n <= earned(s)[i]);

  // The set row never grants a rank. Keep all previews (including locked
  // ones) separate from the camp draft, which in turn is separate from save.
  function fittings(g, b, { title, btn }) {
    const fit = b.fit, owned = earned(g.s);
    const choice = (id, name, limit, value) => {
      const options = ranks.map((label, n) => {
        const action = "rwTier:" + (id * 4 + n);
        const locked = n > limit;
        const source = id ? seasons[id - 1] + " · " + parts[id - 1].beast + " · " : "";
        const hint = name + " · " + label + (locked ? "，仅供试戴" : "");
        const tip = locked && id ? source + "风暴试炼 · " + label : hint;
        return `<button data-act="${action}" title="${tip}" aria-label="${hint}" ${on(value === n)} class="${locked ? "rw-locked " : ""}${fit.focus === action ? "mh-default" : ""}">${locked ? lock : ""}${label}</button>`;
      });
      return `<div class="rw-row" role="group" aria-label="${name}">${options.join("")}</div>`;
    };
    const group = fit.pieces.every((v) => v === fit.pieces[0]) ? fit.pieces[0] : -1;
    const worn = parts.map((p, i) => {
      const name = FrostStorm.names[i];
      const near = i === fit.detail;
      const tip = near ? "查看全身" : "近看" + name;
      const action = "rwDetail:" + i;
      return `<div class="rw-piece" data-piece="${i}">
        <div class="rw-tack-top">
          <button data-act="${action}" title="${tip}" aria-label="${tip}" ${on(near)} class="rw-lens${fit.focus === action ? " mh-default" : ""}">${mark(p.mark)}${name}${lens}</button>
          <small>${p.beast} · ${owned[i] ? "已获" + ranks[owned[i]] : "未解锁"}</small>
        </div>
        ${choice(i + 1, name, owned[i], fit.pieces[i])}
      </div>`;
    });
    const missing = parts.map((_, i) => i).filter((i) => fit.pieces[i] > owned[i]);
    const locked = missing.length > 0;
    const focused = missing.length === 1 ? missing[0] : fit.detail;
    const total = owned.reduce((a, n) => a + n, 0);
    let hint = "采用后回到行营，确认扎营时保存骑具。";
    if (locked) {
      hint = missing.includes(focused)
        ? seasons[focused] + " · 风暴试炼 · " + ranks[fit.pieces[focused]] + "首胜解锁"
        : "风暴试炼 · 击败对应阶位的守护兽解锁";
    } else if (!total) hint = "风暴试炼 · 未解锁的骑具也可试戴";
    else if (b.hover >= 0) hint = C.coats[b.hover] + "仅供试看，扎营时为" + C.coats[b.coat] + "换装。";
    const apply = locked ? "仅供试戴" : "采用搭配";
    title(
      C.coats[b.hover < 0 ? b.coat : b.hover] + " · 骑具试装",
      `<section class="rw-pitch rw-tack" aria-label="骑具试装">
        <div class="rw-tack-top"><h2>整套试戴</h2><small>已获　${total} / 9</small></div>
        ${choice(0, "整套试戴", min(...owned), group)}
        ${worn.join("")}
        <small class="rw-unlock" role="status">${hint}</small>
        <div class="rw-choose">
          ${btn("rwTackBest", total ? "已获最高" : "还原骑具", fit.focus === "rwTackBest" ? "mh-default" : "")}
          ${btn("rwTackBack", "返回")}
          ${btn("rwTackUse", apply, locked ? "" : "primary", locked)}
        </div>
      </section>
      <div class="rw-drag" aria-hidden="true"></div>
      <div class="rw-orbit rw-spin">${btn("rwLook:-1", "A　左看")}${fit.detail < 0 ? "<span>拖动旋转</span>" : btn("rwTackWhole", "看全身")}${btn("rwLook:1", "右看　D")}</div>`,
      false, false
    );
    const stage = document.querySelector(".rw-drag");
    let origin;
    stage.onpointerdown = (e) => {
      if (e.button || !e.isPrimary) return;
      origin = { x: e.clientX, spin: fit.spin, width: stage.getBoundingClientRect().width };
      stage.setPointerCapture(e.pointerId);
    };
    stage.onpointermove = (e) => {
      if (origin && stage.hasPointerCapture(e.pointerId)) {
        fit.spin = origin.spin - (e.clientX - origin.x) * 2 * PI / origin.width;
        b.dirty = true;
      }
    };
    stage.onlostpointercapture = () => { origin = null; };
    b.dirty = true;
  }
  function open(g, u, view) {
    if (!C.safe(g)) return false;
    const options = C.plots(g);
    const nearest = options.length ? null : C.plots(g, true)[0];
    const camera = new Art.T.PerspectiveCamera(45, 1, 0.12, 143);
    const state = (u.bed = {
      options,
      plot: 0,
      coat: g.s.range.coat,
      tack: g.s.storm?.tack.slice() ?? [0, 0, 0],
      fit: null,
      yaw: vision(view),
      time: 0,
      nearest,
      dirty: true,
      camera,
      aspect: null,
      view,
      hover: -1,
      clear: false,
    });
    if (options.length) {
      g.range.pitch = C.proposal(g, options[0]);
      state.yaw = g.range.pitch.angle + 0.151;
    }
    return true;
  }
  function dispose(g, u) {
    if (g?.range) g.range.pitch = null;
    const v = u.bed?.view;
    if (v?.rangeDisplay) v.rangeDisplay.visible = false;
    if (v?.gl?.shadowMap) v.gl.shadowMap.needsUpdate = true;
    u.bed = null;
  }
  function panel(g, u, { title, btn }) {
    const b = u.bed,
      t = g.range.pitch,
      s = g.s.range;
    const old = s.tent;
    if (b.fit) return fittings(g, b, { title, btn });
    if (!t) {
      const p = b.nearest;
      title(
        "择地扎营",
        `<section class="rw-story">
       <div class="rw-vista rw-wood"><h2>林间寻一处平地</h2></div>
       <p>帐篷要避开道路、树干、河岸和兽群。${p ? "最近的空地约在 " + Math.ceil(R.gap(g.h, p)) + " 米外。抵达后再选「扎营」。" : "到开阔的草地上再试试。"}</p>
       <div class="rw-choose">${p ? btn("rwClearing", "去附近空地", "primary mh-default") : ""}${old ? btn("rwReturnTent", "回到行营") : ""}${btn("close", "继续探索")}</div></section>`
      );
      return;
    }
    const revisit = old && R.gap(t, old) < 0.01;
    const colours = C.dyes.map((n, i) => `<i style="--pigment:${C.tones[i]}"></i>${n}`);
    const look = b.hover < 0 ? b.coat : b.hover;
    const description = C.unlocked(s, look)
      ? look === 0
        ? "霜港的赤麋，披上旅人的鞍毯。"
        : "已获" + seasons[look - 1] + "骑装，扎营后换装。"
      : "试看外观 · 击败" + seasons[look - 1] + "守护兽解锁。";
    const stance = dir(t.angle);
    title(
      "旷野行营",
      `<section class="rw-pitch" aria-label="设计行营">
       <div class="rw-plot"><small>${R.regions[R.biome(t.x, t.z)]}　·　${revisit ? "现在的营地" : "可扎营地面"}</small>
        <div>${btn("rwPlot:-1", "‹", "", b.options.length < 2)}<b>地块　${b.plot + 1} / ${b.options.length}</b>${btn("rwPlot:1", "›", "", b.options.length < 2)}</div></div>
       <h2>帐型</h2>${row("rwStyle", "帐型", C.styles, t.style)}
       <h2>帐布与饰边</h2>${row("rwDye", "帐布配色", colours, t.dye)}
       <h2>入口朝向　<span>${stance}</span></h2>
       <div class="rw-row">${btn("rwTurn:-1", "向左转　←")}${btn("rwTurn:1", "向右转　→")}</div>
       <div class="rw-tack-top rw-mount">
         <h2>坐骑　<span>${C.coats[b.coat]}</span></h2>
         <button data-act="rwTack" class="rw-outfit" title="试戴骑具，查看风暴试炼奖励">${mark(parts[0].mark)}骑具试装${b.tack.some(Boolean) ? "　" + b.tack.map((n) => ["–", "Ⅰ", "Ⅱ", "Ⅲ"][n]).join(" ") : ""}　›</button>
       </div>
       <div class="rw-row">${C.coats.map((n, i) => `<button data-act="rwCoat:${i}" ${on(look === i)} aria-label="${n}${C.unlocked(s, i) ? "" : " · 试看"}">${n}${C.unlocked(s, i) ? "" : " ◇"}</button>`).join("")}</div>
       <small>${description}</small>
       <div class="rw-choose">${btn("rwConfirm", revisit ? "保存营帐" : old ? "搬到这里" : "在此扎营", "primary mh-default")}
       ${old ? btn("rwPack", b.clear ? "确认收帐" : "收帐") : ""}${btn("close", "取消")}</div>
     </section>
     <div class="rw-orbit">${btn("rwLook:-1", "A　左看")}<span>${C.name(t)}</span>${btn("rwLook:1", "右看　D")}</div>`
    );
    b.dirty = true;
  }
  // A temporary, offset perspective camera shows the actual chosen patch,
  // including nearby vegetation, current daylight, cutaways and fabric.
  function draw(g, u, dt) {
    const t = g.range?.pitch,
      b = u.bed;
    if (!t || !b) return;
    const v = b.view,
      cam = b.camera,
      w = v.w,
      h = v.h;
    if (!v.rangeTent || !v.rangeDisplay || !v.rangeGround) return;
    b.time += dt;
    if (!b.dirty && b.time < (v.software ? 0.17 : 0.044) && b.aspect === w / h) return;
    const tick = b.time, fit = b.fit;
    if (b.dirty && v.gl.shadowMap) v.gl.shadowMap.needsUpdate = true;
    b.time = 0;
    b.dirty = false;
    b.aspect = w / h;
    const bar = document.getElementById("window").offsetWidth;
    const width = max(480, w - bar - 48);
    const yr = b.yaw;
    const angle = fit ? yr - fit.spin : t.angle - 0.616;
    const stag = fit ? { x: t.x, z: t.z } : {
      x: t.x + sin(t.angle) * 0.931 + cos(t.angle) * 2.22,
      z: t.z + cos(t.angle) * 0.931 - sin(t.angle) * 2.22,
    };
    cam.aspect = w / h;
    if (fit) {
      // Turn the hart against a stable backdrop. The focus point follows
      // the brow or hindquarters instead of orbiting out of the portrait.
      const part = parts[fit.detail] || whole;
      const x = t.x + sin(angle) * part.z, z = t.z + cos(angle) * part.z;
      cam.fov = 30;
      const radius = (part.span * max(1, h / width) * 0.5) / Math.tan(PI / 12);
      cam.position.set(x + sin(yr) * radius, part.y + radius * 0.142, z + cos(yr) * radius);
      cam.lookAt(x, part.y, z);
    } else {
      cam.fov = 45;
      const radius = max(8, (10 * h) / width);
      cam.position.set(t.x + sin(yr) * radius, 1.12 + radius * 0.46, t.z + cos(yr) * radius);
      cam.lookAt(t.x, 1.045, t.z);
    }
    // Centre above the rotation strip (5% from the foot of the window).
    const inset = fit ? max(h * 0.044, h * 0.025 + 22) : 0;
    cam.setViewOffset(w, h, (bar + 26) / 2, inset, w, h);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    const preview = Object.create(v);
    preview.camera = cam;
    const local = (preview.game = Object.create(g));
    local.h = fit ? { ...g.h, ...stag } : { ...g.h, x: t.x + sin(t.angle) * 3.69, z: t.z + cos(t.angle) * 3.69 };
    // Stage a second, stationary rig beside the tent. Trying locked colours
    // cannot leak into a live ride or award the player the corresponding coat.
    const ride = { preview: true, on: true, mix: 1, speed: 0, distance: 0, turn: 0, angle };
    const range = { coat: b.hover < 0 ? b.coat : b.hover };
    const storm = { tack: fit?.pieces ?? b.tack };
    const stand = {
      rangeGround: v.rangeGround,
      game: { h: stag, s: { range, storm }, range: { ride } },
    };
    // The close lens can sit directly inside a lamp arch, cart or landmark.
    // Keep the actual ground, canopy and sky. Restore every visible prop
    // when this render finishes, even on a lost WebGL context.
    const pause = [v.hero, v.ring, v.companion?.body, v.companion?.guard, v.rangeHart, v.breath];
    if (fit) pause.push(v.rangeTent, v.rangeRoads, v.rangeMule, v.rangeCart, v.rangeFauna, v.rangeSites);
    const hidden = pause.filter((p) => p?.isObject3D && p.visible);
    const lamp = fit ? v.light : null;
    const origin = lamp?.position.clone(), tint = lamp?.color.clone(), power = lamp?.intensity;
    try {
      for (const p of hidden) p.visible = false;
      if (!fit) Art.bivouac.step(preview, v.rangeTent, tick);
      Art.highlands.step(preview, v.rangeGround, tick);
      if (!fit && v.rangeRoads) Art.lanternRoad.step(preview, v.rangeRoads, tick);
      Art.hart.step(stand, v.rangeDisplay, tick);
      if (lamp) {
        // Borrow the rider's lantern as a soft fill just off the lens.
        // Snow-white hide needs less bounce. The hills pass lifts both.
        lamp.position.set(t.x + sin(yr + 0.38) * 2.36, 2.87, t.z + cos(yr + 0.38) * 2.36);
        lamp.color.set(0xffeccf);
        lamp.intensity = range.coat === 3 ? 1.65 : 3.6;
      }
      // Inspect dyes and fittings under cover. The sample is a fresh coat,
      // independent of what accumulated on the ridden hart in the field.
      if (fit) {
        const data = v.scene.userData;
        const { rain, powder } = data;
        try {
          data.rain = data.powder = null;
          Art.hills.render(preview, cam, () => v.gl.render(v.scene, cam));
        } finally {
          data.rain = rain;
          data.powder = powder;
        }
      } else Art.hills.render(preview, cam, () => v.gl.render(v.scene, cam));
    } finally {
      if (lamp) {
        lamp.position.copy(origin);
        lamp.color.copy(tint);
        lamp.intensity = power;
        lamp.updateMatrixWorld();
      }
      for (const p of hidden) p.visible = true;
      v.rangeDisplay.visible = false;
    }
  }
  function fittingAction(g, b, cmd, n, api) {
    const f = b.fit;
    if (cmd === "rwLook" && abs(n) === 1) {
      f.spin += n * PI / 8;
      b.dirty = true;
      return;
    }
    if (cmd === "rwTier" && Number.isInteger(n) && n >= 0 && n < 16) {
      if (n < 4) f.pieces.fill(n);
      else f.pieces[Math.floor(n / 4) - 1] = n % 4;
      f.focus = "rwTier:" + n;
    } else if (cmd === "rwTackBest") {
      f.pieces = earned(g.s).slice();
      f.focus = cmd;
    } else if ((cmd === "rwDetail" && parts[n]) || cmd === "rwTackWhole") {
      const old = f.detail;
      f.detail = cmd === "rwTackWhole" || old === n ? -1 : n;
      f.spin = (parts[f.detail] || whole).spin;
      f.focus = "rwDetail:" + (f.detail < 0 ? old : n);
    } else if (cmd === "rwTackBack" || cmd === "rwTackUse") {
      if (cmd === "rwTackUse") {
        if (!allowed(g.s, f.pieces)) return;
        b.tack = f.pieces.slice();
      }
      b.fit = null;
    } else return;
    api.refresh();
    if (cmd === "rwTackBack") document.querySelector('#content [data-act="rwTack"]')?.focus?.({ preventScroll: true });
  }
  function actions(g, u, cmd, n, api) {
    const b = u.bed,
      t = g.range?.pitch;
    if (!b || !C.safe(g)) return;
    if (b.fit) return fittingAction(g, b, cmd, n, api);
    if (cmd === "rwClearing" && b.nearest) {
      if (O.travel(g, b.nearest)) api.close();
      return;
    }
    if (cmd === "rwReturnTent" && O.warp(g, C.id)) return api.changeScene();
    if (!t) return;
    const list = b.options;
    const one = (n) => abs(n) === 1;
    if (cmd !== "rwPack") b.clear = false;
    if (cmd === "rwTack") {
      b.fit = { pieces: b.tack.slice(), spin: whole.spin, detail: -1, focus: "rwTier:" + (4 + b.tack[0]) };
    } else if (cmd === "rwPlot" && one(n)) {
      b.plot = (b.plot + n + list.length) % list.length;
      const p = list[b.plot];
      t.x = p.x;
      t.z = p.z;
    } else if (cmd === "rwLook" && one(n)) b.yaw += (PI / 5) * n;
    else if (cmd === "rwTurn" && one(n)) t.angle = C.bearing((C.turn(t.angle) + n + 8) % 8);
    else if (cmd === "rwDye" && C.dyes[n]) t.dye = n;
    else if (cmd === "rwStyle" && C.styles[n]) t.style = n;
    else if (cmd === "rwCoat" && C.coats[n]) {
      if (C.unlocked(g.s.range, n)) {
        b.coat = n;
        b.hover = -1;
      } else b.hover = n;
    } else if (cmd === "rwPack") {
      if (b.clear && C.take(g)) {
        api.close();
        api.say("已收好行囊。");
        return;
      }
      b.clear = true;
    } else if (cmd === "rwConfirm") {
      const prior = g.s.storm?.tack.slice();
      if (prior && !FrostStorm.equip(g.s, b.tack)) return api.say("请先选用已解锁的骑具。");
      if (!C.pitch(g, t, b.coat)) {
        // A stale placement cannot commit the companion draft on its own.
        if (prior) FrostStorm.equip(g.s, prior);
        return;
      }
      O.off(g, false);
      api.close();
      api.say("行营已设好 · M 可传送至此");
      return;
    } else return;
    api.refresh();
  }
  function key(g, u, e, act) {
    if (!g.range?.pitch || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return false;
    // Holding Enter on "use" must not also commit the newly focused camp.
    if (e.repeat && (e.code === "Enter" || e.code === "NumpadEnter")) {
      e.preventDefault();
      return true;
    }
    const f = u.bed?.fit;
    let cmd;
    if (f) {
      cmd = { Escape: "rwTackBack", KeyA: "rwLook:-1", KeyD: "rwLook:1" }[e.code];
      // Handle rank selection inside the active row. Enter/Space retain
      // native button activation, including the return and preview controls.
      const id = e.target?.dataset?.act;
      if (id?.startsWith("rwTier:")) {
        const n = Number(id.slice(7));
        const row = n - n % 4;
        if (e.code === "ArrowUp" || e.code === "ArrowDown") {
          e.preventDefault();
          const next = (n + (e.code === "ArrowUp" ? 12 : 4)) % 16;
          document.querySelector('[data-act="rwTier:' + next + '"]')?.focus();
          return true;
        }
        const step = { ArrowLeft: -1, ArrowRight: 1 }[e.code];
        if (step) cmd = "rwTier:" + (row + (n + step + 4) % 4);
        if (/^Digit[0-3]$/.test(e.code)) cmd = "rwTier:" + (row + Number(e.code.at(-1)));
      }
    } else cmd = {
      ArrowLeft: "rwTurn:-1",
      ArrowRight: "rwTurn:1",
      KeyA: "rwLook:-1",
      KeyD: "rwLook:1",
      ArrowUp: "rwPlot:-1",
      ArrowDown: "rwPlot:1",
      Digit1: "rwStyle:0",
      Digit2: "rwStyle:1",
      Digit3: "rwStyle:2",
    }[e.code];
    if (!cmd) return false;
    e.preventDefault();
    if (!e.repeat) act(cmd);
    return true;
  }
  return { open, dispose, panel, draw, actions, key };
})();
