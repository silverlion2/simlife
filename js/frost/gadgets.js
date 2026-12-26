"use strict";
// Road instruments have independent fittings. No gear slot, item roll,
// timer or combat object is serialized with the plans.
const FrostGadgets = (() => {
  const Physics = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const types = [
    {
      name: "棘索匣",
      route: "杉风坡",
      kind: "绊锁",
      modes: ["张网", "锥刺"],
      mastery: "伏击",
      tactic: "踩入内圈自动绊锁，敌人只进外圈时可再按收索。首领只受伤害与冲击。",
      note: "布好后等满 1.2 秒，下一次触发的伤害与冲击提高 40%。",
    },
    {
      name: "炉心壁",
      route: "红砧峡",
      kind: "护阵",
      modes: ["外廊", "内堡"],
      mastery: "炉芯",
      tactic: "在脚下架设固定护阵。留在阵内分摊伤害，走出边界便失去保护。总承伤量有限。",
      note: "站在内圈时，多吸收 15 个百分点的伤害。总承伤量不变。",
    },
    {
      name: "月梭",
      route: "月白隘",
      kind: "回旋",
      modes: ["穿行", "折锋"],
      mastery: "缝甲",
      tactic: "去、回各可命中一次。去程可再按提前折返，侧移引导返程，绕到盾后。",
      note: "返程击中去程已伤过的敌人，返程伤害与冲击提高 40%。",
    },
  ];
  const index = (id) => Number.isInteger(id) && id >= 0 && id < types.length;
  const binary = (n) => n === 0 || n === 1;
  const delivered = (s, id) => index(id) && Number.isSafeInteger(s?.road?.wins?.[id]) && s.road.wins[id] > 0;
  function initial(s = undefined) {
    return {
      version: 1,
      active: -1,
      level: types.map((_, i) => (delivered(s, i) ? 1 : 0)),
      style: types.map(() => 0),
    };
  }
  function valid(s) {
    const a = s?.gadgets;
    if (
      !a ||
      Array.isArray(a) ||
      Object.keys(a).length !== 4 ||
      a.version !== 1 ||
      !Array.isArray(a.level) ||
      !Array.isArray(a.style) ||
      a.level.length !== types.length ||
      a.style.length !== types.length ||
      (a.active !== -1 && (!index(a.active) || !a.level[a.active]))
    )
      return false;
    return types.every((_, i) => {
      const rank = a.level[i],
        style = a.style[i];
      return (
        Number.isInteger(rank) &&
        rank >= 0 &&
        rank <= 3 &&
        rank > 0 === delivered(s, i) &&
        binary(style) &&
        (rank >= 2 || style === 0)
      );
    });
  }
  // Credit belongs to a successful delivery, even if a player returns to
  // the harbor without ever opening the instrument workshop.
  function unlock(s, id) {
    if (!delivered(s, id) || s.gadgets?.level?.[id] !== 0) return false;
    s.gadgets.level[id] = 1;
    return true;
  }
  function cost(id, level) {
    if (!index(id)) return null;
    if (level === 1) return [0, 8 + 4 * id, 4 + 2 * id, 1 + id, 0];
    if (level === 2) return [0, 20 + 6 * id, 9 + 3 * id, 3 + id, 0];
    return null;
  }
  const workshop = (g) => g.town && !g.result && !g.practice && valid(g.s);
  function upgrade(g, id, expectedLevel) {
    const price = cost(id, expectedLevel);
    if (!price || !workshop(g) || g.s.gadgets.level[id] !== expectedLevel) return false;
    // Recheck the quote as well as the purse. Double-clicks and an old
    // confirmation opened before loading a save cannot pay for the next rank.
    if (!g.spend(price)) return false;
    g.s.gadgets.level[id]++;
    return true;
  }
  function carry(g, id) {
    if (!workshop(g) || g.s.gadgets.active === id || (id !== -1 && (!index(id) || !g.s.gadgets.level[id])))
      return false;
    g.s.gadgets.active = id;
    return true;
  }
  function tune(g, id, style) {
    if (!workshop(g) || !index(id) || !binary(style)) return false;
    const a = g.s.gadgets;
    if (a.level[id] < 2 || a.style[id] === style) return false;
    a.style[id] = style;
    return true;
  }
  // The action card, renderer and combat all use the same dimensions,
  // capacities and timings. Modified mechanisms are choices, not tiers.
  function recipe(id, level = 1, style = 0) {
    if (
      !index(id) ||
      !Number.isInteger(level) ||
      level < 1 ||
      level > 3 ||
      !binary(style) ||
      (style && level < 2)
    )
      return null;
    const base = { id, level, style, mastered: level >= 3 };
    switch (id) {
      case 0:
        return {
          ...base,
          reload: 12,
          reach: 4.5,
          life: 7,
          arm: 0.27,
          trigger: style ? 0.75 : 1.06,
          radius: style ? 1.64 : 2.66,
          lock: style ? 0.55 : 1.1,
          power: style ? 1.37 : 0.9,
          pressure: style ? 3.5 : 2.1,
        };
      case 1:
        return {
          ...base,
          reload: 18,
          radius: style ? 2.2 : 3.6,
          life: style ? 3.8 : 5.8,
          reduction: style ? 52 : 28,
          capacity: 24,
        };
      default:
        return {
          ...base,
          reload: 10,
          reach: style ? 5.8 : 8.2,
          radius: 0.23,
          speed: 16,
          life: 2.2,
          targets: style ? 1 : 3,
          power: style ? 1.16 : 0.78,
          returning: style ? 1.26 : 0.98,
          pressure: style ? 1.46 : 1.06,
        };
    }
  }
  function equipped(s) {
    const a = s?.gadgets;
    if (!a || a.active === -1 || !valid(s)) return null;
    return recipe(a.active, a.level[a.active], a.style[a.active]);
  }

  const { min, max, round, ceil, sqrt, sin, cos, atan2, hypot } = Math;
  const spot = (q) => ({ x: q.x, z: q.z });
  const live = (u) => u.hp > 0 && !u.shield;
  const distance = (a, b) => hypot(a.x - b.x, a.z - b.z);
  const interval = (u) => max(0, min(1, u));
  const mix = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u });
  const enabled = (g) => !g.town && !g.practice && !g.result && g.h.hp > 0;
  function start(g) {
    if (!enabled(g)) return null;
    // Summoning a companion a second time cannot reset an instrument.
    if (g.gadget) return g.gadget;
    const p = equipped(g.s);
    if (!p) return null;
    return {
      p,
      ready: 0,
      fired: -5,
      caught: -5,
      wave: -1,
      action: /** @type {any} */ (null),
      aim: /** @type {any} */ (null),
      uses: 0,
      secondary: 0,
      hits: 0,
      damage: 0,
      prevented: 0,
    };
  }
  function remaining(g) {
    return g.gadget ? max(0, g.gadget.ready - g.time) : 0;
  }
  function reset(g) {
    if (g.gadget) {
      g.gadget.action = null;
      g.gadget.aim = null;
    }
  }
  function signal(g, cue, point, feature = false) {
    const a = g.gadget.action;
    g.emit("gearwork", { id: g.gadget.p.id, cue, ...spot(point), feature, angle: a.angle });
  }
  // Check the route itself, not just the landing point. Thin walls,
  // concave rooms and narrow gates can all hide an otherwise legal tile.
  function trace(g, from, to) {
    const steps = max(1, ceil(distance(from, to) / 0.12));
    let last = from;
    for (let i = 1; i <= steps; i++) {
      const p = i === steps ? to : mix(from, to, i / steps);
      if (!g.combatFloor(p.x, p.z) || !g.clearSight(last, p)) return (i - 1) / steps;
      last = p;
    }
    return 1;
  }
  function aimPoint(g, point, preview = false) {
    const h = g.h,
      p = g.gadget.p;
    const explicit = point && Number.isFinite(point.x) && Number.isFinite(point.z);
    const goal = explicit ? point : g.opponent;
    const angle = goal && distance(h, goal) > 0.05 ? atan2(goal.x - h.x, goal.z - h.z) : h.angle;
    const reach = p.id === 0 ? min(goal ? distance(h, goal) : 2, p.reach) : p.id === 2 ? p.reach : 0;
    const end = { x: h.x + sin(angle) * reach, z: h.z + cos(angle) * reach };
    const fraction = reach && (p.id === 0 || preview) ? trace(g, h, end) : 1;
    return { angle, ...mix(h, end, fraction), blocked: fraction < 1 };
  }
  function steady(g) {
    return enabled(g) && g.h.dash <= 0 && !(g.h.stun > 0) && !g.evading && !g.art.change;
  }
  function ready(g) {
    return !!g.gadget && steady(g) && !remaining(g) && !g.gadget.action && g.enemies.some(live);
  }
  function use(g, point = /** @type {{x:number,z:number}|null} */ (null)) {
    const h = g.h,
      u = g.gadget;
    if (!ready(g) || u.aim) return false;
    const p = u.p;
    const dest = aimPoint(g, point);
    const angle = dest.angle;
    const common = { ...spot(h), angle, age: 0, start: spot(h) };
    if (p.id === 0) {
      const landing = 0.18 + distance(h, dest) * 0.055;
      u.action = {
        ...common,
        ...dest,
        landing,
        armed: landing + p.arm,
        sprung: -1,
        snares: [],
      };
    } else if (p.id === 1) {
      const capacity = max(1, round((g.attributes.hp * p.capacity) / 100));
      u.action = { ...common, capacity, left: capacity, strike: -1, direction: angle };
    } else {
      u.action = {
        ...common,
        traversed: 0,
        back: false,
        turn: -1,
        hits: [new Set(), new Set()],
        wounded: new Set(),
        tail: [],
        retired: -1,
        spark: -1,
      };
    }
    u.wave = g.wave;
    u.uses++;
    u.fired = g.time;
    u.ready = g.time + p.reload;
    signal(g, "launch", h);
    return true;
  }
  // The player may catch a target at the outer edge before the inner
  // plate fires, or reverse the outbound blade early. Neither spends a
  // second activation, extends the lifetime nor restarts the cooldown.
  function alternate(g) {
    const u = g.gadget,
      a = u?.action;
    if (!a || !steady(g) || u.wave !== g.wave) return "";
    if (u.p.id === 2 && a.age >= 0.085 && a.turn < 0 && a.retired < 0) return "recall";
    if (u.p.id !== 0 || a.age < a.armed || a.sprung >= 0 || a.age >= a.armed + u.p.life) return "";
    const enemy = g.enemies.some(
      (e) => live(e) && distance(a, e) <= u.p.radius + Physics.profile(g, e)[0] && trace(g, a, e) === 1,
    );
    return enemy ? "snap" : "";
  }
  function command(g) {
    const u = g.gadget;
    if (!u || u.aim) return false;
    if (!u.action) return use(g);
    const mode = alternate(g);
    if (!mode) return false;
    u.secondary++;
    if (mode === "recall") castBack(g, u.action, u.action.age, false);
    else spring(g, u, u.action, u.action.age, 1, null);
    return true;
  }
  // Holding a physical key creates a cancellable preview, never a queued
  // cast. The quick tap fires as soon as the key is lifted. A stationary
  // shield and secondary commands commit immediately on the press.
  const hold = 0.15;
  function press(g, source) {
    const u = g.gadget;
    if (!u || u.aim || typeof source !== "string" || !source) return false;
    if (u.action || u.p.id === 1) return command(g);
    if (!ready(g)) return false;
    u.aim = {
      source,
      time: g.time,
      wave: g.wave,
      weapon: g.s.equip[0],
      shield: g.s.equip[9],
      guide: null,
    };
    return true;
  }
  function cancel(g) {
    if (!g?.gadget?.aim) return false;
    g.gadget.aim = null;
    return true;
  }
  function held(g) {
    const a = g.gadget?.aim;
    if (!a) return false;
    if (!ready(g) || g.wave !== a.wave || a.weapon !== g.s.equip[0] || a.shield !== g.s.equip[9]) {
      cancel(g);
      return false;
    }
    return true;
  }
  function guide(g, point) {
    if (!held(g)) return null;
    const a = g.gadget.aim;
    if (g.time - a.time < hold) return null;
    a.guide = aimPoint(g, point, true);
    return a.guide;
  }
  function release(g, source, quick, precise) {
    if (!held(g) || g.gadget.aim.source !== source) return false;
    const explicit = g.time - g.gadget.aim.time >= hold;
    cancel(g);
    return use(g, (explicit ? precise : quick) ?? null);
  }
  // Called after armor, physical padding, companions and temporary
  // barriers. The field cannot spend its capacity on an avoided strike.
  function cover(g) {
    const u = g.gadget,
      a = u?.action;
    if (
      !a ||
      !enabled(g) ||
      u.p.id !== 1 ||
      u.wave !== g.wave ||
      a.age >= u.p.life ||
      !a.left ||
      g.time >= u.fired + u.p.life
    )
      return 0;
    const d = distance(g.h, a);
    if (d > u.p.radius || trace(g, a, g.h) < 1) return 0;
    return u.p.reduction + (u.p.mastered && d <= u.p.radius * 0.5 ? 15 : 0);
  }
  function absorb(g, amount, origin, source) {
    if (!(amount > 0) || source === "direct" || !g.gadget) return 0;
    const ratio = cover(g);
    if (!ratio) return 0;
    const u = g.gadget,
      a = u.action;
    const saved = min(a.left, Math.floor((amount * ratio) / 100));
    if (saved > 0) {
      a.left -= saved;
      a.strike = a.age;
      a.direction = origin ? atan2(origin.x - g.h.x, origin.z - g.h.z) : g.h.angle;
      u.prevented += saved;
      signal(g, "brace", g.h, ratio > u.p.reduction);
    }
    return saved;
  }
  // Preserve both endpoints for high-speed contacts. Reuse the same
  // pose map as missiles if one was already captured on this tick.
  function capture(g, previous) {
    const u = g.gadget;
    if (!u?.action || !enabled(g) || u.p.id === 1 || u.wave !== g.wave) return null;
    if (previous) return previous;
    const before = new Map();
    for (const e of g.enemies) if (live(e)) before.set(e, spot(e));
    return before;
  }
  // First entering root of two moving discs. A tangency is a real hit
  // and an overlapping target starts inside, including a stationary trap.
  function crossing(a, b, c, d, radius) {
    const x = a.x - c.x,
      z = a.z - c.z;
    const dx = b.x - d.x - x,
      dz = b.z - d.z - z;
    const q = x * x + z * z - radius * radius;
    if (q <= 0) return 0;
    const speed = dx * dx + dz * dz,
      slope = x * dx + z * dz;
    const disc = slope * slope - speed * q;
    if (disc < 0 || slope >= 0 || speed < 1e-10) return Infinity;
    const t = q / (-slope + sqrt(disc));
    return t <= 1 + 1e-9 ? min(1, t) : Infinity;
  }
  function relative(e, history, t) {
    const prev = history?.get(e);
    return prev ? mix(prev, e, t) : spot(e);
  }
  function strike(g, e, power, source, origin, impulse) {
    const hp = e.hp,
      u = g.gadget;
    const deflected = g.hit(e, g.attributes.attack * power, source, origin, impulse);
    if (hp > e.hp) {
      u.hits++;
      u.damage += hp - max(0, e.hp);
    }
    return { injured: hp > e.hp, deflected };
  }
  // Included in the normal damage and shield totals, never a second
  // reward or persisted combat log. Overkill is excluded from the share.
  function report(g) {
    const u = g.gadget;
    if (!u?.uses) return null;
    const id = u.p.id,
      name = types[id].name;
    return {
      title: name + " × " + u.uses,
      amount: id === 1 ? "分摊 " + round(u.prevented) : "伤害 " + round(u.damage),
      detail:
        id === 1
          ? "已计入护盾吸收"
          : "命中 " +
            u.hits +
            (u.secondary ? " · " + (id === 0 ? "主动收索 " : "提前折返 ") + u.secondary : ""),
    };
  }
  function snare(g, u, a, dt, history) {
    const p = u.p;
    if (a.sprung >= 0) {
      if (a.age - a.sprung >= p.lock + 0.22) reset(g);
      return;
    }
    if (a.age < a.armed) return;
    const old = a.age - dt,
      expires = a.armed + p.life;
    const start = interval((a.armed - old) / dt),
      end = interval((expires - old) / dt);
    let first = Infinity;
    for (const e of g.enemies) {
      if (!live(e)) continue;
      const t = crossing(
        a,
        a,
        relative(e, history, start),
        relative(e, history, end),
        p.trigger + Physics.profile(g, e)[0],
      );
      if (!Number.isFinite(t)) continue;
      const at = start + (end - start) * t;
      if (at < first && trace(g, a, relative(e, history, at)) === 1) first = at;
    }
    if (!Number.isFinite(first)) {
      if (a.age >= expires) {
        signal(g, "expire", a);
        reset(g);
      }
      return;
    }
    spring(g, u, a, old + first * dt, first, history);
  }
  function spring(g, u, a, elapsed, first, history) {
    const p = u.p;
    a.sprung = elapsed;
    const bonus = p.mastered && a.sprung - a.armed >= 1.2 ? 1.4 : 1;
    signal(g, "snap", a, bonus > 1);
    for (const e of [...g.enemies]) {
      if (g.result || u.action !== a) break;
      if (!live(e)) continue;
      const q = relative(e, history, first);
      if (distance(a, q) > p.radius + Physics.profile(g, e)[0] || trace(g, a, q) < 1) continue;
      const { injured } = strike(g, e, p.power * bonus, "snare", a, p.pressure * bonus);
      if (!injured) continue;
      const tied = live(e) && !Physics.fixed(g, e);
      if (tied) e.stun = max(e.stun || 0, p.lock);
      a.snares.push({ e, tied, ...q });
    }
  }
  function retire(g, a, caught) {
    a.retired = a.age;
    a.caught = caught;
    if (caught) g.gadget.caught = g.time;
    signal(g, caught ? "catch" : "expire", a);
  }
  function castBack(g, a, elapsed, obstacle) {
    a.turn = elapsed;
    a.obstacle = obstacle;
    signal(g, "turn", a, obstacle);
  }
  // Integrate the two legs independently. Sort by time-of-contact before
  // enforcing the pierce count. Enemy creation order cannot steal a hit.
  function segment(g, u, a, duration, t0, t1, history) {
    const p = u.p,
      from = spot(a),
      back = a.back;
    const length = back ? distance(g.h, from) : max(0, p.reach - a.traversed);
    if (back && length < 0.13) return retire(g, a, true);
    if (back) a.angle = atan2(g.h.x - a.x, g.h.z - a.z);
    const dx = sin(a.angle),
      dz = cos(a.angle);
    const progress = min(length, p.speed * duration);
    const target = { x: from.x + progress * dx, z: from.z + progress * dz };
    const fraction = trace(g, from, target);
    const to = mix(from, target, fraction);
    const finish = t0 + ((t1 - t0) * progress * fraction) / (p.speed * duration);
    const tagged = a.hits[Number(back)];
    const contacts = [];
    if (tagged.size < p.targets) {
      for (const e of g.enemies) {
        if (!live(e) || tagged.has(e) || e === a.repelled) continue;
        const before = relative(e, history, t0),
          after = relative(e, history, finish);
        const radius = Physics.profile(g, e)[0] + p.radius;
        const at = crossing(from, to, before, after, radius);
        if (!Number.isFinite(at)) continue;
        if (!back && at === 0 && a.traversed === 0 && (before.x - from.x) * dx + (before.z - from.z) * dz < 0)
          continue;
        const where = mix(from, to, at),
          q = mix(before, after, at);
        if (trace(g, where, q) < 1) continue;
        contacts.push({ e, at, where, q, radius });
      }
    }
    let stop = false;
    for (const { e, at, where, q, radius } of contacts.sort((l, r) => l.at - r.at)) {
      if (g.result || u.action !== a) return;
      if (!live(e) || tagged.has(e)) continue;
      if (tagged.size >= p.targets) break;
      tagged.add(e);
      const bonus = back && p.mastered && a.wounded.has(e) ? 1.4 : 1;
      // The incoming ray follows the blade on this leg. No aim is ever
      // taken from the hero after release, especially on a rear impact.
      const origin = {
        x: e.x + where.x - q.x - 0.61 * dx,
        z: e.z + where.z - q.z - 0.61 * dz,
      };
      if (at === 0) {
        // At a turn the next leg may begin inside the contact volume.
        // Use its actual side, never a fictitious flank behind the rim.
        const d = distance(q, where);
        origin.x = e.x + (d > 1e-6 ? (where.x - q.x) / d : -dx) * radius;
        origin.z = e.z + (d > 1e-6 ? (where.z - q.z) / d : -dz) * radius;
      }
      const { injured, deflected } = strike(
        g,
        e,
        (back ? p.returning : p.power) * bonus,
        "shuttle",
        origin,
        p.pressure * bonus,
      );
      if (u.action !== a || g.result) return;
      if (injured) {
        if (!back) a.wounded.add(e);
        a.spark = a.age;
        signal(g, "cut", where, bonus > 1);
      }
      if (deflected || (!back && tagged.size >= p.targets)) {
        Object.assign(a, where);
        if (deflected) a.repelled = e;
        if (back) retire(g, a, false);
        else castBack(g, a, a.age - duration + (progress * fraction * at) / p.speed, !!deflected);
        stop = true;
        break;
      }
    }
    if (stop) return;
    a.traversed += progress * fraction;
    Object.assign(a, to);
    if (fraction < 1 || progress >= length - 1e-8) {
      if (back) retire(g, a, fraction === 1);
      else castBack(g, a, a.age - duration + (progress * fraction) / p.speed, fraction < 1);
    }
  }
  const pause = 0.16;
  function shuttle(g, u, a, dt, history) {
    if (a.retired >= 0) {
      if (a.age - a.retired > 0.18) reset(g);
      return;
    }
    if (a.age >= u.p.life) return retire(g, a, false);
    if (a.turn < 0) segment(g, u, a, dt, 0, 1, history);
    if (u.action !== a || g.result) return;
    if (a.turn >= 0 && a.age > a.turn + pause) {
      a.back = true;
      const elapsed = min(dt, a.age - a.turn - pause);
      segment(g, u, a, elapsed, interval(1 - elapsed / dt), 1, history);
    }
    if (!a.tail.length || distance(a, a.tail[a.tail.length - 1]) > 0.1) {
      a.tail.push({ ...spot(a), age: a.age });
    }
    while (a.tail.length && (a.age - a.tail[0].age > 0.152 || a.tail.length > 14)) a.tail.shift();
  }
  function step(g, dt, history = null) {
    const u = g.gadget,
      a = u?.action;
    if (u?.aim) held(g);
    if (!a || !(dt > 0) || !Number.isFinite(dt)) return;
    if (!enabled(g) || u.wave !== g.wave) return reset(g);
    a.age += dt;
    switch (u.p.id) {
      case 0:
        snare(g, u, a, dt, history);
        break;
      case 1:
        if (a.age >= u.p.life || (!a.left && a.age - a.strike > 0.24)) {
          signal(g, "expire", a);
          reset(g);
        }
        break;
      case 2:
        shuttle(g, u, a, dt, history);
        break;
    }
  }

  return {
    types,
    initial,
    valid,
    unlock,
    cost,
    upgrade,
    carry,
    tune,
    recipe,
    equipped,
    start,
    remaining,
    report,
    reset,
    ready,
    alternate,
    command,
    press,
    cancel,
    guide,
    release,
    hold,
    use,
    cover,
    absorb,
    capture,
    crossing,
    pause,
    step,
  };
})();
if (typeof module !== "undefined") module.exports = FrostGadgets;
