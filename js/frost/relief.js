"use strict";
// Every manifest belongs to one sortie. No escort is instantiated in the
// ordinary siege or the drill yard. Distances in metres, time in seconds.
const FrostRelief = (() => {
  const physics = () => typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const { min, max, hypot, abs, sqrt, round } = Math;
  const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
  const names = ["粮车", "工车", "灯车"];
  const colors = [0xeac47c, 0x75e2da, 0xf88453];
  const rules = {
    radius: 3.2, guard: 42, mend: 5, maxMend: 20, duration: 2, cooldown: 5,
    signal: 25, repair: 18, boost: 5,
  };
  const start = -7.32, half = 0.8, length = 1.13;
  const valid = (lead) => Number.isInteger(lead) && lead >= 0 && lead < 3;
  function begin(lead) {
    return valid(lead) ? {
      lead, saved: 0, lost: 0, orders: 0, shoved: 0, guarded: 0, mended: 0,
      carts: /** @type {any[]} */ ([]), cart: /** @type {any} */ (null),
    } : null;
  }
  const pending = (g) => g.siege?.relief?.cart?.outcome === "moving";
  const distance = (h, c) => hypot(h.x - c.x, h.z - c.z);
  const near = (g, c) => g.h.hp > 0 && distance(g.h, c) <= rules.radius;
  const visible = (c) => c?.outcome === "moving" && c.hp > 0;
  function free(g, x, z, radius = 0) {
    const c = g.siege?.relief?.cart;
    if (!visible(c)) return true;
    const dx = abs(x - c.x), dz = z - c.z;
    if (dx > half + radius || dz > length + radius || dz < -2.1 - radius) return true;
    if (hypot(dx, dz + 1.725) <= radius + 0.327) return false;
    return max(0, dx - half) ** 2 + max(0, abs(dz) - length) ** 2 > radius * radius;
  }
  function walls(g) {
    const s = g.siege;
    return visible(s.relief?.cart) ? [...s.gates, s.relief.cart] : s.gates;
  }
  // A shell, tooth or bronze ram can touch the axle below the crates.
  // Resolve in the moving axle's frame. Each box has true round edge
  // contacts against the tip radius; empty space above the bed is open.
  const shapes = [
    [0, 0.627, 0.43, 0.95, 1.067, "wood"],
    [0, 0.54, 0.82, 1.36, 0.825, "wood"],
    [-0.735, 0.071, 0.081, 0.85, 0.421, "plate"],
    [0.735, 0.071, 0.081, 0.85, 0.421, "plate"],
  ];
  const axle = (c, t) => t == null || c.at <= c.from
    ? c.z : c.lastZ + (c.z - c.lastZ) * clamp((t - c.from) / (c.at - c.from));
  function face(c, a, b, r, ta, tb) {
    if (!visible(c)) return null;
    const first = axle(c, ta), last = axle(c, tb);
    const x = a.x - c.x, y = a.y, z = a.z - first;
    const vx = b.x - a.x, vy = b.y - a.y, vz = b.z - last - z;
    if (min(x, x + vx) > 0.82 + r || max(x, x + vx) < -0.82 - r ||
        min(z, z + vz) > length + r || max(z, z + vz) < -length - r ||
        min(y, b.y) > 1.361 + r || max(y, b.y) < 0.08 - r) return null;
    let mark = /** @type {any} */ (null);
    for (const [axis, width, bottom, top, depth, material] of shapes) {
      let t = 0;
      for (let i = 0; i < 16 && t <= 1 && (!mark || t < mark.time); i++) {
        const px = x + vx * t, py = y + vy * t, pz = z + vz * t;
        const u = clamp(px, +axis - +width, +axis + +width);
        const v = clamp(py, +bottom, +top), w = clamp(pz, -depth, +depth);
        const dx = px - u, dy = py - v, dz = pz - w;
        const d = hypot(dx, dy, dz);
        if (d <= r + 1e-6) {
          mark = {
            time: t, index: 4, material, local: { x: u, y: v, z: w },
            nx: dx / (d || 1), ny: dy / (d || 1), nz: d ? dz / d : -1,
            landing: { x: c.x + u, y: v, z: first + t * (last - first) + w, down: 0 },
          };
          break;
        }
        const approach = -(dx * vx + dy * vy + dz * vz);
        if (approach <= 1e-12) break;
        t += d * (d - r) / approach;
      }
    }
    return mark;
  }
  function halt(c, outcome) {
    c.outcome = outcome;
    c.speed = c.sprint = c.repair = 0;
    c.blocker = null;
    c.pushed.clear();
    c.yielding.clear();
  }
  function lose(g, reason) {
    const q = g.siege.relief, cart = q.cart;
    if (cart.outcome !== "moving") return;
    halt(cart, "lost");
    cart.reason = reason;
    q.lost++;
    g.emit("relief", { kind: "lost", cart });
  }
  function broken(g, gate) {
    if (pending(g) && g.siege.relief.cart.lane === gate.id) lose(g, "闸门失守");
  }
  function spawn(g, force) {
    const s = g.siege, q = s.relief;
    const load = g.wave - 1, lane = (q.lead + load) % 3;
    const gate = s.gates[lane], hp = round(64 * Math.pow(force, 0.64));
    const cart = {
      id: 3 + load, load, lane, handcart: true, x: gate.x, z: start, lastZ: start, goal: gate.z - 1.441,
      from: g.time, at: g.time, moved: 0, speed: 0, outcome: "moving", hp, max: hp, hit: 0,
      stopped: 0, dry: 0, repair: 0, mended: 0, noted: 0, guarded: 0, work: 0, sprint: 0, cooldown: 0,
      blocker: null, pushed: new Set(), yielding: new Map(), lost: [0, 0, 0],
      orders: 0, shoved: 0, received: 0, unopposed: false, reason: "",
    };
    q.cart = cart;
    q.carts.push(cart);
    if (!gate.hp) return lose(g, "闸门失守");
    // Separate a cart and its pursuers at the north ramp. Preserve all
    // original units, defence stats, wave composition and possible drops.
    let claw = 0, gun = 0;
    const side = lane === 2 ? -1 : 1;
    for (const e of g.enemies) {
      if (e.lane !== lane || e.hp <= 0) continue;
      e.raider = true;
      if (e.kind === 1) {
        e.x = gate.x + side * (2.563 + 1.48 * gun++);
        e.z = -7.716;
      } else {
        e.z = (e.kind === 2 ? -1.358 : -2.026) + 0.639 * claw++;
      }
    }
    // A player can finish the preceding wave exactly on the new ramp.
    for (const p of [g.h, g.pet]) {
      if (p && !free(g, p.x, p.z, 0.35)) p.x = cart.x + (p.x < cart.x ? -1.23 : 1.23);
    }
    g.emit("relief", { kind: "depart", cart });
  }
  function objective(g, e, gate) {
    const c = g.siege.relief.cart;
    if (!visible(c)) return gate;
    const d = distance(c, e);
    if (e.raider && d < (e.kind === 1 ? 13.7 : 7.3)) return c;
    if (e.kind !== 1 && d < (e.kind === 2 ? 4.4 : 2.794)) return c;
    return gate;
  }
  function canRush(g) {
    const c = g.siege?.relief?.cart;
    return !g.result && !g.town && g.intro <= 0 && visible(c) && near(g, c) && c.cooldown <= 0;
  }
  function rush(g) {
    if (!canRush(g)) return false;
    const q = g.siege.relief, cart = q.cart;
    cart.stopped = 0;
    cart.cooldown = rules.cooldown;
    cart.sprint = rules.duration;
    cart.pushed.clear();
    cart.orders++;
    q.orders++;
    g.emit("relief", { kind: "rush", cart });
    return true;
  }
  function damage(g, cart, raw, source) {
    if (!visible(cart) || cart !== g.siege?.relief?.cart || !(raw > 0) || g.result) return;
    const q = g.siege.relief;
    const cost = near(g, cart) ? max(1, round(raw * (100 - rules.guard) / 100)) : raw;
    const n = min(cost, cart.hp);
    const intercepted = min(cart.hp, raw) - n;
    q.guarded += intercepted;
    cart.guarded += intercepted;
    cart.hp -= n;
    cart.lost[source] += n;
    cart.speed = 0;
    cart.stopped = source === 2 ? 0.91 : 0.435;
    cart.hit = 1;
    cart.dry = 0.85;
    cart.repair = 0;
    g.emit("relief", { kind: "hit", cart, n, source });
    if (!cart.hp) lose(g, "车毁");
  }
  function repair(g, cart, dt) {
    const need = min(cart.max - cart.hp, rules.maxMend - cart.mended);
    if (need <= 0 || dt <= 0 || !near(g, cart)) {
      cart.repair = 0;
      return;
    }
    cart.repair = 1;
    cart.work += dt * rules.mend;
    const n = min(need, Math.floor(cart.work + 1e-8));
    if (!n) return;
    cart.work -= n;
    cart.hp += n;
    cart.mended += n;
    g.siege.relief.mended += n;
    if (n === need || cart.mended - cart.noted >= 5) {
      g.emit("relief", { kind: "mend", cart, n: cart.mended - cart.noted });
      cart.noted = cart.mended;
    }
  }
  function arrive(g, cart, mend) {
    const s = g.siege, q = s.relief;
    halt(cart, "arrived");
    q.saved++;
    if (!cart.load) {
      cart.received = min(100 - s.signal, rules.signal);
      s.signal += cart.received;
    } else if (cart.load === 1) {
      const repairs = s.repairs;
      for (const gate of s.gates) mend(g, gate, rules.repair);
      cart.received = s.repairs - repairs;
    } else {
      cart.unopposed = !g.enemies.some((e) => e.hp > 0);
      cart.received = max(0, rules.boost - s.boost);
      s.boost += cart.received;
    }
    g.emit("relief", { kind: "arrived", cart });
  }
  // Distance from the flat leading edge to the round shell. A stopped
  // cart does not push through an enemy merely because a frame was long.
  function clearance(c, e, r) {
    const offset = max(0, abs(e.x - c.x) - half);
    if (offset > r || e.z < c.z) return Infinity;
    return max(0, e.z - c.z - length - sqrt(max(0, r * r - offset * offset)) - 0.004);
  }
  function shove(g, cart, e) {
    if (cart.sprint <= 0 || e.kind === 2 || cart.pushed.has(e)) return;
    cart.pushed.add(e);
    cart.shoved++;
    g.siege.relief.shoved++;
    const side = e.x < cart.x ? -1 : 1;
    e.stun = max(0.71, e.stun);
    // Deck drag is 13/s. A glancing hit must move an unpinned small
    // shell at least one cart half-width plus its body radius.
    e.knockX = (e.knockX || 0) * 0.35 + 20.46 * side;
    e.knockZ = max(2.47, e.knockZ || 0);
    physics().kick(e, side * 1.385, 2.87, side * 0.216, -0.452, physics().profile(g, e)[1]);
    g.emit("relief", { kind: "shove", cart, enemy: e });
  }
  function tick(g, dt, mend) {
    const s = g.siege, c = s.relief.cart;
    if (!c || g.result || !(dt > 0)) return;
    c.hit = max(0, c.hit - dt * 3.34);
    if (!visible(c) || g.intro >= 0) return;
    if (!s.gates[c.lane].hp) return lose(g, "闸门失守");
    dt = min(dt, -g.intro);
    c.at = g.time;
    c.from = g.time - dt;
    c.lastZ = c.z;
    c.cooldown = max(0, c.cooldown - dt);
    repair(g, c, max(0, dt - c.dry));
    c.dry = max(0, c.dry - dt);
    const move = max(0, dt - c.stopped);
    const haste = min(move, max(0, c.sprint - c.stopped));
    c.stopped = max(0, c.stopped - dt);
    const cleared = !g.enemies.some((e) => e.hp > 0);
    const pace = cleared ? 3.68 : near(g, c) ? 1.94 : 1.51;
    let stride = min(c.goal - c.z, haste * 5.09 + (move - haste) * pace);
    c.blocker = null;
    if (!cleared) for (const e of g.enemies) {
      if (e.hp <= 0 || abs(c.x - e.x) > 3.9) continue;
      const gap = clearance(c, e, physics().profile(g, e)[0] * 0.792);
      if (gap <= stride) {
        c.blocker = e;
        stride = gap;
      }
    }
    if (c.blocker && move > 0) shove(g, c, c.blocker);
    // A friendly actor yields sideways instead of pinning the driver
    // against the destination gate or being carried inside the freight.
    for (const p of [g.h, g.pet]) {
      if (!p) continue;
      const r = p === g.h ? 0.343 : 0.193;
      if (!(stride > 0) || clearance(c, p, r) > stride) {
        c.yielding.delete(p);
        continue;
      }
      // Preserve the outward component across frames. A held move key
      // or a path target cannot cancel the exact displacement each tick.
      const shift = c.yielding.get(p) || { side: p.x < c.x ? -1 : 1, gap: abs(p.x - c.x) };
      shift.gap = min(half + r + 0.037, max(shift.gap, abs(p.x - c.x)) + dt * 4.7);
      c.yielding.set(p, shift);
      g.moveBy(p, c.x + shift.side * shift.gap - p.x, 0);
      stride = min(stride, clearance(c, p, r));
    }
    c.sprint = max(0, c.sprint - dt);
    c.z += stride;
    c.moved = c.z - start;
    c.speed = stride / dt;
    if (c.z >= c.goal - 1e-7) arrive(g, c, mend);
  }
  return {
    names, colors, rules, start, valid, begin, spawn, pending, objective, canRush, rush,
    free, walls, face, damage, broken, tick, near, distance,
  };
})();
if (typeof module !== "undefined") module.exports = FrostRelief;
