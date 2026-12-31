"use strict";
// The two games share this model. It has no dependencies on Three, the DOM, or a wall clock.
const Frost = (() => {
  const kites = typeof module !== "undefined" ? require("./kites") : FrostKites;
  const estuary = typeof module !== "undefined" ? require("./estuary") : FrostEstuary;
  const outlands = typeof module !== "undefined" ? require("./outlands") : FrostOutlands;
  const storm = typeof module !== "undefined" ? require("./storm") : FrostStorm;
  const packtrain = typeof module !== "undefined" ? require("./packtrain") : FrostPacktrain;
  const stitch = typeof module !== "undefined" ? require("./stitch") : FrostStitch;
  const tour = typeof module !== "undefined" ? require("./tour") : FrostTour;
  const wayfire = typeof module !== "undefined" ? require("./wayfire") : FrostWayfire;
  const roost = typeof module !== "undefined" ? require("./roost") : FrostRoost;
  const pennants = typeof module !== "undefined" ? require("./pennants") : FrostPennants;
  const flagstaff = typeof module !== "undefined" ? require("./flagstaff") : FrostFlagstaff;
  const gale = typeof module !== "undefined" ? require("./gale") : FrostGale;
  const moot = typeof module !== "undefined" ? require("./moot") : FrostMoot;
  const streamer = typeof module !== "undefined" ? require("./streamer") : FrostStreamer;
  const battleflag = typeof module !== "undefined" ? require("./battleflag") : FrostBattleflag;
  const kindling = typeof module !== "undefined" ? require("./kindling") : FrostKindling;
  const arena = typeof module !== "undefined" ? require("./arena") : FrostArena;
  const raid = typeof module !== "undefined" ? require("./raid-combat") : FrostRaidCombat;
  const abbey = typeof module !== "undefined" ? require("./abbey") : FrostAbbey;
  const prism = typeof module !== "undefined" ? require("./prism") : FrostPrism;
  const knell = typeof module !== "undefined" ? require("./knell") : FrostKnell;
  // A late contact from a duel that was left and re-entered cannot
  // credit the current run or strike a copy in a different encounter.
  const foreignDuelist = (g,e) => (e.legend!=null&&g.range?.spoor?.foe!==e&&!storm.receipt(g,e)) ||
    (e.lookingGlass&&g.prism?.owner!==e) ||
    (e.plunder != null && !raid.own(g,e)) ||
    (e.chainbearer && g.abbey?.owner !== e) ||
    (e.knell&&g.trail?.night?.owner!==e) ||
    (e.reliquary&&g.trail?.night?.keeper!==e) ||
    (e.boarder!=null&&g.boarding?.captain!==e&&g.boarding?.gunner!==e);
  const gallery = typeof module !== "undefined" ? require("./gallery") : FrostGallery;
  const journal = typeof module !== "undefined" ? require("./journal") : FrostJournal;
  const armor = typeof module !== "undefined" ? require("./armor") : FrostArmor;
  const channel = typeof module !== "undefined" ? require("./channel") : FrostChannel;
  const crates = typeof module !== "undefined" ? require("./crates") : FrostCrates;
  const temper = typeof module !== "undefined" ? require("./temper") : FrostTemper;
  const conditions = typeof module !== "undefined" ? require("./conditions") : FrostConditions;
  const neighbors = typeof module !== "undefined" ? require("./neighbors") : FrostNeighbors;
  const trails = typeof module !== "undefined" ? require("./trail") : FrostTrail;
  const fleet = typeof module !== "undefined" ? require("./voyage") : FrostVoyage;
  const canto = typeof module !== "undefined" ? require("./canto") : FrostCanto;
  const traction = typeof module !== "undefined" ? require("./traction") : FrostTraction;
  const arsenal = typeof module !== "undefined" ? require("./arsenal") : FrostArsenal;
  const lattice = typeof module !== "undefined" ? require("./lattice") : FrostLattice;
  const wreck = typeof module !== "undefined" ? require("./wreck") : FrostWreck;
  const winter = typeof module !== "undefined" ? require("./winter") : FrostWinter;
  const bastion = typeof module !== "undefined" ? require("./bastion") : FrostBastion;
  const kits = typeof module !== "undefined" ? require("./kits") : FrostKits;
  const hallmark = typeof module !== "undefined" ? require("./hallmark") : FrostHallmark;
  const salvage = typeof module !== "undefined" ? require("./salvage") : FrostSalvage;
  const gadgets = typeof module !== "undefined" ? require("./gadgets") : FrostGadgets;
  const postroad = typeof module !== "undefined" ? require("./postroad") : FrostPostroad;
  const caravan = typeof module !== "undefined" ? require("./caravan") : FrostCaravan;
  const fencing = typeof module !== "undefined" ? require("./fencing") : FrostFencing;
  const sequence = typeof module !== "undefined" ? require("./sequence") : FrostSequence;
  const techniques = typeof module !== "undefined" ? require("./techniques") : FrostTechniques;
  const engram = typeof module !== "undefined" ? require("./engram") : FrostEngram;
  const delve = typeof module !== "undefined" ? require("./delve") : FrostDelve;
  const cave = typeof module !== "undefined" ? require("./catacomb") : FrostCatacomb;
  const hollows = typeof module !== "undefined" ? require("./hollows") : FrostHollows;
  const melee = typeof module !== "undefined" ? require("./melee") : FrostMelee;
  const shots = typeof module !== "undefined" ? require("./ballistics") : FrostBallistics;
  const company = typeof module !== "undefined" ? require("./company") : FrostCompany;
  const talismans = typeof module !== "undefined" ? require("./talismans") : FrostTalismans;
  const relicRuns = typeof module !== "undefined" ? require("./relics") : FrostRelics;
  const heritage = typeof module !== "undefined" ? require("./heritage") : FrostHeritage;
  const partners = typeof module !== "undefined" ? require("./partners") : FrostPartners;
  const quarry = typeof module !== "undefined" ? require("./quarry") : FrostQuarry;
  const civic = typeof module !== "undefined" ? require("./civic") : FrostCivic;
  const borough = typeof module !== "undefined" ? require("./borough") : FrostBorough;
  const tideworks = typeof module !== "undefined" ? require("./tideworks") : FrostTideworks;
  const atelier = typeof module !== "undefined" ? require("./atelier") : FrostAtelier;
  const dispatches = typeof module !== "undefined" ? require("./dispatches") : FrostDispatches;
  const wild = typeof module !== "undefined" ? require("./wild") : FrostWild;
  const physics = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const threat = typeof module !== "undefined" ? require("./threat") : FrostThreat;
  const bulwark = typeof module !== "undefined" ? require("./bulwark") : FrostBulwark;
  const missiles = typeof module !== "undefined" ? require("./missiles") : FrostMissiles;
  const formation = typeof module !== "undefined" ? require("./formation") : FrostFormation;
  const warband = typeof module !== "undefined" ? require("./warband") : FrostWarband;
  const regalia = typeof module !== "undefined" ? require("./regalia") : FrostRegalia;
  const roadborn = typeof module !== "undefined" ? require("./roadborn") : FrostRoadborn;
  const nightfall = typeof module !== "undefined" ? require("./nightfall") : FrostNightfall;
  const writ = typeof module !== "undefined" ? require("./writ") : FrostWrit;
  const seaway = typeof module !== "undefined" ? require("./seaway") : FrostSeaway;
  const curfew = typeof module !== "undefined" ? require("./curfew") : FrostCurfew;
  const alleys = typeof module !== "undefined" ? require("./alleys") : FrostAlleys;
  const townPaths = typeof module !== "undefined" ? require("./townpaths") : FrostTownPaths;
  const marionette = typeof module !== "undefined" ? require("./marionette") : FrostMarionette;
  const boarding = typeof module !== "undefined" ? require("./boarding") : FrostBoarding;
  const impact = typeof module !== "undefined" ? require("./impact") : FrostImpact;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const bearing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  const enrageAt = 0.45;
  const zones = [
    { name: "暮林遗迹", boss: "棘冠守门人", note: "双斧突袭 · 躲开赤色震地", color: "#84d5ba", lv: 1 },
    { name: "燎骨熔炉", boss: "熔心暴君", note: "熔岩禁区 · 留意脚下的火印", color: "#ffa466", lv: 3 },
    { name: "永夜王庭", boss: "无冕的霜王", note: "冰环弹幕 · 用疾步穿越", color: "#9fc8ff", lv: 5 },
    { name: "沉潮海堤", boss: "覆潮海龙", note: "避开吐息，穿过浪墙", color: "#73efda", lv: 8 },
    { name: "日蚀钟庭", boss: "司辰者", note: "打碎钟摆，逃出时针的轨迹", color: "#ffcf83", lv: 9 },
    { name: "霜港外闸", boss: bastion.units[2], note: "守住两闸，鸣钟抢修", color: "#f6a875", lv: 3 },
    {
      name: "断潮海眼",
      boss: wreck.names[4],
      note: "击断拖锚腕和臼炮腕，让心钟失守",
      color: "#66dad1",
      lv: 2,
    },
    canto.place,
    nightfall.place,
  ];
  const sigils = [
    {
      name: "荆棘反刺",
      cue: "受创反击",
      range: 5.2,
      damage: [120, 165, 210],
      detail: "失去生命时反击周围敌人，每 2 秒最多触发一次。",
    },
    {
      name: "地火余烬",
      cue: "天陨追爆",
      range: 4,
      damage: [180, 240, 300],
      detail: "施放天陨后，原落点会在 0.9 秒后再次爆发。",
    },
    {
      name: "凛霜破阵",
      cue: "霜旋接普攻",
      range: 4.6,
      damage: [160, 215, 270],
      detail: "普攻击中仍被冰冻的敌人时引爆冰晶。每次霜旋可触发一次。",
    },
    {
      name: "踏浪回潮",
      cue: "疾步避伤",
      range: 7,
      damage: [165, 230, 295],
      detail: "疾步无敌期间避开伤害时掀起涌浪，并回复 25 魔力。每次疾步只能触发一次。",
    },
  ];
  const milestones = [1, 3, 6];
  const sigilRank = (wins) => milestones.filter((count) => wins >= count).length;
  const jobs = [
    { name: "松影哨道", yield: [6, 2, 1] },
    { name: "沉铁矿道", yield: [2, 6, 1] },
    { name: "星语遗址", yield: [2, 2, 3] },
    { name: "月沉海峡", yield: [1, 1, 1] },
  ];
  // Keep the original three route indices, clear counters and five stock entries intact.
  // The optional extension also lets an older build open a newer save on its previous route.
  const tideState = () => ({ glass: 0, scales: 0, tower: 0, crest: 0, style: 0, kills: 0, sailing: false });
  const route = (s) => (s.tide?.sailing ? 3 : s.route);
  const styles = ["碧海", "焰金", "暮星"];
  const tidePlans = {
    tower: [
      { glass: 4, scales: 0, cost: [24, 18, 2, 1, 30] },
      { glass: 10, scales: 2, cost: [45, 35, 3, 1, 80] },
      { glass: 22, scales: 4, cost: [80, 60, 5, 2, 160] },
    ],
    crest: [
      { glass: 5, scales: 1, cost: [0, 15, 2, 0, 25] },
      { glass: 12, scales: 2, cost: [0, 26, 4, 1, 65] },
      { glass: 20, scales: 4, cost: [0, 40, 6, 2, 130] },
    ],
  };
  const shore = { x: 9.65, z: 8.7 };
  const isDrake = (zone, e) => zone === 3 && e?.kind === 2;
  const ringRadius = (p) => p.r * clamp((p.max - p.t - 0.78) / (p.max - 0.78), 0, 1);
  // Enumerate the three arena waves without rolling a spawn angle,
  // consuming a ration or invoking any of the simulation's callbacks.
  function lineup(zone, rank, wave) {
    const boss = wave === 3;
    const count = boss ? 1 : 3 + wave + zone;
    return Array.from({ length: count }, (_, i) => ({
      kind: boss ? 2 : i % 3 === 1 ? 1 : 0,
      creature: !boss && i === 2 && zone < 3 && (wave === 2 || rank > 1) ? zone + 1 : 0,
    }));
  }
  function dangerAt(p, unit) {
    if (p.shape === "hands" || p.shape === "eclipse") return fleet.touches(p, unit);
    const d = distance(p, unit);
    if (p.shape === "ring") return p.max - p.t >= 0.78 && Math.abs(d - ringRadius(p)) < 0.5;
    if (p.shape === "fan")
      return d < p.r && (d < 0.42 || Math.cos(bearing(p, unit) - p.angle) >= Math.cos(p.arc));
    return d < p.r;
  }
  const plans = [
    { name: "议事厅", roof: 1, cost: [40, 30, 3, 1], effect: "扩张地界，增加可用地块和人口" },
    { name: "铁匠铺", roof: 0, cost: [25, 20, 2, 0], effect: "提高装备强化上限，每级 +2" },
    { name: "民居", roof: 1, cost: [16, 8, 0, 0], effect: "每级供养 4 名城民，各工坊需 2 人" },
    { name: "伐木场", roof: 2, cost: [15, 10, 0, 0], effect: "每级每轮产出 3 木材" },
    { name: "矿场", roof: 0, cost: [25, 10, 1, 0], effect: "每级每轮产出 3 铁矿" },
    { name: "炼金塔", roof: 3, cost: [25, 25, 4, 1], effect: "每级多携带 1 瓶药剂，每轮产出 1 符文" },
    { name: "哨兵营", roof: 1, cost: [30, 25, 3, 1], effect: "每级提升小队 15% 攻速与英雄 4% 伤害" },
    { name: "钟楼", roof: 2, cost: [40, 30, 6, 2], effect: "每级增加全城 10% 生命与 5% 暴击率" },
    ...civic.plans,
  ];
  const resources = ["木材", "铁矿", "符文", "魂核", "金币"];
  const plots = civic.plots;
  const portal = { x: 4.5, z: -3.6 };
  // Producers take one order from the best adjacent partner. The central
  // avenue is two plots wide and separates the east and west neighbourhoods.
  const trades = [
    { producer: 3, partner: 6, resource: 0, rate: 2 },
    { producer: 4, partner: 1, resource: 1, rate: 2 },
    { producer: 5, partner: 7, resource: 2, rate: 1 },
    { producer: 2, partner: 0, resource: 4, rate: 3 },
  ];
  function district(buildings) {
    const income = resources.map(() => 0);
    const links = [];
    for (const b of buildings) {
      const trade = trades.find((t) => t.producer === b.type);
      if (!trade) continue;
      /** @type {{level:number, site:number} | null} */ let best = null;
      for (const other of buildings) {
        if (other.type !== trade.partner || distance(plots[b.site], plots[other.site]) > 8) continue;
        if (!best || other.level > best.level || (other.level === best.level && other.site < best.site))
          best = other;
      }
      if (!best) continue;
      const amount = trade.rate * Math.min(b.level, best.level);
      income[trade.resource] += amount;
      links.push({ from: b.site, to: best.site, resource: trade.resource, amount });
    }
    return { income, links };
  }
  const comboTime = 1.2;
  const skills = [
    { name: "焰刃", cd: 0.46, cost: 0, key: "J", desc: "连斩近敌，第三击造成双倍伤害，命中回复魔力。" },
    {
      name: "霜旋",
      cd: 4,
      cost: 17,
      key: "Q",
      desc: "冻结周围敌人 2 秒，首领 0.6 秒。命中灼热目标触发热裂。",
    },
    {
      name: "天陨",
      cd: 5,
      cost: 23,
      key: "E",
      desc: "陨石使目标灼热 3.5 秒。与冻结相遇会重创韧性，凝露持续 4 秒。",
    },
    {
      name: "雷链",
      cd: 7,
      cost: 28,
      key: "R",
      desc: "先击中锁定目标，再沿近处导体跳跃。凝露时雷链伤害提高 20%。",
    },
    { name: "疾步", cd: 2.1, cost: 0, key: "空格", desc: "向移动方向闪避，短暂无敌。" },
    { name: "血瓶", cd: 5, cost: 0, key: "F", desc: "恢复 55% 最大生命，回城补满。" },
  ];
  const tiers = ["精制", "魔法", "稀有", "传说"];
  const { slots, relics, statText } = arsenal;
  const affix = ["赤锋", "守誓", "迅影", "霜息"];
  const power = (g) => g.base + g.plus * 3;
  const gearName = (g) => g.name + (g.plus ? " +" + g.plus : "");
  const salvageValue = (g) => [0, 2 + g.tier, 0, 0, 8 + g.tier * 10 + g.plus * 5];
  const ordinary = (g) => !arsenal.saved(g) && g.tier < 2;
  // Route, settlement and support reports are views of the same deposit.
  // Only the last offline receipt belongs to the campaign save.
  const capacity = 999999999;
  const combatLog = () => ({
    crits: 0,
    quenches: 0,
    conducted: 0,
    openings: 0,
    binds: 0,
    blockedByShield: 0,
    bankShots: 0,
    bankHits: 0,
    draws: 0,
    bashes: 0,
    braces: 0,
    rimHits: 0,
    exhausted: 0,
    bashWear: 0,
    shieldsBroken: 0,
    flanks: 0,
    ambushes: 0,
    stray: 0,
    strayDamage: 0,
    avoidedLobs: 0,
    slips: 0,
    returns: 0,
    counters: 0,
    chips: 0,
    gaps: 0,
    fatigueBreaks: 0,
    sweetHits: 0,
    measuredHits: 0,
    bursts: [0, 0, 0, 0],
    released: 0,
    beastDamage: 0,
    beastCasts: 0,
    beastGuard: 0,
    beastHits: 0,
    hits: 0,
    blocked: 0,
    dealt: [0, 0, 0, 0],
    wounds: [0, 0, 0, 0],
    absorbed: 0,
    cushioned: 0,
    taken: 0,
    healed: 0,
    peak: 0,
  });
  const report = () => ({
    runs: jobs.map(() => 0),
    leaders: 0,
    cargo: resources.map(() => 0),
    trade: resources.map(() => 0),
    glass: 0,
    wards: 0,
    spoils: company.names.map(() => 0),
    hunts: 0,
    catches: 0,
    marks: quarry.beasts.map(() => 0),
    ...relicRuns.receipt(),
    delivered: civic.goods.map(() => 0),
    cityDays: 0,
    revenue: 0,
    capped: false,
    seconds: 0,
    end: 0,
  });
  function appendReport(to, from) {
    for (const key of ["runs", "cargo", "trade", "delivered", "spoils", "marks", "shards"])
      from[key].forEach((amount, i) => (to[key][i] += amount));
    to.leaders += from.leaders;
    to.explored += from.explored;
    to.plundered += from.plundered;
    to.retreated += from.retreated;
    to.hunts += from.hunts;
    to.catches += from.catches;
    to.glass += from.glass;
    to.wards += from.wards;
    to.cityDays += from.cityDays;
    to.revenue += from.revenue;
    to.capped ||= from.capped;
  }
  function recordDelivery(batch, delivery) {
    if (!delivery) return;
    batch.delivered[delivery.kind] = delivery.received;
    batch.cityDays = delivery.days;
    batch.revenue = delivery.profit;
    // An open market tries one delivery per victory. A full civic bin
    // restricts just that good, never the squad's other deposits.
    batch.capped ||= delivery.received < runCount(batch);
  }
  const runCount = (r) => r.runs.reduce((sum, n) => sum + n, 0);
  /** @typedef {{x:number,z:number}} Position */
  /** @typedef {{slot:number,base:number,plus:number,tier:number,name:string,bonus:number,attr:number,kit?:number,locked?:boolean,soul?:number,imprint?:ReturnType<typeof arsenal.profile>}} Gear */
  /** @typedef {Position & {t:number,r:number,max:number,shape?:string,angle?:number,arc?:number,spent?:boolean,inner?:number,width?:number,cast?:{spent:boolean}}} Hazard */
  /** @typedef {Position & {kind:number,max:number,hp:number,plunder?:number,plunderState?:any,chainbearer?:boolean,knell?:boolean,reliquary?:boolean,bellArmor?:boolean,tutor?:number,province?:number,mooring?:number,roadborn?:number,marionette?:boolean,boarder?:number,mimic?:boolean,veiled?:boolean,raider?:{wind:number,max:number,delay:number},deep?:number,hollow?:number,pack?:number,awake?:boolean,returning?:boolean,dents?:number,firstBreak?:number,fasteners?:number[],angle:number,turn:number,spellDue?:boolean,cool:number,stun:number,iceTime?:number,swing:number,flash:number,walk:number,intent?:Hazard,from?:Position,shield?:boolean,creature?:number,claws?:{hostile?:boolean},aim?:{kind:number,t:number,ram?:object},hunt?:{time:number}|null,anchor?:boolean,chimes?:number,calling?:boolean,elite?:number,buckler?:ReturnType<typeof bulwark.create>,squad?:ReturnType<typeof formation.create>,opening?:number,strain?:number,breach?:number,star?:{id:number,until:number},starEcho?:number,hotUntil?:number,dewUntil?:number,scorch?:{amount:number,t:number,left:number},wind?:{angle:number,t:number,max:number,range:number,ranged:boolean}|null}} Foe */
  /** @typedef {[number,number,number,number,number]} Joinery */
  /** @typedef {{skin:number,style:number,ornament:number,joinery?:Joinery}} Drawing */
  /** @typedef {{site:number,type:number,level:number,skin:number,style:number,turn:number,ornament?:number,joinery?:Joinery,standing?:number}} Building */
  function initial(now) {
    const state = {
      version: 1,
      fights: journal.initial(),
      gallery: gallery.initial(),
      tide: tideState(),
      saga: fleet.initial(),
      canto: canto.initial(),
      vigil: nightfall.initial(),
      pilot: seaway.initial(),
      bookmark: 0,
      range: outlands.initial(),
      storm: storm.initial(),
      wayfarers: outlands.W.initial(),
      shoals: estuary.A.initial(),
      kites: kites.initial(),
      lanes: outlands.D.L.initial(),
      packtrain: packtrain.initial(),
      moot: moot.initial(),
      gale: gale.initial(),
      tour: tour.initial(),
      stitch: stitch.initial(),
      roost: roost.initial(),
      pennants: pennants.initial(),
      flagstaff: flagstaff.initial(),
      kindling: kindling.initial(),
      abbey: abbey.initial(),
      prism: prism.initial(),
      arsenal: arsenal.initial(),
      delve: engram.initial(),
      lattice: lattice.initial(),
      bastion: bastion.initial(),
      kits: kits.initial(),
      road: postroad.initial(),
      gadgets: gadgets.initial(),
      civic: civic.initial(),
      tideworks: tideworks.initial(),
      neighbors: neighbors.initial(),
      company: company.initial(),
      relics: relicRuns.initial(),
      quarry: quarry.initial(),
      heritage: heritage.initial(),
      discipline: fencing.initial(),
      offline: /** @type {ReturnType<typeof report> | null} */ (null),
      sigil: -1,
      time: now,
      tick: 0,
      laps: 0,
      route: 0,
      party: 1,
      paused: false,
      stock: [75, 52, 6, 0, 80],
      level: 1,
      xp: 0,
      points: 1,
      talents: [0, 0, 0, 0],
      kills: 0,
      wins: [0, 0, 0],
      quest: 0,
      buildings: /** @type {Building[]} */ ([
        { site: 0, type: 0, level: 1, skin: 1, style: 1, turn: 0 },
        { site: 3, type: 1, level: 1, skin: 0, style: 0, turn: 0 },
        { site: 4, type: 2, level: 1, skin: 1, style: 0, turn: 0 },
      ]),
      equip: /** @type {Gear[]} */ (slots.map((_, i) => arsenal.blank(i))),
      bag: /** @type {Gear[]} */ ([]),
      mini: false,
      sound: true,
      music: 1,
      zoom: 1,
      best: 0,
    };
    return /** @type {typeof state & {folios?: Array<Drawing | null>, callSign?:string}} */ (state);
  }
  const ok = (n, max = 1e9) => Number.isInteger(n) && n >= 0 && n <= max;
  const validGear = (g) =>
    !!g &&
    ok(g.slot, slots.length - 1) &&
    arsenal.validItem(g) &&
    heritage.validItem(g) &&
    ok(g.base, 100000) &&
    ok(g.plus, 20) &&
    ok(g.tier, 3) &&
    ok(g.bonus, 5000) &&
    ok(g.attr, 3) &&
    (g.locked === undefined || typeof g.locked === "boolean") &&
    typeof g.name === "string" &&
    /^[\u4e00-\u9fff·]{1,18}$/.test(g.name);
  function load(raw, now) {
    if (!raw) return initial(now);
    const s = JSON.parse(raw);
    arsenal.migrate(s);
    if (s && typeof s === "object" && s.range === undefined) s.range = outlands.initial();
    if (s && typeof s === "object" && s.storm === undefined) s.storm = storm.initial();
    if (s && typeof s === "object" && s.shoals === undefined) s.shoals = estuary.A.initial();
    if (s && typeof s === "object" && s.kites === undefined) s.kites = kites.initial();
    if (s && typeof s === "object" && s.lanes === undefined) s.lanes = outlands.D.L.initial();
    if (s && typeof s === "object" && s.packtrain === undefined) s.packtrain = packtrain.initial();
    if (s && typeof s === "object" && s.wayfarers === undefined) s.wayfarers = outlands.W.initial();
    if (s && typeof s === "object" && s.moot === undefined) s.moot = moot.initial();
    if (s?.moot?.version===1){
      if(s.moot.reserve===undefined)s.moot.reserve=null;
      if(s.moot.letters===undefined)s.moot.letters=0;
    }
    if (s && typeof s === "object" && s.gale === undefined) s.gale = gale.initial();
    if (s && typeof s === "object" && s.tour === undefined) s.tour = tour.initial();
    if (s && typeof s === "object" && s.stitch === undefined) s.stitch = stitch.initial();
    if (s && typeof s === "object" && s.roost === undefined) s.roost = roost.initial();
    if (s && typeof s === "object" && s.pennants === undefined) s.pennants = pennants.initial();
    if (s && typeof s === "object" && s.flagstaff === undefined) s.flagstaff = flagstaff.initial(true);
    if (s && typeof s === "object" && s.gallery === undefined) s.gallery = gallery.initial();
    if (s && typeof s === "object" && s.fights === undefined) s.fights = journal.initial();
    if (s && typeof s === "object" && s.canto === undefined) s.canto = canto.initial();
    if (s && typeof s === "object" && s.vigil === undefined) s.vigil = nightfall.initial();
    if (s && typeof s === "object" && s.pilot === undefined) s.pilot = seaway.initial();
    if (s && typeof s === "object" && s.road === undefined) s.road = postroad.initial();
    if (s && typeof s === "object" && s.gadgets === undefined) s.gadgets = gadgets.initial(s);
    if (s && typeof s === "object" && s.kindling === undefined) s.kindling = kindling.initial(false);
    if (s && typeof s === "object" && s.abbey === undefined) s.abbey = abbey.initial();
    if (s && typeof s === "object" && s.prism === undefined) s.prism = prism.initial();
    if (s && typeof s === "object" && s.bookmark === undefined) s.bookmark = 0;
    if (s && typeof s === "object" && s.delve === undefined) s.delve = engram.initial();
    if (s && typeof s === "object" && s.heritage === undefined) s.heritage = heritage.initial();
    if (s && typeof s === "object" && s.lattice === undefined) s.lattice = lattice.initial();
    if (s && typeof s === "object" && s.bastion === undefined) s.bastion = bastion.initial();
    if (
      s?.bastion?.version === 1 &&
      s.bastion.intact === undefined &&
      s.bastion.patina === undefined &&
      s.bastion.badges === undefined
    )
      Object.assign(s.bastion, { intact: bastion.initial().intact, patina: 0, badges: 0 });
    if (s && typeof s === "object" && s.neighbors === undefined) s.neighbors = neighbors.initial();
    if (s?.neighbors && typeof s.neighbors === "object" && s.neighbors.lamps === undefined) s.neighbors.lamps = neighbors.initial().lamps;
    if (s?.bastion?.version === 1 && s.bastion.device === undefined) s.bastion.device = 0;
    if (s?.bastion?.version === 1 && s.bastion.rack === undefined) s.bastion.rack = bastion.winch.initial();
    if (s?.bastion?.version === 1 && s.bastion.muster === undefined) s.bastion.muster = bastion.muster.initial();
    if (s && typeof s === "object" && s.kits === undefined) s.kits = kits.initial();
    if (s && typeof s === "object" && s.discipline === undefined) s.discipline = fencing.initial();
    if (s && typeof s === "object" && s.company === undefined) s.company = company.initial();
    if (s && typeof s === "object" && s.quarry === undefined) s.quarry = quarry.initial();
    if (s && typeof s === "object" && s.relics === undefined) s.relics = relicRuns.initial();
    if (
      s?.offline &&
      typeof s.offline === "object" &&
      ["explored", "plundered", "retreated", "shards"].every((key) => s.offline[key] === undefined)
    )
      Object.assign(s.offline, relicRuns.receipt());
    if (
      s?.offline &&
      typeof s.offline === "object" &&
      s.offline.hunts === undefined &&
      s.offline.catches === undefined &&
      s.offline.marks === undefined
    )
      Object.assign(s.offline, { hunts: 0, catches: 0, marks: quarry.beasts.map(() => 0) });
    if (s?.offline && typeof s.offline === "object" && s.offline.spoils === undefined)
      s.offline.spoils = company.names.map(() => 0);
    if (s && typeof s === "object" && s.civic === undefined) s.civic = civic.initial();
    if (s && typeof s === "object" && s.tideworks === undefined) s.tideworks = tideworks.initial();
    if (s?.civic && typeof s.civic === "object" && s.civic.edict === undefined) s.civic.edict = null;
    if (s?.civic && typeof s.civic === "object" && s.civic.watch === undefined) s.civic.watch = null;
    if (s?.civic && typeof s.civic === "object" && s.civic.south === undefined) s.civic.south = null;
    if (s?.civic && typeof s.civic === "object" && s.civic.convoy === undefined) s.civic.convoy = null;
    if (s?.saga === undefined && s && typeof s === "object") s.saga = fleet.initial();
    if (s?.saga && typeof s.saga === "object" && s.saga.bells === undefined) s.saga.bells = knell.initial();
    if (s?.tide === undefined && s && typeof s === "object") s.tide = tideState();
    if (s?.music === undefined && s && typeof s === "object") s.music = s.sound ? 1 : 0;
    if (s?.mini === undefined && s && typeof s === "object") s.mini = false;
    if (s?.sigil === undefined && s && typeof s === "object") s.sigil = -1;
    if (s?.offline === undefined && s && typeof s === "object") s.offline = null;
    if (
      s?.offline &&
      typeof s.offline === "object" &&
      s.offline.delivered === undefined &&
      s.offline.cityDays === undefined &&
      s.offline.revenue === undefined
    ) {
      Object.assign(s.offline, { delivered: civic.goods.map(() => 0), cityDays: 0, revenue: 0 });
    }
    const list = (a, len, check) => Array.isArray(a) && a.length === len && a.every((x) => check(x));
    function receipt(o) {
      if (o?.legs !== undefined) return company.itinerary.receipt(o, receipt, report, appendReport);
      return (
        o === null ||
        (!!o &&
          list(o.runs, jobs.length, (n) => ok(n, 100000)) &&
          o.runs.filter(Boolean).length === 1 &&
          list(o.cargo, 5, (n) => ok(n)) &&
          o.cargo[3] === 0 &&
          list(o.trade, 5, (n) => ok(n)) &&
          o.trade.every((n, i) => n <= o.cargo[i]) &&
          ok(o.leaders, runCount(o)) &&
          relicRuns.validReceipt(o, runCount(o)) &&
          ok(o.glass, o.runs[3] ? o.runs[3] + o.leaders * 2 : 0) &&
          ok(o.wards, 1) &&
          list(o.spoils, 4, (n) => ok(n)) &&
          o.spoils.every((n, i) => n <= o.runs[i] * 16) &&
          ok(o.hunts, o.leaders) &&
          ok(o.catches, o.hunts) &&
          list(o.marks, 4, (n) => ok(n, o.catches * 18)) &&
          o.marks.every((n, i) => !n || o.runs[i]) &&
          list(o.delivered, civic.goods.length, (n) => ok(n)) &&
          o.delivered.every((count, i) => count <= (o.runs[civic.routeGoods.indexOf(i)] || 0)) &&
          ok(o.cityDays, Math.ceil(runCount(o) / civic.pace)) &&
          ok(o.revenue, o.cityDays ? capacity : 0) &&
          ok(o.seconds, 28800) &&
          ok(o.end, 8640000000000000) &&
          typeof o.capped === "boolean")
      );
    }
    if (
      s?.version !== 1 ||
      !receipt(s.offline) ||
      !s.tide ||
      typeof s.tide.sailing !== "boolean" ||
      ![s.tide.glass, s.tide.scales, s.tide.kills].every((n) => ok(n)) ||
      !ok(s.tide.style, 2) ||
      !ok(s.tide.tower, 3) ||
      !ok(s.tide.crest, 3) ||
      (s.tide.crest > 0 && !s.tide.tower) ||
      !list(s.stock, 5, (n) => ok(n)) ||
      !list(s.wins, 3, (n) => ok(n)) ||
      (s.sigil !== -1 && (!ok(s.sigil, 3) || !(s.sigil === 3 ? s.tide.kills : s.wins[s.sigil]))) ||
      !list(s.talents, 4, (n) => ok(n, 8)) ||
      !journal.valid(s.fights) ||
      !arsenal.valid(s.arsenal, s.level) ||
      !lattice.valid(s.lattice) ||
      !engram.valid(s.delve) ||
      !list(s.equip, slots.length, validGear) ||
      s.equip.some((g, i) => g.slot !== i) ||
      !Array.isArray(s.bag) ||
      s.bag.length > 36 ||
      !s.bag.every(validGear) ||
      !Array.isArray(s.buildings) ||
      s.buildings.length > plots.length ||
      !s.buildings.every(
        (b) =>
          !!b &&
          ok(b.site, plots.length - 1) &&
          ok(b.type, plans.length - 1) &&
          ok(b.level, 4) &&
          b.level &&
          ok(b.skin, 3) &&
          ok(b.style, 2) &&
          (b.ornament === undefined || ok(b.ornament, 3)) &&
          ok(b.turn, 3),
      ) ||
      new Set(s.buildings.map((b) => b.site)).size !== s.buildings.length ||
      s.buildings[0]?.type !== 0 ||
      s.buildings.slice(1).some((b) => !b.type) ||
      s.buildings.some((b) => plots[b.site].need > s.buildings[0].level || b.level > s.buildings[0].level) ||
      !s.buildings.some((b) => b.type === 1) ||
      typeof s.mini !== "boolean" ||
      typeof s.paused !== "boolean" ||
      typeof s.sound !== "boolean" ||
      !ok(s.music, 3) ||
      !Number.isFinite(s.time) ||
      !Number.isFinite(s.tick) ||
      s.tick < 0 ||
      s.tick >= 1 ||
      !ok(s.route, 2) ||
      !ok(s.party, 12) ||
      !s.party ||
      !ok(s.level, 100) ||
      !s.level ||
      !ok(s.quest, 6) ||
      !fleet.valid(s) ||
      !canto.valid(s) ||
      (s.callSign !== undefined && !writ.validName(s.callSign)) ||
      !ok(s.bookmark, 8) ||
      !gallery.valid(s) ||
      !outlands.valid(s) ||
      !storm.valid(s) ||
      !estuary.A.valid(s) ||
      !kites.valid(s) ||
      !outlands.D.L.valid(s) ||
      !packtrain.valid(s) ||
      !outlands.W.valid(s) ||
      !moot.valid(s) ||
      !gale.valid(s) ||
      !pennants.valid(s) ||
      !roost.valid(s) ||
      !flagstaff.valid(s) ||
      !tour.valid(s) ||
      !stitch.valid(s) ||
      !kindling.valid(s) ||
      !prism.valid(s) ||
      !abbey.valid(s) ||
      !bastion.valid(s) ||
      !civic.valid(s) ||
      !tideworks.valid(s) ||
      !atelier.valid(s) ||
      !neighbors.valid(s) ||
      !nightfall.valid(s) ||
      !seaway.valid(s) ||
      !company.valid(s) ||
      !relicRuns.valid(s) ||
      !quarry.valid(s) ||
      !heritage.valid(s.heritage) ||
      !fencing.valid(s) ||
      !Number.isFinite(s.zoom) ||
      ![s.xp, s.kills, s.points, s.laps, s.best].every((n) => ok(n)) ||
      !postroad.valid(s) ||
      !gadgets.valid(s) ||
      !kits.valid(s, validGear) ||
      !hallmark.valid(s)
    )
      throw Error("存档格式不符");
    s.zoom = clamp(s.zoom, 0.7, 1.5);
    s.time = Math.min(s.time, now);
    return s;
  }
  class World {
    // Foreground drafting only. Neither a save flag nor an offline pause.
    designing = false;
    /** @type {Foe[]} */ enemies;
    /** @type {Hazard[]} */ danger;
    /** @type {Array<Position & {vx:number,vz:number,owner?:Foe,grace?:number,y?:number,plume?:any,comet?:{start:Position & {y:number},age:number,grace?:number,zone:number},flight?:{r:number,left:number,limit?:Position & {shape:string,angle:number,span:number,r:number}}}>} */ shots;
    /** @type {ReturnType<typeof partners.create>} */ pet = null;
    art = fencing.state();
    /** @type {null|{mode:number,started:number,slow:boolean,sequence?:ReturnType<typeof sequence.session>,shooting?:ReturnType<typeof fencing.archery.create>,sluice?:any,relay?:ReturnType<typeof fencing.relay.state>,profile?:boolean,dummy?:number,displacement?:{x:number,z:number,initial:number,distance:number,speed:number,angle:number,at:number},finished?:number,downs:number,resets:number}} */
    practice = null;
    /** @type {Array<Position & {gear:Gear}>} */ drops;
    /** @type {Position & {angle:number,hp:number,mp:number,pots:number,cd:number[],swing:number,walk:number,inv:number,dash:number,combo:number,ward:number,cast:number,rivet?:{side:number,at:number}|null,padding:ReturnType<typeof arsenal.lining.state>|null}} */ h;
    /** @type {Position & {delay:number} | null} */ ember;
    nextThorn = 0;
    canShatter = false;
    evading = 0;
    protectedUntil = 0;
    evadeUntil = 0;
    /** @type {Gear[]} */ trophies;
    /** @type {ReturnType<typeof hallmark.mark>|null} */ hunt = null;
    /** @type {ReturnType<typeof gadgets.start>} */ gadget = null;
    recycled = 0;
    triggers = 0;
    /** @type {ReturnType<typeof fleet.pick>} */ leg = null;
    /** @type {ReturnType<typeof trails.make>|null} */ trail = null;
    /** @type {ReturnType<typeof caravan.state>|null} */ caravan = null;
    /** @type {ReturnType<typeof curfew.state>|null} */ vigil = null;
    /** @type {ReturnType<typeof boarding.begin>|null} */ boarding = null;
    /** @type {any} */ range = null;
    /** @type {ReturnType<typeof moot.create>|null} */ moot = null;
    /** @type {ReturnType<typeof kindling.begin>|null} */ kindling = null;
    /** @type {ReturnType<typeof arena.profile>|null} */ arena = null;
    /** @type {ReturnType<typeof raid.prepare>} */ raid = null;
    /** @type {ReturnType<typeof abbey.begin>|null} */ abbey = null;
    /** @type {ReturnType<typeof prism.begin>|null} */ prism = null;
    /** @type {ReturnType<typeof bastion.begin>|null} */ siege = null;
    /** @type {ReturnType<typeof wreck.begin>|null} */ wreck = null;
    /** @type {ReturnType<typeof canto.begin>|null} */ finale = null;
    charge = 0;
    salutes = 0;
    signalCooldown = 0;
    dustGained = 0;
    /** @type {ReturnType<typeof delve.create>|null} */ delve = null;
    breaks = 0;
    healBank = 0;
    /** @type {ReturnType<World["assess"]>|null} */
    combatStats = null;
    tally = combatLog();
    trace = journal.begin();
    echo = heritage.state();
    relic = talismans.state();
    parries = 0;
    riposte = 0;
    surges = 0;
    squall = 4;
    online = report();
    support = report();
    // As with online and offline deliveries, orders have a parallel
    // receipt. The one for this outing can contain both kinds of deposit.
    supportOrders = pennants.record(0);
    /** @type {Position | null} */ target;
    /** @type {Foe | null} */ lock;
    /** @type {Foe | null} */ sight = null;
    /** @type {Position} */ move;
    /** @type {"direct" | "circle" | "click"} */ stepIntent;
    /** @type {number} */ time;
    /** @type {number} */ rank;
    /** @type {number} */ intro;
    /** @type {number} */ wave;
    /** @type {number} */ combo;
    /** @type {number} */ zone;
    /** @type {"victory"|"defeat"|null} */ result;
    summary = { kills: 0, gear: 0, gold: 0, xp: 0, core: 0, scales: 0, glass: 0 };
    /** @param {ReturnType<typeof initial>} save
     * @param {(name:string, payload:unknown, origin?:Position|null)=>void} emit */
    constructor(save, emit = () => {}, random = Math.random) {
      this.s = save;
      this.rewarded = new WeakSet();
      this.emit = emit;
      this.random = random;
      this.home();
    }
    get hero() {
      return this.h;
    }
    get town() {
      return this.zone === -1;
    }
    get hall() {
      return this.s.buildings[0].level;
    }
    get population() {
      return 4 * this.hall + this.count(2) * 4;
    }
    get workers() {
      return this.s.buildings.filter((b) => b.type !== 0 && b.type !== 2).length * 2;
    }
    get next() {
      return 65 + this.s.level * 45;
    }
    count(type) {
      return this.s.buildings.reduce((n, b) => n + (b.type === type ? b.level : 0), 0);
    }
    get attributes() {
      // Town panels always calculate from the candidate items. During a run
      // only level changes and manual equipment swaps invalidate the cache.
      if (this.town) return this.assess(this.s.equip);
      const stats = (this.combatStats ??= this.assess(this.s.equip));
      if (this.practice?.shooting && this.s.equip[0].imprint?.skin === 3)
        stats.head = this.practice.shooting.head;
      return stats;
    }
    skillCost(i) {
      const base = skills[i].cost;
      return fleet.boon(this, 2) ? Math.ceil(base / 2) : base;
    }
    cooldown(i) {
      return (
        arsenal.interval(this.attributes, i, skills[i].cd) *
        (i === 4 ? traction.dash(this) : 1) *
        (i === 2 && this.s.discipline.path[2] === 3 ? 1.25 : 1) *
        (i < 5 && fleet.boon(this, 4) ? 0.7 : 1) *
        (i >= 1 && i <= 3 && delve.lit(this, 2) ? 0.72 : i === 4 && delve.lit(this, 7) ? 0.74 : 1)
      );
    }
    heal(n) {
      const amount = Math.min(Math.max(0, this.attributes.hp - this.h.hp), Math.max(0, Math.floor(n)));
      this.h.hp += amount;
      this.tally.healed += amount;
      return amount;
    }
    /** @param {Gear[]} equipment */
    assess(equipment, training = this.s.arsenal.points, poses = this.s.lattice.poses) {
      const a = [0, 0, 0, 0];
      for (const g of equipment) {
        if (g.slot < 4) a[g.slot] += power(g);
        a[g.attr] += g.bonus;
      }
      const [blade, heart, eye, wind] = this.s.saga.gems;
      const chance =
        0.06 + 0.0045 * a[2] + 0.05 * this.count(7) + eye * 0.02 + (fleet.boon(this, 3) ? 0.25 : 0);
      const stride = 6.1 * (delve.lit(this, 7) ? 1.16 : 1);
      const movement = 0.0022 * a[3] + wind * 0.02;
      return arsenal.derive(equipment, training, {
        provisions: this.provision?.stats,
        standard: company.bonus(this.s),
        watch: neighbors.stats(this.s),
        lattice: lattice.read(this.s.lattice, poses),
        rawAttack: 11 + this.s.level * 3 + a[0] + blade * 4,
        attackRate: 1 + 0.04 * this.count(6),
        rawLife: 120 + this.s.level * 14 + 6 * a[1] + 28 * heart,
        lifeRate: (1 + 0.1 * this.count(7)) * (fleet.boon(this, 6) ? 1.35 : 1),
        crit: Math.min(0.8, chance),
        speed: stride * (1 + Math.min(0.7, movement)),
        // Preview only. Excess from this primary layer is never carried as a
        // buff or allowed to cancel a later penalty.
        excessCrit: Math.max(0, chance - 0.8),
        excessSpeed: stride * Math.max(0, movement - 0.7),
        pots: 3 + this.count(5) + (fleet.boon(this, 2) ? 2 : 0),
      });
    }
    get provision() {
      return civic.recipes[this.town ? this.s.civic.packed : this.ration];
    }
    get period() {
      return this.periodAt(route(this.s));
    }
    periodAt(index) {
      const speed = company.measure(this.s, index).speed;
      return (
        (10 * quarry.delay(this.s, index)) /
        ((1 + 0.17 * (this.s.party - 1) + 0.15 * this.count(6)) * (1 + speed / 100))
      );
    }
    get yield() {
      return this.output(route(this.s), district(this.s.buildings).income);
    }
    output(index, income, formation = company.measure(this.s, index)) {
      const s = this.s,
        r = jobs[index].yield;
      return [
        r[0] + this.count(3) * 3 + income[0],
        r[1] + this.count(4) * 3 + income[1],
        r[2] + this.count(5) + income[2],
        0,
        4 + s.party + income[4],
      ].map((v, i) => v + formation.stats[i]);
    }
    // Compute actual deposits at the storage limit. Ordinary supplies fill
    // first. The trade column is the part of that deposit earned by adjacency.
    shipment(index, n, treasure = relicRuns.tally(this.s, index, n)) {
      const s = this.s,
        { income } = district(s.buildings);
      const batch = report();
      batch.runs[index] = n;
      batch.leaders = Math.floor(((s.laps % 5) + n) / 5);
      const expected = index === 3 ? n + 2 * batch.leaders : 0;
      batch.glass = clamp(expected, 0, Math.max(0, capacity - s.tide.glass));
      batch.capped = expected > batch.glass;
      quarry.settle(batch, s, index);
      relicRuns.deposit(batch, index, treasure);
      const formation = company.measure(s, index);
      batch.spoils[index] = company.supply(s.company, index, n, batch.leaders, formation);
      batch.capped ||= batch.spoils[index] < n + batch.leaders * formation.captain;
      this.output(index, income, formation).forEach((amount, i) => {
        const gross = amount * n + (i === 2 ? batch.leaders * (1 + formation.extra) : 0);
        const credit = clamp(gross, 0, Math.max(0, capacity - s.stock[i]));
        batch.cargo[i] = credit;
        batch.trade[i] = Math.max(0, credit - (gross - income[i] * n));
        batch.capped ||= gross > credit;
      });
      return batch;
    }
    forecast(index) {
      if (!Number.isInteger(index) || !jobs[index]) throw RangeError("未知远征路线");
      // Switching routes resets the fractional fight, never the next captain.
      const tick = index === route(this.s) ? this.s.tick : 0;
      const n = Math.floor(3600 / this.periodAt(index) + tick);
      const batch = this.shipment(index, n);
      if (this.s.civic.open) recordDelivery(batch, civic.forecast(this.s, index, n).result);
      return batch;
    }
    advance(now, away = false) {
      const s = this.s;
      const dt = clamp((now - s.time) / 1000, 0, 28800);
      s.time = Math.max(s.time, now);
      if (s.paused) return 0;
      const period = this.period;
      s.tick = company.itinerary.elapsed(s, dt, period);
      if (!(s.tick >= 1)) return 0;
      // A restored PC can reach the exact same millisecond as the preceding
      // offline receipt. Only legs in this settlement share a pennant tally.
      if (away) s.pennants.away = null;
      // A detour only selects a route and count. This is still the sole
      // authoritative deposit for a whole batch on any one route.
      const arrive = (n, span) => {
        const treasure = relicRuns.tally(s, route(s), n);
        const batch = this.shipment(route(s), n, treasure);
        dispatches.record(this, route(s), n, batch, away, span);
        const orders = pennants.deposit(s, route(s), n, away, batch);
        if (treasure) s.relics.sites[route(s)] = treasure.next;
        const delivered = company.credit(s.laps, n);
        s.laps += delivered;
        outlands.settle(this, n - delivered);
        packtrain.accrue(s, delivered);
        this.gain(batch.cargo);
        company.receive(s, route(s), n, batch.spoils[route(s)]);
        quarry.collect(s, route(s), batch);
        s.tide.glass += batch.glass;
        const delivery = civic.advance(s, route(s), n, false, !away && this.town && this.designing);
        tideworks.advance(s, route(s), n);
        recordDelivery(batch, delivery);
        if (!this.town && !this.result) {
          this.summary.glass += batch.glass;
          this.charge = Math.min(fleet.reload(this), this.charge + n);
          if (s.tide.sailing && s.tide.tower && this.h.ward < 12 * s.tide.tower) {
            // A late frame or background tab can deliver only one non-stacking ward.
            this.h.ward = 12 * s.tide.tower;
            batch.wards = 1;
            this.emit("ward", this.h.ward);
          }
          appendReport(this.support, batch);
          pennants.add(this.supportOrders, orders);
          if (!away) civic.wheel.support(this);
          if(this.kindling && !away) kindling.help(this);
          if(this.prism && !away) prism.help(this);
        }
        return { batch, delivery };
      };
      const { batch, delivery } = company.itinerary.settle(this, period, arrive, report, appendReport, away);
      if (away) {
        batch.seconds = Math.floor(dt);
        batch.end = Math.max(0, Math.floor(now));
        s.offline = batch;
      } else {
        appendReport(this.online, batch);
      }
      if (delivery) this.emit("cityDay", delivery);
      this.emit("supply", batch.cargo);
      return runCount(batch);
    }
    gain(arr) {
      // Older saves can hold one above today's limit. A deposit never removes that unit.
      arr.forEach((n, i) => (this.s.stock[i] += company.credit(this.s.stock[i], n)));
    }
    setRoute(index) {
      if (!Number.isInteger(index) || !jobs[index] || route(this.s) === index) return false;
      const s = this.s;
      company.itinerary.stop(s);
      s.tick = 0;
      s.tide.sailing = index === 3;
      if (!s.tide.sailing) s.route = index;
      return true;
    }
    improveTide(kind) {
      const t = this.s.tide;
      if (!this.town || (kind !== "tower" && kind !== "crest")) return false;
      const plan = tidePlans[kind][t[kind]];
      if (!plan || (kind === "crest" && !t.tower)) return false;
      if (t.glass < plan.glass || t.scales < plan.scales) {
        this.say(t.glass < plan.glass ? "潮晶不足 · 派小队前往月沉海峡" : "龙鳞不足 · 挑战沉潮海堤");
        return false;
      }
      if (!this.spend(plan.cost)) return false;
      t.glass -= plan.glass;
      t.scales -= plan.scales;
      t[kind]++;
      return true;
    }
    dye(style) {
      if (!this.town || !Number.isInteger(style) || !styles[style]) return false;
      this.s.tide.style = style;
      return true;
    }
    spend(cost) {
      const missing = cost.findIndex((n, i) => n > this.s.stock[i]);
      if (missing >= 0) {
        this.say(resources[missing] + "不足");
        return false;
      }
      cost.forEach((n, i) => (this.s.stock[i] -= n));
      return true;
    }
    get recruitCost() {
      const n = this.s.party;
      return [15 * n, 10 * n, n, 0, 20 * n];
    }
    recruit() {
      if (this.s.party >= 12 || !this.spend(this.recruitCost)) return false;
      this.s.party++;
      return true;
    }
    build(site, design) {
      if (
        !this.town ||
        !Number.isInteger(site) ||
        !plots[site] ||
        plots[site].need > this.hall ||
        this.s.buildings.some((b) => b.site === site)
      )
        return false;
      if (!Number.isInteger(design?.type) || !plans[design.type] || !design.type) return false;
      if (
        ![design.style, design.skin, design.turn].every(
          (n, i) => Number.isInteger(n) && n >= 0 && n <= (i === 0 ? 2 : 3),
        )
      )
        return false;
      if (
        design.ornament !== undefined &&
        (!Number.isInteger(design.ornament) || design.ornament < 0 || design.ornament > 3)
      )
        return false;
      if (!atelier.validJoinery(design.joinery)) return false;
      const joinery = atelier.cut(design.joinery);
      if (design.type !== 2 && this.workers + 2 > this.population) {
        this.say("人手不足，请先建造或升级民居");
        return false;
      }
      if (!this.spend(plans[design.type].cost)) return false;
      if (design.type >= 8) civic.found(this);
      const { type, skin, style, turn, ornament } = design;
      this.s.buildings.push({
        type,
        skin,
        style,
        turn,
        site,
        level: 1,
        ...(ornament !== undefined ? { ornament } : {}),
        ...(joinery ? { joinery } : {}),
      });
      this.home();
      return true;
    }
    // Preview on copies only. Recheck the transaction when the player
    // confirms so an obsolete selection can never delete a building.
    layout(from, to) {
      if (!this.town || from === to || !this.s.buildings.some((b) => b.site === from)) return null;
      if (![from, to].every((i) => Number.isInteger(i) && plots[i]?.need <= this.hall)) return null;
      return this.s.buildings.map((b) => ({
        ...b,
        site: b.site === from ? to : b.site === to ? from : b.site,
      }));
    }
    relocate(from, to) {
      const next = this.layout(from, to);
      if (!next) return false;
      this.s.buildings = next;
      this.home();
      return true;
    }
    upgradeCost(b) {
      return plans[b.type].cost.map((n, i) => (i === 3 ? Math.max(n, b.level - 1) : n * b.level));
    }
    upgrade(b) {
      if (!this.town || !this.s.buildings.includes(b) || b.level >= 4) return false;
      if (b.type && b.level >= this.hall) {
        this.say("请先升级议事厅");
        return false;
      }
      if (!this.spend(this.upgradeCost(b))) return false;
      b.level++;
      this.home();
      return true;
    }
    remove(b) {
      if (!this.town || !this.s.buildings.includes(b) || !b.type) return false;
      if (b.type === 2 && this.population - b.level * 4 < this.workers) {
        this.say("城民仍在工作，无法拆除");
        return false;
      }
      if (b.type === 1 && this.count(1) === b.level) {
        this.say("至少保留一座铁匠铺");
        return false;
      }
      this.s.buildings.splice(this.s.buildings.indexOf(b), 1);
      this.gain(plans[b.type].cost.map((n) => Math.floor(n / 2)));
      this.home();
      return true;
    }
    get forgeLimit() {
      return Math.min(12, 2 * this.count(1));
    }
    forgeCost(g) {
      const n = g.plus + 1;
      return [0, n * 6, n, Math.floor(n / 3), 12 * n];
    }
    forge(i) {
      const g = this.s.equip[i];
      if (!this.town || !g || g.plus >= this.forgeLimit || !this.spend(this.forgeCost(g))) return false;
      g.plus++;
      this.home();
      return true;
    }
    equip(i, stored = false) {
      if (!Number.isInteger(i) || typeof stored !== "boolean" || (stored && !this.town)) return false;
      const s = this.s,
        source = stored ? s.kits.chest : s.bag,
        g = source[i];
      if (!g || kits.wearBlock(this, g.slot)) return false;
      fencing.cancelChange(this);
      source[i] = s.equip[g.slot];
      s.equip[g.slot] = g;
      this.combatStats = null;
      this.h.hp = Math.min(this.attributes.hp, this.h.hp);
      if (this.town) this.home();
      else if (!this.result && (g.slot === 0 || g.slot === 9)) {
        this.combo = this.h.combo = 0;
        this.h.cast = -1;
      }
      return true;
    }
    lockItem(index, stored = false) {
      if (typeof stored !== "boolean" || (stored && !this.town)) return false;
      const item = (stored ? this.s.kits.chest : this.s.bag)[index];
      if (!Number.isInteger(index) || !item) return false;
      if (item.locked) delete item.locked;
      else item.locked = true;
      return true;
    }
    // Explicit requests may dismantle valuable pieces after confirmation.
    // The quick action covers the whole bag, independent of the current filter.
    salvageQuote(index) {
      const bag = this.s.bag;
      const targets =
        index === -1
          ? bag.filter(ordinary)
          : Number.isInteger(index) && bag[index] && !bag[index].locked && !bag[index].kit
            ? [bag[index]]
            : [];
      const income = resources.map(() => 0);
      for (const g of targets) salvageValue(g).forEach((n, i) => (income[i] += n));
      return { targets, income };
    }
    salvage(index) {
      const { targets, income } = this.salvageQuote(index);
      if (!targets.length) return false;
      for (const item of targets) heritage.reclaim(this.s, item);
      for (const item of targets)
        for (const stone of item.imprint?.stones || [])
          this.s.arsenal.stones[stone] = Math.min(capacity, this.s.arsenal.stones[stone] + 1);
      if (index === -1) this.s.bag = this.s.bag.filter((item) => !ordinary(item));
      else this.s.bag.splice(index, 1);
      this.gain(income);
      return true;
    }
    learn(i) {
      if (this.s.points > 0 && this.s.talents[i] < 8) {
        this.s.talents[i]++;
        this.s.points--;
        return true;
      }
      return false;
    }
    get task() {
      const s = this.s;
      if (s.quest === 6) {
        if (!s.tide.tower) return ["海雾来信", "远征月沉海峡，点亮灯塔", "tide", false];
        if (!s.tide.kills) return ["覆潮之翼", "挑战海堤上的巨龙", "tide", false];
        if (!s.tide.crest) return ["铸于深海", "用龙鳞和潮晶铭刻潮刃", "tide", false];
        return fleet.task(this);
      }
      // Only paid plots live here. Match the South Quay workshop tab regardless of occupancy or fire.
      const southBuilt =
        s.quest === 2 && !!s.civic.south?.tiles.some((t) => t.k === 1 || borough.types[t.k].group === 2);
      return [
        [
          "点燃炉火",
          "在铁匠铺强化一件装备",
          "forge",
          s.equip.some((g) => g.plus) || s.bag.some((g) => g.plus) || s.kits.chest.some((g) => g.plus),
        ],
        ["暮林的呼唤", "击败暮林遗迹的守门人", "gates", s.wins[0] > 0],
        ["城邦初兴", "新建一座工坊或民居", "build", s.buildings.length >= 4 || southBuilt],
        ["远征之约", "将横版远征小队升至 2 级", "party", s.party >= 2],
        ["炉心余烬", "穿过熔炉，击败熔心暴君", "gates", s.wins[1] > 0],
        ["终夜破晓", "在永夜王庭击败霜王", "gates", s.wins[2] > 0],
      ][s.quest];
    }
    claim() {
      if (!this.task[3]) return false;
      this.s.quest++;
      this.s.points = Math.min(1e9, this.s.points + 1);
      this.gain([15, 15, 2, 0, 35]);
      return true;
    }
    ration = -1;
    recall() {
      this.pet = partners.create(this);
      this.gadget = gadgets.start(this);
    }
    command() {
      if (this.range?.skiff || this.range?.scout) return false;
      return partners.command(this);
    }
    home() {
      this.wheelAid = null;
      this.delve = null;
      this.wreck = null;
      this.finale = null;
      this.siege = null;
      this.convoyPrize = /** @type {ReturnType<typeof winter.settle>} */ (null);
      this.art = fencing.state();
      this.art.valor += neighbors.benefit(this.s, 3);
      this.practice = null;
      this.ration = -1;
      this.combatStats = null;
      this.healBank = 0;
      this.kinetics = { walls: 0, clashes: 0 };
      this.tally = combatLog();
      this.trace = journal.begin();
      this.echo = heritage.state();
      this.relic = talismans.state();
      this.breaks = this.parries = this.riposte = 0;
      this.leg = null;
      this.trail = null;
      this.caravan = null;
      this.vigil = null;
      this.boarding = null;
      this.kindling = null;
      this.range = null;
      this.moot = null;
      this.gale = null;
      this.arena = null;
      this.prism = null;
      this.raid = null;
      this.abbey = null;
      this.charge = this.salutes = this.signalCooldown = this.dustGained = this.surges = 0;
      this.squall = 4;
      this.support = report();
      this.supportOrders = pennants.record(0);
      this.zone = -1;
      this.rank = 1;
      this.wave = 0;
      this.time = 0;
      this.intro = 0;
      this.enemies = [];
      this.danger = [];
      this.shots = [];
      this.drops = [];
      this.result = null;
      this.trophies = [];
      this.hunt = null;
      this.gadget = null;
      this.recycled = 0;
      this.triggers = 0;
      this.ember = null;
      this.nextThorn = 0;
      this.canShatter = false;
      this.evading = 0;
      this.protectedUntil = this.evadeUntil = 0;
      this.h = {
        x: 0,
        z: 0,
        angle: -0.48,
        padding: null,
        hp: this.attributes.hp,
        mp: 100,
        pots: this.attributes.pots,
        cd: skills.map(() => 0),
        swing: 0,
        walk: 0,
        inv: 0,
        dash: 0,
        combo: 0,
        ward: 0,
        cast: -1,
      };
      this.target = null;
      this.lock = this.sight = null;
      this.combo = 0;
      this.move = { x: 0, z: 0 };
      this.stepIntent = "direct";
      this.recall();
    }
    clears(zone) {
      if (zone === canto.zone) return canto.total(this.s);
      if (zone === nightfall.zone) return nightfall.total(this.s);
      if (zone === wreck.zone) return this.s.civic.convoy?.saves.reduce((a, b) => a + b, 0) || 0;
      if (zone === bastion.zone) return bastion.total(this.s.bastion);
      return zone === 4 ? this.s.saga.wins : zone === 3 ? this.s.tide.kills : this.s.wins[zone];
    }
    equipSigil(index) {
      if (!this.town || !Number.isInteger(index) || (index !== -1 && (!sigils[index] || !this.clears(index))))
        return false;
      this.s.sigil = index;
      return true;
    }
    // Damage here does not count as a weapon hit and cannot trigger
    // another mark, grant weapon mana or extend the basic combo.
    triggerSigil(index, origin) {
      if (this.s.sigil !== index || this.town || this.result) return;
      const rank = sigilRank(this.clears(index)),
        entry = sigils[index];
      if (!rank) return;
      const damage = this.attributes.attack * entry.damage[rank - 1] * 0.01;
      const point = { x: origin.x, z: origin.z, r: entry.range, index, rank };
      this.triggers++;
      this.emit("sigil", point);
      for (const enemy of this.enemies) {
        if (enemy.hp <= 0 || distance(point, enemy) > entry.range + (isDrake(this.zone, enemy) ? 0.92 : 0))
          continue;
        this.hit(enemy, damage, "sigil", origin);
      }
    }
    accessible(zone, rank = 1) {
      if (zone === nightfall.zone) return false;
      if (zone === canto.zone) return canto.available(this.s, rank);
      if (zone === wreck.zone) return false;
      if (zone === bastion.zone) return bastion.available(this.s, rank);
      return (
        Number.isInteger(zone) &&
        !!zones[zone] &&
        Number.isInteger(rank) &&
        rank >= 1 &&
        rank <= 1 + this.clears(zone) &&
        (zone === 4 ? fleet.ready(this.s) : !zone || !!this.s.wins[zone - 1]) &&
        (zone !== 3 || this.s.tide.tower > 0)
      );
    }
    explore(zone, rank = 1, night = -1) {
      if (night !== -1 && !knell.can(this.s,zone,rank,night)) return false;
      if (!this.town || zone >= 3 || !this.accessible(zone, rank) || !this.clears(zone)) return false;
      this.home();
      this.ration = civic.depart(this);
      this.zone = zone;
      this.rank = rank;
      this.trail = trails.make(zone, Math.floor(this.random() * 4294967296) >>> 0);
      if (night !== -1) this.trail.night = knell.create(this.trail, night);
      this.h.z = trails.span;
      this.h.angle = Math.PI;
      this.recall();
      this.provisionShip();
      this.summary = { kills: 0, gear: 0, gold: 0, xp: 0, core: 0, scales: 0, glass: 0 };
      journal.mark(this);
      return true;
    }
    enterRaid(at, level = 0, reward = 0, priority = /** @type {number[]} */ ([])) {
      if (!this.town || this.result) return false;
      const r = raid.prepare(this.s, at, level, reward, priority);
      if (!r) return false;
      this.home();
      this.raid = r;
      this.zone = level;
      this.rank = level + 1;
      this.provisionShip();
      this.h.hp = this.attributes.hp;
      this.h.pots = this.attributes.pots;
      this.summary = { kills: 0, gear: 0, gold: 0, xp: 0, core: 0, scales: 0, glass: 0 };
      raid.start(this, r);
      this.recall();
      journal.mark(this);
      return true;
    }
    enterAbbey(rank = 1, board = 0) {
      if (!this.town || this.result || !abbey.can(this.s, rank) || !abbey.owns(this.s, board)) return false;
      this.home();
      this.zone = rank - 1;
      this.rank = rank;
      this.wave = 3;
      this.intro = 1;
      this.h.z = 5.643;
      this.h.angle = Math.PI;
      this.abbey = abbey.begin(this, board);
      this.recall();
      this.provisionShip();
      this.h.hp = this.attributes.hp;
      this.h.pots = this.attributes.pots;
      this.summary = { kills: 0, gear: 0, gold: 0, xp: 0, core: 0, scales: 0, glass: 0 };
      journal.mark(this);
      return true;
    }
    enterPrism(rank = 1) {
      if (!this.town || this.result || !prism.can(this.s, rank)) return false;
      this.home();
      // Winter court lighting and frost defenses. Progress belongs to
      // the mirror even though the chamber shares the court's climate.
      this.zone = 2;
      this.rank = rank;
      this.wave = 3;
      this.intro = 1;
      this.h.z = 4.36;
      this.h.angle = Math.PI;
      this.prism = prism.begin(this);
      this.recall();
      this.provisionShip();
      this.h.hp = this.attributes.hp;
      this.h.pots = this.attributes.pots;
      this.summary = { kills: 0, gear: 0, gold: 0, xp: 0, core: 0, scales: 0, glass: 0 };
      return true;
    }
    beginBoarding() {
      const m = this.s.pilot.moored;
      if (!this.town || this.result || !m || !seaway.can(this.s, seaway.last, m.rank)) return false;
      this.home();
      this.zone = 2;
      this.rank = m.rank;
      this.wave = 3;
      this.intro = 1;
      this.summary = { kills: 0, gear: 0, gold: 0, xp: 0, core: 0, scales: 0, glass: 0 };
      this.boarding = boarding.begin(this);
      this.h.hp = this.attributes.hp;
      this.h.pots = this.attributes.pots;
      this.recall();
      this.provisionShip();
      return true;
    }
    sail(index) {
      const leg = fleet.pick(this, index);
      return !!leg && this.enter(leg.zone, 1, index);
    }
    provisionShip() {
      this.charge = fleet.reload(this);
    }
    dispatch() {
      const fired = fleet.dispatch(this, route(this.s));
      if (fired && this.finale) canto.assist(this);
      if(fired && this.caravan) caravan.assist(this);
      return fired;
    }
    rescue(port, id, rank = 1) {
      if (!this.town) return false;
      const q = wreck.contract(this.s, port, id, rank);
      if (!q) return false;
      this.home();
      this.ration = civic.depart(this);
      this.zone = wreck.zone;
      this.rank = rank;
      this.wreck = wreck.begin(q);
      this.h.z = 7.16;
      this.h.angle = Math.PI;
      this.h.hp = this.attributes.hp;
      this.h.pots = this.attributes.pots;
      this.summary = { kills: 0, gear: 0, gold: 0, xp: 0, core: 0, scales: 0, glass: 0 };
      this.spawn();
      this.recall();
      return true;
    }
    enterWinter(rank = 1, lead = 1) {
      if (!winter.can(this.s, rank, lead)) return false;
      return this.enter(bastion.zone, rank, -1, false, lead);
    }
    roam(entry = -1) {
      return outlands.start(this, entry);
    }
    enterGale(rank, standard, picks) {
      if (!gale.can(this, rank, standard, picks)) return false;
      this.home();
      this.zone = 2;
      this.rank = rank;
      this.wave = 3;
      this.intro = 1;
      this.h.z = 4.63;
      this.h.angle = Math.PI;
      this.gale = gale.begin(this, standard, picks);
      battleflag.start(this);
      this.recall();
      this.provisionShip();
      this.h.hp = this.attributes.hp;
      this.h.pots = this.attributes.pots;
      this.summary = { kills: 0, gear: 0, gold: 0, xp: 0, core: 0, scales: 0, glass: 0 };
      journal.mark(this);
      return true;
    }
    enterMoot(zone, rank = 1, standard = 0, hard = false, keep = -1) {
      return this.enter(zone, rank, -1, false, -1, { standard, hard, keep });
    }
    /** @param {{standard:number,hard:boolean,keep:number}|null} hunt */
    enter(zone, rank = 1, fork = -1, seek = false, lead = -1, hunt = null) {
      if (hunt !== null && (!hunt || seek || fork !== -1 || lead !== -1 ||
        !moot.request(this, zone, rank, hunt.standard, hunt.hard, hunt.keep))) return false;
      if (lead !== -1 && (zone !== bastion.zone || fork !== -1 || seek || !winter.can(this.s, rank, lead)))
        return false;
      if(seek && (fork !== -1 || zone >= 3)) return false;
      if (!this.town || !this.accessible(zone, rank)) return false;
      const leg = fork === -1 ? null : fleet.pick(this, fork);
      if (fork !== -1 && (!leg || leg.zone !== zone || rank !== 1)) return false;
      this.home();
      this.leg = leg;
      if(seek)this.kindling=kindling.begin(zone);
      if (hunt) this.moot = moot.create(this, zone, rank, hunt);
      if (zone < 3 && !leg) this.arena = arena.profile(zone, rank, seek || !!hunt);
      this.provisionShip();
      if (zone !== canto.zone) this.ration = civic.depart(this);
      this.zone = zone;
      this.rank = rank;
      // Evaluate the actual travelling kit. A ration left at the quay
      // must not give temporary extra health to a non-consuming outing.
      this.h.hp = this.attributes.hp;
      this.h.pots = this.attributes.pots;
      this.h.z = 4;
      // Leave the harbor portrait pose here. The first enemies and the
      // route forward are due north, including with the shoulder camera.
      this.h.angle = Math.PI;
      this.summary = { kills: 0, gear: 0, gold: 0, xp: 0, core: 0, scales: 0, glass: 0 };
      if (zone === canto.zone) {
        this.finale = canto.begin();
      } else if (zone === bastion.zone) {
        this.siege = bastion.begin(this, lead);
        this.h.z = 4.2;
      } else if (zone >= 3) {
        this.wave = 2;
        this.h.z = 5;
      }
      this.spawn();
      this.recall();
      if (this.moot) journal.mark(this);
      return true;
    }
    spawn() {
      melee.interrupt(this);
      channel.interrupt(this);
      shots.clear(this);
      heritage.clear(this);
      talismans.clear(this);
      this.wave++;
      gadgets.reset(this);
      this.intro = 1;
      this.ember = null;
      this.canShatter = false;
      this.shots = [];
      this.danger = [];
      if (this.finale) return canto.spawn(this);
      if (this.wreck) return wreck.spawn(this);
      if (this.siege) return bastion.spawn(this);
      if (this.zone === 4) {
        this.enemies.push(fleet.sentinel(this));
        this.emit("wave", this.wave);
        return;
      }
      const boss = this.wave === 3;
      const roster = lineup(this.zone, this.rank, this.wave);
      const num = roster.length;
      const offset = this.wave === 1 ? 0 : Math.PI * 0.8 + this.random() * 0.4;
      if (boss) this.h.mp = 100;
      for (let i = 0; i < num; i++) {
        const angle = offset + (Math.PI * (i + 0.5)) / num;
        const { kind, creature } = roster[i];
        const max = this.arena
          ? creature
            ? this.arena.creature
            : this.arena.hp[kind]
          : Math.ceil(
              (this.zone === 3 ? 3550 : boss ? 750 : kind ? 62 : 91) *
                (1 + this.zone * 0.91) *
                (1 + (this.rank - 1) * 0.36) *
                fleet.toughness(this),
            );
        this.enemies.push({
          buckler:
            !this.practice && !boss && i === 0 && this.zone < 3 && this.rank >= 2
              ? bulwark.create(this.zone)
              : undefined,
          x: boss ? 0 : Math.cos(angle) * 7,
          z: boss ? -4 : -Math.sin(angle) * 6,
          angle: 0,
          kind,
          creature,
          max,
          hp: max,
          turn: 0,
          cool: this.zone === 3 ? 0.48 : 1 + i * 0.15,
          stun: 0,
          swing: 0,
          flash: 0,
          walk: 0,
        });
      }
      if(this.kindling)kindling.deploy(this);
      if (this.moot) {
        battleflag.start(this);
        streamer.deploy(this);
      }
      this.emit("wave", this.wave);
    }
    say(text) {
      this.emit("text", text);
    }
    direction(x, z, cancelOrder = false) {
      if (this.range?.scout && (x || z)) return;
      // A fresh step (or a reversal) can break pursuit. A succession of
      // adjacent directions steers a held attack around the opponent.
      // Ignore camera drift smaller than half an eight-way turn.
      const dot = this.move.x * x + this.move.z * z;
      if (dot <= 0 || this.stepIntent === "click") this.stepIntent = "direct";
      else if (dot < 0.92 * Math.hypot(this.move.x, this.move.z) * Math.hypot(x, z))
        this.stepIntent = "circle";
      this.move = { x, z };
      if (x || z || cancelOrder) {
        if (this.range?.skiff) estuary.stop(this);
        if (this.range) outlands.cancel(this);
        if (this.boarding) boarding.cancel(this.boarding);
        if(this.vigil)curfew.cancel(this.vigil);
        if(this.caravan) caravan.cancel(this);
        if (this.trail) this.trail.path = [];
        if (this.delve) delve.clear(this);
        this.target = null;
        this.lock = null;
      }
    }
    // Resolve short ground attraction without issuing an order. Both the PC
    // cursor and an actual press must honour explicit labels and shields.
    /** @param {(piece:Gear)=>boolean} [allowPickup] */
    atPoint(point, allowPickup) {
      const tagged = this.drops.find((drop) => drop === point);
      const near = tagged ? null : this.nearest(point, 1.35);
      const loot = tagged || this.drops.find((d) => distance(d, point) < 1 && (!allowPickup || allowPickup(d.gear)));
      return { near, loot };
    }
    /** @param {(piece:Gear)=>boolean} [allowPickup] */
    click(point, allowPickup) {
      if (this.range?.scout) return;
      if (this.result) return;
      if (this.range?.skiff) {
        if (!estuary.sail(this,point)&&!this.range.angling) this.say("选一片开阔的水面。靠近岸边按 Enter 上岸。");
        return;
      }
      this.sight = null;
      if (this.delve && crates.has(this, point)) {
        delve.clear(this);
        this.lock = this.target = null;
        if (!delve.travel(this, point)) this.say("货堆前没有可走的路");
        return;
      }
      if (physics.training(this) && (physics.posts(this).includes(point) || crates.has(this, point))) {
        this.lock = null;
        this.target = point;
        this.emit("mark", point);
        return;
      }
      if (this.prism && this.prism.stations.includes(point) && !point.used) {
        this.lock = null;
        this.target = point;
        this.emit("mark", point);
        return;
      }
      if(this.kindling&&point&&point===kindling.aim(this.kindling)){
        this.lock=null;
        this.target=point;
        this.emit("mark",point);
        return;
      }
      const { near, loot } = this.atPoint(point, allowPickup);
      if (this.range) {
        if (!near) {
          if (!outlands.travel(this, loot || point)) {
            this.direction(0, 0, true);
            this.say("前方无路 · 按 M 查看附近的桥");
          }
          return;
        }
        // Selecting a foe cancels automatic travel but preserves the
        // player's held strafe through the next strike.
        outlands.cancel(this);
      }
      if (this.delve) {
        delve.clear(this);
        if (!near) {
          delve.travel(this, loot || point);
          return;
        }
      }
      if(this.caravan){
        caravan.cancel(this);
        if(!near){caravan.click(this, loot || point); return;}
      }
      if (this.boarding) {
        boarding.cancel(this.boarding);
        if (!near) return boarding.click(this, loot || point);
      }
      if(this.raid&&!near){
        const aim = raid.D.fit(this.raid.map, loot || point);
        if(!aim)return;
        this.lock=null;
        this.target=aim;
        this.emit("mark",aim);
        return;
      }
      if(this.vigil){
        curfew.cancel(this.vigil);
        if(!near){curfew.click(this, loot || point); return;}
      }
      if (this.trail && !near && trails.travel(this, loot || point)) return;
      if (this.trail && !near && this.trail.active >= 0)
        point = trails.path(this.trail, this.h, point).at(-1) || this.h;
      this.lock = near;
      if (near) this.stepIntent = "click";
      this.target = near || loot || (this.abbey ? abbey.destination(this.abbey, point) : point);
      this.emit("mark", this.town ? townPaths.destination(this.s, this.h, this.target) : this.target);
    }
    // A camera focus may guide an attack, but must never start one or
    // keep the hero walking. Movement cancels click orders independently.
    get opponent() {
      const e = this.lock || this.sight;
      if (e && e.hp > 0 && !e.shield && this.enemies.includes(e)) return e;
      // A circuit of a clearing can take the player closer to a sleeping
      // patrol. Keep the duel on its visible guardian unless the player
      // deliberately selects another opponent.
      const guardian = /** @type {Foe | undefined} */ (this.range?.spoor?.foe);
      if (
        guardian &&
        guardian.hp > 0 &&
        !guardian.shield &&
        this.enemies.includes(guardian) &&
        this.clearSight(this.h, guardian)
      )
        return guardian;
      if (this.range) {
        // Stay with a visible pursuer. After a pack breaks, a held attack
        // should neither recall a retreating sentry nor cross the map to
        // pull a fresh pack. Explicit clicks and Tab were handled above.
        const threat = this.nearest(this.h, 100, outlands.active);
        if (threat) return threat;
        const reach = shots.reach(fencing.weapon(this.s)) || 6.5;
        return this.nearest(this.h, 100, (u, d) => !u.returning && d <= reach);
      }
      return this.nearest(this.h);
    }
    /** @param {(e:Foe, distance:number) => boolean} [eligible] */
    nearest(from, r = 100, eligible) {
      /** @type {Foe|null} */ let res = null;
      for (const e of this.enemies) {
        const d = distance(e, from);
        if (
          d < r &&
          e.hp > 0 &&
          !e.shield &&
          (!eligible || eligible(e, d)) &&
          (!(this.range || this.raid || this.vigil || this.boarding) || from !== this.h || this.clearSight(from,e)) &&
          (!this.delve || from !== this.h || cave.line(this.delve.map, from, e, 0.122))
        ) {
          r = d;
          res = e;
        }
      }
      return res;
    }
    clearSight(a, b, margin = 0.12) {
      if (this.range) return outlands.R.clear(a, b, margin);
      if (this.raid) return raid.D.clear(this.raid.map,a,b);
      if (this.boarding) return boarding.line(this.boarding,a,b);
      if(this.vigil)return alleys.clear(this.vigil.map,a,b,.119);
      if(this.caravan)return caravan.line(this.caravan,a,b);
      return physics.training(this)
        ? !physics.obstacle(this, a, b, 0.119)
        : !this.delve || cave.line(this.delve.map, a, b, 0.119);
    }
    // Used for both creature targeting and collision in inland combat.
    combatFloor(x, z) {
      if (this.range) return outlands.R.free(x, z, 0.39);
      if (this.raid) return raid.D.free(this.raid.map,x,z);
      if (this.boarding) return boarding.inside(this.boarding,x,z);
      if(this.vigil)return alleys.open(this.vigil.map,x,z);
      if(this.caravan)return caravan.inside(this.caravan,x,z);
      if (this.practice?.sluice && !bastion.breakers().free(this.practice.sluice.gates, x, z, 0.358))
        return false;
      if (physics.training(this) && (physics.drills(x, z, 0.402, this) || crates.near(this, x, z, 0.402)))
        return false;
      if (this.delve) return cave.inside(this.delve.map, x, z);
      if (this.abbey) return abbey.free(this.abbey, x, z);
      if (this.prism) return prism.inside(x, z);
      if (this.finale) return Math.hypot(x, z) <= canto.radius;
      if (this.wreck) return wreck.inside(x, z);
      if (this.zone === 3) return Math.abs(x) <= shore.x && Math.abs(z) <= shore.z;
      if (this.siege)
        return (
          Math.abs(x) <= bastion.limit.x &&
          Math.abs(z) <= bastion.limit.z &&
          bastion.breakers().free(this.siege.gates, x, z) &&
          (!this.siege.relief || bastion.relief.free(this,x,z))
        );
      return this.trail ? trails.inside(this.trail, x, z) : Math.hypot(x, z) < 10.7;
    }
    moveBy(unit, x, z) {
      if (this.town) return townPaths.move(this.s, unit, x, z);
      if (this.range) return outlands.R.move(unit, x, z);
      if (this.raid) return raid.D.move(this.raid.map,unit,x,z);
      if (this.abbey) return abbey.move(this.abbey, unit, x, z);
      if (this.boarding) return boarding.move(this.boarding,unit,x,z);
      if(this.vigil)return curfew.move(this.vigil, unit, x,z);
      if(this.caravan)return caravan.move(this.caravan, unit, x,z);
      if (physics.training(this) || this.practice?.sluice) {
        const n = Math.min(128, Math.max(1, Math.ceil(Math.max(Math.abs(x), Math.abs(z)) / 0.21)));
        for (let i = 0; i < n; i++) {
          if (this.combatFloor(unit.x + x / n, unit.z)) unit.x += x / n;
          if (this.combatFloor(unit.x, unit.z + z / n)) unit.z += z / n;
        }
        return;
      }
      if (this.delve) return cave.move(this.delve.map, unit, x, z);
      if (this.wreck) return wreck.move(unit, x, z);
      if (this.siege) return bastion.breakers().move(this, unit, x, z, bastion.limit);
      if (this.trail) {
        if (trails.inside(this.trail, unit.x + x, unit.z)) unit.x += x;
        if (trails.inside(this.trail, unit.x, unit.z + z)) unit.z += z;
        return;
      }
      if (this.zone === 3) {
        unit.x = clamp(unit.x + x, -shore.x, shore.x);
        unit.z = clamp(unit.z + z, -shore.z, shore.z);
        return;
      }
      if (this.combatFloor(unit.x + x, unit.z)) unit.x = clamp(unit.x + x, -10.7, 10.7);
      if (this.combatFloor(unit.x, unit.z + z)) unit.z = clamp(unit.z + z, -10.7, 10.7);
    }
    use(i, point, charge = 0) {
      const h = this.h,
        skill = skills[i];
      if (this.range?.scout || this.range?.skiff || this.result || this.moot?.draft || !skill || h.cd[i] > 0 || h.dash > 0) return;
      if (
        i === 0 &&
        (channel.occupied(this) || this.practice?.shooting?.trials.length === fencing.archery.limit)
      )
        return;
      if(this.range && i!==5)outlands.off(this);
      charge = i >= 1 && i <= 3 && Number.isFinite(charge) ? clamp(charge, 0, 1) : 0;
      if (i === 4) {
        fencing.cancelChange(this);
        channel.interrupt(this);
        fencing.cancel(this);
        melee.interrupt(this);
        shots.interrupt(this);
        fencing.lower(this);
        this.art.guard = 0;
        this.art.press = null;
      } else if (
        i < 4 &&
        (this.art.held ||
          this.art.change ||
          this.art.assault ||
          this.art.guard > 0 ||
          this.art.released > 0.242)
      )
        return;
      const path = this.s.discipline.path;
      const cost = this.skillCost(i);
      if (h.mp < cost) {
        this.say("魔力不足，使用普攻回能");
        return;
      }
      if (i === 5) {
        if (!h.pots || h.hp >= this.attributes.hp) {
          this.say(!h.pots ? "药剂已用尽" : "生命已满");
          return;
        }
        this.heal(Math.ceil(this.attributes.hp * Math.min(1, 0.55 + this.attributes.m.potion * 0.01)));
        h.pots--;
      }
      const id = fencing.weapon(this.s);
      const firing = i === 0 && shots.ranged(id);
      if (i === 0 && !point && (this.delve || physics.training(this)))
        point = crates.facing(this, firing ? shots.reach(id) : 2.072) || point;
      const fixture =
        i === 0 &&
        ((physics.training(this) && physics.posts(this).includes(point)) || crates.has(this, point));
      // A potion has no aim. Auto-facing here would turn a held shield
      // towards the nearest enemy without spending any time or stamina.
      const enemy =
        fixture || i === 5
          ? null
          : this.opponent || (this.raid && i === 0 && !point && !this.target ? raid.pursue(this) : null);
      const reach = firing
        ? shots.reach(id)
        : this.zone === 3 || ((this.siege || this.wreck || this.delve || this.caravan) && enemy?.kind === 2)
          ? techniques.lock(id) + 1.01
          : techniques.lock(id);
      if (
        i === 0 &&
        enemy &&
        (!physics.training(this) || this.clearSight(h, enemy)) &&
        (distance(h, enemy) > reach || ((this.delve || this.raid || this.boarding) && !shots.line(this, h, enemy))) &&
        !(firing && (point || this.move.x || this.move.z))
      ) {
        // A fresh retreat (including a diagonal step) overrides a held
        // attack once the target is beyond reach. Releasing the direction
        // or clicking the target again lets pursuit resume.
        const { x, z } = this.move;
        if (
          !this.lock &&
          this.stepIntent !== "circle" &&
          (x || z) &&
          (h.x - enemy.x) * x + (h.z - enemy.z) * z > 0.68 * Math.hypot(x, z) * distance(h, enemy)
        )
          return;
        if (this.delve) delve.clear(this);
        this.lock = this.target = enemy;
        return;
      }
      const dest = i === 2 ? channel.marker(this, { id: i, point }) : h;
      let focus = /** @type {Position | null} */ (dest);
      if (i === 2) {
        if (!shots.line(this, h, dest)) {
          this.say("落点被墙体遮挡");
          return;
        }
      }
      if (i === 4) {
        if (h.cast === 0 && shots.ranged(id)) {
          h.swing = 0;
          h.cast = -1;
        }
        if (this.move.x || this.move.z) h.angle = bearing({ x: 0, z: 0 }, this.move);
        else if (this.target) h.angle = bearing(h, this.target);
        h.inv = 0.42;
        this.evading = 0.42;
        h.dash = 0.18;
        heritage.dash(this);
        if (this.moot) battleflag.dodge(this);
      } else if (fixture || (i === 2 && point)) h.angle = bearing(h, point);
      else if (i === 3) {
        const prime = temper.next(this, h, new Set());
        focus = prime;
        if (prime) h.angle = bearing(h, prime);
      } else if (enemy) h.angle = bearing(h, enemy);
      h.cd[i] = this.cooldown(i);
      h.mp -= cost;
      talismans.cast(this, i, charge, focus);
      if (i < 4) {
        h.swing = 0.32;
        h.cast = i;
      }
      let dmg = this.attributes.attack * fencing.strength(this.s, i);
      if (charge) dmg *= 1 + (channel.forms[i]?.bonus || 0) * charge;
      if (fleet.boon(this, i === 0 ? 8 : 7)) dmg *= i === 0 ? 1.6 : 1.65;
      if (i === 0) {
        h.combo = this.combo > 0 ? (h.combo + 1) % 3 : 0;
        this.combo = comboTime;
        if (h.combo === 2) dmg *= 2;
      }
      if (this.practice?.sequence && i < 4) sequence.commit(this, i, charge);
      if (firing) {
        if (!this.town) shots.draw(this, id, point, dmg);
        return;
      }
      if (i === 0 && !this.town) {
        melee.start(this, id, dmg, fixture ? point : null);
        return;
      }
      this.emit("cast", { i, x: dest.x, z: dest.z, angle: h.angle, combo: h.combo, charge });
      if (!this.town && i === 2 && this.s.sigil === 1) {
        this.ember = { x: dest.x, z: dest.z, delay: 0.9 };
        this.emit("ember", { x: dest.x, z: dest.z, r: sigils[1].range });
      }
      if (i === 1 && this.s.sigil === 2) this.canShatter = true;
      if (i === 1 || i === 2) fencing.element(this, i, dmg, dest);
      if (i === 3) {
        temper.cast(this, dmg, charge);
      } else if (i === 1 || i === 2) {
        if (i === 2 && path[2] === 3) dmg *= 1.42;
        for (const e of this.enemies) {
          if (
            e.hp <= 0 ||
            e.shield ||
            !shots.line(this, dest, e) ||
            distance(e, dest) >
              (i === 1 ? 5.4 : 4) +
                (isDrake(this.zone, e) || ((this.siege || this.wreck || this.delve || this.caravan || this.raid || this.vigil || this.boarding) && e.kind === 2)
                  ? 1.15
                  : 0)
          )
            continue;
          if (i === 1)
            conditions.freeze(
              e,
              fencing.freezeWindow(this.attributes, e.kind === 2 || this.range?.spoor?.foe === e, charge),
            );
          this.hit(
            e,
            dmg * (i === 1 ? 1.65 : 3.9),
            i === 1 ? "frost" : "meteor",
            dest,
            i === 2 ? (path[2] === 3 ? 1.6 : 1) * (1 + charge * 0.75) : 1,
          );
        }
      }
      return true;
    }
    hit(
      e,
      amount,
      source = "direct",
      origin = /** @type {Position} */ (this.h),
      impulse = 1,
      stroke = -1,
      pass = /** @type {{hand:number,last:boolean}|null} */ (null),
      edge = -1,
    ) {
      if (e.hp <= 0 || e.shield || this.result || foreignDuelist(this,e)) return;
      const stats = this.attributes;
      if (
        source !== "direct" &&
        source !== "scorch" &&
        ((this.delve && !cave.line(this.delve.map, origin, e, 0.057)) ||
          ((this.raid || this.vigil || this.boarding || physics.training(this)) && !this.clearSight(origin, e)))
      )
        return;
      const deflection = e.buckler ? bulwark.receive(this, e, source, origin, stroke, pass, impulse) : 0;
      if (deflection < 0) return true;
      const behind = formation.exploit(this, e, origin, source, deflection);
      const seal = heritage.sourceIndex(source);
      const school = seal >= 0 ? seal % 4 : source === "scorch" ? 1 : impact.typeFor(source, this.zone);
      const crit = source !== "scorch" && this.random() < stats.crit;
      const combo = source === "blade" ? this.h.combo === 2 : shots.basic(source) && stroke === 2;
      const state = temper.strike(this, e, source);
      const turned = e.turned && e.opening > 0;
      const exposed = threat.punish(e, source);
      const pursuit = talismans.follow(this, e, source);
      const base =
        arsenal.factor(stats, this.zone, e, school, seal >= 0 ? "star" : source, combo) *
        (deflection > 0 ? 1.45 : behind ? 1.26 : 1) *
        (1 + (state?.power || 0) / 100) *
        (exposed ? (turned ? 1.82 : 1.32) : 1) *
        (1 + (pursuit?.bonus || 0) * 0.01);
      const pulse = seal < 0 ? lattice.strike(this, e, source, combo, stats.lattice?.channels) : null;
      const aim = armor.frame(this, e, origin, source, stroke, pass, pulse?.id ?? -1);
      // Breaking a clasp never grants its bonus on that same hit.
      // Only the direct physical component profits, not any rune burst.
      const gap = impulse > 0 && school === 0 ? armor.opening(e, aim, stats.m.expose) : 0;
      const raw = base * (1 + gap * 0.01);
      const burst = pulse ? pulse.amount * arsenal.factor(stats, this.zone, e, pulse.id, "star") : 0;
      const multiplier = fleet.boon(this, 0) ? 1.3 : !this.leg && this.s.saga.aid ? 1.2 : 1;
      const damage = Math.round(
        (amount * raw + burst) *
          delve.offense(this, e, source, origin) *
          (this.riposte > 0 ? (stats.counts[4] >= 6 ? 1.8 : 1.35) : 1) *
          multiplier *
          (e.breach > 0 ? 1.23 : 1) *
          (e.knell && e.bellArmor ? 0.646 : 1) *
          (crit ? stats.critDamage : 1) *
          (0.92 + this.random() * 0.16),
      );
      const n = this.gale ? gale.damage(e, damage, origin) : this.raid ? raid.A.damage(this,e,damage,origin) : this.prism ? prism.damage(this,damage) : this.boarding ? boarding.damage(this,e,damage) : this.vigil ? curfew.damage(this,e,damage) : this.finale ? canto.damage(this.finale, damage) : fleet.guard(this, e, Math.max(1, damage));
      const dealt = Math.min(n, e.hp);
      if (this.range && dealt > 0) outlands.stir(this, e);
      if (this.practice && this.practice.started < 0) this.practice.started = this.time;
      this.tally.hits++;
      talismans.record(this, source, dealt);
      const assisted = partners.contact(source);
      if (assisted) {
        this.tally.beastDamage += dealt;
        this.tally.beastHits++;
      } else if (seal >= 0) this.echo.damage[seal] += dealt;
      else partners.mark(this, e, source);
      const extra = burst ? Math.round((dealt * burst) / (amount * raw + burst)) : 0;
      this.tally.dealt[school] += dealt - extra;
      if (pulse) {
        this.tally.bursts[pulse.id]++;
        this.tally.dealt[pulse.id] += extra;
        this.tally.released += extra;
        if (!e.shield && pulse.id === 2 && e.kind !== 2) conditions.freeze(e, 0.8);
      } else if (source === "starFire" || source === "starArc") this.tally.released += dealt;
      this.tally.peak = Math.max(this.tally.peak, n);
      if (crit) this.tally.crits++;
      if (source === "blade" && stats.leech)
        this.heal(Math.ceil(Math.min(dealt * stats.leech, stats.hp * 0.022)));
      e.hp -= n;
      if (
        e.hp > 0 &&
        !e.shield &&
        ((combo && (stats.ignite || this.s.discipline.path[0] === 1)) ||
          (source === "meteor" && stats.counts[2] >= 6))
      ) {
        e.scorch = { amount: stats.attack * 0.41, t: 1, left: 3 };
        this.emit("ignite", e);
      }
      e.flash = 0.14;
      // Basic strokes and their projectile continuations share the
      // moving mass. Charged arts, spells and reflected hits keep their
      // own pressure, release and recovery.
      const tuning = arsenal.ordinary(source) ? stats.balance : null;
      // Only a real swept edge can use its leverage. Shields, other
      // schools, direct scripted hits and elemental packets do not.
      const measured =
        edge >= 0 && source === "blade" && !!tuning?.bandRange && !school && !e.anchor && impulse > 0;
      const leverage = measured ? arsenal.leverage(tuning?.bandRange, edge) : 0;
      if (measured) this.tally.measuredHits++;
      if (leverage) this.tally.sweetHits++;
      const strain =
        source === "scorch"
          ? 0
          : impulse *
            (tuning?.load ?? 1) *
            (1 + stats.m.force * 0.01) *
            (source === "blade" ||
            source === "art" ||
            source === "cross" ||
            source === "flurry" ||
            shots.basic(source) ||
            source === "salvo" ||
            source === "collapse"
              ? stats.weapon.force
              : 1);
      lattice.expire(this, e);
      const crouching = !!(this.moot && e.creature === 1 && e.hunt && e.hunt.time > 0);
      const contact = impact.blow(
        this,
        e,
        origin,
        source,
        n,
        crit,
        school,
        strain *
          (exposed ? (turned ? 2.15 : 1.611) : behind ? 1.38 : 1) *
          (pursuit && !pursuit.pressure ? 2 : 1) +
          (pulse?.id === 0 ? 2.4 : 0),
        stroke,
        pulse?.id ?? -1,
        pass,
        state,
        pursuit?.pressure || 0,
        tuning?.beat ?? 1,
        aim,
        gap,
        leverage,
        measured ? Math.hypot(e.x - origin.x, e.z - origin.z) : -1,
      );
      if (gap) this.tally.gaps++;
      if (contact.wear?.broken) this.tally.fatigueBreaks++;
      warband.contact(this, e, contact);
      if (this.prism) prism.capture(this, e, contact, fencing.weapon(this.s));
      else if (e.kind === 2) regalia.contact(this, e, contact);
      if(this.kindling)kindling.punish(this,e,source,exposed);
      if (e.roadborn != null) roadborn.contact(this, e, contact);
      if (e.boarder != null) boarding.contact(this,e,contact);
      if (e.marionette) marionette.contact(this,e,contact);
      if (exposed) {
        if (turned) this.tally.returns++;
        if (turned && e.legend != null) outlands.legend().pursue(this, e);
        this.tally.counters++;
        talismans.dodge(this);
        this.emit("punish", { x: e.x, z: e.z, damage: dealt, turned });
      }
      if (state?.shock) this.tally.quenches++;
      if (state?.power) this.tally.conducted++;
      if (this.practice?.sequence) sequence.strike(this, e, source, dealt, crit, stroke, state, extra, contact);
      if (contact.part !== null) this.tally.chips++;
      if (seal < 0) heritage.strike(this, e, source, contact, combo, assisted);
      if (this.delve) hollows.contact(this, e, contact);
      if (this.wreck) wreck.hit(this, e, contact);
      if (this.siege || this.practice?.sluice) bastion.contact(this, e, contact);
      if (!this.practice && contact.broken) neighbors.record(this.s, "break");
      this.emit("hit", { unit: e, n, crit, contact });
      if (this.moot) {
        if (!this.gale) streamer.hit(this, e, dealt, source, crouching);
        battleflag.hit(this, e, dealt, source, combo);
      }
      if (pulse) this.emit("starBurst", { unit: e, id: pulse.id, n: extra, contact });
      if (e.hp <= 0) this.down(e);
      if (pulse) lattice.burst(this, e, pulse);
      if (!assisted && seal < 0) fencing.contact(this, e, source, amount, crit, combo);
    }
    // A misdirected hostile shot can finish a guard. It does not roll
    // player affixes, lifesteal, weapon chains, sigils or a second crit.
    crossfire(e, origin) {
      if (e.hp <= 0 || e.shield || e.kind === 2 || this.result || foreignDuelist(this,e)) return;
      const n = Math.max(1, Math.round(e.max * (e.elite ? 0.078 : e.creature ? 0.102 : 0.178)));
      this.tally.strayDamage += Math.min(e.hp, n);
      e.hp -= n;
      e.flash = 0.154;
      if (e.hp > 0) {
        e.wind = null;
        e.stun = Math.max(e.stun, 0.417);
        e.cool = Math.max(e.cool, 0.573);
      }
      const contact = impact.blow(this, e, origin, "stray", n, false, this.zone, 1.91);
      if (contact.part !== null) this.tally.chips++;
      this.emit("hit", { unit: e, n, crit: false, contact });
      if (e.hp <= 0) this.down(e);
    }
    down(e) {
      if (foreignDuelist(this,e)) return;
      // Resolve the last contact against the old suit, then re-fit the
      // practice target before any follow-up hit can use the old breach.
      if (e.hp <= 0 && e.hobbled && this.siege) bastion.quarrel.cut(this, e, "fall");
      if (e.hp <= 0 && this.relic.marked === e) talismans.clear(this);
      if (this.practice && e.hp <= 0) {
        e.hp = e.max * (e.kind === 2 ? 0.4 : 1);
        e.dents = e.breach = e.staggered = e.opening = 0;
        e.wind = null;
        conditions.cap(e, 0);
        temper.reset(e);
        physics.clear(e);
        e.firstBreak = undefined;
        e.fasteners = undefined;
        e.strain = 0;
        this.practice.downs++;
        this.emit("rearm", e);
      }
      if (e.hp <= 0) {
        if (this.lock === e) this.lock = this.target = null;
        if (e.knell) knell.down(this,e);
        if (e.reliquary) {
          this.emit("death",e);
          return;
        }
        if (this.range) return outlands.fallen(this, e);
        if (this.raid) return raid.down(this, e);
        if (this.gale) return gale.down(this, e);
        if (this.abbey) return abbey.down(this, e);
        if (this.prism) return prism.down(this,e);
        if (this.boarding) return boarding.down(this,e);
        if(this.vigil)return curfew.down(this,e);
        if(this.caravan)return caravan.down(this,e);
        if (this.finale) return canto.sever(this, e);
        if (e.anchor || e.deep === 2 || e.deep === 3) this.emit("death", e);
        else this.reward(e);
      }
    }
    roll(gear, guaranteed = false, seed = 0, region = this.lootZone) {
      return arsenal.decorate(this, gear, guaranteed, seed, region);
    }
    get lootZone() {
      // An early defense should never bypass a chapter of item progression.
      if(this.vigil)return Math.min(4,this.vigil.chapter+this.rank-1);
      if (this.finale) return 4;
      return this.siege || this.wreck ? Math.min(4, this.rank - 1) : this.zone;
    }
    reward(e,quiet=false) {
      if (this.town || this.practice || this.result || this.rewarded.has(e) || foreignDuelist(this,e)) return;
      if (e.legend != null && !storm.receipt(this,e)) return;
      // An unfinished boarding can be retried from the same gangway.
      if (this.raid && (!this.raid.granted || !raid.own(this,e))) return;
      if (this.gale && (!this.gale.granted || this.gale.owner !== e)) return;
      if (this.prism && !this.prism.granted) return;
      if (this.abbey && (!this.abbey.granted || this.abbey.owner !== e)) return;
      if (this.boarding && !this.boarding.granted) return;
      if (e.reliquary && !this.trail?.night?.granted) return;
      this.rewarded.add(e);
      const boss = e.kind === 2,
        s = this.s;
      neighbors.record(s, "kill");
      heritage.earn(this, e);
      if (e.creature) neighbors.record(s, "beast" + e.creature);
      s.kills = Math.min(1e9, s.kills + 1);
      this.summary.kills++;
      const xp = (boss ? 80 : 17) + this.lootZone * 5;
      const mods = this.attributes.m;
      const gold = Math.round((boss ? 35 : 5) * this.rank * (1 + mods.wealth * 0.01));
      this.summary.gold += company.credit(s.stock[4], gold);
      this.summary.xp += xp;
      s.xp += xp;
      this.gain([0, 0, 0, 0, gold]);
      while (s.xp >= this.next && s.level < 100) {
        s.xp -= this.next;
        s.level++;
        this.combatStats = null;
        s.points = Math.min(1e9, s.points + 1);
        this.heal(this.attributes.hp);
        this.emit("level", s.level);
      }
      // Count XP spent on this level-up even when the reserve reaches its ceiling.
      if (s.xp > 1e9) {
        this.summary.xp -= s.xp - 1e9;
        s.xp = 1e9;
      }
      // An optional rematch reserves one choice at the seal in place of
      // a random drop. The first guardian still awards a real item now.
      if (storm.receipt(this,e)?.storm) {
        if(!quiet)this.emit("death",e);
        return;
      }
      // Outlands.fallen has just recorded this member. Leaving the island
      // or saving between kills must not reset the same pack's guarantee.
      const opening = this.range
        ? Number.isInteger(e.nest) && s.range.down[e.nest] === (1 << e.member)
        : this.summary.kills === 1;
      if (boss || (this.range && e.legend != null) ||
          this.random() < (this.delve ? 0.215 : 0.33) || opening) {
        const randomSlot = Math.floor(this.random() * slots.length);
        const order = boss ? hallmark.target(this) : null;
        const watch = e.reliquary ? this.trail?.night : null;
        // Early victories include a primary piece while the rest of a run
        // rolls across every slot, including the new defensive pieces.
        const slot =
          this.raid ? boss ? raid.Q.slots[this.raid.reward] : randomSlot :
          this.abbey ? abbey.slot(this.abbey) ?? randomSlot :
          watch ? watch.slot : order?.wins ? order.slot : boss && !this.delve && this.zone < 3 && !this.clears(this.zone)
            ? [0, 1, 2][this.zone]
            : boss && this.wreck
              ? this.wreck.slots[randomSlot % 3]
              : randomSlot;
        const r = this.random() / (1 + Math.min(1.25, mods.luck * 0.01));
        const tier = boss
          ? (this.delve && (this.rank >= 4 || this.delve.hard === 7)) ||
            (this.wreck?.count === 3 && this.rank >= 3) ||
            r < 0.24 + this.lootZone * 0.13
            ? 3
            : 2
          : r < 0.03
            ? 3
            : r < 0.18 || storm.receipt(this, e)?.traced > 0
              ? 2
              : r < 0.67
                ? 1
                : 0;
        const attr = Math.floor(this.random() * 4);
        const bonus = this.leg ? 3 + this.leg.depth * 2 + (this.leg.risk ? 2 : 0) : 0;
        const base = Math.min(
          100000,
          5 +
            this.lootZone * 4 +
            this.rank * 2 +
            tier * 3 +
            bonus +
            (boss && this.wreck ? this.wreck.count : 0) +
            (watch ? 3 : 0) +
            Math.floor(this.random() * 4),
        );
        const gear = {
          slot,
          base,
          tier,
          attr,
          bonus: tier * (1 + this.lootZone),
          plus: 0,
          name: affix[attr] + "·" + ["灰烬", "幽蓝", "黎明", "神谕"][tier] + slots[slot],
        };
        this.roll(
          gear,
          !!e.elite || !!(boss && (this.trail || this.siege || this.wreck || this.delve || this.caravan || this.vigil)),
          Math.floor(r * 1999),
        );
        if (boss && this.wreck) {
          this.wreck.slot = slot;
          this.wreck.loot = gear.name;
          this.wreck.prize = gear;
          if (gear.imprint) {
            gear.imprint.holes = Math.max(gear.imprint.holes, Math.min(this.wreck.count, tier));
            gear.imprint.dye = [5, 2, 4, 1][this.wreck.port];
          }
        }
        if (boss && this.delve && gear.imprint) {
          gear.imprint.holes = Math.max(
            gear.imprint.holes,
            Math.min(3, 2 + Number(this.delve.depth === 3 || this.delve.hard === 7)),
          );
          this.delve.relic = gear;
        }
        heritage.roll(this, e, gear);
        if (this.raid && boss) this.raid.prize=gear;
        if (this.abbey) abbey.award(this.abbey, gear);
        if (watch) knell.award(this,e,gear);
        if (order) this.hunt = hallmark.mark(this, order, gear);
        this.drops.push({ x: e.x, z: e.z, gear });
        this.emit("drop", gear);
      }
      if (this.delve) delve.defeat(this, e);
      if(!quiet)this.emit("death", e);
    }
    collect(drop, victory = false) {
      if (this.trophies.includes(drop.gear)) return;
      if (this.hunt?.step === 2 && this.hunt.gear === drop.gear && !victory) return;
      if (!hallmark.claim(this, drop.gear)) return;
      const s = this.s;
      const voyagePrize = this.raid?.prize === drop.gear ? this.raid :
        this.wreck && this.wreck.prize === drop.gear ? this.wreck : null;
      // Reserve the final pack space if no locker remains at home. If the
      // hero already has a full pack, put this voyage's unique prize into
      // storage before considering any normal overflow replacements.
      const { path, hold, index } = hallmark.delivery(this, drop.gear);
      if (voyagePrize && path === "rescue") {
        s.kits.chest.push(drop.gear);
        voyagePrize.destination = "装备箱";
        this.trophies.push(drop.gear);
        this.summary.gear++;
        this.emit("loot", drop.gear);
        this.say(this.raid?"背包已满，守仓奖励送入装备箱":"背包已满，救援奖励送入装备箱");
        return;
      }
      if (path !== "bag") {
        const next = drop.gear;
        if (path === "locker" && hallmark.stow(this, next, s.bag[index])) return;
        this.recycled++;
        const credit = salvage.record(this, next, index, salvageValue(index < 0 ? next : s.bag[index]));
        if (index < 0) {
          heritage.reclaim(this.s, next);
          const gold = s.stock[4];
          this.gain(salvageValue(next));
          credit();
          if (!this.town && !this.result) this.summary.gold += s.stock[4] - gold;
          if (voyagePrize) voyagePrize.destination = "背包与装备箱均满 · 已分解";
          this.say(hold ?
            (this.wreck ? "保留最后一格给救援奖励，普通掉落已分解" : this.trail?.night ? "保留最后一格给夜渡装备，普通掉落已分解" : "保留最后一格给追猎战利品，普通掉落已分解")
            : "背包已满，新掉落已分解");
          return;
        }
        const gold = s.stock[4];
        this.salvage(index);
        credit();
        if (!this.town && !this.result) this.summary.gold += s.stock[4] - gold;
        this.say("背包已满，已分解较弱的未锁定装备");
      }
      if (voyagePrize) voyagePrize.destination = "背包";
      this.trophies.push(drop.gear);
      s.bag.push(drop.gear);
      this.summary.gear++;
      this.emit("loot", drop.gear);
    }
    finish(win) {
      if (this.practice) return;
      if (this.town || this.result) return;
      if (win && this.trail?.night && !knell.settle(this)) return;
      if (this.gale) {
        if (win) {
          if (!gale.settle(this)) return;
          this.reward(this.gale.owner, true);
        } else this.gale.failed = true;
      } else if (win && this.moot && !moot.resolve(this)) return;
      if (this.raid) {
        if (win && !raid.settle(this)) return;
        if (!win) this.raid.failed=true;
      }
      if (this.abbey) {
        if (win) {
          if (!abbey.settle(this)) return;
          this.reward(this.abbey.owner, true);
        } else this.abbey.failed = true;
      }
      if (this.prism) {
        if (win) {
          if (!prism.settle(this)) return;
          this.reward(this.prism.owner, true);
        } else this.prism.failed = true;
      }
      if (this.boarding) {
        const b = this.boarding;
        if (win) {
          if (!b.finished || !b.retreat || !b.captain || b.captain.hp > 0 || b.gunner.hp > 0) return;
          const cargo = seaway.finish(this);
          if (!cargo) return;
          b.cargo = cargo;
          if (boarding.read(b.gunner)?.reason === "fallen") this.reward(b.gunner, true);
          this.reward(b.captain, true);
        } else b.failed = true;
      }
      if(this.vigil){
        if(win&&(!this.vigil.finished || this.vigil.failed || this.vigil.granted ||
          !nightfall.accessible(this.s,this.vigil.chapter,this.rank)))return;
        if(!win)this.vigil.failed=true;
      }
      if (this.delve && !delve.settle(this, win)) return;
      melee.interrupt(this);
      channel.interrupt(this);
      shots.clear(this);
      heritage.clear(this);
      talismans.clear(this);
      gadgets.reset(this);
      if (win) {
        if(this.caravan){
          if(!caravan.settle(this))return;
          if(this.caravan.j.help)neighbors.record(this.s,"rescue");
        }else if (this.finale) {
          if (!canto.settle(this)) return;
        } else if (this.wreck) {
          if (!wreck.settle(this)) return;
        } else if (this.siege) {
          if (!bastion.settle(this)) return;
          if (this.siege.relief) this.convoyPrize = winter.settle(this);
        } else if (this.trail) {
          if (this.trail.rescued) neighbors.record(this.s, "rescue");
          trails.recover(this);
          if (this.trail.night) this.reward(this.trail.night.keeper, true);
        } else if (this.zone === 4) {
          neighbors.record(this.s, "clock");
          this.s.saga.wins = Math.min(capacity, this.s.saga.wins + 1);
        } else if (this.zone === 3) {
          this.s.tide.kills = Math.min(1e9, this.s.tide.kills + 1);
          this.summary.scales = company.credit(this.s.tide.scales, this.rank);
          this.s.tide.scales += this.summary.scales;
        } else if (!this.delve && !this.vigil && !this.raid && !this.boarding && !this.prism && !this.abbey && !this.gale) this.s.wins[this.zone] = Math.min(1e9, this.s.wins[this.zone] + 1);
        this.summary.core = this.gale ? this.rank * 4 + moot.count(this.moot) : this.raid ? this.rank*2 : this.abbey ? abbey.core(this.abbey) : this.prism ? 3*this.rank+this.prism.returned : this.boarding ? 4*this.rank : this.vigil ? (this.vigil.chapter+2)*this.rank : this.caravan ? (this.zone+3)*this.rank : this.finale ? this.rank * 5 : this.wreck
          ? this.rank + this.wreck.count
          : this.siege
            ? this.rank
            : (this.zone + 1 + (this.trail || this.delve ? 1 : 0)) * this.rank;
        this.summary.core = company.credit(this.s.stock[3], this.summary.core);
        if(this.kindling){
          const extra=kindling.settle(this);
          this.kindling.bonus=company.credit(this.s.stock[3]+this.summary.core,extra);
          this.summary.core+=this.kindling.bonus;
        }
        this.gain([0, 0, 0, this.summary.core]);
        this.s.best = Math.max(this.s.best, this.rank);
        for (const d of this.drops) this.collect(d, true);
        if (this.hunt) hallmark.settle(this);
      }
      this.drops = [];
      fleet.resolve(this, win);
      this.result = win ? "victory" : "defeat";
      if(win&&this.vigil)nightfall.settle(this);
      if (win && this.moot?.tour) tour.finish(this);
      journal.record(this, win);
      this.emit("end", this.result);
    }
    // Swept strikes can land partway through a frame. Keep the full
    // immunity of a dodge separate from its one riposte opportunity.
    protectedAt(at = Infinity) {
      if (!(at >= 0 && at < Infinity)) return this.h.inv > 0;
      return this.h.inv > 1e-9 || this.protectedUntil > at + 1e-9;
    }
    evadingAt(at = Infinity) {
      return this.evading > 0 || (at >= 0 && this.evadeUntil > at + 1e-9);
    }
    // A raised guard can first intercept at the instant a dash expires.
    guardStart(at, span) {
      if (this.h.inv > 1e-9) return Infinity;
      const ready = this.protectedUntil;
      if (!ready || !(ready > at + 1e-9)) return 0;
      return ready > at + span + 1e-9 ? Infinity : Math.min(1, (ready - at) / span);
    }
    hurt(
      dmg,
      origin = /** @type {Position | null} */ (null),
      source = "direct",
      owner = /** @type {Foe|undefined} */ (undefined),
      at = Infinity,
    ) {
      if (this.result || this.moot?.draft) return;
      if (this.protectedAt(at)) {
        if (!this.town && this.evadingAt(at)) {
          this.evading = this.evadeUntil = 0;
          this.parries++;
          talismans.dodge(this);
          fencing.fill(this, 15);
          this.riposte = 1.8;
          if (this.attributes.counts[4] >= 6) this.heal(this.attributes.hp * 0.1);
          this.emit("parry", this.parries);
          if (this.s.sigil === 3) {
            this.h.mp = Math.min(100, this.h.mp + 25);
            this.triggerSigil(3, this.h);
          }
        }
        return;
      }
      const stats = this.attributes;
      // Environmental and monster attacks carry a damage school. A direct
      // loss is already denominated in life and bypasses armor and block.
      const combatZone =
        this.practice?.sluice && (source === "claw" || source === "missile") ? bastion.zone : this.vigil?.chapter ?? this.zone;
      // A spell keeps the element of the caster's home pack. Its travel
      // across the survey does not change the expedition difficulty.
      const schoolZone = this.vigil ? this.zone : source === "missile" ? owner?.province ?? combatZone : combatZone;
      const reduction =
        source === "direct"
          ? 0
          : arsenal.mitigation(stats, combatZone, this.rank, impact.typeFor(source, schoolZone));
      if (this.practice?.mode === 2 && this.practice.started < 0) this.practice.started = this.time;
      const manual = fencing.defend(this, origin, source, owner, at);
      if (manual < 1 && this.moot) battleflag.counter(this);
      if (!manual) {
        journal.deflect(this, 0);
        talismans.parry(this);
        if (!this.practice && !this.town) neighbors.record(this.s, "parry");
        return;
      }
      const guarded = manual === 1 && source !== "direct" && stats.block > 0 && this.random() < stats.block;
      const load = Math.max(
        1,
        Math.round(
          dmg *
            (1 + combatZone * 0.3 + (this.rank - 1) * 0.22) *
            (source === "direct" ? 1 : this.arena?.risk ?? 1) *
            (1 - reduction) *
            manual *
            (guarded ? 0.39 : 1) *
            fleet.peril(this) *
            (delve.lit(this, 1) ? 0.81 : 1) *
            (fleet.boon(this, 1) ? 0.7 : 1),
        ),
      );
      if (guarded) {
        this.tally.blocked++;
        if (stats.blockHeal) this.heal(stats.hp * 0.05);
        this.emit("guarded", this.h);
      }
      // Pad travel is paid on the steel contact. Only the remainder can
      // consume a companion shield, an ancestral shell or a spell ward.
      const side = arsenal.saddlery.engage(this, origin, source, manual, guarded, load);
      const n = arsenal.lining.engage(this, origin, source, manual, guarded, side);
      const shell = partners.absorb(this, n, origin);
      const soul = heritage.absorb(this, n - shell);
      const frost = Math.min(n - shell - soul, this.art.barrier);
      this.art.barrier -= frost;
      const ward = Math.min(n - shell - soul - frost, this.h.ward);
      const field = gadgets.absorb(this, n - shell - soul - frost - ward, origin, source);
      const banner = this.moot ? battleflag.absorb(this, n - shell - soul - frost - ward - field) : 0;
      const blocked = shell + soul + frost + ward + field + banner;
      this.h.ward -= ward;
      if (blocked) this.emit("absorb", blocked);
      this.tally.absorbed += blocked;
      const wound = Math.min(this.h.hp, n - blocked);
      if (this.practice?.sequence) sequence.absorb(this, reduction, load, n, frost, blocked - frost, wound);
      if (manual < 1) journal.deflect(this, wound);
      this.tally.taken += wound;
      if (wound > 0) {
        this.trace.last = Math.round(wound);
        this.trace.school = impact.typeFor(source, this.zone);
      }
      this.tally.wounds[impact.typeFor(source, this.zone)] += wound;
      this.h.hp = Math.max(0, this.h.hp - (n - blocked));
      this.h.inv = 0.28;
      if (n > blocked) {
        // A planted shield already transferred the full impulse. Keep
        // the wound, reactions on death and damage effects without
        // striking an unrelated body part behind the shield a second time.
        if (manual === 1 || !this.art.block?.endure || this.h.hp <= 0)
          impact.blow(
            this,
            this.h,
            origin || this.nearest(this.h) || this.h,
            source,
            n - blocked,
            false,
            impact.typeFor(source, this.zone),
          );
        this.emit("hurt", n - blocked, origin);
        if (this.h.hp > 0) heritage.wound(this);
      }
      if (this.practice && this.h.hp === 0) {
        this.practice.resets++;
        fencing.lower(this);
        this.emit("rearm", this.h);
        this.h.hp = stats.hp;
        this.h.mp = 100;
        this.h.inv = 1.25;
        this.say("演武继续 · 已恢复生命");
      } else if (this.h.hp === 0 && this.range) outlands.recover(this);
      else if (this.h.hp === 0) this.finish(false);
      else if (n > blocked && this.s.sigil === 0 && this.time >= this.nextThorn) {
        this.nextThorn = this.time + 2;
        this.triggerSigil(0, this.h);
      }
      if (!this.result && source === "claw" && stats.m.thorns && origin && "kind" in origin) {
        const attacker = /** @type {Foe} */ (origin);
        if (attacker.hp > 0) this.hit(attacker, n * stats.m.thorns * 0.01, "reflect");
      }
    }
    /** @param {{r:number,left:number,limit?:Position & {shape:string,angle:number,span:number,r:number}}} [flight] */
    fire(from, angle, speed, flight = undefined, grace = /** @type {number|undefined} */ (undefined)) {
      this.shots.push({
        x: flight?.limit?.x ?? from.x,
        z: flight?.limit?.z ?? from.z,
        vx: Math.sin(angle) * speed,
        vz: Math.cos(angle) * speed,
        owner: from.hp > 0 ? from : undefined,
        flight,
        grace,
      });
    }
    area(p, r, t) {
      this.danger.push({ x: p.x, z: p.z, r, t, max: t });
    }
    // The same hazard drives telegraph, damage and animated rig. A cast locks
    // the target at wind-up, so moving after the warning is always effective.
    drake(e, dt) {
      const h = this.h,
        enraged = e.hp < e.max * enrageAt;
      const pending = e.intent;
      if (pending) {
        if (pending.shape === "dive") {
          const t = clamp((1 - pending.t / pending.max - 0.32) / 0.66, 0, 1);
          const move = t * t * (3 - 2 * t);
          e.x = e.from.x + (pending.x - e.from.x) * move;
          e.z = e.from.z + (pending.z - e.from.z) * move;
        }
        if (pending.t > dt) return;
        e.intent = null;
        e.swing = 0.55;
        e.cool = enraged ? 1.08 : 1.47;
        if (pending.shape === "dive" || enraged) {
          const count = enraged ? 12 : 8;
          for (let i = 0; i < count; i++) this.fire(e, e.angle + (Math.PI * 2 * (i + 0.5)) / count, 4.45);
        }
        return;
      }
      if (e.stun > 0 || this.intro > 0) return;
      e.cool -= dt;
      const angle = bearing(e, h);
      if (e.swing < 0.25) {
        const delta = Math.atan2(Math.sin(angle - e.angle), Math.cos(angle - e.angle));
        e.angle += clamp(delta, -4.4 * dt, 4.4 * dt);
        const d = distance(e, h);
        const speed = clamp((d - 3.84) * 1.75, -2.78, 3.78);
        this.moveBy(e, Math.sin(e.angle) * speed * dt, Math.cos(e.angle) * speed * dt);
        e.walk += dt * speed;
      }
      if (e.cool > 0) return;
      e.angle = angle;
      const shape = ["fan", "dive", "ring"][e.turn++ % 3];
      const duration = (shape === "ring" ? 3.06 : shape === "fan" ? 1.4 : 1.65) * (enraged ? 0.88 : 1);
      const target = shape === "dive" ? h : e;
      const hazard = {
        shape,
        x: target.x,
        z: target.z,
        angle,
        arc: enraged ? 0.642 : 0.5236,
        t: duration,
        max: duration,
        r: shape === "ring" ? 16.5 : shape === "dive" ? 3.42 : 13.9,
      };
      e.from = { x: e.x, z: e.z };
      e.intent = hazard;
      this.danger.push(hazard);
      this.emit("omen", hazard);
    }
    ai(e, dt, prior = /** @type {any} */ (null)) {
      const h = this.h;
      conditions.step(e, dt);
      e.flash -= dt;
      e.swing -= dt;
      if (this.practice && this.practice.mode < 2) {
        if (!physics.freeTarget(this, e)) e.knockX = e.knockZ = 0;
        impact.decay(e, dt);
        // Keep the solo dummy facing its original bearing to practise flanks.
        if (this.practice.shooting) fencing.archery.move(this, e);
        else if (this.practice.mode !== 0) e.angle = bearing(e, h);
        return;
      }
      if (this.finale) {
        impact.decay(e, dt);
        return;
      }
      if (this.raid) return raid.ai(this,e,dt,prior);
      if (impact.step(this, e, dt, true, prior)) return;
      if (this.range && outlands.patrol(this, e, dt, prior)) return;
      if (this.gale) return gale.ai(this, e, dt, prior);
      if (this.abbey) return abbey.ai(this, e, dt, prior);
      if (this.prism) return prism.ai(this, e, dt, prior);
      if (e.knell) return knell.ai(this, e, dt, impact.prepare);
      if (e.roadborn != null) return roadborn.step(this, e, dt, prior);
      if (this.boarding) return boarding.ai(this,e,dt,prior);
      if(this.vigil)return curfew.ai(this,e,dt,prior);
      if(this.caravan && e.raider)return caravan.raider(this,e,dt);
      if (warband.guide(this, e, dt)) return;
      if (e.kind === 2 && regalia.step(this, e, dt)) return;
      if (this.trail && this.rank >= 2 && e.elite && e.kind === 0 && !e.buckler)
        e.buckler = bulwark.create(this.zone);
      if (e.buckler && bulwark.step(this, e, dt)) return;
      if (physics.training(this)) {
        e.angle = bearing(e, h);
        return;
      }
      if (this.delve) return hollows.step(this, e, dt);
      if (this.wreck) return wreck.step(this, e, dt);
      if (this.siege || this.practice?.sluice) return bastion.step(this, e, dt, prior);
      if (e.creature) return wild.step(this, e, dt, prior);
      if (this.zone === 4) return fleet.clock(this, e, dt);
      if (isDrake(this.zone, e)) return this.drake(e, dt);
      if (this.trail && trails.channel(this, e, dt)) return;
      if (e.stun > 0 || this.intro > 0) return;
      if (this.trail) trails.ability(this, e, dt);
      if (this.practice?.relay) {
        if (fencing.relay.approach(this, e, dt)) impact.prepare(this, e);
        return;
      }
      if (this.practice?.mode === 8) {
        if (missiles.instruct(this, e, dt)) impact.prepare(this, e);
        return;
      }
      if (e.squad) {
        if (formation.walk(this, e, dt)) impact.prepare(this, e);
        return;
      }
      const d = distance(h, e),
        boss = e.kind === 2;
      const enraged = boss && e.hp < e.max * enrageAt;
      const aim = bearing(e, h);
      e.cool -= dt;
      const aligned = !boss || threat.face(e, this.zone, aim, dt, enraged);
      if (!boss) e.angle = aim;
      // A runner can out-turn the heavy feet indefinitely. After enough
      // time for a half turn, answer with a telegraphed spell instead.
      if (!aligned && (e.cool > -1.478 || e.opening > 0 || e.swing > 0.038)) return;
      const reach = boss ? 2.35 : e.kind ? 7.5 : 1.32;
      if (aligned && d > reach && e.swing <= 0) {
        const stride = dt * (boss ? 2.6 : e.kind ? 1.68 : 2.15);
        this.moveBy(e, Math.sin(e.angle) * stride, Math.cos(e.angle) * stride);
        e.walk += dt * 10;
      }
      for (const other of this.enemies) {
        if (e === other || distance(e, other) > 1.15) continue;
        const a = bearing(other, e);
        this.moveBy(e, dt * Math.sin(a), dt * Math.cos(a));
      }
      if (e.cool > 0) return;
      if (boss) {
        // A close weapon strike occupies a whole beat. It never stacks
        // with a fresh spell or steals a numbered instrument cast.
        if (
          aligned &&
          !e.spellDue &&
          (!this.trail || e.turn > 0) &&
          d <= threat.lords[this.zone].range - 0.137
        ) {
          e.spellDue = true;
          impact.prepare(this, e, enraged);
          return;
        }
        e.spellDue = false;
        e.turn++;
        if (this.trail && trails.instrument(this, e)) return;
        if (this.zone === 2 || enraged) {
          for (let i = 0; i < 10; i++) this.fire(e, e.angle + (i * Math.PI) / 5 + e.turn * 0.31, 4.1);
        }
        const firstArea = this.danger.length;
        if (this.zone === 0 && e.turn % 2 === 0) {
          for (let i = 1; i <= 4; i++)
            this.area(
              { x: e.x + Math.sin(e.angle) * i * 2, z: e.z + Math.cos(e.angle) * i * 2 },
              1.38,
              0.42 + 0.12 * i,
            );
        }
        const center = this.trail ? this.trail.rooms[this.trail.active] : { x: 0, z: 0 };
        if (this.zone === 1) {
          for (let i = 0; i < 6; i++) {
            const a = (Math.PI * i) / 3 + e.turn;
            const radius = this.trail ? 4.85 : 6;
            this.area(
              { x: center.x + Math.sin(a) * radius, z: center.z + Math.cos(a) * radius },
              this.trail ? 1.65 : 2.48,
              1.4,
            );
          }
        }
        if (this.zone === 2 && e.turn % 3 === 0) {
          for (let i = 0; i < 8; i++)
            this.area(
              {
                x: center.x + Math.sin((i * Math.PI) / 4) * 3,
                z: center.z + Math.cos((i * Math.PI) / 4) * 3,
              },
              1.55,
              1,
            );
        }
        this.area(h, 2.4, 0.95);
        if (this.zone === 1 || enraged)
          for (let i = -1; i <= 1; i += 2) this.area({ x: h.x + 3 * i, z: h.z }, 1.65, 1.2);
        // The line of roots and the aimed circle can reach a stationary
        // caster 0.4 seconds apart. Treat a single ranked ground pattern
        // as one attack, including when evaded or turned with the shield.
        if (this.arena && this.rank >= 2 && this.danger.length > firstArea + 1) {
          const cast = { spent: false };
          for (let j = firstArea; j < this.danger.length; j++) this.danger[j].cast = cast;
        }
        e.cool = enraged ? 1.7 : 2.25;
        e.swing = 0.55;
      } else if (d <= reach) impact.prepare(this, e);
    }
    relicCollision(e, other, speed) {
      talismans.collision(this, e, other, speed);
    }
    step(dt) {
      if (this.result || this.moot?.draft) return;
      if (this.range?.rescue) { outlands.aid(this); return; }
      const h = this.h;
      const startX = h.x,
        startZ = h.z;
      const lastRide = this.range && {x:h.x,z:h.z};
      if (this.range) outlands.mountStep(this,dt);
      else journal.mark(this);
      const previous = missiles.poses(this, dt);
      const gadgetPoses = gadgets.capture(this, previous);
      const lightStep = this.kindling || this.prism || this.abbey || this.trail?.night || this.moot
        ? { x:h.x, z:h.z, dash:h.dash } : null;
      const incoming = this.siege || this.practice?.sluice ? bastion.capture(this) : null;
      const prior = this.raid ? raid.A.pack(this) : this.enemies.some(
        (e) =>
          e.roadborn != null ||
          e.marionette ||
          e.boarder != null ||
          e.claws?.hostile ||
          e.aim?.ram ||
          (e.aim?.kind === 0 && e.aim.t <= dt) ||
          ((e.creature === 1 || e.creature === 2) && e.hunt && e.hunt.time <= dt),
      )
        ? (previous?.get(h) ?? wild.pounce.snap(this))
        : this.art.brace.raised && this.enemies.some((e) => e.wind && !e.wind.ranged)
          ? (previous?.get(h) ?? threat.priorPose(this))
          : null;
      // Share one set of starting poses for projectiles and blades.
      // Intercepts retain priority before enemy blades can reach a body.
      const sweep = !this.town && fencing.capture(this, dt, previous);
      // Only cache a boundary crossed *during* this step. A longer
      // immunity is still live on the actor, and can be cleared by a reset.
      this.protectedUntil = h.inv > 0 && h.inv <= dt + 1e-9 ? this.time + h.inv : 0;
      this.evadeUntil = this.evading > 0 && this.evading <= dt + 1e-9 ? this.time + this.evading : 0;
      this.time += dt;
      if (this.practice?.shooting) this.practice.shooting.elapsed += dt;
      if (this.caravan) {
        caravan.prepare(this,dt);
        if(this.result)return;
      }
      this.riposte = Math.max(0, this.riposte - dt);
      talismans.step(this, dt);
      if (this.result) return;
      this.signalCooldown = Math.max(0, this.signalCooldown - dt);
      this.intro -= dt;
      this.combo -= dt;
      // During a moving shot the legs can strafe under the firing line.
      // Include the tick that frees the next shot so a held attack cannot
      // turn back to the walking heading for a single frame between arrows.
      // A weapon art clears the combo. The next basic can restart it
      // while the hands are still following through on that art.
      const finishingShot =
        h.cast === 0 &&
        h.cd[0] > 0 &&
        (!this.art.released || this.combo > 0) &&
        shots.ranged(fencing.weapon(this.s));
      h.cd = h.cd.map((x) => Math.max(0, x - dt));
      impact.decay(h, dt);
      if (h.padding) arsenal.lining.tick(h, dt);
      if (h.rivet && this.time - h.rivet.at > 0.32) h.rivet = null;
      h.inv -= dt;
      this.evading = Math.max(0, this.evading - dt);
      h.swing -= dt;
      fencing.step(this, dt, sweep);
      channel.step(this, dt);
      kits.drawStep(this, dt);
      heritage.step(this, dt);
      h.mp = Math.min(100, h.mp + dt * (this.town ? 25 : this.attributes.gain));
      if (!this.town && this.attributes.m.regen) {
        this.healBank += dt * this.attributes.m.regen;
        if (this.healBank >= 1) {
          this.heal(this.healBank);
          this.healBank %= 1;
        }
      }
      if (this.range?.scout) {
        kites.step(this, dt);
        outlands.tick(this, dt);
        return;
      }
      if (this.range?.skiff) {
        // The hero rides the hull, never the walkable strip on a bridge.
        // Keep the same day, vendors, expeditions and campaign timers.
        estuary.step(this,dt);
        outlands.tick(this,dt);
        return;
      }
      if (h.dash > 0) {
        physics.walk(this, 0, 0, dt);
        const step = 22 * Math.min(h.dash, dt);
        h.dash = Math.max(0, h.dash - dt);
        this.moveBy(h, step * Math.sin(h.angle), step * Math.cos(h.angle));
      } else {
        let { x, z } = this.move;
        let standoff = 0;
        if (this.delve && this.target && !this.lock) delve.redirect(this);
        if (this.target && !this.art.held && !this.art.guard && !channel.occupied(this)) {
          const range = shots.reach(fencing.weapon(this.s));
          const test =
            (physics.training(this) && physics.posts(this).some((b) => b === this.target)) ||
            crates.has(this, this.target);
          const detour = (this.range || this.delve || this.raid || this.vigil || this.boarding) && this.lock && !shots.line(this, h, this.lock);
          const stop = this.lock
            ? range
              ? range - 0.2
              : this.zone === 3 || ((this.siege || this.wreck || this.delve || this.caravan) && this.lock.kind === 2)
                ? techniques.lock(fencing.weapon(this.s)) + 0.8
                : techniques.lock(fencing.weapon(this.s)) - 0.25
            : test
              ? range || 2.072
              : this.range || this.town ? 0.055 : 0.18;
          const gap = distance(this.target, h);
          // A moving enemy can drift just beyond the stopping point.
          // Allow ten centimetres of slack only until the next swing.
          const settled = this.lock && this.stepIntent !== "circle" && (x || z);
          if (!detour && gap < stop + (settled && h.cd[0] > 0 ? 0.1 : 0)) {
            if (test) {
              if (h.cd[0] <= 0 && h.dash <= 0) {
                this.use(0, this.target);
                this.target = null;
              }
            } else if (this.lock) {
              this.use(0);
              if (settled) standoff = Math.max(stop - 0.05, gap);
            } else this.target = this.range?.path.shift() || this.delve?.path.shift() || this.trail?.path.shift() || this.caravan?.path.shift() || this.vigil?.path.shift() || this.boarding?.path.shift() || null;
          } else {
            const next = this.town ? townPaths.steer(this.s, h, this.target) :
              this.range ? outlands.steer(this, this.target) : this.raid ? raid.D.steer(this.raid.map,h,this.target) : this.abbey ? abbey.steer(this.abbey, h, this.target) :
              this.boarding ? boarding.steer(this.boarding,h,this.target) : this.vigil ? curfew.steer(this.vigil,h,this.target) : detour && this.delve ? cave.steer(this.delve.map, h, this.target) : this.target;
            if (next) {
              x = next.x - h.x;
              z = next.z - h.z;
            } else if (this.town) this.target = null;
          }
        }
        if (this.art.assault || this.art.guard > 0 || this.art.released > 0.201) x = z = 0;
        if (this.range?.ride.on) {
          const d=outlands.rein(this,x,z,dt);
          physics.walk(this,d.x,d.z,dt);
        } else if (x || z) {
          const cut = this.art.cut;
          const active = cut && cut.age < cut.wind + cut.half;
          const n =
            (this.attributes.speed *
              traction.step(this) *
              (this.range && !this.range.anger ? 1.24 * outlands.D.stride(this.s,h) : 1) *
              dt *
              (this.art.held
                ? 0.32
                : this.art.change?.ready
                  ? 0.623
                  : channel.active(this)
                    ? 0.556
                    : active
                      ? 0.491
                      : 1)) /
            Math.hypot(x, z);
          const step = (this.town || this.range || this.raid || this.abbey || this.boarding || this.vigil || this.delve || this.caravan) && this.target ? Math.min(1, n) : n;
          // A direction held before the click can still sidestep or
          // close in. Trim just the outward motion that would send the
          // knight back in pursuit on the very next tick.
          let dx = x * step,
            dz = z * step;
          if (standoff && this.lock) {
            const rx = h.x + dx - this.lock.x,
              rz = h.z + dz - this.lock.z;
            const radius = Math.hypot(rx, rz);
            if (radius > standoff) {
              const excess = 1 - standoff / radius;
              dx -= rx * excess;
              dz -= rz * excess;
              if (Math.abs(dx) + Math.abs(dz) < 0.0001) dx = dz = 0;
            }
          }
          if (
            (dx || dz) &&
            !this.art.aim &&
            !this.art.volley.draw &&
            !finishingShot &&
            !active &&
            !channel.occupied(this)
          )
            h.angle = standoff ? Math.atan2(dx, dz) : Math.atan2(x, z);
          physics.walk(this, dx, dz, dt);
        } else physics.walk(this, 0, 0, dt);
      }
      if (this.range && lastRide) {
        outlands.advance(this,h.x-lastRide.x,h.z-lastRide.z,dt);
        outlands.tick(this, dt);
      }
      partners.step(this, dt);
      if (this.town) return;
      if (this.sight && (this.sight.hp <= 0 || this.sight.shield || !this.enemies.includes(this.sight)))
        this.sight = null;
      if (
        this.sight &&
        !this.lock &&
        h.dash <= 0 &&
        h.swing <= 0 &&
        !channel.occupied(this) &&
        !this.art.held &&
        !this.art.assault &&
        !this.art.guard &&
        !this.art.released
      ) {
        h.angle = bearing(h, this.sight);
      }
      if (this.finale) {
        canto.step(this, dt);
        if (this.result) return;
      }
      if (this.wreck) {
        wreck.tick(this, dt);
        if (this.result) return;
      }
      if (this.delve) {
        delve.tick(this, dt);
        if (this.result) return;
      }
      if(this.caravan){
        caravan.tick(this,dt);
        if(this.result)return;
      }
      if (this.boarding) {
        boarding.tick(this,dt,prior);
        if (this.result) return;
      }
      if(this.raid){
        raid.tick(this,dt,prior);
        if(this.result)return;
      }
      if(this.vigil){
        curfew.step(this,dt);
        if(this.result)return;
      }
      if (this.prism && lightStep) {
        prism.tick(this, dt, lightStep);
        if (this.result) return;
      } else if(lightStep&&this.kindling)kindling.tick(this,dt,lightStep);
      if (this.moot && lightStep) {
        if (!this.gale) streamer.tick(this, dt, lightStep);
        battleflag.tick(this, dt);
        if (this.moot.tour && !this.result) wayfire.tick(this, dt, lightStep);
        if (this.result) return;
      }
      if (this.trail) {
        trails.scout(this,dt,lightStep);
        if(this.result)return;
      }
      if (this.siege || this.practice?.sluice?.artillery) {
        bastion.tick(this, dt, incoming);
        if (this.result) return;
      }
      if (this.ember && (this.ember.delay -= dt) <= 0) {
        this.triggerSigil(1, this.ember);
        this.ember = null;
      }
      for (const e of this.enemies) {
        lattice.expire(this, e);
        if (e.shield || e.hp <= 0) temper.reset(e);
        if (e.hp <= 0 || !e.scorch) continue;
        if ((e.scorch.t -= dt) <= 0) {
          const dot = e.scorch;
          dot.t += 1;
          if (--dot.left <= 0) delete e.scorch;
          this.hit(e, dot.amount, "scorch");
        }
      }
      this.enemies = this.enemies.filter((e) => e.hp > 0);
      this.drops = this.drops.filter((d) => {
        if (this.hunt?.step === 2 && this.hunt.gear === d.gear) return true;
        if (distance(h, d) > 1.85) return true;
        this.collect(d);
        return false;
      });
      if (this.delve?.won) {
        this.finish(true);
        return;
      }
      if (!this.enemies.length && !this.delve && !this.range) {
        if (sweep) fencing.crossings(this, dt, sweep);
        if ((this.art.press?.stroke ?? -1) >= 0) this.art.guard = 0;
        this.art.press = null;
        if (this.practice) return;
        if (this.siege?.relief && bastion.relief.pending(this)) return;
        if (this.raid) return raid.quiet(this,dt);
        if (this.prism || this.abbey || this.gale) return this.finish(true);
        if (this.boarding) {
          if (this.boarding.finished) this.finish(true);
          return;
        }
        if(this.vigil){
          if(curfew.battle(this.vigil)){
            melee.interrupt(this);
            channel.interrupt(this);
            shots.clear(this);
            heritage.clear(this);
            talismans.clear(this);
            gadgets.reset(this);
          }
          curfew.quiet(this);
          return;
        }
        if(this.caravan){
          if(this.caravan.fighting&&this.caravan.next<0){
            melee.interrupt(this);
            channel.interrupt(this);
            shots.clear(this);
            heritage.clear(this);
            talismans.clear(this);
            gadgets.reset(this);
          }
          caravan.quiet(this,dt);
          return;
        }
        if (this.wreck) {
          wreck.cleared(this);
          return;
        }
        if (this.trail) {
          melee.interrupt(this);
          channel.interrupt(this);
          shots.clear(this);
          heritage.clear(this);
          talismans.clear(this);
          gadgets.reset(this);
          trails.clear(this);
        } else if (this.wave === 3) this.finish(true);
        else if (this.moot) {
          // Clear held inputs and pending strikes at the same boundary as
          // a new wave. Pending choices cannot be skipped by extra ticks.
          melee.interrupt(this);
          channel.interrupt(this);
          shots.clear(this);
          heritage.clear(this);
          talismans.clear(this);
          gadgets.reset(this);
          fencing.cancel(this);
          fencing.cancelChange(this);
          fencing.lower(this);
          moot.camp(this);
        } else this.spawn();
        return;
      }
      physics.advance(this, dt);
      fleet.current(this, dt);
      if (this.range) outlands.rally(this);
      formation.arrange(this, dt);
      warband.step(this, dt);
      for (const e of this.enemies) if (e.hp > 0 && !this.result) this.ai(e, dt, this.prism || this.abbey || this.gale ? lightStep : prior);
      if (sweep && !this.result) fencing.crossings(this, dt, sweep);
      fencing.resolve(this, dt);
      physics.settle(this, dt);
      if (this.gadget?.action || this.gadget?.aim) {
        gadgets.step(this, dt, gadgetPoses);
        if (this.result) return;
      }
      if (this.pet?.flight) partners.fangs(this, previous);
      if (this.pet?.pinch) partners.pinch(this, previous);
      if (this.pet?.plumes) partners.feathers(this, dt, previous);
      if (this.pet?.field) partners.waves(this, dt, previous);
      if (this.practice?.relay) fencing.relay.tick(this, dt);
      if (this.practice?.shooting) fencing.archery.settle(this);
      const runner = this.shots.length
        ? previous?.get(h) ?? { x: startX, z: startZ, angle: h.angle }
        : null;
      this.shots = this.shots.filter((p) => {
        if (p.plume) return !this.result && wild.plume.fly(this, p, dt, previous);
        if (p.comet) return !this.result && missiles.fly(this, p, dt, previous);
        const f = p.flight;
        const narrow =
          f || this.range || this.raid || this.boarding || this.vigil || this.delve || physics.training(this);
        const before = { x: p.x, z: p.z };
        const available = missiles.elapsed(p, dt);
        let step = available;
        if (f) {
          const speed = Math.hypot(p.vx, p.vz);
          step = Math.min(step, f.left / speed);
          f.left -= step * speed;
        }
        p.x += step * p.vx;
        p.z += step * p.vz;
        if (
          narrow &&
          ((this.delve && !cave.line(this.delve.map, before, p, 0.061)) ||
            ((this.range || this.raid || this.boarding || this.vigil || physics.training(this)) && !this.clearSight(before, p)))
        ) {
          physics.clash(
            this,
            physics.obstacle(this, before, p, 0.128),
            Math.atan2(p.vx, p.vz),
            4,
            false,
            true,
          );
          return false;
        }
        const radius = f?.r ?? (narrow ? 0.626 : 0.7);
        const hit = missiles.shard(this, p, before, runner, dt, available, step, radius);
        if (hit && (!f?.limit || hollows.covers(f.limit, hit))) {
          const origin =
            hit.board !== undefined
              ? { x: h.x - p.vx, z: h.z - p.vz, board: hit.board }
              : { x: p.x - p.vx, z: p.z - p.vz };
          this.hurt(this.zone === 3 ? 22 : 13, origin, "missile", p.owner, hit.at);
          return false;
        }
        if (f) return f.left > 1e-5;
        if (this.delve) return true;
        if (this.raid || this.vigil || this.boarding) return true;
        if (this.range) return distance(h, p) < 21 && this.combatFloor(p.x, p.z);
        if (this.caravan) return this.combatFloor(p.x,p.z);
        if (this.trail) return trails.inside(this.trail, p.x, p.z);
        return this.zone === 3 ? Math.abs(p.x) < 10.5 && Math.abs(p.z) < 9.6 : Math.hypot(p.x, p.z) < 12;
      });
      let resolved = false;
      this.danger = this.danger.filter((p) => {
        if (p.cast?.spent) return false;
        p.t -= p.shape === "lob" ? missiles.elapsed(p, dt) : dt;
        if (p.shape === "ring" || p.shape === "hands") {
          if (!p.spent && dangerAt(p, h)) {
            p.spent = true;
            this.hurt(p.shape === "hands" ? 57 : 48, p, "spell");
          }
          return p.t > 0;
        }
        if (p.t > 0) return true;
        this.emit("blast", p);
        // Sample a one-shot blast when the warning expires, not where the
        // runner will be at the end of the tick. The drill uses the same point.
        const back = dt > 0 ? clamp(-p.t / dt, 0, 1) : 0;
        const foot = { x: h.x + (startX - h.x) * back, z: h.z + (startZ - h.z) * back };
        const inside = dangerAt(p, foot);
        if (p.shape === "lob") {
          if (!inside) this.tally.avoidedLobs++;
          if (this.practice?.mode === 8) this.practice.finished = this.time;
        }
        if (inside && (!(this.raid || this.vigil) || this.clearSight(p, foot))) {
          if (p.cast) resolved = p.cast.spent = true;
          this.hurt(
            p.shape === "lob"
              ? 17
              : p.shape === "fan"
                ? 58
                : p.shape === "dive"
                  ? 69
                  : p.shape === "eclipse"
                    ? 72
                    : this.zone === 4
                      ? 58
                      : 34,
            p,
            "spell",
            undefined,
            this.time - back * dt,
          );
        }
        return false;
      });
      if (resolved) this.danger = this.danger.filter((p) => !p.cast?.spent);
    }
  }
  return {
    World,
    initial,
    load,
    validGear,
    skills,
    comboTime,
    zones,
    enrageAt,
    sigils,
    sigilRank,
    milestones,
    shore,
    route,
    styles,
    tidePlans,
    dangerAt,
    ringRadius,
    lineup,
    jobs,
    plots,
    townPaths,
    trades,
    district,
    runCount,
    plans,
    resources,
    portal,
    slots,
    tiers,
    relics,
    power,
    gearName,
    statText,
    clamp,
    distance,
  };
})();
if (typeof module !== "undefined") module.exports = Frost;
