"use strict";
// Run the real camera, source picking mesh, HUD sitting and recording rig
// in Chromium. The render callback inspects the exact buffers supplied
// to each draw, including a large PNG and an interrupted render.
const desktop = require("./pc-fixture");

async function verify() {
  await Art.ready();
  const T = THREE,
    A = FrostArsenal;
  const check = (ok, why) => {
    if (!ok) throw Error(why);
  };
  let frames = 0,
    exports = 0,
    compared = 0,
    disposed = 0,
    live = 0,
    peak = 0;
  const snapshot = (geometry) =>
    [geometry.index, ...Object.values(geometry.attributes)].map((a) => [a, a.array.slice()]);
  function unchanged(original) {
    for (const [source, data] of original) {
      const target = source.array;
      if (data.length !== target.length) return false;
      for (let i = 0; i < data.length; i++) if (data[i] !== target[i]) return false;
    }
    return true;
  }

  // Compare independently to a fully dressed, high-detail pier actor,
  // mounted at exactly the live neck. Check all fittings against the
  // real combat buffers, including changes from a strike or weathering.
  function compare(actor, reference, image) {
    const rig = actor.userData,
      source = rig.hitSurface,
      cast = reference.userData;
    const grade = cast.hitSurface;
    const joint = (s) => s.parts.find((p) => p.expression).joint;
    const a = joint(source),
      b = joint(grade);
    reference.matrixAutoUpdate = false;
    reference.matrix.copy(actor.matrixWorld);
    reference.updateMatrixWorld(true);
    b.parent.matrixAutoUpdate = false;
    b.parent.matrix.copy(b.parent.parent.matrixWorld).invert().multiply(a.parent.matrixWorld);
    b.position.copy(a.position);
    b.scale.copy(a.scale);
    b.quaternion.copy(a.quaternion);
    cast.expression.restore(rig.expression.packed);
    cast.lightPulse = rig.lightPulse;
    cast.flashHue = rig.flashHue;
    if (source.spot && rig.lightPulse)
      grade.spot = {
        joint: reference,
        local: source.spot.at.clone(),
        at: new T.Vector3(),
        focus: source.spot.focus,
      };
    grade.restored = true;
    grade.repose();
    const type = (s, p) => s.geom.attributes.finish.getX(p.offset / 3);
    const face = new Map(grade.parts.filter((p) => p.expression).map((p) => [type(grade, p), p]));
    check(face.size === 2 && grade.geom.attributes.grainWeight, "incomplete pier actor");
    let vertex = 0,
      index = 0;
    for (const piece of source.parts) {
      const part = piece.expression ? face.get(type(source, piece)) : piece;
      const expected = piece.expression ? grade.geom : source.geom;
      const start = part.offset / 3,
        count = part.p.length / 3;
      for (const [name, attr] of Object.entries(expected.attributes)) {
        const target = image.attributes[name],
          n = attr.itemSize;
        check(n === target.itemSize && attr.normalized === target.normalized, name + " layout");
        check(attr.array.constructor === target.array.constructor, name + " precision");
        const tolerance = piece.expression ? 0.000002 : 0;
        for (let i = 0; i < count * n; i++) {
          const from = attr.array[start * n + i],
            to = target.array[vertex * n + i];
          if (!(Math.abs(from - to) <= tolerance))
            throw Error("misaligned " + [name, start, vertex, i, from, to]);
        }
        compared += count * n;
      }
      for (let i = 0; i < part.indexCount; i++) {
        const original = expected.index.array[part.indexStart + i] - start;
        if (original < 0 || original >= count || image.index.array[index++] !== vertex + original)
          throw Error("changed topology " + [index, start, original, count]);
      }
      vertex += count;
    }
    check(index === image.index.count && vertex === image.attributes.position.count, "extra triangles");
    check(index > source.geom.index.count + 72000, "lost facial detail");
    const size =
      image.index.array.byteLength +
      Object.values(image.attributes).reduce((n, a) => n + a.array.byteLength, 0);
    peak = Math.max(peak, size);
    check(size < 12 * 1024 * 1024, "portrait exceeded budget");
  }

  function dent(actor) {
    const { hitSurface: surface, worn } = actor.userData;
    const guard = new T.Vector3(0, 0.068, 0.226);
    const local = new T.Vector3(),
      point = new T.Vector3();
    let nearest = 0.026,
      panel,
      match;
    for (const part of worn) {
      const finish = surface.geom.attributes.finish.getX(part.offset / 3);
      if (part.garment !== 4 || finish < 0.5 || finish >= 1.5) continue;
      for (let i = 0; i < part.p.length; i += 3) {
        const distance = point.fromArray(part.p, i).distanceTo(guard);
        if (distance >= nearest) continue;
        nearest = distance;
        local.copy(point);
        panel = part;
        match = part.offset + i;
      }
    }
    check(panel, "no face guard");
    const { joint, p } = panel;
    const strike = {
      joint,
      part: panel,
      match,
      local,
      world: local.clone().applyMatrix4(joint.matrixWorld),
      surface: new T.Vector3(0, 0, 1).transformDirection(joint.matrixWorld),
    };
    const edge = { speed: 1.42, edge: 1.57, vertical: 0.011, arm: 2, material: "plate" };
    check(
      FrostFX.wear.apply(actor, strike, { source: "test", crit: true }, edge) && panel.p !== p,
      "no impact",
    );
    surface.repose();
  }

  Art.configure(true);
  const anchor = (g, actor) => {
    const cam = new T.PerspectiveCamera(52, 1.6, 0.005, 160);
    cam.position.set(g.h.x + 2, 3.2, g.h.z + 5.6);
    cam.lookAt(g.h.x, 1, g.h.z);
    cam.updateMatrixWorld();
    const scene = new T.Scene();
    scene.add(actor);
    scene.fog = new T.Fog(0x181621, 32, 51);
    return Object.assign(Object.create(FrostView.prototype), {
      game: g,
      hero: actor,
      scene,
      camera: cam,
      w: 960,
      h: 600,
      software: true,
      quality: Art.detail,
      feedback: 1,
      t: 0,
      units: new Map(),
      items: new Map(),
      fx: [],
      barrage: new Map(),
      focus: g.h,
      light: new T.PointLight(),
      ring: new T.Group(),
      landscape: new T.Group(),
      chase: { ...FrostChase.state(), trim: { update() {} } },
      gl: {
        domElement: document.getElementById("world"),
        shadowMap: {},
        capabilities: { maxTextureSize: 1920, maxSamples: 4 },
        getRenderTarget: () => null,
        setRenderTarget() {},
        readRenderTargetPixels(target, x, y, w, h) {
          check(w === 1920 && target.width === w && target.height === h, "wrong export size");
          exports++;
        },
      },
      ctx: { clearRect() {} },
      cameraStep() {},
    });
  };

  for (let i = 0; i < 14; i++) {
    const detail = (Art.detail = ["fast", "auto", "fine"][i % 3]);
    const game = new Frost.World(
      Frost.initial(0),
      () => {},
      () => 0.479,
    );
    check(game.enter(0), "field");
    const weapon = i % 7,
      practice = i === 13;
    const gear = game.s.equip.map((base, j) => {
      const piece = i % 2 ? FrostHallmark.sample({ ...base, tier: 2, soul: 1 }, i % 5) : base;
      return A.styled(piece, j === 0 ? weapon : j === 4 ? i % 3 : 0, i % 8, i % 5);
    });
    const look = {
      ...FrostWrit.presets[i % 6].look,
      helm: i === 12 ? 0 : 1 + ((i % 2) ^ Number(i >= 6)),
      paint: i % 7,
      ink: i % 6,
    };
    if (i !== 5) {
      // A cache miss must be just as precise as an active HUD portrait.
      const avatar = Art.warrior(-1, -1, gear, true, null, {
        likeness: look,
        portrait: true,
        badgeFast: detail !== "fine" && !look.helm,
      });
      Art.release(avatar);
    }
    const gadget = i >= 6 && i < 12 ? FrostGadgets.recipe(i % 3, 3, i % 2) : null;
    const hero = Art.contours.actor(() =>
      Art.warrior(-1, -1, gear, false, null, { likeness: look, ornament: i % 5, gadget }),
    );
    const v = anchor(game, hero);
    const { expression, hitSurface: surface } = hero.userData;
    const source = surface.geom,
      draw = surface.draw;
    const active = !!look.helm && !practice;
    const reference = active ? Art.warrior(-1, -1, gear, true, null, { likeness: look, pier: true }) : null;
    hero.position.set(game.h.x, 0.13, game.h.z);
    hero.rotation.y = i * 0.536;
    function pose(t, swing = 0) {
      v.t = t;
      hero.userData.pose(
        {
          x: game.h.x,
          z: game.h.z,
          hp: 52,
          max: 104,
          angle: hero.rotation.y,
          walk: 0.63,
          swing,
          combo: 2,
          cast: 0,
          flash: 0,
          dash: 0,
        },
        t,
      );
    }
    const reel = [];
    if (practice) {
      game.practice = { mode: 0 };
      for (const t of [1.84, 2.231, 2.475]) {
        pose(t);
        FrostRewind.record(v);
        reel.push(expression.packed);
      }
    } else pose(i === 0 ? 2.231 : 3.216 + i * 0.27, i > 0 ? 0.138 : 0);

    if (active && look.helm === 1) dent(hero);
    for (let pass = 0; pass < (i === 1 ? 5 : 1); pass++) {
      if (pass > 0) pose(4.12 + pass * 0.274, 0.031 * pass);
      if (active && i > 0) {
        const zone = [0, 2, 5][(pass + i) % 3];
        const spent = { hp: 39, max: 100, x: game.h.x, z: game.h.z };
        expression.pose(spent, v.t, pass * 0.14, { zone, time: 47, enemies: [] });
        surface.repose();
      }
      const mask = expression?.packed;
      if (active && (pass === 1 || pass === 2 || i === 4)) {
        const face = surface.parts.find((part) => part.expression);
        const point = new T.Vector3(pass === 1 ? -0.071 : 0.071, 0.034, 0.111);
        surface.spot = { at: new T.Vector3(), local: point, joint: face.joint, focus: 63 };
        hero.userData.lightPulse = 0.48;
        hero.userData.flashHue = [1, 0.24, 0.094];
        surface.repose();
      }
      const low = draw.geometry,
        material = draw.material;
      const before = snapshot(source),
        save = JSON.stringify(game.s);
      let shot,
        released = 0,
        fail = false;
      v.gl.render = () => {
        if (fail) throw Error("cancelled render");
        const fine = draw.geometry;
        if (!active) check(fine === source, "replaced a recording or full helm");
        else if (shot) check(shot === fine, "recut a frozen face");
        else {
          check(fine !== source && surface === hero.userData.hitSurface, "lost actual contacts");
          shot = fine;
          live++;
          fine.addEventListener("dispose", () => {
            live--;
            released++;
            disposed++;
          });
        }
        frames++;
      };

      FrostStill.start(v);
      check(draw.geometry === source, "portrait leaked outside draw");
      if (i === 0) check((mask & 255) === 255 && (expression.packed & 255) < 64, "blink held in picture");
      if (active) compare(hero, reference, shot);
      if (practice) {
        check(v.frozen.review?.tape.clips.length === 3 && !v.frozen.portrait, "still over replay");
        for (const [command, index] of [
          ["first", 0],
          ["next", 1],
          ["latest", 2],
        ]) {
          FrostStill.act(v, command);
          FrostStill.draw(v);
          check(expression.packed === reel[index], "recorded eyelids lost during seek");
        }
      }
      for (const command of ["solo", "hide", "lighting", "hide", "solo"]) {
        FrostStill.act(v, command);
        const p = v.frozen;
        p.yaw += 0.562;
        p.pitch = 0.125;
        p.dirty = true;
        FrostStill.draw(v);
        check(draw.geometry === source, "camera changed world geometry");
      }
      if (i < 3 && !pass) {
        const png = await v.photograph();
        check(png.type === "image/png" && draw.geometry === source, "PNG retained portrait");
      }
      if (active) {
        fail = true;
        let interrupted = false;
        try {
          FrostStill.render(v);
        } catch (error) {
          interrupted = error.message === "cancelled render";
        }
        check(interrupted && draw.geometry === source, "interrupted render retained temporary geometry");
      }
      FrostStill.stop(v);
      check(released === Number(active) && !live, "leaked portrait buffers");
      check(material === draw.material && low === draw.geometry && surface.geom === source, "LOD changed");
      check(mask === expression?.packed, "changed live expression");
      check(unchanged(before), "changed live vertices " + [i, pass]);
      check(JSON.stringify(game.s) === save, "photo changed progress");
    }
    if (reference) Art.release(reference);
    Art.release(v.scene);
  }
  check(exports === 3 && disposed === 16, "test coverage");
  return { frames, exports, compared, disposed, peak };
}

desktop(
  "stillface-rigs",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (route) =>
      route.fulfill({ contentType: "text/javascript", body: "" }),
    );
    const page = await open();
    console.log("Verified frozen faces, gear, exports and tape", await page.evaluate(verify));
    check();
  },
  { rig: true, timeout: 240000 },
).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
