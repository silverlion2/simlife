"use strict";
// The game is paused behind this field book. All numbers describe the
// proposed swap — use the same preview, rules and labels as the armory.
const FrostGleanUI = (() => {
  const G = FrostGlean;
  const sources = ["本场全部", "还在地上", "已经收下"];
  const tag = (p) => Frost.gearName(p);
  const stat = (value) => Math.round(value).toLocaleString("zh-CN");
  const delta = (value) => {
    const n = Math.round(value);
    return `<em class="gl-${n > 0 ? "up" : n < 0 ? "down" : "flat"}">${n > 0 ? "+" : ""}${stat(n)}</em>`;
  };
  function routeText(row) {
    if (!row.item)
      return (
        "现在" +
        (row.location === "穿戴中" ? "穿戴中" : "在" + row.location + "里") +
        "，打开行装可管理装备。"
      );
    if (row.waiting) return "悬赏委托的猎物仍在场，完成委托后再领取。";
    const text = {
      bag: "拾取后收入背包。",
      rescue: "行囊已满，救援战利品将转入私库。",
      locker: "背包已满，这件装备将留在私库。",
      recycle: "拾取时将拆解这件装备。",
      replace: "收下这件装备，同时拆解" + (row.cost ? "「" + tag(row.cost) + "」" : "旧装备") + "。",
    }[row.plan.path];
    return text + (row.plan.hold ? "已留一格给本场奖励。" : "") + (row.plan.path === "bag" ? "" : "沿途拾取会改变结果。");
  }
  function ledger(g, u, pin, A) {
    const rows = u.lines
      .map((row, i) => {
        const t = row.piece;
        return `<button data-act="glPick:${i}" class="gl-pick" aria-pressed="${u.pick === t}" title="${tag(t)}">
        ${A.icon(t, g.s.tide)}
        <span><b class="t${t.tier}">${pin === t ? "✦ " : ""}${tag(t)}</b>
        <small>${row.item ? row.distance.toFixed(1) + " 米" : row.location}　${u.order === 3 ? "生存 " : "秒伤 "}${delta(u.order === 3 ? row.life : row.dps)}</small></span>
      </button>`;
      })
      .join("");
    return `<div class="gl-list" aria-label="本场装备">${rows || '<div class="gl-none">没有符合条件的装备</div>'}</div>`;
  }
  function measure({ metrics: { before, after, zone, rank, school } }) {
    const line = (label, k) =>
      `<div><small>${label}</small><span>${stat(before[k])} → <b>${stat(after[k])}</b></span>${delta(after[k] - before[k])}</div>`;
    const site = Frost.zones[zone]?.name || "当前战场";
    return `<section class="gl-quote" aria-label="换装预估">
       ${line("秒伤", "dps")}${line("生存", "life")}
       <small>${site} · 第 ${rank} 阶　生存按${FrostArsenal.schools[school]}减伤估算。</small>
    </section>`;
  }
  function plate(row, s, u, btn, tools, pin, A) {
    const { piece: p } = row,
      base = s.equip[p.slot],
      item = u.before ? base : p;
    const index = u.lines.indexOf(row) + 1;
    return `<div class="gl-stage">
      <div class="gl-turn">
        ${btn("glStep:-1", "‹", "", u.lines.length < 2)}
        <b>${Frost.slots[p.slot]}　${index} / ${u.lines.length}</b>
        ${btn("glStep:1", "›", "", u.lines.length < 2)}
      </div>
      <div class="showpiece gl-preview">
        <canvas id="mannequin" width="782" height="864" tabindex="0" aria-label="${tag(item)}，拖动或用左右方向键旋转，滚轮缩放"></canvas>
        ${tools}
        <div class="gl-part">${u.before ? "身上" : "试穿"} · ${tag(item)}</div>
      </div>
      <div class="gl-modes">${btn("glWear:0", "试穿", !u.before ? "selected" : "")}
        ${btn("glWear:1", "身上", u.before ? "selected" : "")}
        ${btn("glBody", u.body ? "看部件" : "看全身")}</div>
    </div>
    <div class="gl-data">
      <div class="gl-sheet" tabindex="0" aria-label="装备详情">${A.info(item, false, s.tide)}</div>
      ${measure(row)}
    </div>
    <div class="gl-foot">
      <p class="${row.cost || row.plan?.path === "recycle" ? "warning" : ""}">${routeText(row)}</p>
      ${btn("glMark", pin === p ? "取消标记" : "✦ 标记", pin === p ? "selected" : "")}
      ${row.item ? btn("glWalk", row.waiting ? "待结算" : "前往拾取", "primary", row.waiting) : btn("close", "继续战斗", "primary")}
    </div>`;
  }
  function page(g, view, u, { btn, title, detailTools, armory }) {
    const row = G.open(g, u),
      pin = G.get(g);
    const old = document.querySelector(".gl-list")?.scrollTop;
    const turn = view.inspection?.focused === !u.body ? view.inspection.angle() : undefined;
    const label = G.labels[view.gleanMode] ?? G.labels[0];
    const total = g.drops.length;
    const content = row
      ? plate(row, g.s, u, btn, detailTools, pin, armory)
      : `<div class="gl-empty">
        <svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
         <path d="M48 6 78 32 72 66 48 90 24 66 18 32Z M48 13 70 34 66 62 48 81 30 62 26 34Z M30 34 46 43 48 68 50 43 66 34 M48 23 53 31 48 39 43 31Z"/>
        </svg>
        <strong>${u.source ? "这一栏暂时没有装备" : "还没有发现战利品"}</strong>
        <p>可在此试穿本场装备，比较换装前后的秒伤与生存。</p>
        <p>地面标签只影响名称显示。标记会保留这件物品的标签，拾取后可在结算时优先查看。</p>
      </div><div class="gl-foot">
        <p>战斗进度已暂停。按 B 返回战场。</p>
        ${u.source ? btn("glFrom:0", "查看全部") : ""}${btn("close", "继续战斗", "primary")}</div>`;
    title(
      "战场拾遗　·　地面 " + total + " 件",
      `<section class="gl-book"><div class="gl-options">
        <div role="group" aria-label="拾遗范围">${sources.map((name, i) => btn("glFrom:" + i, name, u.source === i ? "selected" : "")).join("")}</div>
        ${btn("glSort", "排序　" + G.sort[u.order])}
        ${btn("glLabel", "地面标签　" + label)}
      </div>
      ${ledger(g, u, pin, armory)}
      ${content}
      </section>`,
      true,
    );
    const list = document.querySelector(".gl-list");
    if (!list) return;
    if (old) list.scrollTop = old;
    if (!row) return;
    const active = list.querySelector('[aria-pressed="true"]');
    if (!active) return;
    const a = active.getBoundingClientRect(),
      l = list.getBoundingClientRect();
    if (a.bottom > l.bottom) list.scrollTop += a.bottom - l.bottom + 2;
    else if (a.top < l.top) list.scrollTop -= l.top - a.top + 2;
    // Keep the other slot cosmetics. Show real steel in the selected slot
    // even if the player's wardrobe currently hides it.
    const part = row.piece.slot;
    const worn = u.before ? g.s.equip.slice() : row.trial;
    const visible = FrostLivery.wear(g.s, worn, undefined, part);
    view.preview(document.querySelector("#mannequin"), u.body ? null : { part }, visible, g.s.tide, turn);
  }
  return { page, routeText };
})();
