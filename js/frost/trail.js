"use strict";
// Nine chambers, linked by permanent stone spans. Use the same footprint
// for collision, routing, the playable scene and the two map projections.
const FrostTrail = (() => {
  const knell = typeof module !== "undefined" ? require("./knell") : FrostKnell;
  const span = 16,
    half = 6.28,
    link = 2.07;
  const regions = [
    {
      name: "鹿影渡口",
      heirloom: "青铜船钟",
      keeper: "苔甲猎王",
      ally: "领航员诺拉",
      aura: "#91e7b9",
      line: "我认得那道划痕。这口钟原先挂在领航船的桅杆上。",
      mark: "林",
    },
    {
      name: "断链铸坊",
      heirloom: "陨铁钟锤",
      keeper: "铸链监工",
      ally: "船匠索恩",
      aura: "#ffab6e",
      line: "钟舌是我铸的。出港那晚，我还往里面塞了一张平安符。",
      mark: "火",
    },
    {
      name: "封雪书廊",
      heirloom: "星纹发条",
      keeper: "霜卷执笔者",
      ally: "抄谱师伊文",
      aura: "#aaceff",
      line: "我把那支报平安的调子，刻在发条的最后一圈了。",
      mark: "冰",
    },
  ];
  const kinds = {
    dock: ["落脚处", "去点亮两盏引航灯"],
    light: ["引航灯", "清除灯座周围的守卫"],
    guard: ["哨塔", "击败巡守与精英"],
    rescue: ["求救声", "解救船员，获得弩箭支援"],
    spring: ["清泉", "补满生命和魔力，额外获得一瓶药"],
    chest: ["沉箱", "打开遗失的宝箱"],
    vault: ["封印厅", "点亮两盏灯，再来迎战守护者"],
  };
  const affixes = ["裂地", "散射", "汲火"];
  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const gap = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z));
  const shuffle = (a, rng) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  function make(region, seed) {
    let state = seed >>> 0;
    const rng = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
    const deck = shuffle(["spring", "chest", "rescue", "guard"], rng);
    const lamps = [rng() < 0.5 ? 0 : 3, rng() < 0.5 ? 2 : 5];
    // One side will contain two rooms of interest even if both lamps are
    // close to the entrance. Avoid two identical paths to the vault.
    const rooms = Array.from({ length: 9 }, (_, id) => ({
      id,
      x: ((id % 3) - 1) * span,
      z: (Math.floor(id / 3) - 1) * span,
      kind: id === 7 ? "dock" : id === 1 ? "vault" : lamps.includes(id) ? "light" : deck.pop() || "guard",
      links: /** @type {number[]} */ ([]),
      visited: false,
      cleared: id === 7,
      known: false,
    }));
    const spans = [];
    const roots = rooms.map((r) => r.id);
    const edges = rooms.flatMap(({ id }) => [
      ...(id % 3 === 2 ? [] : [[id, id + 1]]),
      ...(id >= 6 ? [] : [[id, id + 3]]),
    ]);
    const connect = ([i, j]) => {
      rooms[i].links.push(j);
      rooms[j].links.push(i);
      spans.push({
        a: i,
        b: j,
        x: (rooms[i].x + rooms[j].x) / 2,
        z: (rooms[i].z + rooms[j].z) / 2,
        vertical: j - i === 3,
      });
    };
    const extra = [];
    for (const edge of shuffle(edges, rng)) {
      const [i, j] = edge;
      if (roots[i] === roots[j]) extra.push(edge);
      else {
        connect(edge);
        const old = roots[j];
        roots.forEach((id, k) => {
          if (id === old) roots[k] = roots[i];
        });
      }
    }
    // Add two loops so an unlit vault never blocks progress.
    connect(extra[0]);
    connect(extra[1]);
    const trail = {
      seed,
      region,
      rooms,
      spans,
      active: -1,
      night: /** @type {ReturnType<typeof knell.create>|null} */ (null),
      last: 7,
      lamps: 0,
      visited: 0,
      kills: 0,
      rescued: false,
      spring: false,
      chest: false,
      path: /** @type {{x:number,z:number}[]} */ ([]),
      allyCooldown: 0,
      lockedHint: false,
      wave: 0,
      visible: 0,
    };
    reveal(trail, rooms[7]);
    return trail;
  }
  function reveal(t, r) {
    if (!r.visited) {
      t.visited++;
      r.visited = r.known = true;
      for (const id of r.links) t.rooms[id].known = true;
      t.visible++;
    }
    t.last = r.id;
  }
  function nearest(t, x, z) {
    const i = Math.max(0, Math.min(2, Math.round(x / span) + 1));
    const j = Math.max(0, Math.min(2, Math.round(z / span) + 1));
    return t.rooms[i + 3 * j];
  }
  const platform = (dx, dz) => Math.max(dx, dz) < half && dx + dz < 2 * half - 1.33;
  function inside(t, x, z) {
    const r = t.active < 0 ? nearest(t, x, z) : t.rooms[t.active];
    const u = x - r.x,
      v = z - r.z;
    const dx = Math.abs(u),
      dz = Math.abs(v);
    if (platform(dx, dz)) return true;
    if (t.active >= 0) return false;
    return (
      (dx <= link && dz <= span / 2 && r.links.includes(r.id + (v > 0 ? 3 : -3))) ||
      (dz <= link && dx <= span / 2 && r.links.includes(r.id + (u > 0 ? 1 : -1)))
    );
  }
  function line(t, a, b) {
    const steps = Math.ceil(distance(a, b) * 4);
    for (let i = 1; i <= steps; i++) {
      const k = i / steps;
      if (!inside(t, a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k)) return false;
    }
    return true;
  }
  function path(t, from, to, clearedOnly = false) {
    if (!Number.isFinite(to.x) || !Number.isFinite(to.z)) return [];
    const start = nearest(t, from.x, from.z);
    const room = t.active < 0 ? nearest(t, to.x, to.z) : t.rooms[t.active];
    const end = inside(t, to.x, to.z)
      ? { x: to.x, z: to.z }
      : {
          x: room.x + Math.max(-5.49, Math.min(5.49, to.x - room.x)),
          z: room.z + Math.max(-5.49, Math.min(5.49, to.z - room.z)),
        };
    const allows = (id) => !clearedOnly || id === room.id || id === start.id || t.rooms[id].cleared;
    const clear = (a, b) => line(t, a, b) && (!clearedOnly || trace(t, a, [b]).every(allows));
    if (clear(from, end)) return [end];
    const queue = [[start.id]],
      seen = new Set([start.id]);
    for (let i = 0; i < queue.length; i++) {
      const chain = queue[i],
        id = chain[chain.length - 1];
      if (id === room.id) {
        const list = chain.map((n) => ({ x: t.rooms[n].x, z: t.rooms[n].z }));
        list.push(end);
        const points = [];
        let p = from;
        for (let j = 0; j < list.length; j++) {
          if (j < list.length - 1 && clear(p, list[j + 1])) continue;
          p = list[j];
          points.push(p);
        }
        return points;
      }
      for (const next of t.rooms[id].links)
        if (!seen.has(next) && allows(next)) {
          queue.push([...chain, next]);
          seen.add(next);
        }
    }
    return [];
  }

  // Follow the very same segments that will be consumed by the walking
  // controller. A long straight span can cross a room without having an
  // intermediate waypoint. Never infer the itinerary just from endpoints.
  function trace(t, from, points) {
    const ids = [nearest(t, from.x, from.z).id];
    let p = from;
    for (const q of points) {
      const steps = Math.max(1, Math.ceil(distance(p, q) * 4));
      for (let i = 1; i <= steps; i++) {
        const a = i / steps;
        const id = nearest(t, p.x + (q.x - p.x) * a, p.z + (q.z - p.z) * a).id;
        if (ids[ids.length - 1] !== id) ids.push(id);
      }
      p = q;
    }
    return ids;
  }
  // Map travel may take a longer chain of cleared rooms. A locked
  // vault, a live fight and unused provisions are all valid reasons
  // for leaving a short cut untouched. The destination is exempt.
  function journey(t, from, target, careful = false) {
    const direct = path(t, from, target);
    let points = direct;
    const ids = trace(t, from, direct);
    let diverted = false;
    if (careful && ids.slice(1, -1).some((id) => !t.rooms[id].cleared)) {
      const cleared = path(t, from, target, true);
      if (cleared.length) {
        points = cleared;
        diverted = true;
      }
    }
    return { points, ids: diverted ? trace(t, from, points) : ids, diverted };
  }
  function travel(g, target, careful = false) {
    const t = g.trail;
    if (!t || t.active >= 0 || g.result) return false;
    const points = careful ? journey(t, g.h, target, true).points : path(t, g.h, target);
    if (!points.length) return false;
    g.target = points.shift();
    t.path = points;
    g.lock = null;
    g.emit("mark", target);
    return true;
  }
  function begin(g, r) {
    const t = g.trail;
    t.active = r.id;
    t.path = [];
    t.wave = r.kind === "vault" ? 3 : 1;
    t.visible++;
    g.target = g.lock = null;
    g.wave = t.wave;
    g.intro = 0.78;
    g.h.mp = Math.max(55, g.h.mp);
    const angle = Math.atan2(g.h.x - r.x, g.h.z - r.z) + Math.PI;
    const final = r.kind === "vault";
    const count = final ? 3 : r.kind === "rescue" ? 4 : r.kind === "guard" ? 3 : 4 + g.zone;
    for (let i = 0; i < count; i++) {
      const boss = i === 0 && final;
      const elite = i === 0 && !boss && r.kind !== "rescue";
      const kind = boss ? 2 : i % 3 === 1 ? 1 : 0;
      const size = boss ? 6380 : elite ? 1795 : kind ? 357 : 465;
      const max = knell.scale(t, Math.round(size * (1 + g.zone * 0.83) * (1 + (g.rank - 1) * 0.33)));
      const a = angle + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.64;
      const radius = boss ? 1.7 : i === 0 ? 2.33 : 3.65;
      g.enemies.push({
        kind,
        creature: i === 2 ? g.zone + 1 : 0,
        x: r.x + Math.sin(a) * radius,
        z: r.z + Math.cos(a) * radius,
        max,
        hp: max,
        walk: 0,
        swing: 0,
        flash: 0,
        stun: 0,
        angle: a + Math.PI,
        turn: 0,
        cool: 0.66 + i * 0.25,
        elite: elite ? ((g.zone + r.id) % 3) + 1 : 0,
        pulse: 1.32,
      });
    }
    if (final && t.night) {
      const keeper = (t.night.keeper = g.enemies.find((e) => e.kind === 2 && e.hp > 0));
      keeper.reliquary = true;
    }
    g.emit("room", r);
  }
  function cache(g, room) {
    const n = g.zone;
    const slot = Math.floor(g.random() * g.s.equip.length);
    const tier = g.random() < 0.3 ? 3 : 2;
    const gear = {
      name: ["鹿角", "赤炉", "雪纹"][n] + "·" + g.s.equip[slot].name,
      tier,
      base: 12 + n * 5 + tier * 2 + g.rank * 2,
      plus: 0,
      bonus: tier * 3,
      attr: Math.floor(g.random() * 4),
      slot,
    };
    const items = g.summary.gear;
    g.collect({ x: room.x, z: room.z, gear: g.roll(gear, true, room.id) });
    // Any automatic salvage was already counted by collect.
    const before = g.s.stock[4];
    g.gain([0, 0, 0, 0, 45]);
    const gold = g.s.stock[4] - before;
    g.summary.gold += gold;
    g.trail.chest = true;
    g.emit("cache", { ...room, gold, retained: g.summary.gear > items });
  }
  function scout(g, dt, prior = g.h) {
    survey(g, dt);
    const t = g.trail;
    if (!t.night) return;
    const h = g.h,
      r = nearest(t, h.x, h.z);
    // The entry threshold is inset so a new chamber never locks the
    // player on its bridge. A guard can later knock them back to the
    // rim. A bell may reach a visited room anywhere on the actual floor.
    const onFloor = r.visited && platform(Math.abs(h.x - r.x), Math.abs(h.z - r.z));
    knell.tick(g, r, dt, prior || h, onFloor);
  }
  function survey(g, dt) {
    const t = g.trail;
    if (t.active >= 0) {
      if (t.rescued && (t.allyCooldown -= dt) <= 0 && g.intro <= 0) {
        const enemy = g.nearest(g.h);
        if (enemy) {
          t.allyCooldown = 2.65;
          g.emit("volley", { x: enemy.x, z: enemy.z, index: 0 });
          g.hit(enemy, g.attributes.attack * 2.85, "volley");
        }
      }
      return;
    }
    const r = nearest(t, g.h.x, g.h.z);
    if (gap(r, g.h) >= 5.24) {
      t.lockedHint = false;
      return;
    }
    reveal(t, r);
    if (r.cleared) return;
    if (r.kind === "vault" && !knell.vaultOpen(t)) {
      if (!t.lockedHint) {
        g.say(t.lamps < 2 ? "封印未解 · 先点亮两盏引航灯" : "封印未解 · 先击败执铃人");
        t.lockedHint = true;
      }
      return;
    }
    t.lockedHint = false;
    if (r.kind === "vault" && distance(r, g.h) > 2.56) return;
    if (r.kind === "spring" || r.kind === "chest") {
      if (distance(r, g.h) > 2.24) return;
      r.cleared = true;
      t.visible++;
      if (r.kind === "spring") {
        g.heal(g.attributes.hp);
        g.h.mp = 100;
        g.h.pots++;
        t.spring = true;
        g.emit("spring", r);
      } else cache(g, r);
    } else begin(g, r);
  }
  function clear(g) {
    const t = g.trail,
      room = t.rooms[t.active];
    if (!room || g.result) return;
    if (t.night?.state === "enter") {
      // The room stays shut during the apparition. Do not leave a shot
      // frozen for a second, then resume it under the player's feet.
      g.shots = [];
      g.danger = [];
      g.ember = null;
      return;
    }
    const extra = knell.release(t);
    if (room.cleared && !extra) return;
    if (!extra) room.cleared = true;
    t.active = -1;
    t.visible++;
    g.shots = [];
    g.danger = [];
    g.ember = null;
    g.target = g.lock = null;
    g.drops.forEach((d) => g.collect(d));
    g.drops = [];
    if (extra) return;
    if (room.kind === "vault") {
      g.finish(true);
      return;
    }
    if (room.kind === "light") t.lamps++;
    if (room.kind === "rescue") t.rescued = true;
    g.emit("secured", room);
  }
  // Odd casts belong to the stolen instrument. The bronze bell traces a
  // double hunting line, the hammer drags before impact and the spring
  // traces a moving spiral. A breach during preparation cancels the cast.
  const specials = [
    ["回声猎阵", "两条震波向外扩散，向斜侧翻滚。"],
    ["坠锤牵引", "锁链会把你拉向锤心，落锤前向外疾步。"],
    ["倒卷星页", "弹幕交替旋转，贴着空隙横移。"],
  ];
  function instrument(g, e) {
    if (e.turn % 2 === 0) return false;
    if (knell.intercede(g, e)) return true;
    e.castTime = [1.37, 1.28, 1.662][g.zone];
    e.castLength = e.castTime;
    e.aim = e.angle;
    e.stage = 0;
    e.cool = e.castTime + 1.047;
    g.emit("instrument", e);
    return true;
  }
  function channel(g, e, dt) {
    if (!e.castTime) return false;
    e.cool -= dt;
    if (e.breach > 0) {
      e.castTime = 0;
      if (e.hammer) {
        g.danger = g.danger.filter((p) => p !== e.hammer);
        e.hammer = null;
      }
      e.cool = 0.801;
      g.emit("silenced", e);
      return false;
    }
    e.castTime = Math.max(0, e.castTime - dt);
    const elapsed = e.castLength - e.castTime;
    const length = Math.hypot(g.h.x - e.x, g.h.z - e.z);
    if (g.zone === 1) {
      if (!e.stage) {
        g.area(e, 3.278, e.castLength);
        e.stage++;
        e.hammer = g.danger.at(-1);
      }
      if (elapsed < 0.94 && length > 0.38 && length < 8 && g.h.dash <= 0 && g.h.inv <= 0) {
        const factor = (dt * Math.min(4.8, length * 2.31)) / length;
        g.moveBy(g.h, (e.x - g.h.x) * factor, (e.z - g.h.z) * factor);
      }
    } else if (g.zone === 0) {
      if (elapsed >= e.stage * 0.217 && e.stage < 6) {
        const r = 1.126 + e.stage * 1.375;
        for (const a of [e.aim, e.aim + Math.PI]) {
          const x = e.x + Math.sin(a) * r,
            z = e.z + Math.cos(a) * r;
          if (inside(g.trail, x, z)) g.area({ x, z }, 1.552, 0.65);
        }
        e.stage++;
      }
    } else if (elapsed >= 0.223 + e.stage * 0.211 && e.stage < 7) {
      for (let j = 0; j < 4; j++)
        g.fire(e, e.aim + j * Math.PI * 0.5 + e.stage * 0.289, 4.05 + e.stage * 0.2);
      e.stage++;
    }
    if (!e.castTime) {
      e.swing = 0.55;
      e.hammer = null;
    }
    return true;
  }
  function ability(g, e, dt) {
    if (!e.elite || (e.pulse -= dt) > 0) return;
    e.pulse = 3.4;
    if (e.elite === 1) {
      const a = Math.atan2(g.h.x - e.x, g.h.z - e.z);
      for (let i = 1; i <= 4; i++)
        g.area({ x: e.x + Math.sin(a) * 1.8 * i, z: e.z + Math.cos(a) * 1.8 * i }, 1.23, 0.52 + i * 0.16);
    } else if (e.elite === 2) {
      const a = Math.atan2(g.h.x - e.x, g.h.z - e.z);
      for (let i = -2; i <= 2; i++) g.fire(e, a + i * 0.37, 4.9);
    } else {
      g.area(g.h, 2, 0.73);
      e.hp = Math.min(e.max, e.hp + Math.floor(e.max * 0.06));
    }
    g.emit("elite", e);
  }
  function recover(g) {
    const t = g.trail,
      a = g.s.saga;
    a.recovered[g.zone] = Math.min(999999999, a.recovered[g.zone] + 1);
    if (t.rescued) a.crew |= 1 << g.zone;
  }
  return {
    span,
    half,
    link,
    regions,
    kinds,
    affixes,
    vaultOpen: knell.vaultOpen,
    specials,
    instrument,
    channel,
    make,
    reveal,
    nearest,
    inside,
    line,
    path,
    journey,
    travel,
    scout,
    clear,
    ability,
    recover,
  };
})();
if (typeof module !== "undefined") module.exports = FrostTrail;
