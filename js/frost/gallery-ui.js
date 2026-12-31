"use strict";
// A single in-game contact sheet. Selecting a slot or a frame is a preview.
// The only two writes (save / remove) have the same rollback path.
const FrostGalleryUI = (() => {
  const G = FrostGallery,
    P = FrostPigment;
  const icon = `<svg width="40" height="40" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-linejoin="round" aria-hidden="true"><path d="M24 1 47 24 24 47 1 24Z"/><path d="M6 29h36M8 31h32M13 34h22M9 27l10-11 6 7 4-4 9 8M19 16l-1 6-3 1m4-1 3 1"/><circle cx="28" cy="13" r="3.5"/><path d="m20 37 4 4 4-4"/></svg>`;
  const btn = (id, body, attrs = "") =>
    `<button type="button" data-paint="${id}" ${attrs}>${body}</button>`;
  const field = (u, sel) => u.box.querySelector(".gc-" + sel);
  const key = (k) => "<kbd>" + k + "</kbd>";
  const option = (id, name, value) => btn(id + "-" + value, name, 'aria-pressed="false"');
  const slot = (u) => G.get(u.view.game.s, u.slot);
  const pos = (o) => o && [o.place, o.subject].filter((v, i, a) => v !== a[i - 1]).join("　·　");
  const sheet = () => `<section class="gc-book">
    <header>${icon}<h1 id="galleryTitle">行旅画匣</h1><span class="gc-count"></span>
      <i></i>${btn("exit", "返回 " + key("Esc"))}</header>
    <div class="gc-work">
      <div class="gc-easel" role="group" aria-label="画作预览">
        <div class="gc-frame"><canvas width="1024" height="576" tabindex="0" aria-label="画作"></canvas></div>
        <div class="gc-empty">${icon}<strong>留一幅霜港的风景</strong>
          <p>出城或战斗时按 ${key("F3")} 定格，再按 ${key("P")} 作画。</p>
          <p>上街或进屋也能按 ${key("P")}。横版远征按 ${key("Shift")} + ${key("F")}。</p>
        </div>
        <div class="gc-focus">${btn("minus", "−", 'aria-label="缩小"')}<output>100%</output>${btn("plus", "+", 'aria-label="放大"')}${btn("reset", "复位")}<small>拖动画面　·　滚轮变焦</small></div>
      </div>
      <aside>
        <div class="gc-local"><small></small><h2></h2><span></span></div>
        <div class="gc-bindings">
          <h3>颜料</h3><nav aria-label="选择颜料">${G.names.map((a, i) => option("medium", a, i)).join("")}</nav>
          <h3>装框</h3><nav aria-label="选择画框">${G.frames.map((a, i) => option("frame", a, i)).join("")}</nav>
        </div>
        <div class="gc-caption" role="status"></div>
        <nav class="gc-tools">${btn("clear", "移除")}${btn("copy", "存为 PNG")}</nav>
        ${btn("keep", "收入画匣", 'class="gc-main"')}
      </aside>
    </div>
    <nav class="gc-shelf" aria-label="选择画位">${G.letters.map((n, i) => btn("slot-" + i, `<b>${i + 1}</b><figure></figure><span></span>`, 'aria-keyshortcuts="' + (i + 1) + '"')).join("")}</nav>
    <div class="gc-ask" hidden><div role="alertdialog" aria-labelledby="gc-confirm" aria-modal="true">
      <small>收画</small><h2 id="gc-confirm"></h2><div class="gc-compare"></div><p></p>
      <nav>${btn("cancel", "取消 " + key("Esc"))}${btn("accept", "确认", 'class="gc-main"')}</nav>
    </div></div>
  </section>`;

  function shelf(u) {
    const s = u.view.game.s;
    field(u, "count").textContent = "已收 " + G.total(s) + " / " + G.count + " 幅";
    for (let i = 0; i < G.count; i++) {
      const b = u.box.querySelector('[data-paint="slot-' + i + '"]'),
        o = G.get(s, i);
      const f = b.querySelector("figure");
      f.replaceChildren();
      if (o) f.append(P.paint(o, 1));
      else f.innerHTML = icon;
      b.querySelector("span").textContent = o ? o.place : "空位";
      b.title = G.letters[i] + "　" + (pos(o) || "空位");
      b.setAttribute("aria-label", "画位" + G.letters[i] + "　" + (pos(o) || "空位"));
    }
  }
  const setValue = (u, name, txt) => (field(u, name).textContent = txt);
  const clean = () => ({ x: 0.5, y: 0.5, zoom: 1 });
  const modified = (u) =>
    u.draft && u.before && (u.draft.medium !== u.before.medium || u.draft.frame !== u.before.frame);
  function title(u) {
    const was = u.before,
      o = u.draft;
    const n = u.slot + 1;
    const visible = !!o;
    field(u, "local small").textContent =
      (u.source ? "收画" : u.choose ? "悬挂" : "藏画") + "　·　" + String(n).padStart(2, "0");
    setValue(u, "local h2", o ? o.place : "画位" + G.letters[u.slot]);
    setValue(
      u,
      "local span",
      o ? (o.subject === o.place ? "港历" : o.subject) + "　·　第 " + (o.day + 1) + " 日" : "暂未收画"
    );
    field(u, "empty").hidden = visible;
    field(u, "frame").hidden = !visible;
    field(u, "easel").classList.toggle("gc-moving", !!u.source);
    field(u, "focus").hidden = !u.source;
    field(u, "bindings").hidden = !visible || !!u.choose;
    u.box.querySelector('[data-paint="clear"]').hidden = !was || !!u.source || !!u.choose;
    field(u, "tools").hidden = !o;
    const keep = field(u, "main");
    keep.hidden = !visible;
    keep.disabled = !visible || (!u.source && !u.choose && !modified(u));
    const label = u.choose
      ? "挂在炉上"
      : u.source
        ? was
          ? "替换此画"
          : "收入画匣"
        : modified(u)
          ? "保存装裱"
          : "已入匣";
    keep.innerHTML = label + (!keep.disabled ? " " + key("Enter") : "");
    for (const b of u.box.querySelectorAll("button[data-paint]")) {
      const [action, arg] = b.dataset.paint.split("-");
      if (action === "slot" || action === "medium" || action === "frame")
        b.setAttribute("aria-pressed", String(+arg === (action === "slot" ? u.slot : o?.[action])));
    }
    setValue(
      u,
      "caption",
      u.notice ||
        (!o
          ? "点下方画位或按 1 至 6 选画。作品和这座城保存在一起。"
          : u.choose
            ? "选一幅挂在壁炉上。回营造所保留内装，核对图纸再施工。"
            : u.source
              ? was
                ? "该画位已有作品。替换后，挂在民居里的同一幅也会更换。"
                : "点选下方画位，再收入画匣。可在民居的装潢页悬挂。"
              : "从南堤选民居，按 N、V 进室内布置，按 P 选一幅悬挂。")
    );
    if (o) field(u, "frame").dataset.gcFrame = o.frame;
  }
  function draw(u, quick = false) {
    clearTimeout(u.id);
    if (!u.draft) return;
    const target = field(u, "frame canvas");
    if (u.source) {
      const el = field(u, "focus output");
      el.textContent = Math.round(u.crop.zoom * 100) + "%";
      if (quick) {
        P.project(target, u.source, u.crop);
        u.id = setTimeout(() => {
          if (!u.hand && u.view.gallery === u) draw(u);
        }, 108);
        return;
      }
      if (!u.draft.ink) u.draft.ink = P.capture(u.source, u.crop);
    }
    const c = P.paint(u.draft);
    target.getContext("2d").drawImage(c, 0, 0);
  }
  function choose(u, n) {
    u.slot = (n + G.count) % G.count;
    u.before = slot(u);
    u.notice = "";
    if (!u.source) u.draft = u.before ? { ...u.before } : null;
    title(u);
    draw(u);
  }
  function close(u) {
    if (u.view.gallery !== u) return;
    u.view.gallery = null;
    clearTimeout(u.id);
    const el = u.box;
    el.onclick = el.onkeydown = el.oncancel = null;
    el.close();
    el.replaceChildren();
    if (u.back?.isConnected && !u.back.closest("[hidden],[inert]")) u.back.focus({ preventScroll: true });
  }
  function ask(u, deleting) {
    if (u.view.gallery !== u || !u.before) return;
    const zone = field(u, "ask");
    u.pending = deleting ? "clear" : "keep";
    zone.hidden = false;
    for (const n of u.box.querySelectorAll(".gc-book > :not(.gc-ask)")) n.inert = true;
    setValue(u, "ask small", "画位 " + G.letters[u.slot]);
    setValue(u, "ask h2", deleting ? "移除这幅画吗？" : "换上这幅画吗？");
    setValue(
      u,
      "ask p",
      deleting
        ? "这幅画将从画匣中移除。陈列它的位置会改挂港星。"
        : "旧画会被替换。挂在民居里的同一幅也会更换。"
    );
    const pair = field(u, "compare");
    pair.replaceChildren(P.paint(u.before, 1));
    if (!deleting) pair.append(P.paint(u.draft, 1));
    zone.querySelector('[data-paint="cancel"]').focus({ preventScroll: true });
  }
  function dismiss(u) {
    field(u, "ask").hidden = true;
    u.pending = "";
    for (const n of u.box.querySelectorAll(".gc-book > :not(.gc-ask)")) n.inert = false;
    field(u, "frame canvas").focus({ preventScroll: true });
  }
  function save(u, del) {
    if (u.pending) dismiss(u);
    const next = del ? null : { ...u.draft };
    let ok = false;
    try {
      ok = G.write(u.view.game.s, u.slot, u.before, next, u.save);
    } catch {
      /* Leave this picture and any other open campaign untouched. */
    }
    if (u.view.gallery !== u) return;
    if (!ok) {
      u.notice = "未能存入，原画已保留。检查本机空间后重试。";
      return title(u);
    }
    const h = u.view.lodge?.render;
    if (h && h.plan.look[4] === u.slot + 4) h.apply(h.plan);
    u.source = null;
    shelf(u);
    choose(u, u.slot);
    u.notice = del
      ? "画位已腾空。"
      : "已存入画位" + G.letters[u.slot] + "。在民居的室内布置按 P 即可悬挂。";
    title(u);
  }
  function change(u) {
    u.draft.ink = "";
    P.place(u.source, u.crop);
    draw(u, true);
  }
  function resize(u, scale) {
    if (!u.source || u.pending) return;
    u.crop.zoom = Math.max(1, Math.min(3, u.crop.zoom * scale));
    change(u);
  }
  function move(u, dx, dy) {
    const size = P.place(u.source, u.crop);
    u.crop.x += (dx * size.width) / u.source.width;
    u.crop.y += (dy * size.height) / u.source.height;
    change(u);
  }
  function command(u, op) {
    if (u.view.gallery !== u || !op) return;
    const [cmd, arg] = op.split("-"),
      n = Number(arg);
    if (u.pending) {
      if (cmd === "cancel" || cmd === "exit") return dismiss(u);
      if (cmd === "accept") return save(u, u.pending === "clear");
      return;
    }
    if (cmd === "exit") return close(u);
    if (cmd === "slot") return choose(u, n);
    if (!u.draft) return;
    if (u.source && !u.draft.ink) draw(u);
    if (cmd === "keep" && u.choose) {
      if (!slot(u)) return;
      close(u);
      return u.choose(u.slot);
    }
    if (cmd === "copy") {
      const o = u.draft;
      field(u, "frame canvas").toBlob((blob) => {
        if (blob && u.view.gallery === u)
          u.copy(blob, "霜港-" + o.place + "-" + G.names[o.medium] + ".png");
      });
      return;
    }
    if (u.choose) return;
    if (cmd === "keep") {
      if (u.source && u.before) return ask(u, false);
      if (u.source || modified(u)) return save(u, false);
      return;
    }
    if (cmd === "clear" && !u.source && u.before) return ask(u, true);
    if (cmd === "plus" || cmd === "minus") return resize(u, cmd === "plus" ? 1.14 : 1 / 1.14);
    if (cmd === "reset" && u.source) {
      u.crop = clean();
      return change(u);
    }
    if (cmd === "medium" || cmd === "frame") {
      u.draft[cmd] = n;
      u.notice = "";
      title(u);
      if (cmd === "medium") draw(u);
    }
  }
  function bind(u) {
    const el = u.box,
      paint = field(u, "frame canvas");
    el.onclick = (e) => {
      if (e.detail) u.focusNav = false;
      e.stopPropagation();
      const b = e.target.closest("button[data-paint]");
      if (b && !b.disabled) command(u, b.dataset.paint);
    };
    el.oncancel = (e) => {
      e.preventDefault();
      command(u, "exit");
    };
    el.onkeydown = (e) => {
      if (e.code === "F11" || e.ctrlKey || e.altKey || e.metaKey) return;
      e.stopPropagation();
      if (e.code === "Tab") {
        u.focusNav = true;
        return;
      }
      if (e.code === "Space" && e.target.closest("button")) return;
      e.preventDefault();
      if (e.code === "Escape") return command(u, "exit");
      if (u.hand) return;
      if (e.code === "Enter" || e.code === "NumpadEnter") {
        if (!e.repeat) {
          // Tab activates a focused control. After a pointer edit, Enter always confirms the work.
          const action = e.target.dataset.paint;
          const next = u.pending
            ? action === "accept"
              ? "accept"
              : "cancel"
            : u.focusNav && action && !action.startsWith("slot-")
              ? action
              : "keep";
          command(u, next);
        }
        return;
      }
      if (u.pending) return;
      u.focusNav = false;
      const digit = e.code.match(/^(?:Digit|Numpad)([1-6])$/);
      if (digit) return choose(u, Number(digit[1]) - 1);
      if (e.code === "KeyF") return command(u, "copy");
      if (e.code === "Home" || e.code === "KeyR") return command(u, "reset");
      if (e.code === "Equal" || e.code === "Minus") return resize(u, e.code === "Minus" ? 1 / 1.1 : 1.1);
      const a = Number(e.code === "ArrowRight") - Number(e.code === "ArrowLeft"),
        b = Number(e.code === "ArrowDown") - Number(e.code === "ArrowUp");
      if (u.source && (a || b)) move(u, a * 0.039, b * 0.039);
      else if (a) choose(u, u.slot + a);
    };
    paint.onwheel = (e) => {
      e.preventDefault();
      if (!u.hand) resize(u, e.deltaY < 0 ? 1.106 : 1 / 1.106);
    };
    paint.onpointerdown = (e) => {
      if (!u.source || u.hand || u.pending || e.button !== 0) return;
      e.preventDefault();
      paint.focus({ preventScroll: true });
      paint.setPointerCapture(e.pointerId);
      u.hand = { id: e.pointerId, x: e.clientX, y: e.clientY };
    };
    paint.onpointermove = (e) => {
      if (u.hand?.id !== e.pointerId) return;
      const r = paint.getBoundingClientRect();
      move(u, (u.hand.x - e.clientX) / r.width, (u.hand.y - e.clientY) / r.height);
      u.hand.x = e.clientX;
      u.hand.y = e.clientY;
    };
    paint.onpointerup =
      paint.onpointercancel =
      paint.onlostpointercapture =
        (e) => {
          if (u.hand?.id !== e.pointerId) return;
          u.hand = null;
          if (paint.hasPointerCapture(e.pointerId)) paint.releasePointerCapture(e.pointerId);
          if (u.source && !u.draft.ink) draw(u);
        };
  }
  function open(
    view,
    { source = null, place = "", subject = "", save, copy, choose: pick = null, selected = -1 }
  ) {
    const el = document.getElementById("galleryHud");
    if (view.gallery || el.open) return;
    const s = view.game.s;
    const slots = s.gallery.works;
    const u = {
      view,
      box: el,
      back: document.activeElement,
      source,
      save,
      copy,
      choose: pick,
      crop: clean(),
      hand: null,
      pending: "",
      id: 0,
      before: null,
      notice: "",
      draft: source
        ? {
            place: G.title(place) ? place : "霜港",
            subject: G.title(subject) ? subject : "旅途留景",
            day: s.civic.day,
            frame: 1,
            medium: 0,
            ink: "",
          }
        : null,
    };
    view.gallery = u;
    try {
      el.innerHTML = sheet();
      const index = source
        ? slots.indexOf(null)
        : selected >= 0 && slots[selected]
          ? selected
          : slots.findIndex(Boolean);
      shelf(u);
      choose(u, Math.max(0, index));
      bind(u);
      el.showModal();
      el.querySelector(source ? ".gc-frame canvas" : '[data-paint="slot-' + u.slot + '"]').focus({
        preventScroll: true,
      });
    } catch (e) {
      close(u);
      throw e;
    }
  }
  return {
    open,
    stop(view) {
      if (view?.gallery) close(view.gallery);
    },
  };
})();
