"use strict";
// A rotatable scale model of the very same parcel used on the live quay.
// Reuse the equipment renderer, never the main canvas or its shadow maps.
Art.modelstand = (() => {
  const { T } = Art,
    B = FrostBorough;
  const limit = (x, a, b) => Math.min(b, Math.max(a, x));
  function clear(d) {
    const s = d.stand;
    if (!s) return;
    cancelAnimationFrame(s.frame);
    s.observe.disconnect();
    s.light.shadow.dispose();
    Art.release(s.scene);
    d.stand = null;
  }
  function mount(d, t, pose) {
    const canvas = d.root.querySelector("[data-sq-maquette]");
    if (!canvas) return clear(d);
    if (d.stand?.canvas === canvas) return;
    clear(d);
    const scene = new T.Scene(),
      cam = new T.OrthographicCamera(-5, 5, 5, -5, 0.1, 100);
    const view = d.view;
    view.studio ??= new T.WebGLRenderer({ antialias: true, alpha: true });
    const gl = view.studio;
    const bright = pose.light !== 1;
    const group = Art.parcels.fitting(t, d.season, d.b.keels, true);
    const w = B.cell * B.types[t.k].w,
      z = B.cell * B.types[t.k].d;
    // A cut edge makes the layer beneath the tiles legible when viewed
    // from the street. It never participates in pathing or collision.
    for (const [dy, depth, xtra, color] of [
      [-0.037, 0.068, 0.043, 0xb88441],
      [-0.158, 0.21, 0.01, 0x344550],
      [-0.281, 0.048, 0.076, 0xb1844a],
    ]) {
      const base = new T.Mesh(
        new T.BoxGeometry(w + xtra, depth, z + xtra),
        new T.MeshStandardMaterial({
          color,
          roughness: 0.55,
          metalness: 0.23,
        })
      );
      base.position.y = dy;
      group.add(base);
    }
    group.rotation.y = t.r * Math.PI * 0.5;
    group.updateMatrixWorld(true);
    // Keep two independent orbits. When inspecting a tile, follow its
    // centre through a rotated lot or a new centrepiece on the same page.
    const target = pose.detail && B.architect.pattern(t.craft) ? Art.faience.aim(t) : null;
    const orbit = target ? pose.detail : pose;
    const close = () => ({ a: 0.14, tilt: limit(Math.PI / 2 - target.tilt, 0.17, 1.407), zoom: 1 });
    if (target && target.tilt !== orbit.incline) Object.assign(orbit, close(), { incline: target.tilt });
    const key = new T.DirectionalLight(bright ? 0xffe1b7 : 0xbbd6fa, bright ? 3.1 : 1.3);
    const rim = new T.DirectionalLight(bright ? 0x9ed6ff : 0xf6ba82, bright ? 2.53 : 1.61);
    const span = Math.max(5.4, w * 0.84, z * 0.84, Art.survey.crown(t) * 0.93);
    key.position.set(9, 15, 13);
    key.castShadow = true;
    const size = view.software ? 768 : 1536;
    key.shadow.mapSize.set(size, size);
    key.shadow.bias = -0.00021;
    key.shadow.normalBias = 0.015;
    Object.assign(key.shadow.camera, {
      left: -span,
      right: span,
      top: span + 2,
      bottom: -span,
      near: 0.1,
      far: 46,
    });
    rim.position.set(-2.9, 3.1, -4);
    scene.add(
      group,
      new T.HemisphereLight(bright ? 0xfff9ee : 0x859ac8, 0xbfa5a5, bright ? 1.72 : 0.73),
      key,
      rim
    );
    const s = (d.stand = { scene, canvas, light: key, frame: 0, observe: new ResizeObserver(request) });
    const context = canvas.getContext("2d");
    const shadow = gl.shadowMap;
    const lengths = new T.Vector3(),
      point = new T.Vector3(),
      bounds = new T.Box3(),
      matrix = new T.Matrix4();
    function paint() {
      s.frame = 0;
      if (s !== d.stand || !canvas.isConnected) return;
      const box = canvas.getBoundingClientRect();
      if (box.width < 1 || box.height < 1) return;
      const scale = Math.min(
        view.software ? 1.48 : Math.max(2, devicePixelRatio),
        2048 / box.width,
        2048 / box.height
      );
      const width = Math.max(1, Math.round(box.width * scale)),
        height = Math.max(1, Math.round(box.height * scale));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      if (gl.domElement.width !== width || gl.domElement.height !== height)
        gl.setSize(width, height, false);
      const azimuth = orbit.a + (target ? group.rotation.y : 0);
      // A fixed orbit radius keeps the overhead view inside the far
      // plane. Orthographic scale comes from the projected bounds below.
      const radius = 26,
        horizontal = Math.cos(orbit.tilt) * radius;
      cam.position.set(
        Math.sin(azimuth) * horizontal,
        Math.sin(orbit.tilt) * radius,
        Math.cos(azimuth) * horizontal
      );
      cam.lookAt(0, 0, 0);
      cam.updateMatrixWorld(true);
      // Fit the actual silhouette instead of a cube around a tall spire.
      if (target) {
        point
          .set(target.x, target.y, target.z)
          .applyMatrix4(group.matrixWorld)
          .applyMatrix4(cam.matrixWorldInverse);
        lengths.setScalar(target.w * 1.38);
      } else {
        bounds.makeEmpty();
        group.traverse((node) => {
          const positions = node.geometry?.attributes.position;
          if (!positions) return;
          matrix.multiplyMatrices(cam.matrixWorldInverse, node.matrixWorld);
          for (let i = 0; i < positions.count; i++) {
            point.fromBufferAttribute(positions, i).applyMatrix4(matrix);
            bounds.expandByPoint(point);
          }
        });
        bounds.getSize(lengths);
        bounds.getCenter(point);
      }
      const h = (Math.max(lengths.y, (lengths.x * height) / width) * 0.56) / orbit.zoom,
        x = (h * width) / height;
      cam.left = point.x - x;
      cam.right = point.x + x;
      cam.top = point.y + h;
      cam.bottom = point.y - h;
      cam.updateProjectionMatrix();
      const before = {
        enabled: shadow.enabled,
        type: shadow.type,
        autoUpdate: shadow.autoUpdate,
        needsUpdate: shadow.needsUpdate,
      };
      try {
        Object.assign(shadow, {
          enabled: true,
          type: T.PCFShadowMap,
          autoUpdate: false,
          needsUpdate: !key.shadow.map,
        });
        gl.render(scene, cam);
        context.clearRect(0, 0, width, height);
        context.drawImage(gl.domElement, 0, 0);
      } finally {
        Object.assign(shadow, before);
      }
    }
    function request() {
      if (!s.frame && s === d.stand) s.frame = requestAnimationFrame(paint);
    }
    let start;
    canvas.onpointerdown = (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      start = { x: e.clientX, y: e.clientY, a: orbit.a, t: orbit.tilt };
      canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove = (e) => {
      if (!start || !canvas.hasPointerCapture(e.pointerId)) return;
      orbit.a = start.a - (e.clientX - start.x) * 0.011;
      orbit.tilt = limit(start.t + (e.clientY - start.y) * 0.0062, 0.071, 1.475);
      request();
    };
    canvas.onlostpointercapture = () => {
      start = null;
    };
    canvas.onwheel = (e) => {
      e.preventDefault();
      e.stopPropagation();
      orbit.zoom = limit(orbit.zoom * Math.pow(1.106, -Math.sign(e.deltaY)), 0.68, 2.42);
      request();
    };
    canvas.ondblclick = () => {
      Object.assign(orbit, target ? close() : initial(t.k, pose.light));
      request();
    };
    s.observe.observe(canvas);
    s.request = request;
    paint();
  }
  function initial(k, light = 0) {
    return { a: 0.52, tilt: k === 0 ? 0.97 : k === 21 ? 0.673 : 0.417, zoom: 1, light };
  }
  return { clear, mount, initial };
})();
