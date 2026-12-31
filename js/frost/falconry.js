"use strict";
// A scouting flight uses the same camera and world as the mounted player.
// No preview scene and no second copy of the campaign.
const FrostFalconry = (() => {
  const K = FrostKites,
    A = K.A,
    O = FrostOutlands,
    R = FrostReach,
    C = FrostReachChart,
    T = Art.T;
  const { PI, min, max, ceil, round, sin, cos, abs } = Math;
  const $ = (id) => document.getElementById(id);
  const point = new T.Vector3();
  const keys = new Set();
  const rot = (n) => Math.atan2(sin(n), cos(n));
  const clamp = (x, l, h) => max(l, min(x, h));
  const name = (i) => Art.kite.names[i];
  const color = (i) => "#" + Art.kite.colors[i].toString(16).padStart(6, "0");
  const current = (a) => A.spots[a.track] || null;
  const text = (id, t) => {
    const el = $(id);
    if (el.textContent !== t) el.textContent = t;
  };
  const okKeys = [
    "Space",
    "ShiftLeft",
    "ShiftRight",
    "KeyA",
    "KeyS",
    "KeyD",
    "KeyW",
    "ArrowLeft",
    "ArrowRight",
    "ArrowUp",
    "ArrowDown",
  ];
  function command(a) {
    const on = (...ks) => +ks.some((k) => keys.has(k));
    a.input.turn = on("KeyD", "ArrowRight") - on("KeyA", "ArrowLeft");
    a.input.drive = on("KeyW", "ArrowUp") - on("KeyS", "ArrowDown");
    a.input.lift = on("Space") - on("ShiftLeft", "ShiftRight");
  }
  function clear(g) {
    keys.clear();
    if (g.range?.scout) {
      const a = g.range.scout;
      a.drag = null;
      command(a);
    }
  }
  // Keep the land camera off the travel clock. Returning to the saddle
  // should not change the player's usual lens, even after a light reset.
  function launch(g, view, api) {
    if (!K.possible(g)) {
      if (g.range?.skiff) api.say("靠岸后按 Enter 下船，再按 F6 放隼。");
      else api.say("脱离战斗，等手里的动作收住，再放出信隼。");
      return;
    }
    if (api.screen) api.close();
    api.clearInput();
    if (!K.launch(g)) return;
    const a = g.range.scout;
    clear(g);
    a.chase = !!view.chase;
    if (!a.chase) FrostPursuit.start(view);
    a.cam = view.camera.clone();
    a.clean = false;
    const ui = $("airHud");
    ui.hidden = false;
    $("hud").classList.add("aloft");
    ui.classList.remove("air-clean");
    bind(view, g, ui);
    Art.soar.camera(view, a, 0, true);
    render(view);
    api.save();
  }
  function recall(g, view, api, go) {
    if (api.screen) api.close();
    const a = g.range?.scout;
    if (!a) return;
    clear(g);
    const q = K.recall(g, go);
    $("airHud").hidden = true;
    $("hud").classList.remove("aloft");
    if (view.rangeKites) view.rangeKites.visible = false;
    if (view.rangeScout) view.rangeScout.visible = false;
    if (!a.chase) FrostPursuit.stop(view);
    else view.camera.copy(a.cam);
    view.cameraStep(0);
    api.hud();
    api.save();
    if (!q) return;
    const line = {
      road: "前往 " + q.name,
      pin: "已标记 " + q.name,
      bank: "前往岸边，按 Enter 放舟前往 " + q.name,
      boat: "划向 " + q.name,
      miss: "这里没有安全的落脚点。",
      home: q.found ? "找回 " + q.found + " 只纸鸢" : "",
    }[q.mode];
    api.say(
      [line, q.revealed ? "发现 " + q.revealed + " 处地标" : ""].filter(Boolean).join("　·　") ||
        "信隼已归",
      3300
    );
  }
  function follow(g, i) {
    const a = g.range.scout;
    if (!a) return;
    a.orbit = a.tilt = 0;
    clear(g);
    if (i == null) i = K.closest(g, a)?.id ?? a.track;
    if (!K.follow(g, i)) A.hold(a);
  }
  function key(g, view, e, act, down) {
    const a = g.range?.scout;
    const k = e.code;
    // Modifiers can begin mid-turn. Never swallow a control's matching keyup.
    const release = !down && keys.has(k);
    if (!a || (!release && (view.frozen || e.ctrlKey || e.metaKey || e.altKey || e.isComposing))) return false;
    if (k === "F11" || k === "F12" || k === "F5") return false;
    e.preventDefault();
    if (okKeys.includes(k)) {
      if (down) keys.add(k);
      else keys.delete(k);
      command(a);
    } else if (down && !e.repeat) {
      if (k === "KeyM") act("rwAirMap");
      else if (k === "Escape" || k === "F6") act("rwRecall");
      else if (k === "NumpadEnter" || k === "Enter") act("rwSend");
      else if (k === "Tab") act("rwTrack");
      else if (k === "KeyX") act("rwHover");
      else if (k === "KeyH") act("rwHide");
      else if (k === "KeyR") {
        a.orbit = a.tilt = 0;
        a.zoom = 1;
      } else if (k === "F3") act("still");
    }
    return true;
  }
  function bind(view, g, el) {
    el.oncontextmenu = (e) => e.preventDefault();
    el.onpointerdown = (e) => {
      const a = g.range?.scout;
      if (!a || e.target.closest("button")) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      a.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: a.orbit, pitch: a.tilt };
    };
    el.onpointermove = (e) => {
      const a = g.range?.scout,
        d = a?.drag;
      if (d?.id !== e.pointerId) return;
      a.orbit = rot(d.yaw - (e.clientX - d.x) * 0.0052);
      a.tilt = clamp(d.pitch + (e.clientY - d.y) * 0.0037, -0.34, 0.96);
    };
    el.onlostpointercapture = () => {
      if (g.range?.scout) g.range.scout.drag = null;
    };
    el.onwheel = (e) => {
      const a = g.range?.scout;
      if (!a || !e.deltaY) return;
      e.preventDefault();
      a.zoom = clamp(a.zoom * Math.pow(0.91, Math.sign(e.deltaY)), 0.73, 1.3);
    };
  }
  function act(g, u, cmd, i, api) {
    const { view, screen, show, close, save, refresh } = api;
    if (view.frozen) return;
    if (cmd === "rwScout" && !screen) return launch(g, view, api);
    const a = g.range?.scout;
    if (!a) return;
    if (cmd === "rwRecall" || cmd === "rwSend") return recall(g, view, api, cmd === "rwSend");
    if (screen === "roam") {
      if (cmd === "rwKite" && A.spots[i]) {
        u.flight = A.spots[i];
        return refresh();
      }
      if (cmd === "rwFlyTo") {
        if (u.flight?.id != null) follow(g, u.flight.id);
        else if (u.flight) {
          a.orbit = a.tilt = 0;
          A.go(a, u.flight);
        }
        return close();
      }
      if (cmd === "rwDisplay" && K.display(g.s, i)) {
        save();
        return refresh();
      }
      return;
    }
    if (screen) return;
    if (cmd === "rwAirMap") return show("roam");
    if (cmd === "rwTrack") return follow(g);
    if (cmd === "rwSwoop") return follow(g, i);
    if (cmd === "rwHover") {
      clear(g);
      a.orbit = a.tilt = 0;
      if (a.hover) a.hover = false;
      else A.hold(a);
    }
    if (cmd === "rwHide") a.clean = !a.clean;
  }
  function compass(canvas, g, a, p) {
    const c = canvas.getContext("2d"),
      [u, v] = C.at(a);
    c.clearRect(0, 0, 320, 320);
    c.save();
    c.beginPath();
    c.arc(160, 160, 152, 0, 2 * PI);
    c.clip();
    c.fillStyle = "#103447";
    c.fillRect(0, 0, 320, 320);
    const yaw = PI + a.angle;
    c.translate(160, 160);
    c.rotate(yaw);
    c.scale(0.59, 0.59);
    c.translate(-u, -v);
    c.drawImage(C.paper(), 0, 0);
    c.fillStyle = "#06152067";
    c.fillRect(0, 0, C.width, C.height);
    const line = (q, ink, dashed = false) => {
      c.beginPath();
      c.moveTo(u, v);
      c.lineTo(...C.at(q));
      c.strokeStyle = ink;
      c.lineWidth = 4;
      c.setLineDash(dashed ? [7, 13] : []);
      c.stroke();
      c.setLineDash([]);
    };
    if (p && !a.goal) line(p, "#ffe6a4", true);
    if (a.goal) line(a.goal, "#e5fdc9");
    function mark(q, r, ink) {
      const [x, y] = C.at(q);
      c.fillStyle = ink;
      c.strokeStyle = "#000b";
      c.lineWidth = 4;
      c.beginPath();
      c.arc(x, y, r, 0, 2 * PI);
      c.stroke();
      c.fill();
    }
    mark(g.h, 10, "#83faec");
    for (const q of A.spots) mark(q, q === p ? 15 : 10, K.has(g.s, q.id) ? "#bcd3ac" : "#ffe597");
    c.restore();
    c.fillStyle = "#fff4d3";
    c.strokeStyle = "#101719";
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(160, 136);
    c.lineTo(174, 173);
    c.lineTo(160, 167);
    c.lineTo(146, 173);
    c.closePath();
    c.stroke();
    c.fill();
    c.font = "700 31px Georgia";
    c.textAlign = "center";
    c.textBaseline = "middle";
    const x = 160 + 129 * sin(yaw),
      y = 160 - 129 * cos(yaw);
    c.strokeText("N", x, y);
    c.fillText("N", x, y);
  }

  function render(view) {
    const g = view.game,
      a = g.range?.scout;
    if (!a) return;
    const ui = $("airHud");
    ui.classList.toggle("air-clean", a.clean);
    if (a.clean) return;
    const s = g.s,
      p = current(a),
      r = a.report;
    const goal = a.goal;
    const marker = $("airSignal");
    const focus = goal || p;
    const d = focus ? R.gap(focus, a) : 0;
    marker.hidden = !focus || d < 5.8;
    if (!marker.hidden) {
      const y = focus.y ?? a.y;
      point.set(focus.x, y + Art.hills.offset(view,focus), focus.z).project(view.camera);
      const inside = point.z < 1 && point.z > 0 && abs(point.x) < 0.9 && point.y > -0.55 && point.y < 0.56;
      const side = rot(a.angle + a.orbit - Math.atan2(focus.x - a.x, focus.z - a.z)) > 0;
      const x = inside ? 50 + point.x * 50 : side ? 94 : 6;
      const top = inside ? clamp(50 - point.y * 50 - 11, 17, 66) : 47;
      const css = marker.style;
      css.left = x + "%";
      css.top = top + "%";
      marker.className = inside ? "" : side ? "air-right" : "air-left";
      marker.dataset.act = p && !goal ? "rwSwoop:" + p.id : "rwHover";
      marker.title = p && !goal ? "飞向 " + name(p.id) : "停止寻路";
      marker.querySelector("b").textContent = ceil(d) + " m";
    }
    if (a.hud != null && a.age < a.hud + 0.084) return;
    a.hud = a.age;
    compass($("airRose"), g, a, p);
    const terrain = R.regions[R.biome(a.x, a.z)];
    text("airRegion", terrain);
    text("airHeight", round(a.y) + " m");
    text("airSpeed", Math.max(0, a.speed).toFixed(1) + " m/s");
    const found = K.count(s);
    text("airTotal", "纸鸢 " + found + "/12");
    text("airBrake", a.hover ? "滑翔" : "悬停");
    const note = a.pass && r;
    $("airReceipt").hidden = !note;
    if (note) {
      text("airClaim", name(r.id) + "　·　已找回");
      text(
        "airReward",
        K.pair(s, r.id)
          ? "双鸢齐归" + (r.cloth ? "　帆布 +" + r.cloth : "　帆布已满")
          : found === 1
            ? "已在东码头放飞　·　按 M 更换"
            : "同一片天空还有一只纸鸢"
      );
    }
    const up = focus?.y != null ? round(focus.y - a.y) : 0;
    const heading =
      goal && !p
        ? "自选航点"
        : goal && R.gap(goal, p) > 0.25
          ? "自选航点"
          : p
            ? name(p.id)
            : "十二纸鸢已归";
    text("airTarget", heading + (d ? "　·　" + ceil(d) + " 米" : ""));
    text(
      "airLift",
      a.goal
        ? "自动飞行　·　方向键接管"
        : p && abs(up) > 1
          ? (up > 0 ? "上升　" : "下降　") + abs(up) + " 米"
          : p
            ? "保持高度"
            : "按 M 选择巡航地点"
    );
    $("airNearest").hidden = !p;
  }
  function open(g, u) {
    const a = g.range.scout;
    u.flight =
      a.goal && (!current(a) || R.gap(a.goal, current(a)) > 0.25)
        ? a.goal
        : current(a) || A.spots[g.s.kites.display] || A.spots[8];
  }
  function mapKey(g, u, e, act) {
    if (e.altKey || e.ctrlKey || e.metaKey) return false;
    const k = e.code,
      idx = u.flight?.id ?? -1;
    if (!["ArrowRight", "ArrowLeft", "Enter", "NumpadEnter", "KeyM", "Escape"].includes(k)) return false;
    e.preventDefault();
    if (!e.repeat) {
      if (k === "KeyM" || k === "Escape") act("close");
      else if (k === "Enter" || k === "NumpadEnter") act("rwFlyTo");
      else act("rwKite:" + ((idx + (k === "ArrowRight" ? 1 : 11)) % 12));
    }
    return true;
  }
  // The lower half of each pin is a cut-paper tail. The black outline and
  // tick carry the collected state even when two dyes have similar value.
  const mark = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M3 7L12 2l9 5-8.9 11zM12 3v14M4 7h16M12 18q3 4 8 2M13 19q-3 4-7 3"/></svg>`;
  const types = ["燕", "凤", "鹤", "鲤", "龙", "蝶"];
  function atlas(g, u, { btn, title, refresh }) {
    const s = g.s,
      a = g.range.scout,
      q = u.flight,
      i = q.id;
    const token = i != null,
      own = token && K.has(s, i),
      hung = own && s.kites.display === i;
    const region = R.biome(q.x, q.z);
    const pins = C.labels(
      g,
      A.spots.map((p) => ({ p }))
    );
    const choices = A.spots
      .map((p, j) => {
        const { x, y } = pins[j],
          found = K.has(s, j),
          t = name(j) + " · " + (found ? "已找回" : "待寻");
        return `<button data-act="rwKite:${j}" type="button" class="rw-pin air-kite${found ? " visited" : ""}" aria-pressed="${i === j}" title="${t}" aria-label="${t}" style="left:${(x * 100) / C.width}%;top:${(y * 100) / C.height}%;--paper:${color(j)}">${mark}</button>`;
      })
      .join("");
    const line = `${R.regions[region]}　·　${ceil(R.gap(a, q))} 米${token ? "　·　高度 " + q.y + " 米" : ""}`;
    const summary = !token
      ? "点选地图上的任意位置，信隼会飞到那里悬停。"
      : hung
        ? "这只纸鸢正在霜港东码头迎风飞扬。"
        : own
          ? "纸鸢已修好。放到东码头，归港就能看见。"
          : "用信隼接住空中的纸鸢。每对纸鸢找齐可得 2 份帆布。";
    const shelf = Array.from(
      { length: 6 },
      (_, n) =>
        `<button data-act="rwKite:${n * 2 + Number(i === n * 2 || (i !== n * 2 + 1 && K.has(s, n * 2) && !K.has(s, n * 2 + 1)))}" class="${region === n ? "selected" : ""}" title="${R.regions[n]} · ${types[n]}"><b>${types[n]}</b><span>${[n * 2, n * 2 + 1].map((id) => `<i class="${K.has(s, id) ? "kept" : ""}"></i>`).join("")}</span></button>`
    ).join("");
    title(
      "信隼巡野",
      `<div class="rw-spread air-atlas">
     <div class="rw-chart"><canvas width="${C.width}" height="${C.height}" aria-label="选择空中航点"></canvas>
        ${C.leaders(pins)}${choices}<span class="rw-edge"></span></div>
     <aside>
       <div class="rw-vista rw-${["wood", "forge", "snow", "cape", "port", "grain"][region]}">
         <div><small>${line}</small><h2>${mark}${token ? name(i) : "自选航点"}</h2></div>
       </div>
       <section class="rw-entry">
         <b>${!token ? "巡航" : own ? "已找回" : "待寻"}${token ? "　·　" + types[region] + "鸢 " + ((i % 2) + 1) + "/2" : ""}</b>
         <p>${summary}</p>
         <div class="rw-choose">${btn("rwFlyTo", "飞到这里　↵", "primary mh-default")}${own ? btn("rwDisplay:" + (hung ? -1 : i), hung ? "收起纸鸢" : "码头放飞") : ""}</div>
       </section>
       <section class="air-shelf">
         <b>十二纸鸢　${K.count(s)}/12</b>
         <div>${shelf}</div>
         <small>东码头　·　${s.kites.display === -1 ? "未放飞" : name(s.kites.display)}</small>
       </section>
     </aside></div>
     <footer class="rw-help"><span>点图选航点　← → 切换纸鸢</span>${btn("rwRecall", "收隼")}${btn("close", "收起地图　M")}</footer>`,
      true
    );
    const c = document.querySelector(".rw-chart canvas");
    C.draw(c, g, token ? null : q, { path: [a, q] });
    c.onclick = (e) => {
      const rc = c.getBoundingClientRect();
      u.flight = C.toWorld((e.clientX - rc.x) / rc.width, (e.clientY - rc.y) / rc.height);
      refresh();
    };
  }
  return { launch, act, render, clear, key, open, mapKey, atlas };
})();

