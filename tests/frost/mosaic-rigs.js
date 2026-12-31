"use strict";
// Use the production actor builder. Inspect the enamel after it has
// passed through outfit selection, the articulated draw and impact poses.
const inspect = require("./hallmark-rigs");
async function checkMosaic() {
  await Art.ready();
  const A = FrostArsenal,
    H = FrostHeraldry,
    W = FrostStitch,
    L = FrostRoadSilk,
    T = THREE;
  const s = Frost.initial(0),
    stamp = JSON.stringify(s);
  const ensure = (ok, why) => {
    if (!ok) throw Error(why);
  };
  let outfits = 0,
    frames = 0,
    vertices = 0,
    largest = 0,
    blocked = 0,
    checks = 0;
  const tag = Math.fround(1.46);
  const honor = FrostBastion.prizes.findIndex(([, slot]) => slot === 9);
  const normal = new T.Vector3(),
    pos = new T.Vector3(),
    up = new T.Vector3(),
    dz = new T.Vector3();
  const mat = new T.Matrix4(),
    q = new T.Vector3();
  const ray = new T.Raycaster();
  const test = (id, skin, raised, part, mask, dots) => {
    const equip = s.equip.slice();
    equip[9] = A.styled({ ...equip[9], tier: id % 4 }, skin, id % 8);
    equip[0] = A.styled({ ...equip[0], tier: id % 4 }, id % 7, id % 8);
    const device = H.encode({
      ...H.initial(),
      dots,
      division: id % 6,
      trim: id % 4,
      metal: id % 6,
      apply: mask,
    });
    const regalia = { ...s.bastion, device, patina: 1, badges: raised ? 1 << honor : 0 };
    const actor = Art.warrior(-1, -1, equip, part, s.tide, { regalia, ...(part ? { part: 9 } : {}) });
    const { hitSurface } = actor.userData;
    const { geom, parts, draw } = hitSurface;
    const { finish, polish, position, rest } = geom.attributes;
    const faces = parts.filter((p) => finish.getX(p.offset / 3) === tag);
    const painted = !!(mask & H.shield);
    const msg = [id, skin, raised, part, mask].join("/");
    ensure(faces.length === (painted ? 1 : 0), "missing or split enamel " + msg + " " + faces.length);
    ensure(finish.array.every(Number.isFinite), "lost material order");
    if (!part) {
      let cape;
      actor.traverse((o) => {
        if (o.userData.inertia && o.userData.device !== undefined) cape = o;
      });
      ensure(cape && cape.userData.device === H.worn(device, H.cloth), "wrong cape " + msg);
    }
    if (painted) {
      const piece = faces[0];
      // A hit on a held shield uses the interception mesh, not a wound on
      // the body. Polearms block with the haft and paired blades cross.
      if (!part && id % 7 < 3)
        ensure(
          !actor.userData.worn.includes(piece) && actor.userData.catchers.includes(piece),
          "wrong impact slot " + msg
        );
      const start = piece.offset / 3,
        count = piece.p.length / 3,
        tiles = Art.mosaic.grid(dots).tiles;
      ensure(count === tiles.length * 4, "lost cells " + msg);
      ensure(geom.index.count === geom.index.array.length, "broken index count");
      const inv = new T.Matrix4();
      largest = Math.max(largest, position.count);
      for (let i = 0; i < count; i++) {
        const j = i + start;
        ensure(finish.getX(j) === tag, "glass index " + j);
        ensure(polish.getX(j) === 0, "glass inherited a metal treatment " + msg);
        ensure(Math.abs(normal.fromArray(piece.n, i * 3).length() - 1) < 0.00001, "surface normal");
        vertices++;
      }
      for (let i = 0; i < (part ? 1 : 6); i++) {
        if (!part)
          actor.userData.pose(
            {
              hp: 1,
              max: 1,
              x: 0.03 * i,
              z: 0.1 * i,
              angle: i * 0.16,
              walk: i * 0.36,
              cast: 0,
              combo: 1,
              swing: i < 3 ? 0.231 - i * 0.073 : 0,
              dash: i >= 4 ? 0.075 : 0,
              flash: 0,
              ...(i === 3
                ? {
                    reaction: {
                      span: 0.58,
                      life: 0.32,
                      hit: { force: 1.14, side: 0.79, forward: -0.81, yaw: 0.6, school: 0 },
                    },
                  }
                : {}),
            },
            i / 48
          );
        actor.updateMatrixWorld(true);
        inv.copy(actor.matrixWorld).invert();
        mat.multiplyMatrices(inv, piece.joint.matrixWorld);
        for (let j = 0; j < count; j += 11) {
          q.fromBufferAttribute(rest, j + start).applyMatrix4(mat);
          ensure(
            pos.fromBufferAttribute(position, j + start).distanceTo(q) < 0.00001,
            "detached enamel " + msg
          );
        }
        frames++;
        if (!part) continue;
        // Sight normal to the shield, through each tile centre. The
        // actual boss, sockets and bracing must stay behind the design.
        dz.set(0, 0, 1).transformDirection(piece.joint.matrixWorld);
        up.copy(dz).negate();
        for (let j = 0; j < count; j += 4) {
          q.set(0, 0, 0);
          for (let k = 0; k < 4; k++) q.add(pos.fromBufferAttribute(rest, start + j + k));
          q.multiplyScalar(0.25).applyMatrix4(piece.joint.matrixWorld).addScaledVector(dz, 0.9);
          ray.set(q, up);
          const hit = ray.intersectObject(draw, false)[0];
          if (!hit || finish.getX(hit.face.a) !== tag) blocked++;
          checks++;
        }
      }
    }
    outfits++;
    Art.release(actor);
  };
  for (const raised of [false, true]) {
    for (let skin = 0; skin < 3; skin++) {
      const id = skin + (raised ? 3 : 0);
      test(id, skin, raised, true, 7, id % 2 ? "1".repeat(625) : L.patterns[id]);
      test(id, skin, raised, false, 7, L.patterns[id]);
    }
  }
  for (let mask = 1; mask <= 7; mask++) test(mask - 1, mask % 3, false, false, mask, W.samples[mask % 4]);
  test(13, 2, true, false, 7, "12".repeat(312) + "3");
  ensure(blocked === 0, "other fittings cover " + blocked + " of " + checks + " cells");
  ensure(JSON.stringify(s) === stamp, "outfit test changed the save");
  return { outfits, frames, vertices, largest, blocked, checks };
}
inspect(checkMosaic, "Checked stitched, worn and plated devices").catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
