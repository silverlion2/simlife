"use strict";
// Only the selected, forged relic affects combat. Procs are owned by the
// world, never by an animation, an offline tick or a floating number.
const FrostTalismans = (() => {
  const R = typeof module !== "undefined" ? require("./relics") : FrostRelics;
  const C = typeof module !== "undefined" ? require("./conditions") : FrostConditions;
  const outfits = ["未铸", "铜", "银", "金"];
  const huntLife = 3,
    resound = 0.084,
    echo = 0.56;
  const values = (id, tier, form = 0) => {
    const rank = Math.max(form ? 2 : 1, Math.min(3, tier));
    const base = {
      cool: 0,
      life: 0,
      mp: 0,
      bonus: 0,
      pressure: 0,
      damage: 0,
      r: 0,
      haste: 0,
      ice: 0,
      ward: 0,
      valor: 0,
    };
    switch (id * 2 + form) {
      case 0:
        return { ...base, cool: 3.4, life: 2 + 2 * rank, mp: 3 + 4 * rank };
      case 1:
        return { ...base, cool: 2.15, bonus: 30 * rank };
      case 2:
        return { ...base, cool: 1.6, r: 3.4, damage: 40 + 35 * rank };
      case 3:
        return { ...base, cool: 1.9, pressure: 40 * rank, bonus: 19 * rank };
      case 4:
        return { ...base, cool: 3.8, mp: 5 + rank * 3, haste: 8 + 6 * rank };
      case 5:
        return { ...base, cool: 3.6, r: 3.6, damage: 40 + 60 * rank };
      case 6:
        return { ...base, cool: 3.8, r: 5, ice: (6 + rank * 4) / 10 };
      case 7:
        return { ...base, cool: 3.4, ward: 4 * rank, valor: 6 * rank };
      default:
        throw new RangeError("Unknown relic or facet");
    }
  };
  function describe(id, tier, form) {
    const p = values(id, tier, form);
    return [
      `精准闪避或命中破绽，恢复 ${p.life}% 生命、${p.mp} 魔力`,
      `精准闪避或命中破绽，${huntLife} 秒内下一击普攻或武技增伤 ${p.bonus}%，冲击力翻倍`,
      `敌人高速撞墙或互撞，震伤周围 ${p.r} 米的敌人，造成 ${p.damage}% 攻击伤害，高速至多翻倍`,
      `高速碰撞标记肇事敌人 ${huntLife} 秒，普攻或武技追击增伤 ${p.bonus}%，额外施压 ${p.pressure} 点`,
      `蓄力至少一半施放 Q / E / R，回魔 ${p.mp}，该招冷却缩短 ${p.haste}%`,
      `蓄力至少一半施放 Q / E / R，${echo} 秒后在施法中心引爆 ${p.r} 米雷场，造成 ${p.damage}% 攻击伤害`,
      `L 完美架反冻结周围 ${p.r} 米的敌人 ${p.ice} 秒，首领仅受三成时长`,
      `L 完美架反获得生命上限 ${p.ward}% 的护盾与 ${p.valor} 点战意，同源护盾不叠加`,
    ][id * 2 + form];
  }
  const pick = (s) => ({ id: s.relics?.active ?? -1, form: R.current(s)?.form || 0 });
  function allowed(s, pick) {
    if (!pick || !Number.isInteger(pick.id) || !Number.isInteger(pick.form)) return false;
    const { id, form } = pick;
    if (id === -1) return form === 0;
    const tier = s.relics?.sites[id]?.tier;
    return !!tier && (form === 0 || (form === 1 && tier >= 2));
  }
  function outfit(s, p = pick(s)) {
    if (!allowed(s, p) || p.id < 0) return null;
    return { ...p, tier: s.relics.sites[p.id].tier };
  }
  function choose(s, p) {
    if (!allowed(s, p)) return false;
    s.relics.active = p.id;
    if (p.id !== -1) s.relics.sites[p.id].form = p.form;
    return true;
  }
  function label(s, p = pick(s)) {
    const t = outfit(s, p);
    return t ? R.sites[t.id].item + " · " + R.sites[t.id].procs[t.form] + " " + outfits[t.tier] : "无遗器";
  }
  function state() {
    return {
      ready: 0,
      timer: 0,
      uses: 0,
      hits: 0,
      damage: 0,
      extra: 0,
      healed: 0,
      mana: 0,
      guard: 0,
      marked: /** @type {any} */ (null),
      pending: /** @type {any} */ (null),
    };
  }
  function clear(g) {
    const a = g.relic;
    a.pending = a.marked = null;
    a.timer = 0;
  }
  function live(g, id) {
    return g.s.relics?.active === id && !g.town && !g.result && g.h.hp > 0;
  }
  function active(g, id) {
    return g.relic && g.relic.ready <= 0 && live(g, id) ? R.active(g.s, id) : null;
  }
  const point = (q) => ({ x: q.x, z: q.z });
  const valid = (e) => e?.hp > 0 && !e.shield && !e.anchor;
  function wake(g, t, center = g.h, phase = "trigger", extra = {}) {
    const id = g.s.relics.active;
    g.emit("talisman", { id, tier: t.tier, form: t.form, phase, ...point(center), ...extra });
  }
  function start(g, t, p, center = g.h, extra = {}) {
    const a = g.relic;
    a.ready = p.cool;
    a.uses++;
    wake(g, t, center, "trigger", extra);
  }
  function mana(g, n) {
    const before = g.h.mp;
    g.h.mp = Math.min(100, g.h.mp + n);
    g.relic.mana += g.h.mp - before;
  }
  function dodge(g) {
    const t = active(g, 0);
    if (!t) return;
    const p = values(0, t.tier, t.form);
    if (t.form) g.relic.timer = huntLife;
    else {
      g.relic.healed += g.heal(Math.ceil(g.attributes.hp * p.life * 0.01));
      mana(g, p.mp);
    }
    start(g, t, p);
  }
  // Consume an existing charge before arming a new one on an opening.
  // An area strike can only consume it once, on a real weapon contact.
  function follow(g, e, source) {
    const a = g.relic;
    if (
      !(a.timer > 0) ||
      !valid(e) ||
      !["blade", "arrow", "spark", "art", "salvo", "collapse", "flurry", "cross"].includes(source)
    )
      return null;
    const id = g.s.relics.active;
    if (!live(g, id) || (id !== 0 && (id !== 1 || e !== a.marked))) return null;
    const t = R.active(g.s, id);
    if (!t.form) return null;
    a.marked = null;
    a.timer = 0;
    a.extra++;
    wake(g, t, e, "release");
    return values(id, t.tier, 1);
  }
  // React only to normal closing speed. Grazing contacts, static
  // overlap resolution and pushing into the player do not ring the bell.
  function collision(g, e, other, speed) {
    const t = active(g, 1);
    if (!t || speed < 3 || e === g.h || other === g.h || !valid(e)) return;
    const p = values(1, t.tier, t.form),
      a = g.relic;
    if (t.form) {
      a.marked = e;
      a.timer = huntLife;
      start(g, t, p, e);
    } else {
      // Queue damage outside the contact solver. A practice reset, death
      // or loot spawn must never alter an in-progress contact pair.
      a.pending = { ...point(e), wait: resound, id: 1, r: p.r, damage: p.damage * Math.min(2, speed / 3) };
      start(g, t, p, e, { r: p.r, delay: resound });
    }
  }
  function cast(g, i, charge, dest) {
    const t = active(g, 2);
    if (!t || i < 1 || i > 3 || charge < 0.5 || !dest) return;
    const p = values(2, t.tier, t.form);
    if (t.form) {
      g.relic.pending = { ...point(dest), wait: echo, id: 2, r: p.r, damage: p.damage };
      start(g, t, p, dest, { r: p.r, delay: echo });
    } else {
      g.h.cd[i] *= 1 - p.haste * 0.01;
      mana(g, p.mp);
      start(g, t, p);
    }
  }
  function enemies(g, q) {
    return g.enemies.filter((e) => valid(e) && Math.hypot(e.x - q.x, e.z - q.z) <= q.r && g.clearSight(q, e));
  }
  function parry(g) {
    const t = active(g, 3);
    if (!t) return;
    const p = values(3, t.tier, t.form),
      h = g.h;
    if (t.form) {
      const ward = Math.ceil(g.attributes.hp * p.ward * 0.01);
      // Use the existing ward pool as a floor so it can never be farmed
      // between waves, nor overwrite a larger lighthouse shield.
      g.relic.guard += Math.max(0, ward - h.ward);
      h.ward = Math.max(h.ward, ward);
      g.art.valor = Math.min(100, g.art.valor + p.valor);
    } else {
      for (const e of enemies(g, { ...point(h), r: p.r })) {
        C.freeze(e, p.ice * (e.kind === 2 ? 0.3 : 1));
      }
    }
    start(g, t, p, h, { r: p.r });
  }
  function step(g, dt) {
    const a = g.relic;
    if (!a || g.town || g.result) return;
    a.ready = Math.max(0, a.ready - dt);
    a.timer = Math.max(0, a.timer - dt);
    if (a.marked && (!a.timer || !valid(a.marked) || !g.enemies.includes(a.marked))) {
      a.timer = 0;
      a.marked = null;
    }
    const q = a.pending;
    if (!q || (q.wait -= dt) > 1e-9) return;
    a.pending = null;
    if (!live(g, q.id)) return;
    const t = R.active(g.s, q.id);
    wake(g, t, q, "release", { r: q.r });
    for (const e of enemies(g, q)) {
      if (g.result) break;
      g.hit(e, g.attributes.attack * q.damage * 0.01, q.id === 1 ? "toll" : "astral", q, 0);
    }
  }
  function record(g, source, dealt) {
    if (source !== "toll" && source !== "astral") return;
    g.relic.hits++;
    g.relic.damage += dealt;
  }
  return {
    pick,
    allowed,
    choose,
    outfit,
    outfits,
    label,
    values,
    describe,
    echo,
    huntLife,
    state,
    clear,
    follow,
    dodge,
    cast,
    collision,
    parry,
    step,
    record,
  };
})();
if (typeof module !== "undefined") module.exports = FrostTalismans;
