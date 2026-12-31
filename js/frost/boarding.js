"use strict";
// A shipboard encounter. All clocks run in world steps, not render time.
// The actors use normal loadouts, impulses and parries. Only the officers'
// orders, moving anchor, surrender and two deck guns are local to this fight.
const FrostBoarding = (() => {
  const D = typeof module !== "undefined" ? require("./boarding-course") : FrostBoardPath;
  const S = typeof module !== "undefined" ? require("./boarding-steel") : FrostBoardSteel;
  const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const I = typeof module !== "undefined" ? require("./impact") : FrostImpact;
  const C = typeof module !== "undefined" ? require("./trajectory") : FrostTrajectory;
  const { sin, cos, min, max, hypot, round, abs, PI } = Math;
  const { bearing, distance, clamp, along, wrap } = S;
  const names = ["沉锚伯 · 霍岑", "炮长 · 瑟尔"];
  const roles = ["沉锚伯", "炮长"];
  const rankHP = [
    [76200, 96400, 110400],
    [13440, 17800, 19560],
  ];
  const moves = {
    hook: { name: "捕鲸钩", tell: 1.343, wait: 0.893, harm: [76, 88, 98] },
    sweep: { name: "扫舷锚", tell: 1.123, wait: 0.831, harm: [72, 86, 99] },
    butt: { name: "撞肩", tell: 0.852, wait: 0.766, harm: [47, 56, 67] },
    prick: { name: "通条刺", tell: 0.783, wait: 0.54, harm: [42, 49, 57] },
    load: { name: "霜膛炮", tell: 2.253, wait: 0.652, harm: [88, 103, 114] },
    winch: { name: "借桅冲舷", tell: 1.467, wait: 1.087, harm: [86, 97, 107] },
    recall: { name: "倒卷钩", tell: 0.631, wait: 0.931, harm: [0, 47, 61] },
  };
  const registry = new WeakMap();
  const read = (e) => registry.get(e);
  const running = (s) => !!s && (s.phase === "wind" || s.phase === "strike");
  const rank = (g) => clamp((g.rank | 0) - 1, 0, 2);
  const profile = (p) => D.officers[p.boarder]?.[0] ?? D.reach;
  function officer(role, level, x, z, hero) {
    const hp = rankHP[role][level];
    const e = {
      x,
      z,
      kind: role ? 1 : 2,
      name: names[role],
      boarder: role,
      material: role ? "leather" : "bronze",
      angle: bearing({ x, z }, hero),
      hp,
      max: hp,
      cool: 0,
      turn: 0,
      walk: 0,
      flash: 0,
      stun: 0,
      swing: 0,
      opening: 0,
      dents: 0,
      toughness: role ? 252 + level * 35 : 734 + level * 107,
    };
    registry.set(e, {
      e,
      role,
      phase: "watch",
      a: null,
      age: 0,
      clock: 0,
      side: role ? -1 : 1,
      ready: role ? 1.487 : 0.228,
      pace: 0,
      reason: "",
      next: 0,
      second: false,
      shots: 0,
      close: 0,
      order: 0,
      rest: 0,
      ward: 0,
      nudge: 0,
      drift: 0,
      letter: null,
      stuck: 0,
      folded: false,
      winchAt: 0,
      winchDue: false,
      pivot: -1,
    });
    return e;
  }
  function begin(g) {
    const level = rank(g);
    const h = g.h;
    Object.assign(h, { x: 0, z: 6.73, angle: PI });
    const captain = officer(0, level, -2.233, -3.827, h);
    const gunner = officer(1, level, 4.44, -5.519, h);
    const guns = [0, 1].map((i) => {
      const post = D.posts[i + 3],
        d = i ? -1 : 1;
      const stand = { x: post.x - d * 1.041, z: post.z - d * 1.106 };
      return { post, stand, angle: i ? 2.03 : -1.11, heat: 0, cool: 0, smoke: 0 };
    });
    const b = {
      captain,
      gunner,
      walker: () => (solid(g) ? g.h : null),
      guns,
      rounds: /** @type {any[]} */ ([]),
      path: /** @type {{x:number,z:number}[]} */ ([]),
      t: 0,
      finishTime: 0,
      finished: false,
      retreat: false,
      granted: false,
      failed: false,
      cargo: /** @type {ReturnType<typeof FrostSeaway.finish>} */ (null),
      parries: 0,
      crossfire: 0,
      snags: 0,
      disarms: 0,
      breaks: 0,
      rebounds: 0,
      escaped: 0,
      dragged: 0,
      turned: 0,
      duets: 0,
      cannonHits: 0,
      rushes: 0,
      arrival: -1,
      prior: new Map([
        [captain, S.snap(captain)],
        [gunner, S.snap(gunner)],
      ]),
    };
    g.boarding = b;
    g.enemies = [captain, gunner];
    g.target = g.sight = g.lock = null;
    return b;
  }
  const inside = (b, x, z) => D.inside(x, z);
  const line = (b, a, c) => D.clear(a, c, 0.119);
  // The deck is tight enough to body-block a passage. A roll, lunge
  // or companion leap keeps its normal pass-through window. The small
  // allowance gives the common contact solver room for a real impulse.
  const officers = (b) => [b.captain, b.gunner].filter((e) => e.hp > 0);
  const move = (b, unit, dx, dz) =>
    D.move(unit, dx, dz, profile(unit), unit === b.walker() ? officers(b).map(shell) : undefined);
  const cancel = (b) => {
    b.path = [];
  };
  function steer(b, h, p) {
    const crew = officers(b)
      .map(shell)
      .filter((o) => distance(o, p) > o.r + D.reach);
    if (D.clear(h, p, D.reach, crew)) return p;
    return D.route(h, p, D.reach, crew)[0] ?? D.route(h, p)[0];
  }
  function click(g, p) {
    const b = g.boarding;
    if (!b || b.retreat || g.result) return;
    cancel(b);
    g.lock = g.target = null;
    const path = D.route(g.h, p);
    if (!path.length) return;
    g.emit("mark", path.at(-1));
    g.target = path.shift();
    b.path = path;
  }
  function signal(g, s, kind, p = s.e, extra = {}) {
    g.emit("boarding", {
      kind,
      role: s.role,
      unit: s.e,
      x: p.x,
      z: p.z,
      y: p.y ?? 1.31,
      angle: s.e.angle,
      side: s.side,
      action: s.a?.id,
      cable: !!s.a?.stop?.cable,
      ...extra,
    });
  }
  function phase(s, name, rest = 0) {
    s.phase = name;
    s.age = 0;
    s.rest = rest;
    s.e.cool = rest;
  }
  function gunOf(g, s) {
    return g.boarding.guns[s.next];
  }
  function gunReady(s) {
    return s.phase === "wind" && s.a.id === "load";
  }
  function visible(a, c) {
    return D.clear(a, c, 0.113);
  }
  function damage(g, e, n) {
    const s = read(e);
    // The central catch, then each remaining shoulder, holds the coat
    // closed. The latch is entirely open after a foul or timed parry.
    if (!s || s.role) return max(1, round(n));
    const scale = s.phase === "open" ? 1.096 : 0.702 + 0.043 * min(3, e.dents || 0) + (s.folded ? 0.047 : 0);
    return max(1, round(n * scale));
  }
  function quiet(g, s, id, duration, reason = "") {
    if (s.phase === "down") return;
    const a = s.a;
    s.reason = reason;
    // A cut cable must retract from the point where the victim broke
    // free, even if the escape dash crossed half the deck in one beat.
    if (a?.caught && !a.end) a.end = { x: a.caught.x, z: a.caught.z };
    if (a && a.id === "load") gunOf(g, s).heat = 0;
    phase(s, id, duration);
    s.e.swing = 0;
  }
  function release(g, s, cause, duration, expose = true) {
    const e = s.e,
      b = g.boarding;
    if (e.hp <= 0 || b.retreat || s.phase === "down") return;
    if (gunReady(s)) {
      const gun = gunOf(g, s);
      gun.cool = max(gun.cool, 1.46);
      s.second = false;
      b.disarms++;
      signal(g, s, "snuff", gun.post);
    }
    if (s.phase === "open") {
      s.rest = max(s.rest, s.age + duration * 0.56);
      return;
    }
    quiet(g, s, "open", duration, cause);
    s.ward = max(s.ward, duration + 0.988);
    s.close = max(s.close, 0.731);
    e.staggered = max(e.staggered || 0, min(0.559, duration));
    if (expose) {
      e.opening = max(e.opening || 0, duration);
      e.turned = true;
    }
    P.kick(e, e.angle + PI, s.role ? 1.76 : 2.198, s.side * 0.586, 0.834, P.profile(g, e)[1]);
    signal(g, s, cause);
  }
  function contact(g, e, hit) {
    const s = read(e);
    if (!s || hit.lethal || g.boarding.retreat) return;
    const a = s.a,
      b = g.boarding;
    if (hit.broken) b.breaks++;
    if (
      s.phase === "drag" &&
      a.caught === g.h &&
      !["scorch", "direct"].includes(hit.source) &&
      hit.force > 0.366
    ) {
      b.escaped++;
      release(g, s, "sever", 1.046);
      return;
    }
    if (gunReady(s) && !["scorch", "direct"].includes(hit.source) && hit.force > 0.355) {
      // Two physical contacts or a weighty blow spoil the chamber.
      a.dents += hit.heavy || hit.force > 1.316 ? 2 : 1;
      if (a.dents >= 2 || hit.broken) {
        release(g, s, "disarm", 1.241);
        return;
      }
    }
    if (hit.broken && s.ward <= 0 && s.phase !== "open") {
      release(g, s, "fracture", s.role ? 0.9 : 1.153, false);
    }
  }
  function down(g, e) {
    const b = g.boarding,
      s = read(e);
    if (!b || !s || s.phase === "down" || e.hp > 0) return;
    if (gunReady(s)) gunOf(g, s).heat = 0;
    phase(s, "down");
    s.reason = "fallen";
    if (s.role) {
      signal(g, s, "gunner");
      return;
    }
    b.retreat = true;
    b.finishTime = 1.317;
    b.rounds = [];
    for (const gun of b.guns) gun.heat = 0;
    const mate = b.gunner;
    if (mate.hp > 0) {
      const u = read(mate);
      u.reason = "strike";
      mate.hp = 0;
      phase(u, "down");
      if (g.lock === mate) g.target = g.lock = null;
      if (g.sight === mate) g.sight = null;
    }
    g.target = g.lock = null;
    cancel(b);
    signal(g, s, "colors");
  }
  // A misdirected iron ball has no player affixes, lifesteal or on-hit
  // procs. It can knock a clasp off and is still worth a normal kill.
  function friendly(g, e, origin, portion, kind) {
    if (!e || e.hp <= 0 || g.result) return;
    const s = read(e),
      b = g.boarding;
    if (!s || b.retreat) return;
    const n = max(1, round(e.max * portion));
    g.tally.strayDamage += min(e.hp, n);
    e.hp -= n;
    e.flash = 0.154;
    const hit = I.blow(g, e, origin, "stray", n, false, 0, 2.387);
    if (hit.part !== null) g.tally.chips++;
    if (hit.broken) b.breaks++;
    g.emit("hit", { unit: e, n, crit: false, contact: hit });
    if (e.hp <= 0) {
      g.down(e);
      return;
    }
    e.breach = max(e.breach || 0, 1.783);
    release(g, s, kind, 1.681);
  }
  // On a fouled chain and after the captain throws back his mantle he
  // secures the anchor high on the mast or one of the capstans. The reel
  // accelerates *his body*. Only the marked shoulder is dangerous.
  function crossing(g, s) {
    const e = s.e,
      h = g.h;
    let choice = /** @type {any} */ (null),
      score = -Infinity;
    for (const post of D.posts.slice(0, 3)) {
      const total = distance(e, post);
      const finish = total - post.r - profile(e) - 0.124;
      if (finish < 2.684 || finish > 11.37) continue;
      const angle = bearing(e, post),
        end = along(e, angle, finish);
      if (!D.clear(e, end, profile(e)) || !D.inside(end.x, end.z, profile(e))) continue;
      const cross = abs((h.x - e.x) * cos(angle) - (h.z - e.z) * sin(angle));
      const ahead = (h.x - e.x) * sin(angle) + (h.z - e.z) * cos(angle);
      const count = ahead > 0 && ahead < finish + 1.02 ? max(-2, 5.15 - cross) : 0;
      const merit =
        count - abs(distance(end, h) - 2.81) * 0.62 - (post.i === s.pivot ? 3.59 : 0) + 0.12 * finish;
      if (merit <= score) continue;
      score = merit;
      const t = {
        x: e.x,
        z: e.z,
        angle,
        arc: 0,
        dx: end.x - e.x,
        dz: end.z - e.z,
        heel: 0.278,
        tip: 0.722,
        width: 0.381,
        y: 1.428,
        first: 0,
        last: 1,
      };
      const anchor = along(e, angle, total - post.r, post.i ? 1.211 : 2.096);
      choice = { angle, end, t, anchor, pivot: post.i, until: 1, stop: null, span: 0.286 + finish / 14.641 };
    }
    return choice;
  }
  function arrive(g, s, a) {
    const b = g.boarding;
    const cast = a.id === "load";
    const d = distance(g.h, cast ? gunOf(g, s).post : s.e);
    const delay = cast
      ? max(0, (d - S.muzzle) / S.ballSpeed)
      : a.id === "hook"
        ? max(0, (d - 1.26) / 14.3)
        : a.span * 0.477;
    return b.t + a.tell + delay;
  }
  function launch(g, s, id, quick = false) {
    const b = g.boarding,
      e = s.e,
      m = moves[id],
      level = rank(g);
    const d = distance(e, g.h),
      cast = id === "load";
    const tell = quick ? 1.147 : m.tell * [1, 0.939, 0.878][level];
    const angle = bearing(e, g.h);
    const station = cast ? gunOf(g, s) : null;
    const a = /** @type {any} */ ({
      id,
      x: e.x,
      z: e.z,
      angle,
      tell,
      elapsed: 0,
      side: s.side,
      spent: false,
      range: min(14.72, max(5.85, d + 2.6)),
      at: 0,
      mark: { x: g.h.x, z: g.h.z },
      dents: 0,
      quick,
      ring: false,
      locked: false,
      span: 0,
    });
    if (id === "winch") {
      const route = crossing(g, s);
      if (!route) return false;
      Object.assign(a, route, { lock: 0 });
    } else if (cast) {
      a.angle = bearing(station.post, g.h);
      a.lock = tell - (quick ? 0.644 : 0.897 - level * 0.073);
      a.post = station.post;
      a.trigger = quick ? 0.13 : 0.81;
    } else {
      a.lock = id === "hook" ? tell - (0.689 - level * 0.039) : 0;
      Object.assign(a, S.weapon(a, id, level));
    }
    const predicted = arrive(g, s, a);
    if (abs(predicted - b.arrival) < 1.31 - level * 0.217) return false;
    b.arrival = predicted;
    start(g, s, a);
    return true;
  }
  function start(g, s, a) {
    const e = s.e;
    s.a = a;
    s.reason = "";
    s.letter = null;
    s.stuck = 0;
    phase(s, "wind");
    if (a.id === "load") {
      s.shots++;
      const gun = gunOf(g, s);
      gun.angle = a.angle;
      e.angle = bearing(e, gun.post);
      gun.heat = 0.01;
    } else if (a.id !== "recall") {
      e.angle = a.angle;
      if (a.id === "prick") s.close = 3.36;
    }
    if (a.id === "winch") {
      s.pivot = a.pivot;
      s.winchAt = s.clock + 7.76;
      s.winchDue = false;
      g.boarding.rushes++;
    }
    if (!a.lock) a.locked = true;
    e.turn++;
    signal(g, s, a.id, a.id === "load" ? a.post : e, { quick: !!a.quick });
  }
  function steerWeapon(g, s, a, dt) {
    const e = s.e;
    if (a.id === "winch" && !a.taut && a.elapsed >= a.tell * 0.47) {
      a.taut = true;
      signal(g, s, "secured", a.anchor, { wood: !a.pivot });
    }
    if (a.id === "prick") {
      // A pushed gunner takes the ramrod with him. Do not leave an
      // invisible thrust fixed at his previous place on the deck.
      if (distance(e, a) > 0.04) {
        a.x = e.x;
        a.z = e.z;
        Object.assign(a, S.weapon(a, a.id, rank(g)));
      }
    }
    if (a.id === "load") {
      const post = a.post,
        gun = gunOf(g, s);
      if (distance(e, post) > 1.887 || e.stun > 0) {
        release(g, s, "disarm", 1.195);
        return;
      }
      gun.heat = clamp(a.elapsed / a.tell);
      if (!a.locked) {
        const d = bearing(post, g.h);
        a.angle += clamp(wrap(d - a.angle), -dt * 2.553, dt * 2.553);
        a.mark = { x: g.h.x, z: g.h.z };
        gun.angle = a.angle;
      }
      if (!a.ring && a.elapsed >= a.trigger) {
        a.ring = true;
        signal(g, s, "fuse", post);
      }
    } else if (a.id === "hook" && !a.locked) {
      const change = clamp(wrap(bearing(e, g.h) - a.angle), -dt * 2.817, dt * 2.817);
      a.angle += change;
      e.angle = a.angle;
      a.range = min(14.72, max(5.85, distance(e, g.h) + 2.6));
      Object.assign(a, S.weapon(a, a.id, rank(g)));
    }
    if (!a.locked && a.elapsed >= a.lock) {
      a.locked = true;
      signal(g, s, "lock", a.id === "load" ? a.post : e);
    }
  }
  function unload(g, s, a, dt, prior) {
    const b = g.boarding,
      gun = gunOf(g, s);
    const p = Object.assign(S.shot(gun.post, gun.angle, a.mark), { fuse: a.tell });
    b.rounds.push(p);
    gun.heat = 0;
    gun.cool = 0.729;
    gun.smoke = 0.968;
    s.second = !a.quick && (rank(g) === 2 || (rank(g) === 1 && s.shots % 3 === 2));
    if (!s.second) s.next = 1 - s.next;
    else b.duets++;
    s.e.swing = 0.31;
    signal(g, s, "fire", p, { angle: p.angle });
    phase(s, "recover", s.second ? 0.466 : moves.load.wait);
    // The fuse can finish between two simulation samples. Resolve
    // motion from the actual launch inside this tick. A point-blank
    // shot and even its deflection may both finish in the remainder.
    const live = min(dt, a.elapsed - a.tell);
    if (live > 1e-9) {
      const u = 1 - live / dt;
      const h = C.snap(g, g.time - live);
      const start = C.between(prior ?? h, h, u);
      const positions = new Map(g.enemies.map((e) => [e, S.interpolate(b.prior.get(e) ?? e, e, u)]));
      if (!advance(g, p, live, start, positions) && b.rounds.at(-1) === p) b.rounds.pop();
    }
  }
  function rebound(g, p, hit, actors) {
    const b = g.boarding;
    const chosen = g.lock || g.sight;
    // A marked target in the forward arc sets the returning trajectory.
    // Otherwise line up the captain or fire back toward the operator.
    const at = (e) => actors.get(e) ?? e;
    const across = (e) => e && e.hp > 0 && visible(p, at(e)) && cos(bearing(p, at(e)) - p.angle) < -0.061;
    const target = across(chosen) ? chosen : across(b.captain) ? b.captain : b.gunner;
    const round = S.rebound(p, { ...at(target), boarder: target.boarder });
    Object.assign(p, round);
    b.rebounds++;
    b.parries++;
    signal(g, read(b.gunner), "return", hit, { angle: p.angle });
  }
  function resolveBall(g, p, hit, actors, time) {
    const b = g.boarding,
      s = read(b.gunner);
    if (hit.kind === "shield" || hit.kind === "body") {
      const old = g.art.parried,
        block = g.art.block,
        h = g.h;
      const o = { x: h.x - sin(p.angle) * 3, z: h.z - cos(p.angle) * 3, board: hit.board, round: hit };
      const wound = g.tally.taken;
      g.hurt(moves.load.harm[rank(g)], o, "missile", b.gunner, time);
      if (g.result || b.retreat) return false;
      if (g.art.parried > old) {
        rebound(g, p, hit, actors);
        return true;
      }
      if (g.tally.taken > wound) b.cannonHits++;
      if (g.art.block !== block) signal(g, s, "braced", p);
    } else if (hit.kind === "cross") {
      b.crossfire++;
      const from = { x: p.x - sin(p.angle) * 0.42, z: p.z - cos(p.angle) * 0.42, round: hit };
      friendly(g, hit.victim, from, 0.067, "broadside");
    } else if (hit.kind === "returned") {
      const e = hit.victim;
      const from = along(e, p.angle, -0.94);
      // A return only scores if its new trajectory really finds a body.
      g.hit(e, g.attributes.attack * 4.37, "riposte", { ...from, round: hit }, 2.316);
      b.turned++;
      if (e.hp > 0) release(g, read(e), "broadside", 1.47);
    }
    signal(g, s, "burst", hit, { angle: p.angle, wood: hit.wall?.material === "wood" });
    return false;
  }
  function advance(g, p, dt, prior, actors = g.boarding.prior) {
    const b = g.boarding;
    const hit = S.trace(g, p, dt, prior, actors, g.time - dt);
    const old = p.elapsed,
      t = hit?.age ?? min(p.duration, old + dt);
    Object.assign(p, S.at(p, t));
    p.elapsed = t;
    if (!hit) return true;
    // Sample the two officers at the instant of a parry. If the ball
    // also flies back inside this step the remaining motion starts here,
    // not at their old positions or at the end of the frame.
    let positions = actors;
    if (g.art.guard > 0 && hit.victim === g.h) {
      const fraction = clamp((t - old) / dt);
      positions = new Map(g.enemies.map((e) => [e, S.interpolate(actors.get(e) ?? e, e, fraction)]));
    }
    const rest = dt - (t - old);
    if (!resolveBall(g, p, hit, positions, g.time - rest) || g.result || b.retreat) return false;
    return rest > 1e-6 ? advance(g, p, rest, C.snap(g), positions) : true;
  }
  function tick(g, dt, prior) {
    const b = g.boarding;
    if (!b || g.result) return;
    b.t += dt;
    for (const gun of b.guns) {
      gun.cool = max(0, gun.cool - dt);
      gun.smoke = max(0, gun.smoke - dt);
    }
    if (b.retreat) {
      b.finishTime = max(0, b.finishTime - dt);
      b.finished = b.finishTime <= 0;
      return;
    }
    for (let i = b.rounds.length - 1; i >= 0; i--) {
      if (!advance(g, b.rounds[i], dt, prior)) b.rounds.splice(i, 1);
      if (g.result || b.retreat) return;
    }
    for (const e of g.enemies) b.prior.set(e, S.snap(e));
  }
  function withdraw(g, s, duration) {
    const id = s.a.id;
    quiet(g, s, "recover", duration ?? moves[id].wait);
    if (!s.role) {
      s.side *= -1;
      s.order++;
      s.drift = id === "butt" || id === "sweep" || id === "recall" ? 0.436 : 0;
    }
  }
  function foul(g, s, stop) {
    const a = s.a;
    a.at = stop.u;
    if (stop.id < 0 || (a.id !== "hook" && a.id !== "sweep")) {
      signal(g, s, "rail", stop, { wood: stop.material === "wood" });
      withdraw(g, s, 0.829);
      return;
    }
    const b = g.boarding;
    b.snags++;
    s.winchDue = true;
    a.taut = true;
    if (stop.id >= 3) {
      const gun = b.guns[stop.id - 3];
      gun.cool = max(gun.cool, 2.287);
      const gunner = read(b.gunner);
      if (gunReady(gunner) && gunOf(g, gunner) === gun) release(g, gunner, "disarm", 1.271);
    }
    signal(g, s, "hooked", stop, { wood: stop.material === "wood" });
    release(g, s, "foul", a.id === "hook" ? 2.087 : 1.433);
  }
  function tow(g, s, actor) {
    const a = s.a;
    a.caught = actor;
    a.taut = true;
    a.initial = distance(s.e, actor);
    a.heading = bearing(s.e, actor);
    phase(s, "drag", clamp((a.initial - 1.67) / 8.26, 0.297, 0.879));
    signal(g, s, "catch", actor);
    if (actor === g.h) g.boarding.dragged++;
  }
  function tug(g, s, dt) {
    const a = s.a,
      p = a.caught,
      e = s.e;
    if (p === g.h && p.dash > 0) {
      g.boarding.escaped++;
      release(g, s, "sever", 1.146);
      return;
    }
    if (p.hp <= 0 || !D.clear(e, p, 0.184)) {
      withdraw(g, s, 0.882);
      return;
    }
    const d = distance(e, p);
    const ratio = clamp(s.age / s.rest);
    const delta = min(max(0, d - 1.659), dt * (3.37 + 9.45 * sin(PI * ratio)));
    if (delta > 0) g.moveBy(p, ((e.x - p.x) * delta) / d, ((e.z - p.z) * delta) / d);
    if (s.age >= s.rest || d <= 1.689) {
      a.end = { x: p.x, z: p.z };
      withdraw(g, s, p === g.h ? 0.472 : 1.148);
    }
  }
  // On its return the point approaches from the far end of the line.
  // Tap guards, body impulses and the floor indicator must agree with
  // the moving shield's bearing, not the original thrower's position.
  const source = (g, s) => (s.a.id === "recall" ? along(g.h, s.a.angle, 2.61) : s.e);
  function strike(g, s, hit, friend = false) {
    const a = s.a,
      e = s.e,
      b = g.boarding,
      p = hit.p;
    a.at = hit.u;
    a.spent = true;
    if (friend) {
      b.crossfire++;
      friendly(g, b.gunner, e, 0.127, "crossed");
      if (!b.retreat && b.gunner.hp > 0) tow(g, s, b.gunner);
      else withdraw(g, s, 1.015);
      return;
    }
    const before = g.art.parried,
      old = g.art.block,
      time = g.time - (a.elapsed - a.tell - a.span * hit.u),
      immune = g.protectedAt(time);
    const from = source(g, s);
    const origin = {
      x: from.x,
      z: from.z,
      striking: {
        id: a.id === "sweep" ? 2 : 0,
        board: hit.board,
        angle: a.id === "recall" ? a.angle + PI : a.angle,
        normal: hit.angle,
        y: p.y,
        load: s.role ? 0.978 : 1.292,
      },
    };
    g.hurt(moves[a.id].harm[rank(g)], origin, "claw", e, time);
    const parry = g.art.parried > before;
    if (parry) b.parries++;
    if (g.result || !running(s) || s.a !== a || b.retreat) return;
    if (parry) {
      release(g, s, "parry", s.role ? 0.984 : 1.558);
      return;
    }
    if (immune) return;
    const defended = old !== g.art.block;
    signal(g, s, defended ? "braced" : "cut", p);
    if (a.id === "hook") {
      if (defended) withdraw(g, s, 0.967);
      else tow(g, s, g.h);
    }
  }
  function edgeStep(g, s, u, v, prior, dt) {
    const a = s.a,
      b = g.boarding;
    const now = C.snap(g),
      past = prior || now;
    const initial = C.between(past, now, clamp(1 - (a.span * (v - u)) / dt));
    a.at = clamp(v, 0, a.until);
    const hit = a.spent ? null : S.touch(a, u, v, initial, now, D.reach, g);
    if (a.id === "hook" && b.gunner.hp > 0) {
      const mate = b.gunner;
      const h = S.touch(a, u, v, b.prior.get(mate) ?? mate, mate, profile(mate));
      if (h && (!hit || h.u < hit.u)) {
        strike(g, s, h, true);
        return;
      }
    }
    if (a.id === "winch") {
      // Stop at the exact shield contact. Resume the remaining movement
      // in this tick only if the runner failed to turn the captain aside.
      if (!pull(g, s, hit?.u ?? v)) return;
    }
    if (hit) strike(g, s, hit);
    if (!running(s) || g.result) return;
    if (a.id === "winch" && hit && !pull(g, s, v)) return;
    a.at = clamp(v, 0, a.until);
    if (v < a.until) return;
    if (a.stop) {
      foul(g, s, a.stop);
      return;
    }
    if (a.id === "hook" && rank(g) > 0) {
      const recall = {
        ...a,
        ...S.rewind(a),
        id: "recall",
        elapsed: 0,
        lock: 0,
        spent: false,
        tell: moves.recall.tell,
        at: 0,
        locked: true,
        side: -s.side,
      };
      start(g, s, recall);
      return;
    }
    if (a.id === "winch") {
      signal(g, s, "landing", s.e);
      if (!a.spent) s.e.opening = max(s.e.opening, 0.922);
    }
    withdraw(g, s);
  }
  const solid = (g) => g.h.hp > 0 && !(g.h.dash > 0 || g.art.assault || g.evading);
  const shell = (unit) => ({ x: unit.x, z: unit.z, r: profile(unit) - 0.009 });
  function neighbors(g, e) {
    const b = g.boarding,
      other = e === b.captain ? b.gunner : b.captain;
    const live = [];
    if (other.hp > 0) live.push(other);
    if (solid(g)) live.push(g.h);
    return live;
  }
  // A glancing shoulder rolls a victim to the side until the captain
  // passes the tangent. Parameterise this in metres of forward travel:
  // the same free shove is reconstructed at every simulation frequency.
  function slip(s, p, hit, goal, live) {
    const a = s.a,
      dx = sin(a.angle),
      dz = cos(a.angle);
    const side = hit.nx * dz - hit.nz * dx;
    const sign = abs(side) < 1e-6 ? s.side : Math.sign(side);
    const base = Math.atan2(abs(side), max(0, hit.nx * dx + hit.nz * dz));
    const r = profile(s.e) + shell(p).r;
    const travel = min(distance(hit, goal), (PI * 0.5 - base) * r);
    const end = base + travel / r;
    const forward = travel + r * (cos(end) - cos(base));
    const across = sign * r * (sin(end) - sin(base));
    const others = live.filter((o) => o !== p).map(shell);
    D.move(p, dx * forward + dz * across, dz * forward - dx * across, profile(p), others);
  }
  function pull(g, s, u) {
    const a = s.a,
      e = s.e,
      r = profile(e);
    const goal = { x: a.x + clamp(u) * a.t.dx, z: a.z + clamp(u) * a.t.dz };
    const live = neighbors(g, e);
    // Clamped spacing near a wall also bounds the error of a sliding
    // contact when two people arrive at the same capstan together.
    const count = Math.max(1, Math.ceil(distance(e, goal) / 0.025));
    const start = S.snap(e);
    for (let i = 1; i <= count; i++) {
      const next = S.interpolate(start, goal, i / count);
      const touch = D.sweep(e, next, r, -1, live.map(shell));
      if (touch && touch.id <= -2) slip(s, live[-2 - touch.id], touch, next, live);
      const hit = touch ? D.sweep(e, next, r, -1, live.map(shell)) : null;
      const point = hit || next;
      e.walk += distance(e, point);
      e.x = point.x;
      e.z = point.z;
      if (!hit) continue;
      // An immovable pinch stops the run. The same real position drives
      // the anchor recoil instead of jumping the captain to his old goal.
      a.at = clamp(distance(a, e) / hypot(a.t.dx, a.t.dz));
      signal(g, s, "landing", e);
      withdraw(g, s);
      return false;
    }
    return true;
  }
  function cast(g, s, dt, prior) {
    const a = s.a;
    const old = a.elapsed;
    a.elapsed += dt;
    if (s.phase === "wind") {
      steerWeapon(g, s, a, max(0, min(dt, a.lock - old)));
      if (!running(s) || a.elapsed < a.tell) return;
      if (a.id === "load") {
        unload(g, s, a, dt, prior);
        return;
      }
      phase(s, "strike");
      s.e.swing = a.span + 0.18;
      signal(g, s, "loose", s.e);
    } else if (a.id === "prick") steerWeapon(g, s, a, 0);
    const u = max(0, (old - a.tell) / a.span),
      v = (a.elapsed - a.tell) / a.span;
    if (v >= u) edgeStep(g, s, u, v, prior, dt);
  }
  // Walk a real path around the mast. Keep the previous waypoint between
  // pulses so a shoulder shove does not cause the feet to alternate sides.
  function walk(g, s, goal, speed, dt, face = true) {
    const e = s.e,
      r = profile(e),
      target = D.fit(goal.x, goal.z, r);
    if (!target) return;
    const bodies = neighbors(g, e).map(shell);
    const crew = bodies.filter((o) => distance(o, target) > r + o.r);
    const visible = D.clear(e, target, r, crew);
    let p = target;
    if (!visible) {
      if (!s.letter || distance(e, s.letter) < 0.107 || !D.clear(e, s.letter, r, crew) || s.clock > s.nudge) {
        s.letter = D.route(e, target, r, crew)[0];
        s.nudge = s.clock + 0.379;
      }
      if (!s.letter) return;
      p = s.letter;
    } else s.letter = null;
    const d = distance(e, p);
    if (d < 0.0001) return;
    const a = bearing(e, p);
    if (face) e.angle += clamp(wrap(a - e.angle), -dt * 6.51, dt * 6.51);
    const step = min(d, dt * speed);
    const x = e.x,
      z = e.z;
    D.move(e, sin(a) * step, cos(a) * step, r, bodies);
    const travel = hypot(e.x - x, e.z - z);
    e.walk += travel;
    s.stuck = travel < step * 0.117 ? s.stuck + dt : 0;
    if (s.stuck > 0.326) {
      s.letter = null;
      s.side *= -1;
      s.stuck = 0;
    }
  }
  function retreat(g, s, dt) {
    const e = s.e,
      goal = along(e, e.angle + PI + s.side * 0.315, 1.26);
    if (D.clear(e, goal, profile(e))) walk(g, s, goal, 3.43, dt, false);
    else {
      // The rail is behind his heels. Reset the crossing angle rather
      // than repeating the identical blocked swing at this corner.
      const step = along(e, bearing(e, { x: 0, z: 0 }) + s.side * 0.298, 1.26);
      if (D.clear(e, step, profile(e))) walk(g, s, step, 3.18, dt, false);
      else s.drift = 0;
    }
  }
  function captain(g, s, d, dt) {
    const e = s.e,
      h = g.h,
      b = g.boarding,
      level = rank(g);
    if (!s.folded && (e.hp <= e.max * 0.529 || b.gunner.hp <= 0)) {
      s.folded = true;
      s.winchDue = true;
      signal(g, s, "oath");
    }
    if (s.ready <= 0 && s.clock >= s.winchAt && (s.winchDue || (s.folded && s.order % 3 === 0))) {
      if (crossing(g, s)) {
        launch(g, s, "winch");
        return;
      }
      s.winchDue = false;
      s.winchAt = s.clock + 1.253;
    }
    if (!visible(e, h) || d > 12.521) {
      walk(g, s, h, 3.19 + 0.291 * level, dt);
      return;
    }
    if (s.drift > 0) {
      s.drift -= dt;
      retreat(g, s, dt);
      return;
    }
    const heading = bearing(e, h);
    e.angle += clamp(wrap(heading - e.angle), -5.68 * dt, 5.68 * dt);
    const ally = read(b.gunner);
    if (s.ready > 0) {
      if (d > 4.86) walk(g, s, h, 2.8, dt);
      return;
    }
    // The captain clears his own gun lane while the operator aims.
    // Once the fuse is lit, the player can still lure him back into it.
    if (gunReady(ally) && !ally.a.locked && level && d > 2.132) {
      const a = ally.a;
      const side = cos(a.angle) * (e.x - a.post.x) - sin(a.angle) * (e.z - a.post.z);
      if (abs(side) < 1.333) {
        const step = along(e, a.angle + PI * 0.5 * (side >= 0 ? 1 : -1), 1.54);
        if (D.clear(e, step, profile(e))) {
          walk(g, s, step, 3.621, dt, false);
          return;
        }
      }
    }
    if (d > 3.806) {
      if (s.a?.id === "hook" && s.reason !== "foul" && d < 6.75) {
        walk(g, s, h, 3.69, dt);
        return;
      }
      launch(g, s, "hook");
      return;
    }
    const id = d < 1.689 ? "butt" : s.order % 3 === 2 && d > 2.894 ? "hook" : "sweep";
    if (id === "sweep") {
      // Do not begin an edge inside the rail. Choose the free hand,
      // advance to a shorter thrust or move to the other side first.
      const shot = (q) => S.weapon({ x: e.x, z: e.z, angle: heading, side: q }, "sweep", level).until;
      let avail = shot(s.side);
      if (avail < 0.447) {
        const opposite = shot(-s.side);
        if (opposite > avail) {
          avail = opposite;
          s.side *= -1;
        }
      }
      if (avail < 0.446 || (avail < 0.987 && s.reason === "foul")) {
        if (d < 2.775) launch(g, s, "butt");
        else walk(g, s, h, 3.18, dt);
        return;
      }
    }
    launch(g, s, id);
  }
  // Operating the swivel from a second foothold matters when the
  // captain or the knight has taken the regular loading station.
  function station(g, e, gun) {
    const r = profile(e),
      crew = neighbors(g, e);
    const free = (p) =>
      D.inside(p.x, p.z, r) && crew.every((other) => distance(p, other) > r + profile(other) + 0.014);
    if (free(gun.stand)) return gun.stand;
    const away = bearing(gun.post, gun.stand);
    for (const offset of [0.46, -0.46, 0.91, -0.91, 1.33, -1.33, 1.82, -1.82, 2.39, -2.39, PI]) {
      const goal = along(gun.post, away + offset, 1.526);
      if (free(goal)) return goal;
    }
    return gun.stand;
  }
  function mate(g, s, d, dt) {
    const e = s.e,
      gun = gunOf(g, s),
      goal = station(g, e, gun);
    if (s.close <= 0 && d < 2.243 && s.ready <= 0 && visible(e, g.h) && !s.second) {
      if (launch(g, s, "prick")) return;
    }
    if (distance(e, goal) > 0.157) {
      walk(g, s, goal, 4.083 + rank(g) * 0.283, dt);
      return;
    }
    e.angle = bearing(e, gun.post);
    if (s.ready <= 0 && gun.cool <= 0) launch(g, s, "load", s.second);
  }
  function ai(g, e, dt, prior) {
    const s = read(e),
      b = g.boarding;
    if (!s || !b || b.retreat || g.result || e.hp <= 0 || g.intro > 0 || !(dt > 0)) return;
    s.ward = max(0, s.ward - dt);
    s.close = max(0, s.close - dt);
    if (e.stun > 0 && s.phase !== "open" && s.phase !== "recover") {
      if (gunReady(s)) release(g, s, "disarm", 1.157);
      s.pace *= Math.exp(-dt * 12);
      return;
    }
    const last = e.walk;
    s.age += dt;
    s.clock += dt;
    e.cool = max(0, e.cool - dt);
    if (running(s)) cast(g, s, dt, prior);
    else if (s.phase === "drag") tug(g, s, dt);
    else if (s.phase === "open" || s.phase === "recover") {
      if (s.age >= s.rest) {
        const released = s.phase === "open";
        phase(s, "watch");
        s.ready = released ? (s.role ? 0.384 : 0.227) : s.role ? 0.128 : 0.162;
        if (released) {
          s.drift = s.role ? 0 : 0.34;
          s.side *= -1;
          s.order++;
        }
      }
    } else {
      s.ready = max(0, s.ready - dt);
      const d = distance(e, g.h);
      if (s.role) mate(g, s, d, dt);
      else captain(g, s, d, dt);
    }
    const moving = clamp(((e.walk - last) / dt) * 0.287, 0, 1.4);
    s.pace += (moving - s.pace) * (1 - Math.exp(-dt * 14));
  }
  // Forecast one time-to-contact, from the locked fuse through
  // free flight. A player may sidestep, a captain may cross the lane,
  // or a blow may still interrupt the operator before the muzzle flash.
  function roundCue(g, p, delay = 0) {
    const hit = S.trace(g, p, p.duration - p.elapsed, C.snap(g));
    if (!hit || hit.victim !== g.h) return null;
    return {
      kind: "round",
      eta: delay + hit.age - p.elapsed,
      span: p.fuse ? p.fuse + hit.age : min(hit.age, 0.901),
      source: along(g.h, p.angle, -3),
      held: hit.board === undefined ? undefined : !!hit.board,
    };
  }
  function edgeCue(g, e) {
    const s = read(e);
    if (!s || !running(s) || g.boarding?.retreat || g.result) return null;
    // Freezing an officer pauses the current blade; it does not cancel
    // its swing. The physical sweep resumes where the pose stopped.
    // The fuse is different. The first locked-out AI step snuffs it.
    const hold = max(0, e.stun || 0);
    if (hold && gunReady(s)) return null;
    const a = s.a,
      delay = hold + max(0, a.tell - a.elapsed);
    if (a.id === "load") {
      if (distance(e, a.post) > 1.887) return null;
      if (a.locked) {
        const shot = Object.assign(S.shot(a.post, a.angle, a.mark), { fuse: a.tell });
        const soon = roundCue(g, shot, delay);
        if (soon) return soon;
      }
      return { kind: "gun", eta: delay, span: a.tell, source: a.post };
    }
    const h = C.snap(g);
    const u = clamp((a.elapsed - a.tell) / a.span);
    const hit = a.spent ? null : S.touch(a, u, 1, h, h, D.reach, g);
    if (hit) {
      return {
        kind: "blade",
        eta: hold + max(0, a.tell + hit.u * a.span - a.elapsed),
        span: a.tell + a.span * a.until,
        source: source(g, s),
        held: hit.board === undefined ? undefined : !!hit.board,
      };
    }
    return { kind: "clear", eta: delay, span: a.tell, source: s.e };
  }
  function cue(g, e) {
    const b = g.boarding;
    if (!b || b.retreat || g.result) return null;
    let warning = /** @type {any} */ (edgeCue(g, e));
    // A blow about to land takes priority over the selected officer's
    // slower attack. No aiming or target selection is changed here.
    const second = edgeCue(g, e === b.captain ? b.gunner : b.captain);
    const dangerous = (p) => p?.kind === "blade" || p?.kind === "round";
    if (
      second &&
      dangerous(second) &&
      second.eta <= 0.733 &&
      (!dangerous(warning) || second.eta < warning.eta)
    )
      warning = second;
    for (const p of b.rounds) {
      if (p.returning) continue;
      const next = roundCue(g, p);
      if (next && (!dangerous(warning) || next.eta < warning.eta)) warning = next;
    }
    return warning;
  }
  // A tap with no bearing may face a returning hook only while it
  // would really strike. Explicit mouse and movement always win.
  function incoming(g) {
    const b = g.boarding;
    if (!b || g.move.x || g.move.z || g.sight || g.lock || g.target) return null;
    const s = read(b.captain);
    if (!running(s) || s.a.id !== "recall") return null;
    const danger = cue(g, b.captain);
    if (danger?.kind !== "blade" || danger.eta > 0.238 || danger.source === b.gunner) return null;
    return danger.source;
  }
  function hint(g) {
    const b = g.boarding;
    if (!b) return "";
    if (b.retreat) return "白旗升起 · 甲板已肃清";
    const s = read(b.captain),
      mate = read(b.gunner);
    if (s.phase === "drag" && s.a.caught === g.h) return "铁钩拖拽 · 闪避或击中舰长脱钩";
    if ((b.rounds.length || (gunReady(mate) && mate.a.locked)) && cue(g, b.captain)?.kind === "round")
      return b.rounds.some((p) => !p.returning)
        ? "铁弹入线 · 面向炮口精准架挡可反弹"
        : "炮线锁定 · 侧闪或精准架挡";
    if (running(s)) {
      const a = s.a,
        id = a.id;
      if (s.e.stun > 0 && !a.spent) return "锚刃暂止 · 趁机离开刃线";
      if (id === "winch") return "借桅冲舷 · 侧闪至白线外或精准架挡";
      if (id === "hook") return a.locked ? "钩路已定 · 横移或架挡" : "直钩 · 绕到桅杆或绞盘后";
      if (id === "recall") return "倒卷钩 · 横移或回身架挡";
      if (id === "sweep") return "扫舷锚 · 贴身进内圈或架挡";
      return "撞肩 · 侧闪或架挡";
    }
    if (b.rounds.some((p) => !p.returning)) return "铁弹来袭 · 面向炮口精准架挡可反弹";
    if (gunReady(mate)) {
      const a = mate.a;
      return a.locked
        ? "炮线锁定 · 侧闪或精准架挡"
        : a.dents
          ? "再击炮长一次可打断"
          : "诱舰长入炮线 · 两击炮长可打断";
    }
    if (s.phase === "open") {
      const reason =
        {
          foul: s.a?.stop?.cable ? "铁索缠柱" : "锚钩卡死",
          broadside: "舰长中炮",
          parry: "架反成功",
          sever: "铁索已断",
        }[s.reason] || "护甲震开";
      return reason + " · 追击 " + max(0, s.rest - s.age).toFixed(1) + " 秒";
    }
    if (running(mate) && !mate.a.spent) return mate.e.stun > 0 ? "通条暂止 · 侧移避开" : "通条刺 · 迎刃架挡";
    if (b.gunner.hp <= 0) return "炮长已倒 · 留意绞索冲锋";
    return "绕桅绊住锚钩 · 逼近炮长可断装填";
  }
  return {
    names,
    roles,
    moves,
    begin,
    read,
    running,
    gunReady,
    inside,
    line,
    move,
    cancel,
    steer,
    click,
    damage,
    contact,
    down,
    tick,
    ai,
    cue,
    incoming,
    hint,
    launch,
    crossing,
  };
})();
if (typeof module !== "undefined") module.exports = FrostBoarding;
