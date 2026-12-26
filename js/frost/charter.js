"use strict";
// The painted chart shows trading partners. All live routes and weather
// come from the signed manifests in the player's one and only harbor.
const FrostCharter = (() => {
  const V = FrostConvoy,
    C = FrostCivic;
  const state = () => ({ port: 0, mode: 0, load: 1, tab: 0, pending: null, rank: 1 });
  const num = (n) => n.toLocaleString("zh-CN");
  const tabs = ["航约", "续航", "账簿", "航海志"];
  const windIcons = [
    "M1 11H18A4 4 0 1 0 14 6M4 16H24A3 3 0 1 0 21 13M7 21H17A3.2 3.2 0 1 1 14 24",
    "M2 11Q6 16 11 11Q15 16 20 11Q25 16 30 11M2 17Q6 22 11 17Q15 22 20 17Q25 22 30 17M2 23Q6 28 11 23Q15 28 20 23Q25 28 30 23",
    "M10 20A6 6 0 0 1 10 8A8 8 0 0 1 25 12A4 4 0 0 1 25 20H22M18 12L12 21H17L13 30L23 18H18L20 12",
    "M5 12Q15 12 16 7Q17 12 27 12V19Q24 27 16 30Q8 27 5 19ZM10 18L15 23L23 15",
    "M15 2V23M13 6L4 20H13ZM18 6V20H28ZM3 24H29L23 29H9Z",
    "M8 8L4 3L12 4Q16 6 20 4L28 3L25 8L20 10L25 18L28 17L27 27L19 25L20 21L12 12L5 15L4 25L2 15Q2 8 8 8",
  ];
  const glyph = (i) =>
    `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${windIcons[i]}"/></svg>`;
  const pins = [
    [158, 186],
    [831, 179],
    [172, 489],
    [844, 488],
  ];
  // The paths go around the central island. A ship icon moves along the
  // matching curve using its own progress, including the fraction of a day.
  const curves = [
    [
      [422, 375],
      [289, 393],
      [208, 345],
      [185, 206],
    ],
    [
      [584, 380],
      [744, 384],
      [748, 288],
      [806, 200],
    ],
    [
      [431, 394],
      [353, 462],
      [298, 481],
      [193, 488],
    ],
    [
      [559, 394],
      [683, 467],
      [698, 423],
      [819, 492],
    ],
  ];
  const undertow = [
    [482, 582],
    [493, 649],
    [436, 503],
    [511, 412],
  ];
  const point = (c, t) => {
    const b = 1 - t;
    return [0, 1].map(
      (i) => b ** 3 * c[0][i] + 3 * t * b * b * c[1][i] + 3 * t * t * b * c[2][i] + t ** 3 * c[3][i],
    );
  };
  const d = (c) => "M" + c[0] + " C" + c.slice(1).join(" ");
  const relative = (p) => `left:${p[0] * 0.1}%;top:${p[1] * 0.15}%`;
  function open(g, u, id = -1) {
    const f = g.s.civic.convoy;
    const lost = f?.legs.findIndex((l) => l && V.phase(l) === 1) ?? -1;
    const waiting = f?.legs.findIndex((l) => l && V.phase(l) === 3) ?? -1;
    const port = V.routes[id] ? id : lost >= 0 ? lost : waiting >= 0 ? waiting : u.port;
    Object.assign(u, state(), { port });
    const o = f?.orders[port];
    if (o) Object.assign(u, { mode: o.mode, load: o.load });
  }
  const trouble = (f) => f?.legs.filter((l) => l && V.phase(l) === 1).length || 0;
  const manifest = (items) =>
    items
      .map((n, i) => (n ? C.goods[i] + " × " + n : ""))
      .filter(Boolean)
      .join("、");
  function chart(c, f, u, btn) {
    let paths = "",
      boats = "",
      nodes = "";
    for (const [i, r] of V.routes.entries()) {
      const l = f.legs[i],
        st = l ? V.phase(l) : -1,
        alarm = st === 1;
      const t = V.terms(
          l ?? {
            port: i,
            day: c.day,
            load: 1,
            mode: 0,
            tier: V.standing(f.paid[i]),
            pressure: f.pressure[i],
          },
        ),
        wind = t.wind;
      const title = `${r.nameplate} · ${l ? "已签航约" : "单舱货单"}&#10;装船　${manifest(t.cost)}&#10;回货　${manifest(t.cargo)}`;
      const sail = l?.mode === 2;
      const route = sail ? undertow : curves[i];
      const current = u.port === i;
      const text = l ? V.states[st] : f.orders[i] ? "待发" : V.winds[wind];
      const tone = alarm ? "#ff8d5c" : r.hue;
      const content = `<em>${i + 1}</em><strong>${r.name}</strong><small>${alarm ? "✦" : glyph(l ? 4 : wind)}${text}</small>`;
      nodes += `<div class="co-port ${current ? "pick" : ""} ${alarm ? "alert" : ""}" title="${title}" style="${relative(pins[i])};--ink:${tone}">${btn("coPort:" + i, content)}</div>`;
      if (l || current) {
        const path = sail ? route : curves[i];
        const direction = st === 2 || st === 3;
        const stroke = alarm ? "#ff8962" : current ? "#ffd996" : tone;
        paths += `<g opacity="${current || l ? 1 : 0.5}" class="${direction ? "inward" : ""}"><path d="${d(path)}" stroke="#091319" stroke-width="6.4"/><path d="${d(path)}" class="co-dash ${l ? "sailing" : ""}" stroke="${stroke}" stroke-width="3.2" stroke-dasharray="${l ? "10 5" : "4 9"}"/></g>`;
        if (l && !alarm) {
          const stage = l.elapsed + c.tick / C.pace;
          const t1 = direction ? (stage - t.out) / t.back : stage / t.out;
          const fraction = Math.min(0.98, Math.max(0.032, t1));
          const p = point(path, sail ? fraction : direction ? 1 - fraction : fraction);
          boats += `<div class="co-keel" style="${relative(p)};--ink:${tone}" title="${r.nameplate} · ${V.states[st]}">${glyph(4)}</div>`;
        }
      }
    }
    const n = trouble(f),
      i = f.legs.findIndex((l) => l && V.phase(l) === 1);
    return `<div class="co-ocean">
       <div class="co-canvas">
       <svg class="co-routes" aria-hidden="true" fill="none" stroke-linecap="round" viewBox="0 0 1000 666.67" preserveAspectRatio="none">${paths}</svg>
       ${boats}<div class="co-anchor"><em>✦</em> 霜港 <em>✦</em></div>
       ${nodes}
       <div class="co-chasm ${n ? "danger" : ""}">${n ? btn("coPort:" + i, "✦　断潮求援　" + n) : "<span>断潮海眼</span>"}</div>
       </div>
      </div>`;
  }
  function crates(items, c, spare = 0) {
    return `<div class="co-items">${items.map((n, i) => (!n ? "" : `<div title="${C.goods[i]} × ${n}　${c ? "仓库库存 " + c.goods[i] : "返航带回"}">${FrostGuild.art(i)}<span>${C.goods[i]} <b>${n}</b>${c ? `<small class="${c.goods[i] < n + spare ? "warning" : ""}">库存 ${c.goods[i]}</small>` : ""}</span></div>`)).join("")}</div>`;
  }
  function choices(labels, prefix, set, btn, disabled = () => false) {
    return `<div class="co-choices">${labels.map((label, i) => btn(prefix + ":" + i, label, i === set ? "active" : "", disabled(i))).join("")}</div>`;
  }
  const bands = ["一舱", "二舱", "三舱"];
  const price = (t) => `<span class="co-price">${num(t.pay)} 金币　·　${t.seals} 港印</span>`;
  const why = {
    closed: "开市并将议事厅升至二级",
    busy: "此航线正在执行合约",
    full: "航海档案已满",
    berths: "船位已满，等候货船返港",
    capacity: "运力不足，减少货舱",
    manual: "深海仅接受单次出航",
    stock: "库存不足，先去市集补货",
  };
  const departure = (g, pier, c, u, f, btn) => {
    const i = u.port,
      q = V.proposal(c, pier, i, u.mode, u.load),
      { t } = q;
    const comment = [
      "多走一天避开海眼，保证货船平安。",
      `${t.out} 天内在${V.tracks[i]}胜 ${t.guard} 场可避险。`,
      "装船即遇险，亲自出海夺回货物。",
    ][u.mode];
    const diff = t.rate - 100;
    const action = !c.open
      ? btn("civic", "签署开市令　›", "primary")
      : !pier.working
        ? btn("council", "升级议事厅　›", "primary")
        : btn("coReview", q.ready ? "核对航约　›" : why[q.code], "primary", !q.ready);
    return `<div class="co-outbound">
      <div class="co-kit">${choices(V.modes, "coMode", u.mode, btn)}${choices(bands, "coLoad", u.load - 1, btn, (j) => j >= pier.load)}</div>
      <small class="${u.mode === 2 ? "warning" : ""}">${comment}</small>
      <div class="co-line"><b>装船</b><small>${C.seasons[t.season]} · ${V.winds[t.wind]}　${t.days} 天</small></div>
      ${crates(t.cost, c)}
      <div class="co-line"><b>回货</b><small>${diff > 0 ? "溢价 +" + diff + "%" : diff === 0 ? "平价" : "折价 " + diff + "%"}</small></div>
      ${crates(t.cargo)}
      </div>
      <div class="co-foot"><div class="co-line"><span>预计入库</span>${price(t)}</div>
      ${action}
      ${f.orders[i] ? `<small>已安排${V.modes[f.orders[i].mode]}续航 · 每次 ${f.orders[i].load} 舱</small>` : ""}
      </div>`;
  };
  const order = (g, c, f, pier, u, btn) => {
    const i = u.port,
      o = f.orders[i],
      active = o && o.mode === u.mode && o.load === u.load;
    const q = V.proposal(c, pier, i, u.mode, u.load, true);
    return `<div class="co-outbound">
      <div class="co-kit">${choices(V.modes.slice(0, 2), "coMode", u.mode, btn)}${choices(bands, "coLoad", u.load - 1, btn, (j) => j >= pier.load)}</div>
      <div class="co-line"><b>每日检查</b><small>${o ? "现行 · " + V.modes[o.mode] + " " + o.load + " 舱" : "尚未签订长约"}</small></div>
      ${crates(q.t.cost, c, q.spare)}
      <div class="co-line"><b>给居民留货</b><small>全航线通用</small></div>
      ${choices(
        V.reserves.map((n) => n + " 件"),
        "coKeep",
        f.keep,
        btn,
        () => !pier.working,
      )}
      <small>用到的每种货物至少留 ${q.spare} 件。先满足居民，再按当天报价出航。回货超仓时每件卖 2 金币。</small>
      </div>
      <div class="co-foot">
       <small>${q.ready ? "下次结算可发船" : q.code === "busy" ? "本船已出海，长约待返港后生效" : why[q.code]}</small>
       <div class="co-actions">${o ? btn("coStop", "停止续航") : ""}${btn("coAuto", active ? "续航中" : o ? "变更长约" : "签长约", "primary", !!active || !pier.working || !q || u.load > pier.load)}</div>
      </div>`;
  };
  const gauge = (n, top) =>
    `<div class="co-gauge"><div style="width:${Math.min((n / top) * 100, 100)}%"></div></div>`;
  function atSea(g, u, l, btn) {
    const c = g.s.civic,
      t = V.terms(l),
      i = l.port,
      st = V.phase(l, t);
    const row = V.routes[i];
    if (st === 1) {
      const r = V.receipt(c, l, C.room(g.s), true);
      const rank = u.rank,
        maximum = FrostWreck.peak(g.s, i);
      const full = g.s.bag.length >= FrostKits.carry && g.s.kits.chest.length >= FrostKits.capacity;
      const tip =
        rank < 3
          ? "三箱可增镶孔"
          : rank < 7
            ? "三箱保底三孔传奇"
            : rank < 8
              ? "漩涡 · 三箱保底三孔传奇"
              : "破甲回响 · 三箱保底三孔传奇";
      const items = FrostWreck.slots[i].map((j) => Frost.slots[j]).join("、");
      return `<div class="co-outbound co-distress">
       <div class="co-loss ${i === 1 ? "copper" : ""}"><div>${row.nameplate} 求援</div></div>
       <div class="co-line"><b>断潮海眼</b>${price(t)}</div>
       <small>${l.mode === 2 ? "船队困在海眼" : "护航 " + l.guard + " / " + t.guard + "，货船失散"}，战败可重试。每箱追加 17 金币，三箱再得一枚港印。</small>
       <div class="co-line co-grade"><b>救援难度</b><div>
         ${btn("coRank:-1", "−", "", rank <= 1)}<span>${rank} / ${maximum} 阶</span>${btn("coRank:1", "＋", "", rank >= maximum)}</div>
       </div>
       <small>首领掉落 <strong>${items}</strong> 之一<br>${full ? '<span class="warning">背包和装备箱已满，奖励可能被分解</span>' : tip + "　·　魂核 " + rank + "～" + (rank + 3)}</small></div>
       <div class="co-foot">
       ${btn("coRescue", "登船救援　·　第 " + rank + " 阶", "primary")}
       ${btn("coLoss", "仅收赔款　" + r.gold + " 金币")}
       </div>`;
    }
    const status = st === 3 ? "货仓不足" : st === 2 && l.saved >= 0 ? "获救 · 返航" : V.states[st];
    const r = V.receipt(c, l, C.room(g.s));
    const escort = l.mode === 1 && !st;
    const stage = st === 0 ? t.out : t.days;
    const matching = Frost.route(g.s) === i;
    return `<div class="co-outbound">
      <div class="co-line"><b>${status}</b><em>${V.modes[l.mode]}　${l.load} 舱　${V.winds[t.wind]}</em></div>
      ${gauge(l.elapsed + (st === 3 ? 0 : c.tick / C.pace), t.days)}
      <small>${st === 3 ? "等待仓库有空位后自动卸货。" : "至" + (st === 0 ? row.name : "霜港") + "还有 " + (stage - l.elapsed) + " 天　·　总航期 " + t.days + " 天"}</small>
      ${escort ? `<div class="co-line"><b>${V.tracks[i]}</b><em>护航 ${l.guard} / ${t.guard}</em></div>${gauge(l.guard, t.guard)}<small>${l.guard === t.guard ? "护航完成。可以安排下一条路线。" : matching ? "小队正沿本线前进。" : "需要同线护航。更换路线会重置本场进度。"}</small>` : `<div class="co-line"><b>舱单</b><small>${l.repeat ? "长约" : "单次"}　·　第 ${l.id} 航</small></div>${crates(t.cost, null)}`}
      <div class="co-line"><b>回货</b><small>${l.saved >= 0 ? "救回 " + l.saved + " 箱" : st === 3 ? "超出容量 " + r.sold + " 件" : row.nameplate}</small></div>
      ${crates(t.cargo, null)}</div>
      <div class="co-foot">
       <div class="co-line"><span>${st === 3 ? "全收时船款" : "预计入库"}</span>${price({ ...t, pay: t.pay + Math.max(0, l.saved) * 17, seals: t.seals + Number(l.saved === 3) })}</div>
       ${st === 3 ? btn("coSell", "卖出溢货并结款　" + r.gold + " 金币", "primary") : escort && l.guard < t.guard && (!matching || g.s.paused) ? btn("coEscort", FrostRoadbook.redirect(g.s, i, "派小队去" + V.tracks[i]), "primary") : btn("party", "查看横版远征　›")}
      </div>`;
  }
  function accounts(c, f, btn) {
    return `<div class="co-outbound">
      <div class="co-line"><b>累计结款</b><em>${num(f.gold)} 金币　${num(f.seals)} 港印</em></div>
      <div class="co-log">${
        f.history.length
          ? f.history
              .map(
                (h) => `<div>
      <strong>${V.routes[h.port].name}<small>第 ${h.day + 1} 日 · ${h.load} 舱</small></strong>
      <span>${h.saved === -2 ? "仅赔款" : h.saved >= 0 ? "救回 " + h.saved + " 箱" : V.modes[h.mode]}
      <small>${h.sold ? "另售 " + h.sold + " 件" : "第 " + h.id + " 航"}</small></span>
      <b>+${num(h.gold)} 金币<small>港印 +${h.seals}</small></b></div>`,
              )
              .join("")
          : "<p>暂无结款。船只卸完货物后，最近六次入账会显示在这里。</p>"
      }</div></div>
      <div class="co-foot"><small>船款已进城政金库，提取后可用于强化与交易。</small>${btn("coDraw", "提取 " + num(c.bank) + " 金币", "primary", !c.bank)}</div>`;
  }
  function guide(pier, c, btn) {
    return `<div class="co-outbound co-notes">
      <div class="co-line"><b>船位 · ${pier.slots} / 4</b><em>最大载量 ${pier.load} 舱</em></div>
      ${[
        [pier.working, "开市并将议事厅升至二级"],
        [pier.port, "老城港口商栈开工"],
        [pier.hall, "南堤远洋商馆开工"],
        [pier.ships > 0, "南堤船坞交付首船"],
      ]
        .map(([open, text]) => `<small class="${open ? "ready" : ""}">${open ? "✓" : "◇"}　${text}</small>`)
        .join("")}
      <p>每项增加一个船位。任一商栈或商馆开工可用二舱。船坞交付三船后再加一舱。已交 ${pier.ships} 艘。</p>
      <div class="co-line"><b>如何获利</b><small>每五场远征推进一天</small></div>
      <p>春、夏、秋、冬依次轮到榆木湾、铜烟岛、琥珀洲、白锚峡旺季。每五天换季，交货太勤会压低当地价格。累计交货 2、5、10 次提高声望和报价。</p>
      <p>救援首领奖励随商路而变。每胜一个主线首领，开放下一阶。通关日蚀钟庭后，本航线每成功救回并卸货一次可再提升一阶，最高九阶。三阶起，带回三箱可得三孔传奇。</p>
      <p>沿岸最稳。护航按指定小队路线的胜场算，去程不足会遇险。深海航程直接进入危机，必须亲自救援或接受折价赔款。</p>
    </div><div class="co-foot">${btn("coMarket", "前往港口贸易　›")}</div>`;
  }
  const approve = (g, u, pier, c, btn) => {
    const p = u.pending,
      q = p.q,
      i = u.port;
    let body = "",
      label = "";
    if (p.kind === "sign") {
      const now = V.proposal(c, pier, i, u.mode, u.load);
      const updated = !now.ready || q.token !== now.token;
      const t = q.t;
      body = `<div class="co-line"><b>第 ${q.leg.id} 航</b><em>${V.modes[u.mode]} · ${u.load} 舱</em></div>
        <small>签约后立即扣除装船货物。报价锁定到本船返港。</small>
        ${crates(t.cost, c)}
        <div class="co-line"><b>回货</b>${price(t)}</div>
        ${crates(t.cargo, null)}
        <p>${["沿岸航程长，货船不会遇险。", V.tracks[i] + " 胜 " + t.guard + " 场可平安归来。未达标将滞留在断潮海眼。", "出航即遇险，准备好亲自登船救援再签约。"][u.mode]}</p>
        ${updated ? "<small class='warning'>日期、船位或货物有变，请重新报价。</small>" : ""}`;
      label = updated ? "重新报价" : "确认启航";
    } else {
      const loss = p.kind === "loss";
      body = `<div class="co-line"><b>${loss ? "放弃救援" : "卖出多余回货"}</b><em>第 ${p.id} 航</em></div>
      <p>${loss ? "清算后货船获释，无法再救援。将收到 45% 船款，不返还装船货物，也不能获得回货、声望和港印。" : "仓库不足。仅把超过容量的 " + q.sold + " 件按每件 2 金币卖出，其余回货直接入仓。"}</p>
      ${loss ? "" : crates(q.cargo, null)}
      <div class="co-line"><span>入库</span><b>${num(q.gold)} 金币　${q.seals} 港印</b></div>`;
      label = loss ? "接受赔付" : "出售并卸货";
    }
    return `<div class="co-outbound co-vellum">${body}</div><div class="co-foot co-actions">${btn("coBack", "返回") + btn("coOK", label, "primary")}</div>`;
  };
  function panel(g, u, { title, btn, resource }) {
    const s = g.s,
      c = s.civic,
      f = c.convoy ?? V.initial(),
      i = u.port,
      pier = C.pier(s),
      l = f.legs[i],
      r = V.routes[i];
    const n = trouble(f),
      risk = l && V.phase(l) === 1;
    const head = u.pending ? "核对航单" : u.tab === 2 ? "入港记录" : u.tab === 3 ? "航会章程" : r.name;
    const badge = u.tab < 2 ? V.titles[V.standing(f.paid[i])] + "　·　" + f.paid[i] + " 航" : "四海航会";
    const block = u.pending
      ? approve(g, u, pier, c, btn)
      : u.tab === 3
        ? guide(pier, c, btn)
        : u.tab === 2
          ? accounts(c, f, btn)
          : u.tab === 1
            ? order(g, c, f, pier, u, btn)
            : l
              ? atSea(g, u, l, btn)
              : departure(g, pier, c, u, f, btn);
    const v = Frost.route(s);
    const wharf = f.legs
      .map((leg, j) => {
        const st = leg ? V.phase(leg) : -1;
        const status = leg ? V.states[st] : f.orders[j] ? "待发" : "停泊";
        return btn(
          "coPort:" + j,
          `<div>${glyph(st === 1 ? 2 : 4)}<span>${V.routes[j].nameplate}<small>${status} ${leg && st !== 1 && st !== 3 ? V.terms(leg).days - leg.elapsed + " 天" : f.orders[j] ? "· 长约" : ""}</small></span></div>`,
          "co-slot " +
            (j === i && u.tab < 2 ? "chosen " : "") +
            (st === 1 ? "danger" : st === 3 ? "full" : leg ? "active-leg" : ""),
        );
      })
      .join("");
    title(
      "四海航会",
      `<div class="co-table" style="--ink:${r.hue}">
      <div class="co-head">
      <div class="co-days"><strong>${C.seasons[C.season(c)]} · 第 ${c.day + 1} 日</strong><span>${c.tick}/${C.pace} 战</span></div>
      <div><span>船位 <b>${V.active(f)} / ${pier.slots}</b></span><span>税库 ${resource(4)} <b>${num(c.bank)}</b></span><span>港印 <b>${num(c.seals)}</b></span></div>
      <div>${btn("coMarket", "港口贸易　›")}</div></div>
      <div class="co-body">
      <section class="co-left">${chart(c, f, u, btn)}
       <div class="co-berths">${wharf}</div>
      </section>
      <aside class="co-right">
       ${choices(tabs, "coTab", u.tab, btn)}
       <div class="co-scroll" data-scroll>
       <div class="co-heading"><h2>${head}</h2><span>${badge}</span></div>
       ${!u.pending && u.tab === 0 && !l ? `<small class="co-description">${r.description}</small>` : ""}
       ${block}
       </div>
      </aside></div>
      <div class="co-low"><span>${s.paused ? "小队休整 · 航期暂停" : "小队 · " + V.tracks[v]}　${n ? `<b>${n} 艘求援</b>` : risk ? "等待救援" : ""}</span>
       <span><kbd>1</kbd> – <kbd>4</kbd> 选港　<kbd>F7</kbd> 返回</span></div>
    </div>`,
      true,
    );
  }
  function act(g, u, cmd, n, { say, chime }) {
    const c = g.s.civic,
      f = c.convoy,
      pier = C.pier(g.s),
      i = u.port,
      l = f?.legs[i];
    const pending = u.pending;
    const res = (ok, text) => {
      if (!ok) {
        say("航期或库存有变化，请重新核对");
        return false;
      }
      say(text);
      chime();
      return true;
    };
    u.pending = null;
    switch (cmd) {
      case "coPort":
        if (V.routes[n]) open(g, u, n);
        break;
      case "coTab":
        if (!tabs[n]) return false;
        u.tab = n;
        if (n === 1) {
          const o = f?.orders[i];
          u.mode = o?.mode ?? Math.min(1, u.mode);
          u.load = o?.load ?? u.load;
        }
        break;
      case "coRank":
        if (l && V.phase(l) === 1 && Math.abs(n) === 1)
          u.rank = Frost.clamp(u.rank + n, 1, FrostWreck.peak(g.s, i));
        break;
      case "coMode":
        if (V.modes[n]) u.mode = n;
        break;
      case "coLoad":
        if (bands[n]) u.load = n + 1;
        break;
      case "coKeep":
        if (!c.convoy && pier.working) c.convoy = V.initial();
        return V.reserve(g, n);
      case "coReview": {
        if (u.tab !== 0) break;
        const q = V.proposal(c, pier, i, u.mode, u.load);
        if (q.ready) u.pending = { kind: "sign", q };
        else say(why[q.code]);
        break;
      }
      case "coOK": {
        if (!pending) break;
        const { q, kind, id } = pending;
        if (kind === "sign") {
          if (!C.sail(g, q)) {
            const fresh = V.proposal(c, pier, i, u.mode, u.load);
            if (fresh.ready) u.pending = { kind: "sign", q: fresh };
            say("航期有变 · 已更新报价，请核对后确认");
            return false;
          }
          return res(true, u.mode === 2 ? "货船抵达断潮海眼 · 等待救援" : V.routes[i].nameplate + "已启航");
        }
        return res(
          C.unload(g, i, id, q, kind === "loss"),
          kind === "loss" ? "已签收赔款" : "船款与回货已入库",
        );
      }
      case "coSell":
      case "coLoss": {
        const loss = cmd === "coLoss";
        if (l && V.phase(l) === (loss ? 1 : 3))
          u.pending = { kind: loss ? "loss" : "sell", q: V.receipt(c, l, C.room(g.s), loss), id: l.id };
        break;
      }
      case "coEscort": {
        if (!l || l.mode !== 1 || V.phase(l) !== 0) return false;
        const stopped = FrostRoadbook.disrupts(g.s, i);
        g.setRoute(i);
        g.s.paused = false;
        return res(true, (stopped ? "路书已停 · " : "") + V.tracks[i] + " · 护航开始");
      }
      case "coStop":
        return res(C.schedule(g, i, -1), "已停止后续装船，现有航次继续");
      case "coAuto":
        return res(C.schedule(g, i, u.mode, u.load), "已签订长约 · 结算日检查库存");
      case "coDraw": {
        const coins = C.collect(g);
        return res(coins > 0, num(coins) + " 金币已入背包");
      }
    }
    return false;
  }
  function hint(g) {
    const w = g.wreck;
    const tide = w.hazards.find((p) => p.id === 6);
    if (tide) return "越浪 · 进入青色通道 " + tide.t.toFixed(1) + " 秒";
    const hole = w.hazards.find((p) => p.id === 7 && Math.hypot(g.h.x - p.x, g.h.z - p.z) < p.r);
    if (hole) return "脚下有漩涡 · 立即离开";
    if (g.wave === 1) {
      if (w.hold >= 0)
        return w.count === 3
          ? "货物齐备 · 迎战巨魇"
          : "抢救余箱 " + w.hold.toFixed(1) + "秒　·　" + w.count + " / 3";
      return "货箱 " + w.count + " / 3　·　" + (w.mask & 4 ? "双腕已削弱" : "拾火药削弱双腕");
    }
    if (w.awaken > 0) return "钟壳碎裂 · 趁机重击";
    const cast = g.enemies.filter((e) => e.cast).sort((a, b) => a.cast.t - b.cast.t)[0]?.cast;
    if (cast)
      return [
        "扑咬",
        "燃油弹",
        "铁锚 · 侧闪或格挡",
        "齐射 · 离开炮圈",
        "回钟潮 · 疾步穿越",
        "浪刃 · 向侧面闪避",
      ][cast.id];
    if (!w.open) return "双腕 " + w.downs + " / 2　·　破防可打断";
    return w.fury ? "狂暴 · 留意连续钟波" : "攻击心钟 · 注意脚下";
  }
  function post(g, node) {
    const c = g.s.civic;
    node.hidden = !g.town || !c.open || g.hall < 2;
    if (node.hidden) return;
    const f = c.convoy,
      danger = trouble(f);
    const wait = f?.legs.filter((l) => l && V.phase(l) === 3).length || 0;
    const message = danger ? "求援 ×" + danger : wait ? "待卸 ×" + wait : "四海航会";
    const text = node.querySelector("span");
    if (text.textContent !== message) text.textContent = message;
    node.classList.toggle("danger", !!danger);
    node.classList.toggle("full", !!wait && !danger);
  }
  return { state, open, trouble, panel, act, hint, post };
})();
