"use strict";
// Combat history is a small numerical receipt. No actors, DOM text,
// inventories, replayable drops or random draws belong in a receipt.
const FrostJournal = (() => {
  const gear = typeof module !== "undefined" ? require("./arsenal") : FrostArsenal;
  const cargo = typeof module !== "undefined" ? require("./crates") : FrostCrates;
  const log = typeof module !== "undefined" ? require("./wake-log") : FrostWakeLog;
  const convoy = typeof module !== "undefined" ? require("./winter-log") : FrostWinterLog;
  const pace = typeof module !== "undefined" ? require("./pacesetter") : FrostPacesetter;
  const orders = typeof module !== "undefined" ? require("./order-log") : FrostOrderLog;
  const limit = 6,
    capacity = 40;
  const counters = [
    "hits",
    "crits",
    "peak",
    "blocked",
    "absorbed",
    "healed",
    "chips",
    "fatigueBreaks",
    "gaps",
    "binds",
    "counters",
    "returns",
    "draws",
    "shieldsBroken",
    "bashes",
    "bankShots",
    "bankHits",
    "flanks",
    "ambushes",
    "stray",
    "quenches",
    "conducted",
    "beastDamage",
    "released",
    "slips",
  ];
  const extra = [
    "zone",
    "mode",
    "tier",
    "result",
    "level",
    "crest",
    "grip",
    "band",
    "attack",
    "armor",
    "life",
    "crit",
    "ms",
    "kills",
    "gear",
    "gold",
    "core",
    "wax",
    "breaks",
    "parries",
    "clashes",
    "walls",
    "cargo",
    "sealed",
    "aid",
    "last",
    "school",
  ];
  const names = [...counters, ...extra];
  const bound = { crest: 3, zone: 8, mode: 14, result: 2, grip: 6, band: 5, crit: 1000, school: 3 };
  const num = (n, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= 0 && n <= max;
  const size = (a, n) => Array.isArray(a) && a.length === n;
  const positive = (v) =>
    Number.isFinite(v) ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.round(v))) : 0;
  const sum = (a) => a[0] + a[1] + a[2] + a[3];
  const total = (r) => sum(r.dealt);
  const dps = (r) => Math.round((1000 * total(r)) / Math.max(10, r.ms));
  const loss = (r) => sum(r.wounds);
  const hp = (g) =>
    g.h.hp > 0 ? Math.min(100, Math.max(1, Math.round((100 * g.h.hp) / Math.max(1, g.attributes.hp)))) : 0;
  const grip = (g) => g.s.equip[0].imprint?.skin ?? 0;
  const initial = () => /** @type {ReturnType<typeof receipt>[]} */ ([]);
  const pointLimit = 16;
  function newGuard() {
    return {
      full: 0,
      held: 0,
      raised: 0,
      effort: 0,
      hits: 0,
      strikes: /** @type {number[][]} */ ([]),
    };
  }
  // Board-local metres become signed millimetres. No pose is inferred
  // from an angle-only defence, nor from passive block on the armour.
  // A strike just left of centre can round to -0. JSON stores it as
  // 0, so record the canonical millimetre on first contact as well.
  const millimetres = (m) => Math.round(m * 1000) || 0;
  function deflect(g, injury) {
    if (g.town || g.practice) return;
    const b = g.art.block;
    if (!b) return;
    const q = g.trace.guard;
    q.full++;
    const p = b.stop;
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
    const style = b.strong ? 0 : !b.endure ? 1 : b.exhausted ? 3 : 2;
    const source = b.ram ? 6 : b.round ? 5 : b.pincer ? 4 : b.bite ? 3 : b.plume ? 2 : b.missile ? 1 : 0;
    q.hits++;
    if (q.strikes.length === pointLimit) q.strikes.shift();
    q.strikes.push([
      positive(1000 * g.time),
      p.skin ?? b.shield,
      gear.edging.worn(g),
      millimetres(p.x),
      millimetres(p.y),
      p.edging ? 2 : p.rim ? 1 : 0,
      style,
      source,
      positive(10 * (b.paid || 0)),
      positive(100 * (b.speed || 0)),
      p.high ? 1 : 0,
      positive(injury),
    ]);
  }
  function readPoint([ms, skin, edge, x, y, area, style, source, paid, speed, raised, harm]) {
    return { ms, skin, edge, x, y, area, style, source, paid, speed, raised, harm };
  }
  function guardRecord(g) {
    const q = g.trace.guard,
      t = g.tally;
    return {
      full: q.full,
      held: positive(1000 * q.held),
      raised: positive(1000 * q.raised),
      effort: positive(10 * q.effort),
      steady: t.braces,
      tired: t.exhausted,
      hits: q.hits,
      strikes: q.strikes.map((a) => a.slice()),
    };
  }
  // A compact three-slot return. Old records carry no ammunition field.
  // A fitted pattern may change after returning, so never read live stock.
  function boltRecord(v) {
    if (v.kind !== 0) return null;
    const f = v.fire;
    return [
      v.ammo,
      f.shots,
      f.strikes - f.through,
      f.through,
      positive(f.damage),
      f.ties,
      positive(f.held * 1000),
      positive(f.denied * 1000),
    ];
  }
  function validBolts(w) {
    if (w.bolts === undefined) return true;
    if (!size(w.bolts, 3)) return false;
    let shots = 0,
      damage = 0;
    for (let i = 0; i < 3; i++) {
      const [kind, tier] = w.gates[i];
      const a = w.bolts[i];
      if (kind !== 0) {
        if (a !== null) return false;
        continue;
      }
      if (!size(a, 8) || !a.every((x) => num(x))) return false;
      const [id, n, hits, extra, dealt, ties, held, denied] = a;
      if (
        id > 2 ||
        hits > n ||
        extra > (id === 1 ? hits * 2 : 0) ||
        ties > (id === 2 ? hits : 0) ||
        (!hits && dealt) ||
        held > ties * (1756 + 128 * (tier - 1)) ||
        denied > 3 * held + Number(held > 0)
      )
        return false;
      shots += n;
      damage += dealt;
    }
    return shots <= w.shots && damage <= w.damage;
  }
  function wallRecord(g) {
    const s=g.siege;
    return {
      stops: s.stops,
      shots: s.shots,
      damage: positive(s.damage),
      repairs: positive(s.repairs),
      uses: s.uses,
      gates: s.gates.map((v) => [v.kind, v.tier, positive(v.hp), v.max]),
      bolts: s.gates.map(boltRecord),
      ...(s.relief ? {winter:convoy.receipt(g)} : {}),
    };
  }
  function validWall(w,win) {
    return (
      w &&
      typeof w === "object" &&
      Object.keys(w).length === (w.bolts === undefined ? 6 : 7) + Number(w.winter!==undefined) &&
      [w.stops, w.shots, w.damage, w.repairs, w.uses].every((n) => num(n)) &&
      size(w.gates, 3) &&
      w.gates.every(
        (a) =>
          size(a, 4) && num(a[0], 3) && num(a[1], 4) && a[1] > 0 && num(a[3]) && a[3] > 0 && num(a[2], a[3]),
      ) &&
      validBolts(w) && (w.winter===undefined || (w.bolts!==undefined && convoy.valid(w,win)))
    );
  }
  function validGuard(r) {
    const q = r.guard;
    if (
      !q ||
      typeof q !== "object" ||
      Object.keys(q).length !== 8 ||
      !num(q.full, r.blocked) ||
      !num(q.held, r.ms) ||
      !num(q.raised, q.held) ||
      !num(q.effort) ||
      !num(q.steady, q.full) ||
      !num(q.tired) ||
      !num(q.hits, q.full) ||
      !size(q.strikes, Math.min(q.hits, pointLimit))
    )
      return false;
    let last = -1,
      steady = 0,
      tired = 0,
      parried = 0,
      extra = 0;
    for (const row of q.strikes) {
      if (!size(row, 12)) return false;
      const p = readPoint(row);
      if (
        !num(p.ms, r.ms) ||
        p.ms < last ||
        !num(p.skin, 2) ||
        !gear.edging.valid(p.edge) ||
        !Number.isInteger(p.x) ||
        Math.abs(p.x) > 610 ||
        !Number.isInteger(p.y) ||
        Math.abs(p.y) > 840 ||
        !num(p.area, 2) ||
        (p.area === 2 && !p.edge) ||
        !num(p.style, 3) ||
        !num(p.source, 6) ||
        !num(p.paid) ||
        !num(p.speed, 860) ||
        !num(p.raised, 1) ||
        !num(p.harm) ||
        (p.style < 2 && (p.paid || p.speed)) ||
        (p.style === 0 && p.harm)
      )
        return false;
      last = p.ms;
      if (p.style === 0) parried++;
      if (p.style >= 2) steady++;
      if (p.style === 3) tired++;
      if (p.area === 2) extra++;
    }
    return parried <= r.parries && steady <= q.steady && tired <= q.tired && extra <= (r.edging?.[1] ?? 0);
  }
  function validPact(p, r) {
    return (
      size(p, 6) &&
      num(p[0], 3) &&
      num(p[1], 5) &&
      p[1] > 0 &&
      num(p[2], 1) &&
      num(p[3]) &&
      num(p[4], r.hits) &&
      num(p[5], r.absorbed) &&
      (!p[5] || p[0] === 3)
    );
  }

  // One receipt per expedition. Only the opening fit is comparable to
  // the other twelve slots. All shafts count even after a weapon swap.
  const newArrows = () => ({ shots: 0, connected: 0, bodies: 0, stopped: 0, multi: 0, best: 0 });
  function endpoints(q) {
    return [q.shots, q.connected, q.bodies, q.stopped, q.multi, q.best];
  }
  function validArrows(r) {
    const row = r.arrows;
    if (!size(row, 7) || !row.every((n) => num(n))) return false;
    const [head, shots, connected, bodies, stopped, multi, best] = row;
    const total = bodies + stopped;
    if (
      !gear.fletching.valid(head) ||
      (r.grip !== 3 && (head || !shots)) ||
      !num(total) ||
      bodies > r.hits ||
      stopped > connected ||
      connected > shots ||
      multi > connected ||
      best > 5
    )
      return false;
    if (!connected) return !total && !best;
    if (!multi) return best === 1 && total === connected;
    // All but 'multi' shots end on first contact. At least one of
    // the multi-hit shafts attained the claimed record.
    const extra = total - connected;
    return best >= 2 && extra >= multi + best - 2 && extra <= multi * (best - 1);
  }
  function arrowStats(q) {
    if (!q) return [];
    const [shots, connected, bodies, stopped, multi, best] = Array.isArray(q) ? q.slice(1) : endpoints(q);
    if (!shots) return [];
    return [
      ["命中箭 / 离弦", connected + " / " + shots],
      ["中身 / 遭盾截停", bodies + " / " + stopped],
      ["一箭多敌", multi + " 支"],
      ["单箭最多", best + " 个目标"],
    ];
  }
  const begin = () => ({
    arrows: newArrows(),
    guard: newGuard(),
    delta: 500,
    next: 0,
    frames: /** @type {number[][]} */ ([]),
    start: /** @type {null|ReturnType<typeof loadout>} */ (null),
    last: 0,
    school: 0,
  });
  // Opening appearance and key attributes for all twelve slots. The
  // record omits names, instance keys, stack ownership and rolled modifiers.
  function equipment(items) {
    return items.map((piece) => {
      const m = gear.profile(piece);
      return [
        piece.tier,
        m.skin,
        m.dye,
        m.polish || 0,
        piece.plus,
        piece.base + piece.plus * 3,
        m.family,
        gear.word(m) + 1,
        m.holes,
        m.stones.length,
      ];
    });
  }
  function outfit(row, i) {
    return (
      size(row, 10) &&
      row.every((n) => num(n)) &&
      row[0] <= 3 &&
      row[1] < gear.names[i].length &&
      row[2] < gear.dyes.length &&
      row[3] < gear.surface(i).length &&
      row[4] <= 20 &&
      row[5] <= 100060 &&
      row[6] < gear.sets.length &&
      row[7] <= gear.words.length &&
      row[8] <= 3 &&
      row[9] <= row[8]
    );
  }
  function loadout(g) {
    const a = g.attributes;
    return {
      level: g.s.level,
      suit: equipment(g.s.equip),
      ...(g.pet ? { pact: [g.pet.id, g.pet.rank, Number(g.pet.auto)] } : {}),
      crest: g.s.tide.crest ? 1 + g.s.tide.style : 0,
      grip: grip(g),
      ...(grip(g) === 3 ? { arrows: [a.head ?? 0] } : {}),
      ...(a.edging ? { edging: [a.edging, 0] } : {}),
      band: g.s.equip[0].imprint?.weight ?? 5,
      attack: positive(a.attack),
      armor: positive(a.armor),
      life: positive(a.hp),
      crit: positive(1000 * a.crit),
    };
  }
  // Cumulative totals prevent lost damage when adjoining samples merge.
  // Keep the newest endpoint of each pair. A 40-minute fight costs the
  // same space as a 20-second one. Sample against simulation time only.
  function mark(g, end = false) {
    if (g.town || g.practice || (!end && g.result)) return;
    const b = g.trace;
    if (!b.start) b.start = loadout(g);
    const ms = positive(g.time * 1000);
    if (g.trail) log.note(g, ms, end);
    if (g.moot) pace.note(g, end);
    if (!end && ms < b.next) return;
    const t = g.tally;
    const row = [ms, hp(g), positive(sum(t.dealt)), positive(sum(t.wounds)), g.breaks, t.gaps, grip(g)];
    const a = b.frames;
    const old = a[a.length - 1];
    if (old && ms === old[0]) {
      a[a.length - 1] = row;
      return;
    }
    if (!end && ms === 0) {
      b.next = b.delta;
      return;
    }
    if (a.length === capacity) {
      for (let i = 0; i < a.length / 2; i++) a[i] = a[2 * i + 1];
      a.length /= 2;
      b.delta *= 2;
    }
    a.push(row);
    b.next = (Math.floor(ms / b.delta) + 1) * b.delta;
  }
  // Keep launch settings and ordered picks. The tail contains at most
  // three [art, trigger count] pairs. Tide crossings add three fixed
  // counters to a cape receipt. A defeat may precede any draft.
  function huntRecord(g) {
    const m = g.moot;
    return [
      // The upper school bit announces one trailing relay count.
      // A fight with no lift has its original byte representation.
      m.standard+(m.relays?3:0), Number(m.hard), m.score.reduce((v, on, i) => v | (Number(on) << i), 0),
      m.marks, m.casts, m.recalls, m.damage, m.heals, m.shielded, m.aid,
      m.order + 1, Number(m.lace), g.gale?.breaks || 0,
      ...m.learned.flatMap((id) => [id, m.effects[id]]),
      ...(g.gale?.waves ? [g.gale.waves, g.gale.splits, g.gale.sheltered] : []),
      ...(m.relays?[m.relays]:[]),
    ].map(positive);
  }
  function readHunt(a) {
    const moved=a[0]>=3;
    const relays=moved?a.at(-1):0;
    if(moved)a=a.slice(0,-1);
    const [school, hard, mask, marks, casts, recalls, damage, heals, absorbed, aid, order, lace, breaks] = a;
    const standard=school-(moved?3:0);
    const picks = [];
    const tide = a.length >= 20;
    const [waves, splits, sheltered] = tide ? a.slice(-3) : [0,0,0];
    for (let i = 13; i < a.length - (tide ? 3 : 0); i += 2) picks.push({ id: a[i], times: a[i + 1] });
    const flags = [1, 2, 4].filter((bit) => mask & bit).length;
    return { standard, hard, mask, marks, casts, recalls, damage, heals, absorbed,
      aid, order:order - 1, lace, breaks, flags, picks, waves, splits, sheltered, relays };
  }
  function validHunt(r) {
    const a = r.hunt;
    if (!Array.isArray(a) || a.length>23 || !Array.from(a).every((n) => num(n)))return false;
    const base=a.length-Number(a[0]>=3);
    if(![13,15,17,19,20,22].includes(base))return false;
    const m = readHunt(a), cape = r.mode === 14;
    const ids = m.picks.map((pick) => pick.id);
    return m.standard < 3 && m.mask < 8 && m.hard <= (cape ? 0 : 1) && m.lace < 2 &&
      m.relays<=m.casts && (a[0]<3||m.relays>0) &&
      m.recalls <= m.casts && m.order < 3 && m.aid <= Math.min(m.casts, m.order < 0 ? 0 : cape ? 1 : 3) &&
      (cape ? m.breaks >= m.flags && !!m.flags === !!m.breaks : !m.breaks) &&
      (base < 20 || (cape && m.waves > 0 && m.waves <= (r.tier - 1) * 2 &&
        m.sheltered <= m.splits && m.splits <= m.waves && (!m.splits || m.casts > 0))) &&
      m.marks <= (r.result ? m.flags + (cape ? 1 + r.tier : 1 + m.hard) : 0) &&
      (ids.length >= 2 || (!cape && !r.result)) &&
      ids.every((id) => id < 12) && ids.length === new Set(ids).size;
  }
  function receipt(g, win) {
    mark(g, true);
    const t = g.tally,
      b = g.trace;
    const order = orders.receipt(g);
    const stacks = cargo.stacks(g).filter((q) => !q.hp);
    const r = {
      ...b.start,
      zone: g.zone,
      mode: g.gale ? 14 : g.moot ? 13 : g.raid ? 12 : g.abbey ? 11 : g.prism ? 10 : g.boarding ? 9 : g.vigil ? 8 : g.caravan ? 7 : g.finale ? 6 : g.delve ? 5 : g.wreck ? 4 : g.siege ? 3 : g.leg ? 2 : g.trail ? 1 : 0,
      tier: g.leg?.depth ?? g.rank,
      result: win ? 1 : g.delve?.left ? 2 : 0,
      ms: b.frames.at(-1)[0],
      kills: positive(g.summary.kills),
      gear: positive(g.summary.gear),
      gold: positive(g.summary.gold),
      core: positive(g.summary.core),
      wax: g.delve?.banked || 0,
      breaks: g.breaks,
      parries: g.art.parried,
      clashes: g.kinetics.clashes,
      walls: g.kinetics.walls,
      cargo: stacks.length,
      sealed: stacks.filter((q) => q.sealed).length,
      aid: g.support.runs.reduce((n, m) => n + m, 0),
      last: b.last,
      school: b.school,
      dealt: t.dealt.map(positive),
      wounds: t.wounds.map(positive),
      frames: b.frames.map((row) => row.slice()),
      guard: guardRecord(g),
      ...(order ? { orders: order } : {}),
      ...(g.trail ? { survey: log.receipt(g) } : {}),
      ...(g.siege ? { wall: wallRecord(g) } : {}),
      ...(g.moot ? { hunt: huntRecord(g), pace: pace.receipt(g) } : {}),
      ...(g.moot?.tour ? {tour:[g.moot.tour.leg, g.moot.tour.lights, Number(!!g.moot.tour.echo)]} : {}),
      ...(g.raid ? { raid: [
        g.raid.at, g.raid.door.hp, g.raid.door.max, g.raid.lost, g.raid.tripped, g.raid.paid[0],
        g.raid.paid[1], g.raid.parries, g.raid.reward, g.raid.fell.length,
        ...g.raid.hand, g.raid.watch.shots, g.raid.watch.hits, g.raid.watch.damage,
        g.raid.watch.blocks, g.raid.watch.saved
      ].map(positive) } : {}),
      ...(g.abbey ? { abbey: [
        g.abbey.board, g.abbey.mask, g.abbey.order.length ? g.abbey.order[0] + 1 : 0,
        positive(g.abbey.parries), g.abbey.deflected, positive(g.abbey.tumbles), positive(g.abbey.hits),
      ] } : {}),
      ...(g.prism ? {prism:[g.prism.copies,g.prism.returned,g.prism.missed,
        g.prism.parries,g.prism.turnedDamage,g.prism.mask].map(positive)} : {}),
      ...(g.boarding ? {deck:[g.boarding.parries,g.boarding.crossfire,g.boarding.snags,
        g.boarding.disarms,g.boarding.rebounds,g.boarding.turned,g.boarding.escaped,g.boarding.rushes].map(positive)} : {}),
      ...(g.vigil ? {night:[g.vigil.chapter,positive(g.vigil.swept),positive(g.vigil.calls),
        positive(g.vigil.reveals),positive(g.vigil.strings?.count),positive(g.vigil.embers?.repels)]} : {}),
    };
    // Body fittings cannot be exchanged outside town. Keep the two
    // extra numbers together so older receipts remain byte-for-byte valid.
    if (r.pact) r.pact = [...r.pact, positive(t.beastCasts), positive(t.beastHits), positive(t.beastGuard)];
    const id = gear.lining.worn(g);
    // Arm changes mid-run can introduce a fitting even if the opening
    // shield was bare. Count all contacts but retain the opening cut.
    if (r.arrows || b.arrows.shots) r.arrows = [r.arrows?.[0] ?? 0, ...endpoints(b.arrows)];
    if (r.edging || t.rimHits) r.edging = [r.edging?.[0] ?? 0, positive(t.rimHits)];
    if (id) Object.assign(r, { padding: [id, positive(t.cushioned)] });
    for (const name of counters) r[name] = positive(t[name]);
    return r;
  }
  function record(g, win) {
    if (g.town || g.practice) return;
    const r = receipt(g, win);
    // An out-of-contract host stat should not invalidate a working save.
    if (!wellFormed(r)) return;
    const history = g.s.fights;
    history.unshift(r);
    if (history.length > limit) history.length = limit;
  }
  function raidCrew(a) {
    if(size(a,10))return true;
    if(!size(a,18))return false;
    const [bows,carpenters,shields,shots,hits,damage,blocks,saved]=a.slice(10);
    const guards=bows+carpenters+shields;
    const door=a[2]-4*Math.min(4,guards);
    return guards<=6&&[100,118,136].includes(door)&&
      (!shots||bows>0)&&hits<=shots&&!!hits===!!damage&&hits<=damage&&
      (!blocks||shields>0)&&!!blocks===!!saved&&blocks<=saved&&blocks<=a[3]&&
      a[3]<=a[2]-a[1]+(28+3*Math.min(2,carpenters))*(a[5]+a[6]);
  }
  function wellFormed(r) {
    if (
      !r ||
      typeof r !== "object" ||
      Object.keys(r).length !==
        names.length +
          4 +
          ["padding", "edging", "guard", "pact", "wall", "arrows", "night", "deck", "prism", "survey", "abbey", "raid", "hunt", "pace", "tour", "orders"].filter((key) => r[key] !== undefined)
            .length ||
      (r.orders !== undefined && !orders.valid(r.orders,r.mode,r.ms)) ||
      (r.guard !== undefined && (!validGuard(r) || (r.mode === 3) !== (r.wall !== undefined))) ||
      (r.pact !== undefined && (!r.guard || !validPact(r.pact, r))) ||
      (r.arrows !== undefined && (!r.guard || !validArrows(r))) ||
      (r.wall !== undefined && (!r.guard || !validWall(r.wall,r.result===1))) ||
      ((r.hunt !== undefined) !== (r.mode === 13 || r.mode === 14)) ||
      (r.hunt !== undefined && !validHunt(r)) ||
      (r.pace !== undefined && !pace.valid(r)) ||
      (r.tour !== undefined && (!r.hunt || !r.pace || r.tier > 3 ||
        !Array.isArray(r.tour) || r.tour.length !== 3 ||
        Array.from(r.tour).some(n=>!num(n)||n>3) || r.tour[2]>1 ||
        (r.tour[0]===3)!==(r.mode===14) ||
        r.hunt[1]!==Number(r.tour[0]<3 && (r.tier===3 || (r.tier===2 && r.tour[0]===2))))) ||
      ((r.raid !== undefined) !== (r.mode === 12)) ||
      (r.raid !== undefined && (!raidCrew(r.raid) || !r.raid.every(n=>num(n)) ||
        r.raid[0]>=221 || r.raid[1]>r.raid[2] || r.raid[2]<100 || r.raid[2]>152 ||
        (r.result===1 && !r.raid[1]) || r.raid[3]<r.raid[2]-r.raid[1] ||
        r.raid[3]>r.raid[2]-r.raid[1]+34*(r.raid[5]+r.raid[6]) ||
        r.raid[4]>3 || r.raid[5]+r.raid[6]>2 || r.raid[7]>r.parries ||
        r.raid[8]>2 || r.raid[9]>[8,10,12][r.zone] ||
        (r.result===1 ? r.raid[9]!==r.kills || r.raid[9]!==[8,10,12][r.zone] : !!r.kills))) ||
      ((r.abbey !== undefined) !== (r.mode === 11)) ||
      (r.abbey !== undefined && (!size(r.abbey, 7) || !r.abbey.every((n) => num(n)) ||
        r.abbey[0] > 3 || r.abbey[1] > 7 || r.abbey[2] > 3 ||
        (!!r.abbey[1] !== !!r.abbey[2]) ||
        (r.abbey[1] && !(r.abbey[1] & (1 << (r.abbey[2] - 1)))) ||
        r.abbey[3] > r.parries || r.abbey[4] > r.abbey[3] ||
        r.abbey[4] > [1, 2, 4].filter((b) => b & r.abbey[1]).length)) ||
      ((r.prism!==undefined)!==(r.mode===10)) ||
      (r.prism!==undefined&&(!size(r.prism,6)||!r.prism.every(n=>num(n))||
        r.prism[1]+r.prism[2]>r.prism[0]||r.prism[3]>r.parries||r.prism[5]>7||
        (!r.prism[1]&&r.prism[4])||[1,2,4].filter(b=>r.prism[5]&b).length!==r.prism[1])) ||
      ((r.deck!==undefined)!==(r.mode===9)) ||
      (r.deck!==undefined&&(!size(r.deck,8)||!r.deck.every(n=>num(n))||r.deck[5]>r.deck[4])) ||
      ((r.night!==undefined)!==(r.mode===8)) ||
      (r.night!==undefined&&(!size(r.night,6)||!r.night.every(n=>num(n))||r.night[0]>2||
        r.night[2]>r.night[1]||r.night[3]>(r.night[0]===1?r.tier+1:0)||
        r.night[4]>(r.night[0]===2?3:0)||r.tier===1&&r.night[5])) ||
      (r.edging !== undefined &&
        (!size(r.edging, 2) ||
          !gear.edging.valid(r.edging[0]) ||
          !num(r.edging[1], r.blocked) ||
          !(r.edging[0] || r.edging[1]))) ||
      (r.padding !== undefined &&
        (!size(r.padding, 2) || !gear.lining.valid(r.padding[0]) || !r.padding[0] || !num(r.padding[1]))) ||
      !names.every((k) => num(r[k], bound[k]))
    )
      return false;
    if (
      !r.tier ||
      !r.level ||
      !r.life ||
      r.crits > r.hits ||
      r.fatigueBreaks > r.chips ||
      r.sealed > r.cargo ||
      r.gaps > r.hits
    )
      return false;
    if (
      r.zone > [4, 2, 4, 5, 6, 2, 7, 2, 8, 2, 2, 2, 2, 2, 2][r.mode] ||
      (r.mode === 3 && r.zone !== 5) ||
      (r.mode === 4 && r.zone !== 6) ||
      (r.mode === 6 && (r.zone !== 7 || r.tier > 3)) ||
      (r.mode === 7 && r.tier > 3) ||
      (r.mode === 8 && (r.tier > 3 || r.zone !== 8)) ||
      ((r.mode === 9 || r.mode === 10 || r.mode === 14) && (r.tier > 3 || r.zone !== 2)) ||
      ((r.mode === 11 || r.mode === 12) && r.tier !== r.zone + 1) ||
      (r.result === 2 && r.mode !== 5)
    )
      return false;
    if (!size(r.suit, gear.names.length) || !r.suit.every(outfit) || r.suit[0][1] !== r.grip) return false;
    if (
      !size(r.dealt, 4) ||
      !size(r.wounds, 4) ||
      !r.dealt.every((n) => num(n)) ||
      !r.wounds.every((n) => num(n))
    )
      return false;
    if (!Array.isArray(r.frames) || !r.frames.length || r.frames.length > capacity) return false;
    let prev = [-1, 0, 0, 0, 0, 0, 0];
    for (const a of r.frames) {
      if (!size(a, 7) || !a.every((n) => num(n)) || a[1] > 100 || a[6] > 6 || a[0] <= prev[0]) return false;
      for (let j = 2; j <= 5; j++) if (a[j] < prev[j]) return false;
      prev = a;
    }
    return (
      (r.survey === undefined || log.valid(r, gear)) &&
      prev[0] === r.ms &&
      prev[2] === total(r) &&
      prev[3] === loss(r) &&
      prev[4] === r.breaks &&
      prev[5] === r.gaps
    );
  }
  const valid = (list) => Array.isArray(list) && list.length <= limit && list.every(wellFormed);
  function similar(list, index) {
    const a = list[index];
    if (!a) return -1;
    return list.findIndex((b, i) => i > index && log.matching(a, b));
  }
  function slice(r, i) {
    const a = r.frames[i],
      prev = r.frames[i - 1] ?? [0, 100, 0, 0, 0, 0, r.grip];
    if (!a) return null;
    return {
      start: prev[0],
      end: a[0],
      hp: a[1],
      dealt: a[2] - prev[2],
      wounds: a[3] - prev[3],
      breaks: a[4] - prev[4],
      gaps: a[5] - prev[5],
      grip: a[6],
    };
  }
  return {
    limit,
    capacity,
    equipment,
    arrowStats,
    pointLimit,
    deflect,
    readPoint,
    readHunt,
    initial,
    begin,
    mark,
    record,
    total,
    loss,
    dps,
    valid,
    similar,
    slice,
  };
})();
if (typeof module !== "undefined") module.exports = FrostJournal;
