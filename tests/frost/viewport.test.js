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

test("town signs find the closest open point even at the corner of the journal and the quest", () => {
  const stage = { width: 124, height: 83 };
  const signs = [
    { left: 0, top: 0, right: 42, bottom: 38 },
    { left: 1, top: 40, right: 68, bottom: 54 },
    { left: 98, top: 0, right: 124, bottom: 30 },
    { left: 77, top: 62, right: 124, bottom: 83 },
  ];
  // Exhaust the pixel grid independently of the candidate-edge algorithm.
  const w = 18,
    h = 10,
    space = [];
  function clear(x, y) {
    return signs.every(
      (p) => x >= p.right + 6 || x + w <= p.left - 6 || y >= p.bottom + 6 || y + h <= p.top - 6,
    );
  }
  for (let y = 6; y <= stage.height - h - 6; y++)
    for (let x = 6; x <= stage.width - w - 6; x++) if (clear(x, y)) space.push([x, y]);
  for (let y = -8; y <= 96; y += 3) {
    for (let x = -4; x <= 132; x += 3) {
      let best = Infinity;
      for (const [left, top] of space) best = Math.min(best, (left - x) ** 2 + (top - y) ** 2);
      const b = V.berth(x, y, w, h, stage, signs);
      assert.ok(b && clear(b.left, b.top));
      assert.equal((b.left - x) ** 2 + (b.top - y) ** 2, best);
      assert.equal(b.right - b.left, w);
      assert.equal(b.bottom - b.top, h);
      assert.deepEqual(V.berth(b.left, b.top, w, h, stage, signs), b);
    }
  }
  assert.equal(V.berth(4, 10, 124, 83, stage, signs), undefined);
});

test("fractional monitor scaling preserves the nearest free side of a sign", () => {
  for (let zoom = 100; zoom <= 300; zoom++) {
    const view = { uiScale: zoom / 100 };
    const barrier = V.rect(view, {
      left: 684.25,
      top: 0,
      right: 1000,
      bottom: 800,
      width: 315.75,
      height: 800,
    });
    const w = 104.75 / view.uiScale,
      h = 26 / view.uiScale;
    const clear = V.berth(barrier.left - w, 42, w, h, { width: 960, height: 540 }, [barrier]);
    assert.equal(clear.left, barrier.left - w - 6);
    assert.equal(clear.top, 42);
  }
});
