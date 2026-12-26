"use strict";
// One actionable line for a failed mainland expedition. Observe real wounds,
// not the list of nearby danger zones after the simulation has finished.
// World.home replaces trace. Entries retain no actors or save objects.
const FrostDebrief = (() => {
  const Rules = typeof module !== "undefined" ? require("./model") : Frost;
  const Guard = typeof module !== "undefined" ? require("./fencing") : FrostFencing;
  const Channel = typeof module !== "undefined" ? require("./channel") : FrostChannel;
  const Shots = typeof module !== "undefined" ? require("./ballistics") : FrostBallistics;
  const Shield = typeof module !== "undefined" ? require("./shieldrush") : FrostShieldRush;
  const Routes = typeof module !== "undefined" ? require("./hallmark") : FrostHallmark;
  const runs = new WeakMap();
  // In a tie prefer the specific cause of the wound over a flask reminder.
  const slots = { floor: 4, freeze: 1, blade: 6, bolt: 6, sidestep: 4, dodge: 4, drink: 5 };
  const eligible = (g) => g?.trace && g.rank === 1 && g.zone < 3 && Routes.standard(g);
  function ready(g, i) {
    const h = g.h,
      a = g.art;
    if (h.dash > 0 || h.stun > 0 || h.iceTime > 0 || a.change || a.held || a.assault || g.gadget?.aim)
      return false;
    // The game has already set result on the review screen. The live guard
    // check was taken before that, while the blow was resolving.
    if (i === 6) return !a.guard && a.defense <= 0 && !(a.released > 0.21);
    if (!Rules.skills[i] || !(h.cd[i] <= 0) || !(h.mp >= g.skillCost(i))) return false;
    if (i === 5) return h.pots > 0;
    return i === 4 || !(a.guard || a.released > 0.242 || Channel.occupied(g));
  }
  function record(g, type, p, origin) {
    // Only "hurt" spends life. Contact supplies the school of an incoming
    // blow on that tick, including the distinction between steel and ground.
    if (type !== "hurt" && !(type === "cast" && p?.i === 5) && !(type === "contact" && p?.defender)) return;
    if (!eligible(g) || g.result || g.intro > 0) return;
    const id = Guard.weapon(g.s);
    let note = runs.get(g.trace);
    if (!note || note.weapon !== id || note.zone !== g.zone) {
      note = { weapon: id, zone: g.zone, low: null, scores: {} };
      runs.set(g.trace, note);
    }
    if (type === "contact") {
      note.when = g.time;
      note.source = p.source;
      return;
    }
    if (type === "cast") {
      note.low = null;
      return;
    }
    const source = note.when === g.time ? note.source : null;
    note.source = null;
    const h = g.h;
    const loss = Math.min(p, g.trace.last);
    if (!(loss > 0)) return;
    const add = (name) => (note.scores[name] = (note.scores[name] || 0) + loss);
    const half = g.attributes.hp * 0.5,
      flask = ready(g, 5);
    if (h.hp + loss > half || !flask) note.low = null;
    if (h.hp < half && flask) {
      note.low ??= g.time;
      if (g.time - note.low >= 0.78) add("drink");
    }
    if (origin && g.danger.includes(origin)) {
      if (ready(g, 4)) add("floor");
      return;
    }
    if (source !== "missile" && source !== "claw") return;
    let close = 0;
    if (ready(g, 1))
      for (const e of g.enemies) {
        if (e.hp <= 0 || e.shield || e.creature || e.kind === 2 || e.stun > 0) continue;
        if (Rules.distance(h, e) < 4.12 && g.clearSight(h, e)) close++;
        if (close === 2) break;
      }
    if (close && (Shots.ranged(id) || close > 1)) add("freeze");
    else if (Shield.freeHand(id) && Guard.canRaise(g) && ready(g, 6))
      add(source === "claw" ? "blade" : "bolt");
    else if (ready(g, 4)) add(source === "claw" ? "dodge" : "sidestep");
  }
  function lesson(g, hot) {
    if (!eligible(g) || g.result !== "defeat" || typeof hot !== "function") return "";
    const n = runs.get(g.trace);
    if (!n || n.zone !== g.zone || n.weapon !== Guard.weapon(g.s)) return "";
    let choice = "",
      best = 0;
    for (const [name, i] of Object.entries(slots)) {
      if (n.scores[name] > best && ready(g, i)) {
        choice = name;
        best = n.scores[name];
      }
    }
    if (!choice) return "";
    const i = slots[choice],
      key = hot(i);
    if (!key || !/^[\p{L}\p{N}]+$/u.test(key)) return "";
    const skill = i === 6 ? "架挡" : Guard.variant(g.s, i)?.[0] || Rules.skills[i].name;
    const press = "按 " + key + " ";
    switch (choice) {
      case "floor":
        return "红圈收紧时，朝空处移动，" + press + "发动" + skill + "离开地印。";
      case "freeze":
        return "守卫逼近时，" + press + "施放" + skill + "，趁敌人冻结拉开距离。";
      case "blade":
        return "刀刃落下前，面向敌人" + press + skill + "。";
      case "bolt":
        return "飞弹逼近时，面向来弹" + press + skill + "。";
      case "sidestep":
        return "飞弹逼近时，朝侧面移动，" + press + "发动" + skill + "。";
      case "dodge":
        return "敌人贴近时，朝侧面移动，" + press + "发动" + skill + "躲过下一击。";
      case "drink":
        return "还有血瓶可用。下次生命低于一半时，" + press + "饮用" + skill + "。";
    }
    return "";
  }
  return { record, lesson };
})();
if (typeof module !== "undefined") module.exports = FrostDebrief;
