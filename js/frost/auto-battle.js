"use strict";
// Single-encounter input assistance. The controller reads the same cues as
// the player and issues ordinary actions. Only World can resolve an attack,
// create a reward or finish the encounter. There is no offline combat clock.
const FrostAutoBattle = (() => {
  const F = typeof module !== "undefined" ? require("./model") : Frost;
  const D = typeof module !== "undefined" ? require("./fencing") : FrostFencing;
  const C = typeof module !== "undefined" ? require("./channel") : FrostChannel;
  const K = typeof module !== "undefined" ? require("./kindling") : FrostKindling;
  const B = typeof module !== "undefined" ? require("./ballistics") : FrostBallistics;
  const T = typeof module !== "undefined" ? require("./threat") : FrostThreat;
  const H = typeof module !== "undefined" ? require("./techniques") : FrostTechniques;
  const R = typeof module !== "undefined" ? require("./rhythm") : FrostRhythm;
  const Log = typeof module !== "undefined" ? require("./order-log") : FrostOrderLog;
  const { abs, min, max, hypot, sin, cos, PI } = Math;
  const modes = [
    { name: "均衡", help: "近身先冻住敌人，接天陨和雷链，战意满时蓄力。" },
    { name: "兵刃", help: "普攻和武技为主，遭围攻时用霜旋脱身。" },
    { name: "元素", help: "先用天陨点燃，接霜旋引发热裂，雷链追击。" },
    { name: "连段", help: "只用武器普攻，便于观察当前兵型的连击。" },
  ];
  const medicine = [0, 0.3, 0.45, 0.6];
  const defaults = () => ({ mode: 0, medicine: 2, guard: true, dodge: true, light: true, aid: true });
  function settings(v) {
    const o = defaults();
    for (const k of ["guard", "dodge", "light", "aid"]) if (typeof v?.[k] === "boolean") o[k] = v[k];
    if (Number.isInteger(v?.mode) && modes[v.mode]) o.mode = v.mode;
    if (Number.isInteger(v?.medicine) && medicine[v.medicine] !== undefined) o.medicine = v.medicine;
    return o;
  }
  const sessions = new WeakMap();
  function available(g) {
    return !!(
      g &&
      !g.town &&
      !g.result &&
      g.h?.hp > 0 &&
      Number.isInteger(g.zone) &&
      g.zone >= 0 &&
      g.zone <= 4 &&
      !g.leg &&
      !g.practice &&
      !g.range &&
      !g.trail &&
      !g.moot &&
      !g.gale &&
      !g.finale &&
      !g.delve &&
      !g.wreck &&
      !g.siege &&
      !g.caravan &&
      !g.vigil &&
      !g.boarding &&
      !g.prism &&
      !g.abbey &&
      !g.raid
    );
  }
  function current(g) {
    const s = sessions.get(g);
    if (!s) return null;
    if (s.hero !== g.h || !available(g)) {
      sessions.delete(g);
      return null;
    }
    return s;
  }
  function start(g, options = undefined) {
    if (
      !available(g) ||
      current(g) ||
      g.art.held ||
      g.art.change ||
      g.art.brace.raised ||
      g.art.brace.trigger != null ||
      g.gadget?.aim ||
      g.art.casting.pending.some((p) => p.held)
    )
      return false;
    R.clear(g);
    g.direction(0, 0, true);
    sessions.set(g, {
      hero: g.h,
      options: settings(options),
      at: g.time,
      wind: false,
      steering: false,
      since: g.time,
      label: "观察敌阵",
      next: g.time,
      decisions: 0,
      raised: 0,
      dodged: 0,
      potions: 0,
      signals: 0,
    });
    Log.join(g, sessions.get(g));
    return true;
  }
  function revise(g, options) {
    const s = current(g);
    if (!s) return false;
    Log.switchMode(g);
    s.options = settings(options);
    s.next = g.time;
    return true;
  }
  function stop(g) {
    const s = current(g);
    if (!s) return false;
    Log.handover(g);
    sessions.delete(g);
    if (s.wind && g.art.held) D.cancel(g);
    g.direction(0, 0, true);
    R.clear(g);
    return true;
  }
  // A public warning can be a moving rim, a rotating hand or a one-off
  // blast. Project its displayed sweep only up to the next decision window.
  function dangerTime(p, h, limit) {
    if (p.cast?.spent || p.spent) return Infinity;
    if (p.shape !== "ring" && p.shape !== "hands")
      return p.t <= limit && F.dangerAt(p, h) ? max(0, p.t) : Infinity;
    for (let t = 0; t <= min(limit, p.t); t += 0.025) if (F.dangerAt({ ...p, t: p.t - t }, h)) return t;
    return Infinity;
  }
  function warning(g) {
    const h = g.h;
    for (const p of g.danger) {
      const eta = dangerTime(p, h, 0.19);
      if (eta !== Infinity && eta >= h.inv) return p;
    }
    return null;
  }
  function intercept(g) {
    const h = g.h;
    let time = 0.149,
      from = null;
    for (const e of g.enemies) {
      const w = e.wind;
      if (e.hp <= 0 || e.stun > 0 || !w || w.ranged || w.t <= 0) continue;
      const t = T.forecast(g, e, w)?.eta ?? Infinity;
      if (t >= h.inv && t < time) {
        time = t;
        from = e;
      }
    }
    for (const q of g.shots) {
      const speed = q.vx * q.vx + q.vz * q.vz;
      if (!(speed > 0) || q.grace > 0) continue;
      const x = h.x - q.x,
        z = h.z - q.z;
      const radius = q.flight?.r ?? 0.7;
      const eta = (x * q.vx + z * q.vz) / speed - radius / Math.sqrt(speed);
      if (eta >= max(0, h.inv) && eta < time && abs(x * q.vz - z * q.vx) < radius * Math.sqrt(speed)) {
        time = eta;
        from = q;
      }
    }
    return from;
  }
  // Choose a landing with a margin on the playable floor, not a direction
  // through a wall. The ordinary movement solver still clips the actual dash.
  function evade(g, foe, impact) {
    const h = g.h,
      id = D.weapon(g.s);
    let score = -Infinity,
      best = /** @type {{x:number,z:number}|null} */ (null);
    const away = Math.atan2(h.x - impact.x, h.z - impact.z);
    for (let i = 0; i < 16; i++) {
      const angle = away + (i * PI) / 8;
      const x = sin(angle),
        z = cos(angle);
      const end = { x: h.x + x * 3.96, z: h.z + z * 3.96 };
      const distance = foe ? F.distance(foe, end) : 0;
      const edge = hypot(end.x, end.z);
      const want = B.ranged(id) ? 6 : id === 5 ? 3.5 : 2;
      let value = -4 * max(0, edge - 8.97) - edge * 0.07 - abs(distance - want);
      for (const p of g.danger) {
        if (dangerTime(p, end, 0.71) < Infinity) value -= 16;
        if (p.t >= 0.35 && p.t < 1.2 && F.dangerAt(p, end)) value -= 5;
      }
      for (const e of g.enemies) if (e.hp > 0 && F.distance(e, end) < 1.1) value -= 4;
      if (value > score) {
        score = value;
        best = { x, z };
      }
    }
    if (!best) return false;
    g.direction(best.x, best.z);
    g.use(4);
    g.direction(0, 0, true);
    return h.dash > 0;
  }
  function next(g, s) {
    const { h, art: a } = g,
      p = s.options,
      id = D.weapon(g.s);
    if (h.dash > 0) return;
    if (!a.held) s.wind = false;
    const foe = g.opponent;
    if (!foe) {
      if (s.steering) {
        g.direction(0, 0, true);
        s.steering = false;
      }
      return "观察敌阵";
    }
    if (p.medicine && h.pots && h.cd[5] <= 0 && h.hp <= g.attributes.hp * medicine[p.medicine]) {
      const before = h.pots;
      g.use(5);
      if (h.pots < before) {
        s.potions++;
        return "饮用血瓶";
      }
    }
    if (p.dodge && h.cd[4] <= 0) {
      const impact = warning(g);
      if (impact && evade(g, foe, impact)) {
        s.dodged++;
        s.steering = false;
        return "疾步避险";
      }
    }
    if (p.guard && D.canRaise(g)) {
      const source = intercept(g);
      if (source && D.guard(g, source)) {
        s.raised++;
        return "迎击架挡";
      }
    }
    const lamp = p.light && g.kindling && K.aim(g.kindling);
    if (lamp) {
      const d = F.distance(h, lamp);
      const close = d <= lamp.r * 0.58;
      if (close) g.direction(0, 0, true);
      else g.direction((lamp.x - h.x) / d, (lamp.z - h.z) / d, true);
      s.steering = true;
      if (!close || g.kindling.zone !== 1) return K.cue(g.kindling);
    } else if (s.steering) {
      g.direction(0, 0, true);
      s.steering = false;
    }
    const rescue = g.s.tide.sailing || g.s.route === 3;
    if (p.aid && g.s.saga.ship && (!rescue || h.hp <= g.attributes.hp * 0.65) && g.dispatch()) {
      s.signals++;
      return "船队支援";
    }
    if (a.guard || a.held || a.change || a.assault || a.released > 0.201 || C.occupied(g)) return;
    const distance = F.distance(h, foe);
    const reach = B.reach(id) || H.lock(id) + (g.zone === 3 ? 1.01 : 0);
    const ready = !a.cut && !a.volley.draw && !a.recoil && !a.released;
    const nearby = g.nearest(h, 5.12);
    if (ready && p.mode !== 3) {
      const list =
        p.mode === 2
          ? [2, 1, 3]
          : p.mode === 1
            ? g.enemies.filter((e) => e.hp > 0 && F.distance(e, h) < 4.2).length >= 2
              ? [1]
              : []
            : [1, 2, 3];
      for (const action of list) {
        if (h.cd[action] > 0 || h.mp < g.skillCost(action)) continue;
        if (action === 1 ? !nearby : distance > 10.1) continue;
        if (C.begin(g, action, "companion")) {
          C.lift(g, "companion");
          return F.skills[action].name;
        }
      }
      // Wait for the committed blow, and never borrow a player's manual
      // hold. Every charge runs its normal wind-up, recovery and cost.
      if (
        !lamp &&
        p.mode !== 2 &&
        a.valor >= D.cost &&
        a.wait <= 0 &&
        distance <= reach + 0.25 &&
        D.wind(g)
      ) {
        s.wind = true;
        return "蓄力" + D.forms[id].name;
      }
    }
    if (lamp && (distance > reach || h.cd[0] > 0)) return K.cue(g.kindling);
    if (h.cd[0] <= 0) {
      g.use(0);
      if (h.cd[0] > 0) return B.ranged(id) ? "瞄准射击" : "连段 " + (h.combo + 1);
      if (g.target) return "追击";
    }
  }
  function step(g) {
    const s = current(g);
    if (!s || g.time < s.next) return;
    s.decisions++;
    s.next = g.time + 0.064;
    const label = next(g, s);
    if (label !== undefined) {
      s.label = label;
      s.at = g.time;
    }
  }
  return { available, settings, modes, medicine, defaults, start, stop, revise, current, step };
})();
if (typeof module !== "undefined") module.exports = FrostAutoBattle;
