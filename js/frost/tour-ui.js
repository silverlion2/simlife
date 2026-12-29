"use strict";
// The port owns the expedition log. The chart holds choices and a
// reference to the particular revision being viewed, never a copy to commit.
const FrostTourUI = (() => {
  const T = FrostTour,
    M = FrostMoot,
    G = FrostGale,
    A = FrostArsenal,
    K = FrostKits,
    H = FrostMootUI;
  const { zones, gearName } = Frost;
  const { art, pin, tint, lock, on, keycap } = H;
  const state = () => ({
    book: null,
    tab: 0,
    z: 0,
    rank: 1,
    q: 1,
    ids: [],
    pick: false,
    stop: false,
    ticket: -1,
    set: 0,
    slot: 0,
    chest: false,
    claim: false,
    receipt: "",
    last: false,
  });
  const legal = (i, n) => Number.isInteger(i) && i >= 0 && i < n;
  const reached = (s) => s.tour.run?.legs.length || 0;
  const light = (s) => (s.tour.run ? T.total(s.tour.run) : 0);
  const port = (z) => (z === 3 ? G.title : zones[z].name);
  const slots = (s) => (reached(s) === 3 ? G.slots(s) : s.flagstaff.level === 3 ? 1 : 0);
  const grade = (i) => (i % 2 === 1 ? "传说" : "稀有");
  const label = (i) => T.names[i >> 1] + " · " + grade(i);
  const clock = (n) =>
    n
      ? Math.floor(n / 60000) +
        ":" +
        String(Math.floor(n / 1000) % 60).padStart(2, "0") +
        "." +
        String(Math.floor(n / 10) % 100).padStart(2, "0")
      : "—";
  const availability = (b) => [5, 3, 1, 4, 2, 0].filter((i) => T.available(b, i));
  const gems = (n) => [0, 1, 2].map((i) => `<i class="ty-gem${n > i ? " ty-hot" : ""}"></i>`).join("");
  const handles = [
    [23, 20],
    [78, 19],
    [80, 59],
    [14, 61],
  ];
  const center = [46, 85];
  const lantern = `<svg viewBox="0 0 42 42" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
   <path d="m10 13 11-7 11 7-3 17-8 6-8-6zM7 14h28M11 30h20M20 6V2M20 36v4"/>
   <path d="M20 28Q14 25 20 17L25 24Q26 27 20 28Z" fill="currentColor"/></svg>`;
  function open(g, u, tab = 0) {
    const s = g.s,
      b = s.tour,
      r = b.run,
      step = reached(s);
    Object.assign(u, state(), { book: b, tab: legal(tab, 3) ? tab : 0, rank: r?.rank || 1 });
    u.z =
      step === 3
        ? 3
        : ([0, 1, 2].find((z) => !T.taken(r, z, -1) && !s.moot.wins[z] && g.accessible(z, 1)) ??
          [0, 1, 2].find((z) => !T.taken(r, z, -1)));
    u.q = step === 3 ? 1 : [1, 0, 2].find((q) => !T.taken(r, -1, q));
    if (step === 3)
      u.ids = T.choices(s)
        .sort((a, b) => Number(M.arts[b].school === u.q) - Number(M.arts[a].school === u.q))
        .slice(0, slots(s));
    u.ticket = availability(b)[0] ?? -1;
    u.chest = s.bag.length >= K.carry && s.kits.chest.length < K.capacity;
  }
  function nav(s, u) {
    return `<div class="ty-nav"><nav aria-label="远猎手册">${[
      "航图",
      "订制券　" + T.tickets(s.tour),
      "远猎簿",
    ]
      .map((name, id) => `<button data-act="tyTab:${id}" ${on(id === u.tab)}>${name}</button>`)
      .join("")}</nav>
       <strong>${lantern} ${light(s)} / 12　·　${reached(s)} / 4 站</strong>
       <button data-act="tyNeedle">织旗坊　›</button><button data-act="tyBack">‹　会猎</button></div>`;
  }
  function path(a, b, active) {
    const [x, y] = a,
      [u, v] = b;
    // Bend each leg toward the centre to leave space for the location pins.
    const c = (x + u) * 0.32 + 18,
      d = (y + v) * 0.32 + 17;
    const arc = `M ${x},${y} Q ${c},${d} ${u},${v}`;
    return `<g class="${active ? "ty-ahead" : "ty-travel"}"><path class="ty-ink" d="${arc}"/><path class="ty-trail" d="${arc}"/></g>`;
  }
  function chart(g, u) {
    const s = g.s,
      b = s.tour,
      legs = b.run?.legs || [],
      step = legs.length,
      active = u.z;
    const route = legs.map((l) => l[0]).concat(active);
    const links = route
      .map((z, i) => path(i ? handles[route[i - 1]] : center, handles[z], i === step))
      .join("");
    const places = handles
      .map(([x, y], z) => {
        const visited = legs.findIndex((l) => l[0] === z),
          l = legs[visited];
        const done = visited >= 0,
          blocked = z === 3 ? step < 3 : !g.accessible(z, 1);
        const mark = done ? visited + 1 : blocked ? "Ⅳ" : z === active ? "◆" : "◇";
        return `<button class="ty-pin${done ? " ty-sailed" : ""}" style="left:${x}%;top:${y}%"
       data-act="tyZone:${z}" ${on(z === active)}${lock(blocked || done)}
       aria-label="${port(z) + (done ? " 已完成" : blocked ? (z === 3 ? " 前三站完成后可选" : " 尚未开启") : "")}">
       <i>${mark}</i><span>${port(z)}${done ? `<small>${pin(l[1], M.standards[l[1]].name)} ${gems(l[3])}</small>` : ""}</span></button>`;
      })
      .join("");
    return `<section class="ty-chart" aria-label="远猎航图">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" class="ty-lines" aria-hidden="true">${links}</svg>
        ${places}
        <span class="ty-sea">${G.unlocked(s) ? "自选航线　·　三旗各用一次" : "先在普通会猎中赢下三地"}</span>
    </section>`;
  }
  const tierNames = T.names;
  function ranks(s, u) {
    return `<nav class="ty-rank" aria-label="远猎阶数">${tierNames
      .map(
        (
          name,
          i
        ) => `<button data-act="tyRank:${i + 1}" ${on(i + 1 === u.rank)}${lock(!!s.tour.run && s.tour.run.rank !== i + 1)}
      title="${i ? (i === 1 ? "最后一个地区为险猎" : "三个地区均为险猎") : "三个地区均为普通会猎"}">${i + 1} 阶　${name}</button>`
      )
      .join("")}</nav>`;
  }
  function flags(s, u) {
    const r = s.tour.run,
      final = reached(s) === 3;
    return `<div class="ty-flags">${M.standards
      .map((st, q) => {
        const used = !final && T.taken(r, -1, q);
        return `<button data-act="tyFlag:${q}" ${on(q === u.q)}${tint(q)}${lock(used)} title="${st.detail}">
       ${art(q)}<span>${st.name}<small>${used ? "已用" : G.knitted(s, q) ? G.laces[q].act : st.recall}</small></span>${keycap(q + 1)}</button>`;
      })
      .join("")}</div>`;
  }
  const boosts = ["向前喷出扇形烈焰", "加一层冰甲", "雷击近敌并连闪"];
  function lightHint(q) {
    return `<div class="ty-hint">${lantern}<p><b>把旗投准绿灯，或拾火后靠近自己的旗。</b><br>${M.standards[q].name}旗会${boosts[q]}。四站共 12 盏，点亮 6 盏可获传说订制券。</p></div>`;
  }
  function menu(s, u, all) {
    const items = T.choices(s);
    return `<div class="ty-arts${all ? " ty-all" : ""}">${items
      .map((id) => {
        const a = M.arts[id];
        return `<button data-act="tyArt:${id}" ${tint(a.school)} ${on(u.ids.includes(id))} title="${a.info}">
        ${art(id + 4)}<span>${a.name}<small>${a.when}</small></span></button>`;
      })
      .join("")}</div>`;
  }
  function form(g, u) {
    const s = g.s,
      b = s.tour,
      r = b.run,
      i = reached(s),
      unlocked = G.unlocked(s);
    if (!unlocked) {
      const p = u.z;
      const count = s.moot.wins.filter(Boolean).length;
      return `<section class="ty-frame ty-intro">
       <h2>三地会猎　${count} / 3</h2>
       <p>前三站由你决定顺序，每种战旗只能用一次。最后前往沉帆海岬，从沿途学到的猎技中挑选两招迎战吞帆鳐。</p>
       ${lightHint(1)}
       <p>每站首领战结束，胜利会记进这张图。中途回城、换装、关闭游戏都能保留进度。</p>
       <div class="ty-doorlist">${[0, 1, 2].map((z) => `<button data-act="tyHunt:${z}"${lock(!g.accessible(z, 1))}>${zones[z].name}<small>${s.moot.wins[z] ? "已过" : g.accessible(z, 1) ? "去会猎" : "待开启"}</small></button>`).join("")}</div>
       <div class="ty-tail"><button data-act="tyHunt:${p}" class="mh-go mh-default">先去${zones[p].name}　›</button></div></section>`;
    }
    const rank = u.rank,
      n = slots(s),
      final = i === 3,
      hard = T.risk(rank, i);
    const allowed = T.rankOpen(g, rank);
    const title = `<h2><small>第 ${i + 1} 站</small>　${port(u.z)}<span>${final ? "终战" : hard ? "险猎" : "会猎"}</span></h2>`;
    const x = u.ids.map((v) => M.arts[v].name).join(" · ");
    const combined = H.badge({ standard: u.q, learned: u.ids });
    return `<section class="ty-frame">${ranks(s, u)}${title}
       ${flags(s, u)}
       ${
         final
           ? `<p>从沿途所学搭配 2${n === 3 ? " 至 3" : ""} 招。再选同一招可卸下。</p>${menu(s, u, false)}
        <p class="ty-combo">${combined ? "共鸣　" + combined : "可搭配两枚同色，或凑齐三色。"}</p>`
           : u.pick
             ? `${menu(s, u, true)}<button class="ty-finish" data-act="tyPicker">选好了　${x || "空手启程"}</button>`
             : `<p class="ty-rule">${rank === 1 ? "前三站均为普通会猎。" : rank === 2 ? "第三站为险猎，留好顺手的战旗。" : "三地均为险猎，注意撤离脚下的火圈。"}每站选到的两招都能带去海岬备选。</p>
         ${n ? `<button class="ty-equip" data-act="tyPicker">开场带入　${x || "不带"}　${combined}　›</button>` : ""}
         ${lightHint(u.q)}`
       }
       ${!allowed ? `<p class="ty-alert">${rank > 1 && !b.wins[rank - 2] ? "完成 " + (rank - 1) + " 阶远猎后开放。" : "先在世界图中开启三地的 " + rank + " 阶。"}</p>` : ""}
       ${u.stop ? `<p class="ty-alert">将放弃本次已过的 ${i} 站和 ${light(s)} 盏灯。已领取的装备、猎技与猎印保留。</p>` : ""}
       ${
         u.stop
           ? `<div class="ty-tail"><button data-act="tyResume">继续此行</button><button data-act="tyAbandon" class="ty-red">确认放弃</button></div>`
           : `<div class="ty-tail">${r ? '<button data-act="tyStop" title="查看放弃此行的影响">放弃此行</button>' : ""}
       <button class="mh-go mh-default" data-act="tyStart"${lock(!T.allowed(g, b, rank, u.z, u.q, u.ids))}>${!allowed ? "尚未解锁" : final ? (u.ids.length < 2 ? "选满两招" : "迎战巨鳐") : i ? "前往下一站" : "远猎启程"}　${keycap("Enter")}</button></div>`
       }
    </section>`;
  }

  function voucher(g, u, tools, piece) {
    const s = g.s,
      b = s.tour;
    const bill = u.receipt ? `<b class="ty-receipt" role="status">${u.receipt}</b>` : "";
    if (!piece)
      return `<section class="ty-empty"><div>${lantern}
       <h2>${bill || "灯匠的订制券"}</h2>
       <p>每趟远猎击败吞帆鳐，得到一张订制券。<br>点亮 6 盏引航灯可把券升为传说品质。</p>
       <p>每张券可从三套装备、十二个部位任选一件。<br>试穿后再决定，无需猎印或帆布。</p>
       <button class="mh-go mh-default" data-act="tyTab:0">返回航图　›</button></div></section>`;
    const owned = FrostTransposition.owned(s, piece.imprint.family);
    const options = availability(b)
      .map(
        (i) =>
          `<button data-act="tyTicket:${i}" ${on(u.ticket === i)}>${label(i)} × ${T.available(b, i)}</button>`
      )
      .join("");
    const sets = [0, 1, 2]
      .map((i) => `<button data-act="tySet:${i}" ${on(u.set === i)}>${A.sets[i + 1].name}</button>`)
      .join("");
    const parts = A.slots
      .map(
        (name, i) =>
          `<button data-act="tySlot:${i}" ${on(i === u.slot)}>${name}<small class="${owned[i] ? "" : "as-missing"}">${owned[i] ? owned[i] + " 件" : "缺"}</small></button>`
      )
      .join("");
    const preview = s.equip.slice(),
      old = preview[u.slot];
    preview[u.slot] = piece;
    const full = u.chest ? s.kits.chest.length >= K.capacity : s.bag.length >= K.carry;
    const target = u.chest ? "私库" : "背包";
    return `<div class="mh-market as-fitting ty-vault">
       <div class="mh-ledger">${options}</div>
       <section class="as-plan"><div class="ty-sets">${sets}</div>
        <h2>${A.sets[u.set + 1].name}　<small>已集 ${owned.filter(Boolean).length} / 12</small></h2>
        <div class="as-cuts">${parts}</div>
        <small>试穿不改变穿戴。每张券仅可取一件。</small>
       </section>
       <div class="as-stage showpiece">${tools}
        <canvas id="mannequin" tabindex="0" width="750" height="866" aria-label="试穿订制装备，拖动旋转"></canvas>
        <span class="as-caption">${label(u.ticket)}　·　拖动旋转</span>
       </div>
       <section class="mh-piece as-summary" data-scroll tabindex="0" aria-label="订制装备对比">
        ${FrostAssayUI.material({ gear: piece })}
        <h2>试穿对比</h2><small>替换　${old ? gearName(old) : "空位"}</small>
        ${FrostLoot.changes(g, preview)}
       </section>
       <div class="mh-checkout">
        <span>${u.claim ? "使用「" + label(u.ticket) + "」订制券 × 1" : bill || "选好部位和套装后，直接送到手中。"}</span>
        <div class="as-to" role="group" aria-label="送货位置">
        <button data-act="tySend:0" ${on(!u.chest)}>背包 ${s.bag.length}/${K.carry}</button><button data-act="tySend:1" ${on(u.chest)}>私库 ${s.kits.chest.length}/${K.capacity}</button></div>
        <div class="ty-pay">${u.claim ? '<button data-act="tyCancel">取消</button>' : ""}
        <button class="mh-go" data-act="${u.claim ? "tyClaim" : "tyGet"}"${lock(full)}>${full ? target + "已满" : u.claim ? "确认送到" + target : "使用此券"}</button></div>
       </div>
    </div>`;
  }
  function record(g, u) {
    const s = g.s,
      b = s.tour,
      route = u.last ? b.last : b.run || b.last;
    const change =
      b.last && b.run
        ? '<button data-act="tyEarlier">' + (u.last ? "看本次进度" : "看上次通关") + "</button>"
        : "";
    const ranks = T.names
      .map(
        (name, i) => `<tr>
      <th>${i + 1} 阶 · ${name}</th><td>${b.wins[i]}</td><td>${b.gold[i]}</td>
      <td>${b.wins[i] ? b.best[i] + " / 12" : "—"}</td><td>${clock(b.fast[i])}</td></tr>`
      )
      .join("");
    const edges = T.edges
      .map(
        (name, i) => `<div class="ty-border${FrostStitch.unlocked(s, i + 1) ? " ty-won" : ""}">${lantern}
       <span>${name}<small>${i === 3 ? "单趟九灯" : "通过" + T.names[i]}</small></span></div>`
      )
      .join("");
    const details = route
      ? route.legs
          .map(
            ([z, q, flags, n, ms, ...ids], i) =>
              `<li><span>${i + 1}　${port(z)}</span>${pin(q, M.standards[q].name)}
       <span>${ids.map((id) => M.arts[id].name).join(" · ")}</span><span>${gems(n)}</span><time>${clock(ms)}</time></li>`
          )
          .join("")
      : "";
    return `<section class="ty-book">
      <div><h2>远猎纪录</h2>
        <table><thead><tr><th>阶数</th><th>胜场</th><th>传说券</th><th>最多引航灯</th><th>最快通关</th></tr></thead>
        <tbody>${ranks}</tbody></table></div>
      <div class="ty-edges">${edges}<button data-act="tyNeedle">去织旗　›</button></div>
      <div class="ty-summary">
      ${
        route
          ? `<h2>${u.last || !b.run ? "最近通关" : "本次进度"}　·　${T.names[route.rank - 1]}${change}<small>引航灯　${T.total(route)} / 12　　用时　${clock(T.elapsed(route))}</small></h2><ol>${details}</ol>`
          : `<h2>战旗织边</h2><p>每通过一阶，织旗坊就会多一种织边。<br>沿途多留意碧绿的引航灯，单趟点亮九盏就能绣出九曜。</p>
       <button class="mh-go mh-default" data-act="tyTab:0">查看航线　›</button>`
      }
      </div></section>`;
  }
  function page(g, u, view, { title, detailTools }) {
    const s = g.s;
    const piece = u.tab === 1 ? T.pattern(u.book, u.ticket, u.set, u.slot) : null;
    const body =
      u.tab === 0
        ? `<div class="ty-main">${chart(g, u)}${form(g, u)}</div>`
        : u.tab === 1
          ? voucher(g, u, detailTools, piece)
          : record(g, u);
    title("三旗远猎", `<div class="mh ty-room">${nav(s, u)}${body}</div>`, true);
    if (!piece || !view) return;
    const outfit = s.equip.slice();
    outfit[u.slot] = piece;
    view.preview(
      document.querySelector(".as-stage canvas"),
      null,
      FrostLivery.wear(s, outfit, undefined, u.slot),
      s.tide,
      u.slot === 8 ? Math.PI + 0.32 : -0.4
    );
  }

  function act(g, u, cmd, n, { show, display, save, chime, say, changeScene, content }) {
    if (!g.town || g.result) return;
    const s = g.s,
      b = s.tour,
      leg = reached(s),
      i = u.ticket;
    if (b !== u.book) return show("mootTour", u.tab);
    let focus = cmd + (Number.isNaN(n) ? "" : ":" + n),
      pay = false;
    if (cmd === "tyBack") return show("moot");
    if (cmd === "tyNeedle") {
      u.claim = u.stop = false;
      return show("stitch");
    }
    if (cmd === "tyEarlier" && u.tab === 2 && b.last && b.run) u.last = !u.last;
    else if (cmd === "tyTab" && legal(n, 3)) {
      u.tab = n;
      u.pick = u.stop = false;
      if (n === 0) focus = "tyStart";
    } else if (u.tab === 0) {
      if (cmd === "tyZone" && legal(n, 3) && leg < 3 && g.accessible(n, 1) && !T.taken(b.run, n, -1))
        u.z = n;
      else if (cmd === "tyFlag" && legal(n, 3) && (leg === 3 || !T.taken(b.run, -1, n))) u.q = n;
      else if (cmd === "tyRank" && legal(n - 1, 3) && !b.run) u.rank = n;
      else if (cmd === "tyPicker" && leg < 3 && slots(s)) {
        u.pick = !u.pick;
        focus = u.pick ? "tyArt:" + (u.ids[0] ?? T.choices(s)[0]) : "tyStart";
      } else if (cmd === "tyArt" && (leg === 3 || u.pick) && T.choices(s).includes(n)) {
        if (u.ids.includes(n)) u.ids = u.ids.filter((id) => id !== n);
        else if (u.ids.length < slots(s)) u.ids.push(n);
        else if (leg < 3) u.ids = [n];
        else return say("已选满，请先点一下要卸下的猎技。", 2000);
        if (leg === 3 && u.ids.length >= 2) focus = "tyStart";
        if (u.pick && u.ids.includes(n)) focus = "tyPicker";
      } else if (cmd === "tyHunt" && legal(n, 3) && g.accessible(n, 1)) return show("moot", { route: n });
      else if (cmd === "tyStop" && b.run) {
        u.stop = true;
        u.pick = false;
        focus = "tyResume";
      } else if (cmd === "tyResume") u.stop = false;
      else if (cmd === "tyAbandon" && u.stop && T.retire(g, b)) {
        const stored = save();
        open(g, u);
        if (stored) say("本趟远猎已结束。此前收获保留。");
      } else if (cmd === "tyStart" && !u.stop) {
        if (T.launch(g, b, u.rank, u.z, u.q, u.ids)) return changeScene();
        return;
      } else return;
      if (["tyZone", "tyFlag", "tyRank"].includes(cmd)) {
        u.stop = false;
        focus = "tyStart";
      }
    } else if (u.tab === 1) {
      if (cmd === "tyTicket" && T.available(b, n)) u.ticket = n;
      else if (cmd === "tySet" && legal(n, 3)) u.set = n;
      else if (cmd === "tySlot" && legal(n, 12)) u.slot = n;
      else if (cmd === "tySend" && legal(n, 2)) u.chest = n === 1;
      else if (cmd === "tyGet" && !u.claim && T.available(b, i)) {
        pay = true;
        focus = "tyCancel";
      } else if (cmd === "tyCancel") focus = "tyGet";
      else if (cmd === "tyClaim" && u.claim) {
        const piece = T.pattern(b, i, u.set, u.slot);
        if (!piece || !T.claim(g, b, i, u.set, u.slot, u.chest)) return say("请检查订制券和空位。");
        const stored = save();
        chime();
        u.book = s.tour;
        u.receipt = gearName(piece) + "已送至" + (u.chest ? "私库" : "背包");
        if (stored) say(u.receipt, 2400);
        else u.receipt += "，请导出进度";
        u.ticket = T.available(u.book, i) ? i : (availability(u.book)[0] ?? -1);
        focus = "tyTicket:" + u.ticket;
      } else return;
    } else return;
    if (cmd !== "tyClaim") u.receipt = "";
    u.claim = pay;
    display();
    (
      content.querySelector('[data-act="' + focus + '"]:enabled') ||
      content.querySelector(".mh-default:enabled") ||
      content.querySelector(".ty-nav [aria-pressed=true]")
    )?.focus({ preventScroll: true });
  }
  function key(g, u, e, act) {
    if (e.altKey || e.metaKey || e.ctrlKey || e.isComposing) return false;
    const k = e.code,
      d = k === "ArrowLeft" ? -1 : k === "ArrowRight" ? 1 : 0;
    let action = "";
    if (k === "Escape")
      action = u.claim
        ? "tyCancel"
        : u.stop
          ? "tyResume"
          : u.pick
            ? "tyPicker"
            : u.tab
              ? "tyTab:0"
              : "tyBack";
    if (!u.tab && !u.stop) {
      if (/^Digit[123]$/.test(k)) action = "tyFlag:" + (Number(k[5]) - 1);
      if (d && reached(g.s) < 3) {
        const left = [0, 1, 2].filter((z) => g.accessible(z, 1) && !T.taken(u.book.run, z, -1));
        action = "tyZone:" + left[(left.indexOf(u.z) + left.length + d) % left.length];
      }
    } else if (u.tab === 1 && u.ticket >= 0 && !u.claim) {
      const step = d || (k === "ArrowUp" ? -3 : k === "ArrowDown" ? 3 : 0);
      if (step) action = "tySlot:" + ((u.slot + step + 12) % 12);
    }
    if (!action && !(e.repeat && ["Enter", "Space", "NumpadEnter"].includes(k))) return false;
    e.preventDefault();
    if (!e.repeat && action) act(action);
    return true;
  }
  function help(g) {
    const t = g.moot.tour;
    if (!t) return "";
    return `<div class="ty-help"><b>${t.echo ? "追影练习，不计入航线" : T.names[t.rank - 1] + " · 第 " + (t.leg + 1) + " 站"}　${t.lights}/3</b>
     <small>将旗投向绿灯，或拾火后靠近自己的战旗，${boosts[g.moot.standard]}。每阶段仅一次。${t.echo ? "" : "战败和撤回保留之前的站点。"}</small></div>`;
  }
  function hud(g, host) {
    const el = host.querySelector(".ty-live"),
      t = g.moot.tour;
    if (el.hidden === !!t) el.hidden = !t;
    if (!t) return;
    const cue = FrostWayfire.cue(g) || "等待下一盏灯";
    const count = t.lights + "/3";
    if (el.firstElementChild.textContent !== count) el.firstElementChild.textContent = count;
    if (el.lastElementChild.textContent !== cue) el.lastElementChild.textContent = cue;
  }
  function result(g) {
    const t = g.moot.tour;
    if (!t) return "";
    const name = T.names[t.rank - 1] + "　·　第 " + (t.leg + 1) + " 站";
    if (t.echo) return `<p class="ty-echo">追影练习　·　引航灯 ${t.lights}/3　不计入远猎航线</p>`;
    if (!t.log) return `<p class="ty-echo">${name}　·　未过站，前 ${t.leg} 站保留。</p>`;
    const log = t.log,
      n = T.total(log);
    const info =
      t.leg === 3
        ? [
            t.grade ? "获得" + (t.grade === 3 ? "传说" : "稀有") + "订制券 × 1" : "",
            t.first ? "织边 · " + T.edges[t.rank - 1] : "",
            t.ninth ? "织边 · 九曜" : "",
            (t.record ? "新纪录 " : "用时 ") + clock(T.elapsed(log)),
          ]
            .filter(Boolean)
            .join("　")
        : n >= 6
          ? "通关可得传说订制券"
          : n + 3 * (3 - t.leg) < 6
            ? "通关可得稀有订制券"
            : "再点 " + (6 - n) + " 盏可升传说";
    return `<p class="ty-echo">${name}　引航灯 ${t.lights}/3　全程 ${n}/12<br>${info}</p>`;
  }
  function buttons(g, btn) {
    const win = g.result === "victory",
      done = win && !!g.gale;
    return (
      btn("home", "返回霜港") +
      (win ? btn("mhAfter:2", "猎市留货") : btn("mhAfter:0", "会猎")) +
      (done
        ? btn("mhAfter:7", "远猎航图")
        : win
          ? btn("mhAfter:9", "远猎簿")
          : btn("mhAfter:7", "调整航线")) +
      (done
        ? btn("mhAfter:8", "使用订制券", "primary")
        : win
          ? btn("mhAfter:7", g.moot.tour.leg === 2 ? "海岬备战" : "前往下一站", "primary")
          : btn("retry", "原阵再战", "primary"))
    );
  }
  const door = (s) =>
    `<button data-act="mootTour" class="ty-access" title="自选航线，集引航灯，赢订制券">三旗远猎${s.tour.run ? " " + (reached(s) + 1) + "/4" : T.tickets(s.tour) ? " · " + T.tickets(s.tour) : "　›"}</button>`;
  return { state, open, page, act, key, help, hud, result, buttons, door };
})();
