"use strict";
// Check the actual posed meshes on the wall and in the inspection case.
// No WebGL, frame timer or test-only path in the shipped renderer.
const run = require("./hallmark-rigs");
async function inspect() {
  await Art.ready();
  const W = FrostBastion, M = FrostGatewatch, V = THREE.Vector3;
  const check = (ok, reason) => { if (!ok) throw Error(reason); };
  const mounts = (root) => {
    const out = [];
    root.traverse((o) => { if (o.userData.head && o.userData.pose) out.push(o); });
    return out;
  };
  const measure = (body) => {
    const { head, crown, cheek, chin } = body.userData.head;
    const here = (h) => body.worldToLocal(head.localToWorld(new V(0, h, 0)));
    const top = here(crown), jaw = here(chin);
    const eye = here(cheek).distanceTo(jaw), length = top.distanceTo(jaw);
    const geom = body.userData.hitSurface.geom, { position, normal, finish } = geom.attributes;
    const colors = new Set(finish.array);
    check(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite), "non-finite actor");
    check(colors.has(Math.fround(1.12)) && colors.has(Math.fround(1.24)) && colors.has(-5) && colors.has(-1), "lost metal, links, hide or skin");
    check(eye > 0.11 && eye < 0.12 && length < 0.251, "oversized head");
    let sole = Infinity;
    for (let i = 0; i < position.count; i++) sole = Math.min(sole, position.getY(i));
    check(Math.abs(sole) < 0.000001, "boot sole detached from platform");
    const ratio = (top.y - sole) / length;
    check(ratio >= 7.35 && ratio < 7.55, "standing proportions " + ratio);
    const triangles = geom.index.count / 3;
    check(triangles < 28000, "overly dense uniform mesh " + triangles);
    return { eyeToChin: +eye.toFixed(4), heads: +ratio.toFixed(2), triangles };
  };
  const g = new Frost.World(Frost.initial(0), () => {}, () => 0.5);
  g.rank = 1;
  g.siege = W.begin(g);
  const empty = Art.defenses(g);
  check(!g.siege.muster && !mounts(empty).length, "no signed pay ledger");
  Art.release(empty);

  // This is an isolated geometric fixture. The campaign advances through
  // the actual settlements in gatewatch.test.js and gatewatch-pc.js.
  g.s.civic.edict = { watch: 6, ready: 6 };
  g.siege = W.begin(g);
  const preview = [];
  for (const id of [1, 4, 0]) {
    const post = M.post(g.s, id);
    const model = Art.parapet.preview(post);
    const [body] = mounts(model);
    check(body.name.includes(M.roles[post.role].name), "wrong review uniform");
    preview.push(measure(body));
    Art.release(model);
  }
  check(new Set(preview.map((p) => p.triangles)).size === 3, "roles differ only by dye");
  const identities = new Set();
  for (let id = 0; id < 6; id++) {
    const faces = new Set(), cuts = new Set();
    for (const role of [0, 1, 2]) {
      const model = Art.parapet.preview({ ...M.post(g.s, id), role });
      const [body] = mounts(model);
      const fit = measure(body);
      const { parts } = body.userData.hitSurface, { head } = body.userData.head;
      // Compare bind points before the hat rotates and casts its shadow.
      const cheek = parts.filter((p) => p.joint.parent === head).sort((a, b) => b.p.length - a.p.length)[0];
      const face = [fit.eyeToChin, cheek.p.length, Math.round(1e7 * cheek.p.reduce((s, n) => s + n * n, 0))].join("/");
      faces.add(face);
      identities.add(face);
      cuts.add(fit.triangles);
      Art.release(model);
    }
    check(faces.size === 1, "a new job changed a citizen's face");
    check(cuts.size === 3, "a new duty failed to change the uniform");
  }
  check(identities.size === 6, "townsfolk share the same face");
  const fort = Art.defenses(g);
  const actors = mounts(fort);
  check(actors.length === 6, "missing duty positions");
  const q = g.siege.muster;
  const banners = [];
  fort.traverse((o) => { if (o.userData.wave) banners.push(o); });
  check(banners.length === 6 && banners.every((f) => !f.visible), "signal hoisted without orders");
  for (const actor of actors) measure(actor);
  const archers = actors.filter((b) => b.userData.muzzle);
  check(archers.length === 3, "missing arbalests");

  // Track a moving enemy from three angles. Capture the exact release
  // step, prior to any recoil or visible advance of the missile.
  let releases = 0, frames = 0, worst = 0;
  for (const x of [-6.1, -2.9, 0.3, 3.4, 6.4]) {
    M.clear(q);
    for (const lane of q.lanes) {
      lane.flag = 2;
      for (const u of lane.crew) u.recovery = 0;
    }
    const e = { x, z: 3.4, hp: 1, kind: 0, lane: 1 };
    g.enemies = [e];
    for (let k = 0; k < 23; k++) {
      g.time += 1 / 60;
      e.x += 0.013;
      FrostQuarrel.frame(g.siege, g.enemies, 1 / 60);
      M.step(g, 1 / 60);
      fort.userData.advance(g.time, g.h);
      frames++;
      for (const p of q.flights) {
        if (p.age) continue;
        const mesh = Art.parapet.shot(p), tip = mesh.position.clone();
        if (p.log) {
          check(Math.abs(tip.y - M.timber.y) < 1e-6, "timber launched above cradle");
        } else {
          const station = archers.find((b) => Math.abs(b.getWorldPosition(new V()).x - p.u.x) < 1e-6);
          const end = station.userData.muzzle.getWorldPosition(new V());
          const error = tip.distanceTo(end);
          check(error < 1e-5, "detached bolt " + error);
          worst = Math.max(worst, error);
          releases++;
        }
        mesh.userData.advance();
        check(mesh.position.distanceTo(tip) < 1e-7, "advancing the drawing changed the flight");
        Art.release(mesh);
      }
    }
  }
  check(releases === 15, "missed release frames " + releases);
  for (const banner of banners) {
    check(banner.visible, "command absent");
    const { position, normal } = banner.children[0].geometry.attributes;
    banner.userData.wave(3.3);
    const old = position.array.slice();
    banner.userData.wave(3.9);
    const next = position.array;
    let pinned = 0, moved = 0;
    for (let k = 0; k < old.length; k += 3) {
      if (Math.abs(old[k]) < 1e-6) {
        check(old[k] === next[k] && old[k + 1] === next[k + 1] && old[k + 2] === next[k + 2], "loose seam");
        pinned++;
      } else if (Math.abs(old[k + 2] - next[k + 2]) > 0.023) moved++;
    }
    check(pinned && moved && normal.array.every(Number.isFinite), "frozen or folded signal");
    banner.userData.wave(3.3);
    check(old.every((v, k) => v === next[k]), "flag drift on a repeated frame");
  }
  g.siege.gates[0].hp = 0;
  fort.userData.advance(g.time, g.h);
  const seen = [];
  fort.traverseVisible((o) => { if (actors.includes(o)) seen.push(o); });
  check(seen.length === 4, "lost posts are still occupied");
  Art.release(fort);
  return { preview, citizens: identities.size, signals: banners.length, frames, releases, muzzleError: worst };
}
if (require.main === module)
  run(inspect, "Gate sentries and moving release points").catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = inspect;
