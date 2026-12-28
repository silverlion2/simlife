"use strict";
// The same six sentries as the gate roster, now travelling on the
// actual wall walk. A pose reads the campaign snapshot, never advances
// combat, and never adds anything to the permanent town model.
Art.levies = (() => {
  const { T, Form, pi, alloy, tile } = Art;
  const { sin, cos, atan2, max, min, abs, floor, sqrt, hypot } = Math;
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const tau = 2 * pi, foot = .1, rung = .288;
  const sat = (t) => max(0, min(1, t));
  const mix = (a, b, k) => a + (b - a) * k;
  const ease = (t) => { const u = sat(t); return u * u * (3 - 2 * u); };
  const fract = (t) => t - floor(t);
  const records = new WeakMap();

  // Each hand or boot bears weight for half a climbing cycle. During
  // this interval its absolute height is the height of an actual rung.
  // Left hand and right boot advance together. Reverse on the way down.
  function contact(y, bias, phase) {
    const k = ((y - foot + bias) / rung - phase) * .5 + .25;
    const w = ease((fract(k) - .5) * 2);
    return foot + (floor(k) * 2 + phase + w * 2) * rung - y;
  }
  // Base geometry is authored in the parade stance. Use the very same
  // knee cup and calf plates, rotating about the anatomical centres.
  function limb(parent, d, x, z, thigh, shin, boot, scale) {
    const a = V(d * .093, .934 * scale), b = V(x, .484 * scale, z + .058);
    const c = V(x, .137 * scale, z);
    const femur = b.clone().sub(a), tibia = c.clone().sub(b);
    const upper = femur.length(), lower = tibia.length();
    const reach = (upper + lower - .002) ** 2;
    femur.normalize();
    tibia.normalize();
    const hip = V(), knee = V(), ankle = V(), line = V(), pole = V();
    parent.add(thigh, shin, boot);
    for (const part of [thigh, shin, boot]) part.scale.y = scale;
    function bind(part, zero, end) {
      part.position.copy(zero).applyQuaternion(part.quaternion).negate().add(end);
    }
    function prepare(m, w) {
      const { u, climb, run, brace, force, bend, tilt } = m;
      const phase = fract(w + (d < 0 ? .5 : 0)), t = sat((phase - .308) / .692);
      const sole = sin(t * pi), push = sin(t * tau);
      // Stance speed cancels travel exactly on the planted part of the
      // stride. A bent trailing ankle clears the ground on the return.
      const stride = phase < .308 ? .40656 - 2.64 * phase : mix(-.40656,.40656,ease(t)) - .071 * push;
      const heel = (.752 * sole + .239 * push) * run;
      const bootPitch = mix(heel - d * .116 * force, .206, climb);
      boot.rotation.set(bootPitch, d * .069 * (1 - run), 0);
      const lift = max(0, sin(bootPitch) * .188);
      const toe = max(foot - u.y, contact(u.y, .129, d < 0 ? 0 : 1) + .029);
      const height = mix(run * sole * (.236 + .078 * push), toe, climb);
      ankle.set(d * (.137 - .046 * run + .061 * brace), c.y + lift + height,
        mix(mix(z - d * .16 * force, stride, run), .199, climb));
      if (m.drive) {
        const step = d > 0 ? .359 : .071 - min(.472,m.advance);
        ankle.z = mix(ankle.z, step, m.drive);
        ankle.y += sin(pi*m.drive) * (d>0 ? .116 : .051 * ease(m.advance));
      }
      hip.set(a.x + tilt, a.y + bend, m.lean - d * .037 * m.swing);
      // Lower the pelvis, never stretch the bone to meet a steep step.
      const side = (hip.x - ankle.x) ** 2 + (hip.z - ankle.z) ** 2;
      return min(bend, ankle.y + sqrt(max(.002, reach - side)) - a.y);
    }
    function solve(bend) {
      hip.y = a.y + bend;
      const n = max(.001, line.subVectors(ankle, hip).length());
      line.multiplyScalar(1 / n);
      const dist = (upper * upper - lower * lower + n * n) / (2 * n);
      pole.set(d * .187, 0, 1).projectOnPlane(line).normalize();
      knee.copy(hip).addScaledVector(line, dist).addScaledVector(pole, sqrt(max(0, upper * upper - dist * dist)));
      thigh.quaternion.setFromUnitVectors(femur, line.subVectors(knee, hip).normalize());
      shin.quaternion.setFromUnitVectors(tibia, line.subVectors(ankle, knee).normalize());
      bind(thigh, a, hip);
      bind(shin, b, knee);
      bind(boot, c, ankle);
    }
    return { prepare, solve };
  }

  // The tactical range is a permission to swing, not a model-space
  // contact. Find a visible patch of the chosen shell in the weapon's
  // lane. Read the posed enemy in the same draw, before any recoil from
  // a later tick. Never write positions, targets or damage to the model.
  const inverse = new T.Matrix4(), joint = new T.Matrix4();
  function bearing(d, r, row, u, order) {
    const a = u.action;
    const melee = a?.kind === "strike" && a.target?.side === "foe";
    const thrust = u.role === 2 && order > 0;
    if (!u.hp || (!melee && !thrust)) return row.touch = null;
    let foe = melee ? a.target : null;
    const c = cos(u.yaw), s = sin(u.yaw);
    const key = melee ? a : u.used;
    if (key === row.touch?.key && row.touch.locked) return row.touch;
    if (!foe) {
      let nearest = 2.963;
      for (const e of r.foes || []) {
        if (!e.stun && !e.hit) continue;
        const x = e.x - u.x, z = e.z - u.z, depth = x * s + z * c;
        if (depth < .85 || depth > nearest || abs(x*c-z*s) > .532) continue;
        foe = e;
        nearest = depth;
      }
      if (!foe) return row.touch = null;
    }
    const guard = u.role === 2;
    const h = foe.y - u.y, profile = foe.kind;
    const lane = guard ? .136 : -.134;
    const bias = [1.012,1.117,1.673][profile];
    const forward = (foe.x-u.x)*s + (foe.z-u.z)*c;
    const height = min(.886, max(.301, h + (guard ? .42 : .538)));
    const p = (row.touch ??= { x:0, y:0, z:0 });
    const px = p.x, py = p.y, pz = p.z;
    const fresh = p.key !== key;
    p.x = lane;
    p.y = height;
    p.z = max(.619, forward - bias);
    p.locked = !melee || a.fired || a.t >= a.wind;
    p.key = key;
    const rowFoe = d.invaders?.bodies.get(foe.id);
    const mesh = rowFoe?.group.visible && rowFoe.mesh;
    // Retain the inexpensive bounds solution for off-camera enemies
    // and compute contact on the CPU, without a GPU readback.
    if (mesh) {
      mesh.updateWorldMatrix(true,false);
      inverse.makeRotationY(-u.yaw).multiply(joint.makeTranslation(-u.x,-u.y-Art.parcels.worldY,-u.z));
      const mat = joint.multiplyMatrices(inverse,mesh.matrixWorld).elements;
      const positions = mesh.geometry.attributes.position.array;
      let best = Infinity;
      for (let i = 0; i < positions.length; i += 3) {
        const l = positions[i], v = positions[i+1], n = positions[i+2];
        const x = mat[0]*l + mat[4]*v + mat[8]*n + mat[12];
        if (abs(x - lane) > .216) continue;
        const y = mat[1]*l + mat[5]*v + mat[9]*n + mat[13];
        if (y < .228 || y > .936) continue;
        const z = mat[2]*l + mat[6]*v + mat[10]*n + mat[14];
        if (z < .381 || z > forward + .089) continue;
        const cost = z + 1.43*abs(x - lane) + .719*abs(y - height);
        if (cost < best) {
          best = cost;
          p.x = x;
          p.y = y;
          p.z = z;
        }
      }
    }
    if (!p.locked) {
      const dt = max(0,a.wind-a.t);
      p.z += min(0, ((foe.vx || 0) * s + (foe.vz || 0) * c) * dt);
      if (!fresh) {
        const k = sat((a.t - p.t) / max(.013, min(.058,dt)));
        p.x = mix(px,p.x,k);
        p.y = mix(py,p.y,k);
        p.z = mix(pz,p.z,k);
      }
      p.t = a.t;
    }
    return p;
  }

  // Guard, strike, recoil and recovery all use the actual action release
  // time. A slow or paused render never invents an extra shot or hammer.
  function movement(role, model) {
    const legs = [];
    const m = { leg: (...args) => legs.push(limb(...args)), pose, sample };
    const pivot = V(), offset = V(), raw = V();
    const handles = [-1, 1].map((d) => ({ quaternion: new T.Quaternion().setFromEuler(
      new T.Euler(-pi / 2, 0, d * pi / 2, "ZXY")) }));
    function sample(u, post, impact, kneel = false, order = 0, touch = null) {
      const living = u.hp > 0, a = living && u.action;
      const before = a ? sat(a.t / a.wind) : 0;
      const after = a ? sat((a.t - a.wind) / (a.span - a.wind)) : 0;
      const aim = max(order, ease(before / .79) * (1 - ease((after - .31) / .69)));
      const force = role === 0 ? 0 : max(order, ease((before - .48) / .52) * (1 - ease(after / .54)));
      const wind = role === 0 ? 0 : (1 - order) * ease(before / .52) * (1 - ease((before - .52) / .46));
      const fall = living ? 0 : ease(u.down / .64);
      const stunned = living ? ease(u.stun * 6) : 0;
      const slump = kneel ? fall : 0;
      const shock = u.hit * (1 - fall);
      const drive = touch ? max(order, ease((before-.046)/.89)*(1-ease((after-.071)/.763))) : 0;
      const seat = touch ? max(order,ease((before-.513)/.45)*(1-ease((after-.049)/.424))) : 0;
      const low = touch ? sat((.844-touch.y)/.624) : 0;
      const advance = touch ? drive * min(3.24,max(0,touch.z-1.081)) : 0;
      const dash = sin(pi * drive) * ease((advance-.321)/.591);
      const run = living && !a && !u.climb ? ease(u.speed / 4.1) : dash;
      const climb = living && u.climb && post ? 1 : 0;
      const w = (u.moved + advance) / 2.64;
      const swing = cos(tau * (w + .084)) * run;
      const stride = sin(tau * (w + .197)) * run;
      const brace = sat(aim * (role === 0 ? .21 : .71) + wind * .344 + stunned * .57);
      const ladder = sin((u.y - foot) * pi / rung);
      const lean = force * .097 - wind * .057 - shock * .061 + .096 * drive;
      const tilt = .046 * stride + .037 * climb * ladder + impact * .052 * shock;
      const bend = -.011 - .034 * brace - .076 * force - .157 * stunned - .044 * shock
        - climb * (.076 + .043 * ladder * ladder) - run * (.053 - .021 * cos(2 * tau * (w - .104)))
        - (living ? 0 : .246 * sin(pi * fall)) - .396 * slump - drive*((role === 2 ? .022 : .091) + .153 * low);
      const released = !!(a && (a.fired || a.t >= a.wind));
      const recoil = released ? sin(pi * sat((a.t - a.wind - .024) / .185)) : 0;
      const repair = (a && a.kind === "repair") || (role === 1 && order > 0);
      const drop = a && role === 1 ? sat((1.32 - (a.y - u.y)) / .93) : 0;
      Object.assign(m, { u, run, climb, ladder, post, w, swing, wind, force, aim, brace,
        drive, seat, advance, low, touch,
        lean, tilt, bend, shock, impact, stunned, fall, slump, recoil, repair, drop });
      model.lift = brace;
      model.pitch = role ? (-.127 * force - .256 * drop) : mix(-.233 - .149 * run, a?.pitch ?? 0, aim);
      model.recovery = released ? 2.438 * (1 - ease((after - .116) / .779)) : 0;
    }
    function pose(spine, head, grips, right, left) {
      const { u, w, wind, aim, force, run, climb, swing, impact, shock, stunned, recoil, fall } = m;
      const bend = min(legs[0].prepare(m, w), legs[1].prepare(m, w));
      for (const leg of legs) leg.solve(bend);
      const twist = role === 2 ? .323 : -.311;
      const pitch = .104 * run + climb * .172 + force * (.216 + m.drop * .116)
        - .094 * wind + .378 * stunned - .191 * shock - .094 * recoil + .104 * fall + .769 * m.slump
        + m.drive * (.116 + .155*m.low);
      const turn = .117 * swing + twist * (wind - force) - .215 * impact * shock;
      const roll = -.082 * swing + .093 * climb * m.ladder + .158 * impact * shock + .146 * stunned;
      spine.rotation.set(pitch, turn, roll, "YXZ");
      pivot.set(0, .908, 0).applyQuaternion(spine.quaternion);
      // Restore the fitted hip before moving it. Lateral lean belongs
      // to this sample only, even after a long walk or repeated aiming.
      spine.position.set(0, spine.position.y, 0).add(offset.set(m.tilt, bend + .908, m.lean).sub(pivot));
      head.rotation.x += -.67 * pitch - .324 * climb + .31 * stunned + .117 * shock + .614 * m.slump;
      head.rotation.y -= .826 * turn;
      head.rotation.z = -.71 * roll;
      if (role === 0) {
        const bow = grips[0];
        const carry = 1 - aim;
        // The muzzle is on the simulation axis when the string releases.
        // Only subsequent frames move the stock into the shoulder.
        bow.rotation.set(-model.pitch - recoil * .151, .317 * carry, -.178 * carry, "YXZ");
        bow.position.set(-.083 * carry, 1.467 + carry * (bend - .145), -.084 * recoil - .058 * carry);
        if (climb) {
          // Hang the stock behind the quiver. Both roll with the coat,
          // freeing both hands to alternate between rungs and uprights.
          bow.rotation.set(-pi / 2, 0, -.486, "ZXY");
          bow.quaternion.premultiply(spine.quaternion);
          bow.position.set(-.161, .815, -.369).applyQuaternion(spine.quaternion).add(spine.position);
          for (const d of [-1, 1]) {
            const h = contact(u.y, 1.487, d < 0 ? 1 : 0);
            const cap = m.post.y - u.y + .814;
            const rail = ease((h + u.y - m.post.y + .139) / .249);
            (d < 0 ? right : left).set(d * mix(.193, .331, rail), min(h, cap), .355);
          }
          return handles;
        }
        right.set(-.027, -.079, .179).applyQuaternion(bow.quaternion).add(bow.position);
        left.set(.019, -.072, .451).applyQuaternion(bow.quaternion).add(bow.position);
        return grips;
      }
      const [tool, board] = grips, guard = role === 2;
      right.set(-.269 + .089 * force, 1.111 + bend - .093 * run + .462 * wind + .037 * force,
        .231 - .159 * swing - .114 * wind + (guard ? .051 : .235) * force);
      left.set(.274 - .16 * force, 1.156 + bend + .112 * wind + (guard ? .143 : .067) * force,
        .256 + .159 * swing + (guard ? .391 : .151) * force - .093 * wind);
      if (guard) {
        tool.rotation.set(.744 + .44 * swing - .577 * wind + .599 * force, .192 - .606 * force, .279);
        board.rotation.set(-.177 + .231 * force - .207 * shock, .383 - .413 * force, .071 * swing);
      } else {
        const hit = m.repair ? 1.276 + m.drop * .519 : 1.637;
        tool.rotation.set(mix(.431 + .489 * swing - 1.056 * wind, hit, force), .272 * force,
          .18 + .287 * wind - .097 * force);
        board.rotation.set(-.44 - .209 * swing + .408 * force, 0, -.17);
      }
      if (m.seat) {
        const k = m.seat, target = m.touch;
        const grip = guard ? left : right;
        const weapon = guard ? board : tool;
        if (guard) {
          board.rotation.set(mix(board.rotation.x,-.261,k), board.rotation.y*(1-k), 0);
          tool.rotation.x = mix(tool.rotation.x,.524,k);
          right.z = mix(right.z,.118,k);
          offset.set(0,-.535,.169);
        } else {
          tool.rotation.set(mix(tool.rotation.x,1.967,k), .083*k, 0);
          left.z = mix(left.z,.149,k);
          offset.set(0,.391,.152);
        }
        // Seat the actual lower shield point or leading hammer edge.
        // Translate the half step only after accounting for arm reach.
        offset.applyQuaternion(weapon.quaternion);
        pivot.set(guard ? .207 : -.207,1.348,0).applyQuaternion(spine.quaternion).add(spine.position);
        const x = target.x-offset.x, y = target.y-offset.y;
        const depth = sqrt(max(.017,.604**2 - (x-pivot.x)**2 - (y-pivot.y)**2));
        const z = min(target.z-offset.z,pivot.z+depth);
        m.advance = mix(m.advance, min(3.31,max(0,target.z-offset.z-z)),k);
        raw.set(x,y,z);
        grip.lerp(raw,k);
      }
      // Stay within both links' physical reach even when stunned.
      for (const d of [-1, 1]) {
        pivot.set(d * .207, 1.348, 0).applyQuaternion(spine.quaternion).add(spine.position);
        const hand = d < 0 ? right : left;
        raw.copy(hand).sub(pivot).clampLength(.09,.612);
        hand.copy(pivot).add(raw);
      }
      tool.position.copy(right);
      board.position.copy(left);
      return grips;
    }
    return m;
  }

  const iron = alloy(0x36445b), gold = alloy(0xd4a048);
  const oak = tile(0, 0x936846), beam = tile(0, 0x62432c);
  const planks = [0xa77c5b, 0x946747, 0xb18964, 0x855738, 0xa57552].map(c => tile(0, c));
  const rungs = [tile(0, 0xa5795a), tile(0, 0xbb936c)];
  const sides = [-1, 1];
  // A short oak hoarding hangs outside the merlons. At the tower it can
  // be reached from the neighbouring wall; the gate has a separate
  // street entrance. The centre remains open for steep downward shots.
  function gallery(k, y, base) {
    const f = new Form(), wall = k === 16, gate = k === 17;
    const front = (wall ? 1.324 : .89) - .355;
    if (!wall) {
      for (let i = 0; i < 5; i++) {
        const z = front - .093 - i * .19;
        f.box(planks[i], 0, y - .054, z, 1.447, .108, .184);
        for (const d of sides) f.box(iron, d * .552, y - .002, z, .041, .014, .041);
      }
      f.box(beam, 0, y - .158, front - .063, 1.49, .138, .133);
      for (const d of sides) {
        const x = d * .551;
        f.box(beam, x, y - .184, .023, .127, .144, 1.062);
        f.beam(oak, [x,y-.208,.429],[x,y - (gate ? .731 : .936),gate ? -.249 : -.793], .125);
        f.box(iron, x, y - .143, front, .156, .231, .046);
        f.box(gold, x, y - .179, front+.018, .061, .061, .043);
        const rail = d * .679;
        f.box(oak, rail, y + .152, .252, .086, .611, .089);
        f.box(iron, rail, y + .388, .252, .104, .099, .107);
        f.box(gold, rail, y + .439, .252, .111, .037, .116);
        f.beam(beam,[rail,y+.314,.252],[rail,y+.222,-.281],.077);
      }
    }
    if (base !== null) {
      const bottom = base - .028, top = y + .848;
      for (const d of sides) {
        const x = d * .331;
        f.box(oak, x, (bottom + top) / 2, front, .067, top-bottom, .071);
        for (const h of [bottom+.066,y-.17,top-.1]) {
          f.box(iron, x, h, front, .085, .111, .089);
          f.box(gold, x, h, front+.044, .031, .036, .033);
        }
        f.box(gold, x, top, front, .074, .038, .08);
        if (wall) f.beam(iron, [x,y-.185,front],[x,y-.275,.586],.073);
      }
      for (let i = 1; foot + i * rung < y - .058; i++) {
        const h = foot + i * rung;
        if (h > base + .094) f.box(rungs[i % 2], 0, h, front, .681, .063, .058);
      }
    }
    return f.bake();
  }

  // Temporary structures only follow an occupied or approached firing
  // position. The garrison is small; do not equip every parcel on a map.
  function landing(state, r, u) {
    if (u.role !== 0 || (u.hp <= 0 && u.climb)) return;
    const at = r.by.get(u.at), next = r.by.get(u.next);
    let site = r.by.get(u.post);
    if (!site?.post) site = u.y > foot + .1 ? at : u.upper?.[0] && next;
    if (!site?.hp || !site.post || !site.supplied) return;
    const wall = site.k === 16, p = site.post;
    const entering = next === site && (u.upper?.[0] ?? true);
    const changing = !!u.climb || (u.leg && (entering || at === site));
    const link = r.by.get(p.link);
    const base = !wall && link?.hp && link.k === 16 && link.supplied ? link.post.y : foot;
    let yaw = atan2(p.dx, p.dz);
    if (wall) {
      if (!u.hp && abs(u.y-p.y) < .01) return { yaw, p, wall };
      if (!changing || (at?.k === 16 && next?.k === 16)) return;
      if ((at && at !== site && at.k >= 17) || (next && next !== site && next.k >= 17)) return;
      const dir = atan2(u.x-p.x, u.z-p.z);
      yaw = Math.round(dir * 2 / pi) * pi / 2;
    }
    const floor = site.k === 17 && !changing ? null : base;
    let deck = state.posts.get(site.at);
    if (!deck || deck.base !== floor) {
      if (deck) Art.release(deck.frame);
      const frame = gallery(site.k, p.y, floor);
      frame.name = wall ? "墙梯" : "外挑战台";
      frame.userData.site = site.at;
      frame.position.set(p.x, 0, p.z);
      state.root.add(frame);
      deck = { frame, base: floor };
      state.posts.set(site.at, deck);
    }
    deck.frame.rotation.y = yaw;
    deck.seen = state.seen;
    return { yaw, p, wall };
  }

  const wound = [1, .256, .093], restored = [.09, .753, .557];
  function sentry(u, deck) {
    const model = { role: u.role, id: u.id, pitch: 0, lift: 0, yaw: pi, recoil: 0, recovery: 0 };
    const motion = movement(u.role, model);
    motion.sample(u, deck?.p, 0);
    const body = Art.contours.actor(() => Art.parapet.soldier(model, motion));
    const frame = new T.Group(), shade = Art.shadow(.887, .753, .683);
    frame.name = body.name;
    frame.userData.guard = u.id;
    frame.add(body, shade);
    body.userData.flashHue = wound;
    shade.position.y = .012;
    return { frame, body, shade, motion, role: u.role, side: 1, tick: -1 };
  }
  function follow(d, row, r, u, deck, close, reset) {
    const { frame, body, shade, motion } = row;
    const alive = u.hp > 0, climbing = !!(u.climb && deck && alive), a = u.action;
    const fall = alive ? 0 : ease(u.down / .64);
    // A disabled sentry slumps on the narrow ledge. If the tower is
    // later destroyed there must be no horizontal body left in mid-air.
    const kneel = !alive && !!deck && abs(u.y - deck.p.y) < .01;
    const lying = kneel ? 0 : fall;
    const level = !alive && !kneel && u.y > foot ? mix(u.y, foot, lying) : u.y;
    // Set position every frame, even when a remote crowd pose is held.
    const coping = deck?.wall && !climbing && u.y >= deck.p.y - .001
      ? .441 * ease(1 - abs(hypot(u.x - deck.p.x, u.z - deck.p.z) - .622) / .547) : 0;
    frame.position.set(u.x, level + coping, u.z);
    frame.rotation.y = climbing ? deck.yaw + pi : u.yaw;
    body.rotation.set(-1.516 * lying, 0, .177 * row.side * sin(pi * fall) + .042 * fall, "YXZ");
    body.position.y = .263 * lying;
    shade.visible = !climbing;
    shade.scale.set(1 + lying * .326, 1 + lying, 1);
    shade.position.z = body.position.z - .733 * lying;

    // A manual shield impact or field repair lands immediately, even
    // during a tactical pause. Read the receipt; do not replay a command.
    let order = 0;
    if (alive && u.role && u.cooldown && !u.speed) {
      const events = r.events || [];
      for (let i = events.length - 1; i >= 0; i--) {
        const e = events[i], age = r.time - e.time;
        if (age > .36) break;
        if (e.kind === "ability" && e.who === u.id) {
          order = 1 - ease((age - .047) / .313);
          break;
        }
      }
    }
    const active = a || climbing || u.hit || u.mend || order || (!alive && fall < 1);
    const fast = Art.software && Art.detail !== "fine";
    const hz = active ? close ? 60 : fast ? 24 : 36 : u.speed ? close ? 36 : fast ? 18 : 24 : close ? 16 : 8;
    const tick = floor(r.time * hz + u.id * .163);
    // Travel is sampled on the simulation clock. Keep the planted boot
    // on the same rung between crowd animation ticks and around fractional
    // tick boundaries; the next pose is still free on paused frames.
    const changed = reset || a !== row.action || u.climb !== row.climb ||
      (climbing && row.height !== u.y) || (a?.kind === "strike" && a.t !== row.strikeAt) ||
      row.fired !== a?.fired || row.kneel !== kneel || row.alive !== alive || row.hz !== hz ||
      row.detail !== Art.detail || row.close !== close || row.stagger !== !!u.stun ||
      row.used !== u.used || u.hit > row.hit || u.mend > row.mend;
    if (!changed && (tick === row.tick || (!alive && row.fall === 1))) return;
    if (u.hit && (!row.hit || u.hit > row.hit)) {
      const events = r.events || [];
      for (let i = events.length - 1; i >= 0; i--) {
        const e = events[i];
        if (e.kind !== "wound" || e.side !== "guard" || e.who !== u.id) continue;
        row.side = (e.vx * cos(u.yaw) - e.vz * sin(u.yaw)) < 0 ? -1 : 1;
        break;
      }
    }
    Object.assign(row, { action:a, climb:u.climb, height:u.y, fired:a?.fired, alive, close, kneel,
      detail:Art.detail, tick, hz, fall, strikeAt:a?.t, hit:u.hit, mend:u.mend, used:u.used, stagger:!!u.stun });
    const touch = bearing(d,r,row,u,order);
    motion.sample(u, deck?.p, row.side, kneel, order, touch);
    const aid = u.mend > u.hit;
    body.userData.flashHue = aid ? restored : wound;
    body.userData.lightPulse = aid ? u.mend * u.mend * .403 : u.hit * u.hit * .84;
    body.userData.pose(r.time);
    body.position.z = motion.advance;
    shade.position.z = motion.advance - .733 * lying;
    if (Art.software && !close) Art.contours.choose(body.userData.hitSurface.draw, "fast");
  }
  function drop(d) {
    const old = records.get(d);
    if (old) {
      records.delete(d);
      Art.release(old.root);
    }
  }
  function step(d, r, dt) {
    if (!r || !d.life) return drop(d);
    let state = records.get(d);
    if (!state || state.r !== r || state.root.parent !== d.life) {
      drop(d);
      const root = new T.Group();
      root.name = "南堤闸卫";
      root.position.y = Art.parcels.worldY - d.life.position.y;
      state = { root, r, posts: new Map(), guards: new Map(), phase: null, seen: 0 };
      d.life.add(root);
      records.set(d, state);
    }
    const reset = state.phase !== r.phase;
    state.phase = r.phase;
    state.seen++;
    for (const u of r.guards) {
      const deck = landing(state, r, u);
      let row = state.guards.get(u.id);
      if (!row || row.role !== u.role) {
        if (row) Art.release(row.frame);
        row = sentry(u, deck);
        state.root.add(row.frame);
        state.guards.set(u.id, row);
      }
      const close = d.pose?.h < 29 || d.sally?.focus === u.id;
      follow(d, row, r, u, deck, close, reset);
      row.seen = state.seen;
    }
    for (const map of [state.guards, state.posts]) {
      for (const [id, row] of map) {
        if (row.seen === state.seen) continue;
        Art.release(row.frame);
        map.delete(id);
      }
    }
  }
  return { step, drop };
})();
