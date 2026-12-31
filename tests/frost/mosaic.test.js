"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const F = require("../../js/frost/model");
const K = require("../../js/frost/kits");
const W = require("../../js/frost/stitch");
const L = require("../../js/frost/road-silk");
const H = require("../../js/frost/heraldry");

const reload = (s) => F.load(JSON.stringify(s), s.time);
test("standard heraldry stays numeric and the original dragon import still works", () => {
  const n = H.unpack("fh-cm9w-e");
  assert.equal(typeof n, "number");
  assert.equal(H.name(H.read(n)), "游龙");
  assert.equal(H.ticket(n), "FH-CM9W-E");
  assert.equal(H.read(n).dots, undefined);
  assert.equal(H.unpack("FH-CM9W-E."), 0);
  for (let i = 1; i <= H.max; i += 37) {
    const d = H.read(i);
    assert.equal(H.encode(d), i);
    assert.equal(H.unpack(H.ticket(i)), i);
    assert(!H.valid(H.ticket(i)));
  }
});
test("a custom device keeps only its placement, finishes, and the exact hand-painted stitches", () => {
  let i = 0;
  for (const dots of [...W.samples, ...L.patterns, W.blank.slice(0, -1) + "7", "1".repeat(625)]) {
    for (let apply = 1; apply <= 7; apply++) {
      const d = {
        symbol: 0,
        division: i % 6,
        trim: i % 4,
        metal: i % 6,
        field: i % 8,
        counter: (i + 1) % 8,
        apply,
        dots,
      };
      const ticket = H.encode(d);
      assert.match(ticket, /^FH-[0-9A-Z]{4}-[0-9A-Z]\.WX1\.0[A-Za-z0-9_-]+$/);
      assert.equal(ticket.length, 10 + W.length);
      assert.equal(H.name(H.read(ticket)), "手绣");
      assert(H.valid(ticket));
      assert.equal(H.unpack(" " + H.ticket(ticket) + "\n"), ticket);
      assert.deepEqual(H.read(ticket), d);
      const copy = H.read(ticket);
      copy.dots = W.blank;
      copy.field = -1;
      assert.deepEqual(H.read(ticket), d);
      for (const place of [H.gate, H.cloth, H.shield])
        assert.equal(H.worn(ticket, place), apply & place ? ticket : 0);
      i++;
    }
  }
});
test("failed imports, arbitrary data and noncanonical or locked trim combinations cannot become devices", () => {
  const base = H.initial(),
    dots = W.samples[2],
    code = H.encode({ ...base, dots });
  const invalid = [
    code.slice(0, -1),
    code + "Z",
    code.toLowerCase(),
    code.replace("WX1.", "<svg"),
    code.replace(".WX", "/WX"),
    code.slice(0, -1) + (code.endsWith("A") ? "B" : "A"),
    code.slice(0, 9) + "." + W.encode({ dots, edge: 4 }),
    code.slice(0, 9) + "." + W.encode({ dots: W.blank, edge: 0 }),
    "FH-CM9W-E" + code.slice(9),
    code.slice(0, 9) + "." + code,
    code.replace(/^(FH-....-)./, (_, prefix) => prefix + "Z"),
    "FH-0000-0" + code.slice(9),
  ];
  const s = F.initial(9),
    g = new F.World(s);
  assert(K.save(g, 0, "一"));
  for (const raw of invalid) {
    assert(!H.valid(raw));
    assert(!H.unpack(raw));
    assert(!H.read(raw));
    assert(!H.ticket(raw));
    assert(!H.paint(g, raw));
    assert.equal(s.bastion.device, 0);
    const damaged = structuredClone(s);
    damaged.bastion.device = raw;
    assert.throws(() => reload(damaged), /存档格式/);
    damaged.bastion.device = 0;
    damaged.kits.plans[0].device = raw;
    assert.throws(() => reload(damaged), /存档格式/);
  }
  for (const bad of [null, W.blank, "", W.blank + "8", [], {}])
    assert.equal(H.encode({ ...base, dots: bad }), -1);
  assert.equal(H.encode({ ...base, dots, symbol: 1 }), -1);
});
test("changing one's flag after saving two kit designs never re-dyes a cloak or awards a regional pattern", () => {
  const g = new F.World(F.initial(55)),
    s = g.s;
  const money = s.stock.slice(),
    items = structuredClone(s.equip);
  const attr = JSON.stringify(g.attributes);
  s.stitch = { v: 1, dots: L.patterns[2], on: true, edge: 0 };
  const needle = H.encode({ ...H.initial(), dots: s.stitch.dots });
  assert(H.paint(g, needle));
  assert(K.save(g, 0, "雪月"));
  s.stitch.dots = W.samples[3];
  const changed = H.encode({ ...H.initial(), apply: 2, dots: s.stitch.dots });
  assert(H.paint(g, changed));
  assert(K.save(g, 1, "月蛾"));
  assert.equal(attr, JSON.stringify(g.attributes));
  const t = reload(s),
    again = new F.World(t);
  assert.equal(t.bastion.device, changed);
  assert(K.apply(again, 0, false));
  assert.equal(t.bastion.device, needle);
  assert.equal(t.stitch.dots, W.samples[3]);
  assert.equal(L.take(t, 2), null);
  assert(K.apply(again, 1, false));
  assert.equal(t.bastion.device, changed);
  assert.deepEqual(t.stock, money);
  // Both saved outfits point at the very same pieces. Only their membership bits changed.
  assert.deepEqual(
    t.equip,
    items.map((item) => ({ ...item, kit: 3 }))
  );
  assert(K.remove(again, 1));
  assert(K.remove(again, 0));
  assert.deepEqual(t.equip, items);
  assert.equal(attr, JSON.stringify(again.attributes));
  assert(again.enter(0));
  assert(!H.paint(again, needle));
});
const Art = { alloy: (metal) => ({ metal }), glaze: (ink) => ({ ink }) };
vm.runInNewContext(fs.readFileSync(require.resolve("../../js/frost/mosaic"), "utf8"), {
  Art,
  FrostStitch: W,
});
test("enamel, thread and icons keep their orientation even on the four corners of a round shield", () => {
  const { grid, inlay, icon } = Art.mosaic;
  const corners = "1" + "0".repeat(23) + "2" + "0".repeat(575) + "3" + "0".repeat(23) + "4";
  assert.deepEqual(
    Array.from(grid(corners).tiles, (p) => [p.x, p.y, p.ink]),
    [
      [-12, 12, 1],
      [12, 12, 2],
      [-12, -12, 3],
      [12, -12, 4],
    ]
  );
  for (const dots of [corners, "3".repeat(625), "120".repeat(208) + "4", ...W.samples, ...L.patterns]) {
    const { tiles, extent } = grid(dots);
    assert.equal(tiles.length, dots.replaceAll("0", "").length);
    assert(extent >= 12.5);
    assert(!/undefined|NaN/.test(icon(dots)));
    const painted = [];
    let faces = 0;
    const radius = 0.146,
      base = 0.321;
    const form = {
      face(material, points) {
        const [a, b, c] = points;
        for (const [x, y, z] of points) {
          assert(Math.hypot(x, y) < radius * 0.826 && z > base && z < base + 0.02);
        }
        const dx = b[0] - a[0],
          dy = b[1] - a[1],
          dz = b[2] - a[2];
        const ex = c[0] - a[0],
          ey = c[1] - a[1],
          ez = c[2] - a[2];
        assert(Math.hypot(dy * ez - dz * ey, dz * ex - dx * ez, dx * ey - dy * ex) > 1e-10);
        if (material.ink) {
          painted.push(material.ink);
          assert(dx * ey - dy * ex > 0);
        }
        faces++;
      },
    };
    inlay(form, { dots }, { metal: 1 }, radius, base);
    assert.deepEqual(
      painted,
      Array.from(tiles, (t) => parseInt(W.colors[t.ink].slice(1), 16))
    );
    assert(faces <= tiles.length * 9);
    if (tiles.length === 625) assert.equal(faces, 625 + 2 * 4 * 25);
  }
});

