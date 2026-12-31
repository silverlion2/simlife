"use strict";
// The binder holds the captions and links. Combat and eligibility stay in
// the model so a stale click cannot bypass a gate, even during a reload.
const FrostLeaves = (() => {
  const B = FrostFieldbook,
    C = FrostCanto;
  const motifs = [
    '<path d="m12 2 2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8z"/><circle cx="12" cy="12" r="7.4"/>',
    '<path d="M8 21 19 4m-3 13L5 4m0 0L4 9l4-2m11-3 1 5-4-2M4 17c7 2 12-2 12-12M3 21l3-4m-3 0h5"/>',
    '<path d="M2 21h20M4 21v-9l5-4 5 4v9M7 21v-5h4v5M13 10V7h6v14M12 7l4-5 4 5m-4 4v3"/>',
    '<path d="m4 2 4 1 10 11-3 3L4 6zM2 20l5-5m6-6 6-6 3-1-1 4-5 5m3 7 3 3M9 18l-5-6m9 6 6-6M5 21l-3-3m17 3 3-3"/>',
    '<path d="M2 14c4-5 8-7 14-3l3-3 3 1-2 3 1 4-4-2c-4 6-13 3-15 0Zm5-1h.2M9 8q-1-5-4-3m4 3q2-7 5-4M9 17q3 5 6 2"/>',
    '<path d="M2 7v11h4m4 0h4m4 0h4v-7l-3-3h-4V6H3L2 7m13 1v8M4 6V3h8v3M2 14h13m6-2h-6"/><circle cx="8" cy="18" r="2.6"/><circle cx="17" cy="18" r="2.6"/>',
    '<path d="m12 2 2.8 6.6L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8L12 2Z"/><circle cx="12" cy="12" r="2.3"/><path d="m5 5 1.6 1.6M19 5l-1.6 1.6M5 19l1.6-1.6M19 19l-1.6-1.6"/>',
    '<path d="M2 11 12 2l10 9m-18 1v9h16v-9M9 21V10h6v11M6 7V4h2v1"/><circle cx="13" cy="16" r=".6"/>',
    '<path d="M5 22V3m0 2c5-6 9 4 16-1l-3 5 3 6c-6 4-10-6-16 0M12 6v6m-2-3h4"/><circle cx="5" cy="2" r="1"/>',
  ];
  const emblem = (i) =>
    `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${motifs[i]}</svg>`;
  const picture = (n,zone=0) => `<div class="leaf-art leaf-art-${n} leaf-map-${zone}" aria-hidden="true"><i></i></div>`;
  const shade = (q, i) => (q.wins[i - 1] ? " ✓" : "");
  function dial(g, u, btn) {
    return `<div class="leaf-dial" aria-label="选择风浪">${C.ranks
      .map(([name], i) =>
        btn(
          "leafRank:" + (i + 1),
          name + shade(g.s.canto, i + 1),
          i + 1 === u.rank ? "active" : "",
          !C.available(g.s, i + 1),
        ),
      )
      .join("")}</div>`;
  }
  function shortcut(page, s) {
    if (page === 0 || page === 1) return { action: "leafOrders", label: "3D 秘境托管" };
    if (page === 3) return { action: "leafFit", label: s.bag.length || s.kits.chest.length ? "自动配装" : "七兵试锋" };
    return null;
  }
  function panel(g, u, { title, btn, hot }) {
    if (!g.town && g.finale) return tips(g, { title, btn, hot });
    const s = g.s,
      m = B.sheet(g, u, hot?.(9));
    const links = (key, kind = "") => (m[key] ? btn("leafGo:" + key, m[key].label, kind) : "");
    const current = u.page;
    const pinned = s.bookmark === current;
    const pages = g.town
      ? `<nav aria-label="手记书页" class="leaf-tabs">${B.tabs
          .map(
            (tab, i) =>
              `<button data-act="leafPage:${i}" title="${i+1}　${tab}" aria-keyshortcuts="${i+1}" aria-pressed="${i === current}" class="${i === current ? "active" : ""}">${emblem(i)}<span>${tab}</span><kbd>${i+1}</kbd>${s.bookmark === i && i ? "<i>◆</i>" : ""}</button>`,
          )
          .join("")}</nav>`
      : "";
    const focus =
      current > 0 && g.town
        ? `<button class="leaf-mark" data-act="leafMark" title="在城内标记这一页，按 F1 直接打开" aria-pressed="${pinned}"><svg width="14" height="18" viewBox="0 0 14 18" aria-hidden="true"><path d="M2 1h10v15l-5-3-5 3Z" fill="${pinned ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.5"/></svg>${pinned ? "已标记" : "标记此页"}</button>`
        : "";
    const rescued = current === 4 && s.saga.ending;
    const quick = g.town && shortcut(current, s);
    const campaign = current===2 && g.town
      ? btn("winter", FrostWinter.title+"　·　"+(FrostWinter.chapters[FrostWinter.stage(s)] || "再守三闸")+"　›", "winter-entry")
      : current===7 && g.town
        ? btn("paint", "行旅画匣　·　P　›", "winter-entry")
        : quick ? btn(quick.action, quick.label + "　·　Y　›", "winter-entry") : "";
    const marks =
      current === 0
        ? `<div class="leaf-line" aria-label="完成 ${B.progress(s)} 项，共 16 项">${Array.from({ length: 16 }, (_, i) => `<i class="${i < B.progress(s) ? "filled" : ""}"></i>`).join("")}</div>`
        : "";
    title(
      g.town ? "守灯人手记" : "战场手记",
      `<div class="leaf-board">
       <section class="leaf-opening">
         ${picture(current,m.zone)}
         <div class="leaf-letter">
          <div class="leaf-note">${m.ribbon}</div>
          <h2>${m.title}</h2>
          ${marks}
          <p>${m.prose}</p>
          ${rescued ? dial(g, u, btn) : ""}
          <div class="leaf-progress" aria-live="polite">${m.shortage || ""}</div>
          <div class="leaf-actions">${links("primary", "primary")}${links("side")}${links("extra")}${g.town&&u.page===2?btn("eveOpen","霜港守夜"):""}</div>
         </div>
         <div class="leaf-quote"><div>${m.line}</div>${campaign}</div>
         ${focus}
       </section>${pages}
     </div>`,
      true,
    );
  }
  function counts(c) {
    if (!c) return "";
    return `<div class="cantor-stats" aria-label="破锁次数与来袭次数">${["借潮", "引弩", "引雷"].map((label, i) =>
      `<span class="${c.links[i] ? "linked" : ""}">${label} <strong>${c.links[i]} / ${c.calls[i]}</strong></span>`
    ).join("")}<span>累计失血 <strong>${Math.ceil(c.wounds.reduce((a, b) => a + b, 0))}</strong></span></div>`;
  }
  function tips(g, { title, btn, hot }) {
    const c = g.finale;
    const lessons = [
      ["借潮", "站到锁座背后的青光里，让浪墙在你身前分开。逆潮时换到另一侧。"],
      ["引弩", "让锁座挡在自己和弩炮之间。箭路变红后还能横移，或迎着弩箭精准架反。"],
      ["落雷", "将金圈带到锁边。圆心固定、变红后，离开红圈或用 " + hot(4) + " 疾步闪避。"],
    ];
    const html = lessons
      .map(
        ([name, detail], i) => `<section class="${c && c.solved & (1 << i) ? "solved" : ""}">
      <b>${emblem(4)} ${name}</b><p>${detail}</p>
    </section>`,
      )
      .join("");
    title(
      "极光灯台　·　破锁诀窍",
      `<div class="cantor-tips"><p>目标是击碎三道金属锁。借敌人的力量让锁甲开裂，趁青光亮起连续攻击。此时按 ${hot(8)} 呼叫小队，破绽延长 2.2 秒。</p><div class="leaf-lessons">${html}</div>${counts(c)}
    <div class="leaf-controls">${btn("leafWhale", "观察巨鲸")}${btn(c ? "leafGo:primary" : "leafBack", c ? "继续战斗" : "返回手记", "primary")}</div></div>`,
      true,
    );
  }
  function lamps(g, { btn, title }) {
    const q = g.s.canto;
    const row = C.lamps
      .map(([label, tint], i) => {
        const owned = C.owned(q, i);
        const reason = owned
          ? i === q.lamp
            ? "港内点亮"
            : "可选"
          : i === 4
            ? "两项荣誉"
            : "完成" + B.rankName(i);
        return btn(
          "leafLamp:" + i,
          `<i style="--glass:#${tint.toString(16)}"></i>${label}<small>${reason}</small>`,
          q.lamp === i ? "active" : "",
          !owned,
        );
      })
      .join("");
    const tick = (i) => (q.honors & i ? "✓ " : "◇ ");
    title(
      "鲸歌余音　·　港口灯色",
      `<section class="cantor-lamps">
      <p>广场四盏鲸灯和北岸灯塔共用一套透镜。挑一种灯色，回港看看。</p>
      <div class="lamp-rack">${row}</div>
      <h3>月白金　·　荣誉灯色</h3>
      <p>${tick(1)}同一场中成功借潮、引弩、引雷。<br>${tick(2)}完成一次全程无伤解缚。两项荣誉可分别达成。</p>
      <div class="leaf-controls">${btn("leafBack", "返回手记")}${btn("leafFilm", "回看鲸歌")}${btn("leafHarbor", "回港看灯", "primary")}</div>
    </section>`,
      true,
    );
  }
  function result(g, { title, btn, prize }) {
    const c = g.finale,
      m = g.summary,
      won = g.result === "victory",
      s = g.s;
    const reward = won
      ? `<p>经验 +${m.xp}　金币 +${m.gold}　魂核 +${m.core}　星尘 +${c.dust}</p>${prize}`
      : `<p>${C.lesson(c)}</p>`;
    const newLight = c.first ? (g.rank === 1 ? "点亮" : "解锁") + C.lamps[g.rank][0] + "　" : "";
    const honors = (c.honors & 1 ? "三式齐鸣　" : "") + (c.honors & 2 ? "踏浪无伤　" : "");
    title(
      won ? "雾尽长歌　·　解缚" : "灯台失守",
      `<section class="cantor-end">
      <div class="cantor-farewell"><h2>${won ? "海面上，终于只剩浪声。" : "灯光还在。"}</h2>
      <p>${won ? (c.first ? "鲸群向北游去。守灯人说，明天不必再守夜了。" : "极光照亮了船帆，领航者再一次回到了海中。") : "锁链刺进石头的声音一阵阵传来。还有人等着你回来。"}</p>${counts(c)}</div>
      <b>${C.ranks[g.rank - 1][0]}　·　解缚 ${c.broken}/3　·　破绽 ${c.openings} 次　·　支援延长 ${c.assists} 次　·　${g.time.toFixed(1)} 秒</b>
      <p class="leaf-honor">${newLight}${honors}${c.record ? "航程新纪录" : ""}</p>${reward}
      <div class="leaf-controls">${btn("retry", "再战")}${won ? btn("leafFilm", "回看鲸歌") : ""}${btn("leafReturn", won ? "查看灯色" : "破锁诀窍")}${btn("home", "返回霜港", "primary")}</div>
    </section>`,
      true,
      false,
    );
  }
  return { panel, lamps, tips, result, shortcut };
})();
