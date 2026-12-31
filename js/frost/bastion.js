"use strict";
// Three independent gates sit between the breakwater and the same city.
// Battle state never goes into the save. Each bolt has a release time,
// flight and point of impact shared by the effects and the simulation.
const FrostBastion = (() => {
  const winch = typeof module !== "undefined" ? require("./windlass") : FrostWindlass;
  const quarrel = typeof module !== "undefined" ? require("./quarrel") : FrostQuarrel;
  const muster = typeof module !== "undefined" ? require("./gatewatch") : FrostGatewatch;
  const bill = typeof module !== "undefined" ? require("./watchbill") : FrostWatchbill;
  const relief = typeof module !== "undefined" ? require("./relief") : FrostRelief;
  const arms = typeof module !== "undefined" ? require("./heraldry") : FrostHeraldry;
  const borough = () => (typeof module !== "undefined" ? require("./borough") : FrostBorough);
  const breakers = () => (typeof module !== "undefined" ? require("./breakwater") : FrostBreakwater);
  const gunner = () => (typeof module !== "undefined" ? require("./ordnance") : FrostOrdnance);
  const capture = (g) => gunner().capture(g);
  const ram = () => (typeof module !== "undefined" ? require("./ram") : FrostRam);
  const zone = 5,
    cap = 999999999;
  const names = ["西闸", "中闸", "东闸"];
  const units = ["锯足潮蟹", "负雷炮螺", "铸潮巨螯"];
  const lanes = [-6.25, 0, 6.25],
    limit = { x: 10.38, z: 9.64 },
    line = 8.47,
    setback = 1.13;
  const engines = [
    {
      name: "重弩台",
      color: "#f4ce85",
      power: 29,
      period: 1.47,
      reach: 13.6,
      area: 0,
      note: "精准狙击最近的敌人，追随移动目标。对首领多造成五成伤害。",
    },
    {
      name: "凝霜塔",
      color: "#75e1ff",
      power: 17,
      period: 2.14,
      reach: 13.05,
      area: 2.89,
      note: "霜弹命中后减慢附近敌人的脚步。减速持续 2 秒，对首领效果减半。",
    },
    {
      name: "铜腹炮",
      color: "#ff9c60",
      power: 57,
      period: 3.44,
      reach: 19.8,
      area: 3.04,
      note: "向远处敌人发射爆弹，优先压制炮螺。落点固定，密集敌群最怕它。",
    },
    {
      name: "济潮所",
      color: "#97ebbf",
      power: 8,
      period: 3.7,
      reach: 24,
      area: 0,
      note: "修补最危急的闸门。若你在维修点 4 米内，同时恢复生命与魔力。",
    },
  ];
  const fronts = [
    { name: "甲潮试探", need: "议事厅二级并通关暮林", hp: 1, force: 1, lv: 3 },
    { name: "逆流双响", need: "通关燎骨熔炉", hp: 2.1, force: 1.22, lv: 5 },
    { name: "海沟之口", need: "通关永夜王庭", hp: 3.62, force: 1.46, lv: 7 },
    { name: "雷雨压城", need: "讨伐覆潮海龙", hp: 5.77, force: 1.71, lv: 8 },
    { name: "沉船舰队", need: "击败司辰者", hp: 9.8, force: 1.92, lv: 11 },
    { name: "不沉之夜", need: "完成归航之夜", hp: 15.21, force: 2.29, lv: 14 },
  ];
  const prizes = [
    ["锯潮肩甲", 5],
    ["螺旋战冠", 4],
    ["破浪盾徽", 9],
    ["赤礁胫鳍", 11],
    ["镇港胸铠", 1],
    ["归航背帆", 8],
  ];
  const finishes = ["鎏金", "海蓝", "珊瑚", "沿用装备"];
  const zero = () => fronts.map(() => 0);
  const initial = () => ({
    version: 1,
    kinds: [0, 1, 2],
    rack: winch.initial(),
    muster: muster.initial(),
    tiers: [1, 1, 1],
    wins: zero(),
    best: zero(),
    intact: zero(),
    shells: 0,
    badges: 0,
    patina: 0,
    device: /** @type {number|string} */ (0),
  });
  const int = (n, hi, lo = 0) => Number.isInteger(n) && n >= lo && n <= hi;
  const list = (a, n, max, min = 0) => Array.isArray(a) && a.length === n && a.every((x) => int(x, max, min));
  const permit = (s, r) =>
    int(r, fronts.length, 1) &&
    s.buildings[0].level >= 2 &&
    !![s.wins[0], s.wins[1], s.wins[2], s.tide.kills, s.saga.wins, s.saga.ending][r - 1];
  const unlocked = (o) => o.wins.reduce((mask, n, i) => (n ? mask | (1 << i) : mask), 0);
  const wearable = (o, badges, patina) =>
    int(badges, (1 << prizes.length) - 1) && !(badges & ~unlocked(o)) && int(patina, finishes.length - 1);
  function wear(g, badges, patina) {
    const o = g.s.bastion;
    if (!g.town || !wearable(o, badges, patina) || (o.badges === badges && o.patina === patina)) return false;
    o.badges = badges;
    o.patina = patina;
    return true;
  }
  function valid(s) {
    const o = s.bastion;
    if (
      !o ||
      o.version !== 1 ||
      !list(o.kinds, 3, engines.length - 1) ||
      !list(o.tiers, 3, 4, 1) ||
      !list(o.wins, fronts.length, cap) ||
      !list(o.best, fronts.length, 1000) ||
      !list(o.intact, fronts.length, cap) ||
      o.intact.some((n, i) => n > o.wins[i]) ||
      !wearable(o, o.badges, o.patina) ||
      !arms.valid(o.device) ||
      !winch.valid(o) ||
      !muster.valid(o.muster) ||
      !int(o.shells, cap)
    )
      return false;
    if (o.wins.some((n, i) => (n ? !o.best[i] || !permit(s, i + 1) || (i && !o.wins[i - 1]) : !!o.best[i])))
      return false;
    if ((o.shells || o.tiers.some((t) => t > 1)) && !o.wins[0]) return false;
    return o.tiers.every((t) => t === 1 || s.buildings[0].level >= t);
  }
  function available(s, rank) {
    return permit(s, rank) && (rank === 1 || !!s.bastion.wins[rank - 2]);
  }
  const requirement = (s, r) =>
    !int(r, fronts.length, 1)
      ? "未开放"
      : !permit(s, r)
        ? fronts[r - 1].need
        : r > 1 && !s.bastion.wins[r - 2]
          ? "先守住第 " + (r - 1) + " 阶外闸"
          : "";
  const total = (o) => o.wins.reduce((a, b) => a + b, 0);
  function quote(s, id) {
    if (!int(id, 2)) return null;
    const o = s.bastion,
      tier = o.tiers[id];
    if (tier >= 4) return null;
    const kind = o.kinds[id],
      shells = [0, 1, 3, 6][tier],
      loot = tier * 3;
    const cost = [18 * tier, 13 * tier, 2 * tier, 0, 21 * tier],
      need = tier + 1;
    const can =
      available(s, 1) &&
      s.buildings[0].level >= need &&
      o.shells >= shells &&
      s.company.loot[kind] >= loot &&
      cost.every((n, i) => s.stock[i] >= n);
    return { tier, kind, cost, loot, shells, need, can };
  }
  function refit(g, id, kind) {
    const o = g.s.bastion;
    if (
      !g.town ||
      !available(g.s, 1) ||
      !int(id, 2) ||
      !int(kind, engines.length - 1) ||
      o.kinds[id] === kind
    )
      return false;
    o.kinds[id] = kind;
    return true;
  }
  function upgrade(g, id, kind, tier) {
    const q = quote(g.s, id),
      o = g.s.bastion;
    if (!g.town || !q?.can || tier !== q.tier || kind !== q.kind || !g.spend(q.cost)) return false;
    o.shells -= q.shells;
    g.s.company.loot[kind] -= q.loot;
    o.tiers[id]++;
    return true;
  }
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const bearing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  function hardware(g, id, tier = g.s.bastion.tiers[id], kind = g.s.bastion.kinds[id]) {
    const works = engines[kind],
      watch = g.s.civic.watch;
    const boost = Math.min(6, g.count(6)) * 4;
    const patrol = watch?.active ? 4 + watch.crews[2].rank * 2 : 0;
    const battery = borough().battery(g.s.civic.south?.tiles, id);
    const capacity = 157 + 37 * (tier - 1) + patrol + g.hall * 6 + battery.hp;
    const power = Math.round(works.power * (1 + boost / 100) * (1 + 0.42 * (tier - 1)));
    return { kind, tier, boost, patrol, max: capacity, power, battery };
  }
  function begin(g, lead = -1) {
    const gates = lanes.map((x, id) => {
      const spec = hardware(g, id);
      return {
        ...spec,
        id,
        x,
        z: line,
        hp: spec.max,
        account: bill.account(),
        remainder: 0,
        clock: 0.26 + id * 0.21,
        ammo: g.s.bastion.rack.load[id],
        pitch: 0,
        fire: spec.kind === 0 ? winch.data() : null,
        angle: Math.PI,
        kick: 0,
        flash: 0,
        mend: 0,
      };
    });
    return {
      gates,
      muster: muster.begin(g, gates, fronts[g.rank - 1]),
      relief: relief.begin(lead),
      flights: /** @type {any[]} */ ([]),
      signal: 60,
      salvo: winch.data(),
      motion: new Map(),
      boost: 0,
      shots: 0,
      damage: 0,
      repairs: 0,
      stops: 0,
      uses: 0,
      broken: 0,
      award: 0,
      record: 0,
      newBest: false,
      settled: false,
    };
  }
  const level = (g) => fronts[g.rank - 1];
  function mend(g, target, n) {
    const v = Math.min(target.max - target.hp, n);
    if (!target.hp || v <= 0) return;
    g.siege.repairs += v;
    target.hp += v;
    if (target.account) target.account.healed += v;
    target.mend = 0.44;
    g.emit("repairGate", { target, n: v });
  }
  const charge = (s, n) => {
    s.signal = Math.min(100, s.signal + n);
  };
  function call(g) {
    const s = g.siege;
    if (!s || g.town || g.result || s.boost > 0 || s.signal < 100) return false;
    s.signal = 0;
    s.uses++;
    s.boost = 6;
    for (const gate of s.gates) {
      if (!gate.hp) continue;
      mend(g, gate, Math.round(gate.max * 0.24));
      // A rally accelerates the ratchet. Keep a bolt already on its
      // power stroke until the cable has cleared the nock.
      if (gate.kind !== 0 || !gate.kick) gate.clock = 0;
    }
    g.emit("rallyGate", s.gates);
    return true;
  }
  function breach(g, target, n, claw = null, cause = 0) {
    if (!target.hp || g.result) return;
    const old = target.hp;
    const lesson = g.practice?.sluice;
    const loss = Math.round(n * (lesson ? 1 : level(g).force));
    if (target.handcart) return relief.damage(g, target, loss, cause);
    const paid = g.siege?.muster ? muster.block(g, target, loss, cause === 1) : loss;
    target.hp = Math.max(0, target.hp - paid);
    bill.record(g, target, cause, loss, old);
    target.flash = 0.3;
    if (!target.hp) {
      if (g.siege) g.siege.broken++;
      target.fell = g.time;
      if (g.siege?.relief) relief.broken(g, target);
    }
    g.emit("hitGate", { target, n: old - target.hp, claw });
    if (g.siege?.broken >= 2) g.finish(false);
  }
  function settle(g) {
    const s = g.siege,
      o = g.s.bastion,
      r = g.rank - 1;
    if (!s || s.settled || s.broken > 1 || g.wave !== 3 || g.enemies.some((e) => e.hp > 0)) return false;
    if (s.relief && (relief.pending(g) || s.relief.saved + s.relief.lost !== 3)) return false;
    s.settled = true;
    s.record = Math.max(
      1,
      Math.round((1000 * s.gates.reduce((a, b) => a + b.hp, 0)) / s.gates.reduce((a, b) => a + b.max, 0)),
    );
    s.newBest = s.record > o.best[r];
    s.award = g.rank + (s.broken ? 0 : 1) + (o.wins[r] ? 0 : 2);
    if (!s.broken) o.intact[r] = Math.min(cap, o.intact[r] + 1);
    o.wins[r] = Math.min(cap, o.wins[r] + 1);
    o.best[r] = Math.max(o.best[r], s.record);
    o.shells = Math.min(cap, o.shells + s.award);
    return true;
  }
  // Lane assignments are fixed for each assault. The last formation
  // always includes the carrier and escorts on both flanks.
  function ranks(rank, wave) {
    const formations = [
      [
        [0, 0],
        [1, 0],
        [2, 0],
      ],
      [
        [0, 0],
        [1, 1],
        [2, 0],
        [2, 0],
      ],
      [
        [1, 2],
        [0, 0],
        [2, 0],
      ],
    ][wave - 1].map(([lane, kind]) => [lane, kind]);
    if (rank >= 2 && wave === 2) formations[3] = [2, 1];
    if (rank >= 2 && wave === 1) formations.push([0, 1]);
    if (rank >= 3 && wave === 3) formations[1] = [0, 1];
    if (rank >= 4 && wave === 1) formations.push([2, 1]);
    if (rank >= 4 && wave === 2) formations.push([0, 0], [1, 0]);
    if (rank >= 5 && wave === 3) formations.push([2, 1]);
    if (rank === 6) formations.push([wave % 3, 0]);
    return formations;
  }
  function spawn(g) {
    const s = g.siege;
    s.flights = [];
    if (s.muster) muster.clear(s.muster);
    if (g.wave > 1) charge(s, 10);
    g.h.mp = 100;
    const offsets = [0, 0, 0];
    for (const [lane, kind] of ranks(g.rank, g.wave)) {
      const row = offsets[lane]++,
        boss = kind === 2;
      const max = Math.round([310, 245, 2690][kind] * level(g).hp * (g.s.saga.aid ? 0.81 : 1));
      const x = lanes[lane] + (row ? (lane === 2 ? -1.7 : 1.7) : 0);
      const z = boss ? -6.62 : (kind === 1 ? -8.74 : -6.03) + 0.37 * lane - row * 0.39;
      g.enemies.push({
        x,
        z,
        kind,
        max,
        hp: max,
        angle: 0,
        turn: 0,
        cool: 0.8 + 0.15 * lane,
        stun: 0,
        swing: 0,
        flash: 0,
        walk: 0,
        carapace: true,
        lane,
        slow: 0,
        lured: 0,
        aim: null,
      });
    }
    if (s.relief) relief.spawn(g, level(g).force);
    g.emit("wave", g.wave);
  }
  const lift = [0.24, 1.03, 3.16, 1.71, 3.4];
  function launch(g, kind, owner, target, n) {
    const from = { x: owner.x, z: owner.z + setback };
    const flight = Math.max(0.19, gap(from, target) / [28, 16, 15, 13][kind]);
    const start = 1.96;
    const p = {
      owner,
      target,
      n,
      kind,
      life: flight,
      left: flight,
      x: from.x,
      y: start,
      z: from.z,
      sx: from.x,
      sy: start,
      sz: from.z,
      tx: target.x,
      tz: target.z,
      end: kind === 3 ? 0.201 : target.kind === 2 ? 1.51 : 0.73,
    };
    g.siege.flights.push(p);
    g.emit("launchGate", p);
  }
  function advance(g, p, dt) {
    p.left = Math.max(0, p.left - dt);
    const u = 1 - p.left / p.life;
    p.x = p.sx + (p.tx - p.sx) * u;
    p.y = p.sy + (p.end - p.sy) * u + 4 * u * (1 - u) * lift[p.kind];
    p.z = p.sz + (p.tz - p.sz) * u;
    if (p.left > 0) return true;
    const k = p.kind,
      t = p.target;
    g.emit("landGate", p);
    if (k === 3) {
      mend(g, t, p.n);
      if (t.hp && gap(g.h, t) < 4) {
        g.heal(p.n);
        g.h.mp = Math.min(100, g.h.mp + 12);
      }
    } else {
      const school = k === 1 ? "frostGate" : "bombGate";
      for (const e of g.enemies) {
        if (e.hp <= 0 || gap(p, e) > engines[k].area) continue;
        if (k === 1) e.slow = 2;
        const hp = e.hp;
        g.hit(e, p.n, school, p.owner, 0.21);
        g.siege.damage += hp - Math.max(e.hp, 0);
      }
    }
    return false;
  }
  function target(g, gate) {
    const k = gate.kind;
    if (k === 3) {
      const hurt = g.siege.gates.filter((a) => a.hp > 0 && a.hp < a.max);
      return hurt.sort((a, b) => a.hp / a.max - b.hp / b.max)[0] || null;
    }
    const origin = k === 0 ? { x: gate.x, z: gate.z + setback } : gate;
    const pool = g.enemies.filter((e) => e.hp > 0 && gap(origin, e) <= engines[k].reach);
    if (k === 2)
      return pool.sort(
        (a, b) => Number(b.kind === 1) - Number(a.kind === 1) || gap(gate, b) - gap(gate, a),
      )[0];
    return pool.sort((a, b) => gap(origin, a) - gap(origin, b))[0];
  }
  // A beacon multiplies the existing, rounded shot. Keep hundredths
  // between releases so that even an 8-point repair engine gets its 5%.
  // A preview has no side effects and a shot on the rack matches shot one.
  function output(gate, rank) {
    const base = Math.round(gate.power * (gate.kind === 3 ? 1 : Math.pow(fronts[rank - 1].hp, 0.547)));
    return base * (100 + (gate.battery?.power || 0)) / 100;
  }
  const firepower = (gate, rank) => Math.round(output(gate, rank));
  function discharge(gate, rank) {
    const due = Math.round(100 * output(gate, rank)) + gate.remainder;
    const shot = Math.round(due / 100);
    gate.remainder = due - shot * 100;
    return shot;
  }
  const cannon = (g, target, n, mark = null) => breach(g, target, n, mark, 1);
  const impact = (g, target, n, mark) => breach(g, target, n, mark, 2);
  function rounds(g, s, dt, prior) {
    s.flights = s.flights.filter(
      (p) =>
        !g.result &&
        (p.kind === 4
          ? gunner().advance(g, p, dt, prior, cannon)
          : p.kind === 0
            ? quarrel.advance(g, p, dt)
            : advance(g, p, dt)),
    );
  }
  function tick(g, dt, prior = /** @type {ReturnType<typeof capture>} */ (null)) {
    const s = g.siege;
    if (g.result) return;
    if (g.practice?.sluice?.artillery) return rounds(g, g.practice.sluice, dt, prior);
    quarrel.frame(s, g.enemies, dt);
    s.boost = Math.max(0, s.boost - dt);
    if (!s.boost) charge(s, dt * 2.9);
    if (s.relief) relief.tick(g, dt, mend);
    if (s.muster) muster.step(g, dt);
    rounds(g, s, dt, prior);
    if (g.result) return;
    for (const gate of s.gates) {
      gate.flash = Math.max(0, gate.flash - dt);
      gate.mend = Math.max(0, gate.mend - dt);
      gate.kick = Math.max(0, gate.kick - dt);
      if (g.intro > 0 || !gate.hp) continue;
      const k = gate.kind;
      gate.clock = Math.max(0, gate.clock - dt * (s.boost ? 2 : 1));
      const victim = target(g, gate);
      if (!victim) continue;
      const aim = k === 0 ? quarrel.solution(g, gate, victim, setback) : null;
      if (aim) {
        if (gate.kick > 0.196 && gate.clock > 0) continue;
        gate.angle = aim.angle;
        gate.pitch = aim.pitch;
      } else
        gate.angle = victim === gate ? Math.PI : Math.atan2(victim.x - gate.x, victim.z - gate.z - setback);
      if (gate.clock > 0) continue;
      gate.clock = engines[k].period;
      gate.kick = 0.28;
      s.shots++;
      const power = discharge(gate, g.rank);
      if (aim) {
        const flight = quarrel.loose(s, gate, victim, power, aim, engines[k].reach);
        s.flights.push(flight);
        g.emit("launchGate", flight);
      } else launch(g, k, gate, victim, power);
    }
  }
  const moves = ["断桩钳", "雷螺炮", "撞城", "沉船齐射"];
  function wind(g, e, kind, gate = null) {
    const dest = gate ?? g.h;
    const boss = e.kind === 2,
      fury = boss && e.hp < e.max * 0.45;
    const time = (boss ? [0.771, 1, 1.32, 1.53] : [0.563, 1.045])[kind] * (fury ? 0.85 : 1);
    const dist = gap(e, dest),
      move = kind === 2 ? Math.min(8.16, Math.max(0, dist - 1.963)) : 0;
    e.angle = bearing(e, dest);
    const alarm = time - (kind === 0 ? breakers().duration(boss) * 0.535 : 0);
    e.aim = {
      kind,
      max: alarm,
      t: alarm,
      angle: e.angle,
      x: dest.x,
      z: dest.z,
      gate,
      fromX: e.x,
      fromZ: e.z,
      move,
      range: boss ? 4.03 : 2.1,
    };
    if (kind === 2) {
      const q = ram().plan(e.aim, fury);
      e.aim.ram = q;
      e.aim.max = e.aim.t = q.duration;
    }
    if (kind === 0) e.aim.clutch = breakers().plan(e, e.aim);
    if (kind === 1 || kind === 3) gunner().orders(g, e, e.aim);
    g.emit("windGate", e);
  }
  function resolve(g, e, a) {
    const boss = e.kind === 2,
      fury = boss && e.hp < e.max * 0.45;
    e.aim = null;
    e.swing = 0.53;
    e.turn++;
    e.cool = (boss ? 1.57 : e.kind === 1 ? 2.3 : 1.14) * (fury ? 0.71 : 1);
    if (a.kind === 1 || a.kind === 3) {
      const s = g.siege ?? g.practice.sluice;
      e.broadside = a.guns;
      for (const q of a.guns) {
        if (q.target.id !== -1 && !q.target.hp) continue;
        const p = gunner().release(e, q, q.target.id === -1 ? 0 : boss && !fury ? 14 : 17);
        s.flights.push(p);
        g.emit("launchGate", p);
      }
    } else {
      g.emit("smashGate", { unit: e, aim: a });
      e.claws = a.clutch;
      e.claws.from = { x: e.x, z: e.z };
    }
  }
  function cancel(g, e) {
    if (!e.aim && !breakers().interrupted(e)) return;
    e.aim = null;
    e.cool = e.kind === 2 ? 1.76 : 0.851;
    if (g.siege) {
      charge(g.siege, 5);
      g.siege.stops++;
    } else if (g.practice?.sluice) g.practice.sluice.broken++;
    g.emit("checkGate", e);
  }
  function contact(g, e, hit) {
    if (hit.lethal) {
      if (g.siege) charge(g.siege, 7);
      e.aim = e.claws = null;
      return;
    }
    if (hit.broken) cancel(g, e);
    if (!g.siege) return;
    // Charge attacks draw attention without erasing a swing already in
    // motion. A perfect riposte can even turn the ship carrier away.
    if (hit.source === "riposte" || (e.kind !== 2 && ["art", "salvo", "collapse"].includes(hit.source))) {
      e.lured = hit.source === "riposte" ? 3.21 : 2.68;
      g.emit("lureGate", e);
    }
  }
  function step(g, e, dt, prior = null) {
    if (e.brake && !(e.swing > 0)) e.brake = null;
    if (e.broadside && !(e.swing > 0)) e.broadside = null;
    const pass = g.practice?.sluice?.passes.at(-1);
    if (pass?.before && g.time - pass.before.at < 0.461) {
      // End this knockback sample on a voluntary step, including a
      // roll released before the next frame. Later impacts start anew.
      if (g.h.dash > 0 || g.move.x || g.move.z) pass.before = null;
      else pass.travel = Math.max(pass.travel, gap(g.h, pass.before));
    }
    const tetherOwner = e.hobbled?.owner;
    const tether = e.hobbled ? quarrel.restraint(g, e, dt) : 1;
    e.slow = Math.max(0, e.slow - dt);
    e.lured = Math.max(0, e.lured - dt);
    const boss = e.kind === 2;
    if (e.stun > 0) {
      if (!boss) cancel(g, e);
      if (e.claws?.stopped) breakers().step(g, e, dt, prior, breach);
      return;
    }
    if (g.intro > 0) return;
    if (e.claws) {
      breakers().step(g, e, dt, prior, breach);
      if (e.claws || g.result || e.hp <= 0) return;
    }
    const a = e.aim;
    if (a) {
      if (a.ram) return ram().advance(g, e, a, dt, prior, impact);
      const elapsed = dt - a.t;
      a.t = Math.max(0, -elapsed);
      if (a.guns) gunner().aim(e, a);
      if (a.t <= 0) {
        resolve(g, e, a);
        if (!a.kind) breakers().step(g, e, elapsed, prior, breach, dt);
      }
      return;
    }
    if (e.swing > 0.102) return;
    e.cool -= dt;
    if (g.practice?.sluice) return breakers().teach(g, e, dt, wind);
    const gates = g.siege.gates;
    let t = gates[e.lane];
    if (!t.hp) {
      const open = gates.filter((q) => q.hp);
      t = open.sort((a, b) => gap(e, a) - gap(e, b))[0];
      if (!t) return;
      e.lane = t.id;
    }
    if (g.siege.relief) t = relief.objective(g, e, t);
    const mark = e.lured ? null : t;
    const dest = mark || g.h;
    const close = gap(g.h, e),
      d = gap(e, dest);
    const ready = d <= (boss ? 3.59 : e.kind === 1 ? 13.82 : mark?.handcart ? 2.71 : 1.79);
    if (e.cool <= 0) {
      if (boss) {
        if (e.turn % 4 === 0 && mark) return wind(g, e, 3);
        if (d > 3.5 && e.turn % 2 === 1) return wind(g, e, 2, mark);
        if ((e.turn % 4 === 2 || !ready) && close < 3.77) return wind(g, e, 0);
        if (ready) return wind(g, e, 0, mark);
      } else if (e.kind === 1) {
        if (ready) return wind(g, e, 1, e.turn % 3 === 2 && close < 7.61 ? null : mark);
      } else {
        if (ready) return wind(g, e, 0, mark);
        if (close < 1.87) return wind(g, e, 0);
      }
    }
    e.angle = bearing(e, dest);
    if (ready) return;
    const slow = e.slow ? (boss ? 0.79 : 0.58) : 1;
    const speed = (boss ? 1.05 : e.kind === 1 ? 1.37 : 2.02) * slow * (1 + (g.rank - 1) * 0.027);
    const stride = speed * tether * dt;
    if (tether < 1) quarrel.count(g.siege, tetherOwner, "denied", speed * (1 - tether) * dt);
    e.walk += stride * 5.81;
    g.moveBy(e, Math.sin(e.angle) * stride, Math.cos(e.angle) * stride);
  }
  return {
    zone,
    muster,
    bill,
    relief,
    winch,
    quarrel,
    breakers,
    lanes,
    names,
    units,
    lift,
    line,
    setback,
    limit,
    fronts,
    moves,
    engines,
    prizes,
    finishes,
    unlocked,
    wearable,
    wear,
    initial,
    valid,
    available,
    requirement,
    total,
    refit,
    quote,
    upgrade,
    hardware,
    output,
    firepower,
    begin,
    call,
    settle,
    ranks,
    spawn,
    target,
    capture,
    tick,
    wind,
    step,
    contact,
  };
})();
if (typeof module !== "undefined") module.exports = FrostBastion;
