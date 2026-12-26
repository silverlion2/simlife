"use strict";
// The mirror is an optional duel. The model owns eligibility, rewards,
// aim points and clocks. A visit to the cabinet only changes a preview.
const FrostPrismUI = (() => {
  const R = typeof module !== "undefined" ? require("./prism") : FrostPrism;
  const F = typeof module !== "undefined" ? require("./facets") : FrostFacets;
  const K = typeof module !== "undefined" ? require("./kindling") : FrostKindling;
  const C = typeof module !== "undefined" ? require("./model") : Frost;
  const { min, max, PI } = Math;
  const hues = ["#82f2c4", "#ffb16e", "#a0dcff", "#efd781"];
  const digits = ["一", "二", "三"];
  const state = () => ({ rank: 1, look: 1, worn: false });
  const seconds = (t) => (max(0, Math.ceil(t * 10 - 1e-8)) / 10).toFixed(1);
  const clock = (ms) => Math.floor(ms / 60000) + ":" + ((ms % 60000) / 1000).toFixed(3).padStart(6, "0");
  const labels = [
    "引灯后，倒影会转向背灯人。",
    "每第二道未收住的倒影都会回扫。",
    "每道漏过船灯的倒影都会回扫。",
  ];
  function requirement(s, n) {
    const found = s.kindling.best;
    if (!R.on(s)) return "先在「循灯」中取回" + K.names[found.findIndex((v) => !v)] + "。";
    if (n > 1) {
      if (!s.prism.wins[0]) return "先在镜湖击败背灯人。";
      if (!s.saga.ending) return "完成归航之路，在码头迎回船队。";
    }
    if (n > 2) {
      if (!s.prism.wins[1]) return "先在折月击败背灯人。";
      if (!s.canto.wins[0]) return "在雾尽长歌中解救引航者。";
    }
    return "";
  }
  function open(s, u, which = -1) {
    const done = s.prism.wins;
    const next = R.tiers.findIndex((_, i) => R.can(s, i + 1) && !done[i]);
    const choice = next < 0 ? max(1, done.filter(Boolean).length) : next + 1;
    const rank = (u.rank = which >= 1 && which <= 3 ? which : choice);
    u.look = which === 4 ? 4 : which > 0 ? rank : s.prism.mantle || rank;
    u.worn = false;
  }
  // Tangled bronze, stamped copper and faceted crystal use distinct
  // outlines as well as color. They recur on the floor in combat.
  const symbols = [
    "M0 10V-1 M-7 7L0-2 7 7 M0 1L-6-2-9-7 M-5-2L-5-9 M0 1L6-2 9-7 M5-2L5-9",
    "M-8 1A8 8 0 1 1 8 1A8 8 0 1 1-8 1 M0-10V-4 M-9 5L-4 3M9 5L4 3 M0-5L4 1 0 7-4 1Z",
    "M0-10V10 M-9-5L9 5 M-9 5L9-5 M-3-8L0-5 3-8 M-3 8L0 5 3 8 M-8 0L-5-3-5-7 M8 0L5 3 5 7 M8 0L5-3 5-7 M-8 0L-5 3-5 7",
    "M-9 7L-10-5-4 1 0-9 4 1 10-5 9 7Z M-8 4H8 M0-2V4",
  ];
  const sigil = (i) =>
    `<svg aria-hidden="true" viewBox="-12 -12 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" style="color:${hues[i]}"><path d="${symbols[i]}"/></svg>`;
  function ships(s) {
    return K.names
      .map((n, i) => {
        const v = s.kindling.best[i];
        return `<span data-lit="${!!v}" title="${C.zones[i].name}　${v ? "已取回" : "循灯通关可取回"}">${sigil(i)}${n}<i>${v ? "已取回" : "未取回"}</i></span>`;
      })
      .join("");
  }
  function chapter(s, u, j) {
    const rank = j + 1,
      n = s.prism.wins[j],
      r = s.prism.best[j];
    let record = n
      ? "最快 " + clock(r) + "　" + (s.prism.perfect[j] ? "三灯齐明" : n + " 胜")
      : !R.on(s)
        ? "集齐三灯后开启"
        : requirement(s, rank) || "首胜可得" + R.ornaments[rank];
    return `<button class="prism-stair" data-act="glassRank:${rank}" aria-pressed="${u.rank === rank}"
      style="--trim:${hues[j]};--cut:${j * 50}%">
    <span>第${digits[j]}阶　<b>${R.tiers[j]}</b></span>
    <span>${labels[j]}</span>
    <strong>${record}</strong>
   </button>`;
  }
  function page(g, view, u, { btn, title, detailTools, preview }) {
    const s = g.s,
      p = s.prism,
      l = u.look,
      rank = u.rank,
      q = R.timing[rank - 1],
      unlocked = R.wears(p, l);
    const current = p.mantle === l;
    const info = current ? "已佩戴" : !unlocked ? "尚未获得" : "已获得";
    const gates = !R.on(s);
    const options = [1, 2, 3, 4]
      .map(
        (i) =>
          `<button data-act="glassLook:${i}" aria-pressed="${i === l}" class="prism-design" style="--trim:${hues[i - 1]}">
       ${sigil(i - 1)}${R.ornaments[i]}<span>${i === p.mantle ? "佩戴中" : R.wears(p, i) ? "已获得" : "预览"}</span>
    </button>`,
      )
      .join("");
    const detail = l === 4 ? "三阶都要在一场内引亮三灯并获胜。" : "在" + R.tiers[l - 1] + "中击败背灯人。";
    const help = unlocked ? "挂饰装在后腰，保留原有装备属性。" : detail;
    const go = R.can(s, rank);
    const text = gates
      ? "主线选循灯，每关点亮两盏再击败首领。"
      : requirement(s, rank) || "倒影跟随 " + seconds(q.wait) + " 秒，锁定时站在灯内。";
    const top = `<div class="prism-case-top">
      <strong>${R.ornaments[l]}</strong><span>${info}</span>
    </div>`;
    const tool = `<div class="prism-case-buttons">
     ${btn("glassBack", u.worn ? "单看挂饰" : "上身试戴")}
     ${btn("glassWear:" + (current ? 0 : l), current ? "取下挂饰" : unlocked ? "佩戴挂饰" : "未解锁", unlocked ? "primary" : "", !unlocked)}
    </div>`;
    const action = go
      ? btn("glassEnter:" + rank, "进入" + R.tiers[rank - 1] + "　›", "primary")
      : gates
        ? btn("glassRoute", "循灯寻回船灯", "primary")
        : btn("glassBook", "查看旅程");
    const angle = view.inspection?.prism ? view.inspection.angle() : undefined;
    title(
      R.title,
      `<section class="display-case prism-cabinet" style="--tint:${hues[l - 1]}">
    <article class="showpiece">
     ${detailTools}${top}
     <canvas id="glassPiece" tabindex="0" width="899" height="785" aria-label="${R.ornaments[l]}模型，拖动旋转，滚轮缩放"></canvas>
     <div class="prism-loops">
       <div class="prism-picks" role="group" aria-label="挂饰预览">${options}</div>
       <span>${help}</span>
       ${tool}
     </div>
    </article>
    <article class="prism-ledger">
     <div class="prism-lights">${ships(s)}</div>
     <div class="prism-stack">${R.tiers.map((_, i) => chapter(s, u, i)).join("")}</div>
     <div class="prism-plan" aria-live="polite">
       <strong>${text}</strong>
       <span>${go ? "击中对手会留下倒影。获胜得魂核 ×" + rank * 3 + "，每盏再加一枚。" : "取回的船灯会挂在霜港秘境之门上。"}</span>
     </div>
     <div class="prism-order">${btn("gates", "秘境之门")}${action}</div>
    </article>
   </section>`,
      true,
    );
    const canvas = document.querySelector("#glassPiece");
    preview(view, canvas, l, angle, u.worn);
    if (view.inspection) view.inspection.prism = true;
  }

  const xy = (p) => `${p.x.toFixed(3)} ${p.z.toFixed(3)}`;
  const center = (p) => `cx="${p.x}" cy="${p.z}"`;
  function footprint(a, color) {
    if (!a) return "";
    const { x, z, form, r, reach, half, angle } = a;
    if (form === "line") {
      return `<path d="M${xy(a)}L${xy(F.polar(a, angle, reach))}" stroke="${color}" stroke-width="${2 * r}" stroke-linecap="round" opacity=".57"/>`;
    }
    if (form === "fan") {
      return `<path d="M${x} ${z} L${xy(F.polar(a, angle - half, reach))} A${reach} ${reach} 0 ${half > PI ? 1 : 0} 0 ${xy(F.polar(a, angle + half, reach))}Z" stroke="${color}" stroke-width="${2 * r}" fill="${color}" fill-opacity=".34" stroke-linejoin="round"/>`;
    }
    return `<circle ${center(a)} r="${reach}" fill="${color}" stroke="${color}" stroke-width="${r ? 2 * r : 0.1}" fill-opacity="${form === "ring" ? 0 : 0.27}"/>`;
  }
  function bearing(view) {
    const e = view.camera?.matrixWorld?.elements;
    return e ? -Math.atan2(e[2], e[0]) : 0;
  }
  // Align screen right and the camera tangent even when the player has
  // rotated the combat view. North is not assumed to be the top of the map.
  function diagram(g, view) {
    const p = g.prism,
      spin = (bearing(view) * 180) / PI,
      c = p.copy;
    const buttons = p.stations.map((a, i) => {
      const shade = a.used ? "#fae0a1" : hues[i];
      return `<g transform="translate(${xy(a)}) rotate(${-spin})" stroke="${shade}" opacity="${a.used ? 0.68 : 1}">
       <circle r="${p.r}" fill="${shade}" fill-opacity=".12" stroke-width=".088" stroke-dasharray="${a.used ? ".18 .1" : "none"}"/>
       <path transform="scale(.097)" d="${symbols[i]}" fill="none" stroke-width="1.61" stroke-linecap="round"/>
       ${a.used ? '<path d="M.48 .91l.35 .34 .87-.84" stroke-width=".15" fill="none"/>' : ""}
     </g>`;
    });
    const tick = (a, color) => {
      if (!a?.shape || a.contact) return "";
      const q = R.progress(a);
      return footprint(a.shape, color) + (q > 0 && q < 1 ? footprint(F.edge(a.shape, q), "#ffeeb5") : "");
    };
    const h = g.h,
      e = p.owner;
    const point = F.polar(h, h.angle, 0.98);
    return `<svg class="prism-chart" viewBox="-11 -11 22 22" aria-label="镜厅俯瞰。金色箭头是你，红菱形是背灯人，白圈是倒影。" role="img">
    <defs><clipPath id="glassRim"><circle r="${R.radius}"/></clipPath></defs>
    <g transform="rotate(${spin})" fill="none" stroke-width=".055">
      <path d="M-.32-10.19L0-10.971 .32-10.19Z" fill="#fff0c2"/>
      <g transform="translate(0 -9.27) rotate(${-spin})">
        <text x="0" y="0" fill="#efcc8d" font-size=".92" text-anchor="middle">北</text>
      </g>
      <circle r="10.44" stroke="#dfbd88" stroke-dasharray=".34 .21"/>
      <circle r="10.17" stroke="#ae7b40" stroke-width=".128"/>
      <circle r="${R.radius}" stroke="#efdaaa" stroke-width=".09" fill="#0a151f" fill-opacity=".38"/>
      <circle r="7.16" stroke="#d6bc794e"/><circle r="4.48" stroke="#d6bc7991"/>
      <path d="M${p.stations.map(xy).join("L")} Z" stroke="#70b5c8" stroke-opacity=".4"/>
      ${buttons.join("")}
      <g clip-path="url(#glassRim)">
       ${tick(p.host, "#ff735e")}
       ${tick(c, c?.lit >= 0 ? "#79f1bc" : "#d289ff")}
       ${c ? `<circle ${center(c.mark)} r=".711" stroke="#f6f9ff" stroke-width=".133" stroke-dasharray=".212 .063"/>` : ""}
       ${
         c?.locked
           ? `<path d="M${xy(c.stand)}L${xy(c.mark)}" stroke="#fff2ef" stroke-dasharray=".16 .13" stroke-width=".08"/>
         <circle ${center(c.stand)} r=".36" fill="#cd92ff" stroke="white"/>`
           : ""
       }
      </g>
      <path transform="translate(${xy(e)})" d="M0-.61 .52 0 0 .61-.52 0Z" stroke="#ffe8b6" fill="#ff6759" stroke-width=".086"/>
      <circle ${center(h)} r="${F.foot}" fill="#ffda7a" stroke="#fff" stroke-width=".095"/>
      <path d="M${xy(F.polar(h, h.angle - 0.681, 0.61))}L${xy(point)}L${xy(F.polar(h, h.angle + 0.681, 0.61))}" stroke="#ffdf84" stroke-width=".151"/>
    </g>
   </svg>`;
  }
  function mini(canvas, g) {
    const c = canvas.getContext("2d"),
      p = g.prism,
      enemy = p.owner,
      lead = p.copy;
    function circle(q, r, bg, stroke, width = 0.194) {
      c.beginPath();
      c.arc(q.x, q.z, r, 0, PI * 2);
      if (bg) {
        c.fillStyle = bg;
        c.fill();
      }
      if (stroke) {
        c.strokeStyle = stroke;
        c.lineWidth = width;
        c.stroke();
      }
    }
    function paint(o, ink) {
      if (!o?.shape || o.contact) return;
      const a = o.shape;
      c.fillStyle = ink;
      c.strokeStyle = ink;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(a.x, a.z);
      if (a.form === "line") {
        const end = F.polar(a, a.angle, a.reach);
        c.lineTo(end.x, end.z);
        c.lineWidth = a.r * 2;
        c.stroke();
      } else if (a.form === "fan") {
        const t = PI / 2 - a.angle;
        c.arc(a.x, a.z, a.reach, t - a.half, t + a.half);
        c.fill();
      } else circle(a, a.reach, ink, ink, 0.1);
    }
    c.save();
    c.fillStyle = ["#112b30", "#2d1824", "#102038"][p.level];
    c.fillRect(0, 0, 320, 320);
    c.translate(160, 160);
    c.scale(13.78, 13.78);
    const origin = { x: 0, z: 0 };
    circle(origin, 10.498, null, "#c49d58", 0.13);
    circle(origin, R.radius, "#08111fa8", "#eec77c", 0.168);
    circle(origin, 8.216, null, "#a0cfdf4d", 0.084);
    c.beginPath();
    for (const a of p.stations) c.lineTo(a.x, a.z);
    c.closePath();
    c.strokeStyle = "#b0ecff77";
    c.stroke();
    for (const a of p.stations) {
      const ink = hues[a.index];
      circle(a, p.r, a.used ? ink + "55" : "#0c1521", a.used ? "#f8eab5" : ink, 0.201);
      circle(a, 0.435, ink, "#111827", 0.226);
      if (a.used) {
        c.beginPath();
        c.moveTo(a.x - 0.68, a.z + 0.09);
        c.lineTo(a.x - 0.23, a.z + 0.61);
        c.lineTo(a.x + 0.873, a.z - 0.386);
        c.strokeStyle = "#ffefb2";
        c.lineWidth = 0.312;
        c.stroke();
      }
    }
    paint(p.host, "#f65346a6");
    paint(lead, lead?.lit >= 0 ? "#73fc9285" : "#d57cff9c");
    if (lead) {
      circle(lead.mark, 0.951, null, "#ffffff", 0.17);
      if (lead.stand) circle(lead.stand, 0.387, "#ddbfff", "#210b16");
    }
    c.translate(enemy.x, enemy.z);
    c.rotate(PI / 4);
    c.fillStyle = "#ff6b57";
    c.fillRect(-0.574, -0.574, 1.148, 1.148);
    c.strokeStyle = "#fff8dd";
    c.lineWidth = 0.12;
    c.strokeRect(-0.586, -0.586, 1.172, 1.172);
    c.rotate(-PI / 4);
    c.translate(g.h.x - enemy.x, g.h.z - enemy.z);
    c.rotate(-g.h.angle);
    c.beginPath();
    c.moveTo(-0.72, -0.842);
    c.lineTo(0, 1.074);
    c.lineTo(0.72, -0.842);
    c.lineTo(0, -0.47);
    c.closePath();
    c.lineWidth = 0.21;
    c.strokeStyle = "#100b0a";
    c.stroke();
    c.fillStyle = "#ffdc6c";
    c.fill();
    c.restore();
  }
  function instructions(g, view, { btn, title, hot }) {
    const p = g.prism,
      a = p.copy,
      station = R.nearest(p, g.h),
      c = R.cue(g);
    const orders = p.stations
      .map((light, i) => {
        const d = F.distance(g.h, light);
        const text = light.used ? "已引亮" : d <= p.r ? "圈内" : d.toFixed(1) + " 米";
        return `<button data-act="glassAim:${i}" ${light.used ? "disabled" : ""} class="${station === light ? "prism-near" : ""}">
      ${sigil(i)}${K.names[i]}<b>${text}</b></button>`;
      })
      .join("");
    const hint = !a
      ? p.ready > p.age
        ? "镜面重聚中"
        : "击中背灯人，记下一招"
      : !a.locked
        ? "倒影随身　" + seconds(a.wait - a.t) + " 秒"
        : a.lit >= 0
          ? "已收进" + K.names[a.lit]
          : "" + (a.returning ? "回扫" : "倒影") + "　" + a.sample.name;
    const prose =
      c && !c.clear
        ? (c.a === a ? "倒影" : p.host.name) + " 将在 " + seconds(c.eta) + " 秒内触及你。"
        : a?.locked
          ? "落点已定，可自由行动。"
          : "选择未亮的灯，合上地图即可动身。";
    const head = R.tiers[p.level] + "　·　" + p.returned + " / 3";
    title(
      R.title + " · " + head,
      `<div class="prism-guide">
    <section>${diagram(g, view)}
      <div class="prism-key"><b>▲ 你</b><b>◆ 背灯人</b><b>◎ 倒影</b></div>
    </section>
    <section class="prism-section">
      <strong>${hint}</strong>
      <p>${prose}</p>
      <div class="prism-target">${orders}</div>
      <dl>
       <dt>引灯</dt><dd>出招命中，带着白圈走入灯下。锁定后，船灯会把这招还给背灯人，让他露出破绽。</dd>
       <dt>避刃</dt><dd>未收进灯内的倒影会攻击你。横移、按 ${hot(4)} 疾步或朝来向按 ${hot(6)} 架反。${p.level ? labels[p.level] + "精准架反可截断。" : ""}</dd>
       <dt>回援</dt><dd>${p.help ? "远征小队已扩大灯圈。" : "横版远征物资送达后，会扩大一次灯圈。"}每盏只能引一次。引满三盏再获胜可记入三光冠进度。</dd>
      </dl>
      <div class="prism-order">${btn("leave", "退出决斗")}${btn("close", "继续战斗", "primary")}</div>
    </section>
   </div>`,
      true,
    );
  }

  function read(g) {
    const p = g.prism,
      a = p.copy,
      h = g.h,
      lead = R.nearest(p, h);
    const badge = p.returned + "/3";
    const number = p.ready - p.age;
    const order = a?.locked && a.lit >= 0 ? null : lead;
    const follow = order
      ? g.target === order
        ? "正前往" + K.names[order.index]
        : "点击去" + K.names[order.index]
      : "M　查看镜厅";
    const signal = lead ? "go" : "safe";
    if (!a)
      return {
        title: number > 0 ? "镜面重聚" : "命中留下倒影",
        subtitle:
          number > 0
            ? lead
              ? (R.gate(p, h) >= 0 ? "已进圈 " : g.target === lead ? "正前往" : "提前去") +
                K.names[lead.index].slice(0, 2) +
                " · " +
                seconds(number) +
                " 秒"
              : "还剩 " + seconds(number) + " 秒"
            : lead
              ? follow
              : "三灯已满，继续交锋",
        badge,
        signal,
        order,
        fill: number > 0 ? 1 - number / p.q.next : p.returned / 3,
      };
    const name = a.sample.name;
    if (!a.locked) {
      const lit = R.gate(p, h);
      return {
        title: lit >= 0 ? "站稳 · " + K.names[lit] : name + "　随身",
        subtitle: lit >= 0 ? "等白圈锁定" : order ? follow : "锁定后避开刃线",
        badge: seconds(a.wait - a.t) + "s",
        signal: lit >= 0 ? "safe" : order ? "go" : "alert",
        order,
        fill: a.t / a.wait,
      };
    }
    if (a.lit >= 0)
      return {
        title: a.contact ? "灯火反击" : "已锁定船灯",
        badge,
        subtitle: a.damage ? "反击伤害 " + a.damage : "可以离开灯圈",
        signal: "safe",
        order: null,
        fill: a.contact ? p.returned / 3 : 1 - R.remaining(a) / a.tell,
      };
    const eta = R.remaining(a);
    return {
      title: (a.returning ? "回扫 · " : "倒影 · ") + name,
      badge: eta ? seconds(eta) + "s" : badge,
      subtitle: a.retrace ? "注意第二次回扫" : a.contact ? "重新找准空当" : "移出刃线或架反",
      signal: "alert",
      order: null,
      fill: 1 - eta / a.tell,
    };
  }
  function order(g, view, el) {
    const p = g.prism,
      active = !!p && !g.result;
    if (!active) {
      if (el.dataset.mirror) delete el.dataset.mirror;
      return;
    }
    el.hidden = false;
    const data = read(g);
    if (el.dataset.mirror !== data.signal) el.dataset.mirror = data.signal;
    const mark = el.querySelector("#lightBearing"),
      bar = el.querySelector("i");
    for (const [sel, v] of [
      ["strong", data.title],
      ["span", data.subtitle],
      ["b", data.badge],
    ]) {
      const text = el.querySelector(sel);
      if (text.textContent !== v) text.textContent = v;
    }
    bar.style.transform = "scaleX(" + F.clamp(data.fill).toFixed(3) + ")";
    const title = data.order ? "点击前往" + K.names[data.order.index] + "　·　M 查看镜厅" : "M　查看镜厅";
    if (el.title !== title) el.title = title;
    if (data.order) {
      const q = bearing(view) + PI - F.bearing(g.h, data.order);
      mark.style.transform = "rotate(" + Math.round((q * 180) / PI) + "deg)";
    }
    mark.style.visibility = data.order ? "visible" : "hidden";
  }
  function status(g) {
    const p = g.prism,
      a = p.host,
      b = p.owner;
    const region = R.boss + "　·　" + R.tiers[p.level];
    const info =
      g.intro > 0
        ? "引倒影入船灯　·　M 看战场"
        : a
          ? a.name + (a.t < a.wind ? "　" + seconds(a.wind - a.t) + " 秒" : "　掠过")
          : b.opening > 0
            ? (b.turned ? "反击 +82%" : "空门 +32%") + "　" + seconds(b.opening) + " 秒"
            : (p.help ? "小队已添灯油　·　" : "") + "引灯 " + p.returned + "/3";
    return { region, info };
  }
  function result(g, { title, btn, prize }) {
    const p = g.prism,
      m = g.summary,
      win = !!p.granted,
      j = p.level;
    const name = R.tiers[j];
    const lamps = p.stations
      .map((a, i) => `<span data-lit="${a.used}">${sigil(i)}${K.names[i]}</span>`)
      .join("");
    const unlock = p.crown
      ? "三阶都已点齐三灯，三光冠已解锁。"
      : p.first
        ? "初胜　·　" + R.ornaments[j + 1] + " 可在镜厅佩戴。"
        : R.spent(p)
          ? "本阶三灯已齐。三阶都完成可佩戴三光冠。"
          : "每盏灯只收一次倒影。点齐三盏再赢下决斗，留下三灯记录。";
    const text = win
      ? R.stories[j]
      : !p.copies
        ? "先走近背灯人，趁他收招时命中一次。"
        : !p.returned
          ? "命中后点击左上方的船灯。锁定前站在金圈内，锁定后立刻离开。"
          : p.level
            ? "漏过灯圈的倒影可能回扫。先躲开，再迎着来向举盾。"
            : "抓住灯火击退背灯人的瞬间，补上一次重击。";
    const record = `<section class="prism-record">
    <div class="prism-fresco" style="--cut:${j * 50}%">
      <small>${name}　·　${win && p.best ? "个人最快" : "镜厅决斗"}</small>
      <h2>${win ? (R.spent(p) ? "三灯齐明" : "镜面破晓") : "灯下再会"}</h2>
      <strong>${clock(Math.round(g.time * 1000))}</strong>
    </div>
    <p>${text}</p>
    <div class="prism-lights">${lamps}</div>
    <div class="prism-lines"><span>倒影 ${p.copies} 道</span><span>引灯 ${p.returned}/3</span><span>避开 ${p.missed}</span><span>架反 ${p.parries}</span><span>灯火伤害 ${p.turnedDamage}</span></div>
    <p>${win ? unlock : "可以回港调整装备，或再战一次。试戴挂饰不会改变战斗属性。"}</p>
   </section>`;
    title(
      R.title + " · " + (win ? "胜利" : "落败"),
      `<div class="outcome">
    <div class="combat-spread" tabindex="0" data-scroll role="region" aria-label="镜厅战报与战利品">
      ${record}
      <section class="eve-earned"><h3>${win ? "本场获得" : "再战准备"}</h3>
      ${
        win
          ? `<p>魂核 +${m.core}　经验 +${m.xp}　金币 +${m.gold}</p>` + prize
          : "<p>开战后按 M 暂停。在镜厅地图中点一盏还没亮的船灯，就能带着倒影走过去。</p>"
      }
      <small>回港后，按 F9 翻看战报。</small></section>
    </div>
    <div class="post-buttons">
      ${btn("home", "返回霜港")}
      ${btn("retry", "再战" + name, win ? "" : "primary")}
      ${btn("glassLog", win ? "查看挂饰" : "返回镜厅", win ? "primary" : "")}
    </div></div>`,
      true,
      false,
    );
  }
  return { state, open, requirement, page, instructions, read, status, order, result, diagram, mini };
})();
if (typeof module !== "undefined") module.exports = FrostPrismUI;
