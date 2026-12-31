"use strict";
// Both the mesh and the simulation ask for the same articulate pose.
// The two claws can end on different objects. One closing stroke can
// pay a wound once and load a gate once, even on a long display frame.
const FrostBreakwater = (() => {
  const P = typeof module !== "undefined" ? require("./pincer") : FrostPincer;
  const relief = () => typeof module !== "undefined" ? require("./relief") : FrostRelief;
  const Physics = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const C = typeof module !== "undefined" ? require("./trajectory") : FrostTrajectory;
  const Face = typeof module !== "undefined" ? require("./guardface") : FrostGuardFace;
  const { cos, sin, min, max, abs, hypot, atan2, PI } = Math;
  const clamp = (k, lo = 0, hi = 1) => min(hi, max(lo, k));
  const ease = (x) => {
    const k = clamp(x);
    return k * k * (3 - 2 * k);
  };
  const mix = (a, b, k) => a + (b - a) * k;
  const scale = (q) => (q.boss ? 1.211 : P.shore);
  function hinge(k, q) {
    const reach = ease((k - 0.233) / 0.55);
    const breathe = sin(PI * k);
    return {
      at: [0, 1.338 - 0.108 * reach - 0.039 * breathe, -0.266 + 0.604 * reach + q.draw * reach],
      rot: [-0.067 + 0.105 * reach, -0.017 * breathe * q.lead, 0.017 * q.lead * sin(2 * PI * k)],
    };
  }
  function grasp(k, d, q) {
    const far = q.lead !== d;
    const k1 = k - (far ? 0.087 : 0);
    const drive = ease((k1 - 0.178) / 0.595);
    const snap = ease((k1 - 0.529) / 0.317);
    const pitch = q.boss ? -0.081 : -0.093;
    const twist = (q.high && !far ? (q.boss ? -0.407 : -0.484) : 0.027) * sin(PI * clamp(k1 / 0.938));
    const base = mix(1.061, -0.41, drive);
    const open =
      (q.boss ? (q.high && !far ? 0.482 : far ? 0.175 : 0.338) : 0.037) * sin(PI * drive) +
      mix(0.725, 0.888 + 0.026 * snap, drive);
    return {
      elbow: [pitch + 0.053 - 0.151 * (1 - drive) + twist, d * base, d * (0.125 + 0.032 * sin(PI * k1))],
      wrist: [-0.051 + 0.037 * drive + 0.32 * twist, -d * (open + base), d * (0.097 + 0.051 * (1 - drive))],
      thumb: [-0.896 + 0.843 * snap, 0, 0],
    };
  }
  function tips(k, d, q) {
    const s = scale(q) / (P.shore * P.bond);
    return P.local(k, d, grasp(k, d, q), hinge(k, q)).map(({ x, y, z }) => ({
      x: x * s,
      y: y * s,
      z: z * s,
    }));
  }
  const duration = (boss) => (boss ? 0.324 : 0.252);
  function plan(e, a) {
    const boss = e.kind === 2;
    const q = { boss, lead: e.turn % 2 ? 1 : -1, high: e.turn % 3 === 1, angle: a.angle, draw: 0 };
    const length = hypot(a.x - e.x, a.z - e.z) / scale(q);
    q.draw = clamp(length - 3.14, -0.814, 0.543);
    return {
      ...q,
      gate: a.gate || null,
      span: duration(boss),
      k: 0,
      release: 0,
      contacts: [null, null],
      caught: false,
      stopped: false,
      paid: false,
      hostile: true,
      from: { x: e.x, z: e.z },
    };
  }
  const count = 9,
    pitch = 0.303,
    half = count * pitch * 0.5;
  const planks = Array.from({ length: count }, (_, i) => {
    const d = i - 4;
    const h = 1.275 + 0.285 * (1 - abs(d) / 4) + (abs(d) === 4 ? 0.317 : 0);
    const x = d * pitch;
    const bars = [0.286, h - 0.26];
    // Small chased rivets and nail heads don't make the plate larger.
    const faces = [
      [0, h, 0.16, 0.149, 0, "wood"],
      ...[...bars, h - 0.039].map((y, j) => [
        y - (j === 2 ? 0.058 : 0.064),
        y + (j === 2 ? 0.058 : 0.064),
        0.218,
        0.151,
        -0.009,
        "plate",
      ]),
    ];
    return { x, h, bars, i, faces };
  });
  // The front consists of independently sprung oak slats. Coarse
  // rejection against one shutter, then each solid board and its bands.
  // Transform both ends of a tooth path into the moving plank's
  // resting frame. Only the last fractions of a second have any motion.
  function moving(gate, o, t) {
    if (!gate.impacts?.length || t == null || t - gate.impacts.at(-1).at > 0.68) return null;
    const { depth, lean, twist } = plankPose(gate, o.i, t);
    if (!(depth || lean || twist)) return null;
    return { x: o.x, depth, c: cos(lean), s: sin(lean), u: cos(twist), v: sin(twist) };
  }
  function unseat(w, p) {
    if (!p) return w;
    const x = w.x - p.x,
      z = w.z - p.depth;
    const a = z * p.c - w.y * p.s;
    return { x: x * p.u - a * p.v + p.x, y: w.y * p.c + z * p.s, z: a * p.u + x * p.v };
  }
  function seat(w, p) {
    if (!p) return w;
    const x = w.x - p.x,
      z = w.z * p.u - x * p.v;
    return { x: x * p.u + w.z * p.v + p.x, y: w.y * p.c - z * p.s, z: z * p.c + w.y * p.s + p.depth };
  }
  function rotate(x, z, a) {
    return { x: x * cos(a) + z * sin(a), z: z * cos(a) - x * sin(a) };
  }
  function gateFace(gate, v, w, r, ta = /** @type {number|null} */ (null), tb = ta) {
    if (!gate?.hp) return null;
    if (gate.handcart) return relief().face(gate, v, w, r, ta, tb);
    const a = gate.yaw;
    if (!a) return slab(gate, v, w, r, ta, tb);
    const local = (p) => ({ ...rotate(p.x - gate.x, p.z - gate.z, -a), y: p.y });
    const face = slab({ x: 0, z: 0, hp: gate.hp, impacts: gate.impacts }, local(v), local(w), r, ta, tb);
    if (!face) return null;
    const n = rotate(face.nx, face.nz, a),
      p = rotate(face.landing.x, face.landing.z, a);
    face.nx = n.x;
    face.nz = n.z;
    face.landing.x = gate.x + p.x;
    face.landing.z = gate.z + p.z;
    return face;
  }
  function slab(gate, v, w, r, ta, tb) {
    if (
      !gate?.hp ||
      max(v.z, w.z) < gate.z - r - 0.388 ||
      min(v.z, w.z) > gate.z + r + 0.501 ||
      min(v.x, w.x) > gate.x + half + r ||
      max(v.x, w.x) < gate.x - half - r
    )
      return null;
    let mark = /** @type {any} */ (null);
    const a = { x: v.x - gate.x, y: v.y, z: v.z - gate.z },
      b = { x: w.x - gate.x, y: w.y, z: w.z - gate.z };
    for (const o of planks) {
      if (min(a.x, b.x) > o.x + 0.192 + r || max(a.x, b.x) < o.x - 0.192 - r) continue;
      const start = unseat(a, moving(gate, o, ta)),
        end = unseat(b, moving(gate, o, tb));
      const x = start.x,
        z = start.z,
        vx = end.x - x,
        vy = end.y - start.y,
        vz = end.z - z;
      if (
        min(x, x + vx) > o.x + 0.153 + r ||
        max(x, x + vx) < o.x - 0.153 - r ||
        min(start.y, end.y) > o.h + 0.025 + r
      )
        continue;
      for (const face of o.faces) {
        const [a, b, h, u, p] = face;
        const l = +a,
          top = +b,
          center = +p,
          width = +u,
          depth = +h / 2;
        let t = 0;
        // Outside distance to the actual box, including its round
        // radius at the edge. Advance on separating planes, not expanded
        // square corners. A glancing contact can't jump across a seam.
        for (let i = 0; i < 18 && t <= 1 && (!mark || t < mark.time); i++) {
          const tx = x + vx * t,
            ty = start.y + vy * t,
            tz = z + vz * t;
          const px = clamp(tx, o.x - width, o.x + width),
            py = clamp(ty, l, top),
            pz = clamp(tz, center - depth, center + depth);
          const dx = tx - px,
            dy = ty - py,
            dz = tz - pz;
          const d = hypot(dx, dy, dz);
          if (d <= r + 1e-6) {
            const norm = d || 1;
            const at = seat({ x: px, y: py, z: pz }, moving(gate, o, ta == null ? null : mix(ta, tb, t)));
            mark = {
              time: t,
              index: o.i,
              material: face[5],
              nx: dx / norm,
              ny: dy / norm,
              nz: d ? dz / norm : -1,
              local: { x: px - o.x, y: py, z: pz },
              landing: { x: gate.x + at.x, y: at.y, z: gate.z + at.z, down: 0 },
            };
            break;
          }
          const approach = -(vx * dx + vy * dy + vz * dz);
          if (approach < 1e-13) break;
          t += (d * (d - r)) / approach;
        }
      }
    }
    return mark;
  }
  const samples = 48;
  const frame = (q, k, d, e, ratio, prior, now, elapsed) => {
    const sn = sin(q.angle),
      cs = cos(q.angle),
      x = mix(q.from.x, e.x, ratio),
      z = mix(q.from.z, e.z, ratio);
    const h = C.between(prior, now, elapsed);
    const pts = tips(k, d, q).map((v) => ({
      x: x + v.x * cs + v.z * sn,
      y: v.y,
      z: z + v.z * cs - v.x * sn,
    }));
    return { k, x, z, h, pts };
  };
  // Vertical clipping matters on the ship carrier. Its upper claw
  // can clear the head as well as the top of a low or broken shutter.
  function torso(v, w, a, b, r, ceiling) {
    const dy = w.y - v.y;
    let from = 0,
      to = 1;
    if (v.y > ceiling) {
      if (w.y > ceiling) return Infinity;
      from = (ceiling - v.y) / dy;
    } else if (w.y > ceiling) to = (ceiling - v.y) / dy;
    const blend = (v, w) => ({ x: mix(v.x, w.x, from), z: mix(v.z, w.z, from) });
    const t =
      from > 0 ? from + (1 - from) * C.capsule(blend(v, w), w, blend(a, b), b, r) : C.capsule(v, w, a, b, r);
    return t <= to ? t : Infinity;
  }
  function trace(g, e, q, d, first, last, prior, now, begin, end, dt = (last - first) * q.span) {
    if (last <= first || last < 0.25 || first >= 0.921) return null;
    const at = (k) => {
      const u = (k - first) / (last - first);
      return frame(q, k, d, e, u, prior, now, mix(begin, end, u));
    };
    const [r, , , cap, width] = Physics.profile(g, g.h);
    const shield = q.boss ? 0.107 : 0.058;
    const body = min(r, width),
      limit = cap + 0.361 + shield;
    const near = max(0.25, first),
      far = min(0.921, last);
    let a = at(near);
    for (let j = Math.floor(near * samples) + 1; j <= Math.ceil(far * samples); j++) {
      const b = at(min(far, j / samples));
      const span = (b.k - a.k) * q.span;
      const t1 = g.time - dt + (b.k - first) * q.span;
      if (span < 1e-10) continue;
      const guard = Face.release(g, t1 - span, span);
      const close =
        hypot(a.x - a.h.x, a.z - a.h.z) < (q.boss ? 6.14 : 3.65) + hypot(b.h.x - a.h.x, b.h.z - a.h.z);
      let mark = /** @type {any} */ (null);
      for (let i = 0; i < a.pts.length; i++) {
        const v = a.pts[i],
          w = b.pts[i];
        const vx = (w.x - v.x) / span,
          vy = (w.y - v.y) / span,
          vz = (w.z - v.z) / span;
        const contact = gateFace(q.gate, v, w, shield, t1 - span, t1);
        let t = close && !q.caught ? torso(v, w, a.h, b.h, body + shield, limit) : Infinity;
        let board = /** @type {any} */ (b.h.board && t <= guard ? null : undefined);
        const speed = hypot(vx, vz);
        const angle = speed > 0.2 ? atan2(vx, vz) : q.angle;
        if (!q.caught && close && b.h.board && !g.protectedAt(g.time) && speed > 0.02) {
          const plate = Face.flight(
            g,
            { x: v.x, z: v.z, vx, vz },
            a.h,
            span,
            shield,
            (s) => v.y + s * vy,
            abs(vy),
            min(guard, t, contact?.time ?? 1),
            0,
            b.h,
            g.guardStart(t1 - span, span),
          );
          if (plate) {
            t = plate.fraction;
            board = { ...plate.stop, stroke: 2, direction: angle, high: b.h.board.pitch < -0.32 };
          }
        }
        const wall = contact && contact.time < t - 1e-8;
        if (wall) t = contact.time;
        if (t > 1 || (mark && t >= mark.time - 1e-8 && !(board && !mark.board && t <= mark.time + 1e-8)))
          continue;
        const px = mix(v.x, w.x, t),
          pz = mix(v.z, w.z, t);
        const hx = mix(a.h.x, b.h.x, t),
          hz = mix(a.h.z, b.h.z, t);
        const normal = wall ? atan2(-contact.nx, -contact.nz) : atan2(hx - px, hz - pz);
        mark = {
          time: t,
          at: t1 - span + t * span,
          part: i,
          d,
          phase: mix(a.k, b.k, t),
          age: 0,
          board: wall ? undefined : board,
          angle,
          normal,
          load: clamp(0.771 + 0.036 * speed, 0.83, q.boss ? 1.34 : 1.166),
          vertical: clamp(vy * 0.28, -1.704, 1.117),
          landing: wall
            ? contact.landing
            : {
                x: hx - sin(normal) * body,
                y: mix(v.y, w.y, t),
                z: hz - cos(normal) * body,
                down: clamp(-vy / (speed || 0.1)),
              },
          gate: wall ? contact : null,
        };
      }
      if (mark) return mark;
      a = b;
    }
    return null;
  }
  // A plank has its own damping and is coupled to its neighbours by
  // the transverse straps. Repeated impulses add without snapping back.
  function dent(gate, at, hit) {
    if (gate.handcart) return;
    const hits = (gate.impacts || []).filter((p) => at - p.at < 0.73);
    if (hits.length >= 6) hits.shift();
    hits.push({
      at,
      i: hit.gate.index,
      y: hit.landing.y,
      load: hit.load,
      metal: hit.gate.material === "plate",
      side: clamp(hit.gate.local.x / pitch, -0.5, 0.5),
    });
    gate.impacts = hits;
  }
  function plankPose(gate, i, t) {
    let depth = 0,
      lean = 0,
      twist = 0;
    for (const p of gate.impacts || []) {
      const distance = abs(p.i - i),
        age = t - p.at - 0.028 * distance;
      if (age < 0 || age > 0.58 || distance > 3) continue;
      const w = (p.metal ? 0.099 : 0.125) * p.load * Math.pow(p.metal ? 0.562 : 0.347, distance);
      const force = w * Math.exp(-8.42 * age) * sin(34.12 * age);
      depth += force;
      lean += force * (p.y - 0.47) * 0.552;
      twist -= force * p.side * 0.745;
    }
    return {
      depth: clamp(depth, -0.062, 0.162),
      lean: clamp(lean, -0.08, 0.087),
      twist: clamp(twist, -0.1, 0.1),
    };
  }
  function report(g, q, mark, status, loss) {
    const o = {
      phase: mark.phase,
      which: mark.d,
      jaw: mark.part % 2,
      height: mark.landing.y,
      at: g.time,
      status,
      loss,
      angle: q.angle,
    };
    if (g.siege) g.siege.lastClaw = o;
    const s = g.practice?.sluice;
    if (s) {
      if (mark.gate) {
        s.plank = { ...o, index: mark.gate.index };
        s.passes.at(-1).loss = loss;
      } else {
        s.hero = { ...o, mark };
        s.passes.at(-1).before = { x: g.h.x, z: g.h.z, at: g.time };
        if (mark.held) s.blocked++;
        if (status === "架反") s.stops++;
      }
    }
  }
  function bodyHit(g, e, q, mark) {
    q.caught = true;
    const before = g.art.block,
      taken = g.tally.taken,
      parries = g.art.parried,
      inv = g.protectedAt(mark.at);
    e.striking = {
      pincer: mark,
      id: 2,
      load: mark.load,
      normal: mark.normal,
      angle: mark.angle,
      y: mark.landing.y,
      landing: mark.landing,
      board: mark.board,
    };
    try {
      g.hurt(q.boss ? 17 : 9, e, "claw", e, mark.at);
    } finally {
      delete e.striking;
    }
    const block = g.art.block !== before ? g.art.block : null;
    mark.held = !!block;
    const perfect = g.art.parried > parries;
    // A parry arrests the shared shoulder. A sustained physical block
    // stops its own wrist, leaving the far arm free to hit a gate.
    if (perfect && g.siege) {
      g.siege.signal = min(100, g.siege.signal + 16);
      g.siege.stops++;
    }
    const status =
      inv
        ? "闪过"
        : perfect
          ? "架反"
          : block?.exhausted
            ? "力竭"
            : block?.endure
              ? "持盾"
              : block
                ? "短架"
                : mark.board === null
                  ? "漏防"
                  : "受击";
    report(g, q, mark, status, g.tally.taken - taken);
    if (e.hp <= 0 || inv) return;
    const impulse =
      (q.boss ? 0.574 : 1) * mark.load * (perfect ? 3.99 : block?.endure ? 2.31 : block ? 1.82 : 0.776);
    const theta = mark.angle + PI + mark.d * 0.333;
    Physics.kick(e, theta, impulse * 0.647, mark.d * 0.206, -mark.vertical * 0.293, Physics.profile(g, e)[1]);
    e.knockX = (e.knockX || 0) + sin(theta) * impulse;
    e.knockZ = (e.knockZ || 0) + cos(theta) * impulse;
    if (perfect) q.stopped = true;
  }
  function interrupted(e) {
    const q = e.claws;
    if (!q?.hostile || q.stopped || q.k >= 0.92 || q.paid) return false;
    q.stopped = true;
    return !q.caught;
  }
  // Include partial ticks when the alarm expires or the wrist closes.
  function step(g, e, dt, prior, breach, whole = dt) {
    const q = e.claws;
    if (!q || dt <= 0) return;
    if (q.stopped || q.k >= 1) {
      P.relax(e, dt);
      return;
    }
    const first = q.k,
      last = min(1, first + dt / q.span);
    const now = C.snap(g, g.time - dt);
    const start = 1 - dt / whole,
      end = start + ((last - first) * q.span) / whole;
    for (const hit of q.contacts) if (hit) hit.age += dt;
    const sweep = (d) => trace(g, e, q, d, first, last, prior || now, now, start, end, dt);
    const contacts = [];
    if (last > 0.25 && first < 0.921) {
      for (const d of [-1, 1]) {
        if (q.contacts[d > 0 ? 1 : 0]) continue;
        const mark = sweep(d);
        if (mark) contacts.push(mark);
      }
    }
    q.k = last;
    contacts.sort((a, b) => a.phase - b.phase);
    for (let mark of contacts) {
      if (q.stopped || g.result || e.hp <= 0) break;
      // A hero and a slat can be reached by the trailing hand during
      // one tick. Recheck after the first hand has occupied the hero.
      if (!mark.gate && q.caught) {
        mark = sweep(mark.d);
        if (!mark) continue;
      }
      if (!mark.gate && g.protectedAt(mark.at)) {
        // I-frames still register a dodge, but can't anchor a claw in
        // empty space or make the shutter behind the player invulnerable.
        bodyHit(g, e, q, mark);
        mark = sweep(mark.d);
        if (!mark) continue;
      }
      if (mark.gate && !q.gate.hp) continue;
      q.contacts[mark.d > 0 ? 1 : 0] = mark;
      if (!mark.gate) {
        bodyHit(g, e, q, mark);
        if (q.stopped) q.k = mark.phase;
      } else {
        const gate = q.gate;
        dent(gate, g.time, mark);
        if (!q.paid) {
          q.paid = true;
          const old = gate.hp;
          breach(g, gate, q.boss ? 27 : 19, mark);
          report(g, q, mark, mark.gate.material === "wood" ? "橡木" : "铁箍", old - gate.hp);
        }
        g.emit("clawGate", { gate, mark, unit: e });
      }
    }
    q.from.x = e.x;
    q.from.z = e.z;
  }
  // A live shutter and its gun base form one obstacle. Split long
  // dashes and slide along the rounded corners. Ruins have no support.
  function free(gates, x, z, r = 0) {
    for (const gate of gates) {
      if (!gate.hp) continue;
      const d = rotate(x - gate.x, z - gate.z, -(gate.yaw || 0));
      const dx = max(0, abs(d.x) - half);
      const dz = max(0, -0.118 - d.z, gate.drill ? d.z - 0.118 : 0);
      if (dx * dx + dz * dz <= r * r) return false;
    }
    return true;
  }
  function move(g, p, x, z, limit) {
    const r = p === g.h ? 0.343 : p === g.pet ? 0.193 : p.carapace ? Physics.profile(g, p)[0] * 0.792 : 0.176;
    const n = max(1, Math.ceil(hypot(x, z) / 0.149));
    const gates = g.siege.gates, escort = g.siege.relief && relief();
    for (let i = 0; i < n; i++) {
      const tx = clamp(p.x + x / n, -limit.x, limit.x),
        tz = clamp(p.z + z / n, -limit.z, limit.z);
      if ((!escort || escort.free(g, tx, p.z, r)) &&
          (free(gates, tx, p.z, r) || (!free(gates, p.x, p.z, r) && free(gates, tx, p.z)))) p.x = tx;
      if ((!escort || escort.free(g, p.x, tz, r)) && (free(gates, p.x, tz, r) || tz < p.z)) p.z = tz;
    }
  }
  function rig(g, e, artillery = false, ram = false) {
    const boss = ram || (artillery ? g.zone === 2 : g.zone !== 0);
    const turn = !artillery && g.zone === 1 ? 1 : 0;
    const d = ram ? 8 : artillery ? 7.8 : boss ? 3.58 : 1.78;
    const damage = ram ? 33 : artillery ? (boss ? 14 : 17) : boss ? 27 : 19;
    const x = ram ? (g.zone === 1 ? 1.84 : 0) : !artillery && g.zone === 1 ? 0.149 : 0,
      z = ram
        ? d - (g.zone === 2 ? 0.58 : 2.9)
        : artillery
          ? d - [0.58, 1.84, 0.58][g.zone]
          : [1.29, 3, 2.69][g.zone];
    // Face across the screen, with the gate slightly upstage. The
    // default desktop lens can see the boots, both hands and the wood.
    const yaw = 1.963;
    const post = rotate(0, -d * 0.445, yaw);
    const gate = {
      ...rotate(0, d * 0.555, yaw),
      yaw,
      drill: true,
      hp: 3 * damage,
      max: 3 * damage,
      kind: 1,
      id: 1,
      flash: 0,
      mend: 0,
    };
    Object.assign(e, post, {
      kind: boss ? 2 : artillery ? 1 : 0,
      carapace: true,
      elite: 0,
      angle: yaw,
      cool: 1.179,
      turn,
      lane: 1,
      slow: 0,
      lured: 0,
      aim: null,
      claws: null,
    });
    Object.assign(g.h, rotate(x, z - d * 0.445, yaw), { angle: yaw - PI });
    g.practice.sluice = {
      artillery,
      ram,
      flights: [],
      reflected: 0,
      returns: 0,
      gate,
      gates: [gate],
      turn,
      post,
      rounds: 0,
      stops: 0,
      passes: [],
      blocked: 0,
      broken: 0,
      hero: null,
      plank: null,
    };
    g.sight = e;
  }
  // Three strokes in one lane. No turret, payout, city signal or siege
  // result is allocated. Rehearse each pass from the same approach.
  function teach(g, e, dt, wind) {
    const drill = g.practice,
      s = drill.sluice;
    if (drill.finished != null || s.flights?.length) return;
    if (s.rounds >= 3 || !s.gate.hp) {
      drill.finished = g.time;
      return;
    }
    const dx = s.post.x - e.x,
      dz = s.post.z - e.z;
    const dist = hypot(dx, dz);
    e.angle = atan2(s.gate.x - e.x, s.gate.z - e.z);
    if (dist > 0.004) {
      const d = min(1, (dt * (e.kind === 2 ? 1.61 : 2.47)) / dist);
      g.moveBy(e, dx * d, dz * d);
      e.walk += dist * d * 5.81;
    }
    if (e.cool > 0 || (s.ram && dist > 0.006)) return;
    if (drill.started < 0) drill.started = g.time;
    e.turn = s.turn;
    s.rounds++;
    s.passes.push({ loss: 0, travel: 0, before: null });
    s.hero = s.plank = null;
    s.lastRound = s.lastRam = null;
    wind(g, e, s.ram ? 2 : s.artillery ? 1 : 0, s.gate);
  }
  function clock(g) {
    if (!g.practice.slow) return 1;
    const e = g.enemies[0];
    const pass = g.practice.sluice;
    if (pass.ram) {
      const q = e?.aim?.ram;
      if (q) {
        if (q.mark) return 0.293;
        if (q.elapsed >= q.delay - 0.113) return 0.107;
        return q.delay - q.elapsed < 0.284 ? 0.253 : 0.711;
      }
      if (e?.brake && e.swing > 0.391) return 0.326;
    }
    if (pass.artillery) {
      const p = pass.flights[0];
      if (p) {
        if (p.returning) return 0.192;
        // Two inputs are needed before the rising shield meets the ball.
        // The knight stands farther out from the gate in the high lesson.
        if (g.zone === 1 && p.left < 0.61) return p.left < 0.41 ? 0.126 : 0.29;
        return p.left < 0.242 ? 0.126 : 0.51;
      }
      if (pass.hero && g.time - pass.hero.at < 0.193) return 0.288;
    }
    if (e?.claws) return e.claws.k < 0.93 && !e.claws.stopped ? 0.181 : 0.54;
    if (e?.aim) return e.aim.t < 0.14 ? 0.357 : 0.678;
    return 1;
  }
  return {
    duration,
    rig,
    teach,
    clock,
    move,
    free,
    hinge,
    grasp,
    plan,
    scale,
    tips,
    trace,
    step,
    interrupted,
    gateFace,
    planks,
    plankPose,
    dent,
    half,
    pitch,
  };
})();
if (typeof module !== "undefined") module.exports = FrostBreakwater;
