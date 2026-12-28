"use strict";
// The toolbar remains mounted from first deployment to the final report.
// Refresh only the ink inside each button, never a captured pointer.
const FrostSallyUI = (() => {
  const S = typeof module !== "undefined" ? require("./sally") : FrostSally;
  const B = typeof module !== "undefined" ? require("./borough") : FrostBorough;
  const gunner = typeof module !== "undefined" ? require("./sally-battery") : FrostSallyBattery;
  const D = S.ground,
    K = S.war;
  const { round, max, min, ceil, floor } = Math;
  const ordinals = ["Ⅰ", "Ⅱ", "Ⅲ"];
  const glyphs = {
    keep: "M3 21V11L2 9V4H5V7H8V4H11V9L10 11V21M14 21V11L13 9V4H16V7H19V4H22V9L21 11V21M1 21H23M6 13V15M18 13V15M10 14H14",
    gear: "M4 8H20L18 21H6ZM8 8V6A4 4 0 0 1 16 6V8M8 14H16M12 11V17",
    gate: "M3 21V10L2 7V3H5V6H9V3H15V6H19V3H22V7L21 10V21H17V15A5 5 0 0 0 7 15V21ZM10 13V19M14 13V19M8 15H16",
    pause: "M7 5H10V19H7ZM14 5H17V19H14Z",
    play: "M6 4 20 12 6 20Z",
    help: "M9 8A3.25 3.25 0 1 1 14 10.8Q12 12 12 14M12 17V18M22 12A10 10 0 1 1 2 12A10 10 0 0 1 22 12Z",
    home: "M3 12H21M12 3V21M19 12A7 7 0 1 1 5 12A7 7 0 0 1 19 12Z",
    exit: "M10 4H20V20H10M4 12H15M4 12L9 7M4 12L9 17",
    cross: "M6 6L18 18M6 18L18 6",
    0: "M4 6Q12 3 20 6L12 17ZM12 2V22M10 9L12 5L14 9M9 19H15M4 6L2 9M20 6L22 9",
    1: "M4 8L9 3L15 9L17 7L21 11L16 16L12 12L4 21L2 19L10 10L7 7ZM12 12L15 9",
    2: "M12 2L21 6L20 14Q19 18 12 22Q5 18 4 14L3 6ZM12 6V18M7 11H17",
  };
  const svg = (k) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + glyphs[k] + '"/></svg>';
  const btn = (cmd, label, title = "", cls = "", off = false) =>
    '<button type="button" data-sally="' +
    cmd +
    '" class="' +
    cls +
    '"' +
    (title ? ' title="' + title + '" aria-label="' + title + '"' : "") +
    (off ? " disabled" : "") +
    ">" +
    label +
    "</button>";
  const key = (k) => "<kbd>" + k + "</kbd>";
  const meter = (value, max) =>
    '<i class="ss-bar"><i style="width:' +
    min(100, Math.max(0, (value * 100) / max)).toFixed(1) +
    '%"></i></i>';
  const stamp = (t) => floor(t / 60) + "∶" + String(floor(t % 60)).padStart(2, "0");
  const roleTips = [
    "站上连通的墙、门、塔可增加射程。连弩在接下来的射击间免去装填。",
    "优先修补附近的伤员、桥头和建筑。抢修可立刻修复周围 7.2 米的损伤。",
    "在来路上拦住潮兽。震盾击晕周围 4.8 米内的敌人，能打断蓄力。",
  ];
  const foeTips = [
    "会顺街疾行，也会从缺口绕到桥头。让盾卫在路口拦截。",
    "会向守军和建筑抛射爆弹。炮口朝向锁定后，带人离开火圈。",
    "移动慢，重击擅长拆墙。趁它举钳时震盾，争取弩卫集火的时间。",
  ];
  // Keep whole URLs literal so the offline and single-page distributors
  // can substitute embedded WebP bytes without evaluating game code.
  const portraits = {
    sentry: ["assets/frost/sentry-0.webp", "assets/frost/sentry-1.webp", "assets/frost/sentry-2.webp"],
    invader: ["assets/frost/invader-0.webp", "assets/frost/invader-1.webp", "assets/frost/invader-2.webp"],
  };
  const card = (type, i, name, detail) =>
    `<div><img src="${portraits[type][i]}" alt=""><section><h4>${name}</h4><p>${detail}</p></section></div>`;
  const armies = () =>
    `<div class="ss-lessons">${K.heroStats.map((a, i) => card("sentry", i, a.name + " · " + a.skill, roleTips[i])).join("")}${K.enemyStats.map((a, i) => card("invader", i, a.name, foeTips[i])).join("")}</div>`;
  function manual() {
    return `<p class="ss-intro">保住北端的桥头，三波全歼。每波限时三分钟。水路红线标出预计来路，闸门开闭和破口都会让敌人改道。</p>
      ${armies()}
      <div class="ss-guide">
      <section><h4>调度和集火</h4><p>${key("1–6")} 选卫，左键点地面或塔楼调动，点敌人锁定目标。右键也能下令。布防时可瞬间换位，开战后按实际街道行进。双击头像贴近观察。</p></section>
      <section><h4>闸门和补给</h4><p>${key("G")} 启闭选中的门。友方可穿过闭闸。烽塔连通桥头时自动发射火弹。每波后闸卫回复 42% 体力，建筑损伤保留至本局结束。</p></section>
      <section><h4>军械坊 · 抛石机</h4><p>南堤按 P 排产。守城按 P 切换炮位，Z 石弹破招，X 火油留焰，N 绳网减速并增伤 30%。开战后选弹，左键瞄准地面下令，立刻出库。右键取消瞄准。</p></section>
      <section><h4>镜头与战术暂停</h4><p>${key("Space")} 暂停后可下令。WASD 或拖动平移，滚轮缩放，中键拖动环绕，Q E 转向，Home 查看全局，L 换光，H 隐藏界面，F 导出画面。</p></section>
      </div>`;
  }
  function supply(g, r) {
    const stock = g.s.civic.goods,
      can = S.supply(g, r);
    const who = r.guards.filter((u) => !u.hp).length;
    const detail = who ? who + " 名倒地的守卫会立即归队。" : "";
    const need = !can
      ? r.medics >= 2
        ? "本局已用完两次救援。"
        : "桥头与闸卫体力充足，暂时不用救援。"
      : !stock[3]
        ? "仓库缺少布匹。"
        : !stock[1] && !stock[6]
          ? "仓库缺少面包或鲜鱼。"
          : "";
    return `<p class="ss-intro">救回倒地的闸卫，全员回复 44% 体力，桥头恢复 40 耐久。${detail}</p>
      <div class="ss-report"><span>本局剩余 <b>${2 - r.medics} 次</b></span><span>布匹 <b>${stock[3]}</b></span><span>面包 <b>${stock[1]}</b></span><span>鲜鱼 <b>${stock[6]}</b></span></div>
      <p>${need || "确认即从全城仓库扣除一份粮食和一匹布。撤离或战败也会消耗物资。"}</p>
      <div class="ss-options">${[1, 6].map((k) => btn("use:" + k, "征用 1 " + B.provisions[k] + " ＋ 1 布匹", "", "ss-main", !can || !stock[k] || !stock[3])).join("")}</div>`;
  }
  function result(g, r) {
    const a = r.award,
      won = r.phase === "won";
    const verdict = won
      ? (a.first ? "首守成功 · " : "") +
        (a.fresh ? "首次无一处坍塌 · " : "") +
        (a.seals ? "获得 " + a.seals + " 港印" : "本关港印已领取")
      : r.core.hp
        ? "潮水漫过堤岸，未能在三分钟内清场。"
        : "桥头被攻陷，守军撤回老城。";
    const summary = won
      ? "建筑已恢复，回城可再调班换岗。"
      : "建筑会恢复。" +
        (r.scars.length
          ? "点击破口即可回到图纸加固。"
          : "在通往桥头的另一侧增建连墙和烽塔，形成交叉火力。");
    const lines = r.waves
      .map((entry, i) => {
        const places = r.scars.filter((p) => p.wave === i + 1);
        const losses = places
          .slice(0, 4)
          .map((q) =>
            btn("locate:" + q.at, B.address(q.at) + " " + D.name(q), "回到图纸查看 " + B.address(q.at))
          )
          .join("");
        return `<tr><td>${ordinals[i]}　${entry.clear ? "击退" : "失守"}</td><td>${entry.elapsed.toFixed(1)} 秒</td><td>${entry.remaining}</td><td>${losses || "没有坍塌"}${places.length > 4 ? " 等 " + places.length + " 处" : ""}</td></tr>`;
      })
      .join("");
    const tally = r.guards
      .map(
        (u) =>
          `<span>${u.order} · ${K.heroStats[u.role].name}　${u.damage} 伤害${u.restored ? "　" + u.restored + " 修复" : ""}</span>`
      )
      .join("");
    const next = won && r.rank < 3 ? S.need(g.s, r.rank + 1) : "";
    return `<p class="ss-intro">${verdict}　${a?.record ? "最佳守城用时　" : ""}${r.time.toFixed(1)} 秒</p>
      <div class="ss-report"><span>击退 <b>${r.kills}</b></span><span>修补 <b>${r.restored}</b></span><span>倒地 <b>${r.casualties}</b></span><span>征粮 <b>${r.medics}</b></span></div>
      <table><thead><tr><th>攻势</th><th>用时</th><th>桥头耐久</th><th>破口</th></tr></thead><tbody>${lines}</tbody></table>
      <div class="ss-roster">${tally}${gunner.summary(r)}</div><p>${summary}${next || S.need(g.s, r.rank) ? "　下一班需" + (next || S.need(g.s, r.rank)) + "。" : ""}</p>
      <footer>${btn("return", "返回图纸")}${btn("again:" + r.rank, "再守一次", "", "", !!S.need(g.s, r.rank))}
      ${won && r.rank < 3 ? btn("again:" + (r.rank + 1), S.fronts[r.rank].name + "　›", "", "ss-main", !!next) : btn("list", "重选关卡", "", "ss-main")}</footer>`;
  }
  const retreat = (r) => `<p class="ss-intro">离开第 ${r.wave} 波，回到南堤图纸？</p>
    <p>本局进度将结束。城中建筑全部保留，已经征用的 ${r.medics} 份粮布${r.guns.length ? "和已下令的弹药" : ""}照常出库。</p>
    <footer>${btn("resume", "继续守城", "", "ss-main")}${btn("return", "撤回南堤")}</footer>`;
  function modal(g, b) {
    const mode = b.panel,
      r = b.r;
    const title =
      mode === "report"
        ? (r.award ? "守住南堤" : "潮水破城") + "　·　" + S.fronts[r.rank - 1].name
        : mode === "help"
          ? "守城手册"
          : mode === "retreat"
            ? "收兵"
            : "征用粮布";
    return `<article role="dialog" aria-label="${title}" aria-modal="true" class="ss-${mode}">
      <header><h3>${title}</h3>${btn("resume", svg("cross"), "收起面板 (Esc)")}</header>
      <div>${mode === "help" ? manual() : mode === "report" ? result(g, r) : mode === "retreat" ? retreat(r) : supply(g, r)}</div>
      ${["report", "retreat"].includes(mode) ? "" : "<footer>" + btn("resume", "返回指挥 " + key("Esc")) + "</footer>"}
    </article>`;
  }
  function army(r) {
    return r.guards
      .map((u) => {
        const p = K.heroStats[u.role];
        return btn(
          "pick:" + u.id,
          `<div class="ss-face"><img src="${portraits.sentry[u.role]}" alt="">${key(u.order)}</div><section>
       <b>${p.name}</b><small data-id="name:${u.id}"></small><div data-id="hp:${u.id}"></div></section>`,
          u.order + " · " + p.name + "　" + roleTips[u.role],
          "ss-unit ss-role-" + u.role
        );
      })
      .join("");
  }
  const control = (cmd, title, cls = "") => btn(cmd, '<span data-id="' + cmd + '"></span>', title, cls);
  function setup(d, b) {
    const root = b.root,
      r = b.r;
    root.innerHTML = `
      <div class="ss-frame">
        <header class="ss-ribbon">
          <section class="ss-core">
            ${btn("bridge", svg("keep"), "查看桥头 (B)")}
            <div data-id="core"></div>
          </section>
          <section class="ss-banner">
            <h2>${S.fronts[r.rank - 1].name}</h2><div data-id="phase"></div>
          </section>
          <nav>
            ${control("speed", "调整时间流速 (T)")}
            ${btn("fit", svg("home"), "全局视野 (Home)")}
            ${btn("help", svg("help"), "守城手册 (F1)")}
            ${btn("exit", svg("exit"), "返回图纸 (Esc)")}
          </nav>
        </header>
        <aside class="ss-inn">
          <div data-id="ahead"></div>
          <div class="ss-brood" data-id="foes"></div>
          <div data-id="situ"></div>
        </aside>
        ${gunner.setup(b, btn, key)}
        <aside class="ss-info" data-id="info"></aside>
        <div class="ss-toasts" role="status" aria-live="polite" data-id="note"></div>
        <section class="ss-bottom">
          <div class="ss-crew">${army(r)}</div>
          <div class="ss-command">
            ${control("skill", "选中闸卫的战技 (R)", "ss-skill")}
            ${control("gate", "启闭城门 (G)")}
            ${control("aid", "征用粮布救援 (V)")}
            ${control("pause", "迎敌或暂停 (Space)", "ss-main")}
          </div>
        </section>
        <div class="ss-line" data-id="tips"></div>
      </div>
      <div class="ss-veil" hidden></div>`;
    b.frame = root.firstElementChild;
    b.dialog = root.lastElementChild;
    b.actions = new Map([...root.querySelectorAll("button")].map((n) => [n.dataset.sally, n]));
    b.cells = new Map([...root.querySelectorAll("[data-id]")].map((n) => [n.dataset.id, n]));
    b.cache = {};
    root.hidden = false;
  }
  const selected = (b) => b.r.guards.find((u) => u.id === b.focus);
  const gate = (b) =>
    b.r.sites.find((p) => p.at === b.gate && p.hp && p.k === 17) ||
    b.r.sites.find((p) => p.hp && p.k === 17);
  function hint(b) {
    const { hover: h, r } = b;
    if (h?.enemy?.hp) {
      const e = h.enemy,
        t = K.enemyStats[e.kind];
      return (
        "<b>" +
        t.name +
        "　" +
        e.hp +
        " / " +
        e.max +
        "</b><p>" +
        foeTips[e.kind] +
        "</p><small>点击指定优先目标</small>"
      );
    }
    if (h?.guard?.hp) {
      const u = h.guard,
        t = K.heroStats[u.role];
      return (
        "<b>" +
        t.name +
        "　" +
        u.hp +
        " / " +
        u.max +
        "</b><p>" +
        roleTips[u.role] +
        "</p><small>射程 " +
        K.reach(u).toFixed(1) +
        " 米　·　" +
        u.damage +
        " 伤害</small>"
      );
    }
    if (!B.land(h?.at)) return "";
    const at = h.at,
      p = D.site(r, at);
    if (!p) return "";
    const name = D.name(p);
    const text =
      p === r.core
        ? "保护桥头。这里失守，兽群就会冲进老城。"
        : p.k === 17
          ? p.closed
            ? "闸已落下，守军仍可通行。"
            : "开闸可诱敌通过，注意合闸时机。"
          : p.post
            ? p.supplied
              ? p.k === 18
                ? "烽塔自动点火，弩卫可登台远射。"
                : "供应线完整，可调弩卫上墙。"
              : "补给中断，无法登高。"
            : p.k === 19
              ? "点选这座抛石机。开战后用 Z / X / N 选弹，左键下令。"
              : "建筑会阻挡来敌。派木工到邻近街道抢修。";
    return "<b>" + B.address(p.at) + "　" + name + "　" + p.hp + " / " + p.max + "</b><p>" + text + "</p>";
  }
  function update(d, force = false) {
    const b = d.sally,
      r = b.r,
      g = d.view.game;
    const cur = performance.now();
    if (!force && cur < b.redraw) return;
    b.redraw = cur + 93;
    const put = (id, html) => {
      if (b.cache[id] === html) return;
      b.cache[id] = html;
      b.cells.get(id).innerHTML = html;
    };
    b.frame.hidden = b.clean;
    b.frame.inert = !!b.panel;
    if (!b.panel) b.dialog.hidden = true;
    else {
      const html = modal(g, b);
      if (html !== b.cache.modal || b.dialog.hidden) {
        b.dialog.innerHTML = html;
        b.cache.modal = html;
        b.dialog.hidden = false;
      }
    }
    if (b.clean) return;
    const plan = r.phase === "plan",
      live = r.phase === "live",
      over = !S.active(r);
    const step = plan ? "布防" : live ? (r.paused ? "战术暂停" : "交战") : r.award ? "守住南堤" : "失守";
    const u = selected(b),
      house = gate(b);
    const remaining = r.waiting.length + r.foes.filter((e) => e.hp).length;
    put(
      "core",
      "<div><strong>桥头</strong><b>" +
        r.core.hp +
        " / " +
        r.core.max +
        "</b></div>" +
        meter(r.core.hp, r.core.max)
    );
    b.cells.get("core").classList.toggle("danger", r.core.hp < r.core.max * 0.31);
    put("phase", "第 " + r.wave + " / 3 波　·　" + step + "　" + stamp(r.clock));
    put(
      "ahead",
      "<small>" +
        (plan ? "来路" : live ? "余敌" : "战果") +
        "</small><b>" +
        (plan
          ? [...new Set(r.preview.map((p) => D.names[p.side]))].join(" · ")
          : live
            ? remaining + " / " + r.total + " 只"
            : "击退 " + r.kills + " 只") +
        "</b>"
    );
    const entries = plan ? r.preview : r.waiting.concat(r.foes.filter((e) => e.hp));
    put(
      "foes",
      K.enemyStats
        .map((e, i) => {
          const count = entries.filter((p) => p.kind === i).length;
          if (!count) return "";
          return btn(
            "foe:" + i,
            '<img src="' + portraits.invader[i] + '" alt=""><span>×' + count + "</span>",
            e.name + "　" + foeTips[i],
            "ss-beast"
          );
        })
        .join("")
    );
    put("situ", "<span>烽塔 " + r.towers + "　·　破口 " + r.broken + "</span>");
    gunner.update(b, put, over);
    put("info", b.shell >= 0 ? "" : hint(b));
    put("note", b.alert?.until > cur ? b.alert.text : "");
    put(
      "tips",
      over
        ? "可点战报里的地块回到图纸"
        : b.shell >= 0
          ? (plan ? "布防测距 · 按空格开战　" : "左键下令即消耗 1 发　") +
            "·　虚线估计敌人走位　·　右键取消"
          : plan
            ? "数字键选人　·　点地面调位，点墙塔登高　·　空格迎敌　·　F1 手册"
            : "点敌人集火　·　空格暂停下令　·　滚轮缩放　·　WASD 平移　·　H 隐藏界面"
    );
    for (const a of r.guards) {
      const button = b.actions.get("pick:" + a.id);
      button.classList.toggle("current", b.focus === a.id);
      button.classList.toggle("down", !a.hp);
      button.setAttribute("aria-pressed", String(b.focus === a.id));
      put(
        "name:" + a.id,
        !a.hp
          ? "倒地"
          : a.stun
            ? "眩晕"
            : a.climb
              ? "攀梯"
              : a.path.length
                ? "→ " + B.address(a.goal)
                : a.action
                  ? { shoot: "瞄准", strike: "迎击", repair: "修补" }[a.action.kind]
                  : B.address(a.at) + " · " + a.hp
      );
      put("hp:" + a.id, meter(a.hp, a.max));
    }
    put("speed", r.speed + "×");
    put(
      "gate",
      svg("gate") +
        "<span>" +
        (house
          ? (house.closed ? "开闸 " : "关闸 ") +
            B.address(house.at) +
            (house.turn > 0 ? " " + ceil(house.turn) : "")
          : "门已破") +
        "</span>" +
        key("G")
    );
    put("aid", svg("gear") + "<span>救援 " + (2 - r.medics) + "</span>" + key("V"));
    put(
      "skill",
      u
        ? svg(u.role) +
            "<span>" +
            K.heroStats[u.role].skill +
            "</span>" +
            (u.cooldown > 0 ? "<b>" + ceil(u.cooldown) + "s</b>" : key("R"))
        : "选择闸卫"
    );
    put(
      "pause",
      over
        ? "查看战报"
        : (live && !r.paused ? svg("pause") : svg("play")) +
            "<span>" +
            (plan ? "迎敌" : r.paused ? "继续" : "暂停") +
            "</span>" +
            key("空格")
    );
    b.actions.get("gate").disabled = over || !house || house.turn > 0;
    b.actions.get("aid").disabled = over;
    b.actions.get("skill").disabled = !live || !u?.hp || u.cooldown > 0 || !!u.stun || !!u.path.length;
    b.actions.get("speed").disabled = over;
    b.frame.classList.toggle("ss-planning", plan || r.paused);
  }
  return { setup, update, selected, gate, roleTips, foeTips, manual, modal, result, supply, stamp };
})();
if (typeof module !== "undefined") module.exports = FrostSallyUI;
