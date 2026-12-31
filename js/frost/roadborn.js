"use strict";
// The three non-human wardens at the end of a caravan route. Every
// cutting edge is a finite segment on a known track. The lantern marks,
// moving weapon, shield and cart all sample that same track in metres.
const FrostRoadborn = (() => {
  const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const Ray = typeof module !== "undefined" ? require("./trajectory") : FrostTrajectory;
  const Face = typeof module !== "undefined" ? require("./guardface") : FrostGuardFace;
  const { abs, atan2, sin, cos, hypot, min, max, sqrt, PI } = Math;
  const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
  const wrap = (a) => atan2(sin(a), cos(a));
  const heading = (p, q) => atan2(q.x - p.x, q.z - p.z);
  const distance = (p, q) => hypot(p.x - q.x, p.z - q.z);
  const blend = (a, b, t) => a + (b - a) * t;
  const smooth = (x) => ((x = clamp(x)), x * x * (3 - 2 * x));
  // Same stopped-carriage spine and solid body clearance used by
  // FrostTeamster.axle and FrostTeamster.push. A sliding claw is not
  // allowed to drive a rigid chassis straight through the coach.
  const axleHalf = 0.774,
    hullClearance = 1.97,
    coachRadius = 1.14;
  const names = ["披甲角王", "赤炉掘行机", "月背霜鳐"];
  const moves = [
    {
      name: "断木冲锋",
      prompt: "侧闪诱它撞壁",
      cue: "让开角道，撞壁后追击",
      tell: 1.32,
      span: 1.13,
      reach: 12.8,
      rest: 0.67,
      damage: 35,
    },
    {
      name: "犁地横挑",
      prompt: "迎角架挡或退开",
      cue: "低头横挑，迎角架挡或退至角外",
      tell: 1.04,
      span: 0.514,
      reach: 3.29,
      rest: 0.72,
      damage: 29,
    },
    {
      name: "穿岩螺钻",
      prompt: "横移避开钻尖",
      cue: "螺钻贯穿直线，向两侧脱身",
      tell: 1.24,
      span: 0.707,
      reach: 8.51,
      rest: 0.77,
      damage: 46,
    },
    {
      name: "交错闸刃",
      prompt: "绕后击破亮炉",
      cue: "绕到背后，重击或连击两次截断炉压",
      tell: 1.78,
      span: 1.02,
      reach: 4.34,
      rest: 0.61,
      damage: 43,
    },
    {
      name: "极光折射",
      prompt: "贴身或绕后",
      cue: "光束穿盾，贴近胸前暗区或绕至背后",
      tell: 1.33,
      span: 1.52,
      reach: 11.2,
      rest: 0.69,
      damage: 61,
    },
    {
      name: "剪翼低掠",
      prompt: "避开下压的冰翼",
      cue: "看准下压一侧，穿过翼根或朝高翼躲",
      tell: 1.25,
      span: 1.07,
      reach: 11.32,
      rest: 0.77,
      damage: 53,
    },
  ];
  const registry = new WeakMap();
  const read = (e) => registry.get(e);
  const running = (s) => s && (s.phase === "tell" || s.phase === "move");
  const threatens = (a) => a.cartThreat && !a.cartSpent;
  const active = (s) => running(s) && (!s.action.heroSpent || threatens(s.action));
  function hint(e) {
    const s = read(e);
    if (!active(s)) return "";
    const a = s.action;
    return (
      a.move.name +
      " · " +
      (threatens(a)
        ? a.id !== 4 && !a.heroSpent
          ? "迎击架挡护车"
          : "破防截击护车"
        : a.pins === 1
          ? "再击背炉"
          : a.move.prompt)
    );
  }
  function signal(g, s, kind, p = s.owner) {
    g.emit("roadborn", { kind, state: s, zone: s.zone, action: s.action, x: p.x, z: p.z, y: p.y });
  }
  function spawn(g, e) {
    const zone = g.zone,
      arena = g.caravan.arena;
    e.roadborn = zone;
    e.kind = 2;
    e.hp = e.max = [
      [9800, 39600, 87200],
      [18000, 47400, 98300],
      [32400, 61500, 119000],
    ][zone][g.rank - 1];
    e.toughness = [411, 483, 435][zone];
    e.angle = heading(e, g.h);
    e.walk = e.strain = e.stun = e.swing = e.flash = e.opening = e.breach = 0;
    e.wind = null;
    e.cool = 0.43;
    e.shield = false;
    e.turned = false;
    registry.set(e, {
      owner: e,
      zone,
      arena,
      phase: "walk",
      age: 0,
      clock: 0,
      pace: 0,
      gait: 0,
      step: 0,
      beat: 0,
      action: null,
      rest: 0,
      reason: "",
      retreat: null,
      lift: 0,
      stumble: 0,
    });
    return e;
  }
  function world(a, x, z) {
    return { x: a.x + x * cos(a.angle) + z * sin(a.angle), z: a.z - x * sin(a.angle) + z * cos(a.angle) };
  }
  // A warden can cross the entry line but cannot leave its own arena.
  // For a clipped charge, stop early enough for the antlers to strike
  // the rock face. A cart alongside the line can be hit independently.
  function runway(arena, a, margin) {
    const x = a.x - arena.x,
      z = a.z - arena.z;
    const p = x * sin(a.angle) + z * cos(a.angle);
    return max(0, sqrt(max(0, p * p - x * x - z * z + (arena.r - margin) ** 2)) - p);
  }
  function track(a, x, z, travel, y, angle, arc, heel, tip, width, first = 0, last = 1) {
    const p = world(a, x, z);
    return {
      x: p.x,
      z: p.z,
      dx: sin(a.angle) * travel,
      dz: cos(a.angle) * travel,
      y,
      angle: a.angle + angle,
      arc,
      heel,
      tip,
      width,
      first,
      last,
    };
  }
  function tracks(a) {
    const k = a.side;
    switch (a.id) {
      case 0:
        return [track(a, 0, 1.72, a.travel, 1.249, PI / 2, 0, -1.286, 1.286, 0.361)];
      case 1:
        return [track(a, 0, 0, 0, 1.145, -1.272 * k, 2.544 * k, 1.186, 2.633, 0.377)];
      case 2:
        return [track(a, 0, 0, a.travel + a.extension, 1.109, 0, 0, 1.057, 1.929, 0.403)];
      case 3:
        return [0, 1].map((i) => {
          const dir = i === 0 ? k : -k;
          return track(
            a,
            dir * 0.714,
            0.694,
            0,
            1.147,
            1.127 * dir,
            -1.397 * dir,
            0.598,
            3.333,
            0.293,
            i * 0.397,
            0.603 + i * 0.397,
          );
        });
      case 4:
        return [track(a, 0, 0, 0, 1.38, -0.922 * k, 1.844 * k, 2.741, 11.2, 0.343)];
      default:
        return [track(a, 0, 0.485, a.travel, 1.087, (k * PI) / 2, 0, 0.996, 3.423, 0.336)];
    }
  }
  const phase = (t, u) => (u - t.first) / (t.last - t.first);
  function edge(t, u) {
    const q = phase(t, u),
      a = t.angle + q * t.arc;
    return { x: sin(a), z: cos(a), y: t.y, a, q, heel: t.heel, l: t.tip };
  }
  function segment(t, u) {
    const b = edge(t, u);
    const x = t.x + t.dx * b.q,
      z = t.z + t.dz * b.q;
    return {
      x: x + b.x * t.heel,
      z: z + b.z * t.heel,
      xx: x + b.x * t.tip,
      zz: z + b.z * t.tip,
      y: t.y,
      r: t.width,
    };
  }
  // Segment-to-segment distance in the horizontal plane. A hero has a
  // zero-length spine. A cart keeps its two rounded ends as it turns.
  function closest(l, hx, hz, tx = 0, tz = 0) {
    const ax = l.xx - l.x,
      az = l.zz - l.z;
    const px = hx - l.x,
      pz = hz - l.z;
    const aa = ax * ax + az * az,
      bb = tx * tx + tz * tz,
      ab = ax * tx + az * tz;
    const ap = ax * px + az * pz,
      bp = tx * px + tz * pz;
    const det = aa * bb - ab * ab;
    let f = clamp(det > 1e-12 ? (bb * ap - ab * bp) / det : ap / aa);
    const u = bb > 0 ? clamp((ab * f - bp) / bb) : 0;
    f = clamp((ap + ab * u) / aa);
    const x = l.x + f * ax,
      z = l.z + f * az;
    return { x, z, y: l.y, d: hypot(x - hx - u * tx, z - hz - u * tz) };
  }
  // A translating finite edge and a straight spine form a rounded
  // parallelogram in relative space. Intersect its four rims analytically,
  // including parallel grazing trajectories that stay close for a whole tick.
  function translating(t, u, v, f, l, from, to, r, vx, vz) {
    const a = segment(t, blend(u, v, f)),
      span = ((v - u) * (l - f)) / (t.last - t.first);
    const dx = to.x - from.x,
      dz = to.z - from.z;
    const p = { x: from.x + dx * f, z: from.z + dz * f };
    const q = { x: from.x + dx * l - t.dx * span, z: from.z + dz * l - t.dz * span };
    if (closest(a, p.x - vx, p.z - vz, vx * 2, vz * 2).d <= r + 1e-9) return f;
    const heel = { x: a.x - vx, z: a.z - vz },
      tip = { x: a.xx - vx, z: a.zz - vz };
    const cap = (h) => Ray.capsule(p, q, h, h, r);
    function side(b, c) {
      const x = c.x - b.x,
        z = c.z - b.z,
        len = hypot(x, z);
      if (len < 1e-9) return Infinity;
      const nx = z / len,
        nz = -x / len;
      const gap = (p.x - b.x) * nx + (p.z - b.z) * nz;
      const speed = (q.x - p.x) * nx + (q.z - p.z) * nz;
      if (Math.abs(gap) <= r || speed * gap >= 0) return Infinity;
      const k = (Math.sign(gap) * r - gap) / speed;
      if (k < 0 || k > 1) return Infinity;
      const d = (blend(p.x, q.x, k) - b.x) * x + (blend(p.z, q.z, k) - b.z) * z;
      return d >= 0 && d <= len * len ? k : Infinity;
    }
    let k = min(cap(heel), cap(tip), side(heel, tip));
    if (vx || vz) {
      const back = { x: a.x + vx, z: a.z + vz },
        front = { x: a.xx + vx, z: a.zz + vz };
      k = min(k, cap(back), cap(front), side(back, front), side(back, heel), side(front, tip));
    }
    return Number.isFinite(k) ? blend(f, l, k) : Infinity;
  }
  // Against a stationary point the limiting bearing is tangent to
  // the circle or one of the two finite end caps, whichever lies closer.
  function turning(t, u, v, f, l, p, r) {
    const dx = p.x - t.x,
      dz = p.z - t.z,
      d = hypot(dx, dz);
    if (d > t.tip + r || d < t.heel - r) return Infinity;
    if (d < 1e-9 || d + t.heel <= r) return f;
    const q = clamp(sqrt(max(0, d * d - r * r)), t.heel, t.tip);
    const arc = Math.acos(clamp((d * d + q * q - r * r) / (2 * d * q), -1, 1));
    const angle = t.angle + t.arc * phase(t, blend(u, v, f));
    const off = Math.sign(t.arc) * wrap(atan2(dx, dz) - angle);
    if (abs(off) <= arc + 1e-10) return f;
    const speed = (abs(t.arc) * (v - u)) / (t.last - t.first);
    const k = f + ((off < 0 ? 2 * PI + off : off) - arc) / speed;
    return k <= l + 1e-10 ? min(l, k) : Infinity;
  }
  // Continuous collision, including turns and partial ticks. The
  // separation is Lipschitz with the maximum tip speed plus the actor's
  // travel. Prune intervals that cannot touch, then refine chronologically
  // to 0.1 mm. A grazing edge cannot jump over a stationary sample.
  function trace(t, u, v, from, to, r, cart = false, g = /** @type {any} */ (null)) {
    const span = v - u;
    if (span < 0 || v < t.first || u > t.last) return null;
    const f = span > 0 ? clamp((t.first - u) / span) : 0;
    const l = span > 0 ? clamp((t.last - u) / span) : 1;
    const dx = to.x - from.x,
      dz = to.z - from.z;
    const vx = cart ? sin(from.angle) * axleHalf : 0,
      vz = cart ? cos(from.angle) * axleHalf : 0;
    const speed = span / (t.last - t.first);
    const linear = hypot(dx - t.dx * speed, dz - t.dz * speed);
    const spin = abs(t.arc) * t.tip * speed;
    const limit = linear + spin;
    const rad = r + t.width;
    const at = (k) =>
      closest(segment(t, u + span * k), from.x + k * dx - vx, from.z + k * dz - vz, 2 * vx, 2 * vz);
    // A flat overlap can extend over most of an interval. Test the
    // earliest endpoint once and skip a known-clear piece immediately.
    function search(a, b, start) {
      if (start.d <= rad + 0.00001) return a;
      const length = limit * (b - a);
      if (start.d > rad + length || length < 1e-10) return Infinity;
      const m = (a + b) * 0.5,
        mid = at(m);
      if (mid.d > rad + length * 0.5) return Infinity;
      const left = search(a, m, start);
      if (Number.isFinite(left)) return left;
      return search(m, b, mid);
    }
    const body =
      t.arc === 0
        ? translating(t, u, v, f, l, from, to, rad, vx, vz)
        : !cart && !dx && !dz
          ? turning(t, u, v, f, l, from, rad)
          : search(f, l, at(f));
    // Raised shields use their real moving facets. A brief tap retains
    // the same angular rule as a normal melee strike.
    let board,
      k = body;
    if (g?.art.brace?.raised && Face.frame(g)) {
      const ox = t.x + t.dx * phase(t, u),
        oz = t.z + t.dz * phase(t, u);
      const ex = t.x + t.dx * phase(t, v),
        ez = t.z + t.dz * phase(t, v);
      const w = { id: 0, range: t.tip + t.width, length: t.tip, move: { width: t.width, arc: t.arc * 0.5 } };
      const stop = Face.steel(
        g,
        w,
        from,
        f,
        min(l, body),
        (p) => edge(t, u + p * span),
        spin,
        speed,
        from.x - ox,
        from.z - oz,
        to.x - ex,
        to.z - ez,
      );
      board = stop?.stop ?? null;
      if (stop) k = stop.fraction;
    }
    if (!Number.isFinite(k)) return null;
    const p = at(k);
    const angle = atan2(from.x + dx * k - p.x, from.z + dz * k - p.z);
    return { k, u: u + k * span, p, angle, board };
  }
  function first(a, u, v, from, to, r, cart = false, g = /** @type {any} */ (null)) {
    let hit = /** @type {any} */ (null);
    for (const t of a.tracks) {
      const h = trace(t, u, v, from, to, r, cart, g);
      if (h && (!hit || h.k < hit.k)) hit = h;
    }
    return hit;
  }
  // Predict the body stop *before* committing to a lane. During an
  // attack the explicit track owns translation and bypasses the walking
  // slide. Sweeping a point against the axle gives the same clearance.
  function clearance(start, distance, cart) {
    if (!(distance > 0 && cart?.hp > 0)) return distance;
    const axle = track(cart, 0, 0, 0, 0, 0, 0, -axleHalf, axleHalf, 0);
    const near = closest(segment(axle, 0), start.x, start.z);
    if (near.d <= hullClearance + 1e-7) {
      const away = sin(start.angle) * (start.x - near.x) + cos(start.angle) * (start.z - near.z);
      return away >= 0 ? distance : 0;
    }
    const h = trace(axle, 0, 1, start, world(start, 0, distance), hullClearance);
    return distance * (h?.k ?? 1);
  }
  function glide(a, side, h, arena, cart) {
    const d = distance(a, h);
    const offset = Math.asin(min(0.84, 2.14 / max(0.1, d)));
    const angle = heading(a, h) - side * offset;
    const lane = { x: a.x, z: a.z, angle };
    const tip = { ...world(lane, side * 3.423, 0.485), angle };
    const length = min(12.68, runway(arena, lane, 1.54), runway(arena, tip, 0.028));
    return { side, angle, travel: clearance(lane, length, cart), goal: d * cos(offset) };
  }
  function prepare(g, s, id) {
    const e = s.owner,
      move = moves[id],
      h = g.h;
    const side = s.beat % 4 < 2 ? 1 : -1;
    const angle = heading(e, h),
      cart = g.caravan.cart;
    const a = {
      x: e.x,
      z: e.z,
      initial: e.angle,
      angle,
      move,
      id,
      side,
      tell: move.tell,
      span: move.span,
      travel: 0,
      extension: 0,
      wall: false,
      at: 0,
      prep: 0,
      pins: 0,
      spentAt: Infinity,
      tracks: /** @type {any[]} */ ([]),
      heroSpent: false,
      cartSpent: false,
      cartThreat: false,
      arrest: 1,
      second: false,
      heroDodged: false,
      threatened: /** @type {any} */ (null),
    };
    if (id === 0) {
      const wall = runway(s.arena, a, 1.972);
      a.travel = clearance(a, wall, cart);
      a.wall = a.travel === wall;
      a.span = max(0.38, (move.span * a.travel) / 13.7);
    } else if (id === 2) {
      // Telescoping rods can still extend past a halted carriage,
      // but never through the enclosing cliff beyond the drill tip.
      const reach = runway(s.arena, a, 1.944);
      a.extension = min(3.22, reach);
      a.travel = clearance(a, min(3.42, reach - a.extension), cart);
    } else if (id === 5) {
      // Switch leading wing only while choosing the approach. Once
      // the glow appears both the direction and area remain locked.
      let pass = glide(a, side, h, s.arena, cart);
      if (pass.travel < pass.goal + 0.32) {
        const alt = glide(a, -side, h, s.arena, cart);
        if (alt.travel > pass.travel + 0.163) pass = alt;
      }
      a.side = pass.side;
      a.angle = pass.angle;
      a.travel = pass.travel;
      a.span = max(0.38, (move.span * a.travel) / 12.68);
    }
    a.tracks = tracks(a);
    if (cart?.hp > 0) {
      a.threatened = first(a, 0, 1, cart, cart, coachRadius, true);
      a.cartThreat = !!a.threatened;
      // A solid wagon catches an axial thrust. It cannot stop a ray
      // or a sideways sweep. Preview only the reachable part of the lane.
      if (a.threatened && (id === 0 || id === 2)) a.arrest = a.threatened.u;
    }
    s.retreat = null;
    s.lift = 0;
    s.action = a;
    s.phase = "tell";
    s.age = 0;
    s.beat++;
    s.reason = "";
    signal(g, s, "tell");
    return a;
  }
  // Local offsets of the rigid body. The rotating horns and ray emitter
  // yaw around the planted body's pivot. Travelling attacks stay locked
  // to a single heading from the instant the warning appears.
  function body(a, u, prep = 1) {
    const p = world(a, 0, u * a.travel);
    const angle =
      a.angle +
      (a.id === 1 ? a.side * (2.544 * u - 1.272 - 0.598) : a.id === 4 ? a.side * (1.844 * u - 0.922) : 0);
    return { x: p.x, z: p.z, angle: a.initial + wrap(angle - a.initial) * smooth(prep * 1.82) };
  }
  function stagger(g, s, reason) {
    const e = s.owner;
    if (!(e.hp > 0) || g.result) return;
    const earn = !(e.opening > 0);
    s.retreat = null;
    s.lift = 0;
    s.phase = "recover";
    s.reason = reason;
    s.age = 0;
    s.stumble = 1;
    s.rest = reason === "landing" ? 0.921 : 1.152;
    e.opening = max(e.opening || 0, reason === "landing" ? 1.27 : 1.516);
    e.turned = false;
    e.staggered = max(e.staggered || 0, 0.557);
    e.cool = 0.229;
    P.kick(e, e.angle + PI, 1.79, 0.423, 0.801, P.profile(g, e)[1]);
    if (earn) {
      g.tally.openings++;
      g.emit("opening", e);
    }
    signal(g, s, reason);
  }
  const weapons = new Set(["blade", "art", "arrow", "spark", "cross", "flurry", "salvo", "snare", "shuttle"]);
  const vent = (s) => running(s) && s.action.id === 3 && s.action.prep >= 0.185;
  function contact(g, e, hit) {
    const s = read(e);
    if (!s || s.phase === "dead") return;
    if (hit.lethal || e.hp <= 0) {
      s.phase = "dead";
      signal(g, s, "dead");
      return;
    }
    if (hit.broken && s.phase !== "recover") {
      stagger(g, s, "break");
      return;
    }
    if (!vent(s) || !weapons.has(hit.source)) return;
    const a = s.action;
    // Direction is that of the incoming shot at contact. A returning
    // shuttle can hit the furnace even if its owner stayed in front.
    if (!(cos(hit.angle - a.angle) > 0.543)) return;
    a.pins += hit.heavy ? 2 : 1;
    if (a.pins >= 2) stagger(g, s, "vent");
    else signal(g, s, "pin", world(a, 0, -1.142));
  }
  function place(s, u) {
    const a = s.action,
      e = s.owner;
    a.at = clamp(u);
    const p = body(a, a.at, a.prep);
    const travel = distance(e, p);
    e.walk += travel;
    s.step += travel;
    s.gait += travel * (a.id === 0 ? 2.183 / 5.641 : 1);
    e.x = p.x;
    e.z = p.z;
    e.angle = p.angle;
  }
  function payHero(g, s, h) {
    const e = s.owner,
      a = s.action;
    a.heroSpent = true;
    const at = g.time - (s.age - h.u * a.span);
    a.heroDodged = g.protectedAt(at) && g.evadingAt(at);
    a.spentAt = h.u;
    const parries = g.art.parried;
    const mark = h.p;
    const origin = {
      x: e.x,
      z: e.z,
      striking: {
        id: a.id === 1 || a.id === 3 ? 0 : 2,
        board: h.board,
        angle: a.id === 1 || a.id === 3 ? h.angle - 1.068 : a.angle,
        normal: h.angle,
        y: mark.y,
        load: [1.34, 1.12, 1.27, 1.154, 1, 1.122][a.id],
      },
    };
    g.hurt(a.move.damage, origin, a.id === 4 ? "spell" : "claw", e, at);
    // A perfect defence may already have killed or broken the attacker
    // through the standard return strike. Never emit a second opening.
    if (!running(s) || g.result) return;
    if (g.art.parried > parries) stagger(g, s, "parry");
    else signal(g, s, "touch", mark);
  }
  function payCart(g, s, h) {
    const a = s.action;
    a.cartSpent = true;
    const C = typeof module !== "undefined" ? require("./caravan") : FrostCaravan;
    C.wound(g, [23, 18, 29, 24, 34, 28][a.id], h.p.x, h.p.z);
    signal(g, s, "cart", h.p);
    if ((a.id === 0 || a.id === 2) && !g.result) {
      s.phase = "recover";
      s.reason = "wagon";
      s.age = 0;
      s.rest = a.move.rest + 0.217;
      s.owner.cool = 0.294;
      P.kick(s.owner, s.owner.angle + PI, 1.861, 0.573, 0.623, P.profile(g, s.owner)[1]);
      signal(g, s, "arrest", h.p);
    }
  }
  function advance(g, s, dt, prior) {
    const a = s.action,
      cart = g.caravan.cart;
    const v = s.age / a.span,
      u = v - dt / a.span;
    if (a.id === 3 && !a.second && v >= a.tracks[1].first) {
      a.second = true;
      if (active(s)) signal(g, s, "second", world(a, -a.side * 1.28, 1.31));
    }
    const h = a.heroSpent
      ? null
      : first(a, u, v, prior ?? g.h, g.h, P.profile(g, g.h)[0], false, a.id === 4 ? null : g);
    const c = threatens(a) && cart.hp > 0 ? first(a, u, v, cart, cart, coachRadius, true) : null;
    // Order matters when a timed guard could save the cart. Hero wins
    // exact ties. Stop the body at impact on an actual interruption.
    if (c && (!h || c.k + 1e-8 < h.k)) {
      place(s, c.u);
      payCart(g, s, c);
    }
    if (h && running(s) && !g.result) {
      place(s, h.u);
      payHero(g, s, h);
    }
    if (c && !a.cartSpent && running(s) && !g.result) {
      place(s, c.u);
      payCart(g, s, c);
    }
    if (!running(s) || g.result) return;
    place(s, v);
    if (v < 1 - 1e-9) return;
    if (a.wall && (!a.heroSpent || a.heroDodged) && !a.cartSpent) return stagger(g, s, "wall");
    if (a.id === 5 && (!a.heroSpent || a.heroDodged) && !a.cartSpent) return stagger(g, s, "landing");
    s.phase = "recover";
    s.age = 0;
    s.rest = a.move.rest;
    s.reason = "rest";
    s.owner.cool = 0.253;
    signal(g, s, "rest");
  }
  // A melee fighter already inside the ice ray would otherwise never
  // need to read a tell. The ray gets one unarmed backstroke before
  // focusing. It cannot retreat repeatedly if pursued or cornered.
  function backstroke(g, s, bearing) {
    const e = s.owner,
      cart = g.caravan.cart;
    let best = { angle: bearing + PI, length: 0, score: 0, age: 0 };
    const side = s.beat % 4 < 2 ? 1 : -1;
    for (const offset of [0, 0.683, -0.683, 1.318, -1.318]) {
      const angle = bearing + PI + offset * side;
      const line = { x: e.x, z: e.z, angle };
      const length = clearance(line, min(1.806, runway(s.arena, line, 1.973)), cart);
      const score = length * (0.43 + 0.57 * cos(offset));
      if (score > best.score) best = { angle, length, score, age: 0 };
    }
    return best;
  }
  function displace(g, s, x, z) {
    const e = s.owner;
    const beforeX = e.x,
      beforeZ = e.z;
    g.moveBy(e, x, z);
    const travel = hypot(e.x - beforeX, e.z - beforeZ);
    s.step += travel;
    s.gait += travel;
    e.walk += travel;
  }
  function walk(g, s, dt) {
    const e = s.owner,
      h = g.h;
    const d = distance(e, h),
      bearing = heading(e, h);
    const turn = wrap(bearing - e.angle);
    e.angle += clamp(turn, -3.69 * dt, 3.69 * dt);
    e.cool = max(0, e.cool - dt);
    const long = s.zone * 2,
      short = long + 1;
    // Close to use the second move, but do not chase a kiting archer
    // forever. The next opening is always the area's signature attack.
    const follow = s.beat % 2 === 1;
    const id = follow && (d <= moves[short].reach || s.age < 1.838) ? short : long;
    if (id === 4 && d < 2.748 && !s.retreat && abs(turn) < 0.369 && e.cool <= 0.167 && e.opening <= 0) {
      s.retreat = backstroke(g, s, bearing);
      if (s.retreat.length > 0.223) signal(g, s, "backstroke");
    }
    const drift = s.retreat;
    if (drift && drift.length > 0.223 && drift.age < 1) {
      const before = drift.age;
      drift.age = min(1, before + dt / 0.484);
      s.lift = sin(PI * drift.age) ** 2;
      const stride = drift.length * (smooth(drift.age) - smooth(before));
      displace(g, s, stride * sin(drift.angle), stride * cos(drift.angle));
      return;
    }
    if (d <= moves[id].reach && e.cool <= 0 && abs(turn) < 0.233 && e.opening <= 0) {
      prepare(g, s, id);
      return;
    }
    const step = min(max(0, d - 1.607), dt * [3.81, 3.259, 4.093][s.zone]) * max(0, cos(turn));
    const x = e.x + sin(bearing) * step - s.arena.x,
      z = e.z + cos(bearing) * step - s.arena.z;
    const k = min(1, (s.arena.r - 1.96) / max(0.01, hypot(x, z)));
    const px = s.arena.x + k * x,
      pz = s.arena.z + k * z;
    displace(g, s, px - e.x, pz - e.z);
  }
  function step(g, e, dt, prior = /** @type {any} */ (null)) {
    const s = read(e);
    if (!s || !g.caravan || g.result || !(e.hp > 0) || e.stun > 0 || g.intro > 0 || !(dt > 0)) return;
    s.age += dt;
    s.clock += dt;
    const start = s.step;
    if (s.phase === "walk") walk(g, s, dt);
    else if (s.phase === "recover") {
      s.stumble = s.reason === "rest" ? 0 : 1 - smooth(s.age / s.rest);
      if (s.age >= s.rest) {
        s.phase = "walk";
        s.age = 0;
        s.action = null;
        s.reason = "";
        s.stumble = 0;
      }
    } else {
      const a = s.action;
      if (s.phase === "tell") {
        a.prep = clamp(s.age / a.tell);
        place(s, 0);
        if (s.age >= a.tell - 1e-10) {
          s.phase = "move";
          s.age = max(0, s.age - a.tell);
          a.prep = 1;
          signal(g, s, "release");
        }
      }
      if (s.phase === "move") advance(g, s, dt, prior);
    }
    const speed = (s.step - start) / dt;
    s.pace = blend(s.pace, min(1.67, speed * 0.276), 1 - Math.exp(-dt * 18));
  }
  return {
    names,
    moves,
    read,
    hint,
    active,
    running,
    threatens,
    vent,
    spawn,
    step,
    contact,
    world,
    body,
    prepare,
    segment,
    trace,
    first,
    phase,
    closest,
  };
})();
if (typeof module !== "undefined") module.exports = FrostRoadborn;
