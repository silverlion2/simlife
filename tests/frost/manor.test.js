"use strict";
// Run the same parcel assembler as the construction menu and district.
// Render buffers are enough to check streets, pitch and drawing budgets.
const { test } = require("node:test");
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm"),
  path = require("node:path");
const B = require("../../js/frost/borough"),
  D = require("../../js/frost/architect");
const ctx = vm.createContext({
  AbortController,
  Frost: require("../../js/frost/model"),
  FrostCivic: require("../../js/frost/civic"),
  FrostBorough: B,
  FrostArchitect: D,
  FrostFootways: require("../../js/frost/footways"),
  document: {
    createElement: () => ({
      getContext: () => ({
        putImageData() {},
        createImageData: (w, h) => ({ data: new Uint8Array(w * h * 4) }),
        fillRect() {},
        createRadialGradient: () => ({ addColorStop() {} }),
      }),
    }),
  },
});
for (const script of [
  "vendor/three-180.min",
  ...[
    "daylight",
    "art",
    "contours",
    "smith",
    "patina",
    "town",
    "land",
    "curtain-art",
    "manor",
    "parcels",
    "traffic",
    "quaywalk",
  ].map((name) => "js/frost/" + name),
]) {
  const file = path.resolve(__dirname, "../..", script + ".js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
}
const A = vm.runInContext("Art", ctx),
  { T, parcels: P, manor: M } = A;
const lot = (craft, c = 0, h = 1, r = 0) => ({
  at: B.index(7, 1),
  k: 1,
  l: 1,
  h,
  r,
  c,
  craft,
  risk: 0,
  priority: 1,
});
const { designs, fields } = D.families.house;

function scan(group, check = false) {
  let draws = 0,
    triangles = 0,
    high = 0,
    shape = 0,
    dye = 0;
  for (const mesh of group.children) {
    assert(mesh.isMesh);
    const {
      attributes: { color, position, normal, uv },
      index,
    } = mesh.geometry;
    draws++;
    triangles += index.count / 3;
    for (const attr of [color, position, normal, uv])
      if (attr) {
        assert.equal(attr.count, position.count);
        assert(attr.array.every(Number.isFinite));
      }
    for (let i = 0; i < position.count; i++) {
      high = Math.max(high, position.getY(i));
      const x = position.getX(i),
        z = position.getZ(i);
      assert(Math.max(Math.abs(x), Math.abs(z)) <= B.cell / 2 + 1e-5);
      for (let j = 0; j < 3; j++) {
        shape = (Math.imul(31, shape) + Math.round(position.array[i * 3 + j] * 8192)) | 0;
        dye = (Math.imul(31, dye) + Math.round(color.array[i * 3 + j] * 16384)) | 0;
      }
    }
    if (check) {
      // Catch collapsed cheeks, seam pinches and poisoned indexed faces.
      const a = new T.Vector3(),
        b = new T.Vector3(),
        c = new T.Vector3();
      for (let i = 0; i < index.count; i += 3) {
        a.fromBufferAttribute(position, index.getX(i));
        b.fromBufferAttribute(position, index.getX(i + 1));
        c.fromBufferAttribute(position, index.getX(i + 2));
        assert(b.sub(a).cross(c.sub(a)).lengthSq() > 1e-14);
      }
    }
  }
  return { draws, triangles, high, shape, dye };
}
function fitting(t, season = 1, check = false) {
  const before = structuredClone(t);
  const group = P.fitting(t, season);
  const data = scan(group, check);
  A.release(group);
  assert.deepEqual(t, before);
  assert(data.draws <= 7);
  assert(data.triangles < 9750);
  if (t.craft) assert(Math.abs(data.high - M.height(t)) < 0.017);
  return data;
}

test("Each house design, style slot and colour alters the rendered parcel without writing to its tenant", () => {
  const signatures = [];
  for (const [, craft, c] of designs) {
    assert(D.valid(1, craft));
    const t = lot(craft, c);
    const metrics = fitting(t, 1, true);
    signatures.push(metrics.shape);
    assert.deepEqual(fitting(t, 1), metrics);
  }
  assert.equal(new Set(signatures).size, designs.length);
  for (const [slot, [name, options]] of fields.entries()) {
    const variants = options.map((_, i) => {
      const t = lot(D.set("003244120", slot, i), 2, 17);
      const { shape, dye } = fitting(t);
      return [shape, dye].join("/");
    });
    assert.equal(new Set(variants).size, options.length, name);
  }
  const palettes = B.colors.map((_, i) => fitting(lot("303341240", i)));
  assert.equal(new Set(palettes.map((p) => p.shape)).size, 1);
  assert.equal(new Set(palettes.map((p) => p.dye)).size, B.colors.length);
  const advanced = fitting({ ...lot("300331222", 2, 19), l: 4, permit: 1 }, 0, true);
  assert(advanced.high > 7 && advanced.high < 9.3);
  const winter = lot("315242411", 5);
  assert.notEqual(fitting(winter, 1).shape, fitting(winter, 3).shape);
});

test("Fire effects and the working flue meet actual tiles for all 25 roof and ridge combinations", () => {
  const hit = (group, p) => {
    const ray = new T.Raycaster(new T.Vector3(p[0], 12, p[2]), new T.Vector3(0, -1, 0), 0, 13);
    const surface = ray.intersectObject(group, true)[0];
    assert(surface);
    return surface.point.y;
  };
  for (let pitch = 0; pitch < 5; pitch++)
    for (let crown = 0; crown < 5; crown++) {
      const craft = pitch + "05034" + crown + "43";
      for (const h of [1, 17]) {
        const t = lot(craft, pitch, h);
        const group = P.fitting(t, h === 1 ? 3 : 0);
        const fire = M.vent(t, true),
          stack = M.vent(t, false);
        const { high } = scan(group, true);
        assert(Math.abs(M.height(t) - high) < 0.017, craft);
        const gap = hit(group, fire) - fire[1];
        assert(gap >= -0.006 && gap <= 0.12, craft + " offset " + gap);
        if (crown !== 1) assert.equal(stack, null);
        else {
          assert(Math.abs(hit(group, stack) - stack[1]) <= 0.004);
          assert.equal(M.vent({ ...t, h: 0 }, false), null);
        }
        A.release(group);
      }
    }
});

test("Trade charters stay clear of the original and custom doors, fixed floors override all paid levels", () => {
  const single = lot("114343414", 0, 0);
  const plan = lot("104343414", 0, 0);
  assert.equal(M.height(single), M.height(plan));
  const bare = new A.Form();
  M.seal(bare, single);
  assert.equal(bare.parts.size, 0);
  for (const craft of [undefined, single.craft, plan.craft]) {
    const signs = [];
    for (let l = 2; l <= 4; l++)
      for (const permit of [1, 2]) {
        const t = { ...single, craft, l, permit };
        assert(B.deeds.valid(t));
        const form = new A.Form();
        M.seal(form, t);
        const shield = form.bake(),
          bounds = new T.Box3().setFromObject(shield);
        assert(bounds.max.x < -1.02 && bounds.min.x > -1.76);
        assert(bounds.min.y > 0.78 && bounds.max.y < 1.766);
        assert(bounds.max.z < B.cell / 2);
        signs.push(scan(shield, true).shape);
        A.release(shield);
        const data = fitting(t);
        if (craft === single.craft) assert.equal(M.height(t), M.height(single));
        if (craft === plan.craft) assert(Math.abs(data.high - M.height(plan) - 1.301 * (l - 1)) < 0.017);
        if (permit === 1) assert.notEqual(data.shape, fitting({ ...t, permit: 2 }).shape);
      }
    assert.equal(new Set(signs).size, 6);
  }
  assert.equal(M.height({ ...plan, l: 2, h: 19 }), M.height({ ...plan, l: 4, h: 0 }));
});

test("Changing a built house replaces only its own district block and respects the combat cutaway", () => {
  const tiles = B.initial().tiles;
  const at = B.index(7, 1);
  const edit = (op) => assert.equal(B.change(tiles, op, 3), "");
  edit({ ...B.place(at, 1), craft: designs[1][1] });
  const t = tiles.find((t) => t.at === at);
  t.h = 14;
  const city = P.assemble(tiles);
  const layer = city.userData;
  const block = () => layer.blocks.get(1).group;
  const top = () => {
    let y = 0;
    for (const { geometry, userData } of block().children) {
      const p = geometry.attributes.position;
      for (let i = 0; i < p.count; i++) if (userData.owners[i] === at) y = Math.max(y, p.getY(i));
    }
    return y;
  };
  function rebuild(veil = null) {
    const before = layer.version,
      prior = block();
    assert.equal(P.assemble(tiles, 0, city, { veil }), city);
    assert.equal(layer.version, before + 1);
    assert.notEqual(block(), prior);
    assert.equal(prior.parent, null);
    if (!veil) assert(Math.abs(top() - M.height(t)) < 0.017);
  }
  const v = layer.version;
  P.assemble(tiles, 0, city);
  assert.equal(layer.version, v);
  edit({ op: "finish", at, k: 1, r: t.r, c: t.c, craft: designs[4][1] });
  rebuild();
  for (const r of [1, 2, 3, 0]) {
    edit({ op: "finish", at, k: 1, r, c: t.c, craft: t.craft });
    rebuild();
  }
  edit({ op: "rise", at, permit: 1 });
  rebuild();
  rebuild(new Set([at]));
  assert(top() < 0.126);
  rebuild();
  A.release(city);
});

test("J approaches all four permit fronts, frames both fixtures, and falls back to a clear street", () => {
  const center = B.index(8, 5),
    tiles = B.initial().tiles;
  const place = B.point(center);
  const Foot = ctx.FrostFootways,
    Visit = vm.runInContext("FrostQuayWalk", ctx);
  const apply = (op) => assert.equal(B.change(tiles, op, 3), "");
  for (const op of B.avenue(8, 0, 8, 4)) apply(op);
  for (const at of B.around[center]) if (B.xy(at)[1] !== 4) apply(B.place(at));
  apply({ ...B.place(center, 1), craft: designs[2][1] });
  const t = tiles.find((t) => t.at === center);
  t.h = 14;
  apply({ op: "rise", at: center, permit: 1 });
  apply({ op: "rise", at: center });
  const net = B.network(tiles);
  const work = B.crew(net, 12);
  const grid = Foot.make(B.walking);
  grid.block(place.x, place.z, 1.3);
  const w = { grid: grid.finish(), quay: { net, work, life: new T.Group() }, frontage: center };
  const title = () => Visit.describe(w, { quay: center });
  assert.match(title()[0], /石港行馆.*I6.*工匠 3 级/);
  assert.match(title()[1], /安居 14/);
  for (let r = 0; r < 4; r++) {
    t.r = r;
    const p = Visit.arrival(w, center);
    const a = (r * Math.PI) / 2,
      sin = Math.sin(a),
      cos = Math.cos(a);
    assert((p.x - place.x) * sin + (p.z - place.z) * cos > 4.12);
    assert(Foot.clear(w.grid, p.x, p.z));
    assert(Foot.visible(w.grid, p, place, 2.337));
    const lens = new T.PerspectiveCamera(p.fov, 1.333, 0.05, 22);
    lens.position.set(p.x, 1.355 + Foot.floor(p.x, p.z), p.z);
    lens.rotation.set(p.pitch, p.yaw, 0, "YXZ");
    lens.updateMatrixWorld();
    const frame = (x, y, z) =>
      new T.Vector3(place.x + x * cos + z * sin, P.worldY + y, place.z + z * cos - x * sin).project(lens);
    for (const q of [
      [-1.641, 1.673, 1.451],
      [-0.879, 0.071, 1.611],
      [1.022, 1.762, 1.191],
    ]) {
      const v = frame(...q);
      assert(Math.abs(v.x) < 0.93 && Math.abs(v.y) < 0.991 && v.z > 0 && v.z < 1);
    }
    let found = false;
    w.z = p.z;
    Visit.find(w, (v, hit, radius, bias, margin) => {
      if (hit.quay !== center || bias !== -8) return;
      assert(Math.hypot(v.x - p.x, v.z - p.z) <= radius && Foot.visible(w.grid, p, v, margin));
      found = true;
    });
    assert(found);
  }
  t.r = 0;
  const wall = Foot.make(B.walking);
  wall.block(place.x, place.z, 1.3);
  wall.block(place.x, place.z + 3.654, 1.821, 1.704);
  w.grid = wall.finish();
  const rear = Visit.arrival(w, center);
  assert(rear.z < place.z && Foot.clear(w.grid, rear.x, rear.z));
});
