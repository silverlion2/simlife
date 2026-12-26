"use strict";
// A reversible lesson. Each move gets a fresh practice opponent, with
// its own combat registry entry. None of these objects point into a run.
// Combat owns the attack tracks, stance duration, radii and material stats.
// The guide only seeks the clock, it never calls World.step, hit or reward.
const FrostTactics = (() => {
  const Game = typeof module !== "undefined" ? require("./model") : Frost;
  const Roads = typeof module !== "undefined" ? require("./postroad") : FrostPostroad;
  const Night = typeof module !== "undefined" ? require("./nightfall") : FrostNightfall;
  const Curfew = typeof module !== "undefined" ? require("./curfew") : FrostCurfew;
  const Keepers = typeof module !== "undefined" ? require("./regalia") : FrostRegalia;
  const R = typeof module !== "undefined" ? require("./roadborn") : FrostRoadborn;
  const M = typeof module !== "undefined" ? require("./marionette") : FrostMarionette;
  const B = typeof module !== "undefined" ? require("./boarding") : FrostBoarding;
  const S = typeof module !== "undefined" ? require("./boarding-steel") : FrostBoardSteel;
  const D = typeof module !== "undefined" ? require("./boarding-course") : FrostBoardPath;
  const T = typeof module !== "undefined" ? require("./threat") : FrostThreat;
  const { PI, min, max, hypot } = Math;
  const { clamp } = S;
  const point = (x, z) => ({ x, z });
  const smooth = (t) => t * t * (3 - 2 * t);
  const pages = {
    crown: Game.zones.slice(0, 3).map((z) => z.name),
    road: Roads.districts.map((z) => z.name),
    sea: B.roles,
    night: Night.nights.map((z, i) => ["行刑官", "镜火使", "牵灯傀师"][i]),
  };
  const menu = { crown: "王座机关", road: "北境驿路", sea: "登舰战", night: Night.place.name };
  const branches = ["crown", "road", "sea", "night"];
  const notes = {
    crown: [
      "双斧藏着一根紫杉簧。荆轮飞出去时，身后会响起第二声弦音。",
      "左右两座砧钳共用一个阀门。金属收拢之前，先听一声泄气。",
      "镜翼原有七枚冰片。他用最后一片铸了剑，镜中自此留下一道缺口。",
    ],
    road: [
      "车队在石壁下捡到一截铜角。沿着凿痕往上看，还有一道更深的。",
      "炉门只在闸刀分开时露出来。老矿工从背后敲两下就能让它停机。",
      "月光先照到低下的那片翼。再等半息，雪面上便多了一条沟。",
    ],
    sea: [
      "巨锚系在绞盘上。打空的钩也会收回来，除非先让它吃进木头。",
      "她总在点火之前拍一拍炮身。那是给对面船长的最后一次问候。",
    ],
    night: [
      "南街的面包炉灭了，斧背上的小铃却还烫手。",
      "杵落一下，街底便响两下。跟在她身后的影子怕灯火。",
      "六盏灯分悬三对丝线。每剪断一对，木偶就少一重攻势。",
    ],
  };
  const melee = [
    [
      "肩膀先扭向持斧侧，斧刃将从身侧绕向另一肩。",
      "弧形刃口有长度，往后退到斧尖以外，或提前绕到背后。",
      "横扫落空后会短暂停步。跟住后脚连击，随后让开下一轮。",
    ],
    [
      "双臂高举，锤柄指向锁定的目标，正面是落锤线。",
      "向锤柄两侧移动。锤头下坠时贴着目标纵向前移。",
      "锤面触地后不再追踪。沿侧腰贴近，留出退路。",
    ],
    [
      "霜剑贴身收回，剑尖对准你。等脚步停住再侧移。",
      "剑刃向前贯出，威胁集中在窄长的直线上。",
      "赶在剑尖收回以前从侧面进攻，避免背靠外墙。",
    ],
  ];
  const throne = [
    [
      "肩后的簧片张开，轮刃先走内线，再从外侧折返。",
      "横移让过第一程。轮刃折回时，转身面对飞来的刃口架挡。",
      "在回程精准架挡能折断机关。趁肩甲失衡，转回首领身前反打。",
    ],
    [
      "双臂给砧钳加压，发亮的肩阀在侧面露出来。",
      "向砧钳开口方向离开夹缝。留在钳口中央也会挨夹。",
      "从亮侧打中阀门能提前截断合钳。若已出招，等钳口合拢再回身。",
    ],
    [
      "镜翼展开，外圈留出一道青色缺口。先沿圆周寻找它。",
      "寒流由外向内收缩，站进缺口，让它越过脚下。",
      "沿缺口迎住寒流会破镜。镜翼收拢时可抢攻，随后注意剑线。",
    ],
  ];
  const roadside = [
    [
      "角王压低铜面，前蹄刨地。红色直道出现后方向固定。",
      "横穿角道，别往后直跑。确保身后的货车也离开这条线。",
      "扑空撞壁会晕眩。贴住侧肩反击，不要停在双角正前方。",
    ],
    [
      "鹿角压向一边，接下来会横挑面前的整段弧线。",
      "迎着扫来的角尖精准架挡，或提前退到整片扇区之外。",
      "角尖离开一侧后，沿着刚刚扫过的方向切入。",
    ],
    [
      "机身下沉，钻头对准直道。前方的车也会受击。",
      "钻杆和底盘同时前伸，向侧面撤离，别跟着钻尖后退。",
      "钻杆回缩时绕向尾部，准备在开闸时打亮炉。",
    ],
    [
      "闸刀分开后，后炉转亮。绕到背后重击一次，或接连命中两次。",
      "两刃先后合拢。第一刀过后仍有第二刀，退向背炉最稳妥。",
      "打穿亮炉可让机身失压。若未截断，等两刀全过再回身。",
    ],
    [
      "胸口光圈展开，光束会穿盾。向胸前的暗区靠近。",
      "迎着光束向内走，或绕到背后。站在远处要横越更长的弧线。",
      "射线消失后贴近反打。它可能后退拉开下一次施法的距离。",
    ],
    [
      "看两片冰翼，发亮下压的一边才有刃口。",
      "向高翼侧跑，或从下压冰翼的翼根内侧穿过去。",
      "低掠扑空会失衡，追到落点打背鳍。别让它掠过货车。",
    ],
  ];
  const loom = [
    [
      "两把剪刃一高一低。抬盾对准第一把靠近的刃口。",
      "看准刃口精准架挡即可剪断这对丝线。若已错过，留意另一刃。",
      "未能截断时，等第二刀过去再靠近。断线后这一招只剩一刀。",
    ],
    [
      "移动到青色压轮上。第一盏灯的红圈会跟着你的脚步。",
      "红圈停住就离开。让吊灯砸中压轮，别和灯一起留在圈里。",
      "命中压轮会剪断一对线。若落空，还有第二盏灯会追上来。",
    ],
    [
      "先找出发光的侧轴。从那一侧向内出手，别对着面具直砍。",
      "放线刚起就会合上轴盖。错过亮光，立即进入两条丝线之间的缺口。",
      "剪断三对灯线，承重十字会从月轮坠下。接着集中火力追击。",
    ],
  ];
  const ship = {
    hook: [
      "大钩随你转向，红线停住后再横移。让桅杆或绞盘留在钩路上。",
      "钩头飞出时会拖走人。被钩住可疾步脱身，也能让它先钩住炮长。",
      "锚钩绊住桅杆会扯开胸甲，立即抢攻。高阶复战留意未绊住的回钩。",
    ],
    sweep: [
      "绞盘放链，锚头沉向一侧。链条内圈比锚头下方安全。",
      "贴进短链内侧，或退到外圈。也可以让链条挂住甲板上的绞盘。",
      "锚头扫过后绕向内侧。让铁链绊住障碍能多争取一段反击时间。",
    ],
    winch: [
      "钩头先挂住桅杆或绞盘，随后整个人会被卷过去。",
      "横移让开肩膀的直线。只有冲锋的肩膀能伤人。",
      "借桅冲舷扑空会露出破绽，跟到绞盘旁攻击。",
    ],
    butt: [
      "近身时他把持锚侧的肩膀沉下，准备撞开你。",
      "向侧边闪开，或面对肩甲架挡。这一撞的范围比扫舷锚短。",
      "等他重新站稳前切回身侧。别一直贴在胸前。",
    ],
    load: [
      "炮长推入通条，炮口还会跟随。重击一次或连击两次可截断装填。",
      "等炮线锁定再横移。也可朝炮口精准架挡，让炮弹折返。",
      "给下一炮留出走位。高阶复战可能快速补射，别站在第一炮落点。",
    ],
    prick: [
      "炮长抽出通条，准备向前直刺。",
      "让开短直线，绕到持杆手的另一侧，或正面精准架挡。",
      "趁她收杆回身追击。不要给她走回炮位的空间。",
    ],
  };
  const echo = [
    "两张面具同时举起手臂，未显形的替身会模仿本体射出火弹。",
    "横移避开交叉火线，或走到屋角背后。瞄准替身脚下的双影。",
    "牵着街灯跑过替身一侧，用光绳扫出真身，削弱首领的保护。",
  ];

  function state() {
    return { page: "", slot: 0, rank: 1 };
  }
  function open(s, page, slot = 0, rank = 1) {
    if (!branches.includes(page) || !Number.isInteger(slot) || !pages[page][slot]) return false;
    s.page = page;
    s.slot = slot;
    s.rank = clamp(rank | 0, page === "crown" ? 2 : 1, 3);
    s.role = 2;
    s.zone = page === "night" ? Night.zone : page === "sea" ? 2 : slot;
    s.dents = 0;
    return true;
  }
  function region(s, zone) {
    if (!Number.isInteger(zone) || !Game.zones[zone]) return false;
    if (zone === Night.zone) return open(s, "night", 2);
    s.page = "";
    s.zone = zone;
    if (zone > 2) s.role = zone === 6 ? 4 : 2;
    return true;
  }
  function focus(g, s) {
    const e = g.lock || g.sight || g.nearest(g.h);
    s.port = g.wreck?.port ?? 0;
    s.elite = e?.elite || 1;
    if (g.vigil) return open(s, "night", g.vigil.chapter, g.rank);
    if (g.boarding) return open(s, "sea", e?.boarder ?? 0, g.rank);
    if (g.caravan && (!e || e.roadborn != null || e.kind === 2)) return open(s, "road", g.zone, g.rank);
    const zone = Game.zones[g.zone] ? g.zone : 0;
    if (!region(s, zone) || s.page) return;
    s.role = g.wreck
      ? (e?.deep ?? 4)
      : g.siege
        ? (e?.kind ?? 2)
        : zone >= 3
          ? 2
          : e?.creature
            ? 5
            : e?.kind === 2 && g.trail
              ? 3
              : e?.elite
                ? 4
                : e?.kind || 0;
    if (s.role === 2 && zone < 3 && Keepers.read(e)) open(s, "crown", zone, g.rank);
  }
  function profile(s) {
    const { page, slot } = s;
    if (!branches.includes(page) || !pages[page][slot]) return null;
    const name =
      page === "night"
        ? Night.nights[slot].boss
        : page === "road"
          ? R.names[slot]
          : page === "sea"
            ? B.names[slot]
            : Game.zones[slot].boss;
    const area =
      page === "night" ? Night.nights[slot].name : page === "sea" ? "沉锚号 · 甲板" : pages[page][slot];
    const color =
      page === "road"
        ? Roads.districts[slot].color
        : page === "sea"
          ? ["#ffca81", "#a5d6ee"][slot]
          : page === "night"
            ? ["#ffbb77", "#79ebcc", "#f5bf89"][slot]
            : Game.zones[slot].color;
    const frame =
      page === "road"
        ? [
            [2.58, 1.707, 4.47, -0.578],
            [2.21, 1.291, 4.04, 0.449],
            [3.064, 1.386, 4.486, -0.477],
          ][slot]
        : page === "night" && slot === 2
          ? [2.025, 1.931, 4.85, -0.35]
          : page === "sea"
            ? slot
              ? [1.32, 1.115, 3.077, -0.438]
              : [1.674, 1.533, 4.065, -0.637]
            : [2.097, 1.947, 4.977, -0.411];
    const [radius, center, height, angle] = frame;
    return {
      name,
      area,
      color,
      radius,
      center,
      height,
      angle,
      notes: notes[page][slot],
      page,
      slot,
      zone: s.zone,
      rank: s.rank,
    };
  }
  function isolate(info, z) {
    const g = new Game.World(
      Game.initial(0),
      () => {},
      () => 0.5,
    );
    Object.assign(g, { zone: info.zone, rank: info.rank, wave: 3, intro: 0 });
    Object.assign(g.h, { x: 0, z, angle: PI });
    if (info.page === "night") g.vigil = { chapter: info.slot, rank: g.rank, starting: 0, mirrors: 1 };
    return g;
  }
  function giant(slot) {
    return {
      x: 0,
      z: 0,
      angle: 0,
      kind: 2,
      tutor: slot,
      hp: 100,
      max: 100,
      turn: 0,
      cool: 0,
      walk: 0,
      stun: 0,
      swing: 0,
      flash: 0,
      opening: 0,
      breach: 0,
    };
  }
  function clip(g, e, id, move, span, rest, copy, parts = {}) {
    const { name, tell } = move;
    return {
      g,
      e,
      id,
      name,
      tell,
      span,
      rest,
      copy,
      origin: { x: e.x, z: e.z, angle: e.angle },
      duration: tell + span + rest,
      ...parts,
    };
  }
  function challenge(info) {
    const g = isolate(info, 2.229),
      e = giant(info.slot),
      w = T.challenge(g, e, false);
    const guide = melee[info.slot].slice();
    if (info.page === "night" && !info.slot)
      guide[2] = "引他靠近南街灯，用灯绳扫倒他。留意脚下连着出现的火印。";
    if (info.page === "night" && info.slot) guide[2] = "替身藏在双影里，先用街灯的光绳扫过它，再回头找本体。";
    return clip(g, e, "steel", { name: w.move.name, tell: w.max - w.span }, w.span, w.recovery, guide, { w });
  }
  function toll(info) {
    const g = isolate(info, 3.22),
      e = giant(0);
    g.vigil = Curfew.state(g.s, 0, info.rank);
    Object.assign(g.vigil, { source: e, phase: "boss" });
    e.special = 0;
    g.enemies.push(e);
    Curfew.ai(g, e, 1 / 60);
    const wait = g.vigil.ash;
    // One sidestep before the second bell locks its own position.
    g.h.x = -2.237;
    Curfew.step(g, wait);
    const [first, second] = g.danger;
    const impacts = [first.max, wait + second.max];
    return clip(
      g,
      e,
      "toll",
      { name: "窃火双响", tell: impacts[0] },
      impacts[1] - impacts[0],
      0.48,
      [
        "铃声一响，第一道火印出现在脚下。继续走，第二声会另选你此刻的落脚处。",
        "两圈先后起火。沿一个方向走出第二圈，不要在火光里折返。",
        "两次火印都散去后，绕到南街灯的另一侧，用光绳扫过行刑官。",
      ],
      { impacts },
    );
  }
  function twins(info) {
    const g = isolate(info, 4.51),
      e = giant(1);
    const other = { ...giant(1), kind: 1, mimic: true, veiled: true, x: 2.43, z: 2.213 };
    g.enemies.push(e, other);
    g.clearSight = () => true;
    e.special = 0;
    Curfew.ai(g, e, 1 / 60);
    other.angle = other.wind.angle;
    const range = hypot(g.h.x - e.x, g.h.z - e.z);
    return clip(g, e, "echo", { name: "镜火双影", tell: e.wind.max }, range / 5.5, 0.513, echo, {
      other,
      w: { ...e.wind },
      echo: { ...other.wind },
    });
  }
  function engine(info) {
    const k = info.slot,
      g = isolate(info, 3.11),
      e = giant(k);
    Keepers.step(g, e, 1e-6);
    const s = Keepers.read(e);
    return clip(g, e, "regalia", s.move, s.span, 0.419, throne[k], { s });
  }
  function beast(info, id) {
    const g = isolate(info, id % 2 ? 2.48 : 4.42);
    g.caravan = { arena: { x: 0, z: 0, r: 13 }, cart: { x: 5, z: 8, hp: 260, angle: 3.1 } };
    const e = R.spawn(g, point(0, 0)),
      s = R.read(e),
      a = R.prepare(g, s, id);
    const reason = id === 0 ? "wall" : id === 5 ? "landing" : "rest";
    return clip(
      g,
      e,
      "road",
      a.move,
      a.span,
      id === 0 ? 1.152 : id === 5 ? 0.921 : a.move.rest,
      roadside[id],
      { s, a, reason },
    );
  }
  function puppet(info, id) {
    const g = isolate(info, id === 0 ? 2.04 : id === 1 ? 2.72 : 3.53);
    const e = M.spawn(g, 100);
    e.x = e.z = e.angle = 0;
    const s = M.read(e),
      a = M.prepare(g, s, id);
    return clip(g, e, "loom", a.move, a.span, a.move.rest, loom[id], { s, a });
  }
  function officer(info, id) {
    const g = isolate(info, 2.83),
      b = B.begin(g),
      e = info.slot ? b.gunner : b.captain,
      s = B.read(e);
    const gun = b.guns[1];
    if (id === "load") {
      s.next = 1;
      Object.assign(e, gun.stand);
      Object.assign(g.h, point(-1.66, 6.41));
    } else if (id === "winch" || id === "hook") {
      Object.assign(e, point(D.posts[0].x, -4.24));
      Object.assign(g.h, point(e.x, -1.63));
    } else {
      Object.assign(e, point(-1.23, 4.245));
      Object.assign(g.h, point(e.x, e.z + (id === "sweep" ? 2.826 : 1.918)));
    }
    // The hero has already left this locked lane at release. A snared
    // hook stops at the real mast, a winch follows its actual shoulder.
    B.launch(g, s, id);
    const a = s.a;
    const ball = id === "load" ? S.shot(a.post, a.angle, a.mark) : null;
    const span = ball ? S.stop(ball).age : a.span * a.until;
    const rest = a.stop ? (id === "hook" ? 2.087 : 1.433) : B.moves[id].wait - (ball ? span : 0);
    if (ball) b.rounds.push(ball);
    return clip(g, e, id, { name: B.moves[id].name, tell: a.tell }, span, rest, ship[id], {
      s,
      a,
      gun,
      ball,
    });
  }
  function lesson(state) {
    const info = profile(state);
    if (!info) return null;
    const { page, slot } = info;
    const moves =
      page === "crown"
        ? [engine(info), challenge(info)]
        : page === "road"
          ? [beast(info, 2 * slot), beast(info, 2 * slot + 1)]
          : page === "sea"
            ? (slot ? ["load", "prick"] : ["hook", "sweep", "winch", "butt"]).map((id) => officer(info, id))
            : slot === 2
              ? [0, 1, 2].map((id) => puppet(info, id))
              : slot
                ? [twins(info), challenge(info)]
                : [toll(info), challenge(info)];
    // The keeper carries the same fittings into his ordinary attack.
    // Keep the rig bound, but fold its deployed parts between moves.
    if (page === "crown") {
      moves[1].e = moves[0].e;
      moves[1].fittings = moves[0].s;
    }
    return { ...info, moves, move: 0, dents: 0 };
  }
  function timeline(c, time) {
    const t = clamp(time, 0, c.duration);
    const phase = t < c.tell ? 0 : t < c.tell + c.span ? 1 : 2;
    const prep = clamp(t / c.tell);
    const at = clamp((t - c.tell) / c.span);
    const after = max(0, t - c.tell - c.span);
    const age = phase === 0 ? t : phase === 1 ? t - c.tell : after;
    return { t, phase, prep, at, age, after };
  }
  function mark(c, k) {
    if (k === 0) return 0.796 * c.tell;
    if (k === 1) {
      const u =
        c.id === "toll"
          ? 0.276
          : c.id === "regalia" && c.g.zone === 0
            ? 0.647
            : c.id === "loom" && c.a.id === 0
              ? 0.186
              : c.id === "load"
                ? 0.149
                : c.id === "hook"
                  ? 0.788
                  : 0.526;
      return c.tell + c.span * u;
    }
    return c.tell + c.span + c.rest * 0.364;
  }
  function seek(c, time, dents = 0) {
    const { g, e, s, a, id, w, origin } = c;
    const q = timeline(c, time),
      { phase, t, prep, at, age, after } = q;
    const stamp = t + 0.76;
    Object.assign(e, origin, {
      walk: 0,
      dents,
      firstBreak: -1,
      swing: 0,
      staggered: 0,
      breach: 0,
      reaction: null,
      wind: null,
    });
    const cooling = phase === 2;
    if (id === "steel") {
      if (c.fittings) Object.assign(c.fittings, { age: 0, at: 0, phase: "waiting", outcome: "", recoil: 0 });
      e.wind = cooling ? null : { ...w, t: w.max - t };
      e.swing = cooling ? max(0, 0.32 - after) : 0;
    } else if (id === "toll") {
      g.danger.forEach((p, i) => {
        p.t = clamp(c.impacts[i] - t, 0, p.max);
      });
    } else if (id === "echo") {
      for (const unit of [e, c.other]) {
        unit.wind = phase === 0 ? { ...(unit === e ? c.w : c.echo), t: c.tell - t } : null;
        unit.swing = phase === 0 ? 0 : max(0, 0.32 - t + c.tell);
      }
    } else if (id === "regalia") {
      Object.assign(s, {
        age: min(t, c.tell + c.span),
        recoil: after,
        rest: c.rest,
        outcome: cooling ? "close" : "",
        phase: ["tell", "move", "recover"][phase],
        at,
      });
    } else if (id === "road" || id === "loom") {
      Object.assign(s, {
        age,
        clock: stamp,
        phase: ["tell", "move", "recover"][phase],
        reason: cooling ? c.reason || "rest" : "",
        rest: c.rest,
      });
      Object.assign(a, { prep, at, elapsed: min(t, c.tell + c.span) });
      if (id === "road") {
        const speed = a.travel / c.span;
        const release = cooling ? Math.exp(-after * 18) : phase ? 1 - Math.exp(-18 * age) : 0;
        s.step = e.walk = a.travel * at;
        s.gait = s.step * (a.id === 0 ? 2.183 / 5.641 : 1);
        s.pace = min(1.67, speed * 0.276) * release;
        s.stumble = cooling && c.reason !== "rest" ? 1 - smooth(after / c.rest) : 0;
        Object.assign(e, R.body(a, at, prep));
      } else
        for (const f of a.falls) {
          f.locked = t >= f.lock;
          f.spent = t >= f.land;
        }
    } else {
      const cast = id === "load",
        foul = !!a.stop;
      Object.assign(s, {
        age: cast && phase ? t - c.tell : age,
        clock: stamp,
        phase: cast && phase ? "recover" : !phase ? "wind" : !cooling ? "strike" : foul ? "open" : "recover",
        rest: c.rest + (cast ? c.span : 0),
        reason: cooling && foul ? "foul" : "",
      });
      Object.assign(a, {
        elapsed: min(t, c.tell),
        locked: t >= a.lock,
        taut: id === "winch" && prep >= 0.47,
        at: at * (a.until ?? 1),
      });
      if (cooling && foul) e.staggered = max(0, 0.559 - after);
      if (id === "winch") {
        e.walk = hypot(a.t.dx, a.t.dz) * at;
        Object.assign(e, S.along(origin, a.angle, e.walk));
      }
      if (cast) {
        c.gun.heat = phase ? 0 : max(0.01, prep);
        c.gun.smoke = phase ? max(0, 0.968 - t + c.tell) : 0;
      }
      g.boarding.t = stamp;
    }
    return q;
  }
  // Read the same exposure predicates as combat without seeking the mesh.
  // A cue must also be right between seeks and before the first paint.
  function cue(c, q) {
    const { id, s, a } = c;
    const { phase, t, prep, at } = q;
    if (phase === 2) return a?.stop || c.reason === "landing" || c.reason === "wall" ? "失衡" : "收势";
    const state = phase ? "move" : "tell";
    if (id === "regalia") {
      if (!s.zone && phase) return at < 0.5 ? "去程" : "回刃";
      if (s.zone === 1 && Keepers.valveOpen({ ...s, age: t, at, phase: state })) return "亮阀暴露";
    }
    if (id === "road" && R.vent({ phase: state, action: { ...a, prep } })) return "背炉暴露";
    if (id === "loom") {
      if (M.exposed({ phase: state, action: { ...a, prep, at } })) return "亮轴暴露";
      if (a.id === 1) {
        const f = a.falls.find((f) => t < f.land);
        if (f) return t >= f.lock ? "落点锁定" : "追踪脚步";
      }
    }
    if (!phase && (id === "load" || id === "hook")) return t < a.lock ? "追踪" : "锁定";
    if (id === "toll") return t < c.impacts[1] - c.g.danger[1].max ? "一响" : "二响";
    return phase ? "出招" : "蓄势";
  }
  return { branches, pages, menu, state, region, focus, open, profile, lesson, timeline, mark, seek, cue };
})();
if (typeof module !== "undefined") module.exports = FrostTactics;
