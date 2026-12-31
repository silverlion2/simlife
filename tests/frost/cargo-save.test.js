"use strict";
const F = require("../../js/frost/model"),
  K = require("../../js/frost/kits"),
  A = require("../../js/frost/arsenal"),
  B = require("../../js/frost/borough"),
  W = require("../../js/frost/stitch"),
  L = require("../../js/frost/lodge"),
  P = require("../../js/frost/quaypatterns");
const { metropolis } = require("./metropolis");
const assert = require("node:assert/strict");
function largest() {
  const g = metropolis(),
    s = g.s;
  assert(g.enter(4));
  for (const [store, max] of [
    [s.bag, K.carry],
    [s.kits.chest, K.capacity],
  ])
    while (store.length < max) {
      const i = store.length,
        slot = i % A.slots.length;
      const gear = g.roll({ ...A.blank(slot), tier: 3, plus: 20, base: 3100 + i, locked: true }, true);
      Object.assign(gear.imprint, { holes: 3, stones: [1, 2, 3], forged: true, polish: i % 5 });
      assert(A.validItem(gear));
      store.push(gear);
    }
  g.home();
  const plain = B.initial().tiles[0];
  const tiles = B.ground.map((at, i) => {
    const look = L.template(0);
    for (let j = 0; j < L.size && look.items.length < L.limit; j++) {
      const p = { k: 2, r: 0, at: j, c: i % 6 },
        candidate = { ...look, items: [...look.items, p] };
      if (!L.check(candidate)) look.items.push(p);
    }
    const k = at === B.gate || i % 4 === 0 ? 0 : 1;
    const body = k ? B.architect.furnish(P.prime("house").craft, look) : B.architect.empty;
    return { ...plain, k, at, craft: B.architect.decorate(body, W.stroke(W.blank, i, i, 1 + (i % 7))) };
  });
  s.civic.south = { ...B.initial(), tiles };
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  return s;
}

const { test } = require("node:test");
const R = require("../../js/frost/records");
const key = "frost.carry";
const vault = require("../../js/frost/vault")(F, key, false);
function verify(s) {
  const body = vault.pack(s),
    bytes = Buffer.byteLength(body);
  assert(bytes > 128 * 1024 && bytes < vault.maxBytes, "portable campaign size " + bytes);
  assert.deepEqual(vault.read(body, s.time), s);
  const files = new Map();
  const store = {
    getItem: (k) => files.get(k) ?? null,
    setItem: (k, v) => files.set(k, v),
    removeItem: (k) => files.delete(k),
  };
  const data = R.create(key, vault);
  assert.equal(data.read(store), null);
  data.prepare(s, s.time);
  assert(data.put(store, s));
  assert(data.pin(store, s, s.time, data.pinInfo(store)));
  for (let n = 1; n <= 5; n++) {
    s.time += R.span;
    assert(data.put(store, s));
    assert(data.automatic(store, s, s.time));
  }
  const copies = data.history(store, s.time);
  assert.equal(copies.length, 4);
  for (const entry of copies) {
    const other = data.choose(store, entry, s.time);
    assert.deepEqual(other.civic.south, s.civic.south);
    assert.deepEqual(other.bag, s.bag);
    assert.deepEqual(other.kits, s.kits);
    assert.deepEqual(other.gallery, s.gallery);
  }
  const old = structuredClone(s);
  const fresh = F.initial(s.time);
  data.replace(store, fresh, s, s.time);
  assert.deepEqual(vault.prior(store, s.time), old);
  data.replace(store, old, fresh, s.time);
  assert.deepEqual(F.load(store.getItem(key), s.time), old);
  assert.deepEqual(vault.prior(store, s.time), fresh);
  const used = [...files].reduce((total, [k, v]) => total + k.length + v.length, 0);
  assert(used < 4 * 1024 * 1024, "portable slot, history and rollback " + used);
  assert.throws(() => vault.read(" ".repeat(vault.maxBytes + 1), s.time));
  return { bytes, used };
}
test("a developed harbor with 195 glazed lots, full kits, receipts and per-house interiors can travel and roll back", () => {
  const s = largest();
  assert.equal(s.civic.south.tiles.length, 195);
  assert(
    s.civic.south.tiles
      .filter((t) => t.k === 1)
      .every((t) => B.architect.room(t.craft).items.length === L.limit)
  );
  verify(s);
});

