"use strict";
// Optional eight-room expeditions run on non-captain battles. All commands
// live on the route, so changing routes preserves the other three parties'
// progress. A run uses no wall clock, graphics state or shared random stream.
const FrostRelics = (() => {
  const C = typeof module !== "undefined" ? require("./company") : FrostCompany;
  const cap = 999999999;
  const limit = (n, hi = cap) => Number.isInteger(n) && n >= 0 && n <= hi;
  const list = (a, n, rule) => Array.isArray(a) && a.length === n && a.every(rule);
  const fill = (n) => Math.min(cap, n);
  const stages = 8;
  const titles = ["", "巡行", "深入", "绝境"];
  const steps = ["门廊", "前庭", "暗阶", "甬道", "密室", "回廊", "长阶", "宝库"];
  const roads = [
    { name: "突进", tip: "伤害 +18%，灯火消耗 +27%", hit: 1.18, drain: 1.27 },
    { name: "守灯", tip: "伤害 −6%，灯火消耗 −44%", hit: 0.94, drain: 0.56 },
    { name: "搜寻", tip: "伤害 −13%，灯火消耗 +8%，宝箱多一份碎片", hit: 0.87, drain: 1.08 },
  ];
  const sites = [
    {
      name: "杉林圣所",
      item: "长青灯",
      gem: "琥珀芯",
      color: "#9ce6ae",
      ink: 0x58ef94,
      guardian: "枝角山君",
      enemy: "覆叶斥候",
      procs: ["复苏", "追猎"],
    },
    {
      name: "百锤地宫",
      item: "破城钟",
      gem: "鸣铜",
      color: "#ffc375",
      ink: 0xff7321,
      guardian: "铁砧统领",
      enemy: "断链看守",
      procs: ["余震", "崩甲"],
    },
    {
      name: "失星廊桥",
      item: "北辰仪",
      gem: "星屑",
      color: "#c6aeff",
      ink: 0xab7dff,
      guardian: "堕星司祭",
      enemy: "逐光术士",
      procs: ["复唱", "回响"],
    },
    {
      name: "鲸落海穴",
      item: "回潮漏",
      gem: "流时砂",
      color: "#86e6fa",
      ink: 0x16daef,
      guardian: "噬浪翼龙",
      enemy: "锯鳍夜鳗",
      procs: ["滞潮", "汲潮"],
    },
  ];
  const zero = () => [0, 0, 0, 0];
  const start = () => ({
    level: 1,
    running: false,
    ways: [0, 1, 0],
    at: 0,
    light: 100,
    won: 0,
    lost: 0,
    best: 0,
    last: 0,
    shards: 0,
    tier: 0,
    form: 0,
  });
  const initial = () => ({ version: 1, active: -1, sites: sites.map(start) });
  const validWays = (a) => list(a, 3, (n) => limit(n, 2));
  function validRoute(r) {
    if (
      !r ||
      !limit(r.best, 3) ||
      !limit(r.level, Math.min(3, r.best + 1)) ||
      !r.level ||
      typeof r.running !== "boolean" ||
      !validWays(r.ways) ||
      !limit(r.at, stages - 1) ||
      !limit(r.light, 100) ||
      !r.light ||
      (!r.at && r.light !== 100) ||
      !limit(r.won) ||
      !limit(r.lost) ||
      !limit(r.shards) ||
      !limit(r.tier, r.best) ||
      !limit(r.form, r.tier >= 2 ? 1 : 0)
    )
      return false;
    if (r.won < r.best || !!r.won !== !!r.best) return false;
    return r.last === stages
      ? r.won > 0
      : r.last === 0
        ? !r.won && !r.lost
        : r.lost > 0 && Number.isInteger(r.last) && r.last >= -stages && r.last < 0;
  }
  function valid(s) {
    const a = s.relics;
    return (
      !!a &&
      a.version === 1 &&
      list(a.sites, 4, validRoute) &&
      Number.isInteger(a.active) &&
      (a.active === -1 || (limit(a.active, 3) && a.sites[a.active].tier > 0))
    );
  }
  const current = (s) => s.relics?.sites[s.relics.active] || null;
  const active = (s, i) => (s.relics?.active === i ? current(s) : null);
  const segment = (at) => (at < 2 ? 0 : at < 5 ? 1 : 2);
  const price = [
    [8, 5, 0],
    [36, 24, 1],
    [108, 68, 3],
  ];
  const gate = (s, i) => Math.min(3, s.relics.sites[i].best + 1);
  function quote(s, i) {
    if (!limit(i, 3)) return null;
    const r = s.relics.sites[i];
    if (r.tier === 3) return null;
    const [shards, cargo, souls] = price[r.tier];
    return {
      shards,
      cargo,
      souls,
      need: r.tier + 1,
      ready: r.best > r.tier && r.shards >= shards && s.company.loot[i] >= cargo && s.stock[3] >= souls,
    };
  }
  function forge(g, i, expected) {
    const s = g.s,
      p = quote(s, i);
    if (!g.town || g.result || !p?.ready || s.relics.sites[i].tier !== expected) return false;
    const r = s.relics.sites[i];
    r.shards -= p.shards;
    s.company.loot[i] -= p.cargo;
    s.stock[3] -= p.souls;
    r.tier++;
    if (s.relics.active === i) g.home();
    return true;
  }
  function equip(g, i, form = 0) {
    const a = g.s.relics;
    if (!g.town || g.result || !(i === -1 || limit(i, 3))) return false;
    const r = a.sites[i];
    if (
      !limit(form, r?.tier >= 2 ? 1 : 0) ||
      (i !== -1 && !r.tier) ||
      (a.active === i && (!r || form === r.form))
    )
      return false;
    a.active = i;
    if (r) r.form = form;
    g.home();
    return true;
  }
  function configure(g, i, level, ways) {
    const s = g.s;
    if (!g.town || g.result || !limit(i, 3) || !limit(level, gate(s, i)) || !level || !validWays(ways))
      return false;
    const r = s.relics.sites[i];
    const route = g.setRoute(i);
    if (!route && r.running && r.level === level && r.ways.every((n, k) => n === ways[k])) return false;
    if (r.level !== level) {
      r.at = 0;
      r.light = 100;
    }
    r.level = level;
    r.running = true;
    r.ways = ways.slice();
    s.tick = 0;
    return true;
  }
  function stop(g, i) {
    if (!g.town || g.result || !limit(i, 3)) return false;
    const r = g.s.relics.sites[i];
    if (!r.running) return false;
    r.running = false;
    if ((g.s.tide.sailing ? 3 : g.s.route) === i) g.s.tick = 0;
    return true;
  }
  const rooms = [
    { name: "巡卫", text: "常规守卫" },
    { name: "重甲", text: "开战时持有护甲，第一轮先破甲" },
    { name: "伏兵", text: "第一次反扑消耗双倍灯火" },
    { name: "余烬", text: "击倒后恢复 12 点灯火" },
  ];
  const flags = [0, 1, 0, 3, 2, 1, 3, 0];
  const state = (i, at) => (at === 7 ? 2 : at === 0 ? 0 : flags[1 + ((at - 1 + i * 2) % 6)]);
  const prizes = [0, 1, 0, 0, 2, 0, 0, 5];
  const hpScale = [0.856, 0.944, 0.981, 1.071, 1.245, 1.114, 1.173, 1.364];
  const vitality = [0, 91, 354, 835];
  const bounty = [0, 1, 3, 6];
  function bout(s, i, r) {
    const { at, level, light } = r;
    const choice = r.ways[segment(at)],
      road = roads[choice];
    const kind = state(i, at);
    // Use the room as the seed, not total laps. A captain fight can
    // interrupt a route without changing its remaining rooms on reload.
    const big = at === 4 || at === 7;
    const origin = (i * 53 + level * 12 + at) * 5 + (big ? 4 : at % 4);
    const base = C.encounter({ ...s, laps: origin }, i);
    const health = Math.round(vitality[level] * hpScale[at]);
    const armor = kind === 1 ? Math.round(health * 0.117) : 0;
    const hero = base.actors[0];
    const home = base.actors.filter((id) => C.party[id].origin === i).length;
    const attack = [1, 1.109, 0.959, 1.036][s.company.formation] * road.hit * (1 + 0.041 * home);
    const guard = base.guard || choice === 1;
    const shield = (base.guard ? 0.756 : 1) * (hero === 3 ? 0.834 : 1) * (base.actors.includes(5) ? 0.89 : 1);
    const counters = [],
      replies = [],
      hits = [];
    let hp = health,
      remaining = armor,
      flame = light;
    for (let turn = 0; turn < 4; turn++) {
      for (const h of base.hits) {
        if (h.turn !== turn) continue;
        const raw = Math.max(1, Math.round(h.amount * attack));
        const absorbed = Math.min(remaining, raw);
        remaining -= absorbed;
        const amount = Math.min(hp, raw - absorbed);
        hp -= amount;
        hits.push({ ...h, absorbed, amount, finish: hp === 0 });
        if (!hp) break;
      }
      if (!hp || turn === 3) break;
      const time = turn + 1.014;
      const damage = (big ? 6 : 4) + (level - 1) + Number(at >= 5);
      const first = kind === 2 && turn === 0;
      const amount = Math.min(flame, Math.max(1, Math.round(damage * road.drain * shield * (first ? 2 : 1))));
      flame -= amount;
      counters.push(time);
      replies.push({ at: time, amount, light: flame });
      if (!flame) break;
    }
    const win = !hp;
    const pitch = win ? hits[hits.length - 1].at : flame ? 3.866 : replies[replies.length - 1].at;
    const restore = win && kind === 3 ? Math.min(100 - flame, 12) : 0;
    const treasure = win ? prizes[at] * bounty[level] * (choice === 2 ? 2 : 1) : 0;
    const name = big ? sites[i].guardian : sites[i].enemy;
    return {
      ...base,
      bounty: 1,
      boss: big,
      hits,
      health,
      name,
      counters,
      guard,
      search: {
        at,
        level,
        choice,
        kind,
        armor,
        remaining,
        light,
        restore,
        after: flame + restore,
        replies,
        hp,
        win,
        treasure,
        pitch,
      },
    };
  }
  const live = (s, i) => !!s.relics?.sites[i]?.running && s.laps % 5 !== 4;
  function battle(s, i) {
    return live(s, i) ? bout(s, i, s.relics.sites[i]) : null;
  }
  function apply(r, row) {
    const win = row.win;
    if (!win || r.at === stages - 1) {
      r.last = win ? stages : -(r.at + 1);
      if (win) {
        r.won = fill(r.won + 1);
        r.best = Math.max(r.best, r.level);
      } else r.lost = fill(r.lost + 1);
      r.at = 0;
      r.light = 100;
    } else {
      r.at++;
      r.light = row.after;
    }
  }
  function preview(s, i, level, ways, restart = false) {
    const saved = s.relics.sites[i];
    const reset = restart || level !== saved.level;
    const r = { ...saved, level, ways, at: reset ? 0 : saved.at, light: reset ? 100 : saved.light };
    const path = [];
    do {
      const row = bout(s, i, r).search;
      path.push(row);
      apply(r, row);
    } while (r.at);
    return { path, final: path[path.length - 1], shards: path.reduce((sum, q) => sum + q.treasure, 0) };
  }
  // Work is bounded by the remaining rooms, then one complete cycle
  // and its partial replay. There is no loop per offline battle.
  function collect(s, i, count) {
    const site = s.relics.sites[i];
    if (!site.running || count <= 0) return null;
    const next = { ...site };
    let cleared = 0,
      failed = 0,
      shards = 0,
      done = 0,
      cycles = 0;
    const add = (row) => {
      if (!row.win) failed++;
      else if (row.at === stages - 1) cleared++;
      shards += row.treasure;
      apply(next, row);
      done++;
    };
    while (next.at && done < count) add(bout(s, i, next).search);
    if (done < count) {
      const { path, final, shards: prize } = preview(s, i, next.level, next.ways, true);
      cycles = Math.floor((count - done) / path.length);
      if (cycles) {
        const won = final.win ? cycles : 0;
        next.won = fill(next.won + won);
        next.lost = fill(next.lost + cycles - won);
        next.last = final.win ? stages : -(final.at + 1);
        if (won) next.best = Math.max(next.best, next.level);
        cleared += won;
        failed += cycles - won;
        shards += cycles * prize;
        done += cycles * path.length;
      }
      for (let j = 0; done < count; j++) add(path[j]);
    }
    const credit = Math.min(shards, cap - site.shards);
    next.shards += credit;
    return { next, count, cleared, failed, credit, capped: credit !== shards };
  }
  const tally = (s, i, n) => collect(s, i, n - Math.floor(((s.laps % 5) + n) / 5));
  function deposit(record, i, tally) {
    if (!tally) return;
    record.explored = tally.count;
    record.plundered = tally.cleared;
    record.retreated = tally.failed;
    record.shards[i] = tally.credit;
    record.capped ||= tally.capped;
  }
  const receipt = () => ({ explored: 0, plundered: 0, retreated: 0, shards: zero() });
  function validReceipt(o, n) {
    return (
      limit(o.explored, n - o.leaders) &&
      limit(o.plundered, Math.ceil(o.explored / stages)) &&
      limit(o.retreated, o.explored - o.plundered) &&
      list(o.shards, 4, (amount, i) => limit(amount, Math.min(o.explored, o.runs[i]) * 60))
    );
  }
  return {
    sites,
    stages,
    steps,
    state,
    prizes,
    rooms,
    roads,
    segment,
    titles,
    initial,
    valid,
    current,
    active,
    gate,
    live,
    battle,
    preview,
    collect,
    tally,
    deposit,
    receipt,
    validReceipt,
    configure,
    stop,
    equip,
    quote,
    forge,
  };
})();
if (typeof module !== "undefined") module.exports = FrostRelics;
