"use strict";
// A cast belongs to a single moored skiff. Only a landed fish changes
// the logbook. Neither wildlife nor line handling consumes a combat roll.
const FrostShoals = (() => {
  const R = typeof module !== "undefined" ? require("./reach") : FrostReach;
  const { PI, abs, sin, cos, min, max, round, floor, atan2 } = Math;
  const clamp = (x) => max(0, min(1, x));
  const phase = (t) => floor(4 * t + 0.5) % 4;
  const timing = Object.freeze({ cast: 0.74, release: 0.29, lift: 0.84, show: 2.7 });
  const surge = (a) => (a.age % (2.37 + 0.056 * (a.fish % 3))) - (a.fish === 6 ? 1.381 : 1.557);
  /** @type {[string,number,number][] } */
  const records = [
    ["银帆鲈", 32, 64],
    ["青背鳟", 31, 72],
    ["红鳍鲑", 48, 89],
    ["金须鲤", 42, 82],
    ["岩斑鲉", 29, 58],
    ["霜纹鳕", 55, 106],
    ["星冠鲟", 81, 127],
  ];
  const species = records.map(([name, min, max], id) =>
    Object.freeze({ id, name, min, max, rare: id === 6 })
  );
  // Back, flank, belly, fins and lateral-line colours. The following
  // dimensions are fractions of total body length, including the tail.
  const coats = [
    [0x13546c, 0x82b8d1, 0xffefd9, 0x234960, 0x3f7191, 0.146, 0.093],
    [0x173930, 0x639358, 0xffe6b0, 0xb87c3a, 0xf7b569, 0.105, 0.076],
    [0x3e424e, 0xb35649, 0xffe8ce, 0x892f26, 0xff9865, 0.114, 0.089],
    [0x593c22, 0xd2822f, 0xffe4a6, 0x97321c, 0xffbf49, 0.182, 0.119],
    [0x4e2327, 0xcb5439, 0xffbd71, 0x8b2b1c, 0xff8051, 0.164, 0.111],
    [0x23455d, 0x577e93, 0xfffded, 0x3c5f82, 0xb8f6ff, 0.122, 0.096],
    [0x163b59, 0x207988, 0xffeeb7, 0xc17725, 0xffdb64, 0.109, 0.086],
  ];
  // Stable ids for the chart and save. There is always one bright school
  // in a river and another out by the islands. Every ordinary fish keeps
  // an alternative home while sturgeon are crossing its usual grounds.
  /** @typedef {{id:number,name:string,x:number,z:number,fish:number,star:number}} School */
  /** @type {School[]} */
  const sites = [];
  function school(name, x, z, fish, star = -1) {
    sites.push(Object.freeze({ id: sites.length, name, x, z, fish, star }));
  }
  function pool(name, side, z, fish, star = -1) {
    school(name, R.channel(side, z), z, fish, star);
  }
  school("北门浅湾", 2, 90, 0);
  pool("松针南汊", 1, 61, 3, 0);
  pool("麦田河口", -1, 61, 3, 1);
  pool("鹿饮潭", -1, 20, 1, 2);
  pool("鹭石湾", 1, 20, 0, 3);
  pool("风铃溪", -1, -25, 1);
  pool("铜砂潭", 1, -25, 4);
  pool("寒杉河源", -1, -65, 5);
  pool("赤岩河源", 1, -65, 2);
  school("灯塔外礁", 103, 58, 0);
  school("熔岩海岸", 118, -16, 4, 0);
  school("断帆外滩", 88, -72, 2);
  school("月沉寒湾", -20, -101, 5, 1);
  school("冰崖外海", -103, -56, 5);
  school("西风长滩", -113, 43, 2, 2);
  school("麦浪岬", -66, 87, 3, 3);
  Object.freeze(sites);
  /** @returns {{paint:number,count:number,waters:number,best:number[],creel?:number[]}} */
  const initial = () => ({ paint: 0, count: 0, waters: 0, best: species.map(() => 0) });
  const where = (s) => {
    let n = s.shoals.waters >>> 0,
      k = 0;
    while (n) {
      k++;
      n &= n - 1;
    }
    return k;
  };
  function unlocked(s, id) {
    return (
      id === 0 ||
      (id === 1 && s.shoals.count > 0) ||
      (id === 2 && where(s) >= 3) ||
      (id === 3 && s.shoals.best[6] > 0)
    );
  }
  function valid(s) {
    const v = s?.shoals;
    if (
      !v ||
      typeof v !== "object" ||
      Array.isArray(v) ||
      Object.keys(v).length !== (Object.hasOwn(v, "creel") ? 5 : 4) ||
      (Object.hasOwn(v, "creel") && (!Array.isArray(v.creel) || v.creel.length !== species.length)) ||
      !Number.isSafeInteger(v.count) ||
      v.count < 0 ||
      v.count > 1e9 ||
      !Number.isSafeInteger(v.waters) ||
      v.waters < 0 ||
      v.waters >= 2 ** sites.length ||
      !Array.isArray(v.best) ||
      v.best.length !== species.length ||
      where(s) > v.count
    )
      return false;
    let entries = 0;
    for (const f of species) {
      const n = v.best[f.id];
      if (v.creel) {
        const cm = v.creel[f.id];
        if (cm !== 0 && (!Number.isSafeInteger(cm) || cm < f.min || cm > n)) return false;
      }
      if (n === 0) continue;
      if (!Number.isSafeInteger(n) || n < f.min || n > f.max) return false;
      if (!sites.some((p) => v.waters & (1 << p.id) && (f.rare ? p.star >= 0 : p.fish === f.id)))
        return false;
      entries++;
    }
    if (entries > v.count || !!entries !== !!v.count || !!v.waters !== !!v.count) return false;
    for (const p of sites) {
      if (v.waters & (1 << p.id) && !v.best[p.fish] && !(p.star >= 0 && v.best[6])) return false;
    }
    // A sturgeon and a site's normal species cannot count as a
    // single catch if their only recorded water is the same one.
    if (v.best[6] && where(s) === v.count) {
      const canSpare = sites.some(
        (p) =>
          p.star >= 0 &&
          v.waters & (1 << p.id) &&
          (!v.best[p.fish] || sites.some((q) => p !== q && p.fish === q.fish && v.waters & (1 << q.id)))
      );
      if (!canSpare) return false;
    }
    return unlocked(s, v.paint);
  }
  function fishAt(g, site) {
    const p = typeof site === "number" ? sites[site] : site;
    if (!p || p !== sites[p.id]) return -1;
    return p.star === phase(g.range?.sun ?? g.s?.range?.sun ?? 0) ? 6 : p.fish;
  }
  function afloat(g) {
    const r = g?.range,
      b = r?.skiff;
    return b && !g.result && !r.rescue && !r.anger && !(b.cover > 0.001);
  }
  // Check the whole cast. Nearby schools across a spit or under the other
  // side of a bridge never lure the line through timber or land.
  function open(a, b) {
    for (let i = 1; i <= 16; i++) {
      const x = a.x + ((b.x - a.x) * i) / 16,
        z = a.z + ((b.z - a.z) * i) / 16;
      if (R.water(x, z) > -0.79 || R.bridge(x, z, -0.82)) return false;
    }
    return true;
  }
  function near(g) {
    if (!afloat(g) || !(R.water(g.h.x, g.h.z) <= -0.79)) return null;
    let hit = /** @type {School|null} */ (null),
      d = 7.5;
    for (const p of sites) {
      const r = R.gap(g.h, p);
      if (r <= d && open(g.h, p)) {
        hit = p;
        d = r;
      }
    }
    return hit;
  }
  // At the very centre of a school the float must still clear the bow.
  // Search both sides of the channel for the shortest unobstructed cast.
  function aim(g, p) {
    const h = g.h,
      b = g.range.skiff;
    const d = R.gap(h, p);
    if (d >= 4.14) return p;
    const heading = d > 0.35 ? atan2(p.x - h.x, p.z - h.z) : b.angle;
    let pick = /** @type {{x:number,z:number}|null} */ (null),
      best = Infinity;
    for (let i = 0; i < 32; i++) {
      const a = heading + (i * PI) / 16;
      const q = { x: h.x + sin(a) * 4.43, z: h.z + cos(a) * 4.43 };
      const water = R.water(q.x, q.z);
      if (water > -1.58 || !open(h, q)) continue;
      const score = R.gap(q, p) + (1 - cos(a - b.angle)) * 0.67 + min(0, water + 1.9) * 0.093;
      if (score < best) {
        pick = q;
        best = score;
      }
    }
    return pick;
  }
  function stage(a, key) {
    a.phase = key;
    a.age = 0;
  }
  function press(g) {
    if (!afloat(g)) return false;
    const r = g.range,
      b = r.skiff,
      a = r.angling;
    if (a) {
      if (a.phase === "show") return cancel(g);
      if (a.phase === "lift") return false;
      a.held = true;
      a.pull = 0.31;
      if (a.phase === "bite") stage(a, "fight");
      return true;
    }
    const p = near(g),
      pt = p && aim(g, p);
    if (!pt) return false;
    const angle = atan2(pt.x - g.h.x, pt.z - g.h.z);
    const turn = atan2(sin(angle - b.angle), cos(angle - b.angle));
    const spin = abs(turn) < 0.052 ? 0 : 0.95 * min(1, abs(turn) / PI) ** 0.67;
    const fish = fishAt(g, p);
    b.pace = b.speed = b.turn = 0;
    b.goal = null;
    b.path = [];
    b.passage = [];
    if (!spin) b.angle = g.h.angle = angle;
    r.angling = {
      site: p.id,
      fish,
      x: pt.x,
      z: pt.z,
      angle,
      origin: R.point(g.h.x, g.h.z),
      turn,
      spin,
      phase: spin ? "turn" : "cast",
      age: 0,
      time: 0,
      held: true,
      pull: 0.31,
      wait: 1.15 + ((p.id * 11 + g.s.shoals.count * 3) % 7) * 0.108,
      tension: 0.17,
      progress: 0,
      rush: false,
      reeling: false,
      brake: 0,
      slips: 0,
      result: null,
    };
    return true;
  }
  function release(g) {
    const a = g?.range?.angling;
    if (!a) return false;
    a.held = false;
    return true;
  }
  function cancel(g) {
    const r = g?.range;
    if (!r?.angling) return false;
    if (r.skiff) r.skiff.turn = 0;
    r.angling = null;
    return true;
  }
  // A repeatable length for a given catch, independent of waiting times,
  // render rate and leaving a line in the water while reading a dialogue.
  function measure(s, a) {
    const book = s.shoals,
      f = species[a.fish];
    const seed = Math.imul(1 + book.count, 0x9e3779b9) + Math.imul(7 + a.site, 0x5bd1e995);
    const roll = (Math.imul(seed ^ (seed >>> 14), 0x7feb352d) >>> 0) / 4294967296;
    return round(f.min + (f.max - f.min) * (roll * 0.84 + (a.slips === 0 ? 0.16 : 0)));
  }
  function land(s, a) {
    const book = s.shoals,
      f = species[a.fish];
    const before = book.best[f.id];
    const visited = !!(book.waters & (1 << a.site));
    const clean = a.slips === 0,
      cm = measure(s, a);
    const paints = [1, 2, 3].filter((i) => !unlocked(s, i));
    const best = cm > before;
    book.waters |= 1 << a.site;
    book.count = min(1e9, book.count + 1);
    if (best) book.best[f.id] = cm;
    // The record may be older than the fish market. Only a catch in
    // hand can go into the creel, even if an older record was larger.
    const creel = (book.creel ??= species.map(() => 0));
    const kept = cm > creel[f.id];
    if (kept) creel[f.id] = cm;
    const paint = max(0, ...paints.filter((i) => unlocked(s, i)));
    const gold = (f.rare ? 11 : 5) + (clean ? 3 : 0) + (best ? 2 : 0) + (visited ? 0 : 5);
    return {
      site: a.site,
      fish: f.id,
      cm,
      kept,
      best,
      clean,
      rare: f.rare,
      paint,
      gain: [0, 0, f.rare && !before ? 1 : 0, 0, gold],
    };
  }
  // The drag brake gives line, never a lost fish. Letting a run spend
  // itself avoids that pause and earns a longer, more valuable specimen.
  function play(a, dt) {
    a.rush = surge(a) > 0;
    a.brake = max(0, a.brake - dt);
    a.reeling = a.brake === 0 && (a.held || a.pull > 0);
    if (a.reeling) {
      a.tension = clamp(a.tension + dt * (a.rush ? 1.23 : 0.217));
      a.progress = clamp(a.progress + dt * (a.rush ? 0.037 : 0.302));
      if (a.tension >= 0.933) {
        a.slips++;
        a.brake = 1.044;
        a.reeling = false;
      }
    } else {
      a.tension = max(0.074, a.tension - dt * (a.brake ? 0.837 : a.rush ? 0.393 : 0.716));
    }
    if (a.progress >= 1) {
      a.reeling = a.rush = false;
      a.brake = 0;
      stage(a, "lift");
    }
  }
  function advance(g, a, dt) {
    const b = g.range.skiff;
    a.age += dt;
    a.time += dt;
    a.pull = max(0, a.pull - dt);
    switch (a.phase) {
      case "turn": {
        const u = clamp(a.age / a.spin);
        const smooth = u * u * (3 - 2 * u);
        b.angle = g.h.angle = a.angle - a.turn * (1 - smooth);
        b.turn = (a.turn * 6 * u * (1 - u)) / a.spin;
        if (u >= 1) {
          b.turn = 0;
          stage(a, "cast");
        }
        break;
      }
      case "cast":
        if (a.age >= timing.cast) stage(a, "wait");
        break;
      case "wait":
        if (a.age >= a.wait) stage(a, "bite");
        break;
      case "bite":
        if ((a.held && a.age >= 0.34) || a.pull > 0) stage(a, "fight");
        break;
      case "fight":
        play(a, dt);
        if (a.phase === "lift") a.cm = measure(g.s, a);
        break;
      case "lift":
        if (a.age >= timing.lift) {
          stage(a, "show");
          a.held = false;
          a.result = land(g.s, a);
          return a.result;
        }
        break;
      case "show":
        if (a.age >= timing.show) cancel(g);
        break;
    }
    return null;
  }
  function step(g, dt) {
    const a = g?.range?.angling;
    if (!a || !(dt > 0) || !Number.isFinite(dt)) return null;
    if (!afloat(g) || !(R.gap(g.h, a.origin) < 0.22)) {
      cancel(g);
      return null;
    }
    // Even slow capture frames keep the drag spring and the bite cue.
    let result = /** @type {ReturnType<typeof land>|null} */ (null);
    for (let t = 0; t < min(dt, 14) && g.range.angling === a; ) {
      const sub = min(dt - t, 1 / 80);
      result = advance(g, a, sub) || result;
      t += sub;
    }
    return result;
  }
  return {
    initial,
    valid,
    where,
    unlocked,
    sites,
    species,
    coats,
    near,
    fishAt,
    press,
    release,
    cancel,
    step,
    timing,
    surge,
  };
})();
if (typeof module !== "undefined") module.exports = FrostShoals;