// East pier. Keep the paper decoration and its bridle on the same
// articulated origin so that it also appears in the city photo camera.
Art.skyPier = (view) => {
  const T = Art.T,
    id = view.game.s.kites?.display ?? -1;
  let root = view.harborKite;
  if (root && root.userData.kiteId !== id) {
    Art.release(root);
    view.harborKite = root = null;
  }
  if (id < 0) return;
  if (!root) {
    root = new T.Group();
    root.name = "东码头 · " + Art.kite.names[id];
    const kite = Art.kite.fair(view, id);
    kite.scale.setScalar(0.49);
    const anchor = new T.Vector3(20.55, 0.824, 1.584);
    const curve = new T.BufferGeometry().setFromPoints(Array.from({ length: 13 }, () => anchor));
    const line = new T.Line(
      curve,
      new T.LineBasicMaterial({ color: 0xead3a6, transparent: true, opacity: 0.78 })
    );
    line.frustumCulled = false;
    root.add(line, kite);
    Object.assign(root.userData, { kite, line, anchor, kiteId: id });
    view.scene.add(root);
    view.harborKite = root;
  }
  const { kite, line, anchor } = root.userData;
  const t = view.feedback ? view.t : 0;
  kite.position.set(
    22.5 + 0.19 * Math.sin(t * 0.83),
    4.48 + 0.15 * Math.cos(1.14 * t),
    3.36 + 0.13 * Math.cos(0.99 * t)
  );
  kite.rotation.y = -0.69 + 0.04 * Math.cos(0.94 * t);
  Art.kite.wave(view, kite, t);
  const p = line.geometry.attributes.position;
  for (let i = 0; i <= 12; i++) {
    const f = i / 12;
    p.setXYZ(
      i,
      anchor.x + (kite.position.x - anchor.x) * f,
      anchor.y + (kite.position.y - anchor.y) * f - 0.35 * Math.sin(Math.PI * f),
      anchor.z + (kite.position.z - anchor.z) * f
    );
  }
  p.needsUpdate = true;
};
