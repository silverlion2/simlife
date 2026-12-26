"use strict";
// The original incoming vector is sampled at the instant life is lost.
// It is independent of knockback and still works when a planted shield
// already consumed the physical reaction. No bearing is inferred for drain.
const FrostInjury = (() => {
  const { abs, min, max, hypot } = Math;
  function bearing(matrix, width, height, hero, origin) {
    if (!matrix || !hero || !origin || !(width > 0 && height > 0)) return null;
    const x = origin.x - hero.x,
      z = origin.z - hero.z;
    if (!Number.isFinite(x + z) || hypot(x, z) < 0.095) return null;
    // Screen x and y for a horizontal displacement. Clamp a nearly
    // horizontal chase lens so a rear strike is still distinguishable.
    const right = x * matrix[0] + z * matrix[2];
    const pitch = hypot(matrix[4], matrix[6]);
    const down =
      pitch > 0.0001
        ? -(x * matrix[4] + z * matrix[6]) * max(1, 0.32 / pitch)
        : (x * matrix[8] + z * matrix[10]) * 0.32;
    const u = right / width,
      v = down / height;
    const edge = max(abs(u), abs(v));
    if (!Number.isFinite(edge) || edge < 1e-10) return null;
    const side = abs(u) > abs(v);
    return {
      x: 50 * (1 + u / edge),
      y: 50 * (1 + v / edge),
      rotation: side ? (u < 0 ? -90 : 90) : v < 0 ? 0 : 180,
    };
  }
  function cue(amount, hp, level) {
    if (!level || !(amount > 0) || !(hp > 0)) return null;
    const severity = Math.sqrt(min(1, amount / (hp * 0.35)));
    return {
      duration: Math.round(148 + 137 * severity),
      strength: (0.216 + 0.456 * severity) * (level > 1 ? 1.091 : 1),
    };
  }
  const running = new WeakMap();
  function signal(node, view, g, amount, origin) {
    running.get(node)?.cancel();
    running.delete(node);
    const effect = cue(amount, g.attributes.hp, view.feedback);
    if (!effect || !node?.animate) return;
    const where = bearing(view.camera?.matrixWorld?.elements, view.w, view.h, g.h, origin);
    if (where) {
      node.style.left = where.x + "%";
      node.style.top = where.y + "%";
      node.style.transform = "translate(-50%, -50%) rotate(" + where.rotation + "deg)";
    } else {
      node.style.left = node.style.top = node.style.transform = "";
    }
    node.classList.toggle("diffuse", !where);
    const peak = effect.strength;
    const tween = node.animate(
      [
        { opacity: peak * 0.91 },
        { opacity: peak, offset: 0.092 },
        { opacity: peak * 0.342, offset: 0.489 },
        { opacity: 0 },
      ],
      { duration: effect.duration, easing: "linear" },
    );
    running.set(node, tween);
  }
  return { bearing, cue, signal };
})();
if (typeof module !== "undefined") module.exports = FrostInjury;
