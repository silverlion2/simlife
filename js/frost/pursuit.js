"use strict";
// Optional perspective battle camera. It replaces projection only. No
// second simulation, actor copies, saved camera targets or hidden rewards.
const FrostPursuit = (() => {
  const { T, Form, tau } = Art,
    C = FrostChase;
  const moods = [2, 0, 2, 1, 2, 0, 2, 2];
  const skies = [
    [0x071321, 0x194849, 0x94cc9e, 0xd2d481, 0x102f3b, 0x629e88, 0x092126, 0x79b7ab, 0x2d574e],
    [0x130c1b, 0x7b2a22, 0xff8c42, 0xff5318, 0x351529, 0xbd4c29, 0x211522, 0x784433, 0x722820],
    [0x030821, 0x2c4481, 0xb7deea, 0x83eaff, 0x24294c, 0x746ac2, 0x223857, 0xc2eeff, 0x556a95],
    [0x0c2141, 0x285583, 0xf3a576, 0xffbe8f, 0x23374f, 0xbcb8ad, 0x14243e, 0x84a6cc, 0x264365],
    [0x040418, 0x281539, 0x7d547a, 0xd598ff, 0x180c23, 0x633a78, 0x171125, 0x865d96, 0x241830],
    [0x0d1b2a, 0x505777, 0xe98f58, 0xffc368, 0x27283a, 0xb37257, 0x272038, 0x82abb8, 0x775959],
    [0x061220, 0x133b59, 0x46809b, 0xc1ede3, 0x182945, 0x44647a, 0x08293c, 0x87bdbe, 0x244458],
    Art.aurora.sky,
  ];
  const near = new T.Vector3(),
    v = new T.Vector3();
  // The bridge baskets are baked into the rail, but their sparks, smoke
  // and halos move independently. Sample the same tapered cut as the
  // district shader at each basket's hearth, before the wind moves it.
  function hearth(f) {
    if (f < 0.524) return 0;
    if (f >= 1.07) return 1;
    v.addScaledVector(near, -Math.min(1, f));
    v.y *= 0.72;
    const { smoothstep } = T.MathUtils;
    const rim = 0.82 + 1.06 * smoothstep(f, 0.03, 0.81) + 0.632 + 1.312 * (1 - smoothstep(f, 0.52, 1));
    return smoothstep(v.length(), rim - 0.26, rim + 0.31);
  }
  // A tapered volume around the line of sight reveals the fighter through
  // masonry, tree crowns and bridge chains. The cut is applied to local
  // copies of the scenery materials only. The ground always stays solid.
  function cutaway(view) {
    const center = new T.Vector3(),
      materials = new Map(),
      meshes = [],
      lights = [];
    const visit = (o) => {
      if (o.isSprite) {
        lights.push([o, o.visible]);
        return;
      }
      if (o.userData.solidGround || o.userData.ownShutter) return;
      const src = o.material;
      if (!src || !o.isMesh || src.isShaderMaterial || Array.isArray(src)) return;
      let copy = materials.get(src);
      if (!copy) {
        copy = src.clone();
        if (src.defines) copy.defines = { ...src.defines };
        if (copy.defines?.CACHED) copy.defines.CACHED = 0;
        const canals = !!view.game.delve;
        copy.customProgramCacheKey = () => (canals ? "canal-cut:" : "follow-cut:") + src.customProgramCacheKey();
        copy.onBeforeCompile = (shader, renderer) => {
          src.onBeforeCompile(shader, renderer);
          shader.uniforms.knight = { value: center };
          shader.uniforms.district = { value: view.game.raid || view.game.gale || view.game.abbey || view.game.prism || view.game.boarding || view.game.vigil || view.game.delve || view.game.caravan || view.game.trail ? 1 : 0 };
          shader.vertexShader =
            "varying vec3 vArchway;\n" +
            shader.vertexShader.replace(
              "#include <project_vertex>",
              "#include <project_vertex>\nvArchway=(modelMatrix*vec4(transformed,1.0)).xyz;",
            );
          shader.fragmentShader =
            "varying vec3 vArchway; uniform vec3 knight; uniform float district;\n" +
            shader.fragmentShader.replace(
              "#include <clipping_planes_fragment>",
              `
                  #include <clipping_planes_fragment>
                  if(vArchway.y>.175){
                     vec3 boom=knight-cameraPosition;
                     vec3 sight=vArchway-cameraPosition;
                     float f=dot(sight,boom)/max(.0001,dot(boom,boom));
                     if(f<1.07){
                        vec3 q=sight-clamp(f,.0,1.)*boom;
                        q.y*=.72;
                        float rim=mix(.82,1.88,smoothstep(.03,.81,f));
                        if(district>.5){
                           // A room arch can be just in front of the lens.
                           // Clear the full near plane and both shoulders.
                           if(f<.524)discard;
                           rim+=.632+1.312*(1.-smoothstep(.52,1.,f));
                        }
                        float coverage=smoothstep(rim-.26,rim+.31,length(q));
                        float pick=fract(dot(gl_FragCoord.xy,vec2(.754877666,.569840296)));
                        if(coverage<pick) discard;
                     }
                  }`,
            );
          if (canals && src.fog) {
            shader.fragmentShader = Art.canals.haar + shader.fragmentShader.replace(
              "#include <fog_fragment>",
              `
                #include <fog_fragment>
                #ifdef USE_FOG
                  gl_FragColor.rgb = tidalMist(gl_FragColor.rgb,vArchway,vFogDepth);
                #endif
              `,
            );
          }
        };
        materials.set(src, copy);
      }
      meshes.push([o, src]);
      o.material = copy;
    };
    view.landscape.traverse(visit);
    view.monuments?.traverse(visit);
    // Timber is a separate moving assembly. It shares the ground's
    // aerial perspective even when drawn after the scenery cache.
    if (view.game.delve) view.freight?.traverse((o) => {
      if (o.material && !o.material.transparent) visit(o);
    });
    return {
      update(h, eye, height = 1.186) {
        center.set(h.x, height, h.z);
        near.subVectors(center, eye);
        const length = Math.max(0.001, near.lengthSq());
        for (const [o, orig] of lights) {
          if (!orig) continue;
          o.getWorldPosition(v).sub(eye);
          const f = v.dot(near) / length;
          if (o.userData.pierLight) {
            const weight = hearth(f);
            o.userData.pierLight(weight);
            o.visible = weight > 0;
          } else o.visible = f > 1.05 || v.addScaledVector(near, -f).lengthSq() > 3.85;
        }
      },
      restore() {
        for (const [o, src] of meshes) o.material = src;
        for (const [o, shown] of lights) {
          o.userData.pierLight?.(1);
          o.visible = shown;
        }
        for (const m of materials.values()) m.dispose();
      },
    };
  }
  function eclipse(g, sky) {
    if (g.zone !== 4) return;
    const boss = g.enemies.find(e => e.intent?.shape === "eclipse");
    const shock = !boss && g.danger.find(p => p.r===3.78 && p.x===0 && p.z===0);
    const q = boss ? 1-boss.intent.t/boss.intent.max : shock ? shock.t/shock.max : 0;
    const x = Math.max(0,Math.min(1,q));
    sky.userData.air.coverage.value = x*x*(3-2*x);
  }
  function backdrop(g) {
    if (g.range) return Art.highlands.backdrop(g);
    if (g.trail) return Art.ruins.backdrop(g);
    if(g.raid){
      const sky=Art.fjord([0x060b1c,0x213247,0x87554b,0xaf5331,0x141827,0x88463a,0x111a29,0x607985,0x2f3b4c]);
      sky.userData.advance(0,2);
      return sky;
    }
    if(g.gale)return Art.headland.backdrop(g);
    if(g.abbey)return Art.abbeyShore.backdrop(g);
    if(g.prism)return Art.mirrorCourt.backdrop(g);
    if (g.boarding) return Art.prizeDeck.backdrop(g);
    if (g.vigil) return Art.vigilCity.backdrop(g);
    const zone = g.zone,
      wet = zone === 0 && Art.vespers.arena(g),
      sky = Art.fjord(wet ? Art.woodline.overcast : skies[zone], false, zone === 4);
    if (g.delve) return Art.canals.sound(sky);
    if (g.finale || g.caravan) return sky;
    const f = new Form(),
      rnd = Art.random(316 + zone);
    const radius = 21;
    // Distant cliff edges and a second ring of silhouetted landmarks take
    // over when the player looks past the low rim of the original arena.
    const ink = [0x143433, 0x271517, 0x274261, 0x203046, 0x231830][zone];
    if (zone !== 3 && !g.siege && !g.wreck) {
      f.rod(ink, 0, -6.16, 0, 197, 1.31, 197);
      for (let i = 0; i < 48; i++) {
        const y = -4.42 + rnd() * 1.43,
          dist = radius + 5 + rnd() * 13,
          a = (tau * i) / 48;
        const x = dist * Math.sin(a),
          z = dist * Math.cos(a);
        f.rock(ink, x, y, z, 7.6 + rnd() * 8, 4 + rnd() * 7, 7.2 + rnd() * 7, 0.31 * rnd(), a, 0.41 * rnd());
      }
      if (zone === 1 || zone === 2 || zone === 4) sky.add(Art.citadel.create(sky, zone, radius));
    }
    if (zone === 0) Art.woodline.plant(f, radius);
    if (wet) sky.add(Art.woodline.mist(sky, radius));
    const far = f.bake();
    far.traverse((o) => {
      o.castShadow = o.receiveShadow = false;
    });
    sky.add(far);
    sky.userData.advance(0, moods[zone]);
    eclipse(g,sky);
    return sky;
  }
  function save(view) {
    try {
      localStorage.setItem(view.chaseKey, JSON.stringify(view.lens3));
    } catch {}
  }
  function start(view, remember = false) {
    const g = view.game;
    if (view.chase || g.town || view.stroll || view.build) return;
    const sky = view.rangeSky ?? backdrop(g);
    sky.visible = true;
    const cam = new T.PerspectiveCamera(49.5, view.w / view.h, 0.093, sky.userData.reach || 184);
    const c = (view.chase = {
      ...C.state(),
      ortho: view.camera,
      sky,
      trim: g.range ? {update(){},restore(){}} : cutaway(view),
      clipped: view.software && !g.range ? Art.depthPass.create(view.landscape, view, !!(g.raid||g.gale||g.abbey||g.prism||g.boarding||g.vigil||g.delve||g.caravan||g.trail), sky) : null,
      pixel: view.gl.getPixelRatio(),
    });
    view.camera = cam;
    view.scene.add(sky);
    view.landscape.visible = true;
    view.scene.background = view.scene.fog.color;
    if (view.backdrop) view.backdrop.hidden = true;
    view.shimmer = null;
    if (view.software) view.gl.setPixelRatio(Math.min(c.pixel, Math.sqrt(1.17e6 / (view.w * view.h))));
    view.gl.shadowMap.needsUpdate = true;
    if (remember) {
      view.lens3.enabled = true;
      save(view);
    }
    step(view, 0, remember);
    if (g.trail) view.monuments?.userData.flueView?.(cam.position);
  }
  function release(view) {
    const c = view?.chase;
    if (!c?.drag) return;
    const canvas = view.gl.domElement;
    if (canvas.hasPointerCapture(c.drag.id)) canvas.releasePointerCapture(c.drag.id);
    canvas.style.cursor = "";
    c.drag = null;
  }
  function stop(view, remember = false) {
    const c = view.chase;
    if (!c) return;
    release(view);
    c.clipped?.dispose();
    view.paving?.dispose();
    c.trim.restore();
    if (c.sky === view.rangeSky) c.sky.visible = false;
    else Art.release(c.sky);
    view.camera = c.ortho;
    view.chase = null;
    if (view.game.trail) view.monuments?.userData.flueView?.(null);
    if (view.backdrop) view.backdrop.hidden = !!view.game.range;
    if (view.software) view.gl.setPixelRatio(c.pixel);
    if (remember) {
      view.lens3.enabled = false;
      save(view);
      view.cameraStep(1);
    }
  }
  function step(view, dt, opening = false) {
    const c = view.chase,
      g = view.game,
      h = g.h,
      cam = view.camera;
    // Only a standard mainland encounter owns an arena profile. Raids
    // reuse a zone number but keep their own streets and camera framing.
    const court = !c.free && !c.drag && !!g.arena && !g.leg && !g.moot;
    const mark = c.lastBlow;
    let after = null;
    if (mark) {
      const age = view.t - mark.time;
      // A falling guard stays in the scene while the next wave enters.
      // Hand the lens back to the live threat before the fall finishes.
      const hold = court && g.wave === 3 ? 0.06 : court && g.wave === 2 ? 0.15 : 0.591;
      if (c.drag || g.h.walk || g.h.dash > 0 || g.sight?.hp > 0 || g.lock?.hp > 0 || age > hold)
        c.lastBlow = null;
      else {
        const slide = Math.min(1, age * 4.827);
        const r = mark.distance * slide * (2 - slide);
        after = {
          x: mark.x + Math.sin(mark.angle) * r,
          z: mark.z + Math.cos(mark.angle) * r,
          kind: 0,
          retreat: slide * Math.min(1, (0.61 - age) * 5.267),
        };
      }
    }
    if (c.lord) {
      const age = view.t - c.lord.time;
      if (c.drag || c.free || h.walk || h.dash > 0 || g.result !== "victory" || age > 1.28) {
        c.lord = null;
      } else {
        after = {
          x: c.lord.x, z: c.lord.z, kind: 2,
          retreat: Math.min(1, Math.max(0, age - 0.325) * 3.2) * 0.49,
        };
      }
    }
    C.track(g, c, dt, view.lens3.zoom, after, court ? view : null);
    // F2 on a stationary skiff at the fish market opens towards the
    // port. Never turn the actual boat or steer a moving or free lens.
    if (opening && !c.free && !c.drag && g.range?.skiff?.pace === 0 &&
      !g.range.skiff.goal && !g.move?.x && !g.move?.z && FrostFishmarket.near(g)) {
      const yaw = Art.soundfront.lens(h, view.w / view.h).yaw;
      c.azimuth = C.wrap(c.azimuth + yaw - c.yaw);
      c.yaw = yaw;
    }
    // The camera boom rotates smoothly. Translating the player immediately
    // keeps the dodge and hit stop crisp even near an arena boundary.
    view.focus.x = h.x;
    view.focus.z = h.z;
    const n = view.frozen ? view.focus : FrostFX.contact.camera(view, dt);
    const p = C.pose(c, n);
    if (g.range?.skiff) Art.soundfront.focus(view, p, dt);
    const ratio = view.w / view.h,
      fov = Math.max(49.5, Math.min(71, 65 / ratio));
    if(g.range?.ride.vision){
      const weight=g.range.ride.vision;
      p.x+=((p.x-h.x)*.46+Math.cos(c.yaw)*1.43)*weight;
      p.z+=((p.z-h.z)*.46-Math.sin(c.yaw)*1.43)*weight;
      p.y+=weight*1.43;
      p.ty+=weight*.24;
    }
    if (g.boarding) Art.boarding.follow(g, c, p, view.w, view.h, fov, dt);
    cam.position.set(p.x, p.y, p.z);
    if (view.roadSurface) FrostRidgeline.clear(view.roadSurface,cam.position,h.x,1.186,h.z);
    cam.lookAt(p.tx, p.ty, p.tz);
    if (cam.fov !== fov || cam.aspect !== ratio) {
      cam.aspect = ratio;
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
    const fog = view.scene.fog;
    fog.near = g.raid || g.gale || g.abbey || g.prism || g.boarding || g.vigil ? 13 : g.siege || g.wreck || g.finale ? 13.74 : g.zone === 4 ? 13.64 : 9.82;
    fog.far = g.delve ? 72 : g.raid || g.gale || g.abbey || g.prism || g.boarding || g.vigil ? 62 : g.caravan?51:g.trail ? 64 : g.siege || g.wreck || g.finale ? 48.39 : g.zone === 4 ? 57 : 39.85;
    // The canals have a fixed coastline beyond the outermost houses.
    // Only follow the rider on the horizontal plane. The painted strait
    // lies below the live waves, 2.47 m down from a boarding deck.
    if (g.range || g.raid || g.gale || g.abbey || g.prism || g.boarding || g.caravan || g.vigil) c.sky.position.set(h.x, c.sky.position.y, h.z);
    const still = (g.raid || g.gale || g.abbey || g.prism || (g.zone === 0 && Art.vespers.arena(g))) && view.feedback === 0;
    c.sky.userData.advance(still ? 0 : view.t, g.raid?2:g.prism?.level===1?0:g.boarding ? moods[7] : moods[g.zone]);
    eclipse(g,c.sky);
    c.trim.update(h, cam.position);
    // The optional markers are drawn in the view's labels pass.
  }
  function zoom(view, d) {
    view.lens3.zoom = Frost.clamp(view.lens3.zoom - d * 0.084, 0.62, 1.55);
    save(view);
  }
  function press(view, e) {
    const c = view.chase;
    if (!c || e.button !== 1) return false;
    e.preventDefault();
    c.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    const canvas = view.gl.domElement;
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = "grabbing";
    return true;
  }
  function drag(view, e) {
    const c = view.chase;
    if (!c?.drag || c.drag.id !== e.pointerId) return false;
    const old = c.drag;
    C.orbit(c, e.clientX - old.x, e.clientY - old.y);
    old.x = e.clientX;
    old.y = e.clientY;
    return true;
  }
  function pick(view, x, y) {
    const ray = view.cast.ray;
    // Above the horizon, map the cursor to the end of its horizontal
    // sightline. Avoid sending huge or non-finite points to the world.
    const hit = ray.intersectPlane(view.floor, v);
    const h = view.game.h;
    if (hit && Math.hypot(hit.x - h.x, hit.z - h.z) <= 46) return { x: hit.x, z: hit.z };
    const dir = ray.direction,
      span = 42 / Math.max(0.0001, Math.hypot(dir.x, dir.z));
    return { x: ray.origin.x + dir.x * span, z: ray.origin.z + dir.z * span };
  }
  function visible(view, p, y = 1) {
    v.set(p.x, y, p.z).applyMatrix4(view.camera.matrixWorldInverse);
    return v.z < -0.12;
  }
  function unit(view, p) {
    if (!view.chase) return view.h / (view.camera.top * 2);
    const rise = view.game.range ? Art.hills.offset(view,p) : 0;
    v.set(p.x, 1.02+rise, p.z).applyMatrix4(view.camera.matrixWorldInverse);
    return (view.h * view.camera.projectionMatrix.elements[5]) / (2 * Math.max(2, -v.z));
  }
  // Clear an eye line for the actual helmet, including the lean after
  // impact. The recorded joint already includes the size of its wearer.
  // Use the same CSS pixels as the damage numbers at every screen scale.
  function visors(view) {
    const drawn = [];
    const { w, h, camera } = view;
    const focal = h * camera.projectionMatrix.elements[5] * 0.5;
    const foes = view.game.enemies;
    // Keep the wearer's visor last so existing per-opponent queries can
    // still read the first projected helmet for an isolated opponent.
    for (let i = 0; i <= foes.length; i++) {
      if (i < foes.length && foes[i].hp <= 0) continue;
      const actor = i === foes.length ? view.hero : view.units.get(foes[i]);
      const head = actor?.visible && Art.foeTailor.visor(actor);
      if (!head) continue;
      const m = head.matrixWorld;
      v.set(0, 0.074, 0.173).applyMatrix4(m);
      if (view.game.range) v.y += Art.hills.offset(view,actor.position);
      v.applyMatrix4(camera.matrixWorldInverse);
      if (v.z >= -0.35) continue;
      const a = m.elements;
      const scale = Math.hypot(a[0], a[1], a[2]);
      const depth = camera.isOrthographicCamera ? 1 : -v.z;
      const r = Math.min(h * 0.124, (0.314 * scale * focal) / depth);
      if (r < 4) continue;
      v.applyMatrix4(camera.projectionMatrix);
      const x = (1 + v.x) * w * 0.5;
      const y = (1 - v.y) * h * 0.5;
      if (x < -r || x > w + r || y < -r || y > h + r) continue;
      drawn.push({ x, y: y + r, w: r + 6, size: 2 * r, visor: true });
    }
    return drawn;
  }
  function pointers(view) {
    const c = view.chase,
      g = view.game,
      ctx = view.ctx;
    if (g.result) return;
    const cap = new Set();
    for (const e of g.enemies) {
      if (e.hp <= 0 || e.shield) continue;
      if (g.range && g.sight!==e && g.lock!==e && !FrostOutlands.active(e)) continue;
      const p = view.project(e, e.kind === 2 ? 2 : 1.4);
      if (p[0] > 20 && p[0] < view.w - 20 && p[1] > 24 && p[1] < view.h - 78) continue;
      const a = C.indicator(c, g.h, e),
        threat = e.wind || e.intent || e.hunt || (e.boarder != null && FrostBoarding.running(FrostBoarding.read(e)));
      const slot = Math.round(a * 6);
      if (cap.has(slot) && !threat) continue;
      cap.add(slot);
      const x = view.w * (0.5 + 0.378 * Math.sin(a)),
        y = view.h * (0.477 - 0.282 * Math.cos(a));
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.lineWidth = 1.67;
      ctx.strokeStyle = "#240d0e";
      ctx.fillStyle = threat ? "#ff4b36" : e.kind === 2 ? "#ffb556" : "#ffb9a1ca";
      const s = threat ? 1.24 : 0.84;
      ctx.scale(s, s);
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(9, 7);
      ctx.lineTo(0, 3);
      ctx.lineTo(-9, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (threat) {
        ctx.beginPath();
        ctx.moveTo(-8, 12);
        ctx.lineTo(0, 8);
        ctx.lineTo(8, 12);
        ctx.strokeStyle = "#ff6732";
        ctx.lineWidth = 2.64;
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  return { start, stop, step, press, drag, release, pick, visible, unit, visors, zoom, pointers };
})();
