"use strict";
// Each paired oath opens a voluntary fight in its own clearing. The hunt,
// including all charges and locks, lasts only for the current expedition.
const FrostSpoor = (() => {
  const R = typeof module !== "undefined" ? require("./reach") : FrostReach;
  const Storm = typeof module !== "undefined" ? require("./storm") : FrostStorm;
  const O = () => (typeof module !== "undefined" ? require("./outlands") : FrostOutlands);
  const { PI, sin, cos, abs, hypot, min, max, atan2, round } = Math;
  const lairs = [
    {
      name: "暮角·苔原狼王",
      move: "荆棘交剪",
      hint: "侧移躲开两道交叉棘痕",
      hp: 691,
      toughness: 273,
      damage: 18,
    },
    {
      name: "烬壳·铸心蛛母",
      move: "双重熔环",
      hint: "离开内圈，爆裂后再贴近",
      hp: 758,
      toughness: 304,
      damage: 21,
    },
    {
      name: "霜翎·月冕夜枭",
      move: "月冕轮羽",
      hint: "穿过轮换的羽隙，或贴近圆心",
      hp: 721,
      toughness: 264,
      damage: 20,
    },
  ].map((q, id) =>
    Object.freeze({ ...q, ...R.clearings[id], id, creature: id + 1, reach: 5, escape: Storm.arena })
  );
  const unlocked = (s, id) => !!s?.range && s.range.stars?.[id] === 0 && O().ward(s, id) === 2;
  const marked = (s, id) => unlocked(s, id) || Storm.unlocked(s, id);
  function begin(g, id, rank = 0) {
    const r = g?.range,
      l = Number.isInteger(id) && lairs[id];
    if (
      !l ||
      !r ||
      g.town ||
      g.result ||
      r.spoor ||
      r.rescue ||
      r.anger ||
      r.skiff ||
      r.pitch ||
      !(g.h.hp > 0) ||
      !(rank === 0 ? unlocked(g.s, id) : Storm.available(g.s, id, rank)) ||
      !(R.gap(g.h, l) <= l.reach) ||
      g.enemies.some(O().active)
    )
      return null;
    // Leave room to read the first warning, even when standing on the mark.
    const d = R.gap(g.h, l),
      facing = d < 0.001 ? 1.13 + id : atan2(g.h.x - l.x, g.h.z - l.z);
    const offset = max(0, 4.23 - d);
    const x = l.x - offset * sin(facing),
      z = l.z - offset * cos(facing);
    if (!R.free(x, z, 0.81) || !R.clear(g.h, { x, z })) return null;
    O().off(g, false);
    g.direction(0, 0, true);
    const tier = rank ? Storm.stats(l, rank) : null;
    const hp = tier?.hp ?? round(l.hp * (1 + min(42, max(0, g.s.level - 1)) * 0.129));
    const foe = {
      x,
      z,
      baseX: x,
      baseZ: z,
      angle: facing,
      kind: 0,
      elite: 1,
      creature: l.creature,
      toughness: tier?.toughness ?? l.toughness,
      legend: id,
      max: hp,
      hp,
      turn: 0,
      cool: 1.52,
      flash: 0,
      walk: 0,
      swing: 0,
      stun: 0,
      awake: true,
    };
    const state = {
      id,
      foe,
      age: 0,
      next: 0.91,
      round: 0,
      second: false,
      cast: null,
      traced: 0,
      ribbon: null,
      leaving: false,
      storm: tier ? Storm.create(g, l, rank) : null,
      previous: R.point(g.h.x, g.h.z),
    };
    r.spoor = state;
    r.anger = true;
    r.calm = 0;
    r.banner = 1.41;
    r.name = rank ? "风暴试炼 · " + Storm.levels[rank] + "　蓝圈跟随，金圈锁定" : l.name;
    g.enemies.push(foe);
    return state;
  }
  function end(g, s, won) {
    const e = s.foe,
      r = g.range;
    r.spoor = null;
    s.cast = e.wind = e.hunt = e.landingBite = null;
    e.awake = false;
    // Keep a fallen unit available to the ordinary death/loot path. A
    // dismissed guardian instead vanishes without a simulated killing blow.
    if (!won) g.enemies = g.enemies.filter((p) => p !== e);
    if (g.lock === e) g.lock = g.target = null;
    if (g.target === e) g.target = null;
    if (g.sight === e) g.sight = null;
    if (g.relic?.marked === e) {
      g.relic.marked = g.relic.pending = null;
      g.relic.timer = 0;
    }
    g.shots = g.shots.filter((p) => p.owner !== e);
    g.danger = g.danger.filter((p) => p.owner !== e);
    r.anger = g.enemies.some(O().active) || g.danger.some((p) => R.gap(p, g.h) < 8);
    r.calm = 0;
    if (!won && !r.rescue) {
      r.name = "已离开守护地 · 可再次应战";
      r.banner = 2.5;
    }
  }
  function valid(g, s) {
    return (
      !g.result &&
      !g.range.rescue &&
      g.h.hp > 0 &&
      R.gap(g.h, lairs[s.id]) <= lairs[s.id].escape &&
      g.enemies.includes(s.foe) &&
      s.foe.legend === s.id &&
      (s.storm ? Storm.available(g.s, s.id, s.storm.rank) : g.s.range.stars[s.id] === 0)
    );
  }
  function fallen(g, e) {
    const s = g?.range?.spoor;
    if (!s || e !== s.foe || !Number.isFinite(e.hp) || e.hp > 0) return false;
    const won = valid(g, s) && (s.storm || unlocked(g.s, s.id));
    end(g, s, won);
    return !!won;
  }
  function tick(g, dt) {
    const s = g.range?.spoor;
    if (!s) return;
    if (!valid(g, s) || s.foe.hp <= 0) return end(g, s, false);
    s.age += dt;
    if (s.storm) {
      Storm.advance(g, s, dt);
      if (g.range?.spoor !== s || g.range.rescue) return;
    }
    const l = lairs[s.id],
      edge = R.gap(g.h, l);
    if (!s.leaving && edge > l.escape - 1.54) {
      s.leaving = true;
      g.range.name = "即将离开守护地";
      g.range.banner = 1.35;
    } else if (edge < l.escape - 2.52) s.leaving = false;
  }

  // A zone has a frozen origin and bearing. Its edge is shared by the
  // warning, the rising teeth at release and the actual contact query.
  function shape(p, angle, time, inner, outer, span, scar = false) {
    return { x: p.x, z: p.z, angle, time, inner, outer, span, scar };
  }
  function location(p, u, v) {
    const d = p.inner + (p.outer - p.inner) * v,
      arm = (2 * u - 1) * p.span;
    const yaw = p.scar ? p.angle : p.angle + arm;
    const lateral = p.scar ? arm : 0;
    return { x: p.x + sin(yaw) * d + cos(yaw) * lateral, z: p.z + cos(yaw) * d - sin(yaw) * lateral };
  }
  function covers(p, point) {
    const x = point.x - p.x,
      z = point.z - p.z;
    const f = x * sin(p.angle) + z * cos(p.angle),
      side = x * cos(p.angle) - z * sin(p.angle);
    const d = p.scar ? f : hypot(x, z);
    return (
      d >= p.inner - 1e-6 && d <= p.outer + 1e-6 && abs(p.scar ? side : atan2(side, f)) <= p.span + 1e-6
    );
  }
  function warning(g, s) {
    const e = s.foe,
      h = g.h,
      id = s.id,
      l = lairs[id];
    const angle = e.angle;
    e.pivoting.rate = 0;
    const zones = [];
    const width = s.second ? 0.823 : 0.738;
    if (id === 0) {
      // The cross remembers where the traveller stood when the wolf
      // called. The second cut swaps sides on the next call.
      const turn = (s.round % 2 ? 1 : -1) * 0.715;
      zones.push(shape(h, angle + turn, 1.16, -3.8, 3.8, width, true));
      zones.push(shape(h, angle - turn, 1.82, -3.8, 3.8, width, true));
    } else if (id === 1) {
      zones.push(shape(e, 0, 1.26, 0, 2.98, PI));
      zones.push(shape(e, 0, 2.23, 3.03, s.second ? 6.49 : 5.88, PI));
    } else {
      for (let pass = 0; pass < 2; pass++)
        for (let k = 0; k < 3; k++) {
          zones.push(
            shape(
              e,
              angle + ((2 * k + pass) * PI) / 3,
              1.31 + pass * 1.08,
              1.32,
              7.53,
              s.second ? 0.491 : 0.432
            )
          );
        }
    }
    s.cast = {
      id,
      angle,
      age: 0,
      zones,
      hit: false,
      traced: 0,
      first: zones[0].time,
      last: zones[zones.length - 1].time,
    };
    s.round++;
    e.turn++;
    g.range.name = l.move + " · " + l.hint;
    g.range.banner = 1.86;
  }
  // A double strike can be answered by going back over the *spent* first
  // pattern. The opposing scar must be subtracted, especially at the centre
  // of the wolf's cross. Feathers and the hollow second ring never overlap.
  const pursuit = 1.92;
  function safeInk(c, at) {
    let first = false;
    for (const p of c.zones) {
      if (!covers(p, at)) continue;
      if (p.time === c.last) return false;
      first = true;
    }
    return first;
  }
  const signing = (c) => !!c && !c.hit && !c.traced && c.age >= c.first && c.age < c.last;
  function cue(s, h) {
    const r = s.ribbon, c = s.cast;
    if (r?.hit != null && s.age < r.hit + 1.08) return s.storm ? "追斩成功 · 可选两种锻法" : "追斩成功 · 保底稀有";
    if (r && r.hit == null && s.foe.opening > 0 && s.foe.turned) {
      return "踏印 · 追斩 " + (ceilTenths(s.foe.opening)) + " 秒";
    }
    if (signing(c)) return "踏回金纹 " + ceilTenths(c.last - c.age) + " 秒";
    return "";
  }
  const ceilTenths = t => (Math.ceil(t * 10) / 10).toFixed(1);
  // Sample only the portion of this movement strictly between contacts.
  // Long sprint steps may cross a thin feather without ending on it.
  function trace(g, s, c, age, from) {
    if (c.hit || c.traced || c.age <= c.first || age >= c.last) return;
    const dt = c.age - age;
    if (!(dt > 0)) return;
    const a = max(age, c.first), b = min(c.age, c.last - 1e-8);
    if (a >= b) return;
    const dx = g.h.x - from.x, dz = g.h.z - from.z;
    const len = hypot(dx,dz) * (b - a) / dt;
    const steps = min(32, max(1, Math.ceil(len / .038)));
    for(let i=1; i<=steps; i++) {
      const time = a + (b-a) * i / steps;
      const t = (time - age) / dt;
      const at = { x: from.x + t * dx, z: from.z + t * dz };
      if (!safeInk(c, at) || !g.clearSight(s.foe, at)) continue;
      const e = s.foe;
      c.traced = time;
      s.ribbon = { ...at, at: s.age - (c.age - time), hit: null };
      e.opening = pursuit - (c.age-time);
      e.turned = true;
      g.tally.openings++;
      g.emit("opening", e);
      g.emit("inkStep", { ...at, id: s.id });
      return;
    }
  }
  // Called from the normal damage path after it consumed this opening.
  // Neither a damage-over-time tick nor an allied arrow qualifies.
  function pursue(g, e) {
    const s = g.range?.spoor;
    if (!s || s.foe !== e) return;
    const r = s.ribbon;
    if (!r || r.hit != null || s.age - r.at > pursuit + .05) return;
    r.hit = s.age;
    r.hitX=e.x;
    r.hitZ=e.z;
    s.traced++;
    g.emit("inkCut", { x: e.x, z: e.z, id: s.id });
  }
  function recover(s, interrupted) {
    s.cast = null;
    s.next = interrupted ? 4.62 : 5.93;
    s.foe.cool = interrupted ? 1.08 : 0.81;
  }
  function release(g, s, dt, prior) {
    const c = s.cast,
      e = s.foe,
      h = g.h;
    const age = c.age;
    c.age += dt;
    if (age >= c.first) trace(g, s, c, age, prior ?? s.previous);
    for (const p of c.zones) {
      if (!(age < p.time && p.time <= c.age)) continue;
      e.swing = 0.293;
      if (c.hit) continue;
      // Sample the crossing instant, including the last partial step of a
      // sprint. All the cuts in one volley can claim only one contact.
      const a = prior ?? s.previous;
      const t = (p.time - age) / dt;
      const at = { x: a.x + (h.x - a.x) * t, z: a.z + (h.z - a.z) * t };
      if (!covers(p, at) || !g.clearSight(e, at)) continue;
      c.hit = true;
      const power = lairs[s.id].damage * (s.storm?.power ?? 1 + 0.013 * min(24, max(0, g.s.level - 1)));
      g.hurt(round(power), e, s.id === 0 ? "claw" : "spell", e, g.time - (c.age - p.time));
      // Perfect guards can kill the owner in the same call stack.
      if (g.range?.spoor !== s || e.hp <= 0 || g.range.rescue) return;
      if (e.stun > 0) return recover(s, true);
    }
    if (age < c.first && c.age >= c.first && !c.hit) {
      g.emit("inkWake", { x: c.zones[0].x, z: c.zones[0].z, id: s.id });
      trace(g, s, c, age, prior ?? s.previous);
    }
    if (c.age >= c.last + 0.41) recover(s, false);
  }
  function patrol(g, e, dt, prior) {
    const s = g.range?.spoor;
    if (!s || s.foe !== e) return true;
    if (!valid(g, s) || e.hp <= 0) {
      end(g, s, false);
      return true;
    }
    if (s.cast) {
      if (e.stun > 0 || e.staggered > 0) {
        recover(s, true);
        g.emit("disrupt", e);
      } else release(g, s, dt, prior);
      s.previous.x = g.h.x;
      s.previous.z = g.h.z;
      return true;
    }
    if (e.stun > 0 || e.hunt || e.wind || e.landingBite) {
      // The opening delay starts on summoning. A frozen guardian can
      // prepare, but must thaw before showing its full warning.
      if (!s.round) s.next = max(0, s.next - dt);
      return false;
    }
    // Under half life each guardian calls once more, without cancelling
    // an existing strike, its recovery or a successful posture break.
    if (!s.second && s.round > 0 && e.hp < 0.49 * e.max) {
      s.second = true;
      s.next = min(s.next, 0.48);
    }
    s.next -= dt;
    const l = lairs[s.id];
    if (R.gap(e, l) > 8.34 || !g.clearSight(e, g.h)) {
      // A cliff or tree at the rim cannot pin a guardian there forever.
      O().moveSentry(g, e, l.x - e.x, l.z - e.z, 2.54, dt);
      return true;
    }
    if (s.next <= 0 && e.swing <= 0 && !(e.staggered > 0) && R.gap(e, g.h) < [7.6, 5.56, 7.28][s.id]) {
      // A flanking player can buy a beat. Once the guardian plants its
      // feet the etched pattern and the weapon use the same locked angle.
      const aim = atan2(g.h.x - e.x, g.h.z - e.z);
      if (abs(O().face(e, aim, dt)) > 0.076) return true;
      warning(g, s);
      s.previous.x = g.h.x;
      s.previous.z = g.h.z;
      return true;
    }
    return false;
  }
  return { lairs, unlocked, marked, begin, patrol, tick, fallen, covers, location, safeInk, signing, cue, pursue, pursuit };
})();
if (typeof module !== "undefined") module.exports = FrostSpoor;
