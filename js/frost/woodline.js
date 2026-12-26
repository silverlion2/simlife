"use strict";
// A windward pine line for the open sides of the grove. Branch sprays
// curve around their trunk. Nothing follows the camera.
Art.woodline = (() => {
  const { T, tau, random } = Art;
  const { sin, cos, min, max, pow } = Math;
  let atlas;
  // Older branches droop under their own weight and turn up at the tips.
  // Author eight longitudinal sections of crown. A folded section turns
  // through three heights and catches light on the windward side.
  function boughs() {
    if (atlas) return atlas;
    const tile = document.createElement("canvas");
    tile.width = tile.height = 1024;
    const c = tile.getContext("2d");
    const rand = random(73141);
    c.lineCap = "round";
    for (let id = 0; id < 8; id++) {
      c.save();
      c.translate(256 * (id % 4) + 128, 512 * (id >> 2) + 5);
      c.beginPath();
      c.rect(-126, -2, 252, 506);
      c.clip();
      const fall = 0.33 + 0.42 * rand(),
        lean = rand() * 1.68,
        tipOffset = rand() * 0.043;
      const trunk = (at) => 2.53 * sin(lean + at * 14.31) * at;
      const pen = (hue, w) => {
        c.strokeStyle = hue;
        c.lineWidth = w;
        c.beginPath();
      };
      pen("#234246", 3.2);
      c.moveTo(0, 487);
      c.quadraticCurveTo(trunk(0.64), 112, 0, 4);
      c.stroke();
      for (let side = -1; side <= 1; side += 2) {
        const tips = 35 + Math.floor(18 * rand());
        let length = 0.74 + tipOffset;
        for (let j = tips; j > 0; j--) {
          const at = (j - rand() * 0.86) / tips;
          if (at > 0.54 && rand() < (id % 3 === 1 ? 0.16 : 0.067)) continue;
          const root = 5 + at * 424;
          const x = trunk(at);
          const size = pow(at, 0.802);
          length = max(0.41, min(1, 0.44 * length + 0.56 * (0.28 + rand() * 0.959)));
          const dx = side * (3.791 + 106 * length * size);
          const sag = fall * 0.631 + 0.39 * rand() - 0.275 + (at - 0.73) * 0.49;
          const y = (t) => root + Math.abs(dx) * (sag * t + 0.31 * t * (1 - t) - 0.086 * pow(t, 6));
          const ink = ["#102429", "#17373b", "#214546", "#315250"];
          const lit = rand() > 0.64 ? 2 : 1;
          pen(ink[0], 1.5 + size * 2.72);
          c.moveTo(x, root);
          for (let j = 1; j <= 6; j++) c.lineTo(x + (dx * j) / 6, y(j / 6));
          c.stroke();
          // Overlapping tufts branch from an individual curved spine.
          const n = 5 + Math.floor(Math.abs(dx) * 0.263);
          pen(ink[lit], 1.2 + size * 2.18);
          for (let k = 0; k < n; k++) {
            const u = (k + rand()) / n,
              a = x + dx * u,
              b = y(u);
            const amp = (0.23 + rand() * 0.76) * (1 - 0.65 * u);
            const rise = (0.5 - rand()) * 2.371;
            const bud = (3.42 + size * 21) * amp;
            const end = a + side * (2.32 + 0.672 * bud),
              tip = b + bud * rise;
            c.moveTo(a, b);
            c.quadraticCurveTo(a + side * 1.32, tip - 0.28 * bud, end, tip);
            for (let twig = 1; twig <= 4; twig++) {
              const f = twig * 0.2,
                cx = a + (end - a) * f,
                cy = b + (tip - b) * f;
              const scale = 1.45 + bud * 0.26;
              c.moveTo(cx, cy);
              c.lineTo(cx + side * scale, cy + scale * (rise + rand() * 1.781 - 0.937));
            }
          }
          c.stroke();
          if (rand() > 0.43) {
            pen(ink[lit + 1], 1.12 + size * 0.66);
            for (let k = 0; k < 7; k++) {
              const u = rand() * 0.948;
              c.moveTo(x + dx * u, y(u) - 0.461);
              c.lineTo(x + dx * u + side * (2.46 + 3.761 * rand()), y(u) - 3.66 - rand() * 5.76 * size);
            }
            c.stroke();
          }
        }
      }
      c.restore();
    }
    atlas = new T.CanvasTexture(tile);
    atlas.colorSpace = T.SRGBColorSpace;
    atlas.name = "Windward branch sprays";
    return atlas;
  }
  function fir(f, needles, rand, x, y, z, h, back) {
    const wind = (0.036 + 0.067 * rand()) * h;
    const lean = h * (rand() - 0.5) * 0.068;
    const spread = h * (0.128 + 0.112 * rand());
    const trunk = (at) => [x + wind * at * at, y + h * at, z + lean * at * at];
    const paint = rand() < 0.45 ? 0x29332f : 0x182a2c;
    f.sweep(
      paint,
      [
        [...trunk(0), 0.013 * h],
        [...trunk(0.51), 0.008 * h],
        [...trunk(0.87), 0.002 * h],
      ],
      5,
    );
    const shade = new T.Color(0x8ab7ae).lerp(new T.Color(0xc5cfd8), rand() * 0.91);
    const a = rand() * tau;
    const stem = 0.036 + rand() * 0.209;
    const count = back ? 5 : 7;
    for (let j = 0; j < count; j++) {
      const angle = a + (j * tau) / count + rand() * 0.312;
      const fx = sin(angle),
        fz = cos(angle);
      const width = spread * (0.77 + 0.36 * rand());
      const bend = rand() - 0.573;
      const scale = 1 + rand() * 0.092;
      const p = (t, w) => {
        const [bx, by, bz] = trunk(stem + (1 - stem) * scale * t);
        const r = width * w;
        return [
          bx + r * (fx + bend * t * fz),
          by + w * (bend - 0.114) * width * 0.42,
          bz + r * (fz - bend * t * fx),
        ];
      };
      const c = rand() > 0.5 ? 0 : 1;
      needles.cell = Math.floor(rand() * 8);
      needles.tint = shade;
      const light = 1.18 + 0.454 * (fx - 0.67 * fz);
      let prev = 0;
      for (const t of [0.364, 0.712, 1]) {
        const a = 0.321 + 0.522 * prev,
          b = 0.321 + 0.522 * t;
        f.face(
          needles,
          [p(prev, 0), p(prev, 1), p(t, 1), p(t, 0)],
          [
            [0.5, prev],
            [c, prev],
            [c, t],
            [0.5, t],
          ],
          [a, a * light, b * light, b],
        );
        prev = t;
      }
    }
  }
  // The old approach was carried over the ravine by an arcade. Only
  // the gatehouse and part of the upper parapet are still intact.
  function viaduct(f, radius) {
    const rand = random(8421);
    const moss = 0x344a40,
      ledge = 0x495d58,
      dark = 0x1a292b,
      wall = 0x35494a;
    const light = Art.lit(0xffcc79);
    const a = -1.896,
      r = radius + 0.236;
    const at = (u, y, v = 0) => [sin(a) * (r + v) + cos(a) * u, y, cos(a) * (r + v) - sin(a) * u];
    const box = (paint, u, y, v, w, h, d) => f.box(paint, ...at(u, y, v), w, h, d, 0, a);
    const span = 6.832,
      deck = 8.21;
    const arc = (u, y, r, v, from = 0, to = 1) => {
      const bottom = y - r - 1.082;
      const endpoint = (t, w, z) => at(u - w * cos(Math.PI * t), bottom + w * sin(Math.PI * t), z);
      const count = 12;
      for (let j = 0; j < count; j++) {
        const p = j / count,
          q = (j + 1) / count;
        if (p < from || q > to) continue;
        const l = endpoint(p, r + 0.042, v),
          b = endpoint(q, r + 0.042, v);
        const width = j === 5 || j === 6 ? 0.26 : 0.152;
        f.face(wall, [l, [l[0], y, l[2]], [b[0], y, b[2]], b]);
        f.face(dark, [l, b, endpoint(q, r + 0.042, v + 1.112), endpoint(p, r + 0.042, v + 1.112)]);
        f.beam(
          j % 3 ? ledge : moss,
          endpoint(p, r + 0.043, v - 0.021),
          endpoint(q, r + 0.043, v - 0.021),
          width,
          0.264,
        );
        if (j === 5 || j === 6 || rand() < 0.57) continue;
        const length = 0.34 + rand() * 1.821;
        const x = u - r * cos(p * Math.PI);
        f.sweep(
          moss,
          [
            [...at(x, l[1], v - 0.23), 0.068],
            [...at(x + 0.074, l[1] - length, v - 0.15), 0.009],
          ],
          3,
        );
      }
    };
    for (let j = -2; j <= 2; j++) {
      const x = j * span;
      box(wall, x, 2.42, 0, 1.491, 11.59, 1.72);
      box(dark, x, 2.54, -0.187, 1.772, 8.49, 1.78);
      box(ledge, x, 4.31, -0.14, 1.787, 0.351, 2.09);
      if (j < 2) {
        arc(x + 0.5 * span, deck, span * 0.5 - 0.658, -0.763);
        box(ledge, x + span * 0.5, deck, 0, span + 0.057, 0.432, 2.13);
        for (let k = 0; k < 6; k++) {
          const u = x + ((k + 0.5) * span) / 6;
          if ((j === -1 && k > 2) || rand() < 0.091) continue;
          box(moss, u, deck + 0.483, -0.766, 0.934, 0.544, 0.367);
          if (k % 2 === 0) box(dark, u, deck + 0.962, -0.766, 0.664, 0.451, 0.406);
        }
      }
    }
    for (const d of [-1, 1]) {
      arc(d * 2.5 * span, deck, span * 0.5 - 0.658, -0.763, d === 1 ? 0 : 0.751, d === 1 ? 0.333 : 1);
      for (let i = 0; i < 4; i++) {
        const x = d * (2 * span + 0.26 + 0.501 * i);
        f.rock(moss, ...at(x, deck - 0.21 - 0.094 * i), 0.824, 0.913, 1.927, 0.1, a, 0.237 * d);
      }
    }
    const x = -0.963 * span;
    const stone = (paint, y, w, h, d = w) => box(paint, x, y, 0, w, h, d);
    stone(0x35484a, 8.312, 3.58, 5.86);
    stone(dark, 10.22, 3.629, 1.238);
    stone(ledge, 10.86, 4.193, 0.293);
    stone(ledge, 8.636, 4.07, 0.48);
    for (let j = -1; j <= 1; j++) {
      const u = x + j * 0.84;
      box(light, u, 10.21, -1.847, 0.356, 0.721, 0.059);
      box(dark, u, 10.21, -1.906, 0.052, 0.739, 0.037);
      box(moss, u, 10.36, -1.906, 0.368, 0.041, 0.053);
    }
    const roof = (u, v, b, h, r) => {
      const shape = [
        [0, r * 1.107],
        [h * 0.108, r * 0.937],
        [h * 0.515, r * 0.424],
        [h, 0.045],
      ];
      f.turn(dark, ...at(u, b, v), shape, 1, 8, 0, a + 0.38);
      f.beam(ledge, at(u, b + h - 0.19, v), at(u, b + h + 0.861, v), 0.076);
    };
    roof(x, 0, 11.07, 4.391, 2.493);
    for (const d of [-1, 1]) {
      for (const k of [-1, 1]) {
        const u = x + 1.69 * d,
          v = 1.484 * k;
        const b = 11.2 + 1.14 * rand();
        box(wall, u, b - 3.1, v, 0.821, 6.2, 0.863);
        box(ledge, u, b - 0.17, v, 0.97, 0.329, 0.945);
        roof(u, v, b, 1.831, 0.687);
      }
      for (let j = 0; j < 3; j++) {
        const t = 0.311 + j / 6;
        f.beam(
          moss,
          at(x + 2 * d, 9 - t * 5, -1.1),
          at(x + d * (1.623 + t * 2.44), 8 - t * 7.329, -1.189),
          0.4,
          0.551,
        );
      }
    }
  }
  function plant(f, radius) {
    viaduct(f, radius);
    const rand = random(74823);
    const foliage = new T.MeshBasicMaterial({
      vertexColors: true,
      map: boughs(),
      alphaTest: 0.377,
      side: T.DoubleSide,
      alphaToCoverage: !Art.software,
    });
    foliage.name = "Spruce fringe";
    foliage.userData.sharedMap = true;
    const needles = { material: foliage, cell: 0, cols: 4 };
    for (let row = 0; row < 2; row++) {
      const n = row ? 78 : 54;
      for (let i = 0; i < n; i++) {
        const angle = ((i + rand() * 0.789) * tau) / n + 0.451 * row;
        const r = radius + 1.884 + 7.3 * row + rand() * 5.892;
        const ridge = 0.45 + 0.19 * sin(7 * angle + 0.41) + 0.213 * sin(4 * angle) + 0.072 * cos(21 * angle);
        const ridgeView = Math.max(0, Math.cos(angle + 1.896));
        const h = (6.22 + rand() * 6.74 + ridge * 7.37) * (row ? 1.18 : 0.827) * (1 - 0.387 * ridgeView ** 9);
        const x = sin(angle) * r,
          z = cos(angle) * r;
        fir(f, needles, rand, x, -2.65, z, h, row);
      }
    }
  }

  // The outer row of spruce sits beyond the ravine. Two drifting veils,
  // one behind each tree line, let the arch, buttresses and high bridge
  // cross the mist in depth. Neither veil enters the fighting ground.
  const overcast = [0x060e1b, 0x1f3746, 0x779594, 0x99afbb, 0x0f1d28, 0x516875, 0x0a1c24, 0x61818a, 0x273c43];
  function mist(sky, radius) {
    const positions = [],
      indices = [];
    const sides = 72;
    // Furthest first. Both skins share a batch and test against the
    // completed opaque depth. Foreground weather is drawn afterwards.
    for (const r of [radius + 13.295, radius + 2.375]) {
      const start = positions.length / 3;
      for (let i = 0; i < sides; i++) {
        const x = sin((tau * i) / sides) * r,
          z = cos((tau * i) / sides) * r;
        positions.push(x, -4.472, z, x, 17.632, z);
        const a = start + i * 2,
          b = start + ((i + 1) % sides) * 2;
        indices.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    const { grain, clock, sun } = sky.userData.air;
    const fog = new T.Mesh(
      geo,
      new T.ShaderMaterial({
        uniforms: { grain, clock, sun },
        transparent: true,
        depthWrite: false,
        vertexShader: `
        varying vec3 place;
        void main(){
          place=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }
      `,
        fragmentShader: `
        uniform sampler2D grain;
        uniform float clock;
        uniform vec3 sun;
        varying vec3 place;
        void main(){
          vec2 wind=vec2(-.19,.071)*clock;
          vec2 uv=(place.xz+wind)*.00083+vec2(.431,.926);
          vec2 shape=texture2D(grain,uv).rg;
          vec2 fold=place.y*vec2(.0032,.0017);
          vec2 edge=texture2D(grain,uv*3.04+fold+.00013*clock).rg;
          float fine=texture2D(grain,uv*6.22+fold*2.84+edge*.0024).r;
          float hill=shape.r*5.63+edge.g*2.16+fine*1.39;
          float glow=clamp(dot(normalize(place.xz),normalize(sun.xz)),0.,1.);
          float back=smoothstep(26.,30.,length(place.xz));
          float belt=place.y-(1.95*back+hill*.57);
          float mass=exp2(-abs(belt)*(.381-.109*back));
          float frost=smoothstep(.23,.917,shape.g*.34+edge.r*.49+fine*.17);
          vec3 tone=mix(vec3(.078,.126,.15),vec3(.192,.326,.331),glow*glow*glow);
          float air=smoothstep(8.,19.,distance(cameraPosition,place));
          float opacity=mass*(.098+.136*back+.244*frost)*air;
          opacity*=smoothstep(-4.17,-1.8,place.y)*(1.-smoothstep(12.,17.2,place.y));
          gl_FragColor=vec4(tone,opacity);
          #include <colorspace_fragment>
        }
      `,
      }),
    );
    fog.name = "Mist beyond the hospice";
    fog.renderOrder = -9;
    return fog;
  }
  return { plant, mist, overcast };
})();
