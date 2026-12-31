"use strict";
// The Lantern Master on the harbour road. Its arms, telegraphs, guard
// contacts and dropped weights share the same metre-space tracks.
const FrostMarionette = (() => {
  const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const Edges = typeof module !== "undefined" ? require("./roadborn") : FrostRoadborn;
  const { sin, cos, atan2, hypot, PI, min, max, abs, round } = Math;
  const cap = (x, a = 0, b = 1) => max(a, min(b, x));
  const ease = (x) => ((x = cap(x)), x * x * (3 - 2 * x));
  const mix = (a, b, t) => a + t * (b - a);
  const wrap = (x) => atan2(sin(x), cos(x));
  const dist = (p, q) => hypot(q.x - p.x, q.z - p.z);
  const heading = (p, q) => atan2(q.x - p.x, q.z - p.z);
  const name = "牵灯傀师";
  // Time for the severed crosspiece to descend 2.876 m under gravity
  // with the small downward launch from the releasing bearings.
  const dropDuration = 0.739;
  const road = { west: -4.5, east: 4.5, north: -16.7, south: 18.7 };
  const moves = [
    { name: "绞丝双剪", cue: "迎刃精准架挡", tell: 1.329, span: 1.134, rest: 0.821, damage: [22, 36, 54] },
    { name: "坠灯叩路", cue: "入青环引灯", tell: 1.868, span: 1.053, rest: 0.846, damage: [27, 43, 63] },
    { name: "月轮放线", cue: "绕至亮侧打线轴", tell: 2.074, span: 1.267, rest: 1.034, damage: [34, 52, 77] },
  ];
  // A single spindle centre drives the arm, the aiming ring, the
  // permitted flank and the sparks released by a severed thread.
  const spindle = { x: 0.851, z: 0.218, y: 1.594, from: 0.178, until: 0.174, flank: 0.365 };
  const hub = (a) => world(a, spindle.x * a.side, spindle.z, spindle.y);
  const registry = new WeakMap();
  // A harbour plan is frozen for the entire night. Keep it off the
  // serialisable string state, and resolve the browser module lazily.
  const plans = new WeakMap();
  const alleys = () => (typeof module !== "undefined" ? require("./alleys") : FrostAlleys);
  const read = (e) => registry.get(e);
  const running = (s) => !!s && (s.phase === "tell" || s.phase === "move");
  const broken = (s, id) => !!(s.cuts & (1 << id));
  const released = (s, id) => (s.cutAt[id] == null ? -1 : s.clock - s.cutAt[id]);
  function world(a, x, z, y = 0) {
    return { x: a.x + x * cos(a.angle) + z * sin(a.angle), y, z: a.z - x * sin(a.angle) + z * cos(a.angle) };
  }
  function local(a, x, z) {
    const dx = x - a.x,
      dz = z - a.z;
    return { x: dx * cos(a.angle) - dz * sin(a.angle), z: dx * sin(a.angle) + dz * cos(a.angle) };
  }
  function clip(p, inset = 0.16) {
    p.x = cap(p.x, road.west + inset, road.east - inset);
    p.z = cap(p.z, road.north + inset, road.south - inset);
    return p;
  }
  function roadEnd(p, angle, inset = 0) {
    const dx = sin(angle),
      dz = cos(angle);
    const map = plans.get(p);
    if (map) return 34 * alleys().clip(map, p, { x: p.x + dx * 34, z: p.z + dz * 34 }, inset);
    let t = 24;
    if (abs(dx) > 0.000001) t = min(t, ((dx > 0 ? road.east - inset : road.west + inset) - p.x) / dx);
    if (abs(dz) > 0.000001) t = min(t, ((dz > 0 ? road.south - inset : road.north + inset) - p.z) / dz);
    return max(0, t);
  }
  function sightline(a, target, radius = 0.119) {
    const map = plans.get(a);
    return !map || alleys().clear(map, a, target, radius);
  }
  // A runner can lure a weight into a side alley. If the runner rounds
  // a corner, the rope reaches the first plinth instead, never a roof.
  const lampRadius = 0.24;
  function mark(a, foot) {
    const map = plans.get(a);
    if (!map) return clip({ x: foot.x, z: foot.z }, lampRadius);
    const k = alleys().clip(map, a, foot, lampRadius);
    return { x: mix(a.x, foot.x, k), z: mix(a.z, foot.z, k) };
  }
  function brake(a, target, side) {
    const frame = { ...a, angle: heading(a, target) };
    const map = plans.get(a);
    if (map) {
      // Fit the whole ring between the walls, including narrow cross
      // streets where a free spot may be just off the sampled bearing.
      // Never snap it under a stationary runner or behind the next wall.
      const lanes = alleys();
      const walking = lanes.open(map, target.x, target.z);
      // Only shrink the brake when the nearest cross street will not
      // fit the larger plate. The indicator uses the same radius.
      for (const radius of [0.876, 0.638, 0.437])
        for (const r of [1.217, 1.493, 1.899, 2.287, 2.619, 0.817, 0.591]) {
          for (const k of [4, -4, 6, -6, 2, -2, 8, 0, 5, -5, 7, -7, 3, -3, 1, -1]) {
            const theta = frame.angle + (side * k * PI) / 8;
            const p = lanes.fit(
              map,
              { x: target.x + sin(theta) * r, z: target.z + cos(theta) * r },
              radius + 0.061,
            );
            if (
              !p ||
              dist(target, p) < radius + 0.137 ||
              dist(target, p) > 2.987 ||
              dist(a, p) < 1.997 ||
              !sightline(a, p, lampRadius)
            )
              continue;
            if (!walking || lanes.clear(map, target, p, lanes.reach)) return { ...p, y: 0.031, r: radius };
          }
        }
    }
    const d = cap(dist(a, target), 2.433, 24.6);
    let p;
    for (const [along, lateral] of [
      [d, 1.217],
      [d, -1.217],
      [d - 1.265, 1.143],
    ]) {
      p = clip(world(frame, lateral * side, along, 0.031), 0.937);
      if (dist(a, p) > 1.997 && dist(p, target) > 1.047) return p;
    }
    return p;
  }
  function signal(g, s, kind, p = s.owner, part = -1) {
    g.emit("marionette", {
      kind,
      owner: s.owner,
      id: s.action?.id ?? -1,
      side: s.action?.side ?? 0,
      x: p.x,
      z: p.z,
      y: p.y ?? 1.47,
      part,
      cuts: s.cuts,
      count: s.count,
      reason: s.reason,
    });
  }
  function spawn(g, hp) {
    const v = g.vigil,
      previous = v.strings?.owner;
    if (previous?.hp > 0 && g.enemies.includes(previous)) return previous;
    const rank = cap(g.rank || v.rank || 1, 1, 3);
    const maxHP = max(1, round(hp));
    const e = {
      x: 0,
      z: -3.5,
      kind: 2,
      marionette: true,
      name,
      hp: maxHP,
      max: maxHP,
      angle: 0,
      turn: 0,
      walk: 0,
      stun: 0,
      swing: 0,
      flash: 0,
      cool: 0,
      opening: 0,
      strain: 0,
      breach: 0,
      toughness: [497, 654, 809][rank - 1],
      shield: false,
      wind: null,
    };
    e.angle = heading(e, g.h);
    const s = {
      owner: e,
      rank,
      clock: 0,
      age: 0,
      phase: "hover",
      wait: 0.87,
      order: 0,
      beat: 0,
      turns: [0, 0, 0],
      pace: 0,
      rest: 0,
      cuts: 0,
      count: 0,
      cutAt: [null, null, null],
      action: null,
      reason: "",
      graze: null,
      stumble: 0,
      defence: null,
    };
    registry.set(e, s);
    g.enemies.push(e);
    v.strings = s;
    return e;
  }
  function damage(g, e, n) {
    const s = read(e);
    // Each of the three tension bars carries part of the armour load.
    // A cut remains visible and effective after ordinary guard recovers.
    return max(1, round(n * (s ? 1 - 0.046 * (3 - s.count) : 1)));
  }
  // Predict only along the runner's current footprint. Recheck on each
  // frame so leaving the first arc can reveal the return stroke in time.
  // Both the accessible text cue and the two floor rings read this clock.
  function parry(g, a) {
    const h = g.h,
      act = g.art;
    const held = !!(act?.guard > 0 || act?.brace?.raised);
    for (const edge of a.tracks) {
      if (edge.spent || a.at > edge.last) continue;
      // A planted shield may catch the shear before it reaches the coat.
      // Reuse the live facets here as well as in the resolving strike.
      const hit = Edges.trace(edge, a.at, 1, h, h, P.knightRadius, false, act?.brace?.raised ? g : null);
      if (!hit) continue;
      const until = a.tell + a.span * hit.u - a.elapsed;
      if (until <= 0) continue;
      const perfect = (typeof module !== "undefined" ? require("./fencing") : FrostFencing).perfect;
      const step = 0.025;
      // A single simulation slice may be spent raising the guard.
      const ready = !(
        held ||
        act?.defense > 0 ||
        h.dash > 0 ||
        act?.held ||
        act?.released > 0.21 ||
        act?.press?.stroke >= 0
      );
      const intercepted = hit.board === undefined ? null : !!hit.board;
      return { edge, until, ready, held, intercepted, meet: perfect - step };
    }
    return null;
  }
  function hint(g) {
    const s = g.vigil?.strings;
    if (!s || s.phase === "dead" || g.result) return "";
    const a = s.action;
    if (s.phase === "recover") {
      if (s.reason === "rest") return "";
      return (
        (s.reason === "fallen" ? "十字坠地" : "露出破绽") +
        " · 追击 " +
        max(0.1, s.rest - s.age).toFixed(1) +
        " 秒"
      );
    }
    if (!running(s)) return s.count === 3 ? "三道悬丝已断" : "悬丝已断 " + s.count + "/3";
    if (a.id === 1) {
      const f = a.falls.find((x) => !x.spent);
      if (!f) return "";
      if (!sightline(a, g.h) && !f.link) return "已避入墙后 · 留意落灯";
      if (f.locked) return f.link ? "已对准压轮 · 闪开" : "落灯锁定 · 闪离红圈";
      return a.frayed ? "残灯 · 保持移动" : "坠灯叩路 · 入青环引灯";
    }
    if (a.id === 0) {
      if (a.tracks.every((t) => t.spent)) return "";
      if (a.frayed) return "残剪 · 脱离刃口";
      const cue = parry(g, a);
      if (!cue) return "绞丝双剪 · 已离开刃口";
      const name = cue.edge.first ? "回剪" : "绞丝双剪";
      if (cue.held) return name + (cue.intercepted === false ? " · 盾侧露空" : " · 迎刃举盾");
      if (!cue.ready) return name + " · 闪离刃口";
      if (cue.until <= cue.meet) return name + " · 合环架挡";
      if (cue.until <= 0.821) return name + " · " + cue.until.toFixed(1) + " 秒后触刃";
      return name + " · 迎刃精准架挡";
    }
    if (a.tracks.some((t) => t.spent)) return "";
    if (exposed(s)) return "月轮放线 · 绕至亮侧攻击";
    return !a.frayed && s.phase === "tell" ? "月轮放线 · 留意亮侧" : "月轮放线 · 进入缺口";
  }
  function track(a, side, first, last, from, to, heel, tip, y, width) {
    return {
      side,
      x: a.x,
      z: a.z,
      dx: 0,
      dz: 0,
      first,
      last,
      angle: a.angle + from,
      arc: to - from,
      heel,
      tip,
      y,
      width,
      spent: false,
    };
  }
  // A cord continues to the pavement edge. Its source stays under the
  // crosspiece, leaving the broken side outside the cutting sector.
  function segment(a, t, at = a.at) {
    const u = cap(at, t.first, t.last);
    const l = Edges.segment(t, u);
    const angle = t.angle + t.arc * Edges.phase(t, u);
    if (a.id === 2) {
      const r = roadEnd(a, angle, 0.041);
      l.xx = a.x + sin(angle) * r;
      l.zz = a.z + cos(angle) * r;
    }
    return { ...l, angle };
  }
  function fall(p, slot, lock, land, track, small) {
    return {
      slot,
      lock,
      land,
      track,
      locked: false,
      spent: false,
      link: false,
      r: small ? 0.865 : 1.131,
      x: p.x,
      z: p.z,
    };
  }
  function prepare(g, s, id) {
    const e = s.owner,
      move = moves[id],
      side = s.turns[id]++ % 2 ? -1 : 1;
    const facing = e.angle;
    e.angle = heading(e, g.h);
    const frayed = broken(s, id);
    const a = {
      id,
      move,
      frayed,
      side,
      x: e.x,
      z: e.z,
      angle: e.angle,
      turn: wrap(facing - e.angle),
      elapsed: 0,
      tell: move.tell,
      span: frayed ? move.span * 0.708 : move.span,
      at: 0,
      prep: 0,
      tracks: /** @type {ReturnType<typeof track>[]} */ ([]),
      falls: /** @type {ReturnType<typeof fall>[]} */ ([]),
      anvil: /** @type {{x:number,y:number,z:number,r:number}|null} */ (null),
      slot: 0,
      second: false,
    };
    if (g.vigil?.map) plans.set(a, g.vigil.map);
    if (id === 0) {
      // Both blade faces pass the sternum at a different height.
      a.tracks.push(
        track(
          a,
          side,
          0,
          frayed ? 0.821 : 0.394,
          1.143 * side,
          -0.787 * side,
          1.283,
          frayed ? 2.381 : 2.932,
          1.295,
          0.137,
        ),
      );
      if (!frayed)
        a.tracks.push(track(a, -side, 0.563, 1, -1.244 * side, 0.726 * side, 1.165, 2.869, 1.046, 0.159));
    } else if (id === 1) {
      const target = mark(a, g.h);
      a.anvil = { r: 0.876, ...brake(a, target, side) };
      const slot = frayed ? (broken(s, 0) ? 4 : 0) : 2;
      a.falls.push(fall(target, slot, 0.984, a.tell, 0, frayed));
      if (!frayed) a.falls.push(fall(target, slot + 1, a.tell + 0.237, a.tell + a.span, 0.885, false));
    } else {
      const gap = 0.453,
        axis = -side * 0.672;
      a.slot = side > 0 ? 5 : 4;
      a.axis = a.angle + axis;
      a.gap = gap;
      for (const d of [side, -side]) {
        if (frayed && d !== side) continue;
        a.tracks.push(track(a, d, 0, 1, axis + d * 1.572, axis + d * gap, 0.824, 34, 1.155, 0.144));
      }
    }
    s.action = a;
    s.age = 0;
    s.phase = "tell";
    s.reason = "";
    s.stumble = 0;
    signal(g, s, "tell");
    return a;
  }
  function recover(g, s, reason, p = s.owner, cut = false) {
    const e = s.owner;
    if (!(e.hp > 0) || g.result || s.phase === "dead") return;
    const a = s.action;
    const sever = cut && a && !broken(s, a.id);
    if (sever) {
      s.cuts |= 1 << a.id;
      s.cutAt[a.id] = s.clock;
      s.count++;
    }
    const fall = sever && s.count === 3;
    s.phase = "recover";
    s.age = 0;
    s.reason = fall ? "fallen" : sever ? "cut" : reason;
    s.cause = reason;
    if (reason === "rest") {
      s.rest = a.move.rest + (a.frayed ? 0.16 : 0);
      return;
    }
    s.rest = fall ? 3.126 : sever ? 1.732 : 1.087;
    s.stumble = 1;
    const award = !(e.opening > 0);
    e.opening = max(e.opening || 0, s.rest + 0.147);
    e.staggered = max(e.staggered || 0, 0.51);
    e.turned = false;
    P.kick(e, e.angle + PI, fall ? 1.91 : 1.36, a?.side * 0.417 || 0.341, 0.694, P.profile(g, e)[1]);
    if (award) {
      if (g.tally) g.tally.openings = (g.tally.openings || 0) + 1;
      g.emit("opening", e);
    }
    signal(g, s, fall ? "fallen" : sever ? "cut" : "break", p, a?.id ?? -1);
  }
  const tools = new Set([
    "blade",
    "art",
    "arrow",
    "spark",
    "cross",
    "flurry",
    "salvo",
    "snare",
    "shuttle",
    "riposte",
  ]);
  function exposed(s) {
    return (
      running(s) &&
      s.action.id === 2 &&
      !s.action.frayed &&
      s.action.prep >= spindle.from &&
      s.action.at < spindle.until
    );
  }
  function contact(g, e, hit) {
    const s = read(e);
    if (!s || s.phase === "dead") return;
    if (hit.lethal || e.hp <= 0) {
      s.phase = "dead";
      s.age = 0;
      signal(g, s, "dead");
      return;
    }
    s.graze = {
      clock: s.clock,
      angle: hit.angle ?? e.angle + PI,
      force: hit.force ?? 0.72,
      vertical: hit.point?.vertical || 0,
      side: hit.local || hit.yaw || 1,
    };
    const a = s.action;
    // A perfect guard resolves the riposte synchronously in g.hurt.
    // The shear lock wins over an ordinary breach on that same contact.
    if (s.defence && s.defence.parries < g.art.parried && hit.source === "riposte")
      return recover(g, s, "parry", s.defence.p, true);
    if (exposed(s) && tools.has(hit.source) && -sin(hit.angle - a.angle) * a.side > spindle.flank)
      return recover(g, s, "reel", hub(a), true);
    if (hit.broken && s.phase !== "recover") recover(g, s, "break");
  }
  function wound(g, s, origin, source, time) {
    const a = s.action;
    const power = a.move.damage[s.rank - 1];
    g.hurt(round(power * (a.frayed ? 0.79 : 1)), origin, source, s.owner, time);
  }
  function strike(g, s, t, h, time) {
    const a = s.action;
    t.spent = true;
    const p = h.p;
    if (a.id === 0) {
      const parries = g.art.parried;
      s.defence = { parries, p };
      const origin = {
        x: a.x,
        z: a.z,
        striking: {
          id: 0,
          angle: h.angle - 1.068,
          normal: h.angle,
          y: t.y,
          board: h.board,
          load: a.frayed ? 0.943 : 1.168,
        },
      };
      try {
        wound(g, s, origin, "claw", time);
      } finally {
        s.defence = null;
      }
      if (!running(s) || g.result) return;
      if (g.art.parried > parries) return recover(g, s, "parry", p, true);
    } else {
      // Crossing both cords during a roll cannot cause a second hit.
      for (const line of a.tracks) line.spent = true;
      wound(g, s, p, "spell", time);
    }
    if (running(s) && !g.result) signal(g, s, "strike", p, t.side);
  }
  function sample(a, b, t) {
    return {
      x: mix(a.x, b.x, t),
      z: mix(a.z, b.z, t),
      angle: (a.angle || 0) + t * wrap((b.angle || 0) - (a.angle || 0)),
      board: t < 1 ? a.board : b.board,
    };
  }
  function lock(g, s, f, foot) {
    f.locked = true;
    const a = s.action;
    f.link = !a.frayed && sightline(a, foot) && dist(f, a.anvil) <= a.anvil.r + 1e-7;
    signal(g, s, f.link ? "link" : "lock", f, f.slot);
  }
  function fallHit(a, f, at) {
    const map = plans.get(a);
    return (
      dist(f, at) <= f.r + P.knightRadius &&
      sightline(a, at) &&
      (!map || alleys().clear(map, f, at, 0.041))
    );
  }
  function drops(g, s, before, now, from, to, clock) {
    const a = s.action;
    for (const f of a.falls) {
      if (f.spent || now < f.track - 1e-9) continue;
      if (!f.locked) {
        const end = min(now, f.lock);
        const foot = sample(from, to, cap((end - before) / (now - before)));
        const target = mark(a, foot);
        f.x = target.x;
        f.z = target.z;
        if (now >= f.lock - 1e-9) lock(g, s, f, foot);
      }
      if (now < f.land - 1e-9) continue;
      f.spent = true;
      signal(g, s, "land", { ...f, y: 0.15 }, f.slot);
      const at = sample(from, to, cap((f.land - before) / (now - before)));
      if (fallHit(a, f, at)) wound(g, s, f, "spell", clock - (now - f.land));
      if (!running(s) || g.result) return;
      if (f.link) return recover(g, s, "brake", a.anvil, true);
    }
  }
  // The tangent of a full-length ray can be hidden behind a house. A
  // corner may then reveal the cord and the runner in the same slow tick.
  // Retry at each exact change of sight, rather than once on the next frame.
  function moonContact(a, t, u, v, from, to) {
    const hit = Edges.trace(t, u, v, from, to, P.knightRadius);
    const map = plans.get(a);
    if (!hit) return null;
    if (!map) return dist(a, hit.p) <= roadEnd(a, heading(a, hit.p), 0.041) ? hit : null;
    const clear = (h) => sightline(a, h.p, 0.041) && sightline(a, sample(from, to, h.k));
    if (clear(hit)) return hit;
    // A lamp cord is a finite segment against stone. Its tip slides along
    // one wall between successive bearings to corners. A runner can brush
    // that tip even while their projection onto the full ray is indoors.
    const changes = [hit.k, 1];
    const dx = to.x - from.x,
      dz = to.z - from.z;
    const checkpoint = (k) => {
      if (k > hit.k && k < 1) changes.push(k);
    };
    function corner(x, z) {
      const theta = wrap(atan2(x, z) - t.angle);
      checkpoint((t.first + ((t.last - t.first) * theta) / t.arc - u) / (v - u));
    }
    const limit = alleys().bounds;
    for (const d of [-1, 1])
      for (const e of [-1, 1]) {
        corner(d * (limit.x - 0.041) - a.x, e * (limit.z - 0.041) - a.z);
        for (const w of map.walls) {
          corner(w.x - a.x + (w.r + 0.041) * d, w.z - a.z + (w.r + 0.041) * e);
          const rx = w.x - a.x + (w.r + 0.119) * d,
            rz = w.z - a.z + (w.r + 0.119) * e;
          const den = dx * rz - dz * rx;
          if (abs(den) > 1e-10) checkpoint(((from.z - a.z) * rx - (from.x - a.x) * rz) / den);
        }
      }
    const radius = P.knightRadius + t.width;
    const at = (k) => {
      const time = mix(u, v, k),
        line = segment(a, t, time);
      const h = sample(from, to, k),
        p = Edges.closest(line, h.x, h.z);
      return { k, u: time, line, h, p, angle: heading(p, h) };
    };
    const touches = (q) => q.p.d <= radius + 0.00001 && sightline(a, q.h);
    // On a single wall the endpoint moves monotonically. Its travel
    // plus the runner's travel bounds every change in separation.
    function search(l, r) {
      if (touches(l)) return l;
      const tip = hypot(l.line.xx - r.line.xx, l.line.zz - r.line.zz);
      const reach = dist(l.h, r.h) + max(tip, dist(l.line, r.line));
      if (max(l.p.d, r.p.d) > radius + reach + 0.00001 || r.k - l.k < 1e-8) return null;
      const m = at((l.k + r.k) * 0.5);
      return search(l, m) || search(m, r);
    }
    changes.sort((a, b) => a - b);
    for (let i = 1; i < changes.length; i++) {
      const lo = changes[i - 1],
        hi = changes[i];
      if (hi - lo < 1e-10 || !sightline(a, sample(from, to, (hi + lo) * 0.5))) continue;
      const inset = min((hi - lo) / 3, 1e-7);
      const candidate = search(at(lo + inset), at(hi - inset));
      if (candidate) return candidate;
    }
    return null;
  }
  function cut(g, s, before, now, from, to, clock) {
    const a = s.action;
    const u = (before - a.tell) / a.span,
      v = (now - a.tell) / a.span;
    // Either of the two cords may reach a dashing target first.
    /** @type {{t:ReturnType<typeof track>,hit:NonNullable<ReturnType<typeof moonContact>>}|null} */
    let moon = null;
    if (a.id === 2)
      for (const t of a.tracks) {
        if (t.spent) continue;
        const hit = moonContact(a, t, u, v, from, to);
        if (hit && (!moon || hit.k < moon.hit.k)) moon = { t, hit };
      }
    for (const t of a.tracks) {
      if (t.spent || v < t.first || u > t.last) continue;
      if (a.id === 0 && t.first > 0 && !a.second) {
        signal(g, s, "second");
        a.second = true;
      }
      const hit =
        a.id === 2
          ? moon && moon.t === t
            ? moon.hit
            : null
          : Edges.trace(t, u, v, from, to, P.knightRadius, false, g);
      if (hit) {
        const tail = (now - before) * (1 - hit.k);
        const finish = s.clock;
        a.at = cap(hit.u);
        s.clock = finish - tail;
        a.elapsed = s.age = now - tail;
        strike(g, s, t, hit, clock - tail);
        s.clock = finish;
        if (!running(s) || g.result) {
          if (s.phase === "recover") s.age = tail;
          return;
        }
        a.elapsed = s.age = now;
      }
      if (v >= t.last - 1e-9) t.spent = true;
    }
    a.at = cap(v);
  }
  function advance(g, s, dt, from, to, clock) {
    const a = s.action;
    const start = s.age;
    const end = min(a.tell + a.span, start + dt);
    s.age = end;
    a.elapsed = end;
    a.prep = cap(end / a.tell);
    a.at = cap((end - a.tell) / a.span);
    if (s.phase === "tell" && end >= a.tell - 1e-9) {
      s.phase = "move";
      if (a.id !== 1) signal(g, s, "release");
    }
    if (a.id === 1) drops(g, s, start, end, from, to, clock);
    else if (s.phase === "move") cut(g, s, start, end, from, to, clock);
    if (!running(s) || g.result) return;
    if (end >= a.tell + a.span - 1e-9) recover(g, s, "rest");
  }
  function next(s) {
    // With all six lamps out the loose shears still move under gravity.
    return s.count === 3 ? 0 : s.order % 3;
  }
  function approach(g, s, dt) {
    const e = s.owner;
    const p = heading(e, g.h);
    e.angle += cap(wrap(p - e.angle), -5.74 * dt, 5.74 * dt);
    const d = dist(e, g.h);
    const n = min(2.72 * dt, max(0, d - 2.387));
    // Only the middle strip supports the weight of the overhead rail.
    // The long arms can threaten the kerb without hiding the body in a wall.
    const x = cap(e.x + sin(p) * n, -1.016, 1.016);
    const z = cap(e.z + cos(p) * n, -5.671, 2.953);
    const length = hypot(x - e.x, z - e.z);
    e.x = x;
    e.z = z;
    e.walk += length;
    s.pace = mix(s.pace, length / (dt * 2.72), 1 - Math.exp(-13 * dt));
    s.age += dt;
    if (s.age < s.wait - 1e-9) return;
    let id = next(s);
    if (id === 0 && dist(e, g.h) > 3.096) {
      if (s.age < 1.473 - 1e-9) {
        s.wait = 1.473;
        return;
      }
      if (s.count < 3) id = 1;
    }
    s.order = id + 1;
    s.beat++;
    prepare(g, s, id);
  }
  function step(g, e, dt, prior = /** @type {any} */ (null)) {
    const s = read(e);
    if (
      !s ||
      g.vigil?.strings !== s ||
      g.result ||
      !(e.hp > 0) ||
      e.stun > 0 ||
      g.intro > 0 ||
      !(dt > 0) ||
      !Number.isFinite(dt)
    )
      return;
    // Advance exactly to phase boundaries. A single slow tick can
    // include the last sample of a warning and the first blade contact.
    const h = g.h,
      start = prior ?? h;
    let elapsed = 0;
    while (dt - elapsed > 1e-9 && !g.result && e.hp > 0) {
      let left = dt - elapsed;
      if (running(s)) {
        const a = s.action;
        let until = a.tell + a.span;
        if (s.age < a.tell - 1e-9) until = a.tell;
        for (const f of a.falls) {
          if (!f.locked && s.age < f.lock - 1e-9) until = min(until, f.lock);
          if (!f.spent && s.age < f.land - 1e-9) until = min(until, f.land);
        }
        for (const t of a.tracks) {
          const begin = a.tell + t.first * a.span;
          if (s.age < begin - 1e-9) until = min(until, begin);
        }
        left = min(left, until - s.age);
      } else if (s.phase === "recover") {
        left = min(left, s.rest - s.age);
        if (s.reason === "fallen" && s.age < dropDuration - 1e-9) left = min(left, dropDuration - s.age);
      } else if (s.phase === "hover") {
        left = min(left, max(1e-8, s.wait - s.age));
      } else return;
      s.clock += left;
      if (s.phase !== "hover") s.pace *= Math.exp(-13 * left);
      if (s.phase === "hover") approach(g, s, left);
      else if (s.phase === "recover") {
        const before = s.age;
        s.age += left;
        if (s.reason === "fallen" && before < dropDuration - 1e-9 && s.age >= dropDuration - 1e-9)
          signal(g, s, "ground", world(e, 0, -1.153, 0.163));
        s.stumble = s.reason === "rest" ? 0 : 1 - ease(s.age / s.rest);
        if (s.age >= s.rest - 1e-9) {
          s.phase = "hover";
          s.age = 0;
          s.wait = s.count === 3 ? 0.914 : 0.576;
          s.action = null;
          s.reason = "";
          s.stumble = 0;
        }
      } else {
        const a = elapsed === 0 ? start : sample(start, h, elapsed / dt);
        const b = elapsed + left >= dt - 1e-9 ? h : sample(start, h, (elapsed + left) / dt);
        // The roll and tap windows use world time, even when a lamp
        // or the second blade splits the simulation step into pieces.
        advance(g, s, left, a, b, g.time - dt + elapsed + left);
      }
      elapsed += left;
    }
  }
  return {
    name,
    dropDuration,
    moves,
    spindle,
    hub,
    road,
    read,
    spawn,
    step,
    contact,
    damage,
    hint,
    parry,
    running,
    broken,
    released,
    exposed,
    world,
    local,
    roadEnd,
    moonContact,
    fallHit,
    segment,
    prepare,
  };
})();
if (typeof module !== "undefined") module.exports = FrostMarionette;
