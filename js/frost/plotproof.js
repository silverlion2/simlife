"use strict";
// Put one proposed building back into the player's actual street. The
// independent comparison is read only. Purchases still go through World,
// so this desk can never mint money, open a second market or store a queue.
const FrostPlotproof = (() => {
  const F = typeof module !== "undefined" ? require("./model") : Frost;
  const C = typeof module !== "undefined" ? require("./civic") : FrostCivic;
  const slips = new WeakMap();
  const location = (s, site) => s.buildings.find((b) => b.site === site);
  const unlocked = (g, site) => Number.isInteger(site) && F.plots[site]?.need <= g.hall;
  const minus = (a, b) => a.map((x, i) => x - (b?.[i] || 0));
  const slots = (level) => F.plots.filter((p) => p.need <= level).length;
  const form = (s) => JSON.stringify([
    s.civic.open,
    s.buildings.map((b) => [b.site, b.type, b.level, b.style, b.skin, b.turn, b.ornament, b.joinery]),
  ]);

  function sites(g, empty) {
    return F.plots.flatMap((p, i) => p.need <= g.hall && (!empty || !location(g.s, i)) ? [i] : []);
  }
  function next(g, from, step, empty) {
    const list = sites(g, empty), i = list.indexOf(from);
    return i < 0 || (step !== -1 && step !== 1) ? from : list[(i + list.length + step) % list.length];
  }
  // Traverse physical streets rather than the order in which parcels
  // were unlocked. Horizontal keys walk the entire map in reading order.
  // Vertical keys keep the same bank where possible and skip sealed rows.
  function step(g, from, code, empty) {
    const direction = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[code];
    if (direction !== -1 && direction !== 1) return from;
    const points = sites(g, empty).map((site) => ({ site, ...F.plots[site] }))
      .sort((a, b) => a.z - b.z || a.x - b.x);
    const index = points.findIndex((p) => p.site === from);
    if (index < 0) return from;
    const shift = (at, length) => (at + direction + length) % length;
    if (code === "ArrowLeft" || code === "ArrowRight") return points[shift(index, points.length)].site;
    const rows = [...new Set(points.map((p) => p.z))];
    const start = points[index], row = rows[shift(rows.indexOf(start.z), rows.length)];
    const choices = points.filter((p) => p.z === row);
    return choices.reduce((a, b) => Math.abs(a.x - start.x) <= Math.abs(b.x - start.x) ? a : b).site;
  }
  // Mark a possible contract only if the ordinary partner selection
  // would actually give this building a share after the move. Choosing
  // between those streets remains with the player. The full day forecast
  // is only needed for the two addresses in the receipt.
  function offers(g, q) {
    const result = new Map();
    if (!q || q.max || q.here.partner == null) return result;
    const houses = g.s.buildings;
    const index = q.build ? houses.length : houses.findIndex((h) => h.site === q.from);
    if (index < 0) return result;
    for (const to of sites(g, q.build)) {
      if (to === q.to) continue;
      const trial = q.build || q.from === to ? houses.slice() : g.layout(q.from, to);
      if (!trial) continue;
      trial[index] = { ...q.b, site: to };
      const links = F.district(trial).links.filter((k) => k.to === to || k.from === to);
      if (links.length) result.set(to, {
        amount: links.reduce((sum, item) => sum + item.amount, 0),
        resource: links[0].resource,
      });
    }
    return result;
  }
  function office(s) {
    if (!s.civic.open) return null;
    // Same signed legs, partly completed city day, deliveries, household
    // basket, automatic exports, emergency closures and south wharf shifts
    // as the live city. Net excludes the one-time stock issued on opening.
    const { next, result } = C.outlook(s, F.route(s));
    if (!result?.ledger) return null;
    const { team, service } = C.inspect(s);
    const { ledgers, out } = result.ledger;
    return {
      bank: result.profit,
      goods: minus(next.civic.goods, s.civic.goods),
      stock: next.civic.goods,
      harvest: out.harvest,
      waste: out.waste,
      served: out.served,
      happy: out.happy,
      dry: out.thirsty,
      hungry: out.hungry,
      watered: team.housing.filter((b) => service.water[b.site]).length,
      homes: team.housing.length,
      capacity: team.capacity,
      remaining: C.pace - s.civic.tick,
      day: s.civic.day + 1,
      team,
      service,
      ledgers,
    };
  }
  function figures(g) {
    const district = F.district(g.s.buildings);
    const gross = g.yield;
    const received = g.shipment(F.route(g.s), 1).cargo;
    // Ask the same item, crew, provision and attribute pipeline used in
    // town. The bell's base bonus can be partially or wholly crit capped.
    const { hp, attack, pots, crit } = g.attributes;
    return {
      gross, received, hp, attack, pots, crit,
      links: district.links,
      trade: district.income,
      period: g.period,
      free: g.population - g.workers,
      people: g.population,
      capacity: C.room(g.s),
      lots: slots(g.hall),
      forge: g.forgeLimit,
      office: office(g.s),
    };
  }
  function changes(after, before) {
    return {
      gross: minus(after.gross, before.gross),
      received: minus(after.received, before.received),
      trade: minus(after.trade, before.trade),
      period: after.period - before.period,
      people: after.people - before.people,
      lots: after.lots - before.lots,
      forge: after.forge - before.forge,
      hp: after.hp - before.hp,
      attack: after.attack - before.attack,
      pots: after.pots - before.pots,
      crit: after.crit - before.crit,
      office: after.office && {
        bank: after.office.bank - (before.office?.bank || 0),
        goods: minus(after.office.goods, before.office?.goods),
        happy: after.office.happy - (before.office?.happy || 0),
        served: after.office.served - (before.office?.served || 0),
        watered: after.office.watered - (before.office?.watered || 0),
      },
    };
  }
  // A moved workshop can improve a home it just left and hurt a new
  // neighbour. Follow each original family through the layout, not the
  // address the family is leaving. Before opening, compare only local
  // culture and noise. Once open, use the city's complete live score.
  function housing(before, after, original, buildings) {
    const score = (side, houses, site) => {
      if (before.office) return side.office.service.amenities[site].score;
      const { culture, noise } = C.surroundings(houses, site);
      return culture.length - noise.length;
    };
    const homes = [];
    original.forEach((home, i) => {
      if (home.type !== 2) return;
      const from = home.site, to = buildings[i].site;
      const was = score(before, original, from), now = score(after, buildings, to);
      if (now !== was) homes.push({ from, to, was, now, change: now - was });
    });
    return homes;
  }
  function local(after, b, buildings) {
    const { office } = after, site = b.site;
    const links = after.links.filter((q) => q.from === site || q.to === site);
    const trade = F.trades.find((q) => q.producer === b.type || q.partner === b.type);
    const partner = trade && (trade.partner === b.type ? trade.producer : trade.partner);
    const neighbors = buildings.filter((other) => other.site !== site &&
      F.distance(F.plots[other.site], F.plots[site]) <= 8);
    const effects = C.surroundings(buildings, site);
    return {
      links,
      partner,
      adjacent: neighbors.map((other) => other.site),
      homes: neighbors.filter((other) => other.type === 2).map((other) => other.site),
      noise: effects.noise.length,
      culture: effects.culture.length,
      work: office?.team.hands.find((t) => t.b.site === site),
      family: office?.ledgers.find((q) => q.site === site),
      water: office?.service.water[site],
      market: office?.service.market[site],
      score: office?.service.amenities[site].score,
    };
  }

  /**
   * All transfers use the same layout routine as district planning.
   * @param {InstanceType<typeof F.World>} g Current world.
   * @param {number} from Source address.
   * @param {number} [to] Address to preview.
   * @param {number} [type] A vacant origin takes a new type. Occupied
   * origins only accept upgrades, omitting this argument.
   */
  function quote(g, from, to = from, type = undefined) {
    if (!g?.town || g.result || !unlocked(g, from) || !unlocked(g, to)) return null;
    const { s } = g, old = location(s, from), there = location(s, to);
    const build = !old;
    if (build ? there || type === undefined || !Number.isInteger(type) || type < 1 || !F.plans[type] :
      type !== undefined) return null;
    const kind = old?.type ?? type;
    const max = old?.level === 4;
    if (max && to !== from) return null;
    const move = !build && from !== to;
    // Never hand a live house to a projection. Ghost models may only
    // change the proposed storey or site, not the household's progress.
    const layout = structuredClone(move ? g.layout(from, to) : s.buildings);
    if (!layout) return null;
    let b = layout[s.buildings.indexOf(old)];
    if (build) {
      b = { type: kind, site: to, level: 1, turn: 0, skin: F.plans[kind].roof, style: 0 };
      layout.push(b);
    } else if (!max) b.level++;
    const price = max ? [] : build ? F.plans[kind].cost.slice() : g.upgradeCost(old);
    const short = price.map((v, i) => Math.max(0, v - s.stock[i]));
    const hall = !build && !max && b.type && b.level > g.hall ? b.level : 0;
    const hands = build && kind !== 2 ? Math.max(0, 2 + g.workers - g.population) : 0;
    const opens = build && kind >= 8 && !s.civic.open;

    // Both alternatives use the same free cargo space. Spending timber to
    // build is not extra mine output. Compare treasury and port stock against
    // doing nothing. On the first opening the baseline change is exactly zero.
    const stock = s.stock.map((v, i) => Math.max(0, v - (price[i] || 0)));
    const baseline = Object.create(g);
    baseline.s = { ...s, stock, buildings: structuredClone(s.buildings) };
    const table = Object.create(g);
    table.s = { ...s, buildings: layout, civic: { ...s.civic }, stock };
    if (opens && !C.found(table)) return null;
    const before = figures(baseline), after = figures(table);
    const q = {
      from, to, build, move, max, opens, price, short, hall, hands,
      swap: move && there ? structuredClone(there) : null,
      can: !max && !hands && !hall && !short.some(Boolean),
      before, after, buildings: layout, b,
      delta: changes(after, before),
      here: local(after, b, layout),
      housing: housing(before, after, s.buildings, layout),
    };
    if (!build && q.can) {
      slips.set(q, {
        g, s, old, there, from, to,
        form: form(s), refs: s.buildings.slice(),
      });
    }
    return q;
  }

  // Authorisation is bound to the exact house, neighbour, save and
  // printed price tier. A transferred or replayed slip cannot spend twice.
  // The very last check is World's normal upgrade. Its success is the only
  // point at which the already validated pair may exchange their sites.
  function upgrade(g, q, confirmed = false) {
    const t = slips.get(q);
    if (!t || !g.town || g.result || t.g !== g || t.s !== g.s) return false;
    const { old, there, from, to, refs } = t;
    if (from !== to && confirmed !== true) return false;
    if (form(g.s) !== t.form || refs.some((b, i) => g.s.buildings[i] !== b)) return false;
    if (from !== to && !g.layout(from, to)) return false;
    slips.delete(q);
    if (!g.upgrade(old)) return false;
    if (from !== to) {
      if (there) there.site = from;
      old.site = to;
    }
    return true;
  }
  return { quote, upgrade, sites, next, step, offers, changes };
})();
if (typeof module !== "undefined") module.exports = FrostPlotproof;
