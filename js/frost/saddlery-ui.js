"use strict";
// The counter is a view of the working frame. A ticket binds a transfer
// to the displayed shoulder, crew and term, with materials rechecked on use.
const FrostSaddleryUI = (() => {
  const S = FrostSaddlery, C = FrostCivic;
  // The perspective on the paper pattern deliberately follows the
  // three lames, hinge pins and painted returns of the wearable model.
  const pin = (x, y) => `<g transform="translate(${x} ${y})">
    <circle r="4.5" fill="#191519" stroke="#906a3d" stroke-width=".8"/>
    <circle cy="-.8" r="3.1" fill="url(#rivetCap)"/>
    <path d="M-1.7-1 1-2.2" stroke="#ffe8b9" stroke-width="1.2"/></g>`;
  const pattern = (j) => `<g transform="translate(140 ${67 + j * 36}) scale(${1 - j * 0.088} 1)">
    <path d="M-90-15Q-97 9-71 48L0 77 71 48Q96 13 90-15Z" fill="#060b11" fill-opacity=".72"/>
    <path d="M-84-9Q0-67 84-9L78 33Q39 47 0 64Q-37 46-78 33Z" fill="url(#rivetIron)" stroke="#eec785" stroke-width="1.1"/>
    <path d="M-84-9Q-32-37 0-35L-9 44-74 25Z" fill="#c5dbee" opacity=".15"/>
    <path d="M0-36Q22-40 80-8L75 26 7 47Z" fill="#07131f" opacity=".26"/>
    <path d="M-82-10L-76 29Q-24 48 0 60Q26 47 76 29L82-10" fill="none" stroke="#39261e" stroke-width="4"/>
    <path d="M-82-10L-76 28Q-24 46 0 60Q26 47 76 28L82-10" fill="none" stroke="url(#rivetGold)" stroke-width="3.2"/>
    <path d="M-75 17Q-24 31 0 45Q27 30 75 17L75 24Q30 37 0 51Q-25 37-75 24Z" fill="var(--rivet-paint)" stroke="#c6a373" stroke-width=".7"/>
    <path d="M-68 5Q-50 10-18 26M18 26Q45 13 68 5" stroke="#dae8f4" stroke-width=".65" fill="none" opacity=".5"/>
    <path d="M0-37L-7 37 0 59 8 37Z" fill="url(#rivetGold)" stroke="#6e462b" stroke-width=".5"/>
    <path d="M1-25V53" stroke="#fff0c1" stroke-width=".8"/>
    <path d="M-67 4L-71 14M67 4 71 14" stroke="#efd2a8" stroke-dasharray="2 2" fill="none"/>
    ${pin(-53, 4)}${pin(53, 4)}
  </g>`;
  const diagram = `<svg class="rivet-drawing" viewBox="0 0 280 212" aria-label="三片垂鳞从肩沿向下交叠，顶端双铆钉固定在皮带上" role="img">
  <defs>
    <linearGradient id="rivetIron">
      <stop stop-color="#263543"/><stop offset=".18" stop-color="#61737e"/><stop offset=".32" stop-color="#425162"/>
      <stop offset=".44" stop-color="#9dabad"/><stop offset=".53" stop-color="#38485a"/><stop offset=".77" stop-color="#141d29"/><stop offset="1" stop-color="#74818b"/>
    </linearGradient>
    <linearGradient id="rivetGold">
      <stop stop-color="#e9bd71"/><stop offset=".26" stop-color="#8c623c"/><stop offset=".49" stop-color="#ebc487"/>
      <stop offset=".62" stop-color="#ab7751"/><stop offset=".92" stop-color="#664126"/><stop offset="1" stop-color="#ca9959"/>
    </linearGradient>
    <radialGradient id="rivetCap" cx=".33" cy=".23" r=".8">
      <stop stop-color="#e8d9ab"/><stop offset=".43" stop-color="#c19750"/><stop offset="1" stop-color="#553922"/>
    </radialGradient>
  </defs>
  <g stroke="#d8bb7c" fill="none" opacity=".47" stroke-width=".85">
    <circle cx="140" cy="104" r="99" stroke-dasharray="1.5 5"/>
    <circle cx="140" cy="104" r="92"/>
    <path d="M7 104H273M140 1V208M19 107H35M245 107H261M61 25 216 180M219 25 65 179"/>
  </g>
  <path d="M94 42V10L105 5 117 8V48M163 48V8L175 5 186 10V42" stroke="#d3a870" stroke-width="1.3" fill="#623a27"/>
  <path d="M102 43V11M178 11V43" stroke="#dfb87e" stroke-dasharray="3 3" stroke-width="1.2"/>
  ${pin(111, 17)}${pin(170, 17)}${[2,1,0].map(pattern).join("")}
  <path fill="#8edcca" d="M25 99 40 104 25 109 30 104ZM255 99 240 104 255 109 250 104Z"/>
  </svg>`;
  const resin = `<svg viewBox="0 0 32 32" class="resource" aria-hidden="true">
    <path d="M16 1 27 16 24 26 16 31 6 26 4 16Z" fill="#776440" stroke="#e6bb74" stroke-width="1.6"/>
    <path d="M16 4 13 18 6 16ZM8 24 14 19 16 29Z" fill="#ffe499"/>
    <path d="M16 4 25 16 13 18ZM13 19 25 17 16 29Z" fill="#e49d43" stroke="#bb672e"/>
  </svg>`;
  function entry(s, btn) {
    const p = S.progress(s.civic);
    const tag = p ? p.ready ? " · 待领" : " · " + p.left + "天" : "";
    return btn("portRivet", "缀甲坊" + tag + " ›", "rivet-entry" + (p?.ready ? " primary" : ""));
  }
  const amount = (n) => n >= 1e5 ? Math.floor(n / 1e4) + "万" : n;
  function materials(q, { art, resource }) {
    const names = [
      ["cloth", "布匹", "织造坊", art(3)],
      ["jar", "陶器", "陶窑", art(5)],
      ["iron", "铁矿", "矿场", resource(1)],
      ["resin", "松珀", "松影哨道", resin],
    ];
    const purchase = q.frame ? q.frame.days ? "已交" : "原料" : "所需";
    return `<div class="rivet-bill"><div><small>用料</small><small>来源</small><small>${purchase} / 现存</small></div>
      ${names.map(([key, name, where, icon]) => {
        const n = q.bill[key], need = S.costs[key];
        return `<div><span>${icon}${name}</span><small>${where}</small><span class="${!q.frame && n < need ? "ember" : ""}" title="现有 ${n}"><b>${need}</b> / ${amount(n)}</span></div>`;
      }).join("")}</div>`;
  }
  function bench(g, q, api) {
    const { btn } = api, c = g.s.civic, p = q.frame;
    const have = p?.ready;
    const title = p ? have ? p.days ? "成品待领" : "拆下保管" : "鞣制中" : "工单";
    const wait = p && !have ? C.pace * p.left - c.tick : 0;
    const span = C.pace * (p?.days || q.days);
    const progress = p?.days
      ? `<div class="rivet-progress" role="progressbar" aria-label="工期" aria-valuemin="0" aria-valuemax="${span}" aria-valuenow="${span - wait}">${Array.from({ length: span }, (_, j) => `<i class="${j < span - wait ? "done" : ""}"></i>`).join("")}</div>`
      : "";
    const blocked = q.attached && q.reserved;
    const canBuy = q.bill.cloth < S.costs.cloth || q.bill.jar < S.costs.jar;
    const hint = p
      ? wait ? `交料已记账。再胜 ${wait} 场，第 ${p.due} 日交货。${g.s.paused ? "小队正休整。" : ""}`
          : p.days ? `材料已扣除。第 ${p.due} 日完工，只能交付一处。`
          : "免费保管一副。可改装到另一件肩甲，或交给闸卫。"
      : !q.smith ? "需先建造铁匠铺。"
      : blocked ? "肩甲与备用箱均已装满。可以先拆甲，或在守城时消耗备用甲。"
      : !q.order ? canBuy ? "布匹、陶器可以在市集开工后从港口采购。"
          : "小队沿松影哨道作战可带回松珀和铁矿。"
      : q.days === 1 ? "织造坊已有工人。交料后锁定一天工期。"
      : "织造坊开工可缩短一天。交料后立即扣除材料，工期固定。";
    const action = p ? have ? "" : btn("party", "安排小队 ›")
      : q.order ? btn("portRivetOrder", "交料开工　·　" + q.days + " 天", "primary")
      : blocked ? "" : !q.smith ? btn("portTab:0", "选择地块 ›")
      : canBuy ? btn("portTab:2", "采购用料 ›") : btn("party", "安排小队 ›");
    return `<section class="rivet-sheet">
      <div class="rivet-head"><h3>缀甲坊</h3>${btn("portTab:1", "‹ 排班表")}</div>
      <div class="rivet-head"><b>${title}</b><small>${!p?.days && p ? "原件退回" : q.days === 1 ? "织造坊协作" : "铁匠铺独制"}</small></div>
      ${materials(q, api)}${progress}
      <small>${hint}</small>${action}
    </section>`;
  }
  function destinations(g, q, { btn }) {
    const piece = g.s.equip[5], m = FrostArsenal.profile(piece);
    const armor = FrostArsenal.names[5][m.skin];
    const paint = FrostLivery.detail(piece)?.cloth || m.dye;
    const stripe = paint ? "#" + FrostLivery.palette[paint][4].toString(16).padStart(6, "0") : "#8b342e";
    const preview = `<section class="rivet-pattern" style="--rivet-paint:${stripe}">
      <h3>${S.title}</h3>${diagram}
      <small>两肩各护 60°。未格挡的飞弹从正侧面射来时卸力 32%，边缘卸力 16%。</small>
    </section>`;
    const body = q.attached
      ? q.frame ? "已穿戴，先清空工台再拆下。" : "拆下后可免费改装或转交守军。"
      : "缀在当前肩甲上。换装后跟随原件，可拆下再用。";
    const wall = q.reserved
      ? "封箱待发。闸卫出战时消耗，无人当值或操练时保留。"
      : q.crew ? "下一场守城消耗一副。有闸卫的城门可抵消首发命中的敌炮。"
      : "在治城令征卫，留好训练用布。有人当值才可发甲。";
    return preview + `<section class="rivet-delivery">
      <div class="rivet-head"><h3>成品去向</h3><small>一副 · 二选一</small></div>
      <article>
        <div class="rivet-head"><b>${armor}${q.attached ? " · 已缀" : ""}</b>${btn("portRivetView", "查看肩甲 ›")}</div>
        <small>${body}</small>
        ${q.attached ? btn("portRivetPick", "拆下保管", "", !q.pick) : btn("portRivetFit", "装到肩甲", "primary", !q.fit)}
      </article>
      <article>
        <div class="rivet-head"><b>闸卫${q.reserved ? " · 已领甲" : " · " + q.crew + " 人"}</b>${q.crew ? btn("muster", "轮值 ›") : btn("portTab:7", "治城令 ›")}</div>
        <small>${wall}</small>
        ${q.reserved ? btn("portRivetReturn", "收回备用甲", "", !q.return) : btn("portRivetIssue", "发给闸卫", "primary", !q.issue)}
      </article>
    </section>`;
  }
  function panel(g, ui, api) {
    const q = S.quote(g);
    if (!q) return api.btn("portTab:1", "返回排班表");
    ui.rivets.ticket = q.ticket;
    return `<div class="rivet-desk">${bench(g, q, api)}${destinations(g, q, api)}</div>`;
  }
  const actions = {
    portRivetOrder: ["order", "已交料，工期锁定"],
    portRivetFit: ["fit", "侧鳞披膊已缀入肩甲"],
    portRivetPick: ["pick", "披膊已拆下，由缀甲坊保管"],
    portRivetIssue: ["issue", "闸卫已领甲，下次守城出战消耗"],
    portRivetReturn: ["return", "已收回备用甲，由缀甲坊保管"],
  };
  function act(g, ui, cmd, confirm) {
    if (ui.tab !== 1) return false;
    if (cmd === "portRivet") {
      ui.rivets = { ticket: null };
      return false;
    }
    if (!ui.rivets?.ticket || !Object.hasOwn(actions, cmd)) return false;
    const [verb, message] = actions[cmd];
    const result = S.perform(g, verb, ui.rivets.ticket);
    ui.rivets.ticket = null;
    return confirm(result, message, "工单或库存已变，请复核后再交付");
  }
  return { entry, panel, act };
})();
