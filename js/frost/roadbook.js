"use strict";
const FrostRoadbook = (() => {
  // A draft belongs to the camp UI only. A signed plan belongs to the
  // company, and only the World clock can advance one of its waypoints.
  const local = typeof module !== "undefined";
  const F = local ? require("./model") : Frost;
  const I = local ? require("./itinerary") : FrostItinerary;
  const Q = local ? require("./company") : FrostCompany;
  const names = F.jobs.map((job) => job.name);
  const colours = Q.colors;
  const label = (n) => n.toLocaleString("zh-CN");
  const numerals = ["一", "二", "三"];
  const anchor =
    '<svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><circle cx="15" cy="6" r="3"/><path d="M15 9v17M8 12h14M4 16c1 5 6 7 11 10 5-3 10-5 11-10M3 21l1-5 5 2M27 21l-1-5-5 2"/></svg>';
  const compass =
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.55" aria-hidden="true"><circle cx="16" cy="16" r="11.5"/><path d="M3 16h4m18 0h4M16 3v4m0 18v4M11 19l-2 5 11-5 3-11-10 5Z"/><path d="m13 13 6 6-10 5Z" fill="currentColor"/></svg>';
  const button = (cmd, text, cls, disabled = false, tip = "") =>
    `<button data-act="campRoad:${cmd}" class="${cls}"${disabled ? " disabled" : ""}${tip ? ` title="${tip}" aria-label="${tip}"` : ""}>${text}</button>`;
  const jump = (s) => {
    const b = I.current(s);
    return b ? names[b.legs[1]?.[0] ?? b.home] : "";
  };
  function itinerary(s) {
    const b = I.current(s);
    if (!b) return null;
    const left = b.legs[0][2];
    const dest = jump(s);
    return {
      title: `余 ${left} 战后转往${dest}。查看行程或停在本线`,
      tail: `${s.paused ? "休整 · 余" : "余"} ${left} 战<em> → ${dest}</em>`,
    };
  }
  function party(s) {
    const badge = itinerary(s);
    return badge
      ? `<button data-act="camp:roadbook" id="bookDoor" title="${badge.title}">${compass}<b>查看路书</b><span>${badge.tail}</span></button>`
      : "";
  }
  function arrive(s) {
    const door = document.getElementById("bookDoor");
    if (!door) return;
    const badge = itinerary(s);
    if (!badge) return door.remove();
    door.title = badge.title;
    door.querySelector("span").innerHTML = badge.tail;
  }
  function door(g) {
    const s = g.s,
      b = I.current(s);
    const info = b
      ? `${s.paused ? "休整中" : names[I.here(s)]}　·　余 ${b.legs[0][2]} 战后转往 ${jump(s)}。手动换线会取消路书。`
      : "32 份委托可回港领取。手动改道会重开本战，路书按战数自动换线，离线也生效。";
    return `<footer class="rb-door"><small>${info}</small>${button("open", compass + (b ? "查看路书" : "编写路书") + "　›", "rb-write")}</footer>`;
  }
  function time(seconds) {
    const n = Math.max(0, Math.ceil(seconds - 1e-8));
    return [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
      .slice(n > 3599 ? 0 : 1)
      .map((v) => String(v).padStart(2, "0"))
      .join(":");
  }
  function missing(s, i) {
    const won = s.company.wins[i];
    const next = Q.goals.find((goal) => goal > won);
    return next ? next - won : 0;
  }
  function quota(value) {
    const n = Number(value);
    return Number.isSafeInteger(n) && n >= 1 && n <= I.maximum && /^[0-9]{1,4}$/.test(String(value)) ? n : 0;
  }
  // An unchanged live itinerary never becomes a draft by accident. A
  // stale stop or confirm after a clock event has no effect on the route.
  function draft(s) {
    return { home: I.here(s), order: [], hasRun: !!I.current(s) };
  }
  function read(s, ui) {
    const current = I.current(s);
    if (!ui.book || ui.book.fresh) ui.book = draft(s);
    if (current) ui.book.hasRun = true;
    return ui.book;
  }
  function act(g, ui, param, { say, chime }) {
    if (ui.tab !== 2 || typeof param !== "string") return false;
    if (param === "back") {
      delete ui.book;
      return false;
    }
    if (param === "open") {
      ui.book = draft(g.s);
      return false;
    }
    if (!ui.book) return false;
    const s = g.s,
      current = I.current(s);
    if (current) {
      if (param === "stop" && I.stop(s)) {
        ui.book = draft(s);
        say(`停在${names[I.here(s)]} · 保留本战进度`);
        chime();
        return true;
      }
      if (param === "wake" && s.paused) {
        s.paused = false;
        say("小队按路书继续远征");
        chime();
        return true;
      }
      return false;
    }
    const b = read(s, ui);
    if (b.hasRun) {
      if (param === "new") ui.book = draft(s);
      return false;
    }
    if (param === "sign") {
      if (!I.sign(g, b.home, b.order)) {
        say(g.town ? "每段填写 1 至 5000 战，路线不可重复" : "回到霜港后方可签发路书");
        return false;
      }
      ui.book = draft(s);
      say(s.paused ? "路书已保存 · 小队仍在休整" : "路书已签发 · " + names[I.here(s)]);
      chime();
      return true;
    }
    const match = /^(add|home|take|earlier|less|more|aim),([0-3])$/.exec(param);
    if (!match) return false;
    const [, cmd, target] = match,
      i = Number(target);
    const n = b.order.findIndex(([r]) => r === i);
    if (i === b.home) return false;
    if (cmd === "home") {
      b.home = i;
      if (n >= 0) b.order.splice(n, 1);
    } else if (cmd === "add") {
      if (n < 0 && b.order.length < I.capacity) b.order.push([i, Math.min(5, missing(s, i) || 5)]);
    } else if (n >= 0) {
      const step = b.order[n];
      if (cmd === "take") b.order.splice(n, 1);
      if (cmd === "earlier" && n > 0) [b.order[n - 1], b.order[n]] = [step, b.order[n - 1]];
      if (cmd === "less" || cmd === "more")
        step[1] = Math.max(1, Math.min(I.maximum, step[1] + (cmd === "more" ? 1 : -1)));
      if (cmd === "aim") step[1] = missing(s, i) || Math.min(I.maximum, step[1] + 100);
    }
    return false;
  }

  const materials = ["木材", "铁矿", "符文", "潮晶"];
  function seal(i) {
    const facets = Q.seals[i].map((row) => `<polygon points="${row.join(" ")}"/>`).join("");
    return `<svg viewBox="-1.3 -1.3 2.6 2.6" aria-hidden="true" fill="currentColor"><g transform="scale(1,-1)">${facets}</g></svg>`;
  }
  function ticket(s, book, i, running, done) {
    const active = I.here(s) === i;
    const home = book.home === i;
    const id = book.order.findIndex(([r]) => r === i);
    const selected = id >= 0;
    const [, , left] = book.order[id] || [];
    const flag = home ? anchor + " 常驻" : selected ? seal(i) + "第" + numerals[id] + "段" : "";
    const pic = `<div class="rb-land">
      <canvas data-venue="${i}" width="860" height="344" aria-hidden="true"></canvas>
      <div class="rb-badges">${flag ? `<span>${flag}</span>` : ""}${active ? `<small>${s.paused ? "休整中" : "当前"}</small>` : ""}</div>
      <h3>${names[i]}</h3>
      <div class="rb-local"><i class="party-art material" aria-hidden="true" style="--px:${(i * 100) / 3}%;--py:100%"></i>${Q.names[i]}<span>·</span>${materials[i]}</div>
    </div>`;
    let ctrl;
    if (home) ctrl = running || done ? anchor + " 常驻终点" : anchor + " 走完后在此常驻";
    else if (running || done)
      ctrl = selected ? `${active ? "还剩" : "待行"}　${label(left)} 战` : "未列入行程";
    else
      ctrl =
        button(
          (selected ? "take," : "add,") + i,
          selected ? "移出" : "＋ 加一段",
          "rb-add",
          false,
          (selected ? "从行程移出" : "加入行程 · ") + names[i],
        ) + button("home," + i, "设常驻", "rb-choose", false, "走完后留在" + names[i] + "常驻");
    return `<section class="rb-ticket${active ? " rb-here" : ""}${home ? " rb-anchor" : ""}${selected ? " rb-chosen" : ""}" data-road="${i}" style="--route:${colours[i]}">
    ${pic}<div class="rb-commands">${ctrl}</div></section>`;
  }
  function target(s, i) {
    const range = missing(s, i),
      name = names[i];
    return {
      text: range ? "到委托" : "＋100",
      hint: range ? `${name} · 距第 ${s.company.wins[i] + range} 战还差 ${range} 战` : `${name}追加一百战`,
    };
  }
  function step(s, entry, n, running) {
    const [i, total, left] = entry,
      name = names[i];
    const up = button("earlier," + i, "↑", "rb-earlier", !n, name + "上移一段");
    const { text, hint } = target(s, i);
    const aim = button("aim," + i, text, "rb-aim", false, hint);
    const field = running
      ? `<div class="rb-running">${n ? "待行" : "还剩"} <strong>${label(left)}</strong>${n ? "" : " / " + label(total)} 战</div>`
      : `<div class="rb-counters">
      ${button("less," + i, "−", "rb-less", total <= 1, name + "减少一战")}
      <input aria-label="${name}战数" title="输入 1 至 ${I.maximum} 战" type="number" min="1" max="${I.maximum}" step="1" value="${total}" data-count="${i}">
      ${button("more," + i, "＋", "rb-more", total >= I.maximum, name + "增加一战")}</div><span>战</span>${aim}${up}`;
    return `<section class="rb-leg" data-leg="${i}" style="--route:${colours[i]}">
     <span class="rb-number">${n + 1}</span>
     <div class="rb-order"><strong>${name}</strong>${field}</div>
     <div class="rb-substance" data-line="${i}"></div>
     ${running && !n ? `<div class="rb-progress" role="progressbar" aria-label="本段行程" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${total - left}"><i data-bar></i></div>` : ""}
     </section>`;
  }
  function slots(book, s, running, done) {
    const empty = !book.order.length;
    const heading = done
      ? "已回常驻路线"
      : empty
        ? "选一条路加入行程"
        : "还可添 " + (I.capacity - book.order.length) + " 段";
    const tip = done
      ? "小队将继续在此远征。"
      : empty
        ? "输入战数，或按「到委托」补齐下一档。"
        : "按 ↑ 调整次序，在左侧移出路线。";
    let html = book.order.map((entry, n) => step(s, entry, n, running)).join("");
    if (book.order.length < I.capacity) {
      const fallback = running ? (s.paused ? "小队休整 · 路书已保存" : "按序行动 · 自动换线") : heading;
      const hint = running ? "每五战一次首领，跨路线累计。" : tip;
      html += `<section class="rb-empty${book.order.length === 2 ? " rb-short" : ""}" style="--rows:${I.capacity - book.order.length}">
      ${empty ? compass : ""}<strong>${fallback}</strong><small>${hint}</small></section>`;
    }
    return html;
  }
  function page(g, ui) {
    const s = g.s,
      b = read(s, ui),
      live = I.current(s),
      running = !!live;
    const done = !running && b.hasRun;
    const book = running ? { order: live.legs, home: live.home } : done ? draft(s) : b;
    const end = book.home;
    const go = running
      ? (s.paused ? button("wake", "继续远征", "primary rb-wake") : "") +
        button("stop", "停在本线", "rb-seal", false, "保留当前战斗进度，取消剩余行程")
      : done
        ? button("new", "再写一份", "primary rb-seal")
        : button(
            "sign",
            !g.town ? "回港后签发" : s.paused ? "保存路书" : "签发路书",
            "primary rb-seal",
            true,
          );
    const title = running ? (s.paused ? "休整中" : "执行中") : done ? "行程已完" : "编排顺序";
    return `<div id="roadbook" class="${running ? "rb-live" : done ? "rb-complete" : "rb-draft"}">
      <div class="rb-routes">${names.map((_, i) => ticket(s, book, i, running, done)).join("")}</div>
      <section class="rb-paper">
        <header><h3>${compass}${title}</h3>${button("back", "返回委托　›", "rb-back")}</header>
        <div class="rb-legs">${slots(book, s, running, done)}</div>
        <div class="rb-home" style="--route:${colours[end]}"><span class="rb-number">${anchor}</span><strong>${names[end]}</strong>常驻 <small>余下时间持续远征</small></div>
        <div class="rb-totals"></div>
        <footer><div class="rb-note"></div>${go}</footer>
      </section>
    </div>`;
  }

  // One eight-hour ceiling covers all detours together. This is an
  // estimate in the current formation, with no truncation of the order.
  function horizon(legs, diff = 0) {
    for (const [n, leg] of legs.entries()) {
      const excess = leg.until - 28800 - diff;
      if (excess <= 1e-8) continue;
      const done = Math.max(leg.quota - leg.remaining, leg.quota - Math.ceil(excess / leg.period - 5e-11));
      return { n, route: leg.route, done };
    }
    return null;
  }
  function edge(el, rows, diff) {
    const cap = horizon(rows, diff);
    const txt = el.querySelector(".rb-home small");
    txt.classList.toggle("rb-over", !!cap);
    txt.textContent = cap
      ? `离线 8 小时可到第${numerals[cap.n]}段 ${label(cap.done)} 战`
      : "余下时间持续远征";
  }
  function yields(row, n) {
    const i = row.route,
      a = row.amount;
    const work = a.hunts
      ? `悬赏 ${a.catches}/${a.hunts}`
      : a.explored
        ? `寻宝 ${a.explored} 室`
        : a.leaders
          ? `首领 ${a.leaders}`
          : "";
    const rest = n === 0 ? " data-lead" : "";
    return `<span>${Q.names[i]} +${label(a.spoils[i])}</span><span>${materials[i]} +${label(i === 3 ? a.glass : a.cargo[i])}</span>${work ? `<span>${work}</span>` : ""}<time${rest}>${time(row.seconds)}</time>`;
  }
  function refresh(g, ui, el) {
    const s = g.s,
      b = ui.book,
      current = I.current(s);
    const running = !!current,
      done = !running && b.hasRun;
    const book = current || (!done && I.chart(b.home, b.order));
    const invalid = !!el.querySelector('[aria-invalid="true"]');
    const receipt = !invalid && book && I.forecast(g, book);
    const note = el.querySelector(".rb-note");
    const sign = el.querySelector('[data-act="campRoad:sign"]');
    if (sign) sign.disabled = !receipt || !g.town;
    const totals = el.querySelector(".rb-totals");
    if (!receipt) {
      ui.clock = null;
      edge(el, [], 0);
      totals.innerHTML = invalid
        ? "<strong>战数须为 1 至 5000 的整数</strong>"
        : done
          ? `<strong>现已常驻 · ${names[I.here(s)]}</strong>`
          : "<strong>可安排 1 至 3 段，再回常驻路线</strong>";
      for (const line of el.querySelectorAll("[data-line]")) line.textContent = "—";
      note.textContent = done ? "可在委托页领取已达成的奖赏。" : "每段最多 5000 战 · 离线共计最多 8 小时";
      return;
    }
    receipt.legs.forEach((entry, n) => {
      const line = el.querySelector(`[data-line="${entry.route}"]`);
      if (!line) return;
      line.innerHTML = yields(entry, n);
    });
    const limits = receipt.legs.some((leg) => leg.amount.capped);
    const count = receipt.legs.reduce((n, row) => n + row.remaining, 0);
    const first = receipt.legs[0];
    totals.innerHTML = `<span>${running ? "余程" : "预计"} ${label(count)} 战</span><span>首领 ${label(receipt.leaders)}</span>${limits ? '<span class="rb-cap">含满仓</span>' : ""}<strong><time data-duration>${time(receipt.duration)}</time></strong>`;
    totals.title =
      "仅估算所列行程，不含常驻段、城内生产或未领委托。" + (limits ? "已扣除超出库存上限的部分。" : "");
    const same = first.route === I.here(s);
    const info = s.paused
      ? running
        ? "恢复后执行"
        : "保存后仍休整"
      : running
        ? "停下保留本战"
        : "离线至多 8 小时";
    const context = running ? "预估不含常驻" : same ? "沿用本战" : "换线重开本战";
    note.textContent = `${context} · ${info}`;
    edge(el, receipt.legs, 0);
    ui.clock = {
      rows: receipt.legs,
      duration: receipt.duration,
      lead: first.seconds,
      period: first.period,
      carry: s.tick,
      first: first.route,
      same,
      progress: running ? first.quota - first.remaining : 0,
      quota: first.quota,
    };
    frame(g, ui, el);
  }
  // A repaint from a delivery must not consume a partially typed quota.
  // Only order counts are editable, never route IDs or computed amounts.
  function entering(g, ui, fmt) {
    const el = document.activeElement?.closest("#roadbook.rb-draft");
    if (!el || !document.activeElement?.matches("input[data-count]")) return false;
    document.querySelectorAll(".camp-stock .scrip b").forEach((node, i) => {
      node.textContent = fmt(g.s.company.loot[i]);
    });
    // A fight on the live route may finish a commission while an input
    // on any other ticket is still being edited. Preserve its caret.
    const route = I.here(g.s);
    const aim = el.querySelector(`[data-leg="${route}"] .rb-aim`);
    if (aim) {
      const { text, hint } = target(g.s, route);
      aim.textContent = text;
      aim.title = hint;
      aim.setAttribute("aria-label", hint);
    }
    refresh(g, ui, el);
    return true;
  }
  function frame(g, ui, el = document.getElementById("roadbook")) {
    const c = ui.clock,
      tick = g.s.tick;
    if (!c || !el || !c.same || c.first !== I.here(g.s)) return;
    const diff = (tick - c.carry) * c.period;
    if (c.duration > 28800) edge(el, c.rows, diff);
    el.querySelector("[data-duration]").textContent = time(c.duration - diff);
    el.querySelector("[data-lead]").textContent = time(c.lead - diff);
    const bar = el.querySelector("[data-bar]");
    if (bar) bar.style.width = `${(100 * (c.progress + tick)) / c.quota}%`;
  }
  function mount(g, ui) {
    const root = document.getElementById("roadbook");
    if (!root) return;
    for (const input of root.querySelectorAll("[data-count]")) {
      const i = Number(input.dataset.count),
        row = ui.book.order.find((entry) => entry[0] === i);
      const controls = input.parentElement;
      const update = () => {
        const n = quota(input.value);
        input.setAttribute("aria-invalid", String(!n));
        if (n) row[1] = n;
        controls.querySelector(".rb-less").disabled = n <= 1;
        controls.querySelector(".rb-more").disabled = n === 0 || n >= I.maximum;
        refresh(g, ui, root);
      };
      let start = row[1];
      input.onfocus = () => {
        start = row[1];
      };
      input.oninput = update;
      input.onkeydown = (e) => {
        if (e.code === "F11" || e.key === "Tab") return;
        e.stopPropagation();
        if (e.key === "Escape" || e.key === "Enter") {
          e.preventDefault();
          if (e.key === "Escape") row[1] = start;
          input.value = String(row[1]);
          update();
          input.blur();
        }
      };
      input.onblur = () => {
        if (!quota(input.value)) row[1] = start;
        input.value = String(row[1]);
        update();
      };
    }
    refresh(g, ui, root);
  }
  const disrupts = (s, i) => !!I.current(s) && I.here(s) !== i;
  // In a long-running menu the clock can bring the company to the
  // requested destination before activation. Ask again on each repaint.
  function redirect(s, i, label, brief = label) {
    return disrupts(s, i)
      ? `${brief}<i class="rb-cut" title="改走${names[i]}将中止路书，重开本战">中止路书</i>`
      : label;
  }
  return {
    party,
    arrive,
    door,
    page,
    act,
    mount,
    entering,
    frame,
    quota,
    missing,
    horizon,
    disrupts,
    redirect,
  };
})();
if (typeof module !== "undefined") module.exports = FrostRoadbook;
