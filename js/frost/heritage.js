"use strict";
// A soul travels with one physical item. The three selected sockets belong
// to the knight so a loadout can choose which of its seals answer in battle.
const FrostHeritage = (() => {
  const conditions = typeof module !== "undefined" ? require("./conditions") : FrostConditions;
  const B = typeof module !== "undefined" ? require("./ballistics") : FrostBallistics;
  const roles = ["武锋", "守誓", "奇术"];
  const ores = [
    ["青鹿髓", "暮林", 0x88eda5],
    ["赤炉心", "熔炉", 0xff874d],
    ["霜王骨", "霜庭", 0x89deff],
    ["天雷石", "海龙、钟庭与外闸", 0xcdacff],
  ];
  // Rows correspond to the active groups. Columns share a source,
  // material and school. The physical slot is independent of weapon form.
  const forms = [
    [
      0,
      "回猎",
      "连击终段命中",
      2.2,
      (r) => `掷出贯穿敌人的返刃，去回各造成 ${48 + 12 * r}% 攻击的物理伤害。`,
    ],
    [
      6,
      "熔拳",
      "蓄满武技后命中",
      4,
      (r) => `在落点留下火山口，1.6 秒内喷发 3 次，每次造成 ${54 + 12 * r}% 攻击的火焰伤害。`,
    ],
    [
      5,
      "冰崩",
      "亲手击破架势",
      2.6,
      (r) => `破防处爆开冰棱，对周围敌人造成 ${160 + 39 * r}% 攻击的寒冰伤害，冻结普通敌人 1 秒。`,
    ],
    [
      10,
      "三相",
      "集齐三种元素命中",
      3,
      (r) => `5 秒内集齐火、冰、雷，召下三道追身雷，每道造成 ${83 + 21 * r}% 攻击的雷伤。`,
    ],
    [
      1,
      "荆棘圣衣",
      "生命受损",
      3.1,
      (r) => `四周生出荆棘，造成 ${74 + 18 * r}% 攻击及 35% 护甲的物理伤害，命中后回复 ${2 + r}% 生命。`,
    ],
    [
      7,
      "不熄",
      "受创后仍存活且生命低于 40%",
      21,
      (r) => `余烬护身 6 秒，护盾吸收 ${12 + 4 * r}% 生命的伤害，并在 3 秒内回复 ${9 + 3 * r}% 生命。`,
    ],
    [
      9,
      "逆镜",
      "完美架反",
      3.4,
      (r) => `正面扇形反射寒流，造成 ${114 + 24 * r}% 攻击的寒冰伤害，并获得 ${7 + 2 * r}% 生命的护盾 4 秒。`,
    ],
    [
      11,
      "雷蜕",
      "施放疾步",
      3.6,
      (r) => `原地留下雷影，0.45 秒后爆发 ${123 + 29 * r}% 攻击的雷伤。命中后回转疾步 0.8 秒。`,
    ],
    [
      8,
      "狼契",
      "战兽协攻命中",
      3.5,
      (r) => `狼魂追咬同一目标，重压架势并造成 ${105 + 28 * r}% 攻击的物理伤害，战兽冷却缩短 1 秒。`,
    ],
    [
      2,
      "昼蚀",
      "天陨命中后追击",
      3,
      (r) =>
        `天陨点燃首个目标 4 秒。普攻命中它时爆发 ${128 + 29 * r}% 攻击的范围火伤，恢复 ${8 + 2 * r} 点魔力。`,
    ],
    [
      4,
      "雪葬",
      "霜旋命中",
      4.5,
      (r) => `冻结首个目标并在 1.2 秒后碎裂，造成 ${125 + 31 * r}% 攻击的范围冰伤。目标已死则立即爆发。`,
    ],
    [
      3,
      "飞星",
      "疾步后普攻命中",
      3.5,
      (r) => `疾步后 3 秒内，击中时放出三颗飞星，优先寻找附近不同目标，各造成 ${36 + 9 * r}% 攻击的雷伤。`,
    ],
  ].map(([slot, name, condition, delay, describe], id) => ({
    id,
    slot: Number(slot),
    name: String(name),
    condition: String(condition),
    delay: Number(delay),
    describe: /** @type {(r:number)=>string} */ (describe),
    school: id % 4,
    group: Math.floor(id / 4),
  }));
  const bySlot = forms.slice().sort((a, b) => a.slot - b.slot);
  const colors = ores.map((e) => Number(e[2]));
  const amount = (n, max = 999999999) => Number.isSafeInteger(n) && n >= 0 && n <= max;
  const initial = () => ({ version: 1, ore: [0, 0, 0, 0], active: [-1, -1, -1] });
  const choices = (a) =>
    Array.isArray(a) &&
    a.length === 3 &&
    a.every((n, i) => n === -1 || (amount(n, 11) && forms[n].group === i));
  const valid = (p) =>
    !!p &&
    p.version === 1 &&
    choices(p.active) &&
    Array.isArray(p.ore) &&
    p.ore.length === 4 &&
    p.ore.every((n) => amount(n));
  const limit = (item) => item.tier + 1 + (item.tier === 3 && item.plus >= 4 ? 1 : 0);
  const rank = (item) => item?.soul ?? 0;
  const wear = (s, id) => (amount(id, 11) ? rank(s.equip[forms[id].slot]) : 0);
  const equipped = (s, id) => (amount(id, 11) && s.heritage.active[forms[id].group] === id ? wear(s, id) : 0);
  const validItem = (item) => item.soul === undefined || (amount(item.soul, limit(item)) && item.soul > 0);
  const dues = [0, 1, 2, 3, 5, 8];
  const value = (item) => dues.slice(0, rank(item) + 1).reduce((a, b) => a + b, 0);

  // The matching ore is returned in full on explicit dismantling. Forging
  // also consumes expedition supplies that are not duplicated by salvage.
  function reclaim(s, item) {
    if (!rank(item)) return 0;
    const i = bySlot[item.slot].school,
      material = s.heritage.ore;
    const n = Math.min(value(item), 999999999 - material[i]);
    material[i] += n;
    return n;
  }
  function earn(g, e) {
    if (g.town || g.result || g.practice || e.anchor || (e.kind !== 2 && !e.elite)) return;
    const i = Math.min(3, g.zone),
      material = g.s.heritage.ore;
    const raw = e.kind === 2 ? 2 + Math.floor((g.rank - 1) / 2) + (g.trail ? 1 : 0) : 1;
    const n = Math.min(raw, 999999999 - material[i]);
    if (!n) return;
    material[i] += n;
    g.echo.earned[i] += n;
    g.emit("ore", { i, n, x: e.x, z: e.z });
  }
  function roll(g, e, gear) {
    if (
      g.practice ||
      g.town ||
      gear.tier < 2 ||
      !(e.kind === 2 || e.elite) ||
      bySlot[gear.slot].school !== Math.min(3, g.zone)
    )
      return;
    gear.soul = Math.min(limit(gear), 1 + (gear.tier === 3 ? 1 : 0) + Math.floor(g.rank / 4));
  }
  function quote(s, id) {
    if (!amount(id, 11)) return null;
    const f = forms[id],
      item = s.equip[f.slot],
      now = rank(item),
      cap = limit(item);
    if (now >= cap) return null;
    const next = now + 1;
    const cost = [0, 0, 0, next > 2 ? next - 2 : 0, 9 + 7 * next];
    const route = [4 + 3 * next, 4 + 3 * next, 1 + next, 1 + next][f.school];
    if (f.school !== 3) cost[f.school] = route;
    const glass = f.school === 3 ? route : 0;
    const ore = dues[next];
    return {
      now,
      cap,
      next,
      item,
      cost,
      glass,
      ore,
      ready:
        s.heritage.ore[f.school] >= ore && s.tide.glass >= glass && cost.every((n, i) => s.stock[i] >= n),
    };
  }
  function select(g, id, enabled = true) {
    if (!g.town || !amount(id, 11) || typeof enabled !== "boolean") return false;
    const s = g.s,
      row = forms[id].group;
    if (enabled && !wear(s, id)) return false;
    if ((s.heritage.active[row] === id) === enabled) return false;
    s.heritage.active[row] = enabled ? id : -1;
    return true;
  }
  function kindle(g, id, prior) {
    const q = quote(g.s, id);
    if (
      !g.town ||
      !q?.ready ||
      !prior ||
      q.item !== prior.item ||
      q.now !== prior.now ||
      q.next !== prior.next
    )
      return false;
    const f = forms[id],
      s = g.s;
    if (!g.spend(q.cost)) return false;
    s.tide.glass -= q.glass;
    s.heritage.ore[f.school] -= q.ore;
    q.item.soul = q.next;
    if (s.heritage.active[f.group] === -1) select(g, id);
    return true;
  }
  function donors(s, id) {
    if (!amount(id, 11)) return [];
    const slot = forms[id].slot,
      item = s.equip[slot];
    const candidates = [...s.bag, ...s.kits.chest].filter(
      (g) => g.slot === slot && !g.kit && !g.locked && rank(g) > rank(item) && rank(g) <= limit(item),
    );
    return candidates.sort((a, b) => rank(b) - rank(a));
  }
  // Both objects keep their unrelated stats and stones. Swapping rather
  // than copying also handles upgrades where both items carry a seal.
  function transfer(g, id, from, to, expected, level) {
    if (
      !g.town ||
      !amount(id, 11) ||
      !to ||
      g.s.equip[forms[id].slot] !== to ||
      rank(to) !== level ||
      rank(from) !== expected ||
      !donors(g.s, id).includes(from)
    )
      return false;
    to.soul = expected;
    if (level) from.soul = level;
    else delete from.soul;
    if (g.s.heritage.active[forms[id].group] === -1) select(g, id);
    return true;
  }
  function state() {
    return {
      cd: forms.map(() => 0),
      strikes: forms.map(() => 0),
      damage: forms.map(() => 0),
      spent: forms.map(() => 0),
      restored: forms.map(() => 0),
      earned: [0, 0, 0, 0],
      effects: /** @type {any[]} */ ([]),
      mark: /** @type {any} */ (null),
      shield: 0,
      expiry: 0,
      guard: -1,
      wing: 0,
      mask: 0,
      until: 0,
      full: 0,
      serial: 0,
    };
  }
  function clear(g) {
    const z = g.echo;
    z.effects.length = 0;
    z.mark = null;
    z.mask = z.until = z.wing = z.full = 0;
  }
  function absorb(g, n) {
    const z = g.echo;
    if (!z.shield || z.expiry <= 0) return 0;
    const blocked = Math.min(z.shield, n);
    z.shield -= blocked;
    z.spent[z.guard] += blocked;
    return blocked;
  }
  const position = (p) => ({ x: p.x, z: p.z });
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const live = (e) => e && e.hp > 0 && !e.shield;
  const tag = (id) => "soul" + id;
  const active = (g, id) =>
    !g.town && !g.result && g.echo.cd[id] <= 0 && g.h.hp > 0 ? equipped(g.s, id) : 0;
  function sourceIndex(name) {
    if (!name.startsWith("soul")) return -1;
    const id = Number(name.slice(4));
    return amount(id, 11) && name === tag(id) ? id : -1;
  }
  function wake(g, id, at) {
    const z = g.echo;
    z.cd[id] = forms[id].delay;
    z.strikes[id]++;
    g.emit("awaken", { id, ...position(at), rank: wear(g.s, id) });
  }
  function push(g, id, p, data) {
    const z = g.echo;
    const effect = {
      id,
      ...position(p),
      rank: wear(g.s, id),
      serial: ++z.serial,
      t: 0,
      beat: 0,
      left: 1,
      wait: 0,
      ...data,
    };
    z.effects.push(effect);
    g.emit("soulWind", effect);
    return effect;
  }
  function shield(g, id, ratio, seconds) {
    const z = g.echo;
    const value = Math.ceil(g.attributes.hp * ratio * 0.01);
    if (value > z.shield || z.expiry <= 0) {
      z.shield = value;
      z.guard = id;
    }
    z.expiry = Math.max(z.expiry, seconds);
  }

  const hero = [
    "blade",
    "arrow",
    "spark",
    "art",
    "returnCut",
    "riposte",
    "salvo",
    "gravity",
    "collapse",
    "frost",
    "chain",
    "meteor",
    "afterburn",
    "discharge",
    "splash",
    "iceEcho",
  ];
  // A hit queues follow-ups. The outer hit must first resolve death,
  // salvage and practice resets before any secondary damage can land.
  function strike(g, e, source, contact, combo, pet) {
    const z = g.echo,
      s = g.s;
    if (g.town || g.result || g.h.hp <= 0 || s.heritage.active.every((id) => id < 0)) return;
    const atk = g.attributes.attack;
    if (pet) {
      const r = active(g, 8);
      if (r && g.pet && live(e)) {
        wake(g, 8, e);
        g.pet.cd = Math.max(0, g.pet.cd - 1);
        push(g, 8, e, {
          target: e,
          origin: position(g.pet),
          power: atk * (105 + 28 * r) * 0.01,
          wait: 0.161,
        });
      }
      return;
    }
    if (!hero.includes(source)) return;
    const basic = source === "blade" || B.basic(source);
    const edge = s.heritage.active[0],
      grade = active(g, edge);
    if (grade) {
      if (edge === 0 && combo && basic && B.line(g, g.h, e)) {
        const start = position(g.h);
        const yaw = Math.atan2(e.x - start.x, e.z - start.z);
        const length = B.extent(g, start, yaw, Math.min(15, dist(start, e) + 2.16));
        if (length > 0.1) {
          wake(g, 0, e);
          push(g, 0, start, {
            start,
            end: { x: start.x + Math.sin(yaw) * length, z: start.z + Math.cos(yaw) * length },
            yaw,
            power: atk * (48 + 12 * grade) * 0.01,
            span: 0.176 + 0.013 * length,
            met: new Set(),
            r: 0.927,
          });
        }
      } else if (edge === 1 && z.full > 0 && ["salvo", "art", "gravity", "collapse"].includes(source)) {
        z.full = 0;
        wake(g, 1, e);
        push(g, 1, e, { power: atk * (54 + 12 * grade) * 0.01, r: 2.89, wait: 0.15, delay: 0.707, left: 3 });
      } else if (edge === 2 && contact.broken) {
        wake(g, 2, e);
        push(g, 2, e, { power: atk * (160 + 39 * grade) * 0.01, r: 3.96, wait: 0.105 });
      } else if (edge === 3 && contact.school > 0) {
        if (!z.mask) z.until = 5;
        z.mask |= 1 << contact.school;
        if (z.mask === 14) {
          z.mask = z.until = 0;
          wake(g, 3, e);
          push(g, 3, e, {
            target: e,
            power: atk * (83 + 21 * grade) * 0.01,
            r: 2.116,
            wait: 0.184,
            delay: 0.265,
            left: 3,
          });
        }
      }
    }
    const trick = s.heritage.active[2],
      level = active(g, trick);
    if (!level) return;
    if (trick === 9) {
      if (source === "meteor" && live(e) && !z.mark) {
        z.mark = { target: e, life: 4 };
        g.emit("soulMark", e);
      } else if (basic && z.mark?.target === e) {
        z.mark = null;
        wake(g, 9, e);
        push(g, 9, e, { power: atk * (128 + 29 * level) * 0.01, r: 3.11, wait: 0.094 });
        g.h.mp = Math.min(100, g.h.mp + 8 + 2 * level);
      }
    } else if (trick === 10 && source === "frost") {
      wake(g, 10, e);
      push(g, 10, e, { target: e, power: atk * (125 + 31 * level) * 0.01, r: 3.43, wait: 1.2 });
    } else if (trick === 11 && basic && z.wing > 0) {
      z.wing = 0;
      wake(g, 11, e);
      const start = position(g.h);
      // Choose targets only once. A dead target does not drag a projectile
      // into another room or spawn a second volley.
      const targets = g.enemies
        .filter((a) => live(a) && dist(e, a) < 6 && B.line(g, start, a))
        .sort((a, b) => dist(e, a) - dist(e, b));
      if (!targets.length) targets.push(e);
      for (let i = 0; i < 3; i++) {
        const t = targets[i % targets.length];
        push(g, 11, start, {
          origin: start,
          target: t,
          index: i,
          z0: start.z,
          power: atk * (36 + 9 * level) * 0.01,
          wait: 0.294 + 0.113 * i,
        });
      }
    }
  }
  function dash(g) {
    if (active(g, 11)) g.echo.wing = 3;
    const r = active(g, 7);
    if (!r) return;
    wake(g, 7, g.h);
    push(g, 7, g.h, {
      yaw: g.h.angle,
      power: g.attributes.attack * (123 + 29 * r) * 0.01,
      r: 3.174,
      wait: 0.45,
    });
  }
  function parry(g) {
    const r = active(g, 6);
    if (!r) return;
    wake(g, 6, g.h);
    shield(g, 6, 7 + 2 * r, 4);
    push(g, 6, g.h, {
      yaw: g.h.angle,
      power: g.attributes.attack * (114 + 24 * r) * 0.01,
      r: 5.73,
      wait: 0.081,
    });
  }
  function wound(g) {
    const id = g.s.heritage.active[1];
    const r = active(g, id);
    if (!r) return;
    const h = g.h,
      stats = g.attributes;
    if (id === 4) {
      wake(g, id, h);
      push(g, id, h, {
        power: stats.attack * (74 + 18 * r) * 0.01 + stats.armor * 0.35,
        r: 4.1,
        wait: 0.057,
      });
    } else if (id === 5 && h.hp < stats.hp * 0.4) {
      wake(g, id, h);
      shield(g, id, 12 + 4 * r, 6);
      push(g, id, h, { wait: 0.47, left: 3, delay: 1, power: stats.hp * (3 + r) * 0.01 });
    }
  }

  function blade(g, v, dt) {
    let left = dt;
    while (left > 0 && v.beat < 2) {
      const a = position(v),
        end = v.beat ? v.start : v.end;
      const advance = Math.min(left, Math.max(0, v.span - v.t)),
        k = Math.min(1, advance / Math.max(1e-7, v.span - v.t));
      v.t += advance;
      left -= advance;
      const dx = (end.x - a.x) * k,
        dz = (end.z - a.z) * k;
      v.x += dx;
      v.z += dz;
      const length = dx * dx + dz * dz;
      for (const e of g.enemies) {
        if (!live(e) || v.met.has(e)) continue;
        const q = length ? Math.min(1, Math.max(0, ((e.x - a.x) * dx + (e.z - a.z) * dz) / length)) : 0;
        if (Math.hypot(e.x - a.x - dx * q, e.z - a.z - dz * q) > v.r || !B.line(g, v, e)) continue;
        v.met.add(e);
        g.hit(e, v.power, tag(0), a, 0.341);
      }
      if (v.span - v.t <= 1e-7) {
        v.t = 0;
        v.beat++;
        v.met.clear();
      }
    }
    return v.beat < 2;
  }
  function follow(g, v) {
    const e = v.target;
    if (!e) return;
    if (v.id === 3 || v.id === 10) {
      if (!live(e) || !g.enemies.includes(e)) {
        if (v.id === 10) v.wait = 0;
        return;
      }
      v.x = e.x;
      v.z = e.z;
    }
  }
  function pulse(g, v) {
    const id = v.id;
    if (id === 5) {
      g.echo.restored[id] += g.heal(Math.ceil(v.power));
      v.x = g.h.x;
      v.z = g.h.z;
    }
    if (id === 8 || id === 11) {
      const e = v.target;
      if (!live(e) || !g.enemies.includes(e) || !B.line(g, v.origin, e)) return;
      v.x = e.x;
      v.z = e.z;
      g.hit(e, v.power, tag(id), v.origin, id === 8 ? 2.51 : 0.23);
    } else if (v.r > 0) {
      let hit = false;
      for (const e of g.enemies) {
        if (!live(e) || dist(v, e) > v.r || !B.line(g, v, e)) continue;
        if (id === 6 && Math.cos(Math.atan2(e.x - v.x, e.z - v.z) - v.yaw) < 0.11) continue;
        if (id === 2 && e.kind !== 2 && !e.anchor) conditions.freeze(e, 1);
        g.hit(e, v.power, tag(id), v, id === 6 ? 1.36 : 0.385);
        hit = true;
      }
      if (hit && id === 4) g.echo.restored[id] += g.heal(Math.ceil(g.attributes.hp * (2 + v.rank) * 0.01));
      if (hit && id === 7) g.h.cd[4] = Math.max(0, g.h.cd[4] - 0.8);
    }
    g.emit("soulFlash", { id, x: v.x, z: v.z, r: v.r, angle: v.yaw, beat: v.beat });
  }
  function step(g, dt) {
    if (g.result || g.town) return;
    const z = g.echo;
    for (let i = 0; i < z.cd.length; i++) z.cd[i] = Math.max(0, z.cd[i] - dt);
    z.wing = Math.max(0, z.wing - dt);
    z.full = Math.max(0, z.full - dt);
    if (z.mask && (z.until -= dt) <= 0) z.mask = z.until = 0;
    if (z.expiry > 0 && (z.expiry -= dt) <= 0) z.shield = z.expiry = 0;
    if (z.mark && ((z.mark.life -= dt) <= 0 || !live(z.mark.target) || !g.enemies.includes(z.mark.target)))
      z.mark = null;
    if (!z.effects.length) return;
    z.effects = z.effects.filter((v) => {
      if (v.id === 0) return blade(g, v, dt);
      v.t += dt;
      follow(g, v);
      while (v.left > 0 && v.t >= v.wait) {
        pulse(g, v);
        v.beat++;
        v.left--;
        v.wait += v.delay || 0;
      }
      return v.left > 0;
    });
  }
  return {
    roles,
    ores,
    forms,
    colors,
    bySlot,
    dues,
    choices,
    valid,
    initial,
    limit,
    rank,
    value,
    wear,
    equipped,
    validItem,
    quote,
    select,
    kindle,
    donors,
    transfer,
    reclaim,
    earn,
    roll,
    state,
    clear,
    sourceIndex,
    absorb,
    strike,
    dash,
    parry,
    wound,
    step,
  };
})();
if (typeof module !== "undefined") module.exports = FrostHeritage;
