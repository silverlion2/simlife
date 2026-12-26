"use strict";
// The preview lives entirely inside one wardrobe visit. A helmet shown
// temporarily in the mirror does not change the selected way of wearing it.
const FrostLikenessUI = (() => {
  const N = FrostLikeness;
  const pages = [
    ["轮廓", ["face", "age", "nose", "skin"]],
    ["眉眼", ["eyes", "iris", "brow", "scar"]],
    ["发须", ["hair", "tint", "beard", "beardTone"]],
    ["战妆", ["paint", "ink", "side"]],
  ];
  const titles = {
    helm: "头盔",
    face: "脸型",
    age: "年龄",
    skin: "肤色",
    eyes: "眼型",
    iris: "瞳色",
    brow: "眉型",
    nose: "鼻型",
    hair: "发型",
    tint: "发色",
    beard: "胡须",
    beardTone: "须色",
    scar: "面痕",
    paint: "纹样",
    ink: "颜料",
    side: "位置",
  };
  const svg = (path) =>
    `<svg aria-hidden="true" viewBox="0 0 44 32" fill="none" stroke="currentColor" stroke-width="1.84" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
  const shell = "M10 14C10 1 34 1 34 14M8 14H36M22 6V14";
  const outline = "M11 14L12 23L18 29H26L32 23L33 14";
  const eyes = "M15 16L20 17M24 17L29 16";
  const nose = "M22 17V21L20 22H23";
  const cuts = [
    "",
    "M9 5L16 15M18 19L22 25",
    "M34 16L23 24M30 17L33 21",
    "M12 20L23 18L32 19",
    "M14 20L20 26M16 24L18 22",
    "M35 14L25 22M34 19L26 25",
    "M14 19l.25 .07M18 20l.26 .1M16 22l.25 .05M24 19l.3 .05M28 21l.26 .1M30 19l.34 .05",
    "M15 22a1 1 0 1 0 2 0a1 1 0 1 0 -2 0",
  ];
  const icons = {
    helm: [
      shell + "M10 15L12 25L22 30L32 25L34 15M14 17L22 19L30 17M18 21V24M22 21V26M26 21V24",
      shell +
        "M10 14L8 26L13 24L14 14M34 14L36 26L31 24L30 14M14 23L19 28H25L30 23M17 18H20M24 18H27M22 22V23",
      "M11 15L10 10L13 5L22 2L33 6L35 13L28 10L19 13L21 10L11 15" + outline + eyes + nose,
    ],
    face: [
      "M11 8Q22 1 33 8L32 24L27 29H17L12 24Z",
      "M13 10Q13 3 22 3T31 10L30 22L25 29H19L14 22Z",
      "M10 14C10 0 34 0 34 14Q34 28 22 28T10 14Z",
      "M12 8Q22 2 32 8L34 17L27 27L22 30L17 27L10 17Z M10 17L16 19M34 17L28 19",
      "M11 9Q22 1 33 9L36 17L32 24L26 28H18L12 24L8 17Z",
      "M11 10Q22 0 33 10L31 20L25 28L22 29L19 28L13 20Z",
    ].map((d) => d + eyes + nose),
    age: [
      "M9 14L17 12L30 14L35 18Q22 24 9 14M18 14Q22 23 26 14M10 9Q20 5 34 11",
      "M10 16L20 13L29 14L35 18Q21 24 10 16M18 14Q22 23 26 14M9 9L19 8L33 12M16 22L25 24",
      "M10 16L20 13L28 14L33 18Q21 24 10 16M18 14Q22 23 26 14M10 10L19 8L32 12M14 22L24 24L29 22M33 15L38 13M34 19L38 21M32 22L35 25M14 5H26",
    ],
    nose: [
      "M23 4L13 21L19 24L28 21M22 16Q34 15 29 24M19 24V28",
      "M23 4L20 12L15 15L12 24L17 26L27 21M23 17Q35 16 30 25M18 26V29",
      "M19 6L16 16Q5 22 13 26L22 23L31 26Q39 22 28 16L25 6M16 21L19 22M28 21L25 22",
      "M24 4L20 14C7 18 12 27 19 24L29 22M24 17Q34 16 30 25M19 24V28",
    ],
    eyes: [
      "M5 19Q19 8 38 14Q21 26 5 19M18 14A5 5 0 0 0 28 14",
      "M7 21Q18 10 37 10Q27 25 7 21M17 14A5 5 0 0 0 27 13",
      "M8 19Q23 13 36 17Q22 24 8 19M19 16A4 4 0 0 0 27 16M7 15Q21 8 37 13M18 24H28",
      "M6 17Q22 3 38 17Q22 30 6 17M17 12A6 6 0 1 0 27 12",
      "M6 16Q20 7 38 22Q22 26 6 16M17 14A5 5 0 0 0 27 16",
    ],
    brow: [
      "M6 15L29 13L37 17L29 16L6 18Z",
      "M6 18L30 10L39 12L30 13L8 22Z",
      "M6 19L8 13L26 9L39 15L27 14L8 20Z",
      "M6 18Q21 2 39 18Q21 8 8 21Z",
      "M7 15L24 10L21 14L8 19ZM28 9L39 16L25 13Z",
    ].map((d) => d + "M12 24Q21 19 31 22"),
    hair: [
      "M10 14L8 8L11 8L13 4L17 6L21 3L26 5L30 4L31 8L35 8L34 14L25 11L17 12Z",
      "M10 16Q6 3 24 3Q37 4 34 15L27 9L16 15L19 10ZM26 6L17 9",
      "M10 15L7 8L11 9L9 3L16 6L20 2L25 5L32 2L31 7L37 6L34 15Q22 6 10 15M16 7L17 10M27 6L25 9",
      "M10 15Q4 11 10 7Q10 1 17 5Q22 0 26 5Q34 1 34 9Q39 11 33 15Q29 10 24 14Q20 11 17 14Q13 11 10 15M14 8L16 9M26 8L28 9",
      "M10 15Q10 7 18 7C11 0 32 0 26 7Q34 7 34 15L30 14L27 11L22 13L17 11L14 14ZM15 6L29 5",
      "M10 14Q10 2 22 3Q34 2 34 14L29 10L22 14L15 10ZM16 7L19 11M22 5V12M28 7L25 11M10 13L8 20L10 26M34 13L36 20L34 26",
      "M11 14C10 0 34 0 33 14",
    ].map((d) => d + outline + eyes),
    beard: [
      "M10 6L12 21L18 27H26L32 21L34 6M18 19H26",
      "M10 6L12 21L18 27H26L32 21L34 6M18 19H26M15 17V18M18 23V24M22 22V23M26 23V24M29 17V18",
      "M10 6L12 21L18 27H26L32 21L34 6M18 21H26M8 13Q10 19 17 13Q22 10 27 13Q34 19 36 13Q34 24 22 15Q10 24 8 13",
      "M10 6L12 21L18 26M34 6L32 21L26 26M16 22L22 30L28 22ZM15 18Q22 9 29 18",
      "M10 6L10 22L18 29H26L34 22V6L29 17L22 13L15 17ZM16 21L22 17L28 21ZM15 22L20 26M29 22L24 26",
      "M10 5L12 17L20 27H24L32 17L34 5L28 13L22 10L16 13ZM16 16L22 13L28 16ZM18 25H26M22 19V23",
    ].map((d) => d + "M22 5L20 10H23"),
    scar: cuts.map((d) => "M11 14C10 0 34 0 33 14" + outline + eyes + d),
    paint: N.marks.map((paths, i) =>
      i
        ? paths.map((path) => "M" + path.map(([x, y]) => x + " " + y).join("L")).join("")
        : "M11 14C10 0 34 0 33 14" + outline + eyes + nose,
    ),
    side: ["M14 21L18 19M26 19L30 21", "M26 19L30 21", "M14 21L18 19"].map(
      (line) => "M11 14C10 0 34 0 33 14" + outline + eyes + line,
    ),
  };
  const styles = [
    { face: 3, age: 1, skin: 3, nose: 1, eyes: 2, iris: 2, brow: 4, hair: 2, tint: 2, beard: 4, scar: 1 },
    { face: 5, age: 0, skin: 5, nose: 2, eyes: 1, iris: 1, brow: 3, hair: 5, tint: 0, beard: 0, scar: 2 },
    { face: 1, age: 2, skin: 1, nose: 1, eyes: 4, iris: 6, brow: 2, hair: 4, tint: 7, beard: 5, scar: 5 },
    { face: 4, age: 1, skin: 7, nose: 2, eyes: 3, iris: 0, brow: 0, hair: 3, tint: 1, beard: 3, scar: 3 },
    { face: 2, age: 0, skin: 4, nose: 3, eyes: 0, iris: 4, brow: 1, hair: 0, tint: 3, beard: 2, scar: 0 },
    { face: 0, age: 1, skin: 2, nose: 0, eyes: 1, iris: 3, brow: 2, hair: 6, tint: 5, beard: 1, scar: 4 },
  ];
  const active = (on) => (on ? "active" : "");
  const wornName = (look) => N.labels.helm[look.helm];
  function entry(g, btn) {
    const look = N.read(g.s);
    const caption = g.town ? wornName(look) : "回港定制";
    return btn(
      "portraitOpen",
      svg(icons.helm[2]) + "骑士面貌<small>" + caption + "</small><b>›</b>",
      "kn-entry",
      !g.town,
    );
  }
  const gate = (i) => "首通" + Frost.zones[i - 2].name;
  const tone = (c) => "#" + c.toString(16).padStart(6, "0");
  function row(s, u, key) {
    const k = u.draft[key];
    const name = N.labels[key][k];
    const palette = N.tones[key];
    const title = titles[key];
    const picks = N.labels[key]
      .map((name, i) => {
        const follows = key === "beardTone" && !i;
        const locked = key === "paint" && !N.unlocked(s, i);
        const muted = (key === "ink" || key === "side") && !u.draft.paint;
        const color = follows ? N.tones.tint[u.draft.tint] : palette?.[i];
        const icon = palette
          ? `<i aria-hidden="true" style="--pigment:${tone(color)}${key === "ink" ? ";--stroke:" + tone(N.trim[i]) : ""}"></i>`
          : svg(icons[key][i]);
        const command = key === "helm" ? "portraitHelm" : "portraitField";
        const note = locked ? " · 试绘，" + gate(i) + "解锁" : "";
        return `<button data-act="${command}:${key === "helm" ? i : N.fields.indexOf(key) * 10 + i}" aria-label="${title} · ${name}${note}"
        aria-pressed="${k === i}" tabindex="${k === i ? 0 : -1}" class="${active(k === i)}${locked ? " kn-locked" : ""}" ${muted ? "disabled" : ""} title="${name}${note}">${icon}<span>${name}</span></button>`;
      })
      .join("");
    return `<div class="kn-row kn-${key}${palette ? " kn-pigments" : ""}">
      <div class="kn-caption"><b>${title}</b><span>${name}</span></div>
      <div class="kn-picks" role="group" aria-label="${title}" style="--choices:${N.labels[key].length}">${picks}</div>
    </div>`;
  }
  function origin(s, u) {
    const id = u.draft.paint;
    const locked = !N.unlocked(s, id);
    const text = !id
      ? "素面不涂颜料。选纹样后可调色，也可只绘一侧。"
      : id === 1
        ? "港口水手的归航记号，出发前即可使用。"
        : gate(id) + (locked ? "后可用。目前仅可试绘。" : "所得，跟随面貌保存。");
    return `<div class="kn-row kn-origin"><div class="kn-caption"><b>来历</b><span>${locked ? "未解锁" : "已拥有"}</span></div><div>${text}</div></div>`;
  }
  const visible = (s, u) => {
    const look = u.compare ? N.read(s) : u.draft;
    return u.peek ? { ...look, helm: 2 } : look;
  };
  const changed = (s, u) => !N.same(N.read(s), u.draft);
  function caption(s, u) {
    const name = u.compare ? "保存前" : changed(s, u) ? "试装" : "当前";
    const look = u.compare ? N.read(s) : u.draft;
    const helm = u.peek && look.helm !== 2 ? "临时摘盔" : wornName(look);
    return `<strong>${name}</strong><i>◇</i><span>${helm}</span>`;
  }
  function controls(s, u, btn) {
    const page = pages[u.page];
    const dirty = changed(s, u);
    const helm = wornName(u.draft);
    const locked = !N.unlocked(s, u.draft.paint);
    const tab = pages
      .map(
        ([name], i) =>
          `<button data-act="portraitPage:${i}" aria-pressed="${i === u.page}" class="${active(i === u.page)}">${name}</button>`,
      )
      .join("");
    const line = u.compare
      ? "正在对照已保存的面貌，继续编辑可返回试装。"
      : locked
        ? `战妆「${N.labels.paint[u.draft.paint]}」尚未解锁，请在战妆页改选后保存。`
        : u.page === 2 && !u.draft.beard && u.draft.beardTone
          ? "净面不显示须色，选一种胡须即可查看染色效果。"
          : u.peek && u.draft.helm !== 2
            ? `临时摘盔仅供预览，保存后佩戴${helm}。`
            : u.draft.helm === 0
              ? "全盔遮住面貌。编辑时会临时摘盔，保存后仍戴全盔。"
              : u.draft.helm === 1
                ? "露面盔沿用身上的盔饰和染色，发型收在头盔内。"
                : "头盔仍穿戴在身，防御、符石和战徽效果照常生效。";
    return `<div class="kn-choice">
      ${row(s, u, "helm")}
      <nav class="kn-tabs" aria-label="编辑部位">${tab}${btn("portraitTry", "换个样貌", "kn-try")}</nav>
      <div class="kn-parts">${page[1].map((k) => row(s, u, k)).join("")}${u.page === 3 ? origin(s, u) : ""}</div>
      <p role="status">${line}</p>
      <div class="kn-edit">
        <button data-act="portraitUndo" title="撤销 Ctrl + Z" aria-label="撤销" ${!u.undo.length ? "disabled" : ""}>↶</button>
        <button data-act="portraitRedo" title="重做 Ctrl + Y" aria-label="重做" ${!u.redo.length ? "disabled" : ""}>↷</button>
        ${btn("portraitReset", "恢复初始", "", N.same(u.draft, N.base))}
        ${btn("portraitBack", dirty ? "放弃修改" : "返回行装")}
        ${btn("portraitSave", "保存 · " + helm, "primary", !dirty || u.compare || locked)}
      </div>
    </div>`;
  }
  const trialText = (quiet, playing) =>
    quiet ? (playing ? "平静神态" : "戒备神态") : playing ? "结束试演" : "神态试演";
  function switches(s, u, btn, quiet) {
    const look = u.compare ? N.read(s) : u.draft;
    const peek = u.peek && look.helm !== 2;
    const ready = u.close && !!visible(s, u).helm;
    const tip = !ready
      ? "面部近景露出面容后可查看"
      : quiet
        ? "静稳模式可切换平静与戒备的定格神态"
        : "预览骑士凝视、招架和缓劲时的动作";
    const toggle = (action, text, on, disabled) =>
      `<button data-act="${action}" class="${active(on)}" aria-pressed="${on}" ${disabled ? "disabled" : ""}>${text}</button>`;
    return (
      btn("portraitScale", u.close ? "查看全身" : "面部近景") +
      `<button data-act="portraitTrial" title="${tip}" aria-pressed="${u.playing}" class="${active(u.playing)}"
        ${ready ? "" : "disabled"}>${trialText(quiet, u.playing)}</button>` +
      toggle("portraitPeek", peek ? "戴回头盔" : "临时摘盔", peek, look.helm === 2) +
      toggle("portraitCompare", u.compare ? "返回试装" : "对照原貌", u.compare, !changed(s, u))
    );
  }
  const signature = (s, u) => Number(u.close) + "|" + N.key(visible(s, u));
  function panel(g, view, state, { title, btn, detailTools }) {
    const s = g.s,
      u = state.likeness;
    const look = visible(s, u);
    const quiet = view.feedback === 0;
    u.playing = false;
    const focus = view.inspection?.salon;
    const angle = typeof focus === "boolean" ? view.inspection.angle() : -0.147;
    const crop = focus === u.close ? view.inspection.crop?.() : undefined;
    title(
      "骑士面貌",
      `<div class="display-case armory kn-salon">
      <section class="showpiece kn-stage${u.close ? " kn-close" : ""}">
        ${detailTools}
        <div class="kn-title">${caption(s, u)}</div>
        <canvas id="mannequin" width="880" height="956" tabindex="0"
          aria-label="骑士面貌，拖动或左右方向键旋转，滚轮或加减键缩放，按 0 复位。"></canvas>
        <div class="rotate"><button data-act="spin:-1" aria-label="向左旋转">↶</button>
          <span>拖动旋转　·　滚轮缩放</span>
          <button data-act="spin:1" aria-label="向右旋转">↷</button></div>
        <div class="kn-switch">${switches(s, u, btn, quiet)}</div>
      </section>
      <section class="kn-slate">${controls(s, u, btn)}</section>
    </div>`,
      true,
    );
    const canvas = document.getElementById("mannequin");
    if (canvas.clientWidth && canvas.clientHeight) {
      const ratio = canvas.clientWidth / canvas.clientHeight;
      canvas.width = Math.round(canvas.height * Math.min(1.47, Math.max(0.89, ratio)));
    }
    view.preview(
      canvas,
      u.close ? { part: 4, portrait: true, audition: true } : null,
      FrostLivery.wear(s),
      { ...s.tide, previewFace: look },
      angle,
      crop,
    );
    if (view.inspection) view.inspection.salon = u.close;
    const setPlaying = (on) => {
      if (!canvas.isConnected) return;
      u.playing = on;
      const button = canvas.parentElement.querySelector('[data-act="portraitTrial"]');
      button.classList.toggle("active", on);
      button.setAttribute("aria-pressed", String(on));
      button.textContent = trialText(quiet, on);
    };
    u.trial = () => {
      if (!look.helm || !view.inspection?.salon) return;
      setPlaying(!u.playing);
      if (quiet || !u.playing) {
        view.inspection.study({ rehearsal: u.playing ? 0.319 : 0 });
        return;
      }
      view.inspection.replay((fraction) => {
        if (fraction >= 1) setPlaying(false);
        return { rehearsal: fraction };
      }, Art.likeness.duration);
    };
    // Return to the neutral sculpt before a turntable drag interrupts
    // an animation. A deliberately chosen still remains inspectable.
    canvas.addEventListener(
      "pointerdown",
      () => {
        if (u.playing && !quiet) u.trial();
      },
      { capture: true },
    );
    const stamp = signature(s, u);
    u.redraw = () => {
      const host = document.querySelector(".kn-salon");
      if (!host || stamp !== signature(s, u)) return false;
      host.querySelector(".kn-title").innerHTML = caption(s, u);
      host.querySelector(".kn-switch").innerHTML = switches(s, u, btn, quiet);
      host.querySelector(".kn-slate").innerHTML = controls(s, u, btn);
      return true;
    };
  }
  function leave(state) {
    if (state.likeness) N.cancel(state.likeness);
    state.likeness = null;
  }
  function edit(g, u, cmd, n) {
    const old = u.draft;
    switch (cmd) {
      case "portraitPage":
        if (!Number.isInteger(n) || !pages[n]) return false;
        u.page = n;
        break;
      case "portraitField": {
        const k = N.fields[Math.floor(n / 10)];
        if (!pages[u.page][1].includes(k) || !N.change(u, { [k]: n % 10 })) return false;
        if (!u.draft.helm || (k === "hair" && u.draft.helm === 1)) u.peek = true;
        break;
      }
      case "portraitTry": {
        let k = u.recipe ?? 0;
        if (!N.change(u, { ...styles[k], beardTone: 0 })) {
          k = (k + 1) % styles.length;
          N.change(u, { ...styles[k], beardTone: 0 });
        }
        u.recipe = (k + 1) % styles.length;
        if (!u.draft.helm) u.peek = true;
        break;
      }
      case "portraitHelm":
        if (!N.value("helm", n)) return false;
        N.change(u, { helm: n });
        u.compare = false;
        u.peek = false;
        break;
      case "portraitReset":
        N.change(u, Object.fromEntries(N.fields.map((k) => [k, N.base[k]])));
        u.peek = false;
        break;
      case "portraitUndo":
      case "portraitRedo":
        if (!N.back(u, cmd === "portraitRedo")) return false;
        if (old.helm !== u.draft.helm) u.peek = false;
        else if (!u.draft.helm || (u.draft.helm === 1 && old.hair !== u.draft.hair)) u.peek = true;
        break;
      case "portraitCompare":
        if (!changed(g.s, u)) return false;
        u.compare = !u.compare;
        break;
      case "portraitPeek":
        if ((u.compare ? N.read(g.s) : u.draft).helm === 2) return false;
        u.peek = !u.peek;
        break;
      case "portraitScale":
        u.close = !u.close;
        break;
      default:
        return false;
    }
    return true;
  }
  function act(g, view, state, cmd, n, { display, save, say, chime, content }) {
    const u = state.likeness;
    const prior = document.activeElement?.dataset?.act;
    const top = content.scrollTop;
    let target = prior;
    if (cmd === "portraitOpen") {
      if (u || state.loom || state.livery || !g.town) return;
      const next = N.open(g);
      if (!next) return;
      next.peek = !next.draft.helm;
      state.likeness = next;
      target = "portraitHelm:" + next.draft.helm;
    } else if (!u) return;
    else if (cmd === "portraitTrial") return u.trial?.();
    else if (cmd === "portraitSave") {
      if (u.compare || !N.commit(g, u)) return;
      state.likeness = null;
      view.dress();
      save();
      chime();
      say("骑士面貌已保存　·　" + wornName(N.read(g.s)));
    } else if (cmd === "portraitBack") {
      leave(state);
    } else {
      if (!edit(g, u, cmd, n)) return;
      if (cmd === "portraitField" || cmd === "portraitHelm") target = cmd + ":" + n;
    }
    if (!state.likeness?.redraw?.()) display();
    content.scrollTop = u && state.likeness ? top : 0;
    const enabled = [...content.querySelectorAll("button:not(:disabled)")];
    const focus =
      enabled.find((el) => el.dataset.act === (state.likeness ? target : "portraitOpen")) ||
      enabled.find((el) => el.dataset.act === "portraitPage:" + state.likeness?.page);
    focus?.focus({ preventScroll: true });
  }
  function key(e, act) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && ["KeyZ", "KeyY"].includes(e.code)) {
      e.preventDefault();
      if (!e.repeat) act(e.code === "KeyY" || e.shiftKey ? "portraitRedo" : "portraitUndo");
      return true;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key))
      return false;
    const group = e.target?.closest?.(".kn-picks,.kn-tabs");
    if (!group) return false;
    const items = [...group.querySelectorAll("button:not(.kn-try)")],
      at = items.indexOf(e.target);
    if (at < 0) return false;
    e.preventDefault();
    if (!e.repeat) {
      const next =
        e.key === "Home"
          ? 0
          : e.key === "End"
            ? items.length - 1
            : (at + (e.key === "ArrowRight" ? 1 : -1) + items.length) % items.length;
      items[next].focus({ preventScroll: true });
      act(items[next].dataset.act);
    }
    return true;
  }
  return { entry, panel, leave, act, key };
})();
