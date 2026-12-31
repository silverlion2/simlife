"use strict";
// Pending dye baths, imported patterns and undo history live only on the
// working table. Painting the loadout is the one persistent operation.
const FrostLoom = (() => {
  const H = FrostHeraldry,
    E = Art.emblems;
  const places = ["披风", "盾牌", "城旗"];
  const previews = [...places.map((s) => s + "特写"), "全身试穿"];
  const names = ["徽记", "分色", "主色", "辅色", "金属", "边饰", "应用"];
  const css = (c) => "#" + c.toString(16).padStart(6, "0");
  function entry(s, btn) {
    const n = s.bastion.device;
    const d = H.read(n) || H.initial();
    return btn(
      "loomOpen",
      E.icon(d) +
        "纹章工坊 <small>" +
        (n ? H.name(d) + " · " + H.threads[d.metal][0] : "披风 · 盾牌 · 城旗") +
        "</small><b>›</b>",
      "loom-open"
    );
  }
  function open(s, slot) {
    return {
      draft: H.read(s.bastion.device) || H.initial(),
      past: [],
      future: [],
      sample: slot === 9 ? 1 : 0,
      crop: null,
      remove: false,
    };
  }
  function remember(u, d) {
    const prev = H.encode(u.draft);
    if (prev === H.encode(d)) return;
    u.past.push(prev);
    if (u.past.length > 32) u.past.shift();
    u.future = [];
    u.draft = d;
  }
  // The editor borrows a copy of this working design. Accepting its
  // stitches is one undoable change in the armoury, never a save.
  function embroider(loom, dots, sample) {
    if (!loom || !Number.isInteger(sample) || sample < 0 || sample >= previews.length) return false;
    const d = { ...loom.draft, symbol: 0, dots };
    const code = H.encode(d);
    if (!dots || !H.valid(code)) return false;
    remember(loom, d);
    if (loom.sample !== sample) loom.crop = null;
    loom.remove = false;
    loom.sample = sample;
    return true;
  }
  function display(s, d, sample) {
    const code = H.encode(d);
    const focus = sample < 3 && !(d.apply & (1 << sample));
    const next =
      sample === 0
        ? { part: 8 }
        : sample === 1
          ? { part: 9 }
          : sample === 2
            ? { part: 8, deviceFlag: code }
            : null;
    return {
      next,
      focus,
      regalia: {
        ...s.tide,
        ...s.bastion,
        device: focus ? H.encode({ ...d, apply: d.apply | (1 << sample) }) : code,
      },
    };
  }
  function showDraft(g, view, canvas, u, reset = false) {
    const sample = u.mode + 1;
    // Keep the last non-empty design on the stand while the needle is
    // lifted. A blank draft cannot be saved or encoded as an emblem.
    if (u.weaving.dots !== FrostStitch.blank) u.lastPattern = u.weaving.dots;
    else if (!reset) return;
    const d = { ...u.loom.draft, dots: u.lastPattern, symbol: 0 };
    const { next, regalia } = display(g.s, d, sample);
    const crop = reset ? null : view.inspection?.crop?.();
    view.preview(
      canvas,
      next,
      FrostLivery.wear(g.s),
      regalia,
      crop?.angle ?? (sample === 3 ? Math.PI : null),
      crop
    );
    view.inspection.weave = () => showDraft(g, view, canvas, u);
    view.inspection.change = () => showDraft(g, view, canvas, u, true);
  }
  function menu(g, view, state, worn, { title, btn, detailTools }) {
    const u = state.loom,
      d = u.draft,
      code = H.encode(d),
      old = g.s.bastion.device;
    const raw = H.ticket(code);
    const select = (key, i, caption, ink = "", label = caption) => {
      const on =
        key === "sample"
          ? i === u.sample
          : key === "apply"
            ? !!(d.apply & (1 << i))
            : d[key] === i && !(key === "symbol" && d.dots);
      return `<button data-act="loom${key}:${i}" aria-pressed="${on}" class="${on ? "chosen" : ""}" title="${label}" aria-label="${label}" ${ink}>${caption}</button>`;
    };
    const row = (key, list, fn) =>
      `<section class="loom-${key}"><h3>${names[H.keys.indexOf(key)]}</h3><div class="loom-row" role="group" aria-label="${names[H.keys.indexOf(key)]}">${list.map(fn).join("")}</div></section>`;
    const colors = (key, values) =>
      row(key, values, ([name, color], i) =>
        select(key, i, `<i></i><span>${name}</span>`, `style="--color:${css(color)}"`, name)
      );
    const { next, focus, regalia } = display(g.s, d, u.sample);
    const canDraw =
      g.town && !g.result && !g.practice && !view.south && !view.stroll && !view.build && !view.frozen;
    const head = u.remove
      ? "卸下后恢复装备原有花纹和城旗。"
      : g.town
        ? d.dots
          ? "将针稿和配色一起保存。改画战旗时，已存的纹章仍会保留。"
          : "外观不影响属性，保存后可记入配装。"
        : "副本中可试穿，回到霜港后保存。";
    title(
      "纹章工坊",
      `<div class="display-case armory loom">
      <section class="showpiece outfit-preview">
        ${detailTools}
        <div class="level-banner"><span>${H.threads[d.metal][0]}　·　${H.name(d)}</span>　${focus ? "仅供预览" : code === old ? "已佩戴" : "试样"}</div>
        <canvas id="mannequin" width="974" height="1062" tabindex="0" aria-label="纹章模型，拖动旋转，滚轮缩放"></canvas>
        <div class="rotate">${btn("spin:-1", "↶")}<span>拖动旋转　·　滚轮缩放</span>${btn("spin:1", "↷")}</div>
        <div class="loom-row loom-samples" role="group" aria-label="查看样式">${previews.map((q, j) => select("sample", j, q)).join("")}</div>
      </section>
      <section class="gear-list loom-choices">
        <div class="loom-header">${btn("loomBack", "‹　骑士行装")}${canDraw ? btn("loomNeedle", d.dots ? "改绘针稿" : "自绣纹章", "loom-needle") : `<span>${H.divisions[d.division]}　·　${H.trims[d.trim]}</span>`}
        ${btn("loomUndo", "撤销", "", !u.past.length)}${btn("loomRedo", "重做", "", !u.future.length)}</div>
        ${row("symbol", H.symbols, (name, i) => select("symbol", i, E.icon({ ...d, symbol: i, dots: undefined }) + "<span>" + name + "</span>", "", name))}
        ${row("division", H.divisions, (name, i) => select("division", i, E.icon({ ...d, division: i }, "division") + "<span>" + name + "</span>", "", name))}
        ${colors("field", H.pigments)}
        ${colors("counter", H.pigments)}
        ${colors("metal", H.threads)}
        ${row("trim", H.trims, (name, i) => select("trim", i, name))}
        ${row("apply", places, (name, i) => select("apply", i, (d.apply & (1 << i) ? "◆　" : "◇　") + name, "", name))}
        <div class="loom-code"><label for="loomCode">纹章码</label>
          <input type="text" spellcheck="false" autocomplete="off" maxlength="${FrostStitch.length + 42}" id="loomCode" data-submit="loomRead" value="${raw}" title="粘贴纹章码，按回车试穿。自绣纹章的长码区分大小写。">
          ${btn("loomCopy", "复制")}${btn("loomRead", "导入试穿")}
        </div>
        <div class="loom-status" role="status">${head}</div>
        <div class="loom-foot">
          ${
            u.remove
              ? btn("loomCancel", "取消") + btn("loomClear", "确认卸下", "primary", !g.town)
              : btn("loomRevert", "还原") +
                btn("loomRemove", "卸下纹章", "", !old || !g.town) +
                btn("loomSave", code === old ? "已保存" : "保存纹章", "primary", !g.town || code === old)
          }
        </div>
      </section>
    </div>`,
      true
    );
    view.preview(
      document.querySelector("#mannequin"),
      next,
      worn,
      regalia,
      u.crop?.angle ?? (u.sample === 3 ? Math.PI : null),
      u.crop
    );
    const input = document.querySelector("#loomCode");
    input.addEventListener("focus", () => input.select());
    input.addEventListener("input", () => {
      input.setCustomValidity("");
    });
  }
  async function copy(code, say) {
    const text = H.ticket(code);
    const field = document.querySelector("#loomCode");
    field.value = text;
    try {
      await navigator.clipboard.writeText(text);
      say(text.length > 9 ? "已复制自绣纹章码　·　包含针稿、配色与应用部位" : "纹章码已复制　·　" + text);
    } catch {
      field.focus();
      field.select();
      say("已选中纹章码，按 Ctrl + C 复制");
    }
  }
  function act(g, view, state, cmd, n, { say, chime }) {
    const u = state.loom;
    if (cmd === "loomOpen") {
      state.loom = open(g.s, state.slot);
      return "draw";
    }
    if (!u) return;
    const d = u.draft;
    u.crop = view.inspection?.crop?.();
    if (cmd === "loomBack") state.loom = null;
    else if (cmd === "loomCopy") {
      copy(H.encode(u.draft), say);
      return;
    } else if (cmd === "loomRemove" && g.town && g.s.bastion.device) {
      u.remove = true;
      return "draw";
    } else if (cmd === "loomCancel" || cmd === "loomRevert") {
      if (cmd === "loomRevert") remember(u, H.read(g.s.bastion.device) || H.initial());
    } else if (cmd === "loomRead") {
      const target = document.querySelector("#loomCode");
      const load = H.unpack(target.value);
      if (!load) {
        target.focus();
        target.setCustomValidity("请核对 FH 开头的完整纹章码。自绣长码区分大小写。");
        target.reportValidity();
        return;
      }
      remember(u, H.read(load));
      say("试穿中　·　保存后生效");
    } else if (cmd === "loomUndo" || cmd === "loomRedo") {
      const [a, b] = cmd === "loomUndo" ? [u.past, u.future] : [u.future, u.past];
      if (!a.length) return;
      b.push(H.encode(d));
      u.draft = H.read(a.pop());
    } else if (cmd === "loomClear" || cmd === "loomSave") {
      if (cmd === "loomClear" && !u.remove) return;
      const code = cmd === "loomClear" ? 0 : H.encode(d);
      if (!H.paint(g, code)) return;
      view.dress();
      if (!code) state.loom = null;
      u.remove = false;
      chime();
      say(code ? "纹章已保存　·　" + H.name(d) : "纹章已卸下");
      return "save";
    } else {
      if (!Number.isInteger(n) || n < 0) return;
      const key = cmd.slice(4);
      if (key === "sample" && previews[n]) {
        u.sample = n;
        u.crop = null;
      } else if (key === "apply" && places[n]) {
        const mask = d.apply ^ (1 << n);
        if (!mask) {
          say("至少选择一处，也可以卸下纹章");
          return;
        }
        remember(u, { ...d, apply: mask });
      } else if (key === "symbol" && n < H.symbols.length) {
        const design = { ...d, symbol: n };
        delete design.dots;
        remember(u, design);
      } else if (key !== "apply" && n < H.sizes[H.keys.indexOf(key)]) remember(u, { ...d, [key]: n });
      else return;
    }
    u.remove = false;
    return "draw";
  }
  function key(e, dispatch) {
    if (e.ctrlKey && !e.altKey && ["KeyZ", "KeyY"].includes(e.code)) {
      e.preventDefault();
      if (!e.repeat) dispatch(e.code === "KeyY" || e.shiftKey ? "loomRedo" : "loomUndo");
      return true;
    }
    const row = e.target.closest?.(".loom-row");
    if (!row || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.code)) return false;
    const keys = [...row.querySelectorAll("button:not(:disabled)")];
    const i = keys.indexOf(e.target);
    const j =
      e.code === "Home"
        ? 0
        : e.code === "End"
          ? keys.length - 1
          : (i + (e.code === "ArrowLeft" ? -1 : 1) + keys.length) % keys.length;
    e.preventDefault();
    keys[j]?.focus();
    return true;
  }
  return { entry, menu, act, key, embroider, showDraft };
})();
