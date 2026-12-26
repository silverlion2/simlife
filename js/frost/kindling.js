"use strict";
// These optional lights belong to the same three arenas. Running after a
// wisp should never require a new key binding or a second hit-test in the UI.
const FrostKindling = (() => {
  const { sin, cos, hypot, min, max, PI } = Math;
  const names = ["鹿角风灯", "赤铜炉灯", "霜花航灯"];
  const tales = [
    "鹿角上有两道浅槽。孩子们用它系住船头的引路铃。",
    "灯罩熏得乌黑，底下还刻着船匠的字。「修好就回家。」",
    "融雪顺着灯柄淌下。一枚船票从夹层掉出来，终点是霜港。",
  ];
  const titles = ["林间引萤", "踏阀开炉", "借影双灯"];
  const briefs = [
    "追上两簇金萤，穿过脚下的金圈。",
    "踏上两座阀台，站稳压到底。举盾能更快压下。",
    "穿过第一道镜环，趁倒影还在赶到另一边。来不及就回来补影。",
  ];
  const initial = (follow = true) => ({ follow, best: [0, 0, 0] });
  function valid(s) {
    const k = s.kindling;
    return (
      !!k &&
      typeof k.follow === "boolean" &&
      Array.isArray(k.best) &&
      k.best.length === 3 &&
      k.best.every((v, i) => Number.isSafeInteger(v) && v >= 0 && v <= s.wins[i] && v <= s.best)
    );
  }
  const points = [
    [
      [-2.61, 1.74],
      [3.22, -2.41],
    ],
    [
      [-3.94, 1.54],
      [3.94, -1.54],
    ],
    [
      [-4.21, 1.27],
      [4.21, -1.27],
    ],
  ];
  // Positions are in the horizontal plane of the XZ arena, in metres.
  function position(z, i, t) {
    let [x, y] = points[z][i];
    if (z === 0) {
      const a = i * PI;
      x += 1.253 * sin(1.079 * t + a) + 0.231 * sin(t * 2.37);
      y += 0.895 * sin(t * 1.786 + a);
    }
    return { x, z: y };
  }
  const radii = [1.277, 1.729, 1.583];
  const windowSpan = 3.9;
  function begin(zone) {
    return {
      zone,
      age: 0,
      count: 0,
      help: false,
      boost: 0,
      mirror: 0,
      retry: 0,
      echo: null,
      heat: 0,
      occupied: false,
      nodes: [0, 1].map((i) => ({ ...position(zone, i, 0), r: radii[zone], lit: -1 })),
      waveAt: 0,
      wave: 0,
      bearer: null,
      spent: 0,
      bolt: null,
      cool: 0,
      damage: 0,
      committed: false,
      first: false,
      bonus: 0,
      best: false,
    };
  }
  // One vanguard is sturdier than the skirmishers. Health is a function of
  // region, class and difficulty, independent of the character's equipment.
  function deploy(g) {
    const k = g.kindling;
    k.waveAt = k.age;
    k.wave = g.wave;
    const boss = g.wave === 3;
    k.bearer = boss ? null : g.enemies.find((e) => e.kind === 0 && !e.buckler && !e.creature) || g.enemies[0];
    const tier = 1 + min(3, g.rank - 1) * 0.079;
    for (const e of g.enemies) {
      const m = boss
        ? [2.24, 2.88, 3.31][g.zone]
        : (e === k.bearer ? 2.11 : e.creature ? 1.66 : 1.02) * [1.31, 1.78, 1.98][g.zone];
      e.max = e.hp = Math.ceil(e.max * m * tier);
    }
  }
  function help(g) {
    const k = g.kindling;
    if (!k || k.help || k.count === 2 || g.result) return;
    k.help = true;
    k.boost = k.age;
    for (const p of k.nodes) p.r = radii[k.zone] + 0.368;
    if (k.mirror > 0) k.mirror += 1.28;
  }
  function target(k) {
    if (k.count === 2 || k.count === k.wave) return -1;
    return k.zone === 2 && k.mirror <= 0 ? 0 : k.count;
  }
  // Solve a moving segment against the radius. A long dash can cross a
  // firefly between two displayed frames. Standing on a valve still costs
  // the actual fraction of the step spent inside it.
  function overlap(a, b, p, q) {
    const x = a.x - p.x,
      z = a.z - p.z,
      ux = b.x - q.x - x,
      uz = b.z - q.z - z,
      aa = ux * ux + uz * uz,
      c = x * x + z * z - q.r * q.r;
    if (aa < 1e-12) return c <= 0 ? 1 : 0;
    const f = x * ux + z * uz,
      disc = f * f - aa * c;
    if (disc <= 0) return 0;
    const root = Math.sqrt(disc);
    return max(0, min(1, (root - f) / aa) - max(0, (-root - f) / aa));
  }
  const span = (k) => windowSpan + (k.help ? 1.28 : 0);
  const aim = (k) => k.nodes[target(k)];
  function light(g, i) {
    const k = g.kindling,
      p = k.nodes[i],
      again = k.count > i;
    k.heat = 0;
    if (k.zone === 2 && !i) {
      k.mirror = span(k);
      k.echo = { x: p.x, z: p.z, angle: g.h.angle };
    } else if (i) k.mirror = 0;
    if (again) {
      g.emit("kindle", { i, again: true, ...p });
      return;
    }
    k.count++;
    p.lit = k.age;
    g.heal(Math.ceil(g.attributes.hp * 0.122));
    g.h.mp = min(100, g.h.mp + 25);
    const to = [];
    // All flames travel through the standard hit pipeline so that deaths,
    // armour, damage accounting, hit reactions and loot happen once.
    for (const e of [...g.enemies]) {
      if (e.hp <= 0 || e.shield) continue;
      const d = hypot(e.x - p.x, e.z - p.z);
      const power = d < 4.436 ? 2.56 : 1.23;
      to.push({ x: e.x, z: e.z, boss: e.kind === 2 });
      g.hit(e, g.attributes.attack * power, "sigil", p, 0.65);
    }
    g.emit("kindle", { i, again: false, to, ...p });
  }
  // One answering shot per captured lamp. Only personal weapon contacts
  // qualify. A volley, a companion, a burn or a light cannot spend the next
  // lamp. Resolve on the combat clock, even with reduced visual effects.
  const sources = new Set([
    "blade",
    "art",
    "arrow",
    "spark",
    "riposte",
    "cross",
    "flurry",
    "salvo",
    "collapse",
    "bash",
  ]);
  function punish(g, e, source, opened) {
    const k = g.kindling;
    if (
      !k ||
      e.kind !== 2 ||
      k.bolt ||
      e.hp <= 0 ||
      !sources.has(source) ||
      !(opened || e.breach > 0) ||
      k.cool > k.age ||
      g.result ||
      k.spent >= k.count
    )
      return;
    const i = k.spent++,
      p = k.nodes[i];
    const span = 0.183 + 0.019 * hypot(e.x - p.x, e.z - p.z);
    k.bolt = { p, e, i, born: k.age, span, amount: min(g.attributes.attack * 6.89, e.max * 0.084) };
    k.cool = k.age + 1.764;
    g.emit("recallLight", { i, ...p });
  }
  function deliver(g, k) {
    const b = k.bolt;
    if (!b) return;
    if (b.e.hp <= 0 || !g.enemies.includes(b.e)) {
      k.bolt = null;
      return;
    }
    if (k.age < b.born + b.span) return;
    const e = b.e,
      hp = e.hp;
    k.bolt = null;
    g.hit(e, b.amount, "sigil", b.p, 0.92);
    const dealt = max(0, hp - max(0, e.hp));
    k.damage += dealt;
    g.emit("lightStrike", { x: e.x, z: e.z, i: b.i, dealt });
  }
  function tick(g, dt, start) {
    const k = g.kindling;
    if (!k || !(dt > 0) || g.result || g.h.hp <= 0) return;
    k.age += dt;
    deliver(g, k);
    if (k.count === 2) return;
    const active = target(k);
    // One lamp answers each of the first two contingents. A missed light
    // stays in the world. A reflection waits until its exit is open.
    if (active < 0) return;
    const q = k.nodes[active],
      p = { x: q.x, z: q.z };
    if (k.zone === 0) {
      for (let i = k.count; i < 2; i++) Object.assign(k.nodes[i], position(0, i, k.age));
    }
    const stage = overlap(start, g.h, p, q);
    k.occupied = stage > 0;
    if (k.zone === 1) {
      const pressure = (g.art.brace.raised ? 2.36 : 1) * (k.help ? 1.26 : 1);
      k.heat = max(0, k.heat + dt * ((stage * pressure) / 1.16 - (1 - stage) * 0.384));
      if (k.heat >= 1) light(g, active);
      return;
    }
    // In the court only test the portion of the last step that still has
    // a reflection. Relighting the first mirror never grants a second pulse.
    let touch = stage;
    if (k.mirror > 0) {
      if (dt > k.mirror) {
        const t = k.mirror / dt;
        touch = overlap(
          start,
          { x: start.x + (g.h.x - start.x) * t, z: start.z + (g.h.z - start.z) * t },
          p,
          q,
        );
      }
      k.mirror = max(0, k.mirror - dt);
      if (!touch && !k.mirror) {
        k.retry++;
        k.echo = null;
      }
    }
    if (touch > 0) light(g, active);
  }
  function settle(g) {
    const k = g.kindling;
    if (!k || k.committed || k.count !== 2 || k.zone !== g.zone) return 0;
    k.committed = true;
    const best = g.s.kindling.best;
    k.first = !best[k.zone];
    k.best = g.rank > best[k.zone];
    best[k.zone] = max(best[k.zone], g.rank);
    return g.rank;
  }
  function cue(k) {
    if (k.count === 2) return "双灯已明";
    if (target(k) < 0) return "击退守卫";
    if (k.zone === 0) return "穿过金萤";
    if (k.zone === 1) return k.heat > 0 ? "压阀 " + Math.floor(k.heat * 100) + "%" : "踏上阀台";
    if (k.mirror > 0) return "去对岸 " + k.mirror.toFixed(1) + " 秒";
    return k.retry ? "返回补影" : "踏入镜环";
  }
  return {
    initial,
    valid,
    begin,
    deploy,
    help,
    tick,
    punish,
    settle,
    target,
    overlap,
    span,
    aim,
    cue,
    names,
    titles,
    tales,
    briefs,
  };
})();
if (typeof module !== "undefined") module.exports = FrostKindling;
