"use strict";
// The portrait atlas and the characters walking the lanes share an index.
const FrostFolk = (() => {
  const N = FrostNeighbors;
  const names = ["初识", "相知", "信赖", "至交"];
  const avatar = (i, large = false) =>
    `<i class="neighbor-art${large ? " framed" : ""}" aria-hidden="true" style="--col:${(i % 3) * 50}%;--row:${Math.floor(i / 3) * 100}%"></i>`;
  const jobs = (s) => N.residents.reduce((n, r, i) => n + Number(N.ready(s, i)), 0);
  function duty(s, ids) {
    const i = s.neighbors.post;
    return ids.includes(i) ? N.residents[i].name + " · " + N.effect(i, s.neighbors.rank[i]) : "";
  }
  function hint(s, i) {
    const b = s.neighbors;
    if (!N.known(s, i)) return N.residents[i].open;
    if (b.rank[i] === 3) return "故事已完成";
    if (!b.active[i]) return "可接取";
    if (N.ready(s, i)) return "可交付";
    return N.amount(s, i) + " / " + N.mission(s, i)[4];
  }
  function panel(g, u, ctx, { btn }) {
    const s = g.s,
      b = s.neighbors,
      i = u.neighbor;
    const people = N.residents
      .map((r, id) => {
        const flag = b.post === id ? "值守" : r.job;
        const cls = [
          id === i ? "active" : "",
          !N.known(s, id) ? "remote" : "",
          N.ready(s, id) ? "fulfilled" : "",
        ].join(" ");
        return btn(
          "portMeet:" + id,
          `${avatar(id)}<span><b>${r.name}</b>　${flag}<small>${hint(s, id)}</small></span>`,
          cls,
        );
      })
      .join("");
    const r = N.residents[i],
      rank = b.rank[i],
      active = b.active[i],
      job = N.mission(s, i),
      has = N.known(s, i);
    const pay = job ? `金币 +${N.gold[rank]}${N.seals[rank] ? "　港印 +" + N.seals[rank] : ""}` : "";
    const chapter = r.story
      .map(
        ([title], j) =>
          `<span class="${j < rank ? "done" : j === rank ? "now" : ""}">${j < rank ? "✓ " : ""}${title}</span>`,
      )
      .join("");
    const standing = b.post === i;
    const title = job ? job[0] : "街坊旧友";
    const goal = N.ready(s, i);
    const action =
      has && job
        ? active
          ? btn("portHand:" + i + "," + rank, goal ? "交付委托" : "进行中", "primary", !goal)
          : btn("portAsk:" + i + "," + rank, "接下委托", "primary")
        : "";
    const n = job && N.amount(s, i, job);
    const supplied = job && N.supply(s, job);
    const before = active || supplied ? n : 0;
    return `<div class="ward-book">
      <div class="ward-list" aria-label="街坊名册">${people}</div>
      <div class="ward-person">${has?btn("visitNeighbor:"+i,avatar(i,true)+`<span>${rank&&!b.lamps[i]?"题灯 · ":""}去交谈　›</span>`,"meet-neighbor"):avatar(i, true)}
       <h3>${r.name}　·　${r.job}</h3>
       <div class="friendship">${[0, 1, 2].map((k) => `<i class="${k < rank ? "filled" : ""}"></i>`).join("")}${names[rank]}</div>
       <small>${b.post < 0 ? "暂无街坊值守" : "正在值守　" + N.residents[b.post].name}</small>
      </div>
      <section class="ward-task">
        <div class="ward-chapters">${chapter}</div>
        <div class="ward-heading"><h3>${title}</h3>${btn("eveOpen:"+Math.floor(i/2),"霜港守夜　›","eve-folk")}${has?btn("visitNeighbor:"+i,"找"+r.name+(rank&&!b.lamps[i]?"题灯":"交谈")+"　›","ward-hail"):""}</div>
        <blockquote>「${job ? job[1] : r.end}」</blockquote>
        ${
          !has
            ? `<p class="ward-target">${r.open}后，这位街坊就会抵达港城。</p>`
            : job
              ? `<p class="ward-target">${job[2]}　<b>${before} / ${job[4]}</b></p>
            <div class="ward-track"><i style="width:${Math.min(100, (before * 100) / job[4])}%"></i></div>
            <div class="ward-reward"><div><b>${pay}</b><small>${supplied ? "交付时扣除所需数量。" : active ? "不设时限，回城后交付。" : "接取后开始计数，演武场不计。"}</small></div>${action}</div>`
              : `<p class="ward-target">三段委托均已完成。值守效果达到最高等级。</p>`
        }
        <footer>
          <div><b>${r.post}　·　${N.effect(i, rank || 1)}</b>
            <small>${standing ? "正在值守，随信任同步提升。" : rank ? "同时只能有一人值守。" : "完成第一段委托后可任命。"}</small>
          </div>
          ${btn("portCaptain:" + (standing ? -1 : i), standing ? "交班" : b.post < 0 ? "任命值守" : "换人值守", standing ? "active" : "", !rank)}
        </footer>
      </section>
    </div>`;
  }
  function act(g, u, cmd, n, val, confirm) {
    const s = g.s;
    if (cmd === "portMeet" && Number.isInteger(n) && N.residents[n]) {
      u.neighbor = n;
      u.tab = 4;
      return false;
    }
    if (!s.civic.open || u.tab !== 4) return false;
    if (cmd === "portCaptain" && (n === u.neighbor || (n === -1 && s.neighbors.post === u.neighbor)))
      return confirm(N.appoint(g, n), n === -1 ? "街坊已交班" : "值守 · " + N.residents[n]?.name);
    if (n !== u.neighbor || !N.residents[n]) return false;
    if (cmd === "portAsk") return confirm(N.accept(g, n, val), "已接取 · " + N.mission(s, n)?.[0]);
    if (cmd === "portHand")
      return confirm(
        N.claim(g, n, val),
        N.residents[n].name + " · 信任提升",
        "货物不足、报酬已满或委托已更新",
      );
    return false;
  }
  return { avatar, hint, panel, act, jobs, duty };
})();
