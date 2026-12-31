"use strict";
// Exercise live joints and actual post-IK vertices. Includes a direction
// reversal, a sprint, every attack in the combo, recoil and a held frame.
const run = require("./hallmark-rigs");

async function inspect() {
  await Art.ready();
  const A = FrostArsenal,
    H = FrostHallmark,
    T = THREE;
  const kit = Frost.initial(0).equip;
  const mail = [[1.363,.663,.741],[1.451,.652,.757],[1.595,.706,.783],[1.757,.747,.81],[1.914,.761,.827],[1.991,.724,.797]];
  const report = {
    frames: 0,
    rigs: 0,
    hinges: 0,
    bezels: 0,
    bows: 0,
    bowTurn: 0,
    hooks: 0,
    clearance: Infinity,
    frozen: 0,
    clasp: 0,
    warp: 0,
    leak: 0,
    obstruction: "",
    ground: 100,
    drift: 0,
    move: 0,
    turn: 0,
    left: 0,
    right: 0,
    mail: 0,
    skull: 0,
    case: "",
    low: 100,
    base: 0,
    nape: 0,
    extension: 0,
    lift: 1,
    neckFrames: 0,
    widest: 0,
    narrowest: 2,
    collar: "",
  };
  const ensure = (condition, detail) => {
    if (!condition) throw Error(detail);
  };
  // Look into the back of the actual quiver, just off the centre of
  // the stone. A standard front-facing brooch buries its inlay in the tube.
  function bezel(data, starter = false) {
    const q = data.mantle.getObjectByName("Quiver");
    const { geom, parts } = data.hitSurface;
    const ray = new T.Ray(new T.Vector3(0.004, 0.009, -0.3), new T.Vector3(0, 0, 1));
    const sample = new T.Vector3(), normal = sample.clone();
    const face = [sample.clone(), sample.clone(), sample.clone()];
    let front = Infinity, finish = 0, facing = 0;
    for (const part of parts) {
      if (part.joint !== q) continue;
      for (let i = part.indexStart; i < part.indexStart + part.indexCount; i += 3) {
        for (let j = 0; j < 3; j++) face[j].fromArray(part.p, geom.index.getX(i + j) * 3 - part.offset);
        if (!ray.intersectTriangle(...face, false, sample) || sample.z >= front) continue;
        front = sample.z;
        finish = geom.attributes.finish.getX(geom.index.getX(i));
        facing = T.Triangle.getNormal(...face, normal).z;
      }
    }
    ensure(front < -0.135 && facing < -0.75, "reversed quiver setting " + [front, facing]);
    ensure(starter ? finish > 1.3 && finish < 1.5 : finish > 1.5, "hidden quiver inlay " + finish);
    report.bezels++;
  }
  const plain = kit.slice();
  plain[0] = A.styled(kit[0], 3, 0);
  const archer = Art.contours.actor(() => Art.warrior(-1, -1, plain, false, null));
  bezel(archer.userData, true);
  Art.release(archer);
  // Shoot through the actual distal faces of each bow-case attachment.
  // A centreline cannot catch a tab ending just above a curled cloak edge.
  function harnessProbe(data, cloth) {
    const housing = data.mantle.getObjectByName("Quiver");
    ensure(housing, "missing bow case");
    bezel(data);
    const tips = [null, null];
    for (const { joint, p } of data.worn) {
      if (joint !== housing) continue;
      for (let i = 0; i < p.length; i += 3) {
        const end = new T.Vector3().fromArray(p, i);
        const side = Number(end.y > 0);
        if (end.z > (tips[side]?.z ?? 0.18)) tips[side] = end;
      }
    }
    ensure(tips.every(Boolean), "missing harness fittings");
    const { index, attributes } = cloth.geometry;
    const trace = new T.Ray();
    const relative = new T.Matrix4();
    const tip = new T.Vector3(),
      hit = tip.clone();
    const points = [tip.clone(), tip.clone(), tip.clone()];
    return (id) => {
      relative.copy(cloth.matrixWorld).invert().multiply(housing.matrixWorld);
      for (const end of tips) {
        tip.copy(end).applyMatrix4(relative);
        trace.direction.set(0, 0, 1).transformDirection(relative);
        trace.origin.copy(tip).addScaledVector(trace.direction, -0.24);
        let crossed = false;
        for (let i = 0; i < index.count && !crossed; i += 3) {
          for (let j = 0; j < 3; j++) points[j].fromBufferAttribute(attributes.position, index.getX(i + j));
          const touch = trace.intersectTriangle(points[0], points[1], points[2], false, hit);
          crossed = touch && hit.distanceTo(trace.origin) <= 0.24;
        }
        ensure(crossed, "floating quiver attachment " + id + " y=" + end.y);
        report.hinges++;
      }
    };
  }
  // Inspect the drawn faces after the real close guard and walking IK.
  // At rest a straight string must clear both the pauldron and the shield.
  function bowClearance(actor, armour, name) {
    const { hilt, hitSurface, pose, saddleRig } = actor.userData;
    const { arms, legs, cape } = saddleRig();
    const g = new Frost.World({ ...Frost.initial(0), equip: armour }, () => {}, () => 0.41);
    ensure(FrostFencing.practice(g, 0, 1), "bow practice");
    const e = g.enemies[0];
    g.enemies = [e];
    g.sight = e;
    g.intro = 0;
    Object.assign(e, { x: 0, z: 1.926, angle: Math.PI, kind: 0, cool: 40, buckler: null, elite: 0 });
    Object.assign(g.h, { x: 0, z: 0, angle: 0, walk: 0, dash: 0 });
    g.time += 1 / 24;
    pose(FrostFencing.pose(g), g.time, g);
    actor.updateMatrixWorld(true);
    const [a, b] = hilt.userData.lines.map((l) => actor.worldToLocal(l.getWorldPosition(new T.Vector3())));
    const ray = new T.Ray(a, b.clone().sub(a).normalize());
    const { index, attributes } = hitSurface.draw.geometry;
    const v = new T.Vector3(), points = [v.clone(), v.clone(), v.clone()];
    let horn = Infinity, boot = -Infinity, checked = 0;
    for (const { joint, p, indexStart, indexCount, offset } of hitSurface.parts) {
      const isBoot = legs.some((l) => joint === l.shoe);
      const isBow = joint === hilt;
      const sleeve = joint === arms[1].upper || joint === arms[1].lower || joint === actor.userData.buckler;
      if (!isBoot && !isBow && !sleeve) continue;
      for (let i = indexStart; i < indexStart + indexCount; i += 3) {
        for (let j = 0; j < 3; j++) {
          const k = index.getX(i + j);
          points[j].fromBufferAttribute(attributes.position, k);
          if (isBoot) boot = Math.max(boot, points[j].x);
          if (isBow && p[3 * k - offset + 1] < -1) horn = Math.min(horn, points[j].x);
        }
        if (sleeve) {
          checked++;
          const hit = ray.intersectTriangle(...points, false, v);
          ensure(!hit || hit.distanceTo(a) > a.distanceTo(b), "bowstring through arm " + name);
        }
      }
    }
    const gap = horn - boot;
    ensure(checked && Number.isFinite(gap) && gap > 0.04, "bow through boots " + name + " " + gap);
    report.bows++;
    report.clearance = Math.min(report.clearance, gap);

    // Turn through both flank guards at 120 Hz. Poses live in different
    // world frames, so compare the wrist and the horn relative to the belt.
    const local = new T.Matrix4(), rotation = new T.Quaternion(), hornTip = v.clone();
    const previous = rotation.clone(), last = v.clone();
    const lower = hilt.userData.lines[0], cloth = cape.geometry;
    for (let i = 0; i <= 84; i++) {
      g.h.angle = 1.63 * Math.sin(i * Math.PI / 42);
      g.h.walk += 7.05 / 120;
      g.time += 1 / 120;
      pose(FrostFencing.pose(g), g.time, g);
      actor.updateMatrixWorld(true);
      local.copy(actor.matrixWorld).invert().multiply(hilt.matrixWorld);
      rotation.setFromRotationMatrix(local);
      hornTip.set(0, -1.14, -0.256).applyMatrix4(local);
      if (i) {
        const roll = rotation.angleTo(previous), step = hornTip.distanceTo(last);
        ensure(roll < 0.72 && step < 0.31, "bow turn " + [name, i, roll, step]);
        report.bowTurn = Math.max(report.bowTurn, roll);
      }
      previous.copy(rotation);
      last.copy(hornTip);
      // A cord can pass through a fold even when its vertices are clear.
      cape.worldToLocal(lower.getWorldPosition(ray.origin));
      cape.worldToLocal(b.set(0, 1, 0).applyMatrix4(lower.matrixWorld));
      ray.direction.subVectors(b, ray.origin).normalize();
      const length = ray.origin.distanceTo(b);
      for (let k = 0; k < cloth.index.count; k += 3) {
        for (let j = 0; j < 3; j++)
          points[j].fromBufferAttribute(cloth.attributes.position, cloth.index.getX(k + j));
        const hit = ray.intersectTriangle(...points, false, v);
        ensure(!hit || hit.distanceTo(ray.origin) > length, "string through cape " + [name, i]);
      }
    }
    // The first fully raised frame of a light draw has less extension
    // than a charged shot. Both must put the serving in the draw hand.
    g.art.valor = 100;
    ensure(FrostFencing.wind(g), "missing charge " + name);
    for (let i = 0; i < 16; i++) {
      g.step(1 / 24);
      const u = FrostFencing.pose(g);
      pose(u, g.time, g);
      if (!u.action?.held || Art.measure.raised(3, u.action) < 1) continue;
      actor.updateMatrixWorld(true);
      arms[0].fist.getWorldPosition(a);
      for (const line of hilt.userData.lines) {
        v.set(0, 1, 0).applyMatrix4(line.matrixWorld);
        ensure(v.distanceTo(a) < 1e-4, "lost string " + [name, i, v.distanceTo(a)]);
      }
      report.hooks++;
    }
  }
  const axis = new T.Vector3(),
    hinge = axis.clone(),
    delta = axis.clone(),
    prev = axis.clone(),
    q = new T.Quaternion();
  const half = Math.hypot(0.093, 0.135, 0.037);
  for (const weapon of A.names[0].keys())
    for (const coat of [0, 1, 2]) {
      const armour = kit.map((p, i) =>
        A.styled(
          H.sample({ ...p, tier: 2, soul: i % 2, plus: i ? 0 : [0, 3, 12][coat] }, (i + weapon) % 5),
          i ? (i + 10 + coat) % 3 : weapon,
          (i + coat) % 8,
        ),
      );
      const actor = Art.contours.actor(() =>
        Art.warrior(-1, -1, armour, false, null, {
          likeness: { ...FrostLikeness.base, helm: coat, hair: weapon, beard: 5, paint: 2 },
        }),
      );
      const data = actor.userData,
        torso = data.mantle;
      const head = data.worn.find((p) => p.garment === 4).joint;
      const seam = head.userData.throat;
      const skin = data.worn.find(q => q.joint===head && data.hitSurface.geom.attributes.finish.getX(q.offset/3)===-1);
      ensure(!!coat===!!seam && !!coat===!!skin, "wrong collar");
      const previous = new T.Vector3(), start = new T.Vector3();
      const last = new T.Vector3(), vertex = new T.Vector3();
      const held = data.hitSurface.parts.filter(({ joint }) => {
        for (let o = joint; o; o = o.parent)
          if (o === data.hilt || o === data.buckler || o === data.secondBlade) return true;
        return false;
      });
      const local = new T.Matrix4(),
        toChest = new T.Matrix4(),
        toSkull = new T.Matrix4();
      const cape = torso.children.find((o) => o.userData.inertia);
      const harness = weapon === 3 ? harnessProbe(data, cape) : null;
      const panel = cape.geometry.attributes.position.array,
        cloth = cape.userData.inertia,
        C = cape.userData.obstacles;
      const pin = data.hitSurface.parts.find((p) => p.joint.parent === cape).joint;
      const necklace = torso.userData.necklace;
      ensure(necklace && necklace.scale.x===necklace.scale.y && necklace.scale.y===necklace.scale.z,'non-rigid necklace');
      const body = necklace.children.find((o) => o.name === "Pendant");
      const links = necklace.children.filter((o) => o.name === "Collar chain");
      ensure(body && links.length === 2, "missing links");
      ensure(cloth.first === 3 * (cloth.width + 1), "missing cloth row");
      const g = new Frost.World(
        Frost.initial(0),
        () => {},
        () => 0.31,
      );
      g.s.equip = armour;
      g.enter(0);
      const name = A.names[0][weapon] + coat;
      let time = 0;
      for (const rate of [15, 30, 60, 144]) {
        const step = 1 / rate;
        const u = {
          hp: 100,
          max: 100,
          x: 0,
          z: 0,
          angle: 0,
          walk: 0,
          cast: 0,
          swing: 0,
          combo: 0,
          dash: 0,
          flash: 0,
          reaction: null,
        };
        let walk = 0,
          frame = 0;
        time += 2;
        const pose = (label) => {
          time += step;
          const id = name + " " + rate + " " + label;
          Object.assign(g.h, u);
          g.art.cut = u.cut ?? null;
          delete g.h.cut;
          g.time = time;
          const sample = FrostFencing.pose(g);
          data.pose(sample, time, g);
          actor.updateMatrixWorld(true);
          if (harness && !(frame % 17)) harness(id);
          // Interior bounds are in the moving joints' own frames, not
          // camera space. They deliberately exclude decorative ridges,
          // shoulder pads and the jousting rim under the gauntlets.
          toChest.copy(torso.matrixWorld).invert();
          toSkull.copy(head.matrixWorld).invert();
          if (seam) {
            const {cols,rows,offset}=seam;
            const p=data.hitSurface.geom.attributes.position.array;
            local.multiplyMatrices(toChest,actor.matrixWorld);
            for(let i=0;i<cols;i+=3) {
              let below = -1;
              for(let j=0;j<=rows;j++) {
                const k=offset+3*((cols+1)*j+i);
                vertex.fromArray(p,k+skin.offset).applyMatrix4(local);
                // Evaluate the line of the opening in the original smith's
                // section; this joint of the neck bends through a fitted coif.
                const t = (vertex.y-2.075)/.048;
                const angle=Math.atan2(vertex.x/(.665+.037*t),(vertex.z/(.732+.054*t)+.02)/1.118);
                const away=1.858+.072*t - (1.888-.0224*Math.cos(angle)-.0047*Math.exp(-((angle/.291)**2)));
                if(j && below<0 && away>=0){
                  axis.copy(previous).lerp(vertex, -below/(away-below));
                  const v=(axis.y-2.075)/.048;
                  const radius=Math.hypot(axis.x/(.665+.037*v),(axis.z/(.732+.054*v)+.02)/1.118);
                  if(radius>report.widest) report.collar=id;
                  report.widest=Math.max(report.widest,radius);
                  report.narrowest=Math.min(report.narrowest,radius);
                }
                below=away;
                start.fromArray(skin.p,k).multiply(head.scale);
                if(!j) report.base=Math.max(report.base,axis.copy(start).add(head.position).distanceTo(vertex));
                else {
                  report.lift=Math.min(report.lift,(vertex.y-previous.y)/(start.y-last.y));
                  report.extension=Math.max(report.extension,vertex.distanceTo(previous)/start.distanceTo(last));
                }
                if(j===rows) report.nape=Math.max(report.nape,axis.fromArray(skin.p,k).applyMatrix4(head.matrix).distanceTo(vertex));
                previous.copy(vertex);
                last.copy(start);
              }
            }
            report.neckFrames++;
          }
          for (const { p, joint } of held) {
            const mesh = joint.matrixWorld;
            const m = mesh.elements;
            local.multiplyMatrices(toChest, mesh);
            for (let j = 0; j < p.length; j += 6) {
              const { x, y, z } = axis.fromArray(p, j).applyMatrix4(local);
              if (y > 1.4334 && y < 1.9495) {
                // Probe a solid core following the pelvis, waist, ribs and
                // breastplate. Preserve the old .285/.227 interior clearance
                // in the source cross sections.
                let section=1;
                while(mail[section][0]<y) section++;
                const a=mail[section-1], b=mail[section], t=(y-a[0])/(b[0]-a[0]);
                const width = a[1]+(b[1]-a[1])*t, depth = a[2]+(b[2]-a[2])*t;
                const overlap = 1 - (x / (0.285 * width)) ** 2 - (z / (0.227 * depth)) ** 2;
                if (overlap > report.mail) {
                  const part =
                    joint === data.hilt
                      ? "front"
                      : joint === data.secondBlade
                        ? "rear"
                        : joint === data.buckler
                          ? "shield"
                          : "trim";
                  report.mail = overlap;
                  report.case = [
                    id,
                    part,
                    ...[x, y, z, p[j], p[j + 1], p[j + 2]].map((t) => t.toFixed(3)),
                  ].join(" ");
                }
              }
              report.low = Math.min(report.low, p[j] * m[1] + p[j + 1] * m[5] + p[j + 2] * m[9] + m[13]);
            }
            local.multiplyMatrices(toSkull, mesh);
            for (let j = 0; j < p.length; j += 6) {
              const { x, y, z } = axis.fromArray(p, j).applyMatrix4(local);
              report.skull = Math.max(
                report.skull,
                1 - (x / 0.118) ** 2 - (y / 0.157) ** 2 - (z / 0.153) ** 2,
              );
            }
          }
          if (frame++) report.clasp = Math.max(report.clasp, pin.quaternion.angleTo(q));
          q.copy(pin.quaternion);
          hinge.set(0, 1.394, 0.368).applyQuaternion(body.quaternion).add(body.position);
          if (frame > 1) report.turn = Math.max(report.turn, prev.distanceTo(hinge));
          prev.copy(hinge);
          ensure(
            Math.abs(hinge.x) <= 0.03701 && hinge.z >= 0.36799 && hinge.z <= 0.41501,
            "jewel outside cradle " + id,
          );
          report.left = Math.min(report.left, hinge.x);
          report.right = Math.max(report.right, hinge.x);
          report.move = Math.max(report.move, hinge.z - 0.368);
          let chain = 0;
          for (const link of links) {
            const length = half * link.scale.y;
            chain += length;
            delta.set(0, length, 0).applyQuaternion(link.quaternion).add(link.position);
            report.drift = Math.max(report.drift, hinge.distanceTo(delta));
            ensure(
              Math.abs(Math.abs(link.position.x) - 0.093) < 1e-8 &&
                link.position.y === 1.529 &&
                link.position.z === 0.331,
              "collar moved " + id,
            );
          }
          ensure(Math.abs(chain - half * 2) < 1e-7 && report.drift < 1e-7, "broken chain " + id);
          for (let i = cloth.first; i < panel.length; i += 3) {
            const x = panel[i],
              y = panel[i + 1],
              z = panel[i + 2],
              j = i - cloth.first;
            report.ground = Math.min(report.ground, axis.set(x, y, z).applyMatrix4(cape.matrixWorld).y);
            report.warp = Math.max(
              report.warp,
              Math.hypot(x - panel[j], y - panel[j + 1], z - panel[j + 2]) / cloth.stop[i / 3],
            );
            for (let k = 0; k < C.length; k += 8) {
              const a = x - C[k],
                b = y - C[k + 1],
                c = z - C[k + 2],
                dx = C[k + 3],
                dy = C[k + 4],
                dz = C[k + 5];
              const t = Math.min(1, Math.max(0, (a * dx + b * dy + c * dz) * C[k + 7]));
              const overlap = C[k + 6] - Math.hypot(a - dx * t, b - dy * t, c - dz * t);
              if (overlap > report.leak) {
                report.leak = overlap;
                report.obstruction = id + " cloth " + i / 3 + " joint " + k / 8;
              }
            }
          }
          if (label === "hit2") {
            const held = panel.slice();
            const transforms = () =>
              [body, pin, ...links].flatMap((o) => [
                ...o.position.toArray(),
                ...o.quaternion.toArray(),
                ...o.scale.toArray(),
              ]);
            const v = transforms();
            data.pose(sample, time, g);
            ensure(
              panel.every((p, i) => p === held[i]) && transforms().every((p, i) => p === v[i]),
              "advanced during stop " + id,
            );
            report.frozen++;
          }
          report.frames++;
        };
        for (let i = 0; i < 0.541 * rate; i++) {
          const sample = (i / rate) * 48;
          u.x = Math.max(0, Math.min(14, sample - 4)) * 0.084 - Math.max(0, sample - 18) * 0.033;
          u.angle = sample < 5 ? 0.05 * sample : sample < 18 ? 1.52 : -1.41;
          u.walk = sample < 5 ? 0 : (walk += 0.186 * step * 48);
          u.dash = sample >= 6 && sample < 12 ? 0.15 : 0;
          pose("walk" + i);
        }
        const melee = weapon !== 3 && weapon !== 4;
        for (let stroke = 0; stroke < (melee ? 6 : 3); stroke++) {
          const combo = stroke % 3;
          const wide = stroke >= 3;
          const cut = melee ? FrostMelee.timeline(weapon, combo, 1, wide) : { life: 0.32 };
          u.combo = combo;
          u.cut = melee ? cut : null;
          cut.angle = u.angle;
          cut.taken = new Set();
          cut.branch = wide ? 2 : 0;
          cut.power = 1;
          cut.crossed = false;
          const samples = Math.ceil(cut.life * rate);
          for (let i = 0; i <= samples; i++) {
            const v = i / samples;
            u.swing = (1 - v) * cut.life;
            cut.age = v * cut.life;
            pose((wide ? "sweep" : "cut") + combo + "." + i);
          }
          u.cut = null;
        }
        u.reaction = {
          span: 0.625,
          life: 0.41,
          hit: { force: 1.39, side: 0.817, forward: -0.712, yaw: 0.673, school: 0 },
        };
        for (let i = 0; i < 0.42 * rate; i++) {
          u.reaction.life = 0.42 - i * step;
          pose("hit" + i);
        }
        report.rigs++;
      }
      if (weapon === 3) bowClearance(actor, armour, name);
      Art.release(actor);
    }
  ensure(report.bows === 3 && report.hooks >= 36, "missing bow wardrobe " + [report.bows, report.hooks]);
  ensure(report.ground > 0.019 && report.warp < 1.045, "floor or warp " + JSON.stringify(report));
  ensure(
    report.neckFrames > 8400 && report.base<1e-6 && report.nape<1e-6 && Number.isFinite(report.extension),
    "detached neck " + JSON.stringify(report),
  );
  ensure(
    report.lift>.6 && report.extension<1.79 && report.widest<.115 && report.narrowest>.049,
    "folded or exposed throat " + JSON.stringify(report),
  );
  ensure(report.clasp < 0.48 && report.leak < 0.005, "clasp or cape collision " + JSON.stringify(report));
  ensure(
    report.move > 0.02 && report.left < -0.02 && report.right > 0.02,
    "missing momentum " + JSON.stringify(report),
  );
  ensure(
    report.mail === 0 && report.skull === 0 && report.low > -0.004,
    "held item collision " + JSON.stringify(report),
  );
  return report;
}
run(inspect, "Verified equipment motion at 15/30/60/144 Hz").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
