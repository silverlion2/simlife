"use strict";
// Keep the chart and its keyboard focus ephemeral. Discoveries, loot and
// partial clear receipts live on the campaign, never on a map button.
const FrostRoamUI = (() => {
  const T = FrostWatersUI,
    S = FrostSpoor,
    O = FrostOutlands,
    trip = O.trip,
    R = O.R,
    W = O.W,
    C = FrostReachChart;
  const { min, ceil, round, PI } = Math;
  const svg = {
    shower: "M6 14a4 4 0 1 1 0-8 6.5 6.5 0 0 1 12 1 3.6 3.6 0 0 1 .5 7M9 13l-2 5m6-5-3 8m7-8-2 5",
    frozen: "M12 2v20m-3-18 3 3 3-3m-6 16 3-3 3 3M3 7l18 10M6 5l1 4-4 1m18 4-4 1 1 4M3 17 21 7M6 19l1-4-4-1m18-4-4-1 1-4",
    weather: "M3 8h11a3 3 0 1 0-3-3M2 12h17a2.4 2.4 0 1 0-2.4-2.4M5 16h8a2.6 2.6 0 1 1-2.6 2.6",
    sunshine: "M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0",
    legend:
      "M12 22l-4-7 1-5h6l1 5-4 7Zm-2-10L4 9 2 4m4-2 1 8m7 2 6-3 2-5m-4-2-1 8M4 9l-2 1m18-1 2 1M12 7V4",
    tent: "M2 21 13 4l3-2M9 2l3 3 10 16H2m6 0 4-9 4 9M7 12h10",
    harbor: "M2 19h20M3 19V8h4v5h3V7l2-4 2 4v6h3V8h4v11M10 19v-3h4v3",
    inn: "M2 11 12 3l10 8M5 9v11h14V9m-9 11v-6h4v6M16 6V3h3v6",
    watch: "M11 21c-8-2-8-8-4-13l1 4c5-3 4-8 3-10 7 3 10 12 6 16l-3 3c1-5-1-7-2-8-2 4-4 4-1 8Z",
    ruin: "M2 20h20M4 17h16M6 14V9m6 5V9m6 5V9M2 7l10-5 10 5H2Z",
    cape: "m8 21 2-11h4l2 11M5 21h14M9 8V5l3-3 3 3v3M3 4l3 2M3 10l3-2m15-4-3 2m3 4-3-2",
    roost: "M2 7c4 1 7 3 10 5 4-5 6-7 10-8l-5 9-4 3-1 4-3-6-4-2Z",
    cache: "M3 10v9h18v-9c0-3-2-5-5-5H8c-3 0-5 2-5 5ZM3 11h7v3h4v-3h7M7 6v12m10-12v12",
    cairn: "M4 21h16M6 18 8 5l4-3 4 3 2 13M12 7l-2 3 2 3 2-3Z",
    herb: "M3 20C10 5 12 7 21 3c-1 13-7 17-15 13m2-2 7-5",
    camp: "m3 3 5 2 11 13-2 1L5 8 3 3Zm18 18-4-4m-2 3 5-5m-4-5 4-4 1-3-4 1-3 4M8 14l-6 7m2-6 5 5",
    npc: "M3 6h15l3 8H5L2 4M5 10h14m-8 4V7M9 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0m11 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
    keeper: "M6 7h12l-2 10H8ZM9 6a3 3 0 1 1 6 0M6 20h12m-6-9v3",
    pin: "M4 11h16M12 3v17m-6-9a6 6 0 1 1 12 0 6 6 0 1 1-12 0Z",
  };
  const icon = (id) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${svg[id] || svg.pin}"/></svg>`;
  const story = {
    harbor: "拱门背后，炉火未熄。可以传回城门，或把战利品直接带回港内。",
    inn: "门前挂着旅人的风灯。点亮后可以传送、歇脚，倒下也会被送回这里。",
    watch: "巡路人留下了引火的燧石。点亮后可从野外各处传送到此，补足药剂和体力。",
    ruin: "古道一直通向门边。在这里进入秘境，或带一面风旗发起会猎。",
    cape: "海上的阴影正逼近灯塔。三地会猎各获胜一次，就能在此迎战吞帆鳐。",
    roost: "风向旗旁的信隼等着启程。在此可以查看航线，开启飞递。",
    cairn: "读下刻文，揭开两处遗箱的位置。同一誓约的两块碑会带来野外祝福。",
    cache: "石板虽重，锁早已锈坏。揭开它可取走一件稀有装备。",
    herb: "可采集。采集后再完成 12 轮远征，物产会重新长出。",
    camp: "这里的兽群会在你靠得太近时扑来。击退它们获得战利品，也可以绕开。",
    pin: "沿途的道路、林地和浅滩都可以自由探索。标记地点后可沿罗盘方向自己走。",
  };
  const gifts = ["疾步更快恢复", "击破兽群补一瓶药剂", "休战后恢复生命"];
  const same = (a, b) =>
    a && b && (a.type || b.type ? a.type === b.type && a.id === b.id : R.gap(a, b) < 0.15);
  const ref = (type, id) => ({ type, id });
  const kind = (v) =>
    v?.type === "site" ? R.sites[v.id].kind : v?.type === "npc" && v.id === 2 ? "keeper" : v?.type || "pin";
  const symbol = (v) => kind(v);
  const name = (g, v) =>
    v?.trace!=null ? "寻迹 · " + O.types[R.sites[v.trace].kind] :
    v?.type === "legend" ? FrostStormUI.name(g.s,S.lairs[v.id]) :
    v?.type === "tent"
      ? O.C.name(g.s.range.tent)
      : v?.type === "camp"
        ? O.denNames[R.camps[v.id].zone]
        : C.toPin(g, v)?.name || "自选路标";
  const warp = (g, v) =>
    v?.type === "tent"
      ? !!g.s.range.tent
      : v?.type === "site" && R.warp(R.sites[v.id]) && R.done(g.s, v.id);
  const hearth = (v) => v?.type === "tent" || (v?.type === "site" && R.warp(R.sites[v.id]));
  // Filtering a destination and using its fast travel are separate choices.
  // A cold watchtower still has a public road to its door.
  function matches(v, filter) {
    if (filter === 1) return hearth(v);
    if (filter === 2) return v.type === "npc";
    if (filter === 3) return ["cairn", "herb", "cache", "camp", "legend"].includes(kind(v));
    return !filter;
  }
  const done = (g, v) =>
    v?.type === "site" ? R.done(g.s, v.id) : v?.type === "camp" ? C.calm(g, R.camps[v.id]) : false;
  const directions = ["东", "东南", "南", "西南", "西", "西北", "北", "东北"];
  const bearing = (g, p) => directions[(round((Math.atan2(p.z - g.h.z, p.x - g.h.x) * 4) / PI) + 8) % 8];
  const seen = (s) => s.range.seen.reduce((a, x) => a + x, 0);
  const visits = (s) => s.range.wins.filter(Boolean).length;
  const lights = (s) => O.count(s, "inn") + O.count(s, "watch") + 1;
  const meter = (s) =>
    `<div class="rw-log" aria-label="探索记录"><span>发现 <b>${seen(s)}/35</b></span><span>驿火 <b>${lights(s)}/7</b></span><span>遗箱 <b>${O.count(s, "cache")}/6</b></span><span>兽群 <b>${visits(s)}/12</b></span></div>`;
  function options(g) {
    return [
      ...R.sites.filter((p) => O.charted(g.s, p)).map((p) => ref("site", p.id)),
      ...R.camps.filter((p) => C.marked(g, p)).map((p) => ref("camp", p.id)),
      ...W.list(g).map((p) => ref("npc", p.id)),
      ...S.lairs.filter((p) => S.marked(g.s, p.id)).map((p) => ref("legend", p.id)),
      ...(g.s.range.tent ? [ref("tent", O.C.id)] : []),
    ];
  }
  function missingCores(g) {
    if (g.hall >= 4) return 0;
    return Math.max(0, g.upgradeCost(g.s.buildings[0])[3] - g.s.stock[3]);
  }
  const core = '<svg aria-hidden="true" viewBox="0 0 32 32"><use href="#stock3"/></svg>';
  function describe(g, v, p) {
    const k = kind(v),
      id = v.id;
    if(v.trace!=null)return "金色虚圈里藏着"+O.types[R.sites[v.trace].kind]+"。到圈心附近后跟着罗盘寻找，也可收图按 F6 放隼。";
    if (v.type === "npc")
      return [
        "温樵的驴车在西岸林里绕行。追上他就能取货，接近马车时他会停下等你。",
        "白檀在东岸的炉谷与雪岭之间运货。先找哪位行商，交货时取得的物资也会不同。",
        "晚榆守着北门外的小路灯。集齐两件货物就可以交给她，夜里再来看看灯下的变化。",
      ][id];
    if(k==="legend" && FrostStorm.unlocked(g.s,id))return FrostStormUI.note(g.s,p);
    if (k === "legend")
      return "守护地 · " + p.move + "。" + p.hint + "。应战获胜，可解锁「" + O.C.coats[id + 1] + "」骑装。";
    if (k === "tent") return "你搭起的临时行营。可以传送回来、歇脚或更换营帐和坐骑装扮。";
    if (k === "ruin") {
      if (!g.accessible(p.zone))
        return "可以到达外门。通关" + R.names[p.zone - 1] + "后，可以进入遗迹。";
      const need = missingCores(g);
      if (need) {
        const { cores } = FrostCrossroads.plans(g, 1)[p.zone];
        return `议事厅升级还缺 ${need} 枚魂核。一阶通关得 ${cores} 枚，循灯点亮双灯再得 1 枚。`;
      }
    }
    if (k === "roost" && !FrostRoost.available(g.s.roost, p.zone))
      return "可以先来探路。完成" + R.sites[p.id - 1].name + "的顺风飞递后可试飞此航线。";
    if (k === "cairn" && done(g, v))
      return (
        O.artNames[p.zone] +
        " · " +
        O.ward(g.s, p.zone) +
        "/2　" +
        (O.ward(g.s, p.zone) === 2 ? gifts[p.zone] : "寻到另一块誓石可获祝福。")
      );
    if (k === "cache") {
      const item = FrostArsenal.sets[p.zone + 1].name + " · " + Frost.slots[[3, 6, 5, 7, 10, 8][p.id - 14]];
      return done(g, v)
        ? "已取走 " + item + "。"
        : g.s.bag.length >= FrostKits.carry
          ? "行囊已满。回港腾出一格，再来取 " + item + "。"
          : "可取出 " + item + "。同一誓约的两只遗箱，刚好配成两件套。";
    }
    if (k === "herb" && O.next(g.s, id))
      return "已采集。远征小队再走 " + O.next(g.s, id) + " 轮后就能采集。";
    if (k === "camp" && done(g, v)) {
      const left = g.s.range.due[id] - g.s.laps;
      return left > 0
        ? "兽群已经散去。等远征小队再走 " + left + " 轮，重新出城后会有新的挑战。"
        : "兽群将在下次出城时重现。";
    }
    if (warp(g, v) && id)
      return g.range.anger
        ? "追兵尚未离开。脱离战斗后可传送。"
        : "驿火已点亮，可直接传送。就地歇脚后，巡路人会把这里当作下一处救援点。";
    if (k === "lane") return "正在沿自建驿道传灯。按 L 查看全线、换向或重新规划。";
    return story[k];
  }
  function nearby(g, v) {
    const spot = O.spot(g);
    return (
      spot && same(v, ref(spot.npc ? "npc" : spot.tent ? "tent" : spot.legend ? "legend" : "site", spot.id))
    );
  }
  // Only use the same information available from the traveller's journal.
  // An undiscovered oath leads to a search circle, never a precise pin.
  function lead(g, explore = true) {
    const { s, h } = g;
    const closer = (a, b) => R.gap(h, a) - R.gap(h, b);
    // A won trial can deliver to storage. Roadside caches need a bag slot.
    const owed = S.lairs.filter((l) => s.storm.offers[l.id]).sort(closer);
    if (owed.length && FrostStorm.destination(s)) return ref("legend", owed[0].id);
    if (!explore) return null;
    const places = [];
    for (const p of R.sites) {
      if (R.done(s, p.id)) continue;
      if (p.kind === "cairn" || (p.kind === "cache" && s.bag.length < FrostKits.carry && O.charted(s, p)))
        places.push({ p, type: "site" });
    }
    for (const p of R.camps)
      if (!s.range.wins[p.id] && C.marked(g, p)) places.push({ p, type: "camp" });
    for (const p of S.lairs)
      if (S.unlocked(s, p.id) && g.range.spoor?.id !== p.id) places.push({ p, type: "legend" });
    for (const { p, type } of places.sort((a, b) => closer(a.p, b.p))) {
      const v = p.kind === "cairn" ? O.trail(g, p.id) : ref(type, p.id);
      if (v) return v;
    }
    return null;
  }
  function target(g, u) {
    const r = g.range, trade = g.s.wayfarers;
    for (const v of [r.active, r.pin, r.arrival]) {
      if (v?.type === "lane" && !r.relay) return { x: v.x, z: v.z };
      if (v && O.to(g, v)) return v;
    }
    if (!trade.order) {
      u.suggested = lead(g, trade.trips > 0);
      if (u.suggested) return u.suggested;
    }
    const next = W.target(g);
    return next ? ref("npc", next.id) : ref("site", 0);
  }
  function state() {
    return {
      from: null,
      lane: null,
      sea: null,
      picked: null,
      suggested: null,
      reply: null,
      aims: [],
      filter: 0,
      showLights: false,
      journal: false,
      planning: false,
      notesRegion: -1,
      beasts: false,
      detour: null,
      feedback: "",
    };
  }
  function open(g, u) {
    const lights = u.showLights;
    u.showLights = false;
    u.lane = null;
    u.sea = null;
    if (g.range.scout) return FrostFalconry.open(g, u);
    if (g.range.skiff) return T.open(g, u);
    u.aims = options(g);
    u.filter = lights ? 1 : 0;
    u.suggested = null;
    u.picked = lights ? filtered(g, u)[0] : target(g, u);
    u.planning = !lights && !!g.range.trip && (!g.range.active || trip.running(g));
    if (u.planning) u.picked = g.range.trip.stops.find((v) => O.to(g, v)) || u.picked;
    u.notesRegion = g.range.region;
    u.beasts = false;
    u.journal = false;
    u.detour = null;
    u.feedback = "";
  }
  function markers(g, u, plan) {
    const pins = C.labels(
      g,
      u.aims.map((v) => ({
        p: C.toPin(g, v),
        small: ["herb", "cache", "camp", "cairn"].includes(kind(v)),
        moving: v.type === "npc" || v.type === "tent",
      }))
    );
    return (
      C.leaders(pins) +
      u.aims
        .map((v, i) => {
          const id = v.id,
            full = done(g, v),
            k = kind(v),
            { x, y } = pins[i];
          const lit = warp(g, v);
          const state = lit ? " · 已点亮" : hearth(v) ? " · 待点亮" : full ? " · 已完成" : "";
          const order = plan?.legs.findIndex((l) => trip.same(l.v, v)) ?? -1;
          const number = order < 0 ? 0 : order + 1 + g.range.trip.passed;
          const t = name(g, v) + state + (number ? " · 第 " + number + " 站" : "");
          const faded = !number && !matches(v, u.filter);
          const color = lit ? " lit" : full ? " visited" : u.filter === 1 && !faded ? " unlit" : "";
          return `<button type="button" data-act="rw${v.type}:${id}" data-rw="${k}" class="rw-pin${color}${faded ? " faint" : ""}${number ? " rw-number" : ""}" aria-pressed="${!!same(u.picked, v)}" title="${t}" aria-label="${t}" style="left:${(x / C.width) * 100}%;top:${(y / C.height) * 100}%">${number || icon(symbol(v))}</button>`;
        })
        .join("") +
      (plan ? plan.legs.map(({v}, i) => {
        if (v.type) return "";
        const [x, y] = C.at(v);
        return `<span class="rw-number" style="left:${(x / C.width) * 100}%;top:${(y / C.height) * 100}%">${i+1+g.range.trip.passed}</span>`;
      }).join("") : "")
    );
  }

  const sight = (g, v, p) =>
    warp(g, v)
      ? "驿火已燃"
      : hearth(v)
        ? "驿火待点亮"
      : done(g, v)
        ? "已到访"
        : v.type === "site"
          ? R.seen(g.s, p.id)
            ? "已发现"
            : "未踏足"
          : v.type === "npc"
            ? W.prompt(g, p.id)
            : v.type === "legend"
              ? "守护地"
              : v.type === "camp"
                ? "野外挑战"
                : "野外";
  function prediction(g,p) {
    const w=FrostWeather.forecast(p.x,p.z,g.range.sun);
    const time=w.seconds>=60?Math.ceil(w.seconds/60)+" 分钟":Math.max(1,Math.ceil(w.seconds/5)*5)+" 秒";
    const shape=/雨/.test(w.next)?"shower":/雪/.test(w.next)?"frozen":w.next==="晴"?"sunshine":"weather";
    const hint=`此刻${w.now}，约 ${time} 后${w.next}`;
    return {w,head:`<span class="rw-weather" title="${hint}">${icon(shape)}${w.now}　›　${w.next}</span>`,hint};
  }
  function routes(route, line, u, allowed){
    u.detour=allowed&&route.other?{quiet:route.quiet}:null;
    if(!u.detour)return `<b>${line}</b>`;
    const label="金线是当前路线，蓝线是备选路线。按 X 切换。避兽会绕开沿途兽群，起点或终点附近仍可能遇敌。";
    return `<div class="rw-route" title="${label}" role="group" aria-label="${label}">${["穿行","避兽"].map((name,i)=>{
      const active=!!i===route.quiet;
      const metres=ceil(active?route.length:route.alternate);
      return `<button data-act="rwDetour:${i}" aria-pressed="${active}">${name} ${metres} 米${active?"":"　X"}</button>`;
    }).join("")}</div>`;
  }
  function beside(g, u, b, route) {
    if (!u.picked) {
      u.detour = null;
      const area = g.range.region;
      return `<div class="rw-vista ${FrostLandmarks.cover(null, area)}"><div><small>${R.regions[area]}</small>
        <h2>${icon("cairn")}尚未发现野物</h2></div></div>
        <section class="rw-entry"><b>从誓石找起</b>
          <p>${u.feedback || "读一块誓石，可在地图上看见两只遗箱。读完一对，就能挑战守护兽。"}</p>
          <div class="rw-choose">${b("rwLead", "查看附近线索　↵", "primary mh-default")}</div>
        </section>`;
    }
    const v = u.picked,
      p = C.toPin(g, v),
      k = kind(v),
      area = R.biome(p.x, p.z);
    const rest = warp(g, v),
      here = nearby(g, v),
      walking = same(v, g.range.active);
    const gap = R.gap(g.h, p);
    const line =
      gap < 2
        ? "就在身边"
        : bearing(g, p) +
          "方 · " +
          (route.path.length > 1 ? (g.range.ride.on?"骑行约 ":"步行约 ") + ceil(route.length) : "直线 " + ceil(gap)) +
          " 米";
    const status = !same(v, u.suggested) ? sight(g, v, p)
      : k === "legend" && g.s.storm.offers[v.id] ? "待领猎获" : "就近推荐";
    return `<div class="rw-vista ${FrostLandmarks.cover(v, area)}">${prediction(g,p).head}<div><small>${R.regions[area]}　·　${status}</small>
     <h2>${icon(k)}${name(g, v)}</h2></div></div>
     <section class="rw-entry">${routes(route,line,u,!here&&!walking)}<p>${u.feedback || describe(g, v, p)}</p>
     <div class="rw-choose rw-land-picks">${
       here
         ? b("rwTalk", "就地互动　↵", "primary mh-default")
         : walking
           ? b("rwStop", "停止赶路", "primary mh-default")
           : b(
               "rwWalk",
               g.range.ride.on ? "骑行前往　↵" : "徒步前往　↵",
               "primary mh-default",
               route.path.length < 2
             )
     }
       ${
         rest
           ? b("rwWarp", "传送至此", "rw-warp", !O.canWarp(g, v.id))
           : b("rwPin", same(g.range.pin, v) ? "取消标记" : "只做标记")
       }
       ${g.range.trip ? b("rwPlan", "行程 " + g.range.trip.stops.length) : v.type === "lane" ? "" : b("rwAdd", "＋行程 R")}
     </div></section>`;
  }
  function itinerary(g, u, b, route) {
    const r = g.range, plan = r.trip, v = u.picked;
    const running = trip.running(g), busy = r.anger || !!r.spoor;
    const { legs, length, blocked } = route;
    const full = legs.length >= trip.limit;
    const last = trip.same(v, legs.at(-1).v);
    const summary = blocked < 0 ? "约 " + ceil(length) + " 米" : "第 " + (plan.passed + blocked + 1) + " 段不通";
    const rows = legs.map(({ v, meters, path }, i) => {
      const n = plan.passed + i + 1, stop = name(g, v);
      const mode = i === legs.length - 1 ? "终点" : v.trace != null ? "寻迹" : "";
      const visit = mode
        ? `<em>${mode}</em>`
        : `<button data-act="rwHalt:${i}" aria-pressed="${v.halt}" title="在${stop}切换途经或停留">${v.halt ? "停留" : "途经"}</button>`;
      return `<li><button data-act="rwPoint:${i}" aria-pressed="${trip.same(u.picked, v)}" title="查看第 ${n} 站 · ${stop}">
          <i>${n}</i><b>${stop}</b><span>${path.length ? meters + " 米" : "不通"}</span></button>${visit}
          <button data-act="rwRemove:${i}" aria-label="移除第 ${n} 站 · ${stop}" title="移除${stop}">×</button></li>`;
    }).join("");
    const cue = busy ? "脱离战斗后可继续行程。" : blocked >= 0 ? "移除不通的站点，或换个起点。"
      : "点「途经」改为停留。到搜索区或遇敌时暂停。";
    const action = running ? b("rwPause", "暂停赶路", "mh-default")
      : b("rwDepart", plan.started ? "继续 ↵" : "出发 ↵", "primary mh-default", busy || blocked >= 0);
    const p = C.toPin(g, v), area = p ? R.biome(p.x, p.z) : r.region;
    const progress = plan.passed ? "余下 " + legs.length + " 站" : "行程 " + legs.length + "/" + trip.limit;
    return `<section class="rw-plan">
      <div class="rw-progress"><strong>${progress}</strong><b>${summary}</b>${b("rwSingle", "单点地图")}</div>
      <ol>${rows}</ol>
      <div class="rw-append rw-vista ${FrostLandmarks.cover(v, area)}">
        <div>${legs.length < 5 ? `<small>${R.regions[area]}</small>` : ""}
          <b>${v ? icon(symbol(v)) + name(g, v) : "点图选择下一站"}</b></div>
        ${b("rwAdd", full ? "行程已满" : last ? "已在末站" : "＋加入 R", "", !v || full || last)}</div>
      <p role="status">${u.feedback || cue}</p>
      <div class="rw-depart">
        <button data-act="rwQuiet" aria-pressed="${plan.quiet}" title="切换全程走法。尽量绕过兽群，起点和终点附近仍可能遇敌。">${plan.quiet ? "尽量避兽" : "直接穿行"} X</button>
        ${b("rwClear", "清空")}${action}
      </div>
    </section>`;
  }
  function atlas(g, u, api) {
    if (g.range.scout) return FrostFalconry.atlas(g, u, api);
    if (u.sea) return T.panel(g, u, api);
    if (u.lane) return FrostWaypostUI.panel(g, u, api);
    if (u.journal) return FrostFieldNotes.page(g,u,api,{icon,bearing,gifts,scenes:FrostLandmarks.scenes});
    const { title, btn, refresh } = api;
    const v = u.picked,
      s = g.s,
      q = W.target(g),
      plan = u.planning ? trip.preview(g) : null,
      route = plan || C.prepare(g, v);
    if (plan) u.detour = null;
    const iconKinds = ["pin", "watch", "npc", "cache"];
    title(
      "霜港旷野",
      `<div class="rw-spread"><div class="rw-chart"><canvas width="${C.width}" height="${C.height}" aria-label="外野地图，选择地面放置路标"></canvas>
      ${markers(g, u, plan)}
      <span class="rw-edge"></span>
      </div>
      <aside>
        <nav class="rw-filter" aria-label="突出地图标记">${["全部", "驿火", "行商", "野物"].map((x, i) => `<button data-act="rwFilter:${i}" aria-pressed="${u.filter === i}">${icon(iconKinds[i])}${x}</button>`).join("")}</nav>
        ${plan ? itinerary(g, u, btn, route) : beside(g, u, btn, route)}
        <div class="rw-bottom">
          ${q && !plan ? `<button class="rw-task" data-act="rwNext" title="追踪交货目标">${icon("npc")}<span><b>${q.name}　·　${s.wayfarers.trips} 次交货</b>${W.note(g)}</span><i>›</i></button>` : ""}
          <button class="rw-journal" data-act="rwLog" aria-label="查看旅途手记和誓石祝福">${meter(s)}<b>手记 J</b></button>
        </div>
      </aside></div>
      <footer class="rw-help"><span>${plan ? "R 加站　仅本次旷野探索有效" : v ? "点图选路　← → 切换　Enter 出发" : "点图选路　Enter 查看线索"}</span>
       ${missingCores(g) ? `<button class="rw-core" data-act="rwCore" title="议事厅升级需要魂核，查看${R.names[0]}入口" aria-keyshortcuts="C">${core}找魂核 C</button>` : ""}
       ${g.range.active && !(plan && trip.running(g)) ? btn("rwStop", "停止赶路") : ""}${btn("rwLanes", "驿道 L", "", !O.C.safe(g))}${btn("rwWater", "水路 H")}${btn("rwTent", g.s.range.tent ? "搬营 B" : "扎营 B", "", !O.C.safe(g))}${btn("home", "回港")}${btn("close", "收起地图　M")}</footer>`,
      true
    );
    const map = document.querySelector(".rw-chart canvas");
    C.draw(map, g, v, route);
    map.onclick = (e) => {
      const rc = map.getBoundingClientRect();
      const dest = C.toWorld((e.clientX - rc.left) / rc.width, (e.clientY - rc.top) / rc.height);
      const aim = O.to(g, dest);
      if (!aim || !R.free(aim.x, aim.z, 0.39)) {
        u.feedback = "这片水域无法落脚。选一处岸边或桥面。";
      } else {
        u.picked = aim;
        u.journal = false;
        u.filter = 0;
        u.feedback = "";
      }
      refresh();
    };
  }
  // The same difficulty and reward preview as the harbor. Only the route
  // preference follows the player home. Each visit starts on the first tier.
  function gate(g, zone, rank) {
    const { n, z, lv, cores } = FrostCrossroads.plans(g, rank)[zone];
    const follow = g.s.kindling.follow,
      best = g.s.kindling.best[zone],
      top = n + 1;
    // The win counter unlocks tiers, but replaying tier one also raises it.
    // Only claim a recent clear if the local battle ledger actually has one.
    let record = best;
    for (const r of g.s.fights)
      if (r.mode === 0 && r.zone === zone && r.result === 1 && r.tier > record && r.tier < top)
        record = r.tier;
    const jump = (level, label) =>
      `<button data-act="rwRank:${level}" aria-pressed="${level === rank}">${label}</button>`;
    const steps = n
      ? `<div class="rw-level">
          <button data-act="rwStep:-1" aria-label="降低一阶" ${rank === 1 ? "disabled" : ""}>−</button>
          <b tabindex="-1">第 ${rank} 阶</b>
          <button data-act="rwStep:1" aria-label="提高一阶" ${rank === top ? "disabled" : ""}>＋</button>
        </div>
        ${top > 3 && record !== 1 ? jump(1, "首阶") : ""}
        ${record ? jump(record, (record === best ? "双灯最佳 " : "近期通关 ") + record + " 阶") : ""}
        ${jump(top, "开放至 " + top + " 阶")}`
      : `<b>第 1 阶　·　${z.boss}</b><span>通关后可挑战第二阶</span>`;
    const hint = follow
      ? FrostKindling.titles[zone] + "　·　" + FrostKindling.briefs[zone] + "漏灯也可通关。"
      : z.boss + "　·　" + z.note + "。速战不设双灯。";
    const warning = FrostSalvage.warning(g);
    return `<section class="rw-gate" aria-label="秘境设置">
      <div role="group" aria-label="挑战阶数">${steps}</div>
      <div role="group" aria-label="挑战方式，与主城同步">
        <button data-act="rwMode:0" aria-pressed="${follow}" title="循灯战斗，点灯可恢复生命和魔力。与主城同步。">循灯</button>
        <button data-act="rwMode:1" aria-pressed="${!follow}" title="只迎战两波守卫和首领。与主城同步。">速战</button>
        <span>推荐 Lv.${lv}</span>
        <b>${core}通关魂核 × ${cores}${follow ? `<em>双灯 ＋${rank}</em>` : ""}</b>
      </div>
      <small>${hint}</small>
      ${warning ? `<small class="rw-load">${warning}</small>` : ""}
    </section>`;
  }
  function speak(g, u, { title, btn, view, detailTools }) {
    const { v, p, text, busy, outing } = u.reply;
    if(p?.kind==="legend"&&!busy&&u.reply.trial)return FrostStormUI.panel(g,u,{title,btn,view,detailTools});
    const n = p?.zone;
    let action = "";
    if (!busy) {
      if (v.npc && W.target(g)) action = outing
        ? btn("rwMap", outing === "camp" ? "查看兽踪" : outing === "cairn" ? "查看誓石线索" : "查看地图", "primary") + btn("rwFollow", "继续送货")
        : btn("rwFollow", "追踪下一站", "primary");
      if (p?.kind === "tent") action = btn("rwTent", "行营整备", "primary") + btn("rwMap", "地图");
      if (p?.kind === "harbor") action = btn("rwInside", "穿过北门", "primary");
      if (p?.kind === "watch" || p?.kind === "inn") action = btn("rwMap", "查看驿火", "primary");
      if (p?.kind === "roost") action = btn("rwFly", "查看飞递", "primary");
      if (p?.kind === "ruin" && g.accessible(n))
        action = btn("rwExplore", "进入秘境", "primary") + btn("rwHunt", "发起会猎");
      if (p?.kind === "cape")
        action = btn("rwGale", FrostGale.unlocked(g.s) ? "决战海岬" : "查看挑战", "primary");
      if (p?.kind === "cairn") {
        if (S.marked(g.s, n)) action = btn("rwSearch", "追踪守护兽", "primary");
        if (nearestChest(g, n)) action += btn("rwFind", "追踪遗箱", action ? "" : "primary");
      }
      if (p?.kind === "legend") action = btn("rwTrial", "应战", "primary");
    }
    const place = p || W.list(g).find((actor) => actor.id === v.id) || g.h;
    const area = R.biome(place.x, place.z);
    const mark = ref(v.npc ? "npc" : v.tent ? "tent" : v.legend ? "legend" : "site", v.id);
    const future = prediction(g, g.h);
    const tip = outing === "camp" ? "晚榆在地图上指给你看一处兽群。击退它们，可以带回装备。"
      : outing === "cache" ? "晚榆指了指地图上的遗箱。去看看里面的装备。"
      : outing === "legend" ? "晚榆在地图上圈出了誓石守护地。可自行选择是否应战。"
      : outing ? "晚榆提起山里的旧誓。读完一对誓石，就能挑战守护兽。"
      : v.npc ? W.note(g) : "";
    const sundial =
      (R.warp(p) || p?.kind === "tent") && !busy
        ? `<div class="rw-rest"><b>歇至</b>${O.phases
            .map(
              (name, i) =>
                `<button data-act="rwRest:${i}" aria-pressed="${O.phase(g.range.sun) === i}">${name}</button>`
            )
            .join("")}<button class="rw-sky-step" data-act="rwWeather:${Number(future.w.incoming)}"
              title="${future.hint}。只调整天色，不消耗物资或推进远征。">等${future.w.next==="晴"?"天晴":future.w.next}</button></div>`
        : "";
    title(
      v.name,
      `<section class="rw-story"><div class="rw-vista ${FrostLandmarks.cover(mark, area)}">${future.head}<h2>${icon(v.npc ? (v.id === 2 ? "keeper" : "npc") : p.kind)}${v.npc ? "霜港行旅" : O.types[p.kind]}　·　${R.regions[area]}</h2></div>
      ${p?.kind === "ruin" && !busy && g.accessible(n) ? gate(g, n, u.reply.rank) : `<p>${text}</p>`}
      ${tip ? `<small>${tip}</small>` : ""}
      ${sundial}<div class="rw-choose">${action}${btn("close", "继续探索", "mh-default")}</div></section>`
    );
  }
  function nearestChest(g, n) {
    if (g.s.bag.length >= FrostKits.carry) return null;
    return R.sites
      .filter((p) => p.kind === "cache" && p.zone === n && !R.done(g.s, p.id) && O.charted(g.s, p))
      .sort((a, b) => R.gap(g.h, a) - R.gap(g.h, b))[0];
  }
  function pick(g, u, v) {
    if (!O.to(g, v)) return false;
    u.feedback = "";
    u.journal = false;
    u.picked = v;
    return true;
  }
  function move(g, v, api) {
    // An explicit single-point walk must not inherit ownership of a
    // queued stop or continue automatically to its successor.
    if (g.range.trip?.stops.includes(v)) v = { ...v };
    if (!v || !O.travel(g, v)) return false;
    // A temporary trip to a pack can end without talking to anyone.
    // Preserve an explicit compass pin, even if it points at that pack.
    const r = g.range;
    const keep = v.type === "camp" && r.pin && r.pin !== r.routePin;
    if (!keep) r.pin = v;
    r.routePin = keep && r.pin === v ? null : v;
    api.close();
    return true;
  }
  // Remember the entrance only during this visit. Reloading, entering the
  // city or swapping saves still starts in town with the last safe point.
  function fromRoad(g, u) {
    return !!u.from && u.from.save === g.s && !!g.s.range.where;
  }
  function back(g, u, menu = "") {
    if (!fromRoad(g, u) || g.range) return false;
    if (menu) return g.town && u.from.menu === menu;
    if (u.from.menu) return !!(g.moot || g.gale);
    // Retrying or advancing a tier from the result keeps the same doorway.
    return !g.town && !!g.arena && u.from.zone === g.zone;
  }
  function doorway(g, u, api, name, origin = -1) {
    if (!O.leave(g)) return;
    api.changeScene();
    u.from = { save: g.s, menu: name };
    api.show(name, origin);
  }
  function action(g, u, cmd, n, api) {
    const { screen, view, show, changeScene, refresh, say, save, close, courier } = api;
    if (cmd === "rwReturn" && (screen === "leave" || (screen === "result" && g.result)) && back(g, u)) {
      g.home();
      g.roam();
      changeScene();
      return;
    }
    if (cmd === "rwNorth" || cmd === "rwRoam") {
      if (
        !screen &&
        !view.stroll &&
        !view.build &&
        !view.frozen &&
        !view.south &&
        g.town &&
        (cmd === "rwNorth" ? O.depart(g) : g.roam())
      ) {
        changeScene();
        say("M 地图　·　Enter 互动　·　F1 指南　·　T 回港", 3690);
      }
      return;
    }
    if (!g.range || g.result) return;
    if (cmd === "rwScout" || g.range.scout) return FrostFalconry.act(g, u, cmd, n, api);
    if (screen === "roamTent") return FrostCampingUI.actions(g, u, cmd, n, api);
    if (screen === "roam" && !u.sea && (cmd === "rwLanes" || u.lane))
      return FrostWaypostUI.reduce(g, u, cmd, n, api);
    if (
      (screen === "roam" && (cmd === "rwWater" || u.sea)) ||
      (!screen && (g.range.skiff || cmd === "rwLaunch"))
    )
      return T.act(g, u, cmd, n, api);
    if (cmd === "rwTent" && (!screen || screen === "roam" || screen === "roamTalk")) {
      if (!O.C.safe(g)) return say("甩开身后的追兵，再挑地方扎营。");
      return show("roamTent");
    }
    if (cmd === "rwRide" && !screen) {
      if (!O.ride(g)) say("先放下武器、脱离交战，再唤赤麋。", 1900);
      api.hud();
      return;
    }
    if (cmd === "rwTalk" && (!screen || screen === "roam")) {
      const spot = O.spot(g);
      const trips = g.s.wayfarers.trips;
      const reply = O.interact(g, spot);
      if (!reply) return;
      u.reply = reply;
      if (reply.p?.kind === "ruin") reply.rank = 1;
      if(reply.p?.kind==="legend")reply.trial=FrostStormUI.selection(g.s,reply.p);
      if (
        same(
          g.range.pin,
          ref(spot.npc ? "npc" : spot.tent ? "tent" : spot.legend ? "legend" : "site", spot.id)
        )
      )
        g.range.pin = null;
      if (!trips && g.s.wayfarers.trips === 1 && !g.range.pin) {
        const next = lead(g);
        if (next) reply.outing = next.trace != null ? "cairn" : kind(next);
      }
      save();
      show("roamTalk");
      return;
    }
    if (screen === "roamTalk" && u.reply && !u.reply.busy) {
      const p = u.reply.p,
        kind = p?.kind;
      if (cmd === "rwInside" && kind === "harbor" && O.enterCity(g)) return changeScene();
      if ((R.warp(p) || p?.kind === "tent") &&
          ((cmd === "rwRest" && O.rest(g, n)) ||
            (cmd === "rwWeather" && O.waitForWeather(g, n)))) {
        save();
        return close();
      }
      if (cmd === "rwMap") {
        u.showLights = kind === "inn" || kind === "watch";
        return show("roam");
      }
      if (cmd === "rwFollow" && u.reply.v.npc) {
        const npc = W.target(g);
        if (npc && !move(g, ref("npc", npc.id), api)) show("roam");
        return;
      }
      if(kind==="legend" && ["rwSquall","rwStormStart","rwSpoils","rwTakeStorm","rwWearStorm","rwTemperStorm"].includes(cmd))
        return FrostStormUI.action(g,u,cmd,n,api);
      if (cmd === "rwTrial" && kind === "legend") {
        if (S.begin(g, p.id)) return close();
        close();
        say("暂时无法应战。靠近地上的纹章，等追兵离开。");
        return;
      }
      if (cmd === "rwSearch" && kind === "cairn") {
        if (!move(g, ref("legend", p.zone), api)) show("roam");
        return;
      }
      if (cmd === "rwFind" && kind === "cairn") {
        const item = nearestChest(g, p.zone);
        if (item && !move(g, ref("site", item.id), api)) show("roam");
        return;
      }
      if (cmd === "rwFly" && kind === "roost") {
        courier.zone = p.zone;
        courier.hard = false;
        return doorway(g, u, api, "courier");
      }
      if (kind === "ruin" && g.accessible(p.zone)) {
        if (cmd === "rwHunt") return doorway(g, u, api, "moot", { route: p.zone });
        const rank = u.reply.rank;
        if (cmd === "rwExplore") {
          if (!g.accessible(p.zone, rank) || !O.leave(g)) return;
          u.from = { save: g.s, menu: "", zone: p.zone };
          if (!g.enter(p.zone, rank, -1, g.s.kindling.follow)) g.roam();
          return changeScene();
        }
        if (cmd === "rwMode" && (n === 0 || n === 1)) {
          if (g.s.kindling.follow === (n === 0)) return;
          g.s.kindling.follow = n === 0;
          save();
        } else if (cmd === "rwRank" || (cmd === "rwStep" && Math.abs(n) === 1)) {
          const next = cmd === "rwRank" ? n : rank + n;
          if (!Number.isSafeInteger(next) || next === rank || !g.accessible(p.zone, next)) return;
          u.reply.rank = next;
        } else return;
        refresh();
        // Repeated keyboard adjustments must not switch focus to an action.
        const chosen = document.querySelector(`#content .rw-gate [data-act="${cmd}:${n}"]`);
        const target = chosen?.disabled ? document.querySelector(".rw-level b") : chosen;
        target?.focus?.({ preventScroll: true });
        return;
      }
      if (cmd === "rwGale" && kind === "cape") return doorway(g, u, api, "gale");
    }
    if (screen !== "roam") return;
    const v = u.picked;
    if (!v && ["rwWarp", "rwDetour", "rwWalk", "rwPin"].includes(cmd)) return;
    if (u.journal && ["rwAdd","rwPlan","rwSingle","rwPoint","rwRemove","rwQuiet","rwHalt","rwPause","rwClear","rwDepart"].includes(cmd)) return;
    if (u.planning && ["rwWarp", "rwDetour", "rwWalk", "rwPin"].includes(cmd)) return;
    if (u.planning) u.feedback = "";
    switch (cmd) {
      case "rwAdd": {
        if (!v || v.type === "lane") return;
        if (!trip.append(g, v) && !g.range.trip) return;
        u.planning = true;
        u.feedback = "";
        break;
      }
      case "rwPlan":
        if (!g.range.trip) return;
        u.planning = true;
        u.feedback = "";
        break;
      case "rwSingle":
        u.planning = false;
        break;
      case "rwPoint": {
        const mark = Number.isInteger(n) && g.range.trip?.stops[n];
        if (!u.planning || !mark || !pick(g, u, mark)) return;
        u.filter = 0;
        break;
      }
      case "rwRemove":
        if (!u.planning || !trip.remove(g, n)) return;
        u.planning = !!g.range.trip;
        break;
      case "rwQuiet":
        if (!u.planning || !trip.switchRoad(g)) return;
        break;
      case "rwHalt":
        if (!u.planning || !trip.halt(g, n)) return;
        break;
      case "rwPause":
        if (!u.planning || !trip.pause(g)) return;
        break;
      case "rwClear":
        if (!u.planning || !trip.clear(g)) return;
        u.planning = false;
        break;
      case "rwDepart":
        if (!u.planning || !g.range.trip || trip.running(g)) return;
        if (trip.proceed(g)) return close();
        u.feedback = g.range.anger || g.range.spoor ? "脱离战斗后可继续行程。" : "前方无路，请移除不通的站点。";
        break;
      case "rwCore": {
        if (u.journal || !missingCores(g)) return;
        const door = R.sites.find((p) => p.kind === "ruin" && p.zone === 0);
        if (!door || !pick(g, u, ref("site", door.id))) return;
        u.filter = 0;
        break;
      }
      case "rwWarp":
        if (warp(g, v) && O.warp(g, v.id)) return changeScene();
        break;
      case "rwDetour": {
        if(!u.detour||u.journal||u.sea||u.lane)return;
        const quiet=n===0||n===1?!!n:!u.detour.quiet;
        if(quiet===u.detour.quiet)return;
        u.picked={...v,quiet};
        u.feedback="";
        break;
      }
      case "rwWalk":
        if (move(g, v, api)) return;
        u.feedback = "找不到安全落脚点，请在旁边重新选路。";
        break;
      case "rwPin":
        g.range.pin = same(g.range.pin, v) ? null : v;
        g.range.routePin = null;
        g.direction(0, 0, true);
        return close();
      case "rwStop":
        if (trip.pause(g)) return close();
        g.direction(0, 0, true);
        g.range.pin = null;
        return close();
      case "rwRegion":
        if(!u.journal||!Number.isInteger(n)||n<0||n>R.regions.length)return;
        u.notesRegion=n;
        break;
      case "rwBeasts":
        if(!u.journal||!(n===0||n===1))return;
        u.beasts=!!n;
        break;
      case "rwClue": {
        if(!u.journal)return;
        const mark=O.trail(g,n);
        if(!mark || !pick(g,u,mark))return say("附近的道路走不通，请换一处起点。");
        u.filter=0;
        break;
      }
      case "rwLog":
        u.journal = !u.journal;
        break;
      case "rwLead": {
        if (v || u.journal || u.filter !== 3) return;
        const clue = lead(g);
        if (clue && pick(g, u, clue)) {
          u.filter = 0;
          u.suggested = clue;
        }
        else u.journal = true;
        break;
      }
      case "rwFilter": {
        if (!Number.isInteger(n) || n < 0 || n > 3) return;
        u.filter = n;
        const a = filtered(g, u);
        if (a.length) pick(g, u, a[0]);
        else {
          u.picked = null;
          u.detour = null;
          u.feedback = "";
        }
        break;
      }
      case "rwNext": {
        const p = W.target(g);
        if (p) {
          pick(g, u, ref("npc", p.id));
          u.filter = 2;
        }
        break;
      }
      case "rwlegend":
      case "rwtent":
      case "rwsite":
      case "rwnpc":
      case "rwcamp": {
        const v = ref(cmd.slice(2), n);
        if (!u.aims.some((p) => same(v, p))) return;
        pick(g, u, v);
        if (!filtered(g, u).some((p) => same(v, p))) u.filter = 0;
        break;
      }
      default:
        return;
    }
    refresh();
  }
  function filtered(g, u) {
    const pins = u.aims.filter((v) => matches(v, u.filter));
    if (u.filter === 1) {
      const distance = (v) => R.gap(g.h, C.toPin(g, v));
      pins.sort((a, b) => Number(warp(g, a)) - Number(warp(g, b)) || distance(a) - distance(b));
    }
    return pins;
  }
  function key(g, u, e, act) {
    if (g.range.scout) return FrostFalconry.mapKey(g, u, e, act);
    if (!u.sea&&!u.lane&&(u.journal||e.code==="KeyJ"))return FrostFieldNotes.key(u,e,act);
    if (FrostWaypostUI.key(g, u, e, act)) return true;
    if (u.lane) return false;
    if (T.key(g, u.sea, e, act)) return true;
    if (e.altKey || e.metaKey || e.ctrlKey) return false;
    if (!u.sea && !e.shiftKey && !e.isComposing) {
      const plan = g.range.trip;
      const cmd = e.code === "KeyR" && u.picked ? "rwAdd"
        : u.planning && plan ? {
          Escape: "rwSingle",
          KeyX: "rwQuiet",
          Backspace: "rwRemove:" + (plan.stops.length - 1),
        }[e.code] : "";
      if (cmd) {
        e.preventDefault();
        if (!e.repeat) act(cmd);
        return true;
      }
    }
    if (e.code === "KeyC" && !u.sea && !e.shiftKey && !e.isComposing && missingCores(g)) {
      e.preventDefault();
      if (!e.repeat) act("rwCore");
      return true;
    }
    if (e.code === "KeyX" && !u.sea && u.detour) {
      e.preventDefault();
      if(!e.repeat) act("rwDetour");
      return true;
    }
    if (e.code === "KeyB") {
      e.preventDefault();
      if (!e.repeat) act("rwTent");
      return true;
    }
    if (e.code !== "ArrowLeft" && e.code !== "ArrowRight") return false;
    e.preventDefault();
    const a = filtered(g, u);
    if (!a.length) return true;
    const index = a.findIndex((p) => same(p, u.picked));
    const back = e.code === "ArrowLeft";
    const next = index < 0 ? (back ? a.length - 1 : 0) : index + (back ? -1 : 1);
    const v = a[(next + a.length) % a.length];
    act("rw" + v.type + ":" + v.id);
    return true;
  }

  function hud(g, $) {
    const r = g.range,
      s = g.s,
      guide = $("#roamGuide"),
      talk = $("#roamTalk"),
      gate = $("#roamGate");
    gate.hidden = !g.town;
    FrostPacktrainUI.badge(g,$("#cargoLink"));
    const gateTitle = (s.range.where ? "从上次的位置继续探索" : "从霜港北门出发") + "　Shift + G";
    if (gate.title !== gateTitle) {
      gate.title = gateTitle;
      gate.querySelector("span").textContent = s.range.where ? "续探" : "出城";
    }
    $("#roamStack").hidden = !r;
    guide.hidden = !r;
    const boat = !!r?.skiff;
    $("#hud").classList.toggle("rowing", boat);
    $("#boatHud").hidden = !boat;
    $("#roamTools").hidden = boat;
    $("#roamScout").hidden = boat;
    $("#roamScout").disabled = !FrostKites.possible(g);
    if (!r) {
      talk.hidden = true;
      return null;
    }
    const ready = T.near(g, $);
    if (boat) {
      talk.hidden = true;
      return T.hud(g, $);
    }
    const ride = $("#roamRide");
    const action = r.ride.on ? "下骑" : "骑赤麋";
    if (ride.querySelector("b").textContent !== action) ride.querySelector("b").textContent = action;
    ride.disabled = !!r.anger;
    $("#roamTent").disabled = !O.C.safe(g);
    ride.setAttribute("aria-pressed", String(r.ride.on));
    const v = r.active || r.pin || (r.arrival?.trace != null ? r.arrival : null),
      n = O.spot(g);
    talk.hidden = !n;
    if (n) {
      const line = n.name + "　·　" + n.verb;
      if (talk.lastElementChild.textContent !== line) talk.lastElementChild.textContent = line;
    }
    const spot = C.toPin(g, v);
    const distance = spot ? ceil(R.gap(g.h, spot)) : 0;
    const lair = r.spoor && S.lairs[r.spoor.id];
    const lamps = r.relay;
    const crossing = ready ? r.course.name || "自选水面" : "前往下水处";
    const main = lamps
      ? "传灯 · " + R.regions[FrostWaypost.region(lamps.road, lamps.back)]
      : r.berth && r.course
        ? crossing
        : lair
          ? lair.name
          : v && spot
            ? name(g, v)
            : "霜港旷野";
    const itinerary = r.trip && !r.spoor && !r.relay && !r.berth;
    const line = lamps
      ? (lamps.passed ? "点亮 " + lamps.passed + "/" + lamps.road.nodes.length : "前往起点") +
        "　·　" +
        distance +
        " 米"
      : lair
        ? (r.spoor.storm ? FrostStorm.levels[r.spoor.storm.rank]+" 引雷"+r.spoor.storm.count+"次" : lair.move) + " · " + ceil((r.spoor.foe.hp / r.spoor.foe.max) * 100) + "%"
        : ready
          ? n
            ? "点击「放舟出发」"
            : "Enter　放舟出发"
          : v?.trace!=null && spot && distance<=O.radius
            ? "向"+bearing(g,R.sites[v.trace])+"搜寻　·　F6 放隼"
          : spot
            ? (r.active ? "赶路" : "标记") + "　" + bearing(g, spot) + " · " + distance + " 米"
            : "发现 " + seen(s) + "/35　驿火 " + lights(s) + "/7";
    const a = guide.querySelector("strong"),
      b = guide.querySelector("span");
    const stepping = itinerary && trip.running(g);
    const title = stepping ? (r.trip.passed + 1) + "/" + (r.trip.passed + r.trip.stops.length) + "　" + main : main;
    const paused = itinerary && !r.active && r.trip.started && !v?.trace;
    const guideText = paused
      ? r.anger ? "遇敌暂停 · 先拉开距离" : "余下 " + r.trip.stops.length + " 站　·　M 继续行程"
      : line;
    if (a.textContent !== title) a.textContent = title;
    if (b.textContent !== guideText) b.textContent = guideText;
    const info =
      lair && !r.spoor.leaving
        ? (r.spoor.storm && FrostStormUI.cue(r.spoor)) || S.cue(r.spoor, g.h) || lair.hint
        : r.banner > 0 && r.name !== R.regions[r.region]
          ? r.name
          : r.anger
            ? "交战中　·　拉开距离可脱身"
            : O.phases[O.phase(r.sun)] + " " + FrostWeather.name(FrostWeather.at(g)) +
              "　·　" +
              (lamps || r.active
                ? "方向键接管"
                : n
                  ? "Enter 互动"
                  : s.wayfarers.order
                    ? "运货中"
                    : "自由探索");
    return { region: R.regions[r.region], info };
  }
  // Project labels and pointers only for points visible from this camera.
  // Invoked for ground clicks only, after enemy and item selection.
  function labels(view, label) {
    const g = view.game,
      r = g.range,
      c = view.ctx;
    if (!r || view.frozen || r.skiff) return;
    const zoom = view.chase ? 1.5 : 1,
      marks = [];
    const pin = r.active || r.pin;
    if (!r.anger && r.active && g.target && !g.lock) {
      const a = g.h,
        b = g.target,
        d = R.gap(a, b);
      c.save();
      c.lineJoin = "round";
      for (let i = 1.1 + ((r.time * 1.3) % 1.4); i < min(d, view.chase ? 14 : 9); i += 1.4) {
        const p = { x: a.x + ((b.x - a.x) * i) / d, z: a.z + ((b.z - a.z) * i) / d };
        const [x, y] = view.project(p, 0.12);
        if (x < 0 || y < 0 || x > view.w || y > view.h) continue;
        const f = min(1, (d - i) * 0.7, i * 0.5, (11 - i) * 0.3);
        if (f <= 0) continue;
        c.beginPath();
        c.ellipse(x, y, 3.2, view.chase ? 1.45 : 2, 0, 0, PI * 2);
        c.fillStyle = "rgba(255,233,152," + f * 0.94 + ")";
        c.fill();
        c.strokeStyle = "#3a260f99";
        c.lineWidth = 1;
        c.stroke();
      }
      c.restore();
    }
    const show = (p, v, h, t, size, color) => {
      const [x, y] = view.project(p, h);
      if (x < 45 || x > view.w - 45 || y < 69 || y > view.h - 88) return;
      const half = t.length * size * 0.54;
      if (marks.some((m) => Math.abs(y - m.y) < 26 && Math.abs(m.x - x) < half + m.half + 9)) return;
      marks.push({ x, y, half, v });
      label(t, x, y, color, size);
    };
    for (const p of W.list(g)) {
      const v = ref("npc", p.id),
        d = R.gap(g.h, p);
      if (d < zoom * 11 && (!r.anger || same(pin, v)))
        show(p, v, p.id === 2 ? 2.52 : 3.03, "◇ " + p.name, 15, "#baf0f2");
    }
    if (!r.anger && !r.spoor)
      for (const p of S.lairs)
        if (R.gap(g.h, p) < zoom * 15 && R.gap(g.h, p) > FrostStorm.interactRange(g.s,p) && S.marked(g.s, p.id))
          show(p, ref("legend", p.id), 1.71, "◇ " + p.name, 15, "#ffbcd6");
    const tent = O.C.spot(g.s.range.tent);
    if (tent && !r.anger && R.gap(g.h, tent) < zoom * 13 && R.gap(g.h, tent) > 4)
      show(tent, ref("tent", O.C.id), 3.65, tent.name, 15, "#b4efc9");
    for (const p of R.sites) {
      const v = ref("site", p.id),
        active = same(pin, v);
      if ((r.anger && !active) || (!active && !R.seen(g.s, p.id)) || R.gap(g.h, p) > zoom * 10 + p.r)
        continue;
      if (!active && ((p.kind === "cache" && done(g, v)) || (p.kind === "herb" && O.next(g.s, p.id))))
        continue;
      if (!view.chase && p.kind === "harbor" && !active) continue;
      if (R.gap(g.h, p) <= p.r + 2.48 && !active) continue;
      const y =
        p.kind === "herb"
          ? 1.07
          : p.kind === "cache"
            ? 1.49
            : p.kind === "cairn"
              ? 2.85
              : p.kind === "watch"
                ? 3.3
                : 4.92;
      show(p, v, y, (active ? "◆ " : "") + p.name, p.r > 1 ? 15 : 13, warp(g, v) ? "#acf4cd" : "#ffe3a1");
    }
    r.marks = marks;
  }
  function click(g, p, x, y, api) {
    if (!g.range || g.range.skiff || !p) return false;
    const spot = g.range.marks?.find((m) => Math.abs(m.x - x) < m.half + 6 && Math.abs(m.y - y + 5) < 15);
    let v = spot?.v;
    if (!v) {
      const person = W.list(g).find((n) => R.gap(n, p) < (n.id === 2 ? 1.05 : 2.1));
      const lair = !g.range.spoor && S.lairs.find((l) => R.gap(l, p) < 2.48 && S.marked(g.s, l.id));
      const place = R.sites.find((q) => R.gap(q, p) < q.r + 0.62 && O.charted(g.s, q));
      if (person) v = ref("npc", person.id);
      else if (lair) v = ref("legend", lair.id);
      else if (g.s.range.tent && R.gap(p, g.s.range.tent) < 2.31) v = ref("tent", O.C.id);
      else if (place) v = ref("site", place.id);
    }
    if (!v) return false;
    if (nearby(g, v)) {
      api("rwTalk");
      return true;
    }
    return O.travel(g, v);
  }
  // Update the visible clocks without redrawing the chart, stealing keyboard
  // focus or replacing the receipt for an actual harvest.
  function supply(g, u, root) {
    if (!g.range || g.range.scout || u.sea || u.lane) return;
    const story = u.reply?.waiting && root.querySelector(".rw-story > p");
    if (story) {
      const p = u.reply.p;
      const label = O.next(g.s, p.id)
        ? describe(g, ref("site", p.id), p)
        : "这里的物产已再生。关闭后按 Enter 采集。";
      u.reply.text = label;
      if (story.textContent !== label) story.textContent = label;
      return;
    }
    if (u.journal) return FrostFieldNotes.supply(g, u, root);
    const v = u.picked;
    if (u.feedback || !v || !["herb", "camp"].includes(kind(v))) return;
    const note = root.querySelector(".rw-entry > p");
    if (note) {
      const label = describe(g, v, C.toPin(g, v));
      if (note.textContent !== label) note.textContent = label;
    }
  }
  return { state, back, open, atlas, speak, action, key, hud, labels, click, supply, mini: C.mini };
})();
