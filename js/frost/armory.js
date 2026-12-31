"use strict";
// Workbench edits are tentative until the player accepts the quote. The
// selected bag index always refers to the full inventory, even when filtered.
const FrostArmory = (() => {
  const A = FrostArsenal,
    L = FrostLocker,
    K = FrostKits;
  const { gearName, power, statText, tiers, relics, slots } = Frost;
  const state = () => ({
    ...L.state(),
    grip: null,
    springTest: null,
    springHold: false,
    board: null,
    soul: null,
    slot: 0,
    style: null,
    compareFit: null,
    loom: null,
    hunt: null,
    livery: null,
    likeness: null,
    fitting: null,
    original: false,
    operation: null,
    focus: false,
    family: 1,
    recipe: 0,
    floor: 0,
    underside: false,
  });
  const trim = (n) => Number(n.toFixed(2));
  // The two vertical racks sit over the preview. Use the actual silhouette
  // of the posed model to keep long handles and axe heads clear of them.
  // Sample half a turn once when fitting a new mesh. Opposite views share
  // the horizontal span and reverse the depth term of the camera pitch.
  const stances = [-0.24, 0.359, 0.393, -0.413, 0.104, 0.536, 0];
  function facing(weapon, mannequin = true) {
    return weapon === 5 && !mannequin ? 0.19 : stances[weapon];
  }
  // Outermost points of each full combination at 22.5° bearings, then
  // its upper and lower reaches. The sampling includes small edge details
  // such as a hammer's peen. Anticipate the entire arc on the wind-up.
  const sweeps = [
    [2.35, 2.6, 2.8, 2.85, 3.05, 2.95, 2.95, 2.8, 2.6, 2.45, 2.1, 1.4, 0.9, 1.15, 1.85, 2.2, 2.5, 2.05],
    [2.35, 2.6, 2.85, 2.95, 3, 3.1, 2.95, 2.75, 2.6, 2.4, 1.95, 1.2, 1, 1.2, 1.65, 2.15, 2.5, 1.85],
    [2.35, 2.6, 2.8, 2.95, 3.1, 3.05, 2.95, 2.75, 2.5, 2.35, 1.9, 1.25, 1.05, 1.25, 1.75, 2.1, 2.45, 1.8],
    [1.1, 1.3, 1.3, 1.35, 1.5, 1.45, 1.2, 0.85, 0.65, 0.8, 0.9, 0.9, 0.95, 1.05, 1.05, 1.05, 1.55, 1.5],
    [1.15, 1.25, 1.8, 2.4, 2.7, 2.55, 2.15, 1.65, 1.3, 1.05, 1.05, 1.05, 1, 0.9, 0.8, 0.9, 2.1, 1.5],
    [3.9, 3.9, 3.9, 3.9, 4.3, 4.1, 3.9, 3.85, 3.8, 3.65, 2.95, 1.85, 1.2, 2.5, 3.45, 3.85, 3.8, 2.15],
    [1.8, 1.85, 2, 2, 2, 2, 2, 1.85, 1.75, 1.6, 1.15, 0.75, 0.75, 0.8, 1.25, 1.65, 1.3, 1.5],
  ];
  // The broad technique carries the wrist behind the torso instead of
  // dropping the last strike from overhead. Its lateral span is greater,
  // particularly on the return, and the three one-handed arcs overlap.
  const hand = [2.8, 2.95, 3.05, 3.1, 3.15, 3.15, 3.1, 3.1, 3, 2.95, 2.8, 2.7, 2.6, 2.45, 2.5, 2.65, 1.95, 1.6];
  const broad = [
    hand, hand, hand, null, null,
    [...Array(16).fill(3.95), 3.55, 1.65],
    [1.7, 1.85, 1.95, 1.8, 1.95, 1.95, 1.9, 1.85, 1.8, 1.7, 1.7, 1.7, 1.75, 1.7, 1.7, 1.75, 1.3, 1.5],
  ];
  function turntable(canvas, subject, camera, center, half, weapon) {
    const n = 16,
      across = new Float32Array(n),
      upright = new Float32Array(n * 2);
    const cos = Array.from(across, (_, i) => Math.cos((Math.PI * i) / n));
    const sin = Array.from(across, (_, i) => Math.sin((Math.PI * i) / n));
    const tilt = Math.atan2(camera.position.y - center, camera.position.z);
    const rise = Math.sin(tilt),
      level = Math.cos(tilt),
      v = subject.position.clone();
    // In the face editor both side racks are gone. Fit a single steady
    // vertical frame to the figure and plinth for a complete revolution.
    // Other inspections keep their shared, slot-independent field of view.
    const salon = canvas.parentElement?.classList?.contains("kn-stage"),
      plinth = 1.248;
    let summit = 0;
    if (salon) across.fill(plinth);
    subject.traverseVisible((node) => {
      if (!node.isMesh || !node.castShadow) return;
      const attr = node.geometry.attributes.position;
      for (let i = 0; i < attr.count; i++) {
        const { x, y, z } = v.fromBufferAttribute(attr, i).applyMatrix4(node.matrixWorld);
        const up = level * (y - center);
        if (salon) {
          const r2 = x * x + z * z;
          if (level * y + rise * (Math.abs(x) + Math.abs(z)) > summit)
            summit = Math.max(summit, level * y + rise * Math.sqrt(r2));
          if (r2 < plinth * plinth) continue;
        } else if (
          x * x + z * z < 0.75 &&
          Math.abs(up) + rise * (Math.abs(x) + Math.abs(z)) < half * 0.98
        ) continue;
        for (let j = 0; j < n; j++) {
          const width = Math.abs(x * cos[j] + z * sin[j]);
          across[j] = Math.max(across[j], width);
          if (salon) continue;
          const pitch = rise * (x * sin[j] - z * cos[j]);
          upright[j] = Math.max(upright[j], Math.abs(up + pitch));
          upright[j + n] = Math.max(upright[j + n], Math.abs(up - pitch));
        }
      }
    });
    if (salon) {
      const base = -plinth * (rise + (2.64 * 0.054 + 0.061 / 2) * level);
      half = (summit - base) * 0.518;
      camera.position.y += (summit + base) / (2 * level) - center;
    }
    let room = 1;
    const resize = () => {
      const host = canvas.parentElement;
      const left = host.querySelector(".rack.weapon"),
        right = host.querySelector(".rack.armor");
      if (!left || !right || !canvas.clientWidth) return;
      const frame = canvas.getBoundingClientRect(),
        mid = frame.left + frame.width / 2;
      const free =
        Math.min(mid - left.getBoundingClientRect().right, right.getBoundingClientRect().left - mid) - 6;
      const width = Math.min(frame.width, (frame.height * canvas.width) / canvas.height);
      room = Math.max(0.5, Math.min(1, (2 * free) / width));
    };
    resize();
    const at = (table, i, t) => table[i % table.length] * (1 - t) + table[(i + 1) % table.length] * t;
    return {
      // Face the cutting edge toward the viewer without hiding the chest.
      angle: facing(weapon, canvas.id === "mannequin"),
      resize,
      // Remove the two equipment racks from pointer and Tab navigation
      // before fading them. Drive opacity from the same attack sample, so
      // a slow renderer, paused preview or cancelled swing cannot strand
      // clickable equipment under the moving blade.
      clearSides() {
        const sides = [...canvas.parentElement.querySelectorAll(".rack.weapon,.rack.armor")]
          .filter((node) => !node.inert)
          .map((node) => ({ node, opacity: node.style.opacity }));
        if (sides.some(({ node }) => node.contains(document.activeElement)))
          canvas.focus({ preventScroll: true });
        for (const { node } of sides) node.inert = true;
        // The existing button keeps focus, so Enter freezes the pose
        // without adding a shortcut to any other screen.
        const button = canvas.closest(".armory")?.querySelector('[data-act="testCut"]');
        const hint = canvas.parentElement.querySelector(".rotate span");
        const action = button?.textContent, help = hint?.textContent;
        if (button) button.textContent = "定格动作";
        if (hint) hint.textContent = "点按定格　·　拖动旋转";
        let previous;
        return (amount) => {
          const alpha = Math.max(0, 1 - 3.2 * amount);
          if (alpha === previous && amount) return;
          previous = alpha;
          if (!amount) {
            if (button) button.textContent = action;
            if (hint) hint.textContent = help;
          }
          for (const { node, opacity } of sides) {
            node.style.opacity = amount ? String(alpha) : opacity;
            if (!amount) node.inert = false;
          }
        };
      },
      // Keep a steady frame for all three cuts. A paused cut can be
      // turned, enlarged and photographed, so fit just its current outline.
      motion(yaw, expanded, weight, playing, wide = false) {
        const free = expanded ? 1 : room;
        const margin = playing ? free + (1 - free) * Frost.clamp((weight - .313) / .687, 0, 1) : free;
        const aspect = canvas.height / canvas.width;
        const fit = aspect / margin;
        const step = Math.PI / 8;
        const angle = (yaw / step) % 16 + 16;
        const i = Math.floor(angle), t = angle - i;
        const arc = wide && broad[weapon] ? broad[weapon] : sweeps[weapon];
        // Project onto the two surrounding unit directions. Linear
        // interpolation can underestimate the reach between bearings.
        const a = Math.sin((1 - t) * step) / Math.sin(step);
        const b = Math.sin(t * step) / Math.sin(step);
        const reach = (j) => arc[j % 16] * a + arc[(j + 1) % 16] * b;
        const right = reach(i), left = reach(i + 8);
        const sx = (right - left) * 0.42;
        const sy = (arc[16] - arc[17]) * 0.43;
        const r0 = this.radius(yaw, expanded);
        const r1 = Math.max(r0, aspect * Math.max(right - sx, left + sx) * 1.041,
          Math.max(arc[16] - sy, arc[17] + sy) * 1.031);
        const pan = sx * weight, lift = sy * weight;
        // A staff's floating stone and several hinged fittings sit on
        // separate draws. Include their transforms, excluding additive
        // halos, just as in the stationary silhouette pass.
        let x0 = playing ? 0 : -plinth, x1 = -x0;
        let y0 = playing ? 0 : -(center + .17 * plinth) * level - plinth * rise, y1 = 0;
        subject.updateWorldMatrix(true, true);
        subject.traverseVisible((node) => {
          if (!node.isMesh || !node.castShadow) return;
          const pos = node.geometry.attributes.position;
          const m = node.matrixWorld.elements;
          for (let j = 0; j < pos.count; j++) {
            const x = pos.getX(j), y = pos.getY(j), z = pos.getZ(j);
            const lateral = m[0] * x + m[4] * y + m[8] * z + m[12];
            const vertical = m[1] * x + m[5] * y + m[9] * z + m[13] - center;
            const depth = m[2] * x + m[6] * y + m[10] * z + m[14];
            const yAt = level * vertical - rise * depth;
            x0 = Math.min(x0, lateral);
            x1 = Math.max(x1, lateral);
            y0 = Math.min(y0, yAt);
            y1 = Math.max(y1, yAt);
          }
        });
        if (!playing) {
          // Allow room for the light and exposure controls at the bottom
          // of the enlarged photograph without moving the physical pose.
          const w = (x1 - x0) * .529 * fit;
          const h = (y1 - y0) * (expanded ? .594 : .536);
          const r = Math.max(w, h);
          return { pan: (x0 + x1) / 2, lift: (y0 + y1) / 2 - (expanded ? .086 * r : 0), r };
        }
        const w = Math.max(pan - x0, x1 - pan);
        const h = Math.max(lift - y0, y1 - lift);
        return { pan, lift, r: Math.max(r0 + weight * (r1 - r0), 1.017 * w * fit, 1.017 * h) };
      },
      radius(yaw, expanded) {
        const p = (((yaw * n) / Math.PI) % (2 * n)) + 2 * n,
          i = Math.floor(p),
          t = p - i;
        const x = (at(across, i, t) * canvas.height) / canvas.width / (expanded ? 1 : room);
        // The small margin covers interpolation between sampled directions.
        return Math.max(half, 1.025 * x, 1.025 * at(upright, i, t));
      },
    };
  }
  function icon(piece, tide = null) {
    if (typeof piece === "number")
      return `<i aria-hidden="true" class="arm-icon" style="background-position:${((piece % 4) * 100) / 3}% ${Math.floor(piece / 4) * 50}%"></i>`;
    const badge = piece.imprint?.hallmark ? FrostHallmarkUI.badge(piece.imprint.hallmark - 1) : "";
    const { columns, rows } = A.portraits;
    const n = A.portrait(piece, tide);
    const x = (100 * (n % columns)) / (columns - 1),
      y = (100 * Math.floor(n / columns)) / (rows - 1);
    return `<i aria-hidden="true" class="arm-icon miniature" data-fitting="${n}" data-polish="${piece.imprint?.polish || 0}" style="background-position:${x}% ${y}%;background-size:${100 * columns}% ${100 * rows}%">${badge}</i>`;
  }
  const chip = (label, v) => `<div><small>${label}</small><strong>${v}</strong></div>`;
  const stats = ([label, value]) => `<div><span>${label}</span><b>${value}</b></div>`;
  const active = (v, s) => (v === s ? "active" : "");
  function sockets(g) {
    const m = A.profile(g);
    if (!m.holes) return "";
    return `<span class="socket-row" aria-label="${m.stones.length} 颗符石，共 ${m.holes} 孔">${Array.from(
      { length: m.holes },
      (_, i) => {
        const stone = A.stones[m.stones[i]];
        return stone ? `<i style="--rune:${stone[4]}" title="${stone[0]}　${stone[1]}"></i>` : "<i></i>";
      },
    ).join("")}</span>`;
  }
  function mainStats(item, gap = "　") {
    const combined = A.sharedBonus(item);
    const base = statText(item.slot, power(item) + combined);
    return base + (item.bonus && !combined ? gap + statText(item.attr, item.bonus) : "");
  }
  function marks(n) {
    // Earlier saves can retain up to +20. Preserve the old stat, even
    // though the modern smith and the mesh have only twelve cuts.
    const visible = Math.min(12, n);
    const stamp = A.alloys.map((paint, j) => {
      const marks = [1, 2, 3].map((i) => {
        const k = j * 3 + i;
        return `<i class="${k <= visible ? "struck" : k === visible + 1 ? "next" : ""}"></i>`;
      });
      return `<span style="--alloy:#${paint.toString(16)}">${marks.join("")}</span>`;
    });
    const hint = "强化一次，武器上多一道刻纹。每三道换一种金属。";
    return `<span class="smith-marks" role="img" title="${hint}" aria-label="武器刻纹 ${visible} / 12">${stamp.join("")}</span>`;
  }
  const numeral = (n, slot) => Number(n.toFixed(slot === 3 ? 3 : 2));
  function smithLine({ lines, unchanged, conditional, slot, cost }) {
    const fmt = (v) => numeral(v, slot);
    const rows = lines.map(({ label, from, to, unit }) => {
      if (to == null || Math.abs(to - from) < 1e-8) return `<span>${label} ${fmt(from)}${unit}</span>`;
      return `<span>${label} ${fmt(from)}${unit} <i>→</i> <strong>${fmt(to)}${unit}</strong></span>`;
    });
    const capped = lines.filter((q) => q.capped).length;
    let hint = conditional;
    if (capped) hint = capped === lines.length ? (unchanged || !cost ? "已到上限" : "达到上限") : "部分已满";
    if (hint) rows.push(`<span class="smith-bound">${hint}</span>`);
    return `<small class="smith-forecast">${rows.join("")}</small>`;
  }
  function smithy(g, btn) {
    const { equip, tide } = g.s;
    const limit = g.forgeLimit;
    const outlook = A.forgeOutlook(g);
    const stats = outlook
      .slice(0, 4)
      .map(({ lines: [v], slot }) => v.label + " " + numeral(v.from, slot) + v.unit)
      .join("　");
    const rows = outlook.map((q) => {
      const i = q.slot,
        item = equip[i];
      const maxed = item.plus >= 12;
      const action = q.cost ? (q.unchanged ? "仍强化" : "强化") : maxed ? "已满" : "待扩建";
      const cost = q.cost
        ? q.cost
            .map((n, j) => (n ? `<span data-metal="${j}">${Frost.resources[j]} ${n}</span>` : ""))
            .join("")
        : maxed
          ? item.plus > 12
            ? "保留旧有强化与属性"
            : "已完成全部强化"
          : `铁匠铺总等级达到 ${Math.ceil((item.plus + 1) / 2)} 可强化至 +${item.plus + 1}`;
      const title = mainStats(item) + (q.cost ? " → " + mainStats({ ...item, plus: item.plus + 1 }) : "");
      const extra = q.unchanged ? " · 当前配装的这项属性已满，本次只提升单件数值" : "";
      return `<div class="row" data-forge="${i}" data-frozen="${q.unchanged}">
        ${icon(item, tide)}
        <div><div class="smith-name" title="${title}${extra}">
            <b class="t${item.tier}">${gearName(item)}</b>
            ${i === 0 ? marks(item.plus) : ""}
          </div>
          ${smithLine(q)}
          <small class="smith-cost">${cost}</small></div>
        ${btn("upgradeGear:" + i, action, q.unchanged ? "smith-muted" : "primary", !q.cost)}
      </div>`;
    });
    return `<div class="smith-tools">
      <div><strong>强化上限 +${limit}</strong>　${limit === 12 ? "铁匠铺已达最高等级" : "铁匠铺每升一级，上限提高两阶"}
        <p>${stats}</p>
      </div>
      <nav aria-label="铁匠铺">
        ${btn("openBench", "镶嵌 · 铭文 · 重铸")}
        ${btn("rwWorkshop", "拓印工坊　F8")}
        ${btn("build", "规划城镇")}
      </nav>
    </div>
    <small class="smith-guide">箭头显示单件强化后整套属性的变化，含套装与城镇加成。武器每强化一次，多一道刻纹。</small>
    <div class="smithy">${rows.join("")}</div>
    <small class="smith-guide">远征运回铁矿、符文与金币。从 +3 开始需消耗魂核，可击败 3D 秘境首领取得。</small>`;
  }
  // A shipment can arrive without closing the shop. Update just the cost
  // labels and the existing buttons, preserving focus and scroll position.
  function supply(g, panel) {
    for (const row of panel.querySelectorAll(".smithy [data-forge]")) {
      const gear = g.s.equip[+row.dataset.forge];
      if (!gear) continue;
      const button = row.querySelector("button");
      if (gear.plus >= g.forgeLimit) {
        button.disabled = true;
        button.setAttribute(
          "aria-label",
          gearName(gear) + " · " + row.querySelector(".smith-cost").textContent,
        );
        continue;
      }
      const cost = g.forgeCost(gear);
      const lacking = [];
      for (const el of row.querySelectorAll("[data-metal]")) {
        const i = +el.dataset.metal;
        const name = Frost.resources[i],
          n = cost[i],
          stock = g.s.stock[i];
        const deficit = n - stock;
        const label = name + (deficit > 0 ? " 缺" + deficit : " " + n);
        if (deficit > 0) lacking.push(label);
        el.classList.toggle("warning", deficit > 0);
        el.title = name + "需 " + n + "，现有 " + stock;
        if (el.textContent !== label) el.textContent = label;
      }
      button.disabled = !g.town || lacking.length > 0;
      const reason = lacking.length
        ? lacking.join("，")
        : row.dataset.frozen === "true"
          ? "当前属性已满，本次只提升单件数值"
          : "强化至 +" + (gear.plus + 1);
      button.title = gearName(gear) + " · " + reason;
      button.setAttribute("aria-label", button.title);
    }
  }
  function tile(item, cmd, label, current = false, tide = null) {
    const m = A.profile(item);
    const title =
      slots[item.slot] +
      " · " +
      gearName(item) +
      " · " +
      A.surface(item.slot)[m.polish][0] +
      " · " +
      mainStats(item) +
      (m.weight === undefined ? "" : " · " + A.stations[m.weight] + "配重") +
      (m.skin !== 3 || m.head === undefined ? "" : " · " + A.fletching.styles[m.head].name) +
      (m.edging === undefined ? "" : " · " + A.edging.patterns[m.edging].name) +
      (m.lining === undefined ? "" : " · " + A.lining.patterns[m.lining].name) +
      (m.spring === undefined ? "" : " · 腕簧 " + A.spring.patterns[m.spring].name) +
      (m.rivet ? " · " + A.saddlery.title + " · 侧向飞弹卸力 16–32%" : "") +
      (m.sole === undefined ? "" : " · " + A.traction.plates[m.sole].name) +
      (item.soul ? " · " + FrostSoulbook.itemTitle(item) : "") +
      (m.hallmark ? " · 追猎战徽" : "") +
      (item.locked ? " · 已锁定" : "");
    return `<button type="button" data-act="${cmd}" class="unit-slot quality-${item.tier} ${current ? "chosen" : ""}" title="${title}" aria-label="${title}" aria-pressed="${current}">${icon(item, tide)}
    ${item.locked ? '<span class="pin" aria-label="已锁定">◆</span>' : ""}${item.kit ? '<i class="kit-tab" aria-label="配装保护"></i>' : ""}${m.family ? "<i class='set-dot'></i>" : ""}${item.plus ? "<b>+" + item.plus + "</b>" : ""}
    ${item.soul ? '<i class="soul-diamond" aria-label="已铸魂"></i>' : ""}
    ${sockets(item)}${label ? "<span>" + label + "</span>" : ""}</button>`;
  }
  function paperdoll(s, slot, preview, tools, label, tide, shortcut = true, spar = false) {
    const rack = (side, list) =>
      `<div class="rack ${side}">${list.map((i) => tile(preview[i], "outfit:" + i, "", slot === i, tide)).join("")}</div>`;
    return `<section class="showpiece outfit-preview">${tools}
    <div class="level-banner">Lv.${s.level}　<span>${label}</span></div>
    <canvas id="mannequin" width="974" height="1062" tabindex="0" aria-label="骑士装备。拖动或用左右方向键旋转，滚轮或加减键缩放。放大后可用上下方向键移动，按 0 复位。"></canvas>
    ${shortcut ? FrostReliquary.shortcut(s, tide) : ""}
    ${rack("weapon", [4, 5, 1, 6, 0, 2])}${rack("armor", [10, 8, 7, 11, 3, 9])}
    <div class="rotate"><button data-act="spin:-1" aria-label="向左旋转">↶</button><span>拖动旋转　·　滚轮缩放</span>${spar ? FrostSparringUI.entry : ""}<button data-act="spin:1" aria-label="向右旋转">↷</button></div>
   </section>`;
  }
  // Empty starter slots can contribute a fractional raw value and still
  // move the rounded character total by a different amount. Show the
  // change in this outfit, without implying an uncapped bonus now.
  function firstLine({ g, plan }, piece) {
    const q = A.firstStroke(g, piece, plan);
    if (!q) return "";
    const rises = q.lines
      .map(({ label, from, to, unit }) => ({ label, n: numeral(to - from, q.slot), unit }))
      .filter(({ n }) => n > 0);
    if (!rises.length)
      return (q.lines.length > 1 ? "全抗性" : q.lines[0].label) + "已满 · 强化到 +1 无提升";
    if (rises.length === 3 && rises.every((r) => r.n === rises[0].n))
      rises.splice(0, 3, { ...rises[0], label: "全抗性" });
    const change = rises.map((r) => r.label + " +" + r.n + r.unit).join("　");
    const prefix = g.forgeLimit ? "" : "先建铁匠铺 · ";
    const note = q.conditional || (q.lines.some((r) => r.capped) ? "受上限约束" : "");
    return prefix + "强化到 +1 · " + change + (note ? "<small>" + note + "</small>" : "");
  }
  function info(piece, light = false, tide = null, actions = "", outlook = undefined) {
    const first = outlook && firstLine(outlook, piece);
    const m = A.profile(piece);
    const breakdown = A.sharedBonus(piece)
      ? "基础 " + statText(piece.slot, power(piece)) + " · 附加 " + statText(piece.attr, piece.bonus)
      : "";
    const mods = m.mods.map(FrostHallmarkUI.affix).join("");
    const word = A.words[A.word(m)],
      family = A.sets[m.family];
    return `<article class="dossier quality-${piece.tier}">
     <div class="gear-heading">${icon(piece, tide)}<div><b class="t${piece.tier}">${gearName(piece)}</b><small>${tiers[piece.tier]} · ${slots[piece.slot]}　物等 ${m.level}${m.polish ? " · " + A.surface(piece.slot)[m.polish][0] : ""}${m.weight === undefined ? "" : " · " + A.stations[m.weight] + "配重"}${m.sole === undefined ? "" : " · " + A.traction.plates[m.sole].name}${m.spring === undefined ? "" : " · 腕簧 " + A.spring.patterns[m.spring].name}${m.rivet ? " · " + A.saddlery.title : ""}</small></div></div>
     ${actions}
     <p class="main-line" title="${breakdown}">${first || mainStats(piece)}</p>
     ${FrostHallmarkUI.itemLine(piece)}
     ${FrostSoulbook.itemLine(piece)}
     ${mods ? `<ul>${mods}</ul>` : ""}
     ${piece.tier === 3 ? "<div class='relic-line'>✦ " + relics[piece.slot] + "</div>" : ""}
     ${family ? "<div class='family-line' style='color:" + family.color + "'>◇ " + family.name + " · 套装</div>" : ""}
     <div class="socket-info">${sockets(piece)}<span>${m.holes ? m.stones.length + " / " + m.holes + " 孔" : "尚未开孔"}</span>
     ${word ? "<b>「" + word.name + "」</b>" : ""}</div>
     ${word && !light ? "<small>" + word.effect + "</small>" : ""}
     ${!mods && !light ? "<small>可在工坊开孔并镶嵌符石。收集稀有装备，解锁更多随机词缀。</small>" : ""}
   </article>`;
  }
  function swatches(part, btn) {
    const m = A.profile(part);
    return `<div class="dye-rack">${A.dyes.map(([name, color, rim, , cloth], i) => `<button data-act="finish:${i}" class="${active(m.dye, i)}" title="${name}" aria-label="${name}配色" aria-pressed="${m.dye === i}" style="--base:#${color.toString(16).padStart(6, "0")};--rim:#${rim.toString(16).padStart(6, "0")};--cloth:#${cloth.toString(16).padStart(6, "0")}"><i></i></button>`).join("")}</div>`;
  }
  function finishTools(part) {
    const index = A.profile(part).polish;
    const names = A.surface(part.slot);
    const swatches = names
      .map(
        ([name, desc], i) =>
          `<button class="${active(index, i)}" data-act="polish:${i}" aria-label="${name}" aria-pressed="${i === index}" title="${desc}"><i></i>${name}</button>`,
      )
      .join("");
    return `<div class="surface-choice${part.slot === 8 ? " woven" : ""}" role="group" aria-label="${part.slot === 8 ? "织法" : "表面工艺"}">${swatches}</div>`;
  }
  // The left rack, estimates and practice cut follow the metal in view.
  // Leave the right-hand palette on the unsaved proposal on both sides.
  function comparison(before) {
    const name = before ? "原装" : "试穿";
    const next = before ? "试穿" : "原装";
    return `<span class="fit-side" aria-live="polite">${name}</span>
      <button class="fit-compare" data-act="fitCompare" aria-keyshortcuts="C" aria-label="看${next}"
        title="保持视角与照明，按 C 切换">看${next}<kbd>C</kbd></button>`;
  }
  function wardrobe(g, state, preview, btn, before) {
    const slot = state.slot,
      part = preview[slot],
      old = g.s.equip[slot],
      m = A.profile(part),
      current = A.profile(old);
    const shown = before ? g.s.equip : preview;
    const shield = FrostBrace.form(m.skin, m.edging);
    const board = `持盾 ${shield.arc}° · 转向 ${shield.turn}°/秒<br>每秒耗 ${shield.drain} 臂力 · 承受推力 ${Math.round(shield.transfer * 100)}%`;
    const dirty = m.dye !== current.dye || m.skin !== current.skin || m.polish !== current.polish;
    const masked = FrostLivery.active(g.s)?.parts[slot];
    const hiddenHelmet = slot === 4 && FrostLikeness.read(g.s).helm === 2;
    const honors = g.town && !dirty && !!g.s.bastion.wins[0];
    const explain = honors && slot !== 0 && slot !== 9 && (masked || hiddenHelmet);
    const hint = !g.town
      ? "副本中可以试穿，回到霜港后保存。"
      : hiddenHelmet
        ? "已隐藏头盔。可在骑士面貌中选择全盔或露面盔。"
        : !masked
          ? "工艺、造型和配色免费，随装备保留。"
          : FrostLivery.pair(slot)
            ? "器型随实装，常驻造型保留配色与工艺。"
            : "仅修改实装。停用常驻可显示实装外观。";
    return `<div class="locker">
      <div>
        ${FrostLiveryUI.entry(g.s, btn, FrostLikenessUI.entry(g, btn))}
        <div class="pair">${btn("fitFocus", state.focus ? "查看全身" : "部位特写")}${state.focus ? btn("spin:1", "旋转 45°") : btn("testCut", FrostBallistics.ranged(A.profile(shown[0]).skin) ? "试射武器" : "试挥武器")}</div>
        ${info(shown[slot], false, g.s.tide, "", { g })}
      </div>
      <div class="alter">
        <h3>${before ? "试穿 · " : masked ? "实装 · " : ""}${slots[slot]}　·　${A.dyes[m.dye][0]}<span>${A.surface(slot)[m.polish][0]}</span></h3>
        ${slot ? "" : `<small>更换类型会影响出手速度和伤害</small>`}
        <div class="shapes">${A.names[slot].map((s, i) => btn("form:" + i, s, active(i, m.skin))).join("")}</div>
        ${swatches(part, btn)}
        ${finishTools(part)}
        <div class="pair">${btn("resetFit", "还原", "", !dirty)}${before ? btn("resumeFit", "返回试穿", "primary") : btn("applyFit", masked ? "保存实装" : "保存造型", "primary", !dirty || !g.town)}</div>
        ${dirty && slot === 0 && m.skin !== current.skin ? FrostLoot.changes(g, preview) : ""}
        <p>${explain ? hint : slot === 9 ? board : slot ? "保留强化、词缀、镶孔和套装属性。" : A.weapons[m.skin].detail}</p>
        ${honors ? btn("honors", "战功甲饰　·　已解锁 " + g.s.bastion.wins.filter(Boolean).length + " / 6　›", "wardrobe-honors") : `<small>${hint}</small>`}
      </div>
    </div>`;
  }
  let gripRevision = 0;
  function chooseGrip(g, state, index, piece) {
    const prior = state.grip;
    if (!g.town || piece?.slot !== 0) return null;
    if (
      prior &&
      prior.order === state.order &&
      prior.trial.at === index &&
      prior.trial.stored === state.stored &&
      K.gripReady(g, prior.trial)
    )
      return prior;
    const trial = K.tryGrip(g, index, state.stored);
    if (!trial) return null;
    const inspect = (item) => {
      const equip = g.s.equip.slice();
      equip[0] = item;
      return FrostHallmark.forecast(g, g.assess(equip));
    };
    return {
      trial,
      id: ++gripRevision,
      order: state.order,
      changed: false,
      views: new Map(),
      raw: inspect(piece),
      recut: inspect(trial.next),
    };
  }
  function gripOptions(g, part, setup) {
    if (!setup) return "";
    const { trial, id, changed, raw, recut } = setup;
    const old = A.profile(part),
      name = A.names[0][trial.next.imprint.skin];
    const option = (toggle, label, dps) =>
      `<button data-act="${toggle ? "gripOn" : "gripOff"}:${id}" aria-pressed="${toggle === changed}"><span>${label}</span><b>${dps}</b></button>`;
    const retain = old.head !== undefined && trial.next.imprint.skin !== 3
      ? "箭镞保留，弓型才生效。"
      : "保留本件强化与词缀。";
    const note = changed
      ? `确认后将「${gearName(part)}」免费改为${name}并穿戴。${retain}`
      : "点选兵器试穿，确认改型免费。";
    return `<div class="grip-types" role="group" aria-label="试穿主武器，对首领普攻秒伤">
      <small>${FrostHallmarkUI.boss(g, raw.zone)} · 当前普攻秒伤 ${raw.before.dps}</small>
      <div>
        ${option(false, "原型 · " + A.names[0][old.skin], raw.after.dps)}
        ${option(true, "沿用" + name, recut.after.dps)}
      </div>
      <small id="grip-note" aria-live="polite" title="只改本件兵器类型，保留其工艺与配装引用。配装页沿用各自记录的类型。改型品不参与批量分解。">${note}</small>
    </div>`;
  }
  function bag(g, state, stat, index, filter, btn) {
    const { s } = g,
      stored = state.stored,
      source = L.source(s, state),
      part = source[index],
      old = part && s.equip[part.slot];
    const filters = ["全部", ...slots]
      .map((label, i) => btn("category:" + (i - 1), label, active(filter, i - 1)))
      .join("");
    const ids = L.listed(g, state, filter);
    const cells = ids.map((i) => tile(source[i], "select:" + i, "", index === i, s.tide));
    const empty = Math.max(
      0,
      (filter < 0 && !state.query ? 36 : Math.max(6, Math.ceil(cells.length / 6) * 6)) - cells.length,
    );
    const spare = "<i class='empty-slot'></i>".repeat(empty);
    const count = s.bag.some(FrostHallmark.loose);
    const manual = !stored && !count && FrostSalvage.canChoose(g);
    const move = stored ? "取回" : "存入";
    const limit = stored ? K.carry - s.bag.length : K.capacity - s.kits.chest.length;
    const label = stored ? "私库" : "背包";
    const placeholder = source.length ? "未找到相符装备" : stored ? "私库尚空" : "尚无战利品";
    const extra = source.length
      ? "可按部位、品质、词缀、符石、铭文和魂印名筛选。多个关键词以空格分隔。"
      : stored
        ? "回到背包页，选择需要收藏的装备存入私库。"
        : "在秘境拾取装备，或在工坊按部位锻造套装。";
    const classes = ["原序", "倒序", "品质", "部位", "秒伤", "生存"];
    const shown = state.grip?.changed ? state.grip.trial.next : part;
    const blocked = part && K.wearBlock(g, part.slot);
    const actions = part
      ? `${gripOptions(g, part, state.grip)}
        <div class="pair loot-actions" role="group" aria-label="${gearName(part)}操作">
          ${state.grip?.changed ? `<button data-act="wearGrip:${state.grip.id}" class="primary grip-confirm" aria-describedby="grip-note">改型穿戴</button>` : btn("wear:" + index, "穿戴", "primary", !!blocked)}
          ${btn("lockItem:" + index, part.locked ? "解锁" : "锁定", part.locked ? "active" : "")}
          ${g.town ? btn("relocate:" + index, limit ? move : stored ? "包满" : "库满", "", !limit) : ""}
          ${stored ? "" : btn("scrap:" + index, "分解…", "reclaim", !!part.locked || !!part.kit)}
        </div>
        ${blocked ? `<small class="kit-safe" role="status">${blocked}</small>` : ""}
        ${part.kit ? `<small class="kit-safe">配装保护　${L.references(s, part)}</small>` : ""}`
      : "";
    return `<div class="locker inventory">
    <section>
      <div class="pair depot">${btn("store:0", "背包 " + s.bag.length + "/36", active(stored, false))}${btn("store:1", g.town ? "私库 " + s.kits.chest.length + "/72" : "私库 · 回城", active(stored, true), !g.town)}${FrostHallmarkUI.launch(g, btn)}</div>
      ${
        part
          ? `<div class="comparison">${info(shown, true, s.tide, actions, { g })}</div>
       ${g.town && !stored && part.imprint?.mods.length ? btn("rwFrom:" + index, "拆解拓印预览　›", "compact rw-via", !!part.locked || !!part.kit) : ""}
       <details class="inside compare-old"><summary>已穿戴　<b class="t${old.tier}">${gearName(old)}</b></summary>${info(old, false, s.tide, "", { g })}</details>`
          : `<div class="dossier empty-hint">${icon(filter >= 0 ? filter : 0)}<h3>${placeholder}</h3><p>${extra}</p>${source.length ? btn("clearLoot", "清除筛选") : stored ? btn("store:0", "查看背包") : btn("tab:4", "查看套装")}</div>`
      }</section>
    <section class="loot-shelf">
    <div class="loot-tools"><input id="lootQuery" maxlength="24" type="search" autocomplete="off" spellcheck="false" placeholder="装备、词缀、T阶…" data-submit="findLoot" aria-label="检索装备">${btn("findLoot", "查找")}${btn("sortLoot", classes[state.order], "sort-gear")}</div>
    <div class="filters">${filters}${stored ? btn("clearLoot", "清除筛选", "", !state.query && filter === -1) : btn("scrap:-1", manual ? "逐件挑选" : "批量分解", "", !count && !manual)}</div>
    ${part ? L.offer(g, state, part) : ""}
    <div class="loot-grid" role="region" aria-label="${label}物品" tabindex="0">${cells.join("")}${spare}</div>
    <div class="depot-foot"><small>${state.query || filter >= 0 ? btn("clearLoot", "显示全部", "compact") : "共 " + ids.length + " 件"}</small>
    ${g.town && ids.length ? btn("relocate:-1", ids.length > limit ? "对侧仅余 " + limit + " 格" : move + "所示 " + ids.length + " 件", "compact", ids.length > limit) : ""}</div>
    ${part ? `<div class="kit-delta">${FrostHallmarkUI.gains(g, stat, state.order)}${FrostLoot.delta(g, stat, s, "暮林近卫")}</div>` : `<small>◆ 锁定　·　青签为配装保护。${stored ? "私库物品不会被分解。" : "批量分解默认保留稀有及以上装备。"}</small>`}
    </section></div>`;
  }

  function sheet(g, btn) {
    const s = g.s,
      a = g.attributes,
      m = a.m,
      points = A.free(s),
      sample = A.estimate(a, FrostFencing.preview(s));
    const excess = FrostFittings.waste(a).map((v) => v.name + " " + v.extra + "%");
    const mult = (n) => trim(n * 100) + "%";
    const bonus = (n) => "+" + trim(n) + "%";
    const statsGroup = (title, entries) =>
      `<section><h3>${title}</h3><div class="stats-block">${entries.map(stats).join("")}</div></section>`;
    const matchups = Frost.zones
      .map((z, i) => {
        const target = FrostHallmark.opponent(g, i);
        const name = i === 6 ? FrostConvoy.routes[target.armor].name + "海眼"
          : i === 8 || i === g.zone ? FrostHallmarkUI.boss(g,i) : z.name;
        return `<tr><th>${name}</th><td>${A.estimate(a, FrostFencing.preview(s), i, 2, target).dps}</td>${[0, 1, 2, 3]
            .map((j) => {
              const value = A.resistance(i, target, j);
              return `<td class="${value > 0 ? "down" : value < 0 ? "up" : ""}">${value}%</td>`;
            })
            .join("")}</tr>`;
      })
      .join("");
    return `<div class="traits">
     ${s.company.banner >= 0 ? `<small class="center">战旗 · ${FrostCompany.inscription(s.company)}</small>` : ""}
     ${FrostFolk.duty(s, [0, 2, 3]) ? `<small class="center">值守 · ${FrostFolk.duty(s, [0, 2, 3])}</small>` : ""}
     ${g.provision ? `<small class="center">军需 · ${g.provision.name}　${g.provision.text}</small>` : ""}
     <div class="aptitudes">${A.attributes.map(([name, hint], i) => btn("train:" + i, `<b>${name}　${s.arsenal.points[i]}</b><small>${hint}</small>`, "", !points || !g.town)).join("")}</div>
     <div class="reset-training"><small>每级获得 2 点，回城后点击上方属性投入。剩余 <strong>${points}</strong> 点</small>${g.town ? btn("battles", "战斗记录　F9") : ""}${btn("untrain", "重置 · 35 金币", "", !g.town || !s.arsenal.points.some(Boolean))}</div>
     ${excess.length ? `<small class="tf-totals">超出上限的部分不生效　${excess.join(" · ")}</small>` : ""}
     <div class="traits-body">
     ${statsGroup("普攻与法术", [
       ["普攻伤害", sample.min + "–" + sample.max],
       [FrostFencing.weapon(s) === 6 ? "第三击合计" : "第三击", sample.finisher],
       ...(FrostFencing.weapon(s) === 5
         ? [
             ["戟尖伤害", sample.tipMin + "–" + sample.tipMax],
             ["戟尖破防力", mult(A.pressure(a) * 1.5)],
           ]
         : []),
       ...(FrostFencing.weapon(s) === 6
         ? [
             ["交叉 · 第一刀", Math.round(sample.finisher * 0.475)],
             ["交叉 · 第二刀", Math.round(sample.finisher * 0.525)],
           ]
         : []),
       ["攻击间隔", sample.step.toFixed(3) + " 秒"],
       ...(a.weapon.name === A.weapons[3].name
         ? [
             ["长弓箭镞", A.fletching.styles[a.head].name],
             ["普攻初速", A.fletching.launch(a.head, 1, false).speed.toFixed(1) + " 米/秒"],
           ]
         : []),
       ...(a.edging
         ? [
             ["盾缘", A.edging.describe(a.edging).name],
             [
               "改造件耗力 / 推力",
               Math.round(A.edging.describe(a.edging).effort * 100) +
                 "% / " +
                 Math.round(A.edging.describe(a.edging).push * 100) +
                 "%",
             ],
             ["持盾耗力 / 转向", FrostBrace.plate(g).drain + " / " + FrostBrace.plate(g).turn + "° 每秒"],
           ]
         : []),
       ...(a.spring
         ? [
             ["护手腕簧", A.spring.patterns[a.spring].name],
             ["蓄力咬合", FrostMainspringUI.range(a.spring)],
             ["咬合净耗", FrostFencing.cost - A.spring.patterns[a.spring].on.refund + " 战意"],
           ]
         : []),
       ...(a.rivet ? [["肩甲缀片", A.saddlery.title], ["侧向飞弹卸力", "16–32%"]] : []),
       ...(a.lining
         ? [
             ["胸甲护衬", A.lining.patterns[a.lining].name],
             ["横扫 / 下劈 / 突刺", A.lining.patterns[a.lining].rates.join("% / ") + "%"],
             ["满程回弹", A.lining.patterns[a.lining].seconds + " 秒"],
           ]
         : []),
       ...(a.sole
         ? [
             ["靴底", A.traction.plates[a.sole].name],
             ["脚下地面", treadInfo(g, true)],
             ["步速", (a.speed * A.traction.step(g)).toFixed(2) + " 米/秒"],
             ["受击滑移", (A.traction.sample(g)[1] > 0 ? "+" : "") + A.traction.sample(g)[1] + "%"],
           ]
         : []),
       ...(a.balance.fitted ? [["武器配重", A.stations[a.balance.band]]] : []),
       ["普攻属性", FrostFencing.weapon(s) === 4 ? "雷霆" : "物理"],
       [
         "锁定距离",
         (FrostBallistics.reach(FrostFencing.weapon(s)) || FrostTechniques.lock(FrostFencing.weapon(s))) +
           " 米",
       ],
       ["暴击伤害", mult(a.critDamage)],
       ["物理加成", bonus(m.steel)],
       ["法术加成", bonus(m.magic)],
       ["火 / 冰 / 雷", trim(m.fire) + " / " + trim(m.ice) + " / " + trim(m.storm) + "%"],
       ["元素穿透", bonus(m.pierce)],
       ["破防力", mult(A.pressure(a))],
       ...(FrostFencing.weapon(s) === 4
         ? []
         : [
             ["甲扣基础磨损", FrostArmor.forms[FrostFencing.weapon(s)][0] + " / 100"],
             ["穿隙 · 物理", bonus(FrostArmor.bonus(FrostFencing.weapon(s), m.expose))],
           ]),
       ["首领与精英", bonus(m.giant)],
       ["破防增伤", bonus(23 + m.expose * 1.23)],
       ["敌生命低于 25%", bonus(m.finish)],
     ])}
     ${statsGroup("防护与恢复", [
       ["护甲", a.armor],
       ["物理减伤", mult(A.mitigation(a, g.vigil?.chapter ?? Math.max(0, g.zone), g.rank, 0))],
       ["格挡率", mult(a.block)],
       ["持盾臂力", FrostShieldRush.freeHand(FrostFencing.weapon(s)) ? FrostBrace.capacity(a) : "仅短架挡"],
       ["火 / 冰 / 雷抗", a.resistances.slice(1).map(trim).join(" / ") + "%"],
       ["近战吸血", mult(a.leech)],
       ["每秒回血", trim(m.regen)],
       ["每秒回魔", trim(a.gain)],
       ["普攻回魔", 6 + m.drain],
       ["受击反伤", bonus(m.thorns)],
       ["疾步间隔", trim(g.cooldown(4)) + " 秒"],
       ["战技冷却缩短", mult(1 - a.cooldown)],
       ["寻宝 / 金币", m.luck + " / " + m.wealth + "%"],
     ])}
     </div>
     <details class="inside"><summary>按首领抗性估算连续普攻秒伤</summary>
       <table class="matchups"><thead><tr>${["目标", "秒伤", ...A.schools].map((s) => "<th>" + s + "</th>").join("")}</tr></thead><tbody>${matchups}</tbody></table>
       <small>按满血常态、连续三击和平均暴击估算，不含阶段减伤、反击、战印、祝福与灼烧。负抗性为弱点。海眼与守夜按当前航线与章节估算，城内以榆木湾和末夜为准。格挡减免 61%，吸血每击不超过最大生命的 2.2%。</small>
     </details></div>`;
  }
  // Shoot every cut at precisely the same location. Selecting a cut
  // changes only the preview; no inventory write occurs on the bench.
  const beadTargets = ["上沿", "下沿", "右侧", "擦边", "盾心"];
  function rimProbe(skin, state, id) {
    const xy = state.rimAim || FrostGuardFace.gauges[skin][state.rimTest ?? 1];
    const hits = A.edging.patterns.map((p, i) => FrostGuardFace.proof(skin, i, xy));
    const hit = hits[id];
    return { xy, hits, point: [xy[0], xy[1], hit?.z ?? 0.104], hit };
  }
  function place(hit) {
    return hit ? (hit.edging ? A.edging.describe(hit.edging).short : hit.rim ? "盾缘" : "盾面") : "穿过";
  }
  const position = ([x, y]) => {
    const dx = Math.round(x * 100),
      dy = Math.round(y * 100);
    const a = dx ? (dx > 0 ? "右" : "左") + Math.abs(dx) : "";
    const b = dy ? (dy > 0 ? "上" : "下") + Math.abs(dy) : "";
    return !a && !b ? "正中" : a + (a && b ? " " : "") + b + " 厘米";
  };
  function takeAim(state, skin, id, x, y) {
    state.rimAim = [x, y];
    const probe = rimProbe(skin, state, id);
    const root = document.querySelector(".rim-bench");
    if (root) {
      root.querySelectorAll("[data-stop]").forEach((v, i) => {
        v.textContent = place(probe.hits[i]);
        v.classList.toggle("hit", !!probe.hits[i]);
      });
      root.querySelectorAll(".sole-floor button").forEach((el) => el.setAttribute("aria-pressed", "false"));
      root.querySelector(".bead-point").textContent = position(probe.xy);
    }
    return probe;
  }
  function rimBench(g, state, stat, btn, pay, proposal, probe) {
    const E = A.edging,
      id = stat.edging,
      actual = E.worn(g);
    const piece = g.s.equip[9],
      skin = A.profile(piece).skin;
    const fitted = piece.imprint?.edging !== undefined;
    const need = !fitted && E.cost.some((n, i) => n > g.s.stock[i]);
    const cost = !g.town
      ? "在霜港可加工"
      : fitted
        ? "支架已装 · 更换免费"
        : (need ? "材料不足" : "首装") + "　" + pay(E.cost);
    const note = proposal ? proposal.summary : fitted ? "选择盾缘试装" : "首装后，本盾可免费换边";
    const buttons = beadTargets
      .map(
        (label, i) =>
          `<button data-act="rimTest:${i}" aria-pressed="${!state.rimAim && i === (state.rimTest ?? 1)}">${label}</button>`,
      )
      .join("");
    const rows = E.patterns
      .map((p, j) => {
        const on = j === actual,
          chosen = j === id;
        const b = FrostBrace.form(skin, j);
        const hit = probe.hits[j];
        return `<button class="weight-choice${chosen ? " selected" : ""}" data-act="${on ? "decline" : "edging:" + j}" aria-pressed="${chosen}" title="${p.use} · 防护 ${b.arc}°" ${on && !proposal ? "disabled" : ""}>
        <strong>${p.name}${on ? "<i>现</i>" : ""}</strong>
        <span>${b.drain}</span><span>${b.turn}°</span><span>${Math.round(p.effort * 100)} / ${Math.round(p.push * 100)}%</span>
        <span data-stop="${j}" class="${hit ? "hit" : ""}">${place(hit)}</span></button>`;
      })
      .join("");
    const pattern = E.patterns[id],
      board = FrostBrace.form(skin, id);
    const caption = proposal ? "试装" : fitted ? "已装" : "原装";
    const free = FrostShieldRush.freeHand(A.profile(g.s.equip[0]).skin);
    return `<section class="weight-bench rim-bench">
      <div class="bench-bar">${recipeTabs(btn, 6)}<div class="weight-actions">${btn("fitFocus", state.focus ? "全身" : "特写")}</div></div>
      <div class="balance-readout">${icon(piece, g.s.tide)}<div><b class="t${piece.tier}">${gearName(piece)}　·　${pattern.name}</b>
      <small>${caption}　${pattern.use}　·　防护 ${board.arc}°</small></div></div>
      <div class="weight-table" role="group" aria-label="盾缘改造">
        <div class="weight-label"><span>盾缘</span><span>耗力/秒</span><span>转向/秒</span><span title="只有命中改造件时才影响承受的冲击">受击耗力 / 推力</span><span>落点</span></div>${rows}
      </div>
      <div class="sole-floor" role="group" aria-label="试射落点"><b>试射</b>${buttons}<small class="bead-point" aria-live="polite">${position(probe.xy)}</small></div>
      <div class="weight-result"><div>${cost}<small>${note}</small></div>
        <div class="weight-actions">${btn("decline", "取消", "", !proposal)}${btn("temper", fitted ? "确认换边" : "确认安装", "primary", !g.town || !proposal || need)}</div>
      </div>
      <small class="weight-help">${!free ? "<strong>主手需双手，实战无法持盾。</strong>" : state.focus ? "<strong>点盾面</strong> 自选落点，拖动旋转。" : "切换特写可点选落点。"}用直径 3 厘米弹丸垂直试射。受击倍率只影响改造件。</small>
    </section>`;
  }
  function padBench(g, state, stat, btn, pay, proposal) {
    const L = A.lining,
      id = stat.lining,
      actual = L.worn(g);
    const piece = g.s.equip[1],
      fitted = piece.imprint?.lining !== undefined;
    const need = !fitted && L.cost.some((n, i) => n > g.s.stock[i]);
    const pattern = L.patterns[id];
    const attack = state.pressTest ?? 0;
    const [first, again] = L.proof(id, attack);
    const cost = !g.town
      ? "回到霜港后可加工"
      : fitted
        ? "支架已装 · 更换免费"
        : (need ? "材料不足" : "首装") + "　" + pay(L.cost);
    const caption = proposal ? "试装" : fitted ? "已装" : "原装";
    const rows = L.patterns
      .map((p, j) => {
        const on = j === actual,
          chosen = j === id;
        const gauges = p.rates
          .map(
            (v, k) =>
              `<span class="pad-rate${k === attack ? " current" : ""}" style="--rate:${v * 2}%">${v ? v + "%" : "—"}</span>`,
          )
          .join("");
        return `<button class="weight-choice${chosen ? " selected" : ""}" data-act="${on ? "decline" : "lining:" + j}" aria-pressed="${chosen}" title="${p.note}" ${on && !proposal ? "disabled" : ""}>
        <strong>${p.name}${on ? "<i>现</i>" : ""}</strong>${gauges}<span>${p.seconds ? p.seconds.toFixed(1) + " 秒" : "—"}</span></button>`;
      })
      .join("");
    const buttons = L.moves
      .map(
        (name, k) =>
          `<button data-act="padTest:${k}" title="试打两次${name}" aria-pressed="${k === attack}">${name}</button>`,
      )
      .join("");
    const swap = proposal ? proposal.summary : fitted ? "选择一种护衬试装" : "仅本件胸甲享受免费换衬";
    return `<section class="weight-bench pad-bench">
      <div class="bench-bar">${recipeTabs(btn, 5)}<div class="weight-actions">${btn("fitFocus", state.focus ? "全身" : "特写")}</div></div>
      <div class="balance-readout">${icon(piece, g.s.tide)}<div><b class="t${piece.tier}">${gearName(piece)}　·　${pattern.name}</b><small>${caption}　${pattern.note}</small></div></div>
      <div class="weight-table" role="group" aria-label="胸甲护衬">
        <div class="weight-label"><span>护衬</span><span>横扫</span><span>下劈</span><span>突刺</span><span>回弹</span></div>${rows}
      </div>
      <div class="sole-floor pad-demonstration" role="group" aria-label="试打两击"><b>试打</b>${buttons}<span aria-live="polite">损血 <strong>${first.left} → ${again.left}</strong>　卸力 ${Math.round(first.travel * 100)}%</span></div>
      <div class="weight-result" aria-live="polite"><div>${cost}<small>${swap}</small></div>
        <div class="weight-actions">${btn("decline", "取消", "", !proposal)}${btn("temper", fitted ? "确认换衬" : "确认安装", "primary", !g.town || !proposal || need)}</div>
      </div>
      <small class="weight-help"><strong>同处两击</strong>　每击 30 点，间隔 0.55 秒。减伤和卸力按正中首击估算，背袭和重击效果降低。</small>
    </section>`;
  }
  function testPad(view, state) {
    const id = view.inspection?.lining;
    if (!id) return;
    const pair = A.lining.proof(id, state.pressTest);
    const duration = A.lining.patterns[id].seconds + A.lining.delay + 0.24;
    view.inspection.replay(
      (u) => ({
        x: 0,
        z: 0,
        swing: 0,
        walk: 0,
        stun: 0,
        dash: 0,
        flash: 0,
        padding: A.lining.sample(pair, u * duration - 0.13),
      }),
      duration,
    );
  }
  const angling = [0, 35, 60];
  function headBench(g, state, sample, btn, pay) {
    const C = A.fletching;
    const { id, target, angle, ordinal } = sample;
    const piece = g.s.equip[0],
      profile = A.profile(piece);
    const current = profile.head ?? 0;
    const bow = profile.skin === 3;
    const fitted = profile.head !== undefined;
    const need = !fitted && C.cost.some((n, i) => n > g.s.stock[i]);
    const hint = !bow
      ? "试装长弓 · 当前为" + A.names[0][profile.skin]
      : !g.town
        ? "回到霜港后可加工"
        : fitted
          ? "箭匣已装 · 更换免费"
          : (need ? "缺材料" : "首装") + "　" + pay(C.cost);
    const summary = bow
      ? id === current
        ? "选择箭镞试装"
        : C.styles[current].name + " → " + C.styles[id].name
      : "换弓免费，保留强化与词缀";
    const choice = (act, labels, i) =>
      labels
        .map((name, k) => `<button data-act="${act}:${k}" aria-pressed="${i === k}">${name}</button>`)
        .join("");
    const rows = C.styles
      .map((h, j) => {
        const shot = C.launch(j, ordinal === 2 ? 4 : ordinal ? 3 : 1, ordinal === 2);
        const p = C.trial(j, target, angle, shot.count);
        const selected = j === id,
          installed = j === current;
        return `<button class="weight-choice${selected ? " selected" : ""}" data-act="${installed ? "decline" : "head:" + j}" data-head="${j}" aria-pressed="${selected}" title="${h.note}　攻盾 ${Math.round(h.shield * 100)}%"${installed && selected ? " disabled" : ""}>
      <strong>${h.name}${installed && bow ? "<i>现</i>" : ""}</strong>
      <span>${Math.round(p.harm * 100)}%</span><span>${Math.round(p.force * 100)}%</span>
      <span>${shot.count}</span><span data-effect="${p.result}">${C.labels[p.result]}</span></button>`;
      })
      .join("");
    const selected = C.styles[id],
      shot = C.launch(id, ordinal === 2 ? 4 : ordinal ? 3 : 1, ordinal === 2);
    const p = C.trial(id, target, angle, shot.count);
    const verdict =
      p.result === "pin"
        ? "入深 " + Math.round(p.depth * 100) + " 厘米"
        : p.result === "exit"
          ? "下一击保留 " + Math.round(selected.through * 100) + "% 威力"
          : C.labels[p.result] + " · 到此停止";
    return `<section class="weight-bench arrow-bench" data-bow="${Number(bow)}" data-preview="${id}">
      <div class="bench-bar">${recipeTabs(btn, 7)}<div class="weight-actions">${btn("fitFocus", state.focus ? "全身" : "特写")}</div></div>
      <div class="balance-readout">${icon(A.styled(piece, 3, profile.dye), g.s.tide)}<div><b>${selected.name}　·　${shot.speed.toFixed(1)} 米/秒</b>
      <small>${selected.note}</small></div></div>
      <div class="sole-floor" role="group" aria-label="试射材质"><b>靶面</b>${choice(
        "headFace",
        C.targets.map((q) => q[0]),
        target,
      )}</div>
      <div class="sole-floor" role="group" aria-label="入射角和射击方式"><b>角度</b>${choice(
        "headAngle",
        angling.map((q) => q + "°"),
        angling.indexOf(angle),
      )}<i></i>${choice("headShot", ["首箭", "连招三", "满蓄"], ordinal)}</div>
      <div class="weight-table" role="group" aria-label="箭镞试装"><div class="weight-label"><span>箭镞</span><span>伤害</span><span>推力</span><span title="理论最大命中数，遇到偏转或盾牌提前停止">最多命中</span><span>首个靶</span></div>${rows}</div>
      <div class="arrow-proof"><span aria-live="polite">${C.targets[target][0]} ${angle}° · ${verdict}</span>${btn("headFire", "试射慢放")}</div>
      <div class="weight-result"><div>${hint}<small>${summary}</small></div><div class="weight-actions">
      ${btn("decline", "取消", "", id === current)}
      ${bow ? btn("temper", fitted ? "确认换箭" : "安装箭匣", "primary", !g.town || current === id || need) : btn("fitBow", "换成长弓", "primary", !g.town)}
      </div></div>
      <small class="weight-help">以原装箭为 100%，只比较箭镞修正。0° 为垂直命中。</small>
    </section>`;
  }
  const recipes = ["镶嵌", "铭文", "重铸", "配重", "靴底", "护衬", "盾缘", "箭镞", "腕簧"];
  const recipeTabs = (btn, current) =>
    '<div class="tabs bench-tabs">' +
    recipes.map((s, i) => btn("recipe:" + i, s, active(i, current))).join("") +
    "</div>";
  // Project a different travelling mass without moving the real item,
  // changing its inscription, or mutating cached combat attributes.
  function counterweights(g, state, stat, btn, pay) {
    const piece = g.s.equip[0],
      current = A.profile(piece);
    const b = stat.balance,
      actual = current.weight ?? 2;
    const spec = FrostFencing.preview(g.s),
      id = current.skin;
    const selected = state.operation?.act === "weight" ? A.quote(g, 0, "weight", state.operation.n) : null;
    const amount = selected?.cost || (current.weight === undefined ? A.fittingCost : []);
    const expensive = amount.some((n, i) => n > g.s.stock[i]);
    const ranged = FrostBallistics.ranged(id);
    const rows = A.stations
      .map((name, i) => {
        const statAt = { ...stat, balance: A.balance(id, i) };
        const sample = A.estimate(statAt, spec);
        const isCurrent = i === actual,
          chosen = i === b.band;
        const tag = isCurrent ? "当前" : chosen ? "试装" : "";
        const hint = isCurrent && current.weight === undefined ? "原装" : tag;
        const cells = `<strong>${name}<i>${hint}</i></strong>
        <span>${sample.step.toFixed(3)} 秒</span><span>${sample.min}–${sample.max}</span><span>${Math.round(100 * A.pressure(statAt))}%</span><span>${sample.dps}</span>`;
        return `<button class="weight-choice${chosen ? " selected" : ""}" data-act="${isCurrent ? "clearWeight" : "weight:" + i}" aria-pressed="${chosen}" ${isCurrent && !selected ? "disabled" : ""}>${cells}</button>`;
      })
      .join("");
    const desc =
      id === 3
        ? "上下弓臂各一枚"
        : id === 6
          ? "左右刃各一枚"
          : b.y < 0
            ? "柄尾侧"
            : id === 4
              ? "杖首侧"
              : "握把前方";
    const span = Math.round(Math.abs(b.y) * 100);
    const force = Math.round((b.inertia - 1) * 100);
    const cap = selected ? "预览" : current.weight === undefined ? "原装" : "已装";
    const zone = b.bandRange;
    const bandHelp = zone
      ? `<strong>发力区 ${zone.low.toFixed(2)}–${zone.high.toFixed(2)} 米</strong>　削韧和甲扣磨损 +${zone.pressure}%，回震 −26%。首装后免费调整。`
      : "越靠近握把出手越快，越靠近外端单击越重。配重随武器保存，首装后免费调整。";
    const spin = `<div class="weight-actions">${btn("fitFocus", state.focus ? "全身" : "特写")}${btn("testCut", ranged ? "试射三连" : "试挥三连")}</div>`;
    return `<section class="weight-bench">
    <div class="bench-bar">${recipeTabs(btn, 3)}${spin}</div>
    <div class="balance-readout">
      ${icon(piece, g.s.tide)}
      <div><b class="t${piece.tier}">${gearName(piece)}</b><small>${cap} · ${A.stations[b.band]}　${b.fitted ? desc + " " + span + " cm" : "未安装配重"}</small></div>
      <div class="mass-scale" aria-label="转动惯量相对原装 ${force}%">
        <div aria-hidden="true">${A.stations.map((_, i) => `<i class="${b.band === i ? "selected" : ""}"></i>`).join("")}</div>
        <small>转动惯量 ${force > 0 ? "+" : ""}${force}%</small>
      </div>
    </div>
    <div class="weight-table" role="group" aria-label="五档普攻配重" title="按暮林近卫估算，单击按非暴击计算，秒伤计入第三击与平均暴击。">
      <div class="weight-label"><span>档位</span><span>间隔</span><span>单击伤害</span><span>破防力</span><span>秒伤</span></div>${rows}
    </div>
    <div class="weight-result" aria-live="polite">
      <div>${!g.town ? "回到霜港后可加工" : current.weight === undefined ? (expensive ? "首装缺材料" : "首装") + "　" + pay(amount) : "已安装 · 调整免费"}
      <small>${!selected ? "选择档位试装" : A.stations[actual] + " → " + A.stations[b.band]}　·　仅影响普攻${ranged ? "" : "和交锋"}</small></div>
      <div class="weight-actions">${btn("decline", "取消", "", !selected)}${btn("temper", current.weight === undefined ? "确认安装" : "确认调整", "primary", !selected || expensive || !g.town)}</div>
    </div>
    <small class="weight-help">${bandHelp}</small>
    </section>`;
  }
  function bootBench(g, state, stat, btn, pay, proposal) {
    const T = A.traction,
      key = state.floor ?? 0;
    const worn = g.s.equip[3],
      current = T.worn(g),
      id = stat.sole;
    const fitted = worn.imprint?.sole !== undefined;
    const expensive = !fitted && T.cost.some((n, i) => n > g.s.stock[i]);
    const ground = T.grounds[key],
      active = T.plates[id];
    const base = g.cooldown(4) / T.dash(g);
    const desc = proposal ? "试装" : fitted ? "已装" : "原装";
    const groundButtons = T.grounds
      .map(
        ({ name, label }, j) =>
          `<button data-act="footing:${j}" title="${label}" aria-pressed="${j === key}">${name}</button>`,
      )
      .join("");
    const rows = T.plates
      .map((p, j) => {
        const [pace, slide, wait] = T.row(j, key),
          here = j === current,
          chosen = id === j;
        const speed = (stat.speed * T.factor(pace)).toFixed(2);
        const cooldown = (base * T.factor(wait)).toFixed(2);
        const cm = Math.round((600 / FrostPhysics.drag) * T.factor(slide));
        const title = p.name + " · " + p.note;
        return `<button class="weight-choice${chosen ? " selected" : ""}" data-act="${here ? "decline" : "sole:" + j}" aria-pressed="${chosen}" title="${title}" ${here && !proposal ? "disabled" : ""}>
        <strong>${p.name}${here ? "<i>现</i>" : ""}</strong><span>${speed}</span>
        <span class="glide"><small><i style="width:${Math.min(100, cm / 0.64)}%"></i></small><b>${cm}</b></span>
        <span>${cooldown}</span></button>`;
      })
      .join("");
    const cost = !g.town
      ? "回到霜港后可加工"
      : fitted
        ? "已安装 · 更换免费"
        : (expensive ? "材料不足" : "首装") + "　" + pay(T.cost);
    const flip = state.focus ? btn("flipSole", state.underside ? "查看侧面" : "翻看靴底") : "";
    const choose = btn("fitFocus", state.focus ? "全身" : "特写");
    const change = proposal ? proposal.summary : fitted ? "选择新靴底试装" : "首装后这双靴可免费换底";
    return `<section class="weight-bench boot-bench">
     <div class="bench-bar">${recipeTabs(btn, 4)}<div class="weight-actions">${flip + choose}</div></div>
     <div class="balance-readout">${icon(worn, g.s.tide)}<div><b class="t${worn.tier}">${gearName(worn)}　·　${active.name}</b>
      <small>${desc}　${active.note}</small></div><canvas width="128" height="128" id="proofPrint" aria-label="${active.name}足迹"></canvas></div>
     <div class="sole-floor" role="group" aria-label="预览地面">${groundButtons}<small>${ground.label}</small>${btn("testSole", g.s.sound ? "试听脚步" : "音效已关", "test-sole", !g.s.sound)}</div>
     <div class="weight-table" role="group" aria-label="战靴改装">
      <div class="weight-label"><span>靴底</span><span>移速 米/秒</span><span>滑移 厘米</span><span>疾步冷却 秒</span></div>${rows}
     </div>
     <div class="weight-result" aria-live="polite"><div>${cost}<small>${change}</small></div>
      <div class="weight-actions">${btn("decline", "取消", "", !proposal)}${btn("temper", fitted ? "确认换底" : "确认安装", "primary", !g.town || !proposal || expensive)}</div>
     </div>
     <small class="weight-help"><strong>初速 6 米/秒</strong>　滑移按平地无阻挡估算。实战以脚下地面为准。</small>
    </section>`;
  }
  function treadInfo(g, short = false) {
    const T = A.traction,
      id = T.worn(g);
    if (!id) return "";
    const material = T.paving(g, g.h.x, g.h.z);
    const name = T.label(material);
    const [pace, slide] = T.row(id, T.group(material));
    if (short) return name;
    return `${T.plates[id].name} · ${name}　移速 ${(g.attributes.speed * T.factor(pace)).toFixed(2)} 米/秒<br>受击滑移 ${slide > 0 ? "+" : ""}${slide}%　疾步冷却 ${g.cooldown(4).toFixed(2)} 秒`;
  }
  function receipt(g, slot, op, btn, pay) {
    if (!op) return "";
    const q = A.quote(g, slot, op.act, op.n);
    if (!q) return "";
    const old = A.word(g.s.equip[slot].imprint);
    const word = A.word(q.next),
      warn = old >= 0 && old !== word ? "原铭文「" + A.words[old].name + "」将失效。" : "";
    const ability = word >= 0 && word !== old ? "「" + A.words[word].name + "」" + A.words[word].effect : "";
    const disabled = !g.town || q.cost.some((n, i) => n > g.s.stock[i]);
    const preview = g.s.equip.slice();
    preview[slot] = { ...preview[slot], imprint: q.next };
    return `<section class="bill"><strong>${q.summary}</strong><small>${warn}${ability}</small>
     ${op.act === "bore" ? "" : FrostLoot.changes(g, preview)}
     <div class="estimate">${pay(q.cost) || "无需额外材料"}</div>
     <div class="pair">${btn("decline", "取消")}${btn("temper", "确认加工", "primary", disabled)}</div></section>`;
  }
  function workbench(g, state, btn, pay) {
    const piece = g.s.equip[state.slot],
      m = A.profile(piece);
    const w = A.words[A.word(m)];
    const reserve = g.s.arsenal.stones;
    const stones = A.stones
      .map(([name, hint, , , ink], i) =>
        btn(
          "setStone:" + i,
          `<span style="color:${ink}">${name}</span> ×${reserve[i]}<small>${hint}</small>`,
          "",
          m.holes <= m.stones.length || !g.town,
        ),
      )
      .join("");
    const fitted = Array.from({ length: 3 }, (_, i) => {
      const k = m.stones[i],
        filled = k !== undefined,
        open = i < m.holes;
      return btn(
        filled ? "removeStone:" + i : "bore",
        filled
          ? `<span style="color:${A.stones[k][4]}">${A.stones[k][0]}</span><small>取回</small>`
          : open
            ? "空孔"
            : "＋ 开孔",
        "",
        !g.town || (!filled && i !== m.holes),
      );
    }).join("");
    const inscription = A.words
      .map((w, i) =>
        btn(
          "letter:" + i,
          `<b>${w.name}　<span>${w.code.map((k) => A.stones[k][0]).join(" · ")}</span></b><small>${w.effect}</small>`,
          "",
          !!m.stones.length || w.code.length > m.holes || !g.town,
        ),
      )
      .join("");
    const refine = m.mods
      .map((mod, i) => btn("refine:" + i, `${A.describe(mod)} <span>重铸 ›</span>`, "", !g.town))
      .join("");
    let area = "";
    if (state.recipe === 1)
      area = `<small>空孔数量足够时可直接铭刻。顺序决定效果，重复铭文只激活一次。</small><div class="words">${inscription}</div>`;
    else if (state.recipe === 2)
      area = `<h3>重铸词缀</h3><small>挑选一条词缀，预览并替换。其余词缀、强化和铭文不变。每第三次需额外 1 个魂核。</small>
     <div class="refine">${refine || "<p>这件装备还没有能重铸的词缀。魔法及以上掉落通常带有词缀。</p>"}</div>`;
    else
      area = `<h3>符石匣</h3><div class="stones">${stones}</div><small>从左到右镶入，点击已嵌入的符石可以完整取回。库存用尽时，可用 2 铁矿、1 符文和 9 金币制作一颗。</small>`;
    return `<div class="locker"><div>${info(piece, true, g.s.tide, "", { g })}
     <div class="sockets">${fitted}</div>
     ${w ? `<p class="magic">${w.name}　·　${w.effect}</p>` : "<small>每件装备最多三孔。选中左侧部位切换装备。</small>"}
     ${btn("forge", "强化装备　›", "cta", !g.town)}
     ${g.town ? btn("rwWear:" + state.slot, "铭刻词缀　·　灯髓 " + g.s.delve.wax, "cta rw-via") : ""}</div>
     <section>${recipeTabs(btn, state.recipe)}
     ${receipt(g, state.slot, state.operation, btn, pay)}
     ${area}</section></div>`;
  }
  function collections(g, state, btn, pay) {
    const counts = g.attributes.counts;
    const id = state.family,
      name = A.sets[id],
      slot = state.slot;
    const cost = A.craftCost(id);
    const open = g.clears(id - 1) > 0;
    const available = FrostFittings.stock(g.s, id);
    const choices = A.sets
      .slice(1)
      .map((s, i) => btn("family:" + (i + 1), s.name + "　" + counts[i + 1], active(i + 1, id)))
      .join("");
    const target = `<div class="pattern">${icon(slot)}<div><small>定向锻造</small><b style="color:${name.color}">${name.name} · ${slots[slot]}</b></div></div>`;
    const powers = name.powers
      .map(
        ([line], i) =>
          `<p class="${counts[id] >= 2 * (i + 1) ? "up" : ""}"><b>${2 * (i + 1)} 件</b>${line}</p>`,
      )
      .join("");
    return `<div class="collection">
    <div class="tabs">${choices}</div>
    <div class="locker">
    <div><h3 style="color:${name.color}">${name.name}　穿戴 ${available.worn} 件</h3>${powers}
    ${FrostFittingsUI.entry(g, available, btn)}
    </div><div class="patterns">${target}
    <p>点击人偶旁的部位可换图样。固定产出稀有或传说品质，词缀随机，带 2 至 3 孔。</p>
    <small>${open ? "已解锁 · " + Frost.zones[id - 1].name : "通关「" + Frost.zones[id - 1].name + "」解锁"}</small>
    <div class="estimate">${pay(cost).replaceAll("　", "")}</div>
    ${btn("craft", g.s.bag.length >= 36 ? "背包已满" : "锻造并收入背包", "cta primary", !open || !g.town || g.s.bag.length >= 36 || cost.some((n, i) => n > g.s.stock[i]))}
    </div></div></div>`;
  }

  function panel(g, view, state, tab, index, filter, scroll, { title, btn, pay, detailTools, dispatch }) {
    const s = g.s;
    if (tab !== 1) state.grip = null;
    if (tab === 0 && state.likeness)
      return FrostLikenessUI.panel(g, view, state, { title, btn, detailTools });
    if (tab === 4 && state.fitting)
      return FrostFittingsUI.panel(g, view, state, { title, btn, pay, detailTools, paperdoll, info, icon });
    const hunt = tab === 1 ? state.hunt : null;
    const bagItem = tab === 1 && !hunt ? L.source(s, state)[index] : null;
    const grip = chooseGrip(g, state, index, bagItem);
    state.grip = grip;
    if (tab !== 5) state.change = state.repair = state.kitFocus = state.kitReference = state.origin = null;
    state.suggestion = null;
    const kit = tab === 5 ? L.preview(g, state) : null;
    let worn = kit?.equip || s.equip.slice();
    let slot = state.slot;
    if (hunt) {
      slot = hunt.slot;
      worn[slot] = FrostHallmark.sample(worn[slot], hunt.zone);
    }
    if (bagItem) {
      slot = bagItem.slot;
      worn[slot] = grip?.changed ? grip.trial.next : bagItem;
    }
    if (tab === 0 && state.style) {
      const active = worn[slot];
      const { skin, dye, polish } = { ...A.profile(active), ...state.style };
      worn[slot] = A.styled(active, skin, dye, polish);
    }
    // styled returns the same piece for a no-op. A new colour, surface
    // or shape replaces the draft, so looking at the original is temporary.
    const fittingRoom = tab === 0 && state.style && worn[slot] !== s.equip[slot];
    const proposalGear = worn;
    const before = !!fittingRoom && state.compareFit === state.style;
    if (before) worn = s.equip.slice();
    else state.compareFit = null;
    if (tab === 0 && state.livery)
      return FrostLiveryUI.menu(g, view, state, { title, btn, detailTools, paperdoll });
    if (tab === 0 && state.loom)
      return FrostLoom.menu(g, view, state, FrostLivery.wear(s, worn), { title, btn, detailTools });
    const heads = tab === 3 && slot === 0 && state.recipe === 7;
    let sample = null;
    if (heads) {
      const piece = worn[0],
        m = A.profile(piece);
      const id = state.operation?.act === "head" ? state.operation.n : (m.head ?? 0);
      const asBow = A.styled(piece, 3, m.dye);
      worn[0] = { ...asBow, imprint: { ...A.profile(asBow), head: id } };
      sample = {
        id,
        target: state.headFace ?? 2,
        angle: angling[state.headAngle ?? 0],
        ordinal: state.headShot ?? 0,
      };
    }
    const spring = tab === 3 && slot === 6 && state.recipe === 8;
    const springPlan = spring && state.operation?.act === "spring" && A.quote(g, 6, "spring", state.operation.n);
    if (springPlan) worn[6] = { ...worn[6], imprint: springPlan.next };
    const edging = tab === 3 && slot === 9 && state.recipe === 6;
    const rimPlan = edging && state.operation?.act === "edging" && A.quote(g, 9, "edging", state.operation.n);
    if (rimPlan) worn[9] = { ...worn[9], imprint: rimPlan.next };
    const lining = tab === 3 && slot === 1 && state.recipe === 5;
    const padPlan = lining && state.operation?.act === "lining" && A.quote(g, 1, "lining", state.operation.n);
    if (padPlan) worn[1] = { ...worn[1], imprint: padPlan.next };
    const boot = tab === 3 && slot === 3 && state.recipe === 4;
    const solePlan = boot && state.operation?.act === "sole" && A.quote(g, 3, "sole", state.operation.n);
    if (solePlan) worn[3] = { ...worn[3], imprint: solePlan.next };
    const weighing = tab === 3 && slot === 0 && state.recipe === 3;
    const proposal =
      weighing && state.operation?.act === "weight" && A.quote(g, 0, "weight", state.operation.n);
    if (proposal) worn[0] = { ...worn[0], imprint: proposal.next };
    // Combat calculations and item descriptions always use physical gear.
    // Show the actual item under the brush during an individual refit.
    const mask = hunt || tab === 3 ? null : FrostLivery.active(s);
    const editing = !!fittingRoom;
    const visible = mask && !state.original ? FrostLivery.wear(s, worn, mask, editing ? slot : -1) : worn;
    const stat = kit?.stat || g.assess(worn);
    const skin = A.profile(worn[9]).skin;
    const probe = edging && rimProbe(skin, state, stat.edging);
    const fitting = state.change;
    const foe = state.kitReference;
    const benchmark = foe?.target ? FrostHallmarkUI.boss(g, foe.zone) + " · 一阶" : "暮林普通近卫";
    const skill = A.estimate(stat, FrostFencing.preview(kit || s), foe?.zone ?? 0, foe?.target?.kind ?? 0, foe?.target);
    const suffix = fitting
      ? fitting.original || !fitting.test ? "原件" : "换件试穿"
      : kit?.differs ? "试穿" : "已穿戴";
    const label = hunt
      ? "战徽预览 · " + slots[slot]
      : tab === 5
        ? kit
          ? `<b class="kit-tag" title="${kit.p.name}">${kit.p.name}</b>${suffix}`
          : "当前配装"
        : bagItem
          ? grip?.changed
            ? "试穿 · " + A.names[0][grip.trial.next.imprint.skin]
            : "试穿预览"
          : fittingRoom
            ? comparison(before)
            : sample
              ? "箭镞试装 · " + A.fletching.styles[sample.id].name
              : edging
                ? (rimPlan ? "预览 · " : "盾缘 · ") + A.edging.describe(stat.edging).name
                : lining
                  ? (padPlan ? "预览 · " : "护衬 · ") + A.lining.patterns[stat.lining].name
                  : boot
                    ? (solePlan ? "预览 · " : "战靴 · ") + A.traction.plates[stat.sole].name
                    : weighing
                      ? (proposal ? "配重预览 · " : "武器配重 · ") + A.stations[stat.balance.band]
                      : spring
                        ? (springPlan ? "预览 · " : "腕簧 · ") + A.spring.patterns[stat.spring].name
                        : A.names[slot][visible[slot].imprint?.skin || 0];
    const nav = [
      "穿戴中",
      "战利品 " + s.bag.length + "/36",
      "属性" + (A.free(s) ? " ＋" + A.free(s) : ""),
      "工坊",
      "套装",
      "配装",
      "星痕盘",
      "铸魂",
    ]
      .map((v, i) => btn("tab:" + i, v, active(i, tab)))
      .join("");
    if (tab === 7) {
      state.soul ??= FrostSoulbook.state(FrostHeritage.bySlot[slot].id);
      return FrostSoulbook.panel(g, state.soul, nav, { title, btn, dispatch });
    }
    if (tab === 6) {
      state.board ??= FrostAstrolabe.state(s);
      return FrostAstrolabe.panel(g, state.board, nav, { title, btn, dispatch });
    }
    const detail =
      tab === 5
        ? L.plans(g, state, kit, slot, btn)
        : tab === 1
          ? hunt
            ? FrostHallmarkUI.panel(g, hunt, btn)
            : bag(g, state, stat, index, filter, btn)
          : tab === 2
            ? sheet(g, btn)
            : tab === 3
              ? sample
                ? headBench(g, state, sample, btn, pay)
                : edging
                  ? rimBench(g, state, stat, btn, pay, rimPlan, probe)
                  : lining
                    ? padBench(g, state, stat, btn, pay, padPlan)
                    : boot
                      ? bootBench(g, state, stat, btn, pay, solePlan)
                      : weighing
                        ? counterweights(g, state, stat, btn, pay)
                        : spring
                          ? FrostMainspringUI.panel(g, state, stat, springPlan, { btn, pay, icon, recipeTabs })
                          : workbench(g, state, btn, pay)
              : tab === 4
                ? collections(g, state, btn, pay)
                : wardrobe(g, state, proposalGear, btn, before);
    const overview =
      chip("攻击", stat.attack) +
      chip("生命", stat.hp) +
      chip("护甲", stat.armor) +
      chip("暴击", trim(stat.crit * 100) + "%") +
      chip(foe?.target ? "首领秒伤" : bagItem || tab === 5 ? "近卫秒伤" : "普攻秒伤", skill.dps);
    const focused = hunt
      ? hunt.inspect
      : (tab === 0 || weighing || boot || lining || edging || heads || spring) && state.focus;
    const frame = focused
      ? "part:" + slot + ":" + (boot && state.underside ? "sole" : "face")
      : "body:" + A.profile(visible[0]).skin;
    const sameDraft = fittingRoom && view.inspection?.fitDraft === state.style && view.inspection.focused === focused;
    const previous = sameDraft || view.inspection?.gearFrame === frame ? view.inspection : null;
    // Remember the angle and zoom separately for each form in this one trial.
    if (grip && view.inspection?.gripId === grip.id && view.inspection.crop)
      grip.views.set(view.inspection.gearFrame, view.inspection.crop());
    const crop = previous?.crop?.() ?? grip?.views.get(frame);
    const beltHome = previous?.beltHome;
    const capeBack = tab === 0 && slot === 8 && !focused;
    let angle =
      ((hunt && view.inspection?.huntSlot === slot) ||
        (heads && view.inspection?.heads) ||
        (weighing && view.inspection?.weighing) ||
        (edging && view.inspection?.edging) ||
        (lining && view.inspection?.lining != null) ||
        (spring && view.inspection?.spring != null) ||
        (boot && view.inspection?.boot && view.inspection.underside === state.underside)) &&
      view.inspection.focused === focused
        ? view.inspection.angle()
        : crop?.angle;
    // The back of the cape is a view, not a command to turn on every
    // redraw. Carry the player's rotation through colour and surface edits.
    if (capeBack !== !!previous?.capeBack && !focused) {
      angle = (angle ?? facing(A.profile(visible[0]).skin)) + (capeBack ? Math.PI : -Math.PI);
    }
    if (spring && focused && angle == null) angle = 1.04;
    title(
      "骑士行装",
      `<div class="display-case armory${hunt ? " hunting" : ""}">${paperdoll(s, slot, visible, detailTools, label + (mask && !editing ? FrostLiveryUI.compare(state) : ""), kit?.tide || s.tide, true, !hunt)}
     <section class="gear-list">
       <div class="tabs gear-nav">${nav}</div>
       <div class="quick-stats" title="按${benchmark}估算持续普攻的单体平均秒伤">${overview}</div>
       ${detail}
     </section>
   </div>`,
      true,
    );
    if (!hunt)
      FrostSparringUI.bind(() => ({
        slot,
        equip: proposalGear,
        label: tab === 3 ? "试锻" : bagItem ? "试穿" : "试装",
        single: !!bagItem,
        preferred: bagItem,
        auto: g.town && (tab === 0 || tab === 1) && !editing && !grip?.changed && !state.revisit,
        restyle: tab === 0 && slot === 0,
        plan: kit,
      }));
    if (tab === 0)
      for (const link of document.querySelectorAll(".lv-shelf button")) {
        const subtitle = link.querySelector("small")?.textContent;
        if (subtitle) link.title = subtitle;
      }
    const back = tab === 1 ? state.revisit : null;
    const returnCrop = back ? L.revisit(state, bagItem, frame) : null;
    const belt = tab === 5 && document.querySelector('[data-act="kitTurn"]');
    const restore = belt ? null : (returnCrop ?? beltHome);
    view.preview(
      document.querySelector("#mannequin"),
      focused
        ? {
            part: slot,
            arrowBench: sample,
            weighing,
            underside: boot && state.underside,
            ...(edging ? { probe, aim: (x, y) => takeAim(state, skin, stat.edging, x, y) } : {}),
          }
        : kit?.carrier !== undefined
          ? { carrier: kit.carrier }
          : null,
      visible,
      kit?.tide || s.tide,
      restore?.angle ?? angle,
      restore || crop,
    );
    if (view.inspection) {
      if (belt && beltHome) L.beltLabel(view.inspection, belt, beltHome);
      view.inspection.gearFrame = frame;
      view.inspection.capeBack = capeBack;
      if (fittingRoom) {
        view.inspection.fitDraft = state.style;
        view.inspection.fitSide = before ? "原装" : "试穿";
      }
      view.inspection.gripId = grip?.id;
      view.inspection.huntSlot = hunt ? slot : null;
      view.inspection.heads = heads;
      view.inspection.weighing = weighing;
      view.inspection.boot = boot;
      view.inspection.edging = edging;
      view.inspection.lining = lining ? stat.lining : null;
      view.inspection.spring = spring ? stat.spring : null;
      view.inspection.underside = state.underside;
      view.inspection.focused = focused;
      view.inspection.trial = {
        id: A.profile(worn[0]).skin,
        interval: skill.step,
        wide: (kit?.discipline || s.discipline).path[0] === 2,
        beat: stat.balance.beat,
      };
      if (spring) FrostMainspringUI.hold(view.inspection, state);
    }
    if (boot) FrostFX.treads.sample(document.querySelector("#proofPrint"), stat.sole);
    const query = document.querySelector("#lootQuery");
    if (query) query.value = back?.typed ?? state.query;
    const grid = document.querySelector(".loot-grid");
    if (grid) {
      grid.scrollTop = scroll;
      const same =
        back && bagItem === back.piece && back.width === grid.clientWidth && back.height === grid.clientHeight;
      follow(view.inspection, grid, ".chosen", !!same);
    }
    if (tab === 5) L.connect(state, (root, selector) => follow(view.inspection, root, selector), g);
    if (hunt) reveal(document.querySelector(".hm-mods"), ".active");
  }
  // A monitor change can hide a selected row when a tray shrinks. Keep
  // deliberate scrolling on return and release the observer with its model.
  function follow(studio, root, selector, keepScroll = false) {
    if (!root?.querySelector(selector)) return;
    if (!keepScroll) reveal(root, selector);
    if (!studio || typeof ResizeObserver === "undefined") return;
    let w = root.clientWidth,
      h = root.clientHeight;
    const watcher = new ResizeObserver(() => {
      if (w === root.clientWidth && h === root.clientHeight) return;
      w = root.clientWidth;
      h = root.clientHeight;
      if (w && h) reveal(root, selector);
    });
    const dispose = studio.onDispose;
    studio.onDispose = () => {
      watcher.disconnect();
      dispose?.call(studio);
    };
    watcher.observe(root);
  }
  // Reopen a long filtered list on the actual selection. Scrolling the
  // inner tray must never push the mannequin or toolbar off screen.
  function reveal(root, selector) {
    const chosen = root?.querySelector(selector);
    if (!chosen) return;
    const viewport = FrostViewport.box(root),
      item = FrostViewport.box(chosen);
    if (item.bottom > viewport.bottom) root.scrollTop += item.bottom - viewport.bottom + 2;
    else if (item.top < viewport.top) root.scrollTop -= viewport.top - item.top + 2;
  }
  function cut(view) {
    const trial = view.inspection?.trial;
    if (!trial || view.inspection.freeze?.()) return;
    const { id, interval, wide, beat } = trial;
    const ranged = FrostBallistics.ranged(id);
    const draw = FrostBallistics.drawTime(id, beat);
    const cuts = ranged ? [] : [0, 1, 2].map((combo) => FrostMelee.timeline(id, combo, interval, wide, beat));
    // Play at the same intervals and phases as a sustained basic attack.
    // The extra tail settles even the last high-haste shot into its idle.
    const total = 3 * interval + 0.187;
    // The east pier and photo studio own their own timing. The weapon
    // rack allows the wrists to slide into position before the first hit.
    const lead = view.inspection.onRack ? (id === 5 ? 0.338 : 0.218) : 0;
    const tail = lead * 1.13, span = total + lead + tail;
    // In the rack and pier demonstrations the following stroke is
    // known. Start winding its wrist while it would otherwise wait for
    // cooldown. Solve from absolute time so scrubbing backwards gives
    // the same pose. Traces, release sounds and contact keep "cut".
    function preparation(time) {
      if (id > 2 || wide) return null;
      for (let i = 0; i < cuts.length; i++) {
        const attack = cuts[i];
        const free = i ? interval - cuts[i - 1].life : lead || trial.prepare || 0;
        const offset = Math.min(free, 0.216);
        const to = attack.wind - attack.half;
        const local = time - i * interval;
        if (local >= -offset && local < to && offset > 0)
          return { ...attack, age: to * (local + offset) / (offset + to) };
      }
      return null;
    }
    view.inspection.replay((t) => {
      const local = t * span - lead;
      const amount = lead && t > 0 && t < 1 ? Math.min(1, t * span / lead, (1 - t) * span / tail) : 0;
      const exhibit = amount * amount * (3 - 2 * amount);
      const seconds = Frost.clamp(local, 0, total),
        combo = Math.min(2, Math.floor(seconds / interval));
      const age = seconds - combo * interval;
      const c = cuts[combo];
      const moving = local >= 0 && local <= total;
      const active = moving && c && age < c.life;
      const swing = moving && ranged ? Math.max(0, 0.32 * beat - age) : 0;
      return {
        ...(lead ? { exhibit, displayPole: id === 5 ? 1 - exhibit : 0 } : {}),
        x: 0,
        z: 0,
        angle: 0,
        walk: 0,
        swing,
        cast: 0,
        combo,
        dash: 0,
        stun: 0,
        showCut: !!active,
        preparation: preparation(local),
        cut: active ? { ...c, age } : null,
        action:
          moving && ranged && age < draw
            ? { id, guard: 0, recoil: 0, held: false, weight: 0, strike: 0, drawing: age / draw }
            : null,
      };
    }, span);
  }
  function recap(g) {
    const log = g.tally,
      total = log.dealt.reduce((a, b) => a + b, 0),
      practice = g.practice && FrostFencing.score(g),
      seconds = practice ? practice.elapsed : Math.max(g.time, 0.01);
    const device = g.gadget?.uses ? FrostGadgets.report(g) : null;
    const field = device
      ? `<tfoot><tr><td colspan="4"><section class="gw-report">
      <strong>${device.title}</strong><span>${device.amount}</span><span>${device.detail}</span>
    </section></td></tr></tfoot>`
      : "";
    const dps = practice ? practice.perSecond : Math.round(total / seconds);
    const cleared = FrostCrates.stacks(g).filter((q) => !q.hp);
    const colors = ["#f0ca89", "#ff9157", "#6edfff", "#c9a1ff"];
    const bars = A.schools
      .map((school, i) => {
        const amount = log.dealt[i],
          pct = (amount * 100) / Math.max(1, total);
        return `<tr style="--school:${colors[i]}"><th>${school}</th><td title="${school}伤害占比 ${pct.toFixed(1)}%"><div>${amount ? `<i style="width:${pct}%"></i>` : ""}</div></td><td>${Math.round(amount)}</td><td>${Math.round(log.wounds[i])}</td></tr>`;
      })
      .join("");
    const peak = log.wounds.indexOf(Math.max(...log.wounds));
    const hint = [
      "护甲与格挡可以抵挡物理攻击。",
      "披风与避火词缀有助于对付火焰。",
      "御寒词缀能减少寒冰伤害。",
      "绝缘词缀可减少雷霆伤害。",
    ][peak];
    const lesson = g.practice?.sequence ? FrostSequenceUI.recap(g) : "";
    return `${lesson}<details class="inside aftermath" ${lesson ? "" : "open"}><summary>战斗记录　·　${trim(seconds)} 秒　　实战秒伤 ${dps}</summary>
      <div><table><thead><tr><th>伤害</th><th>输出占比</th><th>造成</th><th>承受</th></tr></thead><tbody>${bars}</tbody>${field}</table>
      <div class="stats-block">${[
        ["有效伤害", Math.round(total)],
        ["最高一击", log.peak],
        ["暴击 / 命中", log.crits + " / " + log.hits],
        ["生命损失", log.taken],
        ["格挡次数", log.blocked],
        ...(log.braces || log.exhausted ? [["持盾接招 / 力竭", log.braces + " / " + log.exhausted]] : []),
        ["击落甲片", log.chips],
        ...(log.measuredHits ? [["发力 / 近战命中", log.sweetHits + " / " + log.measuredHits]] : []),
        ...(log.chips || log.gaps ? [["断扣 / 穿隙", log.fatigueBreaks + " / " + log.gaps]] : []),
        ...(cleared.length
          ? [["破拆 / 封蜡箱", cleared.length + " / " + cleared.filter((q) => q.sealed).length]]
          : []),
        ...FrostJournal.arrowStats(g.trace.arrows),
        ...(log.bankShots ? [["反弹箭 / 命中", log.bankShots + " / " + log.bankHits]] : []),
        ...(log.draws ? [["战中换手", String(log.draws)]] : []),
        ...(log.bashes ? [["盾击 / 削盾", log.bashes + " / " + log.bashWear]] : []),
        ...(log.blockedByShield || log.shieldsBroken
          ? [["被挡 / 破盾", log.blockedByShield + " / " + log.shieldsBroken]]
          : []),
        ...(log.flanks || log.ambushes ? [["绕盾 / 背袭", log.flanks + " / " + log.ambushes]] : []),
        ...(log.stray ? [["引火 / 误伤", log.stray + " / " + log.strayDamage]] : []),
        ...(log.binds ? [["交锋 / 追斩", log.binds + " / " + log.returns]] : []),
        ...(log.openings ? [["空门 / 趁隙", log.openings + " / " + log.counters]] : []),
        ...(log.quenches || log.conducted ? [["热裂 / 导电", log.quenches + " / " + log.conducted]] : []),
        ...(log.beastCasts
          ? [
              ["战兽出击 / 命中", log.beastCasts + " / " + log.beastHits],
              ["战兽伤害", log.beastDamage],
              ...(log.beastGuard ? [["铁潮抵挡", log.beastGuard]] : []),
            ]
          : []),
        ...(log.bursts.some(Boolean)
          ? [
              ["星痕引爆", log.bursts.reduce((x, y) => x + y, 0) + " 次"],
              ["引爆伤害", log.released],
            ]
          : []),
        ["护盾吸收", log.absorbed],
        ...(log.cushioned ? [["护衬缓冲", log.cushioned]] : []),
        ["实际恢复", log.healed],
        ["武技 / 架反", g.art.strikes + " / " + g.art.parried],
      ]
        .map(stats)
        .join("")}</div></div>
      ${FrostSoulbook.receipt(g)}
      ${FrostReliquary.receipt(g)}
      <small>${log.taken ? "承受最多的是" + A.schools[peak] + "伤害。" + hint : "本场未损失生命。"} 　${practice ? "秒伤从第一次交手算起，不足 1 秒按 1 秒计。" : "秒伤按整场时间与实际扣血计算。"}最高一击包含溢出伤害。${log.stray ? "敌军误伤单独统计。" : ""}</small></details>`;
  }
  return { panel, icon, cut, testPad, state, info, recap, treadInfo, mainStats, facing, turntable, smithy, supply };
})();
