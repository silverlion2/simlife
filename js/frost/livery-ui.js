"use strict";
// The book shares the actual equipment turntable. Preview state, rollbacks
// and unsaved names live here only. None are part of a campaign or a kit.
const FrostLiveryUI = (() => {
  const L = FrostLivery,
    A = FrostArsenal;
  const symbols = ["Ⅰ", "Ⅱ", "Ⅲ"];
  const channels = [
    ["dye", "主材", 1],
    ["edge", "镶边", 2],
    ["cloth", "织物", 4],
    ["gem", "宝石", 3],
  ];
  const color = (n) => "#" + n.toString(16).padStart(6, "0");
  const active = (on) => (on ? "active" : "");
  const marks = (id) =>
    id
      ? `<svg aria-hidden="true" viewBox="0 0 32 32"><path d="${L.borders[id][1]}" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"/></svg>`
      : '<svg aria-hidden="true" viewBox="0 0 32 32"><path d="M5 16L16 4L27 16L16 28ZM11 16L16 10L21 16L16 22Z" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
  const option = (cmd, caption, on, tip = "", blocked = false, cls = "") =>
    `<button data-act="${cmd}" class="${cls} ${active(on)}" aria-pressed="${on}" ${tip ? `title="${tip}" aria-label="${tip}"` : ""} ${blocked ? "disabled" : ""}>${caption}</button>`;
  const tabard = `<svg aria-hidden="true" viewBox="0 0 32 32">
    <path d="M4 7L12 3L16 9L20 3L28 7L31 15L25 17L23 13L25 26L16 30L7 26L9 13L7 17L1 15Z" fill="#193d47" stroke="#ebc889" stroke-width="1.3"/>
    <path d="M12 4L16 10L20 4M5 10L10 12L11 23L16 26L21 23L22 12L27 10" fill="none" stroke="#ba9f76"/>
    <path d="M16 11L20 16L16 23L12 16Z" fill="#83efe9" stroke="#e4ca86"/><path d="M16 13V21L18.5 16Z" fill="#196676"/>
    </svg>`;
  function entry(s, btn, portrait = "") {
    const worn = L.active(s);
    const tag = worn ? (worn.name.length > 6 ? worn.name : `常驻 · ${worn.name}`) : "换装保留外观";
    return `<div class="lv-shelf">${btn("dressOpen", tabard + "造型册<small>" + tag + "</small><b>›</b>", "lv-open")}${FrostLoom.entry(s, btn)}${portrait}</div>`;
  }
  function compare(state) {
    return option(
      "dressOriginal",
      state.original ? "实装 · 恢复造型" : "常驻 · 对照实装",
      !!state.original,
      "仅切换预览，已保存的造型不变",
      false,
      "lv-compare",
    );
  }
  function gift(g) {
    const id = L.first(g);
    if (id < 0) return "";
    const recipe = L.recipes[id],
      tint = L.palette[recipe.tones[0]];
    return `<small class="lv-gift" style="--thread:${color(tint[2])}">${marks(id + 1)}首通解锁 · ${recipe.name}色稿与${FrostLikeness.labels.paint[id]}战妆　行装 › 穿戴中</small>`;
  }
  function start(s, u, n) {
    const saved = L.page(s, n);
    const body = L.active(s);
    // An unused page starts from the currently visible outfit for variants.
    const paper =
      saved || (body ? { ...body, name: body.name.slice(0, 8) + " 副" } : L.actual(s, "霜港行装"));
    Object.assign(u, {
      at: n,
      prior: saved,
      initial: L.clone(paper),
      draft: L.clone(paper),
      ask: null,
      undo: [],
      redo: [],
      raw: false,
      locked: -1,
      whole: false,
    });
  }
  function open(s, slot) {
    const u = { slot, focus: false, angle: null };
    const first = L.index(s);
    start(s, u, first < 0 ? 0 : first);
    return u;
  }
  const changed = (u) => !L.same(u.initial, u.draft);
  const hidden = (u) => u.raw || u.locked >= 0;
  const lockedLabel = (id) => "首通" + Frost.zones[L.recipes[id].zone].name + "后解锁";
  const banner = (u) =>
    u.raw
      ? "实装对照"
      : u.locked >= 0
        ? "色稿预览 · " + L.recipes[u.locked].name
        : u.focus
          ? "部位特写 · " + A.slots[u.slot]
          : "全身试穿 · " + A.slots[u.slot];
  function folios(s, u, btn, town) {
    const pages = symbols
      .map((mark, i) => {
        const saved = L.page(s, i);
        const text = saved ? saved.name : "＋ 新页";
        const name = `${mark}　${text}${L.index(s) === i ? " · 常驻" : ""}`;
        const lead =
          L.index(s) === i
            ? '<i aria-hidden="true">◆</i>'
            : `<span class="lv-page-mark" aria-hidden="true">${mark}</span>`;
        return option("dressPage:" + i, lead + "<b>" + text + "</b>", u.at === i, name, false, "lv-page");
      })
      .join("");
    return `<div class="lv-pages" role="group" aria-label="我的造型">${pages}${btn("dressOff", "停用常驻", "", !town || L.index(s) < 0)}</div>`;
  }
  function recipes(s, u) {
    const pieces = L.recipes
      .map((r, i) => {
        const locked = !L.unlocked(s, i),
          ink = L.palette[r.tones[0]];
        const on = u.locked >= 0 ? u.locked === i : L.same({ ...u.draft, name: r.name }, L.sample(i));
        const help = locked ? lockedLabel(i) + "，点击预览" : r.name + " · 载入整套造型";
        const icon = `<i style="--fabric:${color(ink[4])};--gilt:${color(ink[2])};--vat:${color(ink[1])}">${marks(i + 1)}</i>`;
        return option(
          "dressRecipe:" + i,
          icon + `<span>${r.name}</span>`,
          on,
          help,
          false,
          locked ? "lv-shut" : "",
        );
      })
      .join("");
    return `<div class="lv-samples" role="group" aria-label="整套色稿">${pieces}</div>`;
  }
  function shapes(g, u, p, look, btn) {
    const i = u.slot,
      source = g.s.equip[i];
    const cut = L.pair(i)
      ? `<small>随实物 · ${A.names[i][A.profile(source).skin]}　${i ? "盾形与防御角度由实物决定" : "武器类型、攻击动作和射程由实物决定"}</small>`
      : [-1, ...A.names[i].keys()]
          .map((n) => option("dressCut:" + n, n < 0 ? "随实物" : A.names[i][n], n === p.skin, "", hidden(u)))
          .join("");
    const finish = A.surface(i)
      .map(([name, tooltip], n) =>
        option("dressFinish:" + n, "<i></i>" + name, p.polish === n, name + " · " + tooltip, hidden(u)),
      )
      .join("");
    const follow = !look.parts[i];
    return `<div class="lv-section">
      <header><b>${A.slots[i]}</b><small>点击左侧装备切换部位</small>
        ${btn("dressCapture", "取整身实装", "", hidden(u))}
        ${option("dressFollow", follow ? "本件随实物" : "本件固定", follow, follow ? "改为固定当前外观" : "换装时本件跟随新装备，跳过全身调色", hidden(u))}
      </header>
      <div class="lv-line lv-shapes"><label>外形</label>${cut}</div>
      <div class="lv-line lv-polish${i === 8 ? " lv-weave" : ""}"><label>${i === 8 ? "织法" : "工艺"}</label>${finish}</div>
    </div>`;
  }
  function colors(s, u, p, look) {
    return channels
      .map(([key, label, stroke], k) => {
        const visible = look.parts.filter(Boolean);
        const mixed = u.whole && visible.some((q) => q[key] !== visible[0][key]);
        const value = u.whole && visible.length ? visible[0][key] : p[key];
        const chips = L.palette
          .map((swatch, n) => {
            const tip = !n && k ? "跟随主材" : swatch[0];
            const locked = !L.pigment(s, n);
            const caption = locked ? tip + " · " + lockedLabel(n - L.dyes + 2) : label + " · " + tip;
            const paint = color(swatch[stroke]);
            const labelText = !n && k ? "随" : "";
            const colorChip = `<i style="--paint:${paint};--shine:${color(swatch[2])}">${labelText}</i>`;
            return option(
              "dressTone:" + (k * 32 + n),
              colorChip,
              !mixed && value === n,
              caption,
              locked || hidden(u) || (u.whole && !visible.length),
              locked ? "lv-shut" : "",
            );
          })
          .join("");
        const name = mixed ? "混色" : !value && k ? "随色" : L.palette[value][0];
        return `<div role="group" aria-label="${label}" class="lv-line lv-swatches lv-${key}"><label>${label}<small>${name}</small></label>${chips}</div>`;
      })
      .join("");
  }
  function hems(s, u, look) {
    const live = look.parts[8]?.hem || 0;
    return `<div class="lv-line lv-border" role="group" aria-label="披风绣边"><label>绣边</label>${L.borders
      .map(([name], i) => {
        const locked = !L.stitches(s, i);
        return option(
          "dressHem:" + i,
          marks(i) + "<span>" + name + "</span>",
          i === live,
          "披风 · " + name + (locked ? " · " + lockedLabel(i - 1) : ""),
          locked || hidden(u),
          locked ? "lv-shut" : "",
        );
      })
      .join("")}</div>`;
  }
  function guide(g, u, look) {
    if (!g.town) return "副本中仅能试穿，回到霜港可保存造型。";
    if (u.locked >= 0) return lockedLabel(u.locked) + "本套色稿、专属染料与绣边。";
    if (u.raw) return "当前为实装对照，造型草稿保留。";
    if (u.slot === 4 && FrostLikeness.read(g.s).helm === 2)
      return "骑士已隐藏头盔。部位特写可查看头盔，穿戴外观由骑士面貌决定。";
    if (!look.parts.some(Boolean)) return "所有部位均随实物。选一件固定外观，或停用常驻。";
    if (u.slot === 8 && FrostHeraldry.worn(g.s.bastion.device, FrostHeraldry.cloth))
      return "披风已佩戴个人纹章，纹章优先显示。卸下后可见新绣边。";
    if (!look.parts[u.slot]) return "此件跟随实际装备，跳过全身调色。单独编辑可固定外观。";
    if (FrostBastion.prizes.some(([, id], i) => id === u.slot && g.s.bastion.badges & (1 << i)))
      return "此件佩戴战功甲饰。甲饰优先显示，实际奖励不受影响。";
    if (A.profile(g.s.equip[u.slot]).stones.length) return "已镶嵌符石。符石、魂印与战徽保留原有颜色。";
    if (u.whole) return "四行配色作用于所有固定部位。外形与工艺仅改当前部位。";
    return "常驻造型可跨装备、配装保留。属性、战徽与符石均随实物。";
  }
  function controls(g, u, btn) {
    const blocked = !g.town,
      active = L.index(g.s) === u.at;
    if (u.ask)
      return `<div class="lv-confirm">${btn("dressCancel", "取消")}<strong>${u.ask.label}</strong>${btn("dressYes", u.ask.button, "primary")}</div>`;
    if (u.locked >= 0 || u.raw)
      return `<div class="lv-confirm"><strong>${u.raw ? "实装预览" : "预览中　·　" + L.recipes[u.locked].name}</strong>${btn("dressReturn", "返回草稿", "primary")}</div>`;
    return `<div class="lv-save">
      <button data-act="dressUndo" title="撤销 Ctrl + Z" aria-label="撤销" ${!u.undo.length ? "disabled" : ""}>↶</button>
      <button data-act="dressRedo" title="重做 Ctrl + Y" aria-label="重做" ${!u.redo.length ? "disabled" : ""}>↷</button>
      <input id="lv-name" type="text" data-submit="dressSave" maxlength="10" autocomplete="off" spellcheck="false" aria-label="造型名称" placeholder="造型名称" title="1 至 10 个字，可用中英文、数字与间隔符">
      ${btn("dressDelete", "删除", "lv-delete", blocked || !u.prior)}
      ${active ? "" : btn("dressKeep", "只保存", "", blocked || (!!u.prior && !changed(u)))}
      ${btn("dressSave", active ? "保存更改" : u.prior && !changed(u) ? "启用常驻" : "保存并常驻", "primary", blocked || (active && !changed(u)))}
    </div>`;
  }
  function bindName(g, u) {
    const studio = document.querySelector(".lv-studio");
    for (const row of studio.children) row.inert = !!u.ask && !row.classList.contains("lv-confirm");
    const field = document.getElementById("lv-name");
    if (!field) return;
    field.value = u.draft.name;
    field.addEventListener("focus", () => field.select());
    field.addEventListener("input", () => {
      u.draft.name = field.value;
      field.setCustomValidity("");
      const worn = L.index(g.s) === u.at,
        dirty = changed(u);
      const button = document.querySelector('.lv-save [data-act="dressSave"]');
      const keep = document.querySelector('.lv-save [data-act="dressKeep"]');
      if (keep) keep.disabled = !g.town || (!!u.prior && !dirty);
      button.disabled = !g.town || (worn && !dirty);
      if (!worn) button.textContent = u.prior && !dirty ? "启用常驻" : "保存并常驻";
    });
  }
  function tools(g, u, btn) {
    const s = g.s;
    const look = u.locked >= 0 ? L.sample(u.locked) : u.draft;
    const p = look.parts[u.slot] || L.capture(s.equip[u.slot]);
    const locked = L.recipes.filter((_, i) => !L.unlocked(s, i)).length;
    const scope = look.parts.filter(Boolean).length;
    return `<div class="lv-tools">${btn("dressBack", "‹ 穿戴中")}
          <strong>色稿 ${L.recipes.length - locked} / ${L.recipes.length}${locked ? "<small>未解锁也可预览</small>" : ""}</strong>
          ${option("dressReal", u.raw ? "返回草稿" : "对照实装", u.raw)}
          ${btn("spin:4", "转身")}${btn("dressFocus", u.focus ? "查看全身" : "部位特写")}
        </div>
        ${folios(s, u, btn, g.town)}
        ${recipes(s, u)}
        ${shapes(g, u, p, look, btn)}
        <div class="lv-section lv-paint">
          <header><b>调色</b><small>绣边用于披风</small>
            ${option("dressScope:0", "仅此件", !u.whole, "", hidden(u))}${option("dressScope:1", "整套 " + scope + " 件", u.whole, "跟随实物的部位不参与整套调色", hidden(u) || !scope)}
          </header>
          ${colors(s, u, p, look)}
          ${hems(s, u, look)}
        </div>
        <small class="lv-guide" role="status">${guide(g, u, look)}</small>
        ${controls(g, u, btn)}`;
  }
  const signature = (u) => JSON.stringify([u.slot, u.focus, u.locked, u.raw, u.draft.parts]);
  function menu(g, view, state, { title, btn, detailTools, paperdoll }) {
    const s = g.s,
      u = state.livery;
    const look = u.locked >= 0 ? L.sample(u.locked) : u.draft;
    const worn = u.raw ? s.equip.slice() : L.wear(s, s.equip, look);
    const focus = u.focus ? u.slot : -1;
    const crop = view.inspection?.styling === focus ? view.inspection.crop?.() : undefined;
    const angle =
      u.angle ??
      (view.inspection?.styling === focus
        ? view.inspection.angle()
        : u.slot === 8 && !u.focus
          ? Math.PI
          : undefined);
    title(
      "造型册",
      `<div class="display-case armory livery">
      ${paperdoll(s, u.slot, worn, detailTools, banner(u), s.tide, false)}
      <section class="gear-list lv-studio">${tools(g, u, btn)}</section>
    </div>`,
      true,
    );
    bindName(g, u);
    view.preview(
      document.getElementById("mannequin"),
      u.focus ? { part: u.slot } : null,
      worn,
      s.tide,
      angle,
      crop,
    );
    if (view.inspection) view.inspection.styling = focus;
    u.angle = null;
    // Choosing a brush scope or confirming a save does not replace the
    // mesh. Keep the player's current framing and avoid another GPU upload.
    const stamp = signature(u);
    u.refresh = () => {
      const host = document.querySelector(".lv-studio");
      if (!host || stamp !== signature(u) || u.angle !== null) return false;
      host.innerHTML = tools(g, u, btn);
      bindName(g, u);
      return true;
    };
  }
  function remember(u, look) {
    if (!look || L.same(u.draft, look)) return;
    u.undo.push(u.draft);
    if (u.undo.length > 32) u.undo.shift();
    u.redo = [];
    u.draft = look;
    if (!look.parts.some(Boolean)) u.whole = false;
  }
  function selectSlot(u, n) {
    if (!u.focus && (n === 8 || u.slot === 8)) u.angle = n === 8 ? Math.PI : 0;
    u.slot = n;
  }
  function edit(s, u, cmd, n) {
    const slot = u.slot;
    if (cmd === "outfit" && Number.isInteger(n) && s.equip[n]) {
      selectSlot(u, n);
      return true;
    }
    if (cmd === "dressFocus") {
      u.focus = !u.focus;
      return true;
    }
    if (cmd === "dressReal") {
      u.raw = !u.raw;
      return true;
    }
    if (cmd === "dressReturn") {
      u.raw = false;
      u.locked = -1;
      return true;
    }
    if (cmd === "dressRecipe" && Number.isInteger(n) && L.recipes[n]) {
      u.raw = false;
      u.locked = L.unlocked(s, n) ? -1 : n;
      if (u.locked === -1) remember(u, L.sample(n));
      return true;
    }
    if (hidden(u)) return false;
    if (cmd === "dressUndo" || cmd === "dressRedo") {
      const [from, to] = cmd === "dressUndo" ? [u.undo, u.redo] : [u.redo, u.undo];
      if (!from.length) return false;
      to.push(u.draft);
      u.draft = from.pop();
      if (!u.draft.parts.some(Boolean)) u.whole = false;
      return true;
    }
    if (cmd === "dressScope" && (n === 0 || n === 1)) {
      u.whole = n === 1 && u.draft.parts.some(Boolean);
      return true;
    }
    let next;
    if (cmd === "dressCapture") next = L.actual(s, u.draft.name);
    else if (cmd === "dressFollow")
      next = L.paint(s, u.draft, slot, u.draft.parts[slot] ? null : L.capture(s.equip[slot]));
    else if (cmd === "dressCut" && !L.pair(slot)) next = L.paint(s, u.draft, slot, { skin: n });
    else if (cmd === "dressFinish") next = L.paint(s, u.draft, slot, { polish: n });
    else if (cmd === "dressHem" && L.stitches(s, n)) {
      selectSlot(u, 8);
      next = L.paint(s, u.draft, 8, { hem: n });
    } else if (cmd === "dressTone" && Number.isInteger(n)) {
      const key = channels[Math.floor(n / 32)]?.[0];
      if (key) next = L.paint(s, u.draft, u.whole ? -1 : slot, { [key]: n % 32 });
    }
    if (!next) return false;
    remember(u, next);
    return true;
  }
  function confirm(u, cmd, n, label, button) {
    u.ask = { cmd, n, label, button };
  }
  function apply(g, state, u, cmd, n, yes, { say, chime, save }, view) {
    const s = g.s;
    if (cmd === "dressBack" && hidden(u)) return edit(s, u, "dressReturn", n);
    if (cmd === "dressBack" || cmd === "dressPage") {
      if (!yes && changed(u)) {
        confirm(u, cmd, n, "离开后将丢弃本页未保存的修改。", "放弃修改");
        return true;
      }
      if (cmd === "dressBack") {
        state.slot = u.slot;
        state.livery = null;
      } else if (Number.isInteger(n) && n >= 0 && n < L.count) start(s, u, n);
      else return false;
      return true;
    }
    if (!["dressSave", "dressKeep", "dressOff", "dressDelete"].includes(cmd)) return edit(s, u, cmd, n);
    if (!g.town) return false;
    const was = L.active(s);
    if (cmd === "dressOff") {
      if (!L.select(g, -1)) return false;
      say("常驻造型已停用，恢复装备原貌");
    } else {
      if (hidden(u)) return false;
      if (u.prior !== L.page(s, u.at)) {
        say("该页已改动，请重新打开。");
        return false;
      }
      if (cmd === "dressDelete") {
        if (!u.prior) return false;
        if (!yes) {
          confirm(u, cmd, n, "删除「" + u.prior.name + "」？装备将保留。", "确认删除");
          return true;
        }
        if (!L.remove(g, u.at, u.prior)) return false;
        say("已删除造型 · " + u.prior.name);
      } else {
        const wear = cmd === "dressSave";
        if (!wear && L.index(s) === u.at) return false;
        if (!L.nameOK(u.draft.name)) {
          const input = document.getElementById("lv-name");
          input?.setCustomValidity("请输入 1 至 10 个中英文字符或数字。名称首尾不可有空格。");
          input?.reportValidity();
          return false;
        }
        if (!L.validLook(s, u.draft)) {
          say("请选择至少一件要保留的外观。");
          return false;
        }
        if (u.prior && changed(u) && !yes) {
          confirm(u, cmd, n, "覆盖「" + u.prior.name + "」的外观记录？", wear ? "保存并常驻" : "确认保存");
          return true;
        }
        const success =
          u.prior && !changed(u) ? wear && L.select(g, u.at) : L.save(g, u.at, u.draft, wear, u.prior);
        if (!success) return false;
        say((wear ? "已常驻 · " : "已保存 · ") + u.draft.name);
      }
      start(s, u, u.at);
    }
    if (was !== L.active(s)) {
      state.original = false;
      view.dress();
    }
    chime();
    save();
    return true;
  }
  const pageGroups = ".lv-swatches,.lv-pages,.lv-samples,.lv-border,.lv-polish,.lv-shapes";
  // A row of thirteen pigment chips is a single tab stop. Arrow navigation
  // preserves focus when changing a colour rebuilds the model and controls.
  function stops(content) {
    for (const row of content.querySelectorAll(pageGroups)) {
      const list = [...row.querySelectorAll("button:not(:disabled)")];
      const on = list.find((b) => b.classList.contains("active")) || list[0];
      for (const q of list) q.tabIndex = q === on ? 0 : -1;
    }
  }
  function act(g, view, state, tab, cmd, n, env) {
    const { display, content } = env;
    const button = document.activeElement?.dataset?.act;
    const y = content.scrollTop;
    const u = state.livery;
    if (cmd === "dressOriginal") {
      if (u || state.loom || !L.active(g.s) || state.hunt || ![0, 1, 2, 4, 5].includes(tab)) return;
      state.original = !state.original;
    } else if (tab !== 0 || state.loom) return;
    else if (cmd === "dressOpen") state.livery = open(g.s, state.slot);
    else if (!u) return;
    else if (u.ask) {
      if (cmd === "dressYes") {
        const confirmed = u.ask;
        u.ask = null;
        apply(g, state, u, confirmed.cmd, confirmed.n, true, env, view);
      } else if (cmd === "dressCancel" || cmd === "dressBack") u.ask = null;
      else return;
    } else if (!apply(g, state, u, cmd, n, false, env, view)) return;
    if (!state.livery?.refresh?.()) display();
    content.scrollTop = cmd === "dressOpen" || (!state.livery && cmd !== "dressOriginal") ? 0 : y;
    stops(content);
    const aim = state.livery?.ask
      ? "dressCancel"
      : cmd === "dressOriginal"
        ? cmd
        : !state.livery
          ? "dressOpen"
          : cmd === "dressOpen"
            ? "dressPage:" + state.livery.at
            : button;
    const enabled = [...content.querySelectorAll("button:not([disabled])")];
    const target =
      enabled.find((b) => b.dataset.act === aim) ||
      enabled.find((b) => b.dataset.act === "dressPage:" + u?.at);
    target?.focus({ preventScroll: true });
  }
  function key(e, act) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && ["KeyZ", "KeyY"].includes(e.code)) {
      e.preventDefault();
      if (!e.repeat) act(e.code === "KeyY" || e.shiftKey ? "dressRedo" : "dressUndo");
      return true;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    let row = e.target?.closest?.(pageGroups);
    if (!row) return false;
    // Columns refer to the same pigment across all four materials.
    // Moving through them is a preview of the available choices only.
    if (row.matches(".lv-swatches") && ["ArrowUp", "ArrowDown"].includes(e.key)) {
      const rows = [...row.parentElement.querySelectorAll(".lv-swatches")];
      const column = [...row.querySelectorAll("button")].indexOf(e.target);
      const step = e.key === "ArrowUp" ? -1 : 1;
      row = rows[(rows.indexOf(row) + step + rows.length) % rows.length];
      const buttons = [...row.querySelectorAll("button")];
      if (!buttons[column] || buttons[column].disabled) return false;
      e.preventDefault();
      for (const button of buttons) button.tabIndex = -1;
      buttons[column].tabIndex = 0;
      buttons[column].focus();
      return true;
    }
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return false;
    const list = [...row.querySelectorAll("button:not(:disabled)")],
      i = list.indexOf(e.target);
    if (i < 0) return false;
    e.preventDefault();
    const n =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? list.length - 1
          : (i + (e.key === "ArrowRight" ? 1 : -1) + list.length) % list.length;
    for (const button of list) button.tabIndex = -1;
    list[n].tabIndex = 0;
    list[n].focus();
    return true;
  }
  return { open, entry, gift, compare, menu, act, key };
})();
