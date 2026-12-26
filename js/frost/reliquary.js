"use strict";
// The route editor is a draft. Inventory, the hourglass and the squads
// keep ticking while the player previews another route or difficulty.
const FrostReliquary = (() => {
  const R = FrostRelics,
    T = FrostTalismans,
    C = FrostCompany;
  const state = () => ({
    index: 0,
    level: 1,
    ways: [0, 1, 0],
    form: 0,
    from: "party",
    next: false,
    inspect: false,
  });
  const band = ["一至二室", "三至五室", "六至八室"];
  const rank = ["", "初铸", "精铸", "大成"];
  const amount = (n) => (n > 99999 ? (n / 10000).toFixed(1) + "万" : String(n));
  const pick = (v, on) => (v === on ? "active" : "");
  const locked = (g) => !g.town || !!g.result;
  const names = ["长明", "征伐", "星轨", "潮汐"];
  const painting = (i) => `--light:${R.sites[i].color}`;
  const vista = (i, width) =>
    `<canvas class="relic-vista" aria-hidden="true" data-region="${i}" width="${width}" height="${width * 0.4}"></canvas>`;
  function choose(s, u, index) {
    if (!R.sites[index]) return;
    const r = s.relics.sites[index];
    Object.assign(u, {
      index,
      level: r.level,
      form: r.form,
      ways: r.ways.slice(),
      inspect: false,
      next: false,
    });
  }
  function open(s, u, from) {
    u.from = from === "bag" ? "bag" : "party";
    choose(s, u, u.from === "bag" && s.relics.active >= 0 ? s.relics.active : Frost.route(s));
  }
  function icon(id, tier = 1, form = 0) {
    const row = tier <= 1 ? 0 : 2 * tier - 3 + form;
    return `<i class="relic-icon" data-relic="${id}" data-tier="${tier}" data-face="${form}" aria-hidden="true" style="background-position:${(id * 100) / 3}% ${row * 25}%"></i>`;
  }
  function shortcut(s, tide) {
    const t = T.outfit(s, tide?.talisman);
    const tip = t
      ? T.label(s, t) + "　" + T.describe(t.id, t.tier, t.form)
      : "遗迹寻宝 · 派横版小队探索八室，铸造骑士随身遗器";
    const item = t ? icon(t.id, t.tier, t.form) : icon(Frost.route(s));
    return `<button data-act="reliquary" class="relic-strap${t ? "" : " vacant"}" title="${tip}" aria-label="${tip}">${item}<span>遗器</span></button>`;
  }
  function door(s) {
    const ready = R.sites.some((_, i) => R.quote(s, i)?.ready);
    const r = s.relics.sites[Frost.route(s)];
    return ready ? "遗器可铸 ◆" : r.running ? `寻宝 · ${r.at + 1}/8` : "遗迹寻宝";
  }
  function badge(s, i) {
    const r = s.relics.sites[i];
    if (R.quote(s, i)?.ready) return "可铸造";
    if (r.running && Frost.route(s) === i)
      return s.paused ? "休整中" : s.laps % 5 === 4 ? "首领战" : `第 ${r.at + 1} 室`;
    if (r.at) return `留守 ${r.at + 1}/8`;
    return r.best ? R.titles[r.best] + " 已通" : "未探明";
  }
  function header(s, u, btn) {
    return `<nav class="relic-realms" aria-label="选择遗迹">${R.sites
      .map((site, i) => {
        const r = s.relics.sites[i];
        return `<button data-act="digSite:${i}" style="${painting(i)}" aria-pressed="${i === u.index}" class="${pick(i, u.index)}">
    ${vista(i, 440)}${icon(i, Math.max(1, r.tier), r.form)}
    <span>${site.name}<small>${site.item} · ${badge(s, i)}</small></span>
    ${s.relics.active === i ? "<em>佩</em>" : ""}</button>`;
      })
      .join("")}</nav>`;
  }
  const engraving = [
    "M5 18V9L12 4L19 9V18L12 21Z M5 10H19 M12 4V21",
    "M3 6L12 3L21 6V11Q20 17 12 21Q4 17 3 11Z M8 10H16 M12 6V16",
    "M5 19L19 5L17 10 M19 5L14 7 M19 19L5 5L7 10 M5 5L10 7 M4 14L10 20 M14 20L20 14",
    "M11 2Q14 7 11 11Q8 11 8 7Q1 14 7 19Q12 23 17 19Q22 14 16 7Q17 11 15 11Q16 6 11 2Z M12 15L10 18H14Z",
    "M3 11V8Q3 5 7 5H17Q21 5 21 8V19H3Z M3 11H21 M10 10V14H14V10 M7 5V19 M17 5V19",
    "M5 14H3V9L7 6V3H17V6L21 9V14H18V19H6Z M8 9V14 M16 9V14 M8 19L12 22L16 19 M3 11H8 M16 11H21",
  ];
  const rune = (i) =>
    `<svg class="relic-rune" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="${engraving[i]}"/></svg>`;
  function rooms(s, u, forecast) {
    const first = forecast.path[0],
      site = R.sites[u.index],
      r = s.relics.sites[u.index];
    const here = first.at;
    const reset = r.level !== u.level && r.at;
    const nodes = R.steps
      .map((name, k) => {
        const row = forecast.path.find((p) => p.at === k);
        const chest = R.prizes[k],
          kind = R.state(u.index, k);
        const tooltip = [
          `${k + 1} · ${name}　${R.rooms[kind].name}`,
          R.rooms[kind].text,
          row ? `灯火 ${row.light} → ${row.after}` : "",
          row?.treasure ? `${site.gem} +${row.treasure}` : "",
          row && !row.win ? (row.hp ? "守军余血 " + row.hp : "小队撤退") : "",
        ]
          .filter(Boolean)
          .join("　");
        return `<span class="${k === here ? "here" : k < here ? "done" : row?.win ? "pass" : row ? "danger" : "unknown"}" title="${tooltip}" aria-label="${tooltip}">
        <i>${k < here ? "✓" : rune(chest ? 4 : kind)}</i><b>${name}</b>
        <small>${k < here ? "已过" : row && !row.win ? "撤退" : row?.treasure ? "+" + row.treasure : R.rooms[kind].name}</small></span>`;
      })
      .join("");
    return `<div class="relic-path" style="${painting(u.index)}">
      ${vista(u.index, 960)}
      <div class="relic-heading"><strong>${Frost.jobs[u.index].name}　<span>第 ${here + 1} 室 · ${R.rooms[first.kind].name}</span></strong>
       <span class="relic-flame">${rune(3)}灯火 <b>${first.light}</b>/100</span></div>
      <div class="relic-nodes">${nodes}</div>
      <div class="relic-under"><span>${reset ? "变更难度将从头探索" : R.rooms[first.kind].text}</span><span>通关 ${amount(r.won)}　撤退 ${amount(r.lost)}</span></div>
   </div>`;
  }
  function journey(g, u, btn) {
    const s = g.s,
      i = u.index,
      site = R.sites[i],
      r = s.relics.sites[i];
    const path = R.preview(s, i, u.level, u.ways),
      { final } = path;
    const newTrip = u.level !== r.level;
    const configured =
      r.running && Frost.route(s) === i && !newTrip && u.ways.every((a, j) => a === r.ways[j]);
    const focus = R.segment(path.path[0].at);
    const now = path.path[0].at;
    const choice = R.roads.map(
      (road, id) =>
        `<span title="${road.tip}">${road.name}<small>${["+18% 伤害", "省 44% 灯火", "双倍宝箱"][id]}</small></span>`,
    );
    const tiers = R.titles
      .slice(1)
      .map((title, k) => {
        const closed = k + 1 > R.gate(s, i);
        return `<button data-act="digLevel:${k + 1}" ${closed ? "disabled" : ""} class="${pick(k + 1, u.level)}" aria-pressed="${k + 1 === u.level}" title="${closed ? "先打通" + R.titles[k] : "基础碎片 × " + [1, 3, 6][k]}">${title} <span>${closed ? "未解锁" : "×" + [1, 3, 6][k]}</span></button>`;
      })
      .join("");
    const order = band
      .map(
        (step, j) => `<div class="relic-orders${focus === j ? " current" : ""}">
        <span>${step}</span>${R.roads.map((road, id) => `<button data-act="digWay:${j},${id}" class="${pick(id, u.ways[j])}" aria-pressed="${id === u.ways[j]}" title="${road.tip}">${road.name}</button>`).join("")}</div>`,
      )
      .join("");
    const why = final.after ? "伤害不足，守军剩 " + final.hp + " 生命" : "灯火耗尽";
    const lead = final.win ? `预计通关 · 余灯 ${final.after}` : `第 ${final.at + 1} 室${why}`;
    const hint = locked(g)
      ? "回城后可派遣小队，当前只预览。"
      : newTrip && r.at
        ? "更换难度后从门廊出发，已获得的碎片保留。"
        : configured && !s.paused
          ? s.laps % 5 === 4
            ? "小队正迎战第五战首领，下一战继续探索。"
            : "探索已开启，通关或撤退后自动再出发。"
          : now > 0
            ? "同难度保留进度和灯火，改令会重开当前一战。"
            : "灯火耗尽或四轮未胜就撤退，宝箱碎片照收。";
    const label = locked(g)
      ? "回城后派遣"
      : s.paused
        ? "唤醒小队并出发"
        : configured
          ? "正在探索"
          : newTrip && r.at
            ? "从头探索"
            : Frost.route(s) !== i
              ? "转线并出发"
              : r.running
                ? "执行新指令"
                : r.at
                  ? "继续探索"
                  : "开始探索";
    return `<section class="relic-plan">
      <div class="relic-tier"><b>探索难度</b>${tiers}</div>
      ${rooms(s, u, path)}
      <div class="relic-orders legend"><span>小队指令</span>${choice.join("")}</div>
      ${order}
      <div class="relic-forecast${final.win ? "" : " failed"}">
        <div><strong>${lead}</strong><span>预计收获　${site.gem} <b>+${path.shards}</b></span></div>
        <small>${hint}</small>
      </div>
      <div class="relic-start">
      ${btn("camp", "调整编队")}
      ${r.running ? btn("digStop", "暂停寻宝", "", locked(g)) : ""}
      ${btn("digStart", locked(g) ? label : FrostRoadbook.redirect(s, i, label, newTrip && r.at ? "重探" : s.paused ? "唤醒" : "改道"), "primary", locked(g) || (configured && !s.paused))}</div>
    </section>`;
  }
  function cost(label, current, need) {
    return `<span class="${current < need ? "missing" : "met"}">${label} <b>${amount(current)}</b><span>/${need}</span></span>`;
  }
  function look(s, u) {
    const t = s.relics.sites[u.index].tier;
    return { id: u.index, tier: Math.min(3, Math.max(t + (u.next ? 1 : 0), u.form ? 2 : 1)), form: u.form };
  }
  function artifact(g, u, btn) {
    const s = g.s,
      i = u.index,
      r = s.relics.sites[i],
      site = R.sites[i];
    const { tier, form } = look(s, u),
      quote = R.quote(s, i);
    const active = R.active(s, i),
      current = active && active.form === form;
    const m = T.values(i, tier, form),
      info = T.describe(i, tier, form);
    const display = tier > r.tier;
    const costLine = quote
      ? [
          cost(site.gem, r.shards, quote.shards),
          cost(C.names[i], s.company.loot[i], quote.cargo),
          quote.souls ? cost("魂核", s.stock[3], quote.souls) : "",
        ].join("")
      : `<span class="met">已至最高阶　·　${site.gem} ${amount(r.shards)}</span>`;
    const missing =
      quote && r.best < quote.need
        ? "需通关" + R.titles[quote.need]
        : quote?.souls && s.stock[3] < quote.souls
          ? "3D 首领掉落魂核"
          : quote?.ready
            ? "材料齐备"
            : quote
              ? "宝箱在第 2、5、8 室"
              : "已完成";
    const action = !r.tier
      ? "尚未铸造"
      : form && r.tier < 2
        ? "精铸后解锁"
        : display
          ? "查看当前可佩戴"
          : current
            ? "卸下遗器"
            : active
              ? "切换形态"
              : s.relics.active >= 0
                ? "替换遗器"
                : "佩戴遗器";
    const next = r.tier < 3;
    return `<section class="relic-artifact">
      <div class="relic-frame">
        <div class="relic-headline"><span>${names[i]} · 随身遗器</span>
        <b>${display ? "预览 · " : ""}${rank[tier]}</b></div>
        <button data-act="digInspect" class="relic-focus" title="近看立体模型" aria-label="检视${site.item}模型">${icon(i, tier, form)}</button>
        <h3>${site.item}</h3>
        ${r.tier && next ? btn("digRank", u.next ? "查看当前" : "下一阶 ›", "relic-rank", form === 1 && r.tier === 1) : ""}
        <span class="relic-zoom">近看模型</span>
      </div>
      <div class="relic-facets">${site.procs.map((name, j) => btn("digForm:" + j, name + (active && active.form === j ? " · 已佩戴" : j && !active?.form && r.tier < 2 ? " · 二阶" : ""), pick(j, form))).join("")}</div>
      <div class="relic-effect"><strong>${site.procs[form]}</strong><b>冷却 ${m.cool} 秒</b><p>${info}</p></div>
      <div class="relic-price">
        <div><strong>${quote ? "升至" + rank[quote.need] : "金阶遗器"}</strong><small>${missing}</small></div>
        <div>${costLine}</div>
      </div>
      <div class="relic-equip">
      ${next ? btn("digForge:" + r.tier, r.tier ? "进阶" : "铸造遗器", "primary", locked(g) || !quote?.ready) : ""}
      ${btn("digWear", action, !display && !current ? "primary" : "", locked(g) || display)}</div>
   </section>`;
  }
  function study(g, u, view, { title, detailTools, btn }) {
    const { id, tier, form } = look(g.s, u),
      site = R.sites[id];
    const intro = [
      "灯焰穿过铜肋，鹿角护住灯芯。侧移躲过敌方挥击，趁破绽尚在用武器还击。也可按 <span data-keycap='4'>空格</span> 迎着攻击疾步。",
      "击退的敌人正面撞上障碍物或另一名敌人才能鸣钟。撞击速度至少 3 米每秒，擦边滑过无效。可在 K 的碰撞训练中试验。",
      "按住 <span data-keycap='1'>Q</span>、<span data-keycap='2'>E</span> 或 <span data-keycap='3'>R</span>，蓄力过半后释放。雷场以霜旋中心、天陨落点或雷链的首个目标为中心。",
      "面对近战或飞弹，在命中前的一瞬按 <span data-keycap='6'>Shift</span> 架反。较早举盾只会减伤，背后攻击和地面法术无法触发。",
    ][id];
    const variants = site.procs
      .map(
        (name, k) => `<button data-act="digForm:${k}" class="${pick(k, form)}">
        <b>${name}</b><span>${k ? "二阶解锁" : "初铸解锁"}</span><small>${T.describe(id, Math.max(tier, k + 1), k)}</small></button>`,
      )
      .join("");
    title(
      site.item + " · " + rank[tier] + "预览",
      `<div class="display-case relic-study" style="--light:${site.color}">
        <section class="showpiece">${detailTools}<canvas id="blueprint" tabindex="0" width="844" height="838" aria-label="${site.item}模型，拖动旋转，滚轮缩放"></canvas>
        <div class="rotate">${btn("spin:-1", "↶")}<span>拖动旋转 · 滚轮缩放</span>${btn("spin:1", "↷")}</div></section>
        <section><h3>${site.name}　·　${site.gem}</h3>
         <p>${intro}</p>
         <div class="relic-options">${variants}</div><p>同一时间只能佩戴一件，启用其中一种形态。整套配装会保存你的选择。</p>
         <div class="pair">${btn("digMove", "演示机关")}${btn("digInspect", "返回寻宝", "primary")}</div>
        </section></div>`,
      true,
    );
    view.preview(document.querySelector("#blueprint"), { trinket: { id, tier, form } });
  }
  function panel(g, u, view, tools) {
    if (u.inspect) return study(g, u, view, tools);
    const { title, btn } = tools,
      s = g.s;
    const worn = T.label(s);
    title(
      "遗迹寻宝",
      `<div class="relic-window" style="--light:${R.sites[u.index].color}">
     ${header(s, u, btn)}
     <div class="relic-columns">${journey(g, u, btn)}${artifact(g, u, btn)}</div>
     <div class="relic-foot"><small>小队每五战挑战首领，其余战斗探索遗迹。离线可继续 8 小时。</small>
       <span>佩戴　<b>${worn}</b></span>${btn("digBack", u.from === "bag" ? "返回装备" : "返回战斗 ›")}</div>
   </div>`,
      true,
    );
    document
      .querySelectorAll(".relic-vista")
      .forEach((el) => Expedition.postcard(el, Number(el.dataset.region)));
  }
  function act(g, u, view, cmd, param, { chime, say }) {
    const s = g.s,
      i = u.index,
      r = s.relics.sites[i],
      n = Number(param);
    if (cmd === "digSite") choose(s, u, n);
    else if (cmd === "digLevel" && Number.isInteger(n) && n > 0 && n <= R.gate(s, i)) u.level = n;
    else if (cmd === "digWay") {
      const [slot, id] = param.split(",").map(Number);
      if (band[slot] && R.roads[id]) u.ways[slot] = id;
    } else if (cmd === "digForm" && (n === 0 || n === 1)) u.form = n;
    else if (cmd === "digRank") u.next = !u.next;
    else if (cmd === "digInspect") u.inspect = !u.inspect;
    else if (locked(g)) return false;
    else if (cmd === "digStart") {
      const stopped = FrostRoadbook.disrupts(s, i);
      const started = R.configure(g, i, u.level, u.ways);
      if (!started && !s.paused) return false;
      s.paused = false;
      say((stopped ? "路书已停 · " : "小队出发 · ") + R.sites[i].name + "　" + R.titles[u.level]);
      return true;
    } else if (cmd === "digStop" && R.stop(g, i)) {
      say("保留灯火与进度 · 小队恢复常规战斗");
      return true;
    } else if (cmd === "digWear" && look(s, u).tier === r.tier) {
      const id = R.active(s, i) && r.form === u.form ? -1 : i;
      if (!R.equip(g, id, id < 0 ? 0 : u.form)) return false;
      view.dress();
      u.next = false;
      say(id < 0 ? "已收起遗器" : "佩戴 · " + T.label(s));
      return true;
    } else if (cmd === "digForge" && R.forge(g, i, n)) {
      u.next = false;
      if (R.active(s, i)) view.dress();
      chime();
      say(rank[r.tier] + " · " + R.sites[i].item + (r.tier === 2 ? "　解锁第二形态" : ""));
      return true;
    }
    return false;
  }
  function indicator(g, t) {
    const site = R.sites[t.id];
    return `<div class="relic-clock" style="--echo:${site.color}" title="${site.item} · ${T.describe(t.id, t.tier, t.form)}">
    ${icon(t.id, t.tier, t.form)}<span><b>${site.procs[t.form]}</b><small></small></span></div>`;
  }
  function cooldown(g, node) {
    const a = g.relic;
    const label =
      a.timer > 0
        ? "追 " + a.timer.toFixed(1)
        : a.pending
          ? "蓄势"
          : a.ready > 0
            ? (Math.ceil(a.ready * 10) / 10).toFixed(1) + "s"
            : "就绪";
    const plain = node.querySelector("small");
    if (plain.textContent !== label) plain.textContent = label;
    node.classList.toggle("ready", a.timer > 0 || !a.ready);
  }
  function receipt(g) {
    const a = g.relic,
      t = T.outfit(g.s);
    if (!t || !a.uses) return "";
    const site = R.sites[t.id];
    const gain = [
      ["追击", a.extra],
      ["伤害", a.damage],
      ["治疗", a.healed],
      ["回魔", Math.floor(a.mana)],
      ["护盾", a.guard],
    ]
      .filter(([k, n]) => n)
      .map(([k, n]) => k + " " + n)
      .join("　");
    return `<p class="relic-return" style="--light:${site.color}">${icon(t.id, t.tier, t.form)}${site.item} · ${site.procs[t.form]}　× ${a.uses}　${gain}</p>`;
  }
  return { state, open, act, panel, icon, door, shortcut, indicator, cooldown, receipt };
})();
