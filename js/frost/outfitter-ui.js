"use strict";
// A local draft inside the sparring dialog. Cancelling must restore the
// previous shortlist, focus, opponents and any partly completed search.
const FrostOutfitterUI = (() => {
  const O = FrostOutfitter,
    slots = FrostArsenal.slots;
  function label(row) {
    return (
      (row.from ? FrostFittings.origins[row.from] + (row.at + 1) : "身上") +
      "　" +
      row.name +
      (row.locked ? " · 锁定" : "") +
      (row.kit ? " · 配装" : "")
    );
  }
  function reason(check) {
    if (!check.issue) return "";
    const slot = slots[check.slot];
    return {
      invalid: "实物清单已变化，请重新试锋。",
      worn: "身上的" + slot + "已锁定。请保留它，或关闭「保护锁定」。",
      locked: "指定的" + slot + "已锁定。请改选，或关闭「保护锁定」。",
      chest: "指定的" + slot + "在私库，请开启「使用私库」或改选。",
      space: "换下已绑定的" + slot + "要放进背包。请留出空位，或改选背包中的装备。",
      pin: "已保留身上的" + slot + "，请取消其中一项。",
    }[check.issue];
  }
  function open(dialog, book, mix, preferred, onEnd) {
    const { groups, room } = O.describe(book);
    const view = document.createElement("section");
    view.className = "sp-request";
    view.setAttribute("aria-labelledby", "sp-request-title");
    view.innerHTML = `<div class="sp-choice-head">
      <h3 id="sp-request-title">指定实物</h3>
      <span>选定的装备每套都会用。其余部位自动试配。</span>
      <button data-wish="chest">使用私库</button>
      <button data-wish="protect">保护锁定</button>
      </div>
      <div class="sp-drawers">${slots
        .map(
          (name, i) => `<div class="sp-drawer">
        <label for="sp-part-${i}">${FrostArmory.icon(i)}<b>${name}</b></label>
        <select data-wear="${i}" id="sp-part-${i}"></select>
        <small></small></div>`
        )
        .join("")}</div>
      <div class="sp-test-note" role="status"></div>
      <div class="sp-choice-end"><button data-wish="clear">全交给试锋</button>
       <button data-wish="preferred">用行装所选</button><i></i>
       <button data-wish="back">取消 <kbd>Esc</kbd></button>
       <button data-wish="run">按指定试配</button>
      </div>`;
    const frame = dialog.querySelector(".sp-frame");
    frame.inert = true;
    dialog.append(view);
    const find = (cmd) => view.querySelector('[data-wish="' + cmd + '"]');
    const items = groups.flat();
    const hint = view.querySelector(".sp-test-note");
    const trial = { pins: mix.pins, chest: mix.chest, protect: mix.protect, chosen: mix.chosen.slice() };
    const stock = items.find((r) => r.id === O.identify(book, preferred));
    function refresh() {
      const check = O.validate(book, trial.pins, trial.chest, trial.protect, trial.chosen);
      let saved = 0;
      for (const [slot, el] of selects.entries()) {
        const pinned = !!(trial.pins & (1 << slot));
        const id = pinned ? slot : trial.chosen[slot];
        const group = groups[slot],
          part = group.find((v) => v.id === id);
        el.value = String(id);
        if (pinned) saved++;
        const box = el.closest(".sp-drawer");
        box.dataset.selected = pinned ? "held" : part ? "fixed" : "";
        box.classList.toggle("sp-invalid", check.slot === slot);
        el.setAttribute("aria-invalid", String(check.slot === slot));
        const base = group[0],
          shown = part || base;
        const tag = part ? Frost.tiers[part.tier] : trial.protect && base.locked ? "锁定保留" : "现穿";
        const note = [
          tag,
          part ? "" : base.name,
          shown.main,
          shown.secondary,
          part?.reserve ? "占 1 格" : "",
        ]
          .filter(Boolean)
          .join(" · ");
        box.querySelector("small").textContent = note;
        box.querySelector("small").title = note;
        el.title = part ? label(part) + "　" + note : note;
      }
      hint.dataset.error = String(!!check.issue);
      hint.textContent =
        reason(check) ||
        `指定 ${check.specified} 件　·　保留身上 ${saved} 件　·　背包需 ${check.reserved} 格，可用 ${room} 格　　试配不会移动装备。`;
      for (const k of ["chest", "protect"]) find(k).setAttribute("aria-pressed", String(trial[k]));
      find("run").disabled = !!check.issue;
    }
    const selects = [...view.querySelectorAll("select")];
    for (const [i, el] of selects.entries()) {
      el.add(new Option("自动挑选", "-1"));
      for (const row of groups[i]) {
        const prefix = row.from ? "" : "保留";
        const detail = [Frost.tiers[row.tier], row.main, row.secondary, row.reserve ? "占 1 格" : ""]
          .filter(Boolean)
          .join(" · ");
        el.add(new Option(prefix + label(row) + "　" + detail, String(row.id)));
      }
      el.onchange = () => {
        const id = Number(el.value);
        if (!Number.isInteger(id) || (id !== -1 && !groups[i].some((v) => v.id === id))) return;
        trial.pins = id === i ? trial.pins | (1 << i) : trial.pins & ~(1 << i);
        trial.chosen[i] = id === i ? -1 : id;
        refresh();
      };
    }
    function close(commit = false) {
      if (!view.isConnected) return;
      view.remove();
      frame.inert = false;
      onEnd(commit ? trial : null);
    }
    find("run").onclick = () => {
      if (!O.validate(book, trial.pins, trial.chest, trial.protect, trial.chosen).issue) close(true);
    };
    find("back").onclick = () => close();
    find("preferred").hidden = !stock;
    if (stock) {
      find("preferred").title = label(stock);
      find("preferred").onclick = () => {
        trial.pins &= ~(1 << stock.slot);
        trial.chosen[stock.slot] = stock.id;
        refresh();
        selects[stock.slot].focus({ preventScroll: true });
      };
    }
    find("clear").onclick = () => {
      trial.pins = 0;
      trial.chosen = O.loose();
      refresh();
    };
    find("chest").disabled = !book.chest;
    find("protect").disabled = !book.protected;
    for (const key of ["chest", "protect"])
      find(key).onclick = () => {
        trial[key] = !trial[key];
        refresh();
      };
    view.onclick = (e) => e.stopPropagation();
    refresh();
    const pinned = trial.chosen.findIndex((id) => id >= 0);
    selects[pinned >= 0 ? pinned : (stock?.slot ?? 0)].focus({ preventScroll: true });
    return { cancel: () => close() };
  }
  return { open, label, reason };
})();
