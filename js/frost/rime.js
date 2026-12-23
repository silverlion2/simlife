"use strict";
// Frost is an extra pass on the posed armour. Crystal clusters grow from
// exposed vertices and follow those same joints until the ice fractures.
FrostFX.rime = (() => {
  const { T, tau, random } = Art;
  const { sin, cos, min, max, sqrt } = Math;
  const sat = (v) => Math.min(1, Math.max(0, v));
  const V = () => new T.Vector3();
  const ice = FrostDebris;
  let filaments;
  function lace() {
    if (filaments) return filaments;
    const r = random(42167),
      size = 512;
    const tile = document.createElement("canvas");
    tile.width = tile.height = size;
    const c = tile.getContext("2d");
    c.fillStyle = "#000000";
    c.fillRect(0, 0, size, size);
    c.globalCompositeOperation = "lighter";
    c.lineCap = "round";
    // Each six-fold rosette has the same branches repeated at 60 degrees.
    // Tile the outlines, including needles protruding over the edges.
    for (let j = 0; j < 84; j++) {
      const cx = r() * size,
        cy = r() * size,
        a = r() * tau;
      const ray = 11 + 42 * r() ** 2;
      const angle = 0.66 + 0.337 * r();
      const cuts = Array.from({ length: 7 }, (_, k) => [0.126 + 0.11 * k + 0.043 * r(), 0.125 + r() * 0.309]);
      for (const dx of [-size, 0, size])
        for (const dy of [-size, 0, size]) {
          const x = cx + dx,
            y = cy + dy;
          if (x < -ray || x > size + ray || y < -ray || y > size + ray) continue;
          c.save();
          c.translate(x, y);
          c.rotate(a);
          c.beginPath();
          for (let k = 0; k < 6; k++) {
            c.moveTo(0, 0);
            c.lineTo(ray, 0);
            for (const [f, d] of cuts) {
              const s = d * (1 - 0.338 * f) * ray;
              for (const sign of [-1, 1]) {
                const px = f * ray,
                  dx = s * cos(angle),
                  dy = sign * s * sin(angle);
                c.moveTo(px, 0);
                c.lineTo(px + dx, dy);
                c.moveTo(px + dx * 0.57, dy * 0.57);
                c.lineTo(px + dx * 1.037, dy * 0.57);
              }
            }
            c.rotate(tau / 6);
          }
          c.strokeStyle = "rgba(255,0,0,.158)";
          c.lineWidth = 3.1;
          c.stroke();
          c.strokeStyle = "rgba(255,0,0,.821)";
          c.lineWidth = 0.989;
          c.stroke();
          c.restore();
        }
    }
    const image = c.getImageData(0, 0, size, size);
    for (let i = 0; i < image.data.length; i += 4) {
      image.data[i + 1] = Math.floor(255 * r());
      image.data[i + 2] = Math.floor(255 * r() ** 17);
    }
    c.putImageData(image, 0, 0);
    filaments = new T.CanvasTexture(tile);
    filaments.wrapS = filaments.wrapT = T.RepeatWrapping;
    filaments.name = "Frost dendrites";
    return filaments;
  }
  function coating(surface, high) {
    const geom = surface.draw.geometry;
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      polygonOffset: true,
      polygonOffsetFactor: -0.386,
      polygonOffsetUnits: -1,
      uniforms: {
        lace: { value: lace() },
        line: { value: 0 },
        summit: { value: high },
        release: { value: 0 },
      },
      defines: geom.attributes.rest ? { GRAIN: 1 } : {},
      vertexShader: `
      #ifdef GRAIN
      attribute vec3 rest;
      #endif
      varying vec3 crystal;
      varying vec3 facing;
      varying float bright;
      varying float height;
      attribute float finish;
      void main(){
        bright=float(abs(finish-2.)<.01);
        #ifdef GRAIN
        crystal=rest;
        #else
        crystal=position;
        #endif
        facing=normalMatrix*normal;
        height=position.y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      uniform sampler2D lace;
      uniform float summit;
      uniform float line;
      uniform float release;
      varying vec3 crystal;
      varying vec3 facing;
      varying float bright;
      varying float height;
      void main(){
        vec3 n=normalize(facing);
        float incidence=clamp(abs(n.z),0.,1.);
        vec3 seed=crystal*.569;
        vec3 grain=texture2D(lace,seed.xy+vec2(.33,-.73)*seed.z).rgb;
        vec3 detail=texture2D(lace,seed.zy*1.762+seed.x*vec2(.53,.719)+.631).rgb;
        float sprig=max(grain.r,detail.r*.806);
        float crystalHeight=(height/summit)+.053*sin(17.*seed.x+29.*seed.z)+.136*grain.g-.12*sprig;
        float layer=1.-smoothstep(line-.108,line+.085,crystalHeight);
        if(layer<.015)discard;
        float crack=pow(max(0.,1.-abs(crystalHeight-line+.116)*6.13),2.);
        float edge=pow(1.-incidence,2.);
        float shine=pow(abs(dot(n,normalize(vec3(.31,.52,.836)))),8.);
        float bead=grain.b*.47+detail.b*.37;
        float salt=smoothstep(.51,.871,grain.g*.456+detail.g*.296+sprig*.437+bead*.491);
        vec3 blue=mix(vec3(.029,.146,.291),vec3(.316,.748,.929),.51+.36*grain.g-.41*incidence);
        vec3 ice=mix(blue,vec3(.743,.963,1.),clamp(salt*.53+edge*.687+sprig*.718+shine*.405+bead,0.,1.));
        ice+=vec3(.78,1.11,1.23)*(crack*.8+release*sprig*.74+bead*.661);
        float alpha=layer*(.189+salt*.22+edge*.373+sprig*.393+crack*.37+shine*.179);
        alpha*=(1.-.782*bright)*(1.-.197*incidence);
        gl_FragColor=vec4(ice,min(.945,alpha));
        #include <colorspace_fragment>
      }`,
    });
    const shell = new T.Mesh(geom, mat);
    shell.name = "Hoarfrost";
    shell.userData.surfaceCopy = surface.draw;
    shell.frustumCulled = false;
    shell.renderOrder = 1;
    shell.raycast = () => {};
    return shell;
  }
  const U = V().set(0, 1, 0),
    up = V(),
    axis = V(),
    place = V(),
    size = V();
  const rot = new T.Quaternion();
  const inv = new T.Matrix4(),
    basis = new T.Matrix4(),
    matrix = new T.Matrix4();
  // A little hexagonal prism broken off along a single bevel. Its centre
  // of rotation is also the origin of the falling body.
  function prism() {
    const geo = new T.BufferGeometry(),
      points = [],
      colors = [];
    const wall = [],
      cap = [];
    const points3 = [
      [0.12, 0.622, 0.074],
      [0, -0.559, 0],
    ];
    for (let k = 0; k < 6; k++) {
      const a = (k * tau) / 6,
        x = 0.142 * sin(a),
        z = 0.142 * cos(a);
      wall.push([x * 0.861, -0.391, z * 0.861]);
      cap.push([x, 0.197 + 0.078 * cos(a + 0.593), z]);
    }
    const face = (a, b, c, sky) => {
      points.push(...a, ...b, ...c);
      for (const vert of [a, b, c]) {
        const light = (0.65 + vert[1] * 0.731) * sky;
        colors.push(0.058 + light * 0.536, 0.219 + light * 0.614, 0.394 + light * 0.662);
      }
    };
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      face(cap[i], cap[j], points3[0], 1.42);
      face(wall[i], wall[j], cap[i], 0.918);
      face(cap[i], wall[j], cap[j], 0.948);
      face(wall[j], wall[i], points3[1], 0.67);
    }
    geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    geo.userData.corners = points3.concat(wall, cap).flat();
    return geo;
  }
  // Sample outward-facing extrema in cylindrical cells once, at first
  // freeze. Record anchors in joint space. Loose or missing plates do not
  // leave a floating crystal behind.
  function sites(actor, surface, high, fast) {
    const cells = [];
    const { geom, parts } = surface;
    const pos = geom.attributes.position.array,
      nor = geom.attributes.normal.array;
    const rows = fast ? 4 : 7,
      cols = fast ? 7 : 11;
    const rand = random(317 + pos.length);
    for (const part of parts) {
      const end = part.offset + part.p.length;
      const joint = part.joint;
      if (!joint.visible || joint.scale.x < 0.001) continue;
      for (let i = part.offset; i < end; i += 3) {
        const x = pos[i],
          y = pos[i + 1],
          z = pos[i + 2];
        if (y < high * 0.067 || y > high * 1.217 || nor[i + 1] < -0.531) continue;
        const r = x * x + z * z;
        if (r < 0.007) continue;
        const outward = (x * nor[i] + z * nor[i + 2]) / sqrt(r);
        if (outward < 0.163) continue;
        const col = Math.floor(cols * (0.5 + Math.atan2(x, z) / tau)) % cols;
        const row = min(rows - 1, Math.floor((y / high) * rows));
        const index = col + row * cols;
        const value = r * (0.517 + 0.313 * outward + 0.212 * nor[i + 1]);
        if (!cells[index] || value > cells[index].value) cells[index] = { part, i, value };
      }
    }
    const sorted = cells
      .filter(Boolean)
      .map((o) => ({ ...o, score: rand() }))
      .sort((a, b) => a.score - b.score);
    const result = [];
    const width = high * 0.037;
    for (const { part, i } of sorted) {
      const x = pos[i],
        y = pos[i + 1],
        z = pos[i + 2];
      if (result.some((o) => (x - o.x) ** 2 + (y - o.y) ** 2 + (z - o.z) ** 2 < width * width)) continue;
      const joint = part.joint;
      const n = up.fromArray(nor, i).normalize();
      n.y = max(0.234, n.y + 0.602);
      if (rand() < 0.139) n.y = -0.871;
      // Convert the shard placement into the coordinates of its bone.
      inv.copy(joint.matrixWorld).invert().multiply(actor.matrixWorld);
      const len = (0.033 + 0.062 * rand()) * min(3.22, max(1.56, high));
      const count = rand() < 0.39 ? 3 : 2;
      for (let k = 0; k < count; k++) {
        const d = len * (k === 0 ? 1 : 0.39 + 0.401 * rand());
        axis.copy(n);
        if (k) {
          const spin = (k * 2 - 3) * 1.431;
          axis.x += spin * n.z + 0.27 * rand();
          axis.z -= spin * n.x;
          axis.y += rand() - 0.53;
        }
        axis.normalize();
        place.set(x, y, z).addScaledVector(axis, 0.296 * d);
        size.set(d, d, d);
        rot.setFromUnitVectors(U, axis);
        const local = new T.Matrix4().compose(place, rot, size).premultiply(inv);
        result.push({ matrix: local, x, y, z, joint, height: y / high });
      }
      if (result.length >= (fast ? 19 : 51)) break;
    }
    return result;
  }
  function build(actor, high, fast, time) {
    const surface = actor.userData.hitSurface;
    const shell = coating(surface, high);
    actor.updateWorldMatrix(true, true);
    const points = sites(actor, surface, high, fast);
    const bloom = crystals(points.length);
    actor.add(shell, bloom);
    return { shell, bloom, points, time };
  }
  // Coat each facet with a changing band of reflected light. Thin
  // internal fissures use local coordinates so they tumble with the chip.
  function glaze(shader) {
    shader.vertexShader =
      "varying vec3 vShard;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vShard=position;");
    shader.fragmentShader =
      "varying vec3 vShard;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec3 eye=normalize(vViewPosition);
      vec3 reflected=reflect(-eye,normal);
      float band=pow(max(0.,1.-abs(reflected.y-.284)*4.71),2.);
      float rim=pow(1.-clamp(abs(dot(eye,normal)),0.,1.),3.);
      float glint=pow(max(0.,dot(reflected,normalize(vec3(-.68,.414,.593)))),24.);
      float stress=dot(vShard,vec3(15.1,5.6,5.2))+.126*sin(vShard.z*41.+vShard.y*17.);
      float width=clamp(fwidth(stress),.012,.191);
      float line=1.-smoothstep(.0,width,abs(fract(stress)-.5));
      float cut=smoothstep(.083,.159,length(vShard.xz));
      float light=.226*max(0.,reflected.y)+.164*line*cut+.443*rim+.533*glint+.291*band;
      outgoingLight*=vec3(.524,.856,1.042)*(.651+.273*cut);
      outgoingLight+=vec3(.641,.913,1.)*light+vec3(.071,.167,.196)*smoothstep(.29,.561,vShard.y);
      diffuseColor.a*=min(1.,.668+.24*cut+.8*rim+.191*band);
      #include <opaque_fragment>
    `,
      );
  }
  function crystals(count) {
    const mat = new T.MeshPhongMaterial({
      vertexColors: true,
      flatShading: true,
      specular: 0xbdeaff,
      emissive: 0x092238,
      shininess: 79,
    });
    mat.onBeforeCompile = glaze;
    mat.transparent = true;
    const bloom = new T.InstancedMesh(prism(), mat, count);
    bloom.frustumCulled = false;
    bloom.name = "Rime";
    bloom.raycast = () => {};
    bloom.instanceMatrix.setUsage(T.DynamicDrawUsage);
    return bloom;
  }
  function grow(view, actor, e, left) {
    const d = actor.userData;
    if (!d.hitSurface?.draw) return;
    if (!d.rime) {
      const high = (FrostPhysics.profile(view.game, e)[3] * 1.242) / max(0.15, actor.scale.y);
      d.rime = build(actor, high, view.quality === "fast", view.t);
    }
    const { shell, bloom, points, time } = d.rime;
    shell.geometry = d.hitSurface.draw.geometry;
    Art.frostSurface(d.hitSurface.draw, shell, view.quality === "fast");
    const clock = view.t - time;
    const spread = min(1.47, 0.035 + clock * 6.145);
    const thaw = sat(1 - left * 5);
    const line = spread - 1.334 * thaw * thaw;
    shell.material.uniforms.line.value = line;
    shell.material.uniforms.release.value = thaw;
    inv.copy(actor.matrixWorld).invert();
    for (let j = 0; j < points.length; j++) {
      const p = points[j];
      const w = sat((spread - p.height) * 3.747);
      const k = max(0.0001, w * (0.97 + 0.03 * w) * (1 - 0.392 * thaw));
      matrix.multiplyMatrices(inv, p.joint.matrixWorld).multiply(p.matrix);
      matrix.scale(size.setScalar(k));
      bloom.setMatrixAt(j, matrix);
    }
    bloom.instanceMatrix.needsUpdate = true;
  }
  function thaw(view, actor, shatter = false) {
    const d = actor.userData;
    if (!d.rime) return;
    const { shell, bloom, points } = d.rime;
    Art.frostSurface(d.hitSurface.draw, shell, false);
    d.rime = null;
    // The mesh borrows live pose buffers. Never dispose those on thaw.
    shell.removeFromParent();
    shell.material.dispose();
    const centre = actor.getWorldPosition(V());
    view.looseSound?.(shatter ? "split" : "thaw", centre.x, centre.z, shatter ? 1.427 : 0.804, actor.scale.y);
    if (
      !points.length ||
      view.feedback === 0 ||
      view.fx.filter((f) => f.o.userData.thawed).length >= (view.quality === "fast" ? 2 : 6)
    ) {
      Art.release(bloom);
      return;
    }
    const g = view.game;
    const r = random(points.length * 1099 + 27);
    const list = [];
    const corners = bloom.geometry.userData.corners;
    for (let i = 0; i < points.length; i++) {
      bloom.getMatrixAt(i, matrix);
      matrix.premultiply(actor.matrixWorld).decompose(place, rot, size);
      if (size.x < 0.007 || !Number.isFinite(size.x)) continue;
      const body = ice.body(
        new Float32Array(corners.map((n, k) => n * (k % 3 === 0 ? size.x : k % 3 === 1 ? size.y : size.z))),
      );
      const a = Math.atan2(place.x - centre.x, place.z - centre.z) + r() - 0.5;
      const speed = (0.27 + r() * 1.39) * (shatter ? 1.982 : 1);
      Object.assign(body, {
        x: place.x,
        y: place.y,
        z: place.z,
        qx: rot.x,
        qy: rot.y,
        qz: rot.z,
        qw: rot.w,
        vx: sin(a) * speed,
        vy: (r() - 0.31) * (shatter ? 4 : 1.019),
        vz: cos(a) * speed,
        wx: (r() - 0.5) * 21,
        wy: (r() - 0.5) * 14,
        wz: (r() - 0.5) * 24,
      });
      ice.support(body);
      list.push({ p: body, scale: size.clone() });
    }
    if (!list.length) {
      Art.release(bloom);
      return;
    }
    bloom.removeFromParent();
    bloom.userData.thawed = true;
    bloom.count = list.length;
    let iter = 0,
      audible = 0,
      nextRing = 0;
    const life = shatter ? 1.174 : 0.949;
    const inside = g.delve || g.wreck ? (x, z) => g.combatFloor(x, z) : null;
    function update(u) {
      const to = Math.floor((u * life) / ice.dt);
      while (iter < to) {
        for (const { p } of list) {
          const first = !p.bounces;
          const speed = ice.step(p, 0.028, 0.272, 0.494, inside);
          if (first && speed > 1.4 && audible < 4 && iter >= nextRing) {
            view.looseSound?.(
              "crystal",
              p.x,
              p.z,
              min(1.21, speed * 0.125),
              0.83 + min(0.63, p.radius * 3.14),
            );
            audible++;
            nextRing = iter + 10;
          }
        }
        iter++;
      }
      const factor = max(0.0001, 1 - sat((u - 0.62) / 0.38) ** 2);
      for (let i = 0; i < list.length; i++) {
        const { p, scale } = list[i];
        place.set(p.x, p.y, p.z);
        rot.set(p.qx, p.qy, p.qz, p.qw);
        matrix.compose(place, rot, size.copy(scale).multiplyScalar(factor));
        bloom.setMatrixAt(i, matrix);
      }
      bloom.instanceMatrix.needsUpdate = true;
    }
    view.timed(bloom, life, update);
    update(0);
  }
  // Grow ice *from* the ground. The footprint is measured once at
  // release and shared by the radial wave, the ridges and the fragments.
  function nova(view, p) {
    const radius = 5.4,
      count = 144;
    const rim = FrostFX.caldera.footprint(view.game, p, radius, count);
    const rng = random(1817 + Math.floor(view.game.time * 360));
    const s = new FrostFX.Strokes();
    const force = p.charge || 0;
    const close = view.quality === "fast";
    function wave(scale, start, length, profile) {
      s.band(Math.ceil((count * length) / tau), profile, (u, w) => {
        const a = start + length * u,
          j = Math.round((a * count) / tau) % count;
        const r = max(0, rim[j] * scale + w);
        return [sin(a) * r, 0, cos(a) * r];
      });
    }
    wave(1, 0, tau, [
      [-1.53, 0x109aff, 0],
      [-0.267, 0x299dff, 0.291],
      [-0.072, 0x82e7ff, 0.658],
      [-0.027, 0xffffff, 0.94],
      [0, 0x8fdaff, 0.424],
    ]);
    for (let i = 0; i < 6; i++)
      wave(0.849, (i * tau) / 6 + 0.087, 0.88, [
        [-0.096, 0x437ffc, 0],
        [0, 0xaffaff, 0.664],
        [0.035, 0x327afd, 0],
      ]);
    const sheet = s.mesh();
    sheet.material.fog = false;
    sheet.position.set(p.x, 0.101, p.z);
    sheet.name = "Frost wave";
    view.timed(sheet, 0.621, (t) => {
      sheet.scale.setScalar(1 - (1 - t) ** 5);
      sheet.material.opacity = (1 - t * t) * (view.feedback === 0 ? 0.59 : 0.94);
    });
    const rows = [];
    const n = close ? 43 : 62;
    for (let i = 0; i < n; i++) {
      const a = ((i + rng() * 0.426) * tau) / n,
        j = Math.round((a * count) / tau) % count;
      const reach = min(rim[j], rim[(j + 1) % count], rim[(j + count - 1) % count]);
      if (reach < 1.04) continue;
      const rise = (0.484 + 0.851 * rng()) * (0.824 + 0.376 * force) * min(1, reach / 2.08);
      const r = reach * (0.683 + 0.163 * rng());
      const width = 0.308 + 0.542 * rng();
      const amount = close ? 2 : 3;
      for (let k = 0; k < amount; k++) {
        const b = a + k * (0.022 + 0.029 * rng());
        const height = rise * (k ? 0.21 + 0.493 * rng() : 1);
        const fixed = Math.min(r, reach - 0.163 - 0.73 * height);
        rows.push({
          x: sin(b) * (fixed - 0.127 * k),
          z: cos(b) * (fixed - 0.127 * k),
          angle: b + 0.474 * (rng() - 0.5),
          height,
          tilt: 0.242 + 0.479 * rng(),
          turn: rng() * tau,
          width: width * (k ? 0.813 : 1),
          delay: 0.029 + 0.13 * (fixed / radius) + 0.069 * rng(),
        });
      }
    }
    if (!rows.length) return;
    const bloom = crystals(rows.length);
    bloom.name = "Frost ridge";
    bloom.position.set(p.x, 0, p.z);
    const dummy = new T.Object3D();
    view.timed(bloom, 0.91, (t) => {
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const u = sat((t - r.delay) / (1 - r.delay));
        const h = (1 - (1 - min(1, u * 3.314)) ** 3) * (1 - sat((u - 0.349) / 0.651) ** 2);
        dummy.position.set(r.x, 0.326 * r.height * h - 0.042, r.z);
        dummy.rotation.set(r.tilt + u * 0.169, r.angle, r.turn, "YXZ");
        const width = (0.337 + 0.711 * h) * r.width;
        dummy.scale.set(width, h * r.height, width * 0.87);
        dummy.updateMatrix();
        bloom.setMatrixAt(i, dummy.matrix);
      }
      bloom.instanceMatrix.needsUpdate = true;
      bloom.material.opacity = (view.feedback === 0 ? 0.581 : 0.916) * (1 - sat((t - 0.58) / 0.42));
    });
  }
  return { grow, thaw, crystals, nova };
})();
