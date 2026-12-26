"use strict";
// An old sounding dial set into the stone. The horizontal inlays are faces,
// not painted cylinders. Each slice keeps one UV field across the paving.
Art.dais = (() => {
  const { Form, alloy, tile, tau } = Art;
  const { sin, cos } = Math;
  const ash = tile(4, 0x474547),
    mortar = tile(4, 0x292629),
    bronze = alloy(0x775236),
    worn = alloy(0xb68852),
    edge = alloy(0xc69c63),
    scorched = alloy(0x372927),
    pitch = alloy(0x211f21),
    enamel = alloy(0x452125);
  const at = (r, a, y) => [r * sin(a), y, r * cos(a)];
  const grain = (v) => [0.5 + v[0] * 0.5, 0.5 + v[2] * 0.5];
  function pedestal(radius) {
    const f = new Form();
    const sweep = (paint, profile) => f.turn(paint, 0, 0, 0, profile, 1, 48);
    const slab = (paint, r, s, a, b, y, light) => {
      const points = [at(r, a, y), at(s, a, y), at(s, b, y), at(r, b, y)];
      f.face(paint, points, points.map(grain), light);
    };
    const circle = (paint, r, s, y, n = 48, gap = 0) => {
      for (let j = 0; j < n; j++) {
        slab(paint, r, s, ((j + gap) * tau) / n, ((j + 1 - gap) * tau) / n, y);
      }
    };
    // A concave bronze moulding separates the iron foot and the rounded
    // stone course above it. The foot stays below the sole contact plane.
    sweep(mortar, [
      [-0.163, 0.946],
      [-0.157, 0.99],
      [-0.141, 1],
      [-0.128, 0.996],
      [-0.117, 0.966],
    ]);
    sweep(bronze, [
      [-0.118, 0.966],
      [-0.111, 0.972],
      [-0.104, 0.972],
      [-0.098, 0.953],
    ]);
    sweep(scorched, [
      [-0.098, 0.953],
      [-0.085, 0.946],
      [-0.069, 0.949],
    ]);
    sweep(worn, [
      [-0.07, 0.949],
      [-0.063, 0.963],
      [-0.055, 0.963],
    ]);
    sweep(ash, [
      [-0.055, 0.963],
      [-0.049, 0.969],
      [-0.032, 0.969],
      [-0.014, 0.951],
      [-0.011, 0.93],
    ]);
    sweep(bronze, [
      [-0.012, 0.93],
      [-0.006, 0.92],
      [-0.006, 0.902],
    ]);
    // Cut individual voussoirs and leave the dark mortar visible at the seams.
    circle(mortar, 0.738, 0.907, -0.012);
    const stone = [0x63605f, 0x53545b, 0x5b585c, 0x676061, 0x5b5653].map((t) => tile(4, t));
    const arc = tau / 48;
    for (let j = 0; j < 48; j++) {
      const a = j * arc,
        b = a + arc;
      const tile = stone[(j * 3 + (j >> 3)) % stone.length];
      slab(tile, 0.738, 0.905, a + 0.003, b - 0.003, -0.009, [0.653, 0.914, 1, 0.823]);
      // A light and a dark facet form each inlaid dog-tooth.
      const cut = j % 3 ? 0.866 : 0.899;
      const wedge = [
        at(0.763, a + 0.007, -0.006),
        at(cut, a + arc * 0.5, -0.005),
        at(0.763, b - 0.007, -0.006),
      ];
      const heel = at(0.79, a + arc * 0.5, -0.005);
      f.face(j % 3 ? bronze : edge, [wedge[0], wedge[1], heel]);
      f.face(j % 3 ? scorched : bronze, [heel, wedge[1], wedge[2]]);
      if (j % 3) continue;
      const peg = a + arc * 0.5;
      // Diamond bosses on the vertical frieze are solid, without rods
      // piercing the stone. Opposite faces catch the warm and cold lights.
      const core = at(0.979, peg, -0.084);
      const rim = [
        at(0.95, peg - 0.042, -0.084),
        at(0.963, peg, -0.117),
        at(0.95, peg + 0.042, -0.084),
        at(0.963, peg, -0.053),
      ];
      for (let k = 0; k < 4; k++) f.face(k < 2 ? bronze : worn, [rim[k], rim[(k + 1) % 4], core]);
    }
    circle(worn, 0.732, 0.749, -0.005);
    circle(pitch, 0.678, 0.735, -0.009);
    circle(enamel, 0.682, 0.728, -0.006, 48, 0.061);
    circle(bronze, 0.664, 0.679, -0.006);
    // A grey centre preserves the colour judgement of dyes and weapons.
    const field = tile(4, 0x777372);
    for (let j = 0; j < 48; j++) {
      const pts = [[0, -0.009, 0], at(0.671, j * arc, -0.009), at(0.671, (j + 1) * arc, -0.009)];
      f.face(field, pts, pts.map(grain), [0.56, 0.961, 0.961]);
    }
    circle(scorched, 0.493, 0.509, -0.007);
    circle(bronze, 0.496, 0.502, -0.005);
    for (let j = 0; j < 16; j++) {
      const a = (j * tau) / 16;
      const tip = at(j % 2 ? 0.468 : 0.64, a, -0.003);
      const heel = at(0.28, a, -0.003);
      f.face(scorched, [heel, at(0.336, a - 0.082, -0.002), tip]);
      f.face(bronze, [heel, tip, at(0.336, a + 0.082, -0.002)]);
    }
    const stand = f.bake();
    // Scale the local mesh directly. The fall viewer independently widens
    // its root transform to carry a prone creature or an unfolded wing.
    stand.children.forEach((m) => m.geometry.scale(radius, radius, radius));
    return stand;
  }
  // Sample the actual studio lights after applying the portrait setup.
  // Returning to the first stop restores those precise RGB values.
  const names = ["原光", "炉火", "月光"];
  function lights(scene) {
    const spots = scene.children.filter((o) => o.isDirectionalLight);
    const sky = scene.children.find((o) => o.isHemisphereLight);
    const original = [...spots, sky].map((light) => ({
      light,
      color: light.color.clone(),
      ground: light.groundColor?.clone(),
      position: light.position.clone(),
      power: light.intensity,
    }));
    function apply(mode) {
      for (const { light, color, ground, position, power } of original) {
        light.color.copy(color);
        if (ground) light.groundColor.copy(ground);
        light.intensity = power;
        light.position.copy(position);
      }
      if (!mode) return;
      const [key, rim, bounce] = spots;
      const warm = mode === 1;
      if (warm) {
        // Low copper key across the tooling, blue rim on the cloth.
        key.color.set(0xffab63);
        key.position.set(-5.7, 1.6, 4.1);
        key.intensity = 3.47;
        rim.color.set(0x719bcd);
        rim.position.set(3.1, 4.16, -5.45);
        rim.intensity = 2.17;
        sky.color.set(0xbeb3af);
        sky.groundColor.set(0x90401e);
        sky.intensity = 1.05;
      } else {
        key.color.set(0xc4d9ff);
        key.position.set(4.87, 5.94, 3.2);
        key.intensity = 2.97;
        rim.color.set(0xc5f7ff);
        rim.position.set(-4.15, 3.32, -4.7);
        rim.intensity = 3.93;
        sky.color.set(0x96bdea);
        sky.groundColor.set(0x614e56);
        sky.intensity = 1.23;
      }
      if (bounce) {
        bounce.position.x = warm ? 2.64 : -2.64;
        bounce.color.set(warm ? 0xeccaad : 0xabceff);
        bounce.intensity = 0.354;
      }
    }
    return apply;
  }
  // The actor's origin is at the feet. Bias the shadow frustum upward
  // to include the crest and polearm without dimming the rim and bounce.
  function cast(renderer, scene, quality) {
    const source = scene.children.find((child) => child.isDirectionalLight);
    if (!source) return;
    const shadow = source.shadow;
    const side = Math.min(renderer.capabilities.maxTextureSize, quality === "fine" ? 2048 : 1024);
    const was = renderer.shadowMap.enabled;
    const mode = renderer.shadowMap.type;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = Art.T.PCFSoftShadowMap;
    source.castShadow = true;
    shadow.mapSize.set(side, side);
    shadow.intensity = 0.7;
    shadow.normalBias = 0.008;
    shadow.bias = -0.00029;
    Object.assign(shadow.camera, { left: -2.55, right: 2.55, top: 3.72, bottom: -1.38, near: 0.2, far: 15 });
    shadow.camera.updateProjectionMatrix();
    return () => {
      source.castShadow = false;
      renderer.shadowMap.enabled = was;
      renderer.shadowMap.type = mode;
      shadow.dispose();
    };
  }
  // Render the same camera into a fresh, high-resolution PNG. Copy the
  // actual frame before awaiting the background decode. The user may
  // return to play, change light or inspect another item in the meantime.
  async function plate(renderer, scene, camera, pedestal, light, cutout) {
    const surface = renderer.domElement;
    const w = surface.width,
      h = surface.height;
    const max = Math.min(3072, renderer.capabilities.maxTextureSize);
    const scale = Math.min(max / Math.max(w, h), Math.sqrt(5_242_880 / (w * h)));
    const image = document.createElement("canvas");
    image.width = Math.max(1, Math.floor(w * scale));
    image.height = Math.max(1, Math.floor(h * scale));
    const ctx = image.getContext("2d");
    if (!ctx || renderer.getContext().isContextLost()) throw Error("Studio unavailable");
    const base = pedestal.visible;
    const contacts = [];
    if (cutout && scene)
      scene.traverseVisible((o) => {
        if (o.userData.floorContact) contacts.push(o);
      });
    try {
      if (cutout) pedestal.visible = false;
      for (const o of contacts) o.visible = false;
      renderer.setSize(image.width, image.height, false);
      renderer.render(scene, camera);
      if (renderer.getContext().isContextLost()) throw Error("Studio interrupted");
      ctx.drawImage(surface, 0, 0, image.width, image.height);
    } finally {
      pedestal.visible = base;
      for (const o of contacts) o.visible = true;
      renderer.setSize(w, h, false);
    }
    if (!cutout) {
      const background = new Image();
      background.src = "assets/frost/vestry.webp";
      await background.decode();
      mount(ctx, image.width, image.height, background, light);
    }
    return new Promise((resolve, reject) =>
      image.toBlob((blob) => (blob ? resolve(blob) : reject(Error("Studio PNG export failed"))), "image/png"),
    );
  }
  function mount(ctx, w, h, background, light) {
    // Match the window's ambient tint behind the metal. Keep the pixels
    // from the physically lit portrait, excluding gauges, labels and frame.
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    if (light) {
      const x = light === 1 ? 0 : w,
        y = h * (light === 1 ? 0.66 : 0.15);
      const lamp = ctx.createRadialGradient(x, y, 0, x, y, Math.hypot(w, h) * 0.72);
      lamp.addColorStop(0, light === 1 ? "#ac431e52" : "#5377a161");
      lamp.addColorStop(1, "#0e182700");
      ctx.fillStyle = lamp;
      ctx.fillRect(0, 0, w, h);
    }
    const shade = ctx.createLinearGradient(0, h, 0, 0);
    shade.addColorStop(0, "#0908087a");
    shade.addColorStop(0.14, "#09080800");
    shade.addColorStop(0.72, "#120d0b0f");
    shade.addColorStop(1, "#08050535");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(background, 0, 0, w, h);
    ctx.fillStyle = "#101414";
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  return { pedestal, lights, names, plate, cast };
})();
