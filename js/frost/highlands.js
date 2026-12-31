"use strict";
// The coast, passable roads, tree trunks and outcrops all come from the same
// survey as movement. Ground coordinates remain in metres even on a long
// through journey. Only mesh visibility and the shadow frustum follow the rider.
Art.highlands = (() => {
  const { T, Form, tile, tau, random } = Art;
  const { sin, cos, min, max, abs, floor, sqrt, round, hypot } = Math;
  const bound = (v) => min(1, max(0, v));
  const fade = (x) => {
    const v = bound(x);
    return v * v * (3 - 2 * v);
  };
  const size = 24,
    halfX = 6 * size,
    halfZ = 5 * size;
  const pitch = 2; // samples per metre, including a shared vertex at both edges
  const nx = 2 * halfX * pitch + 1,
    nz = 2 * halfZ * pitch + 1;
  const offset = (x, z) => ((z + halfZ) * nx + x + halfX) * pitch * 4;
  const at = (x, z) => offset(round(x * pitch) / pitch, round(z * pitch) / pitch);
  const mix = (a, b, t) => a + (b - a) * t;

  // One texel holds distance to the cart trace, distance to the waterline,
  // contact shade and a trampling mask. The latter cuts clearings for stops
  // without turning the visible trail itself into a chain of circles.
  function survey(map) {
    const field = new Uint8Array(nx * nz * 4);
    for (let j = 0; j < nz; j++) {
      const z = j / pitch - halfZ;
      for (let i = 0; i < nx; i++) {
        const x = i / pitch - halfX,
          k = (j * nx + i) * 4;
        field[k] = field[k + 2] = field[k + 3] = 255;
        field[k + 1] = min(255, max(0, round(map.water(x, z) * 20) + 128));
      }
    }
    function imprint(x, z, r, ink, clear = 0) {
      const a = max(0, Math.ceil((x + halfX - r) * pitch));
      const b = min(nx - 1, floor((x + halfX + r) * pitch));
      const c = max(0, Math.ceil((z + halfZ - r) * pitch));
      const d = min(nz - 1, floor((z + halfZ + r) * pitch));
      for (let j = c; j <= d; j++) {
        const dz = j / pitch - halfZ - z;
        for (let i = a; i <= b; i++) {
          const dx = i / pitch - halfX - x;
          const weight = 1 - (dx * dx + dz * dz) / (r * r);
          if (weight <= 0) continue;
          const k = (j * nx + i) * 4;
          if (ink) field[k + 2] = round(field[k + 2] * (1 - ink * weight * weight));
          if (clear) field[k + 3] = min(field[k + 3], round(255 * max(0, 1 - clear * weight)));
        }
      }
    }
    function track(a, b) {
      const dx = b.x - a.x,
        dz = b.z - a.z;
      const l = dx * dx + dz * dz;
      const west = max(-halfX, floor(min(a.x, b.x)) - 5);
      const east = min(halfX, Math.ceil(max(a.x, b.x)) + 5);
      const north = max(-halfZ, floor(min(a.z, b.z)) - 5);
      const south = min(halfZ, Math.ceil(max(a.z, b.z)) + 5);
      for (let z = north; z <= south; z += 1 / pitch) {
        let k = offset(west, z);
        for (let x = west; x <= east; x += 1 / pitch, k += 4) {
          const t = l ? bound(((x - a.x) * dx + (z - a.z) * dz) / l) : 0;
          const u = x - a.x - dx * t,
            v = z - a.z - dz * t;
          field[k] = min(field[k], round(sqrt(u * u + v * v) * 51));
        }
      }
    }
    for (const road of map.roads) {
      for (let i = 1; i < road.length; i++) track(road[i - 1], road[i]);
    }
    for (const { x, z, r } of map.trees) {
      imprint(x, z, r + 0.97, 0.74, 1);
      imprint(x + 0.45, z + 0.35, r + 2.38, 0.31);
    }
    for (const { x, z, r } of map.rocks) {
      imprint(x, z, r + 1.39, 0.74, 1.48);
      imprint(x, z, r + 0.67, 0.81);
    }
    for (const { x, z, r } of map.sites) {
      imprint(x, z, r + 4.32, 0.55, 1.07);
      imprint(x, z, r + 1.31, 0.64, 1.72);
    }
    for (const { x, z } of map.camps) imprint(x, z, 4.7, 0.19, 1.13);
    for (const { x, z, angle, len, width } of map.bridges) {
      for (let s = -len / 2; s <= len / 2; s += 1) {
        imprint(x + sin(angle) * s, z + cos(angle) * s, width * 0.55 + 1.14, 0, 2);
      }
    }
    // The two quality levels share the same first flush of plants. Stamp
    // soft contact here once so streamed sectors never re-upload the map.
    let key = 0;
    for (let z = -halfZ; z < halfZ; z += size) {
      for (let x = -halfX; x < halfX; x += size) {
        scatter(field, map, key++, x, z, firstFlush, (x, z, zone, depth, patch, radius) => {
          if (!radius) imprint(x, z, 0.72 + patch * 0.056, 0.32);
          else if (radius > 0.096) imprint(x, z, 0.25 + radius * 1.47, 0.24);
        });
      }
    }
    return field;
  }
  // Terrain data are read-only and may outlive a trip. The GL texture
  // and all active geometry belong to the scene that binds the survey.
  const maps = new WeakMap();
  function paper(map) {
    if (!maps.has(map)) maps.set(map, { field: survey(map), weights: climate(map) });
    const { field, weights } = maps.get(map);
    const tex = new T.DataTexture(field, nx, nz);
    tex.name = "Coastline and wheel impressions";
    tex.minFilter = tex.magFilter = T.LinearFilter;
    tex.needsUpdate = true;
    return { tex, field, weights };
  }

  // A soft watershed replaces hard colour seams. The forest is the residual
  // weight. Only the five other ecoregions consume vertex channels.
  const cols = 2 * halfX + 1,
    rows = 2 * halfZ + 1;
  function climate(map) {
    const values = new Float32Array(cols * rows * 5);
    for (let z = -halfZ; z <= halfZ; z++) {
      for (let x = -halfX; x <= halfX; x++) {
        const zone = map.biome(x, z);
        if (zone) values[((z + halfZ) * cols + x + halfX) * 5 + zone - 1] = 1;
      }
    }
    const scratch = new Float32Array(values.length);
    const blur = (a, b, radius, strip, step, lines, stride) => {
      for (let j = 0; j < lines; j++) {
        for (let c = 0; c < 5; c++) {
          const base = stride * j + c;
          let v = a[base] * (radius + 1);
          for (let q = 1; q <= radius; q++) v += a[base + q * step];
          for (let i = 0; i < strip; i++) {
            b[base + i * step] = v / (2 * radius + 1);
            v += a[base + min(strip - 1, i + radius + 1) * step] - a[base + max(0, i - radius) * step];
          }
        }
      }
    };
    for (const radius of [5, 3]) {
      blur(values, scratch, radius, cols, 5, rows, 5 * cols);
      blur(scratch, values, radius, rows, 5 * cols, cols, 5);
    }
    return values;
  }
  function sample(weights, x, z, v, offset = 0) {
    const l = min(cols - 1, max(0, x + halfX)),
      t = min(rows - 1, max(0, z + halfZ));
    const i = min(cols - 2, floor(l)),
      j = min(rows - 2, floor(t));
    const a = (i + cols * j) * 5,
      b = a + 5 * cols;
    for (let c = 0; c < 5; c++) {
      v[offset + c] = mix(
        mix(weights[a + c], weights[a + 5 + c], l - i),
        mix(weights[b + c], weights[b + 5 + c], l - i),
        t - j
      );
    }
    return v;
  }

  // The land survey above can be shared by all campaigns. A player's
  // roadwork is private to this scene and can be changed while it is live.
  // Store distance (centimetres), material and the sine and cosine of a
  // repeating 2.4m chainage. Interpolation across the join of two repeats
  // preserves the spacing of the stones, even over a sector boundary.
  const samples = 4,
    laneWidth = 2 * halfX * samples + 1,
    laneHeight = 2 * halfZ * samples + 1;
  const laneAt = (x, z) => 4 * (round((z + halfZ) * samples) * laneWidth + round((x + halfX) * samples));
  function laneSurface() {
    return {
      seen: null,
      map: { value: null },
      active: { value: 0 },
      lamp: { value: 0 },
      sectors: new Uint8Array((4 * halfX * halfZ) / (size * size)),
    };
  }
  function layRoute(data, road, areas, terrain) {
    const { points, metres, tier, dye } = road;
    const code = tier * 4 + dye,
      period = tau / 2.4;
    const tangents = [];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      const length = hypot(b.x - a.x, b.z - a.z);
      tangents.push({ x: (b.x - a.x) / length, z: (b.z - a.z) / length, length });
    }
    // Both directions of a turn use the same bisector at the joint. A
    // corner can then fan out without stretching one paver across the bend.
    const joints = points.map((p, i) => {
      const a = tangents[i - 1] || tangents[i],
        b = tangents[i] || a;
      const x = a.x + b.x,
        z = a.z + b.z,
        d = hypot(x, z);
      return d > 0.24 ? { x: x / d, z: z / d } : a;
    });
    let metresSoFar = 0;
    for (let i = 0; i < tangents.length; i++) {
      const a = points[i],
        start = joints[i],
        end = joints[i + 1];
      const { x: dx, z: dz, length } = tangents[i];
      const chain = metres?.[i] ?? metresSoFar;
      metresSoFar += length;
      // Sweep a narrow box down long diagonals. The full segment is
      // retained for projection, so subintervals do not leave end caps.
      for (let d = 0; d < length; d += 6) {
        const x0 = a.x + dx * d,
          z0 = a.z + dz * d;
        const x1 = a.x + dx * min(d + 6, length),
          z1 = a.z + dz * min(d + 6, length);
        const xlo = min(x0, x1) - 2.11,
          xhi = max(x0, x1) + 2.11;
        const zlo = min(z0, z1) - 2.11,
          zhi = max(z0, z1) + 2.11;
        const stride = (2 * halfX) / size;
        for (let v = floor((zlo + halfZ) / size); v <= floor((zhi + halfZ) / size); v++) {
          for (let u = floor((xlo + halfX) / size); u <= floor((xhi + halfX) / size); u++)
            areas[v * stride + u] = 1;
        }
        const west = Math.ceil(xlo * samples),
          east = floor(xhi * samples);
        const north = Math.ceil(zlo * samples),
          south = floor(zhi * samples);
        for (let row = north; row <= south; row++) {
          const z = row / samples;
          let k = laneAt(west / samples, z);
          for (let col = west; col <= east; col++, k += 4) {
            const x = col / samples;
            const t = max(0, min(length, (x - a.x) * dx + (z - a.z) * dz));
            const px = x - a.x - t * dx,
              pz = z - a.z - t * dz;
            const dist = round(sqrt(px * px + pz * pz) * 100);
            if (dist > 206 || dist > data[k] || (dist === data[k] && code <= data[k + 1])) continue;
            // Only cells near the shore need the exact water curve.
            if (terrain[at(x, z) + 1] > 162 || FrostReach.water(x, z) > 0.14) {
              const axial =
                t +
                (px * start.x + pz * start.z) * (1 - fade(t)) +
                (px * end.x + pz * end.z) * (1 - fade(length - t));
              const angle = (chain + axial) * period;
              data[k] = dist;
              data[k + 1] = code;
              data[k + 2] = round(127.5 + 127.5 * cos(angle));
              data[k + 3] = round(127.5 + 127.5 * sin(angle));
            }
          }
        }
      }
    }
  }
  function clearDecks(data) {
    // All six existing decks run east to west. Stop the road just
    // underneath the first plank and keep its sides free of gilding.
    for (const b of FrostReach.bridges) {
      const x0 = Math.ceil((b.x - b.len * 0.5 + 0.12) * samples);
      const x1 = floor((b.x + b.len * 0.5 - 0.12) * samples);
      const z0 = Math.ceil((b.z - b.width * 0.5 + 0.117) * samples);
      const z1 = floor((b.z + b.width * 0.5 - 0.117) * samples);
      for (let j = z0; j <= z1; j++) {
        const offset = laneAt(x0 / samples, j / samples);
        data.fill(255, offset, offset + (x1 - x0 + 1) * 4);
      }
    }
  }

  // The low-detail layer contains both alpha-tested leaves and opaque
  // seed heads and shingle. Trim its indices in place on edits, restoring
  // the exact original triangles when a road moves or disappears. No
  // per-vertex lookup or change to the trunks, bridge or boulder geometry.
  function verge(q, u) {
    const lanes = u.lanes;
    const data = lanes.active.value && lanes.sectors[q.key] ? lanes.map.value.image.data : null;
    if (!q.low || (!data && !q.trimmed)) return;
    q.trimmed = false;
    for (const m of q.low.children) {
      const geo = m.geometry;
      const v = geo.attributes.position.array;
      const index = geo.index;
      const full = geo.userData.verge;
      if (!data && !full) continue;
      let source = full || index.array;
      let count = 0;
      if (data)
        for (let i = 0; i < source.length; i += 3) {
          const a = source[i] * 3,
            b = source[i + 1] * 3,
            c = source[i + 2] * 3;
          const x = (v[a] + v[b] + v[c]) / 3;
          const z = (v[a + 2] + v[b + 2] + v[c + 2]) / 3;
          if (data[laneAt(x, z)] < 151) {
            if (source === index.array) source = geo.userData.verge = index.array.slice();
            continue;
          }
          if (count !== i || full) {
            index.array[count] = source[i];
            index.array[count + 1] = source[i + 1];
            index.array[count + 2] = source[i + 2];
          }
          count += 3;
        }
      if (source === index.array) continue;
      if (!data || count === source.length) {
        index.array.set(source);
        geo.setDrawRange(0, Infinity);
        delete geo.userData.verge;
      } else {
        geo.setDrawRange(0, count);
        q.trimmed = true;
      }
      index.needsUpdate = true;
    }
  }
  function roadwork(u, s) {
    const lanes = u.lanes;
    const lines = s?.lanes?.lines ?? null;
    if (lines === lanes.seen) return;
    lanes.seen = lines;
    const routes = lines && typeof FrostLanes !== "undefined" ? FrostLanes.list(s) : [];
    lanes.active.value = routes.some(Boolean) ? 1 : 0;
    lanes.sectors.fill(0);
    if (lanes.active.value) {
      if (!lanes.map.value) {
        const tex = (lanes.map.value = new T.DataTexture(
          new Uint8Array(laneWidth * laneHeight * 4),
          laneWidth,
          laneHeight
        ));
        tex.name = "Roadbed and paving courses";
        tex.magFilter = tex.minFilter = T.LinearFilter;
      }
      const data = lanes.map.value.image.data;
      data.fill(255);
      for (const road of routes) if (road) layRoute(data, road, lanes.sectors, u.field);
      clearDecks(data);
      lanes.map.value.needsUpdate = true;
    }
    // Lift a complete inlay when a player's road crosses it, rather than
    // leaving half a coat of arms at the edge of the new paving.
    const bed = lanes.active.value ? lanes.map.value.image.data : null;
    const { edges, clear } = u.gate;
    for (let i = 0; i < edges.length; i++)
      clear.value.setComponent(i, bed && edges[i].some((k) => bed[k] < 143) ? 0 : 1);
    for (const q of u.chunks) verge(q, u);
  }

  const pigments = [0xbd5940, 0x75aa6c, 0xd0933e, 0x69b6c9].map((tint) => new T.Color(tint));
  const paving = `
    uniform sampler2D cutLines;
    uniform vec3 laneTint[4];
    uniform float liveLanes, lightLanes;
    // A roadbed shares the ground normal, fog and contact shadows.
    // Joints, dressed edges and bronze all resolve on the fast shader too.
    void surfaceLane(vec2 p, float shore, vec3 rocks, vec3 loam, float grain,
        float fold, float swell, inout vec3 soil, inout vec3 emission,
        out float pressed, out float bevel, out float finish) {
      pressed=0.; bevel=0.; finish=0.;
      if(liveLanes<.5)return;
      float footprintSize=clamp(max(fwidth(p.x),fwidth(p.y)),.003,.42);
      vec2 cell=(p+vec2(${halfX}.,${halfZ}.))*${samples}.;
      vec4 entry=texture2D(cutLines,(cell+.5)/vec2(${laneWidth}.,${laneHeight}.));
      float d=entry.r*2.55;
      if(shore<.15 || d>1.79)return;
      // Material ids are discrete even where a new line crosses an old one.
      float code=floor(texelFetch(cutLines,ivec2(cell+.5),0).g*255.+.5);
      if(code>11.)return;
      float tier=floor(code*.25);
      vec3 tint=laneTint[int(mod(code,4.))];
      float grade=step(1.5,tier);
      float faded=1.-smoothstep(.047,.163,footprintSize);
      float worn=.53*grain+.7*fold+.26*swell;
      float rim=d+.23*worn;
      float coarse=min(.061,footprintSize*.56);
      float pack=(1.-smoothstep(1.146,1.59,rim))*smoothstep(.16,.61,shore);
      float inside=1.-smoothstep(.81,1.31,rim);
      float grit=clamp(.897+.416*grain+.172*fold,.67,1.29);
      // Two compressed wheel grooves, broken stony shoulders and warm loam.
      float mark=abs(d-.671+.092*fold+.047*swell+.036*grain);
      float rut=1.-smoothstep(.017,.124+coarse,mark);
      float lip=1.-smoothstep(.018,.051+coarse,abs(mark-.154));
      float fleck=smoothstep(.317,.503,grain-fold)*(.15+.322*(1.-inside));
      vec3 warm=loam*vec3(1.46,1.122,.817)+vec3(.089,.052,.023)+tint*.022;
      vec3 road=mix(warm,rocks*1.083,fleck)*grit;
      road*=.901+.135*inside-.284*rut+.121*lip;
      bevel=pack*(lip*.031-rut*.064);
      if(tier>.5){
        // Use an unwrapped angle on the path and a symmetric crown across
        // it. The curb has a longer stride and a darker dressed outer face.
        vec2 phase=entry.ba*2.-1.;
        float along=atan(phase.y,phase.x+.00001)*.159154943+.5;
        float lateral=d+(.021*grain+.016*fold)*(1.-.59*grade);
        float kerb=step(1.02,lateral);
        float course=mix(.292,.411,grade);
        float row=lateral/course+.5;
        float repeatCount=mix(mix(6.,5.,grade),4.,kerb);
        float running=along*repeatCount+mix(.5*mod(floor(row),2.),.236,kerb);
        running+=.043*grain+.074*fold;
        vec2 joint=vec2(mix(fract(row),clamp((lateral-1.02)/.316,0.,1.),kerb),fract(running));
        vec2 wall=abs(joint-.5);
        vec2 gap=(.5-wall)*vec2(mix(course,.316,kerb),2.4/repeatCount);
        float corner=max(0.,.088-gap.x-gap.y);
        float height=min(gap.x,gap.y)-.169*corner+.002*swell;
        float bed=smoothstep(.005-coarse,.021+coarse,height);
        float face=bed*(1.-smoothstep(.017,.049+coarse,height));
        float edgeLight=dot(joint-.5,vec2(-.839,.741));
        float pattern=fract((floor(row)+.621*mod(floor(running),repeatCount))*.6887);
        float variation=.87+.315*pattern;
        vec3 chalk=vec3(.136,.121,.094);
        vec3 slate=vec3(.052,.076,.094);
        vec3 stone=mix(chalk,slate,grade)+rocks*mix(1.23,.83,grade);
        stone*=mix(.931,variation,faded)*grit;
        stone=mix(stone,stone*vec3(.881,.849,.781)+vec3(.046,.033,.012),kerb);
        vec3 paved=stone*mix(.844,.357+.716*bed+face*(.063+edgeLight*.648),faded);
        float border=1.-smoothstep(.021,.067+coarse,abs(d-1.021));
        paved*=1.-.404*border;
        float inlay=0.;
        if(grade>.5){
          vec3 bronze=vec3(.593,.321,.084)*grit;
          float stripe=1.-smoothstep(.061-coarse*.38,.083+coarse,abs(d-.942));
          float wireDistance=abs(abs(d-.942)-.09);
          float wire=1.-smoothstep(.009,.024+coarse,wireDistance);
          float lock=abs(fract(along*2.+.5)-.5)*1.2+abs(d-.942);
          float bead=1.-smoothstep(.042,.076+coarse,lock);
          float paint=stripe*(.79+.21*bed);
          float copper=max(wire,bead);
          paved=mix(paved,tint*grit*1.137,paint);
          paved=mix(paved,bronze,.887*copper);
          // A cut-stone lozenge every 2.4m along the lantern road.
          float facet=abs(along-.5)*2.4+d*.97+.009*grain;
          float stud=1.-smoothstep(.207,.246+coarse,facet);
          float frame=1.-smoothstep(.023,.037+coarse,abs(facet-.276));
          float outer=1.-smoothstep(.304,.352+coarse,facet);
          paved=mix(paved,slate*.564,outer*.911);
          paved=mix(paved,tint*grit,stud);
          paved=mix(paved,bronze,frame*.876);
          inlay=max(outer,copper);
          // Use both the coloured glaze and the thin metal return at
          // night. Keep light low enough for real lamp pools to dominate.
          float visible=pack*lightLanes*(.51+.49*faded);
          emission+=visible*(tint*(paint*.408+stud*.277)
                      +vec3(.202,.095,.029)*(copper+.72*frame));
        }
        float cut=1.-smoothstep(1.297-coarse,1.389+coarse,d+.036*worn);
        pack=max(pack,cut*smoothstep(.25,.741,shore));
        road=mix(road,paved,cut);
        bevel=pack*cut*faded*(.101*bed+.039*face-.046*border+.038*inlay);
        finish=cut*pack*(.31+.173*grade+.339*inlay);
      }
      soil=mix(soil,road,pack);
      pressed=pack;
    }
  `;

  // A wind rose under the north gate and a different guild stone for
  // each outgoing road. Bake four reliefs once. The image has no dependency
  // on screen resolution, language, framerate or the player's saved roads.
  const sealSize = 192;
  let sealPixels;
  function engrave() {
    const n = sealSize, width = 2 * n;
    const data = new Uint8Array(width * width * 4);
    let tile = 0;
    // Fill a cut silhouette in the local stone frame. Depth in alpha drives
    // bevels on the close camera while the mip chain keeps distant cuts quiet.
    function cut(ink, depth, points, scale = 1) {
      const xy = points.map((v) => n * (0.5 + v * scale / 200));
      const offset = (tile % 2) * n + floor(tile / 2) * n * width;
      const xs = [];
      let top = 0, bottom = n;
      for (let i = 1; i < xy.length; i += 2) {
        top = max(top, xy[i]);
        bottom = min(bottom, xy[i]);
      }
      for (let y = round(bottom); y < round(top); y++) {
        xs.length = 0;
        const scan = y + 0.5;
        for (let j = xy.length - 2, i = 0; i < xy.length; j = i, i += 2) {
          const a = xy[j + 1], b = xy[i + 1];
          if ((a < scan) !== (b < scan)) xs.push(round(mix(xy[j], xy[i], (scan - a) / (b - a))));
        }
        xs.sort((a, b) => a - b);
        for (let j = 1; j < xs.length; j += 2) {
          let k = 4 * (offset + y * width + xs[j - 1]);
          for (let x = xs[j - 1]; x < xs[j]; x++, k += 4) {
            data[k] = ink >> 16;
            data[k + 1] = ink >> 8;
            data[k + 2] = ink;
            data[k + 3] = depth;
          }
        }
      }
    }
    function circle(x, y, r, count = 32) {
      const points = [];
      for (let i = 0; i < count; i++) points.push(x + r * sin(tau * i / count), y + r * cos(tau * i / count));
      return points;
    }
    const groove = 0x332d27, edge = 0xb99b63, light = 0xdbc99b, brass = 0x9e7443;
    function pin(x, y) {
      cut(groove, 56, circle(x, y, 4.5, 8));
      cut(edge, 201, circle(x, y, 3.2, 8));
    }
    // The broad end of the shield faces the incoming rider. The narrow
    // gable and the relief itself point along the first actual road segment.
    const shield = [0, 94, 58, 74, 91, 43, 91, -38, 64, -72, 31, -85, -31, -85, -64, -72, -91, -38, -91, 43, -58, 74];
    for (; tile < 3; tile++) {
      cut(groove, 41, shield);
      cut(0x988975, 123, shield, 0.96);
      cut(groove, 57, shield, 0.87);
      cut(brass, 132, shield, 0.828);
      cut([0x765337, 0x385746, 0x345467][tile], 101, shield, 0.775);
      for (const side of [-1, 1]) {
        pin(83 * side, 32);
        pin(83 * side, -30);
        pin(27 * side, -78);
      }
      if (tile === 0) {
        // Wheat ears in gold leaf with a pair of curved awns.
        cut(edge, 155, [-4, -56, 4, -56, 2, 32, -2, 32]);
        cut(light, 182, [0, 62, 10, 44, 0, 32, -10, 44]);
        for (const side of [-1, 1]) {
          const s = (x) => x * side;
          cut(edge, 174, [s(2), -47, s(47), -8, s(34), -35, s(7), -51]);
          for (const y of [-27, -5, 17]) {
            cut(light, 186, [s(3), y, s(29), y + 6, s(44), y + 30, s(10), y + 16]);
          }
        }
      } else if (tile === 1) {
        // The forest road, climbing from green foothills to a pale treeline.
        cut(edge, 153, [-8, -49, 8, -49, 6, 12, -6, 12]);
        for (const side of [-1, 1]) {
          const face = [0, 61, 35, 19, 19, 21, 47, -9, 28, -6, 59, -36, 19, -30, 0, -37];
          cut(side < 0 ? 0xddd6b6 : 0xa6b99a, side < 0 ? 195 : 167,
            face.map((v, i) => i % 2 ? v : v * side));
        }
      } else {
        // Mariner's hull with two sails and a swallowtail pennant.
        cut(brass, 158, [-5, -24, 2, -24, 2, 59, -5, 59]);
        cut(edge, 178, [0, 58, 37, 55, 26, 50, 31, 45, 0, 48]);
        cut(0xddd5b6, 185, [-10, 47, -10, -11, -56, -16, -23, 14]);
        cut(light, 186, [7, 40, 36, 28, 54, -2, 51, -13, 7, -10, 14, 14]);
        cut(edge, 175, [-57, -21, 0, -26, 58, -19, 34, -39, -31, -39]);
        cut(0xa9bcb8, 136, [-41, -46, -13, -43, 10, -49, 36, -45, 12, -56, -13, -51]);
      }
    }
    // Individual radial stones frame a split, faceted compass rose.
    cut(groove, 31, circle(0, 0, 96));
    for (let i = 0; i < 24; i++) {
      const a = tau * i / 24 + 0.014, b = tau * (i + 1) / 24 - 0.014;
      cut([0x948777, 0x797570, 0x9e9583, 0x8a806c][i % 4], 116,
        [94 * sin(a), 94 * cos(a), 94 * sin(b), 94 * cos(b), 78 * sin(b), 78 * cos(b), 78 * sin(a), 78 * cos(a)]);
      if (i % 3 === 0) pin(86 * sin((a + b) / 2), 86 * cos((a + b) / 2));
    }
    cut(edge, 139, circle(0, 0, 75));
    cut(0x484c4e, 94, circle(0, 0, 72));
    cut(brass, 131, circle(0, 0, 50));
    cut(0x3b3f43, 92, circle(0, 0, 47));
    for (let i = 0; i < 8; i++) {
      const a = tau * i / 8, x = sin(a), y = cos(a), r = i % 2 ? 45 : 69;
      for (const side of [-1, 1]) {
        cut(side < 0 ? light : brass, side < 0 ? 179 : 146,
          [0, 0, r * x, r * y, 21 * x + side * 11 * y, 21 * y - side * 11 * x]);
      }
    }
    cut(groove, 62, circle(0, 0, 16, 12));
    cut(edge, 171, circle(0, 0, 13, 12));
    cut(0x547874, 192, circle(0, 0, 8, 12));
    // Add low relief for the Lambert path too, using the actual cut depth.
    for (let k = 4 * width; k < data.length - 4 * width; k += 4) {
      if (!data[k + 3]) continue;
      const bevel = (data[k + 7] - data[k - 1] + data[k + 3 - 4 * width] - data[k + 3 + 4 * width]);
      const f = 1 + min(0.29, max(-0.42, bevel * 0.0027));
      for (let i = k; i < k + 3; i++) data[i] = min(255, round(data[i] * f));
    }
    return data;
  }

  function gateway(map, u) {
    const { x, z } = map.spawn;
    const exits = [];
    for (const path of map.roads) {
      for (let i = 0; i < path.length; i++) {
        if (path[i].x !== x || path[i].z !== z) continue;
        for (const next of [path[i - 1], path[i + 1]]) {
          if (next && next.z < z) exits.push(new T.Vector2(next.x - x, next.z - z).normalize());
        }
      }
    }
    exits.sort((a, b) => a.x - b.x);
    // The centre stone sits farther up its road to clear the stag's antlers
    // in the initial follow camera. The outer two clear the gate towers.
    const arms = exits.map((v, i) => new T.Vector3(v.x, v.y, i === 1 ? 9.4 : 4.48));
    const tex = new T.DataTexture((sealPixels ??= engrave()), 2 * sealSize, 2 * sealSize);
    tex.name = "North gate inlaid waymarks";
    tex.colorSpace = T.SRGBColorSpace;
    tex.generateMipmaps = true;
    tex.anisotropy = u.cheap ? 1 : 4;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.magFilter = T.LinearFilter;
    tex.needsUpdate = true;
    u.tracks.value.addEventListener("dispose", () => tex.dispose());
    // Shield half-width and half-length, then the radius of the wind rose.
    const span = new T.Vector3(1.05, 1.5, 1.52);
    const edges = [...arms, null].map((dir) => {
      const forward = dir || arms[1];
      const points = [];
      for (let i = 0; i < 8; i++) {
        const side = (dir ? span.x : span.z) * 0.87 * sin(i * tau / 8);
        const along = (dir ? dir.z : 0) + (dir ? span.y : span.z) * 0.87 * cos(i * tau / 8);
        points.push(laneAt(x + forward.x * along - forward.y * side, z + forward.y * along + forward.x * side));
      }
      return points;
    });
    return {
      relief: { value: tex },
      centre: { value: new T.Vector2(x, z) },
      arms: { value: arms },
      span: { value: span },
      clear: { value: new T.Vector4(1, 1, 1, 1) },
      edges,
    };
  }

  const terrainUV =
    `
    uniform sampler2D tracks;
    vec4 footprint(vec2 p) {
      return texture2D(tracks,(p*` +
    pitch +
    `.+vec2(` +
    halfX * pitch +
    `.5,` +
    halfZ * pitch +
    `.5))/vec2(` +
    nx +
    `.,` +
    nz +
    `.));
    }
    vec2 mirrored(vec2 p) { return abs(fract(p*.5)*2.-1.)*.968+.016; }
  `;
  function trailMaterial(u, cheap) {
    const m = cheap
      ? new T.MeshLambertMaterial({ map: Art.maps[5] })
      : new T.MeshStandardMaterial({ map: Art.maps[5], roughness: 0.86, metalness: 0.016 });
    m.name = "Twilight cartways";
    m.userData.sharedMap = true;
    m.onBeforeCompile = (shader) => {
      shader.uniforms.tracks = u.tracks;
      shader.uniforms.climateStone = { value: Art.maps[1] };
      shader.uniforms.forecast = u.showers.uniforms.squall;
      shader.uniforms.cloudWind = u.showers.uniforms.snowWind;
      shader.uniforms.overcast = u.showers.uniforms.pitched;
      shader.uniforms.cutLines = u.lanes.map;
      shader.uniforms.guildStone = u.gate.relief;
      shader.uniforms.gate = u.gate.centre;
      shader.uniforms.arms = u.gate.arms;
      shader.uniforms.gateSpan = u.gate.span;
      shader.uniforms.clearStones = u.gate.clear;
      shader.uniforms.liveLanes = u.lanes.active;
      shader.uniforms.lightLanes = u.lanes.lamp;
      shader.uniforms.laneTint = { value: pigments };
      shader.vertexShader =
        `
        attribute vec4 climate;
        attribute float harvest;
        varying vec4 blendZone;
        varying float dryWheat;
      ` +
        shader.vertexShader.replace(
          "#include <uv_vertex>",
          `
        #include <uv_vertex>
        blendZone = climate;
        dryWheat = harvest;
      `
        );
      shader.fragmentShader =
        terrainUV +
        paving +
        `
        varying vec4 blendZone;
        varying float dryWheat;
        uniform sampler2D climateStone;
        uniform sampler2D guildStone;
        uniform vec2 gate;
        uniform vec3 gateSpan, arms[3];
        uniform vec4 clearStones;
        uniform vec4 forecast, cloudWind;
        uniform vec3 overcast;
      ` +
        shader.fragmentShader
          .replace(
            "#include <map_fragment>",
            `
        vec2 p=vMapUv;
        vec4 stamp=footprint(p);
        float shore=(stamp.g*255.-128.)*.05;
        float line=stamp.r*5.;
        // Large changes in the soil colour are independent of pore detail.
        float swell=sin(p.x*.57+sin(p.y*.43)*1.91)*.31+sin(p.y*1.21+p.x*.11)*.17;
        float fold=sin(p.x*2.71+p.y*.81+sin(p.y*1.57))*.12;
        // Keep dressed paving square. The surrounding soil drifts and
        // curls with the watershed, with finer grain on a second axis.
        vec2 m=mirrored(p*.208+vec2(.27,.88));
        vec2 driftUV=vec2(swell*.34,fold*.79-swell*.21);
        vec2 n=mirrored(mat2(.149,.211,-.211,.149)*(p+driftUV));
        vec2 k=mirrored(mat2(.079,.137,-.137,.079)*(p-driftUV)+vec2(.63,.8));
        vec2 sod=mirrored(mat2(.18,-.077,.077,.18)*p+driftUV*.28);
        vec2 fines=mirrored(mat2(.313,.472,-.472,.313)*p);
        vec3 turf=texture2D(map,sod*vec2(1./3.,.5)+vec2(0.,.5)).rgb;
        vec3 loam=texture2D(map,n*vec2(.196,.5)+vec2(.384,.5)).rgb;
        vec3 stone=texture2D(climateStone,n*.5+vec2(.5,.5)).rgb;
        vec3 crown=texture2D(climateStone,k*.5+vec2(.5,.5)).rgb;
        vec3 chips=texture2D(climateStone,fines*.5+vec2(.5,.5)).rgb;
        float grit=clamp(dot(chips,vec3(1.34,3.2,.88))-.31,-.28,.41);
        float grain=clamp(dot(turf,vec3(.86,3.94,1.21))+crown.r-.36+grit*.29,-.41,.61);
        float tuft=smoothstep(-.29,.43,swell+grain*1.42+fold);
        float rut=line+.16*fold+.066*grain+.055*swell;
        float wear=smoothstep(-.16,.68,.236-.71*grain+fold+.39*swell);
        float drift=sin(p.x*1.57+p.y*2.12)*sin(.91*p.y-1.991*p.x);
        float grass=smoothstep(1.24,2.17,line+.52*swell+.58*fold+.51*grain)*stamp.a;
        float tracksOn=smoothstep(.41,.92,stamp.a);
        float scar=(1.-smoothstep(.02,.187,abs(rut-.741+drift*.043)))*(.31+.69*wear);
        float rim=1.-smoothstep(.016,.063,abs(abs(rut-.741)-.172));
        float verge=(1.-grass)*smoothstep(1.27,1.73,line);
        vec3 rock=mix(stone,crown,.35+.21*swell);
        // Soft pockets of humus and bright moss follow boulders and trees.
        float moss=clamp((1.-stamp.b)*1.63+.42*grain-.14*swell,0.,1.);
        float mottles=smoothstep(-.12,.49,swell+fold+grit*.43);
        vec3 woodland=turf*mix(vec3(.64,1.18,.93),vec3(1.19,1.07,.68),tuft);
        woodland=mix(woodland,rock*vec3(.644,.91,.83),.134+.185*tuft);
        woodland=mix(woodland,mix(loam*vec3(.77,.674,.53),turf*vec3(.81,1.18,.62),mottles),.61*moss);
        vec3 path=loam*vec3(.998,.921,.851)+rock*.218+chips*.051;
        path=mix(path,woodland*.82,.059+.279*smoothstep(.71,1.78,rut)*tuft);
        float harbor=blendZone.w;
        float raised=0., roadGloss=0.;
        if(harbor>.001) {
          float footprintSize=max(fwidth(p.x),fwidth(p.y));
          float foreground=1.-smoothstep(.059,.194,footprintSize);
          vec3 course=texture2D(map,m*vec2(1./3.,.5)+vec2(2./3.,.5)).rgb;
          float foundations=harbor*(.927-.267*tuft)*(1.-verge);
          float track=smoothstep(.16,.84,stamp.a);
          vec3 setts=course*vec3(1.27,1.15,1.068)*(.96+.113*mottles);
          setts*=1.+track*(.14*rim*wear-.204*scar);
          path=mix(path,setts,foundations);
          raised=-.043*foundations*track*scar;
          roadGloss=.081*foundations;
          // Reuse the wheel survey for the chisel-cut shoulder. The stones
          // follow bends and the outer outline of a fork without mitre seams.
          float d=abs(line+.105*swell+.087*fold+.039*grain-1.224);
          float aa=min(.057,.53*footprintSize);
          float edge=harbor*foreground*(1.-smoothstep(.131-aa,.188+aa,d));
          if(edge>.001) {
            vec2 blocks=mat2(1.793,.389,-.389,1.793)*p+.027*grain+.059*fold;
            vec2 face=fract(blocks)-.5;
            float gap=min(.137-d,(.5-max(abs(face.x),abs(face.y)))*.546);
            float bed=smoothstep(.002-aa,.025+aa,gap);
            float lip=bed*(1.-smoothstep(.016,.047+aa,gap));
            float shade=fract(dot(floor(blocks),vec2(.7167,.3139)));
            vec3 trim=vec3(.104,.099,.082)+rock*.668+loam*.28;
            trim*=.36+bed*(.53+.23*shade)+lip*(.116+.37*(face.y-face.x));
            path=mix(path,trim,edge);
            raised+=edge*(.119*bed+.021*lip-.053);
          }
          // These are physical stones below the weather, ground shadows and
          // custom roadbed. Only sample the atlas at the gate itself.
          vec2 delta=p-gate;
          float breadth=max(arms[0].z,arms[2].z)+gateSpan.x;
          if(abs(delta.x)<breadth && delta.y<gateSpan.z
              && delta.y>-(arms[1].z+gateSpan.y) && foreground>.001) {
            vec3 axis=arms[1];
            vec2 panel=vec2(1.,0.);
            float open=clearStones.y;
            float north=dot(delta,axis.xy);
            if(dot(delta,arms[0].xy)>north) {
              axis=arms[0];
              panel=vec2(0.);
              open=clearStones.x;
            } else if(dot(delta,arms[2].xy)>north) {
              axis=arms[2];
              panel=vec2(0.,1.);
              open=clearStones.z;
            }
            vec2 uv=vec2(dot(delta,vec2(-axis.y,axis.x)),dot(delta,axis.xy)-axis.z)/gateSpan.xy;
            if(dot(delta,delta)<4.) {
              panel=vec2(1.);
              open=clearStones.w;
              uv=vec2(delta.x,-delta.y)/gateSpan.z;
            }
            uv+=vec2(.016*grain+.011*fold,.013*grit-.012*grain);
            float rimStone=max(abs(uv.x),abs(uv.y));
            if(rimStone<.99 && open>.5) {
              vec4 crest=texture2D(guildStone,(panel+.5+uv*.5)*.5);
              float mask=foreground*smoothstep(.018,.116,crest.a)*(1.-smoothstep(.954,.99,rimStone));
              mask*=.973-.391*smoothstep(.26,.47,grain+.39*fold-.148*grit);
              vec3 inlay=crest.rgb*(.921+.163*swell+.179*grit)+rock*.097;
              path=mix(path,inlay,mask);
              raised=mix(raised,(crest.a-.32)*.28,mask);
              roadGloss=mix(roadGloss,crest.a*.524,mask);
            }
          }
          woodland=mix(woodland,turf*vec3(1.71,1.31,.85),harbor*.76);
        }
        if(dryWheat>.001) {
          vec3 straw=texture2D(map,n*vec2(1./3.,.5)+vec2(2./3.,0.)).rgb;
          vec3 meadow=mix(turf*vec3(2.04,1.37,.79),straw*vec3(.92,.72,.58),.09+.37*tuft+.16*mottles);
          woodland=mix(woodland,meadow,dryWheat);
          path*=vec3(1.)+dryWheat*vec3(.24,.029,-.046);
        }
        float embers=0.;
        if(blendZone.x>.001) {
          vec3 slag=texture2D(climateStone,k*.5).rgb;
          float lava=max(0.,slag.r-slag.g*1.31-.073);
          embers=blendZone.x*lava*grass*smoothstep(.21,.65,tuft);
          vec3 cinder=mix(vec3(.64,.68,.71),vec3(1.36,.79,.63),clamp(.18+.7*tuft+.38*mottles,0.,1.));
          woodland=mix(woodland,slag*cinder+rock*.099,blendZone.x);
          path=mix(path,loam*vec3(.88,.54,.44)+rock*.35,blendZone.x);
        }
        if(blendZone.y>.001) {
          vec3 ice=texture2D(climateStone,k*.5+vec2(.5,0.)).rgb;
          float dune=smoothstep(-.17,.61,swell+fold+grit*.53+.18-.51*moss);
          vec3 frost=mix(vec3(.39,.49,.61)+ice*.31,ice*vec3(.91,1.13,1.14),tuft*.72);
          frost=mix(frost,vec3(.57,.64,.72)+chips*.38,dune*.46);
          woodland=mix(woodland,frost,blendZone.y);
          path=mix(path,rock*vec3(.83,1.,1.19)+ice*.57,blendZone.y);
        }
        float gravel=max(blendZone.z*.65,1.-smoothstep(.12,2.35,shore+swell*.84+grain*.12));
        float strand=1.-smoothstep(.07,.28,abs(shore-.599+fold*1.29+grit*.23));
        vec3 pebbles=mix(rock*vec3(.57,.74,.81),loam,.46+.32*swell);
        pebbles=mix(pebbles,chips*vec3(1.38,1.21,.96),.35+.36*strand);
        woodland=mix(woodland,pebbles,gravel);
        path=mix(path,loam*vec3(.87,.92,.89),gravel*.36);
        vec3 soil=mix(path,woodland,grass);
        float puddle=(1.-smoothstep(-.14,.82,shore+fold+grain*.34))+.39*scar*(1.-tuft)*tracksOn;
        float dirt=(1.-.316*scar+.138*rim*wear)*(.84+.24*swell+.121*tuft+.064*drift);
        soil*=mix(1.,dirt,tracksOn*(1.-.74*harbor)*(1.-grass));
        soil*=vec3(1.)-puddle*vec3(.47,.39,.28);
        float pressed, bevel, finish;
        surfaceLane(p,shore,rock,loam,grain,fold,swell,soil,totalEmissiveRadiance,pressed,bevel,finish);
        bevel+=raised*(1.-pressed);
        finish+=roadGloss*(1.-pressed);
        float pore=clamp(.963+.38*grain+.214*fold+.46*grit,.51,1.34);
        soil*=mix(pore,1.,pressed)*mix(.07+.93*stamp.b,.57+.43*stamp.b,pressed);
        // Rain darkens porous loam. Water in the wheel ruts returns
        // a broken strip of sky when seen at a glancing angle.
        float film=forecast.w*clamp(.684+.228*scar+.432*fold-.511*grain+.27*pressed,.08,1.);
        float pools=film*smoothstep(.17,.643,.453+fold+.164*scar-.211*tuft-.161*swell);
        float rimWet=1.-clamp(abs(dot(normalize(vViewPosition),mat3(viewMatrix)[1])),.0,1.);
        float polish=pools*mix(.48,1.,1.-grass)*(.071+.621*rimWet*rimWet*rimWet);
        soil*=vec3(1.)-film*vec3(.379,.282,.199);
        soil=mix(soil,overcast*.41,polish);
        totalEmissiveRadiance+=polish*overcast*.337;
        diffuseColor.rgb*=soil;
        totalEmissiveRadiance+=vec3(1.,.118,.012)*embers*(1.-pressed);
      `
          )
          .replace(
            "#include <normal_fragment_maps>",
            `
        #include <normal_fragment_maps>
        float relief=dot(soil,vec3(.51,.84,.27))+bevel
          +(.14*grit+.086*grain-.119*scar*tracksOn)*(1.-pressed);
        vec2 reliefSlope=clamp(vec2(dFdx(relief),dFdy(relief)),vec2(-.21),vec2(.21));
        normal=normalize(normal-vec3(reliefSlope,0.)*1.29*(1.-.62*pools));
      `
          )
          .replace(
            "#include <roughnessmap_fragment>",
            `
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(.91-.61*puddle*(1.-pressed)-.134*(1.-grass)-.424*finish-.44*pools,.236,.93);
      `
          );
    };
    return m;
  }

  // Ground is almost flush with the movement plane. Below the high-water
  // line it steepens quickly so the exposed stone rim never looks like a rug.
  function floorY(d, x, z) {
    const rough = 0.009 * sin(x * 2.673 + z * 0.67) + 0.006 * sin(z * 3.439 - x * 1.03);
    if (d > 0.37) return rough - 0.012;
    const slope = 0.4 - d * 1.13;
    return -min(2.3, max(0, slope)) + rough - 0.012;
  }
  function patch(group, u, west, north) {
    const { field } = u;
    let hi = 0,
      lo = 255;
    for (let z = north; z <= north + size; z++) {
      for (let x = west; x <= west + size; x++) {
        const d = field[offset(x, z) + 1];
        hi = max(hi, d);
        lo = min(lo, d);
      }
    }
    if (hi < 99) return false;
    const density = lo < 151 ? 2 : 1,
      n = size * density,
      w = n + 1;
    const count = w * w,
      p = new Float32Array(count * 3);
    const tex = new Float32Array(count * 2),
      climate = new Float32Array(count * 4);
    const harvest = new Float32Array(count),
      idx = new Uint16Array(n * n * 6);
    const blend = [0, 0, 0, 0, 0];
    let k = 0;
    for (let j = 0; j <= n; j++) {
      const z = north + j / density;
      for (let i = 0; i <= n; i++) {
        const x = west + i / density,
          index = j * w + i;
        const d = (field[offset(x, z) + 1] - 128) * 0.05;
        p[index * 3] = tex[index * 2] = x;
        p[index * 3 + 2] = tex[index * 2 + 1] = z;
        // Both sides of a wet/dry tile join interpolate the same edge.
        let y = floorY(d, x, z);
        if (density > 1 && d > 0.87 && (i === 0 || j === 0 || i === n || j === n) && (i + j) % 2) {
          const dx = (i % 2) * 0.5,
            dz = (j % 2) * 0.5;
          y = (floorY(d, x - dx, z - dz) + floorY(d, x + dx, z + dz)) / 2;
        }
        p[index * 3 + 1] = y;
        sample(u.weights, x, z, blend);
        for (let c = 0; c < 4; c++) climate[index * 4 + c] = blend[c];
        harvest[index] = blend[4];
        if (!i || !j) continue;
        const a = index - w - 1;
        idx[k++] = a;
        idx[k++] = index - 1;
        idx[k++] = index;
        idx[k++] = a;
        idx[k++] = index;
        idx[k++] = a + 1;
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(p, 3));
    geo.setAttribute("uv", new T.BufferAttribute(tex, 2));
    geo.setAttribute("climate", new T.BufferAttribute(climate, 4));
    geo.setAttribute("harvest", new T.BufferAttribute(harvest, 1));
    geo.setIndex(new T.BufferAttribute(idx, 1));
    Art.hills.grades(geo, p);
    const mesh = new T.Mesh(geo, u.trail);
    mesh.name = "Meadow, trail and shingle";
    mesh.receiveShadow = mesh.userData.solidGround = true;
    mesh.renderOrder = -2;
    Art.hills.range(mesh, u);
    group.add(mesh);
    return true;
  }
  // The camera aperture lives in world coordinates. In map view all sight
  // rays are parallel. In pursuit mode the cone opens from the lens towards
  // both shoulders. Use the same shutter for rocks, leaf sprays and timbers.
  const opening = `
    varying vec3 thicket;
    varying float gradeRise;
    uniform vec3 voyager;
    uniform vec4 sightLine;
    uniform float chaseLens;
    void reveal(vec3 p) {
      vec3 delta=p-voyager;
      delta.y+=gradeRise;
      float z=dot(delta,sightLine.xyz);
      if(z<-.42) return;
      vec3 across=delta-sightLine.xyz*z;
      across.y*=.84;
      float u=max(0.,z)/sightLine.w;
      // While placing a camp, frame the full canopy and the tethered
      // mount instead of the width of the traveller's shoulders.
      float limit=chaseLens>1.5 ? mix(3.75,1.87,clamp(u,0.,1.))
        : mix(2.41,mix(1.57,.89,clamp(u,0.,1.)),chaseLens);
      // Remove a crown inside the near plane altogether, never the trunk foot.
      float d=length(across)-limit;
      if(chaseLens>.5) d=min(d,(.66-u)*4.);
      float mask=smoothstep(-.16,.28,d);
      float footing=chaseLens>1.5 ? 0. : 1.-smoothstep(.17,.65,p.y);
      // A low branch can cross the face at almost the eye's own depth.
      float depth=max(z,dot(delta.xz,sightLine.xz));
      float coverage=mix(mask,1.,max(footing,1.-smoothstep(-.33,.01,depth)));
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      if(coverage<=grain) discard;
    }
  `;
  function cover(material, u, kind) {
    material.userData.sharedMap = true;
    material.name = "Highland " + kind;
    material.customProgramCacheKey = () => "reach-cover-" + kind;
    const grass = kind === "meadow";
    const plant = grass || kind === "evergreen" || kind === "hedges";
    material.onBeforeCompile = (shader) => {
      shader.uniforms.voyager = u.eye;
      shader.uniforms.sightLine = u.line;
      shader.uniforms.chaseLens = u.perspective;
      shader.uniforms.haven = u.camp;
      shader.uniforms.breeze = u.clock;
      shader.uniforms.tradeWind = u.showers.uniforms.snowWind;
      const sway = plant
        ? `
        // Gusts move through the grove before lifting the thinner tips.
        vec2 stem=position.xz;
        float wave=sin(dot(stem,vec2(.47,.28))-breeze*1.75);
        float gust=.59+.38*sin(dot(stem,vec2(.14,-.21))-breeze*.89);
        gust+=tradeWind.z*.179*sin(dot(stem,vec2(.69,-.39))-breeze*3.6);
        float ripple=sin(stem.y*2.73+stem.x*1.96-breeze*3.54);
        float lift=max(position.y,0.);
        ` +
          (grass
            ? `
        float bend=lift*(.148*wave*gust+.045*ripple);
        vec2 stepAway=stem-voyager.xz;
        float range=length(stepAway);
        float flatten=(1.-smoothstep(.17,1.02,range))*(1.-step(3.,voyager.y));
        float edge=smoothstep(29.,39.8,range);
        float cloth=1.-smoothstep(2.07,2.45,length(stem-haven));
        transformed.xz+=vec2(bend,.32*bend+.036*lift*wave)+lift*.56*flatten*stepAway;
        transformed.xz+=tradeWind.xy*lift*tradeWind.z*(.137+.174*gust);
        transformed.y-=lift*max(max(.76*flatten,edge),1.18*cloth);
        `
            : `
        float bend=min(.137,lift*.018)*gust;
        transformed.x+=bend*(wave+.21*ripple);
        transformed.z+=bend*.52*sin(stem.y*.58-breeze*1.48);
        transformed.xz+=tradeWind.xy*tradeWind.z*min(.138,lift*.022)*gust;
        transformed.y+=bend*.18*ripple;
        `)
        : "";
      shader.vertexShader =
        `
        varying vec3 thicket;
        uniform vec2 haven;
        uniform vec4 tradeWind;
        uniform vec3 voyager;
        uniform float breeze;
      ` +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n" + sway + "\n thicket=(modelMatrix*vec4(transformed,1.)).xyz;"
        );
      if (plant) {
        const color =
          kind === "hedges"
            ? `
          if(vMapUv.y>.5 && vMapUv.x<.5) {
            float d=dot(sampledDiffuseColor.rgb,vec3(.353,.621,.122));
            sampledDiffuseColor.rgb=mix(sampledDiffuseColor.rgb,vec3(d),.79);
          }`
            : kind === "evergreen"
              ? `
          // Suppress the pale matte between the outermost needles.
          sampledDiffuseColor.rgb*=.46+.54*smoothstep(.84,.973,sampledDiffuseColor.a);`
              : "";
        const leaves = T.ShaderChunk.map_fragment.replace(
          "diffuseColor *= sampledDiffuseColor;",
          color + "\n diffuseColor *= sampledDiffuseColor;"
        );
        shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", leaves).replace(
          "#include <normal_fragment_maps>",
          `
            #include <normal_fragment_maps>
            vec3 canopyUp = (viewMatrix * vec4(0.,1.,0.,0.)).xyz;
            normal = normalize(normal + canopyUp * ${grass ? "1.37" : ".34"});
          `
        );
      }
      if (kind === "stonework") {
        // Trunks reuse the rock and bridge batch. Negative U encodes
        // furrowed bark, silver birch, burned wood and frosted fir.
        const wood = T.ShaderChunk.map_fragment.replace(
          "diffuseColor *= sampledDiffuseColor;",
          `
          if(vMapUv.x < 0.) {
            float species=floor(-vMapUv.x);
            float strand=fract(-vMapUv.x);
            vec2 q=vec2(strand, vMapUv.y);
            float twist=sin(q.y*18.+q.x*25.)*.014+sin(q.y*6.-q.x*19.)*.021;
            q.x+=twist;
            vec2 knots=.5-abs(fract(q*vec2(.86,.343)+.061)-.5);
            vec3 bark=texture2D(map,vec2(.34,.01)+knots*vec2(.637,.953)).rgb;
            float ridge=sin(q.x*73.+bark.g*2.);
            float fiber=clamp(dot(bark,vec3(.82,2.15,.66))+.17*ridge+.35,.24,1.62);
            float damp=1.-smoothstep(.07,.93,thicket.y-.14*ridge+bark.g);
            vec3 shell=vec3(.172,.096,.057);
            if(species==1.) {
              float lenticel=sin(thicket.y*33.+twist*52.+bark.r*3.);
              float chip=sin(thicket.y*6.8+q.x*24.+bark.g*19.+twist*4.);
              float split=smoothstep(.26,.97,chip+bark.g)*smoothstep(.55,1.1,lenticel+bark.g);
              shell=mix(vec3(.59,.55,.467),vec3(.106,.072,.059),split*.94);
              fiber=.44+.61*fiber;
            }
            if(species==2.) shell=mix(vec3(.056,.04,.044),vec3(.19,.073,.041),max(0.,ridge)*bark.g*1.9);
            if(species==3.) shell=mix(shell,vec3(.29,.33,.36),damp*.79);
            if(species<2.) shell=mix(shell,vec3(.106,.113,.039),damp*.73);
            sampledDiffuseColor.rgb=shell*fiber;
          } else if(vMapUv.x>1.) {
            // One sloping bed continues across facets, including the
            // little companion blocks. Retain the original snow-cap tile.
            float biome=mod(floor(vMapUv.x)-2.,8.);
            bool offshore=vMapUv.x>9.;
            vec2 rockUV=vec2(dot(thicket,vec3(.28,.02,.19)),dot(thicket,vec3(.057,.31,-.205)));
            vec2 faceUV=abs(fract(rockUV)*2.-1.);
            float cap=step(.66667,fract(vMapUv.x));
            vec2 base=vec2(.34+cap*.332,.011);
            vec3 mineral=texture2D(map,base+faceUV*vec2(.32,.474)).rgb;
            float layer=dot(thicket,vec3(2.1,13.6,-3.2))+mineral.g*5.+sin(rockUV.x*8.);
            float seam=smoothstep(.76,.985,sin(layer));
            float fleck=clamp(2.85*mineral.g+.21*sin(rockUV.y*14.)-.06,0.,1.);
            vec3 pigment=mix(vec3(.94,.96,1.),vec3(1.11,.997,.87),fleck);
            if(biome==0.) pigment=mix(pigment,vec3(1.04,1.29,.64),fleck);
            if(biome==1.) pigment=mix(pigment,vec3(1.52,.84,.57),seam);
            if(biome==2.) pigment=mix(pigment,vec3(.77,1.11,1.48),fleck);
            if(offshore){
              float ridges=dot(thicket,vec3(.73,.122,.54));
              vec2 faultUV=abs(fract(vec2(ridges*.314,thicket.y*.063+ridges*.08))*2.-1.);
              vec3 cracks=texture2D(map,vec2(.34,.011)+faultUV*vec2(.32,.474)).rgb;
              float dent=smoothstep(.04,.197,cracks.g+.027*mineral.g);
              float slope=sin(layer*.211-.332*ridges);
              float strata=smoothstep(.68,.966,slope);
              vec3 tint=mix(vec3(.51,.626,.777),vec3(1.08,1.18,1.21),dent);
              float salt=1.-smoothstep(-.39,.69+cracks.g*1.6,thicket.y);
              tint=mix(tint,vec3(.544,.792,.864),salt);
              float streak=smoothstep(.092,.34,cracks.g)*step(.5,cap);
              pigment*=tint*(1.+.307*streak-.21*strata);
              mineral=mix(mineral,cracks,.317-.23*cap);
            }
            sampledDiffuseColor.rgb=mineral*pigment*(1.14-.37*seam);
          }
          diffuseColor *= sampledDiffuseColor;
        `
        );
        shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", wood).replace(
          "#include <normal_fragment_maps>",
          `
            #include <normal_fragment_maps>
            float fracture=dot(sampledDiffuseColor.rgb,vec3(.41,.83,.31));
            vec2 chisel=clamp(vec2(dFdx(fracture),dFdy(fracture)),vec2(-.19),vec2(.19));
            normal=normalize(normal-vec3(chisel,0.)*1.18);
          `
        );
      }
      // Additive lamp glass should dim into the sea haze. The default
      // fog blend for opaque objects would leave a pair of bright pixels
      // hovering in the distance even when their bridge has disappeared.
      if (material.blending === T.AdditiveBlending) {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <fog_fragment>",
          `#ifdef USE_FOG
            gl_FragColor.a*=1.-smoothstep(fogNear,fogFar,vFogDepth);
          #endif`
        );
      }
      // Grass bends at the hero's feet and never reaches the face.
      // Cutting those edges again produces a screen-door pattern up close.
      if (!grass) {
        shader.fragmentShader =
          opening +
          shader.fragmentShader.replace(
            "#include <clipping_planes_fragment>",
            "#include <clipping_planes_fragment>\nreveal(thicket);"
          );
      }
    };
    return material;
  }
  // A single sheet of locally drawn plants keeps fine silhouettes on a
  // close camera. Work in texels, roots at the bottom, without a canvas
  // or a texture download. The CPU copy is shared across successive trips.
  const meadowSize = 192;
  let meadowPixels;
  function paintMeadow() {
    const n = meadowSize,
      width = n * 6,
      pixels = new Uint8ClampedArray(width * n * 2 * 4);
    const rand = random(3749285);
    let origin = 0;
    function dab(x, y, r, ink, light) {
      const r2 = (r + 0.6) ** 2;
      for (let j = max(3, floor(y - r)); j <= min(n - 4, y + r + 1); j++) {
        for (let i = max(3, floor(x - r)); i <= min(n - 4, x + r + 1); i++) {
          const d = (x - i) ** 2 + (y - j) ** 2;
          if (d > r2) continue;
          const k = origin + 4 * (i + j * width);
          const mix = bound(r + 0.6 - sqrt(d));
          const a = 1 - mix,
            f = light * mix * (1.09 + ((x - i) * 0.13) / r - (0.33 * d) / r2);
          pixels[k] = pixels[k] * a + (ink >> 16) * f;
          pixels[k + 1] = pixels[k + 1] * a + ((ink >> 8) & 255) * f;
          pixels[k + 2] = pixels[k + 2] * a + (ink & 255) * f;
          pixels[k + 3] = pixels[k + 3] * a + 255 * mix;
        }
      }
    }
    // Bow each blade and give its illuminated edge a tapered tip. A
    // positive base leaves a woody stem. Negative base makes a petal.
    function stroke(x, y, dx, dy, arch, w, ink, light = 1, base = 0) {
      const steps = Math.ceil((sqrt(dx * dx + dy * dy) + abs(arch) * 2) * 1.2);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps,
          arc = 4 * t * (1 - t);
        const r = w * (base < 0 ? 0.12 + 0.88 * arc : 1 - t * (1 - base));
        dab(x + dx * t, y + dy * t + arch * arc, max(0.29, r), ink, light * (0.64 + 0.52 * t));
      }
    }
    function blade(ink, height) {
      const x = 96 + (rand() - 0.5) * 92;
      const dx = (x - 96) * 0.55 + (rand() - 0.5) * 81;
      const dy = height * (0.41 + rand() * 0.58) - abs(dx) * 0.35;
      stroke(x, 3, dx, dy, abs(dx) * 0.62, 1.5 + rand() * 2.6, ink, 0.73 + rand() * 0.43);
    }
    function frond(i, frost) {
      const x = 81 + rand() * 30,
        dx = (i - 3) * 25 + (rand() - 0.5) * 17,
        dy = 142 - abs(dx) * 1.26 + rand() * 33;
      const color = frost ? 0xbccea9 : i % 2 ? 0x96b864 : 0xa4b762;
      const arch = abs(dx) * 0.61;
      stroke(x, 3, dx, dy, arch, 2.2, color, 1.18);
      for (let j = 0; j < 17; j++) {
        const t = 0.19 + 0.046 * j;
        const y = 3 + dy * t + arch * 4 * t * (1 - t);
        const bend = dy + 4 * arch * (1 - 2 * t);
        const length = (1 - t * t) * (0.12 + rand() * 0.083) + 0.025;
        for (const side of [-1, 1]) {
          const a = length * (side * bend + dx * 0.47);
          const b = length * (dy * 0.52 - side * dx);
          stroke(x + dx * t, y, a, b, 2.5, 1.8 + 2.9 * (1 - t), color, 0.84 + rand() * 0.41);
        }
      }
    }
    function bloom(id, x, y) {
      const poppy = id === 10;
      stroke(x, 3, 0, y - 3, 0, 1.55, 0xa1aa62, 0.96, 0.56);
      for (let i = 0; i < 5; i++) {
        const sign = i % 2 ? 1 : -1;
        stroke(x, y * (0.31 + 0.08 * i), sign * (13 + 16 * rand()), 17, 2, 3.72, 0x8fa254, 1, -1);
      }
      if (id === 4) {
        for (let i = 0; i < 12; i++) {
          const t = i / 12;
          const a = (0.69 + rand() * 0.31) * (12 - t * 7);
          stroke(
            x,
            y - 38 + i * 3.6,
            (i % 2 ? 1 : -1) * a,
            a * 0.75,
            0,
            4.8 - 2 * t,
            i % 3 ? 0xc688ce : 0xe5aceb,
            0.81 + t * 0.28,
            -1
          );
        }
        return;
      }
      const petals = poppy ? 5 : 8;
      const tint = poppy ? (rand() < 0.58 ? 0xf65d36 : 0xe53320) : rand() < 0.67 ? 0xffdf7c : 0xfaf2db;
      for (let i = 0; i < petals; i++) {
        const a = (i * tau) / petals + x,
          r = poppy ? 10.3 : 8;
        stroke(x, y, cos(a) * r, sin(a) * r * 0.78, 1.1, poppy ? 5.3 : 2.45, tint, 1, -1);
      }
      dab(x, y, poppy ? 3.8 : 2.9, poppy ? 0x462753 : 0xe48413, 1);
    }
    for (let id = 0; id < 12; id++) {
      origin = 4 * ((id % 6) * n + (1 - floor(id / 6)) * n * width);
      if (id === 2 || id === 11) {
        for (let i = 0; i < 7; i++) frond(i, id === 11);
        continue;
      }
      if (id === 8) {
        // Scorched scrub, with last season's copper buds on the tips.
        for (let i = 0; i < 9; i++) {
          const x = 84 + rand() * 23,
            dx = rand() * 126 - 63,
            h = 52 + rand() * 83 - abs(dx) * 0.4;
          stroke(x, 3, dx, h, 0, 5, 0x72544e, 0.89, 0.26);
          for (let j = 0; j < 5; j++) {
            const t = 0.35 + j * 0.146;
            const side = (j % 2 ? 1 : -1) * (8 + rand() * 24);
            const y = 9 + rand() * 31;
            stroke(x + dx * t, 3 + h * t, side, y, -2, 2.98, 0x986450);
            if (rand() < 0.24) dab(x + dx * t + side, 3 + h * t + y, 2.8, 0xe4713e, 1.2);
          }
        }
        continue;
      }
      const wheat = id === 6,
        frost = id === 9,
        flower = id === 3 || id === 4 || id === 10;
      const tint = [
        0x99b25f, 0xc8be6b, 0, 0xacb159, 0x87a582, 0xb7ae6f, 0xeabe68, 0xb88051, 0, 0xaabac5, 0xadad61,
      ][id];
      for (let j = 0; j < (id < 2 || frost ? 67 : 31); j++) blade(tint, id < 2 || frost ? 164 : 109);
      if (flower) {
        for (let j = 0; j < 8; j++) bloom(id, 31 + j * 17 + rand() * 16, 82 + rand() * 88);
      } else if (id !== 0) {
        for (let j = 0; j < (wheat ? 13 : id === 5 ? 4 : 8); j++) {
          const x = 47 + rand() * 98,
            dx = (rand() - 0.5) * 62,
            h = 76 + rand() * 64;
          stroke(x, 3, dx, h, 0, 1.77, tint, 1.09, 0.72);
          if (id === 5) {
            stroke(x + dx, 3 + h, dx * 0.25, 35, 0, 4.9, 0x955332, 1.02, 0.66);
            stroke(x + dx * 1.25, h + 36, dx * 0.08, 9, 0, 1.41, tint);
          } else {
            for (let k = 0; k < 9; k++) {
              const a = (k % 2 ? -1 : 1) * (wheat ? 5.2 : 9);
              const color = frost ? 0xe7f2ff : wheat ? 0xfbd888 : 0xe6bf86;
              stroke(
                x + dx * (1 + k * 0.022),
                h + k * 3.2,
                a + dx * 0.06,
                9,
                0,
                wheat ? 2.79 : 1.87,
                color,
                0.88 + rand() * 0.29,
                -1
              );
              if (wheat && k > 2)
                stroke(x + dx * (1 + k * 0.022), h + k * 3.2, a * 1.37 + dx * 0.14, 19, 0, 1.1, color);
            }
          }
        }
      }
      for (let i = 0; i < 13; i++) blade(tint, 62);
    }
    // Strokes blend in premultiplied colour. Restore straight RGB and
    // carry a muted local hue into the transparent gutter. Tiny mip levels
    // then retain the colour of a petal instead of a black cutout edge.
    const matte = [
      0x879e58, 0xb3aa69, 0x91a65d, 0xc4bf81, 0xb695aa, 0xafa368, 0xd4b467, 0xb67a4c, 0x945f50, 0xb5bec2,
      0xb36d41, 0xa4b497,
    ];
    for (let id = 0; id < matte.length; id++) {
      const c = matte[id];
      origin = 4 * ((id % 6) * n + (1 - floor(id / 6)) * n * width);
      for (let j = 0; j < n; j++) {
        const light = 0.49 + (0.47 * j) / n;
        for (let k = origin + 4 * j * width, end = k + 4 * n; k < end; k += 4) {
          const a = pixels[k + 3];
          if (!a) {
            pixels[k] = (c >> 16) * light;
            pixels[k + 1] = ((c >> 8) & 255) * light;
            pixels[k + 2] = (c & 255) * light;
          } else if (a < 255) {
            for (let i = k; i < k + 3; i++) pixels[i] *= 255 / a;
          }
        }
      }
    }
    return new Uint8Array(pixels.buffer);
  }
  function meadow(u) {
    const map = new T.DataTexture((meadowPixels ??= paintMeadow()), meadowSize * 6, meadowSize * 2);
    map.name = "Bracken, barley and shore plants";
    map.generateMipmaps = true;
    map.minFilter = T.LinearMipmapLinearFilter;
    map.magFilter = T.LinearFilter;
    map.colorSpace = T.SRGBColorSpace;
    map.needsUpdate = true;
    return cover(
      new T.MeshLambertMaterial({
        map,
        vertexColors: true,
        side: T.DoubleSide,
        alphaTest: 0.29,
      }),
      u,
      "meadow"
    );
  }

  function plants(u, mapIndex, label) {
    return cover(
      new T.MeshLambertMaterial({
        map: Art.maps[mapIndex],
        vertexColors: true,
        side: T.DoubleSide,
        alphaTest: label === "evergreen" ? 0.802 : 0.57,
      }),
      u,
      label
    );
  }
  function treePaint(u, cell, tint, strength = 1, orchard = false) {
    return { material: orchard ? u.leaves : u.needles, cell, cols: 2, tint, scale: strength };
  }
  function earth(u, cell, tint, strength = 1) {
    return { material: u.masonry, cell, tint, scale: strength };
  }

  // Trunk and roots share their pivot with the collision trunk. A spiral of
  // folded sprays gives every pine a distinct silhouette from either lens.
  function trunk(f, u, rand, base, h, branch, zone) {
    const { x, z, r, style } = base;
    const burnt = zone === 1,
      coast = zone === 3;
    const bend = (0.37 + 1.24 * rand()) * (coast ? 1.94 : 1);
    const lean = (rand() - 0.5) * 2.03;
    const swing = rand() > 0.5 ? 1 : -1;
    const point = (t) => [
      x + swing * r * (bend * t * t + 0.31 * sin(6.27 * t)),
      h * t,
      z + r * (lean * t * t - 0.19 * sin(8.72 * t)),
    ];
    const bark = earth(u, 0, style % 3 === 0 ? 0xd9cfbd : 0xe7e0d5);
    const rings = [
      [x, -0.14, z, r * 1.21],
      [...point(0.038), r * 0.946],
      [...point(0.13), r * 0.82],
      [...point(0.28), r * 0.73],
      [...point(0.49), r * 0.59],
      [...point(0.76), r * (branch ? 0.41 : 0.31)],
      [...point(1), r * (burnt ? 0.136 : 0.041)],
    ];
    const sides = u.cheap ? 8 : 11;
    const data = f.start(bark);
    const start = data.p.length;
    const begin = data.idx.length;
    f.sweep(bark, rings, sides);
    // Keep only the load-bearing trunk, separate from roots and sprays.
    u.fixtures.set(base, { begin, end: data.idx.length, zone });
    for (let i = 0; i < rings.length; i++) {
      for (let j = 0; j <= sides; j++) {
        const k = start + 3 * (i * (sides + 1) + j);
        const fluting = sin((tau * 3 * j) / sides + i * 0.31 + style);
        const offset = fluting * rings[i][3] * (i < 2 ? 0.18 : 0.091);
        for (let c = 0; c < 3; c++) {
          data.p[k + c] += data.n[k + c] * offset;
          data.c[k + c] *= 0.92 + 0.17 * fluting;
        }
      }
    }
    const roots = u.cheap ? 5 : 7;
    for (let i = 0; i < roots; i++) {
      const a = ((i + rand() * 0.73) * tau) / roots,
        l = r * (1.73 + 1.31 * rand());
      const dx = cos(a) * l,
        dz = sin(a) * l;
      f.sweep(
        bark,
        [
          [x + dx * 0.17, (0.84 + rand() * 0.76) * r, z + dz * 0.17, 0.46 * r],
          [x + dx * 0.44, 0.24 * r, z + dz * 0.44, 0.34 * r],
          [x + dx * 0.68 + 0.119 * dz, 0.061 * r, z + dz * 0.68 - 0.119 * dx, 0.23 * r],
          [x + dx, -0.058, z + dz, r * 0.071],
        ],
        3
      );
    }
    const spurs = burnt ? 4 : branch ? 1 : 3;
    for (let i = 0; i < spurs; i++) {
      const [X, y, Z] = point(0.19 + i * 0.11 + rand() * 0.124);
      const a = style + i * 2.61,
        d = (burnt ? 3.24 : 1.74) * r;
      const dx = cos(a) * d,
        dz = sin(a) * d;
      const up = d * (burnt ? 1.03 : 0.48) * (rand() - 0.31);
      f.sweep(
        bark,
        [
          [X, y, Z, 0.291 * r],
          [X + dx * 0.76, y + up, Z + dz * 0.76, 0.188 * r],
          [X + dx + dz * 0.14, y + up + d * 0.23, Z + dz - dx * 0.14, 0.057 * r],
        ],
        3
      );
    }
    return { bark, point };
  }
  function pine(f, u, rand, base, zone, h) {
    const { point, bark } = trunk(f, u, rand, base, h * 0.96, false, zone);
    const frost = zone === 2,
      coast = zone === 3,
      larch = !frost && !coast && base.style % 9 === 4;
    const open = !frost && base.style % 4 === 2;
    const seed = rand() * tau;
    const spread = h * (coast ? 0.219 : open ? 0.332 : 0.269) * (0.87 + rand() * 0.34);
    const levels = (u.cheap ? 7 : 10) + (base.style % 3);
    const hue = frost
      ? 0xddeefe
      : larch
        ? 0xf4b452
        : coast
          ? 0xa2dbc4
          : [0x9dd797, 0xc8db99, 0x8fbfb3, 0xbbda71][base.style % 4];
    const skirt = open ? 0.41 + 0.07 * rand() : 0.249 + 0.115 * rand();
    // A short leader, with only the uppermost needles extending past the
    // trunk. A full-height cross leaves a straight seam through the crown.
    const tipInk = treePaint(u, frost ? 1 : 0, hue, frost ? 1.87 : 1.38);
    for (let i = 0; i < 3; i++) {
      const a = seed + (tau * i) / 3;
      const [x, y, z] = point(0.742 + rand() * 0.05),
        [X, Y, Z] = point(1.034 + 0.04 * rand());
      const dx = cos(a) * spread * 0.299,
        dz = sin(a) * spread * 0.299;
      f.face(
        tipInk,
        [
          [x - dx, y, z - dz],
          [x + dx, y, z + dz],
          [X + dx * 0.27, Y, Z + dz * 0.27],
          [X - dx * 0.27, Y, Z - dz * 0.27],
        ],
        undefined,
        [0.41, 0.56, 1.43, 1.19]
      );
    }
    const breeze = coast ? 0.36 : 0.17;
    for (let j = 0; j < levels; j++) {
      const t = j / (levels - 1);
      const level = skirt + (0.931 - skirt) * t;
      const n = (u.cheap ? 6 : 7) + Number(t < 0.41) - Number(t > 0.84);
      const size = spread * (0.934 - 0.71 * t + 0.107 * sin(t * 5.81));
      const lift = (larch ? 0.39 : frost ? -0.22 : 0.09) + rand() * 0.32;
      for (let i = 0; i < n; i++) {
        const a = seed + j * 2.36 + ((i + 0.44 * rand()) * tau) / n;
        const dx = sin(a),
          dz = cos(a);
        const r = size * (0.78 + 0.38 * rand() + breeze * dx) * (j === levels - 1 ? 0.77 : 1);
        const [x, y, z] = point(level + (rand() - 0.5) * (open ? 0.131 : 0.104));
        // The lowest skirts angle upward on shorter trees, leaving a clear
        // band above grass and preserving the silhouette of the trunk.
        const drop = min((y - 0.69) / 1.91, h * (0.076 - 0.031 * t) + r * (frost ? 0.196 : 0.12));
        const snow = frost && rand() < 0.51 + 0.42 * t;
        const ink = treePaint(
          u,
          snow ? 1 : 0,
          hue,
          (snow ? 2.48 : larch ? 2.62 : 1.97) * (0.71 + 0.49 * t) * (0.77 + 0.37 * rand())
        );
        const lean = (rand() - 0.5) * 0.45;
        const at = (s, w, v) => [
          x + r * (dx * s + dz * (w + s * lean)),
          y + drop * v,
          z + r * (dz * s - dx * (w + s * lean)),
        ];
        const width = 0.44 + 0.226 * rand();
        const shoulder = 0.37 + rand() * 0.24;
        const low = -0.48 - 0.72 * rand();
        const cant = 0.39 * sin(1.9 * a + j);
        const tip = low + lift + 0.87 * t + 0.21 * rand();
        const joint = t > 0.88 ? -0.1 : 0.02;
        for (const side of [-1, 1]) {
          const edge = side < 0 ? 0 : 1;
          f.face(
            ink,
            [
              at(joint, 0, 0.76),
              at(shoulder, side * width, 0.03 + side * cant),
              at(1.06, side * width * 0.76, low + side * cant),
              at(1.19, 0, tip),
            ],
            [
              [0.5, 0],
              [edge, 0],
              [edge, 1],
              [0.5, 1],
            ],
            [0.37, 0.63, 1.11, 1.32]
          );
        }
        // Off-axis sprays overlap successive whorls when seen from the
        // forest floor. Vary their cant and lateral extent around the stem.
        if ((i + 2 * j) % 3 !== 0 && t < 0.93) {
          const s = (i + j) % 2 ? 1 : -1;
          f.face(
            ink,
            [
              at(0.19, 0.09 * s, 0.67),
              at(0.84, 0.18 * s, tip + 0.37),
              at(1.04, 0.31 * s, low - 0.36),
              at(0.41, (0.43 + cant * 0.36) * s, low - 0.71),
            ],
            undefined,
            [0.56, 0.99, 1.26, 0.77]
          );
        }
        if (j < 2 && i % 2 === 0) {
          f.sweep(
            bark,
            [
              [...at(0, 0, 0.64), 0.058],
              [...at(0.42, 0.03, 0.19), 0.035],
              [...at(0.86, 0.06, -0.33), 0.008],
            ],
            3
          );
        }
      }
    }
  }
  function broadleaf(f, u, rand, base, zone, h) {
    const burnt = zone === 1,
      coast = zone === 3,
      birch = !burnt && base.style % 5 === 1,
      blossom = zone === 4 && base.style % 11 === 3;
    const { point, bark } = trunk(f, u, rand, base, h, true, zone);
    const old = !birch && base.style % 3 === 2;
    const colors = [0x9bc978, 0xb8c55e, 0x8eb277, 0xdc9a41, 0xeb7138, 0xfcc44b, 0xd2a053, 0xc86632];
    const shade = coast ? 0x89c7b3 : colors[(zone < 2 ? 0 : 3) + floor(rand() * (zone < 2 ? 3 : 5))];
    if (!burnt) {
      // A young central tuft brings the upper fork into the crown instead
      // of leaving an exposed spike in the scout view.
      const [x, y, z] = point(0.826);
      const [X, Y, Z] = point(1.035);
      const topInk = treePaint(u, blossom ? 1 : 0, blossom ? 0xffc8bd : shade, blossom ? 1.22 : 2.07, true);
      const w = h * (birch ? 0.129 : 0.196);
      for (let i = 0; i < 5; i++) {
        const angle = base.style + (i * tau) / 5;
        const dx = w * cos(angle),
          dz = w * sin(angle);
        f.face(
          topInk,
          [
            [x + dx + 0.72 * dz, y, z + dz - 0.72 * dx],
            [x + dx - 0.72 * dz, y, z + dz + 0.72 * dx],
            [X - 0.47 * dz, Y + 0.106 * dx, Z + 0.47 * dx],
            [X + 0.47 * dz, Y + 0.084 * dz, Z - 0.47 * dx],
          ],
          undefined,
          [0.48, 0.51, 1.25, 1.17]
        );
      }
    }
    const branches = burnt ? 4 + (base.style % 5) : 6 + (base.style % 3);
    const seed = tau * rand();
    for (let j = 0; j < branches; j++) {
      const p = j / branches;
      const angle = seed + tau * (j * 0.392 + rand() * 0.071);
      const fork = (birch ? 0.232 : old ? 0.179 : 0.291) + 0.57 * p;
      const [x, y, z] = point(fork);
      const reach = (old ? 0.402 : birch ? 0.214 : 0.321) * (1 - 0.49 * p);
      const width = h * reach * (0.71 + rand() * 0.43);
      const height = h * (0.283 + rand() * 0.212 - p * 0.186 + (birch ? 0.109 : 0));
      const v = cos(angle),
        w = sin(angle);
      const limb = (d, top, side = 0) => [
        x + width * (v * d - w * side) + (coast ? h * 0.094 * top : 0),
        y + height * top,
        z + width * (w * d + v * side),
      ];
      const arm = base.r * (0.57 - 0.21 * p);
      const sign = j % 2 === 1 ? 1 : -1;
      const elbow = 0.14 + rand() * 0.26,
        kink = sign * (0.12 + rand() * 0.23);
      const joint = limb(0.43, elbow, kink * 0.37);
      f.sweep(
        bark,
        [
          [x, y, z, arm],
          [...joint, arm * 0.72],
          [...limb(0.7, 0.66, kink), arm * 0.39],
          [...limb(0.97, 1.03), 0.018],
        ],
        4
      );
      f.sweep(
        bark,
        [
          [...joint, arm * 0.43],
          [...limb(0.84, 0.43, -kink), arm * 0.29],
          [...limb(1.08, 0.71, -kink * 1.79), 0.009],
        ],
        3
      );
      if (burnt) {
        f.sweep(
          bark,
          [
            [...limb(0.7, 0.66, kink), arm * 0.3],
            [...limb(0.67, 0.89, kink * 1.86), arm * 0.142],
            [...limb(0.54, 1.12, sign * 0.54), 0.01],
          ],
          3
        );
        for (let i = 0; i < 2; i++) {
          const broken = i ? limb(0.84, 0.43, -kink) : limb(0.67, 0.89, kink * 1.86);
          const tip = i ? limb(1.21, 0.35 + 0.39 * rand(), -kink * 0.17) : limb(0.74, 1.33, sign * 0.71);
          f.sweep(
            bark,
            [
              [...broken, arm * 0.14],
              [...tip, 0.007],
            ],
            3
          );
        }
        if (base.style % 4 || j > 1) continue;
      }
      const leaves = blossom && j % 3 !== 0;
      const tint = leaves ? 0xffc4aa : burnt ? 0xfe7129 : shade;
      const ink = treePaint(
        u,
        leaves ? 1 : 0,
        tint,
        (leaves ? 1.31 : burnt ? 2.11 : 1.98) * (0.84 + rand() * 0.29),
        true
      );
      const radius = width * (burnt ? 0.34 : birch ? 0.91 : 0.794);
      const [tx, ty, tz] = limb(0.91, 0.94);
      const count = u.cheap ? 5 : 7;
      for (let i = 0; i < count; i++) {
        const theta = angle + (i * tau) / count;
        const dx = cos(theta),
          dz = sin(theta);
        const mul = radius * (0.81 + 0.41 * rand());
        const lift = (birch ? 1.31 : coast ? 0.75 : 0.91) + rand() * 0.37;
        const depth = 0.34 + 0.37 * rand();
        const leaf = (edge, t) => [
          tx + mul * ((1.11 - t * 1.13) * dx + edge * dz),
          ty + mul * (t * lift - depth + sin(t * 3.14) * 0.18),
          tz + mul * ((1.11 - t * 1.13) * dz - edge * dx),
        ];
        let a = 0;
        for (const b of [0.46, 1]) {
          f.face(
            ink,
            [leaf(-0.67, a), leaf(0.67, a), leaf(0.67, b), leaf(-0.67, b)],
            [
              [0, a],
              [1, a],
              [1, b],
              [0, b],
            ],
            [0.41 + 0.53 * a, 0.46 + 0.48 * a, 0.47 + 0.78 * b, 0.51 + 0.66 * b]
          );
          a = b;
        }
      }
      if (burnt) continue;
      // A darker second skirt belongs to the fork below, so the apparent
      // mass follows the skeleton even when viewed from under the tree.
      const [X, Y, Z] = limb(1.02, 0.67, -kink * 1.56);
      for (let i = 0; i < (u.cheap ? 4 : 6); i++) {
        const a = angle + 1.63 * i;
        const dx = radius * cos(a),
          dz = radius * sin(a);
        const low = birch ? 1.03 : 0.58;
        f.face(
          ink,
          [
            [X + dx * 0.48 - dz * 0.44, Y - low * radius, Z + dz * 0.48 + dx * 0.44],
            [X + dx * 0.48 + dz * 0.44, Y - low * radius, Z + dz * 0.48 - dx * 0.44],
            [X + dz * 0.48, Y + 0.56 * radius, Z - dx * 0.48],
            [X - dz * 0.48, Y + 0.56 * radius, Z + dx * 0.48],
          ],
          undefined,
          [0.63, 0.73, 0.91, 1.04]
        );
      }
    }
  }
  // A continuous, seeded stratum with irregular fracture bands instead of
  // a pile of disconnected stones. The shoulders lean with the cap.
  const shale = [0x989c89, 0x846665, 0x96a7bc, 0x828991, 0xa49989, 0xafa182];
  const ledge = [0xb5bd81, 0xc77e58, 0xf9faff, 0xadbaad, 0xbaac99, 0xccb87e];

  // Band height, radial scale, ambient occlusion. Rounded erratics, bedded
  // sandstone and standing stones share a low inset foot, but different
  // breaks and shoulders. Shore stacks always fit inside their 1.55r margin.
  const profiles = [
    [
      [-0.26, 1.21, 0.23],
      [0.73, 0.87, 0.92],
      [1, 0.56, 1.13],
    ],
    [
      [-0.31, 1.18, 0.21],
      [0.32, 1.06, 0.58],
      [0.64, 0.91, 0.89],
      [0.83, 0.65, 0.95],
      [1, 0.39, 1.12],
    ],
    [
      [-0.27, 1.14, 0.2],
      [0.37, 1.08, 0.71],
      [0.49, 0.82, 0.5],
      [0.61, 0.947, 0.74],
      [0.9, 0.84, 0.96],
      [1, 0.73, 1.11],
    ],
    [
      [-0.32, 1.12, 0.23],
      [0.27, 1.04, 0.68],
      [0.71, 0.79, 0.88],
      [0.92, 0.71, 1.01],
      [1, 0.51, 1.14],
    ],
  ];
  function crag(f, u, rand, zone, x, y, z, r, h, deep = false) {
    const n = deep ? 6 : 7 + floor(rand() * 3);
    const slab = deep ? 0 : h < 1.11 * r ? 2 : h > 1.47 * r ? 3 : 1;
    const start = tau * rand();
    const shear = (rand() - 0.5) * r * 0.73,
      tilt = (rand() - 0.5) * (slab === 2 ? 0.34 : 0.48);
    const squish = 0.64 + rand() * 0.36;
    const cap = earth(u, zone === 2 ? 5 : 4, ledge[zone], zone === 2 ? 2.57 : 1.55);
    const side = earth(u, 4, shale[zone], zone === 1 ? 1.16 : 1.51);
    const dirs = [];
    for (let i = 0; i < n; i++) {
      const a = (tau * (i + rand() * 0.39)) / n,
        w = r * (0.76 + 0.244 * rand());
      dirs.push([sin(a) * w, cos(a) * w * squish, rand() - 0.5]);
    }
    const sn = sin(start),
      cs = cos(start);
    let last, light;
    for (const [t, w, brightness] of profiles[slab]) {
      const ring = dirs.map(([dx, dz, noise]) => {
        const X = shear * t + dx * w;
        const Z = dz * w * (1 + (rand() - 0.5) * 0.085);
        return [
          x + X * cs - Z * sn,
          y + h * (t + (t < 0 ? 0 : noise * 0.142 + (tilt * dx) / r)),
          z + X * sn + Z * cs,
        ];
      });
      if (last)
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          f.face(t > 0.95 ? cap : side, [last[i], last[j], ring[j], ring[i]], undefined, [
            light * 0.82,
            light * 0.92,
            brightness,
            brightness * 1.08,
          ]);
        }
      light = brightness;
      last = ring;
    }
    const top = [x + shear * cs, y + h * (slab === 1 ? 1.13 : 1.04), z + shear * sn];
    for (let i = 0; i < n; i++)
      f.face(cap, [last[i], last[(i + 1) % n], top], undefined, [0.96, 1.04, 1.21]);
  }
  function escarpment(f, u, zone, rock) {
    const { x, z, r, style } = rock;
    const { height, seed } = FrostReach.rockProfile(rock);
    const rand = random(seed);
    crag(f, u, rand, zone, x, 0, z, 0.91 * r, height);
    const n = 2 + (style % 4);
    const wind = tau * rand();
    for (let i = 0; i < n; i++) {
      const a = wind + (tau * (i + rand() * 0.46)) / n;
      const width = r * (0.207 + rand() * 0.24);
      const distance = r * (0.61 + 0.21 * rand());
      crag(
        f,
        u,
        rand,
        zone,
        x + distance * sin(a),
        0,
        z + distance * cos(a),
        width,
        (0.18 + 0.45 * rand() + (i === 0 ? 0.18 : 0)) * height,
        true
      );
    }
    if (zone === 1) {
      // Columnar basalt breaks into warm seams where the old flow split.
      const basalt = earth(u, 4, 0x83616c);
      const pillars = 4 + (style % 3);
      for (let i = 0; i < pillars; i++) {
        const a = wind + (tau * i) / pillars,
          d = i ? r * 0.69 : 0.16,
          w = r * (0.214 + 0.137 * rand());
        const h = height * (i ? 0.45 + 0.99 * rand() : 1.59);
        const cx = x + sin(a) * d,
          cz = z + cos(a) * d;
        const drift = (0.47 - rand()) * r * 0.21;
        const edge = (t, radius) => [
          cx + drift * t,
          -0.12 + (h + 0.12) * t,
          cz - drift * 0.61 * t,
          w * radius,
        ];
        f.sweep(basalt, [edge(0, 1), edge(0.91, 0.87), edge(1, 0.09), edge(1, 0)], 6);
        if (i % 2 === 1) {
          const crack = 0.4 + rand() * 0.37;
          const seam = 1.013 - crack * 0.143;
          f.sweep({ material: u.glint, tint: 0xff7727 }, [edge(crack, seam), edge(crack + 0.021, seam)], 6);
        }
      }
    }
    if (zone === 2 && style % 3 !== 1) {
      const frost = earth(u, 5, 0x9ddfff, 2.15);
      const shards = 3 + (style % 4);
      for (let i = 0; i < shards; i++) {
        const a = wind + (tau * (i + 0.5 * rand())) / shards,
          w = r * (0.068 + 0.111 * rand()),
          h = height * (1.12 + 0.65 * rand());
        const dx = 0.73 * sin(a) * r,
          dz = 0.73 * cos(a) * r;
        f.sweep(
          frost,
          [
            [x + dx * 0.38, -0.07, z + dz * 0.4, w],
            [x + dx, h * 0.76, z + dz, w * 0.93],
            [x + 1.23 * dx, h, z + 1.17 * dz, 0.002],
          ],
          5
        );
      }
    }
  }

  function span(f, u, b, index) {
    const { x, z, len, width, angle } = b;
    const sinA = sin(angle),
      cosA = cos(angle);
    const along = (d, y, v = 0) => [x + sinA * d + cosA * v, y, z + cosA * d - sinA * v];
    const box = (p, d, y, v, w, h, l) => f.box(p, ...along(d, y, v), w, h, l, 0, angle);
    const timber = earth(u, 0, 0xc7a779),
      walnut = earth(u, 0, 0x87614b);
    const arch = earth(u, 2, 0xb6b8b2),
      dark = earth(u, 4, 0x777586);
    const brass = earth(u, 5, 0xffbb64, 1.94),
      iron = earth(u, 5, 0x625668, 1.1);
    const ice = b.z < -30,
      mine = b.x > 0 && b.z < 9,
      stone = ice || index === 2;
    const beam = mine ? iron : walnut;
    const sides = [-1, 1],
      rim = width / 2 - 0.148;
    const count = stone ? 24 : 52;
    const stride = len / count;
    const rand = random(719 + index * 151);
    // High-water deck, stringers and two continuous wheel scuffs.
    box(beam, 0, -0.17, 0, width - 0.23, 0.17, len);
    for (let i = 0; i < count; i++) {
      const d = -len / 2 + (i + 0.5) * stride;
      if (stone) {
        const row =
          i % 2 === 0
            ? [-rim, -rim * 0.45, 0.06, rim * 0.52, rim]
            : [-rim, -rim * 0.67, -rim * 0.18, rim * 0.24, rim * 0.74, rim];
        for (let j = 1; j < row.length - 1; j++) row[j] += (rand() - 0.5) * 0.397;
        for (let j = 1; j < row.length; j++) {
          const p = earth(u, rand() < 0.741 ? 4 : 5, ice ? 0xb6c3ca : 0xb9a18d, 1.15 + rand() * 0.48);
          box(
            p,
            d,
            -0.043 + rand() * 0.005,
            (row[j] + row[j - 1]) / 2,
            row[j] - row[j - 1] - 0.011,
            0.112,
            stride - 0.011
          );
        }
      } else {
        const t = earth(u, 0, i % 5 ? 0xc5ad98 : 0xad9888, 0.87 + rand() * 0.26);
        box(t, d, -0.043 + rand() * 0.005, 0, width - 0.19 - 0.069 * rand(), 0.113, stride - 0.017);
        for (const s of sides) box(iron, d, 0.018, s * (rim - 0.354), 0.038, 0.008, 0.034);
      }
    }
    for (const s of sides) {
      const side = s * rim;
      box(stone ? arch : beam, 0, -0.043, side, 0.329, 0.321, len + 0.07);
      // Timber stanchions over a pier cage or a low stone parapet.
      const n = stone ? 9 : 7;
      for (let j = 0; j <= n; j++) {
        const d = (j / n - 0.5) * (len - 0.51),
          end = !j || j === n;
        const w = stone ? 0.403 : 0.275;
        box(stone ? arch : beam, d, 0.47, side, w, 1.09, w);
        box(stone ? dark : iron, d, 0.89, side, w + 0.049, 0.183, w + 0.049);
        box(end ? brass : stone ? arch : timber, d, 1.034, side, w + 0.06, 0.133, w + 0.06);
        const g = along(d, 0, side);
        if (end) {
          box(beam, d, 1.228, side, 0.155, 0.269, 0.155);
          box(brass, d, 1.367, side, 0.352, 0.083, 0.352);
          box({ material: u.glint, tint: ice ? 0xffdf99 : 0xffad51 }, d, 1.6, side, 0.242, 0.39, 0.242);
          box(iron, d, 1.831, side, 0.351, 0.083, 0.351);
          box(brass, d, 1.592, side, 0.26, 0.019, 0.26);
          box(beam, d, 1.708, side, 0.255, 0.011, 0.255);
          const spill = { material: u.halo, tint: ice ? 0xfbb973 : 0xf68338, scale: 0.376 };
          for (const a of [0, 1.571]) {
            const dx = 0.97 * cos(a),
              dz = 0.97 * sin(a);
            f.face(spill, [
              [g[0] - dx, 0.63, g[2] - dz],
              [g[0] + dx, 0.63, g[2] + dz],
              [g[0] + dx, 2.57, g[2] + dz],
              [g[0] - dx, 2.57, g[2] - dz],
            ]);
          }
          for (const edge of sides)
            for (const p of sides)
              box(iron, d + edge * 0.126, 1.602, side + p * 0.126, 0.031, 0.422, 0.031);
          f.turn(
            beam,
            g[0],
            1.874,
            g[2],
            [
              [0, 0.256],
              [0.131, 0.107],
              [0.29, 0.021],
            ],
            1,
            4,
            0,
            angle + 0.785
          );
        }
        if (j < n) {
          const step = (len - 0.51) / n;
          const p = (k, h) => along(d + k * step, h, side);
          if (stone) {
            box(arch, d + step / 2, 0.388, side, 0.29, 0.71, step - 0.253);
            box(dark, d + step / 2, 0.74, side, 0.33, 0.101, step - 0.248);
            box(ice ? arch : timber, d + step / 2, 0.827, side, 0.36, 0.096, step - 0.26);
          } else if (mine) {
            f.beam(beam, p(0.07, 0.9), p(0.93, 0.9), 0.116);
            f.beam(beam, p(0.07, 0.3), p(0.93, 0.3), 0.089);
            for (const k of [0, 0.5]) {
              f.beam(walnut, p(k, 0.26), p(k + 0.5, 0.9), 0.078);
              f.beam(walnut, p(k, 0.9), p(k + 0.5, 0.26), 0.078);
            }
          } else {
            for (const y of [0.51, 0.91])
              f.sweep(
                timber,
                [0, 0.25, 0.5, 0.75, 1].map((k) => [...p(k, y - 0.142 * sin(Math.PI * k)), 0.041]),
                5
              );
          }
          // Anchored rope turns and stone pier caps.
          if (!stone) box(brass, d, 0.326, side, w + 0.027, 0.064, w + 0.027);
          if (j === 2 || j === n - 2) {
            box(arch, d, -0.72, side, 0.424, 1.38, 0.908);
            box(dark, d, -0.246, side, 0.537, 0.186, 1.12);
          }
        }
      }
    }
  }

  // The same bank of flowers can extend across a sector boundary. Only
  // the fine scatter depends on its seed. Shoreline reeds stay off decks.
  const underplant = [
    [0, 2, 2, 4, 0, 0, 2, 3],
    [8, 8, 7, 8, 7, 8, 7, 8],
    [9, 11, 9, 9, 11, 9, 7, 9],
    [1, 4, 0, 4, 0, 0, 1, 7],
    [0, 3, 1, 0, 10, 1, 0, 3],
    [6, 6, 1, 6, 7, 6, 10, 6],
  ];
  const shades = [
    [0xc4d486, 0x87b686, 0xc1c590],
    [0xdf9776, 0x856d76, 0xafa991],
    [0xd3e1fd, 0xabc5da, 0xc4e2ed],
    [0x9dcfbb, 0x93b589, 0xdbd9a3],
    [0xdfcd85, 0xb2b469, 0xeece94],
    [0xf4cf84, 0xf3d09c, 0xcdbd80],
  ];
  function grass(f, u, ink, x, z, w, h, a, skew, fold) {
    const dx = cos(a) * w * 0.5,
      dz = sin(a) * w * 0.5;
    const vertex = (s, t) => {
      const width = s * (0.72 + 0.28 * t),
        bend = skew * t * t;
      return [x + dx * width + dz * bend, -0.047 + h * t, z + dz * width - dx * bend];
    };
    let v = 0;
    const pieces = fold && !u.cheap ? 2 : 1;
    for (let i = 1; i <= pieces; i++) {
      const t = i / pieces;
      f.face(
        ink,
        [vertex(-1, v), vertex(1, v), vertex(1, t), vertex(-1, t)],
        [
          [0, v],
          [1, v],
          [1, t],
          [0, t],
        ],
        [0.42 + 0.69 * v, 0.36 + 0.71 * v, 0.36 + 0.71 * t, 0.42 + 0.69 * t]
      );
      v = t;
    }
  }
  function undergrowth(f, u, rand, zone, x, z, d, shade, patch) {
    const bank = d < 1.48 && zone !== 1 && zone !== 2;
    const strand = sin(0.37 * x - 0.53 * z) + 0.43 * cos(z + 0.7 * x);
    const clump = floor(4 + strand * 2 + rand() * 1.81) % 8;
    const hero = bank ? (rand() < 0.51 ? 5 : 1) : underplant[zone][clump];
    const hay = hero === 6;
    const spread = hay ? 0.82 : bank ? 0.42 : 0.68;
    const height = 0.78 + rand() * 0.39 + max(0, patch) * 0.088;
    const tint = shades[zone][floor(3 * rand())];
    const angle = rand() * tau;
    const n = hay ? 6 : zone === 1 ? 2 : 3 + floor(rand() * 2.36);
    for (let i = 0; i < n; i++) {
      const a = angle + i * 2.41 + 0.39 * rand();
      const step = i === 0 ? 0 : spread * (0.36 + 0.63 * rand());
      const tx = x + step * cos(a),
        tz = z + step * sin(a);
      if (d < 2.45 && FrostReach.water(tx, tz) < 0.48) continue;
      const cell =
        i === 0 || rand() < (hay || bank ? 0.69 : 0.33)
          ? hero
          : zone === 2
            ? 9
            : zone === 1
              ? 7
              : zone === 5
                ? 1
                : 0;
      const lush = cell === 2 || cell === 11;
      const petals = cell === 3 || cell === 4 || cell === 10;
      const tall = cell === 5 || cell === 6;
      const h = min(
        1.07,
        height *
          (0.73 + 0.38 * rand()) *
          (cell === 6
            ? 0.78
            : tall
              ? 0.86
              : bank
                ? 0.64
                : lush
                  ? 0.59
                  : petals
                    ? 0.48
                    : cell === 8
                      ? 0.51
                      : 0.372)
      );
      const w = h * (lush ? 1.81 : tall ? 1.08 : petals ? 1.03 : 1.37) * (0.83 + 0.37 * rand());
      const scale = (0.79 + 0.61 * rand()) * (0.68 + 0.32 * shade);
      const ink = { material: u.meadow, cell, cols: 6, tint: petals ? 0xffefdb : tint, scale };
      grass(f, u, ink, tx, tz, w, h, a, 0.21 + rand() * (bank ? 0.46 : 0.81), lush || tall);
      if (!i || (hay && i % 2)) grass(f, u, ink, tx, tz, w * 0.92, h * 0.79, a + 1.54, -0.78, false);
    }
  }
  function shingle(f, u, rand, x, z, rise, zone, road) {
    const paint = earth(u, 4, zone === 2 ? 0xbfcde3 : shale[zone], zone === 2 ? 2.61 : 1.69);
    for (let i = 0; i < (road ? 1 : 2); i++) {
      const r = rise * (i === 0 ? 1.15 : 0.43 + rand() * 0.56);
      const a = rand() * tau,
        dx = cos(a) * r,
        dz = sin(a) * r;
      const cx = x + (i ? (rand() - 0.5) * 0.79 : 0),
        cz = z + (i ? (rand() - 0.5) * 0.61 : 0);
      const width = 0.54 + rand() * 0.42;
      const height = r * (road ? 0.27 : 0.38 + 0.24 * rand());
      const left = [cx - dx, -0.016, cz - dz];
      const right = [cx + dx, -0.016, cz + dz];
      const front = [cx - dz * width, -0.018, cz + dx * width];
      const back = [cx + dz * 0.63, -0.014, cz - dx * 0.63];
      const a1 = [cx - 0.57 * dx, height * 0.72, cz - 0.57 * dz];
      const a2 = [cx + 0.39 * dx - 0.17 * dz, height, cz + 0.39 * dz + 0.17 * dx];
      // Two chipped ends and a sloping ridge leave a flat, broken profile.
      for (const [near, far, lo, hi] of [
        [left, front, a1, a2],
        [right, back, a2, a1],
      ]) {
        f.face(paint, [near, far, lo], undefined, [0.44, 0.65, 1.26]);
        f.face(paint, [far, hi, lo], undefined, [0.71, 1.42, 1.29]);
        f.face(paint, [far, near === left ? right : left, hi], undefined, [0.52, 0.48, 1.32]);
      }
    }
  }
  const firstFlush = 302;
  // Random streams for site selection and mesh construction are separate.
  // The same tufts line a path on either detail tier, in any travel order.
  function scatter(field, map, key, west, north, count, emit) {
    const rand = random(7541 + 247 * key);
    for (let i = 0; i < count; i++) {
      const x = west + size * rand(),
        z = north + size * rand();
      const k = at(x, z);
      const depth = (field[k + 1] - 128) * 0.05;
      if (depth < -0.68 || field[k + 3] < 78) continue;
      const zone = map.biome(x, z);
      if (depth < 0.29) {
        if (rand() < 0.48 && !map.bridge(x, z, 0)) {
          const h = 0.12 + 0.47 * rand();
          const d = map.water(x, z);
          // Keep the beach stones inside the dry lip. Even at the
          // narrowest bend a turning keel can sweep the whole channel.
          if (d > 0.16 && d < 0.49) emit(x, z, zone, d, 0, h, "strand");
        }
        continue;
      }
      if (field[k] < 91 || field[k + 3] < 148) {
        if (rand() > 0.65) emit(x, z, zone, depth, 0, 0.026 + rand() * 0.051, "road");
        continue;
      }
      const patch = sin(0.56 * x + sin(0.73 * z)) + cos(0.42 * z + 0.47 * x);
      const thresh =
        depth < 1.48 ? -0.91 : zone === 5 ? -0.53 : zone === 2 ? 0.64 : zone === 1 ? 0.55 : -0.03;
      if (rand() < 0.11 || patch < thresh - 0.25 * rand()) {
        if (rand() < (zone === 1 ? 0.53 : 0.33)) emit(x, z, zone, depth, 0, 0.064 + rand() * 0.18, "scree");
      } else emit(x, z, zone, depth, patch, 0, "flora");
    }
  }

  // Most scatter avoids the buttress roots. A few shade-loving plants
  // belong there, in a short crescent on one side, away from wheel tracks.
  function rootFans(f, u, map, tree) {
    const { x, z, r, style } = tree;
    const zone = map.biome(x, z);
    const rand = random(11457 + floor(x * 8319 - z * 4563));
    if (rand() < (zone === 1 ? 0.54 : 0.19)) return;
    const cell = zone === 2 ? 11 : zone === 1 ? 8 : zone >= 4 && style % 3 === 1 ? 4 : 2;
    const hue = cell === 4 || cell === 8 ? 0xffefde : shades[zone][style % 3];
    const ink = { material: u.meadow, cell, cols: 6, tint: hue, scale: 0.91 + 0.39 * rand() };
    const a = rand() * tau;
    const n = 2 + (style % 3);
    for (let i = 0; i < n; i++) {
      const angle = a + (i + 0.61 * rand()) * 0.73;
      const d = r * (1.52 + 0.98 * rand());
      const tx = x + d * sin(angle),
        tz = z + d * cos(angle);
      const k = at(tx, tz);
      if (u.field[k] < 86 || u.field[k + 1] < 151) continue;
      const h = (0.34 + (i ? 0.18 : 0.37) * rand()) * (cell === 8 ? 0.66 : 1);
      grass(f, u, ink, tx, tz, 1.66 * h, h, -angle, -0.56, true);
      if (!i) grass(f, u, ink, tx, tz, 1.24 * h, h * 0.86, 1.62 - angle, 0.49, false);
    }
  }

  function fringe(f, u, map, q) {
    const rand = random(7911 + 281 * q.key);
    for (const tree of q.trees) rootFans(f, u, map, tree);
    scatter(
      u.field,
      map,
      q.key,
      q.west,
      q.north,
      u.cheap ? firstFlush : 456,
      (x, z, zone, d, patch, r, kind) => {
        if (kind === "strand") crag(f, u, rand, zone, x, -0.23, z, min(r * 0.61, d * 0.58), r * 0.79, true);
        else if (r) shingle(f, u, rand, x, z, r, zone, kind === "road");
        else undergrowth(f, u, rand, zone, x, z, d, u.field[at(x, z) + 2] / 255, patch);
      }
    );
  }
  // Offshore crags are placed beyond the physical coast. The shipping
  // lane in front of the north gate stays open all the way to the skyline.
  // One sloping shoulder continues into a partly separated, steeper rib.
  // The last ring is a broken snow ledge. Even the toe of the rib stays
  // inside the reserved envelope beyond the farthest navigable soundings.
  function stack(f,u,island){
    const { seed, zone, x, z, radius:r, h } = island;
    const rand=random(seed);
    const start=f.parts.get(u.masonry)?.uv.length||0;
    const sn=sin(seed),cs=cos(seed);
    const needle=rand()<.46;
    const slump=.12+.23*rand();
    const front=zone===2 ? 0x99acc7 : zone===1 ? 0x84736c : 0x939795;
    const cap=earth(u,zone===2 ? 5:4,zone===2 ? 0xf4f8ff : ledge[zone],zone===2?2.61:1.91);
    const wall=earth(u,4,front,1.81);
    function mass(side,ratio,height){
      const count=side?5:8;
      const ledges=side?[[0,1.1,.54],[.53,.78,.77],[1,.351,1.15]]:
        [[0,1.15,.39],[.231,.98,.61],[.59,.741,.924],[.758,.712,.71],[1,needle?.201:.449,1.18]];
      const tooth=Array.from({length:count},(_,i)=>{
         const angle=tau*(i+rand()*.463)/count;
         return [sin(angle)*(.689+rand()*.273),cos(angle)*(.66+rand()*.338),rand()-.5,rand()*.376+.72]
      });
      const p=(dx,dz,y)=>[x+(dx*cs-dz*sn)*r,y,z+(dx*sn+dz*cs)*r];
      const tilt=rand()*.396-.192;
      let prev,ao;
      for(const [e,w,gain] of ledges){
        const ring=tooth.map(([dx,dz,noise])=>{
          const fore=side?-.674+e*.19:slump*e;
          const stagger=.053*noise+e*(tilt*dz+.276*noise);
          return p(fore+dx*w*ratio,dz*w*ratio+.093*dx*e,-1.24+height*(e+stagger));
        });
        if(prev)for(let i=0;i<count;i++){
          const j=(i+1)%count;
          const k=tooth[i][3];
          const lit=k*gain;
          const snow=e>.94&&(rand()<.39||tooth[i][2]<-.14);
          f.face(snow ? cap:wall,[prev[i],prev[j],ring[j],ring[i]],undefined,
                [k*ao*.82,k*ao*.97,lit*1.02,lit]);
        }
        prev=ring;
        ao=gain;
      }
      const tip=p(side?-.44:slump+.059,.047,-1.24+height*1.079);
      for(let i=0;i<count;i++)f.face(cap,[prev[i],prev[(i+1)%count],tip],undefined,[.76,.94,1.19]);
    }
    mass(false,1,h*1.102);
    if(h>3.2&&r>1.71)mass(true,.41+rand()*.174,h*(.621+.418*rand()));
    const uv=f.parts.get(u.masonry).uv;
    for(let j=start;j<uv.length;j+=2)uv[j]+=10+zone;
  }
  function islands(map, chunkAt) {
    const rand = random(830273);
    for (let i = 0; i < 56; i++) {
      const a = (tau * (i + rand() * 0.68)) / 56;
      const dx = sin(a),
        dz = cos(a);
      if (dz > 0.78 || rand() < 0.23) continue;
      const bx = 117 * dx,
        bz = 98 * dz,
        zone = map.biome(bx, bz);
      const north = dz < -0.33;
      const base = 6 + rand() * 8,
        r = (north ? 4.71 : 2.68) * (0.77 + rand() * 0.56);
      const n = north ? 7 : 4,
        h = (north ? 9.56 : 3.94) * (0.28 + rand() * 0.77);
      for (let j = 0; j < n; j++) {
        const drift = rand() * 10 - 5,
          distance = base + rand() * 6;
        const px = bx + dx * distance + dz * drift,
          pz = bz + dz * distance - dx * drift;
        const gap = -map.water(px, pz);
        if (gap < 2) continue;
        const radius = min(r * (0.54 + 0.71 * rand()), gap * 0.61);
        // The bank is 103*(1-rho) plus at most 4.58m of wave relief.
        // Beyond rho=1.19 it is deeper than the 14.96m navigation limit.
        // Reserve the full sheared rock radius plus the hull and oars.
        const rho = hypot(px / 117, pz / 98);
        const outward = max(1, (1.19 + (3.26 + 1.55 * radius) / 98) / rho);
        const x = px * outward,
          z = pz * outward;
        // A few horizon stacks now lie beyond the last ground patch.
        // Attach them to the nearest coastal sector for fog-distance culling.
        const q = chunkAt(max(1 - halfX, min(halfX - 1, x)), max(1 - halfZ, min(halfZ - 1, z)));
        q.shoals.push({
          zone,
          x,
          z,
          radius,
          h: h * (0.47 + 0.68 * rand()),
          seed: floor(rand() * 0x7fffffff),
        });
      }
    }
  }

  // Drifting pollen, ash or snow. The loop is in world space so standing
  // particles keep their course on a turn and never follow the camera.
  function weather(u) {
    const count = u.cheap ? 206 : 490,
      rnd = random(310728);
    const pos = new Float32Array(3 * count);
    for (let i = 0; i < pos.length; i++) pos[i] = rnd();
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(pos, 3));
    const m = new T.ShaderMaterial({
      uniforms: { wander: u.eye, breeze: u.clock, airs: u.motes, landHeight: u.landHeight },
      vertexShader: Art.hills.terrainVertex + `
        uniform vec3 wander,airs;
        uniform float breeze;
        varying vec4 fleck;
        void main() {
          vec3 p=position;
          float seed=position.z*13.9;
          p.x+=.013*breeze+.014*sin(seed+breeze*.63);
          p.y+=mix(.04,-.171,airs.x)*breeze+.038*sin(seed*1.56+breeze*.882);
          p.z+=.003*breeze+.019*cos(seed+breeze*.73);
          float width=32.;
          vec2 drift=(fract(p.xz-wander.xz/width)-.5)*width;
          vec3 local=vec3(drift.x+wander.x,fract(p.y)*8.,drift.y+wander.z);
          float line=smoothstep(.12,1.36,local.y)*(1.-smoothstep(6.3,7.98,local.y));
          float blink=.46+.361*cos(seed*13.18+breeze*1.572);
          local.y+=seaHeight(local.xz);
          vec4 viewPos=modelViewMatrix*vec4(local,1.);
          float opacity=(1.-smoothstep(7.2,15.82,length(drift)))*line*smoothstep(1.6,4.2,-viewPos.z);
          vec3 glint=mix(vec3(1.,.63,.24),vec3(1.,.181,.022),airs.y);
          fleck=vec4(mix(glint,vec3(.73,.856,1.),airs.x),opacity*(blink+.42*airs.x)*airs.z);
          gl_Position=projectionMatrix*viewPos;
          gl_PointSize=clamp((1.1+3.44*position.z)*mix(1.,.63,airs.x),1.,4.);
        }
      `,
      fragmentShader: `
        varying vec4 fleck;
        void main(){
          vec2 c=gl_PointCoord-.5;
          float weight=max(0.,1.-dot(c,c)*4.);
          gl_FragColor=vec4(fleck.rgb,weight*weight*fleck.w);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    const points = new T.Points(g, m);
    points.frustumCulled = false;
    points.userData.ownShutter = true;
    points.name = "Highland weather";
    return points;
  }

  const airNames = [
    "zenith",
    "midair",
    "horizon",
    "light",
    "under",
    "fringe",
    "shade",
    "glacier",
    "fogColor",
  ];
  const palettes = [
    [
      0x162636, 0x526b7e, 0xffbd77, 0xffde8b, 0x573f55, 0xffbd70, 0x1a2e37, 0x99b4bc, 0x536c70, 0xb4d1e8,
      0x715e50, 0xffdb98, 0x7da1c1,
    ],
    [
      0x301c30, 0x695061, 0xff9656, 0xffaa53, 0x542a38, 0xff9268, 0x301e32, 0xcc887c, 0x89615d, 0xc6c5e6,
      0x9c5845, 0xffb881, 0xadc4ff,
    ],
    [
      0x14284a, 0x58829d, 0xffd7a8, 0xfde7c9, 0x3f4a74, 0xe4bef2, 0x1d3451, 0xbaecff, 0x82a4bb, 0xb0d5fa,
      0x7682a0, 0xffdfbe, 0x80c9fb,
    ],
    [
      0x11293e, 0x4b7587, 0xfaa672, 0xffdc99, 0x37465b, 0xf8d0a7, 0x17334b, 0x91b6ca, 0x4e778b, 0xc5e5ff,
      0x756256, 0xffce96, 0x92ccff,
    ],
    [
      0x1c2e4a, 0x626785, 0xffaa61, 0xffbc77, 0x544555, 0xffbb9b, 0x2f3645, 0xbc9d7f, 0x7d7671, 0xc9dfff,
      0x816457, 0xffd39a, 0x98bce1,
    ],
    [
      0x1e2d4e, 0x687277, 0xffc982, 0xffcd73, 0x635161, 0xffcb86, 0x354243, 0xd3b176, 0x8e846a, 0xd1dbeb,
      0x956849, 0xffdf92, 0x8bb8f8,
    ],
  ];
  const tints = palettes.map((list) => list.map((c) => new T.Color(c)));
  // The local sky tint is preserved at every time of day. Build these keys
  // once in linear colour space. Blue hour takes the light off the land
  // before the moon comes up, keeping the long transition out of grey.
  function skyKey(phase, night, dusk, bearing, power, coat, colors) {
    const air = !colors
      ? tints
      : tints.map((zone) =>
          colors.map((hex, i) => {
            const c = new T.Color(hex);
            const home = tints[0][i];
            for (const k of ["r", "g", "b"]) {
              const bias = (zone[i][k] + 0.02) / (home[k] + 0.02);
              c[k] *= 0.54 + 0.46 * min(1.74, bias);
            }
            return c;
          })
        );
    return {
      phase,
      night,
      dusk,
      power,
      air,
      bearing: new T.Vector3(...bearing).normalize(),
      sea: new T.Color(coat),
    };
  }
  // Sky zenith through fog, then hemisphere, bounce, key and rim.
  const evening = skyKey(0, 0, 1, [-0.56, 0.235, -0.82], [1, 1, 1], 0xffffff);
  const calendar = [
    evening,
    skyKey(
      0.13,
      0.69,
      0.69,
      [-0.87, 0.151, -0.52],
      [0.86, 0.77, 0.94],
      0xbad1f5,
      [
        0x0d1439, 0x37456d, 0xc28588, 0xe49c81, 0x332943, 0xba7c87, 0x162137, 0x7d8db7, 0x494d69, 0xa2b7eb,
        0x6f5460, 0xffc1a1, 0x92bfff,
      ]
    ),
    skyKey(
      0.25,
      1,
      0,
      [-0.31, 0.225, -0.952],
      [0.78, 0.73, 0.88],
      0x7da1ca,
      [
        0x030822, 0x112145, 0x5079a4, 0x396298, 0x101c33, 0x284167, 0x071326, 0x557ba2, 0x1d3950, 0x90ace5,
        0x4e4c60, 0x9bbeff, 0x84b9ff,
      ]
    ),
    skyKey(
      0.38,
      0.59,
      0.42,
      [0.54, 0.153, -0.84],
      [0.91, 0.8, 0.94],
      0xbfcff4,
      [
        0x101336, 0x394369, 0xb790ac, 0xcf9cad, 0x332d4b, 0xab86a0, 0x141f37, 0x7887a9, 0x515771, 0xbbc5f6,
        0x725863, 0xeccaff, 0x80cfff,
      ]
    ),
    skyKey(
      0.5,
      0,
      0.76,
      [0.85, 0.22, -0.53],
      [1.02, 1, 0.98],
      0xfff0ff,
      [
        0x222d56, 0x727eab, 0xffcbb9, 0xffb990, 0x704763, 0xffb4ab, 0x39395a, 0xc5ccdf, 0x8c8693, 0xb3d5ff,
        0x815f63, 0xffc5a2, 0xacbcff,
      ]
    ),
    skyKey(
      0.75,
      0,
      0,
      [0.35, 0.79, -0.65],
      [1.05, 1.08, 0.86],
      0xffffff,
      [
        0x143363, 0x478bc4, 0xb3d8ea, 0xfff7dd, 0x7189ad, 0xffffeb, 0x264357, 0xc7dde1, 0x7598ab, 0xc1ddf8,
        0x877455, 0xffeecc, 0x97c7ff,
      ]
    ),
    { ...evening, phase: 1 },
  ];
  function tone(into, weights, i, table) {
    const f = table[0][i];
    into.copy(f);
    for (let k = 0; k < 5; k++) {
      const w = weights[k];
      if (w === 0) continue;
      const c = table[k + 1][i];
      into.r += w * (c.r - f.r);
      into.g += w * (c.g - f.g);
      into.b += w * (c.b - f.b);
    }
    return into;
  }
  function skyColor(u, into, i) {
    tone(into, u.local, i, u.from.air);
    if (u.fade) into.lerp(tone(u.sample, u.local, i, u.to.air), u.fade);
  }
  function backdrop() {
    const sky = Art.fjord(palettes[4].slice(0, 9));
    // The first occupied island belongs out at sea, behind every
    // walkable ridge. Set the horizon ring down into the coastal haze.
    for (const mesh of sky.children) {
      mesh.material.defines = { ...mesh.material.defines, REACH_COAST: 1 };
    }
    sky.userData.air.front = { value: new T.Vector4(0,0,0,0) };
    const mountains = sky.children[1];
    mountains.position.y = -7.75;
    mountains.scale.set(1.46, 1.21, 1.46);
    const advance = sky.userData.advance;
    sky.userData.advance = (t) => {
      advance(t, 0);
      sky.userData.sun.set(-0.56, 0.235, -0.82).normalize();
    };
    sky.userData.advance(0);
    return sky;
  }

  // Orthonormal axes of the shadow camera projected onto the ground.
  const sunRange = hypot(12.67, 16.52, 9.41);
  const sunOffset = new T.Vector3(),
    sunRight = new T.Vector3(),
    sunUp = new T.Vector3();
  // The sky and river already follow the rising/setting disc. Use the same
  // azimuth on the land, lifting grazing light enough to keep shadows on the
  // finite map. On software GL, refresh a stationary shadow only after a
  // perceptible angle change. Dawn, sleep and camera jumps apply immediately.
  function sunlight(view, u, x, z) {
    const { sun, rim } = view;
    const sky = u.bearing.value;
    sunOffset.set(sky.x, hypot(sky.y, 0.436), sky.z).normalize();
    const direction = u.shadowRay;
    const fixed = view.software && direction && direction.dot(sunOffset) > 0.999989;
    if (fixed) sunOffset.copy(direction);
    const changed = !direction || !sunOffset.equals(direction);
    if (changed) (u.shadowRay ??= new T.Vector3()).copy(sunOffset);
    sunRight.set(sunOffset.z, 0, -sunOffset.x).normalize();
    sunUp.crossVectors(sunOffset, sunRight);
    const determinant = sunRight.x * sunUp.z - sunRight.z * sunUp.x;
    const { camera, mapSize } = sun.shadow;
    const stride = u.cheap ? 24 : 2;
    const sx = ((camera.right - camera.left) * stride) / mapSize.x;
    const sz = ((camera.top - camera.bottom) * stride) / mapSize.y;
    const across = round((x * sunRight.x + z * sunRight.z) / sx) * sx;
    const up = round((x * sunUp.x + z * sunUp.z) / sz) * sz;
    const dx = (across * sunUp.z - up * sunRight.z) / determinant;
    const dz = (up * sunRight.x - across * sunUp.x) / determinant;
    // Hold the light to a whole texel vertically as well. Lifting it by
    // an unsnapped camera height made the tree shadows crawl on a hill.
    const lift = u.altitude(x, z);
    const dy = sunUp.y > 0.01 ? round(lift * sunUp.y / sz) * sz / sunUp.y : lift;
    if (changed || u.shadowX !== dx || u.shadowY !== dy || u.shadowZ !== dz) {
      sun.target.position.set(dx, 0, dz);
      sun.position.copy(sun.target.position).addScaledVector(sunOffset, sunRange);
      if (view.gl?.shadowMap) view.gl.shadowMap.needsUpdate = true;
      u.shadowX = dx;
      u.shadowY = dy;
      u.shadowZ = dz;
    }
    // Cool ambient bounce comes from the open hemisphere opposite the key.
    rim.position.set(-sky.x * 0.81 + 0.21, 0.56, -sky.z);
  }
  function daylight(view, u) {
    const { sky, sun, rim, scene, camera, game } = view;
    const bird = game.range?.scout;
    const { x, z } = bird || game.h;
    const weight = sample(u.weights, x, z, u.local);
    const hour = bound(game.range?.sun || 0) % 1;
    let i = 1;
    while (i < calendar.length - 1 && hour > calendar[i].phase) i++;
    const a = (u.from = calendar[i - 1]);
    const b = (u.to = calendar[i]);
    const f = (u.fade = fade((hour - a.phase) / (b.phase - a.phase)));
    const night = mix(a.night, b.night, f);
    u.lanes.lamp.value = bound(0.374 * mix(a.dusk, b.dusk, f) + night);
    u.bearing.value.copy(a.bearing).lerp(b.bearing, f).normalize();
    u.sea.copy(a.sea).lerp(b.sea, f);
    skyColor(u, sky.color, 9);
    skyColor(u, sky.groundColor, 10);
    skyColor(u, sun.color, 11);
    skyColor(u, rim.color, 12);
    skyColor(u, scene.fog.color, 8);
    skyColor(u, u.solar.value, 3);
    if (scene.background?.isColor) scene.background.copy(scene.fog.color);
    sky.intensity = (1.39 - 0.083 * weight[0] + 0.17 * weight[1]) * mix(a.power[0], b.power[0], f);
    sun.intensity = (2.31 - 0.12 * weight[1] + 0.17 * weight[4]) * mix(a.power[1], b.power[1], f);
    rim.intensity = (1.48 - 0.12 * weight[1]) * mix(a.power[2], b.power[2], f);
    const c = view.chase?.sky;
    if (c) {
      c.position.x = x;
      c.position.z = z;
      const air = c.userData.air;
      if (air) {
        for (let i = 0; i < airNames.length; i++) skyColor(u, air[airNames[i]].value, i);
        air.sun.value.copy(u.bearing.value);
        air.night.value = night;
        air.dusk.value = mix(a.dusk, b.dusk, f);
        if (view.feedback === 0) air.clock.value = 0;
      }
    }
    const follow = camera.isPerspectiveCamera;
    scene.fog.near = follow ? 14.3 - 2.82 * night : 33;
    scene.fog.far = follow ? (u.cheap ? 56 : 67) - 5 * night : 66;
    if (bird) {
      scene.fog.near = 24 + bird.y * 0.49;
      scene.fog.far = (u.cheap ? 78 : 93) - 5 * night + bird.y * 0.34;
    }
    sunlight(view, u, x, z);
    const plan = game.range?.pitch;
    u.perspective.value = plan ? 2 : follow ? 1 : 0;
    const camp = plan || game.s?.range?.tent;
    u.camp.value.set(camp?.x ?? 500, camp?.z ?? 500);
    const frame = view.frozen;
    if (frame?.outlook) u.eye.value.set(frame.x, frame.y, frame.z);
    else if (bird) u.eye.value.set(x, bird.y, z);
    else if (plan) u.eye.value.set(plan.x, 1.24, plan.z);
    else u.eye.value.set(x, 1.17, z);
    const dir = u.dir;
    if (follow) dir.copy(camera.position).sub(u.eye.value);
    else dir.setFromMatrixColumn(camera.matrixWorld, 2).multiplyScalar(30);
    const l = max(0.001, dir.length());
    u.line.value.set(dir.x / l, dir.y / l, dir.z / l, l);
    u.sightLevel.value = u.altitude(u.eye.value.x, u.eye.value.z);
    u.motes.value.set(weight[1], weight[0], view.feedback === 1 ? 0.43 : 0.92);
    u.drift.visible = !!view.feedback;
    Art.squall.step(view, u, night);
  }

  // Sector contents are assigned up front. Bake on approach, before a
  // traveller can see the new sector. Revisited ground reuses its meshes.
  function landscape(map, u) {
    const root = new T.Group();
    root.name = "The roads beyond Frost Harbor";
    const wide = (2 * halfX) / size;
    const chunkAt = (x, z) =>
      abs(x) >= halfX || abs(z) >= halfZ
        ? null
        : u.chunks[floor((x + halfX) / size) + wide * floor((z + halfZ) / size)];
    for (let north = -halfZ; north < halfZ; north += size) {
      for (let west = -halfX; west < halfX; west += size) {
        const group = new T.Group(),
          key = u.chunks.length;
        const x = west + size / 2,
          z = north + size / 2;
        const q = {
          group,
          key,
          x,
          z,
          west,
          north,
          trees: [],
          rocks: [],
          bridges: [],
          shoals: [],
          ready: false,
        };
        group.name = "Reach " + q.x + " / " + q.z;
        group.visible = false;
        root.add(group);
        u.chunks.push(q);
      }
    }
    // Recover the supporting triangle under a falling chip. The flooded
    // strips use twice the land density and share their edge samples.
    u.heightAt = (x, z) => {
      const q = chunkAt(x, z);
      if (!q?.dry) return -0.41;
      const positions = q.group.children[0].geometry.attributes.position;
      const n = Math.sqrt(positions.count),
        density = (n - 1) / size;
      const a = (x - q.west) * density,
        b = (z - q.north) * density;
      const i = min(n - 2, floor(a)),
        j = min(n - 2, floor(b));
      const dx = a - i,
        dz = b - j,
        k = i + j * n;
      const edge = dx > dz ? k + 1 : k + n;
      return (
        positions.getY(k) * (1 - max(dx, dz)) +
        positions.getY(k + n + 1) * min(dx, dz) +
        positions.getY(edge) * abs(dx - dz)
      );
    };
    map.bridges.forEach((b, i) => chunkAt(b.x, b.z).bridges.push({ b, i }));
    for (const tree of map.trees) chunkAt(tree.x, tree.z).trees.push(tree);
    for (const rock of map.rocks) chunkAt(rock.x, rock.z).rocks.push(rock);
    islands(map, chunkAt);
    root.add(Art.river(u, terrainUV));
    u.drift = weather(u);
    root.add(u.drift);
    root.add(Art.squall.build(u, terrainUV));
    return root;
  }
  function batch(forms, u, high) {
    const part = forms.bake();
    part.traverse((o) => {
      if (!o.isMesh) return;
      o.userData.ownShutter = true;
      o.castShadow = high && o.material !== u.glint && o.material !== u.halo;
      o.receiveShadow = o.material !== u.glint && o.material !== u.halo;
      Art.hills.range(o, u);
    });
    return part;
  }
  function prepare(q, map, u) {
    u.revision++;
    q.ready = true;
    q.dry = patch(q.group, u, q.west, q.north);
    const f = new Form();
    for (const { b, i } of q.bridges) span(f, u, b, i);
    for (const b of q.trees) {
      const rand = random((b.style + 1) * 2179 + floor(b.x * 401.3 + b.z * 978.4));
      const zone = map.biome(b.x, b.z);
      const pinewood =
        zone === 2 ||
        (zone === 0 && b.style % 6 !== 1) ||
        (zone === 3 && b.style % 3 === 1) ||
        (zone === 4 && b.style % 4 === 0);
      const h = min(9.44, (2.73 + 12.18 * b.r) * (0.76 + 0.43 * rand()));
      const firstBark = f.parts.get(u.masonry)?.uv.length || 0;
      if (pinewood) pine(f, u, rand, b, zone, h);
      else broadleaf(f, u, rand, b, zone, h * (zone === 1 ? 0.77 : 0.86));
      // Keep the wood grain turning around the supporting limb. Branches
      // share the existing masonry draw. Their signed UVs choose the bark.
      const uv = f.parts.get(u.masonry).uv;
      const shell = zone === 1 ? 2 : zone === 2 ? 3 : !pinewood && b.style % 5 === 1 ? 1 : 0;
      for (let j = firstBark; j < uv.length; j += 2) {
        uv[j] = -shell - 0.1 - (uv[j] - 0.004) * 2.457;
        uv[j + 1] = (uv[j + 1] - 0.506) * 2.049 + b.style * 0.047;
      }
    }
    for (const b of q.rocks) {
      const zone = map.biome(b.x, b.z);
      const start = f.parts.get(u.masonry)?.uv.length || 0;
      const begin = f.parts.get(u.masonry)?.idx.length || 0;
      escarpment(f, u, zone, b);
      u.fixtures.set(b, { begin, end: f.parts.get(u.masonry).idx.length, zone });
      const uv = f.parts.get(u.masonry).uv;
      for (let j = start; j < uv.length; j += 2) uv[j] += 2 + zone;
    }
    for (const island of q.shoals) stack(f, u, island);
    if (f.parts.size) {
      const stone = batch(f, u, true);
      q.group.add(stone);
      // A strike visits one range of triangles in the existing draw.
      // No extra collision meshes or per-frame bounds are needed.
      const mesh = stone.children.find((o) => o.material === u.masonry);
      for (const anchor of [...q.trees, ...q.rocks]) u.fixtures.get(anchor).mesh = mesh;
    }
  }
  function detail(q, map, u) {
    u.revision++;
    const f = new Form();
    if (q.dry) fringe(f, u, map, q);
    q.low = batch(f, u, false);
    verge(q, u);
    if (q.low.children.length) q.group.add(q.low);
  }
  function build(view) {
    const cheap = !!view.software || view.quality === "fast";
    const map = FrostReach;
    const { field, tex, weights } = paper(map);
    const u = {
      cheap,
      field,
      tracks: { value: tex },
      lanes: laneSurface(),
      weights,
      local: new Float32Array(5),
      eye: { value: new T.Vector3() },
      line: { value: new T.Vector4() },
      dir: new T.Vector3(),
      perspective: { value: 0 },
      camp: { value: new T.Vector2(500, 500) },
      clock: { value: 0 },
      solar: { value: new T.Color() },
      bearing: { value: new T.Vector3() },
      sample: new T.Color(),
      motes: { value: new T.Vector3() },
      chunks: [],
      revision: 0,
      fixtures: new WeakMap(),
    };
    u.gate = gateway(map, u);
    u.trail = trailMaterial(u, cheap);
    u.meadow = meadow(u);
    u.needles = plants(u, 2, "evergreen");
    u.leaves = plants(u, 6, "hedges");
    u.masonry = cover(
      new T.MeshLambertMaterial({
        map: Art.maps[0],
        vertexColors: true,
        side: T.DoubleSide,
      }),
      u,
      "stonework"
    );
    u.glint = cover(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }), u, "coals");
    u.halo = cover(Art.spill.clone(), u, "bridge lanterns");
    Art.hills.survey(u);
    const root = landscape(map, u);
    root.userData.highlands = u;
    step(view, root, 0);
    return root;
  }
  function step(view, root, dt) {
    const u = root.userData.highlands;
    const camera = view.camera;
    const { x, z } = view.game.range?.scout || view.game.h;
    u.clock.value = view.feedback === 0 ? 0 : view.game.time || 0;
    daylight(view, u);
    roadwork(u, view.game.s);
    const chase = camera.isPerspectiveCamera;
    const diagonal = chase ? 0 : max(17, hypot(camera.right, camera.top * 2.13));
    const radius = chase ? view.scene.fog.far + u.line.value.w + 9 : diagonal + 14;
    const brush = view.game.range?.scout ? 31 : chase ? 42 : diagonal + 5;
    // Only use spare streaming slots for the first F2/F3 panorama. Keep
    // the regular near ring and the immediate warp/turn path authoritative.
    const g = view.game;
    const idle =
      !chase && dt > 0 && dt < 0.024 && view.rangeGround === root &&
      x === u.lastX && z === u.lastZ && g.range?.calm > 0.18 &&
      !g.target && !g.range.angling && !g.h.reaction && g.h.swing <= 0 && g.h.dash <= 0;
    u.lastX = x;
    u.lastZ = z;
    let next = null,
      reserve = null,
      horizon = (u.cheap ? 56 : 67) + 9 + 11,
      priority = 16,
      close = false;
    for (const q of u.chunks) {
      const dx = max(0, abs(x - q.x) - size / 2),
        dz = max(0, abs(z - q.z) - size / 2);
      const d = sqrt(dx * dx + dz * dz);
      q.group.visible = d <= radius;
      if (q.group.visible && !q.ready) {
        prepare(q, FrostReach, u);
        if (d < 32) close = true;
      }
      if (q.ready && d <= brush && !q.low) detail(q, FrostReach, u);
      if (q.low) q.low.visible = d <= brush;
      // One extra strip at most per travelling frame, prioritising the next
      // visible edge. This is never necessary to make a warp or turn safe.
      const distance = q.ready ? d - brush : d - radius;
      if (!q.low && distance > 0 && distance < priority) {
        next = q;
        priority = distance;
      }
      if (idle && !next && !q.low && d < horizon && (!q.ready || d <= 42)) {
        reserve = q;
        horizon = d;
      }
    }
    next ??= reserve;
    if (next && dt > 0) {
      if (next.ready) detail(next, FrostReach, u);
      else prepare(next, FrostReach, u);
    }
    if (close && view.gl?.shadowMap) view.gl.shadowMap.needsUpdate = true;
  }
  return { build, step, backdrop };
})();
