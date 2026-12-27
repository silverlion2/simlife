"use strict";
// The canvas of the jeweler is temporary. Each gesture builds a proposed
// layout. Only the explicit apply button can change the equipped lattice.
const FrostAstrolabe = (() => {
  const L = FrostLattice,
    A = FrostArsenal;
  const state = (s) => ({
    poses: s.lattice.poses.slice(),
    piece: 0,
    turn: s.lattice.poses[0] < 0 ? 2 : Math.floor(s.lattice.poses[0] / 25),
    history: [],
    ask: false,
    drag: null,
    explain: false,
  });
  const art = [
    "M10 3L13 8 11 11 11 34 17 37 17 41 15 41 21 51 27 41 25 41 25 37 31 34 31 11 29 8 32 3 37 10 36 36 29 40 41 40 44 46 25 46 21 53 17 46 -2 46 1 40 13 40 6 36 5 10Z",
    "M22 0C33 16 14 18 33 29Q40 28 37 16C53 34 41 49 25 53Q32 44 21 31C23 40 10 42 18 52C2 48 -4 31 10 19Q7 28 16 31C6 21 24 15 22 0Z",
    "M23 1V51M2 14L44 38M2 38L44 14M16 8L23 14 30 8M16 44L23 38 30 44M3 23L12 20 10 10M42 28L34 32 36 41M3 29L12 32 10 42M43 23L34 20 36 10",
    "M29 0L4 30 18 29 11 53 43 19 27 21 39 0Z",
  ];
  function icon(i) {
    const edge = i === 2;
    return `<svg class="star-sign" aria-hidden="true" viewBox="-6 -4 58 62"><path d="${art[i]}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="${edge ? 3.5 : 1.3}" fill="${edge ? "none" : "currentColor"}"/></svg>`;
  }
  const tint = (i) => L.paths[i % 4].color;
  function pattern(i, turn = 0) {
    const points = L.shape(i, turn),
      xs = points.map(([x]) => x),
      ys = points.map(([, y]) => y);
    const a = Math.min(...xs),
      b = Math.min(...ys);
    const w = Math.max(...xs) - a + 1,
      h = Math.max(...ys) - b + 1;
    const size = Math.max(3, w, h) * 20 + 2;
    const blocks = points
      .map(([x, y], k) => {
        const tx = (x - a - w / 2) * 20 + size / 2,
          ty = (y - b - h / 2) * 20 + size / 2;
        return `<g transform="translate(${tx},${ty})"><rect x="1" y="1" width="18" height="18" rx="2" fill="currentColor" fill-opacity="${k ? 0.33 : 0.74}" stroke="currentColor" stroke-width="1.15"/>
        <path d="M3 16V3H16L13 6H6V13Z" fill="#fff" opacity=".27"/>
        <path d="M3 16H16V3L13 6V13H6Z" fill="#020916" opacity=".58"/>
        ${k ? "" : '<path d="M10 4L16 10 10 16 4 10Z" fill="#1a1715" stroke="#f6daa0"/><circle cx="10" cy="10" r="2.1" fill="#fff8c2"/>'}</g>`;
      })
      .join("");
    return `<svg class="charm-pattern" aria-hidden="true" viewBox="0 0 ${size} ${size}">${blocks}</svg>`;
  }
  function summary(keys) {
    return Object.entries(keys)
      .map(([key, n]) => {
        const q = A.table.find((e) => e.key === key);
        return `<span>${q.label} <b>+${n}${q.unit}</b></span>`;
      })
      .join("");
  }
  function tray(g, u, read, btn) {
    const s = g.s,
      o = s.lattice,
      i = u.piece,
      piece = L.pieces[i],
      rank = o.ranks[i],
      q = L.price(s, i);
    const chosen = read.on[i] ? "已接通" : u.poses[i] !== -1 ? "未接通" : rank ? "待放置" : "未锻造";
    const catalog = L.pieces
      .map(({ name }, k) => {
        const r = o.ranks[k],
          status = r ? (u.poses[k] < 0 ? "" : read.on[k] ? "linked" : "dormant") : "sealed";
        const txt = name + (r ? " · " + r + " 阶" : " · 未锻造");
        return `<button class="charm ${status}${k === i ? " picked" : ""}" data-act="starPick:${k}" data-tile="${k}" style="--tint:${tint(k)}" draggable="${!!r}" title="${txt}" aria-label="${txt}" aria-pressed="${i === k}">
        ${pattern(k, k === i ? u.turn : u.poses[k] >= 0 ? Math.floor(u.poses[k] / 25) : 0)}
        <small>${name}</small>${r ? "<b>" + "◆".repeat(r) + "</b>" : "<i></i>"}</button>`;
      })
      .join("");
    const fee = q
      ? `<div class="charm-cost">${[
          [FrostCompany.names[q.route], s.company.loot[q.route], q.loot],
          ["魂核", s.stock[3], q.core],
          ["金币", s.stock[4], q.gold],
          ["港印", s.civic.seals, q.seals],
        ]
          .map(([name, n, v]) =>
            v ? `<span class="${n < v ? "short" : ""}" title="持有 ${n}">${name} <b>${v}</b></span>` : "",
          )
          .join("")}</div>`
      : "";
    const available = g.town && q?.afford;
    const craft = !q
      ? "已达三阶"
      : !g.town
        ? "回城后锻造"
        : !q.open
          ? "首通" + Frost.zones[q.min - 1].name + "解锁"
          : rank
            ? "升至 " + (rank + 1) + " 阶"
            : "锻造护符";
    const actions =
      u.ask && q
        ? btn("starCancel", "取消") + btn("starForge:" + i + "," + q.rank, "确认支付", "primary", !available)
        : btn("starQuote", craft, "", !available);
    return `<section class="star-side star-cabinet" style="--tint:${tint(i)}">
      <header><h3>护符匣</h3><span>藏品 <b>${o.ranks.filter(Boolean).length} / 12</b></span></header>
      <div class="charm-shelf">${catalog}</div>
      <article><div class="charm-name">${icon(i % 4)}<strong>${piece.name} ${rank ? ["", "Ⅰ", "Ⅱ", "Ⅲ"][rank] : ""}</strong><small>${chosen}</small></div>
      <div class="charm-stat">${summary(L.bonus(i, u.ask && q ? q.rank + 1 : rank || 1))}</div>
      ${fee || "<small>本体已满阶，配装共享升阶效果。</small>"}
      <div class="star-row">${actions}</div></article>
    </section>`;
  }
  function field(u, read) {
    const board = read.board;
    const cells = board
      .map((p, n) => {
        const x = n % 5,
          y = Math.floor(n / 5),
          isCore = n === L.heart;
        const owned = p >= 0 && !isCore;
        const seat = L.seats.indexOf(n);
        const active = seat >= 0 && !!read.channels[seat];
        const hue = owned ? tint(p) : seat >= 0 ? tint(seat) : "#f2d997";
        const pivot = owned && u.poses[p] % 25 === n;
        const desc = isCore
          ? "灯芯"
          : owned
            ? L.pieces[p].name
            : seat >= 0
              ? L.paths[seat].name + "印座"
              : "空格";
        const type = isCore ? "star-wick" : owned ? "inlaid" : "open";
        const edges = owned
          ? [
              x > 0 && board[n - 1] === p ? "west" : "",
              x < 4 && board[n + 1] === p ? "east" : "",
              y > 0 && board[n - 5] === p ? "north" : "",
              y < 4 && board[n + 5] === p ? "south" : "",
            ].join(" ")
          : "";
        const cls = [
          type,
          edges,
          seat >= 0 ? "socket" : "",
          active ? "charged" : "",
          p === u.piece ? "chosen" : "",
          owned && !read.on[p] ? "dark" : "",
          pivot ? "pivot" : "",
        ].join(" ");
        const core = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="34" fill="#201b15" stroke="#ffe6a2" stroke-width="2"/><path d="M50 0L59 38 100 50 59 61 50 100 41 61 0 50 41 38Z" fill="#d7943e" stroke="#fff1b3" stroke-width="2"/><path d="M50 2L50 50 40 40 1 50 50 50 40 60 50 98 50 50 60 60 99 50 50 50 60 40Z" fill="#ffeda6"/><circle cx="50" cy="50" r="8" fill="#fff7ce"/></svg>`;
        const symbol = isCore
          ? core
          : pivot
            ? icon(p % 4)
            : owned
              ? '<i class="gem-cut"></i>'
              : seat >= 0
                ? icon(seat)
                : '<i class="star-rivet"></i>';
        return `<button data-act="starCell:${n}" data-cell="${n}" ${owned ? `draggable="true" data-tile="${p}"` : ""} aria-label="第 ${y + 1} 行第 ${x + 1} 格 · ${desc}" title="${desc}" class="${cls}" style="--hue:${hue}"><i class="star-jewel">${symbol}</i></button>`;
      })
      .join("");
    const sockets = L.paths
      .map(
        (p, id) =>
          `<i class="socket-pin p${id}${read.channels[id] ? " on" : ""}" style="--hue:${p.color}" aria-hidden="true">${icon(id)}</i>`,
      )
      .join("");
    return `<section class="star-face" aria-label="星痕盘"><div class="star-dial">
      <div class="star-grid" style="--ghost:${tint(u.piece)}">${cells}</div>${sockets}
      </div></section>`;
  }
  function manual(u, read, btn) {
    const picked = u.piece % 4;
    const list = L.paths
      .map((p, id) => {
        const q = read.channels[id];
        return `<button class="star-rule${q ? " alive" : ""}${picked === id ? " picking" : ""}" data-act="starFocus:${id}" style="--tint:${p.color}" title="选择${p.name}系护符">
        <i>${icon(id)}</i>
        <span><b>${p.seat} · ${p.title}</b><small>${p.primer}</small></span>
        <strong>${q ? q.power + "%" : "未接通"}</strong>
      </button>`;
      })
      .join("");
    const c = L.paths[picked],
      channel = read.channels[picked];
    const help = `<div class="star-help">
       <b>摆放与取下</b><p>点击护符，再点盘面放下。菱形宝石是落点，可以直接拖动。右键或 R 旋转，Delete 取下。</p>
       <b>接通灯芯</b><p>横竖相邻即可传导。将同色护符连到对应方位的印座，激活星痕。每件相接的同色护符使威力再加 15%，每次升阶再加 6%。</p>
       <b>换招引爆</b><p>指定招式命中会留下 5 秒星痕，改用另一系战技或武器就能引爆。普攻可引爆元素，第三击或蓄力才能留下钢痕。追击和反射不会触发。</p>
       <b>锻造</b><p>营地派遣小队收集专属材料，亲自通关秘境取魂核。最高阶还需要城政厅的港印。</p>
       </div>`;
    const text = `<div class="star-paths">${list}</div>
      <article class="star-legend" style="--tint:${c.color}"><h3>${c.title} <em>${channel ? "同色 " + channel.size + " 件 · 增幅 " + channel.boost + "%" : c.name + "系 · 基础 " + c.power + "%"}</em></h3>
      <p>${c.primer}留下印记。5 秒内换招，额外造成攻击力 ${channel?.power || c.power}% 的${A.schools[picked]}伤害。${c.effect}</p></article>
      <div class="star-statline">${read.powered ? summary(read.stats) : "<span>沿直线连到中央灯芯，接通的护符才会提供属性。可先试排「四方阵」。</span>"}</div>`;
    return `<section class="star-side star-manual"><header><h3>${u.explain ? "星痕手册" : "印座与引爆"}</h3>${btn("starHelp", u.explain ? "返回印座" : "玩法 ›")}</header>${u.explain ? help : text}</section>`;
  }
  const valid = (i) => Number.isInteger(i) && i >= 0 && i < L.count;
  function select(u, i) {
    if (!valid(i)) return;
    u.piece = i;
    u.ask = u.explain = false;
    u.turn = u.poses[i] < 0 ? [2, 3, 0, 1][i % 4] : Math.floor(u.poses[i] / 25);
  }
  function edit(u, next) {
    if (!next || L.same(u.poses, next)) return false;
    u.history.push(u.poses.slice());
    if (u.history.length > 64) u.history.shift();
    u.ask = false;
    u.poses = next;
    return true;
  }
  function act(g, u, cmd, arg, { say, chime }) {
    const o = g.s.lattice;
    const [n, expected] = String(arg ?? "")
      .split(",")
      .map(Number);
    let i = u.piece;
    const blocked = (turn) => {
      if (L.cells(i, turn * 25 + n).includes(L.heart)) say("中央灯芯不能覆盖，请接到旁边的格子");
      else say("无法放在这里，换个位置或旋转护符");
    };
    // A successful retry must replace any previous placement error in
    // the live region immediately. Changes are still provisional.
    const place = (next) => {
      edit(u, next);
      const linked = L.read(o, u.poses).on[i];
      say(L.pieces[i].name + (linked ? " · 已接通灯芯" : " · 未接通，沿横向或纵向连到灯芯"), 1580);
    };
    switch (cmd) {
      case "starPick":
        select(u, n);
        break;
      case "starFocus":
        if (n < 4) select(u, L.read(o, u.poses).channels[n]?.origin ?? n);
        break;
      case "starHelp":
        u.explain = !u.explain;
        break;
      case "starCancel":
        u.ask = false;
        break;
      case "starTurn": {
        u.ask = false;
        u.turn = (u.turn + 1) % 4;
        const p = u.poses[i];
        if (p < 0) break;
        const rotated = L.move(o, u.poses, i, p % 25, u.turn);
        if (rotated) place(rotated);
        else say("原地转不开，选择新的落点");
        break;
      }
      case "starCell": {
        const other = L.read(o, u.poses).board[n];
        if (other === L.count) {
          say("中央灯芯不能覆盖，请接到旁边的格子");
          break;
        }
        if (valid(other) && other !== i) {
          select(u, other);
          break;
        }
        if (!o.ranks[i]) {
          say("先在护符匣锻造这件护符");
          break;
        }
        const move = L.move(o, u.poses, i, n, u.turn);
        if (!move) blocked(u.turn);
        else place(move);
        break;
      }
      case "starDrop": {
        const drag = u.drag;
        u.drag = null;
        if (!drag || !valid(drag.i)) break;
        i = drag.i;
        const proposal = L.move(o, u.poses, i, n, drag.turn);
        if (!proposal) {
          blocked(drag.turn);
          break;
        }
        select(u, i);
        u.turn = drag.turn;
        place(proposal);
        break;
      }
      case "starOut":
        if (edit(u, L.move(o, u.poses, i, -1))) say(L.pieces[i].name + " · 已取下", 1350);
        break;
      case "starEmpty":
        if (edit(u, L.blank())) say("已清空试排", 1350);
        break;
      case "starTrial":
        if (edit(u, L.cross())) say("四方阵 · 已接通四处印座", 1580);
        select(u, i < 4 ? i : 0);
        break;
      case "starUndo":
        if (u.history.length) {
          u.poses = u.history.pop();
          select(u, u.piece);
          say("已撤销上一步", 1350);
        }
        break;
      case "starQuote":
        u.ask = !!L.price(g.s, i)?.afford && g.town;
        break;
      case "starForge":
        if (!u.ask || n !== i || !L.refine(g, n, expected)) break;
        u.ask = false;
        chime();
        say(L.pieces[n].name + " · " + (expected ? "升阶完成" : "锻造完成"));
        return true;
      case "starSet":
        if (L.apply(g, u.poses)) {
          u.history.length = 0;
          u.ask = false;
          chime();
          say("星痕盘已装备");
          return true;
        }
        break;
    }
    return false;
  }
  function wire(root, g, u, dispatch) {
    const grid = root.querySelector(".star-grid"),
      o = g.s.lattice;
    const old = () => {
      for (const p of grid.querySelectorAll("[data-ghost]")) delete p.dataset.ghost;
    };
    function ghost(button) {
      old();
      if (!button) return;
      const cell = Number(button.dataset.cell);
      const { i, turn } = u.drag || { i: u.piece, turn: u.turn };
      if (!valid(i) || !o.ranks[i]) return;
      if (!u.drag && button.dataset.tile && +button.dataset.tile !== i) return;
      const next = L.move(o, u.poses, i, cell, turn);
      if (L.same(next, u.poses)) return;
      grid.style.setProperty("--ghost", tint(i));
      for (const j of L.cells(i, 25 * turn + cell)) {
        if (j < 0) continue;
        grid.children[j].dataset.ghost = next ? "yes" : "no";
      }
    }
    grid.onpointerover = (e) => ghost(e.target.closest("[data-cell]"));
    grid.onpointerleave = old;
    grid.onfocusin = (e) => {
      if (e.target.matches(":focus-visible")) ghost(e.target.closest("[data-cell]"));
    };
    grid.onfocusout = old;
    root.oncontextmenu = (e) => {
      if (!e.target.closest(".star-face,.charm-shelf")) return;
      e.preventDefault();
      const item = e.target.closest("[data-tile]");
      const i = item ? Number(item.dataset.tile) : u.piece;
      if (i !== u.piece) select(u, i);
      dispatch("starTurn");
    };
    root.ondragstart = (e) => {
      const el = e.target.closest('[data-tile][draggable="true"]');
      if (!el) {
        e.preventDefault();
        return;
      }
      const i = Number(el.dataset.tile);
      const turn =
        i === u.piece ? u.turn : u.poses[i] >= 0 ? Math.floor(u.poses[i] / 25) : [2, 3, 0, 1][i % 4];
      u.drag = { i, turn };
      e.dataTransfer.setData("text/plain", String(i));
      e.dataTransfer.effectAllowed = "move";
    };
    root.ondragend = () => {
      u.drag = null;
      old();
    };
    grid.ondragover = (e) => {
      if (!u.drag) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      ghost(e.target.closest("[data-cell]"));
    };
    grid.ondragleave = (e) => {
      if (!grid.contains(e.relatedTarget)) old();
    };
    grid.ondrop = (e) => {
      e.preventDefault();
      const p = e.target.closest("[data-cell]");
      if (!u.drag || !p) return;
      dispatch("starDrop:" + p.dataset.cell);
    };
  }
  function panel(g, u, nav, { title, btn, dispatch }) {
    const o = g.s.lattice;
    if (!L.grid(o.ranks, u.poses)) Object.assign(u, state(g.s));
    const r = L.read(o, u.poses),
      dirty = !L.same(u.poses, o.poses);
    const count = r.channels.filter(Boolean).length;
    const main = g.town ? (dirty ? "应用布局" : "已装备") : "回城后装备";
    title(
      "星痕盘",
      `<div class="armory starmap">
      <div class="tabs gear-nav">${nav}</div>
      <div class="star-tables">${tray(g, u, r, btn)}${field(u, r)}${manual(u, r, btn)}</div>
      <div class="star-tools">
        <div class="star-row">${btn("starTurn", "旋转 R", "", !o.ranks[u.piece])}${btn("starOut", "取下", "", u.poses[u.piece] < 0)}${btn("starUndo", "撤销", "", !u.history.length)}</div>
        <div class="star-count"><b>${dirty ? "试排" : "穿戴中"}</b>　接通 ${r.powered} 件　${r.dormant ? `<em>断路 ${r.dormant} 件</em>` : "印座 " + count + " / 4"}</div>
        <div class="star-row">${btn("starEmpty", "清空", "", !r.powered && !r.dormant)}${btn("starTrial", "四方阵", "", L.same(u.poses, L.cross()))}${btn("starSet", main, "primary", !g.town || !dirty)}</div>
      </div>
      <small class="star-foot">点击或拖动护符到盘面　·　右键旋转　·　合上背包前记得应用布局　·　升阶立即生效</small>
    </div>`,
      true,
    );
    wire(document.querySelector(".starmap"), g, u, dispatch);
  }
  return { panel, state, act };
})();
