"use strict";
// Dressing-room controller. Previewing is read-only, including when an
// existing plan draws one of its twelve pieces from the private chest.
const FrostLocker = (() => {
  const A = FrostArsenal,
    D = FrostFencing,
    K = FrostKits;
  const numerals = ["Ⅰ", "Ⅱ", "Ⅲ"];
  const active = (on) => (on ? "active" : "");
  const state = () => ({
    plan: 0,
    whole: true,
    mode: "",
    stored: false,
    query: "",
    order: 0,
    change: null,
    repair: null,
    kitFocus: null,
    kitReference: null,
    suggestion: null,
    origin: null,
    revisit: null,
  });
  const source = (s, u) => (u.stored ? s.kits.chest : s.bag);
  const criterion = (order) => (order === 4 ? "dps" : order === 5 ? "life" : "");
  function listed(g, u, filter) {
    const items = source(g.s, u);
    const ids = K.find(items, filter, u.query, u.order, Frost.tiers);
    const key = criterion(u.order);
    return key ? FrostHallmark.ranked(g, items, ids, key) : ids;
  }

  const origins = ["身上", "背包", "私库"];
  const priorities = ["普攻", "连招", "承伤"];
  const location = ({ from, at }) => origins[from] + (from ? " " + (at + 1) : "");
  const signed = (n) => (n > 0 ? "+" + n : n < 0 ? String(n) : "持平");
  const grade = (n) => (n > 0 ? "up" : n < 0 ? "down" : "neutral");
  const displayChange = (n) => '<b class="' + grade(n) + '">' + signed(n) + "</b>";
  const rankBy = (rows, sort) =>
    rows.slice().sort((a, b) => b.scores[sort] - a.scores[sort] || a.id - b.id);
  const binding = (u) => (u.mode === "binding" ? u.change : null);
  const selected = (u) => binding(u)?.test?.row;
  function leave(u) {
    u.change = null;
    if (u.mode === "binding") u.mode = "";
  }
  function choose(g, u, row) {
    const change = binding(u);
    const test = row && K.difference(g, change.list, row);
    if (!test) return false;
    change.test = test;
    change.original = change.confirm = false;
    return true;
  }
  // Keep the very same piece when changing the reference page. If the
  // other page already holds it, say so and wait for a new selection.
  function open(g, u, keep = null, order = binding(u)?.order ?? 0, mode = u.kitReference?.mode ?? "boss") {
    const list = K.alternatives(g, u.plan, u.slot, mode);
    leave(u);
    if (!list) return false;
    const rows = rankBy(list.rows, order);
    u.change = { list, order, test: null, original: false, confirm: false, scroll: 0 };
    u.mode = "binding";
    // Keep only the combat reference after a replacement or an undo.
    // Candidate objects, ranks and confirmation tickets remain transient.
    u.kitReference = Object.freeze({ mode, zone: list.zone, target: list.target });
    if (!rows.length || list.old.piece === keep) return true;
    const row = rows.find((r) => r.entry.piece === keep) ?? rows[0];
    return choose(g, u, row);
  }
  function preview(g, u) {
    if (u.kitReference?.target && (!g.town || u.kitReference.zone !== FrostHallmark.focus(g)))
      u.kitReference = null;
    let change = binding(u);
    if (!change) leave(u);
    if (change) {
      if (!K.available(g, change.list)) leave(u);
      else if (change.list.slot !== u.slot || change.list.page !== u.plan) open(g, u);
      change = binding(u);
      if (change) {
        if (change.test) return change.original ? change.test.before : change.test.after;
        return K.preview(g, u.plan, true);
      }
    }
    u.change = null;
    return u.mode === "write" ? null : K.preview(g, u.plan, u.whole);
  }
  function changeAct(g, u, cmd, n, { say, chime }) {
    const c = binding(u);
    const focus = (control) => {
      u.kitFocus = control;
      return "draw";
    };
    const stale = () => {
      leave(u);
      u.repair = null;
      say("装备或配装已变动，请重新选择");
      return focus("kitMatch");
    };
    if (!g.town) return "draw";
    if (cmd === "kitMatch" && !u.mode) {
      if (!open(g, u)) return stale();
      return focus(selected(u) ? "row" : "kitDone");
    }
    if (cmd === "kitUndo" && !u.mode) {
      if (u.repair?.page !== u.plan || !K.undo(g, u.repair)) return stale();
      u.slot = u.repair.slot;
      u.repair = null;
      u.kitFocus = "kitMatch";
      say("已撤回换件，原有保护已恢复");
      chime();
      return "save";
    }
    if (!c) return "draw";
    if (cmd === "kitDone") {
      leave(u);
      return focus("kitMatch");
    }
    if (!K.available(g, c.list) || u.plan !== c.list.page || u.slot !== c.list.slot) return stale();
    if (cmd === "kitPick" && Number.isInteger(n) && n >= 0 && n < K.count) {
      const keep = selected(u)?.entry.piece ?? c.list.old.piece;
      u.plan = n;
      if (!g.s.kits.plans[n]) leave(u);
      else if (!open(g, u, keep)) return stale();
      return focus("kitPick:" + n);
    }
    if (cmd === "kitBack") {
      c.confirm = false;
      return focus("kitReview");
    }
    if (c.confirm) {
      if (cmd !== "kitReplace") return "draw";
      const receipt = K.replace(g, c.test);
      if (!receipt) return stale();
      u.repair = receipt;
      leave(u);
      u.kitFocus = "kitUndo";
      say("已更新「" + g.s.kits.plans[u.plan].name + "」的" + A.slots[u.slot] + "，身上装备未动");
      chime();
      return "save";
    }
    if (cmd === "kitJump" && c.list.counts[n]) {
      u.slot = n;
      if (!open(g, u)) return stale();
      return focus("row");
    }
    if (cmd === "kitTarget" && c.list.rows.length) {
      const keep = selected(u)?.entry.piece ?? c.list.old.piece;
      const mode = c.list.target ? "guard" : "boss";
      if (!open(g, u, keep, c.order, mode)) return stale();
      // Changing the comparison target never selects a better-scoring
      // item or flips a view of the original back to the trial.
      u.change.original = c.original;
      return focus("kitTarget");
    }
    if (cmd === "kitScore" && priorities[n] && c.list.rows.length) {
      const next = rankBy(c.list.rows, n)[0];
      if (!choose(g, u, next)) return stale();
      c.order = n;
      c.scroll = 0;
      return focus("kitScore:" + n);
    }
    if ((cmd === "kitMore" || cmd === "kitRows") && c.test) {
      const content = document.querySelector("#content"),
        drawer = content?.querySelector(".kit-rolls");
      if (!drawer) return "draw";
      const more = cmd === "kitMore";
      drawer.open = more;
      const target = more
        ? drawer.querySelector("summary")
        : content.querySelector('.kit-choices [tabindex="0"]');
      if (more) content.scrollTop += FrostViewport.box(drawer).top - FrostViewport.box(content).top - 4;
      else {
        // The list can be scrolled independently while the details are open.
        target?.scrollIntoView({ block: "nearest", inline: "nearest" });
        content.scrollTop = 0;
      }
      target?.focus({ preventScroll: true });
      return "focus";
    }
    c.scroll = document.querySelector(".kit-choices")?.scrollTop ?? 0;
    if (cmd === "kitSelect" && c.list.rows[n]) {
      if (!choose(g, u, c.list.rows[n])) return stale();
      return focus("row");
    }
    if (cmd === "kitCompare" && c.test) {
      c.original = !c.original;
      return focus("kitCompare");
    }
    if (cmd === "kitReview" && c.test) {
      c.original = false;
      c.confirm = true;
      return focus("kitBack");
    }
    return "draw";
  }

  // Escape follows the same non-writing path as the visible back button.
  // Keep I and ordinary fitting-room Escape free to close the whole panel.
  function stepBack(u, act) {
    const c = binding(u);
    if (c?.confirm) act("kitBack");
    else if (c && document.querySelector(".kit-rolls[open]")) act("kitRows");
    else if (c) act("kitDone");
    else if (!u.origin) return false;
    else if (u.mode) {
      u.kitFocus = "kitEdit:" + u.mode;
      act("kitCancel");
    } else act("kitToLoot");
    return true;
  }

  // Use a single tab stop for a large collection. Arrow keys always
  // move through the visible sort, not through raw inventory indices.
  function connect(u, reveal, game) {
    // Enter may still be held when focus has already moved from
    // confirmation to its undo button. Require a fresh press there.
    const page = document.querySelector(".kit-tabs")?.closest(".gear-list");
    if (page)
      page.onkeydown = (e) => {
        if (e.repeat && e.key === "Enter" && e.target.closest('button[data-act^="kit"], .kit-rolls summary'))
          e.preventDefault();
      };
    const host = document.querySelector(".kit-choices");
    if (host) {
      const scale = document.querySelector(".kit-forge input");
      if (scale) scale.oninput = () => supply(game, u);
      host.scrollTop = binding(u)?.scroll || 0;
      reveal(host, '[aria-pressed="true"]');
      const picker = host.closest(".kit-picker");
      const drawer = picker.querySelector(".kit-rolls");
      // A native disclosure opens below the fold on short screens.
      // Use the toolbar's scroll, stale-item check and focus restoration.
      if (drawer)
        drawer.querySelector("summary").onclick = (e) => {
          const toggle = picker.querySelector(drawer.open ? '[data-act="kitRows"]' : '[data-act="kitMore"]');
          if (!toggle) return;
          e.preventDefault();
          toggle.click();
        };
      picker.onkeydown = (e) => {
        if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
        const step = { ArrowDown: 1, ArrowUp: -1, Home: -Infinity, End: Infinity }[e.code];
        if (!step) return;
        const buttons = Array.from(host.querySelectorAll("button"));
        if (e.target.closest(".kit-rolls")) return;
        const index = buttons.indexOf(
          host.contains(e.target) ? e.target : host.querySelector('[tabindex="0"]'),
        );
        if (index < 0) return;
        e.preventDefault();
        const next = Math.max(0, Math.min(index + step, buttons.length - 1));
        if (next !== index) buttons[next].click();
      };
    }
    const focus = u.kitFocus;
    u.kitFocus = null;
    if (!focus) return;
    const control =
      focus === "row"
        ? host?.querySelector('[tabindex="0"]')
        : focus === "name"
          ? document.querySelector("#kitName")
          : document.querySelector('[data-act="' + focus + '"]');
    if (control)
      queueMicrotask(() => {
        if (!control.isConnected) return;
        const content = document.querySelector("#content");
        if (content) content.scrollTop = 0;
        control.focus({ preventScroll: true });
        if (focus === "name") control.select();
      });
  }

  function offer(g, u, piece) {
    u.suggestion = K.recommend(g, piece, "boss", criterion(u.order));
    const hint = u.suggestion;
    if (!hint) return "";
    if (hint.first)
      return '<button class="kit-offer" data-act="kitFromLoot" title="先记录身上的整套装备，再用本件试配。"><em>配装</em><strong>先记下身上这套</strong><span>试配</span><i aria-hidden="true">›</i></button>';
    const p = g.s.kits.plans[hint.page];
    const form = A.names[0][p.looks[0][0]];
    const measure = ["首领秒伤", "首领爆发", A.schools[hint.school] + "有效生命"][hint.which];
    const line = numerals[hint.page] + "　" + p.name + " · " + form;
    const tip =
      "按「" +
      p.name +
      "」整套估算对 " +
      FrostHallmarkUI.boss(g, hint.zone) +
      "（一阶）的" +
      measure +
      " " +
      hint.old +
      " → " +
      hint.next +
      "。点击查看其他变化，实物仍在原处。" +
      (piece.plus < hint.oldPlus ? "原件 +" + hint.oldPlus + "，可在词缀对照里试算强化。" : "");
    return (
      '<button class="kit-offer" data-act="kitFromLoot" title="' +
      tip +
      '"><em>试配</em><strong>' +
      line +
      "</strong><span>" +
      measure +
      " " +
      displayChange(hint.delta) +
      '</span><i aria-hidden="true">›</i></button>'
    );
  }

  // A bag visit borrows the existing equipment editor. Store the shelf
  // context only in this UI session, never on a plan or saved item.
  function link(g, u, view, request) {
    const { tab, cmd, n, selected, category, bagScroll, top } = request;
    if (tab === 1 && cmd === "kitFromLoot" && g.town && !u.hunt) {
      const part = source(g.s, u)[selected],
        was = u.suggestion;
      const now = K.recommend(g, part, "boss", criterion(u.order));
      if (
        !was ||
        !now ||
        was.first !== now.first ||
        was.piece !== part ||
        was.from !== now.from ||
        was.page !== now.page ||
        was.zone !== now.zone ||
        was.which !== now.which ||
        was.old !== now.old ||
        was.next !== now.next
      ) {
        const ids = listed(g, u, category),
          previous = source(g.s, u).indexOf(was?.piece);
        const next = [previous, selected].find((i) => ids.includes(i)) ?? ids[0] ?? -1;
        return { ...request, selected: next, message: "这件装备或配装已变动，请重新选择" };
      }
      const shelf = document.querySelector(".loot-grid");
      const origin = {
        width: shelf?.clientWidth,
        height: shelf?.clientHeight,
        first: !!now.first,
        piece: part,
        stored: u.stored,
        order: u.order,
        query: u.query,
        typed: document.querySelector("#lootQuery")?.value,
        plan: u.plan,
        slot: u.slot,
        whole: u.whole,
        selected,
        category,
        bagScroll,
        top,
        crop: view.inspection?.crop?.(),
        frame: view.inspection?.gearFrame,
      };
      u.plan = now.page;
      u.slot = part.slot;
      u.whole = true;
      if (!now.first && !open(g, u, part, now.which)) {
        u.plan = origin.plan;
        u.slot = origin.slot;
        u.whole = origin.whole;
        return { ...request, message: "装备已变动，请重新选择" };
      }
      u.origin = origin;
      u.kitFocus = now.first ? "name" : "row";
      return { ...request, tab: 5, top: 0 };
    }
    if (tab !== 5 || !u.origin || !(cmd === "kitDone" || cmd === "kitToLoot" || (cmd === "tab" && n === 1)))
      return null;
    const back = u.origin;
    leave(u);
    Object.assign(u, {
      origin: null,
      plan: back.plan,
      slot: back.slot,
      whole: back.whole,
      stored: back.stored,
      order: back.order,
      query: back.query,
      mode: "",
      kitFocus: null,
    });
    const stock = source(g.s, u),
      at = stock.indexOf(back.piece);
    const choices = listed(g, u, back.category);
    const index = choices.includes(at)
      ? at
      : choices.includes(back.selected)
        ? back.selected
        : (choices[0] ?? -1);
    u.revisit = back;
    return {
      tab: 1,
      category: back.category,
      selected: index,
      bagScroll: back.bagScroll,
      top: back.top,
      message: at < 0 ? "原件已移出，返回之前的仓位" : at !== index ? "这件已不符合原筛选条件" : "",
    };
  }
  function revisit(u, part, frame) {
    const back = u.revisit;
    u.revisit = null;
    if (!back) return null;
    const control =
      document.querySelector(".kit-offer, .loot-grid .chosen") || document.querySelector(".loot-grid");
    if (control)
      queueMicrotask(() => {
        if (control.isConnected) control.focus({ preventScroll: true });
      });
    return part === back.piece && frame === back.frame ? back.crop : null;
  }
  function entry(g, u, v, slot, btn) {
    if (!v || !g.town || u.mode) return "";
    if (u.repair && !K.reversible(g, u.repair)) u.repair = null;
    const undo = u.repair?.page === u.plan;
    if (undo || u.origin) {
      const buttons = [];
      if (undo) buttons.push(btn("kitUndo", "撤回" + A.slots[u.repair.slot] + "更换"));
      if (u.origin) buttons.push(btn("kitToLoot", u.origin.stored ? "返回私库" : "返回背包"));
      if (buttons.length === 1) buttons.push(btn("kitMatch", "再换一件"));
      return `<div class="kit-revision">${buttons.join("")}</div>`;
    }
    const count = [...g.s.equip, ...g.s.bag, ...g.s.kits.chest].filter(
      (p) => p.slot === slot && !K.member(p, u.plan),
    ).length;
    const label = count
      ? count + " 件可选"
      : g.s.bag.length + g.s.kits.chest.length
        ? "查看其他部位"
        : "暂无候选";
    return btn("kitMatch", "换一件 · " + label, "kit-edit-part");
  }
  function chooser(g, rows, c) {
    const { list, order, test } = c;
    return rows
      .map((r, i) => {
        const { piece } = r.entry;
        const selected = test?.row === r;
        const marker = piece.kit ? numerals.filter((_, j) => K.member(piece, j)).join("") : "";
        const source = [
          location(r.entry),
          "物等 " + A.profile(piece).level,
          marker,
          piece.locked ? "锁定" : "",
        ]
          .filter(Boolean)
          .join(" · ");
        const change = r.scores[order] - list.scores[order];
        const name = Frost.gearName(piece);
        const hint = [
          name,
          Frost.tiers[piece.tier],
          source,
          references(g.s, piece),
          priorities[order] + " " + signed(change),
        ]
          .filter(Boolean)
          .join("　");
        const tab = selected || (!test && !i) ? 0 : -1;
        return `<button data-act="kitSelect:${r.id}" title="${hint}" tabindex="${tab}" aria-pressed="${selected}">
        ${FrostArmory.icon(piece, g.s.tide)}<span><strong class="t${piece.tier}">${name}</strong><small>${source}</small></span>
        ${displayChange(change)}</button>`;
      })
      .join("");
  }
  function thresholds(test) {
    const changes = test.effects.filter((x) => /^(获得|失去)|阶 →|休眠/.test(x.text));
    return changes.sort((a, b) => Number(a.positive) - Number(b.positive));
  }
  function caps(test) {
    const [before, after] = test.over.map((rows) => new Map(rows.map((x) => [x.name, x.extra])));
    const out = [];
    for (const name of new Set([...before.keys(), ...after.keys()])) {
      const from = before.get(name) || 0,
        to = after.get(name) || 0;
      if (from !== to) out.push(name + "超限 " + from + "% → " + to + "%");
    }
    return out;
  }
  function line(entry, name) {
    const text = Frost.gearName(entry.piece);
    return `<div class="kit-source" title="${text}"><span>${name}</span><b class="t${entry.piece.tier}">${text}</b><em>${location(entry)}</em></div>`;
  }
  const targetLabel = (g, list) => list.target ? FrostHallmarkUI.boss(g, list.zone) : "暮林基准";
  function targetToggle(g, list) {
    const name = targetLabel(g, list);
    const tip = list.target
      ? name + " · 一阶首领。点击切换到暮林基准，按普通近卫试算普攻、按首领试算爆发和承伤。"
      : "按暮林近卫试算普攻，暮林首领试算爆发和承伤。点击改为 " +
        FrostHallmarkUI.boss(g, FrostHallmark.focus(g)) + " · 一阶。";
    return `<button class="kit-target" data-act="kitTarget" title="${tip}" aria-label="切换试算目标，当前为${name}">${name} <span aria-hidden="true">⇄</span></button>`;
  }
  function summary(g, t) {
    const part = t.list.slot;
    const style = A.profile(t.after.equip[part]);
    const look = FrostLivery.active(g.s);
    const cover = look?.parts[part] ? `<span>常驻外观优先 · ${look.name}</span>` : "";
    const finish = [A.names[part][style.skin], A.dyes[style.dye][0], A.surface(part)[style.polish][0]].join(
      " · ",
    );
    const school = A.schools[t.list.school];
    const names = ["普攻秒伤", "三招爆发", school + "有效生命"];
    const boss = t.list.target ? targetLabel(g, t.list) + " · 一阶" : "暮林首领";
    const notes = [
      (t.list.target ? boss : "暮林普通近卫") + " · 持续三击",
      boss + " · 霜旋、天陨、雷链的两种先手取较高值",
      boss + " · 计入" + school + "减伤后可承受的总伤害，不含格挡或护盾",
    ];
    const numbers = names.map((name, i) => {
      const a = t.list.scores[i],
        b = t.row.scores[i];
      return `<div title="${notes[i]}"><span>${name}</span><strong>${a} <i>→</i> ${b}</strong>${displayChange(b - a)}</div>`;
    });
    return `${line(t.list.old, "原件")}${line(t.row.entry, "候选")}
      <small class="kit-preserve">成套后 ${finish} ${cover}</small>
      <div class="kit-measures">${numbers.join("")}</div>`;
  }
  function effectLine(e) {
    return `<span class="${e.positive ? "up" : "down"}">${e.text}</span>`;
  }
  const prices = (effects) =>
    effects.length ? `<div class="kit-prices">${effects.map(effectLine).join("")}</div>` : "";
  // The upper comparison and replacement always refer to today's item.
  // Keep the projection below the fold, beside the reasons for the gap.
  function smithReport(t, stage, order) {
    const { stages, target, start } = t.forge;
    const names = ["普攻秒伤", "三招爆发", A.schools[t.list.school] + "有效生命"];
    const scores = t.list.scores;
    const body = names.map(
      (label, i) => `<tr><th scope="row">${label}</th><td>${scores[i]}</td><td>${t.row.scores[i]}</td>
        <td>${stage.scores[i]}</td><td>${displayChange(stage.scores[i] - scores[i])}</td></tr>`,
    );
    const first = stages.find((r) => r.scores[order] > scores[order]);
    const ahead =
      t.row.scores[order] <= scores[order] && first
        ? `升到 +${first.plus} 时${names[order]}首次高于原件。`
        : "";
    const added = stage.effects.map((x) => x.text).join("　");
    const over = caps({ over: [t.over[1], stage.over] });
    return `<table><thead><tr><th>本页整套</th><th>原件 +${target}</th><th>候选 +${start}</th>
      <th>试算 +${stage.plus}</th><th>比原件</th></tr></thead><tbody>${body.join("")}</tbody></table>
      <small>相对候选 +${start}　${added || "面板数值不变"}${over.length ? "　" + over.join("　") : ""}</small>
      ${ahead ? `<small class="kit-turning">${ahead}</small>` : ""}`;
  }
  // Stock may change with every expedition while this panel is open.
  // Count the respec only once, outside the smith's cumulative prices.
  function smithCost(g, t, stage) {
    const wallet = g.s.stock;
    const fee = t.after.cost;
    const available = (i) => wallet[i] - (i === 4 ? fee : 0);
    const missing = [];
    const lines = stage.cost.map((n, i) => {
      if (!n) return "";
      const gap = n - available(i);
      if (gap > 0) missing.push(i);
      return `<span>${Frost.resources[i]} <b>${n}</b>${gap > 0 ? `<em>缺 ${gap}</em>` : ""}</span>`;
    });
    const now = t.forge.stages.filter((r) => r.cost.every((n, i) => n <= available(i))).at(-1);
    const status = missing.length
      ? now
        ? "当前材料可升到 +" + now.plus
        : "当前材料还不够升一级"
      : "材料已备齐";
    const routes = ["", "铁矿去沉铁矿道", "符文去星语遗址", "魂核靠通关秘境", "金币来自远征和战斗"];
    return `<div class="kit-payment">${lines.join("")}</div>
      <small>${status}${fee ? "，已为本页洗点预留 " + fee + " 金币" : ""}。${missing.map((i) => routes[i]).join("，")}</small>`;
  }
  function supply(g, u) {
    const c = binding(u);
    if (!c?.test?.forge?.stages.length || c.confirm) return;
    const box = document.querySelector(".kit-forge");
    if (!box) return;
    const { stages } = c.test.forge;
    const scale = box.querySelector("input");
    const stage = scale ? stages[scale.valueAsNumber - stages[0].plus] : stages[0];
    if (!stage) return;
    if (scale && box.dataset.plus !== String(stage.plus)) {
      box.dataset.plus = String(stage.plus);
      scale.setAttribute("aria-valuetext", "试算强化 +" + stage.plus);
      box.querySelector(".kit-projection").innerHTML = smithReport(c.test, stage, c.order);
    }
    box.querySelector(".kit-budget").innerHTML = smithCost(g, c.test, stage);
  }
  function projection(g, t, order) {
    if (!t.forge) return "";
    const { start, target, limit, stages } = t.forge;
    const top = stages.at(-1);
    const cap = target > limit ? `，达不到原件 +${target}` : "";
    const heading = `<h4>${cap ? "强化试算" : "同强化试算"}<span>铁匠铺上限 +${limit}${cap}</span></h4>`;
    if (!top)
      return `<section class="kit-forge">${heading}<small>候选 +${start} 已达或超过当前上限，无法继续强化。</small></section>`;
    const slider =
      stages.length > 1
        ? `<label>+${start + 1}<input type="range" min="${start + 1}" max="${top.plus}" step="1" value="${top.plus}"
          aria-label="试算强化等级" aria-valuetext="试算强化 +${top.plus}">+${top.plus}</label>`
        : "";
    return `<section class="kit-forge" data-plus="${top.plus}">${heading}
      <small>${targetLabel(g, t.list)} · 只试算，不扣材料。换件后仍是 +${start}，穿上后可到铁匠铺强化。</small>
      ${slider}
      <div class="kit-projection" aria-live="polite">${smithReport(t, top, order)}</div>
      <div class="kit-budget">${smithCost(g, t, top)}</div></section>`;
  }
  function detail(g, t, limits, order) {
    const gear = (entry, label, plan) => {
      const fitted = plan.tuning.filter((q) => q.slot === entry.piece.slot).map((q) => q.name + " " + q.to);
      return `<div><small>${label} · ${location(entry)}</small>
        ${fitted.length ? `<small class="kit-mounted">本页调校　${fitted.join(" · ")}</small>` : ""}
        ${FrostArmory.info(entry.piece, true, g.s.tide, "", { g, plan })}</div>`;
    };
    const [old, trial] = t.opening;
    const changes = t.effects.filter((e) => !e.text.startsWith("普攻秒伤"));
    return `<details class="inside kit-rolls"><summary>词缀与收益明细</summary>
      ${projection(g, t, order)}
      ${prices(changes)}
      ${limits.length ? `<small>超出上限的部分不生效　${limits.join("　")}</small>` : ""}
      <small>霜旋 → 天陨 → 雷链　${old.frost.total} → ${trial.frost.total}
      <br>天陨 → 霜旋 → 雷链　${old.fire.total} → ${trial.fire.total}</small>
      <div class="locker">${gear(t.list.old, "原件", t.before)}${gear(t.row.entry, "候选", t.after)}</div>
      <small>按本页整套试算。${t.list.target ? "目标为" + targetLabel(g, t.list) + " · 一阶。" : "普攻按暮林普通近卫，爆发和承伤按暮林一阶首领。"}目标满血、未破防。爆发计入星痕，三招间隔 0.5 秒，两种顺序取较高值。有效生命按${A.schools[t.list.school]}减伤折算。未计临时增益、护盾、追击和治疗。</small>
      <button data-act="kitRows">返回候选</button></details>`;
  }
  function explanation(g, t) {
    const { from, piece } = t.row.entry;
    const former = t.list.old.piece;
    const others = g.s.kits.plans
      .filter((p, i) => p && i !== t.list.page && K.member(former, i))
      .map((p) => p.name);
    const old = former.locked
      ? "仍有手动锁。"
      : others.length
        ? "仍受「" + others.join("」「") + "」保护。"
        : A.saved({ ...former, kit: undefined })
          ? "解除本页保护，其他保护照旧。"
          : "解除本页保护，整理时请留意。";
    const stored = from === 2 && (piece.slot === 0 || piece.slot === 9);
    const risks = thresholds(t).filter((e) => !e.positive);
    const oldSetup = t.before.tuning.some((q) => q.slot === piece.slot);
    const nextSetup = t.after.tuning.filter((q) => q.slot === piece.slot);
    const hardware = nextSetup.length
      ? "本页记录新件的" + nextSetup.map((q) => q.name + "「" + q.to + "」").join("、") + "。"
      : oldSetup
        ? "本页移除此处的旧调校，已装改件留在原件上。"
        : "";
    return `<p>新件加入本页保护，仍在${origins[from]}。原件${old}</p>
      ${hardware ? `<small class="kit-mounted">${hardware}</small>` : ""}
      ${prices(risks)}
      ${stored ? "<small>武器或副手在私库，战中换手前需先取回或穿上。</small>" : ""}
      ${t.after.cost ? `<small>按当前加点，整套切换仍需 ${t.after.cost} 金币。</small>` : ""}`;
  }
  function exchange(g, u, c, btn) {
    const { list, test } = c;
    const title = A.slots[list.slot];
    const back = btn("kitDone", u.origin ? (u.origin.stored ? "‹ 私库" : "‹ 背包") : "‹ 配装");
    if (!list.rows.length) {
      const options = list.counts
        .map((n, i) => (n ? btn("kitJump:" + i, A.slots[i] + " · " + n) : ""))
        .join("");
      const hint = options
        ? `<p>身上、背包和私库里只有本页这一件。可以试试其他部位。</p><div class="kit-next">${options}</div>`
        : "<p>身上、背包和私库里还没有替换件。拿到新装备后，在人偶两侧选部位再来试试。</p>";
      return `<div class="kit-none"><div>${back}<b>${title} · 暂无替换件</b></div>${hint}</div>`;
    }
    if (c.confirm && test)
      return `<div class="locker kit-review"><section>${summary(g, test)}</section><section>
      <h3>只改「${test.before.p.name}」的${title}</h3><small>${targetLabel(g, list)}${list.target ? " · 一阶" : ""}试算。保留其他部位、造型和加点，实物不移动，换件免费。</small>
      <div class="pair">${btn("kitBack", "返回试穿")}${btn("kitReplace", "确认换件", "primary")}</div>
      ${explanation(g, test)}</section></div>`;
    const sort = priorities
      .map(
        (name, i) =>
          `<button data-act="kitScore:${i}" aria-pressed="${i === c.order}" title="按${name}排序并试穿首件">${name}</button>`,
      )
      .join("");
    const warning = test ? thresholds(test) : [];
    const surplus = test ? caps(test) : [];
    const loss = warning.length
      ? effectLine(warning[0]) + (warning.length > 1 ? " 等 " + warning.length + " 项" : "")
      : surplus[0];
    const rows = rankBy(list.rows, c.order);
    const position = test ? rows.indexOf(test.row) + 1 + "/" : "";
    const compare = test
      ? `${summary(g, test)}
      ${loss ? `<small class="kit-warning">${loss}</small>` : ""}
      <div class="pair">${btn("kitCompare", c.original ? "看候选" : "看原件", active(c.original))}${btn("kitReview", "更新本页 ›", "primary")}</div>`
      : `${line(list.old, "原件")}<p>这件已经记在本页。选另一件试穿，或切换上方配装对照。</p>`;
    return `<div class="kit-picker"><header>${back}<b>${title} · ${position}${rows.length}</b>
      ${test ? btn("kitMore", test.forge ? "词缀 · 强化试算" : "对照词缀") : ""}
      ${targetToggle(g, list)}${rows.length > 1 ? "<small>↑ ↓ 试穿</small>" : ""}
      <div role="group" aria-label="按此项排序并试穿首件">${sort}</div></header>
      <div class="locker"><div class="kit-choices" role="group" aria-label="${title}候选，方向键上下试穿">${chooser(g, rows, c)}</div>
      <section>${compare}</section></div>
      ${test ? detail(g, test, surplus, c.order) : ""}
      <small>按本页整套试算 · 点人偶两侧切换部位</small></div>`;
  }

  const references = (s, item) =>
    s.kits.plans
      .filter((p, i) => p && K.member(item, i))
      .map((p) => p.name)
      .join("、");
  // Compare each item's installed positions with its own bookmark. A new
  // part on an older page follows the real gear until the page is saved.
  function mounting(s, v, whole) {
    const parts = (v?.equip || s.equip).flatMap((piece) => K.settings(piece));
    if (!parts.length) return "";
    const title = !v
      ? "一并记录已装调校"
      : !whole
        ? "只换装备 · 调校沿用实物"
        : !v.tuning.length
          ? "本页未记调校 · 沿用实物"
          : v.retune
            ? "免费调校 " + v.retune + " 项 · 实物 → 本页"
            : "调校与实物一致";
    const rows = parts.map((q) => {
      const current = v?.tuning.find((n) => n.key === q.key);
      const shift = whole && current?.change;
      const inherited = v?.tuning.length && !current;
      return `<div><dt>${q.name}</dt><dd>${shift ? `<span>${current.from} → </span>` : inherited ? "<span>沿用 </span>" : ""}<b>${q.to}</b></dd></div>`;
    });
    return `<section class="kit-mount"><b>${title}</b><dl>${rows.join("")}</dl></section>`;
  }
  function description(g, u, v, slot, btn) {
    const s = g.s;
    const piece = (v?.equip || s.equip)[slot];
    const wt = A.profile(piece);
    const mark = v ? v.p.sigil : s.sigil;
    const choice = v || s;
    const stats = (v?.training || s.arsenal.points)
      .map((n, i) => `<span>${A.attributes[i][0]} <b>${n}</b></span>`)
      .join("");
    const skills = choice.talents
      .map((n, i) => {
        const path = D.variant(choice, i);
        const master = choice.discipline.master[i];
        return `<div title="${path ? path[1] : Frost.skills[i].desc}"><span>${Frost.skills[i].name}　${n}${master ? " +" + master : ""}</span><b>${path ? path[0] : "原式"}</b></div>`;
      })
      .join("");
    const part = v ? v.parts[slot].from : 0;
    const name = A.names[slot][wt.skin];
    const { active: id, auto } = v?.bond || s.quarry;
    const partner = !s.quarry.rank.some(Boolean)
      ? "点部位查看装备来源"
      : id === -1
        ? "未带战兽"
        : FrostQuarry.beasts[id].name + " Lv." + s.quarry.rank[id] + (auto ? " · 协攻" : " · 手动");
    const seals = (v?.seals || s.heritage.active)
      .map((i) => {
        if (i < 0) return "";
        const f = FrostHeritage.forms[i],
          rank = FrostHeritage.rank((v?.equip || s.equip)[f.slot]);
        const info = rank ? f.condition + " · " + f.describe(rank) : "所选装备未铸魂，当前休眠";
        return `<span title="${info}" style="--echo:${rank ? FrostSoulbook.tint(f.school) : "#b6afb0"}">${FrostSoulbook.art(i)}${f.name}${rank ? " " + rank : " 眠"}</span>`;
      })
      .join("");
    return `<div class="kit-facts">
      <div class="kit-detail">${FrostArmory.icon(piece, v?.tide || s.tide)}<div><strong class="t${piece.tier}">${Frost.gearName(piece)}</strong><small>${["身上", "背包", "私库"][part]} · ${name} · ${A.dyes[wt.dye][0]}</small></div></div>
      ${entry(g, u, v, slot, btn)}
      ${mounting(s, v, u.whole)}
      <div class="kit-points">${stats}</div>
      <div class="stats-block">${skills}<div><span>战印</span><b>${mark >= 0 ? Frost.sigils[mark].name : "未装备"}</b></div>
      ${FrostTalismans.outfit(s, v?.talisman) ? `<div><span>遗器</span><b>${FrostTalismans.label(s, v?.talisman)}</b></div>` : ""}
      ${s.tide.crest ? `<div><span>潮刃</span><b>${Frost.styles[(v?.tide || s.tide).style]}</b></div>` : ""}
      </div>
      <small>星痕盘　${(v?.stat || g.attributes).lattice.powered} 件接通　·　${partner}</small>
      ${seals ? `<div class="kit-souls">${seals}</div>` : ""}
    </div>`;
  }
  function mechanism(s, v) {
    if (!s.gadgets.level.some(Boolean)) return "";
    const G = FrostGadgets,
      ui = FrostGadgetsUI;
    const current = G.equipped(s);
    const chosen = v?.carrier === undefined ? current : v.carrier;
    const tag = !v
      ? "一并记录"
      : v.swap
        ? current
          ? "替换" + G.types[current.id].name
          : "挂上机关"
        : !v.p.gadget
          ? "此页未记 · 保留现状"
          : "保留现用";
    if (!chosen)
      return `<div class="kit-belt empty">${v?.swap ? "卸下" + G.types[current.id].name + " · 不带机关" : "未带机关 · " + tag}</div>`;
    const { id, level, style } = chosen,
      type = G.types[id];
    const label = type.name + " · " + type.modes[style];
    const scope =
      v?.swap && current?.id === id ? type.modes[current.style] + " → " + type.modes[style] : tag;
    const stats =
      id === 0
        ? `波及 ${chosen.radius} 米 · 绊锁 ${chosen.lock} 秒`
        : id === 1
          ? `分摊 ${chosen.reduction}% · 持续 ${chosen.life} 秒`
          : `射程 ${chosen.reach} 米 · 每程 ${chosen.targets} 人`;
    return `<button class="kit-belt" data-act="kitTurn" aria-pressed="false" title="${type.tactic} 点击近看背挂，再点还原取景">
      ${ui.icon(id)}<b>${label}</b><em>近看</em>
      <span>${scope} · ${ui.stages[level]} · ${ui.notes[id][style]}</span>
      <span>${stats}</span></button>`;
  }
  function tempo(g, v, ref) {
    if (!v.retune || !v.tuning.some((q) => q.change && ["weight", "head"].includes(q.key))) return "";
    const sample = (stat, setup) =>
      A.estimate(stat, D.preview(setup), ref?.zone ?? 0, ref?.target?.kind ?? 0, ref?.target);
    const before = sample(g.attributes, g.s);
    const after = sample(v.stat, v);
    const range = (r) => r.min + "–" + r.max;
    const step = (r) => r.step.toFixed(3) + " 秒";
    const opponent = ref?.target ? targetLabel(g, ref) : "暮林近卫";
    return `<div class="kit-tempo"><small>${opponent} · 首击按非暴击估算</small>
      <div><span>伤害</span><span>${range(before)}</span><i>→</i><b>${range(after)}</b></div>
      <div><span>间隔</span><span>${step(before)}</span><i>→</i><b>${step(after)}</b></div></div>`;
  }
  function book(g, u, v, btn) {
    const { s } = g,
      id = u.plan,
      p = s.kits.plans[id],
      mode = u.mode;
    const pair = (x, y) => `<div class="pair">${x}${y}</div>`;
    const confirm = (cmd, label) => pair(btn("kitCancel", "取消"), btn(cmd, label, "primary", !g.town));
    if (!p || mode === "write" || mode === "rename") {
      const renaming = mode === "rename";
      const starting = !p && u.origin?.first;
      const name = p?.name || D.forms[D.weapon(s)].name + " " + (id + 1);
      const submit = renaming ? "kitName" : "kitWrite";
      const action = renaming ? "保存名称" : p ? "确认覆盖" : "记录身上配装";
      return `<h3>${renaming ? "重命名" : p ? "用身上配装替换" : starting ? "先记下身上这套" : "记录当前配装"}</h3>
       ${starting ? `<small>保存整套实装和加点，再试穿「${Frost.gearName(u.origin.piece)}」。候选仍在${u.origin.stored ? "私库" : "背包"}。</small>` : ""}
       <label class="kit-label" for="kitName">方案名称　·　最多 12 个字</label>
       <input id="kitName" data-submit="${submit}" autocomplete="off" spellcheck="false" maxlength="12" value="${name}" ${g.town ? "" : "disabled"}>
       ${starting ? pair(btn("kitToLoot", u.origin.stored ? "返回私库" : "返回背包"), btn(submit, "保存并试穿", "primary", !g.town)) : p ? confirm(submit, action) : btn(submit, g.town ? action : "回到霜港后记录", "primary cta", !g.town)}
       ${renaming ? "" : mechanism(s, null)}
       <p>${renaming ? "只变更方案名称，保留装备和战技。" : p ? "将覆盖「" + p.name + "」并解除它对旧装备的保护。物品仍会留在原处。" : "记录 12 个部位、造型、配色、属性点、战技、战印、星痕盘、遗器、魂印与战兽出战方式。先试穿再确认，切换需回城。"}</p>
       <small>方案共用实物，沿用最新的强化和镶嵌。${s.gadgets.level.some(Boolean) ? "整套切换会复原机关和结构，沿用现有阶级。副本内只换主手和盾牌。" : "副本中按方案旁的快捷键可换上身上或背包里的主手和盾牌。"}</small>`;
    }
    if (mode === "forget")
      return `<h3>删除「${p.name}」</h3><p>物品不会被删除。未被其他方案使用的装备将解除配装保护，已有的手动锁定会保留。</p>${confirm("kitForget", "确认删除")}`;
    if (!v)
      return `<p>当前技能点已达上限，请先分配多余点数。</p>${btn("kitEdit:forget", "删除方案", "", !g.town)}`;
    const costs = ["属性重置", "战技重置"]
      .map((name, i) => (v.fees[i] ? name + " " + v.fees[i] : ""))
      .filter(Boolean)
      .join(" · ");
    const free = (s.level - 1) * 2 - v.training.reduce((n, x) => n + x, 0);
    const tip = u.whole
      ? `切换后剩余 ${free} 属性点、${v.free} 技能点。`
      : "保留属性、战技、星痕盘、遗器、魂印与战兽。更换装备、造型、战印和潮刃颜色。";
    const H = FrostHeraldry,
      device = H.read(v.tide.device);
    const worn = FrostTalismans.label(s);
    const selected = FrostTalismans.label(s, v.talisman);
    const change = worn !== selected ? "<br>遗器 · " + worn + " → " + selected : "";
    const heraldry =
      v.tide.device === s.bastion.device
        ? ""
        : device
          ? "纹章 · " +
            H.threads[device.metal][0] +
            H.symbols[device.symbol] +
            "　" +
            ["披风", "盾牌", "城旗"].filter((_, i) => device.apply & (1 << i)).join("、")
          : "卸下纹章，恢复装备原有花纹和城旗。";
    const apply = mode === "confirm";
    const noChange = !v.items && !v.looks;
    const title = apply
      ? "确认切换 · " + p.name
      : noChange && v.retune
        ? v.swap
          ? "切换机关与调校"
          : "同套装备 · 切换调校"
        : noChange && v.swap
          ? "装备不变 · 调整机关"
          : noChange
            ? "装备与造型不变"
            : `换装 ${v.items} 件　·　变更外观 ${v.looks} 件`;
    const gearwork = mechanism(s, v);
    const details = `<p>${tip}${change}${heraldry ? `<br>${heraldry}` : ""}</p>
      ${v.cost ? `<div class="kit-price">${costs}　·　共 ${v.cost} 金币</div>` : ""}`;
    const compact = !!(gearwork || v.retune) && !apply;
    const ref = u.kitReference;
    const cadence = tempo(g, v, ref);
    const label = ref?.target ? targetLabel(g, ref) : "";
    const gains = FrostLoot.delta(g, v.stat, v, label, ref);
    // Keep the button, fee and both previews together in a short window.
    // The hand's measured changes are already visible above the full list.
    const combined = gearwork && cadence;
    return `${apply ? "" : pair(btn("kitWhole:1", "整套切换", active(u.whole)), btn("kitWhole:0", "只换装备", active(!u.whole)))}
     <h3>${title}</h3>
     ${gearwork}
     ${cadence}
     ${combined ? "" : gains}
     ${compact ? "" : details}
     ${
       apply
         ? confirm("kitApply", v.cost ? "支付并切换" : "确定切换")
         : btn(
             "kitEdit:confirm",
             !g.town
               ? "回城后切换"
               : !v.differs
                 ? "与当前一致"
                 : v.cost > s.stock[4]
                   ? "金币不足"
                   : compact && v.cost
                     ? "应用此方案 · " + v.cost + " 金币"
                     : "应用此方案",
             "primary cta",
             !v.differs || !g.town || v.cost > s.stock[4],
           )
     }
     ${combined ? gains : ""}
     ${compact ? details : ""}
     ${apply ? "" : `<div class="kit-options">${btn("kitEdit:write", "覆盖", "", !g.town)}${btn("kitEdit:rename", "改名", "", !g.town)}${btn("kitEdit:forget", "删除", "", !g.town)}</div>`}`;
  }
  function plans(g, u, v, slot, btn) {
    const { s } = g;
    const options = s.kits.plans
      .map((p, id) => {
        const skin = p ? p.looks[0][0] : 0;
        const [tool, style] = p?.gadget ?? [];
        const hand = p && K.hands(s, id);
        const positions = hand?.pair[0].piece.tuning?.[id];
        const fittings = positions
          ? [A.stations[positions.weight], A.fletching.styles[positions.head]?.name]
              .filter(Boolean)
              .join(" · ")
          : "";
        const summary =
          tool === undefined
            ? fittings || D.forms[skin].name
            : tool < 0
              ? "空挂"
              : FrostGadgets.types[tool].modes[style];
        const detail = p
          ? A.weapons[skin].name + " · " + (hand?.locked ? "武器在仓库" : summary)
          : "记录身上装备";
        return btn(
          "kitPick:" + id,
          `<span>${numerals[id]}<kbd data-keycap="${id + 15}">${id + 1}</kbd></span><b${p ? ` title="${p.name}"` : ""}>${p ? p.name : "空位"}</b><small>${detail}</small>`,
          active(id === u.plan),
        );
      })
      .join("");
    const change = binding(u);
    if (change) return `<div class="kit-tabs">${options}</div>` + exchange(g, u, change, btn);
    return `<div class="kit-tabs">${options}</div><div class="locker plans">
    ${description(g, u, v, slot, btn)}<div class="kit-right">${book(g, u, v, btn)}</div></div>`;
  }
  function beltLabel(room, button, home) {
    room.beltHome = home;
    button.setAttribute("aria-pressed", String(!!home));
    button.querySelector("em").textContent = home ? "还原" : "近看";
  }
  // Return "focus" to rotate in place or keep an invalid text field and its selection intact.
  function act(g, u, cmd, param, { say, chime, view }) {
    const i = u.plan;
    const n = Number(param);
    const p = g.s.kits.plans[i];
    if (binding(u) || cmd === "kitMatch" || cmd === "kitUndo")
      return changeAct(g, u, cmd, n, { say, chime });
    if (cmd === "kitTurn") {
      const room = view.inspection;
      const button = document.querySelector('[data-act="kitTurn"]');
      if (room && button) {
        const home = room.beltHome ? null : room.crop();
        if (room.belt(room.beltHome)) beltLabel(room, button, home);
      }
      return "focus";
    }
    let message = "";
    if (cmd === "kitPick" && Number.isInteger(n) && n >= 0 && n < K.count) {
      u.plan = n;
      u.mode = "";
    } else if (cmd === "kitCancel") u.mode = "";
    else if (cmd === "kitWhole" && [0, 1].includes(n)) {
      u.mode = "";
      u.whole = !!n;
    } else if (!g.town) return;
    else if (cmd === "kitEdit" && p && ["confirm", "rename", "forget", "write"].includes(param))
      u.mode = param;
    else if (
      (cmd === "kitName" && u.mode === "rename") ||
      (cmd === "kitWrite" && (!p || u.mode === "write"))
    ) {
      const field = document.querySelector("#kitName");
      if (!field) return;
      const name = field.value.trim();
      if (!K.nameOK(name)) {
        field.focus();
        field.setCustomValidity("请输入 1 至 12 个汉字、字母、数字、空格或 · - _");
        field.reportValidity();
        field.oninput = () => field.setCustomValidity("");
        return "focus";
      }
      const starting = !p && cmd === "kitWrite" && u.origin?.first;
      if (starting) {
        const check = K.recommend(g, u.origin.piece, "boss");
        if (!check?.first || check.from !== (u.origin.stored ? 2 : 1)) {
          say("试穿的装备已变动，请返回重选");
          return "draw";
        }
      }
      if ((cmd === "kitName" ? K.rename : K.save)(g, i, name)) {
        message = "已保存 · " + name;
        if (starting) {
          u.origin.first = false;
          u.slot = u.origin.piece.slot;
          if (open(g, u, u.origin.piece, criterion(u.origin.order) === "life" ? 2 : 0)) {
            u.kitFocus = "row";
            say("已记下身上这套，试穿不会换掉实装");
            chime();
            return "save";
          }
        }
      }
    } else if (cmd === "kitForget" && u.mode === "forget" && K.remove(g, i))
      message = "已移除方案 · 物品已保留";
    else if (cmd === "kitApply" && u.mode === "confirm" && K.apply(g, i, u.whole)) {
      if (u.whole && p.poses) u.board = null;
      view.dress();
      message = "已切换 · " + p.name;
    }
    if (message) {
      u.mode = "";
      say(message);
      chime();
      return "save";
    }
    return "draw";
  }
  // The field rack is an at-a-glance view of the same three bookmarks.
  // Rebuild its icons only when the equipment or its physical location changes.
  function rack(g, root, hot) {
    const s = g.s;
    root.hidden = g.town || !s.kits.plans.some(Boolean);
    if (root.hidden) return;
    const items = s.kits.plans.map((p, i) => p && K.hands(s, i));
    const code = JSON.stringify(
      items.map(
        (q, i) =>
          q && [
            q.name,
            q.worn,
            q.locked,
            q.keepGadget,
            q.keepTuning,
            hot(i + 15),
            ...q.pair.map((r) => [
              A.portrait(r.next, s.tide),
              r.next.imprint?.polish,
              r.next.imprint?.hallmark,
              r.next.imprint?.weight,
              r.next.tier,
            ]),
          ],
      ),
    );
    if (root.dataset.rack !== code) {
      root.dataset.rack = code;
      root.innerHTML = items
        .map((v, i) => {
          if (!v) return "";
          const [main, off] = v.pair.map((q) => FrostArmory.icon(q.next, s.tide));
          const desc = [
            v.name,
            A.names[0][v.id] +
              (v.pair[0].next.imprint?.weight === undefined
                ? ""
                : " · " + A.stations[v.pair[0].next.imprint.weight] + "配重"),
            A.names[9][v.shield],
            v.locked ? "需从仓库取出" : v.worn ? "已持用" : "切换武器和盾",
            ...(v.keepGadget ? ["机关仅能回港切换"] : []),
            ...(v.keepTuning ? ["本页调校需回港切换"] : []),
          ].join(" · ");
          return `<button data-arms="${i}" aria-pressed="${v.worn && v.keepTuning ? "mixed" : v.worn}" title="${desc}" aria-label="${desc}" ${v.locked ? "disabled" : ""}>
        ${main}${off}<kbd data-keycap="${15 + i}">${hot(15 + i)}</kbd><b ${v.locked ? "" : "hidden"}>${v.locked ? "仓" : ""}</b></button>`;
        })
        .join("");
    }
    const a = g.art;
    for (const button of root.children) {
      const i = Number(button.dataset.arms);
      if (items[i].locked) continue;
      const on = a.change?.i === i;
      button.classList.toggle("pending", on);
      const label = on
        ? a.change.ready
          ? "换"
          : "候"
        : a.drawWait > 0 && !items[i].worn
          ? a.drawWait.toFixed(1)
          : "";
      const fg = button.querySelector("b");
      if (fg.textContent !== label) fg.textContent = label;
      fg.hidden = !label;
    }
  }
  return {
    state,
    source,
    listed,
    preview,
    references,
    plans,
    act,
    rack,
    beltLabel,
    connect,
    supply,
    stepBack,
    offer,
    link,
    revisit,
  };
})();
