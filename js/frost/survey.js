"use strict";
// Camera, picking and construction marks for the southern quay. Raycasts
// identify the visible facade. Construction always snaps to the ground.
Art.survey = (() => {
  const { T, pi, tau } = Art,
    B = FrostBorough,
    P = Art.parcels;
  const maxH = 136,
    minH = 5.71,
    focusY = 0.99;
  // Highest point above the foundation at each visible grade, including
  // the mill sweep, mast, rooftop instruments and pennants. Residential
  // massing accounts for permanent extensions as well as settlement.
  const heights = [
    [2.34, 2.71], // 街道
    [3.24, 4.65, 5.72, 7.94], // 民居
    [3.31, 4.76, 5.04], // 井亭
    [2.96, 3.07, 4.49], // 街市
    [5.92, 6.32, 6.32], // 谷田
    [3.62, 4.99, 4.99], // 面包窑
    [4.06, 4.06, 4.73], // 渔栈
    [7.85, 10.2, 11.07], // 望火楼
    [5.46, 5.82, 6.18], // 公共浴场
    [8.58, 9.03, 9.48], // 学馆
    [2.89], // 花园
    [3.46, 6.09, 6.09], // 裁缝铺
    [4.57, 4.68, 4.68], // 釉陶窑
    [9.64, 9.64, 9.64], // 远洋商馆
    [8.19, 8.56, 9.85], // 歌剧院
    [7.3, 7.3, 7.3], // 船坞
    [3.49], // 城墙
    [7.61, 7.61], // 城门
    [7.78], // 烽塔
    [8.5, 8.5, 8.5], // 军械坊
    [4.92, 5.93, 7.08], // 常平仓
    [3.91], // 庭院
  ];
  const crown = (t) => t.k === 1 && t.craft
    ? Art.manor.height(t)
    : t.k === 21
      ? B.architect.height(t)
      : heights[t.k][B.deeds.building(t)];
  const clamp = (x, l, h) => Math.max(l, Math.min(x, h));
  const origin = B.shore + (B.height * B.cell) / 2;
  const mouse = new T.Vector2(),
    point = new T.Vector3(),
    floor = new T.Plane(new T.Vector3(0, 1, 0), -P.worldY - 0.067);
  function modifyShadow(v, camera) {
    Object.assign(v.sun.shadow.camera, camera);
    v.sun.shadow.camera.updateProjectionMatrix();
    v.gl.shadowMap.needsUpdate = true;
  }
  function light(d, n) {
    const v = d.view;
    v.cityLight(n);
    if (d.cache) d.cache.key = "";
    const sun = v.sun;
    sun.position.multiplyScalar(2.95);
    sun.position.z += origin;
    sun.target.position.set(0, 0, origin);
    sun.shadow.normalBias = 0.042;
    modifyShadow(v, { left: -45, right: 45, top: 44, bottom: -44, far: 156 });
    v.scene.background = v.scene.fog.color;
    d.dirty = true;
  }
  function enter(d) {
    const v = d.view,
      l = v.sun.shadow.camera;
    d.base = {
      sky: v.scene.background,
      mood: v.mood,
      near: v.scene.fog.near,
      far: v.scene.fog.far,
      target: v.sun.target.position.clone(),
      bias: v.sun.shadow.normalBias,
      shadow: { left: l.left, right: l.right, top: l.top, bottom: l.bottom, far: l.far },
      visible: v.landscape.visible,
      hidden: [],
    };
    v.south = d;
    for (const o of [v.hero, v.ring, v.weather, v.silhouette, v.beam, v.seasonal?.live]) {
      if (o?.visible) {
        d.base.hidden.push(o);
        o.visible = false;
      }
    }
    if (v.backdrop) v.backdrop.hidden = true;
    v.landscape.visible = true;
    Object.assign(v.scene.fog, { near: 119, far: 181 });
    v.ctx.clearRect(0, 0, v.w, v.h);
    d.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 261);
    d.pose = { x: 0, z: origin, a: -0.335, pitch: 0.868, h: 60 };
    d.life = Art.procession.newLife();
    d.veil = new Set();
    d.serial = 0;
    d.follow = false;
    d.lastPixels = -Infinity;
    v.scene.add(d.life);
    light(d, 1);
  }
  function exit(d) {
    const { view: v, base } = d;
    Art.graintrain?.drop?.(d);
    Art.stewards?.drop?.(d);
    Art.storehouse?.drop?.(d);
    Art.hammers?.drop(d);
    for (const o of [d.ghost, d.docks, d.life]) if (o) Art.release(o);
    d.cache?.dispose();
    if (base.ocean) {
      const { mesh, original, sheet } = base.ocean;
      if (mesh.geometry === sheet) mesh.geometry = original;
      sheet.dispose();
    }
    v.south = null;
    if (v.backdrop) v.backdrop.hidden = false;
    v.scene.background = base.sky;
    v.scene.fog.near = base.near;
    v.scene.fog.far = base.far;
    v.landscape.visible = base.visible;
    for (const item of base.hidden) item.visible = true;
    v.sun.target.position.copy(base.target);
    v.sun.shadow.normalBias = base.bias;
    v.cityLight(base.mood);
    modifyShadow(v, base.shadow);
    v.water.key = "";
    v.water.reflection.embankment.value = 0;
    v.water.reflection.perspectiveSea.value = 0;
    v.ctx.clearRect(0, 0, v.w, v.h);
    v.cameraStep(1);
    v.gl.domElement.style.cursor = "";
    v.refreshCity();
  }
  function measures(d) {
    const v = d.view;
    const comparing = d.dialog === "works";
    const panel = d.root.querySelector(comparing ? '[data-name="works"]' : ".sq-panel");
    const bottom = d.root.querySelector(".sq-dock");
    const top = d.root.querySelector(".sq-top");
    const rail = d.root.querySelector(".sq-rail");
    const gutter = d.clean ? 0 : (panel?.offsetWidth || 0) + 24;
    const outlook = comparing && d.root.querySelector(".sq-works-week");
    const foot = d.clean ? 0 : comparing
      ? outlook ? v.h - outlook.offsetTop + 12 : 44
      : (bottom?.offsetHeight || 0) + 19;
    const head = d.clean ? 0 : (top?.offsetHeight || 0) + 15;
    // Pan and zoom share a fixed centre. Reserve the right-hand tools
    // on both sides of that axis, avoiding a shift on the first drag.
    const side = d.clean || comparing ? 33 : (rail?.offsetWidth || 55) + (panel?.offsetLeft || 10) + 5;
    return {
      gutter,
      foot,
      head,
      safeW: Math.max(281, v.w - gutter - 2 * side),
      safeH: Math.max(232, v.h - head - foot - 47),
    };
  }
  function fit(d, range = "all") {
    const { pose: p, view: v } = d;
    let x = 0,
      z = origin,
      w = B.width * B.cell,
      h = B.height * B.cell;
    if ((range === "plan" || range === "works") && d.net) {
      // Keep the landmarks fixed when comparing different sites, even
      // when one candidate extends beyond the current town.
      const proposed = range === "works" && new Set(d.works.report.offers.flatMap(o => o.marks));
      const listed = B.ground.filter((i) => d.net.cells[i] || (proposed && proposed.has(i))).map(B.point);
      const X = listed.map((q) => q.x),
        Z = listed.map((q) => q.z);
      x = (Math.max(...X) + Math.min(...X)) * 0.5;
      z = (Math.max(...Z) + Math.min(...Z)) * 0.5;
      w = Math.max(16, Math.max(...X) - Math.min(...X) + 5.53);
      h = Math.max(16, Math.max(...Z) - Math.min(...Z) + 5.53);
      if (listed.length < 2) {
        z += 7.813;
        w = 25.332;
        h = 22.386;
      }
    }
    const { safeW, safeH } = measures(d);
    const c = Math.abs(Math.cos(p.a)),
      s = Math.abs(Math.sin(p.a)),
      tilt = Math.sin(p.pitch);
    const halfHeight = (h * c + w * s) * tilt;
    const size = Math.max(((w * c + h * s + 1.4) * v.h) / safeW, ((halfHeight + 4.8) * v.h) / safeH);
    // A shallow orbit can place a spire above the map even when every
    // street fits. Use the far corner of the footprint as a conservative
    // bound. Expand only the top of the frame, keeping the near road in
    // view and the original camera unchanged when the skyline fits.
    const alongX = Math.sin(p.a),
      alongZ = Math.cos(p.a),
      up = Math.cos(p.pitch);
    const clearance = (size * safeH) / (2 * v.h);
    let high = clearance;
    for (const { t } of d.net?.sites || []) {
      const q = P.center(t),
        [a, b] = B.sizeOf(t.k, t.r);
      const far = (q.x - x) * alongX + (q.z - z) * alongZ - B.cell * 0.5 * (a * s + b * c);
      high = Math.max(high, (P.worldY + crown(t) - focusY) * up - far * tilt);
    }
    const room = high - clearance;
    const lift = room / (2 * up);
    Object.assign(p, { x, z, h: clamp(size + (room * v.h) / safeH, minH, maxH), lift, frame: null });
    d.follow = false;
    d.fitMode = range;
    position(d);
  }
  // At minimum pitch a wide panorama can look beyond the edge of the
  // harbour mesh. Stretch only the outer four edges, retaining the exact
  // hole under the old city and the scale of every ripple and reflection.
  function offshore(d) {
    const mesh = d.view.water?.sea;
    if (!mesh || !d.base || d.base.ocean) return;
    const original = mesh.geometry,
      sheet = original.clone(),
      { position, uv } = sheet.attributes;
    const bounds = new T.Box3().setFromBufferAttribute(position);
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        z = position.getZ(i);
      if (x === bounds.min.x || x === bounds.max.x) {
        position.setX(i, x * 4);
        uv.setX(i, (uv.getX(i) - 0.5) * 4 + 0.5);
      }
      if (z === bounds.min.z || z === bounds.max.z) {
        position.setZ(i, z * 4);
        uv.setY(i, (uv.getY(i) - 0.5) * 4 + 0.5);
      }
    }
    sheet.computeBoundingBox();
    sheet.computeBoundingSphere();
    d.base.ocean = { mesh, original, sheet };
    mesh.geometry = sheet;
  }
  function position(d) {
    const { view: v, pose: p, camera: cam } = d;
    const { gutter, foot, head, safeW, safeH } = measures(d);
    if (p.frame) {
      const t = d.net.cells[p.frame.at];
      let diameter = 9.612;
      if (p.frame.k && t?.k === p.frame.k && t.at === p.frame.at) {
        // The diagonal of the built volume fits every orbit and pitch.
        // Re-evaluate on a resize, an upgrade or a change of residents.
        const height = crown(t),
          [w, h] = B.sizeOf(t.k, t.r);
        diameter = Math.max(6.92, Math.hypot(w * B.cell, h * B.cell, height) + 0.37);
        p.lift = P.worldY + height * 0.5 - focusY;
      } else if (p.frame.k) p.frame = null;
      if (p.frame && !d.clean) p.h = (diameter * v.h) / Math.min(safeW, safeH);
    }
    p.x = clamp(p.x, -33.3, 33.3);
    p.z = clamp(p.z, 28.312, 91.47);
    p.h = clamp(p.h, minH, maxH);
    p.pitch = clamp(p.pitch, 0.261, 1.486);
    const w = (p.h * v.w) / v.h,
      dx = (0.5 * (v.w + gutter)) / v.w,
      dy = (0.5 * (v.h + head - foot)) / v.h + ((p.lift || 0) * Math.cos(p.pitch)) / p.h;
    Object.assign(cam, { left: -w * dx, right: w * (1 - dx), top: p.h * dy, bottom: -p.h * (1 - dy) });
    // At a grazing angle the bottom of the near plane formerly dipped
    // beneath the sea, cutting a straight grey band across the picture.
    // Keep that edge above the skyline. Moving an orthographic camera
    // along its own axis preserves the crop and ground picking. Carry
    // the fog interval along by the same amount to preserve visibility.
    const tilt = Math.sin(p.pitch),
      up = Math.cos(p.pitch);
    const arm = Math.max(92, (12 - cam.bottom * up) / tilt),
      back = arm * up;
    if (v.scene?.fog) Object.assign(v.scene.fog, { near: arm + 27, far: arm + 89 });
    cam.far = arm + 169;
    cam.updateProjectionMatrix();
    const reach = Math.hypot(Math.max(-cam.left, cam.right), (Math.max(cam.top, -cam.bottom) + 1.2) / tilt);
    if (reach + Math.hypot(p.x, p.z) > 320) offshore(d);
    cam.position.set(p.x + back * Math.sin(p.a), focusY + arm * tilt, p.z + back * Math.cos(p.a));
    cam.lookAt(p.x, focusY, p.z);
    cam.updateMatrixWorld(true);
    d.reflection = ["south", p.a.toFixed(4), p.pitch.toFixed(4), d.serial].join("/");
    d.dirty = true;
    d.viewport = v.w + "/" + v.h;
    d.frameKey = [d.reflection, p.x, p.z, p.h, v.mood, d.viewport, dx, dy].join("/");
  }
  function project(d, x, z, y = P.worldY + 0.107) {
    const v = d.view;
    point.set(x, y, z).project(d.camera);
    return { x: (v.w * (1 + point.x)) / 2, y: (v.h * (1 - point.y)) / 2 };
  }
  function ground(d, x, y) {
    const { view: v, camera } = d;
    mouse.set((2 * x) / v.w - 1, 1 - (2 * y) / v.h);
    v.cast.setFromCamera(mouse, camera);
    const p = v.cast.ray.intersectPlane(floor, point);
    return p ? { x: p.x, z: p.z } : null;
  }
  function lot(d, x, y, face = false) {
    const p = ground(d, x, y);
    if (face) {
      const hit = d.view.cast.intersectObject(d.docks, true).find((h) => !h.object.material.transparent);
      const owner = hit?.object.userData;
      const i = owner?.lot ?? owner?.owners?.[hit.face.a];
      if (B.land(i)) return i;
    }
    if (!p) return -1;
    const j = B.index(Math.round(p.x / B.cell + 8), Math.floor((p.z - B.shore) / B.cell));
    return B.land(j) ? j : -1;
  }
  function zoom(d, n, x, y) {
    d.fitMode = "";
    d.pose.frame = null;
    const p = d.pose,
      origin = Number.isFinite(x) ? ground(d, x, y) : null;
    p.h = clamp(p.h * Math.exp(n * 0.182), minH, maxH);
    position(d);
    if (origin) {
      const q = ground(d, x, y);
      if (q) {
        p.x += origin.x - q.x;
        p.z += origin.z - q.z;
        position(d);
      }
    }
  }
  function pan(d, dx, dy) {
    const p = d.pose,
      c = Math.cos(p.a),
      s = Math.sin(p.a);
    p.x += dx * c + (dy * s) / Math.sin(p.pitch);
    p.z += (dy * c) / Math.sin(p.pitch) - dx * s;
    p.frame = null;
    if (p.lift) {
      // Return the orbit centre to the street plane, keeping the same
      // point under the cursor. Delay this at the outer edge of the map.
      const offset = p.lift / Math.tan(p.pitch);
      const x = p.x - offset * s,
        z = p.z - offset * c;
      if (Math.abs(x) < 33.3 && z > 28.312 && z < 91.47) Object.assign(p, { x, z, lift: 0 });
    }
    d.follow = false;
    d.fitMode = "";
    position(d);
  }
  function orbit(d, da, dp = 0) {
    d.pose.a = (d.pose.a + da) % tau;
    d.pose.pitch = clamp(d.pose.pitch + dp, 0.261, 1.486);
    if (d.fitMode) fit(d, d.fitMode);
    else position(d);
  }
  function focus(d, at, detail = false) {
    const t = d.net.cells[at];
    const p = t ? P.center(t) : B.point(at);
    d.follow = false;
    d.fitMode = "";
    d.pose.x = p.x;
    d.pose.z = p.z;
    // Keep the centre of the selected volume on the orbit axis. The
    // bridge approach retains its longer view into the old harbour.
    d.pose.lift = 0;
    d.pose.frame = detail ? { at: t?.at ?? at, k: t?.k ?? 0 } : null;
    if (detail) {
      d.pose.pitch = 0.613;
      if (!t?.k) d.pose.z -= 1.234;
    } else d.pose.h = Math.min(36, d.pose.h);
    position(d);
  }
  function obstructing(d) {
    const hide = new Set(),
      p = d.pose;
    if (d.clean || !d.cut || p.pitch > 1.294 || !B.land(d.selected)) return hide;
    const t = d.net.cells[d.selected];
    const focus = t ? P.center(t) : B.point(d.selected);
    const c = Math.cos(p.a),
      s = Math.sin(p.a);
    const halfSpan = t ? B.cell * 0.436 * (1 + (B.sizeOf(t.k, t.r)[0] - 1) * 0.61) : 0.813;
    if (t?.k) {
      // The entrance towers also interrupt a low inspection of the
      // first street. The address of the bridgehead is reserved for
      // this cut, since it can hold only a road, never a house.
      const dz = B.shore - 0.65 - focus.z;
      const x = -focus.x * c - dz * s,
        z = dz * c - focus.x * s;
      const edge = z - 2.82 * Math.abs(s) - 0.75 * Math.abs(c);
      if (
        z > 1.23 &&
        Math.abs(x) < halfSpan + 2.87 * Math.abs(c) + 0.98 * Math.abs(s) &&
        edge * Math.tan(p.pitch) < 5.03
      )
        hide.add(B.gate);
    }
    for (const l of d.net.sites) {
      if (l.t === t) continue;
      // Narrow pole tops need framing but do not conceal a neighbour.
      const roof = crown(l.t) * 0.91;
      const a = P.center(l.t),
        dx = a.x - focus.x,
        dz = a.z - focus.z;
      const x = dx * c - dz * s,
        z = dz * c + dx * s;
      if (z < 1.231) continue;
      const [w, h] = B.sizeOf(l.t.k, l.t.r);
      const radius = B.cell * 0.417 * (Math.abs(s) * h + Math.abs(c) * w);
      if (Math.abs(x) > radius + halfSpan) continue;
      const behind = Math.max(0.583, z - B.cell * 0.296 * (Math.abs(s) * w + Math.abs(c) * h));
      if (roof > behind * Math.tan(p.pitch) + 0.473) hide.add(l.at);
    }
    return hide;
  }
  function update(d, force = false) {
    const v = d.view,
      veil = obstructing(d),
      key = [...veil].join(",");
    if (force || key !== d.mask) {
      d.mask = key;
      d.veil = veil;
      const before = d.docks?.userData.version;
      d.docks = P.assemble(d.q.tiles, d.season, d.docks, { keels: d.b.keels, veil, network: d.net });
      if (!d.docks.parent) v.landscape.add(d.docks);
      if (before !== d.docks.userData.version) {
        d.serial++;
        v.gl.shadowMap.needsUpdate = true;
        position(d);
      }
    }
    const focus = d.mask + "/" + d.selected + "/" + d.path + "/" + (d.dispatch?.to ?? -1);
    if (!d.sally && (force || d.lifeKey !== focus)) {
      d.lifeKey = focus;
      d.life.userData.update(
        d.net,
        d.work,
        d.selected,
        d.veil,
        v.software ? 7 : v.quality === "fast" ? 11 : 17,
        d.path,
        d.dispatch,
      );
      d.dirty = true;
    }
  }
  function ghost(d) {
    const state = d.preview,
      subject = state?.subject,
      v = d.view;
    if (!subject?.k || d.clean || !B.land(subject.at) || v.software) {
      if (d.ghost) d.ghost.visible = false;
      return;
    }
    // A new lot can change the house infill, field or garden. Rotating
    // the same model only changes its transform. Shipyards follow work
    // on the hull even if the cursor has stayed on the same cell.
    const seed = [1, 4, 10].includes(subject.k) ? subject.at : subject.k === 15 ? d.b.keels : 0;
    const key = [subject.k, subject.l, subject.c, subject.h, Number(!!state.error), d.season, seed,subject.loaves,subject.brine,subject.ale,subject.craft,subject.permit].join("/");
    if (d.ghostKey !== key) {
      if (d.ghost) Art.release(d.ghost);
      const obj = P.fitting(subject, d.season, d.b.keels, true);
      obj.traverse((m) => {
        if (!m.isMesh) return;
        const mat = m.material;
        mat.color.set(state.error ? 0xff5445 : 0x95fff2);
        mat.transparent = true;
        mat.opacity = 0.59;
        mat.depthWrite = false;
        mat.userData.sharedMap = true;
        m.castShadow = false;
        m.renderOrder = 9;
      });
      d.ghost = obj;
      d.ghostKey = key;
      v.scene.add(obj);
    }
    const p = P.center(subject);
    d.ghost.visible = true;
    d.ghost.position.set(p.x, P.worldY + 0.073, p.z);
    d.ghost.rotation.y = subject.r * pi * 0.5;
  }
  const copper = "#f4d692",
    jade = "#66f5ca",
    blue = "#7acbff",
    coral = "#ff8261";
  const tones = { 2: "#77ddff", 3: "#ffd681", 7: "#ff8562", 8: "#9af2d5", 9: "#a3abff", 14: "#f6aafa",20:"#91ebba" };
  function marks(d) {
    const v = d.view,
      ctx = v.ctx;
    ctx.clearRect(0, 0, v.w, v.h);
    if (d.sally) return FrostSallyMarks.paint(d);
    if (d.clean || !d.net) return;
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    const p = d.pose,
      net = d.net,
      work = d.work;
    const tint = (i, paint, fill = 0.13, line = 1, pad = 0.07) => {
      if (!B.land(i)) return;
      const c = B.point(i),
        span = B.cell * (0.5 - pad);
      ctx.beginPath();
      for (const [dx, dz] of [
        [-1, -1],
        [-1, 1],
        [1, 1],
        [1, -1],
      ]) {
        const q = project(d, c.x + dx * span, c.z + dz * span);
        ctx.lineTo(q.x, q.y);
      }
      ctx.closePath();
      ctx.strokeStyle = paint;
      ctx.fillStyle = paint;
      if (fill) {
        ctx.globalAlpha = fill;
        ctx.fill();
      }
      if (line) {
        ctx.globalAlpha = 0.84;
        ctx.lineWidth = line;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };
    const annotated = [];
    const tag = (x, y, s, color, compact = false) => {
      if (x < 0 || x > v.w || y < 0 || y > v.h) return;
      ctx.font = "bold 12px Microsoft YaHei,sans-serif";
      ctx.textAlign = "center";
      const w = ctx.measureText(s).width + 16;
      if (
        compact &&
        ((B.cell * v.h) / d.pose.h < w * 1.43 ||
          annotated.some((a) => Math.abs(x - a.x) < (a.w + w) / 2 + 2 && Math.abs(y - a.y) < 24))
      ) {
        if (s === "已达" || s === "缺" || /^\d+ 人$/.test(s) || s.includes("/")) {
          ctx.beginPath();
          ctx.arc(x, y, 5.5, 0, tau);
          ctx.fillStyle = "#061718f5";
          ctx.fill();
          ctx.lineWidth = 2.42;
          ctx.strokeStyle = color;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(x, y, 1.9, 0, tau);
          ctx.fillStyle = color;
          ctx.fill();
          return;
        }
        if (s.endsWith("%") && Number.parseInt(s) < 78) return;
      }
      if (compact) annotated.push({ x, y, w });
      ctx.beginPath();
      ctx.roundRect(x - w * 0.5, y - 11, w, 21, 5);
      ctx.fillStyle = "#081920f2";
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.fillText(s, x, y + 4.1);
    };
    const comparing = d.dialog === "works";
    const map = comparing ? "" : d.layer;
    if (!comparing && (d.grid || d.mode !== "inspect"))
      for (const i of B.ground) {
        const t = net.cells[i];
        if (!t) tint(i, "#eddba9", 0.028, 0.688, 0.012);
        else if (B.curtain.road(t) && d.mode === "place" && d.k === 0) tint(i, jade, 0.074, 0.89, 0.013);
      }
    if (d.q.changed) {
      for (const i of d.q.altered) {
        const t = net.cells[i];
        if (!t) tint(i, coral, 0.117, 1.044, 0.027);
        else for (const j of B.footprint(t.at, t.k, t.r)) tint(j, "#ffe29a", 0.033, 1.017, 0.031);
      }
    }
    const selection = work.by.get(d.selected);
    const rows = selection?.reach;
    if (map === "fort") {
      // These are fixed world coordinates, even when the player orbits.
      ctx.strokeStyle = "#fcd795b8";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 7]);
      for (const col of [5.5, 10.5]) {
        const x = (col - 8) * B.cell, z = B.shore;
        const a = project(d, x, z), b = project(d, x, z + B.height * B.cell);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      for (const i of net.roads) {
        if (i !== B.gate && !net.cells[i].k) tint(i, copper, 0.155, 1.145, 0.026);
      }
    }
    if (map === "road" || rows) {
      for (const i of B.ground) {
        if (!B.curtain.road(net.cells[i])) continue;
        const bad = net.bridge.cost[i] === 32767;
        if (rows && rows[i] <= B.reach(selection.t) * 2) tint(i, tones[selection.t.k] || jade, 0.365, 0.501);
        else if (map === "road") tint(i, bad ? coral : jade, bad ? 0.39 : 0.197, 1, 0.041);
      }
    }
    const heat = (l) => {
      if (map === "fort") {
        if (B.curtain.fort(l.t)) return l.linked ? jade : coral;
        return net.fort?.cover.has(l.at) ? blue : "";
      }
      if (!l.linked) return coral;
      if (B.curtain.fort(l.t) && map !== "road") return "";
      if (map === "road") return l.open ? jade : copper;
      if (map === "fire") return l.t.risk >= 78 ? coral : l.warded || (l.t.k === 7 && l.open) ? jade : copper;
      if (map === "labor") return !B.staffed(l.t) ? "" : l.open ? jade : !l.t.priority ? copper : coral;
      if (map === "home")
        return l.t.k === 1 ? (l.need.length > 0 ? (l.from[2] && !B.supper.short(l) ? copper : coral) : jade) : "";
      const k = Number(map);
      if (k===3 && l.t.k===20) return tones[20];
      if (k === 3 && l.t.k === 1) return B.supper.short(l) ? coral : jade;
      if (k)
        return l.t.k === k
          ? tones[k]
          : l.t.k === 1 || (k === 2 && l.t.k === 8)
            ? l.from[k]
              ? jade
              : coral
            : "";
      return "";
    };
    for (const l of work.stages) {
      const risk = B.danger(l.t);
      const color = comparing ? "" : map ? heat(l) : risk || !l.linked ? coral : "";
      if (color) for (const j of l.taken) tint(j, color, 0.192, 1.37, 0.039);
      if (d.veil.has(l.at)) for (const j of l.taken) tint(j, "#dcbe90", 0.133, 0.763, 0.062);
    }
    function line(way, color, width = 3.1, arrows = false) {
      if (!way.length) return;
      ctx.beginPath();
      const loc = way.map((q) => project(d, q.x, q.z));
      for (const l of loc) ctx.lineTo(l.x, l.y);
      ctx.lineWidth = width + 2.6;
      ctx.strokeStyle = "#071516ba";
      ctx.stroke();
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      if (arrows) {
        ctx.setLineDash([5, 6]);
        ctx.lineDashOffset = -v.t * 18;
      }
      ctx.stroke();
      ctx.setLineDash([]);
      for (const p of [loc[0], loc.at(-1)]) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.735, 0, tau);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = "#072027";
        ctx.lineWidth = 1.23;
        ctx.stroke();
      }
    }
    if (comparing) {
      const o = d.works.pick;
      if (o) {
        const label = (i, text, color) => {
          const pos = B.point(i), at = project(d, pos.x, pos.z);
          const w = 16 + text.length * 12;
          if (!annotated.some(a => Math.abs(at.x-a.x) < (w+a.w)/2+2 && Math.abs(at.y-a.y)<24)) {
            tag(at.x, at.y, text, color);
            annotated.push({x:at.x,y:at.y,w});
          }
        };
        for (const i of o.marks) tint(i, jade, 0.32, 2, 0.026);
        for (const path of o.paths) line(path.map(B.point), blue, 2.4, true);
        for (const op of o.ops) {
          if (op.op === "rise") tint(op.at, blue, 0.21, 2.44, 0.083);
          else if (op.k && op.k !== 1) label(op.at, B.types[op.k].name, jade);
        }
        for (const i of [...o.homes, ...o.sites]) {
          for (const j of net.by.get(i)?.taken || [i]) tint(j, copper, 0.159, 2.4, 0.02);
          label(i, B.address(i), copper);
        }
      }
      ctx.restore();
      return;
    }
    // Special cart trips keep their own dispatch budget and street
    // path. A citizen can be served by a warehouse while off market.
    let relief=false;
    if((selection||map==="3")&&net.stores){
      for(const warehouse of work.stages){
        if(!warehouse.granary)continue;
        for(const run of warehouse.granary.runs){
          const chosen=selection&&(selection.at===warehouse.at||selection.at===run.to)&&(!d.path||d.path===20);
          if(chosen)relief=true;
          if (chosen || map==="3") {
            // A one-tile lane still has two different doorsteps. Follow
            // both curbs and reverse only the trip back from public stores.
            const load=run.way==="load";
            const path=load?run.path.slice().reverse():run.path;
            const way=Art.procession.route(net,{from:warehouse.at,to:run.to,path});
            line(load?way.reverse():way, tones[20],chosen?3.22:2.11,!!chosen);
          }
        }
      }
    }
    if (map && Number(map)) {
      for (const a of work.walks)
        if (a.k === Number(map)) line(Art.procession.route(net, a), tones[a.k], 1.923);
    }
    if (selection) {
      const specific = d.path;
      const routes = d.dispatch
        ? [d.dispatch]
        : work.walks.filter(
            (m) => (m.from === selection.at || m.to === selection.at) && (!specific || specific === m.k),
          );
      // A gate's supply route runs underneath the portcullis. Keep the
      // moving dash on requested layers, off the stone in a bare view.
      if (!routes.length && !relief && selection.linked && (!B.curtain.fort(selection.t) || map || d.path))
        line(selection.walk.map(B.point), copper, 2.311, true);
      for (const m of routes) {
        const way = Art.procession.route(net, m);
        if (m.k === 15) way.reverse();
        line(way, m.to === B.gate ? copper : tones[m.k], 2.959, true);
      }
    }
    for (const l of work.stages) {
      if (!map && l.linked && !B.danger(l.t)) continue;
      const q = P.center(l.t),
        pos = project(d, q.x, q.z, P.worldY + 0.43);
      let text = B.danger(l.t) ? "火情" : !l.linked ? "断路" : "";
      if (!text && map === "labor" && B.staffed(l.t)) text = l.team + "/" + B.staffed(l.t);
      if (!text && map === "home" && l.t.k === 1) text = B.population(l.t) + " 人";
      if (!text && map === "fire" && l.t.k !== 10 && !B.curtain.fort(l.t)) text = l.t.risk + "%";
      if (B.curtain.fort(l.t)) {
        if (!l.linked) text = l.t.k === B.curtain.tower ? "缺墙" : l.t.k === B.curtain.wall ? "缺门" : "断路";
        else if (map === "fort" && l.t.k !== B.curtain.wall)
          text = l.t.k === B.curtain.gate ? B.address(l.at) + " 门" : B.curtain.names[B.curtain.lane(B.xy(l.at)[0])] + " 塔";
      }
      if (!text && Number(map) && l.t.k === Number(map)) text = l.targets.length + " 处";
      if (!text && map==="3" && l.t.k===20) text="存粮 "+B.larder.food(l.t);
      if (!text && map === "3" && l.t.k === 1) {
        const { food, need } = l.plate;
        text = B.supper.short(l)
          ? food ? "缺 " + (need - food) + " 份" : "缺餐"
          : l.from[20] ? "开仓" : "已达";
      }
      if (!text && l.t.k === 1 && Number(map)) text = l.from[Number(map)] ? "已达" : "缺";
      if (text) tag(pos.x, pos.y, text, heat(l) || coral, true);
    }
    if (d.selected >= 0) {
      const t = net.cells[d.selected];
      for (const i of t ? B.footprint(t.at, t.k, t.r) : [d.selected]) tint(i, copper, 0.057, 2.17, 0.016);
    }
    const hover = d.preview;
    if (hover) {
      const color = hover.error ? coral : jade;
      if (hover.route?.length > 1) line(hover.route.map(B.point), blue, 2.48, true);
      for (const i of hover.marks) tint(i, color, 0.26, 2.137, 0.027);
      if (hover.subject?.k && !B.curtain.fort(hover.subject)) {
        const q = P.center(hover.subject);
        const theta = (hover.subject.r * pi) / 2,
          m = B.types[hover.subject.k].d * B.cell * 0.5;
        const front = (a, l) =>
          project(
            d,
            q.x + Math.sin(theta) * a + Math.cos(theta) * l,
            q.z + Math.cos(theta) * a - Math.sin(theta) * l,
          );
        const tri = [front(m + 0.804, 0), front(m - 0.237, 0.638), front(m - 0.237, -0.638)];
        ctx.beginPath();
        for (const p of tri) ctx.lineTo(p.x, p.y);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = "#17393c";
        ctx.stroke();
      }
      const q = B.point(d.hover),
        loc = project(d, q.x, q.z);
      tag(clamp(loc.x, 92, v.w - 109), clamp(loc.y - 21, 91, v.h - 158), hover.error || hover.label, color);
    } else if (d.hover >= 0 && !d.dialog && d.mode === "inspect" && d.hover !== d.selected)
      tint(d.hover, "#ffefd0", 0.118, 1.611, 0.015);
    ctx.restore();
  }
  // On software WebGL the town has far more vertices than its moving
  // parts. Preserve both color and depth. The latter keeps a cart behind
  // a wall, even when the town is served by a cached pass.
  function scenery() {
    const buffer = new T.WebGLRenderTarget(1, 1, {
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
      depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
      colorSpace: T.SRGBColorSpace,
    });
    const surface = new T.ShaderMaterial({
      uniforms: { image: { value: buffer.texture }, depthTex: { value: buffer.depthTexture } },
      depthTest: true,
      depthWrite: true,
      depthFunc: T.AlwaysDepth,
      vertexShader: `varying vec2 xy;
        void main(){xy=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 xy;
        uniform sampler2D image, depthTex;
        void main(){
          gl_FragColor=texture2D(image,xy);
          gl_FragDepth=texture2D(depthTex,xy).x;
          #include <colorspace_fragment>
        }`,
    });
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), surface);
    quad.frustumCulled = false;
    const triangle = new T.Scene(),
      pass = new T.Camera();
    triangle.add(quad);
    const cache = {
      key: "",
      dispose() {
        buffer.dispose();
        quad.geometry.dispose();
        surface.dispose();
      },
      draw(d) {
        const { view: v, camera } = d,
          { gl, scene } = v;
        const size = d.backSize ?? gl.getDrawingBufferSize(new T.Vector2());
        const key = d.frameKey + "/" + size.x + "x" + size.y;
        const moving = d.moving ?? [d.life, ...d.docks.userData.mills.values()];
        if (d.sally && !d.moving && d.docks.userData.trebuchets)
          moving.push(...d.docks.userData.trebuchets.values());
        const lights = scene.children.filter((o) => o.isLight);
        const oldTarget = gl.getRenderTarget(),
          clear = gl.autoClear,
          sky = scene.background,
          mask = camera.layers.mask;
        const visible = moving.filter((o) => o.visible);
        try {
          if (cache.key !== key) {
            buffer.samples = Math.min(
              v.quality === "fast" ? (d.moving ? 0 : 2) : 4,
              gl.capabilities.maxSamples,
            );
            buffer.setSize(size.x, size.y);
            for (const obj of visible) obj.visible = false;
            gl.setRenderTarget(buffer);
            gl.render(scene, camera);
            gl.setRenderTarget(oldTarget);
            for (const obj of visible) obj.visible = true;
            cache.key = key;
          }
          for (const o of moving) o.traverse((obj) => obj.layers.enable(8));
          for (const lamp of lights) lamp.layers.enable(8);
          gl.render(triangle, pass);
          camera.layers.set(8);
          Art.watchfire?.background(v, buffer.texture, size);
          gl.autoClear = false;
          scene.background = null;
          gl.render(scene, camera);
        } finally {
          Art.watchfire?.background(v);
          gl.setRenderTarget(oldTarget);
          gl.autoClear = clear;
          scene.background = sky;
          camera.layers.mask = mask;
          for (const o of moving) o.traverse((obj) => obj.layers.disable(8));
          for (const lamp of lights) lamp.layers.disable(8);
          for (const obj of visible) obj.visible = true;
        }
      },
    };
    return cache;
  }
  function paint(d, dt, force = false) {
    const v = d.view;
    if (d.viewport !== v.w + "/" + v.h) {
      if (d.fitMode) fit(d, d.fitMode);
      else position(d);
    }
    if (d.dirty) update(d);
    const now = performance.now();
    // Overlay gestures remain responsive when Chromium runs without a GPU.
    // Coalesce expensive software readbacks during pan, camera or road drags.
    if (
      v.software &&
      !force &&
      !d.dirty &&
      now - d.lastPixels < (d.sally ? 42 : d.drag || d.dialog || d.preview ? 849 : 72)
    ) {
      marks(d);
      return;
    }
    ghost(d);
    const battle = d.sally;
    if (battle) {
      const step = Math.max(0, battle.r.time - battle.paintTime);
      battle.paintTime = battle.r.time;
      Art.breaches.step(d, battle.r, step);
      Art.trebuchet?.step(d, battle.r, step);
      Art.watchfire?.step(v, d);
      Art.pennon.step(d, battle.r, step);
      Art.invaders.step(d, battle.r, step);
      Art.levies.step(d, battle.r, step);
    } else {
      Art.watchfire?.step(v, d);
      d.life.userData.advance(dt, v.t, d.camera, d.docks);
      Art.hammers?.step(d, dt, v);
      Art.storehouse?.step?.(d,dt,v);
      Art.stewards?.step?.(d,dt,v);
      Art.graintrain?.step?.(d,dt,v);
    }
    v.seaTime.value = v.t;
    if (Art.grounds?.time) Art.grounds.time.value = v.t;
    Art.windowlight?.step(v);
    if (v.gate) v.gate.userData.spin(v.t);
    if (v.people?.visible && !v.software) v.people.userData.walk(v.t);
    for (const hub of v.machines.children) Art.automata.advance(hub, v.t);
    v.reflectHarbor();
    if (v.software) (d.cache ??= scenery()).draw(d);
    else v.gl.render(v.scene, d.camera);
    d.lastPixels = performance.now();
    d.dirty = false;
    marks(d);
  }
  return {
    enter,
    exit,
    light,
    update,
    fit,
    position,
    project,
    ground,
    lot,
    zoom,
    pan,
    orbit,
    focus,
    marks,
    paint,
    scenery,
    crown,
    tones,
  };
})();
