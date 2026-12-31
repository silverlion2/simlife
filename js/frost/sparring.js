"use strict";
// A bout is a pair of *real practice runs*. Even the displayed pass uses a
// private World and PRNG. No forecast factors, synthetic hits or calls into
// the player's live world. All four seconds count, including the first windup.
const FrostSparring = (() => {
  const F = typeof module !== "undefined" ? require("./model") : Frost,
    D = typeof module !== "undefined" ? require("./fencing") : FrostFencing,
    A = typeof module !== "undefined" ? require("./arsenal") : FrostArsenal,
    C = typeof module !== "undefined" ? require("./channel") : FrostChannel,
    K = typeof module !== "undefined" ? require("./kits") : FrostKits,
    Storm = typeof module !== "undefined" ? require("./storm") : FrostStorm,
    W = typeof module !== "undefined" ? require("./wild") : FrostWild;
  const hz = 40,
    seconds = 4,
    ticks = hz * seconds,
    bouts = 9;
  const modes = [
    { name: "连段", hint: "持续普攻，追上被击退的目标再接招" },
    { name: "武技", hint: "蓄满当前武技，随后持续普攻" },
    { name: "法术", hint: "依次短按霜旋、天陨、雷链，随后持续普攻" },
    { name: "承伤", hint: "站定迎击，不主动举盾或闪避，装备格挡仍会生效" },
  ];
  const dummies = ["固定靶", "轻甲靶", "重甲靶"];
  const targets = (s, mode) =>
    mode === 3 ? W.beasts.filter((_, i) => !i || s.wins[i - 1]).map((b) => b.name) : dummies;
  const valid = (n, limit) => Number.isInteger(n) && n >= 0 && n < limit;
  function blade(equip, skin) {
    if (!valid(skin, A.names[0].length)) return null;
    const items = equip.slice();
    items[0] = A.styled(items[0], skin, A.profile(items[0]).dye);
    return items;
  }
  function random(sample) {
    let seed = Math.imul(sample + 13, 0x9e3779b9) >>> 0;
    return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  }
  function measure(g, tick) {
    const t = g.tally;
    return {
      tick,
      total: t.dealt.reduce((s, n) => s + n, 0),
      taken: t.taken,
      hits: t.hits,
      crits: t.crits,
      peak: t.peak,
      breaks: g.breaks,
      lost: g.practice.resets,
      blocks: t.blocked,
      absorbed: t.absorbed,
      hp: g.h.hp,
      mp: g.h.mp,
      max: g.attributes.hp,
      dealt: t.dealt.slice(),
      wounds: t.wounds.slice(),
      bursts: t.bursts.reduce((s, n) => s + n, 0),
      plates: t.fatigueBreaks,
      gaps: t.gaps,
      shocks: t.quenches,
      arcs: t.conducted,
      sweet: t.sweetHits,
      measured: t.measuredHits,
    };
  }
  // Both combatants receive the same inputs on the same simulation ticks.
  // Shorter recovery or a lighter grip can actually fit in an extra hit.
  function input(g, mode, tick) {
    if (tick < 5 || mode === 3) return;
    if (mode === 1) {
      if (tick === 5) D.wind(g);
      if (g.art.held) return;
    }
    if (mode === 2 && tick < 75) {
      const spell = [5, 25, 55].indexOf(tick) + 1;
      if (spell && C.begin(g, spell, "ring")) C.lift(g, "ring");
      return;
    }
    g.use(0);
  }
  function start(s, equip, mode = 0, target = 0, sample = 0, emit = undefined) {
    if (
      !valid(mode, modes.length) ||
      !valid(sample, bouts) ||
      !valid(target, 3) ||
      (mode === 3 && target && !s.wins[target - 1])
    )
      return null;
    if (
      !Array.isArray(equip) ||
      equip.length !== A.slots.length ||
      !Array.from(equip).every((item, i) => item?.slot === i)
    )
      return null;
    const save = structuredClone({ ...s, equip });
    // Compare the steel under the outfit. Keep the hero's actual face,
    // training, cooking and town bonuses. Nobody else gets to take a swing.
    if (save.kits.livery) save.kits.livery.active = -1;
    save.quarry.active = -1;
    const g = new F.World(save, emit, random(sample));
    if (!(mode === 3 ? D.practice(g, target, 4) : D.practice(g, 0, 0, false, false, true, target)))
      return null;
    g.intro = 0;
    const tape = sample === 0 ? [measure(g, 0)] : null;
    return { g, mode, target, sample, tick: 0, tape, marks: [], first: null, result: null };
  }
  function step(bout) {
    if (!bout || bout.tick >= ticks) return false;
    const { g, mode, tape } = bout;
    input(g, mode, bout.tick);
    g.step(1 / hz);
    bout.tick++;
    if (tape) {
      const before = tape.at(-1),
        now = measure(g, bout.tick);
      const out = now.total - before.total,
        wound = now.taken - before.taken,
        ward = now.absorbed - before.absorbed;
      if (out || wound || ward || now.blocks !== before.blocks) {
        const incoming = mode === 3;
        const by = incoming ? "wounds" : "dealt";
        const schools = now[by].map((n, i) => n - before[by][i]);
        const hit = {
          tick: bout.tick,
          out,
          wound,
          ward,
          schools,
          crits: now.crits - before.crits,
          blocks: now.blocks - before.blocks,
          breaks: now.breaks - before.breaks,
          plates: now.plates - before.plates,
          bursts: now.bursts - before.bursts,
          sweet: now.sweet - before.sweet,
          shocks: now.shocks - before.shocks,
          arcs: now.arcs - before.arcs,
        };
        bout.marks.push(hit);
        if (!bout.first && (incoming ? wound || ward || hit.blocks : out)) bout.first = hit;
      }
      tape.push(now);
    }
    if (bout.tick === ticks) bout.result = tape?.at(-1) ?? measure(g, ticks);
    return true;
  }
  function run(...args) {
    const bout = start(...args);
    while (step(bout)) {
      /* fixed simulation step */
    }
    return bout;
  }
  function distribution(results, mode) {
    const values = results.map((r) => (mode === 3 ? r.taken : r.total));
    if (!values.length) return null;
    const mean = values.reduce((s, n) => s + n, 0) / values.length;
    return { n: values.length, mean, low: Math.min(...values), high: Math.max(...values) };
  }
  // Always compare like for like. A run with a different number of
  // successful swings may consume more rolls after the first contact.
  function paired(left, right, mode) {
    if (left.length !== right.length || !left.length) return null;
    const a = distribution(left, mode),
      b = distribution(right, mode);
    const delta = b.mean - a.mean,
      benefit = mode === 3 ? -delta : delta;
    let wins = 0,
      losses = 0;
    for (let i = 0; i < left.length; i++) {
      const lead = mode === 3 ? left[i].taken - right[i].taken : right[i].total - left[i].total;
      if (lead > 0) wins++;
      if (lead < 0) losses++;
    }
    return {
      a,
      b,
      delta,
      benefit,
      percent: a.mean ? (100 * delta) / a.mean : null,
      wins,
      losses,
      ties: left.length - wins - losses,
    };
  }
  // Freeze the proposal when the player enters the hall. Only the private
  // snapshot keeps references to other items in the same chest or page.
  function options(g, request = {}) {
    const { s: base, request: q } = structuredClone({ s: g.s, request });
    const groups = [],
      entries = [];
    function group(title) {
      const list = { title, items: [] };
      groups.push(list);
      return list;
    }
    function add(parent, label, s, slot = 0) {
      const item = { id: entries.length, group: parent.title, label, s, slot };
      parent.items.push(item);
      entries.push(item);
      return item;
    }
    const main = group("身上与试穿");
    const changes =
      q.equip?.map((item, i) => (item === base.equip[i] ? -1 : i)).filter((i) => i >= 0) || [];
    const slot = changes.length === 1 ? changes[0] : (q.slot ?? 0);
    const left = add(main, "身上", base, slot);
    let candidate = null;
    let first = main;
    const swap = (piece) => {
      const equip = base.equip.slice();
      equip[piece.slot] = piece;
      return { ...base, equip };
    };
    if (q.storm) {
      const { id, index, variant } = q.storm;
      const offer = base.storm.offers[id];
      if (!offer) return null;
      first = group("封存猎获");
      for (const [j, place] of Storm.slots[id].entries()) {
        for (let k = 0; k <= (offer.echo ? 1 : 0); k++) {
          const item = Storm.preview(base, id, place, k);
          const row = add(
            first,
            A.slots[place] + (offer.echo ? (k ? "·回火" : "·原铸") : ""),
            swap(item),
            place
          );
          row.preview = { kind: "storm", id, slot: place, index: j, variant: k };
          if (j === index && k === variant) candidate = row;
        }
      }
      if (!candidate) return null;
    }
    const arms = group("七种兵型");
    if (!q.storm) {
      let plans = null;
      for (let j = 0; j < base.kits.plans.length; j++) {
        const plan = K.preview(g, j);
        if (!plan) continue;
        plans ??= group("完整配装");
        const fitted = add(plans, plan.p.name, K.fitting(base, plan));
        // A draft that borrows a piece, or only applies the clothing, is
        // still a different contender from the full saved page.
        if (
          q.plan?.full &&
          q.plan.page === j &&
          request.plan.parts.every((part, i) => part.piece === plan.parts[i].piece)
        )
          candidate = fitted;
      }
      let stock = null;
      for (const [items, tag] of [
        [base.bag, "背包"],
        [base.kits.chest, "私库"],
      ]) {
        for (const [i, item] of items.entries()) {
          if (item.slot !== slot) continue;
          stock ??= group("同部位 · " + A.slots[slot]);
          const row = add(stock, tag + " " + (i + 1), swap(item), slot);
          if (q.single && g.town) row.preview = { kind: "item", stored: items === base.kits.chest, at: i };
          if (q.single && item === q.equip?.[slot] && changes.length === 1) candidate = row;
        }
      }
      if (q.plan && !candidate)
        candidate = add(main, "试搭 · " + q.plan.p.name, K.fitting(base, q.plan), slot);
      else if (!candidate && changes.length)
        candidate = add(main, q.label || "试穿", { ...base, equip: q.equip }, slot);
      first = q.plan && plans ? plans : q.single && stock ? stock : arms;
    }
    const weapon = candidate || left;
    for (const [i, name] of A.names[0].entries()) {
      const row = add(arms, name + " · " + D.forms[i].name, {
        ...weapon.s,
        equip: blade(weapon.s.equip, i),
      });
      if (q.restyle && g.town) row.preview = { kind: "blade", skin: i };
    }
    return {
      groups,
      entries,
      first,
      arms,
      base: left,
      right: candidate || arms.items[(D.weapon(base) + 1) % arms.items.length],
    };
  }
  // Progressive batch jobs can be abandoned between samples. A cached
  // result belongs to one frozen entry, one script and one target only.
  function ledger() {
    const records = new WeakMap();
    function row(item, mode, target) {
      if (!records.has(item)) records.set(item, new Map());
      const map = records.get(item),
        key = mode * 3 + target;
      if (!map.has(key)) map.set(key, { item, mode, target, results: [], summary: null });
      return map.get(key);
    }
    function record(item, mode, target, results) {
      const cell = row(item, mode, target);
      if (results.length === bouts) {
        cell.results = results.slice();
        cell.summary = distribution(results, mode);
      }
    }
    function batch(items, dummy, beast, priority) {
      const order = [priority, ...modes.map((_, i) => i).filter((i) => i !== priority)];
      const rows = Array.from(new Set(items), (item) => ({
        item,
        cells: modes.map((_, m) => row(item, m, m === 3 ? beast : dummy)),
      }));
      const jobs = order.flatMap((m) => rows.map((v) => v.cells[m]));
      const total = rows.length * modes.length * bouts;
      let at = 0;
      return {
        rows,
        total,
        get done() {
          return jobs.reduce((n, c) => n + c.results.length, 0);
        },
        next() {
          // Older jobs are allowed to resume after another batch or a
          // two-lane display has already completed some of their cells.
          while (jobs[at]?.summary) at++;
          const c = jobs[at];
          if (!c) return null;
          const { s } = c.item;
          const result = run(s, s.equip, c.mode, c.target, c.results.length).result;
          c.results.push(result);
          if (c.results.length === bouts) {
            c.summary = distribution(c.results, c.mode);
            at++;
          }
          return c;
        },
        sorted(m) {
          const sign = m === 3 ? 1 : -1;
          return rows.slice().sort((a, b) => {
            const x = a.cells[m].summary,
              y = b.cells[m].summary;
            return x && y ? (x.mean - y.mean) * sign : Number(!!y) - Number(!!x);
          });
        },
      };
    }
    return { record, batch };
  }
  return { hz, seconds, ticks, bouts, modes, targets, blade, start, step, run, paired, options, ledger };
})();
if (typeof module !== "undefined") module.exports = FrostSparring;
