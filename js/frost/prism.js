"use strict";
// A side chamber of the winter court, carried on the same harbor record.
// Only completed duels, elapsed times and chosen pennants are persistent.
const FrostPrism = (() => {
  const F = typeof module !== "undefined" ? require("./facets") : FrostFacets;
  const { min, max, abs, hypot, sin, cos, PI, round } = Math;
  const { distance, bearing, clamp, polar, wrap } = F;
  const title = "逆光镜厅",
    boss = "背灯人";
  const tiers = ["镜湖", "折月", "无相"];
  const ornaments = ["素面", "鹿角坠", "赤铜轮", "霜花星", "三光冠"];
  const stories = [
    "他卸下第一块镜片，里面是扛着船灯进城的你。",
    "浪花从哪边拍来，你们都记得。只有一边的船上坐着归人。",
    "你放下兵器，镜里的手却还握着剑。你把那盏灯推到它面前。",
  ];
  const huge = 1e9;
  const initial = () => ({ wins: [0, 0, 0], best: [0, 0, 0], perfect: [false, false, false], mantle: 0 });
  const on = (s) => s.kindling.best.every((n) => n > 0);
  function can(s, rank) {
    if (!Number.isSafeInteger(rank) || rank < 1 || rank > 3 || !on(s)) return false;
    if (rank === 1) return true;
    if (!s.saga.ending || !s.prism.wins[0]) return false;
    return rank === 2 || !!(s.prism.wins[1] && s.canto.wins[0]);
  }
  const wears = (p, n) =>
    Number.isInteger(n) &&
    n >= 0 &&
    n <= 4 &&
    (n === 0 || (n === 4 ? p.perfect.every(Boolean) : p.wins[n - 1] > 0));
  function valid(s) {
    const p = s.prism;
    if (!p || ![p.wins, p.best, p.perfect].every((a) => Array.isArray(a) && a.length === 3)) return false;
    for (let j = 0; j < 3; j++) {
      const n = p.wins[j],
        ms = p.best[j];
      if (![n, ms].every((v) => Number.isInteger(v) && v >= 0 && v <= huge)) return false;
      if (typeof p.perfect[j] !== "boolean" || !!n !== !!ms) return false;
      if ((n && !can(s, j + 1)) || (!n && p.perfect[j])) return false;
    }
    return wears(p, p.mantle);
  }
  function wear(g, n) {
    if (!g.town || !wears(g.s.prism, n)) return false;
    g.s.prism.mantle = n;
    return true;
  }
  const radius = 9.88;
  const inside = (x, z) => hypot(x, z) < radius;
  function stations() {
    // Warm bronze south, windward green to the west, ice to the east.
    return [(4 * PI) / 3, 0, (2 * PI) / 3].map((angle, index) => ({
      ...polar({ x: 0, z: 0 }, angle, 4.48),
      index,
      used: false,
      time: -1,
    }));
  }
  const timing = [
    { hp: 16200, speed: 3.4, wait: 2.17, tell: 1.003, next: 3.176, r: 1.883, harm: 31, copy: 54 },
    { hp: 65800, speed: 3.74, wait: 1.986, tell: 0.939, next: 2.754, r: 1.716, harm: 53, copy: 79 },
    { hp: 89700, speed: 3.995, wait: 1.788, tell: 0.875, next: 2.477, r: 1.588, harm: 63, copy: 97 },
  ];
  function begin(g) {
    const level = g.rank - 1,
      q = timing[level];
    const owner = {
      x: 0,
      z: -3.81,
      angle: 0,
      kind: 2,
      lookingGlass: true,
      name: boss,
      stun: 0,
      swing: 0,
      flash: 0,
      hp: q.hp,
      max: q.hp,
      toughness: 473 + level * 51,
      turn: 0,
      cool: 0.341,
      walk: 0,
    };
    g.enemies.push(owner);
    return {
      q,
      owner,
      level,
      age: 0,
      phase: 0,
      stations: stations(),
      r: q.r,
      help: false,
      inside: -1,
      mask: 0,
      returned: 0,
      copies: 0,
      missed: 0,
      parries: 0,
      turnedDamage: 0,
      // Freeze all shot geometry and loadouts at the instant of recording.
      /** @type {any} */ copy: null,
      ready: 0.193,
      /** @type {any} */ host: null,
      /** @type {any} */ previous: null,
      serial: 0,
      finished: false,
      failed: false,
      granted: false,
      first: false,
      best: false,
      crown: false,
      elapsed: 0,
    };
  }
  const count = (m) => Number(!!(m & 1)) + Number(!!(m & 2)) + Number(!!(m & 4));
  const spent = (p) => p.mask === 7;
  function help(g) {
    const p = g.prism;
    if (!p || p.help || p.finished || g.result) return;
    p.help = true;
    p.r += 0.314;
    g.emit("mirror", { event: "supply" });
  }
  function nearest(p, h) {
    if (!p || spent(p)) return null;
    /** @type {ReturnType<typeof stations>[number]|null} */ let best = null;
    for (const a of p.stations) if (!a.used && (!best || distance(a, h) < distance(best, h))) best = a;
    return best;
  }
  function gate(p, h) {
    const a = nearest(p, h);
    return a && distance(a, h) <= p.r ? a.index : -1;
  }
  const signal = (g, event, a) => g.emit("mirror", { event, a });
  function capture(g, e, hit, id) {
    const p = g.prism;
    if (!p || p.copy || p.finished || p.failed || p.age < p.ready || e !== p.owner || e.hp <= 0) return false;
    const sample = F.history(hit, id);
    if (!sample) return false;
    const copy = {
      sample,
      source: hit.source,
      number: ++p.serial,
      t: 0,
      wait: p.q.wait,
      tell: p.q.tell,
      duration: sample.style === "disk" ? 0.294 : sample.style === "fan" ? 0.256 : 0.231,
      equip: g.s.equip.slice(),
      lit: -1,
      contact: false,
      mark: { x: g.h.x, z: g.h.z },
      locked: false,
    };
    p.copies++;
    p.copy = copy;
    signal(g, "capture", copy);
    return true;
  }
  function damage(g, n) {
    const p = g.prism;
    // Fractures make the real opponent vulnerable. Normal strikes can
    // always finish the duel even if every echo missed the lanterns.
    return max(1, round(n * (0.827 + count(p.mask) * 0.081)));
  }
  function down(g, e) {
    const p = g.prism;
    if (!p || e !== p.owner || e.hp > 0 || p.failed || p.finished) return;
    p.finished = true;
    p.copy = null;
    lower(p, 0.217);
    g.emit("death", e);
  }
  function settle(g) {
    const p = g.prism,
      rank = g.rank;
    if (
      !p ||
      !p.finished ||
      p.failed ||
      p.granted ||
      p.owner.hp > 0 ||
      g.h.hp <= 0 ||
      g.result ||
      !can(g.s, rank)
    )
      return false;
    const s = g.s.prism,
      k = rank - 1,
      done = wears(s, 4);
    p.elapsed = clamp(round(g.time * 1000), 1, huge);
    p.granted = true;
    p.first = !s.wins[k];
    p.best = p.first || p.elapsed < s.best[k];
    if (p.best) s.best[k] = p.elapsed;
    s.wins[k] = min(huge, 1 + s.wins[k]);
    if (spent(p)) s.perfect[k] = true;
    p.crown = !done && wears(s, 4);
    return true;
  }
  function lock(g, a, mark) {
    const p = g.prism;
    a.locked = true;
    a.lit = gate(p, mark);
    const pin = a.lit < 0 ? mark : p.stations[a.lit];
    a.mark = { x: pin.x, z: pin.z };
    Object.assign(a, F.image(a.sample, a.mark, inside));
    a.retrace = a.lit < 0 && (p.level === 2 || (p.level === 1 && p.copies % 2 === 0));
    signal(g, "lock", a);
  }
  // Kinematic interpolation is shared by two different contacts: where
  // the mark locks and where a moving player crosses the arriving edge.
  const mix = (h0, h1, t) => ({ x: h0.x + (h1.x - h0.x) * t, z: h0.z + (h1.z - h0.z) * t });
  function period(a, b, dt, span, h0, h1) {
    if (b < 0 || a > span) return null;
    return {
      u0: clamp(a / span),
      u1: clamp(b / span),
      h0: a < 0 ? mix(h0, h1, -a / dt) : h0,
      h1: b > span ? mix(h0, h1, 1 - (b - span) / dt) : h1,
    };
  }
  // The exact last position of the keeper's edge is available during
  // withdrawal. Never use the recovery pose to test a second hit.
  function lower(p, span = 0.376) {
    if (!p.host) return;
    p.previous = { a: p.host, finished: p.age, span };
    p.host = null;
  }
  function fold(g, a) {
    const p = g.prism,
      spot = p.stations[a.lit];
    if (spot.used || p.finished || p.failed || g.result) return;
    spot.time = p.age;
    spot.used = true;
    p.returned++;
    p.mask |= 1 << a.lit;
    const e = p.owner;
    lower(p, 0.28);
    e.opening = 1.48;
    e.cool = 1.48;
    e.swing = 0;
    e.turned = true;
    const before = e.hp;
    const strength = 0.036 + 0.009 * a.sample.weight;
    g.hit(e, Math.ceil(e.max * strength), "sigil", spot, 1.16);
    a.damage = max(0, before - max(0, e.hp));
    p.turnedDamage += a.damage;
    signal(g, "return", a);
  }
  function source(a) {
    if (a.returning && a.shape.form === "line") return a.shape;
    return a.stand || a.start;
  }
  // Measure the remaining part of both sweeps, not the entire warning
  // area. A late shield should never point back at an edge that has passed.
  function cue(g) {
    const p = g.prism,
      h = g.h;
    if (!p || p.finished || p.failed || g.result) return null;
    /** @type {any} */ let best = null;
    for (const a of [p.host, p.copy]) {
      if (!a || a.contact || (a === p.copy && (!a.locked || a.lit >= 0))) continue;
      const u = progress(a);
      if (u >= 1) continue;
      if (!best) best = { clear: true, eta: Infinity, a, span: a.tell || a.wind };
      if (F.gap(a.shape, h) > F.foot) continue;
      const q = F.touch(a.shape, u, 1, h, h);
      if (q < 0) continue;
      const eta = remaining(a) + q * (1 - u) * a.duration;
      if (eta < best.eta)
        best = { a, eta, span: (a.tell || a.wind) + a.duration, clear: false, source: source(a) };
    }
    return best;
  }
  function strike(g, a, shadow, q, age) {
    const hit = F.touch(a.shape, q.u0, q.u1, q.h0, q.h1);
    if (hit < 0) return;
    // Convert the clipped period back to the actual clock. The copy and
    // keeper can start and end on different fractions of the same tick.
    const phase = q.u0 + (q.u1 - q.u0) * hit;
    const at = g.time - (age - phase * a.duration);
    a.contact = true;
    const p = g.prism,
      e = p.owner;
    const o = source(a);
    const before = g.art.parried;
    const force = shadow ? a.sample.weight : a.load;
    const initial = g.h.hp;
    g.hurt(
      shadow
        ? round(p.q.copy * (0.857 + 0.246 * force) * (a.returning ? 0.734 : 1))
        : round(p.q.harm * force),
      {
        x: o.x,
        z: o.z,
        striking: {
          id: a.shape.form === "fan" ? 2 : 0,
          angle: a.angle,
          normal: a.angle,
          y: a.shape.form === "line" ? 1.013 : 1.27,
          load: force,
        },
      },
      "claw",
      e,
      at,
    );
    if (g.art.parried > before) {
      p.parries++;
      // A perfect parry cancels the return sweep at the mirror itself.
      a.retrace = false;
      if (e.hp > 0) {
        lower(p, 0.231);
        e.opening = 1.152;
        e.cool = 1.152;
        e.swing = 0;
        e.turned = true;
      }
    }
    a.damage = max(0, initial - g.h.hp);
    signal(g, "strike", a);
  }
  function tick(g, dt, start) {
    const p = g.prism,
      h = g.h;
    if (!p || g.result || p.finished || p.failed || dt <= 0) return;
    p.age += dt;
    if (p.previous && p.age > p.previous.finished + p.previous.span) p.previous = null;
    p.inside = gate(p, h);
    const a = p.copy;
    if (!a) return;
    const before = a.t;
    a.t += dt;
    if (!a.locked) {
      if (a.t < a.wait) {
        a.mark = { x: h.x, z: h.z };
        return;
      }
      lock(g, a, mix(start, h, clamp((a.wait - before) / dt)));
    }
    const time = a.t - a.wait - a.tell;
    if (time < 0) return;
    if (time - dt < 0) signal(g, "unfold", a);
    const q = period(time - dt, time, dt, a.duration, start, h);
    if (!a.contact && q) {
      if (a.lit >= 0) {
        if (q.u1 >= 0.58) {
          a.contact = true;
          fold(g, a);
        }
      } else strike(g, a, true, q, time);
    }
    if (g.result || p.finished) return;
    if (time < a.duration + 0.188) return;
    if (a.retrace) {
      a.touch = a.contact;
      a.contact = false;
      a.returning = true;
      a.retrace = false;
      a.wait = 0;
      a.t = time - a.duration - 0.188;
      a.tell = p.level === 2 ? 0.703 : 0.869;
      a.duration *= 1.136;
      a.shape = F.reverse(a.shape);
      if (a.shape.form === "line") a.angle = a.shape.angle;
      signal(g, "retrace", a);
      return;
    }
    if (!a.contact && !a.touch) p.missed++;
    p.copy = null;
    p.ready = p.age + p.q.next;
  }
  // The solid keeper has a separate rhythm. A ward can interrupt this
  // shoulder, while an already detached image finishes its own action.
  const forms = [
    { name: "开镜斩", wind: 0.783, duration: 0.294, load: 0.941, rest: 0.936 },
    { name: "折光刺", wind: 0.627, duration: 0.193, load: 1.133, rest: 1.162 },
    { name: "缺月", wind: 1.14, duration: 0.403, load: 1.247, rest: 1.271 },
    { name: "穿镜光", wind: 1.109, duration: 0.463, load: 1.123, rest: 0.846 },
  ];
  function order(g, e, i) {
    const p = g.prism,
      h = g.h,
      type = forms[i];
    const start = { x: e.x, z: e.z },
      angle = bearing(e, h),
      d = distance(e, h);
    const shape =
      i === 0
        ? F.fan(start, angle, 3.103, 1.28, e.turn % 2 ? 1 : -1)
        : i === 1
          ? F.line(start, angle, 3.813, 0.428)
          : i === 2
            ? F.fan(start, angle, 3.416, 2.218, -1)
            : F.line(start, angle, min(17.9, max(6, d + 2.187)), 0.589);
    const span = type.wind * (1 - 0.048 * p.level);
    const a = { ...type, i, shape, start, angle, t: 0, wind: span, contact: false, number: ++p.serial };
    p.previous = null;
    p.host = a;
    e.angle = angle;
    e.turn++;
    e.opening = 0;
    e.turned = false;
    signal(g, "wind", a);
  }
  function ai(g, e, dt, prior) {
    const p = g.prism,
      h = g.h;
    if (!p || e.hp <= 0 || g.result || g.intro > 0) return;
    const a = p.host;
    if (e.stun > 0) {
      if (a) {
        lower(p, 0.244);
        e.cool = max(e.cool, 0.406);
        e.swing = 0;
      }
      return;
    }
    if (a) {
      a.t += dt;
      const u = a.t - a.wind;
      if (u < 0) return;
      if (u - dt < 0) {
        e.swing = 0.32;
        signal(g, "sweep", a);
      }
      const q = period(u - dt, u, dt, a.duration, prior || h, h);
      if (!a.contact && q) strike(g, a, false, q, u);
      if (g.result || e.hp <= 0 || p.host !== a || u < a.duration) return;
      lower(p, a.i === 2 ? 0.614 : 0.376);
      e.opening = 0.391 + (a.i === 2 ? 0.24 : 0);
      e.cool = a.rest * (1 - 0.057 * p.level);
      return;
    }
    e.cool = max(0, e.cool - dt);
    if (e.opening > 0) return;
    const aim = bearing(e, h),
      d = distance(e, h);
    e.angle += clamp(wrap(aim - e.angle), -5.187 * dt, 5.187 * dt);
    if (!e.cool && (d <= 2.807 || d > 5.94 || e.turn % 4 === 3)) {
      const i = d > 3.126 ? 3 : [0, 1, 2, 3, 1, 0][(e.turn + 2 * p.level) % 6];
      order(g, e, i);
      return;
    }
    const turn = d < 2.141 ? (e.turn % 2 ? 1 : -1) * 1.351 : sin(2.431 + p.age) * 0.318;
    const v = dt * p.q.speed * clamp((d - 0.82) / 2, 0.421, 1);
    const x = e.x,
      z = e.z;
    g.moveBy(e, sin(aim + turn) * v, cos(aim + turn) * v);
    e.walk += 3.729 * hypot(e.x - x, e.z - z);
  }
  function remaining(a) {
    return a ? max(0, (a.wait || 0) + (a.tell || a.wind) - a.t) : 0;
  }
  function progress(a) {
    return clamp((a.t - (a.wait || 0) - (a.tell || a.wind)) / a.duration);
  }
  return {
    initial,
    can,
    on,
    valid,
    wears,
    wear,
    begin,
    damage,
    settle,
    capture,
    down,
    ai,
    tick,
    count,
    cue,
    source,
    spent,
    help,
    nearest,
    inside,
    gate,
    remaining,
    progress,
    timing,
    ornaments,
    tiers,
    title,
    boss,
    stories,
    radius,
    forms,
  };
})();
if (typeof module !== "undefined") module.exports = FrostPrism;
