"use strict";
// Check the actual knee, elbow and neck mounts on the combatants. The
// frame and its physical sword reach cannot be faked by root scaling.
const desktop = require("./pc-fixture");

async function inspect() {
  await Art.ready();
  const T = THREE,
    g = new Frost.World(
      Frost.initial(0),
      () => {},
      () => 0.514,
    );
  const totals = {
    guards: 0,
    officers: 0,
    divers: 0,
    samples: 0,
    neck: 0,
    hip: 0,
    reach: 0,
    raises: 0,
    wings: 0,
    shutters: [],
    eyeSeams: [],
    ankleStep: 0,
    lining: 0,
    portraits: 0,
    crops: 0,
    landings: 0,
    boots: 0,
    calf: 0,
    shoe: 0,
    tumbles: 0,
    brake: 0,
    facets: 0,
    sightlines: 0,
  };
  const check = (ok, note) => {
    if (!ok) throw Error(note);
  };
  const world = new T.Vector3();
  function sample(actor, u, t, game = g) {
    actor.userData.pose(u, t, game);
    actor.updateMatrixWorld(true);
    const { position, normal } = actor.userData.hitSurface.geom.attributes;
    check(position.count > 1000 && position.count === normal.count, "incomplete fitted surface");
    for (const array of [position.array, normal.array]) {
      for (let i = 0; i < array.length; i += 31) check(Number.isFinite(array[i]), "unbounded plate");
    }
    totals.samples++;
  }
  // Validate the actual articulated LOD. A polished bevel needs
  // room for specular light. Eye sockets and spell colours must
  // stay separate from the metal finish.
  function facets(actor, kind, zone) {
    const { hilt, hitSurface } = actor.userData;
    const { draw, geom, parts, base } = hitSurface;
    const { finish, polish } = geom.attributes;
    const eyes = Art.foeTailor.visor(actor).userData.expression.iris;
    const active = new Uint8Array(finish.count);
    for (const i of draw.geometry.index.array) active[i] = 1;
    const label = [zone, kind, Art.detail].join("/");
    let iris = 0,
      socket = 0,
      rim = 0,
      blade = 0,
      mask = 0,
      count = 0;
    for (const { joint, region, p, offset } of parts) {
      if (region !== "头部" && joint !== hilt) continue;
      for (let j = 0, k = offset; j < p.length; j += 3, k += 3) {
        const i = k / 3;
        if (!active[i]) continue;
        const metal = finish.getX(i) > 0.5 && finish.getX(i) < 1.42;
        const light = finish.getX(i) > 1.5;
        const mark = polish.getX(i);
        const luma = 0.2126 * base[k] + 0.7152 * base[k + 1] + 0.0722 * base[k + 2];
        check(!(light && mark), "polished light " + label);
        if (eyes.includes(joint)) {
          if (light && luma > 0.1) iris++;
          if (metal && luma < 0.009) socket++;
        } else if (metal && joint === hilt) {
          if (mark === 1 && p[j + 1] > 0.315) {
            check(luma < 0.41, "no highlight headroom " + label);
            blade++;
          }
        } else if (metal && p[j + 2] > 0.07 && Math.abs(p[j + 1]) < 0.17) {
          mask += luma;
          count++;
          if (mark === 1) rim++;
        }
      }
    }
    check(iris >= 8 && socket >= 48, "lost eye contrast " + label);
    check(rim >= 20 && mask / count > 0.185 && mask / count < 0.39, "flat visor " + label);
    if (kind === 0) check(blade >= 80, "missing blade bevel " + label);
    totals.facets += blade + rim;
  }
  // The opening lift should clear the player's sight line to each
  // eye, including the crook around the gemstone. The spell still
  // has to leave the exact simulation socket.
  function channel(actor, unit, zone) {
    const game = new Frost.World(Frost.initial(0));
    game.zone = zone;
    const u = { ...unit, z: 0, walk: 0 };
    game.enemies = [u];
    Object.assign(game.h, { x: 0.17, z: 4.133, angle: Math.PI });
    u.wind = FrostMissiles.channel(game, u);
    const { x, y, z } = FrostMissiles.socket(u, u.wind.orb);
    const target = new T.Vector3(x, y, z);
    const { hitSurface, hilt } = actor.userData;
    const shaft = hitSurface.parts.filter((a) => a.joint === hilt);
    const eyes = Art.foeTailor.visor(actor).userData.expression.iris;
    const tip = new T.Vector3(),
      prev = new T.Quaternion();
    const ray = new T.Ray(new T.Vector3(-3.06, 3.33, 6.85));
    for (let k = 0; k <= 24; k++) {
      u.wind.t = u.wind.max * (1 - k / 24);
      sample(actor, u, 0.5 + (u.wind.max * k) / 24, game);
      if (k) check(prev.angleTo(hilt.quaternion) < 0.19, "snapped casting wrist");
      prev.copy(hilt.quaternion);
      check(Art.motion.support(shaft) > 0.02, "grounded staff");
      tip.set(0, FrostMissiles.gem, 0).applyMatrix4(hilt.matrixWorld);
      if (k < 5 || k > 9) continue;
      for (const joint of eyes) {
        ray.direction.set(0, 0, 0.016).applyMatrix4(joint.matrixWorld).sub(ray.origin).normalize();
        check(ray.distanceToPoint(tip) > 0.43, "staff blocking eyes " + [zone, Art.detail, k]);
        totals.sightlines++;
      }
    }
    check(tip.distanceTo(target) < 0.002, "detached orb");
  }
  // Work from the visible index buffer. Character picking deliberately
  // retains every triangle, even when a software display uses fewer.
  function inspectLegs(actor, label) {
    const { hitSurface, footsteps } = actor.userData;
    const { draw, parts } = hitSurface;
    const ray = new T.Ray(),
      hit = new T.Vector3();
    const ix = draw.geometry.index.array;
    function profile(joint) {
      const vertices = [];
      for (const { joint: node, p, offset } of parts) {
        if (node !== joint) continue;
        const first = offset / 3,
          end = first + p.length / 3;
        const points = Array.from({ length: p.length / 3 }, (_, i) => new T.Vector3().fromArray(p, i * 3));
        for (let n = 0; n < ix.length; n += 3) {
          if (ix[n] < first || ix[n] >= end) continue;
          vertices.push(points[ix[n] - first], points[ix[n + 1] - first], points[ix[n + 2] - first]);
        }
      }
      return (at, dir) => {
        ray.origin.set(...at);
        ray.direction.set(...dir);
        let depth = 0;
        for (let i = 0; i < vertices.length; i += 3)
          if (ray.intersectTriangle(vertices[i + 2], vertices[i + 1], vertices[i], true, hit))
            depth = Math.max(depth, hit.distanceTo(ray.origin));
        return depth;
      };
    }
    for (const { leg, pads } of footsteps.soles) {
      const knee = profile(leg.shin),
        foot = profile(leg.shoe);
      for (const y of [-0.44, -0.295, -0.177, -0.076, -0.017, 0.028]) {
        for (let k = 0; k < 12; k++) {
          const a = ((k + 0.037) * Math.PI) / 6;
          const r = knee([0, y, 0], [Math.sin(a), 0, Math.cos(a)]);
          check(r > 0.031 && r < 0.247, "open or enlarged greave " + [label, y, k, r]);
          totals.calf++;
        }
      }
      for (const z of [-0.122, -0.066, 0.006, 0.113, 0.186, 0.25, 0.31, 0.341]) {
        for (let k = 0; k < 8; k++) {
          const a = ((k + 0.017) * Math.PI) / 4;
          const r = foot([0, -0.56, z], [Math.sin(a), Math.cos(a), 0]);
          check(r > 0.009 && r < 0.238, "open or distorted boot " + [label, z, k, r]);
          totals.shoe++;
        }
      }
      check(
        pads.length === 2 && pads[0].local.z < -0.038 && pads[1].local.z > 0.169,
        "lost heel or ball of foot",
      );
    }
  }
  function measure(actor, role) {
    const { hilt: held, plates, hitSurface } = actor.userData;
    const hilt = role === 3 && g.zone === 1 ? held.parent : held;
    const arm = hilt.parent.parent;
    const hand = hilt.parent;
    check(plates.size === 3, "missing fastening");
    check(arm.position.x < -0.19 && arm.position.x > -0.35, "socket width");
    check(Math.abs(hand.position.y + 0.416) < 0.001, "upper arm length changed");
    check(Math.abs(hilt.position.y + 0.428) < 0.004, "grip moved");
    if (role === 3) {
      totals.divers++;
      return;
    }
    const one = (name) => hitSurface.parts.find((p) => p.region === name)?.joint;
    const thigh = one("大腿"),
      shin = one("小腿"),
      head = one("头部");
    check(thigh.position.y > 1.14 && Math.abs(thigh.position.x) < 0.152, "hip spacing");
    check(shin.position.y < -0.51, "compressed thigh");
    check(head.scale.x < 0.72 && head.scale.x > 0.55, "helmet scale");
    check(head.position.y > 2.06, "neck missing");
    check(actor.scale.x === actor.scale.y && actor.scale.z === actor.scale.x, "root aspect");
    totals.neck = Math.max(totals.neck, head.scale.x);
    totals.hip = Math.max(totals.hip, Math.abs(thigh.position.x));
    totals.guards++;
  }
  function visorSeams(actor) {
    const head = Art.foeTailor.visor(actor);
    const { geom, draw } = actor.userData.hitSurface;
    const ray = new T.Raycaster(),
      forward = new T.Vector3();
    // Scan the lower, slanted edge from the front and both sides. The
    // iron socket must not swallow the slit or swell into a bright dot.
    for (const [i, eye] of head.userData.expression.iris.entries()) {
      const counts = [];
      for (const yaw of [0, 0.39, -0.39]) {
        forward.set(-Math.sin(yaw), -0.096, -Math.cos(yaw)).transformDirection(head.matrixWorld);
        let lit = 0;
        for (let j = -10; j <= 10; j++) {
          const x = j * 0.004;
          eye.localToWorld(world.set(i ? x : -x, 0.235 * x - 0.006, 0.019));
          ray.set(world.addScaledVector(forward, -0.083), forward);
          const hit = ray.intersectObject(draw, false)[0];
          if (hit && geom.attributes.finish.getX(hit.face.a) === 2) lit++;
        }
        counts.push(lit);
        check(lit >= 10 && lit < 20, "smith's eye seam obscured or unbounded: " + lit);
      }
      totals.eyeSeams.push(counts);
    }
  }
  function closeCombat(actor, cast) {
    const camera = new T.PerspectiveCamera(49.5, 1.6, 0.093, 184);
    const ctx = document.createElement("canvas").getContext("2d");
    const game = new Frost.World(Frost.initial(0));
    const e = cast.e;
    game.zone = 1;
    game.enemies = [e];
    game.lock = e;
    const view = Object.assign(Object.create(FrostView.prototype), {
      camera,
      ctx,
      game,
      units: new Map([[e, actor]]),
      pc: FrostPC.fresh(),
    });
    const words = ["发力　70", "99", "电火 13", "断扣 164"];
    const captions = [];
    ctx.fillText = (text, x, y) => {
      if (!words.includes(text)) return;
      const size = parseFloat(ctx.font.split("px")[0].replace("bold ", ""));
      captions.push({ x, y, w: ctx.measureText(text).width * 0.5, size });
    };
    // Actual shoulder follow and attack rig, from the lift to impact.
    for (const age of [0.15, 0.585, 0.943, 1.02]) {
      const q = FrostTactics.seek(cast, cast.tell * age, 0);
      actor.userData.pose(e, q.t + 0.82, cast.g);
      actor.updateMatrixWorld(true);
      for (const [w, h, reach, zoom] of [
        [1280, 800, 2.583, 1],
        [960, 600, 1.674, 0.78],
        [2560, 1080, 1.327, 0.88],
      ]) {
        Object.assign(game.h, { x: e.x, z: e.z + reach, angle: Math.PI });
        view.chase = FrostChase.state();
        for (let i = 0; i < 14; i++) FrostChase.track(game, view.chase, 0.08, zoom);
        const cam = FrostChase.pose(view.chase, game.h);
        camera.position.set(cam.x, cam.y, cam.z);
        camera.lookAt(cam.tx, cam.ty, cam.tz);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        Object.assign(view, { w, h });
        const [head] = FrostPursuit.visors(view);
        check(head?.size > 10, "helmet missing in close view");
        for (const ink of [false, true])
          for (const dt of [1 / 120, 1 / 20]) {
            view.pc.ink = ink;
            view.text = words.map((s, j) => ({
              s,
              x: e.x,
              z: e.z,
              c: "#fff",
              side: 0,
              t: j * 0.038,
              echo: j === 2,
              crit: j === 3,
            }));
            captions.length = 0;
            view.labels(dt);
            check(captions.length === words.length, "hidden damage");
            const boxes = [head];
            for (const a of captions) {
              check(a.x > a.w && a.x + a.w < w && a.y > a.size, "damage outside view");
              for (const b of boxes)
                check(
                  Math.abs(a.x - b.x) >= a.w + b.w || a.y - b.y >= a.size || b.y - a.y >= b.size,
                  "damage covered a face or another number",
                );
              boxes.push(a);
            }
          }
      }
    }
  }
  function hammer() {
    const actor = Art.contours.actor(() => Art.warrior(2, 1));
    const guide = FrostTactics,
      state = guide.state();
    guide.open(state, "crown", 1);
    const [cast, stroke] = guide.lesson(state).moves;
    const { hilt, plates } = actor.userData;
    const maul = hilt.parent.parent,
      shield = plates.get(1).node.parent.parent;
    let brow;
    actor.traverse((o) => {
      if (o.userData.expression) brow = o;
    });
    check(!!brow, "no eye frame on crowned smith");
    const hammerPose = (step, mark) => {
      const q = guide.seek(step, step.tell * mark, 0);
      actor.userData.pose(step.e, 0.76 + q.t, step.g);
      actor.updateMatrixWorld(true);
      const p = maul.getWorldPosition(new T.Vector3()),
        s = shield.getWorldPosition(new T.Vector3());
      const angle = brow.getWorldDirection(new T.Vector3());
      const split = p.y - s.y;
      check(Math.abs(split) < 0.39 && angle.y < -0.043, "smith missed the knight");
      totals.raises++;
      return { split, point: hilt.localToWorld(new T.Vector3(0, 1.21, 0)) };
    };
    const rest = hammerPose(cast, 0.01),
      peak = hammerPose(cast, 0.667);
    const held = hammerPose(cast, 0.667),
      slam = hammerPose(cast, 0.944);
    check(peak.split - rest.split > 0.121 && slam.split < -0.02, "hammer shoulder did not transfer weight");
    check(peak.point.y - slam.point.y > 2.4, "shortened downswing");
    check(held.point.distanceTo(peak.point) < 1e-6, "paused hammer drift");
    const back = hammerPose(stroke, 0.612);
    check(back.split - rest.split > 0.117, "stiff weapon shoulder");
    const pistons = [];
    actor.traverse((o) => {
      if (o.name === "Piston housing") pistons.push(o);
    });
    check(pistons.length === 2, "missing cylinder");
    for (const housing of pistons) {
      const piston = housing.children[1];
      const meshes = [];
      piston.traverse((o) => {
        if (o.isMesh) meshes.push(o);
      });
      check(meshes.length === 2, "split piston batches");
      const cold = meshes.find((o) => o.material === Art.verdigris(0).material);
      check(cold && cold.geometry.index.count < 2100, "unfinished iron");
    }
    closeCombat(actor, cast);
    Art.release(actor);
  }
  function salute() {
    const actor = Art.contours.actor(() => Art.warrior(2, 2));
    const guide = FrostTactics,
      state = guide.state();
    guide.open(state, "crown", 2);
    const [cast, ordinary] = guide.lesson(state).moves;
    const camera = new T.PerspectiveCamera(49.5, 4 / 3, 0.093, 184);
    const { geom, draw } = actor.userData.hitSurface;
    const positions = geom.attributes.position;
    const p = { all: [cast.e], index: 0 };
    const scene = { game: cast.g, frozen: p };
    const m = new T.Matrix4();
    // Walk both sides of the sword so the automatic subject camera must
    // select a clear angle while the keeper lifts the grip above his eyes.
    for (const side of [-1, 0, 1]) {
      const t = guide.seek(cast, 0.94 * (cast.tell + 0.92 * cast.span), 0).t;
      actor.userData.pose(cast.e, t + 0.81, cast.g);
      actor.updateMatrixWorld(true);
      cast.g.h = {
        ...cast.g.h,
        x: cast.e.x + Math.sin(side * 0.62) * 1.741,
        z: cast.e.z + Math.cos(side * 0.62) * 1.741,
      };
      FrostStill.act(scene, "reset");
      const r = p.radius * Math.cos(p.pitch);
      camera.position.set(
        p.x + r * Math.sin(p.yaw),
        p.y + p.radius * Math.sin(p.pitch),
        p.z + r * Math.cos(p.yaw),
      );
      camera.lookAt(p.x, p.y, p.z);
      camera.updateMatrixWorld();
      m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(draw.matrixWorld);
      let edge = 0;
      for (let i = 0; i < positions.count; i++) {
        world.fromBufferAttribute(positions, i).applyMatrix4(m);
        edge = Math.max(edge, Math.abs(world.x), Math.abs(world.y));
      }
      check(edge < 0.97 && edge > 0.51, "blade outside photo " + edge);
    }
    const zoom = p.radius;
    guide.seek(ordinary, ordinary.tell * 0.4, 0);
    FrostStill.act(scene, "reset");
    check(p.radius < zoom, "ordinary sword remains zoomed out");
    Art.release(actor);
  }
  function foreground(game, actor, subject) {
    // A second frozen enemy can stand in the lens when inspecting the
    // creature behind it. Locate the actual front plate along the sightline.
    const target = game.h;
    const camera = new T.PerspectiveCamera(49.5, 1.6, 0.093, 184);
    const direction = new T.Vector3(0, 0, -1);
    const from = new T.Vector3(subject.x, 1.34, subject.z + 6);
    const hit = new T.Raycaster(from, direction).intersectObject(actor.userData.hitSurface.draw, false)[0];
    check(hit, "cannot locate front plate in F3");
    camera.position.copy(hit.point).addScaledVector(direction, -0.138);
    camera.updateMatrixWorld();
    const shutter = { all: [target, subject], index: 0 },
      shadowMap = { needsUpdate: false };
    let during = null,
      fail = false;
    const view = {
      frozen: shutter,
      camera,
      quality: "fast",
      units: new Map([[subject, actor]]),
      gl: {
        shadowMap,
        render() {
          during = actor.visible;
          if (fail) throw Error("cancelled export");
        },
      },
    };
    function render(expected) {
      const matrix = camera.matrixWorld.clone();
      const before = actor.visible;
      during = null;
      try {
        FrostStill.render(view);
      } catch (e) {
        if (!fail || e.message !== "cancelled export") throw e;
      }
      check(during === expected && actor.visible === before, "clipped actor leaked from F3");
      check(camera.matrixWorld.equals(matrix), "F3 changed manual framing");
      totals.crops++;
    }
    render(false);
    check(shadowMap.needsUpdate, "foreground shadow remained");
    shadowMap.needsUpdate = false;
    fail = true;
    render(false);
    fail = false;
    check(!shadowMap.needsUpdate, "unchanged crop refreshed shadow");
    shutter.index = 1;
    render(true);
    check(shadowMap.needsUpdate, "subject shadow not restored");
    shutter.index = 0;
    camera.position.z += 1.87;
    camera.updateMatrixWorld();
    render(true);
    actor.visible = false;
    render(false);
    actor.visible = true;
  }
  // A casting order zeroes walk at once. The supporting leg has to stay
  // under the actor while the other finishes its swing. Query the actual
  // shoe geometry and the same footprint batch as the gameplay camera.
  function stride(game, u) {
    const id = u.hollow;
    const actor = Art.contours.actor(() => Art.hollow(id));
    const { soles, state } = actor.userData.footsteps;
    const pads = soles.map(({ leg }) => ({
      boot: actor.userData.hitSurface.parts.filter((p) => p.joint === leg.ankle),
      at: new T.Vector3(),
    }));
    const notes = [];
    const v = {
      camera: new T.PerspectiveCamera(),
      scene: new T.Scene(),
      game,
      t: 0,
      feedback: true,
      footSound(o) {
        notes.push(o);
      },
    };
    const batch = FrostFX.treads.create(v);
    const pace = FrostHollows.stats[id][1] / 40;
    const start = u.z;
    let stopped = 0;
    u.z -= 1.17;
    for (let k = 0; k < 90; k++) {
      v.t = k / 40;
      if (k < 41) {
        u.angle = -0.297 + k * 0.017;
        u.z += Math.cos(u.angle) * pace;
        u.x += Math.sin(u.angle) * pace;
        u.walk += pace * 3.376;
      } else if (k === 41) {
        FrostHollows.begin(game, u, id);
        check(!u.walk && u.order, "cast did not interrupt pursuit");
      } else if (k < 59) {
        u.order.t -= 0.025;
      } else {
        u.order = null;
        u.stun = u.iceTime = 0.17;
      }
      sample(actor, u, v.t, game);
      const before = notes.length;
      batch.contact(actor, false, u.kind === 2);
      batch.contact(actor, false, u.kind === 2);
      batch.update();
      check(notes.length === state.steps && notes.length <= before + 1, "duplicate or missing step");
      check(k < 59 || (state.freeze && before === notes.length), "frozen boot sounded");
      let grounded = 0;
      for (const [i, { leg }] of soles.entries()) {
        const { boot, at } = pads[i];
        const f = state.feet[i];
        const h = Art.motion.support(boot);
        check(Math.abs(h - f.clearance * actor.scale.y - 0.006) < 0.001, "sliding through the floor");
        check(Math.abs(leg.ankle.position.length() - 0.515) < 1e-5, "stretched greave");
        leg.ankle.getWorldPosition(world);
        if (h < 0.007) grounded++;
        if (k) {
          const d = world.distanceTo(at);
          check(d < 0.31, "snapped ankle " + [id, k, d]);
          if (k === 41) stopped = Math.max(stopped, d);
        }
        if (f.strike) {
          const o = notes.at(-1);
          check(h < 0.0091 && f.down && o.inside && o.right === f.d > 0, "unplanted impact");
          check(
            Math.hypot(world.x - o.x, world.z - o.z) < 0.119 &&
              o.material === FrostFootwork.paving(game, o.x, o.z),
            "misplaced contact",
          );
        }
        at.copy(world);
      }
      check(grounded, "no support while stopping");
      if (k === 25 || k === 49) {
        sample(actor, u, v.t, game);
        batch.contact(actor, false, u.kind === 2);
        for (const [i, { leg }] of soles.entries()) {
          leg.ankle.getWorldPosition(world);
          check(state.freeze && world.distanceTo(pads[i].at) < 1e-5, "foot moved on a repeated frame");
        }
      }
    }
    check(notes.length >= 2 && u.z > start, "step track not exercised");
    totals.boots += notes.length;
    totals.brake = Math.max(totals.brake, stopped);
    // The maul always stays in hand. A diving hook or a suspended lamp can
    // also be knocked away, leaving the same hand empty during the fall.
    const count = notes.length;
    const castOff = id !== 3 && Art.detail === "fast";
    if (castOff) {
      const prop = FrostFX.surface.weapon(actor);
      check(prop, "removable implement stayed attached");
      Art.release(prop);
    }
    const angle = id === 1 ? -2.85 : id === 3 ? -2.28 : -0.566;
    const hit = { side: Math.sin(angle), forward: Math.cos(angle), force: 1.24, yaw: 1 };
    Object.assign(u, { hp: 0, stun: 0, iceTime: 0, reaction: { life: 0.328, span: 0.328, hit } });
    for (let k = 0; k < 19; k++) {
      u.fall = 0.0001 + k * 0.037;
      u.reaction.life = Math.max(0, 0.328 - u.fall);
      sample(actor, u, v.t + u.fall, game);
      if (!k) {
        for (const [i, { leg }] of soles.entries()) {
          leg.ankle.getWorldPosition(world);
          check(world.distanceTo(pads[i].at) < 0.094, "lost footing before the first buckle");
        }
      }
      const floor = Art.motion.support(actor.userData.hitSurface.parts);
      check(floor > 0.001, "weapon or limb below stone " + [id, k, floor]);
      batch.contact(actor, false, u.kind === 2);
      check(state.freeze && state.feet.every((f) => !f.strike) && notes.length === count, "posthumous step");
      totals.tumbles++;
    }
    Art.release(v.scene);
    Art.release(actor);
  }
  function submerged() {
    const game = new Frost.World(
      Frost.initial(0),
      () => {},
      () => 0.37,
    );
    FrostDelve.camp(game);
    const dock = game.delve.map.rooms[FrostCatacomb.dock];
    game.h.x = dock.x;
    game.h.z = dock.z + 2.81;
    const enemy = (i) => FrostHollows.unit(game.delve, dock, i, dock.x, dock.z, 0);
    const ray = new T.Raycaster();
    for (const i of [0, 1, 3]) stride(game, enemy(i));
    for (const i of [0, 1]) {
      const actor = Art.contours.actor(() => Art.hollow(i));
      const { geom, draw } = actor.userData.hitSurface;
      const face = Art.foeTailor.visor(actor);
      const u = enemy(i);
      // Read the outermost triangle through the real impact cage, then
      // along the two slanted eyes of the porcelain mask. A glowing bulb
      // behind a closed shutter must not count as a visible warning.
      const facing = new T.Vector3();
      const line = () => {
        sample(actor, u, 0.77, game);
        facing.set(0, 0, -1).transformDirection(face.matrixWorld);
        let lit = 0;
        for (let s = -12; s <= 12; s++) {
          const x = s * (i ? 0.009 : 0.008);
          const y = i ? 0.047 + (Math.abs(x) - 0.069) * 0.296 : 0.019;
          ray.set(face.localToWorld(world.set(x, y, i ? 0.329 : 0.55)), facing);
          const hit = ray.intersectObject(draw, false)[0];
          if (hit && geom.attributes.finish.getX(hit.face.a) === 2) lit++;
        }
        return lit;
      };
      const rest = line();
      if (!i) foreground(game, actor, u);
      FrostHollows.begin(game, u, i);
      u.order.t = u.order.max * 0.07;
      const cast = line();
      check(rest > 0 && cast > rest && cast === line(), "obscured or drifting warning light");
      u.stun = 0.72;
      check(line() === 0, "stunned caster still aiming");
      Object.assign(u, { stun: 0, hp: 0, fall: 0.23, order: null });
      check(line() === 0, "light remained after defeat");
      totals.shutters.push([rest, cast]);
      if (i) hem(game, actor, enemy(i));
      Art.release(actor);
    }
    const actor = Art.contours.actor(() => Art.hollow(5));
    const u = enemy(5);
    const body = actor.children[0];
    const feet = body.children.slice(1).map((thigh) => {
      const ankle = thigh.children[0].children[0];
      const sole = actor.userData.hitSurface.parts.filter((p) => p.joint === ankle);
      check(sole.length > 0, "missing shoe");
      return { ankle, sole, at: new T.Vector3() };
    });
    check(feet.length === 2, "missing legs");
    // Idle -> glide -> cast. Ground locomotion must not plant the feet
    // of a flying enemy, jerk the knee, or lengthen either leg.
    for (let k = 0; k <= 72; k++) {
      if (k < 48) u.walk = Math.max(0, k - 12) * 0.26;
      else {
        if (k === 48) FrostHollows.begin(game, u, 9);
        u.order.t = (u.order.max * (72 - k)) / 24;
      }
      sample(actor, u, k / 30, game);
      for (const { ankle, sole, at } of feet) {
        ankle.getWorldPosition(world);
        const delta = k ? world.distanceTo(at) : 0;
        check(delta < 0.17, "hover snapped by " + delta);
        check(Art.motion.support(sole) > 0.009, "floating foot planted");
        check(Math.abs(ankle.position.y + 0.515) < 1e-5, "extended hovering ankle");
        totals.ankleStep = Math.max(totals.ankleStep, delta);
        at.copy(world);
      }
    }
    seraphPortrait(game, actor, enemy(5));
    // A falling attacker can roll onto a pointed shoe, the tip of a
    // ribbon or either end of the sceptre. Probe the actual fused rig,
    // through the initial collapse and the roll up to the ash fade.
    for (const angle of [0, 1.13, 2.74, -1.83]) {
      const hit = { side: Math.sin(angle), forward: Math.cos(angle), force: 1.24, yaw: 1 };
      const fallen = Object.assign(enemy(5), { hp: 0, reaction: { life: 0.328, span: 0.328, hit } });
      for (let i = 1; i <= 30; i++) {
        fallen.fall = i * 0.023;
        sample(actor, fallen, 6.18 + fallen.fall * 1.269, game);
        const floor = Art.motion.support(actor.userData.hitSurface.parts);
        check(floor > -0.003, "sceptre, ribbons or toes below stone " + floor);
        for (const { ankle } of feet) check(Math.abs(ankle.position.y + 0.515) < 1e-5, "moved ankle hinge");
        totals.landings++;
      }
    }
    Art.release(actor);
  }
  function seraphPortrait(game, actor, u) {
    const frozen = { all: [u], index: 0 };
    game.enemies = [u];
    const view = { game, frozen, units: new Map([[u, actor]]) };
    const face = Art.foeTailor.visor(actor);
    const { parts, draw } = actor.userData.hitSurface;
    const origin = new T.Vector3(),
      ray = new T.Raycaster();
    let t = 3.11;
    for (const move of [9, 10, 11, 12]) {
      FrostHollows.begin(game, u, move);
      for (const age of [0.08, 0.326, 0.873]) {
        u.order.t = u.order.max * (1 - age);
        sample(actor, u, (t += 0.053), game);
        FrostStill.act(view, "reset");
        const { yaw, pitch, radius, x, y, z } = frozen;
        const r = radius * Math.cos(pitch);
        origin.set(x + r * Math.sin(yaw), y + radius * Math.sin(pitch), z + r * Math.cos(yaw));
        // Test the actual merged weapon, both arms and the wings. At
        // least two of the three face landmarks must belong to the helm.
        let seen = 0;
        for (const dx of [-0.062, 0, 0.062]) {
          const aim = face.localToWorld(world.set(dx, 0.051, 0.256));
          ray.set(origin, aim.sub(origin).normalize());
          const hit = ray.intersectObject(draw, false)[0];
          if (!hit) continue;
          const i = hit.face.a * 3;
          let joint = parts.find((o) => i >= o.offset && i < o.offset + o.p.length)?.joint;
          while (joint && joint !== face) joint = joint.parent;
          if (joint) seen++;
        }
        check(seen >= 2, "the raised light covered the face in F3: " + [move, age, seen]);
        frozen.review = { active: true, tape: { clips: [{}] } };
        FrostStill.act(view, "reset");
        check(Math.abs(FrostChase.wrap(frozen.yaw - yaw)) < 1e-5, "replay switched shoulders");
        frozen.review = null;
        totals.portraits++;
      }
      u.order = null;
    }
  }
  // Intersect horizontal rays from inside the gown through the actual
  // greaves. A foot may peek out below the hem, never through a fold.
  function hem(game, actor, u) {
    let skirt;
    actor.traverse((o) => {
      if (o.userData.flow) skirt = o;
    });
    check(skirt, "missing closed robe");
    check(
      skirt.material.shadowSide === T.BackSide && skirt.castShadow && skirt.receiveShadow,
      "closed robe must cast shadow from its back face",
    );
    const p = new T.Vector3(),
      edge = p.clone(),
      axis = p.clone();
    const inv = new T.Matrix4(),
      mat = inv.clone(),
      ray = new T.Raycaster();
    const bones = actor.children[0].children.slice(1).flatMap((thigh) => {
      const shin = thigh.children[0];
      return [thigh, shin, shin.children[0]];
    });
    const pieces = actor.userData.hitSurface.parts.filter((part) => bones.includes(part.joint));
    const start = totals.lining;
    for (let i = 0; i <= 36; i++) {
      if (i < 24) {
        u.walk = i * 0.284;
        u.z += 0.068;
      } else {
        if (i === 24) FrostHollows.begin(game, u, 1);
        u.order.t = (u.order.max * (36 - i)) / 12;
      }
      sample(actor, u, 1 + i / 30, game);
      inv.copy(skirt.matrixWorld).invert();
      for (const part of pieces) {
        mat.multiplyMatrices(inv, part.joint.matrixWorld);
        let far = 0;
        for (let k = 0; k < part.p.length; k += 3) {
          p.fromArray(part.p, k).applyMatrix4(mat);
          if (p.y < 0.296 || p.y > 1.144) continue;
          const r = p.x * p.x + p.z * p.z;
          if (r > far) {
            far = r;
            edge.copy(p);
          }
        }
        if (!far) continue;
        axis.set(0, edge.y, 0).applyMatrix4(skirt.matrixWorld);
        edge.applyMatrix4(skirt.matrixWorld).sub(axis);
        const reach = edge.length();
        ray.set(axis, edge.normalize());
        const seam = ray.intersectObject(skirt, false).at(-1);
        check(seam && seam.distance >= reach - 0.001, "boot pierced the robe at frame " + i);
        totals.lining++;
      }
    }
    check(totals.lining - start > 130, "missing leg samples");
  }
  for (const low of [false, true]) {
    Art.configure(low);
    Art.detail = low ? "fast" : "fine";
    for (const zone of [0, 1, 2]) {
      g.zone = zone;
      for (const [kind, variant] of [
        [0, {}],
        [1, {}],
        [2, {}],
        [0, { elite: zone + 1 }],
        [2, { vault: true }],
        [0, { night: true }],
        [1, { night: true, reflection: zone === 1 }],
      ]) {
        const actor = Art.contours.actor(() => Art.warrior(kind, zone, [], false, null, variant));
        const unit = {
          kind,
          hp: 77,
          max: 77,
          x: 0,
          z: -2.74,
          angle: 0,
          walk: 0,
          stun: 0,
          flash: 0,
          swing: 0,
          hot: 0,
        };
        sample(actor, unit, 0.12);
        measure(actor, kind);
        inspectLegs(actor, [kind, zone, Art.detail]);
        if (low) {
          const surface = actor.userData.hitSurface;
          Art.contours.choose(surface.draw, "normal");
          inspectLegs(actor, [kind, zone, "normal"]);
          Art.contours.choose(surface.draw, Art.detail);
        }
        if (variant.elite === 2) visorSeams(actor);
        for (let j = 0; j < 13; j++) {
          unit.walk = j * 0.49;
          sample(actor, unit, 0.144 + j / 30);
          const hand = actor.userData.hilt,
            origin = hand.parent.localToWorld(world.set(0, 0, 0));
          const aim = hand.getWorldPosition(new T.Vector3());
          const span = origin.distanceTo(aim) / actor.scale.x;
          check(Math.abs(span - 0.428) < 0.002, "moving grip stretched");
          totals.reach = Math.max(totals.reach, span);
        }
        if (kind < 2 && !variant.elite && !variant.night) {
          facets(actor, kind, zone);
          if (kind === 1) channel(actor, unit, zone);
        }
        Art.release(actor);
      }
      const diver = Art.hollow([0, 1, 3][zone], false);
      sample(diver, { kind: 2, hp: 77, x: 0, z: 0, angle: 0, walk: 0, stun: 0, swing: 0 }, 0.25);
      measure(diver, 3);
      Art.release(diver);
    }
    hammer();
    salute();
    submerged();
    g.zone = 2;
    const seraph = Art.contours.actor(() => Art.hollow(5));
    sample(seraph, { kind: 2, hp: 77, max: 77, x: 0, z: 0, angle: 0, walk: 0, stun: 0, swing: 0 }, 0.534);
    measure(seraph, 3);
    const wings = seraph.userData.hitSurface.geom.attributes.position;
    const span = new T.Box3().setFromBufferAttribute(wings).getSize(world).x;
    check(span > 4.7 && span < 5.6, "shrunken or detached wing " + span);
    totals.wings = Math.max(totals.wings, span);
    Art.release(seraph);
    g.boarding = FrostBoarding.begin(g);
    for (const i of [0, 1]) {
      const actor = Art.boarding.create(i);
      const unit = g.enemies.find((e) => e.boarder === i);
      sample(actor, unit, 0.12);
      const { head, arms, legs } = actor.userData.officer;
      check(head.scale.x < 1.02, "captain head");
      check(arms.length === 2 && legs.length === 2, "missing officer joint");
      totals.officers++;
      Art.release(actor);
    }
    g.boarding = null;
    g.enemies = [];
  }
  return totals;
}
async function run() {
  await desktop(
    "foe-tailor-rigs",
    async ({ context, open, check }) => {
      await context.route("**/play.js", (r) =>
        r.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
      );
      const page = await open();
      console.log("Enemy suits, armour sockets and planted limbs", await page.evaluate(inspect));
      check();
    },
    { rig: true, timeout: 220000 },
  );
}
if (require.main === module)
  run().catch((e) => {
    console.error(e.stack);
    process.exitCode = 1;
  });
