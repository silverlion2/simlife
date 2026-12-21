"use strict";
// The two games share this model. It has no dependencies on Three, the DOM, or a wall clock.
const Frost = (() => {
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const bearing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  const enrageAt = 0.45;
  const zones = [
    { name: "暮林遗迹", boss: "棘冠守门人", note: "双斧突袭 · 躲开赤色震地", color: "#84d5ba", lv: 1 },
    { name: "燎骨熔炉", boss: "熔心暴君", note: "熔岩禁区 · 留意脚下的火印", color: "#ffa466", lv: 3 },
    { name: "永夜王庭", boss: "无冕的霜王", note: "冰环弹幕 · 用疾步穿越", color: "#9fc8ff", lv: 5 },
  ];
  const jobs = [
    { name: "松影哨道", yield: [6, 2, 1] },
    { name: "沉铁矿道", yield: [2, 6, 1] },
    { name: "星语遗址", yield: [2, 2, 3] },
  ];
  const plans = [
    { name: "议事厅", roof: 1, cost: [40, 30, 3, 1], effect: "扩张地界，增加可用地块和人口" },
    { name: "铁匠铺", roof: 0, cost: [25, 20, 2, 0], effect: "提高装备强化上限，每级 +2" },
    { name: "民居", roof: 1, cost: [16, 8, 0, 0], effect: "每级供养 4 名城民，各工坊需 2 人" },
    { name: "伐木场", roof: 2, cost: [15, 10, 0, 0], effect: "每级每轮产出 3 木材" },
    { name: "矿场", roof: 0, cost: [25, 10, 1, 0], effect: "每级每轮产出 3 铁矿" },
    { name: "炼金塔", roof: 3, cost: [25, 25, 4, 1], effect: "每级多携带 1 瓶药剂，每轮产出 1 符文" },
    { name: "哨兵营", roof: 1, cost: [30, 25, 3, 1], effect: "每级提升小队 15% 攻速与英雄 4% 伤害" },
    { name: "钟楼", roof: 2, cost: [40, 30, 6, 2], effect: "每级增加全城 10% 生命与 5% 暴击率" },
  ];
  const resources = ["木材", "铁矿", "符文", "魂核", "金币"];
  const plots = [];
  for (const z of [-5.8, 1.7, 9.2, -13.3, 16.7])
    for (const x of [-7.6, 7.6, -15.2, 15.2]) {
      if (x === 7.6 && z === -5.8) continue;
      plots.push({ x, z, need: Math.max(Math.abs(x) > 10 ? 2 : 1, z < -10 ? 3 : z > 12 ? 4 : 1) });
    }
  const portal = { x: 4.5, z: -3.6 };
  const skills = [
    { name: "焰刃", cd: 0.46, cost: 0, key: "J", desc: "连斩近敌，第三击造成双倍伤害，命中回复魔力。" },
    { name: "霜旋", cd: 4, cost: 17, key: "Q", desc: "冻结周围敌人 2 秒，对首领持续 0.6 秒。" },
    { name: "天陨", cd: 5, cost: 23, key: "E", desc: "在目标处引爆陨石，重创聚集的敌人。" },
    { name: "雷链", cd: 7, cost: 28, key: "R", desc: "闪电跳向附近多个目标，对首个敌人伤害最高。" },
    { name: "疾步", cd: 2.1, cost: 0, key: "空格", desc: "向移动方向闪避，短暂无敌。" },
    { name: "血瓶", cd: 5, cost: 0, key: "F", desc: "恢复 55% 最大生命，回城补满。" },
  ];
  const tiers = ["精制", "魔法", "稀有", "传说"];
  const slots = ["长剑", "胸甲", "戒指", "战靴"];
  const relics = ["斩击吸血 5%", "受创减伤 12%", "魔力回复 +4/秒", "疾步冷却减半"];
  const affix = ["赤锋", "守誓", "迅影", "霜息"];
  const stats = ["攻击", "生命", "暴击", "移速"];
  const scale = [1, 6, 0.45, 0.22];
  const statText = (i, p) => stats[i] + " +" + Math.round(p * scale[i] * 10) / 10 + (i > 1 ? "%" : "");
  const power = (g) => g.base + g.plus * 3;
  const gearName = (g) => g.name + (g.plus ? " +" + g.plus : "");
  /** @typedef {{x:number,z:number}} Position */
  /** @typedef {{slot:number,base:number,plus:number,tier:number,name:string,bonus:number,attr:number}} Gear */
  /** @typedef {Position & {kind:number,max:number,hp:number,angle:number,turn:number,cool:number,stun:number,swing:number,flash:number,walk:number}} Foe */
  function initial(now) {
    return {
      version: 1,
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
      buildings: [
        { site: 0, type: 0, level: 1, skin: 1, style: 1, turn: 0 },
        { site: 3, type: 1, level: 1, skin: 0, style: 0, turn: 0 },
        { site: 4, type: 2, level: 1, skin: 1, style: 0, turn: 0 },
      ],
      equip: slots.map((s, i) => ({
        slot: i,
        base: i === 0 ? 6 : 3,
        plus: 0,
        tier: 0,
        name: "旅者" + s,
        bonus: 0,
        attr: i,
      })),
      bag: /** @type {Gear[]} */ ([]),
      mini: false,
      sound: true,
      zoom: 1,
      best: 0,
    };
  }
  function load(raw, now) {
    if (!raw) return initial(now);
    const s = JSON.parse(raw);
    const ok = (n, max = 1e9) => Number.isInteger(n) && n >= 0 && n <= max;
    const list = (a, len, check) => Array.isArray(a) && a.length === len && a.every((x) => check(x));
    const item = (g) =>
      ok(g.slot, 3) &&
      ok(g.base, 100000) &&
      ok(g.plus, 20) &&
      ok(g.tier, 3) &&
      ok(g.bonus, 5000) &&
      ok(g.attr, 3) &&
      /^[\u4e00-\u9fff·]{1,18}$/.test(g.name);
    if (
      s.version !== 1 ||
      !list(s.stock, 5, (n) => ok(n)) ||
      !list(s.wins, 3, (n) => ok(n)) ||
      !list(s.talents, 4, (n) => ok(n, 8)) ||
      !list(s.equip, 4, item) ||
      s.equip.some((g, i) => g.slot !== i) ||
      !Array.isArray(s.bag) ||
      s.bag.length > 36 ||
      !s.bag.every(item) ||
      !Array.isArray(s.buildings) ||
      s.buildings.length > plots.length ||
      !s.buildings.every(
        (b) =>
          ok(b.site, plots.length - 1) &&
          ok(b.type, 7) &&
          ok(b.level, 4) &&
          b.level &&
          ok(b.skin, 3) &&
          ok(b.style, 2) &&
          (b.ornament === undefined || ok(b.ornament, 3)) &&
          ok(b.turn, 3),
      ) ||
      new Set(s.buildings.map((b) => b.site)).size !== s.buildings.length ||
      s.buildings[0]?.type !== 0 ||
      !s.buildings.some((b) => b.type === 1) ||
      typeof s.paused !== "boolean" ||
      typeof s.sound !== "boolean" ||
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
      !Number.isFinite(s.zoom) ||
      ![s.xp, s.kills, s.points, s.laps, s.best].every((n) => ok(n))
    )
      throw Error("存档格式不符");
    s.zoom = clamp(s.zoom, 0.7, 1.5);
    return s;
  }
  class World {
    /** @type {Foe[]} */ enemies;
    /** @type {Array<Position & {t:number,r:number,max:number}>} */ danger;
    /** @type {Array<Position & {vx:number,vz:number}>} */ shots;
    /** @type {Array<Position & {gear:Gear}>} */ drops;
    /** @type {Position & {angle:number,hp:number,mp:number,pots:number,cd:number[],swing:number,walk:number,inv:number,dash:number,combo:number}} */ h;
    /** @type {Position | null} */ target;
    /** @type {Foe | null} */ lock;
    /** @type {Position} */ move;
    /** @type {number} */ time;
    /** @type {number} */ rank;
    /** @type {number} */ intro;
    /** @type {number} */ wave;
    /** @type {number} */ combo;
    /** @type {number} */ zone;
    /** @type {"victory"|"defeat"|null} */ result;
    summary = { kills: 0, gear: 0, gold: 0, xp: 0, core: 0 };
    /** @param {ReturnType<typeof initial>} save
     * @param {(name:string, payload:unknown)=>void} emit */
    constructor(save, emit = () => {}, random = Math.random) {
      this.s = save;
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
      const a = [0, 0, 0, 0];
      for (const g of this.s.equip) {
        a[g.slot] += power(g);
        a[g.attr] += g.bonus;
      }
      return {
        attack: Math.round((11 + this.s.level * 3 + a[0]) * (1 + 0.04 * this.count(6))),
        hp: Math.floor((120 + this.s.level * 14 + 6 * a[1]) * (1 + 0.1 * this.count(7))),
        crit: Math.min(0.8, 0.06 + 0.0045 * a[2] + 0.05 * this.count(7)),
        speed: 6.1 * (1 + Math.min(0.7, 0.0022 * a[3])),
        pots: 3 + this.count(5),
      };
    }
    get period() {
      return 10 / (1 + 0.17 * (this.s.party - 1) + 0.15 * this.count(6));
    }
    get yield() {
      const s = this.s,
        r = jobs[s.route].yield;
      return [r[0] + this.count(3) * 3, r[1] + this.count(4) * 3, r[2] + this.count(5), 0, 4 + s.party];
    }
    advance(now) {
      const s = this.s;
      const dt = clamp((now - s.time) / 1000, 0, 28800);
      s.time = now;
      if (s.paused) return 0;
      s.tick += dt / this.period;
      const n = Math.floor(s.tick);
      if (n) {
        s.tick -= n;
        s.laps += n;
        const gain = this.yield.map(
          (x, i) => x * n + (i === 2 ? Math.floor(s.laps / 5) - Math.floor((s.laps - n) / 5) : 0),
        );
        this.gain(gain);
        this.emit("supply", gain);
      }
      return n;
    }
    gain(arr) {
      arr.forEach((n, i) => (this.s.stock[i] = Math.min(999999999, this.s.stock[i] + n)));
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
        !plots[site] ||
        plots[site].need > this.hall ||
        this.s.buildings.some((b) => b.site === site)
      )
        return false;
      if (!plans[design.type] || !design.type) return false;
      if (
        design.ornament !== undefined &&
        (!Number.isInteger(design.ornament) || design.ornament < 0 || design.ornament > 3)
      )
        return false;
      if (design.type !== 2 && this.workers + 2 > this.population) {
        this.say("人手不足，请先建造或升级民居");
        return false;
      }
      if (!this.spend(plans[design.type].cost)) return false;
      this.s.buildings.push({ ...design, site, level: 1 });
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
    equip(i) {
      const s = this.s,
        g = s.bag[i];
      if (!g) return;
      s.bag[i] = s.equip[g.slot];
      s.equip[g.slot] = g;
      this.h.hp = Math.min(this.attributes.hp, this.h.hp);
      if (this.town) this.home();
    }
    salvage(i) {
      const g = this.s.bag[i];
      if (!g) return;
      this.s.bag.splice(i, 1);
      this.gain([0, 2 + g.tier, 0, 0, 8 + g.tier * 10 + g.plus * 5]);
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
      return [
        ["点燃炉火", "在铁匠铺强化一件装备", "forge", s.equip.some((g) => g.plus) || s.bag.some((g) => g.plus)],
        ["暮林的呼唤", "击败暮林遗迹的守门人", "gates", s.wins[0] > 0],
        ["城邦初兴", "新建一座工坊或民居", "build", s.buildings.length >= 4],
        ["远征之约", "将横版远征小队升至 2 级", "party", s.party >= 2],
        ["炉心余烬", "穿过熔炉，击败熔心暴君", "gates", s.wins[1] > 0],
        ["终夜破晓", "在永夜王庭击败霜王", "gates", s.wins[2] > 0],
        ["无尽试炼", "挑战更高阶的王庭", "gates", false],
      ][s.quest];
    }
    claim() {
      if (!this.task[3]) return false;
      this.s.quest++;
      this.s.points++;
      this.gain([15, 15, 2, 0, 35]);
      return true;
    }
    home() {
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
      this.h = {
        x: 0,
        z: 0,
        angle: -0.48,
        hp: this.attributes.hp,
        mp: 100,
        pots: this.attributes.pots,
        cd: skills.map(() => 0),
        swing: 0,
        walk: 0,
        inv: 0,
        dash: 0,
        combo: 0,
      };
      this.target = null;
      this.lock = null;
      this.combo = 0;
      this.move = { x: 0, z: 0 };
    }
    enter(zone, rank = 1) {
      if (!this.town || !zones[zone] || (zone && !this.s.wins[zone - 1]) || rank > 1 + this.s.wins[zone])
        return false;
      this.home();
      this.zone = zone;
      this.rank = rank;
      this.h.z = 4;
      this.summary = { kills: 0, gear: 0, gold: 0, xp: 0, core: 0 };
      this.spawn();
      return true;
    }
    spawn() {
      this.wave++;
      this.intro = 1;
      this.shots = [];
      this.danger = [];
      const boss = this.wave === 3;
      const num = boss ? 1 : 3 + this.wave + this.zone;
      const offset = this.wave === 1 ? 0 : Math.PI * 0.8 + this.random() * 0.4;
      if (boss) this.h.mp = 100;
      for (let i = 0; i < num; i++) {
        const angle = offset + (Math.PI * (i + 0.5)) / num;
        const kind = boss ? 2 : i % 3 === 1 ? 1 : 0;
        const max = Math.ceil(
          (boss ? 750 : kind ? 62 : 91) * (1 + this.zone * 0.91) * (1 + (this.rank - 1) * 0.36),
        );
        this.enemies.push({
          x: boss ? 0 : Math.cos(angle) * 7,
          z: boss ? -4 : -Math.sin(angle) * 6,
          angle: 0,
          kind,
          max,
          hp: max,
          turn: 0,
          cool: 1 + i * 0.15,
          stun: 0,
          swing: 0,
          flash: 0,
          walk: 0,
        });
      }
      this.emit("wave", this.wave);
    }
    say(text) {
      this.emit("text", text);
    }
    direction(x, z) {
      this.move = { x, z };
      if (x || z) {
        this.target = null;
        this.lock = null;
      }
    }
    click(point) {
      if (this.result) return;
      const tagged = this.drops.find((drop) => drop === point);
      const near = tagged ? null : this.nearest(point, 1.35);
      const loot = tagged || this.drops.find((d) => distance(d, point) < 1);
      this.lock = near;
      this.target = near || loot || point;
      this.emit("mark", this.target);
    }
    nearest(from, r = 100) {
      /** @type {Foe|null} */ let res = null;
      for (const e of this.enemies) {
        const d = distance(e, from);
        if (d < r && e.hp > 0) {
          r = d;
          res = e;
        }
      }
      return res;
    }
    moveBy(unit, x, z) {
      const lim = this.town ? 18 : 10.7;
      const allowed = (x, z) =>
        this.town
          ? !this.s.buildings.some((b) => {
              const p = plots[b.site];
              return Math.abs(p.x - x) < 2.55 && Math.abs(p.z - z) < 2.15;
            })
          : Math.hypot(x, z) < lim;
      if (allowed(unit.x + x, unit.z)) unit.x = clamp(unit.x + x, -lim, lim);
      if (allowed(unit.x, unit.z + z)) unit.z = clamp(unit.z + z, -lim, lim);
    }
    use(i, point) {
      const h = this.h,
        skill = skills[i];
      if (this.result || !skill || h.cd[i] > 0 || h.dash > 0) return;
      if (h.mp < skill.cost) {
        this.say("魔力不足，使用焰刃回能");
        return;
      }
      if (i === 5) {
        if (!h.pots || h.hp >= this.attributes.hp) {
          this.say(!h.pots ? "药剂已用尽" : "生命已满");
          return;
        }
        h.hp = Math.min(this.attributes.hp, h.hp + Math.ceil(this.attributes.hp * 0.55));
        h.pots--;
      }
      const enemy = this.lock || this.nearest(h);
      if (i === 0 && enemy && distance(h, enemy) > 2.85) {
        this.lock = this.target = enemy;
        return;
      }
      if (i === 4) {
        if (this.move.x || this.move.z) h.angle = bearing({ x: 0, z: 0 }, this.move);
        else if (this.target) h.angle = bearing(h, this.target);
        h.inv = 0.42;
        h.dash = 0.18;
      } else if (enemy) h.angle = bearing(h, enemy);
      h.cd[i] = i === 4 && this.s.equip[3].tier === 3 ? skill.cd * 0.5 : skill.cd;
      h.mp -= skill.cost;
      if (i < 4) h.swing = 0.32;
      const dest =
        i === 2 ? point || enemy || { x: h.x + Math.sin(h.angle) * 4, z: h.z + Math.cos(h.angle) * 4 } : h;
      this.emit("cast", { i, x: dest.x, z: dest.z, angle: h.angle });
      let dmg = this.attributes.attack * (1 + (this.s.talents[i] || 0) * 0.16);
      if (i === 0) {
        h.combo = this.combo > 0 ? (h.combo + 1) % 3 : 0;
        this.combo = 1.2;
        if (h.combo === 2) dmg *= 2;
      }
      if (i === 3) {
        const sorted = [...this.enemies].sort((a, b) => distance(h, a) - distance(h, b));
        /** @type {Position} */ let last = h;
        for (const e of sorted.slice(0, 5)) {
          if (distance(h, e) > 14) break;
          this.emit("bolt", { a: last, b: e });
          this.hit(e, dmg * 2.5);
          dmg *= 0.84;
          last = e;
        }
      } else if (i < 3) {
        for (const e of this.enemies) {
          if (distance(e, dest) > [3.15, 5.4, 4][i]) continue;
          if (i === 0 && Math.cos(bearing(h, e) - h.angle) < -0.18) continue;
          if (i === 1) e.stun = e.kind === 2 ? 0.6 : 2;
          if (i === 0) {
            h.mp = Math.min(100, h.mp + 6);
            if (this.s.equip[0].tier === 3) h.hp = Math.min(this.attributes.hp, h.hp + Math.ceil(dmg * 0.05));
          }
          this.hit(e, dmg * [1, 1.65, 3.9][i]);
        }
      }
    }
    hit(e, amount) {
      if (e.hp <= 0) return;
      const crit = this.random() < this.attributes.crit;
      const n = Math.round(amount * (crit ? 1.85 : 1) * (0.92 + this.random() * 0.16));
      e.hp -= n;
      e.flash = 0.14;
      this.emit("hit", { unit: e, n, crit });
      if (e.hp <= 0) {
        if (this.lock === e) this.lock = this.target = null;
        this.reward(e);
      }
    }
    reward(e) {
      const boss = e.kind === 2,
        s = this.s;
      s.kills++;
      this.summary.kills++;
      const xp = (boss ? 80 : 17) + this.zone * 5;
      const gold = (boss ? 35 : 5) * this.rank;
      this.summary.gold += gold;
      this.summary.xp += xp;
      s.xp += xp;
      this.gain([0, 0, 0, 0, gold]);
      while (s.xp >= this.next && s.level < 100) {
        s.xp -= this.next;
        s.level++;
        s.points++;
        this.h.hp = this.attributes.hp;
        this.emit("level", s.level);
      }
      if (boss || this.random() < 0.33 || this.summary.kills === 1) {
        const slot = Math.floor(this.random() * 4);
        const r = this.random();
        const tier = boss
          ? r < 0.24 + this.zone * 0.13
            ? 3
            : 2
          : r < 0.03
            ? 3
            : r < 0.18
              ? 2
              : r < 0.67
                ? 1
                : 0;
        const attr = Math.floor(this.random() * 4);
        const base = 5 + this.zone * 4 + this.rank * 2 + tier * 3 + Math.floor(this.random() * 4);
        const gear = {
          slot,
          base,
          tier,
          attr,
          bonus: tier * (1 + this.zone),
          plus: 0,
          name: affix[attr] + "·" + ["灰烬", "幽蓝", "黎明", "神谕"][tier] + slots[slot],
        };
        this.drops.push({ x: e.x, z: e.z, gear });
        this.emit("drop", gear);
      }
      this.emit("death", e);
    }
    collect(drop) {
      const s = this.s;
      if (s.bag.length >= 36) {
        const i = s.bag.findIndex((g) => !g.plus && g.tier < drop.gear.tier);
        if (i < 0) {
          this.gain([0, 3, 0, 0, 18]);
          this.say("背包已满，新掉落已分解");
          return;
        }
        this.salvage(i);
        this.say("背包已满，已分解一件低品质装备");
      }
      s.bag.push(drop.gear);
      this.summary.gear++;
      this.emit("loot", drop.gear);
    }
    finish(win) {
      if (win) {
        this.s.wins[this.zone]++;
        this.summary.core = (this.zone + 1) * this.rank;
        this.gain([0, 0, 0, this.summary.core]);
        this.s.best = Math.max(this.s.best, this.rank);
        for (const d of this.drops) this.collect(d);
      }
      this.drops = [];
      this.result = win ? "victory" : "defeat";
      this.emit("end", this.result);
    }
    hurt(dmg) {
      if (this.h.inv > 0 || this.result) return;
      const n = Math.round(
        dmg * (1 + this.zone * 0.3 + (this.rank - 1) * 0.22) * (this.s.equip[1].tier === 3 ? 0.88 : 1),
      );
      this.h.hp = Math.max(0, this.h.hp - n);
      this.h.inv = 0.28;
      this.emit("hurt", n);
      if (this.h.hp === 0) this.finish(false);
    }
    fire(from, angle, speed) {
      this.shots.push({ x: from.x, z: from.z, vx: Math.sin(angle) * speed, vz: Math.cos(angle) * speed });
    }
    area(p, r, t) {
      this.danger.push({ x: p.x, z: p.z, r, t, max: t });
    }
    ai(e, dt) {
      const h = this.h;
      e.stun -= dt;
      e.flash -= dt;
      e.swing -= dt;
      if (e.stun > 0 || this.intro > 0) return;
      const d = distance(h, e),
        boss = e.kind === 2;
      e.angle = bearing(e, h);
      e.cool -= dt;
      const reach = boss ? 2.35 : e.kind ? 7.5 : 1.32;
      if (d > reach && e.swing <= 0) {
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
        const enraged = e.hp < e.max * enrageAt;
        e.turn++;
        if (this.zone === 2 || enraged) {
          for (let i = 0; i < 10; i++) this.fire(e, e.angle + (i * Math.PI) / 5 + e.turn * 0.31, 4.1);
        }
        if (this.zone === 0 && e.turn % 2 === 0) {
          for (let i = 1; i <= 4; i++)
            this.area(
              { x: e.x + Math.sin(e.angle) * i * 2, z: e.z + Math.cos(e.angle) * i * 2 },
              1.38,
              0.42 + 0.12 * i,
            );
        }
        if (this.zone === 1) {
          for (let i = 0; i < 6; i++) {
            const a = (Math.PI * i) / 3 + e.turn;
            this.area({ x: Math.sin(a) * 6, z: Math.cos(a) * 6 }, 2.48, 1.4);
          }
        }
        if (this.zone === 2 && e.turn % 3 === 0) {
          for (let i = 0; i < 8; i++)
            this.area({ x: Math.sin((i * Math.PI) / 4) * 3, z: Math.cos((i * Math.PI) / 4) * 3 }, 1.55, 1);
        }
        this.area(h, 2.4, 0.95);
        if (this.zone === 1 || enraged)
          for (let i = -1; i <= 1; i += 2) this.area({ x: h.x + 3 * i, z: h.z }, 1.65, 1.2);
        if (d < 3.1) this.area(e, 3.05, 0.72);
        e.cool = enraged ? 1.7 : 2.25;
        e.swing = 0.55;
      } else if (d <= reach) {
        if (e.kind === 1) this.fire(e, e.angle, 5.5);
        else this.hurt(9);
        e.cool = e.kind ? 2.3 : 1.32;
        e.swing = 0.32;
      }
    }
    step(dt) {
      if (this.result) return;
      const h = this.h;
      this.time += dt;
      this.intro -= dt;
      this.combo -= dt;
      h.cd = h.cd.map((x) => Math.max(0, x - dt));
      h.inv -= dt;
      h.swing -= dt;
      h.mp = Math.min(100, h.mp + dt * (this.town ? 25 : this.s.equip[2].tier === 3 ? 9 : 5));
      if (h.dash > 0) {
        const step = 22 * Math.min(h.dash, dt);
        h.dash -= dt;
        this.moveBy(h, step * Math.sin(h.angle), step * Math.cos(h.angle));
      } else {
        let { x, z } = this.move;
        if (this.target) {
          if (distance(this.target, h) < (this.lock ? 2.6 : 0.18)) {
            if (this.lock) this.use(0);
            else this.target = null;
          } else {
            x = this.target.x - h.x;
            z = this.target.z - h.z;
          }
        }
        if (x || z) {
          h.angle = Math.atan2(x, z);
          h.walk += dt * 12;
          const n = (this.attributes.speed * dt) / Math.hypot(x, z);
          this.moveBy(h, x * n, z * n);
        } else h.walk = 0;
      }
      if (this.town) return;
      this.enemies = this.enemies.filter((e) => e.hp > 0);
      this.drops = this.drops.filter((d) => {
        if (distance(h, d) > 1.85) return true;
        this.collect(d);
        return false;
      });
      if (!this.enemies.length) {
        if (this.wave === 3) this.finish(true);
        else this.spawn();
        return;
      }
      for (const e of this.enemies) this.ai(e, dt);
      this.shots = this.shots.filter((p) => {
        p.x += dt * p.vx;
        p.z += dt * p.vz;
        if (distance(h, p) < 0.7) {
          this.hurt(13);
          return false;
        }
        return Math.hypot(p.x, p.z) < 12;
      });
      this.danger = this.danger.filter((p) => {
        p.t -= dt;
        if (p.t > 0) return true;
        this.emit("blast", p);
        if (distance(h, p) < p.r) this.hurt(34);
        return false;
      });
    }
  }
  return {
    World,
    initial,
    load,
    skills,
    zones,
    enrageAt,
    jobs,
    plots,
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
