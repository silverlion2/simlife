"use strict";
// A spell has three phases. Releasing during the short opening produces
// a tap. Keeping the key down extends the gathering pose until the attack
// commits. The clock follows simulation time (including impact freezes).
const FrostChannel = (() => {
  const chain = typeof module !== "undefined" ? require("./temper") : FrostTemper;
  const shots = typeof module !== "undefined" ? require("./ballistics") : FrostBallistics;
  const forms = [
    null,
    {
      name: "霜旋",
      wind: 0.093,
      full: 0.635,
      rest: 0.141,
      bonus: 0.23,
      tint: 0x89e6ff,
      detail: "满蓄增伤 23%，冻结时间延长 50%。",
    },
    {
      name: "天陨",
      wind: 0.168,
      full: 0.854,
      rest: 0.183,
      bonus: 0.46,
      tint: 0xff9e45,
      detail: "满蓄增伤 46%，冲击力提高 75%。",
    },
    {
      name: "雷链",
      wind: 0.114,
      full: 0.732,
      rest: 0.138,
      bonus: 0.26,
      tint: 0xb7a2ff,
      detail: "满蓄增伤 26%，每跳保持原有威力。",
    },
  ];
  const limit = (x) => Math.max(0, Math.min(1, x));
  // Charge is calculated at release, never from the following physics
  // tick. Give short key taps a little tolerance on high-latency displays.
  const gather = (p) => (p.ready ? limit((p.age - 0.185) / (p.style.full - 0.185)) : 0);
  const state = () => ({
    pending: /** @type {ReturnType<typeof prepare>[]} */ ([]),
    echo: /** @type {{id:number,level:number,age:number}|null} */ (null),
  });
  function prepare(id, style, point, source) {
    return {
      id,
      style,
      age: 0,
      ready: false,
      held: !!source,
      source,
      point: point ? { x: point.x, z: point.z } : null,
      level: 0,
    };
  }
  const first = (g) => g.art.casting?.pending[0] || null;
  function active(g) {
    const p = first(g);
    return p?.ready ? p : null;
  }
  function echo(g) {
    const p = g.art.casting?.echo;
    return p && p.age < 0.32 ? p : null;
  }
  function resting(g) {
    const p = echo(g);
    return !!p && p.age < (forms[p.id]?.rest ?? 0);
  }
  const occupied = (g) => !!first(g) || resting(g);
  function facing(g, p) {
    if (p.id === 2 && p.point) return p.point;
    if (p.id === 3) return chain.next(g, g.h, new Set());
    return g.opponent;
  }
  function marker(g, p) {
    const h = g.h;
    if (p.id === 1) return h;
    if (p.id === 3) return facing(g, p);
    return facing(g, p) || { x: h.x + Math.sin(h.angle) * 4, z: h.z + Math.cos(h.angle) * 4 };
  }
  function blocked(g, p) {
    if (p.id !== 2) return false;
    const other = marker(g, p);
    return !shots.line(g, g.h, other);
  }
  function aim(g, p) {
    const pos = facing(g, p);
    if (!pos) return;
    const h = g.h;
    if (Math.hypot(pos.x - h.x, pos.z - h.z) > 0.05) h.angle = Math.atan2(pos.x - h.x, pos.z - h.z);
  }
  // A lost mouse capture drops its uncommitted gesture, never a spell the
  // player already released or an independent keyboard command in the queue.
  function clear(g, source = /** @type {string|null} */ (null)) {
    const q = g.art?.casting?.pending;
    if (!q) return;
    if (source == null) q.length = 0;
    else {
      const i = q.findIndex((p) => p.source === source && p.held);
      if (i >= 0) q.splice(i, 1);
    }
  }
  function interrupt(g) {
    clear(g);
    if (g.art?.casting) g.art.casting.echo = null;
  }
  function stop(p) {
    if (p.held) {
      p.level = gather(p);
      p.held = false;
    }
  }
  function available(g) {
    return !g.art.cut && !g.art.volley.draw && !g.art.recoil && !g.art.released && !resting(g);
  }
  function start(g, p) {
    p.ready = true;
    g.art.casting.echo = null;
    g.h.cast = -1;
    g.h.swing = 0;
    aim(g, p);
    p.beat = 0;
    g.emit("gather", p);
  }
  // One queued request per school. Spell keys can be rolled quickly in
  // any order while the preceding attack is recovering. Never cancel a
  // committed weapon strike before the edge has made contact.
  /**
   * @param {string|null} [source]
   * @param {{x:number,z:number}|null} [point]
   */
  function begin(g, id, source = null, point = null) {
    const style = forms[id],
      a = g.art,
      h = g.h;
    if (
      !Number.isInteger(id) ||
      !style ||
      g.town ||
      g.result ||
      h.hp <= 0 ||
      h.cd[id] > 0 ||
      a.guard ||
      a.change ||
      h.dash > 0 ||
      a.held ||
      a.assault ||
      a.released > 0.242
    )
      return false;
    if (point && (!Number.isFinite(point.x) || !Number.isFinite(point.z))) return false;
    const q = a.casting.pending;
    if (q.some((p) => p.id === id)) return false;
    if (h.mp < g.skillCost(id)) {
      g.say("魔力不足，使用普攻回能");
      return false;
    }
    const p = prepare(id, style, point, source);
    for (const prev of q) stop(prev);
    q.push(p);
    if (q.length === 1 && available(g)) start(g, p);
    return true;
  }
  function lift(g, source) {
    const p = g.art.casting.pending.find((item) => item.source === source && item.held);
    if (!p) return false;
    stop(p);
    return true;
  }
  function pointAt(g, source, point) {
    const p = g.art.casting.pending.find((item) => item.source === source && item.held);
    if (p?.point && point && Number.isFinite(point.x) && Number.isFinite(point.z)) {
      p.point.x = point.x;
      p.point.z = point.z;
    }
  }
  function step(g, dt) {
    const a = g.art;
    const v = a.casting;
    if (!v) return;
    if (v.echo && (v.echo.age += dt) >= 0.32) v.echo = null;
    const p = first(g);
    if (!p) return;
    const h = g.h;
    if (g.result || g.town || h.hp <= 0 || h.dash > 0 || a.held || a.guard || a.assault) {
      interrupt(g);
      return;
    }
    if (!p.ready) {
      if (!available(g)) return;
      start(g, p);
    }
    aim(g, p);
    p.age += dt;
    if (p.held) {
      const beat = p.age < 0.185 ? 0 : 1 + Math.floor(gather(p) * 3);
      if (beat > p.beat && beat <= 3) {
        p.beat = beat;
        g.emit("resonate", { id: p.id, beat });
      }
      if (p.age + 1e-9 < p.style.full) return;
      p.held = false;
      p.level = 1;
    }
    if (p.age + 1e-9 < p.style.wind) return;
    v.pending.shift();
    // Validate target, cover, mana and cooldown against current state
    // in use(). There is no reservation to refund if the cast fails.
    if (g.use(p.id, p.point, p.level) && g.art === a && !g.result) {
      v.echo = { id: p.id, level: p.level, age: 0 };
      p.committed = v.echo;
    }
  }
  function pose(g) {
    const p = active(g);
    if (p)
      return { id: p.id, opening: limit(p.age / p.style.wind), age: -1, level: p.held ? gather(p) : p.level };
    const e = echo(g);
    if (e && g.h.cast === e.id && g.h.dash <= 0) return { id: e.id, opening: 1, age: e.age, level: e.level };
    return null;
  }
  return {
    forms,
    state,
    marker,
    active,
    resting,
    occupied,
    gather,
    blocked,
    clear,
    interrupt,
    begin,
    lift,
    pointAt,
    pose,
    step,
  };
})();
if (typeof module !== "undefined") module.exports = FrostChannel;
