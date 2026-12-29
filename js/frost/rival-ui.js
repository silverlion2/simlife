"use strict";
const FrostRivalUI = (() => {
  const R = FrostRival;
  const clock = (ms, places = 1) => {
    const t = Math.abs(ms);
    if (t >= 36e5) return Math.floor(t / 60000) + "分";
    const units = 10 ** places,
      round = Math.round((t / 1000) * units);
    const m = Math.floor(round / (60 * units)),
      s = (round / units) % 60;
    return m + ":" + s.toFixed(places).padStart(3 + places, "0");
  };
  function delta(d) {
    if (d == null) return "—";
    if (!d) return "持平";
    const caption = Math.abs(d) < 60000 ? Math.max(0.01, Math.abs(d) / 1000).toFixed(2) + "秒" : clock(d);
    return (d < 0 ? "快 " : "慢 ") + caption;
  }
  const painted = (d) =>
    `<b class="${d == null || !d ? "rv-even" : d < 0 ? "rv-ahead" : "rv-behind"}">${delta(d)}</b>`;
  function split(g) {
    const b = R.board(g);
    const t = b.splits[b.stage];
    return "追影　" + clock(b.ms, 2) + "　" + (t == null ? "已超过旧战进度" : painted(t));
  }
  function hud(g, host) {
    const bar = host.querySelector(".mh-rival");
    const r = g.moot.rival;
    if (bar.hidden === !!r) bar.hidden = !r;
    if (!r) return;
    const b = R.board(g);
    const ended = b.lost && b.expired;
    const ahead = b.remaining >= 0;
    const target = b.lastStage ? (b.lost ? "失利点" : "终点") : b.stage + 1 + (g.gale ? " 段" : " 阵");
    const tip = ended ? "已越过旧战失利点" : target + (ahead ? " 还剩 " : " 已过 ") + clock(b.remaining);
    const action = r.hide ? "显示" : "隐去";
    const stamp = action + clock(b.ms) + "/" + tip;
    if (bar.dataset.stamp === stamp) return;
    bar.dataset.stamp = stamp;
    bar.classList.toggle("rv-over", !ended && !ahead);
    bar.querySelector("span").textContent = (r.hide ? "计时　" : "追影　") + clock(b.ms);
    bar.querySelector("i").textContent = action;
    bar.querySelector("strong").textContent = tip;
    bar.setAttribute("aria-label", action + "旧战幻影，" + tip);
    bar.setAttribute("aria-pressed", String(!r.hide));
  }
  function summary(g) {
    const rec = g.s.fights[0];
    if (!rec?.pace || !rec.hunt) return "";
    const go = `<button class="rv-go" data-act="raceBook" title="回港查看战斗轨迹，与这场战斗的自己竞速">走位与追影　›</button>`;
    const b = R.board(g);
    if (!b) return `<div class="rv-card"><span>${clock(rec.ms, 2)}</span>${go}</div>`;
    const score = !rec.result
      ? "未到终点"
      : b.lost
        ? "越过旧战 · 通关"
        : !b.splits[2]
          ? "追平旧战"
          : b.splits[2] < 0
            ? "领先旧战"
            : "落后旧战";
    const labels = g.gale ? ["二段", "三段", "终点"] : ["一阵", "二阵", "终点"];
    const values = b.splits.map((d, i) => `<span>${labels[i]} ${painted(d)}</span>`).join("");
    return `<div class="rv-card"><span>${score}　${clock(rec.ms, 2)}</span>${go}</div>
        <div class="rv-summary" title="抵达各阶段时的累计差值，未抵达处留空">${values}</div>`;
  }
  function setting(g) {
    const r = g.moot?.rival;
    return r
      ? `<button data-act="raceToggle" aria-pressed="${!r.hide}">追影　${r.hide ? "仅计时" : "显示幻影"}</button>`
      : "";
  }
  return { hud, summary, split, setting, clock, delta };
})();