const H = require("../../js/frost/gallery");
test("six indexed pictures fit the same history ring and travel independently of city drawings", () => {
  const s = largest();
  const other = F.initial(s.time);
  const plans = B.design(s.civic.south.tiles);
  for (let i = 0; i < H.count; i++) {
    const item = {
      place: "南堤街巷",
      subject: "烬誓骑士",
      day: i,
      frame: i % 3,
      medium: (i + 2) % 3,
      ink: "a+".repeat(H.length / 2),
    };
    assert(H.write(s, i, null, item, () => true));
  }
  assert.equal(H.total(s), H.count);
  assert.equal(H.total(other), 0);
  assert.deepEqual(B.design(s.civic.south.tiles), plans);
  assert(!JSON.stringify(plans).includes(s.gallery.works[0].ink));
  const { bytes, used } = verify(s);
  assert(bytes < 480 * 1024, "large transfer fixture left too little room for later unlocks");
  console.log(
    "Six paintings and city",
    bytes,
    "bytes. Storage with full checkpoint ring",
    used,
    "characters."
  );
});
test("portable scenes use a bounded local palette, without file paths or decoded media", () => {
  const n = H.width * H.height,
    rgba = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++)
    rgba.set(
      [i % H.width, (((i / H.width) | 0) * 255) / (H.height - 1), ((i * 17) % H.width) / 4 + 120, 255],
      4 * i
    );
  const src = rgba.slice();
  const work = H.pack(rgba);
  assert.equal(work.length, H.length);
  assert.equal(H.pack(rgba), work);
  assert.deepEqual(src, rgba);
  const out = H.unpack(work);
  let loss = 0;
  for (let i = 0; i < out.length; i++) loss += (out[i] - src[i]) ** 2;
  assert(Math.sqrt(loss / (3 * n)) < 9);
  assert.equal(H.unpack(work.slice(1)), null);
  assert.equal(H.unpack(work.slice(1) + "."), null);
  assert.throws(() => H.pack(rgba.subarray(0, 16)));
  for (let i = 0; i < n; i++) rgba.set(i % 2 ? [255, 200, 0, 255] : [5, 6, 7, 255], i * 4);
  assert.deepEqual(H.unpack(H.pack(rgba)), rgba);
  rgba.fill(255);
  assert.deepEqual(H.unpack(H.pack(rgba)), rgba);
  const current = F.initial(0);
  const past = structuredClone(current);
  delete past.gallery;
  assert.deepEqual(F.load(JSON.stringify(past), 0), current);
  const candidate = { place: "海岸", subject: "吞帆鳐", day: 2, medium: 1, frame: 0, ink: work };
  assert(!H.write(current, 0, null, candidate, () => false));
  assert.equal(H.get(current, 0), null);
  assert(H.write(current, 0, null, candidate, () => true));
  assert(!H.write(current, 0, null, candidate, () => true));
  assert(!H.write(current, 0, candidate, null, () => false));
  assert.throws(() =>
    H.write(current, 0, candidate, null, () => {
      throw Error("storage");
    })
  );
  assert.equal(H.get(current, 0), candidate);
  for (const bad of [
    { frame: 3 },
    { medium: -1 },
    { day: NaN },
    { day: "1" },
    { place: "<em>海岸</em>" },
    { subject: "\\n" },
    { subject: "阳".repeat(29) },
    { ink: work + "+" },
    { ink: "@" + work.slice(1) },
    { raw: "extra" },
  ]) {
    assert(!H.write(current, 1, null, { ...candidate, ...bad }, () => true));
    current.gallery.works[1] = { ...candidate, ...bad };
    assert.throws(() => F.load(JSON.stringify(current), 0));
    current.gallery.works[1] = null;
  }
  assert(H.write(current, 0, candidate, null, () => true));
  assert.deepEqual(current.gallery, H.initial());
  for (const invalid of [
    null,
    {},
    [],
    { v: 2, works: H.initial().works },
    { v: 1, works: [null] },
    { v: 1, works: [...H.initial().works, null] },
  ])
    assert.throws(() => F.load(JSON.stringify({ ...current, gallery: invalid }), 0));
});
