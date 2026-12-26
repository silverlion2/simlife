"use strict";
const FrostCamp = (() => {
  const Q = FrostCompany;
  const state = () => ({ tab: 0, id: 0, flag: 0 });
  // A replay deep link can select a page but cannot issue a squad order.
  function focus(ui, key) {
    delete ui.book;
    delete ui.clock;
    if (key === "roadbook") {
      ui.tab = 2;
      ui.book = { fresh: true };
    } else if (key === "formation") ui.tab = 1;
    else if (/^member,[0-5]$/.test(key)) {
      ui.tab = 0;
      ui.id = Number(key.slice(-1));
    } else if (/^banner,[0-3]$/.test(key)) {
      ui.tab = 3;
      ui.flag = Number(key.slice(-1));
      ui.sample = null;
    }
  }
  const label = (amount) => (amount > 99999 ? (amount / 1e4).toFixed(1) + "万" : amount);
  const art = (i, flag = false) =>
    `<i class="party-art ${flag ? "pennant" : "material"}" aria-hidden="true" style="--px:${(i * 100) / 3}%;--py:${flag ? 0 : 100}%"></i>`;
  const image = (id, frame = 2) =>
    `<canvas width="306" height="324" data-member="${id}" data-stance="${frame}" aria-hidden="true"></canvas>`;
  const inventory = (a, i) =>
    `<span class="scrip">${art(i)}<span>${Q.names[i]} <b>${label(a.loot[i])}</b></span></span>`;
  const costs = (a, amounts, reward = false) =>
    `<div class="camp-price">${amounts.map((n, i) => (n ? `<span title="${Q.names[i]} · 持有 ${a.loot[i]}" class="${!reward && a.loot[i] < n ? "warning" : ""}">${art(i)} ${reward ? "+" : ""}${n}</span>` : "")).join("")}</div>`;
  const pending = (s) => Q.names.some((_, i) => Q.contract(s, i)?.ready);
  const call = (s) =>
    `${s.company.wins.some((n) => n >= Q.goals[0]) ? "编队与见闻" : "编队与战旗"}${pending(s) ? " ◆" : "　›"}`;
  function terms(g, kind, id, btn) {
    const offer = Q.quote(g.s, kind, id);
    if (!offer) return `<div class="camp-max">已满阶</div>`;
    const label = offer.lvl ? "升至 " + (offer.lvl + 1) + " 阶" : kind === "member" ? "招募队员" : "缝制战旗";
    return `<div class="camp-row camp-offer">${costs(g.s.company, offer.price)}${btn("campTrain:" + kind + "," + id + "," + offer.lvl, g.s.party < offer.need ? "小队 Lv." + offer.need : label, "primary", !g.town || !offer.ready)}</div>`;
  }
  function members(g, ui, { btn }) {
    const { s } = g,
      a = s.company,
      i = ui.id,
      hero = Q.party[i],
      field = Q.line(s);
    const cards = [0, 3, 1, 4, 2, 5]
      .map((id) => {
        const orig = Q.party[id],
          lv = a.rank[id],
          lock = Q.unlock[id % 3] > s.party,
          selected = id === i;
        const status = lock
          ? "小队 Lv." + Q.unlock[id % 3]
          : field.includes(id)
            ? "出战"
            : lv
              ? "后备"
              : "待招募";
        return `<button class="squad-member ${selected ? "selected" : ""} ${field.includes(id) ? "march" : ""}" data-act="campMember:${id}" aria-pressed="${selected}" style="--light:${orig.color}">
       ${image(id)}<span>${orig.name}　<em>${status}</em><small>${orig.role}${!lock && lv ? " · " + lv + " 阶" : ""}</small></span></button>`;
      })
      .join("");
    const lane = i % 3,
      unlocked = s.party >= Q.unlock[lane],
      inParty = field.includes(i);
    const badge = unlocked
      ? inParty
        ? "已出战"
        : a.rank[i]
          ? "换上阵"
          : "未招募"
      : "小队 Lv." + Q.unlock[lane];
    const head =
      g.town && inParty && s.party >= Q.unlock[2] && Q.headquarters(s) && a.wins.some((n) => n >= Q.goals[0])
        ? btn("campPicket", "哨兵营 · 看武器架　›", "camp-picket")
        : unlocked && !inParty
          ? "<small>" + Q.lanes[lane] + "席 · " + Q.party[a.active[lane]].name + " 已出战</small>"
          : "<small>小队 2 级开放射手，4 级开放后援</small>";
    const lines = hero.traits
      .map((desc, k) =>
        btn(
          "campTrait:" + i + "," + k,
          desc,
          Q.skill(s, i) === k ? "active" : "",
          !g.town || Q.skill(s, i) === -1,
        ),
      )
      .join("");
    return `<div class="camp-duo">
      <section class="camp-roster">
        <div class="camp-row"><h3>远征名册</h3>${head}</div>
        <div class="squad-grid">${cards}</div>
        <small>${g.town ? "上阵队员进阶或调整编队会重新开始当前一战，已入库的物资保留。" : "队伍在外作战，请回城后调整阵容和培养队员。"}</small>
      </section>
      <section class="camp-book">
        <div class="camp-feature" style="--light:${hero.color}">${image(i, i === 0 ? 3 : i === 5 ? 4 : 3)}
          <div><small>${Q.lanes[lane]}　·　${hero.role}</small><h2>${hero.name}${a.rank[i] && unlocked ? "　" + a.rank[i] + " 阶" : ""}</h2>
          <b style="color:${hero.color}">${hero.skill}</b><br>${btn("campDeploy:" + i, badge, inParty ? "" : "primary", inParty || !g.town || !unlocked || !a.rank[i])}</div>
        </div>
        <small>${hero.line}</small>
        <div class="camp-note"><b>${hero.bonus}</b><small>${i < 3 ? "二阶起生效" : "招募后生效"} · 在${Frost.jobs[hero.origin].name}清场速度另加 4%</small></div>
        ${terms(g, "member", i, btn)}
        <div class="camp-traits"><small>三阶学会专长　·　回城可自由切换</small>${lines}</div>
      </section></div>`;
  }
  // The price of an order in lives and time, sampled only on this page.
  // Reuse the same bounded windows that pay out on the next offline trip.
  function forecast(test, r) {
    const site = test.relics.sites[r],
      tier = test.quarry.tier[r];
    const outlook = [];
    if (tier) {
      const { wins } = FrostQuarry.estimate(test, r, tier);
      outlook.push("悬赏 " + wins + "/" + FrostQuarry.cycle + " 胜");
    }
    if (site.running) {
      const { final } = FrostRelics.preview(test, r, site.level, site.ways);
      outlook.push(final.win ? "开启宝库" : "止于" + FrostRelics.steps[final.at]);
    }
    return outlook.length ? "　·　" + outlook.join("　·　") : "";
  }
  function marching(g, ui, { btn }) {
    const { s } = g,
      a = s.company,
      r = Frost.route(s),
      measure = Q.measure(s, r),
      field = Q.line(s);
    const hunt = s.quarry.tier[r],
      search = s.relics.sites[r].running;
    const tip =
      hunt || search
        ? "按当前路线预估" +
          [hunt ? "接下来 " + FrostQuarry.cycle + " 次悬赏" : "", search ? "本轮遗迹进展" : ""]
            .filter(Boolean)
            .join("和") +
          "。"
        : "每五战遭遇一次首领，掉落额外材料。";
    const shows = Q.orders
      .map((order, i) => {
        const test = { ...s, company: { ...a, formation: i } };
        const speed = Q.measure(test, r).speed;
        const seconds = (g.period * (1 + measure.speed / 100)) / (1 + speed / 100);
        const locked = s.party < order.level;
        return btn(
          "campOrder:" + i,
          `<b>${order.name}</b><span>${locked ? "小队 Lv." + order.level : seconds.toFixed(2) + " 秒 / 战" + forecast(test, r)}</span><small>${order.desc}</small>`,
          "company-order" + (i === a.formation ? " active" : ""),
          !g.town || locked,
        );
      })
      .join("");
    return `<div class="camp-duo"><section class="camp-march"><div class="camp-row"><h3>战术队形</h3><small>当前路线 · ${Frost.jobs[r].name}</small></div>
     ${shows}<small>${tip}选择新阵形将重开当前一战。</small></section>
     <section class="camp-book">
      <div class="formations">${[2, 1, 0].map((lane) => (field[lane] === undefined ? `<small>${Q.lanes[lane]}<br>Lv.${Q.unlock[lane]}</small>` : image(field[lane], 2))).join("")}</div>
      <div class="camp-row"><h3>${Q.orders[a.formation].name}　·　${measure.speed >= 0 ? "+" : ""}${measure.speed}%</h3><small>${FrostFolk.duty(s, [5])}　首领额外 ${Q.names[r]} ${measure.captain}　符文 ${1 + measure.extra}</small></div>
      <div class="camp-bonds">${Q.bonds.map(({ name, text }, i) => `<div class="${measure.links[i] ? "lit" : ""}"><b>${name}</b><small>${text}</small></div>`).join("")}</div>
      <small>亮起的组合已经生效。三名队员可以同时激活多种配合。</small>
     </section></div>`;
  }
  function milestones(g, ui, { btn }) {
    const { s } = g,
      a = s.company;
    return `<div class="camp-milestones">${Q.names
      .map((name, i) => {
        const m = Q.contract(s, i),
          progress = m ? Math.min(a.wins[i] / m.aim, 1) * 100 : 100;
        return `<section class="camp-route">
         <div class="camp-land"><canvas data-venue="${i}" width="860" height="344"></canvas><h3>${Frost.jobs[i].name}　·　${name}</h3><span>${a.claimed[i]} / ${Q.goals.length}</span></div>
         <div class="camp-sum"><div class="camp-row"><b>${m ? "完成 " + a.wins[i] + " / " + m.aim : "委托全清 · " + a.wins[i] + " 战"}</b>${btn("campSail:" + i, Frost.route(s) === i ? "当前路线" : FrostRoadbook.redirect(s, i, "改走此路", "改道"), "", Frost.route(s) === i)}</div>
         <div class="camp-track"><i style="width:${progress}%"></i></div>
         ${m ? `<div class="camp-row">${costs(a, m.prize, true)}${btn("campClaim:" + i + "," + m.k, m.ready ? "领取物资" : "未达成", "primary", !m.ready || !g.town)}</div>` : "<small>已领完全部奖赏。仍可持续收取材料。</small>"}</div>
        </section>`;
      })
      .join("")}</div>${FrostRoadbook.door(g)}`;
  }

  // Predict the very next affordable deposit instead of dividing by the
  // average. Switching axes loses the fraction, never the captain count.
  function missing(g, train, main) {
    if (!train || train.afford) return null;
    const { s } = g;
    const i =
      train.price[main] > s.company.loot[main]
        ? main
        : train.price.findIndex((n, k) => n > s.company.loot[k]);
    const current = Frost.route(s) === i,
      need = train.price[i] - s.company.loot[i];
    const bonus = Q.measure(s, i);
    const enough = (n) => Q.supply(s.company, i, n, Math.floor(((s.laps % 5) + n) / 5), bonus) >= need;
    let low = 1,
      high = need;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (enough(mid)) high = mid;
      else low = mid + 1;
    }
    const remaining = low - (current ? s.tick : 0);
    const seconds = Math.ceil(remaining * g.periodAt(i));
    const time = seconds >= 60 ? Math.floor(seconds / 60) + " 分 " + (seconds % 60) + " 秒" : seconds + " 秒";
    return {
      i,
      current,
      label: Q.names[i] + "还差 " + need + " · " + low + " 战" + (s.paused ? "（休整中）" : "约 " + time),
    };
  }
  const patternName = (p) =>
    !p.total
      ? "待缝制"
      : p.share
        ? Q.banners[p.id].key + " " + p.rank + " · " + Q.banners[p.other].key + " " + p.share
        : "单旗 · " + p.rank + " 阶";
  function swatch(canvas, a, i, code, s) {
    const p = Q.fitting(a, i, code);
    const c = canvas.getContext("2d");
    c.save();
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.scale(canvas.width / 122, canvas.height / 144);
    const badge = Q.badge(s);
    canvas.dataset.badge = String(badge);
    if (badge) {
      const site = Q.headquarters(s).site;
      const mark = ["", "港锚", "朝阳", "银杉"][badge & 3];
      const border = ["本色", "鎏金", "雪银", "铜绿"][badge >> 2];
      canvas.title =
        "取自" +
        FrostCivic.key(site) +
        "哨兵营 · " +
        mark +
        " / " +
        border +
        "。优先采用等级最高的有徽营，同级取靠前地块。";
      canvas.setAttribute("aria-label", canvas.getAttribute("aria-label") + "，" + canvas.title);
    }
    FrostScenic.standard(c, i, Math.max(1, p.total), 147, 191, 1.94, 0.49, 0, false, p, badge);
    c.restore();
  }
  function standards(g, ui, tools) {
    const { btn } = tools,
      { s } = g,
      a = s.company,
      i = ui.flag;
    const base = Q.fitting(a, i);
    const change = ui.sample ?? base.code;
    const p = Q.loom(s, i, change) || Q.loom(s, i, base.code);
    const editing = base.code !== p.code;
    const paid = p.paid,
      equipped = i === a.banner,
      here = g.town;
    const grades = (q, j) => (q.id === j ? q.rank : q.other === j ? q.share : 0);
    const chart = Q.banners
      .map(({ name }, k) => {
        const plan = Q.fitting(a, k);
        const color = Q.colors[k],
          trim = Q.colors[plan.other] ?? color;
        return `<button data-act="campFlag:${k}" class="pennant-card ${i === k ? "selected" : ""}" aria-pressed="${i === k}" style="--a:${color};--b:${trim}">
        ${art(k, true)}<b>${name}</b><small>${patternName(plan)}</small>${a.banner === k ? "<span>携带</span>" : ""}</button>`;
      })
      .join("");
    const donors = Q.banners
      .map(({ name }, j) => {
        if (j === i) return "";
        const stock = a.pennants[j];
        const option = Q.tie(j, Math.max(1, Math.min(stock, p.share)));
        const recipe = Q.loom(s, i, option);
        const state = stock ? stock + " 阶" + (recipe.paid ? " · 已织" : "") : "未缝制";
        return `<button class="loom-match" data-act="campSample:${i},${option}" aria-pressed="${p.other === j}" title="${name}　每阶${Q.banners[j].passive}" style="--needle:${Q.colors[j]}" ${base.total < 2 ? "disabled" : ""}>
         ${art(j, true)}<span>${name}<small>${state}</small></span></button>`;
      })
      .join("");
    const restore = Q.loom(s, i, 0);
    const act = (plan, label, kind = "") =>
      btn(`campWeave:${i},${plan.code},${plan.stamp}`, label, kind, !here || !plan.ready);
    const studs = Array.from({ length: Math.max(1, base.total - 1) }, (_, k) => {
      const n = k + 1;
      return btn(
        "campSample:" + i + "," + Q.tie(p.other, n),
        n + " 钉",
        p.share === n ? "active" : "",
        !p.share || a.pennants[p.other] < n,
      );
    }).join("");
    const rows = [i, ...new Set([p.other, base.other])]
      .filter((j) => j >= 0)
      .map((j) => {
        const old = grades(base, j),
          amount = grades(p, j);
        const displayed = base.total ? amount : 1;
        const label = base.total ? (old === amount ? amount : old + " → " + amount) + " 钉" : "首阶";
        return `<div style="--needle:${Q.colors[j]}" class="${amount === 0 && base.total ? "loom-empty" : ""}">
      <b>${Frost.jobs[j].name}</b><span>${label}</span><span>${displayed ? Q.effect(j, displayed) : "移除加成"}</span><span>${displayed ? "+" + displayed * 2 + "%" : "—"}</span>
      </div>`;
      })
      .join("");
    const targets = [];
    const recipe = () => {
      const f = Q.borderFee;
      const stock = (name, n, price) => {
        return `<span class="${n < price ? "warning" : ""}">${name} ${Math.min(price, n)}/${price}</span>`;
      };
      return `<div class="loom-cost"><small>首次合织</small>${stock("布匹", s.civic.goods[3], f.cloth)}${stock(Q.names[i], a.loot[i], f.loot)}${stock(Q.names[p.other], a.loot[p.other], f.loot)}</div>`;
    };
    const note = !p.share
      ? base.total < 2
        ? "主旗升至二阶可分钉。开市并建造织造坊后，可用布匹和特产合织。"
        : "任选一面副旗预览。分出的旗钉不能超过副旗阶数，主旗至少留一钉。"
      : paid
        ? "此配对已织，可免费调整。两色共用主旗的旗钉，副旗完整保留。"
        : recipe();
    const train = Q.quote(s, "banner", i);
    const target = p.source >= 0 && p.source !== Frost.route(s) ? p.source : undefined;
    const need = !editing ? missing(g, train, i) : null;
    const restart = equipped && grades(p, Frost.route(s)) !== grades(base, Frost.route(s));
    const message = !here
      ? "回城后可改装战旗"
      : need
        ? need.label
        : !editing
          ? p.share
            ? "合织已保存　·　可还原单旗"
            : train
              ? "材料已齐，可在左侧缝制或进阶"
              : "首次合织需开工的织造坊"
          : !p.ready
            ? p.flax
              ? "松影采亚麻，再织成布"
              : p.reason
            : restart
              ? "改动当前路线加成将重开本战"
              : paid
                ? "可随时还原单旗"
                : "只扣一次，之后可免费换色";
    const action = editing ? act(p, paid ? "应用配色" : "合织并应用", "primary") : null;
    const sample = btn("campSample:" + i + "," + base.code, "取消预览");
    const active = btn(
      "campRaise:" + (equipped ? -1 : i),
      equipped ? "收旗" : "携带战旗",
      equipped ? "" : "primary",
      !here || !base.total || (!equipped && editing),
    );
    return `<div class="camp-loom" data-main="${i}" data-current="${base.code}" data-preview="${p.code}" style="--dye:${Q.colors[i]};--facing:${Q.colors[p.other] ?? Q.colors[i]}">
      <section class="loom-rack">
      <div class="pennant-list">${chart}</div>
      <div class="loom-raise">${
        train
          ? `<div class="camp-row"><small>${train.lvl ? "进阶" : "缝制"} · ${Q.banners[i].name}</small>
        ${btn("campTrain:banner," + i + "," + base.total, base.total ? "升至 " + (base.total + 1) + " 阶" : "缝制战旗", "primary", !here || !train.ready)}</div>${costs(a, train.price)}`
          : '<div class="camp-max">主旗已满阶</div>'
      }</div>
      </section>
      <section class="loom-figure">
        <h3>${Q.banners[i].name}</h3>
        <small>${editing ? "预览" : equipped ? "已携带" : "主旗"}　${patternName(p)}</small>
        <canvas width="366" height="432" data-silk="${p.code}" aria-label="${Q.banners[i].name} ${patternName(p)}"></canvas>
        ${active}
        ${base.share ? act(restore, "还原单旗") : `<small>每阶一枚旗钉</small>`}
      </section>
      <section class="loom-desk">
        <header><h3>合织战旗</h3><small>原旗配置　${patternName(base)}</small></header>
        <div class="loom-donors">${donors}</div>
        <div class="loom-count"><span>分给副旗</span>${p.share ? studs : `<small>${base.total > 1 ? "先选副旗，再分配旗钉" : "主旗二阶开放"}</small>`}</div>
        <div class="loom-ledger"><div><small>路线</small><small>${editing ? "调整" : "配色"}</small><small>骑士属性</small><small>清场</small></div>${rows}</div>
        <div class="loom-advice">${note}</div>
        <footer><small>${message}</small>
          ${target !== undefined && here ? btn("campSail:" + target, FrostRoadbook.redirect(s, target, "改走" + Frost.jobs[target].name)) : ""}
          ${editing ? sample + action : here && need ? btn("campSail:" + need.i, FrostRoadbook.redirect(s, need.i, (need.current ? "当前 · " : "改走") + Frost.jobs[need.i].name), "", need.current) : ""}</footer>
      </section>
    </div>`;
  }
  function panel(g, ui, tools) {
    const { title, btn } = tools,
      s = g.s,
      a = s.company;
    const tabs = ["队员", "阵形与配合", "路线委托" + (pending(s) ? " ◆" : ""), "战旗工坊", "远征见闻"];
    const story = ui.tab === 4;
    const itinerary = ui.tab === 2 && ui.book;
    if (itinerary && FrostRoadbook.entering(g, ui, label)) return;
    const body = itinerary
      ? FrostRoadbook.page(g, ui)
      : story
        ? FrostStorybook.page(s, ui)
        : [members, marching, milestones, standards][ui.tab](g, ui, tools);
    title(
      story ? "远征见闻" : itinerary ? "远征路书" : "远征营地",
      `<div class="camp${story ? " camp-story" : ""}">
     <div class="camp-row camp-stock"><strong>小队 Lv.${s.party}</strong>${Q.names.map((_, i) => inventory(a, i)).join("")}${btn("party", "返回战斗 ›")}</div>
     <div class="tabs camp-tabs">${tabs.map((name, i) => btn("campTab:" + i, name, ui.tab === i ? "active" : "")).join("")}</div>
     ${body}</div>`,
      true,
    );
    if (story) return FrostStorybook.open(s, ui, tools.feedback);
    for (const el of document.querySelectorAll("[data-silk]")) swatch(el, a, ui.flag, +el.dataset.silk, s);
    for (const el of document.querySelectorAll("[data-member]"))
      Expedition.member(el, +el.dataset.member, +el.dataset.stance, s);
    for (const el of document.querySelectorAll("[data-venue]")) Expedition.postcard(el, +el.dataset.venue);
    if (itinerary) FrostRoadbook.mount(g, ui);
  }
  function act(g, ui, cmd, param, { chime, say }) {
    if (cmd === "campRoad") return FrostRoadbook.act(g, ui, param, { chime, say });
    const [p, q, k] = param.split(","),
      id = Number(p);
    const apply = (ok, msg) => {
      if (ok) {
        chime();
        say(msg);
      } else say("请确认队伍等级、材料与进度");
      return ok;
    };
    switch (cmd) {
      case "campTab":
        delete ui.book;
        delete ui.clock;
        ui.sample = null;
        if (Number.isInteger(id) && id >= 0 && id <= 4) ui.tab = id;
        break;
      case "campMember":
        ui.id = id;
        break;
      case "campFlag":
        if (!Q.banners[id]) break;
        ui.flag = id;
        ui.sample = null;
        break;
      case "campSample": {
        const plan = Q.loom(g.s, id, Number(q));
        if (id === ui.flag && plan && plan.rank > 0) ui.sample = plan.code;
        break;
      }
      case "campWeave": {
        if (id !== ui.flag) break;
        const code = Number(q);
        const ok = Q.stitch(g, id, code, k);
        ui.sample = null;
        if (!ok) {
          say("旗钉或材料已变动，请重新确认");
          return false;
        }
        return apply(
          true,
          code ? (g.s.company.banner === id ? "合织战旗已生效" : "配色已保存 · 携带后生效") : "已还原单旗",
        );
      }
      case "campOrder":
        if (id !== g.s.company.formation)
          return apply(Q.choose(g, "formation", id), "小队切换为" + Q.orders[id].name + "阵");
        break;
      case "campDeploy":
        return apply(Q.choose(g, "active", id), Q.party[id].name + "已出战");
      case "campTrait":
        if (Q.skill(g.s, id) !== Number(q)) return apply(Q.choose(g, "trait", id, Number(q)), "专长已调整");
        break;
      case "campTrain":
        return apply(
          Q.train(g, p, Number(q), Number(k)),
          p === "member" ? (Number(k) ? "队员进阶" : "招募成功 · 选择换上阵即可出战") : "战旗工坊完工",
        );
      case "campClaim":
        return apply(Q.claim(g, id, Number(q)), "远征委托已完成 · 物资入库");
      case "campRaise":
        return apply(Q.choose(g, "banner", id), id === -1 ? "战旗已收起" : "携带 " + Q.banners[id].name);
      case "campSail": {
        const stopped = Q.itinerary.current(g.s);
        return apply(g.setRoute(id), (stopped ? "路书已停 · " : "远征改道 · ") + Frost.jobs[id].name);
      }
    }
    return false;
  }
  return { state, focus, art, call, pending, panel, act, missing };
})();
