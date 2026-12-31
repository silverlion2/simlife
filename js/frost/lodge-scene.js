"use strict";
// Reuse the model stand's WebGL context. Each lot gets one scene; moving
// a stool updates its matrix, not the room, fire or articulated armour.
Art.lodgeScene = (() => {
  const { T, pi } = Art,
    L = FrostLodge,
    K = Art.lodgeKit;
  const { sin, cos, max, min, abs } = Math;
  const clamp = (x, a, b) => max(a, min(x, b));
  const pitch = pi / 2;
  const ground = new T.Plane(new T.Vector3(0, 1, 0), 0);
  const turn = (r) => pitch * r;
  function grid() {
    const w = L.width * L.cell,
      h = L.depth * L.cell;
    const pts = [];
    for (let i = 1; i < L.width; i++) {
      const x = i * L.cell - w / 2;
      pts.push(x, 0.048, -h / 2, x, 0.048, h / 2);
    }
    for (let i = 1; i < L.depth; i++) {
      const z = i * L.cell - h / 2;
      pts.push(-w / 2, 0.048, z, w / 2, 0.048, z);
    }
    const lines = new T.BufferGeometry();
    lines.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
    return new T.LineSegments(
      lines,
      new T.LineBasicMaterial({ color: 0xfff0bd, opacity: 0.31, transparent: true, depthWrite: false })
    );
  }
  const marker = () => {
    const plate = new T.Group(),
      mat = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.34 });
    const tint = new T.Mesh(new T.PlaneGeometry(0.97, 0.97), mat);
    tint.rotation.x = -pitch;
    const trim = new T.MeshBasicMaterial({
      depthWrite: false,
      depthTest: false,
      transparent: true,
      opacity: 0.87,
    });
    for (const sign of [-1, 1]) {
      for (const d of [-1, 1]) {
        const a = new T.Mesh(new T.BoxGeometry(0.193, 0.026, 0.036), trim),
          b = new T.Mesh(new T.BoxGeometry(0.036, 0.026, 0.181), trim);
        a.position.set(sign * 0.386, 0.041, d * 0.47);
        b.position.set(sign * 0.47, 0.041, d * 0.386);
        a.renderOrder = b.renderOrder = 10;
        plate.add(a, b);
      }
    }
    const arrow = new T.Mesh(new T.ConeGeometry(0.074, 0.145, 3), trim);
    arrow.rotation.x = pitch;
    arrow.position.set(0, 0.041, 0.521);
    arrow.renderOrder = 11;
    plate.add(tint, arrow);
    plate.visible = false;
    return { plate, mat, trim };
  };
  function put(group, a) {
    const { x, z } = L.center(a);
    group.position.set(x, 0, z);
    group.rotation.y = turn(a.r);
  }
  function refit(gl, dirty = true) {
    const s = gl.shadowMap;
    s.enabled = true;
    s.type = T.PCFShadowMap;
    s.autoUpdate = false;
    if (dirty) s.needsUpdate = true;
  }
  function create(view, root, t) {
    view.studio ??= new T.WebGLRenderer({ antialias: true, alpha: true });
    const gl = view.studio,
      canvas = gl.domElement;
    const old = {
      size: gl.getSize(new T.Vector2()),
      density: gl.getPixelRatio(),
      shadows: Object.fromEntries(
        ["enabled", "type", "autoUpdate", "needsUpdate"].map((k) => [k, gl.shadowMap[k]])
      ),
    };
    gl.setPixelRatio(1);
    root.append(canvas);
    const scene = new T.Scene(),
      camera = new T.OrthographicCamera(-5, 5, 5, -5, 0.08, 66);
    const eyes = new T.PerspectiveCamera(69, 1, 0.032, 48);
    const point = new T.Vector3(),
      ray = new T.Raycaster();
    const lights = {
      main: new T.HemisphereLight(0xffedd8, 0xba9982, 1.724),
      key: new T.DirectionalLight(0xffdb9e, 1.535),
      rim: new T.DirectionalLight(0xffe4c3, 0.643),
      fire: new T.PointLight(0xff7d31, 11, 6.6, 1.75),
      window: new T.PointLight(0xb8d7ff, 8, 5.2, 1.9),
      lamp: new T.PointLight(0xffb252, 6, 4.64, 1.85),
    };
    const sun = lights.key;
    sun.position.set(-4.41, 7.1, 3.331);
    sun.castShadow = true;
    const edge = view.software ? 1024 : 2048;
    sun.shadow.mapSize.set(edge, edge);
    Object.assign(sun.shadow.camera, {
      near: 0.61,
      far: 22,
      left: -5.52,
      right: 5.52,
      top: 5.52,
      bottom: -5.52,
    });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -0.00043;
    sun.shadow.normalBias = 0.012;
    lights.rim.position.set(2.83, 2.88, -3.67);
    lights.window.position.set(-3.77, 1.969, 0.906);
    lights.fire.position.set(0, 0.687, 1.026 - K.D * 0.5);
    const background = new T.Color(0x101e25);
    const lattice = grid(),
      mark = marker(),
      sparks = K.coals(),
      roof = K.rafters();
    scene.add(...Object.values(lights), sun.target, lattice, mark.plate, sparks.group, roof);
    const s = view.game.s;
    const u = {
      mode: "table",
      showGrid: true,
      angle: 0.204,
      tilt: 0.832,
      zoom: 1,
      dirty: true,
      mood: view.mood ?? 0,
      lights,
      gl,
      scene,
      canvas,
      camera,
      eyes,
      objects: [],
      walls: [],
      t,
      feet: null,
      guest: null,
      seat: null,
      dialogue: false,
      pageTurn: 0,
      portrait: false,
      shot: false,
      plan: null,
      time: 0,
      shadow: true,
      tick: 0,
    };
    const remove = (node) => {
      if (node) Art.release(node);
    };
    function swap(key, object) {
      remove(u[key]);
      u[key] = object;
      scene.add(object);
    }
    function reset() {
      if (u.mode === "inside") {
        u.feet = { x: 0, z: 2.572, h: 1.518, yaw: 0, pitch: -0.084, angle: 0, pace: 0, stride: 0, fov: 69 };
      } else {
        Object.assign(u, { angle: 0.204, tilt: 0.832, zoom: 1 });
      }
      u.dirty = u.shadow = true;
    }
    function light(index) {
      u.mood = index;
      const day = index === 1,
        night = index === 2;
      lights.main.color.setHex(night ? 0xa0b8eb : day ? 0xfff5ed : 0xffeccf);
      lights.main.groundColor.setHex(night ? 0xa4817e : day ? 0xd2b097 : 0xcfa586);
      lights.main.intensity = night ? 0.982 : day ? 1.812 : 1.41;
      sun.color.setHex(night ? 0x9cc4ff : day ? 0xfff1d4 : 0xffbb79);
      sun.intensity = night ? 0.69 : day ? 2.062 : 1.54;
      lights.rim.color.setHex(night ? 0x94bbff : day ? 0xc9e2ff : 0xffdfbb);
      lights.rim.intensity = night ? 0.56 : day ? 0.82 : 0.64;
      lights.window.intensity = night ? 5.42 : day ? 11.4 : 7.48;
      lights.window.color.setHex(night ? 0x88bdff : day ? 0xfbeecf : 0xffc087);
      lamps();
      walls();
    }
    function lamps() {
      const lamp = u.plan?.items.find((a) => a.k === 7);
      // Keep light counts constant across edits, including on software GL.
      lights.lamp.intensity = lamp ? (u.mood === 2 ? 7.1 : 3.5) : 0;
      if (lamp) {
        const q = L.center(lamp);
        lights.lamp.position.set(q.x, 1.58, q.z);
      }
    }
    function walls() {
      u.walls.forEach(remove);
      u.walls = [0, 1, 2, 3].map((i) => K.wall(u.t, u.plan, i, u.mood));
      scene.add(...u.walls);
      u.dirty = u.shadow = true;
    }
    function fit(a) {
      const model = Art.lodgeDisplay.build(s, a);
      const shadow = Art.shadow((L.long(a.k) ? 2.42 : 1.324) * 0.988, 1.325, 0.778);
      shadow.position.y = 0.046;
      const out = new T.Group();
      out.add(model, shadow);
      out.userData.code = a.k + "/" + a.c;
      return out;
    }
    function apply(next) {
      const previous = u.plan;
      const changed = (i) => !previous || previous.look[i] !== next.look[i];
      u.plan = next;
      if (changed(0)) swap("floor", K.floor(next));
      if (changed(1)) walls();
      if (changed(2)) swap("rug", K.textile(u.t, next));
      if (changed(3)) swap("fireplace", K.hearth(next));
      const picture = next.look[4] >= 4 && next.look[4] < 10 ? FrostGallery.get(s, next.look[4] - 4) : null;
      const clock = FrostClockwork.running(s, next.look[4] - 10);
      if (changed(4) || u.picture !== picture || u.clockActive !== clock) {
        u.clockActive = clock;
        u.picture = picture;
        swap("hanging", K.standard(u.t, s, next));
      }
      const rest = u.objects.slice();
      u.objects = next.items.map((a, i) => {
        const id = rest.findIndex((o) => o.userData.code === a.k + "/" + a.c);
        const obj = id < 0 ? fit(a) : rest.splice(id, 1)[0];
        put(obj, a);
        obj.visible = true;
        obj.userData.seat = i;
        if (!obj.parent) scene.add(obj);
        return obj;
      });
      rest.forEach(remove);
      lamps();
      mark.plate.visible = false;
      if (u.ghost) u.ghost.visible = false;
      u.dirty = u.shadow = true;
    }

    function focus(a = null, valid = true, ghost = false, omit = -1) {
      // Invalidate the cached depth pass on moving or dismissing a preview, even after a failed placement.
      if (u.ghost?.visible || (ghost && valid && a?.at >= 0)) u.shadow = true;
      u.objects.forEach((o, i) => (o.visible = !(ghost && valid && omit === i)));
      if (u.ghost) u.ghost.visible = false;
      if (a && a.at >= 0 && u.mode === "table") {
        mark.plate.visible = true;
        const x = (a.at % L.width) - (L.width - min(L.width - (a.at % L.width), L.wide(a.k, a.r))) * 0.5;
        const z =
          Math.floor(a.at / L.width) -
          (L.depth - min(L.depth - Math.floor(a.at / L.width), L.length(a.k, a.r))) * 0.5;
        mark.plate.scale.set((L.long(a.k) ? 2 : 1) * L.cell, 1, L.cell);
        mark.plate.position.set(x * L.cell, 0.057, z * L.cell);
        mark.plate.rotation.y = turn(a.r);
        mark.mat.color.setHex(valid ? 0x38e8bb : 0xf54232);
        mark.trim.color.setHex(valid ? 0xffe295 : 0xff7964);
        if (ghost && valid) {
          if (!u.ghost || u.ghost.userData.code !== a.k + "/" + a.c) {
            remove(u.ghost);
            u.ghost = fit(a);
            scene.add(u.ghost);
          }
          put(u.ghost, a);
          u.ghost.visible = true;
        }
      } else mark.plate.visible = false;
      u.dirty = true;
    }
    function mode(value) {
      if (value === u.mode) return;
      u.mode = value;
      if (value === "inside" && !u.feet) reset();
      if (value === "inside" && !FrostHearthSeat.walkable(u.plan, u.seat, u.feet.x, u.feet.z)) reset();
      focus();
      u.dirty = u.shadow = true;
    }
    function move(dt, keys) {
      const down = (...cmd) => Number(cmd.some((k) => keys.has(k)));
      if (u.mode !== "inside") return;
      const r = u.feet;
      const a = down("ArrowRight") - down("ArrowLeft"),
        b = down("ArrowUp") - down("ArrowDown");
      if (a || b) {
        r.yaw += a * dt * 1.844;
        r.pitch = clamp(r.pitch + b * dt * 1.29, -1.38, 1.231);
        u.dirty = true;
      }
      const fore = down("KeyW") - down("KeyS"),
        side = down("KeyD") - down("KeyA");
      const len = Math.hypot(fore, side);
      if (!len && r.pace === 0) return;
      const before = { x: r.x, z: r.z };
      const step = (dt * (down("ShiftLeft", "ShiftRight") ? 3.07 : 1.744)) / max(1, len);
      const co = cos(r.yaw),
        si = sin(r.yaw);
      FrostHearthSeat.walk(u.plan, u.seat, r, (fore * si + side * co) * step, (side * si - fore * co) * step);
      const distance = Math.hypot(r.x - before.x, r.z - before.z);
      r.stride += distance * 5.16;
      r.pace += (min(1, distance / max(1e-6, dt * 1.73)) - r.pace) * (1 - Math.exp(-dt * 13));
      if (r.pace < 0.001) r.pace = 0;
      u.dirty = true;
    }
    function orbit(dx, dy) {
      const r = u.feet;
      if (u.mode === "inside") {
        r.yaw -= dx * 0.00527;
        r.pitch = clamp(r.pitch + dy * 0.0041, -1.38, 1.231);
      } else {
        u.angle -= dx * 0.0092;
        u.tilt = clamp(u.tilt + dy * 0.0053, 0.275, 1.569);
      }
      u.dirty = true;
    }
    function zoomBy(dy) {
      if (u.mode === "inside") {
        const r = u.feet;
        r.fov = clamp(r.fov + Math.sign(dy) * 4, 32, 85);
      } else u.zoom = clamp(u.zoom * Math.pow(1.09, -Math.sign(dy)), 0.76, 2.37);
      u.dirty = true;
    }
    function position(w, h, photo = false) {
      const inside = u.mode === "inside";
      const co = cos(u.angle),
        si = sin(u.angle);
      const vis = (node, show) => {
        if (node.visible !== show) {
          node.visible = show;
          u.shadow = true;
        }
      };
      vis(roof, inside);
      // The south wall is unhinged on the turntable, not during the tour.
      u.walls.forEach((o, i) => {
        const near = [co, si, -co, -si][i];
        vis(o, inside || near >= 0.016);
        for (const layer of o.children) {
          if (layer.userData.outside) layer.visible = inside;
          else if (layer.userData.glazing) layer.visible = !inside;
        }
      });
      vis(u.fireplace, inside || co > -0.083);
      vis(u.hanging, !u.dial && (inside || co > -0.083));
      // A tall cabinet can stand just beyond the reserved hearth tile.
      // Keep the inspection camera clear without disturbing editor previews.
      if (inside) for (const obj of u.objects) vis(obj, !u.dial);
      if (u.guest) vis(u.guest.body, !u.dial);
      vis(sparks.group, inside || co > -0.083);
      lattice.visible = !inside && u.showGrid;
      let cam;
      if (inside) {
        cam = eyes;
        const r = u.feet;
        const bob = view.feedback ? r.pace * 0.019 : 0;
        cam.position.set(r.x, r.h + sin(r.stride * 2) * bob, r.z);
        cam.rotation.set(r.pitch, -r.yaw, cos(r.stride) * bob * 0.26, "YXZ");
        cam.fov = r.fov;
        cam.aspect = w / h;
        if (u.dial) Art.dialView.camera(u.dial, cam, w, h, photo);
        else Art.hearthScene.camera(u, cam, w, h, photo);
        cam.near = 0.032 * min(1, 3 / cam.aspect);
        cam.updateProjectionMatrix();
      } else {
        cam = camera;
        const radius = 17.46,
          st = sin(u.tilt),
          ct = cos(u.tilt);
        cam.position.set(si * ct * radius, 0.928 + st * radius, co * ct * radius);
        cam.lookAt(0, 0.928, 0);
        const x = max(4.535, abs(si) * K.D * 0.5 + abs(co) * K.W * 0.5 + 0.458);
        const y = (abs(co) * K.D * 0.5 + abs(si) * K.W * 0.5) * st + ct * 2.091 + 0.594;
        const halfH = max((x * h) / w, y) / u.zoom;
        Object.assign(cam, { left: (-halfH * w) / h, right: (halfH * w) / h, top: halfH, bottom: -halfH });
        cam.updateProjectionMatrix();
      }
      cam.updateMatrixWorld(true);
      return cam;
    }
    function paint(dt = 0, force = false) {
      const width = root.clientWidth,
        height = root.clientHeight;
      if (!width || !height) return;
      const changed = width !== u.width || height !== u.height;
      if (changed) {
        u.width = width;
        u.height = height;
        const scale = min(view.software ? 1.075 : max(1.35, devicePixelRatio), 2304 / width, 1560 / height);
        gl.setSize(Math.round(width * scale), Math.round(height * scale), false);
      }
      u.time += dt;
      u.tick += dt;
      const active = view.feedback !== false && view.feedback !== 0;
      const ticking = active || u.dial?.signal.active || u.dial?.elapsed != null && !u.dial.paused;
      if (!changed && !force && !u.dirty && (!ticking || u.tick < (view.software ? 0.166 : 0.033))) return;
      u.tick = 0;
      const cam = position(width, height);
      if (!u.dial) Art.hearthScene.pose(u, active, cam);
      Art.dialView.pose(u, active);
      const wave = sparks.update(active ? u.time : 0);
      lights.fire.intensity = (u.mood === 1 ? 5.509 : 9.931) * (1 + wave);
      scene.background = u.mode === "inside" ? background : null;
      refit(gl, u.shadow);
      gl.render(scene, cam);
      u.shadow = u.dirty = false;
    }
    function pick(clientX, clientY, objects = true) {
      const box = canvas.getBoundingClientRect();
      const uv = {
        x: (2 * (clientX - box.left)) / box.width - 1,
        y: 1 - (2 * (clientY - box.top)) / box.height,
      };
      if (abs(uv.x) > 1 || abs(uv.y) > 1) return { at: -1, index: -1 };
      ray.setFromCamera(uv, camera);
      const at = ray.ray.intersectPlane(ground, point) ? L.spot(point.x, point.z) : -1;
      if (objects) {
        for (const hit of ray.intersectObjects(u.objects, true)) {
          if (!hit.object.isMesh || hit.object.userData.floorContact) continue;
          let node = hit.object;
          while (node && node.userData.seat === undefined) node = node.parent;
          if (node?.visible) return { at, index: node.userData.seat };
        }
      }
      return { at, index: L.item(u.plan, at) };
    }
    function photo(plate = false) {
      const before = gl.getSize(new T.Vector2());
      const w = root.clientWidth,
        h = root.clientHeight;
      if (!w || !h) return plate ? null : Promise.resolve(null);
      const scale = min((plate ? 1280 : 3840) / w, (plate ? 900 : 2160) / h);
      try {
        gl.setSize(Math.round(w * scale), Math.round(h * scale), false);
        const cam = position(w, h, true);
        if (u.dial) Art.dialView.pose(u, !!view.feedback);
        scene.background = background;
        refit(gl, u.shadow);
        gl.render(scene, cam);
        if (plate) {
          const sheet = document.createElement("canvas");
          sheet.width = canvas.width;
          sheet.height = canvas.height;
          sheet.getContext("2d", { alpha: false }).drawImage(canvas, 0, 0);
          return sheet;
        }
        return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      } finally {
        gl.setSize(before.x, before.y, false);
        u.dirty = true;
      }
    }
    function dispose() {
      remove(scene);
      sun.shadow.dispose();
      canvas.remove();
      Object.assign(gl.shadowMap, old.shadows);
      gl.setPixelRatio(old.density);
      gl.setSize(old.size.x, old.size.y, false);
    }
    apply(FrostBorough.architect.room(t.craft) || L.template(t.permit || 0));
    light(u.mood);
    return Object.assign(u, {
      paint,
      photo,
      dispose,
      move,
      zoomBy,
      pick,
      modeTo: mode,
      light,
      orbit,
      focus,
      apply,
      reset,
    });
  }
  return { create };
})();
