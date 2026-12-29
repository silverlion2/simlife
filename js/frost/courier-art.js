"use strict";
// Draw animated birds on a narrow atlas in the armory's WebGL context.
// The flight arena and all contacts stay in the side-view canvas' axes.
const FrostCourierArt = (() => {
  const { T, Form, tile, alloy } = Art,
    F = FrostFalcon;
  const { PI, sin, cos, abs, min, max } = Math;
  const clip = (v, a = 0, b = 1) => min(b, max(a, v));
  const ease = (v) => {
    const u = clip(v);
    return u * u * (3 - 2 * u);
  };
  const sun = [0xffe4b4, 0xffc584, 0xffecde];
  const rim = [0x97ffd5, 0xff9a50, 0x88ceff];
  const face = (s, i, low) => F.create({ style: i, dye: s.flagstaff.dye, low });
  function rest(s, banner, bar, invitation = false) {
    const bird = F.create({
      style: invitation ? 0 : s.roost.style,
      dye: banner.dye,
      low: true,
      invitation,
    });
    bird.name = "Courier";
    const { x, y, z, size, yaw } = bar;
    bird.rotation.y = yaw;
    bird.scale.setScalar(size);
    bird.position.set(x - 0.029 * size * sin(yaw), y + 0.316 * size, z - 0.029 * size * cos(yaw));
    F.pose(bird, { time: 1.1, perch: 1 });
    return bird;
  }
  const tables = ["assets/frost/skyway-0.webp", "assets/frost/skyway-1.webp", "assets/frost/skyway-2.webp"];
  const textures = [];
  function plate(z) {
    let img = textures[z];
    if (!img || (img.complete && !img.naturalWidth)) {
      img = textures[z] = new Image();
      img.decoding = "async";
      img.src = tables[z];
    }
    return img;
  }
  // A cropped live view from the same model shown on its perch. Lazy
  // decoding keeps boot and fight memory independent of the route plates.
  function pictures(container) {
    for (const el of container.querySelectorAll("img[data-plate]"))
      el.src = plate(Number(el.dataset.plate)).src;
  }
  function setUp(view, cover, w, h, root, color, detach, resize) {
    const scene = view.studioScene({ width: w, height: h }, root, color);
    const light = scene.children.find((o) => o.isDirectionalLight);
    const hem = scene.children.find((o) => o.isHemisphereLight);
    hem.intensity = 2.12;
    light.intensity = 2.45;
    light.position.set(3, 5, 6);
    view.inspection = { scene, detach, resize, enlarge() {} };
    return { scene, ctx: cover.getContext("2d"), gl: view.studio, light };
  }
  function sizing(gl, w, h) {
    if (gl.domElement.width !== w || gl.domElement.height !== h) gl.setSize(w, h, false);
  }
  function rail() {
    const f = new Form(),
      metal = alloy(0xb27c41),
      brass = alloy(0xe1bc7d),
      iron = alloy(0x413b37);
    const hide = tile(0, 0x563927),
      cord = tile(0, 0xbd9568);
    const line = (m, l, r, d) => f.beam(m, [l, -0.344, 0.035], [r, -0.344, 0.035], d);
    line(hide, -0.478, 0.478, 0.062);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 10; i++)
        line(i % 3 ? hide : cord, s * (0.155 + i * 0.015), s * (0.166 + i * 0.015), 0.064);
      for (let i = 0; i < 4; i++) {
        const x = 0.352 + 0.031 * i;
        line([brass, iron, metal, brass][i], s * x, s * (x + 0.031), [0.069, 0.068, 0.073, 0.079][i]);
      }
      f.rock(metal, s * 0.479, -0.344, 0.035, 0.082, 0.119, 0.119);
      f.beam(metal, [0, -0.612, 0.036], [0.318 * s, -0.362, 0.037], 0.018);
      f.beam(brass, [0, -0.53, 0.036], [0.228 * s, -0.38, 0.037], 0.009);
    }
    f.turn(
      iron,
      0,
      -1.375,
      0.036,
      [
        [0, 0.08],
        [0.63, 0.044],
        [0.85, 0.073],
        [1.035, 0.05],
      ],
      1,
      12
    );
    for (const y of [-0.58, -0.55, -0.455, -0.417]) f.rod(brass, 0, y, 0.036, 0.151, 0.019, 0.151);
    f.rock(metal, 0, -0.474, 0.129, 0.141, 0.122, 0.059);
    f.rock(alloy(0x51ab9e), 0, -0.474, 0.161, 0.089, 0.077, 0.043);
    return f.bake();
  }
  function preview(view, cover, s, u) {
    const root = new T.Group(),
      perch = rail();
    perch.position.y = 0.028;
    root.add(perch);
    let bird,
      which = -1,
      drag = null,
      beat = 0;
    const abort = new AbortController(),
      ev = (type, handler, opts = {}) =>
        cover.addEventListener(type, handler, { ...opts, signal: abort.signal });
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 32);
    const { scene, gl, ctx } = setUp(
      view,
      cover,
      cover.width,
      cover.height,
      root,
      0x90e2fa,
      () => abort.abort(),
      resize
    );
    function resize() {
      const w = cover.clientWidth,
        h = cover.clientHeight;
      if (w < 1 || h < 1) return;
      const k = min(view.software ? 1.1 : 2.15, 1568 / max(w, h));
      cover.width = Math.round(w * k);
      cover.height = Math.round(h * k);
      draw();
    }
    function draw() {
      if (!cover.isConnected || view.inspection?.scene !== scene) return;
      if (!bird || which !== u.style) {
        if (bird) Art.release(bird);
        which = u.style;
        bird = face(s, which, false);
        root.add(bird);
      }
      const { width: w, height: h } = cover,
        ratio = w / h;
      const open = u.flying ? 1 : 0;
      const span = max(open ? 0.992 : 0.585, (open ? 1.059 : 0.607) / ratio) / u.zoom;
      Object.assign(camera, { top: span, bottom: -span, left: -span * ratio, right: span * ratio });
      camera.position.set(0, open ? 1.65 : 1.16, 5.8);
      camera.lookAt(0, open ? 0 : -0.06, 0);
      camera.updateProjectionMatrix();
      perch.visible = !open;
      root.rotation.y = u.turn + 0.045 * sin(beat * 0.861);
      bird.position.y = open ? 0.033 * sin(beat * 6) : 0;
      F.pose(bird, { time: beat, perch: 1 - open, bank: open * 0.37 * sin(beat * 1.32) });
      sizing(gl, w, h);
      gl.render(scene, camera);
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(gl.domElement, 0, 0);
    }
    ev("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      cover.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, angle: u.turn };
    });
    ev("pointermove", (e) => {
      if (drag) {
        u.turn = drag.angle + (e.clientX - drag.x) * 0.011;
        draw();
      }
    });
    ev("lostpointercapture", () => (drag = null));
    ev(
      "wheel",
      (e) => {
        e.preventDefault();
        u.zoom = clip(u.zoom * Math.exp(-e.deltaY * 0.001), 0.8, 1.7);
        draw();
      },
      { passive: false }
    );
    resize();
    let delay = 0;
    return {
      draw,
      tick(dt) {
        beat += dt;
        delay -= dt;
        if (delay <= 0 && !drag) {
          draw();
          delay = view.software ? (u.flying ? 0.068 : 0.167) : u.flying ? 0.016 : 0.04;
        }
      },
    };
  }
  // Four slots suffice for every authored overlap, including a struck
  // raven falling through a second flight. Screen positions and game rules
  // don't depend on the camera's quality or the size of the texture.
  function sky(view, cover, s, u, flight, img) {
    const low = view.quality === "fast" || (view.software && view.quality !== "fine");
    const weather = FrostSkyway.create(flight.zone, img, low);
    const root = new T.Group(),
      count = 4,
      pixels = low ? 202 : 394;
    const w = count * pixels,
      h = pixels,
      spread = 2.42,
      side = spread * 121;
    const { scene, gl, ctx, light } = setUp(
      view,
      cover,
      w,
      h,
      root,
      rim[flight.zone],
      () => FrostSkyway.dispose(weather),
      resize
    );
    light.color.setHex(sun[flight.zone]);
    const camera = new T.OrthographicCamera(
      (-count * spread) / 2,
      (count * spread) / 2,
      spread / 2,
      -spread / 2,
      0.1,
      16
    );
    camera.position.set(0, 0, 6);
    const slots = Array.from({ length: count }, (_, i) => {
      const group = new T.Group();
      root.add(group);
      group.position.x = (i - (count - 1) / 2) * spread;
      const bird = i === 0 ? face(s, s.roost.style, low) : F.create({ enemy: true, low: true });
      group.add(bird);
      return { bird, group };
    });
    let active = flight;
    function resize() {
      const box = cover.getBoundingClientRect();
      if (box.width < 1) return;
      const k = low ? 0.9 : clip((devicePixelRatio * box.width) / 1600, 1, 1.9);
      cover.width = Math.round(1600 * k);
      cover.height = Math.round(720 * k);
      if (active) draw(active, []);
    }
    function draw(a, events = []) {
      active = a;
      const b = a.bird,
        t = a.time,
        d = b.attack < 0 ? 0 : Math.pow(sin(b.attack * PI), 1.6);
      const lift = clip(-b.tilt * 1.62, -1, 1);
      const rows = [b];
      for (const o of a.objects) {
        if (o.visible && o.kind === "crow" && rows.length < count) rows.push(o);
      }
      for (let i = 0; i < count; i++) {
        const { group, bird } = slots[i],
          row = rows[i];
        group.visible = !!row;
        if (!row) continue;
        if (i === 0) {
          group.rotation.set(0.44 + 0.14 * sin(t * 1.52), 1.33, -b.tilt * 0.43, "ZXY");
          F.pose(bird, {
            time: t,
            climb: lift,
            bank: 0.19 * sin(t * 2.2) - lift * 0.33,
            dive: d,
            hit: clip(b.hurt / 0.3),
            boost: clip(d * 1.24),
          });
        } else {
          const fall = row.done === "strike" ? clip((t - row.when) * 2.15) : 0;
          const slope = clip(row.vy / 500, -1, 1);
          // Contact closes the warning immediately. Reconstruct the last
          // tuck from its time so wings can unfold even on a replay seek.
          const tell = row.done
            ? ease((0.98 - row.at + row.when) / 0.62) * (1 - ease((t - row.when) / 0.17))
            : row.tell;
          group.scale.setScalar(1.04 + 0.082 * tell);
          group.rotation.set(0.42, -1.31, 0.21 * slope + fall * 2.83, "ZXY");
          F.pose(bird, {
            time: t + row.id * 0.178,
            climb: -slope * 0.66,
            dive: tell * 0.69,
            bank: sin(t * 2.65 + row.id) * 0.28,
            hit: clip(fall * 3),
          });
        }
      }
      sizing(gl, w, h);
      gl.render(scene, camera);
      ctx.save();
      ctx.setTransform(cover.width / 1600, 0, 0, cover.height / 720, 0, 0);
      FrostSkyway.paint(weather, ctx, a, events);
      for (let i = rows.length - 1; i >= 0; i--) {
        const { x, y } = rows[i];
        // A restrained patch of reflected brass light keeps the bird's
        // darker feathers legible against the distant pine line.
        if (i === 0) {
          const sheen = ctx.createRadialGradient(x - 9, y + 1, 9, x - 9, y + 1, 103);
          sheen.addColorStop(0, "rgba(255,202,111,.25)");
          sheen.addColorStop(0.58, "rgba(255,207,144,.105)");
          sheen.addColorStop(1, "rgba(255,216,161,0)");
          ctx.fillStyle = sheen;
          ctx.fillRect(x - 112, y - 106, 209, 212);
          if (b.inv > 0 && b.hurt <= 0) ctx.globalAlpha = 0.79 + 0.19 * cos(t * 39);
        }
        ctx.drawImage(gl.domElement, pixels * i, 0, pixels, pixels, x - side / 2, y - side / 2, side, side);
      }
      ctx.globalAlpha = 1;
      FrostSkyway.front(weather, ctx, a);
      ctx.restore();
    }
    resize();
    return { draw };
  }
  return { preview, pictures, plate, sky, rest };
})();
