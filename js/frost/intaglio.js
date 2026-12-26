"use strict";
// A recessed floor mosaic. Channels hold the joint, metal and enamel
// masks, all in centimetres on the same tangent plane as the paving.
Art.intaglio = (() => {
  const { T, tau, random } = Art;
  const rim = 312;
  const channel = "#f61700",
    bronze = "#28c000",
    copper = "#377800",
    light = "#1ddb14",
    glass = "#1052fc";
  function stamp(zone) {
    const panel = document.createElement("canvas");
    panel.width = panel.height = 1024;
    const c = panel.getContext("2d");
    c.fillStyle = "black";
    c.fillRect(0, 0, 1024, 1024);
    c.translate(512, 512);
    c.scale(512 / rim, 512 / rim);
    c.lineJoin = c.lineCap = "round";
    const rng = random(1713 + zone);
    const stroke = (path, paint, w) => {
      c.strokeStyle = paint;
      c.lineWidth = w;
      c.stroke(path);
    };
    function seam(path, width = 1.6, paint = bronze) {
      stroke(path, "#710000", width + 2.22);
      stroke(path, channel, width + 1.19);
      stroke(path, paint, width);
    }
    function cut(path, paint = bronze, width = 1.1) {
      stroke(path, channel, width + 1.61);
      c.fillStyle = paint;
      c.fill(path);
      stroke(path, light, width);
    }
    function ring(r) {
      const p = new Path2D();
      p.arc(0, 0, r, 0, tau);
      return p;
    }
    function repeat(n, draw) {
      c.save();
      for (let i = 0; i < n; i++) {
        draw(i);
        c.rotate(tau / n);
      }
      c.restore();
    }
    // Stagger joints between courses. Vary the depth of chipped edges.
    let inner = 0;
    for (const [r, count] of [
      [55, 0],
      [107, 9],
      [163, 14],
      [223, 19],
      [267, 26],
      [306, 35],
    ]) {
      const path = ring(r);
      c.save();
      c.rotate(rng() * tau);
      if (count)
        repeat(count, () => {
          const start = rng() * 6 - 3;
          const joint = new Path2D();
          joint.moveTo(start, inner);
          joint.lineTo(start * 0.6 + rng(), inner + 7);
          joint.lineTo(start * 0.65, r - 4);
          joint.lineTo(start, r);
          stroke(joint, "#590000", 2.11);
          stroke(joint, "#b40000", 1.17);
          c.save();
          c.translate(start, inner + rng() * 8);
          c.rotate(rng() * 0.54 - 0.27);
          c.fillStyle = "#900000";
          c.fill(new Path2D("M-1 0l5 1 -2 1 -1 8z"));
          c.restore();
        });
      c.restore();
      stroke(path, "#620000", 2.11);
      stroke(path, "#c20000", 1.17);
      inner = r;
    }
    // The scale remains at the rim, outside the standing silhouettes.
    seam(ring(296), 1.77);
    seam(ring(272), 0.87, copper);
    seam(ring(260), 1.08);
    repeat(48, (i) => {
      const main = i % 6 === 0;
      if (main) {
        cut(new Path2D("M0 243L9 279 0 298 -9 279Z"), copper);
        cut(new Path2D("M0 263L4 279 0 288 -4 279Z"), glass);
      } else {
        const h = i % 3 ? 286 : 281;
        seam(new Path2D("M0 " + h + "L0 295"), 1.73, i % 3 ? copper : bronze);
        if (i % 3 === 0) cut(new Path2D("M0 258l3 8 -3 7 -3 -7z"), copper);
      }
    });
    if (zone === 0) {
      // Crown tines, cheek grooves and the split nose of a forest hart.
      for (const s of [-1, 1]) {
        c.save();
        c.scale(s, 1);
        cut(
          new Path2D(
            "M23 -37Q39 -71 88 -89Q112 -102 113 -144L126 -187Q122 -135 119 -109" +
              "Q160 -134 167 -179Q173 -143 156 -124Q175 -131 199 -152" +
              "Q186 -115 124 -102Q84 -73 62 -67Q111 -70 142 -83" +
              "Q183 -103 210 -121Q201 -99 159 -78Q204 -84 231 -97" +
              "Q204 -69 142 -65Q115 -60 82 -59Q48 -56 36 -19Z",
          ),
          copper,
        );
        cut(new Path2D("M54 -69Q84 -115 69 -149L72 -206Q77 -138 96 -133Q107 -120 83 -89Z"), copper);
        seam(new Path2D("M35 -41Q52 -70 93 -81M91 -79Q160 -75 198 -103"), 1.82, bronze);
        cut(new Path2D("M41 -6Q78 -42 120 -43Q82 -6 59 -6L44 4 72 -3 52 14Z"), copper);
        seam(new Path2D("M0 -44L31 -17 46 26 25 56 12 125 0 134"), 3.8);
        seam(new Path2D("M40 42Q66 62 46 89L42 118 0 189"), 2.4, copper);
        seam(new Path2D("M15 136L2 159M22 132L54 100M23 70L17 82"), 1.5);
        cut(new Path2D("M11 15L45 4 29 24 16 23Z"), glass);
        cut(new Path2D("M1 106L12 100 7 114 1 117Z"), copper);
        c.restore();
      }
      cut(new Path2D("M0 -65L7 -36 0 -12 -7 -36Z"), glass);
      seam(new Path2D("M0 -3L0 65"), 1.11, copper);
    } else if (zone === 1) {
      // Twelve cooling vents, with alternating keys on a riveted hub.
      repeat(12, (i) => {
        cut(new Path2D("M-12 148L-17 214 0 240 17 214 12 148Z"), copper);
        cut(new Path2D("M-4 166L-8 208 0 217 8 208 4 166Z"), i % 2 ? bronze : glass);
        cut(new Path2D("M0 122L-6 133 0 144 6 133Z"), glass);
        seam(new Path2D("M21 104L39 142 56 196"), 1.72);
        cut(new Path2D("M0 36L-3 94 0 104 5 93Z"), copper);
      });
      for (const r of [31, 101, 114, 155, 224]) seam(ring(r), r === 114 ? 3 : 1.3);
      cut(ring(17), copper);
      cut(ring(6), glass);
    } else {
      // A cut crystal set in six split vanes.
      repeat(6, () => {
        cut(new Path2D("M0 29L-10 116 0 252 10 116Z"), copper);
        cut(new Path2D("M0 54L-3 122 0 213 3 122Z"), glass);
        for (const s of [1, -1]) {
          c.save();
          c.scale(s, 1);
          for (const r of [98, 147]) {
            c.save();
            c.translate(0, r);
            cut(new Path2D("M5 0L66 45 22 26 6 17Z"), bronze);
            c.restore();
          }
          seam(new Path2D("M0 22L47 80 13 64M41 94L12 76"), 1.68, copper);
          c.restore();
        }
        c.save();
        c.rotate(tau / 12);
        cut(new Path2D("M0 86L-8 111 0 140 8 111Z"), glass);
        c.restore();
      });
      cut(ring(21), copper);
      cut(ring(11), glass);
    }
    const map = new T.CanvasTexture(panel);
    map.userData.zone = zone;
    map.anisotropy = Art.software ? 1 : 4;
    return map;
  }
  function shaderSource(shader, mask) {
    shader.uniforms.sealMap = { value: mask };
    shader.fragmentShader =
      "uniform sampler2D sealMap;\n" +
      shader.fragmentShader
        .replace(
          "diffuseColor.rgb*=base",
          `
        vec3 seal = texture2D(sealMap, grid/6.24+.5).rgb;
        vec3 marble = texture2D(map,b+vec2(0.,.5)).rgb;
        float patina=clamp(.58+marble.r*.98+noise*.25, .38, 1.);
        float seam=seal.r;
        float enamel=seal.b*patina;
        float metal=seal.g*patina;
        #if BIOME == 1
          vec3 brass=vec3(.34,.275,.137);
          vec3 dye=vec3(.028,.396,.207);
        #elif BIOME == 2
          vec3 brass=vec3(.364,.202,.086);
          vec3 dye=vec3(.63,.144,.032);
        #else
          vec3 brass=vec3(.258,.338,.414);
          vec3 dye=vec3(.065,.368,.615);
        #endif
        float etch=metal*.58+enamel*.29-seam;
        base*=1.-seam*.714;
        base=mix(base,brass*(.55+marble.r),metal*.72);
        totalEmissiveRadiance+=dye*enamel*.36;
        diffuseColor.rgb*=base`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `
        #include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.424,metal);`,
        )
        .replace(
          "#include <metalnessmap_fragment>",
          `
        #include <metalnessmap_fragment>
        metalnessFactor=mix(metalnessFactor,.626,metal);`,
        )
        .replace("float relief = dot", "float relief = etch*.316 + dot");
    const zone = mask.userData.zone;
    if (zone >= 0 && zone < 3) Art.flagstones.shade(shader, mask, zone);
  }
  return { stamp, shaderSource };
})();
