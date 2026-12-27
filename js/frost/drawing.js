"use strict";
// A drawing is transferable surface work. The desk, drafts and inspection
// angles are transient. Only filing a print or confirming a house saves work.
const FrostDrawing = (() => {
  const A = FrostAtelier;
  const gallery = [
    { name: "暖港", plan: { skin: 0, style: 0, ornament: 1, joinery: [1, 1, 1, 2, 1] } },
    { name: "霜湾", plan: { skin: 1, style: 1, ornament: 3, joinery: [2, 2, 2, 3, 2] } },
    { name: "工匠巷", plan: { skin: 2, style: 2, ornament: 2, joinery: [3, 3, 1, 1, 3] } },
  ];
  const numerals = ["Ⅰ", "Ⅱ", "Ⅲ"];
  const roofs = ["赤陶", "靛蓝", "铜绿", "暮紫"];
  const walls = ["原墙", "白灰", "青石", "赤松"];
  const profiles = ["原顶", "阶顶", "天窗", "机巧"];
  const colors = {
    roof: ["#d3663f", "#4979ae", "#3e9d8a", "#874f77"],
    wall: ["#87664c", "#ede1c2", "#83a1b8", "#ad5739"],
    metal: ["#97724d", "#e0a145", "#bdd7e8", "#58bc9c"],
  };
  // Linework follows the profiles, individual panes and cast badges in
  // Art.joinery. Camera buttons never write into the design history.
  const glyphs = {
    frame: "M3 15 18 3 33 15M7 12v13h22V12M18 4v11M7 15h22M8 24l9-9 11 9M13 11h10",
    tower: "M4 15 12 9 20 15v10H4zM20 25h12V11H21v14M18 11h16L26 2zM25 15h3v4h-3zM9 25v-6h6v6",
    banner: "M4 24V12l10-8 10 8v12H4M14 5v18M7 15v5m13-5v5M30 24V3M29 5h-9l4 3-3 3h8",
    plain: "M5 5h26v18H5zM5 11h16m6 0h4M5 17h25M14 5v6m9 6v6M9 17v6",
    flowers: "M10 16V4h16v12M18 5v9M11 9h14M6 17h24l-2 7H8zM12 17l-5-5m12 5 3-5m2 5 6-5",
    awning: "M6 4h24l4 10H2zM2 14q4 6 8 0 4 6 8 0 4 6 8 0 4 6 8 0M8 17v7h20v-7M12 4l-2 10M18 4v10m6-10 2 10",
    lamps: "M3 5h30M11 5v16l7 4 7-4V5M18 10l3 5-3 4-3-4zM5 6v4m0 9v2m26-15v4m0 9v2M3 11h4v7H3zM29 11h4v7h-4z",
    normal: "M3 22h30M5 19 18 6l13 13M9 15v7m18-7v7M18 7v9M4 15 18 2l14 13",
    steps: "M3 24v-7h5v-5h5V7h4V3h3v4h4v5h5v5h4v7zM6 20h24M15 16v-4h6v4",
    lantern: "M2 23h32M4 19l6-5v-2a8 8 0 0 1 16 0v2l6 5M10 13h16m-8-9v9m0 0-6-6m6 6 6-6",
    gear: "M10 23h18M15 22v-4m6 4v-4M10 11a8 8 0 1 1 16 0 8 8 0 1 1-16 0M18 3v16m-8-8h16m-14-6 12 12m-12 0L24 5M6 24h24",
    pane: "M9 4h18v20H9zM18 4v20M9 11h18m-18 6h18",
    arched: "M7 24V9l4-5 4 5 3-5 3 5 4-5 4 5v15zM7 11h22m-14-2v14m6-14v14",
    diamond: "M9 4h18v20H9zM18 4l9 5-18 10 9 5M18 4 9 9l18 10-9 5",
    fan: "M7 4h22v20H7zM18 24V12L8 6m10 6 10-6m-10 6-3-8m3 8 3-8M7 12h22",
    none: "M8 4h20v11q-3 7-10 10Q11 22 8 15zM13 13h10",
    anchor: "M18 9v15M11 12h14M8 15q3 7 10 9 7-2 10-9m0 0-4 2m-16-2 4 2M15 6a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
    sun: "M12 14a6 6 0 1 0 12 0 6 6 0 1 0-12 0M18 2v3m0 18v3M6 14h3m18 0h3M9 5l3 3m12 12 3 3M9 23l3-3M24 8l3-3",
    pine: "M18 2l7 8h-4l6 6h-4l6 6H7l6-6H9l6-6h-4zM18 22v4",
    back: "M12 7 6 13l6 6M7 13h14a7 7 0 0 1 7 7v2",
    next: "M24 7l6 6-6 6m5-6H15a7 7 0 0 0-7 7v2",
    pages: "M3 5q8-3 15 2 7-5 15-2v17q-9-3-15 2-6-5-15-2zM18 7v17",
    site: "M2 6l10-3 12 4 10-3v18l-10 3-12-4-10 3zM12 3v18m12-14v18M3 15l9-3m12 4 10-3",
    eye: "M2 14Q18-5 34 14 18 33 2 14M13 14a5 5 0 1 0 10 0 5 5 0 1 0-10 0",
    run: "M12 5v18l15-9z",
    trash: "M8 7h20M14 7V4h8v3m3 0-1 17H12L11 7m5 5v8m4-8v8",
  };
  const icon = (key) =>
    '<svg viewBox="0 0 36 28" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    glyphs[key] +
    '"/></svg>';
  const caption = (name, symbol) => (symbol ? icon(symbol) : "") + "<span>" + name + "</span>";
  function button(action, html, options = {}) {
    const { hint, on, disabled, kind = "" } = options;
    return (
      '<button type="button" class="' +
      kind +
      (on ? " is-on" : "") +
      '" data-act="' +
      action +
      '"' +
      (hint ? ' title="' + hint + '" aria-label="' + hint + '"' : "") +
      (on === undefined ? "" : ' aria-pressed="' + !!on + '"') +
      (disabled ? " disabled" : "") +
      ">" +
      html +
      "</button>"
    );
  }
  function choice(label, action, current, items, symbols) {
    const list = items.map((name, i) => {
      const face = Array.isArray(symbols)
        ? icon(symbols[i])
        : '<i aria-hidden="true" class="sample-' +
          symbols +
          '" style="--dye:' +
          colors[symbols][i] +
          '"></i>';
      const key = typeof action === "number" ? "atelierPart:" + (action * 4 + i) : action + ":" + i;
      return button(key, face + "<span>" + name + "</span>", {
        on: current === i,
        hint: label + " · " + name,
      });
    });
    return (
      '<div class="draft-row" role="group" aria-label="' +
      label +
      '"><b>' +
      label +
      "</b><div>" +
      list.join("") +
      "</div></div>"
    );
  }
  function basic(q) {
    return (
      choice("屋瓦", "skin", q.skin, roofs, "roof") +
      choice("立面", "style", q.style, ["木筋", "石砌", "悬旗"], ["frame", "tower", "banner"]) +
      choice(
        "侧饰",
        "ornament",
        q.ornament,
        ["素墙", "花窗", "雨棚", "旗灯"],
        ["plain", "flowers", "awning", "lamps"],
      ) +
      '<div class="draft-row draft-turn" role="group" aria-label="建筑朝向"><b>朝向</b><div>' +
      button("turn:-1", caption("左转", "back"), { hint: "建筑向左转九十度" }) +
      "<strong>" +
      q.turn * 90 +
      "°</strong>" +
      button("turn:1", caption("右转", "next"), { hint: "建筑向右转九十度" }) +
      "</div></div>"
    );
  }
  function options(q) {
    const parts = q.joinery ?? [0, 0, 0, 0, 0];
    return (
      choice("屋脊", 0, parts[0], profiles, ["normal", "steps", "lantern", "gear"]) +
      choice("墙料", 1, parts[1], walls, "wall") +
      choice("窗格", 2, parts[2], ["原窗", "蜜金", "冰菱", "绯扇"], ["pane", "arched", "diamond", "fan"]) +
      choice("纹徽", 3, parts[3], ["无徽", "港锚", "朝阳", "银杉"], ["none", "anchor", "sun", "pine"]) +
      choice("收边", 4, parts[4], ["本色", "鎏金", "雪银", "铜绿"], "metal")
    );
  }
  const paper = (i) =>
    '<canvas width="172" height="136" aria-hidden="true" data-impression="' + i + '"></canvas>';
  function sheet(desk, confirm, i) {
    const q = A.folio(desk, i),
      n = numerals[i];
    const mark = '<b class="folio-index">' + n + "</b>";
    if (confirm?.i === i) {
      return (
        '<div class="folio-slot is-asking">' +
        mark +
        "<span>" +
        (confirm.erase ? "移除这份图纸？" : "用当前草稿覆盖？") +
        "</span>" +
        button("atelierCancel", "取消") +
        button("atelierConfirm", "确认", { kind: "draft-alert" }) +
        "</div>"
      );
    }
    if (!q)
      return (
        '<div class="folio-slot">' +
        mark +
        "<span>空白图纸</span>" +
        button("atelierStore:" + i, "存入草稿", { hint: "存入 " + n + " 号图纸" }) +
        "</div>"
      );
    const same = A.matches(desk.current, q);
    return (
      '<div class="folio-slot">' +
      mark +
      paper(i) +
      "<span>" +
      roofs[q.skin] +
      " · " +
      profiles[q.joinery?.[0] ?? 0] +
      "</span>" +
      button("atelierLoad:" + i, same ? "已套用" : "套用", {
        hint: "套用 " + n + " 号图纸",
        disabled: same,
      }) +
      button("atelierStore:" + i, "覆盖", { hint: "覆盖 " + n + " 号图纸", disabled: same }) +
      button("atelierErase:" + i, icon("trash"), { hint: "移除 " + n + " 号图纸", kind: "draft-trash" }) +
      "</div>"
    );
  }
  function library(ui) {
    const { desk, confirm } = ui;
    return (
      '<div class="folio-examples">' +
      gallery
        .map(({ name, plan }, i) =>
          button("atelierSample:" + i, paper(A.shelf + i) + "<span>" + name + "</span>", {
            on: A.matches(desk.current, plan),
            hint: "套用范本 · " + name,
          }),
        )
        .join("") +
      '</div><div class="folio-list">' +
      numerals.map((_, i) => sheet(desk, confirm, i)).join("") +
      "</div>"
    );
  }
  function workbench(ui, game, pay) {
    const { desk, tab } = ui,
      q = desk.current;
    const bid = ui.bid;
    const tabs = (bid ? ["造型", "工艺", "图纸", "选址"] : ["造型", "工艺", "图纸"])
      .map((text, i) =>
        button("atelierTab:" + i, caption(text, ["frame", "gear", "pages", "site"][i]), { on: tab === i }),
      )
      .join("");
    const controls = tab === 0 ? basic(q) : tab === 1 ? options(q) :
      tab === 3 ? FrostSiteboard.inset(bid) : library(ui);
    const notes = [
      "旋转房屋会改变大门在街上的朝向。",
      desk.type === 6
        ? "战旗沿用等级最高的有徽哨兵营的盾徽。"
        : q.joinery?.[0] === 3
          ? Art.automata.names[desk.type] + " · 营业时转动，守夜时收起。"
          : "构件按屋型制作，建筑升级后会保留。",
      "不同建筑能共用图纸，沿用原来的朝向。",
    ];
    const help = ui.message || (ui.original ? "正在查看原貌，点「草稿」返回。" : notes[tab]);
    const free = desk.existing;
    const cost = free ? "外观改造免费" : pay(Frost.plans[desk.type].cost).replaceAll("　", "");
    const proof = bid?.q;
    const notice = proof && FrostSiteboard.ticket(game, proof);
    const blocked = proof && (!proof.can || (tab === 3 && bid.current));
    const explain = tab === 3 || (proof && (!proof.can || proof.opens));
    const history =
      button("atelierUndo", caption("撤销", "back"), { hint: "撤销 · Ctrl + Z", disabled: !desk.canUndo }) +
      button("atelierRedo", caption("重做", "next"), { hint: "重做 · Ctrl + Y", disabled: !desk.canRedo }) +
      (tab === 3 && ui.from !== desk.site
        ? button("proofLot:" + ui.from, "回到 " + String(ui.from + 1).padStart(2, "0") + " 号", {
          hint: "保留造型并回到最初的地块",
        })
        : button("atelierReset", "还原", { hint: "还原进入面板时的外观", disabled: !desk.changed })) +
      (desk.previous ? button("atelierPrevious", "上次改造前", { hint: "调回上次改造前的外观" }) : "");
    return (
      '<nav aria-label="营造师工具">' +
      tabs +
      "</nav>" +
      '<div class="draft-fields page-' +
      tab +
      '">' +
      controls +
      "</div>" +
      '<div class="draft-legend" role="status">' +
      (explain && !ui.message && !ui.original ? notice : help) +
      "</div>" +
      '<div class="draft-history">' +
      history +
      '</div><div class="draft-finish"><div class="draft-cost">' +
      cost +
      "</div>" +
      button("construct", free ? "保存改造" : proof?.opens ? "建造并开市" : "确认建造", {
        kind: "primary", disabled: ui.original || blocked, hint: notice,
      }) +
      "</div>"
    );
  }
  function canvas(desk, level, detailTools) {
    return (
      '<section class="showpiece">' +
      detailTools +
      '<div class="draft-top">' +
      button("atelierLight", caption("晴昼", "sun"), { hint: "切换晴昼和月夜照明" }) +
      button("atelierRun", caption("试转", "run")) +
      button("atelierCompare", caption("原貌", "eye"), { hint: "对照原貌和当前草稿" }) +
      '</div><div class="draft-stage">' +
      '<canvas id="blueprint" tabindex="0" width="892" height="830" aria-label="房屋三维预览。拖动或按方向键旋转，滚轮缩放，Home 恢复视角"></canvas>' +
      '<span class="draft-place">地块 ' +
      String(desk.site + 1).padStart(2, "0") +
      " · " +
      level +
      " 级</span>" +
      '<strong class="draft-stamp"></strong>' +
      '</div><div class="draft-cameras">' +
      button("spin:-1", "↶", { hint: "向左观察" }) +
      ["整栋", "正面", "俯视", "屋顶", "门窗"]
        .map((name, i) => button("atelierLook:" + i, name, { hint: "观察" + name }))
        .join("") +
      button("spin:1", "↷", { hint: "向右观察" }) +
      '</div><div class="draft-tip">拖动旋转与俯仰 · 滚轮缩放 · 放大后右拖平移</div></section>'
    );
  }
  function seasonal(view, b) {
    return Art.seasonal?.plan(view, b) ?? b;
  }
  function stamps(view, inspection, desk) {
    const cache = new Map();
    let frame = 0;
    inspection.signal.addEventListener("abort", () => {
      cancelAnimationFrame(frame);
      cache.clear();
    });
    return (area) => {
      cancelAnimationFrame(frame);
      const pending = [];
      for (const sheet of area.querySelectorAll("canvas[data-impression]")) {
        const id = Number(sheet.dataset.impression);
        const q = id < A.shelf ? A.folio(desk, id) : gallery[id - A.shelf].plan;
        const dest = A.model(desk);
        if (!dest || !q) continue;
        delete dest.joinery;
        Object.assign(dest, q, { turn: 0 });
        const plan = seasonal(view, dest);
        const key = JSON.stringify(plan);
        const show = (image) => sheet.getContext("2d").drawImage(image, 0, 0);
        if (cache.has(key)) show(cache.get(key));
        else pending.push({ plan, key, show });
      }
      function next() {
        if (inspection.signal.aborted || !area.isConnected) return;
        if (!inspection.busy()) {
          const { plan, key, show } = pending.shift();
          if (!cache.has(key)) {
            if (cache.size >= 9) cache.delete(cache.keys().next().value);
            cache.set(key, Art.drafting.impression(view, plan));
          }
          show(cache.get(key));
        }
        if (pending.length) frame = requestAnimationFrame(next);
      }
      if (pending.length) frame = requestAnimationFrame(next);
    };
  }

  function open(g, site, type) {
    if (type !== undefined && !Frost.plans[type]) return null;
    const plan = type === undefined ? undefined : { type, skin: Frost.plans[type].roof, style: 0, turn: 0 };
    const desk = A.open(g, site, plan);
    return desk
      ? { desk, from: site, tab: 0, original: false, confirm: null, lens: Art.drafting.lens(), message: "" }
      : null;
  }
  function leave(ui) {
    if (ui?.desk) A.close(ui.desk);
  }
  function panel(g, view, ui, { title, detailTools, pay, dispatch, close }) {
    const desk = ui?.desk;
    const b = A.model(desk, ui?.original);
    if (!b) return close();
    const heading = "营造师 · " + Frost.plans[desk.type].name;
    title(
      heading,
      '<div class="display-case atelier-board">' +
        canvas(desk, b.level, detailTools) +
        '<aside class="draft-controls"></aside></div>',
      true,
    );
    const root = document.querySelector(".atelier-board");
    const area = root.querySelector(".draft-controls");
    const compare = root.querySelector('[data-act="atelierCompare"]');
    const inspection = Art.drafting.start(view, root.querySelector("#blueprint"), ui.lens, seasonal(view, b));
    const stamp = stamps(view, inspection, desk);
    if (!desk.existing) {
      ui.bid = FrostSiteboard.draft(g, view, ui, root, inspection);
      if (!ui.bid) return close();
    }
    ui.refresh = (chosen) => {
      const plan = A.model(desk, ui.original);
      if (!plan || inspection.signal.aborted) return;
      ui.bid?.paint(plan);
      if (ui.tab !== 3) inspection.rebuild(seasonal(view, plan));
      const focus =
        chosen ?? (area.contains(document.activeElement) ? document.activeElement.dataset.act : null);
      area.innerHTML = workbench(ui, g, pay);
      root.dataset.review = String(ui.original);
      root.querySelector(".draft-stamp").textContent = ui.original ? "原貌" : desk.changed ? "草稿" : "";
      compare.disabled = !desk.changed;
      compare.setAttribute("aria-pressed", String(ui.original));
      compare.querySelector("span").textContent = ui.original ? "草稿" : "原貌";
      if (focus) {
        const buttons = Array.from(area.querySelectorAll("button:not(:disabled)"));
        const target =
          buttons.find((el) => el.dataset.act === focus) ??
          buttons.find((el) => el.dataset.act === "atelierTab:" + ui.tab);
        target?.focus({ preventScroll: true });
      }
      stamp(area);
    };
    inspection.signal.addEventListener("abort", () => {
      delete ui.refresh;
      delete ui.bid;
    });
    window.addEventListener(
      "keydown",
      (e) => {
        if (
          e.altKey ||
          document.hidden ||
          !root.isConnected ||
          !(
            root.closest("#window").contains(document.activeElement) ||
            document.activeElement === document.body
          )
        )
          return;
        const mod = e.ctrlKey || e.metaKey;
        const end = e.code === "Escape" && !root.closest(".inspecting") && ui.confirm;
        const action = end
          ? "atelierCancel"
          : mod && e.code === "KeyZ"
            ? e.shiftKey
              ? "atelierRedo"
              : "atelierUndo"
            : mod && e.code === "KeyY"
              ? "atelierRedo"
              : "";
        if (action) {
          e.preventDefault();
          e.stopPropagation();
          dispatch(action);
        }
      },
      { signal: inspection.signal, capture: true },
    );
    ui.refresh();
  }

  const edits = ["skin", "style", "ornament", "turn"];
  const handles = (cmd) => cmd === "construct" || edits.includes(cmd) || cmd.startsWith("atelier");
  function act(g, view, ui, cmd, n, { save, say, close, cityChange }) {
    const desk = ui?.desk;
    if (!ui?.refresh || !A.model(desk)) {
      close();
      return say("地块已变动，请重新打开图纸。");
    }
    const lens = view.inspection;
    if (cmd === "atelierLook") return lens.look(n);
    if (cmd === "atelierRun") return lens.demonstrate();
    if (cmd === "atelierLight") return lens.light();
    if (cmd === "construct") {
      if (ui.original || (ui.tab === 3 && ui.bid.current)) return;
      if (A.commit(g, desk)) {
        view.selected = desk.site;
        cityChange(desk.existing ? "建筑外观已保存" : ui.bid?.q.opens ? "已开市 · 城政厅可查看供需" : "建筑已落成");
      }
      else {
        ui.message = "暂时无法建造。请核对建材和人手。";
        ui.refresh();
      }
      return;
    }
    const asking = ui.confirm;
    ui.confirm = null;
    ui.message = "";
    let focus;
    if (cmd === "atelierTab") {
      if (Number.isInteger(n) && n >= 0 && n <= (ui.bid ? 3 : 2)) {
        ui.tab = n;
        if (n === 3) {
          ui.original = false;
          ui.bid.current = false;
          focus = "proofLot:" + desk.site;
        }
      }
    } else if (cmd === "atelierCompare") {
      ui.original = desk.changed && !ui.original;
    } else {
      ui.original = false;
      if (ui.tab === 3) ui.bid.current = false;
      if (edits.includes(cmd)) A.change(desk, cmd, n);
      else if (cmd === "atelierPart") {
        const key = Math.floor(n / 4);
        A.change(desk, key, n % 4);
        if (key === 1 && n % 4) ui.message = "墙料跟随工艺，立面仍保留原有构架。";
        if (key === 2 && n % 4) ui.message = "切换月夜可查看窗格透出的灯色。";
      } else if (cmd === "atelierSample") {
        const item = gallery[n];
        if (item) {
          A.apply(desk, item.plan);
          ui.message = item.name + " · 已套用到当前草稿。";
        }
      } else if (cmd === "atelierUndo") A.undo(desk);
      else if (cmd === "atelierRedo") A.undo(desk, true);
      else if (cmd === "atelierPrevious") A.reset(desk, true);
      else if (cmd === "atelierReset") A.reset(desk);
      else if (cmd === "atelierLoad") {
        if (A.apply(desk, A.folio(desk, n))) ui.message = "已套用 " + numerals[n] + " 号图纸。";
      } else if (cmd === "atelierStore" || cmd === "atelierErase") {
        const q = A.folio(desk, n);
        if (q) {
          ui.confirm = { i: n, erase: cmd === "atelierErase", expected: q };
          focus = "atelierCancel";
        } else if (cmd === "atelierStore" && A.file(desk, n)) {
          ui.message = save() ? "草稿已存入 " + numerals[n] + " 号图纸。" : "图纸已更新，尚未写入存档。";
        }
      } else if (cmd === "atelierConfirm" && asking) {
        const { i, expected, erase } = asking;
        if (A.file(desk, i, expected, erase)) {
          ui.message = save()
            ? numerals[i] + " 号图纸已" + (erase ? "移除。" : "更新。")
            : "图纸有改动，尚未写入存档。";
        } else ui.message = "图纸已有变动，请重新选择。";
      } else if (cmd === "atelierCancel" && asking) {
        focus = (asking.erase ? "atelierErase:" : "atelierStore:") + asking.i;
      }
    }
    ui.refresh(focus);
  }
  return { open, leave, panel, handles, act };
})();
