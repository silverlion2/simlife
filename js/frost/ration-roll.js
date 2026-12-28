"use strict";
// Read the already disbursed portions on a simulated day. The calendar
// knows no stock transfers, signing, passage of time or building prices.
const FrostRationRoll = (() => {
  const C = typeof module !== "undefined" ? require("./civic") : FrostCivic;
  const B = typeof module !== "undefined" ? require("./borough") : FrostBorough;
  const pageSize = 5;
  const risk = (m) => Number(m.food < m.need) + 2 * Number(m.dry);
  // The two banks may have the same plot number. Keep both in one list
  // using a negative address for each old town lot (including lot zero).
  function snapshot(ledger) {
    const entries = ledger.ledgers.map((h) => ({
      id: -1 - h.site,
      food: h.food,
      need: h.need,
      bread: h.bread,
      fish: h.fish,
      tax: h.tax,
      dry: h.missing.includes("供水"),
      route: h.missing.includes("配送") ? "未配送" : "配餐点",
    }));
    for (const h of ledger.south?.homes || []) {
      const { food, need, bread, fish, market, pickup, aid } = h.plate;
      const route = !h.open
        ? "住户停用"
        : aid || pickup
          ? market
            ? "联合送餐"
            : aid
              ? "常平仓"
              : "分餐台"
          : h.from[3]
            ? B.address(h.from[3].at) + " 街市"
            : "未配送";
      entries.push({ id: h.at, food, need, bread, fish, tax: h.levy, dry: !h.from[2], route });
    }
    return entries;
  }
  function compare(prior, trial) {
    if (!trial.length) return [];
    const rows = new Map(
      trial[0].map(({ id }) => [
        id,
        { id, name: id < 0 ? C.key(-1 - id) : B.address(id), missed: 0, first: trial.length, days: [] },
      ])
    );
    trial.forEach((day, i) => {
      const old = new Map(prior[i].map((m) => [m.id, m]));
      for (const m of day) {
        const row = rows.get(m.id),
          issue = risk(m);
        if (issue) {
          row.missed++;
          row.first = Math.min(row.first, i);
        }
        row.days.push({ old: old.get(m.id), meal: m, issue });
      }
    });
    return Array.from(rows.values()).sort(
      (a, b) => a.first - b.first || b.missed - a.missed || a.id - b.id
    );
  }
  const labels = ["粮水齐备", "缺餐", "缺水", "缺餐且缺水"];
  const values = (m) => m.food + "/" + m.need;
  function reason(meal, south) {
    if (meal.route === "住户停用") return "这户没有在街区领餐。查街道与火情，再看仓令。";
    if (meal.route === "未配送")
      return south
        ? "街市没送到。按 Y 试铺街市，或给邻里开仓周济。"
        : "配餐点未覆盖。到街道查配送，把住户迁近市集。";
    if (meal.food < meal.need)
      return south ? "先查预留与仓粮，再安排周济。双粮要留足第二轮。" : "补充面包和鲜鱼，或试算较小份量。";
    if (meal.dry) return south ? "查井亭、道路与当班人手。" : "把住户搬近公井，或补建引水塔。";
    return "当天粮水齐备。点另一格可以比较其他住户和日期。";
  }
  function account(row, day, stamp, btn) {
    const { meal, old, issue } = row.days[day],
      south = row.id >= 0;
    const visit = south ? "edictDoor:" + row.id : "portManage:" + (-row.id - 1);
    const entries = {
      "领餐/应领": values,
      面包: (m) => m.bread,
      鱼: (m) => m.fish,
      供水: (m) => (m.dry ? "缺水" : "已到"),
      送餐: (m) => m.route,
      户税: (m) => m.tax + " 金",
    };
    const body = Object.entries(entries)
      .map(
        ([name, get]) => `<tr><th scope="row">${name}</th><td>${get(old)}</td><td>${get(meal)}</td></tr>`
      )
      .join("");
    return `<section class="edict-comparison rr-account">
     <div><h3 aria-live="polite">${south ? "南堤" : "老城"}　${row.name}</h3>
     <span class="${issue ? "ember" : "river"} rr-balance">${labels[issue]}　·　试行短缺 ${row.missed} 夜</span></div>
     <table><thead><tr><th>分户账</th><th>${stamp}</th><th>试行</th></tr></thead><tbody>${body}</tbody></table>
     <small>${reason(meal, south)}</small>
     ${btn(visit, "查 " + row.name + " 现状　›", "rr-visit")}
   </section>`;
  }
  function calendar(plan, desk, stamp, btn) {
    const { roll, trial } = plan;
    const index = desk.day;
    let i = roll.findIndex((r) => r.id === desk.house);
    if (i < 0) i = 0;
    desk.addresses = roll.map((h) => h.id);
    const row = roll[i],
      page = Math.floor(i / pageSize),
      pages = Math.ceil(roll.length / pageSize);
    const rows = roll.slice(page * pageSize, (page + 1) * pageSize);
    const numbers = trial.at(-1).day < 100;
    const heading = trial
      .map(
        ({ day }, n) =>
          `<span class="${n === index ? "rr-date" : ""}">${numbers ? day : "+" + (n + 1)}</span>`
      )
      .join("");
    const bands = [];
    for (const d of trial) {
      if (bands.at(-1)?.s === d.season) bands.at(-1).n++;
      else bands.push({ s: d.season, n: 1 });
    }
    const seasons = bands
      .map(
        (b) =>
          `<span class="edict-climate-${b.s}" style="grid-column:span ${b.n}">${b.n === 1 ? "春夏秋冬"[b.s] : C.seasons[b.s]}</span>`
      )
      .join("");
    const header = `<div class="rr-grid rr-heading"><span>试行</span>${seasons}<span>门牌</span>${heading}</div>`;
    const cells = rows
      .map((h) => {
        const focus = row.id === h.id;
        const days = h.days
          .map(({ issue, meal }, n) => {
            const label =
              h.name +
              " · 第 " +
              trial[n].day +
              " 日 · " +
              labels[issue] +
              " · 领餐 " +
              values(meal) +
              " 份";
            return `<button data-act="portEdictHouse:${h.id},${n}" title="${label}" aria-label="${label}"
         tabindex="${n === index && focus ? 0 : -1}" class="rr-cell rr-state-${issue}${n === index ? " rr-mark" : ""}" aria-pressed="${n === index && focus}"><i></i></button>`;
          })
          .join("");
        return `<div class="rr-grid rr-row${focus ? " rr-current" : ""}"><span>${h.name}</span>${days}</div>`;
      })
      .join("");
    const key = ["齐备", "缺餐", "缺水", "两缺"]
      .map((name, n) => `<span class="rr-state-${n}"><i></i>${name}</span>`)
      .join("");
    const d = trial[index];
    const count = (flag) => roll.filter((h) => h.days[index].issue & flag).length;
    return `<div class="edict-sheet edict-year rr-open"><section class="edict-annual">
     <div class="edict-year-top"><h3>逐户粮历</h3><span class="rr-key">${key}</span>${btn("portEdictGraph", "看曲线")}${btn("portEdictBack", "返回改令", "primary")}</div>
     <div class="edict-year-totals"><b>${C.seasons[d.season]} · 第 ${d.day} 日</b><span>当天缺餐 ${count(1)} 户　缺水 ${count(2)} 户　·　共 ${roll.length} 户</span></div>
     <div class="rr-book" style="--rows:${rows.length}">${header}${cells}</div>
     <div class="rr-pages">${btn("portEdictPage:-1", "‹ 上一页", "", !page)}<span>${page + 1} / ${pages}</span>${btn("portEdictPage:1", "下一页 ›", "", page === pages - 1)}
     ${btn("portEdictIssue", "下次短缺　›", "", !row.missed)}</div>
     <small>方向键选户与日期。${numbers ? "按首次短缺排序。" : "＋1 从今夜算起。"}查看现状时保留草案。</small>
   </section>${account(row, index, stamp, btn)}</div>`;
  }
  function turn(roll, desk, cmd, n, val) {
    if (!roll?.length) return;
    const pos = Math.max(
      0,
      roll.findIndex((h) => h.id === desk.house)
    );
    const row = roll[pos],
      len = row.days.length;
    if (cmd === "portEdictRoll") {
      desk.house = (roll.find((h) => h.days[desk.day].issue) || row).id;
      desk.households = true;
    } else if (desk.households) {
      if (cmd === "portEdictGraph") desk.households = false;
      if (
        cmd === "portEdictHouse" &&
        roll.some((h) => h.id === n) &&
        Number.isInteger(val) &&
        val >= 0 &&
        val < len
      ) {
        desk.day = val;
        desk.house = n;
      }
      if (cmd === "portEdictPage" && (n === 1 || n === -1)) {
        const next = (Math.floor(pos / pageSize) + n) * pageSize;
        if (roll[next]) desk.house = roll[next].id;
      }
      if (cmd === "portEdictIssue") {
        for (let i = 1; i <= len; i++) {
          const at = (desk.day + i) % len;
          if (row.days[at].issue) {
            desk.day = at;
            break;
          }
        }
      }
    }
  }
  // Navigation refers to the last displayed order. Address changes at
  // midnight are rechecked against the fresh roll by turn().
  function navigate(desk, key) {
    const ids = desk?.addresses;
    if (!desk?.year || !desk.households || !ids?.length) return null;
    const at = Math.max(0, ids.indexOf(desk.house));
    const peak = 4 * C.quarter - 1;
    const jump = { ArrowDown: 1, ArrowUp: -1, PageDown: pageSize, PageUp: -pageSize };
    const date = { ArrowRight: desk.day + 1, ArrowLeft: desk.day - 1, Home: 0, End: peak };
    if (!Object.hasOwn(jump, key) && !Object.hasOwn(date, key)) return null;
    const row = Math.max(0, Math.min(ids.length - 1, at + (jump[key] ?? 0)));
    const day = Math.max(0, Math.min(peak, date[key] ?? desk.day));
    return "portEdictHouse:" + ids[row] + "," + day;
  }
  return { snapshot, compare, calendar, turn, navigate };
})();
if (typeof module !== "undefined") module.exports = FrostRationRoll;
