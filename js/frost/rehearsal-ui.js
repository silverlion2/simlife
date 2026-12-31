"use strict";
const FrostRehearsalUI = (() => {
  const R = FrostRehearsal,
    A = FrostAutoBattle;
  const precise = (ms) => (ms / 1000).toFixed(2) + " 秒";
  const mode = (id) => A.modes[id].name;
  function reset(t) {
    if (t.test) R.cancel(t.test);
    t.test = null;
  }
  function action(g, t, cmd, n) {
    const r = t.test;
    if (!r) {
      if (cmd !== "abTry" || t.risk || t.series) return "";
      t.test = R.start(g, t.offer, t.draft);
      return t.test ? "abBack" : "abTry";
    }
    if (cmd === "abBack" || cmd === "abTry") {
      reset(t);
      return "abTry";
    }
    if (r.failed || !r.rows) return "";
    if (cmd === "abAim" && R.select(r, n)) return cmd + ":" + n;
    if (cmd === "abPick" && r.rows[n]?.wins) {
      r.choice = n;
      return cmd + ":" + n;
    }
    if ((cmd === "abAccept" || cmd === "abApply") && r.choice >= 0) {
      if (!R.valid(g, t.offer, t.draft, r)) {
        r.failed = true;
        return "abBack";
      }
      t.draft.mode = r.choice;
      reset(t);
      return cmd === "abApply" ? "launch" : "abTry";
    }
    return "";
  }
  function key(e, t, act) {
    const r = t.test;
    if (!r) {
      if (e.code !== "KeyC" || !t.offer || t.risk || t.series) return false;
      e.preventDefault();
      if (!e.repeat) act("abTry");
      return true;
    }
    if (["Tab", "Enter", "NumpadEnter", "Space"].includes(e.code)) return false;
    const k = e.code;
    let cmd = { Escape: "abBack", F8: "abBack", KeyC: "abBack", F7: "abApply", KeyY: "abAccept" }[k];
    if (/^Digit[1-4]$/.test(k)) cmd = "abPick:" + (Number(k.at(-1)) - 1);
    if (k === "ArrowLeft" || k === "ArrowRight")
      cmd = "abAim:" + ((r.goal + (k === "ArrowRight" ? 1 : 2)) % 3);
    if (cmd) {
      e.preventDefault();
      if (!e.repeat) act(cmd);
    }
    return true;
  }
  function progress(g, t, content) {
    const r = t.test;
    if (!r || r.failed || r.rows) return false;
    if (document.hidden) return false;
    if (R.step(r, performance.now() + 8)) {
      if (!R.valid(g, t.offer, t.draft, r)) r.failed = true;
      return true;
    }
    const bar = content.querySelector(".rh-loading progress");
    if (bar && bar.value !== r.done) {
      bar.value = r.done;
      bar.nextElementSibling.textContent = r.done + " / " + r.total + " 场";
    }
    return false;
  }
  function detail(sample, i, paused) {
    return (
      "第 " +
      (i + 1) +
      " 场　" +
      (paused ? "小队暂停" : "远征进度 " + Math.round((i * 100) / R.count) + "% 起步") +
      "　" +
      (sample.expired ? "超时" : sample.win ? precise(sample.ms) : "战败") +
      "　最低生命 " +
      (sample.life / 10).toFixed(1) +
      "%　饮药 " +
      sample.bottles +
      (sample.lights ? "　亮灯 " + sample.lights : "")
    );
  }
  function results(t, r, buttons) {
    const { btn } = buttons;
    const choice = r.choice;
    const best = R.pick(r.rows, r.goal, r.light);
    const picked = choice >= 0;
    const reserve = r.goal === 2;
    const rule =
      "先比胜场" +
      (r.light ? "和双灯胜场" : "") +
      "，再" +
      [
        "选通关中位用时更短的战术。",
        "选最低剩余生命更高的战术。",
        "选饮药少的战术。用药一样，选最慢一场用时更短的。",
      ][r.goal];
    const lead = best < 0 ? "本次没有通关。可调整战术或阶数再试。" : rule;
    const caption = [
      "战术",
      "胜场" + (r.light ? " / 双灯" : ""),
      reserve ? "最长用时" : "中位用时",
      "最低生命",
      "共饮药",
    ];
    const rows = r.rows
      .map((q) => {
        const title = q.samples.map((s, i) => detail(s, i, r.paused)).join("\n");
        return `<button class="rh-line" data-act="abPick:${q.mode}" aria-pressed="${q.mode === choice}"
      data-recommended="${q.mode === best}" ${q.wins ? "" : "disabled"} title="${title}">
      <span><kbd>${q.mode + 1}</kbd>${mode(q.mode)}${q.mode === best ? "<em>推荐</em>" : ""}</span>
      <span>${q.wins}${r.light ? " / " + q.lit : " / " + R.count}</span>
      <span>${q.ms ? precise(reserve ? q.slow : q.ms) : "—"}</span>
      <span><i style="--hp:${q.life / 10}%"></i>${(q.life / 10).toFixed(1)}%</span>
      <span>${q.bottles} 瓶</span>
     </button>`;
      })
      .join("");
    const q = r.rows[choice];
    const line = !picked
      ? "未选战术"
      : `${mode(choice)}　${q.fast === q.slow ? precise(q.fast) : precise(q.fast) + " 至 " + precise(q.slow)}`;
    const suffix = t.plan.count > 1 ? "连战 " + t.plan.count + " 场" : "出发";
    return `<div class="rh-aim">
     <b>优先目标</b>${R.goals.map((v, i) => `<button data-act="abAim:${i}" aria-pressed="${r.goal === i}">${v}</button>`).join("")}
     <small>← → 切换</small></div>
     <p class="rh-rule">${lead}</p>
     <div class="rh-list">
       <div class="rh-line rh-head">${caption.map((v) => `<span>${v}</span>`).join("")}</div>${rows}
     </div>
     <div class="rh-range"><b>${line}</b><small>点一行改选　·　悬停看每场</small></div>
     <p>每套 ${R.count} 场，${r.paused ? "小队暂停" : "小队从五种进度起步"}。用时只计胜场，生命与饮药统计全部。实战另算。</p>
     <div class="ab-actions">${btn("abBack", "取消　Esc")}${btn("abAccept", "采用并返回　Y", "", !picked)}${btn("abApply", (picked ? mode(choice) + " · " : "") + suffix + "　F7", "primary", !picked)}</div>`;
  }
  function panel(t, buttons) {
    const { title, btn } = buttons;
    const r = t.test,
      o = t.offer;
    let body;
    if (r.failed || !r.rows) {
      body = `<div class="rh-loading" role="status">${
        r.failed
          ? "<b>试战未完成或行装已变</b><p>返回检查战术，物资与行装都未改变。</p>"
          : `<b>正在试战</b><p>沿用当前装备、战术开关和饮药设置。试战不消耗物资。</p>
       <progress aria-label="试战场次" max="${r.total}" value="${r.done}"></progress><small>${r.done} / ${r.total} 场</small>`
      }
       ${btn("abBack", "返回战术　Esc")}</div>`;
    } else body = results(t, r, buttons);
    title(
      "战术试演　·　" + Frost.zones[o.zone].name + "　第 " + o.rank + " 阶",
      `<div class="ab-orders rh-test" data-state="${r.failed ? "error" : r.rows ? "ready" : "busy"}">${body}</div>`
    );
  }
  return { panel, action, key, progress, reset };
})();
