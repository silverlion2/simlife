"use strict";
// The desk holds an unsigned policy and the exact ticket under the seal.
// Neither a redraw, a trip to market nor the previous receipt spends goods.
const FrostOrdinanceUI = (() => {
  const fields = ["tax", "ration", "menu", "tap", "watch"];
  const names = ["赋税", "配给", "食谱", "麦酒", "征卫"];
  const number = (n) => n > 0 ? "+" + n : n < 0 ? "−" + Math.abs(n) : "0";
  const tone = (n) => n > 0 ? "river" : n < 0 ? "ember" : "";
  const change = (n) => `<b class="${tone(n)}">${number(n)}</b>`;
  const same = (a, b) => fields.every((k) => a[k] === b[k]);
  const half = (id) => ["无", "半块面包", "半条鱼"][id];
  const policies = () => {
    const O = FrostOrdinance;
    return [FrostCivic.taxes, O.rations, O.menus, O.taps, O.watches.map((n) => n ? n + "人" : "停征")];
  };
  const seal = `<svg class="edict-seal" viewBox="0 0 68 80" aria-hidden="true">
    <path fill="#862c25" stroke="#d49557" d="m19 46-8 29 11-6 6 9 6-26 9 26 5-9 12 5-9-29Z"/>
    <path fill="#6d211e" stroke="#ebaf64" d="m17 8 7-2 6-4 12 2 7 5 7 1 4 9 6 6-2 13 1 7-8 7-5 8-9 1-9 5-11-4-9-2-8-10-1-8-4-10 4-9 1-7 7-3Z"/>
    <circle cx="34" cy="33" r="25" fill="#9a3824" stroke="#e2ae6a"/>
    <circle cx="34" cy="33" r="22.5" fill="none" stroke="#edc68b" stroke-dasharray="1.2 2.6"/>
    <path fill="#f4d79f" d="M34 14 23 24h22Zm-6 19h12l3 11H25Zm1-7h4v5h-4Zm6 0h4v5h-4ZM15 27l12 1-11 3Zm38 0-12 1 11 3Z"/>
    <path fill="none" stroke="#f4d79f" stroke-width="1.7" d="M19 46Q24 50 29 47T39 47T49 46"/>
  </svg>`;
  function explanation(chosen, p, team, e) {
    if (chosen === 0)
      return ["轻税让民心每天增加 2，税额减半。", "常税按标准收取，对民心没有影响。", "重税多收 75%，民心每天减少 4。"][p.tax] +
        "民心低于 35 时，每户税额再减半。";
    if (chosen === 1)
      return ["半粮节省粮食，民心减少 4。剩余的半份留到下一日。", "每户领足应得份数。先供居民，余粮再给闸卫。", "粮水齐备时，双粮使民心增加 3。先供住户，余粮再给闸卫。"][p.ration];
    if (chosen === 2)
      return "首选见底时自动补发另一种。居民同日吃到两种食物，民心增加 1。";
    if (chosen === 3)
      return ["停酿会保留现有麦酒。开席时每日用一桶，民心增加 2。", "备酒只酿不饮。每天烘焙后用 2 小麦和 1 陶器酿 2 桶，最多存 12 桶。", "烘焙后酿酒并开席。每天用一桶麦酒，民心增加 2。"][p.tap];
    if (chosen === 4)
      return team.watch < p.watch ? "每间开工的工坊保留两名工人。人手不足时，可停工或扩建民居。"
        : "每天用 1 匹布训练一人。每两名闸卫消耗 1 份粮和 1 金旧城税。";
    return e ? "新令签发后可随时修改。民心达到 80 时，每户多缴 1 金。"
      : "签发后开始计算民心、迁入和驻防。每胜五场结算一日，可随时改令。";
  }
  function mandate(ui, edict, q, actual, current, { btn }) {
    const { base, focus, failed } = ui;
    const draft = actual ? edict.last : ui.draft;
    const levers = policies().map((labels, j) => {
      const key = fields[j];
      const altered = draft[key] !== base[key];
      const options = labels.map((title, k) => {
        const value = j === 4 ? FrostOrdinance.watches[k] : k;
        const picked = draft[key] === value;
        const marked = !actual && !!edict && altered && base[key] === value;
        return `<button data-act="portEdictSet:${j},${value}" aria-pressed="${picked}" class="${picked ? "active" : marked ? "enacted" : ""}"${marked ? ' title="现行档位"' : ""}>${title}</button>`;
      }).join("");
      return `<div class="edict-lever" role="group" aria-label="${names[j]}"><b>${names[j]}</b>${options}</div>`;
    }).join("");
    const status = actual ? `第 ${draft.day} 日旧令` : failed ? "账册已变，请重签" : !edict ? "尚未签发" : q.changed ? "改令待签" : "现令执行中";
    let tip = actual ? "正在查阅上次结算。可返回试算，查看新政策对下一日的影响。"
      : failed ? "原票据已失效。草案已保留，请核对最新货物与税额。"
      : explanation(focus, draft, q.team, edict);
    const next = q.next;
    if (edict && q.changed && current && !actual && !failed) {
      const cash = next.net + next.sales - current.net - current.sales;
      tip += `<span class="edict-diff">较现令　民心 ${change(next.favor - current.favor)}　入库 ${change(cash)}　闸卫 ${change(next.duty - current.duty)}</span>`;
    }
    const actions = actual ? btn("portEdictDate:0", "返回试算", "primary")
      : btn("portEdictReset", "还原", "", same(draft, base) && !failed) +
        btn("portEdictSign", q.changed ? edict ? "签发新令" : "签发治城令" : "已签发", "primary", !q.changed);
    return `<section class="edict-mandate">
      <div class="edict-caption">${seal}<div><h3>治城令</h3><small aria-live="polite">${status}</small></div></div>
      <div class="edict-levers">${levers}</div>
      <small class="edict-hint">${tip}</small>
      <div class="edict-sign">${actions}</div>
    </section>`;
  }
  function ledger(r, current, last, { art, btn, resource }) {
    // Only these three transfers concern the old town. The residual also
    // includes the southern quay, surplus sales and any convoy arrival.
    const rest = r.end.map((n, i) => n - r.start[i] - (i ? 0 : r.baked) + r.civil[i] + r.army[i]);
    const eaten = r.civil[0] + r.civil[1] + (Number(!!r.halfBefore) - Number(!!r.half)) / 2;
    const rows = [
      ["交货后", r.start], ["烘焙", [r.baked, 0], true],
      ["民粮", r.civil.map((n) => -n), true], ["军粮", r.army.map((n) => -n), true],
      ["南堤与商运", rest, true], ["日末余粮", r.end],
    ].map(([name, values, signed]) =>
      `<tr><th scope="row">${name}</th>${values.map((n) => `<td>${signed ? change(n) : n}</td>`).join("")}</tr>`,
    ).join("");
    return `<section class="edict-ledger">
      <div class="edict-day"><h3>第 ${r.day} 日</h3>
        ${btn("portEdictDate:0", "试算", !current ? "active" : "")}${btn("portEdictDate:1", "实账", current ? "active" : "", !last)}</div>
      <table aria-label="粮仓出入账"><thead><tr><th>粮仓</th><th>${art(1)}面包</th><th>${art(6)}鲜鱼</th></tr></thead><tbody>${rows}</tbody></table>
      <small class="edict-remnant" title="上次余量 · ${half(r.halfBefore)}">住户用餐 ${eaten} 份　${r.half ? "余" + half(r.half) : r.halfBefore ? "已用上次余粮" : "无半份结余"}</small>
      <div class="edict-brew">${art(0)}${art(5)}<span>小麦 ${number(-r.grain)}　陶器 ${number(-r.jars)}<br>酿酒 ${number(r.brewed)}　开席 ${number(-r.served)}</span><strong>${r.brew} <em>/12 桶</em></strong></div>
      <div class="edict-coins"><span>旧城税<br><b>${r.gross}</b></span>
        <span title="军饷只从当日旧城税中扣除">军饷<br><b>${number(-r.wage)}</b></span>
        <span title="旧城扣除军饷后加南堤税收">全城净税<br><b>${r.net}</b></span>
        <span>出口<br><b>${r.sales}</b></span>
        <span title="全城净税与出口之和">入库合计<br>${resource(4)} <b>${r.net + r.sales}</b></span></div>
    </section>`;
  }
  function assess(r) {
    if (!r.houses) return ["建造民居以招徕街坊", "wardOpen", "规划"];
    if (r.cut || r.thirsty)
      return [`缺粮 ${r.hungry} 户 · 缺水 ${r.thirsty} 户 · 配送中断 ${r.cut} 户`, "wardOpen", "规划"];
    if (r.hungry) return ["缺粮 " + r.hungry + " 户，补充面包或鱼", "portTab:2", "市价"];
    return [r.houses + " 户粮水齐备", "portTab:0", "街巷"];
  }
  function guards(r) {
    if (!r.watch) return "选择征卫人数并签发，开始招募";
    if (r.hands < r.watch) return "缺少人手，扩建民居或调整排班";
    const stores = r.start[0] + r.start[1] + r.baked - r.civil[0] - r.civil[1];
    if (!r.gross) return "没有旧城税，无法训练或发放军饷";
    if (!stores) return "民粮优先，没有余粮训练或驻防";
    if (r.duty < Math.min(r.trained, r.hands)) return "余粮或税金不足，未付清者停哨";
    if (r.stitched) return "新训一人，日结后可上岗";
    if (r.trained < r.hands) return "缺少布匹，暂停训练";
    return "当值卫兵可以驻守城闸";
  }
  function report(s, r, q, actual, { btn }) {
    const O = FrostOrdinance;
    const [note, target, label] = assess(r);
    const causes = r.changes.map((n, i) => `<span>${O.causes[i]} ${change(n)}</span>`).join("");
    const count = O.muster(s);
    const badges = Array.from({ length: 6 }, (_, i) =>
      `<i class="${i < r.duty ? "on" : i < r.trained ? "drilled" : i < r.watch ? "called" : ""}"></i>`,
    ).join("");
    const trend = r.favor >= 65 ? "安居" : r.favor < 35 ? "离散" : "平稳";
    const growth = `净迁入 ${number(r.settlersBefore)} → ${number(r.settlers)}`;
    return `<section class="edict-people">
      <div class="edict-favor">
        <h3>民心　${trend}</h3><strong>${r.favorBefore} → <b>${r.favor}</b></strong>
        <div class="edict-meter" role="meter" aria-label="民心" aria-valuenow="${r.favor}" aria-valuemin="0" aria-valuemax="100"><i style="left:${r.favor}%"></i></div>
      </div>
      <div class="edict-causes">${causes}</div>
      <div class="edict-homes"><span>${growth}${actual ? "" : "　上限 " + q.team.billets}<small>民心 65 起迁入，低于 35 迁出</small></span>
        ${btn(target, label + " ›")}</div>
      <div class="edict-need ${r.hungry || r.thirsty ? "ember" : "river"}">${note}</div>
      <div class="edict-watch">
        <div><h3>闸卫</h3><span aria-hidden="true">${badges}</span><b>当值 ${r.duty} / ${r.watch}</b></div>
        <small>抽调 ${r.hands}　已训 ${r.trained}　消耗布匹 ${r.stitched}</small>
        <small>${guards(r)}</small>
      </div>
      ${btn("muster", "驻闸轮值　·　当前可派 " + count + " 人 ›", "edict-muster")}
    </section>`;
  }
  function panel(g, ui, ctx, api) {
    const c = g.s.civic, edict = c.edict, live = FrostOrdinance.policy(g.s);
    if (!ui.edict || !same(ui.edict.base, live)) {
      ui.edict = { draft: { ...live }, base: live, focus: -1, actual: false, failed: false };
    }
    const desk = ui.edict;
    const q = FrostCivic.edictQuote(g, desk.draft);
    desk.ticket = q?.changed && !desk.actual ? q.ticket : null;
    if (!q)
      return `<div class="edict-missing">暂时无法核算治城令。${api.btn("portEdictReset", "重看账册")}</div>`;
    const actual = !!(desk.actual && edict?.last);
    const receipt = actual ? edict.last : q.next;
    return `<div class="edict-sheet">${mandate(desk, edict, q, actual, ctx.prediction.next.civic.edict?.last, api)}${ledger(receipt, actual, edict?.last, api)}${report(g.s, receipt, q, actual, api)}</div>`;
  }
  function act(g, ui, cmd, n, val, confirm) {
    if (ui.tab !== 7 || !g.town || !g.s.civic.open || !ui.edict) return false;
    const desk = ui.edict;
    if (cmd === "portEdictSign") {
      if (desk.actual || !desk.ticket) return false;
      const ok = FrostCivic.edictApply(g, desk.ticket);
      desk.ticket = null;
      desk.failed = !ok;
      desk.actual = false;
      if (ok) ui.edict = null;
      return confirm(ok, "治城令已签发 · 下一次日结按新令执行", "账册已变化，请复核后重新签发");
    }
    if (cmd === "portEdictReset") ui.edict = null;
    if (cmd === "portEdictDate" && (n === 0 || (n === 1 && g.s.civic.edict?.last))) {
      desk.actual = n === 1;
      desk.ticket = null;
    }
    if (cmd === "portEdictSet") {
      const key = fields[n];
      const allowed = key && (n === 4 ? FrostOrdinance.watches.includes(val) : Number.isInteger(val) && val >= 0 && val <= 2);
      if (!allowed) return false;
      desk.focus = n;
      desk.draft = { ...desk.draft, [key]: val };
      desk.ticket = null;
      desk.failed = desk.actual = false;
    }
    return false;
  }
  return { panel, act };
})();
