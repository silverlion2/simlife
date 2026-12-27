"use strict";
// PC war table, equipment fitting and field readouts. No prices, unlocks,
// damage rolls or settlement are computed by the panel.
const FrostDefense = (() => {
  const W = FrostBastion;
  const state = () => ({ rank: 1, id: -1, kind: -1, quote: null, rack: null, look: null, angle: 0.204 });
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
  function open(g, ui, rank) {
    const recommended = W.fronts.filter((_, i) => W.available(g.s, i + 1)).length;
    Object.assign(ui, state(), { rank: W.fronts[rank - 1] ? rank : Math.max(1, recommended) });
    if (rank === "honors") fit(ui, g.s.bastion);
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
          `<i style="--tone:${eng.color}">${mark(k)}</i><span><b>${W.names[id]}　${eng.name}${k === 0 ? " · " + W.winch.heads[o.rack.load[id]].name : ""} <em>Lv.${spec.tier}</em></b><small>耐久 ${spec.max}　${k === 3 ? "修补" : "威力"} ${W.firepower(spec, r)}　/ ${eng.period} 秒</small></span><strong>改装 ›</strong>`,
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
          <small>后方军营与巡务署能增强防线。点选闸门调整器械。</small>
        </section>
      </div>
      <div class="wall-waves">${forces}</div>
      <p>守住两闸，坚持三波。按 <kbd data-keycap="6">Shift</kbd> 持盾截弹，点按可架反。破防打断冲撞。号令满后按 <kbd>F4</kbd> 修补并加速。</p>
      <footer><span class="${locked ? "warning" : ""}">${locked || `守城奖励　魂核 +${r}　铜螺 +${r + (wins ? 0 : 2)}　·　三闸全守再得 1 枚`}</span>
        ${btn("atlas", "航海图")}${btn("wallGo", "开战　›", "primary", !!locked)}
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
          <div class="rotate">${btn("spin:-1", "↶")}<span>拖动环视　·　${eng.name} Lv.${preview}</span>${btn("spin:1", "↷")}</div>
        </section>
        <article><div class="wall-engines">${options}</div>
          <div class="wall-line"><h3>${eng.name}　<em>${equipped ? "使用中" : "预览"}</em></h3>${currency(o.shells)}</div>
          <div class="wall-values"><div>闸门耐久 ${compare(spec.max, next?.max)}</div>
          <div>${r} 阶${k === 3 ? "修补" : "威力"} ${compare(W.firepower(spec, r), next ? W.firepower(next, r) : 0)}</div>
          <div>射程 <b>${eng.reach} 米</b></div><div>间隔 <b>${eng.period} 秒</b></div></div>
          ${k === 0 ? `<div class="proof-shortcut"><span><b>${W.winch.heads[o.rack.load[id]].name}</b>　${["追踪", "贯穿", "牵制"][o.rack.load[id]]}</span>${btn("wallRack", "换箭与试射　›")}</div>` : `<p>${eng.note}</p>`}
          <small>军营增效 +${spec.boost}%　巡务耐久 +${spec.patrol}　议事厅耐久 +${g.hall * 6}</small>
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
  function panel(g, view, ui, h) {
    if (ui.rack) FrostProofBench.panel(g, view, ui, h);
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
    return `<div class="wall-recap">${score}${reward}${bolts}
      <small>守住 ${3 - s.broken} 闸　器械伤害 ${s.damage}　修复 ${s.repairs}　拦截 ${s.stops} 次　鸣钟 ${s.uses} 次</small></div>`;
  }
  return { state, open, panel, act, hud, recap };
})();
