"use strict";
// One clock for the visible theatre. No timer, listener or copy of the
// world outlives its panel. Main-game earnings continue while a tale runs.
const FrostStorybook = (() => {
  const B = FrostBallads,
    Q = FrostCompany;
  const panels = new WeakMap();
  const current = () => panels.get(document.getElementById("ballad"));
  const pad = (n) => String(n).padStart(2, "0");
  const glyphs = {
    play: "M6 3l14 9-14 9Z",
    pause: "M7 4v16M17 4v16",
    reset: "M5 10a8 8 0 1 1 1 8M5 4v6h6",
    loop: "M3 11q0-5 5-5h12m-4-4 4 4-4 4M21 13q0 5-5 5H4m4 4-4-4 4-4",
    swap: "M3 8h17l-4-4M21 16H4l4 4",
    lock: "M6 10h12v11H6ZM8 10V7a4 4 0 0 1 8 0v3M12 15v2",
    end: "M5 4l11 8L5 20ZM19 4v16",
    beacon: "M8 20l1-9h6l1 9M6 21h12M7 7l5-4 5 4M9 7v4h6V7ZM5 9l-3-1M19 9l3-1",
  };
  const icon = (k) =>
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round"><path d="' +
    glyphs[k] +
    '"/></svg>';
  const command = (id, name, content, enabled = true) =>
    '<button type="button" data-story="' +
    id +
    '" title="' +
    name +
    '" aria-label="' +
    name +
    '"' +
    (enabled ? "" : " disabled") +
    ">" +
    content +
    "</button>";
  const stage = (i) => '<canvas width="284" height="198" data-leaf="' + i + '" aria-hidden="true"></canvas>';
  function leaf(s, i) {
    const label = Frost.jobs[i].name;
    const n = s.company.wins[i],
      book = B.books[i];
    return (
      stage(i) +
      "<span><strong>" +
      book.title +
      "</strong><small>" +
      label +
      "</small></span>" +
      (B.ready(s, i) ? "<i></i>" : "<em>" + icon("lock") + n + "/" + B.threshold + "</em>")
    );
  }
  function page(s, ui) {
    const real = Frost.route(s),
      first = B.books.findIndex((_, i) => B.ready(s, i));
    if (!B.books[ui.book]) ui.book = B.ready(s, real) || first < 0 ? real : first;
    return (
      '<section id="ballad" aria-label="远征见闻">' +
      '<div class="story-console">' +
      '<section class="story-view">' +
      '<div class="story-stage">' +
      '<canvas width="1800" height="720" id="balladStage" tabindex="0" role="button" aria-label="见闻演出。空格播放或暂停，左右方向键快进快退"></canvas>' +
      '<div class="story-gate" hidden></div>' +
      "</div>" +
      '<div class="story-sub" aria-live="polite"><b></b><span></span></div>' +
      '<div class="story-transport">' +
      command("play", "暂停", icon("pause")) +
      command("restart", "从头播放", icon("reset")) +
      '<time>00:00</time><div class="story-scrub"><input type="range" min="0" max="' +
      B.duration +
      '" step=".01" value="0" aria-label="见闻播放进度"></div><span>00:' +
      pad(B.duration) +
      "</span>" +
      command("loop", "循环播放", icon("loop")) +
      command("end", "跳到本阵形的尾声", icon("end") + "尾声") +
      "</div>" +
      "</section>" +
      '<nav class="story-index" aria-label="选择篇目">' +
      B.books.map((b, i) => command("route-" + i, b.title, leaf(s, i))).join("") +
      "</nav></div>" +
      '<div class="story-cast">' +
      '<div class="story-orders" role="group" aria-label="切换阵形改变尾声"></div>' +
      '<div class="story-troupe" role="group" aria-label="试排已招募的队员"></div>' +
      command("restore", "还原为当前出战阵容", icon("reset") + "还原试排") +
      "</div>" +
      '<footer><span class="story-note"></span><span class="story-crew"></span>' +
      '<button data-act="party" type="button">返回远征 ›</button></footer></section>'
    );
  }
  function cover(el, s, i) {
    const ready = B.ready(s, i),
      wins = Math.min(B.threshold, s.company.wins[i]);
    const button = el.querySelector('[data-story="route-' + i + '"]');
    if (button.dataset.wins === String(wins)) return;
    button.dataset.wins = String(wins);
    button.dataset.locked = String(!ready);
    button.style.setProperty("--route", tint(i));
    button.innerHTML = leaf(s, i);
    const caption =
      B.books[i].title +
      " · " +
      Frost.jobs[i].name +
      (ready ? " · 演出" : " · 完成 " + wins + "/" + B.threshold + " 战");
    button.title = caption;
    button.setAttribute("aria-label", caption);
    const canvas = button.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const draw = () => {
      Expedition.postcard(canvas, i);
      if (!ready) return;
      const actor = FrostBalladArt.sheet(i);
      if (!actor.naturalWidth) return;
      const cell = [0, 7, 2, 3][i];
      ctx.fillStyle = "#080b1c87";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(actor, (cell % 6) * 432, Math.floor(cell / 6) * 320, 432, 320, -33, 0, 284, 210);
    };
    draw();
    if (ready && !FrostBalladArt.sheet(i).complete) FrostBalladArt.sheet(i).decode().then(draw, draw);
  }
  const tint = (i) => Q.colors[i];
  function roles(b) {
    const { root, s, chapter, ui } = b;
    const book = B.books[ui.book],
      role = chapter ? B.draft(chapter.state) : B.draft(s);
    const takeFocus = root.querySelector(":focus")?.dataset.story;
    const formations = root.querySelector(".story-orders"),
      troupe = root.querySelector(".story-troupe");
    formations.innerHTML = Q.orders
      .map((o, i) => {
        const open = s.party >= o.level;
        const order = book.orders[i][0];
        const tip = open ? "试排" + o.name + " · " + order : "小队达到 " + o.level + " 级可用";
        return command(
          "order-" + i,
          tip,
          "<b>" + o.name + "</b><small>" + (open ? order : "小队 Lv." + o.level) + "</small>",
          !!chapter && open,
        );
      })
      .join("");
    for (const btn of formations.children)
      btn.setAttribute("aria-pressed", String(btn.dataset.story === "order-" + role.formation));
    troupe.innerHTML = Q.lanes
      .map((lane, j) => {
        const id = role.actors[j],
          off = id === undefined,
          other = (id + 3) % 6;
        const active = !off && !!s.company.rank[other],
          name = off ? "小队 Lv." + Q.unlock[j] : Q.party[id].name;
        const title = off
          ? "小队达到 " + Q.unlock[j] + " 级解锁" + lane
          : active
            ? "换成" + Q.party[other].name + "试演"
            : "招募" + Q.party[other].name + "后可换角";
        return command(
          "cast-" + j,
          title,
          (!off ? '<canvas width="132" height="164" aria-hidden="true"></canvas>' : icon("lock")) +
            "<span><small>" +
            lane +
            "</small><b>" +
            name +
            "</b></span>" +
            (active ? icon("swap") : ""),
          !!chapter && active,
        );
      })
      .join("");
    for (const [j, id] of role.actors.entries()) {
      const btn = troupe.children[j];
      btn.dataset.hero = String(id);
      btn.style.setProperty("--voice", Q.party[id].color);
      Expedition.member(btn.querySelector("canvas"), id, 2, s);
    }
    const changed =
      role.formation !== s.company.formation || role.actors.some((id, k) => s.company.active[k] !== id);
    by(root, "restore").disabled = !changed;
    const wake = chapter && B.signal(chapter.state);
    const crew = root.querySelector(".story-crew");
    if (wake) {
      const { call, pair, cooldown } = FrostSeaway.crew(chapter.state);
      const person = Q.party[call.hero].name;
      crew.innerHTML =
        icon("beacon") +
        call.name +
        " · " +
        call.skill +
        "　" +
        (pair ? person + "配合 · " : "冷却 ") +
        cooldown +
        " 秒";
      crew.title =
        "本线引航试排 · " + call.role + call.name + "。带上" + person + "时，航技冷却从 24 秒缩至 19 秒。";
    } else {
      crew.textContent = "";
      crew.removeAttribute("title");
    }
    const note = root.querySelector(".story-note");
    note.textContent = chapter
      ? changed
        ? "仅本次试排 · 出战编队和收益不变"
        : "切换阵形改写尾声，换人听新对白。"
      : "在对应路线完成 " + B.threshold + " 战解锁见闻。";
    if (takeFocus) by(root, takeFocus)?.focus({ preventScroll: true });
  }
  const by = (root, key) => root.querySelector('[data-story="' + key + '"]');
  function title(button, value) {
    button.setAttribute("aria-label", value);
    button.title = value;
  }
  function transport(b) {
    const { root, chapter, playing, loop, stage } = b;
    const lock = !chapter;
    for (const button of root.querySelectorAll(".story-transport button,input")) button.disabled = lock;
    const play = by(root, "play"),
      cycle = by(root, "loop");
    const running = !lock && playing;
    const label = running ? "暂停" : "播放";
    play.innerHTML = icon(running ? "pause" : "play");
    title(play, label + " · 空格");
    cycle.setAttribute("aria-pressed", String(loop));
    title(cycle, loop ? "取消循环播放" : "循环播放");
    stage.tabIndex = lock ? -1 : 0;
    stage.setAttribute("aria-disabled", String(lock));
    stage.title = label + " · 空格　快退或快进 · ← →";
    root.dataset.playing = String(running);
  }

  function paint(b, time) {
    const { root, chapter, stage, ui, feedback, slider } = b;
    const card = B.books[ui.book];
    const cue = chapter ? B.sample(chapter, time) : { who: card.name, line: card.rumor };
    const progress = chapter ? chapter.time : 0;
    const ready = chapter && FrostBalladArt.sheet(ui.book).naturalWidth;
    if (ready || (chapter && FrostBalladArt.sheet(ui.book).complete)) {
      Expedition(stage, chapter.state, false, null, feedback, chapter);
    } else Expedition.postcard(stage, ui.book);
    root.querySelector("time").textContent = "00:" + pad(Math.floor(progress));
    slider.value = String(progress);
    slider.style.setProperty("--now", (progress / B.duration) * 100 + "%");
    if (b.cue !== cue) {
      const sub = root.querySelector(".story-sub"),
        id = cue.id;
      sub.querySelector("b").textContent = cue.who;
      sub.querySelector("span").textContent = cue.line;
      sub.style.setProperty("--speaker", id !== undefined ? Q.party[id].color : tint(ui.book));
      for (const button of root.querySelectorAll("[data-hero]"))
        button.classList.toggle("speaking", Number(button.dataset.hero) === id);
      b.cue = cue;
    }
  }
  function track(b, chapter, time, playing) {
    const { s, root, ui } = b,
      i = ui.book;
    b.chapter = chapter;
    if (chapter) b.role = B.draft(chapter.state);
    b.playing = !!chapter && !!playing;
    b.completed = false;
    b.cue = null;
    b.clock = null;
    root.dataset.route = String(i);
    root.dataset.open = String(!!chapter);
    const cover = root.querySelector(".story-gate");
    cover.hidden = !!chapter;
    if (!chapter) {
      const n = s.company.wins[i];
      cover.innerHTML =
        icon("lock") +
        "<strong>" +
        B.books[i].title +
        "</strong><span>" +
        Frost.jobs[i].name +
        "　" +
        n +
        " / " +
        B.threshold +
        " 战</span>";
      cover.style.setProperty("--won", (n * 100) / B.threshold + "%");
    }
    root.style.setProperty("--crest", tint(i));
    for (const [j, button] of [...root.querySelector(".story-index").children].entries())
      button.setAttribute("aria-pressed", String(j === i));
    roles(b);
    transport(b);
    paint(b, time);
    if (chapter) {
      const sheet = FrostBalladArt.sheet(i);
      if (!sheet.complete) {
        const resume = () => {
          if (b.chapter !== chapter || !root.isConnected) return;
          b.clock = null;
          paint(b, chapter.time);
        };
        sheet.decode().then(resume, resume);
      }
    }
  }
  function toggle(b) {
    if (!b.chapter) return;
    if (b.chapter.time >= B.duration) paint(b, 0);
    b.playing = !b.playing;
    b.completed = false;
    b.clock = null;
    transport(b);
  }
  function seek(b, time) {
    b.completed = false;
    b.clock = null;
    if (time >= B.duration && b.playing) {
      b.playing = false;
      transport(b);
    }
    paint(b, time);
  }
  function act(b, key) {
    const { s, ui, chapter } = b;
    const [op, param] = key.split("-"),
      i = Number(param);
    if (op === "route") {
      if (!B.books[i] || i === ui.book) return;
      const cast = b.role || B.draft(s);
      ui.book = i;
      track(b, B.chapter(s, i, cast), 0, true);
      return;
    }
    if (!chapter) return;
    if (op === "play") toggle(b);
    if (op === "restart") {
      b.playing = true;
      seek(b, 0);
      transport(b);
    }
    if (op === "end") {
      b.playing = true;
      seek(b, chapter.script[4].at);
      transport(b);
    }
    if (op === "loop") {
      b.loop = !b.loop;
      if (b.loop && chapter.time === B.duration) return toggle(b);
      transport(b);
    }
    if (["order", "cast", "restore"].includes(op)) {
      const role = op === "restore" ? B.draft(s) : B.draft(chapter.state);
      let cue = 0;
      if (op === "order") {
        if (i === role.formation) return;
        role.formation = i;
        cue = 4;
      } else if (op === "cast") {
        if (!Q.lanes[i]) return;
        role.actors[i] = (role.actors[i] + 3) % 6;
        cue = i + 1;
      }
      const other = B.chapter(s, ui.book, role);
      if (!other) return;
      // A later recast returns to the line it changed. Before that line
      // continue uninterrupted. Paused examinations always stay paused.
      const t = cue ? Math.min(chapter.time, other.script[cue].at) : chapter.time;
      // Only a natural ending may restart itself when recast. Seeking
      // to the final frame with End or the mouse preserves the pause.
      track(b, other, t, b.playing || (cue && b.completed));
    }
  }
  function open(s, ui, feedback = 1) {
    const root = document.getElementById("ballad");
    const stage = root.querySelector("canvas#balladStage"),
      slider = root.querySelector("input");
    const b = { s, ui, root, stage, feedback, slider, loop: false, clock: null };
    panels.set(root, b);
    for (let i = 0; i < 4; i++) cover(root, s, i);
    root.addEventListener("click", (e) => {
      const button = e.target.closest("[data-story]");
      if (button && !button.disabled) {
        e.stopPropagation();
        act(b, button.dataset.story);
      } else if (e.target === stage) toggle(b);
    });
    slider.addEventListener("input", () => seek(b, slider.valueAsNumber));
    track(b, B.chapter(s, ui.book), 0, true);
  }
  function key(e) {
    const b = current();
    if (!b?.chapter || e.metaKey || e.ctrlKey || e.altKey) return false;
    if (e.code === "Space" || (e.code === "Enter" && e.target === b.stage)) {
      if (e.target.closest?.("button") && !e.target.dataset.story) return false;
      e.preventDefault();
      if (!e.repeat) toggle(b);
      return true;
    }
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.code)) return false;
    const delta = e.shiftKey ? 0.25 : 2;
    const value =
      e.code === "Home"
        ? 0
        : e.code === "End"
          ? B.duration
          : b.chapter.time + (e.code === "ArrowRight" ? delta : -delta);
    e.preventDefault();
    seek(b, value);
    return true;
  }
  function frame(now, feedback = 1, cue = null) {
    const b = current();
    if (!b?.chapter) return;
    const { chapter } = b;
    if (!b.playing || document.hidden || !FrostBalladArt.sheet(b.ui.book).complete) {
      b.clock = null;
      return;
    }
    const elapsed = now - (b.clock ?? now);
    if (elapsed < 32 && b.clock !== null) return;
    b.feedback = feedback;
    b.clock = now;
    let time = chapter.time + (elapsed > 720 ? 0 : Math.max(0, elapsed) * 0.001);
    if (time >= B.duration) {
      if (b.loop) time %= B.duration;
      else {
        time = B.duration;
        b.playing = false;
        b.completed = true;
        transport(b);
      }
    }
    if (cue) {
      const sound = B.sound(
        chapter.plan,
        FrostScenic.beat(chapter.state.tick),
        FrostScenic.beat(B.tick(time)),
      );
      if (sound) cue(sound.id, sound.finish, sound.crit, 0, chapter.route, true);
    }
    paint(b, time);
  }
  function arrive(s) {
    const b = current();
    if (!b || s !== b.s) return;
    for (let i = 0; i < 4; i++) cover(b.root, s, i);
    const milestones = b.root.closest(".camp").querySelector('[data-act="campTab:2"]');
    if (milestones) milestones.textContent = "路线委托" + (FrostCamp.pending(s) ? " ◆" : "");
    if (!b.chapter) track(b, B.chapter(s, b.ui.book, b.role), 0, true);
  }
  return { page, open, arrive, key, frame };
})();
