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
  return {
    cases,
    vertices,
    ...Object.fromEntries([...limits].map(([k, v]) => [k, v.map((n) => +n.toFixed(3))])),
  };
}
run(inspect, "Fitted helm and articulated shoulder bounds").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
