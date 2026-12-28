"use strict";
// Shared ordnance portraits in the supply ledger and tactical desk.
const FrostFoundry = (() => {
  const B = typeof module !== "undefined" ? require("./borough") : FrostBorough;
  const D = typeof module !== "undefined" ? require("./sally-ground") : FrostSallyGround;
  const C = typeof module !== "undefined" ? require("./civic") : FrostCivic;
  const E = B.engine;
  const icon = (kind) => '<i class="fh-round fh-round-' + kind + '" aria-hidden="true"></i>';
  function selected(d, t, btn, stat) {
    if (t.k !== 19) return "";
    const q = E.read(d.view.game.s.civic);
    return (
      btn("yard", "军械坊排产　<kbd>P</kbd>", "wide sq-primary") +
      stat("每夜 " + t.l + " 工", "射程 8–" + (33 + t.l * 4) + " 米") +
      stat("石弹 / 火油 / 绳网", q.bins.join("　/　"))
    );
  }
  function dialog(d, { btn, title, icon: building, caption, key }) {
    const g = d.view.game,
      s = g.s,
      c = s.civic,
      q = E.read(c);
    const shops = d.work.stages.filter((l) => l.t.k === 19);
    const work = shops.reduce((sum, l) => sum + (l.open ? l.t.l : 0), 0);
    const locked = d.q.changed,
      hall = g.hall >= B.types[19].hall;
    const dirty = locked ? "先确认施工或撤回图纸" : "";
    const ops = !dirty && hall ? D.yardPlan(s) : [];
    const issue = !hall ? "需议事厅 2 级" : dirty || (!ops.length ? "缺少临街空地" : "");
    const first = ops.at(-1);
    let hours = 0;
    d.chits = new Map();
    function ticket(id, kind, index = -1) {
      const token = E.quote(g, kind, index);
      if (!token) return false;
      d.chits.set(id, token);
      return true;
    }
    const queue = q.queue
      .map((j, i) => {
        const p = E.plans[j.kind];
        hours += p.total - j.progress;
        const info = j.progress ? "已开工" : dirty || E.reason(s, j.kind, i);
        const id = i + 3;
        const cancel = !info && ticket(id, j.kind, i);
        const desc = work ? Math.ceil(hours / work) + " 夜" : "候工";
        return (
          '<div class="fy-job">' +
          icon(j.kind) +
          "<span>" +
          p.name +
          " ×" +
          p.amount +
          "</span>" +
          '<meter min="0" max="' +
          p.total +
          '" value="' +
          j.progress +
          '" title="' +
          j.progress +
          "/" +
          p.total +
          ' 工"></meter>' +
          "<small>" +
          desc +
          "</small>" +
          btn(
            "lot:" + id,
            j.progress ? "在制" : "退料",
            "",
            "" + (info || "取消并退还第 " + (i + 1) + " 批全部材料"),
            !cancel
          ) +
          "</div>"
        );
      })
      .join("");
    const cards = E.plans
      .map((p, kind) => {
        const reason = dirty || E.reason(s, kind);
        const may = !reason && ticket(kind, kind),
          n = E.count(q, kind);
        const items = E.bill(s, kind)
          .map(
            (l) =>
              '<span class="' +
              (l.held < l.n ? "short" : "") +
              '" title="现有 ' +
              l.held +
              '">' +
              l.name +
              " " +
              l.n +
              "</span>"
          )
          .join("");
        const yieldText = work ? Math.ceil((hours + p.total) / work) + " 夜后" : "待复工";
        return (
          '<section class="fy-lot"><div class="fy-picture">' +
          icon(kind) +
          "<div>" +
          key(p.key) +
          " <b>" +
          p.name +
          "</b><p>存 " +
          q.bins[kind] +
          " / " +
          E.capacity +
          (n ? '　<span class="good">在制 ' + n + "</span>" : "") +
          "</p></div></div>" +
          "<p>" +
          p.desc +
          '</p><div class="fy-bill">' +
          items +
          "</div>" +
          "<small>" +
          p.total +
          " 工 · 每批 " +
          p.amount +
          " 发" +
          (may ? " · " + yieldText : "") +
          "</small>" +
          btn(
            "lot:" + kind,
            reason || "预付下单　+" + p.amount,
            may ? "sq-primary" : "",
            reason || p.name + " · 立即划拨所列原料",
            !may
          ) +
          "</section>"
        );
      })
      .join("");
    const roster = shops
      .map((l) => {
        const q = l.workshop;
        return btn(
          "yardView:" + l.at,
          "<b>" +
            B.address(l.at) +
            "</b> " +
            l.t.l +
            " 级 · " +
            (l.open
              ? l.team + " 人 " + (q ? " · " + E.plans[q.kind].name : " · 待命")
              : l.need.join(" · ")) +
            " ›",
          l.open ? "good" : "short",
          "前往 " + B.address(l.at) + " 军械坊，调整派工"
        );
      })
      .join("");
    const time = title("工单", q.queue.length + " / " + E.maxLots + " 批　·　按当前班次估算");
    const forecast = E.read(d.future);
    const arriving = forecast.bins
      .map((n, i) => (n > q.bins[i] ? E.plans[i].name + " +" + (n - q.bins[i]) : ""))
      .filter(Boolean);
    const supply =
      dirty ||
      (shops.length
        ? work
          ? arriving.length
            ? "今夜交付　" + arriving.join(" · ")
            : q.queue.length
              ? "今夜继续赶工"
              : "选择弹药下单"
          : "工坊停产，检查道路、火情或人手"
        : "临街建造 2 × 2 军械坊，每座配一台抛石机");
    const text =
      '<div class="fy-board"><div class="fy-ledger">' +
      '<div class="fy-site">' +
      building(19) +
      "<section>" +
      title("南堤军械坊", work + " 工 / 夜") +
      caption(supply, dirty || !work ? "gold" : "good") +
      "<small>再胜 " +
      (C.pace - c.tick) +
      " 场结算下一夜 · " +
      (s.paused ? "小队已暂停" : "小队出征中") +
      "</small></section></div>" +
      '<div class="fy-shops">' +
      (roster || caption("议事厅 2 级解锁 · 需 2 人", "muted")) +
      "</div>" +
      time +
      (queue || caption("暂无新工单。各坊合力，按下单顺序交货。", "muted")) +
      caption("已动工的批次不可撤回。停工或拆坊保留进度和库存。", "muted") +
      "</div>" +
      '<div class="fy-plans">' +
      cards +
      "</div></div>" +
      caption("火油罐需要陶窑的陶器和松影哨道的松珀。绳网用织造坊的布，征兵也要留布。", "muted");
    const buttons =
      btn("sally", "潮线之围 " + key("F5")) +
      btn("dismiss", "返回图纸") +
      (locked
        ? btn("confirm", "核对施工清单", "sq-primary")
        : btn(
            "yardPlan",
            issue || "预览新址 " + B.address(first.at) + "　›",
            shops.length ? "" : "sq-primary",
            issue || "新增一座军械坊，保留所有建筑",
            !!issue
          ));
    return { heading: "军械库　·　生产与弹药", text, buttons };
  }
  return { dialog, selected, icon };
})();
if (typeof module !== "undefined") module.exports = FrostFoundry;
