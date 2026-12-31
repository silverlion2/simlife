"use strict";
// The next page is derived from the live harbor. The only saved choice
// here is a ribbon. Never cache a quote or change routes on page open.
const FrostFieldbook = (() => {
  const F = typeof module !== "undefined" ? require("./model") : Frost;
  const K=typeof module!=="undefined"?require("./kindling"):FrostKindling;
  const Writ = typeof module !== "undefined" ? require("./writ") : FrostWrit;
  const C = typeof module !== "undefined" ? require("./canto") : FrostCanto;
  const V = typeof module !== "undefined" ? require("./voyage") : FrostVoyage;
  const T = typeof module !== "undefined" ? require("./trail") : FrostTrail;
  const R = typeof module !== "undefined" ? require("./postroad") : FrostPostroad;
  const Coach = typeof module !== "undefined" ? require("./caravan") : FrostCaravan;
  const Silk = typeof module !== "undefined" ? require("./road-silk") : FrostRoadSilk;
  const Borough = typeof module !== "undefined" ? require("./borough") : FrostBorough;
  const Moot = typeof module !== "undefined" ? require("./moot") : FrostMoot;
  const tabs = ["归航之路", "远征小队", "营造港城", "兵甲与战技", "雾尽长歌","北境驿路","六境旷野","南堤筑家","风旗会猎"];
  const state = () => ({ page: 0, rank: 1 });
  const goal = (label, action, origin = -1) => ({ label, action, origin });
  const numbered = (n) => String(n).padStart(2, "0");
  const progress = (s) =>
    s.quest < 6
      ? s.quest
      : 6 +
        [
          s.tide.tower,
          s.tide.kills,
          s.tide.crest,
          s.buildings[0].level > 1,
          s.saga.ship,
          ...s.saga.recovered,
          s.saga.wins,
          s.saga.ending,
        ].filter(Boolean).length;
  const songRank = (s) => Math.min(3, s.canto.wins.filter(Boolean).length + 1);
  const rescue = (s) => s.saga.ending && !s.canto.wins[0];
  function open(g, u, index = -1) {
    const s = g.s;
    u.page = !g.town ? tabs.length : tabs[index] ? index : s.bookmark || (rescue(s) ? 4 : 0);
    u.rank = songRank(s);
  }
  function ribbon(s) {
    if (!s.bookmark) return rescue(s) ? "海上传来鲸歌" : "守灯人手记";
    switch (s.bookmark) {
      case 1:
        return s.paused ? "小队休整" : F.jobs[F.route(s)].name + " · " + s.laps + " 战";
      case 2:
        return s.tideworks.stage === 3 ? "潮轮引桥 · 通航" : "潮轮引桥 · " + s.tideworks.stage + "/3";
      case 3:
        return s.arsenal.hunt
          ? "追猎 · " + F.zones[s.arsenal.hunt.zone].name + " " + s.arsenal.hunt.wins + "/2"
          : "兵甲与战技";
      case 5:
        return s.road.journey ? "灯车 · "+Coach.stampName(s.road.journey) : "北境驿路 · "+R.total(s.road)+" 趟";
      case 6:
        return "六境 · " + count(s.range.seen) + "/" + s.range.seen.length + " 处";
      case 7:
        return "南堤 · " + homes(s).length + " 户";
      case 8:
        return s.moot.letters === 3 ? "会猎 · " + count(s.moot.wins) + "/3 地" : "风旗 · " + s.moot.letters + "/3 信";
      default:
        return C.total(s) ? "雾尽长歌 · " + C.total(s) + " 次" : "雾尽长歌";
    }
  }
  const lead = [
    [
      "去铁匠铺",
      "铁匠把一块炭递给你。炉膛里还剩最后一点红光。",
      "选中穿戴中的武器，点强化。按 I 在「穿戴中」选武器，七种兵器免费改换，强化会保留。",
    ],
    [
      "去暮林遗迹",
      "从雪林里归来的马背上，只有一只刻着鹿角的旧灯。",
      "选第一阶。守门人抬脚时，用疾步躲开震地。",
    ],
    [
      "去选地建造",
      "码头堆满了漂木。把它们变成房梁，让归来的人有屋可住。",
      "点击空地选民居或工坊。南堤的民居或「工坊」栏建筑也算。",
    ],
    [
      "扩编小队",
      "有个年轻人把行李放在门外。他想去海峡找自己的父亲。",
      "在横版远征中点「小队 Lv.1　训练」升到二级，开放射手。",
    ],
    [
      "去燎骨熔炉",
      "一段锚链从炉心拖了出来，链尾刻着霜港的船号。",
      "在铁砧火印落地前离开。看准暴君的朝向，绕到侧面反击。",
    ],
    [
      "去永夜王庭",
      "霜王封存的航志上，三十页都写着同一个日期。",
      "躲过成排的霜弹。内环亮起时先向外移动，等冰印散去再回身。",
    ],
  ];
  function needs(g, plan) {
    if (!plan) return null;
    const { s } = g;
    if (s.tide.glass < (plan.glass || 0)) return ["潮晶", plan.glass - s.tide.glass, 3];
    if (s.tide.scales < (plan.scales || 0)) return ["龙鳞", plan.scales - s.tide.scales, -2];
    const i = plan.cost.findIndex((n, j) => s.stock[j] < n);
    if (i < 0) return null;
    return [F.resources[i], plan.cost[i] - s.stock[i], i > 2 ? -1 : i];
  }
  function path(g) {
    const s = g.s,
      a = s.saga,
      q = s.quest,
      [name, instruction, action, claimable] = g.task;
    let line = instruction,
      prose = "",
      primary = goal(instruction, action),
      side = goal("看航海图", "atlas");
    /** @type {{cost:number[],glass?:number,scales?:number}|null} */
    let plan = null;
    const ribbon = "归航之路　" + numbered(progress(s)) + " / 16";
    if (claimable)
      return {
        ribbon,
        title: name,
        line: "这页可以盖印了。回港领取补给，继续下一段行程。",
        prose: "领取技能点 1、木材 15、铁矿 15、符文 2、金币 35。",
        primary: goal("领取报酬", "claim"),
        side: goal("分配技能点", "book"),
      };
    if (q < 6) {
      const [label, narrative, help] = lead[q];
      line = narrative;
      prose = help;
      primary = goal(label, action === "gates" ? "atlas" : action, [0, 1, 0, 0, 2, 3][q]);
      if (!q) {
        plan = { cost: g.forgeCost(s.equip[0]) };
        side = goal("查看背包", "bag");
      } else if (q === 1) {
        const w = Writ.weapons[s.equip[0].imprint?.skin || 0];
        prose = `${w.name}　·　${w.tip}${help}`;
        side = goal("演武练习", "yard");
      } else if (q === 2) {
        plan = F.plans[2];
        side = goal("街区规划", "district");
        const home = Borough.types[1];
        if (needs(g, plan) && s.stock[4] >= home.cost[4]) {
          plan = home;
          side = primary;
          primary = goal("南堤建屋", "houseDesign");
        }
      } else if (q === 3) {
        prose += s.paused ? "点「继续远征」结束休整。" : "你亲自出战时，小队仍会继续远征。";
        plan = { cost: g.recruitCost };
        side = goal("查看战技", "book");
      } else side = goal("演武练习", "yard");
    } else if (!s.tide.tower) {
      plan = F.tidePlans.tower[0];
      line = "北面的雾里有火光回应。只有点亮灯塔，那艘船才能看清岸。";
      prose = "派小队到月沉海峡，每战收一枚潮晶。攒够四枚，再带上魂核点亮灯塔。";
      primary = goal("前往灯塔", "tide");
      side = goal("调度小队", "party");
    } else if (!s.tide.kills) {
      line = "浪尖上的影子撑开骨翼。它守着一条通向静止海域的水道。";
      prose = "从海堤迎战覆潮海龙。横移躲吐息，等俯冲落点固定再疾步。";
      primary = goal("去沉潮海堤", "tide");
      side = goal("查看装备", "bag");
    } else if (!s.tide.crest) {
      plan = F.tidePlans.crest[0];
      line = "鳞片在掌心跳动。铁匠说，要沿着潮水的纹路下刀。";
      prose = "带一枚龙鳞和五枚潮晶去灯塔，铭刻潮刃。它会为船队劈开海雾。";
      primary = goal("铭刻潮刃", "tide");
    } else if (g.hall < 2) {
      plan = { cost: g.upgradeCost(s.buildings[0]) };
      line = "船匠在东岸钉下第一根桩。他还缺一张盖过印的造船令。";
      prose = "把议事厅升至二级，扩展城区，并取得船坞的建造许可。";
      primary = goal("升级议事厅", "council");
    } else if (!a.ship) {
      plan = V.shipPlans[0];
      line = "选一面旗帜。暴风雨来时，水手们会认出它。";
      prose = "在东岸造船。小队会为船队积蓄支援，战斗中可手动呼叫。";
      primary = goal("去东岸船坞", "ship");
    } else if (!a.recovered.every(Boolean)) {
      const i = a.recovered.findIndex((n) => !n),
        r = T.regions[i];
      line = "船钟被拆成三件。下一件「" + r.heirloom + "」藏在" + r.name + "。";
      prose =
        "从海图进入探索，点亮两盏信标，搜寻守库人的密室。已找回 " +
        a.recovered.filter(Boolean).length +
        " / 3 件。";
      primary = goal("探索" + r.name, "atlas", i + 1);
    } else if (!a.wins) {
      line = "钟声终于完整了。海面裂开一道弧光，裂隙里是那年冬天。";
      prose = "护盾升起时先打碎钟摆。疾步越过金针，在日蚀落下前回到圆心。";
      primary = goal("驶向日蚀钟庭", "clock");
    } else if (!a.ending) {
      line = "城墙上的孩子数了三遍，七道白帆，一道也没少。";
      prose = "回到码头，亲手为最后一艘船敲钟。归港后可以继续建设和远航。";
      primary = goal("迎接船队", "ending");
    } else {
      line = "船钟照旧在日出时响起。如今，去哪里由你决定。";
      prose = "星潮远航有十二层。每程选择岔路和临时祝福，停靠期间可先去完成鲸歌。";
      primary = goal(a.voyage ? "继续远航" : "规划星潮远航", "voyage");
      side = goal("回看归航", "ending");
    }
    const missing = needs(g, plan);
    let shortage = !q ? "初次强化　·　铁矿 6　 符文 1　 金币 12" : "";
    if (missing) {
      const [supply, qty, route] = missing;
      shortage =
        "还差 " +
        qty +
        " " +
        supply +
        "　·　" +
        (route === -2 ? "海龙掉落" : route === -1 ? "秘境战利品" : F.jobs[route].name);
      side =
        route === -2
          ? goal("挑战海龙", "tide")
          : route < 0
            ? goal("去秘境", "gates")
            : goal("调度远征", "party");
    }
    return { ribbon, title: name, line, prose, primary, side, shortage };
  }
  function party(g) {
    const s = g.s,
      i = F.route(s),
      plan = s.company?.itinerary;
    const path = plan && plan.legs.map(([r, , n]) => F.jobs[r].name + " " + n + " 战").join(" → ");
    return {
      ribbon: "横版远征　" + (s.paused ? "休整中" : "第 " + (s.laps + 1) + " 战"),
      title: F.jobs[i].name,
      line: "在你看不到的地方，他们正替霜港找回每一根木料、每一块铁。",
      prose: plan
        ? (s.paused ? "路书休整中" : "路书余程") + "　" + path + " → " + F.jobs[plan.home].name + "常驻。手动换线会停止路书。"
        : s.paused
        ? "小队正在休整。到远征营恢复自动作战，再按需要选择路线。"
        : "松影取木，沉铁采矿，星语找符文，月沉收潮晶。切换路线会从这一轮的开头重新出发。",
      shortage: "小队 " + s.party + " 级　·　" + g.period.toFixed(1) + " 秒一战　·　远征与亲征可同时进行",
      primary: goal(s.paused ? "去恢复远征" : "查看横版战斗", "party"),
      side: goal("悬赏与战兽", "quarry"),
      extra: goal("营地编队", "camp"),
    };
  }
  function port(g) {
    const s = g.s,
      w = s.tideworks;
    return {
      ribbon: "霜港城　" + s.buildings.length + " 栋建筑　·　议事厅 " + g.hall + " 级",
      title: ["北港的第一根桩", "挑选桥面", "平衡吊臂", "潮轮引桥"][w.stage],
      line: "早晨，修桥的人比卖鱼的人来得更早。等船一过，他们就在桥上见。",
      prose: [
        "先给引桥打桩。备齐木材和铁矿后选桥面，去工场试调压铁，在这座港口架起一条真正能开合的水道。",
        "松梁、铸肋和晶索的配重各有讲究。开市准备原料，再用小队带回的材料和你在秘境得到的魂核架梁。",
        "去试验台，调整挂点和压铁，让两端的力矩平衡。记得派小队到月沉海峡收集回货。",
        "选择民生、军需或互市班次。建筑、道路和小队的路线都会影响过桥货运。领取货物后再排下一班。",
      ][w.stage],
      shortage: "引桥工程　" + w.stage + " / 3　·　" + (s.civic.open ? "市集已开" : "可到城政厅开市"),
      primary: goal("潮轮引桥", "lockyard"),
      side: goal("选址建造", "build"),
      extra: goal("城政厅", "civic"),
    };
  }
  function armory(g) {
    const s = g.s,
      order = s.arsenal.hunt;
    return {
      ribbon: "随身武备　·　" + F.gearName(s.equip[0]),
      title: order ? "追猎" + F.zones[order.zone].boss : "让兵器合手",
      line: "铁匠不看刀刃，先看你握剑时拇指落在哪里。",
      prose: order
        ? "在追猎令上确认目标部位与词缀，前往指定战场。第二次凯旋时，战徽会落在一件新缴获的装备上。"
        : "铁匠铺等级决定强化上限。首胜后可用远征符文签追猎令，指定部位和词缀。按 K 选一招，就能用当前装备演练连招。",
      shortage: order
        ? "本次追猎　" + order.wins + " / 2"
        : "强化上限 +" + g.forgeLimit + "　·　未用技能点 " + s.points,
      primary: goal(order ? "查看追猎令" : "选择追猎目标", "hunt"),
      side: goal("调整装备", "bag"),
      extra: goal("战技与演武", "book"),
    };
  }
  function coda(g, u) {
    const s = g.s,
      q = s.canto,
      idx = u.rank - 1;
    if (!s.saga.ending)
      return {
        ribbon: "终幕　·　归航之后",
        title: "雾尽长歌",
        line: "有人在浪声里听见低吟。那声音自北而来，整整一夜没有停息。",
        prose: "找到船钟的三件信物，击败司辰者，再到码头迎接失踪的船队。到那时，极光灯台的航道才会露出来。",
        primary: goal("继续归航之路", "page", 0),
        side: goal("看航海图", "atlas"),
      };
    return {
      ribbon: "极光灯台　·　" + C.ranks[idx][0],
      title: "雾尽长歌",
      line: "三道捕鲸索扣住了最后的引航者。把它从灯台的齿轮里放出来。",
      prose: C.ranks[idx][1] + " 锁甲开裂时全力攻击。此时呼叫小队支援，能延长破绽。",
      shortage: q.wins[idx]
        ? "解缚 " + q.wins[idx] + " 次　·　最快 " + (q.best[idx] / 1000).toFixed(1) + " 秒"
        : (u.rank === 1 ? "首胜点亮" : "首胜解锁") + C.lamps[u.rank][0] + "　·　星尘 +" + (u.rank + 2),
      primary: goal("驶向灯台", "sail", u.rank),
      side: goal("破锁诀窍", "tips"),
      extra: q.wins[0] ? goal("港口灯色", "lamps") : null,
    };
  }
  function north(g) {
    const s = g.s, q=s.road, j=q.journey;
    const next=q.wins.findIndex(n=>!n);
    const zone=j?.zone??(next<0?2:next);
    const d=R.districts[zone];
    const pass=R.available(s,zone);
    const letters=q.wins.filter(Boolean).length;
    const total=q.tier.reduce((sum,t)=>sum+t,0);
    return {
      zone,
      ribbon:j?d.name+"　·　"+R.grades[j.rank-1]:"北境驿路　·　已送达 "+R.total(q)+" 趟",
      title:j?"停靠在"+Coach.stampName(j):next<0?"从霜港到北海":"一封来自"+d.town+"的信",
      line:j?"我们把车灯留在路边了。你一回来，咱们就能走。":next<0?d.voice.at(-1):d.text,
      prose:j
        ?"在驿站接着走。途中听到铃声时鸣笛，弹开伏兵的弩箭。按 M 查地图和操作，每过一处安全站会保存行程。"
        :!pass
          ?"打通"+F.zones[zone].name+"，驿站就能接下这份委托。护送灯车通过两道岔路和一座吊桥，第一次送到能获得随身机关图纸。"
          :next<0
            ?"三座聚落都来过回信。换上适合下一趟旅途的车箱，走另一条岔路，或在难度更高的风暴和极夜中挑战守关者。"
            :"接下委托后，沿途可以救起伤者、拆掉货箱上的引线、守营或伏击。守住车里的"+d.parcel+"，把它交给"+d.town+"。",
      shortage:j?"车况 "+Math.round(j.condition/10)+"%　·　修理件 × "+j.kits+"　·　可从安全站继续"
        :"来信 "+letters+"/3　·　已通 "+total+"/9 阶　·　铆钉 "+q.rivets,
      primary:pass?goal(j?"查看在途委托":"前往驿站","depot",zone):goal("去秘境之门","gates"),
      side:!pass?goal("看看委托","depot",zone):goal("随身机关","gadgets",zone),
      extra:pass?goal("灯车工坊","workbench",zone):null,
    };
  }
  // The three optional routes are read-only views of real discoveries,
  // construction and hunting records. Opening a leaf cannot claim a prize.
  const count = values => values.filter(Boolean).length;
  const homes = s => (s.civic.south?.tiles || []).filter(t => t.k === 1);
  function wander(g, u, mountKey = "Z") {
    const s = g.s;
    const seen = count(s.range.seen);
    const stitched = count(Silk.names.map((_, i) => Silk.progress(s, i).earned));
    const laid = count(s.lanes.lines);
    const riding = s.packtrain.slot !== -1;
    const rested = s.range.where != null;
    const all = stitched === Silk.names.length;
    const knows = seen > 1;
    const filled = s.packtrain.boxes.reduce((sum, q) => sum + q, 0);
    return {
      ribbon: "六境旷野　·　地标 " + seen + " / " + s.range.seen.length,
      title: all ? "沿途的六枚针脚" : knows ? "找一处没去过的地方" : "从北门到河岸",
      prose: all
        ? "织旗坊已经收齐了六张针稿。想看自己的图案随风展开，就选一张底稿，挑线色，在画布上补上你的记号。"
        : knows
          ? "打开手记，选一条未查明的线索。沿着金线走，进入虚圈后按 F6 放隼侦察。走遍一地，便能将沿途的风物绣上战旗。"
          : "刚到霜港也能出发。按 " + mountKey + " 上鹿，朝河岸走。用 M 开地图，点空地选路线，按 Enter 出发。按 T 随时回港。",
      shortage: "针稿 " + stitched + " / 6　·　驿道 " + laid + " / 6" + (riding || filled ? "　·　货箱 " + filled + " / 6" : ""),
      line: riding || filled
        ? (s.paused ? "小队在休整。恢复远征，驮队才能继续运货。" : "霜港在等货。驮队跟着小队的战报赶路，按 / 查货。")
        : laid
          ? "走完至少三十米的传灯路，便能派驮队。"
          : "路途想清静些，开地图按 X 避开兽群。",
      primary: goal(rested ? "继续探索" : "出城", "wild"),
      side: all ? goal("绣战旗", "stitch") : goal("寻迹", "wildLog"),
      extra: riding || filled ? goal("查货", "packtrain") : goal(laid ? "改驿道" : "铺驿道", "wildRoad"),
    };
  }
  function dwelling(g) {
    const s = g.s;
    const lots = homes(s);
    const decorated = lots.filter(t => Borough.architect.inside(t.craft));
    const home = decorated[0] || lots[0];
    const first = !home;
    const where = home ? home.at : -1;
    const address = home ? Borough.address(where) : "";
    return {
      ribbon: "南堤筑家　·　" + (first ? "民居营造" : address + " 民居"),
      title: first ? "我的第一户人家" : decorated.length ? "炉火前留了个位子" : "给家里添一张桌",
      prose: first
        ? "先挑屋型，按 V 试摆家具。也可以直接试铺街区图纸，核对工料再施工。住户想安居，记得让街道接到桥头。"
        : decorated.length
          ? "门前按 U 进屋，按 E 和住户聊聊吃水和晚餐。去过旷野的誓石吗？按 T 修一座挂钟，听听炉边的故事。"
          : "进屋按 3 选一个样板，点家具挪位，按 R 转向。保留内装，再选「仅改」并确认施工，就能从街上推门进屋。",
      shortage: "民居 " + lots.length + " 户　·　自选内装 " + decorated.length + " 户",
      line: first ? "南堤按 K 看两份赠图。试铺不花木料。" : "想给另一户换样，按 F6 选中那户，按 N 再按 V。",
      primary: first ? goal("设计民居", "houseDesign") : goal("室内布置", "houseInside", where),
      side: first ? goal("街区图纸", "housePlans") : goal("去门前", "houseDoor", where),
      extra: goal("南堤", "houseTown", where),
    };
  }
  function standards(g) {
    const s = g.s;
    const letters = s.moot.letters, regions = count(s.moot.wins);
    const next = letters < 3 ? Moot.goals(s, letters).indexOf(false) : -1;
    const reply = next < 0 && letters < 3;
    const steps = [
      ["给远征小队下一道随队令，或者先放信隼走一趟松影河谷。", "给广场的猎旗台免费立起第一面旗。", "赢一场会猎。可以带霜潮旗去暮林，进入旗圈后再按掷旗键疗伤。"],
      ["带信隼在松影河谷穿过风环，把信送到终点。", "换个猎场，赢下第二地会猎。", "回广场将猎旗台升到二级，看看旗缘上的新纹样。"],
      ["去沉帆海岬见吞帆鳐。把旗插在自己和第一道浪墙之间。", "练习信隼飞递，六条航线上一共拿到六颗星。", "把广场的猎旗台升到三级。"],
    ];
    return {
      ribbon: "风旗会猎　·　回信 " + letters + " / 3",
      title: reply ? "写一封回信" : ["风里的第一面旗", "信隼认得归路", "听见海岬的钟声", "选一条新的猎路"][letters],
      prose: reply ? "这封信的三件事都做完了。打开制帆所的来信，亲手写下答复，领走附在回信上的赠礼。" :
        letters < 3 ? steps[letters][next] + " 读信可直达每一项委托，不必按顺序完成。" :
        "三封信都有了回音。三地会猎各胜一次，就能安排远猎的先后次序。每站留下一面不同的旗，试试新的终战打法。",
      shortage: "猎场 " + regions + " / 3　·　飞递 " + s.roost.stars.reduce((a,b) => a + b, 0) + " 星",
      line: letters === 3 ? "画一面只属于你的旗，把它带到海岬去。" : "立旗时，矿桥上的远征小队仍在赶路。",
      primary: goal(letters === 3 ? "远猎航图" : reply ? "去回信" : "读来信", letters === 3 ? "mootTour" : "windpost"),
      side: goal("会猎", "moot"),
      extra: letters === 3 ? goal("绣战旗", "stitch") : goal("放信隼", "courier"),
    };
  }
  function battle(g) {
    const i = g.zone;
    const hints = [
      "绕开斧卫的冲锋路线。让他们撞上同伴，或趁咒师举旗时打断他。守门人双斧落下前向外疾步。",
      "锤击向前掀起热浪，绕到重卫背后。离开脚下的火印再蓄力。",
      "冰弹会撞上挡路的守卫。把他们引到射线上，让咒师替你开路。",
      "横移躲开海龙吐息，等俯冲锁定再撤出红圈。迎着浪墙疾步。",
      "钟摆出现时优先破盾。疾步穿过时针，日蚀将至就进入圆心。",
      "先拦截冲闸的敌兵。有炮弹落向外闸时，抢到落点架反。鸣钟抢修受损闸门。",
      "保住货箱。贴近巨魇，先击断拖锚腕和臼炮腕，再抓紧时间攻击心钟。",
    ];
    if (g.abbey) {
      const r = g.abbey;
      return {
        title: "断链修院", ribbon: "战场手记　·　断盘 " + r.order.length + "/3",
        line: "引曳锚人的锤头撞上绞盘。先断哪座，就锁定哪里的装备。",
        prose: "沉锚抛出后还会沿地面拖回。贴近避开横扫，背后有绞盘时可以借它挡锤。迎着锤头架反，能把铁锤弹向附近的绞盘。",
        primary: goal("继续战斗", "resume"), side: goal("查看绞盘", "abbeyField"),
      };
    }
    if(g.prism){
      const p=g.prism;
      return {title:"逆光镜厅",ribbon:"战场手记　·　引灯 "+p.returned+"/3",
       line:"背灯人记住了你的一击。带着倒影踏入船灯，再等白圈锁定。",
       prose:"倒影没被灯火收走时，避开它挥过的地方。"+(p.level?"留心回扫，架反可将它截断。":"趁对手收势时反击。")+"点齐三灯再获胜，留下本阶的三灯记录。",
       primary:goal("继续战斗","resume"),side:goal("查看镜厅","prismField")};
    }
    if(g.kindling){
      const k=g.kindling;
      return {title:K.titles[i],ribbon:"战场手记　·　循灯 "+k.count+"/2",
        line:K.briefs[i]+(k.help?"小队送来了灯油，灯圈已扩大。":"远征小队送达物资后会扩大灯圈。"),
        prose:"前两波各有一盏。落下的灯可以回头补。攻击首领的空门或破防处，可引来灯火追击。"+hints[i],
        primary:goal("继续战斗","resume"),side:goal("查看图鉴","codex")};
    }
    const context = g.delve
      ? "打开两座引水闸，再向北寻找守关者。撤离前看清能带走多少灯髓。"
      : g.trail
        ? "点亮两盏信标，击败守库人，带回信物。按 M 查看已探索的房间。"
        : hints[i];
    return {
      title: g.practice ? "演武场" : F.zones[i].name,
      ribbon: "战场手记　·　战斗已暂停",
      line: g.practice ? "这里可以尝试兵器的连击与格挡。" : "脚下是你的战场。远征小队仍在独立行动。",
      prose: context,
      primary: goal("继续战斗", "resume"),
      side: goal("查看图鉴", "codex"),
    };
  }
  function sheet(g, u, mountKey) {
    if (!g.town) return battle(g);
    return [path, party, port, armory, coda, north, wander, dwelling, standards][u.page](g, u, mountKey);
  }
  const rankName = (n) => C.ranks[n - 1][0];
  const bookmark = (g, page) => {
    if (!g.town || !Number.isInteger(page) || page < 1 || page >= tabs.length) return false;
    g.s.bookmark = g.s.bookmark === page ? 0 : page;
    return true;
  };
  return {
    tabs,
    state,
    goal,
    progress,
    rescue,
    songRank,
    open,
    ribbon,
    needs,
    path,
    sheet,
    bookmark,
    rankName,
  };
})();
if (typeof module !== "undefined") module.exports = FrostFieldbook;
