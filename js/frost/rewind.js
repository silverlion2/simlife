"use strict";
// Short, local motion history for one wave or training encounter. No World
// objects are cloned or stepped here. A pose contains transforms, not a
// framebuffer, so even a stopped impact can be examined from behind.
const FrostRewind = (() => {
  const T = Art.T;
  const horizon = 4,
    frames = 244,
    framePeriod = 1 / 60;
  const byteLimit = 24 * 1024 * 1024,
    maxFX = 152 * 1024;
  const stride = 11;
  // Field review is opt-in on the mainland, at sea and in guardian clearings.
  // The practice range always keeps its existing take. The actual encounter
  // object changes on reentry, even when the player repeats the same map.
  function encounter(view) {
    const g = view.game;
    if (g.practice) return g.practice;
    if (!view.pc?.review || g.town) return null;
    return g.range ? FrostWitness.encounter(view) : g.gale || g.abbey || g.arena;
  }
  function clear(view) {
    // Retired actors no longer have a scene or a timed effect to dispose
    // them. A body still falling is owned by its normal effect until expiry.
    if (view.rewind) for (const actor of view.rewind.parked) Art.release(actor);
    view.rewind = null;
  }
  function forget(view) {
    clear(view);
    view.rewindImpact = view.rewindBeasts = null;
  }
  function falling(view, unit, actor) {
    const tape = view.rewind;
    if (tape?.field && tape.enemies.some(([u, model]) => u === unit && model === actor))
      tape.fallen.add(actor);
  }
  // A dead enemy leaves the simulation immediately. Keep its articulated
  // mesh out of the live scene after the normal fall, never reinsert it into
  // the unit map or use it in collision queries. A new wave releases it.
  function retire(view, actor) {
    const tape = view.rewind;
    if (!tape?.fallen.has(actor)) return false;
    actor.removeFromParent();
    actor.visible = false;
    tape.parked.add(actor);
    return true;
  }
  function enemy(view, unit) {
    return view.units.get(unit) ?? view.frozen?.review?.tape.enemies.find(([e]) => e === unit)?.[1];
  }
  function available(view) {
    const tape = view.rewind;
    return !!encounter(view) && current(view, tape) && tape.clips.length > 1;
  }
  function fittings(actor) {
    const { cinders, binding, rime, trace } = actor.userData;
    return [cinders?.jets, rime?.shell, rime?.bloom, binding, trace, actor.userData.penitent?.cable].filter(Boolean);
  }
  function recordables(view, tape) {
    const all = tape.tracks.flatMap((t) => fittings(t.actor));
    if (view.companion?.guard) all.push(view.companion.guard);
    if (view.game.practice?.sluice) {
      if (view.barrage) all.push(...view.barrage.values());
      if (view.monuments) all.push(view.monuments);
    }
    if (view.game.moot) all.push(view.game.gale ? view.galeFx?.group : FrostStreamerArt.root(view), view.battleflag?.root);
    if (view.game.gale) all.push(view.galeFx?.surf?.root);
    if (view.freight) all.push(view.freight);
    if (view.capstans) all.push(view.capstans.root);
    for (let j = view.fx.length - 1; j >= 0; j--) {
      const o = view.fx[j].o;
      if (!tape.fallen.has(o)) all.push(o);
    }
    all.push(...view.items.values());
    if (view.treads?.mesh) all.push(view.treads.mesh);
    return all;
  }
  function track(root, actor = root) {
    const nodes = [],
      cloth = [];
    const extra = new Set(fittings(actor));
    root.traverse((node) => {
      if (node.name === "Battle wear" || node.userData.surfaceCopy || extra.has(node)) return;
      nodes.push(node);
      if (node.userData.fly && node.geometry?.attributes?.position) cloth.push(node.geometry);
    });
    return { root, actor, nodes, cloth, revision: null, shown: null };
  }
  function saveRig(track, live = false) {
    const { nodes, actor, cloth } = track;
    const data = actor.userData.hitSurface;
    const pose = live ? new Float64Array(stride * nodes.length) : new Float32Array(stride * nodes.length);
    // A quaternion does not remember the Euler branch. Turning the root
    // to face south via y alone becomes (-π, 0, -π) if decoded from a
    // quaternion. Overwriting y on the next step then turns the actor
    // around. Keep authored angles only for the live return, never on
    // the recorded frames. IK-driven joints keep their exact quaternion.
    const turns = live ? [] : null;
    const axis = live ? new T.Quaternion() : null;
    const euler = live ? new T.Euler() : null;
    let bytes = pose.byteLength;
    let j = 0;
    for (const n of nodes) {
      n.position.toArray(pose, j);
      n.quaternion.toArray(pose, j + 3);
      if (
        turns &&
        !euler.setFromQuaternion(n.quaternion, n.rotation.order).equals(n.rotation) &&
        axis.setFromEuler(n.rotation).equals(n.quaternion)
      )
        turns[j / stride] = n.rotation.clone();
      n.scale.toArray(pose, j + 7);
      pose[j + 10] = +n.visible;
      j += stride;
    }
    // Cloth is the small non-rigid part of the figure. Keeping its vertices
    // lets the solver itself (including its velocity) stay absolutely still.
    const wraps = cloth.map((g) => {
      const { position, normal } = g.attributes;
      bytes += position.array.byteLength + normal.array.byteLength;
      return [position.array.slice(), normal.array.slice()];
    });
    const { lightPulse, flashHue } = actor.userData;
    const spot = data?.spot;
    const pulse = lightPulse ?? 0;
    let wear = track.revision;
    if (live) wear = FrostFX.wear.capture(data, true);
    else if (track.lastWear !== data?.wear || data?.wear?.revision !== wear?.revision) {
      track.lastWear = data?.wear;
      wear = track.revision = FrostFX.wear.capture(data);
    }
    const film = actor.userData.cinders;
    // The exposure map never changes. Share it, but preserve the heat
    // and moisture of each sample without mutating the live condition.
    if (film?.field !== track.film?.field || film?.strength !== track.film?.strength)
      track.film = film ? { field: film.field, strength: film.strength } : null;
    const coating = live ? film : track.film;
    // A bare face adds one packed sample for lids, brows and lips. The
    // local mesh already belongs to the actor and never enters the tape.
    const expression = actor.userData.expression?.packed;
    if (expression !== undefined) bytes += 4;
    return { pose, turns, wraps, wear, pulse, flashHue, spot, bytes, coating, expression };
  }
  function restoreRig(track, state) {
    if (state.absent) {
      track.root.visible = false;
      return;
    }
    const { actor, nodes, cloth } = track;
    const { pose, wraps, wear, pulse, flashHue, spot } = state;
    let j = 0;
    for (const n of nodes) {
      n.position.fromArray(pose, j);
      const turn = state.turns?.[j / stride];
      if (turn) n.rotation.copy(turn);
      else n.quaternion.fromArray(pose, j + 3);
      n.scale.fromArray(pose, j + 7);
      n.visible = !!pose[j + 10];
      j += stride;
    }
    for (let i = 0; i < cloth.length; i++) {
      const { position, normal } = cloth[i].attributes;
      position.array.set(wraps[i][0]);
      normal.array.set(wraps[i][1]);
      position.needsUpdate = normal.needsUpdate = true;
    }
    if (track.root !== actor) track.root.updateMatrixWorld(true);
    const data = actor.userData.hitSurface;
    if (!data) return;
    if (track.shown !== wear) {
      FrostFX.wear.display(actor, wear);
      track.shown = wear;
    }
    data.restored ||= actor.userData.flashHue !== flashHue || data.spot !== spot;
    actor.userData.lightPulse = pulse;
    actor.userData.flashHue = flashHue;
    data.spot = spot;
    actor.userData.expression?.restore(state.expression);
    data.repose(state.coating);
  }
  // Released effects lose their GPU allocations as usual. Only the small
  // CPU buffers in use by the selected frame are needed for review. Copy
  // the live prefix of the footprint atlas rather than its full capacity.
  function effects(view, tape, budget = maxFX) {
    const entries = [];
    let bytes = 0,
      rigid = false;
    const treads = view.treads?.mesh;
    function capture(node) {
      if(node.userData?.relay)return;
      if (!node.isMesh && !node.isSprite && !node.isPoints && !node.isLine) return;
      const g = node.geometry,
        m = node.material;
      if (!m || Array.isArray(m) || !m.visible || m.opacity < 0.001 || node.isSkinnedMesh) return;
      if (entries.length >= 110 || bytes >= budget) return;
      const sprite = node.isSprite,
        borrow = node.userData.surfaceCopy;
      let source = tape.shapes.get(node);
      if (!source || source.geometry !== g || source.material !== m) {
        if (!sprite && !borrow && (!g?.attributes.position || g.attributes.position.count > 65536)) return;
        source = {
          geometry: g,
          material: m,
          sprite,
          borrow,
          capacity: node.instanceMatrix?.count,
          points: node.isPoints,
          line: node.isLineSegments,
          order: node.renderOrder,
          // Rooted particle streams carry world x/z in each vertex.
          drape: !!tape.keeper && !sprite && !borrow && !node.isInstancedMesh &&
            node.matrixAutoUpdate && !node.userData.altitude &&
            !node.matrixWorld.elements[12] && !node.matrixWorld.elements[14],
        };
        tape.shapes.set(node, source);
      }
      const count = g?.drawRange?.count;
      const arrays = [];
      let size = 128;
      // A frost coating borrows the articulated draw buffer. Its own
      // geometry is the pose of that frame, already restored by repose.
      // Detached weapons and plate shards were articulated once before
      // launch. Their attribute versions are nonzero but the points stay
      // fixed in local space. makeEffect clones that geometry only once.
      if (!sprite && !borrow && !rigid) {
        for (const [key, attr] of Object.entries(g.attributes)) {
          if (attr.isInterleavedBufferAttribute) continue;
          if (!attr.version && attr.usage === T.StaticDrawUsage) continue;
          const n = node === treads ? Math.min(attr.count, Math.ceil(count / 6) * 4) : attr.count;
          size += n * attr.itemSize * attr.array.BYTES_PER_ELEMENT;
          if (bytes + size > budget) return;
          arrays.push([key, attr.array.slice(0, n * attr.itemSize)]);
        }
      }
      let copies = null,
        tints = null;
      if (node.isInstancedMesh) {
        size += node.count * (node.instanceColor ? 76 : 64);
        if (bytes + size > budget) return;
        copies = node.instanceMatrix.array.slice(0, node.count * 16);
        tints = node.instanceColor?.array.slice(0, node.count * 3);
      }
      const uniforms = [];
      for (const [key, u] of Object.entries(m.uniforms ?? {})) {
        const v = u.value;
        if (typeof v === "number") uniforms.push([key, v]);
        else if (v?.isColor || v?.isVector2 || v?.isVector3 || v?.isVector4) uniforms.push([key, v.clone()]);
      }
      bytes += size + uniforms.length * 24;
      const matrix = new Float32Array(16);
      node.matrixWorld.toArray(matrix);
      entries.push({
        source,
        arrays,
        matrix,
        uniforms,
        copies,
        tints,
        start: g?.drawRange.start,
        count,
        opacity: m.opacity,
        angle: m.rotation,
        color: m.color?.getHex(),
      });
    }
    for (const o of recordables(view, tape)) {
      if (!o?.visible) continue;
      rigid = o.userData.ballistic === true;
      o.updateWorldMatrix(true, true);
      o.traverseVisible(capture);
    }
    return { entries, bytes };
  }
  function makeEffect(o) {
    const material = o.material.clone();
    material.onBeforeCompile = o.material.onBeforeCompile;
    material.customProgramCacheKey = o.material.customProgramCacheKey;
    // Reuse the grain and frost textures owned by the renderer. Per-clone
    // time and colour uniforms are independent.
    for (const [key, u] of Object.entries(o.material.uniforms ?? {})) {
      if (u.value?.isTexture) material.uniforms[key].value = u.value;
    }
    if (o.sprite) return new T.Sprite(material);
    if (o.borrow) return new T.Mesh(o.borrow.geometry, material);
    const g = o.geometry.clone();
    if (o.capacity) return new T.InstancedMesh(g, material, o.capacity);
    if (o.points) return new T.Points(g, material);
    if (o.line) return new T.LineSegments(g, material);
    return new T.Mesh(g, material);
  }
  function showEffects(ui, frame) {
    for (const o of ui.batch.values()) o.visible = false;
    for (const part of frame.effects.entries) {
      const { source: s, matrix, arrays } = part;
      let o = ui.batch.get(s);
      if (!o) {
        o = makeEffect(s);
        o.matrixAutoUpdate = false;
        o.frustumCulled = false;
        o.renderOrder = s.order;
        if (s.drape) o.userData.worldStream = true;
        ui.group.add(o);
        ui.batch.set(s, o);
      }
      o.visible = true;
      o.matrix.fromArray(matrix);
      o.matrixWorldNeedsUpdate = true;
      o.material.opacity = part.opacity;
      if (part.angle != null) o.material.rotation = part.angle;
      if (part.color != null) o.material.color.setHex(part.color);
      for (const [name, v] of part.uniforms) {
        const u = o.material.uniforms[name];
        if (typeof v === "number") u.value = v;
        else u.value.copy(v);
      }
      if (part.copies) {
        o.count = part.copies.length / 16;
        o.instanceMatrix.array.set(part.copies);
        o.instanceMatrix.needsUpdate = true;
        if (part.tints) {
          o.instanceColor ??= new T.InstancedBufferAttribute(new Float32Array(s.capacity * 3), 3);
          o.instanceColor.array.set(part.tints);
          o.instanceColor.needsUpdate = true;
        }
      }
      if (!s.sprite && !s.borrow) {
        for (const [key, array] of arrays) {
          const attr = o.geometry.attributes[key];
          attr.array.set(array);
          attr.needsUpdate = true;
        }
        o.geometry.setDrawRange(part.start, part.count);
      }
    }
  }
  // A different opponent or a different model in hand starts a new take.
  // Each revision of a damaged plate is counted only once in the budget.
  function current(view, tape) {
    if (
      !tape ||
      tape.encounter !== encounter(view) ||
      view.hero !== tape.hero ||
      view.companion?.body !== tape.pet ||
      (!tape.keeper && view.units.size + tape.fallen.size !== tape.enemies.length)
    )
      return false;
    for (const [unit, model] of tape.enemies)
      if (!tape.fallen.has(model) && view.units.get(unit) !== model) return false;
    return true;
  }
  function create(view) {
    // Distant wilderness packs stream in and out as we move. They don't
    // belong to this encounter and must not erase the crossing mid-step.
    const keeper = !!view.game.range;
    const enemies = keeper
      ? Array.from(view.units).filter(([e]) => e === view.game.range.spoor.foe)
      : Array.from(view.units);
    const tracks = [track(view.hero), ...enemies.map(([, m]) => track(m))];
    const pet = view.companion?.body;
    if (pet) tracks.push(track(pet, view.companion.rig));
    return {
      encounter: encounter(view),
      keeper,
      exhibit: !!view.exhibit,
      field: !view.game.practice,
      fallen: new Set(),
      parked: new Set(),
      hero: view.hero,
      pet,
      enemies,
      tracks,
      shapes: new WeakMap(),
      fields: new Map(),
      clips: [],
      lead: [],
      lastHit: Infinity,
      cut: false,
      bytes: 0,
    };
  }
  function account(tape, sample, change) {
    tape.bytes += change * sample.bytes;
    for (const { wear, coating } of sample.rigs) {
      const field = coating?.field;
      if (field) {
        const refs = tape.fields.get(field) || 0;
        if (!refs || !(refs + change)) tape.bytes += change * field.byteLength;
        if (refs + change) tape.fields.set(field, refs + change);
        else tape.fields.delete(field);
      }
      if (!wear) continue;
      const prev = wear.refs || 0;
      wear.refs = prev + change;
      if (!prev || !wear.refs) tape.bytes += wear.size * change;
    }
  }
  function guardLabel(view, hit, point) {
    if (hit.panel) {
      const p = hit.panel;
      return "铁潮 · 第 " + (p.index + 1) + " 片 · 抵消 " + p.amount + " / " + p.total;
    }
    if (hit.pincer) {
      const k = hit.pincer;
      const jaw = k.d < 0 ? "左螯" : "右螯";
      return (
        "铁潮 · " + jaw + (k.part % 2 ? "上钳" : "下钳") + " " + (point?.y ?? k.landing.y).toFixed(2) + " 米"
      );
    }
    if (hit.fang) {
      const f = hit.fang;
      const tooth = ["左上齿", "右上齿", "左下齿", "右下齿"][f.part];
      return (
        (f.low ? "裂甲低扑" : "裂甲飞扑") + " · " + tooth + " " + (point?.y ?? f.landing.y).toFixed(2) + " 米"
      );
    }
    if (hit.heat) {
      const h = hit.heat;
      return (
        "炉炮 · 第 " +
        h.index +
        " 波 · " +
        FrostBrazier.floor[h.material][2] +
        " " +
        h.radius.toFixed(2) +
        " 米"
      );
    }
    const quill = hit.plume ?? hit.caught?.plume;
    const rim = hit.caught?.stop?.edging ? FrostEdging.struck(hit.caught).short : "盾缘";
    if (quill) {
      if (quill.ally)
        return (
          "协攻羽刃 · " +
          FrostPartners.featherNames[quill.i] +
          " " +
          FrostFX.quills.altitude(quill).toFixed(2) +
          " 米"
        );
      const stop = hit.caught;
      const action = quill.outbound
        ? "反羽命中"
        : stop
          ? hit.strong
            ? "架反冰羽"
            : stop.stop?.rim
              ? rim + "截羽"
              : "盾面截羽"
          : hit.throughGuard
            ? "冰羽漏防"
            : "冰羽命中";
      return (
        action + " · " + FrostPlume.labels[quill.i] + " " + FrostFX.quills.altitude(quill).toFixed(2) + " 米"
      );
    }
    if (hit.wave) return "足底震波 · " + FrostTraction.label(hit.wave.material);
    const ram = hit.caught?.ram ?? hit.incoming?.ram ?? (hit.source === "gateRam" ? hit.plank : null);
    if (ram) {
      const action = ram.gate
        ? ram.crush
          ? "挤压闸板"
          : "撞击闸板"
        : hit.strong
          ? "精准架反"
          : hit.caught
            ? hit.caught.exhausted
              ? "力竭"
              : hit.caught.endure
                ? "持盾"
                : "短架"
            : hit.throughGuard
              ? "漏防"
              : "受击";
      return FrostRam.name(ram.part) + "撞头 · " + action + " · " + ram.speed.toFixed(1) + " 米/秒";
    }
    const round = hit.round ?? hit.caught?.round ?? (hit.source === "gateRound" ? hit.plank : null);
    if (round) {
      const b = hit.caught;
      const label = round.returning
        ? "还击命中"
        : round.gate
          ? "炮弹击闸"
          : hit.strong
            ? "炮弹架反"
            : b
              ? (b.stop?.rim ? rim : "盾面") + (b.exhausted ? "力竭" : "截弹")
              : hit.throughGuard
                ? "炮弹漏防"
                : "炮弹命中";
      return label + " · " + (round.landing?.y ?? round.y).toFixed(2) + " 米";
    }
    const crusher = hit.caught?.pincer ?? hit.incoming?.pincer ?? hit.plank;
    if (crusher) {
      const a = hit.caught;
      const name = crusher.d < 0 ? "左螯" : "右螯";
      const face = a?.stop?.rim ? "盾缘" : "盾面";
      const action = a?.strong
        ? face + "架反"
        : a
          ? face + (a.exhausted ? "力竭" : "拦下")
          : hit.throughGuard
            ? "漏防"
            : "断桩钳";
      return (
        action +
        " · " +
        name +
        (crusher.part % 2 ? "上钳" : "下钳") +
        " " +
        crusher.landing.y.toFixed(2) +
        " 米"
      );
    }
    if (hit.incoming?.bite) return hit.throughGuard ? "扑咬漏防" : "扑咬";
    if (hit.throughGuard) {
      const g = view.game,
        h = g.h;
      const front = Math.atan2(hit.fromX - h.x, hit.fromZ - h.z) - h.angle;
      const ahead = FrostBrace.covers(g, front);
      if (hit.incoming)
        return !ahead
          ? "侧后受击"
          : hit.incoming.id === 1
            ? "越盾下劈"
            : hit.incoming.id === 2
              ? "盾下突刺"
              : "绕盾横扫";
      return ahead ? "越盾中弹" : "侧后中弹";
    }
    if (hit.source !== "deflect") return null;
    const b = hit.caught;
    if (b?.bite) {
      if (!b.endure) return hit.strong ? "架反扑咬" : "架挡扑咬";
      return (
        (b.exhausted ? "力竭" : b.stop?.rim ? rim + "拦狼" : "盾面拦狼") + " · 臂力 −" + Math.round(b.paid)
      );
    }
    if (!b?.endure) return hit.strong ? "架反" : "格挡";
    const label = b.exhausted
      ? "力竭"
      : !b.stop
        ? "持盾"
        : b.missile
          ? b.stop.rim
            ? rim + "截弹"
            : "盾面截弹"
          : (b.stop.high ? "高架" : "平架") + (b.stop.rim ? rim : "盾面");
    return label + " · 臂力 −" + Math.round(b.paid);
  }
  function mark(view, hit, q = hit.point) {
    if (!encounter(view)) return;
    // Bind, block and scenery events use synthetic numbers to seed
    // debris. Never present them as damage dealt.
    const value = hit.caught || hit.bump ? 0 : hit.n || 0;
    const e = {
      value,
      subject: hit.plank
        ? null
        : hit.defender || hit.caught || hit.source === "deflect"
          ? view.game.h
          : (hit.round?.victim ?? view.game.enemies?.find((u) => u.x === hit.x && u.z === hit.z)),
      kind: hit.shieldFace
        ? hit.broken
          ? "盾裂"
          : "击盾"
        : hit.source === "bind"
          ? "交锋"
          : hit.source === "obstacle"
            ? "击中障碍"
            : hit.source === "collision"
              ? hit.block
                ? hit.panelIndex != null
                  ? "撞上第 " + (hit.panelIndex + 1) + " 块闸板"
                  : "撞墙"
                : "碰撞"
              : hit.source === "groundStrike"
                ? "砸地"
                : guardLabel(view, hit, q),
      tip: hit.tip
        ? FrostFletching.styles[hit.tip.id].name +
          " · " +
          FrostFletching.labels[hit.tip.result] +
          " " +
          hit.tip.angle +
          "°"
        : null,
      gap: hit.gap,
      leverage: hit.leverage,
      pommel: hit.pommel,
      range: hit.range,
      angle: hit.angle ?? 0,
      large: !!hit.boss,
      nx: q?.nx || 0,
      ny: q?.ny || 0,
      nz: q?.nz || 0,
      beast: !!(hit.creature || hit.shell),
      part: hit.part ?? hit.local,
      armor: hit.part != null,
      block: !!hit.block,
      stagger: !!hit.broken,
      critical: !!hit.crit,
      defender: !!hit.defender || hit.source === "deflect",
      guard: hit.caught ? (hit.caught.exhausted ? "spent" : hit.caught.endure ? "held" : "parry") : null,
      material: q?.material ?? hit.material,
      garment: q?.garment,
      coating: q?.coating,
      padding: hit.incoming?.padding ? FrostLining.label(hit.incoming.padding) : "",
      x: q?.x ?? hit.x,
      y: q?.y ?? 1.25,
      z: q?.z ?? hit.z,
    };
    // Keep the individual targets of a fan or a pulse. Only the
    // descriptions are separate, the pose and particles stay shared.
    if (hit.tip || FrostPartners.contact(hit.source)) {
      e.ally = !hit.tip;
      e.total = value;
      const events = (view.rewindBeasts ??= []);
      if (events.length < 24) events.push(e);
      return;
    }
    // Multiple elemental packets can share a tick. Label the strongest
    // contact and keep the total separately so there is one stop per frame.
    const prior = view.rewindImpact;
    e.total = value + (prior?.total || 0);
    // A shield may trigger thorns or a riposte in the same step.
    // Keep the contact, material and camera target on the shield.
    if (prior?.guard || (prior && !e.guard && prior.value > value)) {
      prior.total = e.total;
      if (prior.guard && value > 0)
        prior.returned = hit.source === "reflect" ? "反伤" : hit.source === "riposte" ? "反击" : "伤害";
    } else {
      if (e.guard && e.total > 0) e.returned = "伤害";
      view.rewindImpact = e;
    }
  }
  function light(view) {
    return {
      position: view.light.position.clone(),
      color: view.light.color.clone(),
      intensity: view.light.intensity,
    };
  }
  // Keep the last exchange when the player has stopped to inspect a hit.
  // After the recovery, a separate rolling lead-in follows movement for
  // the next attack. Both queues share the same byte and frame budgets.
  function append(tape, shot) {
    const { clips, lead } = tape;
    // Even a completely evaded pattern belongs on the timeline.
    if (shot.hit || shot.witness?.cast || shot.witness?.storm || shot.witness?.foe.turned) {
      if (tape.cut) {
        while (clips.length) account(tape, clips.pop(), -1);
      }
      clips.push(...lead);
      lead.length = 0;
      tape.cut = false;
      tape.lastHit = shot.time;
    }
    const hold = !tape.exhibit && !shot.hit && shot.time > tape.lastHit + 0.98;
    const live = hold ? lead : clips;
    if (live.at(-1)?.time === shot.time) account(tape, live.pop(), -1);
    live.push(shot);
    account(tape, shot, 1);
    while (
      clips.length + lead.length > 1 &&
      ((live.length > 1 && shot.time - live[0].time > (hold ? 1.72 : horizon)) ||
        tape.bytes > byteLimit ||
        clips.length + lead.length > frames)
    ) {
      // Prefer the swing, impact and follow-through over old idle poses.
      if (!hold || (clips.length > 1 && clips[0].time < tape.lastHit - 0.96)) {
        account(tape, clips.shift(), -1);
      } else {
        account(tape, lead.shift(), -1);
        tape.cut = true;
        if (!lead.length) break;
      }
    }
  }
  function record(view) {
    const scene = encounter(view);
    if (!scene) {
      if (view.rewind?.keeper) forget(view);
      return;
    }
    if (view.frozen || !view.hero || view.build) return;
    let tape = view.rewind;
    if (!current(view, tape)) {
      clear(view);
      if (view.game.range && (!view.game.range.spoor || !view.units.has(scene.foe))) {
        forget(view);
        return;
      }
      tape = view.rewind = create(view);
    }
    if (tape.keeper && !view.game.range.spoor) {
      tape.finish ??= view.t;
      if (view.t > tape.finish + 0.97) return;
    }
    const last = tape.lead.at(-1) ?? tape.clips.at(-1);
    const assists = view.rewindBeasts;
    const hit = view.rewindImpact || assists?.[0];
    if (last && view.t - last.time < framePeriod - 1e-6 && !hit) return;
    const contacts = assists ? (view.rewindImpact ? [hit, ...assists] : assists) : null;
    view.rewindImpact = view.rewindBeasts = null;
    const rigs = tape.tracks.map((o) =>
      tape.parked.has(o.root) ? { absent: true, bytes: 0 } : saveRig(o),
    );
    // An exhibition always needs the complete interval, including windup.
    // Reserve room for every remaining pose before sampling transient FX.
    const perFrame = tape.exhibit ? (byteLimit - 2 * 1024 * 1024) / (FrostSparring.ticks + 1) : 0;
    const budget = tape.exhibit
      ? Math.min(maxFX, rigs.reduce((left, rig) => left - rig.bytes, perFrame))
      : maxFX;
    const fx = effects(view, tape, budget);
    // One articulated courier, replayed from its short arc. Capturing
    // all of the bird’s dynamic vertices would evict the impact history.
    const ra=view.battleflag?.relay;
    const relay=ra?FrostFlagRelayArt.snapshot(ra):null;
    const bytes = rigs.reduce((total, r) => total + r.bytes, fx.bytes + 320 + (relay?96:0));
    const move = view.game.practice?.displacement;
    const drift =
      move && view.game.time - move.at < 0.94
        ? { distance: move.distance, speed: move.speed, initial: move.initial }
        : null;
    const opponent = view.game.practice?.mode === 7 && view.game.enemies[0];
    const guard = opponent?.buckler;
    let plate = null;
    if (guard?.hp > 0 && guard.lift > 0.887) {
      const p = FrostPhysics.shieldFace(opponent);
      plate = { travel: p.travel, turn: p.yaw };
    }
    const witness = tape.keeper ? FrostWitness.sample(view, scene) : null;
    const shot = {
      time: view.t,
      witness,
      hit,
      contacts,
      rigs,
      effects: fx,
      relay,
      bytes: bytes + (witness ? 1536 : 0) + (contacts?.length ?? 0) * 512 + (drift ? 64 : 0) + (plate ? 48 : 0),
      light: light(view),
      drift,
      plate,
    };
    append(tape, shot);
  }
  function open(view) {
    const tape = view.rewind;
    if (!available(view)) return null;
    const live = tape.tracks.map((o) => saveRig(o, true));
    const hide = recordables(view, tape).filter((o) => o?.visible);
    if (tape.keeper) {
      if (view.rangeSpoor?.visible) hide.push(view.rangeSpoor);
      for (const [e, o] of view.units)
        if (e !== tape.encounter.foe && o.visible) hide.push(o);
    }
    const group = new T.Group();
    for (const tr of tape.tracks) tr.shown = tr.revision;
    view.scene.add(group);
    for (const actor of tape.parked) view.scene.add(actor);
    return {
      tape,
      live,
      courier:view.battleflag?.relay?FrostFlagRelayArt.snapshot(view.battleflag.relay):null,
      pinned: view.t - tape.clips.at(-1).time > framePeriod,
      hide,
      group,
      batch: new Map(),
      index: tape.clips.length - 1,
      light: light(view),
      playing: false,
      active: false,
    };
  }
  function apply(view, ui, rigs, light) {
    ui.tape.tracks.forEach((tr, i) => restoreRig(tr, rigs[i]));
    if (view.companion) view.companion.mark.visible = false;
    view.light.position.copy(light.position);
    view.light.color.copy(light.color);
    view.light.intensity = light.intensity;
    if (!view.exhibit) view.gl.shadowMap.needsUpdate = true;
    view.frozen.dirty = true;
  }
  function resume(view, ui) {
    if (!ui.active) return;
    ui.active = false;
    ui.group.visible = false;
    for (const o of ui.hide) o.visible = true;
    if(view.battleflag?.relay){
      const {root,relay}=view.battleflag;
      root.add(relay.root);
      FrostFlagRelayArt.restore(relay,ui.courier);
    }
    apply(view, ui, ui.live, ui.light);
  }
  function seek(view, ui, index, live = false) {
    ui.index = Math.min(ui.tape.clips.length - 1, Math.max(0, Math.round(index)));
    const clip = ui.tape.clips[ui.index];
    if (ui.index === ui.tape.clips.length - 1 && (live || !ui.pinned)) {
      resume(view, ui);
    } else {
      if (!ui.active) {
        for (const o of ui.hide) o.visible = false;
        ui.active = true;
        ui.group.visible = true;
        if(view.battleflag?.relay)ui.group.add(view.battleflag.relay.root);
      }
      apply(view, ui, clip.rigs, clip.light);
      showEffects(ui, clip);
      if (clip.witness) Art.spoor.witness(view, ui, clip.witness);
      if(view.battleflag?.relay)FrostFlagRelayArt.restore(view.battleflag.relay,clip.relay);
    }
    return clip;
  }
  function close(view, ui) {
    if (!ui) return;
    resume(view, ui);
    if (ui.keeper) Art.release(ui.keeper.group);
    ui.group.removeFromParent();
    for (const actor of ui.tape.parked) actor.removeFromParent();
    for (const [s, o] of ui.batch) {
      if (o.isInstancedMesh) o.dispose();
      if (!o.isSprite && !s.borrow) o.geometry.dispose();
      o.material.dispose();
    }
    ui.batch.clear();
  }
  return { record, mark, open, seek, close, encounter, available, enemy, falling, retire, forget, horizon, frames, byteLimit };
})();
