"use strict";
// A paid crew buys time, not a clear. The hero still needs to defeat
// the escort, stop the ram and survive. No actor leaks back into the city.
const FrostRaidCombat = (() => {
  const Q = typeof module !== "undefined" ? require("./raid") : FrostRaid;
  const A = typeof module !== "undefined" ? require("./raid-arms") : FrostRaidArms;
  const I = typeof module !== "undefined" ? require("./impact") : FrostImpact;
  const { Road: D } = Q;
  const { min, max, abs, round, hypot, sin, cos, atan2, PI } = Math;
  const near = D.distance,
    angle = A.bearing,
    clamp = (n, lo, hi) => min(hi, max(lo, n));
  const arrivals = [
    [
      [0, 0],
      [0, 1, 0],
      [2, 0, 1],
    ],
    [
      [0, 1, 0],
      [1, 0, 1],
      [0, 2, 1, 0],
    ],
    [
      [0, 1, 0],
      [0, 1, 0, 1],
      [0, 2, 1, 0, 1],
    ],
  ];
  const actual = new WeakMap();
  const active = (g) =>
    !!(
      g.raid &&
      !g.town &&
      !g.result &&
      !g.raid.failed &&
      !g.raid.granted &&
      g.h.hp > 0 &&
      g.raid.door.hp > 0
    );
  const tally = (level) => arrivals[level].reduce((n, w) => n + w.length, 0);
  const own = (g, e) => actual.get(g.raid)?.has(e) ?? false;
  // A bolt is paid for by the city. Keep armour and material contacts,
  // but never consume the knight's counter, weapon proc or critical roll.
  function pin(g, e, power, from) {
    if (!active(g) || !own(g, e) || e.hp <= 0) return;
    const n = A.damage(g, e, round(power * (e.breach > 0 ? 1.23 : 1)), from);
    g.tally.hits++;
    g.tally.dealt[0] += min(n, e.hp);
    g.tally.peak = max(g.tally.peak, n);
    e.hp -= n;
    e.flash = 0.124;
    const contact = I.blow(g, e, from, "watchGate", n, false, 0, 0.19);
    if (contact.part !== null) g.tally.chips++;
    g.emit("hit", { unit: e, n, crit: false, contact });
    if (e.hp <= 0) g.down(e);
  }
  function prepare(s, at, level = 0, reward = 0, priority = /** @type {number[]} */ ([])) {
    if (!Number.isInteger(reward) || !Q.slots[reward] || Q.need(s, at, level)) return null;
    if (!Array.isArray(priority) || priority.length > 6) return null;
    const plan = Q.plan(s, at, priority);
    if (!plan || priority.length !== plan.order.length) return null;
    const watch = Q.Watch.make({ ...plan, level }, pin);
    return {
      ...plan,
      level,
      watch,
      reward,
      revision: s.civic.south.revision,
      snaresLeft: plan.snares,
      cable: /** @type {any} */ (null),
      bolts: /** @type {any[]} */ ([]),
      serial: 0,
      ram: /** @type {any} */ (null),
      tripped: 0,
      lost: 0,
      breaches: 0,
      parries: 0,
      repairs: 0,
      paid: [0, 0],
      joinery: 0,
      cover: /** @type {any} */ (null),
      gunSide: -1,
      fireIn: 0.62,
      signal: 0,
      next: 0,
      rest: 0,
      fell: /** @type {any[]} */ ([]),
      failed: false,
      finished: false,
      granted: false,
      award: /** @type {ReturnType<typeof award>|null} */ (null),
      prize: /** @type {any} */ (null),
    };
  }
  function start(g, r) {
    actual.set(r, new Set());
    const station = D.station(
      r.track,
      min(r.track.length - 0.5, Math.max(-D.start, r.track.length * 0.39))
    );
    g.h.x = station.x;
    g.h.z = station.z;
    g.h.angle = station.angle + PI;
    g.h.inv = 0.76;
    wave(g);
  }
  function phase(e, name, time = 0) {
    const p = e.plunderState;
    if (e.plunder === 2) p.caught = A.headStroke(e);
    p.phase = name;
    p.age = 0;
    p.duration = time;
    if (name !== "wind") e.wind = null;
    if (name === "march") p.action = "";
  }
  function add(g, kind, j, landing = false) {
    const r = g.raid;
    const elite = kind === 0 && g.wave === 3 && r.level > 0 && j === 0;
    const hp = round(Q.tiers[r.level].hp[kind] * (elite ? 1.32 : 1));
    const ram = kind === 2;
    const id = ++r.serial;
    const state = {
      age: 0,
      duration: 0,
      clock: 0,
      phase: "march",
      action: "",
      side: id % 2 ? 1 : -1,
      target: "door",
      turn: 0,
      pace: 0,
      speed: 0,
      progress: 0,
      leg: 0,
      rushed: -1,
      spent: false,
      dest: 0,
      reach: 0,
      wasBroken: false,
      snag: false,
      landing,
    };
    const e = {
      id,
      kind,
      plunder: kind,
      plunderState: state,
      max: hp,
      hp,
      angle: 0,
      x: ram ? 0 : state.side * 0.82,
      z: D.start,
      r: ram ? 1.03 : kind ? 0.415 : 0.45,
      walk: 0,
      cool: ram ? 0.62 : 0.35,
      turn: 0,
      stun: 0,
      swing: 0,
      flash: 0,
      elite: elite ? 1 : undefined,
      opening: 0,
      breach: 0,
    };
    if (landing) {
      // The skiff has two hooks. Take the unoccupied one if the
      // defender is waiting at the ladder. Never wait for them to move.
      const { x, z } = r.flank;
      const room = (dx) => {
        const point = { x: x + dx, z: z - 1.257 };
        let clearance = near(g.h, point) - 0.424;
        for (const other of g.enemies)
          if (other.hp > 0) clearance = min(clearance, near(other, point) - D.radius(other));
        return clearance;
      };
      const deck = [0, 1.123, -1.123].sort((a, b) => room(b) - room(a));
      e.x = x + (room(0) > e.r + 0.17 ? 0 : deck[0]);
      e.z = z - 1.257;
      e.cool = 0.672;
      r.signal = 2.8;
      g.emit("raidBeach", e);
    }
    actual.get(r).add(e);
    g.enemies.push(e);
    if (ram) r.ram = e;
    g.emit("raidArrive", e);
    return e;
  }
  function wave(g) {
    const r = g.raid;
    g.wave++;
    g.intro = 0.62;
    r.rest = 0;
    r.next = 0;
    r.waveAt = g.time;
    if (g.wave === 3) g.h.mp = 100;
    g.emit("wave", g.wave);
    queue(g);
  }
  function queue(g) {
    const r = g.raid,
      seq = arrivals[r.level][g.wave - 1];
    if (r.next >= seq.length || g.time < r.waveAt) return;
    const kind = seq[r.next];
    // A stalled column waits off the end of the pier. Avoid materialising
    // a second cart in a body, even when ice interrupts the first arrival.
    const landing =
      r.flank &&
      ((g.wave === 2 && r.next === seq.length - 1) || (g.wave === 3 && r.next === seq.indexOf(2) + 1));
    if (
      !landing &&
      g.enemies.some((e) => e.hp > 0 && e.z - D.start < (kind === 2 || e.kind === 2 ? 2.39 : 1.01))
    )
      return;
    add(g, kind, r.next++, !!landing);
    r.waveAt = g.time + (kind === 2 ? 1.34 : 1.03) - 0.1 * r.level;
  }
  function tick(g, dt, prior) {
    const r = g.raid;
    r.door.flash = max(0, r.door.flash - dt);
    r.signal = max(0, r.signal - dt);
    r.joinery = max(0, r.joinery - dt);
    if (r.cable) r.cable.age += dt;
    if (r.bolts.length) A.bolts(g, dt, prior);
    if (!active(g)) return;
    queue(g);
    A.cover(g, dt, prior);
    Q.Watch.step(g, dt);
  }
  function quiet(g, dt) {
    const r = g.raid;
    if (!active(g) || r.bolts.length || r.next < arrivals[r.level][g.wave - 1].length) return;
    if (g.wave === 3) {
      r.finished = true;
      g.finish(true);
    } else {
      r.rest += dt;
      if (r.rest >= 1.32) wave(g);
    }
  }
  // Distant enemies walk to a visible corner before they can wind up.
  // Once the blade or stock commits, turning round does not follow a dash.
  function turn(e, a, rate, dt) {
    const d = atan2(sin(a - e.angle), cos(a - e.angle));
    const step = clamp(d, -rate * dt, rate * dt);
    e.angle += step;
    e.plunderState.turn = step / max(dt, 0.00001);
    return abs(d - step) < 0.002;
  }
  function wind(g, e, name, target, reach = A.about[name][3]) {
    const p = e.plunderState;
    const t = A.about[name];
    p.action = name;
    p.target = target;
    p.spent = false;
    p.reach = reach;
    phase(e, "wind", t[0]);
    e.turn++;
    const eta = t[0] + (name === "rush" ? 0.22 * rushTime(p) : t[1] * 0.58);
    e.wind = {
      angle: e.angle,
      t: eta,
      max: eta,
      range: reach,
      ranged: name === "bolt",
      time: eta,
      left: eta,
      ...A.project(e, reach),
    };
    g.emit("raidWind", e);
  }
  const rushTime = (p) => clamp((p.reach - A.about.rush[3]) / 7.47, 0.84, 1.68);
  function expose(g, e, t) {
    phase(e, "open", t);
    e.opening = max(e.opening, t);
    e.cool = 0.54;
    if (e.kind === 2) g.emit("raidOpen", e);
  }
  function recover(e) {
    const p = e.plunderState;
    phase(e, "recover", A.about[p.action][2]);
    e.cool = e.kind === 2 ? 0.33 : 0.16;
  }
  function pedestrian(g, e, dt) {
    const r = g.raid,
      p = e.plunderState,
      h = g.h,
      door = r.door;
    const ranged = e.kind === 1,
      dist = near(h, e),
      reach = ranged ? 9.72 : 2.565;
    const visible = D.clear(r.map, e, h, 0.12);
    const hunt = dist < (p.landing ? (ranged ? 7.4 : 4.3) : ranged ? 10.4 : 6.22) && visible;
    const front = A.project(door, 0.53);
    const goal = hunt ? h : front;
    const d = near(e, hunt ? h : door);
    // The entrance's approach can be visible around a corner while
    // the actual jamb is hidden. Test the strike capsule against the exact
    // first contact on the door circle before committing an attacker.
    const radius = ranged ? 0.047 : 0.116;
    const k = min(1, (0.39 + radius) / max(0.00001, d));
    const rim = { x: door.x + (e.x - door.x) * k, z: door.z + (e.z - door.z) * k };
    const line = hunt || D.clear(r.map, e, rim, radius);
    const facing = angle(e, hunt ? h : door);
    if (e.z >= D.landing - 0.65 && line && d < reach) {
      if (turn(e, facing, 6.36, dt) && e.cool <= 0)
        wind(g, e, ranged ? "bolt" : "thrust", hunt ? "hero" : "door");
      return;
    }
    const to = D.steer(r.map, e, goal);
    const speed = (ranged ? 2.03 : 2.49) + 0.195 * r.level;
    const a = angle(e, to),
      n = min(near(e, to), dt * speed);
    if (n < 1e-6) return;
    turn(e, a, 7.517, dt);
    D.move(r.map, e, sin(a) * n, cos(a) * n);
  }
  function preview(g) {
    if (!active(g)) return null;
    const r = g.raid;
    if (!r.snaresLeft || r.ram?.hp <= 0 || r.cable) return null;
    // The chain needs 174 ms to tension. Reserve the ground a charging
    // wheel can still cover in that time so a valid tie cannot spawn behind it.
    const m = r.ram?.plunderState;
    const moving = m?.phase === "strike" && m.action === "rush";
    return D.cable(r.track, g.h, (m?.progress || 0) + (moving ? 2.69 : 0));
  }
  // Tie just one line. It holds for the iron axle, not a passing boot.
  // Until a wheel touches it, it can be recovered without a second fee.
  function line(g) {
    if (!active(g)) return false;
    const r = g.raid;
    if (r.cable) {
      if (near(r.cable, g.h) > 3.24) return false;
      g.emit("raidLift", r.cable);
      r.cable = null;
      r.snaresLeft++;
      return true;
    }
    const p = preview(g);
    if (!p || p.range > 4.12) return false;
    r.cable = { ...p, age: 0 };
    r.snaresLeft--;
    g.emit("raidTie", r.cable);
    return true;
  }
  function roll(
    g,
    e,
    to,
    sweep = /** @type {{
      head: ReturnType<typeof A.head>, prior: ReturnType<typeof A.pack>, age: number, dt: number
    } | null} */ (null)
  ) {
    const r = g.raid,
      p = e.plunderState,
      l = r.track.legs[p.leg];
    const cable = r.cable;
    const stop = cable && cable.d <= to + 1.069 && cable.d >= p.progress - 0.01 && cable.age >= 0.174;
    const start = p.progress,
      end = min(to, l.end);
    const park = stop ? max(cable.d - 1.069, start) : end;
    // Compare both contacts on the same timeline. Moving the axle to
    // the snare first skips the earlier impact of the projecting die.
    p.progress = end;
    Object.assign(e, D.along(l, end));
    if (sweep) {
      const cutoff = stop ? (end > start ? (park - start) / (end - start) : 0) : Infinity;
      const hit = A.die(g, e, sweep.head, sweep.prior, sweep.age, sweep.dt, start, cutoff);
      if (hit && hit !== "evaded") {
        if (e.hp > 0) {
          if (hit === "parry") expose(g, e, 1.96);
          else recover(e);
        }
        return false;
      }
    }
    if (stop) {
      p.progress = park;
      Object.assign(e, D.along(l, park));
      const fast = p.action === "rush";
      r.cable = null;
      r.tripped++;
      p.snag = true;
      const damage = min(e.hp, round(e.max * (fast ? 0.119 : 0.071)));
      e.hp -= damage;
      g.tally.dealt[0] += damage;
      e.flash = 0.137;
      g.emit("raidSnap", { ...cable, e, damage, fast });
      if (e.hp <= 0) g.down(e);
      else expose(g, e, fast ? 2.46 : 1.82);
      return false;
    }
    return true;
  }
  // The axle cannot cut through a corner to point at the hero. Align with
  // the next section, then roll. A long straight gives the ram room to run.
  function ram(g, e, dt) {
    const r = g.raid,
      p = e.plunderState,
      l = r.track.legs[p.leg],
      door = r.door;
    const remaining = l.end - p.progress;
    if (remaining <= 1e-5) {
      if (p.leg < r.track.legs.length - 1) {
        p.leg++;
        return;
      }
      const a = door.angle + PI;
      if (!turn(e, a, 1.857, dt)) return;
      const stand = A.project(door, A.about.smash[3]);
      const d = near(e, stand);
      if (d > 0.001) {
        const step = min(1, (dt * 0.76) / d);
        e.x += (stand.x - e.x) * step;
        e.z += (stand.z - e.z) * step;
        return;
      }
      if (e.cool <= 0) wind(g, e, "smash", "door");
      return;
    }
    if (!turn(e, l.angle, 1.937, dt)) return;
    const dx = g.h.x - e.x,
      dz = g.h.z - e.z;
    const ahead = l.dx * dx + l.dz * dz,
      cross = abs(dx * l.dz - dz * l.dx);
    if (remaining > 6.1 && p.rushed !== l.index && e.cool <= 0 && p.progress >= 1.02) {
      p.rushed = l.index;
      const span = min(remaining - 1.11, 9.4 + r.level * 0.63);
      p.dest = p.progress + span;
      wind(g, e, "rush", "hero", span + A.about.rush[3]);
      return;
    }
    if (e.cool <= 0 && ahead >= 0.62 && ahead <= 2.44 && cross < 0.57 && D.clear(r.map, e, g.h, 0.21)) {
      wind(g, e, "smash", "hero");
      return;
    }
    roll(g, e, p.progress + min(remaining, (1.512 + 0.15 * r.level) * dt));
  }
  function charge(g, e, prior, previous, a, dt) {
    const p = e.plunderState;
    const d = p.dest - (p.reach - A.about.rush[3]) + A.travel(p, p.age);
    const moving = roll(g, e, max(p.progress, d), { head: a, prior, age: previous, dt });
    if (moving && p.age >= p.duration) recover(e);
  }
  function action(g, e, dt, prior) {
    const p = e.plunderState;
    if (p.phase === "march") return e.kind === 2 ? ram(g, e, dt) : pedestrian(g, e, dt);
    if (p.phase === "wind") {
      const left = p.duration - p.age;
      if (e.wind) e.wind.t = e.wind.left = max(0, e.wind.t - dt);
      p.age = min(p.duration, p.age + dt);
      if (p.age < p.duration) return;
      phase(e, "strike", p.action === "rush" ? rushTime(p) : A.about[p.action][1]);
      e.swing = p.duration - max(0, dt - left);
      if (p.action !== "bolt")
        g.emit("raidThrow", { x: e.x, z: e.z, heavy: e.kind === 2, angle: e.angle });
      // Wind-up and the first stroke share a clock, even when the
      // release falls between two simulation samples.
      if (dt <= left + 1e-10) return;
      prior = A.sample(g, prior, left / dt);
      dt -= left;
    }
    const before = p.age;
    const last = e.kind === 2 && p.phase === "strike" ? A.head(e) : null;
    p.age = min(p.duration, p.age + dt);
    if (p.phase === "open" || p.phase === "recover") {
      if (p.age >= p.duration) {
        phase(e, "march");
        p.snag = false;
      }
      return;
    }
    if (p.action === "rush") return charge(g, e, prior, before, last, dt);
    if (p.action === "smash") {
      if (!p.spent && before < p.duration * 0.58) {
        const age = p.age;
        p.age = min(age, p.duration * 0.58);
        const hit = A.die(g, e, last, prior, before, dt);
        if (hit === "parry") {
          if (e.hp > 0) expose(g, e, 1.64);
          return;
        }
        if (hit && hit !== "evaded") {
          recover(e);
          return;
        }
        p.age = age;
      }
      if (p.age >= p.duration) recover(e);
      return;
    }
    if (!p.spent && p.age >= p.duration * 0.58) {
      p.spent = true;
      const now = p.age;
      p.age = p.duration * 0.58;
      const t = min(1, (p.age - before) / dt);
      const hit = A.strike(g, e, A.sample(g, prior, t), dt * (1 - t));
      p.age = now;
      if (hit === "parry" && e.hp > 0) {
        expose(g, e, e.kind === 2 ? 1.64 : 0.87);
        return;
      }
    }
    if (p.age >= p.duration) recover(e);
  }
  function ai(g, e, dt, prior) {
    const p = e.plunderState;
    I.decay(e, dt);
    if (!active(g) || !p || !own(g, e)) return;
    const before = { x: e.x, z: e.z };
    p.turn = 0;
    const broken = e.breach > 0;
    if (broken && !p.wasBroken && p.phase !== "open") expose(g, e, e.kind === 2 ? 1.356 : 0.635);
    p.wasBroken = broken;
    p.clock += dt;
    if (e.stun > 0 || g.intro > 0) {
      if (e.stun > 0 && (p.phase === "wind" || p.phase === "strike")) phase(e, "recover", 0.38);
    } else {
      if (p.phase === "march") e.cool -= dt;
      action(g, e, dt, prior);
    }
    const travel = near(e, before);
    e.walk += travel;
    p.speed = travel / max(dt, 1e-6);
    p.pace += (min(1, p.speed / (e.kind === 2 ? 1.5 : 2.43)) - p.pace) * min(1, dt * 14);
  }
  function down(g, e) {
    const r = g.raid;
    if (!active(g) || !own(g, e) || e.hp > 0 || r.fell.includes(e)) return;
    r.fell.push(e);
    e.wind = null;
    g.emit("death", e);
  }
  // Advance one unopposed cart in its own encounter. A projected street
  // has no combat world, player stats, dispatches, rewards or active watch.
  // Use the same turn radius, acceleration keys and first-hit solver as play.
  function rehearse(plan, level = 0) {
    if (!plan || !Number.isInteger(level) || !Q.tiers[level]) return null;
    const r = {
      ...plan,
      level,
      door: { ...plan.door, hp: plan.door.max },
      serial: 0,
      watch: null,
      cable: null,
      lost: 0,
      breaches: 0,
      failed: false,
      granted: false,
    };
    const samples = [],
      charges = /** @type {number[]} */ ([]);
    const g = {
      wave: 3,
      raid: r,
      h: { x: -80, z: 85, hp: 1 },
      art: { guard: 0 },
      time: 0,
      intro: level ? 0 : 0.62,
      enemies: [],
      emit(name, v) {
        if (name === "raidWind" && v.plunderState.action === "rush") charges.push(samples.length);
      },
    };
    actual.set(r, new Set());
    const e = add(g, 2, 0),
      p = e.plunderState;
    const limit = 60 * Math.ceil(7 + r.track.length + 3.5 * r.track.legs.length);
    const step = 1 / 60;
    const record = () =>
      samples.push({ x: e.x, z: e.z, a: e.angle, phase: p.phase, move: p.action, t: g.time });
    record();
    for (let k = 1; k <= limit && !r.lost; k++) {
      g.time = k * step;
      g.intro = max(0, g.intro - step);
      ai(g, e, step, null);
      if (!(k % 6) || r.lost) record();
    }
    if (!r.lost) return null;
    return { samples, charges, time: g.time };
  }
  function award(g, r) {
    const cap = 999999999;
    const c = g.s.civic,
      q = Q.clone(Q.record(g.s)),
      i = r.level;
    const first = !q.wins[i],
      clean = !r.lost,
      fresh = clean && !q.clean[i],
      ms = min(cap, max(1, round(g.time * 1000)));
    const medals = min(cap - c.seals, +first + +fresh);
    const pb = !q.best[i] || ms < q.best[i];
    q.wins[i] = min(cap, q.wins[i] + 1);
    if (clean) q.clean[i] = min(cap, q.clean[i] + 1);
    if (pb) q.best[i] = ms;
    c.seals += medals;
    c.raid = q;
    return { first, fresh, clean, medals, ms, pb };
  }
  function settle(g) {
    const r = g.raid;
    if (
      !active(g) ||
      !r.finished ||
      g.wave !== 3 ||
      r.next !== arrivals[r.level][2].length ||
      r.fell.length !== tally(r.level) ||
      r.bolts.length ||
      !r.ram ||
      r.ram.hp > 0 ||
      g.zone !== r.level ||
      g.rank !== r.level + 1 ||
      !Q.fresh(g, r) ||
      r.fell.some((e) => !own(g, e) || e.hp > 0) ||
      new Set(r.fell).size !== r.fell.length
    )
      return false;
    r.granted = true;
    r.award = award(g, r);
    // Reserve the selected piece before unrelated drops can fill the bag.
    g.reward(r.ram, true);
    for (const e of r.fell) if (e !== r.ram) g.reward(e, true);
    return true;
  }
  function pursue(g) {
    if (!active(g)) return null;
    let best = null,
      d = Infinity;
    for (const e of g.enemies) {
      if (e.hp <= 0 || !own(g, e)) continue;
      const length = near(e, g.h);
      if (length < d) {
        best = e;
        d = length;
      }
    }
    return best;
  }
  function rally(g, threat = false) {
    if (!active(g)) return false;
    const r = g.raid;
    const pick = threat && g.enemies.find((e) => e.hp > 0 && e.plunderState.landing);
    g.sight = null;
    g.lock = pick || null;
    g.target = pick || D.point(r.route.at(-1));
    g.emit("mark", g.target);
    return true;
  }
  // Predict impact on a stationary torso against the committed bearing.
  // A launch timer alone is too early to catch a distant bolt. A charge
  // has the opposite problem: near the front axle it can hit mid-swing.
  function cue(g, e) {
    const p = e?.plunderState;
    if (!p || e.hp <= 0 || e.stun > 0) return null;
    if (e.kind === 1)
      for (const b of g.raid.bolts)
        if (b.e === e) {
          const dx = g.h.x - b.x,
            dz = g.h.z - b.z,
            along = sin(b.angle) * dx + cos(b.angle) * dz,
            side = cos(b.angle) * dx - sin(b.angle) * dz;
          // Match the torso and quarrel radii at the actual side offset.
          // A glancing shot reaches a standing knight later than a square hit.
          const half = (0.335 + 0.047) ** 2 - side * side;
          if (half < 0 || along < -Math.sqrt(half)) continue;
          const reach = max(0, along - Math.sqrt(half));
          const t = reach / b.speed;
          if (b.age + t > A.airtime(b) + 1e-9 || !D.clear(g.raid.map, b, A.project(b, reach), 0.047)) continue;
          return { source: b, name: "弩箭", eta: t, span: t + b.age + 0.876, clear: false };
        }
    if (p.spent || (p.phase !== "wind" && p.phase !== "strike")) return null;
    const a = p.action,
      heavy = e.kind === 2,
      ranged = a === "bolt",
      rush = a === "rush";
    const wind = p.phase === "wind" ? p.duration - p.age : 0,
      age = p.phase === "strike" ? p.age : 0;
    const duration = rush ? rushTime(p) : A.about[a][1];
    const dx = g.h.x - e.x,
      dz = g.h.z - e.z;
    const ahead = sin(e.angle) * dx + cos(e.angle) * dz,
      lateral = abs(cos(e.angle) * dx - sin(e.angle) * dz);
    const width = 0.335 + (heavy ? 0.267 : ranged ? 0.047 : 0.116);
    const target = ahead - Math.sqrt(max(0, width * width - lateral * lateral));
    const name = heavy ? (rush ? "冲撞" : "槌击") : ranged ? "弩箭" : "枪刺";
    let clear = lateral > width || ahead < 0.1 || !D.clear(g.raid.map, e, g.h, width - 0.335);
    let impact = 0.58 * duration;
    if (heavy) {
      if (!clear) {
        const swing = { action: a, reach: p.reach, duration };
        const travel = A.travel(swing, age);
        const hit = A.arrival(swing, age, target + 0.267 + travel);
        const wire = g.raid.cable;
        if (!Number.isFinite(hit)) clear = true;
        else {
          impact = hit;
          if (rush && wire && wire.d - 1.069 <= p.progress + A.travel(swing, hit) - travel) clear = true;
        }
      }
    } else if (ranged) impact += max(0, target - 1.11) / (12.84 + 1.08 * g.raid.level);
    else clear ||= target > p.reach;
    return { source: e, name, eta: max(0, wind + impact - age), span: A.about[a][0] + impact, clear };
  }
  function incoming(g) {
    const r = g.raid;
    if (!r) return null;
    let best = null,
      score = Infinity;
    for (const b of r.bolts) {
      const dx = g.h.x - b.x,
        dz = g.h.z - b.z,
        along = sin(b.angle) * dx + cos(b.angle) * dz;
      const eta = along / b.speed;
      if (along >= 0 && eta < score && abs(cos(b.angle) * dx - sin(b.angle) * dz) < 0.7) {
        best = b;
        score = eta;
      }
    }
    for (const e of g.enemies) {
      const hit = cue(g, e);
      if (hit && !hit.clear && hit.eta < score) {
        score = hit.eta;
        best = hit.source;
      }
    }
    return best;
  }
  return {
    Q,
    A,
    D,
    arrivals,
    tally,
    own,
    prepare,
    rehearse,
    start,
    tick,
    quiet,
    ai,
    down,
    settle,
    preview,
    line,
    incoming,
    pursue,
    rally,
    cue,
  };
})();
if (typeof module !== "undefined") module.exports = FrostRaidCombat;
