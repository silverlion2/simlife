"use strict";
// A local ledger. A highlighted policy is only a forecast, while a manual
// delivery always names the exact shelf and direction on its own order.
const FrostGrainDesk = (() => {
  const browser = typeof module === "undefined";
  const B = browser ? FrostBorough : require("./borough");
  const C = browser ? FrostCivic : require("./civic");
  const G = browser ? FrostGrainbook : require("./grainbook");
  const F = browser ? Frost : require("./model");
  const L = B.larder;
  const labels = L.plans;
  const notes = [
    "只收手动调拨，封仓期间仍需留守。",
    "缺粮才发救济。邻里可绕过街市，沿路直接领粮。",
    "先救急。没有出库的夜里，才从公库收存余粮。",
  ];
  const focusHints = [
    "兼顾邻里、老城酒席和闸卫。",
    "只给脚程以内缺餐的南堤住户。",
    "只经桥头发往老城的配餐点和酒席。",
    "只补有军饷的闸卫，每份可供两人。",
  ];
  const dec = (a, b) => (b === a ? String(b) : a + " → " + b);
  const list = (d) => d.work.stages.filter((l) => l.t.k === 20).sort((a, b) => a.at - b.at);
  function choose(d, at = d.selected, message = "") {
    const all = list(d),
      t = (all.find((q) => q.at === at) || all[0])?.t;
    d.grain = t ? { at: t.at, draft: G.policy(t), message, day: d.day, idx: 0 } : null;
  }
  function selected(d, t, btn, stat) {
    if (t.k !== 20) return "";
    const runs = d.work.by.get(t.at)?.granary?.runs || [];
    return (
      btn("larder", "开仓调粮　<kbd>Y</kbd>", "wide sq-primary") +
      btn("raid", (d.q.changed ? "勘查粮道" : "亲守粮仓") + "　<kbd>B</kbd>","wide","黑帆劫粮 · 查看敌军与街图") +
      stat("粮食 · 麦酒", L.food(t) + " / " + L.cap(t) + "　·　" + L.amount(t, 2) + " / " + L.slots(t)) +
      stat(
        L.plans[t.plan || 0],
        t.plan ? L.focuses[t.dest || 0] + " · 每夜 " + L.pace(t) + " 份" : "仅手动调拨"
      ) +
      runs
        .map((r) =>
          btn("grainSee:" + r.to, G.trip(r) + "　›", "sq-plain good", "沿街查看 · " + r.path.length + " 格")
        )
        .join("")
    );
  }
  function act(d, cmd, id) {
    const u = d.grain;
    if (!u || d.dialog !== "larder" || d.q.changed) return;
    const g = d.view.game,
      t = d.net.cells[u.at];
    if (!t || t.k !== 20) return;
    if (cmd === "grainSwitch") return choose(d, Number(id));
    if (cmd === "grainDay") {
      if (Number.isInteger(+id) && +id >= 0 && +id < 7) u.idx = +id;
      return;
    }
    u.message = "";
    if (cmd === "grainReset") {
      u.draft = G.policy(t);
      return;
    }
    if (cmd === "grainEdit") {
      const [k, v] = id.split(",");
      const opts = { plan: labels, dest: L.focuses, keep: L.days };
      if (Object.hasOwn(opts, k) && opts[k][v]) {
        u.draft[k] = Number(v);
        u.idx = 0;
      }
      return;
    }
    const offer = cmd === "grainSign" ? u.offer : u.orders?.get(id);
    u.day = g.s.civic.day;
    if (!offer || !L.sign(g, offer)) {
      u.message = "库存或班次已变，请重新核对";
      u.warn = true;
      return;
    }
    const saved = d.api.save();
    u.warn = !saved;
    u.idx = 0;
    u.message = !saved
      ? "本次调度已生效，存档失败"
      : offer.action === "policy"
        ? "仓令已签 · " + L.plans[offer.value.plan]
        : "已" +
          (offer.n > 0 ? "入仓" : "调回公库") +
          " · " +
          L.names[offer.value] +
          " ×" +
          Math.abs(offer.n);
    d.api.chime();
  }
  function empty(d, { btn, title, caption, icon, moneyList }) {
    const s = d.view.game.s;
    const ops = d.q.changed ? [] : G.site(s);
    const start = ops.length > 1;
    const target = ops.at(-1);
    const farm = start ? G.homestead(s) : [];
    const at = target ? B.address(target.at) : "";
    const action = d.q.changed
      ? "先确认图纸，施工后再调拨"
      : start
        ? "桥头储粮街 · " + at
        : at
          ? "推荐仓址 · " + at
          : "先在临街处留出两格空地";
    const summary =
      title(action, at ? "可撤回" : "图纸") +
      (target ? `<div class="gd-cost">${moneyList(d, B.quote(s, ops).payment)}</div>` : "") +
      caption(
        d.q.changed
          ? "待建方案不改动现有库存。"
          : start
            ? "沿桥铺路，建两座民居、一口井亭和一座常平仓。"
            : "接通桥头的道路，留一名工人值守。",
        "muted"
      );
    return {
      heading: "常平仓　·　开仓济民",
      text:
        `<div class="gd-intro"><div class="gd-yard">${icon(20)}</div><section>${summary}</section></div>` +
        (farm.length
          ? btn(
              "grainFarm",
              '<div><b>试铺麦田庄园 · J5</b><small>谷田、面包窑、街市和望火楼，另配两户、井亭与粮仓。</small></div><div class="gd-cost">' +
                moneyList(d, B.quote(s, farm).payment) +
                "</div>",
              "gd-farm wide"
            )
          : caption("备粮时，把面包、腌鱼和麦酒从公库调入本仓。签发仓令后，驴车在缺粮的夜里沿街补给。")) +
        caption("新仓默认封存。先存入 5 份面包，再试选「周济」查看七夜的送粮预报。", "gold"),
      buttons:
        btn("goods", "查看公库") +
        (d.q.changed
          ? btn("confirm", "核对施工", "sq-primary")
          : target
            ? btn("grainPlan", start ? "试铺储粮街" : "试放常平仓", "sq-primary")
            : btn("dismiss", "返回图纸", "sq-primary")),
    };
  }
  // The mug is an enamelled guild measure. The loaf and herring use the
  // same painted sprites as the common warehouse and the trading pier.
  function ware(i) {
    if (i !== 2) return `<i aria-hidden="true" class="gd-ware gd-kind${i}"></i>`;
    return `<svg viewBox="0 0 48 48" class="gd-ware" aria-hidden="true">
      <defs>
      <linearGradient id="gd-pitch"><stop stop-color="#4D2412"/><stop offset=".32" stop-color="#C98939"/><stop offset=".45" stop-color="#F0B347"/><stop offset=".78" stop-color="#9E4B1C"/><stop offset="1" stop-color="#462317"/></linearGradient>
      <linearGradient id="gd-rim"><stop stop-color="#968365"/><stop offset=".39" stop-color="#FFFFD8"/><stop offset="1" stop-color="#705E47"/></linearGradient>
      </defs><g transform="rotate(-12 24 23)" stroke-linejoin="round">
      <path d="M30 15Q50 10 39 32L31 35V30L36 28Q43 13 30 20Z" stroke="#594631" fill="url(#gd-rim)"/>
      <path d="M9 10L32 10L34 38Q21 44 7 38Z" stroke="#7D583D" fill="url(#gd-pitch)"/>
      <path d="M14 12L13 39M26 14L28 39M20 11L20 39" stroke="#4D210E" opacity=".66"/>
      <path d="M8 17Q19 20 33 17V21Q19 24 8 21Z M7 33Q19 37 34 33V37Q21 41 7 37Z" fill="url(#gd-rim)" stroke="#735C39"/>
      <path d="M8 12C5 8 10 5 14 5Q18 0 25 5Q33 3 34 9Q40 16 30 15Q26 17 23 14Q19 12 17 16V22C17 28 11 26 12 21L12 15Q7 15 8 12Z" stroke="#B98B47" fill="#F8E4AB"/>
      <path d="M11 9Q17 5 18 8L22 7Q27 9 30 8" stroke="#FFFBDA" stroke-width="3" fill="none"/>
      </g></svg>`;
  }
  function shelves(d, { btn, caption, icon, moneyList }, l, u, page, all, offer) {
    const t = l.t,
      s = d.view.game.s;
    const idx = all.indexOf(l),
      count = all.length;
    const cycle = (n) =>
      btn(
        "grainSwitch:" + all[(idx + count + n) % count].at,
        n > 0 ? "›" : "‹",
        "gd-flip",
        n > 0 ? "下一座仓" : "上一座仓"
      );
    const menu = count < 2 ? "" : cycle(-1) + "<small>" + (idx + 1) + " / " + count + "</small>" + cycle(1);
    const team = l.open
      ? "值守 " + l.team + " 人 · 每夜 " + L.pace(t) + " 份"
      : l.need.join(" · ") || "仓门已闭";
    const mast = `<div class="gd-mast">${icon(20)}<div><strong>${B.address(t.at)} 常平仓 · ${t.l} 级</strong><small class="${l.open ? "muted" : "short"}">${team}</small></div>${menu}</div>`;
    function bar(name, n, max, cls) {
      return `<div class="gd-bar ${cls}"><span>${name}</span><i><b style="width:${(n / max) * 100}%"></b></i><b>${n} / ${max}</b></div>`;
    }
    const amount = L.total(t);
    const hint = !l.open
      ? "接通道路、消除火情并安排人手后方可调拨。"
      : !s.civic.edict?.last
        ? "签发治城令并过一夜，方可调拨麦酒。"
        : !amount
          ? "先从公库调粮，或在右侧试选「常平」自动收粮。"
          : "入仓即从公库扣除。出仓直接退回公库。";
    const market = offer && btn(
      "grainMarket",
      `<b>试铺 ${B.address(offer.at)} 街市</b><span>今夜多供 ${offer.homes.length} 户 · 用工 ${offer.team} 人</span>` +
        `<span class="gd-price">${moneyList(d, offer.cost)}</span>`,
      "gd-market",
      `试铺 ${B.address(offer.at)} 街市，用工 ${offer.team} 人，从公库补粮，今夜 ${offer.homes.map(B.address).join("、")} 可领足口粮。图纸可撤销，核对后再施工。`
    );
    const stats = L.stats(t);
    const receipt = stats
      .map((n, i) => (n ? L.roles[i] + " ×" + n : ""))
      .filter(Boolean)
      .join("　");
    u.orders = new Map();
    const rows = L.names.map((name, i) => {
      const actions = [1, 5, -1, -5]
        .map((n) => {
          const q = page.prepare("transfer", i, n),
            code = i + "," + n;
          const tip = (n > 0 ? "从公库调入" : "退回公库") + name + " ×" + Math.abs(n);
          if (q) u.orders.set(code, q);
          const why = q ? tip : L.reason(s, page.l, i, n);
          return btn(
            "grainMove:" + code,
            (n > 0 ? "入" : "出") + Math.abs(n),
            n > 0 ? "gd-in" : "gd-out",
            why,
            !q
          );
        })
        .join("");
      return `<div class="gd-stock">${ware(i)}<span>${name}</span><b>${L.balance(s.civic, i)}</b><b class="gold">${L.amount(t, i)}</b>${actions}</div>`;
    });
    return `<section class="gd-store">${mast}
      <div class="gd-room">${bar("仓粮", L.food(t), L.cap(t), "")}${bar("麦酒", L.amount(t, 2), L.slots(t), "gd-ale")}</div>
      <div class="gd-stock gd-column"><span>品类</span><span>公库</span><span>本仓</span><span>即时调拨</span></div>${rows.join("")}
      ${market || caption(hint, "muted")}<div class="gd-last"><small>上夜</small> ${receipt || "无调度记录"}</div></section>`;
  }
  function orders({ btn, title, caption }, t, u, edited) {
    const p = u.draft;
    const choice = (name, k, opts, off = false) =>
      `<div class="gd-choices"><span>${name}</span>${opts
        .map((option, i) =>
          btn(
            "grainEdit:" + k + "," + i,
            option,
            i === p[k] ? "on" : "",
            k === "dest" ? focusHints[i] : k === "plan" ? notes[i] : "公库先留 " + L.days[i] + " 天的粮食",
            off
          )
        )
        .join("")}</div>`;
    const curr = L.plans[t.plan || 0] + (t.plan ? " · " + L.focuses[t.dest || 0] : "");
    const policy =
      notes[p.plan] +
      (p.plan === 2
        ? "公库至少留 " + L.days[p.keep] + " 天口粮和两桶酒。"
        : p.plan === 1
          ? focusHints[p.dest]
          : "");
    return `<section class="gd-policy">${title("仓令", "现行　" + curr)}${choice("调度", "plan", labels)}${choice("受领", "dest", L.focuses, !p.plan)}
      ${choice(
        "公库留粮",
        "keep",
        L.days.map((n) => n + " 日"),
        p.plan !== 2
      )}${caption(policy, "muted")}
      <div class="gd-draft"><b class="${edited ? "gold" : "good"}">${edited ? "正在试算，尚未签令" : "现令执行中"}</b>${btn("grainReset", "恢复现令", "sq-plain", "放弃试算，恢复现行仓令", !edited)}</div></section>`;
  }
  function chart({ btn, title }, u, rows, live) {
    const preview = rows !== live;
    const f = u.idx,
      row = rows[f],
      now = G.activity(live),
      after = preview ? G.activity(rows) : now;
    const peak = Math.max(5, ...rows.map((q) => Math.max(q.reserve, q.stock)));
    const summary = `<div class="gd-keys"><span>公库粮</span><span>本仓粮</span>全城缺餐 <b class="${now.hungry > after.hungry || !after.hungry ? "good" : "short"}">${dec(now.hungry, after.hungry)} 户次</b>闸卫 <b>${dec(now.guards, after.guards)} 人次</b></div>`;
    function column(q, i) {
      const a = (n) =>
        `<i><b style="height:${(100 * n) / peak}%"></b><span style="bottom:calc(${(100 * n) / peak}% + 1px)">${n}</span></i>`;
      const desc =
        (i === 0 ? "今夜" : "第 " + q.day + " 夜") +
        " " +
        C.seasons[q.season] +
        " · 公库 " +
        q.reserve +
        " 份，本仓 " +
        q.stock +
        " 份，" +
        q.hungry +
        " 户缺餐";
      const sent = q.runs.filter((q) => q.way !== "load");
      const moves = q.open
        ? sent.length
          ? "发 " + G.moves(sent)
          : q.delivered[4]
            ? "收 " + q.delivered[4]
            : "—"
        : "闭仓";
      return btn(
        "grainDay:" + i,
        `<small>${i === 0 ? "今夜" : q.day + " 日"} · ${C.seasons[q.season]}</small><span class="gd-bars">${a(q.reserve)}${a(q.stock)}</span><span class="gd-outcome"><b>${moves}</b><span class="${q.hungry ? "short" : "good"}">${q.hungry ? "缺 " + q.hungry : "足粮"}</span></span>`,
        "gd-night" + (u.idx === i ? " on" : ""),
        desc
      );
    }
    const change = preview ? " · 试算" : "";
    const detail = !row.open
      ? row.issues.join(" · ")
      : row.runs.length
        ? row.runs.map(G.trip).join("　/　")
        : u.draft.plan === 0
          ? "仓门封存，库存只随手动调拨变化。"
          : row.need
            ? "老城有 " + row.need + " 户缺配送，常平仓也需通过配餐点供粮。"
            : !row.stock && u.draft.plan === 1
              ? "仓中无粮，可从公库调入或改用常平。"
              : "当前没有符合仓令的收发。";
    const ready = "闸卫 " + row.guards + " 人" + (row.favor == null ? "" : " · 民心 " + row.favor);
    return `<section class="gd-calendar"><div class="gd-top">${title("七夜粮路" + change)}${summary}</div>
      <div class="gd-days">${rows.map(column).join("")}</div>
      <div class="gd-dispatch"><b>第 ${row.day} 夜</b><span>${detail}</span><small>${ready}</small></div></section>`;
  }
  function dialog(d, helpers) {
    const { btn, key } = helpers;
    const all = list(d),
      g = d.view.game,
      s = g.s;
    if (!all.length || d.q.changed) return empty(d, helpers);
    if (!d.grain || !all.some((l) => l.at === d.grain.at)) choose(d);
    const u = d.grain,
      l = all.find((l) => l.at === u.at),
      t = l.t;
    const page = L.issue(g, u.at);
    if (!page) return empty(d, helpers);
    const edited = G.changed(t, u.draft),
      route = F.route(s);
    const live = G.week(s, route, u.at, null);
    const rows = edited ? G.week(s, route, u.at, u.draft) : live;
    u.offer = edited ? page.prepare("policy", u.draft) : null;
    const market = !edited && l.open ? G.marketOffer(s) : null;
    const head = `<div class="gd-ledgers">${shelves(d, helpers, l, u, page, all, market)}${orders(helpers, t, u, edited)}</div>`;
    const tally = chart(helpers, u, rows, live);
    const call =
      (rows[0].need &&
      s.buildings.length === 3 &&
      s.buildings.some((q) => q.type === 1 && q.site === 3) &&
      s.buildings.some((q) => q.type === 2 && q.site === 4)
        ? btn("grainWard", "修通老城配送", "gold", "核对铁匠铺和民居的对调建议")
        : "") +
      btn("grainVisit:" + u.at, "查看 " + B.address(u.at) + " 送粮路线") +
      btn("goods", "公库 " + key("O")) +
      btn(
        "grainSign",
        edited ? "签发" + L.plans[u.draft.plan] + "令" : "已签 " + L.plans[t.plan || 0],
        "sq-primary",
        edited ? "按试算方案签发仓令" : "选择新的调度或受领范围后签发",
        !u.offer
      );
    const status =
      u.message && u.day === s.civic.day
        ? u.message
        : (s.paused ? "远征休整中" : "第 " + (s.civic.day + 1) + " 夜") +
          " · 还需 " +
          (C.pace - s.civic.tick) +
          " 胜";
    return {
      heading: "常平仓　·　粮政",
      text: head + tally,
      buttons: `<span role="status" class="gd-note ${u.warn && u.message && u.day === s.civic.day ? "short" : "good"}">${status}</span>${call}`,
    };
  }
  return { choose, selected, dialog, act };
})();
if (typeof module !== "undefined") module.exports = FrostGrainDesk;
