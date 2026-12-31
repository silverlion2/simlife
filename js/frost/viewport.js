"use strict";
// Camera, combat prompts and hit testing share a desktop measured in CSS
// units. OS scaling is already reflected in innerWidth and innerHeight.
// Keep the monitor's aspect at every size, including arbitrary ultrawides.
const FrostViewport = (() => {
  function fit(width, height, supported = true) {
    width = Math.max(1, width);
    height = Math.max(1, height);
    const scale = supported ? Math.max(1, Math.min(width / 1920, height / 1080)) : 1;
    return { w: width / scale, h: height / scale, scale };
  }
  function apply() {
    const screen = fit(
      innerWidth,
      innerHeight,
      CSS.supports("width", "1cqw") && CSS.supports("zoom", "1.25"),
    );
    const root = document.documentElement;
    const zoom = screen.scale > 1 ? String(screen.scale) : "";
    if (root.style.zoom !== zoom) root.style.zoom = zoom;
    root.classList.toggle("wide-desk", screen.scale > 1);
    return screen;
  }
  // Only events on the full-screen world canvas enter logical game
  // coordinates. DOM controls, including minimaps, stay in client pixels.
  function pointer(view, e) {
    const k = view.uiScale;
    if (!(k > 1)) return e;
    return {
      clientX: e.clientX / k,
      clientY: e.clientY / k,
      buttons: e.buttons,
      button: e.button,
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      type: e.type,
      timeStamp: e.timeStamp,
      shiftKey: e.shiftKey,
      ctrlKey: e.ctrlKey,
      altKey: e.altKey,
      deltaX: e.deltaX,
      deltaY: e.deltaY,
      target: e.target,
      currentTarget: e.currentTarget,
      preventDefault: () => e.preventDefault(),
    };
  }
  function rect(view, r) {
    const k = view.uiScale;
    if (!(k > 1)) return r;
    return {
      x: r.left / k,
      y: r.top / k,
      left: r.left / k,
      top: r.top / k,
      bottom: r.bottom / k,
      right: r.right / k,
      width: r.width / k,
      height: r.height / k,
    };
  }
  // Native element offsets and scrollTop use the element's logical units.
  function box(element) {
    return rect(
      { uiScale: Number(document.documentElement.style.zoom) || 1 },
      element.getBoundingClientRect(),
    );
  }

  // Find the closest clear position for a projected town sign. Only the
  // control moves. Its 3D doorway, citizen and world hit test stay put.
  function berth(x, y, width, height, stage, occupied) {
    const gap = 6;
    const right = stage.width - width - gap;
    const bottom = stage.height - height - gap;
    const startX = Math.max(gap, Math.min(right, x));
    const startY = Math.max(gap, Math.min(bottom, y));
    let cost = Infinity;
    let box;
    function tryAt(left, top) {
      const distance = (left - x) ** 2 + (top - y) ** 2;
      if (distance >= cost || left < gap || left > right || top < gap || top > bottom) return;
      for (const p of occupied) {
        if (
          left > p.left - width - gap &&
          left < p.right + gap &&
          top > p.top - height - gap &&
          top < p.bottom + gap
        )
          return;
      }
      box = { left, top, right: left + width, bottom: top + height };
      cost = distance;
    }
    tryAt(startX, startY);
    if (box) return box;
    // The nearest free point lies on a side or at the intersection of
    // two sides. Check corners too, where the handbook meets a long task.
    const cols = [startX],
      rows = [startY];
    for (const p of occupied) {
      cols.push(p.left - width - gap, p.right + gap);
      rows.push(p.top - height - gap, p.bottom + gap);
    }
    for (const left of cols) for (const top of rows) tryAt(left, top);
    return box;
  }

  function townSigns(hud) {
    const fixed = hud.querySelectorAll(
      "#status, #objective, #ribbon, #place, #chartLinks, #navigation, #expedition, #actions, #nav",
    );
    const signs = ["northSign", "enter", "smith", "postSign", "hail", "windSign"].map((id) => ({
      el: hud.querySelector("#" + id),
      anchor: id === "hail" ? 1 : 0.5,
      size: { width: 0, height: 0 },
    })).filter((item)=>item.el);
    let stage, barriers;
    function arrange() {
      if (!stage?.width || hud.hidden) return;
      const occupied = barriers.slice();
      for (const { el, anchor, size } of signs) {
        if (el.hidden || !size.width || !el.style.left || !el.style.top) continue;
        const x = parseFloat(el.style.left) - size.width / 2;
        const y = parseFloat(el.style.top) - size.height * anchor;
        const clear = berth(x, y, size.width, size.height, stage, occupied);
        const dx = clear ? Math.round(clear.left - x) : 0;
        const dy = clear ? Math.round(clear.top - y) : 0;
        const mx = dx ? dx + "px" : "";
        const my = dy ? dy + "px" : "";
        if (el.style.marginLeft !== mx) el.style.marginLeft = mx;
        if (el.style.marginTop !== my) el.style.marginTop = my;
        if (clear) occupied.push(clear);
      }
    }
    // Measure after actual layout changes (including new quest text and
    // the mini expedition). Panning only needs the projected coordinates.
    const observer = new ResizeObserver(() => {
      stage = box(hud);
      barriers = Array.from(fixed, box).filter((rect) => rect.width && rect.height);
      for (const sign of signs) sign.size = box(sign.el);
      arrange();
    });
    for (const el of [hud, ...fixed, ...signs.map((sign) => sign.el)])
      observer.observe(el, { box: "border-box" });
    return arrange;
  }
  return { fit, apply, pointer, rect, box, berth, townSigns };
})();
if (typeof module !== "undefined") module.exports = FrostViewport;
