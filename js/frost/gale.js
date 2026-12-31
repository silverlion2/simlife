"use strict";
// At the headland the flags are used against one diving animal. The
// swept volumes below and the floor cues share one locked, clocked path.
const FrostGale = (() => {
  const Tide = typeof module !== "undefined" ? require("./tidewall") : FrostTidewall;
  const M = typeof module !== "undefined" ? require("./moot") : FrostMoot;
  const Clock = typeof module !== "undefined" ? require("./pacesetter") : FrostPacesetter;
  const Ray = typeof module !== "undefined" ? require("./trajectory") : FrostTrajectory;
  const { cos, sin, hypot, atan2, PI, min, max, round, abs } = Math;
  const title = "沉帆海岬",
    boss = "吞帆鳐";
  const tiers = [
    { name: "雾线", hp: 17760, harm: 43, wind: 1.05, pace: 2.84, poise: 424 },
    { name: "浪墙", hp: 30540, harm: 53, wind: 0.945, pace: 3.36, poise: 604 },
    { name: "天裂", hp: 47840, harm: 62, wind: 0.847, pace: 3.77, poise: 871 },
  ];
  const laces = [
    { name: "流焰", info: "收旗时爆炸缩小，沿回程点燃一条持续两秒的火路。", act: "焰路" },
    { name: "归潮", info: "收旗时在任何地方回复 7% 生命和 20 魔力，替代圈内 12% 治疗。", act: "回潮" },
    { name: "奔霆", info: "收旗时雷线威力降低，闪电从旗上再跳向三名敌人。", act: "连闪" },
  ];
  const moves = {
    ram: {
      name: "裂帆冲",
      wind: 1.37,
      strike: 0.78,
      recover: 1.08,
      harm: 1.14,
      tip: "插旗截住冲锋，或迎头架反",
      clasp: 0,
    },
    vortex: {
      name: "倒卷潮",
      wind: 1.218,
      strike: 1.44,
      recover: 0.97,
      harm: 1.17,
      tip: "在蓝圈里落旗，主动收旗",
      clasp: 1,
    },
    bolt: {
      name: "雷矛",
      wind: 1.265,
      strike: 0.59,
      recover: 0.93,
      harm: 1.12,
      tip: "雷线亮起时疾步穿过或架反",
      clasp: 2,
    },
    tail: {
      name: "断索尾",
      wind: 0.91,
      strike: 0.88,
      recover: 1.076,
      harm: 0.89,
      tip: "退出金圈，或迎尾架挡",
      clasp: -1,
    },
    breach: {
      name: "落渊",
      wind: 1.037,
      strike: 0.759,
      recover: 1.252,
      harm: 1.29,
      tip: "巨翼抬起后离开落点",
      clasp: -1,
    },
  };
  const clasps = ["截冲", "破涡", "避雷"];
  const routes = [
    ["ram", "tail", "vortex", "breach", "bolt", "ram", "tail"],
    ["vortex", "breach", "bolt", "tail", "ram", "vortex", "bolt"],
    ["bolt", "ram", "vortex", "tail", "bolt", "breach", "ram"],
  ];
  const beats = ["wind", "strike", "recover"];
  const contact = { bolt: 0.26, breach: 0.52, vortex: 0.89 };
  const range = { ram: 1.22, tail: 3.47, vortex: 3.78, bolt: 0.88, breach: 3.8 };
  const triplet = () => [0, 0, 0];
  const initial = () => ({ wins: triplet(), fast: triplet(), best: triplet(), colors: 0, active: 0 });
  const nat = (v, limit = 1e9) => Number.isInteger(v) && v >= 0 && v <= limit;
  const unlocked = (s) => s.moot.wins.every((n) => n > 0);
  const available = (s, rank) =>
    nat(rank, 3) && rank > 0 && unlocked(s) && (rank === 1 || s.gale.wins[rank - 2] > 0);
  function valid(s) {
    const r = s.gale;
    if (
      !r ||
      Object.keys(r).length !== 5 ||
      !nat(r.colors, 7) ||
      !nat(r.active, 7) ||
      r.active & ~r.colors ||
      ![r.wins, r.fast, r.best].every((a) => Array.isArray(a) && a.length === 3)
    )
      return false;
    let total = 0;
    for (let i = 0; i < 3; i++) {
      const n = r.wins[i];
      if (
        !nat(n) ||
        !nat(r.fast[i]) ||
        !nat(r.best[i], n ? 3 : 0) ||
        !!n !== !!r.fast[i] ||
        (n && !available(s, i + 1))
      )
        return false;
      total += n;
    }
    return !!total === !!r.colors && [1, 2, 4].filter((bit) => r.colors & bit).length <= total;
  }
  const knitted = (s, i) => nat(i, 2) && !!(s.gale.active & (1 << i));
  function toggle(g, i) {
    if (!g.town || g.result || !nat(i, 2) || !(g.s.gale.colors & (1 << i))) return false;
    g.s.gale.active ^= 1 << i;
    return true;
  }
  const slots = (s) => (s.flagstaff.level === 3 ? 3 : 2);
  function can(g, rank, q, picks) {
    return !!(
      g.town &&
      !g.result &&
      available(g.s, rank) &&
      nat(q, 2) &&
      Array.isArray(picks) &&
      picks.length >= 2 &&
      picks.length <= slots(g.s) &&
      new Set(picks).size === picks.length &&
      Array.from(picks).every((id) => M.has(g.s, id))
    );
  }
  function begin(g, q, picks) {
    const level = g.rank - 1,
      t = tiers[level];
    g.moot = M.create(g, 2, g.rank, { standard: q, hard: false, keep: -1 });
    g.moot.learned = picks.slice();
    const owner = {
      x: 0,
      z: -4.092,
      angle: 0,
      kind: 2,
      gale: true,
      name: boss,
      hp: t.hp,
      max: t.hp,
      toughness: t.poise,
      turn: 0,
      stun: 0,
      swing: 0,
      walk: 0,
      opening: 0,
      flash: 0,
      cool: 0.63,
      phase: 0,
      motion: "idle",
      beat: "wind",
      u: 0,
      side: 1,
    };
    g.enemies.push(owner);
    return {
      owner,
      level,
      t,
      age: 0,
      phase: 0,
      pause: 0,
      turn: 0,
      serial: 0,
      clipped: 0,
      hits: 0,
      parries: 0,
      dives: 0,
      started: false,
      finished: false,
      failed: false,
      granted: false,
      first: false,
      fresh: false,
      seconds: 0,
      record: false,
      breaks: 0,
      tide: /** @type {any} */ (null),
      waves: 0,
      splits: 0,
      sheltered: 0,
      washed: 0,
      action: /** @type {any} */ (null),
    };
  }
  const place = (p) => ({ x: p.x, z: p.z });
  const gap = (a, b) => hypot(b.x - a.x, b.z - a.z);
  const angle = (a, b) => atan2(b.x - a.x, b.z - a.z);
  const offset = (a, t, d, w = 0) => ({
    x: a.x + sin(t) * d + cos(t) * w,
    z: a.z + cos(t) * d - sin(t) * w,
  });
  const limit = (p, r) => {
    const k = min(1, r / (hypot(p.x, p.z) || 1));
    return { x: p.x * k, z: p.z * k };
  };
  const mix = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u });
  const smooth = (u) => u * u * (3 - 2 * u);
  function distance(p, a, b) {
    const x = b.x - a.x,
      z = b.z - a.z;
    const u = min(1, max(0, ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1)));
    return gap(p, mix(a, b, u));
  }
  function signal(g, name, where = g.gale.owner, elapsed = 0) {
    const r = g.gale,
      e = r.owner,
      a = r.action;
    g.emit("gale", {
      name,
      ...place(where),
      motion: a?.motion || e.motion,
      phase: r.phase,
      side: e.side,
      end: place(a?.end || e),
      origin: place(a?.origin || e),
      r: name === "wind" || name === "strike" ? a.span : 0,
      delay: name === "strike" ? max(0, (contact[e.motion] || 0) * a.span - elapsed) : 0,
    });
  }
  const dead = (g) =>
    !!(g.result || g.h.hp <= 0 || g.gale.finished || g.gale.failed || g.gale.owner.hp <= 0);
  function rest(e, delay) {
    e.motion = "idle";
    e.beat = "wind";
    e.u = e.walk = e.swing = 0;
    e.cool = delay;
  }
  // Set a single landing point before the warning. On later difficulties
  // remove a little preparation time, never shorten a locked impact.
  function wind(g, motion) {
    const r = g.gale,
      e = r.owner,
      h = g.h,
      meta = moves[motion];
    r.turn++;
    e.side = (++r.serial + r.phase) % 2 ? -1 : 1;
    const start = limit(e, 8.84),
      bear = gap(e, h) > 0.04 ? angle(e, h) : e.angle;
    const origin = motion === "bolt" ? offset(start, bear, 0.52, e.side * 1.46) : place(start);
    const toward = motion === "bolt" ? angle(origin, h) : bear;
    let end = place(start);
    if (motion === "ram") end = limit(offset(start, bear, min(15.9, max(5.4, gap(e, h) + 2.98))), 8.96);
    if (motion === "breach") end = limit(h, 8.7);
    if (motion === "bolt") end = offset(origin, toward, Ray.ray(g, origin, toward, 25));
    const span = meta.wind * r.t.wind * (1 - r.phase * 0.047);
    const target = motion === "ram" ? angle(start, end) : bear;
    r.action = {
      motion,
      meta,
      start,
      origin,
      end,
      bearing: target,
      from: e.angle,
      side: e.side,
      beat: 0,
      t: 0,
      span,
      hit: false,
      fired: false,
      crest: false,
      serial: r.serial,
    };
    e.motion = motion;
    e.beat = "wind";
    e.u = e.walk = e.swing = 0;
    signal(g, "wind");
  }
  function change(g) {
    const r = g.gale,
      e = r.owner;
    r.phase++;
    e.phase = r.phase;
    r.turn = 0;
    Clock.split(g, r.phase);
    r.action = null;
    rest(e, 0.85);
    // Crossing a threshold never steals the remainder of an opening.
    const f = g.moot.field;
    f.lock = 0;
    g.h.mp = min(100, g.h.mp + 18);
    signal(g, "change");
    Tide.begin(g);
  }
  function fracture(g, a) {
    const r = g.gale,
      e = r.owner,
      m = g.moot;
    if (dead(g) || a !== r.action || a.crest || a.meta.clasp < 0) return;
    a.crest = true;
    const i = a.meta.clasp,
      first = !m.score[i];
    m.score[i] = true;
    if (first) {
      m.flags++;
      m.field.lock = 0;
      g.h.mp = min(100, g.h.mp + 12);
    }
    r.breaks++;
    e.opening = first ? 2.14 : 1.21;
    e.turned = true;
    r.clipped = i;
    signal(g, "break");
    r.action = null;
    e.motion = "break";
    e.beat = "recover";
    e.u = e.swing = e.walk = 0;
    r.pause = e.cool = e.opening;
  }
  // A quick tap aims for the nose's future path, not the space already
  // behind it. Holding to aim always gives the player the final word.
  function intercept(g) {
    if (g.gale?.tide) return Tide.aim(g);
    const a = g.gale?.action;
    if (!a || a.motion !== "ram" || a.beat > 1) return null;
    const reach = gap(a.start, a.end);
    const forward = (g.h.x - a.start.x) * sin(a.bearing) + (g.h.z - a.start.z) * cos(a.bearing);
    const nose = gap(a.start, g.gale.owner) + 1.48;
    return offset(a.start, a.bearing, min(reach + 1.48, max(nose + 0.19, forward - 2.08)));
  }
  function recall(g, b) {
    const a = g.gale?.action;
    if (
      a?.motion === "vortex" &&
      (a.beat === 0 || (a.beat === 1 && !a.fired)) &&
      gap(b, a.start) <= range.vortex
    )
      fracture(g, a);
  }
  function strike(g, a, where, kind, at) {
    if (a.hit || dead(g)) return;
    a.hit = true;
    const r = g.gale,
      life = g.h.hp,
      guard = g.art.parried,
      dive = g.parries;
    g.hurt(round(r.t.harm * a.meta.harm * (1 + r.phase * 0.089)), where, kind, r.owner, at);
    if (g.h.hp < life) r.hits++;
    if (g.art.parried > guard) r.parries++;
    if (g.parries > dive) r.dives++;
    if (dead(g) || r.action !== a) return;
    if (
      (g.art.parried > guard && (a.motion === "ram" || a.motion === "bolt")) ||
      (a.motion === "bolt" && g.parries > dive)
    )
      fracture(g, a);
  }
  function sweep(g, a, before, h, lo, hi, clock) {
    // Sweep from tail root to tip along a moving ray. ≤ 6° between
    // neighbouring samples; substep time is shared with player movement.
    const n = max(1, Math.ceil((hi - lo) * 60));
    const tip = (t) => offset(a.start, a.bearing + 2 * PI * (lo + (hi - lo) * t) * a.side, -2.82);
    const touches = (t) => distance(mix(before, h, t), a.start, tip(t)) <= 0.65;
    for (let i = 0; i <= n; i++) {
      let end = i / n;
      if (!touches(end)) continue;
      // Refine only a confirmed crossing. A single six-degree interval
      // can otherwise cost the last 14 ms of a roll or counter.
      let start = (i - 1) / n;
      for (let j = 0; i && j < 25; j++) {
        const mid = (start + end) / 2;
        if (touches(mid)) end = mid;
        else start = mid;
      }
      strike(g, a, tip(end), "claw", clock + end * (hi - lo) * a.span);
      return;
    }
  }
  function perform(g, a, dt, before, lo, u) {
    const r = g.gale,
      e = r.owner,
      h = g.h,
      n = a.motion,
      base = a.start;
    const clock = g.time - dt;
    const span = (u - lo) * a.span;
    const last = dt > span + 1e-9 ? mix(before, h, span / dt) : h;
    e.swing = 0.31;
    if (n === "ram") {
      const prev = offset(mix(base, a.end, smooth(lo)), a.bearing, 1.48);
      const next = mix(base, a.end, smooth(u));
      const nose = offset(next, a.bearing, 1.48);
      e.x = next.x;
      e.z = next.z;
      const flag = g.moot.field.flag;
      let pole = Infinity;
      if (flag && !flag.flying) {
        const since = Tide.grounded(flag);
        const born = dt > 0 && since < dt ? max(0, 1 - since / dt) : 0;
        const t = Ray.capsule(born ? mix(prev, nose, born) : prev, nose, flag, flag, range.ram);
        if (t <= 1) pole = born + (1 - born) * t;
      }
      const body = Ray.capsule(prev, nose, before, last, range.ram);
      if (!a.hit && pole < Infinity && pole <= body) {
        const stop = mix(base, a.end, smooth(lo) + (smooth(u) - smooth(lo)) * pole);
        e.x = stop.x;
        e.z = stop.z;
        fracture(g, a);
      } else if (body < Infinity && !a.hit) {
        // For a stationary target the contact is an exact distance along
        // the dive. Invert smoothstep to read its time through acceleration.
        let lag = body * span;
        if (body > 0 && last.x === before.x && last.z === before.z) {
          const d = smooth(lo) + (smooth(u) - smooth(lo)) * body;
          const phase = 0.5 + sin(Math.asin(max(-1, min(1, 2 * d - 1))) / 3);
          lag = (phase - lo) * a.span;
        }
        strike(g, a, mix(prev, nose, body), "claw", clock + lag);
      }
      return;
    }
    if (n === "tail") {
      e.angle = a.bearing + 2 * PI * a.side * u;
      if (!a.hit) sweep(g, a, before, last, lo, u, clock);
      return;
    }
    if (n === "vortex" && !a.fired) {
      const d = gap(h, base);
      if (h.dash <= 0 && d > 1.4) {
        const pull = min(3.67 * dt * (0.42 + u), d - 1.4);
        g.moveBy(h, ((base.x - h.x) * pull) / d, ((base.z - h.z) * pull) / d);
      }
    }
    if (n === "breach") {
      const next = mix(base, a.end, smooth(min(1, u / contact.breach)));
      e.x = next.x;
      e.z = next.z;
    }
    if (a.fired || u < contact[n]) return;
    a.fired = true;
    signal(g, "hit", a.end);
    const lag = max(0, min(dt, (contact[n] - lo) * a.span));
    const at = clock + lag;
    const foot = mix(before, h, dt > 0 ? lag / dt : 0);
    if (n === "bolt") {
      if (
        (a.crossed && g.evadingAt(at) && g.protectedAt(at)) ||
        distance(foot, a.origin, a.end) <= range.bolt
      )
        strike(g, a, a.origin, "missile", at);
    } else if (gap(foot, a.end) <= range[n]) strike(g, a, a.end, n === "breach" ? "claw" : "spell", at);
  }
  function advance(g, r, a, dt, before) {
    const e = r.owner;
    const lo = a.t / a.span;
    const tail = max(0, dt - (a.span - a.t));
    a.t = min(a.span, a.t + dt);
    const u = (e.u = a.t / a.span);
    // A dash can leave the narrow lightning stroke completely between
    // two samples. Remember crossings only for that active evade. Ordinary
    // running still has to clear the beam at its exact discharge time.
    if (a.motion === "bolt" && !a.fired && before?.dash > 0 && g.evading > 0) {
      const t = a.beat === 1 ? min(1, max(0, (contact.bolt - lo) / (u - lo || 1))) : 1;
      const end = mix(before, g.h, t);
      const segments = max(1, Math.ceil(gap(before, end) / range.bolt));
      for (let i = 0; i <= segments; i++) {
        if (distance(mix(before, end, i / segments), a.origin, a.end) <= range.bolt) {
          a.crossed = true;
          break;
        }
      }
    }
    if (a.beat === 0) {
      const d = a.bearing - a.from;
      e.angle = a.from + atan2(sin(d), cos(d)) * smooth(min(1, u * 2.96));
      e.x = a.start.x;
      e.z = a.start.z;
    } else if (a.beat === 1) perform(g, a, dt, before, lo, u);
    else e.swing = 0;
    if (r.action !== a || dead(g) || a.t < a.span - 1e-8) return;
    if (a.beat === 2) {
      r.action = null;
      rest(e, (0.65 - r.phase * 0.09) * r.t.wind);
      return;
    }
    a.beat++;
    a.t = e.u = 0;
    e.beat = beats[a.beat];
    a.span = a.meta[e.beat];
    if (a.beat === 1) {
      e.angle = a.bearing;
      if (a.motion === "ram") a.span = min(1, max(0.57, gap(a.start, a.end) / 13.6));
      // The tell can end mid-frame. Start the sweep at that exact
      // point on the runner's path, keeping the warning clock honest.
      signal(g, "strike", e, tail);
      if (tail > 1e-9) advance(g, r, a, tail, mix(before, g.h, 1 - tail / dt));
    }
  }
  function ai(g, e, dt, before) {
    const r = g.gale;
    if (e !== r.owner || dead(g)) return;
    // Count the entire playable interval like F9, including attacks
    // launched while the entrance caption is visible.
    r.age = g.time;
    if (g.intro > 0) return;
    if (!r.started) {
      r.started = true;
      signal(g, "start");
    }
    if (r.tide) {
      // The ray banks into the flow while the reef changes the direction
      // of the fight. Its ordinary attacks wait for the wall to pass.
      const d = r.tide.angle + PI - e.angle;
      e.angle += atan2(sin(d), cos(d)) * (1 - Math.exp(-2.3 * dt));
      e.walk = 0.39;
      Tide.advance(g, dt, before || g.h);
      return;
    }
    const threshold = [0.7, 0.36, -1][r.phase];
    if (r.action) {
      advance(g, r, r.action, dt, before || g.h);
      return;
    }
    e.cool = max(0, e.cool - dt);
    if (e.motion === "break") {
      e.u = 1 - e.cool / r.pause;
      if (e.cool > 0) return;
      rest(e, 0.39);
    }
    if (e.hp / e.max <= threshold) {
      change(g);
      return;
    }
    if (!e.cool) {
      const route = routes[r.phase];
      wind(g, route[r.turn % route.length]);
      return;
    }
    const h = g.h,
      d = gap(e, h),
      t = angle(e, h),
      heading = e.angle;
    const delta = atan2(sin(t - heading), cos(t - heading));
    e.angle += delta * (1 - Math.exp(-5.3 * dt));
    const distance = min(dt * r.t.pace, max(0, d - 2.37));
    const p = limit(offset(e, e.angle, distance), 8.8);
    e.walk = distance > 0 ? 1 : 0.17;
    e.x = p.x;
    e.z = p.z;
  }
  // The hammered forehead turns aside a frontal attack. A back attack or
  // a pole planted behind the animal bypasses it. Broken armour stays open
  // until recovery even after a weapon has spent the one-shot riposte.
  function plated(e, origin) {
    if (!e?.gale || !origin || e.hp <= 0 || e.motion === "break" || e.breach > 0 || e.opening > 0)
      return false;
    const d = gap(e, origin);
    return d > 0.28 && (origin.x - e.x) * sin(e.angle) + (origin.z - e.z) * cos(e.angle) > 0.42 * d;
  }
  function damage(e, n, origin) {
    return max(1, round(n * (plated(e, origin) ? 0.65 : 1)));
  }
  function down(g, e) {
    const r = g.gale;
    if (e !== r.owner || r.finished || r.failed || e.hp > 0 || g.result) return;
    r.finished = true;
    r.action = r.tide = null;
    signal(g, "death");
    g.emit("death", e);
  }
  function settle(g) {
    const r = g.gale,
      m = g.moot,
      s = g.s,
      t = s.gale;
    if (
      !r ||
      !r.finished ||
      r.granted ||
      r.failed ||
      g.result ||
      g.enemies.length ||
      g.h.hp <= 0 ||
      r.owner.hp > 0 ||
      !available(s, g.rank) ||
      g.rank !== r.level + 1 ||
      g.zone !== 2 ||
      g.wave !== 3 ||
      m.settled ||
      m.draft
    )
      return false;
    const i = r.level,
      score = M.count(m);
    r.granted = m.settled = true;
    r.age = g.time;
    r.first = !t.wins[i];
    r.fresh = !(t.colors & (1 << m.standard));
    t.wins[i] = min(1e9, t.wins[i] + 1);
    r.seconds = min(1e9, max(1, round(r.age * 1000)));
    r.record = !t.fast[i] || t.fast[i] > r.seconds || t.best[i] < score;
    t.fast[i] = min(t.fast[i] || 1e9, r.seconds);
    t.best[i] = max(t.best[i], score);
    t.colors |= 1 << m.standard;
    m.marks = min(M.cap - s.moot.marks, 2 + score + i);
    s.moot.marks += m.marks;
    return true;
  }
  function cue(g) {
    const r = g.gale,
      e = r.owner,
      a = r.action;
    if (r.tide) return Tide.cue(g);
    if (!a)
      return {
        name: e.motion === "break" ? "甲裂 · 追斩" : boss,
        tip:
          e.motion === "break"
            ? "乘隙猛攻 " + e.cool.toFixed(1) + "秒"
            : plated(e, g.h)
              ? "正面铜甲 · 绕到侧后"
              : "侧后无甲 · 趁机攻击",
        done: e.motion === "break",
      };
    const ready = a.beat === 0 || (a.beat === 1 && !a.fired);
    return { name: a.meta.name, tip: ready ? a.meta.tip : "侧身追击", done: false };
  }
  return {
    title,
    boss,
    tiers,
    clasps,
    moves,
    range,
    contact,
    laces,
    valid,
    initial,
    available,
    slots,
    unlocked,
    knitted,
    toggle,
    plated,
    damage,
    can,
    begin,
    ai,
    down,
    settle,
    cue,
    intercept,
    recall,
    offset,
  };
})();
if (typeof module !== "undefined") module.exports = FrostGale;
