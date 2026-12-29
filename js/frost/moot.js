"use strict";
// One mainline hunt lasts three waves. Only the hunter's ledger is persistent.
// Drafting, scouting and examining wares do not roll or advance combat RNG.
const FrostMoot = (() => {
  const A = typeof module !== "undefined" ? require("./arsenal") : FrostArsenal;
  const Flagstaff = typeof module !== "undefined" ? require("./flagstaff") : FrostFlagstaff;
  const K = typeof module !== "undefined" ? require("./kits") : FrostKits;
  const P = typeof module !== "undefined" ? require("./pennants") : FrostPennants;
  const Clock = typeof module !== "undefined" ? require("./pacesetter") : FrostPacesetter;
  const { min, max, floor } = Math;
  const cap = 9999;
  const colors = ["#ff955d", "#78e1ff", "#ceabff", "#ffe49a"];
  const standards = [
    {
      name: "烈火",
      act: "焚地",
      recall: "引爆",
      hint: "把敌人引进旗阵，看准时机收旗引爆。",
      detail: "掷旗点燃周围地面，每半秒灼烧一次。手动收旗，烈焰向外炸开。",
    },
    {
      name: "霜潮",
      act: "冰封",
      recall: "愈伤",
      hint: "落旗冻敌，进圈收旗为自己疗伤。",
      detail: "落旗冻住小怪，旗阵周期放出寒潮。站在阵中收旗，恢复 12% 生命和 20 魔力。",
    },
    {
      name: "惊雷",
      act: "布线",
      recall: "落雷",
      hint: "横移扫过敌阵，收旗劈中沿线的敌人。",
      detail: "闪电在你和旗杆之间来回穿行。拉长雷线再收旗，沿线伤害更高。",
    },
  ];
  const aid = ["落点追加箭雨", "获得一层护盾", "束缚附近小怪"];
  const arts = [
    ["陨火", "落旗", "旗杆落地后，一颗火陨石砸向旗阵中心。"],
    ["焰刃", "第三击", "普攻第三段命中时，炽热刀风扫过目标身侧。"],
    ["燎原", "疾步", "沿途留下火径，追来的敌人持续受伤。"],
    ["火山", "收旗", "在原地引发一次喷发。立旗越久，喷发越猛烈。"],
    ["涌泉", "落旗", "立即恢复 18 魔力。在旗阵内每秒恢复 3% 生命。"],
    ["棱盾", "架挡", "成功架挡来袭时，向身边射出一圈冰棱。"],
    ["寒影", "疾步", "留下一道冰影，片刻后炸开并冻住附近小怪。"],
    ["雪隼", "施法", "战技击中时，雪隼追袭目标，在落点爆开冰花。"],
    ["跃电", "落旗", "闪电从旗上跃向附近最多三名敌人。"],
    ["回镰", "收旗", "一柄雷镰沿着旗帜返回的路径切过敌人。"],
    ["霹雳", "第三击", "普攻第三段命中时，天雷追击生命最多的敌人。"],
    ["折光", "施法", "战技命中的地方会再发生一次雷暴。"],
  ].map(([name, when, info], id) => ({ id, name, when, info, school: floor(id / 4) }));
  const bonds = [
    { name: "赤焰", info: "掷旗后同时在脚下点燃第二片火场。" },
    { name: "凝霜", info: "掷旗时获得护盾，主动收旗时再冻住身边小怪。" },
    { name: "逐电", info: "落旗和手动收旗都会追击距离最近的敌人。" },
    { name: "三色", info: "手动收旗时三色齐发，焚地、冰封并落雷。" },
  ];
  const empty = () => [0, 0, 0];
  const initial = () => ({
    version: 1,
    wins: empty(),
    best: empty(),
    high: empty(),
    trials: empty(),
    colors: empty(),
    marks: 0,
    learned: 0,
    letters: 0,
    reserve: /** @type {null|{seed:number,zone:number,rank:number,hard:boolean,flags:number}} */ (null),
    market: /** @type {null|{seed:number,zone:number,rank:number,hard:boolean,flags:number}} */ (null),
  });
  const nat = (n, hi) => Number.isInteger(n) && n >= 0 && n <= hi;
  const trio = (v) => Array.isArray(v) && v.length === 3;
  const bits = (n) => n.toString(2).split("1").length - 1;
  const has = (s, id) => nat(id, arts.length - 1) && !!(s.moot.learned & (1 << id));
  function valid(s) {
    const m = s?.moot;
    if (
      !m ||
      m.version !== 1 ||
      Object.keys(m).length !== 11 ||
      !nat(m.letters, letters) ||
      !nat(m.marks, cap) ||
      !nat(m.learned, (1 << arts.length) - 1) ||
      ![m.wins, m.best, m.high, m.trials, m.colors].every(trio)
    )
      return false;
    let total = 0,
      possible = 0;
    for (let i = 0; i < 3; i++) {
      const n = m.wins[i];
      if (
        !nat(n, s.wins[i]) ||
        !nat(m.best[i], n ? 3 : 0) ||
        !nat(m.high[i], min(s.wins[i], s.best)) ||
        !!n !== !!m.high[i] ||
        !nat(m.trials[i], n > 1 ? m.high[i] : 0) ||
        !nat(m.colors[i], n ? 7 : 0) ||
        !!m.colors[i] !== !!n ||
        (n < 3 && bits(m.colors[i]) > n)
      )
        return false;
      total += n;
      // First clear is always a standard hunt. Bonus flags and later
      // trials cannot pay more than this region’s recorded best.
      possible += n * (1 + m.best[i]) + (m.trials[i] ? n - 1 : 0);
    }
    const cape = Array.isArray(s.gale?.wins) ? s.gale.wins : empty();
    const capMarks =
      possible +
      cape.reduce((n, w, i) => {
        const best = s.gale?.best?.[i];
        return n + (nat(w, 1e9) && nat(best, 3) ? w * (2 + i + best) : 0);
      }, 0);
    if (m.letters && (!total || !(s.flagstaff?.level >= m.letters))) return false;
    if (m.letters >= 2 && (!(s.roost?.wins?.[0] > 0) || m.wins.filter(Boolean).length < 2)) return false;
    if (
      m.letters === 3 &&
      (!(s.gale?.wins?.[0] > 0) ||
        !Array.isArray(s.roost.stars) ||
        s.roost.stars.filter((x) => nat(x, 3)).reduce((n, x) => n + x, 0) < 6)
    )
      return false;
    if (
      m.marks > capMarks + [0, 1, 3, 3][m.letters] ||
      bits(m.learned) < (total ? 2 : 0) ||
      bits(m.learned) > 2 * total
    )
      return false;
    const validLot = (a) =>
      a === null ||
      !!(
        a &&
        Object.keys(a).length === 5 &&
        nat(a.zone, 2) &&
        nat(a.seed, 0xffffffff) &&
        nat(a.rank, m.high[a.zone]) &&
        a.rank > 0 &&
        typeof a.hard === "boolean" &&
        (!a.hard || m.trials[a.zone] >= a.rank) &&
        nat(a.flags, m.best[a.zone]) &&
        (m.wins[a.zone] > 1 || (a.flags === m.best[a.zone] && a.rank === m.high[a.zone]))
      );
    if (!validLot(m.market) || !validLot(m.reserve)) return false;
    if (m.market && m.reserve && m.market.zone === m.reserve.zone) {
      const z = m.market.zone;
      // If both receipts are from this region and there were only
      // two victories, the older one must have unlocked trials.
      if (
        m.wins[z] < 2 ||
        (m.wins[z] === 2 &&
          (m.reserve.hard ||
            Math.max(m.reserve.rank, m.market.rank) !== m.high[z] ||
            Math.max(m.reserve.flags, m.market.flags) !== m.best[z] ||
            (m.market.hard ? m.market.rank : 0) !== m.trials[z]))
      )
        return false;
    }
    return true;
  }
  // Private lanes for choices and loot. Looking at a different item or
  // changing how often the page is painted cannot change the next pick.
  function dice(seed) {
    let n = seed >>> 0;
    return (limit) => {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      return floor((n / 4294967296) * limit);
    };
  }
  const count = (m) => m.score.filter(Boolean).length;
  const allowance = (m) => 1 + count(m) + Number(m.hard);
  const request = (g, z, r, standard, hard, keep) =>
    g.town &&
    !g.result &&
    nat(z, 2) &&
    nat(r, 1e9) &&
    r > 0 &&
    g.accessible(z, r) &&
    nat(standard, 2) &&
    typeof hard === "boolean" &&
    (!hard || g.s.moot.wins[z] > 0) &&
    (keep === -1 || (g.s.flagstaff.level === 3 && has(g.s, keep)));
  function create(g, zone, rank, o) {
    const seed = floor(g.random() * 4294967296) >>> 0;
    return {
      zone,
      rank,
      seed,
      standard: o.standard,
      hard: o.hard,
      keep: o.keep,
      order: P.order(g.s),
      lace: !!(g.s.gale?.active & (1 << o.standard)),
      score: [false, false, false],
      stage: null,
      learned: o.keep === -1 ? [] : [o.keep],
      redraw: Flagstaff.rerolls(g.s),
      revision: 0,
      draft: /** @type {null|number[]} */ (null),
      damage: 0,
      casts: 0,
      recalls: 0,
      relays: 0,
      pulses: 0,
      aid: 0,
      flags: 0,
      heals: 0,
      shielded: 0,
      effects: Array(arts.length).fill(0),
      marks: 0,
      found: 0,
      settled: false,
      first: false,
      record: false,
      replaced: false,
      // One transient action state per wave, never stored in the harbor.
      field: /** @type {any} */ (null),
      rival: /** @type {any} */ (null),
      tour: /** @type {any} */ (null),
    };
  }
  function resonance(m, extra = -1) {
    const tally = empty();
    tally[m.standard]++;
    for (const id of m.learned) tally[arts[id].school]++;
    if (extra >= 0) tally[arts[extra].school]++;
    const found = tally[0] && tally[1] && tally[2] ? [3] : [];
    tally.forEach((n, i) => {
      if (n >= 2) found.push(i);
    });
    return found;
  }
  function draw(g) {
    const m = g.moot;
    const random = dice(m.seed ^ Math.imul(++m.revision, 0x9e3779b9));
    // Always one of each colour. A redraw must change all three.
    m.draft = [0, 1, 2].map((i) => {
      const choices = arts.filter(
        (a) => a.school === i && !m.learned.includes(a.id) && !m.draft?.includes(a.id)
      );
      const fresh = choices.filter((a) => !has(g.s, a.id));
      const pool = fresh.length && random(3) ? fresh : choices;
      return pool[random(pool.length)].id;
    });
  }
  function camp(g) {
    const m = g.moot;
    if (!m || m.draft || g.town || g.result || g.h.hp <= 0 || g.wave < 1 || g.wave > 2 || g.enemies.length)
      return false;
    // Keep the cost of committed moves (stamina, spell cooldowns and
    // valor), never their lingering hit volumes or an old guard pose.
    Clock.split(g, g.wave);
    const { art: a, h } = g;
    a.follow.length = 0;
    a.prime = a.press = a.block = a.spring = null;
    a.guard = a.released = a.recoil = a.brace.level = a.brace.ease = 0;
    h.cast = -1;
    h.walk = h.swing = h.combo = h.dash = g.evading = g.combo = 0;
    m.field = null;
    m.stage = null;
    g.shots = [];
    g.danger = [];
    g.ember = null;
    g.lock = g.target = g.sight = null;
    g.move = { x: 0, z: 0 };
    draw(g);
    return true;
  }
  const waiting = (g, token) =>
    !!(
      g.moot?.draft &&
      !g.result &&
      !g.town &&
      g.h.hp > 0 &&
      !g.enemies.length &&
      g.wave <= 2 &&
      token === g.moot.revision
    );
  function reroll(g, token) {
    if (!waiting(g, token) || g.moot.redraw < 1) return false;
    g.moot.redraw--;
    draw(g);
    return true;
  }
  function choose(g, id, token) {
    if (!waiting(g, token) || !g.moot.draft.includes(id)) return false;
    const m = g.moot;
    m.learned.push(id);
    m.draft = null;
    g.h.mp = min(100, g.h.mp + 22);
    g.h.cd[4] = 0;
    // A clean defensive opening when the next formation arrives.
    g.h.inv = max(g.h.inv, 0.45);
    g.spawn();
    return true;
  }
  function resolve(g) {
    const m = g.moot;
    if (
      !m ||
      g.gale ||
      g.result ||
      g.town ||
      m.settled ||
      m.zone !== g.zone ||
      m.rank !== g.rank ||
      m.draft ||
      g.wave !== 3 ||
      g.enemies.length ||
      g.h.hp <= 0 ||
      m.learned.length !== 2 + Number(m.keep !== -1)
    )
      return false;
    const book = g.s.moot,
      z = m.zone;
    m.settled = true;
    m.first = !book.wins[z];
    m.record = count(m) > book.best[z] || g.rank > (m.hard ? book.trials[z] : book.high[z]);
    m.replaced = !!book.market;
    m.marks = min(cap - book.marks, allowance(m));
    book.marks += m.marks;
    book.wins[z] = min(1e9, book.wins[z] + 1);
    book.best[z] = max(book.best[z], count(m));
    book.high[z] = max(book.high[z], g.rank);
    book.colors[z] |= 1 << m.standard;
    if (m.hard) book.trials[z] = max(book.trials[z], g.rank);
    const before = book.learned;
    for (const id of m.learned) book.learned |= 1 << id;
    m.found = book.learned ^ before;
    book.market = { zone: z, rank: m.rank, hard: m.hard, flags: count(m), seed: m.seed };
    return true;
  }
  // Letter I accepts either form of support. Spending a delivery or
  // retiring an order later cannot invalidate a reply that was sent.
  const letters = 3;
  function goals(s, i) {
    const level = s.flagstaff.level,
      wins = s.moot.wins.filter(Boolean).length;
    const bird = s.roost.wins[0] > 0;
    switch (i) {
      case 0:
        return [P.order(s) >= 0 || bird || level > 1 || s.pennants.cloth > 0, level > 0, wins > 0];
      case 1:
        return [bird, wins >= 2, level >= 2];
      case 2:
        return [s.gale.wins[0] > 0, s.roost.stars.reduce((n, x) => n + x, 0) >= 6, level === 3];
      default:
        return [];
    }
  }
  function stamp(s, i = s.moot.letters) {
    if (!nat(i, letters - 1) || s.moot.letters !== i || !goals(s, i).every(Boolean)) return null;
    return {
      marks: min(cap - s.moot.marks, [1, 2, 0][i]),
      cloth: min(P.capacity - s.pennants.cloth, i === 1 ? 2 : 0),
    };
  }
  function mail(g, i) {
    if (!g.town || g.result || g.practice || !nat(i, letters - 1)) return false;
    const s = g.s,
      p = stamp(s, i);
    if (!p) return false;
    s.moot.marks += p.marks;
    s.pennants.cloth += p.cloth;
    s.moot.letters++;
    return true;
  }
  // The outfitter lays out one weapon, one piece of armour and one
  // accessory for the last successful hunt. A receipt stores no item
  // object. Borrow a detached smithy so previews never spend a serial.
  const live = (s, a) => !!a && (s.moot.market === a || s.moot.reserve === a);
  function wares(s, a = s.moot.market) {
    if (!live(s, a)) return [];
    const random = dice(a.seed ^ 0xa3b51f94);
    const bench = {
      s: { arsenal: { serial: random(999999999) }, kills: 0 },
      lootZone: a.zone,
      rank: a.rank,
    };
    const index = random(3);
    const slots = [0, [1, 3, 4, 5, 6, 9, 11][random(7)], [2, 7, 8, 10][random(4)]];
    return slots.map((slot, i) => {
      const special = i === index && (a.flags === 3 || (a.hard && a.flags >= 2));
      const tier = special ? 3 : 2;
      const base = min(100000, 5 + 4 * a.zone + 2 * a.rank + 3 * tier + random(4));
      const gear = A.decorate(
        bench,
        {
          slot,
          base,
          tier,
          attr: random(4),
          bonus: tier * (1 + a.zone),
          plus: 0,
          name: "逐风·" + A.slots[slot],
        },
        true,
        random(2000)
      );
      return { gear, marks: special ? 4 : 2, cloth: special ? 2 : 1 };
    });
  }
  // Move all three patterns together. The old quote must become
  // invalid even when a pending charge pointed to the same win.
  function reserve(g, offer, previous = null) {
    const b = g.s.moot;
    if (!g.town || g.result || !offer || b.market !== offer || previous !== b.reserve) return false;
    b.reserve = { ...offer };
    b.market = null;
    return true;
  }
  function quote(s, i, offer, slot = -1) {
    if (!nat(i, 2) || !live(s, offer)) return null;
    const row = wares(s, offer)[i];
    if (slot === -1) return row;
    if (s.flagstaff.level < 2 || !nat(slot, A.slots.length - 1)) return null;
    const cast = typeof module !== "undefined" ? require("./transposition") : FrostTransposition;
    const piece = cast.apply(row, slot, offer);
    if (piece && slot !== row.gear.slot && s.moot.letters === letters) piece.cloth = row.cloth;
    return piece;
  }
  function buy(g, i, offer, slot = -1, depot = false) {
    if (!g.town || g.result) return false;
    const s = g.s,
      row = quote(s, i, offer, slot);
    if (
      typeof depot !== "boolean" ||
      !row ||
      (depot ? s.kits.chest.length >= K.capacity : s.bag.length >= K.carry) ||
      row.marks > s.moot.marks ||
      row.cloth > s.pennants.cloth
    )
      return false;
    s.pennants.cloth -= row.cloth;
    s.moot.marks -= row.marks;
    if (offer === s.moot.market) s.moot.market = null;
    else s.moot.reserve = null;
    (depot ? s.kits.chest : s.bag).push(row.gear);
    return true;
  }
  return {
    initial,
    valid,
    goals,
    letters,
    mail,
    stamp,
    request,
    create,
    resonance,
    camp,
    reroll,
    choose,
    resolve,
    wares,
    reserve,
    quote,
    buy,
    colors,
    standards,
    arts,
    aid,
    bonds,
    has,
    count,
    cap,
    allowance,
  };
})();
if (typeof module !== "undefined") module.exports = FrostMoot;
