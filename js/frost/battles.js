"use strict";
// F9 reviews completed outings. References, selected sockets and the
// time cursor belong only to the open window, never to the campaign.
const FrostBattles = (() => {
  const J = FrostJournal,
    A = FrostArsenal;
  const scenes = ["秘境", "探索", "星潮远航", "守城", "救援", "沉城", "鲸歌", "驿路", "守夜", "登舰", "镜厅", "断链", "巷战", "会猎", "海岬"];
  const outcomes = ["失利", "凯旋", "撤离"];
  const colors = ["#edc27b", "#fb996d", "#80d9ff", "#bfa0ff"];
  const mode = (r) => (r.tour ? "远猎" + (r.tour[0]+1) + (r.tour[2]?"追影":"") : r.wall?.winter ? "护送" : r.hunt?.[1] ? "险猎" : r.survey?.night ? "夜渡" : scenes[r.mode]) + " · " + r.tier + (r.mode === 2 ? " 层" : " 阶");
  const name = (r) =>
    r.wall?.winter ? FrostWinter.title :
    r.mode === 14 ? FrostGale.boss + " · " + FrostGale.tiers[r.tier - 1].name :
    r.mode === 12 ? FrostRaid.title + " · " + FrostRaid.tiers[r.zone].name :
    r.mode === 11 ? FrostAbbey.title + " · " + FrostAbbey.tiers[r.tier - 1].name :
    r.mode === 10 ? "逆光镜厅 · " + FrostPrism.tiers[r.tier - 1] :
    r.mode === 9 ? "沉锚号 · 霍岑" :
    r.mode === 8 ? FrostNightfall.nights[r.night[0]].name :
    r.mode === 7 ? FrostPostroad.districts[r.zone].name :
    r.mode === 5
      ? FrostDelve.regions[r.zone][0]
      : r.mode === 1
        ? FrostTrail.regions[r.zone].name
        : Frost.zones[r.zone].name;
  const duration = (n) =>
    n >= 60000
      ? Math.floor(n / 60000) + "分" + Math.floor((n / 1000) % 60) + "秒"
      : Math.round(n / 100) / 10 + "秒";
  const number = (n) => n.toLocaleString("zh-CN");
  const weapon = (n) => A.names[0][n];
  const outcome = (r) => `<span class="jr-stamp is-${r.result}">${outcomes[r.result]}</span>`;
  const band = (r) =>
    (r.band === 5 ? "原装" : A.stations[r.band]) +
    (r.suit[0][1] === 3 ? " · " + A.fletching.styles[r.arrows?.[0] ?? 0].name : "");
  const same = FrostWakeLog.matching;
  const state = () => ({
    index: 0,
    compare: -1,
    slot: 0,
    gear: false,
    vigil: false,
    stop: -1,
    chart: false,
    convoy: false,
    cart: 0,
    tick: -1,
    fromBag: false,
  });
  function pick(u, list, index) {
    if (!list[index]) return;
    u.index = index;
    u.stop = -1;
    u.tick = -1;
    if (!list[index].survey) u.chart = false;
    if (!list[index].wall?.winter) u.convoy=false;
    u.cart=0;
    u.compare = J.similar(list, index);
  }
  function open(u, g, fromBag) {
    Object.assign(u, state(), { fromBag });
    pick(u, g.s.fights, 0);
  }
  function icon(r, slot) {
    const [tier, skin, dye, polish] = r.suit[slot];
    return FrostArmory.icon(
      { slot, tier, imprint: { skin, dye, polish } },
      r.crest ? { crest: true, style: r.crest - 1 } : null,
    );
  }
  function navigation(list, u, btn) {
    return (
      `<div class="jr-nav"><div class="jr-kicker">出击记录 <b>${list.length} / ${J.limit}</b></div>` +
      list
        .map((r, i) =>
          btn(
            "battlePick:" + i,
            `<span class="jr-arm">${icon(r, 0)}</span>
 <span class="jr-location"><b>${name(r)}</b><small>${mode(r)}</small></span>
 <span class="jr-edge">${outcome(r)}<small>${i === 0 ? "最近" : "#" + (i + 1)}</small></span>`,
            "jr-card" + (u.index === i ? " active" : ""),
          ),
        )
        .join("") +
      `<small class="jr-note">保留最近六次正式结算。演武场和中途离开的秘境不计入。</small></div>`
    );
  }
  function selector(list, u) {
    const options = list
      .map((r, i) =>
        i === u.index
          ? ""
          : `<option value="${i}" ${i === u.compare ? "selected" : ""}>#${i + 1} ${r.survey?.night ? "夜渡 " : ""}${name(r)} ${r.tier}${r.mode === 2 ? "层" : "阶"} · ${weapon(r.grip)}${r.survey?.night ? "" : " · "+outcomes[r.result]}</option>`,
      )
      .join("");
    return `<label class="jr-compare">对照 <select id="battleCompare" ${options ? "" : "disabled"}><option value="-1">${u.gear ? "当前穿戴" : "不比较"}</option>${options}</select></label>`;
  }
  function heading(list, u, btn) {
    const r = list[u.index],
      b = list[u.compare];
    const alt = b ? `#${u.compare + 1} ${weapon(b.grip)} · ${band(b)}` : "";
    return `<div class="jr-tools">
 <div>${btn("battleMode:0", "交锋回顾", !u.gear && !u.vigil && !u.chart && !u.convoy ? "active" : "")}${btn("battleMode:2", "守势复盘", u.vigil ? "active" : "")}${btn("battleMode:1", "开战配装", u.gear ? "active" : "")}${r.survey ? btn("battleMode:3", "航迹", u.chart ? "active" : "") : r.wall?.winter ? btn("battleMode:4","护车",u.convoy?"active":"") : ""}</div>${selector(list, u)}
 </div><div class="jr-hero">
 ${icon(r, 0)}<div><div>${outcome(r)}<strong>${name(r)}</strong>　${mode(r)}</div>
 <small>Lv.${r.level}　${weapon(r.grip)} · ${band(r)}　${r.kills} 击杀　${r.draws} 换手</small></div>
 <div class="jr-caption">${b ? (same(r, b) ? "同地同阶" : "场地或难度不同") + "<small>" + alt + "</small>" : `横版远征 ${r.aid} 战<small>${r.gear} 件装备　${r.mode === 5 ? r.wax + " 灯髓" : r.core + " 魂核"}　${r.gold} 金</small>`}</div></div>`;
  }
  function compare(label, a, b, fmt = number, reverse = false, grade = true, change = fmt) {
    const v = b != null ? a - b : 0;
    let delta = "";
    if (b != null)
      delta = `<em class="${!grade || v === 0 ? "" : v > 0 !== reverse ? "jr-up" : "jr-down"}" title="对照 ${fmt(b)}">${v === 0 ? "持平" : (v > 0 ? "+" : "−") + change(Math.abs(v))}</em>`;
    return `<div><span>${label}</span><strong>${fmt(a)}</strong>${delta}</div>`;
  }
  function figures(r, b) {
    return `<div class="jr-figures">${compare("有效伤害", J.total(r), b ? J.total(b) : null)}
 ${compare("实战秒伤", J.dps(r), b ? J.dps(b) : null)}
 ${compare("生命损失", J.loss(r), b ? J.loss(b) : null, number, true)}
 ${compare("战斗用时", r.ms, b?.ms, duration, true, r.result === 1 && b?.result === 1 && same(r, b))}</div>`;
  }
  function timeline(r) {
    const spans = r.frames.map((_, i) => J.slice(r, i));
    const width = 720,
      top = 91,
      unit = width / spans.length;
    const max = Math.max(1, ...spans.map((s) => s.dealt));
    const points = spans.map((a, i) => [(i + 0.5) * unit, top - a.hp * 0.84]);
    const bars = spans
      .map((s, i) => {
        const h = (s.dealt * 74) / max,
          x = points[i][0],
          w = Math.min(40, unit * 0.72);
        return `<rect x="${x - w / 2}" y="${top - h}" width="${w}" height="${h}" fill="url(#jrIron)"/>
    ${s.wounds ? `<path d="M${x - 4} 95h8l-4 5z" fill="#ff9876"/>` : ""}
    ${s.breaks ? `<path d="M${x} 3l4 4 -4 4 -4 -4z" fill="#fff0ab"/>` : ""}`;
      })
      .join("");
    return `<section class="jr-graph" aria-label="战斗时间轴"><div class="jr-key"><strong>交锋进程</strong>
 <span><i></i> 时段伤害</span><span class="jr-life">━　剩余生命</span><span class="jr-break">◆ 破防</span><span class="jr-loss">▾ 受伤</span><small>指向图表或按方向键回看</small></div>
 <div class="jr-plot">
 <svg viewBox="0 0 720 102" preserveAspectRatio="none" aria-hidden="true">
  <defs><linearGradient id="jrIron" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffdc94"/><stop offset="1" stop-color="#905632"/></linearGradient></defs>
  <path d="M0 7h720M0 49h720M0 91h720" stroke="#bda98146" stroke-dasharray="3 4"/>
  ${bars}<polyline points="${points.map((p) => p.join(",")).join(" ")}" fill="none" stroke="#78dfd6" stroke-width="2.3" vector-effect="non-scaling-stroke"/>
  ${points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" stroke="#99fcee" fill="#1f6266"/>`).join("")}
 </svg><div id="battleCursor"></div>
 <input id="battleTime" aria-label="查看交锋时段" type="range" min="0" step="1" max="${spans.length - 1}" value="${spans.length - 1}">
 </div><output id="battleReadout" for="battleTime"></output></section>`;
  }
  function activate(r) {
    const range = document.getElementById("battleTime");
    const bar = document.getElementById("battleCursor");
    const text = document.getElementById("battleReadout");
    const move = (index) => {
      const s = J.slice(r, index);
      if (!s) return;
      range.value = String(index);
      bar.style.width = 100 / r.frames.length + "%";
      bar.style.left = (100 * index) / r.frames.length + "%";
      const label = duration(s.start) + " – " + duration(s.end);
      text.innerHTML = `<b>${label}</b><span>${weapon(s.grip)}</span><span>伤害 ${number(s.dealt)}</span><span class="jr-life">生命 ${s.hp}%</span><span class="jr-loss">损失 ${number(s.wounds)}</span><span>破防 ${s.breaks} · 穿隙 ${s.gaps}</span>`;
      range.setAttribute(
        "aria-valuetext",
        Array.from(text.children)
          .map((n) => n.textContent)
          .join("，"),
      );
    };
    range.oninput = () => move(Number(range.value));
    range.onpointermove = (e) => {
      if (e.buttons) return;
      const q = range.getBoundingClientRect();
      move(
        Math.min(
          r.frames.length - 1,
          Math.max(0, Math.floor(((e.clientX - q.left) * r.frames.length) / q.width)),
        ),
      );
    };
    move(r.frames.length - 1);
  }
  function school(r) {
    const max = Math.max(1, ...r.dealt);
    return `<div class="jr-types"><div><b>属性</b><span></span><b>造成</b><b>承受</b></div>${A.schools.map((name, i) => `<div style="--element:${colors[i]}"><strong>${name}</strong><span><i style="width:${(r.dealt[i] * 100) / max}%"></i></span><span>${number(r.dealt[i])}</span><span>${number(r.wounds[i])}</span></div>`).join("")}</div>`;
  }
  function huntDetails(r, pair) {
    if (!r.hunt) return [];
    const m = J.readHunt(r.hunt);
    return [
      ["战旗", FrostMoot.standards[m.standard].name + (m.lace ? " · " + FrostGale.laces[m.standard].name : "")],
      [r.mode === 14 ? "破招 / 猎印" : "夺旗 / 猎印", pair(m.flags, m.marks)],
      ["掷旗 / 收旗", pair(m.casts, m.recalls)],
      ...(r.tour?[["远猎第 "+(r.tour[0]+1)+" 站"+(r.tour[2]?" · 追影":""),"引航灯 "+r.tour[1]+"/3"]]:[]),
      ...(m.relays?[["信隼移旗", number(m.relays)+" 次"]]:[]),
      ["战旗与猎技伤害", number(m.damage)],
      ["旗疗 / 旗盾", pair(m.heals, m.absorbed)],
      ["随队支援", m.order < 0 ? "无" : FrostPennants.names[m.order] + " × " + number(m.aid)],
      ...(r.mode === 14 ? [["截冲 / 破涡 / 避雷", [1, 2, 4].map((bit) => m.mask & bit ? "✓" : "–").join(" / ")],
        ["累计破甲", number(m.breaks)]] : []),
      ...(m.waves ? [["劈浪 / 来潮", pair(m.splits, m.waves)], ["旗后避浪", number(m.sheltered)]] : []),
      ...m.picks.map(({id, times}) => [FrostMoot.arts[id].name + " · " + FrostMoot.arts[id].when, number(times) + " 次"]),
    ];
  }
  function detail(r) {
    const pair = (a, b) => number(a) + " / " + number(b);
    const cells = [
      ...huntDetails(r, pair),
      ["命中 / 暴击", pair(r.hits, r.crits)],
      ["最高一击", number(r.peak)],
      ["碎甲 / 穿隙", pair(r.chips, r.gaps)],
      ["破防 / 断扣", pair(r.breaks, r.fatigueBreaks)],
      ["格挡 / 架反", pair(r.blocked, r.parries)],
      ["交锋 / 追斩", pair(r.binds, r.returns)],
      ["护盾吸收", number(r.absorbed)],
      ...(r.edging ? [["改装件拦截", number(r.edging[1])]] : []),
      ...(r.padding ? [["护衬缓冲", number(r.padding[1])]] : []),
      ["实际恢复", number(r.healed)],
      ...J.arrowStats(r.arrows),
      ...(r.bankShots ? [["反弹 / 命中", pair(r.bankShots, r.bankHits)]] : []),
      ...(r.cargo ? [["货堆 / 封蜡", pair(r.cargo, r.sealed)]] : []),
      ...(r.bashes || r.shieldsBroken ? [["盾击 / 破盾", pair(r.bashes, r.shieldsBroken)]] : []),
      ...(r.walls || r.clashes ? [["撞人 / 撞墙", pair(r.clashes, r.walls)]] : []),
      ...(r.wall?.winter ? [["送达 / 港印",pair(FrostWinterLog.read(r.wall).saved,r.wall.winter[1])]] : []),
      ...(r.raid ? [
        ["仓门 · " + FrostBorough.address(r.raid[0]),pair(r.raid[1],r.raid[2])],
        ["门损 / 绊车",pair(r.raid[3],r.raid[4])],
        ["修门 · 面包 / 腌鱼",pair(r.raid[5],r.raid[6])],
        ["架反 / 击退",pair(r.raid[7],r.raid[9])],
        ["守仓定向", Frost.slots[FrostRaid.slots[r.raid[8]]]],
        ...(r.raid.length===18&&r.raid.slice(10,13).some(Boolean)?[
          ["弩 / 工 / 盾",r.raid.slice(10,13).join(" / ")],
          ...(r.raid[10]?[["塔射命中 / 发射",pair(r.raid[14],r.raid[13])],["塔射伤害",number(r.raid[15])]]:[]),
          ...(r.raid[12]?[["护门次数 / 卸力",pair(r.raid[16],r.raid[17])]]:[]),
        ]:[]),
      ] : []),
      ...(r.abbey ? [
        ["断盘 / 反掷", pair(FrostAbbey.bits(r.abbey[1]), r.abbey[4])],
        ["架反 / 闪过", pair(r.abbey[3], r.abbey[5])],
        ["首盘定向", r.abbey[2] ? Frost.slots[FrostAbbey.boards[r.abbey[0]].slots[r.abbey[2] - 1]] : "无"],
      ] : []),
      ...(r.prism ? [["留影 / 折返",pair(r.prism[0],r.prism[1])],
        ["避开 / 架反",pair(r.prism[2],r.prism[3])],["灯火反击",number(r.prism[4])]] : []),
      ...(r.deck ? [["架反 / 卡锚",pair(r.deck[0],r.deck[2])],
        ["缴械 / 误击",pair(r.deck[3],r.deck[1])],["弹回 / 命中",pair(r.deck[4],r.deck[5])],
        ["挣脱 / 冲舷",pair(r.deck[6],r.deck[7])]] : []),
      ...(r.night ? [["灯扫 / 接应",pair(r.night[1],r.night[2])],
        ...(r.night[0] ? [[r.night[0]===1?"照破替身":"斩断悬灯",r.night[0]===1?r.night[3]:r.night[4]+" 对"]] : []),
        ...(r.tier>1 ? [["逆火反击",r.night[5]]] : [])] : []),
      ...(r.conducted || r.quenches ? [["导电 / 热裂", pair(r.conducted, r.quenches)]] : []),
      ...(r.flanks || r.ambushes ? [["绕袭 / 背袭", pair(r.flanks, r.ambushes)]] : []),
      ...(r.slips ? [["交锋落空", number(r.slips)]] : []),
      ...(r.stray ? [["引火命中", number(r.stray)]] : []),
      ...(r.beastDamage ? [["战兽伤害", number(r.beastDamage)]] : []),
      ...(r.released ? [["星痕伤害", number(r.released)]] : []),
    ];
    return `<div class="jr-detail">${school(r)}<dl>${cells.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl></div>
 <small class="jr-tip">${r.last ? "末次受伤　" + A.schools[r.school] + " −" + r.last : "全程未损失生命"}　·　${r.result === 0 && r.frames.at(-1)[1] === 0 ? "这一击使骑士倒下。" : "最高一击含溢出伤害。"} 秒伤按整场耗时计算。</small>`;
  }
  function piece(suit, slot, label) {
    const [, skin, dye, polish, plus, score, family, word, holes, filled] = suit.suit[slot];
    const ink = dye ? A.dyes[dye][0] : suit.crest ? "潮汐纹饰" : A.dyes[0][0];
    return `<div class="jr-piece">${icon(suit, slot)}<div><small>${label}　·　${A.slots[slot]}${slot === 9 && suit.edging?.[0] ? " · " + A.edging.patterns[suit.edging[0]].name : slot === 1 && suit.padding ? " · " + A.lining.patterns[suit.padding[0]].name : slot ? "" : " · " + band(suit)}</small>
 <strong>${A.names[slot][skin]}${plus ? " ＋" + plus : ""}</strong>　${A.statText(slot, score)}
 <small>${ink} · ${A.surface(slot)[polish][0]}　${filled} / ${holes} 孔</small>
 <small>${family ? A.sets[family].name : "散件"}　${word ? "「" + A.words[word - 1].name + "」" : "无铭文"}</small></div></div>`;
  }
  function wardrobe(g, u, r, b, btn) {
    const a = g.attributes;
    const other = b ?? {
      suit: J.equipment(g.s.equip),
      arrows: [a.head ?? 0],
      band: g.s.equip[0].imprint?.weight ?? 5,
      edging: a.edging ? [a.edging, 0] : undefined,
      padding: a.lining ? [a.lining, 0] : undefined,
      crest: g.s.tide.crest ? 1 + g.s.tide.style : 0,
      life: a.hp,
      attack: Math.round(a.attack),
      armor: Math.round(a.armor),
      crit: Math.round(a.crit * 1000),
    };
    const shapes = r.suit
      .map((entry, i) => {
        const diff =
          (!i && (r.band !== other.band || (r.arrows?.[0] ?? 0) !== (other.arrows?.[0] ?? 0))) ||
          (i === 9 && (r.edging?.[0] ?? 0) !== (other.edging?.[0] ?? 0)) ||
          (i === 1 && r.padding?.[0] !== other.padding?.[0]) ||
          entry.some((v, k) => v !== other.suit[i][k]) ||
          (!entry[2] && r.crest !== other.crest);
        return btn(
          "battleSlot:" + i,
          icon(r, i) + `<small>${A.slots[i]}</small>`,
          (u.slot === i ? "active " : "") + (diff ? "jr-diff" : ""),
        );
      })
      .join("");
    return `<div class="jr-figures">${compare("攻击", r.attack, other.attack)}${compare("护甲", r.armor, other.armor)}${compare("生命上限", r.life, other.life)}${compare(
      "暴击率",
      r.crit,
      other.crit,
      (v) => v / 10 + "%",
      false,
      true,
      (v) => v / 10 + "点",
    )}</div>
 <div class="jr-key"><strong>当时穿戴</strong>　<span class="jr-break">◆</span> 标出外观、配重、强化、主属性、套装或镶嵌有差异的部位</div>
 <div class="jr-suit">${shapes}</div>
 <div class="jr-pieces">${piece(r, u.slot, "出击 #" + (u.index + 1))}${piece(other, u.slot, b ? "对照 #" + (u.compare + 1) : "当前穿戴")}</div>
 <small class="jr-tip">保留开战时的属性与装备摘要，不含随机词缀明细。战斗中换手可在交锋进程里查看。</small>`;
  }
  function panel(g, u, { title, btn, dispatch }) {
    const list = g.s.fights;
    const r = list[u.index],
      b = list[u.compare];
    const back = btn("battleBack", u.fromBag ? "返回属性" : "关闭　F9");
    if (!r)
      return title(
        "战斗记录",
        `<div class="jr-empty">${FrostArmory.icon(g.s.equip[0], g.s.tide)}<h2>尚无出击记录</h2><p>完成一场秘境战斗后，回港按 F9，查看命中、生命变化和当时的装备。</p><small>胜利、战败与沉城撤离都会留下记录。演武场仅在本次对练内计分。</small><div class="pair">${back}${btn("gates", "前往秘境之门", "primary")}</div></div>`,
      );
    title(
      "战斗记录",
      `<div class="jr-body">${navigation(list, u, btn)}
 <section class="jr-main" style="--jr-zone:${Frost.zones[r.zone].color}">
 ${heading(list, u, btn)}
 ${u.convoy ? FrostWinterUI.history(r,b,u.cart,btn) : u.chart ? FrostWakeChart.panel(r, b, g.s) : u.vigil ? FrostVigil.panel(r, b, compare) : u.gear ? wardrobe(g, u, r, b, btn) : figures(r, b) + timeline(r) + FrostAutoBattleUI.history(r, b) + detail(r)}
 </section></div><div class="jr-footer"><small>${u.convoy ? "首辆车决定闸口次序，守城奖励与护送奖励分开结算。" : u.chart ? FrostWakeChart.hint(r) : b ? "差值为所选场次减去对照场次。" + (same(r, b) ? "" : "场地或难度不同，请结合出击条件比较。") : u.gear ? "差值为开战属性减去当前属性。" : "再次挑战同一地点与难度，可自动对照前一次战绩。"}</small>${r.pace ? btn("raceBook", "走位与追影　›", "rv-launch") : ""}${back}</div>`,
      true,
    );
    if (u.chart) FrostWakeChart.activate(r, u);
    else if (u.vigil) FrostVigil.activate(r, u);
    else if (!u.gear && !u.convoy) activate(r);
    const picker = document.getElementById("battleCompare");
    picker.onchange = () => dispatch("battleCompare:" + picker.value);
  }
  return { state, open, pick, panel };
})();
