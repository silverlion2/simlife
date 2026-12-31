"use strict";
// A folding bronze fender runs on two guides below the carrier's eyes.
// All offsets below are working dimensions in metres, after actor scale.
const FrostRam = (() => {
  const C = typeof module !== "undefined" ? require("./trajectory") : FrostTrajectory;
  const Face = typeof module !== "undefined" ? require("./guardface") : FrostGuardFace;
  const B = typeof module !== "undefined" ? require("./breakwater") : FrostBreakwater;
  const O = typeof module !== "undefined" ? require("./ordnance") : FrostOrdnance;
  const Physics = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const { sin, cos, min, max, hypot, sqrt, abs, exp, atan2, PI } = Math;
  const clamp = (x, lo = 0, hi = 1) => max(lo, min(x, hi));
  const mix = (x, y, t) => x + (y - x) * t;
  const ease = (x) => {
    const t = clamp(x);
    return t * t * (3 - 2 * t);
  };
  const bosses = [0, -1, 1, -2, 2, -3, 3].map((i) => {
    const k = abs(i);
    return {
      i,
      x: i * 0.527,
      y: [0.958, 0.924, 0.862, 0.789][k],
      z: [2.337, 2.261, 2.115, 1.887][k],
      r: [0.312, 0.293, 0.287, 0.267][k],
    };
  });
  const radius = bosses[6].x + bosses[6].r;
  const prow = bosses[0].z + bosses[0].r;
  const width = Physics.knightWidth;
  function envelope(x, pad) {
    let back = Infinity,
      front = -Infinity;
    for (const b of bosses) {
      const d = (b.r + pad) ** 2 - (x - b.x) ** 2;
      if (d < -0.0000001) continue;
      const k = sqrt(max(0, d));
      front = max(front, b.z + k);
      back = min(back, b.z - k);
    }
    return { back, front };
  }
  const gates = (g) => g.siege?.relief
    ? (typeof module !== "undefined" ? require("./relief") : FrostRelief).walls(g)
    : g.siege?.gates ?? [g.practice.sluice.gate];
  const plan = (a, fury = false) => {
    const speed = fury ? 12.4 : 10.61,
      ramp = fury ? 0.284 : 0.319;
    const delay = fury ? 0.837 : 1.002;
    const duration =
      delay +
      (a.move <= speed * ramp * 0.5 ? sqrt((2 * ramp * a.move) / speed) : a.move / speed + ramp * 0.5);
    return {
      sn: sin(a.angle),
      cs: cos(a.angle),
      angle: a.angle,
      speed,
      ramp,
      delay,
      duration,
      travelled: 0,
      elapsed: 0,
      v: 0,
      move: a.move,
      mark: null,
      wall: null,
      pushed: 0,
      halt: false,
    };
  };
  function velocity(q, t) {
    return q.speed * clamp((t - q.delay) / q.ramp);
  }
  function distance(q, t) {
    const time = max(0, t - q.delay),
      rise = min(time, q.ramp);
    return q.speed * ((rise * rise) / (2 * q.ramp) + time - rise);
  }
  function mount(b, k) {
    const a = abs(b.i) / 3;
    return { x: b.x, y: mix(0.484 + 0.183 * a, b.y, k), z: mix(0.83 - 0.445 * a, b.z, k) };
  }
  function pose(e) {
    const q = e.aim?.ram,
      stop = e.brake;
    if (q) return { k: ease((q.elapsed / q.delay - 0.082) / 0.768), run: q.v / q.speed, bend: 0, turn: 0 };
    if (stop && e.swing > 0) {
      const age = clamp(0.566 - e.swing, 0, 0.566);
      const c = stop.power * exp(-10.8 * age) * sin(25.1 * age);
      return { k: stop.k * ease(e.swing / 0.423), run: 0, bend: 0.373 * c, turn: stop.side * 0.191 * c };
    }
    return { k: 0, run: 0, bend: 0, turn: 0 };
  }
  function world(actor, b, q, push = 0) {
    return {
      x: actor.x + b.x * q.cs + (b.z + push) * q.sn,
      y: b.y,
      z: actor.z - b.x * q.sn + (b.z + push) * q.cs,
    };
  }
  function contact(q, b, point, t, kind) {
    return {
      ram: true,
      d: Math.sign(b.i),
      part: b.i,
      time: t,
      kind,
      angle: q.angle,
      normal: q.angle,
      landing: point,
      board: null,
      load: 1,
      vertical: 0.19,
      speed: 0,
    };
  }
  function first(g, e, q, span, step, prev, now, clock, preview = false) {
    const guard = preview ? 1 : Face.release(g, clock, span);
    let best = /** @type {any} */ (null);
    let early = 1.000001;
    const h = g.h,
      [body, , , cap] = Physics.profile(g, h);
    const vx = (step * q.sn) / span,
      vz = (step * q.cs) / span;
    const walls = gates(g);
    for (const b of bosses) {
      const a = world(e, b, q),
        end = world(e, b, q, step);
      for (const wall of walls) {
        const plate = B.gateFace(wall, a, end, b.r, clock, clock + span);
        if (plate && plate.time < early) {
          early = plate.time;
          best = {
            ...contact(q, b, plate.landing, early, "wall"),
            gate: plate,
            wall,
            normal: atan2(-plate.nx, -plate.nz),
          };
        }
      }
      if (q.mark) continue;
      const t = O.flesh(a, end, prev, now, body, cap + 0.293, b.r);
      if (t < early) {
        const x = a.x + t * step * q.sn,
          z = a.z + t * step * q.cs;
        const dx = mix(prev.x, now.x, t) - x,
          dz = mix(prev.z, now.z, t) - z;
        const normal = hypot(dx, dz) > 0.00001 ? atan2(dx, dz) : q.angle;
        const point = { x: x + b.r * sin(normal), y: b.y, z: z + b.r * cos(normal), down: -0.13 };
        best = {
          ...contact(q, b, point, t, "body"),
          normal,
          board: (now.board || g.art.guard > 0) && t <= guard ? null : undefined,
        };
        early = t;
      }
      if (!now.board) continue;
      const shield = Face.flight(
        g,
        { x: a.x, z: a.z, vx, vz },
        prev,
        span,
        b.r,
        () => b.y,
        0,
        min(early, guard),
        0,
        now,
        preview ? 0 : g.guardStart(clock, span),
      );
      if (shield && shield.fraction <= early) {
        early = shield.fraction;
        const point = world(e, b, q, step * early + b.r);
        best = {
          ...contact(q, b, point, early, "shield"),
          board: { ...shield.stop, stroke: 2, direction: q.angle },
        };
      }
    }
    return best;
  }
  // A return spring shortens under load before the brackets open. It is
  // purely a recovery pose. No second strike can be paid on the rebound.
  function finish(g, e, q, mark) {
    if (q.halt) return;
    q.halt = true;
    const side = (mark?.part || 0) / 3,
      power = mark ? (mark.parry ? 1.26 : mark.load) : 0.33;
    e.brake = { power, side, k: ease((q.elapsed / q.delay - 0.082) / 0.768) };
    e.aim = null;
    e.swing = 0.566;
    e.turn++;
    e.cool = e.hp < e.max * 0.45 ? 1.115 : 1.57;
    if (mark && e.hp > 0) {
      const back = q.angle + PI + side * 0.351;
      const kick = power * (mark.parry ? 3.82 : mark.wall ? 2.77 : 1.44);
      Physics.kick(e, back, kick * 0.78, side * 0.556, 0.52, Physics.profile(g, e)[1]);
      e.knockX = (e.knockX || 0) + sin(back) * kick;
      e.knockZ = (e.knockZ || 0) + cos(back) * kick;
    }
    const s = g.siege ?? g.practice.sluice;
    s.lastRam = { at: g.time, mark: q.mark, wall: q.wall, distance: q.travelled, pushed: q.pushed };
    if (g.practice?.sluice) {
      const pass = s.passes.at(-1);
      pass.loss = q.wall?.cost ?? 0;
      pass.stop = !!q.mark?.saved;
      if (q.mark?.parry) s.reflected++;
      if (q.wall) s.plank = { index: q.wall.gate.index, loss: pass.loss };
    }
    if (!g.result) g.emit("endRam", { unit: e, mark, q });
  }
  // Static readout for the lane lesson. The real sweep follows input,
  // recoil and both actors' relative motion each step.
  function cue(g, e) {
    const q = e?.aim?.ram;
    if (!q || q.mark || q.halt) return null;
    const step = q.move - q.travelled;
    if (step < 0.00001) return null;
    const h = g.h;
    const fixed = {
      x: h.x,
      z: h.z,
      angle: g.art.brace?.raised ? h.angle : atan2(e.x - h.x, e.z - h.z),
      board: Face.proposed(g, 0),
    };
    const m = first(g, e, q, max(0.00001, q.duration - q.elapsed), step, fixed, fixed, g.time, true);
    if (!m || m.wall) return null;
    const x = q.travelled + step * m.time;
    const age =
      q.delay + (x <= q.speed * q.ramp * 0.5 ? sqrt((2 * x * q.ramp) / q.speed) : x / q.speed + q.ramp * 0.5);
    return { kind: m.kind, height: m.landing.y, left: max(0, age - q.elapsed), part: m.part };
  }
  function name(i) {
    return !i ? "中央" : (i < 0 ? "左" : "右") + ["", "内", "中", "外"][abs(i)];
  }
  function arrest(g, q, mark, parry) {
    const s = g.siege;
    if (s) {
      s.signal = min(100, s.signal + (parry ? 16 : 8));
      s.stops++;
    }
    if (g.practice?.sluice) g.practice.sluice.stops++;
    mark.saved = true;
  }
  function strike(g, e, q, mark, at) {
    const tally = g.tally.taken,
      prev = g.art.block,
      parry = g.art.parried;
    q.mark = mark;
    const inv = g.protectedAt(at);
    e.striking = {
      ram: mark,
      id: 2,
      load: mark.load,
      normal: mark.normal,
      angle: q.angle,
      landing: mark.landing,
      y: mark.landing.y,
      board: mark.board,
    };
    const front = clamp(cos(mark.normal - q.angle));
    mark.square = front;
    mark.load *= 0.446 + 0.554 * front;
    try {
      g.hurt(Math.round((13 + 12 * clamp(mark.speed / 10.61)) * (0.32 + 0.68 * front)), e, "claw", e, at);
    } finally {
      delete e.striking;
    }
    mark.harm = g.tally.taken - tally;
    mark.avoided = inv;
    if (inv) return;
    const block = g.art.block !== prev ? g.art.block : null;
    mark.parry = g.art.parried > parry;
    mark.held = !!block;
    mark.endure = !!block?.endure;
    mark.exhausted = !!block?.exhausted;
    mark.paid = block?.paid ?? 0;
    if (g.practice?.sluice && block) g.practice.sluice.blocked++;
    if (!e.aim || e.hp <= 0 || g.result) return;
    if (mark.parry) {
      arrest(g, q, mark, true);
      finish(g, e, q, mark);
      return;
    }
    // Braced shoulders bleed momentum. At a rim hit some of the load
    // slips by. A spent arm leaves much more travel than a set board.
    const firm = !!block?.endure && !block.exhausted;
    const retained = firm
      ? 0.337 + 0.192 * abs(block.side) + (block.stop?.rim ? 0.092 : 0)
      : block?.exhausted
        ? 0.772
        : block
          ? 0.589
          : 1 - 0.097 * front;
    q.v *= retained;
    q.resistance = firm ? 14.32 : block ? 12.56 : max(0.61, 9.14 * front * front);
    mark.residual = q.v;
    const pass = g.practice?.sluice?.passes.at(-1);
    if (pass) pass.before = { x: g.h.x, z: g.h.z, at: g.time };
    const h = g.h;
    q.lead = (h.x - e.x) * q.sn + (h.z - e.z) * q.cs;
  }
  // Resolve a trapped knight against the same moving timbers as the
  // bronze. Only the undissipated momentum reaches the timber. A roll or
  // a lateral exit breaks this coupling, even during the coast phase.
  function support(g, e, q, step, start, span) {
    const m = q.mark,
      h = g.h;
    if (!m || m.avoided || h.dash > 0 || !(step > 0)) return null;
    const x = h.x - e.x,
      z = h.z - e.z;
    const side = x * q.cs - z * q.sn,
      along = x * q.sn + z * q.cs;
    if (along < 1.516 || abs(side) > radius + 0.425) return null;
    const [body] = Physics.profile(g, h);
    let space = 0;
    for (const b of bosses) {
      const gap = (b.r + body) ** 2 - (b.x - side) ** 2;
      if (gap > 0) space = max(space, b.z + sqrt(gap));
    }
    if (!space) return null;
    if (m.endure && !m.exhausted) space = max(space, q.lead - 0.174);
    const shift = clamp(space + step - along, 0, step);
    if (shift <= 0) return null;
    const a = { x: h.x, y: m.landing.y, z: h.z };
    const b = { x: a.x + shift * q.sn, y: a.y, z: a.z + shift * q.cs };
    let hit = /** @type {any} */ (null);
    const delay = 1 - shift / step;
    for (const wall of gates(g)) {
      // Use the same back radius as the chest. A smaller probe can let
      // a knight rest on the movement boundary before a slat feels load.
      const stop = B.gateFace(wall, a, b, body, start + delay * span, start + span);
      if (stop && (!hit || stop.time < hit.gate.time)) {
        const d = delay + (1 - delay) * stop.time;
        hit = {
          ...contact(q, m, stop.landing, d, "crush"),
          part: m.part,
          d: m.d,
          gate: stop,
          wall,
          crush: true,
        };
      }
    }
    return { hit, shift, delay, side };
  }
  function wallHit(g, e, q, m, breach, time) {
    const wall = m.wall,
      before = wall.hp;
    const energy = clamp((m.speed / 10.61) ** 2);
    const factor = m.crush ? 0.733 : 1;
    const damage = Math.max(
      1,
      Math.round(33 * (0.197 + 0.803 * energy) * factor * (1 - abs(m.part) * 0.057)),
    );
    q.wall = m;
    B.dent(wall, time, m);
    breach(g, wall, damage, m);
    m.cost = before - wall.hp;
    g.emit("ramGate", { unit: e, gate: wall, mark: m });
    finish(g, e, q, m);
  }
  function advance(g, e, a, dt, prior, breach) {
    const q = a.ram;
    const now = C.snap(g, g.time - dt);
    const begin = prior ?? now;
    let t = 0;
    // Pure wind-up. A break here can still interrupt without paying
    // any damage. Split the exact instant the bronze starts moving.
    if (q.elapsed < q.delay) {
      t = min(dt, q.delay - q.elapsed);
      q.elapsed += t;
      a.t = q.duration - q.elapsed;
      if (t >= dt - 1e-10) return;
    }
    while (t < dt - 1e-9 && e.aim === a && !q.halt && !g.result) {
      const coast = q.resistance > 0;
      const span = min(1 / 120, dt - t, coast ? q.v / q.resistance : q.duration - q.elapsed);
      if (span < 1e-9 || q.travelled >= q.move - 1e-7) {
        if (q.mark?.endure && !q.mark.exhausted) arrest(g, q, q.mark, false);
        finish(g, e, q, q.mark?.avoided ? null : q.mark);
        return;
      }
      const speed = q.v;
      const increment = coast
        ? span * (speed - 0.5 * q.resistance * span)
        : distance(q, q.elapsed + span) - distance(q, q.elapsed);
      const step = max(0, min(q.move - q.travelled, increment));
      const clock = g.time - dt + t;
      const prev = C.between(begin, now, t / dt),
        next = C.between(begin, now, (t + span) / dt);
      let hit = first(g, e, q, span, step, prev, next, clock);
      const carried = support(g, e, q, step, clock, span);
      if (carried?.hit && (!hit || carried.hit.time < hit.time)) hit = carried.hit;
      const f = hit ? clamp(hit.time) : 1;
      const fraction = span * f;
      const ds = step * f;
      q.v = coast ? max(0, speed - q.resistance * fraction) : velocity(q, q.elapsed + fraction);
      q.elapsed += fraction;
      t += fraction;
      q.travelled += ds;
      a.t = max(0.00001, q.duration - q.elapsed);
      if (carried) {
        const shift = step * max(0, f - carried.delay);
        const x = g.h.x,
          z = g.h.z;
        // The round outer end lets a grazing victim slide off the bar.
        const slip = clamp((abs(carried.side) - 1.581) / 0.64);
        const out = Math.sign(carried.side) * slip * shift * 0.857;
        g.moveBy(g.h, q.sn * shift + q.cs * out, q.cs * shift - q.sn * out);
        q.pushed += hypot(g.h.x - x, g.h.z - z);
      }
      const x = e.x,
        z = e.z;
      g.moveBy(e, q.sn * ds, q.cs * ds);
      e.walk += ds * 3.154;
      if (hit) {
        hit.speed = q.v;
        hit.age = q.elapsed;
        hit.phase = q.travelled / max(0.001, q.move);
        hit.load = clamp(0.434 + 0.748 * (q.v / 10.61) - 0.047 * abs(hit.part), 0.442, 1.37);
        if (hit.wall) {
          wallHit(g, e, q, hit, breach, clock + fraction);
          return;
        }
        strike(g, e, q, hit, clock + fraction);
      } else if (ds > 1e-6 && hypot(e.x - x, e.z - z) < ds * 0.032) {
        finish(g, e, q, null);
        return;
      }
      if (
        q.travelled >= q.move - 1e-6 ||
        (!coast && q.elapsed >= q.duration - 1e-9) ||
        (coast && q.v <= 0.00001)
      ) {
        if (!q.halt && e.aim === a) {
          if (q.mark?.endure && !q.mark.exhausted) arrest(g, q, q.mark, false);
          finish(g, e, q, q.mark?.avoided ? null : q.mark);
        }
        return;
      }
    }
  }
  return {
    bosses,
    cue,
    name,
    prow,
    width,
    radius,
    envelope,
    plan,
    mount,
    pose,
    velocity,
    distance,
    world,
    advance,
  };
})();
if (typeof module !== "undefined") module.exports = FrostRam;
