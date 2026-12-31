"use strict";
// Pause the 3D timeline, not the port clock. Neither drawing nor exporting
// poses the actors again, so a projectile, a recoil and debris stay in place.
const FrostStill = (() => {
  const T = Art.T;
  const $ = (id) => document.getElementById(id);
  const { clamp } = Frost;
  const names = ["原光", "金辉", "月蓝"];
  const center = new T.Vector3(),
    offset = new T.Vector3();
  function site(g) {
    if (g.range) {
      const p = g.range.scout || g.h;
      const region = FrostReach.regions[FrostReach.biome(p.x, p.z)];
      return region + (g.range.scout ? " · 放隼" : g.range.skiff ? " · 水路" : " · 旷野");
    }
    if (g.gale) return FrostGale.title + " · " + g.gale.t.name;
    if (g.moot) return (g.moot.hard ? "险猎 · " : "会猎 · ") + Frost.zones[g.zone].name;
    if (g.siege?.relief) return FrostWinter.title + " · " + FrostBastion.fronts[g.rank-1].name;
    if (g.raid) return FrostRaid.title + " · " + FrostRaid.tiers[g.raid.level].name;
    if (g.abbey) return FrostAbbey.title + " · " + g.abbey.q.name;
    if (g.prism) return FrostPrism.title+" · "+FrostPrism.tiers[g.prism.level];
    if (g.boarding) return FrostSeaway.routes[FrostSeaway.last].name + " · 沉锚号";
    if (g.vigil) return FrostNightfall.place.name + " · " + FrostNightfall.nights[g.vigil.chapter].name;
    if (g.caravan) return FrostPostroad.districts[g.zone].name;
    if (g.delve) return FrostDelve.regions[g.delve.floor][0];
    return g.practice ? "霜港演武场" : g.trail ? (g.trail.night ? "夜渡 · " : "") + FrostTrail.regions[g.zone].name : Frost.zones[g.zone].name;
  }
  function name(g, e, decorated = true) {
    if (g.range?.scout && e === g.range.scout) return "巡野信隼 · " + FrostRoost.birds[g.s.roost.style];
    if (e.legend != null) return FrostSpoor.lairs[e.legend].name;
    if (e === g.h) {
      if (g.range?.ride.on) return "烬誓骑士 · " + FrostCamping.coats[g.s.range.coat];
      if (g.range?.skiff) return "烬誓骑士 · " + FrostEstuary.paints[g.s.shoals.paint];
      return "烬誓骑士";
    }
    if (e.gale) return e.name;
    if (e.handcart) return FrostBastion.names[e.lane] + " · " + FrostRelief.names[e.load] + (e.outcome === "lost" ? "残骸" : "");
    if (e.knell) return FrostKnell.regions[g.zone].name;
    if (e === g.pet) return FrostQuarry.beasts[e.id].name + " · Lv." + e.rank;
    if (e.mooring != null) return FrostCanto.names[e.mooring];
    if (e.hollow != null)
      return (decorated && e.elite ? FrostHollows.temper[e.elite] + "·" : "") + FrostHollows.names[e.hollow];
    if (e.roadborn != null) return FrostRoadborn.names[e.roadborn];
    if (g.caravan && e.raider) return "驿路持斧者";
    if (e.plunder != null) return FrostRaid.names[e.plunder];
    if ((g.vigil || g.boarding || g.prism || g.abbey) && e.name) return e.name;
    if (g.vigil && e.kind === 2) return FrostNightfall.nights[g.vigil.chapter].boss;
    if (e.creature) return FrostWild.beasts[e.creature - 1].name;
    if (e.deep != null) return FrostWreck.names[e.deep];
    if (e.carapace) return FrostBastion.units[e.kind];
    if (e.anchor) return "钟摆";
    if (e.kind === 2) return g.trail ? FrostTrail.regions[g.zone].keeper : Frost.zones[g.zone].boss;
    return FrostImpact.zones[Math.min(2, e.tutor ?? e.province ?? g.zone)][e.kind];
  }
  function reset(view, entering = false) {
    const p = view.frozen,
      g = view.game,
      e = p.all[p.index];
    const boss = e.kind === 2;
    // The mirror guard raises the blade over six metres. Recorded joints can
    // still show the salute after the live attack has already finished.
    const guard = boss ? FrostRegalia.read(e) : null;
    const raised =
      guard?.zone === 2 && (FrostRegalia.running(guard) || guard.phase === "recover" || p.review?.active);
    const ray = e.gale && p.solo;
    const field = g.range;
    const bird = !!field?.scout && e === field.scout;
    const portrait = bird ? { radius: 1.04, centre: e.y } :
      field?.ride.on && e === g.h ? { radius: 1.42, centre: 1.63 } :
      field?.skiff && e === g.h ? { radius: 1.46, centre: 0.7 } :
      e.legend != null ? { radius: [1.13, 1.25, 1.34][e.legend], centre: 1.36 } : null;
    const profile = portrait ?? (ray ? { radius: 1.76, centre: 1.63 } : e.handcart
      ? { radius: p.solo ? 0.872 : 1.017, centre: 0.92 }
      : raised ? { radius: 1.781, centre: 2.618 } : FrostChase.framing(g, e));
    const r =
      profile?.radius ??
      (e.hollow != null
        ? [1.079, 1.147, 0.891, 1.726, 2.137, 2.268][e.hollow] * (e.elite ? 1.166 : 1)
        : e === g.pet
          ? [0.614, 0.617, 0.573, 0.563][e.id]
          : e.deep != null
            ? [1.192, 1.215, 1.769, 1.669, 3.863][e.deep]
            : boss
              ? ([1.58, 1.68, 1.67, 3.78, 2.91, 2.188, 3.86, 1.48][g.zone] ?? 1.57)
              : e.creature === 2
                ? 0.796
                : 1);
    p.radius = 5.27 * r;
    // Approach the bearer of the last light from the free hand. From
    // the staff side the lifted glass sphere can hide the whole face.
    const shoulder = ray ? -0.46 : e.hollow === 5 ? 0.62 : -0.62;
    p.yaw = e.handcart ? 0 : e === g.h ? FrostChase.wrap(e.angle + 0.684) : e.angle + shoulder;
    p.pitch = bird ? 0.28 : ray ? 0.357 : 0.205;
    p.x = e.x;
    p.y =
      profile?.centre ??
      (e.hollow != null
        ? [1.213, 1.344, 0.827, 1.872, 2.105, 2.437][e.hollow] * (e.elite ? 1.166 : 1)
        : e === g.pet
          ? [0.714, 0.661, 0.922, 0.489][e.id]
          : e.deep != null
            ? [1.041, 1.291, 1.916, 1.748, 3.264][e.deep]
            : e.carapace
              ? [0.717, 0.895, 2.219][e.kind]
              : 1.279 * r);
    p.z = e.z;
    const foreground = g.boarding && e.boarder != null ? Art.boarding.foreground(view, e) : undefined;
    if (e.handcart) {
      // The driver is behind the axle. Clear the front of the shutter
      // on arrival without moving a wheel, a gate or a combatant.
      const side = e.lane === 2 ? -1 : 1;
      p.z -= e.outcome === "lost" ? 0.12 : 0.44;
      p.yaw = side * 1.061;
      if (!p.solo) {
        if (e.goal - e.z < 2.8) p.yaw = side * 1.942;
        else Object.assign(p, FrostChase.portrait(g, e, p.yaw, p.radius, p.y));
      }
      p.pitch = Math.max(0.248, p.pitch);
    } else if (p.review?.active || (p.review?.tape.field && e.hp <= 0)) {
      // A creature may have returned to the knight by the time F3
      // opens. Aim from the recorded joints and recorded neighbours.
      const pose = (u) => {
        const rig = u === g.h ? view.hero : u === g.pet ? view.companion.rig : FrostRewind.enemy(view, u);
        if (!rig) return u;
        const root = u === g.pet ? view.companion.body : rig;
        // Restoring a quaternion folds Euler Y into [-pi/2,pi/2].
        // Project the local forward vector for a full-circle heading.
        const { x, y, z, w } = rig.quaternion;
        const angle = Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y));
        return { x: root.position.x, z: root.position.z, angle };
      };
      const q = pose(e);
      p.x = q.x;
      p.z = q.z;
      const yaw = q.angle + (e === g.h ? 0.684 : shoulder);
      if (ray) p.yaw = yaw;
      else Object.assign(p, FrostChase.portrait(g, e, yaw, p.radius, p.y, pose, foreground));
    } else if (!ray && !bird) Object.assign(p, FrostChase.portrait(g, e, p.yaw, p.radius, p.y, undefined, foreground));
    if (g.boarding && e.boarder != null) Art.boarding.portrait(view, e, p);
    if (!entering && (e.knell || Art.vespers.arena(g))) Art.portraitArc(view, e, p);
    p.panX = p.panY = 0;
    p.r = r;
    p.roll = 0;
    $("stillTitle").textContent = name(g, e);
    $("stillSite").textContent = site(g);
    p.dirty = true;
  }
  function caption(g,p){
    if(p.outlook){
      const q=p.outlook.mark;
      if (q && q===FrostFishmarket.harbor) return {place:"霜港 · 南湾",subject:p.outlook.company?"轻舟归港":q.name};
      return {place:FrostReach.regions[FrostReach.biome(q?.x??p.x,q?.z??p.z)] + " · 旷野",subject:q?.name || "沿途风景"};
    }
    return {place:site(g),subject:name(g,p.all[p.index])};
  }
  function options(p){
    const scenic=$("stillPlace"),actors=$("stillSolo");
    const active=!!p.outlook;
    scenic.setAttribute("aria-pressed",String(active));
    scenic.querySelector("span").textContent=active?"原构图":p.landmark?"拍地标":"拍风景";
    scenic.title=active?"回到之前的人物和构图":p.landmark?"取景 · "+p.landmark.name:"收起队伍和战斗特效";
    if(active){
      actors.title="风景里保留人物、坐骑和周围的队伍";
      actors.setAttribute("aria-pressed",String(p.outlook.company));
      actors.querySelector("span").textContent="人物入画";
    }else{
      actors.title="暂时收起其他角色、散落装备与招式特效，再按 V 恢复";
      actors.setAttribute("aria-pressed",String(p.solo));
      actors.querySelector("span").textContent="只看主体";
    }
  }
  function frameLandscape(view){
    const p=view.frozen,q=p.outlook.mark;
    if(!q)return p.outlook.pose;
    const aspect=view.w/view.h;
    if (q === FrostFishmarket.harbor) return Art.soundfront.lens(view.game.h,aspect,p.outlook.company);
    if(!p.outlook.company)return FrostLandmarks.lens(q,aspect);
    const g=view.game,r=g.range,at=r.scout||g.h;
    const elevation=FrostElevation.y;
    // The camera is relative to the ground below the pivot. Pass the
    // elevation difference between the two subjects to the lens solver.
    const base=elevation(at.x,at.z)-elevation(q.x,q.z)+(r.scout?.y||0);
    const size=r.scout ? {half:1.28,height:.77} :
      r.skiff ? {half:2.27,height:2.97} :
      r.ride?.on ? {half:1.56,height:3.31} : {half:.836,height:2.65};
    const lens=FrostLandmarks.portrait(q,aspect,at,base,size);
    lens.y+=elevation(q.x,q.z)-elevation(lens.x,lens.z);
    return lens;
  }
  function landscape(view,reset=false){
    const p=view.frozen;
    if(!view.game.range)return;
    if(p.outlook&&!reset){
      const prior=p.outlook;
      p.outlook=null;
      delete p.fov;
      Object.assign(p,prior.pose);
      $("stillTitle").textContent=prior.title;
      $("stillSite").textContent=prior.site;
      $("stillTone").textContent=names[p.light];
    }else{
      if(!p.outlook){
        const {x,y,z,yaw,pitch,roll,radius,panX,panY,r,light}=p;
        p.outlook={ mark:p.landmark,company:false,
          title:$("stillTitle").textContent,site:$("stillSite").textContent,
          pose:{x,y,z,yaw,pitch,roll,radius,panX,panY,r,light} };
      }
      const tone=p.light;
      p.outlook.adjusted=false;
      Object.assign(p,frameLandscape(view));
      p.light=tone;
      const words=caption(view.game,p);
      $("stillTitle").textContent=words.subject;
      $("stillSite").textContent=words.place;
    }
    if (p.review?.tape.keeper) $("reviewHead").hidden = $("reviewBar").hidden = !!p.outlook;
    options(p);
    p.dirty=true;
  }
  // Keep wildlife, weather and the travelling traders in a landscape.
  // Party actors are optional. Reticles, loot and projectiles never cover
  // the scenery, even for the second render used by the PNG/painting.
  function scenicFrame(view,p,hide){
    if(!p.outlook.company){
      for(const actor of [view.hero,view.rangeHart,view.rangeSkiff,view.rangeScout,
        view.breath,view.companion?.body])hide(actor);
      for(const actor of view.units.values())hide(actor);
    }
    hide(view.companion?.guard);
    hide(view.rangeSpoor);
    for(const model of view.items.values())hide(model);
    for(const effect of view.fx)hide(effect.o);
    for(const model of view.barrage.values())hide(model);
  }
  function start(view) {
    if (view.frozen || view.game.town) return;
    const g = view.game,
      was = !!view.chase;
    if (!was) FrostPursuit.start(view);
    FrostPursuit.release(view);
    view.chase.clipped?.restore();
    view.waylight?.restore?.();
    const lamp = new T.DirectionalLight(0xffdfa2, 0),
      fill = new T.DirectionalLight(0x93a3ff, 0);
    view.scene.add(lamp, lamp.target, fill, fill.target);
    const p = (view.frozen = {
      was,
      pose: view.camera.clone(),
      lamp,
      fill,
      index: 0,
      all: g.range?.scout ? [g.range.scout] : [g.h, ...(view.relief?.cart ? [view.relief.cart] : []),
        ...g.enemies.filter((e) => e.hp > 0 && (!g.range || FrostReach.gap(e, g.h) < 15)),
        ...(g.pet && !g.range?.skiff ? [g.pet] : [])],
      light: 0,
      drag: null,
      ring: view.ring.visible,
      guard: view.guardArc?.visible,
      companion: view.companion?.mark.visible,
      silhouette: !!view.silhouette?.visible,
      pacer: !!view.pacer?.root.visible,
      beacons: view.watches?.lights.map(({ obj, cropped, shown }) => ({ obj, shown: cropped ? shown : obj.visible })),
      hidden: false,
    });
    p.finish = Art.studioSurface(view.scene);
    // A still uses the full contours. Refresh their shadow once on
    // entry and once on return, even on software with a cached atlas.
    if (view.gl?.shadowMap) view.gl.shadowMap.needsUpdate = true;
    if (!g.practice) {
      p.resumeBlink = view.hero?.userData.expression?.holdBlink(view.hero.userData);
      p.portrait = Art.likeness.still(view.hero);
    }
    view.ring.visible = false;
    if (view.guardArc) view.guardArc.visible = false;
    if (view.companion) view.companion.mark.visible = false;
    if (view.silhouette) view.silhouette.visible = false;
    if (view.pacer) view.pacer.root.visible = false;
    reset(view, true);
    // Start exactly on the combat camera if the player was already using
    // it. Orbit about the visible aim point instead of snapping to a face.
    const c = view.chase;
    const q = FrostChase.pose(c, view.focus);
    const eye = view.camera.position;
    const lens = view.camera.getWorldDirection(offset);
    const d = eye.distanceTo(g.range?.scout ? center.set(p.x, p.y, p.z) : center.set(q.tx, q.ty, q.tz));
    center.copy(eye).addScaledVector(lens, d);
    p.x = center.x;
    p.y = center.y;
    p.z = center.z;
    p.radius = d;
    p.yaw = Math.atan2(-lens.x, -lens.z);
    p.pitch = Math.asin(-lens.y);
    $("stillTone").textContent = names[0];
    solo(p, false);
    p.landmark = g.range?.skiff && FrostFishmarket.near(g) ? FrostFishmarket.harbor : FrostLandmarks.nearby(g, FrostReach);
    $("stillPlace").hidden = !g.range;
    options(p);
    $("hud").hidden = true;
    $("stillHud").hidden = false;
    FrostReview.open(view);
    if (p.review?.tape.fallen.size) roster(view);
    $("game").classList.add("framed");
    $("world").style.cursor = "grab";
    view.ctx.clearRect(0, 0, view.w, view.h);
    draw(view);
  }
  function release(view) {
    const p = view.frozen,
      canvas = $("world");
    if (!p?.drag) return;
    if (canvas.hasPointerCapture(p.drag.id)) canvas.releasePointerCapture(p.drag.id);
    p.drag = null;
    canvas.style.cursor = "grab";
  }
  function stop(view) {
    const p = view.frozen;
    if (!p) return;
    release(view);
    FrostReview.close(view);
    p.portrait?.geometry.dispose();
    p.portrait = null;
    p.resumeBlink?.();
    for (const item of view.items?.values() || []) item.userData.shutter?.(false);
    for (const lamp of [p.lamp, p.fill]) {
      lamp.removeFromParent();
      lamp.target.removeFromParent();
      lamp.dispose();
    }
    if (view.gl?.shadowMap) view.gl.shadowMap.needsUpdate = true;
    p.finish();
    for (const { obj, shown } of p.beacons || []) obj.visible = shown;
    view.ring.visible = p.ring;
    if (view.guardArc) view.guardArc.visible = p.guard;
    if (view.companion) view.companion.mark.visible = p.companion;
    if (view.silhouette) view.silhouette.visible = p.silhouette;
    if (view.pacer) view.pacer.root.visible = p.pacer;
    view.frozen = null;
    $("stillHud").hidden = true;
    $("hud").hidden = false;
    $("game").classList.remove("framed");
    $("world").style.cursor = "";
    view.camera.copy(p.pose);
    if (!p.was) FrostPursuit.stop(view);
    view.cameraStep(0);
    view.boardDeck?.mask(view.camera);
    if (view.watches) Art.watchlights.mask(view);
  }
  // Crop a pendant only while the photographer orbits directly into it.
  // Its ground seal, the live tether and the simulation stay untouched.
  function beacons(view, p, cam, x, y, z) {
    if (!p.beacons) return;
    const eye = cam.position;
    const axis = center.set(x, y, z).sub(eye);
    const span = axis.length();
    axis.normalize();
    for (const { obj, shown } of p.beacons) {
      offset.copy(obj.position);
      offset.y -= 0.61;
      offset.sub(eye);
      const depth = offset.dot(axis);
      const reach = Math.max(1.233 - depth * 0.127, 0.841 + (p.r * depth) / Math.max(span, 0.01));
      const hide =
        depth > -0.62 && depth < span + 0.112 && offset.addScaledVector(axis, -depth).lengthSq() < reach ** 2;
      obj.visible = shown && !hide;
    }
  }
  // The player can orbit the lens directly inside another combatant.
  // Keep their chosen angle and zoom. A near-plane crossing must cover
  // both the centre and part of the frame, not just the edge of a blade.
  function foreground(p, cam, unit, actor) {
    const mesh = actor.userData.hitSurface?.draw;
    if (!actor.visible || !mesh?.visible || unit === p.all[p.index] || unit === p.review?.focus?.hit?.subject)
      return false;
    const { bounds, ray, uv, inv, eye } = p.foreground;
    mesh.updateWorldMatrix(true, false);
    eye.copy(cam.position).applyMatrix4(inv.copy(mesh.matrixWorld).invert());
    ray.far = cam.near * 3.5;
    const reach = ray.far * inv.getMaxScaleOnAxis();
    const geom = mesh.geometry;
    if (geom.boundingSphere?.distanceToPoint(eye) > reach) return false;
    // One box per frozen pose. Scrubbing a recording updates the real
    // position buffer, even when the combat clock itself stays paused.
    const pos = geom.attributes.position;
    let b = bounds.get(pos);
    if (!b) bounds.set(pos, (b = { box: new T.Box3(), version: -1 }));
    if (b.version !== pos.version) {
      b.box.setFromBufferAttribute(pos);
      b.version = pos.version;
    }
    if (b.box.distanceToPoint(eye) > reach) return false;
    const touches = (angle) => {
      ray.setFromCamera(uv.set(angle, angle * 0.54), cam);
      return ray.intersectObject(mesh, false).length > 0;
    };
    return touches(0) && (touches(0.265) || touches(-0.265));
  }
  // Preserve hand-set framing when briefly looking at one combatant.
  // A different subject or rehearsal frame owns a different composition.
  function solo(p, active) {
    p.solo = active;
    $("stillSolo").setAttribute("aria-pressed", String(active));
  }
  // Tab and V follow the actors visible at this point on the timeline.
  // Retired enemies are selectable only in their own frames, even if an
  // adjacent frame has another fighter in exactly the same spot.
  function roster(view) {
    const p = view.frozen;
    const r = p.review;
    const selected = p.all[p.index], target = r.focus?.hit.subject;
    const live = (p.present ??= p.all);
    const extra = r.tape.enemies
      .filter(([, actor]) => r.tape.fallen.has(actor) && actor.visible)
      .map(([e]) => e);
    p.all = extra.length ? live.concat(extra) : live;
    p.index = p.all.indexOf(selected);
    if (p.index >= 0 && (!target || p.all.includes(target))) return;
    // The body just left the scene. Never lock a solo camera to an
    // invisible actor, or leave the close-up heading on a vacant patch.
    if (p.index < 0) p.index = 0;
    solo(p, false);
    p.beforeSolo = null;
    FrostReview.act(view, "reset");
    reset(view);
  }
  function isolate(view) {
    const p = view.frozen;
    if (p.solo) {
      const prior = p.beforeSolo;
      solo(p, false);
      p.beforeSolo = null;
      if (prior && prior.subject === p.all[p.index] && prior.clip === p.review?.index && p.all.includes(prior.origin)) {
        Object.assign(p, prior.pose);
        p.index = p.all.indexOf(prior.origin);
        if (prior.focus) {
          p.review.focus = prior.focus;
          $("reviewFocus").setAttribute("aria-pressed", "true");
          $("stillTitle").textContent = prior.title;
        }
      } else reset(view);
      return;
    }
    FrostReview.pause(view);
    const { x, y, z, yaw, pitch, roll, radius, panX, panY, r } = p;
    const origin = p.all[p.index], focus = p.review?.focus;
    const aimed = p.all.indexOf(focus?.hit.subject);
    if (aimed >= 0) p.index = aimed;
    p.beforeSolo = {
      subject: p.all[p.index],
      origin,
      focus,
      title: $("stillTitle").textContent,
      clip: p.review?.index,
      pose: { x, y, z, yaw, pitch, roll, radius, panX, panY, r },
    };
    FrostReview.act(view, "reset");
    solo(p, true);
    reset(view);
  }
  function isolateFrame(view, p, hide) {
    const subject = p.all[p.index];
    if (subject !== view.game.h) {
      hide(view.hero);
      hide(view.rangeHart);
      hide(view.breath);
      hide(view.rangeSkiff);
    }
    if (view.game.range) {
      hide(view.rangeFauna);
      hide(view.rangeMule);
      hide(view.rangeCart);
      hide(view.rangeSpoor);
      hide(view.rangeKites);
    }
    if (subject !== view.game.pet) hide(view.companion?.body);
    hide(view.companion?.guard);
    for (const [unit, actor] of p.review?.tape.enemies ?? view.units) if (unit !== subject) hide(actor);
    for (const model of view.items.values()) hide(model);
    const falling = p.review?.tape.fallen.size ? FrostRewind.enemy(view, subject) : null;
    for (const effect of view.fx) if (effect.o !== falling) hide(effect.o);
    for (const model of view.barrage.values()) hide(model);
    if (subject === view.relief?.cart) hide(view.monuments);
    else hide(view.relief?.root);
    hide(p.review?.group);
    hide(view.monuments?.userData.hunter);
  }

  // The screen and the full-resolution PNG use separate render calls.
  // Clip the whole rig (including its own ice shell) only for the draw.
  function render(view) {
    const p = view.frozen,
      cam = view.camera;
    const crop = (p.foreground ??= {
      hidden: new Set(),
      bounds: new WeakMap(),
      ray: new T.Raycaster(),
      uv: new T.Vector2(),
      inv: new T.Matrix4(),
      eye: new T.Vector3(),
    });
    const next = new Set();
    const hide = (object) => {
      if (!object?.visible) return;
      next.add(object);
      object.visible = false;
    };
    // A live portrait is fitted to this instant, not to the recorded neck.
    const face = p.review?.active ? null : p.portrait, live = face?.draw.geometry;
    try {
      view.waylight?.portrait?.(cam, p, hide);
      hide(view.relief?.route);
      if (p.review?.active) hide(view.breath);
      if (p.outlook) scenicFrame(view, p, hide);
      else if (p.solo) isolateFrame(view, p, hide);
      else
        for (const [unit, actor] of p.review?.tape.enemies ?? view.units)
          if (foreground(p, cam, unit, actor)) hide(actor);
      if (
        view.gl?.shadowMap &&
        (next.size !== crop.hidden.size || [...next].some((actor) => !crop.hidden.has(actor)))
      )
        view.gl.shadowMap.needsUpdate = true;
      crop.hidden = next;
      if (face) face.draw.geometry = face.geometry;
      Art.lighting.render(view, view.scene, cam);
    } finally {
      if (face) face.draw.geometry = live;
      for (const actor of next) actor.visible = true;
    }
  }
  function draw(view) {
    const p = view.frozen;
    if (!p.dirty) return;
    p.dirty = false;
    const cam = view.camera,
      s = Math.sin(p.yaw),
      c = Math.cos(p.yaw);
    const x = p.x + c * p.panX,
      y = p.y + p.panY,
      z = p.z - s * p.panX,
      r = p.radius * Math.cos(p.pitch);
    const height = Math.max(0.156, y + p.radius * Math.sin(p.pitch));
    cam.position.set(x + r * s, height, z + r * c);
    if (view.roadSurface) FrostRidgeline.clear(view.roadSurface,cam.position,x,y,z);
    cam.lookAt(x, y, z);
    cam.rotateZ(p.roll);
    cam.fov = p.fov ?? p.pose.fov;
    cam.aspect = view.w / view.h;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    const l = p.lamp,
      b = p.fill;
    l.position.set(x + 4 * s + 4 * c, y + 3.749, z + 4 * c - 4 * s);
    b.position.set(x - 2 * s - 4 * c, y + 2.26, z - 2 * c + 4 * s);
    l.target.position.set(x, y, z);
    b.target.position.set(x, y, z);
    l.color.set(p.light === 1 ? 0xffd6a6 : 0xa0d9ff);
    b.color.set(p.light === 1 ? 0xa7e1ff : 0xe4aaff);
    l.intensity = p.light ? 1.983 : 0;
    b.intensity = p.light ? 1.257 : 0;
    view.chase.trim.update({ x, z }, cam.position, view.roadSurface ? y : undefined);
    view.raidCity?.mask(cam,p.all[p.index]||view.game.h,[],view.game.raid.door);
    view.vigilCity?.mask(cam, view.game.h, view.game.enemies, p.all[p.index]);
    view.boardDeck?.mask(cam, p.all[p.index]);
    beacons(view, p, cam, x, y, z);
    // Refresh the heightfield's foreground masks and landmark frustum
    // after orbiting. The world clock stays stopped, including water.
    if (view.rangeGround && view.game.range) {
      Art.highlands.step(view, view.rangeGround, 0);
      Art.soundfront.step(view, view.rangeFront, 0);
      Art.waystones.step(view, view.rangeSites, 0);
      if (view.rangeFauna) Art.wildlife.step(view, view.rangeFauna, 0);
      if (view.rangeMule) Art.packMule.step(view, view.rangeMule, 0);
      if (view.rangeKites && view.game.range.scout) Art.kite.step(view, view.rangeKites, 0);
    }
    if (view.game.wreck || view.game.gale) for (const o of view.units.values()) o.userData.occlude?.(view.game.h, 0);
    render(view);
  }
  function press(view, e) {
    const p = view.frozen;
    if (p.drag) return;
    e.preventDefault();
    p.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey };
    $("world").setPointerCapture(e.pointerId);
    $("world").style.cursor = p.drag.pan ? "move" : "grabbing";
  }
  function drag(view, e) {
    const p = view.frozen,
      d = p.drag;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y;
    d.x = e.clientX;
    d.y = e.clientY;
    if (p.outlook && (dx || dy)) p.outlook.adjusted = true;
    if (d.pan) {
      const speed = p.radius / Math.max(view.h, 300);
      p.panX = clamp(p.panX - dx * speed, -p.r * 5, p.r * 5);
      p.panY = clamp(p.panY + dy * speed, -p.y + 0.243, 5.54 * p.r);
    } else {
      p.yaw = FrostChase.wrap(p.yaw - 0.005 * dx);
      p.pitch = clamp(p.pitch + dy * 0.0041, -0.34, 1.431);
    }
    p.dirty = true;
  }
  function zoom(view, d) {
    const p = view.frozen;
    if (p.outlook) p.outlook.adjusted = true;
    p.radius = clamp(p.radius * Math.pow(1.143, d), 1.14, Math.max(14, p.r * 7.3));
    p.dirty = true;
  }
  const commands = {
    Space: "play",
    ArrowLeft: "previous",
    ArrowRight: "next",
    ArrowUp: "lastHit",
    ArrowDown: "nextHit",
    Home: "first",
    End: "latest",
    KeyG: "slower",
    KeyC: "focus",
    KeyY: "course",
    KeyR: "reset",
    KeyL: "lighting",
    KeyV: "solo",
    KeyB: "landscape",
    KeyH: "hide",
    Tab: "subject",
    Escape: "exit",
    F3: "exit",
    KeyF: "save",
    Equal: "in",
    Minus: "out",
  };
  function act(view, cmd) {
    const p = view.frozen;
    const witness = p.review?.tape.keeper;
    const course = witness && (cmd === "course" || /^beat\d+$/.test(cmd));
    if (witness && ["landscape","focus","reset","subject","solo","latest"].includes(cmd)) FrostWitness.end(view);
    if (cmd === "landscape") {
      if (witness && !p.outlook) {
        FrostReview.pause(view);
        FrostReview.act(view, "latest");
      }
      return landscape(view);
    }
    if (p.outlook) {
      if (cmd === "reset") return landscape(view, true);
      if (cmd === "solo") {
        p.outlook.company = !p.outlook.company;
        if (p.outlook.mark && !p.outlook.adjusted) Object.assign(p, frameLandscape(view));
        $("stillTitle").textContent = caption(view.game,p).subject;
        options(p);
        p.dirty = true;
        return;
      }
      if (cmd === "subject" || cmd === "focus" || course) landscape(view);
      else if (witness && ["play", "previous", "next", "first", "latest", "lastHit", "nextHit", "slower"].includes(cmd))
        return;
    }
    if ((cmd === "focus" || course) && p.review && p.solo) {
      solo(p, false);
      p.beforeSolo = null;
      p.dirty = true;
    }
    if (FrostReview.act(view, cmd)) return;
    if (cmd === "hide") {
      $("stillHud").hidden = p.hidden = !p.hidden;
      for (const item of view.items?.values() || []) item.userData.shutter?.(p.hidden);
    } else if (cmd === "solo") {
      isolate(view);
    } else if (cmd === "lighting") {
      p.light = (p.light + 1) % 3;
      $("stillTone").textContent = names[p.light];
    } else if (cmd === "subject") {
      p.index = (p.index + 1) % p.all.length;
      reset(view);
    } else if (cmd === "reset") reset(view);
    else if (cmd === "in" || cmd === "out") zoom(view, cmd === "in" ? -1 : 1);
    p.dirty = true;
  }
  return { start, stop, draw, render, act, roster, site, name, caption, press, release, drag, zoom, commands };
})();
