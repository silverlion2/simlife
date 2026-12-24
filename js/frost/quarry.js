"use strict";
// Automatic bounty fights. Every fifth skirmish uses the same contact list
// for the painter, the cargo hold and an unattended eight-hour journey.
// All decisions are deterministic and independent of render time.
const FrostQuarry = (() => {
  const Q = typeof module !== "undefined" ? require("./company") : FrostCompany;
  const cap = 999999999;
  const beasts = [
    {
      name: "荆角猎狼",
      mark: "棘牙",
      hue: "#b9ec98",
      title: "古林的夜猎",
      attack: "连扑",
      weak: "追击",
      hint: "猎狼会连扑，带上琳和罗安。两人一起出击能抢在狼爪落下前破防。",
      pair: [0, 1],
      ally: "裂甲扑咬",
      help: "近身低扑，远处跃起。起跳后直扑，撕咬最先碰到的敌人并重创韧性。",
    },
    {
      name: "铜腹熔蛛",
      mark: "熔心",
      hue: "#ffad7a",
      title: "渣池的熔光",
      attack: "熔流",
      weak: "冰霜",
      hint: "熔蛛甲厚。塞琳的寒冰能使其脆化，博格的炮火能打断喷吐。",
      pair: [2, 4],
      ally: "爆燃",
      help: "蓄势后引燃一片地面，灼伤聚集的敌人。",
    },
    {
      name: "霜冠夜枭",
      mark: "霜翎",
      hue: "#bbdfff",
      title: "月殿的冰雨",
      attack: "寒羽",
      weak: "远击",
      hint: "夜枭滞空时近战受阻。射手能打落它，带上安洛可抵消士气损失。",
      pair: [1, 5],
      ally: "羽刃",
      help: "扇出冰羽，划伤前方多名敌人并使小怪短暂冻结。",
    },
    {
      name: "锯足潮蟹",
      mark: "螯甲",
      hue: "#88ebdf",
      title: "沉船的回声",
      attack: "碎盾",
      weak: "反震",
      hint: "硬壳会反震刀剑。希尔达能反击，配合博格的重弹可快速破壳。",
      pair: [3, 4],
      ally: "铁潮",
      help: "两螯分开夹击并排的敌人。举起潮甲，为骑士抵消下一次交锋中的伤害。",
    },
  ];
  const titles = ["普通远征", "寻踪", "追猎", "险猎", "绝境"];
  const traits = ["原生", "铁骨", "凶猛", "迅捷"];
  const yieldTable = [0, 2, 5, 10, 18];
  const zero = () => [0, 0, 0, 0];
  const initial = () => ({
    version: 1,
    tier: zero(),
    best: zero(),
    marks: zero(),
    wins: zero(),
    attempts: zero(),
    last: zero(),
    rank: zero(),
    active: -1,
    auto: true,
  });
  const integer = (v, max, min = 0) => Number.isInteger(v) && v >= min && v <= max;
  const list = (a, max = cap) => Array.isArray(a) && a.length === 4 && a.every((n) => integer(n, max));
  const rankCost = [2, 8, 24, 48, 96];
  const rankGate = [1, 1, 2, 3, 4];
  function valid(s) {
    const a = s.quarry;
    if (
      !a ||
      a.version !== 1 ||
      !list(a.tier, 4) ||
      !list(a.best, 4) ||
      !list(a.rank, 5) ||
      !list(a.marks) ||
      !list(a.wins) ||
      !list(a.attempts) ||
      !integer(a.active, 3, -1) ||
      (a.active !== -1 && !a.rank[a.active]) ||
      typeof a.auto !== "boolean"
    )
      return false;
    if (!Array.isArray(a.last) || a.last.length !== 4) return false;
    for (let i = 0; i < 4; i++) {
      const b = a.best[i],
        n = a.wins[i],
        r = a.rank[i];
      if (
        a.tier[i] > b + 1 ||
        n > a.attempts[i] ||
        a.attempts[i] > s.company.wins[i] ||
        (s.party < 2 && (a.tier[i] || a.attempts[i]))
      )
        return false;
      const prev = a.last[i];
      if (
        !integer(prev, 4, -4) ||
        !!prev !== !!a.attempts[i] ||
        prev > b ||
        prev < -(b + 1) ||
        (prev < 0 && n === a.attempts[i])
      )
        return false;
      if (n < b || !!n !== !!b || (r && b < rankGate[r - 1])) return false;
      // A hunter has to win at least once at each lower grade. Inventory may
      // be smaller due to stock limits, but it can never exceed gross income.
      const total = yieldTable.slice(1, b).reduce((x, y) => x + y, 0) + yieldTable[b] * (n - b + 1);
      if (a.marks[i] + rankCost.slice(0, r).reduce((x, y) => x + y, 0) > total) return false;
    }
    return true;
  }
  const canSign = (s, i, tier) =>
    integer(i, 3) && integer(tier, 4) && (!tier || (s.party >= 2 && tier <= s.quarry.best[i] + 1));
  function sign(g, i, tier) {
    const { s } = g;
    if (!g.town || !canSign(s, i, tier) || s.quarry.tier[i] === tier) return false;
    s.quarry.tier[i] = tier;
    if ((s.tide.sailing ? 3 : s.route) === i) s.tick = 0;
    return true;
  }
  const delay = (s, i) => [1, 1.12, 1.18, 1.24, 1.3][s.quarry.tier[i]];
  const quote = (s, i) => {
    if (!integer(i, 3)) return null;
    const a = s.quarry,
      k = a.rank[i];
    if (k === rankCost.length) return null;
    const marks = rankCost[k],
      need = rankGate[k],
      ore = [4, 11, 22, 45, 78][k],
      cores = [0, 1, 3, 6, 10][k];
    return {
      k,
      marks,
      need,
      ore,
      cores,
      can: a.marks[i] >= marks && a.best[i] >= need && s.company.loot[i] >= ore && s.stock[3] >= cores,
    };
  };
  function train(g, i, rank) {
    const q = quote(g.s, i);
    if (!q || !q.can || q.k !== rank || !g.town) return false;
    const s = g.s,
      a = s.quarry;
    a.marks[i] -= q.marks;
    s.company.loot[i] -= q.ore;
    s.stock[3] -= q.cores;
    a.rank[i]++;
    if (a.active === -1 && a.rank.reduce((x, y) => x + y, 0) === 1) a.active = i;
    return true;
  }
  function equip(g, i) {
    const a = g.s.quarry;
    if (!g.town || !integer(i, 3, -1) || (i >= 0 && !a.rank[i]) || i === a.active) return false;
    a.active = i;
    return true;
  }
  // Three counter windows separate four exchanges. A stagger cancels the
  // next counter, then exposes the beast until the following attack window.
  // The 12 variations of a hunt are periodic, never frame-dependent.
  const cycle = 12;
  const ordinal = (s) => Math.floor(s.laps / 5) % cycle;
  const pace = [0.346, 0.627, 0.869],
    lead = [0, 0.283, 0.349, 0, 0.102, 0.325];
  const hitScale = [1, 0.759, 0.881, 0.88, 1.097, 0.83],
    force = [17, 11, 15, 23, 25, 12];
  const vitality = [0, 244, 601, 1104, 1717],
    tenacity = [0, 56, 79, 97, 134],
    fury = [0, 23, 31, 39, 51];
  function duel(s, i, k, sequence = ordinal(s)) {
    const a = s.company,
      actors = Q.line(s),
      formation = a.formation,
      trait = sequence % 4,
      weak = beasts[i].pair,
      pact = weak.every((id) => actors.includes(id)),
      m = Q.measure(s, i),
      guard = formation === 2 || actors[0] === 3,
      ranks = actors.reduce((sum, id) => sum + a.rank[id], 0);
    const health = Math.round(vitality[k] * [0.946, 1.05, 0.958, 1.004][i] * (trait === 1 ? 1.111 : 1));
    const armor = Math.round(tenacity[k] * (trait === 1 ? 1.136 : 1) * (i === 3 ? 1.116 : 1));
    const morale = 54 + s.party * 3 + 2 * ranks + (guard ? 14 : 0) + (actors.includes(5) ? 5 : 0);
    let hp = health,
      poise = armor,
      resolve = morale;
    let broken = false,
      vulnerable = false,
      chill = false,
      finish = 3.868;
    const hits = [],
      counters = [],
      responses = [];
    for (let turn = 0; turn < 4 && hp && resolve; turn++) {
      const last = turn === 3;
      const order = last ? [1, 2, 0] : [0, 1, 2];
      for (const lane of order) {
        const id = actors[lane];
        if (id === undefined || (id === 5 && turn % 2)) continue;
        const final = last && lane === 0;
        const at = turn + (final ? 0.751 : pace[lane]) - (last && lane !== 0 ? 0.312 : 0);
        const tag = Q.skill(s, id);
        const rel = (sequence * 17 + i * 7 + turn * 13 + id * 9 + Math.floor(sequence / 4) * 5) % 19;
        const crit =
          rel < (tag === 0 ? 5 : 3) + (formation === 1 ? 2 : 0) || (formation === 3 && (turn === 2 || final));
        const focused = weak.includes(id);
        const base = 23 + s.party * 4 + (a.rank[id] - 1) * 6;
        const power =
          base *
          hitScale[id] *
          (crit ? 1.612 : 1) *
          (final ? 1.768 : 1) *
          (id === 5 ? 1.683 : 1) *
          (focused ? 1.187 : 1) *
          (pact ? 1.073 : 1) *
          (1 + 0.027 * a.pennants[i]) *
          (vulnerable ? 1.247 : 1);
        const ward =
          broken || vulnerable
            ? 1
            : i === 1 && id !== 2 && !chill
              ? 0.843
              : i === 2 && lane === 0
                ? 0.659
                : i === 3 && id !== 3 && id !== 4
                  ? 0.823
                  : trait === 3 && id === 4
                    ? 0.751
                    : 1;
        const damage = Math.round(power * ward * (1 + m.links.filter(Boolean).length * 0.025));
        hp = Math.max(0, hp - damage);
        if (id === 2) chill = true;
        if (id === 5) resolve = Math.min(morale, resolve + 7 + a.rank[id] + (tag === 1 ? 5 : 0));
        const was = broken;
        if (!broken) {
          const impact =
            (force[id] + a.rank[id] + s.party * 0.71) *
            (focused ? 1.37 : 1) *
            (crit ? 1.42 : 1) *
            (id === 4 && chill ? 1.481 : 1) *
            (tag === 1 ? 1.14 : 1);
          poise = Math.max(0, poise - Math.round(impact));
          broken = poise === 0;
        }
        const shatter = broken && !was;
        hits.push({
          id,
          lane,
          turn,
          at,
          launch: at - lead[id],
          crit,
          finish: hp === 0,
          amount: damage,
          shatter,
          hp,
          poise,
          resolve,
        });
        if (!hp) {
          finish = at;
          break;
        }
      }
      if (!hp || last) break;
      const at = turn + 1.026;
      const parry = guard && (turn === 1 || (actors[0] === 3 && i === 3));
      const repel = broken || parry;
      const amount = repel
        ? 0
        : Math.round(
            fury[k] *
              (trait === 2 ? 1.192 : 1) *
              (i === 0 && turn === 1 ? 1.225 : 1) *
              (i === 3 && !guard ? 1.15 : 1) *
              (guard ? 0.773 : 1) *
              (formation === 1 ? 1.097 : 1),
          );
      resolve = Math.max(0, resolve - amount);
      if (!broken) counters.push(at);
      if (!resolve) finish = at;
      vulnerable = broken;
      if (broken) poise = armor;
      responses.push({ at, amount, resolve, poise, parry, broken });
      broken = false;
      chill = false;
    }
    const win = hp === 0;
    const prize = win ? yieldTable[k] : 0;
    return {
      health,
      hits,
      actors,
      counters,
      guard,
      bounty: 1 + m.captain,
      boss: true,
      name: beasts[i].name,
      orders: Q.orders[formation],
      hunt: { tier: k, trait, pact, armor, morale, finish, win, prize, responses, hp, resolve },
    };
  }
  const fight = (s, i) =>
    s.quarry.tier[i] && s.laps % 5 === 4 ? duel(s, i, s.quarry.tier[i]) : Q.encounter(s, i);
  function estimate(s, i, k, count = cycle) {
    let wins = 0,
      remaining = 0,
      lost = 0,
      damage = 0;
    const start = ordinal(s);
    for (let j = 0; j < Math.min(count, cycle); j++) {
      const times = 1 + Math.floor((count - j - 1) / cycle);
      const { hunt, health } = duel(s, i, k, (start + j) % cycle);
      if (hunt.win) wins += times;
      else if (!hunt.resolve) lost += times;
      remaining += hunt.hp * times;
      damage += (health - hunt.hp) * times;
    }
    return { wins, lost, remaining, damage };
  }
  function settle(batch, s, i) {
    const k = s.quarry.tier[i];
    if (!k || !batch.leaders) return;
    const { wins } = estimate(s, i, k, batch.leaders);
    const total = wins * yieldTable[k],
      n = Math.min(total, cap - s.quarry.marks[i]);
    batch.marks[i] = n;
    batch.hunts = batch.leaders;
    batch.catches = wins;
    batch.capped ||= n < total;
  }
  function collect(s, i, batch) {
    const a = s.quarry;
    if (!batch.hunts) return;
    a.attempts[i] = Math.min(cap, a.attempts[i] + batch.hunts);
    a.wins[i] = Math.min(cap, a.wins[i] + batch.catches);
    a.marks[i] += batch.marks[i];
    const last = duel(s, i, a.tier[i], (ordinal(s) + cycle - 1) % cycle).hunt;
    a.last[i] = last.win ? a.tier[i] : -a.tier[i];
    if (batch.catches) a.best[i] = Math.max(a.best[i], a.tier[i]);
  }
  return {
    beasts,
    traits,
    titles,
    yieldTable,
    initial,
    valid,
    canSign,
    sign,
    delay,
    quote,
    train,
    equip,
    duel,
    cycle,
    ordinal,
    estimate,
    fight,
    settle,
    collect,
  };
})();
if (typeof module !== "undefined") module.exports = FrostQuarry;
