"use strict";
// F9 • the whole expedition is a read-only set of measurements. Time
// moves only on this page. A dotted interval never supplies a new roll.
const FrostWakeChart = (() => {
  const W = FrostWakeLog,
    C = W.codes,
    T = FrostTrail,
    A = FrostArsenal,
    S = FrostWaystones;
  const digits = (n) => String(n).padStart(2, "0");
  function clock(ms) {
    const s = Math.floor(ms / 1000);
    return (
      (s >= 3600 ? Math.floor(s / 3600) + ":" : "") +
      digits(Math.floor(s / 60) % 60) +
      ":" +
      digits(s % 60) +
      "." +
      (Math.floor(ms / 100) % 10)
    );
  }
  function label(t, code, id) {
    const room = t.rooms[id],
      kind = room.kind;
    switch (code) {
      case C.arrive:
        return id === 7 ? "从落脚处出发" : "抵达" + T.kinds[kind][0];
      case C.clear:
        return {
          light: "点亮引航灯",
          vault: "击败" + T.regions[t.region].keeper,
          rescue: "救出" + T.regions[t.region].ally,
          chest: "开启沉箱",
          spring: "饮用清泉",
          guard: "拿下哨塔",
        }[kind];
      case C.encounter:
        return "执铃人封锁房间";
      case C.lamp:
        return "借灯火破甲";
      case C.answer:
        return "穿过缺口破甲";
      case C.parry:
        return "精准架挡破甲";
      case C.quiet:
        return "击败执铃人";
      case C.vow:
        return "回声打断守护者";
    }
  }
  function marks(r, t) {
    const events = r.survey.events;
    const moment = (
      ms,
      i,
      summary,
      hp,
      style,
    ) => `<button type="button" data-moment="${ms}" data-order="${i}" class="wc-moment ${style}">
      <time>${clock(ms)}</time><span>${summary}</span><em aria-label="生命 ${hp}%">${hp}%</em></button>`;
    const rows = events.map(([ms, k, id, p], i) =>
      moment(
        ms,
        i,
        label(t, k, id),
        p % 128,
        k === C.arrive ? "entry" : k === C.clear ? "won" : k === C.encounter ? "danger" : "peal",
      ),
    );
    if (!r.result) rows.push(moment(r.ms, events.length, "战败回港", r.frames.at(-1)[1], "danger"));
    return rows.join("");
  }
  function report(r, b) {
    const q = r.survey,
      n = q.night;
    const breaking = (e) => [C.parry, C.answer, C.lamp].includes(e[1]);
    const fracture = q.events.find(breaking);
    const how = ["", "", "", "灯火", "穿隙", "架挡"][fracture?.[1]] || "未破甲";
    const report = n
      ? (fracture ? how + "破甲" : how) + "　穿隙 " + n[1] + "　架挡 " + n[2]
      : "探访 " +
        q.events.filter((e) => e[1] === C.arrive).length +
        " 间　清理 " +
        q.events.filter((e) => e[1] === C.clear).length +
        " 间";
    let note = "全程 " + clock(r.ms);
    if (b && W.matching(r, b)) {
      const compared = b.survey?.events.find(breaking);
      if ((fracture && compared) || (r.result && b.result)) {
        const compareBreak = !!(fracture && compared);
        const delta = compareBreak ? fracture[0] - compared[0] : r.ms - b.ms;
        note =
          (compareBreak ? "破甲" : "通关") +
          (delta === 0 ? "同时" : (delta > 0 ? "晚 " : "早 ") + Math.abs(delta / 1000).toFixed(2) + " 秒");
      }
    }
    return `<div class="wc-summary"><b>${report}</b><span>${note}</span></div>`;
  }
  function loot(r) {
    const q = r.survey;
    if (!q.night) return "";
    const slot = FrostKnell.regions[r.zone].slots[q.night[0]];
    const target = A.sets[r.zone + 1].name + " · " + A.slots[slot];
    if (!q.prize)
      return `<div class="wc-loot">${FrostArmory.icon(slot)}<div><b>${target}</b><small>守护者仍在，未取得约定部件。</small></div></div>`;
    const item = W.trophy(r, A);
    const place = ["", "归入背包", "收入装备箱", "已分解"][q.prize[0]];
    return `<button type="button" class="wc-loot" aria-expanded="false" aria-controls="wakeItems">
    ${FrostArmory.icon(item)}<span><strong class="t${item.tier}">${item.name}</strong>
    <small>${Frost.tiers[item.tier]} · ${item.imprint.holes} 孔　结算时${place}</small></span><b>词缀</b></button>`;
  }
  function details(r, b, s) {
    if (!r.survey.prize) return "";
    const pair = !!b?.survey?.prize;
    function item(q, compare) {
      const match = W.locate(s, q, A);
      const where = match && (s.equip.includes(match) ? "身上" : s.bag.includes(match) ? "背包" : "装备箱");
      const action = match
        ? `<button type="button" data-act="battlePrize:${compare}" title="前往${where}查看基础属性和词缀吻合的装备">查看实物 · ${where}</button>`
        : `<small>${q.survey.prize[0] === 3 ? "结算时已分解" : "没有唯一匹配的实物"}</small>`;
      return `<section><header>${compare ? "对照" : "本场"} · ${T.regions[q.zone].name}${action}</header>${FrostArmory.info(W.trophy(q, A))}</section>`;
    }
    return `<div id="wakeItems" class="wc-items ${pair ? "pairing" : ""}" hidden>
    <div class="wc-head"><b>夜渡战利品　<small>保留结算时的属性</small></b><button type="button">返回航迹</button></div>
    <div class="wc-pieces">${item(r, 0)}${pair ? item(b, 1) : ""}</div></div>`;
  }
  const hint = (r) =>
    (r.survey.night ? "金线为骑士，红线为执铃人。" : "金线为骑士。") +
    "拖动时间轴或点选记录，查看当时的位置和生命。";
  function panel(r, b, s) {
    const t = T.make(r.zone, r.survey.seed);
    return `<div class="wc-chart">
      <div class="wc-map" role="img" aria-label="航迹地图">
        <svg viewBox="0 0 300 300" class="wc-bridges" aria-hidden="true"></svg>
        <div class="wc-cells" aria-hidden="true"></div>
        <svg viewBox="0 0 300 300" class="wc-ink" aria-hidden="true">
          <path class="wc-step wc-foe"/><path class="wc-step wc-hero"/>
          <g class="wc-pursuer"><circle r="8"/><path d="M-5 3Q-3 1-3-2A3 3 0 0 1 3-2Q3 1 5 3ZM-1 5H1"/></g>
          <g class="wc-here"><circle r="7.75"/><path d="M0-6 4.7 4.4 0 2.5 -4.7 4.4Z"/></g>
        </svg>
        <div class="wc-bands"><span></span><b></b><span></span></div>
      </div>
      <div class="wc-book">
        ${report(r, b)}
        <div class="wc-marks" aria-label="航迹节点">${marks(r, t)}</div>
        ${loot(r)}
      </div>
      <div class="wc-deck">
        <button type="button" class="wc-run" aria-pressed="false">播放</button>
        <button type="button" class="wc-rate" title="切换回放速度">4×</button>
        <time class="wc-time"></time>
        <button type="button" class="wc-prev" aria-label="上一节点" title="上一节点">‹</button>
        <div class="wc-seek"><input id="wakeTime" aria-label="航迹时间" type="range" min="0" max="${r.ms}" step="1"></div>
        <button type="button" class="wc-next" aria-label="下一节点" title="下一节点">›</button>
        <time>${clock(r.ms)}</time>
      </div>
      ${details(r, b, s)}</div>`;
  }
  const projection = (p) => [150 + p.x * (100 / T.span), 144 + p.z * (100 / T.span)];
  const point = (p) =>
    projection(p)
      .map((n) => n.toFixed(2))
      .join(" ");
  function ink(t, steps, key) {
    const linked = W.strokes(t, steps, key);
    let path = "",
      angle = 0,
      pen = false;
    return steps.map((s, i) => {
      const b = s[key];
      if (linked[i]) {
        const a = steps[i - 1][key];
        if (a.x !== b.x || a.z !== b.z) {
          angle = (Math.atan2(b.x - a.x, a.z - b.z) * 180) / Math.PI;
          if (!pen) path += "M" + point(a);
          path += "L" + point(b);
          pen = true;
        }
      } else {
        pen = false;
        if (b) path += "M" + point(b) + "l0 0";
      }
      return { path, angle, linked: linked[i] };
    });
  }
  function activate(r, u) {
    const root = document.querySelector("#content .wc-chart");
    if (!root) return;
    const $ = (query) => root.querySelector(query);
    const steps = W.ticks(r.survey),
      last = steps.length - 1;
    const spans = T.make(r.zone, r.survey.seed);
    const hero = ink(spans, steps, "hero"),
      bell = ink(spans, steps, "bell");
    const range = $("#wakeTime"),
      run = $(".wc-run"),
      rate = $(".wc-rate");
    const folder = $(".wc-marks"),
      list = Array.from(folder.querySelectorAll("button"));
    const prev = $(".wc-prev"),
      next = $(".wc-next");
    const stamps = Array.from(new Set([...r.survey.events.map((e) => e[0]), r.ms]));
    const index = (ms) =>
      Math.max(
        0,
        steps.findLastIndex((p) => p.ms <= ms),
      );
    const previous = (ms) => stamps.findLast((n) => n < ms) ?? 0;
    const following = (ms) => stamps.find((n) => n > ms) ?? r.ms;
    let rendered = -1,
      current = -1,
      frame = 0,
      speed = 4;
    function cells(t) {
      $(".wc-bridges").innerHTML = S.bridges(t);
      $(".wc-cells").innerHTML = t.rooms
        .map((a) => {
          const [x, y] = S.axis(a.id);
          return `<div style="left:${x / 3}%;top:${y / 3}%" class="wc-room ${!a.known ? "mist" : a.cleared ? "lit" : a.visited ? "visited" : ""}">
        ${S.icon(a, t)}<span>${S.name(a, t)}</span></div>`;
        })
        .join("");
    }
    function show(i, selected) {
      const s = steps[i];
      u.tick = i;
      const { t, index: land } = W.chart(r, s.ms);
      const order = selected ?? (i === last && !r.result ? list.length - 1 : land);
      if (rendered !== land) {
        cells(t);
        rendered = land;
      }
      if (current !== order) {
        list[current]?.removeAttribute("aria-current");
        current = order;
        const row = list[current];
        row.setAttribute("aria-current", "true");
        folder.scrollTop = row.offsetTop + (row.offsetHeight - folder.clientHeight) / 2;
      }
      const spot = T.nearest(t, s.hero.x, s.hero.z);
      const site = Math.hypot(s.hero.x - spot.x, s.hero.z - spot.z) > T.half + 0.7 ? "石桥" : S.name(spot, t);
      const hp = "生命 " + s.hp + "%";
      const caption = clock(s.ms) + "　" + site + "　" + hp;
      range.setAttribute("aria-valuetext", caption);
      $(".wc-map").setAttribute("aria-label", caption);
      const [lamps, location, life] = $(".wc-bands").children;
      lamps.textContent = "引航灯 " + t.lamps + "/2";
      location.textContent = site;
      life.textContent = hp;
      life.classList.toggle("hurt", s.hp <= 30);
      prev.disabled = !i;
      next.disabled = i === last;
      $(".wc-step.wc-hero").setAttribute("d", hero[i].path);
      $(".wc-step.wc-foe").setAttribute("d", bell[i].path);
      move(i, s.ms);
    }
    // Interpolate the pins only over a verified, short span. Room
    // visibility, armour and life still change on actual events.
    const arrow = $(".wc-here"),
      pursuer = $(".wc-pursuer");
    const hand = $(".wc-time");
    let at = 0;
    function move(i, ms) {
      const f = steps[i],
        next = steps[i + 1];
      at = ms;
      const mix = next && next.ms - f.ms <= 2000 ? (ms - f.ms) / (next.ms - f.ms) : 0;
      function glide(key, linked) {
        const p = f[key];
        if (!mix || !linked) return p;
        const b = next[key];
        return { x: p.x + (b.x - p.x) * mix, z: p.z + (b.z - p.z) * mix };
      }
      const turn = mix && hero[i + 1].linked;
      const focus = glide("hero", turn),
        hunts = glide("bell", mix && bell[i + 1].linked);
      arrow.setAttribute(
        "transform",
        "translate(" + point(focus) + ") rotate(" + hero[turn ? i + 1 : i].angle + ")",
      );
      pursuer.setAttribute("transform", hunts ? "translate(" + point(hunts) + ")" : "translate(-20 -20)");
      const value = clock(ms);
      if (value !== hand.textContent) hand.textContent = value;
      range.value = String(Math.round(ms));
      range.style.setProperty("--progress", (ms / Math.max(1, r.ms)) * 100 + "%");
    }
    function stop() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      run.textContent = "播放";
      run.setAttribute("aria-pressed", "false");
    }
    function seek(i, selected) {
      stop();
      show(Math.max(0, Math.min(last, i)), selected);
    }
    function toggle() {
      if (frame) return stop();
      if (u.tick === last) show(0);
      run.setAttribute("aria-pressed", "true");
      run.textContent = "暂停";
      let lastTime = performance.now(),
        clockTime = at;
      function advance(now) {
        if (!root.isConnected || root.closest("[hidden]") || document.hidden) return stop();
        if (now - lastTime > 1000) return stop();
        clockTime += Math.max(0, now - lastTime) * speed;
        lastTime = now;
        const i = index(clockTime);
        if (i !== u.tick) show(i);
        if (i === last) return stop();
        move(i, clockTime);
        frame = requestAnimationFrame(advance);
      }
      frame = requestAnimationFrame(advance);
    }
    run.onclick = toggle;
    run.disabled = rate.disabled = range.disabled = last === 0;
    rate.onclick = () => {
      speed = { 1: 2, 2: 4, 4: 8, 8: 1 }[speed];
      rate.textContent = speed + "×";
    };
    prev.onclick = () => seek(index(previous(at)));
    next.onclick = () => seek(index(following(at)));
    for (const button of list)
      button.onclick = () => seek(index(Number(button.dataset.moment)), Number(button.dataset.order));
    range.onpointerdown = stop;
    range.oninput = () => {
      const ms = Number(range.value),
        a = index(ms);
      seek(a < last && ms - steps[a].ms > steps[a + 1].ms - ms ? a + 1 : a);
    };
    range.onkeydown = (e) => {
      const jump = {
        ArrowLeft: u.tick - 1,
        ArrowDown: u.tick - 1,
        ArrowUp: u.tick + 1,
        ArrowRight: u.tick + 1,
        PageUp: index(following(at)),
        PageDown: index(previous(at)),
        Home: 0,
        End: last,
      }[e.code];
      if (jump === undefined && e.code !== "Space") return;
      e.preventDefault();
      e.stopPropagation();
      if (jump !== undefined) seek(jump);
      else if (!e.repeat) toggle();
    };
    const item = $("button.wc-loot"),
      cards = $("#wakeItems");
    if (item) {
      const back = cards.querySelector("button");
      const inspect = (open) => {
        stop();
        cards.hidden = !open;
        root.previousElementSibling.inert = open;
        item.setAttribute("aria-expanded", String(open));
        for (const part of root.children) if (part !== cards) part.inert = open;
        (open ? back : item).focus({ preventScroll: true });
      };
      item.onclick = () => inspect(true);
      back.onclick = () => inspect(false);
      cards.onkeydown = (e) => {
        if (e.code === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          inspect(false);
        }
      };
    }
    show(u.tick < 0 || u.tick > last ? last : u.tick);
  }
  return { hint, panel, activate };
})();
