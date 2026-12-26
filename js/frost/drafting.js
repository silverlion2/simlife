"use strict";
// The building desk shares the studio renderer, magnifier and moving
// surface with the rest of the collection. It has an independent camera
// and never borrows a live house, a light or a plot from the town.
Art.drafting = (() => {
  const { T, Form, pi, tau, tile, alloy, lit } = Art;
  const clamp = Frost.clamp;
  const maxZoom = 3.5;
  const pitch = (v) => clamp(v, 0.046, 1.249);
  const lens = () => ({ yaw: null, pitch: 0.361, zoom: 1, u: 0, v: 0, night: false });
  const radius = 4.23;
  const point = (angle, r, y) => [Math.sin(angle) * r, y, Math.cos(angle) * r];

  function platform() {
    const f = new Form();
    const walnut = tile(0, 0x855037),
      stone = tile(4, 0x738286);
    const copper = alloy(0xb78047),
      gilt = alloy(0xfbd27a),
      iron = alloy(0x343941);
    const ring = (m, profile) => f.turn(m, 0, 0, 0, profile, 1, 64);
    ring(walnut, [
      [-0.404, 3.851],
      [-0.372, 4.094],
      [-0.193, 4.118],
      [-0.129, 4.208],
    ]);
    ring(iron, [
      [-0.147, 4.21],
      [-0.073, radius],
      [-0.038, 3.76],
    ]);
    ring(copper, [
      [-0.403, 3.91],
      [-0.363, 4.117],
      [-0.317, 4.113],
    ]);
    ring(gilt, [
      [-0.177, 4.189],
      [-0.133, radius],
      [-0.09, radius],
      [-0.056, 4.171],
    ]);
    ring(copper, [
      [-0.061, 3.846],
      [-0.023, 3.829],
      [-0.021, 3.713],
    ]);
    for (let i = 0; i < 64; i++) {
      const a = (i * pi) / 32,
        b = ((i + 1) * pi) / 32,
        d = i % 16 === 0 ? 0.238 : i % 4 ? 0.088 : 0.154;
      const uv = (u) => [0.5 + Math.sin(u) * 0.496, 0.5 + Math.cos(u) * 0.496];
      f.face(
        stone,
        [[0, -0.033, 0], point(a, 3.757, -0.033), point(b, 3.757, -0.033)],
        [[0.5, 0.5], uv(a), uv(b)],
      );
      f.box(i % 4 ? copper : gilt, ...point(a, 4.126 - d / 2, -0.043), i % 4 ? 0.025 : 0.058, 0.026, d, 0, a);
      if (i % 16 === 0) {
        // The northern notch remains attached to the plot. The amber
        // arrow below follows the building instead of the camera.
        f.rock(i !== 32 ? copper : lit(0xb6ebf7), ...point(a, 3.824, -0.009), 0.154, 0.085, 0.158);
      }
    }
    return f.bake();
  }
  function entrance() {
    const f = new Form();
    const ink = lit(0xffdc8c);
    for (const s of [-1, 1]) {
      f.face(ink, [
        [0, 0.022, 3.929],
        [s * 0.286, 0.022, 3.762],
        [0, 0.022, 4.257],
      ]);
      f.beam(ink, point(0.089 * s, 3.831, 0.008), point(s * 0.163, 3.898, 0.008), 0.035);
    }
    return f.bake();
  }

  // A radial silhouette of the real mesh in narrow height bands, including
  // upper-storey extensions and clocks. A rectangular bounding box would
  // give a tiny model or breathe as each long market tent turned past 45°.
  function profile(house) {
    const bands = new Map(),
      p = new T.Vector3();
    let reach = 0;
    house.updateMatrixWorld(true);
    function inspect(o) {
      if (!o.isMesh || o.material.transparent) return;
      const positions = o.geometry.attributes.position;
      for (let j = 0; j < positions.count; j++) {
        p.fromBufferAttribute(positions, j).applyMatrix4(o.matrixWorld);
        const key = Math.round(p.y * 8);
        const r = p.x * p.x + p.z * p.z;
        if (r > (bands.get(key) ?? -1)) bands.set(key, r);
        if (r > reach) reach = r;
      }
    }
    house.traverse(inspect);
    house.userData.clockwork?.userData.atPeak?.(inspect);
    const base = clamp(Math.sqrt(reach) + 0.442, 3.852, 4.61);
    return {
      base,
      width: Math.max(base, Math.sqrt(reach)),
      bands: [[-0.41, base], [0, base], ...Array.from(bands, ([h, r]) => [h / 8, Math.sqrt(r)])],
    };
  }
  function frame(shape, l, aspect) {
    const s = Math.sin(l.pitch),
      c = Math.cos(l.pitch);
    let bottom = Infinity,
      top = -Infinity;
    for (const [h, r] of shape.bands) {
      bottom = Math.min(bottom, h * c - r * s);
      top = Math.max(top, h * c + r * s);
    }
    const size = Math.max((top - bottom) * 0.536 + 0.081, (shape.width * 1.064) / aspect);
    const mid = (bottom + top) / 2;
    const half = size / l.zoom,
      limit = size - half;
    const x = aspect * limit * l.u,
      y = mid + limit * l.v;
    return { left: x - half * aspect, right: x + half * aspect, bottom: y - half, top: y + half };
  }

  // Stamp a drawing onto paper using the destination house and its
  // current storeys. The library retains only these small flat impressions.
  function impression(view, b) {
    const c = document.createElement("canvas");
    c.width = 172;
    c.height = 136;
    const house = Art.house(b, { companyState: view.game?.s });
    house.position.set(0, 0, 0);
    house.rotation.y = 0;
    const scene = view.studioScene(c, house, 0x94cefb);
    try {
      const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 75);
      const l = lens();
      l.zoom = 1.061;
      Object.assign(camera, frame(profile(house), l, c.width / c.height));
      house.rotation.y = -0.528;
      camera.position.set(0, 25 * Math.sin(l.pitch), 25 * Math.cos(l.pitch));
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      view.studio.render(scene, camera);
      c.getContext("2d").drawImage(view.studio.domElement, 0, 0);
      return c;
    } finally {
      Art.release(scene);
    }
  }
  function start(view, canvas, l, b) {
    const parent = canvas.closest(".showpiece");
    const sizeLabel = parent.querySelector(".studio-tools output");
    const play = parent.querySelector('[data-act="atelierRun"]');
    const switchLight = parent.querySelector('[data-act="atelierLight"]');
    const skyMark = switchLight.querySelector("path");
    const skyDay = skyMark?.getAttribute("d");
    const motionMark = play.querySelector("path");
    const triangle = motionMark?.getAttribute("d");
    const events = new AbortController();
    const bind = (target, type, fn, extra = {}) =>
      target.addEventListener(type, fn, { ...extra, signal: events.signal });
    let shape,
      model,
      bearing,
      code,
      plate,
      pointer,
      scheduled = 0,
      motion = 0,
      live = false,
      expanded = false;
    let drag = null,
      finished = false,
      clock = 0,
      orbitStart;
    const holder = new T.Group(),
      cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 75);
    const resolution = () => {
      const { width, height } = canvas.getBoundingClientRect();
      const factor = view.software
        ? view.quality === "fine"
          ? 1.91
          : 1.52
        : Math.min(2, Math.max(1.6, window.devicePixelRatio || 1));
      const k = Math.min(factor, (expanded ? 1900 : 1352) / Math.max(width, height));
      const w = Math.max(2, Math.round(width * k)),
        h = Math.max(2, Math.round(height * k));
      if (w !== canvas.width) canvas.width = w;
      if (h !== canvas.height) canvas.height = h;
    };
    resolution();
    const scene = view.studioScene(canvas, holder, 0x93dbff);
    const [sun, rim] = scene.children.filter((o) => o.isDirectionalLight);
    const sky = scene.children.find((o) => o.isHemisphereLight);
    const lantern = new T.PointLight(0xffad54, 0, 6.57, 2);
    const porch = new T.Group();
    lantern.position.set(-0.483, 2.041, 3.119);
    porch.add(lantern);
    sun.position.set(-7.7, 13.06, 9.26);
    sun.target.position.set(0, 3.11, 0);
    sun.castShadow = !view.software;
    if (sun.castShadow) {
      Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 7, bottom: -6, near: 1, far: 34 });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.bias = -0.00031;
      sun.shadow.normalBias = 0.026;
    }
    plate = platform();
    pointer = entrance();
    holder.add(plate, pointer, porch, sun.target);
    function lighting() {
      const dark = l.night;
      parent.dataset.sky = dark ? "night" : "day";
      sky.color.set(dark ? 0x8cacda : 0xd7e6ff);
      sky.groundColor.set(dark ? 0x674962 : 0x866458);
      sky.intensity = dark ? 1.113 : 1.483;
      sun.color.set(dark ? 0x9ec1f0 : 0xffe6bf);
      sun.intensity = dark ? 0.997 : 2.572;
      rim.color.set(dark ? 0x82bdff : 0xa3dafa);
      rim.intensity = dark ? 2.192 : 3.067;
      lantern.intensity = dark ? 8.14 : 0;
      switchLight.setAttribute("aria-pressed", String(dark));
      skyMark?.setAttribute(
        "d",
        dark ? "M18 3A11 11 0 1 0 29 17A11 11 0 0 1 18 3M26 3v7m-3.5-3.5h7" : skyDay,
      );
      switchLight.querySelector("span").textContent = dark ? "月夜" : "晴昼";
    }
    function paint() {
      if (finished) return;
      model.rotation.y = l.yaw + bearing;
      porch.rotation.y = pointer.rotation.y = model.rotation.y;
      plate.rotation.y = l.yaw;
      cam.position.set(0, 25 * Math.sin(l.pitch), 25 * Math.cos(l.pitch));
      cam.lookAt(0, 0, 0);
      Object.assign(cam, frame(shape, l, canvas.width / canvas.height));
      cam.updateProjectionMatrix();
      const renderer = live ? view.motion : view.studio;
      if (
        !live &&
        (renderer.domElement.width !== canvas.width || renderer.domElement.height !== canvas.height)
      )
        renderer.setSize(canvas.width, canvas.height, false);
      const enabled = renderer.shadowMap.enabled;
      try {
        renderer.shadowMap.enabled = sun.castShadow;
        renderer.render(scene, cam);
      } finally {
        renderer.shadowMap.enabled = enabled;
      }
      if (!live) {
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(renderer.domElement, 0, 0);
      }
    }
    function readout() {
      sizeLabel.textContent = Math.round(l.zoom * 100) + "%";
      parent.querySelector('[data-act="detail:-1"]').disabled = l.zoom === 1;
      parent.querySelector('[data-act="detail:1"]').disabled = l.zoom === maxZoom;
      canvas.dataset.zoom = String(l.zoom);
      canvas.dataset.tilt = String(Math.round((l.pitch * 180) / pi));
    }
    function moving() {
      return !!(model.userData.turns || model.userData.clockwork);
    }
    function label() {
      play.setAttribute("aria-pressed", String(!!motion));
      motionMark?.setAttribute("d", motion ? "M12 6h3v16h-3zM21 6h3v16h-3z" : triangle);
      play.querySelector("span").textContent = motion ? "暂停" : moving() ? "试转" : "环视";
      play.title = moving() ? "试转屋顶机械或风轮，实际运转取决于营业状态" : "环绕房屋看一周";
    }

    // Only the moving frame uses a live WebGL surface. The untouched,
    // high-resolution 2D inspection is restored on release or cancellation.
    function attach() {
      if (live) return;
      view.motion ??= view.software ? new T.WebGLRenderer({ alpha: true, antialias: false }) : view.studio;
      const layer = view.motion.domElement;
      layer.setAttribute("aria-hidden", "true");
      const h = view.software
        ? Math.min(canvas.clientHeight, view.quality === "fine" ? 546 : 398)
        : canvas.height;
      view.motion.setSize(Math.round((h * canvas.width) / canvas.height), Math.ceil(h), false);
      Object.assign(layer.style, {
        position: "absolute",
        pointerEvents: "none",
        inset: "0",
        margin: "0",
        width: "100%",
        height: "100%",
        maxHeight: "none",
        maxWidth: "none",
        background: "none",
        objectFit: "contain",
      });
      canvas.after(layer);
      canvas.style.opacity = "0";
      live = true;
    }
    function detach() {
      if (scheduled) cancelAnimationFrame(scheduled);
      scheduled = 0;
      if (motion) cancelAnimationFrame(motion);
      motion = 0;
      drag = null;
      if (live) {
        view.motion.domElement.remove();
        canvas.style.opacity = "";
        live = false;
      }
      if (model) label();
    }
    function pose(t) {
      const { turns, clockwork } = model.userData;
      if (turns) turns.rotation.z = 0.633 + t * (b.type === 8 ? 0.491 : 1.532);
      clockwork?.userData.animate(t);
    }
    function demonstrate() {
      if (drag) return;
      if (motion) {
        detach();
        paint();
        return;
      }
      orbitStart = l.yaw;
      const duration = moving() ? 5.08 : 5.76;
      let previous = performance.now(),
        age = 0;
      function step(now) {
        if (finished) return;
        const dt = clamp((now - previous) / 1000, 0.001, 0.113);
        previous = now;
        clock += dt;
        age += dt;
        if (moving()) pose(clock);
        else l.yaw = orbitStart + tau * (0.5 - 0.5 * Math.cos(pi * Math.min(1, age / duration)));
        if (age >= duration) {
          if (!moving()) l.yaw = orbitStart;
          detach();
          paint();
          return;
        }
        paint();
        motion = requestAnimationFrame(step);
      }
      attach();
      paint();
      motion = requestAnimationFrame(step);
      label();
    }

    function rebuild(plan) {
      const key = JSON.stringify(plan);
      if (code === key) return;
      detach();
      const house = Art.house(plan, { companyState: view.game?.s });
      if (model) {
        model.removeFromParent();
        Art.release(model);
      }
      model = house;
      code = key;
      b = plan;
      bearing = model.rotation.y;
      // Keep the camera tied to the lot on changes. Facing controls turn
      // the actual design in quarter turns. Ordinary drags never edit it.
      if (l.yaw === null) l.yaw = -0.493 - bearing;
      model.position.set(0, 0, 0);
      model.rotation.y = 0;
      shape = profile(model);
      plate.scale.set(shape.base / radius, 1, shape.base / radius);
      pointer.scale.copy(plate.scale);
      holder.add(model);
      pose(clock);
      label();
      paint();
    }
    function magnify(step, event) {
      detach();
      const next = step ? clamp(l.zoom + step * 0.25, 1, maxZoom) : 1;
      if (next === 1) l.u = l.v = 0;
      else if (event) {
        // Keep the point under the mouse still while the wheel zooms.
        const box = canvas.getBoundingClientRect();
        const center = (old, anchor) =>
          clamp((old * (1 - 1 / l.zoom) + anchor * (1 / l.zoom - 1 / next)) / (1 - 1 / next), -1, 1);
        l.u = center(l.u, ((event.clientX - box.left) * 2) / box.width - 1);
        l.v = center(l.v, 1 - ((event.clientY - box.top) * 2) / box.height);
      }
      l.zoom = next;
      readout();
      paint();
    }
    function angle() {
      return model.rotation.y;
    }
    function turn(d) {
      detach();
      l.yaw += d;
      paint();
    }
    function look(index) {
      const view = [
        [-0.493, 0.361, 1, 0],
        [0, 0.056, 1, 0],
        [-0.53, 0.968, 1, 0],
        [-0.216, 0.292, 2, 0.98],
        [0, 0.107, 2, -0.681],
      ][index];
      if (!view) return;
      detach();
      const [yaw, tilt, zoom, v] = view;
      Object.assign(l, { yaw: yaw - bearing, pitch: tilt, zoom, u: 0, v });
      readout();
      paint();
    }
    function light() {
      l.night = !l.night;
      lighting();
      paint();
    }
    function resize() {
      detach();
      resolution();
      paint();
    }
    function end(e) {
      if (!drag || drag.id !== e.pointerId) return;
      detach();
      paint();
    }
    bind(canvas, "pointerdown", (e) => {
      if (e.button !== 0 && e.button !== 2) return;
      e.preventDefault();
      canvas.focus({ preventScroll: true });
      detach();
      drag = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        pan: e.button === 2 || e.shiftKey,
        from: { ...l },
      };
      canvas.setPointerCapture(e.pointerId);
      paint();
    });
    bind(canvas, "pointermove", (e) => {
      if (drag?.id !== e.pointerId) return;
      const { from, pan } = drag;
      const box = canvas.getBoundingClientRect();
      const dx = (e.clientX - drag.x) / box.width,
        dy = (e.clientY - drag.y) / box.height;
      const span = 2 / Math.max(0.1, from.zoom - 1);
      if (pan && l.zoom > 1) l.u = clamp(from.u - dx * span, -1, 1);
      else l.yaw = from.yaw + (tau * dx) / from.zoom;
      if (from.zoom > 1) l.v = clamp(from.v + dy * span, -1, 1);
      else l.pitch = pitch(from.pitch + dy * 1.628);
      if (!scheduled)
        scheduled = requestAnimationFrame(() => {
          scheduled = 0;
          if (!drag || finished) return;
          attach();
          paint();
        });
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) bind(canvas, type, end);
    bind(canvas, "contextmenu", (e) => e.preventDefault());
    bind(
      canvas,
      "wheel",
      (e) => {
        if (e.ctrlKey || e.metaKey || !e.deltaY) return;
        e.preventDefault();
        magnify(-Math.sign(e.deltaY), e);
      },
      { passive: false },
    );
    bind(canvas, "keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "+", "=", "-", "0"].includes(e.key))
        return;
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Home") return look(0);
      if (e.key === "0" || e.key === "+" || e.key === "=" || e.key === "-")
        return magnify(e.key === "0" ? 0 : e.key === "-" ? -1 : 1);
      const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : -1;
      detach();
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        if (e.shiftKey && l.zoom > 1) l.u = clamp(l.u + d * 0.251, -1, 1);
        else l.yaw += (0.343 * d) / l.zoom;
      } else if (l.zoom > 1) l.v = clamp(l.v + d * 0.38, -1, 1);
      else l.pitch = pitch(l.pitch + d * 0.141);
      paint();
    });
    bind(document, "visibilitychange", () => {
      if (document.hidden && live) {
        detach();
        paint();
      }
    });
    lighting();
    readout();
    rebuild(b);
    view.inspection = {
      scene,
      signal: events.signal,
      busy: () => live || !!drag,
      detach,
      angle,
      turn,
      magnify,
      resize,
      look,
      light,
      rebuild,
      demonstrate,
      crop: () => ({ angle: angle(), zoom: l.zoom, offset: l.v }),
      enlarge(active) {
        expanded = active;
        resize();
      },
      onDispose() {
        finished = true;
        events.abort();
        sun.shadow?.dispose();
      },
    };
    return view.inspection;
  }
  return { lens, profile, frame, impression, start };
})();
