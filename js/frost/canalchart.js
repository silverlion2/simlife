"use strict";
// Navigation and disembarkation for the drowned district. All coordinates
// use the simulation grid with geographic north at the top.
const FrostCanalChart = (() => {
  const D = FrostDelve,
    H = FrostHollows,
    C = FrostCatacomb,
    L = FrostLantern;
  const { abs, min, max, hypot, sin, cos } = Math;
  const tau = 2 * Math.PI;
  const pitch = 14,
    size = C.N * pitch,
    scale = pitch / C.world;
  const positions = {
    dock: "M4 7H28V12H4ZM7 12V26H25V12M16 7V28M11 21L16 27L21 21",
    sluice:
      "M16 3A13 13 0 1 1 15.9 3ZM16 3V13L27 9M5 9L16 15M16 15L27 23M16 15L5 23M16 17V29M16 12L20 16L16 20L12 16Z",
    keep: "M7 26L4 9L12 15L16 4L20 15L28 9L25 26ZM7 22H25M16 15L18 18L16 21L14 18Z",
    font: "M16 3Q12 10 8 16C1 32 31 32 24 16Q20 10 16 3ZM12 17Q10 22 15 23",
    memoir:
      "M3 6Q12 4 16 9Q20 4 29 6V25Q20 23 16 28Q12 23 3 25ZM16 9V27M7 12L12 13M7 17L12 18M25 12L20 13M25 17L20 18",
    trade: "M16 3V26M10 27H22M4 9L16 6L28 9M7 9L2 19H12ZM25 9L20 19H30ZM2 19Q7 26 12 19M20 19Q25 26 30 19",
    prison: "M5 7H27V27H5ZM11 7V27M21 7V27M4 7L10 3H22L28 7M16 7V14M16 18V27M15 14H17V18H15Z",
    offering: "M13 7L16 3L19 7M6 12L16 6L26 12ZM8 12L11 25H21L24 12M14 18L16 13L18 18L16 22ZM9 28H23",
    vault: "M4 15Q3 6 9 6H23Q29 6 28 15V26H4ZM4 15H28M9 7V26M23 7V26M14 13H18V18H14Z",
    sanctum: "M16 2L20 9L16 16L12 9ZM8 13L13 20L8 27L3 20ZM24 13L29 20L24 27L19 20ZM13 28H19",
    watch: "M5 3L12 6L26 22L22 26L6 12ZM5 27L12 18M20 12L26 5L27 10L22 16M17 26L26 17M26 26L29 29",
    unknown: "M9 12C9 2 24 2 24 11Q24 15 19 17L16 20V22M16 26V28",
    checked: "M4 15L12 24L28 7",
  };
  const symbol = (key) =>
    `<svg class="dp-symbol" viewBox="0 0 32 32" fill="none" stroke-width="2.18" stroke-linejoin="round" stroke-linecap="round" stroke="currentColor" aria-hidden="true"><path d="${positions[key]}"/></svg>`;
  const entries = {
    dock: "地图上的金色菱形是封蜡箱，每堆藏 1 份灯髓。回升降井脱离追击，可带走全部灯髓。",
    keep: "穿过北侧高桥，击败深庭的守关者，带走灯髓并解锁下一段旅程。",
    sluice: "消灭驻守者，拉下闸柄。恢复部分生命与全部魔力，并获得一份灯髓。",
    prison: "击退守卫救出水手。获得两份灯髓和一则证词，标出税库与两座闸门。",
    trade: "旧港行商愿意出售补给、银丝旗或整层的地点图，本层仅可选购一次。",
    font: "恢复全部生命和魔力。若未立「逆潮」誓约，还能装满一瓶药。",
    memoir: "拾取遗落的手记，得到一份灯髓，并确定碑阵的位置。",
    sanctum: "按提示依次走近三块回声碑并触碰。全部正确可得四份灯髓与 77 护盾。",
    offering: "从两种祝福中选择一种。选择继续下行时，可以带到下一层。",
    vault: "打开铜匣会引来伏兵。清空税库后可取三份灯髓和一件至少两孔的套装装备。",
    watch: "巡守会穿过路口追击。小心引来别处的守卫。全歼这队巡守可得一份灯髓。",
    unknown: "旧航图上还有一条岔路。沿桥探到下一条街口，灯光会照出附近的地形和敌人。",
  };
  function readable(s) {
    return s.room.known || s.kind === "keep";
  }
  const heard = (s, site) => readable(site) || site.room.links.some((id) => s.rooms[id].visited);
  const name = (q) => (readable(q) ? C.label(q.kind) : "未探街口");
  const icon = (q) => (readable(q) ? q.kind : "unknown");
  const point = (n) => size * 0.5 + n * scale;
  const percent = (n) => (100 * point(n)) / size + "%";
  const shade = (q) =>
    q.sealed
      ? "closed"
      : q.done
        ? "done"
        : q.kind === "sluice" || q.kind === "keep"
          ? "needed"
          : !q.room.known
            ? "fog"
            : "open";
  const family = (q) =>
    q.done ? "已完成" : q.sealed ? "封闭" : q.room.visited ? "已抵达" : q.room.known ? "已标记" : "未探索";
  function dot(ctx, x, z, r, fill, line = "", weight = 1) {
    ctx.beginPath();
    ctx.arc(x, z, r, 0, tau);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (line) {
      ctx.strokeStyle = line;
      ctx.lineWidth = weight;
      ctx.stroke();
    }
  }
  function player(ctx, g, x, z, k) {
    ctx.save();
    ctx.translate(x, z);
    ctx.scale(k, k);
    ctx.rotate(-g.h.angle);
    ctx.fillStyle = "#ffe3a0";
    ctx.strokeStyle = "#0e1111";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 15);
    ctx.lineTo(-10, -11);
    ctx.lineTo(0, -7);
    ctx.lineTo(10, -11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  function tracery(ctx, map) {
    const half = size * 0.5,
      rng = C.random(map.seed);
    const glow = ctx.createRadialGradient(half, half, half * 0.352, half, half, half * 1.42);
    glow.addColorStop(0, "#102831");
    glow.addColorStop(1, "#050f19");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = "#9ddae10d";
    ctx.lineWidth = 1.21;
    for (let i = -8; i <= 8; i++) {
      const j = i * 4 * pitch + half;
      ctx.beginPath();
      ctx.moveTo(j, 0);
      ctx.lineTo(j, size);
      ctx.moveTo(0, j);
      ctx.lineTo(size, j);
      ctx.stroke();
    }
    for (let i = 0; i < 1800; i++) {
      const x = rng() * size,
        z = rng() * size;
      ctx.beginPath();
      ctx.moveTo(x, z);
      ctx.lineTo(x + 5 + rng() * 29, z - 2 - rng() * 7);
      ctx.stroke();
    }
    ctx.strokeStyle = "#7daaa926";
    for (let j = 0; j < 12; j++) {
      ctx.beginPath();
      ctx.moveTo(half, half);
      ctx.lineTo(half + size * sin((j * tau) / 12), half + size * cos((j * tau) / 12));
      ctx.stroke();
    }
    for (const j of [0.25, 0.493, 0.874, 0.886]) dot(ctx, half, half, half * j, null, "#91cbc527", 2);
    ctx.save();
    ctx.setLineDash([3, 15]);
    dot(ctx, half, half, half * 0.849, null, "#96dac331", 9);
    ctx.restore();
    for (const j of [-1, 1]) {
      ctx.fillStyle = "#8ca2a4a9";
      ctx.font = "bold 29px Georgia";
      ctx.textAlign = "center";
      ctx.fillText(j === 1 ? "S" : "N", half, half + j * (half - 25) + 10);
    }
  }
  function roads(ctx, s, small) {
    const opt = small ? 1 : 0;
    // A street appears in full only after visiting. Map purchases and
    // rescued sailors can reveal a destination before the walk there.
    const parts = [new Path2D(), new Path2D(), new Path2D()],
      blocks = new Path2D();
    for (let i = 0; i < C.tiles; i++) {
      if (!s.tiles[i]) continue;
      const room = s.rooms[s.owners[i]];
      const key = s.seen[i] ? 2 : room?.visited || room?.known ? 1 : 0;
      if (!key && small && room && !room.links.some((n) => s.rooms[n].visited)) continue;
      const x = C.column(i) * pitch,
        z = C.row(i) * pitch;
      parts[key].rect(x, z, pitch + 0.165, pitch + 0.165);
      if (s.blocks[i] && s.seen[i]) blocks.rect(x, z, pitch, pitch);
    }
    ctx.lineJoin = "round";
    const colors = small ? ["#334347", "#50605c", "#56837a"] : ["#233738", "#304844", "#42736c"];
    for (let j = 2; j >= 0; j--) {
      ctx.strokeStyle = ["#486469", "#a49575", "#b2bc94"][j];
      ctx.lineWidth = 4.25 + opt;
      ctx.stroke(parts[j]);
    }
    for (const [i, path] of parts.entries()) {
      ctx.fillStyle = colors[i];
      ctx.fill(path);
    }
    ctx.fillStyle = "#101a20";
    ctx.fill(blocks);
    ctx.strokeStyle = "#0b242529";
    ctx.lineWidth = 1;
    ctx.stroke(parts[2]);
    if (!s.opened) {
      const p = C.point(s.door[1]);
      ctx.fillStyle = "#ff8260";
      ctx.fillRect(point(p.x) - pitch * 1.57, point(p.z) - 4, pitch * 3.14, 8);
    }
  }
  function road(ctx, path, small = false) {
    if (path.length < 2) return;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (const p of path) ctx.lineTo(point(p.x), point(p.z));
    ctx.strokeStyle = "#131a1aa3";
    ctx.lineWidth = small ? 9 : 12;
    ctx.stroke();
    ctx.strokeStyle = "#ffdb87";
    ctx.lineWidth = small ? 4 : 6;
    ctx.setLineDash([1, 11]);
    ctx.stroke();
    ctx.restore();
  }
  function blips(ctx, g, small = false) {
    const d = g.delve,
      s = d.map;
    // The location is revealed only after the player has seen the tile.
    for (const q of d.freight) {
      if (!q.hp || !q.sealed || !s.seen[q.id]) continue;
      ctx.save();
      ctx.translate(point(q.x), point(q.z));
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = "#3a1b13";
      ctx.fillRect(-8, -8, 16, 16);
      ctx.fillStyle = "#ffce6d";
      ctx.fillRect(-6, -6, 12, 12);
      ctx.fillStyle = "#8c351d";
      ctx.fillRect(-3, -3, 6, 6);
      ctx.restore();
    }
    for (const e of g.enemies) {
      if (e.hp <= 0 || (!s.visible[C.index(e.x, e.z)] && !e.awake)) continue;
      dot(
        ctx,
        point(e.x),
        point(e.z),
        e.kind === 2 ? 14 : e.elite ? 10 : 7,
        e.kind === 2 ? "#ffc566" : "#f17d5d",
        "#250c0c",
        2.53,
      );
    }
    for (const v of d.vents) {
      if (!s.seen[C.index(v.x, v.z)]) continue;
      dot(
        ctx,
        point(v.x),
        point(v.z),
        v.t <= 1.38 ? 12 : 7,
        "#341d0b",
        v.t <= 1.38 ? "#ff6c31" : "#b8814e",
        3,
      );
    }
    for (const m of d.fields) dot(ctx, point(m.x), point(m.z), m.r * scale, "#d247483f", "#fa7667", 2.91);
    for (const q of g.drops) dot(ctx, point(q.x), point(q.z), 4.92, "#9fcaff", "#101628", 1.66);
    if (small) for (const e of g.shots) dot(ctx, point(e.x), point(e.z), 3.761, "#ff9f71");
  }
  const layers = new WeakMap();
  function mini(canvas, g) {
    const d = g.delve,
      s = d.map,
      c = canvas.getContext("2d");
    let cache = layers.get(s);
    if (!cache || cache.version !== s.version) {
      const layer = cache?.layer || document.createElement("canvas");
      layer.width = layer.height = size;
      const ctx = layer.getContext("2d");
      ctx.fillStyle = "#0b1b23";
      ctx.fillRect(0, 0, size, size);
      roads(ctx, s, true);
      cache = { layer, version: s.version };
      layers.set(s, cache);
    }
    c.save();
    c.clearRect(0, 0, 320, 320);
    dot(c, 160, 160, 160, "#0a171f");
    c.clip();
    const k = 0.762;
    c.translate(160, 160);
    c.scale(k, k);
    c.translate(-point(g.h.x), -point(g.h.z));
    c.drawImage(cache.layer, 0, 0);
    if (g.target && !g.lock) road(c, [g.h, g.target, ...d.path], true);
    for (const q of d.stations) {
      if (!q.room.known || q.done || C.distance(g.h, q) > 24) continue;
      const x = point(q.x),
        z = point(q.z);
      const color = q.kind === "sluice" ? "#ffc563" : q.sealed ? "#eb6e5d" : "#95e2d6";
      dot(c, x, z, 15, "#17211f", color, 2.2);
      c.fillStyle = color;
      c.font = "bold 19px 'Noto Sans CJK SC',sans-serif";
      c.textAlign = "center";
      c.fillText(q.kind === "sluice" ? "闸" : C.label(q.kind)[0], x, z + 6.5);
    }
    blips(c, g, true);
    c.restore();
    if (g.target && !g.lock) {
      const a = d.path.at(-1) || g.target;
      const dx = a.x - g.h.x,
        dz = a.z - g.h.z;
      const r = hypot(dx, dz);
      if (r > 19.4) dot(c, 160 + (dx * 137) / r, 160 + (dz * 137) / r, 7, "#ffc76a", "#141b21", 2.5);
    }
    player(c, g, 160, 160, 1.13);
  }

  function options(g) {
    const { map, stations } = g.delve;
    const rank = (q) =>
      q.done
        ? 8
        : q.kind === "keep" && !q.sealed
          ? 0
          : q.kind === "sluice"
            ? 1
            : q.room.known && q.kind !== "dock"
              ? 2
              : q.kind === "dock"
                ? 6
                : q.sealed
                  ? 7
                  : 4;
    return stations
      .filter((q) => heard(map, q))
      .sort((a, b) => rank(a) - rank(b) || C.distance(a, g.h) - C.distance(b, g.h));
  }
  function open(g, u, id = -1) {
    const d = g.delve;
    const spots = options(g);
    const selected = id >= 0 ? id : d.goal >= 0 && g.target ? d.goal : spots[0]?.id;
    u.station = spots.find((q) => q.id === selected)?.id ?? C.dock;
  }
  const sequence = (d) =>
    `<div class="dp-code">${d.code.map((id, i) => `<b class="${i < d.codeAt ? "struck" : i === d.codeAt ? "next" : ""}">${i < d.codeAt ? "✓ " : ""}${D.seals[id]}</b>`).join("<span>›</span>")}</div>`;
  function gifts(d) {
    const items = D.boons
      .map(([name, text], i) => (d.boons & (1 << i) ? `<span title="${text}">${name}</span>` : ""))
      .filter(Boolean);
    return items.length ? `<div class="dp-boons">${items.join("")}</div>` : "";
  }
  function panel(g, u, { title, btn }) {
    const d = g.delve,
      s = d.map,
      all = options(g);
    const q = d.stations[u.station] || all[0];
    const goal = D.destination(g, q.id);
    const path = goal ? C.path(s, g.h, goal) : [];
    const where = [g.h, ...path];
    const distance = where.reduce((n, p, i) => (i ? n + C.distance(p, where[i - 1]) : 0), 0);
    const near = D.near(g),
      onSite = near?.id === q.id && !near?.blocked;
    const key = icon(q),
      ready = !!path.length && distance > 0.185;
    const threats = q.room.visited ? q.pack.filter((e) => e.hp > 0) : [];
    const alert = q.sealed
      ? "双闸未开"
      : q.done
        ? "已完成"
        : threats.length
          ? `守卫 ${threats.length} 名`
          : family(q);
    const region = D.regions[d.floor][0];
    const clue = d.sluices === 2 ? "穿过高桥，前往北侧深庭" : "拉下两座引水闸的闸柄";
    const mult = all.filter((v) => !v.room.known && !v.sealed).length;
    const number = (k) => String(k + 1).padStart(2, "0");
    title(
      `${region}　 ·　 第 ${d.rank} 阶`,
      `<div class="ln-shell dp-shell" style="--ln-tint:${L.ink[d.floor]}">
         <div class="ln-head"><div class="ln-nav">${btn("dpLog", "守卫图录") + btn("dpPages", "旧港手记")}</div>
           <div class="ln-account">${L.wax}携带灯髓 <b>${d.cargo}</b> <i></i>已抵达 <b>${d.rooms}<span> / ${d.stations.length}</span></b> <i></i>引水闸 <b>${d.sluices} / 2</b></div></div>
         <div class="dp-chart">
           <section class="dp-index"><h3>街区目录 <span>${mult ? mult + " 条新路" : "已勘查"}</span></h3>
             <div data-scroll>${all.map((v) => btn("dpPick:" + v.id, `<span>${number(v.id)}</span>${symbol(icon(v))}<b>${name(v)}</b>${v.done ? "✓" : v.sealed ? "封" : v.room.visited ? "·" : "›"}`, "dp-choice " + shade(v) + (v.id === q.id ? " chosen" : ""))).join("")}</div>
             <small>先选地点，再确认路线。<br>WASD 可中途接管移动。</small>
           </section>
           <div class="dp-plan">
             <canvas id="dpChart" width="${size}" height="${size}" aria-label="已探索的街区与本次路线"></canvas>
             ${all.map((v) => `<button class="dp-pin ${shade(v)} ${q.id === v.id ? "chosen" : ""}" style="left:${percent(v.x)};top:${percent(v.z)}" title="${name(v)}　${family(v)}" aria-label="${name(v)} ${number(v.id)}" data-act="dpPick:${v.id}">${symbol(v.done ? "checked" : icon(v))}<small>${number(v.id)}</small></button>`).join("")}
             <span class="dp-position" style="left:${percent(g.h.x)};top:${percent(g.h.z)};--dp-angle:${-g.h.angle}rad"></span>
           </div>
           <aside class="dp-side">
             <div class="dp-goal">${L.badge(d.floor)}<div><span>${d.sluices === 2 ? "深庭已开启" : "当前目标"}</span><h3>${clue}</h3></div></div>
             <div class="dp-notes" data-destination="${q.id}">
               <div>${symbol(key)} <h2>${name(q)}</h2><span>${alert}</span></div>
               <p>${entries[key]}</p>
               ${key === "sanctum" ? sequence(d) : key === "keep" && !q.sealed ? `<p>${H.names[d.floor + 3]}　·　${H.tip[d.floor + 3]}</p>` : ""}
               ${threats.length ? `<small>${Array.from(new Set(threats.map((e) => H.names[e.hollow]))).join("　")}</small>` : ""}
               ${q.done ? "<small>可以重新经过，本层不再给予奖励。</small>" : ""}
               ${gifts(d)}
             </div>
             <div class="dp-legend"><span>◆ 自己</span><span>● 敌人</span><span>○ 蒸汽口</span></div>
             ${btn(onSite ? "dpNear" : "dpGo:" + q.id, onSite ? near.action : q.sealed ? "需要两座引水闸" : ready ? `${q.room.known ? "沿路前往" : "探至街口"}　·　${Math.ceil(distance)} 米` : "已在此处", "primary dp-start", !onSite && !ready)}
             <div class="dp-ends">${btn("close", "返回战场　M") + btn("leave", "撤离　T")}</div>
           </aside>
         </div>
      </div>`,
      true,
    );
    const ctx = document.getElementById("dpChart").getContext("2d");
    tracery(ctx, s);
    roads(ctx, s, false);
    blips(ctx, g);
    if (ready) road(ctx, where);
    if (goal && !q.room.known) dot(ctx, point(goal.x), point(goal.z), 9, "#ffdf92", "#35271a", 3);
    const picked = document.querySelector(".dp-index .chosen");
    if (picked) {
      const box = picked.parentElement;
      box.scrollTop = picked.offsetTop - box.offsetTop - (box.clientHeight - picked.offsetHeight) / 2;
    }
  }
  function use(g, { say, show, close, save, hud }, fromMap = false) {
    const q = D.near(g);
    if (!q || q.blocked) return say(q?.blocked || "靠近机关、灯火或升降井再操作", 1330);
    if (g.art.assault || g.h.dash > 0) return say("动作结束后再操作", 1240);
    if (q.kind === "dock") return show("leave");
    if (q.kind === "trade" || q.kind === "offering") return show("provision", q.id);
    if (!D.choose(g, q.id, q.choice)) return say("现在无法使用");
    if (fromMap) close();
    else {
      save();
      hud();
    }
  }
  function provision(g, u, { btn, title, pay }) {
    const q = g.delve.stations[u.station],
      shop = q.kind === "trade";
    const ids = shop ? [0, 1, 2] : q.choices;
    const list = shop ? D.supplies : D.boons;
    title(
      shop ? "暗渠行商" : "誓灯的祝福",
      `<section class="dp-offer"><p>${shop ? "行商只肯交易一次。消耗港城库存，本层立即生效。" : "一盏灯只应一份誓。祝福只在本趟下行有效，可以带到下一层。"}</p>
       ${ids
         .map((id) => {
           const [name, detail, cost] = list[id];
           const lack = shop && cost.some((n, i) => n > g.s.stock[i]);
           return btn(
             "dpTake:" + id,
             `${symbol(shop ? ["font", "watch", "memoir"][id] : "offering")}<div><b>${name}</b><small>${detail}</small></div><span>${shop ? pay(cost) : "领受　›"}</span>`,
             "",
             lack,
           );
         })
         .join("")}${btn("close", "暂不选择", "cta")}</section>`,
    );
  }
  function leave(g, { title, btn }) {
    const d = g.delve,
      lift = d.stations[C.dock],
      at = C.distance(g.h, lift) < 3.11;
    const safe = D.safe(g) && g.h.hp > 0 && !g.art.assault;
    const salvage = D.salvage(d, at);
    title(
      at ? "从升降井撤离" : "从街巷撤离",
      `<div class="dp-depart">
       <div class="dp-cargo">${L.wax}<div>可带回灯髓　<b>${salvage} / ${d.cargo}</b></div></div>
       <p>${at ? "已回到升降井，可带回全部灯髓。" : "中途撤离只能带回一半灯髓，向下取整。返回升降井可以全部带回。"}</p>
       ${!safe ? '<p class="warning">需要先脱离追击并收招，才能撤离。</p>' : ""}
       <small>已拾取的装备和手记会保留。本趟祝福和未拾取的掉落会消失。失败或关闭游戏会失去本层未入库的灯髓。</small>
       ${!at ? btn("dpLift", "标记回程　·　前往升降井", "cta") : ""}
       <div class="pair">${btn("close", "继续探索") + btn("dpLeave", "确认撤离", "primary", !safe)}</div></div>`,
    );
  }
  function result(g, { title, btn, prize }) {
    const d = g.delve,
      win = g.result === "victory",
      m = g.summary;
    const onward = win && d.floor < 2;
    const head = win ? (d.floor === 2 ? "长夜尽头" : "深庭告捷") : d.left ? "提灯归港" : "沉城失守";
    const next = onward ? D.regions[d.floor + 1][0] : "";
    const text = win
      ? d.floor === 2
        ? "高处的航标亮起了。海面有人举起灯，向你回了一次光。"
        : "通向更深处的道路已经开启。留在地下，本趟祝福会随你同行。"
      : d.left
        ? "升降机穿过水雾，港城的汽笛声越来越近。"
        : "已拾取的装备和手记会保留。本层未入库的灯髓已遗失。";
    title(
      head,
      `<div class="dp-summary ln-shell" style="--ln-tint:${L.ink[d.floor]}">
       <div class="dp-ending"><div>${faceBoss(d.floor)}</div><div><span>地层　${L.roman[d.floor]}　·　第 ${d.rank} 阶</span><h2>${D.regions[d.floor][0]}</h2><p>${text}</p></div></div>
       <div class="dp-prize"><b>${L.wax}入库灯髓 +${d.banked}</b><span>${d.losing ? "损失 " + d.losing + "　·　" : ""}现存 ${g.s.delve.wax}</span> <i></i>已修闸 ${d.sluices}/2　探索 ${d.rooms}/14　解救 ${d.rescues}</div>
       <div class="dp-review"><section><h3>本层收获</h3><p>击杀 ${m.kills}　经验 +${m.xp}　金币 +${m.gold}<br>装备 +${m.gear}　魂核 +${m.core}　税库 ${d.vaults}</p>${prize}
         ${d.ledger.length ? `<small>手记　${d.ledger.map((i) => D.stories[Math.floor(i / 3)][2 * (i % 3)]).join(" · ")}</small>` : ""}
         ${gifts(d)}
       </section><section>${FrostArmory.recap(g)}${FrostReports.support(g)}</section></div>
       <div class="dp-filter">${btn("home", "返回霜港") + btn("dpWorkshop", "拓印工坊") + btn("dpReplay", win ? "再探本层" : "重新下行", onward ? "" : "primary") + (onward ? btn("dpNext", `继续下行　·　${next}　›`, "primary") : "")}</div></div>`,
      true,
      false,
    );
  }
  const faceBoss = (i) => L.face(i + 3);

  function act(g, u, screen, cmd, n, tools) {
    const d = g.delve;
    if (!d) return;
    const { changeScene, show, say, close, display, save } = tools;
    if (screen === "result") {
      if (cmd === "dpNext" && D.next(g)) return changeScene();
      if (cmd === "dpWorkshop") {
        g.home();
        changeScene();
        return show("lantern", 3);
      }
      if (cmd === "dpReplay") {
        g.home();
        D.camp(g, d.floor, d.rank, d.hard);
        return changeScene();
      }
      return;
    }
    if (g.result) return;
    if (screen === "leave") {
      if (cmd === "dpLeave") {
        if (!D.retreat(g)) return say("附近有追兵，请脱离战斗再撤离");
        close();
        return show("result");
      }
      if (cmd === "dpLift") {
        if (D.walkTo(g, C.dock)) close();
        else say("目前没有可行的回程路线");
      }
      return;
    }
    if (screen === "provision") {
      if (cmd === "dpTake") {
        if (D.choose(g, u.station, n)) close();
        else say("补给不足或已离开交易位置");
      }
      return;
    }
    if (!screen && cmd === "dpUse") return use(g, tools);
    if (screen !== "depths") return;
    if (cmd === "dpPick" && d.stations[n] && heard(d.map, d.stations[n])) {
      u.station = n;
      display();
      document.querySelector(`.dp-index [data-act="dpPick:${n}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (cmd === "dpLog" || cmd === "dpPages") return show("lantern", cmd === "dpLog" ? 1 : 2);
    if (cmd === "dpGo" && n === u.station) {
      if (D.approach(g, n)) {
        close();
        say(name(d.stations[n]) + "　·　WASD 中断移动", 1489);
      } else say("暂时没有可行的路线");
    }
    if (cmd === "dpNear") return use(g, tools, true);
  }
  const warnings = [
    "横移或架挡",
    "借柱避火",
    "侧闪诱撞",
    "架挡横扫",
    "离开锤印",
    "离开印痕",
    "远离内圈",
    "穿过间隙",
    "侧闪诱撞",
    "避开扇面",
    "进入中心",
    "移入间隙",
    "躲开落点",
  ];
  function status(g, boss) {
    const d = g.delve;
    const order = boss?.order || boss?.rush?.o || boss?.sweep?.o;
    if (boss)
      return {
        region: H.names[boss.hollow],
        info: order
          ? H.titles[order.id] + "  ·  " + warnings[order.id]
          : FrostConditions.ice(boss) > 0
            ? "冻结　·　趁机追击"
            : boss.stun > 0
              ? "失衡　·　趁机追击"
              : boss.phase
                ? "狂暴　·　小心连招"
                : "深庭　·　第 " + d.rank + " 阶",
      };
    const q = d.stations[d.map.owners[C.index(g.h.x, g.h.z)]];
    const p = q && q.room.known ? name(q) + "　·　" : "";
    return {
      region: D.regions[d.floor][0],
      info:
        p +
        (q?.kind === "sanctum" && !q.done
          ? d.code.map((id, i) => D.seals[id] + (i < d.codeAt ? "✓" : "")).join(" › ")
          : d.sluices === 2
            ? "前往北侧深庭"
            : `引水闸 ${d.sluices} / 2`),
    };
  }
  function hud(g, $, hot) {
    const d = g.delve;
    const hud = $("#dpTracker"),
      near = $("#dpUse");
    near.hidden = hud.hidden = !d || !!g.result;
    if (hud.hidden) return;
    const label =
      d.goal >= 0 && g.target && !g.lock
        ? name(d.stations[d.goal]) + " · 寻路中"
        : `探索 ${d.rooms} / 14　灯髓 ${d.cargo}`;
    hud.querySelector("span").textContent = label;
    const q = D.near(g);
    near.hidden = !q || !!q.blocked;
    if (near.hidden) return;
    near.querySelector("kbd").textContent = hot(9);
    near.querySelector("span").textContent = q.action;
    const alert = q.kind === "vault" || q.kind === "dock";
    near.classList.toggle("optional", alert);
  }
  // The pointer ray has already been prepared by combatAt. A click
  // orders a walk to the usable side, never an automatic transaction.
  function pick(v, x, y) {
    const d = v.game.delve;
    for (const mark of v.waymarks)
      if (Math.abs(x - mark.x) <= mark.w && Math.abs(y - mark.y) <= mark.h && mark.map === d.map) return mark;
    let nearest = Infinity,
      order = null;
    for (const q of v.monuments.userData.locations.values()) {
      const u = q.site;
      if (!q.root.visible || q.gate || u.done || u.sealed || !u.room.known || C.distance(u, v.game.h) > 19)
        continue;
      if (u.kind === "dock" && C.distance(u, v.game.h) < 3.42) continue;
      const solid = [];
      q.root.traverseVisible((o) => {
        if (o.isMesh && !o.material?.transparent && !o.userData.hitSurface) solid.push(o);
      });
      const hit = v.cast.intersectObjects(solid, false)[0];
      if (!hit || hit.distance >= nearest) continue;
      let glyph = -1;
      if (u.kind === "sanctum") {
        const p = u.glyphs.find((a) => C.distance(a, hit.point) < 1.1);
        if (!p) continue;
        glyph = p.id;
      }
      nearest = hit.distance;
      order = { station: u.id, glyph };
    }
    return order;
  }
  function labels(v, label) {
    const g = v.game,
      d = g.delve;
    v.waymarks.length = 0;
    if (g.result) return;
    const seen = g.delve.map.seen;
    const unit = max(12, min(17, Math.round(v.h / 55)));
    const bottom = v.h - 106;
    const draw = (p, h, text, c, dy = 0, station = -1, glyph = -1) => {
      if (v.chase && !FrostPursuit.visible(v, p, h)) return;
      const [x, y] = v.project(p, h);
      if (x < 51 || x > v.w - 51 || y + dy < 65 || y + dy > bottom) return;
      label(text, x, y + dy, c, unit);
      if (station >= 0)
        v.waymarks.push({
          x,
          y: y + dy,
          w: unit * (text.length * 0.5 + 0.32),
          h: unit * 0.79,
          station,
          glyph,
          map: d.map,
        });
    };
    for (const q of d.stations) {
      if (q.done || !q.room.known || q.kind === "keep" || q.kind === "watch" || C.distance(q, g.h) > 18)
        continue;
      if (q.kind === "sanctum") {
        for (const p of q.glyphs) {
          const i = d.code.indexOf(p.id);
          draw(
            p,
            2.103,
            D.seals[p.id],
            i < d.codeAt ? "#74ffce" : i === d.codeAt ? "#ffdd80" : "#dbd6ca",
            0,
            q.id,
            p.id,
          );
        }
        continue;
      }
      if (q.kind === "dock" && C.distance(g.h, q) < 3.42) continue;
      const p = q.room.fixture || q;
      const h = p === q ? 0.42 : (C.furnishing(d.map, p.base)?.height ?? 1.4) + 0.498;
      const held = q.pack.some((e) => e.hp > 0);
      const hue = held ? "#ffc28d" : q.kind === "sluice" ? "#ffe68b" : "#bcfce6";
      draw(p, h, name(q) + (held ? " · 驻守" : ""), hue, -5, q.id);
    }
    for (const e of g.enemies) {
      if (e.kind === 2 || e.hp <= 0 || !e.order || C.distance(g.h, e) > 17) continue;
      const [x, y] = v.project(e, [2.811, 2.914, 1.511][e.hollow] * (e.elite ? 1.166 : 1));
      const top = y - (e.elite ? 46 : 26);
      if (x < 32 || x > v.w - 32 || top < 54 || top > bottom) continue;
      label(H.titles[e.order.id], x, top, "#ffc087", unit + 1);
    }
    const door = C.point(d.map.door[1]);
    if (!d.map.opened && C.distance(door, g.h) < 13)
      draw(door, 4.13, "深庭封印　" + d.sluices + " / 2", "#ffe79c");
    // If in a known street, the next exit can be tucked behind the
    // hero. A chain of lights leads to the first navigation waypoint.
    if (g.target && !g.lock && d.goal >= 0) {
      const p = g.target;
      const len = C.distance(p, g.h),
        k = min(7, len);
      for (let i = 1.748; i <= k; i += 1.178) {
        const q = { x: g.h.x + ((p.x - g.h.x) * i) / len, z: g.h.z + ((p.z - g.h.z) * i) / len };
        if (!seen[C.index(q.x, q.z)]) continue;
        const [x, y] = v.project(q, 0.12);
        if (y < 97 || y > bottom) continue;
        const c = v.ctx;
        c.save();
        c.fillStyle = "#fee9a7";
        c.shadowColor = "#aa6414";
        c.shadowBlur = 4;
        c.globalAlpha = 0.43 + 0.32 * sin(v.t * 4.314 - i * 2.416);
        c.beginPath();
        c.arc(x, y, 2.71, 0, tau);
        c.fill();
        c.restore();
      }
    }
  }
  function event(v, type, p) {
    if (type === "delveWax") {
      v.text.push({ x: p.at.x, z: p.at.z, t: 0, side: 9, s: `灯髓 +${p.n}`, c: "#9fffcf", title: true });
      v.sparks(p.at, 0xffda8d, 9);
    }
    if (type === "delveSite") {
      const a = p.room.fixture || p;
      v.sparks(a, 0x82f9df, 17);
      v.pulse(p, 0x75ffda, 2.103);
    }
    if (type === "tone") {
      const a = v.game.delve.stations.find((u) => u.kind === "sanctum").glyphs[p];
      v.pulse(a, 0xffdb74, 1.152);
      v.sparks(a, 0x71ebf9, 16);
    }
  }
  return { mini, open, pick, panel, provision, leave, result, act, status, hud, labels, event, symbol };
})();
