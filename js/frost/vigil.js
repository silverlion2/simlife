"use strict";
// F9 reconstructs each shield from the metal that was actually struck.
// All geometry is projected from the same local frame as collision.
const FrostVigil = (() => {
  const J = FrostJournal,
    A = FrostArsenal,
    C = FrostGuardFace;
  const fmt = (n) => n.toLocaleString("zh-CN");
  const clock = (ms) => (ms / 1000).toFixed(2) + " 秒";
  const tenths = (v) => Number((v / 10).toFixed(1)).toLocaleString("zh-CN");
  const modes = ["架反", "短架", "持盾", "力竭"];
  const colour = ["#77f5e4", "#fae19c", "#ffd077", "#ff8861"];
  const kinds = ["近战", "飞弹", "霜羽", "扑咬", "断桩钳", "雷螺炮弹", "撞城梁"];
  const area = ["盾面", "盾缘", ""];
  const cm = (n) => String(Number((Math.abs(n) / 10).toFixed(1)));
  function shield(skin, edge, visits, focus) {
    const trace = (a, k = 1) =>
      a.map(([x, y]) => [Math.round(1000 * k * x), -Math.round(1000 * k * y)].join(",")).join(" ");
    const edgePath = C.outline(skin),
      trim = C.fitting(skin, edge);
    const layer = (r, c, stroke, width = 7) =>
      `<polygon points="${trace(edgePath, r)}" fill="${c}" stroke="${stroke}" stroke-width="${width}"/>`;
    const lip = [126, 164, 155][skin];
    const spikes =
      skin === 1
        ? Array.from(
            { length: 12 },
            (_, j) =>
              `<path transform="rotate(${30 * j})" d="M-38 -435 L0 -533 L38 -435Z" fill="url(#vgBrass)" stroke="#f9e6aa" stroke-width="6"/>`,
          ).join("")
        : "";
    const extra = trim
      ? trim.triangles
          .filter((t) => t.band >= 2 && t.band <= 4)
          .map(
            ({ a, b, c, band }) =>
              `<polygon points="${trace([a, b, c])}" fill="${edge === 4 ? "#9a5436" : ["#866134", "#bb9257", "#f2d99c"][band - 2]}" stroke="${edge === 4 ? "#9a5436" : "#b69964"}" stroke-width="2"/>`,
          )
          .join("")
      : "";
    const marks = visits
      .map((p, i) => {
        if (i === focus || p.skin !== skin || p.edge !== edge) return "";
        return `<circle cx="${p.x}" cy="${-p.y}" r="24" fill="${colour[p.style]}" fill-opacity=".76" stroke="#172231" stroke-width="8"/>`;
      })
      .join("");
    const hit = visits[focus];
    const needle = hit
      ? `<g transform="translate(${hit.x} ${-hit.y})" fill="none" stroke="${colour[hit.style]}">
      <path d="M-785 0H785 M0 -900V900" stroke-dasharray="19 18" opacity=".55" stroke-width="4"/>
      <circle r="61" stroke="#17191b" stroke-width="16"/><circle r="61" stroke-width="9"/>
      <circle r="26" fill="${colour[hit.style]}" stroke="#14222a" stroke-width="9"/>
      <path d="M0 -102V-44 M0 44V102 M-102 0H-44 M44 0H102" stroke-width="11"/>
      </g>`
      : "";
    // One 100 mm division at every zoom. Leave space around raised tips.
    const range = Math.max(
      638,
      skin === 2 ? 734 : 0,
      (trim?.top || 0) * 1000 + 90,
      Math.abs(trim?.bottom || 0) * 1000 + 90,
    );
    return `<svg viewBox="${-1.24 * range} ${-range} ${range * 2.48} ${range * 2}" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="vgBrass" x2=".19" y2="1"><stop stop-color="#e8d5a0"/><stop offset=".45" stop-color="#77603e"/><stop offset="1" stop-color="#ae8951"/></linearGradient>
      <linearGradient id="vgIron" x2=".65" y2="1"><stop stop-color="#526373"/><stop offset=".55" stop-color="#182735"/><stop offset="1" stop-color="#344454"/></linearGradient>
      <radialGradient id="vgGrip" cx=".38" cy=".26"><stop stop-color="#9fc9ca"/><stop offset=".7" stop-color="#273545"/><stop offset="1" stop-color="#142031"/></radialGradient>
      <pattern id="vgRule" width="100" height="100" patternUnits="userSpaceOnUse"><path d="M0 100V0H100" fill="none" stroke="#91bec4" stroke-width="3"/></pattern>
    </defs>
    <g stroke-linejoin="round">
    <g fill="none" stroke="#748a99" opacity=".38" stroke-width="4"><circle r="300"/><circle r="600"/><path d="M-800 0H800 M0 -805V805"/></g>
    ${extra}${layer(1, "url(#vgBrass)", "#f2cf8c", 8)}${spikes}
    ${layer(0.93, "url(#vgIron)", "#151a20", 13)}${layer(0.83, "none", "#c4a169")}
    <path d="M-254 0L-61 -68 L0 -331L61 -68L254 0L61 68L0 282L-61 68Z" fill="url(#vgBrass)" stroke="#e8cc89" stroke-width="6"/>
    <circle r="${lip}" fill="url(#vgGrip)" stroke="#bd9f65" stroke-width="17"/>
    ${edgePath.map(([x, y]) => `<circle cx="${x * 879}" cy="${-y * 879}" r="10" fill="#d7c995" stroke="#302925" stroke-width="4"/>`).join("")}
    <rect x="-1300" y="-990" width="2600" height="1980" opacity=".33" fill="url(#vgRule)"/>
    ${marks}${needle}</g></svg>`;
  }
  function ally(r) {
    if (!r.guard) return `<span>早期记录只保留战兽伤害　<b>${fmt(r.beastDamage)}</b></span>`;
    if (!r.pact)
      return `<div class="vg-no-pact"><strong>独自出战</strong><small>回港按 P，在驯兽场选择一只战兽同行。</small></div>`;
    const [id, rank, auto, uses, hits, ward] = r.pact,
      pet = FrostQuarry.beasts[id];
    return `<div class="vg-bond" style="--tint:${pet.hue}">
     <header><strong>${pet.name} <span>Lv.${rank}</span></strong><span>${auto ? "自动协攻" : "手动指令"}</span></header>
     <p><span>${pet.ally} <b>${uses}</b> 次</span><span>命中 <b>${hits}</b> 次</span></p>
     <p><span>有效伤害 <b>${fmt(r.beastDamage)}</b></span>${id === 3 ? `<span>潮甲吸收 <b>${fmt(ward)}</b></span>` : `<span>伤害占比 <b>${J.total(r) ? ((r.beastDamage * 100) / J.total(r)).toFixed(1) : "0"}%</b></span>`}</p>
    </div>`;
  }
  function boltTitle(row) {
    const [id, shots, hits, extra, dealt, ties, held, denied] = row;
    const tail =
      id === 1
        ? "　追加命中 " + fmt(extra)
        : id === 2
          ? "　锚定 " + fmt(ties) + " 次　" + clock(held) + "　少走 " + (denied / 1000).toFixed(1) + " 米"
          : "";
    return fmt(shots) + " 发　命中 " + fmt(hits) + " 发　伤害 " + fmt(dealt) + tail;
  }
  function gates(s) {
    const W = FrostBastion;
    const line = s.gates
      .map(([kind, tier, hp, max], i) => {
        const row = s.bolts?.[i],
          head = row ? W.winch.heads[row[0]] : null;
        const name = W.names[i] + " · " + (head?.name ?? W.engines[kind].name) + " " + tier + "阶";
        const status = hp ? hp + " / " + max : "失守";
        const info = row
          ? `tabindex="0" data-bolts="${i}" aria-label="${name}　${status}　${boltTitle(row)}"`
          : "";
        return `<div class="vg-gate${hp ? "" : " fallen"}" ${info}>
        <p><span>${name}</span><b>${status}</b></p>
        <i><i style="width:${(hp * 100) / max}%;background:${head?.color ?? W.engines[kind].color}"></i></i>
        </div>`;
      })
      .join("");
    return `<div class="vg-defense">
      <header><strong>三闸战损</strong><span id="vgGateNote">拦截 ${s.stops}　鸣钟 ${s.uses}　修复 ${fmt(s.repairs)}　器械 ${fmt(s.damage)} 伤害</span></header>
      <div>${line}</div></div>`;
  }
  function gateNotes(s) {
    if (!s?.bolts) return;
    const note = document.getElementById("vgGateNote");
    if (!note) return;
    const home = note.textContent;
    const tiles = document.querySelectorAll(".vg-defense [data-bolts]");
    const change = () => {
      const active =
        Array.from(tiles).find((el) => el.matches(":hover")) ??
        Array.from(tiles).find((el) => el === document.activeElement);
      note.textContent = active ? boltTitle(s.bolts[Number(active.dataset.bolts)]) : home;
    };
    for (const el of tiles)
      for (const type of ["pointerenter", "pointerleave", "focus", "blur"]) el.addEventListener(type, change);
  }
  function panel(r, b, compare) {
    const q = r.guard,
      t = b?.guard;
    if (!q)
      return `<div class="jr-figures">${compare("格挡", r.blocked, b?.blocked)}${compare("架反", r.parries, b?.parries)}${compare("吸收", r.absorbed, b?.absorbed)}${compare("战兽伤害", r.beastDamage, b?.beastDamage)}</div><div class="vg-legacy"><strong>这场战斗没有记录落点</strong><small>下次完成正式战斗，来这里查看盾面落点、臂力消耗和协攻表现。</small></div>`;
    const n = q.strikes.length;
    return `<div class="jr-figures vg-numbers">
      ${compare("主动格挡", q.full, t?.full, fmt, false, false)}
      ${compare("架反", r.parries, b?.parries)}
      ${compare("持盾接击", q.steady, t?.steady, fmt, false, false)}
      ${compare("臂力消耗", q.effort, t?.effort, tenths, false, false)}
    </div><section class="jr-vigil" aria-label="守势复盘">
     <div class="vg-plot">
       <header><strong id="vgBoard"></strong><span id="vgRim"></span></header>
       <div id="vgImage"></div>
       <div class="vg-key"><span>每格 10 厘米</span><span>${n ? `最近 ${n} / ${q.hits} 击` : "盾面无落点"}</span></div>
     </div>
     <div class="vg-results">
       <div class="vg-details">
        <header><strong>持盾 ${clock(q.held)}</strong><span>高架 ${clock(q.raised)}　力竭 ${q.tired} 次</span></header>
        <output id="vgResult" for="vgTrack"></output>
        ${
          n
            ? `<div class="vg-scrub">
         <button type="button" id="vgPrev" aria-label="上一击">‹</button>
         <input id="vgTrack" aria-label="盾面落点" type="range" min="0" max="${n - 1}" step="1" value="${n - 1}">
         <button type="button" id="vgNext" aria-label="下一击">›</button>
         <span id="vgIndex"></span>
        </div>`
            : ""
        }
       </div>
       ${ally(r)}
     </div></section>
     ${r.wall ? gates(r.wall) : ""}
     <small class="jr-tip vg-tip">${n ? "点选盾上亮点，或拖动滑杆逐击查看。仅叠加相同盾型与改装件的记录。" : "只有实际接触盾面的攻击才标记落点，装备自动格挡单独统计。"} 本场自动格挡 ${r.blocked - q.full} 次。</small>`;
  }
  function activate(r, u) {
    if (!r.guard) return;
    gateNotes(r.wall);
    const points = r.guard.strikes.map(J.readPoint);
    const get = (id) => document.getElementById(id);
    const range = get("vgTrack"),
      image = get("vgImage"),
      out = get("vgResult");
    const n = points.length;
    const move = (i) => {
      u.stop = i;
      const p = points[i];
      const skin = p?.skin ?? r.suit[9][1],
        edge = p?.edge ?? r.edging?.[0] ?? 0;
      get("vgBoard").textContent = A.names[9][skin];
      get("vgRim").textContent = A.edging.patterns[edge].name;
      image.innerHTML = shield(skin, edge, points, i);
      if (!p) {
        out.innerHTML = `<p>本场没有可定位的盾面接触。</p><p>${r.padding ? "护衬缓冲 " + fmt(r.padding[1]) + "　" : ""}护盾吸收 ${fmt(r.absorbed)}</p>`;
        return;
      }
      const what = area[p.area] || A.edging.patterns[edge].short;
      const x = p.x ? (p.x > 0 ? "右" : "左") + cm(p.x) : "正中";
      const y = p.y ? (p.y > 0 ? "上" : "下") + cm(p.y) : "齐平";
      out.innerHTML = `<p><span><b>${clock(p.ms)}</b>　${kinds[p.source]} · ${what}</span><strong style="color:${colour[p.style]}">${p.raised ? "高架 · " : ""}${modes[p.style]}</strong></p>
         <p><span>距盾心　${x}　${y} 厘米</span><span>失血 <b>${fmt(p.harm)}</b></span></p>
         <p><span>接击耗力 <b>${tenths(p.paid)}</b></span><span>${p.style >= 2 ? `后坐 <b>${(p.speed / 100).toFixed(2)}</b> 米/秒` : "未进入持续架盾"}</span></p>`;
      get("vgIndex").textContent = i + 1 + " / " + n;
      get("vgPrev").disabled = i === 0;
      get("vgNext").disabled = i + 1 === n;
      range.value = String(i);
      range.setAttribute(
        "aria-valuetext",
        "第 " + (i + 1) + " 击，" + Array.from(out.children, (row) => row.textContent).join("，"),
      );
    };
    move(u.stop >= 0 && u.stop < n ? u.stop : n - 1);
    if (!range) return;
    range.oninput = () => move(Number(range.value));
    get("vgPrev").onclick = () => move(Math.max(0, u.stop - 1));
    get("vgNext").onclick = () => move(Math.min(n - 1, u.stop + 1));
    image.onclick = (e) => {
      const svg = image.firstElementChild;
      const local = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
      const p = points[u.stop];
      let best = 83,
        index = u.stop;
      for (let j = 1; j <= n; j++) {
        const k = (u.stop + j) % n;
        const item = points[k];
        if (item.skin !== p.skin || item.edge !== p.edge) continue;
        const d = Math.hypot(local.x - item.x, local.y + item.y);
        if (d < best) {
          best = d;
          index = k;
        }
      }
      move(index);
    };
  }
  return { panel, activate };
})();
