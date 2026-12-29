"use strict";
// A bounded numerical chart for the last expeditions. The live world
// owns its enemies and inventory. The journal retains only a path, a
// few time marks and the result at the moment the party came ashore.
const FrostWakeLog = (() => {
  const Trail = typeof module !== "undefined" ? require("./trail") : FrostTrail;
  const K = typeof module !== "undefined" ? require("./knell") : FrostKnell;
  const memory = new WeakMap();
  const codes = { arrive: 0, clear: 1, encounter: 2, lamp: 3, answer: 4, parry: 5, quiet: 6, vow: 7 };
  const { encounter, lamp, answer, parry, quiet, vow } = codes;
  const capacity = 96;
  const marks = 9 + 8 + 4;
  const radix = 512,
    square = radix * radix;
  const { min, max, round, floor } = Math;
  const uint = (n, bound = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= 0 && n <= bound;
  // Decimetres cover the whole coast. Zero represents a missing pursuer
  // and a 43 bit integer stores both positions and a life percentage.
  const coord = (v) => min(506, max(6, round(v * 10) + 256));
  const pack = (p) => coord(p.x) * radix + coord(p.z);
  const unpack = (n) => ({ x: (floor(n / radix) - 256) / 10, z: ((n % radix) - 256) / 10 });
  function sample(g, n) {
    const foe = n && n.state !== "quiet" ? (n.state === "duel" ? n.owner : n) : null;
    const h = g.h;
    const hp = h.hp > 0 ? min(100, max(1, round((h.hp * 100) / max(1, g.attributes.hp)))) : 0;
    return (pack(h) * square + (foe ? pack(foe) : 0)) * 128 + hp;
  }
  function read(value) {
    const q = floor(value / 128);
    return { hero: unpack(floor(q / square)), bell: q % square ? unpack(q % square) : null, hp: value % 128 };
  }
  function begin() {
    return {
      events: [],
      samples: [],
      cell: 0,
      seen: 0,
      cleared: 0,
      broken: false,
      muted: false,
      vow: false,
      next: 0,
      delta: 250,
      visible: -1,
    };
  }
  function note(g, ms, end) {
    const t = g.trail;
    if (!t) return;
    let m = memory.get(t);
    if (!m) {
      m = begin();
      memory.set(t, m);
    }
    const n = t.night;
    const scan = m.visible !== t.visible;
    const meet = n && n.room >= 0 && !m.cell;
    const opened = n?.unbound && !m.broken;
    const silence = n?.state === "quiet" && !m.muted;
    const stopped = n?.spent && !m.vow;
    if (!end && !scan && !meet && !opened && !silence && !stopped && ms < m.next) return;
    const value = sample(g, n);
    const pin = (code, id) => m.events.push([ms, code, id, value]);
    if (scan || end) {
      m.visible = t.visible;
      for (const r of t.rooms) {
        if (!r.visited || m.seen & (1 << r.id)) continue;
        m.seen |= 1 << r.id;
        pin(codes.arrive, r.id);
      }
    }
    if (meet) {
      m.cell = n.room + 1;
      pin(encounter, n.room);
    }
    if (opened) {
      m.broken = true;
      pin(n.lured ? lamp : n.firstParry ? parry : answer, n.room);
    }
    if (silence) {
      m.muted = true;
      pin(quiet, n.room);
    }
    if (stopped) {
      m.vow = true;
      pin(vow, 1);
    }
    if (scan || end) {
      for (const r of t.rooms) {
        if (!r.cleared || r.id === 7 || m.cleared & (1 << r.id)) continue;
        m.cleared |= 1 << r.id;
        pin(codes.clear, r.id);
      }
    }
    if (!end && ms < m.next) return;
    // Retain the opening and always make room for the last position.
    // Milestones have their own coordinates, independent of decimation.
    const samples = m.samples;
    if (samples.at(-1)?.[0] === ms) {
      samples[samples.length - 1][1] = value;
      return;
    }
    if (samples.length === capacity) {
      for (let j = 1; j < capacity / 2; j++) samples[j] = samples[2 * j];
      samples.length = capacity / 2;
      m.delta *= 2;
    }
    samples.push([ms, value]);
    m.next = (floor(ms / m.delta) + 1) * m.delta;
  }
  // Only persist the numerical roll. The label and tooltips come
  // from the same armoury as the backpack and cannot execute actions.
  function prize(piece, box) {
    const m = piece.imprint;
    return [
      box,
      piece.tier,
      m.skin,
      piece.base,
      m.holes,
      m.level,
      m.dye,
      m.polish,
      piece.attr,
      piece.bonus,
      piece.soul,
      ...m.mods.flatMap((q) => [q.id, q.rank, q.roll]),
    ];
  }
  function trophy(r, gear) {
    const [, , skin, base, holes, level, dye, polish, attr, bonus, soul, ...raw] = r.survey.prize;
    const slot = K.regions[r.zone].slots[r.survey.night[0]],
      tier = r.survey.prize[1],
      family = r.zone + 1;
    const mods = [];
    for (let i = 0; i < raw.length; i += 3) mods.push({ id: raw[i], rank: raw[i + 1], roll: raw[i + 2] });
    return {
      slot,
      tier,
      attr,
      base,
      bonus,
      soul,
      plus: 0,
      name: gear.sets[family].name + "·" + gear.names[slot][skin],
      imprint: { level, skin, dye, polish, family, holes, stones: [], mods, rolls: 0, forged: false },
    };
  }

  // No persistent IDs or references. A link is available only when
  // exactly one surviving piece shares the full original rolled stats.
  function locate(s, r, gear) {
    if (!r?.survey?.prize || r.survey.prize[0] === 3) return null;
    const item = trophy(r, gear),
      a = item.imprint;
    const matches = (piece) => {
      const m = piece.imprint;
      return (
        piece.slot === item.slot &&
        piece.tier === item.tier &&
        piece.base === item.base &&
        piece.attr === item.attr &&
        piece.bonus === item.bonus &&
        m?.family === a.family &&
        m.level === a.level &&
        m.mods.length === a.mods.length &&
        m.mods.every(
          (v, i) => v.id === a.mods[i].id && v.rank === a.mods[i].rank && v.roll === a.mods[i].roll,
        )
      );
    };
    const hits = [...s.equip, ...s.bag, ...s.kits.chest].filter(matches);
    return hits.length === 1 ? hits[0] : null;
  }

  function receipt(g) {
    const t = g.trail,
      n = t.night;
    const m = memory.get(t);
    if (!m) return;
    const piece = n?.granted ? n.prize : null;
    const box = piece ? (g.s.bag.includes(piece) ? 1 : g.s.kits.chest.includes(piece) ? 2 : 3) : 0;
    return {
      seed: t.seed,
      events: m.events.map((row) => row.slice()),
      samples: m.samples.map((row) => row.slice()),
      ...(n ? { night: [n.pick, n.returns - (n.perfect || 0), n.perfect || 0] } : {}),
      ...(piece ? { prize: prize(piece, box) } : {}),
    };
  }

  function valid(r, gear) {
    const q = r.survey;
    if (
      !q ||
      typeof q !== "object" ||
      Array.isArray(q) ||
      r.mode !== 1 ||
      !uint(r.zone, 2) ||
      !uint(r.ms) ||
      !uint(r.result, 1) ||
      !uint(q.seed, 0xffffffff)
    )
      return false;
    const night = q.night !== undefined;
    const claimed = q.prize !== undefined;
    if (
      Object.keys(q).length !== 3 + Number(night) + Number(claimed) ||
      claimed !== (night && r.result === 1)
    )
      return false;
    const { events, samples } = q;
    if (
      !Array.isArray(events) ||
      !events.length ||
      events.length > marks ||
      !Array.isArray(samples) ||
      !samples.length ||
      samples.length > capacity
    )
      return false;
    if (
      night &&
      (!Array.isArray(q.night) ||
        q.night.length !== 3 ||
        !uint(q.night[0], 2) ||
        !uint(q.night[1]) ||
        !uint(q.night[2], r.parries))
    )
      return false;
    const spot = (word) => {
      if (!uint(word) || word % 128 > 100) return false;
      const n = floor(word / 128);
      const position = (p) =>
        p % radix >= 6 && p % radix <= 506 && floor(p / radix) >= 6 && floor(p / radix) <= 506;
      return position(floor(n / square)) && (!(n % square) || (night && position(n % square)));
    };
    let prev = -1;
    for (const row of samples) {
      if (!Array.isArray(row) || row.length !== 2 || !uint(row[0], r.ms) || row[0] <= prev || !spot(row[1]))
        return false;
      prev = row[0];
    }
    if (samples[0][0] !== 0 || prev !== r.ms || samples.at(-1)[1] % 128 !== r.frames.at(-1)[1]) return false;
    const t = Trail.make(r.zone, q.seed);
    let seen = 0,
      cleared = 0,
      meet = -1,
      method = 0,
      silenced = false,
      spent = false;
    prev = -1;
    for (const row of events) {
      if (!Array.isArray(row) || row.length !== 4) return false;
      const [ms, type, id, w] = row;
      if (!uint(ms, r.ms) || ms < prev || !uint(type, vow) || !uint(id, 8) || !spot(w)) return false;
      if (prev < 0 && (ms !== 0 || id !== 7 || type !== codes.arrive)) return false;
      prev = ms;
      const bit = 1 << id;
      if (type === codes.arrive) {
        if (seen & bit) return false;
        seen |= bit;
        continue;
      }
      if (!(seen & bit)) return false;
      if (type === codes.clear) {
        if (id === 7 || cleared & bit) return false;
        cleared |= bit;
        if (t.rooms[id].kind === "light") t.lamps++;
        if (id === 1 && (t.lamps !== 2 || (night && !silenced))) return false;
        continue;
      }
      if (!night) return false;
      if (type === encounter) {
        if (meet !== -1) return false;
        meet = id;
      } else if (type === vow) {
        if (id !== 1 || !method || !silenced || spent || t.lamps !== 2) return false;
        spent = true;
      } else {
        if (meet !== id || silenced) return false;
        if (type === quiet) silenced = true;
        else {
          if (method || (type === lamp && t.rooms[id].kind !== "light")) return false;
          method = type;
        }
      }
    }
    if (!!(cleared & 2) !== !!r.result) return false;
    if (night) {
      const [pick, answers, parries] = q.night;
      if (
        ((answers || parries) && !method) ||
        (method === answer && !answers) ||
        (method === parry && !parries)
      )
        return false;
      if (claimed) {
        const slot = K.regions[r.zone].slots[pick],
          item = q.prize;
        if (
          !Array.isArray(item) ||
          item.length < 17 ||
          item.length > 23 ||
          (item.length - 11) % 3 !== 0 ||
          !item.every((n) => uint(n, 100000)) ||
          !uint(item[0], 3) ||
          !item[0] ||
          ![2, 3].includes(item[1]) ||
          !uint(item[2], gear.names[slot].length - 1) ||
          !uint(item[3], 100000) ||
          !item[3] ||
          item[4] !== (method ? 3 : 2) ||
          item[8] > 3 ||
          item[9] > 5000 ||
          !item[10] ||
          item[10] > item[1] + 1 ||
          (item.length - 11) / 3 < item[1] ||
          !gear.validItem(trophy(r, gear))
        )
          return false;
      }
    }
    return true;
  }
  // Chart ticks are recorded positions, never a re-run of the simulation.
  // A sparse long fight still retains every new room and armour break.
  function ticks(q) {
    const words = new Map(q.samples);
    for (const [ms, , , word] of q.events) words.set(ms, word);
    const [ms, word] = q.samples.at(-1);
    words.set(ms, word);
    return Array.from(words, ([ms, value]) => ({ ms, ...read(value) })).sort((a, b) => a.ms - b.ms);
  }
  // Rebuild only what the player knew at this point. No loot,
  // hostile brains, world clock or random source are consulted.
  function chart(r, ms) {
    const q = r.survey;
    const t = Trail.make(r.zone, q.seed);
    if (q.night) t.night = K.create(t, q.night[0]);
    let index = -1;
    for (const [when, code, id] of q.events) {
      if (when > ms) break;
      index++;
      const room = t.rooms[id];
      if (code === codes.arrive) Trail.reveal(t, room);
      else if (code === codes.clear) {
        room.cleared = true;
        if (room.kind === "light") t.lamps++;
      } else if (t.night && code === quiet) t.night.state = "quiet";
      else if (t.night && code === encounter) t.night.room = id;
    }
    return { t, index };
  }
  // Join nearby measurements only when a straight step stays on
  // the floor. Never infer a shortcut over a void after thinning.
  function strokes(t, steps, field) {
    return steps.map((f, i) => {
      const a = steps[i - 1]?.[field],
        b = f[field];
      return !!(
        a &&
        b &&
        Math.hypot(a.x - b.x, a.z - b.z) < Trail.span &&
        Trail.inside(t, a.x, a.z) &&
        Trail.line(t, a, b)
      );
    });
  }

  function matching(a, b) {
    return (
      b.zone === a.zone &&
      a.tier === b.tier &&
      a.mode === b.mode &&
      a.hunt?.[1] === b.hunt?.[1] &&
      a.tour?.[0] === b.tour?.[0] &&
      !!a.wall?.winter === !!b.wall?.winter &&
      a.night?.[0] === b.night?.[0] &&
      !!a.survey?.night === !!b.survey?.night
    );
  }
  return { codes, note, receipt, valid, read, ticks, capacity, matching, trophy, chart, strokes, locate };
})();
if (typeof module !== "undefined") module.exports = FrostWakeLog;
