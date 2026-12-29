"use strict";
// The post belongs to the town. A flight uses the same foreground time
// as a modal table, leaving production and the expedition in progress.
const FrostCourierUI = (() => {
  const R = FrostRoost,
    Fly = FrostAirmail,
    Art = FrostCourierArt,
    Log = FrostFlightLog;
  const { min, max } = Math;
  const text = (el, value) => {
    if (el && el.textContent !== String(value)) el.textContent = String(value);
  };
  const time = (t) => Math.max(0, t).toFixed(1) + " 秒";
  const on = (v) => ' aria-pressed="' + !!v + '"';
  const off = (v) => (v ? " disabled" : "");
  const star = (n) =>
    `<span class="cr-stars" aria-label="${n} 星"><b>${"★".repeat(n)}</b>${"☆".repeat(3 - n)}</span>`;
  const tiers = (r) => r.stars.reduce((a, b) => a + b, 0);
  function state() {
    return { zone: 0, hard: false, style: 0, turn: 0.81, zoom: 1, flying: false };
  }
  const tips = [
    "沿河谷上下穿环，扑倒拦路的黑帆鸦。",
    "矿桥下有连弩。看见金芒就迎着弩箭扑去。",
    "穿过海门的群鸦。扑中或挡箭后，可以更快再扑。",
  ];
  const birdInfo = [
    "靛羽白颊　·　巡港游隼",
    "栗翼金斑　·　叶脊肩甲",
    "灰翎铆钉　·　黑铁锋甲",
    "云白矛隼　·　海青鳞甲",
  ];
  const door = `<button class="cr-door" data-act="courier" title="信隼飞递 · 亲自穿环护信，赢取帆布 (Shift + P)">信隼飞递</button>`;
  const headline = (z, hard) => R.names[z] + (hard ? "　·　逆风" : "　·　顺风");
  function roost(s, u, hot) {
    const r = s.roost;
    const posts = R.names
      .map(
        (name, i) => `<button class="cr-post" data-act="flyZone:${i}" ${on(u.zone === i)}>
      <img alt="" data-plate="${i}" draggable="false">
      <span><kbd>${i + 1}</kbd><strong>${name}</strong><small>${Fly.routes[i].duration} 秒</small></span>
      <span class="cr-best"></span></button>`
      )
      .join("");
    const coats = R.birds
      .map((name, i) => `<button data-act="flyCoat:${i}" ${on(u.style === i)}><i></i>${name}</button>`)
      .join("");
    return `<div class="cr-desk">
    <div class="cr-portrait">
      <div class="cr-show">
       <span class="cr-kicker">霜港　／　隼舍</span>
       <div class="cr-name"></div>
       <canvas id="cr-portrait" width="520" height="480" aria-label="旋转信隼，滚轮缩放"></canvas>
       <button data-act="flyPose" title="切换栖止和展翅">展翅</button>
      </div>
      <nav class="cr-coats" aria-label="信隼羽装">${coats}</nav>
      <div class="cr-dress"><span></span><button data-act="flyWear">选用羽装</button></div>
      <button data-act="flyNest" title="建好一级猎旗台后，信隼在横梁上歇脚。" ${on(r.perch)}>猎旗台驻留</button>
    </div>
    <div class="cr-itinerary">
     <div class="cr-label">
      <nav aria-label="选择风向"><button data-act="flyWind:0" ${on(!u.hard)}>顺风</button><button data-act="flyWind:1" ${on(u.hard)}>逆风</button></nav>
      <span title="每集满 6 星，城中的猎旗台便多一枚金羽穗。">
        星章 <b>${tiers(r)}</b> / 18　<small class="cr-honor">金羽穗 ${Math.floor(tiers(r) / 6)} / 3</small>　帆布 <b class="cr-roll">${s.pennants.cloth}</b></span>
     </div>
     <nav class="cr-paths" aria-label="飞递航线">${posts}</nav>
     <div class="cr-papers"></div>
     <div class="cr-controls"><span><kbd>${hot(10)}</kbd><kbd>${hot(12)}</kbd> 升降　<kbd>${hot(0)}</kbd> 扑击</span><span>也可移动鼠标，左键扑击</span></div>
    </div>
    <div class="cr-tail"><button data-act="flyBack">‹ 返回</button><button data-act="flyPost">猎旗台</button>
     <span class="cr-pay"></span>
     <button class="primary mh-default" data-act="flyStart">放飞信隼　<kbd>Enter</kbd></button>
    </div>
   </div>`;
  }
  function bill(s, u) {
    const z = u.zone,
      r = s.roost,
      hard = u.hard,
      slot = R.id(z, hard);
    const a = Fly.create(z, hard),
      can = R.available(r, z, hard),
      grade = r.stars[slot];
    const lock = can ? "" : hard ? "先完成本线的顺风飞递。" : "先完成" + R.names[z - 1] + "的顺风飞递。";
    for (const [i, button] of u.panel.querySelectorAll(".cr-post").entries()) {
      button.setAttribute("aria-pressed", String(i === z));
      const n = r.stars[R.id(i, hard)],
        available = R.available(r, i, hard);
      button.querySelector(".cr-best").innerHTML = available
        ? (n ? "最高 " + r.score[R.id(i, hard)] : "未送达") + "　" + star(n)
        : '<i class="mh-lock"></i> 待解锁';
    }
    for (const [i, button] of u.panel.querySelectorAll(".cr-label button").entries())
      button.setAttribute("aria-pressed", String(i === Number(hard)));
    u.panel.querySelector(".cr-papers").innerHTML =
      `<p>${lock || tips[z]}<span>${hard ? "逆风飞行，航线翻转" : "金环藏有急件，回复 1 点体力"}</span></p>
     <div class="cr-goals">
       <span>${star(1)} 穿环 ${a.required}/${a.total}</span><span>${star(2)} ${a.silver} 环 · 2 封信</span>
       <span>${star(3)} ${a.gold} 环 · 3 封信 · 护卫 ${a.defend}</span>
     </div>`;
    const pay = u.panel.querySelector(".cr-pay");
    text(
      pay,
      can
        ? `送达得 ${R.payout(hard, 1)} 帆布，三星再加 1 份。${!grade && !hard ? "首胜解锁「" + R.birds[z + 1] + "」。" : "小队继续远征。"}`
        : lock
    );
    u.panel.querySelector('[data-act="flyStart"]').disabled = !can;
  }
  function coat(s, u) {
    const d = u.panel,
      i = u.style,
      r = s.roost;
    const selected = i === r.style,
      owned = R.owns(r, i);
    for (const [j, button] of d.querySelectorAll(".cr-coats button").entries()) {
      button.setAttribute("aria-pressed", String(i === j));
      button.classList.toggle("is-worn", j === r.style);
    }
    d.querySelector(".cr-name").innerHTML = `<strong>${R.birds[i]}</strong><small>${birdInfo[i]}</small>`;
    text(
      d.querySelector(".cr-dress span"),
      owned ? "信匣　" + FrostFlagstaff.styles.dye[s.flagstaff.dye] : "送达" + R.names[i - 1] + "解锁"
    );
    const button = d.querySelector('[data-act="flyWear"]');
    text(button, selected ? "已选用" : owned ? "选用羽装" : "未解锁");
    button.disabled = !owned || selected;
    const nest = d.querySelector('[data-act="flyNest"]');
    nest.disabled = !r.wins[0];
    const live = !!(r.perch && r.wins[0] && s.flagstaff.level);
    nest.setAttribute("aria-pressed", String(live));
    text(
      nest,
      !r.wins[0]
        ? "首航送达后，信隼可驻留"
        : (r.perch ? "✓ " : "") + "猎旗台驻留" + (s.flagstaff.level ? "" : " · 立旗后可见")
    );
    text(d.querySelector('[data-act="flyPose"]'), u.flying ? "栖止" : "展翅");
    u.art.draw();
  }
  const actions = (
    a,
    hot
  ) => `<span><kbd>${hot(10)}</kbd><kbd>${hot(12)}</kbd> 升降</span><span><kbd>${hot(0)}</kbd> / 左键 扑击</span>
     <span class="cr-tutor">${a.zone === 0 ? "青环累积分数，金环取急件并回体力。" : "金芒亮起时扑击，可以截鸦、挡箭。"}</span>
     <button data-act="flyPause">暂停　<kbd>Esc</kbd></button>`;
  function flight(u, a, hot) {
    return `<div class="cr-sky">
     <div class="cr-route">
        <strong>${headline(a.zone, a.hard)}</strong>
         <div class="cr-status">
           <span class="cr-life"></span>
           <span class="cr-hoops"></span>
           <span class="cr-gold"></span>
           <span class="cr-guard"></span>
         </div>
        <div class="cr-gauge"><i></i></div><time></time>
        <span class="cr-combo"></span><b class="cr-score">0</b>
     </div>
     <div class="cr-lane">
       <div class="cr-board">
         <canvas id="cr-air" tabindex="0" width="1600" height="720" aria-label="飞递航道，移动鼠标控制高度，左键扑击"></canvas>
         <div class="cr-toast" hidden></div>
       </div>
       <div class="cr-modal"></div>
     </div>
     <div class="cr-toolbelt">         <div class="cr-punch"><kbd>${hot(0)}</kbd> <span></span><i></i></div>
<div class="cr-bar">${actions(a, hot)}</div></div>
    </div>`;
  }
  function meters(u, a) {
    const b = a.bird,
      d = u.panel;
    const el = (cls) => d.querySelector(".cr-" + cls);
    const key = b.cool <= 0 && a.objects.some((o) => o.open && !o.done);
    text(el("score"), a.score.toLocaleString("zh-CN"));
    text(el("combo"), a.combo > 1 ? a.combo + " 连" : "");
    text(
      el("hoops"),
      (a.rings >= a.required ? "✓ 穿环 " : "穿环 ") +
        a.rings +
        " / " +
        (a.rings >= a.required ? a.total : a.required)
    );
    el("hoops").classList.toggle("complete", a.rings >= a.required);
    text(el("gold"), "急件 " + a.letters + "/3");
    text(el("guard"), "护卫 " + (a.crows + a.blocks) + "/" + a.defend);
    text(d.querySelector("time"), time(a.duration - a.time));
    const life = el("life");
    if (life.dataset.hp !== String(a.hp)) {
      life.innerHTML =
        "体力　" +
        Array.from({ length: a.maxHp }, (_, i) => `<i${i >= a.hp ? ' class="empty"' : ""}></i>`).join("");
      life.dataset.hp = String(a.hp);
      life.setAttribute("aria-label", "体力 " + a.hp + "/" + a.maxHp);
    }
    el("gauge").firstChild.style.transform = "scaleX(" + a.progress + ")";
    const hit = el("punch");
    hit.lastElementChild.style.transform = `scaleX(${1 - b.cool / Fly.cooldown})`;
    hit.classList.toggle("flash", key);
    text(
      hit.querySelector("span"),
      b.active ? "扑击中" : b.cool > 0 ? time(Math.ceil(10 * b.cool) / 10) : key ? "迎击" : "扑击"
    );
  }
  function result(u) {
    const a = u.run,
      win = a.end === "win",
      p = u.paid,
      z = a.zone;
    const tried = a.crows + a.blocks;
    const head = win
      ? p.first
        ? "首航送达"
        : p.record
          ? "刷新纪录"
          : "信件送达"
      : a.reason === "short"
        ? "错过了信标"
        : "信隼力竭";
    const earned = p.style
      ? "解锁羽装「" + R.birds[p.style] + "」"
      : win
        ? "最高分　" + Math.max(p.prior, a.score)
        : "本次未领取帆布";
    const next = win && !a.hard && z < 2;
    const why =
      a.reason === "short"
        ? `还需 ${a.required - a.rings} 环。贴近环心，分数更高。`
        : a.reason === "hurt"
          ? "金环可以疗伤。也可以从遇袭前练习迎击。"
          : a.stars === 1
            ? `二星需 ${a.silver} 环、2 封急件。`
            : a.stars === 2
              ? `三星需 ${a.gold} 环、3 封急件和 ${a.defend} 次护卫。`
              : "已集齐这条航线的三星。";
    return `<div class="cr-result">
      <div class="cr-award">
       <h2>${head}</h2>${star(a.stars)}
       <p>${earned}</p>
       <strong>${win ? "帆布 +" + p.cloth + (p.cloth < p.wanted ? " · 已满" : "") : "穿环 " + a.rings + "/" + a.total}</strong>
      </div>
      <div class="cr-dossier">
       <h3>${R.names[z]}　<em>${a.score.toLocaleString("zh-CN")} 分</em></h3>
       <p>风环 <b>${a.rings}/${a.total}</b>　急件 <b>${a.letters}/3</b>　最长连击 <b>${a.best}</b></p>
       <p>击退 <b>${a.crows}</b>　挡箭 <b>${a.blocks}</b>　护卫 <b>${tried}</b> 次</p>
       <p>${why}</p>
      </div>
      <div class="cr-row">
       <button data-act="flyDesk">返回隼舍</button><button data-act="flyReview">回看与练习</button>
       <button class="${!next ? "primary" : ""}" data-act="flyStart">再飞一次</button>
       ${next ? `<button class="primary" data-act="flyNext">前往${R.names[z + 1]} ›</button>` : p.style ? '<button data-act="flyUse">换上新羽装</button>' : ""}
      </div>
    </div>`;
  }
  const doze = (u, drill) => `<div class="cr-doze"><h2>${drill ? "暂停练习" : "停在风里"}</h2>
  <p>${tips[u.zone]}</p><p>${drill ? "练习不发放帆布，保留原局成绩。" : "飞递暂停，远征小队按原计划行动。"}</p>
  <div class="cr-row"><button data-act="${drill ? "flyReview" : "flyDesk"}">${drill ? "退出练习" : "放弃本次"}</button><button class="primary" data-act="flyResume">继续飞行　<kbd>Esc</kbd></button></div></div>`;
  function seekbar(u) {
    return `<button data-act="flyFinish" title="返回本次结果">‹ 战果</button>
   <button class="cr-rate" data-act="flyRate" title="切换回放速度">${u.rate}×</button>
   <button data-act="flyToggle" title="空格播放或暂停回看">播放</button>
   <div class="cr-shuttle"><div>${u.log.cues.map(({ type, time }) => `<i data-event="${type}" style="left:${(time / u.log.length) * 100}%"></i>`).join("")}</div>
   <input aria-label="飞递回看时间" type="range" value="0" min="0" max="${Math.round(1000 * u.log.length)}" step="1"></div>
   <button data-act="flyMiss" title="定位到下一次漏环或受击前，若无则定位急件或拦截。">下一处</button>
   <button class="primary" data-act="flyDrill" title="从回看时刻接手练习，保持本次记录。">从这里练</button>`;
  }
  function reset(u) {
    u.keyset = new Set();
    u.strike = false;
    u.aim = null;
  }
  function seek(u, at, scrub = false) {
    const point = min(u.log.length, max(0, at));
    u.cursor = point;
    u.read = Log.seek(u.log, point, u.read);
    const a = u.read.a;
    const input = u.bar.querySelector("input");
    input.value = String(Math.round(point * 1000));
    u.bar.querySelector('[data-act="flyDrill"]').disabled = !!a.end;
    if (point >= u.log.length || scrub) u.play = false;
    text(u.bar.querySelector('[data-act="flyToggle"]'), u.play ? "暂停" : "播放");
    text(u.toast, "回看　" + time(point) + " / " + time(u.log.length));
    meters(u, a);
    u.art.draw(a, scrub ? [] : a.events);
  }
  function stage(u, mode) {
    const a = u.run,
      d = u.panel;
    u.mode = mode;
    reset(u);
    d.classList.toggle("is-review", mode === "review");
    const play = mode === "fly" || mode === "practice";
    const overlay = d.querySelector(".cr-modal");
    overlay.innerHTML = "";
    u.toast = d.querySelector(".cr-toast");
    u.toast.hidden = true;
    u.bar.innerHTML = actions(a, u.api.hot);
    u.bar.inert = !play && mode !== "review";
    if (!play) u.api.hush();
    if (mode === "review") {
      u.play = false;
      u.bar.innerHTML = seekbar(u);
      u.toast.hidden = false;
      u.bar.querySelector("input").oninput = (e) => seek(u, +e.target.value / 1000, true);
      seek(u, u.cursor, true);
    } else if (mode === "end") {
      const misses = u.log.cues.find((x) => x.type === "hurt" || x.type === "miss");
      u.read = null;
      u.cursor = misses ? max(0, misses.time - 1.45) : 0;
      meters(u, a);
      u.art.draw(a);
      overlay.innerHTML = result(u);
    } else if (mode === "pause" || mode === "rest") {
      overlay.innerHTML = doze(u, mode === "rest");
    } else if (mode === "practice") {
      text(u.bar.querySelector(".cr-tutor"), "练习 · 不发帆布，Esc 暂停或退出");
      u.toast.hidden = false;
      text(u.toast, "练习");
      u.art.draw(u.drill);
      meters(u, u.drill);
    }
    if (play) {
      u.wait = mode === "practice" ? 1.22 : 0.81;
      u.warm = true;
      u.board.focus({ preventScroll: true });
    } else {
      (mode === "review"
        ? u.bar.querySelector('[data-act="flyToggle"]')
        : overlay.querySelector("button.primary")
      )?.focus({ preventScroll: true });
    }
  }
  function blur(u) {
    reset(u);
    if (u.mode === "fly") stage(u, "pause");
    else if (u.mode === "practice") stage(u, "rest");
    else if (u.mode === "review") {
      u.play = false;
      text(u.bar.querySelector('[data-act="flyToggle"]'), "播放");
    }
  }
  function leave(u) {
    u.api?.hush();
    reset(u);
    for (const k of [
      "panel",
      "board",
      "art",
      "bar",
      "toast",
      "api",
      "run",
      "paid",
      "log",
      "read",
      "drill",
      "img",
      "mode",
    ])
      u[k] = null;
  }
  function desk(u) {
    const { g, title, view, hot } = u.api;
    u.api.hush();
    reset(u);
    u.mode = "desk";
    u.drill = u.read = u.log = u.paid = u.run = u.board = u.bar = u.toast = null;
    title("信隼飞递", roost(g.s, u, hot), true);
    u.panel = document.querySelector(".cr-desk");
    Art.pictures(u.panel);
    u.art = Art.preview(view, u.panel.querySelector("canvas"), g.s, u);
    bill(g.s, u);
    coat(g.s, u);
    const next =
      u.panel.querySelector('[data-act="flyStart"]:enabled') || u.panel.querySelector(".cr-post");
    next.focus({ preventScroll: true });
  }
  function open(u, api) {
    leave(u);
    u.api = api;
    u.style = api.g.s.roost.style;
    u.flying = false;
    u.zoom = 1;
    u.turn = 0.81;
    if (!R.available(api.g.s.roost, u.zone, u.hard)) {
      u.zone = 0;
      u.hard = false;
    }
    desk(u);
  }
  function start(u) {
    const { g, title, hot } = u.api;
    const a = R.launch(g, u.zone, u.hard);
    if (!a) return;
    u.run = a;
    u.log = Log.start(a);
    u.paid = u.read = u.drill = null;
    u.rate = 0.5;
    u.mode = "wait";
    reset(u);
    u.img = Art.plate(u.zone);
    title("信隼飞递", flight(u, a, hot), true, false);
    u.panel = document.querySelector(".cr-sky");
    u.board = u.panel.querySelector("canvas");
    u.bar = u.panel.querySelector(".cr-bar");
    u.panel.querySelector(".cr-modal").innerHTML = `<p>正为${R.names[u.zone]}备信…</p>`;
    u.bar.inert = true;
    meters(u, a);
    const move = (e) => {
      if (u.mode !== "fly" && u.mode !== "practice") return;
      const b = u.board.getBoundingClientRect();
      if (b.height > 1) u.aim = ((e.clientY - b.top) * 720) / b.height;
    };
    u.board.onpointermove = move;
    u.board.onpointerdown = (e) => {
      if (e.button !== 0 || (u.mode !== "fly" && u.mode !== "practice")) return;
      e.preventDefault();
      move(e);
      u.strike = true;
    };
    u.board.onpointerleave = () => (u.aim = null);
    u.board.oncontextmenu = (e) => e.preventDefault();
  }
  function refresh(u, dt) {
    if (!u.api) return;
    const { g, view } = u.api;
    if (u.mode === "desk") {
      u.art.tick(dt);
      text(u.panel.querySelector(".cr-roll"), g.s.pennants.cloth);
      return;
    }
    if (u.mode === "wait") {
      if (!u.img.complete) return;
      if (!u.img.naturalWidth) {
        u.mode = "error";
        u.panel.querySelector(".cr-modal").innerHTML =
          '<div class="cr-doze"><h2>航图未能载入</h2><button data-act="flyDesk">返回隼舍</button><button data-act="flyStart">重试</button></div>';
        return;
      }
      u.art = Art.sky(view, u.board, g.s, u, u.run, u.img);
      stage(u, "fly");
      return;
    }
    if (u.mode === "review" && u.play) seek(u, u.cursor + dt * u.rate);
    const drill = u.mode === "practice";
    if (!drill && u.mode !== "fly") return;
    const a = drill ? u.drill : u.run;
    if (u.wait > 0) {
      u.wait -= dt;
      u.toast.hidden = false;
      text(u.toast, (drill ? "接手练习　" : "准备放飞　") + Math.ceil(max(0, u.wait) * 2));
      return;
    }
    if (u.warm) {
      u.warm = false;
      u.toast.hidden = !drill;
      if (drill) text(u.toast, "练习中");
    }
    const axis =
      Number(u.keyset.has("KeyS") || u.keyset.has("ArrowDown")) -
      Number(u.keyset.has("KeyW") || u.keyset.has("ArrowUp"));
    const input = { axis, aim: axis ? null : u.aim, strike: u.strike };
    if (dt > 0) u.strike = false;
    if (drill) Fly.step(a, dt, input);
    else Log.record(u.log, a, dt, input);
    const events = a.events.splice(0);
    meters(u, a);
    u.art.draw(a, events);
    if (a.end) {
      if (drill) {
        u.drill = null;
        stage(u, "review");
        return;
      }
      u.paid = R.settle(g, a);
      if (!u.paid) {
        desk(u);
        return;
      }
      stage(u, "end");
      if (a.end === "win") u.api.save();
    }
    for (const e of events) u.api.sound(e);
  }
  function act(u, cmd, n) {
    if (!u.api) return;
    const { g, save, back, show } = u.api,
      s = g.s;
    const mode = u.mode;
    if (mode === "desk") {
      if (cmd === "flyBack") return back();
      if (cmd === "flyPost") return show("flagstaff");
      if (cmd === "flyStart") return start(u);
      if (cmd === "flyZone" && R.names[n]) u.zone = n;
      if (cmd === "flyWind" && (n === 0 || n === 1)) u.hard = !!n;
      if (cmd === "flyCoat" && R.birds[n]) u.style = n;
      if (cmd === "flyWear" && R.dress(s, u.style)) save();
      if (cmd === "flyNest" && s.roost.wins[0] && R.dress(s, s.roost.style, !s.roost.perch)) save();
      if (cmd === "flyPose") {
        u.flying = !u.flying;
        u.zoom = 1;
        u.turn = u.flying ? 0.36 : 0.81;
      }
      if (cmd === "flyZone" || cmd === "flyWind") bill(s, u);
      else coat(s, u);
      return;
    }
    if (cmd === "flyDesk" && ["pause", "end", "error", "wait"].includes(mode)) {
      u.style = s.roost.style;
      return desk(u);
    }
    if (cmd === "flyStart" && ["end", "error"].includes(mode)) return start(u);
    if (cmd === "flyNext" && mode === "end" && u.run.end === "win" && u.zone < 2 && !u.hard) {
      u.zone++;
      u.style = s.roost.style;
      return desk(u);
    }
    if (cmd === "flyUse" && mode === "end" && u.paid?.style && R.dress(s, u.paid.style)) {
      u.style = u.paid.style;
      save();
      return desk(u);
    }
    if (cmd === "flyPause") return blur(u);
    if (cmd === "flyResume" && (mode === "pause" || mode === "rest"))
      return stage(u, mode === "rest" ? "practice" : "fly");
    if (cmd === "flyReview" && (mode === "end" || mode === "rest")) return stage(u, "review");
    if (mode !== "review") return;
    if (cmd === "flyFinish") return stage(u, "end");
    if (cmd === "flyToggle") {
      if (u.cursor >= u.log.length) seek(u, 0, true);
      u.play = !u.play;
      text(u.bar.querySelector('[data-act="flyToggle"]'), u.play ? "暂停" : "播放");
    }
    if (cmd === "flyRate") {
      u.rate = u.rate === 0.5 ? 1 : u.rate === 1 ? 2 : 0.5;
      text(u.bar.querySelector(".cr-rate"), u.rate + "×");
    }
    if (cmd === "flyNudge") seek(u, u.cursor + n, true);
    if (cmd === "flyMiss") seek(u, Log.jump(u.log, u.cursor, 1), true);
    if (cmd === "flyDrill" && u.read && !u.read.a.end) {
      u.drill = structuredClone(u.read.a);
      u.drill.events.length = 0;
      return stage(u, "practice");
    }
  }
  const quit = {
    desk: "flyBack",
    fly: "flyPause",
    practice: "flyPause",
    pause: "flyResume",
    rest: "flyResume",
    end: "flyDesk",
    wait: "flyDesk",
    error: "flyDesk",
    review: "flyFinish",
  };
  function key(u, e, k, down) {
    if (!u.api || e.altKey || e.metaKey || e.ctrlKey || e.code === "F11") return false;
    const mode = u.mode,
      code = e.code;
    if (!down) {
      u.keyset.delete(k);
      return true;
    }
    if (code === "Tab") return true;
    let command;
    if (code === "Escape") command = quit[mode];
    else if (mode === "fly" || mode === "practice") {
      if (["KeyW", "KeyS", "ArrowUp", "ArrowDown"].includes(k)) {
        u.aim = null;
        u.keyset.add(k);
      }
      if (k === "KeyJ" && !e.repeat) u.strike = true;
      if (code === "Space" && k === "Space") command = "flyPause";
    } else if (mode === "review") {
      if (code === "Space") command = "flyToggle";
      if (code === "ArrowLeft" || code === "ArrowRight") {
        e.preventDefault();
        act(u, "flyNudge", code === "ArrowRight" ? 0.2 : -0.2);
        return true;
      }
    } else if (mode === "desk") {
      if (/^Digit[123]$/.test(code)) {
        e.preventDefault();
        if (!e.repeat) act(u, "flyZone", Number(code.slice(5)) - 1);
        return true;
      }
      if (code === "ArrowUp" || code === "ArrowDown") {
        e.preventDefault();
        if (!e.repeat) act(u, "flyZone", (u.zone + (code === "ArrowUp" ? 2 : 1)) % 3);
        return true;
      }
      if (code === "Enter" && e.target?.tagName !== "BUTTON") command = "flyStart";
    }
    if (command) {
      e.preventDefault();
      if (!e.repeat) act(u, command, 0);
    }
    return true;
  }
  return { state, door, open, refresh, act, leave, blur, key };
})();
