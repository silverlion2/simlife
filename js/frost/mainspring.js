"use strict";
// A charged weapon art winds one spring. Resolve the latch once at release,
// before the action can fan into several arrows, cuts, targets or delayed hits.
const FrostMainspring = (() => {
  const cost = [0, 6, 2, 1, 18];
  // Percentage changes relative to the same weapon at the same draw.
  // A refund is an integer amount of valour, paid after the normal entry fee.
  const tune = (harm, force, recovery, refund = 0) => ({ harm, force, recovery, refund });
  const plain = tune(0, 0, 0);
  const patterns = [
    { name: "原装", low: 0, high: 100, on: plain, off: plain },
    { name: "掠燕簧", low: 0, high: 35, on: tune(16, -16, -23, 9), off: tune(-12, -16, 0) },
    { name: "月轮簧", low: 50, high: 79, on: tune(26, 10, 0, 5), off: tune(-10, 0, 10) },
    { name: "破礁簧", low: 90, high: 100, on: tune(11, 34, 16), off: tune(-15, -10, 16) },
  ];
  const valid = (id) => Number.isInteger(id) && id >= 0 && id < patterns.length;
  const worn = (g) => g.s?.equip?.[6]?.imprint?.spring ?? 0;
  // Latch on the very percentage painted above the bar. Only the window is
  // quantized. Reach, power, arrow count and soul triggers use the true draw.
  const percent = (charge) => Math.min(100, Math.max(0, Math.floor(charge * 100 + 1e-9)));
  const engages = (id, value) => id > 0 && value >= patterns[id].low && value <= patterns[id].high;
  function resolve(id, charge, form, stats, skill) {
    const value = percent(charge),
      engaged = engages(id, value),
      tune = engaged ? patterns[id].on : patterns[id].off;
    return {
      id,
      value,
      engaged,
      damage: stats.attack * form.power * (0.532 + 0.815 * charge) * skill * (1 + tune.harm / 100),
      force: form.force * (0.73 + 1.24 * charge) * (1 + tune.force / 100),
      wait: form.cool * stats.cooldown * (1 + tune.recovery / 100),
      refund: tune.refund,
    };
  }
  return { cost, patterns, valid, worn, percent, engages, resolve };
})();
if (typeof module !== "undefined") module.exports = FrostMainspring;
