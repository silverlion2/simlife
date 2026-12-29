"use strict";
// All three views (live theatre, miniature, dispatch) draw the same
// captain's cargo at the same contact. Only the live desk gives orders.
const FrostPennantsUI = (() => {
  const P = FrostPennants;
  const hues = ["#ffb467", "#79d9f8", "#a9df89"];
  const field = ["斩开铜锁", "挡下火箭", "勾断吊网"];
  const loads = ["铜锁封箱", "火箭来袭", "吊网悬帆"];
  const clock = FrostCadence.canvasClock(60);
  const door = (s) =>
    '<button data-act="pennants" id="pennantDoor" title="每五战护送帆布 · 常驻令' +
    (P.names[P.order(s)] || "未选") +
    '">随队令</button>';
  // The emblems are cut into the same three colours as the signals on
  // stage. Keep their shapes distinct even if colour feedback is disabled.
  function emblem(id) {
    const icon = [
      '<path d="M22 36 42 9l12-5-3 13-24 24z" fill="#dfe5dc"/><path d="m24 38 30-34-6 12-21 25z" fill="#a67744"/><path d="m21 39-11 13 2 3 13-13M15 31l19 17" fill="none" stroke-width="5"/><path d="m8 15 10 5-1-11 6 17-12-6"/>',
      '<path d="M31 5Q20 13 10 13c1 25 7 32 21 40 16-8 21-19 22-40Q42 13 31 5Z" fill="#284957"/><path d="m31 11 16 6c-1 15-5 23-16 30Z" fill="#4a8ea1"/><path d="m31 16 4 10 8 3-8 3-4 11-4-11-8-3 8-3Z" fill="#fff2cd"/>',
      '<path d="m35 13-4 20c-3 18-18 12-17 1l6 1-11-13-1 13 2-1c-2 17 22 22 26 1l4-21Z" fill="#d8dacc"/><circle cx="39" cy="10" r="6" fill="none" stroke-width="4"/><path d="m11 14 39 31m-4-7 2 9 8-1M8 18l39 31" fill="none"/>',
    ][id];
    return `<svg aria-hidden="true" viewBox="0 0 62 60" fill="currentColor" stroke="currentColor"
      stroke-linejoin="round" stroke-linecap="round" stroke-width="1.7">${icon}</svg>`;
  }
  function card(id) {
    const label = P.names[id];
    return `<article class="pn-card" data-order="${id}" style="--pn:${hues[id]}">
      <div class="pn-crest">${emblem(id)}</div>
      <div class="pn-copy"><strong>${label}</strong><span>${field[id]}</span>
        <small>会猎首掷 · ${FrostMoot.aid[id]}</small></div>
      <div class="pn-actions" role="group" aria-label="${label}">
        <button type="button" data-act="pennant:${id}">设为常驻</button>
        <button type="button" data-act="pennant:${id + 3}">仅此一次</button>
      </div>
    </article>`;
  }
  function panel(game, back = -1) {
    return `<section id="pennantDesk">
      <div class="pn-live">
        <div class="pn-scene">
          <canvas id="pennantStage" width="1800" height="720" aria-label="随队令实时战况"></canvas>
          <div class="pn-line" aria-live="polite"></div>
        </div>
        <aside class="pn-docket" aria-label="首领预报和库存"></aside>
      </div>
      <div class="pn-company">${P.names.map((_, i) => card(i)).join("")}</div>
      <div class="pn-foot">
        <span>每五战迎战首领，下令后击破可取一份帆布，集三片帆角再缝一份。离线也生效。<br>
        帆布用于升级猎旗台和在猎市挑选装备。会猎每阵首次掷旗沿用离港时的常驻令。</span>
        <div>${game.town ? FrostCourierUI.door : ""}${back === -2 ? '<button data-act="wpBack">返回来信</button>' : '<button data-act="party">返回远征</button>'}${game.town ? `<button class="primary" data-act="moot">${back === 2 ? "返回猎市" : back === 1 ? "返回猎谱" : back === 0 ? "返回会猎" : "前往会猎"}</button>` : ""}</div>
      </div>
    </section>`;
  }
  function docket(s, plan) {
    const p = s.pennants;
    const when = !plan.offset ? "本场首领" : P.locked(s) ? "下次首领" : "首领预报";
    const known = plan.id >= 0;
    const win = P.preview(s, plan);
    const parts = Array.from(
      { length: 3 },
      (_, i) => "<i" + (i < p.scraps ? ' class="pn-full"' : "") + "></i>"
    ).join("");
    const choice = !known ? "待下令" : (plan.once >= 0 ? "改令 · " : "常驻 · ") + P.names[plan.id];
    const result =
      p.cloth === P.capacity
        ? "帆布已满"
        : !known
          ? "选下方战术"
          : !win.cloth
            ? "本场后帆布满仓"
            : win.bonus
              ? "胜利 · 帆布 +2（含缝制）"
              : win.matched
                ? "胜利 · 帆布 +1 / 帆角 +1"
                : "胜利 · 帆布 +1";
    return `<div class="pn-stock">
        <span>帆布 <b>${p.cloth}</b><small> / ${P.capacity}</small></span>
        <span class="pn-corners" aria-label="帆角 ${p.scraps} / 3">帆角 ${parts}</span>
      </div>
      <div class="pn-next" style="--pn:${hues[plan.need]}">
        <div>${when} <em>第 ${s.laps + plan.offset + 1} 战</em></div>
        <strong>${loads[plan.need]}</strong>
        <span>${Frost.jobs[plan.route].name} · 用<b>${P.names[plan.need]}</b>保住帆角</span>
      </div>
      <div class="pn-take"><span>${choice}</span><b>${result}</b></div>`;
  }
  function status(s) {
    const p = s.pennants;
    if (P.locked(s)) {
      const id = P.active(s);
      return (
        "<b>" +
        (s.paused ? "休整中 · " : "") +
        "本场已接敌 · " +
        (P.names[id] || "无令") +
        "</b><span>调整命令从下次首领生效</span>"
      );
    }
    if (s.paused) return "<b>小队休整中</b><span>可先下令，在远征页继续出发</span>";
    const recent = P.last(s);
    const acquired = !recent || recent.away ? p.away : recent;
    let last = "";
    if (acquired) {
      if (!acquired.won) last = "上次悬赏失利，未带回帆布";
      else if (!acquired.cloth) last = "仓库已满，多余帆布未入库";
      else
        last =
          (acquired === p.away ? "离线" : "上次") +
          "送达 · 帆布 +" +
          acquired.cloth +
          (acquired.bonus
            ? "（含缝制 " + acquired.bonus + "）"
            : acquired.matched
              ? "　帆角 +" + acquired.matched
              : "");
    }
    return (
      "<b>常驻令 · " +
      (P.names[p.order] || "未选") +
      "</b><span>" +
      (last || "仅此一次将覆盖下一名首领，不改变常驻令") +
      "</span>"
    );
  }
  const screens = new WeakMap();
  function refresh(game, root) {
    const s = game.s,
      p = s.pennants;
    const key = [
      s.laps,
      s.paused,
      P.locked(s),
      p.order,
      p.once,
      p.locked,
      p.cloth,
      p.scraps,
      Frost.route(s),
    ].join();
    if (screens.get(root) === key) return;
    screens.set(root, key);
    const plan = P.next(s);
    root.classList.toggle("pn-capped", p.cloth === P.capacity);
    root.querySelector(".pn-docket").innerHTML = docket(s, plan);
    root.querySelector(".pn-line").innerHTML = status(s);
    for (const card of root.querySelectorAll(".pn-card")) {
      const id = Number(card.dataset.order);
      const [standing, once] = card.querySelectorAll("button");
      const permanent = p.order === id,
        temporary = plan.once === id;
      card.classList.toggle("pn-preferred", id === plan.need);
      standing.dataset.act = "pennant:" + (permanent ? -1 : id);
      once.dataset.act = "pennant:" + (temporary ? 6 : id + 3);
      standing.textContent = permanent ? "撤常驻令" : "设为常驻";
      once.textContent = temporary ? "撤改令" : "仅此一次";
      for (const [button, active] of [
        [standing, permanent],
        [once, temporary],
      ]) {
        button.setAttribute("aria-pressed", String(active));
        button.setAttribute("aria-label", P.names[id] + " · " + button.textContent);
      }
    }
  }
  function act(game, n) {
    if (!Number.isInteger(n) || n < -1 || n > 6 || game.result) return false;
    // On a slow PC a click can land between the contact and the next
    // animation frame. Settle elapsed time with the previous signal first.
    game.advance(Date.now());
    const changed = P.choose(game.s, n === 6 ? -1 : n >= 3 ? n - 3 : n, n >= 3);
    const root = document.getElementById("pennantDesk");
    if (changed && root) refresh(game, root);
    return changed;
  }
  function frame(game, feedback = 1, cue = null) {
    const root = document.getElementById("pennantDesk");
    if (!root) return;
    refresh(game, root);
    const canvas = root.querySelector("canvas");
    if (clock(performance.now(), Expedition.due(canvas, game.s)))
      Expedition(canvas, game.s, false, cue, feedback);
  }

  // World-space drawings. The leading glove, goods and grapple share the
  // actor's offsets. Seek and reduced-motion modes sample the same knots.
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const { atan2, cos, sin, PI } = Math;
  function stroke(c, colour, width, ...points) {
    c.strokeStyle = colour;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(points[0], points[1]);
    for (let j = 2; j < points.length; j += 2) c.lineTo(points[j], points[j + 1]);
    c.stroke();
  }
  function rope(c, a, b, x, y, slack) {
    c.beginPath();
    c.moveTo(a, b);
    c.quadraticCurveTo((a + x) / 2, (b + y) / 2 + slack, x, y);
    for (const [width, ink] of [
      [5, "#1f1313"],
      [3, "#987347"],
      [1.2, "#ffe8ad"],
    ]) {
      c.lineWidth = width;
      c.strokeStyle = ink;
      c.stroke();
    }
  }
  // A rolled sail, a stitched brass-edged corner and two leather bands.
  function bundle(c, angle, loose, intact) {
    c.save();
    c.rotate(angle);
    const cloth = c.createLinearGradient(0, -17, 0, 16);
    for (const [t, shade] of [
      [0, "#99764d"],
      [0.22, "#fff4ca"],
      [0.43, "#ffda8e"],
      [1, "#815035"],
    ])
      cloth.addColorStop(t, shade);
    c.fillStyle = cloth;
    c.strokeStyle = "#241817";
    c.lineWidth = 2.6;
    c.beginPath();
    c.roundRect(-30, -16, 59, 32, 8);
    c.fill();
    c.stroke();
    for (let i = 0; i < 6; i++) {
      const x = i * 9 - 22;
      stroke(c, "#68473355", 1.3, x, -12, x + 2, -4, x, 9);
    }
    for (const x of [-20, 13]) {
      c.fillStyle = "#59301a";
      c.fillRect(x, -16, 7, 32);
      stroke(c, "#edbc69", 1.5, x + 1, -15, x + 1, 15);
      stroke(c, "#ffe6a1", 2, x, 0, x + 7, 0);
    }
    c.beginPath();
    c.ellipse(27, 0, 8, 15, 0, 0, 2 * PI);
    c.fillStyle = "#774928";
    c.fill();
    c.strokeStyle = "#ebc985";
    c.lineWidth = 2.1;
    c.stroke();
    c.beginPath();
    c.ellipse(27, 0, 4, 9, 0, 0, 1.8 * PI);
    c.stroke();
    if (intact) {
      c.beginPath();
      c.moveTo(-12, 1);
      c.lineTo(10, 1);
      c.lineTo(-2 + loose * 9, 26);
      c.closePath();
      c.fillStyle = "#245b74";
      c.fill();
      c.stroke();
    }
    c.restore();
  }
  function clasp(c, d) {
    c.save();
    c.translate(-11 * d, 15 * d);
    c.rotate(-d * 1.3);
    for (const [thick, hue] of [
      [10, "#2f1c19"],
      [6, "#bc7441"],
      [2, "#ffce79"],
    ]) {
      c.beginPath();
      c.arc(0, -6, 11, Math.PI, Math.PI * (2 - d * 0.39));
      c.strokeStyle = hue;
      c.lineWidth = thick;
      c.stroke();
    }
    c.fillStyle = "#602c15";
    c.fillRect(-16, -6, 32, 25);
    c.fillStyle = "#cf7430";
    c.fillRect(-14, -4, 28, 20);
    stroke(c, "#ffda80", 3, -13, 15, -13, -4, 13, -4);
    stroke(c, "#482214", 6, 0, 4, 0, 5);
    stroke(c, "#482214", 3, 0, 6, 0, 11);
    c.restore();
  }
  function bolt(c, x, y, tilt, light, power) {
    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    light(c, 0, 0, 49, "#ff5f22", power);
    stroke(c, "#311b0f", 6, -61, 0, 1, 0);
    stroke(c, "#fad28a", 2, -62, 0, 1, 0);
    stroke(c, "#ff8035", 4, -61, -5, -50, 0, -61, 5);
    stroke(c, "#ff7743", 7, -29, -4, -21, 2, -6, -2);
    stroke(c, "#fff7b1", 3, -13, -5, 1, 0, -13, 5);
    c.restore();
  }
  function response(c, id, x, y, tx, ty, d, light, power) {
    if (d < -0.52 || d > 0.59) return;
    const ink = hues[id],
      expand = ease((d + 0.34) / 0.34),
      fade = 1 - ease(d / 0.59);
    c.save();
    c.globalAlpha *= fade;
    if (id === 0) {
      // A blade of hot light runs from the sword to the brass lock.
      const s = ease((d + 0.23) / 0.23),
        dx = x - tx,
        dy = y - ty;
      const arc = c.createLinearGradient(x, y, tx, ty);
      arc.addColorStop(0, ink + "00");
      arc.addColorStop(0.7, ink + "9e");
      arc.addColorStop(1, "#fffbcb");
      c.fillStyle = arc;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x - dx * s * 0.51, y - 92 * s, x - dx * s + 6, y - dy * s - 2);
      c.quadraticCurveTo(x - dx * s * 0.55, y - 50 * s, x, y);
      c.fill();
      if (d >= 0) {
        const reach = 33 + d * 86;
        stroke(c, "#ff8733", 8, tx - reach, ty + reach, tx + reach, ty - reach);
        stroke(c, "#fff8cb", 3, tx - reach, ty + reach, tx + reach, ty - reach);
      }
    } else if (id === 1) {
      // Carry the ward from the vanguard to the bundle before the bolt
      // arrives. It opens from a point and deflects only on contact.
      const reach = ease((d + 0.52) / 0.37);
      if (reach < 1) {
        const u = x + (tx - x) * reach;
        const v = y + (ty - y) * reach - 45 * sin(PI * reach);
        const tail = Math.max(0, reach - 0.19);
        const a = x + (tx - x) * tail;
        const b = y + (ty - y) * tail - 45 * sin(PI * tail);
        const wake = c.createLinearGradient(a, b, u, v);
        wake.addColorStop(0, ink + "00");
        wake.addColorStop(1, "#edf9ff");
        stroke(c, wake, 4, a, b, u, v);
        light(c, u, v, 43, ink, power);
      }
      const spread = 74 * expand;
      if (expand) {
        const edge = c.createLinearGradient(tx - 50, ty, tx, ty);
        edge.addColorStop(0, ink + "00");
        edge.addColorStop(1, ink + "a8");
        c.fillStyle = edge;
        c.beginPath();
        c.moveTo(tx - 50, ty - spread);
        c.quadraticCurveTo(tx + 49, ty, tx - 50, ty + spread);
        c.fill();
        c.strokeStyle = "#c4f7ff";
        c.lineWidth = 4;
        c.stroke();
        stroke(c, ink, 3, tx - 33, ty - spread * 0.49, tx - 12, ty, tx - 33, ty + spread * 0.49);
        stroke(c, "#edf9ff", 2, tx - 21, ty - 9, tx - 17, ty, tx - 21, ty + 9);
      }
    } else {
      const reach = ease((d + 0.49) / 0.49);
      const endX = x + (tx - x) * reach,
        endY = y + (ty - y) * reach;
      rope(c, x, y, endX, endY, -31 * sin(PI * reach) + 17 * d);
      c.save();
      c.translate(endX, endY);
      c.rotate(atan2(endY - y, endX - x) - 2 * d);
      for (const sign of [-1, 1]) {
        stroke(c, "#173537", 9, -25, 0, 8, 0, 1, 15 * sign, -6, 9 * sign);
        stroke(c, "#deffca", 4, -25, 0, 8, 0, 1, 15 * sign, -6, 9 * sign);
      }
      c.restore();
    }
    if (d >= 0) {
      light(c, tx, ty, 90, ink, power * (1 - ease(d / 0.4)));
      for (let j = 0; j < (power < 0.5 ? 3 : 10); j++) {
        const a = j * 2.4,
          dist = 12 + (82 + 103 * (j % 3)) * d;
        const sx = tx + dist * cos(a),
          sy = ty + dist * sin(a) + 108 * d * d;
        stroke(c, j % 2 ? "#fff4b0" : ink, 2.3, sx, sy, sx + cos(a) * 8, sy + sin(a) * 8);
      }
    }
    c.restore();
  }
  function paint(c, order, stage, offsets, p, light) {
    const d = p - order.at,
      lift = ease((d - 0.04) / 1.26);
    if (d > 1.43 || p <= -0.94) return;
    const power = stage.feedback ? 0.87 : 0.28;
    const x = stage.lead + offsets[order.lane] - offsets[0] + 40;
    const y = stage.ground - 90,
      hook = order.need === 2;
    // Damage numbers drift to the enemy's right. Keep the clasp beyond
    // their lane in a wide shot and inside the crop when following.
    const tx = stage.enemy + (stage.tracking ? 163 : stage.mini ? 197 : 264);
    const ty = stage.ground - (hook ? 169 : 117) + 5 * sin(p * 3);
    const px = tx + (stage.lead - 148 - tx) * lift;
    const py = ty - 122 * sin(lift * PI) + (stage.ground - 76 - ty) * lift;
    c.save();
    c.lineCap = c.lineJoin = "round";
    c.globalAlpha *= ease((p + 0.94) / 0.57) * (1 - ease((d - 1.04) / 0.39));
    if (hook) {
      const cut = ease(d / 0.44);
      c.save();
      c.globalAlpha *= 1 - cut;
      rope(c, tx, ty - 123, tx + 25 * cut, ty - 22 - cut * 97, 2);
      for (const sign of [-1, 1]) rope(c, tx, ty - 28, tx + sign * 37, ty + 6, -8);
      c.restore();
    }
    c.save();
    c.translate(px, py);
    const size = (stage.mini ? 1.2 : 1) - lift * 0.54;
    c.scale(size, size);
    bundle(c, sin(p * 3) * 0.14 - 1.8 * lift, sin(p * 8), d < 0 || order.need === order.id);
    if (d < 0.35) {
      c.globalAlpha *= 1 - ease(d / 0.35);
      if (order.need === 0) clasp(c, ease(d / 0.35));
      else if (hook) {
        for (let i = -2; i <= 2; i++)
          stroke(c, "#825936", 2.3, i * 10 - 7, -14, i * 10 + 7, 16, i * 10 + 21, -14);
        stroke(c, "#ffe1a9", 2.5, -37, 6, -24, 20, 24, 20, 37, 6);
      }
    }
    c.restore();
    const actionX = tx + (order.id === 1 ? 38 : 0);
    const actionY = ty - (order.id === 2 ? 28 : order.id === 1 ? 24 : 0);
    if (order.need === 1 && d >= -0.63 && d < 0.33) {
      const blocked = order.id === 1 && d > 0;
      const depth = d * (blocked ? 230 : -322);
      c.save();
      c.globalAlpha *= 1 - ease(d / 0.32);
      bolt(c, actionX + depth, actionY - Math.abs(depth) * 0.52, blocked ? -0.53 : 2.66, light, power);
      c.restore();
    }
    // When hauling, keep the hook attached to the moving loop while
    // the line tightens. The incoming shot stays on its original course.
    if (order.id === 2) response(c, order.id, x, y, px, py - 28 * size, d, light, power);
    else response(c, order.id, x, y, actionX, actionY, d, light, power);
    c.restore();
  }
  function caption(c, order, p, hunt, text) {
    const ink = hues[order.id];
    let detail = p < order.at ? loads[order.need] : order.id === order.need ? "帆角保住了" : "帆角受损";
    if (p >= order.finish)
      detail = !order.win
        ? "未能带回"
        : !order.cloth
          ? "帆布已满"
          : "帆布 +" + order.cloth + (order.bonus ? " · 缝成" : order.matched ? " · 帆角 +1" : "");
    c.save();
    c.translate(15, hunt ? 417 : 60);
    const fill = c.createLinearGradient(0, 0, 403, 0);
    fill.addColorStop(0, "#0c131df5");
    fill.addColorStop(0.83, "#0c131dd0");
    fill.addColorStop(1, "#0c131d00");
    c.fillStyle = fill;
    c.fillRect(0, 0, 403, 44);
    c.fillStyle = ink;
    c.fillRect(0, 0, 4, 44);
    text(c, P.names[order.id] + " · " + detail, 16, 31, 22, ink, "left");
    c.restore();
  }
  return { door, panel, act, frame, paint, caption };
})();
