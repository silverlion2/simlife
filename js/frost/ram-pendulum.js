"use strict";
// The contact face is a vertical die on a four-bar linkage. Origin is
// the ram axle midpoint in XZ, ground level in Y, local +Z forward.
const FrostRamPendulum = (() => {
  const { min, max, sin, cos, sqrt, exp, PI } = Math;
  const tau = 2 * PI, fulcrum = 2.009, span = 0.976, snout = 1.68;
  const clamp = x => min(1, max(0, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = x => (x = clamp(x)) * x * (3 - 2 * x);
  const height = s => fulcrum - sqrt(span * span - s * s);
  // One attack clock for both the analytic point and the rig. The
  // ratchet pauses between teeth on the draw. On release it is clear
  // of the escapement, so the head gains speed all the way to impact.
  function stroke(e) {
    const p = e.plunderState;
    if (!p) return 0;
    const t = p.duration > 0 ? clamp(p.age / p.duration) : 0;
    const rush = p.action === "rush", draw = rush ? -0.346 : -0.55;
    // A snare, a shield parry or a stun can interrupt any part of a
    // live stroke. The simulation snapshots the actual offset, not a
    // presentation frame, before it installs the next phase.
    const caught = (fallback) => Number.isFinite(p.caught) ? p.caught : fallback;
    if (p.phase === "open") {
      const age = max(0, p.age);
      return caught(0) * cos(age * 13.73) * exp(-5.216 * age) * (1 - ease(t));
    }
    if (p.phase === "wind") {
      const u = ease(t / 0.871);
      return mix(caught(0), draw, u - 0.0073 * sin(12 * tau * u));
    }
    if (p.phase === "strike") {
      const u = clamp(t / (rush ? 0.22 : 0.58));
      if (rush || t <= 0.634) return mix(draw, 0.5, u * u * (1.31 - 0.31 * u));
      const v = (t - 0.634) / 0.366;
      return mix(0.5, 0.127, v * (1.739 - 0.739 * v));
    }
    if (p.phase === "recover") {
      const k = rush ? t : t * 1.28;
      return caught(rush ? 0.5 : 0.127) * cos(k * 7.638) * exp(-3.7 * t) * (1 - ease(t));
    }
    if (p.phase === "march") return 0.025 * sin((e.walk || 0) * 7.11) * (p.pace || 0);
    return 0;
  }
  function point(e) {
    const s = stroke(e);
    return { x: 0, y: height(s), z: snout + s };
  }
  return { point, stroke, height, span, snout, fulcrum };
})();
if (typeof module !== "undefined") module.exports = FrostRamPendulum;
