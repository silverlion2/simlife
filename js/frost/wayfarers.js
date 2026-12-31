"use strict";
// The two traders never despawn or reset at a town visit. Both the map
// and the 3D view use the positions of the people, not the axle behind
// them. Neither a parcel nor a dialogue consumes inventory space.
const FrostWayfarers = (() => {
  const R = typeof module !== "undefined" ? require("./reach") : FrostReach;
  const { abs, atan2, cos, floor, hypot, max, min, sin, tan } = Math;
  const wrap = (a) => atan2(sin(a), cos(a));
  const clamp = (v) => min(1, max(0, v));
  const names = ["温樵", "白檀", "晚榆"];
  const limit = 1e9;
  // Parts per million of a lap. This also keeps an old save usable if
  // a later version rebuilds a bridge a few metres down the river.
  const lap = 1e6;
  const initial = () => ({ v: 1, trips: 0, order: 0, watch: [865000, 102000] });
  const nat = (n, max) => Number.isSafeInteger(n) && n >= 0 && n <= max;
  function valid(s) {
    const b = s?.wayfarers;
    return (
      !!b &&
      b.v === 1 &&
      Object.keys(b).length === 4 &&
      nat(b.trips, limit) &&
      nat(b.order, 4) &&
      (!b.order || b.trips < limit) &&
      Array.isArray(b.watch) &&
      b.watch.length === 2 &&
      nat(b.watch[0], lap - 1) &&
      nat(b.watch[1], lap - 1)
    );
  }

  // Replace each road corner with a tangent circular arc. The animal
  // walks a little further than the axle on a bend. Feeding the exact
  // same sections to the draught rig lets it plant its hooves in world
  // space, including across the nominal start point of the circuit.
  function circuit(points) {
    const legs = [];
    let walk = 0,
      length = 0,
      spin = 0;
    const corners = points.map((p, i) => {
      const a = points.at(i - 1),
        b = points[(i + 1) % points.length];
      const yaw = atan2(b.x - p.x, b.z - p.z);
      const incoming = atan2(p.x - a.x, p.z - a.z);
      const turn = wrap(yaw - incoming);
      const t = tan(abs(turn) * 0.5);
      const cut = min((i ? 3.32 : 5.73) * t, 0.43 * min(R.gap(a, p), R.gap(p, b)));
      return { yaw, incoming, cut, turn, radius: t ? cut / t : 0 };
    });
    function add(x, z, yaw, metres, turn) {
      if (metres < 1e-7) return;
      const stride = hypot(metres, turn * 0.863);
      legs.push({ x, z, yaw, metres, turn, steps: walk, at: length, heading: spin, stride });
      walk += stride;
      length += metres;
      spin += turn;
    }
    for (let i = 0; i < points.length; i++) {
      const p = points[i],
        j = (i + 1) % points.length;
      const { yaw, incoming, cut, turn, radius } = corners[i];
      add(p.x - cut * sin(incoming), p.z - cut * cos(incoming), incoming, radius * abs(turn), turn);
      add(p.x + cut * sin(yaw), p.z + cut * cos(yaw), yaw, R.gap(p, points[j]) - cut - corners[j].cut, 0);
    }
    return { legs, walk, length, spin };
  }
  const roads = R.tracks.slice(0, 2).map(circuit);
  function pose(p) {
    const m = p.haul,
      road = roads[p.id];
    const turns = floor(m.stride / road.walk),
      at = m.stride - turns * road.walk;
    let i = 0;
    while (i + 1 < road.legs.length && road.legs[i + 1].steps <= at) i++;
    const seg = road.legs[i],
      t = clamp((at - seg.steps) / seg.stride);
    m.yaw = seg.yaw + seg.turn * t;
    const u = sin(m.yaw),
      v = cos(m.yaw),
      r = seg.turn ? seg.metres / seg.turn : 0;
    m.x = seg.x + (r ? r * (cos(seg.yaw) - v) : seg.metres * t * u);
    m.z = seg.z + (r ? r * (u - sin(seg.yaw)) : seg.metres * t * v);
    m.distance = turns * road.length + seg.at + seg.metres * t;
    m.heading = turns * road.spin + seg.heading + seg.turn * t;
    m.bend = seg.turn / seg.stride;
    // Walk just off the animal's shoulder, on the inside of the lane.
    const dx = 0.83,
      dz = 0.92;
    p.x = m.x + v * dx + u * dz;
    p.z = m.z - u * dx + v * dz;
    p.yaw = m.yaw + atan2(dz * seg.turn, seg.metres - dx * seg.turn);
  }
  function start(g) {
    const s = g.s.wayfarers,
      actors = [];
    for (let id = 0; id < 2; id++) {
      const stride = (s.watch[id] / lap) * roads[id].walk;
      const haul = {
        x: 0,
        z: 0,
        yaw: 0,
        distance: 0,
        heading: 0,
        bend: 0,
        stride,
        walk: 0,
        time: 0,
        depot: 0,
        load: 1,
      };
      const p = { id, name: names[id], x: 0, z: 0, yaw: 0, walked: 0, speed: 0, hail: 0, haul };
      pose(p);
      actors.push(p);
    }
    const { x, z } = R.tracks[2][0];
    actors.push({ id: 2, name: names[2], x, z, yaw: -0.52, walked: 0, speed: 0, hail: 0, haul: null });
    return { actors, time: 0 };
  }
  const list = (g) => g.range?.convoy?.actors ?? [];
  function step(g, dt) {
    const c = g.range?.convoy;
    if (!c || g.result || !(dt > 0) || !Number.isFinite(dt)) return;
    c.time += dt;
    for (const p of c.actors) {
      p.hail = max(0, p.hail - dt);
      const m = p.haul;
      if (!m) continue;
      // Brake for a visitor without snapping the cart to a virtual stop.
      // A return from a dialogue should not send a cart racing to catch up.
      const d = R.gap(g.h, p),
        prev = m.walk;
      const goal = p.hail ? 0 : clamp((d - 4.6) * 0.5) * (p.id ? 1.317 : 1.203);
      m.walk = max(prev - 3.2 * dt, min(prev + 1.68 * dt, goal));
      m.time = c.time;
      if (!m.walk && !prev) {
        p.speed = 0;
        continue;
      }
      const x = p.x,
        z = p.z;
      m.stride += dt * (prev + m.walk) * 0.5;
      pose(p);
      const advance = hypot(p.x - x, p.z - z);
      p.walked += advance;
      p.speed = advance / dt;
      g.s.wayfarers.watch[p.id] = Math.round((m.stride / roads[p.id].walk) * lap) % lap;
    }
  }
  // Order is the receipt. 1 or 2 is the only parcel held. 3 is both
  // (western trader first), 4 is both (eastern trader first). The first
  // trader pays the freight. Re-reading any dialogue is always free.
  const jobs = [
    {
      title: "野灯",
      goods: ["松脂", "铜灯芯"],
      lines: [
        "闻闻，是山背阴处的老松。过去我娘赶夜路，只要闻到这股甜香，就知道霜港快到了。",
        "灯芯弯了三次，火才不会被横风吹灭。您看这顶针大的小孔，它会唱歌呢。",
      ],
      ask: "雾一起，两辆驴车都认不准家门。我想把这盏旧路灯重新点起来。",
      end: "听！是风在铜管里唱歌。松脂一热，连港口的猫都顺着香味跑来了。",
    },
    {
      title: "听潮",
      goods: ["芦哨", "响铜片"],
      lines: [
        "有个船工看不清灯，只认得芦荡里的水鸟。我给他做了支芦哨，劳你带去。",
        "鸟鸣单薄，雾里听不远。把这片铜卷成喇叭，芦哨就能一直吹到北门。",
      ],
      ask: "灯亮了，那个老船工却总走错岔路。让风也替他指指路吧。",
      end: "芦哨朝着码头，两长一短。昨晚那位船工，头一次走在我们所有人前面。",
    },
    {
      title: "归巢",
      goods: ["油布", "暖炉胆"],
      lines: [
        "昨晚路过，晚榆的披风都冻硬了。这块油布挡雨，叫她也替自己想想。",
        "别看它小，往炉胆里放几块炭，足够暖一整夜的手。别忘了请她歇一会儿。",
      ],
      ask: "两位行商说有东西给我，却怎么也不肯说是什么。下回遇见，替我问问？",
      end: "给我的？好。你帮我拨一下炉火，今天头一杯热茶，咱们对半分。",
    },
    {
      title: "早市",
      goods: ["麦饼", "烘豆"],
      lines: [
        "烙饼里夹了野葱。趁热裹好，碎屑归驴子，整块给看灯的人。",
        "豆子在炉边烘了一宿。磨碎了冲水，比清晨的第一声铜锣还管用。",
      ],
      ask: "早市的头几趟车天黑就出发，给赶车人备些热食吧。",
      end: "刚好赶上。车队尝过这顿早饭，纷纷说晚些再走也无妨。",
    },
    {
      title: "补辙",
      goods: ["白蜡木", "车钉"],
      lines: [
        "木头顺着纹理劈开，是上好的轮辐。别叫潮气钻进木心里。",
        "这包钉子用油纸裹了三层，放在路边再久也不会生锈。",
      ],
      ask: "车轴一坏就得摸黑回镇找人。我想在灯旁放一只修车箱。",
      end: "轮辐齐了，钉子也齐了。如今有人在路上抛锚，我也帮得上忙。",
    },
    {
      title: "迎雪",
      goods: ["毡条", "铜扣"],
      lines: [
        "驴背磨破了可没法赶路。这几条毡子再厚也不怕，先垫在鞍下。",
        "铜扣磨掉了棱角。配上厚毡，颠簸起来也伤不到牲口。",
      ],
      ask: "雪岭的寒气已经下来了。驴子们得换一副软些的挽具。",
      end: "新鞍正合适。瞧，它已经等不及再出去跑一趟了。",
    },
  ];
  const job = (b) => jobs[b.trips < 3 ? b.trips : 3 + ((b.trips - 3) % (jobs.length - 3))];
  const first = (b) => (b.order % 2 ? 0 : 1);
  const held = (b, id) => b.order >= 3 || b.order === id + 1;
  const labels = ["木材", "铁矿", "符文", "魂核", "金币"];
  function reward(b, id = first(b)) {
    const opening = b.trips < 3;
    return [id ? 0 : opening ? 12 : 6, id ? (opening ? 8 : 4) : 0, opening ? 1 : 0, 0, opening ? 16 : 9];
  }
  function next(b) {
    if (!b.order) return "先找温樵得木材 " + reward(b, 0)[0] + "，先找白檀得铁矿 " + reward(b, 1)[1] + "。";
    if (b.order < 3) {
      const i = 1 - first(b);
      return "再找" + names[i] + "取" + job(b).goods[i] + "。";
    }
    return "两件都齐了，交给霜港北门外的晚榆。";
  }
  function target(g) {
    const a = list(g),
      b = g.s.wayfarers;
    if (!a.length || b.trips === limit) return null;
    if (!b.order) return R.gap(g.h, a[0]) <= R.gap(g.h, a[1]) ? a[0] : a[1];
    return a[b.order < 3 ? 1 - first(b) : 2];
  }
  function note(g) {
    const b = g.s.wayfarers;
    if (b.trips === limit) return "路灯常明，行商已平安抵达。";
    const title = job(b).title + " · ";
    if (!b.order) return title + "两路各取一件。交货时，" + next(b);
    const parcel = b.order < 3 ? "已带" + job(b).goods[first(b)] + "。" : "";
    const pay = reward(b).flatMap((n, i) => (n ? [labels[i] + " " + n] : []));
    return title + parcel + next(b) + "报酬为" + pay.join("、") + "。";
  }
  function prompt(g, id) {
    if (!nat(id, 2)) return "";
    const b = g.s.wayfarers;
    if (b.trips === limit) return "问候";
    if (id === 2) return b.order < 3 ? "打听" + job(b).title : b.trips ? "交付两件货" : "点亮路灯";
    if (held(b, id)) return "问路";
    return "接过" + job(b).goods[id];
  }
  function farewell(g, b) {
    const pay = reward(b);
    const story = job(b).end;
    const before = g.s.stock.slice();
    b.order = 0;
    b.trips++;
    g.gain(pay);
    const text = g.s.stock.flatMap((n, i) => (n > before[i] ? [labels[i] + " +" + (n - before[i])] : []));
    return story + (text.length ? "　送回霜港　" + text.join("　") : "　霜港仓库已满。");
  }
  function interact(g, id) {
    if (!nat(id, 2) || g.result) return "";
    const p = list(g)[id];
    if (!p || !(R.gap(g.h, p) <= 3.8)) return "";
    const b = g.s.wayfarers;
    p.hail = 1.73;
    if (b.trips === limit) return "今夜，回霜港的路上处处有灯。";
    const j = job(b);
    if (id === 2) {
      if (b.order >= 3) return farewell(g, b);
      return (
        j.ask +
        (b.order
          ? next(b)
          : "西路温樵有" + j.goods[0] + "，东路白檀有" + j.goods[1] + "。按 M 看他们走到哪儿了。")
      );
    }
    if (held(b, id)) return j.goods[id] + "已经交给你了。" + next(b);
    b.order = b.order ? b.order + 2 : id + 1;
    return j.lines[id] + "　接过" + j.goods[id] + "。" + next(b);
  }
  return { initial, valid, start, step, list, prompt, interact, note, target, roads };
})();
if (typeof module !== "undefined") module.exports = FrostWayfarers;
