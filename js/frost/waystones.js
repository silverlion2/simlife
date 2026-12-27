"use strict";
// The fold-out nine-room chart. Every bridge and every walking preview
// comes from the active expedition. Keep intent local to the opened map.
const FrostWaystones = (() => {
  const T = FrostTrail;
  const icons = { dock: 0, light: 1, guard: 2, rescue: 3, spring: 4, chest: 5, vault: 6 };
  const axis = (id) => [(id % 3) * 100 + 50, Math.floor(id / 3) * 100 + 44];
  function name(r, t) {
    if (!r.known) return "未探明";
    if (r.kind === "rescue" && r.cleared) return "已解救";
    if (r.kind === "vault" && T.vaultOpen(t)) return T.regions[t.region].keeper;
    return T.kinds[r.kind][0];
  }
  function art(id) {
    const y = Math.floor(id / 3);
    return `<i aria-hidden="true" class="ws-cut" style="--wx:${(id % 3) * 50}%;--wy:${[0, 48.46, 100][y]}%;--wh:${[306.61, 308.11, 286.3][y]}%"></i>`;
  }
  function icon(r, t) {
    return !r.known
      ? '<i class="ws-fog" aria-hidden="true">?</i>'
      : art(r.kind === "vault" && T.vaultOpen(t) ? 7 : icons[r.kind]);
  }
  const publicSpan = (t, a, b) => t.night || t.rooms[a].visited || t.rooms[b].visited;
  function bridges(t) {
    return t.spans
      .map(({ a, b, vertical }) => {
        if (!publicSpan(t, a, b)) return "";
        const [x, y] = axis(a);
        const used = t.rooms[a].cleared && t.rooms[b].cleared;
        // Use pattern strokes rather than another transparent texture at
        // each span. Etched sleepers remain readable on a 960px desktop.
        return `<g class="ws-bridge${used ? " known" : ""}" transform="translate(${x} ${y}) rotate(${vertical ? 90 : 0})">
       <path class="ws-river" d="M18 0H82"/><path class="ws-rails" d="M20 -4H80M20 4H80"/>
       <path class="ws-sleepers" d="M22 0H80"/>
       </g>`;
      })
      .join("");
  }
  function rooms(t, here, btn) {
    const fight = t.active >= 0;
    return t.rooms
      .map((r) => {
        const hot = r === here,
          known = r.known;
        const lit = r.cleared && known;
        const label = name(r, t);
        const status = hot
          ? fight
            ? "交战中"
            : "当前位置"
          : lit
            ? "已探索"
            : r.visited
              ? "已到达"
              : known
                ? "可前往"
                : "未探明";
        const token = `<span class="ws-node">${icon(r, t)}</span>
      <b>${known ? label : hot ? "当前位置" : "未探明"}</b>
      ${hot || lit ? `<small class="ws-state">${hot ? status : "✓"}</small>` : ""}`;
        const cls = [
          "waypoint",
          hot ? "active" : "",
          lit ? "lit" : "",
          known ? "" : "unknown",
          known && r.kind === "light" ? "beacon" : "",
          "ws-stop",
        ]
          .filter(Boolean)
          .join(" ");
        return btn("travel:" + r.id, token, cls, !known || fight).replace(
          "<button ",
          `<button aria-label="${label} · ${status}" ${hot ? 'aria-current="location"' : ""} `,
        );
      })
      .join("");
  }
  function advice(g) {
    const t = g.trail;
    if (t.night) return FrostKnellUI.guidance(g);
    if (t.active >= 0) return "出口暂时封闭。先击败厅内的敌人。";
    if (t.lamps === 2) return "两盏引航灯都亮了。去北面的封印厅，靠近圆环中心。";
    return "点亮两盏引航灯，开启北面的封印厅。进入新房间会揭开相邻的道路。";
  }
  function task(r, t) {
    if (!r.known) return "沿桥前进，进入房间后探明。";
    const ally = T.regions[t.region].ally;
    if (r.cleared) {
      if (r.kind === "rescue") return ally + "正在提供弩箭支援。";
      if (r.kind === "chest") return "沉箱已开启。";
      if (r.kind === "spring") return "清泉已用尽。";
      if (r.kind === "light")
        return t.night?.state === "hunt" ? "引航灯已点亮。靠近灯火可引执铃人前来破甲。" : "引航灯已点亮。";
      if (r.kind === "dock") return "从这里出发。可随时离开遗迹，保留已收取的物资。";
      return "守卫已清除。";
    }
    if (r.kind === "vault")
      return T.vaultOpen(t)
        ? "封印已解。踏进中心圆环迎战守护者。"
        : t.lamps < 2
          ? "封印未解。先点亮两盏引航灯。"
          : "两灯已亮。还须击败执铃人。";
    if (r.kind === "rescue") return "解救" + ally + "，在接下来的战斗中获得弩箭支援。";
    if (r.kind === "chest") return "靠近沉箱，取出稀有以上装备和金币。";
    return T.kinds[r.kind][1] + "。";
  }
  function risk(r, t) {
    if (!r.known) return "前方有未探明的房间";
    if (r.kind === "vault") return T.vaultOpen(t) ? "先经过守护者的圆环" : "途经封印厅";
    if (r.kind === "spring") return "途中会用掉清泉";
    if (r.kind === "chest") return "途中会开启沉箱";
    return "途经" + name(r, t) + "，留意守卫";
  }

  function plot(g, r, careful) {
    const t = g.trail,
      fight = t.active >= 0;
    const info = !fight && r.known ? T.journey(t, g.h, r, careful) : null;
    let line = "",
      length = 0;
    const ids = info?.ids ?? [];
    // A shortcut may cross an unrevealed chamber. Do not draw a hidden
    // bridge just because the solver can see it.
    for (let i = 1; i < ids.length; i++) {
      const prev = ids[i - 1],
        next = ids[i];
      if (!publicSpan(t, prev, next)) continue;
      const [x, y] = axis(prev),
        [u, v] = axis(next);
      const dx = (u - x) / 100,
        dy = (v - y) / 100;
      const lane = t.night?.state === "hunt" ? 4.24 : 0;
      line += `M${x + dx * 21 + dy * lane} ${y + dy * 21 - dx * lane}L${u - dx * 21 + dy * lane} ${v - dy * 21 - dx * lane} `;
    }
    if (info) {
      let a = g.h;
      for (const b of info.points) {
        length += Math.hypot(a.x - b.x, a.z - b.z);
        a = b;
      }
    }
    const via = ids
      .slice(1, -1)
      .map((j) => t.rooms[j])
      .find((k) => !k.cleared);
    const warning = via
      ? (careful ? "无安全绕路 · " : "") + risk(via, t)
      : info?.diverted
        ? "绕开未清房间"
        : ids.length > 2
          ? "途中房间已清理"
          : "";
    const step = fight
      ? "出口封闭"
      : r.known
        ? (ids.length > 1 ? ids.length - 1 + " 座桥 · " : "") + Math.ceil(length) + " 米"
        : "";
    const card = `<div class="ws-engraving">${icon(r, t)}</div>
      <div class="ws-notice"><div><b>${name(r, t)}</b><span>${step}</span></div><small>${task(r, t)}</small>
      <small class="ws-hazard${via ? " danger" : ""}">${warning}</small></div>`;
    return { card, line, ids };
  }
  function listen(root, g) {
    const area = root.querySelector(".ruin-map");
    const buttons = [...area.querySelectorAll(".waypoint")];
    const ink = area.querySelector(".ws-path");
    const text = root.querySelector(".ws-reading");
    const now = buttons.indexOf(area.querySelector(".active"));
    const choose = root.querySelector(".ws-choice");
    let current = now,
      careful = true;
    function show(index, force = false) {
      if (!force && current === index) return;
      current = index;
      const route = plot(g, g.trail.rooms[index], careful);
      text.innerHTML = route.card;
      ink.setAttribute("d", route.line);
      buttons.forEach((b, i) => {
        b.classList.toggle("aimed", index === i && index !== now);
        b.classList.toggle(
          "via",
          index !== i && i !== now && route.ids.includes(i) && !!g.trail.rooms[i].known,
        );
      });
    }
    for (const [i, b] of buttons.entries()) {
      b.addEventListener("pointerenter", () => show(i));
      b.addEventListener("focus", () => show(i));
      b.addEventListener("keydown", (e) => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[e.key];
        if (!d) return;
        e.preventDefault();
        e.stopPropagation();
        const sx = i % 3,
          sy = Math.floor(i / 3);
        let dist = 1e3,
          focus;
        for (const [j, other] of buttons.entries()) {
          if (other.disabled || j === i) continue;
          const dx = (j % 3) - sx,
            dy = Math.floor(j / 3) - sy;
          const forward = (Math.abs(d) === 3 ? dy : dx) * Math.sign(d);
          const cross = Math.abs(Math.abs(d) === 3 ? dx : dy);
          const score = (forward > 0 ? forward : forward + 6) + cross * 2.48;
          if (!forward || score >= dist) continue;
          dist = score;
          focus = other;
        }
        focus?.focus({ preventScroll: true });
      });
    }
    if (!choose) return;
    const modes = [...choose.querySelectorAll("button")];
    modes.forEach((b, i) =>
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        careful = i === 0;
        area.dataset.route = careful ? "quiet" : "direct";
        modes.forEach((m, j) => m.setAttribute("aria-pressed", String(i === j)));
        show(current, true);
      }),
    );
  }
  function panel(g, { btn, title }) {
    const t = g.trail,
      region = T.regions[t.region];
    const fight = t.active !== -1;
    const here = fight ? t.rooms[t.active] : T.nearest(t, g.h.x, g.h.z);
    const rule = fight
      ? '<div class="ws-seal">交战期间无法自动行走</div>'
      : `<div class="ws-choice" role="group" aria-label="行走偏好">
    <button type="button" aria-pressed="true" title="有路可绕时，优先经过已经清理的房间">优先避战</button>
    <button type="button" aria-pressed="false" title="按通常路径行进，可能遇敌或使用清泉">走近路</button></div>`;
    const lamps = `<div class="ws-lamps" aria-hidden="true">${[0, 1].map((i) => `<span class="${i < t.lamps ? "full" : ""}">${art(1)}</span>`).join("")}</div>`;
    const heading = t.night ? `<b class="kb-status">${art(8)}${FrostKnellUI.phase(g)}</b>` : "";
    title(
      (t.night ? "夜渡 · " : "") + region.name,
      `<div class="ruin-layout ws-layout" style="--tone:${region.aura}">
      <div class="ruin-map ws-map" data-route="quiet" role="group" aria-label="九室路线图">
      <svg viewBox="0 0 300 300" preserveAspectRatio="none" aria-hidden="true" class="ws-spans">${bridges(t)}</svg>
      ${rooms(t, here, btn)}
      ${FrostKnellUI.map(t)}
      <svg viewBox="0 0 300 300" preserveAspectRatio="none" aria-hidden="true" class="ws-gold"><path class="ws-path" d=""/></svg>
      </div>
      <aside class="ws-aside"><div class="ws-head">${lamps}<h2>引航灯　${t.lamps} / 2</h2><small>探索 <b>${t.visited}/9</b>　击杀 <b>${g.summary.kills}</b></small></div>
      <div class="ws-tale">${heading}<p>${advice(g)}</p></div>
      <div class="ws-orders">${rule}<div class="ws-reading" aria-live="polite">${plot(g, here, true).card}</div></div>
      <div class="ws-stock">${[
        ["rescue", t.rescued, "弩援", "待营救"],
        ["spring", t.spring, "已饮", "清泉"],
        ["chest", t.chest, "已开", "沉箱"],
      ]
        .map(
          ([key, have, yes, no]) =>
            `<span class="${have ? "done" : ""}">${art(icons[key])}${have ? "✓ " + yes : no}</span>`,
        )
        .join("")}</div>
      <div class="pair">${btn("leave", "离开遗迹")}${btn("close", fight ? "继续战斗" : "继续探索", "primary")}</div></aside>
      </div>`,
      true,
    );
    if (typeof document === "undefined") return;
    const root = document.querySelector("#content .ws-layout");
    if (root) listen(root, g);
  }
  return { panel, plot, art, icon, bridges, name, axis };
})();
