"use strict";
// The simulation, skeletal grips and swept contacts use local heights.
// Only a world draw goes to sea level. Ground and merged landscape draws
// use the same triangle interpolation as the cursor. A single directional
// shadow pass, the river mirror and the still camera see the same relief.
Art.hills = (() => {
  const { T } = Art;
  const E = FrostElevation;
  const { y } = E;
  const terrainVertex = `
    uniform highp sampler2D landHeight;
    float seaHeight(vec2 xz) {
      ivec2 hi=textureSize(landHeight,0)-1;
      vec2 p=xz+vec2(hi/2);
      if(any(lessThanEqual(p,vec2(0.)))||any(greaterThanEqual(p,vec2(hi))))return 0.;
      ivec2 a=ivec2(p);
      vec2 t=fract(p);
      ivec2 edge=t.x>t.y ? ivec2(1,0) : ivec2(0,1);
      return texelFetch(landHeight,a,0).r*(1.-max(t.x,t.y))+
             texelFetch(landHeight,a+ivec2(1),0).r*min(t.x,t.y)+
             texelFetch(landHeight,a+edge,0).r*abs(t.x-t.y);
    }
  `;
  function drape(mat, uniform, sight) {
    const compile = mat.onBeforeCompile,
      key = mat.customProgramCacheKey();
    mat.customProgramCacheKey = () => key + "-reach-elevation";
    mat.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer);
      shader.uniforms.landHeight = uniform;
      // Use the same sampled rise for the lens. The wind, damp at the
      // base of trunks and lichen striations all keep local coordinates.
      if (sight) shader.uniforms.sightLevel = sight;
      // Sway, masking, socket clearances and texture placement are based
      // on the original local height. Lift just before projection and
      // computing shadow coordinates, including on transparent needles.
      shader.vertexShader =
        terrainVertex +
        (sight ? "varying float gradeRise; uniform float sightLevel;\n" : "") +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          "float localRise=seaHeight(position.xz); transformed.y+=localRise;\n" +
            (sight ? "gradeRise=localRise-sightLevel;\n" : "") +
            "#include <project_vertex>"
        );
    };
    return mat;
  }
  function survey(u) {
    const { values, width, height } = E.field();
    const field = new T.DataTexture(values, width, height, T.RedFormat, T.FloatType);
    field.name = "Contours of the Reach";
    field.needsUpdate = true;
    u.landHeight = { value: field };
    u.altitude = y;
    u.sightLevel = { value: 0 };
    for (const m of [u.trail, u.meadow, u.needles, u.leaves, u.masonry, u.glint, u.halo])
      drape(m, u.landHeight, m === u.trail || m === u.meadow ? null : u.sightLevel);
    const shadow = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
    u.shadowSoil = drape(shadow, u.landHeight);
    u.tracks.value.addEventListener("dispose", () => {
      field.dispose();
      shadow.dispose();
    });
  }
  function range(mesh, u) {
    const geo = mesh.geometry;
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    // Account for the extra vertical span of a mountain sector. Preserve
    // culling below sea level on the much larger offshore rocks.
    geo.boundingSphere.center.y += 2.5;
    geo.boundingSphere.radius += 2.5;
    if (mesh.castShadow) mesh.customDepthMaterial = u.shadowSoil;
  }
  function grades(geo, p) {
    // Construct the normal field once on the real inclined triangles.
    // Restoring local heights keeps the unmodified soil survey available
    // for chip contacts and per-tree strike faces.
    const flat = p.slice();
    for (let i = 0; i < p.length; i += 3) p[i + 1] += y(p[i], p[i + 2]);
    geo.computeVertexNormals();
    p.set(flat);
  }

  function level(v, camera = v.camera) {
    const r = v.game.range;
    const p = r.pitch || v.frozen || r.scout || v.game.h;
    // A low-angle still on the uphill side cannot put the lens underground.
    return Math.max(y(p.x, p.z), y(camera.position.x, camera.position.z) + 0.142 - camera.position.y);
  }
  function offset(v, p) {
    return v.game.range ? y(p.x, p.z) - level(v) : 0;
  }
  function pick(v) {
    const { origin, direction } = v.cast.ray;
    return E.cast(origin, direction, level(v));
  }
  function probe(v, actor, inspect = FrostSightline.distance) {
    const ray = v.cast.ray;
    const old = ray.origin.y;
    try {
      ray.origin.y -= offset(v, actor.position);
      return inspect(v.cast, actor);
    } finally {
      ray.origin.y = old;
    }
  }

  // Draw-time transforms are bounded by the number of visible actors.
  // A second inspection, a photo or a cut-short reflection must not leak
  // a world height into the next local bone pose.
  const resting = new WeakMap();
  function platform(o, h, frames) {
    if (o.matrixAutoUpdate) o.updateMatrix();
    const m = o.matrix.elements,
      x = m[12],
      z = m[14];
    const dx = (y(x + 0.7, z) - y(x - 0.7, z)) / 1.4;
    const dz = (y(x, z + 0.7) - y(x, z - 0.7)) / 1.4;
    frames.push(o, o.matrixAutoUpdate, m[1], m[5], m[9], m[13]);
    o.matrixAutoUpdate = false;
    // Rise along the sole, keep vertical posts plumb.
    for (let k = 0; k < 12; k += 4) m[k + 1] += m[k] * dx + m[k + 2] * dz;
    m[13] += h;
    o.matrixWorldNeedsUpdate = true;
  }
  function lay(o, records) {
    // Shared world-space stroke streams can contain many independent
    // points, e.g. two parallel tracks, a dropped tooth and a split arc.
    const p = o.geometry?.attributes.position;
    if (!p || p.itemSize !== 3 || p.isInterleavedBufferAttribute || !p.count) return;
    if (records.includes(p)) return;
    const a = p.array;
    let backup = resting.get(p);
    if (!backup || backup.length !== p.count) {
      backup = new Float32Array(p.count);
      resting.set(p, backup);
    }
    for (let k = 0; k < p.count; k++) {
      const i = 3 * k;
      backup[k] = a[i + 1];
      a[i + 1] += y(a[i], a[i + 2]);
    }
    p.needsUpdate = true;
    records.push(p, backup);
  }
  function restore(positions, frames, changed) {
    for (let k = positions.length - 2; k >= 0; k -= 2) {
      const o = positions[k];
      o.position.y = positions[k + 1];
      o.updateMatrixWorld(true);
    }
    for (let k = frames.length - 6; k >= 0; k -= 6) {
      const o = frames[k],
        m = o.matrix.elements;
      o.matrixAutoUpdate = frames[k + 1];
      m[1] = frames[k + 2];
      m[5] = frames[k + 3];
      m[9] = frames[k + 4];
      m[13] = frames[k + 5];
      o.updateMatrixWorld(true);
    }
    for (let k = changed.length - 2; k >= 0; k -= 2) {
      const p = changed[k],
        a = p.array,
        b = changed[k + 1];
      for (let j = 0; j < b.length; j++) a[3 * j + 1] = b[j];
    }
  }
  // The renderer normally walks every branch, including hidden ones,
  // once per pass. Set the raised pose once for the reflection, the sun
  // and the final view. Road lamps and actors keep their own transforms.
  function sync(v, u) {
    const { scene, rangeGround } = v;
    scene.updateWorldMatrix(false, false);
    for (const o of scene.children) {
      if (!o.visible) continue;
      if (o === v.rangeCart || o === v.rangeSites) {
        o.updateWorldMatrix(false, false);
        for (const row of o.children) if (row.visible) row.updateMatrixWorld(true);
      } else if (
        o === rangeGround ||
        (o === v.landscape && o.children.length === 1 && o.children[0] === rangeGround)
      ) {
        // All terrain movement (including the wave and wind fields) is
        // in the shaders. New sectors and any movement of their parent
        // invalidate the cache before the next draw.
        if (o !== rangeGround) o.updateWorldMatrix(false, false);
        rangeGround.updateWorldMatrix(false, false);
        if (u.prepared !== u.revision || !u.reference?.equals(rangeGround.matrixWorld)) {
          rangeGround.updateMatrixWorld(true);
          (u.reference ??= new T.Matrix4()).copy(rangeGround.matrixWorld);
          u.prepared = u.revision;
        }
      } else o.updateMatrixWorld(true);
    }
  }
  function render(v, cam, draw) {
    const u = v.rangeGround?.userData.highlands;
    if (!u?.altitude) return draw();
    const scene = v.scene;
    const auto = scene.matrixWorldAutoUpdate;
    const base = level(v, cam);
    const shifted = [],
      frames = [],
      changed = [];
    function up(o, h = y(o.position.x, o.position.z)) {
      if (!h) return;
      const p = o.position;
      shifted.push(o, p.y);
      p.y += h;
    }
    function move(o) {
      if (!o.visible) return;
      if (o.userData.chip || o.userData.reachScar) return up(o);
      if (o.isInstancedMesh) return;
      if (o.userData.worldStream) return lay(o, changed);
      if (!o.matrixAutoUpdate) {
        const m = o.matrix.elements;
        const p = o.userData.forGuardian || o.userData.terrainPin || { x: m[12], z: m[14] };
        frames.push(o, false, m[1], m[5], m[9], m[13]);
        m[13] += y(p.x, p.z);
        o.matrixWorldNeedsUpdate = true;
      } else if (
        o.position.x ||
        o.position.z ||
        o.userData.altitude ||
        o === v.rangeTent ||
        o === v.ring ||
        o === v.companion?.body
      ) {
        if (o === v.rangeTent || o === v.rangeMule || o === v.ring || (o.isMesh && o.position.y <= 0.112))
          platform(o, y(o.position.x, o.position.z), frames);
        else up(o);
      } else if (o.isMesh || o.isLine || o.isPoints) {
        lay(o, changed);
      } else {
        for (const c of o.children) move(c);
      }
    }
    try {
      up(cam, base);
      cam.updateMatrixWorld(true);
      up(v.sun, u.shadowY);
      up(v.sun.target, u.shadowY);
      const sky = v.chase?.sky;
      if (sky) up(sky, base);
      for (const o of scene.children) {
        if (
          !o.visible ||
          o === v.sun ||
          o === v.sun.target ||
          o === v.rim ||
          o === v.sky ||
          o === sky ||
          o === v.landscape ||
          o === v.rangeGround ||
          o === v.rangeSkiff ||
          o === v.rangeShoals ||
          o === v.rangeFront ||
          o === v.rangeFauna
        )
          continue;
        if (
          o === v.light ||
          o === v.frozen?.lamp ||
          o === v.frozen?.fill ||
          o === v.frozen?.lamp?.target ||
          o === v.frozen?.fill?.target
        )
          up(o, base);
        else if (o === v.rangeCart) {
          for (const row of o.children)
            if (row.visible) {
              for (const c of row.children)
                if (c.visible) platform(c, y(c.position.x, c.position.z), frames);
            }
        } else if (o === v.rangeHart || o === v.rangeDisplay || o === v.hero || o === v.rangeScout) up(o);
        else move(o);
      }
      if (auto) {
        sync(v, u);
        scene.matrixWorldAutoUpdate = false;
      }
      return draw();
    } finally {
      scene.matrixWorldAutoUpdate = auto;
      restore(shifted, frames, changed);
      cam.updateMatrixWorld(true);
    }
  }
  return { survey, range, grades, drape, terrainVertex, offset, pick, probe, render };
})();
