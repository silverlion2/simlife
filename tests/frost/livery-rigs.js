"use strict";
// CPU-side checks use the same authored geometry, cloth textures and
// joint bindings as the live character. No renderer or save is modified.
const inspect = require("./hallmark-rigs");
async function verifyLooks() {
  await Art.ready();
  const L = FrostLivery,
    A = FrostArsenal,
    H = FrostHallmark;
  const s = Frost.initial(0);
  const ensure = (v, m) => {
    if (!v) throw Error(m);
  };
  const changed = (a, b) => a.length !== b.length || a.some((v, i) => v !== b[i]);
  const material = (piece) => ({
    skin: L.pair(piece.slot) ? -1 : A.profile(piece).skin,
    dye: 1,
    edge: 4,
    cloth: 2,
    gem: 7,
    hem: 0,
    polish: 1,
  });
  let cuts = 0,
    channels = 0;
  // The mesh builder batches by finish. Changing a dye can reorder the
  // buffers, so compare the actual triangle corners in object space.
  function faces(geom) {
    const v = geom.attributes.position,
      ix = geom.index.array;
    const corner = Array.from({ length: v.count }, (_, i) =>
      [v.getX(i), v.getY(i), v.getZ(i)].map((c) => Math.round(c * 1e5)).join(","),
    );
    const out = [];
    for (let i = 0; i < ix.length; i += 3)
      out.push([corner[ix[i]], corner[ix[i + 1]], corner[ix[i + 2]]].sort().join("/"));
    return out.sort();
  }
  function fitting(slot, piece, regalia = null) {
    const q = s.equip.slice();
    q[slot] = piece;
    const actor = Art.warrior(-1, -1, q, true, null, { part: slot, regalia });
    let tex = null,
      weave = null;
    const tint = [];
    actor.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      const a = o.geometry.attributes;
      ensure(a.position.array.every(Number.isFinite), "non-finite positions in " + slot);
      if (a.color) tint.push(a.color.array);
      if (o.material?.userData?.weave == null) return;
      weave = o.material.userData.weave;
      const canvas = o.material.map.image;
      tex = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
    });
    const attrs = actor.userData.hitSurface?.geom.attributes;
    let result;
    if (slot === 8) {
      ensure(tex?.length, "missing cape material");
      const cp = [];
      for (const a of tint) for (const v of a) cp.push(v);
      result = { color: cp, tex, weave };
    } else {
      ensure(attrs?.finish && attrs?.polish, "missing finish on " + slot);
      result = {
        color: attrs.color.array.slice(),
        polish: attrs.polish.array.slice(),
        position: L.pair(slot) ? faces(actor.userData.hitSurface.geom) : null,
      };
    }
    Art.release(actor);
    return result;
  }
  for (const slot of A.slots.keys()) {
    for (const [skin, name] of A.names[slot].entries()) {
      const real = A.styled(s.equip[slot], skin, 1, 1);
      const fit = (patch) => fitting(slot, L.project(real, { ...material(real), ...patch }));
      const base = fit({}),
        original = fitting(slot, real);
      if (L.pair(slot))
        ensure(!changed(base.position, original.position), "style changed combat geometry of " + name);
      if (slot === 8) ensure(base.weave === 1, "missing selected fabric");
      else
        ensure(
          base.polish.some((v) => v === (slot + 1) * 8 + 1),
          "wrong material tag on " + name,
        );
      for (const key of ["dye", "edge", "cloth", "gem"]) {
        const next = fit({ [key]: 5 });
        ensure(
          changed(base.color, next.color) || (slot === 8 && changed(base.tex, next.tex)),
          name + " ignores " + key,
        );
        channels++;
      }
      cuts++;
    }
  }
  const robe = material(s.equip[8]);
  const sample = (hem, device = 0) => fitting(8, L.project(s.equip[8], { ...robe, hem }), { device }).tex;
  const textures = [];
  for (const hem of L.borders.keys()) {
    const layer = sample(hem);
    for (const prev of textures) {
      let edge = 0,
        center = 0;
      for (let i = 0; i < layer.length; i += 4) {
        if (layer[i] === prev[i] && layer[i + 1] === prev[i + 1] && layer[i + 3] === prev[i + 3]) continue;
        const x = (i >> 2) % 512;
        if (x > 98 && x < 414) center++;
        else edge++;
      }
      ensure(!center, "border covers central crest");
      ensure(edge > 700, "indistinct embroidery " + hem);
    }
    textures.push(layer);
  }
  const code = FrostHeraldry.encode(FrostHeraldry.initial());
  ensure(!changed(sample(1, code), sample(7, code)), "wardrobe replaced personal heraldry");
  for (const skin of A.names[8].keys()) {
    const pieces = [0, 1, 2, 3].map((tier) => A.styled({ ...s.equip[8], tier }, skin, 0));
    const base = pieces.map((part) => fitting(8, part).tex);
    const custom = pieces.map((part) => fitting(8, L.project(part, material(part))).tex);
    const personal = pieces.map((part) => fitting(8, part, { device: code }).tex);
    for (const [i, layer] of base.entries()) {
      for (let j = 0; j < i; j++) ensure(changed(layer, base[j]), "duplicate grade on cloak " + skin);
      ensure(!changed(custom[0], custom[i]), "grade replaced a dyed cloak");
      ensure(!changed(personal[0], personal[i]), "grade replaced an earned crest");
    }
  }
  // The travelling cloak uses real set thresholds, including mixed
  // ranks. A chosen hem or a personal commission always takes precedence.
  const B = Art.brocade;
  function group(ids) {
    return s.equip.map((piece, i) => ({
      ...piece,
      tier: 2,
      imprint: { ...A.profile(piece), family: ids[i] || 0 },
    }));
  }
  const mixed = group([3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 1, 1]);
  const marks = B.ranks(mixed);
  ensure(marks === 0b10110001 && marks === B.ranks(mixed.toReversed()), "mixed set rank");
  ensure(B.ranks(group([2])) === 0 && B.ranks(group(Array(12).fill(2))) === 12, "set threshold");
  const cloth = (rank, hem = 0, device = 0) => {
    const mat = B.material(0x7b2532, 0xebbd72, false, 1, 3, true, device, 0, hem, rank);
    const im = mat.map.image;
    const data = im.getContext("2d").getImageData(0, 0, im.width, im.height).data;
    mat.dispose();
    return data;
  };
  ensure(!changed(cloth(marks, 1), cloth(0, 1)), "set displaced the hem");
  ensure(!changed(cloth(marks, 0, code), cloth(0, 0, code)), "set displaced player heraldry");
  const unmarked = cloth(0);
  const patterns = [];
  for (const rank of [1, 4, 16, 64, 2, 3, marks]) {
    const image = cloth(rank);
    let altered = 0;
    for (let i = 0; i < image.length; i++) {
      if (image[i] === unmarked[i]) continue;
      const x = (i >> 2) % 512;
      ensure(x < 100 || x > 412, "set obscures the central motif");
      altered++;
    }
    ensure(altered > 3200 && patterns.every((v) => changed(v, image)), "indistinct set embroidery");
    patterns.push(image);
  }
  // A coloured chest can no longer hide the three Tideblade engravings.
  // Compare geometry at fixed dye and verify only the inlay tone changes
  // when a different lighthouse palette is selected.
  const insignia = (crest, style) => {
    const worn = s.equip.slice();
    worn[1] = A.styled(worn[1], 1, 2, 1);
    const q = Art.warrior(-1, -1, worn, true, { crest, style }, { part: 1 });
    const { position, color } = q.userData.hitSurface.geom.attributes;
    ensure(position.array.every(Number.isFinite), "nonfinite tide clasp");
    const result = { size: position.count, rgb: color.array.slice() };
    Art.release(q);
    return result;
  };
  const order = [0, 1, 2, 3].map((n) => insignia(n, 0));
  ensure(
    order.every((m, i) => !i || m.size > order[i - 1].size),
    "missing Tideblade ranks",
  );
  for (const i of [1, 2]) {
    const q = insignia(3, i);
    ensure(q.size === order[3].size && changed(q.rgb, order[3].rgb), "lighthouse tint");
  }
  // A rank is visible on both the common and crowned sword profiles.
  // Check all twelve upgrades against the untempered envelope, including
  // a working counterweight, a pair of sockets and an earned hallmark.
  let strikes = 0;
  for (const shape of [...A.names[0].keys(), 0]) {
    const base = shape || strikes ? H.sample({ ...s.equip[0], tier: 3 }, shape % 5) : s.equip[0];
    const piece = A.styled(base, shape, 1, 2);
    if (base !== s.equip[0]) {
      piece.imprint.holes = 2;
      piece.imprint.stones = [1, 3];
      piece.imprint.weight = 4;
    }
    let previous = 0,
      envelope;
    for (let plus = 0; plus <= 12; plus++) {
      const worn = s.equip.slice();
      worn[0] = { ...piece, plus };
      const actor = Art.warrior(-1, -1, worn, true, null, { part: 0 });
      const geom = actor.userData.hitSurface.geom;
      const n = geom.index.count / 3;
      const bounds = new THREE.Box3().setFromBufferAttribute(geom.attributes.position);
      const label = A.names[0][shape] + " +" + plus;
      ensure(geom.attributes.normal.array.every(Number.isFinite), "invalid relief " + label);
      if (!plus) envelope = bounds;
      else {
        ensure(n > previous && n - previous <= 32, "absent or excessive new metal on " + label);
        ensure(
          bounds.min.distanceTo(envelope.min) < 0.002 && bounds.max.distanceTo(envelope.max) < 0.002,
          "engraving changed the weapon's reach " + label,
        );
        strikes++;
      }
      previous = n;
      Art.release(actor);
    }
  }
  // Project the final, posed vertices at an assortment of angles between
  // the turntable's samples. The two 38px equipment racks are 8px from
  // either edge in the 1024px desktop layout.
  let views = 0, trials = 0, held = 0, sweeps = 0;
  function preview(worn, skin, salon = false) {
    const T = THREE;
    const rect = (left, width, height) => ({ left, right: left + width, width, height });
    const canvas = {
      id: "mannequin",
      width: 974,
      height: 1062,
      clientWidth: 332,
      getBoundingClientRect: () => rect(0, 332, 414),
      parentElement: salon ? {
        classList: {contains: (name) => name === "kn-stage"},
        querySelector: () => null,
      } : {
        querySelector: (selector) => ({
          getBoundingClientRect: () => (selector.includes("weapon") ? rect(8, 38) : rect(286, 38)),
        }),
      },
    };
    const subject = Art.warrior(-1, -1, worn, true, s.tide, {});
    subject.userData.pose({ x: 0, z: 0, angle: 0, walk: 0, swing: 0, stun: 0, flash: 0, dash: 0, displayPole: skin === 5 ? 1 : 0 }, 0.76);
    subject.position.set(0, 0, 0);
    subject.updateMatrixWorld(true);
    const center = 1.336, h = 1.744;
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 64);
    camera.position.set(0, center + 3, 12);
    camera.lookAt(0, center, 0);
    const framing = FrostArmory.turntable(canvas, subject, camera, center, h, skin);
    ensure(framing.radius(framing.angle, false) < h * 1.25, "unreadably small hero " + [skin, salon, framing.radius(framing.angle, false)]);
    const point = new T.Vector3(),
      projection = new T.Matrix4(),
      world = new T.Matrix4();
    for (let k = -1; k < 48; k++) {
      const angle = k < 0 ? framing.angle : ((k - 32 + 0.172) * Math.PI) / 24;
      const expanded = k % 3 === 1;
      if (expanded) {
        canvas.width = 1632;
        canvas.height = 880;
      } else if (salon) {
        canvas.width = k % 3 ? 851 : 1405;
        canvas.height = 956;
      } else {
        canvas.width = 974;
        canvas.height = 1062;
      }
      const r = framing.radius(angle, expanded),
        w = (r * canvas.width) / canvas.height;
      Object.assign(camera, { left: -w, right: w, top: r, bottom: -r });
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
      subject.rotation.y = angle;
      subject.updateMatrixWorld(true);
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      let reached = 0;
      if (salon) {
        point.set(0, -0.216, 1.248).applyMatrix4(projection);
        ensure(
          point.y > -0.995 && point.y < (k < 0 ? -0.752 : -0.6),
          "unexpected plinth height " + point.y + " for " + skin + " at " + angle,
        );
      }
      subject.traverseVisible((node) => {
        if (!node.isMesh || !node.castShadow) return;
        world.multiplyMatrices(projection, node.matrixWorld);
        const pos = node.geometry.attributes.position;
        for (let j = 0; j < pos.count; j++) {
          point.fromBufferAttribute(pos, j).applyMatrix4(world);
          reached = Math.max(reached, Math.abs(point.x) * (expanded || salon ? 1 : 332 / 240), Math.abs(point.y));
        }
      });
      ensure(reached <= 1, "occluded weapon " + skin + " at " + angle);
      views++;
    }
    if (!salon) {
      const trial = { id: skin, interval: 0.61, wide: skin % 2 === 1, beat: 1 };
      let sample, period;
      const replay = (animation, span) => { sample = animation; period = span; };
      FrostArmory.cut({ inspection: { trial, onRack: true, replay } });
      const base = framing.radius(framing.angle, false);
      let previous;
      for (let i = 0; i <= 52; i++) {
        const angle = framing.angle + Math.sin(4 * Math.PI * i / 52) * 1.917;
        const expanded = i > 9 && i < 22;
        canvas.width = expanded ? 1632 : 974;
        canvas.height = expanded ? 880 : 1062;
        const snap = sample(i / 52);
        if (i === 0 || i === 52) {
          ensure(!snap.exhibit && !snap.cut && !snap.action, "trial did not settle " + skin);
          ensure(snap.displayPole === Number(skin === 5), "lost display grip " + skin);
        }
        if (snap.cut) ensure(snap.exhibit === 1 && !snap.displayPole, "grip changed in a blow " + skin);
        if (previous) ensure(Math.abs(previous.exhibit - snap.exhibit) < 0.43, "jumping trial " + skin);
        previous = snap;
        subject.userData.pose({ ...snap, angle }, 0.76 + i * period / 52);
        subject.updateMatrixWorld(true);
        // Freeze every frame, then bring the racks back. In both modes
        // the complete weapon and figure must lie in the unobstructed area.
        for (const playing of snap.exhibit ? [true, false] : [true]) {
          const q = snap.exhibit ? framing.motion(angle, expanded, snap.exhibit, playing, trial.wide)
            : { r: framing.radius(angle, expanded), pan: 0, lift: 0 };
          const w = q.r * canvas.width / canvas.height;
          Object.assign(camera, { left: q.pan - w, right: q.pan + w, top: q.lift + q.r, bottom: q.lift - q.r });
          camera.updateProjectionMatrix();
          projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
          const slots = !expanded && (!playing || snap.exhibit < .313);
          const measure = (p) => Math.max(Math.abs(p.x) * (slots ? 332 / 240 : 1), Math.abs(p.y));
          let peak = 0;
          subject.traverseVisible((node) => {
            if (!node.isMesh || !node.castShadow) return;
            world.multiplyMatrices(projection, node.matrixWorld);
            const pos = node.geometry.attributes.position;
            for (let j = 0; j < pos.count; j++) {
              point.fromBufferAttribute(pos, j).applyMatrix4(world);
              peak = Math.max(peak, measure(point));
            }
          });
          ensure(peak <= 1, "occluded trial " + [skin, i, playing, peak]);
          if (!playing) {
            for (const side of [-1, 1]) {
              point.set(side * 1.248, -.188, 0).applyMatrix4(projection);
              ensure(measure(point) < 1, "occluded plinth edge");
            }
            point.set(0, -.216, 1.248).applyMatrix4(projection);
            ensure(measure(point) < 1, "occluded plinth front");
            ensure(peak > .625, "paused study too small " + [skin, i, peak]);
            held++;
          } else {
            if (i === 52) ensure(Math.abs(base - q.r) < 1e-5, "trial left the camera displaced");
            trials++;
          }
        }
      }
      // On a fixed turntable the camera must finish pulling back before
      // the first cut, then hold through the third. The hammer and axe
      // used to force a second zoom midway through the backswing.
      const angle = framing.angle;
      for (const wide of skin === 3 || skin === 4 ? [false] : [false, true]) {
        FrostArmory.cut({ inspection: { trial: { ...trial, wide }, onRack: true, replay } });
        let closest = Infinity, farthest = 0;
        for (let i = 0; i <= 28; i++) {
          const snap = sample(i / 28);
          if (snap.exhibit !== 1) continue;
          subject.userData.pose({ ...snap, angle }, .76 + (i * period) / 28);
          const { r } = framing.motion(angle, false, snap.exhibit, true, wide);
          closest = Math.min(closest, r);
          farthest = Math.max(farthest, r);
        }
        ensure(farthest > 0 && farthest <= closest * 1.012, "unstable trial " + [skin, wide, closest, farthest]);
        sweeps++;
      }
    }
    Art.release(subject);
  }
  const W = FrostFX.wear;
  let hits = 0,
    frames = 0;
  for (const weapon of A.names[0].keys()) {
    const real = s.equip.map((item, i) =>
      A.styled(
        i % 2 ? H.sample({ ...item, tier: 2, soul: 1 }, weapon % 5) : item,
        i ? (i + weapon) % 3 : weapon,
        3,
        2,
      ),
    );
    const look = L.sample(weapon);
    const worn = L.wear(s, real, look);
    preview(worn, weapon);
    preview(worn, weapon, true);
    const actor = Art.warrior(-1, -1, worn);
    const data = actor.userData.hitSurface;
    ensure(data.draw.castShadow && data.draw.receiveShadow, "missing cast or receive shadows");
    ensure(actor.userData.outfit[0] === weapon, "wrong live weapon");
    ensure(actor.userData.outfit[9] === A.profile(real[9]).skin, "wrong live shield");
    let cape;
    actor.traverse((o) => {
      if (o.userData.pinMark) cape = o;
    });
    ensure(cape?.castShadow && cape.userData.inertia, "missing animated cloth");
    const fastener = data.parts.find((part) => part.joint.parent === cape)?.joint;
    ensure(fastener, "unbound clasp");
    const center =
      cape.userData.inertia.width +
      1 +
      Math.round(cape.userData.inertia.width * (weapon === 3 ? 0.723 : 0.5));
    const at = new THREE.Vector3();
    for (let n = 0; n < 11; n++) {
      const unit = {
        hp: 1,
        max: 1,
        x: 0,
        z: 0,
        angle: 0,
        walk: n * 0.22,
        cast: 0,
        combo: 1,
        swing: n < 6 ? (6 - n) * 0.053 : 0,
        dash: n > 5 && n < 8 ? 0.15 : 0,
        flash: 0,
      };
      actor.userData.pose(unit, n / 60);
      at.fromBufferAttribute(cape.geometry.attributes.position, center);
      ensure(Math.abs(at.distanceTo(fastener.position) - 0.033) < 1e-5, "clasp detached in motion");
      frames++;
    }
    const original = data.base.slice();
    for (const y of [1.29, 1.46, 1.78, 2]) {
      const q = {
        x: 0,
        y,
        z: 0.6,
        edge: Math.PI / 2,
        normal: Math.PI,
        vertical: 0,
        speed: 1.4,
        material: "plate",
        arm: 2,
        drop: true,
      };
      const spot = FrostFX.surface.find(actor, q, null, true, true);
      if (!spot || !W.apply(actor, spot, { source: "blade", heavy: true }, q)) continue;
      const altered = changed(original, data.base);
      W.clear(actor);
      ensure(!changed(data.base, original), "wear failed to restore pigment");
      if (altered) {
        hits++;
        break;
      }
    }
    Art.release(actor);
  }
  ensure(hits === 7, "wear absent on " + (7 - hits) + " outfits");
  return { cuts, channels, embroidery: textures.length, sets: patterns.length, strikes, frames, hits, views, trials, held, sweeps };
}
inspect(verifyLooks, "Verified independent dyes, borders, geometry and dynamic wear").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
