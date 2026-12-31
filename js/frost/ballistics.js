"use strict";
// World-space shots, separate from hostile missiles. A volley shares a hit
// set so even point-blank fan shots cannot multiply a single-target hit.
// Flight and gravity wells live only for the current encounter.
const FrostBallistics = (() => {
  const armor = typeof module !== "undefined" ? require("./armor") : FrostArmor;
  const reflect = typeof module !== "undefined" ? require("./ricochet") : FrostRicochet;
  const crates = typeof module !== "undefined" ? require("./crates") : FrostCrates;
  const conditions = typeof module !== "undefined" ? require("./conditions") : FrostConditions;
  const physics = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const course = typeof module !== "undefined" ? require("./range") : FrostRange;
  const tips = typeof module !== "undefined" ? require("./fletching") : FrostFletching;
  const surface = typeof module !== "undefined" ? require("./impact") : FrostImpact;
  const bulwark = typeof module !== "undefined" ? require("./bulwark") : FrostBulwark;
  const bow = 3,
    staff = 4;
  const ranged = (id) => id === bow || id === staff;
  const basic = (source) => source === "arrow" || source === "spark";
  const reach = (id) => (id === bow ? 12.6 : id === staff ? 10.45 : 0);
  const distance = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
  const angle = (p, q) => Math.atan2(q.x - p.x, q.z - p.z);
  const clamp = (n, l, h) => Math.min(h, Math.max(l, n));
  const direction = (p, a, d) => ({ x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d });
  const live = (e) => e && e.hp > 0 && !e.shield;
  const state = () => ({
    draw: /** @type {any} */ (null),
    snap: /** @type {{x:number,z:number,rise:number,speed:number,age:number,charge:number,yaw:number}|null} */ (
      null
    ),
    flying: /** @type {any[]} */ ([]),
    wells: /** @type {any[]} */ ([]),
    serial: 0,
  });
  function interrupt(g) {
    const a = g.art.volley;
    if (!a) return;
    // Only the wind-up can forfeit the chain. Released shots keep their own combo.
    if (a.draw) g.combo = 0;
    a.draw = null;
    a.snap = null;
  }
  const clear = (g) => {
    interrupt(g);
    g.art.volley = state();
  };
  function line(g, a, b) {
    if (g.range || g.vigil || g.raid || g.boarding || physics.training(g)) return g.clearSight(a, b);
    if (!g.trail && !g.delve) return true;
    const n = Math.ceil(distance(a, b) / 0.162);
    for (let i = 1; i <= n; i++)
      if (!g.combatFloor(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false;
    return true;
  }
  function extent(g, p, yaw, d) {
    if(g.vigil || g.raid || g.boarding) {
      const block=physics.obstacle(g,p,direction(p,yaw,d),.081);
      return block?Math.max(0,block.at-.041):d;
    }
    if (!g.range && !g.trail && !g.delve && !g.siege && !g.wreck && !physics.training(g)) return d;
    for (let k = 0.08; k <= d; k += 0.106) {
      const stop = direction(p, yaw, k);
      if (!g.combatFloor(stop.x, stop.z)) return Math.max(0, k - 0.134);
    }
    return d;
  }
  function choose(g, id, p) {
    const enemy = g.opponent;
    const free = p && distance(g.h, p) > 0.168;
    const target = free ? (crates.has(g, p) ? null : g.nearest(p, 1.36)) : enemy;
    const aim = free
      ? g.practice?.range && p === reflect.board
        ? { x: p.x, z: p.z + p.d + reflect.margin }
        : p
      : enemy;
    const yaw = aim ? angle(g.h, aim) : g.h.angle;
    return { yaw, target, free, enemy, range: reach(id) };
  }
  // Short anticipation for the arms. Damage, mana, hit sounds, hit stop and
  // marks occur at impact, even when the target has moved in the meantime.
  const drawTime = (id, beat = 1) => (id === bow ? tips.wind(beat) : 0.128 * beat);
  function draw(g, id, p, power) {
    const { h } = g,
      a = g.art.volley;
    const beat = g.attributes?.balance?.beat ?? 1;
    const start = drawTime(id, beat);
    h.swing = 0.32 * beat;
    const aim = choose(g, id, p);
    h.angle = aim.yaw;
    a.snap = null;
    a.draw = {
      id,
      combo: h.combo,
      yaw: h.angle,
      target: aim.target,
      range: aim.free ? distance(h, p) : aim.target ? distance(h, aim.target) : undefined,
      power,
      life: start,
      span: start,
      kind: g.s.discipline.path[0],
      serial: ++a.serial,
    };
    g.emit("nock", { id, combo: h.combo });
  }
  function shape(g, id, charge) {
    const { h, art: a } = g;
    const target = a.aim || g.opponent;
    const span = id === bow ? tips.span(true) : 10.65;
    let d = id === bow ? 0 : clamp(target ? distance(h, target) : 6.1, 0.72, span - 0.16);
    d = extent(g, h, h.angle, d);
    let dest = direction(h, h.angle, d);
    if (id === staff && !g.range && !g.raid && !g.vigil && !g.boarding && !g.trail && !g.delve && !g.siege && !g.wreck) {
      if (g.zone === 3) dest = { x: clamp(dest.x, -9.65, 9.65), z: clamp(dest.z, -8.7, 8.7) };
      else {
        const r = Math.hypot(dest.x, dest.z);
        const rim=g.prism?9.87:10.6;
        if (r > rim) dest = { x: (dest.x * rim) / r, z: (dest.z * rim) / r };
      }
    }
    const half = 0.344 + 0.298 * charge;
    const count = charge >= 0.999 ? 9 : 7;
    return {
      ...dest,
      id,
      angle: h.angle,
      r: id === bow ? tips.width(charge) : 2.54 + 1.8 * charge,
      origin: { x: h.x, z: h.z },
      charge,
      length: span,
      range: id === bow && target ? distance(h, target) : undefined,
      half,
      count,
    };
  }
  function radius(g, e) {
    if (e.hollow != null) return physics.profile(g, e)[0] + 0.081;
    if (e.deep != null) return [0.68, 0.74, 1.12, 1.12, 1.787][e.deep];
    if (e.anchor) return 0.724;
    if (e.kind === 2) return g.zone === 3 || g.siege ? 1.811 : g.zone === 4 ? 1.22 : 0.894;
    return e.creature ? (e.creature === 2 ? 0.856 : 0.729) : e.elite ? 0.673 : 0.501;
  }
  function offsets(n, half) {
    const a = [0],
      k = Math.floor(n / 2);
    for (let i = 1; i <= k; i++) a.push((-i * half) / k, (i * half) / k);
    return a;
  }
  function covers(p, e, r = 0.501) {
    if (p.id === staff) return distance(e, p) <= p.r;
    const dx = e.x - p.x,
      dz = e.z - p.z,
      d = distance(p, e);
    return offsets(p.count, p.half).some((turn) => {
      const u = p.angle + turn,
        s = Math.sin(u),
        c = Math.cos(u);
      return dx * s + dz * c >= -0.14 && Math.abs(dx * c - dz * s) <= p.r + r && d <= p.length + p.r + r;
    });
  }
  function riseFor(g, speed, range, limit) {
    return tips.elevation(speed, g.practice?.range ? undefined : (range ?? 8.25) - 0.85, undefined, limit);
  }
  function nocked(g) {
    const d = g.art.volley.draw;
    const held = g.art.held;
    if (!(held || d?.id === bow) || (g.s.equip[0].imprint?.skin ?? 0) !== bow) return null;
    const aim = g.art.aim || g.opponent;
    const range = held ? (aim ? distance(g.h, aim) : undefined) : d?.range;
    const speed = tips.launch(g.attributes?.head ?? 0, 1, !!held).speed;
    const profile = { rise: riseFor(g, speed, range, tips.span(!!held)) };
    const t = tips.lead / speed;
    return {
      pitch: Math.atan(slope(t, speed, profile)),
      y: height(bow, t, profile),
      z: tips.lead + tips.nose,
    };
  }
  // Power stroke starts at release. Until the central arrow has
  // cleared the braced string, keep the nock at its moving tail in
  // actor space, even when the archer is stepping or changing yaw.
  function recovery(g) {
    const s = g.art.volley.snap;
    if (!s || s.age >= 0.31 || g.h.dash > 0 || g.h.cast > 0) return null;
    const h = g.h,
      sn = Math.sin(h.angle),
      cs = Math.cos(h.angle);
    const dx = s.x - h.x,
      dz = s.z - h.z;
    const yaw = Math.atan2(Math.sin(s.yaw - h.angle), Math.cos(s.yaw - h.angle));
    const side = Math.sin(yaw),
      along = Math.cos(yaw);
    const travel = tips.lead / s.speed;
    const pitch = Math.atan(slope(travel, s.speed, s));
    const muzzle = tips.lead + tips.nose;
    const t = travel + s.age;
    const angle = Math.atan(slope(t, s.speed, s));
    const rear = muzzle + s.age * s.speed - tips.shaft * Math.cos(angle);
    const x = dx * cs - dz * sn,
      z = dx * sn + dz * cs;
    return {
      line: { x: x + side * muzzle, y: height(bow, travel, s), z: z + along * muzzle, pitch, yaw },
      tail: { x: x + side * rear, y: height(bow, t, s) + tips.shaft * Math.sin(angle), z: z + along * rear },
      age: s.age,
      speed: s.speed,
      charge: s.charge,
    };
  }
  function loose(g, o, h = g.h) {
    const a = g.art.volley;
    const arc = o.id === bow;
    const mult = o.kind === 2;
    // Snapshot the fitted head at release. A different loadout, a
    // second volley or a bank cannot replace a shaft already in flight.
    const head = arc ? (g.attributes?.head ?? 0) : 0;
    const taken = new Set();
    const flight = tips.volley(head, arc ? o.combo : 0, o.charged ? o.charge : -1);
    const limit = arc ? flight.length : reach(o.id) + 0.61;
    const rise = arc ? riseFor(g, flight.speed, o.range, limit) : 0;
    if (arc)
      a.snap = {
        x: h.x,
        z: h.z,
        yaw: o.yaw,
        age: 0,
        speed: flight.speed,
        rise,
        charge: o.charged ? o.charge : -1,
      };
    const turns = o.charged ? offsets(o.count, o.half) : mult ? offsets(3, 0.281) : [0];
    const trial = arc && g.practice?.shooting ? course.release(g, o.serial) : null;
    if (arc && g.trace?.arrows) g.trace.arrows.shots += turns.length;
    for (const turn of turns) {
      const heading = o.yaw + turn;
      a.flying.push({
        id: o.id,
        serial: o.serial,
        trial,
        x: h.x,
        z: h.z,
        ox: h.x,
        oz: h.z,
        yaw: heading,
        wing: turn !== 0,
        t: 0,
        left: limit,
        rise,
        lead: arc ? tips.lead : 0,
        speed: arc ? flight.speed : 16.85,
        head,
        r: arc ? flight.r : 0.277,
        combo: o.combo,
        kind: o.kind,
        charge: o.charged ? o.charge : -1,
        force: o.force || (arc ? 0.843 : 0.736),
        power: o.power * (mult && (turn || !o.charged) ? 0.822 : 1),
        penetrate: flight.count,
        taken,
        target: turn || arc ? null : o.target,
        origin: { x: h.x, z: h.z },
        source: o.charged ? "salvo" : arc ? "arrow" : "spark",
      });
    }
    g.emit("loose", { id: o.id, x: h.x, z: h.z, angle: o.yaw, combo: o.combo, charged: !!o.charged });
  }
  function unleash(g, p, power, force) {
    const a = g.art.volley;
    if (p.id === bow) {
      loose(g, { ...p, yaw: p.angle, serial: ++a.serial, charged: true, kind: 0, combo: 2, power, force });
    } else {
      const well = { ...p, serial: ++a.serial, life: 1.47, t: 0, next: 0, power, force, step: 0 };
      a.wells.push(well);
      g.emit("vortex", well);
    }
  }
  function height(id, t, shot = /** @type {Parameters<typeof tips.altitude>[1]} */ (null)) {
    if (id === bow) return tips.altitude(t, shot);
    const f = Math.min(1, t * 2.53);
    return 1.775 - 0.643 * f + 0.118 * Math.sin(Math.PI * f);
  }
  // Downward slope of the flight-height curve. The shaft and embedded
  // arrow share this tangent at the swept entry, also after a bank.
  function slope(t, speed, shot = /** @type {Parameters<typeof tips.altitude>[1]} */ (null)) {
    return -tips.vertical(t, shot) / speed;
  }
  function contact(g, shot, e, origin) {
    const basicHit = basic(shot.source),
      final = shot.combo === 2;
    const execute = shot.kind === 3 && (e.hp / e.max < 0.35 || e.breach > 0);
    // Store the combo on the missile. The attacker can begin the next
    // stroke (or turn around) before a projectile reaches its target.
    shot.taken.add(e);
    const before = e.hp;
    let tip = /** @type {ReturnType<typeof tips.resolve>|null} */ (null);
    if (shot.id === bow) {
      const id = shot.head ?? 0;
      origin.head = id;
      origin.shaftYaw = shot.yaw;
      if (origin.entry) {
        const m = physics.backing(g, e, surface.armour(g, e), origin.arrowSide);
        const gap = armor.gone(e, armor.slot(origin.arrowSide));
        const incidence = Math.cos(origin.entry.bearing - origin.entry.yaw);
        tip = origin.entry.tip = tips.resolve(id, m, incidence, shot.penetrate, gap);
      }
    }
    const hits = g.tally?.hits;
    const blocked = g.hit(
      e,
      shot.power * (execute ? 1.4 : 1) * (tip?.harm ?? 1),
      shot.source,
      origin,
      shot.force * (tip?.force ?? 1),
      shot.combo,
    );
    // A fan shares the target exclusion set, never the number of
    // contacts. Count a guard only if it stopped this shaft completely.
    const record = g.trace?.arrows;
    if (shot.id === bow && record && (blocked || g.tally.hits > hits)) {
      const n = (shot.contacts = (shot.contacts ?? 0) + 1);
      if (n === 1) record.connected++;
      if (n === 2) record.multi++;
      if (blocked) record.stopped++;
      else record.bodies++;
      record.best = Math.max(record.best, n);
      if (!blocked && shot.trial) course.strike(shot.trial, e, tip);
    }
    if (shot.after && e.hp < before) {
      g.tally.bankHits++;
      g.emit("bankHit", { e, energy: shot.after.energy });
    }
    if (blocked) return false;
    if (basicHit) {
      g.h.mp = Math.min(100, g.h.mp + 6 + g.attributes.m.drain);
      if (execute) g.heal(Math.ceil(g.attributes.hp * 0.02));
      if (conditions.ice(e) > 0 && g.canShatter) {
        g.canShatter = false;
        g.triggerSigil(2, e);
      }
      if (final && shot.id === staff) {
        const r = 2.891;
        g.emit("starburst", { x: e.x, z: e.z, r });
        for (const other of g.enemies) {
          if (!live(other) || shot.taken.has(other) || distance(e, other) > r || !line(g, e, other)) continue;
          shot.taken.add(other);
          g.hit(other, shot.power * 0.498, "splash", e, 0.67);
        }
      }
      const crest = g.s.tide.crest;
      if (final && crest && !shot.taken.has(g.h)) {
        shot.taken.add(g.h);
        const r = 3.21 + crest * 0.51;
        g.emit("tidalCut", { x: e.x, z: e.z, angle: shot.yaw, r, style: g.s.tide.style });
        for (const other of g.enemies)
          if (live(other) && distance(e, other) <= r && line(g, e, other))
            g.hit(other, shot.power * 0.35 * crest, "echo", e);
      }
    }
    if (tip && tip.result !== "exit") return false;
    shot.power *= tips.styles[shot.head ?? 0].through;
    return --shot.penetrate > 0;
  }
  // Flights are broken into short straight segments for steering and
  // scenery. The body intersection inside each segment is continuous:
  // v is the relative displacement per metre of projectile travel.
  function touch(x, z, vx, vz, r) {
    const c = x * x + z * z - r * r,
      dot = x * vx + z * vz;
    if (c <= 0) return 0;
    if (dot <= 0) return Infinity;
    const square = vx * vx + vz * vz;
    const det = dot * dot - square * c;
    return det < 0 ? Infinity : c / (dot + Math.sqrt(det));
  }
  function fly(g, o, dt, previous, span, release = /** @type {number|null} */ (null)) {
    // The tip is already ahead of the archer at full draw. Sweep that
    // reach once against the interpolated release pose, then advance the
    // free arrow. The initial segment costs range but no simulation time.
    if (o.lead) {
      const time = o.lead / o.speed;
      o.lead = 0;
      if (!fly(g, o, time, previous, span, dt)) return false;
    }
    if (dt <= 0 || span <= 0) return true;
    const travel = Math.min(o.left, dt * o.speed);
    const steps = Math.max(1, Math.ceil(travel / 0.178)),
      d = travel / steps;
    const rate = release == null ? 1 / (span * o.speed) : 0;
    const fraction = release == null ? 1 : clamp(1 - release / span, 0, 1);
    o.t += dt;
    for (let k = 0; k < steps; k++) {
      const remaining = dt * o.speed - d * k;
      if (o.target && live(o.target) && g.enemies.includes(o.target)) {
        const t = o.target,
          start = previous?.get(t);
        const aim = start
          ? { x: t.x + (start.x - t.x) * rate * remaining, z: t.z + (start.z - t.z) * rate * remaining }
          : t;
        const turn = angle(o, aim) - o.yaw;
        const cap = d * 0.366;
        o.yaw += clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -cap, cap);
      }
      const sn = Math.sin(o.yaw),
        cs = Math.cos(o.yaw),
        x = o.x + sn * d,
        z = o.z + cs * d;
      // The missile grazes a much smaller margin than a walking hero.
      // Process nearer creatures first even on the final short segment.
      const yard = physics.training(g);
      const block = g.range || g.vigil || g.raid || g.boarding || g.delve || yard
        ? physics.obstacle(g, o, { x, z }, reflect.margin) : null;
      if (g.range && !block && !g.clearSight(o, { x, z }, reflect.margin)) return false;
      const stop = block ? Math.min(d, block.at) : d;
      if (
        !block &&
        ((g.trail && !g.combatFloor(x, z)) ||
          (yard && Math.hypot(x, z) >= 10.7) ||
          (g.delve &&
            !(typeof module !== "undefined" ? require("./catacomb") : FrostCatacomb).inside(
              g.delve.map,
              x,
              z,
              0.056,
            )))
      )
        return false;
      const contacts = [];
      for (const e of g.enemies) {
        if (!live(e) || o.taken.has(e)) continue;
        const prior = previous?.get(e);
        const vx = prior ? (e.x - prior.x) * rate : 0,
          vz = prior ? (e.z - prior.z) * rate : 0;
        const offX = prior ? (prior.x - e.x) * (1 - fraction) : 0,
          offZ = prior ? (prior.z - e.z) * (1 - fraction) : 0;
        const dx = e.x + offX - o.x - vx * remaining,
          dz = e.z + offZ - o.z - vz * remaining;
        if (o.trial && o.trial.runner === e.runner)
          course.pass(o.trial, sn, cs, dx, dz, vx, vz, stop, radius(g, e) + o.r);
        let ray = /** @type {{x:number,y:number,z:number,side:number}|null} */ (null),
          at = Infinity;
        if (o.id === bow && e.buckler) {
          const change = e.angle - (prior?.angle ?? e.angle);
          const drift = { vx, vz, remaining, spin: Math.atan2(Math.sin(change), Math.cos(change)) * rate };
          const shield =
            release != null && prior
              ? { ...e, x: e.x + offX, z: e.z + offZ, angle: armor.facing(prior, e, fraction) }
              : e;
          const hit = bulwark.flight(shield, o, sn, cs, height, drift);
          if (hit) {
            if (hit.at > d + 1e-9) continue;
            ray = hit.mark;
            at = hit.at;
          }
        }
        if (!ray) {
          if (dx * sn + dz * cs < -0.126) continue;
          at = touch(dx, dz, sn - vx, cs - vz, radius(g, e) + o.r);
          if (at > d + 1e-9) continue;
        }
        if (block && at >= stop) continue;
        const tx = (remaining - at) * vx - offX,
          tz = (remaining - at) * vz - offZ;
        const centre = { x: e.x - tx, z: e.z - tz };
        if (
          yard
            ? physics.obstacle(g, o, centre, 0.057)
            : g.delve
              ? !(typeof module !== "undefined" ? require("./catacomb") : FrostCatacomb).line(
                  g.delve.map,
                  o,
                  centre,
                  0.057,
                )
              : !line(g, o, centre)
        )
          continue;
        const back = o.after ? Math.min(1.51, Math.max(0, at + distance(o, o.after) - 0.198)) : 1.51;
        // Resolve the arrow's own offset in the target's frame at the
        // point of entry, before translating the impulse to the final pose.
        const face = armor.facing(prior, e, fraction - (remaining - at) * rate);
        const hx = (sn - vx) * at - dx,
          hz = (cs - vz) * at - dz;
        const elapsed = Math.max(0, o.t - (remaining - at) / o.speed);
        const entry =
          o.id === bow && !ray
            ? {
                yaw: o.yaw,
                bearing: Math.abs(hx) + Math.abs(hz) < 0.0001 ? o.yaw : Math.atan2(-hx, -hz),
                twist: e.angle - face,
                slope: slope(elapsed, o.speed, o),
                height: height(o.id, elapsed, o),
              }
            : undefined;
        const origin = {
          entry,
          x: o.x + sn * (at - back) + tx,
          z: o.z + cs * (at - back) + tz,
          shieldRay: ray,
          shaftSlope: ray ? slope(elapsed, o.speed, o) : undefined,
          facingAtHit: face,
          arrowSide:
            o.id === bow
              ? (hz * Math.sin(face) - hx * Math.cos(face)) / Math.max(0.1, Math.hypot(hx, hz))
              : undefined,
        };
        contacts.push({ at, e, origin });
      }
      o.x = x;
      o.z = z;
      o.left -= d;
      if (contacts.length > 1) contacts.sort((a, b) => a.at - b.at);
      for (const { e, origin } of contacts) {
        if (g.result) return false;
        if (!live(e) || o.taken.has(e)) continue;
        if (!contact(g, o, e, origin)) return false;
      }
      if (block) {
        const time = Math.max(0, o.t - (remaining - stop) / o.speed);
        physics.clash(
          g,
          block,
          o.yaw,
          o.id,
          o.source === "salvo" && o.charge >= 0.999,
          false,
          null,
          (basic(o.source) ? (g.attributes?.balance?.beat ?? 1) : 1) * (o.head === 3 ? 1.419 : 1),
          height(o.id, time, o),
          o.id === bow ? (o.head ?? 0) : null,
        );
        const at = { x: x - sn * (d - stop), z: z - cs * (d - stop) };
        const left = o.left + d - stop,
          tail = (remaining - stop) / o.speed;
        if (reflect.skip(g, o, block, at, left, time)) return fly(g, o, tail, previous, span, release);
        if (o.id === bow && (block.material !== "wood" || o.head === 3)) {
          const dot = sn * block.nx + cs * block.nz;
          g.emit("arrowFall", {
            ...block,
            block: true,
            angle: o.yaw + Math.PI,
            y: Math.min(block.height - 0.113, height(o.id, time, o)),
            head: o.head ?? 0,
            split: o.head !== 3 && dot * o.speed > 16.27,
            speed: o.speed,
            slope: slope(time, o.speed, o),
            dot,
          });
        }
        return false;
      }
    }
    return o.left > 0.00001;
  }
  function pulse(g, w, burst) {
    const scale = burst ? 0.724 : 0.162;
    g.emit("pulseStar", { x: w.x, z: w.z, r: w.r, burst });
    for (const e of g.enemies) {
      if (!live(e) || distance(e, w) > w.r || !line(g, w, e)) continue;
      g.hit(e, w.power * scale, burst ? "collapse" : "gravity", w, w.force * (burst ? 1.07 : 0.17));
      if (!burst && live(e) && !e.anchor && e.kind !== 2) {
        const d = distance(e, w);
        if (d < 0.512) continue;
        const step = Math.min(0.679, d - 0.423) * (e.elite ? 0.47 : 1);
        g.moveBy(e, ((w.x - e.x) * step) / d, ((w.z - e.z) * step) / d);
      }
    }
  }
  function step(g, dt, previous = /** @type {Map<any,any>|null} */ (null)) {
    const a = g.art.volley;
    if (a.snap && (a.snap.age += dt) >= 0.31) a.snap = null;
    if (a.flying.length) a.flying = a.flying.filter((o) => fly(g, o, dt, previous, dt));
    if (a.draw) {
      a.draw.life -= dt;
      if (a.draw.life <= 1e-8) {
        const current = a.draw;
        a.draw = null;
        const n = a.flying.length;
        // A release in the middle of a step starts at the moving grip.
        const end = g.h,
          start = previous?.get(end);
        const back = dt > 0 ? clamp(-current.life / dt, 0, 1) : 0;
        loose(
          g,
          current,
          start ? { x: end.x + (start.x - end.x) * back, z: end.z + (start.z - end.z) * back } : end,
        );
        if (a.snap && current.id === bow) a.snap.age = back * dt;
        if (current.life < 0 || current.id === bow) {
          // Integrate just the time remaining after the release frame.
          const fresh = a.flying.splice(n);
          for (const o of fresh) if (fly(g, o, -current.life, previous, dt)) a.flying.push(o);
        }
      }
    }
    if (a.wells.length)
      a.wells = a.wells.filter((w) => {
        w.t += dt;
        while (w.step < 4 && w.t >= 0.063 + 0.321 * w.step) {
          pulse(g, w, false);
          w.step++;
        }
        if (w.t < w.life) return true;
        pulse(g, w, true);
        return false;
      });
  }
  return {
    height,
    nocked,
    recovery,
    riseFor,
    slope,
    bow,
    staff,
    ranged,
    basic,
    drawTime,
    reach,
    state,
    interrupt,
    clear,
    extent,
    choose,
    draw,
    shape,
    covers,
    unleash,
    loose,
    step,
    offsets,
    line,
  };
})();
if (typeof module !== "undefined") module.exports = FrostBallistics;
