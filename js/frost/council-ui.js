"use strict";
// Each sheet is sketched from a private copy of the actual lots and roads.
// Empty plots, gate, roof colors, turn and floor count are part of the key.
const FrostCouncilUI = (() => {
  const Council = FrostCouncil, C = FrostCivic;
  const kinds = {
    move: [0, "邻街换位", "房子跟着人搬，老路原地留下。"],
    oven: [1, "麦田与烤炉", "麦子进炉，入冬也有热面包。"],
    square: [-1, "引水入市", "让清水与货车多走一条街。"],
    road: [0, "沿街铺石", "马车走上石路，脚程就短了。"],
    tenant: [1, "迎新邻", "给新街坊一扇朝着烟火的窗。"],
    trade: [-1, "连通商路", "把做买卖的两家挪到一处。"],
  };
  const slate = ["#d47855", "#679aca", "#57af99", "#9d79ae"];
  const names = ["议", "铁", "宅", "林", "矿", "药", "哨", "钟", "麦", "炉", "市", "水", "织", "陶", "栈"];
  const find = (s, id) => s.buildings.find((b) => b.site === id);
  const button = (act, text, selected = false, title = "") =>
    `<button data-act="${act}" aria-pressed="${selected}" title="${title || text}">${text}</button>`;
  const point = (i) => {
    const p = C.street[i];
    const a = Math.sign(p.x) * (Math.abs(p.x) > 10 ? 1.56 : 0.56);
    const b = Math.round((p.z - 1.7) / 7.5);
    return [156 + a * 35 + b * 34, 86 + b * 16 - a * 16];
  };
  const lots = C.street.map((p, i) => i).sort((a, b) => point(a)[1] - point(b)[1]);
  function house(b) {
    const t = b.type;
    const h = 9 + Math.min(3, b.level) * 2 + ([0, 7, 11].includes(t) ? 6 : 0);
    const roof = slate[b.skin];
    const garnish = b.joinery?.[0];
    const base = b.style === 1 ? "#b9b8a7" : b.style === 2 ? "#c89764" : "#ae8465";
    const bend = b.turn % 2 ? -1 : 1;
    const flag = (b.style === 2 || t === 0 || t === 6)
      ? '<path d="M0-4V-17M0-16L9-14L0-11" stroke="#e4b874" fill="#c25a45"/>' : "";
    const crown = t === 11 || t === 7 || garnish === 2
      ? `<path d="M-12-4L0-17L12-4L0 0Z" fill="${roof}" stroke="#e6cd91"/>`
      : `<path d="M-17-1L-7-11L9-6L0 3Z" fill="${roof}" stroke="#dec6a0"/>
          <path d="M0 3L9-6L17-1L1 6Z" fill="#e7ca96" stroke="#433326"/>`;
    const wheel = t === 8 ?
      `<circle cx="9" cy="0" r="2.9" fill="#e5bc68"/><path d="M1 7L17-8M1-8L17 7" stroke="#ffdf9b" stroke-width="2.7"/>` :
      garnish === 3 ? '<circle cx="9" cy="0" r="3.6" fill="#583c2a" stroke="#f4c567" stroke-width="1.8"/>' : "";
    const stack = t === 1 || t === 9 || t === 13 ?
      '<path d="M-9-7v-9h4v9" fill="#a96541" stroke="#443328"/><path d="M-10-16h6" stroke="#c59876" stroke-width="2"/>' : "";
    const stall = t === 10 ?
      '<path d="M1-6l14-5 4 5-16 6Z" fill="#9e423a" stroke="#eece93"/><path d="M4-6l3 4m2-6 3 4m2-6 3 4" stroke="#eee1bd" stroke-width="2"/>' : "";
    const cross = b.style === 0 ?
      '<path d="M-13-8L-3 1M-4-5L-13-1M2 1l10-9" stroke="#60432f" fill="none"/>' : "";
    const upper = h > 12 ?
      '<path d="M-12-10v-4l3 1v5m3 0v-4l3 1v4m6 0v-4l4-1v4" fill="#ffd784" stroke="#60432f" stroke-width=".65"/>' : "";
    return `<g transform="scale(${bend} 1)">
       <path d="M-15-1L0-7L20 0L5 7Z" fill="#16151584"/>
       <path d="M-14-1V-${h + 1}L0-${h - 4}V5Z" fill="${base}"/>
       <path d="M14-1V-${h + 1}L0-${h - 4}V5Z" fill="#735038"/>
       <path d="M-14-2L0 4L14-2M-14-${h}V-1M14-${h}V-1M0-${h - 4}V4" fill="none" stroke="#4e3424" stroke-width="1.2"/>
       ${cross}${upper}
       <path d="M${b.turn < 2 ? '-11-2v-5h4v5' : '6 0v-6h4v4'}" stroke="#4c392c" fill="#ffcf75"/>
       <g transform="translate(0 -${h})">${flag}${crown}${stack}${wheel}</g>${stall}
    </g>`;
  }
  function sketch(g, c, page) {
    const state = c.result.copy;
    const touched = new Set(), drawn = new Set();
    for (const [action, i, j] of c.steps) {
      touched.add(i);
      if (action === "swap") touched.add(j);
      if (action === "build") drawn.add(i);
    }
    let street = "", models = "";
    for (const i of lots) {
      const [x, y] = point(i), b = find(state, i);
      const changed = touched.has(i), locked = C.street[i].need > g.hall;
      const key = i === C.plots.length;
      const title = key ? "秘境门" : C.key(i) + " · " + (b ? Frost.plans[b.type].name : locked ? "待扩建" : "空地");
      const base = changed ? "#8c633a" : state.civic.paving[i] ? "#546c73" : "#2b434c";
      street += `<path d="M${x} ${y - 14}l30 14-30 14-30-14Z" fill="${base}" opacity="${locked ? 0.35 : 1}"
          stroke="${changed ? "#ffce7e" : "#597071"}" stroke-width="${changed ? 1.7 : 0.8}"/>`;
      let mark = "";
      if (b) {
        mark = house(drawn.has(i) ? { ...b, ...Council.drawing(g.s, page.look), turn: page.turn } : b);
        mark += `<text y="12" font-size="10" fill="${changed ? "#ffdf9b" : "#d4d5c9"}">${names[b.type]}</text>`;
      } else if (key) {
        mark = '<path d="M-9 4v-15L0-18L9-11V4" stroke="#b78452" stroke-width="2" fill="#413a39"/><ellipse cy="-5" rx="5" ry="8" stroke="#f8be74" fill="#b05d34" stroke-width="1.6"/><path d="M1-12Q-5-7 1-2T1 2" fill="none" stroke="#ffc994"/>';
      } else if (!locked) mark = '<path d="M-4 0H4M0-3V3" stroke="#9badad"/>';
      models += `<g transform="translate(${x} ${y})"><title>${title}</title>${mark}</g>`;
    }
    const h = c.forecast.history[0].homes.find((h) => h.site === c.home);
    const paths = [h?.water, h?.market].map((path, id) => !path?.active ? "" :
      `<polyline fill="none" stroke="${id ? "#ffbc61" : "#78d9f2"}" stroke-width="2.1"
       points="${path.nodes.map((i) => point(i).join(",")).join(" ")}" transform="translate(0 ${id ? 3 : -3})"/>`).join("");
    return `<svg class="council-chart" viewBox="${g.hall === 1 ? "61 26 190 105" : g.hall === 2 ? "42 13 228 132" : "0 -7 312 170"}" aria-label="黄边标记改动地块" text-anchor="middle">
      <path d="M25 87L145 28L287 85L166 147Z" stroke="#b0a17d" stroke-width=".9" stroke-dasharray="3 4" opacity=".55" fill="none"/>
      ${street}${paths}${models}
    </svg>`;
  }
  const fee = (numbers, resource) =>
    numbers.map((n, i) => n ? `<span title="${Frost.resources[i]} × ${n}">${resource(i)}${n}</span>` : "").join("") || "免费";
  function step(s, op) {
    const [action, i, j] = op;
    const name = (x) => Frost.plans[find(s, x).type].name;
    if (action === "swap") return name(i) + (find(s, j) ? "与" + name(j) + "换位" : "迁入" + C.key(j));
    if (action === "staff") return C.key(i) + " · " + name(i) + "复工";
    if (action === "pave") return C.key(i) + "铺石板路";
    return C.key(i) + " · 新建" + Frost.plans[j].name;
  }
  function card(g, page, item, index, api) {
    const { forecast: end, steps, result } = item;
    const old = page.paper.base;
    const [who, name, line] = kinds[item.kind];
    const portrait = who >= 0 ? FrostFolk.avatar(who) : '<i class="council-seal">港</i>';
    const label = who >= 0 ? FrostNeighbors.residents[who].name : "议事厅";
    const value = (was, now, sign = 1) => `<span>${was} → <b class="${was === now ? "" : (now - was) * sign > 0 ? "up" : "down"}">${now}</b></span>`;
    const trade = end.trade.income;
    const status = trade.map((n, i) => {
      const delta = n - old.next.trade.income[i];
      return delta ? `<span class="${delta < 0 ? "down" : "up"}">${api.resource(i)}${delta > 0 ? "+" : ""}${delta}</span>` : "";
    }).join("");
    return `<section class="council-sheet">
      <header>${portrait}<div><h3>${name}</h3><p>${label} · ${line}</p></div></header>
      ${sketch(g, item, page)}
      <ol>${steps.map((op) => `<li>${step(old.q.copy, op)}</li>`).join("")}</ol>
      <div class="council-counts">
        <div>缺水断粮 · 户次 ${value(old.next.summary.short, end.summary.short, -1)}</div>
        <div>金库净增 ${value(old.next.profit, end.profit)}</div>
        <div>每胜商路 <span>${status || "不变"}</span></div>
      </div>
      <footer><b class="${result.afford ? "" : "down"}">${result.afford ? "" : "缺 "}${fee(result.afford ? result.cost : result.short, api.resource)}</b>
      ${api.btn("wardTake:" + index, "画进草案", "council-take")}</footer>
    </section>`;
  }
  function panel(g, page, api) {
    const { paper } = page, { choices, base } = paper;
    const context = C.key(paper.address) + " · " + Frost.plans[find(base.q.copy, paper.address).type].name;
    const trial = base.trial === -1 ? "随小队行程" : "试走" + Frost.jobs[base.trial].name;
    const sheets = choices.length ? choices.map((v, i) => card(g, page, v, i, api)).join("") :
      `<div class="council-clear"><h3>这一带暂时没有新提议</h3><p>试着选另一处民居，或回到草案调整地块、人手和道路。</p></div>`;
    let desk = "";
    if (choices.some((v) => v.steps.some(([a]) => a === "build"))) {
      const options = Council.titles.map((name, i) =>
        i && !Council.drawing(g.s, i) ? "" : button("wardInk:" + i, name, page.look === i)).join("");
      desk = `<div class="council-ink"><b>新屋图纸</b>${options}
        ${button("wardRotate", "转向 " + page.turn * 90 + "°", false, "本轮提案里的新屋右转九十度")}</div>`;
    }
    return `<article class="ward-desk council-pages">
     <div class="council-rule"><b>${context}</b><span>${trial} · 今后 ${Council.year} 日</span><span>黄边为改动 · 水路蓝，送餐金</span></div>
     <div class="council-list">${sheets}</div>
     ${desk}
     <div class="ward-foot"><span role="status">画进草案后可逐步撤销，复核并确认才施工。金额含已有草案。</span>${api.btn("wardResume", "‹ 回到草案")}</div>
    </article>`;
  }
  return { panel };
})();
