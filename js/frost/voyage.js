"use strict";
// The log belongs to one harbor. The map never owns timers or pays rewards.
// All decisions (including draft options) are reproducible after a rest.
const FrostVoyage = (() => {
  const conditions = typeof module !== "undefined" ? require("./conditions") : FrostConditions;
  const knell = typeof module !== "undefined" ? require("./knell") : FrostKnell;
  const cap = 999999999;
  const maximum = 12;
  const tau = Math.PI * 2;
  const hulls = ["未建造", "巡帆艇", "双桅巡航舰", "三桅旗舰"];
  const colors = ["赤枫", "孔雀青", "象牙白", "暮紫"];
  const blazons = ["北星", "翔翼", "朝日"];
  const shipPlans = [
    { hall: 2, cost: [46, 26, 3, 1, 45], glass: 0, scales: 0 },
    { hall: 3, cost: [112, 75, 9, 2, 150], glass: 12, scales: 1 },
    { hall: 4, cost: [245, 132, 24, 4, 330], glass: 28, scales: 3 },
  ];
  const crew = [
    { name: "林卫箭雨", cue: "全场齐射", tone: "#98ebba", detail: "向所有敌人齐射，造成 {n}% 攻击伤害。" },
    {
      name: "破阵重炮",
      cue: "锁定强敌",
      tone: "#ffc07b",
      detail: "轰击剩余生命最高的敌人，造成 {n}% 攻击伤害。",
    },
    {
      name: "星辉凝霜",
      cue: "冰冻回魔",
      tone: "#cca7ff",
      detail: "冻住敌人，造成 {n}% 攻击伤害，并恢复全部魔力。",
    },
    { name: "海潮祷歌", cue: "修复护盾", tone: "#7cebe7", detail: "恢复最大生命的 {n}%，再补满灯塔护盾。" },
  ];
  const gifts = [
    { name: "烈风", note: "所有伤害提高 30%", mark: "wind" },
    { name: "铁壁", note: "受到伤害降低 30%", mark: "wall" },
    { name: "甘泉", note: "法术耗魔减半，药剂多 2 瓶", mark: "spring" },
    { name: "雷鸣", note: "暴击率增加 25 个百分点", mark: "storm" },
    { name: "快潮", note: "战技与疾步的冷却缩短 30%", mark: "surf" },
    { name: "双炬", note: "船队每轮充能，支援威力翻倍", mark: "signal" },
    { name: "鲸歌", note: "最大生命提高 35%", mark: "whale" },
    { name: "星落", note: "霜旋、天陨和雷链伤害提高 65%", mark: "star" },
    { name: "斗志", note: "主攻击伤害提高 60%", mark: "blade" },
  ];
  const currents = [
    { name: "流火", note: "赤色火雨追击你原来的位置", tone: "#ff9671" },
    { name: "逆时", note: "旋转的金针横扫战场，疾步穿越", tone: "#ffcd84" },
    { name: "碎星", note: "场边出现交错的星弹", tone: "#ceb4ff" },
    { name: "霜裂", note: "连续的冰印封锁一行落脚点", tone: "#9edaef" },
  ];
  const gems = [
    { name: "日珀", effect: "攻击", value: 4 },
    { name: "海蓝石", effect: "生命", value: 28 },
    { name: "紫晶", effect: "暴击率", value: 2 },
    { name: "风翡翠", effect: "移速", value: 2 },
  ];
  /** @typedef {{seed:number,depth:number,path:number[],boons:number[],lives:number}} Passage */
  function initial() {
    return {
      ship: 0,
      flag: 0,
      crest: 0,
      wins: 0,
      ending: false,
      aid: false,
      school: 0,
      recovered: [0, 0, 0],
      crew: 0,
      bells: knell.initial(),
      dust: 0,
      gems: [0, 0, 0, 0],
      attempts: 0,
      completed: 0,
      best: 0,
      voyage: /** @type {Passage|null} */ (null),
    };
  }
  const num = (n, max = cap) => Number.isInteger(n) && n >= 0 && n <= max;
  // A permutation of a short, fixed list. Use a different stream for each
  // fork and for each cache. Looking at a map consumes no combat randomness.
  function deal(seed, size, salt) {
    const cards = Array.from({ length: size }, (_, i) => i);
    let rnd = (seed ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;
    while (size > 1) {
      rnd = (Math.imul(1664525, rnd) + 1013904223) >>> 0;
      const i = Math.floor((rnd * size) / 4294967296);
      size--;
      [cards[size], cards[i]] = [cards[i], cards[size]];
    }
    return cards;
  }
  /** @param {Passage} run */
  function choices(run, step = run.path.length) {
    if (step >= 3) return [];
    const order = deal(run.seed, 3, 7);
    const pair = step === 2 ? [3, 4] : [order[step], order[(step + 1) % 3]];
    const curses = deal(run.seed, currents.length, step);
    // On the middle fork the players can return to the other early island,
    // but cannot take the same island twice.
    if (step === 1 && run.path[0] === 1) pair[0] = order[0];
    return pair.map((zone, i) => ({
      zone,
      depth: run.depth,
      step,
      index: i,
      curse: curses[i],
      dust: step === 2 ? 2 + run.depth * 2 + i * 2 : 1 + i,
      risk: i === 1,
    }));
  }
  /** @param {Passage} run */
  function offers(run, step = run.boons.length) {
    if (step >= 2 || run.path.length <= step) return [];
    return deal(run.seed, gifts.length, 20 + step * 3 + run.path[step])
      .filter((id) => !run.boons.slice(0, step).includes(id))
      .slice(0, 3);
  }
  function valid(data) {
    const a = data.saga;
    if (
      !a ||
      !num(a.ship, 3) ||
      !num(a.flag, 3) ||
      !num(a.crest, 2) ||
      !num(a.wins) ||
      typeof a.ending !== "boolean" ||
      typeof a.aid !== "boolean" ||
      !num(a.school, 2) ||
      !num(a.dust) ||
      !num(a.attempts) ||
      !num(a.completed, a.attempts) ||
      !num(a.best, maximum) ||
      !!a.best !== !!a.completed ||
      !Array.isArray(a.gems) ||
      a.gems.length !== 4 ||
      !a.gems.every((x) => num(x, 6))
    )
      return false;
    if (a.ship && data.buildings[0].level < a.ship + 1) return false;
    if (
      !num(a.crew, 7) ||
      !Array.isArray(a.recovered) ||
      a.recovered.length !== 3 ||
      !a.recovered.every((n, i) => num(n) && (!n || data.wins[i]) && (n || !(a.crew & (1 << i))))
    )
      return false;
    if (!knell.valid(data)) return false;
    if (a.wins && !ready(data)) return false;
    if (a.ending && !a.wins) return false;
    if (!a.ending && (a.attempts || a.gems.some(Boolean) || a.dust)) return false;
    const r = a.voyage;
    if (r === null) return true;
    if (
      !r ||
      !a.ending ||
      a.completed >= a.attempts ||
      !num(r.seed, 4294967295) ||
      !r.depth ||
      !num(r.depth, Math.min(maximum, a.best + 1)) ||
      !num(r.lives, 2) ||
      !r.lives ||
      !Array.isArray(r.path) ||
      r.path.length > 2 ||
      !r.path.every((x) => num(x, 1)) ||
      !Array.isArray(r.boons) ||
      ![0, 1].includes(r.path.length - r.boons.length)
    )
      return false;
    return r.boons.every((id, i) => num(id, gifts.length - 1) && offers(r, i).includes(id));
  }
  function commission(game, flag, crest, upgrade) {
    const s = game.s,
      a = s.saga;
    if (!game.town || !num(flag, 3) || !num(crest, 2)) return false;
    if (upgrade) {
      const plan = shipPlans[a.ship];
      if (
        !plan ||
        game.hall < plan.hall ||
        s.tide.glass < plan.glass ||
        s.tide.scales < plan.scales ||
        !game.spend(plan.cost)
      )
        return false;
      s.tide.glass -= plan.glass;
      s.tide.scales -= plan.scales;
      a.ship++;
    } else if (!a.ship || (a.flag === flag && a.crest === crest)) return false;
    a.flag = flag;
    a.crest = crest;
    return true;
  }
  function ready(s) {
    return (
      s.quest === 6 &&
      s.tide.kills > 0 &&
      s.tide.crest > 0 &&
      s.saga.ship > 0 &&
      s.saga.recovered.every(Boolean)
    );
  }
  function task(g) {
    const s = g.s,
      a = s.saga;
    if (g.hall < 2) return ["重开船坞", "升级议事厅，复兴港口", "council", false];
    if (!a.ship) return ["船匠的约定", "在东岸建造第一艘船", "ship", false];
    if (!a.recovered.every(Boolean)) return ["失落的船钟", "前往海图，找齐三件信物", "atlas", false];
    if (!a.wins) return ["最后一声钟", "驶向日蚀钟庭，找回船队", "atlas", false];
    if (!a.ending) return ["归航之夜", "去码头迎接船队", "ending", false];
    return a.voyage
      ? ["星潮远航", "第 " + a.voyage.depth + " 层 · 继续航行", "voyage", false]
      : ["重返星海", a.best >= maximum ? "满帆归来 · 远航记录" : "规划新的三程远航", "voyage", false];
  }
  function homecoming(g) {
    const a = g.s.saga;
    if (!g.town || !a.wins || a.ending) return false;
    a.ending = true;
    a.dust = Math.min(cap, a.dust + 4);
    return true;
  }
  function gemCost(a, slot) {
    if (!num(slot, 3)) return null;
    const n = a.gems[slot] + 1;
    return n > 6 ? null : { dust: n * 3, cost: [0, 12 * n, 3 * n, n, 45 * n] };
  }
  function socket(g, slot) {
    const a = g.s.saga;
    const quote = gemCost(a, slot);
    if (!g.town || !a.ending || !quote || a.dust < quote.dust || !g.spend(quote.cost)) return false;
    a.gems[slot]++;
    a.dust -= quote.dust;
    g.home();
    return true;
  }
  function start(g, depth) {
    const a = g.s.saga;
    if (
      !g.town ||
      !a.ending ||
      a.voyage ||
      !depth ||
      !num(depth, Math.min(maximum, a.best + 1)) ||
      a.attempts >= cap
    )
      return false;
    a.attempts++;
    a.voyage = { seed: Math.floor(g.random() * 4294967296) >>> 0, depth, path: [], boons: [], lives: 2 };
    return true;
  }
  function abandon(g) {
    if (!g.town || !g.s.saga.voyage) return false;
    g.s.saga.voyage = null;
    return true;
  }
  function choose(g, id) {
    const r = g.s.saga.voyage;
    if (!g.town || !r || r.path.length === r.boons.length || !offers(r).includes(id)) return false;
    r.boons.push(id);
    return true;
  }
  function pick(g, i) {
    const r = g.s.saga.voyage;
    if (!g.town || !r || !num(i, 1) || r.path.length !== r.boons.length) return null;
    return choices(r)[i];
  }
  function boon(g, index) {
    return !!g.leg && !!g.s.saga.voyage?.boons.includes(index);
  }
  function resolve(g, win) {
    const a = g.s.saga,
      r = a.voyage,
      l = g.leg;
    if (!l || !r || r.path.length !== l.step) return;
    if (!win) {
      if (--r.lives === 0) a.voyage = null;
      return;
    }
    g.dustGained = Math.min(l.dust, cap - a.dust);
    a.dust += g.dustGained;
    if (l.step < 2) r.path.push(l.index);
    else {
      a.completed++;
      a.best = Math.max(a.best, r.depth);
      a.voyage = null;
    }
  }
  function toughness(g) {
    const l = g.leg;
    if (!l) return 1;
    const early = [4.4, 2.6, 1.88, 1, 0.95][l.zone];
    return early * (1 + (l.depth - 1) * 0.34 + 0.17 * l.step + (l.risk ? 0.28 : 0));
  }
  function peril(g) {
    const l = g.leg;
    const arena = g.zone === 4 ? 1.57 : g.trail ? 1.45 * knell.peril(g.trail) : g.zone === 3 ? 1.15 : 1;
    return arena * (l ? 1.02 + (l.depth - 1) * 0.16 + (l.risk ? 0.22 : 0) : g.s.saga.aid ? 0.68 : 1);
  }
  function help(index, level, boost = false) {
    const n = [210 + level * 55, 420 + level * 110, 120 + level * 35, 20 + level * 5][index];
    return boost ? n * 2 : n;
  }
  function reload(g) {
    return !g.s.saga.ship ? 0 : g.s.saga.ship === 3 || boon(g, 5) ? 1 : 2;
  }
  function dispatch(g, index) {
    const ship = g.s.saga.ship;
    if (!ship || g.town || g.result || g.charge < reload(g) || g.signalCooldown > 0 || !num(index, 3))
      return false;
    const alive = g.enemies.filter((e) => e.hp > 0 && !e.shield);
    const h = g.h,
      pct = help(index, ship, boon(g, 5)),
      a = g.attributes;
    if (index === 3) {
      if (h.hp === a.hp && h.ward >= 12 * g.s.tide.tower) {
        g.say("生命与护盾已满");
        return false;
      }
      g.heal(Math.ceil((a.hp * pct) / 100));
      h.ward = Math.max(h.ward, 12 * g.s.tide.tower);
      g.emit("ward", h.ward);
    } else {
      if (!alive.length) return false;
      const targets = index === 1 ? [alive.sort((a, b) => b.hp - a.hp)[0]] : alive;
      if (index === 2) h.mp = 100;
      for (const e of targets) {
        if (index === 2) conditions.freeze(e, e.kind === 2 ? 0.85 : 2.4);
        g.emit("volley", { x: e.x, z: e.z, index });
        g.hit(e, (a.attack * pct) / 100, ["volley", "broadside", "frost"][index]);
      }
    }
    g.charge = 0;
    g.signalCooldown = 3;
    g.salutes++;
    g.emit("signal", index);
    return true;
  }
  // The dial lies in XZ. All three presentations use this angle, measured
  // from south toward east, and the same half width and wind-up time.
  const handDelay = 1.18;
  function dialAngle(p) {
    return p.angle + (p.arc * Math.max(0, p.max - p.t - handDelay)) / (p.max - handDelay);
  }
  function touches(p, h) {
    const x = h.x - p.x,
      z = h.z - p.z;
    const d = Math.hypot(x, z);
    if (p.shape === "eclipse") return d > p.inner && d <= p.r;
    const angle = dialAngle(p);
    return (
      p.max - p.t >= handDelay &&
      d < p.r &&
      d >= p.inner &&
      Math.min(
        Math.abs(x * Math.cos(angle) - z * Math.sin(angle)),
        Math.abs(x * Math.sin(angle) + z * Math.cos(angle)),
      ) < p.width
    );
  }
  function hands(angle, reverse, fast = false) {
    const t = fast ? 3.38 : 4.26;
    return {
      x: 0,
      z: 0,
      r: 10.92,
      t,
      max: t,
      shape: "hands",
      angle,
      inner: 1.45,
      width: 0.53,
      arc: (reverse ? -1 : 1) * Math.PI * 0.62,
    };
  }
  function current(g, dt) {
    if (!g.leg || g.intro > 0 || (g.squall -= dt) > 0) return;
    const l = g.leg;
    const k = g.surges++;
    const a = k * 2.31 + l.step;
    g.squall = Math.max(4.75, 7.45 - 0.17 * l.depth);
    switch (l.curse) {
      case 0:
        g.area(g.h, 2.7, 1.16);
        g.area({ x: g.h.x + 2.2 * Math.cos(a), z: g.h.z + 2.2 * Math.sin(a) }, 1.81, 1.48);
        break;
      case 1:
        g.danger.push(hands(a, k % 2));
        break;
      case 2:
        for (let i = 0; i < 8; i++) {
          const angle = a + (tau * i) / 8;
          g.fire({ x: 9.25 * Math.sin(angle), z: 9.25 * Math.cos(angle) }, Math.PI + angle + 0.15, 3.6);
        }
        break;
      default:
        for (let i = -3; i <= 3; i++)
          g.area(
            { x: g.h.x + Math.cos(a) * i * 2.5, z: g.h.z + Math.sin(a) * i * 2.5 },
            1.65,
            0.96 + 0.13 * Math.abs(i),
          );
    }
    g.emit("squall", l.curse);
  }
  function sentinel(g) {
    const max = Math.round(50500 * (1 + (g.rank - 1) * 0.34) * toughness(g));
    return {
      x: 0,
      z: -1.24,
      angle: 0,
      hp: max,
      max,
      kind: 2,
      turn: 0,
      swing: 0,
      walk: 0,
      cool: 0.48,
      stun: 0,
      flash: 0,
      chimes: 0,
      shield: false,
      calling: false,
    };
  }
  // Even a very strong critical hit cannot skip either pair of wardens. Add
  // them on the next tick so the same area strike cannot kill them at birth.
  function guard(g, e, n) {
    if (g.zone !== 4 || e.kind !== 2 || e.chimes >= 2) return n;
    const floor = Math.ceil(e.max * (e.chimes ? 0.32 : 0.67));
    if (e.hp - n > floor) return n;
    e.shield = true;
    e.calling = true;
    e.intent = null;
    e.chimes++;
    conditions.cap(e, 0);
    if (g.lock === e) g.target = g.lock = null;
    g.danger = [];
    g.shots = [];
    g.emit("barrier", e.chimes);
    return Math.max(0, e.hp - floor);
  }
  function sentries(g, e) {
    const n = 1 + e.chimes,
      angle = n === 2 ? Math.PI / 2 : Math.PI;
    for (let i = 0; i < n; i++) {
      const a = angle + (i * tau) / n;
      const max = Math.ceil(e.max * 0.024);
      g.enemies.push({
        x: Math.sin(a) * 6.24,
        z: Math.cos(a) * 6.24,
        angle: a + Math.PI,
        kind: 1,
        anchor: true,
        max,
        hp: max,
        turn: 0,
        cool: 1.21 + i * 0.54,
        stun: 0,
        swing: 0,
        flash: 0,
        walk: 0,
      });
    }
    e.calling = false;
  }
  function clock(g, e, dt) {
    const h = g.h;
    const face = Math.atan2(h.x - e.x, h.z - e.z);
    const turn = Math.atan2(Math.sin(face - e.angle), Math.cos(face - e.angle));
    e.angle += Math.max(-dt * 2.35, Math.min(dt * 2.35, turn));
    if (e.anchor) {
      if (e.stun > 0 || (e.cool -= dt) > 0) return;
      e.swing = 0.38;
      e.cool = 2.24;
      g.fire(e, face, 4.8);
      if (e.turn++ % 2 === 0) g.area(h, 1.92, 1.14);
      return;
    }
    if (e.shield) {
      if (e.calling) sentries(g, e);
      if (g.enemies.some((f) => f.anchor && f.hp > 0)) return;
      e.shield = false;
      e.stun = 1.47;
      e.cool = 0.36;
      e.turn = e.chimes;
      g.shots = [];
      g.emit("barrier", 0);
      return;
    }
    const p = e.intent,
      fast = e.hp / e.max < 0.45;
    if (p) {
      if (p.shape === "hands") {
        // The clock hands are easiest to cross at a distance. A delayed
        // central impact discourages standing motionless below the dial.
        if (p.t + handDelay <= p.max && !p.struck) {
          p.struck = true;
          g.area(e, 3.14, 1.12);
          if (fast) g.area(h, 1.94, 1.53);
        }
      }
      if (p.t > dt) return;
      e.intent = null;
      e.swing = 0.54;
      if (p.shape === "eclipse") {
        // The safe centre of an eclipse becomes the next impact zone.
        g.area({ x: 0, z: 0 }, 3.78, fast ? 1.08 : 1.4);
      }
      if (p.shape === "hour") {
        for (let i = 0; i < (fast ? 12 : 8); i++) g.fire(e, face + (tau * (i + 0.5)) / (fast ? 12 : 8), 4.32);
      }
      e.cool = fast ? 0.58 : 1.04;
      return;
    }
    if (e.stun > 0 || g.intro > 0 || (e.cool -= dt) > 0) return;
    const action = e.turn++ % 3;
    if (action === 0) {
      e.intent = hands(Math.atan2(h.x, h.z) - 0.36, e.chimes === 1, fast);
    } else if (action === 1) {
      const life = fast ? 1.52 : 1.86;
      e.intent = { shape: "eclipse", x: 0, z: 0, inner: 3.72, r: 11.42, max: life, t: life };
      if (fast) for (let i = 0; i < 6; i++) g.fire(e, face + (tau * i) / 6, 3.7);
    } else {
      const life = fast ? 0.97 : 1.27;
      e.intent = { shape: "hour", x: h.x, z: h.z, r: 2.52, max: life, t: life };
      for (let i = 1; i < 6; i++) {
        const a = (tau * i) / 6 + face;
        g.area({ x: Math.sin(a) * 6.42, z: Math.cos(a) * 6.42 }, 2.21, life + i * 0.075);
      }
    }
    g.danger.push(e.intent);
    g.emit("chime", e.intent.shape);
  }
  return {
    initial,
    valid,
    maximum,
    hulls,
    blazons,
    colors,
    shipPlans,
    crew,
    help,
    reload,
    commission,
    ready,
    task,
    dispatch,
    homecoming,
    gems,
    gemCost,
    socket,
    currents,
    gifts,
    start,
    abandon,
    choices,
    pick,
    choose,
    offers,
    boon,
    resolve,
    toughness,
    peril,
    current,
    handDelay,
    dialAngle,
    touches,
    sentinel,
    guard,
    clock,
  };
})();
if (typeof module !== "undefined") module.exports = FrostVoyage;
