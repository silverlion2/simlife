"use strict";
// The face of a tidewater glacier. Solid shelves descend past the deep
// troughs. The small slabs broken away at the toe share the sea's two
// travelling swells and short chop, sampled at each slab's own centre.
Art.calving = (() => {
  const { T, tau } = Art;
  const { sin, cos, max } = Math;
  const water = -2.47;
  const displacement = `
    float swell(vec2 p, float t) {
      // Rotation of the sea plane maps its positive y onto world -z.
      p.y = -p.y;
      return (.36*sin(p.x*1.32-p.y*.64+t*2.4)+
              .42*sin(p.y*1.38+t*2.21)+
              .22*sin(dot(p,vec2(.61,2.7))+t*3.1))*
              mix(.194,.54,smoothstep(10.,21.,length(p)));
    }
  `;
  const vertexShader = `
    attribute vec3 sheet;
    attribute vec3 grain;
    uniform float tide;
    varying vec3 rock;
    varying vec3 place;
    varying float wet;
    ${displacement}
    void main(){
      vec3 p=position;
      rock=grain;
      wet=p.y+2.47;
      if(sheet.z>0.){
        vec2 q=sheet.xy;
        float h=swell(q,tide);
        vec2 slope=vec2(swell(q+vec2(.32,0.),tide)-h,swell(q+vec2(0.,.32),tide)-h);
        // A metre of ice filters out most of the high frequency chop.
        p.y+=h*sheet.z+clamp(dot(p.xz-q,slope)*1.08,-.179,.179);
      }
      vec4 view=modelViewMatrix*vec4(p,1.);
      place=(modelMatrix*vec4(p,1.)).xyz;
      gl_Position=projectionMatrix*view;
    }
  `;
  const fragmentShader = `
    uniform float tide;
    uniform sampler2D cracks;
    varying vec3 rock;
    varying vec3 place;
    varying float wet;
    ${displacement}
    void main(){
      vec3 p=place;
      vec3 plane=cross(dFdx(p),dFdy(p));
      vec3 n=plane*inversesqrt(max(1.e-19,dot(plane,plane)));
      vec3 view=isOrthographic ? vec3(0.,.623,.782) : normalize(cameraPosition-p);
      vec3 light=normalize(vec3(-9.,16.,7.));
      float height=p.y+2.47;
      vec2 ab=vec2(.64*p.x-.718*p.z,.31*p.x+.43*p.z-.417*p.y);
      vec2 u=texture2D(cracks,ab*.022).rg;
      vec2 v=texture2D(cracks,ab*.079+u*.0277).rg;
      vec2 grit=texture2D(cracks,(ab+v*.129)*.177).rg;
      float relief=.54*u.x+.287*v.y+.173*grit.x;
      float facet=max(0.,dot(n,light));
      float depth=.49*rock.x+.261*relief+.29*facet;
      float haze=smoothstep(14.,72.,distance(cameraPosition,p));
      // Dark sloping bedrock under the lighthouse, then a weathered
      // blue mantle. Vertical creases meet horizontal sediment bands.
      float white=smoothstep(.29,.746,rock.z*.664+.34*n.y+.388*(relief-.511));
      vec2 fracture=vec2(dot(p.xz,vec2(.555,.814))-.215*p.y,p.y*.394+.07*ab.x);
      vec3 fault=texture2D(cracks,fracture*.022 + .006*u + .0017*grit).rgb;
      float gap=abs(fault.b-.46+.064*(u.r-.5)+.029*(v.y-.5));
      float vein=(1.-smoothstep(.005,.027+fwidth(gap)*.29,gap))*
                 smoothstep(.445,.741,v.x*.14+u.y*.291+fault.g*.569);
      vec2 fold=vec2(.092*ab.x+.11*p.z,p.y-.116*p.x+.041*p.z);
      float layer=texture2D(cracks,fold*.077 + .004*v + u*.001).g;
      float band=smoothstep(.465,.81,layer*.74+.26*grit.y);
      white=smoothstep(.006,.99,white+(.91*grit.x+.924*layer+.759*fault.r-1.298)*.411);
      float blue=clamp(depth*1.294-.13+.14*vein,0.,1.);
      vec3 glass=mix(vec3(.015,.058,.097),vec3(.226,.46,.516),blue*blue);
      glass*=mix(.62,1.04,smoothstep(.0,3.469,wet));
      glass+=vec3(.035,.107,.123)*band+vec3(.133,.263,.313)*vein;
      glass*=.817+.251*fault.g+.133*grit.x;
      vec3 basalt=mix(vec3(.016,.023,.034),vec3(.143,.192,.229),depth*depth)*(.523+.634*relief+.338*v.y);
      vec3 ice=mix(glass,basalt,rock.y);
      vec3 cap=vec3(.474,.62,.703)*(.316+.541*facet+.354*relief+.201*grit.g);
      vec3 c=mix(ice,cap,white);
      float rim=pow(1.-clamp(dot(n,view),0.,1.),3.24);
      c+=vec3(.047,.107,.143)*rim*(1.-.81*rock.y);
      // The wash is anchored to the tide, including in still photos.
      float lap=abs(height-swell(p.xz,tide));
      float foam=1.-smoothstep(.014,.144+.279*relief,lap);
      c+=vec3(.233,.377,.396)*foam*smoothstep(.241,.732,grit.g);
      vec3 distant=vec3(.044,.117,.157)+vec3(.021,.031,.05)*u.x;
      c=mix(c,distant,.143+.659*haze);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }
  `;
  function coast(r, time, map) {
    const points = [],
      sheets = [],
      traits = [],
      indices = [];
    // Every pillar has an apron below water, a projecting lip and
    // a wind-cut cap. Cross sections remain wound in the same order.
    function block(x, z, width, thick, high, angle, stone, loose = false, keep = false) {
      const n = keep ? 19 : loose ? 7 : 8 + Math.floor(3 * r());
      const root = points.length / 3;
      const ca = cos(angle),
        sa = sin(angle);
      const dir = loose ? 0.64 + r() * 0.14 : 0;
      const face = 0.36 + r() * 0.27;
      const dx = (r() - 0.5) * 0.29,
        dz = (r() - 0.5) * 0.27;
      const drift = keep ? 0 : loose ? 0.097 : 0.154 + r() * 0.183;
      const shape = Array.from({ length: n }, (_, i) => {
        const a = ((i + r() * 0.324) * tau) / n;
        const radius = (keep ? 0.91 : 0.79) + r() * 0.237;
        return {
          a,
          radius,
          head: drift * (sin(a + angle) + 0.666 * (r() - 0.5)),
          hue: face + 0.29 * (r() - 0.423),
        };
      });
      function sample(u, d, h, light, frost) {
        const X = x + width * u * ca + d * thick * sa;
        const Z = z + d * thick * ca - u * width * sa;
        points.push(X, h + water, Z);
        sheets.push(x, z, dir);
        traits.push(light, stone, frost);
      }
      const rings = loose ? 3 : 4;
      for (let j = 0; j < rings; j++) {
        for (let i = 0; i < n; i++) {
          const a = shape[i];
          const highSide = 1 + a.head;
          const scale = (loose ? [0.82, 1, 0.773] : [1.09, 1.016, 0.868, 0.708])[j];
          const t = j / (rings - 1);
          const radius = a.radius * (scale + 0.063 * (r() - 0.5));
          const u = sin(a.a) * radius + dx * t;
          const d = cos(a.a) * radius + dz * t;
          const H = highSide * high;
          const h =
            j === 0
              ? loose
                ? -0.72
                : -1.29
              : loose
                ? j === 1
                  ? H * 0.612
                  : H
                : j === 1
                  ? H * (0.136 + 0.131 * r())
                  : j === 2
                    ? H * (0.786 + 0.144 * r())
                    : H;
          sample(
            u,
            d,
            h,
            a.hue * (0.64 + 0.439 * t),
            t === 1 ? (keep ? 0.52 : 1) : j === 2 ? 0.387 * r() : 0,
          );
          if (j) {
            const m = root + j * n,
              l = m + i,
              right = m + ((i + 1) % n);
            indices.push(l - n, right - n, l, right - n, right, l);
          }
        }
      }
      const tip = points.length / 3;
      sample(dx, dz, high * (keep ? 1.014 : 1.04), face + 0.236, keep ? 0.48 : 1);
      for (let i = 0; i < n; i++) {
        const a = tip - n + i,
          b = tip - n + ((i + 1) % n);
        indices.push(a, b, tip);
      }
    }
    const piers = [];
    for (const side of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const keeper = j === 2;
        const x = side * ((j > 1 ? 9.36 : 25.68) + r() * 2.777);
        const z = (j % 2 ? 1 : -1) * ((j > 1 ? 33.67 : 27.21) + r() * 3.51);
        const orientation = r() * tau;
        const width = keeper ? 6.62 : 5.89 + 1.224 * r();
        block(
          x,
          z,
          width,
          width * 0.886,
          keeper ? 2.22 : 2.88 + 1.36 * r(),
          orientation,
          keeper ? 0.974 : 0.236,
          false,
          keeper,
        );
        if (keeper) piers.push({ x, z });
        // Fissures fan out from the centre. The light stands on the
        // leeward shoulder with a clear approach from the captured ship.
        const a0 = Math.atan2(-x, -z);
        for (let i = 0; i < 12; i++) {
          const a = a0 + (tau * (i + 0.14 * r())) / 12;
          const low = keeper && cos(a - a0) > 0.217;
          const dist = width * (0.741 + 0.185 * r());
          const bx = x + sin(a) * dist,
            bz = z + cos(a) * dist;
          const tall = low
            ? 1.229 + 1.287 * r()
            : 2.724 + (keeper ? 3.48 : 4.71) * r() * (1.12 - 0.336 * cos(a - a0));
          const dyke = (keeper && i % 3 !== 0) || i % 4 === 3;
          block(bx, bz, 1.315 + r() * 1.16, 1.848 + r() * 0.977, tall, a + 0.31, dyke ? 0.89 : 0.06);
          const count = 1 + (i % 3);
          for (let n = 0; n < count; n++) {
            const b = a + 0.436 * (r() - 0.5);
            const d = 1.17 + r() * 2.484;
            block(
              bx + sin(b) * d,
              bz + cos(b) * d,
              0.548 + r() * 0.728,
              0.724 + r() * 0.87,
              max(0.556, tall * (0.08 + r() * 0.318)),
              b,
              dyke ? 0.916 : 0.222,
            );
          }
        }
      }
    }
    // Loose floes stay outside the boarding plank and both hulls.
    for (let i = 0; i < 94; i++) {
      const a = r() * tau;
      const x = sin(a) * (16.1 + r() * 18),
        z = cos(a) * (19.75 + r() * 15);
      if (x < -7 && x > -18.94 && z < 15 && z > -4.1) continue;
      const w = 0.294 + r() * 1.781;
      block(x, z, w, w * (0.261 + 0.341 * r()), 0.267 + r() * 0.337, a + r() * 3.187, 0.03, true);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geometry.setAttribute("sheet", new T.Float32BufferAttribute(sheets, 3));
    geometry.setAttribute("grain", new T.Float32BufferAttribute(traits, 3));
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();
    geometry.boundingSphere.radius += 0.72;
    const material = new T.ShaderMaterial({
      uniforms: { cracks: { value: map }, tide: time },
      vertexShader,
      fragmentShader,
      side: T.DoubleSide,
    });
    const mesh = new T.Mesh(geometry, material);
    mesh.name = "Glacial sound";
    mesh.userData.piers = piers;
    return mesh;
  }
  return { coast, water };
})();
