"use strict";
// A return to a keeper's seal is always voluntary. The original oath, the
// rematch and the four sealed items share the portrait and the same door.
const FrostStormUI = (() => {
  const T = FrostStorm,
    A = FrostArsenal;
  const { min, max, ceil } = Math;
  const names = ["苔原狼王", "铸心蛛母", "月冕夜枭"];
  const traits = ["荆棘", "熔铜", "月冕"];
  const lessons = [
    "避开第一道棘痕，金纹一亮就踏回去。避开十字交点，别撞上第二道荆棘。",
    "先退到内圈外。内圈炸开后，冲回蛛母脚边的金纹，躲开外圈的火浪。",
    "站在羽扇间的空隙，等第一轮飞羽落下，再踏入一片金纹。想稳妥些就贴近圆心。",
  ];
  const subtitles = ["落雷", "落雷与余波", "余波与回雷"];
  const colour = ["#afe4a8", "#ffbd76", "#a5e6ff"];
  const relic = (id) =>
    `<svg aria-hidden="true" viewBox="0 0 32 32"><path d="${A.sets[id + 1].motif}"/></svg>`;
  function name(s, l) {
    return (
      (s.storm?.offers[l.id] ? "领取猎获 · " : T.unlocked(s, l.id) ? "风暴试炼 · " : "") +
      (T.unlocked(s, l.id) ? names[l.id] : l.name)
    );
  }
  function note(s, l) {
    const i = l.id;
    return s.storm.offers[i]
      ? "猎获已封存。回到纹章，" + (s.storm.offers[i].echo ? "可选原铸或回火，" : "") + "从四件" + A.sets[i + 1].name + "套装里挑一件。"
      : "风暴试炼 · " + T.names[i] + " " + s.storm.ranks[i] + "/3。可反复应战，胜后自选套装部位。";
  }
  function selection(s, l) {
    const id = l.id;
    return { rank: min(3, 1 + s.storm.ranks[id]), seal: s.storm.offers[id], index: -1, fit: false, variant: 0 };
  }
  function portrait(l, s, offer, base) {
    const id = l.id;
    const items = base
      ? "两块誓石已点亮"
      : "胜场　" + s.storm.wins[id] + "　　骑具　" + s.storm.ranks[id] + " / 3";
    return `<figure class="ts-plate ts-face${id}"><span>${relic(id)} ${FrostReach.regions[FrostReach.biome(l.x, l.z)]}</span>
     <figcaption><small>${offer ? "猎获已封存" : items}</small><h2>${l.name}</h2></figcaption>
   </figure>`;
  }
  function promise(l, btn) {
    return `<section class="ts-task"><small>誓石守护兽　·　${traits[l.id]}</small><h3>${l.move}</h3>
    <p>${lessons[l.id]}</p>
    <div class="ts-gift">${relic(l.id)}<div><b>赤麋骑装 · ${FrostCamping.coats[l.id + 1]}</b><span>踏金纹后趁空门追斩，掉落至少为稀有。</span></div></div>
    <p class="ts-tip">踏印后 1.92 秒内用普攻或武器战技命中。离开光环即可撤离。</p>
    <footer>${btn("rwTrial", "应战", "primary mh-default")}${btn("close", "继续探索")}</footer></section>`;
  }
  function bout(l, s, state, btn) {
    const id = l.id,
      rank = state.rank,
      level = T.levels[rank];
    const i = id * 3 + rank - 1,
      p = s.storm;
    const aim = T.stats(l, rank);
    const tier = p.best[i] ? "最快 " + T.format(p.best[i]) : "尚未完成";
    const locked = "取胜解锁 · " + level + T.names[id];
    return `<section class="ts-task">
    <div class="ts-line"><small>${A.sets[id + 1].name}　·　${names[id]}</small><b>${tier}</b></div>
    <nav aria-label="选择试炼难度">${[1, 2, 3]
      .map((k) => {
        const open = T.available(s, id, k);
        const tick = p.ranks[id] >= k;
        return `<button data-act="rwSquall:${k}" aria-pressed="${rank === k}" ${open ? "" : "disabled"}>${tick ? "✓ " : ""}${T.levels[k]}
      <span>${open ? subtitles[k - 1] : "先过" + T.levels[k - 1]}</span></button>`;
      })
      .join("")}</nav>
    <div class="ts-line"><h3>${l.move}</h3><span>生命 ${aim.hp}　·　韧性 ${aim.toughness}</span></div>
    <p>${l.hint}。带着<em>蓝圈</em>靠近它，变成<strong>金圈</strong>后立即闪开。${T.rules[rank]}</p>
    <div class="ts-gift">${relic(id)}<div><b>${p.ranks[id] < rank ? locked : T.names[id] + " · " + level + " 已获"}</b>
      <span>${rank === 1 ? "稀有" : "稀有或传说"}四选一。引雷满孔，踏印追斩可选回火锻法。</span></div></div>
    <footer>${btn("rwStormStart:" + rank, "应战 · " + level, "primary mh-default")}${btn("close", "再准备一下")}</footer>
   </section>`;
  }
  const mod = (gear) => gear.imprint.mods.map(A.describe).join("　·　");
  function fitting(g, piece, state, detailTools) {
    const s = g.s,
      old = s.equip[piece.slot];
    const outfit = s.equip.slice();
    outfit[piece.slot] = piece;
    const title = Frost.gearName(piece);
    const tab = `<button class="ts-try" data-act="rwWearStorm" aria-pressed="${state.fit}" aria-keyshortcuts="C">
      ${state.fit ? "查看属性" : "试穿实物"}　<kbd>C</kbd>
    </button>`;
    if (state.fit)
      return `<section class="ts-case">
      <div class="ts-cut showpiece">${detailTools}
        <canvas id="mannequin" width="616" height="706" tabindex="0" aria-label="${title}，可拖动旋转或用滚轮缩放"></canvas>
        <small>拖动旋转　·　滚轮缩放</small>
      </div>${tab}</section>`;
    const after = g.assess(outfit);
    const set = piece.imprint.family;
    const count = after.counts[set];
    const progress = A.sets[set].powers
      .map(([name], index) => {
        const at = 2 * (index + 1);
        return `<div class="${count >= at ? "ts-ready" : ""}">${at} 件　${name}</div>`;
      })
      .join("");
    return `<section class="ts-case" aria-label="与身上装备比较">
      <div class="ts-changes" tabindex="0">
        <small>试穿 · ${A.slots[piece.slot]}　/　物等 ${piece.imprint.level}</small>
        <h3 class="t${piece.tier}">${title}</h3>
        <p>换下　${old ? Frost.gearName(old) : "空位"}</p>
        ${FrostLoot.delta(g, after, s)}
        <details class="ts-powers"><summary>套装效果　${g.attributes.counts[set]} → ${count} 件</summary>${progress}</details>
        ${piece.tier === 3 && g.attributes.relic[piece.slot] ? `<b class="ts-bonus">保留传说 · ${Frost.relics[piece.slot]}</b>` : ""}
      </div>${tab}</section>`;
  }
  function showItem(g, piece, view) {
    const equipment = g.s.equip.slice();
    equipment[piece.slot] = piece;
    const display = FrostLivery.wear(g.s, equipment, undefined, piece.slot);
    view.preview(
      document.querySelector(".ts-cut canvas"),
      null,
      display,
      g.s.tide,
      piece.slot === 8 ? Math.PI + 0.28 : piece.slot === 9 ? 0.48 : -0.43
    );
  }
  function prizes(g, l, state, btn) {
    const s = g.s,
      id = l.id,
      o = state.seal;
    const last = g.range.lastStorm?.id === id ? g.range.lastStorm : null;
    const gears = T.slots[id].map((slot) => T.preview(s, id, slot, state.variant));
    const active = gears[state.index],
      where = T.destination(s);
    const detail = active ? mod(active) : "选一个部位查看词缀。离开后，猎获仍留在这里。";
    return `<section class="ts-task ts-pick">
     <div class="ts-line"><h3 class="t${o.tier}">${A.sets[id + 1].name} · ${o.tier === 3 ? "传说" : "稀有"}</h3>
       <b>${T.levels[o.rank]}${last ? "　" + T.format(last.time) + (last.record ? " · 新纪录" : "") : ""}</b></div>
     ${o.echo ? `<div class="ts-reheat">
       <span>${o.charged ? "引雷满孔" : "踏印追斩"} · 只取一件</span>
       <button type="button" data-act="rwTemperStorm" aria-keyshortcuts="V" aria-pressed="${state.variant===1}" title="对比两种锻法的外观、主属性与词缀">
         <b>原铸</b> ⇄ <b>回火</b><kbd>V</kbd>
       </button></div>` :
       `<p class="ts-tip">${o.charged ? "引雷成功 · 全部满孔" : "赢得一件套装"}　·　四选一</p>`}
     <div class="ts-grid" role="group" aria-label="选择一件套装">${gears
       .map(
         (
           piece,
           k
         ) => `<button data-act="rwSpoils:${k}" aria-pressed="${k === state.index}" title="${mod(piece)}">
       ${FrostArmory.icon(piece, s.tide)}
       <span><b>${piece.name.split("·").at(-1)}</b><small>${A.slots[piece.slot]} · ${piece.imprint.holes} 孔</small><i>${FrostArmory.mainStats(piece, "　")}</i></span></button>`
       )
       .join("")}</div>
     <p class="ts-mod" aria-live="polite">${where ? detail : "背包和装备箱都满了。回港腾出一个空位，再来领取。"}</p>
     <footer>${btn("rwTakeStorm", active && where ? "放入" + where + " · " + A.slots[active.slot] : "领取一件", "primary" + (active && where ? " mh-default" : ""), !active || !where)}${active ? FrostSparringUI.entry : ""}${btn("close", "留在此处", active && where ? "" : "mh-default")}</footer>
   </section>`;
  }
  function panel(g, u, { title, btn, view, detailTools }) {
    const { p: l } = u.reply;
    const s = g.s,
      state = u.reply.trial;
    const base = !T.unlocked(s, l.id),
      o = state.seal;
    const current = o && T.preview(s, l.id, T.slots[l.id][state.index], state.variant);
    title(
      base ? "誓石之约" : o ? "选择猎获" : "风暴试炼",
      `<article class="ts-room" style="--keeper:${colour[l.id]}">${current ? fitting(g, current, state, detailTools) : portrait(l, s, o, base)}
       ${base ? promise(l, btn) : o ? prizes(g, l, state, btn) : bout(l, s, state, btn)}</article>`,
      true
    );
    if (current)
      FrostSparringUI.bind(() => state.seal === s.storm.offers[l.id] && ({
        slot: current.slot,
        storm: { id: l.id, index: state.index, variant: state.variant },
      }));
    if (current && state.fit && view) showItem(g, current, view);
  }
  function action(g, u, cmd, n, { refresh, close, say }) {
    const { p: l, trial: q } = u.reply;
    if (!q || !T.unlocked(g.s, l.id)) return;
    if (q.seal) {
      if (q.seal !== g.s.storm.offers[l.id]) return close();
      if (cmd === "rwSpoils" && Number.isInteger(n) && n >= 0 && n < 4) {
        q.index = n;
        return refresh();
      }
      if (cmd === "rwTemperStorm" && q.seal.echo) {
        q.variant = q.variant === 1 ? 0 : 1;
        if (q.index < 0) q.index = 0;
        return refresh();
      }
      if (cmd === "rwWearStorm") {
        if (q.index < 0) q.index = 0;
        q.fit = !q.fit;
        return refresh();
      }
      if (cmd === "rwTakeStorm") {
        if (T.claim(g, l, T.slots[l.id][q.index], q.seal, q.variant)) return close();
        say("猎获还在纹章上。请留一个空位。");
      }
      return;
    }
    if (cmd === "rwSquall" && T.available(g.s, l.id, n)) {
      q.rank = n;
      return refresh();
    }
    if (cmd === "rwStormStart" && q.rank === n) {
      if (FrostSpoor.begin(g, l.id, q.rank)) return close();
      close();
      say("靠近纹章，等追兵离开。");
    }
  }
  function key(g, u, e, act) {
    const reply = u.reply;
    if (!reply?.trial || reply.busy || e.altKey || e.ctrlKey || e.metaKey) return false;
    const q = reply.trial;
    if (q.seal?.echo && e.code === "KeyV") {
      e.preventDefault();
      if (!e.repeat) act("rwTemperStorm");
      return true;
    }
    if (q.seal && (e.code === "KeyC" || (q.fit && e.code === "Escape"))) {
      e.preventDefault();
      if (!e.repeat) act("rwWearStorm");
      return true;
    }
    const dir = ["ArrowUp", "ArrowLeft"].includes(e.code)
      ? -1
      : ["ArrowRight", "ArrowDown"].includes(e.code)
        ? 1
        : 0;
    if (!dir) return false;
    if (!T.unlocked(g.s, reply.p.id)) return false;
    e.preventDefault();
    if (q.seal) {
      const step = e.code === "ArrowUp" || e.code === "ArrowDown" ? dir * 2 : dir;
      if (q.fit && e.repeat) return true;
      act("rwSpoils:" + (q.index < 0 ? 0 : (4 + q.index + step) % 4));
    } else {
      const last = min(3, g.s.storm.ranks[reply.p.id] + 1);
      act("rwSquall:" + (1 + ((q.rank - 1 + dir + last) % last)));
    }
    return true;
  }
  function cue(hunt) {
    const p = T.phase(hunt);
    if (!p || p.left <= 0) return null;
    const seconds = (ceil(p.left * 10) / 10).toFixed(1);
    return p.chase
      ? (p.echo ? "回雷" : "引雷") + " · 靠近守护兽"
      : p.ring
        ? "余波 " + seconds + "　回圆心"
        : "落雷 " + seconds + "　离开金圈";
  }
  return { name, note, selection, panel, action, key, cue };
})();
