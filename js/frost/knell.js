"use strict";
// The bell follows the same stone spans as the explorer. Only the
// recovery record belongs to the harbor. Never serialize a live hunter.
const FrostKnell = (() => {
  const { sin, cos, atan2, min, max, abs, hypot, round, PI } = Math;
  const cap = 999999999;
  const regions = [
    {
      name: "苔岸执铃人",
      bell: "林鸦铃",
      call: "鸦渡",
      cue: "金色缺口在身侧交替，迎着缺口接住铃波。",
      memory: "第一声铃响时，诺拉看见父亲在桥头撒下最后一把谷子。乌鸦还认得回港的路。",
      slots: [0, 1, 8],
      health: 2.43,
      force: 1.82,
      life: 8310,
      pace: 1.83,
      harm: 47,
      wind: 1.31,
      speed: 8.74,
      arc: 0.554,
      tint: 0xa9edb1,
    },
    {
      name: "赤链执铃人",
      bell: "炉膛铃",
      call: "双铸",
      cue: "两响相隔一拍。第二道缺口与第一道相反。",
      memory: "船厂旧规，落锤前要敲两次铃。第二声之后，索恩听见师父说，可以收工了。",
      slots: [6, 7, 2],
      health: 1.72,
      force: 1.44,
      life: 11710,
      pace: 2.06,
      harm: 41,
      wind: 1.24,
      speed: 9.42,
      arc: 0.591,
      tint: 0xff9950,
    },
    {
      name: "霜页执铃人",
      bell: "折星铃",
      call: "星轨",
      cue: "两处缺口随星刻转动。看准金线停下的方位。",
      memory: "没人知道那段曲子是写给谁的。伊文翻过乐谱，在背面找到一张画着七艘船的童画。",
      slots: [5, 9, 4],
      health: 1.35,
      force: 1.19,
      life: 15230,
      pace: 2.23,
      harm: 53,
      wind: 1.63,
      speed: 10.07,
      arc: 0.461,
      tint: 0x9acaff,
    },
  ];
  const distance = (a, b) => hypot(a.x - b.x, a.z - b.z);
  const facing = (a, b) => atan2(b.x - a.x, b.z - a.z);
  const number = (x, limit) => Number.isSafeInteger(x) && x >= 0 && x <= limit;
  const initial = () => ({ wins: [0, 0, 0], answered: [0, 0, 0], rank: [0, 0, 0] });
  const available = (s, zone) =>
    number(zone, 2) && !!(s.wins?.[zone] && s.saga?.ship && s.tide?.crest && s.tide?.kills);
  function valid(s) {
    const a = s.saga?.bells;
    if (!a || ![a.wins, a.answered, a.rank].every((row) => Array.isArray(row) && row.length === 3))
      return false;
    for (let i = 0; i < 3; i++) {
      const w = a.wins[i],
        r = a.rank[i];
      if (
        !number(w, cap) ||
        !number(a.answered[i], w) ||
        !number(r, 1000000001) ||
        !!w !== !!r ||
        (w && (!available(s, i) || r > s.wins[i] + 1 || w > s.saga.recovered[i]))
      )
        return false;
    }
    return true;
  }
  const can = (s, z, rank, pick) =>
    available(s, z) && number(rank, s.wins[z] + 1) && rank > 0 && number(pick, 2);

  const vaultOpen = (t) => t.lamps === 2 && (!t.night || t.night.state === "quiet");
  const beacon = (r) => r?.kind === "light" && r.cleared;
  const signal = (g, event, value = /** @type {any} */ (null)) => g.emit("knell", { event, value });

  function create(t, pick) {
    const vault = t.rooms[1];
    // A pilot's chart shows all the bridges and the two lamps. The
    // remaining occupants are still discovered one chamber at a time.
    for (const r of t.rooms) if (r.kind === "light" || r.kind === "vault") r.known = true;
    return {
      pick,
      slot: regions[t.region].slots[pick],
      state: "asleep",
      x: vault.x,
      z: vault.z,
      angle: 0,
      node: vault.id,
      next: -1,
      from: -1,
      goal: t.last,
      path: [vault.id],
      delay: 0,
      hurry: false,
      warning: false,
      room: -1,
      /** @type {any} */ arrival: null,
      /** @type {any} */ owner: null,
      /** @type {any} */ keeper: null,
      /** @type {any} */ prize: null,
      /** @type {any[]} */ waves: [],
      tolls: 0,
      returns: 0,
      perfect: 0,
      firstParry: false,
      unbound: false,
      lured: false,
      spent: false,
      first: false,
      bright: false,
      granted: false,
    };
  }
  // Path planning needs neither a traversable floor (a room can be
  // locked) nor simulated time. The current span must always be finished.
  function route(t, start, to) {
    const q = [[start]];
    let mask = 1 << start;
    for (const path of q) {
      const tail = path[path.length - 1];
      if (tail === to) return path;
      for (const id of t.rooms[tail].links)
        if (!(mask & (1 << id))) {
          mask |= 1 << id;
          q.push([...path, id]);
        }
    }
    return [];
  }
  function bearings(t, n, goal) {
    n.goal = goal;
    n.path = route(t, n.next >= 0 ? n.next : n.node, goal);
    if (n.next < 0 && n.path.length > 1) {
      n.next = n.path[1];
      n.path.shift();
    }
    if (n.next >= 0) n.angle = facing(n, t.rooms[n.next]);
  }
  function pace(t) {
    const n = t.night;
    return regions[t.region].pace * (n.hurry ? 3.9 : 1);
  }
  function eta(t) {
    const n = t.night;
    if (!n) return 0;
    if (n.state === "enter") return max(0, n.arrival.max - n.arrival.age);
    if (n.state !== "hunt") return 0;
    let p = n,
      total = 0;
    for (const id of n.path) {
      total += distance(p, t.rooms[id]);
      p = t.rooms[id];
    }
    return n.delay + max(0, total - gate) / pace(t) + manifest;
  }
  const gate = 5.85,
    manifest = 1.23;
  function hunt(g, dt, r, onFloor) {
    const { trail: t, h } = g,
      n = t.night;
    if (n.state === "asleep") {
      if (r.kind === "dock") return;
      n.state = "hunt";
      n.delay = 2.75;
      bearings(t, n, r.id);
      signal(g, "wake");
    }
    // A crossing does not close around the hero. Redirect at a junction,
    // then manifest only after both feet have left the causeway.
    if (n.goal !== r.id) bearings(t, n, r.id);
    n.hurry = beacon(r) && distance(r, h) < 2.44;
    if (n.delay > 0) {
      const wait = min(dt, n.delay);
      n.delay -= wait;
      dt -= wait;
    }
    let travel = pace(t) * dt;
    while (n.next >= 0 && travel > 0) {
      const to = t.rooms[n.next],
        left = distance(n, to);
      if (left > travel) {
        n.x += ((to.x - n.x) * travel) / left;
        n.z += ((to.z - n.z) * travel) / left;
        break;
      }
      n.x = to.x;
      n.z = to.z;
      travel -= left;
      n.from = n.node;
      n.node = to.id;
      n.next = -1;
      bearings(t, n, r.id);
    }
    const time = eta(t);
    if (time < 4.45 && !n.warning) {
      n.warning = true;
      signal(g, "near");
    }
    if (time > 6) n.warning = false;
    if (!onFloor || n.delay > 0 || distance(r, n) > gate) return;
    // Don't consume an unopened chest, an unused spring or a seal
    // when it is this extra encounter that closes the exits.
    let angle = facing(r, n);
    if (distance(r, n) < 0.01) angle = n.from < 0 ? 0 : facing(r, t.rooms[n.from]);
    let point;
    for (const offset of [0, 0.78, -0.78, 1.57, -1.57, PI]) {
      const a = angle + offset;
      point = { x: r.x + sin(a) * 3.78, z: r.z + cos(a) * 3.78 };
      if (distance(h, point) > 2.9 && g.enemies.every((e) => e.hp <= 0 || distance(e, point) > 1.44)) break;
    }
    n.room = r.id;
    n.state = "enter";
    n.arrival = { age: 0, max: manifest, x: n.x, z: n.z, to: point, standalone: t.active < 0 };
    n.path = [];
    if (n.arrival.standalone) {
      t.active = r.id;
      t.path = [];
      g.target = g.lock = null;
    }
    t.visible++;
    signal(g, "enter", point);
  }
  // The gold band and the moving crest in the scene use these same
  // angles. The court's two apertures stop turning before the release.
  const rim = 0.359;
  // The next uncaught crest owns the guiding light and the warning.
  // A spent crest can keep travelling as a wake for a few frames.
  const incoming = (n) => n.waves.find((w) => !w.spent);
  const radius = (w, age = w.age) => max(0, age - w.wind) * w.speed;
  function aperture(w, age = w.age) {
    if (w.zone !== 2) return w.angle;
    const t = max(0, min(1, age / (w.wind - 0.312)));
    return w.angle + w.turn * 1.38 * (1 - t * t * (3 - 2 * t));
  }
  function safe(w, point, age = w.age) {
    const dot = cos(facing(w, point) - aperture(w, age));
    return distance(point, w) > 0.42 && (w.zone === 2 ? abs(dot) : dot) >= cos(w.arc);
  }
  // Find the first contact even if a dash crosses a thin expanding
  // front in one tick. Solve |hero(t)-centre|² = (radius(t) ± rim)²
  // for both sides of the band. No damage while the bell is raised.
  function touch(w, from, to, start, end) {
    if (end < w.wind || end < start) return null;
    const duration = end - start;
    const first = duration ? max(0, (w.wind - start) / duration) : 0;
    const x = from.x - w.x,
      z = from.z - w.z,
      dx = to.x - from.x,
      dz = to.z - from.z;
    const r = (start - w.wind) * w.speed,
      dr = duration * w.speed;
    const gap = hypot(x + dx * first, z + dz * first) - (r + dr * first);
    let fraction = abs(gap) <= rim ? first : Infinity;
    if (fraction === Infinity) {
      const edge = r + (gap > 0 ? rim : -rim);
      const a = dx * dx + dz * dz - dr * dr,
        b = 2 * (x * dx + z * dz - edge * dr),
        c = x * x + z * z - edge * edge;
      const d = b * b - 4 * a * c;
      if (d < 0) return null;
      const root = Math.sqrt(d);
      const test = (t) => {
        if (t >= first - 1e-9 && t <= 1 + 1e-9 && edge + dr * t >= -1e-8)
          fraction = min(fraction, max(first, min(1, t)));
      };
      if (abs(a) < 1e-9) {
        if (abs(b) > 1e-9) test(-c / b);
      } else {
        test((-b - root) / (2 * a));
        test((-b + root) / (2 * a));
      }
      if (fraction === Infinity) return null;
    }
    const age = start + fraction * duration;
    const point = { x: from.x + dx * fraction, z: from.z + dz * fraction };
    return { age, point, safe: safe(w, point, age) };
  }
  function breakShell(g, via, point) {
    const n = g.trail.night,
      e = n.owner;
    // A perfect shield counter can kill before hurt() returns. It
    // still earned the extra socket, but must never hit a corpse.
    if (via === "parry" && n.state === "quiet" && e?.hp <= 0) {
      if (!n.unbound) n.firstParry = true;
      n.perfect++;
      n.returns++;
      n.unbound = true;
      signal(g, via, point);
      return;
    }
    if (n.state !== "duel" || !e || e.hp <= 0) return;
    const light = via === "lamp";
    if (via === "parry") {
      if (!n.unbound) n.firstParry = true;
      n.perfect++;
    }
    if (light) n.lured = true;
    else n.returns++;
    n.unbound = true;
    g.trail.visible++;
    e.wind = null;
    e.opening = e.breach = 1.86;
    e.stun = max(e.stun, 1.57);
    e.cool = 1;
    e.bellArmor = false;
    signal(g, via, point);
    // Credit the riposte through the ordinary damage, loot and
    // interruption path. The lamp and the player cannot both claim it.
    if (!light) g.hit(e, Math.ceil(e.max * 0.107), "sigil", point, 1.23);
  }
  function ring(g, n, e) {
    const z = g.zone,
      q = regions[z];
    const turn = (n.tolls + tide(g)) % 2 ? -1 : 1;
    const angle = facing(e, g.h) + turn * (z === 2 ? 1.065 : 0.96);
    n.tolls++;
    for (let i = 0; i < (z === 1 ? 2 : 1); i++) {
      const wind = q.wind + i * 1.426;
      const w = {
        x: e.x,
        z: e.z,
        zone: z,
        angle: angle + i * PI,
        arc: q.arc,
        turn,
        age: 0,
        wind,
        speed: q.speed,
        life: wind + 16.34 / q.speed,
        spent: false,
        contact: -1,
        index: i,
      };
      n.waves.push(w);
    }
    e.calling = true;
    e.heldUntil = g.time + q.wind;
    signal(g, "raise", n.waves[0]);
  }
  const tide = (g) => (g.trail.seed >>> 17) & 1;
  function waves(g, n, dt, prior) {
    const e = n.owner;
    if (!n.waves.length) return;
    for (const w of n.waves) {
      const age = w.age;
      w.age += dt;
      if (age < w.wind && w.age >= w.wind) {
        e.calling = false;
        if (!w.index) e.swing = 0.367;
        signal(g, "sound", w);
      }
      if (w.spent) continue;
      const crossing = touch(w, prior, g.h, age, w.age);
      if (!crossing) continue;
      w.spent = true;
      w.contact = crossing.age;
      if (crossing.safe) breakShell(g, "answer", crossing.point);
      else {
        const before = g.art.parried;
        // The sonic front is an incoming projectile. Facing the bell
        // and parrying it uses the same real shield as a thrown spear.
        g.hurt(regions[g.zone].harm, w, "missile", e, g.time - (w.age - crossing.age));
        if (g.art.parried > before) breakShell(g, "parry", crossing.point);
      }
      if (e.hp <= 0 || g.result) return;
    }
    n.waves = n.waves.filter((w) => w.age < w.life);
  }
  function materialize(g, n, dt) {
    const a = n.arrival;
    a.age = min(a.max, a.age + dt);
    const u = a.age / a.max,
      k = u * u * (3 - 2 * u);
    n.x = a.x + (a.to.x - a.x) * k;
    n.z = a.z + (a.to.z - a.z) * k;
    n.angle = facing(n, g.h);
    if (u < 1) return;
    const hp = round(regions[g.zone].life * (1 + (g.rank - 1) * 0.33));
    const e = (n.owner = {
      kind: 0,
      knell: true,
      bellArmor: true,
      x: n.x,
      z: n.z,
      angle: n.angle,
      max: hp,
      hp,
      walk: 0,
      swing: 0,
      cool: 0.285,
      turn: 0,
      flash: 0,
      stun: 0,
      toughness: 272,
      heldUntil: 0,
      calling: false,
      elite: 0,
    });
    n.state = "duel";
    g.enemies.push(e);
    g.trail.visible++;
    signal(g, "arrive", e);
  }
  function tick(g, r, dt, prior, onFloor) {
    const t = g.trail,
      n = t.night;
    if (g.result || !n) return;
    if (n.state === "asleep" || n.state === "hunt") hunt(g, dt, r, onFloor);
    else if (n.state === "enter") materialize(g, n, dt);
    if (n.state !== "duel") return;
    const e = n.owner,
      room = t.rooms[n.room];
    // Finishing the garrison while the hunter is in the room also
    // kindles its light. Only the final clear actually pays the lamp.
    if (!n.unbound && room.kind === "light" && g.enemies.every((a) => a === e || a.hp <= 0)) {
      n.waves = [];
      e.calling = false;
      e.heldUntil = 0;
      breakShell(g, "lamp", room);
    }
    waves(g, n, dt, prior);
  }
  function ai(g, e, dt, prepare) {
    if (g.intro > 0 || e.stun > 0 || e.hp <= 0 || e.heldUntil > g.time) return;
    const n = g.trail.night;
    const d = distance(e, g.h),
      angle = facing(e, g.h);
    e.angle = angle;
    e.cool -= dt;
    if (e.cool <= 0 && !(e.turn % 2) && !n.waves.length) {
      ring(g, n, e);
      e.turn++;
      e.cool = 1.31;
      return;
    }
    if (d > 1.421 && e.swing <= 0) {
      const step = dt * (d > 5 ? 3.73 : 2.663);
      g.moveBy(e, sin(angle) * step, cos(angle) * step);
      e.walk += dt * 11;
    } else if (e.cool <= 0 && d <= 1.74) {
      e.turn++;
      prepare(g, e);
    }
    // Do not require a ranged player to come into axe reach before
    // the next ring. A passed opening still consumes this melee turn.
    if (e.cool < -1.46 && e.turn % 2) e.turn++;
  }
  // Keep the original chamber intact when there was no garrison.
  function release(t) {
    const n = t.night;
    if (!n || n.room !== t.active) return false;
    if (n.state !== "quiet" || !n.arrival?.standalone) return false;
    n.arrival.standalone = false;
    return true;
  }
  function down(g, e) {
    const t = g.trail,
      n = t.night;
    if (e !== n.owner || n.state !== "duel" || e.hp > 0) return;
    n.state = "quiet";
    n.waves = [];
    e.calling = false;
    t.visible++;
    signal(g, "quiet", e);
  }
  function scale(t, hp) {
    return t.night ? round(hp * regions[t.region].health) : hp;
  }
  function peril(t) {
    return t?.night ? regions[t.region].force : 1;
  }
  function intercede(g, e) {
    const n = g.trail.night;
    if (!n || !n.unbound || n.spent || e !== n.keeper) return false;
    n.spent = true;
    e.swing = 0.27;
    e.breach = 1.89;
    e.stun = 1.683;
    e.cool = 1.063;
    e.opening = 1.89;
    signal(g, "vow", e);
    return true;
  }
  function award(g, e, gear) {
    const n = g.trail?.night;
    if (!n?.granted || n.keeper !== e || n.prize || !gear.imprint) return;
    n.prize = gear;
    gear.imprint.holes = n.unbound ? 3 : 2;
    gear.imprint.polish = [3, 2, 1][g.zone];
  }
  function settle(g) {
    const t = g.trail,
      n = t?.night;
    if (
      !n ||
      !vaultOpen(t) ||
      n.granted ||
      g.result ||
      g.h.hp <= 0 ||
      !n.owner ||
      n.owner.hp > 0 ||
      !n.keeper ||
      n.keeper.hp > 0 ||
      !t.rooms[1].cleared ||
      t.region !== g.zone ||
      g.enemies.some((e) => e.hp > 0) ||
      !can(g.s, g.zone, g.rank, n.pick)
    )
      return false;
    const b = g.s.saga.bells,
      i = g.zone;
    n.granted = true;
    n.first = b.wins[i] === 0;
    n.bright = n.unbound && b.answered[i] === 0;
    b.wins[i] = min(cap, b.wins[i] + 1);
    if (n.unbound) b.answered[i] = min(cap, b.answered[i] + 1);
    b.rank[i] = max(b.rank[i], g.rank);
    return true;
  }
  return {
    regions,
    initial,
    valid,
    available,
    can,
    vaultOpen,
    create,
    route,
    pace,
    eta,
    rim,
    radius,
    incoming,
    aperture,
    safe,
    touch,
    tick,
    ai,
    release,
    down,
    scale,
    peril,
    intercede,
    award,
    settle,
  };
})();
if (typeof module !== "undefined") module.exports = FrostKnell;
