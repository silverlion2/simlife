"use strict";
// The stall owns two receipts, not loose items. Trying on a pattern
// never changes equipment or the signed receipt. Both shelves use
// FrostMoot's current quote for display and for the final purchase.
const FrostAssayUI = (() => {
  const M = FrostMoot,
    P = FrostPennants,
    K = FrostKits,
    A = FrostArsenal;
  const { gearName, tiers, zones } = Frost;
  const on = (b) => 'aria-pressed="' + b + '"';
  const lock = (b) => (b ? " disabled" : "");
  const base = () => ({
    quote: null,
    item: 0,
    confirm: false,
    hold: false,
    previous: null,
    fit: false,
    slot: -1,
    depot: false,
  });
  const clear = (u) => {
    u.confirm = false;
    u.hold = false;
    u.previous = null;
  };
  function shelf(s, u, lot = s.moot.market || s.moot.reserve) {
    const item =
      u.quote === lot
        ? u.item
        : Math.max(
            0,
            M.wares(s, lot).findIndex((r) => r.gear.tier === 3)
          );
    Object.assign(u, base(), {
      quote: lot,
      item,
      depot: s.bag.length >= K.carry && s.kits.chest.length < K.capacity,
    });
  }
  const current = (s, u) => M.quote(s, u.item, u.quote, u.slot);
  const room = (s, depot) => (depot ? s.kits.chest.length < K.capacity : s.bag.length < K.carry);
  const shortfall = (s, u, row) =>
    !room(s, u.depot)
      ? u.depot
        ? "私库已满"
        : "背包已满"
      : row.marks > s.moot.marks
        ? "还缺 " + (row.marks - s.moot.marks) + " 猎印"
        : row.cloth > s.pennants.cloth
          ? "还缺 " + (row.cloth - s.pennants.cloth) + " 帆布"
          : "";
  function payment(s, u, row) {
    const missing = shortfall(s, u, row);
    return `<div class="mh-coins"><span>${row.marks} 猎印　${row.cloth} 帆布</span>
        <button class="mh-go" data-act="${u.confirm ? "mhPay" : "mhTrade"}" ${lock(!!missing)}>${
          missing ||
          (u.confirm ? "确认送入" + (u.depot ? "私库" : "背包") : u.slot >= 0 ? "移铸并兑换" : "兑换这件")
        }</button>
        ${u.confirm ? '<button data-act="mhCancel">取消</button>' : ""}</div>`;
  }
  // Forecast only. An itinerary can still be cancelled or a captain can escape.
  function forecast(g) {
    const s = g.s,
      p = P.next(s);
    if (s.paused) return "远征休整中";
    const active = P.active(s),
      met = P.locked(s) && active >= 0;
    if (!met && p.id < 0) return "下达随队令";
    let remaining = (met ? 0 : p.offset) + 1,
      seconds = -s.tick * g.period;
    const route = s.company.itinerary;
    if (route)
      for (const [region, , count] of route.legs) {
        const n = Math.min(remaining, count);
        seconds += n * g.periodAt(region);
        remaining -= n;
        if (!remaining) break;
      }
    const when = Math.max(1, Math.ceil(seconds + remaining * (route ? g.periodAt(route.home) : g.period)));
    return P.names[met ? active : p.id] + " · 约 " + when + " 秒结算";
  }
  function material(row) {
    const piece = row.gear,
      im = piece.imprint;
    const mods = im.mods
      .map((v) => `<span>${A.describe(v)} <small>T${v.rank} · ${v.roll}%</small></span>`)
      .join("");
    return `<h2 class="t${piece.tier}">${gearName(piece)}</h2>
       <p>${A.slots[piece.slot]}　·　等级 ${im.level}　·　${im.holes} 孔</p>
       <strong>${FrostArmory.mainStats(piece)}</strong>
       <div class="mh-mods">${mods}</div>
       ${piece.tier === 3 ? `<p class="t3">✦ ${Frost.relics[piece.slot]}</p>` : ""}`;
  }
  const label = (lot) => zones[lot.zone].name + "　" + lot.rank + " 阶" + (lot.hard ? " 险猎" : "");
  function trial(s, u, source, piece, tools) {
    const can = s.flagstaff.level >= 2;
    const owned = FrostTransposition.owned(s, piece.imprint.family);
    const slots = A.slots
      .map(
        (
          name,
          i
        ) => `<button data-act="mhSlot:${i}" title="${name} · ${owned[i] ? "已有 " + owned[i] + " 件" : "尚未持有"}"
       ${on(i === piece.slot)}${lock(!can && i !== source.slot)}>${name}<small class="${owned[i] ? "" : "as-missing"}">${i === source.slot ? "原件" : owned[i] ? owned[i] + " 件" : "缺"}</small></button>`
      )
      .join("");
    return `<section class="as-plan">
       <h2>${A.sets[piece.imprint.family].name}　<small>已集 ${owned.filter(Boolean).length} / 12</small></h2>
       <div class="as-cuts">${slots}</div>
       ${
         can
           ? "<small>换部位加 1 猎印" +
             (s.moot.letters === M.letters ? "，帆布免加收" : "和 1 帆布") +
             "。保留套装、品质和孔数，冲突词缀改换类型。</small>"
           : '<button data-act="flagstaff">猎旗台升至二级开放移铸　›</button>'
       }
       </section>
       <div class="as-stage showpiece">${tools}<canvas id="mannequin" tabindex="0" width="750" height="866" aria-label="试穿猎市装备，拖动旋转"></canvas>
          <span class="as-caption">${u.slot === -1 ? "原件试穿" : A.slots[source.slot] + "　→　" + A.slots[piece.slot]}　·　拖动旋转</span>
       </div>`;
  }
  function top(s, u) {
    const b = s.moot,
      lot = u.quote,
      holding = b.reserve === lot;
    if (u.hold)
      return `<div class="mh-ledger as-warning">
       <strong>${u.previous ? "将替换已留的「" + label(u.previous) + "」，旧货无法取回。" : "免费留住整批三件，以后任选一件。下次胜利可同时带回新货。"}</strong>
       <button class="mh-go" data-act="mhKeepLot">${u.previous ? "确认替换" : "确认留货"}</button>
       <button data-act="mhCancel">取消</button></div>`;
    return `<div class="mh-ledger">
       <div><button data-act="mhLot:0" ${on(!holding)}${lock(!b.market)}>新货</button><button data-act="mhLot:1" ${on(holding)}${lock(!b.reserve)}>留货 ${b.reserve ? "1" : "0"}/1</button></div>
       <b>${label(lot)}</b><small>${u.fit ? "试穿不改变现有装备" : holding ? "已留住整批，任选一件。" : "下次会猎获胜会换货，可先留住。"}</small>
       ${holding ? "" : '<button data-act="mhStore" title="免费保存本批，保留到兑换或替换。">留住这批</button>'}
       <button data-act="mhFit" ${on(u.fit)}>${u.fit ? "‹ 返回三选一" : "试穿与移铸"}</button></div>`;
  }
  function foot(g, u, row) {
    const s = g.s;
    return `<div class="mh-checkout">
      <button data-act="pennants" id="mhClothRun" title="在随队令查看首领的预报">${forecast(g)}　›</button>
      <div class="as-to" role="group" aria-label="送货位置">
       <button data-act="mhSend:0" ${on(!u.depot)}>背包 ${s.bag.length}/${K.carry}</button><button data-act="mhSend:1" ${on(u.depot)}>私库 ${s.kits.chest.length}/${K.capacity}</button>
      </div>
      <div id="mhCart" aria-live="polite">${payment(s, u, row)}</div>
    </div>`;
  }
  function markup(g, u, tools) {
    const s = g.s,
      lot = u.quote;
    if (!lot)
      return `<section class="mh-empty">
       <i class="mh-icon" style="--ix:100%;--iy:0%" aria-hidden="true"></i>
       <h2>旗手尚未归港</h2>
       <p>会猎获胜带回三件套装部件。攒够猎印和帆布，就能任选一件。</p>
       <small>三旗必有一件传说，险猎只需两旗。帆布来自带令远征或信隼飞递。</small>
       <div><button data-act="pennants">签发随队令</button><button data-act="courier">飞递取布</button><button class="mh-go mh-default" data-act="mhTab:0">去会猎　›</button></div></section>`;
    const wares = M.wares(s, lot),
      row = current(s, u),
      source = wares[u.item].gear,
      piece = row.gear;
    const preview = s.equip.slice();
    preview[piece.slot] = piece;
    const cards = wares
      .map(
        ({ gear, marks, cloth }, i) => `<button data-act="mhItem:${i}" ${on(i === u.item)}>
      ${FrostArmory.icon(gear, s.tide)}<span><b class="t${gear.tier}">${gearName(gear)}</b><small>${tiers[gear.tier]} · ${marks} 猎印　${cloth} 帆布</small></span></button>`
      )
      .join("");
    const old = s.equip[piece.slot];
    const changed = piece.imprint.mods.filter((m, i) => m.id !== source.imprint.mods[i].id).length;
    return `<div class="mh-market${u.fit ? " as-fitting" : ""}">
       ${top(s, u)}
       ${
         u.fit
           ? trial(s, u, source, piece, tools)
           : `<div class="mh-goods" aria-label="可选装备">${cards}</div>
          <section class="mh-piece" data-scroll tabindex="0" aria-label="装备详情">${material(row)}</section>`
       }
       <section class="mh-piece as-summary" data-scroll tabindex="0" aria-label="对比当前装备">
        ${u.fit ? material(row) + (u.slot !== -1 ? `<small class="as-new">${changed ? "改换 " + changed + " 条词缀类型，等级和成色保留。" : "词缀全部保留。"}</small>` : "") : ""}
        <h2>试穿对比</h2><small>替换　${old ? gearName(old) : "空位"}</small>
        ${FrostLoot.changes(g, preview)}
       </section>
       ${u.hold ? '<div class="as-hold">留货不会扣除猎印或帆布。移铸与购买时才结算。</div>' : foot(g, u, row)}
     </div>`;
  }
  function render(g, u, view) {
    if (!u.fit || !view) return;
    const piece = current(g.s, u).gear;
    const outfit = g.s.equip.slice();
    outfit[piece.slot] = piece;
    const dressed = FrostLivery.wear(g.s, outfit, undefined, piece.slot);
    view.preview(
      document.querySelector(".as-stage canvas"),
      null,
      dressed,
      g.s.tide,
      piece.slot === 8 ? Math.PI + 0.32 : -0.4
    );
  }
  function refresh(g, u) {
    const el = document.querySelector("#mhClothRun");
    if (el) {
      const note = forecast(g) + "　›";
      if (note !== el.textContent) el.textContent = note;
    }
    const cart = document.getElementById("mhCart");
    if (!cart) return;
    const cloth = String(g.s.pennants.cloth);
    if (cart.dataset.stock === cloth) return;
    const row = current(g.s, u);
    if (!row) return;
    const focus = cart.contains(document.activeElement) ? document.activeElement?.dataset.act : "";
    cart.dataset.stock = cloth;
    cart.innerHTML = payment(g.s, u, row);
    if (focus) cart.querySelector('[data-act="' + focus + '"]')?.focus({ preventScroll: true });
  }
  const position = (u) => (u.fit ? "mhFit" : "mhItem:" + u.item);
  function act(g, u, cmd, n, { save, show, chime, say }) {
    const s = g.s,
      b = s.moot,
      lot = u.quote;
    const idx = (end) => Number.isInteger(n) && n >= 0 && n <= end;
    if (!lot || (lot !== b.market && lot !== b.reserve)) return;
    if (cmd === "mhCancel") {
      const hold = u.hold;
      clear(u);
      return hold ? "mhStore" : "mhTrade";
    }
    if (u.hold) {
      if (cmd !== "mhKeepLot" || !M.reserve(g, lot, u.previous)) return;
      const i = u.item;
      shelf(s, u, b.reserve);
      u.item = i;
      save();
      say("已留住本批。下一场会猎带回的装备会另放一栏。");
      return position(u);
    }
    if (cmd === "mhLot" && idx(1)) {
      const target = n === 1 ? b.reserve : b.market;
      if (!target) return;
      shelf(s, u, target);
      return position(u);
    }
    if (cmd === "mhStore" && lot === b.market) {
      clear(u);
      u.previous = b.reserve;
      u.hold = true;
      // Replacement is reversible until a deliberate confirm.
      return u.previous ? "mhCancel" : "mhKeepLot";
    }
    if (cmd === "mhFit") {
      clear(u);
      u.fit = !u.fit;
      u.slot = -1;
      return u.fit ? "mhSlot:" + current(s, u).gear.slot : position(u);
    }
    if (cmd === "mhSlot" && u.fit && idx(A.slots.length - 1)) {
      const source = M.wares(s, lot)[u.item].gear;
      const slot = source.slot === n ? -1 : n;
      if (!M.quote(s, u.item, lot, slot)) return;
      clear(u);
      u.slot = slot;
      return cmd + ":" + n;
    }
    if (cmd === "mhSend" && idx(1)) {
      clear(u);
      u.depot = n === 1;
      return cmd + ":" + n;
    }
    if (cmd === "mhItem" && !u.fit && idx(2)) {
      clear(u);
      u.item = n;
      u.slot = -1;
      return position(u);
    }
    if (cmd === "mhTrade" && !u.confirm) {
      if (shortfall(s, u, current(s, u))) return;
      u.confirm = true;
      return "mhPay";
    }
    if (cmd === "mhPay" && u.confirm) {
      if (!M.buy(g, u.item, lot, u.slot, u.depot)) return;
      const gear = (u.depot ? s.kits.chest : s.bag).at(-1);
      shelf(s, u);
      save();
      chime();
      show("bag", { huntGear: gear });
    }
  }
  function key(u, k, d, pick) {
    if (k === "Escape" && (u.confirm || u.hold)) return "mhCancel";
    if (u.hold) return "";
    if (u.fit) {
      if (k === "Escape") return "mhFit";
      const gap = d || (k === "ArrowUp" ? -3 : k === "ArrowDown" ? 3 : 0);
      if (gap) {
        const slot = document
          .querySelector('.as-cuts button[aria-pressed="true"]')
          ?.getAttribute("data-act");
        if (slot) return "mhSlot:" + ((Number(slot.split(":")[1]) + 12 + gap) % 12);
      }
    } else if (d || pick !== -1) return "mhItem:" + (d ? (u.item + 3 + d) % 3 : pick);
    return "";
  }
  return { base, shelf, forecast, markup, material, render, refresh, act, key };
})();
