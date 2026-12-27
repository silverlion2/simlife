"use strict";
// Both desks use the same street map and receipt. Only the panel still
// attached to #content can authorise a change, even after switching saves.
const FrostSiteboard = (() => {
  const F = Frost, C = FrostCivic, P = FrostPlotproof;
  const panels = new WeakMap();
  const id = (site) => String(site + 1).padStart(2, "0");
  const name = (type) => F.plans[type].name;
  const number = (n) => n > 0 ? "+" + n : n < 0 ? "−" + -n : "0";
  const lot = (s, site) => s.buildings.find((b) => b.site === site);
  const tag = (s, site) => {
    const b = lot(s, site);
    return id(site) + " " + (b ? name(b.type) : "空地");
  };
  const btn = (act, text, hint, disabled = false, style = "", pressed) =>
    '<button type="button" data-act="' + act + '" class="' + style + '"' +
    (hint ? ' title="' + hint + '" aria-label="' + hint + '"' : "") +
    (disabled ? " disabled" : "") +
    (!disabled && pressed !== undefined && act.startsWith("proofLot:")
      ? (pressed ? "" : ' tabindex="-1"') + ' aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"' : "") +
    (pressed === undefined ? "" : ' aria-pressed="' + pressed + '"') +
    ">" + text + "</button>";
  const hue = (n) => n > 0 ? "gain" : n < 0 ? "loss" : "even";
  const token = (text, kind = "even", full = text) => ({ text, kind, full });
  const diff = (n, unit) => token(number(n) + (unit || ""), hue(n));
  const goods = ["麦", "面包", "麻", "布", "土", "陶", "鱼", "香料"];
  const supplies = ["木", "铁", "符", "核", "金"];
  function bundle(values, names, fallback = "不变") {
    const changes = [];
    const brief = names === C.goods ? goods : supplies;
    values.forEach((n, i) => { if (n) changes.push({ n, name: names[i], short: brief[i] }); });
    if (!changes.length) return token(fallback);
    const full = changes.map(({ name, n }) => name + number(n)).join(" · ");
    const tone = changes.some((e) => e.n < 0) ? "loss" : "gain";
    if (changes.length < 3) return token(full, tone);
    const compact = changes.map(({ short, n }) => short + number(n)).join(" ");
    if (compact.length <= 13) return token(compact, tone, full);
    const up = changes.filter((e) => e.n > 0).length;
    const down = changes.length - up;
    return token([up && up + " 项增", down && down + " 项减"].filter(Boolean).join(" · "), tone, full);
  }
  function material(g, n, i) {
    const deficit = n - g.s.stock[i], warning = deficit > 0;
    const text = F.resources[i] + " " + n + (warning ? " · 还缺 " + deficit : "") +
      (warning && i === 3 ? " · 击败 3D 秘境首领可得" : "");
    return { text, warning };
  }
  function price(g, cost, resource) {
    return cost.map((n, i) => {
      if (!n) return "";
      const { text, warning } = material(g, n, i);
      return '<span class="proof-material' + (warning ? " warning" : "") + '" title="' + text +
        '" data-stock="' + i + '" data-need="' + n + '">' +
        resource(i) + "<em>" + F.resources[i] + "</em> " + n + "</span>";
    }).join("");
  }
  const cargo = (q) => bundle(q.delta.gross, F.resources);
  const capped = (q) => q.delta.gross.some((n, i) => n !== q.delta.received[i]);
  const neighbor = (q, k) => k.from === q.to ? k.to : k.from;
  function link(q) {
    const { links, partner, adjacent } = q.here;
    if (partner == null) return null;
    const paired = name(partner);
    const old = q.build || q.max ? 0 : q.before.links.reduce(
      (n, k) => n + (k.from === q.from || k.to === q.from ? k.amount : 0), 0,
    );
    if (!links.length) {
      const idle = adjacent.some((i) => lot(q, i).type === partner);
      if (old) return token(paired + " " + old + "→0", "loss", "这处商路将中断 · 收入损失已计入每战净增");
      return token(idle ? paired + "另有商路" : "未邻" + paired);
    }
    const total = links.reduce((n, k) => n + k.amount, 0);
    const via = links.length === 1 ? tag(q, neighbor(q, links[0])) :
      paired + " " + links.map((k) => id(neighbor(q, k))).join("、");
    const amount = F.resources[links[0].resource] + number(total);
    const partners = links.length === 1 ? paired : links.length + " 家" + paired;
    if (!q.build && !q.max) {
      const details = total === old ? "商路不变" : "变化已计入每战净增";
      return token(partners + " " + old + "→" + total, hue(total - old),
        via + " · " + amount + " / 战 · " + details);
    }
    return token(partners + number(total), "gain",
      via + " · " + amount + " / 战" + (links.length === 1 ? "，按较低等级结算" : "") + "，已计入总产能");
  }
  function amenity(q) {
    const { homes, culture, noise } = q.here;
    if (q.b.type === 2) {
      const score = q.here.score ?? culture - noise;
      const before = q.housing.find((item) => item.to === q.b.site);
      const value = before ? before.was + "→" + before.now : number(score);
      const detail = q.after.office ? " · 含铺路、配送、供水与节庆" : " · 开市后计入宜居";
      return token("宜居 " + value, hue(before?.change ?? score),
        "相邻文教 " + culture + " · 噪音 " + noise + detail);
    }
    if (q.housing.length) {
      const up = q.housing.filter((item) => item.change > 0).length;
      const down = q.housing.length - up;
      const brief = [up && up + " 户升", down && down + " 户降"].filter(Boolean).join(" · ");
      const notes = q.housing.map((item) => id(item.to) + " 号" + number(item.change)).join("、");
      return token(brief, down ? "loss" : "gain", (q.before.office ? "宜居变化 " : "邻里影响 ") + notes);
    }
    if (!homes.length) return token("无相邻民居");
    const n = [1, 4, 13].includes(q.b.type) ? (C.status(q.b) ? -1 : 0) :
      [5, 6, 7].includes(q.b.type) ? 1 : 0;
    if (!q.max)
      return token(homes.length + " 户 · 不变", "even", "相邻民居 " + homes.map(id).join("、") + " · 宜居不变");
    return token(homes.length + " 户宜居 " + number(n), hue(n),
      "影响民居 " + homes.map(id).join("、") + " · 每户相邻宜居 " + number(n) + "，开市后适用");
  }
  function coverage(q) {
    const c = q.after.office;
    if (q.b.type === 2) {
      const { water, market, family } = q.here;
      const text = (water ? "有水" : "缺水") + " · " +
        (market?.main ? "市集" : market ? "学徒" : "无配送");
      return token(text, family.missing.length ? "loss" : "gain",
        "宜居 " + q.here.score + " · " + text +
        (family.missing.length ? " · 短缺 " + family.missing.join("、") : " · 需求满足"));
    }
    const n = q.b.type === 11 ? c.watered : c.served;
    const text = n + " / " + c.homes + " 户";
    const key = q.b.type === 11 ? "water" : "market";
    const reach = (ref, site) => {
      const supply = ref.office?.service[key][site];
      return supply?.main && supply.site === site ? supply.range : 0;
    };
    const before = q.build ? 0 : reach(q.before, q.from), after = reach(q.after, q.to);
    return token(text, n < c.homes ? "even" : "gain",
      "本楼路程上限 " + (before !== after ? before + "→" : "") + after + " · 全城覆盖 " + text);
  }
  function gain(q) {
    if (q.max) return token("已满级");
    if (q.b.type === 0) return token("地块 +" + q.delta.lots + " · 人口 +" + q.delta.people, "gain");
    if (q.b.type === 1) return q.delta.forge
      ? token("强化 +" + q.delta.forge + " 至 " + q.after.forge, "gain") : token("强化已封顶");
    if (q.b.type === 2) return diff(q.delta.people, " 人");
    if (q.b.type === 5) return token("药剂 " + number(q.delta.pots), "gain",
      "携带药剂 " + q.before.pots + " 瓶 → " + q.after.pots + " 瓶");
    if (q.b.type === 6) return token(q.after.period.toFixed(2) + " 秒 / 战", "gain",
      "每战 " + q.before.period.toFixed(2) + " 秒 → " + q.after.period.toFixed(2) + " 秒");
    if (q.b.type === 7) return token("生命 " + number(q.delta.hp), "gain",
      "英雄生命 " + q.before.hp + " → " + q.after.hp);
    if (q.b.type === 14) return token("每种 +" + (q.after.capacity - q.before.capacity), "gain");
    return null;
  }
  function bench(q) {
    const work = q.here.work;
    if (!work.priority) return token("已停工", "loss");
    if (!work.load) return token("未出工", "loss");
    const deficit = work.cap - work.assigned;
    return token(work.load + " 班" + (deficit ? " · 缺 " + deficit + " 人" : ""),
      deficit ? "loss" : "even", "排班 " + work.assigned + " / " + work.cap + " 人");
  }

  function brief(q) {
    if (q.max) return "4 级 · 已达上限";
    const run = cargo(q);
    if (run.text !== "不变") return "每战 " + run.text +
      (q.delta.trade.some(Boolean) ? " · 含商路" : "");
    if (q.b.type === 10 || q.b.type === 11) return (q.b.type === 11 ? "供水 " : "市集 ") + coverage(q).text;
    const role = gain(q);
    if (role) return role.text;
    if (q.delta.office) return "下个城日 " + bundle(q.delta.office.goods, C.goods, "净库存不变").text;
    return "比较地块";
  }
  function condition(g, q) {
    if (q.max) return "已达最高等级，可改造外观或搬迁。";
    if (q.hall) return "先将议事厅升至 " + q.hall + " 级，才能升级。";
    if (q.hands) return "还缺 " + q.hands + " 名工人，先扩建民居或议事厅。";
    const missing = q.short.flatMap((n, i) => n ? [F.resources[i] + " " + n] : []);
    if (missing.length === 1 && q.short[3]) return "还缺 " + missing[0] + " · 击败 3D 秘境首领可得";
    if (missing.length) return "还缺 " + missing.join("、");
    if (q.opens) return "开市赠货仅一次，不计入产量 · 每 " + C.pace + " 胜结算。";
    if (capped(q)) return "库存将满 · 下战实际净增 " + bundle(q.delta.received, F.resources, "0").text;
    if (q.after.office) return "下次结算还需 " + q.after.office.remaining + " 胜" +
      (g.s.paused ? " · 小队已休整" : " · 按现有远征路线预计");
    return "";
  }
  function ticket(g, q) {
    const note = condition(g, q);
    if (note) return note;
    if (q.move) return "确认后同时换址并升级，只收升级费。";
    if (q.build) return q.b.type === 2 ? "民居无需工人 · 落成后空闲 " + q.after.free + " 人" :
      "占用 2 名工人 · 落成后空闲 " + q.after.free + " 人";
    return q.b.type === 0 ? "扩建增加地块，空地可在落成后使用。" : "升级保留造型与住户 · 无需额外工人";
  }
  // Change rows refer to the whole town, including the displaced building.
  // A street row is the total contract on this lot, never a second bonus.
  function rows(q, ref) {
    const entries = [], t = q.b.type;
    const office = q.after.office;
    const output = q.delta.gross.some(Boolean) || ref?.delta.gross.some(Boolean);
    const line = (title, fn) => entries.push([title, fn]);
    if (output) line("每战净增", cargo);
    if (q.here.partner != null) line("地块商路", link);
    if (q.max) {
      if (q.here.work) line("实际班次", bench);
      if (office && [2, 10, 11].includes(t)) line(t === 11 ? "全城供水" : t === 10 ? "市集送达" : "供给", coverage);
      if (t === 0) line("地块 / 人口", (p) => token(p.after.lots + " / " + p.after.people));
      if (office) line("下次城收", (p) => token(p.after.office.bank + " 金币"));
    } else {
      if (gain(q)) line(["扩建", "锻造", "人口", "", "", "备药", "远征", "英雄", "", "", "", "", "", "", "货仓"][t], gain);
      if (t === 6) line("英雄攻击", (p) => token(number(p.delta.attack), hue(p.delta.attack),
        "英雄攻击 " + p.before.attack + " → " + p.after.attack + " · 按当前配装"));
      if (t === 7) line("暴击率", (p) => {
        const pct = (n) => +(100 * n).toFixed(2) + "%";
        return p.delta.crit > 0 ? token(pct(p.after.crit), "gain",
          pct(p.before.crit) + " → " + pct(p.after.crit) + " · 按当前配装，最高 80%") : token("已满 80%");
      });
      if (office && [2, 10, 11].includes(t)) line(t === 11 ? "全城供水" : t === 10 ? "市集送达" : "供给", coverage);
      if (office && (t >= 8 || q.delta.office.goods.some(Boolean) || ref?.delta.office?.goods.some(Boolean)))
        line("城日净货", (p) => {
          const v = bundle(p.delta.office.goods, C.goods);
          return token(v.text, v.kind, "含进货与消耗 · " + v.full);
        });
      if (office && (t >= 8 || q.delta.office.bank || ref?.delta.office?.bank))
        line("城日净收", (p) => diff(p.delta.office.bank, " 金币"));
      if (q.here.work && t !== 14 && entries.length < 4) line("实际班次", bench);
    }
    if (([1, 2, 4, 5, 6, 7, 13].includes(t) || q.housing.length || ref?.housing.length) && entries.length < 4)
      line(t === 2 ? "本户环境" : q.before.office ? "民居宜居" : "邻里预览", amenity);
    if (entries.length < 3) line(office ? "可调工人" : "空闲工人",
      (p) => token(p.after.free + " 人", "even", "可用于新建的工人 · 开市后部分可能已排班"));
    return entries;
  }
  function ledger(q, ref) {
    const entries = rows(q, ref);
    const column = (p, get) => {
      const v = get(p);
      const detail = v.full === v.text ? "" : ' tabindex="0" aria-label="' + v.full + '"';
      return '<span class="proof-' + v.kind + '" title="' + v.full + '"' + detail + ">" + v.text + "</span>";
    };
    const detail = entries.map(([label, read]) => '<div><small>' + label + "</small>" +
      column(q, read) + (ref ? column(ref, read) : "") + "</div>").join("");
    const rival = ref ? btn("proofLot:" + ref.to, id(ref.to) + (q.build ? " 备选" : " 原址升") + " ›",
      "切换到 " + id(ref.to) + " 号地块 · " + C.key(ref.to)) : "";
    return '<section aria-live="polite" class="proof-ledger' + (ref ? " compare" : "") +
      '"><div class="proof-legend"><small>' + (q.max ? "当前街区" : "对比现状") +
      "</small><b>" + id(q.to) + " · " + (q.max ? "现状" : q.build ? "试建" : "升至 " + q.b.level + " 级") +
      "</b>" + rival + "</div>" + detail + "</section>";
  }

  // The map preserves the missing portal plot and the double-width main
  // avenue. West is always left, even when inspecting the model from behind.
  const addresses = [...F.plots, C.street[F.plots.length]].map((p, site) => ({ ...p, site }))
    .sort((a, b) => a.z - b.z || a.x - b.x);
  const lockMark = '<svg viewBox="0 0 14 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M2.25 6.4h9.5v8h-9.5zM4 6V4a3 3 0 1 1 6 0v2M7 9v3"/></svg>';
  const contract = (offer) => "本楼商路 " + F.resources[offer.resource] + number(offer.amount) + " / 战";
  function map(g, q, options) {
    const blocks = addresses.map(({ site, need }) => {
      if (site === F.plots.length) return '<span class="proof-gates">界门</span>';
      const here = site === q.to, b = lot(g.s, site), lock = need > g.hall;
      const paired = q.here.links.some((k) => neighbor(q, k) === site);
      const offer = options?.get(site);
      const disabled = q.max || lock || (q.build && !!b);
      const trial = lot(q, site);
      const building = b ? name(b.type) : "";
      const kind = (lock ? "proof-locked " : !trial ? "proof-vacant " : "") +
        (here ? "is-on" : paired ? "proof-coupled" : site === q.from ? "proof-from" : "");
      const growing = lock && need <= q.buildings[0].level;
      const useful = lock ? growing ? "新地" : lockMark + " 厅" + need : trial ? name(trial.type) : "空地";
      const text = "<i>" + id(site) + "</i><span>" + useful + "</span>";
      const label = id(site) + " · " + C.key(site) + " · " +
        (lock ? "需要 " + need + " 级议事厅" : b ? building + " " + b.level + " 级" : "空地") +
        (here ? q.max ? " · 已选" : " · 已选 · 方向键切换" :
          disabled ? "" : q.build ? " · 在此试建" : b ? " · 预览互换并升级" : " · 预览搬迁并升级");
      const title = offer ? label + " · " + contract(offer) : label;
      return btn("proofLot:" + site, text, title, disabled,
        kind + (growing ? " proof-granted" : offer ? " proof-offer" : ""), here);
    });
    return '<div class="proof-map" role="group" aria-label="从北到南选择地块，方向键切换预览">' +
      blocks.join("") + "</div>";
  }
  function inset(session) {
    const { g, q, ref } = session;
    return '<div class="proof-inset">' + map(g, q, session.options) + ledger(q, ref) + "</div>";
  }
  function strip(session) {
    const { g, q } = session;
    const disabled = P.sites(g, q.build).length < 2 || q.max;
    return btn("proofNext:-1", "‹", "上一块" + (q.build ? "空地" : "地块"), disabled) +
      btn("atelierTab:3", "<b>地块 " + id(q.to) + "</b><span>" + brief(q) + "</span><strong>看街景</strong>",
        "查看街景、相邻商路和净增 " + brief(q)) +
      btn("proofNext:1", "›", "下一块" + (q.build ? "空地" : "地块"), disabled);
  }
  function context(session) {
    const { g, q } = session;
    if (q.move) return tag(g.s, q.from) + (q.swap ? " ⇄ " : " → ") + tag(g.s, q.to) +
      " · " + name(q.b.type) + "升至 " + q.b.level + " 级";
    if (q.here.links.length) return "相邻 " + link(q).full;
    if (q.b.type === 2 && q.after.office) return coverage(q).full;
    if (session.options?.size)
      return "金线地块可与" + name(q.here.partner) + "通商 · 不跨主街";
    if (q.here.partner != null && !q.max)
      return name(q.b.type) + "与" + name(q.here.partner) + "相邻可开商路 · 不跨主街";
    if (q.here.work) return bench(q).full + " · " + F.plans[q.b.type].effect;
    return F.plans[q.b.type].effect;
  }
  function gallery() {
    return '<section class="proof-stage">' +
      '<div class="proof-scene"><canvas width="840" height="732" aria-label="相邻建筑和拟建地块三维预览"></canvas>' +
      '<nav aria-label="街景视角"></nav><div class="proof-optics"></div></div>' +
      '<div class="proof-caption"></div></section>';
  }
  function direction(desk) {
    const p = F.plots[desk.site], left = p.x < 0;
    return ["东南", "东北", "西北", "西南"][(left ? desk.current.turn : 3 + desk.current.turn) % 4];
  }
  function picture(session, model) {
    const { view, root, q, ui, night, orbit } = session;
    const stage = root.querySelector(".proof-stage");
    const current = session.current || q.max;
    const proposed = q.build ? "落成后" : "升级后";
    stage.dataset.sky = night ? "night" : "day";
    stage.querySelector("nav").innerHTML = '<span>地块 ' + id(q.to) + " · " + C.key(q.to) + "</span>" +
      btn("proofLight", night ? "月夜" : "晴昼", "切换街景照明", false, "", night) +
      (q.max ? "" : btn("proofToggle", current ? proposed : "看现状",
        current ? "查看" + proposed + "的地块" : "查看原本地块", false, "", current));
    const center = ui && !current ?
      btn("turn:-1", "↶", "建筑左转九十度") + "<span>门朝" + direction(ui.desk) + "</span>" +
      btn("turn:1", "↷", "建筑右转九十度") :
      "<span>" + (current ? "当前地块" : name(q.b.type) + " · " + q.b.level + " 级") + "</span>";
    stage.querySelector(".proof-optics").innerHTML =
      btn("proofEye:-1", "‹ 街角", "从左侧街角看") + center + btn("proofEye:1", "街角 ›", "从右侧街角看");
    const caption = stage.querySelector(".proof-caption");
    caption.textContent = current && !q.max ?
      "当前地块 · 右表仍为" + proposed + "的估算" : context(session);
    caption.title = caption.textContent;
    const sample = Art.siteview.section(view, q, model, current, orbit);
    Art.siteview.draw(view, stage.querySelector("canvas"), sample, night);
  }

  function propose(session, to) {
    const { g, from, ui } = session;
    const type = ui?.desk.type;
    const q = P.quote(g, from, to, type);
    if (!q) return false;
    if (ui && ui.desk.site !== to && !FrostAtelier.place(ui.desk, to)) return false;
    session.options = P.offers(g, q);
    const offer = q.here.links.length ? undefined : session.options.keys().next().value;
    const other = to !== from ? from : ui ? (offer ?? P.next(g, to, 1, true)) : to;
    session.q = q;
    session.ref = other === to ? null : P.quote(g, from, other, type);
    return true;
  }
  function install(g, view, from, root, ui) {
    const session = {
      g, save: g.s, view, from, root, ui, orbit: 0, night: false, current: false, ask: false,
    };
    if (!propose(session, ui?.desk.site ?? from)) return null;
    if (!ui) session.orbit = session.q.max ? session.q.b.turn : Art.siteview.entry(session.q.b);
    root.dataset.siting = "";
    panels.set(root, session);
    // A single tab stop enters the selected address. Route arrow jumps
    // through the same click handler so disabled parcels, the active
    // draft, the second confirmation and focus all follow the pointer.
    root.addEventListener("keydown", (e) => {
      if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || e.defaultPrevented ||
        !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.code)) return;
      const button = e.target.closest(".proof-map button:not(:disabled)");
      if (!button || active(g) !== session) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      const { q } = session, to = P.step(g, q.to, e.code, q.build);
      if (to === q.to) return;
      const next = root.querySelector('.proof-map button[data-act="proofLot:' + to + '"]:not(:disabled)');
      if (next) {
        next.focus({ preventScroll: true });
        next.click();
      }
    });
    function describe(event) {
      const detail = event.target.closest(".proof-ledger span[title]");
      const caption = root.querySelector(".proof-caption");
      if (!caption || caption.closest("[hidden]")) return;
      const button = event.target.closest(".proof-map button.proof-offer");
      const site = button && Number(button.dataset.act.split(":")[1]);
      const offer = button && session.options.get(site);
      const hint = offer && id(site) + " 号地块 · " + contract(offer);
      caption.textContent = detail?.title || hint || caption.title;
    }
    root.addEventListener("pointerover", describe);
    root.addEventListener("focusin", describe);
    function reset() {
      const caption = root.querySelector(".proof-caption");
      if (caption) caption.textContent = caption.title;
    }
    root.addEventListener("pointerleave", reset);
    root.addEventListener("focusout", reset);
    return session;
  }
  function active(g) {
    const session = panels.get(document.querySelector("#content [data-siting]"));
    return session && session.g === g && session.save === g.s && g.town && !g.result ? session : null;
  }
  // Sending a tentative destination into district planning only populates
  // its preview. Its separate confirm/clear buttons still own the transfer.
  function destination(g, from) {
    const panel = from >= 0 && active(g);
    if (!panel?.target || panel.from !== from || !panel.q.move || lot(g.s, from) !== panel.target) return -1;
    const to = panel.q.to;
    return g.layout(from, to) ? to : -1;
  }
  function restore(root, action) {
    if (!action) return;
    const el = Array.from(root.querySelectorAll("button:not(:disabled)")).find((b) =>
      b.dataset.act === action && b.getClientRects().length && !b.closest("[inert]"));
    el?.focus({ preventScroll: true });
  }

  function draft(g, view, ui, root, inspection) {
    const session = install(g, view, ui.from, root, ui);
    if (!session) return null;
    const studio = root.querySelector(".showpiece");
    studio.insertAdjacentHTML("beforeend", '<div class="proof-strip"></div>');
    studio.insertAdjacentHTML("afterend", gallery());
    const stage = root.querySelector(".proof-stage");
    const ribbon = studio.querySelector(".proof-strip");
    session.paint = (model) => {
      const plan = ui.tab === 3;
      const inspecting = root.classList.contains("proof-show");
      if (plan && !inspecting) session.night = ui.lens.night;
      if (plan) inspection.detach();
      stage.hidden = !plan;
      studio.inert = plan;
      root.classList.toggle("proof-show", plan);
      if (plan) picture(session, model);
      else {
        if (inspecting && ui.lens.night !== session.night) inspection.light();
        ribbon.innerHTML = strip(session);
        studio.querySelector(".draft-place").textContent = "地块 " + id(ui.desk.site) + " · 1 级";
      }
    };
    session.update = (focus) => {
      ui.refresh();
      restore(root, focus);
    };
    return session;
  }

  function estimate(session, pay) {
    const { q, ask, current } = session;
    if (q.max) return '<span>已达最高等级</span>';
    const price = pay(q.price).replaceAll("　", "");
    const commit = q.swap ? "互换并升级" : "搬迁并升级";
    if (q.move && ask)
      return '<div class="draft-cost">' + price + '</div><div class="proof-prompt">' + btn("proofCancel", "取消", "取消换址升级") +
        btn("proofApprove", "确认" + commit, context(session), !q.can || current, "primary") + "</div>";
    return '<div class="draft-cost">' + price + "</div>" +
      btn(q.move ? "proofAsk" : "upgradeSite", q.move ? commit + " ›" : "升级建筑",
        "升级" + name(q.b.type) + "至 " + q.b.level + " 级" + (q.move ? "并改至 " + id(q.to) + " 号" : ""),
        !q.can || current, "primary");
  }
  function controls(session) {
    const { q } = session;
    if (q.move)
      return btn("proofLot:" + q.from, "回到原址 " + id(q.from), "只在原地升级") +
        btn("startMove", "只搬迁或互换", "带入街区规划，确认后换至 " + id(q.to) + " 号，不升级");
    return btn("remodel", "改造外观") + btn("startMove", "搬迁或互换", "只搬迁或互换建筑，不升级") +
      btn("portFocus", q.after.office ? "本街供需" : "城政厅", "城政厅 · 查看本街") +
      btn("city", "建筑列表", "查看全部建筑") +
      (q.b.type ? btn("remove", "拆除建筑", "拆除" + name(q.b.type), false, "proof-remove") : "");
  }

  function manage(g, view, b, { title, pay, close, cityChange, say }) {
    title(name(b.type) + "　Lv." + b.level,
      '<div class="atelier-board proof-board">' +
      '<div class="proof-block">' + gallery() + '<div class="proof-actions"></div></div>' +
      '<aside class="proof-plan"></aside></div>', true);
    const root = document.querySelector(".proof-board");
    const session = install(g, view, b.site, root);
    if (!session) return close();
    session.target = b;
    session.cityChange = cityChange;
    session.say = say;
    session.update = (focus) => {
      const { q, ask } = session;
      const action = root.querySelector(".proof-actions");
      const panel = root.querySelector(".proof-plan");
      const help = ask ? "仅扣升级费。换址保留外观和住户。" : ticket(g, q);
      const facility = Art.upworks?.caption(q.b.type, q.b.level);
      const header = (q.max ? "街区现状" : q.move ? "换址升级" : "原址升级") +
        (facility ? " · " + facility : "");
      const cue = q.max ? C.key(q.to) : q.move ? "另选地块可继续比较" : "点另一块地试算换址";
      const note = '<div class="proof-message' + (!q.can && !q.max ? " proof-loss" : "") + '">' + help + "</div>";
      action.innerHTML = controls(session);
      panel.innerHTML = '<div class="proof-head"><strong>' + header + '</strong><span>' + cue +
        "</span></div>" + inset(session) + note + '<div class="proof-upgrade">' +
        estimate(session, pay) + "</div>";
      picture(session);
      restore(root, focus);
    };
    session.update();
  }
  function supply(g) {
    const panel = active(g);
    if (!panel) {
      // A vacant lot has no design session yet. Keep the catalogue's
      // shortfalls live without displacing the pointer or keyboard focus.
      for (const label of document.querySelectorAll("#content .proof-catalog ~ .grid .proof-material")) {
        const { text, warning } = material(g, Number(label.dataset.need), Number(label.dataset.stock));
        label.title = text;
        label.classList.toggle("warning", warning);
      }
      return;
    }
    if (panel.target && lot(g.s, panel.from) !== panel.target) return;
    // A receipt and the map can both point at the same lot. When a
    // shipment arrives retain the reader's exact column, not merely the
    // first button carrying the same action. A city day may remove a row.
    const el = panel.root.contains(document.activeElement) ? document.activeElement : null;
    const row = el?.closest(".proof-ledger > div");
    const column = row ? Array.from(row.children).indexOf(el) : -1;
    if (!propose(panel, panel.q.to)) return;
    panel.update(row ? null : el?.dataset.act);
    if (row) {
      const match = Array.from(panel.root.querySelectorAll(".proof-ledger > div")).find((r) =>
        r.firstElementChild.textContent === row.firstElementChild.textContent);
      const cell = match?.children[column];
      if (cell?.matches("button:not(:disabled), span[tabindex]")) cell.focus({ preventScroll: true });
      else panel.root.querySelector(".proof-map button.is-on:enabled")?.focus({ preventScroll: true });
    }
  }
  function resize(g) {
    const panel = active(g);
    if (!panel || panel.pending || (panel.ui && panel.ui.tab !== 3)) return;
    panel.pending = requestAnimationFrame(() => {
      panel.pending = 0;
      if (active(g) !== panel || (panel.ui && panel.ui.tab !== 3)) return;
      picture(panel, panel.ui && FrostAtelier.model(panel.ui.desk));
    });
  }
  function act(g, cmd, n) {
    const panel = active(g);
    if (!panel) return;
    const { q, ui, root, target, ask } = panel;
    if (target && lot(g.s, panel.from) !== target) return;
    const chosen = root.contains(document.activeElement) ? document.activeElement.dataset.act : null;
    let focus = chosen;
    if (cmd === "proofEye" && (n === -1 || n === 1)) panel.orbit = (panel.orbit + n + 4) % 4;
    else if (cmd === "proofToggle" && !q.max) {
      panel.current = !panel.current;
      panel.ask = false;
    } else if (cmd === "proofLight") panel.night = !panel.night;
    else if (cmd === "proofNext" || cmd === "proofLot") {
      const to = cmd === "proofNext" ? P.next(g, q.to, n, q.build) : n;
      if (!propose(panel, to)) return;
      panel.ask = panel.current = false;
      if (ui) {
        ui.original = false;
        ui.confirm = null;
        ui.message = "";
      }
    } else if (target && cmd === "proofAsk" && q.can && q.move && !panel.current) {
      panel.ask = true;
      focus = "proofCancel";
    } else if (target && cmd === "proofCancel") {
      panel.ask = false;
      focus = "proofAsk";
    } else if (target && !panel.current &&
      ((cmd === "upgradeSite" && !q.move) || (cmd === "proofApprove" && ask && q.move))) {
      if (P.upgrade(g, q, cmd === "proofApprove")) {
        panel.view.selected = q.to;
        panel.cityChange(q.move ? "已换址至 " + id(q.to) + " 号并升级" : "建筑升级成功");
        return;
      }
      panel.ask = false;
      panel.say("街区或建材已变动，请重新核对。");
      supply(g);
      return;
    } else return;
    panel.update(focus);
  }
  function catalog(g, site, civic) {
    const offices = civic && !g.s.civic.open;
    const free = P.sites(g, true).length;
    const note = offices ? "落成即开市 · 赠货仅一次，不计产量" :
      free > 1 ? "选好建筑后，可比较 " + free + " 块空地" : "选好建筑后，可看相邻收益";
    return '<div class="proof-catalog"><span>地块 ' + id(site) + " · " + C.key(site) +
      "</span><span>" + (g.s.civic.open ? "可调 " : "空闲 ") + (g.population - g.workers) + " 人 · 民居外各需 2 人</span>" +
      '<strong class="' + (offices ? "opens" : "") + '">' + note + "</strong></div>";
  }
  return { draft, manage, inset, catalog, ticket, price, supply, act, resize, destination };
})();
