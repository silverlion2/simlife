"use strict";
// A workshop draft is isolated from the parent page and from the town.
// Entering the same interior from the street only opens the walking view.
const FrostLodgeUI = (() => {
  const B = FrostBorough,
    L = FrostLodge,
    A = B.architect;
  const tabs = ["陈设", "装潢", "样板"];
  const descriptions = [
    "炉边长毯，橡木地板，窗下留一张床",
    "靠墙匠台，留出大门到货柜的通道",
    "摆开海图，正午可以顺窗看清航路",
    "摆好甲胄，点起两壁的灯火",
    "撤走所有家具，保留门窗与壁炉",
  ];
  const shapes = [
    "",
    "M10 24V6l4-3 4 3v10M10 8h8m-8 5h8M8 16h14v3H8zM9 19l-1 6m12-6 1 6M14 13V8",
    "M5 11q0-5 9-5t9 5q0 4-9 4t-9-4M5 11v3q1 4 9 4t9-4v-3M9 17l-2 8m12-8 2 8M14 18v5",
    "M4 7h20v15H4zM3 6h22m-19 16v3m16-3v3M4 14h20M12 10.5h4m-4 7.5h4",
    "M3 13q0-6 5-6h12q5 0 5 6v9H3zM3 13h22M7 7v15m14-15v15M12 12h4v5h-4zM11 7V5h6v2",
    "M10 18l1 7h6l1-7zM9 18h10M14 18V9M14 15Q5 19 5 9q7-1 9 6m0-2q8 4 9-6-7 0-9 6m0-3q-6-4 0-8 6 4 0 8",
    "M7 6q7-4 14 0 5 9 0 17-7 4-14 0-5-8 0-17M7 6q7 4 14 0M6 10q8 4 16 0M6 19q8 4 16 0M12 8q-2 8 0 16m4 0q2-8 0-16",
    "M7 24h14l-4-3h-6zM13 21v-8h2v8M4 10q0 6 10 6t10-6M11 10h6l-2 3h-2zM13 7q-2-2 1-5 4 6-1 5M4 10V7m20 3V7",
    "M17 13q-1 3 2 4 3 3-1 6-6 5-12 0-4-5 2-9 3-1 3-4 3-4 6 3M13 18a1.7 1.7 0 1 0-3-2 1.7 1.7 0 1 0 3 2M15 10l5-8 3 2-6 8M9 20l5 2",
    "M3 23V6h3v10h19v7M3 20h22M8 16v-5h5v5m1-4h9l2 4M14 16v4M3 9h3",
    "M2 13l6-6h14l4 6H2v3h24v-3M5 16v8m18-8v8M8 16v5m12-5v5M12 10h6M14 10V5h3v5",
    "M3 14h22v3H3zM5 17v7m18-7v7M6 21h16M9 14l8-9M13 3l7 6 2-3-7-4zM6 14V9h4v5",
    "M5 4h18v20H5zM4 4h20M5 13h18M8 13V7m3 6V8m5 5-2-6m5 6V7M8 20h6m-6-2h6m4 3 2-5",
    "M4 5h20v18H4zM2 5h24M4 16h20M14 16v7M8 8q-3 6 2 6t2-6zM16 9h5l-1 5h-3zM11 19h1m5 0h1",
    "M3 12h22v4H3zM6 16l-2 8m18-8 2 8M5 21h18M7 16v4m14-4v4M2 12l3-3h18l3 3",
    "M10 5l4-2 4 2v5h-8zM10 7h8M7 15l-4-1 3-4 6 2h4l6-2 3 4-4 1-2 8H9zM8 13l6 5 6-5M9 20h10M8 25h12",
    "M3 15l5-8h14l3 8H3v2h22v-2M5 17v7m18-7v7M9 7l-3 8m14-8 2 8M12 13l2-3 3 1M16 3v4m-2-2h4",
  ];
  function icon(k) {
    return `<svg viewBox="0 0 28 28" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="${shapes[k]}"/></svg>`;
  }
  const key = (k) => `<kbd>${k}</kbd>`;
  const btn = (op, label, attr = "", extra = "") =>
    `<button type="button" data-lodge="${op}" ${attr} class="${extra}">${label}</button>`;
  const pressed = (b) => 'aria-pressed="' + !!b + '"';
  const off = (b) => (b ? "disabled" : "");
  const sky = ["暮色", "白昼", "星夜"];
  const textAt = (i) => String.fromCharCode(65 + (i % L.width)) + (1 + Math.floor(i / L.width));
  const count = (u) => u.render.plan.items.length;
  const active = (u) => (u.index >= 0 ? u.render.plan.items[u.index] : null);
  const changed = (u) => L.pack(u.render.plan) !== u.original;
  const get = (u, name) => u.root.querySelector(".ld-" + name);
  function title(u) {
    return (
      u.at + "　·　" + (u.tile.permit === 1 ? "工匠之家" : u.tile.permit === 2 ? "行商之家" : "炉边民居")
    );
  }
  function frame(u) {
    return `<header>
      <div class="ld-heading"><small>南堤营造所</small><strong>室内布置</strong></div>
      <span class="ld-cap"></span>
      <nav>${btn("undo", "↶", "title='撤销 (Ctrl+Z)' aria-label='撤销'")}${btn("redo", "↷", "title='重做 (Ctrl+Y)' aria-label='重做'")}</nav>
      ${btn("back", "返回 " + key("Esc"))}
      ${btn("keep", "保留内装 " + key("Enter"), "", "ld-primary")}
    </header>
    <main>
      <div class="ld-site"><div class="ld-view" aria-label="可操作的室内模型" tabindex="0"></div>
        <div class="ld-tools">${btn("overhead", "俯看 " + key("Q"))}${btn("grid", "格线 " + key("G"))}${btn("reset", "复位")}</div>
        <div class="ld-viewbar">${FrostDialDesk.invite}${btn("light", "暮色 " + key("L"))}${btn("visit", "入室 " + key("V"), "", "ld-visit")}</div>
        <div class="ld-tour"><strong>${title(u)}</strong><span>${u.edit ? "室内预览" : "南堤街巷"}</span></div>
        <div class="ld-walk-tools">${u.edit ? "" : FrostHearthTalk.header}${FrostDialDesk.invite}${btn("light", "暮色 " + key("L"))}
          <button data-act="paint" aria-keyshortcuts="P">作画 ${key("P")}</button>
          ${btn("photo", "保存风景 " + key("F"))}${btn("back", u.edit ? "返回布置 " + key("Esc") : "出门 " + key("Esc"), "", "ld-primary")}</div>
        <div class="ld-walk-help"><span>${key("WASD")} 行走</span><span>拖动或方向键环顾</span><span>滚轮变焦</span>
          ${btn("reset", "回到门口 " + key("Home"))}${btn("hide", "隐藏 " + key("H"))}
        </div>
        <div class="ld-pointer-note" role="status"></div>
      </div>
      <aside>
        <nav>${tabs.map((x, i) => btn("tab-" + i, x + " " + key(i + 1))).join("")}</nav>
        <div class="ld-options"></div>
        <div class="ld-colors"></div>
        <div class="ld-actions"></div>
      </aside>
    </main>
    <footer><b class="ld-note" aria-live="polite"></b><span>右键拖动环绕　·　滚轮变焦</span></footer>
    ${u.edit ? "" : FrostHearthTalk.frame}
    ${FrostDialDesk.frame}
    <div class="ld-pending" hidden>
      <div role="alertdialog" aria-modal="true" aria-label="返回营造所">
        <small>返回营造所</small><strong>保留这次布置吗？</strong>
        <p>保留后先回到构件页，核对施工时才会改动城里的房子。</p>
        <nav>${btn("discard", "舍弃改动")}${btn("cancel", "继续布置")}${btn("keep", "保留内装", "", "ld-primary")}</nav>
      </div>
    </div>`;
  }

  function materialNote(u) {
    const n = u.render.plan.look[4] - 4;
    if (n < 0) return "门牌纹取自本屋彩釉。门牌空白或没有自绘战旗时，挂毯使用港星。";
    if (n >= 6) {
      const live = FrostClockwork.running(u.view.game.s, n - 6);
      return live ? "已校准。入室按 T 看挂钟运转。" : "暂挂封闭的钟壳。按 T 查看誓石线索，修好后会自动运转。";
    }
    const picture = FrostGallery.get(u.view.game.s, n);
    return picture
      ? picture.place +
          "　·　" +
          FrostGallery.names[picture.medium] +
          "　·　" +
          FrostGallery.frames[picture.frame]
      : "该画位还没存画，暂挂港星。存入画作后，炉上会自动换画。";
  }
  function hang(view, slot) {
    const u = view.lodge;
    if (!u?.edit || u.pending || u.render.mode !== "table" || !FrostGallery.get(view.game.s, slot)) return;
    clear(u);
    u.tab = 1;
    const plan = u.render.plan,
      look = plan.look.slice();
    look[4] = slot + 4;
    if (remember(u, { ...plan, look })) u.info = "已挂在壁炉上　·　按 V 入室查看";
    sync(u);
    u.render.canvas.focus({ preventScroll: true });
  }
  function hangClock(view, id) {
    const u = view.lodge;
    if (!u?.edit || u.pending || !FrostClockwork.running(view.game.s, id)) return;
    clear(u);
    u.render.modeTo("table");
    u.tab = 1;
    const plan = u.render.plan, look = plan.look.slice();
    look[4] = 10 + id;
    if (remember(u, { ...plan, look })) u.info = "已挂上" + L.clocks[id] + "　·　保留内装后核对施工";
    sync(u);
    u.render.canvas.focus({ preventScroll: true });
  }
  function row(u) {
    const c = u.render.plan;
    if (!u.tab)
      return `<section class="ld-stock" aria-label="家具样式">${L.names
        .slice(1)
        .map((n, i) => {
          const amount = c.items.filter((a) => a.k === i + 1).length;
          return btn(
            "new-" + (i + 1),
            icon(i + 1) + `<span>${n}</span>${amount ? `<i>${amount}</i>` : ""}`,
            pressed(u.brush === i + 1) +
              ` aria-label="放置${n}" title="${n} · 占 ${L.long(i + 1) ? 2 : 1} 格"`,
            active(u)?.k === i + 1 ? "ld-selected" : ""
          );
        })
        .join("")}</section>`;
    if (u.tab === 1)
      return `<section class="ld-materials">${L.fields
        .map(
          ([name, variants], i) =>
            `<div><b>${name}</b>${btn("prev-" + i, "‹", `aria-label="上一款${name}"`)}
       <strong>${variants[c.look[i]]}</strong>
       ${btn("next-" + i, "›", `aria-label="下一款${name}"`)}</div>`
        )
        .join("")}<small>${materialNote(u)}</small></section>`;
    const current = L.pack(c);
    return `<section class="ld-styles">${L.styles.map((name, i) => btn("plan-" + i, `<b>${name}</b><span>${descriptions[i]}</span>`, pressed(current === L.pack(L.template(i))))).join("")}</section>`;
  }
  function colours(u) {
    return `<span>${u.index >= 0 ? "改色" : "配色"}</span>${B.colors.map((v, i) => btn("dye-" + i, `<i style="--tint:#${v.toString(16).padStart(6, "0")}"></i>`, pressed(u.dye === i) + ` title="${B.paint[i]}" aria-label="${B.paint[i]}"`)).join("")}`;
  }
  function sync(u) {
    const inside = u.render.mode === "inside",
      root = u.root;
    u.render.canvas.setAttribute(
      "aria-label",
      inside ? "室内参观，WASD 行走，拖动或方向键环视" : "家具布置，方向键选格，空格选取或放置"
    );
    root.classList.toggle("ld-inside", inside);
    root.classList.toggle("ld-clean", u.clean && inside);
    root.classList.toggle("ld-carry", !!u.brush || u.index >= 0);
    const attr = (name, key, value) =>
      root.querySelectorAll(`[data-lodge="${name}"]`).forEach((n) => n.setAttribute(key, String(value)));
    attr("grid", "aria-pressed", u.render.showGrid);
    attr("overhead", "aria-pressed", u.render.tilt === 1.569);
    root.querySelectorAll('[data-lodge="light"]').forEach((n) => {
      n.innerHTML = sky[u.render.mood] + " " + key("L");
      n.title = "切换到" + sky[(u.render.mood + 1) % 3];
    });
    get(u, "pending").hidden = !u.pending;
    for (const item of root.querySelectorAll(":scope > header,:scope > main,:scope > footer"))
      item.inert = u.pending || !!u.contact || !!u.dial;
    if (inside) return;
    const prev = document.activeElement?.dataset?.lodge;
    const cap = get(u, "cap");
    cap.textContent =
      u.at + "　·　" + count(u) + " / " + L.limit + " 件" + (changed(u) ? "　·　未保留" : "");
    for (const str of ["undo", "redo"])
      root.querySelector(`[data-lodge="${str}"]`).disabled = !u[str].length;
    for (let i = 0; i < tabs.length; i++) attr("tab-" + i, "aria-pressed", i === u.tab);
    const show = (id, html) => {
      const box = get(u, id);
      if (box.dataset.part === html) return;
      box.innerHTML = html;
      box.dataset.part = html;
    };
    show("options", row(u));
    show("colors", colours(u));
    show(
      "actions",
      u.tab === 1
        ? '<button data-act="paint" aria-keyshortcuts="P" class="ld-primary">从行旅画匣选画 ' +
            key("P") +
            "</button>"
        : btn("move", "移动", pressed(!u.brush)) +
            btn("rotate", "转向 " + key("R"), off(!u.brush && u.index < 0)) +
            btn("remove", "撤走 " + key("Del"), off(u.index < 0))
    );
    if (prev && !document.activeElement?.dataset?.lodge && !u.pending)
      root.querySelector(`[data-lodge="${prev}"]`)?.focus({ preventScroll: true });
    note(u);
  }
  function note(u) {
    const a = active(u),
      brush = u.brush;
    const mark = brush
      ? L.names[brush] + "　·　" + B.paint[u.dye] + "　·　点地板放置"
      : a
        ? L.names[a.k] + "　·　" + textAt(a.at) + "　·　拖动或点空位挪动"
        : u.tab === 1
          ? "左右切换内饰，可撤销"
          : u.tab === 2
            ? "选样板布置整间屋子　·　Ctrl+Z 撤销"
            : "左键选家具或拖动挪位　·　点右栏添置";
    let seating = "";
    if (a && [1, 2, 14].includes(a.k) && !brush) {
      const seat = FrostHearthSeat.choose(u.render.plan);
      if (seat?.at === a.at) seating = "　·　住户可在此落座";
      else if (!seat) seating = "　·　椅前留一格空地";
    }
    get(u, "note").textContent = u.info || mark + seating;
  }
  function clear(u) {
    u.index = -1;
    u.brush = 0;
    u.turn = 0;
    u.info = "";
    u.render.focus();
    u.target = -1;
    get(u, "pointer-note").textContent = "";
  }
  function select(u, i) {
    clear(u);
    u.index = i;
    const a = active(u);
    if (a) {
      u.dye = a.c;
      u.turn = a.r;
      u.render.focus(a);
    }
    sync(u);
  }
  function remember(u, next) {
    const error = L.check(next);
    if (error) {
      u.info = error;
      note(u);
      return false;
    }
    if (L.pack(next) === L.pack(u.render.plan)) return true;
    u.undo.push(u.render.plan);
    if (u.undo.length > 80) u.undo.shift();
    u.redo.length = 0;
    u.render.apply(next);
    u.info = "";
    return true;
  }
  function restore(u, back) {
    const p = (back ? u.undo : u.redo).pop();
    if (!p) return;
    (back ? u.redo : u.undo).push(u.render.plan);
    clear(u);
    u.render.apply(p);
  }
  function nextAt(u, at) {
    return { k: u.brush || active(u)?.k, at, r: u.turn, c: u.dye };
  }
  function point(u, at) {
    if (at === u.target) return;
    u.target = at;
    let text = "";
    if (at < 0 || (!u.brush && u.index < 0)) u.render.focus(active(u));
    else {
      const a = nextAt(u, at);
      const issue = L.check(L.change(u.render.plan, u.index, a));
      text = issue || L.names[a.k] + "　·　" + textAt(at);
      u.render.focus(a, !issue, true, u.index);
    }
    const msg = get(u, "pointer-note");
    msg.textContent = text;
    msg.classList.toggle("ld-error", !!text && !text.includes("　·　"));
  }
  function place(u, at) {
    if (at < 0) return;
    const a = nextAt(u, at);
    if (!a.k) return;
    if (!remember(u, L.change(u.render.plan, u.index, a))) return;
    if (u.brush) {
      u.info = "已放置" + L.names[a.k] + "　·　可继续添置，右键收笔";
      u.render.focus(a);
      get(u, "pointer-note").textContent = "";
    } else select(u, L.item(u.render.plan, at));
    sync(u);
  }
  // Keep the selected seat in hand if a proposed turn hits a neighbour.
  function revise(u, r, c) {
    if (u.index < 0) {
      u.turn = r;
      u.dye = c;
      return;
    }
    const a = { ...active(u), c, r };
    if (remember(u, L.change(u.render.plan, u.index, a))) select(u, L.item(u.render.plan, a.at));
  }
  function finish(u, keep, silent = false) {
    if (u.view.lodge !== u) return;
    const old = u.origin;
    const data = keep && changed(u) ? u.render.plan : null;
    u.detach();
    hush(u.view);
    u.render.dispose();
    u.view.lodge = null;
    u.root.onclick = null;
    u.root.replaceChildren();
    u.root.hidden = true;
    old.inert = u.inert;
    if (!silent) {
      u.back(data);
      if (u.button?.isConnected) u.button.focus({ preventScroll: true });
    }
  }
  function ask(u) {
    if (!changed(u)) return finish(u, false);
    u.pending = true;
    u.keys.clear();
    sync(u);
    get(u, "pending").querySelector('[data-lodge="cancel"]').focus();
  }
  function act(u, op) {
    if (!u || u.view.lodge !== u) return;
    const [cmd, arg] = op.split("-"),
      n = Number(arg);
    if (u.pending && !["keep", "discard", "cancel"].includes(cmd)) return;
    const r = u.render,
      inside = r.mode === "inside";
    u.info = "";
    if (cmd === "dial")
      return FrostDialDesk.act(u, arg, {
        sync: () => {
          sync(u);
          if (r.mode === "table") r.focus(active(u));
        },
        photo: () => capture(u),
        mount: (id) => hangClock(u.view, id),
      });
    if (u.dial) return;
    if (cmd === "hearth" && !u.edit) {
      if (arg === "photo") return capture(u);
      if (arg === "mood") return act(u, "light");
      return FrostHearthTalk.act(u, arg);
    }
    if (u.contact && cmd !== "light" && cmd !== "photo") return;
    if (cmd === "back") {
      if (!u.edit) return finish(u, false);
      if (inside) {
        u.keys.clear();
        u.clean = false;
        r.modeTo("table");
        return sync(u);
      }
      return ask(u);
    }
    if (cmd === "light") {
      r.light((r.mood + 1) % 3);
      return sync(u);
    }
    if (cmd === "reset") {
      r.reset();
      return sync(u);
    }
    if (cmd === "hide" && inside) {
      u.clean = !u.clean;
      return sync(u);
    }
    if (cmd === "photo" && inside) return capture(u);
    if (!u.edit || inside) return;
    const p = r.plan;
    const target = u.target;
    switch (cmd) {
      case "tab":
        u.tab = n;
        clear(u);
        break;
      case "visit":
        u.keys.clear();
        clear(u);
        r.modeTo("inside");
        r.canvas.focus({ preventScroll: true });
        break;
      case "grid":
        r.showGrid = !r.showGrid;
        r.dirty = true;
        break;
      case "overhead":
        if (r.tilt === 1.569) r.reset();
        else Object.assign(r, { tilt: 1.569, angle: 0, zoom: 1, dirty: true });
        break;
      case "keep":
      case "discard":
        return finish(u, cmd === "keep");
      case "cancel":
        u.pending = false;
        break;
      case "undo":
      case "redo":
        restore(u, cmd === "undo");
        break;
      case "new": {
        const was = u.brush;
        clear(u);
        if (n !== was) u.brush = n;
        if (u.brush === 15) u.info = "每户一座　·　展示当前穿戴的装备";
        if (u.brush === 16) u.info = "海图桌标出已走过的旷野地标";
        break;
      }
      case "dye":
        revise(u, u.turn, n);
        break;
      case "move":
        clear(u);
        break;
      case "rotate":
        revise(u, (u.turn + 1) % 4, u.dye);
        break;
      case "remove":
        if (u.index >= 0) {
          remember(u, L.change(p, u.index, null));
          clear(u);
        }
        break;
      case "next":
      case "prev": {
        const look = p.look.slice(),
          num = L.fields[n][1].length;
        look[n] = (look[n] + (cmd === "next" ? 1 : num - 1)) % num;
        remember(u, { ...p, look });
        break;
      }
      case "plan":
        clear(u);
        remember(u, L.template(n));
        break;
    }
    u.target = -1;
    if (target >= 0 && (cmd === "rotate" || cmd === "dye") && !u.info) point(u, target);
    sync(u);
  }

  function attach(u) {
    const r = u.render,
      board = r.canvas;
    const table = () => r.mode === "table";
    // The renderer is shared with the architect's miniature. Do not retain an old town or active drag.
    const attrs = ["tabindex", "aria-label"].map((name) => [name, board.getAttribute(name)]);
    const props = [
      "oncontextmenu",
      "onwheel",
      "onpointerdown",
      "onpointerup",
      "onpointermove",
      "onpointerleave",
      "onpointercancel",
      "onlostpointercapture",
    ];
    const handlers = props.map((name) => board[name]);
    u.detach = () => {
      props.forEach((name, i) => {
        board[name] = handlers[i];
      });
      for (const [name, value] of attrs) {
        if (value == null) board.removeAttribute(name);
        else board.setAttribute(name, value);
      }
      const id = u.hand?.id;
      if (id != null && board.hasPointerCapture(id)) board.releasePointerCapture(id);
    };
    board.setAttribute("tabindex", "0");
    board.oncontextmenu = (e) => e.preventDefault();
    board.onwheel = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (u.pending) return;
      point(u, -1);
      r.zoomBy(e.deltaY);
    };
    board.onpointerdown = (e) => {
      if (u.pending || u.hand || ![0, 1, 2].includes(e.button)) return;
      e.preventDefault();
      board.focus({ preventScroll: true });
      const click = e.button === 0,
        edit = click && table();
      const hit = edit ? r.pick(e.clientX, e.clientY, !u.brush) : null;
      const grab = edit && !u.brush && hit.index >= 0;
      if (grab) select(u, hit.index);
      const pan = !edit || (!u.brush && !grab && u.index === -1);
      u.hand = {
        x: e.clientX,
        y: e.clientY,
        id: e.pointerId,
        pan,
        grab,
        right: e.button === 2,
        start: hit?.at,
        changed: false,
      };
      board.setPointerCapture(e.pointerId);
    };
    board.onpointermove = (e) => {
      if (u.pending) return;
      const h = u.hand;
      if (h) {
        if (e.pointerId !== h.id) return;
        const dx = e.clientX - h.x,
          dy = e.clientY - h.y;
        if (!h.changed && Math.hypot(dx, dy) < 4) return;
        h.changed = true;
        if (h.pan) {
          point(u, -1);
          r.orbit(dx, dy);
          h.x = e.clientX;
          h.y = e.clientY;
          return;
        }
      }
      if (table() && (u.brush || u.index >= 0)) point(u, r.pick(e.clientX, e.clientY, false).at);
    };
    board.onpointerup = (e) => {
      const h = u.hand;
      if (!h || e.pointerId !== h.id) return;
      u.hand = null;
      if (board.hasPointerCapture(e.pointerId)) board.releasePointerCapture(e.pointerId);
      if (!table() || u.pending) return;
      if (h.pan) {
        if (!h.changed && h.right) act(u, "move");
        return;
      }
      if (h.grab && !h.changed) return;
      const at = r.pick(e.clientX, e.clientY, false).at;
      if (at < 0) {
        point(u, -1);
        return;
      }
      place(u, at);
    };
    board.onlostpointercapture = board.onpointercancel = (e) => {
      if (u.hand?.id === e.pointerId) {
        u.hand = null;
        point(u, -1);
      }
    };
    board.onpointerleave = () => {
      if (!u.hand && table()) point(u, -1);
    };
    u.root.onclick = (e) => {
      const b = e.target.closest("button[data-lodge]");
      if (b && !b.disabled) {
        e.preventDefault();
        e.stopPropagation();
        act(u, b.dataset.lodge);
      }
    };
  }
  async function capture(u) {
    if (u.shooting) return;
    u.shooting = true;
    const msg = get(u, "pointer-note");
    try {
      const blob = await u.render.photo();
      if (!blob || !u.root.isConnected || u.view.lodge !== u) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "霜港-" + u.at + "-" + sky[u.render.mood] + "-炉边.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      msg.textContent = "已导出无界面原景";
    } catch {
      msg.textContent = "保存失败，请重试";
    } finally {
      u.shooting = false;
      u.messageTime = 2;
    }
  }
  function open(view, t, at, edit, back) {
    if (view.lodge || t?.k !== 1) return;
    const origin = document.getElementById(edit ? "southHud" : "strollHud");
    const root = document.getElementById("lodgeHud");
    const u = {
      view,
      tile: t,
      commit: view.south?.api.save,
      at,
      edit,
      back,
      origin,
      inert: origin.inert,
      root,
      button: document.activeElement,
      tab: 0,
      undo: [],
      redo: [],
      dye: t.c || 0,
      index: -1,
      brush: 0,
      turn: 0,
      target: -1,
      keys: new Set(),
      info: "",
      hand: null,
      clean: false,
      pending: false,
    };
    try {
      root.className = "";
      root.innerHTML = frame(u);
      root.hidden = false;
      u.render = Art.lodgeScene.create(view, get(u, "view"), t);
      u.original = L.pack(u.render.plan);
      view.lodge = u;
      origin.inert = true;
      attach(u);
      if (!edit) {
        FrostHearthTalk.configure(u);
        u.render.modeTo("inside");
      }
      sync(u);
      u.render.canvas.focus({ preventScroll: true });
    } catch (error) {
      u.detach?.();
      u.root.onclick = null;
      u.render?.dispose();
      view.lodge = null;
      root.hidden = true;
      root.replaceChildren();
      origin.inert = u.inert;
      throw error;
    }
  }
  function keypress(view, e, down) {
    const u = view.lodge,
      r = u.render,
      k = e.code;
    if (!down) {
      u.keys.delete(k);
      return;
    }
    if (e.altKey || e.metaKey || k === "F11") return;
    if (k === "Tab" || (k === "Space" && e.target?.closest?.("button"))) return;
    if (e.ctrlKey && !["KeyZ", "KeyY"].includes(k)) return;
    e.preventDefault();
    if (e.repeat) return;
    if (u.pending) {
      if (k === "Escape") act(u, "cancel");
      else if (k === "Enter" || k === "NumpadEnter")
        act(u, e.target?.closest?.("button")?.dataset.lodge || "keep");
      return;
    }
    if (u.hand) return;
    if (u.dial) {
      const cmd = FrostDialDesk.press(u, e);
      if (cmd) act(u, "dial-" + cmd);
      return;
    }
    if (u.contact && FrostHearthTalk.press(u, e) !== false) return;
    if (k === "KeyT" && !u.clean) return act(u, "dial-open");
    if (k === "Escape") {
      if (r.mode === "table" && (u.index >= 0 || u.brush)) return act(u, "move");
      return act(u, "back");
    }
    if (k === "KeyL") return act(u, "light");
    if (k === "Home") return act(u, "reset");
    if (k === "KeyV") return act(u, r.mode === "inside" ? "back" : "visit");
    if (r.mode === "inside") {
      if (!u.edit && k === "KeyE") FrostHearthTalk.begin(u);
      else if (!u.edit && (k === "Enter" || k === "NumpadEnter") && e.target?.closest?.("#lodgeHud button")) e.target.closest("button").click();
      else if (k === "KeyF") act(u, "photo");
      else if (k === "KeyH") act(u, "hide");
      else if (k === "KeyU" && !u.edit) act(u, "back");
      else u.keys.add(k);
      return;
    }
    if (e.ctrlKey) return act(u, k === "KeyZ" && !e.shiftKey ? "undo" : "redo");
    if (/^Digit[123]$/.test(k)) return act(u, "tab-" + (+k.slice(-1) - 1));
    const operation = {
      Enter: "keep",
      NumpadEnter: "keep",
      KeyR: "rotate",
      KeyG: "grid",
      KeyQ: "overhead",
      Delete: "remove",
      Backspace: "remove",
    }[k];
    if (operation) return act(u, operation);
    const delta = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (k === "Space" || delta[k]) {
      const j = u.target >= 0 ? u.target : (active(u)?.at ?? Math.floor(L.size / 2));
      if (k === "Space") {
        if (u.brush || u.index !== -1) return place(u, j);
        return select(u, L.item(r.plan, j));
      }
      const [dx, dz] = delta[k];
      const at = L.grid((j % L.width) + dx, Math.floor(j / L.width) + dz);
      if (at >= 0) {
        r.canvas.focus({ preventScroll: true });
        if (u.brush || u.index !== -1) point(u, at);
        else {
          u.target = at;
          r.focus({ at, k: 1, r: 0 });
          const k = r.plan.items[L.item(r.plan, at)]?.k;
          get(u, "pointer-note").textContent = textAt(at) + (k ? "　·　" + L.names[k] : "");
        }
      }
    }
  }
  function hush(view) {
    const u = view.lodge;
    if (!u) return;
    u.spring?.dispose();
    u.spring = null;
    u.acoustics?.dispose();
    u.acoustics = null;
  }
  function blur(view) {
    hush(view);
    const u = view.lodge;
    if (!u) return;
    u.keys.clear();
    const drag = u.dial?.drag;
    if (drag) {
      const glass = u.root.querySelector(".db-glass");
      if (glass.hasPointerCapture(drag.id)) glass.releasePointerCapture(drag.id);
      u.dial.drag = null;
    }
    const id = u.hand?.id;
    if (id != null && u.render.canvas.hasPointerCapture(id)) u.render.canvas.releasePointerCapture(id);
    u.hand = null;
    point(u, -1);
  }
  function draw(view, dt, audio, bus) {
    const u = view.lodge;
    if (u.messageTime > 0 && (u.messageTime -= dt) <= 0) get(u, "pointer-note").textContent = "";
    if (u.dial) {
      const active = FrostDialMotion.tick(u.dial, dt);
      if (active && !view.feedback && !u.dial.signal.active) u.render.dirty = true;
    } else {
      FrostHearthTalk.refresh(u);
      if (!u.pending && !u.contact) u.render.move(dt, u.keys);
    }
    u.render.paint(dt);
    if (audio && bus && document.hasFocus() && !document.hidden && u.render.mode === "inside") {
      u.acoustics ??= FrostHearthAudio.create(audio, bus);
      u.acoustics.step(dt, u.render, !!u.contact);
      if (u.dial) {
        u.spring ??= FrostSpringAudio.create(audio, bus);
        u.spring.update(dt, u.dial.signal);
      }
    } else hush(view);
  }
  function atDoor(w) {
    const p = w?.interest;
    if (p?.quay == null || p.supply || p.dispatch) return null;
    const t = w.quay?.net.cells[p.quay];
    return t?.k === 1 ? t : null;
  }
  function visit(view, plan = null, commit = null) {
    const w = view.stroll,
      t = atDoor(w);
    if (!t) return;
    open(view, t, B.address(t.at), false, () => {
      w.fresh = true;
    });
    const u = view.lodge;
    if (u) u.commit = commit;
    if (plan && u) u.jump = (at, action, option = null) => {
      if (view.lodge !== u || view.stroll !== w) return;
      finish(u, false);
      plan(at, action, B.household(t), option);
    };
  }
  function stop(view) {
    if (view.lodge) finish(view.lodge, false, true);
  }
  return { open, key: keypress, draw, stop, hush, blur, hang, hangClock, atDoor, visit };
})();
