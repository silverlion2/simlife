"use strict";
// Atlas spread, expedition overlay and sound cues. Only the model can
// spend a ration, start a hunt, open a socket or record a homecoming.
const FrostKnellUI = (() => {
  const K = FrostKnell,
    T = FrostTrail;
  const { max, ceil, PI } = Math;
  const region = (n) => T.regions[n];
  const tint = (z) => "#" + K.regions[z].tint.toString(16).padStart(6, "0");
  const bell =
    () => `<svg class="kb-glyph" aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.6">
    <circle cx="16" cy="4.4" r="2.2"/><path d="M4 23 Q9 21 9 12 Q9 7 16 7 Q23 7 23 12 Q23 21 28 23 V25 H4Z M8 20H24 M13 14L16 10L19 14L16 18Z M13.5 26 A2.5 2.5 0 0 0 18.5 26"/>
  </svg>`;
  function invite(g, z, ordinary, btn) {
    if (!K.available(g.s, z)) return ordinary;
    const recovered = g.s.saga.bells.wins[z];
    return `<div class="kb-lanes">${ordinary}${btn("knell:" + z, bell() + (recovered ? "再渡" : "夜渡"), "kb-choose")}</div>`;
  }
  function atlas(g, ui, { btn, title }, tool) {
    const s = g.s,
      b = s.saga.bells,
      z = ui.index - 1,
      area = K.regions[z];
    const arch = K.regions
      .map((p, i) => {
        const can = K.available(s, i);
        const record = b.wins[i];
        return `<button class="kb-arch" type="button" data-act="knell:${i}" style="--sx:${i * 50}%;--lamp:${tint(i)}"
        aria-pressed="${i === z}" ${can ? "" : "disabled"}>
        <span class="kb-scene" aria-hidden="true"></span>
        <span class="kb-plaque"><b>${region(i).name}</b><small>${can ? (record ? "已渡 " + record + " 回" : "未渡") : "未开放"}</small></span>
        ${record ? `<i class="kb-seal ${b.answered[i] ? "bright" : ""}" aria-label="${b.answered[i] ? "已点亮" : "已取回"}${p.bell}">${bell()}</i>` : ""}
      </button>`;
      })
      .join("");
    const pick = ui.pick;
    const slot = area.slots[pick],
      set = FrostArsenal.sets[z + 1];
    const rows = area.slots
      .map(
        (j, i) => `<button type="button" data-act="knellPick:${i}" aria-pressed="${i === pick}">
      ${FrostArmory.icon(j)}<span>${Frost.slots[j]}</span></button>`,
      )
      .join("");
    const full = FrostKits.carry <= s.bag.length && FrostKits.capacity <= s.kits.chest.length;
    const legend = b.answered[z]
      ? area.memory
      : `两灯齐明，击败执铃人，封印厅才会开启。取回的${area.bell}会挂上东港木桩。`;
    title(
      "夜渡　·　失声的铜铃",
      `<div class="kb-page" style="--lamp:${tint(z)}">
      <div class="kb-painting"><div class="kb-triptych">${arch}</div>
      <div class="kb-legend">${bell()}<span>${legend}</span></div></div>
      <section class="kb-bill"><div class="kb-sigil"><small>九室遗迹　·　${region(z).name}</small>
      <h2>${area.name}</h2></div>
      <div class="kb-text"><p>它沿桥追来。先清空灯厅，在引航灯旁等它，借灯火震碎铃甲。</p>
      <p><b>${area.call}</b>　${area.cue}也可朝铃心精准架挡。</p></div>
      <div class="kb-promise"><b>指定战利品</b><span>${set.name}</span></div>
      <div class="kb-slots">${rows}</div>
      <small class="kb-reward">器魂 · ${FrostHeritage.bySlot[slot].name}　<span>双孔　破铃甲得三孔</span></small>
      <div class="chart-rank">${tool(btn, "chartRank", ui.rank, g.clears(z) + 1, "阶")}<small>通关 · 魂核 × ${ui.rank * (z + 2)}</small></div>
      ${full ? `<div class="kb-capacity">背包和装备箱已满，掉落可能分解。${btn("knellBag", "整理装备")}</div>` : ""}
      <div class="pair">${btn("knellBack", "返回海图")}${btn("knellStart", full ? "满仓出航" : "启程夜渡　›", "primary")}</div>
      </section>
      </div>`,
      true,
    );
  }
  function choose(g, ui, n) {
    if (!g.town || !K.available(g.s, n)) return false;
    if (ui.index !== n + 1) ui.rank = 1;
    ui.index = n + 1;
    ui.watch = true;
    return true;
  }
  const phase = (g) => {
    const t = g.trail,
      n = t.night;
    const when = ceil(K.eta(t));
    if (n.state === "asleep") return "离开码头后，执铃人会从北面出发";
    if (n.state === "hunt") return (n.hurry ? "灯火引路" : "沿桥追来") + " · 约 " + when + " 秒";
    if (n.state === "enter") return "执铃人进场";
    if (n.state === "quiet") return n.unbound ? "铃甲已破 · 三孔" : "执铃人已倒下 · 双孔";
    const e = n.owner;
    const w = K.incoming(n);
    if (w) {
      const t = max(0, w.wind - w.age + (Frost.distance(g.h, w) - K.rim) / w.speed);
      return (
        (w.index ? "第二响" : K.regions[g.zone].call) +
        " · " +
        (K.safe(w, g.h) ? "守住金线" : "迎金线或架挡") +
        " " +
        t.toFixed(1) +
        " 秒"
      );
    }
    if (e?.stun > 0 && n.unbound) return "铃甲已破 · 追击";
    return n.unbound ? "铃甲已破" : "身披铃甲 · 迎金线或架挡";
  };
  function heading(g, boss, info) {
    const t = g.trail,
      n = t.night,
      r = t.rooms[t.active],
      q = K.regions[g.zone];
    if (!n || boss) return null;
    if (n.state === "duel" || n.state === "enter") return [q.name, phase(g)];
    const area = "夜渡 · " + region(g.zone).name;
    if (n.state === "quiet") return [area, info];
    if (n.state === "asleep") return [area, "抢占引航灯　·　M 追踪执铃人"];
    return [area, (r ? "守卫 " + g.enemies.length : "灯 " + t.lamps + "/2") + "　·　" + phase(g)];
  }
  function guidance(g) {
    const t = g.trail,
      n = t.night;
    if (n.state === "quiet") {
      if (K.vaultOpen(t))
        return n.unbound
          ? "已开封。前往北厅，铜铃会打断守护者的第一次信物施法。"
          : "已开封。前往北面的封印厅，击败守护者。";
      return "沿桥寻找引航灯。两盏都亮起后，前往北面的封印厅。";
    }
    if (n.state === "duel") return K.regions[g.zone].cue + "精确架挡也能震碎铃甲。";
    return "红线是它的来路。先清灯厅守卫，在引航灯旁等候可以引它加速，震碎铃甲。两灯亮起并击败它才能进入北厅。";
  }
  function receipt(g) {
    const t = g.trail,
      n = t.night,
      q = K.regions[g.zone];
    if (!n.granted)
      return n.state === "quiet"
        ? "铜铃落在最后一座桥上。再次夜渡，仍可指定同一个部位。"
        : "先去一座灯厅清守卫。执铃人到达后，让灯火破甲，或在铃波抵达时迎向金线。";
    const held = g.s.bag.includes(n.prize) ? "背包" : g.s.kits.chest.includes(n.prize) ? "装备箱" : "已分解";
    const piece = Frost.slots[n.slot] + " · " + (n.unbound ? "三孔" : "双孔") + " · " + held;
    const medal = n.bright ? "东港的" + q.bell + "亮了。" : n.first ? "东港挂起了" + q.bell + "。" : "";
    const key = n.lured ? "灯火破甲" : n.unbound ? "接铃 " + n.returns + " 次" : "强攻破阵";
    return (
      key +
      "　·　" +
      piece +
      "<br>" +
      medal +
      "取回" +
      region(g.zone).heirloom +
      "。" +
      (t.rescued ? region(g.zone).ally + " 已登船。" : "") +
      (medal ? "<br>回城后按 B、W 步行，按 R 换景到东港归铃，按 E 听铃。" : "")
    );
  }
  const marker = (n) => (n.state === "duel" ? n.owner : n);
  function map(t) {
    const n = t.night;
    if (!n || n.state === "quiet") return "";
    const p = marker(n);
    const coord = (v) => 150 + v * 6.25;
    const x = coord(p.x),
      z = coord(p.z) - 6;
    const d = n.path.map((id) => "L" + coord(t.rooms[id].x) + " " + (coord(t.rooms[id].z) - 6)).join(" ");
    const near = T.nearest(t, p.x, p.z);
    const chamber = Math.max(Math.abs(p.x - near.x), Math.abs(p.z - near.z)) < T.half;
    const anchorX = chamber ? coord(near.x) : x;
    const anchorZ = chamber ? coord(near.z) - 6 : z;
    const glyph = `<span class="kb-pin" style="--bx:${anchorX / 3}%;--bz:${anchorZ / 3}%" aria-label="执铃人">${bell()}</span>`;
    return (
      `<svg viewBox="0 0 300 300" preserveAspectRatio="none" class="kb-track" aria-hidden="true">
      <path d="M${x} ${z} ${d}"/></svg>` + glyph
    );
  }
  function mini(ctx, t, point) {
    const n = t.night;
    if (!n || n.state === "quiet") return;
    const p = marker(n);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(...point(p));
    for (const id of n.path) ctx.lineTo(...point(t.rooms[id]));
    ctx.lineWidth = 6;
    ctx.setLineDash([8, 5]);
    ctx.strokeStyle = "#ff6545";
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.translate(...point(p));
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(12, 0);
    ctx.lineTo(0, 16);
    ctx.lineTo(-12, 0);
    ctx.closePath();
    ctx.fillStyle = "#9e1f14";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#ffcf89";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-6, 4);
    ctx.quadraticCurveTo(-4, 3, -4, -2);
    ctx.arc(0, -2, 4, PI, PI * 2);
    ctx.quadraticCurveTo(4, 3, 6, 4);
    ctx.closePath();
    ctx.fillStyle = "#ffe194";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 6, 1.6, 0, PI * 2);
    ctx.fill();
    ctx.restore();
  }
  function bronze(note, base, gain) {
    note(778, 113, 0.075, "triangle", 0.141 * gain);
    for (const [r, level, life] of [
      [0.507, 0.074, 0.989],
      [1, 0.083, 1.319],
      [1.197, 0.038, 0.914],
      [2.023, 0.044, 0.733],
      [3.261, 0.035, 0.424],
      [4.041, 0.018, 0.254],
    ]) {
      note(base * r, base * r * 0.993, life, "sine", level * gain, 0.009);
    }
  }
  function dock(note, z, bright) {
    bronze(note, [191, 147, 223][z] * (bright ? 1.31 : 1), 0.74);
  }
  function sound(g, { event, value }, note, say) {
    const z = g.zone;
    if (!g.trail?.night) return;
    if (event === "raise") {
      note(75, 219, 0.72, "triangle", 0.049);
      note(1441, 741, 0.42, "sine", 0.017);
      return;
    }
    if (event === "wake") {
      say("执铃人沿桥追来　·　先占灯厅");
      note(99, 45, 0.862, "triangle", 0.092);
      return;
    }
    if (event === "enter") {
      note(151, 57, 0.59, "triangle", 0.095);
      return;
    }
    // Strike and inharmonic bronze partials of a single hand bell.
    const distance = event === "near";
    if (!distance && !["sound", "answer", "parry", "lamp", "vow", "quiet"].includes(event)) return;
    const bright = event === "answer" || event === "parry" || event === "lamp" || event === "vow";
    const base =
      [191, 147, 223][z] *
      (bright ? 1.31 : event === "quiet" ? 0.71 : 1) *
      (event === "sound" && value.index ? 0.922 : 1);
    const gain = distance ? 0.4 : bright ? 1 : 0.73;
    bronze(note, base, gain);
    if (bright) {
      if (event === "vow") say("归铃 · 已打断" + T.specials[z][0]);
      else
        say((event === "lamp" ? "灯火破甲" : event === "parry" ? "精准架挡" : "接住铃波") + "　·　三孔已开");
    }
  }
  return { invite, atlas, choose, phase, heading, guidance, receipt, map, mini, sound, dock };
})();
