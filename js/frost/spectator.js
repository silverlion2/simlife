"use strict";
// The spectator follows a visible character. It owns no movement keys,
// targeting, combat clock or reward path. F2 and a middle drag take
// priority over the automatic cut for the rest of the current encounter.
const FrostSpectator = (() => {
  function begin(session, chase) {
    return {
      session,
      trace: session.hero,
      at: null,
      manual: !!chase,
      cut: false,
      view: null,
    };
  }
  function shot(state, g) {
    if (state.manual || state.cut || g.town || g.result || g.h !== state.trace) return false;
    const lord = g.wave === 3 && g.enemies.find((e) => e.kind === 2 && e.hp > 0);
    if (!lord) return false;
    if (state.at === null) state.at = g.time;
    const t = g.time - state.at;
    // Establish the full arena first, including single-wave boss rooms.
    // Cut on the approach, never while dashing through a danger zone.
    if (t < (g.zone < 3 ? 0.16 : 1.3) || g.h.dash > 0) return false;
    if (t < 2.4 && Math.hypot(lord.x - g.h.x, lord.z - g.h.z) > 8.5) return false;
    state.cut = true;
    return true;
  }
  function controller(storageKey, $) {
    const host = $("#game");
    const card = $("#watchDesk");
    const status = $("#watchOrder");
    const style = $("#watchTactic");
    const result = $("#watchResult");
    let enabled = false,
      active = null;
    try {
      enabled = localStorage.getItem(storageKey) === "1";
    } catch {}
    function preference(on) {
      if (enabled === on) return true;
      enabled = on;
      try {
        localStorage.setItem(storageKey, enabled ? "1" : "0");
        return true;
      } catch {
        return false;
      }
    }
    function release() {
      if (!active) return;
      active = null;
      host.classList.remove("observing");
      card.hidden = true;
    }
    function manual() {
      if (active) active.manual = true;
    }
    const text = (node, value) => {
      if (node.textContent !== value) node.textContent = value;
    };
    function frame(view, agent, name) {
      const g = view.game;
      if (!agent && active && g.result && active.trace === g.h) {
        // Keep the falling foe in frame until the actual result dialog.
        text(status, g.result === "victory" ? "首领倒下" : "骑士倒下");
        return;
      }
      if (!enabled || !agent) {
        // On a pointer takeover keep the current world-to-screen map.
        // The next scene will always read the player's original setting.
        if (
          !enabled &&
          active?.cut &&
          !active.manual &&
          active.view === view.chase &&
          view.chase &&
          agent
        ) {
          FrostPursuit.stop(view);
          view.cameraStep(1);
        }
        return release();
      }
      if (active?.session !== agent) {
        active = begin(agent, view.chase);
        host.classList.add("observing");
        card.hidden = false;
      }
      if (shot(active, g)) {
        FrostPursuit.start(view);
        active.view = view.chase;
      }
      text(style, name);
      text(status, agent.label);
      text(result, "架挡 " + agent.raised + "　闪避 " + agent.dodged + "　药 " + g.h.pots);
      const lens = view.chase ? "近身" : "俯视";
      text($("#watchLens"), lens);
    }
    return { preference, enabled: () => enabled, release, frame, manual };
  }
  return { begin, shot, controller };
})();
if (typeof module !== "undefined") module.exports = FrostSpectator;
