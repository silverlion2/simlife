"use strict";
// Re-cut the enemy's armour in its bind pose. Each rigid limb owns its
// sockets and surface. Shields, weapon edges and the hero use their own
// dimensions. There is no per-frame morph or stretch on a solved hinge.
Art.foeTailor = (() => {
  const { T, Form, links, alloy, chased } = Art;
  const { sqrt } = Math;
  const visors = new WeakMap();
  // The player already carries a list of contact surfaces per garment.
  // Bind the helmet joint once per assembled outfit, including bare heads.
  function visor(actor) {
    let head = visors.get(actor);
    if (!head && actor.userData.worn) {
      head = actor.userData.worn.find((part) => part.garment === 4)?.joint;
      if (head) visors.set(actor, head);
    }
    return head;
  }
  const dyes = [0x192f29, 0x642422, 0x223e52];
  const vaultDyes = [0x523626, 0x55263a, 0x44385a];
  const linings = [0x2c382d, 0x3c2f2b, 0x455868];
  const brass = [0x90754a, 0x9a6039, 0x9fb2c0];
  function palette(p) {
    if (p.night) return;
    p.steel = chased(linings[p.zone]);
    p.edge = alloy(brass[p.zone]);
    p.cloth = (p.vault ? vaultDyes : dyes)[p.zone];
    p.sabaton = chased(0x28292a);
  }

  // Rows are the old and new station along a bone, transverse breadth
  // and depth. Inverting the local derivative keeps facets perpendicular
  // to the tapered vambraces, tassets and greaves.
  function cut(root, skip, profile, weight = 1) {
    const map = [];
    for (let i = 1; i < profile.length; i++) {
      const [y, h, w, d] = profile[i - 1],
        end = profile[i],
        dy = end[0] - y;
      map.push({
        y,
        h,
        w: w * weight,
        d: d * weight,
        to: end[0],
        s: (end[1] - h) / dy,
        a: (weight * (end[2] - w)) / dy,
        b: (weight * (end[3] - d)) / dy,
      });
    }
    function at(y) {
      let i = 0;
      while (i + 1 < map.length && y > map[i].to) i++;
      return map[i];
    }
    function resize(o) {
      const { position, normal } = o.geometry.attributes;
      const p = position.array,
        n = normal.array;
      for (let j = 0; j < p.length; j += 3) {
        const x = p[j],
          y = p[j + 1],
          z = p[j + 2],
          q = at(y),
          u = y - q.y;
        const a = q.w + u * q.a,
          b = q.d + u * q.b;
        p[j] = x * a;
        p[j + 1] = q.h + u * q.s;
        p[j + 2] = z * b;
        const nx = n[j] / a,
          nz = n[j + 2] / b;
        const ny = (n[j + 1] - nx * x * q.a - nz * z * q.b) / q.s;
        const inv = 1 / (sqrt(nx * nx + ny * ny + nz * nz) || 1);
        n[j] = nx * inv;
        n[j + 1] = ny * inv;
        n[j + 2] = nz * inv;
      }
      o.geometry.boundingBox = o.geometry.boundingSphere = null;
    }
    function fit(parent) {
      for (const o of parent.children) {
        if (skip.includes(o)) continue;
        if (o.isMesh) {
          resize(o);
          continue;
        }
        const p = o.position;
        if (p.lengthSq() < 1e-8 && o.isGroup && o.quaternion.w === 1) {
          fit(o);
          continue;
        }
        const q = at(p.y),
          u = p.y - q.y,
          a = q.w + u * q.a,
          b = q.d + u * q.b;
        p.set(p.x * a, q.h + u * q.s, p.z * b);
        if (o.isSprite) {
          o.scale.multiplyScalar(0.712);
          continue;
        }
        // A dangling piece pivots as one solid object. Preserve the
        // local shape of its rings and the offsets of the release pins.
        if (o === root.userData.hem) {
          cut(o.children[0], [], skirt);
          o.userData.drop = 1.052;
        } else if (root.userData.flaps?.includes(o)) {
          o.scale.set(a, q.s, b);
        } else o.scale.multiplyScalar(Math.sqrt(a * b));
      }
    }
    fit(root);
  }

  const skirt = [
    [-0.05, -0.18, 1.04, 0.96],
    [0.19, 0.09, 0.993, 0.941],
    [0.54, 0.478, 0.851, 0.816],
    [0.864, 0.827, 0.724, 0.7],
    [1.12, 1.12, 0.601, 0.636],
    [1.3, 1.31, 0.601, 0.636],
  ];

  const metals = new Set([
    alloy(0).material,
    chased(0).material,
    links(0).material,
    Art.verdigris(0).material,
  ]);
  function temper(actor, ornaments = false) {
    const loose = new Set([...(actor.userData.plates?.values() || [])].map((p) => p.node));
    actor.traverse((o) => {
      // Leave the fixed enamel and the receiver's impact signals intact.
      // Only tighten the soft light surrounding the ornamental stones.
      if (ornaments && o.isSprite && o.scale.x > 0.3) {
        o.scale.multiplyScalar(0.753);
        o.material.opacity *= 0.71;
        return;
      }
      if (!o.isMesh || !metals.has(o.material) || loose.has(o.parent)) return;
      const { color, position, normal } = o.geometry.attributes;
      const c = color.array,
        n = normal.array,
        p = position.array;
      for (let i = 0; i < c.length; i += 3) {
        const x = p[i],
          y = p[i + 1],
          z = p[i + 2];
        const edge = 0.78 + 0.12 * n[i + 1] + 0.06 * Math.sin((x + z) * 24 + y * 48);
        const ash = 0.173 * c[i] + 0.672 * c[i + 1] + 0.155 * c[i + 2];
        const gilt = c[i] > c[i + 2] * 1.67;
        const cold = c[i + 2] > c[i] * 1.54;
        const mix = gilt ? 0.256 : cold ? 0.33 : 0.174;
        const scale = edge * (gilt ? 0.79 : cold ? 0.876 : 1);
        c[i] = scale * ((1 - mix) * c[i] + mix * ash);
        c[i + 1] = scale * ((1 - mix) * c[i + 1] + mix * ash);
        c[i + 2] = scale * ((1 - mix) * c[i + 2] + mix * ash);
      }
    });
  }
  const trunk = [
    [-0.2, -0.2, 0.758, 0.774],
    [0.18, 0.171, 0.758, 0.774],
    [0.81, 0.943, 0.649, 0.667],
    [1.206, 1.321, 0.572, 0.626],
    [1.472, 1.589, 0.688, 0.704],
    [1.723, 1.824, 0.691, 0.696],
    [1.91, 1.946, 0.682, 0.694],
    [2.18, 2.153, 0.682, 0.694],
    [3.6, 3.598, 0.682, 0.694],
  ];
  const sleeve = [
    [-0.6, -0.6, 0.639, 0.686],
    [-0.416, -0.416, 0.639, 0.686],
    [-0.218, -0.218, 0.676, 0.709],
    [0.025, 0.023, 0.614, 0.641],
    [0.129, 0.115, 0.611, 0.683],
    [0.69, 0.499, 0.554, 0.616],
  ];
  const glove = [
    [-0.6, -0.6, 0.676, 0.734],
    [-0.382, -0.382, 0.621, 0.702],
    [-0.196, -0.196, 0.639, 0.714],
    [-0.044, -0.044, 0.704, 0.758],
    [0.166, 0.166, 0.704, 0.758],
  ];
  const thigh = [
    [-0.701, -0.787, 0.619, 0.681],
    [-0.41, -0.46, 0.618, 0.68],
    [-0.132, -0.148, 0.702, 0.794],
    [0.225, 0.252, 0.702, 0.794],
  ];
  const greave = [
    [-0.762, -0.876, 0.641, 0.681],
    [-0.446, -0.512, 0.579, 0.671],
    [-0.185, -0.213, 0.654, 0.74],
    [0, 0, 0.651, 0.697],
    [0.253, 0.291, 0.651, 0.697],
  ];
  function aventail(upper, tint = 0x484447) {
    const f = new Form();
    f.turn(
      links(tint),
      0,
      0,
      0,
      [
        [1.796, 0.171],
        [1.881, 0.139],
        [1.982, 0.113],
        [2.102, 0.104],
      ],
      1.087,
      11,
    );
    upper.add(f.bake());
  }
  // Carve light into the bind colours of the mask and leading arm.
  // Keep the coloured enamel, spell stones and loose armour intact.
  const horn = Art.horn(0).material,
    hide = Art.hide(0).material,
    steel = chased(0).material;
  const casters = new WeakSet();
  function facets(head, arm, p) {
    if (p.mage) casters.add(arm);
    const { iris, lids, gate } = head.userData.expression;
    // The red guard wears dark iron. The ice guard already has pale silver.
    const relief = p.zone === 1 ? 1.595 : p.zone === 0 ? 1.255 : 0.749;
    function tint(o, region) {
      if (!o.isMesh) return;
      const metal = metals.has(o.material);
      if (!metal && o.material !== horn && o.material !== hide) return;
      const face = region === "mask",
        tool = region === "weapon";
      const socket = face && iris.includes(o.parent);
      const brow = face && lids.includes(o.parent);
      const { color, normal, position } = o.geometry.attributes;
      const c = color.array,
        n = normal.array,
        pos = position.array;
      for (let i = 0; i < c.length; i += 3) {
        // Lift the midtones in linear colour. A single gain for all
        // three channels keeps the dye hue even on saturated metal.
        const tone = 0.2126 * c[i] + 0.7152 * c[i + 1] + 0.0722 * c[i + 2];
        const peak = Math.max(c[i], c[i + 1], c[i + 2]);
        const x = Math.abs(pos[i]),
          y = pos[i + 1],
          z = pos[i + 2];
        const light = ease((n[i + 1] * 0.74 + n[i + 2] * 0.68 + 0.322) / 1.173);
        const room = (1 - ease((tone - 0.136) / 0.355)) * (1 - ease((peak - 0.439) / 0.331));
        const value = ease((tone - 0.01) / 0.052);
        let gain;
        if (socket) gain = metal ? 0.473 : 0.738;
        else if (brow) gain = 0.378 + light * 0.482;
        else if (face) {
          const raised = 0.946 - 0.324 * light;
          const depth = o.parent === gate ? 1 : ease((z + 0.046) / 0.215);
          const orbit =
            ease((z - 0.141) / 0.105) *
            ease((0.057 - Math.abs(y + 0.017)) / 0.031) *
            ease((0.164 - x) / 0.067) *
            ease((x - 0.017) / 0.018);
          gain =
            (0.759 + value * (0.241 + room * raised * (0.242 + 0.891 * (depth * relief)))) *
            (1 - 0.483 * orbit);
        } else if (tool) {
          const tip = ease((y - 0.165) / 0.339);
          const plane = 0.449 + Math.abs(n[i + 2]) * 0.342 + 0.182 * (1 - light);
          gain = metal ? 1 + room * plane * (0.689 + tip * 0.531) * ease((tone - 0.006) / 0.046) : 1.253;
        } else gain = metal ? 1 + room * (0.879 - 0.204 * light) * value : 1.087;
        gain *= 1 - 0.106 * ease((tone - 0.306) / 0.262);
        if (peak > 0) gain = Math.min(0.793 / peak, gain);

        // The existing polish channel catches room light. Leave enough
        // headroom for the fast material's additive glint on the blade.
        const bevel =
          tool && y > 0.293 && (o.material === steel || (tone > 0.42 && Math.abs(c[i] - c[i + 2]) < 0.129));
        const ridge =
          face &&
          !socket &&
          !brow &&
          z > 0.139 &&
          y > -0.16 &&
          y < 0.153 &&
          tone > 0.068 &&
          tone < 0.282 &&
          n[i + 1] > 0.253;
        if (metal && (bevel || ridge)) {
          if (bevel && tone > 0) gain = Math.min(gain, 0.334 / tone);
          const marks = (o.geometry.userData.polish ??= new Uint8Array(position.count));
          marks[i / 3] = 1;
        }
        c[i] *= gain;
        c[i + 1] *= gain;
        c[i + 2] *= gain;
      }
    }
    head.traverse((o) => tint(o, "mask"));
    arm.weapon.traverse((o) => tint(o, "weapon"));
    for (const o of arm.lower.children) tint(o, "cuff");
  }
  function fit(actor, p, upper, head, arms, legs, cape) {
    visors.set(actor, head);
    const weight = p.mage ? 0.912 : p.boss ? 1.121 : p.elite ? 1.047 : 1;
    cut(upper, [head, cape, ...arms.map((a) => a.upper)], trunk, weight);
    if (!p.knell) aventail(upper);
    head.position.set(0, 2.117, 0.018);
    head.scale.setScalar(p.mage ? 0.648 : p.boss ? 0.653 : p.elite ? 0.619 : 0.604);
    const half = p.mage ? 0.243 : p.boss ? 0.289 : p.elite ? 0.273 : 0.259;
    for (let i = 0; i < 2; i++) {
      const d = i ? 1 : -1,
        l = legs[i],
        a = arms[i];
      l.thigh.position.set(d * 0.112 * weight, 1.19, 0);
      l.shin.position.y = -0.533;
      l.ankle.position.y = -0.545;
      cut(l.thigh, [l.shin], thigh, weight);
      cut(l.shin, [l.ankle], greave, weight);
      l.shoe.scale.set(0.613 * weight, 0.768, 0.708 * weight);
      l.shoe.position.y = 0.475 * 0.768;
      a.upper.position.set(d * half, p.boss ? socket : 1.777, 0);
      cut(a.upper, [a.lower], sleeve, weight);
      cut(a.lower, [a.fist, a.weapon], glove, weight);
      a.fist.scale.setScalar(0.73 * weight);
    }
    temper(actor, true);
    if (!p.boss && !p.knell && !p.night && !p.elite) facets(head, arms[0], p);
    cape.position.set(0, 0.094, 0);
    cape.scale.set(0.696 * weight, 1.015, 0.72);
  }
  // Diving suits have a pressure ring instead of the mail collar.
  // The diver and the keeper of the scales carry their weight higher
  // than the lamplighter. Keep the lantern, hook and balance full-sized.
  function deep(r) {
    visors.set(r.actor, r.head);
    const { actor, upper, head, legs, arms, parts, boss } = r;
    const scholar = !boss && !!parts.cape;
    const weight = boss ? 1.096 : scholar ? 1 : 1.127;
    const mounts = [head, parts.cape, ...arms.map((a) => a.upper)];
    if (parts.wings) mounts.push(...parts.wings);
    cut(upper, mounts, trunk, weight);

    if (!scholar && !parts.wings) {
      // The bellows overlap the rigid corselet below and the moving helmet above it.
      const f = new Form();
      f.turn(
        links(0x332d29),
        0,
        0,
        0,
        [
          [1.832, 0.176],
          [1.899, 0.162],
          [1.921, 0.147],
          [1.988, 0.143],
          [2.099, 0.127],
        ],
        1.074,
        12,
      );
      for (let i = 0; i < 3; i++) {
        const y = 1.934 + i * 0.033,
          w = 0.155 - i * 0.005;
        f.turn(
          alloy(0x8d6d4e),
          0,
          0,
          0,
          [
            [y, w],
            [y + 0.014, w - 0.005],
          ],
          1.076,
          12,
        );
      }
      upper.add(f.bake());
    } else aventail(upper, parts.wings ? 0x494347 : undefined);
    head.position.y += 0.071;
    head.scale.setScalar(scholar ? 0.701 : boss ? 0.668 : 0.706);
    for (let i = 0; i < 2; i++) {
      const d = i ? 1 : -1,
        l = legs[i],
        a = arms[i];
      a.upper.position.y += 0.111;
      a.upper.position.x = d * (boss ? 0.341 : scholar ? 0.226 : 0.299);
      cut(a.upper, [a.lower], sleeve, weight);
      cut(a.lower, [a.weapon], glove, weight);
      l.thigh.position.x *= 0.66;
      cut(l.thigh, [l.shin], thigh, weight);
      cut(l.shin, [l.ankle], greave, weight);
      cut(
        l.ankle,
        [],
        [
          [-0.42, -0.42, 0.663, 0.784],
          [0.28, 0.28, 0.663, 0.784],
        ],
        weight,
      );
    }
    if (parts.cape) {
      parts.cape.position.y += 0.079;
      parts.cape.scale.set(0.784, 1.018, 0.812);
    }
    temper(actor);
  }
  const coat = [
    [-1, -1, 0.78, 0.764],
    [-0.19, -0.19, 0.72, 0.794],
    [0.068, 0.068, 0.627, 0.674],
    [0.31, 0.31, 0.706, 0.734],
    [0.602, 0.628, 0.725, 0.748],
    [0.762, 0.778, 0.713, 0.774],
    [1, 1.023, 0.713, 0.774],
  ];
  function officer(actor, kit) {
    visors.set(actor, kit.head);
    const { body, head, hip, arms, legs, mate } = kit;
    const weight = mate ? 0.947 : 1.039;
    cut(body, [head], coat, weight);
    cut(hip, [], coat, weight);
    head.position.y += 0.016;
    head.scale.multiplyScalar(mate ? 0.911 : 0.939);
    for (const a of arms) {
      cut(a.upper, [], sleeve, weight * 1.083);
      cut(a.lower, [a.spool], glove, weight * 1.102);
      a.pauldron.scale.setScalar(0.747 * weight);
      a.grip.scale.setScalar(0.816);
    }
    for (const l of legs) {
      cut(
        l.upper,
        [],
        [
          [-0.6, -0.6, 0.7, 0.792],
          [-0.22, -0.22, 0.776, 0.806],
          [0.086, 0.086, 0.692, 0.772],
        ],
        weight,
      );
      cut(
        l.lower,
        [],
        [
          [-0.68, -0.68, 0.751, 0.816],
          [-0.32, -0.32, 0.669, 0.749],
          [0.073, 0.073, 0.761, 0.818],
        ],
        weight,
      );
      cut(
        l.foot,
        [],
        [
          [-0.201, -0.201, 0.712, 0.793],
          [0.19, 0.19, 0.712, 0.793],
        ],
        weight,
      );
    }
    temper(actor);
  }

  // Free a lane for the short weapon and the shield. The elbows open
  // at the cuffs first; the grip counter-rotates without telescoping.
  // Both wrists can still be overridden by brace and contact IK.
  function poise(arms, mage, unit) {
    if (mage) {
      // Carry the staff outside the line of sight until the cast begins.
      // On a fatal hit the staff is released. Let the empty palm roll
      // back under the shoulder before it catches the falling body.
      const weight = 1 - ease((unit.fall || 0) / 0.312);
      arms[0].upper.rotation.z -= 0.146 * weight;
      arms[0].weapon.rotation.z += 0.226 * weight;
      // Begin the cast with the ferrule moving under the wrist. The
      // bulb clears the face before the socket solver takes full control.
      const wind = unit.wind;
      if (wind?.orb && wind.max > 0 && !unit.fall && !unit.stun && casters.has(arms[0])) {
        const t = 1 - wind.t / wind.max;
        arms[0].weapon.rotation.z += 0.414 * ease(t / 0.349) * ease((0.783 - t) / 0.369);
      }
      return;
    }
    for (let i = 0; i < 2; i++) {
      const a = arms[i];
      a.upper.rotation.z += (i ? 1 : -1) * 0.171;
      a.lower.rotation.x += 0.239;
      a.weapon.rotation.x -= 0.239;
    }
  }
  // The hammer side lifts from the clavicle. Roll the rib cage toward
  // the counterweight, then let the shield side lead the return stroke.
  // Write absolute offsets before both contact solvers so seeking a
  // photo or showing the same animation twice cannot add more lift.
  const socket = 1.724;
  const ease = (u) => {
    const x = Math.max(0, Math.min(1, u));
    return x * x * (3 - 2 * x);
  };
  function balance(u, world, upper, head, arms) {
    const hammer = arms[0].upper.position,
      shield = arms[1].upper.position;
    hammer.y = shield.y = socket;
    hammer.z = shield.z = 0;
    if (u.fall || u.hp <= 0) return;
    const order = FrostRegalia.read(u);
    let load = 0.184;
    if (FrostRegalia.running(order) || order?.phase === "recover") {
      const tell = order.age / order.move.tell;
      const raise = ease(tell / 0.731);
      const strike = ease((tell - 0.799) / 0.201);
      const recover = order.phase === "recover" ? ease(order.recoil / order.rest) : 0;
      load += (0.78 * raise - 1.376 * strike) * (1 - recover);
    } else if (u.wind?.lord && u.wind.span != null) {
      const wind = u.wind;
      const progress = (wind.max - wind.t) / Math.max(0.1, wind.max - wind.span);
      load += 0.707 * ease(progress / 0.648) - 1.24 * ease((progress - 0.648) / 0.352);
    } else if (u.swing > 0 && !u.spellDue) load -= 0.511 * ease(u.swing / 0.213);
    load *= 1 - ease((u.stun || 0) / 0.28);
    hammer.y += 0.074 * load;
    hammer.z -= 0.034 * load;
    shield.y -= 0.036 * load;
    shield.z += 0.021 * load;
    upper.rotation.z -= 0.064 * load;
    head.rotation.z += 0.041 * load;
    const target = world?.h;
    const distance =
      target && Number.isFinite(target.x + target.z + u.x + u.z) ? Math.hypot(target.x - u.x, target.z - u.z) : 4;
    head.rotation.x += 0.137 + 0.091 * ease((5.22 - distance) / 3.74);
  }
  return { fit, palette, deep, officer, poise, balance, visor };
})();
