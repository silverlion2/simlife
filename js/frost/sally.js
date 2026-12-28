"use strict";
// The city map is the board. Only the consumables the player explicitly
// orders and the one-time harbor seals are written back to the campaign.
const FrostSally = (() => {
  const B = typeof module !== "undefined" ? require("./borough") : FrostBorough;
  const M = typeof module !== "undefined" ? require("./gatewatch") : FrostGatewatch;
  const D = typeof module !== "undefined" ? require("./sally-ground") : FrostSallyGround;
  const K = typeof module !== "undefined" ? require("./sally-skirmish") : FrostSallySkirmish;
  const { min, max, round } = Math;
  const title = "潮线之围";
  const fronts = [
    { name: "浅滩试探", hint: "西岸来袭。弩卫上塔，盾卫堵住桥头的缺口。", force: 1, might: 1 },
    { name: "雷雨夜渡", hint: "两岸都有炮螺。火圈落下前换位，再调动木工抢修。", force: 1.32, might: 1.19 },
    { name: "铁钳合围", hint: "三路合围。巨螯正面破墙，远程火力优先压制炮螺。", force: 1.62, might: 1.44 },
  ];
  const frontsAt = [
    [0, 1, 2],
    [2, 1, 0],
    [1, 0, 2],
  ];
  const spans = [
    [
      [0, 0, 0],
      [0, 0, 1, 0],
      [0, 1, 0, 2],
    ],
    [
      [0, 1, 0, 0],
      [1, 0, 0, 1, 0],
      [0, 1, 2, 0, 0, 1],
    ],
    [
      [0, 1, 0, 0, 1, 0],
      [1, 0, 0, 2, 0, 1, 0],
      [2, 1, 0, 0, 1, 2, 0, 1, 0],
    ],
  ];
  const int = (n, limit = 999999999) => Number.isSafeInteger(n) && n >= 0 && n <= limit;
  const own = new WeakMap();
  const empty = () => ({ wins: [0, 0, 0], intact: [0, 0, 0], best: [0, 0, 0] });
  const ledger = (s) => s.civic.sally || empty();
  function valid(s) {
    const a = s.civic.sally;
    if (a === undefined) return true;
    if (!a || !s.civic.open || !s.civic.edict?.last || Object.keys(a).length !== 3) return false;
    if (
      ![a.wins, a.intact, a.best].every(
        (arr) => Array.isArray(arr) && arr.length === 3 && Array.from(arr).every((n) => int(n))
      )
    )
      return false;
    return a.wins.every(
      (n, i) =>
        a.intact[i] <= n && (!n || !i || a.wins[i - 1] > 0) && a.best[i] <= 540000 && !!a.best[i] === !!n
    );
  }
  const clone = (a) => ({ ...a, wins: a.wins.slice(), intact: a.intact.slice(), best: a.best.slice() });
  function need(s, rank = 1) {
    if (!int(rank, 3) || !rank) return "请选择防守难度";
    if (!s.civic.open) return "在城政厅签署开市令";
    if (M.count(s) < 2) return "治城令下至少两名闸卫领饷当值";
    const tiles = s.civic.south?.tiles;
    const chart = tiles && B.network(tiles).fort;
    if (!chart?.parts.some((t) => t.k === 16 && chart.source[t.at] >= 0))
      return "从桥头铺路，架城门再接城墙";
    if (!chart.parts.some((t) => t.k === 18 && chart.source[t.at] >= 0)) return "在接通的城墙旁修一座烽塔";
    if (rank > 1 && !ledger(s).wins[rank - 2]) return "先守住「" + fronts[rank - 2].name + "」";
    return "";
  }
  function muster(r) {
    const list = spans[r.rank - 1][r.wave - 1];
    const order = frontsAt[r.rank - 1];
    const sides = min(3, r.rank + r.wave - 2 || 1);
    const lead = (r.wave - 1) % 3;
    return list.map((kind, j) => {
      const side = order[(lead + (j % sides)) % 3],
        at = D.shore[side];
      const stamp = j * (r.rank === 1 ? 1.83 : r.rank === 2 ? 1.54 : 1.26);
      return { kind, side, at, stamp };
    });
  }
  function plan(r) {
    r.waiting = muster(r);
    r.total = r.waiting.length;
    r.preview = r.waiting.map((p) => ({ ...p, trail: D.trail(r, p.at, p.kind) }));
  }
  function create(game, rank = 1) {
    const s = game.s;
    if (!game.town || game.result || need(s, rank)) return null;
    const favor = s.civic.edict.favor;
    const map = D.map(s);
    const r = {
      ...map,
      ...K.bombard.init(s, map),
      rank,
      wave: 1,
      time: 0,
      clock: 0,
      reprice: 0.67,
      serial: 100,
      events: [],
      foes: [],
      shots: [],
      guards: [],
      day: s.civic.day,
      favor,
      mail: !!(s.civic.saddlery && M.armed(s)),
      phase: "plan",
      waiting: [],
      preview: [],
      scars: [],
      waves: [],
      kills: 0,
      broken: 0,
      blocked: 0,
      casualties: 0,
      restored: 0,
      stored: 0,
      medics: 0,
      award: null,
      paused: false,
      speed: 1,
      boost: 1 + (favor - 50) * 0.0025,
      force: fronts[rank - 1].force,
      might: fronts[rank - 1].might,
    };
    D.connect(r);
    const n = M.count(s);
    for (const id of s.bastion.muster.order.slice(0, n)) K.guard(r, M.post(s, id, n));
    plan(r);
    own.set(r, { game, s });
    return r;
  }
  const current = (g, r) => !!r && own.get(r)?.game === g && own.get(r)?.s === g.s && g.town && !g.result;
  const active = (r) => !!r && own.has(r) && (r.phase === "plan" || r.phase === "live");
  const dispose = (r) => own.delete(r);
  function start(g, r) {
    if (!current(g, r) || r.phase !== "plan") return false;
    r.clock = 0;
    r.phase = "live";
    r.paused = false;
    K.event(r, r.core, "wave", r.wave);
    return true;
  }
  function assign(r, id, at) {
    if (!active(r) || !B.land(at)) return false;
    const u = r.guards.find((x) => x.id === id);
    return !!u?.hp && K.assign(r, u, at);
  }
  function special(r, id) {
    if (!active(r)) return false;
    const u = r.guards.find((x) => x.id === id);
    return K.order(r, u);
  }
  function target(r, id, enemyId) {
    if (!active(r) || r.phase !== "live") return false;
    const u = r.guards.find((a) => a.id === id),
      e = r.foes.find((p) => p.id === enemyId);
    if (!e?.hp || !u?.hp) return false;
    u.target = e.id;
    return true;
  }
  function turn(r, at) {
    if (!active(r) || !B.land(at)) return false;
    const p = r.by.get(at);
    if (!p || !K.turn(r, p)) return false;
    if (r.phase === "plan") plan(r);
    return true;
  }
  function fire(g, r, at, kind, x, z) {
    return current(g, r) && r.phase === "live" && K.bombard.order(g.s, r, at, kind, x, z, K.event);
  }
  function supply(g, r) {
    if (!current(g, r) || !active(r) || r.medics >= 2 || !r.time) return false;
    return r.guards.some((u) => u.hp < u.max) || r.core.hp < r.core.max;
  }
  function relief(g, r, meal) {
    if (!supply(g, r) || ![1, 6].includes(meal)) return false;
    const goods = g.s.civic.goods;
    if (!goods[meal] || !goods[3]) return false;
    goods[meal]--;
    goods[3]--;
    r.medics++;
    for (const u of r.guards) {
      if (!u.hp) {
        D.place(r, u);
        u.hp = 1;
        u.stun = u.down = 0;
        u.climb = 0;
        u.post = u.y > 1 ? u.at : -1;
      }
      K.repair(r, u, round(u.max * 0.44), null);
    }
    K.repair(r, r.core, 40, null);
    return true;
  }
  function settle(g, r) {
    if (
      !current(g, r) ||
      r.award ||
      r.phase !== "won" ||
      r.waves.length !== 3 ||
      r.waves.some((x) => !x.clear)
    )
      return;
    const c = g.s.civic,
      q = clone(ledger(g.s)),
      i = r.rank - 1;
    const first = !q.wins[i],
      intact = !r.broken,
      fresh = intact && !q.intact[i],
      ms = max(1, round(r.time * 1000));
    q.wins[i] = min(999999999, q.wins[i] + 1);
    if (intact) q.intact[i] = min(999999999, q.intact[i] + 1);
    const record = !q.best[i] || q.best[i] > ms;
    if (record) q.best[i] = ms;
    const seals = min(999999999 - c.seals, +first + +fresh);
    c.sally = q;
    c.seals += seals;
    r.award = { first, fresh, intact, seals, ms, record };
  }
  const receipt = (r, clear) => ({
    clear,
    elapsed: r.clock,
    remaining: r.core.hp,
    fallen: r.casualties,
    broken: r.broken,
    kills: r.kills,
  });
  function roundEnd(g, r) {
    r.waves.push(receipt(r, true));
    r.phase = r.wave === 3 ? "won" : "plan";
    if (r.phase === "won") {
      settle(g, r);
      K.event(r, r.core, "won", r.award?.seals || 0);
      return;
    }
    r.foes = [];
    r.shots = [];
    K.bombard.reset(r);
    for (const u of r.guards) {
      if (!u.hp) {
        D.place(r, u);
        u.hp = 1;
      } else if (u.path.length) {
        const destination = D.stand(r, u, u.goal);
        if (destination) D.station(r, u, u.goal);
      }
      u.hp = min(u.max, u.hp + round(u.max * 0.42));
      u.stun = u.clock = u.cooldown = u.hit = u.mend = u.special = u.down = u.climb = 0;
      u.action = null;
      u.speed = 0;
      u.post = u.y > 1 ? u.at : -1;
    }
    for (const t of r.sites) t.clock = t.turn = 0;
    r.wave++;
    r.clock = 0;
    plan(r);
    K.event(r, r.core, "rest", r.wave);
  }
  function tick(game, r, elapsed) {
    if (!current(game, r)) return 0;
    // Late deliveries from the civilian shift can replenish a paused siege.
    const magazine = game.s.civic.engine;
    if (r.guns.length && magazine) for (let i = 0; i < 3; i++) r.ammo[i] = magazine.bins[i];
    if (r.phase !== "live" || r.paused || !(elapsed > 0) || !Number.isFinite(elapsed)) return 0;
    const dt = 1 / 60;
    r.stored += min(0.4, elapsed) * r.speed;
    let advanced = 0;
    while (r.stored + 1e-9 >= dt && r.phase === "live") {
      r.stored -= dt;
      advanced += dt;
      if (K.step(r, dt)) roundEnd(game, r);
      else if (r.phase === "lost") {
        r.waves.push(receipt(r, false));
        K.event(r, r.core, "lost");
      }
    }
    if (r.phase !== "live") r.stored = 0;
    return advanced;
  }
  return {
    title,
    fronts,
    ground: D,
    war: K,
    ledger,
    valid,
    clone,
    need,
    create,
    current,
    active,
    dispose,
    start,
    assign,
    special,
    target,
    turn,
    fire,
    supply,
    relief,
    tick,
  };
})();
if (typeof module !== "undefined") module.exports = FrostSally;
