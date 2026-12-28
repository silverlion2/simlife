"use strict";
// Permanent records and the order signed at the warehouse. The road is
// immutable for this sortie. City accounts and the company keep advancing.
const FrostRaid = (() => {
  const B = typeof module !== "undefined" ? require("./borough") : FrostBorough;
  const Road = typeof module !== "undefined" ? require("./raid-road") : FrostRaidRoad;
  const Watch = typeof module !== "undefined" ? require("./raid-watch") : FrostRaidWatch;
  const L = B.larder;
  const { min, max, round } = Math;
  const cap = 999999999,
    title = "黑帆劫粮";
  const tiers = [
    { name: "北桥试锋", note: "长枪手从桥头进街。绕到弩手身侧，迎击破门车。", hp: [79, 64, 725], power: 1 },
    {
      name: "铁雨压巷",
      note: "重弩手成对出现。用屋角截住弩箭，留索拦车。",
      hp: [214, 162, 2840],
      power: 1.79,
    },
    {
      name: "最后一仓",
      note: "枪阵掩护精铁冲车。击退前锋，趁车轴受阻拆车。",
      hp: [475, 360, 6890],
      power: 2.62,
    },
  ];
  const names = ["黑帆枪卫", "渡鸦弩手", "裂桩 · 铁角冲车"];
  const slots = [9, 6, 8],
    trophies = ["卸下战徽", "折枪", "鸦羽", "铁角"];
  const rows = ["wins", "clean", "best"];
  const blank = () => ({ wins: [0, 0, 0], clean: [0, 0, 0], best: [0, 0, 0], insignia: 0 });
  const record = (s) => s.civic.raid || blank();
  const clone = (q) => ({
    wins: q.wins.slice(),
    clean: q.clean.slice(),
    best: q.best.slice(),
    insignia: q.insignia,
  });
  const int = (n, hi = cap) => Number.isSafeInteger(n) && n >= 0 && n <= hi;
  function valid(s) {
    const a = s.civic.raid;
    if (a === undefined) return true;
    if (!a || !s.civic.open || Object.keys(a).length !== 4 || !int(a.insignia, 3)) return false;
    if (
      !rows.every((k) => Array.isArray(a[k]) && a[k].length === 3 && Array.from(a[k]).every((v) => int(v)))
    )
      return false;
    if (!a.wins[0] || (a.insignia && !a.wins[a.insignia - 1])) return false;
    return a.wins.every(
      (n, i) => a.clean[i] <= n && !!a.best[i] === !!n && (!n || !i || (a.wins[i - 1] && s.wins[i - 1]))
    );
  }
  function equip(g, n) {
    if (!g?.town || g.result || !int(n, 3)) return false;
    const a = g.s.civic.raid;
    if (!a || a.insignia === n || (n && !a.wins[n - 1])) return false;
    a.insignia = n;
    return true;
  }
  function stores(s) {
    return (s.civic.south?.tiles || [])
      .filter((t) => t.k === L.type)
      .map((t) => t.at)
      .sort((a, b) => a - b);
  }
  function need(s, at, level) {
    if (!int(level, 2)) return "未选战书";
    if (!s.civic.open || !stores(s).includes(at)) return "先在南堤建一座常平仓";
    const l = L.hours(s, at);
    if (!l?.linked) return "把这座常平仓接到 I1 桥头";
    if (!l.open) return l.need.join(" · ") || "常平仓尚未开工";
    if (level && !record(s).wins[level - 1]) return "先守住「" + tiers[level - 1].name + "」";
    if (level && !s.wins[level - 1]) return "先通过" + ["暮林遗迹", "燎骨熔炉"][level - 1];
    return "";
  }
  function plan(s, at, priority = /** @type {number[]} */ ([])) {
    return stores(s).includes(at) ? survey(s, at, s.civic.south, priority) : null;
  }
  // A planner may inspect an unpaid revision. Only plan() takes the signed
  // south borough, and only prepare() can turn that layout into a battle.
  function survey(s, at, b, priority = /** @type {number[]} */ ([])) {
    const tiles = b.tiles.map((t) => ({ ...t })),
      net = B.network(tiles),
      l = net.by.get(at);
    if (!l?.linked || l.t.k !== L.type || !l.walk.length) return null;
    const route = l.walk.slice(),
      track = Road.track(route);
    const map = Road.make(net),
      flank = Road.flank(map, route);
    const shift = Watch.muster(s, net, route, map, priority),
      { guards, towers } = shift;
    const bonus = +!!towers + +(guards >= 2);
    const hp = 100 + (l.t.l - 1) * 18 + min(guards, 4) * 4;
    const door = { ...Road.doorstep(l), hp, max: hp, flash: 0 };
    return {
      at,
      tiles,
      net,
      map,
      flank,
      track,
      route,
      ...shift,
      door,
      keels: b.keels,
      stock: L.food(l.t),
      snares: 1 + bonus,
    };
  }
  function fresh(g, r) {
    const b = g.s.civic.south;
    if (!b || b.revision !== r.revision) return null;
    return b.tiles.find((t) => t.k === L.type && t.at === r.at);
  }
  // C calls a carpenter on foot. A reservation would incorrectly compete
  // with meals while the company is travelling. Pay only on a real repair.
  const attendance = new WeakMap();
  function shift(g, r, t) {
    const day = g.s.civic.day;
    let row = attendance.get(r);
    if (!row || row.day !== day || row.t !== t || row.heat !== t.risk) {
      const hours = L.hours(g.s, r.at);
      const why = hours?.open ? "" : hours?.need.join(" · ") || "无人值守";
      row = { t, day, heat: t.risk, why };
      attendance.set(r, row);
    }
    return row.why;
  }
  function menu(g) {
    const r = g.raid;
    if (!r || g.result || g.town || r.failed || r.granted || g.h.hp <= 0 || r.door.hp <= 0) return null;
    const t = fresh(g, r);
    if (!t) return null;
    const i = L.amount(t, 0) ? 0 : L.amount(t, 1) ? 1 : -1;
    const closed = shift(g, r, t);
    const why =
      closed ||
      (r.repairs >= 2
        ? "木工已收工"
        : r.door.hp >= r.door.max
          ? "仓门完好"
          : r.joinery > 0
            ? "木工还在收拾工具"
            : i < 0
              ? "本仓缺少面包和腌鱼"
              : "");
    return {
      closed,
      i,
      food: L.food(t),
      kind: L.names[i] || "",
      value: min(r.door.max - r.door.hp, 28 + min(2, r.hand[1]) * 3),
      why,
    };
  }
  function repair(g) {
    const m = menu(g);
    if (!m || m.why || m.value <= 0) return false;
    const r = g.raid,
      l = L.hours(g.s, r.at);
    if (!l?.open || l.t !== fresh(g, r) || L.amount(l.t, m.i) < 1) return false;
    l.t[L.keys[m.i]]--;
    r.repairs++;
    r.joinery = 4.2;
    r.door.hp += m.value;
    r.paid[m.i]++;
    g.emit("raidMend", { ...r.door, value: m.value, kind: m.kind });
    return true;
  }
  return {
    B,
    Road,
    Watch,
    title,
    tiers,
    names,
    slots,
    trophies,
    valid,
    record,
    clone,
    equip,
    stores,
    need,
    plan,
    survey,
    fresh,
    menu,
    repair,
  };
})();
if (typeof module !== "undefined") module.exports = FrostRaid;
