"use strict";
// Read the opaque surfaces of the actual quay actor without antialiasing.
// A closed eyelid must occlude the same cornea that receives a glint.
const fs = require("node:fs");
const path = require("node:path");
const desktop = require("./pc-fixture");

async function study({ indices, opt }) {
  await Art.ready();
  const T = THREE,
    W = FrostWrit;
  const size = 448;
  const ok = (v, msg) => {
    if (!v) throw Error(msg);
  };
  const gl = new T.WebGLRenderer({ alpha: true, preserveDrawingBuffer: true });
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;inset:0;z-index:100";
  document.body.append(host);
  const game = new Frost.World(
    Frost.initial(0),
    () => {},
    () => 0.372,
  );
  const view = { game, studio: gl, quality: "fine", software: true, feedback: 0 };
  const goal = JSON.stringify(game.s);
  const render = gl.render.bind(gl);
  let room;
  gl.render = (scene) => {
    room = scene;
  };
  const stage = Art.muster.create(view, host, () => {});
  const mask = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `
      attribute float grainWeight;
      attribute float finish;
      attribute vec3 rest;
      varying float face;
      varying float comb;
      void main(){
        face=grainWeight;
        comb = finish == -2. ? rest.z : 0.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying float face;
      varying float comb;
      void main(){
        gl_FragColor=vec4(face<-.8?1.:0.,face<-.1&&face>-.7?1.:0.,face>.05?1.:0.,comb > 0. ? .5 : 1.);
      }
    `,
  });
  mask.defaultAttributeValues.grainWeight = [0];
  mask.defaultAttributeValues.finish = [0];
  mask.defaultAttributeValues.rest = [0, 0, 0];
  const glCtx = gl.getContext(),
    images = {},
    results = [];
  const sample = (focus, tag = null) => {
    gl.setSize(size, size, false);
    render(room, focus);
    if (tag) images[tag] = gl.domElement.toDataURL("image/png").split(",")[1];
    const buf = new Uint8Array(size * size * 4);
    glCtx.readPixels(0, 0, size, size, glCtx.RGBA, glCtx.UNSIGNED_BYTE, buf);
    ok(glCtx.getError() === glCtx.NO_ERROR, "portrait readback");
    for (const material of gl.info.programs)
      ok(material.diagnostics?.runnable !== false, "shader compilation");
    return buf;
  };
  const count = (a, i) => {
    let n = 0;
    for (let k = i; k < a.length; k += 4) n += +(a[k] > 150);
    return n;
  };
  function changes(frame, flat, projection) {
    const changed = [0, 0, 0, 0];
    for (let i = 0; i < frame.length; i += 4) {
      const delta =
        Math.abs(frame[i] - flat[i]) +
        Math.abs(frame[i + 1] - flat[i + 1]) +
        Math.abs(frame[i + 2] - flat[i + 2]);
      if (delta <= 3) continue;
      changed[projection[i] ? 0 : projection[i + 1] ? 1 : projection[i + 2] ? 2 : 3]++;
    }
    return changed;
  }
  const draft = W.open(game);
  try {
    for (const id of indices) {
      W.select(draft, id);
      draft.look.helm = 2;
      stage.set(W.preview(game, draft), true);
      stage.draw(0.045, true);
      const actor = stage.actor(),
        rig = actor.userData,
        { expression, hitSurface } = rig;
      const head = hitSurface.parts.find((p) => p.expression).joint;
      const weight = hitSurface.geom.attributes.grainWeight;
      const units = weight.array.slice();
      const before = expression.packed;
      // Use the production lens position and lights. Crop about the head,
      // without moving it or substituting a greater level of detail.
      const aim = head.localToWorld(new T.Vector3(0, 0, 0.052));
      const cam = stage.camera.clone();
      cam.clearViewOffset();
      cam.aspect = 1;
      cam.fov = 7.138;
      cam.lookAt(aim);
      cam.updateProjectionMatrix();
      const capture = () => {
        room.overrideMaterial = mask;
        try {
          return sample(cam);
        } finally {
          room.overrideMaterial = null;
        }
      };
      const image = sample(cam, id + "-portrait");
      const calls = gl.info.render.calls;
      const matte = capture();
      const open = count(matte, 0),
        lips = count(matte, 1),
        skin = count(matte, 2);
      ok(
        open > 315 && lips > 164 && skin > 18500,
        "missing exposed optical surfaces " + [id, open, lips, skin],
      );
      // Positive tags carry the sheen of the hair. Use the matte tag
      // from the brow to keep exactly the same response to the lamp.
      const { rest, finish } = hitSurface.geom.attributes;
      const strands = [];
      for (let i = 0; i < rest.count; i++) {
        if (finish.getX(i) !== -2 || rest.getZ(i) <= 0) continue;
        strands.push([i, rest.getZ(i)]);
        rest.setZ(i, -0.25);
      }
      ok(strands.length > 500, "missing hair coordinates");
      rest.needsUpdate = true;
      const dull = sample(cam);
      for (const [i, tag] of strands) rest.setZ(i, tag);
      rest.needsUpdate = true;
      let locks = 0,
        response = 0,
        outside = 0;
      for (let i = 0; i < image.length; i += 4) {
        const affected = Math.abs(matte[i + 3] - 128) <= 1;
        if (affected) locks++;
        const diff =
          Math.abs(image[i] - dull[i]) +
          Math.abs(image[i + 1] - dull[i + 1]) +
          Math.abs(image[i + 2] - dull[i + 2]);
        if (diff <= 5) continue;
        if (affected) response++;
        else outside++;
      }
      ok(
        locks > 7500 && response > 0.14 * locks && outside < 10,
        "hair lighting " + [id, locks, response, outside],
      );
      const still = changes(image, sample(cam), matte);
      ok(!still.some(Boolean), "moving reflection on a still face");
      // Keep the signed pore values intact. Turn only the thin films off.
      for (let i = 0; i < weight.count; i++) if (units[i] < 0) weight.array[i] = 0;
      weight.needsUpdate = true;
      const flat = sample(cam);
      const film = changes(image, flat, matte);
      weight.array.set(units);
      weight.needsUpdate = true;
      ok(gl.info.render.calls === calls, "optical layer added draws");
      ok(film[0] > 44 && film[1] > 16 && film[2] + film[3] < 10, "optical layer leaked " + [id, ...film]);
      expression.restore((before | 255) >>> 0);
      hitSurface.repose(rig.cinders);
      const closed = count(capture(), 0);
      ok(closed < open * 0.083, "visible corneal film through closed eyelids " + [id, closed, open]);
      expression.restore(before);
      hitSurface.repose(rig.cinders);
      ok(
        weight.array.every((n, i) => n === units[i]),
        "coating changed during blink",
      );
      if (opt) {
        stage.turn(0.879);
        stage.draw(0, true);
        cam.lookAt(head.localToWorld(new T.Vector3(0, 0, 0.052)));
        sample(cam, id + "-turned");
        stage.turn(-0.879);
      }
      ok(JSON.stringify(game.s) === goal, "portrait wrote a save");
      results.push({
        id,
        open,
        lips,
        skin,
        closed,
        locks,
        response,
        outside,
        glints: film[0],
        highlights: film[1],
        leak: film[2] + film[3],
        calls,
      });
    }
    // Hold the shape, expression, camera and lighting while changing
    // only the colour chosen at the quay. Sample real fragments within
    // the skin mask, excluding hair, corneal film, lips and the armour.
    if (opt) {
      const key = new T.DirectionalLight();
      const fill = new T.DirectionalLight();
      // Sample the real axe strike. The point source sits about 1.4 m
      // from the exposed face for a single frame, or until F3 is released.
      const flash = new T.PointLight(0xe38834, 0, 4, 1.65);
      room.add(key, key.target, fill, fill.target, flash);
      W.select(draft, 1);
      draft.look.helm = 2;
      const falloff = [Infinity, Infinity, Infinity, Infinity];
      for (let skin = 0; skin < FrostLikeness.labels.skin.length; skin++) {
        draft.look.skin = skin;
        stage.set(W.preview(game, draft), true);
        stage.draw(0, true);
        const joint = stage.actor().userData.hitSurface.parts.find((p) => p.expression).joint;
        const at = joint.localToWorld(new T.Vector3(0, 0, 0.052));
        const cam = stage.camera.clone();
        cam.clearViewOffset();
        cam.aspect = 1;
        cam.fov = 7.138;
        cam.lookAt(at);
        cam.updateProjectionMatrix();
        const yaw = Math.atan2(cam.position.x - at.x, cam.position.z - at.z);
        const s = Math.sin(yaw),
          c = Math.cos(yaw);
        key.position.set(4 * s + 4 * c, 3.749, 4 * c - 4 * s).add(at);
        fill.position.set(-2 * s - 4 * c, 2.26, -2 * c + 4 * s).add(at);
        key.target.position.copy(at);
        flash.position.set(1.038 * s - 0.838 * c, 0.39, 1.038 * c + 0.838 * s).add(at);
        fill.target.position.copy(at);
        room.overrideMaterial = mask;
        const matte = sample(cam);
        room.overrideMaterial = null;
        const levels = [];
        for (let mode = 0; mode < 4; mode++) {
          key.intensity = mode === 1 || mode === 2 ? 1.983 : 0;
          fill.intensity = mode === 1 || mode === 2 ? 1.257 : 0;
          flash.intensity = mode === 3 ? 23.391 : 0;
          key.color.set(mode === 1 ? 0xffd6a6 : 0xa0d9ff);
          fill.color.set(mode === 1 ? 0xa7e1ff : 0xe4aaff);
          const frame = sample(cam, "skin-" + skin + "-" + mode);
          let brightness = 0,
            warmth = 0,
            peak = 0,
            count = 0,
            clipped = 0,
            black = 0;
          for (let i = 0; i < frame.length; i += 4)
            if (matte[i + 2] > 150) {
              const m = Math.max(frame[i], frame[i + 1], frame[i + 2]);
              const y = frame[i] * 0.2126 + frame[i + 1] * 0.7152 + frame[i + 2] * 0.0722;
              brightness += y;
              warmth += frame[i] - frame[i + 1];
              peak = Math.max(m, peak);
              if (m >= 254) clipped++;
              if (y < 8) black++;
              count++;
            }
          brightness /= count;
          const colour = Math.round(warmth / count);
          levels.push([Math.round(brightness * 100) / 100, peak, clipped, black, colour]);
          if (mode === 3) {
            const red = colour - levels[0][4];
            ok(red > 0 && red <= 26 && brightness > levels[0][0], "flash cast " + JSON.stringify(levels));
          }
          ok(
            count > 18000 && clipped < count * 0.001 && black < count * 0.002,
            "skin range " + JSON.stringify(levels),
          );
          ok(
            brightness < falloff[mode] - 0.4,
            "light erased complexion " + [skin, mode, brightness, falloff[mode]],
          );
          falloff[mode] = brightness;
        }
        ok(JSON.stringify(game.s) === goal, "lighting changed progress");
        results.push({
          sample: skin,
          quay: levels[0].slice(0, 4).join("/"),
          warm: levels[1].slice(0, 4).join("/"),
          cool: levels[2].slice(0, 4).join("/"),
          spark: levels[3].join("/"),
        });
      }
    }
  } finally {
    stage.close();
    W.cancel(draft);
    host.remove();
    mask.dispose();
    gl.dispose();
  }
  return { images, results };
}
async function main() {
  if (!process.argv.includes("--source")) process.argv.push("--source");
  const full = process.argv.includes("--full");
  await desktop(
    "portrait-light",
    async ({ open, context, dir, check }) => {
      await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
      const page = await open();
      const { images, results } = await page.evaluate(study, {
        indices: full ? [0, 1, 2, 3, 4, 5] : [1, 5],
        opt: full,
      });
      for (const [name, raw] of Object.entries(images))
        fs.writeFileSync(path.join(dir, name + ".png"), Buffer.from(raw, "base64"));
      console.table(results);
      check();
    },
    { width: 1056, height: 682, timeout: 254000 },
  );
}
if (require.main === module)
  main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
