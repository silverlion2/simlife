"use strict";
// The workbench looks through the proposed glove. The combat meter and
// the actual release always use the worn glove, even during a field trial.
const FrostMainspringUI = (() => {
  const S = FrostMainspring, D = FrostFencing;
  const draws = [0.2, 0.65, 1];
  const labels = ["轻放", "中段", "蓄满"];
  const selected = (state, id) => state.springTest ?? (id ? id - 1 : 1);
  const range = (id) => {
    const p = S.patterns[id];
    return id ? p.low + "–" + p.high + "%" : "全程";
  };
  function note(tune) {
    const part = (label, value) => value ? label + (value > 0 ? "+" : "−") + Math.abs(value) + "%" : "";
    return [part("威力", tune.harm), part("冲击", tune.force), part("冷却", tune.recovery),
      tune.refund ? "返" + tune.refund + "战意" : ""].filter(Boolean).join("　");
  }
  const hints = S.patterns.map((p, i) => i
    ? p.name + "　" + range(i) + " 松手\n" + note(p.on) + "\n错过时　" + note(p.off)
    : "维持兵器原有的威力、冲击和消耗");
  function band(id) {
    const p = S.patterns[id];
    return "--spring-start:" + p.low + "%;--spring-end:" + Math.min(100, p.high + 1) + "%";
  }
  function panel(g, state, stat, proposal, { btn, pay, icon, recipeTabs }) {
    const item = g.s.equip[6],
      installed = item.imprint?.spring !== undefined,
      actual = S.worn(g),
      id = stat.spring,
      p = S.patterns[id],
      weapon = D.weapon(g.s),
      style = D.forms[weapon],
      skill = D.strength(g.s, 0);
    const dial = selected(state, id);
    const charge = draws[dial];
    const trial = (i) => S.resolve(i, charge, style, stat, skill);
    const sample = trial(id);
    const rows = S.patterns.map((spring, i) => {
      const mounted = i === actual, chosen = i === id, value = trial(i);
      return `<button class="weight-choice${chosen ? " selected" : ""}" data-act="${mounted ? "decline" : "spring:" + i}"
        data-spring="${i}" data-caught="${value.engaged}" aria-pressed="${chosen}" title="${hints[i]}"${mounted && chosen ? " disabled" : ""}>
        <strong>${spring.name}${mounted ? "<i>现</i>" : ""}</strong>
        <span class="spring-range" style="${band(i)}">${range(i)}</span>
        <span>${Math.round(value.damage)}</span><span>${value.force.toFixed(2)}</span>
        <span>${value.wait.toFixed(2)} 秒</span><span>${D.cost - value.refund}</span>
      </button>`;
    }).join("");
    const buttons = draws.map((q, i) =>
      `<button data-act="springTest:${i}" aria-pressed="${i === dial}">${labels[i]} ${S.percent(q)}%</button>`,
    ).join("");
    const freeze = state.focus && id ?
      `<button data-act="springHold" aria-pressed="${!!state.springHold}" title="停在所选的蓄力进度，旋转、放大或留影">定格</button>` : "";
    const need = !installed && S.cost.some((v, i) => v > g.s.stock[i]);
    const cost = !g.town ? "回到霜港后可加工" : installed ? "簧座已装 · 调换免费" :
      (need ? "缺材料" : "装簧座") + "　" + pay(S.cost);
    const swap = proposal?.summary ?? (installed ? "选中腕簧试装" : "铁矿和符文来自远征，魂核来自秘境首领");
    const info = id ? `<strong>${sample.engaged ? "咬合" : "错过"}</strong>　${note(sample.engaged ? p.on : p.off)}` :
      "未装腕簧 · 试试下方的三种结构";
    return `<section class="weight-bench spring-bench" data-preview="${id}">
      <div class="bench-bar">${recipeTabs(btn, 8)}<div class="weight-actions">${btn("fitFocus", state.focus ? "全身" : "特写")}</div></div>
      <div class="balance-readout">${icon(item, g.s.tide)}
        <div><b class="t${item.tier}">${Frost.gearName(item)}　·　${p.name}</b>
        <small data-engaged="${sample.engaged}" aria-live="polite">${info}</small></div>
      </div>
      <div class="sole-floor" role="group" aria-label="试拉腕簧"><b>试拉</b>${buttons}${freeze}
        <span>${style.name}　${(charge * style.wind).toFixed(2)} 秒</span>
      </div>
      <div class="weight-table" role="group" aria-label="腕簧试装" style="--spring-draw:${sample.value}%">
        <div class="weight-label"><span>腕簧</span><span>咬合区间</span>
        <span title="计入攻击力和普攻天赋的战技基础威力">威力</span><span title="战技的基础冲击系数">冲击</span>
        <span>冷却</span><span title="松手后扣掉返还的战意">净耗</span></div>${rows}
      </div>
      <div class="weight-result" aria-live="polite"><div>${cost}<small>${swap}</small></div>
        <div class="weight-actions">${btn("decline", "取消", "", !proposal)}${btn("temper", installed ? "确认调换" : "安装簧座", "primary", !g.town || !proposal || need)}</div>
      </div>
      <small class="weight-help"><strong>兵器蓄力</strong>　先备 ${D.cost} 战意，金线内松手咬合。表内是出手时的基础值，命中后另计兵器、护甲与暴击。</small>
    </section>`;
  }
  // Reuse the actual weapon-art timelines. The mannequin never receives
  // a live World, so a sequence cannot consume the player's valour or aim.
  function preview(id, dial, focused) {
    const charge = draws[dial], wind = D.forms[id].wind;
    const pull = wind * charge, lead = 0.26, hold = 0.34;
    let cut = null;
    if (!focused && FrostTechniques.uses(id)) {
      const stand = {
        h: { x: 0, z: 0, angle: 0, cd: [0] }, art: {}, enemies: [],
        combatFloor: () => true, emit() {},
      };
      cut = FrostTechniques.begin(stand, FrostTechniques.shape(stand, id, charge), 0, 0);
    }
    const life = cut?.life ?? 0.425;
    const span = lead + pull + hold + life + 0.29;
    const sample = (t) => {
      const now = t * span;
      const age = now - lead - pull - hold;
      const active = now >= lead && age < life, held = age < 0;
      const weight = Math.min(charge, Math.max(0, (now - lead) / wind));
      const k = Math.max(0, Math.min(1, now / lead, (span - now) / 0.29));
      const exhibit = focused ? 0 : k * k * (3 - 2 * k);
      const special = active && !held && cut;
      return {
        x: 0, z: 0, angle: 0, walk: 0, stun: 0, flash: 0, dash: 0,
        exhibit, displayPole: id === 5 ? 1 - exhibit : 0,
        cast: 0, combo: id === 1 ? 1 : 2, swing: 0,
        cut: special ? { ...cut, age } : null,
        action: !active || special ? null : {
          id, held, weight, guard: 0, recoil: 0, drawing: 0, drawn: charge,
          strike: held ? 0 : 1 - age / life,
        },
      };
    };
    return { sample, duration: span * 1.27, latch: (lead + pull + hold / 2) / span };
  }
  // Pose the same mechanism as the replay, halfway through its hold.
  // The player can turn, enlarge and photograph it without running a clock.
  function hold(rack, state) {
    if (!state.springHold || !rack.focused || !rack.spring) return;
    const sweep = preview(rack.trial.id, selected(state, rack.spring), true);
    rack.study(sweep.sample(sweep.latch));
  }
  function test(view, state) {
    const rack = view.inspection;
    if (rack?.spring == null || !rack.trial || (state.springHold && rack.focused)) return;
    const sweep = preview(rack.trial.id, state.springTest, rack.focused);
    rack.replay(sweep.sample, sweep.duration);
  }
  // Keep the labelled 35-point threshold at rest. While winding, the same
  // line becomes the mechanical latch window for this pair of gauntlets.
  function meter(a, id, power, bar, weapon, guarding) {
    const drawing = !!id && a.held && !guarding;
    const live = drawing && S.engages(id, power);
    bar.classList.toggle("spring-drawing", drawing);
    bar.classList.toggle("spring-caught", live);
    if (!id) return;
    weapon.title += "\n" + hints[id];
    if (guarding) return;
    const caption = bar.querySelector("b");
    if (drawing) {
      const p = S.patterns[id];
      bar.style.setProperty("--spring-start", p.low + "%");
      bar.style.setProperty("--spring-end", Math.min(100, p.high + 1) + "%");
      caption.textContent = p.name + " · " + (live ? "松手" : power < p.low ? "再蓄" : "错过");
    } else if (a.spring?.id === id && a.wait > a.spring.wait - 0.74 && !a.barrier) {
      const hit = a.spring;
      caption.textContent = hit.value + "% · " + (hit.engaged ? (hit.refund ? "返" + hit.refund + "战意" : "咬合") : "错过");
    }
  }
  return { panel, hold, test, preview, meter, range };
})();
