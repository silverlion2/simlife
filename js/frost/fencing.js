"use strict";
// PC combat actions and their hit shapes. The same strike specification is
// used for the floor trace, animation pose and the actual damage queries.
const FrostFencing = (() => {
  const archery = typeof module !== "undefined" ? require("./range") : FrostRange;
  const reflect = typeof module !== "undefined" ? require("./ricochet") : FrostRicochet;
  const crates = typeof module !== "undefined" ? require("./crates") : FrostCrates;
  const channel = typeof module !== "undefined" ? require("./channel") : FrostChannel;
  const H = typeof module !== "undefined" ? require("./heritage") : FrostHeritage;
  const spring = typeof module !== "undefined" ? require("./mainspring") : FrostMainspring;
  const B = typeof module !== "undefined" ? require("./ballistics") : FrostBallistics;
  const T = typeof module !== "undefined" ? require("./techniques") : FrostTechniques;
  const physics = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const bulwark = typeof module !== "undefined" ? require("./bulwark") : FrostBulwark;
  const relay = typeof module !== "undefined" ? require("./relay") : FrostRelay;
  const cover = typeof module !== "undefined" ? require("./brace") : FrostBrace;
  const rush = typeof module !== "undefined" ? require("./shieldrush") : FrostShieldRush;
  const missiles = typeof module !== "undefined" ? require("./missiles") : FrostMissiles;
  const formation = typeof module !== "undefined" ? require("./formation") : FrostFormation;
  const regalia = typeof module !== "undefined" ? require("./regalia") : FrostRegalia;
  const melee = typeof module !== "undefined" ? require("./melee") : FrostMelee;
  const reaches = [1, 3, 5],
    masterLimit = 18;
  const cost = 35,
    brace = 0.46,
    perfect = 0.18,
    recovery = 2.2;
  const forms = [
    {
      name: "贯日",
      wind: 0.645,
      cool: 2.6,
      color: "#74dcff",
      power: 3.27,
      force: 1.1,
      detail: "剑气沿直线穿透敌群，蓄满可达 9 米。",
    },
    {
      name: "回锋",
      wind: 0.776,
      cool: 3.12,
      color: "#ffb762",
      power: 3.02,
      force: 1.28,
      detail: "绕身横扫，半径最多 5 米。蓄满后再回旋一次。",
    },
    {
      name: "断城",
      wind: 0.916,
      cool: 3.54,
      color: "#ff7646",
      power: 3.53,
      force: 1.84,
      detail: "向前重砸，震波覆盖 4 米。蓄力会大幅提高破防力。",
    },
    {
      name: "穿云",
      wind: 0.814,
      cool: 3.247,
      color: "#80f6b2",
      power: 3.228,
      force: 1.31,
      detail: "七箭扇射。蓄满后九箭同发，每箭最多穿透四人。单次齐射对同一目标只命中一次。",
    },
    {
      name: "星涡",
      wind: 0.908,
      cool: 4.141,
      color: "#d8a8ff",
      power: 2.846,
      force: 1.32,
      detail: "在目标处展开星涡。四次伤害牵引非首领，1.47 秒后坍缩。蓄满半径 4.34 米。",
    },
    {
      name: "破阵",
      wind: 0.86,
      cool: 3.324,
      color: "#ffcf72",
      power: 3.236,
      force: 1.463,
      detail: "挺戟突进，贯穿直线上的敌人。蓄满前冲 5.55 米，连戟尖可达 9.5 米，在墙前或首领身前停步。",
    },
    {
      name: "燕返",
      wind: 0.684,
      cool: 2.879,
      color: "#6de9ea",
      power: 4.283,
      force: 1.761,
      detail:
        "锁定朝向，蓄力过半增加一刀，蓄满共五刀。末刀全周扫击占 41% 伤害。蓄满范围 3.42 米，疾步或架挡可中断。",
    },
  ];
  const schools = [
    [
      ["赤痕", "第三击点燃目标，接下来三秒每秒再造成 41% 攻击力的火焰伤害。"],
      ["环刃", "每一击都横扫身前身后 3.6 米，斩击伤害降低 10%。"],
      ["断罪", "命中破防或生命低于 35% 的敌人时提高 40% 伤害，并恢复 2% 生命。"],
    ],
    [
      ["冰铠", "命中后形成持续六秒的冰甲，吸收相当于最大生命 12% 的伤害，最高 90 点。"],
      ["聚潮", "将周围普通敌人拉向自己，精英受到的牵引减半。"],
      ["寒星", "一秒后跟随骑士再爆发一次霜旋，造成首轮 70% 伤害，不再冻结。"],
    ],
    [
      ["余火", "灼热地面持续两秒，分四次造成共 180% 战技攻击力的额外火焰伤害。"],
      ["陨星雨", "三枚次级陨石先后落在外围，各造成 130% 战技攻击力的伤害。"],
      ["震地", "陨石直接伤害提高 42%，破防力提高 60%，冷却延长 25%。"],
    ],
    [
      ["导流", "每个被雷链命中的敌人返还 5 魔力。"],
      ["引雷", "雷链留下四秒雷印。用斩击引爆，至多传导给附近两个敌人。"],
      ["天罚", "雷链仅击中两个目标。首个目标在 0.36 秒后再承受首击 82% 的伤害。"],
    ],
  ];
  const ok = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
  const initial = () => ({ version: 1, path: [0, 0, 0, 0], master: [0, 0, 0, 0] });
  function valid(s) {
    const d = s.discipline;
    return (
      !!d &&
      d.version === 1 &&
      Array.isArray(d.path) &&
      d.path.length === 4 &&
      Array.isArray(d.master) &&
      d.master.length === 4 &&
      d.path.every((v, i) => ok(v, 3) && (!v || s.talents[i] >= reaches[v - 1])) &&
      d.master.every((v, i) => ok(v, masterLimit) && (!v || s.talents[i] === 8))
    );
  }
  const select = (g, id, path) => {
    if (
      !g.town ||
      !ok(id, 3) ||
      !ok(path, 3) ||
      g.s.discipline.path[id] === path ||
      (path > 0 && g.s.talents[id] < reaches[path - 1])
    )
      return false;
    g.s.discipline.path[id] = path;
    return true;
  };
  const refund = (s) => [...s.talents, ...s.discipline.master].reduce((n, v) => n + v, 0);
  const respecFee = 45;
  function reset(g) {
    const s = g.s,
      n = refund(s);
    if (!g.town || !n || s.points + n > 1e9 || !g.spend([0, 0, 0, 0, respecFee])) return false;
    s.points += n;
    s.talents.fill(0);
    s.discipline = initial();
    g.home();
    return true;
  }
  function advance(g, i) {
    const s = g.s;
    if (!ok(i, 3) || s.points <= 0) return false;
    if (s.talents[i] < 8) s.talents[i]++;
    else if (s.discipline.master[i] < masterLimit) s.discipline.master[i]++;
    else return false;
    s.points--;
    return true;
  }
  const strength = (s, i) => 1 + (s.talents[i] || 0) * 0.16 + (s.discipline.master[i] || 0) * 0.03;
  const preview = (s) => ({ multiplier: strength(s, 0), spread: s.discipline.path[0] === 2 });
  const shotNames = [
    ["连矢", "向前射箭，射程 12.6 米。第三箭伤害翻倍，至多穿透三人。命中回复魔力。"],
    ["星火", "追踪 10.45 米内的目标。第三发雷伤翻倍，并波及周围 2.89 米内的敌人。命中回复魔力。"],
    ["点锋", "直刺、横扫、劈落。戟尖距离 2.81 至 4.41 米，增伤 22%，破防力提高 50%。第三击伤害翻倍。"],
    ["相错", "左右手交替斩击。第三击交叉切入，两刀各造成 95% 和 105% 伤害。每次出手对同一目标只回能一次。"],
  ];
  // Both clocks include the equipped freeze bonus and the real charge.
  // Round at presentation only. Short windows can land between ticks.
  const freezeWindow = (stat, boss, charge = 0) => (boss ? 0.6 : 2) * stat.freeze * (1 + charge * 0.5);
  const iceGuard = (stat) => Math.min(90, Math.ceil(stat.hp * 0.12));
  /** @param {{freeze:number}} [stat] */
  function skill(s, i, base, stat) {
    if (i === 1 && stat) {
      const normal = Number(freezeWindow(stat, false).toFixed(2));
      const boss = Number(freezeWindow(stat, true).toFixed(2));
      return {
        ...base,
        desc: `冻结周围敌人 ${normal} 秒，首领 ${boss} 秒。命中灼热或灼烧目标触发热裂。`,
      };
    }
    const spec = i === 0 && shotNames[weapon(s) - 3];
    return spec ? { ...base, name: spec[0], desc: spec[1] } : base;
  }
  const variant = (s, i, path = s.discipline.path[i]) => {
    if (i === 0 && path === 2 && T.uses(weapon(s)))
      return [
        "环刃",
        weapon(s) === T.pole
          ? "三击改为全周横扫，半径 4.41 米，保留戟尖加成，伤害降低 10%。"
          : "两刃绕身回扫，半径 2.94 米，伤害降低 10%。",
      ];
    if (i === 0 && path === 2 && B.ranged(weapon(s)))
      return ["散射", "向三个方向射击。伤害为单发的 82.2%，同一目标只命中一次。"];
    if (i === 3 && path === 2 && B.ranged(weapon(s)))
      return ["引雷", "雷链留下四秒雷印。用普通射击引爆，至多传导给附近两个敌人。"];
    return schools[i]?.[path - 1];
  };
  const weapon = (s) => s.equip[0].imprint?.skin || 0;
  const state = () => ({
    prime: /** @type {any} */ (null),
    volley: B.state(),
    casting: channel.state(),
    assault: /** @type {ReturnType<typeof T.begin>|null} */ (null),
    cut: /** @type {ReturnType<typeof melee.start>|null} */ (null),
    valor: cost,
    change:
      /** @type {{i:number,age:number,handover:number,span:number,wait:number,ready:boolean,taken:boolean}|null} */ (
        null
      ),
    drawWait: 0,
    guard: 0,
    guardUntil: 0,
    brace: cover.state(),
    press: /** @type {ReturnType<typeof rush.mount>} */ (null),
    recoil: 0,
    block: /** @type {ReturnType<typeof bracing>|null} */ (null),
    defense: 0,
    parried: 0,
    parriedAt: -1,
    aim: /** @type {{x:number,z:number}|null} */ (null),
    held: false,
    serial: 0,
    elapsed: 0,
    wait: 0,
    spring: /** @type {ReturnType<typeof spring.resolve>|null} */ (null),
    released: 0,
    strikes: 0,
    barrier: 0,
    ice: 0,
    marks: 0,
    follow:
      /** @type {{x:number,z:number,delay:number,r:number,kind:string,power:number,follow?:any}[]} */ ([]),
  });
  const fill = (g, n) => (g.art.valor = Math.min(100, g.art.valor + n));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const angle = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  const direction = (g, point) => {
    const { h } = g,
      d = g.move;
    if (point && dist(point, h) > 0.05) return angle(h, point);
    if (g.sight && g.sight === g.opponent) return angle(h, g.sight);
    if (d.x || d.z) return Math.atan2(d.x, d.z);
    const e = g.opponent;
    return e ? angle(h, e) : h.angle;
  };
  function cancelChange(g) {
    // A dodge or guard can interrupt either half of the motion. The
    // second half must never undo an already committed item exchange.
    const a = g.art;
    if (!a.change) return;
    if (!a.change.taken) a.drawWait = Math.min(a.drawWait, 0.215);
    a.change = null;
  }
  function canRaise(g) {
    const a = g.art;
    return !(g.town || g.result || a.defense > 0 || g.h.dash > 0 || a.held || a.released > 0.21);
  }
  const incoming = (g) =>
    g.raid ? (typeof module !== "undefined" ? require("./raid-combat") : FrostRaidCombat).incoming(g) :
    g.abbey
      ? (typeof module !== "undefined" ? require("./abbey") : FrostAbbey).cue(g)?.source
      : g.prism
        ? (typeof module !== "undefined" ? require("./prism") : FrostPrism).cue(g)?.source
        : g.boarding
          ? (typeof module !== "undefined" ? require("./boarding") : FrostBoarding).incoming(g)
          : regalia.incomingWheel(g);
  function faces(g, e, point) {
    const facing = g.art.guard ? g.h.angle : direction(g, point ?? incoming(g));
    return cover.covers(g, angle(g.h, e) - facing);
  }
  function guard(g, point = null, trigger = /** @type {string|null} */ (null)) {
    const a = g.art,
      h = g.h;
    if (!canRaise(g)) return false;
    cancelChange(g);
    h.angle = direction(g, point ?? incoming(g));
    channel.interrupt(g);
    melee.interrupt(g);
    B.interrupt(g);
    a.guard = brace;
    a.guardUntil = 0;
    cover.start(g, trigger, weapon(g.s));
    a.press = rush.mount(g, weapon(g.s));
    a.defense = recovery;
    h.swing = 0;
    h.cast = -1;
    g.emit("guard", h);
    return true;
  }
  // Record the bearing at interception, before an instant counter can
  // move the attacker. A resolved projectile carries its shield-local stop.
  function bracing(g, origin, source, owner, strong, board = /** @type {any} */ (undefined)) {
    const id = weapon(g.s);
    const incident = angle(g.h, origin) - g.h.angle;
    const relative = Math.atan2(Math.sin(incident), Math.cos(incident));
    const stop = board ?? (source === "missile" ? origin.board : origin.striking?.board) ?? null;
    const side = stop ? stop.side : Math.sin(relative);
    const attacker = owner ?? origin;
    const missile = source === "missile";
    const boss = attacker.kind === 2;
    const [radius, mass, chest] = physics.profile(g, attacker);
    const rise = stop
      ? Math.max(-0.44, Math.min(0.44, stop.y))
      : missile
        ? 0.043
        : Math.max(-0.169, Math.min(0.197, (chest - 1.112) * 0.601));
    const space = missile ? 1.09 : Math.min(1.103, Math.max(0.782, dist(g.h, origin) - radius * 1.09));
    const load =
      (missile ? 0.812 : Math.min(1.384, Math.pow(mass, 0.286))) *
      (strong ? 0.882 : 1.086) *
      (1 - 0.325 * side * side);
    const shield = g.s.equip[9].imprint?.skin || 0;
    const bite = source === "claw" ? origin.striking?.bite : undefined;
    const pincer = source === "claw" ? origin.striking?.pincer : undefined;
    return {
      bite,
      pincer,
      ram: source === "claw" ? origin.striking?.ram : undefined,
      plume: missile ? origin.plume : undefined,
      round: missile ? origin.round : undefined,
      id,
      angle: relative,
      side,
      rise,
      stop,
      missile,
      boss,
      strong,
      load: load * (bite?.load ?? pincer?.load ?? origin.striking?.ram?.load ?? origin.round?.load ?? 1),
      shield,
      space,
      x: attacker.x,
      z: attacker.z,
    };
  }
  const canBlock = (
    g,
    origin,
    source,
    board = source === "missile" ? origin?.board : origin?.striking?.board,
    guard = g.art.guard,
  ) =>
    guard > 1e-9 &&
    !(g.art.press?.stroke >= 0) &&
    origin &&
    (source === "claw" || source === "missile") &&
    (board !== undefined ? !!board : cover.covers(g, angle(g.h, origin) - g.h.angle));
  function incomingGuard(g, e, board = /** @type {any} */ (undefined)) {
    return canBlock(g, e, "claw", board)
      ? bracing(g, e, "claw", e, g.art.guard >= brace - perfect, board)
      : null;
  }
  function defend(g, origin, source, owner, at = Infinity) {
    const { art: a, h } = g;
    // A tap can turn a strike on its last fraction of a frame. Resolve
    // its original window once, never extending a sustained or spent guard.
    const guard = a.guardUntil && at >= 0 && at < Infinity ? a.guardUntil - at : a.guard;
    if (!canBlock(g, origin, source, undefined, guard)) return 1;
    const strong = guard >= brace - perfect - 1e-9;
    const mount = a.press;
    a.guard = a.guardUntil = 0;
    a.press = null;
    a.recoil = 0.238;
    g.tally.blocked++;
    fill(g, strong ? 28 : 11);
    const block = (a.block = bracing(g, origin, source, owner, strong));
    if (block.stop?.edging) g.tally.rimHits++;
    const chip = cover.absorb(g, block);
    if (mount && block.endure) {
      block.support = mount;
      if (a.guard) a.press = mount;
    }
    g.emit("deflect", { x: h.x, z: h.z, angle: h.angle, strong, block });
    if (!strong) return chip;
    a.parried++;
    a.parriedAt = g.time;
    H.parry(g);
    h.inv = Math.max(h.inv, 0.176);
    h.mp = Math.min(100, h.mp + 12);
    g.riposte = 1.8;
    a.defense = 0.746;
    // A timed feather catch turns the projectile in flight. Its damage
    // and stagger are paid only when that return finds a target.
    if (block.plume || block.round) return 0;
    const target = owner?.hp > 0 ? owner : source === "claw" ? origin : g.nearest(h, 13);
    if (target && target.hp > 0 && !target.shield && B.line(g, h, target)) {
      if (source === "missile") g.emit("bolt", { a: h, b: target, rebound: block });
      g.hit(target, g.attributes.attack * 1.47, "riposte", h);
      if (target.kind !== 2) target.stun = Math.max(target.stun, 0.491);
    }
    return 0;
  }
  function wind(g, point = null) {
    if (g.practice?.shooting?.trials.length === archery.limit) return false;
    const a = g.art;
    if (g.town || g.result || a.held || a.assault || a.change || a.wait > 0 || a.guard > 0 || g.h.dash > 0)
      return false;
    if (a.valor < cost) {
      g.say("战意不足 · 普攻命中或架挡来积攒");
      return false;
    }
    channel.interrupt(g);
    melee.interrupt(g);
    B.interrupt(g);
    a.aim = point;
    a.held = true;
    a.elapsed = 0;
    a.serial++;
    g.h.swing = 0;
    g.h.cast = -1;
    g.h.angle = direction(g, point);
    g.emit("drawSteel", { id: weapon(g.s), h: g.h });
    return true;
  }
  function cancel(g) {
    g.art.held = false;
    g.art.aim = null;
    g.art.elapsed = 0;
  }
  const amount = (g) => Math.min(1, g.art.elapsed / forms[weapon(g.s)].wind);
  function lead(g, priming = false) {
    if (!g.practice?.shooting?.guided) return null;
    return archery.predict(g, g.art.held ? amount(g) : priming ? 0 : -1);
  }
  function shape(g) {
    const id = weapon(g.s),
      charge = amount(g),
      { x, z, angle } = g.h;
    if (T.uses(id)) return T.shape(g, id, charge);
    if (B.ranged(id)) return B.shape(g, id, charge);
    const forward = id === 2 ? 2.26 : 0,
      r = id === 0 ? 0.88 + charge * 0.71 : id === 1 ? 3.41 + charge * 1.59 : 2.78 + charge * 1.22;
    return {
      x: x + Math.sin(angle) * forward,
      z: z + Math.cos(angle) * forward,
      angle,
      id,
      r,
      charge,
      length: 5.2 + 3.8 * charge,
    };
  }
  // A live jaw compresses against the wrist before its full weight
  // reaches the shoulder. Preserve the end time of the original action.
  function wolfRecoil(left) {
    const t = 0.238 - left,
      k = Math.min(1, t / 0.055);
    return 1 - (t * k * (2 - k)) / 0.238;
  }
  // A charged sword, axe or hammer spends its power immediately. Keep
  // the final wrist load only for drawing the release in this encounter.
  // Pose queries never advance this value or modify the combat record.
  const releasedLoad = new WeakMap();
  function pose(g) {
    const a = g.art;
    if (a.change?.ready) return { ...g.h, change: a.change, cast: -1, swing: 0 };
    if (a.assault) return { ...g.h, cut: a.assault, cast: 0, combo: 2, swing: 0, angle: a.assault.angle };
    if (a.cut) return { ...g.h, cut: a.cut, cast: 0, combo: a.cut.combo, swing: 0, angle: a.cut.angle };
    const ease =
      !g.h.dash && !a.held && !a.change && !a.volley.draw && !channel.occupied(g)
        ? (a.brace?.ease || 0) / cover.lowering
        : 0;
    const bowSnap = B.recovery(g);
    const load = a.released > 0 ? releasedLoad.get(a) : null;
    if (!ease && !a.guard && !a.held && !a.released && !a.recoil && !a.volley.draw) {
      const spell = channel.pose(g);
      return spell ? { ...g.h, cast: spell.id, spell } : bowSnap ? { ...g.h, bowSnap } : g.h;
    }
    return {
      ...g.h,
      bowSnap,
      action: {
        id: weapon(g.s),
        guard: a.guard / brace,
        elevation: cover.elevation(a.brace),
        ease,
        recoil: a.block?.bite ? wolfRecoil(a.recoil) : a.recoil / 0.238,
        block: a.block,
        press: a.press,
        held: a.held,
        weight: amount(g),
        drawn: load?.charge ?? 0,
        fading: a.released > 0.353 ? (load?.fading ?? null) : null,
        strike: a.released / 0.425,
        nocked: B.nocked(g),
        drawing: a.volley.draw ? 1 - a.volley.draw.life / a.volley.draw.span : 0,
      },
    };
  }
  function covers(p, e) {
    if (T.uses(p.id)) return T.covers(p, e);
    if (B.ranged(p.id)) return B.covers(p, e);
    if (p.id !== 0) return dist(p, e) <= p.r;
    const x = e.x - p.x,
      z = e.z - p.z,
      axis = Math.sin(p.angle),
      side = Math.cos(p.angle);
    const reach = x * axis + z * side;
    return reach >= -0.25 && reach <= p.length && Math.abs(x * side - z * axis) <= p.r;
  }
  function release(g) {
    const a = g.art;
    if (!a.held || g.result || g.town || a.valor < cost) return false;
    const p = shape(g),
      style = forms[p.id],
      stroke = spring.resolve(spring.worn(g), p.charge, style, g.attributes, strength(g.s, 0));
    cancel(g);
    a.valor -= cost - stroke.refund;
    a.wait = stroke.wait;
    a.spring = stroke.id ? stroke : null;
    const back = p.id < 3 && g.h.grip;
    releasedLoad.set(a, { charge: p.charge, fading: null });
    a.released = 0.425;
    a.strikes++;
    const h = g.h;
    h.swing = 0.32;
    h.cast = 0;
    h.combo = p.id === 1 ? 1 : 2;
    h.cd[0] = Math.max(0.286, h.cd[0]);
    g.combo = 0;
    g.emit("warArt", p);
    g.echo.full = p.charge >= 0.999 && H.equipped(g.s, 1) ? 2.8 : 0;
    const { damage: dmg, force } = stroke;
    if (T.uses(p.id)) {
      T.begin(g, p, dmg, force);
      return true;
    }
    if (B.ranged(p.id)) {
      B.unleash(g, p, dmg, force);
      return true;
    }
    for (const e of g.enemies)
      if (e.hp > 0 && !e.shield && covers(p, e)) {
        g.hit(e, dmg, "art", h, force);
      }
    // The wave can replace a kick which has barely reached the wrist.
    // Copy its six scalar parameters only when a fresh impact took over.
    if (back && back !== h.grip) {
      const { t, force, dir, drop, thrust, arm } = back;
      releasedLoad.get(a).fading = { t, force, dir, drop, thrust, arm };
    }
    if (p.id === 1 && p.charge >= 0.999) {
      a.follow.push({ ...p, power: dmg * 0.47, delay: 0.286, kind: "returnCut" });
    }
    return true;
  }
  function element(g, i, dmg, dest) {
    const id = g.s.discipline.path[i];
    if (!id || g.town) return;
    const after = (kind, x, z, delay, r, power, follow = null) => {
      const pulse = { kind, x, z, delay, r, power, follow };
      g.art.follow.push(pulse);
      g.emit("echoZone", pulse);
    };
    if (i === 1 && id === 3) after("iceEcho", g.h.x, g.h.z, 1, 5.4, dmg * 1.65 * 0.7, g.h);
    if (i !== 2) return;
    if (id === 1) for (let j = 1; j <= 4; j++) after("embers", dest.x, dest.z, 0.5 * j, 3.74, dmg * 0.45);
    if (id === 2) {
      for (let j = 0; j < 3; j++) {
        const a = g.h.angle + (j * Math.PI * 2) / 3;
        after(
          "stars",
          dest.x + 2.43 * Math.sin(a),
          dest.z + 2.43 * Math.cos(a),
          0.24 + j * 0.194,
          2.29,
          dmg * 1.3,
        );
      }
    }
  }
  function contact(g, e, source, dmg, crit, combo) {
    const a = g.art,
      { path } = g.s.discipline;
    if (source === "blade" || B.basic(source)) {
      fill(g, (combo ? 13 : 7) + (crit ? 3 : 0));
      if (e.mark > 0) {
        e.mark = 0;
        a.marks++;
        const nearby = g.enemies
          .filter(
            (other) =>
              other !== e && other.hp > 0 && !other.shield && dist(e, other) < 5.6 && B.line(g, e, other),
          )
          .sort((a, b) => dist(e, a) - dist(e, b))
          .slice(0, 2);
        if (e.hp > 0 && !e.shield) nearby.unshift(e);
        for (const other of nearby) {
          const origin = other === e ? g.h : e;
          if (!B.line(g, origin, other)) continue;
          g.emit("bolt", { a: origin, b: other });
          g.hit(other, g.attributes.attack * strength(g.s, 3) * 1.375, "discharge", origin);
        }
      }
    } else if (source === "frost") {
      if (path[1] === 1) {
        const refresh = a.ice < 6;
        a.ice = 6;
        a.barrier = iceGuard(g.attributes);
        if (refresh) g.emit("rime", g.h);
      }
      if (path[1] === 2 && !e.anchor && e.kind !== 2 && e.hp > 0) {
        const d = dist(g.h, e),
          pull = Math.max(0, d - 1.25) * (e.elite ? 0.5 : 1);
        if (pull > 0) {
          e.knockX = ((g.h.x - e.x) * pull * 13) / d;
          e.knockZ = ((g.h.z - e.z) * pull * 13) / d;
        }
      }
    } else if (source === "chain") {
      if (path[3] === 1) {
        const before = g.h.mp;
        g.h.mp = Math.min(100, before + 5);
        if (g.practice?.sequence) {
          const sequence = typeof module !== "undefined" ? require("./sequence") : FrostSequence;
          sequence.refund(g, g.h.mp - before);
        }
      }
      if (path[3] === 2 && e.hp > 0 && !e.shield) {
        e.mark = 4;
        g.emit("chargeMark", e);
      }
      if (path[3] === 3 && e.hp > 0 && !e.shield && g.art.prime === e)
        a.follow.push({
          kind: "thunder",
          x: e.x,
          z: e.z,
          r: 0.01,
          delay: 0.36,
          power: dmg * 0.82,
          follow: e,
        });
    }
  }
  function crossings(g, dt, sweep) {
    if (sweep.cut && sweep.cut === g.art.cut) melee.step(g, dt, sweep.old);
    if (sweep.shots && sweep.shots === g.art.volley && !g.result) B.step(g, dt, sweep.old);
  }
  function step(g, dt, sweep = /** @type {any} */ (null)) {
    const a = g.art,
      h = g.h;
    a.guardUntil =
      a.guard > 0 && !a.brace.raised && !a.brace.follow && !(a.press?.stroke >= 0)
        ? g.time - dt + a.guard
        : 0;
    for (const k of ["guard", "recoil", "defense", "wait", "ice", "released"]) a[k] = Math.max(0, a[k] - dt);
    cover.advance(g, dt);
    if (!a.recoil) a.block = null;
    if (!a.guard) a.press = null;
    if (!a.ice) a.barrier = 0;
    if (!g.town) {
      T.step(g, dt);
      if (!sweep?.cut) melee.step(g, dt);
      if (!sweep?.shots) B.step(g, dt);
    }
    if (a.held) {
      a.elapsed += dt;
      if (a.aim || g.move.x || g.move.z || g.sight) h.angle = direction(g, a.aim);
      if (amount(g) === 1) release(g);
    }
    for (const e of g.enemies) if (e.mark > 0) e.mark = Math.max(0, e.mark - dt);
    a.follow = a.follow.filter((b) => {
      b.delay -= dt;
      if (b.delay > 0) return true;
      if (b.follow?.hp <= 0) return false;
      const at = b.kind === "returnCut" ? h : b.follow || b;
      if (b.kind === "thunder") {
        if (g.enemies.includes(at) && !at.shield && B.line(g, h, at)) {
          g.emit("bolt", { a: h, b: at });
          g.hit(at, b.power, "discharge", h);
        }
        return false;
      }
      const kind = b.kind;
      g.emit("reprise", { x: at.x, z: at.z, r: b.r, kind });
      const src = kind === "returnCut" ? "returnCut" : kind === "iceEcho" ? "iceEcho" : "afterburn";
      for (const e of g.enemies) {
        if (e.hp > 0 && !e.shield && dist(e, at) <= b.r) g.hit(e, b.power, src, at);
      }
      return false;
    });
  }
  // A hint is a read-only query against the same angle and timing the
  // next basic attack would use. Never schedule an automatic attack here.
  function intercept(g) {
    const h = g.h,
      id = weapon(g.s),
      a = g.art;
    if (
      g.town ||
      g.result ||
      B.ranged(id) ||
      h.cd[0] > 0 ||
      h.dash > 0 ||
      a.guard ||
      a.change ||
      a.assault ||
      a.released > 0.242 ||
      a.held ||
      channel.occupied(g) ||
      g.skillCost(0) > h.mp
    )
      return null;
    const e = g.opponent;
    if (!e) return null;
    const reach = g.zone === 3 ? T.lock(id) + 1.01 : T.lock(id);
    if (dist(h, e) > reach || !B.line(g, h, e)) return null;
    const combo = g.combo > 0 ? (h.combo + 1) % 3 : 0;
    const c = melee.timeline(
      id,
      combo,
      g.cooldown(0),
      g.s.discipline.path[0] === 2,
      g.attributes?.balance?.beat,
    );
    const duel = typeof module !== "undefined" ? require("./duel") : FrostDuel;
    return duel.predict(g, { ...c, angle: angle(h, e) })?.enemy ?? null;
  }
  // Slow the playable window more than the approach. Even the shortest
  // thrust can be read across several 180 ms display frames. Only the
  // lesson uses this clock, never the route workers or live encounters.
  function tempo(g) {
    if (g.practice?.shooting) return g.practice.slow ? 0.48 : 1;
    if (g.practice?.relay) return relay.tempo(g);
    if (g.practice?.mode === 4 && g.zone === 2 && g.practice.slow) {
      const P = typeof module !== "undefined" ? require("./plume") : FrostPlume;
      const threat = P.incoming(g);
      if (threat) return threat.eta < 0.248 ? 0.153 : 0.547;
      if (g.shots.some((s) => s.plume?.outbound)) return 0.243;
      if (g.enemies[0]?.hunt) return 0.574;
    }
    if (g.practice?.mode === 4 && g.zone === 1 && g.practice.slow) {
      const p = g.enemies[0]?.hunt;
      if (p) return p.fired ? 0.293 : p.time < 0.24 ? 0.268 : 0.752;
    }
    if (g.practice?.mode === 4 && g.zone === 0 && g.practice.slow) {
      const e = g.enemies[0];
      if (e?.landingBite) return 0.27;
      if (e?.hunt) return e.hunt.time < 0.12 ? 0.154 : 0.508;
    }
    if (g.practice?.mode === 8) return missiles.slow(g);
    if (g.practice?.sluice) return shore().clock(g);
    if (g.practice?.slow && g.practice.mode === 3) {
      const e = g.enemies[0];
      if (e?.wind?.lord) {
        if (intercept(g) === e) return 0.086;
        const threat = typeof module !== "undefined" ? require("./threat") : FrostThreat;
        const meeting = threat.forecast(g, e, e.wind);
        return meeting && meeting.eta < perfect && g.art.defense <= 0 ? 0.175 : 0.34;
      }
      return e?.opening > 0 ? 0.64 : 1;
    }
    if (!g.practice?.slow || g.practice.mode !== 6) return 1;
    const e = g.enemies[0];
    if (!e) return 1;
    if (e.wind?.move) return intercept(g) === e ? 0.049 : 0.27;
    if (g.art.cut?.crossing?.met && e.turned) return 0.27;
    return e.turned && e.opening > 0 ? 0.56 : 1;
  }
  const shore = () => (typeof module !== "undefined" ? require("./breakwater") : FrostBreakwater);
  const drills = [
    ["单体试刃", "绕到固定守卫侧面连续攻击，打落肩甲后从同侧追击。Tab 查看耐久。"],
    ["群体试刃", "三名固定目标。试试天陨、霜旋、雷链连击，观察热裂和导电次数。"],
    ["格挡对练", "点按架反，持盾武器可长按连续接招。避开挥击后反打，伤害 +32%。"],
    ["首领对练", "击败对应首领后可练狂暴阶段。侧闪、架反或交锋，慢练可选。"],
    ["异兽对练", "对练当地异兽，熟悉扑咬、震波或冰羽。"],
    ["碰撞试炼", "重击前排撞墙。可试击铜锣、石柱，拆散右侧货堆。"],
    ["兵刃交锋", "看准时机用普攻截住来招，再趁敌人失衡追斩。可切换慢练与实速。"],
    ["破盾绕袭", "从正面击碎护盾，或疾步绕到侧后。法术可以越过盾面。"],
    ["引火对练", "架反第一发，疾步引第二发误伤后排。高抛时离开红圈。"],
    ["守闸对练", "三次断桩钳。用盾接住一侧，或架反迫使双螯收回，保住身后的木闸。"],
  ];
  // A change of target is a fresh pass, just like a reset. The type
  // and lock travel with this yard session and never enter a save.
  function switchTarget(g, kind) {
    if (g.practice?.mode !== 0 || g.practice.sequence || !ok(kind, 2) || kind === (g.practice.dummy || 0)) return false;
    return practice(g, g.zone, 0, true, false, false, kind);
  }
  function shoot(g, zone, head = g.attributes.head ?? 0) {
    const lane = g.practice?.shooting;
    if (weapon(g.s) !== B.bow || !archery.valid(head) || (lane && zone !== g.zone)) return false;
    if (!practice(g, zone, 1, !!lane)) return false;
    if (!lane) archery.prepare(g, head);
    else {
      g.practice.shooting.head = head;
      g.combatStats = null;
    }
    return true;
  }
  function rotation(g, zone) {
    return practice(g, zone, 2, false, false, false, -1, true);
  }
  function practice(
    g,
    zone,
    mode,
    restart = false,
    range = false,
    profile = false,
    dummy = -1,
    visitors = false,
    cannon = false,
    charge = false,
  ) {
    const lanes = mode === 1 && restart ? g.practice?.shooting : null;
    const pace = !!g.practice?.slow;
    const artillery = mode === 9 && (restart ? !!g.practice?.sluice?.artillery : cannon);
    const ram = mode === 9 && (restart ? !!g.practice?.sluice?.ram : charge);
    if ((cannon && !artillery) || (charge && !ram) || (artillery && ram)) return false;
    const mixed = mode === 2 && (restart ? !!g.practice?.relay : visitors);
    if ((visitors && !mixed) || (mixed && !restart && !rush.freeHand(weapon(g.s)))) return false;
    const guided = mixed && (!restart || !!g.practice.slow);
    // Rotate the starting pair about their midpoint, keeping sword reach
    // and the player's screen-space movement axes unchanged.
    const paired = mode === 0 && (restart ? !!g.practice?.profile : profile);
    const offset = 1.224,
      dx = Math.sin(offset) * 1.0595,
      dz = Math.cos(offset) * 1.0595;
    const bank = mode === 5 && (range || (restart && g.practice?.range));
    if (range && (!bank || weapon(g.s) !== B.bow)) return false;
    if (
      (!g.town && !(restart && g.practice)) ||
      !ok(zone, 2) ||
      !ok(mode, drills.length - 1) ||
      (dummy !== -1 && (mode !== 0 || !ok(dummy, 2))) ||
      (mode === 6 && B.ranged(weapon(g.s))) ||
      g.result ||
      (zone > 0 && !g.s.wins[zone - 1]) ||
      (mode === 3 && !g.s.wins[zone])
    )
      return false;
    const target =
      mode === 0 ? (dummy !== -1 ? dummy : restart && g.practice?.mode === 0 ? g.practice.dummy || 0 : 0) : 0;
    // Tab selects a point of attention. A click also issues an attack
    // order. Retarget each independently so a passive lesson stays passive.
    const carry = mode === 0 && restart && (target !== 0 || dummy !== -1);
    const lock = carry && g.lock === g.enemies[0],
      sight = carry && g.sight === g.enemies[0];
    const keepSlow =
      (mode === 3 || mode === 9 || (mode === 4 && zone <= 2)) &&
      restart &&
      g.practice?.mode === mode &&
      !!g.practice.slow;
    g.home();
    g.zone = zone;
    g.practice = { mode, started: -1, downs: 0, resets: 0, slow: mode === 6 || mode === 8 || keepSlow };
    if (mode === 9) g.practice.slow = !restart || keepSlow;
    g.wave = mode === 3 ? 2 : 0;
    g.spawn();
    g.intro = 0.67;
    if (mixed) {
      g.practice.relay = relay.state();
      g.practice.slow = guided;
    }
    g.h.z = mixed ? 0.736 : 2.55;
    g.h.angle = Math.PI;
    if (paired) {
      g.practice.profile = true;
      Object.assign(g.h, { x: -dx, z: dz, angle: Math.PI - offset });
    }
    if (mode === 8) Object.assign(g.h, { x: 0.531, z: 0, angle: -Math.PI / 2 });
    if (mode === 6) Object.assign(g.h, { x: -0.746, z: 0.149, angle: Math.atan2(1.492, -0.298) });
    if (mode === 5) g.practice.freight = crates.load();
    if (mode === 5) Object.assign(g.h, { x: 1.504, z: 1.891, angle: Math.atan2(-1.3, -1.808) });
    if (mode !== 9) g.recall();
    const layout = mixed
      ? relay.posts
      : [
          [paired ? [0, dx, -dz] : [0, 0, 0.431]],
          [
            [0, 0, 0.67],
            [0, -1.61, 0.26],
            [1, 1.74, 0.37],
          ],
          [
            [0, 0, 0.45],
            [1, 2.26, -3.31],
          ],
          [[2, 0, -1.16]],
          [[0, 0, -2.11]],
          [
            [0, 0.204, 0.083],
            [1, -0.396, -0.743],
          ],
          [[0, 0.746, -0.149]],
          [[0, 0, 0.319]],
          [
            [1, -5.201, 0],
            [0, 3.366, 0],
          ],
          [[zone ? 2 : 0, 0, 0]],
        ][mode];
    g.enemies = layout.map(([kind, x, z], i) => {
      const e = g.enemies[i];
      return {
        ...e,
        ...(mixed ? { tutor: i, elite: 0 } : {}),
        creature: mode === 4 ? zone + 1 : 0,
        strain: mode === 5 && i === 0 ? 93.9 : 0,
        strainDelay: mode === 5 && i === 0 ? 3600 : 0,
        kind,
        x,
        z,
        walk: 0,
        angle: angle({ x, z }, g.h),
        hp: mode === 3 ? 100000 : 250000,
        max: 250000,
      };
    });
    if (mode === 0) {
      g.practice.dummy = target;
      g.enemies[0].elite = target === 2 ? 1 : 0;
      if (lock) g.lock = g.enemies[0];
      if (sight) g.sight = g.enemies[0];
    }
    if (mode === 6) Object.assign(g.enemies[0], { cool: 0.342, elite: 0 });
    if (mode === 7) Object.assign(g.enemies[0], { buckler: bulwark.create(zone, true), cool: 0.462 });
    if (mode === 8) {
      g.sight = g.enemies[0];
      Object.assign(g.enemies[0], { cool: 0.579, squad: formation.create(0) });
    }
    if (mode === 9) {
      shore().rig(g, g.enemies[0], artillery, ram);
      g.recall();
    }
    if (bank && weapon(g.s) === B.bow) reflect.drill(g);
    if (lanes && weapon(g.s) === B.bow) archery.prepare(g, lanes.head, { ...lanes, slow: pace });
    g.ration = g.s.civic.packed;
    g.provisionShip();
    g.combatStats = null;
    g.h.hp = g.attributes.hp;
    g.h.pots = g.attributes.pots;
    g.art.valor = 100;
    return true;
  }
  function score(g) {
    const t = g.practice,
      log = g.tally;
    if (!t) return null;
    const total = log.dealt.reduce((n, r) => n + r, 0);
    const elapsed = t.started < 0 ? 0 : (t.finished ?? g.time) - t.started;
    return { total, elapsed, perSecond: Math.round(total / Math.max(1, elapsed)), peak: log.peak };
  }
  return {
    practice,
    batter: (g, zone) => practice(g, zone, 9, false, false, false, -1, false, false, true),
    artillery: (g, zone) => practice(g, zone, 9, false, false, false, -1, false, true),
    rotation,
    relay,
    switchTarget,
    shoot,
    archery,
    lead,
    intercept,
    canRaise,
    faces,
    tempo,
    drills,
    score,
    initial,
    valid,
    select,
    reset,
    respecFee,
    advance,
    refund,
    reaches,
    masterLimit,
    strength,
    preview,
    variant,
    freezeWindow,
    iceGuard,
    skill,
    weapon,
    cost,
    brace,
    perfect,
    recovery,
    forms,
    schools,
    state,
    fill,
    guard,
    lower: cover.release,
    incomingGuard,
    cancelChange,
    drive: rush.start,
    resolve: rush.resolve,
    capture: melee.capture,
    crossings,
    defend,
    wind,
    cancel,
    amount,
    pose,
    shape,
    covers,
    release,
    element,
    contact,
    step,
  };
})();
if (typeof module !== "undefined") module.exports = FrostFencing;
