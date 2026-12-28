"use strict";
// The desk is also the encounter guide. Ranks, deployment, supplies and
// rewards below are read from the same plan the simulation will sign.
const FrostRaidUI = (() => {
  const R = FrostRaidCombat,
    { Q, D } = R,
    { B } = Q;
  const roman = ["Ⅰ", "Ⅱ", "Ⅲ"];
  const state = () => ({
    at: -1,
    level: 0,
    reward: 0,
    study: 2,
    crew: false,
    order: /** @type {number[]} */ ([]),
    group: 0,
  });
  const enemies = ["黑帆枪卫", "渡鸦弩手", "裂桩 · 铁角冲车"];
  const cues = [
    "枪尖蓄力后不再转向。向侧面迈步，或迎刃招架。",
    "弩弦一响就离开弹道。借屋角挡箭，趁他装填贴身。",
    "车头有铁甲。让它冲上拦车索，绕到后轴下重手。",
  ];
  const times = (ms) =>
    Math.floor(ms / 60000) + "′" + String(Math.floor(ms / 1000) % 60).padStart(2, "0") + "″";
  const toggle = (on, cmd, label, extra = "") =>
    `<button class="${extra}" data-act="${cmd}" aria-pressed="${!!on}">${label}</button>`;
  const metal = `<svg class="ra-crest" viewBox="0 0 54 54" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.8"><path d="M7 8 27 3 47 8V23Q47 40 27 51 7 40 7 23ZM11 11 27 7 43 11V23Q43 38 27 46 11 38 11 23Z"/><path d="m26 36-8-13 9 3 9-3-8 13-1 3Zm-6-9q-9-3-5-10t9 3l3-7 3 7q6-10 9-3t-5 10M16 17l5 5m17-5-5 5m-6-9v12"/></svg>`;
  const fmt = (p) => p.toFixed(2);
  function open(s, u, at) {
    const list = Q.stores(s);
    u.at = list.includes(at)
      ? at
      : list.includes(u.at)
        ? u.at
        : (list.find((i) => !Q.need(s, i, 0)) ?? list[0] ?? -1);
    if (!Q.record(s).wins[u.level - 1]) u.level = 0;
    u.study = 2;
    u.crew = false;
    u.order = [];
    u.group = 0;
  }
  function select(g, u, cmd, n) {
    if (!g.town || g.result || !Number.isInteger(n)) return false;
    const list = Q.stores(g.s);
    if (u.crew && (cmd === "raidPost" || cmd === "raidGroup")) {
      const r = Q.plan(g.s, u.at, u.order);
      if (!r?.stations.length) return false;
      const groups = Math.ceil(r.towers / 4);
      if (cmd === "raidGroup") {
        if (Math.abs(n) !== 1 || groups < 2) return false;
        u.group = (u.group + n + groups) % groups;
      } else {
        const chosen = n === -1 ? [] : Q.Watch.priority(r, n);
        if (!chosen) return false;
        u.order = chosen;
        u.group = n === -1 ? 0 : Math.floor(r.positions.findIndex((p) => p.i === n) / 4);
      }
    } else if (cmd === "raidStore" && list.length && Math.abs(n) === 1) {
      u.at = list[(list.indexOf(u.at) + n + list.length) % list.length];
      u.order = [];
      u.group = 0;
    } else if (cmd === "raidStudy" && n >= 0 && n <= 3) u.study = n;
    else if (cmd === "raidTier" && Q.tiers[n]) u.level = n;
    else if (cmd === "raidSlot" && Q.slots[n]) u.reward = n;
    else return false;
    return true;
  }
  // North is up. Empty lots remain open. Dotted orange is the exact wheel
  // route. A pause reads live hero, cable and enemy coordinates only once.
  function chart(r, g = /** @type {any} */ (null), support = false, pointable = false, overlay = "") {
    if (!r) return '<div class="ra-no-map">待接通仓门</div>';
    const path = r.route.map(D.point);
    const cover = support ? Q.Watch.coverage(r) : null;
    const x = (p) => p.x / B.cell,
      z = (p) => p.z / B.cell;
    const all = [
      ...path,
      ...(support ? r.positions || r.stations : []),
      ...(r.flank ? r.flank.walk.map(D.point) : []),
      { x: 0, z: D.start },
      r.door,
      ...(g ? [g.h, ...g.enemies] : []),
    ];
    let l = Math.min(...all.map(x)),
      t = Math.min(...all.map(z)),
      w = Math.max(...all.map(x)) - l + 6.5,
      h = Math.max(...all.map(z)) - t + 3.1;
    const cx = l + w / 2 - 3.25,
      cz = t + h / 2 - 1.55;
    w = Math.max(w, 9, h * 0.93);
    h = Math.max(h, 8);
    l = cx - w / 2;
    t = cz - h / 2;
    const road = [
      "M0 " + fmt(D.start / B.cell),
      ...path.map((p) => "L" + fmt(x(p)) + " " + fmt(z(p))),
      "L" + fmt(x(r.door)) + " " + fmt(z(r.door)),
    ].join(" ");
    const plots = B.ground
      .map((i) => {
        const p = D.point(i),
          a = x(p),
          b = z(p);
        if (a < l - 1 || a > l + w + 1 || b < t - 1 || b > t + h + 1) return "";
        const q = r.net.cells[i],
          k = q?.k,
          street = B.curtain.road(q),
          own = q?.at === r.at;
        const ink = own
          ? "#ffc15b"
          : cover?.mark.has(i)
            ? "#388682"
            : street
              ? "#867054"
              : [16, 18].includes(k)
                ? "#93928a"
                : q
                  ? "#775949"
                  : "#455049";
        return `<g transform="translate(${a} ${b})"><rect x="-.493" y="-.493" width=".986" height=".986" fill="${street || !q ? ink : "#504c3e"}"/>${
          q && !street
            ? `<rect x="-.41" y="-.41" width=".82" height=".82" rx=".04" fill="${ink}" stroke="#231c18" stroke-width=".045"/><path d="M-.39-.39 0-.18 .39-.39M0-.18V.18M-.39.39 0 .18 .39 .39" stroke="${own ? "#935733" : "#392824"}" opacity=".72" stroke-width=".055"/>`
            : ""
        }</g>`;
      })
      .join("");
    const flank = r.flank
      ? `<path d="${r.flank.walk
          .map((i, j) => {
            const p = D.point(i);
            return (j ? "L" : "M") + fmt(x(p)) + " " + fmt(z(p));
          })
          .join(" ")}" stroke="#ff9076" stroke-width=".107" stroke-dasharray=".16 .19"/>
      <g transform="translate(${x(r.flank)} ${z(r.flank)})"><path d="M-.328-1.16 0-.245 .328-1.16Z" fill="#ff876a" stroke="#4a241f" stroke-width=".08"/></g>`
      : "";
    const pin = (p, color, rad) =>
      `<circle cx="${x(p)}" cy="${z(p)}" r="${rad}" fill="${color}" stroke="#1e1714" stroke-width=".081"/>`;
    const units = g
      ? g.enemies
          .filter((e) => e.hp > 0)
          .map((e) => pin(e, e.kind === 2 ? "#ff752a" : "#ff7166", e.kind === 2 ? 0.4 : 0.21))
          .join("") + pin(g.h, "#a8fff1", 0.255)
      : "";
    const towers = support
      ? (r.positions || r.stations)
          .map((p) => {
            const manned = r.stations.some((q) => q.i === p.i);
            const fixed = r.order?.includes(p.i);
            const fire = manned
              ? `<circle cx="${x(p)}" cy="${z(p)}" r="${Q.Watch.reach / B.cell}" fill="#5ecbd220" pointer-events="none" stroke="#88dbe2" stroke-width=".049" stroke-dasharray=".16 .1"/>`
              : "";
            const address = B.address(p.i);
            const post = pointable ? `class="ra-station" data-raid-post="${p.i}"` : "";
            return (
              fire +
              `<g transform="translate(${x(p)} ${z(p)})" ${post}>
        <title>${address} 烽塔　·　${fixed ? "指定" : manned ? "当值" : "空岗"}　·　覆盖 ${p.lanes} 格车道</title>
        <rect x="-.49" y="-.49" width=".98" height=".98" rx=".19" fill="#131b24" stroke="${fixed ? "#ffc164" : manned ? "#abfff4" : "#ddd8bc"}" stroke-width=".077"/>
        <path d="M-.31-.31h.14v.14h.10v-.14h.14v.14h.10v-.14h.14v.29l-.12.09.061.22h-.501l.061-.22-.12-.09Z" fill="${fixed ? "#ffc164" : manned ? "#74f3e8" : "#948e78"}"/>
      </g>`
            );
          })
          .join("")
      : "";
    const trap = r.cable;
    const cable = trap
      ? `<g transform="translate(${x(trap)} ${z(trap)}) rotate(${(-trap.angle * 180) / Math.PI})"><path d="M-.45 0H.45" stroke="#a7e6ff" stroke-width=".12"/></g>`
      : "";
    return `<svg role="img" aria-label="北桥来袭，沿金线至${B.address(r.at)}仓门" viewBox="${l} ${t} ${w} ${h}" fill="none">
      <rect x="${l}" y="${t}" width="${w}" height="${h}" fill="#1b3138"/>
      ${Array.from({ length: 24 }, (_, i) => `<path d="M${l} ${-4.6 + i * 0.19}h${w}" stroke="#d3c3a4" stroke-dasharray=".23 .44 .12 .36" stroke-width=".019" opacity=".24"/>`).join("")}
      <path d="M-.48-4.95H.48V0H-.48ZM-1.12-4.96H1.12V-4.02H-1.12Z" fill="#77624c"/><path d="M-.4-4v4M.4-4v4" stroke="#a38860" stroke-width=".06"/>
      ${cover ? cover.pier.map((j) => `<rect x="-.442" y="${-j - 0.47}" width=".884" height=".94" fill="#388682"/>`).join("") : ""}
      ${plots}<path d="${road}" stroke="#48271b" stroke-width=".21"/><path d="${road}" stroke="#ffce72" stroke-width=".095" stroke-dasharray=".235 .12"/>
      <path d="M-.38-4.86 0-4.34 .38-4.86Z" fill="#ff8053" stroke="#46281c" stroke-width=".06"/>
      ${flank}
      ${towers}
      ${pin(r.door, "#ffd770", 0.225)}${cable}${units}${overlay}
      <path d="M${l + 0.48} ${t + 0.92}l.27-.66 .27.66 -.27-.13Z" fill="#ead5a6"/><text x="${l + 0.75}" y="${t + 1.34}" font-size=".36" text-anchor="middle" fill="#e8d9b1">北</text>
    </svg>`;
  }
  // Static lots live in a single retained layer per sortie. The dial
  // follows the knight; pins beyond its range sit inside the bezel.
  const atlas = new WeakMap();
  function plate(r) {
    const c = document.createElement("canvas");
    c.width = c.height = 984;
    const ctx = c.getContext("2d");
    if (!ctx) throw Error("无法绘制街区");
    ctx.translate(492, 298);
    ctx.scale(12, 12);
    const cell = B.cell;
    ctx.fillStyle = "#182a31";
    ctx.fillRect(-41, -25, 82, 83);
    ctx.fillStyle = "#60453b";
    ctx.fillRect(-1.8, D.landing, 3.6, 15);
    ctx.fillRect(-4.18, D.start - 1.41, 8.36, 3.47);
    for (const i of B.ground) {
      const p = D.point(i),
        q = r.net.cells[i],
        x = p.x - cell / 2,
        z = p.z - cell / 2;
      ctx.fillStyle = !q
        ? "#465547"
        : B.curtain.road(q)
          ? "#826d55"
          : q.at === r.at
            ? "#d29243"
            : q.k === 16 || q.k === 18
              ? "#918679"
              : "#654f48";
      ctx.fillRect(x + 0.039, z + 0.039, cell - 0.078, cell - 0.078);
      if (q && !B.curtain.road(q)) {
        ctx.strokeStyle = "#282026";
        ctx.lineWidth = 0.193;
        ctx.strokeRect(x + 0.14, z + 0.14, cell - 0.28, cell - 0.28);
      }
    }
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(0, D.start);
    for (const i of r.route) {
      const p = D.point(i);
      ctx.lineTo(p.x, p.z);
    }
    ctx.lineTo(r.door.x, r.door.z);
    ctx.strokeStyle = "#483328";
    ctx.lineWidth = 0.49;
    ctx.stroke();
    ctx.strokeStyle = "#ffdb81";
    ctx.lineWidth = 0.193;
    ctx.stroke();
    if (r.flank) {
      ctx.strokeStyle = "#ff9377";
      ctx.lineWidth = 0.17;
      ctx.setLineDash([0.4, 0.38]);
      ctx.beginPath();
      for (const i of r.flank.walk) {
        const p = D.point(i);
        ctx.lineTo(p.x, p.z);
      }
      ctx.stroke();
    }
    atlas.set(r, c);
    return c;
  }
  function mini(canvas, g) {
    const h = g.h,
      r = g.raid,
      c = canvas.getContext("2d"),
      s = 7.71;
    c.save();
    c.translate(canvas.width / 2, canvas.height / 2);
    c.scale(canvas.width / 320, canvas.height / 320);
    c.fillStyle = "#17232c";
    c.fillRect(-160, -160, 320, 320);
    c.drawImage(atlas.get(r) || plate(r), (-41 - h.x) * s, (-298 / 12 - h.z) * s, 82 * s, 82 * s);
    const pin = (p, color, size, shape = 0) => {
      c.save();
      const x = s * (p.x - h.x),
        z = s * (p.z - h.z),
        l = Math.hypot(x, z),
        k = Math.min(1, 127 / Math.max(0.01, l));
      c.translate(x * k, z * k);
      c.beginPath();
      if (!shape) c.arc(0, 0, size, 0, 2 * Math.PI);
      else if (shape === 1) c.rect(-size, -size, size * 2, size * 2);
      else {
        c.rotate(-p.angle);
        c.moveTo(0, size);
        c.lineTo(size * 0.68, -size * 0.87);
        c.lineTo(0, -size * 0.54);
        c.lineTo(-size * 0.68, -size * 0.87);
        c.closePath();
      }
      c.fillStyle = color;
      c.fill();
      c.lineWidth = 3.4;
      c.strokeStyle = "#190f14";
      c.stroke();
      c.restore();
    };
    if (r.flank) pin(r.flank, "#ff895e", 8, 2);
    pin(r.door, r.door.flash ? "#fff" : "#ffc451", 11, 1);
    if (r.cable) {
      c.save();
      c.translate(s * (r.cable.x - h.x), s * (r.cable.z - h.z));
      c.rotate(-r.cable.angle);
      c.fillStyle = "#9bedff";
      c.fillRect(-14, -3, 28, 6);
      c.restore();
    }
    for (const e of g.enemies)
      if (e.hp > 0)
        pin(
          e,
          e.kind === 2 ? "#fd6428" : e.plunderState.landing ? "#ff9775" : "#ff515e",
          e.kind === 2 ? 10 : 8,
          e.kind === 2 ? 1 : 0
        );
    for (const b of r.bolts) pin(b, "#fff1a6", 4.4);
    pin(h, "#aeffff", 16, 2);
    c.restore();
  }
  function showRoster(g, u, r, { title, btn }) {
    const n = r.guards,
      s = g.s;
    const coverage = Q.Watch.coverage(r);
    const active = r.stations.length > 0 && r.towers > 1;
    const page = u.group * 4;
    const turn = r.towers > 4;
    const options = active
      ? `<div class="ra-select">
      <small>点塔优先驻守　·　金色指定，青色自动</small>
      <nav aria-label="优先驻塔">
      ${turn ? btn("raidGroup:-1", "‹", "ra-page") : ""}
      ${r.positions
        .slice(page, page + 4)
        .map((p) =>
          toggle(
            r.order.includes(p.i),
            "raidPost:" + p.i,
            B.address(p.i),
            r.stations.some((q) => q.i === p.i) ? "ra-manned" : ""
          )
        )
        .join("")}
      ${turn ? btn("raidGroup:1", "›", "ra-page") : ""}
      ${btn("raidPost:-1", "自动", "", !r.order.length)}
      </nav></div>`
      : "";
    const hint =
      r.hand[0] > r.stations.length
        ? "有弩卫无塔可驻。换岗或接通烽塔。"
        : r.stations.length && !coverage.lanes && !coverage.pier.length
          ? "车道超距或被高屋挡住，可改派盾卫或木工。"
          : "调整与外闸、潮线之围共用的岗表。";
    const prior = s.fights.find((f) => f.raid?.length === 18 && f.raid[0] === r.at && f.zone === u.level);
    const row = prior?.raid;
    const memory = row
      ? `<div class="ra-last" aria-label="同一座仓同一档最近的战报">
      <b>上回${prior.result === 1 ? "守住" : "失守"}　·　${Q.tiers[u.level].name}　${row[1]} / ${row[2]}</b>
      <small>弩 ${row[10]}　工 ${row[11]}　盾 ${row[12]}　·　抢修 ${row[5] + row[6]} 次</small>
      <small>塔射 ${row[14]} / ${row[13]}　伤害 ${row[15]}　·　卸力 ${row[17]}</small>
    </div>`
      : "";
    let archers = 0;
    const duty = s.bastion.muster.order
      .slice(0, n)
      .map((id, k) => {
        const q = FrostGatewatch.post(s, id, n);
        const assigned = q.role === 0 ? r.stations[archers++] : null;
        const detail = assigned
          ? B.address(assigned.i) + " 塔"
          : q.role === 0
            ? "无塔"
            : q.role === 2
              ? "护门"
              : "抢修";
        const buttons = FrostGatewatch.roles
          .map(({ name }, role) => toggle(role === q.role, "raidRole:" + (id * 3 + role), name))
          .join("");
        return `<nav class="ra-post" aria-label="轮值第 ${k + 1} 位"><b>${k + 1}　${B.curtain.names[q.lane]}${q.d > 0 ? "右" : "左"}</b>
        ${buttons}<i>${detail}</i></nav>`;
      })
      .join("");
    title(
      "黑帆劫粮　·　守仓轮值",
      `<section class="ra-writ ra-roll">
      <div class="ra-chart">${chart(r, null, true, active)}${options}<span>青格可射击　·　车道 ${coverage.lanes} / ${r.route.length}　北桥 ${coverage.pier.length} / 4</span>${memory}</div>
      <article class="ra-right">
      <h3>${B.address(r.at)} 常平仓　·　${n} 人当值</h3>
      <p>弩卫先驻能打到更多车道的烽塔，射程 ${Q.Watch.reach} 米。盾卫各自每 3.8 秒可卸力一次，减伤约 55%。每名木工多修 3 点，最多加 6 点。</p>
      <div class="ra-table">${duty || "<p>尚无人领饷。打开治城令征调闸卫，备好布、军粮与税款。下一次入夜结算训练与出勤。</p>"}</div>
      <p class="ra-gilt">${r.stations.length} / ${r.towers} 塔有人驻守　·　抢修 ${28 + Math.min(2, r.hand[1]) * 3} 点　·　${r.hand[2]} 面盾</p>
      <p class="ra-help">${hint}出战后，本场轮值固定。</p>
      <div class="ra-issue">${btn("raidEdict", "治城令")}${btn("raidDesk", "返回战书", "primary")}</div>
      </article></section>`,
      true
    );
  }
  const packed = (s) => s.bag.length >= FrostKits.carry && s.kits.chest.length >= FrostKits.capacity;
  function page(g, view, u, { title, btn, detailTools, hot }, refresh = false) {
    const s = g.s,
      i = u.level,
      t = Q.tiers[i],
      book = Q.record(s);
    const list = Q.stores(s),
      r = Q.plan(s, u.at, u.order),
      reason = Q.need(s, u.at, i);
    const k = u.study === 3 && !r ? 2 : u.study;
    u.order = r?.order || [];
    if (u.crew && r) return showRoster(g, u, r, { title, btn });
    const badge = k > 3 ? k - 3 : 0,
      medal = Q.trophies[badge];
    const subject = badge ? medal + " · " + (book.insignia === badge ? "已佩戴" : "已卸下") : enemies[k];
    const tip = badge
      ? "守住「" + Q.tiers[badge - 1].name + "」获得。点亮战徽佩戴，再点一次卸下。"
      : cues[k];
    const store = s.civic.south?.tiles.find((b) => b.at === u.at && b.k === B.larder.type);
    const field = k === 3 && r;
    const tabs = Q.tiers
      .map((t, j) => toggle(j === i, "raidTier:" + j, `<i>${roman[j]}</i>${t.name}`, "ra-tier"))
      .join("");
    const risk = r && !reason && packed(s);
    const service = store
      ? `<div class="ra-address">${btn("raidStore:-1", "‹", "ra-step", list.length < 2)}
       <b>${B.address(u.at)}　常平仓 · ${store.l} 级</b><small>${list.indexOf(u.at) + 1} / ${list.length}</small>${btn("raidStore:1", "›", "ra-step", list.length < 2)}</div>`
      : "";
    const have = r
      ? `<div class="ra-brief">
      <div><small>仓门耐久</small><b>${r.door.max}</b></div>
      <div><small>运粮街道</small><b>${r.route.length} 格</b></div>
      <div><small>拦车索</small><b>${r.snares} 道</b></div>
      <div><small>仓内口粮</small><b>${r.stock} 份</b></div></div>`
      : `<p class="ra-reason">${store ? "这座仓还没有从北桥通来的街道。" : "先在南堤开设常平仓。试铺储粮街可一次接通住户、水井与粮仓。"}</p>`;
    const reward = Q.slots.map((v, j) => toggle(u.reward === j, "raidSlot:" + j, Frost.slots[v])).join("");
    const owned = Q.trophies
      .slice(1)
      .map((n, j) =>
        toggle(book.insignia === j + 1, "raidBadge:" + (j + 1), n, book.wins[j] ? "" : "ra-locked")
      )
      .join("");
    const badges = book.wins[0] ? `<div class="ra-badges"><small>胸前战徽</small>${owned}</div>` : "";
    const roster = [2, 0, 1, ...(r ? [3] : [])]
      .map((j) => toggle(k === j, "raidStudy:" + j, ["枪卫", "弩手", "冲车", "街图"][j]))
      .join("");
    const lens = field
      ? `<div class="ra-chart">${chart(r)}<span>金线通仓门　·　${r.flank ? B.address(r.flank.i) + " 橙线为侧袭路径" : "北岸已封锁"}</span></div>`
      : `<article class="showpiece">${detailTools}<canvas id="raidModel" width="830" height="950" tabindex="0" aria-label="${subject}，拖动旋转，滚轮缩放"></canvas>
        <div class="ra-caption"><b>${subject}</b>${tip}</div></article>`;
    const defense = r
      ? `<div class="ra-defenses"><div><small>备战</small><span>烽塔 ${r.towers}　闸卫 ${r.guards} 人</span><i>${r.snares === 3 ? "已备齐三道索" : r.towers ? "派两名闸卫再添一道索" : "接通烽塔再添一道索"}</i></div><div><small>敌情</small><span>三波 · 共 ${R.tally(i)} 名敌军</span><i>${r.track.legs.length > 1 ? `车队转向 ${r.track.legs.length - 1} 次` : "冲车可沿长直街加速"}</i></div></div>`
      : "";
    const record = book.wins[i]
      ? `守住 ${book.wins[i]} 次　最快 ${times(book.best[i])}　无损 ${book.clean[i]} 次`
      : "首胜获得「" + Q.trophies[i + 1] + "」战徽和 1 港印";
    title(
      Q.title + "　·　南堤巷战",
      `<section class="display-case ra-writ"><div class="ra-left">${lens}<nav aria-label="查看敌人或街道">${roster}</nav></div>
      <article class="ra-right" data-scroll>
        <div class="ra-head">${metal}<div><small>霜港守备令　/　亲自出战</small><h3>守住常平仓</h3></div></div>
        <nav aria-label="选择战书">${tabs}</nav><p>${t.note}</p>
        ${service}${have}
        <div class="ra-gear"><small>定向战利品</small>${reward}</div>
        <div class="ra-gilt">${record}</div>${badges}${defense}
        <p class="ra-help">${risk ? "<strong>背包和装备箱都满了，定向掉落可能被分解。</strong>" : reason ? "<strong>" + reason + "</strong>" : hot(9) + " 在车道架索　·　C 花一份现粮修门　·　M 看街图"}</p>
        <div class="ra-issue">${risk ? btn("raidBag", "整理背包") : btn("raidBuild", r ? "开仓调粮" : "前往建仓", r ? "" : "primary")}
          ${r ? btn("raidRoll", "守仓轮值") : ""}${btn("raidEnter", risk ? "仍要出战" : "出战　›", "primary", !!reason)}</div>
      </article></section>`,
      true
    );
    if (!field && !refresh)
      view.preview(
        document.getElementById("raidModel"),
        badge ? { raidBadge: badge } : { foe: { kind: k, plunder: k, level: i } }
      );
    document.querySelectorAll(".ra-locked").forEach((b) => {
      b.setAttribute("disabled", "");
      b.setAttribute("title", "完成对应战书即可佩戴");
    });
    document
      .querySelectorAll(".ra-step")
      .forEach((b, i) => b.setAttribute("aria-label", i ? "下一座常平仓" : "上一座常平仓"));
  }
  function refresh(g, view, u, tools) {
    const old = document.querySelector(".ra-right");
    if (!old) return;
    const focus = document.activeElement?.getAttribute("data-act");
    const redraw = (_, html) => {
      const section = document.createElement("template");
      section.innerHTML = html;
      const updated = section.content.querySelector(".ra-right");
      if (updated) {
        const offset = old.scrollTop;
        old.replaceChildren(...updated.childNodes);
        old.scrollTop = offset;
      }
      if (u.crew) {
        const chart = section.content.querySelector(".ra-chart");
        if (chart) document.querySelector(".ra-chart")?.replaceWith(chart);
      }
    };
    page(g, view, u, { ...tools, title: redraw }, true);
    if (focus)
      for (const b of document.querySelectorAll(".ra-roll button,.ra-right button"))
        if (b instanceof HTMLButtonElement && b.dataset.act === focus) b.focus({ preventScroll: true });
  }
  function instructions(g, { title, btn, hot }) {
    const r = g.raid,
      m = Q.menu(g);
    const stock = m?.food ?? 0;
    title(
      Q.title + "　·　战时街图",
      `<div class="ra-field"><div class="ra-chart">${chart(r, g)}<span>青点是你　·　金线为车道　·　橙线防侧袭</span></div>
    <div><h3>${B.address(r.at)} 常平仓　${r.door.hp} / ${r.door.max}</h3>
    <p>守住仓门并击退三波敌军。敌船向桥外段齐射。见红线就移开，或退到桥头。冲车遇直道加速，阵亡弩手的飞矢仍会伤人。</p>
    <h4>${hot(9)}　拦车索　·　余 ${r.snaresLeft} 道</h4><p>靠近金线，在前方支索。靠近按 ${hot(9)} 收回。等车轮绊住，绕后拆车。接通烽塔、两名闸卫当值各多一道。</p>
    <h4>C　修门　·　库存 ${stock} 份</h4><p>按一次请木工修门，先用本仓面包，缺面包改用腌鱼。最多两次，已修 ${r.repairs} 次。撤退不退粮。</p>
    <p>${r.flank ? "第二、三波还会从 " + B.address(r.flank.i) + " 登岸。" : "北岸已封锁。"}Home 抄近路回防。${hot(6)} 招架，${hot(4)} 疾步。</p>
    <div class="ra-issue">${btn("raidLeave", "撤回港城") + btn("raidBack", "回防仓门") + btn("close", "继续战斗", "primary")}</div></div></div>`,
      true
    );
  }
  function leave(g, { title, btn }) {
    title(
      "离开守粮街？",
      `<p>城市和房屋都保留。本次战利品还没结算，已用掉的 ${g.raid.repairs} 份口粮不会退回。</p>
      <div class="pair">${btn("close", "继续战斗")}${btn("home", "返回霜港", "primary")}</div>`
    );
  }
  function outcome(r) {
    if (r.award) return r.award.clean ? "仓门无损" : "成功守仓";
    return r.door.hp ? "骑士倒下" : "仓门被攻破";
  }
  function result(g, { title, btn, prize }) {
    const r = g.raid,
      a = r.award,
      won = !!a,
      t = Q.tiers[r.level];
    const reason = outcome(r);
    const hint =
      won && a.first
        ? "已解锁「" + Q.trophies[r.level + 1] + "」战徽。回到战书页可以佩戴。"
        : won && !a.clean && !Q.record(g.s).clean[r.level]
          ? "首次全程无损，再得一枚港印。"
          : !won && !r.tripped
            ? "在北桥入城处架索，拦住冲车，趁它停下时绕到后轴。"
            : "开战前接通烽塔、让两名闸卫当值，可多带两道拦车索。";
    title(
      Q.title + " · " + reason,
      `<div class="outcome"><div class="combat-spread" tabindex="0" data-scroll role="region" aria-label="守仓记录与战利品">
      <section class="ra-end"><h3>${t.name}　·　${B.address(r.at)} 仓</h3>
      <p>耐久 ${r.door.hp} / ${r.door.max}　累计损伤 ${r.lost}</p>
      <p>击退 ${r.fell.length}　拦车 ${r.tripped}　架反 ${r.parries}</p>
      <p>修门使用　面包 ${r.paid[0]} · 腌鱼 ${r.paid[1]}</p>${r.guards ? `<p>弩卫命中 ${r.watch.hits} / ${r.watch.shots}　盾卫挡下 ${r.watch.saved} 点</p>` : ""}<p>${hint}</p></section>
      <section class="eve-earned"><h3>${won ? (a.pb ? "新纪录 · " : "守仓 · ") + times(a.ms) : "下次再战"}</h3>
      ${won ? `<p>港印 +${a.medals}　魂核 +${g.summary.core}　经验 +${g.summary.xp}　金币 +${g.summary.gold}</p><p class="ra-drop">定向${Frost.slots[r.prize.slot]}　${r.prize.name}　·　${r.destination}</p>${prize}` : "<p>失守不会损毁建筑，战利品在胜利时结算。</p>"}</section>
      </div><div class="post-buttons">${btn("home", "返回霜港")}${btn("raidLog", won ? "佩戴战徽" : "查看战书")}${btn("retry", "再次守仓", "primary")}</div></div>`,
      true,
      false
    );
  }
  function hud(g, $, hot) {
    const box = $("#raidOrders"),
      r = g.raid;
    box.hidden = !r || !!g.result;
    if (!r) return null;
    // The order buttons disappear behind the report. Its heading still
    // belongs to this warehouse, even after the last enemy is removed.
    if (g.result) return { region: Q.title, info: Q.tiers[r.level].name + " · " + outcome(r) };
    const menu = Q.menu(g),
      p = R.preview(g);
    const set = r.cable ? D.distance(g.h, r.cable) <= 3.24 : false;
    const ready = set || (p && p.range <= 4.12);
    const tie = box.querySelector('[data-act="raidTie"]'),
      mend = box.querySelector('[data-act="raidMend"]');
    const label = (b, k, t) => {
      if (b.dataset.label === k + t) return;
      b.dataset.label = k + t;
      b.querySelector("kbd").textContent = k;
      b.querySelector("span").textContent = t;
    };
    label(box.firstElementChild, "M", B.address(r.at) + " 仓门　" + r.door.hp + " / " + r.door.max);
    label(tie, hot(9), r.cable ? (set ? "收索" : "已架索") : "架索 ×" + r.snaresLeft);
    label(
      mend,
      "C",
      menu?.closed
        ? "停工"
        : menu?.why === "木工还在收拾工具"
          ? r.joinery.toFixed(1) + " 秒"
          : r.repairs >= 2
            ? "收工"
            : menu && menu.i >= 0
              ? "−1 " + menu.kind
              : "缺粮"
    );
    tie.disabled = !ready;
    tie.title = set ? "取回拦车索" : r.cable ? "靠近拦车索可以收回" : "靠近金色车道，在前方拦车";
    mend.disabled = !menu || !!menu.why;
    mend.title = !menu ? "无法修门" : menu.why || "花一份" + menu.kind + "修复仓门 " + menu.value + " 点";
    box.style.setProperty("--raid-door", (r.door.hp / r.door.max) * 100 + "%");
    box.classList.toggle("raid-alert", r.door.hp <= r.door.max * 0.4);
    const flank = g.enemies.find((e) => e.hp > 0 && e.plunderState.landing);
    const call = box.querySelector('[data-act="raidIntercept"]');
    call.hidden = !flank;
    if (flank) label(call, "Home", "拦截 " + B.address(r.flank.i) + " 登岸敌军");
    const ram = r.ram,
      push = ram?.plunderState;
    const region = ram?.hp > 0 ? Q.names[2] : Q.title + " · 第 " + g.wave + " 波";
    const info =
      g.intro > 0
        ? ["长枪入巷", "弩手上桥", "冲车来袭"][g.wave - 1]
        : r.cover
          ? r.cover.side < 0
            ? "左舷齐射　·　移出箭道或回撤"
            : "右舷齐射　·　移出箭道或回撤"
          : flank && r.signal > 0
            ? B.address(r.flank.i) + " 侧翼登陆　·　Home 拦截"
            : r.door.flash > 0
              ? "仓门受击　·　C 用一份粮修门"
              : ram?.hp > 0
                ? push.phase === "open"
                  ? "车轴暴露　·　全力攻击"
                  : push.phase === "wind" && push.action === "rush"
                    ? "铁角冲刺　·　拦车或横移"
                    : push.action === "smash" && push.phase === "wind"
                      ? "重槌落点已定　·　迎击或疾步"
                      : push.progress >= r.track.length - 0.02
                        ? "守住仓门　·　击打车轴"
                        : r.cable
                          ? "拦车索已就位　·　绕到侧后方"
                          : ready
                            ? "按 " + hot(9) + " 拦车　·　绕开车头"
                            : "避开车头　·　留意街口"
                : r.bolts.length
                  ? "迎矢招架，或侧闪离开箭道"
                  : r.rest > 0
                    ? "下一波即将从北桥入城"
                    : "击退黑帆　·　M 查看街图";
    return { region, info };
  }
  function tie(g, say) {
    if (!R.line(g)) {
      const r = g.raid;
      say(
        r.cable
          ? "靠近拦车索后可收回"
          : !r.snaresLeft
            ? "拦车索已用尽"
            : r.ram?.hp <= 0
              ? "冲车已毁"
              : "靠近前方的金色车道再架索"
      );
    }
  }
  function mend(g, say, save) {
    if (!Q.repair(g)) say(Q.menu(g)?.why || "常平仓暂时无人值守");
    else save();
  }
  return {
    packed,
    mini,
    refresh,
    hud,
    tie,
    mend,
    state,
    open,
    select,
    chart,
    page,
    instructions,
    leave,
    result,
  };
})();
if (typeof module !== "undefined") module.exports = FrostRaidUI;
