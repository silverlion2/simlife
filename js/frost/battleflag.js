"use strict";
// A standard is a weapon with two endpoints. All measurements and clocks
// use arena metres and simulation seconds. Effects only get position copies.
const FrostBattleflag = (() => {
  const C = typeof module !== "undefined" ? require("./conditions") : FrostConditions;
  const Gale = typeof module !== "undefined" ? require("./gale") : FrostGale;
  const M = typeof module !== "undefined" ? require("./moot") : FrostMoot;
  const { min, max, hypot, ceil } = Math;
  const source = ["bannerFire", "bannerIce", "bannerArc"];
  const radius = [3.35, 3.92, 1.18];
  const duration = 4.8,
    range = 9.6,
    cooldown = 5.8;
  const at = (p) => ({ x: p.x, z: p.z });
  const gap = (p, q) => hypot(p.x - q.x, p.z - q.z);
  function segment(a, b, p) {
    const x = b.x - a.x,
      z = b.z - a.z;
    const t = min(1, max(0, ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1)));
    return hypot(p.x - a.x - t * x, p.z - a.z - t * z);
  }
  const ready = (g) => !!(g.moot?.field && !g.moot.draft && !g.result && !g.town && g.h.hp > 0);
  const knows = (g, id) => g.moot.learned.includes(id);
  const bond = (g, i) => g.moot.field.links.includes(i);
  function start(g) {
    g.moot.field = {
      links: M.resonance(g.moot),
      age: 0,
      lock: 0,
      flag: null,
      first: true,
      lift: null,
      last: g.moot.score[g.wave - 1],
      dash: null,
      grace: 0,
      bolt: 0,
      pending: [],
      flare: null,
      next: g.moot.hard ? 2.57 : Infinity,
      shell: 0,
    };
  }
  // The timer for a second throw runs from release. Waiting longer to
  // recall gives more pulses but risks losing the strongest manual strike.
  function target(g, point) {
    const h = g.h;
    const enemy = g.opponent;
    const p = point ?? Gale.intercept(g) ?? (enemy?.hp > 0 ? enemy : g.nearest(h)) ?? h;
    if (!Number.isFinite(p.x) || !Number.isFinite(p.z)) return null;
    const t = min(1, range / (gap(h, p) || 1));
    const x = h.x + (p.x - h.x) * t,
      z = h.z + (p.z - h.z) * t;
    const bound = min(1, 10.46 / (hypot(x, z) || 1));
    return { x: x * bound, z: z * bound };
  }
  /** @param {{x:number,z:number}|null} end */
  function sign(g, name, p, school, r = 0, end = null) {
    g.emit("flagArt", { name, ...at(p), school, r, end: end && at(end) });
  }
  function shelter(g, ratio) {
    const m = g.moot,
      f = m.field;
    f.shell = max(f.shell, ceil(g.attributes.hp * ratio));
    sign(g, "guard", g.h, 1, 1.27);
  }
  function absorb(g, amount) {
    if (!ready(g)) return 0;
    const f = g.moot.field;
    const n = min(f.shell, max(0, amount));
    f.shell -= n;
    g.moot.shielded += n;
    return n;
  }
  function heal(g, n) {
    const amount = g.heal(ceil(g.attributes.hp * n));
    g.moot.heals += amount;
    if (amount > 0) sign(g, "heal", g.h, 1, 1);
  }
  function strike(g, e, origin, school, strength, ice = 0) {
    if (!ready(g) || e.hp <= 0 || e.shield) return;
    if (ice > 0 && e.kind !== 2) C.freeze(e, ice);
    g.hit(e, g.attributes.attack * strength, source[school], origin, 0);
  }
  function circle(g, name, p, school, r, strength, ice = 0) {
    sign(g, name, p, school, r);
    for (const e of g.enemies) {
      if (gap(e, p) <= r + (e.kind === 2 ? 0.56 : 0)) strike(g, e, p, school, strength, ice);
    }
  }
  function line(g, name, a, b, school, r, strength) {
    sign(g, name, a, school, r, b);
    for (const e of g.enemies) {
      if (segment(a, b, e) <= r + (e.kind === 2 ? 0.55 : 0)) strike(g, e, a, school, strength);
    }
  }
  function arc(g, p, n, power) {
    const foes = g.enemies
      .filter((e) => e.hp > 0 && !e.shield && gap(e, p) < 10.5)
      .sort((a, b) => gap(a, p) - gap(b, p))
      .slice(0, n);
    let start = p;
    for (const e of foes) {
      sign(g, "jump", start, 2, 0, e);
      strike(g, e, start, 2, power);
      start = e;
    }
  }
  function queue(g, kind, p, wait, e = null, to = null) {
    g.moot.field.pending.push({ kind, p: at(p), time: wait, wait, e, to: to && at(to) });
    if (kind >= 0) g.moot.effects[kind]++;
    const tell =
      kind === -1
        ? "rain"
        : kind === 0
          ? "meteorFall"
          : kind === 6
            ? "ghost"
            : kind === 7
              ? "wing"
              : kind === 10
                ? "strike"
                : "";
    if (tell) sign(g, tell, p, kind < 0 ? 0 : Math.floor(kind / 4), wait);
  }
  function land(g, b) {
    const { moot: m } = g;
    const f = m.field;
    b.flying = false;
    b.age = 0;
    b.pulse = 0.54;
    b.spring = 1;
    circle(
      g,
      "land",
      b,
      m.standard,
      m.standard === 2 ? 2.5 : radius[m.standard],
      [1.3, 1, 1.42][m.standard],
      m.standard === 1 ? 1.46 : 0
    );
    if (f.first && m.order >= 0) {
      m.aid++;
      if (m.order === 0) queue(g, -1, b, 0.42);
      if (m.order === 1) shelter(g, 0.14);
      if (m.order === 2) circle(g, "net", b, 1, 4.61, 0.35, 1.93);
    }
    f.first = false;
    if (knows(g, 0)) queue(g, 0, b, 0.74);
    if (knows(g, 4)) {
      g.h.mp = min(100, g.h.mp + 18);
      m.effects[4]++;
      sign(g, "spring", b, 1, 3.9);
    }
    if (knows(g, 8)) {
      m.effects[8]++;
      arc(g, b, 3, 1.35);
    }
    if (bond(g, 0)) queue(g, -2, g.h, 0.56);
    if (bond(g, 1)) shelter(g, 0.1);
    if (bond(g, 2)) arc(g, b, 1, 1.44);
  }
  function remove(g, manual) {
    const m = g.moot,
      f = m.field,
      b = f.flag;
    f.flag = null;
    const h = g.h;
    sign(g, "return", b, m.standard, 1.28, h);
    if (!manual) return;
    m.recalls++;
    if (g.gale) Gale.recall(g, b);
    if (m.standard === 0) {
      circle(g, "blast", b, 0, m.lace ? 2.94 : 4.16, 2.42);
      if (m.lace) queue(g, -3, b, 0.04, null, h);
    } else if (m.standard === 1) {
      if (m.lace || gap(h, b) <= radius[1]) {
        heal(g, m.lace ? 0.07 : 0.12);
        h.mp = min(100, h.mp + 20);
        sign(g, "spring", b, 1, radius[1]);
      } else g.say("霜潮 · 站在冰圈里收旗才会治疗");
    } else {
      line(g, "arc", b, h, 2, 1.87, (1.74 + min(2.8, gap(h, b) * 0.36)) * (m.lace ? 0.6 : 1));
      if (m.lace) arc(g, b, 3, 1.27);
    }
    if (knows(g, 3)) {
      m.effects[3]++;
      circle(g, "volcano", b, 0, 4.58, 1.5 + min(2.8, b.age * 0.77));
    }
    if (knows(g, 9)) {
      m.effects[9]++;
      line(g, "sickle", b, h, 2, 2.3, 3.17);
    }
    if (bond(g, 1)) circle(g, "crystal", h, 1, 3.29, 1.22, 1.1);
    if (bond(g, 2)) arc(g, h, 1, 1.46);
    if (bond(g, 3)) {
      circle(g, "crown", b, 0, 4.63, 1.55);
      circle(g, "crystal", h, 1, 4, 1.39, 1.1);
      arc(g, b, 3, 1.28);
    }
  }
  // The falcon moves an existing standard. Its field, next pulse,
  // cooldown and expiry stay attached to the original throw.
  const trained = (s) => s.flagstaff?.level > 0 && s.roost?.wins[0] > 0;
  const liftRange = 7.7;
  const liftOpen = (g, b = g.moot?.field?.flag) =>
    !!(
      b &&
      ready(g) &&
      trained(g.s) &&
      g.moot.field.flag === b &&
      !b.flying &&
      !b.wing &&
      b.age >= 0.185 &&
      b.age < duration - 0.42
    );
  function course(g, b, point) {
    const p = point ?? g.h;
    if (!Number.isFinite(p.x) || !Number.isFinite(p.z)) return null;
    const d = gap(b, p);
    if (!Number.isFinite(d)) return null;
    const k = min(1, liftRange / (d || 1));
    const x = b.x + (p.x - b.x) * k,
      z = b.z + (p.z - b.z) * k;
    const t = min(1, 10.46 / (hypot(x, z) || 1));
    const to = { x: x * t, z: z * t },
      dist = gap(b, to),
      time = 0.32 + 0.036 * dist;
    return { to, time, far: dist >= 0.46, late: b.age + time > duration - 0.072 };
  }
  function summon(g, code, stamp) {
    if (!liftOpen(g)) return null;
    const field = g.moot.field;
    return { field, code, stamp, wing: field.flag, show: false, point: null, valid: false };
  }
  function lift(g, point = null, b = g.moot?.field?.flag) {
    if (!liftOpen(g, b) || !g.enemies.some((e) => e.hp > 0)) return false;
    const path = course(g, b, point);
    if (!path || !path.far || path.late) return false;
    const f = g.moot.field;
    // Preserve the old location until the move starts. During the move
    // neither end is a usable lightning line, shelter or counter.
    b.wing = { from: at(b), to: path.to, start: b.age, t: 0, duration: path.time };
    f.lift = { ...b.wing };
    b.flying = true;
    g.moot.relays++;
    sign(g, "lift", b, g.moot.standard, path.time, path.to);
    return true;
  }
  function carry(g, b) {
    const w = b.wing,
      t = b.age - w.start;
    w.t = t + 1e-8 >= w.duration ? w.duration : t;
    const u = w.t / w.duration;
    b.x = w.from.x + (w.to.x - w.from.x) * u;
    b.z = w.from.z + (w.to.z - w.from.z) * u;
    if (w.t < w.duration) return;
    Object.assign(b, w.to);
    b.flying = false;
    sign(g, "stake", b, g.moot.standard, 1);
  }
  // A tap uses targeting preferences. Holding reveals a live landing
  // preview. The token is specifically tied to one instance of a wave.
  const holdTime = 154;
  function press(g, code, stamp) {
    if (!ready(g)) return null;
    const field = g.moot.field;
    if (field.flag) {
      cast(g);
      return null;
    }
    if (field.lock > 0 || !g.enemies.some((e) => e.hp > 0)) return null;
    return { field, code, stamp, show: false, point: null };
  }
  function aim(g, intent, now, point) {
    if (!ready(g) || intent?.field !== g.moot.field) return false;
    intent.show = now - intent.stamp >= holdTime;
    if (intent.wing) {
      if (!liftOpen(g, intent.wing)) return false;
      const arc = course(g, intent.wing, point);
      if (!arc) return false;
      intent.point = arc.to;
      intent.valid = arc.far && !arc.late;
      return true;
    }
    if (intent.field.flag) return false;
    intent.point = target(g, point);
    return !!intent.point;
  }
  function cast(g, point = null) {
    if (!ready(g) || !g.enemies.some((e) => e.hp > 0)) return false;
    const m = g.moot,
      f = m.field,
      b = f.flag;
    if (b) {
      if (b.flying || b.age < 0.185) return false;
      remove(g, true);
      return true;
    }
    const p = target(g, point);
    if (f.lock > 0 || !p) return false;
    const a = at(g.h);
    f.flag = { ...p, a, age: 0, flight: 0.207 + gap(a, p) * 0.022, flying: true };
    m.casts++;
    f.lock = cooldown;
    sign(g, "throw", a, m.standard, 0.1, p);
    return true;
  }
  // A spell can splash through a whole formation. Give its first hit
  // one companion attack. Never feed a banner effect into its own chain.
  function hit(g, e, n, type, combo) {
    if (!ready(g) || n <= 0) return;
    const m = g.moot,
      f = m.field;
    if (source.includes(type)) {
      m.damage += n;
      return;
    }
    if (combo && f.grace <= 0) {
      if (knows(g, 1)) queue(g, 1, e, 0.09);
      if (knows(g, 10)) {
        let focus = e;
        for (const other of g.enemies) if (other.hp > focus.hp) focus = other;
        queue(g, 10, focus, 0.268, focus);
      }
      f.grace = 0.21;
    }
    if ((type === "frost" || type === "chain" || type === "meteor") && f.bolt <= 0) {
      if (knows(g, 7)) queue(g, 7, e, 0.49, e);
      if (knows(g, 11)) queue(g, 11, e, 0.69);
      f.bolt = 0.16;
    }
  }
  function dodge(g) {
    if (!ready(g)) return;
    if (knows(g, 6)) queue(g, 6, g.h, 0.84);
    if (knows(g, 2)) g.moot.field.dash = at(g.h);
  }
  function counter(g) {
    if (ready(g) && knows(g, 5)) queue(g, 5, g.h, 0.13);
  }
  // Timed damage always rechecks living units at the actual point of
  // contact. A fallen target may leave a marked spot, never a live handle.
  function resolve(g, a) {
    const p = a.e?.hp > 0 ? a.e : a.p;
    switch (a.kind) {
      case -1:
        circle(g, "arrows", p, 0, 4.13, 1.3);
        break;
      case -2:
        circle(g, "flame", p, 0, 3.24, 0.85);
        break;
      case 0:
        circle(g, "meteor", p, 0, 3.63, 3.22);
        break;
      case 1:
        circle(g, "blade", p, 0, 2.96, 1.62);
        break;
      case -3:
      case 2:
        line(g, "firepath", a.p, a.to, 0, 1.39, 0.77);
        break;
      case 5:
        circle(g, "glass", p, 1, 4.34, 2.31, 0.94);
        break;
      case 6:
        circle(g, "floe", p, 1, 3.31, 2.47, 1.17);
        break;
      case 7:
        circle(g, "falcon", p, 1, 2.3, 1.57, 0.64);
        break;
      case 10:
        circle(g, "hammer", p, 2, 1.8, 2.2);
        break;
      case 11:
        circle(g, "echo", p, 2, 3.3, 1.66);
        break;
    }
    if (a.kind === -2 || a.kind === 2 || a.kind === -3) {
      a.repeats = (a.repeats || 0) + 1;
      if (a.repeats < (a.kind === -2 ? 3 : 5)) {
        a.time += 0.51;
        return true;
      }
    }
    return false;
  }
  function updateFlag(g, b, dt) {
    const m = g.moot;
    b.age += dt;
    if (b.flying && b.wing) carry(g, b);
    else if (b.flying) {
      if (b.age + 1e-8 < b.flight) return;
      const extra = b.age - b.flight;
      land(g, b);
      b.age = max(0, extra);
    }
    while (b.pulse <= min(b.age, duration) + 1e-8) {
      if (b.flying) {
        b.pulse += 0.54;
        continue;
      }
      m.pulses++;
      if (m.standard === 2) line(g, "wire", b, g.h, 2, radius[2], 0.66);
      else circle(g, "beat", b, m.standard, radius[m.standard], m.standard === 0 ? 0.61 : 0.42);
      b.pulse += 0.54;
    }
    if (knows(g, 4))
      while (b.spring <= min(b.age, duration) + 1e-8) {
        if (!b.flying && gap(g.h, b) <= radius[1]) heal(g, 0.03);
        b.spring++;
      }
    if (b.age + 1e-8 >= duration) remove(g, false);
  }
  // Two effects can mature inside the same render frame. Split on
  // contact so the earlier one gets its damage roll first and a new
  // meteor or chain doesn't borrow time from the flag's flight.
  function tick(g, dt) {
    if (!ready(g) || !Number.isFinite(dt) || dt <= 0) return;
    const f = g.moot.field;
    while (dt > 1e-9 && ready(g)) {
      let next = dt;
      const b = f.flag;
      if (b) {
        if (b.flying && !b.wing) next = min(next, b.flight - b.age);
        else {
          next = min(next, min(duration, b.pulse, knows(g, 4) ? b.spring : Infinity) - b.age);
          if (b.flying) next = min(next, b.wing.duration - b.wing.t);
        }
      }
      for (const a of f.pending) next = min(next, a.time);
      if (f.flare) next = min(next, f.flare.t);
      else if (g.moot.hard && g.enemies.some((e) => e.hp > 0)) next = min(next, f.next - f.age);
      const span = min(dt, max(1e-8, next));
      advance(g, span);
      dt -= span;
    }
  }
  function advance(g, dt) {
    const m = g.moot,
      f = m.field;
    f.age += dt;
    if (f.lift && (f.lift.t += dt) > f.lift.duration + 0.64) f.lift = null;
    f.lock = max(0, f.lock - dt);
    f.grace = max(0, f.grace - dt);
    f.bolt = max(0, f.bolt - dt);
    if (f.dash && g.h.dash <= 0) {
      queue(g, 2, f.dash, 0.07, null, g.h);
      f.dash = null;
    }
    if (f.pending.length) {
      f.pending = f.pending.filter((a) => {
        a.time -= dt;
        return a.time > 1e-8 || resolve(g, a);
      });
    }
    if (f.flag) updateFlag(g, f.flag, dt);
    // In a trial the hunter can bait a vent under a pursuer. Its last
    // position is locked before the warning begins. Both sides can move.
    if (m.hard && g.enemies.some((e) => e.hp > 0)) {
      if (f.flare) {
        f.flare.t -= dt;
        if (f.flare.t <= 1e-8) {
          const p = f.flare;
          f.flare = null;
          const escaped = gap(g.h, p) > p.r;
          if (!escaped) g.hurt(24, p, "spell");
          if (g.result) return;
          circle(g, "vent", p, 0, p.r, escaped ? 3.83 : 1.22);
        }
      } else if (f.age + 1e-8 >= f.next) {
        f.flare = { ...at(g.h), r: 2.28, t: 1.36 };
        f.next += 4.62;
        sign(g, "warning", f.flare, 0, f.flare.r);
      }
    }
    if (!g.gale && m.score[g.wave - 1] && !f.last) {
      f.last = true;
      f.lock = 0;
      m.flags++;
      g.h.mp = min(100, g.h.mp + 12);
    }
  }
  return {
    radius,
    range,
    duration,
    cooldown,
    trained,
    liftRange,
    liftOpen,
    course,
    summon,
    lift,
    start,
    ready,
    press,
    aim,
    cast,
    hit,
    dodge,
    counter,
    absorb,
    tick,
    target,
    segment,
  };
})();
if (typeof module !== "undefined") module.exports = FrostBattleflag;
