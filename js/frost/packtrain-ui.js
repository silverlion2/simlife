"use strict";
// The map stores an unfinished survey separately. This register can inspect
// commissioned roads only, including when opened over an unsaved survey.
const FrostPacktrainUI = (() => {
  const T = FrostPacktrain,
    D = FrostWaypost,
    L = D.L,
    R = FrostReach;
  const scenes = ["wood", "forge", "snow", "cape", "port", "grain"];
  const numerals = ["一", "二", "三", "四", "五", "六"];
  const state = () => ({ i: 0, back: false, prior: null, from: false, offer: null, note: "", seen: "" });
  const match = (p, q) => q && q.slot === p.slot && q.back === p.back;
  const way = (n) => "驿道" + numerals[n];
  function select(s, u, i, back) {
    const p = s.packtrain;
    u.offer = null;
    u.i = i;
    u.prior = s.lanes.lines[i];
    u.back =
      !!u.prior &&
      (back ??
        (i === p.slot ? p.back : !T.direction(s, i, false)?.ready && !!T.direction(s, i, true)?.ready));
    u.note = "";
  }
  function open(g, u, a) {
    const s = g.s,
      p = s.packtrain;
    const i = a ? a.i : p.slot !== -1 ? p.slot : Math.max(0, s.lanes.lines.findIndex(Boolean));
    u.from = !!a;
    select(s, u, i, a?.pages[i]?.back);
  }
  function key(g, u, e, act) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return false;
    const k = e.code,
      d = /^Digit[1-6]$/.test(k) ? Number(k.slice(-1)) - 1 : -1;
    const cmd =
      d !== -1
        ? "ptPage:" + d
        : {
            ArrowLeft: "ptPage:" + ((u.i + L.count - 1) % L.count),
            ArrowRight: "ptPage:" + ((u.i + 1) % L.count),
            KeyR: "ptSwap",
            KeyC: "ptCollect",
            KeyG: "ptBack",
            Escape: "ptBack",
            Slash: "ptBack",
            NumpadDivide: "ptBack",
            KeyL: g.range ? "ptRoads" : "",
          }[k];
    if (!cmd) return false;
    e.preventDefault();
    if (!e.repeat) act(cmd);
    return true;
  }
  const cargo = (row, sep = "　") =>
    row
      .map((x, i) => (x ? T.labels[i] + " +" + x : ""))
      .filter(Boolean)
      .join(sep);
  function action(g, u, cmd, i, api) {
    const { show, close, save, refresh, act, chime } = api;
    const s = g.s,
      p = s.packtrain;
    if (u.offer && (cmd === "ptBack" || cmd === "ptCancel")) {
      u.offer = null;
      u.note = "货物已留在驿仓。";
      return refresh();
    }
    if (u.offer && cmd === "ptCollect") return;
    if (u.offer && cmd !== "ptDonate") u.offer = null;
    if (cmd === "ptBack") return u.from ? show("roam") : close();
    if (cmd === "ptGate" && g.town) {
      close();
      act("rwRoam");
      if (!g.range) return;
    }
    if ((cmd === "ptRoads" || cmd === "ptGate") && g.range) {
      show("roam");
      if (!u.from) act("rwLanes");
      act("rwLanePage:" + u.i);
      return;
    }
    if (!T.allowed(g)) return;
    if (cmd === "ptPage" && Number.isInteger(i) && i >= 0 && i < L.count) select(s, u, i);
    else if (cmd === "ptSwap" && u.prior) select(s, u, u.i, !u.back);
    else if (cmd === "ptOffer") {
      u.offer = T.overflow(s);
      if (!u.offer) return;
    } else if (cmd === "ptDonate") {
      const n = T.donate(g, u.offer);
      u.offer = null;
      u.note = n ? "驿站已收下 " + n + " 箱物资，多谢相赠。" : "货单已变化，请重新核对。";
      if (n) save();
    } else if (cmd === "ptCollect") {
      const m = T.collect(g);
      if (!m) return;
      u.note = "已入库　" + cargo(m.amounts, " · ");
      save();
      if (s.sound) chime();
    } else if (cmd === "ptHire" || cmd === "ptRecall") {
      const release = cmd === "ptRecall";
      if (release ? p.slot === -1 : match(p, T.direction(s, u.i, u.back))) return;
      if (release ? T.order(g, -1, false, null) : T.order(g, u.i, u.back, u.prior)) {
        u.note = release
          ? "驮队已歇脚。货箱和装货进度会保留。"
          : "已派往" + R.regions[T.direction(s).zone] + "。小队出征时，回港或下线也能运货。";
        save();
        if (s.sound) chime();
      } else {
        select(s, u, u.i);
        u.note = "请核对已施工的线路与终点路印。";
      }
    } else return;
    refresh();
  }
  const chest = `<svg aria-hidden="true" viewBox="0 0 32 32" stroke-linejoin="round"><path d="M3 11 16 4l13 7v13L16 30 3 24Z" fill="#71422b" stroke="#160f0b" stroke-width="3"/>
    <path d="M3 11 16 4l13 7-13 7Z" fill="#dcac6b"/><path d="M3 11v13l13 6V18Z" fill="#9e6338"/>
    <path d="M3 11 16 4l13 7v13L16 30 3 24Zm0 0 13 7 13-7m-13 7v12" stroke="#f7d399" fill="none" stroke-width="1.45"/>
    <path d="m10 7 13 7v6l-3 2v-6L7 9" fill="#2a3434" stroke="#e7c692" stroke-width=".6"/></svg>`;
  function lines(g, u) {
    const s = g.s,
      p = s.packtrain;
    return L.list(s)
      .map((road, i) => {
        const selected = u.i === i,
          on = p.slot === i;
        const back = selected
          ? u.back
          : on
            ? p.back
            : !T.direction(s, i, false)?.ready && T.direction(s, i, true)?.ready;
        const q = road && T.direction(s, i, !!back);
        const left = road ? R.regions[q.zone] : "空白图纸";
        const right = on
          ? selected && u.back !== p.back
            ? "反向在用"
            : "在用"
          : !road
            ? "待铺"
            : q.ready
              ? T.names[q.zone]
              : !D.merit(road)
                ? "路短"
                : "缺印";
        return `<button data-act="ptPage:${i}" aria-pressed="${selected}" class="pt-line${on ? " pt-running" : ""}${!road ? " pt-empty" : ""}"><i>${i + 1}</i><span>${left}</span><b>${right}</b></button>`;
      })
      .join("");
  }
  const snapshot = (s) =>
    [
      s.laps,
      s.paused,
      s.stock,
      s.pennants.cloth,
      s.packtrain.slot,
      s.packtrain.back,
      s.packtrain.work,
      s.packtrain.boxes,
    ].join("/");
  function tick(g, u, api) {
    if (u.seen === snapshot(g.s)) return;
    const focus = document.activeElement?.getAttribute("data-act");
    panel(g, u, api);
    if (focus) {
      const buttons = Array.from(document.querySelectorAll(".pt-panel button[data-act]:enabled"));
      buttons.find((b) => b.getAttribute("data-act") === focus)?.focus({ preventScroll: true });
    }
  }
  function docket(s, p, q, btn, offer) {
    const count = T.count(p),
      full = count === T.room,
      t = T.manifest(s);
    const status = full
      ? "满载停运"
      : s.paused
        ? "小队休整"
        : q
          ? "下箱还需 " + T.remaining(p, q) + " 轮"
          : "尚未派遣";
    const text = p.boxes
      .map((n, i) => (n ? T.names[i] + " ×" + n : ""))
      .filter(Boolean)
      .join("　");
    const summary = count
      ? (t.left ? (t.total ? "部分仓满　" : "仓满　") : "") + text
      : "有货后可在此领取，最多暂存 " + T.room + " 箱。";
    const action = offer
      ? btn("ptCancel", "保留　Esc", "mh-default") + btn("ptDonate", "确认赠送 " + count + " 箱")
      : t.left && !t.total
        ? btn("ptOffer", "赠给驿站…")
        : btn("ptCollect", "收货入库　C", t.total ? "primary mh-default" : "", !t.total);
    const crates = Array.from(
      { length: T.room },
      (_, i) => `<i class="${i < count ? "pt-box" : ""}">${chest}</i>`
    ).join("");
    return `<div class="pt-docket">
      <div><b>${q ? way(q.slot) + " · " + T.names[q.zone] : "驿仓"}</b><div class="pt-crates" role="img" aria-label="已到货 ${count} 箱">${crates}</div><strong>${count} / ${T.room} 箱</strong><span>${status}</span></div>
      <div class="pt-bar" role="progressbar" aria-label="下一箱装货进度" aria-valuenow="${p.work}" aria-valuemin="0" aria-valuemax="${T.effort}"><i style="width:${full ? 100 : (100 * p.work) / T.effort}%"></i></div>
      <div><small title="${text}">${summary}</small>${action}</div></div>`;
  }

  function panel(g, u, { title, btn }) {
    const { s } = g,
      p = s.packtrain,
      q = T.direction(s, u.i, u.back),
      running = T.direction(s);
    u.seen = snapshot(s);
    if (u.offer && u.offer !== T.overflow(s)) {
      u.offer = null;
      u.note = "货单已变化，请重新核对。";
    }
    const zone = q?.zone ?? 4,
      on = match(p, q);
    const scene = q ? R.regions[D.region(q.road, !u.back)] + "　→　" + R.regions[q.zone] : "从霜港出发";
    const head = q ? T.names[zone] + "　·　" + cargo(T.goods[zone]) : "铺路，传灯，运货";
    const detail = !q
      ? "从旷野打开地图，按 L 选驿道。用 Y 试铺一条，或在图上点两处落灯。"
      : !D.merit(q.road)
        ? "路程不足 30 米。回到驿道图，拖远一盏灯，再确认施工。"
        : !q.ready
          ? "先在驿道图向" + R.regions[zone] + "传一趟灯，取得「" + D.seals[zone] + "」路印。"
          : "横版小队每完成 " + T.effort / q.rate + " 轮就送回一箱。换路会保留进度和已到的货。";
    const stamp = q
      ? D.levels[q.road.tier] + "　·　" + Math.ceil(q.road.length) + " 米"
      : "至少 30 米　·　踏土免费";
    if(T.count(p)===T.room && u.note.startsWith("已派往"))u.note="驿仓已满。领货腾出仓位后，驮队会接着跑这条路。";
    const note = u.offer
      ? "将这些整箱赠给驿站，不会回收，也不换取报酬。"
      : u.note ||
        (p.slot !== -1 && s.paused
          ? "横版小队正在休整，恢复出征后继续运货。"
          : !q
            ? "铺满 30 米，再传灯到终点取得路印。"
            : "一次派一支驮队。铺石每 6 轮一箱，风灯大道每 4 轮一箱。");
    const submit =
      q?.ready && !on ? "primary" + (!u.offer && !T.manifest(s).total ? " mh-default" : "") : "";
    const back = u.from ? "返回驿道　G" : "合上　Esc";
    const path = g.range
      ? btn("ptRoads", "查看此路　L", !q && !u.offer ? "mh-default" : "")
      : btn("ptGate", "出城铺路", !q && !u.offer ? "mh-default" : "");
    title(
      "驿道驮队",
      `<section class="pt-panel"><div class="pt-chart"><nav aria-label="切换驿道">
    <div class="pt-label"><b>六方货路</b><span>←　→</span></div>${lines(g, u)}
    </nav><div class="pt-book">
      <div class="rw-vista rw-${scenes[zone]}"><div><small>${way(u.i)}　·　${scene}</small><h2>${head}</h2></div></div>
      <div class="pt-details">
        <div class="pt-stamp"><b>${stamp}</b><span>${q ? (D.has(s, q.zone) ? "已获" : "缺少") + D.seals[zone] + "路印" : "终点决定货物"}</span></div>
        <p>${detail}</p>
        <div class="pt-ops">${!q ? path : btn("ptSwap", "换向　R")}${btn("ptRecall", "召回驮队", "", !running)}${btn("ptHire", on ? "已派往此地" : !running ? "派遣驮队" : "改派至此", submit, on || !q?.ready)}</div>
      </div>
    </div></div>
    ${docket(s, p, running, btn, u.offer)}
    <footer><span aria-live="polite" class="${u.note ? "pt-receipt" : ""}">${note}</span>${!u.offer && q && g.range && !u.from ? path : ""}${u.offer ? "" : btn("ptBack", back)}</footer></section>`,
      true
    );
  }
  function badge(g, el) {
    const s = g.s,
      p = s.packtrain;
    el.hidden = !g.town || !s.lanes.stamps;
    if (el.hidden) return;
    const n = T.count(p),
      key = n + ":" + p.slot + ":" + s.paused;
    if (el.dataset.code === key) return;
    el.dataset.code = key;
    if (!el.firstElementChild.firstChild) el.firstElementChild.innerHTML = chest;
    el.lastElementChild.textContent = n ? String(n) : "";
    el.classList.toggle("pt-here", !!n);
    el.title =
      "驿道驮队 · " +
      (n ? n + " 箱可查收" : p.slot === -1 ? "待派遣" : s.paused ? "小队休整" : "运货中") +
      "　/";
    el.setAttribute("aria-label", el.title);
  }
  return { state, open, key, action, tick, panel, badge };
})();
