"use strict";
const FrostFolioDesk = (() => {
  const X = FrostFolio,
    P = FrostQuayPatterns,
    B = FrostBorough,
    C = FrostFolioChart,
    G = FrostHarborDrawings;
  const pages = ["draft", "saved"];
  const names = { draft: "在绘图纸", saved: "本机存图" };
  function local(d) {
    let saved = null,
      rack = null,
      available = true;
    try {
      saved = localStorage.getItem(X.library);
      rack = localStorage.getItem(P.shelf);
    } catch {
      available = false;
    }
    let list;
    if (saved && saved.length < 128000) {
      try {
        list = B.readDesign(JSON.parse(saved));
      } catch {}
    }
    const shelf = P.read(rack);
    return { book: X.bind(d.q.tiles, list || null, shelf), available, saved, rack, shelf };
  }
  function first(book) {
    return book.draft || !book.saved ? "draft" : "saved";
  }
  function begin(d) {
    const desk = local(d);
    d.folio = {
      desk,
      incoming: null,
      gift: null,
      reading: false,
      remote: false,
      page: first(desk.book),
      note: "",
      part: null,
      plan: null,
      confirm: "",
      version: 1,
    };
  }
  function context(d) {
    const f = d.folio;
    const book = f.gift?.book || (f.remote ? f.incoming : f.desk.book);
    const list = book[f.page];
    const room = f.remote || f.page === "saved" || !!f.part;
    const block = f.part?.area;
    const pick = block ? block.sheet : list;
    if (f.plan?.paper !== pick || f.plan?.base !== d.q || f.plan?.room !== room) {
      const trial = room && pick ? X.preview(d.view.game.s, d.history, pick) : null;
      f.plan = { paper: pick, room, base: d.q, trial, details: X.details(block ? block.tiles : list) };
    }
    const { trial, details } = f.plan;
    const ready = trial && !trial.error && trial.ops.length > 0;
    return {
      book,
      list,
      pick,
      room,
      block,
      tiles: block?.tiles || list || [],
      details,
      trial,
      ready,
      background: list && room ? d.q.tiles : null,
    };
  }
  const badge = (a, b) => (a ? a + " " + b : "");
  const entries = (...items) => items.filter(Boolean).join("　");
  function drawers(book) {
    const row = book.patterns;
    const slots = P.families
      .map((k) => {
        let str = "";
        for (let i = 0; i < P.slots; i++) {
          const p = row?.[k]?.[i];
          str += p ? `<i style="--dye:#${B.colors[p.c].toString(16).padStart(6, "0")}"></i>` : "<i></i>";
        }
        const n = row?.[k]?.filter(Boolean).length || 0;
        return `<span aria-label="${B.architect.families[k].name} ${n} 份">${B.architect.families[k].name}<b>${str}</b></span>`;
      })
      .join("");
    return `<div class="fp-drawers">${slots}</div>`;
  }
  function panel(d, { btn, key, sigil, money, action }) {
    const f = d.folio;
    const { book, list, pick, block, details: q, trial, room, ready } = context(d);
    const n = X.count(book.patterns);
    const control = (id, label, cls = "", off = false) => btn("folio:" + id, label, cls, "", off);
    const reading = f.remote && !f.gift;
    const source = reading ? book : f.desk.book;
    const group = pages
      .map((id) =>
        control(
          id,
          id === "saved" && reading ? "已存图纸" : names[id],
          id === f.page && !f.gift ? "on" : "",
          !source[id]
        )
      )
      .join("");
    const gifts = G.names
      .map((name, i) => control("gift" + i, name, i === f.gift?.id ? "on" : ""))
      .join("");
    const tabs =
      group +
      '<span class="fp-gift">赠图</span>' +
      gifts +
      control(
        "open",
        sigil("paper") + (f.reading ? "读取中" : "读入文件　" + key("O")),
        "fp-open",
        f.reading
      );
    const data = entries(
      badge(q.homes, "户民居"),
      badge(q.rooms, "套内装"),
      badge(q.items, "件家具"),
      badge(q.signs, "幅釉画")
    );
    const region = block
      ? B.address(B.index(block.left, block.top)) + "　" + block.width + " × " + block.height
      : "南堤　·　17 × 13";
    const h = block ? "选区" : f.gift ? G.names[f.gift.id] : f.remote ? "来自文件" : "我的南堤";
    const upper = `<header>
      <strong>营造图册</strong>
      ${reading ? control("local", "回本机", "fp-return") : f.incoming ? control("remote", "刚读入的文件", "fp-return") : ""}
      <span>${f.gift ? "港务厅赠图" : reading ? "文件预览" : "本机工作台"}</span>
      ${action("dismiss", "cross", "关闭 (Esc)")}</header>`;
    const nav = `<div class="fp-pages">${tabs}</div>`;
    let tools = "";
    if (block) tools = control("reset", "重选") + control("turn", "旋转　" + key("R"));
    const right = `<div class="fp-titles"><h3>${h}　·　${q.buildings} 处</h3>${tools}</div>
      <p class="fp-list">${data || (list ? "街道及配套建筑" : n ? "本册收有营造样式" : "图册里还没有设计")}</p>`;
    const shadow = !!(trial?.skipped || block?.reason);
    const advice = block
      ? "点击新址或用方向键挪动　·　Esc 取消选区"
      : list
        ? "点击一栋，或拖框取一片街区"
        : "先在图纸上盖房，也可以读入一份图册";
    const fig = `<figure>
        <div class="fp-sheet">
          <canvas width="${C.W * 3}" height="${C.H * 3}" aria-label="南堤图纸　${region}"></canvas>
          <i class="fp-outline" hidden></i>
        </div>
        <figcaption><span>${region}</span><span>${advice}</span></figcaption>
      </figure>`;
    let estimate = "";
    if (room && list) {
      const bill = trial?.bill;
      const line = block?.reason || trial?.error;
      const what =
        line ||
        (ready ? "可试铺 " + trial.added + " 处" : "没有可试铺的位置") +
          (trial?.skipped ? "　·　跳过 " + trial.skipped + " 处" : "");
      const cost = ready
        ? bill.payment.map((a, i) => (a ? money(d, i, a, a > d.view.game.s.stock[i]) : "")).join("")
        : "";
      const hint = block?.reason
        ? "移回陆地再试，也可以旋转或重选"
        : shadow
          ? "斜线标出已占用或未解锁的地块"
          : "已有建筑会留在原位";
      estimate = `<h3 class="fp-result${line ? " short" : ""}">${what}</h3>
      <p class="fp-cost">${cost ? "整图应付 " + cost : ready ? "无需工料" : hint}</p>
      <p>${ready ? hint + "。试铺后可撤销。" : "请调整位置或选取一小片。"}</p>`;
    } else if (list)
      estimate = `<h3>留一份图样</h3>
      <p>框选后可旋转、另选地址试铺，也能单独导出。确认施工时才扣工料。</p>`;
    else
      estimate = `<h3>${n ? "样式收藏" : "从桥头开始"}</h3>
      <p>${n ? "图纸为空，仍可携带样式。" : "先选赠图看看，或读入一份图册。试铺后可继续改造。"}</p>`;
    const seq = `<div class="fp-case">${estimate}</div>`;
    const collection = `<div class="fp-cabinet">
      <h3>收藏样式 <small>${n} / 16</small></h3>${drawers(book)}
    </div>`;
    const legend = `<div class="fp-note" role="status">${
      f.note ||
      (!block && f.gift
        ? G.notes[f.gift.id]
        : q.frames
          ? "挂画只带画位，照片跟随角色存档。"
          : f.remote
            ? "只读预览。存图和试铺分开操作。"
            : "全册含在绘图纸、存图与收藏，不含存档或照片。")
    }</div>`;
    const file = control("page", sigil("paper") + (block ? "导出选区" : "导出单页"), "", !pick);
    const bundle = control(
      "all",
      sigil("store") + "带走全册",
      "sq-primary",
      !book.draft && !book.saved && !n
    );
    const stage = control("trial", "试铺到空地　" + key("Enter"), "sq-primary", !ready);
    const collect = control("keep", block ? "收藏选区" : "存为本机图纸", "", !pick || !f.desk.available);
    const styles = control("styles", "收下样式", "", !n || !f.desk.available);
    const actions = f.remote ? file + collect + styles + stage : file + (room ? stage : "") + bundle;
    let bar = `<footer>${f.remote ? "" : btn("plans", "街区图纸")}<span></span>${actions}</footer>`;
    if (f.confirm === "keep") {
      bar = `<footer class="fp-check"><span>${f.desk.saved ? "会替换本机存图。在绘街区不变。" : "保存这份布局到本机，不会施工。"}</span>
        ${control("back", "取消")}${control("write", "确认存图", "sq-primary")}</footer>`;
    }
    if (f.confirm === "merge" || f.confirm === "replace") {
      const replace = f.confirm === "replace";
      const res = X.combine(f.desk.shelf, book.patterns, replace);
      const diff = entries(
        "新增 " + res.added,
        badge(res.overwritten, "个替换"),
        badge(res.kept, "个相同"),
        badge(res.skipped, "个放不下")
      );
      bar = `<footer class="fp-check"><span>${replace ? "按原位写入" : "只补空位"}　·　${diff}</span>
        ${control(replace ? "styles" : "replace", replace ? "只补空位" : "按位替换")}${control("back", "取消")}
        ${control("merge", res.overwritten ? "确认替换" : "确认收下", "sq-primary", !(res.added + res.overwritten))}</footer>`;
    }
    return `<div class="sq-cardbox fp-book" data-name="folio" role="dialog" aria-modal="true" aria-label="营造图册">
       <input type="file" class="fp-input" aria-label="选择营造图册" accept=".json,application/json" hidden>
       ${upper}${nav}<main>
         <div class="fp-spread">${fig}<section>${right}${seq}${collection}</section></div>
         ${legend}</main>${bar}
       </div>`;
  }

  function live(d, f) {
    return d.view.south === d && d.dialog === "folio" && d.folio === f;
  }
  function redraw(d, note = "") {
    const f = d.folio;
    f.note = note;
    f.version++;
    FrostQuayside.render(d);
  }
  function choose(d, remote, k, gift = null) {
    const f = d.folio;
    f.remote = remote;
    f.gift = gift;
    f.part = null;
    f.confirm = "";
    f.page = k || first(gift?.book || (remote ? f.incoming : f.desk.book));
    redraw(d);
  }
  function download(d, single) {
    const ctx = context(d);
    if (single && !ctx.pick) return;
    try {
      const raw = X.encode(single ? X.bind(ctx.pick) : ctx.book);
      if (!raw) return redraw(d, "还没有可以带走的设计。");
      const link = document.createElement("a");
      const url = URL.createObjectURL(new Blob([raw], { type: "application/json" }));
      link.href = url;
      link.download =
        (single ? "霜港-街区图纸-" : "霜港-营造全册-") + new Date().toISOString().slice(0, 10) + ".json";
      document.body.appendChild(link);
      try {
        link.click();
      } finally {
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      }
      redraw(d, single ? "已生成单页，未附带收藏栏。" : "已生成全册，请在另一台电脑按 F6、K、O 读入。");
    } catch {
      redraw(d, "无法导出。请检查文件权限和存储空间。");
    }
  }
  // Only accept the file requested by the active pane. A late read must
  // not re-open a dismissed desk or replace a newer file preview.
  function open(d) {
    const f = d.folio;
    if (f.reading) return;
    const input = d.root.querySelector(".fp-input");
    input.value = "";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file || !live(d, f)) return;
      if (!file.size || file.size > X.maxBytes) return redraw(d, "请选用不超过 256 KB 的霜港营造图册。");
      f.reading = true;
      redraw(d, "正在核对建筑和收藏…");
      let book = null;
      try {
        book = X.read(await file.text());
      } catch {}
      if (!live(d, f)) return;
      f.reading = false;
      if (!book) return redraw(d, "读入失败。请选择营造图册文件，角色存档请在暂停菜单恢复。");
      f.incoming = book;
      choose(d, true);
    };
    input.click();
  }
  function replace(d, mode) {
    const f = d.folio;
    if (!f.remote || !f.confirm) return;
    const { pick, book } = context(d);
    const desk = f.desk;
    const changed = "本机内容有变或空间不足。重新打开图册，再核对一次。";
    if (mode === "write" && f.confirm === "keep" && pick) {
      f.confirm = "";
      const value = X.bind(pick).draft;
      let ok = false;
      try {
        ok = X.store(localStorage, X.library, desk.saved, value);
      } catch {}
      if (!ok) return redraw(d, changed);
      d.library = value;
      desk.saved = JSON.stringify(value);
      desk.book.saved = value;
      return redraw(d, "本机存图已更新，施工图和街区保持原样。");
    }
    if (mode === "merge" && ["merge", "replace"].includes(f.confirm)) {
      const result = X.combine(desk.shelf, book.patterns, f.confirm === "replace");
      f.confirm = "";
      if (!result || !(result.added + result.overwritten)) return redraw(d, "没有需要写入的新样式。");
      let ok = false;
      try {
        ok = X.store(localStorage, P.shelf, desk.rack, result.next);
      } catch {}
      if (!ok) return redraw(d, changed);
      desk.shelf = d.drawers = result.next;
      desk.rack = JSON.stringify(desk.shelf);
      desk.book.patterns = desk.shelf;
      return redraw(d, "已收下 " + (result.added + result.overwritten) + " 份样式，按 N 在营造所取用。");
    }
  }
  function move(d, x, z, r) {
    const f = d.folio;
    const p = f.part;
    if (!p) return;
    const area = X.place(p.cut, x, z, r);
    if (!area) return redraw(d, "旋转后超出了图幅。请缩小选区。");
    p.area = area;
    f.confirm = "";
    redraw(d);
  }
  function act(d, id, trial, exit) {
    const f = d.folio;
    if (!f || !live(d, f)) return;
    if (id === "escape") {
      if (f.confirm) {
        f.confirm = "";
        return redraw(d);
      }
      if (f.part) {
        f.part = null;
        return redraw(d);
      }
      return exit();
    }
    if (id === "write" || id === "merge") return replace(d, id);
    if (f.confirm && id === "trial") return;
    f.confirm = "";
    if (id === "local") return choose(d, false);
    if (id === "remote" && f.incoming) return choose(d, true);
    if (id === "gift0" || id === "gift1") {
      const n = id === "gift0" ? 0 : 1;
      return choose(d, true, "draft", { id: n, book: G.make(n) });
    }
    if (pages.includes(id)) return choose(d, f.remote && !f.gift, id);
    if (id === "open") return open(d);
    if (id === "all" || id === "page") return download(d, id === "page");
    if (id === "reset") f.part = null;
    if (f.part) {
      const { left, top, r } = f.part.area;
      if (id === "turn") return move(d, left, top, r + 1);
      if (id === "north") return move(d, left, top - 1, r);
      if (id === "south") return move(d, left, top + 1, r);
      if (id === "west") return move(d, left - 1, top, r);
      if (id === "east") return move(d, left + 1, top, r);
    }
    const m = context(d);
    if (id === "trial" && m.ready) return trial(m.pick);
    if (f.remote) {
      if (id === "keep" && m.pick) f.confirm = "keep";
      if ((id === "styles" || id === "replace") && m.book.patterns)
        f.confirm = id === "styles" ? "merge" : "replace";
    }
    redraw(d);
  }
  const keys = {
    Escape: "escape",
    F6: "escape",
    KeyO: "open",
    KeyK: "escape",
    KeyF: "all",
    KeyR: "turn",
    ArrowUp: "north",
    ArrowDown: "south",
    ArrowLeft: "west",
    ArrowRight: "east",
    Enter: "trial",
    NumpadEnter: "trial",
  };
  function key(d, e) {
    // Native Enter activates the button reached with Tab instead of
    // staging the whole sheet underneath a confirmation.
    if (
      (e.code === "Enter" || e.code === "NumpadEnter") &&
      e.target.closest?.(".fp-book button[data-sq]:focus-visible")
    ) {
      e.target.closest("button[data-sq]").click();
      return "";
    }
    return keys[e.code] ? "folio:" + keys[e.code] : "";
  }
  function mount(d) {
    const f = d.folio;
    const canvas = d.root.querySelector(".fp-sheet canvas");
    if (!canvas || canvas.dataset.version === String(f.version)) return;
    canvas.dataset.version = String(f.version);
    C.render(canvas, context(d));
    const box = canvas.nextElementSibling;
    let grab;
    const clear = () => {
      box.hidden = true;
      grab = null;
    };
    const range = (i) => {
      const [x, z] = B.xy(grab.at),
        [u, v] = B.xy(i);
      const [a, b] = C.at(Math.min(x, u), Math.min(z, v));
      const [m, n] = C.at(Math.max(x, u) + 1, Math.max(z, v) + 1);
      Object.assign(box.style, {
        left: (a / C.W) * 100 + "%",
        top: (b / C.H) * 100 + "%",
        width: ((m - a) / C.W) * 100 + "%",
        height: ((n - b) / C.H) * 100 + "%",
      });
      box.hidden = false;
    };
    canvas.onpointerdown = (e) => {
      if (grab || f.confirm || f.reading || e.button !== 0 || !context(d).list) return;
      const at = C.point(e, canvas);
      if (at < 0) return;
      e.preventDefault();
      grab = { id: e.pointerId, at };
      canvas.setPointerCapture(e.pointerId);
      if (!f.part) range(at);
    };
    canvas.onpointermove = (e) => {
      if (e.pointerId !== grab?.id || f.part) return;
      const at = C.point(e, canvas);
      if (at >= 0) range(at);
    };
    canvas.onpointerup = (e) => {
      if (e.pointerId !== grab?.id) return;
      const from = grab.at,
        at = C.point(e, canvas);
      clear();
      if (!live(d, f) || at < 0) return;
      if (f.part) {
        const [x, z] = B.xy(at),
          { width, height, r } = f.part.area;
        return move(d, x - Math.floor((width - 1) / 2), z - Math.floor((height - 1) / 2), r);
      }
      const cut = X.cut(context(d).list, from, at);
      if (!cut) return redraw(d, "请框入一处建筑、庭院或街道，桥头留在原位。");
      f.part = { cut, area: X.place(cut, cut.left, cut.top, 0) };
      redraw(d);
    };
    canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
      if (e.pointerId === grab?.id) clear();
    };
  }
  return { begin, panel, key, mount, act };
})();
