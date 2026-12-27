"use strict";
// All selections refer to indices in the original bag. Filtering never sorts
// or mutates the save, so the preview, lock and confirm target the same item.
const FrostLoot = (() => {
  const first = (s, filter) => s.bag.findIndex((g) => filter < 0 || g.slot === filter);
  function changes(game, preview) {
    return delta(game, game.assess(preview), game.s);
  }
  function delta(game, stat, plan, opponent = "") {
    const changes = FrostArsenal.compare(
      game.attributes,
      stat,
      FrostFencing.preview(game.s),
      FrostFencing.preview(plan),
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
      entries.map((e) => `<b class="${e.positive === null ? "replacement" : e.positive ? "up" : "down"}">${e.text}</b>`).join("");
    return (
      `<div class="trial-stats">${rows(list.slice(0, 4))}</div>` +
      (list.length > 4
        ? `<details class="inside tradeoffs"><summary>另有 ${list.length - 4} 项变化</summary><div class="trial-stats">${rows(list.slice(4))}</div></details>`
        : "")
    );
  }
  function adjust(game, batch, cmd, n) {
    if (!batch || typeof batch !== "object") return false;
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
  function confirm(game, index) {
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
  function quote(game, index, { btn, gear, title, row, resource }) {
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
    const seek=!!g.kindling;
    g.home();
    return g.enter(zone, rank,-1,seek);
  }
  // The pickup log is historical. Some of those objects may since have
  // been salvaged or replaced, or the knight may already be wearing one.
  const reviewing = new WeakMap();
  function spoils(g) {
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
    const pin = typeof FrostGlean === "undefined" ? null : FrostGlean.get(g);
    const at = pages ? Math.max(0, retained.indexOf(reviewing.get(g.trophies) || pin)) : 0;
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
      ? `<button class="${signed ? "primary " : ""}drop-visit" data-act="${signed ? "markInspect" : "inspectPrize"}">回城试穿</button>`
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
    if (game.recycled) notes.push("本场自动分解 " + game.recycled + " 件装备");
    return (
      found +
      FrostHallmarkUI.receipt(game) +
      FrostLiveryUI.gift(game) +
      (notes.length ? "<small>" + notes.join("　·　") + "</small>" : "")
    );
  }
  return { changes, delta, quote, confirm, adjust, first, prize, spoils, cycle, nextRank, advance };
})();
