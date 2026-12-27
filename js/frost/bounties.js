"use strict";
// Real-time contracts and sixteen-pose opponents share the very same
// battle plan with the practice theatre, but the latter never pays out.
const FrostBounties = (() => {
  const H = FrostQuarry,
    C = FrostCompany;
  const state = () => ({
    tab: 0,
    index: 0,
    grade: 1,
    sample: 0,
    preview: null,
    order: -1,
    age: 0,
    clock: 0,
    playing: true,
  });
  function select(s, ui, i) {
    ui.index = i;
    ui.grade = s.quarry.tier[i] || 1;
    ui.order = -1;
    ui.sample = H.ordinal(s);
    ui.playing = true;
    ui.age = 0.141;
  }
  const open = (s, ui) => {
    Object.assign(ui, state());
    select(s, ui, Frost.route(s));
  };
  const current = (a, b) => (a === b ? "active" : "");
  const short = (n) => (n > 99999 ? (n / 10000).toFixed(1) + "万" : String(n));
  const next = (s) => H.ordinal(s);
  function panel(g, view, ui, h) {
    const { s } = g,
      a = s.quarry,
      i = ui.index,
      b = H.beasts[i];
    const { title, btn } = h;
    const nav = H.beasts
      .map((foe, id) =>
        btn(
          "huntRoad:" + id,
          `${FrostCamp.art(id)}<span>${Frost.jobs[id].name}<small>${foe.mark} <b data-prints="${id}">${short(a.marks[id])}</b>　${id === a.active ? "出战" : a.rank[id] ? "已结契" : H.titles[a.tier[id]]}</small></span>`,
          current(id, i),
        ),
      )
      .join("");
    const tabs = `<div class="hunt-tabs">${btn("huntMode:0", "悬赏预演", current(ui.tab, 0))}${btn("huntMode:1", "驯兽场", current(ui.tab, 1))}
     <span data-hunt-note></span>${btn("camp", "调整编队")}${btn("party", "返回远征")}</div>`;
    title(
      "四境悬赏　·　" + b.title,
      `<div class="bounties" style="--tone:${b.hue}"><nav>${nav}</nav>${tabs}
       ${ui.tab ? stable(g, ui, h) : simulator(g, ui, h)}</div>`,
      true,
    );
    if (ui.tab) {
      ui.preview = null;
      const foe = i === 3 ? { kind: 0, zone: 5, carapace: true } : { kind: 0, zone: i, creature: i + 1 };
      view.preview(document.getElementById("blueprint"), { foe, livery: FrostFX.companions.livery(s, i) });
    } else {
      const trial = {
        ...s,
        tide: { ...s.tide, sailing: i === 3 },
        route: i === 3 ? 0 : i,
        laps: ui.sample * 5 + 4,
        quarry: { ...a, tier: a.tier.slice() },
        paused: false,
      };
      // A practice hunt never joins a signed itinerary or displays its mail.
      if (s.company.itinerary) {
        trial.company = { ...s.company };
        delete trial.company.itinerary;
      }
      trial.quarry.tier[i] = ui.grade;
      ui.preview = trial;
      ui.clock = performance.now();
      frame(ui, ui.clock, view.feedback);
    }
    refresh(g, ui);
  }
  function gradeList(g, ui, btn) {
    const { s } = g,
      i = ui.index;
    return `<div class="hunt-levels">${H.titles
      .slice(1)
      .map((title, n) =>
        btn(
          "huntLevel:" + (n + 1),
          title + (s.quarry.tier[i] === n + 1 ? " •" : ""),
          current(n + 1, ui.grade) + (H.canSign(s, i, n + 1) ? "" : " locked"),
        ),
      )
      .join("")}</div>`;
  }
  function simulator(g, ui, { btn }) {
    const { s } = g,
      a = s.quarry,
      i = ui.index,
      k = ui.grade,
      b = H.beasts[i],
      active = a.tier[i];
    const { wins, lost } = H.estimate(s, i, k);
    // Durations use the selected grade even while a different one is live.
    const delay = H.delay({ ...s, quarry: { ...a, tier: a.tier.map((t, id) => (id === i ? k : t)) } }, i);
    const period = (g.periodAt(i) / H.delay(s, i)) * delay;
    const sample = H.duel(s, i, k, ui.sample),
      q = sample.hunt;
    const menu = Array.from({ length: H.cycle }, (_, n) => {
      const { hunt: p } = H.duel(s, i, k, n);
      const label = p.win ? "获胜" : p.resolve ? "逃脱" : "溃退";
      return `<button data-act="huntShow:${n}" aria-pressed="${n === ui.sample}" class="${current(n, ui.sample)} ${p.win ? "catch" : p.resolve ? "lost" : "rout"}" title="第 ${n + 1} 战 · ${H.traits[p.trait]} · ${label}">${n + 1}</button>`;
    }).join("");
    const roster = sample.actors.map((id) => C.party[id].name + " " + s.company.rank[id] + "阶").join("　");
    const preview = `<section class="hunt-view"><div class="hunt-picture">
       <canvas width="1440" height="576" id="huntStage" aria-label="远征悬赏演练"></canvas>
       </div>
       <div class="hunt-controls">${btn("huntReplay", "重播")}${btn("huntPause", ui.playing ? "暂停" : "播放")}
        <input aria-label="预演进度" id="huntScrub" type="range" min="0" max="1000" value="${Math.floor(ui.age * 1000)}"/>
       </div>
       <div class="hunt-status"><strong>第 ${ui.sample + 1} 战　${H.traits[q.trait]} · ${b.name}</strong>
         <b class="${q.win ? "won" : "warning"}">${q.win ? "达成" : q.resolve ? "逃走" : "士气耗尽"}</b></div>
       <div class="hunt-details"><span>伤害 ${sample.health - q.hp} / ${sample.health}</span><span>士气 ${q.resolve} / ${q.morale}</span><span>打断 ${q.responses.filter((r) => r.broken).length} 次</span></div>
       <small>${sample.orders.name}　${roster}　${q.pact ? "· 弱点配合生效" : ""}</small>
     </section>`;
    // The live clock can change the selected route during rehearsal.
    const desc = `<article>
       ${gradeList(g, ui, btn)}
       <div class="hunt-status"><h3>十二战预演</h3><strong>可胜 ${s.party >= 2 ? wins + " / 12" : "—"}</strong></div>
       <div class="hunt-cycle">${menu}</div>
       <small><b class="won">达成 ${wins}</b>　逃走 ${H.cycle - wins - lost}　<span class="warning">士气耗尽 ${lost}</span>　·　点编号预演，无实际收益</small>
       <p>${b.hint}</p>
       <div class="hunt-reward">
        <div class="hunt-status"><b>${b.mark} +${H.yieldTable[k]} / 胜</b> <span>每战 ${period.toFixed(2)} 秒　+${Math.round(100 * (delay - 1))}% 用时</span></div>
        <small>每五战遇一次，四轮内击败目标。失手也可带回普通物资。</small>
       </div>
       <div class="hunt-status"><small data-hunt-lock></small><span>当前 · ${H.titles[active]}</span></div>
       <div class="pair">${btn("huntStop", "恢复普通远征", "", !active || !g.town)}${btn("huntSign", "签约并出发", "primary", true)}</div>
     </article>`;
    return `<div class="hunt-halves">${preview}${desc}</div>`;
  }

  function stable(g, ui, { btn, detailTools, hot }) {
    const { s } = g,
      a = s.quarry,
      i = ui.index,
      b = H.beasts[i],
      rank = a.rank[i];
    const q = H.quote(s, i),
      active = a.active === i,
      holding = ui.order === rank;
    const badge = (n) => (n ? "Lv." + n : "未结契");
    const price = q
      ? `<div class="hunt-reward">
      <div class="hunt-status"><b>${rank ? "提升至 Lv." + (rank + 1) : "缔结兽契"}</b> <span data-hunt-need></span></div>
      <div class="hunt-details"><span data-hunt-price="0"></span><span data-hunt-price="1"></span>${q.cores ? '<span data-hunt-price="2"></span>' : ""}</div>
      <small>${!g.town ? "在副本中只能查看，回城可结契和升阶。" : holding ? "确认后扣费，战兽永久保留。" : "兽印来自悬赏，魂核来自三维秘境。"}</small>
    </div>`
      : `<div class="hunt-reward"><strong>已满阶</strong><small>可随时在霜港更换出战伙伴。</small></div>`;
    const action = holding
      ? btn("huntCancel", "取消") +
        btn("huntTrain:" + rank, rank ? "确认升阶" : "确认结契", "primary", !q?.can || !g.town)
      : btn("huntEquip", active ? "收回战兽" : "带它出战", active ? "" : "primary", !rank || !g.town) +
        (q
          ? btn("huntQuote:" + rank, rank ? "升阶" : "缔结兽契", "", !q.can || !g.town)
          : btn("huntMode:0", "查看悬赏"));
    return `<div class="display-case wall-model hunt-model">
      <section class="showpiece">${detailTools}
       <canvas id="blueprint" width="960" height="968" tabindex="0" aria-label="战兽模型，拖动旋转，滚轮缩放"></canvas>
       <div class="rotate">${btn("spin:-1", "↶")}<span>${b.name}　·　${badge(rank)}</span>${btn("spin:1", "↷")}</div>
      </section>
      <article>
        <div class="hunt-status"><h3>${b.name}　${badge(rank)}</h3><strong>${active ? "出战中" : rank ? "待命" : "野生"}</strong></div>
        <div class="hunt-details"><span data-hunt-wins></span><span data-hunt-best></span></div>
        <div class="hunt-status"><strong>${b.ally}</strong><span>${rank ? "披风同色 · " + FrostLivery.palette[FrostLivery.cloakDye(s)][0] : a.rank.some(Boolean) ? "结契后可出战" : "初次结契自动出战"}</span></div>
        <p>${b.help}<small>${holding ? "升阶后 · " : ""}${FrostPartners.describe(i, holding ? rank + 1 : rank)}</small></p>
        ${price}
        <div class="pair">${action}</div>
        ${active ? `<div class="hunt-command"><button data-act="huntAuto" aria-pressed="${a.auto}">${a.auto ? "协攻已开" : "手动出击"}</button><span>${a.auto ? "命中后自动协攻。" : "只听从指令。"}按 <kbd>${hot(14)}</kbd> 主动出击。演武场仅手动。</span></div>` : `<small>${a.active < 0 ? "还没有战兽出战。" : "同行 · " + H.beasts[a.active].name + " Lv." + a.rank[a.active] + "。"}战兽只可带一只，最高可升至 Lv.5。</small>`}
      </article>
    </div>`;
  }
  function refresh(g, ui) {
    const { s } = g,
      a = s.quarry,
      i = ui.index;
    const root = document.querySelector(".bounties");
    if (!root) return;
    for (const el of root.querySelectorAll("[data-prints]"))
      el.textContent = short(a.marks[+el.dataset.prints]);
    // The saved result identifies the grade and outcome, not the amount
    // credited after capping a full inventory. Keep actual totals above.
    const last = a.last[i];
    const note = root.querySelector("[data-hunt-note]");
    note.textContent = last
      ? H.titles[Math.abs(last)] + "上次" + (last > 0 ? "达成" : "失手")
      : s.paused
        ? "小队休整中"
        : "本线尚未挑战";
    if (!ui.tab) {
      for (const [n, btn] of root.querySelectorAll(".hunt-cycle button").entries())
        btn.classList.toggle("next", n === next(s));
      const k = ui.grade,
        activeHere = a.tier[i] === k && i === Frost.route(s);
      const lock = !g.town
        ? "回城后可签约。"
        : s.party < 2
          ? "先在远征界面训练小队至 Lv.2。"
          : !H.canSign(s, i, k)
            ? "先赢得「" + H.titles[k - 1] + "」悬赏。"
            : "";
      const hint = root.querySelector("[data-hunt-lock]");
      hint.classList.toggle("warning", !!lock);
      hint.textContent = lock || (activeHere ? "已签约。离线时继续结算。" : "改变路线或当前契约会重开本场。");
      const sign = root.querySelector('[data-act="huntSign"]');
      sign.disabled = !!lock || activeHere;
      const label = activeHere ? "已签约" : a.tier[i] === k ? "转往此路线" : "签约并出发";
      const caption = sign.disabled ? label : FrostRoadbook.redirect(s, i, label);
      if (sign.innerHTML !== caption) sign.innerHTML = caption;
      for (const [n, btn] of root.querySelectorAll(".hunt-levels button").entries())
        btn.classList.toggle("locked", !H.canSign(s, i, n + 1));
      return;
    }
    root.querySelector("[data-hunt-wins]").textContent =
      "狩猎 " + a.wins[i] + " 胜 / " + a.attempts[i] + " 战";
    root.querySelector("[data-hunt-best]").textContent =
      "最高胜阶　" + (a.best[i] ? H.titles[a.best[i]] : "—");
    const q = H.quote(s, i);
    if (!q) return;
    const gate = root.querySelector("[data-hunt-need]");
    gate.classList.toggle("warning", a.best[i] < q.need);
    gate.textContent = "需要胜阶　" + H.titles[q.need] + (a.best[i] >= q.need ? " ✓" : "");
    const costs = [
      [H.beasts[i].mark, a.marks[i], q.marks],
      [C.names[i], s.company.loot[i], q.ore],
      ["魂核", s.stock[3], q.cores],
    ];
    for (const el of root.querySelectorAll("[data-hunt-price]")) {
      const [label, n, need] = costs[+el.dataset.huntPrice];
      el.textContent = label + " " + short(n) + " / " + need;
      el.classList.toggle("warning", n < need);
    }
    const btn = root.querySelector('[data-act^="huntQuote:"],[data-act^="huntTrain:"]');
    if (btn) btn.disabled = !q.can || !g.town;
  }
  function frame(ui, now, feedback) {
    const c = document.getElementById("huntStage");
    if (!ui.preview || !c) return;
    if (ui.playing) ui.age = (ui.age + Math.min(133, Math.max(0, now - ui.clock)) / 8470) % 1;
    ui.clock = now;
    if (ui.preview.tick === ui.age && !ui.playing && c.dataset.route) return;
    ui.preview.tick = ui.age;
    Expedition(c, ui.preview, false, null, feedback);
    const scrub = document.getElementById("huntScrub");
    scrub.value = String(Math.floor(ui.age * 1000));
    if (!scrub.oninput)
      scrub.oninput = () => {
        ui.playing = false;
        ui.age = Number(scrub.value) * 0.001;
        document.querySelector('[data-act="huntPause"]').textContent = "播放";
      };
  }
  function act(g, ui, cmd, n, h) {
    const { s } = g,
      a = s.quarry,
      i = ui.index,
      k = ui.grade;
    switch (cmd) {
      case "huntRoad":
        if (H.beasts[n]) select(s, ui, n);
        break;
      case "huntMode":
        ui.tab = n === 1 ? 1 : 0;
        ui.order = -1;
        break;
      case "huntLevel":
        if (H.titles[n] && n) ui.grade = n;
        ui.age = 0.126;
        break;
      case "huntShow":
        if (Number.isInteger(n) && n >= 0 && n < H.cycle) ui.sample = n;
        ui.age = 0.107;
        ui.playing = true;
        break;
      case "huntPause":
        ui.playing = !ui.playing;
        break;
      case "huntReplay":
        ui.playing = true;
        ui.age = 0;
        break;
      case "huntSign": {
        if (!g.town || !H.canSign(s, i, k)) return false;
        const stopped = FrostRoadbook.disrupts(s, i);
        if (a.tier[i] !== k && !H.sign(g, i, k)) return false;
        if (Frost.route(s) !== i) g.setRoute(i);
        h.say(
          (stopped ? "路书已停 · " : "") +
            (s.paused ? "契约已签，小队休整中" : "已签约 · " + H.beasts[i].name),
        );
        h.chime();
        return true;
      }
      case "huntStop":
        if (!H.sign(g, i, 0)) return false;
        h.say("已恢复普通远征");
        return true;
      case "huntQuote":
        if (n === a.rank[i] && g.town && H.quote(s, i)?.can) ui.order = n;
        break;
      case "huntCancel":
        ui.order = -1;
        break;
      case "huntTrain":
        if (ui.order !== n || !H.train(g, i, n)) return false;
        ui.order = -1;
        h.chime();
        if (a.active === i) g.recall();
        h.say(H.beasts[i].name + " Lv." + a.rank[i]);
        return true;
      case "huntAuto":
        if (a.active !== i || g.result) return false;
        a.auto = !a.auto;
        if (g.pet) {
          g.pet.auto = a.auto;
          g.pet.intent = 0;
          g.pet.order = null;
        }
        h.say(a.auto ? "战兽会在你命中后出击" : "战兽改为手动出击");
        return true;
      case "huntEquip":
        if (!H.equip(g, a.active === i ? -1 : i)) return false;
        g.recall();
        h.say(a.active === -1 ? "战兽返回营地" : H.beasts[i].name + "已出战");
        return true;
    }
    return false;
  }
  function hud(g, button, hot) {
    const p = g.pet;
    button.hidden = g.town || !p;
    if (button.hidden) return;
    const info = H.beasts[p.id],
      ready = !p.craft && p.cd <= 0;
    const mode = g.practice || !p.auto ? "手动" : "协攻";
    const label = info.name + " Lv." + p.rank + " · " + info.ally + "　" + hot(14) + " · " + mode;
    if (button.title !== label) {
      button.title = label;
      button.setAttribute("aria-label", label);
      button.style.setProperty("--hue", info.hue);
      button.querySelector("b").textContent = info.ally;
      Expedition.quarry(button.querySelector("canvas"), p.id, [4, 6, 6, 6][p.id]);
    }
    button.dataset.casts = String(g.tally.beastCasts);
    button.dataset.hits = String(g.tally.beastHits);
    button.dataset.absorbed = String(g.tally.beastGuard);
    button.disabled = !ready;
    button.querySelector("small").textContent = p.shield
      ? "护盾 " + p.shield + " · " + p.expires.toFixed(1) + "秒"
      : p.craft
        ? "出击中"
        : ready
          ? mode + " · 就绪"
          : mode + " " + p.cd.toFixed(1) + " 秒";
    button.querySelector("i").style.width = 100 * (1 - p.cd / p.stats.wait) + "%";
  }
  return { state, open, panel, refresh, frame, act, hud };
})();
