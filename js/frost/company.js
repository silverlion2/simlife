"use strict";
// All routes settle without a graphics clock. The screen can ask for a
// deterministic action sequence at any point in the fight, including on load.
const FrostCompany = (() => {
  const neighbors = typeof module !== "undefined" ? require("./neighbors") : FrostNeighbors;
  const itinerary = typeof module !== "undefined" ? require("./itinerary") : FrostItinerary;
  const MAX = 999999999,
    topRank = 8,
    topBanner = 5;
  const ok = (v, max = MAX) => Number.isInteger(v) && v >= 0 && v <= max;
  const list = (a, len, max = MAX) => Array.isArray(a) && a.length === len && a.every((n) => ok(n, max));
  const award = (a, n) => Math.min(MAX, a + n);
  const names = ["松珀", "焰钢", "月砂", "潮珠"];
  const colors = ["#aee4a1", "#ffb477", "#c9b2ff", "#83d8fd"];
  // Counterclockwise facets, with up along +Y. The paper, street rack
  // and expedition pennants show the same pine, anvil, star and wave.
  const seals = [
    [
      [-0.86, -0.75, 0.86, -0.75, 0, 0.42],
      [-0.68, -0.05, 0.68, -0.05, 0, 0.99],
      [-0.17, -1, 0.17, -1, 0.17, -0.72, -0.17, -0.72],
    ],
    [
      [-1, 0.68, -0.6, 0.01, 0.34, 0.01, 1, 0.68],
      [-0.31, 0.04, -0.53, -0.73, 0.55, -0.73, 0.22, 0.04],
      [-0.73, -0.99, 0.72, -0.99, 0.72, -0.72, -0.73, -0.72],
    ],
    [
      [-0.28, 0, 0, -1, 0.28, 0, 0, 1],
      [-1, 0, 0, -0.27, 1, 0, 0, 0.27],
    ],
    [
      [-0.98, -0.72, -0.37, -0.72, 0.16, 0.19, -0.27, 0.47],
      [-0.27, 0.47, 0.11, 0.16, 0.96, 0.36, 0.24, 0.76],
      [-0.28, -0.72, 0.92, -0.72, 0.71, -0.25, 0.01, -0.36],
    ],
  ];
  const lanes = ["前锋", "射手", "后援"],
    unlock = [1, 2, 4];
  const party = [
    {
      name: "罗安",
      role: "焰剑士",
      skill: "交错斩",
      line: "曾是城门下最后一名守卫。每次拔剑，他都会再数一次身后的脚步。",
      origin: 0,
      bonus: "每阶增加 2% 清场速度",
      traits: ["迅刃 · 清场速度 +9%", "断角 · 首领材料 +2"],
      color: "#ffc574",
    },
    {
      name: "琳",
      role: "巡林弓手",
      skill: "穿叶箭",
      line: "树影下最好的向导。她认得每棵雪松，也听得出弓弦上的霜。",
      origin: 0,
      bonus: "每阶多收 1 木材",
      traits: ["游猎 · 清场速度 +8%", "伏击 · 首领符文 +2"],
      color: "#b8ee92",
    },
    {
      name: "塞琳",
      role: "冰术师",
      skill: "棱晶穿刺",
      line: "她从沉船上抢救回半张星图。余下的空白，是她出发的理由。",
      origin: 2,
      bonus: "每两阶多收 1 符文",
      traits: ["北星 · 清场速度 +8%", "摘月 · 首领材料 +3"],
      color: "#83d5ff",
    },
    {
      name: "希尔达",
      role: "持盾骑士",
      skill: "盾墙反击",
      line: "海盗烧毁了她的船，她就用最后一块船板造了第一面盾。",
      origin: 1,
      bonus: "每阶多收 2 金币，清场速度 −6%",
      traits: ["反震 · 首领符文 +3", "守货 · 木材和铁矿各 +3"],
      color: "#ffdda3",
    },
    {
      name: "博格",
      role: "火枪手",
      skill: "熔芯铅弹",
      line: "他把矿井底的黑火药装进铜管，在第一百次试射时保住了胡子。",
      origin: 1,
      bonus: "每阶多收 1 铁矿，首领材料 +1",
      traits: ["速装 · 清场速度 +8%", "精炼 · 每战铁矿 +4"],
      color: "#ffa761",
    },
    {
      name: "安洛",
      role: "吟游诗人",
      skill: "潮音和弦",
      line: "琴身取自老渔船的木料。夜里琴弦轻颤，就知道风向变了。",
      origin: 3,
      bonus: "每阶增加 1% 清场速度，首领材料 +2",
      traits: ["回声 · 首领材料 +3", "传唱 · 每战金币 +6"],
      color: "#e5b4ff",
    },
  ];
  const orders = [
    { name: "齐步", level: 1, desc: "稳步推进，保持常规产量。", offset: [0, -132, -258] },
    { name: "楔形", level: 2, desc: "清场速度 +22%，每战金币 −2，首领材料 −1。", offset: [15, -152, -287] },
    { name: "环卫", level: 3, desc: "速度 −12%，每战木材、铁矿和金币各 +3。", offset: [-5, -107, -215] },
    { name: "伏击", level: 4, desc: "速度 −10%，首领材料 +4，额外符文 +2。", offset: [4, -188, -290] },
  ];
  const bonds = [
    { pair: [0, 1], name: "风林", text: "焰剑士与弓手均到二阶，速度 +6%" },
    { pair: [3, 4], name: "铁壁", text: "持盾骑士与火枪手同行，每战铁矿 +2" },
    { pair: [3, 2], name: "霜铠", text: "持盾骑士与冰术师同行，每战符文 +1" },
    { pair: [0, 5], name: "战歌", text: "焰剑士与诗人同行，速度 +7%" },
    { pair: [4, 2], name: "霜火", text: "火枪手与冰术师同行，首领材料 +2" },
    { pair: [1, 5], name: "绿汐", text: "弓手与诗人同行，每战木材与金币各 +2" },
  ];
  const banners = [
    {
      name: "苍松之旗",
      key: "松",
      passive: "生命 +16，护甲 +4",
      stats: (n) => ({ vital: 16 * n, armor: 4 * n }),
    },
    {
      name: "熔铁之旗",
      key: "铁",
      passive: "物理伤害 +3%，破防力 +5%",
      stats: (n) => ({ steel: 3 * n, force: 5 * n }),
    },
    {
      name: "星夜之旗",
      key: "星",
      passive: "法术伤害 +3%，元素穿透 +2%",
      stats: (n) => ({ magic: 3 * n, pierce: 2 * n }),
    },
    {
      name: "鲸歌之旗",
      key: "潮",
      passive: "全抗性 +3%，每秒回复 1 生命",
      stats: (n) => ({ resist: 3 * n, regen: n }),
    },
  ];
  const goals = [5, 20, 60, 150, 400, 1000, 2400, 5000];
  const dress = [3, 3, 3, 3];
  const initial = () => ({
    version: 1,
    formation: 0,
    active: [0, 1, 2],
    rank: [1, 1, 1, 0, 0, 0],
    trait: [0, 0, 0, 0, 0, 0],
    pennants: [0, 0, 0, 0],
    banner: -1,
    loot: [0, 0, 0, 0],
    wins: [0, 0, 0, 0],
    claimed: [0, 0, 0, 0],
  });
  function valid(s) {
    const a = s.company;
    if (
      !a ||
      a.version !== 1 ||
      !ok(a.formation, 3) ||
      s.party < orders[a.formation].level ||
      !list(a.active, 3, 5) ||
      !list(a.rank, 6, topRank) ||
      !list(a.trait, 6, 1) ||
      !list(a.pennants, 4, topBanner) ||
      !Number.isInteger(a.banner) ||
      !ok(a.banner + 1, 4) ||
      !list(a.loot, 4) ||
      !list(a.wins, 4) ||
      !list(a.claimed, 4, goals.length)
    )
      return false;
    if (a.banner >= 0 && !a.pennants[a.banner]) return false;
    if (a.active.some((id, i) => id % 3 !== i || !a.rank[id])) return false;
    if (
      a.rank.some(
        (n, i) =>
          (!n && i < 3) ||
          (n < dress[i % 3] && a.trait[i]) ||
          (n > (i < 3 ? 1 : 0) && s.party < unlock[i % 3]),
      )
    )
      return false;
    if (a.claimed.some((n, i) => n && a.wins[i] < goals[n - 1])) return false;
    if (a.wins.some((n) => n > s.laps)) return false;
    if (a.weave !== undefined && !validWeave(s)) return false;
    if (a.drill !== undefined && a.drill !== 1 && a.drill !== 2) return false;
    return itinerary.valid(s);
  }
  const line = (s) => s.company.active.filter((_, i) => s.party >= unlock[i]);
  // One regiment, one badge. A hall bearing an explicit device outranks
  // an undecorated hall. Equal-level ties use the same stable plot order
  // as a district supplier, independent of the order in the save.
  function headquarters(s) {
    /** @type {{site:number, level:number, joinery?:number[]} | null} */
    let post = null;
    for (const b of s.buildings ?? []) {
      if (b.type !== 6) continue;
      const marked = !!b.joinery?.[3];
      if (
        !post ||
        (marked !== !!post.joinery?.[3]
          ? marked
          : b.level > post.level || (b.level === post.level && b.site < post.site))
      )
        post = b;
    }
    return post;
  }
  // Bits 0..1 select the enamel and bits 2..3 its metal. This small
  // impression can travel in a dispatch without copying buildings.
  function badge(s) {
    const arms = headquarters(s)?.joinery;
    return arms?.[3] ? arms[3] + 4 * arms[4] : 0;
  }
  // The city loom works each pair of borders once, either direction.
  // Store the paid recipes separately from the four reusable settings.
  // Each setting lends 1..4 of its own studs to a second pennant, never
  // the second pennant's *setting*. A reciprocal pair cannot make a cycle.
  const pairs = [
    [0, 1],
    [0, 2],
    [0, 3],
    [1, 2],
    [1, 3],
    [2, 3],
  ];
  const pairBit = (i, j) => {
    const k = pairs.findIndex(([first, last]) => first === Math.min(i, j) && last === Math.max(i, j));
    return k < 0 ? 0 : 1 << k;
  };
  const tie = (j, n) => (ok(j, 3) && ok(n, topBanner - 1) && n > 0 ? j * 4 + n : -1);
  const fitting = (a, i = a.banner, code = a.weave?.ties[i] ?? 0) => {
    if (!ok(i, 3) || !ok(code, 16)) return null;
    const other = code ? Math.floor((code - 1) / 4) : -1;
    if (other === i) return null;
    const share = code ? code - other * 4 : 0;
    const total = a.pennants[i],
      rank = total - share;
    // Both renderers split the hanging silk at the same point on a 24-panel grid.
    const seam = share && total ? Math.round((5 * (rank - share)) / total) : 0;
    return { id: i, total, code, rank, other, share, seam };
  };
  const permitted = (a, p) => p && p.rank > 0 && (!p.share || p.share <= a.pennants[p.other]);
  const known = (a, i, j) => !!(a.weave?.pairs & pairBit(i, j));
  function validWeave(s) {
    const a = s.company,
      w = a.weave;
    // Staff may have moved on or the building may have been demolished.
    // The pattern was paid for once in a city with an open market.
    if (!s.civic?.open || !w || !ok(w.pairs, 63) || !w.pairs || !Array.isArray(w.ties) || w.ties.length !== 4)
      return false;
    for (const [index, [i, j]] of pairs.entries()) {
      if (!(w.pairs & (1 << index))) continue;
      if (!a.pennants[i] || !a.pennants[j] || Math.max(a.pennants[i], a.pennants[j]) < 2) return false;
    }
    for (let i = 0; i < 4; i++) {
      const code = w.ties[i];
      if (code === 0) continue;
      const p = fitting(a, i, code);
      if (!ok(code, 16) || !p || !permitted(a, p) || !known(a, i, p.other)) return false;
    }
    return true;
  }
  function inscription(a, i = a.banner, code = a.weave?.ties[i] ?? 0) {
    const p = fitting(a, i, code);
    if (!p || !permitted(a, p)) return "";
    const piece = (id, n) => banners[id].key + " " + n + " · " + effect(id, n);
    return p.share
      ? piece(i, p.rank) + "　" + piece(p.other, p.share)
      : banners[i].name + "　" + p.rank + " 阶　" + effect(i, p.rank);
  }
  function effect(i, n) {
    if (!ok(i, 3) || !ok(n, topBanner) || !n) return "";
    const label = {
      vital: ["生命", ""],
      armor: ["护甲", ""],
      steel: ["物伤", "%"],
      force: ["破防", "%"],
      magic: ["法伤", "%"],
      pierce: ["穿透", "%"],
      resist: ["全抗", "%"],
      regen: ["秒回", ""],
    };
    return Object.entries(banners[i].stats(n))
      .map(([k, v]) => label[k][0] + " +" + v + label[k][1])
      .join("、");
  }
  const borderFee = { cloth: 3, loot: 4 };
  function loom(s, i, code) {
    if (!ok(i, 3) || !ok(code, 16)) return null;
    const a = s.company,
      p = fitting(a, i, code);
    if (!p) return null;
    const old = a.weave?.ties[i] ?? 0;
    const paid = !code || known(a, i, p.other);
    const stamp = [i, code, p.total, a.pennants[p.other] ?? 0, old, +paid].join(".");
    let reason = "",
      source = -1,
      flax = false;
    if (old === code) reason = "当前配色";
    else if (p.rank < 1) reason = "主旗至少留一钉";
    else if (p.share > a.pennants[p.other])
      reason = a.pennants[p.other] ? "副旗阶数不足" : "先缝制" + banners[p.other].name;
    else if (!paid) {
      const civic = typeof module !== "undefined" ? require("./civic") : FrostCivic;
      if (!s.civic.open) reason = "先在霜港开市";
      else if (!s.buildings.some((b) => b.type === 12)) reason = "先建造织造坊";
      else if (!civic.roster(s).level(12)) reason = "织造坊需开工";
      else if (s.civic.goods[3] < borderFee.cloth) {
        reason = "布匹不足";
        // The mill uses two bundles per shift. Send a party for flax
        // only when the mill is staffed and short of its actual input.
        if (s.civic.goods[2] < 2) {
          source = 0;
          flax = true;
        }
      } else if (a.loot[i] < borderFee.loot) {
        reason = names[i] + "不足";
        source = i;
      } else if (a.loot[p.other] < borderFee.loot) {
        reason = names[p.other] + "不足";
        source = p.other;
      }
    }
    return { ...p, stamp, paid, reason, source, flax, ready: !reason };
  }
  function stitch(g, i, code, stamp) {
    if (!g.town) return false;
    const s = g.s,
      a = s.company,
      p = loom(s, i, code);
    if (!p?.ready || stamp !== p.stamp) return false;
    const route = s.tide.sailing ? 3 : s.route;
    const speed = attuned(s, route);
    let mask = a.weave?.pairs ?? 0;
    const ties = a.weave?.ties.slice() ?? [0, 0, 0, 0];
    if (!p.paid) {
      mask |= pairBit(i, p.other);
      s.civic.goods[3] -= borderFee.cloth;
      a.loot[i] -= borderFee.loot;
      a.loot[p.other] -= borderFee.loot;
    }
    ties[i] = code;
    a.weave = { pairs: mask, ties };
    if (i === a.banner) {
      if (speed !== attuned(s, route)) s.tick = 0;
      g.home();
    }
    return true;
  }
  const bonus = (s) => {
    const a = s.company;
    if (a.banner < 0) return null;
    if (!a.weave?.ties[a.banner]) return banners[a.banner].stats(a.pennants[a.banner]);
    // Banner families have disjoint attributes. Total ranks remain
    // exactly the number produced on the currently equipped main flag.
    const p = fitting(a);
    if (!p) return null;
    const { id, rank, other, share } = p;
    return { ...banners[id].stats(rank), ...banners[other].stats(share) };
  };
  const attuned = (s, i) => {
    const a = s.company;
    if (!a.weave?.ties[a.banner]) return i === a.banner ? a.pennants[i] : 0;
    const p = fitting(a);
    if (!p) return 0;
    return i === p.id ? p.rank : i === p.other ? p.share : 0;
  };
  const skill = (s, id) => (s.company.rank[id] >= dress[id % 3] ? s.company.trait[id] : -1);
  function measure(s, route) {
    const a = s.company,
      actors = line(s),
      stats = [0, 0, 0, 0, 0];
    let speed = [0, 22, -12, -10][a.formation],
      captain = [2, 1, 2, 6][a.formation],
      extra = a.formation === 3 ? 2 : 0;
    if (a.formation === 1) stats[4] -= 2;
    if (a.formation === 2) stats[0] = stats[1] = stats[4] = 3;
    for (const id of actors) {
      const tier = a.rank[id],
        t = skill(s, id);
      const rank = tier - (id < 3 ? 1 : 0);
      if (party[id].origin === route && rank > 0) speed += 4;
      switch (id) {
        case 0:
          speed += rank * 2 + (t === 0 ? 9 : 0);
          if (t === 1) captain += 2;
          break;
        case 1:
          stats[0] += rank;
          if (t === 0) speed += 8;
          if (t === 1) extra += 2;
          break;
        case 2:
          stats[2] += Math.floor(tier / 2);
          if (t === 0) speed += 8;
          if (t === 1) captain += 3;
          break;
        case 3:
          stats[4] += 2 * rank;
          speed -= 6;
          if (t === 0) extra += 3;
          if (t === 1) {
            stats[0] += 3;
            stats[1] += 3;
          }
          break;
        case 4:
          stats[1] += rank + (t === 1 ? 4 : 0);
          captain++;
          if (t === 0) speed += 8;
          break;
        case 5:
          speed += rank;
          captain += 2 + (t === 0 ? 3 : 0);
          if (t === 1) stats[4] += 6;
          break;
      }
    }
    const links = bonds.map(({ pair }, i) =>
      pair.every((k) => actors.includes(k) && (i !== 0 || a.rank[k] > 1)),
    );
    if (links[0]) speed += 6;
    if (links[1]) stats[1] += 2;
    if (links[2]) stats[2]++;
    if (links[3]) speed += 7;
    if (links[4]) captain += 2;
    if (links[5]) {
      stats[0] += 2;
      stats[4] += 2;
    }
    speed += attuned(s, route) * 2 + neighbors.benefit(s, 5);
    return { speed, stats, captain, extra, links };
  }
  const supply = (a, route, n, leaders, bonus) => {
    const gross = n + leaders * bonus.captain;
    return Math.max(0, Math.min(gross, MAX - a.loot[route]));
  };
  // The fifth fight carries its leader bonus across a change of route.
  // A preview may never reserve a unit or advance the itinerary.
  function parcel(s, route) {
    if (s.paused) return null;
    const leader = s.laps % 5 === 4;
    return supply(s.company, route, 1, +leader, leader ? measure(s, route) : { captain: 0 });
  }
  function receive(s, route, n, count) {
    const a = s.company;
    neighbors.record(s, "route" + route, n);
    a.wins[route] = award(a.wins[route], n);
    a.loot[route] = award(a.loot[route], count);
  }
  function contract(s, i) {
    const a = s.company;
    if (!ok(i, 3)) return null;
    const k = a.claimed[i],
      aim = goals[k];
    if (!aim) return null;
    const prize = names.map((_, j) => (j === i ? 2 : 1) * (k + 1) * 4);
    return { k, aim, prize, ready: a.wins[i] >= aim };
  }
  function claim(g, i, stage) {
    const m = contract(g.s, i),
      a = g.s.company;
    if (!g.town || !m?.ready || stage !== m.k || a.loot.some((n, j) => n + m.prize[j] > MAX)) return false;
    a.claimed[i]++;
    m.prize.forEach((n, j) => (a.loot[j] += n));
    return true;
  }
  function quote(s, kind, id) {
    const pennant = kind === "banner";
    if ((!pennant && kind !== "member") || !ok(id, pennant ? 3 : 5)) return null;
    const a = s.company,
      lvl = pennant ? a.pennants[id] : a.rank[id];
    if (lvl >= (pennant ? topBanner : topRank)) return null;
    const focus = pennant ? id : party[id].origin;
    const price = names.map((_, i) => {
      if (pennant) return i === focus ? [15, 60, 175, 450, 900][lvl] : [0, 8, 25, 60, 125][lvl];
      return i === focus ? [6, 8, 15, 27, 48, 85, 155, 280][lvl] : [0, 0, 2, 4, 8, 12, 24, 50][lvl];
    });
    const need = pennant ? 1 : unlock[id % 3],
      afford = price.every((n, i) => n <= a.loot[i]);
    return { price, lvl, need, afford, ready: afford && s.party >= need };
  }
  function train(g, kind, id, expected) {
    const a = g.s.company,
      plan = quote(g.s, kind, id);
    if (!g.town || !plan?.ready || expected !== plan.lvl) return false;
    plan.price.forEach((n, i) => (a.loot[i] -= n));
    if (kind === "banner") {
      a.pennants[id]++;
      if (a.banner === id) g.home();
    } else {
      a.rank[id]++;
      if (line(g.s).includes(id)) g.s.tick = 0;
    }
    return true;
  }
  function choose(g, field, id, val = 0) {
    const s = g.s,
      a = s.company;
    if (!g.town) return false;
    if (field === "formation") {
      if (!ok(id, 3) || a.formation === id || s.party < orders[id].level) return false;
      a.formation = id;
    } else if (field === "active") {
      if (!ok(id, 5) || s.party < unlock[id % 3] || !a.rank[id] || a.active[id % 3] === id) return false;
      a.active[id % 3] = id;
    } else if (field === "trait") {
      if (!ok(id, 5) || !ok(val, 1) || a.trait[id] === val || skill(s, id) < 0) return false;
      a.trait[id] = val;
      if (!line(s).includes(id)) return true;
    } else if (field === "banner") {
      if (!Number.isInteger(id) || !ok(id + 1, 4) || a.banner === id || (id >= 0 && !a.pennants[id]))
        return false;
      a.banner = id;
      g.home();
    } else return false;
    s.tick = 0;
    return true;
  }
  // Time in beats rather than frames. Three exchanges precede a finisher.
  // Strikes always sort by actual contact, not by projectile release.
  function encounter(s, route) {
    const a = s.company,
      m = measure(s, route),
      boss = s.laps % 5 === 4,
      actors = line(s);
    const turns = 4,
      hits =
        /** @type {{id:number,lane:number,turn:number,at:number,launch:number,crit:boolean,finish:boolean,amount:number}[]} */ ([]);
    const phase = [0.34, 0.62, 0.86],
      bonus = a.formation;
    const seed = (s.laps * 13 + route * 7) % 101;
    const foes = [
      ["游魂斥候", "杉冠巨灵"],
      ["熔窟矿卫", "铸心魔将"],
      ["星殿镰使", "霜晶大祭司"],
      ["潮翼幼龙", "深海翼龙"],
    ];
    let health = 0;
    for (let turn = 0; turn < turns; turn++) {
      for (const [lane, id] of actors.entries()) {
        if (lane === 2 && id === 5 && turn % 2) continue;
        const finish = turn === turns - 1 && lane === 0;
        const at = turn + (finish ? 0.713 : phase[lane]) - (lane !== 0 && turn === turns - 1 ? 0.32 : 0);
        const duration = [0, 0.283, 0.349, 0, 0.102, 0.325][id];
        const crit = (seed + turn * 37 + id * 7) % 7 === 0 || (bonus === 3 && boss && turn === 2);
        const base = 25 + s.party * 4 + (a.rank[id] - 1) * 6;
        const amount = Math.round(
          base *
            [1, 0.73, 0.85, 1.12, 1.09, 0.82][id] *
            (crit ? 1.65 : 1) *
            (finish ? 1.83 : 1) *
            (id === 5 ? 1.76 : 1) *
            (boss ? 1.14 : 1),
        );
        hits.push({ id, lane, turn, at, launch: at - duration, crit, finish, amount });
        health += amount;
      }
    }
    hits.sort((a, b) => a.at - b.at);
    const counters = boss ? [0.95, 1.95, 2.93] : [1.04, 2.96];
    const guard = actors[0] === 3 || bonus === 2;
    const bounty = 1 + (boss ? m.captain : 0);
    return {
      health,
      hits,
      actors,
      counters,
      guard,
      bounty,
      boss,
      name: foes[route][+boss],
      orders: orders[bonus],
    };
  }
  return {
    party,
    orders,
    lanes,
    unlock,
    bonds,
    banners,
    goals,
    topRank,
    topBanner,
    itinerary,
    // A preview of the real deposit, including a partly full last stack.
    credit: (stock, gross) => Math.min(gross, Math.max(0, MAX - stock)),
    names,
    colors,
    seals,
    initial,
    valid,
    line,
    headquarters,
    badge,
    bonus,
    tie,
    fitting,
    attuned,
    loom,
    stitch,
    borderFee,
    effect,
    inscription,
    skill,
    measure,
    supply,
    parcel,
    receive,
    contract,
    claim,
    quote,
    train,
    choose,
    encounter,
  };
})();
if (typeof module !== "undefined") module.exports = FrostCompany;
