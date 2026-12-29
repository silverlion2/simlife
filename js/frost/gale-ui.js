"use strict";
// A trip to the cape is independent of the three hunt victories. The
// selection below only remembers this session's book and its skill ids.
const FrostGaleUI = (() => {
  const G = FrostGale,
    M = FrostMoot;
  const { art, tint, pin, badge, joint, flag, keycap, lock, on, num } = FrostMootUI;
  const max = G.tiers.length;
  const verbs = ["ram", "vortex", "bolt", "tail", "breach"];
  const lessons = [
    "看见两道冲锋线，在自己和它之间插旗。迎着撞击架反也能截住它。",
    "吸力会把你拉向圆心。往蓝圈里掷旗，落地后再按一次收旗，打断漩涡。",
    "翼根铜钩锁定一条雷线。放电时疾步穿过雷线，或面向铜钩架反。",
    "鳐尾会在一圈内甩过身边。早点退出金圈，或者转向扫来的尾巴架挡。",
    "巨鳐抬高身体后压向你的旧位置。跑出红圈，再回身反击。",
  ];
  const tides = [
    "以旗破甲，绕到侧后攻击。",
    "换阶段涌来一道潮墙。走青道，或在自己和浪头之间插旗反击。",
    "潮墙会再折返一次。留意第二道青色水路，也可以留旗破回潮。",
  ];
  const chapter = [
    "城墙上的旧帆缺了一块。守夜人说，那一夜天上没有月亮，只有一双翅膀。",
    "三地的旗缨上有同一种盐霜。海岬下的大潮刚退，岸边留下了两道翼痕。",
    "鱼叉上刻着失踪船队的徽记。眼前的巨鳐背着半座船坞，随风而动。",
  ];
  function init(g, u) {
    const s = g.s;
    if (!u.cape) {
      const available = M.arts.filter((a) => M.has(s, a.id));
      const picks = available
        .sort((a, b) => Number(b.school === u.standard) - Number(a.school === u.standard))
        .slice(0, G.slots(s))
        .map((a) => a.id);
      u.cape = { rank: 1, picks, study: false, move: 0 };
    }
    const v = u.cape;
    // A new victory may have filled in an empty page since the last visit.
    v.picks = v.picks.filter((id) => M.has(s, id)).slice(0, G.slots(s));
    for (const a of M.arts)
      if (v.picks.length < 2 && M.has(s, a.id) && !v.picks.includes(a.id)) v.picks.push(a.id);
    if (!G.available(s, v.rank)) v.rank = 1;
    v.study = !G.unlocked(s);
  }
  const clock = (ms) => (ms ? (ms / 1000).toFixed(2) + " 秒" : "—");
  function outfit(g, u) {
    const s = g.s,
      v = u.cape,
      plan = { standard: u.standard, learned: v.picks };
    const hues = M.standards
      .map(
        (f, i) => `<button data-act="glFlag:${i}" ${on(i === u.standard)} ${tint(i)}>
      ${art(i)}<span>${f.name}旗</span>${keycap(i + 1)}
   </button>`
      )
      .join("");
    const parts = M.arts
      .map((a) => {
        const learned = M.has(s, a.id);
        return `<button data-act="glArt:${a.id}" ${on(v.picks.includes(a.id))} ${lock(!learned)}
       ${tint(a.school)} data-glance="${a.id}" title="${learned ? a.info : "在三地会猎中带回" + a.name}">
       ${art(a.id + 4)}<span>${a.name}<small>${learned ? a.when : "未收录"}</small></span></button>`;
      })
      .join("");
    const order = v.picks.map((i) => pin(M.arts[i].school, M.arts[i].name)).join("　·　");
    const links = M.resonance(plan);
    const preview = links.map(joint).join("") || "战旗和猎技中两枚同色或三色齐全，即可共鸣。";
    const top = G.slots(s),
      q = u.standard;
    const page = G.knitted(s, q) ? G.laces[q].info : M.standards[q].hint;
    return `<div class="gl-pack">
       <div class="gl-colors" role="group" aria-label="选择战旗">${hues}</div>
       <div class="gl-stitch"><span>${page}</span>
       ${s.gale.colors & (1 << q) ? `<button data-act="glLace" ${on(G.knitted(s, q))}>风纹 · ${G.knitted(s, q) ? G.laces[q].name : "未启用"}</button>` : ""}</div>
       <div class="gl-slot"><b>猎技　${v.picks.length}/${top}</b><span>${order}</span><span>${badge(plan)}</span></div>
       <div class="gl-gems" role="group" aria-label="选择已收录猎技">${parts}</div>
       <div class="gl-note" role="status">${preview}</div>
     </div>`;
  }
  function watch(s, u, hot) {
    const v = u.cape;
    const list = verbs
      .map(
        (name, i) =>
          `<button data-act="glWatch:${i}" ${on(v.move === i)}>${G.moves[name].name}${i < 3 ? " ✦" : ""}</button>`
      )
      .join("");
    const tip = G.unlocked(s)
      ? "三种带星号的招式都能破甲。每种首次破解多得一枚猎印。"
      : "三座猎场各获胜一次，即可出战。";
    const places = Frost.zones
      .slice(0, 3)
      .map(
        (a, i) => `<button data-act="glHunt:${i}" ${lock(i > 0 && !s.wins[i - 1])}>
     ${flag(3, s.moot.wins[i])} ${a.name} ${s.moot.wins[i] ? "✓" : "›"}</button>`
      )
      .join("");
    return `<div class="gl-lesson">
      <div class="gl-notes">${list}</div>
      <div class="gl-help" role="status"><b>${G.moves[verbs[v.move]].name}</b><p>${lessons[v.move]}</p></div>
      <small>正面铜甲减伤 35%，从侧后攻击可绕开。看清朝向后再出手。</small>
      <div class="gl-keys"><button data-act="glReplay">再看一次　↻</button><span>掷 / 收 ${keycap(hot(9))}　架挡 ${keycap(hot(6))}　疾步 ${keycap(hot(4))}</span></div>
      <div class="gl-history"><p>${tip}</p><div>${places}</div></div>
    </div>`;
  }
  function panel(g, u, hot) {
    const s = g.s,
      t = s.gale,
      v = u.cape,
      i = v.rank - 1;
    const access = G.unlocked(s),
      q = u.standard,
      entry = G.can(g, v.rank, q, v.picks);
    const steps = G.tiers
      .map(
        (d, j) =>
          `<button data-act="glRank:${j + 1}" title="${!j ? "三地会猎各赢一次" : G.tiers[j - 1].name + "难度获胜后开放"}" ${on(j === i)} ${lock(j && !G.available(s, j + 1))}>${j + 1} 阶 · ${d.name}</button>`
      )
      .join("");
    const trace = t.wins[i]
      ? "胜 " + t.wins[i] + "　最快 " + clock(t.fast[i]) + "　最多破 " + t.best[i] + "/3"
      : t.colors & (1 << q)
        ? "风纹已得"
        : "获胜解锁 " + G.laces[q].name + " 风纹";
    const caption = !access
      ? "三地 " + s.moot.wins.filter(Boolean).length + " / 3"
      : v.picks.length < 2
        ? "请选至少两枚猎技"
        : v.study
          ? "选择战旗 ›"
          : "迎战巨鳐　" + keycap("Enter") + "　›";
    const help = !access
      ? "三地会猎各胜一回即可迎战。"
      : v.study
        ? "点击上方招式观看动作。"
        : "至少选两招，选满后再选将换下第一招。";
    return `<div class="gl-tier" role="group" aria-label="海岬难度">${steps}</div>
     <div class="gl-tabs"><button data-act="glTab:0" ${on(!v.study)} ${lock(!access)}>搭配猎技</button>
      <button data-act="glTab:1" ${on(v.study)}>观察招式</button><span>${trace}</span></div>
     ${v.study ? watch(s, u, hot) : outfit(g, u)}
     <div class="gl-depart"><button data-act="glBack">‹ 会猎</button>
     <small>${help}</small>
     <button class="mh-go mh-default" data-act="${v.study ? "glReady" : "glStart"}"${lock(v.study ? !access : !entry)}>${caption}</button></div>`;
  }
  function hints(root) {
    const note = root.querySelector(".gl-note");
    if (!note) return;
    const original = note.innerHTML;
    const write = (el) => {
      const b = el?.closest?.("[data-glance]");
      if (!b) return (note.innerHTML = original);
      const a = M.arts[Number(b.dataset.glance)];
      note.innerHTML = pin(a.school, a.name) + "　" + a.info + (b.disabled ? "　未收录" : "");
    };
    const block = root.querySelector(".gl-gems");
    block.onpointerover = (event) => write(event.target);
    block.onpointerleave = () => write(document.activeElement);
    block.onfocusin = (event) => write(event.target);
    block.onfocusout = (event) => write(event.relatedTarget);
  }
  const subject = (v) => ({
    x: 0,
    z: 0,
    angle: 0,
    kind: 2,
    gale: true,
    phase: v.rank - 1,
    motion: "idle",
    beat: "wind",
    u: 0,
    side: 1,
    hp: G.tiers[v.rank - 1].hp,
    max: G.tiers[v.rank - 1].hp,
    walk: 0,
    flash: 0,
    swing: 0,
    stun: 0,
  });
  const description = (s, v) =>
    G.unlocked(s)
      ? v.rank > 1
        ? tides[v.rank - 1]
        : chapter[2]
      : chapter[s.moot.wins.filter(Boolean).length ? 1 : 0];
  function replay(view, v) {
    const motion = verbs[v.move],
      spec = G.moves[motion];
    const wind = spec.wind * G.tiers[v.rank - 1].wind;
    const total = wind + spec.strike + spec.recover;
    view.inspection?.replay((t) => {
      const at = t * total;
      const beat = at < wind ? "wind" : at < wind + spec.strike ? "strike" : "recover";
      const u =
        beat === "wind"
          ? at / wind
          : beat === "strike"
            ? (at - wind) / spec.strike
            : (at - wind - spec.strike) / spec.recover;
      return {
        ...subject(v),
        motion,
        beat,
        u,
        exhibit: motion === "tail" ? (beat === "strike" ? u * 2 * Math.PI : 0) : 0,
      };
    }, total);
  }
  // Tilt and drag the outer turntable independently of the animal's spin.
  function model(e, view) {
    const root = new Art.T.Group(),
      actor = FrostDevourer.actor(e, view, true);
    root.add(actor);
    root.userData.pose = (sample, t) =>
      actor.userData.pose({ ...e, ...sample, angle: sample.exhibit || 0 }, t);
    return root;
  }
  function page(g, u, view, { title, hot, detailTools }) {
    const s = g.s,
      v = u.cape;
    title(
      G.title,
      `<section class="display-case gl-desk">
     <article class="showpiece">
       ${detailTools.replace("保存装备原图", "保存巨鳐原图")}
       <div class="gl-name"><b>${G.boss}</b><span>生命　${G.tiers[v.rank - 1].hp}</span></div>
       <canvas id="mannequin" width="690" height="755" tabindex="0" aria-label="吞帆鳐模型，拖动旋转，滚轮缩放"></canvas>
       <div class="gl-story">${description(s, v)}</div>
     </article>
     <section class="gl-right">${panel(g, u, hot)}</section>
   </section>`,
      true
    );
    const box = document.getElementById("mannequin");
    hints(document.querySelector(".gl-right"));
    view.preview(box, { foe: subject(v) }, undefined, undefined, -0.415);
    if (v.study) replay(view, v);
    else view.inspection?.study(subject(v));
  }
  function act(g, u, view, cmd, n, { show, hot, save, changeScene }) {
    if (!g.town || g.result || !u.cape) return;
    const s = g.s,
      v = u.cape;
    let focus = cmd + (Number.isInteger(n) ? ":" + n : "");
    const available = G.unlocked(s);
    if (cmd === "glBack") return show("moot");
    if (cmd === "glHunt" && Number.isInteger(n) && n >= 0 && n < 3 && g.accessible(n, 1)) {
      u.z = n;
      u.rank = 1;
      u.hard = false;
      return show("moot");
    }
    if (cmd === "glStart") {
      if (v.study || !g.enterGale(v.rank, u.standard, v.picks)) return;
      return changeScene();
    }
    if (cmd === "glReplay") return replay(view, v);
    if (cmd === "glRank" && G.available(s, n)) v.rank = n;
    else if (cmd === "glTab" && ((available && n === 0) || n === 1)) v.study = n === 1;
    else if (cmd === "glReady" && available) {
      v.study = false;
      focus = "glStart";
    } else if (cmd === "glWatch" && v.study && verbs[n]) v.move = n;
    else if (cmd === "glFlag" && available && M.standards[n]) {
      u.standard = n;
      focus = "glStart";
    } else if (cmd === "glLace" && G.toggle(g, u.standard)) save();
    else if (cmd === "glArt" && available && !v.study && M.has(s, n)) {
      if (v.picks.includes(n)) v.picks = v.picks.filter((id) => id !== n);
      else {
        if (v.picks.length === G.slots(s)) v.picks.shift();
        v.picks.push(n);
      }
    } else return;
    const root = document.querySelector(".gl-right");
    root.innerHTML = panel(g, u, hot);
    hints(root);
    document.querySelector(".gl-name span").textContent = "生命　" + G.tiers[v.rank - 1].hp;
    document.querySelector(".gl-story").textContent = description(s, v);
    if (v.study) replay(view, v);
    else if (cmd === "glTab" || cmd === "glRank" || cmd === "glReady") view.inspection?.study(subject(v));
    (
      root.querySelector('[data-act="' + focus + '"]:enabled') || root.querySelector("button:enabled")
    )?.focus({ preventScroll: true });
  }
  function key(u, e, act) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return false;
    const k = e.code,
      v = u.cape;
    let event = "";
    if (/^Digit[123]$/.test(k)) event = (v.study ? "glWatch:" : "glFlag:") + (Number(k[5]) - 1);
    else if (k === "Escape") event = "glBack";
    else if (v.study && k === "KeyR") event = "glReplay";
    else if (v.study && /^Digit[45]$/.test(k)) event = "glWatch:" + (Number(k[5]) - 1);
    if (!event) return false;
    e.preventDefault();
    if (!e.repeat) act(event);
    return true;
  }
  function status(g) {
    const r = g.gale,
      e = r.owner,
      a = r.action;
    const intro = g.intro > 0;
    const sector = "第 " + (r.phase + 1) + " 段";
    const info = intro
      ? G.title + " · " + r.t.name
      : r.tide
        ? sector + "　" + (r.tide.repeat ? "回潮" : "横海潮") + " · 劈浪 " + r.splits
        : e.motion === "break"
          ? "破甲　" + e.cool.toFixed(1) + " 秒"
          : a && a.beat < 2
            ? sector + "　" + a.meta.name + " · " + (a.beat === 0 ? "蓄势" : "出招")
            : sector + "　" + (G.plated(e, g.h) ? "正面铜甲 −35%" : "侧后 · 无甲");
    return { region: G.boss, info };
  }
  function field(g, { title, hot }) {
    const m = g.moot,
      r = g.gale,
      q = m.standard;
    const cues = G.clasps
      .map(
        (v, i) => `<li class="${r.action?.meta.clasp === i ? "mh-now" : ""}">
      ${flag(3, m.score[i])}<b>${v}　·　${G.moves[verbs[i]].name}</b><span>${lessons[i]}</span></li>`
      )
      .join("");
    const load = m.learned
      .map((id) => M.arts[id])
      .map(
        (a) =>
          `<div class="mh-skill" ${tint(a.school)}>${art(a.id + 4)}<div>${pin(a.school, a.name)} · ${a.when}<small>${a.info}</small></div></div>`
      )
      .join("");
    title(
      G.title + "　·　" + r.t.name,
      `<div class="mh-field">
      <section><h2>破甲　${M.count(m)} / 3</h2><ul>${cues}</ul>
       <small>${r.level ? tides[r.level] + " 劈浪会反击巨鳐，旗后避浪还会恢复 12 魔力。" : "侧后可绕开正面铜甲。甩尾时退开，跃起时避开落点。无需全破即可获胜。"}</small>${FrostTourUI.help(g)}</section>
      <section><div class="mh-skill" ${tint(q)}>${art(q)}<div>${pin(q, M.standards[q].name + "旗")}　${keycap(hot(9))} 掷 / 收
         <small>${m.lace ? G.laces[q].info : M.standards[q].detail}</small></div></div>
       ${load}${M.resonance(m).map(joint).join("")}</section>
       <div class="mh-next"><button data-act="leave">撤回霜港</button>
       ${FrostRivalUI.setting(g)}<span>疾步 ${keycap(hot(4))}　架挡 ${keycap(hot(6))}　血瓶 ${keycap(hot(5))}</span>
       <button class="mh-go mh-default" data-act="close">继续决战　${keycap("M")}</button></div>
    </div>`,
      true
    );
  }
  function result(g, { title, btn, prize }) {
    const win = g.result === "victory",
      r = g.gale,
      m = g.moot,
      q = m.standard,
      stamp = G.laces[q],
      v = g.summary;
    const medal = G.clasps.map((s, i) => `<span>${flag(3, m.score[i])} ${s}</span>`).join("　");
    const caption = !win
      ? "下次试试"
      : r.fresh
        ? "解锁风纹 · " + stamp.name
        : r.first
          ? "首次征服" + r.t.name
          : r.record
            ? "刷新纪录"
            : "击破吞帆鳐";
    const tips = win
      ? r.fresh
        ? stamp.info
        : g.rank < max
          ? "可以提高一阶或换一种战旗，胜利时解锁对应风纹。"
          : "猎市仍保留上次会猎的货物。"
      : r.tide
        ? tides[r.level]
        : lessons[r.phase];
    title(
      G.title + " · " + (win ? "风停潮落" : "失利"),
      `<div class="outcome"><div class="combat-spread" tabindex="0" data-scroll role="region" aria-label="海岬记录与战利品">
     <section class="mh-record"><h3>${G.boss}　第 ${g.rank} 阶 · ${r.t.name}</h3>
       <p>${medal}${r.waves ? "　劈浪 " + r.splits + "/" + r.waves : ""}</p>
       <div class="mh-count">${art(q)}<div>${pin(q, M.standards[q].name + "旗")}　${clock(Math.max(1, r.age * 1000))}
        <small>破甲 ${r.breaks} 次　架反 ${r.parries}　闪过 ${r.dives}</small></div></div>
       <p>${m.learned.map((i) => M.arts[i].name).join("　")}　${badge(m)}</p>
       <p>战旗与猎技　伤害 ${num(m.damage)}　治疗 ${num(m.heals)}　吸收 ${num(m.shielded)}</p>
       ${FrostTourUI.result(g)}${FrostRivalUI.summary(g)}<h3>${caption}</h3><p>${tips}</p>
      </section>
      <section class="mh-earned"><h3>${win ? "猎印 +" + m.marks + "　·　魂核 +" + v.core : "船队仍在海岬外等候"}</h3>
        <p>${win ? "金币 +" + v.gold + "　经验 +" + v.xp : "可以重新配旗，或者查看五种招式后再战。"}　·　猎市保留</p>
        ${win ? prize : ""}</section>
     </div><div class="post-buttons">${
       m.tour && !m.tour.echo
         ? FrostTourUI.buttons(g, btn)
         : `${btn("home", "返回霜港")}${btn("mhAfter:0", "三地会猎")}
       ${btn("retry", "原阵再战", win ? "" : "primary")}${btn("mhAfter:4", win && r.fresh ? "试用新风纹" : "海岬备战", win ? "primary" : "")}`
     }</div></div>`,
      true,
      false
    );
  }
  return { init, model, page, act, key, status, field, result };
})();