test("connected enamel pools share their crown and reflection along every internal join", () => {
  const variants = [
    ...W.samples,
    ...L.patterns,
    "12".repeat(313).slice(0, 625),
    ("1".repeat(25) + "0".repeat(25)).repeat(12) + "1".repeat(25),
    "0001111220010005710021".repeat(30).slice(0, 625),
  ];
  for (const dots of variants) {
    const corners = new Map(),
      tiles = Art.mosaic.grid(dots).tiles;
    let i = 0,
      joins = 0;
    const f = {
      face(p, points, uv, shade, normals) {
        if (!p.ink) return;
        const { x, y, ink, beside } = tiles[i++];
        assert.equal(normals.length, 4);
        const left = corners.get(x - 1 + "," + y);
        const above = corners.get(x + "," + (y + 1));
        for (let j = 0; j < 4; j++) {
          assert(Math.abs(Math.hypot(...normals[j]) - 1) < 1e-8);
          assert(normals[j][2] > 0.95 && shade[j] > 0.81 && shade[j] <= 1);
          assert(
            Math.hypot(points[j][0] - points[(j + 1) % 4][0], points[j][1] - points[(j + 1) % 4][1]) > 1e-4
          );
        }
        const c = points.map((pt, j) => [...pt, ...normals[j], shade[j]]);
        if (beside[3] === ink) {
          assert.deepEqual([c[0], c[3]], [left[1], left[2]]);
          joins++;
        }
        if (beside[2] === ink) {
          assert.deepEqual([c[2], c[3]], [above[1], above[0]]);
          joins++;
        }
        corners.set(x + "," + y, c);
      },
    };
    Art.mosaic.inlay(f, { dots }, { metal: 1 }, 0.282, 0.267);
    assert.equal(i, tiles.length);
    assert.equal(joins, tiles.reduce((n, t) => n + t.beside.filter((k) => k === t.ink).length, 0) / 2);
  }
});
