"use strict";
// The knight's skill book and drill hall share the current build, including
// inscriptions, food, banners and weapon shape. The yard never writes a score
// or an inventory reward to the player's save.
const FrostSchool = (() => {
  const D = FrostFencing,
    { skills, zones } = Frost;
  const state = () => ({ skill: 0, zone: 0, mode: 0, profile: true, cannon: false, ram: false });
  const fmt = (n) => Number(n.toFixed(2));
  const colors = ["#ffbf63", "#88e4ff", "#ff9755", "#d2a4fc"];
  function raid(g) {
    const f = D.forms[D.weapon(g.s)];
    const id = FrostMainspring.worn(g), spring = FrostMainspring.patterns[id];
    const wait = f.cool * g.attributes.cooldown;
    const seconds = (tune) => fmt(wait * (1 + tune.recovery / 100));
    let timing = `消耗 ${D.cost} 战意，冷却 ${fmt(wait)} 秒。`;
    if (id) {
      const { on, off } = spring;
      const refund = on.refund ? `，返 ${on.refund} 战意` : "";
      const force = on.force ? `，冲击 ${on.force > 0 ? "+" : "−"}${Math.abs(on.force)}%` : "";
      const miss = on.recovery === off.recovery ? "" : `，错过时 ${seconds(off)} 秒`;
      timing = `需 ${D.cost} 战意。<span class="spring-window">${spring.name} ${FrostMainspringUI.range(id)}</span> 咬合，威力 +${on.harm}%${force}${refund}，冷却 ${seconds(on)} 秒${miss}。`;
    }
    return `<div class="maneuvers" style="--hue:${f.color}">
       <div><kbd data-keycap="7">L</kbd><span><b>${f.name}　·　蓄力 ${fmt(f.wind)} 秒</b>
       <small>${f.detail}${timing}</small></span></div>
       <div><kbd data-keycap="6">Shift</kbd><span><b>架挡　·　精准窗口 ${D.perfect} 秒</b><small>反击正面刀斧与飞弹，迟挡减伤 68%。${FrostShieldRush.freeHand(D.weapon(g.s)) ? "长按举盾，松手恢复臂力。" : "用疾步躲开背袭和地面攻击。"} </small></span></div>
    </div>`;
  }
  function book(g, u, { title, btn, icon }) {
    const s = g.s,
      d = s.discipline,
      focus = u.skill,
      active = D.skill(s, focus, skills[focus], g.attributes),
      path = d.path[focus];
    const skillTabs = skills
      .slice(0, 4)
      .map((baseSkill, i) => {
        const sk = D.skill(s, i, baseSkill);
        const branch = D.variant(s, i);
        const rank = s.talents[i],
          level = d.master[i];
        const disabled = !s.points || level >= D.masterLimit;
        const learned = rank === 8 ? "精通 " + level : "等级 " + rank;
        const select = btn(
          "skillTab:" + i,
          `${i === 0 && D.weapon(s) >= 3 ? FrostArmory.icon(s.equip[0], s.tide) : icon(i + 1)}<span><b>${sk.name} <kbd data-keycap="${i}">${sk.key}</kbd></b><small>${learned}　·　${branch?.[0] || "原式"}</small></span>`,
          i === focus ? "active" : "",
        );
        const step = rank < 8 ? 16 : 3;
        const next = "+" + step + "%";
        const branchIndex = D.reaches.indexOf(rank + 1);
        const gain = branchIndex < 0 ? "" : "，解锁「" + D.variant(s,i,branchIndex + 1)[0] + "」";
        const increase = Math.round(100 * (D.strength(s, i) - 1)) + step;
        const move = level >= D.masterLimit ? "精通已满" : "消耗 1 技能点，等级增伤升至 " + increase + "%" + gain;
        const plus = btn(
          "learn:" + i,
          `<span aria-label="升级${sk.name}，${move}" title="${move}">＋</span><small>${level >= D.masterLimit ? "已满" : next}</small>`,
          "drill-plus",
          disabled,
        );
        return `<div style="--hue:${colors[i]}">${select}${plus}</div>`;
      })
      .join("");
    const base = `<div class="study-intro"><div><h3>${active.name}　·　${D.variant(s, focus)?.[0] || "原式"}</h3>
      <small>${fmt(g.cooldown(focus))} 秒冷却　·　${g.skillCost(focus)} 魔力　·　等级增伤 ${Math.round((D.strength(s, focus) - 1) * 100)}%</small></div>
      ${btn("skillPath:0", "恢复原式", "", !path || !g.town)}</div>
      <p>${active.desc}${FrostChannel.forms[focus] ? "<br>按住蓄力，松开发动。" + FrostChannel.forms[focus].detail : ""}</p>`;
    const selection = D.schools[focus]
      .map((_, j) => {
        const [name, hint] = D.variant(s, focus, j + 1);
        const ready = s.talents[focus] >= D.reaches[j],
          wear = path === j + 1;
        return btn(
          "skillPath:" + (j + 1),
          `<b>${name}</b><span>${hint}</span><em>${wear ? "已选" : !ready ? "需 " + D.reaches[j] + " 级" : g.town ? "选用" : "回城"}</em>`,
          wear ? "active" : "",
          !ready || !g.town || wear,
        );
      })
      .join("");
    title(
      "骑士战技",
      `<section class="academy" style="--hue:${colors[focus]}">
      <div class="study-tools"><span>可用技能点　<strong>${s.points}</strong></span>
      ${btn("unlearn", "洗点 · 45 金币", "", !g.town || !D.refund(s) || s.stock[4] < 45)}
      ${btn("codex", "敌人图鉴　Y")}
      ${btn("sigils", "战印 · " + (Frost.sigils[s.sigil]?.name || "未佩戴"), "sigil-link")}
      ${btn("yard", "进入演武场", "primary", !g.town)}</div>
      ${FrostSequenceUI.panel(g, focus, btn)}
      <div class="study-grid">
        <div class="study-skills">${skillTabs}</div>
        <section class="study-panel">${base}<div class="study-path">${selection}</div></section>
      </div>
      <small class="study-note">${g.town ? "点 ＋ 升级本招。回城可自由切换已解锁分支，每招选一种。" : "战斗中可以升级，回城后再切换分支或洗点。"}技能升至 8 级后可再投入 18 点精通，每点增伤 3%。</small>
      ${raid(g)}
      <div class="study-keys"><span><span data-keycap="4">空格</span>　疾步 · 冷却 ${fmt(g.cooldown(4))} 秒</span><span>命中、架挡、精准闪避可积攒战意</span><span><span data-keycap="5">F</span>　血瓶 × ${g.h.pots}</span></div>
    </section>`,
      true,
    );
  }
  function yard(g, u, { title, btn, portrait }) {
    const z = u.zone,
      s = g.s;
    const ranged = FrostBallistics.ranged(D.weapon(s));
    const bow = D.weapon(s) === FrostBallistics.bow;
    const range = bow && u.mode === 6;
    if (!bow && ranged && u.mode === 6) u.mode = 2;
    const zonesBar = zones
      .slice(0, 3)
      .map((area, i) =>
        btn(
          "practiceZone:" + i,
          u.mode === 9
            ? (u.ram
                ? ["正面截停", "侧翼撞头", "背水护闸"]
                : u.cannon
                  ? ["平架截弹", "高架护闸", "沉船架反"]
                  : ["平架迎钳", "高架拦钳", "正面架反"])[i]
            : area.name,
          i === z ? "active" : "",
          !!i && !s.wins[i - 1],
        ),
      )
      .join("");
    const scenarios = D.drills
      .map(([label, text], i) => {
        const closed = (i === 6 && ranged && !bow) || (i === 3 && !s.wins[z]);
        if (i === 1 && bow) text = "三名固定目标。可另开六箭走靶赛，试用不同箭镞，练提前量。";
        if (i === 6 && ranged) {
          if (bow) {
            label = "反弹射击";
            text = "让箭擦过铜板，绕过货堆击中守卫。浅角只能反弹一次。";
          } else text = "换近战武器可练交锋，换长弓可练反弹射击。";
        }
        if (i === 9 && u.ram) text = "三次撞城。平架护住腰腹，留出退路，近闸时靠架反截停撞梁。";
        if (i === 9 && u.cannon) text = "三轮实弹。平架或高架挡炮，抓住出膛后的节奏将炮弹击回炮身。";
        if (i === 5 && !bow) text = "重击前排撞墙，拆散货堆。装备长弓可练反弹射击。";
        return btn(
          "practiceMode:" + i,
          `<b>${label}</b><small>${text}</small>`,
          u.mode === i ? "active" : "",
          closed,
        );
      })
      .join("");
    const style = FrostBulwark.styles[z];
    const opponent =
      u.mode === 8
        ? "mage"
        : u.mode === 7
          ? "shield"
          : u.mode === 0 || u.mode === 6 || u.mode === 2
            ? "blade"
            : "";
    let heading = zones[z].boss;
    let hint = s.wins[z] ? "已解锁狂暴对练" : "通关当地秘境解锁首领对练";
    if (u.mode === 0) {
      const id = D.weapon(s);
      heading = FrostImpact.zones[z][0] + " · 甲扣";
      hint =
        id === 4
          ? "星杖侧重法术。换上物理武器，可击落守卫的肩甲并追击缺口。"
          : "击落两肩才能拆胸扣。" +
            FrostArsenal.names[0][id] +
            "命中缺口，物理伤害再加 " +
            FrostArmor.bonus(id, g.attributes.m.expose) +
            "%。";
    } else if (u.mode === 1) {
      heading = bow ? "射术 · 六箭走靶" : "试刃 · 群体";
      hint = bow
        ? "左键瞄准青色提前点。射中指定守卫得分，前排挡箭时等它跑过，或换长梭针。"
        : "固定三名守卫，练习范围伤害。换成长弓后可参加六箭走靶赛。";
    } else if (u.mode === 9 && u.ram) {
      heading = "铸潮巨螯 · 撞城";
      hint = [
        "离闸 2.9 米。平架接撞，松盾回力。每轮向前补位，留出退路。",
        "偏到右侧 1.84 米。留意最外侧撞头。侧闪能避开身体伤害，木闸仍会受击。",
        "闸前只剩 0.58 米。等提示亮起再点按架挡，直接截停撞梁。",
      ][z];
      if (!FrostShieldRush.freeHand(D.weapon(s))) hint = "当前武器占用双手，可练侧闪。换上持盾武器再试截停。";
    } else if (u.mode === 9 && u.cannon) {
      heading = FrostBastion.units[z === 2 ? 2 : 1] + " · 三炮";
      hint = [
        "炮弹出膛后按住架挡。平架接住来弹，随后松手回力。过早举盾容易力竭。",
        "守在木闸前 1.84 米。出膛后按住架挡并上滚，抬高盾冠截住炮弹。",
        "瞄准巨螯的船炮。等提示亮起时点按架挡，架反的炮弹飞回去碰到敌人才算命中。",
      ][z];
      if (!FrostShieldRush.freeHand(D.weapon(s)))
        hint = "当前武器占用双手，适合练闪避。要截弹，请换成能持盾的武器。";
    } else if (u.mode === 9) {
      heading = FrostBastion.units[z ? 2 : 0] + " · 三击";
      hint = [
        "持盾正面迎击。高举会露出胫甲。门后没有火力支援，需独自守住三击。",
        "持盾并上滚保护头肩。另一只螯仍能击打门板，注意调整站位。",
        "看准前螯离开肩侧的一刻点按架挡。架反能让两只螯一起停下。",
      ][z];
    } else if (u.mode === 8) {
      heading = FrostImpact.zones[z][1];
      hint = "面向法师。先练架反，再疾步让飞弹击中身后守卫。第三发高抛不会追踪。";
    } else if (u.mode === 7) {
      heading = style.name + "　" + style.hp;
      const first = FrostBulwark.pressure(g.attributes, D.weapon(s), z);
      hint =
        (first ? "首击削盾 " + Math.min(first, style.hp) + "，弱" + style.weak : "星杖能穿过盾面") +
        (FrostShieldRush.freeHand(D.weapon(s))
          ? "。贴近后架挡，再点普攻。正面盾击约削 " + FrostShieldRush.strength(g.attributes) + "。"
          : "。疾步绕侧后，武器伤害提高 45%。");
    } else if (range) {
      heading = "借铜板绕过货堆";
      hint = "左键点击铜板，沿金线反弹。用鼠标瞄准，按普攻键试不同角度。";
    } else if (u.mode === 6) {
      heading = FrostThreat.moves[z].name + " · 交锋";
      hint = "金色提示亮起时点按普攻。交锋后补一击，额外伤害 82%。";
    } else if (u.mode === 5) {
      heading = "借力破阵";
      hint = '重击前排撞墙，点击右侧货堆试拆。按 <span data-keycap="9">Z</span> 复原。';
    } else if (u.mode === 4) {
      heading = FrostWild.beasts[z].name;
      hint = FrostWild.beasts[z].skill;
    } else if (u.mode === 3) {
      const edge = FrostThreat.lords[z];
      hint = edge.name + " · " + edge.hint + "。金色提示亮起时按对应按键，可截击或架反。";
    } else if (u.mode === 2) {
      heading = FrostImpact.zones[z][0] + " · " + FrostThreat.moves[z].name;
      hint = FrostShieldRush.freeHand(D.weapon(s))
        ? "臂力 " +
          FrostBrace.capacity(g.attributes) +
          '。按住架挡，用 <span data-keycap="10">W</span> / <span data-keycap="11">A</span> / <span data-keycap="12">S</span> / <span data-keycap="13">D</span> 转向。' +
          ["滚轮向下平架接斧扫。", "滚轮向上高架接下劈。", "滚轮向下平架挡突刺。"][z] +
          "三卫轮战连守六击。"
        : "点按架挡迎击，或疾步避开后趁隙反击。换上持盾武器可开三卫轮战。";
    }
    title(
      "霜港演武场",
      `<section class="academy">
     <div class="yard-grid"><div class="drill-boss">${u.mode === 9 ? portrait(FrostBastion.zone, false, u.ram ? "" : u.cannon ? (z === 2 ? "" : "snail") : z ? "" : "crab") : portrait(z, u.mode === 4, opponent)}
       <div><b>${heading}</b><small>${hint}</small></div></div>
       <div class="yard-menu"><div>${zonesBar}</div>
          <section>${scenarios}</section>
          <div>${btn("book", "返回战技") + (u.mode === 9 ? btn("practiceGuns", u.cannon ? "切至断桩钳" : "切至雷螺炮") + btn("practiceRam", u.ram ? "切至断桩钳" : "切至撞城") : "") + (u.mode === 0 ? btn("practiceProfile", u.profile ? "站位 · 侧向" : "站位 · 正面") : "") + (u.mode === 1 && bow ? btn("practiceShoot", "六箭走靶", "active") : "") + (u.mode === 2 ? btn("practiceRelay", "三卫轮战", "", !FrostShieldRush.freeHand(D.weapon(s))) : "") + btn(range ? "practiceRange" : "practiceStart", "开始 · " + (u.mode === 9 && u.ram ? "撞城" : u.mode === 9 && u.cannon ? "截弹" : range ? "反弹射击" : D.drills[u.mode][0]), "primary")}</div>
       </div>
     </div>
     <p>第一击开始计时，按 <span data-keycap="9">Z</span> 重置。骑士倒下会自动恢复。练习使用当前装备和军需，满战意开场，保留军需，没有掉落或通关奖励。横版远征独立结算。</p>
     ${raid(g)}</section>`,
      true,
    );
  }
  // Scale both pose and combat clocks. Supply and song cues continue
  // at real time. Simulation steps inside a slowed lesson remain bounded.
  function tempo(g) {
    return D.tempo(g);
  }
  // The training clock only scales the practice world. When a guard
  // works use the swept contact time rather than the end of the tell.
  function giantLesson(g, el, key, guard) {
    const e = g.enemies[0],
      w = e?.wind,
      a = g.art;
    const tactic = FrostThreat.lords[g.zone];
    let label = tactic.hint,
      state = "watch",
      ratio = 0;
    if (e?.opening > 0) {
      state = "return";
      label = e.turned ? (g.h.cd[0] > 0 ? "交锋成功" : "按 " + key + " 追斩 +82%") : "空门 · 反击 +32%";
      ratio = Math.min(1, e.opening / (e.turned ? 1 : tactic.opening));
    } else if (a.cut?.crossing && !a.cut.crossing.missed && !a.cut.crossing.met) {
      state = "bind";
      label = "截击中";
      ratio = 1;
    } else if (w?.lord) {
      const meeting = FrostThreat.forecast(g, e, w);
      ratio = 1 - w.t / w.max;
      if (a.guard) {
        label = meeting ? "持稳架挡" : "已离开刃线";
      } else if (D.intercept(g) === e) {
        label = "按 " + key + " 截击";
        state = "bind";
      } else if (
        meeting &&
        meeting.eta < D.perfect &&
        a.defense <= 0 &&
        !(g.h.dash > 0) &&
        !a.held &&
        !(a.released > 0.21)
      ) {
        label = "按 " + guard + " 架反";
        state = "bind";
      } else if (!meeting) label = "等兵刃落空";
      else label = tactic.hint;
    } else if (a.block?.strong && a.block?.boss && g.riposte > 0) {
      label = "架反 · 趁势追击";
      state = "return";
      ratio = Math.min(1, g.riposte / 1.8);
    } else if (g.danger.length || g.shots.length) label = "避开地印和弹幕";
    else if (e?.spellDue) label = "下一招 · 提防法术";
    el.dataset.beat = state;
    el.querySelector("span").textContent = label;
    el.querySelector("i").style.transform = "scaleX(" + ratio + ")";
    speed(g, el);
  }
  function guide(g, el, key) {
    const t = g.tally,
      h = g.h,
      e = g.enemies[0],
      w = e?.wind;
    const a = g.art.cut?.crossing;
    let label = "等候来招",
      state = "watch",
      fraction = 0;
    if (e?.turned && e.opening > 0) {
      fraction = Math.min(1, e.opening);
      label = h.cd[0] > 0 ? "交锋成功" : "按 " + key + " 追斩 +82%";
      state = "return";
    } else if (a && !a.missed && !a.met) {
      state = "bind";
      label = "截击中";
      fraction = 1;
    } else if (w?.move) {
      fraction = Math.min(1, 1 - w.t / w.max);
      if (D.intercept(g) === e) {
        state = "bind";
        label = "按 " + key + " 交锋";
      } else
        label = h.cd[0] > 0 ? "挥击恢复中" : w.move.name + (w.t <= w.span ? " · 疾步避开" : " · 等待金光");
    } else if (t.returns && e?.cool > 0.24 && h.cd[0] > 0) {
      state = "return";
      label = "追斩命中";
      fraction = 1;
    } else if (a?.missed) label = "扑空 · 再试一次";
    else if (e && Frost.distance(e, h) > 2.15) label = "靠近对手";
    el.dataset.beat = state;
    el.querySelector("span").textContent = label;
    el.querySelector("i").style.transform = "scaleX(" + fraction + ")";
    speed(g, el);
  }
  function volleyScore(g) {
    return Number(!!g.art.parried) + Number(!!g.tally.stray) + Number(!!g.tally.avoidedLobs);
  }
  function casterLesson(g, el, guard, dash, reset) {
    const { task, eta, off, approach, at } = FrostMissiles.cue(g);
    const e = g.enemies[0],
      p = g.danger.find((p) => p.shape === "lob");
    const q = e.wind?.orb;
    let label = "面向法师 · 准备架挡",
      beat = "watch",
      ratio = 0;
    if (g.practice.finished != null) {
      const complete = volleyScore(g) === 3;
      label = (complete ? "三项达成" : "本轮结束") + " · " + reset + " 重练";
      beat = complete ? "return" : "watch";
      ratio = volleyScore(g) / 3;
    } else if (p || q?.high) {
      const target = p || q;
      if (Frost.distance(g.h, target) < target.r) {
        label = "高抛 · 离开红圈";
        beat = "bind";
      } else {
        label = "已移出落点";
        beat = "return";
      }
      ratio = p ? 1 - p.t / p.max : 1 - e.wind.t / e.wind.max;
    } else if (approach) {
      const slip = task === 1;
      const early = eta > (slip ? 0.285 : 0.159);
      beat = off ? "return" : early ? "watch" : "bind";
      ratio = at;
      label = off
        ? "飞弹越过身侧"
        : early
          ? slip
            ? "准备引火"
            : "准备架反"
          : slip
            ? "按 " + dash + " 疾步"
            : "按 " + guard + " 架反";
      if (!off && !slip && g.art.guard > 0) label = "架挡中";
    } else if (q) {
      label = task === 1 ? "让出射线 · 准备疾步" : "第一发 · 迎面架反";
      ratio = 1 - e.wind.t / e.wind.max;
    } else if (Frost.distance(g.h, e) > 7.53) {
      label = "靠近法师";
    } else if (e.turn > 0) {
      if (task === 2) label = "出手中断 · " + reset + " 重练";
      else if (task === 1) label = "即将高抛 · 留意红圈";
      else label = "下一发 · 疾步引火";
    }
    el.dataset.beat = beat;
    el.querySelector("span").textContent = label;
    el.querySelector("i").style.transform = "scaleX(" + ratio + ")";
    speed(g, el);
  }
  function wolfLesson(g, el, key) {
    const e = g.enemies[0],
      hunt = e?.hunt;
    const last = g.practice.pounces?.last;
    let text = "狼伏身时横移",
      ratio = 0,
      beat = "watch";
    if (hunt) {
      ratio = hunt.fired ? FrostWild.progress(hunt) : FrostWild.charge(hunt);
      const braced = g.art.brace?.raised;
      beat = hunt.fired || ratio > 0.834 ? "bind" : "watch";
      if (braced) text = FrostBrace.elevation(g.art.brace) > 0.52 ? "下拉滚轮护胸" : "平架迎扑";
      else text = !hunt.fired && ratio < 0.834 ? "离开扑咬路线" : key + " 架挡扑咬";
    } else if (last) {
      beat = "return";
      text = last.result + " · F3 回看";
      ratio = 1;
    }
    el.dataset.beat = beat;
    el.querySelector("span").textContent = text;
    el.querySelector("i").style.transform = "scaleX(" + ratio + ")";
    speed(g, el);
  }
  function wolfScore(g, drill, pairs) {
    const count = g.practice.pounces;
    const last = count?.last;
    drill.querySelector("b").textContent = "接住 " + (count?.held || 0) + " / " + (count?.total || 0);
    const label = last?.bite && FrostFX.surface.fangMarks.get(last.bite);
    const claw = last?.bite;
    const place = last?.stop
      ? last.stop.rim
        ? last.stop.edging
          ? FrostEdging.describe(last.stop.edging).name
          : "盾缘"
        : "盾面"
      : label || (!last || !claw ? "—" : claw.held ? "架挡" : "护具");
    pairs.splice(
      1,
      4,
      ["上一扑", last?.result || "待命"],
      ["接触处", place],
      ["接触间距", !claw ? "—" : last.distance.toFixed(2) + " 米"],
      ["损血 / 耗力", !last ? "—" : last.loss + " / " + Math.ceil(last.paid)],
    );
  }
  function featherLesson(g, el, key) {
    const p = g.enemies[0]?.hunt;
    const fan = g.practice.fan?.last;
    const inbound = FrostPlume.incoming(g, true);
    const returning = g.shots.some((s) => s.plume?.outbound);
    let text = g.art.brace?.raised ? "等展翼再架盾" : "等它展翼再按 " + key,
      ratio = 0,
      beat = "watch";
    if (inbound) {
      const { i, y, eta } = inbound;
      const low = y < 1.031;
      const name = FrostPlume.labels[i];
      ratio = Math.max(0, 1 - eta / 1.09);
      if (eta < 0.146) beat = "bind";
      if (g.art.brace?.raised) {
        text =
          inbound.stop === "漏防"
            ? low && FrostBrace.elevation(g.art.brace) > 0.46
              ? "下滚接低羽"
              : "失准 · 侧闪"
            : name + " · " + (inbound.stop || "保持朝向");
      } else text = eta < 0.146 ? key + " 架反" + name : low ? "中羽低飞 · 平架" : name + "高飞 · 迎向来羽";
    } else if (returning) {
      text = "已架反 · 观察回程";
      ratio = 1;
      beat = "return";
    } else if (p && !p.fired) {
      ratio = FrostWild.charge(p);
      const turn = Math.abs(Math.sin((p.angle + Math.PI - g.h.angle) * 0.5));
      text = g.art.brace?.raised && turn > 0.078 ? "偏向盾侧 · 松开再架" : "横移到两羽之间";
    } else if (fan?.last) {
      ratio = 1;
      beat = "return";
      text = fan.lanes[fan.last.i].result + " · F3 回看";
    } else if (fan) {
      text = "羽道之间安全";
      ratio = 1;
      beat = "return";
    }
    el.dataset.beat = beat;
    el.querySelector("span").textContent = text;
    el.querySelector("i").style.transform = "scaleX(" + ratio + ")";
    speed(g, el);
  }
  function featherScore(g, drill, pairs) {
    const book = g.practice.fan;
    const fan = book?.last;
    const lane = fan?.lanes;
    const mark = fan?.last;
    const returned = lane?.reduce((n, l) => n + (l.dealt || 0), 0);
    drill.querySelector("b").textContent = "无伤 " + (book?.clear || 0) + " / " + (book?.total || 0);
    pairs.splice(
      1,
      5,
      ...FrostPlume.labels.map((label, i) => [
        label + (i === 1 ? " · 低" : " · 高"),
        lane?.[i]?.result || "待命",
      ]),
      [
        FrostFX.quills.seated(mark) ? "接触高度" : "羽心高度",
        mark ? FrostFX.quills.altitude(mark).toFixed(2) + " 米" : "—",
      ],
      ["损血 / 反击", fan ? fan.loss + " / " + returned : "—"],
    );
  }
  function waveLesson(g, el, key) {
    const p = g.enemies[0]?.hunt,
      last = g.practice.waves?.last;
    let beat = "watch",
      text = "留意腹部冲锤",
      ratio = 0;
    if (p) {
      const d = Frost.distance(p, g.h);
      ratio = p.fired ? FrostWild.progress(p) : FrostWild.charge(p);
      if (p.spent) {
        beat = "return";
        text = last?.result || "恢复站位";
      } else if (d < p.inner) text = "内圈安全 · 余 " + Math.floor((p.inner - d) * 100) + " 厘米";
      else if (d > p.r) text = "外圈安全";
      else if (p.fired && d < FrostWild.ring(p) - FrostQuake.half) text = "已过浪峰";
      else if (p.fired || p.time < 0.16) {
        const left = ((d - p.inner - FrostQuake.half) / (p.r - p.inner)) * p.span - p.active;
        beat = left < 0.214 ? "bind" : "watch";
        text = left < 0.214 ? key + " 向内疾步" : "等震波靠近";
      } else text = d < (p.r + p.inner) / 2 ? "贴近内圈" : "退到外圈";
    } else if (last) {
      beat = "return";
      text = last.result + (last.loss ? " · F3 回看" : "");
      ratio = 1;
    }
    el.dataset.beat = beat;
    el.querySelector("span").textContent = text;
    el.querySelector("i").style.transform = "scaleX(" + ratio + ")";
    speed(g, el);
  }
  function waveScore(g, drill, pairs) {
    const results = g.practice.waves;
    const last = results?.last;
    const floor = last?.wave?.material || FrostTraction.paving(g, g.h.x, g.h.z);
    const sole = last?.wave?.sole ?? FrostTraction.worn(g);
    const slip = last?.wave?.drift;
    drill.querySelector("b").textContent = "避开 " + (results?.clear || 0) + " / " + (results?.total || 0);
    pairs.splice(
      1,
      5,
      ["上一击", last?.result || "待命"],
      ["震心距离", last ? last.radius.toFixed(2) + " 米" : "—"],
      ["地面", FrostTraction.label(floor)],
      ["靴底", FrostTraction.plates[sole].name],
      ["震退 / 损血", !last ? "—" : Math.round((slip?.distance || 0) * 100) + " 厘米 / " + last.loss],
    );
  }
  function relayLesson(g, el, key) {
    const r = g.practice.relay;
    const e = FrostRelay.active(g);
    const last = r.answers.at(-1);
    let text,
      beat = "watch",
      progress = r.defended / FrostRelay.order.length;
    if (!e) {
      text = (r.defended === FrostRelay.order.length ? "六击全守" : "轮战结束") + " · F3 回看";
      beat = r.defended === FrostRelay.order.length ? "return" : "bind";
    } else if (last && g.time - last.at < 0.825) {
      beat = last.stopped ? "return" : "watch";
      text =
        last.result +
        " · " +
        (g.art.brace.trigger ? "松开恢复臂力" : last.loss ? "损失 " + last.loss + " 生命" : "未受伤");
      progress = 1;
    } else if (r.interrupted && r.wait > 0) {
      text = "起手打断 · 原招重来";
      progress = 0;
    } else {
      const high = e.tutor === 1;
      const move = FrostThreat.moves[e.tutor].name;
      const a = g.art,
        s = a.brace;
      const angle = Math.atan2(e.x - g.h.x, e.z - g.h.z) - g.h.angle;
      const d = Frost.distance(g.h, e);
      const near = e.wind || (d < 3.06 && !r.wait);
      const action = high ? "上滚高架" : "下滚平架";
      const heavy = !FrostShieldRush.freeHand(D.weapon(g.s));
      progress = e.wind
        ? 0.5 + 0.5 * (1 - e.wind.t / e.wind.max)
        : Math.max(0, Math.min(0.5, (4.69 - d) / 6.35));
      beat = near ? "bind" : "watch";
      if (!s.trigger && a.defense > 0) text = move + " · 恢复 " + a.defense.toFixed(1) + " 秒";
      else if (!s.trigger) text = move + " · " + (!near ? "瞄准守卫" : heavy ? "点按 " + key : "按住 " + key);
      else if (Math.cos(angle) < 0.883) text = move + " · 移动键转向";
      else if (s.high !== high) text = move + " · " + action;
      else {
        const ready = s.raised && (high ? s.level > 0.82 : s.level < 0.26);
        text = move + " · " + (high ? "高架" : "平架") + (ready ? "就位" : "抬盾中");
        if (ready) beat = "return";
      }
    }
    el.dataset.beat = beat;
    el.querySelector("span").textContent = text;
    el.querySelector("i").style.transform = "scaleX(" + progress + ")";
    speed(g, el);
  }
  function advice(a) {
    switch (a.result) {
      case "越盾":
      case "侧漏":
        if (a.side > 0.767) return "用移动键转向来敌";
        if (a.id === 1 && !a.high) return "重刃落下前上滚抬盾";
        if (a.id !== 1 && a.high) return "下滚护住胸腹";
        return "让盾心朝向刀刃";
      case "架反":
        return "精准迎击，反击窗口已开";
      case "短架":
        return "再晚半拍可尝试架反";
      case "交锋":
        return "截住了来招，未用盾";
      case "被动格挡":
        return "装备替你挡下部分伤害";
      case "力竭":
        return "接招后松手恢复臂力";
      case "避开":
      case "疾步":
        return "避开攻击，未用盾";
      default:
        return "瞄准来敌，起手时架挡";
    }
  }
  function receipt(el, r) {
    const a = r.answers[r.selected];
    const name = FrostThreat.moves[a.id].name;
    const cost = a.ward ? " · 吸收 " + a.ward : "";
    const garment = FrostFX.surface.visitors.get(r)?.[r.selected];
    let first = garment
      ? name + " · " + garment
      : "第 " + (r.selected + 1) + " 击 · " + name + " · " + a.result;
    let second = a.padding ? FrostLining.label(a.padding) : advice(a);
    if (a.edge) {
      const rim = a.edge.edging ? FrostEdging.describe(a.edge.edging).short : a.edge.rim ? "盾缘" : "盾面";
      const vertical = Math.round(a.edge.y * 100);
      const level = vertical ? (vertical > 0 ? "上" : "下") + Math.abs(vertical) + " 厘米" : "齐平";
      first = r.selected + 1 + " · " + rim + " · 握点" + level;
      second = "耗力 " + Math.ceil(a.paid) + " · 退 " + Math.round((a.drift?.distance || 0) * 100) + " 厘米";
      if (!a.stopped) second = advice(a);
    }
    const copy = first + "\n" + second;
    if (el.textContent !== copy) el.textContent = copy;
    el.title =
      name +
      " · " +
      a.result +
      " · 损血 " +
      a.loss +
      cost +
      (garment ? " · " + garment : "") +
      (a.padding ? " · " + FrostLining.label(a.padding) : "") +
      (a.edge
        ? " · " +
          (a.edge.x < 0 ? "握点左" : "握点右") +
          Math.round(Math.abs(a.edge.x) * 100) +
          " 厘米 · 耗力 " +
          Math.ceil(a.paid)
        : "");
  }
  function relayScore(g, drill, pairs, left, limit) {
    const r = g.practice.relay,
      order = FrostRelay.order;
    const done = r.answers.length;
    drill.querySelector("strong").textContent =
      done === order.length
        ? "损血 " + r.answers.reduce((v, a) => v + a.loss, 0)
        : "臂力 " + Math.ceil(left) + "/" + limit;
    drill.querySelector("b").textContent = "守住 " + r.defended + " / " + order.length;
    pairs.length = 0;
    order.forEach((id, i) => {
      const a = r.answers[i];
      const name = FrostThreat.moves[id].name;
      const label = a ? a.result + (a.loss ? " −" + a.loss : "") : id === 1 ? "↑ 高架" : "↓ 平架";
      pairs.push([i + 1 + "　" + name, label]);
    });
  }
  function gunCue(g, el, guard, s, reset) {
    const gun = g.enemies[0],
      p = s.flights[0],
      pass = s.passes.at(-1);
    const tall = FrostBrace.elevation(g.art.brace) > 0.53;
    const high = g.zone === 1,
      tap = g.zone === 2;
    let hint = tap ? "等待炮口闪光" : "等炮弹出膛",
      k = 0,
      beat = "watch";
    if (g.practice.finished != null) {
      hint = (s.gate.hp ? "保闸成功" : "闸门失守") + " · " + reset + " 重练";
      k = 1;
      beat = s.gate.hp ? "return" : "watch";
    } else if (p) {
      k = 1 - p.left / p.life;
      if (p.returning) {
        hint = "架反 · 还击在途";
        beat = "return";
      } else if (!FrostShieldRush.freeHand(D.weapon(g.s))) {
        hint = "双手武器 · 闪避来弹";
      } else if (tap) {
        if (p.left <= 0.156) {
          hint = guard + " 现在架反";
          beat = "bind";
        } else hint = "瞄准炮口 · 等架反";
      } else {
        beat = p.left < 0.26 ? "bind" : "watch";
        hint = g.art.brace.raised
          ? high && !tall
            ? "上滚抬盾"
            : !high && tall
              ? "下滚放平"
              : high
                ? "高架迎弹"
                : "平架迎弹"
          : high
            ? guard + " 持盾 · 上滚"
            : guard + " 持盾截弹";
      }
    } else if (gun?.aim) {
      k = 0.34 * (1 - gun.aim.t / gun.aim.max);
      hint = tap ? "瞄准炮口 · 等架反" : "蓄力中 · 等出膛";
    } else if (s.hero) {
      hint =
        (pass?.returned ? "还击命中" : s.hero.status) + (pass?.loss ? " · 门损 " + pass.loss : " · 松盾回力");
      beat = s.hero.mark?.held ? "return" : "watch";
      k = 1;
    }
    el.dataset.beat = beat;
    el.querySelector("span").textContent = hint;
    el.querySelector("i").style.transform = "scaleX(" + k + ")";
    speed(g, el);
  }
  function gunScore(g, drill, rows, s) {
    const p = s.flights[0],
      h = s.hero,
      w = s.plank;
    const incoming = p && !p.returning;
    const position = h?.mark?.board;
    const face = position
      ? position.edging
        ? FrostEdging.describe(position.edging).short
        : position.rim
          ? "盾缘"
          : "盾面"
      : h?.mark?.kind === "body"
        ? "身甲"
        : "";
    const damage = s.passes
      .map((a, i) => (a.loss ? "−" + a.loss : i === s.rounds - 1 && !h ? "…" : "守住"))
      .join(" / ");
    drill.querySelector("b").textContent = "木闸 " + s.gate.hp + " / " + s.gate.max;
    rows.splice(
      0,
      rows.length,
      ["来弹", s.rounds + " / 3"],
      ["上一击", h ? h.status + (h.loss ? " −" + h.loss : " · 无伤") : p ? "在途" : "待命"],
      [
        incoming ? "弹高" : "接触",
        incoming ? p.y.toFixed(2) + " 米" : face ? face + " " + h.height.toFixed(2) + " 米" : "—",
      ],
      ["门板", w ? (w.index < 0 ? w.status : w.index + 1 + " · " + w.status) : "—"],
      ["各轮门损", damage || "—"],
      ["接弹 / 架反", s.blocked + " / " + s.reflected],
      ["还击命中", s.returns + " 次"],
    );
    drill.dataset.passes = s.rounds;
    drill.dataset.held = s.blocked;
    drill.dataset.gate = s.gate.hp;
    drill.dataset.flight = incoming ? "incoming" : p ? "returned" : "none";
    drill.dataset.returns = s.returns;
  }
  function beamCue(g, el, guard, s, reset) {
    const e = g.enemies[0],
      q = e?.aim?.ram;
    const pass = s.passes.at(-1);
    const mark = q?.mark ?? s.lastRam?.mark;
    let hint = "面向中央撞头",
      beat = "watch",
      k = 0;
    if (g.practice.finished != null) {
      hint = (s.gate.hp ? "保闸成功" : "闸门失守") + " · " + reset + " 重练";
      beat = s.gate.hp ? "return" : "watch";
      k = 1;
    } else if (mark || s.lastRam) {
      k = 1;
      beat = mark?.saved ? "return" : "watch";
      hint = mark?.parry
        ? "架反 · 截停"
        : mark?.exhausted
          ? "力竭 · 松盾回力"
          : pass?.loss
            ? "门损 " + pass.loss + " · 前移补位"
            : mark?.endure
              ? mark.saved
                ? "稳住 · 前移补位"
                : "持盾 · 向后滑行"
              : mark?.avoided
                ? "闪过 · 留意木闸"
                : "松盾回力 · 补位";
    } else if (q) {
      const cue = FrostRam.cue(g, e);
      k = cue ? Math.max(0, 1 - cue.left / 1.58) : Math.min(1, q.elapsed / q.duration);
      if (!cue) hint = "回到撞梁前方";
      else if (!FrostShieldRush.freeHand(D.weapon(g.s))) hint = "双手武器 · 侧闪";
      else if (cue.kind !== "shield") hint = "转身 · 迎向撞梁";
      else if (g.art.brace.raised) hint = g.art.brace.high ? "下滚放平 · 护腰" : "平架 · 准备承力";
      else if (cue.left <= 0.153) {
        hint = guard + " 现在架反";
        beat = "bind";
      } else
        hint =
          g.zone === 2 ? "留意撞头 · 等架反" : cue.left < 0.69 ? guard + " 平架 · 持盾" : "收起盾 · 等冲锋";
    } else if (pass && s.broken) hint = "破防打断";
    el.dataset.beat = beat;
    el.querySelector("span").textContent = hint;
    el.querySelector("i").style.transform = "scaleX(" + k + ")";
    speed(g, el);
  }
  function beamScore(g, drill, rows, s) {
    const run = g.enemies[0]?.aim?.ram;
    const hit = run?.mark ?? s.lastRam?.mark,
      w = s.lastRam?.wall;
    const status = !hit
      ? "—"
      : hit.avoided
        ? "闪过"
        : hit.parry
          ? "架反"
          : hit.exhausted
            ? "力竭"
            : hit.endure
              ? "持盾"
              : hit.held
                ? "短架"
                : hit.board === null
                  ? "受击"
                  : "漏防";
    const distance = s.passes.at(-1)?.travel;
    const loss = s.passes
      .map((p, i) => (p.loss ? "−" + p.loss : i === s.rounds - 1 && run ? "…" : "守住"))
      .join(" / ");
    drill.querySelector("b").textContent = "木闸 " + s.gate.hp + " / " + s.gate.max;
    rows.splice(
      0,
      rows.length,
      ["冲锋", s.rounds + " / 3"],
      [
        "撞头",
        hit
          ? FrostRam.name(hit.part) + " " + hit.speed.toFixed(1) + " 米/秒"
          : run
            ? run.v.toFixed(1) + " 米/秒"
            : "—",
      ],
      ["接触", hit ? status + (hit.harm ? " −" + hit.harm : "") : "—"],
      ["退距", hit && distance != null ? distance.toFixed(2) + " 米" : "—"],
      [
        "门板",
        w
          ? w.gate.index + 1 + " · " + (w.crush ? "挤压" : w.gate.material === "wood" ? "橡木" : "铁箍")
          : "—",
      ],
      ["各轮门损", loss || "—"],
      ["截停 / 架反", s.stops + " / " + s.reflected],
    );
    drill.dataset.passes = s.rounds;
    drill.dataset.held = s.blocked;
    drill.dataset.gate = s.gate.hp;
    drill.dataset.charge = run?.mark
      ? "push"
      : run
        ? run.elapsed < run.delay
          ? "wind"
          : "run"
        : s.lastRam
          ? "stop"
          : "wait";
    drill.dataset.returned = s.reflected;
    drill.dataset.arrest = s.stops;
    drill.dataset.crush = w?.crush ? "yes" : "no";
  }

  function shutterCue(g, el, guard, reset) {
    const e = g.enemies[0],
      s = g.practice.sluice;
    if (s.ram) return beamCue(g, el, guard, s, reset);
    if (s.artillery) return gunCue(g, el, guard, s, reset);
    const a = e?.aim,
      q = e?.claws,
      read = s.hero || s.plank;
    const ended = g.practice.finished != null;
    let hint = [guard + " 平架护闸", guard + " 架盾 · 上滚护头", "等前螯出手再按 " + guard][g.zone];
    let beat = "watch",
      k = 0;
    if (ended) {
      hint = (s.gate.hp ? "保闸成功" : "闸门失守") + " · " + reset + " 重练";
      k = 1;
      beat = s.gate.hp ? "return" : "watch";
    } else if ((q || a) && !read) {
      k = q ? 1 : 1 - a.t / a.max;
      const high = (q || a.clutch).high;
      if (q || a.t < (g.zone === 2 ? 0.014 : 0.074)) {
        beat = "bind";
        hint = g.zone === 2 ? guard + " 现在架反" : high ? "高架接右螯" : "平架接左螯";
      } else if (g.art.brace.raised) {
        const tall = FrostBrace.elevation(g.art.brace) > 0.6;
        hint = tall !== high ? (high ? "上滚抬盾" : "下滚放平") : high ? "高架迎击" : "平架迎击";
      }
    } else if (read) {
      k = 1;
      beat = read.mark?.held ? "return" : "watch";
      hint =
        (s.hero?.status || "避开") +
        " · " +
        (s.plank ? "门损 " + s.plank.loss : q && !q.stopped && q.k < 0.921 ? "留意另一螯" : "本轮无损");
    }
    el.dataset.beat = beat;
    el.querySelector("span").textContent = hint;
    el.querySelector("i").style.transform = "scaleX(" + k + ")";
    speed(g, el);
  }
  function shutterScore(g, drill, rows) {
    const s = g.practice.sluice,
      h = s.hero,
      w = s.plank;
    if (!s.ram) {
      delete drill.dataset.charge;
      delete drill.dataset.returned;
      delete drill.dataset.arrest;
      delete drill.dataset.crush;
    }
    if (s.artillery) return gunScore(g, drill, rows, s);
    delete drill.dataset.flight;
    delete drill.dataset.returns;
    if (s.ram) return beamScore(g, drill, rows, s);
    drill.querySelector("b").textContent = "木闸 " + s.gate.hp + " / " + s.gate.max;
    const active = s.rounds > 0;
    const place = h ? (h.which < 0 ? "左螯" : "右螯") + " " + h.height.toFixed(2) + " 米" : "—";
    const how = w ? w.index + 1 + " · " + w.status : "—";
    const loss = s.passes
      .map((t, i) =>
        t.loss
          ? "−" + t.loss
          : i === s.rounds - 1 && (g.enemies[0]?.aim || (g.enemies[0]?.claws && !g.enemies[0].claws.stopped))
            ? "…"
            : "守住",
      )
      .join(" / ");
    const shift = active ? Math.round(100 * s.passes.at(-1).travel) + " 厘米" : "—";
    rows.splice(
      0,
      rows.length,
      ["断桩钳", s.rounds + " / 3"],
      ["上一击", h ? h.status + (h.loss ? " −" + h.loss : " · 无伤") : active && w ? "避开" : "待命"],
      ["触点", place],
      ["受力位移", shift],
      ["门板", how],
      ["各轮门损", loss || "—"],
      ["接招 / 架反", s.blocked + " / " + s.stops],
    );
    drill.dataset.passes = s.rounds;
    drill.dataset.held = s.blocked;
    drill.dataset.gate = s.gate.hp;
  }
  function speed(g, el) {
    const toggle = el.querySelector("button");
    toggle.textContent = g.practice.slow ? "慢练 · 切至实速" : "实速 · 切至慢练";
    toggle.setAttribute("aria-pressed", String(g.practice.slow));
  }
  function guardLesson(g, el, guardKey, key) {
    const e = g.enemies[0],
      a = e?.buckler;
    if (!a) return;
    const shield = FrostBulwark.styles[a.zone];
    const text = el.querySelector("span");
    const active = FrostBulwark.ready(e);
    const gap = !FrostBulwark.meet(e, g.h, D.weapon(g.s)) && D.weapon(g.s) !== 4;
    const broken = a.hp <= 0;
    const pushing = g.art.press?.stroke >= 0;
    el.dataset.beat = broken || gap ? "return" : "bind";
    el.querySelector("i").style.transform = "scaleX(" + a.hp / shield.hp + ")";
    text.textContent = broken
      ? e.opening > 0
        ? "盾裂 · 趁隙 +32%"
        : "已破盾 · 可重练"
      : !active
        ? "盾面已移开"
        : pushing
          ? "盾击 · 出手"
          : FrostShieldRush.available(g)
            ? "点 " + key + " 顶开盾面"
            : gap
              ? "侧翼 · 绕袭 +45%"
              : !g.art.defense &&
                  FrostShieldRush.freeHand(D.weapon(g.s)) &&
                  Math.hypot(g.h.x - e.x, g.h.z - e.z) < 1.83
                ? "盾击 · " + guardKey + " → " + key
                : D.weapon(g.s) === 4
                  ? "法术可越盾"
                  : shield.name + " · 弱" + shield.weak;
  }
  function courseCard(g, drill, box, rows) {
    const Q = FrostRange,
      r = g.practice.shooting;
    const lesson = Q.names[Q.order[r.trials.length]];
    const total = Q.tally(r);
    drill.querySelector("strong").textContent = r.finished
      ? "走靶 · 完赛"
      : lesson
        ? "走靶 · " + lesson
        : "等候落箭";
    drill.querySelector("b").textContent = total + " / 600";
    const log = box.querySelector("ol");
    if (!log.children.length) log.innerHTML = Q.order.map(() => "<li></li>").join("");
    for (let i = 0; i < Q.limit; i++) {
      const trial = r.trials[i];
      const cell = log.children[i];
      const status = !trial
        ? r.trials.length === i
          ? "now"
          : "next"
        : trial.points === 100
          ? "full"
          : trial.points
            ? "hit"
            : trial.settled
              ? "miss"
              : "flight";
      const text = !trial ? String(i + 1) : trial.points ? String(trial.points) : trial.settled ? "×" : "…";
      if (cell.dataset.score !== status || cell.textContent !== text) {
        cell.dataset.score = status;
        cell.textContent = text;
        const note = trial ? Q.feedback(trial) : "待射";
        cell.title = "第 " + (i + 1) + " 箭 · " + Q.names[Q.order[i]] + " · " + note;
        cell.setAttribute("aria-label", cell.title);
      }
    }
    const toggle = (key, on, text) => {
      const button = box.querySelector('[data-act="' + key + '"]');
      if (button.textContent !== text) button.textContent = text;
      if (button.getAttribute("aria-pressed") !== String(on)) button.setAttribute("aria-pressed", String(on));
    };
    toggle("leadGuide", r.guided, r.guided ? "提前点 · 开" : "提前点 · 关");
    toggle("leadTempo", g.practice.slow, g.practice.slow ? "切至实速" : "切至慢练");
    const type = FrostFletching.styles[r.head].name;
    const fitted = box.querySelector(".archery-fit span");
    const speed = FrostFletching.launch(r.head, 1, g.art.held).speed.toFixed(1);
    const text = type + " · " + speed + " 米/秒";
    if (fitted.textContent !== text) fitted.textContent = text;
    const last = r.trials.findLast((t) => t.settled);
    const p = FrostFencing.lead(g);
    const output = Q.feedback(last);
    rows.splice(
      0,
      rows.length,
      ["上一箭", output],
      ...(r.finished
        ? [
            ["命中指定靶", r.trials.filter((t) => t.points).length + " / 6"],
            ["正中", r.trials.filter((t) => t.points === 100).length + " 次"],
            ["本箭镞最佳", r.records[r.head] + " 分"],
          ]
        : [
            ["操作", "左键射击"],
            ["弓手", "移动键走位"],
            [
              r.guided ? "提前量" : "判位",
              !p
                ? r.guided
                  ? "结算中"
                  : "自行判断"
                : p.long
                  ? "射程外"
                  : p.blocked
                    ? "前排挡箭"
                    : p.shift.toFixed(2) + " 米",
            ],
            ["本箭镞最佳", r.records[r.head] ? r.records[r.head] + " 分" : "—"],
          ]),
    );
  }
  function update(g, $, chargeKey, key = "J", guardKey = "Shift", dashKey = "空格", camera = undefined, hot = undefined) {
    const drill = $("#drillScore"),
      row = $("#martial"),
      a = g.art;
    drill.hidden = !g.practice;
    if (!g.practice?.sequence && drill.dataset.sequence) FrostSequenceUI.leave(drill);
    const slip = $("#wardReceipt");
    const summary = g.practice?.relay && g.practice.finished != null;
    slip.hidden = !summary;
    if (summary) receipt(slip, g.practice.relay);
    const course = $("#archeryMode");
    course.hidden = !g.practice?.shooting;
    drill.toggleAttribute("data-archery", !course.hidden);
    const selector = $("#dummyMode");
    selector.hidden = g.practice?.mode !== 0 || !!g.practice.sequence;
    if (!selector.hidden) {
      const selected = String(g.practice.dummy || 0);
      if (selector.dataset.selected !== selected) {
        for (const [i, button] of Array.from(selector.children).entries())
          button.setAttribute("aria-pressed", String(String(i) === selected));
        selector.dataset.selected = selected;
      }
    }
    const tutor = $("#clashTutor");
    const giant = g.practice?.mode === 3;
    const lesson = g.practice?.mode === 6;
    const shield = g.practice?.mode === 7;
    const lane = g.practice?.mode === 8;
    const relay = g.practice?.relay;
    const wolf = g.practice?.mode === 4 && g.zone === 0;
    const wave = g.practice?.mode === 4 && g.zone === 1;
    const feather = g.practice?.mode === 4 && g.zone === 2;
    const sluice = g.practice?.sluice;
    tutor.hidden = !sluice && !lesson && !shield && !lane && !giant && !relay && !wolf && !wave && !feather;
    if (sluice) shutterCue(g, tutor, guardKey, hot?.(9) || "Z");
    if (feather) featherLesson(g, tutor, guardKey);
    if (!tutor.hidden) tutor.querySelector("button").hidden = shield;
    if (wolf) wolfLesson(g, tutor, guardKey);
    if (wave) waveLesson(g, tutor, dashKey);
    if (relay) relayLesson(g, tutor, guardKey);
    if (giant) giantLesson(g, tutor, key, guardKey);
    if (lane) casterLesson(g, tutor, guardKey, dashKey, hot?.(9) || "Z");
    if (lesson) guide(g, tutor, key);
    if (shield) guardLesson(g, tutor, guardKey, key);
    row.hidden = g.town;
    if (g.town) return;
    const w = D.weapon(g.s),
      f = D.forms[w],
      power = FrostMainspring.percent(D.amount(g));
    const flash = a.guard > D.brace - D.perfect;
    const guard = $("#brace"),
      weapon = $("#wind");
    const press = FrostShieldRush.available(g),
      pushing = a.press?.stroke >= 0;
    const s = a.brace;
    const canHold = FrostShieldRush.freeHand(w);
    const sustaining = canHold && s.raised;
    const { limit, left } = FrostBrace.read(g);
    const remaining = Math.round((left * 100) / limit);
    guard.classList.toggle("guard-meter", canHold && s.spent > 0);
    guard.classList.toggle("guard-warning", canHold && remaining < 28);
    guard.classList.toggle("high-guard", sustaining && s.level >= 1);
    guard.style.setProperty("--stamina", remaining + "%");
    guard.title =
      `按 ${guardKey} 正面架挡，前 0.18 秒可架反。\n` +
      (canHold
        ? `按住持续举盾，臂力 ${Math.ceil(left)} / ${limit}。防护 ${FrostBrace.plate(g).arc}°，每秒消耗 ${FrostBrace.plate(g).drain} 点，转向和接招额外消耗。用 ${hot ? [10,11,12,13].map(hot).join(" / ") : "WASD"} 转向。滚轮上推或 PageUp 高架防下劈，每秒多耗 ${FrostBrace.overhead} 点。下拉或 PageDown 平架护身。臂力不足时减伤降低并被推开。松开后恢复。\n贴近举盾的盾卫，架挡时点 ${key} 盾击。`
        : "此兵器可短暂架挡，无法持续举盾。");
    guard.querySelector("b").textContent =
      press || pushing
        ? "盾击"
        : sustaining
          ? s.high
            ? s.level >= 1
              ? "高架"
              : "抬盾"
            : s.level > 0
              ? "落盾"
              : "持盾"
          : a.guard
            ? flash
              ? "架反"
              : "架挡"
            : s.broken > 0
              ? "力竭"
              : "架挡";
    guard.querySelector("span").textContent = press
      ? key
      : a.guard
        ? "◆"
        : a.defense > 0
          ? a.defense.toFixed(1)
          : "";
    guard.classList.toggle("active", a.guard > 0);
    guard.classList.toggle("spent", a.defense > 0 && !a.guard);
    guard.style.setProperty(
      "--hue",
      press || pushing ? "#ffda89" : flash ? "#fff5c3" : sustaining && s.level >= 0.5 ? "#e1c3ff" : "#89e4ff",
    );
    row.style.setProperty("--hue", f.color);
    weapon.querySelector("b").textContent = f.name;
    weapon.querySelector("span").textContent = a.held ? power + "%" : a.wait > 0 ? a.wait.toFixed(1) : "蓄力";
    weapon.classList.toggle("active", a.held);
    weapon.classList.toggle("spent", a.valor < D.cost || a.wait > 0);
    weapon.title = `按住 ${chargeKey} 蓄力，松开或蓄满出手 · 消耗 ${D.cost} 战意。${f.detail}`;
    $("#fervor").classList.toggle("holding", sustaining);
    $("#fervor b").textContent = sustaining
      ? `臂力 ${Math.ceil(left)} / ${limit}`
      : `战意 ${a.valor}${a.barrier ? " · 冰甲 " + a.barrier : ""}`;
    $("#fervor i").style.width = (sustaining ? remaining : a.held ? power : a.valor) + "%";
    FrostMainspringUI.meter(a, FrostMainspring.worn(g), power, $("#fervor"), weapon, sustaining);
    if (!g.practice) return;
    if (g.practice.sequence) return FrostSequenceUI.guide(g, drill, hot);
    const r = D.score(g);
    drill.querySelector("strong").textContent = "对练　" + r.elapsed.toFixed(1) + " s";
    drill.querySelector("b").textContent = lane ? "达成 " + volleyScore(g) + " / 3" : "秒伤 " + r.perSecond;
    const pairs = [
      ["总伤害", r.total],
      ["最高一击", r.peak],
      ["命中 / 暴击", g.tally.hits + " / " + g.tally.crits],
      ["破防 / 架反", g.breaks + " / " + a.parried],
      ["碎甲 / 击倒", g.tally.chips + " / " + g.practice.downs],
      ["受伤 / 倒下", g.tally.taken + " / " + g.practice.resets],
    ];
    if (giant) {
      pairs.splice(
        1,
        4,
        ["空门 / 趁隙", g.tally.openings + " / " + g.tally.counters],
        ["交锋 / 追斩", g.tally.binds + " / " + g.tally.returns],
        ["破防 / 架反", g.breaks + " / " + a.parried],
      );
    } else if (lane) {
      pairs.splice(
        0,
        6,
        ["架反 / 引火", a.parried + " / " + g.tally.stray],
        ["避开高抛", g.tally.avoidedLobs],
        ["受伤 / 倒下", g.tally.taken + " / " + g.practice.resets],
      );
    } else if (shield) {
      const a = g.enemies[0].buckler;
      pairs.splice(
        1,
        5,
        ["盾耐久", a.hp + " / " + FrostBulwark.styles[a.zone].hp],
        ["被挡 / 绕袭", g.tally.blockedByShield + " / " + g.tally.flanks],
        ["破盾 / 趁隙", g.tally.shieldsBroken + " / " + g.tally.counters],
        ["盾击 / 削盾", g.tally.bashes + " / " + g.tally.bashWear],
      );
    } else if (lesson)
      pairs.splice(1, 4, ["交锋 / 追斩", g.tally.binds + " / " + g.tally.returns], ["最高一击", r.peak]);
    else if (g.tally.binds) pairs.splice(3, 1, ["交锋 / 追斩", g.tally.binds + " / " + g.tally.returns]);
    if (g.practice.mode === 0) {
      pairs[3] = ["破防 / 断扣", g.breaks + " / " + g.tally.fatigueBreaks];
      pairs[4] = ["碎甲 / 穿隙", g.tally.chips + " / " + g.tally.gaps];
      const e = g.enemies[0];
      pairs[5] = [
        "甲耐久",
        FrostArmor.order(e, camera)
          .map((i) => (!i && !(e.dents >= 2) ? "锁" : FrostArmor.left(e, i) || "破"))
          .join(" · "),
      ];
    }
    if (g.practice.dummy) {
      const r = g.practice.displacement;
      // Keep the previous impulse visible after a glancing follow-up.
      pairs.splice(1, 1, ["击退初速", r ? r.initial.toFixed(2) + " 米/秒" : "—"]);
      pairs.splice(2, 1, ["上次击退", r ? r.distance.toFixed(2) + " 米" : "—"]);
    }
    if (g.practice.mode === 0 && (g.attributes.balance?.bandRange || g.tally.measuredHits))
      pairs.push(["发力 / 近战命中", g.tally.sweetHits + " / " + g.tally.measuredHits]);
    if (g.practice.mode === 1)
      pairs.splice(5, 1, ["热裂 / 导电", g.tally.quenches + " / " + g.tally.conducted]);
    if (g.practice.mode === 2) {
      pairs.splice(4, 1, ["空门 / 趁隙", g.tally.openings + " / " + g.tally.counters]);
      if (canHold || g.tally.braces) {
        const move = g.practice.displacement;
        pairs.splice(
          1,
          2,
          ["持盾 / 力竭", g.tally.braces + " / " + g.tally.exhausted],
          ["架挡退步", move ? Math.round(move.distance * 100) + " 厘米" : "—"],
        );
        drill.querySelector("b").textContent = canHold
          ? "臂力 " + Math.ceil(left) + " / " + limit
          : "仅短架挡";
        if (canHold)
          pairs.splice(
            0,
            1,
            s.high || s.level >= 0.5 ? ["高架 · 头顶", "下滚平架"] : ["平架 · 胸腹", "上滚高架"],
          );
      }
    }
    if (g.practice.range) {
      const q = FrostCrates.stacks(g)[0];
      pairs.splice(
        1,
        5,
        ["上次接触", FrostPhysics.labels[g.kinetics.latest] || "待命"],
        ["反弹次数", g.tally.bankShots],
        ["反弹命中", g.tally.bankHits],
        ["货堆耐久", q.hp ? q.hp + " / 100" : "已破拆"],
        ["试射", "左键点铜板"],
      );
    } else if (FrostPhysics.training(g)) {
      const integrity = FrostCrates.stacks(g)[0]?.hp ?? 0;
      pairs[1] = ["货堆耐久", integrity ? integrity + " / 100" : "已破拆"];
      pairs.splice(
        3,
        3,
        ["撞人 / 撞墙", g.kinetics.clashes + " / " + g.kinetics.walls],
        ["破防 / 碎甲", g.breaks + " / " + g.tally.chips],
        ["接触材质", FrostPhysics.labels[g.kinetics.latest] || "待命"],
      );
    } else if (g.kinetics.clashes + g.kinetics.walls) {
      pairs.push(["撞人 / 撞墙", g.kinetics.clashes + " / " + g.kinetics.walls]);
    }
    const arrows = g.trace.arrows;
    if ((g.practice.mode === 0 || g.practice.mode === 1) && arrows.shots) {
      pairs.push(["命中箭 / 离弦", arrows.connected + " / " + arrows.shots]);
      if (g.practice.mode === 1) pairs.push(["一箭多敌 / 最多", arrows.multi + " / " + arrows.best]);
    }
    if (g.tally.cushioned) pairs.push(["护衬缓冲", g.tally.cushioned]);
    if (FrostRelics.current(g.s)) pairs.push(["遗器 / 追加伤害", g.relic.uses + " / " + g.relic.damage]);
    if (wolf) wolfScore(g, drill, pairs);
    if (feather) featherScore(g, drill, pairs);
    if (wave) waveScore(g, drill, pairs);
    if (sluice) shutterScore(g, drill, pairs);
    else {
      delete drill.dataset.passes;
      delete drill.dataset.held;
      delete drill.dataset.gate;
    }
    if (relay) relayScore(g, drill, pairs, left, limit);
    if (g.practice.shooting) courseCard(g, drill, course, pairs);
    const dl = drill.querySelector("dl");
    // Two drills may share a yard and row count, and a first successful
    // intercept may replace a row without changing either.
    const kind = (summary ? "receipts/" : "") + pairs.map((row) => row[0]).join("/");
    if (dl.dataset.scenario !== kind) {
      dl.innerHTML = pairs
        .map(
          (p, i) =>
            `<dt>${p[0]}</dt><dd>${summary ? `<button type="button" data-act="wardRead:${i}" title="查看第 ${i + 1} 击"></button>` : ""}</dd>`,
        )
        .join("");
      dl.dataset.scenario = kind;
    }
    pairs.forEach((p, i) => {
      const value = dl.children[2 * i + 1];
      if (relay) {
        const a = relay.answers[i];
        const state = a ? (a.stopped ? "stop" : "miss") : i === relay.answers.length ? "next" : "wait";
        if (value.dataset.ward !== state) value.dataset.ward = state;
      }
      const text = String(p[1]);
      const dest = summary ? value.firstElementChild : value;
      if (summary) {
        const selected = String(relay.selected === i);
        if (dest.getAttribute("aria-pressed") !== selected) dest.setAttribute("aria-pressed", selected);
      }
      if (dest.textContent !== text) dest.textContent = text;
    });
  }
  return { state, book, yard, update, tempo };
})();
