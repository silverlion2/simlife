"use strict";
// Swivel guns. Fire control and movement share the same, fixed-step
// simulation. A warning disc is a committed landing position, not a
// homing attack. Deflected rounds travel back through open water.
const FrostGunnery = (() => {
  const H = typeof module !== "undefined" ? require("./leadline") : FrostLeadline;
  const { distance, bearing, turn, clamp, gap2 } = H;
  const { max, min, cos, sin, PI, hypot } = Math;
  const alive = (e) => e?.hp > 0;
  const range = 34;
  /** @param {object|null} extra */
  function emit(r, kind, p, n = 0, owner = 0, extra = null) {
    const items = r.events;
    if (items.length > 255) items.splice(0, 64);
    items.push({ kind, t: r.ticks, x: p.x, z: p.z, n, owner, extra });
  }
  function heal(r, boat, n) {
    if (!alive(boat) || boat.hp >= boat.max) return;
    const bonus = min(n, boat.max - boat.hp);
    boat.hp += bonus;
    emit(r, "repair", boat, bonus, boat === r.escort ? 1 : 0);
  }
  function hurt(r, boat, amount, why, p) {
    if (!alive(boat) || boat.inv > 0 || r.shield > 0 || r.won || r.failed) return;
    const n = min(boat.hp, Math.ceil(amount * [0.83, 1, 1.22][r.rank - 1]));
    boat.hp -= n;
    boat.inv = 0.92;
    const a = bearing(p, boat);
    if (boat === r.boat) {
      r.harm[why] = (r.harm[why] || 0) + n;
      boat.vx = boat.vx * 0.81 + sin(a) * 1.68;
      boat.vz = boat.vz * 0.81 - cos(a) * 1.68;
    }
    emit(r, "hurt", boat, n, boat === r.escort ? 1 : 0, { why, a });
    if (!boat.hp) r.failed = boat === r.escort ? "escort" : why;
  }
  function hit(r, e, n, kind = "cannon") {
    if (!alive(e) || (!n && e.type !== undefined)) return;
    if (e.type === undefined) {
      e.hp = 0;
      emit(r, "mine", e);
      return;
    }
    const large = e.type === "dread";
    if (large && e.shift > 0) return;
    if (large && kind === "cannon") {
      // An exposed muzzle is a weak point. The opposite battery still
      // has its shutters closed, but the pilot can always chip them.
      const weak = exposed(e, r.boat);
      n = e.broken > 0 ? n * 2 : weak ? n + 1 : max(1, n - 1);
    }
    n = min(large && e.port === 1 ? e.hp - e.max / 2 : e.hp, n);
    e.hp -= n;
    e.hit = 0.19;
    emit(r, "pierce", e, n, e.id, { kind });
    if (large && e.port === 1 && e.hp === e.max / 2) {
      e.aim = null;
      e.shift = 5;
      e.port = -1;
      e.wave = false;
      e.broken = e.bind = 0;
      e.cool = 0.6;
      e.vx = e.vz = 0;
      emit(r, "whistle", e, -1, e.id);
    }
    if (!e.hp) {
      e.aim = null;
      e.vx = e.vz = 0;
      emit(r, "sink", e, e.type === "dread" ? 2 : e.type === "winch" ? 1 : 0, e.id);
      r.destroyed++;
    }
  }
  function exposed(e, p) {
    return sin(bearing(e, p) - e.angle) * e.port > 0.36;
  }
  function target(r, aim = null, reach = range, heavy = false) {
    const b = r.boat;
    let best = Infinity,
      pick = null;
    function check(e, weight) {
      if (!alive(e) || e.shift > 0) return;
      const d = distance(b, e);
      if (d > reach + e.r || !H.clear(r.map, b, e)) return;
      const dx = aim ? distance(e, aim) : 0;
      const a = aim ? Math.abs(turn(bearing(b, aim) - bearing(b, e))) : 0;
      const score = aim ? (dx < e.r + 2 ? dx : 20 + a * 10 + 0.15 * d) : weight + d;
      if (score < best) {
        best = score;
        pick = e;
      }
    }
    for (const e of r.map.guns) check(e, e.type === "winch" && e.at === r.index ? -14 : e.aim ? -5 : 0);
    if (!heavy) for (const m of r.map.mines) check(m, distance(b, m) < 9 ? -28 : 16);
    return pick;
  }
  function outbound(r, start, e, n, kind) {
    const d = distance(start, e);
    const flight = clamp(d / (kind === "return" ? 33 : 42), 0.11, 1.53);
    const x = e.x + (e.vx || 0) * flight,
      z = e.z + (e.vz || 0) * flight;
    r.shots.push({
      start: { x: start.x, z: start.z },
      x: start.x,
      z: start.z,
      end: { x, z },
      elapsed: 0,
      flight,
      n,
      kind,
      to: e,
      removed: false,
    });
    emit(r, kind === "return" ? "reflect" : "salvo", start, n, 0, { x, z, kind });
  }
  function shoot(r, aim = null) {
    if (r.reload > 0) return false;
    const e = target(r, aim);
    if (!e) return false;
    r.rounds++;
    const fire = r.proa === 2 && r.rounds % 3 === 0;
    outbound(r, r.boat, e, fire ? 6 : 3, fire ? "flame" : "cannon");
    r.reload = 0.79 - r.ship * 0.024;
    r.lastGun = bearing(r.boat, e);
    r.boat.vx -= sin(r.lastGun) * 0.27;
    r.boat.vz += cos(r.lastGun) * 0.27;
    return true;
  }
  function blast(r, p, radius, n, skip) {
    for (const obj of [r.map.guns, r.map.mines])
      for (const e of obj)
        if (alive(e) && e !== skip && distance(p, e) < radius + e.r && H.clear(r.map, p, e))
          hit(r, e, n, "blast");
  }
  function call(r) {
    if (r.signal > 0) return false;
    const b = r.boat,
      id = r.crew.route;
    if (id === 0) {
      r.ropes = 10;
      for (const e of r.map.guns) if (alive(e) && distance(b, e) < 36) e.bind = 5;
    }
    if (id === 1) {
      const e = target(r, null, 52, true) || target(r, null, 52, false);
      if (!e) return false;
      outbound(r, b, e, 11, "barrage");
    }
    if (id === 2) r.freeze = 8;
    if (id === 3) {
      heal(r, b, Math.ceil(b.max * 0.3));
      if (r.escort) heal(r, r.escort, Math.ceil(r.escort.max * 0.3));
      r.shield = 2;
    }
    r.signal = r.crew.cooldown;
    emit(r, "call", b, id);
    return true;
  }
  function reflect(r, shot) {
    if (shot.removed) return;
    shot.removed = true;
    r.deflected++;
    const e = shot.from;
    if (alive(e)) {
      e.broken = 2.1;
      outbound(r, shot, e, 5, "return");
    } else emit(r, "splash", shot, 1);
    if (r.proa === 3) {
      heal(r, r.boat, 5);
      heal(r, r.escort, 5);
    }
  }
  function ring(r) {
    if (r.bell > 0) return false;
    const b = r.boat,
      radius = r.pulse;
    r.bell = 3.6;
    r.pulsing = 0.45;
    emit(r, "bell", b, radius);
    blast(r, b, radius, 0, null);
    for (const e of r.map.guns)
      if (alive(e) && distance(b, e) < radius + e.r && H.clear(r.map, b, e)) {
        e.bind = max(0.64, e.bind);
        e.broken = max(e.broken, 0.73);
      }
    if (alive(r.escort) && distance(b, r.escort) < radius + 1.7) heal(r, r.escort, 8);
    for (const floe of r.map.crossings)
      if (distance(floe, b) < floe.r + radius) {
        if (!floe.gone) emit(r, "thaw", floe, floe.r);
        floe.gone = 4.7;
      }
    for (const s of r.shots) if (s.kind === "hostile" && distance(b, s) <= radius) reflect(r, s);
    return true;
  }
  function travel(r, dt, enemyDt) {
    // A shot can spawn its own reflected shot. Defer integration of the
    // new object until next tick so it starts at the contact point.
    const list = r.shots;
    for (let j = list.length - 1; j >= 0; j--) {
      const s = list[j],
        hostile = s.kind === "hostile";
      if (s.removed) {
        list.splice(j, 1);
        continue;
      }
      const prev = { x: s.x, z: s.z };
      s.elapsed += hostile ? enemyDt : dt;
      const t = min(1, s.elapsed / s.flight);
      s.x = s.start.x + (s.end.x - s.start.x) * t;
      s.z = s.start.z + (s.end.z - s.start.z) * t;
      if (!H.clear(r.map, prev, s, 0.024)) {
        emit(r, "splash", s, 0);
        list.splice(j, 1);
        continue;
      }
      if (hostile) {
        if (r.pulsing > 0 && gap2(prev, s, r.boat) < r.pulse ** 2) reflect(r, s);
        else if (t >= 1) {
          emit(r, "splash", s, s.r);
          if (distance(s, r.boat) <= s.r + 1.4) {
            if (s.hook && alive(s.from) && !r.shield) {
              s.from.tether = 2.75;
              emit(r, "hook", s.from, 1, s.from.id);
            }
            hurt(r, r.boat, s.n, "cannon", s);
          }
          if (alive(r.escort) && distance(s, r.escort) <= s.r + 1.65) hurt(r, r.escort, s.n, "cannon", s);
          list.splice(j, 1);
        }
        continue;
      }
      const e = s.to,
        skip = alive(e) && gap2(prev, s, e) < (e.r + 0.51) ** 2;
      if (skip || t >= 1) {
        if (skip) hit(r, e, s.n, s.kind);
        else emit(r, "splash", s, 1);
        if (s.kind === "barrage" || s.kind === "flame") {
          const radius = s.kind === "barrage" ? 9 : 6;
          blast(r, s, radius, s.kind === "barrage" ? 7 : 3, skip ? e : null);
          emit(r, "blast", s, radius);
        }
        list.splice(j, 1);
      }
    }
  }
  function aim(r, e, b) {
    const dread = e.type === "dread",
      guard = e.type === "guard",
      bolt = e.type === "winch";
    const span = (dread ? 1.33 : bolt ? 1.56 : 1.38) - 0.11 * (r.rank - 1);
    const lead = (b === r.escort ? 0.9 : 0.48) + 0.13 * r.rank;
    const a = bearing(e, b),
      x = b.x + b.vx * lead,
      z = b.z + b.vz * lead;
    const n = dread ? 3 : guard ? 2 : 1;
    const r0 = dread ? 4.2 : guard ? 3.98 : 3.55;
    const zones = [];
    for (let i = 0; i < n; i++) {
      const off = n === 3 ? (i - 1) * 8 : i ? 5.9 : -2.4;
      const side = r.rank === 3 && e.volleys % 2 === 1 ? PI * 0.5 : 0;
      zones.push({
        x: n === 1 ? x : x + cos(a + side) * off,
        z: n === 1 ? z : z + sin(a + side) * off,
        r: r0,
        n: dread ? 24 : bolt ? 15 : 18,
      });
    }
    if (r.rank === 3 && dread) zones.push({ x: b.x + b.vx * 1.8, z: b.z + b.vz * 1.8, r: 3.25, n: 16 });
    e.aim = { span, t: span, zones };
    e.volleys++;
    if (dread && e.port === -1 && e.volleys % 2 === 0) Object.assign(zones[1], { hook: true });
    emit(r, "aim", e, n, e.id);
  }
  function launch(r, e) {
    for (const v of e.aim.zones) {
      const start = { x: e.x, z: e.z };
      const flight = clamp(distance(e, v) / 23, 0.78, 1.72);
      r.shots.push({
        start,
        x: e.x,
        z: e.z,
        end: { x: v.x, z: v.z },
        elapsed: 0,
        flight,
        n: v.n,
        r: v.r,
        kind: "hostile",
        hook: !!v.hook,
        from: e,
        removed: false,
      });
    }
    emit(r, "broadside", e, e.aim.zones.length, e.id, { ...e.aim.zones[0] });
    e.aim = null;
    e.cool = (e.type === "dread" ? 1.73 : e.type === "winch" ? 3.56 : 2.36) - 0.23 * (r.rank - 1);
  }
  const wave = (e) => max(0, 3.68 - e.shift) * 13;
  function enemy(r, e, dt) {
    if (!alive(e)) {
      e.drowned = min(6, e.drowned + dt);
      return;
    }
    const { boat, escort } = r;
    e.hit = max(0, e.hit - dt);
    e.broken = max(0, e.broken - dt);
    const d = distance(boat, e),
      dc = escort ? distance(escort, e) : Infinity;
    const dread = e.type === "dread",
      bolt = e.type === "winch";
    if (dread && e.shift > 0) {
      // Telegraph a single circular wake as the second battery turns.
      // Sailing over it at full gust or ringing as it reaches you is safe.
      e.angle = turn(e.angle + (dt * PI) / 5);
      e.shift = max(0, e.shift - dt);
      const rad = wave(e);
      if (!e.wave && d <= rad + 2) {
        e.wave = true;
        if (r.gust || r.pulsing || r.shield) {
          e.broken = 5;
          emit(r, "ride", boat, rad);
        } else hurt(r, boat, 19, "tide", e);
      }
      return;
    }
    if (dread && e.tether > 0) {
      if (r.pulsing || r.gust) {
        e.tether = 0;
        e.broken = 2.5;
        emit(r, "hook", e, -1, e.id);
      } else {
        e.tether = max(0, e.tether - dt);
        boat.vx += clamp(e.x - boat.x, -6, 6) * dt;
        boat.vz += clamp(e.z - boat.z, -6, 6) * dt;
      }
    }
    if (!e.armed) {
      if (min(d, dc) > 47 || (bolt && r.index < e.at)) return;
      e.armed = true;
    }
    const p = dc < d && H.clear(r.map, e, escort) ? escort : boat;
    e.clock += dt;
    if (e.bind > 0) {
      e.bind = max(0, e.bind - dt);
      e.vx = e.vz = 0;
      return;
    }
    if (!bolt) {
      // Patrols keep their station. Enemy boats slide against rock, and
      // neither spawn on the merchant nor teleport to chase the player.
      const radius = dread ? 16 : e.type === "guard" ? 9 : 12;
      const alpha = e.clock * (dread ? 0.21 : 0.31) + e.id + 0.31;
      const x = e.homeX + sin(alpha) * radius,
        z = e.homeZ + cos(alpha) * radius * 0.59;
      const dx = x - e.x,
        dz = z - e.z,
        speed = min(1, 3.62 / max(0.01, hypot(dx, dz)));
      e.vx = dx * speed;
      e.vz = dz * speed;
      const nx = e.x + e.vx * dt,
        nz = e.z + e.vz * dt;
      if (H.clear(r.map, e, { x: nx, z: nz }, e.r)) {
        e.x = nx;
        e.z = nz;
      }
      const heading = dread ? bearing(e, boat) - e.port * PI * 0.5 : Math.atan2(e.vx, -e.vz);
      e.angle += clamp(turn(heading - e.angle), -dt * 0.77, dt * 0.77);
    }
    if (e.aim) {
      e.aim.t -= dt;
      if (e.aim.t <= 0) launch(r, e);
    } else {
      e.cool = max(0, e.cool - dt);
      if (e.cool <= 0 && distance(p, e) < (bolt ? 37 : dread ? 49 : 38) && H.clear(r.map, e, p)) aim(r, e, p);
    }
  }
  function storm(r, dt) {
    r.strike -= dt;
    if (r.strike <= 0) {
      const b = r.boat;
      const hits = r.rank === 1 ? 1 : 2;
      for (let i = 0; i < hits; i++) {
        const t = i ? 0.33 : 0.79 + 0.12 * r.rank;
        const zone = { x: b.x + b.vx * t, z: b.z + b.vz * t, r: 4.8, span: 2.6 - 0.14 * r.rank, t: 0 };
        r.storms.push(zone);
        emit(r, "cloud", zone, zone.r);
      }
      r.strike = 5.42 - 0.64 * r.rank;
    }
    for (let i = r.storms.length - 1; i >= 0; i--) {
      const p = r.storms[i];
      p.t += dt;
      if (p.t >= p.span) {
        if (distance(p, r.boat) < p.r + 1.45) hurt(r, r.boat, 17, "arc", p);
        emit(r, "flash", p, p.r);
        r.storms.splice(i, 1);
      }
    }
  }
  function tick(r, dt, enemyDt) {
    for (const e of r.map.guns) enemy(r, e, enemyDt);
    travel(r, dt, enemyDt);
    for (const m of r.map.mines)
      if (m.hp) {
        const contact = distance(r.boat, m) < 3 || (alive(r.escort) && distance(r.escort, m) < 3.5);
        if (!contact) continue;
        hit(r, m, 1);
        if (distance(r.boat, m) < 6) hurt(r, r.boat, 19, "mine", m);
        if (alive(r.escort) && distance(r.escort, m) < 6) hurt(r, r.escort, 15, "mine", m);
      }
    if (r.map.storm) storm(r, enemyDt);
  }
  return { range, wave, emit, heal, hurt, hit, exposed, target, shoot, call, ring, tick, alive };
})();
if (typeof module !== "undefined") module.exports = FrostGunnery;
