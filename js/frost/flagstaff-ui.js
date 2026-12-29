"use strict";
const FrostFlagstaffUI = (() => {
  const S = FrostFlagstaff,
    A = FrostFlagstaffArt;
  const labels = ["台架", "旗面", "战果"];
  const levels = ["石基", "一级", "二级", "三级"];
  const commands = {
    staffFrame: "frame",
    staffBase: "base",
    staffMetal: "metal",
    staffCut: "cut",
    staffDye: "dye",
    staffCrest: "crest",
  };
  const state = () => ({
    draft: S.initial(),
    offer: null,
    undo: [],
    redo: [],
    tab: 0,
    slot: 0,
    mode: -1,
    note: "",
    post: false,
    lens: { angle: 0.159, tilt: 0.212, zoom: 1, offset: 0, time: 0.356 },
  });
  function open(s, u) {
    Object.assign(u, state(), { draft: S.design(s) });
  }
  const css = (n) => "#" + n.toString(16).padStart(6, "0");
  const selected = (b) => ' aria-pressed="' + b + '"';
  const disabled = (b) => (b ? " disabled" : "");
  const button = (action, caption, pressed, locked = false, extra = "") =>
    '<button data-act="' +
    action +
    '"' +
    (pressed == null ? "" : selected(pressed)) +
    disabled(locked) +
    extra +
    ">" +
    caption +
    "</button>";
  const icon = (path) =>
    '<svg viewBox="0 0 48 48" stroke="currentColor" stroke-width="1.8" fill="none" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    path +
    '"/></svg>';
  const frames = [
    "M5 44H43M11 40H37M17 40L14 25L6 19L3 10M14 25L13 16L8 10L8 4M13 16L17 10L17 6M7 20L3 18M31 40L34 25L42 19L45 10M34 25L35 16L40 10L40 4M35 16L31 10L31 6M41 20L45 18M24 4V40M19 22L24 16L29 22L24 29Z",
    "M4 44H44M10 40L6 32H42L38 40ZM24 3V32M10 11H38M13 12Q12 22 5 28H21V12M35 12Q36 22 43 28H27V12M25 4L35 6L25 8",
    "M4 44H44M9 40V19L5 15L9 8L13 15L9 19M39 40V19L35 15L39 8L43 15L39 19M12 29Q12 18 24 11Q36 18 36 29M14 40V29Q14 22 24 17Q34 22 34 29V40M15 13L24 4L33 13M22 31L24 25L26 31L24 35Z",
  ];
  const bases = [
    "M6 16L24 8L42 16L24 24ZM6 16V26L24 34L42 26V16M24 24V34M6 31L24 39L42 31M15 20V30M33 20V30",
    "M4 15L21 9L44 18L27 25ZM4 15V24L27 34L44 27V18M27 25V34M10 17L27 11M17 20L34 14M4 28L27 38L44 31",
    "M5 18L24 7L43 18ZM8 23H40M7 38H41M5 43H43M12 23V38M20 23V38M28 23V38M36 23V38",
  ];
  const cuts = ["V31L24 43L8 31", "V43L24 30L8 43", "V43L32 34L24 43L16 34L8 43", "V39H8"];
  const medal = (id) =>
    '<canvas data-seal="' + id + '" width="88" height="88" aria-hidden="true"></canvas>';
  function row(u, title, cmd, art) {
    const k = commands[cmd],
      list = S.styles[k];
    return (
      '<div class="staff-line staff-' +
      k +
      '" role="group" aria-label="' +
      title +
      '"><span>' +
      title +
      '</span><div style="--count:' +
      list.length +
      '">' +
      list
        .map((name, i) => button(cmd + ":" + i, art(i) + "<span>" + name + "</span>", i === u.draft[k]))
        .join("") +
      "</div></div>"
    );
  }
  function construction(u) {
    return (
      row(u, "构架", "staffFrame", (i) => icon(frames[i])) +
      row(u, "台基", "staffBase", (i) => icon(bases[i])) +
      row(u, "饰边", "staffMetal", (i) => '<i class="staff-ring metal-' + i + '"></i>')
    );
  }
  function tailoring(u) {
    return (
      row(u, "裁边", "staffCut", (i) => icon("M5 6H43M8 6H40" + cuts[i] + "ZM16 4V9M32 4V9")) +
      row(
        u,
        "染料",
        "staffDye",
        (i) => '<i class="staff-tint" style="--dye:' + css(S.colors[i]) + '"></i>'
      ) +
      row(u, "纹章", "staffCrest", medal)
    );
  }
  function gallery(s, u) {
    const f = u.draft,
      seen = S.display(s, f),
      assigned = f.exhibits[u.slot];
    const sockets = S.sockets
      .map((name, slot) => {
        const locked = slot >= f.level;
        const caption = locked ? levels[slot + 1] + "开放" : S.trophies[seen[slot]] || "空置";
        return button(
          "staffSlot:" + slot,
          "<b>" + name + "</b><small>" + caption + "</small>",
          slot === u.slot,
          locked
        );
      })
      .join("");
    const collection = S.trophies
      .map((name, i) => {
        const won = S.won(s, i),
          home = seen.indexOf(i);
        const detail = won ? "最佳夺旗 " + s.moot.best[i] + " / 3" : "会猎获胜后解锁";
        const mark = home < 0 ? "" : "<i>" + S.sockets[home] + "</i>";
        const text =
          medal([0, 3, 2][i]) +
          "<b>" +
          name +
          "</b><span>" +
          Frost.zones[i].name +
          "</span>" +
          "<small>" +
          detail +
          "</small>" +
          mark;
        return button("staffPlace:" + i, text, i === assigned, !won);
      })
      .join("");
    return (
      '<div class="staff-gallery"><div role="group" aria-label="展座">' +
      sockets +
      "</div>" +
      '<div role="group" aria-label="战果陈列">' +
      collection +
      "</div>" +
      '<div role="group" aria-label="展座安排">' +
      button("staffPlace:" + S.AUTO, "自动陈列", assigned === S.AUTO) +
      button("staffPlace:" + S.EMPTY, "留空", assigned === S.EMPTY) +
      "</div></div>"
    );
  }
  function editor(s, u) {
    const tier = u.draft.level,
      current = s.flagstaff.level;
    const levelsHTML = [1, 2, 3]
      .map((i) => {
        const status =
          i > current + 1
            ? "预览"
            : i > current
              ? i === 1
                ? "免费"
                : "升级"
              : i === current
                ? "当前"
                : "已建";
        const heading = "<b>" + levels[i] + " · " + S.names[i] + "</b><span>" + status + "</span>";
        return button("staffLevel:" + i, heading, i === tier, i < current);
      })
      .join("");
    const tabs = labels.map((label, i) => button("staffTab:" + i, label, i === u.tab)).join("");
    const content = u.tab === 2 ? gallery(s, u) : u.tab === 1 ? tailoring(u) : construction(u);
    return (
      '<div class="staff-tiers" role="group" aria-label="旗台等级">' +
      levelsHTML +
      "</div>" +
      '<p class="staff-benefit">' +
      S.benefits[tier] +
      "</p>" +
      '<nav class="staff-tabs" aria-label="设计猎旗台">' +
      tabs +
      button("staffStitch", "织旗坊", null, false, ' title="亲手绘制纹样，在广场与三面出战旗上试挂"') +
      "<div>" +
      button(
        "staffUndo",
        "撤销",
        null,
        !u.undo.length,
        ' title="撤销（Ctrl+Z）" aria-keyshortcuts="Control+Z Meta+Z"'
      ) +
      button(
        "staffRedo",
        "重做",
        null,
        !u.redo.length,
        ' title="重做（Ctrl+Y）" aria-keyshortcuts="Control+Y Control+Shift+Z Meta+Shift+Z"'
      ) +
      '</div></nav><section class="staff-options">' +
      content +
      "</section>"
    );
  }
  function meter(label, have, need) {
    return (
      '<span class="' +
      (need && have < need ? "staff-short" : "") +
      '">' +
      label +
      " <b>" +
      have +
      "</b>" +
      (need ? " / " + need : "") +
      "</span>"
    );
  }
  function payment(s, u) {
    const plan = u.draft,
      rank = plan.level;
    const q = (u.offer = S.quote(s, plan));
    const pay = S.cost[rank > s.flagstaff.level ? rank : 0];
    let costs = meter("猎印", s.moot.marks, pay.marks) + meter("帆布", s.pennants.cloth, pay.cloth);
    pay.stock.forEach((n, i) => {
      if (n) costs += meter(Frost.resources[i], s.stock[i], n);
    });
    const next = rank > s.flagstaff.level;
    const original = JSON.stringify(plan) === JSON.stringify(S.design(s));
    const action = !q
      ? "逐级建造"
      : !q.changed
        ? "已保存"
        : !next
          ? "保存设计"
          : !s.flagstaff.level
            ? "免费立旗"
            : "升至" + levels[rank];
    const help = !q
      ? s.flagstaff.level
        ? "先升至二级，再为旗台加冕。"
        : "先免费立旗，后续逐级建造。"
      : !q.changed
        ? "更换台架、旗面或陈列均不消耗材料。"
        : !next
          ? "保存后会替换广场上的设计，可随时免费改造。"
          : rank === 1
            ? "首座旗台无需材料，立旗后随时可以改造。"
            : "会猎获胜得猎印，横版远征带随队令击败首领得帆布。";
    const price = next && rank > 1 ? "持有 / 所需" : "现有";
    return (
      '<div class="staff-cost"><span>' +
      price +
      "</span>" +
      costs +
      "</div>" +
      '<div class="staff-note" role="status">' +
      (u.note || help) +
      "</div>" +
      '<div class="staff-actions">' +
      button("staffBack", u.post ? "返回来信" : "返回会猎") +
      button("staffReset", "还原设计", null, original) +
      button("staffApply", action, null, !q?.changed || !q?.enough, ' class="primary"') +
      "</div>"
    );
  }
  function heading(s, u) {
    const f = u.draft;
    const text =
      u.mode < 0
        ? S.styles.frame[f.frame] + " · " + S.styles.dye[f.dye] + S.styles.crest[f.crest]
        : FrostMoot.standards[u.mode].name + " · " + S.styles.cut[f.cut];
    const status =
      f.level > s.flagstaff.level
        ? levels[f.level] + "预览"
        : S.quote(s, f)?.changed
          ? "尚未保存"
          : "已立于广场";
    return "<strong>" + text + "</strong><small>" + status + "</small>";
  }
  function views(s, u) {
    const line = s.stitch?.on
      ? "织纹已启用 · 纹章显示在下方徽章内"
      : u.mode < 0
        ? "查看旗台或试挂出战旗"
        : "保留裁边与金属，纹章和配色随旗种改变";
    return (
      "<span>" +
      line +
      '</span><div role="group" aria-label="试挂出战旗">' +
      button("staffView:-1", "港城", u.mode < 0) +
      FrostMoot.standards
        .map((a, i) =>
          button(
            "staffView:" + i,
            a.name,
            u.mode === i,
            false,
            ' style="--signal:' + css(S.schools[i]) + '"'
          )
        )
        .join("") +
      "</div>"
    );
  }
  function seals(root) {
    root.querySelectorAll("canvas[data-seal]").forEach((c) => A.seal(c, Number(c.dataset.seal)));
  }
  function page(g, view, u, { title, detailTools }) {
    const s = g.s;
    title(
      "猎旗台",
      '<section class="display-case staff-hall">' +
        '<article class="showpiece">' +
        detailTools.replace("保存装备原图", "保存猎旗台原图") +
        '<div class="staff-heading">' +
        heading(s, u) +
        "</div>" +
        '<canvas id="mannequin" tabindex="0" width="512" height="588" aria-label="猎旗台模型，拖动或方向键旋转，滚轮缩放，双击还原"></canvas>' +
        '<div class="rotate"><button data-act="spin:-1" aria-label="向左旋转">↶</button>' +
        '<span>拖动旋转 · 滚轮缩放</span><button data-act="spin:1" aria-label="向右旋转">↷</button></div>' +
        '<div class="staff-views">' +
        views(s, u) +
        "</div>" +
        "</article>" +
        '<section class="staff-work"><div class="staff-editor">' +
        editor(s, u) +
        "</div>" +
        '<footer class="staff-payment">' +
        payment(s, u) +
        "</footer></section>" +
        "</section>",
      true
    );
    const root = document.querySelector(".staff-hall");
    root.addEventListener("keydown", (e) => {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        e.altKey ||
        !(e.ctrlKey || e.metaKey) ||
        (e.code !== "KeyZ" && e.code !== "KeyY") ||
        root.closest(".inspecting")
      )
        return;
      e.preventDefault();
      const action = e.shiftKey || e.code === "KeyY" ? "staffRedo" : "staffUndo";
      root.querySelector('[data-act="' + action + '"]').click();
    });
    seals(root);
    A.preview(view, root.querySelector("#mannequin"), s, u);
  }
  function refocus(root, action) {
    if (!action?.startsWith("staff")) return;
    const target =
      root.querySelector('[data-act="' + action + '"]:enabled') ||
      root.querySelector('.staff-tabs [aria-pressed="true"]');
    target?.focus({ preventScroll: true });
  }
  // Income can arrive during a design. Keep the current canvas, lens and
  // edit history, refreshing only the bill and its affordability.
  function refresh(s, u) {
    const area = document.querySelector(".staff-payment");
    if (!area) return;
    const action = area.contains(document.activeElement) ? document.activeElement?.dataset.act : null;
    area.innerHTML = payment(s, u);
    refocus(area.parentElement, action);
  }
  function repaint(s, view, u, change) {
    const root = document.querySelector(".staff-hall");
    if (!root) return;
    const action = document.activeElement?.dataset.act;
    root.querySelector(".staff-editor").innerHTML = editor(s, u);
    root.querySelector(".staff-payment").innerHTML = payment(s, u);
    root.querySelector(".staff-heading").innerHTML = heading(s, u);
    root.querySelector(".staff-views").innerHTML = views(s, u);
    seals(root);
    refocus(root, action);
    if (change) view.inspection?.change?.();
  }
  const within = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
  function edit(s, u, cmd, n) {
    const draft = S.copy(u.draft),
      k = commands[cmd];
    if (k) {
      if (!within(n, 0, S.styles[k].length - 1)) return false;
      draft[k] = n;
    } else if (cmd === "staffPlace") {
      if (!S.place(s, draft, u.slot, n)) return false;
    } else if (cmd === "staffLevel") {
      if (!within(n, Math.max(1, s.flagstaff.level), 3)) return false;
      draft.level = n;
      draft.exhibits.fill(S.AUTO, n);
    } else if (cmd === "staffReset") {
      Object.assign(draft, S.design(s));
    } else return false;
    const townOnly = k !== "cut" && k !== "metal";
    if (JSON.stringify(draft) === JSON.stringify(u.draft)) {
      if (!townOnly || u.mode < 0) return false;
      u.mode = -1;
      return true;
    }
    u.undo.push(u.draft);
    if (u.undo.length > 32) u.undo.shift();
    u.redo.length = 0;
    u.draft = draft;
    if (townOnly) u.mode = -1;
    return true;
  }
  function act(g, view, u, cmd, n, actions) {
    if (!g.town || g.result || g.practice || view.stroll || view.build) return;
    const s = g.s;
    let change = true;
    u.note = "";
    if (cmd === "staffBack") return u.post ? actions.show("windpost", "back") : actions.show("moot");
    if (cmd === "staffStitch") return actions.show("stitch");
    if (cmd === "staffApply") {
      if (!S.apply(g, u.draft, u.offer)) return refresh(s, u);
      const upgrade = u.offer.rise;
      u.undo.length = u.redo.length = 0;
      u.mode = -1;
      A.install(view);
      if (actions.save()) {
        actions.chime();
        u.note = upgrade
          ? levels[s.flagstaff.level] + "猎旗台已建成，下一场会猎生效。"
          : "广场上的猎旗台已换装。";
      } else u.note = "旗台已更新，本机未能存档，请导出进度。";
      // Rebuild the stock wallet after paying, keeping the chosen view.
      actions.display();
      document.querySelector('.staff-tabs [aria-pressed="true"]')?.focus({ preventScroll: true });
      return;
    } else if (cmd === "staffUndo" || cmd === "staffRedo") {
      const undo = cmd === "staffUndo",
        from = undo ? u.undo : u.redo;
      if (!from.length) return;
      (undo ? u.redo : u.undo).push(u.draft);
      u.draft = from.pop();
      u.mode = -1;
    } else if (cmd === "staffView") {
      if (!within(n, -1, 2)) return;
      change = u.mode !== n;
      u.mode = n;
    } else if (cmd === "staffTab") {
      if (!within(n, 0, 2)) return;
      u.tab = n;
      change = u.mode !== -1;
      u.mode = -1;
    } else if (cmd === "staffSlot") {
      if (!within(n, 0, u.draft.level - 1)) return;
      u.slot = n;
      change = u.mode !== -1;
      u.mode = -1;
    } else if (!edit(s, u, cmd, n)) return;
    u.slot = Math.min(u.slot, u.draft.level - 1);
    repaint(s, view, u, change);
  }
  return { state, open, page, act, refresh };
})();
