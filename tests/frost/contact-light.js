"use strict";
// Read the actual alpha channel of one shadow draw. Lift a foot without
// changing the support leg, then alternate models sharing the same shader.
const desktop = require("./pc-fixture");

async function read() {
  await Art.ready();
  const T = THREE;
  Art.configure(false);
  Art.detail = "fine";
  const scene = new T.Scene();
  const eye = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 10);
  eye.position.set(0, 5, 0);
  eye.up.set(0, 0, -1);
  eye.lookAt(0, 0, 0);
  eye.layers.set(1);
  const renderer = new T.WebGLRenderer({ alpha: true });
  const size = 256;
  renderer.setSize(size, size, false);
  const gl = renderer.getContext();
  const ink = new Uint8Array(size * size * 4);
  const pos = new T.Vector3();
  function check(pass, ...why) {
    if (!pass) throw Error(why.join(" "));
  }
  function model(kind, angle) {
    const s = Frost.initial(0);
    const actor = Art.warrior(kind, kind === -1 ? -1 : 2, s.equip, false, s.tide);
    const shade = actor.children.find((o) => o.userData.floorContact);
    shade.layers.set(1);
    const world = new Frost.World(
      s,
      () => {},
      () => 0.62,
    );
    const u = { ...world.h, kind, x: 0, z: 0, hp: 100, walk: 0, angle, swing: 0 };
    actor.userData.pose(u, 0.73, world);
    actor.visible = false;
    scene.add(actor);
    const soles = actor.userData.footsteps.soles;
    const rest = soles.map((sole) => sole.leg.ankle.position.clone());
    actor.updateMatrixWorld(true);
    const points = soles.flatMap((sole) =>
      sole.pads.map((pad) => pos.copy(pad.local).applyMatrix4(sole.leg.ankle.matrixWorld).clone()),
    );
    return (lift, height = 0.4) => {
      for (const [i, p] of soles.entries()) {
        const ankle = p.leg.ankle;
        ankle.position.copy(rest[i]);
        if (i === lift) ankle.position.y += height;
      }
      actor.visible = true;
      renderer.render(scene, eye);
      actor.visible = false;
      check(renderer.info.render.calls === 1, "extra draw", renderer.info.render.calls);
      gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, ink);
      check(gl.getError() === gl.NO_ERROR, "invalid context");
      for (const program of renderer.info.programs)
        check(program.diagnostics?.runnable !== false, "shader compile");
      return points.map((p) => {
        pos.copy(p).project(eye);
        const x = Math.floor((pos.x + 1) * size * 0.5);
        const y = Math.floor((pos.y + 1) * size * 0.5);
        return ink[4 * (y * size + x) + 3];
      });
    };
  }
  try {
    const player = model(-1, -0.59);
    const guard = model(0, 0.73);
    const result = [];
    for (const render of [player, guard, player]) {
      for (const i of [0, 1]) {
        const flat = render(-1),
          rising = render(i, 0.125),
          clear = render(i);
        result.push({ flat, rising, clear });
        for (let j = 0; j < 4; j++) {
          check(flat[j] >= 184, "weak contact", j, flat);
          if (j >> 1 === i) {
            check(
              flat[j] - rising[j] > 20 && rising[j] - clear[j] > 15,
              "wrong lift",
              i,
              j,
              flat,
              rising,
              clear,
            );
          } else {
            check(Math.abs(flat[j] - clear[j]) <= 5, "support moved", flat, clear);
          }
        }
      }
    }
    check(JSON.stringify(result.slice(0, 2)) === JSON.stringify(result.slice(-2)), "shared uniforms");
    return result;
  } finally {
    Art.release(scene);
    renderer.dispose();
  }
}

desktop(
  "contact-light",
  async ({ open, context, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
    const page = await open();
    console.log("Heel and forefoot opacity from both material instances", await page.evaluate(read));
    check();
  },
  { width: 960, height: 600 },
).catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
