"use strict";
// Show a wound against the HP actually taken. A later chip or poison
// tick cannot restart the fade on an earlier heavy cut. The clock is
// combat time, so hit stop, a pause and a frozen pose hold the edge.
const FrostVitality = (() => {
  let marks = new WeakMap();
  const { min, max } = Math;
  const clamp = (x) => min(1, max(0, x));
  function clear() {
    marks = new WeakMap();
  }
  function lose(g, e, n, contact = null, crit = false) {
    const total = e === g.h ? g.attributes.hp : e?.max;
    if (!e || !(n > 0)) return;
    if (e.hp <= 0 || !(total > e.hp)) {
      marks.delete(e);
      return;
    }
    const before = min(total, e.hp + n);
    const time = g.time;
    let m = marks.get(e);
    if (!m || m.total !== total || m.hp !== before || time < m.time || time - m.time > 0.587) {
      m = { total, hp: before, time, cuts: [] };
      marks.set(e, m);
    }
    const strong = !!(crit || contact?.broken || contact?.heavy);
    if (m.cuts.length === 12) m.cuts.shift();
    m.cuts.push({ time, amount: (before - e.hp) / total, strong });
    m.hp = e.hp;
    m.time = time;
  }
  function wound(g, e) {
    const m = marks.get(e);
    if (!m) return null;
    const now = g.time;
    if (
      m.hp !== e.hp ||
      m.total !== (e === g.h ? g.attributes.hp : e.max) ||
      now < m.time ||
      now - m.time >= 0.587
    ) {
      marks.delete(e);
      return null;
    }
    let loss = 0,
      flash = 0;
    for (const c of m.cuts) {
      const age = now - c.time;
      const width = 1 - clamp((age - 0.112) / (c.strong ? 0.475 : 0.338));
      const part = c.amount * width * width * (3 - 2 * width);
      loss += part;
      if (part) flash = max(flash, 1 - clamp(age / (c.strong ? 0.383 : 0.253)));
    }
    if (!loss) {
      marks.delete(e);
      return null;
    }
    const value = m.hp / m.total;
    return { value, edge: clamp(value + loss), flash };
  }
  function meter(g, e, el) {
    const scar = wound(g, e);
    if (scar) {
      el.style.setProperty("--wound", (100 * scar.edge).toFixed(3) + "%");
      el.style.setProperty("--fresh", (0.68 + 0.32 * scar.flash).toFixed(2));
    } else if (el.style.getPropertyValue("--wound")) {
      el.style.removeProperty("--wound");
      el.style.removeProperty("--fresh");
    }
  }
  function ribbon(c, g, e, x, y, w) {
    const left = x - w / 2;
    const scar = wound(g, e);
    const hp = w * clamp(e.hp / e.max);
    const iron = e.knell || e.elite;
    c.fillStyle = "#100d12";
    c.fillRect(left - 2, y - 2, w + 4, 8);
    c.fillStyle = iron ? "#ba9052" : "#80634a";
    c.fillRect(left - 1, y - 1, w + 2, 1);
    c.fillStyle = "#342022";
    c.fillRect(left, y, w, 4);
    if (scar) {
      c.fillStyle = scar.flash > 0.63 ? "#fff7d6" : scar.flash > 0.23 ? "#ffcb82" : "#cc814b";
      c.fillRect(left + hp, y, w * scar.edge - hp, 4);
    }
    const frozen = FrostConditions.ice(e) > 0;
    const stun = e.stun > 0;
    c.fillStyle = frozen ? "#4cadce" : stun ? "#e99a36" : "#c72b23";
    c.fillRect(left, y, hp, 4);
    c.fillStyle = frozen ? "#bef7ff" : stun ? "#ffe5a3" : "#ff7960";
    c.fillRect(left, y, hp, 1);
    c.fillStyle = "#1607115c";
    c.fillRect(left, y + 3, hp, 1);
    for (const side of [-1, 1]) {
      const end = x + (side * w) / 2;
      c.fillStyle = iron ? "#ffe1a2" : "#c49b65";
      c.fillRect(end + (side < 0 ? -1 : 0), y, 1, 4);
      if (!iron) continue;
      c.fillRect(end + (side < 0 ? -3 : 1), y + 1, 2, 2);
    }
  }
  // The ribbon and the marks beside it share one screen position.
  // Protect the visible visor, including the lean of an actual recoil.
  function foeBar(view, e) {
    const at = view.project(
      e,
      e.plunder != null ? [2.286,2.176,2.648][e.plunder] : e.knell
        ? 3.038
        : e.boarder === 1
          ? 2.332
          : e.hollow != null
            ? [2.811, 2.914, 1.511][e.hollow] * (e.elite ? 1.166 : 1)
            : e.deep != null
              ? [2.211, 3.223, 5.181, 4.318][e.deep]
              : e.carapace
                ? e.kind === 1
                  ? 2.442
                  : 1.785
                : e.creature
                  ? [2.862, 2.398, 3.176][e.creature - 1]
                  : e.anchor
                    ? 2.97
                    : e.elite
                      ? 3.557
                      : 2.921,
    );
    const w =
      (e.knell
        ? 78
        : view.w < 650
          ? 34
          : 48 + 2 * Math.round(Math.min(6, Math.max(0, (view.h - 600) / 83)))) + (view.pc?.ink ? 8 : 0);
    const title =
      e.anchor || e.elite || e.knell || (e.buckler?.hp && FrostBulwark.ready(e)) || view.game.practice?.relay;
    const half = Math.max(w / 2 + 9, title ? 37 : 0);
    const top = title ? 21 : 4,
      bottom = e.buckler?.hp ? 14 : e.breach > 0 || e.strain ? 10 : 7;
    return { e, x: Math.round(at[0]), y: Math.round(at[1]), w, half, top, bottom };
  }

  function layout(view, visors) {
    const bars = [];
    const g = view.game;
    if (g.practice?.shooting) return bars;
    for (const e of g.enemies) {
      if (e.kind === 2 || e.hp <= 0) continue;
      if (g.range && !e.awake && e!==g.sight && e!==g.lock &&
          e!==view.underMouse && Math.hypot(e.x-g.h.x,e.z-g.h.z)>8.7) continue;
      const b = foeBar(view, e);
      if (b.x < -b.half || b.x > view.w + b.half || b.y < -b.bottom || b.y > view.h + b.top) continue;
      bars.push(b);
    }
    if (!bars.length) return bars;
    const used = visors.slice();
    bars.sort((a, b) => b.y - a.y);
    for (const b of bars) {
      const { half, top, bottom, x, y } = b;
      const overlap = (o, px, py) =>
        Math.abs(px - o.x) < o.w + half && py + bottom > o.y - o.size && py - top < o.y;
      const collisions = used.filter((o) => overlap(o, x, y));
      if (collisions.length) {
        const xs = [x],
          ys = [y];
        for (const o of used) {
          if (Math.abs(o.x - x) > half + o.w + 56 || o.y + top < y - 86 || o.y - o.size - bottom > y + 43)
            continue;
          xs.push(Math.floor(o.x - o.w - half), Math.ceil(o.x + o.w + half));
          ys.push(Math.floor(o.y - o.size - bottom), Math.ceil(o.y + top));
        }
        let cost = Infinity;
        for (const py of ys)
          for (const px of xs) {
            if (py < top || py >= view.h - bottom || px < half || px > view.w - half) continue;
            const dx = px - x,
              dy = py - y;
            if (Math.abs(dx) > 52 || dy > 26 || dy < -63) continue;
            const c = 1.5 * dx * dx + dy * dy * (dy > 0 ? 3 : 1);
            if (c >= cost || used.some((o) => overlap(o, px, py))) continue;
            cost = c;
            b.x = px;
            b.y = py;
          }
      }
      used.push({ x: b.x, y: b.y + bottom, w: half, size: top + bottom });
    }
    return bars;
  }

  // A clash can issue a direct hit, a riposte, reflected damage and
  // several echoes on the same frame. Use the nearest free space on each
  // row. Moving past an obstacle only exposes the next interval in that
  // direction, so the search cannot bounce between two adjacent helmets.
  function number(view, used, x, y, w, size, top) {
    const gap = 4;
    const left = w + gap,
      right = view.w - left;
    const floor = top + size,
      bottom = view.h - gap;
    if (x < -w || x > view.w + w || y < -size || y > view.h + size || left > right || floor > bottom) return;
    const aim = min(right, max(left, x));
    const home = min(bottom, max(floor, y));
    let cost = Infinity,
      bestX = aim,
      bestY = home;
    function row(py) {
      if (py < floor || py > bottom) return;
      const dy = py - home;
      const vertical = dy * dy * (dy > 0 ? 1.65 : 1);
      if (vertical >= cost) return;
      for (const dir of [-1, 1]) {
        let px = aim;
        while (px >= left && px <= right) {
          const dx = px - aim;
          const c = vertical + 1.24 * dx * dx;
          if (c >= cost) break;
          const start = px;
          for (const o of used) {
            if (py <= o.y - o.size - gap || py >= o.y + size + gap) continue;
            const reach = o.w + w + gap;
            if (px > o.x - reach && px < o.x + reach) px = o.x + dir * reach;
          }
          if (start !== px) continue;
          cost = c;
          bestX = px;
          bestY = py;
          if (px === aim) return;
          break;
        }
      }
    }
    row(home);
    if (cost > 0) {
      // The nearest clear baseline is either the desired one or flush
      // with the top or bottom of a label. Test only those boundaries.
      for (const o of used) {
        row(o.y - o.size - gap);
        row(o.y + size + gap);
      }
    }
    return { x: bestX, y: bestY, w, size };
  }

  return { clear, lose, wound, meter, ribbon, layout, number };
})();
if (typeof module !== "undefined") module.exports = FrostVitality;
