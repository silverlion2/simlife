"use strict";
// Browser controller for the hunt. Only gameplay in FrostMoot can consume
// a draft or a merchant's offer. The UI merely holds a revocable quotation.
const FrostMootUI = (() => {
  const M = FrostMoot,
    P = FrostPennants,
    S = FrostFlagstaff,
    B = FrostBattleflag;
  const { zones } = Frost;
  const Assay = FrostAssayUI;
  const state = () => ({
    book: null,
    cape: null,
    page: 0,
    partyBack: -1,
    z: 0,
    rank: 1,
    standard: 0,
    hard: false,
    keep: -1,
    art: 0,
    ...Assay.base(),
    rev: 0,
    highlight: 0,
  });
  const chapter = ["第一阵", "第二阵", "首领"];
  const art = (i) =>
    `<i aria-hidden="true" class="mh-icon" style="--ix:${((i % 4) * 100) / 3}%;--iy:${(Math.floor(i / 4) * 100) / 3}%"></i>`;
  const tint = (i) => `style="--tone:${M.colors[i]}"`;
  const keycap = (k) => `<kbd>${k}</kbd>`;
  const lock = (b) => (b ? " disabled" : "");
  const on = (b) => `aria-pressed="${b}"`;
  const pin = (i, s) => `<b ${tint(i)} class="mh-tint">${s}</b>`;
  const num = (n) => (n > 99999 ? (n / 1e4).toFixed(1) + "万" : String(Math.round(n)));
  const known = (s) => M.arts.filter((a) => M.has(s, a.id)).length;
  const flag = (i, good) => `<i class="mh-vane${good ? " is-lit" : ""}" ${tint(i)} aria-hidden="true"></i>`;
  const banner = (s, z) =>
    M.standards
      .map(
        ({ name }, i) =>
          `<span title="${name}${s.moot.colors[z] & (1 << i) ? "旗已获胜" : "旗尚未获胜"}">${flag(i, s.moot.colors[z] & (1 << i))}</span>`
      )
      .join("");
  const badge = (m, extra = -1) =>
    M.resonance(m, extra)
      .map((i) => pin(i, M.bonds[i].name))
      .join("　");
  const joint = (i) =>
    `<span class="mh-bond" ${tint(i)}><b>${M.bonds[i].name}</b>${M.bonds[i].info}</span>`;
  const amount = (n, what) => `<span class="mh-${what}">${n}</span>`;
  const hall = (s) =>
    `<button data-act="flagstaff" class="mh-staff">猎旗台　${s.flagstaff.level ? "阶 " + s.flagstaff.level : "免费立旗"} ›</button>`;
  const kit = (s) =>
    `<div class="mh-stock" aria-label="会猎库存">${art(3)}猎印 <b>${amount(s.moot.marks, "marks")}</b>　帆布 <b>${amount(s.pennants.cloth, "cloth")}</b></div>`;
  const current = (u) => ({ standard: u.standard, learned: u.keep < 0 ? [] : [u.keep] });
  const allies = (i) => (i < 0 ? "取帆布，常驻令支援每阵首掷" : P.names[i] + " · 每阵首次落旗" + M.aid[i]);
  const marketHint = "每次胜利刷新三件套装部件，三选一。夺满三面旗，必有一件传说。";
  function open(g, u, page) {
    const s = g.s;
    if (u.book !== s.moot) {
      Object.assign(u, state(), { book: s.moot });
      for (let i = 1; i <= 2; i++) if (g.accessible(i, 1) && !s.moot.wins[i] && s.moot.wins[i - 1]) u.z = i;
    }
    if (!g.accessible(u.z, u.rank)) {
      u.rank = 1;
      if (!g.accessible(u.z, 1)) u.z = 0;
    }
    if (!s.moot.wins[u.z]) u.hard = false;
    if (s.flagstaff.level < 3 || !M.has(s, u.keep)) u.keep = -1;
    u.page = [1, 2].includes(page) ? page : 0;
    Assay.shelf(s, u);
    if (u.page === 1 && u.keep >= 0) u.art = u.keep;
  }
  function head(s, u) {
    const tab = (i, title) => `<button data-act="mhTab:${i}" ${on(u.page === i)}>${title}</button>`;
    return `<div class="mh-nav"><nav aria-label="会猎手册">${tab(0, "出发")}${tab(1, "猎谱 <span>" + known(s) + "/12</span>")}${tab(2, "猎市" + (s.moot.market || s.moot.reserve ? " <i>◆</i>" : ""))}</nav>
      <button data-act="gale" class="mh-cape" title="三地会猎各胜一次，解锁吞帆鳐决战">沉帆海岬　${FrostGale.unlocked(s) ? "›" : s.moot.wins.filter(Boolean).length + "/3"}</button>${FrostTourUI.door(s)}${FrostCourierUI.door}${kit(s)}${hall(s)}</div>`;
  }
  function lobby(g, u, hot) {
    const s = g.s,
      b = s.moot,
      { z, rank: r, standard: q, hard, keep } = u;
    const zone = zones[z],
      w = b.wins[z],
      gear = M.standards[q],
      ally = P.order(s);
    const step = (d, off) =>
      `<button data-act="mhStep:${d}" aria-label="${d > 0 ? "增加" : "降低"}会猎难度"${lock(off)}>${d > 0 ? "＋" : "−"}</button>`;
    const path = zones
      .slice(0, 3)
      .map((a, i) => {
        const active = g.accessible(i, 1);
        return `<button data-act="mhZone:${i}" ${on(z === i)} ${lock(!active)} title="${active ? "已胜 " + b.wins[i] + " 场" : "先通关" + zones[i - 1].name}">
     ${active ? "" : '<i class="mh-lock" aria-hidden="true"></i>'}${a.name}</button>`;
      })
      .join("");
    const marked = FrostGale.knitted(s, q),
      unlock = !!(s.gale.colors & (1 << q)),
      stitch = FrostGale.laces[q];
    const choices = M.standards
      .map(
        (v, i) => `<button data-act="mhFlag:${i}" ${on(q === i)} ${tint(i)}>
     ${art(i)}<span><strong>${v.name}旗</strong>${keycap(i + 1)}
     <small>${v.act}　·　${FrostGale.knitted(s, i) ? FrostGale.laces[i].act : v.recall}</small></span>
   </button>`
      )
      .join("");
    const boon =
      keep < 0
        ? s.flagstaff.level === 3
          ? "带入猎技"
          : s.flagstaff.level
            ? "猎技 · 换牌 × " + S.rerolls(s)
            : "立旗可换猎技"
        : "带入" + M.arts[keep].name + "　" + badge(current(u));
    const reward = hard
      ? "引怪进圈，撤出后火圈伤敌约三倍。胜利多 1 猎印，夺两旗即有传说。"
      : "通关得 1 猎印，每夺一旗再加 1 枚。2 猎印和 1 帆布可换稀有装备。";
    return `<div class="mh-ready">
      <section class="mh-scene" style="--iy:${0.12 + z * 49.88}%">
        <nav aria-label="选择猎场">${path}</nav>
        <div class="mh-region">
         <small>推荐 Lv.${zone.lv + r - 1}　·　首领生命 ${num(FrostArena.profile(z, r, true).hp[2])}　${banner(s, z)}</small>
         <h2>${zone.boss}</h2>
         <p>${FrostStreamer.briefs[z][0]}</p>
        </div>
        <div class="mh-route">
          <div class="mh-step">${step(-1, r === 1)}<b>第 ${r} 阶</b>${step(1, !g.accessible(z, r + 1))}</div>
          <button class="mh-risk" data-act="mhHard" ${on(hard)} ${lock(!w)} title="${w ? "避开脚下的火圈，引敌入圈。" : "本地会猎获胜一次解锁"}">${w ? (hard ? "险猎 · 已开" : "开启险猎") : "首胜开险猎"}</button>
          <span>${reward}</span>
        </div>
      </section>
      <div class="mh-arm"><h2>选择战旗</h2><span ${tint(q)}>${keycap(hot(9))} 点按投掷，长按瞄准，再按收旗　${pin(q, marked ? stitch.info : gear.hint)}</span>${unlock ? `<button data-act="mhLace" ${on(marked)}>风纹　${marked ? stitch.name : "未启用"}</button>` : ""}</div>
      <div class="mh-flags" role="group" aria-label="选择战旗">${choices}</div>
      <div class="mh-send">
        <div>
          <button data-act="pennants">随队令　<span>${allies(ally)}</span> ›</button>
          <button data-act="${s.flagstaff.level ? "mhTab:1" : "flagstaff"}">${boon} ›</button>
        </div>
        <button class="mh-go mh-default" data-act="mhStart">${hard ? "险猎" : "会猎"}出发　${keycap("Enter")}　›</button>
        ${b.market ? '<button class="mh-warn" data-act="mhTab:2">新货未兑换，胜利会换货。去猎市留货 ›</button>' : ""}
      </div>
     </div>`;
  }
  function journal(g, u) {
    const s = g.s,
      b = s.moot,
      a = M.arts[u.art],
      ready = s.flagstaff.level === 3;
    const bound = u.keep === a.id,
      earned = M.has(s, a.id);
    const potential = { standard: u.standard, learned: [a.id] };
    const cells = M.arts
      .map(
        (
          v
        ) => `<button data-act="mhStudy:${v.id}" ${on(v.id === a.id)} ${tint(v.school)} class="${M.has(s, v.id) ? "mh-found" : ""}" title="${v.when} · ${v.info}">
     ${art(4 + v.id)}<span>${v.name}<small>${u.keep === v.id ? "已带入" : M.has(s, v.id) ? v.when : "待收录"}</small></span></button>`
      )
      .join("");
    const results = zones
      .slice(0, 3)
      .map(
        (zone, z) => `<div>
     <b>${zone.name}</b> ${banner(s, z)}
     <span>胜 ${b.wins[z]} · 最多 ${b.best[z]} 旗</span>
     <span>${b.high[z] ? "第 " + b.high[z] + " 阶" : "尚未通关"}　${b.trials[z] ? "险猎 " + b.trials[z] + " 阶" : "险猎 —"}</span>
   </div>`
      )
      .join("");
    return `<div class="mh-library"><section>
     <h2>十二猎技</h2><small>随战旗闯过三阵，将本次所选猎技收入猎谱。三级猎旗台可自选一技开场。</small>
     <div class="mh-grid" role="group" aria-label="猎技一览">${cells}</div>
     </section>
     <section class="mh-read" ${tint(a.school)} aria-live="polite">
      ${art(a.id + 4)}
      <h2>${a.name}　<small>${M.standards[a.school].name} · ${a.when}触发</small></h2>
      <p>${a.info}</p>
      ${M.resonance(potential).map(joint).join("") || "<small>两枚同色或集齐三色可共鸣，战旗也算一色。</small>"}
      ${ready ? `<button class="mh-go" data-act="mhKeep:${a.id}" ${lock(!earned)}>${bound ? "卸下猎技" : earned ? "开场带入" + a.name : "胜利收录后可带入"}</button>` : `<button data-act="flagstaff">前往猎旗台 · ${s.flagstaff.level}/3　›</button>`}
     </section>
     <div class="mh-recs">${results}</div>
   </div>`;
  }
  function refresh(g, u) {
    const stock = document.querySelector(".mh .mh-cloth");
    if (stock && stock.textContent !== String(g.s.pennants.cloth)) stock.textContent = g.s.pennants.cloth;
    if (u.page === 2) Assay.refresh(g, u);
  }
  function page(g, u, { title, hot, view, detailTools }) {
    title(
      "风旗会猎",
      `<div class="mh">${head(g.s, u)}${u.page === 1 ? journal(g, u) : u.page === 2 ? Assay.markup(g, u, detailTools) : lobby(g, u, hot)}</div>`,
      true
    );
    if (u.page === 2) Assay.render(g, u, view);
  }
  // A draft is a blocking choice with a separate confirmation. It should
  // never consume a movement key-repeat or the tail of a held combo.
  function draft(g, u, { title, hot }) {
    const m = g.moot;
    if (!m?.draft) return;
    if (u.rev !== m.revision) {
      u.rev = m.revision;
      u.highlight = m.standard;
    }
    const prior = M.resonance(m),
      count = M.count(m),
      q = m.standard;
    const options = m.draft
      .map((id, i) => {
        const a = M.arts[id];
        const link = M.resonance(m, id).find((n) => !prior.includes(n));
        return `<button data-act="mhPick:${i}" ${on(i === u.highlight)} ${tint(a.school)}>
       <span class="mh-cut">${art(id + 4)}${keycap(i + 1)}${M.has(g.s, id) ? "" : "<span>未收录</span>"}</span>
       <span class="mh-copy"><strong>${a.name}<i>${a.when}</i></strong>
       <small>${a.info}</small>
       ${link !== undefined ? joint(link) : `<span class="mh-tint">${M.standards[i].name}系　·　${prior.includes(i) ? "已共鸣" : "添一色"}</span>`}
       </span>
      </button>`;
      })
      .join("");
    const before = [
      pin(q, M.standards[q].name + "旗"),
      ...m.learned.map((id) => pin(M.arts[id].school, M.arts[id].name)),
    ].join("　＋　");
    const next = chapter[g.wave];
    const selected = m.draft[u.highlight];
    title(
      "阵间择技　·　" + g.wave + "/2",
      `<div class="mh-draft">
     <div class="mh-brief"><b>${before}</b><span>夺旗 ${count}/3　·　${m.rival ? FrostRivalUI.split(g) : "击败首领，所选猎技收入猎谱"}</span></div>
     <div class="mh-hand" role="group" aria-label="选择一枚猎技">${options}</div>
     <div class="mh-study"><div>两枚同色或集齐三色触发共鸣。战旗也算一色。</div>
      <div>${next}　${FrostStreamer.briefs[m.zone][g.wave]}</div></div>
     <div class="mh-next">
       <button data-act="leave">撤回霜港</button>
       <button data-act="mhDraw" ${lock(!m.redraw)}>${m.redraw ? keycap("R") + " 换一批 × " + m.redraw : g.s.flagstaff.level ? "换牌已用尽" : "立旗后可换牌"}</button>
       <small>疾步就绪　·　魔力 +22</small>
       <button data-act="mhLearn:${selected}" class="mh-go mh-default">习得${M.arts[selected].name}　${keycap("Enter")}　›</button>
     </div>
    </div>`,
      true,
      false
    );
  }
  function field(g, { title, hot }) {
    const m = g.moot,
      q = m.standard,
      c = FrostStreamer.cue(g),
      links = M.resonance(m);
    const brief = FrostStreamer.briefs[m.zone]
      .map(
        (tip, i) => `<li class="${i + 1 === g.wave ? "mh-now" : ""}">
     ${flag(3, m.score[i])}<b>${chapter[i]}${m.score[i] ? " · 已夺" : i + 1 === g.wave ? " · 目前" : i + 1 < g.wave ? " · 已过" : ""}</b>
     <span>${tip}</span></li>`
      )
      .join("");
    const list = m.learned
      .map((id) => {
        const a = M.arts[id];
        return `<div class="mh-skill" ${tint(a.school)}>${art(id + 4)}<div>${pin(a.school, a.name)} · ${a.when}<small>${a.info}</small></div></div>`;
      })
      .join("");
    title(
      "会猎手札　·　" + zones[m.zone].name + "　第 " + m.rank + " 阶",
      `<div class="mh-field">
     <section><h2>${c.done ? "已夺旗" : c.name}　·　${c.tip}</h2>
     <ul>${brief}</ul><small>疾步 ${keycap(hot(4))}　架挡 ${keycap(hot(6))}　每次夺旗重置掷旗冷却，并恢复 12 魔力。清场即可过阵。</small>
     ${FrostTourUI.help(g)}${m.hard ? '<p class="warning">险猎 · 火圈锁定在你脚下，1.36 秒后爆发。引敌入圈后撤出，伤敌约三倍。</p>' : ""}
     </section>
     <section>
       <div class="mh-skill" ${tint(q)}>${art(q)}<div>${pin(q, M.standards[q].name + "旗")}　${keycap(hot(9))} 掷旗 / 收旗<small>${m.lace ? FrostGale.laces[q].info : M.standards[q].detail}</small></div></div>
       <small>落地后 4.8 秒内再按可主动收旗。${B.trained(g.s) ? "按 C 移向脚下，长按 C 选点。每面旗可移一次，时间不重置。" : "长按瞄准，松开投掷，右键取消。初次飞递后立旗，可用 C 移旗。"}</small>
       ${list || "<p>阵间可选猎技，两枚同色或三色齐聚时触发共鸣，战旗也算一色。</p>"}
       ${links.map(joint).join("")}
     </section>
     <div class="mh-next"><button data-act="leave">撤回霜港</button>${FrostRivalUI.setting(g)}<span>${m.order < 0 ? "未设常驻令" : allies(m.order)}</span>
       <button class="mh-go mh-default" data-act="close">继续会猎　${keycap("M")}</button></div>
    </div>`,
      true
    );
  }
  function leave({ title, btn }) {
    title(
      "撤回霜港？",
      `<p>撤回后本场猎技和夺旗进度清空。击败首领才能收录猎技、获得猎印并刷新猎市。</p><div class="pair">${btn("close", "继续会猎", "primary")}${btn("home", "撤回霜港")}</div>`
    );
  }
  function result(g, { title, btn, prize, hot }) {
    const m = g.moot,
      z = m.zone,
      q = m.standard,
      n = M.count(m),
      r = g.summary;
    const success = g.result === "victory",
      win = success && m.settled;
    const label = m.hard ? "险猎" : "会猎";
    const star = m.first ? "首胜" : m.record ? "新纪录" : "胜利";
    const skill = m.learned
      .map((id) => {
        const a = M.arts[id];
        return `<div class="mh-taken" ${tint(a.school)}>${art(id + 4)}<span>${pin(a.school, a.name)}<small>${m.found & (1 << id) ? "新收录　" : ""}触发 ${m.effects[id]} 次</small></span></div>`;
      })
      .join("");
    const fair = win && (n === 3 || (m.hard && n >= 2));
    const headland = win && m.first && FrostGale.unlocked(g.s);
    const reply = win && !headland && M.stamp(g.s);
    const short = win && g.s.moot.marks < 2;
    const needCrew = win && !g.s.pennants.cloth && P.order(g.s) < 0;
    const bargain = win && !short && g.s.pennants.cloth > 0 && g.s.bag.length < 36;
    const missing = m.score.findIndex((v) => !v);
    const guidance = headland
      ? "三地已平，解锁沉帆海岬。备好猎技，迎战吞帆鳐。"
      : reply
        ? "制帆所有信等你回。" +
          (g.s.moot.letters === 0
            ? "领到猎印就够换第一件稀有装备。"
            : g.s.moot.letters === 1
              ? "可领 2 猎印和 2 帆布。"
              : "移铸从此免收额外帆布。")
        : short && missing >= 0
          ? "可先在猎市留货，攒够 2 猎印和 1 帆布再换。" +
            chapter[missing] +
            "夺旗　" +
            FrostStreamer.briefs[z][missing]
          : needCrew
            ? "下达随队令后，横版队伍每击败一名首领带回 1 帆布。"
            : !m.casts
              ? "按 " + hot(9) + " 掷旗，清场前再按一次收旗。" + M.standards[q].hint
              : !m.recalls
                ? "战旗落地后 4.8 秒内主动收旗。" + M.standards[q].hint
                : !win && q !== 1
                  ? "可改带霜潮旗，进冰圈收旗恢复生命与魔力。"
                  : !win
                    ? "按 " + hot(6) + " 架挡正面攻击，喝血瓶按 " + hot(5) + "。"
                    : !g.s.flagstaff.level
                      ? "城里的猎旗台可免费立旗，获得一次换牌机会。"
                      : !g.s.pennants.cloth
                        ? "横版队伍带令击败首领会送回帆布。可以先看货，下一次会猎胜利才会换新。"
                        : fair
                          ? "本批猎市有一件传说装备。下次胜利将换新。"
                          : m.first
                            ? "已解锁本地险猎。引怪进火圈，抢到两面旗就有传说。"
                            : marketHint;
    const earnings = `<section class="mh-earned"><h3>${win ? "猎印 +" + m.marks + "　·　魂核 +" + r.core : "会猎未完成"}</h3>
     <p>${win ? (m.replaced ? "猎市已换新" : "猎市已到货") + "　·　金币 +" + r.gold + "　经验 +" + r.xp : "本场未获得猎印，猎谱和猎市保留原样。"}</p>
     ${win ? prize : ""}</section>`;
    title(
      label + " · " + (win ? star : "落败"),
      `<div class="outcome"><div class="combat-spread" tabindex="0" data-scroll role="region" aria-label="会猎记录与战利品">
     <section class="mh-record"><h3>${zones[z].name}　第 ${m.rank} 阶</h3>
      <div class="mh-count">${art(q)}<div>${pin(q, M.standards[q].name + "旗")}　夺旗 ${n}/3　
       ${m.score.map((v) => flag(3, v)).join("")}
       <small>掷旗 ${m.casts}　收旗 ${m.recalls}　援助 ${m.aid}</small></div></div>
      <p>战旗与猎技　伤害 ${num(m.damage)}　治疗 ${num(m.heals)}　吸收 ${num(m.shielded)}</p>
      <div class="mh-skills">${skill}</div>
      ${M.resonance(m).length ? `<p>共鸣　${badge(m)}</p>` : ""}
      ${FrostTourUI.result(g)}${FrostRivalUI.summary(g)}<p>${guidance}</p>
     </section>${earnings}
     </div><div class="post-buttons">${
       m.tour && !m.tour.echo
         ? FrostTourUI.buttons(g, btn)
         : `${btn("home", "返回霜港")}${headland ? btn("mhAfter:4", "沉帆海岬", "primary") : reply ? btn("mhAfter:6", "回信领赏", "primary") : needCrew ? btn("mhAfter:5", "下达随队令", "primary") : btn("mhAfter:0", "重新配旗")}${btn("retry", short ? "再战夺旗" : "原阵再战", !win || (short && !needCrew && !headland && !reply) ? "primary" : "")}
     ${win ? btn("mhAfter:2", fair ? "猎市 · 传说" : "查看猎市", bargain && !headland && !reply ? "primary" : "") : btn("mhAfter:3", "猎旗台")}`
     }</div></div>`,
      true,
      false
    );
  }
  // Do not rebuild the HUD at simulation frequency. Only values that cross
  // a visible timing boundary change. Keep the cast button usable by mouse.
  function hud(g, view, host, hot) {
    const m = g.moot,
      f = m?.field;
    const off = !f || !!g.result || view.frozen || !!m.draft;
    if (host.hidden !== off) host.hidden = off;
    if (off) return;
    FrostRivalUI.hud(g, host);
    FrostTourUI.hud(g, host);
    const b = f.flag,
      c = g.gale ? FrostGale.cue(g) : FrostStreamer.cue(g),
      q = m.standard;
    const moving = !!b?.wing && b.flying;
    const transfer = view.flagAim?.wing && view.flagAim.show;
    const aiming = !transfer && view.flagAim?.show;
    const live = B.trained(g.s) && b && !b.wing;
    const lift = moving
      ? "信隼运送中"
      : !live
        ? ""
        : transfer
          ? view.flagAim.valid
            ? "松开落旗"
            : "请换落点"
          : b.flying || b.age < 0.185
            ? "立稳后可移旗"
            : B.liftOpen(g, b)
              ? "信隼移旗"
              : "来不及移旗";
    const status = aiming
      ? "右键取消"
      : b
        ? b.flying
          ? "飞行中"
          : (B.duration - b.age).toFixed(1) + "s"
        : f.lock > 0
          ? f.lock.toFixed(1) + "s"
          : "就绪";
    const what = moving
      ? "移旗"
      : aiming
        ? "瞄准"
        : b
          ? b.flying
            ? "掷出"
            : m.lace
              ? FrostGale.laces[q].act
              : M.standards[q].recall
          : "掷旗";
    const waiting = b ? b.flying || b.age < 0.185 : f.lock > 0;
    if (host.dataset.school !== String(q)) {
      host.dataset.school = String(q);
      host.style.setProperty("--tone", M.colors[q]);
      host.querySelector(".mh-sigil").innerHTML = art(q);
    }
    const stamp = [
      q,
      !!g.gale,
      aiming,
      lift,
      c.done,
      c.name,
      c.tip,
      M.count(m),
      hot(9),
      status,
      what,
      waiting,
      Math.ceil(f.shell),
      f.flare?.t.toFixed(1),
      f.links.join(""),
      f.first,
      m.order,
    ].join("/");
    if (host.dataset.clock === stamp) return;
    host.dataset.clock = stamp;
    host.querySelector("b").textContent =
      (c.done && !g.gale ? "已夺旗" : c.name) + "　" + M.count(m) + "/3";
    host.querySelector(".mh-cue").textContent = c.tip;
    host.querySelector(".mh-seal").classList.toggle("mh-got", c.done);
    host.querySelector(".mh-bind").textContent = hot(9);
    host.querySelector(".mh-strike").textContent = M.standards[q].name + " · " + what;
    host.querySelector(".mh-clock").textContent = status;
    host.querySelector(".mh-action").setAttribute("aria-disabled", String(waiting));
    const wing = host.querySelector(".mh-lift");
    wing.hidden = !lift;
    if (lift) {
      wing.querySelector("span").textContent = lift;
      wing.setAttribute("aria-disabled", String(!B.liftOpen(g, b)));
    }
    const note = host.querySelector(".mh-note");
    const words = f.flare
      ? "撤离火圈　" + f.flare.t.toFixed(1) + "s"
      : f.shell > 0
        ? "旗盾　" + Math.ceil(f.shell)
        : f.first && m.order >= 0
          ? "首掷 · " + M.aid[m.order]
          : f.links.length
            ? "共鸣 · " + f.links.map((i) => M.bonds[i].name).join(" · ")
            : "";
    note.hidden = !words;
    note.classList.toggle("mh-danger", !!f.flare);
    note.textContent = words;
  }
  function action(g, u, page, cmd, n, { save, show, close, content, display, changeScene, chime, say }) {
    const s = g.s;
    if (page === "result" && g.result && g.moot) {
      const m = g.moot;
      if (cmd === "mhAfter" && [0, 2, 3, 4, 5, 6, 7, 8, 9].includes(n)) {
        g.home();
        changeScene();
        if (n >= 7) return show("mootTour", n - 7);
        return show(
          n === 6 ? "windpost" : n === 5 ? "pennants" : n === 4 ? "gale" : n === 3 ? "flagstaff" : "moot",
          n
        );
      }
      if (cmd === "retry") {
        if (m.tour && !m.tour.echo && g.result === "victory") return;
        const start = FrostRival.retry(g);
        u.rev = 0;
        changeScene();
        if (!start) show("moot");
      }
      return;
    }
    let focus = cmd + (!Number.isNaN(n) ? ":" + n : "");
    const int = (i, max) => Number.isInteger(i) && i >= 0 && i <= max;
    if (page === "mootDraft" && g.moot?.draft) {
      if (cmd === "mhPick" && int(n, 2)) u.highlight = n;
      else if (cmd === "mhDraw") {
        if (!M.reroll(g, u.rev)) return;
      } else if (cmd === "mhLearn" && g.moot.draft[u.highlight] === n) {
        if (!M.choose(g, n, u.rev)) return;
        close();
        say("习得" + M.arts[n].name + "　·　" + chapter[g.wave - 1]);
        return;
      } else return;
      focus = "";
    } else if (page === "moot" && g.town) {
      if (cmd === "mhTab" && int(n, 2)) {
        open(g, u, n);
        focus = ["mhStart", "mhStudy:" + u.art, "mhItem:" + u.item][n];
      } else if (u.page === 0) {
        if (cmd === "mhStart") {
          if (!g.enterMoot(u.z, u.rank, u.standard, u.hard, u.keep)) return;
          u.rev = 0;
          return changeScene();
        }
        if (cmd === "mhLace" && FrostGale.toggle(g, u.standard)) save();
        else if (cmd === "mhFlag" && int(n, 2)) {
          u.standard = n;
          focus = "mhStart";
        } else if (cmd === "mhZone" && int(n, 2) && g.accessible(n, 1)) {
          u.z = n;
          u.rank = Math.min(u.rank, 1 + g.clears(n));
          if (!s.moot.wins[n]) u.hard = false;
        } else if (cmd === "mhHard" && s.moot.wins[u.z]) u.hard = !u.hard;
        else if (cmd === "mhStep" && Math.abs(n) === 1 && g.accessible(u.z, u.rank + n)) u.rank += n;
        else return;
      } else if (u.page === 1) {
        if (cmd === "mhStudy" && int(n, M.arts.length - 1)) u.art = n;
        else if (cmd === "mhKeep" && s.flagstaff.level === 3 && u.art === n && M.has(s, n)) {
          u.keep = u.keep === n ? -1 : n;
          open(g, u, 0);
          focus = "mhStart";
        } else return;
      } else if (u.page === 2) {
        focus = Assay.act(g, u, cmd, n, { save, show, chime, say });
        if (!focus) return;
      } else return;
    } else return;
    display();
    const button = focus && content.querySelector('[data-act="' + focus + '"]:enabled');
    (
      button ||
      content.querySelector(".mh-default:enabled") ||
      content.querySelector('[aria-pressed="true"]')
    )?.focus({ preventScroll: true });
  }
  function key(u, screen, e, act) {
    if (e.altKey || e.metaKey || e.ctrlKey || e.isComposing) return false;
    const k = e.code;
    const pick = /^Digit[123]$/.test(k) ? Number(k[5]) - 1 : -1;
    const d = k === "ArrowLeft" ? -1 : k === "ArrowRight" ? 1 : 0;
    let action = "";
    if (screen === "mootDraft") {
      if (k === "KeyR") action = "mhDraw";
      else if (d || pick !== -1) action = "mhPick:" + (d ? (u.highlight + d + 3) % 3 : pick);
      else if (k === "KeyT" || k === "Escape") action = "leave";
    } else if (screen === "moot") {
      if (u.page === 0) {
        if (d || pick !== -1) action = "mhFlag:" + (d ? (u.standard + d + 3) % 3 : pick);
        if (k === "Equal" || k === "NumpadAdd") action = "mhStep:1";
        if (k === "Minus" || k === "NumpadSubtract") action = "mhStep:-1";
        if (k === "KeyP") action = "pennants";
      } else if (u.page === 1) {
        const step = d || (k === "ArrowUp" ? -4 : k === "ArrowDown" ? 4 : 0);
        if (step) action = "mhStudy:" + ((u.art + step + 12) % 12);
      } else action = Assay.key(u, k, d, pick);
      if (!action && k === "Escape" && u.page !== 0) action = "mhTab:0";
    } else return false;
    if (!action && !(e.repeat && ["Enter", "Space", "NumpadEnter"].includes(k))) return false;
    e.preventDefault();
    if (!e.repeat && action) act(action);
    return true;
  }
  return {
    state,
    open,
    page,
    refresh,
    draft,
    field,
    leave,
    result,
    hud,
    action,
    key,
    art,
    tint,
    pin,
    badge,
    joint,
    flag,
    keycap,
    lock,
    on,
    num,
  };
})();
