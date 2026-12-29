"use strict";
// A personal route contains poses, never inputs or damage. All timestamps
// come from the combat clock, so menus, drafts and pausing cost no time.
const FrostPacesetter = (() => {
  const { max, min, round, floor, ceil, PI } = Math;
  const turn = PI * 2;
  const limit = (v, a, b) => max(a, min(b, v));
  const elapsed = (g) => limit(round(g.time * 1000) || 0, 0, Number.MAX_SAFE_INTEGER);
  const angle = (a) => a - turn * round(a / turn);
  const budget = 1464,
    history = 960,
    banners = 48;
  const empty = () => ({
    points: [],
    flags: [],
    active: null,
    moving: null,
    last: null,
    captured: 0,
    stride: 1,
    step: 42,
    ends: [-1, -1],
    cast: -1,
    walk: 0,
    seen: -1,
    lastMove: 0,
  });

  function action(g, p, ms) {
    const h = g.h,
      a = g.art;
    if (h.dash > 0) return 4;
    if (h.reaction?.life > 0 || h.staggered > 0 || h.hp <= 0) return 6;
    if (a?.guard > 0 && !(a.press?.stroke >= 0)) return 5;
    if ((h.swing > 0 && h.cast > 0) || a?.casting?.pending?.[0]?.ready) return 3;
    if (h.swing > 0 || a?.cut || a?.held || a?.assault || a?.volley?.draw || a?.press?.stroke >= 0)
      return 2;
    if (p.seen === ms) return p.lastMove === 1 ? 1 : 0;
    return h.walk && p.walk !== h.walk ? 1 : 0;
  }

  // Thin by the original throw, never by the number of its landings.
  /** @param {{ms:number, index:number}|null} [origin] */
  function plant(p, point, since, ms, origin = null) {
    const row = {
      ms: since,
      x: point.x,
      z: point.z,
      until: min(ms, (origin?.ms ?? since) + 4800),
      index: origin?.index ?? p.captured++,
      origin,
    };
    if (p.flags.length === banners) {
      p.stride *= 2;
      p.flags = p.flags.filter((f) => !(f.index % p.stride));
    }
    if (!(row.index % p.stride)) p.flags.push(row);
    p.last = p.active = row;
  }

  // A lifted flag keeps its first landing clock. Close that interval at
  // take-off even if a slow frame observes the entire flight in one step.
  function banner(g, p, ms) {
    const b = g.moot.field?.flag;
    const wing = b?.wing,
      changed = p.cast !== g.moot.casts;
    if (p.active) {
      p.active.until = min(ms, (p.active.origin ?? p.active).ms + 4800);
      if (!b || changed || (b.flying && !wing)) p.active = null;
    }
    if (!b || changed) {
      // The player may recall between the physics step that lands the
      // bird and the next journal sample. Recover those few grounded ms
      // only on an actual recall or expiry, never on an interrupted flight.
      const w = p.moving;
      if (w && w.ms < ms && (g.moot.recalls > w.recalls || ms >= w.origin.ms + 4800)) {
        plant(p, w, w.ms, ms, w.origin);
        p.active = null;
      }
      p.moving = null;
    }
    if (!b || (b.flying && !wing)) return;
    if (!p.active && !p.moving && (!p.last || changed || g.moot.casts === undefined)) {
      const since = max(p.last?.until || 0, ms - round((b.age || 0) * 1000));
      plant(p, wing?.from ?? b, since, ms);
      p.cast = g.moot.casts;
    }
    if (!wing || p.last?.origin) return;
    if (p.active) {
      const departure = g.time - (b.age - wing.start);
      p.active.until = limit(round(departure * 1000), p.active.ms, p.active.until);
      p.moving = {
        origin: p.active,
        x: wing.to.x,
        z: wing.to.z,
        recalls: g.moot.recalls,
        ms: round((departure + wing.duration) * 1000),
      };
      p.active = null;
    }
    if (!p.moving || b.flying || wing.t < wing.duration) return;
    plant(p, p.moving, min(ms, p.moving.ms), ms, p.moving.origin);
    p.moving = null;
  }

  // Split the least faithful span first. A timed turn or a quick dash
  // out and back matters even when its endpoints are on the same spot.
  function thin(points, count) {
    if (points.length <= count) return points;
    const end = points.length - 1,
      pending = [],
      keep = [0, end];
    // Long attempts trade spatial fidelity for coverage of the whole
    // clock. Never let the gap penalty fade as the route grows.
    const target = min(200, points[end].ms / count);
    function scan(a, b) {
      if (b - a < 2) return;
      const l = points[a],
        r = points[b],
        dt = r.ms - l.ms;
      const dx = r.x - l.x,
        dz = r.z - l.z,
        yaw = angle(r.angle - l.angle);
      let at = a,
        best = -1;
      for (let i = a + 1; i < b; i++) {
        const p = points[i],
          u = (p.ms - l.ms) / dt;
        const x = p.x - l.x - u * dx,
          z = p.z - l.z - u * dz;
        const heading = angle(p.angle - l.angle - u * yaw);
        const edge = p.move !== points[i - 1].move;
        const gap = (dt / target) * min(u, 1 - u);
        const score = x * x + z * z + 0.071 * heading * heading + 0.009 * gap * gap + (edge ? 0.29 : 0);
        if (score > best) {
          best = score;
          at = i;
        }
      }
      pending.push({ a, b, at, best });
    }
    scan(0, end);
    while (keep.length < count && pending.length) {
      let top = 0;
      for (let i = 1; i < pending.length; i++) if (pending[i].best > pending[top].best) top = i;
      const { a, b, at } = pending[top];
      pending[top] = pending[pending.length - 1];
      pending.pop();
      keep.push(at);
      scan(a, at);
      scan(at, b);
    }
    return keep.sort((a, b) => a - b).map((i) => points[i]);
  }

  function note(g, end = false) {
    if (!g.moot || !g.h) return;
    const p = (g.moot.spool ??= empty());
    const ms = elapsed(g),
      h = g.h;
    if (ms < p.seen) return;
    banner(g, p, ms);
    const move = action(g, p, ms);
    p.lastMove = move;
    const prev = p.points.at(-1);
    p.walk = h.walk;
    p.seen = ms;
    // Preserve both ends of a 180 ms dash, including the last fractional
    // physics step. The same budget can span minutes of ordinary walking.
    const spacing = p.step * (move === 4 ? 0.125 : prev?.move !== move ? 0.25 : 1);
    if (!end && prev && ms !== prev.ms && ms - prev.ms < spacing) return;
    const point = { ms, x: h.x, z: h.z, angle: h.angle, move };
    if (prev?.ms === ms) p.points[p.points.length - 1] = point;
    else {
      if (!prev && ms) p.points.push({ ...point, ms: 0 });
      p.points.push(point);
    }
    if (p.points.length >= history) {
      p.points = thin(p.points, history / 2);
      p.step = max(42, floor(ms / (history / 2)));
    }
  }
  function split(g, k) {
    if (!g.moot || (k !== 1 && k !== 2)) return;
    note(g);
    const p = g.moot.spool;
    if (!p || p.ends[k - 1] >= 0 || (k === 2 && p.ends[0] < 0)) return;
    p.ends[k - 1] = elapsed(g);
    if (!g.gale) p.active = p.moving = null;
  }
  function ends(g) {
    const first = g.moot?.spool?.ends ?? [-1, -1];
    return [...first, g.moot && g.result === "victory" ? elapsed(g) : -1];
  }

  // Each triple of ASCII characters stores 18 bits. Positions have
  // 5 cm steps. A second triple carries elapsed ticks, move and bearing.
  // Use ordinary letters so JSON escaping never changes the byte budget.
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const triple = (n) => alphabet[n >> 12] + alphabet[(n >> 6) & 63] + alphabet[n & 63];
  const word = (s, i) =>
    (alphabet.indexOf(s[i]) << 12) | (alphabet.indexOf(s[i + 1]) << 6) | alphabet.indexOf(s[i + 2]);
  const coord = (x) => 256 + limit(round(20 * x) || 0, -214, 214);
  function place(p, radius) {
    const k = min(1, radius / (Math.hypot(p.x, p.z) || 1));
    return triple(coord(k * p.x) * 512 + coord(k * p.z));
  }
  const flagTick = (ms) => max(1, ceil(ms / 262143));
  /** @typedef {{x:number, z:number, from:number, to:number}} FlagTicks */

  // A carried interval must belong to the preceding throw. Quantisation
  // costs up to sqrt(2) * .05 m between two positions and one clock tick.
  function joined(first, next, tick) {
    if (
      !first ||
      next.from <= first.to ||
      first.to - first.from < floor(184 / tick) ||
      next.from - first.from > ceil(4729 / tick) ||
      next.to - first.from > ceil(4800 / tick)
    )
      return false;
    const d = Math.hypot(first.x - next.x, first.z - next.z);
    return (
      d >= 0.46 - 0.071 &&
      d <= 7.7 + 0.071 &&
      Math.abs((next.from - first.to) * tick - (320 + 36 * d)) <= tick + 4
    );
  }
  function receipt(g) {
    const m = g.moot,
      p = m.spool;
    const duration = elapsed(g),
      tick = flagTick(duration);
    let flags = "",
      track = "",
      v = 1;
    /** @type {(FlagTicks & {index:number})|null} */
    let previous = null;
    const list = p.flags.slice();
    if (p.last && p.last !== list.at(-1)) {
      if (p.last.origin) list.push(p.last.origin);
      list.push(p.last);
    }
    for (const f of list) {
      const a = round(f.ms / tick),
        b = round(f.until / tick);
      if (b <= a) continue;
      const location = place(f, 10.46);
      const row = { ...where(word(location, 0)), from: a, to: b, index: f.index };
      if (f.origin) {
        // A v2 relanding writes the end first. No extra bytes, and an
        // unresolved or sub-tick flight can leave a normal v1 receipt.
        if (previous?.index !== f.index || !joined(previous, row, tick)) continue;
        flags += location + triple(b) + triple(a);
        v = 2;
      } else flags += location + triple(a) + triple(b);
      previous = row;
    }
    const points = thin(p.points, floor((budget - flags.length) / 6));
    let step = 1;
    for (let i = 1; i < points.length; i++) step = max(step, ceil((points[i].ms - points[i - 1].ms) / 126));
    const total = round(duration / step);
    let last = 0;
    for (let i = 0; i < points.length; i++) {
      const a = points[i],
        now = round(a.ms / step);
      if (i && i < points.length - 1 && (now <= last || now >= total)) continue;
      const bearing = round((a.angle / turn) * 256) & 255;
      track += place(a, 10.7) + triple(((now - last) << 11) | (a.move << 8) | bearing);
      last = now;
    }
    return {
      v,
      ends: p.ends.slice(),
      step,
      track,
      flags,
      ...(!g.gale && m.keep >= 0 ? { keep: m.keep } : {}),
    };
  }

  const nat = (n, end) => Number.isSafeInteger(n) && n >= 0 && n <= end;
  const clean = (s) => typeof s === "string" && s.length <= budget && !/[^a-zA-Z0-9_-]/.test(s);
  const where = (v) => ({ x: ((v >> 9) - 256) / 20, z: ((v & 511) - 256) / 20 });
  function read(r) {
    const p = r?.pace,
      duration = r?.ms,
      h = r?.hunt;
    const cape = r?.mode === 14;
    if (
      !p ||
      (p.v !== 1 && p.v !== 2) ||
      (r.mode !== 13 && !cape) ||
      !nat(r.result, 1) ||
      !nat(duration, Number.MAX_SAFE_INTEGER) ||
      !Array.isArray(h) ||
      !nat(h[0], 5)
    )
      return null;
    const carried = h[0] >= 3,
      length = h.length - Number(carried),
      relays = carried ? h.at(-1) : 0;
    if (
      !(cape ? [17, 19, 20, 22] : [13, 15, 17, 19]).includes(length) ||
      !nat(h[4], Number.MAX_SAFE_INTEGER) ||
      !nat(relays, h[4]) ||
      (carried && !relays) ||
      !Array.isArray(p.ends) ||
      p.ends.length !== 2 ||
      !nat(p.step, max(1, ceil(duration / 126))) ||
      !p.step ||
      !clean(p.track) ||
      !clean(p.flags) ||
      !p.track ||
      p.track.length % 6 ||
      p.flags.length % 9 ||
      p.flags.length / 9 > banners + 1 ||
      p.flags.length + p.track.length > budget
    )
      return null;
    const [a, b] = p.ends,
      kept = Number(p.keep !== undefined);
    if (
      Object.keys(p).length !== 5 + kept ||
      (a !== -1 && !nat(a, duration)) ||
      (b !== -1 && (!nat(b, duration) || a < 0 || b < a)) ||
      (kept && (cape || !nat(p.keep, 11) || p.keep !== h[13]))
    )
      return null;
    // Each confirmed mainland draft adds one skill. A loss exactly on a
    // split may still have an open draft. At the headland a lethal opening
    // can bypass one or both remaining phases without a draft.
    if (!cape) {
      const picks = (length - 13) / 2;
      const stages = Number(a >= 0) + Number(b >= 0);
      const pending = !r.result && stages && p.ends[stages - 1] === duration && picks === kept + stages - 1;
      if ((r.result && b < 0) || (!pending && picks !== kept + stages)) return null;
    }
    const points = [],
      flags = [],
      ticks = round(duration / p.step);
    let at = 0;
    for (let i = 0; i < p.track.length; i += 6) {
      const { x, z } = where(word(p.track, i));
      const token = word(p.track, i + 3);
      const delta = token >> 11,
        move = (token >> 8) & 7,
        face = token & 255;
      const last = i === p.track.length - 6;
      at += delta;
      if (Math.hypot(x, z) > 10.74 || move > 6 || !!i !== !!delta || (last ? at !== ticks : at >= ticks))
        return null;
      const ms = last ? duration : at * p.step;
      points.push({ ms, x, z, angle: ((face > 128 ? face - 256 : face) * turn) / 256, move });
    }
    const tick = flagTick(duration);
    let last = 0,
      moved = 0;
    /** @type {FlagTicks|null} */
    let earlier = null;
    for (let i = 0; i < p.flags.length; i += 9) {
      const { x, z } = where(word(p.flags, i));
      const left = word(p.flags, i + 3),
        right = word(p.flags, i + 6);
      const from = min(left, right),
        to = max(left, right),
        lift = left > right;
      const row = { x, z, from, to };
      let start = from;
      if (lift) {
        if (p.v !== 2 || moved >= relays || !earlier || !joined(earlier, row, tick)) return null;
        start = earlier.from;
        moved++;
      }
      if (
        Math.hypot(x, z) > 10.5 ||
        from < last ||
        from >= to ||
        to > round(duration / tick) ||
        to - from > ceil(4800 / tick) ||
        (!cape && p.ends.some((k) => start < round(k / tick) && to > round(k / tick)))
      )
        return null;
      flags.push({ x, z, ms: from * tick, until: min(duration, to * tick) });
      earlier = lift ? null : row;
      last = to;
    }
    if (flags.length - moved > h[4] || (p.v === 2 && !moved)) return null;
    return { duration, ends: [a, b, r.result ? duration : -1], points, flags };
  }
  const valid = (r) => read(r) !== null;

  // Seek in either direction, independently of previous draws. Monotone
  // Hermite interpolation never glides past a stop into a missed dodge.
  function before(list, ms) {
    let lo = -1,
      hi = list.length;
    while (hi - lo > 1) {
      const mid = (hi + lo) >> 1;
      if (list[mid].ms <= ms) lo = mid;
      else hi = mid;
    }
    return lo;
  }
  const slope = (a, b) => (a * b <= 0 ? 0 : (2 * a * b) / (a + b));
  function at(line, time) {
    const ms = limit(time || 0, 0, line.duration);
    const { points, flags } = line,
      i = before(points, ms);
    const p = points[i],
      q = points[i + 1],
      start = points[i - 1],
      end = points[i + 2];
    const f = flags[before(flags, ms)];
    const flag = f && ms < f.until ? f : null;
    if (!q) return { ...p, speed: 0, flag };
    const dt = q.ms - p.ms,
      t = (ms - p.ms) / dt;
    let speed2 = 0;
    function curve(axis) {
      const value = p[axis],
        d = q[axis] - value,
        v = d / dt;
      // Dash velocity is a step, not a smooth acceleration out of rest.
      const left = p.move !== 4 && start ? dt * slope((value - start[axis]) / (p.ms - start.ms), v) : d;
      const right = p.move !== 4 && end ? dt * slope(v, (end[axis] - q[axis]) / (end.ms - q.ms)) : d;
      const b = 3 * d - 2 * left - right,
        c = left + right - 2 * d;
      speed2 += (left + t * (2 * b + t * 3 * c)) ** 2;
      return value + t * (left + t * (b + t * c));
    }
    const x = curve("x"),
      z = curve("z");
    return {
      ms,
      x,
      z,
      angle: p.angle + t * angle(q.angle - p.angle),
      move: p.move,
      speed: (Math.sqrt(speed2) * 1000) / dt,
      flag,
    };
  }

  return { note, split, ends, receipt, valid, read, at };
})();
if (typeof module !== "undefined") module.exports = FrostPacesetter;
