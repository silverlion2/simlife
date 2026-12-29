"use strict";
// Study an existing journal entry. The clocks, viewport and route samples
// belong to the modal. Nothing here advances a simulation or edits a save.
const FrostFootraceUI = (() => {
  const J = FrostJournal,
    M = FrostMoot;
  const { min, max, hypot, floor, abs, round, sin, cos, PI } = Math;
  const tau = PI * 2,
    arena = 10.7;
  const moves = ["静立", "跑动", "普攻", "施技", "疾步", "架挡", "受击"];
  const tint = ["#c5beaa", "#9ee4d2", "#f7d8a1", "#dfa7ff", "#78dcff", "#a8de75", "#ff8977"];
  const speeds = [0.5, 1, 2, 4];
  const here = "#ffdb94",
    then = "#79d9ed";
  const cap = (v, low, high) => max(low, min(high, v));
  const clock = (ms) => {
    const cs = round(ms / 10);
    const two = (n) => String(n).padStart(2, "0");
    return two(floor(cs / 6000)) + ":" + two(floor(cs / 100) % 60) + "." + two(cs % 100);
  };
  const seconds = (ms) => (ms >= 60000 ? clock(ms) : (round(ms / 10) / 100).toFixed(2) + " 秒");
  const meters = (d) => d.toFixed(1) + " 米";
  const state = () => ({
    record: null,
    comparison: null,
    line: null,
    other: null,
    hunt: null,
    ends: [],
    acts: [],
    mark: 0,
    route: [],
    shadow: [],
    stats: [],
    ms: 0,
    rate: 1,
    playing: false,
    overlay: false,
    zoom: false,
    ui: null,
  });
  function clear(u) {
    if (u.ui) {
      for (const canvas of [u.ui.map, u.ui.tape, u.ui.plate]) {
        if (canvas) canvas.width = canvas.height = 1;
      }
    }
    Object.assign(u, state());
  }
  // A missed phase is never counted as a zero-second clear. Adjacent
  // splits are the only fair measure of time gained during a single leg.
  function spans(line) {
    return line.ends.map((end, i) => {
      const start = i === 0 ? 0 : line.ends[i - 1];
      const complete = start >= 0 && end >= start;
      const final = i < 2 && start >= 0 && end < 0 && line.ends[2] >= 0;
      const lost = start >= 0 && end < 0 && !line.ends.slice(i + 1).some((n) => n >= 0);
      return { start, end, lost, final, time: complete ? end - start : final ? line.duration - start : -1 };
    });
  }
  const stage = (u, ms) => {
    let i = 0;
    while (i < 2 && u.line.ends[i] >= 0 && ms >= u.line.ends[i]) i++;
    return i;
  };
  const phases = (r) => (r.mode === 14 ? ["第一段", "第二段", "第三段"] : ["第一阵", "第二阵", "首领"]);
  const focusFlag = (f) => f.ms + min(220, max(0, floor((f.until - f.ms) / 2)));
  // Refine long strokes only. This traces the same curved interpolation
  // as the rider, including quick changes of direction during a dash.
  function trace(line) {
    const route = [],
      at = FrostPacesetter.at;
    for (let i = 0; i < line.points.length; i++) {
      const p = line.points[i],
        next = line.points[i + 1];
      route.push(p);
      if (!next) break;
      const count = min(12, Math.ceil(hypot(next.x - p.x, next.z - p.z) / 0.31));
      for (let j = 1; j < count; j++) route.push(at(line, p.ms + ((next.ms - p.ms) * j) / count));
    }
    return route;
  }
  // Infer time inside planted circles. A thunder standard stretches a
  // wire to its wielder, making the longest reach useful for that flag.
  function survey(line, f, id) {
    const dt = f.until - f.ms,
      steps = cap(Math.ceil(dt / 20), 1, 256);
    let inside = 0,
      reach = 0;
    for (let i = 0; i < steps; i++) {
      const p = FrostPacesetter.at(line, f.ms + ((i + 0.5) * dt) / steps);
      const distance = hypot(f.x - p.x, f.z - p.z);
      if (distance <= FrostBattleflag.radius[id]) inside++;
      reach = max(reach, distance);
    }
    return id === 2 ? "最长雷线约 " + meters(reach) : "阵内约 " + seconds((inside * dt) / steps);
  }
  function open(u, r, comparison) {
    clear(u);
    if (!r?.pace) return false;
    const line = FrostPacesetter.read(r);
    if (!line?.points.length) return false;
    const other = comparison?.pace ? FrostPacesetter.read(comparison) : null;
    const acts = line.points.filter((p, i, a) => p.move > 1 && (!i || p.move !== a[i - 1].move));
    const hunt = J.readHunt(r.hunt);
    const ms = line.flags.length ? focusFlag(line.flags[0]) : 0;
    Object.assign(u, {
      record: r,
      comparison,
      hunt,
      line,
      ends: spans(line),
      route: trace(line),
      shadow: other ? trace(other) : [],
      stats: line.flags.map((f) => survey(line, f, hunt.standard)),
      acts,
      ms,
      other,
      overlay: !!other,
    });
    return true;
  }
  function jump(u, ms, mark = 0) {
    if (!Number.isFinite(ms)) return;
    u.mark = mark;
    if (u.ui) {
      u.ui.preview = null;
      u.ui.tip.hidden = true;
    }
    u.ms = cap(ms, 0, u.line.duration);
    u.playing = false;
    paint(u);
  }
  function seek(u, list, dir, mark = 0) {
    if (!list.length) return;
    let i = dir > 0 ? list.findIndex((ms) => ms > u.ms) : list.findLastIndex((ms) => ms < u.ms);
    if (i < 0) i = dir > 0 ? 0 : list.length - 1;
    jump(u, list[i], mark);
  }
  function action(u, cmd, n) {
    if (!u.line) return false;
    if (cmd === "frGo") {
      if (u.ms >= u.line.duration) u.ms = 0;
      u.playing = !u.playing;
      u.mark = 0;
      if (u.ui) {
        u.ui.preview = null;
        u.ui.tip.hidden = true;
      }
    } else if (cmd === "frRate") {
      u.rate = (u.rate + 1) % speeds.length;
    } else if (cmd === "frOverlay" && u.other) {
      u.overlay = !u.overlay;
    } else if (cmd === "frZoom") {
      u.zoom = !u.zoom;
      if (u.ui) {
        u.ui.preview = null;
        u.ui.tip.hidden = true;
      }
    } else if (cmd === "frLeg") {
      const leg = u.ends[n];
      if (leg && leg.start >= 0 && (leg.time >= 0 || leg.lost)) jump(u, leg.start);
      return true;
    } else if (cmd === "frSeek") {
      jump(u, n);
      return true;
    } else if (cmd === "frFlag") {
      seek(u, u.line.flags.map(focusFlag), n);
      return true;
    } else if (cmd === "frMove") {
      seek(
        u,
        u.acts.filter((a) => a.move === n).map((a) => a.ms),
        1,
        n
      );
      return true;
    } else return false;
    paint(u);
    return true;
  }
  function key(u, e, act) {
    if (!u.line || e.altKey || e.ctrlKey || e.metaKey || e.isComposing || e.defaultPrevented) return false;
    const d = e.shiftKey ? 2000 : 500;
    let command;
    if (e.code === "ArrowLeft") command = "frSeek:" + (u.ms - d);
    if (e.code === "ArrowRight") command = "frSeek:" + (u.ms + d);
    if (e.code === "Home") command = "frSeek:0";
    if (e.code === "End") command = "frSeek:" + u.line.duration;
    if (e.code === "Space") command = "frGo";
    if (e.code === "KeyZ") command = "frZoom";
    if (e.code === "BracketLeft") command = "frFlag:-1";
    if (e.code === "BracketRight") command = "frFlag:1";
    if (/^Digit[123]$/.test(e.code)) command = "frLeg:" + (Number(e.code.slice(-1)) - 1);
    if (!command) return false;
    e.preventDefault();
    if (!e.repeat || e.code.startsWith("Arrow")) act(command);
    return true;
  }
  function refresh(u, dt) {
    const ui = u.ui;
    if (!ui?.root.isConnected || !u.line) return;
    if (u.playing && dt > 0) {
      u.ms = min(u.line.duration, u.ms + dt * 1000 * speeds[u.rate]);
      if (u.ms >= u.line.duration) u.playing = false;
      paint(u);
    } else if (
      window.innerWidth !== ui.w ||
      window.innerHeight !== ui.h ||
      window.devicePixelRatio !== ui.pixel
    ) {
      paint(u);
    }
  }

  const shape = (d) => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + d + '"/></svg>';
  const play = shape("M6 4L20 12L6 20Z");
  const pause = shape("M5 4H10V20H5ZM14 4H19V20H14Z");
  const flag = shape("M4 2H6V22H4ZM8 4L13 3L17 5L22 4L18 9L22 14L17 15L13 13L8 14Z");
  const button = (cmd, label, tip, disabled = false) =>
    '<button data-act="' +
    cmd +
    '" aria-label="' +
    tip +
    '" title="' +
    tip +
    '"' +
    (disabled ? " disabled" : "") +
    ">" +
    label +
    "</button>";
  const delta = (diff) =>
    diff === 0
      ? "持平"
      : '<span class="' +
        (diff > 0 ? "fr-slow" : "fr-fast") +
        '">' +
        (diff > 0 ? "慢 " : "快 ") +
        (abs(diff) < 10 ? abs(diff) + " 毫秒" : seconds(abs(diff))) +
        "</span>";
  function comparisons(u) {
    const labels = phases(u.record),
      prior = u.other && spans(u.other);
    let biggest = 0,
      index = -1;
    const rows = u.ends
      .map(({ start, time, lost }, i) => {
        const previous = prior?.[i].time ?? -1;
        const value = time >= 0 ? seconds(time) : lost ? "失利" : "—";
        const match = time >= 0 && previous >= 0 && u.ends[i].final === prior[i].final;
        const cells = prior
          ? "<span>" +
            (previous >= 0 ? seconds(previous) : "—") +
            "</span><b>" +
            (match ? delta(time - previous) : "—") +
            "</b>"
          : '<span class="fr-bar"><i style="width:' +
            max(0, (time / (u.line.duration || 1)) * 100) +
            '%"></i></span>';
        if (match && abs(time - previous) > abs(biggest)) {
          biggest = time - previous;
          index = i;
        }
        return button(
          "frLeg:" + i,
          "<span><i>" + (i + 1) + "</i>" + labels[i] + "</span><strong>" + value + "</strong>" + cells,
          "定位到" + labels[i] + "开场",
          start < 0 || (time < 0 && !lost)
        );
      })
      .join("");
    let note;
    if (!u.record.result) note = "本场在 " + clock(u.record.ms) + " 失利。试着撑过这一刻。";
    else if (u.ends.some((l) => l.final)) note = "提前击败吞帆鳐，未经历的阶段不计时。";
    else if (index >= 0) note = "差距最大的是" + labels[index] + "，比对照" + delta(biggest) + "。";
    else if (prior?.some((l) => l.final)) note = "对照提前击败吞帆鳐，仅比较相同的完整分段。";
    else if (prior)
      note = u.comparison.result ? "同段记录未拉开差距。" : "对照场未能通关，仅对比已完成的分段。";
    else note = "再战相同地点和难度，就能对比分段用时。";
    return (
      '<section class="fr-splits' +
      (prior ? "" : " fr-solo") +
      '">' +
      "<div><b>分段用时</b><span>此战</span>" +
      (prior ? "<span>对照</span><span>差距</span>" : "<span>全程占比</span>") +
      "</div>" +
      rows +
      "<p>" +
      note +
      "</p></section>"
    );
  }
  function dossier(u) {
    const r = u.record,
      m = u.hunt,
      cape = r.mode === 14;
    const label = cape ? FrostGale.title : Frost.zones[r.zone].name;
    const mode = cape ? FrostGale.tiers[r.tier - 1].name : m.hard ? "险猎" : "会猎";
    const skills = m.picks
      .map(({ id, times }) => {
        const a = M.arts[id];
        return (
          '<span title="' +
          a.when +
          " · " +
          a.info +
          '"><i style="--ix:' +
          ((id % 4) * 100) / 3 +
          "%;--iy:" +
          ((1 + floor(id / 4)) * 100) / 3 +
          '%"></i>' +
          a.name +
          " <b>×" +
          times +
          "</b></span>"
        );
      })
      .join("");
    const vessel = M.standards[m.standard].name;
    const count = u.line.flags.length;
    return (
      '<aside class="fr-book"><div class="fr-vista' +
      (cape ? " fr-cape" : "") +
      '" style="--iy:' +
      r.zone * 50 +
      '%">' +
      "<div><h2>" +
      label +
      "</h2><span>" +
      mode +
      " · " +
      r.tier +
      " 阶</span></div>" +
      "<div><b>" +
      (r.result ? "凯旋" : "失利") +
      "</b><strong>" +
      clock(r.ms) +
      "</strong></div></div>" +
      comparisons(u) +
      '<section class="fr-flag"><div><b>' +
      flag +
      vessel +
      "旗</b>" +
      '<span class="fr-flag-name"></span><nav>' +
      button("frFlag:-1", "‹", "上一次落旗 [", !count) +
      button("frFlag:1", "›", "下一次落旗 ]", !count) +
      "</nav></div>" +
      '<div class="fr-flag-data"></div></section>' +
      '<div class="fr-arts"><b>猎技触发</b>' +
      (skills || "未选猎技") +
      "</div></aside>"
    );
  }
  function controls(u) {
    return (
      '<div class="fr-tools">' +
      button("frGo", play, "播放路线　空格", !u.line.duration) +
      '<div class="fr-clock"><strong></strong><small> / ' +
      clock(u.line.duration) +
      "</small></div>" +
      button("frRate", "1×", "切换播放速度", !u.line.duration) +
      '<small class="fr-keys">空格播放　← → 调整时刻</small>' +
      '<div class="fr-jumps"><span title="点击可定位到下一处已记录的动作，短动作可能未被采样。">定位动作</span>' +
      [2, 3, 4, 5, 6]
        .map((k) =>
          button(
            "frMove:" + k,
            '<i style="--mark:' + tint[k] + '"></i>' + moves[k],
            "定位到下次" + moves[k],
            !u.acts.some((p) => p.move === k)
          )
        )
        .join("") +
      "</div></div>"
    );
  }
  function page(g, u, { title, btn }) {
    if (!u.line) return title("追影", "这份战报没有可用的路线。" + btn("frBack", "返回战报"));
    let overlay = "";
    if (u.other) {
      const other = J.readHunt(u.comparison.hunt);
      const name = M.standards[other.standard].name;
      const result = u.comparison.result ? "凯旋" : "失利";
      overlay = button(
        "frOverlay",
        "对照路线",
        "叠加同一时刻的对照路线 · " + name + "旗 · " + result + " · " + clock(u.other.duration)
      );
    }
    const fresh =
      u.record.mode === 14
        ? "沿用本场猎技"
        : u.record.pace.keep !== undefined
          ? "保留起手猎技，余下重抽"
          : "猎技重新抽取";
    title(
      "追影 · 战术沙盘",
      '<section class="fr-room" style="--iy:' +
        u.record.zone * 50 +
        "%;--flag:" +
        M.colors[u.hunt.standard] +
        '">' +
        '<div class="fr-panels"><section class="fr-map' +
        (u.record.mode === 14 ? " fr-cape" : "") +
        '">' +
        '<canvas aria-label="俯视路线，点击或拖动路线和战旗可定位时刻"></canvas>' +
        '<div class="fr-here"><b></b><span></span></div>' +
        '<div class="fr-key"><b>此战路线</b>' +
        overlay +
        "</div>" +
        '<div class="fr-help">' +
        button("frZoom", "局部放大", "滚轮或 Z 切换全场与跟随视角") +
        '<span>点选路线或战旗</span></div><div class="fr-pace"></div></section>' +
        dossier(u) +
        "</div>" +
        '<section class="fr-tape"><span class="fr-tip" hidden></span><canvas tabindex="0" role="slider" aria-label="战斗时刻，左右键调整半秒" ' +
        'aria-valuemin="0" aria-valuemax="' +
        u.line.duration +
        '"></canvas>' +
        controls(u) +
        "</section>" +
        "<footer>" +
        btn("frBack", "返回战报") +
        "<div><b>与自己的残影竞速</b><span>" +
        fresh +
        (u.record.tour
          ? "，只追此站，战利品照常，不推进远猎。</span></div>"
          : "，按当前装备、随队令与风纹出战，正常获得战利品。</span></div>") +
        btn("frStart", "开始追影", "fr-start") +
        "</footer></section>",
      true
    );
    const root = document.querySelector(".fr-room");
    const q = (name) => root.querySelector(name);
    u.ui = {
      root,
      map: q(".fr-map canvas"),
      tape: q(".fr-tape canvas"),
      at: q(".fr-clock strong"),
      flag: q(".fr-flag-name"),
      stats: q(".fr-flag-data"),
      move: q(".fr-here b"),
      leg: q(".fr-here span"),
      pace: q(".fr-pace"),
      rows: root.querySelectorAll(".fr-splits button"),
      run: q('[data-act="frGo"]'),
      speed: q('[data-act="frRate"]'),
      overlay: q('[data-act="frOverlay"]'),
      jump: root.querySelectorAll(".fr-jumps button"),
      tip: q(".fr-tip"),
      prior: null,
      zoom: q('[data-act="frZoom"]'),
    };
    bind(u, u.ui.map, true);
    bind(u, u.ui.tape, false);
    paint(u);
  }

  function mapBox(canvas) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    const r = min(w * 0.43, h * 0.421),
      k = r / arena;
    return { w, h, r, k, x: w / 2, y: h / 2 };
  }
  // Freeze the loupe while the pointer is down. The hit test and drawing
  // must use the same camera even while the time cursor moves underneath.
  function lens(box, pose, zoom) {
    if (!zoom) return { x: 0, z: 0, k: box.k };
    const d = hypot(pose.x, pose.z);
    const t = min(1, (arena * 0.54) / (d || 1));
    return { x: t * pose.x, z: t * pose.z, k: box.k * 2 };
  }
  const rise = (pose, f, k) => cap(27 - k * hypot(f.x - pose.x, f.z - pose.z), 0, 14);
  const flagScale = (unit, active) => max(0.81, 0.056 * unit) * (active ? 1.18 : 1);
  function routeTime(u, mx, my, pins) {
    const { x, y, r, k: base } = mapBox(u.ui.map);
    const eye = u.ui.eye,
      k = eye?.k;
    if (!(k > 0)) return null;
    const X = eye.x + (mx - x) / k,
      Z = eye.z + (my - y) / k;
    if (pins) {
      // Several casts can land at the same spot. Re-selecting a stack
      // advances in time rather than always returning the first flag.
      const close = [],
        pose = FrostPacesetter.at(u.line, u.ms);
      let closest = Infinity;
      for (const f of u.line.flags) {
        if (hypot(f.x - eye.x, f.z - eye.z) * k > r + 1) continue;
        const active = f === pose.flag,
          size = flagScale(base, active);
        const height = (21 + (active ? rise(pose, f, k) : 0)) * size;
        const px = k * (X - f.x),
          py = k * (Z - f.z);
        const gap = hypot(px - cap(px, 0, 10 * size), py - cap(py, -height, 0));
        if (gap <= 8) {
          closest = min(closest, gap);
          close.push({ f, gap });
        }
      }
      if (close.length) {
        const group = close.filter(({ gap }) => gap < closest + 3);
        const i = group.findIndex(({ f }) => f.ms <= u.ms && u.ms < f.until);
        return focusFlag(group[(i + 1) % group.length].f);
      }
      if (hypot(mx - x, my - y) > r + 5) return null;
    }
    const a = u.route;
    let d = Infinity,
      stamp = 0;
    for (let i = 1; i < a.length; i++) {
      const p = a[i - 1],
        q = a[i],
        dx = q.x - p.x,
        dz = q.z - p.z;
      const m = cap(((X - p.x) * dx + (Z - p.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      const t = p.ms + (q.ms - p.ms) * m;
      const gap = hypot(X - p.x - m * dx, Z - p.z - m * dz) * k + min(1, abs(t - u.ms) / 8000);
      if (gap < d) {
        d = gap;
        stamp = t;
      }
    }
    return pins && d > 14 ? null : stamp;
  }
  function peek(u, ms) {
    const ui = u.ui;
    const p = ms == null ? null : FrostPacesetter.at(u.line, ms);
    if ((ui.preview?.ms ?? -1) === (p?.ms ?? -1)) return;
    ui.preview = p;
    ui.tip.hidden = !p;
    if (p) {
      const x = cap((p.ms / (u.line.duration || 1)) * 100, 10, 90);
      ui.tip.style.left = x + "%";
      put(
        ui.tip,
        clock(p.ms) +
          "　" +
          moves[p.move] +
          (p.flag ? " · " + M.standards[u.hunt.standard].name + "旗" : "")
      );
    }
    paint(u);
  }
  function bind(u, canvas, map) {
    const ui = u.ui;
    let held = null,
      startX,
      startY;
    function position(e, snap) {
      const r = canvas.getBoundingClientRect();
      const px = ((e.clientX - r.left) * canvas.clientWidth) / r.width;
      const py = ((e.clientY - r.top) * canvas.clientHeight) / r.height;
      if (map) {
        const t = routeTime(u, px, py, snap);
        return t === null ? null : round(t);
      }
      const dx = (canvas.clientWidth - 20) / (u.line.duration || 1);
      const ms = cap((px - 10) / dx, 0, u.line.duration);
      if (snap && py > canvas.clientHeight * 0.599) {
        let closest = 4.8,
          stamp = ms;
        for (const p of u.acts) {
          const dist = abs(p.ms - ms) * dx;
          if (dist < closest) {
            closest = dist;
            stamp = p.ms;
          }
        }
        return round(stamp);
      }
      return round(ms);
    }
    canvas.addEventListener("pointerdown", (e) => {
      if (u.ui !== ui || e.button || held !== null) return;
      const ms = position(e, true);
      if (ms === null) return;
      held = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      if (map) ui.fixed = ui.eye;
      canvas.setPointerCapture(held);
      jump(u, ms);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (u.ui !== ui) return;
      if (held === e.pointerId) {
        if (hypot(e.clientX - startX, e.clientY - startY) > 2) jump(u, position(e, false));
      } else if (!u.playing) {
        const t = position(e, true);
        if (map) canvas.style.cursor = t === null ? "default" : "pointer";
        peek(u, t);
      }
    });
    canvas.addEventListener("pointerleave", () => {
      if (u.ui === ui) peek(u, null);
    });
    canvas.addEventListener("lostpointercapture", () => {
      held = null;
      if (u.ui === ui && map) {
        ui.fixed = null;
        paint(u);
      }
    });
    if (map)
      canvas.addEventListener(
        "wheel",
        (e) => {
          if (e.ctrlKey || e.metaKey || !e.deltaY || u.ui !== ui || held !== null) return;
          e.preventDefault();
          if (u.zoom !== e.deltaY < 0) action(u, "frZoom");
        },
        { passive: false }
      );
  }
  function resized(canvas) {
    const ratio = min(2, max(1.25, window.devicePixelRatio || 1));
    const w = max(1, round(canvas.clientWidth * ratio));
    const h = max(1, round(canvas.clientHeight * ratio));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const c = canvas.getContext("2d");
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, canvas.clientWidth + 1, canvas.clientHeight + 1);
    return c;
  }
  function circle(c, x, y, r, fill, edge, width = 1) {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (edge) {
      c.lineWidth = width;
      c.strokeStyle = edge;
      c.stroke();
    }
  }

  const line = (c, x0, y0, x1, y1, color, width = 1) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
  };
  function gem(c, x, y, size, fill, edge) {
    c.beginPath();
    c.moveTo(x - size, y);
    c.lineTo(x, y - size);
    c.lineTo(x + size, y);
    c.lineTo(x, y + size);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = 1;
      c.stroke();
    }
  }
  function glow(c, x, y, radius, color) {
    const glow = c.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, color);
    glow.addColorStop(1, color.slice(0, 7) + "00");
    c.fillStyle = glow;
    c.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }
  // Engraved bearing ring, distance grid and survey hachures. The chart is
  // painted once at the current display resolution, not at the route rate.
  function plate(canvas, box, zone, zoom) {
    const { w, h, x, y, r, k } = box;
    const back = document.createElement("canvas");
    back.width = canvas.width;
    back.height = canvas.height;
    const c = back.getContext("2d");
    c.scale(back.width / w, back.height / h);
    c.translate(x, y);
    const brass = c.createLinearGradient(-r, -r, r, r);
    ["#885537", "#ebca8f", "#996f3c", "#ffdf9e", "#775434", "#d1bb86"].forEach((v, i) =>
      brass.addColorStop(i / 5, v)
    );
    const paper = ["#21443f", "#553b31", "#283957", "#153d4b"][zone];
    const wash = c.createRadialGradient(-r * 0.18, -r * 0.39, 0, 0, 0, r);
    wash.addColorStop(0, paper);
    wash.addColorStop(0.69, paper + "bd");
    wash.addColorStop(1, "#07121c");
    for (const d of [-1, 1]) {
      const edge = d * (x - 8);
      line(c, edge, 0, d * (r + 2), 0, "#ab936569");
      for (const side of [-1, 1]) {
        const corner = side * (y - 9);
        line(c, edge, corner, edge - d * 23, corner, brass);
        line(c, edge, corner, edge, corner - side * 23, brass);
        gem(c, edge, corner, 2.5, "#f2ce8a");
      }
      for (let i = 1; i <= 3; i++) gem(c, d * (r + 0.93 * k + 7 * i), 0, 4 - i, "#c5ab78ae");
    }
    circle(c, 0, 0, r + 1.16 * k, "#07121bb0", "#ceb07551");
    circle(c, 0, 0, r + 0.94 * k, "#0d161a", brass, 1.5);
    circle(c, 0, 0, r + 0.78 * k, null, "#997a50");
    circle(c, 0, 0, r + 0.16 * k, null, brass);
    circle(c, 0, 0, r, wash, "#8b7956");
    c.save();
    c.clip();
    // Seeded by the battlefield, independent of the campaign RNG.
    let seed = 32317 + zone;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    for (let i = 0; i < 3200; i++) {
      const x = r * (2 * random() - 1),
        y = r * (2 * random() - 1);
      c.fillStyle = i % 2 ? "#ead18e0e" : "#070f1752";
      c.fillRect(x, y, 0.4 + 0.19 * k * random(), 0.83);
    }
    for (let i = -10; i <= 10; i += 2) {
      if (zoom && i % 4) continue;
      const tint = i ? "#bfe7dc12" : "#dec18d44";
      line(c, -r, i * k, r, i * k, tint);
      line(c, i * k, -r, i * k, r, tint);
    }
    for (const range of [2, 4, 6, 8, 10]) {
      c.setLineDash([1.8, 2.4]);
      circle(c, 0, 0, k * range, null, "#d1ccaa40");
    }
    c.setLineDash([]);
    for (let j = 0; j < 9; j++) {
      const a = random() * tau;
      const d = 9.5 + random() * 1.2;
      c.save();
      c.rotate(a);
      for (let i = 0; i < 6; i++) {
        c.beginPath();
        for (let v = -65; v <= 65; v++) {
          const t = v * 0.007;
          const radius =
            d +
            i * 0.22 +
            0.25 * cos(t * 7.3 + j) +
            0.12 * sin(t * 29 + j) +
            0.14 * cos(t * 22 + i * 0.6) +
            sin(t * 41 + 4 * j) * 0.06;
          c.lineTo(sin(t) * radius * k, cos(t) * radius * k);
        }
        c.strokeStyle = i % 2 ? "#d0b68342" : "#72adad40";
        c.lineWidth = 0.8;
        c.stroke();
      }
      c.restore();
    }
    c.save();
    for (let i = 0; i < 8; i++) {
      const len = (i % 2 ? 5.7 : 8.6) * k;
      for (const sign of [-1, 1]) {
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(sign * 0.69 * k, -0.79 * k);
        c.lineTo(0, -len);
        c.fillStyle = sign > 0 ? "#ffe4a816" : "#0a181f30";
        c.fill();
      }
      c.rotate(PI / 4);
    }
    c.restore();
    c.restore();
    for (let i = 0; i < 120; i++) {
      const a = (i * tau) / 120,
        dx = sin(a),
        dy = cos(a);
      const major = i % 5 === 0;
      const inner = r + 0.24 * k,
        outer = r + (major ? 0.77 : 0.51) * k;
      line(
        c,
        dx * inner,
        dy * inner,
        dx * outer,
        dy * outer,
        major ? "#ead29a" : "#ae9d74a8",
        major ? 1.4 : 0.8
      );
      if (i % 15) continue;
      const pos = r + 0.54 * k,
        X = dx * pos,
        Y = dy * pos;
      gem(c, X, Y, k * (i % 30 ? 0.38 : 0.66), "#111e25", brass);
      gem(c, X, Y, k * 0.186, i === 60 ? "#ff8653" : "#ffe7af");
    }
    // North and a two-metre scale use the same projected coordinates.
    c.fillStyle = "#f5d89f";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "600 " + max(10, k * 0.72) + "px Georgia,serif";
    c.fillText("N", 0, -r - 1.47 * k);
    const sx = x - 14 - 2 * k;
    const sy = sx < r + 1.5 * k ? Math.sqrt((r + 1.8 * k) ** 2 - sx ** 2) + 8 : 0;
    line(c, sx, sy - 5, sx + 2 * k, sy - 5, "#d8bb83");
    for (const q of [0, 1, 2]) line(c, sx + q * k, sy - 5, sx + q * k, sy - (q === 1 ? 8 : 11), "#d8bb83");
    c.font = max(10, k * 0.72) + "px sans-serif";
    c.fillText(zoom ? "1 米" : "2 米", sx + k, sy + 5);
    return back;
  }
  function path(c, k, points, stroke, width, finish = null) {
    c.beginPath();
    let last;
    for (const p of points) {
      if (finish && p.ms > finish.ms) break;
      if (last && abs(p.x - last.x) + abs(p.z - last.z) < 0.01) continue;
      c.lineTo(p.x * k, p.z * k);
      last = p;
    }
    if (finish) c.lineTo(finish.x * k, finish.z * k);
    c.lineJoin = c.lineCap = "round";
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
  }
  function knight(c, k, p, echo, unit) {
    const size = max(10, unit * 0.676),
      color = echo ? then : here;
    c.save();
    c.translate(p.x * k, p.z * k);
    c.rotate(-p.angle);
    c.scale(size, size);
    glow(c, 0, 0, 2.2, color + "ac");
    circle(c, 0, 0, 0.89, "#071522", color, 0.128);
    c.beginPath();
    c.moveTo(0, 1.35);
    c.lineTo(-0.61, -0.44);
    c.lineTo(0, -0.17);
    c.lineTo(0.61, -0.44);
    c.closePath();
    c.strokeStyle = "#12181e";
    c.lineWidth = 0.245;
    c.stroke();
    c.fillStyle = echo ? "#a2f5ff" : "#fff0bd";
    c.fill();
    c.restore();
  }
  function pennon(c, k, p, active, color, unit, lift = 0) {
    const d = flagScale(unit, active);
    c.save();
    c.translate(p.x * k, p.z * k);
    c.scale(d, d);
    if (active) glow(c, 0, -11 - lift, 19, color + "ab");
    const light = active ? "#fff3bd" : "#e0bd83";
    gem(c, 0, 0, 4.2, active ? color : "#0d2025", light);
    line(c, 0, -1, 0, -23 - lift, "#0d1623", 4);
    line(c, 0, -1, 0, -23 - lift, light, 1.6);
    c.beginPath();
    c.translate(0, -lift);
    c.moveTo(0, -21);
    c.lineTo(12, -21);
    c.lineTo(9, -16);
    c.lineTo(13, -11);
    c.lineTo(0, -11);
    c.closePath();
    c.fillStyle = active ? color : "#623b26";
    c.strokeStyle = "#06121a";
    c.lineWidth = 3;
    c.stroke();
    c.fill();
    c.strokeStyle = light;
    c.lineWidth = 0.94;
    c.stroke();
    c.restore();
  }

  function field(c, k, u, pose) {
    const f = pose.flag,
      id = u.hunt.standard;
    const color = M.colors[id],
      radius = k * FrostBattleflag.radius[id];
    const x = f.x * k,
      y = f.z * k;
    c.save();
    if (id === 2) {
      line(c, x, y, pose.x * k, pose.z * k, color + "33", 2 * radius);
      line(c, x, y, pose.x * k, pose.z * k, color, 1.9);
      c.setLineDash([3, 5]);
      c.lineDashOffset = -pose.ms * 0.029;
      line(c, x, y, pose.x * k, pose.z * k, "#fbf9ff", 2.5);
    } else {
      const light = c.createRadialGradient(x, y, 0, x, y, radius);
      light.addColorStop(0, color + "60");
      light.addColorStop(0.78, color + "16");
      light.addColorStop(1, color + "62");
      circle(c, x, y, radius, light, color, 1.38);
      c.setLineDash([3, 7]);
      c.lineDashOffset = -pose.ms * 0.007;
      circle(c, x, y, radius * 0.91, null, color + "bf");
    }
    c.restore();
  }
  function course(u, pose) {
    const ui = u.ui,
      { map, preview } = ui;
    const c = resized(map),
      box = mapBox(map),
      { w, h, x, y, k: unit, r } = box;
    if (!unit) return;
    let base = ui.plate;
    if (!base || base.width !== map.width || base.height !== map.height || ui.loupe !== u.zoom) {
      base = ui.plate = plate(map, box, u.record.mode === 14 ? 3 : u.record.zone, u.zoom);
      ui.loupe = u.zoom;
    }
    c.drawImage(base, 0, 0, w, h);
    const eye = (ui.eye = ui.fixed || lens(box, pose, u.zoom)),
      { k } = eye;
    const visible = (p) => hypot(p.x - eye.x, p.z - eye.z) * k <= r + 1;
    c.save();
    c.translate(x - eye.x * k, y - eye.z * k);
    const width = max(1.7, unit * 0.162);
    c.save();
    c.beginPath();
    c.arc(eye.x * k, eye.z * k, r, 0, tau);
    c.clip();
    if (u.zoom) circle(c, 0, 0, k * arena, null, "#c1a264ba", 2);
    if (pose.flag) field(c, k, u, pose);
    let second;
    if (u.overlay) {
      if (u.ms <= u.other.duration) second = FrostPacesetter.at(u.other, u.ms);
      c.setLineDash([3.3, 5]);
      path(c, k, u.shadow, then + "ac", width);
      path(c, k, u.shadow, then, width + 0.9, second);
      c.setLineDash([]);
    }
    path(c, k, u.route, "#0a1015b9", width + 2.17);
    path(c, k, u.route, "#f6c87cbf", width);
    path(c, k, u.route, "#ffdf9c", width + 0.72, pose);
    if (u.mark) {
      for (const p of u.acts) {
        if (p.move === u.mark) gem(c, p.x * k, p.z * k, 4.3, tint[u.mark], "#141f25");
      }
    }
    c.restore();
    const head = u.line.points[0],
      tail = u.line.points.at(-1);
    if (visible(head)) circle(c, head.x * k, head.z * k, width * 2.52, "#0c191c", here, 1.8);
    if (visible(tail))
      gem(c, tail.x * k, tail.z * k, width * 2.96, u.record.result ? "#cf9051" : "#e36e5c", "#ffe6ae");
    const ink = M.colors[u.hunt.standard];
    for (const f of u.line.flags) {
      if (f !== pose.flag && visible(f)) pennon(c, k, f, false, ink, unit);
    }
    const f = pose.flag;
    if (f && visible(f)) {
      pennon(c, k, f, true, ink, unit, rise(pose, f, k));
    } else if (f) {
      const dx = f.x - eye.x,
        dz = f.z - eye.z;
      const t = (r - 3) / hypot(dx, dz);
      gem(c, eye.x * k + t * dx, eye.z * k + t * dz, width * 3, ink, "#f9e6b7");
    }
    if (second && visible(second)) {
      const near = hypot(second.x - pose.x, second.z - pose.z) * k;
      if (near > 10) knight(c, k, second, true, unit);
      else circle(c, second.x * k, second.z * k, max(13.5, unit * 0.92), null, then, 1.63);
    }
    knight(c, k, pose, false, unit);
    if (preview && visible(preview)) {
      circle(c, preview.x * k, preview.z * k, 5.4, "#ffeec8", "#142226", 1.4);
      circle(c, preview.x * k, preview.z * k, 9, null, "#fff4c1");
    }
    c.restore();
  }
  function timeline(u) {
    const canvas = u.ui.tape,
      w = canvas.clientWidth,
      h = canvas.clientHeight;
    const c = resized(canvas);
    if (!w || !h) return;
    const px = (ms) => 10 + ((w - 20) * ms) / (u.line.duration || 1);
    const base = h * 0.5,
      x = px(u.ms);
    const flag = M.colors[u.hunt.standard];
    const d = cap(h / 52, 0.85, 1.39);
    c.fillStyle = "#060d12";
    c.fillRect(10, base - 4.5, w - 20, 9);
    line(c, 10, base, w - 10, base, "#5c737a", 4.4);
    for (let i = 0; i <= 100; i++) {
      const p = 10 + ((w - 20) * i) / 100;
      line(c, p, base - 2, p, base + (i % 5 ? 2 : 6), "#cee7e554");
    }
    line(c, 10, base, x, base, "#dfa658", 4.4);
    line(c, 10, base - 1, x, base - 1, here);
    for (const f of u.line.flags) {
      const a = px(f.ms),
        b = px(f.until);
      line(c, a, base - 7, a, base - 15 * d, "#d0a962", 1.6);
      c.fillStyle = flag + (f.ms <= u.ms && u.ms < f.until ? "ff" : "be");
      c.fillRect(a, base - 14 * d, max(1, b - a), 5.6 * d);
    }
    for (const p of u.acts) {
      const x = px(p.ms),
        y = base + d * 12;
      const ink = tint[p.move] + (u.mark && u.mark !== p.move ? "70" : "ff");
      if (p.move === 6) gem(c, x, y, 4.9 * d, ink, "#11191e");
      else line(c, x, y - 3.7 * d, x, y + 3.7 * d, ink, p.move === u.mark ? 4 : 2.7);
    }
    for (const split of u.line.ends.slice(0, 2)) {
      if (split <= 0 || split === u.line.duration) continue;
      const p = px(split);
      line(c, p, base - 19 * d, p, base + 17 * d, "#f6d3939d");
      gem(c, p, base, 5.7 * d, "#152329", "#eccea0");
    }
    const hover = u.ui.preview;
    if (hover) line(c, px(hover.ms), h * 0.13, px(hover.ms), h * 0.87, "#ffe4b6");
    line(c, x, h * 0.08, x, h * 0.95, "#0c1119", 4.5);
    line(c, x, h * 0.08, x, h * 0.95, "#ffe5ac", 2.1);
    gem(c, x, base, 8 * d, "#935d36", "#fff1c3");
    gem(c, x, base, 4 * d, "#ffeabc");
  }
  function put(el, text) {
    if (el.textContent !== text) el.textContent = text;
  }
  function pressed(el, on) {
    if (el && el.getAttribute("aria-pressed") !== String(on)) el.setAttribute("aria-pressed", String(on));
  }
  function paint(u) {
    const ui = u.ui;
    if (!ui?.root.isConnected) return;
    ui.w = window.innerWidth;
    ui.h = window.innerHeight;
    ui.pixel = window.devicePixelRatio;
    const pose = FrostPacesetter.at(u.line, u.ms);
    const i = stage(u, u.ms),
      f = pose.flag;
    put(ui.at, clock(u.ms));
    ui.tape.setAttribute("aria-valuenow", String(round(u.ms)));
    ui.tape.setAttribute("aria-valuetext", clock(u.ms));
    put(ui.move, moves[pose.move]);
    ui.move.style.color = tint[pose.move];
    put(ui.pace, pose.speed.toFixed(1) + " 米/秒");
    put(ui.leg, phases(u.record)[i]);
    put(ui.speed, speeds[u.rate] + "×");
    if (ui.prior !== u.playing) {
      ui.run.innerHTML = u.playing ? pause : play;
      ui.run.title = u.playing ? "暂停路线　空格" : "播放路线　空格";
      ui.run.setAttribute("aria-label", ui.run.title);
      ui.prior = u.playing;
    }
    pressed(ui.overlay, u.overlay);
    pressed(ui.zoom, u.zoom);
    put(ui.zoom, u.zoom ? "返回全场" : "局部放大");
    ui.rows.forEach((el, n) => pressed(el, n === i));
    ui.jump.forEach((el, n) => pressed(el, n + 2 === u.mark));
    const index = u.line.flags.indexOf(f);
    const total = u.line.flags.length;
    const next = u.line.flags.find((p) => p.ms > u.ms);
    const name = f ? "落旗　" + (index + 1) + " / " + total : "未在场";
    put(ui.flag, name);
    if (f) {
      const d = hypot(f.x - pose.x, f.z - pose.z),
        id = u.hunt.standard;
      const label = id === 2 ? "雷线 " : d <= FrostBattleflag.radius[id] ? "阵内，距旗 " : "阵外，距旗 ";
      put(ui.stats, label + meters(d) + " · 剩余 " + seconds(f.until - u.ms) + " · " + u.stats[index]);
    } else {
      put(
        ui.stats,
        next
          ? "下次落旗　" + clock(next.ms) + "　·　点击箭头定位"
          : total
            ? "最后一面旗已离场。点击箭头重新查看。"
            : "这条路线没有落旗记录。"
      );
    }
    course(u, pose);
    timeline(u);
  }
  return { state, open, page, action, key, refresh, clear };
})();
