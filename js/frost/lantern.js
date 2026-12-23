"use strict";
// The chart, journal and specimen viewer share a single district index.
// None of the specimens advances combat or consumes the campaign RNG.
const FrostLantern = (() => {
  const D = FrostDelve,
    H = FrostHollows,
    C = FrostCatacomb,
    E = FrostEngram;
  const tabs = ["下行航图", "守卫图录", "旧港手记", "拓印工坊"];
  const roman = ["I", "II", "III"];
  const short = ["税街", "泵站", "灯堂"];
  const ink = ["#91ead3", "#ffb778", "#a7ccff"];
  const state = () => ({
    tab: 0,
    floor: 0,
    rank: 1,
    hard: 0,
    role: 3,
    move: 0,
    fury: false,
    page: 0,
    station: -1,
    gear: null,
  });
  const mark = (d, i) => !!(d.lore & (1 << i));
  const count = (bits, n = 3) =>
    Array.from({ length: n }, (_, i) => (bits >> i) & 1).reduce((a, b) => a + b, 0);
  const wax = `<svg viewBox="0 0 40 40" aria-hidden="true" class="ln-wax"><path fill="#0d3032" stroke="#dcc587" stroke-width="1.6" d="M20 2L33 13 29 31 20 38 11 31 7 13Z M8 14H32M11 29H29 M17 13L18 30M23 13L22 30"/><path fill="currentColor" d="M19 8Q22 17 16 21Q12 22 18 28Q9 25 12 20L17 14ZM21 13Q31 24 22 28Q26 20 21 20Q17 25 19 29Q13 25 18 20Z"/></svg>`;
  const badge = (
    i,
  ) => `<svg class="ln-orb" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.85">
    <circle cx="32" cy="32" r="29.5" stroke-opacity=".55"/><path d="M32 1l2.9 4.8L32 10l-2.9-4.2Z M4 32H9M55 32H60M32 54V62"/>
    <path d="${
      [
        "M32 12V47M24 48H40M17 21L32 17L47 21M17 21L10 36H24ZM47 21L40 36H54ZM11 36Q17 44 23 36M41 36Q47 44 53 36M28 19L32 15L36 19L32 23Z",
        "M22 13V20L16 24L10 22L8 30L14 33V40L10 45L16 50L22 46L29 49L30 54H35L36 49L43 46L49 50L54 45L50 40V33L56 30L54 22L48 24L42 20V13 M33 12C33 24 13 28 23 41C30 50 48 44 43 31Q39 23 33 12ZM32 32Q24 45 34 41L37 38Z",
        "M32 12L36 26L52 32L36 38L32 52L28 38L12 32L28 26ZM20 21L13 15L17 29M44 21L51 15L47 29M20 43L13 49L17 35M44 43L51 49L47 35M32 27L35 32L32 37L29 32Z",
      ][i]
    }"/></svg>`;
  const face = (i) =>
    `<canvas data-boss="${i}" data-hollow="yes" width="436" height="380" aria-hidden="true"></canvas>`;
  function open(g, u, tab = 0, origin = -1) {
    const d = g.s.delve;
    const floor =
      g.delve?.floor ?? (origin >= 0 && origin < 3 ? origin : [2, 1, 0].find((i) => D.peak(g.s, i) > 0));
    Object.assign(u, state(), {
      floor,
      tab,
      role: g.delve ? ((g.lock || g.sight || g.nearest(g.h))?.hollow ?? floor + 3) : floor + 3,
      rank: g.delve?.rank || Math.max(1, D.peak(g.s, floor)),
      hard: g.delve?.hard || 0,
      page: [8, 7, 6, 5, 4, 3, 2, 1, 0].find((i) => mark(d, i)) ?? floor * 3,
    });
    u.move = H.atlas[u.role][0];
  }
  function heading(g, u, btn) {
    const d = g.s.delve;
    return `<div class="ln-head"><div class="ln-nav">${tabs.map((text, i) => (!g.town && (i === 0 || i === 3) ? "" : btn("lnTab:" + i, text, u.tab === i ? "chosen" : ""))).join("")}</div>
      <div class="ln-account">${wax}灯髓 <b>${d.wax}</b><i></i> 拓印 <b>${E.known(g.s)}<span> / ${d.prints.length}</span></b></div></div>`;
  }
  function chart(g, u, btn) {
    const { floor: i, hard, rank } = u,
      d = g.s.delve;
    const peak = D.peak(g.s, i),
      locked = !peak;
    const price = 3 + i + rank + count(hard) * 2;
    const foe = i + 3;
    const [name, gate, text] = D.regions[i];
    const can = D.canEnter(g.s, i, rank, hard);
    return `<div class="ln-chart">
      <div class="ln-west">
        <div class="ln-paint">
          <svg class="ln-waterway" viewBox="0 0 800 440" preserveAspectRatio="none" aria-hidden="true">
            <path d="M104 263C196 316 247 184 348 178S502 224 556 171S646 92 684 87" stroke="#0d171b" stroke-width="3.8" opacity=".74"/>
            <path d="M104 263C196 316 247 184 348 178S502 224 556 171S646 92 684 87" stroke="#ffda95" stroke-width="1.65" stroke-dasharray="1 6" stroke-linecap="round"/>
          </svg>
          ${D.regions.map(([name], j) => btn("lnFloor:" + j, badge(j) + `<span>${name}</span>`, "ln-pin loc-" + j + (i === j ? " here" : "") + (!D.peak(g.s, j) ? " barred" : ""))).join("")}
          <div class="ln-prose"><span>地层　${roman[i]}　 /　 ${gate}</span><h2>${name}</h2><p>${text}</p></div>
        </div>
        <div class="ln-regions">${D.regions.map(([name], j) => btn("lnFloor:" + j, `<span>${roman[j]}</span><strong>${name}<small>${!D.peak(g.s, j) ? "通过" + short[j - 1] + "解锁" : d.best[j] ? `已清 ${d.victories[j]} 次　最高 ${d.best[j]} 阶` : "可进入　·　首次下行"}</small></strong>`, (i === j ? "chosen" : "") + (!D.peak(g.s, j) ? " barred" : ""))).join("")}</div>
        <div class="ln-notes"><span><kbd>M</kbd> 地图寻路</span><span><kbd data-keycap="9">Z</kbd> 操作机关</span><span><kbd>F2</kbd> 追随</span><span><kbd>T</kbd> 撤离</span></div>
      </div>
      <aside class="ln-plan">
        <div class="ln-sentinel">${btn("lnGuard:" + foe, face(foe) + `<span><small>守关者</small><b>${H.names[foe]}</b><em>查看招式　›</em></span>`)}</div>
        <div class="ln-rank"><b>挑战强度</b>${btn("lnRank:-1", "−", "", rank <= 1)}<span>第 ${rank} 阶</span>${btn("lnRank:1", "＋", "", rank >= peak)}</div>
        <div class="ln-vowtitle"><b>附加誓约</b><span>${d.best[0] ? "每条　灯髓 +2" : "首通税街解锁"}</span></div>
        <div class="ln-vows">${D.vows.map(([name, effect], j) => btn("lnVow:" + j, `<i></i><b>${name}</b><span>${effect}</span>`, hard & (1 << j) ? "sworn" : "", !d.best[0] || locked)).join("")}</div>
        <div class="ln-pay"><p>${wax}深庭战利品 <b>灯髓 × ${price}</b></p><small>双闸开启后挑战首领。税库另藏${hard || rank >= 3 ? "传说" : "稀有"}套装。</small></div>
        ${btn("lnStart", locked ? "先通过" + short[i - 1] : "提灯下行　 ›", "ln-enter primary", !can)}
      </aside>
    </div>`;
  }
  function pages(g, u, btn) {
    const d = g.s.delve;
    const floor = Math.floor(u.page / 3),
      nth = u.page % 3,
      read = mark(d, u.page);
    const countRead = count(d.lore, 9),
      text = D.stories[floor];
    return `<div class="ln-ledger"><section aria-label="手记目录" data-scroll>
       ${D.regions
         .map(
           ([name], i) =>
             `<h3>${roman[i]}　${name}</h3>${[0, 1, 2]
               .map((j) => {
                 const n = 3 * i + j,
                   seen = mark(d, n);
                 return btn(
                   "lnPage:" + n,
                   `<span>0${n + 1}</span>${seen ? D.stories[i][j * 2] : ["佚失的卷页", "被囚者的证词", "守关者的遗物"][j]}<i>${seen ? "✧" : "◇"}</i>`,
                   (seen ? "" : "barred") + (n === u.page ? " chosen" : ""),
                 );
               })
               .join("")}`,
         )
         .join("")}
    </section>
    <article><span>旧港手记　 ·　 收录 ${countRead}  /  9</span>${badge(floor)}<h2>${read ? text[nth * 2] : "尚未寻回"}</h2>
      <p>${read ? text[nth * 2 + 1] : "前往" + D.regions[floor][0] + "，" + ["寻找烛光照亮的书桌，拾取手记。", "击败囚车旁的守卫，打开枷锁。", "攻入深庭，击败" + H.names[3 + floor] + "。"][nth]}</p>
      <div>${read ? D.regions[floor][1] + "　·　" + ["现场拾取", "解救水手", "守关者遗物"][nth] : "线索　·　" + D.regions[floor][1]}</div>
      <footer>已救出 ${d.rescues} 位水手 <i></i> 已完成拓印 ${d.etched} 次</footer></article></div>`;
  }
  const lore = [
    "系在手腕上的铜钩原本用来拖拽沉船。潜夫信不过绳索，只用铁链。",
    "她提着一盏没人敢点的灯。每到涨潮，修道院里就有三扇窗亮起来。",
    "从空船的龙骨里钻出来。听见六足敲击地面时，躲开它面前的直道。",
    "旧港淹没之后，司库还在拱桥上收税。账本的铁封皮被打成了一把镰刀。",
    "赤铜炉主把整座泵站扛在背上。第二声炉鸣过后，两侧的副管也将打开。",
    "她替每一艘没有回港的船守夜。破损的花窗成了她的六片翼。",
  ];
  const read = [
    "离开直线，或迎着铁钩架挡。柱子能截住钩链。",
    "三枚磷火呈扇形散开。躲到掩体后，或分别架挡。",
    "让它对准身后的石柱，前足离地时横闪。撞晕后反击。",
    "横镰沿圆弧扫过。迎刃架挡，或绕到柱后让它卡住。",
    "第一声锤响前离开印记。狂暴后落锤范围会扩大。",
    "烫印锁定旧位置。看清落点，横移避开连印。",
    "冲击集中在炉主身边，后撤到外圈。",
    "熔流沿铜管直线喷射。站在射线之间，狂暴后留意两根副管。",
    "引炉主冲向硬墙，等它失衡再贴近。狂暴后避开冲锋路径上残留的灼痕。",
    "散射磷羽。别在扇形中央后退，横移或绕到柱后。",
    "羽冠收拢时贴身，黑潮只会打到圆环里的目标。",
    "三道光束锁定方向后，移到间隙再回身。",
    "潮隙在落点周围打开，避开中心与外围的亮斑。",
  ];
  function specimen(u) {
    return H.unit(
      { floor: u.role >= 3 ? u.role - 3 : u.floor, rank: u.rank, hard: u.hard },
      { x: 0, z: 0, id: -1 },
      u.role,
      0,
      0,
      0,
    );
  }
  const studyFloor = { tiles: new Uint8Array(C.tiles).fill(1), blocks: new Uint8Array(C.tiles) };
  function strike(u, actor = specimen(u)) {
    actor.phase = u.fury ? 1 : 0;
    const distance = [4.31, 5.19, 4.62, 2.917, 4.73, 4.27, 3.12, 5.31, 5.28, 6.42, 5.73, 6.37, 4.9][u.move];
    return H.telegraph({ h: { x: 0, z: distance }, delve: { map: studyFloor } }, actor, u.move);
  }
  // Diagram and rehearsal query the combat telegraph, including phase
  // changes. Along the long axis of the chart, +z points to the right.
  function diagram(u) {
    const attack = strike(u),
      id = u.move;
    const { marks, flights } = attack,
      m = marks[0];
    const span = [
      [-2, -4.1, 13, 8.2],
      [-2, -6, 14, 12],
      [-2, -4, 12, 8],
      [-5, -5, 11, 10],
      [-2, -5, 12, 10],
      [-2, -10, 15, 20],
      [-6, -6, 14, 12],
      [-12, -12, 24, 24],
      [-2, -5, 14, 10],
      [-2, -15, 19, 30],
      [-16, -16, 32, 32],
      [-2, -9, 19, 18],
      [-4, -10, 18, 20],
    ][id];
    const size = span[3] / 16;
    const point = [
      [3.3, -2.15],
      [4.12, -3.68],
      [4, -2.56],
      [-2, -1.92],
      [4.621, -4.532],
      [0.43, -4.127],
      [4.98, -3.45],
      [5.53, -2.516],
      [3.5, -3.55],
      [-0.64, -6.597],
      [1.206, -1.411],
      [8.17, -2.17],
      [8.577, -2.32],
    ][id];
    const direction = Math.PI * 0.5;
    const safe = !marks.some((q) => H.covers(q, { x: point[1], z: point[0] }));
    const hit = marks
      .map((q) => {
        const { x, z, r, angle: a } = q;
        if (q.shape === "ring")
          return `<path fill-rule="evenodd" d="M${z - r} ${x}a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0Z ${q.inner ? `M${z - q.inner} ${x}a${q.inner} ${q.inner} 0 1 0 ${2 * q.inner} 0 a${q.inner} ${q.inner} 0 1 0 ${-2 * q.inner} 0Z` : ""}"/>`;
        if (q.shape === "ray")
          return `<rect x="0" y="${-r}" width="${q.length}" height="${2 * r}" transform="translate(${z} ${x})rotate(${(90 * a) / direction})"/>`;
        const half = q.span,
          arc = q.extent ?? half * 2;
        return `<path d="M0 0 L${r * Math.cos(a - half)} ${r * Math.sin(a - half)} A ${r} ${r} 0 ${arc > Math.PI ? 1 : 0} 1 ${r * Math.cos(a - half + arc)} ${r * Math.sin(a - half + arc)}Z"/>`;
      })
      .join("");
    const flight = flights
      .map(
        (q) =>
          `<path d="M0 0 L${Math.cos(q.angle) * m.r} ${Math.sin(q.angle) * m.r}" stroke="#ffe19a" stroke-width="${size * 0.17}"/>`,
      )
      .join("");
    const n = (v) => v.toFixed(1);
    const range =
      m.shape === "ray"
        ? `长 ${n(m.length)} 米 · 宽 ${n(m.r * 2)} 米`
        : m.shape === "ring"
          ? m.inner
            ? `内圈 ${n(m.inner)} 米内安全`
            : `半径 ${n(m.r)} 米${marks.length > 1 ? " × " + marks.length : ""}`
          : `半径 ${n(m.r)} 米 · ${Math.round((360 * m.span) / Math.PI)}°`;
    return `<div class="ln-study"><svg viewBox="${span.join(" ")}" aria-label="红区为危险范围，金色菱形为敌人，绿色圆点为可站位置"><g stroke="#f99c69" stroke-width="${size * 0.123}" fill="#df533958">${hit}</g>${flight}
       <path d="M-1 0L0 -1L1 0L0 1Z" transform="scale(${size})" fill="#ffdb88" stroke="#4c2014" stroke-width=".21"/>
       <circle data-clear="${safe}" visibility="${safe ? "visible" : "hidden"}" cx="${point[0]}" cy="${point[1]}" r="${size * 0.69}" fill="#65efc1" stroke="#d2fff1" stroke-width="${size * 0.16}"/></svg>
       <div><b>${range}</b><small><i></i>敌人　<i></i>危险区　<i></i>可站位</small></div>
       </div>`;
  }
  function guards(g, u, { btn, detailTools }) {
    const i = u.role,
      foe = specimen(u);
    const key = u.move;
    const part = i >= 3 ? "深庭守关者" : "街巷守军";
    const label = i >= 3 ? short[i - 3] : short[u.floor];
    const chapter = i >= 3 ? i - 3 : u.floor;
    return `<div class="ln-folio">
       <div class="ln-list">${H.names.map((name, j) => btn("lnGuard:" + j, `<i>0${j + 1}</i>${name}`, i === j ? "chosen" : "")).join("")}</div>
       <div class="display-case ln-show">
         <div class="showpiece"><canvas id="mannequin" width="791" height="719" tabindex="0" aria-label="${H.names[i]}　拖动旋转，滚轮缩放"></canvas>${detailTools}
           <div class="ln-turn">${btn("lnTurn:-1", "↶")}<span>拖动旋转　滚轮缩放</span>${btn("lnTurn:1", "↷")}</div>
         </div>
         <div class="ln-enemy" data-scroll>
           <header>${badge(chapter)}<div><span>${part}　/　${label}</span><h2>${H.names[i]}</h2></div></header>
           <p>${lore[i]}</p>
           <div class="ln-data"><span>生命 <b>${foe.max}</b></span><span>步速 <b>${H.stats[i][1].toFixed(2)}</b> 米/秒</span><span>强度 <b>${u.rank}</b> 阶</span></div>
           <div class="ln-moves">${Array.from(new Set(H.atlas[i]))
             .map((j) => btn("lnMove:" + j, H.titles[j], j === key ? "chosen" : ""))
             .join("")}</div>
           <div class="ln-answer"><span>${H.titles[key]}${u.fury ? " · 狂暴" : ""}　 ·　 起手 ${strike(u).max.toFixed(2)} 秒</span><p>${read[key]}</p></div>
           <div class="ln-plate">${diagram(u)}${i > 2 ? btn("lnFury", u.fury ? "查看常态" : "查看狂暴", u.fury ? "chosen" : "") : ""}</div>
           <div class="ln-actions">${btn("lnPlay:0", "演示招式", "primary")}${btn("lnPlay:1", "左侧受击")}${btn("lnPlay:2", "右侧破甲")}${btn("lnPlay:3", "倒地")}</div>
           <small>演示放慢了动作。战斗中，狂暴会缩短起手时间。</small>
         </div>
       </div>
    </div>`;
  }
  function replay(view, u, n) {
    const rig = view.inspection;
    if (!rig) return;
    const subject = specimen(u);
    if (!n) {
      const q = strike(u, subject);
      const hold = subject.kind === 2 ? 0.63 : 0.417;
      const length = q.max + hold;
      rig.replay((t) => {
        const age = t * length,
          wind = age < q.max;
        q.t = Math.max(0, q.max - age);
        q.progress = Frost.clamp((age - q.max) / 0.429, 0, 1);
        return {
          ...subject,
          order: wind ? q : null,
          last: wind ? null : q,
          recover: wind ? 0 : length - age,
        };
      }, length * 1.546);
      return;
    }
    const sign = n === 1 ? -1 : 1;
    rig.replay(
      (t) => {
        // Keep the grounded pose in the gallery. The last part of
        // combat death would sink the model below its display plinth.
        const fall = n === 3 ? Frost.clamp((t - 0.099) * 0.94, 0, 0.693) : 0;
        const struck = t > 0.11 && t < 0.954;
        const reaction = struck
          ? {
              life: 0.954 - t,
              span: 0.844,
              hit: {
                force: n === 1 ? 0.913 : 1.397,
                side: sign * 0.807,
                forward: -0.631,
                yaw: sign * 0.751,
                school: 0,
              },
            }
          : null;
        return {
          ...subject,
          fall,
          reaction,
          dents: n === 2 && t > 0.126 && t < 0.969 ? 2 : 0,
          firstBreak: sign,
          staggered: n === 2 && struck ? Math.max(0, 0.751 - t) : 0,
          breach: n === 2 && struck ? 1 : 0,
          flash: struck ? Math.max(0, 0.238 - t) : 0,
        };
      },
      n === 3 ? 1.617 : 1.273,
    );
  }
  function panel(g, v, u, tools) {
    const { title, btn } = tools;
    const body =
      u.tab === 0
        ? chart(g, u, btn)
        : u.tab === 1
          ? guards(g, u, tools)
          : u.tab === 2
            ? pages(g, u, btn)
            : FrostRubbings.panel(g, u, tools);
    const i = u.tab === 1 && u.role >= 3 ? u.role - 3 : u.tab === 2 ? Math.floor(u.page / 3) : u.floor;
    title(
      "灯下沉城",
      `<div class="ln-shell" style="--ln-tint:${ink[i]}">${heading(g, u, btn)}${body}</div>`,
      true,
    );
    if (u.tab === 1) v.preview(document.getElementById("mannequin"), { foe: specimen(u) });
  }
  function act(g, v, u, cmd, n, tools) {
    if (cmd === "lnStart") {
      if (D.camp(g, u.floor, u.rank, u.hard)) tools.changeScene();
      else tools.say("未达到下行条件");
      return;
    }
    if (cmd === "lnTab") {
      if ((!g.town && (n === 0 || n === 3)) || n < 0 || n > 3) return;
      u.tab = n;
      u.gear = null;
      if (n === 1) u.move = H.atlas[u.role][0];
    }
    if (cmd === "lnFloor" && D.regions[n]) {
      u.floor = n;
      u.role = n + 3;
      u.fury = false;
      u.rank = Math.max(1, D.peak(g.s, n));
    }
    if (cmd === "lnRank") u.rank = Frost.clamp(u.rank + n, 1, Math.max(1, D.peak(g.s, u.floor)));
    if (cmd === "lnVow" && g.s.delve.best[0] && D.vows[n]) u.hard ^= 1 << n;
    if (cmd === "lnGuard" && H.names[n]) {
      u.tab = 1;
      u.role = n;
      u.fury = false;
      u.move = H.atlas[n][0];
    }
    if (cmd === "lnFury" && u.role >= 3) u.fury = !u.fury;
    if (cmd === "lnMove" && H.atlas[u.role].includes(n)) u.move = n;
    if (cmd === "lnPlay") return replay(v, u, n);
    if (cmd === "lnTurn") return v.inspection?.turn(n * 0.619);
    if (cmd === "lnPage" && n >= 0 && n <= 8) u.page = n;
    tools.refreshLedger(!["lnRank", "lnVow", "lnPage", "lnMove"].includes(cmd));
  }
  return { state, open, heading, face, wax, badge, count, panel, act, ink, short, roman };
})();
