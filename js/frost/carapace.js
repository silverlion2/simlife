"use strict";
// The carrier, the smaller shore hunters and the artillery shell share a
// wet finish. Project in each joint's rest frame, so the freckles and the
// seams of the wreck stay on the same piece while it twists.
Art.carapace = (() => {
  const { T, Form, alloy, lit, random, tau, pi } = Art;
  const { mount, leaf, brooch, chain, crest } = Art.craft;
  const sides = [-1, 1],
    clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const sin = Math.sin,
    cos = Math.cos;
  const fresh = () => new T.MeshBasicMaterial();
  const paints = [fresh(), fresh(), fresh(), fresh()];
  const shell = (tint) => ({ material: paints[0], tint });
  const nacre = (tint) => ({ material: paints[1], tint });
  const cast = (tint) => ({ material: paints[2], tint });
  const planks = (tint) => ({ material: paints[3], tint });
  const rust = shell(0xb44d26),
    red = shell(0x9f341b),
    claret = shell(0x5a2021),
    lip = shell(0xce8757);
  const pale = nacre(0xf8d2a8),
    jade = nacre(0x178377),
    porcelain = nacre(0x5bafae);
  const copper = cast(0xaa6731),
    gold = cast(0xeab86d),
    band = cast(0x71513f);
  const iron = alloy(0x343140),
    bronze = alloy(0x85512b),
    point = alloy(0xffd58b);
  const glow = lit(0x13e3de),
    pearl = lit(0xe5fff6),
    night = 0x120f17;
  const attach = (parent, x = 0, y = 0, z = 0) => {
    const o = new T.Group();
    parent.add(o);
    o.position.set(x, y, z);
    return o;
  };
  function wetSkin() {
    const m = new T.MeshPhongMaterial({
      vertexColors: true,
      shininess: 48,
      specular: 0xb79472,
      side: T.DoubleSide,
    });
    m.customProgramCacheKey = () => "sea-ivory-1";
    m.onBeforeCompile = (p) => {
      p.uniforms.reef = { value: Art.maps[4] };
      p.vertexShader =
        "attribute float finish; attribute vec3 rest; varying float vLayer; varying vec3 vRest;\n" +
        p.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvLayer=finish; vRest=rest;",
        );
      p.fragmentShader =
        `uniform sampler2D reef;
      varying float vLayer;
      varying vec3 vRest;
      vec3 cellColor(vec2 coord,vec2 base){
        vec2 u=abs(fract(coord*.5)*2.-1.);
        return texture2D(reef,base+vec2(.012)+u*.476).rgb;
      }
    ` +
        p.fragmentShader
          .replace(
            "#include <color_fragment>",
            `
       #include <color_fragment>
       vec3 slab=abs(cross(dFdx(vRest),dFdy(vRest)));
       slab=slab/max(.0000000001,max(slab.x,max(slab.y,slab.z)));
       slab=slab*slab; slab*=slab;
       slab/=max(1e-7,slab.x+slab.y+slab.z);
       float materialBand=clamp(floor(vLayer+.5)-3.,0.,3.);
       vec2 cell=vec2(mod(materialBand,2.)*.5,.5-step(1.5,materialBand)*.5);
       vec3 p=vRest*(vLayer>5.5?.619:vLayer>4.5?1.64:.861)+vec3(.28,.65,.31);
       vec3 grain=cellColor(p.zy,cell)*slab.x+cellColor(p.xz,cell)*slab.y+cellColor(p.xy,cell)*slab.z;
       float weight=dot(grain,vec3(.39,.46,.15));
       float fresnel=.0;
       vec3 base=diffuseColor.rgb;
       if(vLayer>2.5){
        float scale=vLayer>5.5?6.4:vLayer>4.5?3.91:3.38;
        vec3 finishTint=mix(vec3(weight),grain,vLayer>3.5?.446:.238);
        diffuseColor.rgb*=clamp(.303+scale*finishTint,vec3(.381),vec3(1.65));
        if(vLayer<3.5){
          diffuseColor.rgb+=vec3(.186,.163,.125)*smoothstep(.28,.73,grain.g);
        }else if(vLayer<4.5 || (vLayer<5.5&&grain.g>grain.r)){
          diffuseColor.rgb=mix(diffuseColor.rgb,grain,.141);
        }
       }
    `,
          )
          .replace(
            "#include <normal_fragment_maps>",
            `
       #include <normal_fragment_maps>
       float close=1.-smoothstep(.009,.081,length(fwidth(vRest)));
       vec2 relief=vec2(dFdx(weight),dFdy(weight));
       if(vLayer>2.5)normal=normalize(normal-vec3(relief,0.)*close*.982);
       fresnel=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),2.7);
    `,
          )
          .replace(
            "#include <emissivemap_fragment>",
            `
      #include <emissivemap_fragment>
      if(vLayer>1.5&&vLayer<2.5)totalEmissiveRadiance+=base*1.72;
      if(vLayer>2.5&&vLayer<4.5){
        totalEmissiveRadiance+=vec3(.129,.129,.167)*fresnel;
        if(vLayer>3.5)totalEmissiveRadiance+=vec3(.039,.119,.109)*fresnel;
      }
    `,
          )
          .replace(
            "#include <specularmap_fragment>",
            `
      #include <specularmap_fragment>
      specularStrength*=vLayer<.5?.091:vLayer<1.5?.623:vLayer<2.5?.16:vLayer<4.5?.216+weight*.284:vLayer<5.5?.689:.171;
    `,
          );
    };
    return m;
  }
  // A smooth ellipsoid is inadequate for a crab's overhanging mantle.
  // Use rings of different radii with notched edges, raised ridges, a
  // shallow vaulted top and a paler rim on the underside.
  function mantle(f, crown, fine) {
    const seed = random(897165),
      n = fine ? 64 : 32;
    const stack = [
      [-0.375, 0.53, 0.19, claret],
      [-0.226, 0.819, 0.207, claret],
      [-0.108, 0.926, 0.37, lip],
      [-0.039, 1, 0.74, claret],
      [0.002, 1.032, 0.9, rust],
      [0.066, 1.02, 0.94, red],
      [0.129, 0.943, 0.732, red],
      [0.232, 0.889, 0.371, rust],
      [0.391, 0.753, 0.28, red],
      [0.476, 0.613, 0.193, red],
      [0.568, 0.338, 0.172, claret],
      [0.594, 0.018, 0, rust],
    ];
    const b = f.start(red);
    const q = new T.Vector3(),
      norm = new T.Vector3();
    const shift = (a, h, r, k) => {
      const edge = sin(16 * a + 0.1) * 0.037 + sin(9 * a + 0.67) * 0.039 + 0.052 * Math.cos(a * 6);
      const bump = 1 + edge * k + 0.033 * cos(4 * a);
      const snout = Math.max(0, cos(a));
      return [
        1.51 * r * sin(a) * bump,
        h + (0.194 * snout - 0.172 * sin(a) ** 2 + 0.032 * sin(8 * a)) * k,
        1.174 * r * cos(a) * bump + 0.018,
      ];
    };
    const sample = (i, j) => shift((j * tau) / n, ...stack[i]);
    const offset = b.p.length / 3;
    for (let i = 0; i < stack.length; i++) {
      const layer = stack[i];
      f.start(layer[3]);
      for (let j = 0; j <= n; j++) {
        const a = (j * tau) / n,
          p = sample(i, j);
        const v = new T.Vector3(...sample(i, j + 1)).sub(new T.Vector3(...sample(i, j - 1)));
        const vertical = new T.Vector3(...sample(Math.min(stack.length - 1, i + 1), j)).sub(
          new T.Vector3(...sample(Math.max(0, i - 1), j)),
        );
        norm.crossVectors(v, vertical).normalize();
        const patina = 0.871 + 0.16 * seed() + 0.115 * cos(a * 15) - 0.116 * sin(a * 5);
        f.vertex(b, q.fromArray(p), norm, j / n, i / 12, patina * (i < 3 ? 0.745 : 1));
        if (i && j) {
          const h = offset + i * (n + 1) + j;
          b.idx.push(h - n - 2, h - n - 1, h, h - n - 2, h, h - 1);
        }
      }
    }
    for (const s of sides) {
      for (let j = 0; j < 7; j++) {
        const a = s * (0.53 + j * 0.318);
        const base = shift(a, 0.046, 0.939, 0.72);
        const k = j > 1 && j < 5 ? 0.277 : 0.152;
        const tip = [base[0] + sin(a) * k, base[1] + k * 0.736, base[2] + cos(a) * k - 0.178];
        f.sweep(
          j % 2 ? claret : rust,
          [
            ...[
              [...base, 0.131],
              [base[0] + sin(a) * k * 0.573, base[1] + 0.092, base[2] + cos(a) * k * 0.57 - 0.111, 0.077],
              [...tip, 0.003],
            ],
          ],
          fine ? 8 : 5,
        );
        if (fine)
          f.sweep(
            lip,
            [
              [tip[0] - 0.056 * sin(a), tip[1] - 0.059, tip[2] + 0.051, 0.036],
              [...tip, 0.001],
            ],
            5,
          );
      }
      for (let j = 0; j < 3; j++) {
        const a = s * (0.349 + j * 0.683);
        const path = [4, 5, 6, 7, 8, 9].map((i, k) => [
          ...sample(i, Math.round((n * (a + 0.052 * s * k)) / tau)),
          0.014 + 0.009 * k,
        ]);
        f.sweep(j === 0 ? lip : rust, path, 5);
      }
    }
    for (let j = 0; j < (fine ? 63 : 16); j++) {
      const a = seed() * tau,
        i = seed() < 0.47 ? 7 : 8;
      const [x, y, z] = shift(a, ...stack[i]);
      const d = 0.032 + 0.044 * seed();
      f.rock(j % 8 ? rust : lip, x, y + 0.012, z, d * 1.34, d * 1.53, d * 1.43);
    }
  }
  // The stalks are individual lenses and hoods. They hide behind the
  // armoured brow on a breach and swing back into view on the rebound.
  function mask(body, snail, fine) {
    const base = new Form(),
      eyes = [],
      jaws = [];
    base.orb(claret, 0, -0.093, 0.884, 1.246, 0.761, 0.641);
    base.orb(night, 0, -0.181, 1.093, 0.741, 0.51, 0.366);
    base.orb(0x35121b, 0, -0.21, 1.183, 0.329, 0.282, 0.136);
    for (const k of sides)
      for (let i = 0; i < 4; i++) {
        const x = 0.04 + 0.053 * i;
        base.sweep(
          i % 2 ? pale : lip,
          [
            [k * x, -0.268, 1.161, 0.036],
            [k * (x + 0.014), -0.258, 1.198, 0.029],
            [k * (x - 0.014), -0.186 + 0.021 * (i % 2), 1.242, 0.004],
          ],
          5,
        );
      }
    for (const d of sides) {
      base.sweep(
        snail ? porcelain : claret,
        [
          [d * 0.061, 0.086, 1.138, 0.084],
          [d * 0.287, 0.027, 1.197, 0.115],
          [d * 0.53, 0.079, 1.156, 0.099],
          [d * 0.746, 0.187, 0.954, 0.031],
        ],
        8,
      );
      // A heavy paired visor under the central shell. Tooth ridges run
      // out past the eyestalk, breaking up the top edge in silhouette.
      const brow = snail ? jade : red;
      for (let i = 0; i < 4; i++) {
        const height = 0.116 * i,
          x = 0.179 * i;
        base.sweep(
          i === 2 ? brow : snail ? porcelain : rust,
          [
            [d * (0.272 + x), 0.099 + height * 0.31, 1.105 - x * 0.342, 0.103],
            [d * (0.297 + x), 0.111 + height * 0.42, 1.316 - x * 0.441, 0.073],
            [d * (0.343 + x), 0.054 + height * 0.48, 1.463 - x * 0.542, 0.004],
          ],
          7,
        );
      }
      base.sweep(
        brow,
        [
          [d * 0.23, 0.112, 1.284, 0.069],
          [d * 0.471, 0.22, 1.242, 0.071],
          [d * 0.693, 0.31, 1.097, 0.047],
          [d * 0.824, 0.336, 0.958, 0.003],
        ],
        9,
      );
      base.sweep(
        snail ? pale : claret,
        [
          [d * 0.278, -0.026, 1.199, 0.054],
          [d * 0.211, -0.143, 1.252, 0.061],
          [d * 0.128, -0.211, 1.317, 0.01],
        ],
        8,
      );
      base.sweep(
        brow,
        [
          [d * 0.54, -0.198, 1.11, 0.083],
          [d * 0.681, -0.069, 1.162, 0.096],
          [d * 0.773, 0.17, 1.162, 0.003],
        ],
        9,
      );
      const eye = new Form();
      const ex = d * 0.149,
        ey = 0.139,
        ez = 0.242;
      eye.sweep(
        band,
        [
          [0, 0, 0, 0.091],
          [d * 0.053, 0.055, 0.096, 0.064],
          [ex, ey, ez, 0.093],
        ],
        fine ? 10 : 7,
      );
      eye.orb(iron, ex, ey, ez, 0.264, 0.282, 0.251);
      eye.hoop(gold, ex, ey, ez + 0.047, 0.119, 0.024, 0, 0.101 * d, 0, 14);
      eye.orb(0x032429, ex, ey, ez + 0.061, 0.207, 0.202, 0.195);
      eye.orb(snail ? lit(0xbb94ff) : glow, ex, ey, ez + 0.088, 0.164, 0.169, 0.155);
      if (fine) {
        eye.orb(0x053944, ex, ey, ez + 0.168, 0.029, 0.121, 0.018);
        eye.orb(pearl, ex - 0.034, ey + 0.039, ez + 0.151, 0.042, 0.043, 0.025);
        eye.sweep(point, [
          [ex - d * 0.062, ey + 0.117, ez + 0.035, 0.015],
          [ex, ey + 0.136, ez + 0.096, 0.027],
          [ex + d * 0.131, ey + 0.058, ez + 0.033, 0.004],
        ]);
      }
      const stalk = mount(body, eye, d * 0.347, -0.056, 1.11);
      stalk.scale.set(0.911, 0.786, 0.987);
      eyes.push([d, stalk]);
      base.sweep(
        snail ? porcelain : red,
        [
          [d * 0.023, 0.117, 1.183, 0.043],
          [d * 0.216, 0.141, 1.155, 0.083],
          [d * 0.527, 0.189, 1.03, 0.129],
          [d * 0.787, 0.195, 0.817, 0.031],
        ],
        fine ? 12 : 6,
      );
      for (let i = 0; i < 3; i++) {
        const x = d * (0.091 + 0.099 * i);
        base.sweep(
          pale,
          [
            [x, 0.007, 1.163, 0.062],
            [x * 0.985, -0.046, 1.238, 0.047],
            [x * 0.912, -0.142 + 0.03 * (i % 2), 1.258, 0.002],
          ],
          7,
        );
        base.sweep(
          lip,
          [
            [x, -0.341, 1.107, 0.051],
            [x, -0.301, 1.198, 0.038],
            [x * 0.71, -0.235, 1.242, 0.003],
          ],
          6,
        );
      }
      for (let j = 0; j < 3; j++) {
        const a = 0.077 * j;
        base.sweep(
          snail ? jade : claret,
          [
            [d * (0.34 + a), -0.082, 1.028, 0.128],
            [d * (0.467 + a), -0.196, 0.992 - 0.061 * j, 0.124],
            [d * (0.688 + a), -0.148, 0.808 - a, 0.086],
            [d * 1.11, -0.028, 0.353, 0.016],
          ],
          fine ? 9 : 6,
        );
      }
      const jaw = new Form();
      jaw.sweep(
        snail ? nacre(0xb790cf) : rust,
        [
          [0, 0, 0, 0.088],
          [d * 0.112, -0.156, 0.093, 0.106],
          [d * 0.102, -0.281, 0.151, 0.081],
          [-d * 0.029, -0.332, 0.227, 0.04],
        ],
        10,
      );
      jaw.sweep(
        pale,
        [
          [d * 0.116, -0.241, 0.127, 0.079],
          [d * 0.023, -0.323, 0.209, 0.068],
          [-d * 0.111, -0.256, 0.287, 0.004],
        ],
        8,
      );
      jaw.sweep(
        d < 0 ? band : claret,
        [
          [d * 0.023, -0.207, 0.026, 0.05],
          [d * 0.181, -0.391, 0.062, 0.016],
          [d * 0.271, -0.577, 0.346, 0.003],
        ],
        5,
      );
      jaws.push([d, mount(body, jaw, d * 0.354, -0.021, 1.126)]);
      // Long feelers sweep up and back out of the way of a closing claw.
      base.sweep(
        snail ? gold : rust,
        [
          [d * 0.668, -0.141, 0.962, 0.048],
          [d * 0.739, -0.033, 1.313, 0.036],
          [d * 0.963, 0.078, 1.502, 0.017],
          [d * 1.103, 0.194, 1.738, 0.003],
        ],
        5,
      );
    }
    mount(body, base);
    return (t, m, brace, pinch, fall) => {
      for (const [d, eye] of eyes)
        eye.rotation.set(
          0.048 * sin(2.971 * t) + 0.57 * brace + 0.414 * m.k + 0.731 * fall,
          d * (0.061 + 0.112 * sin(2.88 * t + d) - 0.192 * pinch),
          -0.12 * m.twist,
        );
      for (const [d, j] of jaws)
        j.rotation.set(
          -0.214 * brace + 0.35 * pinch + 0.131 * m.along,
          d * 0.11 * cos(6.821 * t),
          d * (0.116 + 0.091 * sin(4.35 * t + d) + 0.47 * pinch - 0.21 * fall),
        );
    };
  }
  // Legs are rooted in the pitching body, toes in the ground frame.
  // The elbow is the outer intersection of a circle around the hip
  // and another about the planted foot, in a variable vertical plane.
  function legs(actor, root, body, fine, n = 3) {
    const list = [],
      A = 1.123,
      B = 1.763,
      up = new T.Vector3(0, 1, 0);
    const hip = new T.Vector3(),
      foot = new T.Vector3(),
      knee = new T.Vector3(),
      v = new T.Vector3(),
      normal = new T.Vector3();
    for (const d of sides)
      for (let i = 0; i < n; i++) {
        const upper = new Form(),
          lower = new Form();
        const sidesCount = fine ? 9 : 5;
        upper.sweep(
          claret,
          [
            [0, -0.062, 0, 0.142],
            [0, 0.133, 0, 0.168],
            [0, 0.511, 0, 0.137],
            [0, A, 0, 0.099],
          ],
          sidesCount,
        );
        upper.sweep(
          i === 1 ? rust : red,
          [
            [0, 0.13, 0, 0.132],
            [0, 0.206, 0, 0.214],
            [0, 0.532, 0, 0.157],
            [0, 0.986, 0, 0.119],
            [0, 1.043, 0, 0.033],
          ],
          sidesCount,
        );
        upper.orb(band, 0, A, 0, 0.238, 0.239, 0.238);
        upper.sweep(
          lip,
          [
            [0, 0.194, 0.168, 0.042],
            [0, 0.306, 0.236, 0.055],
            [0, 0.383, 0.356, 0.003],
          ],
          6,
        );
        upper.sweep(
          rust,
          [
            [0, 0.952, 0.077, 0.09],
            [0, 1.143, 0.168, 0.062],
            [0, 1.226, 0.187, 0.001],
          ],
          5,
        );
        if (fine) {
          upper.sweep(
            gold,
            [
              [0, 0.184, 0, 0.171],
              [0, 0.203, 0, 0.227],
              [0, 0.271, 0, 0.216],
              [0, 0.28, 0, 0.19],
            ],
            11,
          );
          upper.sweep(
            point,
            [
              [0, 0.639, 0.119, 0.013],
              [0, 0.927, 0.111, 0.006],
            ],
            5,
          );
          upper.hoop(gold, 0, A, 0.099, 0.063, 0.014, 0, 0, 0, 9);
        }
        lower.sweep(
          red,
          [
            [0, -0.044, 0, 0.039],
            [0, 0.042, 0, 0.162],
            [0, 0.231, 0, 0.206],
            [0, 0.645, 0.016, 0.122],
            [0, 1.041, 0.013, 0.067],
            [0, 1.109, 0.012, 0.026],
          ],
          sidesCount,
        );
        lower.sweep(
          lip,
          [
            [0, 0.149, 0.125, 0.044],
            [0, 0.266, 0.144, 0.049],
            [0, 0.596, 0.117, 0.022],
            [0, 0.929, 0.061, 0.002],
          ],
          6,
        );
        lower.sweep(
          claret,
          [
            [0, 0.977, 0.016, 0.058],
            [0, 1.102, 0.032, 0.081],
            [0, 1.308, 0.043, 0.093],
            [0, 1.552, 0.027, 0.051],
            [0, B, 0, 0.001],
          ],
          sidesCount,
        );
        lower.sweep(
          gold,
          [
            [0, 1.032, 0.011, 0.053],
            [0, 1.088, 0.023, 0.088],
            [0, 1.15, 0.024, 0.093],
            [0, 1.163, 0.021, 0.064],
          ],
          9,
        );
        lower.sweep(
          pale,
          [
            [0, 1.397, 0.032, 0.079],
            [0, 1.551, 0.038, 0.058],
            [0, 1.71, 0.018, 0.029],
            [0, B, 0, 0.001],
          ],
          sidesCount,
        );
        if (fine) {
          for (let j = 0; j < 4; j++) {
            const y = 0.172 + j * 0.153,
              r = 0.061 - 0.006 * j;
            const z = 0.147 - j * 0.016;
            lower.sweep(
              j % 2 ? red : rust,
              [
                [0, y, z, r],
                [0, y + 0.072, z + r, r * 0.73],
                [0, y + 0.116, z + 2 * r, 0.002],
              ],
              6,
            );
          }
        }
        const phi = 0.291 - i * 0.617;
        list.push({
          d,
          i,
          origin: new T.Vector3(d * (0.923 - 0.044 * i), -0.228, 0.279 - 0.468 * i),
          x: d * (1.306 + 1.328 * cos(phi)),
          z: sin(phi) * 1.636 - 0.237 - 0.265 * i,
          upper: mount(root, upper),
          lower: mount(root, lower),
        });
      }
    function align(node, a, b) {
      node.position.copy(a);
      node.quaternion.setFromUnitVectors(up, v.subVectors(b, a).normalize());
    }
    return (phase, run, brace, hit, fall, unit) => {
      body.updateMatrix();
      // A bonded shore crab has two nested uniform scales. Both
      // contribute to the surface height at each sharp foot tip.
      const sample = unit.bonded && actor.userData.altitude;
      const base = unit.footOrigin ?? actor.position;
      const height = sample ? sample(base.x, base.z) : 0;
      const scale = actor.scale.y * root.scale.y;
      const s = sample ? sin(actor.rotation.y) * scale : 0;
      const c = sample ? cos(actor.rotation.y) * scale : 0;
      for (const leg of list) {
        const { d, i, origin, x, z, upper, lower } = leg;
        const a = phase + i * 3.19 + (d > 0 ? pi : 0);
        const lift = Math.max(0, sin(a)) * run;
        hip.copy(origin).applyMatrix4(body.matrix);
        foot.set(
          x * (1 + brace * 0.042 - 0.331 * fall) + d * lift * 0.081,
          0.022 + 0.267 * lift + 0.55 * fall,
          z + 0.41 * cos(a) * run + hit * 0.13,
        );
        if (sample) {
          const surface = sample(base.x + c * foot.x + s * foot.z, base.z + c * foot.z - s * foot.x);
          foot.y += (surface - height) / scale;
        }
        const dist = Math.max(0.054, hip.distanceTo(foot));
        const along = clamp((dist * dist + A * A - B * B) / (2 * dist), -0.955, A);
        const rise = Math.sqrt(Math.max(0, A * A - along * along));
        v.subVectors(foot, hip).normalize();
        normal
          .set(d * 0.53, 1, (1 - i) * 0.23)
          .addScaledVector(v, -(v.x * d * 0.53 + v.y + v.z * (1 - i) * 0.23))
          .normalize();
        knee.copy(hip).addScaledVector(v, along).addScaledVector(normal, rise);
        align(upper, hip, knee);
        align(lower, knee, foot);
      }
    };
  }
  // A fixed lower finger and separate, hooked dactyl. The teeth interlock
  // on the closing stroke, with the outer serrations clear of the hinge.
  function crusher(body, d, fine) {
    const arm = new Form(),
      hand = new Form(),
      hook = new Form();
    const side = d * 1.038;
    arm.orb(claret, 0, 0, 0, 0.616, 0.528, 0.611);
    for (let r = 0; r < 3; r++) {
      const x = d * (0.118 + 0.026 * r);
      arm.sweep(
        r === 1 ? lip : rust,
        [
          [x, -0.192, 0.056, 0.066],
          [x, 0.076, 0.247, 0.072],
          [x, 0.15, 0.196, 0.033],
        ],
        7,
      );
    }
    arm.sweep(
      claret,
      [
        [0, 0, 0, 0.197],
        [d * 0.391, -0.021, 0.051, 0.272],
        [d * 0.687, 0.073, 0.105, 0.191],
        [side, 0.128, 0.47, 0.224],
      ],
      fine ? 12 : 8,
    );
    arm.sweep(
      red,
      [
        [d * 0.139, 0, 0.03, 0.221],
        [d * 0.301, 0, 0.014, 0.327],
        [d * 0.711, 0.059, 0.096, 0.237],
        [d * 0.957, 0.145, 0.297, 0.223],
      ],
      fine ? 13 : 8,
    );
    arm.sweep(
      copper,
      [
        [d * 0.783, 0.094, 0.161, 0.254],
        [d * 0.887, 0.119, 0.227, 0.266],
        [d * 0.928, 0.159, 0.293, 0.255],
      ],
      fine ? 16 : 9,
    );
    for (let i = 0; i < 3; i++) {
      const x = d * (0.355 + i * 0.16);
      arm.sweep(
        rust,
        [
          [x, 0.181, 0.094, 0.098],
          [x + d * 0.078, 0.328, 0.038, 0.083],
          [x + d * 0.148, 0.433, -0.087, 0.003],
        ],
        6,
      );
    }
    arm.orb(band, side, 0.128, 0.47, 0.527, 0.504, 0.511);
    hand.sweep(
      red,
      [
        [0, 0, -0.121, 0.106],
        [0, 0, 0.014, 0.213],
        [0, 0.012, 0.282, 0.314],
        [0, 0.012, 0.61, 0.408],
        [0, -0.061, 0.872, 0.292],
        [0, -0.183, 0.967, 0.201],
      ],
      fine ? 17 : 10,
    );
    hand.orb(rust, 0, -0.102, 0.748, 0.689, 0.601, 0.758);
    hand.sweep(
      copper,
      [
        [0, 0, 0.076, 0.257],
        [0, 0, 0.099, 0.323],
        [0, 0.018, 0.334, 0.413],
        [0, 0.019, 0.381, 0.357],
      ],
      fine ? 20 : 10,
    );
    for (const [z, r] of [
      [0.117, 0.324],
      [0.333, 0.412],
    ]) {
      hand.hoop(gold, 0, 0.013, z, r, 0.031, 0, 0, 0, fine ? 22 : 12);
      if (fine)
        for (let i = 0; i < 14; i++) {
          const a = (i * tau) / 14;
          hand.rock(point, sin(a) * r, 0.013 + cos(a) * r, z, 0.056, 0.053, 0.053);
        }
    }
    hand.hoop(band, 0, 0.039, 0.64, 0.364, 0.052, 0, 0, 0, fine ? 19 : 12);
    hand.sweep(
      red,
      [
        [0, -0.141, 0.749, 0.243],
        [0, -0.201, 0.935, 0.211],
        [0, -0.276, 1.077, 0.154],
        [0, -0.311, 1.304, 0.109],
        [0, -0.281, 1.49, 0.074],
        [0, -0.175, 1.639, 0.003],
      ],
      fine ? 13 : 8,
    );
    hand.sweep(
      lip,
      [
        [0, -0.17, 0.927, 0.15],
        [0, -0.222, 1.149, 0.121],
        [0, -0.278, 1.306, 0.087],
        [0, -0.243, 1.512, 0.051],
        [...P.tip, 0.005],
      ],
      fine ? 11 : 7,
    );
    hook.sweep(
      red,
      [
        [0, -0.045, -0.141, 0.073],
        [0, 0.051, 0, 0.241],
        [0, 0.142, 0.212, 0.21],
        [0, 0.187, 0.418, 0.172],
        [0, 0.17, 0.658, 0.118],
        [0, 0.11, 0.801, 0.103],
        [0, 0.034, 0.916, 0.062],
        [...P.hook, 0.005],
      ],
      fine ? 14 : 9,
    );
    hook.sweep(
      lip,
      [
        [0, 0.065, 0.011, 0.114],
        [0, 0.086, 0.223, 0.156],
        [0, 0.082, 0.51, 0.102],
        [0, 0.096, 0.733, 0.086],
        [0, 0.023, 0.921, 0.051],
        [0, -0.148, 0.999, 0.003],
      ],
      fine ? 10 : 7,
    );
    for (let i = 0; i < 6; i++) {
      const z = 0.992 + i * 0.102,
        y = -0.148 - 0.091 * sin(i * 0.491),
        k = 0.079 - 0.005 * i;
      hand.sweep(
        pale,
        [
          [0, y, z, k],
          [0, y + 0.079, z, k * 0.756],
          [0, y + 0.119 + 0.057 * (i % 2), z - 0.061, 0.003],
        ],
        fine ? 8 : 5,
      );
      hook.sweep(
        pale,
        [
          [0, y + 0.213, z - 0.711, k],
          [0, y + 0.114, z - 0.715, k * 0.81],
          [0, y + 0.056 - 0.063 * ((i + 1) % 2), z - 0.759, 0.004],
        ],
        fine ? 7 : 5,
      );
      if (fine) {
        const r = 0.068 - i * 0.007;
        hook.sweep(
          rust,
          [
            [0, 0.232, z - 0.813, r],
            [0, 0.313, z - 0.769, r * 0.71],
            [0, 0.344 + 0.084 * (1 - i / 5), z - 0.849, 0.003],
          ],
          5,
        );
        hand.rock(lip, d * -0.172, -0.227, 0.674 + i * 0.071, 0.156, 0.078, 0.083);
      }
    }
    for (const k of sides) {
      hand.hoop(gold, k * 0.239, 0.144, 0.745, 0.119, 0.026, 0, pi / 2, 0, fine ? 16 : 9);
      hand.orb(band, k * 0.228, 0.144, 0.745, 0.162, 0.235, 0.225);
      hand.rock(glow, k * 0.304, 0.144, 0.745, 0.068, 0.161, 0.161);
      const x = k * 0.171;
      hand.sweep(
        lip,
        [
          [x, 0.321, 0.492, 0.036],
          [x, 0.301, 0.725, 0.051],
          [x, 0.194, 0.847, 0.031],
          [x, 0.114, 0.914, 0.003],
        ],
        7,
      );
      if (fine) {
        hand.hoop(point, k * 0.376, 0.003, 0.257, 0.081, 0.019, 0, pi / 2, 0, 12);
        hand.rock(jade, k * 0.378, 0.003, 0.257, 0.049, 0.169, 0.159);
      }
    }
    if (fine)
      for (const s of sides) {
        // Beaten scales bridge the black tendon beside the hinge.
        const path = [
          [s * 0.272, 0.156, 0.286, 0.033],
          [s * 0.314, 0.146, 0.443, 0.057],
          [s * 0.283, 0.128, 0.682, 0.053],
          [s * 0.256, 0.017, 0.843, 0.017],
        ];
        hand.sweep(red, path, 7);
        for (let i = 0; i < 3; i++) {
          const z = 0.411 + 0.127 * i;
          hand.sweep(
            copper,
            [
              [s * 0.293, 0.069, z, 0.029],
              [s * 0.331, 0.146, z + 0.057, 0.044],
              [s * 0.361, 0.255, z + 0.024, 0.001],
            ],
            5,
          );
        }
        leaf(hand, band, point, [s * 0.042, 0.379, 0.355], [s * 0.331, 0.12, 0.537], 0.051);
      }
    const elbow = mount(body, arm, ...P.elbow(d));
    const wrist = mount(elbow, hand, ...P.wrist(d));
    const bulk = P.bulk(d);
    wrist.scale.set(bulk, bulk, bulk);
    const thumb = mount(wrist, hook, ...P.hinge);
    return { elbow, wrist, thumb, d };
  }
  const P = FrostPincer;
  const seats = new WeakMap();
  const ease = (x) => {
    const u = Math.max(0, Math.min(1, x));
    return u * u * (3 - 2 * u);
  };
  const mix = (a, b, k) => a + (b - a) * k;
  function flex(bone, xyz, k) {
    const r = bone.rotation;
    r.set(mix(r.x, xyz[0], k), mix(r.y, xyz[1], k), mix(r.z, xyz[2], k));
  }
  function bend(arm, f, k) {
    flex(arm.elbow, f.elbow, k);
    flex(arm.wrist, f.wrist, k);
    flex(arm.thumb, f.thumb, k);
  }
  // A bonded crab closes on a turning shin. Keep the rigid segments at
  // their drawn lengths by opening the elbow first, then fold the wrist
  // onto the captured facet. The old bend plane selects the near solution.
  function reach(arm, tip, to, weight) {
    const { elbow, wrist } = arm;
    const a = wrist.position.clone().applyQuaternion(elbow.quaternion);
    const hand = tip.clone().sub(a).applyQuaternion(elbow.quaternion.clone().invert());
    const length = a.length(),
      palm = hand.length();
    const axis = to.clone().normalize();
    const pole = a.clone().addScaledVector(axis, -a.dot(axis));
    if (pole.lengthSq() < 1e-9 || to.lengthSq() < 1e-9) return;
    const depth = clamp(to.length(), Math.abs(length - palm) + 0.001, length + palm - 0.001);
    const along = (length * length + depth * depth - palm * palm) / (2 * depth);
    const bend = Math.sqrt(Math.max(0, length * length - along * along));
    function aim(joint, from, end, limit) {
      const angle = from.angleTo(end);
      if (!(angle > 1e-6)) return;
      const rotation = new T.Quaternion().setFromUnitVectors(from.normalize(), end.normalize());
      joint.quaternion.premultiply(new T.Quaternion().slerp(rotation, weight * Math.min(1, limit / angle)));
    }
    aim(elbow, a, pole.setLength(bend).addScaledVector(axis, along), 0.52);
    const end = to.applyQuaternion(elbow.quaternion.clone().invert()).sub(wrist.position);
    aim(wrist, hand, end, 0.62);
  }
  // The claws are independently checked at their own teeth. The
  // exoskeleton stops at the first shell or greave, closing the far
  // jaw around the contact before letting it slide free.
  function catchClaw(arm, mark, bonded) {
    const pin = seats.get(mark);
    const age = mark.age;
    if (!pin || age >= 0.184) return;
    const weight = 1 - ease((age - 0.037) / 0.147);
    const force = mark.load * weight * ease(age / 0.04);
    arm.thumb.rotation.x += 0.64 * force;
    const elbow = arm.elbow;
    const upper = elbow.parent;
    const target = upper.worldToLocal(pin.joint.localToWorld(pin.at.clone()));
    if (bonded) {
      const at = upper.worldToLocal(arm.tip(mark.part));
      reach(arm, at.sub(elbow.position), target.clone().sub(elbow.position), weight);
    }
    const offset = target.sub(upper.worldToLocal(arm.tip(mark.part)));
    offset.clampLength(0, 0.785);
    elbow.position.addScaledVector(offset, 0.337 * weight);
    arm.wrist.position.addScaledVector(
      offset.applyQuaternion(elbow.quaternion.clone().invert()),
      0.663 * weight,
    );
  }
  function claws(actor, body, fine) {
    const arms = sides.map((d) => crusher(body, d, fine));
    for (const arm of arms) {
      arm.tip = (part) => (part % 2 ? arm.thumb : arm.wrist).localToWorld(new T.Vector3(...P.teeth[part]));
    }
    actor.userData.pincers = arms;
    return (u, t, m, brace, bite, fall) => {
      const drive = u.aim?.kind === 2;
      const wave = FrostLimbs.sample(u);
      for (const arm of arms) {
        const { d, elbow, wrist, thumb } = arm;
        elbow.position.set(...P.elbow(d));
        wrist.position.set(...P.wrist(d));
        const phase = t * 2.293 + d * 0.972,
          leading = d < 0 ? 0.885 : 1.07;
        const high = brace * leading;
        const weight = 1 + Math.max(0, -m.side * d);
        const lift = (d < 0 ? 0.264 : -0.046) + 0.053 * sin(phase) + high * 0.212 - bite * 0.252;
        elbow.rotation.set(
          -0.143 - 0.225 * high + 0.23 * bite + 0.312 * fall - 0.216 * m.along,
          d * (-0.019 + 0.124 * high - 0.46 * bite + 0.13 * m.along),
          d * (lift + 0.118 * m.k * weight - 0.51 * fall),
        );
        wrist.rotation.set(
          -lift * 0.941 - high * 0.383 + bite * 0.44 + 0.081 * cos(phase) - 0.423 * m.along + 0.669 * fall,
          -d * (0.723 + 0.076 * cos(phase) + 0.302 * bite - 0.144 * high) + m.side * 0.433,
          d * (0.341 - 0.191 * high + 0.11 * bite) + 0.165 * m.twist,
        );
        thumb.rotation.x =
          -0.349 -
          0.176 * sin(phase) -
          0.791 * high * (drive ? 0.32 : 1) +
          0.39 * bite +
          0.173 * m.k -
          0.277 * fall;
        if (wave) {
          const a = wave.arms[d < 0 ? 0 : 1];
          elbow.rotation.x += a.pitch * 0.71;
          elbow.rotation.z += a.roll * 0.59;
          wrist.rotation.x += a.flex * 0.58;
          wrist.rotation.y += a.forearm;
          thumb.rotation.x -= Math.abs(a.wrist) * 0.81;
        }
        const q = u.claws;
        if (q) {
          const mark = q.contacts[d > 0 ? 1 : 0];
          const k = mark ? mix(mark.phase, q.k, ease((mark.age - 0.044) / 0.145)) : q.k;
          const f = q.hostile ? FrostBreakwater.grasp(k, d, q) : P.pose(k, d);
          bend(arm, f, 1 - ease(q.release / 0.224));
          if (mark) catchClaw(arm, mark, u.bonded);
        } else if ((u.aim?.ram || u.brake) && !fall) {
          const { k, run, bend: give } = FrostRam.pose(u);
          // Fold the jaws away from the load path. The rail, not a
          // decorative tooth standing proud of it, must make first contact.
          bend(
            arm,
            {
              elbow: [-0.191 + give * 0.422, d * 0.518, d * (0.293 + run * 0.119)],
              wrist: [-0.209 + run * 0.16, -1.537 * d, d * 0.327],
              thumb: [-0.124, 0, 0],
            },
            k,
          );
        } else if (u.aim?.clutch || (u.bonded && u.aim)) {
          const q = u.aim.clutch;
          bend(arm, q ? FrostBreakwater.grasp(0, d, q) : P.pose(0, d), ease(1 - u.aim.t / u.aim.max));
        }
      }
    };
  }
  const battery = FrostOrdnance;
  // The smallest inside diameter of every lip clears the sphere, even
  // between facets. The loaded ember retracts when a real round departs.
  function chamber(f, ship) {
    const spec = battery.batteries[Number(ship)],
      r = spec.r / spec.scale;
    const bore = spec.bore,
      start = bore - (ship ? 0.187 : 0.536);
    const edge = r * 1.136,
      n = ship ? 12 : 20;
    const tube = (paint, shape) => f.turn(paint, 0, 0, 0, shape, 1, n, pi / 2);
    const outer = ship ? 0.116 : 0.264;
    const joint = ship ? 0.262 : 1.091;
    tube(iron, [
      [start, edge],
      [bore - r * 0.581, edge],
      [bore - r * 0.128, edge * 0.978],
      [bore, edge],
    ]);
    tube(copper, [
      [joint, outer * 0.922],
      [bore - r * 0.386, outer],
      [bore - r * 0.087, outer],
      [bore, outer * 0.954],
      [bore, edge],
    ]);
    f.hoop(gold, 0, 0, bore - r * 0.28, outer, r * 0.072, 0, 0, 0, n);
    f.hoop(iron, 0, 0, bore - r * 0.587, outer * 0.986, r * 0.061, 0, 0, 0, n);
    f.rod(night, 0, 0, start, r * 2.313, r * 0.23, r * 2.313, pi / 2);
    for (let j = 0; j < (ship ? 1 : 4); j++)
      f.hoop(j % 2 ? bronze : iron, 0, 0, bore - r * (0.36 + 0.51 * j), edge, r * 0.038, 0, 0, 0, n);
    if (!ship) {
      // Scalloped muzzle, blast-worn rim screws, and the indexing mark.
      for (let i = 0; i < 12; i++) {
        const a = (i * tau) / 12,
          s = sin(a),
          c = cos(a),
          k = 0.224;
        f.rock(i % 3 ? iron : gold, k * s, k * c, bore, 0.026, 0.026, 0.022);
        f.rock(i % 3 ? copper : point, outer * s, outer * c, bore - 0.064, 0.043, 0.038, 0.036);
      }
      f.box(iron, 0, 0.259, bore - 0.068, 0.053, 0.098, 0.087);
      f.box(point, 0, 0.293, bore - 0.062, 0.024, 0.042, 0.096);
    }
    return { bore, r, start, edge };
  }
  function primer(gun, spec) {
    const { bore, r, start, edge } = spec;
    const f = new Form();
    f.orb(lit(0xff9839), 0, 0, 0, r * 1.724, r * 1.724, r * 0.785);
    f.hoop(lit(0xbe5fea), 0, 0, r * 0.32, r * 0.646, r * 0.125, 0, 0, 0, 12);
    f.rock(lit(0xffedb5), 0, 0, r * 0.34, r * 0.915, r * 0.927, r * 0.338);
    const pellet = mount(gun, f, 0, 0, start + r * 0.267);
    return { pellet, bore, r, start, edge, tip: attach(gun, 0, 0, bore) };
  }
  function prime(port, load, q) {
    const { pellet, r, bore, start } = port;
    const k = q ? load.fill : 0;
    pellet.scale.setScalar(0.235 + 0.765 * k);
    pellet.position.z = mix(start + r * 0.28, bore - r * 0.623, k);
  }
  function levelDeck(node, position, load) {
    if (!load) return;
    const k = load.k;
    node.position.lerp(targetPosition.set(...position), k);
    node.rotation.x *= 1 - k;
    node.rotation.y *= 1 - k;
    node.rotation.z *= 1 - k;
  }
  const targetPosition = new T.Vector3();
  // Recoil follows the inclined barrel. Keep the trunnion socket
  // stationary as the breech slides through the bronze bearing.
  function aimBarrel(port, load, baseZ, travel) {
    const { gun: node, j, d } = port;
    const q = load?.guns.find((t) => t.d === d && t.j === j);
    prime(port, load, q);
    if (!q) return;
    const yaw = node.rotation.y;
    const delta = atan(q.yaw - yaw);
    node.rotation.set(mix(node.rotation.x, q.pitch, load.k), yaw + delta * load.k, 0, "YXZ");
    const k = load.slide * travel * load.k;
    const flat = k * cos(q.pitch);
    node.position.x -= flat * sin(q.yaw);
    node.position.y += k * sin(q.pitch);
    node.position.z = mix(node.position.z, baseZ, load.k) - flat * cos(q.yaw);
  }
  const atan = (a) => Math.atan2(sin(a), cos(a));
  // Seven convex bronze bosses. The two rails telescope, while the ribs
  // between cups hinge apart and retain their thickness during deployment.
  function fender(actor, root) {
    const R = FrostRam,
      head = attach(root);
    head.scale.setScalar(1 / FrostBreakwater.scale({ boss: true }));
    const brass = cast(0xd9813d),
      tarnish = cast(0x47756c),
      ebony = alloy(0x252638);
    const ports = R.bosses.map((b) => {
      const f = new Form(),
        main = b.i === 0;
      const section = (color, profile) => f.turn(color, 0, 0, 0, profile, 1, main ? 24 : 16, pi / 2);
      // Each outside arc terminates at the matching swept sphere.
      section(main ? gold : brass, [
        [-0.596, 0.683],
        [-0.372, 0.927],
        [-0.136, 0.989],
        [0, 1],
        [0.247, 0.969],
        [0.482, 0.876],
        [0.596, 0.803],
      ]);
      section(main ? copper : iron, [
        [0.594, 0.804],
        [0.734, 0.679],
        [0.83, 0.558],
        [0.907, 0.42],
      ]);
      section(main ? iron : gold, [
        [0.906, 0.422],
        [0.951, 0.309],
        [0.986, 0.166],
        [1, 0],
      ]);
      f.hoop(ebony, 0, 0, -0.272, 0.925, 0.073, 0, 0, 0, 16);
      f.hoop(point, 0, 0, 0.572, 0.786, 0.033, 0, 0, 0, 16);
      f.hoop(gold, 0, 0, 0.887, 0.431, 0.037, 0, 0, 0, 16);
      section(tarnish, [
        [-1.175, 0.554],
        [-0.989, 0.779],
        [-0.715, 0.869],
        [-0.431, 0.827],
      ]);
      f.hoop(iron, 0, 0, -0.826, 0.788, 0.082, 0, 0, 0, 16);
      f.box(planks(0x542a24), 0, 0, -1.055, 1.15, 1.35, 0.502);
      for (let i = 0; i < (main ? 12 : 6); i++) {
        const a = (i * tau) / (main ? 12 : 6),
          x = sin(a),
          y = cos(a);
        f.rock(main ? iron : gold, 0.888 * x, 0.888 * y, 0.391, 0.079, 0.081, 0.094);
        if (main) {
          f.box(iron, 0.657 * x, 0.657 * y, 0.727, 0.064, 0.209, 0.049, 0, 0, -a);
          f.rock(glow, 0.654 * x, 0.654 * y, 0.755, 0.066, 0.067, 0.061);
        }
      }
      const cup = mount(head, f);
      cup.scale.setScalar(b.r);
      const tip = attach(cup, 0, 0, 1);
      return { b, cup, tip };
    });
    const up = new T.Vector3(0, 1, 0),
      delta = new T.Vector3(),
      from = new T.Vector3(),
      to = new T.Vector3();
    const link = (node, start, end) => {
      node.position.lerpVectors(start, end, 0.5);
      delta.subVectors(end, start);
      node.scale.y = delta.length();
      node.quaternion.setFromUnitVectors(up, delta.normalize());
    };
    const ribs = [];
    for (const p of ports) {
      const { i } = p.b;
      if (!i) continue;
      const f = new Form();
      f.box(planks(0x874b31), 0, 0, 0, 0.215, 1.243, 0.212);
      for (const s of [-1, 1]) {
        f.box(band, s * 0.119, 0, 0, 0.043, 1.162, 0.247);
        f.rod(iron, 0, s * 0.221, 0, 0.328, 0.131, 0.328);
        f.rod(gold, 0, s * 0.253, 0, 0.343, 0.041, 0.343);
      }
      const v = ports.find((m) => m.b.i === i - Math.sign(i));
      ribs.push({ a: p.cup, b: v.cup, bone: mount(head, f) });
    }
    const pistons = sides.map((d) => {
      const sleeve = new Form();
      sleeve.rod(ebony, 0, -0.131, 0, 0.273, 0.763, 0.273);
      sleeve.rod(alloy(0x9aa5af), 0, 0.207, 0, 0.182, 0.64, 0.182);
      for (let j = 0; j < 4; j++) {
        sleeve.rod(j % 2 ? tarnish : gold, 0, -0.361 + j * 0.147, 0, 0.31, 0.048, 0.31);
      }
      const bone = mount(head, sleeve);
      const skeg = new Form();
      skeg.orb(tarnish, 0, 0, 0, 0.428, 0.457, 0.503);
      skeg.rod(gold, d * 0.189, 0, 0, 0.351, 0.103, 0.351, 0, 0, pi / 2);
      skeg.rod(iron, d * 0.254, 0, 0, 0.213, 0.056, 0.213, 0, 0, pi / 2);
      return {
        d,
        bone,
        cup: ports.find((p) => p.b.i === d * 2).cup,
        skeg: mount(head, skeg, d * 0.911, 0.847, 0.214),
      };
    });
    actor.userData.fender = ports;
    return (u, m) => {
      const { k, bend, turn } = R.pose(u);
      for (const { b, cup } of ports) {
        const v = R.mount(b, k);
        cup.position.set(v.x, v.y - 0.117 * m.fall, v.z - bend - 0.54 * m.fall);
      }
      head.rotation.y = -turn;
      for (const { a, b, bone } of ribs) {
        from.copy(a.position);
        from.z -= 0.273;
        to.copy(b.position);
        to.z -= 0.273;
        link(bone, from, to);
      }
      for (const { skeg, cup, bone } of pistons) {
        to.copy(cup.position);
        to.z -= 0.223;
        link(bone, skeg.position, to);
      }
    };
  }
  function crab(actor, root, boss, fine) {
    const body = attach(root),
      shellForm = new Form();
    mantle(shellForm, boss, fine);
    shellForm.orb(claret, 0, -0.269, 0.088, 2.211, 0.592, 1.973);
    for (let j = 0; j < 6; j++) {
      const s = Math.sin((j + 1) * 0.486);
      shellForm.orb(
        j % 2 ? lip : rust,
        0,
        -0.365 - 0.107 * s,
        0.689 - 0.288 * j,
        1.273 + 0.329 * s,
        0.277,
        0.463,
      );
    }
    mount(body, shellForm);
    const walk = legs(actor, root, body, fine),
      sight = mask(body, false, fine),
      swing = claws(actor, body, fine);
    Art.plates.shellback(actor, body, false);
    actor.userData.tack = body;
    const vessel = boss ? wreck(body, actor) : null;
    const beam = boss ? fender(actor, root) : null;
    return (u, t, m, pulse, bite, run, crack) => {
      const phase = (u.walk || 0) * 0.976,
        fall = m.fall;
      const ram = u.aim?.kind === 2;
      const rock = sin(2.284 * t);
      const lift =
        1.251 +
        run * 0.062 * cos(phase * 2) +
        0.041 * rock +
        0.237 * pulse * (ram ? -1 : 1) -
        0.163 * bite -
        0.181 * m.k -
        0.341 * crack -
        0.631 * fall;
      body.position.set(
        m.side * 0.189 + 0.072 * run * sin(phase),
        lift,
        m.along * 0.139 + bite * 0.264 - 0.092 * pulse,
      );
      body.rotation.set(
        -0.041 - 0.061 * pulse + 0.112 * bite + 0.174 * m.along + 0.079 * crack + 0.23 * fall,
        0.057 * sin(t * 1.751) + 0.062 * run * sin(phase) + 0.201 * m.twist,
        -0.022 * rock - 0.21 * m.side - 0.284 * fall,
      );
      if (u.claws || u.aim?.clutch || (u.bonded && u.aim)) {
        const q = u.claws ?? u.aim.clutch;
        const f = q?.hostile ? FrostBreakwater.hinge(q.k, q) : P.torso(u.claws?.k ?? 0);
        const k = u.claws ? 1 - ease(u.claws.release / 0.224) : ease(1 - u.aim.t / u.aim.max);
        const pos = body.position;
        pos.set(mix(pos.x, f.at[0], k), mix(pos.y, f.at[1], k), mix(pos.z, f.at[2], k));
        flex(body, f.rot, k);
      }
      if (boss && !fall) levelDeck(body, battery.batteries[1].body, battery.pose(u));
      walk(phase, run, pulse, m.along, fall, u);
      sight(t, m, crack, pulse + bite, fall);
      swing(u, t, m, pulse, bite, fall);
      vessel?.(u, t, m, pulse, bite, fall);
      beam?.(u, m);
    };
  }
  // A broadside of real gun ports, a raked stern gallery and three
  // broken spars sit on the keel. The curved deck rises at both ends.
  // Clusters cling to the waterline. A cluster has a porous centre and
  // six sloping calcified facets, formed around the local shell normal.
  function colony(f, point, normal, r, seed, count = 4) {
    const v = new T.Vector3(...normal).normalize();
    const a = new T.Vector3().crossVectors(v, new T.Vector3(0, 0, 1)).normalize();
    const b = new T.Vector3().crossVectors(v, a).normalize();
    const sand = nacre(0xdec58e);
    for (let i = 0; i < count; i++) {
      const az = (i * tau) / (count - 1) + 0.14 * seed();
      const k = i ? r * (0.31 + 0.339 * seed()) : r;
      const c = new T.Vector3(...point);
      if (i) c.addScaledVector(a, cos(az) * 1.17 * r).addScaledVector(b, sin(az) * 1.17 * r);
      const radii = [1, 0.478, 0.249];
      const ring = (j, h) => {
        const rad = radii[h] * k;
        const face = (tau * j) / 6 + 1.043 * i;
        return c
          .clone()
          .addScaledVector(a, rad * sin(face))
          .addScaledVector(b, rad * cos(face))
          .addScaledVector(v, k * [-0.194, 0.86, 0.544][h])
          .toArray();
      };
      for (let j = 0; j < 6; j++) {
        f.face(
          j % 2 ? sand : pale,
          [ring(j, 0), ring(j + 1, 0), ring(j + 1, 1), ring(j, 1)],
          undefined,
          [0.46, 0.329, 0.941, 1],
        );
        f.face(j % 2 ? 0x544238 : 0x232227, [ring(j, 1), ring(j + 1, 1), ring(j + 1, 2), ring(j, 2)]);
      }
    }
  }
  function growth(body) {
    const f = new Form(),
      seed = random(1348);
    const green = nacre(0x174b3e);
    for (const d of sides) {
      const x = d * 1.013;
      const p = [d * 0.823, 0.718, 0.071 + d * 0.19];
      const tip = [d * 1.39, 0.105, 0.411];
      chain(f, band, p, tip, 0.04, 0.044, 11);
      chain(f, copper, tip, [d * 0.113, 0.31, 1.041], 0.166, 0.051, 20);
      chain(f, band, [d * 0.828, 0.699, -0.519 + d * 0.172], [d * 1.301, 0.143, -0.541], 0.11, 0.043, 9);
      for (let j = 0; j < 5; j++) {
        const y = 0.384 - 0.044 * j;
        f.sweep(
          j % 3 ? red : rust,
          [
            [d * 0.46, y, -0.551 + j * 0.142, 0.22],
            [d * 0.835, y + 0.093, -0.623 + j * 0.152, 0.163],
            [d * 1.08, y + 0.155, -0.692 + j * 0.153, 0.114],
            [d * 1.222, y + 0.281, -0.767 + j * 0.13, 0.036],
          ],
          9,
        );
      }
      colony(f, [d * 0.914, 0.373, 0.654], [d * 0.61, 0.483, 0.636], 0.078, seed, 5);
      colony(f, [d * 0.565, 0.459, -0.951], [d * 0.551, 0.136, -0.65], 0.085, seed, 6);
      colony(f, [d * 1.3, 0.038, 0.455], [d * 0.66, 0.666, 0.127], 0.057, seed, 4);
      for (let i = 0; i < 19; i++) {
        const angle = d * (i < 9 ? 0.561 + i * 0.124 : 1.701 + (i - 9) * 0.131);
        const w = 0.056 * seed() + 0.017,
          h = 0.574 * seed() + 0.302;
        const o = seed() * 1.311,
          stretch = 0.241 + 0.124 * seed();
        const map = (k, t) => {
          const u = t * 0.095 * stretch * (1 - k) + angle + (0.136 * sin(k * 4.67 + o) + 0.101) * k;
          const r =
            0.84 + 0.261 * Math.sin((Math.min(1, k * 1.461) * pi) / 2) + 0.044 * k * Math.sin(9 * k + o);
          return [
            1.453 * r * sin(u) + w * t * (1 - k) * cos(u),
            0.437 - k * k * h - 0.076 * k - 0.27 * (1 - cos(u)),
            1.233 * r * cos(u) - w * t * (1 - k) * sin(u),
          ];
        };
        for (let j = 0; j < 5; j++) {
          const u = j / 5,
            v = (j + 1) / 5;
          f.face(
            i % 2 ? green : 0x356e44,
            [map(u, -1), map(u, 1), map(v, 1), map(v, -1)],
            undefined,
            [0.68, 0.79, 0.739, 0.991],
          );
        }
      }
    }
    mount(body, f);
  }
  function wreck(body, actor) {
    growth(body);
    const keel = new Form(),
      rig = new Form(),
      sail = new Form(),
      flags = new Form(),
      guns = [];
    const oak = planks(0x764125),
      dark = planks(0x482825),
      pine = planks(0xae7845);
    const cord = 0x35262a,
      lamp = lit(0xff9b32);
    const n = 20;
    const plank = battery.plank;
    for (let j = 0; j < n; j++) {
      const u = j / n,
        v = (j + 1) / n;
      for (const d of sides) {
        for (let i = 0; i < 5; i++) {
          const a = i / 5,
            b = a + 0.2;
          keel.face(
            i === 4 ? dark : i % 2 ? oak : pine,
            [plank(u, d, a), plank(v, d, a), plank(v, d, b), plank(u, d, b)],
            undefined,
            [0.54, 0.51, 0.79, 0.836],
          );
          const [x, y, z] = plank(u, d, a);
          keel.beam(i === 1 || i === 4 ? copper : dark, [x, y, z], plank(v, d, a), 0.021, 0.023);
        }
        const [x, y, z] = plank(u, d);
        const [X, Y, Z] = plank(v, d);
        keel.beam(gold, [x, y, z], [X, Y, Z], 0.047, 0.053);
        if (j > 2 && j < 17) {
          keel.beam(j % 3 ? dark : gold, [x, y, z], [x, y + 0.123, z], 0.029);
          keel.beam(copper, [x, y + 0.123, z], [X, Y + 0.123, Z], 0.032);
        }
        if (!(j % 2)) {
          const q = plank(u, d, 0.23);
          keel.beam(band, q, [x, y, z], 0.05, 0.057);
          keel.rock(point, x, y - 0.044, z, 0.046, 0.047, 0.048);
        }
      }
      keel.face(oak, [plank(u, -1), plank(u, 1), plank(v, 1), plank(v, -1)]);
      if (j % 2 === 0) keel.beam(dark, plank(u, -1), plank(u, 1), 0.011);
    }
    for (const i of [0, 1]) {
      const p = (k) => plank(i, k);
      keel.face(dark, [p(-1), p(1), plank(i, 1, 0.01), plank(i, -1, 0.01)]);
    }
    keel.beam(pine, [-1.073, 0.669, 0], [-1.924, 1.169, 0], 0.081, 0.071, true);
    const bough = [
      [-1.047, 0.307, 0, 0.039],
      [-1.339, 0.666, 0, 0.046],
      [-1.386, 0.894, 0, 0.049],
      [-1.61, 0.965, 0, 0.023],
    ];
    keel.sweep(gold, bough);
    for (let i = 0; i < 5; i++) {
      const x = -1.31 - 0.096 * i,
        y = 0.812 + 0.056 * i;
      keel.rod(i === 4 ? gold : band, x, y, 0, 0.096, 0.034, 0.096, 0, 0, 1.037);
    }
    // Stern lanterns light the copper mullions under the broken balcony.
    keel.box(dark, 0.949, 0.856, 0, 0.562, 0.338, 0.786, 0, 0, 0.078);
    keel.box(copper, 0.951, 0.771, 0, 0.602, 0.054, 0.933, 0, 0, 0.078);
    keel.box(iron, 0.944, 1.002, 0, 0.665, 0.074, 0.944, 0, 0, 0.078);
    keel.box(oak, 0.932, 1.054, 0, 0.571, 0.091, 0.846, 0, 0, 0.078);
    for (let i = 0; i < 7; i++) {
      const z = 0.317 - i * 0.106;
      keel.box(i === 1 || i === 5 ? brightWindow() : lamp, 1.231, 0.928, z, 0.037, 0.123, 0.074);
      keel.beam(gold, [1.251, 0.776, z + 0.053], [1.252, 1.085, z + 0.052], 0.013);
    }
    function brightWindow() {
      return lit(0xffbc49);
    }
    for (const d of sides) {
      for (let i = 0; i < 4; i++) {
        const x = 0.731 + i * 0.129;
        keel.box(lamp, x, 0.86 + 0.014 * i, d * 0.396, 0.093, 0.128, 0.023);
        keel.box(gold, x + 0.062, 0.86 + 0.014 * i, d * 0.409, 0.026, 0.157, 0.028);
      }
      keel.box(band, 0.923, 0.991, d * 0.479, 0.701, 0.049, 0.038, 0, 0, 0.081);
      keel.rod(band, 1.243, 1.119, d * 0.398, 0.074, 0.19, 0.071);
      keel.rod(lamp, 1.243, 1.192, d * 0.398, 0.092, 0.103, 0.093);
      keel.tip(gold, 1.243, 1.302, d * 0.398, 0.136, 0.132, 0.133);
      for (let j = 0; j < 5; j++) {
        const [x, y, z] = plank(0.241 + j * 0.117, d, 0.636);
        keel.box(night, x, y, z, 0.225, 0.18, 0.071);
        keel.box(gold, x, y + 0.107, z + d * 0.031, 0.258, 0.023, 0.057);
        const c = new Form();
        c.turn(
          copper,
          0,
          0,
          0,
          [
            [0, 0.102],
            [0.135, 0.11],
            [0.241, 0.099],
            [0.267, 0.107],
          ],
          1,
          11,
          pi / 2,
        );
        const liner = chamber(c, true);
        // A bronze port liner and paired slide guides surround each bore.
        for (const side of [-1, 1]) {
          c.rod(iron, side * 0.089, 0, 0.121, 0.023, 0.244, 0.023, pi / 2);
          c.rock(gold, side * 0.092, 0, 0.234, 0.034, 0.036, 0.034);
        }
        guns.push([d, j, x, y, z, c, liner]);
      }
    }
    // Deck fittings remain readable from the overhead camera.
    for (let i = 0; i < 3; i++) {
      const x = i * 0.329 - 0.447;
      const c = 0.158;
      keel.box(iron, x, 0.677, c, 0.249, 0.046, 0.172);
      for (let j = 0; j < 6; j++) keel.box(gold, x - 0.103 + j * 0.04, 0.703, c, 0.016, 0.013, 0.163);
      for (const d of sides) keel.box(band, x, 0.712, c + 0.069 * d, 0.263, 0.021, 0.019);
    }
    for (const [x, z] of [
      [-0.927, -0.079],
      [0.477, -0.312],
      [-0.108, -0.313],
      [0.651, 0.164],
    ]) {
      keel.rod(oak, x, 0.756, z, 0.152, 0.176, 0.151);
      for (const y of [0.699, 0.818]) keel.rod(iron, x, y, z, 0.167, 0.029, 0.167);
    }
    const tops = [];
    for (const [i, x, y, rake] of [
      [0, -0.72, 1.987, -0.306],
      [1, 0.016, 2.672, -0.111],
      [2, 0.837, 1.73, 0.244],
    ]) {
      const mast = (k) => [x + rake * k, 0.445 + (y - 0.445) * k, 0];
      const high = i === 1;
      rig.sweep(
        oak,
        [
          [...mast(0), 0.069],
          [...mast(0.73), 0.037],
          [...mast(1), 0.02],
        ],
        9,
      );
      rig.sweep(
        gold,
        [
          [...mast(0.94), 0.032],
          [...mast(1), 0.029],
        ],
        7,
      );
      for (let a = 0; a < 7; a++) {
        const k = 0.263 + a * 0.096,
          p = mast(k);
        rig.rod(
          a % 2 ? dark : copper,
          ...p,
          high ? 0.119 : 0.084,
          0.023,
          high ? 0.123 : 0.084,
          0,
          0,
          -rake * 0.64,
        );
      }
      const [x0, y0] = mast(0.758);
      rig.rod(dark, x0, y0, 0, 0.294, 0.077, 0.293);
      rig.rod(copper, x0, y0 + 0.044, 0, 0.304, 0.023, 0.304);
      const w = high ? 0.556 : i === 0 ? 0.388 : 0.219;
      const spar = (t) => [x0 + t * w, y0 - 0.043 + 0.086 * t, -t * w * (i === 0 ? 0.771 : 0.531) + 0.063];
      rig.beam(pine, spar(-1), spar(1), 0.048, 0.048, true);
      for (const d of sides) {
        const p = plank(0.198 + i * 0.297, d);
        const h = mast(0.764);
        for (const j of [-0.091, 0.093]) {
          rig.beam(cord, [p[0] + j, p[1], p[2]], h, 0.013, 0.012);
          rig.beam(cord, [p[0] + j, p[1], p[2]], spar(d), 0.009);
        }
        for (let j = 1; j < 9; j++) {
          const r = j / 10;
          const q = p.map((v, k) => v + r * (h[k] - v));
          rig.beam(cord, [q[0] - 0.091 * (1 - r), q[1], q[2]], [q[0] + 0.091 * (1 - r), q[1], q[2]], 0.01);
        }
      }
      if (i < 2) {
        const seed = random(6351 + i);
        const lengths = Array.from(
          { length: 21 },
          (_, j) =>
            (high ? 0.694 : 0.491) * (1 - 0.193 * seed() - (j % 7 === 3 ? 0.624 : j % 4 === 1 ? 0.273 : 0)),
        );
        // Separate strips of wind-bellied fabric, with breaks in the leech.
        const canvas = (j, k) => {
          const r = j / 10 - 1;
          const p = spar(r);
          return [
            p[0] * (1 - k) + k * (x0 + r * w * 1.113 + 0.108 * k),
            p[1] - k * lengths[j],
            p[2] + 0.042 + (0.151 * sin(k * pi) + 0.062 * k) * (1 - 0.395 * r * r) + k * 0.024 * cos(r * 10),
          ];
        };
        for (let j = 0; j < 20; j++) {
          if (j === 4 || j === 16) continue;
          for (let n = 0; n < 3; n++) {
            const a = n / 3,
              b = (n + 1) / 3;
            const color =
              j === 1 || j === 18 ? 0xb49a50 : j % 3 === 0 ? 0x145958 : j % 3 === 1 ? 0x134a51 : 0x17454b;
            sail.face(
              color,
              [canvas(j, a), canvas(j + 1, a), canvas(j + 1, b), canvas(j, b)],
              undefined,
              [0.69, 0.79, 1, 1],
            );
          }
          if (j % 4 === 0) sail.beam(0x2a6662, canvas(j, 0), canvas(j, 1), 0.012);
        }
        const [xx, yy] = mast(0.963);
        const flutter = (x, h) => [
          xx + 0.49 * x,
          yy - h * 0.124 + 0.047 * sin(6.79 * x) + 0.033 * x,
          0.041 * sin(7.43 * x + 0.436),
        ];
        for (let j = 0; j < 7; j++) {
          const u = j / 7,
            v = (j + 1) / 7;
          flags.face(j === 1 ? 0xd78c4c : 0x922e20, [
            flutter(u, 0),
            flutter(v, 0),
            flutter(v, 1 - v * v),
            flutter(u, 1 - u * u),
          ]);
        }
      }
      tops.push(mast(0.946));
    }
    for (const [a, b] of [
      [[-1.89, 1.173, 0], tops[0]],
      [tops[0], tops[1]],
      [tops[1], tops[2]],
      [tops[2], [1.214, 1.082, 0.078]],
    ]) {
      rig.sweep(
        cord,
        [
          [...a, 0.012],
          [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5 - 0.105, 0.02, 0.009],
          [...b, 0.012],
        ],
        4,
      );
    }
    const boat = mount(body, keel, ...battery.batteries[1].deck);
    const mast = mount(boat, rig);
    const canvas = mount(mast, sail),
      flag = mount(mast, flags);
    const pieces = guns.map(([d, j, x, y, z, c, liner]) => {
      const gun = mount(boat, c, x, y, z);
      gun.rotation.set(-0.112 * d, d < 0 ? pi : 0, 0);
      return { gun, d, j, x, y, z, ...primer(gun, liner) };
    });
    actor.userData.ports = pieces;
    actor.userData.muzzles = pieces.filter((p) => p.d > 0).map(({ tip }) => tip);
    boat.rotation.y = -0.266;
    return (u, t, m, pre, bite, fall) => {
      const fire = u.aim?.kind === 3;
      boat.rotation.y = -0.266;
      boat.rotation.x = -0.123 + 0.057 * sin(2.166 * t) + 0.096 * pre - 0.133 * bite + 0.236 * m.along;
      boat.rotation.z = 0.111 + 0.029 * cos(1.66 * t) - 0.131 * m.side + 0.718 * fall;
      mast.rotation.z = -0.003 + 0.005 * sin(t * 2.34) + 0.026 * m.twist - 0.464 * fall;
      canvas.rotation.y = 0.057 * sin(2.916 * t) + 0.039 * sin(7.2 * t);
      flag.rotation.y = 0.143 * sin(4.91 * t) + 0.15;
      const load = fall ? null : battery.pose(u);
      levelDeck(boat, battery.batteries[1].deck, load);
      for (const piece of pieces) {
        const { gun, d, j, x, y, z } = piece;
        gun.position.set(x, y, z);
        gun.rotation.order = "YXZ";
        gun.position.z = z + d * ((fire ? 0.089 : 0) * pre - 0.134 * bite);
        gun.rotation.x = -d * (0.162 + 0.044 * sin(2.2 * t + 0.691 * j) + 0.27 * pre);
        gun.rotation.y = (d < 0 ? pi : 0) + 0.163 * (j - 2);
        aimBarrel(piece, load, z + d * 0.089, 0.172);
      }
    };
  }
  // The shell is not a stack of cylinders. Grow a whorl from the apex
  // to the lip as an expanding, ribbed logarithmic spiral around the flank.
  function spiral(f, fine) {
    const rings = fine ? 98 : 63,
      sides = fine ? 32 : 19;
    const b = f.start(jade),
      offset = b.p.length / 3;
    const shell = (t, k) => {
      const a = t * tau * 1.997 - 0.139,
        phi = k * tau;
      const r = 0.071 + 0.673 * Math.pow(t, 1.357),
        groove = 1 + 0.041 * cos(t * tau * 21.31);
      const band = (0.072 + 0.351 * t) * groove;
      const u = r + cos(phi) * band;
      return new T.Vector3((1.031 + 0.237 * t) * sin(phi) * band, 0.856 + u * sin(a), -0.339 + u * cos(a));
    };
    for (let i = 0; i <= rings; i++) {
      const t = i / rings;
      for (let j = 0; j <= sides; j++) {
        const k = j / sides;
        const r = shell(t, k);
        const n = shell(Math.min(1, t + 0.002), k).sub(shell(Math.max(0, t - 0.002), k));
        n.cross(shell(t, k + 0.002).sub(shell(t, k - 0.002))).normalize();
        const sheen = sin(t * tau * 11.1 + 0.31 * cos(4 * pi * k));
        f.start(
          sheen < -0.796
            ? nacre(0xd6c29c)
            : sheen < -0.465
              ? porcelain
              : sheen < 0.285
                ? jade
                : nacre(0x16444f),
        );
        f.vertex(b, r, n, k, t, 0.778 + 0.193 * Math.cos(t * 104) + 0.086 * cos(k * 8 * pi));
        if (i && j) {
          const h = offset + i * (sides + 1) + j;
          b.idx.push(h - sides - 2, h - sides - 1, h, h - sides - 2, h, h - 1);
        }
      }
    }
    for (const d of [-1, 1]) {
      const spiralLine = [];
      const line = [];
      for (let j = 0; j <= 48; j++) {
        const t = j / 48;
        const r = shell(t, 0.242 * d);
        spiralLine.push([r.x + d * 0.049, r.y, r.z, 0.023 + 0.031 * t]);
        const edge = shell(t, 0.187 * d);
        line.push([edge.x + d * 0.031, edge.y, edge.z, 0.016]);
      }
      f.sweep(gold, spiralLine, 6);
      f.sweep(nacre(0xab8bd7), line, 5);
      f.rock(nacre(0x15485c), d * 0.048, 0.856, -0.339, 0.431, 0.374, 0.361);
      f.hoop(gold, d * 0.409, 0.856, -0.339, 0.204, 0.043, 0, pi / 2, 0, 17);
      f.orb(lit(0xa873eb), d * 0.418, 0.856, -0.339, 0.171, 0.291, 0.291);
    }
    for (let i = 0; i < 11; i++) {
      const t = 0.571 + 0.035 * i,
        at = shell(t, 0);
      const y = at.y - 0.856,
        z = at.z + 0.339;
      const k = 0.133 + 0.107 * t;
      f.sweep(
        i % 3 ? pale : gold,
        [
          [at.x, at.y, at.z, k],
          [0, at.y + 0.166 * y, at.z + 0.153 * z - 0.071, 0.094],
          [0, at.y + 0.341 * y, at.z + 0.259 * z - 0.267, 0.009],
        ],
        fine ? 9 : 6,
      );
    }
    f.orb(nacre(0x40335b), 0, 0.833, -0.339, 0.745, 1.669, 1.61);
  }
  function conch(actor, root, fine) {
    const body = attach(root),
      neck = attach(body, 0, 0.038, 0.278),
      back = new Form(),
      gun = new Form(),
      tail = new Form(),
      stalks = [];
    const tint = nacre(0x534578),
      ice = nacre(0x777caa),
      amber = lit(0xe6a9ff),
      aqua = lit(0x74fff7);
    spiral(back, fine);
    const whorl = mount(body, back);
    const foot = Array.from({ length: 10 }, (_, i) => {
      const f = new Form(),
        q = Math.sin(0.213 + i * 0.279);
      f.orb(i % 2 ? tint : ice, 0, 0, 0, 0.523 + 1.139 * q, 0.327 + 0.127 * q, 0.576);
      f.orb(0x183247, 0, -0.062, 0.012, 0.496 + 1.136 * q, 0.291, 0.519);
      for (const d of sides) {
        const x = d * (0.209 + 0.568 * q);
        f.sweep(
          tint,
          [
            [x * 0.92, -0.047, 0.09, 0.071],
            [x, 0.033, 0.054, 0.128],
            [x * 1.165, 0.135, -0.038, 0.052],
            [x * 1.231, 0.26, -0.174, 0.002],
          ],
          6,
        );
        f.rock(aqua, x, 0.004, 0.11, 0.053, 0.064, 0.091);
      }
      return mount(root, f, 0, 0.261, 1.447 - i * 0.33);
    });
    tail.sweep(
      tint,
      [
        [0, 0.135, 0.928, 0.539],
        [0, 0.021, 0.054, 0.586],
        [0, -0.086, -0.942, 0.388],
        [0, -0.167, -1.427, 0.178],
        [0, -0.173, -2.047, 0.004],
      ],
      fine ? 14 : 9,
    );
    tail.orb(jade, 0, 0.309, 0.768, 1.456, 0.89, 0.982);
    tail.sweep(
      iron,
      [
        [0, 0.559, 0.348, 0.294],
        [0, 1.197, 0.343, 0.377],
        [0, 1.46, 0.303, 0.163],
      ],
      fine ? 12 : 8,
    );
    for (const d of sides) {
      tail.rod(band, d * 0.424, 0.918, 0.476, 0.192, 0.941, 0.192, 0, 0, -0.166 * d);
      tail.orb(gold, d * 0.476, 1.335, 0.461, 0.231, 0.236, 0.321);
      tail.hoop(copper, d * 0.438, 0.952, 0.016, 0.691, 0.056, 0, pi / 2, 0, 19);
      const s = new Form();
      s.sweep(
        tint,
        [
          [0, 0, 0, 0.085],
          [0.201 * d, 0.267, 0.221, 0.076],
          [0.412 * d, 0.577, 0.354, 0.053],
          [0.458 * d, 0.692, 0.374, 0.081],
        ],
        7,
      );
      s.orb(iron, d * 0.463, 0.683, 0.391, 0.211, 0.238, 0.226);
      s.orb(amber, d * 0.481, 0.711, 0.452, 0.159, 0.142, 0.182);
      s.hoop(gold, 0.453 * d, 0.694, 0.468, 0.091, 0.021, 0, 0, 0, 10);
      stalks.push([d, mount(neck, s, d * 0.463, 0.283, 0.793)]);
    }
    mount(body, tail);
    gun.turn(
      copper,
      0,
      0,
      0,
      [
        [-0.494, 0.263],
        [-0.324, 0.307],
        [0.04, 0.326],
        [0.34, 0.248],
        [0.793, 0.191],
        [0.909, 0.237],
        [1.126, 0.261],
      ],
      1,
      fine ? 19 : 11,
      pi / 2,
    );
    for (const [z, k] of [
      [-0.346, 0.284],
      [-0.023, 0.316],
      [0.279, 0.268],
      [0.736, 0.206],
      [0.889, 0.237],
      [1.091, 0.272],
    ]) {
      gun.hoop(gold, 0, 0, z, k, 0.037, 0, 0, 0, 15);
      gun.hoop(iron, 0, 0, z - 0.046, k, 0.024, 0, 0, 0, 16);
    }
    for (let j = 0; j < 7; j++) {
      const a = (j * tau) / 7;
      const p = (z, k, r) => [sin(a) * k, cos(a) * k, z, r];
      gun.sweep(tint, [p(0.166, 0.312, 0.063), p(0.454, 0.252, 0.038), p(0.908, 0.241, 0.029)], 7);
      gun.sweep(amber, [p(0.219, 0.361, 0.014), p(0.519, 0.269, 0.024), p(0.825, 0.272, 0.013)], 6);
    }
    const liner = chamber(gun, false);
    for (const d of [-1, 1]) {
      for (const y of [-1, 1]) {
        gun.rod(iron, d * 0.225, y * 0.149, 0.574, 0.046, 0.762, 0.046, pi / 2);
        gun.rod(gold, d * 0.226, y * 0.15, 0.415, 0.069, 0.316, 0.069, pi / 2);
        gun.rock(amber, d * 0.227, y * 0.151, 0.608, 0.061, 0.063, 0.074);
      }
      gun.rod(copper, d * 0.302, 0, 0.21, 0.214, 0.158, 0.214, 0, 0, pi / 2);
      gun.rod(gold, d * 0.38, 0, 0.21, 0.138, 0.055, 0.138, 0, 0, pi / 2);
      gun.rock(pearl, d * 0.41, 0, 0.21, 0.075, 0.105, 0.105);
    }
    const mortar = mount(body, gun, 0, 1.113, 0.334);
    const piece = { gun: mortar, d: 1, j: 0, ...primer(mortar, liner) };
    actor.userData.ports = [piece];
    actor.userData.muzzles = [piece.tip];
    const lens = mask(neck, true, fine);
    Art.plates.shellback(actor, body, true);
    return (u, t, m, pre, bite, run, crack) => {
      const phase = (u.walk || 0) * 0.91;
      const fall = m.fall;
      const rise = 0.519 + 0.047 * cos(t * 2.941) + 0.036 * run * sin(phase);
      body.position.set(
        0.157 * m.side,
        rise - 0.17 * crack - 0.124 * m.k - 0.302 * fall,
        -0.172 * bite + 0.166 * m.along,
      );
      body.rotation.set(
        0.075 * sin(phase) * run + 0.141 * m.along + 0.087 * crack,
        0.142 * m.twist,
        0.051 * sin(3.66 * t) + 0.23 * m.side + 1.48 * fall,
      );
      whorl.rotation.set(
        -0.042 * sin(phase) - 0.171 * pre + 0.128 * bite,
        0.144 * m.side,
        0.023 * cos(t * 3.44),
      );
      for (const [i, node] of foot.entries()) {
        const k = sin(phase * 1.69 + i * 0.826);
        node.position.y = 0.248 + 0.062 * run * k - 0.12 * fall;
        node.position.z = 1.447 - i * 0.33 + 0.131 * run * cos(phase * 1.69 + i * 0.826);
        node.rotation.y = 0.067 * run * k;
      }
      neck.position.y = 0.113 + 0.043 * sin(t * 2.184) - 0.11 * pre;
      neck.rotation.set(
        -0.116 + 0.068 * sin(t * 3.56) + 0.149 * pre + 0.184 * crack,
        0.133 * m.twist,
        -0.14 * m.side,
      );
      const wave = FrostLimbs.sample(u);
      if (wave) {
        neck.rotation.x += wave.nod;
        neck.rotation.z += wave.bank;
      }
      lens(t, m, crack, bite, fall);
      for (const [d, s] of stalks) {
        s.rotation.set(
          0.176 * run + 0.12 * cos(t * 3.21 + d) + 0.363 * pre,
          0.138 * d * sin(t * 2.18),
          -0.129 * m.side,
        );
        if (wave) {
          const a = wave.arms[d < 0 ? 0 : 1];
          s.rotation.z += a.tilt * 0.89;
          s.rotation.x -= Math.abs(a.flex) * 0.77;
        }
      }
      mortar.rotation.set(-0.126 - 0.521 * pre + 0.169 * bite + 0.573 * fall, 0, 0, "YXZ");
      mortar.position.set(0, 1.113, 0.334 - 0.282 * bite);
      const load = fall ? null : battery.pose(u);
      levelDeck(body, battery.batteries[0].body, load);
      piece.d = load?.guns[0]?.d ?? 1;
      aimBarrel(piece, load, 0.334, 0.32);
    };
  }
  function create(kind, studio = false, tack = null) {
    const actor = new T.Group(),
      root = attach(actor);
    const boss = kind === 2,
      snail = kind === 1;
    const fine = boss || studio;
    const scale = snail ? battery.batteries[0].scale : FrostBreakwater.scale({ boss });
    root.scale.setScalar(scale);
    const model = snail ? conch(actor, root, fine) : crab(actor, root, boss, fine);
    const tackPose = tack?.(actor.userData.tack);
    const shadow = Art.shadow(snail ? 2.38 : 5.74 * scale, snail ? 2.76 : 4.36 * scale, 0.84);
    shadow.position.y = 0.048;
    actor.add(shadow);
    actor.userData.champion = boss;
    const bake = Art.articulate(actor, studio, {
      shader: wetSkin(),
      materials: paints,
      local: true,
      bounds: new T.Sphere(new T.Vector3(0, boss ? 2 : 0.82, 0), boss ? 6.13 : 2.76),
    });
    let speed = 0,
      step = 0,
      time = 0;
    actor.userData.pose = (u, t) => {
      const m = Art.motion.sample(actor, u, boss ? 1.68 : snail ? 1.24 : 1.059);
      const frac = u.aim && !m.fall ? clamp(1 - u.aim.t / u.aim.max) : 0;
      const pulse = sin(frac * pi * 0.51);
      const bite = sin(pi * Math.pow(clamp((u.swing || 0) / 0.53), 2.91));
      const crack = Art.motion.stagger(u);
      const running = !!(u.walk !== step && !(u.stun > 0) && !u.fall);
      if (u.gait != null) speed = u.gait;
      else speed += (Number(running) - speed) * (1 - Math.exp(-23 * clamp(t - time, 0, 0.105)));
      time = t;
      step = u.walk;
      actor.position.set(u.x || 0, -m.sink * (boss ? 4.87 : 2.14), u.z || 0);
      actor.rotation.y = u.angle || 0;
      model(u, t, m, pulse, bite, speed, crack);
      shadow.material.opacity = 0.83 * (1 - m.sink);
      if (u.bonded && (actor.userData.altitude || shadow.userData.onHill))
        Art.footing.shade(actor, shadow, u.footOrigin);
      Art.plates.pose(actor, u);
      tackPose?.(t, speed, bite);
      bake();
    };
    actor.userData.pose({ walk: 0 }, 0);
    return actor;
  }
  create.seat = (contact, spot) => seats.set(contact, { joint: spot.joint, at: spot.local.clone() });
  create.pin = (contact) => seats.get(contact);
  return create;
})();
