"use strict";
// Take a permanent rubbing from a single bag item, then apply that
// exact roll to a compatible equipped item. Quotes are re-checked by
// FrostEngram against the current item, inventory and archive.
const FrostRubbings = (() => {
  const E = FrostEngram,
    A = FrostArsenal,
    L = FrostLantern;
  const { gearName, statText, power, tiers } = Frost;
  const modes = ["拆解拓印", "铭刻上身", "词缀图册"];
  const signs = [
    "M7 26L24 9L24 5L20 5L5 24M7 15L17 25M4 28L11 21",
    "M16 27L5 16Q-1 3 12 7L16 11L21 7Q32 5 27 16ZM7 16H12L15 12L17 20L20 16H25",
    "M16 6A10 10 0 1 1 15.8 6ZM16 2V9M16 23V30M2 16H9M23 16H30M13 16L16 13L19 16L16 19Z",
    "M13 3L12 13L4 10L11 19L6 26L15 23L20 29L21 20L29 18L21 13L23 6L16 10Z",
    "M3 7L12 16L3 25M11 7L20 16L11 25M19 7L28 16L19 25",
    "M8 8A11 11 0 1 1 5 19M6 3L7 10L14 9M16 8V16L22 20",
    "M16 3L7 16Q3 27 16 29Q29 27 25 16ZM11 19Q10 24 15 24M16 11L13 15",
    "M14 5H18V13H27V19H18V27H14V19H5V13H14ZM7 6H10M22 26H25",
    "M16 3Q8 9 6 20Q5 28 16 28Q27 28 26 20Q24 9 16 3ZM12 20L16 13L20 20L16 24Z",
    "M5 7L16 19L27 7M5 15L16 27L27 15M16 3V11",
    "M16 3L7 7V17L13 27L16 21L19 28L26 18V7ZM14 5L17 13L13 14L17 20",
    "M16 4L20 9V20H12V9ZM7 21H25M16 22V29M12 28H20",
    "M15 3Q17 10 10 15L8 10Q-1 29 16 29Q33 27 23 10L22 17ZM16 18L12 24L16 29L20 24Z",
    "M16 3V29M4 9L28 23M4 23L28 9M11 6L16 10L21 6M11 26L16 22L21 26M5 14L10 12L9 7M23 25L22 20L27 18",
    "M16 4L6 19H15L12 29L27 11H18L23 4Z",
    "M3 16H27M20 9L28 16L20 23M12 3V12M12 20V29M6 5L11 10M6 27L11 22",
    "M9 5L25 6L29 19L21 27L7 25L3 14ZM3 14L16 12L25 6M16 12L21 27",
    "M16 3L27 7V19Q25 25 16 29Q7 25 5 19V7ZM16 8L10 11L11 19L16 24L21 19L22 11Z",
    "M16 3L26 7V19L16 29L6 19V7ZM16 9L12 17Q11 24 16 23Q21 24 20 17Z",
    "M16 3L26 7V19L16 29L6 19V7ZM16 9V22M11 12L21 19M11 19L21 12",
    "M16 3L26 7V19L16 29L6 19V7ZM16 9L12 17H16L15 23L21 14H17L20 9Z",
    "M16 3L28 24H4ZM16 11L20 19H12ZM4 24L1 28M28 24L31 28",
    "M4 7L11 15L16 5L21 15L28 7L24 25H8ZM10 21H22M16 15V18",
    "M5 5Q25 16 5 27L12 16ZM10 16H28M23 11L28 16L23 21",
    "M5 11L10 5H22L27 11L16 27ZM5 11H27M10 5L16 11L22 5M11 11L16 27L21 11",
    "M23 17A10 10 0 1 1 3 17A10 10 0 1 1 23 17ZM9 17L13 13L17 17L13 21ZM15 4A10 10 0 0 1 27 20",
    "M5 25L15 7L20 10L18 16L28 21V25ZM5 13L9 6M7 18L11 11",
    "M7 4H25M7 28H25M9 5Q9 13 16 16Q23 19 23 27M9 27Q9 19 16 16Q23 12 23 5ZM12 10H20",
    "M5 27L12 16L9 8L15 13L23 4L19 15L27 14L15 19L12 26ZM5 13L9 17",
    "M3 24L10 8L17 24ZM12 6L19 21L28 9ZM21 26L27 19L29 26Z",
    "M3 10H19Q29 9 24 5Q21 2 19 6M3 16H24Q30 16 28 12M3 22H17Q24 23 19 28Q15 30 13 26",
    "M3 8L16 11L29 8V24L16 27L3 24ZM16 11V27M8 14L11 15M20 15L24 14M13 3L16 6L19 3",
    "M11 5H21V8H18V13Q32 26 19 28H13Q0 26 14 13V8H11ZM10 20H22",
    "M4 5H9V9H14V5H19V9H24V5H28V26H4ZM17 11L13 18L19 17L14 26",
  ];
  const colors = ["#f4c184", "#8ed9c2", "#b1d2fd", "#cba7ef"];
  const issue = (i) =>
    [12, 13, 14, 15, 2, 3, 4, 5, 6, 8, 9, 10, 11, 27, 31].includes(i)
      ? 2
      : [1, 7, 16, 17, 18, 19, 20, 21, 28, 32].includes(i)
        ? 1
        : [24, 25, 26, 30].includes(i)
          ? 3
          : 0;
  function seal(i) {
    return `<svg class="rw-seal" viewBox="0 0 48 48" fill="none" stroke="currentColor" style="color:${colors[issue(i)]}" stroke-width="1.918" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path stroke-width="1.12" stroke-opacity=".675" fill="#0f2329" d="M24 2L41 9L46 24L41 39L24 46L7 39L2 24L7 9Z"/>
      <circle cx="24" cy="24" r="18.81" opacity=".42" stroke-width=".781"/><path d="${signs[i]}" transform="translate(8,8)"/></svg>`;
  }
  const initial = () => ({ mode: 0, at: -1, slot: 0, index: 0, id: 0, pending: null, focus: false });
  const held = (q) => q.locked || q.kit;
  const reason = (q) => (q.locked ? "已锁定" : q.kit ? "配装保护" : "");
  function choices(g, w) {
    const d = g.s.delve;
    return d.prints.filter((q) => q && E.plan(g, w.slot, w.index, q.id));
  }
  function pickItem(g, w, at) {
    const s = g.s;
    const can = (i) => s.bag[i].imprint?.mods.some((_, j) => !!E.source(g, i, j));
    const rare = s.bag.findIndex((_, i) => can(i));
    w.at = s.bag[at] ? at : rare >= 0 ? rare : s.bag.length ? 0 : -1;
    const mods = s.bag[w.at]?.imprint?.mods || [];
    w.index = Math.max(
      0,
      mods.findIndex((_, i) => !!E.source(g, w.at, i)),
    );
  }
  function dests(g, id) {
    const slot = A.table[id].allowed;
    return slot.flatMap((key) => {
      const item = g.s.equip[key],
        profile = A.profile(item);
      const index = profile.mods.findIndex((p) => p.id === id);
      const at = index >= 0 ? index : Math.min(item.tier, profile.mods.length);
      return E.plan(g, key, at, id) ? [{ key, at }] : [];
    });
  }
  function pickTarget(g, w, slot = -1, id = -1) {
    const s = g.s;
    if (id >= 0) {
      const [next] = dests(g, id);
      if (next) {
        w.slot = next.key;
        w.index = next.at;
        w.id = id;
        return;
      }
    }
    w.slot = s.equip[slot] ? slot : w.slot;
    const item = s.equip[w.slot],
      profile = A.profile(item);
    w.index = Math.min(item.tier, profile.mods.length);
    const list = choices(g, w);
    w.id = list.find((q) => q.id === w.id)?.id ?? list[0]?.id ?? -1;
  }
  function open(g, u, mode = 0, at = -1) {
    u.tab = 3;
    const w = (u.gear = initial());
    w.mode = mode;
    if (mode === 1) pickTarget(g, w, at < 0 ? 0 : at);
    else if (mode === 0) pickItem(g, w, at);
  }
  const compatible = (i) => A.table[i].allowed.map((n) => A.slots[n]).join("、");
  const level = (q) => `<span class="rw-grade">T${q.rank} <i>${q.roll}%</i></span>`;
  function imprint(q, subtitle = "") {
    const name = A.table[q.id].name;
    return `${seal(q.id)}<div><strong>${name}</strong>${level(q)}<small>${A.describe(q)}${subtitle}</small></div>`;
  }
  const gear = (item, s) => `<div class="rw-gear">${FrostArmory.icon(item, s.tide)}<div>
     <b class="t${item.tier}">${gearName(item)}</b><small>${tiers[item.tier]}　·　${statText(item.slot, power(item))}</small>
     <small>${A.slots[item.slot]}　·　词缀 ${A.profile(item).mods.length}/${item.tier + 1}${item.soul ? "　·　铸魂" : ""}</small></div></div>`;
  const heading = (label, num) => `<h3>${label}<span>${num}</span></h3>`;
  function supply(g, w, btn) {
    const s = g.s;
    if (!s.bag.length)
      return `<div class="rw-empty">${seal(24)}<h3>背包中没有装备</h3><p>探索税库或击倒守卫可以获得带词缀的装备。</p>${btn("lnTab:0", "下行航图　›")}${E.known(s) ? btn("rwMode:1", "铭刻已收藏词缀") : ""}</div>`;
    const groups = s.bag.map((item, i) => {
      const available = item.imprint?.mods.filter((_, j) => E.source(g, i, j)).length || 0;
      const text =
        reason(item) ||
        (available ? `可拓 ${available} 条` : !item.imprint?.mods.length ? "无词缀" : "图册已有");
      return btn(
        "rwBag:" + i,
        `${FrostArmory.icon(item, s.tide)}<div><b class="t${item.tier}">${gearName(item)}</b><small>${A.slots[item.slot]}　·　${text}</small></div>`,
        "rw-option" + (w.at === i ? " chosen" : "") + (available ? "" : " pale"),
      );
    });
    return `<div class="rw-col rw-source">${heading("背包装备", s.bag.length + " / " + FrostKits.carry)}<div class="rw-stack" data-rw-list>${groups.join("")}</div></div>`;
  }

  function taking(g, w, { btn }) {
    const s = g.s,
      item = s.bag[w.at],
      left = supply(g, w, btn);
    if (!item) return left;
    const mods = A.profile(item).mods;
    const list = mods
      .map((q, j) => {
        const current = s.delve.prints[q.id];
        const text = !current ? "未收录" : E.better(q, current) ? "可提升" : "已有更优";
        return btn(
          "rwMod:" + j,
          imprint(q) + `<em>${text}</em>`,
          "rw-option" + (w.index === j ? " chosen" : ""),
        );
      })
      .join("");
    const q = mods[w.index];
    const preview = E.source(g, w.at, w.index);
    const reasonText = held(item)
      ? reason(item) + "的装备不能拆解。"
      : !q
        ? "请选择带词缀的装备。"
        : !preview
          ? "这一条没有超过图册中的记录。"
          : s.delve.wax < 1
            ? "需要 1 份灯髓。可在沉城探索后带回。"
            : "";
    const old = s.delve.prints[q?.id];
    return `${left}
       <section class="rw-col">${gear(item, s)}${heading("选择要保存的词缀", "仅一条")}
         <div class="rw-stack">${list || "<p>这件装备没有可拓印的词缀。</p>"}</div>
         <small>相同词缀只收录最强数值。图册中的记录可多次铭刻，不消耗原稿。</small>
       </section>
       <aside class="rw-col rw-bill">
         ${heading("拓印预览", q ? A.table[q.id].name : "")}
         <div class="rw-stack">
            ${
              q
                ? `<div class="rw-big">${imprint(q)}</div>
                    <small>${old ? "原有记录　" + A.describe(old) : "首次拓印"}　·　适用${compatible(q.id)}</small>`
                : ""
            }
            ${preview ? returns(s, preview) : ""}
            ${reasonText ? `<p class="warning">${reasonText}</p>` : '<p class="rw-warn">拆解后原装备消失，未选词缀不能找回。</p>'}
         </div>
         <div class="rw-total">${L.wax} 拓印消耗 <b>灯髓 × 1</b></div>
         ${btn("rwCheck", "核对拆解　›", "primary", !!reasonText)}
       </aside>`;
  }
  function returns(s, p) {
    const stones = p.item.imprint?.stones || [];
    const names = stones.map((id) => A.stones[id][0]);
    const ore = p.item.soul ? FrostHeritage.bySlot[p.item.slot].school : -1;
    const inventory = p.income.map((n, i) => (n ? Frost.resources[i] + " +" + n : "")).filter(Boolean);
    if (names.length) inventory.push("返还符石　" + names.join(" · "));
    if (ore >= 0)
      inventory.push(
        FrostHeritage.ores[ore][0] +
          " +" +
          Math.min(FrostHeritage.value(p.item), 999999999 - s.heritage.ore[ore]),
      );
    return `<div class="rw-back"><b>回收所得</b><small>${inventory.join("　")}</small></div>`;
  }
  function prices(g, p) {
    const line = (name, n, value) =>
      `<span class="${value < n ? "warning" : ""}">${name}<b>${n}</b> / ${value}</span>`;
    return `<div class="rw-cost" aria-label="所需和持有">${line("灯髓", p.wax, g.s.delve.wax)}${p.cost.map((n, i) => (n ? line(Frost.resources[i], n, g.s.stock[i]) : "")).join("")}</div>`;
  }
  function impact(g, p) {
    const copy = g.s.equip.slice();
    copy[p.slot] = p.preview;
    return `<div class="rw-back">${p.old ? `<small class="rw-lost">替换　${A.describe(p.old)}</small>` : ""}<small class="rw-gain">铭刻　${A.describe(p.mod)}</small></div>
             <div class="rw-delta">${FrostLoot.changes(g, copy)}</div>`;
  }
  function worn(g, w, { btn }) {
    const s = g.s,
      d = s.delve,
      item = s.equip[w.slot],
      m = A.profile(item);
    const targets = s.equip
      .map((piece, i) =>
        btn(
          "rwSlot:" + i,
          FrostArmory.icon(piece, s.tide) + `<span>${A.slots[i]}</span>`,
          "rw-part" + (i === w.slot ? " chosen" : ""),
        ),
      )
      .join("");
    const slots = Array.from({ length: Math.min(m.mods.length + 1, item.tier + 1) }, (_, i) =>
      btn(
        "rwAt:" + i,
        `<span>0${i + 1}</span>${m.mods[i] ? A.describe(m.mods[i]) : "空位 · 添加词缀"}<i>${w.index === i ? "◆" : "◇"}</i>`,
        "rw-line" + (w.index === i ? " chosen" : ""),
      ),
    ).join("");
    const candidates = choices(g, w);
    const plan = E.plan(g, w.slot, w.index, w.id);
    const list = candidates
      .map((q) => btn("rwId:" + q.id, imprint(q), "rw-option" + (w.id === q.id ? " chosen" : "")))
      .join("");
    const text = item.locked
      ? "这件装备已经锁定。请先在背包解除锁定。"
      : !E.known(s)
        ? "先从一件闲置装备拓下词缀。"
        : !candidates.length
          ? "此位置没有可用的词缀。相同词缀不能重复，新数值还需高于原有记录。"
          : "";
    return `<section class="rw-col rw-pieces">${heading("选择部位", "身上 12 件")}<div class="rw-parts">${targets}</div>
       <small>铭刻只改选中的词缀。套装、铸魂、符石、外观和强化均保留。</small></section>
      <section class="rw-col">${gear(item, s)}
       ${heading("选择位置", m.mods.length + " / " + (item.tier + 1))}
       <div class="rw-targets">${slots}</div>
       ${heading("可用拓印", candidates.length + " 条")}
       <div class="rw-stack" data-rw-list>${list || `<p>${text}</p>${btn("rwMode:2", "查阅词缀图册　›", "cta")}`}</div>
      </section>
      <aside class="rw-col rw-bill">${heading("铭刻预览", plan ? "整套属性" : "")}
        ${
          plan
            ? `<div class="rw-stack">
         <div class="rw-big">${imprint(plan.mod)}</div>
         ${impact(g, plan)}
         ${item.kit ? '<p class="warning">其他配装也会使用这件改造后的装备。</p>' : ""}
         ${!plan.enough ? '<p class="warning">材料不足，缺少的项目已在下方标出。</p>' : ""}
         </div>
         ${heading("消耗", "需要 / 持有")}${prices(g, plan)}
         ${btn("rwCheck", plan.old ? "核对替换　›" : "核对铭刻　›", "primary", !plan.enough)}`
            : `<div class="rw-neutral">${L.wax}<h3>等待拓印</h3><p>在左侧挑选部位，再选择词缀位置和相容的拓印。</p>${btn("rwMode:0", "前往拆解拓印", "primary")}</div>`
        }
      </aside>`;
  }
  function catalog(g, w, { btn }) {
    const s = g.s,
      d = s.delve;
    const all = A.table
      .map(({ name, id, label }) => {
        const q = d.prints[id];
        return btn(
          "rwRead:" + id,
          `${seal(id)}<div>${name}<small>${q ? A.describe(q) : label}</small></div>`,
          "rw-option" + (id === w.id ? " chosen" : "") + (q ? " owned" : " pale"),
        );
      })
      .join("");
    const i = w.id,
      def = A.table[i],
      q = d.prints[i];
    const source = s.bag.findIndex((p, index) =>
      p.imprint?.mods.some((m, k) => m.id === i && E.source(g, index, k)),
    );
    const piece = s.bag[source];
    const allowed = q && dests(g, i).length > 0;
    const rows = Array.from({ length: 5 }, (_, j) => {
      const base = { id: i, rank: j + 1, roll: 0 };
      return `<li class="${q?.rank === j + 1 ? "rw-picked" : ""}">T${j + 1}<b>${A.quality(base, 0)} – ${A.quality(base, 100)}${def.unit}</b></li>`;
    }).join("");
    return `<section class="rw-col rw-book">
       ${heading("词缀图册", E.known(s) + " / " + A.table.length + "　·　按实际强度收录")}
       <div class="rw-catalog" data-rw-list>${all}</div>
       </section>
       <aside class="rw-col rw-bill">${heading(def.name, q ? "已收录" : "未收录")}
          <div class="rw-stack">
            <div class="rw-big">${q ? imprint(q) : seal(i) + `<div><b>${def.label}</b><small>从带有此词缀的装备拓印</small></div>`}</div>
            <p>可用部位　${compatible(i)}</p>
            <small>每阶数值区间　·　百分位越高越接近上限</small>
            <ul>${rows}</ul>
            ${q && !allowed ? "<small>已装备的相容部位均锁定或已有更强的同类词缀。</small>" : ""}
          </div>
          ${piece ? btn("rwSelect:" + source, "拆解预览　·　" + A.slots[piece.slot] + "　›") : ""}
          ${q ? btn("rwUse:" + i, "前往铭刻　›", "primary", !allowed) : !piece ? btn("lnTab:0", "前往沉城寻宝　›") : ""}
       </aside>`;
  }
  function quote(g, w) {
    return w.mode === 0 ? E.source(g, w.at, w.index) : w.mode === 1 ? E.plan(g, w.slot, w.index, w.id) : null;
  }
  function review(g, w, btn) {
    const p = w.pending;
    const cut = w.mode === 0;
    return `<div class="rw-confirm">
       <section class="rw-col">
         ${heading(cut ? "确认拆解拓印" : "确认铭刻", "不可撤销")}
         ${gear(p.item, g.s)}
         <div class="rw-big">${imprint(p.mod)}</div>
         ${cut ? returns(g.s, p) : impact(g, p) + prices(g, p)}
         <p class="rw-warn">${cut ? `消耗 1 份灯髓并分解这件装备。仅保留「${A.table[p.mod.id].name}」的拓印，其他词缀全部消失。` : p.old ? "将永久替换所选词缀。使用这件装备的配装同时生效。" : "将拓印添入空位，原稿仍保存在图册中。"}</p>
         <div class="pair">${btn("rwBack", "返回修改") + btn("rwCommit", cut ? "确认分解" : "确认铭刻", "primary")}</div>
       </section>
    </div>`;
  }
  function panel(g, u, tools) {
    if (!u.gear) open(g, u, E.known(g.s) && !g.s.bag.length ? 1 : 0);
    const w = u.gear;
    const { btn } = tools;
    if (w.pending) return review(g, w, btn);
    const modesBar = modes
      .map((label, j) => btn("rwMode:" + j, label, j === w.mode ? "chosen" : ""))
      .join("");
    const book = w.mode === 2,
      source = w.mode === 0;
    const body = book ? catalog(g, w, tools) : source ? taking(g, w, tools) : worn(g, w, tools);
    return `<div class="rw-bench">
        <div class="rw-menu">${modesBar}<small>${source ? "拓印会分解原件" : book ? "每种词缀保留一份原稿" : "装备品质决定词缀上限"}　·　已铭刻 ${g.s.delve.etched} 次</small></div>
        <div class="rw-grid ${book ? "library" : source ? "cut" : "worn"}">${body}</div></div>`;
  }
  function act(g, u, cmd, n, tools) {
    const { save, refreshLedger, say, chime, view } = tools;
    const w = u.gear;
    if (!g.town || !w || u.tab !== 3) return;
    if (w.pending) {
      if (cmd === "rwCommit") {
        const p = w.pending;
        const cut = w.mode === 0;
        const accepted = cut ? E.record(g, p) : E.etch(g, p);
        if (accepted) {
          say((cut ? "拓印已入册　·　" : "铭刻完成　·　") + A.describe(p.mod));
          chime();
          if (!cut) view.dress();
          w.mode = 2;
          w.id = p.mod.id;
          save();
        } else say("装备或材料变动，未消耗。请重新核对。");
      } else if (cmd !== "rwBack") return;
      w.pending = null;
    } else if (cmd === "rwCheck") {
      const p = quote(g, w);
      if (!p || g.s.delve.wax < p.wax || p.enough === false) return say("材料不足或该词缀已变化");
      w.pending = p;
    } else if (cmd === "rwMode" && modes[n]) open(g, u, n);
    else if (cmd === "rwRead" && A.table[n]) w.id = n;
    else if (cmd === "rwId" && g.s.delve.prints[n]) w.id = n;
    else if (cmd === "rwUse" && g.s.delve.prints[n]) {
      w.mode = 1;
      pickTarget(g, w, -1, n);
    } else if (cmd === "rwSelect" && g.s.bag[n]) {
      w.mode = 0;
      pickItem(g, w, n);
      w.index = Math.max(
        0,
        g.s.bag[n].imprint.mods.findIndex((q) => q.id === w.id),
      );
    } else if (cmd === "rwSlot" && A.slots[n]) pickTarget(g, w, n);
    else if (cmd === "rwBag" && g.s.bag[n]) pickItem(g, w, n);
    else if (cmd === "rwAt") {
      w.index = n;
      const list = choices(g, w);
      w.id = list.find((q) => q.id === w.id)?.id ?? list[0]?.id ?? -1;
    } else if (cmd === "rwMod") w.index = n;
    refreshLedger(true);
    const selected = document.querySelector("[data-rw-list] .chosen");
    if (selected) selected.scrollIntoView({ block: "nearest" });
    if (w.pending) document.querySelector('[data-act="rwBack"]')?.focus({ preventScroll: true });
  }
  return { open, panel, act };
})();
