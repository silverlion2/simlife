"use strict";
// Both officers transfer their weight through the soles. The hook, the
// rammer and the little folding ram have their own contact paths. Hands
// follow those paths; animation never advances a simulation timer.
(() => {
  const B = Art.boarding,
    Orders = FrostBoarding,
    { T } = Art;
  const { V, ease, sides } = B;
  const { abs, cos, sin, PI, sqrt, max, min } = Math;
  const { clamp, mix, wrap, bearing } = FrostBoardSteel;
  const actorScale = [1.246, 0.97];
  function state(actor, kit, e, time, game) {
    const live = Orders.read(e);
    if (live && live.phase !== "down") kit.source = live;
    const down = clamp(e.fall || 0),
      s = live || kit.source;
    const t = (s?.clock ?? time) + down * 1.291;
    const a = s?.a,
      mate = kit.mate;
    const active = a && s.phase !== "watch" && s.phase !== "down" && !down;
    const id = active ? a.id : "";
    const started = active && s.phase === "wind";
    const after = active && (s.phase === "recover" || s.phase === "open");
    const firing = active && s.phase === "strike";
    const age = s?.age || 0;
    // Only a fouled chain stays fully extended across the punish window.
    const lodged = after && s.reason === "foul";
    const clear = after
      ? lodged
        ? ease((age - s.rest + 0.481) / 0.441)
        : ease(age / min(0.592, 0.847 * s.rest))
      : 0;
    const release = active ? 1 - clear : 0;
    const prep = active ? clamp(a.elapsed / a.tell) : 0;
    const ready = id === "recall" ? 1 : ease(prep / 0.528);
    const rate = active ? a.at || 0 : 0;
    const reach = id === "recall" || firing || a?.taut ? 1 : ease((prep - 0.496) / 0.504);
    const stagger = Art.motion.stagger(e);
    const open = max(
      stagger,
      s?.phase === "open" ? ease(age / 0.114) * (1 - ease((age / s.rest - 0.63) / 0.36)) : 0,
    );
    const m = Art.motion.sample(actor, e, mate ? 1.158 : 1.624);
    const surrender = mate && s?.reason === "strike";
    const raise = surrender ? ease((down - 0.109) / 0.474) : 0;
    const drop = surrender ? 0 : down;
    const buckle = ease((drop - 0.064) / 0.453);
    const fold = s?.folded ? ease((t - (kit.released ??= t)) / 0.611) : 0;
    const rush = id === "winch" ? sin(PI * rate) * release : 0;
    const stance = actor.userData.footsteps.state;
    const weight = ready * release;
    const actorUnit = started ? { ...e, wind: { t: max(0, a.tell - a.elapsed), max: a.tell } } : e;
    if (!down) FrostFootwork.advance(stance, actorUnit, t, kit.scale);
    else stance.freeze = true;
    const run = min(0.971, stance.run || 0) * (1 - buckle);
    return {
      s,
      a,
      e,
      id,
      game,
      mate,
      scale: kit.scale,
      active,
      started,
      firing,
      t,
      down,
      m,
      open,
      prep,
      rate,
      reach,
      ready,
      clear,
      release,
      weight,
      after,
      age,
      stance,
      drop,
      buckle,
      raise,
      rush,
      fold,
      run,
      stride: stance.step || 0,
    };
  }
  // Work out a two-bone chain with a signed elbow/knee pole. Keep the
  // upper arm off its ribcage. Clamp the grip before over-extending so
  // a long swept edge can fly out of the hand but never stretch a limb.
  function hang(node, up, down, yaw) {
    const y = V().subVectors(up, down).normalize();
    const z = V(cos(yaw), 0, -sin(yaw)).cross(y);
    if (z.lengthSq() < 0.00001) z.set(0, 0, 1);
    z.normalize();
    const x = V().crossVectors(y, z).normalize();
    node.position.copy(up);
    node.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
  }
  function hinge(unit, origin, target, pole, yaw, length, span) {
    const reach = V().subVectors(target, origin),
      d = clamp(reach.length(), abs(length - span) + 0.011, length + span - 0.002);
    reach.normalize();
    const along = (length * length - span * span + d * d) / (2 * d);
    pole.addScaledVector(reach, -pole.dot(reach));
    if (pole.lengthSq() < 0.0001) pole.set(unit.d, 0.027, 0.012).addScaledVector(reach, -unit.d * reach.x);
    const elbow = origin
      .clone()
      .addScaledVector(reach, along)
      .addScaledVector(pole.normalize(), sqrt(max(0, length * length - along * along)));
    const end = origin.clone().addScaledVector(reach, d);
    hang(unit.upper, origin, elbow, yaw);
    hang(unit.lower, elbow, end, yaw);
    return end;
  }
  function poise(kit, q) {
    const {
      e,
      id,
      t,
      mate,
      run,
      stride,
      m,
      weight,
      release,
      prep,
      rate,
      rush,
      buckle,
      raise,
      open,
      stance,
      game,
    } = q;
    const { hip, body, head, hat } = kit;
    const inhale = sin(t * 2.48);
    const shift = stance.hip || 0,
      lead = stance.lean || 0,
      bank = stance.bank || 0;
    const thrust = id === "prick" || id === "butt" ? weight : 0;
    const yank = id === "hook" || id === "recall" ? weight : 0;
    const charge = id === "winch" ? weight : 0;
    const load = id === "load" ? weight : 0;
    const press = release * ease(rate / 0.697) * (thrust ? 1 : 0);
    const fire = q.after && id === "load" ? sin(PI * clamp(q.age / 0.418)) : 0;
    const pull = q.s?.phase === "drag" || q.s?.reason === "foul" ? weight : 0;
    const cut = id === "sweep" ? weight * (q.a.side || 1) * (ease(rate) * 1.684 - 0.842) : 0;
    const wind = q.started ? sin(PI * prep) : 0;
    const recoil = clamp(1 - buckle);
    const falling = buckle * ease((q.down - 0.254) / 0.369);
    const sag =
      0.054 * thrust +
      0.117 * charge +
      0.076 * load +
      0.084 * press +
      0.181 * open +
      0.076 * yank +
      0.067 * abs(cut);
    const side = mix(
      -0.079 * thrust + 0.052 * run * stride - 0.087 * open + 0.092 * m.side + 0.096 * cut,
      -0.097,
      buckle,
    );
    const height = mix(
      1.013 - sag - 0.049 * wind - (stance.drop || 0) - m.k * 0.039 + (m.thrust || 0) * 0.391,
      0.642,
      buckle,
    );
    const front = mix(
      0.136 * press - 0.108 * pull - 0.121 * fire + 0.071 * load + 0.041 * m.along,
      0.063,
      buckle,
    );
    const yaw =
      0.294 * shift -
      0.13 * stride +
      (id === "prick" ? 0.711 * press - 0.104 * thrust : 0.367 * thrust - 0.531 * press) +
      0.518 * cut -
      0.223 * load +
      0.154 * pull +
      0.148 * m.twist -
      0.226 * raise;
    hip.position.set(side, height, front);
    hip.rotation.set(0.04 * press - 0.071 * load, 0.47 * yaw, -0.033 * cut - 0.046 * open);
    body.position.copy(hip.position);
    body.position.y += 0.008 * inhale;
    const bow =
      0.121 * run +
      lead +
      0.104 * wind +
      0.327 * press +
      0.188 * charge +
      0.255 * rush +
      0.239 * load -
      0.31 * pull +
      0.178 * yank -
      0.47 * fire +
      0.319 * open;
    const bend = mix(bow + 0.196 * m.along + 0.009 * inhale, 0.523 + 0.381 * falling, buckle);
    body.rotation.set(
      bend,
      yaw * recoil,
      0.132 * bank -
        0.102 * stride -
        0.136 * cut +
        0.076 * yank -
        0.088 * charge -
        0.102 * m.side +
        0.165 * buckle,
      "YXZ",
    );
    let gaze = 0;
    if (game?.h && e.hp > 0) gaze = clamp(wrap(bearing(e, game.h) - e.angle - yaw), -0.626, 0.626);
    head.rotation.set(
      (mate ? -0.098 : 0.091) -
        0.548 * bend +
        0.173 * open +
        0.217 * load +
        0.152 * falling -
        0.144 * m.along +
        0.012 * inhale,
      0.8 * gaze - 0.092 * m.twist,
      0.081 * stride - 0.069 * m.side + 0.023 * cut,
    );
    hat.rotation.set(
      -0.051 * m.along + 0.019 * run * stride,
      -0.06 * m.twist,
      -0.097 + 0.044 * m.side + 0.044 * fire,
    );
    kit.eyes.pose(
      e,
      t,
      mix(0.412 * weight, 0.97, min(1, press + fire + rush)),
      game?.h ? { zone: 2, time: t, result: game.result, enemies: [game.h] } : null,
    );
  }
  function legs(kit, q) {
    const { buckle, stance, id, weight, rush, rate } = q;
    const goals = kit.legs.map((leg, i) => {
      const f = stance.feet[i],
        d = leg.d;
      const lead = (id === "butt" ? 1 : -1) === d;
      const stab = id === "prick" || id === "butt" ? weight : 0;
      const thrust = stab * ease(rate / 0.524);
      const x = mix(f.x + d * 0.017 * weight, d * 0.216, buckle);
      const z = mix(f.z + (lead ? 0.288 : -0.051) * thrust - 0.189 * rush, d < 0 ? -0.495 : 0.497, buckle);
      const yaw = mix(f.turn + d * 0.051 * weight, d * 0.041, buckle);
      const roll = mix(clamp(f.pitch, -0.426, 0.847), d < 0 ? 0.904 : 0.009, buckle);
      Art.footing.fit(
        { x, z, pitch: roll, turn: yaw, clearance: f.clearance * (1 - buckle) },
        leg.sole,
        0.003,
      );
      leg.foot.rotation.set(roll, yaw, 0, "YXZ");
      return leg.sole.target;
    });
    const hip = kit.hip;
    let lower = 0;
    for (const [i, goal] of goals.entries()) {
      const start = V(kit.legs[i].d * 0.113, -0.008, 0)
        .applyQuaternion(hip.quaternion)
        .add(hip.position);
      const dy = sqrt(max(0.237, 0.917 ** 2 - (start.x - goal.x) ** 2 - (start.z - goal.z) ** 2));
      lower = max(lower, min(0.114, start.y - goal.y - dy));
    }
    hip.position.y -= lower;
    kit.body.position.y -= lower;
    for (const [i, leg] of kit.legs.entries()) {
      const d = leg.d;
      const start = V(d * 0.113, -0.008, 0)
        .applyQuaternion(hip.quaternion)
        .add(hip.position);
      const end = hinge(leg, start, goals[i], V(d * 0.201, 0.07, 1), leg.foot.rotation.y, 0.452, 0.471);
      leg.foot.position.copy(end);
    }
  }
  function arms(kit, q) {
    const { gear, body, arms } = kit;
    const { mate, m, run, stride, open, rate, weight, buckle, scale } = q;
    const shoulders = sides.map((d) =>
      V(d * (mate ? 0.263 : 0.285), 0.603, -0.004)
        .applyQuaternion(body.quaternion)
        .add(body.position),
    );
    const hands = sides.map((d, i) => {
      const h = shoulders[i].clone();
      const x = d * (0.156 + 0.058 * run + 0.097 * open) + 0.034 * m.side;
      const y = mate ? -0.438 : -0.536;
      const z = (mate ? 0.373 : 0.414) - d * stride * 0.252 + 0.122 * open + 0.067 * m.along;
      h.add(V(x, y + 0.047 * stride * d + 0.083 * open, z));
      if (buckle) h.lerp(V(d * 0.42, d < 0 ? 0.12 : 0.344, d < 0 ? 0.639 : 0.811), buckle);
      return h.multiplyScalar(scale);
    });
    const orientation = gear.pose(q, hands);
    for (const [i, a] of arms.entries()) {
      const d = a.d,
        s = shoulders[i];
      const hand = hands[i].multiplyScalar(1 / scale);
      if (!mate && q.drop > 0) hand.lerp(V(d * 0.481, 0.217, d < 0 ? 0.701 : 0.782), ease(q.drop / 0.526));
      const pole = V(d * (0.84 + 0.413 * m.k), -0.633 - 0.383 * weight, -0.612 + 0.221 * rate);
      const direction = 0.549 * body.rotation.y + 0.104 * d;
      const p = hinge(a, s, hand, pole, direction, 0.388, 0.401);
      a.grip.position.copy(p);
      a.grip.quaternion.copy(orientation[i]);
      a.pauldron.position.copy(s);
      a.pauldron.position.y += 0.011 + 0.019 * cos(q.t * 2.47 + 1.247 * d);
      a.pauldron.quaternion.copy(body.quaternion).slerp(a.upper.quaternion, 0.22);
    }
  }
  function create(role, studio = false) {
    const mate = !!role;
    const actor = new T.Group(),
      root = B.joint(actor, "骨架");
    actor.name = Orders.names[role];
    const scale = actorScale[role];
    root.scale.setScalar(scale);
    actor.userData.champion = !mate;
    const kit = { root, mate, scale, ...B.dress(actor, root, mate, studio) };
    Art.foeTailor.officer(actor, kit);
    actor.userData.officer = kit;
    const bake = Art.articulate(actor, studio, { local: true, bounds: new T.Sphere(V(0, 1.416, 0), 3.577) });
    actor.updateMatrixWorld(true);
    for (const leg of kit.legs)
      leg.sole = { rim: Art.footing.rim(actor.userData.hitSurface.parts, leg.foot), target: V() };
    kit.gear = B.gear(actor, mate, studio);
    kit.mantle = B.mantle(root, kit.body, mate);
    const surface = actor.userData.hitSurface;
    const restore = surface.repose;
    surface.repose = (coat) => {
      restore(coat);
      kit.gear.repose();
    };
    kit.eyes.bind(surface);
    actor.userData.expression = kit.eyes;
    actor.userData.footsteps = { state: FrostFootwork.create() };
    actor.userData.covering = (spot, q) => B.covering(actor, spot, q);
    const shade = Art.shadow(1.665 * scale, 1.26 * scale, 0.853);
    shade.raycast = () => {};
    shade.visible = !studio;
    actor.add(shade);
    actor.userData.pose = (e, time = 0, g = null) => {
      const q = state(actor, kit, e, time, g);
      actor.position.set(e.x || 0, 0, e.z || 0);
      actor.rotation.y = e.angle || 0;
      poise(kit, q);
      legs(kit, q);
      arms(kit, q);
      Art.plates.pose(actor, e);
      kit.gear.finish(q, kit.arms);
      kit.mantle(q);
      shade.position.x = kit.hip.position.x * 0.563;
      shade.position.z = kit.hip.position.z * 0.621;
      bake();
    };
    return actor;
  }
  function surrender(view, actor, e, rest) {
    // A killed mate kneels. A surviving gunner strikes his colours. In
    // both cases retain the live rig until the normal timed cleanup.
    const rig = actor.userData;
    rig.officer.source = Orders.read(e);
    view.timed(actor, 1.291, (u) => {
      rest.fall = u;
      rig.pose(rest, view.t);
    });
  }
  Object.assign(B, { hinge, create, surrender });
})();
