"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const V = require("../../js/frost/viewport");

test("desktop size is stable under OS scaling and the lens keeps its full aspect", () => {
  for (const [width, height, scale] of [
    [960, 600, 1],
    [1366, 768, 1],
    [1920, 1080, 1],
    [2048, 1152, 16 / 15],
    [2560, 1440, 4 / 3],
    [3440, 1440, 4 / 3],
    [3840, 2160, 2],
    [5120, 2880, 8 / 3],
    [7680, 4320, 4],
  ]) {
    const f = V.fit(width, height);
    assert.equal(f.scale, scale);
    assert.equal(f.w / f.h, width / height);
    assert(f.w >= Math.min(width, 1920) && f.h >= Math.min(height, 1080));
    assert.deepEqual(V.fit(width, height, false), { w: width, h: height, scale: 1 });
  }
});

test("world, UI blockers and construction clicks share one reference frame at fractional scales", () => {
  for (let i = 0; i < 801; i++) {
    const w = 1919 + i * 4,
      h = 1079 + i * 3;
    const { scale, w: width, h: height } = V.fit(w, h);
    const view = { uiScale: scale },
      target = {};
    const event = {
      clientX: 0.712 * w,
      clientY: 0.349 * h,
      type: "pointerdown",
      button: 2,
      pointerId: 32,
      shiftKey: true,
      deltaY: -1,
      target,
      preventDefault() {
        this.used = true;
      },
    };
    const p = V.pointer(view, event);
    if (scale === 1) assert.strictEqual(p, event);
    assert(Math.abs(p.clientX / width - 0.712) < 1e-9 && Math.abs(p.clientY / height - 0.349) < 1e-9);
    p.preventDefault();
    assert(
      event.used &&
        p.pointerId === 32 &&
        p.shiftKey &&
        p.button === 2 &&
        p.target === target &&
        p.deltaY === -1,
    );
    const rect = V.rect(view, {
      left: 0.712 * w,
      top: 0.349 * h,
      right: w,
      bottom: h,
      width: 0.288 * w,
      height: 0.651 * h,
    });
    assert.equal(rect.left, p.clientX);
    assert.equal(rect.top, p.clientY);
    assert(
      Math.abs(rect.top + rect.height - height) < 1e-8 && Math.abs(rect.left + rect.width - width) < 1e-8,
    );
  }
});
