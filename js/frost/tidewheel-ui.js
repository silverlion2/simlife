"use strict";
// On the guild page the toothed arcs are projections of signed arrivals.
// Switching pages or watching the dial never advances a mill.
const FrostTidewheelUI = (() => {
  const C = FrostCivic, W = C.wheel, N = FrostNeighbors;
  const metal = (i) => "#" + W.plans[i].color.toString(16).padStart(6, "0");
  const grade = ["未建", "Ⅰ", "Ⅱ", "Ⅲ"];
  const label = (w, i) => w?.active === i ? "主轴" : w?.mate === i ? "副轴" : "闲置";
  const amount = (n, have) => `<b class="${n > have ? "ember" : ""}">${n}</b>`;
  const driveName = (w) => W.plans[w.active].short + (w.mate >= 0 ? " ＋ " + W.plans[w.mate].short : "");
  const icons = [
    "M16 29V6 M16 24Q6 23 6 15Q14 16 16 24 M16 18Q26 17 26 9Q18 10 16 18 M16 13Q8 12 8 5Q14 6 16 13 M16 28Q26 27 26 19Q18 20 16 28",
    "M10 5H22L20 11C30 17 26 23 21 27H11C6 23 2 17 12 11Z M10 11H22 M7 17L12 21L16 17L20 21L25 17",
    "M5 27L14 11L27 5L20 19Z M7 25L25 7 M5 13V5 M1 9H9 M26 28V20 M22 24H30",
    "M16 10V28 M9 13H23 M4 17Q4 25 16 28Q28 25 28 17L24 21 M4 17L8 21 M13 7A3 3 0 1 1 19 7A3 3 0 1 1 13 7",
  ];
  const glyph = (i) => `<svg class="tw-cast" viewBox="0 0 38 38" aria-hidden="true">
    <circle cx="19" cy="19" r="17" fill="${metal(i)}" fill-opacity=".19" stroke="${metal(i)}"/>
    <path d="${icons[i]}" transform="translate(3 3)" stroke="#f2d39a" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`;

  // The brass rim and the inward scale have different pitches. One square
  // on the scale is exactly one turn of progress, including a full store.
  const brass = `<defs>
    <linearGradient id="twBrass" x1=".14" y1=".08" x2=".88" y2=".91">
      <stop stop-color="#f1d298"/><stop offset=".22" stop-color="#8d5a36"/><stop offset=".47" stop-color="#e5b979"/>
      <stop offset=".69" stop-color="#936435"/><stop offset=".86" stop-color="#57331f"/><stop offset="1" stop-color="#d4a769"/>
    </linearGradient>
    <radialGradient id="twBowl"><stop stop-color="#262c32"/><stop offset=".71" stop-color="#141d24"/><stop offset="1" stop-color="#060d11"/></radialGradient>
  </defs>`;
  const rim = (n) => Array.from({ length: n }, (_, j) =>
    `<path transform="rotate(${j * 360 / n})" d="M-5-80L-3-88H3L5-80" fill="url(#twBrass)" stroke="#e8bb75" stroke-width=".65"/>`).join("");
  const teeth = rim(30);
  const bolts = Array.from({ length: 10 }, (_, j) =>
    `<g transform="rotate(${j * 36})"><circle cy="-75" r="2.75" fill="#573824"/><circle cy="-75.6" r="1.7" fill="#ffe1a3"/></g>`).join("");
  function dial(w, i, x, y, scale) {
    const lv = w?.levels[i] || 0;
    const count = lv && W.full(w, i) ? W.teeth : (w?.turns[i] ?? 0) % W.teeth;
    const n = W.boxes(w, i), v = metal(i);
    const track = `<circle r="62" fill="none" pathLength="60" stroke-dasharray=".73 .27" stroke-width="10" transform="rotate(-90)"/>`;
    return `<g transform="translate(${x} ${y}) scale(${scale})">
      <circle r="88" cy="4" fill="#05070a9c"/>
      <g transform="rotate(${scale < 1 ? 6 : 0})">${teeth}
      <circle r="80" fill="url(#twBowl)" stroke="url(#twBrass)" stroke-width="3"/>
      <circle r="75" fill="none" stroke="url(#twBrass)" stroke-width="7"/>${bolts}</g>
      <circle r="68" fill="none" stroke="#654526" stroke-width="1.4"/>
      <g stroke="#413932">${track}</g>
      <g stroke="${v}"><circle r="62" fill="none" pathLength="60" stroke-dasharray="${count} 60" stroke-width="9" transform="rotate(-90)"/></g>
      <circle r="62" fill="none" pathLength="60" stroke-dasharray=".23 .77" stroke="#0b1116" stroke-width="10" transform="rotate(-91)"/>
      <circle r="54" fill="none" stroke="url(#twBrass)" stroke-width="1.45"/>
      <text y="-22">${W.plans[i].short}</text><text y="12" class="tw-count">${lv ? count : "—"}</text>
      <text y="34" class="tw-fill">${lv ? n + " / " + W.limit(lv) + " 箱" : "待建"}</text>
    </g>`;
  }
  function engraving(w, id) {
    const gear = w?.active ?? id;
    const other = w?.mate >= 0 ? w.mate : -1;
    return `<svg class="tw-gears" viewBox="0 0 314 182" aria-hidden="true">${brass}
      <g stroke="#ad8a54" stroke-width=".8" fill="none" opacity=".58">
        <path d="M16 91H298 M29 64H285 M29 118H285 M78 22L18 91L78 160 M236 22L296 91L236 160"/>
        <path d="M46 91L20 65L46 39 M46 91L20 117L46 143 M268 91L294 65L268 39 M268 91L294 117L268 143"/>
      </g>
      ${other < 0 ? dial(w, gear, 157, 91, 1) : dial(w, gear, 86, 91, 0.95) + dial(w, other, 236, 91, 0.82)}
    </svg>`;
  }
  function orders(s, id, btn) {
    const w = s.civic.wheel;
    const rows = W.plans.map((p, i) => {
      const l = w?.levels[i] || 0;
      const txt = l ? `${label(w, i)} · ${W.boxes(w, i)}/${W.limit(l)} 箱` : Frost.jobs[i].name;
      const heading = p.name + (l ? " " + grade[l] : "");
      return btn("portWheelPick:" + i, `${glyph(i)}<span>${heading}<small>${txt}${w?.aid === i ? " · 援" : ""}</small></span>`, id === i ? "active" : "");
    });
    return `<div class="tw-orders"><h3>西港水轮坊</h3>${rows.join("")}
      ${w ? btn("visitWheel", "步行去水轮坊　›", "tw-visit") : '<small>装好首轮后可到西港观摩。</small>'}</div>`;
  }
  function coupling(s, id, btn) {
    const w = s.civic.wheel;
    if (!w?.levels[id]) return "";
    const single = w.active === id && w.mate === -1;
    const solo = btn(`portWheelSet:${id},-1`, single ? "已单独开工" : "单独开工", single ? "active" : "", single);
    if (w.levels.filter(Boolean).length < 2) return `<small>再造一轮即可并轴，两条路线都能带动两台机器。</small>`;
    const lead = id === w.active ? w.mate : w.active;
    const split = lead < 0
      ? "<small>选别的轮组并轴</small>"
      : btn(`portWheelSet:${id === w.active || id === w.mate ? w.mate + "," + w.active : w.active + "," + id}`,
        id === w.active || id === w.mate ? "主副对调" : "并入副轴");
    return `<div class="tw-couple">${solo}${split}</div>`;
  }
  function gearbox(s, ctx, id, btn) {
    const w = s.civic.wheel, route = Frost.route(s);
    const drive = W.drive(s, ctx.team);
    const heading = w ? driveName(w) : "首轮落成即开工";
    const rate = !drive ? "小队在" + Frost.jobs[id].name + "取胜可带动轮组。" :
      drive.map(({ i, rate, shop }) => W.plans[i].short + (rate ? " +" + rate : shop.ready ? " 箱满" : " 缺工")).join("　");
    const breakdown = drive?.map(({ i, shop, base, bonus }) =>
      W.plans[i].name + (shop.ready ? "　基础 " + base + " 齿　委托与住户 +" + bonus + " 齿" : "　工坊未开工")).join("&#10;") || "";
    const line = w?.mate >= 0 ? "主轴 7 齿，副轴 5 齿。两路任选一路。" : "单轴 12 齿。完成委托、住户满意可加快。";
    const receives = !w || w.active === route || w.mate === route;
    const status = s.paused ? "小队休整" : receives ? "每胜" : "路线不符";
    const box = w && ctx.prediction.next.civic.wheel;
    const gain = box ? W.total(box) - W.total(w) : 0;
    const tip = gain > 0 && !s.paused ? "60 齿一箱 · 今晚 +" + gain + " 箱" : "每 60 齿封 1 箱";
    return `<div class="tw-desk">
      <div class="tw-heading"><h3>${heading}</h3><small>${tip}</small></div>
      ${engraving(w, id)}
      <div class="tw-shift" title="${breakdown}">${drive ? `<b class="${s.paused || !receives ? "ember" : ""}">${status}</b>　` : ""}${rate}</div>
      <small>${line}</small>${coupling(s, id, btn)}
    </div>`;
  }
  function order(s, ctx, id, { btn, art, resource }) {
    const p = W.plans[id], q = W.quote(s, ctx.team, id);
    if (!q) return '<div class="tw-done">Ⅲ　工艺已臻圆满</div>';
    const { charge, shop, level } = q;
    const shopTitle = Frost.plans[shop.type].name + " " + grade[shop.tier];
    const trust = !q.known ? N.residents[p.foreman].open : "委托 " + s.neighbors.rank[p.foreman] + "/" + level;
    const items = charge.cost.map((n, i) => n ? `<span title="${Frost.resources[i]} · 库存 ${s.stock[i]}">${resource(i)}${amount(n, s.stock[i])}</span>` : "").join("");
    const loot = s.company.loot[id], raw = s.civic.goods[p.raw];
    const build = btn(`portWheelForge:${id},${level}`, (level ? "扩建至 " : "建造 ") + grade[level + 1], "primary", !q.ready);
    return `<div class="tw-work">
      <div class="tw-charge">${items}
       <span title="仓库 · ${raw}">${art(p.raw)}${C.goods[p.raw]}${amount(charge.goods, raw)}</span>
       <span>${FrostCompany.names[id]} <b class="${loot < charge.spoils ? 'ember' : ''}">${loot}</b><em>/${charge.spoils}</em></span>
      </div>
      <div class="tw-require"><span class="${shop.ready ? "river" : "ember"}">${shop.ready ? "已接 " : shop.built ? "需派工 " : "需建 "}${shopTitle}</span>
      ${level || !q.known ? `<span class="${q.trusted ? "river" : "ember"}">${trust}</span>` : ""}
      ${build}</div>
    </div>`;
  }
  function shipment(s, ctx, id, { btn, art }) {
    const c = s.civic, w = c.wheel, p = W.plans[id];
    const level = w?.levels[id] || 0;
    const crates = W.boxes(w, id), amount = W.output(level || 1);
    const room = Math.max(0, ctx.team.capacity - c.goods[p.product]);
    const available = Math.min(crates, Math.floor(room / amount));
    const issued = id === w?.aid;
    const use = level ? btn(`portWheelOpen:${id},1`, room < amount ? "仓容不足" : "开一箱", "", !available) : "";
    const batch = available > 1 ? btn(`portWheelOpen:${id},${available}`, "开 " + available + " 箱") : "";
    const ready = !level ? "" : btn("portWheelAid:" + (issued ? -1 : id), issued ? "撤回" : w.aid >= 0 ? "改派" : "派往战场", issued ? "active" : "");
    const heading = issued ? (crates ? "待命" : "等封箱") : "战场";
    return `<div class="tw-choice">
      <div>${art(p.product)}<span>供城 · ${C.goods[p.product]} +${amount}</span>${use}${batch}</div>
      <div><span><b class="${issued ? "river" : ""}">${heading} · ${p.stat} +${p.strength[(level || 1)-1]}${id ? "" : "%"}</b><small>${p.limit}时送达</small></span>${ready}</div>
      <small>每箱二选一。实战每场最多自动用一箱，随远征送达。</small>
    </div>`;
  }
  function route(s, id, btn) {
    const here = Frost.route(s);
    const target = Frost.jobs[id].name;
    if (s.paused || s.company.itinerary)
      return btn("party", (s.paused ? "休整中" : "有行程") + " · 去远征 ›");
    if (here === id) return btn("party", target + " · 行进中 ›");
    return btn(`portWheelRoute:${id},${here}`, "改道" + target);
  }
  function panel(g, ui, ctx, api) {
    const s = g.s, id = ui.wheel, p = W.plans[id], who = p.foreman, r = N.residents[who];
    const { btn } = api;
    const w = s.civic.wheel, lv = w?.levels[id] || 0;
    const idle = lv && W.drive(s, ctx.team).find((m) => m.i === id && !m.shop.ready);
    const heading = (lv ? p.name + " " + grade[lv] : p.name);
    return `<section class="tw-guild" aria-label="西港水轮坊">
      ${orders(s, id, btn)}
      ${gearbox(s, ctx, id, btn)}
      <div class="tw-ledger">
        <div class="tw-contact">${FrostFolk.avatar(who)}<div><h3>${heading}</h3>${btn("portMeet:" + who, r.name + " · 委托 ›", "tw-foreman")}</div>
          <div>${route(s, id, btn)}<small>${Frost.route(s) !== id && !s.paused && !s.company.itinerary ? "改道会重算本战" : FrostCompany.names[id] + " × " + s.company.loot[id]}</small></div>
        </div>
        ${idle ? `<small class="ember">${Frost.plans[idle.shop.type].name}需建成并有人当班。已封箱的货物仍可用。</small>` : `<p>「${p.line}」</p>`}
        ${order(s, ctx, id, api)}
        ${shipment(s, ctx, id, api)}
      </div>
    </section>`;
  }
  function act(g, ui, cmd, n, val, confirm) {
    if (!g.town || !g.s.civic.open || ui.tab !== 6 || !Number.isInteger(n)) return false;
    const s = g.s, w = s.civic.wheel, id = ui.wheel;
    switch (cmd) {
      case "portWheelPick":
        if (W.plans[n]) ui.wheel = n;
        return false;
      case "portWheelSet":
        if (n !== id && val !== id) return false;
        return confirm(W.couple(g, n, val), "传动已切换 · " + W.plans[n]?.short + (val >= 0 ? "与" + W.plans[val]?.short + "并轴" : "单独开工"));
      case "portWheelAid":
        if (n !== id && !(n === -1 && w?.aid === id)) return false;
        return confirm(W.arm(g, n), n < 0 ? "已撤回战场支援" : W.plans[id].name + " · 下次实战按需送一箱");
      case "portWheelForge":
        if (n !== id) return false;
        return confirm(C.commissionWheel(g, n, val), W.plans[id].name + " · " + (val ? "扩建完工" : "装配完成"), "请核对材料、工坊派工与街坊委托");
      case "portWheelOpen":
        if (n !== id || !w) return false;
        return confirm(C.openWheel(g, id, val), C.goods[W.plans[id].product] + "入库 × " + W.output(w.levels[id]) * val, "余箱或仓容不足");
      case "portWheelRoute":
        if (n !== id || val !== Frost.route(s) || s.paused || s.company.itinerary) return false;
        return confirm(g.setRoute(id), "小队已改道 · " + Frost.jobs[id].name);
    }
    return false;
  }
  return { panel, act };
})();
