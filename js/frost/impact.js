"use strict";
// An impact is expressed in the victim's coordinate frame so the same
// strike can bend a guard, a plated commander and the knight differently.
// The simulation owns interrupts, distance and protection windows.
const FrostImpact = (() => {
  const armor = typeof module !== "undefined" ? require("./armor") : FrostArmor;
  const dynamics = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const threat = typeof module !== "undefined" ? require("./threat") : FrostThreat;
  const missiles = typeof module !== "undefined" ? require("./missiles") : FrostMissiles;
  const wildlife = typeof module !== "undefined" ? require("./wild") : FrostWild;
  const cap = (n, a, b) => Math.max(a, Math.min(b, n));
  const schools = ["steel", "fire", "ice", "storm"];
  const zones = [
    ["荆藤斧卫", "渡林咒师", "棘冠守门人", "苔甲猎王"],
    ["炉渣重卫", "熔火祭师", "熔心暴君", "铸链监工"],
    ["霜锋守卫", "寒星法师", "无冕的霜王", "霜卷执笔者"],
  ];
  const limit = (e) =>
    e.toughness ||
    (e.anchor
      ? 0
      : e.kind === 2
        ? 430
        : e.elite
          ? 162
          : e.creature
            ? wildlife.beasts[e.creature - 1].force
            : e.kind === 1
              ? 74
              : 94);
  const typeFor = (source, zone) =>
    source === "frost" || source === "bannerIce" || source === "iceEcho" || source === "frostGate" || source === "beastFrost"
      ? 2
      : source === "meteor" ||
          source === "afterburn" ||
          source === "bannerFire" ||
          source === "starFire" ||
          source === "bombGate" ||
          source === "beastFire"
        ? 1
        : source === "chain" ||
            source === "discharge" ||
            source === "bannerArc" ||
            ["spark", "splash", "gravity", "collapse", "starArc", "astral"].includes(source)
          ? 3
          : source === "spell" || source === "missile"
            ? [0, 1, 2, 2, 3, 3, 2, 3, 1][zone]
            : 0;
  // -1 and +1 are the two shoulder plates, 0 protects the core. Once
  // both side plates are gone the central clasp can no longer hold.
  // A breach and a critical on the same strike still tear off one piece.
  // A forecast must not spend strain or detach a plate. Use the
  // ordinary load without crits or conditional bonuses. The actual
  // hit remains authoritative if the guard changes during windup.
  const heavyLoad = 1.18;
  const nextPlate = (e, side) => (e.dents === 2 ? 0 : e.dents === 1 ? -e.firstBreak : side);
  function projectedPlate(e, side, load) {
    if (e.anchor || e.shield || e.breach > 0 || e.dents >= 3 || e.hp <= 0) return null;
    if ((e.strain || 0) + heavyLoad * 53 * load < limit(e)) return null;
    return nextPlate(e, side > 0 ? -1 : 1);
  }
  function fracture(e, hit) {
    const damage = e.dents || 0;
    if (damage >= 3 || hit.defender || e.anchor || e.shield || !(e.max > 0)) return null;
    const threshold = [0.764, 0.463, 0.219][damage];
    if (
      !hit.wear?.broken &&
      !hit.broken &&
      !hit.lethal &&
      (!(hit.heavy || hit.crit) || e.hp / e.max > threshold)
    )
      return null;
    const side = hit.wear?.broken ? hit.wear.part : hit.side > 0 ? -1 : 1;
    const part = nextPlate(e, side);
    if (!damage) e.firstBreak = part;
    e.dents = damage + 1;
    return part;
  }
  function armour(g, e, origin = g.h) {
    if (e.gale) return (typeof module !== "undefined" ? require("./gale") : FrostGale).plated(e, origin) ? "bronze" : "scale";
    if (e.plunder != null) return e.plunder===2?(g.zone===0?"wood":"plate"):e.plunder===1?"leather":"plate";
    if (e.boarder != null) return e.boarder ? "leather" : "bronze";
    if (e.chainbearer) return "plate";
    if (e.marionette) return "bronze";
    if (e.tutor != null) return ["wood", "plate", "crystal"][e.tutor];
    const defender = e === g.h;
    return e.deep != null
      ? e.deep === 4
        ? "bell"
        : e.deep === 0 || (e.deep >= 2 && e.dents >= 2)
          ? "scale"
          : e.deep === 1
            ? "wood"
            : "plate"
      : e.carapace
        ? e.kind === 1
          ? "crystal"
          : "plate"
        : e.creature
          ? ["wood", "plate", "crystal"][e.creature - 1]
          : defender
            ? "plate"
            : e.anchor
              ? "crystal"
              : armor.standard(e.province ?? g.zone, e.kind);
  }
  function blow(
    g,
    e,
    origin,
    source,
    n,
    crit = false,
    school = 0,
    force = 1,
    stroke = -1,
    star = -1,
    pass = /** @type {{hand:number,last:boolean}|null} */ (null),
    temper = /** @type {{shock:boolean,power:number,pressure:number,material:string}|null} */ (null),
    pressure = 0,
    momentum = 1,
    aim = armor.frame(g, e, origin, source, stroke, pass, star),
    gap = 0,
    leverage = 0,
    range = -1,
  ) {
    const { defender, combo, direction, special, side, forward, sign } = aim;
    const transferred = force * (1 + leverage * 0.01);
    const boss = e.kind === 2,
      lethal = e.hp <= 0;
    // Early edges pull across the body so their own recoil cannot push
    // the target out of reach. The last pass carries the full shove.
    const returning = pass && !pass.last;
    const muted =
      source.startsWith("banner") ||
      source.endsWith("Gate") ||
      source.startsWith("soul") ||
      source === "beastFire" ||
      source === "gravity" ||
      source === "splash" ||
      source === "starArc" ||
      source === "starFire" ||
      source === "echo" ||
      source === "astral" ||
      source === "toll" ||
      source === "sigil" ||
      source === "scorch";
    const weight =
      (returning
        ? 0.921
        : special
          ? heavyLoad
          : combo === 1
            ? 0.75
            : combo === 0
              ? 0.68
              : muted
                ? 0.32
                : 0.73) + (crit ? 0.29 : 0);
    // Strain uses weapon force. The visible stagger, point impulse and
    // initial shove also follow the arrow that actually arrived, even if
    // the archer is already drawing the next shot.
    const motion = momentum * (aim.entry?.tip?.force ?? 1);
    const strength = cap(weight * motion * (lethal ? 1.12 : 1), 0.24, 1.64);
    let broken = false;
    const solid = force > 0 && !defender && !lethal && !e.shield && !e.anchor;
    const canPush = solid && !boss && !(e.deep >= 2);
    if (solid && !(e.breach > 0)) {
      const amount = weight * (special ? 53 : combo >= 0 ? 34 : 23) * transferred;
      e.strain = Math.min(limit(e), (e.strain || 0) + amount + (temper?.pressure || 0) + pressure);
      e.strainDelay = 1.25;
      if (e.strain >= limit(e)) {
        e.strain = 0;
        broken = true;
        e.breach = boss ? 1.66 : 1.25;
        if (!boss) {
          e.wind = null;
          e.cool = Math.max(e.cool, 0.7);
          e.stun = Math.max(0.51, e.stun);
          e.staggered = 0.51;
        }
        g.breaks++;
      }
    }
    const hit = {
      point: /** @type {ReturnType<typeof dynamics.contact>|null} */ (null),
      x: e.x,
      z: e.z,
      angle: direction,
      facing: aim.facing,
      side,
      forward,
      gap,
      leverage,
      range,
      local: aim.part,
      entry: aim.entry,
      tip: aim.entry?.tip,
      wear: /** @type {ReturnType<typeof armor.strain>} */ (null),
      yaw: sign,
      force: strength,
      star,
      school,
      source,
      combo,
      part: /** @type {null|number} */ (null),
      crit,
      n,
      lethal,
      broken,
      defender,
      fromX: origin.x,
      fromZ: origin.z,
      heavy: special || broken,
      pommel: origin.pommel === true,
      boss,
      creature: e.creature || 0,
      shell: e.carapace ? e.kind + 1 : 0,
      deep: e.deep,
      throughGuard:
        defender &&
        ((source === "missile" && origin.board === null) ||
          (source === "claw" && origin.striking?.board === null)),
      incoming: defender && source === "claw" ? origin.striking : null,
      plume: origin.plume,
      round: origin.round,
      fang: origin.fang,
      pincer: origin.pincer,
      heat: origin.heat,
      wave: defender && source === "spell" ? origin.quake : null,
      material: armour(g, e, origin),
      temper,
    };
    if (!muted && force > 0 && source !== "direct") {
      if (school === 0) {
        // The strike loads the outside shell. A subsequent blow on a bare
        // spot meets its physical backing instead.
        const face = e.hollow != null ? dynamics.materials[e.hollow] : hit.material;
        hit.wear = armor.strain(e, aim, force, face, crit, leverage, hit.tip?.wear ?? 1);
      }
      // A bite below the belt can break the stance without ejecting
      // an unrelated shoulder plate or unlocking the chest.
      if (!hit.fang?.leg && !hit.pincer) hit.part = fracture(e, hit);
    }
    const edge = dynamics.respond(g, e, hit, muted && !hit.heat);
    if (canPush && (!e.hunt || broken) && (broken || !(e.breach > 0) || pass?.last)) {
      // A short finisher uses the ferrule as a lever. This enters the
      // normal impulse path, including mass, drag, walls and other bodies.
      const press = hit.pommel && combo === 2;
      const strength = press
        ? 12.24
        : broken
          ? 9.156
          : special
            ? 5.131
            : crit
              ? 2.863
              : combo >= 0
                ? 1.316
                : 0.54;
      const speed = returning
        ? Math.min(1.32, strength)
        : (strength * motion * cap(0.878 + edge.speed * 0.127, 0.887, 1.237)) / Math.sqrt(edge.mass);
      const theta = returning
        ? direction - pass.hand * 1.61
        : direction + (edge.push - direction) * (edge.drop ? 0.287 : 0.477);
      if (hit.heat && !broken) {
        // A second pulse adds to momentum. It cannot reset a stronger
        // launch, turn a radial impact toward the knight, or reroll loot.
        const kick = Math.min(4.1, force * 3.87) / Math.sqrt(edge.mass);
        e.knockX = (e.knockX || 0) + Math.sin(edge.push) * kick;
        e.knockZ = (e.knockZ || 0) + Math.cos(edge.push) * kick;
        dynamics.startThrow(g, e, Math.hypot(e.knockX, e.knockZ));
      } else {
        const angle = hit.heat || hit.fang || hit.pincer ? edge.push : theta;
        e.knockX = Math.sin(angle) * speed;
        e.knockZ = Math.cos(angle) * speed;
        dynamics.startThrow(g, e, speed);
      }
    }
    // A small tick cannot erase the longer motion of a recent heavy blow.
    if (
      lethal ||
      broken ||
      !e.reaction ||
      e.reaction.life <= 0.12 ||
      e.reaction.hit.force <= strength ||
      (pass && !e.reaction.hit.broken)
    ) {
      const span = broken ? 0.43 : special ? 0.316 : crit ? 0.258 : muted ? 0.143 : 0.213;
      e.reaction = { hit, life: span, span };
    }
    if (e.hunt && (e.stun > 0 || broken || lethal)) wildlife.interrupt(g, e);
    g.emit("contact", hit);
    return hit;
  }
  function decay(unit, dt) {
    dynamics.decay(unit, dt);
    if (unit.reaction) {
      unit.reaction.life -= dt;
      if (unit.reaction.life <= 0) unit.reaction = null;
    }
    if (unit.opening > 0) unit.opening = Math.max(0, unit.opening - dt);
    if (unit.turned && !unit.opening) unit.turned = false;
    if (unit.breach > 0) unit.breach = Math.max(0, unit.breach - dt);
    if (unit.strainDelay > 0) unit.strainDelay -= dt;
    else if (unit.strain) unit.strain = Math.max(0, unit.strain - dt * limit(unit) * 0.225);
    if (unit.staggered > 0) unit.staggered = Math.max(0, unit.staggered - dt);
  }
  function step(g, e, dt, integrated = false, prior = /** @type {any} */ (null)) {
    decay(e, dt);
    if (!integrated) dynamics.travel(g, e, dt);
    if (!e.wind) return false;
    if (e.stun > 0 || e.hp <= 0) {
      e.wind = null;
      e.cool = 0.42;
      return true;
    }
    if (!e.wind.ranged) return threat.advance(g, e, e.wind, dt, prior);
    if ((e.wind.t -= dt) > 0) return true;
    const w = e.wind;
    e.wind = null;
    if (w.orb) missiles.loose(g, e, w);
    else {
      e.swing = 0.32;
      g.fire(e, w.angle, 5.5, undefined, -w.t);
      e.cool = 1.933;
    }
    return true;
  }
  function prepare(g, e, enraged = false) {
    e.opening = 0;
    e.turned = false;
    e.arcCast = null;
    e.wind =
      e.kind === 2 && (g.vigil ? !e.marionette : g.zone >= 0 && g.zone < 3 && !g.delve && !g.wreck && !g.siege)
        ? threat.challenge(g, e, enraged)
        : e.kind !== 1
          ? threat.start(g, e)
          : e.squad || e.province != null
            ? missiles.channel(g, e)
            : { angle: e.angle, t: 0.401, max: 0.401, ranged: true, range: 7.5 };
    g.emit("readyStrike", e);
  }
  return { zones, schools, limit, projectedPlate, typeFor, armour, blow, decay, step, prepare };
})();
if (typeof module !== "undefined") module.exports = FrostImpact;
