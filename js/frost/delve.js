"use strict";
// The drowned port is underneath Frost Harbor. Only the lantern archive,
// discoveries and banked wax persist. No objects from an ended dive are
// retained by the town, the patrol or the side-scrolling expedition.
const FrostDelve = (() => {
  const crates = typeof module !== "undefined" ? require("./crates") : FrostCrates;
  const C = typeof module !== "undefined" ? require("./catacomb") : FrostCatacomb;
  const H = typeof module !== "undefined" ? require("./hollows") : FrostHollows;
  const P = typeof module !== "undefined" ? require("./engram") : FrostEngram;
  const A = typeof module !== "undefined" ? require("./arsenal") : FrostArsenal;
  const D = typeof module !== "undefined" ? require("./civic") : FrostCivic;
  const { distance: dist } = C;
  const regions = [
    ["淹没的税街", "旧税关", "海雾退去时，水下传出了抛锚的声音。税街上还有人点灯。", "#93e6ca"],
    ["赤铜泵站", "黄铜水闸", "铜管在你脚下发烫。谁还在每晚为淹没的城点火？", "#ffb667"],
    ["长眠灯堂", "长明阶", "穹顶上有无数盏灯。一盏灯，是一条船的名字。", "#b7d4ff"],
  ];
  const stories = [
    [
      "缺了末行的税单",
      "我把最后三艘船写成了沉没。他们付不起通行税。赶在涨潮前，他们本来还有机会。",
      "囚车上的水手",
      "司库收走了我们所有人的灯，连小船上的桅灯也没放过。走排水渠，那里有人等。",
      "锈钥匙",
      "司库守着空库死去。铜钥匙的齿缝里还塞着三张通行证。",
    ],
    [
      "交接簿",
      "第六十七班。湖面已高过税关拱顶，排水泵还要继续开。有人裹着毛毯睡在炉边。",
      "学徒的证言",
      "我师傅把自己锁进炉心，说能多撑一夜。你听到的响声，是他在敲管子。",
      "迟到的信",
      "捎给岸上的人。别再往炉里添煤了。小船都走了。",
    ],
    [
      "圣堂婚书",
      "灯夫的女儿住在最上层，她每晚爬一百三十二级台阶为归航者点灯。",
      "守夜人的孩子",
      "如果你听见母亲还在唱，不要告诉她这里已经沉了。请把她手里的灯送回海面。",
      "第三艘船",
      "最后一盏灯熄灭，灯堂里只剩下海浪。那三条小船的船名，刻在今天霜港的第一块基石上。",
    ],
  ];
  const vows = [
    ["血债", "所有敌人生命提高 25%"],
    ["逆潮", "蒸汽口喷发更频繁，泉眼不补药"],
    ["无眠", "巡守加快 18%，磷火加快 23%"],
  ];
  const boons = [
    ["挑灯", "普攻与武器蓄力技增伤 25%"],
    ["潮铠", "所有敌袭伤害降低 19%"],
    ["白炽", "Q、E、R 的冷却缩短 28%"],
    ["引魂", "击败精英时额外拾取 2 份灯髓"],
    ["暖流", "每次击杀恢复 6% 生命和 8 点魔力"],
    ["余烬", "对生命低于 35% 的敌人增伤 38%"],
    ["巡夜", "每修好一座闸门获得 55 点护盾"],
    ["轻身", "移动加快 16%，疾步冷却缩短 26%"],
  ];
  const supplies = [
    ["旧军医箱", "补满生命，再得 2 瓶药", [0, 0, 0, 0, 31]],
    ["银丝旗", "立即获得 88 护盾和 60 战意", [0, 7, 1, 0, 12]],
    ["暗舱图", "在地图上标清所有地点", [13, 0, 3, 0, 24]],
  ];
  const seals = ["海鸥", "船钟", "桅灯"];
  const num = (x, max = 999999999) => Number.isInteger(x) && x >= 0 && x <= max;
  const bitcount = (x) => (x & 1) + ((x >> 1) & 1) + ((x >> 2) & 1);
  const lit = (g, n) => !!(g.delve?.boons & (1 << n));
  const peak = (s, floor) =>
    num(floor, 2) && (!floor || s.delve.victories[floor - 1]) ? Math.min(12, 1 + s.delve.best[floor]) : 0;
  function canEnter(s, floor, rank, hard) {
    return (
      num(rank, 12) && rank > 0 && rank <= peak(s, floor) && num(hard, 7) && (!hard || s.delve.best[0] > 0)
    );
  }
  function camp(g, floor = 0, rank = 1, hard = 0, continueDive = false) {
    const old = g.delve;
    if (!canEnter(g.s, floor, rank, hard)) return false;
    if (continueDive) {
      if (
        !old ||
        g.result !== "victory" ||
        old.floor + 1 !== floor ||
        old.hard !== hard ||
        rank !== Math.min(old.rank, peak(g.s, floor))
      )
        return false;
    } else if (!g.town || g.result) return false;
    const carry = continueDive ? old.boons : 0;
    const depth = continueDive ? old.depth + 1 : 1;
    const food = continueDive ? g.ration : -1;
    g.home();
    g.ration = continueDive ? food : D.depart(g);
    g.rank = rank;
    g.zone = floor;
    const seed = Math.floor(g.random() * 4294967296) >>> 0;
    const d = create(floor, rank, hard, seed, carry, depth);
    g.delve = d;
    const start = d.map.rooms[C.dock];
    g.combatStats = null;
    Object.assign(g.h, {
      x: start.x,
      z: start.z,
      angle: Math.PI,
      hp: g.attributes.hp,
      pots: g.attributes.pots,
    });
    g.wave = 1;
    g.recall();
    g.provisionShip();
    g.summary = { kills: 0, gear: 0, gold: 0, xp: 0, core: 0, scales: 0, glass: 0 };
    return true;
  }
  function create(floor, rank, hard, seed, boons, depth) {
    const map = C.make(floor, seed),
      rng = C.random(seed ^ 0x25719aab);
    const code = C.shuffle([0, 1, 2], rng);
    const d = {
      seed,
      floor,
      rank,
      map,
      boons,
      depth,
      hard,
      code,
      cargo: 0,
      freight: crates.load(map),
      banked: 0,
      losing: 0,
      sluices: 0,
      rooms: 1,
      kills: 0,
      rescues: 0,
      vaults: 0,
      codeAt: 0,
      relic: /** @type {any} */ (null),
      won: false,
      left: false,
      ledger: /** @type {number[]} */ ([]),
      event: 0,
      pull: /** @type {{x:number,z:number,t:number}|null} */ (null),
      fields: /** @type {any[]} */ ([]),
      path: /** @type {{x:number,z:number}[]} */ ([]),
      stations: /** @type {ReturnType<typeof station>[]} */ ([]),
      vents: /** @type {any[]} */ ([]),
      latest: /** @type {string[]} */ ([]),
      goal: -1,
    };
    const pack = C.shuffle(boonOrder(boons), rng);
    for (const r of map.rooms) {
      const u = station(r);
      d.stations.push(u);
      if (r.kind === "offering") u.choices = pack.splice(0, 2);
      spawn(d, u, rng);
    }
    for (const b of map.bridges) {
      if (
        b.a === C.keep ||
        b.b === C.dock ||
        rng() > (floor === 1 ? 0.776 : 0.452) ||
        !C.inside(map, b.x, b.z)
      )
        continue;
      const period = (hard & 2 ? 3.63 : 6.214) + rng() * 1.783;
      d.vents.push({ x: b.x, z: b.z, period, t: 1.274 + rng() * 2.138 });
    }
    return d;
  }
  function boonOrder(flags) {
    return boons.map((_, i) => i).filter((i) => !(flags & (1 << i)));
  }
  function station(room) {
    const { x, z, id, kind } = room;
    const glyphs =
      kind === "sanctum"
        ? [
            { x: x - 3.362, z: z + 1.386, id: 0 },
            { x, z: z - 3.36, id: 1 },
            { x: x + 3.362, z: z + 1.386, id: 2 },
          ]
        : [];
    return {
      room,
      x,
      z,
      id,
      kind,
      glyphs,
      done: false,
      alert: false,
      spawned: false,
      sealed: kind === "keep",
      ambush: false,
      choices: /** @type {number[]} */ ([]),
      pack: /** @type {Array<ReturnType<typeof H.unit>>} */ ([]),
    };
  }
  function spawn(d, u, rng, ambush = false) {
    const r = u.room,
      n = d.floor,
      k = u.kind;
    const list =
      k === "keep"
        ? [3 + n]
        : k === "watch"
          ? [0, 1, 2]
          : k === "sluice"
            ? [n, (n + 1) % 3, (n + 2) % 3]
            : k === "prison"
              ? [0, 1]
              : k === "vault" && ambush
                ? [2, 1, 0]
                : k === "memoir"
                  ? [rng(3), rng(3)]
                  : k === "sanctum"
                    ? [2, 2]
                    : [];
    if (n > 0 && !ambush && ["keep", "watch", "sluice"].includes(k)) list.push((n + 1) % 3);
    if (n === 2 && k === "keep") list.push(1);
    const offset = rng() * Math.PI * 2;
    for (const [i, id] of list.entries()) {
      const elite = !i && id < 3 && (k === "watch" || k === "sluice" || ambush) ? 1 + rng(3) : 0;
      const radius = id >= 3 ? 0 : i === 0 ? 2.45 : 3.877;
      // Rotate an obstructed spawn to the next clear patch on the
      // same circle. Preserve the loot stream and actual patrol home.
      for (let attempt = 0; attempt < 32; attempt++) {
        const a = offset + i * 2.39996 + (attempt * Math.PI) / 16;
        const x = u.x + Math.cos(a) * radius,
          z = u.z + Math.sin(a) * radius;
        if (!C.inside(d.map, x, z, 0.497) || u.pack.some((p) => dist(p, { x, z }) < 1.41)) continue;
        u.pack.push(H.unit(d, r, id, x, z, i, elite));
        break;
      }
    }
  }
  const alive = (u) => u.pack.some((e) => e.hp > 0);
  function assemble(g, u) {
    if (u.spawned || u.sealed || !alive(u)) return;
    u.spawned = true;
    for (const e of u.pack) if (e.hp > 0) g.enemies.push(e);
    if (u.id === C.keep) g.emit("delveKeep", u.pack[0]);
  }
  function retire(g, u) {
    if (!u.spawned) return;
    u.spawned = u.alert = false;
    g.enemies = g.enemies.filter((e) => e.pack !== u.id);
    for (const e of u.pack) {
      if (e.hp <= 0) continue;
      Object.assign(e, {
        x: e.home.x,
        z: e.home.z,
        awake: false,
        order: null,
        wind: null,
        rush: null,
        sweep: null,
        recover: 0,
        last: null,
        cool: 1,
        stun: 0,
        knockX: 0,
        knockZ: 0,
      });
      if (g.lock === e) g.lock = g.target = null;
      if (g.sight === e) g.sight = null;
    }
  }
  // Walking past a patrol does not seal the exit. Two patrols can
  // converge in a corridor. Preserve health even outside the draw range.
  function scout(g) {
    const d = g.delve,
      h = g.h;
    C.reveal(d.map, h);
    const key = C.index(h.x, h.z);
    for (const u of d.stations) {
      const distance = dist(h, u);
      if (!u.room.visited && d.map.owners[key] === u.id) {
        C.visit(d.map, u.room);
        d.event++;
      }
      if (!u.spawned) {
        if (distance < (u.kind === "keep" ? 15.673 : 19.776)) assemble(g, u);
      } else if (distance > 32 && u.pack.every((e) => e.hp <= 0 || dist(e, h) > 25)) retire(g, u);
    }
    d.rooms = d.stations.filter((u) => u.room.visited).length;
  }
  function cargo(g, q, t) {
    const d = g.delve;
    d.cargo += q;
    g.emit("delveWax", { at: t, n: q });
  }
  function note(g, i) {
    const d = g.delve,
      j = d.floor * 3 + i;
    if (d.ledger.includes(j)) return;
    d.ledger.push(j);
    g.s.delve.lore |= 1 << j;
    g.emit("inscription", { j, label: stories[d.floor][2 * i], text: stories[d.floor][2 * i + 1] });
  }
  function prize(g, u) {
    const d = g.delve;
    const q = (d.seed + u.id * 107) % A.slots.length;
    const tier = d.rank >= 3 || d.hard ? 3 : 2;
    const item = {
      ...A.blank(q),
      tier,
      attr: q % 4,
      base: 8 + 4 * d.floor + 3 * d.rank + 3 * tier,
      bonus: tier * (d.floor + 1),
    };
    const gear = g.roll(item, true, 53 + (d.seed % 997));
    gear.imprint.holes = Math.max(2, gear.imprint.holes);
    g.drops.push({ x: u.x, z: u.z, gear: item });
    g.emit("drop", item);
    d.vaults++;
    cargo(g, 3, u);
  }
  function defeat(g, e) {
    const d = g.delve,
      site = d.stations[e.pack];
    d.kills++;
    if (lit(g, 4)) {
      g.heal(Math.ceil(g.attributes.hp * 0.06));
      g.h.mp = Math.min(100, g.h.mp + 8);
    }
    if (e.elite) cargo(g, lit(g, 3) ? 3 : 1, e);
    if (alive(site)) return;
    d.map.version++;
    d.event++;
    if (site.kind === "watch") {
      site.done = true;
      cargo(g, 1, site);
    }
    if (site.kind === "vault" && site.ambush) {
      site.done = true;
      prize(g, site);
    }
    if (site.id === C.keep) {
      d.won = site.done = true;
      cargo(g, 3 + d.floor + d.rank + bitcount(d.hard) * 2 + d.depth - 1, site);
      note(g, 2);
    }
  }
  function safe(g, r = 8.21) {
    return !g.enemies.some(
      (e) => e.hp > 0 && e.awake && dist(e, g.h) < r && C.line(g.delve.map, e, g.h, 0.1),
    );
  }
  function ward(g, amount) {
    g.h.ward = Math.max(g.h.ward, amount);
    g.emit("ward", amount);
  }
  function near(g) {
    if (g.result || !g.delve) return null;
    const d = g.delve,
      h = g.h;
    let n = 3.11,
      site = /** @type {any} */ (null);
    for (const u of d.stations) {
      if (u.done || u.sealed || u.kind === "keep" || u.kind === "watch") continue;
      const spans = u.kind === "sanctum" ? u.glyphs : [u];
      for (const p of spans)
        if (dist(p, h) < n && C.line(d.map, p, h)) {
          const glyph = u.kind === "sanctum";
          if (glyph && dist(p, h) > 1.864) continue;
          n = dist(p, h);
          const lock = alive(u);
          const held = !lock && !safe(g, 6.5);
          const blocked = lock ? "先击败驻守者" : held ? "附近有追兵" : "";
          const action = glyph
            ? "触碰" + seals[p.id]
            : u.kind === "dock"
              ? "提灯撤离"
              : u.kind === "sluice"
                ? "拉动闸柄"
                : u.kind === "vault"
                  ? "开启税库 · 有埋伏"
                  : u.kind === "memoir"
                    ? "拾取手记"
                    : u.kind === "prison"
                      ? "解开枷锁"
                      : u.kind === "font"
                        ? "饮用泉水"
                        : u.kind === "trade"
                          ? "查看货物"
                          : "选择祝福";
          site = { id: u.id, kind: u.kind, at: p, choice: glyph ? p.id : -1, blocked, action };
        }
    }
    return site;
  }
  function choose(g, id, which = -1) {
    const q = near(g);
    if (!q || q.id !== id || q.blocked || g.h.dash > 0 || g.art.assault) return false;
    const d = g.delve,
      u = d.stations[id],
      s = g.s,
      v = s.delve;
    const kind = u.kind;
    if (kind === "dock") return retreat(g);
    if (kind === "offering") {
      if (!u.choices.includes(which) || lit(g, which)) return false;
      d.boons |= 1 << which;
      g.combatStats = null;
      g.say("誓灯 · " + boons[which][0] + "　" + boons[which][1]);
    } else if (kind === "trade") {
      if (!num(which, 2) || !g.spend(supplies[which][2])) return false;
      if (which === 0) {
        g.heal(g.attributes.hp);
        g.h.pots += 2;
      } else if (which === 1) {
        ward(g, 88);
        g.art.valor = Math.min(100, g.art.valor + 60);
      } else for (const p of d.stations) p.room.known = true;
      g.say("获得" + supplies[which][0]);
    } else if (kind === "sluice") {
      d.sluices++;
      cargo(g, 1, u);
      g.heal(Math.ceil(g.attributes.hp * 0.165));
      g.h.mp = 100;
      if (lit(g, 6)) ward(g, 55);
      if (d.sluices === 2) {
        C.unlock(d.map);
        const court = d.stations[C.keep];
        court.sealed = false;
        court.room.known = true;
        g.say("水位下降 · 北侧深庭大门已开");
      } else {
        for (const p of d.stations) if (p.kind === "sluice") p.room.known = true;
        g.say("第一座闸门已开 · 地图标明了另一座闸门");
      }
    } else if (kind === "sanctum") {
      if (which !== q.choice) return false;
      if (d.code[d.codeAt] !== which) {
        d.codeAt = 0;
        H.pool(g, q.at, 2.87, 1.174, 17);
        g.say("回声有误 · 离开震波，重试碑阵");
        return true;
      }
      if (++d.codeAt < 3) {
        g.say("回声相合　" + d.codeAt + " / 3");
        g.emit("tone", which);
        return true;
      }
      cargo(g, 4, u);
      ward(g, 77);
      g.say("碑阵重鸣 · 灯髓 +4，护盾 77");
    } else if (kind === "vault") {
      if (u.ambush) return false;
      u.ambush = u.alert = true;
      spawn(d, u, C.random(d.seed + 17), true);
      assemble(g, u);
      g.say("税库的看守醒了 · 杀出重围取得额外套装");
      return true;
    } else if (kind === "prison") {
      note(g, 1);
      d.rescues++;
      v.rescues = Math.min(999999999, v.rescues + 1);
      cargo(g, 2, u);
      for (const p of d.stations) if (p.kind === "vault" || p.kind === "sluice") p.room.known = true;
    } else if (kind === "memoir") {
      note(g, 0);
      cargo(g, 1, u);
      const p = d.stations.find((n) => n.kind === "sanctum");
      p.room.known = true;
    } else if (kind === "font") {
      g.heal(g.attributes.hp);
      g.h.mp = 100;
      if (!(d.hard & 2)) g.h.pots++;
      g.say(d.hard & 2 ? "恢复生命与魔力" : "恢复生命与魔力 · 药剂 +1");
    } else return false;
    u.done = true;
    d.event++;
    d.map.version++;
    g.emit("delveSite", u);
    return true;
  }
  function salvage(d, atLift) {
    return atLift ? d.cargo : Math.floor(d.cargo * 0.5);
  }
  function retreat(g) {
    const d = g.delve;
    if (!d || d.won || g.result || g.h.hp <= 0 || g.art.assault || !safe(g)) return false;
    d.left = true;
    g.finish(false);
    return true;
  }
  function settle(g, win) {
    const d = g.delve,
      s = g.s.delve;
    if (win && (!d.won || d.sluices !== 2)) return false;
    const atLift = dist(g.h, d.stations[C.dock]) < 3.11;
    d.banked = win ? d.cargo : d.left ? salvage(d, atLift) : 0;
    d.losing = d.cargo - d.banked;
    P.give(s, d.banked);
    if (d.left) s.retreats = Math.min(999999999, s.retreats + 1);
    if (win) {
      s.victories[d.floor] = Math.min(999999999, s.victories[d.floor] + 1);
      s.best[d.floor] = Math.max(s.best[d.floor], d.rank);
    }
    return true;
  }
  function tick(g, dt) {
    const d = g.delve;
    if (d.won) {
      g.finish(true);
      return;
    }
    scout(g);
    for (const p of d.vents) {
      if (dist(p, g.h) > 14) continue;
      if ((p.t -= dt) <= 0) {
        H.pool(g, p, 2.096, 1.134, 14);
        p.t += p.period;
      }
    }
    H.fields(g, dt);
  }
  function clear(g) {
    if (!g.delve) return;
    g.delve.path = [];
    g.delve.goal = -1;
  }
  function travel(g, p, goal = -1) {
    if (!g.delve || g.result || !p) return false;
    const d = g.delve;
    const path = crates.has(g, p) ? crates.path(d.map, g.h, p) : C.path(d.map, g.h, p);
    if (!path.length) return false;
    d.goal = goal;
    g.target = path.shift();
    d.path = path;
    g.lock = g.sight = null;
    g.emit("mark", p);
    return true;
  }
  // A dash or a shove can invalidate a previously clear segment. Keep
  // the destination, but rebuild the turns from the actual position.
  // Avoid re-emitting the click marker and chart discovery events.
  function redirect(g) {
    const d = g.delve,
      next = g.target;
    if (!d || g.lock || !next || C.distance(g.h, next) < 0.18 || C.line(d.map, g.h, next, 0.216)) return;
    const last = d.path.at(-1) || next;
    if (crates.has(g, next)) {
      const first = C.sweep(
        d.map,
        g.h,
        Math.atan2(next.x - g.h.x, next.z - g.h.z),
        C.distance(next, g.h),
        0.231,
      );
      if (first?.id === next.id) return;
    }
    const path = crates.has(g, last) ? crates.path(d.map, g.h, last) : C.path(d.map, g.h, last);
    g.target = path.shift() || null;
    d.path = path;
    if (!g.target) d.goal = -1;
  }
  // Surveyed destinations may be reached directly. An uncharted exit
  // only leads to the threshold of the next street. Its name, encounter
  // and position inside the street are still undiscovered.
  function destination(g, id) {
    const d = g.delve,
      site = d?.stations[id];
    if (!d || !num(id, 13) || !site || g.result || site.sealed) return null;
    if (site.room.known) return { x: site.x, z: site.z };
    if (!site.room.links.some((n) => d.map.rooms[n].visited)) return null;
    const path = C.path(d.map, g.h, site);
    let from = g.h;
    for (const to of path) {
      const steps = Math.max(1, Math.ceil(dist(from, to) / 0.351));
      for (let j = 1; j <= steps; j++) {
        const x = from.x + ((to.x - from.x) * j) / steps,
          z = from.z + ((to.z - from.z) * j) / steps;
        const slot = C.index(x, z);
        if (d.map.owners[slot] !== id || !C.inside(d.map, x, z, 0.294)) continue;
        // Be far enough over the boundary that the movement tolerance
        // cannot leave the player in the previous street.
        const owns = (dx, dz) => d.map.owners[C.index(x + dx, z + dz)] === id;
        const pad = 0.203;
        if (owns(pad, pad) && owns(-pad, pad) && owns(-pad, -pad) && owns(pad, -pad)) return { x, z };
      }
      from = to;
    }
    return null;
  }
  function approach(g, id) {
    const p = destination(g, id);
    return !!p && travel(g, p, id);
  }
  function walkTo(g, id, glyph = -1) {
    const s = g.delve?.stations[id];
    if (!num(id, 13) || !s || s.sealed || !s.room.known) return false;
    if (glyph !== -1) {
      if (!num(glyph, 2) || s.kind !== "sanctum" || s.done) return false;
      return travel(
        g,
        s.glyphs.find((p) => p.id === glyph),
        id,
      );
    }
    return travel(g, s, id);
  }
  function offense(g, e, source, origin) {
    if (!g.delve) return 1;
    return (
      (lit(g, 0) &&
      ["blade", "art", "cross", "flurry", "arrow", "spark", "salvo", "collapse", "splash"].includes(source)
        ? 1.25
        : 1) *
      (lit(g, 5) && e.hp < e.max * 0.35 ? 1.38 : 1) *
      H.guard(e, origin)
    );
  }
  const next = (g) =>
    !!g.delve &&
    camp(g, g.delve.floor + 1, Math.min(g.delve.rank, peak(g.s, g.delve.floor + 1)), g.delve.hard, true);
  return {
    regions,
    vows,
    boons,
    stories,
    supplies,
    seals,
    peak,
    canEnter,
    lit,
    camp,
    create,
    next,
    scout,
    tick,
    near,
    choose,
    defeat,
    safe,
    retreat,
    salvage,
    settle,
    cargo,
    travel,
    walkTo,
    destination,
    approach,
    redirect,
    clear,
    offense,
  };
})();
if (typeof module !== "undefined") module.exports = FrostDelve;
