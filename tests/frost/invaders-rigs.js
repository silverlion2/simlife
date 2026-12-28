"use strict";
// Exercise the public, read-only renderer against the same campaign and
// siege clock as the desktop page, including the handoff between waves.
const { beginner } = require("./winter-run");

async function inspect({ context, open, check }) {
  await context.route("**/js/frost/play.js", route => route.fulfill({ body: "", contentType: "text/javascript" }));
  const page = await open();
  const stats = await page.evaluate(async save => {
    await Art.ready();
    Art.configure(true);
    const T = THREE, A = Art.invaders, S = FrostSally;
    const g = new Frost.World(save, () => {}, () => 0.41);
    const d = { life: new T.Group(), pose: { h: 86 }, view: { feedback: 1, w: 1280, h: 720, software: true } };
    const other = new T.Group();
    d.life.add(other);
    const ensure = (b, msg) => { if (!b) throw Error(msg); };
    const stage = [], foes = new Map(), shots = new Map(), attacks = new Set();
    let impales = 0, deaths = 0, launches = 0, heaviest = 0, wakes = 0;
    const eventKinds = new Set(), metrics = [];
    function stateOf(r) {
      return JSON.stringify([r.foes, r.shots, r.events], (k, v) =>
        (k === "target" || k === "source") && v && typeof v === "object" ? [v.id, v.at] : v);
    }
    function finite(m) {
      for (const mesh of m.lists) {
        ensure(mesh.count <= mesh.instanceMatrix.count, "overwritten instance buffer");
        for (const a of [mesh.instanceMatrix, mesh.geometry.attributes.ink, mesh.instanceColor]) if (a)
          for (let i = 0, n = mesh.count * a.itemSize; i < n; i++)
            ensure(Number.isFinite(a.array[i]), "non-finite effect");
      }
    }
    for (const rank of [1, 2]) {
      const r = S.create(g, rank);
      if (rank === 2 && !r) break;
      ensure(r, "missing city");
      let calls = 0, elapsed = 0;
      while (S.active(r) && r.time < 280) {
        if (r.phase === "plan") {
          for (let i = 0; i < 3; i++) A.step(d, r, 0);
          ensure(d.invaders.rigs.length === 3, "missing species");
          ensure(d.invaders.lists.every(m => !m.count), "stale volley");
          ensure(S.start(g, r), "wave not started");
        }
        const dt = S.tick(g, r, 1 / 8);
        const state = stateOf(r);
        const now = performance.now();
        A.step(d, r, dt);
        elapsed += performance.now() - now;
        calls++;
        const m = d.invaders;
        ensure(state === stateOf(r), "simulation mutation");
        ensure(m.bodies.size === r.foes.length && m.root.parent === d.life, "foe ownership");
        ensure(d.life.children.length === 2, "foreign object removed");
        heaviest = Math.max(heaviest, m.bodies.size);
        for (const e of r.foes) {
          const row = m.bodies.get(e.id);
          if (e.hp > 0 && !e.landing && !foes.has(e.kind)) foes.set(e.kind, structuredClone(e));
          if (e.action) attacks.add(e.kind);
          if (!e.hp && row.group.visible) deaths++;
          if (e.landing && e.y < -0.43 && m.vfx.rings.count) wakes++;
          ensure(row.group.position.equals(e) && row.group.rotation.y === e.yaw, "root pose mismatch");
          ensure(row.base.kind === e.kind, "species changed");
          if (row.arrows.size) {
            impales++;
            for (const pin of row.arrows.values())
              ensure(Number.isFinite(pin.world.y) && pin.joint, "invalid arrow seat");
          }
        }
        for (const p of r.events) eventKinds.add(p.kind);
        for (const p of r.shots) {
          shots.set(p.kind, structuredClone(p));
          const ink = p.kind === "shell" ? m.vfx.shells : m.vfx.bolts;
          const i = r.shots.filter(q => (q.kind === "shell") === (p.kind === "shell")).indexOf(p);
          const pos = new T.Vector3().fromArray(ink.instanceMatrix.array, i * 16 + 12);
          if (p.kind === "shell" || ![...m.bodies.values()].some(r => r.arrows.size))
            ensure(ink.count > i && pos.distanceTo(p) < 0.0001, "projectile left trajectory");
          launches++;
        }
        finite(m);
        if (r.foes.length && calls % 11 === 0) {
          const frozen = m.lists.map(o => Array.from(o.instanceMatrix.array.slice(0, o.count * 16)));
          A.step(d, r, 0);
          ensure(JSON.stringify(frozen) === JSON.stringify(m.lists.map(o =>
            Array.from(o.instanceMatrix.array.slice(0, o.count * 16)))), "paused drift");
        }
      }
      ensure(!S.active(r), "test defense did not end");
      stage.push([rank, r.phase, calls, +(elapsed / calls).toFixed(3)]);
      S.dispose(r);
    }
    ensure(foes.size === 3 && deaths && impales && launches, "missing articulated target or ordnance");
    ensure(wakes && attacks.size === 3 && shots.size === 3, "missing landing, attack or ammunition");
    const r = { phase: "live", time: 0, foes: [], events: [], shots: [] };
    for (let i = 0; i < 18; i++) {
      const kind = i < 10 ? 0 : i < 16 ? 1 : 2;
      r.foes.push({ ...foes.get(kind), id: 300 + i, x: (i % 6 - 2.5) * 4, z: (Math.floor(i / 6) - 1) * 5,
        y: 0.1, moved: 3 + i * 1.327, yaw: Math.PI * i / 8, action: null, hit: 0, stun: 0 });
    }
    A.step(d, r, 0);
    for (const span of [86, 37, 6]) {
      d.pose.h = span;
      const costs = [];
      for (let i = 0; i < 30; i++) {
        r.time += 1 / 30;
        for (const e of r.foes) e.moved += 0.072;
        const start = performance.now();
        A.step(d, r, 1 / 30);
        costs.push(performance.now() - start);
      }
      let draws = 0, triangles = 0;
      d.invaders.root.traverseVisible(o => {
        if (!o.isMesh) return;
        draws++;
        triangles += (o.geometry.index?.count || o.geometry.attributes.position.count) / 3;
        for (const a of Object.values(o.geometry.attributes)) ensure(a.array.every(Number.isFinite), "invalid skin");
      });
      if (span === 86) ensure(triangles < 50000, "strategic mesh budget");
      const counts = d.invaders.rigs.map(b => [b.full.count, b.far.count, b.far.indices.length / 3]);
      ensure(draws <= 37 && draws >= 36 && (span < 10 || triangles < 165000), "draw budget " + [draws, triangles, counts]);
      costs.sort((a, b) => a - b);
      metrics.push([span, draws, triangles, +costs[15].toFixed(3)]);
    }
    const m = d.invaders;
    const first = [...m.bodies.values()].map(o => o.high.attributes.position.array.slice());
    r.foes.reverse();
    d.view.feedback = 0;
    A.step(d, r, 0);
    d.view.feedback = 1;
    A.step(d, r, 0);
    for (const [i, obj] of [...m.bodies.values()].entries())
      ensure(first[i].every((x, j) => x === obj.high.attributes.position.array[j]), "sibling pose leak");
    r.foes.reverse();
    const sizes = m.rigs.map(b => [b.full.count, b.far.indices.length / 3, b.distant.indices.length / 3]);
    // Freeze three trained shells at the launch tick. The exposed, tilted
    // muzzle, not the centre of the snail, is the origin of the arc.
    const snail = r.foes[15];
    let error = 0;
    for (const pitch of [-0.49, -0.206, 0.068]) {
      snail.action = { kind: "shoot", t: 0.82, wind: 0.82, span: 1.27, pitch };
      r.time += 0.05;
      A.step(d, r, 0.05);
      const b = m.rigs[1].model.userData.muzzles[0];
      const muzzle = b.getWorldPosition(new T.Vector3());
      const reach = 0.659 * (0.334 + 1.29 * Math.cos(pitch));
      const axis = new T.Vector3(reach * Math.sin(snail.yaw), 0.659 * (1.632 - 1.29 * Math.sin(pitch)),
        reach * Math.cos(snail.yaw));
      error = Math.max(error, axis.distanceTo(muzzle));
    }
    ensure(error < 0.00001, "unseated mortar " + error);
    const footCount = m.vfx.soot.count;
    r.events.push({ id: 521, time: r.time - 0.085, kind: "burst", x: 1, y: 1.32, z: 0, source: "shell" });
    A.step(d, r, 0);
    ensure(m.vfx.soot.count && m.vfx.chips.count, "invisible burst");
    d.view.feedback = 0;
    A.step(d, r, 0);
    ensure(m.vfx.soot.count === footCount && !m.vfx.chips.count && m.vfx.glow.count, "reduced feedback obscured burst");
    // Occupancy in three oblique projections guards against detached claws
    // or an entire line of legs disappearing in the overview. Sample the
    // full pose and both reductions with exactly the same orientation.
    function compare(row, angle, pitch) {
      const model = row.high.attributes.position, a = new T.Vector3(), box = new T.Box3();
      const rot = new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch, angle, 0));
      const x = new Float32Array(model.count), y = x.slice();
      for (let i = 0; i < model.count; i++) {
        a.fromBufferAttribute(model, i).applyMatrix4(rot);
        box.expandByPoint(a);
        x[i] = a.x;
        y[i] = a.y;
      }
      const w = 80, k = (w - 3) / Math.max(box.max.x - box.min.x, box.max.y - box.min.y);
      for (let i = 0; i < x.length; i++) {
        x[i] = 1 + k * (x[i] - box.min.x);
        y[i] = 1 + k * (y[i] - box.min.y);
      }
      const mask = ({ ids, indices }) => {
        const out = new Uint8Array(w * w);
        function sample(i) { return ids ? ids[indices[i]] : indices[i]; }
        for (let j = 0; j < indices.length; j += 3) {
          const a = sample(j), b = sample(j + 1), c = sample(j + 2);
          const x0 = x[a], y0 = y[a], x1 = x[b], y1 = y[b], x2 = x[c], y2 = y[c];
          const top = Math.ceil(Math.min(y0, y1, y2)), bottom = Math.max(y0, y1, y2);
          const left = Math.ceil(Math.min(x0, x1, x2)), right = Math.max(x0, x1, x2);
          for (let v = top; v <= bottom; v++) for (let u = left; u <= right; u++) {
            const ab = (x1 - x0) * (v - y0) - (y1 - y0) * (u - x0);
            const bc = (x2 - x1) * (v - y1) - (y2 - y1) * (u - x1);
            const ca = (x0 - x2) * (v - y2) - (y0 - y2) * (u - x2);
            if ((ab <= 0 && bc <= 0 && ca <= 0) || (ab >= 0 && bc >= 0 && ca >= 0)) out[v * w + u] = 1;
          }
        }
        return out;
      };
      const full = mask(row.base.full);
      return [row.base.far, row.base.distant].map(level => {
        const image = mask(level);
        let common = 0, union = 0;
        for (let i = 0; i < full.length; i++) {
          common += full[i] & image[i];
          union += full[i] | image[i];
        }
        return Math.round(1000 * common / union);
      });
    }
    const overlap = [];
    for (const id of [300, 310, 316]) for (const [yaw, pitch] of [[1.43, 0.31], [-0.71, 0.88], [0.19, 1.37]]) {
      const scores = compare(m.bodies.get(id), yaw, pitch);
      ensure(scores[0] >= 890 && scores[1] >= 810, "collapsed silhouette " + scores);
      overlap.push(scores);
    }
    for (const base of m.rigs) if (base.kind !== 1) {
      ensure(base.tips.length === 6, "missing walking leg");
      for (const point of base.tips) for (const level of [base.far, base.distant]) {
        const vertex = level.ids.indexOf(point / 3);
        ensure(vertex >= 0 && level.indices.includes(vertex), "unplanted toe " + point);
      }
    }
    const watched = new Map();
    function watch(o) { watched.set(o, 0); o.addEventListener("dispose", () => watched.set(o, watched.get(o) + 1)); }
    for (const row of m.bodies.values()) { watch(row.low); watch(row.high); watch(row.reduced); }
    for (const mesh of m.lists) { watch(mesh.geometry); watch(mesh.material); watch(mesh); }
    for (const b of m.rigs) watch(b.surface.geom);
    A.drop(d);
    A.drop(d);
    ensure(d.life.children.length === 1 && d.life.children[0] === other && !d.invaders, "unreleased district");
    ensure([...watched.values()].every(n => n === 1), "dispose count " + [...watched.values()]);
    return { stage, shots: [...shots.keys()], attacks: [...attacks], impales, deaths, launches, heaviest, wakes,
      events: [...eventKinds], metrics, sizes, overlap, error, tips: m.rigs.map(b => b.tips.length), footCount, released: watched.size };
  }, beginner().s);
  console.log("South Quay creatures and ordnance", stats);
  check();
}
if (require.main === module)
  require("./pc-fixture")("invaders-rigs", inspect, { rig: true }).catch(e => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { inspect };
