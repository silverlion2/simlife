"use strict";
// All selections refer to indices in the original bag. Filtering never sorts
// or mutates the save, so the preview, lock and confirm target the same item.
const FrostLoot = (() => {
  const first = (s, filter) => s.bag.findIndex((g) => filter < 0 || g.slot === filter);
  function changes(game, preview) {
    return delta(game, game.assess(preview), game.s);
  }
  function delta(game, stat, plan, opponent = "", reference = undefined) {
    const changes = FrostArsenal.compare(
      game.attributes,
      stat,
      FrostFencing.preview(game.s),
      FrostFencing.preview(plan),
      reference?.zone ?? 0,
      reference?.target,
    );
    if (opponent) {
      for (const row of changes) row.text = row.text.replace(/^普攻秒伤/u, opponent + "秒伤");
    }
    // A fitted part is moved to its other position, never consumed. Keep
    // the two names together even at the four-line disclosure boundary.
    const list = [];
    for (let i = 0; i < changes.length; i++) {
      const swap = /^失去(箭镞|盾缘|护衬|战靴) · (.+)$/u.exec(changes[i].text);
      const prefix = swap && "获得" + swap[1] + " · ";
      if (swap && prefix && changes[i + 1]?.text.startsWith(prefix)) {
        const target = changes[++i].text.slice(prefix.length);
        list.push({ text: swap[1] + "　" + swap[2] + " → " + target, positive: null });
      } else list.push(changes[i]);
    }
    if (!list.length) return '<div class="trial-stats">实战属性相同</div>';
    const rows = (entries) =>
      entries
        .map(
          (e) =>
            `<b class="${e.positive === null ? "replacement" : e.positive ? "up" : "down"}">${e.text}</b>`,
        )
        .join("");
    return (
      `<div class="trial-stats">${rows(list.slice(0, 4))}</div>` +
      (list.length > 4
        ? `<details class="inside tradeoffs"><summary>另有 ${list.length - 4} 项变化</summary><div class="trial-stats">${rows(list.slice(4))}</div></details>`
        : "")
    );
  }
  function adjust(game, batch, cmd, n) {
    if (!batch || typeof batch !== "object" || FrostSalvage.active(batch)) return false;
    const q = FrostHallmark.quote(game, batch);
    if (q.stale) return false;
    if (cmd === "scopeScrap" && (n === 0 || n === 1)) {
      batch.filtered = n === 1;
      // Expanding the scope never automatically includes rare gear.
      batch.rare = false;
      return true;
    }
    if (cmd === "rareScrap" && q.rares) {
      batch.rare = !batch.rare;
      return true;
    }
    if (cmd === "printScrap") {
      const { add } = FrostHallmark.printPlan(game.s, q.rows, batch.keep);
      for (const piece of add) batch.keep.add(piece);
      return add.length > 0;
    }
    if (cmd !== "keepScrap" || !Number.isInteger(n)) return false;
    const item = batch.all[n];
    if (!q.rows.includes(item)) return false;
    if (batch.keep.has(item)) batch.keep.delete(item);
    else batch.keep.add(item);
    return true;
  }
  // An expedition can credit material between opening the confirmation
  // and clicking it. Never commit a smaller return than the player saw.
  const pending = new WeakMap();
  function sale(game, index) {
    const H = FrostHallmark;
    if (typeof index === "object") return H.quote(game, index);
    const { targets, income } = game.salvageQuote(index);
    return { targets, ...H.recovery(game.s, targets, income) };
  }
  const balance = (q) => JSON.stringify([q.income, q.ore, q.stones, q.lost]);
  const archive = (s, targets) =>
    JSON.stringify(targets.map((item) => item.imprint?.mods.map((m) => s.delve.prints[m.id])));
  function confirm(game, index, token = NaN) {
    if (FrostSalvage.active(index)) return FrostSalvage.settle(game, index, token);
    const seen = pending.get(game);
    pending.delete(game);
    if (!seen || seen.index !== index) return "stale";
    const q = sale(game, index);
    if (
      !q.targets.length ||
      q.targets.length !== seen.targets.length ||
      archive(game.s, q.targets) !== seen.archive ||
      q.targets.some((p, i) => p !== seen.targets[i] || JSON.stringify(p) !== seen.pieces[i])
    )
      return "stale";
    if (balance(q) !== seen.total) return "capacity";
    const ok = typeof index === "object" ? FrostHallmark.dismantle(game, index) : game.salvage(index);
    return !ok ? "stale" : q.capped ? "limited" : "complete";
  }
  // Opening the comparison of a bottom row must reveal its context,
  // including at 2x desktop zoom. Return to the same place after review.
  const manualScroll = new WeakMap();
  function refocus(batch, cmd, content, refresh) {
    const stable = ["salvagePick", "salvageCompare", "salvageKeep"].includes(cmd);
    if (cmd === "salvageReview") manualScroll.set(batch, content.querySelector("[data-scroll]").scrollTop);
    refresh(!stable);
    const list = content.querySelector("[data-scroll]");
    if (!list) return;
    if (cmd === "salvageEdit") list.scrollTop = manualScroll.get(batch) || 0;
    if (!stable) (content.querySelector('[data-act="salvageEdit"]') || list).focus({ preventScroll: true });
    if (cmd !== "salvageCompare") return;
    const row = list.querySelector('[aria-expanded="true"]')?.closest(".sv-offer");
    if (row) {
      const a = FrostViewport.box(row),
        b = FrostViewport.box(list);
      const shift = Math.min(a.top - b.top, Math.max(0, a.bottom - b.bottom));
      list.scrollTop += shift;
    }
  }
  function manual(g, batch, { title, btn, resource }) {
    const q = FrostSalvage.quote(g, batch);
    if (!q) {
      title("逐件挑选", `<p>装备已变动，请返回背包重新挑选。</p>${btn("backLoot", "返回背包")}`);
      return;
    }
    const s = g.s,
      A = FrostArsenal,
      H = FrostHallmark;
    const numbers = H.forecast(g, g.attributes);
    const boss = FrostHallmarkUI.boss(g, numbers.zone);
    const active = !!q.review;
    const { available, choice, add } = H.printPlan(s, q.rows, q.keep);
    const lines = active ? q.targets : q.rows;
    const arrow = (n) => (n > 0 ? "+" + n : n === 0 ? "持平" : String(n));
    function score(piece) {
      const equip = s.equip.slice();
      equip[piece.slot] = piece;
      const { before, after } = H.forecast(g, g.assess(equip));
      const stat = (k, caption) => {
        const change = after[k] - before[k];
        const type = change > 0 ? "gain" : change < 0 ? "loss" : "";
        return `<span>${caption} <b class="${type}">${arrow(change)}</b></span>`;
      };
      return `<div class="sv-score">${stat("dps", "秒伤")}${stat("life", "生存")}</div>`;
    }
    function describe(p, location, compare = false) {
      const m = A.profile(p);
      const mods = m.mods
        .map((v) => {
          const highlight = !compare && available.has(v);
          const tip = choice.get(p) === v.id ? "荐 " : "";
          return `<span class="${highlight ? "sv-ink" : ""}">${tip}${A.describe(v)} T${v.rank} · ${v.roll}%</span>`;
        })
        .join("");
      const family = A.sets[m.family];
      const details = [Frost.tiers[p.tier], "物等 " + m.level, FrostArmory.mainStats(p)];
      if (family) details.push(family.name);
      if (m.holes) details.push(m.holes + " 孔");
      if (p.locked || p.kit) details.push("受保护");
      return `<div class="sv-describe">
        <div>${FrostArmory.icon(p, s.tide)}<span><b class="t${p.tier}">${Frost.gearName(p)}</b>
        <em>${location}</em><small>${details.join(" · ")}</small></span></div>
        ${mods ? `<div class="sv-mods">${mods}</div>` : ""}
      </div>`;
    }
    function item(p) {
      const at = batch.all.indexOf(p);
      const chosen = !q.keep.has(p);
      const peers = FrostSalvage.peers(g, p).filter((t) => t.from !== 0);
      const compare = q.compare === at;
      const name = Frost.gearName(p);
      const action = `<button data-act="salvagePick:${at}" aria-pressed="${chosen}" aria-label="选择分解 背包 ${at + 1} ${name}">${chosen ? "已选" : "选择"}</button>`;
      const label = compare
        ? "收起"
        : !peers.length
          ? "对照"
          : (p.imprint?.family ? "同套 " : "同部位 ") + peers.length;
      const toggle = `<button data-act="salvageCompare:${at}" aria-expanded="${compare}" title="对比穿戴、背包和私库的同部位装备">${label}</button>`;
      const examples =
        !compare || active
          ? ""
          : [{ piece: s.equip[p.slot], from: 0, at: p.slot }, ...peers]
              .map((other) => {
                const spot =
                  other.from === 0 ? "穿戴中" : (other.from === 1 ? "背包 " : "私库 ") + (other.at + 1);
                const removing = q.targets.includes(other.piece);
                return `<div class="sv-peer">${describe(other.piece, spot + (removing ? " · 已选" : ""), true)}${score(other.piece)}</div>`;
              })
              .join("");
      return `<article class="sv-offer" data-chosen="${chosen}">
        ${describe(p, "背包 " + (at + 1))}${score(p)}
        ${active ? "" : '<div class="sv-controls">' + toggle + action + "</div>"}
        ${examples}
      </article>`;
    }
    const scope = batch.shown.length !== batch.all.length;
    const count = q.targets.length;
    const high = q.targets.filter((p) => p.tier === 3).length;
    const total = [1, 4].map((i) => resource(i) + Frost.resources[i] + " +" + q.income[i]).join("　");
    const cap = q.capped ? '<small class="sv-caution">仓储已满，超过容量的材料无法入库。</small>' : "";
    const option =
      !active && scope
        ? btn("salvageScope:" + Number(!q.filtered), q.filtered ? "显示全包" : "只看筛选", "", !!count)
        : "";
    const print = !active && add.length ? btn("salvageKeep", "留拓印 " + add.length) : "";
    const risk = active
      ? `<small class="sv-caution">含传说 ${high} 件${add.length ? " · 建议保留 " + add.length + " 件用于拓印" : ""}。分解后无法找回。</small>`
      : `<small>逐件选择，可包含套装与传说。锁定、配装、强化、铸魂、加工、战徽与私库均受保护。</small>`;
    const back = active ? btn("salvageEdit", "返回调整", "primary") : btn("backLoot", "取消");
    const next = active
      ? btn("confirmScrap:" + q.review, "确认分解 " + count + " 件", "sv-destroy")
      : btn("salvageReview", "核对 " + count + " 件", "primary", !count);
    const actions = active ? next + back : back + btn("salvageClear", "清空选择", "", !count) + next;
    const hint = q.filtered ? "筛选内" : "背包";
    const list = lines.map(item).join("") || "<p>当前范围没有可选装备。</p>";
    title(
      active ? "核对分解清单" : "逐件挑选",
      `<div class="sv-intro"><div><strong>${hint} · 已选 ${count} 件</strong> <span>${total}</span></div>${option}${print}</div>
      <div class="sv-guidance">${cap}${risk}
        <small>对照当前穿戴，按${boss}的秒伤与${A.schools[numbers.school]}有效生命估算。<b>荐</b> 标记可拓印的优选词缀。</small>
      </div>
      <div class="scrap-list sv-list" tabindex="0" role="region" data-scroll aria-label="背包自选装备">${list}</div>
      <div class="pair sv-steps">${actions}</div>`,
      true,
    );
  }
  function quote(game, index, { btn, gear, title, row, resource }) {
    if (FrostSalvage.active(index)) {
      pending.delete(game);
      return manual(game, index, { title, btn, resource });
    }
    const batch = typeof index === "object" ? index : null;
    const result = sale(game, index);
    const { targets, income } = result;
    pending.set(game, {
      index,
      targets,
      pieces: targets.map((p) => JSON.stringify(p)),
      total: balance(result),
      archive: archive(game.s, targets),
    });
    const rows = batch ? result.rows : targets;
    const { available, choice, add } = FrostHallmark.printPlan(game.s, rows, batch?.keep);
    const candidate = (item, mod) => {
      const text = FrostArsenal.describe(mod);
      if (!available.has(mod)) return text;
      const aim = batch && choice.get(item) === mod.id;
      const label = game.s.delve.prints[mod.id] ? "可提升" : "未收录";
      return `<span class="${aim ? "hm-print-first" : "hm-print-option"}" title="T${mod.rank} · ${mod.roll}%">${aim ? "荐 " : ""}${text} · ${label}</span>`;
    };
    const list = rows
      .map((g) => {
        if (!batch && !available.size) return row(gear(g), "");
        const stats = g.imprint?.mods.map((m) => candidate(g, m)).join("　");
        const label = gear(g) + (stats ? `<small class="hm-scrap-mods">${stats}</small>` : "");
        if (!batch) return row(label, "");
        const held = batch.keep.has(g);
        return row(
          label,
          `<button data-act="keepScrap:${batch.all.indexOf(g)}" class="${held ? "active" : ""}" aria-pressed="${held}" aria-label="本次保留 ${Frost.gearName(g)}">${held ? "已留存" : "本次保留"}</button>`,
        );
      })
      .join("");
    const names = {
      stock: Frost.resources,
      ore: FrostHeritage.ores.map((q) => q[0]),
      stones: FrostArsenal.stones.map((q) => q[0]),
    };
    const entries = (key) => result[key].flatMap((n, i) => (n ? [names[key][i] + " +" + n] : []));
    const stones = entries("stones"),
      returned = entries("ore");
    const loss = result.lost.map(({ key, i, amount }) => names[key][i] + " " + amount).join("　");
    const total = [1, 4].map((i) => resource(i) + Frost.resources[i] + " +" + income[i]).join("　");
    const scope = batch && batch.shown.length < batch.all.length;
    const outside = scope && !batch.filtered ? targets.filter((p) => !batch.shown.includes(p)).length : 0;
    const filters = batch
      ? `<div class="hm-scrap-options">
      ${scope ? btn("scopeScrap:0", "整个背包", batch.filtered ? "" : "active") + btn("scopeScrap:1", "只分筛选内", batch.filtered ? "active" : "") : ""}
      ${FrostSalvage.canChoose(game) ? btn("salvageOpen", "逐件挑选") : ""}
      ${result.rares ? btn("rareScrap", (batch.rare ? "移除" : "加入") + "稀有散件 " + result.rares, batch.rare ? "active" : "") : ""}
    </div>`
      : "";
    const wax = game.s.delve.wax;
    const preserve = !available.size
      ? ""
      : `<div class="hm-print-notice"><div><b>${batch ? "按词缀保留本批最佳原件，需另行拓印" : "直接分解会失去拓印机会"}</b>
        <small>${game.town ? "拓印工坊" : "回城后去拓印工坊"}每件只能取一条，耗灯髓 1${wax ? "（持有 " + wax + "）" : "，可去沉城收集"}</small></div>
        ${batch ? btn("printScrap", add.length ? "本次留拓印 " + add.length + " 件" : "已留 " + choice.size + " 件待拓印", "hm-print-retain", !add.length) : ""}</div>`;
    const notice = batch
      ? (batch.rare ? "包含稀有散件。" : "只分解精制和魔法装备。") +
        "保留锁定、配装、套装、铸魂、战徽、强化及加工件。"
      : "分解后无法找回装备，强化材料不会全部返还。";
    title(
      batch ? "批量分解" : "分解装备",
      `<div class="center scrap-total">${filters}<h3>${batch ? (batch.filtered ? "筛选内" : "整个背包") + "　·　" : ""}${targets.length} 件装备　·　回收所得</h3>
      <p>${total}</p>
      ${result.capped ? "<p class='warning'>仓储容量不足，继续分解会损失　" + loss + "</p>" : ""}
      ${returned.length ? "<p>返还魂材　" + returned.join("　") + "</p>" : ""}
      ${stones.length ? "<p>返还符石　" + stones.join(" · ") + "</p>" : ""}
      <small class="${batch?.rare || outside ? "warning" : ""}">${outside ? "包含筛选外的 " + outside + " 件。" : ""}${notice}</small></div>
      ${preserve}
      <div class="scrap-list${batch || available.size ? " hm-scrap" : ""}" tabindex="0" data-scroll role="region" aria-label="待分解装备">${list || '<p class="center">当前范围没有可分解的装备。</p>'}</div>
      <div class="pair">${btn("backLoot", "取消")}${btn("confirmScrap", "确认分解 " + targets.length + " 件", "primary", !targets.length)}</div>`,
    );
  }
  // A special encounter owns its route back to town. In particular, a
  // wardrobe shortcut must never skip a first homecoming or a voyage stop.
  const regular = (g) => !!g.result && FrostHallmark.standard(g);
  function nextRank(g) {
    if (!regular(g) || g.zone >= 3 || g.result !== "victory") return 0;
    const rank = g.rank + 1;
    return g.accessible(g.zone, rank) ? rank : 0;
  }
  function advance(g) {
    const rank = nextRank(g),
      zone = g.zone;
    if (!rank) return false;
    const seek = !!g.kindling;
    g.home();
    return g.enter(zone, rank, -1, seek);
  }
  // The pickup log is historical. Some of those objects may since have
  // been salvaged or replaced, or the knight may already be wearing one.
  const reviewing = new WeakMap();
  function spoils(g, target = null) {
    const {
      bag,
      equip,
      kits: { chest },
    } = g.s;
    const retained = g.trophies.filter((p) => bag.includes(p) || equip.includes(p) || chest.includes(p));
    retained.sort(
      (a, b) =>
        Number(!!b.imprint?.hallmark) - Number(!!a.imprint?.hallmark) ||
        b.tier - a.tier ||
        Frost.power(b) - Frost.power(a),
    );
    const open = regular(g) && (g.zone < 4 || g.s.saga.ending);
    // Specials have their own route back. Reviewing their loot is read-only.
    // Neither bag nor locker gets reordered when paging through acquisition.
    const pages = !!g.result && !g.town && !g.practice && retained.length > 1;
    // A matching series reward starts the same viewer used by inspection
    // and left/right paging. Do not reset it when the player turns a page.
    if (target && retained.includes(target) && !reviewing.has(g.trophies))
      reviewing.set(g.trophies, target);
    const pin = typeof FrostGlean === "undefined" ? null : FrostGlean.get(g);
    const at = pages ? Math.max(0, retained.indexOf(reviewing.get(g.trophies) || pin || g.raid?.prize)) : 0;
    const best = retained[at];
    const stash = retained.filter((p) => chest.includes(p)).length;
    const location = !best ? "" : chest.includes(best) ? "私库" : equip.includes(best) ? "穿戴中" : "背包";
    const inspect = best && !equip.includes(best) && open ? best : null;
    return { total: retained.length, best, stash, location, inspect, pages, at, retained };
  }
  function fitting(g, piece, location) {
    const equipment = g.s.equip.slice();
    equipment[piece.slot] = piece;
    const p = FrostHallmark.forecast(g, g.assess(equipment), g.zone, g.rank);
    function change(key) {
      const v = p.after[key] - p.before[key];
      return v ? `<b class="${v > 0 ? "up" : "down"}">${v > 0 ? "+" : ""}${v}</b>` : "持平";
    }
    const school = FrostArsenal.schools[p.school];
    return `<small class="drop-fit" title="按本场满血首领、完好护甲估算，普攻秒伤由 ${p.before.dps} 变为 ${p.after.dps}。满血可承受的${school}伤害由 ${p.before.life} 变为 ${p.after.life}，不计格挡、回复与临时护盾。">
      <span>${location || "试穿"}</span><span>预估对首领秒伤 ${change("dps")}</span><span>${school}有效生命 ${change("life")}</span>
    </small>`;
  }
  function card(g, { row, gear }, record) {
    const { best, inspect, location, pages, at, total } = record;
    if (!best) return "";
    const turn = pages
      ? `<span class="drop-turn" title="左右方向键翻看${total > 5 ? "，按住 Shift 每次翻 5 件" : ""}">
      <button data-act="prizeCycle:-1" aria-label="上一件战利品" aria-keyshortcuts="ArrowLeft">‹</button>
      <span>${at + 1} / ${total}</span>
      <button data-act="prizeCycle:1" aria-label="下一件战利品" aria-keyshortcuts="ArrowRight">›</button></span>`
      : "";
    const signed = best.imprint?.hallmark && g.hunt?.gear === best;
    const visit = inspect
      ? `<button class="${signed ? "primary " : ""}drop-visit" data-act="${signed ? "markInspect" : "inspectPrize"}">回城试穿</button><button class="drop-build" data-act="fitPrize" aria-keyshortcuts="Y" title="回城后围绕这一件自动配装。试配不会移动实物。">回城配装 Y</button>`
      : "";
    const caption = pages ? (inspect ? "" : location) : location + " · 精选";
    return (
      row(gear(best), `<small>${turn}${caption}${visit}</small>`) +
      (inspect ? fitting(g, inspect, pages ? location : null) : "")
    );
  }
  function cycle(g, step, helpers) {
    if (![-5, -1, 1, 5].includes(step)) return false;
    const { pages, at, total, retained } = spoils(g);
    if (!pages) return false;
    const jump = total > 5 ? step : Math.sign(step);
    reviewing.set(g.trophies, retained[(at + total + jump) % total]);
    if (helpers) {
      const node = helpers.host;
      const focus = node.contains(document.activeElement);
      node.innerHTML = card(g, helpers, spoils(g));
      if (focus)
        node.querySelector(`[data-act="prizeCycle:${Math.sign(step)}"]`)?.focus({ preventScroll: true });
      node.scrollIntoView({ block: "nearest" });
    }
    return true;
  }
  function prize(game, { row, gear }, record = spoils(game)) {
    const { best, stash } = record;
    const found = best
      ? `<div class="best-drop" aria-live="polite" aria-atomic="true">${card(game, { row, gear }, record)}</div>`
      : "";
    const notes = [];
    const stored =
      stash -
      Number(
        !!game.wreck?.prize &&
          record.retained.includes(game.wreck.prize) &&
          game.s.kits.chest.includes(game.wreck.prize),
      );
    if (stored > 0) notes.push(stored + " 件装备已存入私库");
    if (game.recycled && !FrostSalvage.ledger(game).rows.length)
      notes.push("本场自动分解 " + game.recycled + " 件装备");
    return (
      found +
      FrostHallmarkUI.receipt(game) +
      FrostLiveryUI.gift(game) +
      (notes.length ? "<small>" + notes.join("　·　") + "</small>" : "") +
      FrostSalvage.receipt(game)
    );
  }
  return {
    changes,
    delta,
    quote,
    confirm,
    refocus,
    adjust,
    first,
    prize,
    spoils,
    cycle,
    nextRank,
    advance,
  };
})();
