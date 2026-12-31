"use strict";
// Editing is local to this inspection. The saved weave and the unpaid
// architectural draft are deliberately independent.
const FrostStitchUI = (() => {
  const W = FrostStitch,
    R = FrostRoadSilk,
    C = FrostClockwork,
    A = FrostFlagstaffArt,
    S = FrostFlagstaff,
    N = W.size;
  const state = () => ({
    draft: S.initial(),
    weaving: W.initial(),
    original: W.initial(),
    mode: -1,
    lens: { angle: -0.11, tilt: 0.048, zoom: 1, offset: 0, time: 0.356 },
    tool: 0,
    ink: 2,
    wide: false,
    mirror: false,
    undo: [],
    redo: [],
    hand: null,
    note: "",
    cursor: -1,
    loom: null,
    lastPattern: null,
    fromStaff: false,
    fromTour: false,
  });
  function open(s, u, staff, fromTour = false) {
    const weaving = s.stitch.dots ? { ...s.stitch } : { ...s.stitch, on: true, dots: W.samples[0] };
    Object.assign(u, state(), {
      weaving,
      original: weaving,
      fromStaff: !!staff,
      fromTour,
      draft: staff ? S.copy(staff.draft) : S.design(s),
      mode: staff?.mode ?? -1,
    });
  }
  const tools = ["描针", "直线", "铺色", "粗针", "镜像"];
  const paths = [
    "M3 21L7 13L16 4Q20 0 21 4Q22 6 19 9L10 17ZM12 12L18 6M3 21Q11 19 16 21L21 20",
    "M5 17L17 5M2 17H7V22H2ZM17 2H22V7H17Z",
    "M3 12L12 3L21 12L12 21ZM4 12H20M6 2L12 8M20 15L22 19Q20 22 18 19Z",
    "M3 20L5 13L15 3L21 9L11 19ZM5 13L11 19M9 14L17 6",
    "M12 2V22M8 5L2 17H8ZM16 5L22 17H16Z",
  ];
  const veins = [
    "M12 2L19 12L12 22L5 12ZM12 9L14 12L12 15L10 12Z",
    "M4 21L17 8M8 17Q4 6 22 3Q21 20 8 17M13 12L13 7M13 12L17 12",
    "M10 2Q20 7 15 13L21 9Q21 22 12 22Q3 22 4 12L8 14Q6 10 10 2ZM9 21L12 14L15 21",
    "M12 2V22M9 4L12 7L15 4M9 20L12 17L15 20M3 7L21 17M3 11L7 9L6 5M18 19L17 15L21 13M3 17L21 7M3 13L7 15L6 19M18 5L17 9L21 11",
    "M12 1L15 9L23 12L15 15L12 23L9 15L1 12L9 9ZM4 3V6M20 18V21M20 3V6M4 18V21",
  ];
  const glyph = (path) =>
    `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg>`;
  const button = (cmd, text, hint = "", extra = "") =>
    `<button data-act="stitch${cmd}" ${extra} title="${hint}">${text}</button>`;
  const compass = glyph(
    "M12 1L14.5 9.5L23 12L14.5 14.5L12 23L9.5 14.5L1 12L9.5 9.5ZM5 5L7 7M17 7L19 5M17 17L19 19M5 19L7 17"
  );
  const lockIcon = glyph("M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17");
  const tally = (s) => R.names.filter((_, i) => R.progress(s, i).earned).length + "/" + R.names.length;
  function atlas(dialog, s, u) {
    const pitch = window.devicePixelRatio > 1 || Number(document.documentElement.style.zoom) > 1 ? 20 : 10;
    const pages = R.names
      .map((name, area) => {
        const { seen, total, earned } = R.progress(s, area);
        const region = FrostReach.regions[area];
        const current = earned && u.weaving.on && u.weaving.dots === R.patterns[area];
        const status = earned
          ? current
            ? "正在绘制"
            : "取用针稿 " + glyph("M5 12H19M13 6L19 12L13 18")
          : lockIcon + `地标 ${seen}/${total}`;
        return button(
          "Take:" + area,
          `<span class="stitch-swatch"><canvas width="${N * pitch}" height="${N * pitch}" data-silk="${area}" aria-hidden="true"></canvas></span>
        <span class="stitch-caption">
          <span class="stitch-origin">${region}<b>${name}</b></span>
          <span class="stitch-claim">${status}</span>
        </span>`,
          earned ? "取用「" + name + "」，保留绣边，可撤销" : "发现" + region + "的全部地标后可取用",
          `style="--thread:${R.colors[area]};--sites:${total};--explored:${(seen * 100) / total}%"
         aria-current="${current}" ${earned ? "" : "disabled"}`
        );
      })
      .join("");
    const earned = !!C.gift(s);
    const reward = button(
      "Gears",
      `<canvas data-gears width="150" height="150" aria-hidden="true"></canvas>
       <span>${earned ? "取用" : ""}${C.emblem}</span><small>钟坊 ${C.tally(s)}/6</small>`,
      earned ? "取用「归时翼」，保留绣边，可撤销" : "在南堤民居按 T，修完六座誓石挂钟",
      earned ? "" : "disabled"
    );
    dialog.innerHTML = `<section class="stitch-atlas">
      <section class="stitch-cover">
        ${compass}<strong id="stitchTitle">六境针稿</strong><span>已获 ${tally(s)}</span>
        <p>找齐一境的地标，就能取用并改绘当地针稿。</p>
      </section>
      <section class="stitch-leaves" role="group" aria-label="可改绘的地区针稿">${pages}</section>
      <section class="stitch-guide">
        <p>在旷野按 <kbd>M</kbd>、<kbd>J</kbd> 读手记，找地标。</p>
        ${reward}
        ${button("Cancel", "返回绘制", "Esc")}
      </section>
    </section>`;
    A.stitches(dialog.querySelector("[data-gears]").getContext("2d"), C.silk, 6);
    for (const canvas of dialog.querySelectorAll("[data-silk]"))
      A.stitches(canvas.getContext("2d"), R.patterns[Number(canvas.dataset.silk)], pitch);
    dialog.showModal();
  }
  const parts = ["披风", "盾牌", "城旗", "全身"];
  const flagPattern = (s) => (s.stitch.dots && s.stitch.dots !== W.blank ? s.stitch.dots : null);
  function tapestry(s, u, loom) {
    const dots = loom.draft.dots || flagPattern(s) || W.samples[0];
    const f = { v: 1, on: true, edge: 0, dots };
    Object.assign(u, { loom, mode: loom.sample - 1, weaving: f, original: f, lastPattern: dots });
  }
  function swatch(s) {
    const flag = flagPattern(s);
    const label = flag ? "取战旗针稿" : "读入织纹码";
    const card = flag
      ? `<canvas width="175" height="175" data-copy="flag" aria-hidden="true"></canvas>`
      : "<span>可以直接作画，也可以从织旗坊复制一张针稿。</span>";
    return `<div class="stitch-label"><strong>我的战旗</strong><span>${flag ? "已保存" : "尚无针稿"}</span></div>
      <div class="stitch-swatches">${button(flag ? "Flag" : "ReadFlag", card + "<b>" + label + "</b>", label)}</div>`;
  }
  function samples(s, personal) {
    const book = W.titles
      .map((title, i) =>
        button(
          "Sample:" + i,
          `<canvas width="100" height="100" data-pattern="${i}" aria-hidden="true"></canvas>${title}`,
          "套用" + title + "，可继续修改"
        )
      )
      .join("");
    const rewards = W.edges
      .map((name, i) => {
        const locked = !W.unlocked(s, i);
        return button(
          "Edge:" + i,
          `${glyph(veins[i])}<b>${name}</b><small>${locked ? W.rewards[i] : i ? "已获得" : "常备"}</small>`,
          locked ? "试挂 · 三旗远猎 " + W.rewards[i] : "换上" + name + "绣边",
          `data-edge="${i}" data-locked="${locked}"`
        );
      })
      .join("");
    return `<aside class="stitch-book">
      <div class="stitch-label"><strong>花样本</strong>
        ${button("Atlas", compass + "六境 " + tally(s), "六境针稿 · 探索地标，收集各地花样", 'aria-haspopup="dialog"')}
        ${button("Clear", "清空", "留下一面空白绣布，可撤销")}</div>
      <div class="stitch-samples" role="group" aria-label="可修改的图样">${book}</div>
      ${
        personal
          ? swatch(s)
          : `<div class="stitch-label"><strong>绣边</strong><span title="在港城按 Shift + T 进入三旗远猎">三旗远猎</span></div>
      <div class="stitch-edges" role="group" aria-label="绣边，未获得的款式可以试挂">${rewards}</div>`
      }
    </aside>`;
  }
  function drawing() {
    const tips = [
      "左键连笔，右键拆线",
      "按住左键拖出直线",
      "替换一整片相连的颜色",
      "描针和直线加粗",
      "沿中轴左右对称",
    ];
    const toolbar = tools
      .map((tool, i) =>
        button(i === 4 ? "Mirror" : i === 3 ? "Wide" : "Tool:" + i, glyph(paths[i]) + tool, tips[i])
      )
      .join("");
    const swatches = W.threads
      .map((name, i) =>
        button(
          "Ink:" + i,
          i
            ? `<i style="--silk:${W.colors[i]}"></i>`
            : glyph("M3 14L14 3L22 11L12 21H10ZM7 10L15 18M12 21H22"),
          name + " · " + i,
          `aria-label="${name}"`
        )
      )
      .join("");
    return `<section class="stitch-easel">
       <div class="stitch-tools" role="group" aria-label="绣法">${toolbar}</div>
       <div class="stitch-hoop"><canvas width="750" height="750" id="stitchCanvas" tabindex="0" aria-label="25 乘 25 针。左键绘制，右键拆线，方向键移动，空格落针"></canvas></div>
       <div class="stitch-label"><strong class="stitch-thread"></strong>
         <span class="stitch-keys">右键拆线</span>
         ${button("Undo", "撤销", "Ctrl + Z", 'aria-keyshortcuts="Control+Z Meta+Z"')}
         ${button("Redo", "重做", "Ctrl + Y", 'aria-keyshortcuts="Control+Y Control+Shift+Z Meta+Shift+Z"')}
       </div>
       <div class="stitch-palette" role="group" aria-label="绣线">${swatches}</div>
    </section>`;
  }
  function hanging(detailTools, personal) {
    const modes = (personal ? parts : ["港城", ...FrostMoot.standards.map((a) => a.name)])
      .map((name, i) =>
        button(
          "View:" + (i - 1),
          name,
          personal ? "查看" + name : "试挂" + name + "旗",
          i && !personal ? `style="--silk:#${S.schools[i - 1].toString(16)}"` : ""
        )
      )
      .join("");
    return `<article class="showpiece">
      ${personal ? detailTools : detailTools.replace("保存装备原图", "保存猎旗原图")}
      <strong class="stitch-heading">立体试挂</strong>
      <canvas id="mannequin" tabindex="0" width="512" height="640" aria-label="${personal ? "纹章" : "旗帜"}模型，拖动旋转，滚轮缩放，双击还原"></canvas>
      <div class="rotate"><button data-act="spin:-1" aria-label="向左旋转">↶</button>
        <span>拖动旋转 · 滚轮缩放</span><button data-act="spin:1" aria-label="向右旋转">↷</button></div>
      <div class="stitch-views" role="group" aria-label="${personal ? "试穿部位" : "试挂"}">${modes}</div>
    </article>`;
  }
  function page(g, view, u, { title, detailTools }) {
    const s = g.s;
    title(
      u.loom ? "纹章工坊 · 自绣针稿" : "织旗坊",
      `<section class="display-case stitch-room${u.loom ? " stitch-garb" : ""}">
      ${samples(s, u.loom)} ${drawing()} ${hanging(detailTools, u.loom)}
      <footer class="stitch-footer">
        ${button("Code", "织纹码", "分享或导入一幅绣样")}
        ${u.loom ? button("Switch", "恢复初稿", "取回刚进工坊时的针稿，可撤销") : button("Switch", "改用原旗", "可随时换回，保留针稿")}
        <span class="stitch-note" role="status"></span>
        ${button("Back", u.loom ? "返回工坊" : u.fromTour ? "返回远猎" : "返回旗台", "Esc")}
        ${button("Save", "保存并悬挂", "Ctrl + S", 'class="primary"')}
      </footer>
      <dialog class="stitch-dialog" aria-labelledby="stitchTitle"></dialog>
    </section>`,
      true
    );
    const root = document.querySelector(".stitch-room");
    for (const canvas of root.querySelectorAll("[data-pattern]")) {
      A.stitches(canvas.getContext("2d"), W.samples[Number(canvas.dataset.pattern)], 4);
    }
    const copy = root.querySelector("[data-copy=flag]");
    if (copy) A.stitches(copy.getContext("2d"), s.stitch.dots, 7);
    bind(root, s, view, u);
    refresh(root, s, u);
    if (u.loom) FrostLoom.showDraft(g, view, root.querySelector("#mannequin"), u, true);
    else A.preview(view, root.querySelector("#mannequin"), s, u);
  }

  const at = (root, name) => root.querySelector('[data-act="stitch' + name + '"]');
  function paint(canvas, u) {
    const c = canvas.getContext("2d"),
      w = canvas.width,
      p = w / N;
    const field = u.loom
      ? FrostHeraldry.pigments[u.loom.draft.field][1]
      : u.mode < 0
        ? S.colors[u.draft.dye]
        : S.schools[u.mode];
    const grad = c.createLinearGradient(0, 0, w, w);
    grad.addColorStop(0, "#" + field.toString(16).padStart(6, "0") + "69");
    grad.addColorStop(0.6, "#132737");
    grad.addColorStop(1, "#07101d");
    c.fillStyle = "#050a13";
    c.fillRect(0, 0, w, w);
    c.fillStyle = grad;
    c.fillRect(0, 0, w, w);
    c.fillStyle = "#e6fff508";
    for (let i = 0; i < w; i += 6) c.fillRect(0, i, w, 2);
    A.stitches(c, u.weaving.dots, p);
    for (let i = 1; i < N; i++) {
      c.fillStyle = i % 5 ? "#dbf4fb28" : "#ffdf954d";
      c.fillRect(i * p - 1, 0, 2, w);
      c.fillRect(0, i * p - 1, w, 2);
    }
    if (u.mirror) {
      c.strokeStyle = "#ffe3a7c4";
      c.lineWidth = 2;
      c.setLineDash([11, 8]);
      c.beginPath();
      c.moveTo(w / 2, 0);
      c.lineTo(w / 2, w);
      c.stroke();
      c.setLineDash([]);
    }
    if (u.cursor >= 0) {
      const x = u.cursor % N,
        y = Math.floor(u.cursor / N);
      const outline = (col) => {
        c.lineWidth = 5;
        c.strokeStyle = "#0f1924";
        c.strokeRect(col * p, y * p, p, p);
        c.lineWidth = 3;
        c.strokeStyle = "#fbf6ca";
        c.strokeRect(col * p, y * p, p, p);
      };
      outline(x);
      if (u.mirror) outline(N - 1 - x);
    }
  }
  function refresh(root, s, u) {
    const f = u.weaving,
      allowed = W.unlocked(s, f.edge);
    const press = (id, active) => at(root, id).setAttribute("aria-pressed", String(active));
    W.threads.forEach((_, i) => press("Ink:" + i, u.ink === i));
    if (!u.loom) W.edges.forEach((_, i) => press("Edge:" + i, f.edge === i));
    W.samples.forEach((sample, i) => press("Sample:" + i, sample === f.dots));
    for (let i = 0; i < 3; i++) press("Tool:" + i, u.tool === i);
    for (let i = -1; i <= 2; i++) press("View:" + i, u.mode === i);
    press("Mirror", u.mirror);
    press("Wide", u.wide);
    at(root, "Wide").disabled = u.tool === 2;
    at(root, "Undo").disabled = !u.undo.length;
    at(root, "Redo").disabled = !u.redo.length;
    at(root, "Clear").disabled = f.dots === W.blank;
    root.querySelector(".stitch-thread").textContent = W.threads[u.ink];
    root.querySelector(".stitch-thread").style.color = W.colors[u.ink] || "";
    if (u.loom) {
      const empty = f.dots === W.blank;
      const preview = u.mode < 2 && !(u.loom.draft.apply & (1 << (u.mode + 1)));
      at(root, "Switch").disabled = W.same(f, u.original);
      at(root, "Save").disabled = empty;
      at(root, "Save").textContent = "带回工坊";
      if (at(root, "Flag")) at(root, "Flag").setAttribute("aria-pressed", String(f.dots === s.stitch.dots));
      root.querySelector(".stitch-heading").textContent =
        parts[u.mode + 1] + (empty ? " · 上一稿" : preview ? " · 仅供预览" : " · 试穿");
      root.querySelector(".stitch-note").textContent = empty
        ? "针稿为空，右侧暂留上一稿。"
        : u.note || "回到工坊保存纹章。战旗会保留原样。";
      paint(root.querySelector("#stitchCanvas"), u);
      return;
    }
    at(root, "Switch").textContent = f.on ? "改用原旗" : "改用织纹";
    at(root, "Save").disabled = !allowed || W.same(s.stitch, f);
    at(root, "Save").textContent = !f.on ? "保存原旗" : s.flagstaff.level ? "保存并悬挂" : "保存织纹";
    root.querySelector(".stitch-heading").textContent = f.on
      ? W.edges[f.edge] + "绣边 · " + (allowed ? "试挂" : "未获得")
      : "原旗 · 未用织纹";
    root.querySelector(".stitch-note").textContent = !allowed
      ? f.edge === 4
        ? "三旗远猎中，任意一阶点亮 9 盏灯即可解锁九曜。"
        : "三旗远猎 · " + W.rewards[f.edge] + "后可保存" + W.edges[f.edge] + "绣边。"
      : u.note ||
        (!f.on
          ? "原旗保留针稿，再次绘制会启用织纹。"
          : W.same(s.stitch, f)
            ? s.flagstaff.level
              ? "广场与三面出战旗已共用此纹样。"
              : "回旗台免费立旗，即可挂上织纹。"
            : W.same(f, u.original)
              ? "可直接改绘，保存后广场与三面战旗共用。"
              : "尚未保存 · 广场与三面战旗共用此纹样。");
    paint(root.querySelector("#stitchCanvas"), u);
  }
  function remember(u, old, next) {
    if (W.same(old, next)) return;
    u.undo.push(old);
    if (u.undo.length > 48) u.undo.shift();
    u.redo.length = 0;
    u.weaving = next;
    u.note = "";
  }
  function bind(root, s, view, u) {
    const canvas = root.querySelector("#stitchCanvas");
    const dialog = root.querySelector("dialog");
    // Release the six high-resolution swatches when the book is put away.
    dialog.addEventListener("close", () => {
      if (!dialog.open && dialog.querySelector(".stitch-atlas")) dialog.replaceChildren();
    });
    function locate(e) {
      const b = canvas.getBoundingClientRect();
      const clamp = (v) => Math.min(N - 1, Math.max(0, Math.floor(v * N)));
      return clamp((e.clientY - b.y) / b.height) * N + clamp((e.clientX - b.x) / b.width);
    }
    function move(n) {
      const hand = u.hand;
      if (!hand || hand.last === n) return;
      const { tool, base, first, ink } = hand;
      const dots =
        tool === 2
          ? W.fill(base.dots, first, ink, u.mirror)
          : W.stroke(
              tool === 1 ? base.dots : u.weaving.dots,
              tool === 1 ? first : (hand.last ?? first),
              n,
              ink,
              u.wide,
              u.mirror
            );
      hand.last = n;
      u.cursor = n;
      u.weaving = { ...base, on: true, dots };
      paint(canvas, u);
    }
    function finish(cancel = false) {
      if (!u.hand) return;
      const { base } = u.hand;
      u.hand = null;
      if (cancel) u.weaving = base;
      else remember(u, base, u.weaving);
      refresh(root, s, u);
      // Coalesce a whole drag into one texture upload, particularly on
      // software GL where a draw for every pointer sample can stall input.
      if (!W.same(base, u.weaving)) view.inspection?.weave?.();
    }
    function begin(n, erase, id) {
      u.hand = {
        base: u.weaving,
        first: n,
        last: null,
        id,
        ink: erase ? 0 : u.ink,
        tool: erase ? 0 : u.tool,
      };
      move(n);
    }
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener("pointerdown", (e) => {
      if (u.hand || ![0, 2].includes(e.button)) return;
      e.preventDefault();
      canvas.focus({ preventScroll: true });
      canvas.setPointerCapture(e.pointerId);
      begin(locate(e), e.button === 2, e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (u.hand) {
        if (u.hand.id === e.pointerId && u.hand.tool !== 2) move(locate(e));
        return;
      }
      const p = locate(e);
      if (p !== u.cursor) {
        u.cursor = p;
        paint(canvas, u);
      }
    });
    canvas.addEventListener("pointerup", (e) => {
      if (u.hand?.id !== e.pointerId) return;
      if (u.hand.tool !== 2) move(locate(e));
      finish();
    });
    canvas.addEventListener("pointercancel", () => finish(true));
    canvas.addEventListener("lostpointercapture", () => finish());
    canvas.addEventListener("pointerleave", () => {
      if (!u.hand) {
        u.cursor = -1;
        paint(canvas, u);
      }
    });
    canvas.addEventListener("focus", () => {
      if (u.cursor < 0) {
        u.cursor = (N * N - 1) / 2;
        paint(canvas, u);
      }
    });
    canvas.addEventListener("blur", () => {
      finish(true);
      u.cursor = -1;
      paint(canvas, u);
    });
    canvas.addEventListener("keydown", (e) => {
      if (e.metaKey || e.altKey || e.ctrlKey) return;
      if (u.hand) {
        if (e.key === "Escape") {
          e.preventDefault();
          finish(true);
        }
        return;
      }
      const i = u.cursor < 0 ? (N * N - 1) / 2 : u.cursor;
      if (e.key === "ArrowLeft") u.cursor = i % N ? i - 1 : i;
      else if (e.key === "ArrowRight") u.cursor = i % N < N - 1 ? i + 1 : i;
      else if (e.key === "ArrowUp") u.cursor = i >= N ? i - N : i;
      else if (e.key === "ArrowDown") u.cursor = i < N * N - N ? i + N : i;
      else if ([" ", "Enter", "Delete", "Backspace"].includes(e.key)) {
        begin(i, e.key === "Delete" || e.key === "Backspace", -1);
        finish();
      } else return;
      e.preventDefault();
      paint(canvas, u);
    });
  }

  function paper(dialog, u, leave) {
    if (leave) {
      dialog.innerHTML = `<strong id="stitchTitle">舍弃这版针稿？</strong>
        <p>${u.loom ? "离开后还原进来时的纹章。" : "离开后只保留上次保存的旗面。"}</p>
        <div>${button("Cancel", "继续绘制", "", "autofocus")}${button("Leave", "舍弃并返回")}</div>`;
    } else {
      dialog.innerHTML = `<strong id="stitchTitle">织纹码</strong>
        <p>${u.loom ? "织纹码只含图样。想带上配色与应用部位，回工坊复制纹章码。" : "复制这幅图样与绣边，交给另一座港城。不含城镇进度。"}</p>
        <div><input id="stitchOutput" aria-label="当前针稿织纹码" readonly spellcheck="false">${button("Copy", "复制织纹码")}</div>
        <label for="stitchInput">读入其他图样</label>
        <textarea rows="4" id="stitchInput" maxlength="${W.length + 33}" spellcheck="false" autocomplete="off" placeholder="粘贴 WX1. 开头的织纹码" autofocus></textarea>
        <p id="stitchResult" role="status">${u.loom ? "读入只取图样，沿用工坊的金属和边饰。" : "读入后可继续修改。未获得的绣边会换成素金。"}</p>
        <div>${button("Cancel", "返回绘制")}${button("Read", "读入针稿", "Ctrl + Enter", 'class="primary"')}</div>`;
      dialog.querySelector("#stitchOutput").value = W.encode(u.weaving);
    }
    dialog.showModal();
  }
  async function copy(dialog) {
    const field = dialog.querySelector("#stitchOutput"),
      result = dialog.querySelector("#stitchResult");
    field.focus();
    field.select();
    try {
      await navigator.clipboard.writeText(field.value);
      result.textContent = "织纹码已复制。";
    } catch {
      result.textContent = "已选中织纹码，请按 Ctrl + C 复制。";
    }
  }
  function act(g, view, u, cmd, n, actions) {
    const root = document.querySelector(".stitch-room");
    if (!root || !g.town || g.result || g.practice || view.stroll || view.build || u.hand) return;
    const dialog = root.querySelector("dialog"),
      s = g.s,
      f = u.weaving;
    const leave = () =>
      u.loom
        ? actions.show("bag", "loom")
        : u.fromTour
          ? actions.show("mootTour", "stitch")
          : u.fromStaff
            ? actions.show("flagstaff", "stitch")
            : actions.show("flagstaff");
    const index = (length) => Number.isInteger(n) && n >= 0 && n < length;
    if (u.loom && cmd === "stitchEdge") return;
    if (dialog.open && (cmd === "stitchTake" || cmd === "stitchGears")) {
      const clock = cmd === "stitchGears";
      if (!dialog.querySelector(".stitch-atlas") || (!clock && !index(R.names.length))) return;
      // Recheck discovery at selection. Only the editable stitches change,
      // leaving an unfinished border, the undo chain and saved flag intact.
      const dots = clock ? C.gift(s) : R.take(s, n);
      if (!dots) return;
      dialog.close();
      if (f.on && f.dots === dots) return;
      remember(u, f, { ...f, on: true, dots });
      u.note = "已选「" + (clock ? C.emblem : R.names[n]) + "」，可改绘或撤销。";
    } else if (dialog.open) {
      if (cmd === "stitchCancel" || cmd === "stitchBack") return dialog.close();
      if (cmd === "stitchLeave" && at(dialog, "Leave")) {
        dialog.close();
        return leave();
      }
      const input = dialog.querySelector("#stitchInput");
      if (!input) return;
      if (cmd === "stitchCopy") return copy(dialog);
      if (cmd !== "stitchRead") return;
      const parsed = W.decode(input.value);
      if (!parsed) {
        dialog.querySelector("#stitchResult").textContent = "织纹码格式不符或不完整。请重新复制整段。";
        input.focus();
        input.select();
        return;
      }
      const locked = !W.unlocked(s, parsed.edge);
      if (locked || u.loom) parsed.edge = 0;
      dialog.close();
      remember(u, f, parsed);
      u.note = u.loom
        ? "已读入针稿，可改绘或撤销。"
        : locked
          ? "已读入图样，未获得的绣边已换成素金。"
          : "已读入针稿，保存后才会生效。";
    } else if (cmd === "stitchBack") {
      if (!W.same(u.original, f)) return paper(dialog, u, true);
      return leave();
    } else if (cmd === "stitchAtlas") return atlas(dialog, s, u);
    else if (cmd === "stitchCode" || (u.loom && cmd === "stitchReadFlag")) return paper(dialog, u, false);
    else if (u.loom && cmd === "stitchFlag" && flagPattern(s))
      remember(u, f, { ...f, dots: s.stitch.dots });
    else if (u.loom && cmd === "stitchSwitch") remember(u, f, u.original);
    else if (cmd === "stitchSave") {
      if (u.loom) {
        if (FrostLoom.embroider(u.loom, f.dots, u.mode + 1)) return leave();
        return;
      }
      if (W.same(s.stitch, f) || !W.valid({ stitch: f, tour: s.tour })) return;
      s.stitch = { ...f };
      u.original = f;
      A.install(view);
      if (actions.save()) {
        actions.chime();
        u.note = f.on
          ? s.flagstaff.level
            ? "已悬挂，三面出战旗同步换装。"
            : "已保存。回旗台选择「免费立旗」即可悬挂。"
          : "已换回原旗，针稿仍在。";
      } else u.note = "本机未能存档，请导出进度。";
    } else if (cmd === "stitchUndo" || cmd === "stitchRedo") {
      const undo = cmd === "stitchUndo",
        from = undo ? u.undo : u.redo;
      if (!from.length) return;
      (undo ? u.redo : u.undo).push(f);
      u.weaving = from.pop();
      u.note = "";
    } else if (cmd === "stitchView" && Number.isInteger(n) && n >= -1 && n <= 2) {
      if (u.mode === n) return;
      u.mode = n;
      view.inspection?.change?.();
    } else if (cmd === "stitchInk" && index(W.colors.length)) u.ink = n;
    else if (cmd === "stitchTool" && index(3)) u.tool = n;
    else if (cmd === "stitchWide" && u.tool !== 2) u.wide = !u.wide;
    else if (cmd === "stitchMirror") u.mirror = !u.mirror;
    else if (cmd === "stitchEdge" && index(W.edges.length)) remember(u, f, { ...f, on: true, edge: n });
    else if (cmd === "stitchSample" && index(W.samples.length))
      remember(u, f, { ...f, on: true, dots: W.samples[n] });
    else if (cmd === "stitchClear") remember(u, f, { ...f, on: true, dots: W.blank });
    else if (cmd === "stitchSwitch")
      remember(u, f, { ...f, on: !f.on, edge: W.unlocked(s, f.edge) ? f.edge : s.stitch.edge });
    else return;
    if (!W.same(u.weaving, f)) view.inspection?.weave?.();
    refresh(root, s, u);
  }
  function key(u, e, dispatch) {
    if (e.defaultPrevented || e.isComposing) return true;
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.code === "KeyS") e.preventDefault();
    if (u.hand) return true;
    if (document.querySelector(".stitch-dialog[open]")) {
      if (e.key === "Escape" || (ctrl && e.key === "Enter")) {
        e.preventDefault();
        if (!e.repeat) dispatch(e.key === "Escape" ? "stitchCancel" : "stitchRead");
      }
      return true;
    }
    // Do not let the same Escape that opened a confirmation close it
    // again through the browser's built-in <dialog> cancel action.
    if (e.key === "Escape") {
      e.preventDefault();
      if (!e.repeat) dispatch("stitchBack");
      return true;
    }
    if (e.altKey) return true;
    let cmd = "";
    if (ctrl) {
      if (e.code === "KeyZ") cmd = e.shiftKey ? "Redo" : "Undo";
      if (e.code === "KeyY") cmd = "Redo";
      if (e.code === "KeyS") cmd = "Save";
    } else if (/^Digit[0-7]$/.test(e.code)) cmd = "Ink:" + e.code.slice(-1);
    if (cmd) {
      e.preventDefault();
      if (!e.repeat) dispatch("stitch" + cmd);
    }
    // Keep game hotkeys from discarding a draft. Native focus, buttons and
    // text editing still receive their normal browser actions.
    return true;
  }
  return { state, open, page, act, key, tapestry };
})();
