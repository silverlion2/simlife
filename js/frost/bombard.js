"use strict";
// Roof-mounted engines use the foundry's existing crew and share a magazine.
// Only an accepted live command draws a round. Aiming and pausing are free.
const FrostBombard = (() => {
  const B = typeof module !== "undefined" ? require("./borough") : FrostBorough;
  const D = typeof module !== "undefined" ? require("./sally-ground") : FrostSallyGround;
  const Cover = typeof module !== "undefined" ? require("./sally-cover") : FrostSallyCover;
  const W = typeof module !== "undefined" ? require("./counterweight") : FrostCounterweight;
  const E = B.engine,
    eps = 1e-7,
    near = 8;
  const { max, min, hypot, PI } = Math;
  const range = (l) => 33 + 4 * l;
  function init(s, r) {
    const guns = [],
      yards = r.sites.filter((p) => p.k === 19);
    if (yards.length) {
      const C = typeof module !== "undefined" ? require("./civic") : FrostCivic;
      const crew = B.crew(B.network(r.tiles), C.roster(s).free);
      for (const p of yards) {
        const site = crew.by.get(p.at),
          l = p.tile.l;
        guns.push({
          at: p.at,
          x: p.x,
          z: p.z,
          l,
          near,
          far: range(l),
          yaw: (p.tile.r * PI) / 2,
          team: site.team,
          reason: site.need.join(" · "),
          online: site.open,
          action: null,
          cool: 0,
          delay: 10.5 - l * 1.5,
          fired: [0, 0, 0],
          damage: 0,
          kills: 0,
          delayed: 0,
        });
      }
    }
    return { guns, ammo: E.read(s.civic).bins.slice(), salvos: [], zones: [] };
  }
  const find = (r, at) => r.guns.find((q) => q.at === at);
  function status(r, gun, kind) {
    if (!gun) return "没有军械坊";
    if (!r.by.get(gun.at)?.hp) return "军械坊已倒塌";
    if (!gun.online) return gun.reason || "军械坊补给中断";
    if (!Number.isInteger(kind) || !E.plans[kind]) return "选择弹种";
    if (!r.ammo[kind]) return E.plans[kind].name + "已用尽";
    if (gun.cool > eps || gun.action) return "装填 " + gun.cool.toFixed(1) + " 秒";
    if (r.phase === "plan") return "开战后点击落点";
    if (r.phase !== "live" || (!r.waiting.length && !r.foes.some((e) => e.hp))) return "战斗已结束";
    return "";
  }
  // Recompute against the remaining arc if a wall collapses during flight.
  function trace(r, line, t = 0) {
    const p = W.at(line, t);
    const hit = Cover.intercept(r, { ...p, gravity: line.gravity, origin: line.at }, line.flight - t);
    line.revision = r.revision;
    line.impact = hit || line.goal;
    line.until = hit ? t + hit.t : line.flight;
    return line;
  }
  function sight(r, at, kind, x, z) {
    const gun = find(r, at);
    if (!gun || !Number.isFinite(x) || !Number.isFinite(z) || !Number.isInteger(kind) || !E.plans[kind])
      return { error: "选择炮位和弹种", line: null, dist: 0 };
    const dist = hypot(gun.x - x, gun.z - z);
    if (!B.land(B.coordinate(x, z))) return { error: "瞄准海堤内的陆地", line: null, dist };
    const error =
      dist < near ? "距抛石机至少 8 米" : dist > gun.far ? "射程 " + gun.far + " 米" : status(r, gun, kind);
    const line = trace(r, { ...W.aim(gun, { x, y: D.foot + 0.025, z }, kind), at });
    return { error, line, dist };
  }
  function order(s, r, at, kind, x, z, event) {
    const q = sight(r, at, kind, x, z);
    if (q.error || !q.line || !E.take(s.civic, kind)) return false;
    const gun = find(r, at);
    r.ammo[kind] = s.civic.engine.bins[kind];
    gun.action = { ...q.line, kind, from: gun.yaw, t: 0, wind: W.wind, span: W.span, fired: false };
    gun.cool = gun.delay;
    gun.fired[kind]++;
    event(r, gun, "winch", kind, "engine");
    return true;
  }
  function impact(r, p, event, hurt) {
    const plan = E.plans[p.kind],
      gun = find(r, p.at),
      a = p.impact;
    const q = {
      id: r.serial++,
      at: p.at,
      kind: p.kind,
      t: 0,
      span: plan.span,
      radius: plan.radius,
      x: a.x,
      y: a.y,
      z: a.z,
      next: 0.5,
    };
    r.zones.push(q);
    event(r, q, "ordnance", p.kind, "engine", gun);
    for (const e of r.foes) {
      const d = hypot(e.x - q.x, e.z - q.z, e.y + 0.51 - q.y);
      if (!e.hp || d >= q.radius) continue;
      if (p.kind === 0) {
        const core = d <= 1.86;
        // The enemy reacts to the actual downward velocity of the
        // stone and the distance from the point of impact.
        const strike = W.at(p, p.until);
        strike.vx += 5.7 * (e.x - q.x);
        strike.vz += 5.7 * (e.z - q.z);
        hurt(r, e, core ? 88 : Math.max(22, 75 - 13.5 * d), "boulder", gun, strike);
        if (e.hp && (!e.action?.fired || core)) {
          e.stun = max(e.stun, (core ? 1.37 : 0.56) * (e.kind === 2 ? 0.53 : 1));
          e.action = null;
          e.vx = e.vz = e.speed = 0;
          e.clock = max(0.33, min(e.clock, e.stun));
        }
      } else if (p.kind === 1) hurt(r, e, 19, "oil", gun);
    }
  }
  // Overlapping oil fields or nets never multiply damage or slow. Time
  // advances with the garrison clock, including when running at 2x.
  function fields(r, dt, hurt) {
    for (const e of r.foes) {
      e.snared = false;
      e.burn = max(0, (e.burn || 0) - dt);
    }
    // Evaluate restraints before oil. Two orders resolving on the same
    // tick give the same vulnerability bonus in either formation order.
    for (const zone of r.zones) {
      zone.t += dt;
      if (zone.kind !== 2) continue;
      for (const e of r.foes) {
        if (!e.hp || e.snared || hypot(e.x - zone.x, e.z - zone.z, e.y + 0.51 - zone.y) > zone.radius)
          continue;
        find(r, zone.at).delayed += dt;
        e.snared = true;
      }
    }
    for (const zone of r.zones) {
      if (zone.kind !== 1 || zone.t + eps < zone.next) continue;
      zone.next += 0.5;
      for (const e of r.foes) {
        if (!e.hp || e.burn > eps || hypot(e.x - zone.x, e.z - zone.z, e.y + 0.51 - zone.y) > zone.radius)
          continue;
        hurt(r, e, 7, "oil", find(r, zone.at));
        e.burn = 0.5;
      }
    }
    r.zones = r.zones.filter((q) => q.t + eps < q.span);
  }
  function step(r, dt, event, hurt) {
    if (!r.guns?.length) return;
    fields(r, dt, hurt);
    for (const p of r.salvos) {
      if (p.revision !== r.revision) trace(r, p, p.t);
      p.t = min(p.until, p.t + dt);
      if (p.t + eps >= p.until) impact(r, p, event, hurt);
    }
    r.salvos = r.salvos.filter((p) => p.t + eps < p.until);
    for (const gun of r.guns) {
      gun.cool = max(0, gun.cool - dt);
      const a = gun.action;
      if (!a) continue;
      if (!gun.online) {
        gun.action = null;
        continue;
      }
      a.t += dt;
      if (!a.fired && a.t + eps >= a.wind) {
        gun.yaw = a.yaw;
        a.fired = true;
        r.salvos.push(trace(r, { ...a, id: r.serial++, t: 0 }));
        event(r, a, "sling", a.kind, "engine");
      }
      if (a.t + eps >= a.span) gun.action = null;
    }
  }
  function reset(r) {
    for (const gun of r.guns) {
      gun.cool = 0;
      gun.action = null;
    }
    r.zones = [];
    r.salvos = [];
  }
  const waiting = (r) => r.salvos?.length || r.guns?.some((g) => g.action && !g.action.fired && g.online);
  return { init, find, sight, range, near, status, order, step, reset, waiting };
})();
if (typeof module !== "undefined") module.exports = FrostBombard;
