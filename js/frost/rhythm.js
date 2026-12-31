"use strict";
// One explicit basic attack, accepted just before cooldown ends. It is
// transient input tied to this stance and this actor, never a saved action.
// Slot time follows combat time (including slow practice and hit-stop).
const FrostRhythm = (() => {
  const F = typeof module !== "undefined" ? require("./model") : Frost;
  const channel = typeof module !== "undefined" ? require("./channel") : FrostChannel;
  const bank = typeof module !== "undefined" ? require("./ricochet") : FrostRicochet;
  const advance = 0.128;
  const pending = new WeakMap();
  const clear = (g) => pending.delete(g);
  // The feet and the hands recover independently. An explicit press on
  // the way out of a dodge may also open a new chain. A tap already in
  // the queue when the dodge started cannot carry through the move.
  const recovery = (h) => Math.max(h.cd[0], h.dash || 0);
  const ready = (g, landing) => {
    const a = g.art;
    return (
      !g.town &&
      !g.result &&
      g.h.hp > 0 &&
      (landing || (g.h.dash <= 0 && g.combo > 0)) &&
      !g.range?.scout &&
      !g.range?.skiff &&
      !g.moot?.draft &&
      !a.change &&
      !a.guard &&
      !a.held &&
      !a.assault &&
      !(a.released > 0.242) &&
      !channel.occupied(g) &&
      !g.practice?.shooting &&
      !g.gadget?.aim
    );
  };
  function strike(g, point, explicit, elapsed = 0) {
    const delay = recovery(g.h);
    const landing = g.h.dash > 0;
    if (explicit || delay <= 0) clear(g);
    // The newest displayed state can predate the press by a whole frame.
    // Test an uncertain tap once its actual timestamp has been simulated.
    // Time in hit stop never counts towards a weapon cooldown.
    if (explicit && delay > 0 && delay <= advance + elapsed + 1e-9 && ready(g, landing)) {
      // Ground aim is the cursor sample at the tap. An absent sample
      // remains absent so target locking still resolves at execution.
      pending.set(g, {
        landing,
        actor: g.h,
        weapon: g.s.equip[0],
        stage: g.h.combo,
        wait: delay <= advance + 1e-9 ? 0 : elapsed,
        deadline: g.time + delay + (landing ? 0.045 : 0.027),
        point: point && point !== bank.board ? { x: point.x, z: point.z } : point,
      });
      return;
    }
    g.use(0, point);
  }
  function tick(g, wall = 0, active = wall) {
    const q = pending.get(g);
    if (!q) return false;
    if (
      q.actor !== g.h ||
      q.stage !== g.h.combo ||
      q.weapon !== g.s.equip[0] ||
      g.time > q.deadline ||
      !ready(g, q.landing)
    ) {
      clear(g);
      return false;
    }
    if (q.wait > 0) {
      if (q.wait > wall + 1e-9) {
        q.wait -= wall;
        return false;
      }
      // Recover the remaining delay at the actual key-down, even during
      // a slow-motion demonstration. No cooldown or combo time is granted.
      const late = wall > 0 ? active * Math.max(0, 1 - q.wait / wall) : 0;
      if (recovery(g.h) + late > advance + 1e-9) {
        clear(g);
        return false;
      }
      q.wait = 0;
    }
    if (recovery(g.h) > 0 || (wall > 0 && active === 0)) return false;
    clear(g);
    g.use(0, q.point);
    return g.h.cd[0] > 0;
  }
  // The three facets count committed strokes. A landed hit is a
  // separate event, especially for arrows in flight and the twin cut.
  function read(g) {
    if (g.town || g.result || g.h.hp <= 0) return null;
    const q = pending.get(g);
    const held = q?.wait === 0;
    if (g.combo <= 0) {
      if (!held || !q.landing) return null;
      return { stage: 0, held, next: 1, left: Math.min(1, recovery(g.h) / advance), ready: false };
    }
    const stage = g.h.combo + 1;
    return {
      stage,
      held,
      next: (stage % 3) + 1,
      left: Math.min(1, g.combo / F.comboTime),
      ready: stage === 2 && recovery(g.h) === 0,
    };
  }
  function paint(g, el) {
    const beat = read(g);
    if (!beat) {
      if (!el.hidden) el.hidden = true;
      return;
    }
    if (el.hidden) el.hidden = false;
    if (el.dataset.stroke !== String(beat.stage)) el.dataset.stroke = String(beat.stage);
    el.classList.toggle("next", beat.ready);
    el.classList.toggle("held", beat.held);
    el.style.setProperty("--left", String(Math.round(beat.left * 256) / 256));
  }
  // Round remaining time toward the next tenth. Zero belongs to the
  // ready state. A real recovery never reads "0.0" on a blocked skill.
  function countdown(seconds) {
    if (!(seconds > 0)) return "";
    const n = Math.max(1, Math.ceil(seconds * 10 - 1e-8));
    return Math.floor(n / 10) + "." + (n % 10);
  }
  return { advance, clear, strike, tick, read, paint, countdown };
})();
if (typeof module !== "undefined") module.exports = FrostRhythm;
