"use strict";
// Stun is the AI lockout. Only the portion caused by cold qualifies as
// frost for ice damage, shattering, the material response and the HUD.
const FrostConditions = (() => {
  function ice(e) {
    return Math.max(0, Math.min(e.stun || 0, e.iceTime || 0));
  }
  function freeze(e, seconds) {
    if (!(seconds > 0) || e.shield) return;
    e.iceTime = Math.max(ice(e), seconds);
    e.stun = Math.max(e.stun || 0, e.iceTime);
  }
  function cap(e, time) {
    e.stun = Math.max(0, Math.min(e.stun || 0, time));
    if (e.iceTime) e.iceTime = Math.min(e.stun, e.iceTime);
  }
  function step(e, dt) {
    e.stun = Math.max(0, (e.stun || 0) - dt);
    if (e.iceTime) e.iceTime = Math.max(0, Math.min(e.stun, e.iceTime - dt));
  }
  return { ice, freeze, cap, step };
})();
if (typeof module !== "undefined") module.exports = FrostConditions;
