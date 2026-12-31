"use strict";
// The original click has already picked an order when we arm a normal
// ground press. Only a deliberate drag takes that order over on the maps
// with bridges, alleys or a ship. Ctrl starts manual movement immediately.
const FrostMouseWalk = (() => {
  function available(view) {
    const g = view.game;
    return (
      !g.town &&
      !g.result &&
      !view.frozen &&
      !view.build &&
      !view.vantage &&
      !view.chase?.drag &&
      !g.practice?.shooting &&
      !g.gadget?.aim
    );
  }
  function end(view, event) {
    const m = view?.walkPointer;
    if (!m || (event && event.pointerId !== m.id)) return;
    view.walkPointer = null;
    // A keyboard event can replace the vector before capture is lost.
    // Never clear somebody else's key press or a fresh scene's order.
    if (m.move && m.actor === view.game.h && m.move === view.game.move) view.game.direction(0, 0);
    // A right-button cast and a left-button drag share one mouse pointer.
    if (view.rightPointer !== m.id && m.canvas.hasPointerCapture?.(m.id)) m.canvas.releasePointerCapture(m.id);
  }
  function steer(view, m) {
    const g = view.game,
      scale = view.uiScale || 1;
    const x = Math.max(0, Math.min(view.w, m.x / scale)),
      y = Math.max(0, Math.min(view.h, m.y / scale));
    const p = view.point(x, y);
    if (!p || !Number.isFinite(p.x + p.z)) return end(view);
    const dx = p.x - g.h.x,
      dz = p.z - g.h.z;
    const distance = Math.hypot(dx, dz);
    // Two thresholds keep a following lens from walking the knight in a
    // little circle as the cursor comes to rest over the boots.
    const moving = distance > (m.moving ? 0.177 : 0.272);
    m.moving = moving;
    m.dx = moving ? dx / distance : 0;
    m.dz = moving ? dz / distance : 0;
    if (!m.move || m.dx !== g.move.x || m.dz !== g.move.z) {
      g.direction(m.dx, m.dz, !m.move);
      m.move = g.move;
    }
  }
  function begin(view, e, force = false) {
    end(view);
    if (!available(view) || e.button !== 0 || e.pointerType !== "mouse") return;
    const g = view.game;
    const scale = view.uiScale || 1;
    const x = e.clientX * scale,
      y = e.clientY * scale;
    const canvas = view.gl.domElement;
    const m = (view.walkPointer = {
      actor: g.h,
      camera: view.camera,
      canvas,
      id: e.pointerId,
      ax: x,
      ay: y,
      x,
      y,
      elapsed: 0,
      move: null,
      moving: false,
      dx: 0,
      dz: 0,
      direct: !(g.range || g.trail || g.delve || g.boarding || g.vigil || g.caravan),
    });
    // OS zoom can change while the button is down. Keep raw client
    // coordinates and project them through the current lens every frame.
    canvas.setPointerCapture(m.id);
    if (force) steer(view, m);
  }
  function drag(view, e) {
    const m = view.walkPointer;
    if (!m || m.id !== e.pointerId) return;
    if (!(e.buttons & 1)) return end(view, e);
    const k = view.uiScale || 1;
    m.x = e.clientX * k;
    m.y = e.clientY * k;
    if (!m.move && Math.hypot(m.x - m.ax, m.y - m.ay) >= 7 * k) steer(view, m);
  }
  function step(view, dt) {
    const m = view.walkPointer;
    if (!m) return false;
    const g = view.game;
    if (!available(view) || m.camera !== view.camera || m.actor !== g.h || (m.move && m.move !== g.move)) {
      end(view);
      return false;
    }
    m.elapsed += dt;
    if (!m.move && (!m.direct || m.elapsed < 0.24)) return false;
    steer(view, m);
    return !!view.walkPointer;
  }
  // The order appears on the same radius as the knight's ground ring.
  // Its bearing follows the actual XZ vector, including an orbiting F2
  // lens, without rotating the knight away from a spell or a raised guard.
  function draw(view) {
    const m = view.walkPointer;
    if (!m?.moving || view.frozen || !view.ring.visible) return;
    const h = view.game.h;
    const [x, y] = view.project(h, 0.055);
    const [u, v] = view.project({ x: h.x + m.dx * 0.91, z: h.z + m.dz * 0.91 }, 0.055);
    if (
      !Number.isFinite(x + y + u + v) ||
      x < -5000 ||
      u < -50 ||
      u > view.w + 50 ||
      v < -50 ||
      v > view.h + 50
    )
      return;
    const c = view.ctx,
      scale = Math.max(0.78, Math.min(1.31, view.h / 828));
    c.save();
    c.translate(u, v);
    c.rotate(Math.atan2(v - y, u - x));
    c.scale(scale, scale);
    c.lineJoin = "round";
    c.lineCap = "round";
    function path() {
      c.beginPath();
      c.moveTo(12, 0);
      c.lineTo(-4, -7);
      c.lineTo(-1, 0);
      c.lineTo(-4, 7);
      c.closePath();
    }
    path();
    c.strokeStyle = "#171314";
    c.lineWidth = 3.5;
    c.stroke();
    c.fillStyle = "#b87535";
    c.fill();
    c.beginPath();
    c.moveTo(12, 0);
    c.lineTo(-4, -7);
    c.lineTo(-1, 0);
    c.closePath();
    c.fillStyle = "#ffe3a1";
    c.fill();
    path();
    c.lineWidth = 0.96;
    c.strokeStyle = "#ffda84";
    c.stroke();
    c.beginPath();
    c.moveTo(-9, -5);
    c.lineTo(-7, 0);
    c.lineTo(-9, 5);
    c.strokeStyle = "#201416";
    c.lineWidth = 3.5;
    c.stroke();
    c.strokeStyle = "#e3ad5c";
    c.lineWidth = 1.38;
    c.stroke();
    c.restore();
  }
  return { available, begin, step, drag, end, draw };
})();
if (typeof module !== "undefined") module.exports = FrostMouseWalk;
