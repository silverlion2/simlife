"use strict";
// A single firing solution drives the gun, reticle, contact sweeps and trail.
// All dimensions are metres. The fuse and the signal to press guard use
// separate clocks: the guard stands a pace in front of the point of impact.
const FrostOrdnance = (() => {
  const B = typeof module !== "undefined" ? require("./breakwater") : FrostBreakwater;
  const C = typeof module !== "undefined" ? require("./trajectory") : FrostTrajectory;
  const Face = typeof module !== "undefined" ? require("./guardface") : FrostGuardFace;
  const Physics = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const { sin, cos, min, max, abs, atan2, hypot, sqrt, PI } = Math;
  const clamp = (x, lo = 0, hi = 1) => min(hi, max(lo, x));
  const ease = (x) => {
    const t = clamp(x);
    return t * t * (3 - 2 * t);
  };
  const mix = (a, b, k) => a + (b - a) * k;
  const gravity = 9.81;
  const blast = 2.28;
  const batteries = [
    { scale: 0.659, body: [0, 0.519, 0], deck: [0, 0, 0], bore: 1.29, r: 0.113 },
    {
      scale: B.scale({ boss: true }),
      body: [0, 1.488, -0.092],
      deck: [-0.01, 0.254, -0.232],
      bore: 0.332,
      r: 0.095,
    },
  ];
  function plank(t, side, k = 1) {
    const x = -1.344 + 2.548 * t,
      edge = 0.257 * Math.pow(abs(t - 0.47) * 1.93, 3);
    const q = Math.pow(sin(Math.pow(t, 0.817) * 1.907), 0.672);
    const z = (0.043 + 0.471 * q) * side;
    return [
      x + 0.205 * (1 - k) * (1 - 2 * t),
      0.109 + edge + k * 0.537,
      z * (0.113 + 0.849 * Math.pow(k, 0.492)),
    ];
  }
  const shipMount = (j, d) => plank(0.241 + j * 0.117, d, 0.636);
  function pivot(e, j, d) {
    const boss = e.kind === 2;
    const { scale, body, deck } = batteries[Number(boss)];
    const gun = boss ? shipMount(j, d) : [0, 1.113, 0.334];
    const x = (body[0] + deck[0] + gun[0]) * scale;
    const y = (body[1] + deck[1] + gun[1]) * scale;
    const z = (body[2] + deck[2] + gun[2] + (boss ? d * 0.089 : 0)) * scale;
    return { x: e.x + x * cos(e.angle) + z * sin(e.angle), z: e.z + z * cos(e.angle) - x * sin(e.angle), y };
  }
  function orders(g, e, a) {
    const hero = { x: g.h.x, z: g.h.z, id: -1 };
    const targets = a.kind === 3 ? [...g.siege.gates.filter((t) => t.hp), hero] : [a.gate ?? hero];
    // Use opposite broadsides for a flank shot. Reserve one port for the
    // independently aimed shot at the knight even with all gates intact.
    const sn = sin(e.angle),
      cs = cos(e.angle);
    const mounts = targets.map((target) => {
      const guide = (e.turn || 0) % 5;
      const lateral = target.id === -1 ? 0 : B.pitch * [0, -1, 2, 1, -2][guide];
      const x = target.x + lateral * cos(target.yaw || 0);
      const z = target.z - lateral * sin(target.yaw || 0);
      const dx = x - e.x,
        dz = z - e.z;
      const level = [e.kind === 2 ? 0.284 : 0.224, 0.55, 0.836, 0.162, 0.397][guide];
      return { j: 0, d: dx * sn + dz * cs >= 0 ? 1 : -1, x, z, level, target, cross: dx * cs - dz * sn };
    });
    if (e.kind === 2)
      for (const d of [-1, 1]) {
        const broad = mounts.filter((q) => q.d === d).sort((a, b) => a.cross - b.cross);
        broad.forEach((q, i) => (q.j = broad.length === 1 ? 2 : Math.round((i * 4) / (broad.length - 1))));
      }
    a.guns = mounts;
    aim(e, a);
  }
  function aim(e, a) {
    const boss = e.kind === 2,
      spec = batteries[Number(boss)];
    for (const q of a.guns) {
      const b = pivot(e, q.j, q.d);
      const dx = q.x - b.x,
        dz = q.z - b.z,
        d = hypot(dx, dz);
      const theta = d > 1e-5 ? atan2(dx, dz) : e.angle;
      const gate = q.target.id !== -1;
      // The mounting is level under load. Solve from the trunnion to
      // the target first. Subtracting the length of the bore along this
      // very ray preserves both the endpoint and the launch tangent.
      const end = gate ? q.level : spec.r;
      const incline = (boss ? 0.481 : 0.555) + max(0, 1.86 - d) * 0.432;
      const pitch = atan2(incline, 1);
      const tube = spec.scale * spec.bore;
      const forward = cos(pitch) * tube;
      const sy = b.y + sin(pitch) * tube;
      const sx = b.x + sin(theta) * forward,
        sz = b.z + cos(theta) * forward;
      const duration = sqrt((2 * (b.y - end + d * incline)) / gravity);
      const speed = max(0, d - forward) / duration;
      const vy = (end - sy) / duration + gravity * duration * 0.5;
      const guide = min(duration * 0.39, (gate ? 1.55 : 1.08) / max(0.01, speed));
      Object.assign(q, {
        yaw: atan2(sin(theta - e.angle), cos(theta - e.angle)),
        pitch: -pitch,
        sx,
        sy,
        sz,
        tx: q.x,
        tz: q.z,
        r: spec.r,
        end,
        arrival: duration,
        duration: (vy + sqrt(vy * vy + 2 * gravity * (sy - spec.r))) / gravity,
        life: duration - guide,
        vx: (q.x - sx) / duration,
        vy,
        vz: (q.z - sz) / duration,
      });
    }
  }
  function release(e, q, n) {
    const { target, j, d, sx, sy, sz, tx, tz, duration, arrival, life, vx, vy, vz, r, end } = q;
    return {
      owner: e,
      target,
      kind: 4,
      j,
      d,
      r,
      n,
      sx,
      sy,
      sz,
      tx,
      tz,
      end,
      arrival,
      life,
      left: life,
      x: sx,
      y: sy,
      z: sz,
      vx,
      vy,
      vz,
      duration,
      elapsed: 0,
      returning: false,
    };
  }
  function pose(u) {
    const a = u.aim?.guns;
    if (a)
      return {
        guns: a,
        k: ease((1 - u.aim.t / u.aim.max) / 0.86),
        fill: ease((1 - u.aim.t / u.aim.max - 0.16) / 0.83),
        slide: 0,
      };
    const recoil = u.broadside;
    if (!recoil || !(u.swing > 0)) return null;
    const t = clamp(0.53 - u.swing, 0, 0.53);
    const slide =
      t < 0.048 ? sin((PI * 0.5 * t) / 0.048) : Math.exp(-9.8 * (t - 0.048)) * cos(10.6 * (t - 0.048));
    return { guns: recoil, k: ease(u.swing / 0.372), fill: 0.56 * Math.exp(-27 * t), slide };
  }
  function at(p, t) {
    return { x: p.sx + p.vx * t, y: p.sy + (p.vy - 0.5 * gravity * t) * t, z: p.sz + p.vz * t };
  }
  const speed = (p, t) => ({ vx: p.vx, vy: p.vy - gravity * t, vz: p.vz });
  // First interval root against each end of a moving vertical capsule.
  function dome(x, y, z, dx, dy, dz, r) {
    const c = x * x + y * y + z * z - r * r;
    if (c <= 0) return 0;
    const toward = -(x * dx + y * dy + z * dz);
    if (toward <= 0) return Infinity;
    const disc = toward * toward - c * (dx * dx + dy * dy + dz * dz);
    if (disc < 0) return Infinity;
    const t = c / (toward + sqrt(disc));
    return t <= 1 ? t : Infinity;
  }
  function flesh(a, b, start, finish, body, top, ball) {
    const r = body + ball;
    const x = a.x - start.x,
      z = a.z - start.z;
    const dx = b.x - finish.x - x,
      dz = b.z - finish.z - z,
      dy = b.y - a.y;
    if (abs(x) > r + abs(dx) || abs(z) > r + abs(dz) || min(a.y, b.y) > top + ball) return Infinity;
    const t = C.capsule(a, b, start, finish, r);
    if (t > 1) return Infinity;
    const y = a.y + dy * t;
    if (y >= body && y <= top - body) return t;
    return min(dome(x, a.y - body, z, dx, dy, dz, r), dome(x, a.y - (top - body), z, dx, dy, dz, r));
  }
  const field = (g) => g.siege ?? g.practice?.sluice;
  function gates(g) {
    if (g.siege?.relief) return (typeof module !== "undefined" ? require("./relief") : FrostRelief).walls(g);
    return g.siege?.gates ?? (g.practice?.sluice ? [g.practice.sluice.gate] : []);
  }
  function capture(g) {
    if (!field(g)?.flights?.some((p) => p.kind === 4)) return null;
    return { h: C.snap(g) };
  }
  // A ship may walk or be displaced after the artillery tick. Preserve
  // its centre at the last *shell* sample so crossings between ticks count.
  function track(g, p) {
    p.actors ??= new Map();
    for (const e of g.enemies) {
      const old = p.actors.get(e);
      if (old) {
        old.x = e.x;
        old.z = e.z;
      } else p.actors.set(e, { x: e.x, z: e.z });
    }
  }
  function contact(p, age, kind) {
    const a = at(p, age),
      v = speed(p, age),
      angle = atan2(v.vx, v.vz);
    const force = hypot(v.vx, v.vy, v.vz);
    return {
      ...a,
      ...v,
      age,
      angle,
      normal: angle,
      kind,
      returning: p.returning,
      load: clamp((p.owner.kind === 2 ? 1.216 : 1.039) * sqrt(force / 11), 0.878, 1.684),
      down: -v.vy / max(0.001, force),
      d: p.d,
    };
  }
  function trace(g, p, dt, prior, preview = /** @type {any} */ (null)) {
    const end = min(p.duration, p.elapsed + dt);
    const from = preview?.time ?? g.time - dt;
    const h = preview?.pose ?? C.snap(g, from),
      old = prior?.h ?? h;
    // A dodge lets the shell pass. If the body still overlaps when
    // protection ends, resume both the flesh and shield sweeps there.
    const ready = preview ? max(0, g.time + g.h.inv - from) : g.guardStart(from, dt) * dt;
    // Less than 0.1 mm of sagitta per linear interval. Shield sweeps use
    // the exact quadratic inside each one, even while the wrist rotates.
    const parts = max(1, Math.ceil((end - p.elapsed) * 120));
    const start = p.elapsed;
    let a = at(p, start),
      ha = old;
    const walls = gates(g);
    for (let i = 0; i < parts; i++) {
      const lo = mix(start, end, i / parts),
        hi = mix(start, end, (i + 1) / parts);
      const span = hi - lo;
      if (!(span > 0)) continue;
      const b = at(p, hi),
        u = (lo - start) / dt,
        v = (hi - start) / dt;
      const hb = C.between(old, h, v);
      let t = Infinity;
      let best = /** @type {any} */ (null);
      for (const gate of walls) {
        const slam = B.gateFace(gate, a, b, p.r, from + (lo - start), from + (hi - start));
        if (slam && slam.time < t) {
          t = slam.time;
          best = { ...contact(p, lo + span * t, "gate"), gate: slam, wall: gate, landing: slam.landing };
        }
      }
      if (p.returning) {
        for (const e of g.enemies) {
          if (e.hp <= 0 || e.shield) continue;
          const prev = p.actors?.get(e) ?? e;
          const last = { x: mix(prev.x, e.x, u), z: mix(prev.z, e.z, u) };
          const next = { x: mix(prev.x, e.x, v), z: mix(prev.z, e.z, v) };
          const [r, , , cap] = Physics.profile(g, e);
          const hit = flesh(a, b, last, next, r, cap + r * 0.66, p.r);
          if (hit < t) {
            t = hit;
            best = { ...contact(p, lo + span * t, "return"), victim: e };
          }
        }
      } else if (hi - start + 1e-9 >= ready) {
        const [r, , , cap] = Physics.profile(g, g.h);
        const first = clamp((ready + start - lo) / span);
        const guard = preview ? 1 : Face.release(g, from + lo - start, span);
        const ball = first ? at(p, lo + span * first) : a;
        const knight = first ? C.between(ha, hb, first) : ha;
        let body = flesh(ball, b, knight, hb, r, cap + 0.296, p.r);
        if (body <= 1 && first) body = mix(first, 1, body);
        if (body < t) {
          t = body;
          best = {
            ...contact(p, lo + span * t, "body"),
            board: (hb.board || g.art.guard > 0) && t <= guard ? null : undefined,
          };
          const x = mix(ha.x, hb.x, t) - best.x,
            z = mix(ha.z, hb.z, t) - best.z;
          if (hypot(x, z) > 0.001) best.normal = atan2(x, z);
        }
        if (hb.board) {
          const vy = p.vy - gravity * lo;
          const shield = Face.flight(
            g,
            { x: a.x, z: a.z, vx: p.vx, vz: p.vz },
            ha,
            span,
            p.r,
            (s) => a.y + s * (vy - s * 0.5 * gravity),
            max(abs(vy), abs(vy - gravity * span)),
            min(guard, t),
            gravity,
            hb,
            first,
          );
          if (shield && shield.fraction <= t) {
            t = shield.fraction;
            best = { ...contact(p, lo + span * t, "shield"), board: shield.stop };
          }
        }
      }
      if (best) return best;
      a = b;
      ha = hb;
    }
    if (end >= p.duration - 1e-9) return contact(p, p.duration, "land");
    return null;
  }
  // A cue is a read-only trial, evaluated at the current stance. Reuse
  // the same board facets, shoulder line and gate obstructions as flight.
  // Standing outside the blast circle can still put a head in the arc.
  function forecast(g, p) {
    if (p.kind !== 4 || p.returning || p.elapsed >= p.duration) return null;
    const h = g.h;
    const remaining = p.duration - p.elapsed;
    const speed = hypot(p.vx, p.vz);
    const dx = h.x - p.x,
      dz = h.z - p.z;
    const near = speed > 0.0001 ? clamp((dx * p.vx + dz * p.vz) / (speed * speed), 0, remaining) : 0;
    const reach = hypot(dx - p.vx * near, dz - p.vz * near);
    if (near > 1.23 || reach > blast + 0.12 || near - 1.71 / max(0.01, speed) > 0.68) return null;
    const start = clamp(near - 1.71 / max(0.01, speed), 0, remaining);
    const sample = { ...p, elapsed: p.elapsed + start };
    const span = remaining - start;
    const angle = atan2(-p.vx, -p.vz);
    const ahead = g.art.brace?.raised ? h.angle : angle;
    /** @type {null|{left:number,kind:string,height:number}} */
    let first = null;
    const high = g.art.brace?.raised && g.art.brace.high;
    for (const k of high ? [1, 0] : [0, 1]) {
      const board = Face.proposed(g, k);
      if (!board && first) break;
      const pose = { x: h.x, z: h.z, angle: ahead, board };
      const hit = trace(g, sample, span, null, { pose, time: g.time + start });
      if (!hit) continue;
      const left = hit.age - p.elapsed;
      if (hit.kind === "shield") return { left, kind: k ? "high" : "flat", height: hit.y };
      if (!first && (hit.kind === "body" || hypot(h.x - hit.x, h.z - hit.z) < blast))
        first = { left, kind: hit.kind === "body" ? "dodge" : "blast", height: hit.y };
    }
    return first;
  }
  // A parried shell is a new ballistic leg. Clear the previous hit once,
  // lock the gunner's position, then let the first live hull intercept it.
  function turn(g, p) {
    const target = p.owner;
    // A destroyed battery leaves a final position. The return can still
    // strike another hull crossing that line.
    const [, , chest] = Physics.profile(g, target);
    const d = hypot(target.x - p.x, target.z - p.z);
    const duration = clamp(d / 51, 0.104, 0.331);
    Object.assign(p, {
      returning: true,
      elapsed: 0,
      left: duration,
      life: duration,
      duration,
      sx: p.x,
      sy: p.y,
      sz: p.z,
      tx: target.x,
      tz: target.z,
      end: chest,
      vx: (target.x - p.x) / duration,
      vz: (target.z - p.z) / duration,
      vy: (chest - p.y) / duration + gravity * duration * 0.5,
    });
    track(g, p);
    g.emit("roundReturned", p);
    return true;
  }
  function score(g, hit, block) {
    const s = g.practice?.sluice;
    if (!s?.artillery) return;
    const pass = s.passes.at(-1);
    pass.loss = hit.cost ?? 0;
    if (hit.gate)
      s.plank = {
        index: hit.gate.index,
        status: hit.gate.material === "plate" ? "铁箍" : "橡木",
        loss: pass.loss,
      };
    else if (pass.loss) s.plank = { index: -1, status: "爆风", loss: pass.loss };
    pass.before = { x: g.h.x, z: g.h.z, at: g.time };
    s.hero = {
      at: g.time,
      loss: hit.harm,
      height: hit.y,
      mark: hit,
      status: hit.parry
        ? "架反"
        : block?.exhausted
          ? "力竭"
          : block?.endure
            ? "持盾"
            : block
              ? "短架"
              : hit.kind === "body"
                ? hit.board === null
                  ? "漏防"
                  : "受击"
                : hit.harm
                  ? "爆风"
                  : "避开",
    };
    if (block) s.blocked++;
    if (hit.parry) s.reflected++;
  }
  function advance(g, p, dt, prior, breach) {
    const hit = trace(g, p, dt, prior);
    const age = hit?.age ?? min(p.duration, p.elapsed + dt);
    const travel = age - p.elapsed;
    Object.assign(p, at(p, age));
    p.elapsed = age;
    p.left = max(0, p.life - age);
    if (!hit) {
      if (p.returning) track(g, p);
      return true;
    }
    delete p.actors;
    const s = field(g);
    s.lastRound = hit;
    p.contact = hit;
    if (p.returning) {
      if (hit.kind === "return") {
        const victim = hit.victim;
        const o = { x: g.h.x, z: g.h.z, round: hit };
        g.hit(victim, g.attributes.attack * 1.47, "riposte", o);
        if (g.practice?.sluice?.artillery) {
          s.returns++;
          s.passes.at(-1).returned = true;
        }
        if (victim.kind !== 2 && victim.hp > 0) victim.stun = max(victim.stun, 0.491);
      }
      g.emit("landGate", p);
      return false;
    }
    const hero = hit.kind === "body" || hit.kind === "shield";
    const foot = prior?.h && dt > 0 && travel < dt ? C.between(prior.h, g.h, travel / dt) : g.h;
    const area = hypot(p.x - foot.x, p.z - foot.z);
    const caught = hero || area < blast;
    const old = g.art.block;
    const parry = g.art.parried;
    const before = g.tally.taken;
    if (caught) {
      const o = {
        x: g.h.x - sin(hit.angle) * 3,
        z: g.h.z - cos(hit.angle) * 3,
        // A missed physical board cannot also block by angle at detonation.
        board: hero ? hit.board : null,
        round: hero ? hit : undefined,
      };
      const damage = p.owner.kind === 2 ? 19 : 13;
      const at = g.time - dt + travel;
      g.hurt(hero ? damage : damage * (1 - (0.63 * area) / blast), o, "missile", p.owner, at);
    }
    const block = old !== g.art.block ? g.art.block : null;
    hit.harm = g.tally.taken - before;
    hit.held = !!block;
    hit.parry = g.art.parried > parry;
    const firm = block?.endure && !block.exhausted && hit.kind === "shield";
    if (hit.parry || firm) {
      s.stops++;
      if (g.siege) s.signal = min(100, s.signal + (hit.parry ? 16 : 8));
      score(g, hit, block);
      if (hit.parry) return turn(g, p);
      g.emit("landGate", p);
      return false;
    }
    if (!g.result && hit.wall) {
      const wall = hit.wall;
      B.dent(wall, g.time, hit);
      const oldHp = wall.hp;
      const loss = p.target === wall ? p.n : Math.round((p.owner.kind === 2 ? 14 : 17) * 0.7);
      breach(g, wall, loss, hit);
      hit.cost = oldHp - wall.hp;
      g.emit("roundGate", { gate: wall, mark: hit, unit: p.owner });
    } else if (!g.result && p.target.id >= 0 && p.target.hp && (p.target.handcart
      ? p.target.outcome === "moving" && hypot(p.x - p.target.x, p.z - p.target.z) <= blast
      : hypot(p.x - p.tx, p.z - p.tz) <= blast)) {
      const oldHp = p.target.hp;
      breach(g, p.target, p.n);
      hit.cost = oldHp - p.target.hp;
    }
    score(g, hit, block);
    g.emit("landGate", p);
    return false;
  }
  return {
    batteries,
    plank,
    shipMount,
    pivot,
    orders,
    aim,
    pose,
    release,
    at,
    speed,
    gravity,
    blast,
    flesh,
    capture,
    trace,
    forecast,
    advance,
  };
})();
if (typeof module !== "undefined") module.exports = FrostOrdnance;
