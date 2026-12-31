"use strict";
// A page is a live reading of the player's atlas. No duplicate discoveries,
// copied timers, or inventory entries to reconcile after a trip or a reload.
const FrostFieldNotes = (() => {
  const O = FrostOutlands,
    R = O.R,
    C = FrostReachChart,
    L = FrostRoadSilk,
    S = FrostSpoor,
    T = FrostStorm;
  const legends = R.regions.length;
  const notes = [
    "鹿角驿窗下长着薄荷。夜里借一盏灯，沿河找失路的猎人。",
    "古炉每熄一夜，谷里的造钟人便在铜锁上刻下一道新痕。",
    "积雪封路的日子，渡鸦把引航人的家书送到了雪岭以南。",
    "潮水退尽，守灯人还能从礁缝里捡到失船的铜扣。",
    "暮色落下，晚榆在北门外点起一盏迎送行商的灯。",
    "西风从山口吹来，麦浪一层层倒向旧塔的石阶。",
  ];
  const numeral = ["Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ", "Ⅴ", "Ⅵ"];
  const area = (p) => R.biome(p.x, p.z);
  const dens = R.regions.map((_, i) => R.camps.filter((c) => area(c) === i));
  function status(s, p) {
    const done = R.done(s, p.id);
    if (R.warp(p)) return done ? "已点亮" : "待点亮";
    if (p.kind === "cache") return done ? "已开启" : "待开启";
    if (p.kind === "cairn") return done ? "已读" : "待读";
    if (p.kind === "herb") {
      const laps = O.next(s, p.id);
      return laps ? "再等 " + laps + " 轮" : "可采集";
    }
    return R.seen(s, p.id) ? "已发现" : "待探索";
  }
  function tracks(g, c) {
    const a = g.s.range;
    if (C.calm(g, c)) {
      const laps = a.due[c.id] - g.s.laps;
      return laps > 0 ? laps + " 轮后重现" : "再出城重现";
    }
    let count = O.members(c);
    for (let v = a.down[c.id]; v; v >>= 1) count -= v & 1;
    return (a.wins[c.id] ? "再遇" : "未驱散") + " · " + count + " 只";
  }
  function row(g, p, beasts, { icon, bearing }) {
    const known = beasts ? C.marked(g, p) : O.charted(g.s, p);
    const seen = beasts ? !!g.s.range.wins[p.id] : R.seen(g.s, p.id);
    const d = R.gap(g.h, p),
      distance = known ? Math.ceil(d) : Math.max(10, Math.round(d / 10) * 10);
    const where = d < 2 ? "近旁" : bearing(g, p) + "　" + (known ? "" : "约 ") + distance + " 米";
    const name = beasts ? O.denNames[p.zone] : known ? p.name : "寻找" + O.types[p.kind];
    const tag = known ? (beasts ? tracks(g, p) : status(g.s, p)) : beasts ? "尚未勘察" : "查看线索";
    const action = beasts ? "rwcamp" : "rwClue";
    const clock = known && (beasts ? C.calm(g, p) : p.kind === "herb") ? ` data-rn-due="${p.id}"` : "";
    return `<button class="rn-entry${seen ? " rn-known" : ""}" ${beasts && !known ? "disabled" : 'data-act="' + action + ":" + p.id + '"'}>${icon(beasts ? "camp" : p.kind)}<b>${name}</b><span>${where}</span><em${clock}>${tag}</em></button>`;
  }
  function region(g, i, beasts, h) {
    const a = L.progress(g.s, i),
      b = dens[i],
      visited = b.filter((p) => g.s.range.wins[p.id]).length;
    const list = beasts ? b : L.places[i];
    const rank = (p) => (beasts ? +!!g.s.range.wins[p.id] : +R.seen(g.s, p.id));
    const rows = [...list].sort((a, b) => rank(a) - rank(b) || R.gap(g.h, a) - R.gap(g.h, b));
    return `<div class="rn-spread" style="--rn-dye:${L.colors[i]}">
     <section class="rn-side">
      <div class="rn-mural rw-${h.scenes[i]}">
       <span>${numeral[i]}　/　Ⅵ</span><h2>${R.regions[i]}</h2><p>${notes[i]}</p>
      </div>
      <div class="rn-flag">
       <canvas width="250" height="250" aria-label="${L.names[i]}针稿"></canvas>
       <div><div class="rn-caption"><b>${L.names[i]}</b><strong>${a.earned ? "已收录" : "地标 " + a.seen + " / " + a.total}</strong></div>
        <div class="rn-weft" aria-hidden="true">${Array.from({ length: a.total }, (_, n) => `<i class="${n < a.seen ? "on" : ""}"></i>`).join("")}</div>
        <span>${a.earned ? "回港打开织旗坊，在「六境」里挑选这张针稿。" : "探明本地全部地标，织旗坊会收到这张针稿。"}</span>
       </div>
      </div>
     </section>
     <section class="rn-list">
      <div class="rn-switch">
       <button data-act="rwBeasts:0" aria-pressed="${!beasts}">${h.icon("pin")}地标　${a.seen} / ${a.total}</button>
       <button data-act="rwBeasts:1" aria-pressed="${beasts}">${h.icon("camp")}兽群　${visited} / ${b.length}</button>
      </div>
      <div class="rn-lines" style="--rn-lines:${Math.max(6, rows.length)}">${rows.map((p) => row(g, p, beasts, h)).join("")}</div>
      ${beasts ? "<span>走近营地或放隼勘察后，可在图上选定兽群。</span>" : ""}
     </section>
    </div>`;
  }
  function keeper(g, p, { icon, gifts }) {
    const i = p.id,
      s = g.s,
      m = s.storm,
      active = S.marked(s, i),
      stages = m.ranks[i];
    const stones = R.sites.filter((v) => v.kind === "cairn" && v.zone === i);
    const first = stones.find((v) => !R.done(s, v.id));
    const action = active ? "rwlegend:" + i : "rwClue:" + first.id;
    const prompt = active
      ? m.offers[i]
        ? "去领猎获"
        : s.range.stars[i]
          ? "查看试炼地点"
          : "查看守护地"
      : "追寻下一块誓石";
    const records = [0, 1, 2]
      .map((j) => {
        const n = 3 * i + j;
        return `<span>${T.levels[j + 1]}<strong>${m.best[n] ? T.format(m.best[n]) : "—"}</strong></span>`;
      })
      .join("");
    return `<section class="rn-oath" style="--rn-dye:${L.colors[i]}">
      <div class="rn-face ts-face${i}"><h2>${p.name}</h2></div>
      <div class="rn-details">
        <div class="rn-blessing"><b>${O.artNames[i]}　${O.ward(s, i)} / 2</b><span>${gifts[i]}</span></div>
        ${stones.map((q) => `<button class="rn-stone" data-act="rwClue:${q.id}">${icon("cairn")}<b>${O.charted(s, q) ? q.name : R.regions[area(q)] + "的誓石"}</b><span>${R.done(s, q.id) ? "已读" : O.charted(s, q) ? "待读" : "线索"}　›</span></button>`).join("")}
        <p>${s.range.stars[i] ? "已获" : "初胜可得"}骑装「${O.C.coats[i + 1]}」</p>
        <div class="rn-prize"><b>${T.names[i]}</b><span>风暴试炼　${stages} / 3</span></div>
        <div class="rn-times">${records}</div>
        <button class="rn-guide" data-act="${action}">${prompt}　›</button>
      </div>
    </section>`;
  }
  function page(g, u, { btn, title }, h) {
    const i = u.notesRegion,
      oath = i === legends;
    const nav = [...R.regions, "誓约"]
      .map((n, j) => {
        const a = L.progress(g.s, j);
        return `<button data-act="rwRegion:${j}" aria-pressed="${j === i}">${j === legends ? h.icon("legend") : ""}${n}${j === legends ? "" : `<span>${a.earned ? "✓" : a.seen + "/" + a.total}</span>`}</button>`;
      })
      .join("");
    const content = oath
      ? `<div class="rn-guardians">${S.lairs.map((p) => keeper(g, p, h)).join("")}</div>`
      : region(g, i, u.beasts, h);
    title(
      "旅途手记",
      `<div class="rn-open">
      <nav aria-label="手记章节">${nav}</nav>
      ${content}
      <footer><span>← →　翻页　　↑ ↓　选择　　Enter　查看路线</span>${oath ? "" : "<span>V　切换兽群</span>"}${btn("rwLog", "返回地图　J", "mh-default")}</footer>
    </div>`,
      true
    );
    if (!oath) {
      const canvas = /** @type {HTMLCanvasElement} */ (document.querySelector(".rn-flag canvas"));
      FrostFlagstaffArt.stitches(canvas.getContext("2d"), L.patterns[i], 10);
    }
  }
  function key(u, e, act) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return false;
    if (!u.journal && e.code !== "KeyJ") return false;
    const i = u.notesRegion;
    let action = "";
    if (e.code === "KeyJ" || e.code === "Escape") action = "rwLog";
    else if (e.code === "KeyV" && i !== legends) action = "rwBeasts:" + Number(!u.beasts);
    else if (/^Digit[1-7]$/.test(e.code)) action = "rwRegion:" + (Number(e.code[5]) - 1);
    else if (["ArrowLeft", "ArrowRight"].includes(e.code))
      action = "rwRegion:" + ((i + (e.code === "ArrowLeft" ? legends : 1)) % (legends + 1));
    else if (["ArrowDown", "ArrowUp"].includes(e.code)) {
      e.preventDefault();
      const list = Array.from(
        document.querySelectorAll(".rn-open :is(.rn-entry,.rn-stone,.rn-guide):enabled")
      );
      if (!list.length) return true;
      const j = list.indexOf(document.activeElement);
      const next = e.code === "ArrowDown" ? j + 1 : j < 0 ? list.length - 1 : j - 1;
      list[(next + list.length) % list.length].focus();
      return true;
    } else return false;
    e.preventDefault();
    if (!e.repeat) act(action);
    return true;
  }
  function supply(g, u, root) {
    for (const tag of root.querySelectorAll("[data-rn-due]")) {
      const id = Number(tag.dataset.rnDue);
      const label = u.beasts ? tracks(g, R.camps[id]) : status(g.s, R.sites[id]);
      if (tag.textContent !== label) tag.textContent = label;
    }
  }
  return { page, key, supply };
})();
