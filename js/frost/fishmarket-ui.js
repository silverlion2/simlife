"use strict";
// The quay counter and the fresh-fish line in the civic ledger use
// one ticket. The living chart remains aboard when the ledger closes.
const FrostFishmarketUI = (() => {
  const M = FrostFishmarket,
    A = FrostShoals,
    C = FrostCivic,
    P = FrostFishPrint;
  const plates = A.species;
  const state = () => ({ id: 0, slip: null, message: "", last: "", copying: false });
  const held = (s, i) => M.size(s, i);
  function pick(s, u, i) {
    if (!Number.isInteger(i) || !plates[i]) return;
    u.id = i;
    u.slip = M.ticket(s, i);
    u.message = "";
    u.last = "";
  }
  function open(g, u) {
    if (!M.berth(g)) return false;
    const s = g.s;
    const slot = M.first(s);
    pick(s, u, slot < 0 ? Math.max(0, M.first(s, false)) : slot);
    return true;
  }
  const line = (i) =>
    [
      "银鳞贴船，常聚在沙湾和礁边。",
      "侧腹有斑，藏在阴凉的河弯。",
      "溯流时的绯色鳍尖最显眼。",
      "水草深处，金须扫过河床。",
      "棘鳍带斑，常躲在赤岩之间。",
      "从寒杉河源游向结冰的海崖。",
      "追着金色的鱼群走，晨昏会换水域。",
    ][i];
  const good = (i) => FrostGuild.art(i);
  function balance(g, u) {
    const { id } = u,
      s = g.s,
      c = s.civic;
    return [id, held(s, id), c.open, c.packed, c.goods.join("."), C.room(s), u.message].join("/");
  }
  function receipt(g, u) {
    const { id } = u,
      s = g.s,
      f = plates[id],
      cm = held(s, id),
      best = s.shoals.best[id];
    const afloat = M.near(g),
      c = s.civic,
      capacity = C.room(s);
    const grade = M.grade(id, cm);
    const name = cm ? (grade === 4 ? "珍稀" : grade === 3 ? "大尾" : "鲜活") : best ? "已收录" : "未钓获";
    const amount = cm ? cm + " 厘米" : best ? "无现货" : "待垂钓";
    const lead = `<div class="fm-harvest"><span>${name}</span><strong>${f.name}</strong><b>${amount}</b></div>`;
    const short = (kind, qty) => C.goods[kind] + " +" + qty;
    function deal(action, label, main = false) {
      const d = M.quote(g, id, action);
      const title = d.pack ? "渔夫浓汤" : short(d.kind, d.qty);
      const hint = d.pack
        ? "面包 −2　·　" + (d.qty > 2 ? "余鱼入仓 +" + (d.qty - 2) : "下场出征生效")
        : C.goods[d.kind] + "仓　" + c.goods[d.kind] + " / " + capacity;
      const help = d.reason || (d.pack ? M.soup.text : hint);
      return `<button type="button" data-act="fishDeal:${action}" class="fm-deal${main ? " primary" : ""}" ${d.reason ? "disabled" : ""} title="${help}">
          ${good(d.kind)}<span><b>${label}　${title}</b><small>${d.reason || hint}</small></span><i aria-hidden="true">›</i>
        </button>`;
    }
    const hint =
      u.message ||
      (!best
        ? line(id)
        : !cm
          ? "个人纪录 " + best + " 厘米。鱼已交货，鱼拓仍可装裱。"
          : !c.open
            ? "签署开市令可启用货仓。开市前渔获仍留在篓里。"
            : "每种鱼留最大的一尾。交货后，纪录保留。");
    const more = !c.open
      ? `<button class="fm-order primary" data-act="fishCity">${afloat ? "回城签署开市令" : "前往城政开市"}　›</button>`
      : cm
        ? `<div class="fm-deals">${deal("store", "入仓", true)}${deal("meal", "熬汤")}${afloat ? deal("barter", "换货") : ""}
      <small>${afloat ? "浓汤供下场出征，" + M.soup.text + "。" : "想用鱼换货，可划到南湾找船商。"}</small></div>`
        : `<div class="fm-water">
        <b>${f.min} – ${f.max} 厘米</b>
        <div>${A.sites
          .filter((p) => A.fishAt(g, p) === id)
          .map((p) => p.name)
          .join("　·　")}</div>
        <small>${f.rare ? "每个时段，河里和外海各一群。" : "点击水路图上的鱼群，可以自动划船。"}</small>
      </div>`;
    return `${lead}
      <p class="${u.message ? "fm-notice" : ""}" role="status">${hint}</p>
      ${more}
      <button class="fm-chart" data-act="fishSeek">${afloat ? "看水路" : "出城垂钓"}　·　找${f.name}　›</button>`;
  }
  function supply(g, u) {
    const book = document.querySelector(".fm-bill");
    if (!book || u.last === balance(g, u)) return;
    u.last = balance(g, u);
    const node = book.contains(document.activeElement) && document.activeElement.dataset.act;
    book.innerHTML = receipt(g, u);
    if (node)
      Array.from(book.querySelectorAll("button"))
        .find((b) => b.dataset.act === node)
        ?.focus({ preventScroll: true });
  }
  function panel(g, u, { title, btn }) {
    const s = g.s,
      a = s.shoals,
      cm = a.best[u.id],
      aboard = !!g.range?.skiff;
    u.last = balance(g, u);
    const rows = plates
      .map((f, i) => {
        const got = held(s, i),
          known = a.best[i];
        return `<button data-act="fishPick:${i}" class="fm-species${known ? "" : " fm-unseen"}${i === u.id ? " mh-default" : ""}" aria-pressed="${i === u.id}" title="${i + 1} · ${f.name}${got ? "　鱼篓 " + got + " 厘米" : ""}">
        <i>${i + 1}</i><span class="fm-fin"></span><b>${f.name}</b>
        <small>${got ? "篓 · " + got : known ? "录 · " + known : "未获"}</small>
      </button>`;
      })
      .join("");
    title(
      M.harbor.name,
      `<section class="fm-spread">
      <div class="fm-collection">
        <div class="fm-proof${cm ? "" : " fm-unknown"}"></div>
        <nav class="fm-drawers" aria-label="鱼种与长度">${rows}</nav>
      </div>
      <aside class="fm-counter">
        <h3><span>${aboard ? "南湾栈桥" : "港城鱼行"}</span><b>鱼篓　${M.count(s)} / 7</b></h3>
        <section class="fm-bill">${receipt(g, u)}</section>
      </aside>
    </section>
    <footer class="fm-foot"><span>鱼拓　${a.best.filter(Boolean).length} / 7　·　钓获 ${a.count} 尾</span>
    ${btn("paint", "收进画匣　P", "", !cm)}${btn("fishPrint", "存原图　F", "", !cm)}
    ${btn("fishCity", aboard ? "回城经营" : "城政　O")}
    ${btn("close", aboard ? "继续划船　Esc" : "收起　Esc")}</footer>`,
      true
    );
    document.querySelectorAll(".fm-fin").forEach((slot, i) => slot.append(P.sample(i)));
    const el = P.print(u.id, cm, 1152);
    el.role = "img";
    el.setAttribute("aria-label", plates[u.id].name + (cm ? "　个人纪录 " + cm + " 厘米" : "　未收录"));
    document.querySelector(".fm-proof").append(el);
  }
  function draft(s, u) {
    const cm = s.shoals.best[u.id];
    if (!cm) return null;
    const f = plates[u.id];
    return { source: P.print(u.id, cm), place: "南湾 · 鱼拓", subject: f.name + " " + cm + " 厘米" };
  }
  function print(s, u, { copy, say }) {
    if (u.copying) return;
    const picture = draft(s, u);
    if (!picture) return;
    u.copying = true;
    try {
      picture.source.toBlob((blob) => {
        u.copying = false;
        if (blob) copy(blob, "烬誓-鱼拓-" + picture.subject + ".png");
        else say("保存失败，请重试");
      }, "image/png");
    } catch {
      u.copying = false;
      say("保存失败，请重试");
    }
  }
  function action(g, u, cmd, param, api) {
    const { s } = g;
    if (!M.inTown(g) && !M.near(g)) return;
    if (cmd === "fishPick") {
      pick(s, u, Number(param));
      return api.refresh();
    }
    if (cmd === "fishPrint") return print(s, u, api);
    if (cmd === "fishDeal") {
      const d = M.quote(g, u.id, param);
      if (!M.deliver(g, u.slip, param)) {
        u.message = d.reason || "这尾鱼已经交付，请重新选择。";
        return supply(g, u);
      }
      u.slip = null;
      const gain = d.qty - (d.pack ? M.soup.cost[d.kind] : 0);
      const batch = C.goods[d.kind] + " +" + gain;
      u.message = d.pack
        ? "浓汤已装入行囊" + (gain ? "，" + batch : "") + "。下一场出征生效。"
        : plates[u.id].name + "已交付，" + batch + "。鱼拓已保留。";
      api.save();
      api.chime();
      return api.refresh();
    }
    if (cmd === "fishCity") {
      if (M.near(g)) {
        if (!FrostOutlands.leave(g)) return;
        api.changeScene();
      }
      return api.show("civic");
    }
    if (cmd === "fishSeek") {
      if (g.town) {
        if (!g.roam()) return;
        api.changeScene();
      }
      api.show("roam");
      if (!g.range.skiff) api.act("rwWater");
      return api.act("rwSpecies:" + u.id);
    }
  }
  function key(g, u, e, act) {
    if (e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return false;
    const key = e.code;
    const step = key === "ArrowLeft" ? -1 : key === "ArrowRight" ? 1 : 0;
    const n = /^(Digit|Numpad)[1-7]$/.test(key)
      ? Number(key.slice(-1)) - 1
      : step
        ? (u.id + step + 7) % 7
        : -1;
    const command =
      n >= 0 ? "fishPick:" + n : key === "KeyF" ? "fishPrint" : key === "KeyO" ? "fishCity" : "";
    if (!command) return false;
    e.preventDefault();
    if (!e.repeat) act(command);
    return true;
  }
  return { state, open, panel, supply, action, key, draft };
})();
