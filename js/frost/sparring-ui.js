"use strict";
// A guest of the current armoury or sealed offer. A comparison can be
// dismissed at any point, including in the middle of a batch or a pose.
const FrostSparringUI = (() => {
  const S = FrostSparring,
    A = FrostArsenal,
    Stage = FrostSparringStage;
  const requests = new WeakMap();
  const entry = `<button type="button" class="sp-enter" data-act="spar" aria-keyshortcuts="Y" title="两套装备同场试打 · 可批量推演 · 不消耗材料">双台试锋<kbd>Y</kbd></button>`;
  const keycap = (k) => `<kbd>${k}</kbd>`;
  function bind(read) {
    const button = document.querySelector('#content [data-act="spar"]');
    if (button) requests.set(button, read);
  }
  const txt = (n, d = 0) =>
    n.toLocaleString("zh-CN", { minimumFractionDigits: d, maximumFractionDigits: d });
  const when = (tick) => (tick / S.hz).toFixed(3);
  const time = (tick) => when(tick) + " 秒";
  const symbol = `<svg class="sp-seal" aria-hidden="true" viewBox="0 0 50 50" fill="none" stroke="currentColor">
   <path d="M25 1 43 12V30L25 49 7 30V12Z M25 6 38 14V29L25 43 12 29V14Z" stroke-width=".8"/>
   <path d="M4 3 12 7 35 33 33 35 7 12Z M16 30 7 39 12 43 20 33 M39 27 27 39 M34 34 42 42 M46 3 38 7 27 20 31 23 43 12Z M21 27 16 32 M13 28 23 38" fill="#503112" stroke-width="1.8"/>
   <path d="M25 8 28 13 25 18 22 13Z M39 40l3-3 4 4-4 4-4-4Z M8 37l4 4-4 4-4-4Z" fill="currentColor"/>
 </svg>`;
  const button = (cmd, label, title = "", cl = "") =>
    `<button type="button" data-sp="${cmd}" class="${cl}" title="${title}">${label}</button>`;
  const side = (i) => `<section class="sp-side sp-${i}">
   <div class="sp-slot" aria-hidden="true"></div>
   <div class="sp-tag"><small>${i ? "右台" : "左台"}</small> <span class="sp-grip"></span></div>
   <select aria-label="${i ? "右台" : "左台"}装备" data-item="${i}"></select>
   ${i ? button("carry", "带回试穿", "返回并预选右台的实物或兵型，确认前不会穿戴、改型或领取", "sp-carry") : ""}
 </section>`;
  const page = () => `<div class="sp-frame">
   <header>${symbol}<h2 id="spar-title">双台试锋</h2>
   <nav aria-label="试锋打法">${S.modes.map((q, i) => button("mode:" + i, keycap(i + 1) + q.name, q.hint)).join("")}</nav>
   <select aria-label="试锋目标" class="sp-target"></select>
   ${button("pool", "批量推演" + keycap("B"), "一次比较七种兵型、同部位装备、存档配装或猎获", "sp-pool-button")}
   ${button("auto", "自动配装" + keycap("A"), "自动比较背包、私库和原装的全身搭配", "sp-auto")}
   ${button("close", "返回" + keycap("Esc"), "退出试锋，保留原先选择", "sp-close")}
   </header>
   <div class="sp-lineup">${side(0)}${side(1)}</div>
   <div class="sp-field">
     <div class="sp-canvas" role="img" aria-label="两套装备在同样条件下的战斗。拖动旋转，滚轮缩放，双击复位。"></div>
     <div class="sp-ridge"></div>
     <div class="sp-cover" role="status">
       ${symbol}<strong>正在试锋</strong><progress max="100" value="0"></progress><span></span>
     </div>
     <div class="sp-glass">
       ${[0, 1].map((i) => `<section class="sp-${i}"><div class="sp-live"></div><div class="sp-blow"></div></section>`).join("")}
     </div>
     <section class="sp-batch" aria-label="批量推演" hidden>
       <div class="sp-batch-top">
         <strong>批量推演</strong>
         <select class="sp-source" aria-label="推演对象"></select>
         <div class="sp-count"><span role="status"></span><progress max="1"></progress></div>
         ${button("pool", "回到双台", "返回刚才的时间点")}
       </div>
       <div class="sp-pins" hidden>${button("fix", "指定实物" + keycap("X"), "从背包或私库指定实物，其余部位交给试锋", "sp-specify")}
       ${A.slots.map((n, i) => button("pin:" + i, n, "保留身上" + n + "，再次点击可更换")).join("")}<i></i>
       ${button("chest", "使用私库", "同时比较私库里的实物")}${button("protect", "保护锁定", "保留身上已锁定的装备，不借用其他锁定物品")}</div>
       <p class="sp-explain"></p>
       <div class="sp-grid"><table><thead><tr><th scope="col">配装</th>
       ${S.modes.map((m, i) => `<th scope="col">${button("sort:" + i, m.name, "按九场均值排序")}</th>`).join("")}
       <th scope="col">放到台上</th></tr></thead><tbody></tbody></table></div>
     </section>
   </div>
   <div class="sp-stats">
     <div class="sp-sum sp-0"></div>
     <div class="sp-diff"></div>
     <div class="sp-sum sp-1"></div>
   </div>
   <div class="sp-timeline">
     <div class="sp-times"><b>本场</b><b>1 秒</b><b>2 秒</b><b>3 秒</b><b>4 秒</b></div>
     <div class="sp-track" role="slider" tabindex="0" aria-label="战斗回放。左右方向键逐帧，上下跳到前后落点。" aria-valuemin="0" aria-valuemax="${S.ticks}" aria-valuenow="0">
       <div class="sp-trail sp-0"></div><div class="sp-trail sp-1"></div>
       <div class="sp-hand"></div>
     </div>
   </div>
   <footer>${button("play", "播放", "空格 · 继续或暂停", "sp-play")}
     ${button("prior", "上一击", "↑ 上一击 · ← 上一帧")}
     ${button("next", "下一击", "↓ 下一击 · → 下一帧")}
     <output class="sp-clock">0.000 / 4 s</output>
     <i></i>
     ${button("speed", "半速", "G 切换速度")}
     ${button("tilt", "俯视", "C 切换视角")}
     ${button("home", "复位", "双击画面或按 0 恢复初始视角")}
     ${button("hear", "听右台", "M 选择一台听武器接触声，避免叠音")}
   </footer>
   <div class="sp-note"><span></span><span>拖动旋转　滚轮缩放　← → 逐帧</span></div>
 </div>`;
  function names(row) {
    if (row.preview?.kind === "outfit") return row.label;
    const piece = row.s.equip[row.slot],
      name = Frost.gearName(piece);
    return row.label + "　" + name;
  }
  function summary(el, b, dist, defend) {
    const r = b.result;
    const cols = defend
      ? [
          ["本场承伤", txt(r.taken)],
          ["格挡", r.blocks],
          ["吸收", txt(r.absorbed)],
          ["余血", txt(r.hp) + " / " + txt(r.max)],
        ]
      : [
          ["本场伤害", txt(r.total)],
          ["首击", b.first ? when(b.first.tick) + "s" : "—"],
          ["峰值", txt(r.peak)],
          ["暴击", r.crits + " / " + r.hits],
        ];
    el.innerHTML = `<div class="sp-avg"><small>九场均${defend ? "承伤" : "伤"}</small><strong>${txt(dist.mean, 1)}</strong></div>${cols.map(([label, value]) => `<div><small>${label}</small><b>${value}</b></div>`).join("")}`;
    el.title =
      `九场范围 ${dist.low}–${dist.high} · 本场${defend ? "承受" : "造成"}　${(defend ? r.wounds : r.dealt).map((v, i) => ["物理", "火焰", "寒冰", "雷电"][i] + " " + v).join("　")}` +
      (defend
        ? ""
        : "　发力 " +
          r.sweet +
          "/" +
          r.measured +
          "　破防 " +
          r.breaks +
          "　符文 " +
          r.bursts +
          "　热裂 " +
          r.shocks +
          "　传导 " +
          r.arcs);
  }
  function verdict(el, v, defend) {
    const num = v.percent ?? v.delta,
      eq = v.delta === 0;
    el.dataset.change = eq ? "" : v.benefit > 0 ? "up" : "down";
    el.innerHTML = `<small>右台${defend ? "承伤" : "伤害"}</small><strong>${eq ? "持平" : (num > 0 ? "+" : "−") + txt(Math.abs(num), 1) + (v.percent == null ? "" : "%")}</strong><span>${v.wins}胜 ${v.ties}平 ${v.losses}负</span>`;
    el.title = `按九场平均${defend ? "承伤比较，越低越好" : "输出比较，越高越好"}。右台与左台相差 ${txt(v.delta, 1)}。每对试打使用同一起始随机数，出招次数会影响后续判定。`;
  }
  const events = (m, defend) => {
    if (!m) return "";
    const list = [];
    if (m.crits) list.push("暴击");
    if (m.breaks) list.push("破防");
    if (m.blocks) list.push("格挡");
    if (m.ward) list.push("吸收 " + m.ward);
    if (m.shocks) list.push("热裂");
    if (m.arcs) list.push("传导");
    if (m.bursts) list.push("符文");
    if (m.plates) list.push("脱甲");
    if (m.sweet) list.push("发力");
    const school = m.schools
      .map((n, j) => (n ? ["物理", "火焰", "寒冰", "雷电"][j] + " " + txt(n) : ""))
      .filter(Boolean);
    return [time(m.tick), defend ? "承伤 " + txt(m.wound) : "伤害 " + txt(m.out), ...school, ...list].join(
      " · "
    );
  };
  const step = (mark, defend) => (defend ? mark.wound + mark.ward : mark.out);
  function marks(trails, lanes, defend) {
    const peak = Math.max(1, ...lanes.flatMap((l) => l.measure.marks.map((m) => step(m, defend))));
    lanes.forEach((lane, i) => {
      const track = trails[i];
      track.replaceChildren();
      for (const m of lane.measure.marks) {
        const r = document.createElement("i");
        r.style.left = (100 * m.tick) / S.ticks + "%";
        r.style.setProperty("--rise", 15 + 78 * Math.sqrt(step(m, defend) / peak) + "%");
        r.className = m.crits || m.blocks ? "sp-star" : m.breaks ? "sp-break" : "";
        r.dataset.at = m.tick;
        r.title = (i ? "右台　" : "左台　") + events(m, defend) + "　" + lane.caption(m.tick);
        track.append(r);
      }
    });
  }

  function open(g, host, source, hear, carry, reward = null, automatic = false) {
    if (host.sparring || !source || source.disabled || !source.isConnected) return false;
    const request = requests.get(source)?.();
    if (!request) return false;
    const menu = S.options(g, request);
    if (!menu) return false;
    const book = request.auto && FrostOutfitter.open(g);
    const empty = request.auto && !book && !g.s.bag.length && !g.s.kits.chest.length;
    const mixed = { title: "自动配装", items: [] };
    const mix = { chest: true, protect: true, pins: 0, result: null, chosen: FrostOutfitter.loose() };
    const catalogue = book && FrostOutfitter.describe(book).groups.flat();
    const wanted = book && catalogue.find((r) => r.id === FrostOutfitter.identify(book, reward));
    if (wanted) mix.chosen[wanted.slot] = wanted.id;
    let picking = null;
    const fixed = menu.entries.length;
    if (book) menu.groups.push(mixed);
    const dialog = document.createElement("dialog");
    dialog.id = "sparring";
    dialog.lang = "zh-CN";
    dialog.setAttribute("aria-labelledby", "spar-title");
    dialog.innerHTML = page();
    document.body.append(dialog);
    const get = (q) => dialog.querySelector(q);
    const all = (q) => Array.from(dialog.querySelectorAll(q));
    const controls = (cmd) => get('[data-sp="' + cmd + '"]');
    const stage = get(".sp-canvas"),
      cover = get(".sp-cover"),
      hint = get(".sp-note span"),
      target = get(".sp-target"),
      track = get(".sp-track"),
      hand = get(".sp-hand"),
      trails = all(".sp-trail"),
      sums = all(".sp-sum"),
      delta = get(".sp-diff"),
      table = get(".sp-batch"),
      sourceList = get(".sp-source"),
      grid = get("tbody"),
      count = get(".sp-count"),
      clock = get(".sp-clock"),
      captions = all(".sp-blow"),
      tallies = all(".sp-live"),
      selectors = all("[data-item]"),
      players = [menu.base, menu.right],
      ledger = S.ledger(),
      rates = [0.25, 0.5, 1],
      lanes = [null, null];
    const camera = { angle: 0, zoom: 1, high: false };
    const paused = () => !host.feedback || dialog.matches(":not([open])");
    const wake = () => {
      dirty = true;
    };
    let audible = null,
      scrubbing = false,
      dragging = null,
      active = false,
      dirty = false,
      disposed = false,
      playing = false,
      duct = 1;
    let mode = 0,
      dummy = 0,
      beast = 0,
      index = 0,
      elapsed = 0,
      speed = 1,
      list = menu.first,
      sort = mode;
    let context,
      observer,
      listing,
      job,
      dirtyTable = 0,
      failed = false,
      first = true;
    let ticks = [],
      reviewTime = 0;
    const goal = () => (mode === 3 ? beast : dummy);
    const set = (e, v) => {
      if (e.textContent !== v) e.textContent = v;
    };
    function messages() {
      set(controls("play"), playing ? "Ⅱ  暂停" : index === S.ticks ? "↺  重播" : "▶  播放");
      set(controls("speed"), ["¼ 倍速", "½ 倍速", "正常速度"][speed]);
      set(controls("hear"), g.s.sound ? ["听左台", "听右台", "静音"][duct] : "声音已关");
      controls("hear").disabled = !g.s.sound;
      controls("tilt").setAttribute("aria-pressed", String(camera.high));
      set(controls("tilt"), camera.high ? "平视" : "俯视");
      hint.textContent = S.modes[mode].hint + "。按实物试打，原配装和物资不变。";
    }
    function halt() {
      if (playing) wake();
      playing = false;
      audible = null;
      elapsed = 0;
      reviewTime = 0;
      messages();
    }
    function choosePlayers() {
      for (const [i, input] of selectors.entries()) {
        const item = players[i],
          s = item.s,
          arm = FrostFencing.weapon(s);
        input.value = String(item.id);
        input.title = names(item) + " · 按原始实物展示，临时忽略外观衣装";
        const line = input.parentElement;
        line.querySelector(".sp-grip").textContent = A.names[0][arm] + " · " + FrostFencing.forms[arm].name;
        line.querySelector(".sp-slot").innerHTML = FrostArmory.icon(s.equip[item.slot], s.tide);
      }
      for (const [i, b] of all('[data-sp^="mode:"]').entries())
        b.setAttribute("aria-pressed", String(mode === i));
      const to = players[1].preview;
      controls("carry").hidden = !to || !carry;
      set(
        controls("carry"),
        to?.kind === "outfit" ? "核对换装" : to?.kind === "storm" ? "带回猎获页" : "带回试穿"
      );
      target.replaceChildren();
      for (const [i, name] of S.targets(g.s, mode).entries()) target.add(new Option(name, i));
      target.value = String(goal());
      target.title = mode === 3 ? "通关前一区域后开放对应异兽" : "两台同时切换，轻重甲靶可被击退";
    }
    function start() {
      halt();
      failed = false;
      active = false;
      first = true;
      dragging = null;
      index = elapsed = 0;
      ticks = [];
      choosePlayers();
      dialog.dataset.state = "preparing";
      cover.hidden = false;
      get(".sp-cover strong").textContent = "正在试锋";
      get(".sp-cover span").textContent = "准备两台装备";
      get(".sp-cover progress").value = 0;
      controls("pool").disabled = false;
      for (const s of sums) s.replaceChildren();
      delta.replaceChildren();
      for (const t of trails) t.replaceChildren();
      for (const label of captions) delete label.dataset.tick;
      hand.style.left = "0";
      clock.textContent = "0.000 / 4 s";
      track.setAttribute("aria-valuenow", "0");
      track.setAttribute("aria-valuetext", "正在试锋");
      for (const b of all("footer button")) b.disabled = true;
      for (const [i, item] of players.entries()) {
        const old = lanes[i];
        if (old?.s === item.s && old.bout.mode === mode && old.bout.target === goal()) continue;
        old?.dispose();
        lanes[i] = Stage.lane(host, item.s, mode, goal());
      }
    }
    function scores() {
      for (const [i, l] of lanes.entries()) ledger.record(players[i], mode, goal(), l.results);
      ticks = Array.from(new Set(lanes.flatMap((l) => l.measure.marks.map((m) => m.tick)))).sort(
        (a, b) => a - b
      );
      const v = S.paired(lanes[0].results, lanes[1].results, mode),
        defend = mode === 3;
      summary(sums[0], lanes[0].measure, v.a, defend);
      summary(sums[1], lanes[1].measure, v.b, defend);
      verdict(delta, v, defend);
      marks(trails, lanes, defend);
      dialog.dataset.state = "measured";
      get(".sp-cover strong").textContent = "准备演武场";
    }
    function finish() {
      for (const l of lanes) l.light();
      active = true;
      dirty = true;
      dialog.dataset.state = "ready";
      for (const b of all("footer button")) b.disabled = false;
      controls("prior").disabled = controls("next").disabled = !ticks.length;
      cover.hidden = true;
      playing = !paused();
      index = playing ? 0 : (ticks[0] ?? 0);
      messages();
    }
    function prepare() {
      if (first) {
        first = false;
        return;
      }
      const end = performance.now() + 12;
      do {
        const lane = lanes[0].frame <= lanes[1].frame ? lanes[0] : lanes[1];
        if (lane.frame >= S.bouts && dialog.dataset.state === "preparing") {
          scores();
          break;
        }
        if (lane.frame === Stage.frames) return finish();
        lane.prepare();
      } while (performance.now() < end);
      const value = Math.round(((lanes[0].frame + lanes[1].frame) * 50) / Stage.frames);
      get(".sp-cover progress").value = value;
      get(".sp-cover span").textContent = "演武与逐击记录　" + value + "%";
    }
    function seek(tick, play = false) {
      if (!active) return;
      index = Frost.clamp(Math.round(tick), 0, S.ticks);
      dirty = true;
      if (!play) halt();
      if (index === S.ticks && playing) halt();
    }
    function contact(step) {
      const t =
        step > 0
          ? (ticks.find((t) => t > index) ?? ticks[0])
          : (ticks.findLast((t) => t < index) ?? ticks.at(-1));
      if (t !== undefined) seek(t);
    }
    function update(dt) {
      // Never cross an impact unseen. Even an overloaded GPU gets one paint
      // at the real contact before the two reels resume on the same tick.
      if (!playing || document.hidden) return;
      if (reviewTime > 0) {
        const d = Math.min(reviewTime, dt);
        dt -= d;
        reviewTime -= d;
      }
      elapsed = Math.min(6, elapsed + dt * S.hz * rates[speed]);
      const next = Math.min(S.ticks, index + Math.floor(elapsed));
      if (next <= index) return;
      const at = ticks.find((t) => t > index && t <= next);
      const frame = at ?? next;
      elapsed -= frame - index;
      seek(frame, true);
      if (at !== undefined) audible = at;
    }
    function paint() {
      if (!dirty || !active) return;
      const end = performance.now() + 14;
      // A jump forward can ask for many new poses at once. Keep accepting
      // keyboard, drag and cancel events until both stages catch up.
      for (;;) {
        const next = lanes[0].bout.tick <= lanes[1].bout.tick ? lanes[0] : lanes[1];
        if (next.bout.tick >= index) break;
        next.prepare();
        if (performance.now() >= end && next.bout.tick < index) {
          if (!playing) {
            hand.style.left = (100 * index) / S.ticks + "%";
            clock.textContent = "演算 " + when(index) + "s";
          }
          return;
        }
      }
      dirty = false;
      context.render(lanes, index, camera, !playing && !dragging && !scrubbing);
      if (audible === index) {
        reviewTime = Math.max(...lanes.map((l) => l.stops.get(index) || 0));
        const l = lanes[duct],
          sound = l?.sounds.get(index);
        if (g.s.sound && sound) hear?.(sound, duct, l.view.camera);
      }
      audible = null;
      const defend = mode === 3;
      hand.style.left = (100 * index) / S.ticks + "%";
      clock.textContent = when(index) + " / 4 s";
      track.setAttribute("aria-valuenow", String(index));
      track.setAttribute("aria-valuetext", time(index));
      for (const [i, lane] of lanes.entries()) {
        const b = lane.bout,
          p = b.tape[index],
          m = b.marks.findLast((m) => m.tick <= index);
        set(tallies[i], (defend ? "承伤 " : "伤害 ") + txt(defend ? p.taken : p.total));
        const label = captions[i];
        label.hidden = !m;
        if (!m) continue;
        if (label.dataset.tick !== String(m.tick)) {
          const hit = defend ? m.wound : m.out;
          label.dataset.tick = m.tick;
          label.dataset.crit = m.crits ? "true" : "false";
          label.replaceChildren();
          const heading = document.createElement("span"),
            note = document.createElement("span");
          heading.textContent = when(m.tick) + "s　" + (defend ? "−" : "") + txt(hit);
          note.textContent =
            lane.caption(m.tick) ||
            events(m, defend).split(" · ").slice(2).join(" · ") ||
            (defend ? "承伤" : "命中");
          label.append(heading, note);
          label.title = events(m, defend) + " · " + note.textContent;
        }
        label.classList.toggle("sp-fresh", index - m.tick <= 4);
      }
    }

    function populate() {
      for (const [i, input] of selectors.entries()) {
        input.replaceChildren();
        for (const group of menu.groups) {
          if (group === mixed && group.items.length < 2) continue;
          const opt = document.createElement("optgroup");
          opt.label = group.title;
          for (const item of group.items)
            if (group !== mixed || item !== menu.base) opt.append(new Option(names(item), item.id));
          input.add(opt);
        }
        input.onchange = () => seat(i, menu.entries[Number(input.value)]);
      }
    }
    function editWish(preview = mix) {
      if (!book || picking) return;
      picking = FrostOutfitterUI.open(dialog, book, preview, request.preferred, (draft) => {
        picking = null;
        if (draft) {
          Object.assign(mix, draft);
          refreshMix();
        }
        controls("fix").focus({ preventScroll: true });
      });
    }
    function filter(filter, index) {
      if (filter === "pin") {
        if (mix.chosen[index] >= 0) mix.chosen[index] = -1;
        else mix.pins ^= 1 << index;
      }
      if (filter === "chest") mix.chest = !mix.chest;
      if (filter === "protect") mix.protect = !mix.protect;
      if (FrostOutfitter.validate(book, mix.pins, mix.chest, mix.protect, mix.chosen).issue) {
        // Keep the selected item and ask for an explicit alternative.
        const preview = { ...mix };
        if (filter === "chest") mix.chest = !mix.chest;
        if (filter === "protect") mix.protect = !mix.protect;
        return editWish(preview);
      }
      refreshMix();
    }
    function refreshMix() {
      mix.result = null;
      mixed.items = [];
      menu.entries.length = fixed;
      for (const [i, player] of players.entries()) if (player.id >= fixed) players[i] = menu.base;
      populate();
      choosePlayers();
      batch();
    }
    function propose() {
      const progress = count.lastChild;
      progress.removeAttribute("value");
      set(count.firstChild, "正在筛选");
      set(get(".sp-explain"), "点选要保留的部位。从身上、背包和可用私库里挑选实物，最多十二套参加试锋。");
      listing = false;
      job = { search: FrostOutfitter.search(book, mix.pins, mix.chest, mix.protect, mix.chosen) };
      grid.replaceChildren();
    }
    function shortlist(end) {
      do {
        const step = job.search.next();
        if (step.done) {
          mix.result = step.value;
          mixed.items = [menu.base];
          for (const plan of mix.result.plans) {
            const item = {
              id: menu.entries.length,
              label: plan.label,
              group: mixed.title,
              slot: 0,
              s: { ...menu.base.s, equip: plan.gear },
              preview: { kind: "outfit", plan },
            };
            menu.entries.push(item);
            mixed.items.push(item);
          }
          populate();
          choosePlayers();
          batch();
          get(".sp-grid").scrollTop = 0;
          return;
        }
        set(count.firstChild, "已筛选 " + txt(step.value.visits) + " 种");
      } while (performance.now() < end);
    }
    function roster(head, item) {
      const rows = item.preview.plan.details;
      const note = document.createElement("details"),
        label = document.createElement("summary");
      label.textContent = item.label;
      note.append(label);
      for (const row of rows) {
        const line = document.createElement("p");
        line.textContent =
          A.slots[row.slot] + "　" + row.name + " · " + FrostFittings.origins[row.from] + (row.at + 1);
        note.append(line);
      }
      head.title = "展开查看每一件实物和来源";
      head.replaceChildren(note);
    }
    function batch() {
      sourceList.value = String(menu.groups.indexOf(list));
      const auto = list === mixed;
      controls("auto").setAttribute("aria-pressed", String(auto || (empty && list === menu.arms)));
      get(".sp-pins").hidden = !auto;
      table.classList.toggle("fitting", auto);
      if (auto) {
        const picks = mix.chosen.filter((id) => id >= 0);
        controls("fix").setAttribute("aria-pressed", String(!!picks.length));
        controls("fix").firstChild.textContent = picks.length ? "已指定 " + picks.length : "指定实物";
        for (const [i, b] of all('[data-sp^="pin:"]').entries()) {
          const selected = mix.chosen[i] >= 0;
          b.classList.toggle("sp-fixed", selected);
          b.title = selected
            ? FrostOutfitterUI.label(catalogue.find((r) => r.id === mix.chosen[i])) + " · 点击取消指定"
            : "点击保留身上" + A.slots[i] + "，再次点击取消";
          b.setAttribute("aria-pressed", String(selected || !!(mix.pins & (1 << i))));
        }
        controls("chest").setAttribute("aria-pressed", String(mix.chest));
        controls("protect").setAttribute("aria-pressed", String(mix.protect));
        controls("chest").disabled = !book.chest;
        controls("protect").disabled = !book.protected;
        if (!mix.result) return propose();
      }
      job = ledger.batch(list.items, dummy, beast, mode);
      const rule = S.targets(g.s, 0)[dummy] + "比伤害，" + S.targets(g.s, 3)[beast] + "比承伤。";
      const about =
        list === menu.arms
          ? "七种兵型沿用" +
            Frost.gearName(list.items[0].s.equip[0]).split("·")[0] +
            "的实物属性，临时更换兵型。"
          : list.title.startsWith("同部位")
            ? "从身上配装出发，每次只换一件。"
            : list.title === "封存猎获"
              ? "每件单独试穿，不领取奖励。"
              : "使用保存的装备和随附的训练、符阵与遗器。";
      get(".sp-explain").textContent = !auto
        ? empty && list === menu.arms
          ? "暂时没有替换装备。按同一把武器的属性试七种兵型，每格取九场均值。暮林首胜后按 Y 回城自动配装。"
          : rule + "　每格取九场均值，点击均值回看首场。" + about
        : !mix.result.plans.length
          ? "没有符合条件的替换装备。试试放开部位或使用私库。"
          : rule +
            (mix.result.exact ? "全部搭配" : "从 " + txt(mix.result.visits) + " 种搭配筛选") +
            "，含原装共 " +
            mixed.items.length +
            " 套。每格九场均值。点套名查明细，选右台核对换装。";
      if (auto && mix.chosen.some((id) => id >= 0)) {
        const picks = mix.chosen
          .filter((id) => id >= 0)
          .map((id) => FrostOutfitterUI.label(catalogue.find((r) => r.id === id)));
        const detail = get(".sp-explain");
        detail.textContent =
          "指定" +
          (picks.length === 1 ? "「" + picks[0] + "」" : picks.length + " 件") +
          "。1 号只换指定装备，原装作对照。" +
          (mix.result.exact ? "全试" : "筛选 " + txt(mix.result.visits) + " 种") +
          "，共 " +
          mixed.items.length +
          " 套实测。";
        detail.title = rule + "　每格取九场均值。" + picks.join("　");
      } else get(".sp-explain").title = "";
      grid.replaceChildren();
      for (const row of job.rows) {
        const tr = document.createElement("tr");
        tr.dataset.id = row.item.id;
        const name = document.createElement("th");
        name.scope = "row";
        name.textContent = names(row.item);
        name.title = name.textContent;
        if (row.item.preview?.kind === "outfit") roster(name, row.item);
        tr.append(name);
        for (let m = 0; m < S.modes.length; m++) {
          const td = tr.insertCell();
          td.innerHTML = button("sample:" + row.item.id + ":" + m, "…");
          td.firstChild.disabled = true;
        }
        tr.insertCell().innerHTML =
          button("seat:0:" + row.item.id, "左台", "选作左台对照") +
          button("seat:1:" + row.item.id, "右台", "选作右台试装");
        grid.append(tr);
      }
      dirtyTable = performance.now();
      listing = false;
      redrawRows(true);
    }
    function redrawRows(reorder = false) {
      if (job.search) return;
      const done = job.done === job.total;
      const rows = job.sorted(sort);
      const focus = document.activeElement;
      if (reorder && done) {
        for (const row of rows) grid.append(grid.querySelector('[data-id="' + row.item.id + '"]'));
        if (grid.contains(focus)) focus.focus({ preventScroll: true });
      }
      for (const row of rows) {
        const id = row.item.id,
          tr = grid.querySelector('[data-id="' + id + '"]');
        const first = done && row.cells[sort].summary.mean === rows[0].cells[sort].summary.mean;
        for (const [m, c] of row.cells.entries()) {
          const b = tr.cells[m + 1].firstChild;
          b.disabled = !c.summary;
          if (c.summary) {
            set(b, txt(c.summary.mean, 1));
            b.title =
              S.modes[m].name + "　" + c.summary.low + "–" + c.summary.high + "　点击与左台回看首场";
            b.classList.toggle("sp-best", first && m === sort);
          }
        }
        for (const [i, p] of players.entries()) {
          tr.cells[5].children[i].setAttribute("aria-pressed", String(row.item === p));
        }
      }
      for (const [m, b] of all('[data-sp^="sort:"]').entries()) {
        set(b, S.modes[m].name + (m === sort ? (sort === 3 ? " ↑" : " ↓") : ""));
        b.setAttribute("aria-pressed", String(sort === m));
      }
      set(count.firstChild, (done ? "已完成 " : "推演中 ") + job.done + " / " + job.total + " 场");
      count.lastChild.value = job.done / job.total;
      listing = done;
    }
    function work() {
      if (listing) return;
      const end = performance.now() + 11;
      if (job.search) return shortlist(end);
      while (job.done < job.total && performance.now() < end) job.next();
      if (job.done === job.total || performance.now() - dirtyTable > 90) {
        redrawRows(true);
        dirtyTable = performance.now();
      }
    }
    function togglePool(show) {
      halt();
      dragging = null;
      table.hidden = !show;
      dialog.classList.toggle("sp-in-pool", show);
      controls("pool").setAttribute("aria-pressed", String(show));
      if (show) {
        batch();
        sourceList.focus({ preventScroll: true });
      } else {
        job = null;
        controls("auto").setAttribute("aria-pressed", "false");
        controls("pool").focus({ preventScroll: true });
        wake();
      }
    }
    function seat(i, item) {
      if (!item) return;
      players[i] = item;
      if (job) {
        choosePlayers();
        redrawRows();
      } else start();
    }
    function action(command) {
      const [cmd, arg, arg2] = command.split(":"),
        n = Number(arg),
        v = Number(arg2);
      if (cmd === "close") return close();
      if (cmd === "fix" && job && list === mixed) return editWish();
      if (cmd === "carry" && carry && players[1].preview) {
        close();
        carry(players[1]);
        return;
      }
      if (cmd === "auto" && (book || empty)) {
        const compare = book ? mixed : menu.arms;
        if (job && list === compare) return action("pool");
        list = compare;
        if (job) batch();
        else togglePool(true);
        return;
      }
      if (cmd === "pool") {
        const pending = !!job;
        togglePool(!pending);
        if (
          pending &&
          lanes.some((l, i) => l?.s !== players[i].s || l.bout.mode !== mode || l.bout.target !== goal())
        )
          start();
        return;
      }
      if (cmd === "mode" && n !== mode) {
        mode = sort = n;
        if (job) {
          choosePlayers();
          return batch();
        }
        return start();
      }
      if (job) {
        if (list === mixed && ["pin", "chest", "protect"].includes(cmd)) return filter(cmd, n);
        if (cmd === "sort") {
          sort = n;
          redrawRows(true);
          get(".sp-grid").scrollTop = 0;
        } else if (cmd === "seat") seat(n, menu.entries[v]);
        else if (cmd === "sample") {
          players[1] = menu.entries[n];
          mode = sort = v;
          togglePool(false);
          start();
        }
        return;
      }
      if (!active) return;
      if (cmd === "prior") return contact(-1);
      if (cmd === "next") return contact(1);
      if (cmd === "play") {
        if (playing) return halt();
        if (index === S.ticks) seek(0);
        playing = true;
      }
      if (cmd === "speed") speed = (speed + 1) % rates.length;
      if (cmd === "tilt") camera.high = !camera.high;
      if (cmd === "hear" && g.s.sound) duct = (duct + 1) % 3;
      if (cmd === "home") Object.assign(camera, { angle: 0, zoom: 1, high: false });
      messages();
      wake();
    }
    function recover(error) {
      console.error("双台试锋", error);
      halt();
      if (job) togglePool(false);
      failed = true;
      active = false;
      cover.hidden = false;
      dialog.dataset.state = "error";
      get(".sp-cover strong").textContent = "试锋未完成";
      get(".sp-cover span").textContent = "可切换装备重试，或按 Esc 回去。配装未改变。";
    }
    function click(e) {
      e.stopPropagation();
      const target = e.target.closest("button[data-sp]");
      if (target && !target.disabled) action(target.dataset.sp);
    }
    function key(e) {
      e.stopPropagation();
      if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing || e.code === "F11") return;
      if (picking) {
        if (e.code === "Escape") {
          e.preventDefault();
          if (!e.repeat) picking.cancel();
        }
        return;
      }
      if (e.code === "Escape") {
        e.preventDefault();
        if (!e.repeat) action(job ? "pool" : "close");
        return;
      }
      if (e.code === "Tab" || e.code === "Enter" || e.code === "NumpadEnter") return;
      if (
        e.target.tagName === "SELECT" &&
        ["Space", "Home", "End", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.code)
      )
        return;
      const cmd = {
        Space: "play",
        KeyG: "speed",
        KeyC: "tilt",
        KeyM: "hear",
        Digit0: "home",
        KeyB: "pool",
        KeyA: "auto",
        KeyX: "fix",
        ArrowUp: "prior",
        ArrowDown: "next",
        Digit1: "mode:0",
        Digit2: "mode:1",
        Digit3: "mode:2",
        Digit4: "mode:3",
      }[e.code];
      if (cmd) {
        e.preventDefault();
        if (!e.repeat) action(cmd);
        return;
      }
      const frame = { Home: 0, End: S.ticks, ArrowLeft: index - 1, ArrowRight: index + 1 }[e.code];
      if (frame !== undefined && !job) {
        e.preventDefault();
        seek(frame);
      }
    }
    function scrub(e) {
      const rect = track.getBoundingClientRect();
      const pos = Frost.clamp(e.clientX - rect.left, 0, rect.width);
      seek((pos * S.ticks) / rect.width);
    }
    stage.onpointerdown = (e) => {
      if (!active || e.button || !e.isPrimary) return;
      dragging = { id: e.pointerId, x: e.clientX, angle: camera.angle };
      stage.setPointerCapture(e.pointerId);
    };
    stage.onpointermove = (e) => {
      if (!dragging || dragging.id !== e.pointerId) return;
      camera.angle = dragging.angle + ((dragging.x - e.clientX) * 6) / stage.getBoundingClientRect().width;
      wake();
    };
    stage.onlostpointercapture = () => {
      dragging = null;
      wake();
    };
    stage.ondblclick = () => action("home");
    stage.onwheel = (e) => {
      if (e.ctrlKey || !active) return;
      e.preventDefault();
      camera.zoom = Frost.clamp(camera.zoom - Math.sign(e.deltaY) * 0.09, 0.78, 1.67);
      wake();
    };
    track.onpointerdown = (e) => {
      if (!active || !e.isPrimary || e.button) return;
      track.focus();
      scrubbing = true;
      track.setPointerCapture(e.pointerId);
      const mark = e.target.dataset.at;
      if (mark) seek(Number(mark));
      else scrub(e);
    };
    track.onlostpointercapture = () => {
      scrubbing = false;
      wake();
    };
    track.onpointermove = (e) => {
      if (track.hasPointerCapture(e.pointerId) && e.buttons & 1) scrub(e);
    };
    function frame(dt) {
      if (disposed || picking) return;
      try {
        if (job) return work();
        if (failed) return;
        if (!active) return prepare();
        if (!dirty) update(dt);
        paint();
      } catch (error) {
        recover(error);
      }
    }
    function close() {
      if (disposed) return;
      disposed = true;
      observer?.disconnect();
      dialog.close();
      dialog.remove();
      for (const l of lanes) l?.dispose();
      context?.release();
      host.sparring = null;
      host.inspection?.resize();
      if (source.isConnected) source.focus({ preventScroll: true });
    }
    try {
      populate();
      for (const [i, group] of menu.groups.entries()) sourceList.add(new Option(group.title, i));
      sourceList.onchange = () => {
        list = menu.groups[Number(sourceList.value)];
        batch();
        get(".sp-grid").scrollTop = 0;
      };
      target.onchange = () => {
        if (mode === 3) beast = Number(target.value);
        else dummy = Number(target.value);
        if (job) batch();
        else start();
      };
      controls("auto").hidden = !book && !empty;
      if (empty) {
        controls("auto").firstChild.textContent = "配装条件";
        controls("auto").title = "获得备用装备后可自动配装。现在可以试七种兵型。";
      }
      dialog.onclick = click;
      dialog.onkeydown = key;
      dialog.onkeyup = (e) => e.stopPropagation();
      dialog.onwheel = (e) => e.stopPropagation();
      dialog.oncancel = (e) => {
        e.preventDefault();
        if (picking) return picking.cancel();
        action(job ? "pool" : "close");
      };
      dialog.onclose = close;
      dialog.showModal();
      context = Stage.studio(host, stage);
      observer = new ResizeObserver(wake);
      observer.observe(stage);
      host.sparring = { frame, close, halt };
      start();
      if (wanted) {
        if (FrostOutfitter.validate(book, mix.pins, mix.chest, mix.protect, mix.chosen).issue) {
          // Locked reward or worn gear: show the issue before solving.
          const preview = { ...mix };
          mix.chosen = FrostOutfitter.loose();
          action("auto");
          editWish(preview);
        } else action("auto");
      } else if (automatic) {
        action(book || empty ? "auto" : "pool");
        if (book) controls("auto").focus({ preventScroll: true });
      } else controls("mode:0").focus({ preventScroll: true });
      return true;
    } catch (error) {
      close();
      throw error;
    }
  }
  return { entry, bind, open };
})();
