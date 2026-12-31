"use strict";
// One view of the live party. Stock, the draft and an existing signed
// itinerary are all read through their current owners, never shadow clocks.
const FrostRequisitionUI = (() => {
  const R = FrostRequisition;
  const road = (i) => Frost.jobs[i].name;
  const clock = (t) => {
    const n = Math.max(0, Math.ceil(t - 1e-8));
    return [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
      .slice(n >= 3600 ? 0 : 1)
      .map((x) => String(x).padStart(2, "0"))
      .join(":");
  };
  function bill(d) {
    if (d.dialog === "works") return d.works?.pick;
    if (d.dialog === "confirm" && d.q?.changed && !d.q.error) return d.q;
    return null;
  }
  // A re-ranked street improvement may now be a different proposal.
  // Hold the identity as well as the net cost, even across a night.
  function source(d, o) {
    return o ? JSON.stringify([d.dialog, d.revision, d.q.stamp, o.ops, o.payment]) : "";
  }
  function read(d) {
    const b = bill(d);
    if (!b || d.requisition.source !== source(d, b)) return null;
    return R.plan(d.view.game, b.payment);
  }
  function materials(d, p) {
    const stock = d.view.game.s.stock,
      req = d.requisition.payment;
    return `<div class="rq-store"><div><small>整张图纸</small><b>现存 / 所需</b></div>${req
      .map((n, i) => {
        if (n <= 0) return "";
        const gap = p.need[i];
        return `<div title="${Frost.resources[i]}　库存 ${stock[i]}"><small class="${gap ? "short" : "good"}">${d.api.resource(i)}${Frost.resources[i]} ${gap ? "缺 " + gap : "已齐"}</small><b>${stock[i]} <i>/</i> ${n}</b></div>`;
      })
      .join("")}</div>`;
  }
  function cargo(d, c) {
    return c
      .map((v, i) => (v ? `<span title="${Frost.resources[i]} +${v}">${d.api.resource(i)}${v}</span>` : ""))
      .join("");
  }
  function legs(d, p) {
    return `<ol class="rq-legs">${p.forecast.legs
      .map(
        ({ route: i, count, cargo: v }) => `<li style="--rq-dye:${FrostCompany.colors[i]}">
    <i class="party-art" style="--px:${(i * 100) / 3}%;--py:100%"></i>
    <b>${road(i)}</b><span>${count} 战</span><div>${cargo(d, v)}</div>
    </li>`
      )
      .join("")}</ol>`;
  }
  function card(d, { btn, action, key }) {
    const r = d.requisition,
      g = d.view.game,
      s = g.s;
    const p = (r.model = read(d));
    const f = p?.forecast,
      stay = p?.stay;
    r.eta = stay ? stay.seconds + s.tick * g.period : 0;
    const home = road(Frost.route(s));
    const back = d.dialog === "works" ? "返回改善" : "返回核价";
    let status = "重新核价",
      message = "街区或报价已变动，请返回核对图纸。",
      route = "",
      info = "",
      button = "";
    if (p) {
      if (f) {
        const send = p.status === "send",
          book = p.status === "book";
        status = book ? "依路书续行" : send ? "临时改道" : "沿线补给";
        message = book
          ? "保留现有路书，备齐后按原计划继续。"
          : send
            ? "派出后从新路线重开本战，完成临时任务后自动回驻。"
            : "沿用当前路线和本战进度即可备齐。";
        const next = send ? "改道后" : s.paused ? "复工后" : "预计还需";
        route = legs(d, p);
        info = `<div class="rq-eta">
         <span>${next}</span><strong data-rq-time>${clock(f.seconds)}</strong>
         <b>${f.count} 战</b><small>含首领 ${f.leaders} 战</small>
       </div>
       <p class="rq-vs">${send ? (stay ? `原线 ${stay.count} 战 · <span data-rq-stay>${clock(stay.seconds)}</span>` : "原线 5000 战仍不足") : book ? "路书生效中" : "当前路线"}　·　常驻${road(p.home)}</p>`;
        if (p.signable) {
          const label = send ? (p.paused ? "唤醒并派出" : "确认派遣") : "唤醒小队";
          button = btn("supplySend", label + " " + key("Enter"), "sq-primary");
        }
      } else if (p.status === "ready") {
        status = "材料已备齐";
        message =
          d.dialog === "works"
            ? "返回街区改善后可加入图纸，核价后再开工。"
            : "返回核价后，确认施工才会扣料。";
      } else if (p.status === "core") {
        status = "还需魂核";
        message = "横版小队不能带回魂核。可从 3D 副本获取后再来。";
      } else {
        status = "超出预估范围";
        message = "当前线路在预估期内无法备齐。可先缩小图纸再安排远征。";
      }
    }
    const ready = p?.status === "ready";
    const hint = ready
      ? "物资已入库。小队会继续远征，图纸仍可修改。"
      : r.notice ||
        (d.dialog === "confirm"
          ? "只派遣，不扣料。暂存后本次游玩可回到南堤续建。"
          : "建议尚未加入图纸，派遣不会扣料或自动施工。");
    return `<div class="sq-cardbox" role="dialog" aria-modal="true" aria-label="远征备料" data-name="supply" data-status="${p?.status || "expired"}">
    <header><strong>横版远征　·　备料</strong>${action("supplyBack", "cross", back + " (Esc)")}</header>
    <main>
     ${p ? materials(d, p) : ""}
     <div class="rq-overview">
      <div class="rq-live"><canvas aria-label="横版小队当前战况" width="840" height="288"></canvas>
       <div class="rq-place"><b>${home}</b><small>${s.paused ? "休整中" : "第 " + (s.laps + 1) + " 战"}</small></div>
       <div class="rq-meter"><i></i></div></div>
      <section class="rq-brief"><h3 class="${ready ? "good" : ""}">${status}</h3>${info}<p>${message}</p></section>
     </div>
     ${route}
     <p class="rq-hint ${r.notice ? "gold" : "muted"}" role="status">${hint}</p>
    </main><footer>
     ${
       d.dialog === "confirm" && d.q?.changed && !d.q.error
         ? btn("stash", "暂存回港", "", "保留图纸与撤销记录，仅本角色本次游玩有效，不扣料")
         : ""
     }
     ${btn("supplyBack", back + " " + key(ready ? "Enter" : "Esc"), ready ? "sq-primary" : "")}${button}
    </footer></div>`;
  }
  function tick(d) {
    const r = d.requisition;
    if (!r) return;
    const root = d.root.querySelector('[data-name="supply"]');
    if (!root) return;
    const g = d.view.game,
      s = g.s,
      p = r.model;
    const canvas = root.querySelector("canvas");
    if (!canvas.dataset.route || r.paint(performance.now(), Expedition.due(canvas, s)))
      Expedition(canvas, s, true, null, d.view.feedback);
    root.querySelector(".rq-meter i").style.transform = "scaleX(" + s.tick + ")";
    // Changing course resets the first battle. Waiting on this route does
    // not, so only the latter countdown advances before confirming.
    if (p?.forecast && !s.paused) {
      const el = root.querySelector(p.status === "send" ? "[data-rq-stay]" : "[data-rq-time]");
      if (el && p.stay) {
        const value = clock(r.eta - s.tick * g.period);
        if (el.textContent !== value) el.textContent = value;
      }
    }
  }
  function act(d, cmd, inspect, render) {
    const r = d.requisition,
      g = d.view.game;
    if (!r) {
      const o = bill(d);
      if (cmd !== "supply" || !o || o.afford) return;
      d.requisition = {
        source: source(d, o),
        payment: o.payment.slice(),
        paint: FrostCadence.canvasClock(30),
      };
      return render(d);
    }
    if (
      cmd === "supplyBack" ||
      cmd === "dismiss" ||
      (cmd === "supplySend" && r.model?.status === "ready")
    ) {
      d.requisition = null;
      return render(d);
    }
    if (cmd !== "supplySend" || !r.model?.signable) return;
    // Capture the displayed decision *before* settling an elapsed battle.
    // No catch-up deposits can be attributed to a newly chosen route.
    const stamp = r.model.stamp;
    g.advance(Date.now());
    inspect(d);
    const live = read(d);
    if (!live || live.stamp !== stamp || !R.send(g, r.payment, stamp)) {
      r.notice = "库存或路线已变，未派遣。请核对最新预估。";
      return render(d);
    }
    const saved = d.api.save();
    d.api.chime();
    r.notice = saved
      ? "远征已开始。物资自动入库，施工仍需确认。"
      : "远征已开始，但未能存档。请检查存储空间。";
    inspect(d);
    return render(d);
  }
  return { card, tick, act };
})();
