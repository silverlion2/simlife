"use strict";
// Frame-by-frame replay of the expedition ledger. The only live dependency
// while reading one is the notice that a more recent battle has arrived.
const FrostReprise = (() => {
  const jobs = (typeof module !== "undefined" ? require("./model") : Frost).jobs;
  const D = typeof module !== "undefined" ? require("./dispatches") : FrostDispatches;
  const Q = typeof module !== "undefined" ? require("./company") : FrostCompany;
  const H = typeof module !== "undefined" ? require("./quarry") : FrostQuarry;
  const R = typeof module !== "undefined" ? require("./relics") : FrostRelics;
  const W = typeof module !== "undefined" ? require("./tideworks") : FrostTideworks;
  const clock = typeof module !== "undefined" ? require("./scenic") : FrostScenic;
  const result = (plan) => plan.search || plan.hunt;
  const success = (plan) => result(plan)?.win !== false;
  // Match a reply to the last hit of the same exchange. Overkill on bounty
  // targets is capped here, absorbed damage and broken counters stay separate.
  function score(row) {
    const { plan, state } = row;
    const { hunt, search } = plan;
    let hp = plan.health;
    const team = plan.actors.map((id) => ({ id, amount: 0, count: 0, best: 0, at: 0, crit: 0, absorbed: 0 }));
    const events = [];
    for (const h of plan.hits) {
      const m = team[h.lane];
      const amount = Math.min(hp, h.amount);
      hp -= amount;
      m.amount += amount;
      m.absorbed += h.absorbed || 0;
      m.count++;
      m.crit += Number(h.crit);
      if (amount + (h.absorbed || 0) >= m.best) {
        m.best = amount + (h.absorbed || 0);
        m.at = h.at;
      }
      const actor = Q.party[h.id];
      // The bard can restore morale between two counterattacks. Read the
      // actual change on the contact record, including healing capped at full.
      const healed = hunt ? clock.morale(plan, h) : 0;
      const detail = [
        h.absorbed ? "护甲 −" + h.absorbed : "",
        h.amount > amount ? "伤害 " + h.amount + " · 实扣 " + amount : amount ? "生命 −" + amount : "",
        h.shatter ? "破防" : h.finish ? "击破" : "",
        healed ? "士气 +" + healed : "",
      ]
        .filter(Boolean)
        .join("　");
      events.push({
        at: h.at,
        turn: h.turn + 1,
        side: "squad",
        morale: healed,
        hp,
        name: actor.name + " · " + actor.skill + (h.crit ? " · 暴击" : ""),
        detail,
        hue: actor.color,
        key: h.finish || h.shatter,
      });
    }
    const replies = hunt?.responses || search?.replies || plan.counters.map((at) => ({ at }));
    for (const a of replies) {
      const turn = Math.round(a.at);
      const side = a.broken || a.parry || (!search && !hunt && plan.guard) ? "block" : "foe";
      const name = hunt ? H.beasts[state.route].attack : search ? "守卫反扑" : plan.name + " · 反击";
      const lost = hunt ? -clock.morale(plan, a) : 0;
      const detail = hunt
        ? a.broken
          ? "破防打断　士气无损"
          : a.parry
            ? "持盾架挡　士气无损"
            : (lost < a.amount ? "反扑 " + a.amount + "　" : "") + "士气 −" + lost + "　余 " + a.resolve
        : search
          ? "灯火 −" + a.amount + "　余 " + a.light
          : plan.guard
            ? "前锋格挡"
            : "前锋受击";
      events.push({
        at: a.at,
        turn,
        name,
        detail,
        side,
        morale: lost ? -lost : 0,
        hue: side === "block" ? "#89e9d8" : "#ff977d",
        key: a.resolve === 0 || a.light === 0,
      });
    }
    events.sort((a, b) => a.at - b.at);
    for (const e of events) e.tick = clock.tick(e.at);
    const defining =
      events.find((e) => e.key && (e.side !== "squad" || success(plan))) || events[events.length - 1];
    return { team, events, defining, hp };
  }
  function reason(row, score) {
    const { plan, state } = row,
      { hunt, search } = plan;
    if (hunt) {
      const count = hunt.responses.filter((a) => a.broken).length;
      const parries = hunt.responses.filter((a) => !a.broken && a.parry).length;
      const defense =
        (hunt.pact ? "双人克制，" : "") +
        (count ? "破防打断 " + count + " 次，" : "") +
        (parries ? "架挡 " + parries + " 次，" : "");
      if (hunt.win) return defense + "以 " + hunt.resolve + " 点士气击倒" + plan.name + "。";
      if (!hunt.resolve)
        return (
          "第 " +
          score.defining.turn +
          " 回合，" +
          H.beasts[state.route].attack +
          "耗尽士气。目标还剩 " +
          hunt.hp +
          " 生命。"
        );
      return "四回合后目标还剩 " + hunt.hp + " 生命，悬赏未完成。常规物资照常结算。";
    }
    if (search) {
      const room = R.rooms[search.kind].name;
      const road = R.roads[search.choice].name;
      if (!search.win)
        return (
          (search.after ? "四回合内未击倒" + plan.name : "第 " + score.defining.turn + " 回合灯火熄灭") +
          "，从" +
          R.steps[search.at] +
          "撤退。已得碎片保留。"
        );
      const total = search.light - search.after + search.restore;
      return (
        room +
        " · " +
        road +
        "，" +
        (total ? "消耗 " + total + " 灯火" : "灯火无损") +
        (search.restore ? "，恢复 " + search.restore + " 点" : "") +
        (search.at === 7 ? "。宝库已开启。" : "。下一室为" + R.steps[search.at + 1] + "。")
      );
    }
    const latest = plan.hits[plan.hits.length - 1];
    const name = Q.party[latest.id];
    const crit = score.team.reduce((n, m) => n + m.crit, 0);
    return (
      name.name +
      "以" +
      name.skill +
      "收尾，" +
      plan.hits.length +
      " 次命中" +
      (crit ? "，其中 " + crit + " 次暴击" : "") +
      "。" +
      (plan.boss ? "本战含首领奖励。" : "每五战遭遇一次首领。")
    );
  }
  // Try only one change that was legal for this formation at the time.
  // No hypothetical purchases, free ranks or predicted future reward rolls.
  function alternative(row) {
    const { state: s, plan } = row;
    if (success(plan)) return null;
    const i = s.route,
      a = s.company;
    const trials = [];
    const test = (state, name, go, focus = "") => {
      const proposed = D.fight(state);
      const result = proposed.search || proposed.hunt;
      trials.push({
        name,
        go,
        focus,
        hp: result.hp,
        win: result.win,
        reserve: result.after ?? result.resolve,
        state,
        plan: proposed,
      });
    };
    // Use the actual validators on detached command state. A richer squad
    // after this trip cannot add a move to an earlier counterfactual.
    const arrange = (field, id, value, name) => {
      const state = { ...s, company: { ...a, active: a.active.slice(), trait: a.trait.slice() } };
      if (Q.choose({ s: state, town: true }, field, id, value))
        test(state, name, "camp", field === "formation" ? field : "member," + id);
    };
    for (const [formation, order] of Q.orders.entries())
      arrange("formation", formation, 0, "改用" + order.name + "阵");
    for (const id of plan.actors) {
      const other = (id + 3) % 6;
      arrange("active", other, 0, "让" + Q.party[other].name + "替下" + Q.party[id].name);
      const trait = 1 - a.trait[id];
      arrange("trait", id, trait, Q.party[id].name + "改用" + Q.party[id].traits[trait].split(" ")[0]);
    }
    if (plan.search) {
      for (const [choice, road] of R.roads.entries()) {
        const sites = s.relics.sites.slice();
        sites[i] = { ...sites[i] };
        const state = { ...s, relics: { sites } };
        const ways = sites[i].ways.slice();
        ways[R.segment(plan.search.at)] = choice;
        const here = { s: state, town: true, setRoute: () => false };
        if (R.configure(here, i, plan.search.level, ways)) test(state, "本段改走" + road.name, "reliquary");
      }
    }
    trials.sort((a, b) => a.hp - b.hp || b.reserve - a.reserve);
    const best = trials[0];
    return best && best.hp < result(plan).hp ? best : null;
  }
  function counsel(row, q = alternative(row)) {
    const { state: s, plan, dock } = row;
    const i = s.route;
    const pointer = (text, go = "camp", focus = "") => ({ text, go, focus });
    if (q) {
      const label = plan.search ? "灯火" : "士气";
      return pointer(
        "同场试算，" +
          q.name +
          (q.win
            ? "可取胜，余 " + q.reserve + " " + label + "。"
            : "可把目标余血从 " + result(plan).hp + " 降至 " + q.hp + "。"),
        q.go,
        q.focus,
      );
    }
    if (plan.hunt) {
      if (plan.hunt.win)
        return pointer(
          H.beasts[i].mark + "可用于培养" + H.beasts[i].name + "，让它跟随骑士进入 3D 秘境。",
          "quarry",
        );
      if (!plan.hunt.pact) {
        const pair = H.beasts[i].pair;
        const names = pair.map((id) => Q.party[id].name).join("和");
        const missing = pair.filter((id) => !plan.actors.includes(id));
        const ready = missing.filter((id) => Q.unlock[id % 3] <= s.party);
        const next = ready.find((id) => s.company.rank[id]) ?? ready[0] ?? missing[0];
        const member = Q.party[next];
        const need = Q.unlock[next % 3];
        if (s.party < need)
          return pointer(
            "训练小队到 " +
              need +
              " 级可启用" +
              Q.lanes[next % 3] +
              "。" +
              names +
              "搭档能克制" +
              plan.name +
              "。",
            "party",
          );
        if (!s.company.rank[next]) {
          const route = member.origin;
          const cost = Q.quote(s, "member", next).price[route];
          return pointer(
            "在" +
              jobs[route].name +
              "收集 " +
              cost +
              " " +
              Q.names[route] +
              "招募" +
              member.name +
              "。" +
              names +
              "搭档能克制目标。",
            "camp",
            "member," + next,
          );
        }
        return pointer(
          names + "一起出战可克制" + plan.name + "，提高伤害和破防力。",
          "camp",
          "member," + next,
        );
      }
      const trainee = plan.actors.find((id) => Q.quote(s, "member", id));
      if (trainee !== undefined)
        return pointer(
          "克制组合已生效。进阶" + Q.party[trainee].name + "能提升攻击和破防，增加士气。",
          "camp",
          "member," + trainee,
        );
      return pointer("克制组合已生效。可在悬赏栏查阅每档猎物的战力预估。", "quarry");
    }
    if (plan.search) {
      if (!plan.search.win) {
        const { after, at, level } = plan.search;
        const site = s.relics.sites[i];
        const early = site.ways.findIndex((choice, index) => choice !== 1 && index < R.segment(at));
        if (!after && early >= 0)
          return pointer(
            "下次第 " + (early + 1) + " 段试走守灯，可在到达" + R.steps[at] + "前保留更多灯火。",
            "reliquary",
          );
        if (level > 1)
          return pointer(
            "可调低到「" + R.titles[level - 1] + "」积攒锻造材料。更改难度将从门廊重来。",
            "reliquary",
          );
        if (s.party < 4)
          return pointer(
            "训练小队到 " +
              (s.party === 1 ? "2 级带上射手。" : "4 级带上后援。") +
              "增派队员可加快清场，减少灯火消耗。",
            "party",
          );
        const next = plan.actors.find((id) => Q.quote(s, "member", id));
        if (next !== undefined)
          return pointer(
            "进阶" + Q.party[next].name + "提升伤害。尽早击倒守卫可以减少灯火消耗。",
            "camp",
            "member," + next,
          );
        return pointer("根据守卫的生命和护甲调整路线。突进可提高伤害，守灯可抵御反扑。", "reliquary");
      }
      const relic = R.sites[i];
      if (s.relics.sites[i].tier >= 2)
        return pointer(
          relic.item + "可在" + relic.procs.join("和") + "之间切换。进入 3D 秘境前可调整。",
          "reliquary",
        );
      return pointer("用" + relic.gem + "锻造" + relic.item + "，可带入 3D 秘境。", "reliquary");
    }
    if (dock?.full || dock?.sealed)
      return pointer(
        dock.full ? "引桥货位已满，回城提货后可继续装载。" : "引桥已装好一单，回城即可提货。",
        "lockyard",
      );
    if (s.party === 1)
      return pointer(
        "回城训练小队到 2 级，" + Q.party[s.company.active[1]].name + "加入战斗，还能开启悬赏。",
        "party",
      );
    if (s.party < 4) return pointer("训练小队到 4 级可带上后援。哨兵营每级提升远征攻速 15%。", "party");
    if (dock && !dock.matching) {
      const name = jobs[W.shifts[dock.shift].routes[0]].name;
      return pointer("调往" + name + "可让本班引桥每战多装一份货。", "lockyard");
    }
    const pattern = Q.fitting(s.company);
    if (pattern?.share && (pattern.id === i || pattern.other === i))
      return pointer(
        "本场合织旗　" +
          Q.inscription(s.company) +
          "。" +
          jobs[i].name +
          "清场速度 +" +
          Q.attuned(s, i) * 2 +
          "%。",
        "camp",
        "banner," + pattern.id,
      );
    return pointer(
      (s.company.pennants[i] ? "" : "用" + Q.names[i] + "缝制") +
        Q.banners[i].name +
        "，携带后每阶为 3D 骑士提供" +
        Q.banners[i].passive +
        "。",
      "camp",
      "banner," + i,
    );
  }
  const mounted = new WeakMap();
  const command = {
    camp: "编队与战旗",
    party: "训练小队",
    quarry: "悬赏与战兽",
    reliquary: "遗迹寻宝",
    lockyard: "潮轮引桥",
  };
  function earnings(row, resource) {
    const { state, dock, spoils, glass, marks, shards } = row;
    const i = state.route;
    const cargo = [];
    if (spoils) cargo.push(Q.names[i] + " +" + spoils);
    if (glass) cargo.push("潮晶 +" + glass);
    if (marks) cargo.push(H.beasts[i].mark + " +" + marks);
    if (shards) cargo.push(R.sites[i].gem + " +" + shards);
    if (dock)
      cargo.push(
        W.shifts[dock.shift].name +
          "班" +
          (dock.full ? " · 已满" : dock.sealed ? " · 成单" : " +" + dock.load + " 装载"),
      );
    if (row.capped) cargo.push("仓库受限");
    const common = row.cargo
      .map((amount, i) => {
        if (!amount) return "";
        const stock = Frost.resources[i];
        return '<span title="' + stock + '">' + resource(i) + "<em>" + stock + "</em> +" + amount + "</span>";
      })
      .join("");
    return "<b>本战所得</b>" + common + cargo.map((name) => "<span>" + name + "</span>").join("");
  }
  function card(row, stats, town, active, original, option) {
    const { plan, state } = row;
    const decision = counsel(original, option);
    const trial = !!row.trial;
    const preview = option
      ? '<button type="button" class="re-plan" aria-pressed="' +
        trial +
        '">' +
        (trial ? "看原战" : "战术试演") +
        "</button>"
      : "";
    const insight = trial
      ? option.name +
        "，目标余血 " +
        result(original.plan).hp +
        " → " +
        option.hp +
        "。试演沿用当时的队伍和敌人。"
      : decision.text;
    const label = plan.hunt
      ? H.titles[plan.hunt.tier]
      : plan.search
        ? R.steps[plan.search.at]
        : plan.boss
          ? "首领"
          : "巡路";
    const report = trial
      ? success(plan)
        ? "试演成功"
        : "试演未胜"
      : success(plan)
        ? "击破"
        : plan.hunt
          ? plan.hunt.resolve
            ? "逃脱"
            : "失守"
          : "撤回";
    const go = decision.go;
    const action = go + (decision.focus ? ":" + decision.focus : "");
    const destination =
      decision.focus === "formation"
        ? "阵形与配合"
        : decision.focus.startsWith("banner,")
          ? "战旗工坊"
          : decision.focus.startsWith("member,")
            ? "查看" + Q.party[Number(decision.focus.slice(-1))].name
            : command[go];
    const link =
      town && go !== "party" && (active === state.route || go === "camp" || go === "lockyard")
        ? '<button class="re-jump" data-act="' + action + '">' + destination + "　›</button>"
        : "";
    const team = stats.team
      .map((m) => {
        const actor = Q.party[m.id];
        const qty = m.amount + " 伤害" + (m.absorbed ? "　破甲 " + m.absorbed : "");
        const captain = stats.team.length === 1;
        return (
          '<button type="button" class="re-score" data-strike="' +
          m.at +
          '" style="--actor:' +
          actor.color +
          '" title="跳到' +
          actor.name +
          '本战伤害最高的一击"' +
          (m.count ? "" : " disabled") +
          '><canvas width="231" height="202" data-crew="' +
          m.id +
          '" aria-hidden="true"></canvas><span>' +
          (captain ? actor.role + " · " : "") +
          actor.name +
          "<b>" +
          qty +
          '</b><i style="--amount:' +
          Math.min(100, (m.amount * 100) / plan.health) +
          '%"></i>' +
          (captain ? "<small>最高一击　" + m.best + "　›</small>" : "") +
          "</span></button>"
        );
      })
      .join("");
    return (
      '<div class="re-title"><span>' +
      label +
      " · " +
      plan.name +
      '</span><b class="' +
      (success(plan) ? "" : "re-lost") +
      '">' +
      report +
      "</b></div><p>" +
      reason(row, stats) +
      '</p><div class="re-tally" aria-label="队员伤害，选择可跳转最高一击">' +
      team +
      '</div><div class="re-coach"><p>' +
      insight +
      '</p><div class="re-action">' +
      preview +
      link +
      "</div></div>"
    );
  }
  function mount(world, root, feedback = 1, resource, collection = null) {
    const current = mounted.get(root);
    if (current && current.world === world) {
      current.notice.hidden = D.read(world).latest === current.latest;
      return;
    }
    const picks = collection?.picks || D.choices(world);
    if (!picks.length) {
      root.innerHTML =
        '<div class="supply-empty"><h3>等候第一场战斗</h3><p>本次载入后，小队完成一战就可逐击回看。' +
        (world.s.paused ? "小队正在休整，可在横版远征中继续。" : "可先去 3D 秘境，小队会继续远征。") +
        "</p></div>";
      return;
    }
    root.innerHTML =
      '<section class="reprise"><nav class="re-picks" aria-label="回看已结算的战斗">' +
      picks
        .map(
          ({ label, number }, j) =>
            '<button type="button" data-recap="' +
            j +
            '">' +
            label +
            " <span>第 " +
            number +
            " 战</span></button>",
        )
        .join("") +
      '<button type="button" class="re-new" hidden>查看新战斗</button></nav>' +
      '<div class="re-layout"><div class="re-stage"><canvas class="re-paint" width="1800" height="720" tabindex="0" role="button" title="点击或按空格播放，左右键逐击查看" aria-label="播放或暂停远征回放"></canvas>' +
      '<div class="re-controls"><button type="button" class="re-play">播放</button><button type="button" data-seek="-1" aria-label="上一个交锋" title="上一个交锋">‹</button>' +
      '<div class="re-track"><div class="re-hits" aria-hidden="true"></div>' +
      '<input type="range" min="0" max="10000" step="1" value="0" aria-label="战斗时间。左右键逐击查看，空格暂停" title="拖动或按左右键逐击查看"></div>' +
      '<button type="button" data-seek="1" aria-label="下一个交锋" title="下一个交锋">›</button><button type="button" class="re-speed" title="切换回放速度">0.5×</button>' +
      '<button type="button" class="re-lens" aria-pressed="false" aria-keyshortcuts="F2" title="F2　跟拍小队交锋">跟拍 <kbd>F2</kbd></button>' +
      '<button type="button" class="re-imprint" data-act="paint" aria-keyshortcuts="Shift+F" title="Shift + F　画下这一刻">作画 <kbd>⇧ F</kbd></button>' +
      '<button type="button" class="re-photo" data-act="partyPhoto" aria-keyshortcuts="F" title="F　保存当前回放画面">留影 <kbd>F</kbd></button></div>' +
      '<div class="re-now"></div></div><aside></aside></div><footer><span class="re-earn"></span><span class="re-note"></span></footer></section>';
    const find = (selector) => root.querySelector(selector);
    const controls = find(".reprise");
    const notice = find(".re-new");
    if (collection) {
      controls.classList.add("rb-reel");
      notice.hidden = false;
      notice.textContent = "返回结算";
    }
    const latest = D.read(world).latest;
    const player = { world, notice, latest, hold() { if (playing) stop(); } };
    mounted.set(root, player);
    const canvas = find(".re-paint"),
      slider = find(".re-track input"),
      play = find(".re-play"),
      lens = find(".re-lens"),
      rate = find(".re-speed");
    let index, original, option, row, stats, state, t, last, lastEvent;
    let playing = false,
      speed = 0.5,
      first = true,
      task = 0;
    const connected = () => controls.isConnected && mounted.get(root) === player;
    function draw(time) {
      t = Math.max(0, Math.min(1, time));
      state.tick = t;
      Expedition(canvas, state, false, null, feedback, row);
      const p = Math.round(t * 10000);
      slider.value = String(p);
      slider.style.setProperty("--elapsed", p / 100 + "%");
      const event = stats.events.filter((e) => e.tick <= t + 1e-8).at(-1);
      const label = event ? "第 " + event.turn + " 回合　" + event.name : "接敌";
      if (lastEvent !== event) {
        const detail = event ? event.detail : planText();
        find(".re-now").innerHTML =
          '<b style="color:' + (event?.hue || "#f5d099") + '">' + label + "</b><span>" + detail + "</span>";
        slider.setAttribute("aria-valuetext", label + " " + detail);
        lastEvent = event;
      }
      controls.dataset.moment = String(event?.at ?? -1);
    }
    function planText() {
      return row.plan.orders.name + " · " + row.plan.actors.map((i) => Q.party[i].name).join("  ");
    }
    function stop() {
      if (task) cancelAnimationFrame(task);
      task = 0;
      playing = false;
      play.textContent = t >= 1 ? "重播" : "播放";
      play.setAttribute("aria-pressed", "false");
      canvas.setAttribute("aria-pressed", "false");
    }
    function step(now) {
      task = 0;
      if (!connected() || !playing) return;
      draw(t + (Math.max(0, Math.min(100, now - last)) * speed) / (1000 * row.item.period));
      last = now;
      if (t >= 1) stop();
      else task = requestAnimationFrame(step);
    }
    function toggle() {
      if (playing) return stop();
      if (first || t >= 1) draw(0);
      first = false;
      playing = true;
      play.textContent = "暂停";
      play.setAttribute("aria-pressed", "true");
      canvas.setAttribute("aria-pressed", "true");
      last = performance.now();
      task = requestAnimationFrame(step);
    }
    function seek(time) {
      first = false;
      draw(time);
      stop();
    }
    function jump(target) {
      seek(clock.tick(target + 0.034));
    }
    function shift(direction) {
      const events = stats.events;
      const e =
        direction > 0
          ? events.find((h) => h.tick > t + 0.0001)
          : events
              .slice()
              .reverse()
              .find((h) => clock.tick(h.at + 0.034) < t - 0.0001);
      if (!e) return seek(direction > 0 ? 1 : 0);
      jump(e.at);
    }
    // Swap the sampled plan at the same normalized instant. The alternate
    // view does not have a receipt or dispatch path, even on a simulated win.
    function stage(trial) {
      row = trial
        ? { trial: true, state: option.state, plan: option.plan, item: { period: original.item.period } }
        : original;
      controls.dataset.trial = String(trial);
      state = { ...row.state };
      stats = score(row);
      controls.dataset.round = String(state.laps + 1);
      controls.dataset.route = String(state.route);
      controls.dataset.result = success(row.plan) ? "win" : "lost";
      controls.style.setProperty("--route", Q.colors[state.route]);
      find("aside").innerHTML = card(row, stats, world.town, Frost.route(world.s), original, option);
      for (const holder of controls.querySelectorAll("[data-crew]"))
        Expedition.member(holder, Number(holder.dataset.crew));
      find(".re-note").textContent = trial
        ? "与原战进度同步"
        : (row.item.away ? "离线 · " : "") +
          jobs[state.route].name +
          "　" +
          row.item.period.toFixed(2) +
          " 秒";
      find(".re-earn").innerHTML = trial
        ? "<b>战术试演</b><span>不改变编队和战果，不结算物资。</span>"
        : earnings(row, resource);
      find(".re-hits").innerHTML = stats.events
        .map((e) => '<i class="' + e.side + '" style="left:' + e.tick * 100 + "%;color:" + e.hue + '"></i>')
        .join("");
      lastEvent = null;
    }
    function select(j) {
      index = j;
      stop();
      controls.querySelectorAll("[data-recap]").forEach((b, n) => {
        b.setAttribute("aria-pressed", String(n === index));
        b.classList.toggle("active", n === index);
      });
      original = D.frame(picks[j].item, picks[j].offset);
      option = alternative(original);
      stage(false);
      jump(stats.defining.at);
      first = true;
      play.textContent = "从头播";
      // The guardian sheet is loaded only for relic routes.
      if (row.plan.search && !FrostSentries.request().complete) {
        FrostSentries.request().addEventListener(
          "load",
          () => {
            if (connected() && index === j) draw(t);
          },
          { once: true },
        );
      }
    }
    slider.oninput = () => seek(Number(slider.value) / 10000);
    canvas.onclick = toggle;
    controls.onkeydown = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
        e.preventDefault();
        e.stopPropagation();
        shift(e.code === "ArrowLeft" ? -1 : 1);
      } else if (
        (e.code === "Space" && (e.target === slider || e.target === canvas)) ||
        (e.code === "Enter" && e.target === canvas)
      ) {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) toggle();
      }
    };
    controls.onclick = (e) => {
      const button = e.target.closest("button");
      if (!button || button.disabled) return;
      if (button === notice) {
        stop();
        mounted.delete(root);
        if (collection) return collection.back(index);
        mount(world, root, feedback, resource);
      } else if (button.classList.contains("re-plan") && option) {
        stage(!row.trial);
        draw(t);
        find(".re-plan").focus({ preventScroll: true });
      } else if (button === lens) {
        // Reframe the recorded exchange, including an alternate tactic,
        // at precisely the selected moment. Keep the original clock.
        const follow = canvas.dataset.lens !== "follow";
        canvas.dataset.lens = follow ? "follow" : "wide";
        lens.setAttribute("aria-pressed", String(follow));
        lens.title = follow ? "F2　返回回放全景" : "F2　跟拍小队交锋";
        draw(t);
      } else if (button === play) toggle();
      else if (button === rate) {
        speed = speed === 0.5 ? 1 : speed === 1 ? 0.25 : 0.5;
        rate.textContent = speed + "×";
      } else if (button.dataset.recap !== undefined) select(+button.dataset.recap);
      else if (button.dataset.strike !== undefined) jump(+button.dataset.strike);
      else if (button.dataset.seek) shift(+button.dataset.seek);
    };
    select(collection?.start ?? 0);
  }
  function hold(canvas) {
    mounted.get(canvas.closest(".reprise")?.parentElement)?.hold();
  }
  return { score, reason, alternative, counsel, mount, hold };
})();
if (typeof module !== "undefined") module.exports = FrostReprise;
