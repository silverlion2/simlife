"use strict";
// Compact, deterministic stage directions. The expedition owns its clock,
// damage and every receipt. Watching or recasting a tale only changes the
// detached acting company below, including during a live squad deposit.
const FrostBallads = (() => {
  const Q = typeof module !== "undefined" ? require("./company") : FrostCompany;
  const S = typeof module !== "undefined" ? require("./seaway") : FrostSeaway;
  const books = [
    {
      title: "林深第四响",
      name: "枝铃巡守",
      rumor: "伐木人敲了三声求救。第四声，从一副鹿角里传来。",
      lines: [
        "它把路牌卷进了角里。我来割断系铃的绳结！",
        "杉树上的刻痕还新。盯紧我的箭，它能带我们找到人。",
        "铜铃里凝着一滴眼泪。等我把它冻成指路的霜。",
        "树后有人！退到我身后，让鹿角先撞这面盾。",
        "鹿角上卡着半截铁索。我打掉锁扣，别伤着它！",
        "这铃原有两只。另一只听见和弦，一定会应声。",
      ],
      alone: "又是三声。它每退一步，铃声就近一些。",
      pair: "铃舌上有伐木人的姓。失踪的那队人还活着！",
      orders: [
        ["听铃寻人", "铃在前面。照着足印，一步都别落下。", "第七道弯，伐木人提着另一只铃，笑着走出林子。"],
        ["抢渡险坡", "山坡在塌！从两道树影之间冲出去。", "林间落下一行蹄印，正好跨过塌方，通向避难棚。"],
        ["守住营火", "把铃挂到火边。守住这里，给他们留条回家的路。", "一共七双湿靴子，在营火边烤到天亮。"],
        [
          "循声埋伏",
          "藏到倒木后面，等那个偷偷收紧套索的家伙。",
          "套索割断，偷猎者留下的路标全都指向了伐木营。",
        ],
      ],
      release: "鹿低下头，铜铃从角间滑了下来。",
    },
    {
      title: "七号炉的夜班",
      name: "七号炉卫",
      rumor: "封井第六天，废炉又响了。三短一长，换班的暗号。",
      lines: [
        "先斩断锤链，等炉门抬起，听听底下还有没有人！",
        "绞盘只差一齿。给我半息，我能把箭楔进齿缝。",
        "锤头每落一下，冷风就断一次。风道在它脚下！",
        "这面盾挨得住。等锤头落下，顺势顶开炉门！",
        "三短一长，是师傅教的。我认得哪根销栓能打。",
        "听，矿井在合唱。少了最后一个低音，我来补上。",
      ],
      alone: "炉壁上刻满了正字。刻痕从里面穿出来，还是热的。",
      pair: "让开蒸汽口！下面有人正把矿灯塞上来。",
      orders: [
        ["按拍停炉", "跟着锤声走。下一拍，切断总闸。", "老班头数完最后一名矿工，亲手敲了下班钟。"],
        ["抢开风井", "趁风还没停，凿穿那层最薄的砖！", "煤灰退尽，井底第一次看见了月亮。"],
        ["接住吊笼", "沿着井口站稳。吊笼脱索了，一起接！", "升上来的矿工先把一只熟睡的小猫捧出了吊笼。"],
        [
          "截下矿车",
          "别出声。空车往井下走，回来的那辆一定载着人。",
          "车闸咬住轮轴。车斗里，几个孩子揉了揉眼睛。",
        ],
      ],
      release: "炉卫缓缓搁下铁锤。风箱里传来一声咳嗽。",
    },
    {
      title: "星图背面",
      name: "缄星仪",
      rumor: "守卷人失踪那晚，整座星殿的星星，都朝下看。",
      lines: [
        "铜环总在北面错开一寸。下一次，我用剑尖抵住它。",
        "看我的箭影。星星指的方向，比墙上的路标准。",
        "我从沉船上救起的半张图，缺的正是这一段！",
        "星光会在盾上留下字。再近一点，我好读给你们听。",
        "转轮的铆钉松了。让一颗铅弹替它站一会儿岗。",
        "每一颗星都有自己的音高。缺的那颗，在海平面以下。",
      ],
      alone: "星图下角有一句小字。把它举到灯前。",
      pair: "墨迹在纸背。这画的是海岸的倒影！",
      orders: [
        ["合拢星图", "两张图沿着子午线叠起来，缺口就对上了。", "纸背浮出一座小岛。守卷人在那里落了款。"],
        ["追逐星尾", "别等铜环停下，沿着那颗坠落的星走。", "流星停在石阶尽头，照亮守卷人留下的脚印。"],
        ["护送残卷", "让星光落到中间，别让一缕风吹进来。", "破纸在光里重新合拢，背面画着回港的航线。"],
        ["隐去月光", "把灯熄了，让它找不到我们。", "黑暗中亮起只有领航员才懂的秘密星座。"],
      ],
      release: "缄星仪旋开眼睑。那些星星，原来一直在水里。",
    },
    {
      title: "会走的灯塔",
      name: "寄灯巨螯",
      rumor: "灯塔昨夜离开了礁石。今天，整片海峡没有一艘船敢靠岸。",
      lines: [
        "灯塔在往深水退。我切开它脚边的旧缆绳！",
        "把细索系在箭上，我来把灯塔和岸连起来。",
        "等潮水落下，我会让冰托住灯座。小心那对大钳子。",
        "这是旧船的压舱板。让潮水先撞在我的盾上！",
        "灯顶的风向标卡死了。往左两寸，再开火！",
        "我这把琴也在海上漂过。老木头最懂想家的声音。",
      ],
      alone: "灯罩上有小小的爪印。它在替谁看守这盏灯？",
      pair: "礁石下还有一群小螃蟹。它在给孩子们引路。",
      orders: [
        ["领航归礁", "跟着退潮走，给它留一道浅浅的水路。", "日出时，灯塔准时回到礁顶，脚边多了一圈小脚印。"],
        ["抢在浪前", "冲过下一道浪，把缆绳套上系柱！", "灯光赶在浪头前扫过海面，迷航的渔船齐声鸣笛。"],
        [
          "守护幼群",
          "围起一块背浪的地方，等最小的那只爬上来。",
          "蟹群趴上巨螯的背。远看，像一座住满人的小镇。",
        ],
        [
          "伏在潮沟",
          "贴着潮沟等一等，看是谁一直在水下扯缆绳。",
          "一张废渔网浮上水面。网下藏着守灯人的小艇。",
        ],
      ],
      release: "巨螯收起钳子。灯塔的光，第一次照到了自己脚下。",
    },
  ];
  const threshold = Q.goals[0];
  const route = (i) => Number.isInteger(i) && i >= 0 && i < books.length;
  const ready = (s, i) => route(i) && s.company.wins[i] >= threshold;
  function signal(s) {
    if (s.wakeSignal !== undefined) return s.wakeSignal;
    const wake = S.traces(s);
    return wake ? { ...wake, marks: S.tally(s.pilot) } : null;
  }
  function decorate(s, i, plan) {
    if (
      !plan.boss ||
      plan.hunt ||
      plan.search ||
      plan.elite ||
      s.laps % 10 !== 4 ||
      s.company.wins[i] < threshold - 1
    )
      return plan;
    return { ...plan, elite: true, name: books[i].name };
  }

  // Reserve at most one transfer per exchange. A bard rests on turns 2
  // and 4. A rout, lost lantern or short hunt may end before a partner
  // acts. Never invent a hit for a missing partner.
  function cast(s, i, plan) {
    const actors = plan.actors.map((id) => ({
      id,
      rank: s.company.rank[id],
      trait: Q.skill(s, id),
      color: Q.party[id].color,
    }));
    const links = Q.measure(s, i).links;
    const actions = [];
    for (const [index, link] of links.entries()) {
      if (!link) continue;
      const { name, pair } = Q.bonds[index];
      const chances = [];
      for (let turn = 0; turn < 3; turn++) {
        const hits = plan.hits.filter((h) => h.turn === turn && pair.includes(h.id));
        if (hits.length !== 2) continue;
        const [from, to] = hits;
        const at = Math.min(from.launch, to.launch) - 0.1;
        const end = Math.max(from.at, to.at) + 0.13;
        chances.push({ name, index, turn, from, to, at, end });
      }
      if (chances.length) actions.push(chances);
    }
    const pairs = [];
    // Pairs with the fewest opportunities go first. Rotate leftovers
    // on subsequent trips so the same duo can lead or finish a fight.
    for (const choices of actions.sort((a, b) => a.length - b.length)) {
      const remaining = choices.filter((x) => !pairs.some((p) => p.turn === x.turn));
      if (remaining.length) pairs.push(remaining[(s.laps + pairs.length + i) % remaining.length]);
    }
    pairs.sort((a, b) => a.at - b.at);
    const wake = signal(s);
    const call = wake ? S.calls[wake.route] : null;
    const pair = !!call && plan.actors.includes(call.hero);
    return { actors, pairs, wake, call, pair };
  }

  // A 24-cell genuine pose sheet. Cell 11 is the point of counter
  // contact and 16 is the instant of recoil. If they overlap, keep the
  // enemy's active weapon on its target while playing the hit flash.
  function posture(plan, p, t, last, age) {
    if (last?.finish && age >= 0.077) return Math.min(23, 19 + Math.floor((age - 0.077) * 15));
    const at = plan.counters.find((q) => p >= q - 0.238 && p < q + 0.248);
    if (at !== undefined) {
      const d = p - at;
      if (d >= -0.0625) return Math.min(14, 10 + Math.floor((d + 0.0625) * 16));
      return Math.min(9, 6 + Math.max(0, Math.floor((d + 0.238) / 0.043875)));
    }
    if (last && age >= 0 && age < 0.204) return age < 0.028 ? 15 : age < 0.094 ? 16 : age < 0.153 ? 17 : 18;
    return Math.floor((((t * 6) % 6) + 6) % 6);
  }

  const duration = 22;
  const keys = [
    [0, 0],
    [3.28, 0.208],
    [6.4, 0.389],
    [9.33, 0.55],
    [12.48, 0.72],
    [15.14, 0.841],
    [15.92, 0.856],
    [17.46, 0.91],
    [duration, 1],
  ];
  function tick(time) {
    for (let n = 1; n < keys.length; n++) {
      const [t, b] = keys[n];
      if (time > t) continue;
      const [start, a] = keys[n - 1];
      return Math.max(0, a + ((b - a) * (time - start)) / (t - start));
    }
    return 1;
  }
  function sample(chapter, time) {
    const now = Number.isFinite(time) ? Math.min(duration, Math.max(0, time)) : 0;
    const { state, script } = chapter;
    state.tick = tick(now);
    chapter.time = now;
    let cue = 0;
    while (cue + 1 < script.length && script[cue + 1].at <= now) cue++;
    return script[cue];
  }

  const draft = (s) => ({ formation: s.company.formation, actors: Q.line(s) });
  // Only a short forward playback interval may produce an impact.
  // Seeking and stepping the report never call this function.
  function sound(plan, before, after) {
    if (!(after > before && after - before < 0.16)) return null;
    const crossed = (a) => before < a && after >= a;
    const hit = plan.hits.find((h) => crossed(h.at));
    if (hit) return { id: hit.id, finish: hit.finish, crit: hit.crit };
    if (plan.counters.some(crossed)) return { id: -1, finish: false, crit: plan.guard };
    if (plan.hits.some((h) => h.id === 4 && crossed(h.launch))) return { id: -2, finish: false, crit: false };
    return null;
  }
  function chapter(s, i, role = draft(s)) {
    if (!ready(s, i) || !role || !Array.isArray(role.actors) || role.actors.length !== Q.line(s).length)
      return null;
    const company = { ...s.company };
    delete company.itinerary;
    for (const [field, value] of Object.entries(company))
      if (Array.isArray(value)) company[field] = value.slice();
    if (company.weave) company.weave = { pairs: company.weave.pairs, ties: company.weave.ties.slice() };
    const wake = signal(s);
    const state = {
      route: i === 3 ? 0 : i,
      tide: { sailing: i === 3 },
      quarry: { tier: [0, 0, 0, 0] },
      // The cast page previews the chosen route's signal in isolation.
      // An actual dispatch always records the route it really sailed.
      wakeSignal: wake ? { ...wake, route: i } : null,
      company,
      badge: Q.badge(s),
      laps: 4,
      party: s.party,
      tick: 0,
      paused: false,
    };
    const troupe = { town: true, s: state };
    if (role.formation !== company.formation && !Q.choose(troupe, "formation", role.formation)) return null;
    for (const [lane, id] of role.actors.entries()) {
      if (id % 3 !== lane || (company.active[lane] !== id && !Q.choose(troupe, "active", id))) return null;
    }
    const plan = decorate(state, i, Q.encounter(state, i));
    const [front, marks, aid] = plan.actors;
    const book = books[i],
      order = book.orders[company.formation];
    const voice = (at, id, or) =>
      id === undefined
        ? { at, who: Q.party[front].name, line: or, id: front }
        : { at, who: Q.party[id].name, line: book.lines[id], id };
    const script = [
      { at: 0, who: book.title, line: book.rumor },
      voice(3.16, front, book.alone),
      voice(6.29, marks, book.alone),
      voice(9.24, aid, book.pair),
      { at: 12.39, who: Q.orders[company.formation].name + " · " + order[0], line: order[1] },
      { at: 15.95, who: book.name, line: book.release },
      { at: 18.4, who: "尾声 · " + order[0], line: order[2] },
    ];
    return { state, route: i, plan, script, chapter: true, time: 0 };
  }
  return {
    books,
    threshold,
    ready,
    signal,
    decorate,
    cast,
    posture,
    duration,
    tick,
    sample,
    sound,
    draft,
    chapter,
  };
})();
if (typeof module !== "undefined") module.exports = FrostBallads;
