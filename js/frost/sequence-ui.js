"use strict";
// The same three steps appear on the chosen technique and in the left
// practice card. Resolve bindings at display time, even after a remap.
const FrostSequenceUI = (() => {
  const S = FrostSequence;
  const route =
    '<svg role="presentation" viewBox="0 0 42 42" fill="none" stroke="currentColor" stroke-width="1.55"><path d="M21 1 39 21 21 41 3 21Z" opacity=".38"/><path d="m21 5 3 9-3 13-3-13zM14 22l7 6 7-6M21 29v6M12 12l-3 7 7 8M30 12l3 7-7 8"/><path d="m19 34 2-2 2 2-2 3z" fill="currentColor"/></svg>';
  const steps = ["#f6c981", "#9ee3ff", "#ffab89", "#dcc0ff", "#94f0cb", "#dcc0ff"];
  function panel(g, focus, btn) {
    const q = S.plan(g, focus);
    if (!q) return "";
    const moves = q.steps
      .map(({ id, name }) => {
        const key = id < 4 ? `<kbd data-keycap="${id}">${Frost.skills[id].key}</kbd>` : "";
        return `<span style="--seq:${steps[id]}">${key}${name}</span>`;
      })
      .join('<i aria-hidden="true">›</i>');
    const label = q.cost ? q.cost + " 魔力" : "命中回魔";
    const current = g.practice?.sequence;
    let button;
    if (g.town) button = btn("sequence:" + focus, "演练连招", "sq-go");
    else if (!current) button = '<span class="sq-away">回城可演练</span>';
    else if (current.focus !== focus) button = btn("sequence:" + focus, "改练此招", "sq-go");
    else
      button =
        S.status(g)?.state === "playing"
          ? btn("close", "继续演练", "sq-go")
          : btn("practiceReset", "再练此招", "sq-go");
    return `<section class="sq-invite" aria-label="连招演练">
      ${route}
      <div>
        <div class="sq-steps"><strong>${q.title}</strong>${moves}<em>${label}</em></div>
        <div class="sq-hint"><b>${q.source}</b>${q.tip}</div>
      </div>
      ${button}
    </section>`;
  }
  function value(node, text) {
    if (node.textContent !== text) node.textContent = text;
  }
  const labels = ["J", "Q", "E", "R"];
  function leave(panel) {
    delete panel.dataset.sequence;
    const button = panel.querySelector("[data-go='leave']");
    if (button?.dataset.original) {
      button.firstChild.textContent = button.dataset.original;
      delete button.dataset.original;
    }
  }
  function guide(g, panel, hot = (i) => labels[i]) {
    const q = g.practice.sequence;
    const v = S.status(g);
    const table = panel.querySelector("dl");
    if (!panel.dataset.sequence) {
      const button = panel.querySelector("[data-go='leave']");
      if (button) {
        button.dataset.original = button.firstChild.textContent;
        button.firstChild.textContent = "复盘 ";
      }
      delete panel.dataset.passes;
    }
    const signature = "sequence/" + q.kind;
    if (table.dataset.scenario !== signature) {
      table.dataset.scenario = signature;
      table.innerHTML =
        q.rows
          .map(
            ({ id, name }) =>
              `<dt style="--seq:${steps[id]}">${id < 4 ? "<kbd></kbd>" : "<i aria-hidden='true'>◇</i>"}${name}</dt><dd></dd>`,
          )
          .join("") + `<dt class="sq-guide"><span></span><div><i></i></div></dt><dd class="sq-note"></dd>`;
    }
    if (panel.dataset.sequence !== v.state) panel.dataset.sequence = v.state;
    value(panel.querySelector("strong"), q.title);
    value(panel.querySelector("b"), v.state === "done" ? "连成 · " + q.total : q.stage + " / 3");
    for (let i = 0; i < q.rows.length; i++) {
      const r = q.rows[i];
      const dt = table.children[i * 2],
        dd = dt.nextElementSibling;
      const state = i < q.stage ? "hit" : i === q.stage ? "next" : "later";
      if (dt.dataset.step !== state) dt.dataset.step = state;
      if (r.id < 4) value(dt.firstElementChild, hot(r.id));
      const connected = r.hits ? (r.crit ? (r.hits > 1 ? r.crit : "") + "暴 " : "") + r.damage : "";
      const ready =
        i !== q.stage
          ? "—"
          : r.id === 4
            ? "等来击"
            : r.id === 5
              ? "自动"
              : q.kind === "kindle" && !i
                ? "按住"
                : "出手";
      const receipt = r.id === 4 && q.defense ? "失血 " + q.defense.wound : connected;
      value(dd, receipt || (v.state === "broken" ? "—" : ready));
    }
    value(table.querySelector(".sq-guide span"), v.lines[0]);
    table.querySelector(".sq-guide i").style.transform = "scaleX(" + v.fill.toFixed(3) + ")";
    value(table.querySelector(".sq-note"), v.lines[1]);
  }
  function effects(q, r) {
    const parts = [];
    if (r.id === 4) {
      const d = q.defense;
      if (d?.padding) parts.push("护衬缓冲 " + d.padding);
      if (d?.other) parts.push("其他盾吸收 " + d.other);
    }
    if (r.charge) parts.push(r.charge >= 1 ? "满蓄" : "蓄力 " + Math.round(r.charge * 100) + "%");
    if (r.linked)
      parts.push((r.id === 1 || r.id === 2 ? "热裂" : "导电") + (r.linked > 1 ? " ×" + r.linked : ""));
    if (r.gap) parts.push("穿隙 +" + r.gap + "%");
    if (r.leverage) parts.push("削韧 +" + r.leverage + "%");
    if (r.breach) parts.push("破防" + (r.breach > 1 ? " ×" + r.breach : ""));
    if (r.chip) parts.push("击落甲片 ×" + r.chip);
    if (r.burst) parts.push("含星痕伤害 " + r.burst);
    return parts.length ? "<aside>" + parts.map((text) => "<em>" + text + "</em>").join("") + "</aside>" : "";
  }
  function recap(g) {
    const q = g.practice?.sequence;
    if (!q) return "";
    const v = S.status(g);
    const tag =
      v.state === "done"
        ? "已连成　" + Math.max(0, q.last - q.first).toFixed(2) + " 秒"
        : "已完成 " + q.stage + " / 3";
    const cards = q.rows
      .map((r, i) => {
        const passed = i < q.stage;
        const at = passed ? Math.max(0, r.at - q.first).toFixed(2) + " 秒" : "未完成";
        const title =
          r.id === 4
            ? q.defense
              ? "冰铠吸收 " + q.defense.frost
              : "待接招"
            : r.hits
              ? r.damage + " 伤害"
              : q.pending?.stage === i
                ? v.pending
                  ? "出手中"
                  : "未命中"
                : i === q.stage && g.art.casting.pending.some((p) => p.id === r.id)
                  ? "蓄势中"
                  : "未出手";
        const amount =
          r.id === 4
            ? q.defense
              ? "实际失血 " + q.defense.wound
              : "等来击"
            : r.hits
              ? r.hits + " 击" + (r.crit ? " · " + r.crit + " 暴击" : "")
              : "—";
        return `<li style="--seq:${steps[r.id]}" class="${passed ? "connected" : ""}">
        <div>${r.name}<span>${at}</span></div>
        <b>${title}</b><small>${amount}</small>${effects(q, r)}
      </li>`;
      })
      .join("");
    const proof = v.state === "done" ? v.lines.join("，") + "。" : v.lines[0] + "。";
    const prior = S.previous(g);
    let pace = "";
    if (prior) {
      const delta = Math.round(100 * (q.last - q.first)) - Math.round(100 * prior.duration);
      const note =
        v.state !== "done"
          ? ""
          : delta
            ? "　这次" + (delta < 0 ? "快" : "慢") + " " + (Math.abs(delta) / 100).toFixed(2) + " 秒"
            : "　两次用时相同";
      const wound = prior.wound != null ? " · 失血 " + prior.wound : "";
      pace = `<small class="sq-prior">上次连成　${prior.duration.toFixed(2)} 秒 · ${prior.total} 伤害 · ${prior.crit} 次暴击${wound}${note}</small>`;
    }
    return `<section class="sq-receipt">
      <div><strong>${q.title}　·　${tag}</strong><span>连招伤害 ${q.total}</span></div>
      <ol>${cards}</ol>
      ${pace}
      <small>${proof}　<b>${q.source}</b></small>
      <small>${q.kind === "guard" ? "承伤只计冰铠生效后接下的第一击。" : "从连招首击计时，记录各步末次命中。"}追击、灼烧等另计。继续练习时按 K 可改练。</small>
    </section>`;
  }
  return { panel, guide, leave, recap };
})();
