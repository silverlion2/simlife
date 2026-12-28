"use strict";
// Read the already disbursed portions on a simulated day. The calendar
// knows no stock transfers, signing, passage of time or building prices.
const FrostRationRoll = (() => {
  const C = typeof module !== "undefined" ? require("./civic") : FrostCivic;
  const B = typeof module !== "undefined" ? require("./borough") : FrostBorough;
  const pageSize = 5;
  const risk = (m) => Number(m.food < m.need) + 2 * Number(m.dry);
  // The hazard meter is updated *after* deliveries. Read the frozen
  // shift and its route assignments, never tomorrow's risk on the tile.
  function cause(stage) {
    if (!stage.linked) return "断路";
    if (stage.need.includes("火情停用")) return "火情停用";
    if (stage.need.includes("已停工")) return "停工";
    if (stage.need.some((s) => s.startsWith("缺工 "))) return "缺工";
    return "停用";
  }
  function coverage(stages, home, kind) {
    const name = B.types[kind].name;
    const sources = stages.filter((s) => s.t.k === kind);
    const linked = sources.filter((s) => s.linked);
    if (sources.length && !linked.length) return [name + "断路", "铺路接通桥头"];
    const nearby = linked.filter((s) => s.visits.some((v) => v.at === home.at));
    const active = nearby.filter((s) => s.open);
    if (active.length) {
      if (active.every((s) => s.targets.length >= B.capacity(s.t)))
        return [name + "名额已满", "增设或升级" + name];
      return [name + "未送达", "查当班名额"];
    }
    if (nearby.length) {
      const source = nearby[0],
        stop = cause(source),
        place = B.address(source.at) + " " + name;
      if (stop === "火情停用") return [place + "失火", "加设望火楼"];
      if (stop === "停工") return [place + stop, "恢复派工"];
      if (stop === "缺工") return [place + stop, "优先派工"];
    }
    return [name + "未覆盖", "沿街增设" + name];
  }
  function shortage(stages, h) {
    // Relief may replace a scheduled cart. In that case the simulator
    // clears from[3], which alone is not proof of a missing market.
    if (!h.from[3] && !h.plate.food) return coverage(stages, h, 3);
    if (h.need.includes("口粮已预留")) return ["口粮已预留", "调低老城储备"];
    if (h.need.includes("面包或鱼")) return ["公库口粮耗尽", "补充面包或鱼"];
    const gap = h.plate.need - h.plate.food + "份";
    if (h.plate.aid || h.plate.pickup) return ["分餐后缺" + gap, "查仓粮配额"];
    return ["街市少送" + gap, "查公库预留"];
  }
  function southAdvice(stages, h) {
    if (!h.open) {
      if (!h.linked) return "住户断路，粮水送不到。补铺街道接通 I1 桥头。";
      if (!h.need.includes("火情停用")) return "住户停用。查看门牌核对住户状态。";
      if (h.warded) return "火情停用。巡防已在当夜灭火，查看次日供给。";
      const post = stages.find((s) => s.t.k === 7 && !s.open && s.visits.some((v) => v.at === h.at));
      if (post) return "火情停用。给 " + B.address(post.at) + " 望火楼派工，恢复巡防。";
      return "火情停用，粮水中断。沿街加设望火楼，安排巡防。";
    }
    const meal = h.plate.food < h.plate.need && shortage(stages, h);
    const water = !h.from[2] && coverage(stages, h, 2);
    if (meal && water) {
      if (meal[1] === water[1]) return meal[0] + "、" + water[0] + "。" + meal[1] + "。";
      return meal.join("，") + "。" + water.join("，") + "。";
    }
    if (meal) {
      if (meal[0] === "街市未覆盖" && stages.some((s) => s.t.k === 20 && s.open))
        return "街市未覆盖。沿街增设街市，或开仓周济。";
      return meal.join("。") + "。";
    }
    if (water) return "餐已送足，" + water.join("。") + "。";
    return "";
  }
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
        ? cause(h)
        : aid || pickup
          ? market
            ? "联合送餐"
            : aid
              ? "常平仓"
              : "分餐台"
          : h.from[3]
            ? B.address(h.from[3].at) + " 街市"
            : "未配送";
      const advice = southAdvice(ledger.south.stages, h);
      entries.push({ id: h.at, food, need, bread, fish, tax: h.levy, dry: !h.from[2], route, advice });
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
    if (south && meal.advice) return meal.advice;
    if (meal.route === "未配送")
      return meal.dry
        ? "配餐与供水都未覆盖。将住户迁近议事厅或增设市集、引水塔。"
        : "配餐点未覆盖。将住户迁近议事厅或市集。";
    if (meal.food < meal.need)
      return meal.dry
        ? "配餐时公库口粮耗尽，另缺水。补充面包或鱼，增设引水塔。"
        : "配餐时公库口粮耗尽。补充面包或鱼，或试算较小份量。";
    if (meal.dry) return "餐已送足，供水未覆盖。迁近公井或补建引水塔。";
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
  return { snapshot, compare, calendar, turn, navigate, reason };
})();
if (typeof module !== "undefined") module.exports = FrostRationRoll;
