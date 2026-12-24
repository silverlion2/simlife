"use strict";
// The range can be explored without owning a pattern. Only a separate,
// revalidated smith's order is allowed to touch the campaign.
const FrostProofBench = (() => {
  const B = FrostBastion,
    Y = B.winch,
    F = FrostProof;
  const heads = [
    "M6 26L18 14M7 18L4 27L13 24M12 15L27 5L17 20L17 15Z M17 15L27 5",
    "M5 27L16 16M7 19L4 28L13 25M12 16L28 4L16 20Z M12 16L18 14L28 4M18 14L16 20M10 16L16 22",
    "M7 25L23 9M8 23Q4 12 12 11L10 8M9 24Q20 28 21 20L24 22M17 12L28 4L20 15L12 16ZM15 16L11 10M16 18L22 22",
  ];
  const glyph = (i, c) =>
    `<svg viewBox="0 0 32 32" width="29" height="29" fill="none" stroke="${c}" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${heads[i]}"/></svg>`;
  const open = (ui, o) => {
    ui.quote = null;
    ui.rack = {
      id: ui.id,
      load: o.rack.load[ui.id],
      mode: 0,
      focus: 0,
      u: 0,
      angle: 2.201,
      buy: null,
      drive: null,
    };
  };
  function act(g, ui, cmd, n, h) {
    const r = ui.rack;
    if (!g.town || !r || r.id !== ui.id) return false;
    const receipt = r.buy;
    r.buy = null;
    switch (cmd) {
      case "wallWorkshop":
        ui.rack = null;
        break;
      case "wallArrow":
        if (Y.validIndex(n)) {
          r.load = n;
          r.u = 0;
        }
        break;
      case "wallDrill":
        if (F.tests[n]) {
          r.mode = n;
          r.u = 0;
        }
        break;
      case "wallOrder": {
        const offer = Y.offer(g.s, r.id, r.load);
        if (offer?.can && !offer.owned) r.buy = { gate: r.id, load: r.load };
        break;
      }
      case "wallForged":
        if (receipt?.gate !== r.id || receipt.load !== r.load) return false;
        return equip(true);
      case "wallSelect":
        return equip(false);
    }
    function equip(buy) {
      if (!Y.fit(g, r.id, r.load, buy)) return false;
      h.say(B.names[r.id] + "重弩已装入" + Y.heads[r.load].name);
      h.chime();
      return true;
    }
    return false;
  }
  function payment(g, r, { btn }) {
    const o = g.s.bastion,
      offer = Y.offer(g.s, r.id, r.load);
    const { stock, can, equipped, owned } = offer;
    if (o.kinds[r.id] !== 0)
      return `<small>当前是${B.engines[o.kinds[r.id]].name}。先回工坊装配重弩台。</small>${btn("wallWorkshop", "返回工坊装配", "cta")}`;
    if (owned)
      return `<small>三闸共用此图样，随时可以免费换箭。</small>${btn("wallSelect", equipped ? B.names[r.id] + "已装配" : "装入" + B.names[r.id] + "重弩", "cta primary", equipped || !can)}`;
    const fee = (name, limit, n) =>
      n ? `<span class="${limit < n ? "warning" : ""}">${name} ${limit}/${n}</span>` : "";
    const due =
      fee("铜螺", o.shells, stock.shells) +
      stock.loot.map((n, k) => fee(FrostCompany.names[k], g.s.company.loot[k], n)).join("");
    const pay = r.buy
      ? `<div class="pair">${btn("wallDecline", "取消")}${btn("wallForged", "确认锻造", "primary", !can)}</div>`
      : btn("wallOrder", o.wins[0] ? "锻造图样并装配　›" : "守城一阶首胜后可锻造", "cta primary", !can);
    const hints = stock.loot.map((n, k) => (n ? Frost.jobs[k].name : "")).filter(Boolean);
    return `<div class="cost">${due}</div><small>${r.buy ? "消耗以上材料，三闸永久解锁。" : "铜螺来自守城，材料来自横版远征「" + hints.join("」「") + "」。"}</small>${pay}`;
  }
  function panel(g, view, ui, h) {
    const { title, btn, detailTools } = h,
      r = ui.rack,
      o = g.s.bastion;
    const { load, mode, id } = r;
    const tier = o.tiers[id],
      stock = Y.heads[load],
      spec = B.hardware(g, id, tier, 0);
    const power = B.firepower(spec, ui.rank);
    const trial = F.throwBolt(load, tier, power, mode);
    const round = (t) => Number(t.toFixed(1));
    const racks = Y.heads
      .map((v, i) => {
        const tag = Y.offer(g.s, id, i);
        return btn(
          "wallArrow:" + i,
          glyph(i, v.color) +
            `<span>${v.name}<small>${tag.equipped ? "已装配" : tag.owned ? "已解锁" : "待锻造"}</small></span>`,
          load === i ? "active" : "",
        );
      })
      .join("");
    const tabs = F.tests.map((v, i) => btn("wallDrill:" + i, v.name, mode === i ? "active" : "")).join("");
    const lenses = F.lenses.map((v, i) => btn("wallLens:" + i, v, r.focus === i ? "active" : "")).join("");
    title(
      B.names[id] + "重弩　·　校射台",
      `<div class="wall-fitting proof-window">
       <nav class="proof-racks">${racks}${btn("wallWorkshop", "返回工坊")}</nav>
       <div class="display-case wall-model proof-model" style="--shot:${stock.color}">
         <section class="showpiece">${detailTools}
           <div class="proof-time"><b id="bolt-state"></b><time id="bolt-clock"></time></div>
           <canvas id="blueprint" tabindex="0" width="1096" height="843" aria-label="重弩校射。拖动旋转，滚轮放大，空格播放，逗号和句号逐帧查看。"></canvas>
           <div class="proof-line">
             ${btn("wallShoot", "试射", "primary")}
             <input id="bolt-track" type="range" min="0" max="1000" step="1" value="0" aria-label="校射进度">
             ${btn("wallStep:-1", "‹")}${btn("wallStep:1", "›")}
           </div>
           <div class="proof-lens">${lenses}</div>
           <div class="proof-hint">空格试射或暂停　·　拖动环视　·　滚轮缩放</div>
         </section>
         <article>
           <div class="wall-line"><h3>${stock.name}　<em>Lv.${tier}</em></h3><b>${stock.speed} 米/秒</b></div>
           <p>${stock.note}</p>
           <div class="wall-values"><div>标定伤害 <b>${round(power * stock.weight)}</b></div><div>对首领 <b>${round(power * stock.weight * stock.leader)}</b></div></div>
           <div class="proof-tests">${tabs}</div>
           <small>${F.tests[mode].note}</small>
           <div class="proof-reading">
             <div class="wall-line"><div id="bolt-status"></div>${btn("wallSnap", "落点")}</div>
             <div id="bolt-damage"></div>
           </div>
           <small>${ui.rank} 阶校射不耗材料，未计护甲、暴击及随机伤害。</small>
           <div class="wall-cost">${payment(g, r, h)}</div>
         </article>
       </div>
    </div>`,
      true,
    );
    const canvas = document.querySelector("#blueprint");
    view.preview(canvas, { battery: 0, load, tier, proof: trial }, undefined, undefined, r.angle);
    bind(r, view.inspection, canvas, trial);
  }
  function bind(r, studio, canvas, trial) {
    const root = canvas.closest(".proof-model"),
      get = (id) => root.querySelector("#bolt-" + id);
    const button = (cmd) => root.querySelector('[data-act="' + cmd + '"]');
    const slider = get("track"),
      play = button("wallShoot");
    button("wallStep:-1").setAttribute("aria-label", "上一帧");
    button("wallStep:1").setAttribute("aria-label", "下一帧");
    let running = false;
    function report(u) {
      const s = trial.read(u);
      r.u = u;
      slider.value = String(Math.round(u * 1000));
      get("state").textContent = s.note;
      get("clock").textContent = Math.round(s.t * 1000) + " ms";
      slider.setAttribute("aria-valuetext", s.note + " " + Math.round(s.t * 1000) + " 毫秒");
      const range = Math.hypot(s.round.x, s.round.z);
      get("status").textContent =
        "命中 " + s.recent.length + "　·　标定总伤害 " + Number(s.damage.toFixed(1));
      get("damage").textContent = s.recent.length
        ? r.load === 2
          ? "牵制 " + s.held.toFixed(2) + " 秒　少走 " + s.denied.toFixed(2) + " 米"
          : s.recent.map((h) => Number(h.n.toFixed(2))).join("　→　") + "　伤害"
        : s.t >= trial.last
          ? "未命中　·　到达 " + range.toFixed(2) + " 米"
          : "距弩轴 " + range.toFixed(2) + " 米　高度 " + s.round.y.toFixed(2) + " 米";
      if (u === 1) running = false;
      play.textContent = running ? "暂停" : u === 0 ? "试射" : u === 1 ? "重播" : "继续";
      return { u, focusId: r.focus };
    }
    const step = (u) => {
      running = false;
      studio.study(report(Math.max(0, Math.min(1, u))));
    };
    const go = () => {
      if (running) return step(r.u);
      const from = r.u >= 0.998 ? 0 : r.u;
      running = true;
      report(from);
      studio.replay((k) => report(k >= 1 ? 1 : from + (1 - from) * k), 6.6 * (1 - from));
    };
    const select = (i) => {
      if (!F.lenses[i]) return;
      r.focus = i;
      F.lenses.forEach((_, j) => button("wallLens:" + j).classList.toggle("active", i === j));
      if (!running) step(r.u);
    };
    slider.oninput = () => step(slider.valueAsNumber / 1000);
    canvas.addEventListener("pointerdown", () => {
      running = false;
      report(r.u);
    });
    r.drive = (cmd, n) => {
      r.angle = studio.angle();
      switch (cmd) {
        case "wallShoot":
          go();
          break;
        case "wallStep": {
          const t = trial.time(r.u) + Math.sign(n) / 240;
          step(t <= 0 ? 0 : trial.phase(t));
          break;
        }
        case "wallSnap":
          step(trial.phase((trial.shots[0]?.time ?? trial.stop) + 0.032));
          break;
        case "wallReset":
          step(0);
          break;
        case "wallLens":
          select(n);
          break;
        default:
          return false;
      }
      return true;
    };
    studio.onDispose = () => {
      r.drive = null;
    };
    if (r.u || r.focus) step(r.u);
    else report(0);
  }
  function key(e, r) {
    if (!r?.drive || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return false;
    const step = e.code === "Period" ? 1 : e.code === "Comma" ? -1 : 0;
    const cmd = step ? "wallStep" : { Space: "wallShoot", KeyR: "wallReset", KeyH: "wallSnap" }[e.code];
    if (!cmd) return false;
    e.preventDefault();
    if (!e.repeat || step) r.drive(cmd, step);
    return true;
  }
  return { panel, act, open, key };
})();
