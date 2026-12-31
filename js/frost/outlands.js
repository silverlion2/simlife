"use strict";
// The open Reach is one continuous combat scene. Keep the harbour save
// authoritative. Runtime steering, projectiles and NPCs are never serialized.
const FrostOutlands = (() => {
  const K = typeof module !== "undefined" ? require("./kits") : FrostKits;
  const R = typeof module !== "undefined" ? require("./reach") : FrostReach;
  const silk = typeof module !== "undefined" ? require("./road-silk") : FrostRoadSilk;
  const B = typeof module !== "undefined" ? require("./bridle") : FrostBridle;
  const trip = (typeof module !== "undefined" ? require("./foothold-plan") : FrostFootPlan).create({
    to, trail, route, travel,
  });
  const W = typeof module !== "undefined" ? require("./wayfarers") : FrostWayfarers;
  const C = typeof module !== "undefined" ? require("./camping") : FrostCamping;
  const storm = typeof module !== "undefined" ? require("./storm") : FrostStorm;
  const sky = typeof module !== "undefined" ? require("./weather") : FrostWeather;
  const D = typeof module !== "undefined" ? require("./waypost") : FrostWaypost;
  const clocks = typeof module !== "undefined" ? require("./clockwork") : FrostClockwork;
  const legend = () => (typeof module !== "undefined" ? require("./spoor") : FrostSpoor);
  const { max, min, abs, floor, ceil, sin, cos, PI } = Math;
  const { gap, sites, camps } = R,
    cap = 1e9,
    regrowth = 12,
    repopulation = 18;
  const masks = (n) => Array(n).fill(0);
  const initial = () => ({
    v: 1,
    sun: 0,
    coat: 0,
    stars: masks(3),
    tent: /** @type {ReturnType<typeof C.proposal>|null} */ (null),
    seen: masks(sites.length),
    done: masks(sites.length),
    mist: masks(24 * 20),
    where: /** @type {number[]|null} */ (null),
    hearth: 0,
    gather: masks(9),
    wins: masks(camps.length),
    down: masks(camps.length),
    due: masks(camps.length),
  });
  const nat = (n, top = cap) => Number.isSafeInteger(n) && n >= 0 && n <= top;
  const group = (a, n, top = cap) => Array.isArray(a) && a.length === n && a.every((x) => nat(x, top));
  const safe = (p) =>
    !!p && Number.isFinite(p.x) && Number.isFinite(p.z) && abs(p.x) < 126 && abs(p.z) < 108;
  const members = (c) => (c.id % 4 === 3 ? 3 : 2);
  const full = (c) => (1 << members(c)) - 1;
  function valid(s) {
    const a = s?.range,
      laps = nat(s?.laps) ? s.laps : 0;
    if (
      !a ||
      a.v !== 1 ||
      Object.keys(a).length !== (Object.hasOwn(a,"clocks") ? 15 : 14) ||
      !Number.isFinite(a.sun) ||
      a.sun < 0 ||
      a.sun >= 1 ||
      !group(a.seen, sites.length, 1) ||
      !group(a.done, sites.length, 1) ||
      !clocks.valid(a) ||
      !group(a.mist, 480, 1) ||
      !group(a.gather, 9, max(cap, laps + regrowth)) ||
      !group(a.wins, camps.length) ||
      !group(a.down, camps.length, 7) ||
      !group(a.due, camps.length, max(cap, laps + repopulation)) ||
      !group(a.stars, 3, 1) ||
      !C.unlocked(a, a.coat) ||
      !C.valid(a.tent) ||
      !hearth(s, a.hearth) ||
      (a.where !== null &&
        (!Array.isArray(a.where) || a.where.length !== 2 || !safe({ x: a.where[0], z: a.where[1] })))
    )
      return false;
    if (a.where === null) {
      if (
        a.hearth !== 0 ||
        a.sun !== 0 ||
        a.tent ||
        a.stars.some(Boolean) ||
        [a.seen, a.done, a.mist, a.wins, a.down, a.gather, a.due].some((ar) => ar.some(Boolean))
      )
        return false;
    } else if (!a.done[0] || (a.hearth !== C.id && !a.done[a.hearth])) return false;
    if (a.stars.some((n, i) => n && ward(s, i) !== 2)) return false;
    for (const p of sites) {
      if (a.done[p.id] && !a.seen[p.id]) return false;
      if (p.kind === "herb" && !!a.done[p.id] !== !!a.gather[p.id - 26]) return false;
    }
    for (const c of camps) {
      const i = c.id,
        d = a.down[i];
      if (d > full(c) || !!a.due[i] !== !!a.wins[i] || (d === full(c) && !a.wins[i])) return false;
    }
    return true;
  }
  const verbs = {
    harbor: "回到霜港",
    watch: "点燃哨火",
    inn: "点亮驿灯",
    ruin: "探查入口",
    cape: "登上海岬",
    roost: "信隼飞递",
    cache: "打开遗箱",
    cairn: "读誓石",
    herb: "采集",
  };
  const types = {
    legend: "守护地",
    tent: "行营",
    harbor: "港城",
    watch: "驿火",
    inn: "驿站",
    ruin: "秘境",
    cape: "海岬",
    roost: "信台",
    cache: "宝箱",
    cairn: "誓石",
    herb: "物产",
  };
  const tales = [
    "最年轻的猎手把银铃系在鹿角上。那一夜，狼群竟把失路的孩子一路送到河边。",
    "猎手把半枚铃藏在西岸林地，另一半留给麦浪原。两声合在一起，才是回家的路。",
    "古炉熄火前，学徒们把最后一炉铜铸成船钟。船钟响过七次，雾里才传来第一声回音。",
    "第八声从水底传来。老人把铜锁沉在谷外和海岸，等失散的船队平安归航。",
    "暴雪掩埋了山口。引航人把一封封家书钉在树上，黑色的翅膀衔走了它们。",
    "冰雪消融，渡鸦带来回信。看守人把所有人的名字刻在两只霜纹箱底。",
  ];
  const artNames = ["牧风", "燧火", "凝霜"];
  const ward = (s, q) => sites.filter((p) => p.kind === "cairn" && p.zone === q && R.done(s, p.id)).length;
  const supplies = [
    [4, 0, 0, 0, 2],
    [0, 3, 1, 0, 2],
    [0, 0, 1, 0, 5],
  ];
  const kinds = [
    "野薄荷 · 回复 18% 生命，木材 +4，金币 +2",
    "焰晶矿 · 铁矿 +3，符文 +1，金币 +2",
    "潮汐珠 · 符文 +1，金币 +5",
  ];
  const isPublic = (p) => !!p && ["harbor", "ruin", "inn", "watch", "cape", "roost"].includes(p.kind);
  const charted = (s, p) =>
    !!p && (isPublic(p) || R.seen(s, p.id) || (p.kind === "cache" && ward(s, p.zone) > 0));
  const count = (s, k = "") => sites.filter((p) => (!k || p.kind === k) && R.done(s, p.id)).length;
  const next = (s, id) => max(0, (s.range.gather[id - 26] || 0) - s.laps);
  // Whole expedition rounds settle even when a map or dialogue pauses the
  // Reach. Once the lifetime counter fills, move only pending deadlines by
  // the uncounted rounds. Never replay the individual rounds of an offline trip.
  function settle(g, overflow = 0) {
    const s = g.s;
    if (overflow > 0) {
      for (const dates of [s.range.gather, s.range.due])
        for (let i = 0; i < dates.length; i++)
          if (dates[i] > s.laps) dates[i] = max(s.laps, dates[i] - overflow);
    }
    const taken = g.range?.taken;
    if (taken) {
      for (let i = 26; i < 35; i++) taken[i] = Number(next(s, i) > 0);
    }
  }
  const band = (s) => min(3, 1 + floor(s.level / 8));
  const place = (s) => (s.range.where ? R.point(s.range.where[0], s.range.where[1]) : { ...R.spawn });
  function remember(g) {
    if (!g.range || g.range.skiff || !safe(g.h) || !R.free(g.h.x, g.h.z, 0.36)) return;
    g.s.range.where = [g.h.x, g.h.z];
  }
  // A journal clue leads to a small search area on this side of a
  // landmark. It never charts or interacts with the hidden object.
  const radius = 18;
  function trail(g,id){
    if(!g?.range||g.range.scout||g.range.skiff||!Number.isInteger(id)||!sites[id])return null;
    const p=sites[id];
    if(charted(g.s,p))return {type:"site",id};
    const door=R.door(p);
    if(!door)return null;
    const a=Math.atan2(g.h.x-p.x,g.h.z-p.z);
    const home=R.biome(p.x,p.z);
    // Find a direction with room to walk the last few metres by eye.
    // Test cheap angular scores first and skip expensive sweeps once
    // even perfect clearance would no longer improve the approach.
    const options=[];
    for(let k=0;k<48;k++){
      const offset=(k%2===1?-1:1)*Math.ceil(k/2)*PI/24;
      const x=sin(a+offset),z=cos(a+offset);
      for(const d of [15.5,13.5,12]){
        const mark={x:p.x+x*d,z:p.z+z*d,trace:id};
        if(!R.free(mark.x,mark.z,.54))continue;
        const rank=Math.abs(offset)+(R.biome(mark.x,mark.z)===home?0:11)+
          (camps.some(c=>gap(mark,c)<10)?4:0)+(15.5-d)*.084;
        options.push({mark,rank,near:{x:p.x+5*x,z:p.z+5*z}});
      }
    }
    options.sort((a,b)=>a.rank-b.rank);
    let best=null,weight=Infinity;
    for(const {mark,rank,near} of options){
      if(rank>=weight)break;
      const score=rank+(R.clear(mark,near,.95,.26)?0:8)+
        (R.clear(mark,door,.91,.26)?0:R.clear(mark,door,.45,.26)?1.1:18);
      if(score<weight&&B.path(g.h,mark).length){
        weight=score;
        best=mark;
      }
    }
    return best;
  }
  function reveal(g,p,announce=true){
    if(!p || sites[p.id]!==p || R.seen(g.s,p.id))return;
    silk.discover(g,p,announce);
    const r=g.range;
    // The player can ride past the site, approach from another angle,
    // or discover it overhead. Replace only that search marker and stop
    // the old walk before it continues away from the actual discovery.
    if(!r)return;
    const next={type:"site",id:p.id};
    if(r.pin?.trace===p.id){
      if (r.routePin === r.pin) r.routePin = next;
      r.pin = next;
    }
    if(r.arrival?.trace===p.id)r.arrival=next;
    if(r.active?.trace===p.id){
      const goal = r.active;
      endWalk(g,true);
      r.arrival=next;
      trip.arrived(g, goal);
    }
    trip.reveal(g, p.id);
  }
  function survey(g, announce = true) {
    const { h, s, range: r } = g;
    const a = s.range;
    const zone = R.biome(h.x, h.z);
    if (r.region !== zone) {
      r.region = zone;
      if (announce) {
        r.banner = 2.5;
        r.name = R.regions[zone];
      }
    }
    const i = floor(h.x / 10 + 12),
      j = floor(h.z / 10 + 10);
    for (let y = max(0, j - 1); y <= min(19, j + 1); y++)
      for (let x = max(0, i - 1); x <= min(23, i + 1); x++) a.mist[y * 24 + x] = 1;
    for (const v of sites)
      if (!a.seen[v.id] && gap(h, v) <= v.r + (v.kind === "cache" ? 5.8 : v.kind === "herb" ? 6.3 : 10.2)) {
        reveal(g,v,announce);
        if (announce && v.kind !== "herb") {
          r.name = "发现 · " + v.name;
          r.banner = 2.6;
          g.emit("rangeMark", v);
        }
      }
  }
  function hearth(s, i) {
    if (!nat(i, C.id)) return null;
    return i === C.id ? C.spot(s.range.tent) : R.warp(sites[i]) ? sites[i] : null;
  }
  const threshold = (p) => (p?.kind === "tent" ? C.mouth(p) : R.door(p));
  function start(g, mode = -1) {
    if (
      !g.town ||
      g.result ||
      g.practice ||
      (mode !== -1 && (!hearth(g.s, mode) || (mode !== 0 && mode !== C.id && !R.done(g.s, mode))))
    )
      return false;
    g.home();
    const s = g.s,
      a = s.range;
    const p = mode === -1 ? place(s) : threshold(hearth(s, mode));
    const pos = p && R.free(p.x, p.z, 0.39) ? p : threshold(hearth(s, a.hearth)) || R.spawn;
    g.zone = 0;
    g.rank = band(s);
    g.wave = 1;
    g.intro = 0;
    g.summary = { kills: 0, gear: 0, gold: 0, xp: 0, core: 0, scales: 0, glass: 0 };
    const r = (g.range = {
      time: 0,
      relay: null,
      scout: null,
      skiff: null,
      course: null,
      berth: null,
      angling: null,
      tideProbe: null,
      sun: a.sun,
      pitch: null,
      spoor: null,
      ride: saddle(PI),
      region: -1,
      banner: 3,
      name: "霜港北门",
      survey: 0,
      inv: 3,
      calm: 0,
      anger: false,
      rescue: false,
      rest: 0,
      glide: 0,
      repeat: 0.1,
      path: [],
      goal: null,
      active: null,
      trip: null,
      arrival: null,
      pin: null,
      delay: 0,
      convoy: /** @type {ReturnType<typeof W.start>|null} */ (null),
      spawned: masks(camps.length),
      taken: masks(sites.length),
      stalled: 0,
      previous: pos,
      heal: 0,
      evades: 0,
    });
    if (mode >= 0) a.hearth = mode;
    a.seen[0] = a.done[0] = 1;
    settle(g);
    for (const c of camps) if (a.down[c.id] === full(c) && a.due[c.id] <= s.laps) a.down[c.id] = 0;
    Object.assign(g.h, {
      x: pos.x,
      z: pos.z,
      angle: PI,
      hp: g.attributes.hp,
      pots: g.attributes.pots,
      inv: 1.5,
    });
    r.convoy = W.start(g);
    g.recall();
    remember(g);
    survey(g, false);
    r.name = mode >= 0 ? hearth(s, mode).name : R.regions[r.region];
    r.previous = { x: pos.x, z: pos.z };
    return true;
  }
  const northGate = { x: 0, z: -10.79 };
  const withinGate = (p) => !!p && abs(p.x) < 2.87 && p.z > -13.23 && p.z < -6.62;
  function depart(g) {
    if (!g.town || !withinGate(g.h)) return false;
    // Walking through the arch always emerges outside the matching door.
    // It does not steal the last safe rest from a previously lit inn.
    const last = g.s.range.hearth;
    if (!start(g, 0)) return false;
    g.s.range.hearth = last;
    return true;
  }
  function enterCity(g) {
    if (!C.safe(g) || !nearby(g, sites[0]) || !leave(g)) return false;
    Object.assign(g.h, { x: 0, z: -7.42, angle: 0 });
    return true;
  }
  function flush(g) {
    if (!g.range) return false;
    remember(g);
    for (const d of g.drops) g.collect(d, true);
    g.drops = [];
    return true;
  }
  function leave(g) {
    if (!flush(g)) return false;
    g.home();
    return true;
  }
  function forgetCrossing(r) {
    // Afloat, the berth is the return point even when rowing by hand.
    if (r.skiff || !r.berth) return;
    if (r.pin === r.berth) r.pin = null;
    r.berth = r.course = null;
  }
  function cancel(g) {
    if (!g.range) return;
    const r = g.range;
    forgetCrossing(r);
    r.relay = null;
    r.path.length = 0;
    r.goal = null;
    r.stalled = 0;
    r.active = null;
    r.arrival = null;
  }
  const nearby = (g, p) => gap(g.h, p) <= p.r + 2.48;
  const known = (p) => p && Number.isInteger(p.id) && sites[p.id] === p;
  const person = (g, id) => W.list(g).find((n) => n.id === id);
  function spot(g) {
    if (!g?.range || g.range.scout || g.range.skiff) return null;
    const l =
      !g.range.spoor && legend().lairs.find((p) => legend().marked(g.s, p.id) && gap(g.h, p) <= storm.interactRange(g.s,p));
    const prompt = l ? {
      npc: false, legend: true, id: l.id, name: l.name,
      verb: storm.unlocked(g.s,l.id) ? (g.s.storm.offers[l.id] ? "选择猎获" : "风暴试炼") : "查看挑战",
    } : null;
    if (l && gap(g.h, l) <= l.reach) return prompt;
    const tent = C.spot(g.s.range.tent);
    if (tent && nearby(g, tent))
      return { npc: false, tent: true, id: C.id, name: tent.name, verb: "休息 · 整备" };
    const focus = g.range.arrival || g.range.active;
    let best = Infinity,
      v = /** @type {{npc:boolean,id:number,name:string,verb:string}|null} */ (null);
    for (const p of W.list(g)) {
      const d = gap(g.h, p);
      if (d <= 3.8 && focus?.type === "npc" && focus.id === p.id)
        return { npc: true, id: p.id, name: p.name, verb: W.prompt(g, p.id) };
      if (d <= 3.8 && d < best) {
        v = { npc: true, id: p.id, name: p.name, verb: W.prompt(g, p.id) };
        best = d;
      }
    }
    for (const p of sites) {
      const d = gap(g.h, p) - p.r;
      const chosen = focus?.type === "site" && focus.id === p.id;
      if ((chosen || d < best) && d <= 2.48) {
        let verb = verbs[p.kind];
        const done = R.done(g.s, p.id);
        if (done && R.warp(p) && p.id) verb = "休息 · 传送";
        if (p.kind === "cache" && done) verb = "已取走";
        if (p.kind === "herb" && next(g.s, p.id)) verb = next(g.s, p.id) + " 轮后再生";
        v = { npc: false, id: p.id, name: p.name, verb };
        best = d;
        if (chosen) return v;
      }
    }
    return v || prompt;
  }
  function nearGoal(g, v) {
    if (v.type === "legend") {
      const l = to(g, v);
      // Walk past the last sentry's leash on the way in from the Raven
      // cairn. Keep the full five-metre prompt for manual approaches.
      return !!l && gap(g.h, l) < l.reach - 2;
    }
    if (v.type === "tent" && g.s.range.tent) return gap(g.h, C.mouth(g.s.range.tent)) < 0.75;
    if (v.type === "npc") {
      const p = person(g, v.id);
      return !!p && gap(g.h, p) < 3.15;
    }
    if (v.type === "site" && sites[v.id]) {
      const p = sites[v.id];
      if (p.id === 0 || p.r > 2.5 || p.kind === "watch") {
        // On the far side of the braking circle the door can still be
        // just out of reach. Never stop before the prompt can appear.
        return nearby(g, p) && gap(g.h, R.door(p)) < 0.81;
      }
      return nearby(g, p);
    }
    // Travel resolves a rock or water click to dry ground. Arrival must
    // use the same point, including for a camp selected by ID alone.
    return !!g.range.goal && gap(g.range.goal, g.h) < 0.55;
  }
  function to(g, v) {
    if (!g?.range || g.range.scout || g.range.skiff || g.result || !v) return null;
    if (v.type === "lane") return v === g.range.active || v === g.range.arrival ? v : null;
    if (v.type === "legend")
      return Number.isInteger(v.id) && legend().marked(g.s, v.id) ? legend().lairs[v.id] || null : null;
    if (v.type === "npc") return person(g, v.id) || null;
    if (v.type === "tent") return g.s.range.tent && v.id === C.id ? C.mouth(g.s.range.tent) : null;
    if (v.type === "site") {
      const p = sites[v.id];
      return p && charted(g.s, p) ? R.door(p) : null;
    }
    if (v.type === "camp") return camps[v.id] || null;
    return safe(v) ? B.fit(v, 6.5) : null;
  }
  // The walking solver can replace a path or stop at the bank without
  // cancelling the second leg. Any new player order cancels both legs.
  function endWalk(g, continuing) {
    const r = g.range;
    const crossing = continuing && r.berth && { berth: r.berth, course: r.course, pin: r.pin };
    g.direction(0, 0, true);
    if (crossing) Object.assign(r, crossing);
  }
  const avoiding = v=>v?.quiet??(v?.trace!=null);
  function route(g,v,q,preview=false,from=g.h){
    const direct=B.path(from,q);
    const chosen=avoiding(v);
    const alternative=preview||chosen?
      B.detour(from,q,direct,camps.filter(c=>g.s.range.down[c.id]!==full(c))):null;
    return chosen&&alternative?{way:alternative,other:direct,quiet:true}:
      {way:direct,other:alternative,quiet:false};
  }
  function travel(g, v, continuing = false) {
    const q = to(g, v);
    if (!q || !R.free(q.x, q.z, 0.39)) return false;
    const path = route(g,v,q).way;
    if (!path.length) return false;
    endWalk(g, continuing);
    g.sight = null;
    const r = g.range;
    r.path = path;
    r.active = v;
    r.delay = 1.1;
    r.stalled = 0;
    r.goal = { x: q.x, z: q.z };
    r.previous = { x: g.h.x, z: g.h.z };
    g.target = r.path.shift();
    g.emit("mark", r.goal);
    return true;
  }
  function steer(g, target) {
    const r = g.range;
    if (!g.lock) return target;
    if (g.clearSight(g.h, target)) return target;
    if (r.delay > 0 && r.detour && gap(g.h, r.detour) > 0.25) return r.detour;
    r.delay = 0.45;
    const points = B.path(g.h, target);
    r.detour = points[0] || null;
    return r.detour;
  }

  // No road event spends a campaign item. Every permanent receipt is
  // recorded before feedback is emitted. Unclaimed chests stay in place.
  function openChest(g, p) {
    const q = p.zone,
      s = g.s,
      rev = s.range;
    if (rev.done[p.id]) return "箱底刻着霜港的旧印。你已经取走了这里的装备。";
    const spare = s.bag.length < K.carry;
    if (!spare) return "行囊已满。先回城整理，箱子会留在原处。";
    const slot = [3, 6, 5, 7, 10, 8][p.id - 14];
    const label = ["巡林战靴", "麦穗护手", "赤铜肩甲", "引航腰带", "雪线项链", "渡鸦披风"][p.id - 14];
    const grade = 2;
    const gear = {
      slot,
      base: 10 + g.rank * 2,
      attr: (slot + q) % 4,
      tier: grade,
      bonus: 2 + q,
      plus: 0,
      name: "路誓·" + label,
    };
    // Caches are one pair per regional set. Ordinary roaming enemies
    // still roll against the opening tier, so later dungeon drops matter.
    g.roll(gear, true, p.id * 79, q);
    s.bag.push(gear);
    g.trophies.push(gear);
    g.summary.gear++;
    rev.done[p.id] = 1;
    return "取得 " + gear.name + " · 稀有。回港按 I 查看。寻获遗箱 " + count(s, "cache") + " / 6。";
  }
  function rune(g, p) {
    const s = g.s,
      b = s.range,
      n = p.zone;
    const first = !b.done[p.id];
    b.done[p.id] = 1;
    if (first) g.gain([0, 0, 1, 0, 10]);
    const info =
      ward(s, n) === 2
        ? ["赶路时疾步恢复更快", "击破兽群时补一瓶药剂", "休战后在野外恢复生命"][n]
        : "地图已标出两只" + sites.find((k) => k.kind === "cache" && k.zone === n)?.name;
    return (
      tales[p.id - 20] +
      " " +
      artNames[n] +
      " " +
      ward(s, n) +
      "/2 · " +
      info +
      "。" +
      (legend().unlocked(s, n) ? " 守护地已标在地图上。" : "") +
      (first ? " 符文 +1，金币 +10。" : "") +
      (clocks.running(s, p.id - 20) ? "" : " 南堤入室按 T 修「" + clocks.models[p.id - 20].name + "」。")
    );
  }
  function harvest(g, p, remaining) {
    const s = g.s,
      b = s.range;
    if (remaining) return "等远征小队再走 " + remaining + " 轮，这里就会重新长出物产。";
    b.gather[p.id - 26] = s.laps + regrowth;
    b.done[p.id] = g.range.taken[p.id] = 1;
    g.gain(supplies[p.zone]);
    if (!p.zone) g.heal(ceil(0.18 * g.attributes.hp));
    return kinds[p.zone] + "。随队远征 " + regrowth + " 轮后再生。";
  }
  function canWarp(g, id) {
    return !!(C.safe(g) && hearth(g.s, id) && (id === C.id || R.done(g.s, id)));
  }
  // Re-enter through the same camp without opening a dungeon victory
  // dialogue or starting a campaign attempt. A waystone never clears a pack.
  function warp(g, id) {
    if (!canWarp(g, id)) return false;
    return reenter(g, id);
  }
  // Both rescue and a chosen waystone change the point of departure.
  // The same visit can resume its list, but only by the player's order.
  function reenter(g, id) {
    const plan = g.range.trip;
    flush(g);
    g.home();
    if (!start(g, id)) return false;
    if (plan) {
      g.range.trip = plan;
      for (const v of plan.stops) if (v.trace != null && R.seen(g.s, v.trace)) trip.reveal(g, v.trace);
    }
    return true;
  }
  function interact(g, v) {
    if (!g?.range || g.range.scout || g.range.skiff || !v || g.result || !Number.isSafeInteger(v.id))
      return null;
    const { s, range: r } = g,
      b = s.range;
    if (v.legend) {
      const l = to(g, { type: "legend", id: v.id });
      if (!l || r.spoor || r.rescue || !(g.h.hp > 0) || gap(g.h, l) > storm.interactRange(s, l))
        return null;
      const busy = !!r.anger && !s.storm?.offers?.[l.id];
      g.direction(0, 0, true);
      const tip =
        l.move +
        " · " +
        l.hint +
        "。击败它可解锁赤麋骑装「" +
        C.coats[v.id + 1] +
        "」。走出光环可放弃，随时能回来再战。";
      return {
        v,
        p: { ...l, kind: "legend" },
        text: busy ? "先甩开追兵，再向守护兽发起挑战。" : tip,
        busy,
      };
    }
    if (v.npc) {
      const a = person(g, v.id);
      if (!a || gap(g.h, a) > 3.8) return null;
      g.direction(0, 0, true);
      off(g, false);
      const text = W.interact(g, v.id);
      return text ? { v, text } : null;
    }
    if (!!v.tent !== (v.id === C.id)) return null;
    const p = v.tent ? C.spot(b.tent) : sites[v.id];
    if (!p || !nearby(g, p)) return null;
    const q = p.zone,
      id = p.id,
      first = !R.done(s, id),
      remaining = p.kind === "herb" ? next(s, id) : 0;
    g.direction(0, 0, true);
    if (!v.tent) reveal(g,p);
    off(g, false);
    let text = "";
    if (p.kind === "cache") text = openChest(g, p);
    else if (p.kind === "cairn") text = rune(g, p);
    else if (p.kind === "herb") text = harvest(g, p, remaining);
    else if (R.warp(p) || p.kind === "tent") {
      if (r.anger) return { v, text: "还有敌人在追你。先甩开追兵，再靠近驿火。", busy: true };
      if (!v.tent) b.done[id] = 1;
      b.hearth = id;
      if (first && id && !v.tent) g.gain([5, 3, 0, 0, 10]);
      g.h.hp = g.attributes.hp;
      g.h.mp = 100;
      g.h.pots = g.attributes.pots;
      text =
        (first && id && !v.tent ? "新驿火已点亮。木材 +5，铁矿 +3，金币 +10。" : "") +
        "生命、魔力和药剂已补满。按 M 查看已点亮的驿火。";
    } else {
      b.done[id] = 1;
      if (p.kind === "roost") text = "信隼认得这里的风向。想跟着它飞一程，可以打开飞递图。";
      else if (p.kind === "ruin")
        text = g.accessible(q)
          ? "前方是" + p.name + "。你可以追随提灯入内，也可以带旗会猎。"
          : "遗迹深处的门扉紧闭。先通关" + R.names[q - 1] + "即可入内。外面的道路都可以走。";
      else text = "潮声盖过了灯塔里的钟声。三地会猎各胜一次，就能出海挑战吞帆鳐。";
    }
    remember(g);
    return { v, p, text, waiting: remaining > 0 };
  }
  const denNames = ["荆角猎群", "炉腹伏兵", "夜羽哨群"];
  function member(g, c, j) {
    const i = c.id,
      kind = j === 1 && i % 3 !== 0 ? 1 : 0;
    const creature = j === 0 ? c.zone + 1 : 0;
    const level = g.s.level;
    const elite = !!creature && members(c) > 2;
    const health = ceil(
      (creature ? (elite ? 178 : 126) : kind ? 50 : 71) * (1 + min(level - 1, 32) * 0.135)
    );
    const a = (i + 2) * 1.9 + j * 2.094;
    const x = c.x + sin(a) * 1.55,
      z = c.z + cos(a) * 1.55;
    return {
      x,
      z,
      baseX: x,
      baseZ: z,
      angle: a,
      kind,
      creature,
      elite,
      max: health,
      hp: health,
      turn: 0,
      cool: 0.84 + j * 0.27,
      flash: 0,
      walk: 0,
      swing: 0,
      stun: 0,
      // The open map has no dungeon zone change. The pack's homeland
      // travels with the actor, even when lured across a river or biome.
      province: c.zone,
      nest: i,
      member: j,
      awake: false,
      returning: false,
    };
  }
  function active(e) {
    return (e.nest !== undefined || e.legend != null) && !!e.awake && !e.returning && e.hp > 0;
  }
  function discover(g) {
    const b = g.s.range,
      r = g.range;
    for (const c of camps) {
      const id = c.id,
        d = gap(g.h, c);
      if (r.spawned[id] || b.down[id] === full(c) || d > 27) continue;
      r.spawned[id] = 1;
      for (let j = 0; j < members(c); j++) if (!(b.down[id] & (1 << j))) g.enemies.push(member(g, c, j));
    }
    if (g.enemies.length) {
      g.enemies = g.enemies.filter((e) => {
        if (e.hp <= 0 || e.nest === undefined) return true;
        const c = camps[e.nest];
        if (gap(g.h, c) > 35) {
          r.spawned[c.id] = 0;
          if (g.lock === e) g.target = g.lock = null;
          if (g.sight === e) g.sight = null;
          return false;
        }
        return true;
      });
    }
  }
  function stir(g, e) {
    if (!g.range || e.nest === undefined || g.range.rescue) return;
    for (const k of g.enemies)
      if (k.nest === e.nest) {
        k.awake = true;
        k.returning = false;
      }
    g.range.anger = true;
    g.range.calm = 0;
    off(g);
    trip.danger(g);
  }
  // Resolve awareness for the whole group before formation steering. A
  // sentry joining last must not act on an aim sampled while half asleep.
  function rally(g) {
    const r = g.range;
    for (const e of g.enemies) {
      if (e.nest === undefined || e.hp <= 0) continue;
      const d = gap(g.h, e);
      e.engaged = d <= 8.5 && g.clearSight(g.h, e);
      if (!e.awake && r.inv <= 0 && d < 5.36 && e.engaged && !D.protectedByLamps(g)) stir(g, e);
    }
    for (const e of g.enemies) {
      if (e.nest === undefined || e.hp <= 0) continue;
      const c = camps[e.nest];
      if (e.awake && (gap(g.h, c) > 13.8 || gap(e, c) > 13.3 || r.rescue)) {
        e.awake = false;
        e.returning = true;
        e.hunt = null;
        e.wind = null;
        e.landingBite = null;
        e.cool = 1.2;
        if (g.lock === e) g.target = g.lock = null;
      }
      if (!e.awake) e.engaged = false;
    }
  }
  const turning = [4.21, 5.49, 3.68, 5.97];
  function face(e, aim, dt) {
    const steering = e.squad ?? (e.pivoting ??= { rate: 0 });
    const rate = (e.kind === 1 ? 3.591 : turning[e.creature || 0]) * (e.elite ? 0.951 : 1);
    const a = rate * (e.creature === 2 ? 5.47 : 7.93);
    const F = typeof module !== "undefined" ? require("./formation") : FrostFormation;
    return F.turn(e, steering, aim, dt, rate, a, e.stun > 0 || e.swing > 0.137);
  }
  function moveSentry(g, e, dx, dz, speed, dt) {
    const residual = face(e, Math.atan2(dx, dz), dt);
    // Brake before doubling back and start on the new supporting foot.
    // Never feed a blocked step to the footfall clock.
    const target = speed * max(0, min(1, (cos(residual) + 0.043) * 1.217));
    const old = e.pace || 0;
    e.pace = e.stun > 0 ? 0 : max(old - dt * 10.64, min(target, old + dt * 6.83));
    const distance = min(Math.hypot(dx, dz), dt * e.pace);
    const x = e.x,
      z = e.z;
    g.moveBy(e, sin(e.angle) * distance, cos(e.angle) * distance);
    e.walk += Math.hypot(e.x - x, e.z - z) * 3.8;
  }
  function patrol(g, e, dt, prior = null) {
    if (e.legend != null) return legend().patrol(g, e, dt, prior);
    if (e.nest === undefined) return false;
    if (e.awake && (e.hunt || e.wind || e.landingBite || e.engaged)) {
      e.pace = 0;
      e.steer = null;
      e.wait = 0;
      return false;
    }
    const a = e.nest * 2.4 + e.member * 2.1;
    const t = g.time * 0.45 + a;
    const p = e.awake ? g.h : { x: e.baseX + cos(t) * 1.19, z: e.baseZ + sin(t * 1.6) * 1.24 };
    if (!e.awake && gap(e, p) < 0.24) {
      e.pace = 0;
      if (e.squad) e.squad.rate = 0;
      if (e.pivoting) e.pivoting.rate = 0;
      e.returning = false;
      return true;
    }
    let dx = p.x - e.x,
      dz = p.z - e.z;
    if (e.awake && !g.clearSight(e, g.h)) {
      e.wait = (e.wait || 0) - dt;
      if (e.wait <= 0) {
        e.wait = 0.85;
        const points = B.path(e, g.h);
        e.steer = points[0] || null;
      }
      if (e.steer) {
        dx = e.steer.x - e.x;
        dz = e.steer.z - e.z;
      }
    }
    moveSentry(g, e, dx, dz, e.awake ? 2.13 : e.returning ? 2.54 : 0.91, dt);
    return true;
  }
  function fallen(g, e) {
    if (g.range && e.legend != null) {
      const i = e.legend;
      const hunt=g.range.spoor;
      if (!legend().fallen(g, e)) return;
      if (hunt?.storm) {
        storm.earn(g,hunt);
        return;
      }
      g.s.range.stars[i] = 1;
      const first = g.drops.length;
      storm.reward(g,hunt);
      // The first guardian is fought once. Deliver the roll before the
      // synchronous checkpoint, leaving unrelated loot on the ground.
      for (const d of g.drops.splice(first)) g.collect(d, true);
      g.gain([0, 0, 2, 0, 25]);
      g.heal(ceil(g.attributes.hp * 0.24));
      g.range.name = "解锁骑装 · " + C.coats[i + 1];
      g.range.banner = 4.23;
      g.emit("rangeClear", e);
      g.say((hunt?.traced ? "踏印追斩 · 稀有以上　" : "") + "新骑装 · " + C.coats[i + 1] + "　返回纹章可开启风暴试炼");
      return;
    }
    if (!g.range || !Number.isInteger(e.nest)) return;
    const i = e.nest,
      c = camps[i];
    if (!c || !nat(e.member, members(c) - 1) || !g.enemies.includes(e) || e.hp > 0) return;
    const s = g.s,
      b = s.range;
    if (b.down[i] & (1 << e.member)) return;
    b.down[i] |= 1 << e.member;
    const cleared = b.down[i] === full(c);
    if (cleared) {
      // The final defeat completes a chart walk, much like talking to
      // a vendor. A separate pin or a route to another camp stays live.
      const r = g.range, goal = r.routePin;
      if (goal?.type === "camp" && goal.id === i) {
        if (r.active === goal) endWalk(g, true);
        if (r.arrival === goal) r.arrival = null;
        if (r.pin === goal) r.pin = null;
        r.routePin = null;
      }
      const first = !b.wins[i];
      b.wins[i] = min(cap, b.wins[i] + 1);
      b.due[i] = s.laps + repopulation;
      const gain = first ? [7, 4, 1, 0, 15] : [1, 1, 0, 0, 6];
      g.gain(gain);
      g.heal(ceil(0.12 * g.attributes.hp));
      if (ward(s, 1) === 2) g.h.pots = min(g.attributes.pots, g.h.pots + 1);
      g.range.banner = 2.7;
      g.range.name = (first ? "首次驱散 · " : "驱散 · ") + denNames[c.zone];
    }
    const first = g.drops.length;
    g.reward(e);
    // Mid-fight loot stays clickable. Finishing a pack brings in only
    // its remaining drops, even if a second pack has joined the fight.
    for (let j = first; j < g.drops.length; j++) g.drops[j].nest = i;
    if (cleared) {
      g.drops = g.drops.filter((d) => {
        if (d.nest !== i) return true;
        g.collect(d, true);
        return false;
      });
      g.emit("rangeClear", c);
    }
  }
  function recover(g) {
    if (!g.range || g.range.rescue) return;
    g.range.rescue = true;
    g.h.inv = 5;
  }
  function aid(g) {
    if (!g.range?.rescue) return false;
    const i = g.s.range.hearth;
    reenter(g, i);
    const p = hearth(g.s, i);
    g.emit("rangeRest", p);
    g.say("巡路人把你带回了" + p.name + "，已拾取的东西都在。");
    return true;
  }

  // The day belongs to the landscape. Resting changes the light, never the
  // idle expedition clock or the respawn timer of a collected item.
  const phases = ["暮色", "夜晚", "黎明", "白昼"];
  const phase = (t) => Math.floor(t * 4 + 0.5) % 4;
  function sundial(g, hour, name) {
    if (!g?.range || !canWarp(g, g.s.range.hearth)) return false;
    const p = hearth(g.s, g.s.range.hearth);
    if (!nearby(g, p)) return false;
    g.s.range.sun = g.range.sun = hour;
    g.range.banner = 2.6;
    g.range.name = name + " · " + p.name;
    return true;
  }
  function rest(g,n) {
    return nat(n,3) && sundial(g,n/4,phases[n]);
  }
  function waitForWeather(g,showers){
    if(!g?.range || !nat(showers,1))return false;
    const {x,z}=g.h;
    const hour=sky.watch(x,z,g.range.sun,showers);
    const next=sky.name(sky.sample(x,z,hour));
    return sundial(g,hour,phases[phase(hour)]+" · "+next);
  }
  function saddle(angle) {
    return {
      on: false,
      mix: 0,
      speed: 0,
      pace: 0,
      distance: 0,
      turn: 0,
      angle,
      rapid: false,
      vision: 0,
      lean: 0,
    };
  }
  function off(g, quick = true) {
    const a = g?.range?.ride;
    if (!a || !a.on) return false;
    a.on = false;
    a.rapid = quick;
    a.pace = 0;
    return true;
  }
  function occupied(g) {
    const a = g.art;
    return (
      !!g.range.scout ||
      !!g.range.skiff ||
      g.range.anger ||
      g.range.rescue ||
      g.evading > 0 ||
      g.lock?.hp > 0 ||
      g.sight?.hp > 0 ||
      a.held ||
      a.guard > 0 ||
      a.assault ||
      a.aim ||
      a.volley.draw ||
      (a.cut && a.cut.age < a.cut.wind + a.cut.half) ||
      g.gadget?.aim ||
      g.h.dash > 0 ||
      g.h.swing > 0
    );
  }
  function ride(g) {
    if (!g?.range || g.range.scout || g.result) return false;
    const a = g.range.ride;
    if (a.on) return off(g, false);
    if (occupied(g)) return false;
    a.on = true;
    a.angle = g.h.angle;
    a.turn = 0;
    a.pace = 0;
    a.rapid = false;
    return true;
  }
  const clamp = (x, a, b) => min(b, max(a, x));
  const bend = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  // Rotate under load and shorten the stride before a sharp turn. On a
  // planned route the ground vector follows the collision-tested segment,
  // with the animal pivoting before it steps around a tree or onto a bridge.
  function rein(g, x, z, dt) {
    const h = g.h,
      a = g.range.ride;
    const d = Math.hypot(x, z),
      angle = d ? Math.atan2(x, z) : a.angle;
    const delta = bend(angle - a.angle);
    const pivot = 5.75 - min(1, a.pace / 12) * 3.24;
    const turn = clamp(delta, -dt * pivot, dt * pivot);
    a.angle = bend(a.angle + turn);
    h.angle = a.angle;
    a.turn += ((dt > 0 ? turn / dt : 0) - a.turn) * min(1, dt * 14);
    let speed = 0;
    if (d) {
      const road = R.road(h.x, h.z);
      const run = max(D.gallop(g.s, h), 10.5 + clamp((2.5 - road) * 0.7, 0, 1) * 2.7);
      const align = clamp(1 - abs(delta - turn) * 1.04, 0, 1);
      const brake = g.target ? Math.sqrt(97 * max(0, d - 0.018)) : run;
      speed = min(run, brake) * align * clamp((a.mix - 0.26) * 1.7, 0, 1);
    }
    a.pace += clamp(speed - a.pace, -dt * 53, dt * 17.4);
    const moving = g.target && d;
    const stride = moving
      ? min(a.pace * dt, d)
      : d
        ? a.pace * dt
        : !g.range.arrival && !g.range.active
          ? a.pace * dt
          : 0;
    if (moving) {
      const pace = (stride / d) * clamp((1.15 - abs(delta - turn)) * 2.5, 0, 1);
      return { x: x * pace, z: z * pace };
    }
    return { x: sin(a.angle) * stride, z: cos(a.angle) * stride };
  }
  function mountStep(g, dt) {
    const a = g.range.ride;
    if (a.on && !g.range.scout && occupied(g)) off(g);
    a.mix = clamp(a.mix + (a.on ? dt / 0.45 : a.rapid ? -dt / 0.12 : -dt / 0.35), 0, 1);
    a.vision += clamp(a.mix - a.vision, -dt * 2.5, dt * 2.5);
    if (!a.on) a.turn *= max(0, 1 - dt * 11);
  }
  function advance(g, dx, dz, dt) {
    const a = g.range.ride;
    if (!a.on && !a.mix) {
      a.speed = 0;
      return;
    }
    const d = Math.hypot(dx, dz);
    a.distance += d;
    a.speed += (min(16, d / max(0.001, dt)) - a.speed) * min(1, dt * 19);
    if (a.on && d < 0.01 && a.pace > 1.4) a.pace *= max(0, 1 - dt * 8);
  }

  function tick(g, dt) {
    const { h, range: r, s } = g;
    if (!r || r.rescue) return;
    s.range.sun = r.sun = (r.sun + dt / sky.cycle) % 1;
    r.time += dt;
    r.inv = max(0, r.inv - dt);
    r.banner = max(0, r.banner - dt);
    r.delay = max(0, r.delay - dt);
    r.anger = g.enemies.some(active) || g.danger.some((v) => gap(v, h) < 8);
    if (r.anger) trip.danger(g);
    r.calm = r.anger ? 0 : r.calm + dt;
    if (r.spoor) legend().tick(g, dt);
    if(r.spoor?.storm||r.gust)storm.wind(g,dt);
    W.step(g, dt);
    if (s.packtrain?.slot >= 0)
      (typeof module !== "undefined" ? require("./packtrain") : FrostPacktrain).clock(g, dt);
    if (r.calm > 3 && ward(s, 2) === 2 && h.hp < g.attributes.hp) {
      r.heal += dt * g.attributes.hp * 0.035;
      if (r.heal >= 1) {
        g.heal(floor(r.heal));
        r.heal %= 1;
      }
    }
    if (!r.skiff && r.berth && !r.active && gap(h, r.berth) > 2) {
      forgetCrossing(r);
    }
    if (!r.anger && ward(s, 0) === 2) h.cd[4] = max(0, h.cd[4] - dt * 0.75);
    if (r.relay) D.step(g, dt);
    else if (r.active) {
      const goal = r.active;
      if (nearGoal(g, goal)) {
        endWalk(g, true);
        r.arrival = goal;
        if (goal.type === "npc") {
          const vendor = person(g, goal.id);
          if (vendor) vendor.hail = max(5, vendor.hail);
        }
        trip.arrived(g, goal);
      } else if (r.delay === 0 && goal.type === "npc") {
        if (!travel(g, goal, true)) g.direction(0, 0, true);
      }
    }
    r.survey -= dt;
    if (r.survey <= 0) {
      r.survey = 0.2;
      survey(g);
      discover(g);
      if (r.calm > 1.5) remember(g);
      if (r.active && !r.relay && !g.lock) {
        r.stalled = gap(r.previous, h) < 0.045 ? r.stalled + 0.2 : 0;
        r.previous = { x: h.x, z: h.z };
        if (!g.target || r.stalled > 1) {
          const intent = r.active;
          if (!travel(g, intent, true)) g.direction(0, 0, true);
        }
      }
    }
  }
  return {
    R,
    B,
    W,
    C,
    D,
    northGate,
    withinGate,
    depart,
    enterCity,
    legend,
    occupied,
    hearth,
    ride,
    off,
    rein,
    mountStep,
    advance,
    phases,
    phase,
    rest,
    waitForWeather,
    initial,
    valid,
    start,
    remember,
    trail,
    radius,
    reveal,
    leave,
    flush,
    spot,
    interact,
    canWarp,
    warp,
    known,
    charted,
    count,
    ward,
    types,
    artNames,
    denNames,
    next,
    settle,
    members,
    full,
    active,
    stir,
    rally,
    face,
    moveSentry,
    patrol,
    fallen,
    trip,
    route,
    travel,
    cancel,
    to,
    steer,
    aid,
    recover,
    tick,
  };
})();
if (typeof module !== "undefined") module.exports = FrostOutlands;
