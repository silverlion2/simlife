"use strict";
// Small rooms behind South Quay's existing glass. A second layer, hung
// just inside the frame, moves less than the back wall as the visitor
// walks past. The original mullions and balconies stay in front of both.
Art.windowlight = (() => {
  const { T } = Art;
  const lamps = Art.lit(0).material;
  const mark = 173;
  const pane = (paint) => ({ ...paint, polish: mark });
  const clock = { value: new T.Vector3(0, 0.62, 0) };
  const still = { value: new T.Vector3(0, 0.62, 0) };
  const book = { value: null };
  const step = (view) => {
    const calm = view.feedback === 0 || view.feedback === false || view.frozen;
    clock.value.set(
      calm ? 0 : view.t || 0,
      view.mood === 1 ? 0.16 : view.mood === 2 ? 1 : 0.72,
      calm ? 0 : view.feedback === 1 ? 0.38 : 1,
    );
  };

  // The ground-floor workroom is tied to the deed. Upstairs, even two
  // identical neighbours get different shelves, curtains and candlelight.
  const trades = { 4: 0, 5: 0, 6: 7, 8: 6, 9: 1, 11: 4, 12: 5, 13: 3, 14: 4, 15: 7 };
  const domestic = [1, 6, 0, 4, 5, 7];
  function room(t, x, y, front, seed) {
    const floor = y > 1.58;
    if (front && t.k === 1) {
      if (!floor && t.permit) return t.permit === 1 ? 2 : 3;
      // Reserve different scenes for the paired windows of every storey.
      if (floor) return domestic[((t.at || 0) + Math.floor(y) + (x > 0 ? 3 : 0)) % 6];
    }
    if (trades[t.k] !== undefined && (!floor || t.k === 4)) return trades[t.k];
    return domestic[seed % 6];
  }
  function furnish(f, t) {
    const b = f.parts.get(lamps);
    if (!b?.polish) return;
    // Mark only complete rectangular lights. Tracery, corner facets, tiny
    // dormers, the lamps outside and empty houses retain their own finish.
    const { p, n, polish } = b;
    const vacant = t.k === 1 && !t.h;
    // Prosperity changes at the same four milestones that re-bake a lot.
    const grade = t.k === 1 ? FrostBorough.grade(t.h || 0) : 2;
    for (let i = 0; i < polish.length; i++) {
      if (polish[i] !== mark) continue;
      const a = i * 3;
      const w = Math.round(100 * Math.hypot(p[a + 3] - p[a], p[a + 5] - p[a + 2]));
      const h = Math.round(100 * (p[a + 7] - p[a + 1]));
      let code = 0;
      if (!vacant && w >= 26 && w <= 128 && h >= 31 && h <= 235) {
        const x = Math.round(10 * p[a]), z = Math.round(10 * p[a + 2]);
        const seed = ((t.at || 0) * 241 + x * 17 + z * 41 + Math.round(21 * p[a + 1])) & 255;
        const scene = room(t, (p[a] + p[a + 3]) / 2, p[a + 1], n[a + 2] > 0.82, seed);
        const hem = scene === 2 || scene === 3 ? 4 : (seed * 5 + (t.c || 0) + scene * 3) & 7;
        // Sparse stream carried by Art.parcels.append across local turns.
        // Four bytes for two layers, grade + phase, width and height in cm.
        code = (1 + scene) | (hem << 4) | ((seed & 63) << 8) | (grade << 14) | (w << 16) | (h << 24);
      }
      for (let j = 0; j < 4; j++) polish[i + j] = code;
      i += 3;
    }
  }

  const vertex = `
    attribute vec4 lodging;
    varying vec4 flatRoom;
    varying vec3 streetEye;
  `;
  const bearing = `
    flatRoom=lodging;
    streetEye=vec3(0.,0.,1.);
    if(lodging.x>.5) {
      vec3 wall=normalize(normalMatrix*normal);
      vec3 skyward=normalize(modelViewMatrix[1].xyz);
      vec3 ray=isOrthographic?vec3(0.,0.,1.):-(modelViewMatrix*vec4(position,1.)).xyz;
      streetEye=vec3(dot(cross(skyward,wall),ray),dot(skyward,ray),dot(wall,ray));
    }
  `;
  const fragment = `
    varying vec4 flatRoom;
    varying vec3 streetEye;
    uniform sampler2D roomBook;
    uniform vec3 roomClock;
    vec2 roomUV(float key, vec2 p) {
      vec2 page=vec2(mod(key,4.),3.-floor(key*.25));
      return .25*(page+clamp(p,vec2(.039),vec2(.961)));
    }
    vec3 windowView(vec3 warm, vec2 point) {
      // A distant row reads as specks of light. Keep the original glow
      // underneath, avoiding both atlas bleed and detail at subpixel size.
      vec2 footprint=fwidth(point);
      float scale=max(footprint.x,footprint.y);
      if(flatRoom.x<.5||scale>=.158) return warm;
      float signX=mod(floor(flatRoom.y+.5),2.)<.5?1.:-1.;
      float key=floor(flatRoom.x+.5);
      float pattern=floor(key*.0625);
      float id=mod(key,16.)-1.;
      vec2 uv=vec2(.5+(point.x-.5)*signX,point.y);
      vec3 look=normalize(streetEye);
      vec2 slope=look.xy*vec2(signX,1.)/max(.36,abs(look.z));
      // Left/right jambs clip the room naturally. In a high, orthographic
      // construction view limit the apparent vertical travel of the wall.
      vec2 drift=clamp(slope*(isOrthographic?7.5:11.0)/flatRoom.zw,-.149,.149);
      // Two work benches stand closer to the window, behind the sill.
      if(id==2.||id==3.) drift.x*=.42;
      vec2 back=(uv-.5)*.687+.5-drift;
      vec2 front=(uv-.5)*.834+.5-.186*drift;
      vec3 pigments=texture2D(roomBook,roomUV(id,back)).rgb;
      vec4 drape=texture2D(roomBook,roomUV(pattern+8.,front));
      vec3 colors=mix(pigments*pigments,drape.rgb*drape.rgb,drape.a);
      float night=roomClock.y;
      float phase=floor(flatRoom.y+.5);
      float grade=floor(phase/64.);
      float seed=mod(phase,64.)*.274;
      float ember=sin(2.61*roomClock.x+seed)+.43*sin(4.12*roomClock.x+seed*3.7);
      float energy=.94+.084*sin(seed)+night*.102;
      energy+=.041*ember*roomClock.z*night;
      energy*=.72+.154*grade;
      float reveal=smoothstep(.018,.193,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
      colors*=energy*(.65+.53*reveal);
      // Reflected sky sits on the glazing, in front of both layers.
      float band=smoothstep(.32,.92,uv.y-.22*slope.y-.095*uv.x);
      float edgeLight=(1.-abs(look.z))*(1.-abs(look.z));
      colors+=vec3(.079,.112,.167)*(.16+.86*(1.-night))*(band+.72*edgeLight);
      float detail=1.-smoothstep(.027,.158,scale);
      return mix(warm,colors,.82*detail);
    }
  `;

  function finish(group, isolated) {
    for (const o of group.children) {
      const geom = o.geometry;
      const marks = geom?.userData.polish;
      // Only Art.patina's local glass has this attribute. Shared luminous
      // materials and the texture itself never belong to a disposable lot.
      if (!marks || !geom.attributes.pane) continue;
      const bytes = new Uint8Array(geom.attributes.position.count * 4);
      let count = 0;
      for (let i = 0; i < marks.length; i++) {
        const key = marks[i];
        if (!key) continue;
        for (let j = 0; j < 4; j++) bytes[4 * i + j] = key >>> (8 * j);
        count++;
      }
      delete geom.userData.polish;
      if (!count) continue;
      geom.setAttribute("lodging", new T.BufferAttribute(bytes, 4));
      const m = o.material;
      const glaze = m.onBeforeCompile;
      m.onBeforeCompile = function (shader, renderer) {
        glaze.call(this, shader, renderer);
        book.value ??= paint();
        shader.uniforms.roomBook = book;
        shader.uniforms.roomClock = isolated ? still : clock;
        shader.vertexShader = vertex + shader.vertexShader.replace(
          "#include <begin_vertex>", "#include <begin_vertex>\n" + bearing,
        );
        shader.fragmentShader = fragment + shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          "if(diffuseColor.a>.98) outgoingLight=windowView(outgoingLight,lead);\n#include <opaque_fragment>",
        );
      };
    }
  }

  // One lazy 4 x 4 atlas shared by the whole street, the dressmaker's
  // turntable and all construction previews. The first two rows are rooms;
  // the last two are cutouts. A generous perimeter accommodates parallax.
  function paint() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1024;
    const c = canvas.getContext("2d");
    const { PI, sin, cos } = Math;
    const ink = "#3e2730", shadow = "#63332b", pale = "#ffe39a", gold = "#e49a43";
    const fill = (colour, x, y, w, h) => {
      c.fillStyle = colour;
      c.fillRect(x, y, w, h);
    };
    function wash(a, b, x, y, w, h, across = false) {
      const hue = c.createLinearGradient(x, y, across ? x + w : x, across ? y : y + h);
      hue.addColorStop(0, a);
      hue.addColorStop(1, b);
      fill(hue, x, y, w, h);
    }
    function halo(x, y, r, hue) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, hue);
      g.addColorStop(1, "#ffc35c00");
      fill(g, x - r, y - r, 2 * r, 2 * r);
    }
    function path(d, colour, outline = "", w = 1) {
      const p = new Path2D(d);
      if (colour) {
        c.fillStyle = colour;
        c.fill(p);
      }
      if (outline) {
        c.lineWidth = w;
        c.strokeStyle = outline;
        c.stroke(p);
      }
    }
    function line(colour, w, ...points) {
      c.beginPath();
      c.moveTo(points[0], points[1]);
      for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
      c.lineWidth = w;
      c.strokeStyle = colour;
      c.stroke();
    }
    function oval(colour, x, y, rx, ry = rx, angle = 0) {
      c.fillStyle = colour;
      c.beginPath();
      c.ellipse(x, y, rx, ry, angle, 0, PI * 2);
      c.fill();
    }
    function at(x, y, k, a, draw) {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.scale(k, k);
      draw();
      c.restore();
    }
    function shelf(y, x = 0, w = 256) {
      fill("#521e1644", x, y + 5, w, 15);
      wash("#935434", ink, x, y, w, 10);
      fill("#f8bd67", x, y, w, 2);
      fill(ink, x, y + 7, w, 4);
      for (let u = x + 18; u < x + w; u += 34) oval("#421e25", u, y + 4, 1.4);
    }
    function candle(x, y, k) {
      at(x, y, k, 0, () => {
        oval(ink, 0, -2, 18, 4);
        fill(shadow, -3, -18, 6, 18);
        oval("#bc6d31", 0, -16, 13, 5);
        oval(pale, 0, -19, 14, 1.7);
        wash("#ffd879", "#a24a26", -6, -46, 12, 26, true);
        fill(pale, -6, -44, 3, 17);
        line(ink, 2, 0, -44, -1, -51);
        halo(0, -50, 42, "#ffca42dc");
        path("M0 -48 Q-8 -50 1 -68 Q2 -61 5 -57 Q8 -51 0 -48Z", "#fffed3");
      });
    }
    function vessel(x, y, w, h, colour, handles = false) {
      oval("#50202f89", x + 4, y - 2, w * 0.74, 4);
      c.save();
      c.translate(x, y);
      c.scale(w / 48, h / 58);
      if (handles) path("M-14 -45 C-42 -58 -35 -21 -17 -23 M14 -45 C42 -58 35 -21 17 -23", "", shadow, 4);
      path("M-12 -56H12 C8 -39 22 -44 23 -29 C24 -16 15 -9 14 -2 Q0 3 -14 -2 C-15 -9 -24 -16 -23 -29 C-22 -44 -8 -39 -12 -56", colour, ink, 1.8);
      path("M4 -50C9 -40 20 -39 19 -26Q18 -11 2 -5L14 -2C21 -16 36 -29 13 -45L12 -56Z", "#42193480");
      oval("#ffebbbbc", -13, -29, 3.8, 8.7, 0.24);
      oval(pale, 0, -56, 15, 3.1);
      oval(ink, 0, -56, 12, 2.1);
      path("M-19 -35Q0 -30 19 -35", "", gold, 3);
      path("M-14 -8Q0 -5 14 -8", "", pale, 1.8);
      c.restore();
    }
    function sprig(x, y, size, turn, colour, flower) {
      at(x, y, size, turn, () => {
        line("#44452b", 2.6, 0, 0, 0, -16, 1, -37, -4, -59);
        for (const d of [-1, 1])
          for (let j = 0; j < 3; j++) {
            const a = d * (0.71 + 0.19 * j);
            oval(colour, d * (8 - j), -14 - j * 12, 4.66, 12.3 - j, a);
            line("#d9b33d8a", 1.5, 0, -6 - j * 12, d * 13, -19 - j * 12);
          }
        if (flower) {
          for (let j = 0; j < 6; j++) {
            const a = j * PI / 3;
            oval(flower, -4 + cos(a) * 5.9, -57 + sin(a) * 5.9, 4.9, 4.6);
          }
          oval("#ffc84e", -4, -57, 4.3);
        }
      });
    }
    function hearth() {
      // The upper arch and coals stay visible above the loaves.
      path("M28 180V117A88 85 0 0 1 204 117V180Z", "#9d4f32");
      for (let i = 1; i < 13; i++) {
        const a = i * PI / 13;
        line(shadow, 2, 116 + 67 * cos(a), 117 - 67 * sin(a), 116 + 87 * cos(a), 117 - 84 * sin(a));
      }
      path("M44 180V116A72 66 0 0 1 188 116V180Z", ink, "#ffd38c", 2.4);
      halo(114, 153, 80, "#ff8b16");
      line(shadow, 11, 62, 171, 152, 166, 128, 149, 77, 168);
      path("M67 168Q76 148 65 139Q90 136 89 104Q110 134 106 143Q133 118 128 87Q165 140 150 165Z", "#f66e1c");
      path("M85 163Q94 150 85 126Q112 143 115 152L134 124Q147 143 135 163Z", pale);
      shelf(179);
      vessel(193, 180, 49, 48, "#7b6050", true);
      for (let i = 0; i < 3; i++) {
        const x = 63 + i * 47;
        oval(shadow, x, 178, 29, 8);
        oval("#e48839", x, 169, 26, 15);
        for (const k of [-10, 0, 10]) line("#ffe9ad", 3.4, x + k - 5, 158, x + k + 1, 166);
      }
    }
    function library() {
      for (const y of [96, 178]) {
        shelf(y);
        let x = y === 96 ? 24 : 103;
        for (let i = 0; i < 9; i++) {
          const w = 11 + ((i * 5 + y) % 8);
          const h = 32 + ((i * 17 + y) % 24);
          at(x, y, 1, i === 8 ? 0.36 : 0, () => {
            fill(["#753d2e", "#335556", "#6d2431", "#a55727"][i % 4], 0, -h, w, h);
            fill(ink, w - 2, -h, 3, h);
            for (const a of [h - 4, h - 12, 6]) fill(gold, 1, -a, w - 4, 2);
            if (i % 3) fill("#eac58b", 3, -25, w - 8, 8);
          });
          x += w;
        }
      }
      fill("#9a4d27", 30, 166, 64, 12);
      fill(pale, 31, 168, 54, 7);
      candle(73, 163, 1.04);
      vessel(205, 96, 35, 46, "#33888a");
    }
    function workshop() {
      shelf(51);
      for (let j = 0; j < 5; j++)
        at(48 + j * 38, 54, 1, (j % 3 - 1) * 0.12, () => {
          oval(ink, 0, 0, 5);
          oval(gold, -1, -1, 2);
          if (j % 2) {
            line(shadow, 7, 0, 3, 0, 51);
            line(gold, 1.3, -2, 3, -2, 47);
            path("M-19 38L-11 35H10L19 41V55L10 51H-9L-19 54Z", "#3a3740");
            fill("#948275", -17, 38, 26, 3);
          } else {
            for (const d of [-1, 1])
              line("#4c3440", 4, -d * 9, -1, d * 6, 42, d * 12, 51, d * 6, 62);
            oval("#eee087", 0, 27, 2.4);
          }
        });
      shelf(187);
      path("M34 124H143L150 132H180Q153 153 136 148L114 156Q104 168 139 177V186H42V178Q85 159 61 147L33 141Z", "#39343c");
      fill("#eec295", 37, 126, 100, 4);
      path("M45 133H127L109 143H67Z", "#675864");
      fill("#ff6925", 66, 119, 97, 7);
      halo(125, 118, 43, "#ffa433c8");
      line(pale, 2, 90, 119, 143, 119);
      candle(199, 185, 0.85);
    }
    function countingHouse() {
      shelf(179);
      line(shadow, 7, 128, 175, 128, 46);
      line(pale, 2, 126, 169, 126, 51);
      line(ink, 8, 76, 93, 180, 72);
      line(gold, 2.8, 76, 91, 180, 70);
      oval(shadow, 128, 82, 11);
      oval(pale, 128, 82, 6);
      for (const [x, y] of [[83, 94], [173, 74]]) {
        line(ink, 3, x - 22, y + 55, x, y, x + 22, y + 55);
        path(`M${x - 24} ${y + 54}q24 30 48 0z`, "#9b4e21", ink, 2);
        fill(pale, x - 23, y + 54, 46, 2);
      }
      oval(ink, 128, 175, 31, 5);
      for (let i = 0; i < 3; i++) {
        const x = 144 + i * 21;
        for (let j = 0; j < 5 + i; j++) {
          oval("#a85d24", x, 176 - 4 * j, 10, 4);
          oval(pale, x, 175 - 4 * j, 10, 2.4);
        }
      }
    }
    function tailor() {
      // A russet dress on a beech stand and folded winter wool.
      shelf(188);
      fill(ink, 150, 31, 6, 157);
      path("M143 36H163V48L198 63L209 112L188 119L175 82L171 106L198 179H107L134 106L129 82L119 118L97 110L109 62L143 48Z", "#922f2e", shadow, 2);
      path("M135 54Q151 78 169 54L153 98Z", "#fff1b7");
      line(gold, 7, 130, 105, 172, 105);
      for (let i = 0; i < 4; i++) oval(gold, 153, 74 + 8 * i, 2.2);
      for (const y of [170, 176]) line(gold, 1.8, 118, y, 190, y);
      for (let i = 0; i < 4; i++) {
        const x = 23 + (i % 2) * 11, y = 174 - 14 * i;
        fill(["#366a67", "#624458", "#b34732", "#e29d44"][i], x, y, 64, 14);
        fill("#edc281", x, y, 62, 2);
        fill(ink, x, y + 12, 64, 2);
        fill("#71351999", x + 10, y, 4, 14);
      }
    }
    function crockery() {
      shelf(93);
      shelf(178);
      const hues = ["#367877", "#af4928", "#ed9750", "#fff4bf", "#5b4670"];
      for (let i = 0; i < 5; i++) {
        vessel(27 + i * 49, 94, 33, 38 + (i * 9 % 20), hues[i], i % 2);
        vessel(32 + i * 48, 178, 43, i % 2 ? 61 : 36, hues[4 - i], !(i % 2));
      }
    }
    function apothecary() {
      shelf(179);
      for (let i = 0; i < 4; i++) {
        const x = 33 + i * 47;
        line(ink, 1.6, x, 20, x, 54);
        for (const d of [-1, 0, 1])
          sprig(x, 52, 0.46 + (i + 1) * 0.043, PI + d * 0.39, "#50552f", i % 2 ? "#882427" : "#e59125");
      }
      candle(86, 178, 0.866);
      vessel(41, 180, 42, 41, "#723d5f");
      vessel(127, 179, 28, 31, "#bea85a");
      for (const d of [-1, 0, 1]) sprig(178, 149, 0.84, d * 0.63, "#3e5c45", d ? pale : "#a13624");
      vessel(178, 179, 51, 42, "#338382", true);
    }
    function navigator() {
      path("M33 32L208 37L204 131L26 128Z", "#ecc178", shadow, 3);
      path("M49 40L132 42L99 57L107 63L84 73L67 90L30 98Z M160 131L182 111L153 100L185 81L208 70L202 132Z", "#9c804b", "#674335", 2);
      path("M66 100Q135 69 169 69", "", "#bc492b", 3);
      for (let j = 0; j < 8; j++) {
        const a = j * PI / 4;
        line(shadow, 1.45, 171, 59, 171 + 16 * sin(a), 59 + 16 * cos(a));
      }
      shelf(184);
      path("M65 150Q89 161 192 148L171 179H94Z", "#583937");
      for (let j = 0; j < 2; j++) {
        const x = 97 + j * 59;
        line(ink, 3, x, 154, x, 81 + 14 * j);
        path(`M${x + 4} ${83 + j * 14}l44 49l-45 7z`, j ? "#a23d26" : "#f4deb0", shadow, 1.8);
      }
      line("#f4c486", 3, 83, 158, 183, 158);
      candle(46, 182, 0.78);
    }
    function cloth(k) {
      const hue = ["#9e3629", "#255454", "#815040", "#6f3442", "#345376", "#95612b", "#525634", "#6e3735"][k];
      if (k < 5) {
        for (const x of [0, 256]) {
          c.save();
          c.translate(x, 0);
          c.scale((x ? -1 : 1) * (k === 4 ? 0.58 : 1), 1);
          path("M0 0H117C95 46 69 81 45 118L70 225L0 230Z", hue, "#2d1f2cbd", 3);
          for (let i = 0; i < 4; i++) {
            const t = 7 + i * 10;
            path(`M${t + i * 16} 0Q${t + i * 8} 60 ${t} 118L${t + i * 8} 223`, "", "#25162875", 6);
            path(`M${t + i * 16 + 5} 0Q${t + i * 8 + 5} 60 ${t + 4} 118L${t + i * 8 + 4} 223`, "", "#ffe69749", 2);
          }
          line("#efb155", 3.6, 19, 115, 45, 120, 57, 149);
          oval(gold, 57, 151, 3, 6);
          c.restore();
        }
      } else {
        path("M0 0H256V44Q223 54 190 37Q128 57 66 37Q32 54 0 44Z", hue, "#c68c4c", 2);
        for (let j = 0; j < 15; j++) fill("#42203478", 6 + j * 17, 0, 5, 39);
      }
      if (k === 0 || k === 2 || k === 7) candle(k === 2 ? 181 : 77, 213, 0.93);
      if (k === 1 || k === 3 || k === 5) {
        const x = k === 3 ? 80 : 182;
        for (const d of [-1, 0, 1])
          sprig(x, 189, 0.67, d * 0.67, "#304336", d === 0 ? "#ffd67c" : "");
        vessel(x, 213, 44, 30, "#80412e");
      }
      if (k === 6 || k === 5) {
        for (let j = 0; j < 3; j++) vessel(26 + j * 29, 213, 27, j % 2 ? 42 : 29, j === 0 ? "#23413d" : hue);
      }
      wash("#40222bb0", "#4d293400", 0, 0, 256, 76);
      wash("#56293100", "#241d26c8", 0, 190, 256, 66);
      fill("#6d3425", 0, 213, 256, 43);
      fill("#ffc272", 0, 213, 256, 3);
    }
    const rooms = [hearth, library, workshop, countingHouse, tailor, crockery, apothecary, navigator];
    for (let i = 0; i < 16; i++) {
      c.save();
      c.translate((i % 4) * 256, Math.floor(i / 4) * 256);
      c.beginPath();
      c.rect(0, 0, 256, 256);
      c.clip();
      c.lineCap = c.lineJoin = "round";
      if (i < 8) {
        wash("#9e5535", "#ed9b4d", 0, 0, 256, 256);
        halo(112, 113, 132, "#fff5bc");
        for (let j = 0; j < 8; j++) fill("#733b311a", 0, 32 * j, 256, 2);
        for (const x of [22, 211]) fill("#421e25", x, 0, 23, 256);
        shelf(26);
        wash("#65312a", "#361d2b", 0, 184, 256, 72);
        rooms[i]();
        wash("#44212b00", "#281c2acf", 0, 160, 256, 96);
      } else cloth(i - 8);
      c.restore();
    }
    return new T.CanvasTexture(canvas);
  }

  return { pane, furnish, finish, step };
})();
