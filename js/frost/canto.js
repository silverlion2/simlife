"use strict";

// The enemy is the mechanism. The whale never has hit points. A binding
// lives in the regular combat model so weapons, support and companions
// resolve the same contacts as anywhere else in the campaign.
const FrostCanto = (() => {
  const zone = 7;
  const place = {
    name: "极光灯台",
    boss: "鲸歌之锁",
    note: "借潮破锁，放归负灯巨鲸",
    color: "#87eee3",
    lv: 10,
  };
  const radius = 8.85;
  const max = 999999999;
  const names = ["缚鳍锁", "断翼钉", "噤声轮"];
  const ranks = [
    ["余晖", "躲进锁座后方的青光，借潮墙冲开锁甲。"],
    ["逆潮", "锁甲加厚。潮水会倒卷，落雷后还有一圈余波。"],
    ["天裂", "锁甲最厚。两岸弩炮齐发，雷落之后又起潮墙。"],
  ];
  const lamps = [
    ["旧海灯", 0xe2af5b],
    ["鲸歌青", 0x53efeb],
    ["琥珀星", 0xff953e],
    ["极夜紫", 0xbe99ff],
    ["月白金", 0xfff1c7],
  ];
  // Only the settlement is durable. A forced close mid-salvo must never
  // strand a player on a deck with carry-over damage, missiles or rewards.
  function initial() {
    return { version: 1, wins: [0, 0, 0], best: [0, 0, 0], honors: 0, lamp: 0 };
  }
  const count = (n, m = max) => Number.isInteger(n) && n >= 0 && n <= m;
  const owned = (q, n) => count(n, 4) && (!n || (n === 4 ? q.honors === 3 : q.wins[n - 1] > 0));
  function valid(s) {
    const q = s.canto;
    if (!q || q.version !== 1 || Object.keys(q).length !== 5 || !count(q.honors, 3)) return false;
    if (
      ![q.wins, q.best].every(
        (list) => Array.isArray(list) && list.length === 3 && list.every((x) => count(x)),
      )
    )
      return false;
    if (!q.wins.every((n, i) => !!n === !!q.best[i] && (!n || (i === 0 ? s.saga.ending : !!q.wins[i - 1]))))
      return false;
    return (!q.honors || !!q.wins[0]) && owned(q, q.lamp);
  }
  const available = (s, rank) =>
    count(rank, 3) && rank > 0 && s.saga.ending && (rank === 1 || s.canto.wins[rank - 2] > 0);
  const total = (s) => s.canto.wins.reduce((sum, n) => sum + n, 0);
  function illuminate(g, n) {
    const q = g.s.canto;
    if (!g.town || !owned(q, n) || q.lamp === n) return false;
    q.lamp = n;
    return true;
  }
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const points = [
    [0, -1.62],
    [-2.84, -0.46],
    [2.25, -1.46],
  ];
  const orders = [
    [0, 1, 0, 2],
    [1, 2, 1, 0],
    [2, 0, 1, 2, 1],
  ];
  /** @typedef {{kind:number,x:number,z:number,dx:number,dz:number,age:number,aim:number,wind:number,flight:number,r:number,spent:boolean,caught:boolean,sign:number}} Front */
  function begin() {
    return {
      phase: 0,
      plating: 0.43,
      turn: 0,
      born: 0,
      next: 0,
      broken: 0,
      solved: 0,
      assists: 0,
      openings: 0,
      // Transient debrief. Attempts count only released attacks, including
      // an aftershock even if it never reaches the knight.
      calls: [0, 0, 0, 0],
      links: [0, 0, 0],
      wounds: [0, 0, 0, 0],
      last: -1,
      window: 0,
      wake: 0,
      pulse: 0,
      attacks: /** @type {Front[]} */ ([]),
      first: false,
      record: false,
      honors: 0,
      dust: 0,
      settled: false,
    };
  }
  function spawn(g) {
    const c = g.finale,
      phase = g.wave - 1,
      [x, z] = points[phase];
    const hp = Math.round([13500, 17600, 22000][phase] * [1, 1.42, 1.87][g.rank - 1]);
    c.turn = 0;
    c.phase = phase;
    c.plating = [0.43, 0.32, 0.21][g.rank - 1];
    c.born = g.time;
    c.window = c.wake = c.pulse = 0;
    c.attacks.length = 0;
    g.intro = phase ? 0.81 : 1.22;
    c.next = g.intro;
    g.h.mp = 100;
    g.enemies.push({
      x,
      z,
      kind: 2,
      mooring: phase,
      angle: 0,
      turn: 0,
      cool: 0,
      stun: 0,
      swing: 0,
      flash: 0,
      walk: 0,
      max: hp,
      hp,
    });
    g.emit("binding", { phase, x, z });
  }
  function damage(c, n) {
    return Math.max(1, Math.round(n * (c.window > 0 ? 1.67 : c.plating)));
  }
  function sever(g, e) {
    const c = g.finale;
    if (c.broken !== c.phase || e.mooring !== c.phase) return;
    c.broken++;
    c.attacks.length = 0;
    g.emit("sever", { x: e.x, z: e.z, phase: c.phase });
    // No intermediate kills, XP, commissions or loot. Only the last
    // mechanism is a boss for equipment, salvage and settlement.
    if (c.broken === 3) g.reward(e);
  }
  function settle(g) {
    const c = g.finale,
      q = g.s.canto,
      i = g.rank - 1;
    if (c.settled || c.broken !== 3) return false;
    c.first = !q.wins[i];
    c.settled = true;
    q.wins[i] = Math.min(max, q.wins[i] + 1);
    const ms = clamp(Math.round(g.time * 1000), 1, max);
    c.record = !q.best[i] || ms < q.best[i];
    if (c.record) q.best[i] = ms;
    const honors = (c.solved === 7 ? 1 : 0) | (g.tally.wounds.every((n) => !n) ? 2 : 0);
    c.honors = honors & ~q.honors;
    q.honors |= honors;
    if (!i && c.first) q.lamp = 1;
    c.dust = Math.min(max - g.s.saga.dust, g.rank + (c.first ? 2 : 0));
    g.s.saga.dust += c.dust;
    return true;
  }
  // Every indicator, including the moving front, reads these coordinates.
  // Local +v follows the shot and +u is to its right, in deck metres.
  const along = (p, h) => (h.x - p.x) * p.dx + (h.z - p.z) * p.dz;
  const across = (p, h) => (h.x - p.x) * p.dz - (h.z - p.z) * p.dx;
  const progress = (p) => clamp((p.age - p.wind) / p.flight);
  const position = (p) => progress(p) * (p.kind === 3 ? 12.5 : 21.4);
  const back = (p, e, h) => along(p, h) > along(p, e) + 0.1 && Math.abs(across(p, h) - across(p, e)) <= 1.74;
  function aimed(p, e) {
    if (p.kind === 1) return along(p, e) > 0 && Math.abs(across(p, e)) <= 1.38;
    if (p.kind === 2) return Math.hypot(p.x - e.x, p.z - e.z) <= p.r + 0.15;
    return false;
  }
  function aim(p, h) {
    if (p.kind === 1) {
      const x = h.x - p.x,
        z = h.z - p.z,
        d = Math.max(0.01, Math.hypot(x, z));
      p.dx = x / d;
      p.dz = z / d;
    } else if (p.kind === 2) {
      p.x = h.x;
      p.z = h.z;
    }
  }
  function prepare(g, kind, sign, delay = 0, center = /** @type {{x:number,z:number}|null} */ (null)) {
    const c = g.finale;
    const speed = [1, 0.94, 0.87][g.rank - 1] * (g.s.saga.aid ? 1.14 : 1);
    const track = [0, 1.46, 1.22, 0][kind] * speed;
    const p = {
      kind,
      sign,
      age: -delay,
      aim: track,
      wind: track + [1.11, 0.82, 1.04, 0.74][kind] * speed,
      flight: [2.55, 0.446, 0.24, 1.56][kind] * speed,
      x: kind === 1 ? sign * 10.7 : 0,
      z: kind === 0 ? -sign * 10.7 : -1.82,
      dx: 0,
      dz: sign,
      r: [0.48, 0.67, 2.87, 0.48][kind],
      spent: false,
      caught: false,
    };
    if (center) {
      p.x = center.x;
      p.z = center.z;
    }
    aim(p, g.h);
    c.attacks.push(p);
    if (!delay) g.emit("cantor", p);
    return p;
  }
  function call(g) {
    const c = g.finale,
      seq = orders[c.phase],
      kind = seq[c.turn % seq.length];
    const sign = g.rank > 1 && (Math.floor(c.turn / 2) + c.phase) % 2 ? -1 : 1;
    prepare(g, kind, sign);
    if (kind === 1 && g.rank === 3) prepare(g, 1, -sign, 0.87);
    if (kind === 2 && g.rank === 3) prepare(g, 0, -sign, 2.48);
    c.next = ([4.56, 3.91, 4.57][kind] + (g.rank === 3 && kind !== 0 ? 0.48 : 0)) * (g.s.saga.aid ? 1.21 : 1);
    c.turn++;
  }
  function crack(g, e, p) {
    if (p.caught) return;
    const c = g.finale;
    p.caught = true;
    c.window = Math.max(c.window, 3.72);
    c.wake = 0.66;
    c.openings++;
    c.links[p.kind]++;
    c.solved |= 1 << p.kind;
    e.flash = 0.16;
    g.emit("crack", { kind: p.kind, x: e.x, z: e.z });
  }
  // A solid hit on the stay takes priority over any hit on the knight
  // behind it. Resolve both contacts on the same swept interval. This also
  // prevents a bolt from passing through after the target steps aside.
  const sheltered = (p, e, h) => aimed(p, e) && along(p, h) >= along(p, e) - 0.74;
  function impact(g, e, p, origin) {
    const taken = g.tally.taken;
    g.hurt([42, 49, 48, 32][p.kind], origin, p.kind === 1 ? "claw" : "spell", e);
    const wound = g.tally.taken - taken;
    if (wound > 0) {
      g.finale.wounds[p.kind] += wound;
      g.finale.last = p.kind;
    }
  }
  function resolve(g, e, p, dt) {
    const before = position(p),
      prev = p.age;
    p.age += dt;
    if (p.age < 0) return;
    if (prev < 0) g.emit("cantor", p);
    if (prev < p.aim) aim(p, g.h);
    if (prev < p.aim && p.age >= p.aim) g.emit("fixed", p);
    if (p.age < p.wind) return;
    const h = g.h;
    if (prev < p.wind) {
      g.finale.calls[p.kind]++;
      g.emit("dischargeLock", p);
      if (p.kind === 2) {
        // The grounded strike only jumps to the clasp if the knight
        // has cleared it or timed an invulnerable dash.
        if (aimed(p, e) && (Math.hypot(p.x - h.x, p.z - h.z) > p.r || h.inv > 0)) crack(g, e, p);
        if (g.rank > 1) prepare(g, 3, 1, 0, p);
      }
    }
    if (p.spent) return;
    const now = position(p);
    if (p.kind === 1 && aimed(p, e)) {
      const screened = sheltered(p, e, h);
      const intervenes = !screened && Math.abs(across(p, h)) <= p.r && along(p, h) >= before - p.r;
      if (now >= along(p, e) && !intervenes) {
        p.spent = true;
        crack(g, e, p);
        return;
      }
      if (screened) return;
    }
    if (p.kind === 2) {
      p.spent = true;
      if (Math.hypot(p.x - h.x, p.z - h.z) <= p.r) impact(g, undefined, p, p);
      return;
    }
    const distance = p.kind === 3 ? Math.hypot(h.x - p.x, h.z - p.z) : along(p, h);
    if (distance < before - p.r || distance > now + p.r) return;
    if (p.kind === 1 && Math.abs(across(p, h)) > p.r) return;
    p.spent = true;
    if (p.kind === 0 && back(p, e, h)) {
      crack(g, e, p);
      return;
    }
    const parries = g.parries,
      deflects = g.art.parried;
    const origin = p.kind === 0 ? { x: h.x, z: h.z - p.dz * 2 } : p;
    impact(g, e, p, origin);
    if (p.kind === 1 && (g.parries > parries || g.art.parried > deflects)) crack(g, e, p);
  }
  function step(g, dt) {
    const c = g.finale,
      e = g.enemies[0];
    if (!e || e.hp <= 0 || g.result) return;
    c.window = Math.max(0, c.window - dt);
    c.wake = Math.max(0, c.wake - dt);
    c.pulse = Math.max(0, c.pulse - dt);
    c.next -= dt;
    if (c.next <= 0) call(g);
    // A thunderclap can create a ring. Start the new ring on the following
    // tick, independent of how many other projectiles are still airborne.
    const n = c.attacks.length;
    for (let i = 0; i < n && !g.result && e.hp > 0; i++) resolve(g, e, c.attacks[i], dt);
    c.attacks = c.attacks.filter((p) => p.age < p.wind + p.flight + 0.035);
  }
  // The squad already has route-specific support. Here a well timed
  // signal also keeps the broken clasp open for a second attack sequence.
  function assist(g) {
    const c = g.finale;
    if (c.window <= 0 || c.pulse > 0 || c.phase !== c.broken) return;
    c.pulse = 0.87;
    c.assists++;
    c.window = Math.min(6, c.window + 2.2);
    g.emit("tuned", c.phase);
  }
  // Prefer the front which will reach the player first. Tidal walls can
  // overlap a shock ring, and opposing batteries release at different times.
  function front(g) {
    let first = /** @type {Front|null} */ (null);
    let left = Infinity;
    for (const p of g.finale.attacks) {
      if (p.age < 0 || p.spent || p.age >= p.wind + p.flight) continue;
      const d = p.kind === 3 ? Math.hypot(g.h.x - p.x, g.h.z - p.z) : along(p, g.h);
      const travel = p.kind === 2 ? 0 : p.flight * clamp((d - p.r) / (p.kind === 3 ? 12.5 : 21.4));
      const eta = p.wind - p.age + travel;
      if (eta < left && eta >= -0.075) {
        first = p;
        left = eta;
      }
    }
    return first;
  }
  function guide(g) {
    const c = g.finale, e = g.enemies[0], h = g.h, p = front(g);
    const status = (text, tone = "") => ({ text, tone });
    if (!p || !e)
      return c.window > 0 ? status("裂隙 " + c.window.toFixed(1) + " 秒 · 全力斩击", "clear") : status("击碎金色锁座 · 借潮开裂隙");
    if (p.kind === 0)
      return back(p, e, h) ? status("借潮 · 留在青光中", "clear") : status("涌潮 · 躲进锁后的青光", "risk");
    if (p.kind === 3) return status("余震 · 迎着光环疾步穿过", "risk");
    if (p.kind === 1) {
      const paired = c.attacks.some((q) => q !== p && q.kind === 1 && q.age >= 0 && !q.spent);
      const name = paired ? "双弩" : "弩炮";
      if (sheltered(p, e, h)) return status(name + " · 锁座已挡住弩路", "clear");
      if (p.age < p.aim) return status(name + " · 绕到锁座另一侧");
      if (Math.abs(across(p, h)) > p.r)
        return aimed(p, e) ? status("弩箭已对准锁座", "clear") : status("已脱离弩路", "clear");
      return status(name + "锁定 · 横向回避", "risk");
    }
    const over = aimed(p, e);
    if (p.age < p.aim) return over ? status("引雷 · 圈变红后疾步出圈") : status("引雷 · 用光圈罩住锁座");
    if (Math.hypot(p.x - h.x, p.z - h.z) > p.r)
      return status(over ? "落雷已对准锁座" : "已脱离雷区", "clear");
    return status("雷落 · 立刻离开红圈", "risk");
  }
  function lesson(c) {
    return [
      "潮墙击中。走到锁座背对来浪的一侧，等潮水穿过青光。",
      "弩箭击中。隔着锁座面对弩炮，等箭路固定再横向闪开。",
      "落雷击中。圈仍是金色时靠近锁座，变红后疾步出圈。",
      "余震击中。雷落后留一次疾步，迎着扩散的光环穿过。",
    ][c.last] || "原有远航进度保留，回到灯台可以再试。";
  }
  return {
    initial,
    valid,
    available,
    total,
    illuminate,
    owned,
    zone,
    place,
    radius,
    ranks,
    names,
    lamps,
    begin,
    spawn,
    sever,
    settle,
    step,
    assist,
    damage,
    guide,
    lesson,
    sheltered,
    along,
    across,
    progress,
    position,
    aimed,
    back,
    points,
  };
})();
if (typeof module !== "undefined") module.exports = FrostCanto;
