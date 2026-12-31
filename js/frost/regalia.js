"use strict";
// The three mainland sovereigns' battle mechanisms. These live on the
// spawned keeper and never read or write the saved cosmetic regalia.
const FrostRegalia = (() => {
  const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const Face = typeof module !== "undefined" ? require("./guardface") : FrostGuardFace;
  const Ray = typeof module !== "undefined" ? require("./trajectory") : FrostTrajectory;
  const T = typeof module !== "undefined" ? require("./traction") : FrostTraction;
  const { abs, atan2, sin, cos, hypot, min, max, sqrt, PI } = Math;
  const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
  const wrap = (a) => atan2(sin(a), cos(a));
  const heading = (p, q) => atan2(q.x - p.x, q.z - p.z);
  const distance = (p, q) => hypot(p.x - q.x, p.z - q.z);
  const blend = (a, b, t) => a + (b - a) * t;
  const marks = new WeakMap();
  const read = (e) => marks.get(e);
  // This warning reads the recovery of a committed melee -> spell pair.
  // Never advance, lock a direction or reserve a roll here. The caster can
  // still turn, freeze, or die before the ordinary World.ai release.
  const scatterSpan = 0.432;
  function scatter(g, e) {
    if (
      !e?.spellDue ||
      e.kind !== 2 ||
      !(e.hp > 0) ||
      !(e.cool <= scatterSpan) ||
      e.wind ||
      e.fall ||
      e.shield ||
      e.stun > 0 ||
      e.staggered > 0 ||
      e.swing > 0.038 ||
      e.opening > 0 ||
      e.turned ||
      g.intro > 0 ||
      g.wave !== 3 ||
      g.zone < 0 ||
      g.zone > 2 ||
      g.result ||
      g.town ||
      g.practice ||
      g.trail ||
      g.wreck ||
      g.siege ||
      g.delve ||
      g.caravan ||
      g.finale ||
      g.vigil ||
      g.boarding ||
      g.raid ||
      g.abbey ||
      g.prism ||
      !g.enemies.includes(e)
    )
      return null;
    const rules = typeof module !== "undefined" ? require("./model") : Frost;
    if (g.zone !== 2 && e.hp >= e.max * rules.enrageAt) return null;
    const left = max(0, e.cool);
    return { left, span: scatterSpan, fill: 1 - left / scatterSpan, offset: (e.turn + 1) * 0.31 };
  }
  const moves = [
    {
      name: "荆轮回旋",
      prompt: "横移后迎刃架挡",
      cue: "侧移避开来路，迎着回刃架挡",
      tell: 1.343,
      range: 8.23,
    },
    {
      name: "熔炉合钳",
      prompt: "绕到亮侧击阀",
      cue: "从亮侧攻击阀门，或沿钳口脱身",
      tell: 1.762,
      range: 8.5,
    },
    { name: "镜刃倒卷", prompt: "站进破镜缺口", cue: "移入破镜缺口，借寒流反击", tell: 1.369, range: 8.41 },
  ];
  const reprises = [
    { ...moves[0], name: "荆轮反旋", prompt: "回刃换边，迎刃架挡", cue: "荆轮反向绕回，迎着回刃架挡" },
    { ...moves[1], name: "熔炉转钳", prompt: "沿横向箭头脱身", cue: "钳台转向，横移脱身或击破亮侧阀门" },
    { ...moves[2], name: "错镜回潮", prompt: "追上新的缺口", cue: "找准新缺口，迎着寒流穿过" },
  ];
  const repriseAt = 0.6;
  // The carrier finishes its stroke even after the only contact has
  // been resolved. Hide prompts and silence return warnings at contact.
  const running = (s) => s && (s.phase === "tell" || s.phase === "move");
  const active = (s) => running(s) && !s.spent;
  function hint(e) {
    const s = read(e);
    if (!active(s)) return "";
    const remaining = s.phase === "tell" ? s.move.tell - s.age : s.span * (1 - s.at);
    return s.move.name + " · " + max(0.1, remaining).toFixed(1) + " 秒";
  }
  function signal(g, s, kind, p = s.owner) {
    g.emit("regalia", { kind, zone: s.zone, state: s, x: p.x, z: p.z });
  }
  function local(s, p, center = s.start) {
    const x = p.x - center.x,
      z = p.z - center.z;
    return { x: x * s.c - z * s.s, z: x * s.s + z * s.c };
  }
  function world(s, x, z, center = s.start) {
    return { x: center.x + x * s.c + z * s.s, z: center.z + z * s.c - x * s.s };
  }
  function earn(g, s) {
    const e = s.owner;
    if (e.hp <= 0 || e.opening > 0 || g.result) return;
    e.opening = 1.416;
    e.turned = false;
    e.staggered = max(e.staggered || 0, 0.439);
    P.kick(e, s.angle + PI, 1.69, 0.374, 0.73, P.profile(g, e)[1]);
    g.tally.openings++;
    g.emit("opening", e);
  }
  function finish(g, s, outcome) {
    if (!running(s)) return;
    const e = s.owner;
    s.phase = "recover";
    s.outcome = outcome;
    s.recoil = 0;
    s.rest = outcome === "break" ? 0.586 : 0.419;
    e.cool = outcome === "break" ? 0.59 : 0.361;
    if (outcome === "break") earn(g, s);
    signal(g, s, outcome);
  }

  // The cutting rim leaves the pommel of the left axe. Sample one closed
  // orbit in metres, clipping against the circular arena before any cue.
  // Both the warning and the sub-frame collision sweep use these chords.
  const rim = 0.418,
    slices = 72;
  function orbit(g, s) {
    const far = min(s.distance + 1.936, 9.782);
    const points = [];
    let length = 0;
    for (let i = 0; i <= slices; i++) {
      // Brake into the far pin and pull away from rest. Both limbs
      // now meet at zero speed, even though the return is much wider.
      const u = i / slices;
      const fraction = 2 * min(u, 1 - u);
      const ease = fraction + fraction * fraction * (1 - fraction);
      const a = PI * (u < 0.5 ? ease : 2 - ease);
      const w = 0.5 - 0.5 * cos(a);
      // The axle always starts in the same hand. On the return attack
      // the long sweep runs back across the other side of that hand.
      const bend = u < 0.5 ? 0.517 : 2.158;
      const x = 0.946 * (1 - w) + (s.again ? bend : -bend) * sin(a);
      const z = blend(1.461, far, w);
      const r = hypot(x, z),
        t = atan2(x, z);
      const reach = Ray.ray(g, s.start, s.angle + t, r + rim);
      const k = clamp((reach - rim) / r);
      const p = { ...world(s, x * k, z * k), y: 1.736 - 0.661 * sin(u * PI) };
      if (i) length += distance(points[i - 1], p);
      points.push(p);
    }
    s.path = points;
    s.span = clamp(length / 10.98, 0.981, 1.687);
  }
  function wheel(s, at = s.at) {
    const n = clamp(at) * slices,
      i = min(slices - 1, Math.floor(n)),
      k = n - i;
    const a = s.path[i],
      b = s.path[i + 1];
    return { x: blend(a.x, b.x, k), y: blend(a.y, b.y, k), z: blend(a.z, b.z, k) };
  }
  // The normal un-aimed tap faces the nearest enemy. If the player
  // has stepped onto the return track and stopped, use the approaching
  // edge instead. No target selection, guard or timing is automatic.
  function incomingWheel(g) {
    if (g.move.x || g.move.z || g.sight || g.lock || g.target) return null;
    const s = read(g.opponent);
    if (!active(s) || s.zone || s.phase !== "move" || s.at < 0.5) return null;
    const blade = wheel(s);
    if (distance(g.h, blade) > 2.816) return null;
    const end = min(1, s.at + 0.238 / s.span);
    let prev = blade;
    for (let i = Math.floor(s.at * slices); i / slices < end; i++) {
      const next = wheel(s, min(end, (i + 1) / slices));
      if (Ray.capsule(prev, next, g.h, g.h, rim + P.knightRadius) <= 1) return blade;
      prev = next;
    }
    return null;
  }
  // Move phase is continuous even when a tick spans the end of the tell.
  const at = (g, s, phase) => g.time - (s.age - s.move.tell - s.span * phase);
  function edge(g, s, a, b, start, end, from, to) {
    const dt = (to - from) * s.span;
    if (dt <= 1e-10) return false;
    const t = Ray.capsule(a, b, start, end, rim + P.knightRadius);
    const q = { x: a.x, z: a.z, vx: (b.x - a.x) / dt, vz: (b.z - a.z) / dt };
    let plate,
      contact = t;
    if (end.board && !g.protectedAt(g.time)) {
      const clock = at(g, s, from);
      const guard = Face.release(g, clock, dt);
      const vy = (b.y - a.y) / dt;
      const stop = Face.flight(
        g,
        q,
        start,
        dt,
        rim,
        (t) => a.y + vy * t,
        abs(vy),
        min(t, guard),
        0,
        end,
        g.guardStart(clock, dt),
      );
      plate = stop?.stop ?? (t <= guard ? null : undefined);
      if (stop) contact = stop.fraction;
    }
    if (!plate && t > 1) return false;
    s.at = blend(from, to, contact);
    const parries = g.art.parried,
      damage = g.tally.taken;
    const incoming = atan2(q.vx, q.vz);
    s.spent = true;
    g.hurt(
      15,
      { x: g.h.x - sin(incoming) * 2, z: g.h.z - cos(incoming) * 2, board: plate },
      "missile",
      s.owner,
      at(g, s, s.at),
    );
    if (g.result || s.owner.hp <= 0) return true;
    if (g.art.parried !== parries) finish(g, s, "break");
    else if (g.tally.taken > damage) signal(g, s, "hit", g.h);
    return true;
  }
  function cast(g, s, h0, h1, u, v) {
    if (s.spent || v <= u) return;
    const times = (t) => (t - u) / (v - u);
    let hero = h0;
    let point = wheel(s, u);
    for (let i = Math.floor(u * slices); i < slices && i / slices < v; i++) {
      const start = max(i / slices, u),
        end = min((i + 1) / slices, v);
      const next = wheel(s, end);
      const after = end === v ? h1 : Ray.between(h0, h1, times(end));
      if (edge(g, s, point, next, hero, after, start, end)) return;
      point = next;
      hero = after;
    }
  }

  // A steel lip, with rounded endcaps, closes from either side. Work in
  // each hammer's moving frame to catch a fast diagonal exit accurately.
  const half = 1.491,
    jawRadius = 0.131;
  const jaw = (u) => blend(3.069, 0.168, u);
  function entering(x, y, limit) {
    if (abs(x) <= limit) return 0;
    if (x === y) return Infinity;
    const t = (Math.sign(x) * limit - x) / (y - x);
    return t >= 0 && t <= 1 ? t : Infinity;
  }
  // The mobile jaws rotate independently from the valve worn by the
  // keeper. Project the contact, impulse and visual guides in the same frame.
  const axis = (s) => s.angle + (s.again ? PI / 2 : 0);
  function bed(s, p) {
    const v = local(s, p, s.center);
    return s.again ? { x: -v.z, z: v.x } : v;
  }
  function press(s, a, b, u, v) {
    const start = bed(s, a),
      end = bed(s, b);
    let first = Infinity,
      sign = 0;
    const r = P.knightRadius + jawRadius;
    for (const side of [-1, 1]) {
      const p = { x: start.x - jaw(u) * side, z: start.z };
      const q = { x: end.x - jaw(v) * side, z: end.z };
      const candidate = entering(p.x, q.x, r);
      const sideHit = candidate <= 1 && abs(blend(p.z, q.z, candidate)) <= half;
      let nearest = sideHit ? candidate : Infinity;
      for (const z of [-half, half]) {
        const cap = { x: 0, z };
        nearest = min(nearest, Ray.capsule(p, q, cap, cap, r));
      }
      if (nearest < first) {
        first = nearest;
        sign = side;
      }
    }
    if (!sign) return null;
    const x = blend(a.x, b.x, first),
      z = blend(a.z, b.z, first);
    const angle = axis(s) - sign * PI * 0.5;
    return { x, z, angle, at: blend(u, v, first) };
  }
  const valveOpen = (s) =>
    s.zone === 1 && active(s) && s.age >= 0.268 && s.at < 0.632 && abs(wrap(s.angle - s.owner.angle)) < 0.082;
  const ventAngle = 0.483;
  const weapons = new Set(["blade", "art", "arrow", "cross", "flurry", "spark", "salvo"]);
  function contact(g, e, hit) {
    const s = read(e);
    if (!s) return;
    if (e.hp <= 0 || hit.lethal) {
      s.phase = "dead";
      return;
    }
    if (!valveOpen(s) || !weapons.has(hit.source)) return;
    // Source yaw is the incoming velocity. The valve occupies the
    // illuminated side of the fixed guard, never the full breastplate.
    const side = wrap(hit.angle + PI - s.angle);
    if (side < ventAngle || side > PI - ventAngle) return;
    finish(g, s, "break");
  }

  // First time a moving point touches a contracting circular front.
  // Solve for the nearer boundary from either side, including tangency.
  const frost = 0.227;
  const radius = (s, u) => blend(s.outer, s.inner, u);
  function mirror(s, before, after, u, v) {
    const x = before.x - s.start.x,
      z = before.z - s.start.z;
    const dx = after.x - before.x,
      dz = after.z - before.z;
    const r0 = radius(s, u),
      dr = radius(s, v) - r0;
    const offset = hypot(x, z) - r0;
    let f = abs(offset) <= frost ? 0 : Infinity;
    if (f !== 0) {
      const r = r0 + Math.sign(offset) * frost;
      const A = dx * dx + dz * dz - dr * dr;
      const B = x * dx + z * dz - r * dr;
      const C = x * x + z * z - r * r;
      function accept(t) {
        if (t >= -1e-8 && t <= 1 + 1e-8) f = min(f, clamp(t));
      }
      if (abs(A) < 1e-11) {
        if (abs(B) > 1e-11) accept(-C / (2 * B));
      } else {
        const D = B * B - A * C;
        if (D >= -1e-10) {
          const k = -B - (B < 0 ? -1 : 1) * sqrt(max(0, D));
          accept(k / A);
          if (k) accept(C / k);
        }
      }
    }
    if (f > 1) return null;
    const a = atan2(x + f * dx, z + f * dz);
    return {
      x: before.x + f * dx,
      z: before.z + f * dz,
      at: blend(u, v, f),
      angle: wrap(a + PI),
      gap: abs(wrap(a - s.gap)) <= s.arc + 1e-9,
    };
  }
  function ground(g, s, point) {
    if (!point || s.spent) return;
    s.spent = true;
    s.at = point.at;
    if (point.gap) return finish(g, s, "break");
    const material = T.paving(g, point.x, point.z) || "stone";
    const r = s.zone === 2 ? radius(s, point.at) : jaw(point.at);
    const load = (s.zone === 2 ? 0.749 : 1.121) * (material === "ash" ? 0.713 : 1);
    const quake = { ...point, material, load, radius: r, front: r, sole: T.worn(g) };
    const damage = g.tally.taken;
    g.hurt(
      s.zone === 2 ? 18 : 19,
      { x: point.x - sin(point.angle), z: point.z - cos(point.angle), quake },
      "spell",
      s.owner,
      at(g, s, point.at),
    );
    if (!g.result && s.owner.hp > 0 && g.tally.taken > damage) signal(g, s, "hit", point);
  }
  const eligible = (g, e) =>
    e.kind === 2 &&
    g.zone >= 0 &&
    g.zone < 3 &&
    g.wave === 3 &&
    (g.rank >= 2 || !!g.kindling || !!g.moot) &&
    !g.practice &&
    !g.siege &&
    !g.wreck &&
    !g.trail &&
    !g.delve &&
    !g.caravan &&
    !g.boarding &&
    !g.raid &&
    !g.abbey &&
    !g.prism &&
    !g.finale &&
    !g.town &&
    !g.result;
  function begin(g, s) {
    const e = s.owner;
    s.phase = "tell";
    s.age = s.at = 0;
    s.start = { x: e.x, z: e.z };
    s.angle = heading(e, g.h);
    s.distance = distance(e, g.h);
    s.s = sin(s.angle);
    s.c = cos(s.angle);
    s.before = Ray.snap(g);
    if (!s.zone) orbit(g, s);
    else if (s.zone === 1) {
      // The whole anvil fits inside the rail. A runner already at the
      // outside wall can stand clear without a last-second detour.
      const k = min(1, 6.918 / max(0.01, hypot(g.h.x, g.h.z)));
      s.center = { x: k * g.h.x, z: k * g.h.z };
      s.span = 0.638;
    } else {
      s.span = 0.987;
      s.outer = 8.469;
      s.inner = 1.16;
      s.arc = 0.432;
      // A missing pane is placed on the side that has room for feet.
      const offset = s.again ? 1.073 : 0.829;
      const room = (sign) => Ray.ray(g, e, s.angle + sign * offset, s.outer);
      // Prefer the opposite side for the second front. Near a wall
      // keep enough clear space for a complete sidestep.
      const preferred = s.again ? -s.lastSide : 1;
      const edge = room(preferred);
      const side = (s.again && edge > 3.85) || edge >= room(-preferred) ? preferred : -preferred;
      s.gap = s.angle + side * offset;
    }
    signal(g, s, "tell");
  }
  function incoming(g) {
    // An outgoing shard in the far corner need not suppress the entire
    // move. A shard still flying towards the player takes precedence.
    return g.shots.some(p => {
      const x = p.x - g.h.x, z = p.z - g.h.z;
      return x * p.vx + z * p.vz < 0 || x * x + z * z < 2.25;
    });
  }
  function step(g, e, dt) {
    if (!eligible(g, e) || !(dt > 0)) return false;
    let s = read(e);
    const again = s?.phase === "spent" && s.armed && s.outcome === "close";
    if (!s || again) {
      // Let a normal attack finish between mechanisms. Never steal a
      // committed windup or overlap an unresolved danger zone.
      if (again && (e.hp > e.max * repriseAt || e.turn < 1 || e.cool > scatterSpan || e.spellDue))
        return false;
      const move = (again ? reprises : moves)[g.zone];
      if (
        g.intro > 0.121 ||
        e.wind ||
        e.stun > 0 ||
        e.swing > 0 ||
        e.opening > 0 ||
        e.staggered > 0 ||
        g.danger.length ||
        (again ? incoming(g) : g.shots.length) ||
        distance(e, g.h) > move.range
      )
        return false;
      // Keep the previous attack intact for the final animation and
      // the photo camera until the next one can actually start.
      s = {
        owner: e,
        zone: g.zone,
        move,
        at: 0,
        age: 0,
        recoil: 0,
        armed: !again && !!g.arena?.encore,
        again: !!again,
        lastSide: again && g.zone === 2 ? Math.sign(s.gap - s.angle) : 0,
      };
      marks.set(e, s);
      begin(g, s);
    }
    if (s.phase === "recover") {
      s.recoil += dt;
      if (s.recoil >= s.rest) s.phase = "spent";
      return true;
    }
    if (!running(s)) return false;
    const now = Ray.snap(g, g.time - dt);
    // A newly raised shield has already adopted the input's facing
    // before this tick. Do not sweep it from the previous walking yaw.
    const before = now.board && !s.before.board ? { ...s.before, angle: now.angle } : s.before;
    s.before = now;
    const start = s.age;
    s.age += dt;
    const yaw = wrap(s.angle - e.angle);
    e.angle += clamp(yaw, -3.474 * dt, 3.474 * dt);
    if (s.age < s.move.tell) return true;
    if (s.phase === "tell") {
      e.angle = s.angle;
      s.phase = "move";
      signal(g, s, "release");
    }
    const a = clamp((start - s.move.tell) / s.span),
      b = clamp((s.age - s.move.tell) / s.span);
    const lo = clamp((s.move.tell - start) / dt),
      hi = clamp((s.move.tell + s.span - start) / dt);
    const h0 = lo ? Ray.between(before, now, lo) : before,
      h1 = hi < 1 ? Ray.between(before, now, hi) : now;
    if (!s.zone) cast(g, s, h0, h1, a, b);
    else if (!s.spent) ground(g, s, s.zone === 1 ? press(s, h0, h1, a, b) : mirror(s, h0, h1, a, b));
    if (!running(s)) return true;
    s.at = b;
    if (!s.zone && !s.spent && a < 0.5 && b >= 0.5) signal(g, s, "turn", wheel(s, 0.5));
    if (b >= 1) finish(g, s, "close");
    return true;
  }
  return {
    read,
    scatter,
    active,
    running,
    moves,
    reprises,
    repriseAt,
    axis,
    contact,
    step,
    hint,
    world,
    local,
    wheel,
    incomingWheel,
    rim,
    jaw,
    half,
    jawRadius,
    press,
    valveOpen,
    ventAngle,
    mirror,
    radius,
    frost,
  };
})();
if (typeof module !== "undefined") module.exports = FrostRegalia;
