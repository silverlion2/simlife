"use strict";
// Bookmarks on physical gear survive swaps, reforging and sorting. The bits
// carry no item value. A plan can never recreate a sword or duplicate a rune.
const FrostKits = (() => {
  const T = typeof module !== "undefined" ? require("./talismans") : FrostTalismans;
  const arms = typeof module !== "undefined" ? require("./heraldry") : FrostHeraldry;
  const A = typeof module !== "undefined" ? require("./arsenal") : FrostArsenal;
  const H = typeof module !== "undefined" ? require("./heritage") : FrostHeritage;
  const L = typeof module !== "undefined" ? require("./lattice") : FrostLattice;
  const W = typeof module !== "undefined" ? require("./bastion") : FrostBastion;
  const D = typeof module !== "undefined" ? require("./fencing") : FrostFencing;
  const wardrobe = typeof module !== "undefined" ? require("./livery") : FrostLivery;
  const likeness = typeof module !== "undefined" ? require("./likeness") : FrostLikeness;
  // The desktop build loads gadgets just after kits. Resolve this at use
  // time, once the workshop and the rest of the save schema are available.
  const instruments = () => (typeof module !== "undefined" ? require("./gadgets") : FrostGadgets);
  const count = 3,
    capacity = 72,
    carry = 36;
  const initial = () => ({ version: 1, plans: Array(count).fill(null), chest: /** @type {any[]} */ ([]) });
  const ok = (n, m) => Number.isInteger(n) && n >= 0 && n <= m;
  const slot = (i) => ok(i, count - 1);
  const nameOK = (v) =>
    typeof v === "string" && v === v.trim() && /^[\u3400-\u9fffA-Za-z0-9 ·_-]{1,12}$/u.test(v);
  const all = (s) => [...s.equip, ...s.bag, ...s.kits.chest];
  const member = (item, i) => !!(item.kit & (1 << i));
  const list = (a, len, rule) => Array.isArray(a) && a.length === len && a.every(rule);
  // Missing on old plans and before the first delivery means "leave my
  // belt alone". An intentionally empty hook is recorded as [-1, 0].
  function patternOK(s, q) {
    if (!Array.isArray(q) || q.length !== 2 || !ok(q[1], 1)) return false;
    const G = instruments();
    if (!G.valid(s)) return false;
    const [id, style] = q;
    if (id === -1) return style === 0 && s.gadgets.level.some(Boolean);
    return ok(id, G.types.length - 1) && s.gadgets.level[id] > style;
  }
  function changesGadget(s, pattern) {
    if (!pattern) return false;
    const [id, style] = pattern;
    return s.gadgets.active !== id || (id >= 0 && s.gadgets.style[id] !== style);
  }
  // Adjustments belong to a physical part. Pages record a position only
  // after that part has been fitted and paid for. No slot-wide defaults.
  const fittings = {
    0: [
      { key: "weight", name: "配重", labels: A.stations },
      { key: "head", name: "箭镞", labels: A.fletching.styles.map((q) => q.name) },
    ],
    1: [{ key: "lining", name: "护衬", labels: A.lining.patterns.map((q) => q.name) }],
    3: [{ key: "sole", name: "靴底", labels: A.traction.plates.map((q) => q.name) }],
    6: [{ key: "spring", name: "腕簧", labels: A.spring.patterns.map((q) => q.name) }],
    9: [{ key: "edging", name: "盾缘", labels: A.edging.patterns.map((q) => q.name) }],
  };
  const adjustable = Object.keys(fittings).map(Number);
  function installed(piece, skin, control) {
    const m = piece.imprint;
    const { key, labels } = control;
    return (
      m?.forged === true &&
      Object.hasOwn(m, key) &&
      ok(m[key], labels.length - 1) &&
      (key !== "head" || skin === 3)
    );
  }
  function capture(piece, skin) {
    const controls = fittings[piece.slot]?.filter((control) => installed(piece, skin, control));
    if (!controls?.length) return null;
    return Object.fromEntries(controls.map(({ key }) => [key, piece.imprint[key]]));
  }
  function rowOK(piece, plan, row) {
    if (!row || typeof row !== "object" || Array.isArray(row) || !plan) return false;
    const controls = fittings[piece.slot];
    const entries = Object.entries(row);
    if (
      !controls ||
      !entries.length ||
      entries.length > controls.length ||
      Reflect.ownKeys(row).length !== entries.length
    )
      return false;
    const skin = plan.looks?.[piece.slot]?.[0];
    if (!ok(skin, A.names[piece.slot].length - 1)) return false;
    return entries.every(([key, value]) => {
      const control = controls.find((q) => q.key === key);
      return control && installed(piece, skin, control) && ok(value, control.labels.length - 1);
    });
  }
  function tuningOK(piece, plans) {
    const rows = piece.tuning;
    if (rows === undefined) return true;
    if (!Array.isArray(rows) || rows.length !== count || Reflect.ownKeys(rows).length !== count + 1)
      return false;
    let present = false;
    for (let i = 0; i < count; i++) {
      if (!Object.hasOwn(rows, i)) return false;
      if (rows[i] === null) continue;
      if (!member(piece, i) || !rowOK(piece, plans[i], rows[i])) return false;
      present = true;
    }
    return present;
  }
  function editable(piece) {
    if (!Object.isExtensible(piece)) return false;
    return ["kit", "tuning"].every((key) => {
      const d = Object.getOwnPropertyDescriptor(piece, key);
      return !d || (d.configurable && d.writable);
    });
  }
  // Use immutable edits so a shared array cannot rewrite a second owner,
  // and remove the optional field when its final page is forgotten.
  function tune(piece, i, row) {
    if (!row && !piece.tuning) return;
    const rows = piece.tuning?.slice() || Array(count).fill(null);
    rows[i] = row;
    if (rows.some(Boolean)) piece.tuning = rows;
    else delete piece.tuning;
  }
  function settings(piece, row = capture(piece, piece.imprint?.skin)) {
    if (!row) return [];
    return fittings[piece.slot]
      .filter(({ key }) => Object.hasOwn(row, key))
      .map(({ key, name, labels }) => ({
        key,
        name,
        slot: piece.slot,
        from: labels[piece.imprint[key]],
        to: labels[row[key]],
        change: piece.imprint[key] !== row[key],
      }));
  }

  function planOK(s, p) {
    return (
      !!p &&
      p.tuning === undefined &&
      nameOK(p.name) &&
      list(
        p.looks,
        A.slots.length,
        (v, i) =>
          list(v, 2, (n) => Number.isInteger(n)) &&
          ok(v[0], A.names[i].length - 1) &&
          ok(v[1], A.dyes.length - 1),
      ) &&
      (p.polish === undefined || list(p.polish, A.slots.length, (n) => ok(n, A.surface(0).length - 1))) &&
      list(p.training, 4, (n) => ok(n, 198)) &&
      p.training.reduce((n, v) => n + v, 0) <= (s.level - 1) * 2 &&
      list(p.talents, 4, (n) => ok(n, 8)) &&
      D.valid(p) &&
      D.refund(p) <= s.points + D.refund(s) &&
      (p.sigil === -1 || (ok(p.sigil, 3) && (p.sigil === 3 ? s.tide.kills > 0 : s.wins[p.sigil] > 0))) &&
      (p.poses === undefined || !!L.grid(s.lattice.ranks, p.poses)) &&
      ((p.badges === undefined && p.patina === undefined) || W.wearable(s.bastion, p.badges, p.patina)) &&
      (p.device === undefined || arms.valid(p.device)) &&
      (p.talisman === undefined || T.allowed(s, p.talisman)) &&
      (p.gadget === undefined || patternOK(s, p.gadget)) &&
      (p.seals === undefined || H.choices(p.seals)) &&
      (p.bond === undefined ||
        (p.bond &&
          typeof p.bond.auto === "boolean" &&
          (p.bond.active === -1 || (ok(p.bond.active, 3) && s.quarry.rank[p.bond.active] > 0)))) &&
      ok(p.style, 2)
    );
  }
  function valid(s, item) {
    const k = s.kits;
    if (
      !k ||
      k.version !== 1 ||
      !wardrobe.valid(s) ||
      !likeness.valid(s) ||
      !list(k.plans, count, (p) => p === null || planOK(s, p)) ||
      !Array.isArray(k.chest) ||
      k.chest.length > capacity ||
      !k.chest.every(item)
    )
      return false;
    // An empty plan owns no item. An occupied one owns exactly one
    // item per body slot across the three containers.
    const flags = k.plans.reduce((n, p, i) => n | (p ? 1 << i : 0), 0);
    const seen = A.slots.map(() => 0);
    for (const g of all(s)) {
      if (!tuningOK(g, k.plans)) return false;
      if (g.kit === undefined) continue;
      if (!ok(g.kit, (1 << count) - 1) || !g.kit || g.kit & seen[g.slot]) return false;
      seen[g.slot] |= g.kit;
    }
    return seen.every((mask) => mask === flags);
  }
  function mark(g, i, p) {
    const s = g.s;
    const old = all(s).filter((piece) => member(piece, i));
    const targets = p ? old.concat(s.equip) : old;
    if (!targets.every((piece) => editable(piece) && tuningOK(piece, s.kits.plans))) return false;
    for (const piece of old) {
      tune(piece, i, null);
      piece.kit &= ~(1 << i);
      if (!piece.kit) delete piece.kit;
    }
    if (p) {
      for (const piece of s.equip) {
        piece.kit = (piece.kit || 0) | (1 << i);
        tune(piece, i, capture(piece, p.looks[piece.slot][0]));
      }
    }
    s.kits.plans[i] = p;
    return true;
  }
  const branches = (d) => ({ version: 1, path: d.path.slice(), master: d.master.slice() });
  function save(g, i, name) {
    if (!g.town || !slot(i) || !nameOK(name)) return false;
    const s = g.s;
    const looks = s.equip.map((piece) => {
      const m = A.profile(piece);
      return [m.skin, m.dye];
    });
    const a = s.gadgets;
    const p = {
      name,
      looks,
      polish: s.equip.map((item) => A.profile(item).polish),
      training: s.arsenal.points.slice(),
      poses: s.lattice.poses.slice(),
      talents: s.talents.slice(),
      discipline: branches(s.discipline),
      sigil: s.sigil,
      style: s.tide.style,
      badges: s.bastion.badges,
      patina: s.bastion.patina,
      device: s.bastion.device,
      talisman: T.pick(s),
      ...(a?.level.some(Boolean) ? { gadget: [a.active, a.active === -1 ? 0 : a.style[a.active]] } : {}),
      bond: { active: s.quarry.active, auto: s.quarry.auto },
      seals: s.heritage.active.slice(),
    };
    return planOK(s, p) && mark(g, i, p);
  }
  function rename(g, i, name) {
    if (!g.town || !slot(i) || !nameOK(name) || !g.s.kits.plans[i]) return false;
    g.s.kits.plans[i].name = name;
    return true;
  }
  const remove = (g, i) => !!(g.town && slot(i) && g.s.kits.plans[i] && mark(g, i, null));
  const reduced = (before, after) => before.some((n, i) => n > after[i]);
  const changed = (a, b) => a.some((n, i) => n !== b[i]);
  function sources(s) {
    return [s.equip, s.bag, s.kits.chest];
  }
  function resolve(s, i) {
    const parts = Array(A.slots.length).fill(null);
    for (const [from, items] of sources(s).entries())
      for (const [at, piece] of items.entries()) {
        if (piece.tuning !== undefined && !tuningOK(piece, s.kits.plans)) return null;
        if (!member(piece, i)) continue;
        if (parts[piece.slot]) return null;
        parts[piece.slot] = { from, at, piece };
      }
    return parts.every(Boolean) ? parts : null;
  }
  // Recalculate from live ownership, training, upgrade levels and stones.
  // Never accept caller-supplied fees, item indices, or a stale preview.
  function preview(g, i, full = true) {
    if (!slot(i)) return null;
    const s = g.s,
      p = s.kits.plans[i];
    if (!planOK(s, p)) return null;
    const parts = resolve(s, i);
    if (!parts) return null;
    return layout(g, p, parts, full, i);
  }
  function layout(g, p, parts, full, page) {
    const s = g.s;
    const equip = parts.map(({ piece }, j) => A.styled(piece, p.looks[j][0], p.looks[j][1], p.polish?.[j]));
    const looks = parts.filter(({ piece }, j) => equip[j] !== piece).length;
    const tuning = [];
    for (const j of adjustable) {
      const { piece } = parts[j];
      // A borrowed replacement will be bookmarked at its actual settings.
      // A pre-feature bookmark never overrides hardware installed later.
      const row = member(piece, page) ? piece.tuning?.[page] : capture(piece, p.looks[j][0]);
      if (!row) continue;
      const entries = settings(piece, row);
      tuning.push(...entries);
      if (full && entries.some((q) => q.change))
        equip[j] = { ...equip[j], imprint: { ...equip[j].imprint, ...row } };
    }
    const retune = full ? tuning.filter((q) => q.change).length : 0;
    const talents = full ? p.talents : s.talents,
      discipline = full ? p.discipline : s.discipline;
    const training = full ? p.training : s.arsenal.points;
    const next = { talents, discipline, equip };
    const badges = p.badges ?? s.bastion.badges,
      patina = p.patina ?? s.bastion.patina,
      device = p.device ?? s.bastion.device;
    const poses = full && p.poses ? p.poses : s.lattice.poses;
    const { active, auto } = full && p.bond ? p.bond : s.quarry;
    const worn = T.pick(s);
    const talisman = full && p.talisman ? p.talisman : worn;
    const seals = full && p.seals ? p.seals : s.heritage.active;
    const selection = full ? p.gadget : undefined;
    // Preview the real upgraded instrument. A plan never owns a rank, a
    // cooldown or the settings of tools left in the workshop.
    const [id, style] = selection ?? [];
    const swap = changesGadget(s, selection);
    const carrier = !selection
      ? undefined
      : id < 0
        ? null
        : instruments().recipe(id, s.gadgets.level[id], style);
    const free = s.points + D.refund(s) - D.refund(next);
    if (!ok(free, 1e9)) return null;
    const fees = [
      reduced(s.arsenal.points, training) ? A.respecFee : 0,
      reduced(s.talents, talents) || reduced(s.discipline.master, discipline.master) ? D.respecFee : 0,
    ];
    const cost = fees[0] + fees[1];
    const items = parts.filter(({ from }) => from !== 0).length;
    const differs = !!(
      items ||
      looks ||
      retune ||
      p.sigil !== s.sigil ||
      p.style !== s.tide.style ||
      badges !== s.bastion.badges ||
      patina !== s.bastion.patina ||
      device !== s.bastion.device ||
      swap ||
      talisman.id !== worn.id ||
      talisman.form !== worn.form ||
      seals.some((v, i) => v !== s.heritage.active[i]) ||
      active !== s.quarry.active ||
      auto !== s.quarry.auto ||
      !L.same(s.lattice.poses, poses) ||
      changed(s.arsenal.points, training) ||
      changed(s.talents, talents) ||
      changed(s.discipline.path, discipline.path) ||
      changed(s.discipline.master, discipline.master)
    );
    return {
      p,
      page,
      full,
      parts,
      equip,
      tuning,
      retune,
      training,
      talents,
      discipline,
      free,
      fees,
      cost,
      items,
      looks,
      differs,
      swap,
      carrier,
      tide: { ...s.tide, style: p.style, badges, patina, device, talisman: { ...talisman } },
      bond: { active, auto },
      talisman: { ...talisman },
      seals: seals.slice(),
      poses,
      stat: g.assess(equip, training, poses),
    };
  }
  // Check physical write access before the first debit or exchange. Only
  // the two fields that a refit can actually change need to be writable.
  function canStyle(piece, styled) {
    if (piece === styled) return true;
    return ["name", "imprint"].every((key) => {
      if (piece[key] === styled[key]) return true;
      const own = Object.getOwnPropertyDescriptor(piece, key);
      return own ? own.writable : Object.isExtensible(piece);
    });
  }
  function style(piece, styled) {
    if (piece.name !== styled.name) piece.name = styled.name;
    if (piece.imprint !== styled.imprint) piece.imprint = styled.imprint;
  }
  function apply(g, i, full = true) {
    if (!g.town || g.practice || g.result || g.gadget || typeof full !== "boolean") return false;
    const v = preview(g, i, full);
    if (
      !v ||
      !v.differs ||
      v.parts.some(({ piece }, j) => !canStyle(piece, v.equip[j])) ||
      !g.spend([0, 0, 0, 0, v.cost])
    )
      return false;
    const s = g.s,
      stores = sources(s);
    for (const [j, { from, at, piece }] of v.parts.entries()) {
      if (from) stores[from][at] = s.equip[j];
      style(piece, v.equip[j]);
      s.equip[j] = piece;
    }
    configure(s, v);
    g.home();
    return true;
  }
  // Both the paid exchange and a sparring copy use the same saved passives.
  // The copy owns every nested item and cannot spend or exchange anything.
  function fitting(s, v) {
    const copy = structuredClone({ ...s, equip: v.equip });
    configure(copy, v);
    return copy;
  }
  function configure(s, v) {
    s.arsenal.points = v.training.slice();
    s.lattice.poses = v.poses.slice();
    s.talents = v.talents.slice();
    s.discipline = branches(v.discipline);
    s.points = v.free;
    s.tide.style = v.tide.style;
    s.bastion.badges = v.tide.badges;
    s.bastion.patina = v.tide.patina;
    s.bastion.device = v.tide.device;
    s.sigil = v.p.sigil;
    s.quarry.active = v.bond.active;
    s.quarry.auto = v.bond.auto;
    s.heritage.active = v.seals.slice();
    if (v.swap) {
      const [id, style] = v.p.gadget;
      s.gadgets.active = id;
      if (id >= 0) s.gadgets.style[id] = style;
    }
    T.choose(s, v.talisman);
  }

  // Rebinding a page moves one bit, never an item or the price of a
  // respec. These handles are useful only for this open-town session.
  const shelves = new WeakMap();
  const previews = new WeakMap();
  const revisions = new WeakMap();
  const latest = new WeakMap();
  const canBind = (g) => !!g?.town && !g.practice && !g.result && !g.gadget;

  // Resolve the save reader, provenance and combat estimates lazily.
  // Each one is loaded after the bookmarks it uses.
  const fittingRoom = () => (typeof module !== "undefined" ? require("./fittings") : FrostFittings);
  const hallmarks = () => (typeof module !== "undefined" ? require("./hallmark") : FrostHallmark);
  function intact(s) {
    const F = typeof module !== "undefined" ? require("./model") : Frost;
    const marks = hallmarks();
    if (!Array.isArray(s?.equip) || !Array.isArray(s.bag) || !Array.isArray(s.kits?.chest)) return false;
    const items = all(s);
    return (
      s.equip.length === A.slots.length &&
      s.bag.length <= carry &&
      s.kits.chest.length <= capacity &&
      new Set(sources(s)).size === 3 &&
      new Set(items).size === items.length &&
      items.every(F.validGear) &&
      s.equip.every((piece, i) => piece.slot === i) &&
      valid(s, F.validGear) &&
      marks.valid(s)
    );
  }

  // Include the two physical containers and the complete saved pages.
  // Idle deposits and time alone must not invalidate a confirmation.
  function signature(g) {
    const s = g.s;
    return JSON.stringify([
      s.equip,
      s.bag,
      s.kits,
      s.level,
      s.points,
      s.arsenal.points,
      s.talents,
      s.discipline,
      s.lattice,
      s.gadgets,
      s.heritage.active,
      g.forgeLimit,
      g.attributes,
    ]);
  }
  /** @param {number|null} [targetZone] */
  function witness(g, targetZone = null) {
    const s = g.s;
    return {
      g,
      targetZone,
      owner: s,
      hero: g.h,
      version: latest.get(g),
      stores: sources(s),
      objects: all(s),
      pages: s.kits.plans.slice(),
      stamp: signature(g),
    };
  }
  function current(g, record) {
    if (
      !record ||
      !canBind(g) ||
      g !== record.g ||
      g.s !== record.owner ||
      g.h !== record.hero ||
      latest.get(g) !== record.version ||
      !intact(g.s) ||
      (record.targetZone !== null && hallmarks().focus(g) !== record.targetZone)
    )
      return false;
    const stores = sources(g.s);
    const items = all(g.s);
    return (
      record.stores.every((list, i) => list === stores[i]) &&
      record.pages.every((p, i) => p === g.s.kits.plans[i]) &&
      items.length === record.objects.length &&
      items.every((piece, i) => piece === record.objects[i]) &&
      record.stamp === signature(g)
    );
  }

  // A weapon trial belongs to the physical source, the worn weapon and
  // this exact visit to town. No dyes, tuning or marks travel from the
  // old weapon. Build the same item as the ordinary free refit.
  const grips = new WeakMap();
  function canRefit(s, source, at) {
    const item = source[at];
    return (
      Object.getOwnPropertyDescriptor(source, at)?.writable &&
      Object.getOwnPropertyDescriptor(s.equip, 0)?.writable &&
      Object.keys(item).every((key) => Object.getOwnPropertyDescriptor(item, key)?.writable)
    );
  }
  function tryGrip(g, at, stored = false) {
    if (!canBind(g) || typeof stored !== "boolean" || !ok(at, (stored ? capacity : carry) - 1))
      return null;
    const s = g.s;
    const source = stored ? s?.kits?.chest : s?.bag;
    const piece = source?.[at];
    if (piece?.slot !== 0 || !intact(s)) return null;
    const form = A.profile(s.equip[0]).skin;
    const m = A.profile(piece);
    if (form === m.skin || !canRefit(s, source, at)) return null;
    const next = A.styled(piece, form, m.dye);
    if (!canStyle(piece, next)) return null;
    // Validate aliases, page bindings and provenance after the swap as
    // well, including the exact title required by a hunt reward.
    const equip = s.equip.slice(),
      returned = source.slice();
    returned[at] = equip[0];
    equip[0] = next;
    const check = stored ? { kits: { ...s.kits, chest: returned } } : { bag: returned };
    if (!intact({ ...s, equip, ...check })) return null;
    const stamp = JSON.stringify(next);
    const trial = Object.freeze({ at, stored, next: JSON.parse(stamp) });
    grips.set(trial, { proof: witness(g), stamp });
    return trial;
  }
  function gripReady(g, trial) {
    const record = grips.get(trial);
    if (!record || !current(g, record.proof)) return false;
    const source = trial.stored ? g.s.kits.chest : g.s.bag;
    const piece = source[trial.at];
    const next = A.styled(piece, A.profile(g.s.equip[0]).skin, A.profile(piece).dye);
    return (
      record.stamp === JSON.stringify(trial.next) &&
      record.stamp === JSON.stringify(next) &&
      canRefit(g.s, source, trial.at) &&
      canStyle(piece, next)
    );
  }
  function equipGrip(g, trial) {
    if (!gripReady(g, trial)) return false;
    const form = A.profile(g.s.equip[0]).skin;
    grips.delete(trial);
    if (!g.equip(trial.at, trial.stored)) return false;
    const m = A.profile(g.s.equip[0]);
    if (A.refit(g, 0, form, m.dye)) return true;
    // A future workshop restriction may reject a previously free refit.
    g.equip(trial.at, trial.stored);
    return false;
  }

  // Keep the old guard reference available for direct comparisons. In
  // boss mode all three columns share the bag's full-health town target.
  // Each page supplies its own stance.
  function opponent(g, mode) {
    if (mode !== "guard" && mode !== "boss") return null;
    const marks = hallmarks();
    const zone = mode === "boss" ? marks.focus(g) : 0;
    const encounter = fittingRoom().scenario(g.s, zone, 1);
    if (!encounter) return null;
    const target = mode === "boss" ? Object.freeze(marks.opponent(g, zone)) : null;
    return { mode, zone, target, school: encounter.school };
  }
  function score(v, enemy, stat = v.stat) {
    const { zone, school, target } = enemy;
    const first = fittingRoom().opening(v, stat, zone);
    if (!first) return null;
    const values = [
      A.estimate(stat, D.preview(v), zone, target?.kind ?? 0, target).dps,
      first[first.best].total,
      Math.round(stat.hp / (1 - A.mitigation(stat, zone, 1, school))),
    ];
    return Object.freeze(values);
  }
  function borrowed(g, before, part, entry) {
    const parts = before.parts.slice();
    parts[part] = entry;
    return layout(g, before.p, parts, true, before.page);
  }
  function alternatives(g, i, part, mode = "guard") {
    if (!canBind(g) || !slot(i) || !ok(part, A.slots.length - 1) || !intact(g.s)) return null;
    const before = preview(g, i, true);
    if (!before) return null;
    const enemy = opponent(g, mode);
    if (!enemy) return null;
    const rows = [];
    const old = before.parts[part];
    const counts = A.slots.map(() => 0);
    // The other eleven slots, talents and appearance were already checked.
    // Rebuild the entire page only for a piece the player chooses to inspect.
    const equip = before.equip.slice();
    const [skin, dye] = before.p.looks[part];
    for (const [from, items] of sources(g.s).entries()) {
      for (const [at, piece] of items.entries()) {
        if (member(piece, i)) continue;
        counts[piece.slot]++;
        if (piece.slot !== part) continue;
        const entry = Object.freeze({ piece, from, at });
        equip[part] = A.styled(piece, skin, dye, before.p.polish?.[part]);
        const stat = g.assess(equip, before.training, before.poses);
        rows.push(Object.freeze({ entry, scores: score(before, enemy, stat), id: rows.length }));
      }
    }
    const list = Object.freeze({
      page: i,
      slot: part,
      old: Object.freeze(old),
      scores: score(before, enemy),
      rows: Object.freeze(rows),
      counts: Object.freeze(counts),
      ...enemy,
    });
    shelves.set(list, witness(g, enemy.target ? enemy.zone : null));
    return list;
  }

  // Check the selected physical find against saved pages only. An
  // unsold drop, detached appraisal or equipment preview is never a source.
  function recommend(g, piece, mode = "guard", criterion = "") {
    if (!canBind(g) || !piece || !["", "dps", "life"].includes(criterion) || !intact(g.s)) return null;
    const requested = criterion === "life" ? 2 : criterion === "dps" ? 0 : null;
    const stores = sources(g.s);
    const from = stores.findIndex((items) => items.includes(piece));
    if (from < 1) return null;
    const enemy = opponent(g, mode);
    if (!enemy) return null;
    if (!g.s.kits.plans.some(Boolean)) return { first: true, from, piece, page: 0 };
    const entry = { from, at: stores[from].indexOf(piece), piece };
    const options = [];
    for (let page = 0; page < count; page++) {
      if (member(piece, page)) continue;
      const before = preview(g, page, true);
      if (!before) continue;
      const after = borrowed(g, before, piece.slot, entry);
      if (!after) continue;
      const old = score(before, enemy),
        next = score(after, enemy);
      if (!old || !next) continue;
      // Respect the metric chosen on the shelf, even for ties and losses.
      // Without that preference any gain can suggest a useful build.
      const value = next.map((v, i) => v - old[i]);
      const good = value.findIndex((v) => v > 0);
      const loss = value.findIndex((v) => v < 0);
      const which = requested ?? (good >= 0 ? good : Math.max(0, loss));
      // Prefer a tie over a loss. If every page loses something,
      // defer the first penalty as far down the priority list as possible.
      const weight = good >= 0 ? good : loss < 0 ? 3 : 6 - loss;
      options.push({
        page,
        which,
        weight,
        delta: value[which],
        from,
        piece,
        old: old[which],
        next: next[which],
        oldPlus: before.parts[piece.slot].piece.plus,
        ...enemy,
      });
    }
    // When comparing one metric, rank the actual improvement across
    // pages first. Secondary gains break ties between equal deltas.
    return options.sort((a, b) => {
      if (requested !== null && a.delta !== b.delta) return b.delta - a.delta;
      return a.weight - b.weight || b.delta - a.delta;
    })[0] ?? null;
  }
  const available = (g, list) => current(g, shelves.get(list));
  // Only the inspected item needs this projection. Rebuild each reachable
  // tier on the intended page. A higher legacy enhancement cannot raise
  // the current smith's limit or reduce the level already on the candidate.
  function forgeTrial(g, list, after) {
    const target = list.old.piece.plus;
    const slot = list.slot;
    const equip = after.equip.slice();
    const start = equip[slot].plus;
    if (start >= target) return null;
    const limit = g.forgeLimit;
    const T = fittingRoom();
    const stance = D.preview(after);
    const stages = [];
    let cost = g.s.stock.map(() => 0);
    for (let plus = start + 1; plus <= Math.min(target, limit); plus++) {
      const price = g.forgeCost(equip[slot]);
      cost = cost.map((n, i) => n + price[i]);
      equip[slot] = { ...equip[slot], plus };
      const stat = g.assess(equip, after.training, after.poses);
      stages.push({
        plus,
        cost,
        scores: score(after, list, stat),
        effects: A.compare(after.stat, stat, stance, stance, list.zone, list.target).filter(
          (d) => !d.text.startsWith("普攻秒伤"),
        ),
        over: T.waste(stat, list.zone),
      });
    }
    // Never expose a forged item, a pin or an alternative apply() input.
    return { start, target, limit, stages };
  }
  function difference(g, list, row) {
    if (!available(g, list) || !list.rows.includes(row)) return null;
    const before = preview(g, list.page, true);
    if (!before) return null;
    const after = borrowed(g, before, list.slot, row.entry);
    if (!after) return null;
    const T = fittingRoom();
    const effects = A.compare(before.stat, after.stat, D.preview(before), D.preview(after), list.zone, list.target);
    const seal = H.bySlot[list.slot];
    if (before.seals.includes(seal.id)) {
      const a = H.rank(list.old.piece),
        b = H.rank(row.entry.piece);
      const describe = (rank) => (rank ? rank + " 阶" : "休眠");
      if (a !== b)
        effects.unshift({ text: seal.name + " " + describe(a) + " → " + describe(b), positive: b > a });
    }
    const result = {
      before,
      after,
      row,
      list,
      effects,
      over: [T.waste(before.stat, list.zone), T.waste(after.stat, list.zone)],
      opening: [T.opening(before, before.stat, list.zone), T.opening(after, after.stat, list.zone)],
      forge: forgeTrial(g, list, after),
    };
    previews.set(result, {
      proof: shelves.get(list),
      page: list.page,
      from: list.old.piece,
      to: row.entry.piece,
    });
    return result;
  }

  // A locked source is usable without unpinning it. Other plans keep
  // their own bits, even when all three refer to the same physical item.
  function movePin(g, record) {
    if (!record || !current(g, record.proof)) return false;
    const { page, from, to } = record;
    if (from === to || from.slot !== to.slot || !member(from, page) || member(to, page)) return false;
    if (!editable(from) || !editable(to)) return false;
    const plan = g.s.kits.plans[page];
    const row = record.restore === undefined ? capture(to, plan.looks[to.slot][0]) : record.restore;
    if (row && !rowOK(to, plan, row)) return false;
    tune(from, page, null);
    tune(to, page, row);
    const mask = 1 << page;
    to.kit = (to.kit || 0) | mask;
    if (from.kit === mask) delete from.kit;
    else from.kit &= ~mask;
    latest.set(g, {});
    return true;
  }
  function replace(g, result) {
    const record = previews.get(result);
    const previous = record?.from.tuning?.[record.page];
    if (!movePin(g, record)) return null;
    previews.delete(result);
    const { page, from, to } = record;
    const receipt = Object.freeze({ page, slot: to.slot });
    revisions.set(receipt, {
      proof: witness(g),
      page,
      from: to,
      to: from,
      restore: previous ? { ...previous } : null,
    });
    return receipt;
  }
  const reversible = (g, receipt) => current(g, revisions.get(receipt)?.proof);
  function undo(g, receipt) {
    if (!movePin(g, revisions.get(receipt))) return false;
    revisions.delete(receipt);
    return true;
  }
  // Combat can reach only the two items worn on the hands or physically
  // carried. A bookmark on the same item can also recall another grip,
  // patina and colour without duplicating an enchantment or a rune.
  const pairSlots = [0, 9],
    handover = 0.194,
    drawTime = 0.43,
    interval = 1.36;
  function hands(s, i) {
    const p = slot(i) && s.kits.plans[i];
    if (!p || !planOK(s, p)) return null;
    const parts = resolve(s, i);
    if (!parts) return null;
    const pair = pairSlots.map((j) => {
      const { piece, from, at } = parts[j];
      const [skin, dye] = p.looks[j];
      return { j, from, at, piece, next: A.styled(piece, skin, dye, p.polish?.[j]) };
    });
    return {
      pair,
      name: p.name,
      id: p.looks[0][0],
      shield: p.looks[9][0],
      locked: pair.some((q) => q.from === 2),
      keepGadget: changesGadget(s, p.gadget),
      keepTuning: adjustable.some((j) => {
        const piece = parts[j].piece;
        const row = piece.tuning?.[i];
        return row && Object.keys(row).some((key) => piece.imprint[key] !== row[key]);
      }),
      worn: pair.every((q) => q.from === 0 && q.next === q.piece),
    };
  }
  const stable = (g) =>
    !g.town &&
    !g.result &&
    g.h.hp > 0 &&
    g.h.dash <= 0 &&
    !g.evading &&
    !(g.h.stun > 0) &&
    !g.art.held &&
    !g.art.guard &&
    !g.art.recoil;
  // Don't let a flying arrow, pulse, pending spell or returning edge roll
  // its crit against a different weapon. A short buffer accepts the tap
  // just before a real attack finishes without generating another attack.
  function busy(g) {
    const a = g.art,
      v = a.volley;
    return !!(
      a.cut ||
      (g.gadget?.p.id === 2 && g.gadget.action?.retired < 0) ||
      a.assault ||
      a.released ||
      a.casting.pending.length ||
      a.casting.echo ||
      v.draw ||
      v.flying.length ||
      v.wells.length ||
      a.follow.length ||
      g.h.swing > 0
    );
  }
  // Pausing to inspect a drop must not switch the stats of an arrow or
  // spell in flight. Armour can carry damage bonuses too. The paused bag
  // cannot wait out an attack the way a queued combat draw can.
  function wearBlock(g, slot) {
    if (g.town || g.result) return "";
    if (slot === 0 && g.practice?.shooting) return "走靶赛固定长弓，离场后可换武器";
    if (!stable(g)) return "按 Esc 返回，动作结束后可穿戴";
    if (busy(g)) return "按 Esc 返回，攻击结算后可穿戴";
    return "";
  }
  function refusal(g, v) {
    if (!v) return "回港后在行装里记录配装";
    if (v.locked) return "武器或盾牌在仓库，回港后取到背包";
    if (v.pair.some((q) => !canStyle(q.piece, q.next))) return "兵装已变动，请重新选择";
    if (v.worn) {
      const note = [v.keepGadget && "机关", v.keepTuning && "调校"].filter(Boolean).join("和");
      return "已持有这组兵装" + (note ? "，" + note + "需回港切换" : "");
    }
    if (!stable(g)) return "动作结束后才能换手";
    return "";
  }
  function draw(g, i) {
    if (g.practice?.shooting) {
      g.say("走靶赛使用当前长弓，可在左侧免费试箭。");
      return false;
    }
    if (!slot(i) || g.town || g.result || g.h.hp <= 0) return false;
    const a = g.art;
    if (a.change || a.drawWait > 0) return false;
    const v = hands(g.s, i);
    const why = refusal(g, v);
    if (why || !v) {
      g.say(why);
      return false;
    }
    a.change = { i, age: 0, wait: 0, ready: !busy(g), taken: false, handover, span: drawTime };
    if (a.change.ready) beginDraw(g);
    return true;
  }
  function beginDraw(g) {
    const a = g.art;
    a.change.ready = true;
    a.drawWait = interval;
    g.emit("sheathe", g.h);
  }
  function equipPair(g, v) {
    const s = g.s;
    // All validation is done at the transfer instant. Source slots can
    // change while the game is paused for bag inspection or after loot.
    for (const q of v.pair) {
      if (q.from === 1) s.bag[q.at] = s.equip[q.j];
      style(q.piece, q.next);
      s.equip[q.j] = q.piece;
    }
    g.combatStats = null;
    g.h.hp = Math.min(g.h.hp, g.attributes.hp);
    g.combo = g.h.combo = 0;
    g.h.cast = -1;
  }
  function drawStep(g, dt) {
    const a = g.art,
      c = a.change;
    a.drawWait = Math.max(0, a.drawWait - dt);
    if (!c) return;
    if (!stable(g)) return D.cancelChange(g);
    if (!c.ready) {
      c.wait += dt;
      if (busy(g)) {
        if (c.wait > 2.381) {
          D.cancelChange(g);
          g.say("武器尚未收回，可稍后换手");
        }
        return;
      }
      beginDraw(g);
    }
    c.age += dt;
    if (c.age >= handover && !c.taken) {
      const v = hands(g.s, c.i);
      const why = refusal(g, v);
      if (why || !v || busy(g)) {
        D.cancelChange(g);
        g.say(why || "攻击尚未结束");
        return;
      }
      equipPair(g, v);
      c.taken = true;
      g.tally.draws++;
      g.emit("drawArms", { i: c.i, id: v.id, name: v.name, shield: v.shield });
    }
    if (c.age >= drawTime) a.change = null;
  }
  // A batch moves precisely the visible items in their displayed order.
  // Reject the entire operation when the destination cannot hold them.
  function transfer(g, stored, indices) {
    if (!g.town || typeof stored !== "boolean" || !Array.isArray(indices) || !indices.length) return false;
    const s = g.s,
      from = stored ? s.kits.chest : s.bag,
      to = stored ? s.bag : s.kits.chest;
    const set = new Set(indices);
    if (
      to.length + indices.length > (stored ? carry : capacity) ||
      !indices.every((i) => ok(i, from.length - 1)) ||
      set.size !== indices.length
    )
      return false;
    to.push(...indices.map((i) => from[i]));
    for (const i of [...indices].sort((a, b) => b - a)) from.splice(i, 1);
    return true;
  }
  function matches(item, text, extra) {
    if (!text) return true;
    const q = A.profile(item);
    const haystack = [
      extra,
      item.name,
      A.slots[item.slot],
      A.names[item.slot][q.skin],
      A.dyes[q.dye][0],
      A.surface(item.slot)[q.polish][0],
      q.skin !== 3 || q.head === undefined ? "" : "箭镞 " + A.fletching.styles[q.head].name,
      q.edging === undefined ? "" : "盾缘 " + A.edging.patterns[q.edging].name,
      q.lining === undefined ? "" : "护衬 " + A.lining.patterns[q.lining].name,
      q.spring === undefined ? "" : "腕簧 " + A.spring.patterns[q.spring].name,
      q.sole === undefined ? "" : "靴底 " + A.traction.plates[q.sole].name,
      q.weight === undefined ? "" : "配重 " + A.stations[q.weight],
      item.locked ? "锁定" : "",
      item.kit ? "配装" : "",
      q.hallmark ? "战徽 追猎 追猎令" : "",
      ...q.mods.map((m) => "T" + m.rank),
      item.soul
        ? "铸魂 魂印 魂阶" +
          item.soul +
          " " +
          H.bySlot[item.slot].name +
          " " +
          H.roles[H.bySlot[item.slot].group] +
          " " +
          H.ores[H.bySlot[item.slot].school][0]
        : "",
      item.tier === 3 ? A.relics[item.slot] : "",
      A.words[A.word(q)]?.name,
      A.sets[q.family]?.name,
      ...q.mods.map((m) => A.table[m.id].name + A.describe(m)),
      ...q.stones.map((i) => A.stones[i].slice(0, 2).join(" ")),
    ]
      .join(" ")
      .toLowerCase();
    return text
      .trim()
      .toLowerCase()
      .split(/\s+/u)
      .every((word) => haystack.includes(word));
  }
  function find(items, filter, query, order, tiers = []) {
    const ids = [];
    for (const [i, item] of items.entries()) {
      if (filter !== -1 && item.slot !== filter) continue;
      if (matches(item, query, tiers[item.tier])) ids.push(i);
    }
    if (order === 1) ids.reverse();
    if (order === 2) ids.sort((a, b) => items[b].tier - items[a].tier || items[b].base - items[a].base);
    if (order === 3) ids.sort((a, b) => items[a].slot - items[b].slot || items[b].tier - items[a].tier);
    return ids;
  }
  return {
    initial,
    valid,
    count,
    capacity,
    carry,
    nameOK,
    save,
    remove,
    rename,
    preview,
    fitting,
    apply,
    member,
    settings,
    alternatives,
    recommend,
    available,
    difference,
    replace,
    reversible,
    undo,
    tryGrip,
    gripReady,
    equipGrip,
    hands,
    wearBlock,
    draw,
    drawStep,
    transfer,
    find,
  };
})();
if (typeof module !== "undefined") module.exports = FrostKits;
