"use strict";
// The ledger reads the last night actually paid, while the column below
// it projects the next night. Neither preview can unlock a chapter.
const FrostWinterUI = (() => {
  const Log = typeof module !== "undefined" ? require("./winter-log") : FrostWinterLog;
  const W = typeof module !== "undefined" ? require("./winter") : FrostWinter;
  const B = typeof module !== "undefined" ? require("./bastion") : FrostBastion;
  const C = typeof module !== "undefined" ? require("./civic") : FrostCivic;
  const F = typeof module !== "undefined" ? require("./model") : Frost;
  const P = typeof module !== "undefined" ? require("./company") : FrostCompany;
  const { names, rules } = B.relief;
  const numerals = ["Ⅰ", "Ⅱ", "Ⅲ"];
  const lines = [
    ["今年第一场雪来得太早。", "让每户先吃上热饭，剩下的再送上城头。"],
    ["墙缝里灌进来的风，吹不灭这盏灯。", "有人领饷，有人守夜，才算有了城。"],
    ["桥头一声哨响，开门！", "三辆车都在风里。能接回几辆，看你了。"],
  ];
  const finished = [
    "冬粮已经封车，车辙通向南堤。",
    "闸卫接过了灯，城下的潮水也涨起来了。",
    "霜港从这场冬潮里活了下来。",
  ];
  const lanes = (lead) => names.map((_, i) => (i + lead) % 3);
  const state = () => ({ chapter: 0, meal: 1, lead: 1, rank: 1, study: false, ticket: null, day: 0 });
  function open(s, u, origin) {
    const q = W.entry(s),
      st = W.stage(s),
      legal = B.fronts.map((_, i) => B.available(s, i + 1));
    const first = legal.findIndex((ok, i) => ok && !q?.wins[i]);
    const rank = origin?.rank ?? origin;
    u.rank =
      Number.isInteger(rank) && rank > 0 && rank <= B.fronts.length
        ? rank
        : first >= 0
          ? first + 1
          : Math.max(1, legal.lastIndexOf(true) + 1);
    u.chapter = Math.min(2, st);
    u.meal = q?.meal ?? (s.civic.goods[1] < 2 && s.civic.goods[6] >= 2 ? 6 : 1);
    u.lead = origin?.lead ?? W.inspect(s).network.line;
    if (u.lead < 0) u.lead = 1;
    u.study = false;
    u.ticket = null;
  }
  const worth = (s, i) => s.civic.goods[i];
  const choose = (a, caption, selected, hint = "") =>
    '<button data-act="' +
    a +
    '" aria-pressed="' +
    selected +
    '"' +
    (hint ? ' title="' + hint + '"' : "") +
    ">" +
    caption +
    "</button>";
  function tabs(st, u) {
    return (
      '<nav class="winter-tabs" aria-label="守城战役章节">' +
      W.chapters
        .map((title, i) =>
          choose(
            "winterPage:" + i,
            "<i>" +
              numerals[i] +
              "</i><span>" +
              title +
              "<small>" +
              (st > i ? (i === 2 ? "可再战" : "已交付") : st === i ? "进行中" : "待开启") +
              "</small></span>",
            i === u.chapter
          )
        )
        .join("") +
      "</nav>"
    );
  }
  const row = (ready, noun, desc, action) =>
    '<div class="winter-row" data-done="' +
    !!ready +
    '"><i aria-hidden="true"></i><div><strong>' +
    noun +
    "</strong><span>" +
    desc +
    "</span></div>" +
    action +
    "</div>";
  const cityLabel = (s) =>
    !s.civic.open ? "还未开市" : s.paused ? "小队休整中" : "再胜 " + (C.pace - s.civic.tick) + " 场过夜";
  // District links are suggestions. A swap still requires its own review.
  function firstWard(s) {
    return (
      s.buildings.some((b) => b.site === 3 && b.type === 1) &&
      s.buildings.some((b) => b.site === 4 && b.type === 2)
    );
  }
  const caption = (a, b) =>
    '<div class="winter-caption"><strong>' + a + "</strong><span>" + b + "</span></div>";
  const foot = (hint, cta) =>
    '<div class="winter-foot"><span role="status">' + hint + "</span>" + cta + "</div>";
  const ticketName = (x) =>
    x.type === "stock" ? F.resources[x.i] : x.type === "loot" ? P.names[x.i] : C.goods[x.i];
  function costs(d, u) {
    return (
      '<div class="winter-prices">' +
      d.cargo
        .map(
          (x) =>
            '<span class="' +
            (x.missing ? "owing" : "") +
            '">' +
            ticketName(x) +
            " <b>" +
            x.n +
            "</b><small>" +
            (u.ticket ? "余 " + (x.available - x.n) : "有 " + x.available) +
            "</small></span>"
        )
        .join("") +
      "</div>"
    );
  }
  function sign(s, u, d, btn) {
    if (u.ticket)
      return foot(
        "确认扣除上列物资？交付后永久记入城簿。",
        btn("winterCancel", "返回") + btn("winterDeliver:" + u.chapter, "封车交付", "primary")
      );
    const short = d.missing;
    const hint = d.ready
      ? "物资齐备，封车前可再核对一次。"
      : short && d.eligible
        ? "还缺 " + short.missing + " " + ticketName(short) + "。"
        : d.st === 0
          ? "只凭治城令结算的实绩交付。"
          : "两名当值闸卫与接通的城墙、烽塔缺一不可。";
    let alt = "";
    if (s.civic.open && short) {
      alt = short.type === "goods" ? btn("winterOffice:2", "港口贸易 ›") : btn("party", "横版远征 ›");
    } else if (s.civic.open && (!d.ready || s.paused))
      alt = btn("party", s.paused ? "唤醒小队 ›" : "查看小队 ›");
    return foot(hint, alt + btn("winterQuote:" + u.chapter, "核对交付　›", "primary", !d.ready));
  }
  function ration(g, u, d, { btn, art }) {
    const s = g.s,
      c = s.civic,
      o = c.edict,
      r = o?.last;
    const next = o && C.outlook(s, F.route(s)).next.civic.edict.last;
    const pref = next && next.houses && !next.hungry && !next.thirsty;
    const help = !c.open
      ? "城政厅开市领一船货。每五场远征胜利过一天。"
      : !o
        ? "签署治城令，指定税率、口粮和守军名额。"
        : !r
          ? "等横版小队带回第一份夜报。"
          : "第 " + r.day + " 日　" + r.houses + " 户　缺水 " + r.thirsty + "　缺粮 " + r.hungry;
    const supply = !c.open
      ? "让民居靠近水井和餐食来源。"
      : d.fed
        ? "上夜每户都领到口粮，水桶也装满了。"
        : pref
          ? "照现有安排，下一夜可给全城供水供餐。"
          : firstWard(s)
            ? "可试试对调西内街的铁匠铺和东内街的民居。"
            : next && !next.houses
              ? "在旧城建一座民居，再安排供水和餐食。"
              : next?.thirsty
                ? "供水不足。让民居靠近公井或引水塔。"
                : "让民居靠近市集，补充面包或鲜鱼。";
    const food = [1, 6]
      .map((i) =>
        choose(
          "winterMeal:" + i,
          art(i) + "<span>" + C.goods[i] + " × 2</span><small>仓内 " + worth(s, i) + "</small>",
          u.meal === i
        )
      )
      .join("");
    return (
      caption("旧城粮册", cityLabel(s)) +
      row(
        o?.last,
        "签署治城令，结算一夜",
        help,
        btn("winterOffice:7", !c.open ? "前往开市 ›" : "治城令 ›")
      ) +
      row(
        d.fed,
        "旧城至少一户，家家有水有粮",
        supply,
        !d.fed && firstWard(s) ? btn("winterSwap", "预览互换 ›") : btn("winterPlan", "规划街区 ›")
      ) +
      caption("给城头留两份", "选择一车口粮") +
      (u.ticket ? costs(d, u) : '<div class="winter-food">' + food + "</div>") +
      sign(s, u, d, btn)
    );
  }
  function defense(d) {
    return (
      '<div class="winter-line">' +
      d.network.lanes
        .map(
          (x, i) =>
            '<div data-lit="' +
            !!(x.hp || x.power) +
            '"><strong>' +
            B.names[i] +
            "</strong><span>墙 +" +
            x.hp +
            "　塔 +" +
            x.power +
            "%</span></div>"
        )
        .join("") +
      "</div>"
    );
  }
  function wall(g, u, d, { btn }) {
    const s = g.s,
      c = s.civic,
      o = c.edict;
    const ready = d.network.wall && d.network.tower;
    const next = C.outlook(s, F.route(s)).next.civic.edict?.last;
    const hire =
      !o || o.watch < 2
        ? "治城令征两人。每天用布匹 × 1 训练一人。"
        : !next || next.hands < 2
          ? "劳力不足，减少工坊用人或接纳移民。"
          : next.trained < 2
            ? "训练 " + next.trained + " / 2　留布匹，等下一夜。"
            : !next.wage
              ? "下夜缺饷或缺粮。留一份粮、一金户税。"
              : "预计下夜当值 " + next.duty + " 人　" + cityLabel(s);
    return (
      caption("点名上城", "南堤守备") +
      row(d.wage >= 2, "领饷当值　" + d.wage + " / 2 人", hire, btn("winterOffice:7", "治城令 ›")) +
      row(
        ready,
        "南堤接通城墙与烽塔",
        ready ? "防线已连通。墙加固闸门，塔增强器械。" : "桥头铺路接城门，城门靠墙，墙旁立烽塔。",
        btn("winterSouth", "筑墙　F6 ›")
      ) +
      defense(d) +
      caption("装配工车", "物资从城仓与远征队领取") +
      costs(d, u) +
      sign(s, u, d, btn)
    );
  }
  function archive(s, u, d, btn) {
    const q = W.entry(s),
      j = u.chapter,
      day = j ? q.built : q.signed;
    const stock = j ? "木材 × 6　铁矿 × 3　陶器 × 1　松珀 × 2" : C.goods[q.meal] + " × 2";
    return (
      caption("第 " + day + " 日　已交付", "城簿留档") +
      row(
        true,
        j ? "闸卫到岗，城墙与烽塔已通" : "旧城食水充足",
        stock,
        btn(j ? "winterSouth" : "winterOffice:7", j ? "南堤 ›" : "治城令 ›")
      ) +
      defense(d) +
      row(
        true,
        finished[j],
        "当前 " + d.wage + " 人当值。交付的物资无需另备。",
        btn("winterGates", "守闸布防 ›")
      ) +
      foot(
        "第 " + (s.civic.day + 1) + " 日　" + cityLabel(s),
        btn("winterPage:" + Math.min(2, d.st), "继续战役　›", "primary")
      )
    );
  }
  function flags(s, btn) {
    const q = W.entry(s);
    return (
      '<div class="winter-flags"><strong>城旗</strong>' +
      W.flag
        .map((flag, i) =>
          W.owns(q, i)
            ? choose("winterFlag:" + i, flag, i === q.flag)
            : btn("winterFlag:" + i, "三车解锁", "", true)
        )
        .join("") +
      "</div>"
    );
  }
  function convoy(g, u, d, { btn, hot }) {
    const s = g.s,
      q = W.entry(s),
      i = u.rank - 1,
      front = B.fronts[i],
      ready = W.can(s, u.rank, u.lead);
    const tiers = B.fronts
      .map((f, j) =>
        choose(
          "winterRank:" + (j + 1),
          j + 1 + "<small>" + (q?.full[j] ? "全护" : q?.wins[j] ? "胜" : "") + "</small>",
          j === i,
          f.name + "　" + B.requirement(s, j + 1)
        )
      )
      .join("");
    const route = lanes(u.lead);
    const prizes = ["号令 +" + rules.signal, "各闸修 " + rules.repair, "射速翻倍 " + rules.boost + " 秒"];
    const picks = names.map((name, j) => choose("winterLead:" + j, B.names[j], u.lead === j)).join("");
    const order = route
      .map(
        (n, j) =>
          '<div data-lit="true"><strong>' +
          names[j] +
          "　" +
          B.names[n] +
          "</strong><span>" +
          prizes[j] +
          "</span></div>"
      )
      .join("");
    const steps =
      caption("选首车入闸", "每波接应一辆，依次轮换") +
      '<div class="winter-picks">' +
      picks +
      '</div><div class="winter-line">' +
      order +
      "</div>" +
      '<div class="winter-tip">跟车 ' +
      rules.radius +
      " 米内减伤 " +
      rules.guard +
      "% 并修车。按 <kbd>" +
      hot(9) +
      "</kbd> 冲开路障。<br>守住两闸并送达两车。每阶首胜 +2 港印，首次全护再 +1。</div>";
    const completed = q?.wins[i]
      ? "已胜 " + q.wins[i] + " 场　全护 " + q.full[i] + " 场"
      : d.st === 3
        ? "本阶尚未送达两车"
        : "首胜可挂禾穗长旗";
    const need = B.requirement(s, u.rank);
    const link =
      g.hall < 2 && u.rank === 1
        ? btn("council", "升级议事厅 ›")
        : u.rank > 1 && !s.bastion.wins[i - 1]
          ? btn("winterRank:" + i, "回到上一阶 ›")
          : btn("gates", "前往秘境 ›");
    return (
      '<div class="winter-tier"><strong>' +
      front.name +
      "　<small>荐 Lv." +
      front.lv +
      "</small></strong><div>" +
      tiers +
      "</div></div>" +
      steps +
      (d.st === 3 ? flags(s, btn) : "") +
      (d.st < 2
        ? foot(
            "先完成「" + W.chapters[d.st] + "」。",
            btn("winterPage:" + d.st, "返回当前章　›", "primary")
          )
        : foot(
            need || completed,
            btn("winterGates", "布防　F4 ›") +
              (ready ? btn("winterGo:" + u.rank, "护送出战　›", "primary") : link)
          ))
    );
  }
  function page(g, v, u, h) {
    const s = g.s,
      q = W.inspect(s, u.meal),
      j = u.chapter,
      done = q.st > j;
    if (u.day !== s.civic.day || !q.ready) u.ticket = null;
    const angle = v.inspection?.winter ? v.inspection.angle() : undefined;
    const book =
      j === 2
        ? convoy(g, u, q, h)
        : done
          ? archive(s, u, q, h.btn)
          : j === 1 && q.st === 0
            ? caption("接通南堤防线", "未开启") +
              defense(q) +
              row(
                q.network.wall && q.network.tower,
                "桥头修路通往城门",
                "相邻的城墙与烽塔才能提供守备。",
                h.btn("winterSouth", "南堤 ›")
              ) +
              row(
                q.wage >= 2,
                "两名闸卫当值",
                "征募需布匹，当值需粮饷。",
                h.btn("winterOffice:7", "治城令 ›")
              ) +
              foot("请先交付第一车口粮。", h.btn("winterPage:0", "返回第一章　›", "primary"))
            : (j ? wall : ration)(g, u, q, h);
    const legend =
      '<div class="winter-story"><span>卷 ' +
      numerals[j] +
      "　·　霜港城防纪事</span><h2>" +
      W.chapters[j] +
      "</h2><p>" +
      lines[j][0] +
      "<br>" +
      (done ? finished[j] : lines[j][1]) +
      "</p></div>";
    const exhibit = u.study
      ? h.detailTools +
        '<canvas id="winterModel" width="980" height="1150" tabindex="0" aria-label="' +
        names[j] +
        '与押运人。拖动旋转，滚轮缩放"></canvas>'
      : legend;
    const hero =
      '<article class="showpiece winter-cover" data-study="' +
      u.study +
      '" style="--wing:' +
      (1 - j) +
      '">' +
      h.btn("winterStudy", u.study ? "‹　回到画卷" : "端详" + names[j] + "　›", "winter-study") +
      exhibit +
      "</article>";
    h.title(
      W.title,
      '<section class="display-case winter-table">' +
        hero +
        '<div class="winter-desk">' +
        tabs(q.st, u) +
        '<div class="winter-body">' +
        book +
        "</div></div></section>",
      true
    );
    if (!u.study) return;
    const canvas = document.getElementById("winterModel");
    v.preview(canvas, { relief: j }, undefined, undefined, angle ?? -0.88);
    if (v.inspection) v.inspection.winter = true;
  }
  function select(g, u, cmd, n) {
    if (!g.town || g.result) return false;
    const s = g.s;
    if (cmd === "winterPage" && Number.isInteger(n) && W.chapters[n]) {
      u.chapter = n;
      u.study = false;
    } else if (cmd === "winterStudy") {
      u.study = !u.study;
      return true;
    } else if (cmd === "winterMeal" && !u.chapter && !W.stage(s) && [1, 6].includes(n)) u.meal = n;
    else if (cmd === "winterRank" && Number.isInteger(n) && n > 0 && n <= B.fronts.length) u.rank = n;
    else if (cmd === "winterLead" && B.relief.valid(n)) u.lead = n;
    else if (cmd === "winterQuote" && n === u.chapter && n === W.stage(s)) {
      u.ticket = W.quote(g, u.meal);
      u.day = s.civic.day;
      return !!u.ticket;
    } else if (cmd !== "winterCancel") return false;
    u.ticket = null;
    return true;
  }
  function receipt(g, btn) {
    const p = g.convoyPrize;
    if (!g.siege?.relief) return "";
    const result = p
      ? (p.perfect ? "三车全护" : "车队入城") +
        (p.seals ? "　港印 +" + p.seals : "") +
        (p.honor ? "　获" + W.flag[p.honor] + (p.honor === 1 && p.fresh ? "、" + W.flag[2] : "") : "")
      : g.siege.relief.saved < 2
        ? "尚未护送两车入城"
        : "外闸未守住";
    return (
      '<div class="winter-outcome"><span>' + result + "</span>" + btn("winter", "铁门之冬 ›") + "</div>"
    );
  }
  // A loss at a broken gate calls for a different repair from a broken
  // cart. The recommendation below uses the selected load's own hits.
  function advice(row, lane, win) {
    if (!row) return "车队尚未驶出。先保住前一道闸与骑士的生命。";
    if (row.status === 3) return lane + "已破。修城墙增加耐久，或在这里布置济潮所。";
    if (row.status === 0) return "车尚在路上。保住两闸并留意自己的生命，贴车可同时修车。";
    const loss = Math.max(...row.wounds);
    if (!loss)
      return win ? "此车完好入关。下一波会从另一条车道驶来。" : "此车无伤。守住另外两道闸门才能完成契约。";
    return [
      "钳击最重。靠近粮道，冲开锯足潮蟹再追击。",
      "炮击最重。优先击杀后排炮螺，落弹前冲出火圈。",
      "冲撞最重。巨螯无法撞开，留技能打断它的蓄势。",
    ][row.wounds.indexOf(loss)];
  }
  function history(r, b, cart, btn) {
    const q = Log.read(r.wall),
      alt = Log.read(b?.wall);
    if (!q) return "";
    const w = q.carts[cart],
      lane = B.names[(q.lead + cart) % 3],
      courier = names[cart];
    const complete = r.result === 1 && q.saved >= 2;
    const summary = complete
      ? q.saved === 3
        ? "三车全护"
        : "两车入城"
      : r.result !== 1
        ? "守闸未成"
        : "守闸成功，护送未成";
    const paths = lanes(q.lead)
      .map((i, j) => {
        const c = q.carts[j],
          d = alt?.carts[j];
        const compare = !alt
          ? ""
          : "<span>对照　" + (!d ? "未出发" : B.names[d.lane] + " · " + d.end) + "</span>";
        const cls = c?.status === 1 ? "safe" : c?.status ? "lost" : "cold";
        const bar = '<i data-delivery="' + cls + '" style="--travel:' + (c?.travel || 0) + '%"><i></i></i>';
        return choose(
          "battleCart:" + j,
          "<b>" +
            B.names[i] +
            "　" +
            names[j] +
            "</b>" +
            bar +
            "<span>" +
            (c ? c.end + "　" + Math.floor(c.travel) + "%" : "未出发") +
            "</span>" +
            compare,
          j === cart
        );
      })
      .join("");
    const damage = w
      ? w.wounds
          .map(
            (n, i) => "<span>" + ["钳击", "炮弹", "冲撞"][i] + " <b>" + (n ? "−" + n : "0") + "</b></span>"
          )
          .join("")
      : "";
    const gain = w?.received;
    const delivered =
      w?.status === 1
        ? gain
          ? ["号令 +" + gain, "修闸 +" + gain, "加速 " + gain + " 秒"][cart]
          : "抵达时补给已足"
        : "";
    const repair = w
      ? '<div class="jr-repairs">' +
        damage +
        "<span>贴车减免 <b>" +
        w.guarded +
        "</b></span><span>修车 <b>+" +
        w.mended +
        "</b></span></div>" +
        '<div class="jr-repairs"><span>耐久 <b>' +
        w.hp +
        " / " +
        w.max +
        "</b></span><span>冲刺 " +
        w.orders +
        " 次　撞开 " +
        w.shoved +
        " 次</span><span>" +
        delivered +
        "</span></div>"
      : "";
    return (
      '<div class="jr-relief"><div class="jr-pass"><strong>' +
      summary +
      "</strong><span>送达 " +
      q.saved +
      " / 3　港印 +" +
      q.seals +
      "</span></div>" +
      '<div class="jr-routes" role="group" aria-label="选择出行车次">' +
      paths +
      '</div><section aria-live="polite"><b>' +
      lane +
      " · " +
      courier +
      "</b>" +
      repair +
      "<p>" +
      advice(w, lane, complete) +
      '</p></section><div class="jr-pass"><small>按车次比较，每条路线从出发地指向闸门。</small>' +
      btn("battleWinter", "按此路线再布防　›") +
      "</div></div>"
    );
  }
  return { state, open, page, select, receipt, lanes, firstWard, history };
})();
if (typeof module !== "undefined") module.exports = FrostWinterUI;
