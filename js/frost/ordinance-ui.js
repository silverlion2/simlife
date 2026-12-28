"use strict";
// The desk holds an unsigned policy and the exact ticket under the seal.
// Neither a redraw, a trip to market nor the previous receipt spends goods.
const FrostOrdinanceUI = (() => {
  const fields = ["tax", "ration", "menu", "tap", "watch", "joint", "quay"];
  const names = ["赋税", "配给", "食谱", "麦酒", "征卫", "军饷", "粮制"];
  const number = (n) => n > 0 ? "+" + n : n < 0 ? "−" + Math.abs(n) : "0";
  const tone = (n) => n > 0 ? "river" : n < 0 ? "ember" : "";
  const change = (n) => `<b class="${tone(n)}">${number(n)}</b>`;
  const same = (a, b) => fields.every((k) => a[k] === b[k]);
  const half = (id) => ["无", "半块面包", "半条鱼"][id];
  const policies = () => {
    const O = FrostOrdinance;
    return [FrostCivic.taxes, O.rations, O.menus, O.taps, O.watches.map((n) => n ? n + "人" : "停征"), O.funding, O.scopes];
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
      return ["轻税让民心每天增加 2，税额减半。", "常税按标准收取，对民心没有影响。", "重税让老城多缴 75%、南堤多缴 50%，民心减 4。"][p.tax] +
        "民心低于 35 时，老城税再减半。";
    if (chosen === 1)
      return ["半粮节省粮食，民心减少 4。剩余的半份留到下一日。", "每户按常量领餐。要让南堤先于闸卫领餐，可选合饷并接通城门。", "粮水齐备时，双粮使民心增加 3。两岸同粮时每岸分两轮发。"][p.ration];
    if (chosen === 2)
      return "首选见底时自动补发另一种。居民同日吃到两种食物，民心增加 1。";
    if (chosen === 3)
      return ["停酿会保留现有麦酒。开席时每日用一桶，民心增加 2。", "备酒只酿不饮。每天烘焙后用 2 小麦和 1 陶器酿 2 桶，最多存 12 桶。", "烘焙后酿酒并开席。每天用一桶麦酒，民心增加 2。"][p.tap];
    if (chosen === 6) return p.quay
      ? "南堤照配给和食谱领餐，粮水计入民心。双粮分两轮，半粮放慢安居。"
      : "南堤每户一份面包或鱼。配给与食谱仅约束老城。";
    if (chosen === 5) return !p.joint ? "从当日旧城税发饷。供粮顺序为旧城、闸卫、南堤。"
      : !e?.bridge ? "未接通城门，仍按旧制。在 F6 连通桥头的街道上架门。"
      : "先供两岸居民。旧城税不足时，南堤当日住户税补差额。";
    if (chosen === 4)
      return team.watch < p.watch ? "每间开工的工坊保留两人。人手不足时可停工或扩建民居。"
        : "每天用 1 匹布训练一人。每两名闸卫需 1 份粮和 1 金税款。";
    return e ? "新令签发后可随时修改。民心达到 80 时，老城纳税户多缴 1 金。"
      : "签发后开始计算民心、迁入和驻防。每胜五场结算一日，可随时改令。";
  }
  function mandate(ui, edict, q, actual, current, { btn }) {
    const { base, focus, failed } = ui;
    const draft = actual ? {joint:0, quay:0, ...edict.last} : ui.draft;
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
      : explanation(focus, draft, q.team, focus === 5 ? q.next : edict);
    const next = q.next;
    if (edict && q.changed && current && !actual && !failed) {
      const cash = next.net + next.sales - current.net - current.sales;
      tip += `<span class="edict-diff">较现令　民心 ${change(next.favor - current.favor)}　入库 ${change(cash)}　闸卫 ${change(next.duty - current.duty)}</span>`;
    }
    const actions = actual ? btn("portEdictDate:0", "返回试算", "primary")
      : btn("portEdictReset", "还原", "", same(draft, base) && !failed) +
        btn("portEdictSign", q.changed ? edict ? "签发新令" : "签发治城令" : "已签发", "primary", !q.changed);
    return `<section class="edict-mandate">
      <div class="edict-caption">${seal}<div><h3>治城令</h3><small aria-live="polite">${status}</small></div>
        ${actual ? "" : btn("portEdictYear", "过冬推演 ›")}</div>
      <div class="edict-levers">${levers}</div>
      <small class="edict-hint">${tip}</small>
      <div class="edict-sign">${actions}</div>
    </section>`;
  }
  function ledger(r, current, last, { art, btn, resource }, south) {
    // Only these three transfers concern the old town. The residual also
    // includes the southern quay, surplus sales and any convoy arrival.
    const rest = r.end.map((n, i) => n - r.start[i] - (i ? 0 : r.baked) + r.civil[i] + r.army[i]);
    const eaten = r.civil[0] + r.civil[1] + (Number(!!r.halfBefore) - Number(!!r.half)) / 2;
    const rows = [
      ["交货后", r.start], ["烘焙", [r.baked, 0], true],
      ["老城民粮", r.civil.map((n) => -n), true], ["军粮", r.army.map((n) => -n), true],
      ["南堤与商运", rest, true], ["日末余粮", r.end],
    ].map(([name, values, signed]) =>
      `<tr><th scope="row">${name}</th>${values.map((n) => `<td>${signed ? change(n) : n}</td>`).join("")}</tr>`,
    ).join("");
    return `<section class="edict-ledger">
      <div class="edict-day"><h3>第 ${r.day} 日</h3>
        ${btn("portEdictDate:0", "试算", !current ? "active" : "")}${btn("portEdictDate:1", "实账", current ? "active" : "", !last)}</div>
      <table aria-label="粮仓出入账"><thead><tr><th>粮仓</th><th>${art(1)}面包</th><th>${art(6)}鲜鱼</th></tr></thead><tbody>${rows}</tbody></table>
      <small class="edict-remnant" title="上次余量 · ${half(r.halfBefore)}">老城用餐 ${eaten} 份　${r.half ? "余" + half(r.half) : r.halfBefore ? "已用上次余粮" : "无半份结余"}</small>
      ${south?.homes?`<small class="edict-tray">南堤　面包 ${south.loaves/2}　鱼 ${south.fish/2}　${south.half?"余"+half(south.half):"应供 "+(south.homes*south.units/2)+" 份"}</small>`:""}
      <div class="edict-brew">${art(0)}${art(5)}<span>小麦 ${number(-r.grain)}　陶器 ${number(-r.jars)}<br>酿酒 ${number(r.brewed)}　开席 ${number(-r.served)}</span><strong>${r.brew} <em>/12 桶</em></strong></div>
      <div class="edict-coins"><span>旧城税<br><b>${r.gross}</b></span>
        <span title="旧城支出 ${r.wage - (r.aid || 0)} 金，南堤代饷 ${r.aid || 0} 金。只用当日住户税。">军饷<br><b>${number(-r.wage)}</b></span>
        <span title="旧城与南堤入账后扣除军饷">全城净税<br><b>${r.net}</b></span>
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
    if (r.joint && !r.bridge) return "合饷未通，先在南堤架设城门";
    if (!r.watch) return "选择征卫人数并签发，开始招募";
    if (r.hands < r.watch) return "缺少人手，扩建民居或调整排班";
    const stores = r.reserve ?? (r.start[0] + r.start[1] + r.baked - r.civil[0] - r.civil[1]);
    if (!r.gross && !r.grant) return r.joint ? "两岸暂无住户税，无法供饷" : "旧城无税，试试两岸合饷";
    if (!stores) return "民粮优先，没有余粮训练或驻防";
    if (r.duty < Math.min(r.trained, r.hands)) return "余粮或税金不足，未付清者停哨";
    if (r.stitched) return "新训一人，日结后可上岗";
    if (r.trained < r.hands) return "缺少布匹，暂停训练";
    return "当值卫兵可以驻守城闸";
  }
  function report(s, r, q, actual, { btn }, south) {
    const O = FrostOrdinance;
    let [note, target, label] = assess(r);
    const two=!!south?.homes;
    const trouble=two&&(south.hungry||south.dry);
    if(two){
      note=`老城缺餐 ${r.hungry} · 缺水 ${r.thirsty}　南堤缺餐 ${south.hungry} · 缺水 ${south.dry}`;
      if(trouble&&!actual){
        const home=q.prediction.result.ledger.south?.homes.find(l=>FrostBorough.supper.short(l)||!l.from[2]);
        if(home){
          target="edictDoor:"+home.at;
          label=FrostBorough.address(home.at)+" 现状";
        }
      }
    }
    const causes = r.changes.map((n, i) => `<span>${O.causes[i]} ${change(n)}</span>`).join("");
    const count = O.muster(s);
    const badges = Array.from({ length: 6 }, (_, i) =>
      `<i class="${i < r.duty ? "on" : i < r.trained ? "drilled" : i < r.watch ? "called" : ""}"></i>`,
    ).join("");
    const leaving = r.settlers < r.settlersBefore;
    const movingIn = r.settlers > r.settlersBefore;
    const trend = leaving ? "迁出" : movingIn ? "迁入" :
      r.favor >= 65 ? "安居" : r.favor < 35 ? "离散" : "平稳";
    const cause = r.favor >= 65 ? (leaving ? "床位减少，迁出一人" : "民心 65 起可招来新居民") :
      r.favor < 35 ? (movingIn ? "床位减少，迁居名额调整" : "民心低于 35，居民逐日离开") :
      r.favor < 50 ? (leaving ? "低于 50，新来者逐日离开" : "民心 35 至 49，难留新住户") :
      movingIn ? "民心回到 50，原居民回迁" : "民心 50 至 64，留住新居民";
    const growth = `净迁入 ${number(r.settlersBefore)} → ${number(r.settlers)}`;
    return `<section class="edict-people">
      <div class="edict-favor">
        <h3>民心　${trend}</h3><strong>${r.favorBefore} → <b>${r.favor}</b></strong>
        <div class="edict-meter" role="meter" aria-label="民心" aria-valuenow="${r.favor}" aria-valuemin="0" aria-valuemax="100"><i style="left:${r.favor}%"></i></div>
      </div>
      <div class="edict-causes">${causes}</div>
      <div class="edict-homes"><span>${growth}${actual ? "" : "　上限 " + q.team.billets}<small>${cause}</small></span>
        ${btn(target, label + " ›")}</div>
      <div class="edict-need ${r.hungry || r.thirsty || trouble ? "ember" : "river"}">${note}</div>
      <div class="edict-watch">
        <div><h3>闸卫</h3><span aria-hidden="true">${badges}</span><b>当值 ${r.duty} / ${r.watch}</b></div>
        <small>抽调 ${r.hands}　已训 ${r.trained}　耗布 ${r.stitched}${r.bridge ? "　代饷 "+r.aid+"/"+r.grant : ""}</small>
        <small>${guards(r)}</small>
      </div>
      ${btn("muster", "驻闸轮值　·　当前可派 " + count + " 人 ›", "edict-muster")}
    </section>`;
  }
  // Keep the time axis shared. Each series has its own labeled range, so
  // a full granary cannot squeeze the six sentry positions into one pixel.
  const remains=(r,i)=>(r.end?r.end[i]:(i?r.fish:r.bread))+
    (Number(r.half===i+1)+Number(r.supper?.half===i+1))/2;
  const provisions = (r) => remains(r,0)+remains(r,1);
  const hungry=r=>r.hungry+(r.supper?.hungry||0);
  const thirsty=r=>r.thirsty+(r.supper?.dry||0);
  function plots(plan, index) {
    const days = plan.trial, other = plan.current || plan.unsigned;
    const count = days.length, step = 600 / count;
    const cap = Math.max(1, ...days.map(provisions), ...other.map(provisions));
    const series = [
      ["民心", 100, (r) => r.favor],
      ["余粮", cap, provisions],
      ["当值", 6, (r) => r.duty],
    ];
    const labels = series.map(([title, max, at]) =>
      `<div>${title}<b>${at(days[index])}</b><small>0 – ${max}</small></div>`,
    ).join("");
    const numbered = days.at(-1).day < 100;
    const buttons = days.map((r, j) => {
      const hint = `第 ${r.day} 日 · 民心 ${r.favor} · 余粮 ${provisions(r)} · 闸卫 ${r.duty} · 缺餐 ${hungry(r)} · 缺水 ${thirsty(r)}`;
      return `<button data-act="portEdictDay:${j}" class="${hungry(r)||thirsty(r)?"edict-short":""}" aria-pressed="${j === index}" title="${hint}" aria-label="${hint}"><span>${numbered ? r.day : "+" + (j + 1)}</span></button>`;
    }).join("");
    // The city's year may start on the final day of a season.
    const spans = [];
    days.forEach((r) => {
      if (spans.at(-1)?.season === r.season) spans.at(-1).size++;
      else spans.push({ season: r.season, size: 1 });
    });
    const bands = spans.map(({ season, size }) => {
      const label = size === 1 ? "春夏秋冬"[season] : FrostCivic.seasons[season];
      return `<span class="edict-climate-${season}" style="flex:${size}">${label}</span>`;
    }).join("");
    const curves = series.map(([, max, read], row) => {
      const x = (j) => (j + 0.5) * step;
      const y = (r) => 68 - Math.round(read(r) / max * 600) / 10;
      const line = (a) => a.map((r, j) => x(j) + "," + y(r)).join(" ");
      const reference = plan.current || row === 1 ? `<polyline class="prior" points="${line(other)}"/>` : "";
      const ticks = row === 0 ? '<path class="levels" d="M0 29H600 M0 47H600"/>' : "";
      const marks = days.map((r, j) => `<circle cx="${x(j)}" cy="${y(r)}" r="${j === index ? 4.6 : 2}"/>`).join("");
      return `<g transform="translate(0 ${row * 76})" class="series-${row}">
        <path class="floor" d="M0 68H600"/>${ticks}${reference}
        <polyline points="${line(days)}"/>${marks}</g>`;
    }).join("");
    return `<div class="edict-timeline"><div class="edict-axis">${labels}</div>
       <div class="edict-plot"><div class="edict-bands">${bands}</div>
        <svg viewBox="0 0 600 228" preserveAspectRatio="none" aria-hidden="true">${curves}</svg>
        <div class="edict-days">${buttons}</div>
       </div></div>`;
  }
  function comparison(plan, index, label) {
    const t = plan.trial[index], c = (plan.current || plan.unsigned)[index];
    const title = `${FrostCivic.seasons[t.season]} · 第 ${t.day} 日`;
    const orders = policies().map((list, i) => list[i === 4 ? FrostOrdinance.watches.indexOf(t.watch) : t[fields[i]]]);
    const rows = [
      ["民心", (r) => r.favor],
      ["余面包", (r) => remains(r,0)],
      ["余鲜鱼", (r) => remains(r,1)],
      [t.supper?.homes ? "老城缺餐" : "缺餐户", (r) => r.hungry],
      [t.supper?.homes ? "老城缺水" : "缺水户", (r) => r.thirsty],
      ...(t.supper?.homes ? [["南堤缺餐",(r)=>r.supper?.hungry],["南堤缺水",(r)=>r.supper?.dry]] : []),
      ["当值闸卫", (r) => r.duty],
      ["净税", (r) => r.net],
      ["入库总额", (r) => r.profit],
    ].map(([name, at]) =>
      `<tr><th scope="row">${name}</th><td>${at(c) ?? "—"}</td><td>${at(t)}</td></tr>`,
    ).join("");
    // Use the address that opens in the roll. A closed home, an idle
    // market and a city with no bread call for different interventions.
    const first = plan.roll.find(row => row.days[index].issue);
    const advice = first
      ? first.name + " · " + FrostRationRoll.reason(first.days[index].meal, first.id >= 0)
      : t.duty < t.watch ? guards(t)
      : t.favor < 35 ? "民心低迷。减税、增粮或开席有助留住居民。"
      : t.favor >= 80 ? "民心旺盛。下一日老城纳税户可多缴 1 金。"
      : t.favor >= 65 ? "城里有空床时，每日多迁入一人。"
      : "这一天餐食和供水充足。留好余粮，预备冬日麦田减产。";
    return `<section class="edict-comparison">
      <div><h3 aria-live="polite">${title}</h3>
        <span class="edict-trial">${orders.join("　")}</span></div>
      <table><thead><tr><th>当日账</th><th>${label}</th><th>试行</th></tr></thead><tbody>${rows}</tbody></table>
      <small>${advice}</small>
    </section>`;
  }
  function winter(g, desk, { btn }) {
    const plan = FrostWardplan.edictYear(g, desk.draft, undefined, true);
    const back = btn("portEdictBack", "返回改令", "primary");
    if (!plan) return `<div class="edict-missing">本次推演已失效。${back}</div>`;
    const first = plan.current || plan.unsigned;
    const trial = plan.trial, index = desk.day;
    const tax = (receipts) => receipts.reduce((sum, r) => sum + r.net, 0);
    const old = tax(first), proposed = tax(trial);
    const shortage = trial.findIndex(hungry);
    const drought = trial.findIndex(thirsty);
    const start = FrostOrdinance.muster(g.s);
    const short = trial.findIndex((r, j) => r.duty < (j ? trial[j - 1].duty : start));
    const full = trial.findIndex((r) => r.watch && r.duty < r.watch);
    const stamp = plan.current ? "现令" : "未签";
    if (desk.households && plan.roll.length) return FrostRationRoll.calendar(plan, desk, stamp, btn);
    const find = (n, clear, issue) => n < 0 ? `<span class="river">${clear}</span>`
      : btn("portEdictJump:" + n, `${issue} · 第 ${trial[n].day} 日 ›`, "edict-jump");
    return `<div class="edict-sheet edict-year"><section class="edict-annual">
      <div class="edict-year-top"><h3>过冬推演</h3>
        <span class="edict-key"><i></i>试行 <i></i>${stamp}</span>${plan.roll.length ? btn("portEdictRoll", "逐户粮历 ›", "rr-entry") : ""}${back}</div>
      <div class="edict-year-totals"><span>全年净税　${old} → <b>${proposed}</b>　${change(proposed - old)}</span>
        <span>未来 ${trial.length} 日 · 点日期查账</span></div>
      ${plots(plan, index)}
      <div class="edict-warnings">${find(shortage, "全年口粮充足", "首次缺粮")}${drought<0?"":find(drought,"","缺水")}
        ${short >= 0 ? find(short, "", "闸卫减员") : find(full, desk.draft.watch ? "闸卫足额" : "本令停征", "闸卫缺编")}</div>
      <small>${plan.current ? "按小队行程推演，余粮含半份。民心参考线为 35 和 65。" : "未签发时不计算民心或驻防。虚线仅比较余粮。"}
        ${g.s.paused ? "小队休整中，按复工后推演。" : "不扣资源或推进日期。"}</small>
      </section>${comparison(plan, index, stamp)}</div>`;
  }
  function panel(g, ui, ctx, api) {
    const c = g.s.civic, edict = c.edict, live = FrostOrdinance.policy(g.s);
    if (!ui.edict || !same(ui.edict.base, live)) {
      ui.edict = { draft: { ...live }, base: live, focus: -1, actual: false, failed: false };
    }
    const desk = ui.edict;
    if (desk.year) return winter(g, desk, api);
    const q = FrostCivic.edictQuote(g, desk.draft);
    desk.ticket = q?.changed && !desk.actual ? q.ticket : null;
    if (!q)
      return `<div class="edict-missing">暂时无法核算治城令。${api.btn("portEdictReset", "重看账册")}</div>`;
    const actual = !!(desk.actual && edict?.last);
    const receipt = actual ? edict.last : q.next;
    const south=(actual?c:q.prediction.next.civic).south?.last?.supper;
    return `<div class="edict-sheet">${mandate(desk, edict, q, actual, ctx.prediction.next.civic.edict?.last, api)}${ledger(receipt, actual, edict?.last, api, south)}${report(g.s, receipt, q, actual, api, south)}</div>`;
  }
  function act(g, ui, cmd, n, val, confirm) {
    if (ui.tab !== 7 || !g.town || !g.s.civic.open || !ui.edict) return false;
    const desk = ui.edict;
    if (desk.year) {
      if (cmd === "portEdictBack") desk.households = desk.year = false;
      if (["portEdictRoll","portEdictGraph","portEdictHouse","portEdictPage","portEdictIssue"].includes(cmd)) {
        const plan = FrostWardplan.edictYear(g, desk.draft, undefined, true);
        FrostRationRoll.turn(plan?.roll, desk, cmd, n, val);
      }
      if ((cmd === "portEdictDay" || cmd === "portEdictJump") &&
        Number.isInteger(n) && n >= 0 && n < FrostCivic.quarter * 4)
        desk.day = n;
      return false;
    }
    if (cmd === "portEdictYear" && !desk.actual) {
      desk.year = true;
      desk.day = 0;
      desk.ticket = null;
      return false;
    }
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
      const allowed = key && (n === 4 ? FrostOrdinance.watches.includes(val) : Number.isInteger(val) && val >= 0 && val <= (n >= 5 ? 1 : 2));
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
