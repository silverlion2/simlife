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
  return { fit, apply, pointer, rect, box };
})();
if (typeof module !== "undefined") module.exports = FrostViewport;
