"use strict";
// Harbor records. A run in progress, its generated geometry, combat and
// clock are never serialized. The only exception is an earned gangway.
const FrostSeaway = (() => {
  const C = typeof module !== "undefined" ? require("./company") : FrostCompany;
  const calls = [
    {
      name: "费恩",
      role: "索手",
      skill: "林卫飞索",
      hero: 1,
      note: "十秒内远拉落水者、物资和漂瓶，绞索缠住附近敌船。",
    },
    {
      name: "索娅",
      role: "炮师",
      skill: "破阵重炮",
      hero: 4,
      note: "向最近的敌舰或绞机齐射，溅射周围目标。",
    },
    {
      name: "伊芙",
      role: "瞭望员",
      skill: "凝霜时刻",
      hero: 2,
      note: "八秒内海上敌火、浮冰与风暴放慢七成。",
    },
    {
      name: "巴伦",
      role: "船医",
      skill: "海潮祷歌",
      hero: 5,
      note: "同时修补本船与护送船三成耐久，短暂抵御伤害。",
    },
  ];
  const heads = [
    {
      name: "老铜铃",
      unlock: -1,
      title: "听潮",
      cost: [0, 0, 0, 0, 0],
      note: "用旧船钟领航。鸣钟反弹炮弹，震开水雷和薄冰。",
    },
    {
      name: "银鹿",
      unlock: 1,
      title: "逐风",
      cost: [54, 32, 3, 1, 45],
      note: "疾帆多持续一秒，松帆时转舵更快。",
    },
    {
      name: "赤砧",
      unlock: 3,
      title: "铸火",
      cost: [95, 70, 6, 2, 80],
      note: "每第三炮换成炽弹，威力翻倍并引燃附近的目标。",
    },
    {
      name: "鲸骨",
      unlock: 5,
      title: "同舟",
      cost: [162, 98, 12, 3, 135],
      note: "鸣钟范围扩大四分之一。挡下炮火可以修复两艘船。",
    },
  ];
  const ranks = ["和风", "逆浪", "极夜"];
  const routes = [
    {
      name: "第七艘船",
      sea: "霜港外湾",
      weather: "日蚀",
      task: "沿着烟柱救起三名水手，把他们带回灯塔。",
      tale: "三十天前，送行的人都回家了。你驾着引航艇落在队尾，亲眼看见第七艘船的影子追上了船头。",
      end: "暮色里抛来的第三根缆绳上，系着一只小小的铁锚。落水的孩子咳着说，船长还没上来。",
      seconds: [63, 52, 47],
    },
    {
      name: "雾中回信",
      sea: "松脂群岛",
      weather: "浓雾",
      task: "靠近三座雾钟，鸣钟应答，找到漂失的邮差。",
      tale: "林卫送来半张湿信纸。落款是霍岑，七艘船中最老的船长。另一半还在替他送信的人手里。",
      end: "邮差捂着那半张信纸。『别来救我。把阿弥带回去，让他等到春天。』剑鞘上的小铁锚忽然沉了几分。",
      seconds: [56, 47, 39],
    },
    {
      name: "断链",
      sea: "炉湾水道",
      weather: "落烬",
      task: "击毁封港绞机，穿过两道铁索，击沉守门炮艇。",
      tale: "烧得通红的铁链封住了炉湾。有人提着灯从岸上朝你打了两次暗号，灯马上就灭了。",
      end: "绞机旁散落着一叠工钱条。背面只写了一个日子。六年以前的今天，霍岑从火里捞起一个小铸工。",
      seconds: [59, 48, 41],
    },
    {
      name: "一线寒光",
      sea: "银汐浮冰",
      weather: "极光",
      task: "趁浪隙接近被冻住的探灯，用船钟震开冰层。",
      tale: "你循着海图背面的刻痕向北。灯光从冰下照出来，照见一条正被潮水揉碎的路。",
      end: "灯筒里卷着炮长瑟尔的草图。图上每一座浮冰下面都画了一桅船帆。第七艘旁边画的是一把折锚。",
      seconds: [65, 54, 45],
    },
    {
      name: "破潮",
      sea: "龙脊洋流",
      weather: "雷暴",
      task: "依次穿过六对浮标。利用顺流疾行，避开雷击。",
      tale: "覆潮海龙掀开的海底峡谷里，六段水流正在倒灌。阿弥会背的那首儿歌，原来是引航的口诀。",
      end: "『急浪时，放短桨。逆风时，转半帆。』阿弥一字一字唱完。船钟的余音沿着龙脊传进了北海。",
      seconds: [58, 47, 40],
    },
    {
      name: "左舷来风",
      sea: "商队长滩",
      weather: "晚霞",
      task: "护送运粮船抵达北岸。贴近友船鸣钟，可帮它修补船壳。",
      tale: "柏德把半年的干粮装上了『松果号』。走到码头尽头，他又折回来，往最上头放了一罐腌李子。",
      end: "『松果号』的舱底传来敲击声。藏在麻袋里的阿弥一手举着腌李子，一手指向远处那艘没有旗子的船。",
      seconds: [0, 0, 0],
    },
    {
      name: "冻洋上的白旗",
      sea: "长夜尽头",
      weather: "霜月",
      task: "摧毁沉锚号的舷炮，靠船登舰，直面沉锚伯。",
      tale: "清晨已经回到霜港。霍岑仍守在冰线外。两声短哨，沉锚号换了开火的船舷。阿弥说，他听不见我们的船钟。",
      end: "桅顶升起了白旗。阿弥用铁锚敲起船钟。第一声，霍岑抬起头。第二声，他伸出一只完好的手，接过了那罐腌李子。",
      seconds: [83, 69, 58],
    },
  ];
  const last = routes.length - 1;
  const cap = 999999999;
  const int = (v, n = cap) => Number.isInteger(v) && v >= 0 && v <= n;
  const index = (i) => int(i, last);
  const tier = (r) => int(r, 3) && r > 0;
  const matrix = () => routes.map(() => [0, 0, 0]);
  /** @typedef {{rank:number,ticks:number,bottles:number,hull:number,deflected:number}} Mooring */
  function initial() {
    return {
      version: 1,
      wins: matrix(),
      best: matrix(),
      marks: matrix(),
      built: 0,
      proa: 0,
      escort: [0, 0, 0],
      moored: /** @type {Mooring|null} */ (null),
    };
  }
  function wake(q) {
    return q.wins.reduce((n, row) => n + Number(!!row[0]), 0);
  }
  function traces(s) {
    const n = s.pilot ? wake(s.pilot) : 0;
    return n
      ? {
          wake: n,
          flag: s.saga.ship ? s.saga.flag : 2,
          route: s.tide.sailing ? 3 : s.route,
          proa: s.pilot.proa,
        }
      : null;
  }
  function crew(s) {
    const route = s.tide.sailing ? 3 : s.route;
    const pair = C.line(s).includes(calls[route].hero);
    return { route, pair, call: calls[route], cooldown: pair ? 19 : 24 };
  }
  function need(s, i, r = 1) {
    if (!index(i) || !tier(r)) return "航线未标";
    if (i && !s.pilot.wins[i - 1][0]) return "先完成「" + routes[i - 1].name + "」";
    if (i && i <= 3 && !s.wins[i - 1]) return "先通关" + ["暮林遗迹", "燎骨熔炉", "永夜王庭"][i - 1];
    if (i === 4 && !s.tide.kills) return "先击败沉潮海堤的覆潮海龙";
    if (i === 5 && !s.saga.ship) return "在东岸船坞造一艘巡帆艇";
    if (i === last && !s.saga.ending) return "先在海图完成归航之夜";
    if (r > 1 && !s.pilot.wins[i][r - 2]) return "先完成本航段的" + ranks[r - 2] + "阶";
    return "";
  }
  const can = (s, i, r = 1) => !need(s, i, r);
  const known = (q, id) => int(id, 3) && (!id || !!(q.built & (1 << (id - 1))));
  const design = (s, id) => int(id, 3) && (!id || !!(s.saga.ship && s.pilot.wins[heads[id].unlock][0]));
  const safe = [75, 85, 95];
  const award = (ticks, bottles, i, r, escort = 0) => {
    const gold = i === 5 ? escort >= safe[r - 1] : ticks <= routes[i].seconds[r - 1] * 60;
    return 1 | (bottles === 2 ? 2 : 0) | (gold ? 4 : 0);
  };
  const ribbon = (i, r) =>
    i === 5 ? "友船耐久 ≥ " + safe[r - 1] + "%" : routes[i].seconds[r - 1] + " 秒内完成";
  const stars = (v) => (v & 1) + ((v >> 1) & 1) + ((v >> 2) & 1);
  const tally = (q) => q.marks.reduce((n, row) => n + row.reduce((a, v) => a + stars(v), 0), 0);
  // Marks accumulate across successful crossings. The timed stamp must
  // always agree with the actual fastest crossing, down to one helm tick.
  function valid(s) {
    const q = s.pilot;
    if (
      !q ||
      q.version !== 1 ||
      Object.keys(q).length !== 8 ||
      !Array.isArray(q.escort) ||
      q.escort.length !== 3 ||
      !int(q.built, 7) ||
      !known(q, q.proa)
    )
      return false;
    if (![q.wins, q.best, q.marks].every((m) => Array.isArray(m) && m.length === routes.length)) return false;
    for (let i = 0; i <= last; i++) {
      if (![q.wins, q.best, q.marks].every((m) => Array.isArray(m[i]) && m[i].length === 3)) return false;
      for (let k = 0; k < 3; k++) {
        const wins = q.wins[i][k],
          t = q.best[i][k],
          medal = q.marks[i][k];
        if (i === 5 && (!int(q.escort[k], 100) || !!wins !== !!q.escort[k])) return false;
        if (!int(wins) || !int(t) || !int(medal, 7)) return false;
        if (!wins) {
          if (t || medal) return false;
        } else if (t < 60 || !can(s, i, k + 1) || award(t, 0, i, k + 1, q.escort[k]) !== (medal & 5))
          return false;
      }
    }
    for (let id = 1; id <= 3; id++) if (known(q, id) && !design(s, id)) return false;
    const m = q.moored;
    return (
      m === null ||
      !!(
        m &&
        Object.keys(m).length === 5 &&
        can(s, last, m.rank) &&
        int(m.rank, 3) &&
        m.rank > 0 &&
        int(m.ticks) &&
        m.ticks >= 60 &&
        int(m.bottles, 2) &&
        int(m.hull, 100) &&
        m.hull > 0 &&
        int(m.deflected, m.ticks)
      )
    );
  }
  function fit(g, id) {
    const s = g.s,
      q = s.pilot;
    if (!g.town || g.result || !design(s, id) || id === q.proa) return false;
    if (!known(q, id)) {
      if (!g.spend(heads[id].cost)) return false;
      q.built |= 1 << (id - 1);
    }
    q.proa = id;
    return true;
  }

  function credit(g, i, m) {
    const q = g.s.pilot,
      k = m.rank - 1,
      row = q.wins[i],
      first = !row[k],
      best = q.best[i][k];
    const medal = award(m.ticks, m.bottles, i, m.rank, m.escort),
      plus = medal & ~q.marks[i][k];
    const before = tally(q);
    if (i === 5) q.escort[k] = Math.max(q.escort[k], m.escort);
    q.marks[i][k] |= medal;
    row[k] = Math.min(cap, row[k] + 1);
    q.best[i][k] = Math.min(best || cap, m.ticks);
    const pay = [
      (i + 1) * 2 + m.rank * 2,
      i + 2 + m.rank * 2,
      first ? m.rank : 0,
      first && i > 0 ? m.rank : 0,
      6 + i * 4 + stars(plus) * 9 + m.rank * 3,
    ];
    const stock = g.s.stock.slice();
    g.gain(pay);
    return {
      ...m,
      chapter: i,
      first,
      best,
      medal,
      plus,
      before,
      total: tally(q),
      pay: stock.map((n, id) => g.s.stock[id] - n),
    };
  }
  // The gangway is a one-slot resume point, not an additional reward.
  // Resuming, losing or leaving a boarding fight keeps the point intact.
  function dock(g, run) {
    const s = g.s,
      { rank, chapter: i, ticks, boat } = run;
    if (
      !g.town ||
      g.result ||
      !run.won ||
      run.paid ||
      run.failed ||
      run.source !== s.pilot ||
      !can(s, i, rank) ||
      ticks < 60 ||
      !int(ticks) ||
      boat.hp <= 0 ||
      (i === last && s.pilot.moored)
    )
      return null;
    const m = {
      rank,
      ticks,
      bottles: run.bottles,
      hull: Math.ceil((100 * boat.hp) / boat.max),
      deflected: run.deflected,
    };
    if (i === 5) Object.assign(m, { escort: Math.ceil((100 * run.escort.hp) / run.escort.max) });
    run.paid = true;
    if (i === last) {
      s.pilot.moored = m;
      return { chapter: i, moored: true, ...m };
    }
    return { moored: false, ...credit(g, i, m) };
  }
  function finish(g) {
    const q = g.s.pilot,
      b = g.boarding,
      m = q.moored;
    if (g.town || !m || m.rank !== g.rank || !b?.finished || !b.retreat || !(b.captain?.hp<=0) || !(b.gunner?.hp<=0) || b.granted || b.failed || !can(g.s, last, g.rank))
      return null;
    b.granted = true;
    q.moored = null;
    return credit(g, last, m);
  }
  function release(g) {
    if (!g.town || g.result || !g.s.pilot.moored) return false;
    g.s.pilot.moored = null;
    return true;
  }
  return {
    calls,
    heads,
    ranks,
    routes,
    last,
    initial,
    wake,
    traces,
    crew,
    need,
    can,
    known,
    design,
    award,
    ribbon,
    safe,
    stars,
    tally,
    valid,
    fit,
    dock,
    finish,
    release,
  };
})();
if (typeof module !== "undefined") module.exports = FrostSeaway;
