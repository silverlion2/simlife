"use strict";
const FrostCamp = (() => {
  const Q = FrostCompany;
  const state = () => ({ tab: 0, id: 0, flag: 0 });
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
  const call = (s) => `编队与战旗${pending(s) ? " ◆" : "　›"}`;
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
        <div class="camp-row"><h3>远征名册</h3><small>小队 2 级开放射手，4 级开放后援</small></div>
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
  function marching(g, ui, { btn }) {
    const { s } = g,
      a = s.company,
      r = Frost.route(s),
      measure = Q.measure(s, r),
      field = Q.line(s);
    const shows = Q.orders
      .map((order, i) => {
        const test = { ...s, company: { ...a, formation: i } };
        const speed = Q.measure(test, r).speed;
        const seconds = (g.period * (1 + measure.speed / 100)) / (1 + speed / 100);
        const locked = s.party < order.level;
        return btn(
          "campOrder:" + i,
          `<b>${order.name}</b><span>${locked ? "小队 Lv." + order.level : seconds.toFixed(2) + " 秒 / 战"}</span><small>${order.desc}</small>`,
          "company-order" + (i === a.formation ? " active" : ""),
          !g.town || locked,
        );
      })
      .join("");
    return `<div class="camp-duo"><section class="camp-march"><div class="camp-row"><h3>战术队形</h3><small>当前路线 · ${Frost.jobs[r].name}</small></div>
     ${shows}<small>每五战遭遇一次首领，掉落额外材料。选择新阵形将重开当前一战。</small></section>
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
         <div class="camp-sum"><div class="camp-row"><b>${m ? "获胜 " + a.wins[i] + " / " + m.aim : "远征全胜 · " + a.wins[i] + " 战"}</b>${btn("campSail:" + i, Frost.route(s) === i ? "当前路线" : "改走此路", "", Frost.route(s) === i)}</div>
         <div class="camp-track"><i style="width:${progress}%"></i></div>
         ${m ? `<div class="camp-row">${costs(a, m.prize, true)}${btn("campClaim:" + i + "," + m.k, m.ready ? "领取物资" : "未达成", "primary", !m.ready || !g.town)}</div>` : "<small>已领完全部奖赏。仍可持续收取材料。</small>"}</div>
        </section>`;
      })
      .join(
        "",
      )}</div><small class="center">常驻委托共 32 份，在线和离线的胜场都有效。返回霜港后可领赏。切换路线会重开当前一战。</small>`;
  }
  function standards(g, ui, { btn }) {
    const a = g.s.company,
      i = ui.flag,
      level = a.pennants[i],
      current = a.banner === i;
    const cards = Q.banners
      .map(
        ({ name }, k) =>
          `<button data-act="campFlag:${k}" class="pennant-card ${i === k ? "selected" : ""}" aria-pressed="${i === k}">${art(k, true)}<b>${name}</b><small>${a.pennants[k] ? a.pennants[k] + " 阶" : "尚未缝制"}　${a.banner === k ? "◆ 携带" : ""}</small></button>`,
      )
      .join("");
    return `<div class="camp-duo"><section class="pennant-list">${cards}</section>
     <section class="camp-book banner-book"><div class="camp-feature" style="--light:${Q.colors[i]}">${art(i, true)}
     <div><small>${Frost.jobs[i].name} · ${Q.names[i]}</small><h2>${Q.banners[i].name}</h2><b>${level ? level + " / 5 阶" : "可缝制"}</b><br>
     ${btn("campRaise:" + (current ? -1 : i), current ? "收旗" : "携带战旗", current ? "" : "primary", !g.town || !level)}</div></div>
     <div class="camp-note"><h3>骑士 · 每阶效果</h3>${Q.banners[i].passive}</div>
     <div class="camp-note"><h3>小队 · 路线加成</h3>${Frost.jobs[i].name}清场速度每阶 +2%</div>
     ${terms(g, "banner", i, btn)}
     <small>战旗由小队的专属材料制成。回城后选一面携带，属性会计入骑士面板。与军需和战印同时生效，永久保留。</small></section>
   </div>`;
  }
  function panel(g, ui, tools) {
    const { title, btn } = tools,
      s = g.s,
      a = s.company;
    const tabs = ["队员", "阵形与配合", "路线委托" + (pending(s) ? " ◆" : ""), "战旗工坊"];
    const body = [members, marching, milestones, standards][ui.tab](g, ui, tools);
    title(
      "远征营地",
      `<div class="camp">
     <div class="camp-row camp-stock"><strong>小队 Lv.${s.party}</strong>${Q.names.map((_, i) => inventory(a, i)).join("")}${btn("party", "返回战斗 ›")}</div>
     <div class="tabs camp-tabs">${tabs.map((name, i) => btn("campTab:" + i, name, ui.tab === i ? "active" : "")).join("")}</div>
     ${body}</div>`,
      true,
    );
    for (const el of document.querySelectorAll("[data-member]"))
      Expedition.member(el, +el.dataset.member, +el.dataset.stance);
    for (const el of document.querySelectorAll("[data-venue]")) Expedition.postcard(el, +el.dataset.venue);
  }
  function act(g, ui, cmd, param, { chime, say }) {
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
        ui.tab = id;
        break;
      case "campMember":
        ui.id = id;
        break;
      case "campFlag":
        ui.flag = id;
        break;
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
      case "campSail":
        return apply(g.setRoute(id), "远征改道 · " + Frost.jobs[id].name);
    }
    return false;
  }
  return { state, art, call, pending, panel, act };
})();
