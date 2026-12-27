"use strict";
// Measure the armour on the live articulated knight, including the faces
// hidden by the helmet, not an approximation from the character selector.
// Keep helm/shoulder silhouettes separate from the moving feather, shield,
// weapon, clasp, heraldic tails and battle pose.
const run = require("./hallmark-rigs");
async function inspect() {
  await Art.ready();
  const { T } = Art,
    s = Frost.initial(0),
    A = FrostArsenal,
    L = FrostLikeness;
  const v = new T.Vector3(),
    dim = new T.Vector3();
  const wide = (b) => b.getSize(dim).x,
    high = (b) => b.getSize(dim).y;
  const limits = new Map();
  let cases = 0,
    vertices = 0;
  for (const badges of [0, 63])
    for (const [tier, crest] of [
      [0, 0],
      [3, 0],
      [3, 1],
      [3, 2],
      [3, 3],
    ]) {
      for (const style of crest ? [0] : [0, 1, 2])
        for (const helm of [0, 1, 2]) {
          const look = { ...L.base, helm, face: tier + style };
          const kit = s.equip.map((g, j) => A.styled({ ...g, tier }, j ? style : 0, 0));
          const regalia = { badges, patina: (tier + style + helm) % 4 };
          const tide = crest ? { crest, style: crest - 1 } : null;
          const actor = Art.warrior(-1, -1, kit, false, tide, { likeness: look, regalia });
          const rig = actor.userData;
          const chest = rig.mantle;
          const finish = rig.hitSurface.geom.attributes.finish;
          actor.updateMatrixWorld(true);
          const box = () => new T.Box3(),
            shell = box(),
            ornament = box(),
            face = box(),
            throat = box(),
            waist = box(),
            shoulders = box(),
            ribs = box(),
            feet = box();
          const check = (name, value, lo, hi) => {
            if (!(value > lo && value < hi))
              throw Error(name + " outside cut " + [badges, tier, style, crest, helm, value]);
            const list = limits.get(name) || [Infinity, -Infinity];
            limits.set(name, [Math.min(list[0], value), Math.max(list[1], value)]);
          };
          for (const p of rig.worn) {
            const slot = p.garment;
            if (![1, 3, 4, 5].includes(slot)) continue;
            vertices += p.p.length / 3;
            for (let j = 0; j < p.p.length; j += 3) {
              v.fromArray(p.p, j);
              const y = v.y;
              v.applyMatrix4(p.joint.matrixWorld);
              if (slot === 4) {
                ornament.expandByPoint(v);
                if (y >= -0.219 && y <= 0.239) shell.expandByPoint(v);
                const end = p.joint.userData.throat?.offset;
                if (helm && j < end && finish.getX((p.offset + j) / 3) === -1) face.expandByPoint(v);
              } else if (slot === 3) feet.expandByPoint(v);
              else if (slot === 5 && v.y > 1.794) shoulders.expandByPoint(v);
              else if (slot === 1 && p.joint === chest) {
                if (v.y >= 2.04 && Math.abs(v.x) < 0.124 && Math.abs(v.z) < 0.173) throat.expandByPoint(v);
                if (v.y > 1.37 && v.y < 1.52) waist.expandByPoint(v);
                if (v.y > 1.73 && v.y < 1.94) ribs.expandByPoint(v);
              }
            }
          }
          // Measure the rigid cap between chin and brow; the feather and horn
          // tips above that window do count towards the full horizontal span.
          if (helm === 0) check("closed profile", (shell.max.y - feet.min.y) / high(shell), 6.7, 7.13);
          else {
            check("face breadth", wide(face), 0.186, 0.25);
            check("standing", (face.max.y - feet.min.y) / high(face), 7.23, 7.78);
          }
          if (helm === 2) check("uncovered", wide(ornament), 0.211, 0.296);
          else if (crest) check("tide", wide(ornament), 0.383, 0.647);
          else if (badges) check("spiral crown", wide(ornament), 0.477, 0.645);
          else if (!style && tier === 3) check("tiered sallet", wide(ornament), 0.391, 0.487);
          else
            check(
              ["sallet", "feathers", "horns"][style],
              wide(ornament),
              [0.288, 0.406, 0.499][style],
              [0.427, 0.556, 0.675][style],
            );
          check("lining", shell.min.y - throat.max.y, -0.141, -0.004);
          check("taper", wide(waist) / wide(ribs), 0.761, 0.851);
          check(
            badges ? "harbor guard" : crest ? "fins" : "field guard",
            wide(shoulders),
            badges ? 0.787 : 0.735,
            badges ? 0.912 : crest ? 0.856 : 0.821,
          );
          cases++;
          Art.release(actor);
        }
    }
  // Read the hinge nodes packed into the live actor, in the chest's
  // local frame. A shield contact is allowed to unfold the rig; idling,
  // scrubbing backwards or a repaired state cannot leave it stuck open.
  const guard = new Frost.World(Frost.initial(0));
  const kit = s.equip.map((o) => A.styled(o, 0, 0));
  const actor = Art.warrior(-1, -1, kit, false, null, { regalia: { badges: 32, patina: 0 } });
  const rig = actor.userData,
    inverse = new T.Matrix4(),
    mat = new T.Matrix4();
  const parts = rig.hitSurface.parts.filter((p) => p.joint.userData.lateen != null);
  if (new Set(parts.map((p) => p.joint)).size !== 6) throw Error("unbound lateen hinge");
  const sheet = (elapsed) => {
    guard.time = 10 + elapsed;
    guard.art.parriedAt = 10;
    rig.pose(FrostFencing.pose(guard), 4.034, guard);
    actor.updateMatrixWorld(true);
    const bound = new T.Box3();
    inverse.copy(rig.mantle.matrixWorld).invert();
    const pose = [];
    for (const p of parts) {
      mat.multiplyMatrices(inverse, p.joint.matrixWorld);
      pose.push(...mat.elements);
      for (let j = 0; j < p.p.length; j += 3) bound.expandByPoint(v.fromArray(p.p, j).applyMatrix4(mat));
    }
    // All six pins remain behind the collar, off the helm and above
    // the belt. The base stance has no visible stretch or moving clasp.
    if (!(bound.min.y > 1.39 && bound.max.y < 2.438 && bound.max.z < -0.351 && bound.min.z > -0.99))
      throw Error("spar through plate " + JSON.stringify(bound));
    return { spread: wide(bound), pose };
  };
  const rest = sheet(-1);
  const frames = Array.from({ length: 26 }, (_, i) => sheet(i / 32));
  const lifted = Math.max(...frames.map((f) => f.spread));
  if (!(rest.spread > 0.775 && rest.spread < 0.925 && lifted > 1.277 && lifted < 1.38))
    throw Error("sail hinge " + [rest.spread, lifted]);
  for (let i = frames.length - 1; i >= 0; i--) {
    const after = sheet(i / 32).pose,
      ref = i === 0 || i === frames.length - 1 ? rest.pose : frames[i].pose;
    if (!after.every((n, j) => Math.abs(n - ref[j]) < 1e-6)) throw Error("lateen changed on seek " + i);
  }
  Art.release(actor);
  // Turn the shield around the real wrap. Use the same entry actors as
  // the game and keep the inside edge off the belt buckle when at rest.
  const point = new T.Vector3(),
    axis = new T.Vector3(),
    grip = new T.Vector3(),
    anchor = new T.Vector3();
  let wrists = 0,
    inside = Infinity,
    low = Infinity;
  for (const style of [0, 1, 2])
    for (const form of [0, 1, 2, 4]) {
      const temp = Frost.initial(0);
      const worn = temp.equip.map((g, j) => A.styled({ ...g, tier: 3 }, j ? style : form, 0));
      const subject = Art.muster.dress({ s: temp }, { worn, portrait: { ...L.base, helm: 0 } });
      const rig = subject.userData,
        board = rig.buckler;
      const { parts, geom } = rig.hitSurface;
      const metal = parts.filter((p) => p.joint === board);
      if (!metal.length || rig.boardSkin !== style)
        throw Error("shield skin " + [style, form, rig.boardSkin]);
      const p = geom.attributes.position.array;
      const wrap = board.parent.children.find(
        (o) => o !== board && Math.abs(o.position.y + Art.physique.body.forearm) < 0.002,
      );
      const ready = new T.Matrix4();
      if (!wrap) throw Error("shield fist missing");
      for (const [k, blend] of [0, 0.24, 0.71, 1, 1, 0.3, 0].entries()) {
        rig.pose(
          {
            x: 0,
            z: 0,
            angle: 0,
            hp: 100,
            max: 100,
            walk: 0,
            cast: 0,
            combo: 0,
            swing: 0,
            dash: 0,
            flash: 0,
            stun: 0,
            pierRelax: blend,
            atEase: k === 4 ? 0.91 : 0,
          },
          k === 6 ? 0 : 0.45 * k,
        );
        subject.updateMatrixWorld(true);
        grip.set(0, 0, -Art.craft.gripDepth).applyMatrix4(board.matrixWorld);
        wrap.getWorldPosition(anchor);
        if (grip.distanceTo(anchor) > 1e-5)
          throw Error("open shield grip " + [form, style, k, grip.distanceTo(anchor)]);
        board.getWorldDirection(axis);
        if (blend === 1 && axis.x < 0.423)
          throw Error("shield still across body " + [form, style, k, axis.x]);
        if (!k) ready.copy(board.matrixWorld);
        if (
          k === 6 &&
          !board.matrixWorld.elements.every((n, index) => Math.abs(n - ready.elements[index]) < 1e-5)
        )
          throw Error("shield did not return " + [form, style, axis.x]);
        if (blend === 1 && axis.x > 0.817) throw Error("edge on " + [form, style, k, axis.x]);
        for (const part of metal)
          for (let j = part.offset; j < part.offset + part.p.length; j += 3) {
            point.fromArray(p, j);
            low = Math.min(low, point.y);
            if (blend === 1 && point.y > 0.79 && point.y < 1.44)
              inside = Math.min(inside, point.x * Math.cos(0.136) - point.z * Math.sin(0.136));
          }
        wrists++;
      }
      Art.release(subject);
    }
  if (!(inside > 0.013 && inside < 0.45 && low > 0.31 && low < 1))
    throw Error("belt and shield clearance " + [inside, low]);
  return {
    wrists,
    inside,
    low,
    lateen: [rest.spread, lifted],
    cases,
    vertices,
    ...Object.fromEntries([...limits].map(([k, v]) => [k, v.map((n) => +n.toFixed(3))])),
  };
}
run(inspect, "Fitted helm and articulated shoulder bounds").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
