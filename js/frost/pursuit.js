"use strict";
// Optional perspective battle camera. It replaces projection only. No
// second simulation, actor copies, saved camera targets or hidden rewards.
const FrostPursuit = (() => {
  const { T, Form, pi, tau, lit } = Art,
    C = FrostChase;
  const moods = [2, 0, 2, 1, 2, 0, 2];
  const skies = [
    [0x071321, 0x194849, 0x94cc9e, 0xd2d481, 0x102f3b, 0x629e88, 0x092126, 0x79b7ab, 0x2d574e],
    [0x130c1b, 0x7b2a22, 0xff8c42, 0xff5318, 0x351529, 0xbd4c29, 0x211522, 0x784433, 0x722820],
    [0x030821, 0x2c4481, 0xb7deea, 0x83eaff, 0x24294c, 0x746ac2, 0x223857, 0xc2eeff, 0x556a95],
    [0x0c2141, 0x285583, 0xf3a576, 0xffbe8f, 0x23374f, 0xbcb8ad, 0x14243e, 0x84a6cc, 0x264365],
    [0x040418, 0x281539, 0x7d547a, 0xd598ff, 0x180c23, 0x633a78, 0x171125, 0x865d96, 0x241830],
    [0x0d1b2a, 0x505777, 0xe98f58, 0xffc368, 0x27283a, 0xb37257, 0x272038, 0x82abb8, 0x775959],
    [0x061220, 0x133b59, 0x46809b, 0xc1ede3, 0x182945, 0x44647a, 0x08293c, 0x87bdbe, 0x244458],
  ];
  const near = new T.Vector3(),
    v = new T.Vector3();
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
      const src = o.material;
      if (!src || !o.isMesh || src.isShaderMaterial || Array.isArray(src)) return;
      let copy = materials.get(src);
      if (!copy) {
        copy = src.clone();
        if (src.defines) copy.defines = { ...src.defines };
        if (copy.defines?.CACHED) copy.defines.CACHED = 0;
        copy.customProgramCacheKey = () => "follow-cut:" + src.customProgramCacheKey();
        copy.onBeforeCompile = (shader, renderer) => {
          src.onBeforeCompile(shader, renderer);
          shader.uniforms.knight = { value: center };
          shader.uniforms.district = { value: view.game.delve ? 1 : 0 };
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
        };
        materials.set(src, copy);
      }
      meshes.push([o, src]);
      o.material = copy;
    };
    view.landscape.traverse(visit);
    view.monuments?.traverse(visit);
    return {
      update(h, eye) {
        center.set(h.x, 1.186, h.z);
        near.subVectors(center, eye);
        const length = Math.max(0.001, near.lengthSq());
        for (const [o, orig] of lights) {
          if (!orig) continue;
          o.getWorldPosition(v).sub(eye);
          const f = v.dot(near) / length;
          o.visible = f > 1.05 || v.addScaledVector(near, -f).lengthSq() > 3.85;
        }
      },
      restore() {
        for (const [o, src] of meshes) o.material = src;
        for (const [o, shown] of lights) o.visible = shown;
        for (const m of materials.values()) m.dispose();
      },
    };
  }
  function backdrop(g) {
    const zone = g.zone,
      sky = Art.fjord(skies[zone]);
    if (g.delve) return sky;
    const f = new Form(),
      rnd = Art.random(316 + zone);
    const radius = g.trail ? 34 : 21;
    // Distant cliff edges and a second ring of silhouetted landmarks take
    // over when the player looks past the low rim of the original arena.
    const ink = [0x143433, 0x271517, 0x274261, 0x203046, 0x231830][zone];
    const lamp = [0x69ffd2, 0xff5122, 0x75ecff, 0xffbc59, 0xd271ff][zone];
    const r = zone === 4 ? 57 : 34;
    if (zone !== 3 && !g.siege && !g.wreck) {
      f.rod(ink, 0, -6.16, 0, 197, 1.31, 197);
      for (let i = 0; i < 48; i++) {
        const y = -4.42 + rnd() * 1.43,
          dist = radius + 5 + rnd() * 13,
          a = (tau * i) / 48;
        const x = dist * Math.sin(a),
          z = dist * Math.cos(a);
        f.rock(ink, x, y, z, 7.6 + rnd() * 8, 4 + rnd() * 7, 7.2 + rnd() * 7, 0.31 * rnd(), a, 0.41 * rnd());
        if (zone === 0) {
          for (let j = 0; j < 3; j++) {
            const px = x + rnd() * 7 - 3,
              pz = z + rnd() * 7 - 3,
              h = 8 + rnd() * 11;
            f.rod(ink, px, y + h * 0.49, pz, 0.47, h, 0.46);
            for (let k = 0; k < 5; k++) {
              const w = ((5.72 - 0.86 * k) * h) / 12;
              f.tip(k % 2 ? 0x0d232d : ink, px, y + h * (0.52 + 0.121 * k), pz, w, h * 0.568, w, 0, a, 0);
            }
          }
        } else if (zone === 1) {
          const h = 7 + rnd() * 14;
          f.rod(ink, x, y + 0.42 * h, z, 3.87, h, 3.9);
          f.rod(0x1d1119, x, y + h * 0.88, z, 4.46, 0.73, 4.46);
          f.rod(lit(lamp), x, y + h * 0.84, z, 4.17, 0.094, 4.17);
          f.rod(ink, x, y + h * 0.95, z, 2.16, 0.37 * h, 2.17);
          if (i % 4 === 0) f.glow(x, y + 1.152 * h, z, lamp, 5.14, 0.876);
        } else if (zone === 2) {
          const h = rnd() * 11 + 3.2;
          for (let j = 0; j < 3; j++) {
            const n = h * (0.74 + rnd() * 0.57);
            const dx = (j - 1) * 1.31;
            f.tip(
              j % 2 ? 0x7494b6 : 0x354678,
              x + dx,
              y + n * 0.52,
              z,
              2.991,
              n * 1.5,
              2.266,
              rnd() * 0.287,
              a,
              dx * 0.132,
            );
          }
        } else if (i % 2 === 0) {
          f.box(ink, x, y + 5, z, 1.86, 22.2, 1.785, 0, a);
          f.tip(ink, x, y + 19, z, 2.117, 6.14, 2.27);
          f.box(lit(lamp), x, y + 16, z, 2.14, 0.19, 2.144, 0, a);
        }
      }
    }
    if (zone === 4) {
      for (let j = 0; j < 4; j++)
        f.hoop(
          lit(j % 2 ? 0xbd8645 : 0x714777),
          0,
          10,
          0,
          r,
          0.088,
          0.66 + 0.491 * j,
          1.15 * j,
          0.457 * j,
          100,
        );
      f.orb(lit(0xffda88), -29, 18, -42, 6.9, 6.9, 6.9);
      f.glow(-29, 18, -42, 0xff773c, 24, 0.93);
    }
    const far = f.bake();
    far.traverse((o) => {
      o.castShadow = o.receiveShadow = false;
    });
    sky.add(far);
    sky.userData.advance(0, moods[zone]);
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
    const sky = backdrop(g);
    const cam = new T.PerspectiveCamera(49.5, view.w / view.h, 0.093, 184);
    const c = (view.chase = {
      ...C.state(),
      ortho: view.camera,
      sky,
      trim: cutaway(view),
      clipped: view.software ? Art.depthPass.create(view.landscape, view, !!g.delve, sky) : null,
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
    step(view, 0);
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
    c.trim.restore();
    Art.release(c.sky);
    view.camera = c.ortho;
    view.chase = null;
    if (view.backdrop) view.backdrop.hidden = false;
    if (view.software) view.gl.setPixelRatio(c.pixel);
    if (remember) {
      view.lens3.enabled = false;
      save(view);
      view.cameraStep(1);
    }
  }
  function step(view, dt) {
    const c = view.chase,
      g = view.game,
      h = g.h,
      cam = view.camera;
    const mark = c.lastBlow;
    let after = null;
    if (mark) {
      const age = view.t - mark.time;
      if (c.drag || g.h.walk || g.h.dash > 0 || g.sight?.hp > 0 || g.lock?.hp > 0 || age > 0.591)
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
    C.track(g, c, dt, view.lens3.zoom, after);
    // The camera boom rotates smoothly. Translating the player immediately
    // keeps the dodge and hit stop crisp even near an arena boundary.
    view.focus.x = h.x;
    view.focus.z = h.z;
    const n = view.frozen ? view.focus : FrostFX.contact.camera(view, dt);
    const p = C.pose(c, n);
    cam.position.set(p.x, p.y, p.z);
    cam.lookAt(p.tx, p.ty, p.tz);
    const ratio = view.w / view.h,
      fov = Math.max(49.5, Math.min(71, 65 / ratio));
    if (cam.fov !== fov || cam.aspect !== ratio) {
      cam.aspect = ratio;
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
    const fog = view.scene.fog;
    fog.near = g.siege || g.wreck ? 13.74 : g.zone === 4 ? 13.64 : 9.82;
    fog.far = g.trail ? 45 : g.siege || g.wreck ? 48.39 : g.zone === 4 ? 57 : 39.85;
    // The canals extend outside the coastline used by the small arenas.
    // Keep all three rings of distant peaks behind the walkable district.
    if (g.delve) c.sky.position.set(h.x, 0, h.z);
    c.sky.userData.advance(view.t, moods[g.zone]);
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
    v.set(p.x, 1.02, p.z).applyMatrix4(view.camera.matrixWorldInverse);
    return (view.h * view.camera.projectionMatrix.elements[5]) / (2 * Math.max(2, -v.z));
  }
  function pointers(view) {
    const c = view.chase,
      g = view.game,
      ctx = view.ctx;
    if (g.result) return;
    const cap = new Set();
    for (const e of g.enemies) {
      if (e.hp <= 0 || e.shield) continue;
      const p = view.project(e, e.kind === 2 ? 2 : 1.4);
      if (p[0] > 20 && p[0] < view.w - 20 && p[1] > 24 && p[1] < view.h - 78) continue;
      const a = C.indicator(c, g.h, e),
        threat = e.wind || e.intent || e.hunt;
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
  return { start, stop, step, press, drag, release, pick, visible, unit, zoom, pointers };
})();
