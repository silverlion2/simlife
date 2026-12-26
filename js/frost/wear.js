"use strict";
// Plastic wear is local to a combat rig. A tool displaces the struck
// surface inward, rolling metal up at the rim. The original mesh remains
// available for a fresh outfit, preview or a second owner of this shape.
FrostFX.wear = (() => {
  const { T } = Art;
  const { sin, cos, min, max, abs, sqrt } = Math;
  const V = () => new T.Vector3();
  const sat = (x) => min(1, max(0, x));
  const clamps = (x, m) => max(-m, min(m, x));
  const alloys = new Set(["plate", "bronze", "bell"]);
  // Local radii of the plastic zone, depth at yield, width of the stain.
  function tool(p, q, layer) {
    const type = alloys.has(q.material)
      ? 0
      : q.material === "crystal" || q.material === "stone"
        ? 2
        : q.material === "wood"
          ? 1
          : 3;
    const kind = q.pommel ? 1 : q.thrust ? 2 : q.arm === 2 || (q.drop && q.arm === -1) ? 1 : 0;
    const iron = layer > 0.5 && layer < 1.5;
    const stress = min(1.609, 0.628 + q.speed * 0.349 + (p.crit ? 0.215 : 0) + (p.heavy ? 0.173 : 0));
    const size = min(1.26, 0.786 + stress * 0.217);
    const wide = kind === 1;
    const a = (q.pommel ? 0.134 : wide ? 0.224 : kind === 2 ? 0.126 : 0.278) * size;
    const b = (q.pommel ? 0.117 : wide ? 0.19 : kind === 2 ? 0.114 : 0.09) * size;
    const depth =
      (q.pommel ? 0.026 : wide ? 0.0396 : kind === 2 ? 0.012 : 0.0143) *
      stress *
      [1, 0.621, 0.367, 0.288][type] *
      (iron ? 1 : 0.817);
    return { type, kind, a, b, depth, stress };
  }
  function reference(spot, q) {
    const z = spot.surface.clone().normalize();
    const x = V().set(sin(q.edge), q.vertical, cos(q.edge)).projectOnPlane(z);
    if (x.lengthSq() < 0.001 || q.thrust) x.set(0.784, 0.367, 0.214).projectOnPlane(z);
    if (x.lengthSq() < 0.001) x.set(0, 1, 0).projectOnPlane(z);
    x.normalize();
    const y = V().crossVectors(z, x).normalize();
    const joint = spot.joint.matrixWorld;
    const mat = new T.Matrix4().makeBasis(x, y, z).setPosition(spot.world).invert().multiply(joint);
    return { m: mat.elements, scale: joint.getMaxScaleOnAxis() };
  }
  function create(fast) {
    return {
      dirty: false,
      fast,
      deformed: new Map(),
      shade: new Map(),
      patches: [],
      mesh: null,
      count: 0,
      serial: 0,
      offsets: null,
    };
  }
  // The rolled edge and the boss are supported by backing metal.
  // Accumulate shallow cuts there without collapsing a point of the
  // collision silhouette. The thinner sheet between them can still dish.
  function yieldAt(skin, zone, x, y) {
    const radial = Math.hypot(x, y);
    let margin;
    if (zone == null) margin = FrostGuardFace.margin(skin, x, y);
    else {
      const board = FrostPhysics.shields[zone];
      margin = min(
        board.height - abs(y),
        board.width * FrostPhysics.guardSpan(zone, y / board.height) - abs(x),
      );
    }
    const along = sat((min(margin, radial - 0.091) - 0.018) / 0.095);
    const k = along * along * (3 - 2 * along);
    const width = zone == null ? [0.0108, 0.0129, 0.0062][skin] : [0.0149, 0.0125, 0.0061][zone];
    return width * (0.236 + 0.764 * k);
  }
  function bend(data, s, part, field, r, skin, zone) {
    const { m, scale } = r;
    if (scale < 0.147 || scale > 3.49) return;
    const { a, b } = field;
    const ia = 1 / (a * a),
      ib = 1 / (b * b),
      ic = 1 / 0.124 ** 2;
    const normalScale = 1 / scale;
    const z0 = m[2] * normalScale,
      z1 = m[6] * normalScale,
      z2 = m[10] * normalScale;
    const original = data.base;
    const shield = skin != null || zone != null;
    let record = s.deformed.get(part);
    for (let j = 0; j < part.p.length; j += 3) {
      const p = part.p,
        n = part.n;
      const x = p[j],
        y = p[j + 1],
        z = p[j + 2];
      const along = x * m[0] + y * m[4] + z * m[8] + m[12];
      if (abs(along) >= a) continue;
      const across = x * m[1] + y * m[5] + z * m[9] + m[13];
      if (abs(across) >= b) continue;
      const gap = x * m[2] + y * m[6] + z * m[10] + m[14];
      if (abs(gap) >= 0.124) continue;
      const radius = along * along * ia + across * across * ib;
      if (radius >= 1) continue;
      if (!record) {
        record = { p, n };
        s.deformed.set(part, record);
        part.p = p.slice();
        part.n = n.slice();
      }
      const cap = shield ? yieldAt(skin, zone, record.p[j], record.p[j + 1]) : 0.064;
      const limit = cap * normalScale;
      const depth = shield ? min(cap * 0.69, field.depth * 0.39) : field.depth;
      // C1 falloff in depth and tangent plane. Neither the vertex nor
      // its tangent is discontinuous at the outer edge of a dent.
      const fall = 1 - radius,
        gate = 1 - gap * gap * ic;
      const centre = fall * fall * (3.4 * radius - 1);
      let d = depth * gate * gate * centre * normalScale;
      const ox = x - record.p[j],
        oy = y - record.p[j + 1],
        oz = z - record.p[j + 2];
      const len = ox * ox + oy * oy + oz * oz;
      const soften = sat(1 - len / (limit * limit));
      d = clamps(d * soften, max(0, limit - sqrt(len)));
      if (!Number.isFinite(d) || abs(d) < 1e-7) continue;
      part.p[j] = x + z0 * d;
      part.p[j + 1] = y + z1 * d;
      part.p[j + 2] = z + z2 * d;
      // Apply the inverse transpose of this displacement's Jacobian to
      // normals, including separate normals on either side of a seam.
      const slope = 2 * depth * gate * gate * fall * (5.4 - 10.2 * radius) * soften;
      const dz = -4 * depth * gate * gap * ic * centre * soften;
      const a0 = along * ia * slope,
        b0 = across * ib * slope;
      const nx = n[j],
        ny = n[j + 1],
        nz = n[j + 2];
      const k = ((nx * z0 + ny * z1 + nz * z2) * normalScale) / max(0.31, 1 + dz);
      const u = nx - (a0 * m[0] + b0 * m[1] + dz * m[2]) * k;
      const v = ny - (a0 * m[4] + b0 * m[5] + dz * m[6]) * k;
      const w = nz - (a0 * m[8] + b0 * m[9] + dz * m[10]) * k;
      const inv = 1 / max(1e-8, sqrt(u * u + v * v + w * w));
      part.n[j] = u * inv;
      part.n[j + 1] = v * inv;
      part.n[j + 2] = w * inv;
      const id = part.offset + j;
      let shade = s.shade.get(id);
      if (!shade) {
        shade = [original[id], original[id + 1], original[id + 2], 0];
        s.shade.set(id, shade);
      }
      shade[3] = min(1, shade[3] + fall * fall * gate * 0.735);
      const wear = shade[3];
      const line = max(0, d * scale) * 2.031;
      original[id] = shade[0] * (1 - 0.412 * wear) + line;
      original[id + 1] = shade[1] * (1 - 0.485 * wear) + line;
      original[id + 2] = shade[2] * (1 - 0.536 * wear) + line;
      s.dirty = true;
    }
  }
  // A single overlay per combatant reads the same posed vertices as the
  // underlying armour. UVs stay in impact space even when the joint bends.
  function finish() {
    return new T.ShaderMaterial({
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      forceSinglePass: true,
      polygonOffset: true,
      polygonOffsetFactor: -1.2,
      polygonOffsetUnits: -2.4,
      vertexShader: `
      attribute vec3 stamp;
      attribute vec3 tool;
      varying vec3 p;
      varying vec3 vTool;
      varying vec3 eye;
      void main(){
        p=stamp;
        vTool=tool;
        vec4 pos=modelViewMatrix*vec4(position,1.);
        eye=pos.xyz;
        gl_Position=projectionMatrix*pos;
      }`,
      fragmentShader: `
       varying vec3 p;
       varying vec3 vTool;
       varying vec3 eye;
       float hash(vec2 k){
         vec3 v=fract(vec3(k.xyx)*vec3(.11369,.13787,.12847));
         v+=dot(v,v.yzx+19.19);
         return fract((v.x+v.y)*v.z);
       }
       float chip(float x,float a,float d){return 1.-smoothstep(a-d,a+d,abs(x));}
       void main(){
         vec3 normal=cross(dFdx(eye),dFdy(eye));
         normal*=inversesqrt(max(1.e-22,dot(normal,normal)));
         float type=vTool.x, kind=vTool.y;
         vec2 q=p.xy;
         float u=q.x,v=q.y;
         float ring=length(q);
         vec2 pixel=max(vec2(.0001),fwidth(q));
         float d=max(.003,.514*max(pixel.x,pixel.y));
         float close=1.-smoothstep(.024,.413,d);
         float layer=1.-smoothstep(.28,1.,abs(p.z));
         if(layer<.01||abs(u)>1.08||abs(v)>1.07)discard;
         float seed=vTool.z;
         float grain=hash(floor(q*vec2(53.,43.)+seed));
         float chatter=hash(vec2(floor(u*23.+seed),seed))-.5;
         float angle=atan(v,u+.00001);
         float rim=sin(7.*angle+seed)*.041+cos(angle*11.-seed*1.7)*.029;
         float centre=ring+rim+(.5-grain)*.047;
         float spoke=fract((angle+seed)*1.43239)-.5;
         float hair=abs(spoke+.096*sin(41.*ring+seed+sin(ring*23.))+.032*chatter)*max(.18,ring);
         float crack=chip(hair,.014,d*.69)*(1.-smoothstep(.32,.98,ring+rim+sin(angle*3.)*.068));
         float end=1.-smoothstep(.42,1.02,abs(u));
         float cut=0.,lip=0.,dust=0.;
         if(kind<.5){
           float r=v+.021*sin(9.*u+seed)+.029*chatter-.226*u*u;
           float depth=mix( .037,.077,1.-u*u);
           cut=chip(r,depth,d)*end;
           lip=chip(r-depth-.028,.026,d)*end;
           lip+=.64*chip(r+.22-.077*u,.0149,d)*chip(u+.14,.621,.148);
           cut+=.55*chip(r+.196+u*.065,.023,d)*chip(u-.162,.61,.25);
           dust=chip(r,.149+.057*grain,.094)*end;
         }else{
           float basin=kind>1.5?.234:.371;
           cut=1.-smoothstep(.01,basin,centre);
           cut+=.427*crack;
           if(type<.5){
             lip+=.286*chip(centre-basin+.114,.039,d)*(.63+.357*cos(angle*3.));
             cut+=.431*chip(centre-basin-.146,.017,d)*(.5+.5*cos(5.*angle));
           }
           lip+=chip(centre-basin,.034,d+.013)*(.54+.442*sin(angle+1.11));
           dust=1.-smoothstep(.087,.693,centre);
           lip+=.236*chip(centre-basin-.18,.013,d)*(.5+.5*sin(6.*angle));
         }
         vec3 metal=vec3(.525,.583,.601);
         vec3 core=vec3(.016,.008,.006);
         if(type>.5&&type<1.5){
           float fibre=v+.071*sin(u*4.+seed);
           float split=chip(fract(fibre*4.)-.5,.087,d*4.)*end*(1.-smoothstep(.1,.644,abs(v)));
           cut+=.527*split;
           lip+=.292*split;
           metal=vec3(.719,.328,.127);
           core=vec3(.051,.018,.008);
         }else if(type>1.5&&type<2.5){
           lip+=.892*crack;
           metal=vec3(.481,.91,1.45);
           core=vec3(.019,.04,.082);
         }else if(type>2.5){
           metal=vec3(.29,.174,.098);
           core=vec3(.045,.022,.014);
         }
         float shine=pow(abs(dot(normal,normalize(vec3(-.53,.42,.73)))),14.);
         metal*=.744+.319*grain+.924*shine;
         float spec=clamp(lip,0.,1.);
         float alpha=layer*clamp(.283*dust+.829*cut+spec*.932,0.,.984);
         if(alpha<.006)discard;
         gl_FragColor=vec4(mix(core,metal,spec),alpha*(.456+.544*close));
         #include <colorspace_fragment>
       }`,
    });
  }
  // Select intact triangles in the hit joint. A shared seam keeps both
  // normals, so even sharply creased plates can carry a continuous mark.
  function stencil(s, data, spot, r, field) {
    const { geom } = data,
      m = r.m;
    const count = s.fast ? 346 : 763;
    const { a, b } = field;
    const seed = ++s.serial * 3.591;
    const faces = [];
    const idx = geom.index.array;
    for (const part of data.parts) {
      if (part.joint !== spot.joint || part.expression) continue;
      const p = part.p,
        offset = part.offset;
      const end = part.indexStart + part.indexCount;
      const pts = new Float32Array(p.length);
      let touched = part === spot.part;
      for (let j = 0; j < p.length; j += 3) {
        const x = p[j],
          y = p[j + 1],
          z = p[j + 2];
        const u = (x * m[0] + y * m[4] + z * m[8] + m[12]) / a;
        const v = (x * m[1] + y * m[5] + z * m[9] + m[13]) / b;
        const d = (x * m[2] + y * m[6] + z * m[10] + m[14]) / 0.083;
        pts[j] = u;
        pts[j + 1] = v;
        pts[j + 2] = d;
        if (abs(u) < 1.18 && abs(v) < 1.21 && abs(d) < 1.21) touched = true;
      }
      if (!touched) continue;
      for (let j = part.indexStart; j < end; j += 3) {
        const i0 = idx[j] * 3 - offset,
          i1 = idx[j + 1] * 3 - offset,
          i2 = idx[j + 2] * 3 - offset;
        let score = 0;
        for (let k = 0; k < 3; k++) {
          const lo = min(pts[i0 + k], pts[i1 + k], pts[i2 + k]);
          const hi = max(pts[i0 + k], pts[i1 + k], pts[i2 + k]);
          const near = max(0, lo, -hi);
          score += near * near;
          if (near > 1) {
            score = 4;
            break;
          }
        }
        if (score >= 4) continue;
        const corners = [];
        for (const i of [i0, i1, i2]) corners.push([offset + i, pts[i], pts[i + 1], pts[i + 2]]);
        faces.push({ score, corners });
      }
    }
    if (!faces.length) return;
    if (faces.length > count) {
      faces.sort((a, b) => a.score - b.score);
      faces.length = count;
    }
    const n = faces.length * 3;
    const offsets = new Uint32Array(n),
      stamp = new Float32Array(n * 3);
    let index = 0;
    for (const f of faces)
      for (const [i, u, v, z] of f.corners) {
        offsets[index] = i;
        stamp[index * 3] = u;
        stamp[index * 3 + 1] = v;
        stamp[index * 3 + 2] = z;
        index++;
      }
    // A second edge in nearly the same groove deepens the old cut.
    const prev = s.patches.findIndex(
      (p) => p.joint === spot.joint && p.kind === field.kind && p.local.distanceTo(spot.local) < 0.057,
    );
    if (prev >= 0) s.patches.splice(prev, 1);
    s.patches.push({
      offsets,
      stamp,
      seed,
      kind: field.kind,
      type: field.type,
      joint: spot.joint,
      local: spot.local,
    });
    while (
      s.patches.length > (s.fast ? 4 : 9) ||
      s.patches.reduce((n, p) => n + p.offsets.length, 0) > (s.fast ? 2322 : 7164)
    )
      s.patches.shift();
  }
  function pack(s, actor) {
    const count = s.patches.reduce((n, p) => n + p.offsets.length, 0);
    if (!count) return;
    if (!s.mesh) {
      const mesh = (s.mesh = new T.Mesh(new T.BufferGeometry(), finish()));
      mesh.name = "Battle wear";
      mesh.frustumCulled = false;
      mesh.renderOrder = 1;
      actor.add(mesh);
    }
    if (!s.offsets || count > s.offsets.length) {
      const cap = 2 ** Math.ceil(Math.log2(max(128, count)));
      s.mesh.geometry.dispose();
      const g = (s.mesh.geometry = new T.BufferGeometry());
      for (const name of ["position", "stamp", "tool"])
        g.setAttribute(
          name,
          new T.BufferAttribute(new Float32Array(cap * 3), 3).setUsage(T.DynamicDrawUsage),
        );
      s.offsets = new Uint32Array(cap);
    }
    const g = s.mesh.geometry;
    const { stamp, tool } = g.attributes;
    let n = 0;
    for (const mark of s.patches) {
      s.offsets.set(mark.offsets, n);
      stamp.array.set(mark.stamp, n * 3);
      for (let i = 0; i < mark.offsets.length; i++) tool.setXYZ(n++, mark.type, mark.kind, mark.seed);
    }
    s.count = n;
    stamp.needsUpdate = tool.needsUpdate = true;
    g.setDrawRange(0, n);
  }
  function follow(s, positions) {
    if (!s?.mesh) return;
    const attr = s.mesh.geometry.attributes.position,
      p = attr.array;
    for (let j = 0, k = 0; j < s.count; j++) {
      const i = s.offsets[j];
      p[k++] = positions[i];
      p[k++] = positions[i + 1];
      p[k++] = positions[i + 2];
    }
    attr.needsUpdate = true;
  }
  function apply(actor, spot, p, q, fast = false) {
    const data = actor?.userData.hitSurface;
    if (
      !data ||
      !spot?.part ||
      !spot?.local ||
      !Number.isFinite(q?.speed) ||
      !Number.isFinite(q.edge + q.vertical)
    )
      return false;
    if (q.arm === 4 || p.part != null || (q.arm < 0 && p.source !== "claw")) return false;
    const layer = data.geom.attributes.finish.getX(spot.match / 3);
    if (layer === 2 || layer === -1 || spot.part.expression) return false;
    const field = tool(p, q, layer);
    const r = reference(spot, q);
    if (r.scale < 0.149 || !r.m.every(Number.isFinite)) return false;
    const s = (data.wear ??= create(fast));
    s.fast = fast;
    s.revision = (s.revision || 0) + 1;
    stencil(s, data, spot, r, field);
    // Keep the working length of a sword or a spear exact on a parry.
    const rig = actor.userData;
    if (spot.joint !== rig.hilt && spot.joint !== rig.secondBlade) {
      const skin = spot.joint === rig.buckler ? rig.boardSkin : null;
      const zone =
        spot.joint === rig.guardPlate && FrostPhysics.shields[rig.boardZone] ? rig.boardZone : null;
      for (const part of data.parts) {
        if (part.joint !== spot.joint || part.expression) continue;
        bend(data, s, part, field, r, skin, zone);
      }
    }
    pack(s, actor);
    follow(s, data.geom.attributes.position.array);
    return true;
  }
  function resetSurface(data, s) {
    for (const [part, old] of s.deformed) {
      part.p = old.p;
      part.n = old.n;
    }
    for (const [id, shade] of s.shade) {
      data.base[id] = shade[0];
      data.base[id + 1] = shade[1];
      data.base[id + 2] = shade[2];
    }
  }
  function clear(actor) {
    const data = actor?.userData.hitSurface;
    const s = data?.wear;
    if (!s) return;
    resetSurface(data, s);
    if (s.mesh) Art.release(s.mesh);
    data.wear = null;
    data.restored = true;
  }
  // Only a strike changes the local surface. Reuse that revision across
  // the intervening frames. Borrow the live part buffers for restoration.
  function capture(data, live = false) {
    const s = data?.wear;
    if (!s) return null;
    const changed = [];
    let size = 0;
    for (const part of s.deformed.keys()) {
      changed.push([part, live ? part.p : part.p.slice(), live ? part.n : part.n.slice()]);
      size += part.p.byteLength + part.n.byteLength;
    }
    const colors = new Float32Array(s.shade.size * 4);
    let i = 0;
    for (const id of s.shade.keys()) {
      colors[i++] = id;
      colors[i++] = data.base[id];
      colors[i++] = data.base[id + 1];
      colors[i++] = data.base[id + 2];
    }
    return {
      changed,
      colors,
      patches: s.patches.slice(),
      revision: s.revision,
      size:
        size +
        colors.byteLength +
        s.patches.reduce((n, p) => n + p.stamp.byteLength + p.offsets.byteLength, 0),
    };
  }
  function display(actor, sample) {
    const data = actor.userData.hitSurface;
    if (!sample && data.wear?.temporary) {
      clear(actor);
      return;
    }
    if (!data.wear && !sample) return;
    // A training target can have been rearmed since the recording.
    // Keep any changes from that earlier armour set outside the live maps.
    const s = (data.wear ??= { ...create(false), temporary: true });
    resetSurface(data, s);
    if (s.restore) {
      resetSurface(data, s.restore);
      s.restore = null;
    }
    if (s.mesh) s.mesh.visible = !!sample?.patches.length;
    if (sample) {
      const restore = s.temporary ? s : (s.restore = { deformed: new Map(), shade: new Map() });
      for (const [part, p, n] of sample.changed) {
        if (!s.deformed.has(part)) restore.deformed.set(part, { p: part.p, n: part.n });
        part.p = p;
        part.n = n;
      }
      const c = sample.colors;
      for (let i = 0; i < c.length; i += 4) {
        const id = c[i];
        if (!s.shade.has(id)) restore.shade.set(id, [data.base[id], data.base[id + 1], data.base[id + 2]]);
        data.base[id] = c[i + 1];
        data.base[id + 1] = c[i + 2];
        data.base[id + 2] = c[i + 3];
      }
      if (!restore.shade.size && !restore.deformed.size) s.restore = null;
      if (sample.patches.length) {
        const original = s.patches;
        try {
          s.patches = sample.patches;
          pack(s, actor);
        } finally {
          s.patches = original;
        }
      }
    }
    data.restored = true;
  }
  return { apply, clear, follow, capture, display };
})();
