"use strict";
// PC war table, equipment fitting and field readouts. No prices, unlocks,
// damage rolls or settlement are computed by the panel.
const FrostDefense = (() => {
  const W = FrostBastion;
  const state = () => ({ rank: 1, id: -1, post: 2, review: null, kind: -1, quote: null, rack: null, look: null, angle: 0.204 });
  const numerals = ["Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ", "Ⅴ", "Ⅵ"];
  const paths = [
    "M5 27L25 7M8 13C13 14 17 18 19 24M4 10L10 12L20 22L22 28M4 10L6 26L22 28M20 6L27 5L26 12M4 23L9 28",
    "M16 2V30M4 9L28 23M4 23L28 9M12 5L16 9L20 5M12 27L16 23L20 27M5 13L10 13L8 7M27 19L22 19L24 25M8 25L10 19L5 19M24 7L22 13L27 13",
    "M5 16L23 4L28 12L14 20M22 5L27 12M5 16L3 22L9 23M18 10L21 15M23 21L28 27H19M18 23A5 5 0 1 1 8 23A5 5 0 1 1 18 23M13 22V24",
    "M4 23C11 20 4 8 16 7C28 8 21 20 28 23ZM13 26Q16 31 19 26M16 4V7M16 11V19M12 15H20",
    "M26 21C19 27 7 26 4 19C1 9 13 1 21 5C28 8 29 21 19 22C9 23 7 10 17 10C23 10 22 19 17 18C14 17 14 14 16 14M8 24L7 28L23 26L26 21",
  ];
  const mark = (i) =>
    `<svg aria-hidden="true" class="wall-mark" viewBox="0 0 32 32" fill="none" stroke-width="1.93" stroke-linejoin="round" stroke-linecap="round" stroke="currentColor"><path d="${paths[i]}"/></svg>`;
  const currency = (n) => `<strong class="wall-currency">${mark(4)}铜螺 ${n}</strong>`;
  function review(g, id) {
    const plan = W.bill.advice(g, id);
    return plan ? { review: plan } : null;
  }
  function open(g, ui, rank) {
    const plan = rank?.review;
    if (plan) rank = plan.rank;
    const recommended = W.fronts.filter((_, i) => W.available(g.s, i + 1)).length;
    Object.assign(ui, state(), { rank: W.fronts[rank - 1] ? rank : Math.max(1, recommended) });
    if (plan) {
      ui.review = plan;
      if (plan.post >= 0) {
        ui.id = -3;
        ui.post = plan.post;
      } else {
        ui.id = plan.id;
        ui.kind = plan.kind;
      }
    }
    if (rank === "honors") fit(ui, g.s.bastion);
    if (rank === "muster") {
      ui.id = -3;
      ui.post = g.s.bastion.muster.order[0];
    }
  }
  function guidance(g, plan) {
    const { id, post, kind, role, cause, damage } = plan;
    const prefix = `<span class="wall-cause">${W.names[id]}因${W.bill.sources[cause]}损失 ${damage} 耐久。</span>`;
    if (post < 0) return prefix + (g.s.bastion.kinds[id] !== kind
      ? "试装" + W.engines[kind].name + (kind === 2 ? "，优先压制炮螺。" : "，减慢敌人。")
      : "保留" + W.engines[kind].name + "，满号令按 F4 抢修。");
    const p = M.post(g.s, post), name = M.roles[role].name;
    const effect = ["压制炮螺", "用滚木减速", "架板减伤"][role];
    if (!p.active) return prefix + (p.role !== role
      ? "此岗改派" + name + "，再设为优先。"
      : "让" + name + "优先驻守，" + effect + "。");
    return prefix + (p.role !== role ? "可改派" + name + effect : "按 F" + (id + 6) + " 催阵，让" + name + effect) + "。";
  }
  function front(g, ui, { title, btn }) {
    const s = g.s,
      o = s.bastion,
      r = ui.rank,
      front = W.fronts[r - 1],
      wins = o.wins[r - 1];
    const locked = W.requirement(s, r);
    const choices = W.fronts
      .map(({ name }, i) => {
        const open = W.available(s, i + 1),
          clear = !!o.wins[i];
        return btn(
          "wallRank:" + (i + 1),
          `<i>${numerals[i]}</i><span>${name}</span>${clear ? "<b>✓</b>" : ""}`,
          (r === i + 1 ? "active " : "") + (open ? "" : "uncharted"),
        );
      })
      .join("");
    const lanes = o.kinds
      .map((k, id) => {
        const eng = W.engines[k],
          spec = W.hardware(g, id);
        return btn(
          "wallSlot:" + id,
          `<i style="--tone:${eng.color}">${mark(k)}</i><span><b>${W.names[id]}　${eng.name}${k === 0 ? " · " + W.winch.heads[o.rack.load[id]].name : ""} <em>Lv.${spec.tier}</em></b><small>耐久 ${spec.max}　${k === 3 ? "修补" : "威力"} ${W.output(spec, r)}　/ ${eng.period} 秒</small></span><strong>改装 ›</strong>`,
        );
      })
      .join("");
    const forces = [1, 2, 3]
      .map((wave) => {
        const mob = W.ranks(r, wave);
        const tips = W.units
          .map((unit, i) => {
            const n = mob.filter(([, k]) => k === i).length;
            return n ? `<span>${["潮蟹", "炮螺", "巨螯"][i]} × ${n}</span>` : "";
          })
          .join("");
        return `<div><b>第${["一", "二", "三"][wave - 1]}波</b>${tips}</div>`;
      })
      .join("");
    const stage = `<section class="wall-paint">
        ${btn("wallMuster", "闸卫轮值　" + M.count(s) + " 人　›", "wall-medals wall-muster")}
        ${btn("wallHonors", "战功甲饰　" + o.wins.filter(Boolean).length + " / " + W.prizes.length + "　›", "wall-medals")}
        <div><span>第 ${r} 阶　 /　推荐 Lv.${front.lv}</span><h2>${front.name}</h2>
        <small>${wins ? `胜 ${wins} 次　·　三闸全守 ${o.intact[r - 1]} 次　·　最佳耐久 ${(o.best[r - 1] / 10).toFixed(1)}%` : "首胜解锁「" + W.prizes[r - 1][0] + "」并多得 2 枚铜螺"}</small></div>
      </section>`;
    title(
      "霜港外闸　·　城防议事",
      `<div class="wall-desk">
      <nav>${choices}</nav>
      <div class="wall-halves">${stage}
        <section><div class="wall-line"><h3>三闸布防</h3>${currency(o.shells)}</div>
          <div class="wall-lanes">${lanes}</div>
          <small>F6 南堤筑墙增耐久，烽塔提升同区器械。点闸门改装。</small>
        </section>
      </div>
      <div class="wall-waves">${forces}</div>
      <p>守住两闸，坚持三波。按 <kbd data-keycap="6">Shift</kbd> 持盾截弹，点按可架反。破防打断冲撞。号令满后按 <kbd>F4</kbd> 修补并加速。</p>
      <footer><span class="${locked ? "warning" : ""}">${locked || `守城奖励　魂核 +${r}　铜螺 +${r + (wins ? 0 : 2)}　·　三闸全守再得 1 枚`}</span>
        ${btn("winter:" + r, "铁门之冬　›", "winter-entry")}${btn("atlas", "航海图")}${btn("wallGo", "开战　›", "primary", !!locked)}
      </footer>
    </div>`,
      true,
    );
  }
  function works(g, view, ui, { title, btn, detailTools, pay }) {
    const { s } = g,
      o = s.bastion,
      { id, kind: k, rank: r, quote } = ui;
    const tier = o.tiers[id],
      equipped = k === o.kinds[id],
      spec = W.hardware(g, id, tier, k),
      eng = W.engines[k];
    const options = W.engines
      .map((e, j) =>
        btn("wallType:" + j, `<i style="--tone:${e.color}">${mark(j)}</i>${e.name}`, j === k ? "active" : ""),
      )
      .join("");
    const offer = W.quote(s, id);
    const preview = quote ? tier + 1 : tier;
    const next = offer ? W.hardware(g, id, tier + 1, k) : null;
    const compare = (n, m) => `<b>${n}${quote && next ? ` <span>→ ${m}</span>` : ""}</b>`;
    const update = () => {
      if (!W.available(s, 1)) return `<p class="warning">${W.requirement(s, 1)}，即可改装与升级。</p>`;
      if (!equipped)
        return `<p>当前装配${W.engines[o.kinds[id]].name}。免费更换，保留闸门等级。</p>${btn("wallEquip", "装配" + eng.name, "cta primary")}`;
      if (!offer) return "<h3>闸门已满级</h3><p>更换器械会继承这座闸门的等级。</p>";
      const { need, loot, shells, cost, can } = offer;
      const names = FrostCompany.names;
      return `<div class="wall-cost"><div class="wall-line"><b>${quote ? "确认施工" : "提升至 Lv." + need}</b><span class="${need > g.hall ? "warning" : ""}">议事厅 Lv.${need}</span></div>
      <div class="cost">${pay(cost)}<span class="${loot > s.company.loot[k] ? "warning" : ""}">${names[k]} ${s.company.loot[k]}/${loot}</span>
      <span class="${shells > o.shells ? "warning" : ""}">铜螺 ${o.shells}/${shells}</span></div>
      <small>横版远征「${Frost.jobs[k].name}」产出${names[k]}。守城胜利获得铜螺。</small>
      ${
        quote
          ? `<div class="pair">${btn("wallCancel", "取消")}${btn("wallBuild", "确认升级", "primary", !can)}</div>`
          : btn("wallUpgrade", can ? "升级" + W.names[id] + "　›" : "升级条件未满足", "cta primary", !can)
      }
      </div>`;
    };
    const nav = W.names
      .map((name, j) => btn("wallSlot:" + j, name + "　Lv." + o.tiers[j], j === id ? "active" : ""))
      .join("");
    title(
      "城防工坊　·　" + W.names[id],
      `<div class="wall-fitting">
      <nav>${nav}${btn("wallBack", "返回布防")}</nav>
      <div class="display-case wall-model">
        <section class="showpiece">${detailTools}
          <canvas id="blueprint" tabindex="0" width="824" height="819" aria-label="三维器械，拖动或按方向键旋转"></canvas>
          <div class="rotate">${btn("spin:-1", "↶")}<span>${ui.review?.id === id && ui.review.kind === k ? W.bill.sources[ui.review.cause] + "损失 " + ui.review.damage + "　·　" + eng.name : "拖动环视　·　" + eng.name + " Lv." + preview}</span>${btn("spin:1", "↷")}</div>
        </section>
        <article><div class="wall-engines">${options}</div>
          <div class="wall-line"><h3>${eng.name}　<em>${equipped ? "使用中" : "预览"}</em></h3>${currency(o.shells)}</div>
          <div class="wall-values"><div>闸门耐久 ${compare(spec.max, next?.max)}</div>
          <div>${r} 阶${k === 3 ? "修补" : "威力"} ${compare(W.output(spec, r), next ? W.output(next, r) : 0)}</div>
          <div>射程 <b>${eng.reach} 米</b></div><div>间隔 <b>${eng.period} 秒</b></div></div>
          ${k === 0 ? `<div class="proof-shortcut"><span><b>${W.winch.heads[o.rack.load[id]].name}</b>　${["追踪", "贯穿", "牵制"][o.rack.load[id]]}</span>${btn("wallRack", "换箭与试射　›")}</div>` : `<p>${eng.note}</p>`}
          <small title="接通桥头的南堤城门供给相连的墙与烽塔。每段墙耐久 +4，每塔平均效力 +5%，零头随下次发射结算。">军营 +${spec.boost}%　巡务 +${spec.patrol}　厅 +${g.hall * 6}　${["西","中","东"][id]}墙 +${spec.battery.hp}　烽塔 +${spec.battery.power}%</small>
          ${update()}
        </article></div></div>`,
      true,
    );
    view.preview(document.querySelector("#blueprint"), { battery: k, tier: preview, load: o.rack.load[id] });
  }
  function honors(g, view, ui, { title, btn, detailTools }) {
    const s = g.s,
      o = s.bastion;
    const { badges, patina } = ui.look;
    const earned = W.unlocked(o),
      locked = badges & ~earned;
    const dirty = badges !== o.badges || patina !== o.patina;
    const panels = W.prizes
      .map(([name, slot], i) => {
        const active = !!(badges & (1 << i)),
          won = !!o.wins[i];
        const hint = (won ? "已解锁" : "首胜解锁") + (i === 5 ? " · 精准架挡时展开背帆" : "");
        return `<button data-act="wallPiece:${i}" class="${active ? "active" : ""} ${won ? "earned" : ""}" aria-pressed="${active}" title="第 ${i + 1} 阶 · ${W.fronts[i].name}　${hint}">
       <i>${numerals[i]}</i><span>${name}<small>${Frost.slots[slot]}　·　${won ? "已获得" : W.fronts[i].name}</small></span>
       <b aria-hidden="true">${active ? "✓" : ""}</b></button>`;
      })
      .join("");
    const finishes = W.finishes
      .map(
        (name, i) =>
          `<button data-act="wallTint:${i}" aria-pressed="${patina === i}" class="${patina === i ? "active" : ""}"><i></i>${name}</button>`,
      )
      .join("");
    const hint = locked
      ? "仅供试穿。首胜对应阶次即可解锁，点选甲饰可以取下。"
      : badges & 32
        ? "精准架挡时，归航背帆会依次展开。甲饰不改变属性。"
        : dirty
          ? "保存后可随配装方案切换。甲饰不改变装备属性。"
          : "当前造型。选择任意甲饰试穿，战功由各阶首胜获得。";
    title(
      "霜港外闸　·　战功甲饰",
      `<div class="wall-fitting wall-honors">
      <nav>${btn("wallShow", "整套预览")}${btn("wallEarned", "试穿已解锁", "", !earned)}${btn("wallClear", "卸下全部", "", !badges)}${btn("wallBack", "返回布防")}</nav>
      <div class="display-case wall-model">
        <section class="showpiece">${detailTools}
          <canvas id="blueprint" tabindex="0" width="994" height="1006" aria-label="骑士甲饰预览，拖动旋转，滚轮缩放"></canvas>
          <div class="rotate">${btn("spin:-1", "↶")}${btn("wallTurn", "转身 180°")}${btn("spin:1", "↷")}</div>
        </section>
        <article>
         <div class="wall-line"><h3>守潮者　<em>${dirty ? "试穿" : "当前"}</em></h3><strong>已解锁　${o.wins.filter(Boolean).length} / ${W.prizes.length}</strong></div>
         <div class="wall-pieces">${panels}</div>
         <div class="wall-finishes">${finishes}</div>
         <small class="${locked ? "warning" : ""}">${hint}</small>
         <div class="pair">${btn("wallUndo", "恢复原样", "", !dirty)}${btn("wallWear", "保存甲饰", "primary", !!locked || !dirty)}</div>
        </article>
      </div></div>`,
      true,
    );
    view.preview(document.querySelector("#blueprint"), null, s.equip, { ...s.tide, ...ui.look }, ui.angle);
  }
  function fit(ui, o) {
    ui.id = -2;
    ui.angle = 0.204;
    ui.look = { badges: o.badges, patina: o.patina };
  }
  const M = W.muster;
  const crests = [
    "M5 5L27 27M4 3L11 6L7 11L4 3ZM6 23Q8 9 23 6M6 23L22 22L23 6M18 22L21 26M22 18L26 21",
    "M5 20L18 7C23 3 31 12 26 17L13 29M5 20C2 24 9 32 13 29C18 25 9 16 5 20M7 23L11 26M12 13Q19 12 20 22M16 9Q23 8 24 18",
    "M16 3L27 7V15Q26 24 16 29Q6 24 5 15V7L16 3ZM16 7V23M10 12L16 19L22 12",
  ];
  const crest = (k) =>
    `<svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" stroke="currentColor"><path d="${crests[k]}"/></svg>`;
  function posts(g, view, ui, { title, btn, detailTools }) {
    const s = g.s, n = M.count(s), oath = s.civic.edict;
    const member = M.post(s, ui.post, n), id = member.lane, gate = W.hardware(g, id);
    const role = M.roles[member.role], front = W.fronts[ui.rank - 1];
    const current = M.power(gate, member.role, front);
    const occupied = (k) => {
      const p = M.post(s, k, n), role = M.roles[p.role];
      return `<button data-act="wallPost:${k}" class="${p.active ? "sworn" : "reserve"}" aria-pressed="${member.id === k}" style="--ink:${role.color}"><i>${p.priority + 1}</i>${crest(p.role)}<span>${role.name}</span><small>${p.active ? "在岗" : "候补"}</small></button>`;
    };
    const groups = W.names.map((name, j) =>
      `<section><h4>${name}<small>${W.engines[s.bastion.kinds[j]].name} · F${j + 6}</small></h4>${occupied(2 * j)}${occupied(2 * j + 1)}</section>`,
    ).join("");
    const options = M.roles.map((r, i) =>
      `<button data-act="wallRole:${i}" aria-pressed="${member.role === i}" style="--ink:${r.color}">${crest(i)}${r.name}</button>`,
    ).join("");
    const pay = M.armed(s)
      ? n ? "领到侧鳞披膊。本场守城用掉一件，为有人值守的闸门挡下首次炮击。" : "侧鳞披膊已入库。没有当值闸卫，本场不会领用。"
      : !oath?.watch
      ? "在治城令中征调闸卫。每个市政日可用 1 匹布训练 1 人。"
      : n < oath.watch
        ? "每日用 1 布训练 1 人。每两人需 1 份粮、1 枚税金，短缺时按序补位。"
        : "本班已领粮饷，按左上角数字依次驻闸。再次守城无需重复支付。";
    const duty = [
      `优先射击炮螺，威力额外提高 36%。催阵时优先射击你在射程内锁定的敌人。`,
      `放下包铁滚木，沿本闸扫过前排。每名敌人受击一次，缓速 1.28 秒。`,
      `看准敌炮、钳击或冲撞架板，每次挡一击。双人轮替。催阵时再多挡 20% 伤害。`,
    ];
    const power = member.role === 2 ? "挡伤 " + current + "%" : "威力 " + current + "　射程 " + role.reach + " 米";
    const rank = member.priority;
    title("霜港外闸　·　闸卫轮值",
      `<div class="wall-fitting wall-guard">
        <div class="display-case wall-model">
          <section class="showpiece">${detailTools}
            <canvas id="blueprint" tabindex="0" width="914" height="918" aria-label="${role.name}全身与装备，拖动或按方向键转动"></canvas>
            <div class="rotate">${btn("spin:-1", "↶")}<span>${W.names[id]}　${role.name}　·　${member.active ? "在岗" : "候补"}</span>${btn("spin:1", "↷")}</div>
          </section>
          <article>
            <div class="wall-line"><h3>出勤 ${n} / ${oath?.watch || 0} 人</h3><span>已训练 ${oath?.trained || 0} 人</span>${btn("edict","治城令　›")}</div>
            <small class="guard-pay">${ui.review?.post === member.id ? guidance(g, ui.review) : pay}</small>
            <div class="guard-queue">${groups}</div>
            <div class="guard-orders"><b>出勤顺位 ${rank + 1}</b>
              ${btn("wallFirst","优先","", !rank)}${btn("wallPlace:"+(rank-1),"前移","", !rank)}
              ${btn("wallPlace:"+(rank+1),"后移","", rank === 5)}
            </div>
            <div class="guard-kinds">${options}</div>
            <div class="guard-notes"><b>${ui.rank} 阶　${power}　/ ${role.period} 秒</b><small>${duty[member.role]}</small></div>
          </article>
        </div>
        <footer><span>按 <kbd>F6</kbd> <kbd>F7</kbd> <kbd>F8</kbd> 催阵　·　花 ${M.cost} 号令，本闸守军立即整备，${M.duration} 秒内整备加倍。</span>${btn("wallBack", "返回布防　›", "primary")}</footer>
      </div>`, true);
    view.preview(document.querySelector("#blueprint"), { battery: 0, post: member });
  }
  function panel(g, view, ui, h) {
    if (ui.rack) FrostProofBench.panel(g, view, ui, h);
    else if (ui.id === -3) posts(g, view, ui, h);
    else if (ui.id === -2) honors(g, view, ui, h);
    else if (ui.id < 0) front(g, ui, h);
    else works(g, view, ui, h);
  }
  function act(g, ui, cmd, n, h) {
    if (!g.town) return false;
    const o = g.s.bastion;
    if (ui.rack && cmd !== "wallBack" && cmd !== "wallSlot") return FrostProofBench.act(g, ui, cmd, n, h);
    const slot = (id) => {
      ui.rack = null;
      ui.id = id;
      ui.kind = o.kinds[id] ?? -1;
      ui.quote = null;
    };
    if (cmd === "wallMuster") {
      slot(-3);
      ui.post = o.muster.order[0];
      return false;
    }
    if (ui.id === -3 && cmd !== "wallBack") {
      if (cmd === "wallPost" && Number.isInteger(n) && n >= 0 && n < 6) ui.post = n;
      else if (cmd === "wallRole" && M.equip(g, ui.post, n)) {
        h.say(W.names[ui.post >> 1] + "已改派" + M.roles[n].name);
        return true;
      } else if ((cmd === "wallFirst" || cmd === "wallPlace") && M.place(g, ui.post, cmd === "wallFirst" ? 0 : n)) {
        h.say("出勤顺位已调整");
        return true;
      }
      return false;
    }
    if (cmd === "wallHonors" || (ui.id === -2 && cmd === "wallUndo")) {
      fit(ui, o);
      return false;
    }
    if (ui.id === -2 && cmd !== "wallBack") {
      const look = ui.look;
      switch (cmd) {
        case "wallPiece":
          if (W.prizes[n]) look.badges ^= 1 << n;
          break;
        case "wallTint":
          if (W.finishes[n]) look.patina = n;
          break;
        case "wallShow":
          look.badges = (1 << W.prizes.length) - 1;
          break;
        case "wallEarned":
          look.badges = W.unlocked(o);
          break;
        case "wallClear":
          look.badges = 0;
          break;
        case "wallWear":
          if (!W.wear(g, look.badges, look.patina)) return false;
          h.say(look.badges ? "守潮者甲饰已佩戴" : "已卸下战功甲饰");
          h.chime();
          return true;
      }
      return false;
    }
    switch (cmd) {
      case "wallRank":
        if (W.fronts[n - 1]) ui.rank = n;
        break;
      case "wallRack":
        if (ui.kind === 0 && W.names[ui.id]) FrostProofBench.open(ui, o);
        break;
      case "wallSlot":
        if (W.names[n]) slot(n);
        break;
      case "wallBack":
        ui.review = null;
        slot(-1);
        break;
      case "wallType":
        if (W.engines[n]) {
          ui.kind = n;
          ui.quote = null;
        }
        break;
      case "wallCancel":
        ui.quote = null;
        break;
      case "wallUpgrade": {
        const q = W.quote(g.s, ui.id);
        if (q?.can && q.kind === ui.kind) ui.quote = q;
        break;
      }
      case "wallBuild": {
        const q = ui.quote;
        ui.quote = null;
        if (!q || !W.upgrade(g, ui.id, q.kind, q.tier)) return false;
        h.chime();
        h.say(W.names[ui.id] + "耐久与器械效能提升");
        return true;
      }
      case "wallEquip":
        if (!W.refit(g, ui.id, ui.kind)) return false;
        h.say(W.names[ui.id] + "已换装" + W.engines[ui.kind].name);
        return true;
    }
    return false;
  }
  function flags(g, el) {
    let panel = el.querySelector(".guard-flags");
    const q = g.siege.muster;
    if (!q) {
      if (panel) panel.remove();
      return;
    }
    if (!panel) {
      panel = document.createElement("div");
      panel.className = "guard-flags";
      panel.innerHTML = `<div><span>催阵</span><span></span></div>${W.names.map((name, i) =>
        `<button data-act="urgeGate:${i}"><i></i><span>${name[0]} <kbd>F${i + 6}</kbd></span><span></span></button>`,
      ).join("")}`;
      el.append(panel);
    }
    const label = panel.firstElementChild.firstElementChild;
    label.textContent = q.plate ? "催阵 · 甲" : "催阵";
    label.title = q.plate ? "侧鳞披膊可为有人值守的闸门挡下首次炮击" :
      q.plateSaved ? "侧鳞披膊已挡下 " + q.plateSaved + " 点炮击伤害" : "";
    panel.firstElementChild.lastElementChild.textContent = Math.floor(g.siege.signal) + " / " + M.cost + " 号令";
    for (const lane of q.lanes) {
      const { id, hp } = lane.gate, btn = panel.children[id + 1];
      const place = W.names[id], names = lane.crew.map((u) => M.roles[u.role].name);
      btn.disabled = !M.available(g, id);
      const raised = hp && lane.flag > 0;
      btn.classList.toggle("raised", !!raised);
      btn.firstElementChild.style.width = (raised ? lane.flag * 100 / M.duration : 0) + "%";
      btn.lastElementChild.textContent = hp
        ? raised ? lane.flag.toFixed(1) + "秒" : names.map((name) => name[0]).join("·") || "空岗"
        : "失守";
      btn.title = !hp ? place + "失守" : names.length
        ? place + "　" + names.join("、") + "　耗 " + M.cost + " 号令，立即完成整备，" + M.duration + " 秒内整备加倍。"
        : place + "未派闸卫，可在城中布防时调整轮值。";
      btn.setAttribute("aria-label", btn.title);
    }
  }
  function hud(g, el) {
    const s = g.siege;
    el.hidden = !s;
    if (!s) return;
    if (!el.childElementCount) {
      el.innerHTML = `<div class="wall-head"><strong>坚守两闸</strong><span></span></div>${W.names.map((name, i) => `<div class="wall-hp"><b>${name}</b><div><i></i></div><em></em></div>`).join("")}
        <button data-act="rally" title="鸣钟修复 24% 闸门耐久，器械射速翻倍 6 秒。击杀、打断和精准格挡可加快蓄力。"><i></i><span></span><kbd>F4</kbd></button>`;
    }
    el.querySelector(".wall-head span").textContent = "第 " + g.wave + " / 3 波";
    const bars = el.querySelectorAll(".wall-hp");
    for (const q of s.gates) {
      const bar = bars[q.id];
      bar.title = W.engines[q.kind].name + " Lv." + q.tier + "　" + q.hp + " / " + q.max;
      bar.classList.toggle("broken", !q.hp);
      bar.classList.toggle("low", q.hp < q.max * 0.36);
      bar.classList.toggle("shaken", q.flash > 0.03);
      bar.querySelector("em").textContent = q.hp || "失守";
      bar.querySelector("i").style.width = (100 * q.hp) / q.max + "%";
    }
    const button = el.querySelector("button"),
      ready = s.signal >= 100 && s.boost <= 0;
    button.disabled = !ready || !!g.result;
    button.querySelector("i").style.width = (s.boost > 0 ? (100 * s.boost) / 6 : s.signal) + "%";
    button.querySelector("span").textContent = ready
      ? "鸣钟抢修"
      : s.boost > 0
        ? "射速翻倍　" + s.boost.toFixed(1) + "s"
        : "号令　" + Math.floor(s.signal) + "%";
    flags(g, el);
  }
  function reviewTable(g) {
    const s = g.siege, bill = W.bill, gate = bill.worst(s);
    if (!gate) return s.settled ? "<small>三闸毫发无损</small>" : "";
    const plan = bill.advice(g, gate.id);
    if (!plan) return "";
    const rows = s.gates.map((q) => {
      const a = q.account;
      return `<tr class="${q === gate ? "pressed" : ""}"><th scope="row">${W.names[q.id]}</th>
        <td>${q.hp || "失守"}</td>${a.losses.map((v) => "<td>" + v + "</td>").join("")}
        <td>${a.saved}</td><td>${a.healed}</td></tr>`;
    }).join("");
    const title = plan.post >= 0 ? "调岗" : "改装";
    return `<aside class="wall-review">
      <div><span>${guidance(g, plan)}</span><button data-act="wallReview:${plan.id}">回城${title}　›</button></div>
      <details><summary>逐闸明细　·　第 ${gate.account.wave} 波${W.names[gate.id]}${gate.hp ? "最险" : "失守"}</summary>
        <table aria-label="各闸战后剩余耐久、不同来袭造成的实际损失、闸卫减伤与修复量">
          <thead><tr><th>闸门</th><th>剩余</th><th>钳击</th><th>炮击</th><th>冲撞</th><th>挡伤</th><th>修复</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </details></aside>`;
  }
  function recap(g) {
    const s = g.siege;
    if (!s) return "";
    const score = s.settled
      ? `<b>铜螺 +${s.award}　·　总耐久 ${(s.record / 10).toFixed(1)}%${s.newBest ? "　新纪录" : ""}</b>`
      : "";
    const i = g.rank - 1,
      o = g.s.bastion;
    const reward =
      s.settled && o.wins[i] === 1
        ? `<strong>首胜解锁　${W.prizes[i][0]}　·　回城布防后打开「战功甲饰」</strong>`
        : "";
    const a = s.salvo;
    const bolts = a?.shots
      ? `<small>重弩 ${a.shots} 发　命中 ${a.strikes} 次${a.through ? "　贯穿追加 " + a.through + " 次" : ""}${a.ties ? "　锚定 " + a.ties + " 次　牵制 " + a.held.toFixed(1) + " 秒　少走 " + a.denied.toFixed(1) + " 米" : ""}</small>`
      : "";
    const q = s.muster;
    const watch = q ? "<small>" + [
      "闸卫 " + q.n + " 人", "催阵 " + q.orders + " 次",
      q.damage && "伤害 " + q.damage, q.bolts && "短矢 " + q.hits + "/" + q.bolts,
      q.logs && "滚木扫中 " + q.swept + " 次", q.blocks && "盾卫挡伤 " + q.saved,
      q.plateSaved && "披膊挡炮 " + q.plateSaved,
    ].filter(Boolean).map((t) => "<span>" + t + "</span>").join("　") + "</small>" : "";
    return `<div class="wall-recap">${score}${reward}${s.relief ? FrostReliefUI.report(g) : ""}${reviewTable(g)}${bolts}${watch}
      <small>守住 ${3 - s.broken} 闸　器械伤害 ${s.damage}　修复 ${s.repairs}　拦截 ${s.stops} 次　鸣钟 ${s.uses} 次</small></div>`;
  }
  return { state, open, panel, act, hud, recap, review };
})();
