"use strict";
// The stolen streamers live for one mainland wave. The two trapped
// lines, travelling eye and footrace have no damage volume. The same
// paths are sampled by the scene and the sub-frame contact tests.
const FrostStreamer = (() => {
  const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const Ray = typeof module !== "undefined" ? require("./trajectory") : FrostTrajectory;
  const Face = typeof module !== "undefined" ? require("./guardface") : FrostGuardFace;
  const Brace = typeof module !== "undefined" ? require("./brace") : FrostBrace;
  const Wild = typeof module !== "undefined" ? require("./wild") : FrostWild;
  const R = typeof module !== "undefined" ? require("./regalia") : FrostRegalia;
  const { min, max, abs, sin, cos, atan2, hypot, PI } = Math;
  const clamp = (v, lo = 0, hi = 1) => min(hi, max(lo, v));
  const gap = (a, b) => hypot(b.x - a.x, b.z - a.z);
  const heading = (a, b) => atan2(b.x - a.x, b.z - a.z);
  const at = (p, a, d) => ({ x: p.x + sin(a) * d, z: p.z + cos(a) * d });
  const mix = (a, b, t) => ({ x: a.x + t * (b.x - a.x), z: a.z + t * (b.z - a.z) });
  const plain = (p) => ({ x: p.x, z: p.z });
  const centre = { x: 0, z: 0 };
  const limit = (p, radius) => mix(centre, p, min(1, radius / max(0.01, hypot(p.x, p.z))));
  const guarding = (g) => g.art.guard > 0 && !(g.art.press?.stroke >= 0);
  const dropRadius = (s) => (s.hard ? 1.33 : 1.64);
  const seize = 1.04,
    exposed = 1.56;
  const kinds = [
    ["cord", "wolf", "crown"],
    ["flank", "shuttle", "crown"],
    ["twins", "race", "crown"],
  ];
  const names = {
    cord: "飞缨横索",
    wolf: "猎狼衔缨",
    flank: "铜翼暗扣",
    shuttle: "往复金梭",
    twins: "银金双缨",
    race: "逐风旋舞",
    crown: "夺王缨",
  };
  const briefs = [
    [
      "疾步穿过青索，或在滑动的旗缨旁架挡。",
      "猎狼伏低时用技能命中，或正面平架挡住扑咬。",
      "架反回旋的荆轮，或疾步绕到首领背后出手。",
    ],
    [
      "站到旗卫脚下的亮侧，亲自命中旗卫。",
      "金梭沿金线往返。迎着飞梭架挡或逆向疾步。",
      "从亮侧击破阀门，或疾步绕到首领背后出手。",
    ],
    [
      "先用法术命中银缨守卫，再用武器命中金缨守卫。",
      "跟上回旋的旗缨，沿地面箭头的方向奔跑。",
      "穿过破镜缺口，或疾步绕到首领背后出手。",
    ],
  ];
  const spells = new Set(["frost", "meteor", "chain"]);
  const arts = new Set(["art", "flurry", "salvo", "collapse", "bash"]);
  const weapon = new Set(["blade", "arrow", "spark", "cross", "riposte", ...arts]);

  function current(g) {
    const s = g.moot?.stage;
    return s && s.zone === g.zone && s.wave === g.wave && s.zone === g.moot.zone ? s : null;
  }
  function live(g, s) {
    return s && !s.won && !g.moot.score[s.wave - 1] && !g.result && !g.town && g.h.hp > 0;
  }
  function mountLine(s, a, b) {
    s.a = a;
    s.b = b;
    s.length = gap(a, b);
    s.angle = heading(a, b);
  }
  function arm(g, s) {
    const troop = g.enemies.filter((e) => e.hp > 0 && !e.creature && e.kind === 0);
    const mage = g.enemies.find((e) => e.hp > 0 && !e.creature && e.kind === 1);
    if (s.kind === "cord") {
      // The infantry and caster plant stakes ahead of their initial
      // positions. Killing either of them leaves the full rope in play.
      const left = troop.at(-1) || { x: -6.5, z: -2 };
      const right = mage || { x: 3, z: -5.5 };
      const place = (u) => limit({ x: u.x * s.side, z: u.z + 2.45 }, 9.6);
      mountLine(s, place(left), place(right));
      s.radius = s.hard ? 1.03 : 1.31;
    } else if (s.kind === "wolf") {
      s.owner = g.enemies.find((e) => e.creature === 1);
    } else if (s.kind === "flank") {
      // Keep the shield specialist free. At higher ranks the beast
      // replaces the middle soldier, never the entire front rank.
      s.owner = troop.find((e) => !e.buckler && abs(e.x) < 1) || troop.at(-1);
      s.arc = s.hard ? 0.956 : 1.144;
    } else if (s.kind === "shuttle") {
      // Pick a chord through the knight's arrival position. Leave room
      // to intercept even when the previous wave ended against the rail.
      const eye = limit(g.h, 8.26);
      const driver = g.enemies.find((e) => e.creature === 2) || mage || centre;
      let angle = heading(eye, driver);
      const room = (a) => Ray.ray(g, eye, a, 7.21) - 0.33;
      if (room(angle) < 4.7) angle += PI;
      const a = at(eye, angle, min(6.18, room(angle)));
      const b = at(eye, angle + PI, min(4.37, room(angle + PI)));
      mountLine(s, a, b);
      s.tell = s.hard ? 1.02 : 1.31;
      s.travel = s.length / (s.hard ? 6.57 : 5.47);
      s.half = s.tell + s.travel;
      s.board = Ray.snap(g);
    } else if (s.kind === "twins") {
      // Two *different* bodies carry the ends. A wide slash, a single
      // chain spell, a pet or burning armour cannot cut both seals.
      const casters = g.enemies.filter((e) => e.hp > 0 && !e.creature && e.kind === 1);
      if (s.side < 0) casters.reverse();
      s.silver = s.owner = casters[0] || troop[0];
      s.gold = casters[1] || troop.at(-1);
      s.next = false;
      s.until = 0;
      s.window = s.hard ? 4.3 : 6.5;
    } else if (s.kind === "race") {
      // The turntable is offset toward the previous fight. Both rails
      // and the catch-up space lie inside the ordinary arena.
      s.center = limit(mix(centre, g.h, 0.54), 4.83);
      s.radius = 3.47;
      s.speed = s.side * (s.hard ? 1.092 : 0.91);
      s.angle = heading(s.center, g.h) - s.speed * 0.68;
      s.arc = s.hard ? 0.55 : 0.68;
      s.width = s.hard ? 1.06 : 1.32;
      s.goal = s.hard ? 3.93 : 3.13;
      s.run = 0;
      s.grace = 0;
    } else {
      s.owner = g.enemies.find((e) => e.kind === 2);
      s.parried = g.art.parried;
      s.arc = s.hard ? 1.053 : 1.279;
    }
  }
  function deploy(g) {
    const m = g.moot;
    const kind = kinds[g.zone]?.[g.wave - 1];
    if (!m || m.zone !== g.zone || !kind || g.result || g.town) return;
    if (current(g)) return;
    // Alternate hands on a repeat clear without advancing the loot
    // generator. The initial plan never depends on the equipped weapon.
    const turn = (g.s.wins[g.zone] + g.rank + m.standard) % 2;
    const s = (m.stage = {
      kind,
      zone: g.zone,
      wave: g.wave,
      side: turn ? 1 : -1,
      hard: m.hard,
      age: 0,
      dashed: -10,
      won: !!m.score[g.wave - 1],
      drop: null,
    });
    arm(g, s);
  }
  // No new blow, damage roll, drop or death. A stagger cancels a
  // pending wind-up via the normal AI, including a live field order.
  // Projectiles already in the air and committed boss moves continue.
  function take(g, s, p) {
    if (!live(g, s)) return;
    s.won = g.moot.score[s.wave - 1] = true;
    s.at = g.time;
    const struck = [];
    for (const e of g.enemies) {
      if (e.hp <= 0 || e.shield || e.anchor) continue;
      if (e.kind === 2) {
        if (!(e.opening > 0)) g.tally.openings++;
        e.opening = max(e.opening || 0, exposed);
        if (!e.wind && !R.running(R.read(e))) e.cool = max(e.cool, exposed);
      } else {
        if (e !== s.owner && gap(g.h, e) > 5.43 && gap(p, e) > 4.18) continue;
        e.stun = max(e.stun, seize);
        // The torso solver measures time from a 0.51s reaction clip.
        e.staggered = max(e.staggered || 0, 0.51);
        e.cool = max(e.cool, 0.91);
        if (e.hunt) Wild.interrupt(g, e);
      }
      const a = heading(p, e);
      P.kick(e, a, 1.08, sin(a - e.angle) * 0.43, -0.374, P.profile(g, e)[1]);
      struck.push(plain(e));
    }
    s.disrupted = struck.length > 0;
    g.emit("streamer", { ...plain(p), zone: s.zone, wave: s.wave, kind: s.kind, struck });
  }
  function fallen(s) {
    if (!s.drop && s.owner && s.owner.hp <= 0 && s.kind !== "crown")
      s.drop = { ...limit(s.owner, 10.13), at: s.age };
  }
  function pass(g, s, p) {
    if (s.kind !== "twins" || s.next) return take(g, s, p);
    s.next = true;
    s.until = s.age + s.window;
    s.owner = s.gold;
    s.drop = null;
    fallen(s);
  }
  function wing(s) {
    const a = s.owner.angle;
    return s.kind === "crown" ? a + PI : a + s.side * 1.913;
  }
  const inside = (s, h) => cos(heading(s.owner, h) - wing(s)) >= cos(s.arc);
  const chase = (s) => s.age - s.dashed < (s.hard ? 1.12 : 1.55);
  // Invoked after the ordinary impact. A lethal deliberate stroke is
  // still valid. Impact may also have cleared a wolf's wind-up already.
  function hit(g, e, n, source, crouching = e.hunt?.time > 0) {
    const s = current(g);
    if (!live(g, s) || !(n > 0) || e !== s.owner || s.drop || !g.enemies.includes(e)) return;
    const physical = weapon.has(source);
    const spell = spells.has(source);
    if (s.kind === "wolf") {
      // A reflected bolt can hit a wolf still recovering from a missed
      // bite. Only a riposte inside the jaw contact is a real catch.
      const catchBite = source === "riposte" && e.landingBite && e.striking?.bite === e.landingBite;
      if ((crouching && (spell || arts.has(source))) || catchBite) return take(g, s, e);
    } else if (s.kind === "flank") {
      if ((physical || spell) && inside(s, g.h)) return take(g, s, e);
    } else if (s.kind === "twins") {
      if (s.next ? physical : spell) return pass(g, s, e);
    } else if (s.kind === "crown") {
      if (
        g.art.parried > s.parried ||
        R.read(e)?.outcome === "break" ||
        ((physical || spell) && chase(s) && inside(s, g.h))
      )
        return take(g, s, e);
    }
    fallen(s);
  }

  // A closed segment with rounded ends. Intersect its two support discs
  // and the rectangle, so a dash with both endpoints outside still cuts.
  function foot(s, p) {
    const along = (p.x - s.a.x) * sin(s.angle) + (p.z - s.a.z) * cos(s.angle);
    return at(s.a, s.angle, clamp(along, 0, s.length));
  }
  function cut(s, a, b) {
    const r = P.knightRadius;
    let first = min(Ray.capsule(a, b, s.a, s.a, r), Ray.capsule(a, b, s.b, s.b, r));
    const x = sin(s.angle),
      z = cos(s.angle);
    const across = (p) => (p.x - s.a.x) * z - (p.z - s.a.z) * x;
    const h = across(a),
      v = across(b) - h;
    const t = abs(h) <= r ? 0 : !v ? Infinity : (Math.sign(h) * r - h) / v;
    if (t >= 0 && t <= 1) {
      const p = mix(a, b, t);
      const d = (p.x - s.a.x) * x + (p.z - s.a.z) * z;
      if (d >= 0 && d <= s.length) first = min(first, t);
    }
    return first <= 1 ? foot(s, mix(a, b, first)) : null;
  }
  function knot(s, t = s.age) {
    const phase = t * (s.hard ? 1.523 : 1.239);
    const u = 0.5 - 0.46 * cos(phase);
    return { ...mix(s.a, s.b, u), u, y: 1.38 - 1.41 * u * (1 - u), drift: sin(phase) };
  }
  // Every pass has a visible pause in the catch. No homing or direction
  // changes between the anvils. One tick may span the instant of release.
  function shuttle(s, t = s.age) {
    const lap = Math.floor(t / s.half);
    const sign = lap % 2 ? -1 : 1;
    const age = t - lap * s.half;
    const u = clamp((age - s.tell) / s.travel);
    return {
      ...mix(s.a, s.b, sign === 1 ? u : 1 - u),
      y: 1.28,
      a: sign === 1 ? s.angle : s.angle + PI,
      u,
      lap,
      wait: max(0, s.tell - age),
    };
  }
  function intercept(g, s, start, dt, dash) {
    const now = Ray.snap(g);
    const before = { ...s.board, ...plain(start) };
    if (now.board && !before.board) before.angle = now.angle;
    s.board = now;
    if (!dash && !guarding(g)) return;
    const old = s.age - dt;
    for (let i = Math.floor(old / s.half); i * s.half < s.age; i++) {
      const open = i * s.half + s.tell;
      const lo = max(old, open),
        hi = min(s.age, open + s.travel);
      if (hi - lo < 1e-9) continue;
      const u = Ray.between(before, now, (lo - old) / dt);
      const v = Ray.between(before, now, (hi - old) / dt);
      const a = shuttle(s, lo),
        b = shuttle(s, hi);
      const angle = a.a + PI;
      const r = s.hard ? 0.267 : 0.361;
      const t = Ray.capsule(a, b, u, v, P.knightRadius + r);
      if (dash) {
        const speed = gap(u, v);
        if (t <= 1 && speed > 0.0001 && cos(heading(u, v) - angle) >= (s.hard ? 0.738 : 0.52))
          return take(g, s, mix(a, b, t));
      } else if (v.board) {
        const span = hi - lo;
        const q = { ...a, vx: (b.x - a.x) / span, vz: (b.z - a.z) / span };
        const stop = Face.flight(g, q, u, span, r, () => a.y, 0, 1, 0, v);
        if (stop) return take(g, s, mix(a, b, stop.fraction));
      } else if (t <= 1 && Brace.covers(g, angle - v.angle)) {
        // Two-handed weapons can still use the normal short guard.
        return take(g, s, mix(a, b, t));
      }
    }
  }
  function gate(s, time = s.age) {
    const angle = s.angle + s.speed * time;
    return { ...at(s.center, angle, s.radius), angle };
  }
  // Integrate only forward travel *inside* the rotating track. Walking
  // against it, being stationary or waiting for another lap earns nothing.
  function race(g, s, start, dt, dash) {
    const dx = g.h.x - start.x,
      dz = g.h.z - start.z;
    const moving = dash || g.move.x || g.move.z || (g.target && !g.lock);
    const steps = clamp(Math.ceil((hypot(dx, dz) + abs(s.speed) * s.radius * dt) / 0.052), 1, 160);
    for (let j = 0; j < steps; j++) {
      const f = (j + 0.5) / steps;
      const h = mix(start, g.h, f);
      const a = heading(s.center, h);
      const turn = s.angle + s.speed * (s.age - dt * (1 - f));
      const along = (dx * cos(a) - dz * sin(a)) * s.side;
      if (
        moving &&
        along > 0 &&
        abs(gap(s.center, h) - s.radius) <= s.width &&
        cos(a - turn) >= cos(s.arc)
      ) {
        s.run += along / steps;
        s.grace = 0.8;
        if (s.run >= s.goal) return take(g, s, h);
      } else {
        s.grace -= dt / steps;
        if (s.grace < 0) s.run = max(0, s.run - (dt * 0.92) / steps);
      }
    }
  }
  function tick(g, dt, start) {
    const s = current(g);
    if (!(dt > 0) || !live(g, s) || !g.enemies.some((e) => e.hp > 0)) return;
    const h = g.h,
      dash = (start.dash ?? h.dash) > 0;
    s.age += dt;
    if (dash) s.dashed = s.age;
    if (s.kind === "twins" && s.next && s.age > s.until) {
      s.next = false;
      s.owner = s.silver;
      s.drop = null;
    }
    fallen(s);
    if (s.drop) {
      if ((dash || guarding(g)) && Ray.capsule(start, h, s.drop, s.drop, dropRadius(s)) <= 1)
        pass(g, s, s.drop);
      return;
    }
    if (s.kind === "cord") {
      const cross = dash && cut(s, start, h);
      if (cross) take(g, s, cross);
      else if (guarding(g)) {
        const a = knot(s, s.age - dt),
          b = knot(s);
        const t = Ray.capsule(start, h, a, b, s.radius);
        if (t <= 1) take(g, s, mix(a, b, t));
      }
    } else if (s.kind === "wolf") {
      if (s.owner?.landingBite?.held) take(g, s, s.owner);
    } else if (s.kind === "shuttle") intercept(g, s, start, dt, dash);
    else if (s.kind === "race") race(g, s, start, dt, dash);
    else if (s.kind === "crown" && s.owner) {
      if (R.read(s.owner)?.outcome === "break" || g.art.parried > s.parried) take(g, s, s.owner);
    }
  }
  function cue(g) {
    const s = current(g);
    if (!s) return { name: "", tip: "", point: null, progress: 0, done: false };
    const h = g.h,
      name = names[s.kind];
    if (s.won) {
      const boss = s.kind === "crown";
      const tip = boss
        ? s.owner.opening > 0
          ? "露出空门，趁势反击"
          : "击败首领"
        : s.disrupted && g.time - s.at < seize
          ? "趁敌人失衡出手"
          : "清场继续会猎";
      return { name: "夺旗", tip, point: null, progress: 1, done: true };
    }
    const hint = (tip, point, progress = 0) => ({
      name,
      tip,
      point: point ? plain(point) : null,
      progress: clamp(progress),
      done: false,
    });
    if (s.drop) return hint("近身架挡或疾步拾缨", s.drop, s.next ? 0.5 : 0);
    if (s.kind === "cord") {
      const near = foot(s, h);
      if (gap(h, knot(s)) <= s.radius) return hint("架挡接缨或疾步穿索", knot(s), 0.88);
      return hint("疾步穿过青索", near, 0.83 - gap(h, near) / 8);
    }
    if (s.kind === "wolf") {
      const q = s.owner?.hunt;
      return hint(
        q?.fired ? "迎着狼扑平架" : q ? "立即用技能或平架挡扑" : "伏低时用技能或架挡狼扑",
        s.owner,
        q ? 1 - q.time / q.max : 0
      );
    }
    if (s.kind === "flank") {
      if (inside(s, h)) return hint("击中挂缨的旗卫", s.owner, 0.8);
      return hint("绕到旗卫亮侧出手", limit(at(s.owner, wing(s), 1.67), 10.4));
    }
    if (s.kind === "shuttle") {
      const p = shuttle(s);
      return hint(
        p.wait > 0 ? "站上金线，朝飞梭架挡" : "迎梭架挡或逆向疾步",
        p,
        p.wait > 0 ? 1 - p.wait / s.tell : 1 - p.u
      );
    }
    if (s.kind === "twins") {
      if (!s.next) return hint("法术命中银缨守卫", s.owner);
      return hint("武器击中金缨 " + max(0.1, s.until - s.age).toFixed(1) + "秒", s.owner, 0.5);
    }
    if (s.kind === "race")
      return hint(
        "顺箭头跟跑 " + max(0.1, s.goal - s.run).toFixed(1) + "米",
        gate(s, s.age + 0.26),
        s.run / s.goal
      );
    const state = R.read(s.owner);
    if (R.active(state)) return hint(state.move.prompt, s.owner);
    if (!chase(s)) return hint("架反或疾步绕后出手", s.owner);
    return hint(inside(s, h) ? "命中首领背部" : "绕到亮侧击中首领", s.owner, 0.66);
  }
  return { deploy, tick, hit, cue, briefs, current, knot, shuttle, gate, wing, inside, chase, dropRadius };
})();
if (typeof module !== "undefined") module.exports = FrostStreamer;
