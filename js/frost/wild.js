"use strict";
// A creature's telegraph is also its attack specification. It locks when the
// animal plants its feet. A freeze or a guard break cancels the whole sequence.
const FrostWild = (() => {
  const pounce = typeof module !== "undefined" ? require("./pounce") : FrostPounce;
  const beasts = [
    {
      name: "荆角猎狼",
      trait: "野兽 · 突进",
      skill: "逐影扑咬",
      tactic: "伏低时横移。或面对猎狼平架迎扑，贴身高架容易漏防。",
      lore: "林中守夜人曾给猎狼戴上黄铜铃环。狼群消失的那个冬天，枝角上长出了发光的青芽。",
      wind: 0.621,
      span: 0.331,
      cool: 1.837,
      reach: 6.61,
      speed: 3.219,
      r: 0.613,
      force: 118,
    },
    {
      name: "铜腹熔蛛",
      trait: "机关 · 震波",
      skill: "过炉震荡",
      tactic: "躲进内圈或疾步穿过向外扩散的熔浪。地面震荡无法架挡。",
      lore: "这批六足搬运机曾在码头挑拣铁矿。岁月封死了排气阀，炉膛的每次呼吸都会掀起热浪。",
      wind: 1.176,
      span: 0.573,
      cool: 2.03,
      reach: 4.318,
      speed: 1.92,
      r: 4.96,
      inner: 1.08,
      force: 146,
    },
    {
      name: "霜冠夜枭",
      trait: "飞禽 · 弹幕",
      skill: "折光飞羽",
      tactic: "展开双翼后向三条直线射出冰羽。靠近时远离中线，贴身举盾可以反弹。",
      lore: "王庭信使留下的银环依然系在爪上。它不再送信，只在飞雪中守着一扇没有人敲响的门。",
      wind: 0.759,
      span: 0.369,
      cool: 2.36,
      reach: 8.52,
      speed: 2.13,
      r: 0.571,
      force: 85,
    },
  ];
  const volley = [-0.391, 0, 0.391];
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  // Each locked combat room is convex. Clip against the same walls as
  // movement before drawing the prediction, including the diagonal corners.
  function ray(g, e, angle, length) {
    const x = Math.sin(angle),
      z = Math.cos(angle);
    let lo = 0,
      hi = length;
    const fits = (d) => g.combatFloor(e.x + x * d, e.z + z * d);
    if (fits(hi)) return hi;
    for (let i = 0; i < 14; i++) {
      const d = (lo + hi) / 2;
      if (fits(d)) lo = d;
      else hi = d;
    }
    return lo;
  }
  function begin(g, e) {
    if (!e.creature || e.stun > 0 || e.hunt || e.landingBite || e.hp <= 0) return false;
    const id = e.creature,
      entry = beasts[id - 1];
    const angle = Math.atan2(g.h.x - e.x, g.h.z - e.z),
      reach = dist(g.h, e);
    const length =
      id === 1 ? ray(g, e, angle, clamp(reach + 0.53, 0.84, entry.reach + 0.49)) : id === 2 ? entry.r : 10.93;
    const coil = id === 1 ? ray(g, e, angle + Math.PI, clamp(2.64 - reach, 0, 1.927)) : 0;
    const low = id === 1 && reach < 2.85;
    const lane = id === 1 ? pounce.lane(g, length + coil, low) : null;
    const flights = id === 3 ? volley.map((a) => ({ a, length: ray(g, e, angle + a, length) })) : [];
    e.hunt = {
      id,
      angle,
      x: e.x - Math.sin(angle) * coil,
      z: e.z - Math.cos(angle) * coil,
      length: length + coil,
      coil,
      low,
      teeth: lane ? ray(g, e, angle, Math.max(0, lane.far - coil)) + coil : length,
      jawStart: lane?.near ?? 0,
      cap: lane?.cap ?? entry.r,
      flights,
      r: lane?.width ?? entry.r,
      inner: entry.inner || 0,
      time: entry.wind,
      max: entry.wind,
      span: entry.span,
      active: 0,
      spent: false,
      fired: false,
    };
    e.knockX = e.knockZ = 0;
    e.angle = angle;
    e.turn++;
    g.emit("prowl", e);
    return true;
  }
  const charge = (p) => clamp(1 - p.time / p.max, 0, 1);
  const progress = (p) => clamp(p.active / p.span, 0, 1);
  const ring = (p) => p.inner + (p.r - p.inner) * progress(p);
  // Straight projectiles (including owl feathers) travel this chord.
  // A wolf uses the four animated paths in FrostPounce.trace instead.
  function swept(start, end, h) {
    const dx = end.x - start.x,
      dz = end.z - start.z;
    const t = clamp(((h.x - start.x) * dx + (h.z - start.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    return Math.hypot(start.x + dx * t - h.x, start.z + dz * t - h.z);
  }
  function interrupt(g, e) {
    if (!e.hunt) return;
    e.hunt = null;
    e.cool = Math.max(e.cool, 0.87);
    e.swing = 0;
    g.emit("disrupt", e);
  }
  function phase(g, e, dt, prior) {
    const whole = dt;
    const p = e.hunt,
      active = p.active;
    if (p.time > 0) {
      const used = Math.min(dt, p.time);
      if (p.coil) {
        // A wolf starting inside the guard backs up during the crouch.
        // The attack lane stays fixed even if its prey circles away.
        const crouch = (t) => {
          const k = clamp((1 - t / p.max) * 1.38, 0, 1);
          return k * k * (3 - 2 * k);
        };
        const retreat = p.coil * (crouch(p.time - used) - crouch(p.time));
        g.moveBy(e, -Math.sin(p.angle) * retreat, -Math.cos(p.angle) * retreat);
      }
      p.time -= used;
      dt -= used;
      if (p.time > 0) return;
    }
    p.active = Math.min(p.span, active + dt);
    if (!p.fired) {
      p.fired = true;
      e.swing = p.span;
      g.emit("pounce", e);
      if (p.id === 3)
        for (const { a, length } of p.flights) g.fire(e, p.angle + a, 5.871, { r: p.r, left: length });
    }
    if (p.id === 1) {
      p.leap = true;
      if (pounce.advance(g, e, p, active, dt, whole, prior, beasts[0].cool)) return;
    } else if (p.id === 2 && !p.spent) {
      const h = dist(g.h, p),
        previous = p.inner + ((p.r - p.inner) * active) / p.span;
      if (h >= p.inner && h <= p.r && h >= previous - 0.236 && h <= ring(p) + 0.236) {
        p.spent = true;
        g.hurt(16, e, "spell");
      }
    }
    if (e.hp <= 0 || e.stun > 0) {
      interrupt(g, e);
      return;
    }
    if (p.active >= p.span) {
      e.hunt = null;
      e.cool = beasts[p.id - 1].cool;
      e.swing = 0.103;
    }
  }
  // The same bearing guides the animal's next stride and the visual
  // windup of an incoming weapon. Only an actual step can move it.
  function gait(e, d) {
    const entry = beasts[e.creature - 1];
    const circle = e.creature !== 2 && d < entry.reach - 0.6;
    const turn = circle ? (e.turn % 2 ? -1 : 1) * (d < (e.creature === 1 ? 2.17 : 4.1) ? 2.16 : 1.313) : 0;
    const speed = e.swing <= 0 && (circle || d > 1.491) ? entry.speed * (circle ? 0.61 : 1) : 0;
    return { turn, speed };
  }
  function closing(g, e, time) {
    if (!e.creature || !e.walk || e.stun > 0 || e.hunt || !(e.cool > 0) || g.intro > 0) return 0;
    const d = dist(g.h, e),
      { turn, speed } = gait(e, d);
    return Math.cos(turn) * speed * Math.min(e.cool, time);
  }
  function step(g, e, dt, prior = /** @type {any} */ (null)) {
    if (e.landingBite) return pounce.settle(e, dt);
    const entry = beasts[e.creature - 1],
      h = g.h;
    if (e.hp <= 0 || e.stun > 0) {
      interrupt(g, e);
      return;
    }
    if (e.hunt) {
      phase(g, e, dt, prior);
      return;
    }
    if (g.intro > 0) return;
    e.cool -= dt;
    const d = dist(h, e),
      a = (e.angle = Math.atan2(h.x - e.x, h.z - e.z));
    if (d <= entry.reach && e.cool <= 0) {
      begin(g, e);
      return;
    }
    const { turn, speed } = gait(e, d);
    const bearing = a + turn;
    if (speed > 0) {
      g.moveBy(e, Math.sin(bearing) * dt * speed, Math.cos(bearing) * dt * speed);
      e.walk += dt * speed * (e.creature === 2 ? 4.11 : 3.71);
    }
    for (const other of g.enemies) {
      if (other === e || other.hp <= 0 || dist(other, e) > 1.39) continue;
      const b = Math.atan2(e.x - other.x, e.z - other.z);
      g.moveBy(e, Math.sin(b) * dt * 1.6, Math.cos(b) * dt * 1.6);
    }
  }
  function demo(id, time) {
    const b = beasts[id - 1],
      t = time * (b.wind + b.span);
    const e = { angle: 0, creature: id, walk: time < 0.117 ? t * 8 : 0 };
    if (time >= 1) return e;
    e.hunt = {
      id,
      angle: 0,
      x: 0,
      z: 0,
      r: b.r,
      length: b.reach,
      max: b.wind,
      span: b.span,
      active: Math.max(0, t - b.wind),
      time: Math.max(0, b.wind - t),
      fired: t >= b.wind,
    };
    e.swing = e.hunt.fired ? b.span - e.hunt.active : 0;
    return e;
  }
  return { pounce, beasts, volley, begin, charge, progress, ring, swept, closing, step, interrupt, demo };
})();
if (typeof module !== "undefined") module.exports = FrostWild;
