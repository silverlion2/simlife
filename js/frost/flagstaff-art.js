"use strict";
const FrostFlagstaffArt = (() => {
  const S = FrostFlagstaff;
  const { T, Form, tile, alloy, lit, pi, tau } = Art;
  const { sin, cos, abs } = Math;
  const sides = [-1, 1];
  const iron = alloy(0x30313c),
    steel = alloy(0x647483),
    oak = tile(0, 0x906039),
    dark = tile(0, 0x533927);
  const trims = [
    [0xf9d78c, 0xcb8a38, 0x6e4326],
    [0xe6f3ff, 0x91adc6, 0x455165],
    [0xffc497, 0xca6d46, 0x673228],
  ];
  const swatches = trims.map((row) => row.map(alloy));
  const color = (n) => "#" + n.toString(16).padStart(6, "0");
  const scale = (n, a) => color(new T.Color(n).multiplyScalar(a).getHex());
  // On the eastern kerb between the civic fountain and the quay lantern.
  // The southbound wagon turns west of the plinth even with both built.
  const site = { x: 2.467, z: 4.724, scale: 0.797 };

  // The town lens resolves fittings at a few pixels each. Spend the
  // street budget on plumage and retain the full carvings in the studio.
  const finial = new T.OctahedronGeometry(0.5);
  const pin = new T.CylinderGeometry(0.5, 0.5, 1, 5);
  const boss = new T.CylinderGeometry(0.5, 0.5, 1, 8);
  class Street extends Form {
    rock(c, x, y, z, w, h, d, ...rot) {
      if (Math.max(w, h, d) > 0.167) super.rock(c, x, y, z, w, h, d, ...rot);
      else this.mesh(finial, c, x, y, z, w, h, d, ...rot);
    }
    rod(c, x, y, z, w, h, d, ...rot) {
      if (w > 0.5) super.rod(c, x, y, z, w, h, d, ...rot);
      else this.mesh(w > 0.152 ? boss : pin, c, x, y, z, w, h, d, ...rot);
    }
    turn(c, x, y, z, profile, ratio = 1, n = 14, ...rot) {
      super.turn(c, x, y, z, profile, ratio, profile[0][1] > 0.5 ? n : Math.min(n, 6), ...rot);
    }
    hoop(c, x, y, z, r, t, rx, ry, rz, n = 24) {
      this.mesh(new T.TorusGeometry(r, t, 3, Math.min(n, 11)), c, x, y, z, 1, 1, 1, rx, ry, rz);
    }
    sweep(c, path, n = 7) {
      super.sweep(c, path, Math.min(n, 4));
    }
  }

  // The embroidery and its cut edge use the same hem. Sampling the weave
  // in uncut coordinates keeps the heraldry intact on the two short tails.
  function hem(cut, u) {
    const edge = abs(2 * u - 1);
    if (cut === 0) return 1 - 0.185 * edge;
    if (cut === 1) return 0.767 + 0.233 * edge;
    if (cut === 2) return 0.836 + 0.164 * abs(edge * 2 - 1);
    return 1;
  }
  function insignia(c, crest) {
    // In a 200 x 200 cartouche, origin centred. Bilateral figures have one
    // carved half, mirrored along the same axis as the central shield.
    const shape = (path) => c.fill(new Path2D(path), "evenodd");
    function pair(path) {
      for (const side of sides) {
        c.save();
        c.scale(side, 1);
        shape(path);
        c.restore();
      }
    }
    if (crest === 0) {
      pair(
        "M17 -8 L26 -33 L50 -49 L50 -83 L59 -60 L71 -70 L77 -99 L84 -69 L73 -52 L96 -62 L81 -40 L57 -39 L36 -24 L28 -4 Z"
      );
      pair("M24 -4 L46 -16 L69 -12 L51 1 L29 7 Z");
      shape(
        "M0 -29 L26 -9 L30 7 L15 48 L12 74 L0 82 L-12 74 L-15 48 L-30 7 L-26 -9 Z M-24 10 L-6 17 L-7 27 Z M24 10 L6 17 L7 27 Z M-9 67 L0 75 L9 67 Z"
      );
    } else if (crest === 1) {
      shape(
        "M0 -93 A28 28 0 1 1 0 -37 A28 28 0 1 1 0 -93 M0 -80 A15 15 0 1 1 0 -50 A15 15 0 1 1 0 -80 M-9 -41 L9 -41 L14 70 L0 92 L-14 70 Z"
      );
      pair(
        "M0 -29 L46 -29 L59 -20 L46 -11 L0 -11 Z M0 57 Q35 49 55 22 L34 25 L79 -9 L91 38 L74 29 Q55 63 0 81 Z"
      );
    } else if (crest === 2) {
      shape(
        "M0 -89 L24 -45 L10 -38 L33 -4 L83 -57 L58 33 L-58 33 L-83 -57 L-33 -4 L-10 -38 L-24 -45 Z M0 -23 L-14 4 L0 25 L14 4 Z M-59 45 L59 45 L53 63 L-53 63 Z M-27 72 L0 88 L27 72 Z"
      );
      pair("M86 -88 L96 -75 L84 -61 L73 -76 Z");
    } else if (crest === 3) {
      shape(
        "M-14 -99 Q55 -51 32 -13 Q57 -24 60 -44 Q111 42 20 86 Q46 54 26 19 L10 36 Q10 10 -7 -6 Q-2 16 -27 36 Q-46 60 -19 86 Q-90 64 -70 -20 L-46 2 Q-48 -28 -26 -48 Q-7 -66 -14 -99 Z"
      );
    } else if (crest === 4) {
      for (let i = 0; i < 6; i++) {
        shape(
          "M0 -99 L8 -84 L8 -67 L33 -87 L33 -68 L8 -47 L8 -35 L34 -20 L24 -10 L0 -24 L-24 -10 L-34 -20 L-8 -35 L-8 -47 L-33 -68 L-33 -87 L-8 -67 L-8 -84 Z"
        );
        c.rotate(tau / 6);
      }
      shape("M0 -14 L12 0 L0 14 L-12 0 Z");
    } else {
      shape("M10 -92 L55 -92 L10 -15 L54 -15 L-38 96 L-9 12 L-53 12 Z");
      pair("M44 -35 L97 -56 L77 -24 L55 -22 Z M63 -12 L92 -14 L74 4 L54 3 Z M53 13 L71 14 L29 39 Z");
    }
  }
  // Woven swatches share the editor's exact 25 x 25 cells. The stitch is
  // shaded once at each backing resolution, never as extra 3D geometry.
  const skeins = new Map();
  function stitches(c, dots, pitch) {
    let tiles = skeins.get(pitch);
    if (!tiles) {
      tiles = FrostStitch.colors.map((tint, i) => {
        if (!i) return null;
        const tile = document.createElement("canvas");
        tile.width = tile.height = pitch;
        const p = tile.getContext("2d");
        p.fillStyle = tint;
        p.fillRect(0, 0, pitch, pitch);
        if (pitch < 6) return tile;
        p.scale(pitch / 10, pitch / 10);
        const silk = p.createLinearGradient(0, 0, 10, 10);
        silk.addColorStop(0, "#1d0c176b");
        silk.addColorStop(0.28, "#fff6d646");
        silk.addColorStop(0.56, "#fff6d601");
        silk.addColorStop(1, "#1a101996");
        p.fillStyle = silk;
        p.fillRect(0, 0, 10, 10);
        p.strokeStyle = "#fff8dc63";
        p.lineWidth = 0.74;
        p.beginPath();
        for (let k = -8; k < 9; k += 4) {
          p.moveTo(k, 10);
          p.lineTo(k + 10, 0);
        }
        p.stroke();
        p.fillStyle = "#08061350";
        p.fillRect(0, 9.1, 10, 0.9);
        p.fillRect(9.2, 0, 0.8, 10);
        return tile;
      });
      skeins.set(pitch, tiles);
    }
    const n = FrostStitch.size;
    for (let i = 0; i < dots.length; i++) {
      const tile = tiles[Number(dots[i])];
      if (tile) c.drawImage(tile, (i % n) * pitch, Math.floor(i / n) * pitch);
    }
  }
  function woven(c, f, school, field, thread, mark) {
    // Reserve the bottom medallion for the elemental charge, even if the
    // player has filled every stitch. It clears the deepest swallowtail.
    const edge = mark.edge;
    const tint = [thread, "#91e3af", "#ff9361", "#b4ecff", "#ffe492"][edge];
    const dark = scale(field, 0.074);
    const base = c.createLinearGradient(51, 48, 331, 302);
    base.addColorStop(0, scale(field, 0.139));
    base.addColorStop(0.48, "#14202b");
    base.addColorStop(1, scale(field, 0.082));
    c.fillStyle = base;
    c.fillRect(61, 47, 262, 262);
    c.lineWidth = 4;
    c.strokeStyle = dark;
    c.strokeRect(56, 42, 272, 272);
    c.strokeStyle = thread;
    c.lineWidth = 2.3;
    c.strokeRect(60, 46, 264, 264);
    c.lineWidth = 1.25;
    c.strokeRect(64, 50, 256, 256);
    c.save();
    c.translate(67, 53);
    stitches(c, mark.dots, 10);
    c.restore();

    function diamond(x, y, w, h, ink) {
      c.fillStyle = ink;
      c.beginPath();
      c.moveTo(x, y - h);
      c.lineTo(x + w, y);
      c.lineTo(x, y + h);
      c.lineTo(x - w, y);
      c.fill();
    }
    function motif(path, ink) {
      c.fillStyle = ink;
      c.fill(new Path2D(path), "evenodd");
    }
    for (const side of sides) {
      c.save();
      c.translate(192, 178);
      c.scale(side, 1);
      for (const y of [-132, 132]) {
        diamond(132, y, 13, 13, dark);
        diamond(132, y, 9, 9, thread);
        diamond(132, y, 5, 5, tint);
      }
      // Four emblems on each upright. The ninth is the keystone.
      for (let i = 0; i < 4; i++) {
        c.save();
        c.translate(149, 60 * i - 90);
        if (edge === 1) {
          motif("M0 30 Q-12 14 -3 0 Q5 -15 0 -30 Q10 -15 0 0 Q-8 15 0 30Z", thread);
          motif(
            "M-3 8 Q5 4 9 -10 Q11 7 -3 8 M-1 -9 Q-9 -11 -9 -24 Q-1 -19 -1 -9 M-4 17 Q5 12 9 14 Q5 21 -4 17",
            tint
          );
        } else if (edge === 2) {
          motif("M-3 29 Q-16 -1 -4 -15 L-2 0 Q4 -8 5 -29 Q17 -5 -3 29Z", thread);
          motif("M-4 20 Q4 10 7 -8 Q-2 -1 -4 20", tint);
        } else if (edge === 3) {
          motif("M0 -26 L3 -6 L11 -9 L5 0 L11 9 L3 6 L0 26 L-3 6 L-11 9 L-5 0 L-11 -9 L-3 -6 Z", tint);
          diamond(0, 0, 3, 8, dark);
        } else if (edge === 4) {
          motif("M0 -28 L4 -6 L12 0 L4 6 L0 28 L-4 6 L-12 0 L-4 -6 Z", thread);
          diamond(0, 0, 5, 11, "#ffd063");
          diamond(0, 0, 3, 6, "#ffffda");
        } else {
          diamond(0, 0, 6, 19, thread);
          diamond(0, 0, 3, 10, dark);
        }
        c.restore();
      }
      // Carry the silhouette of a prize into the broad lower hem. A
      // laurel, a flared wing, a fringe of ice and the star arc remain
      // distinct even when the vertical embroidery is seen edge-on.
      if (edge === 1) {
        motif("M35 183 Q78 197 147 149 Q117 189 56 190 Z", thread);
        motif(
          "M53 181 Q36 174 45 148 Q65 159 53 181 M66 181 Q57 159 80 148 Q85 170 66 181 M88 175 Q91 152 117 148 Q111 169 88 175 M60 194 Q79 190 94 206 Q68 210 60 194 M92 186 Q109 181 128 192 Q110 203 92 186 M123 174 Q138 161 153 169 Q141 184 123 174",
          tint
        );
        diamond(138, 194, 5, 8, thread);
      } else if (edge === 2) {
        motif(
          "M36 155 Q75 168 151 142 Q137 166 81 169 L132 164 Q104 186 47 176 Z M45 182 Q76 188 113 180 L97 193 Q60 197 45 182",
          thread
        );
        motif("M48 151 Q81 149 94 140 Q85 156 64 156 Z M57 196 Q74 203 98 198 Q80 219 57 196", tint);
        diamond(133, 187, 7, 15, tint);
      } else if (edge === 3) {
        motif(
          "M39 153 L85 170 L144 147 L126 166 L86 178 L52 169 Z M41 170 L57 176 L59 195 Z M111 176 L121 173 L114 191 Z M132 167 L149 155 L134 185 Z",
          thread
        );
        motif("M65 179 L99 182 L85 209 Z M82 151 L93 159 L83 164 L76 159 Z", tint);
        motif("M81 184 L93 184 L86 201 Z", dark);
      } else if (edge === 4) {
        motif("M35 160 Q83 214 153 143 Q89 227 35 172 Z M38 184 Q68 205 109 197 Q82 216 48 197 Z", thread);
        motif("M87 139 L93 155 L111 160 L93 166 L87 179 L81 166 L64 160 L81 155 Z", tint);
        diamond(87, 160, 4, 8, "#fffde1");
        diamond(141, 188, 7, 14, thread);
      } else {
        motif(
          "M36 167 Q96 163 135 144 L124 158 Q97 173 42 173 Z M47 179 Q92 176 116 168 L109 179 L61 185 Z",
          thread
        );
        motif("M61 193 Q82 185 101 185 L86 196 L73 201 Z", tint);
        diamond(139, 175, 8, 17, tint);
      }
      c.restore();
    }
    diamond(192, 41, 19, 12, thread);
    diamond(192, 41, 10, 7, edge === 4 ? "#fffde1" : dark);
    c.save();
    c.translate(192, 350);
    c.beginPath();
    c.arc(0, 0, 35, 0, tau);
    c.fillStyle = dark;
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = thread;
    c.stroke();
    c.fillStyle = school < 0 ? thread : color(S.schools[school]);
    c.scale(0.282, 0.282);
    insignia(c, school < 0 ? f.crest : school + 3);
    c.restore();
    c.fillStyle = thread;
  }

  function embroider(canvas, f, school, mark) {
    const c = canvas.getContext("2d");
    const [bright, trim] = trims[f.metal];
    const field = school < 0 ? S.colors[f.dye] : S.schools[school];
    const dye = c.createLinearGradient(0, 0, 0, 512);
    dye.addColorStop(0, scale(field, 0.42));
    dye.addColorStop(0.33, scale(field, school < 0 ? 1.01 : 0.73));
    dye.addColorStop(0.82, scale(field, 0.46));
    dye.addColorStop(1, scale(field, 0.19));
    c.fillStyle = dye;
    c.fillRect(0, 0, 384, 512);
    const thread = c.createLinearGradient(0, 0, 384, 415);
    thread.addColorStop(0, color(trim));
    thread.addColorStop(0.26, color(bright));
    thread.addColorStop(0.44, "#fff4cc");
    thread.addColorStop(0.87, color(trim));
    thread.addColorStop(1, color(bright));
    function border(inset, width, tint) {
      c.strokeStyle = tint;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(inset, 11 + inset);
      c.lineTo(384 - inset, 11 + inset);
      for (let j = 24; j >= 0; j--) {
        const x = Math.max(inset, Math.min(384 - inset, j * 16));
        c.lineTo(x, hem(f.cut, x / 384) * 512 - inset);
      }
      c.closePath();
      c.stroke();
    }
    border(12, 24, scale(field, 0.17));
    border(9, 10, thread);
    border(25, 3, thread);
    c.fillStyle = thread;
    for (const x of [17, 367]) {
      for (let y = 39; y < hem(f.cut, x / 384) * 512 - 29; y += 19) {
        c.beginPath();
        c.moveTo(x, y - 5);
        c.lineTo(x + 3, y);
        c.lineTo(x, y + 5);
        c.lineTo(x - 3, y);
        c.fill();
      }
    }
    if (mark?.on) woven(c, f, school, field, thread, mark);
    else {
      c.save();
      c.translate(192, 210);
      for (let i = 0; i < 32; i++) {
        c.rotate(tau / 32);
        c.fill(
          new Path2D(
            i % 4 === 3 ? "M0 -154 L9 -133 L0 -124 L-9 -133 Z" : "M0 -136 L4 -125 L0 -122 L-4 -125 Z"
          )
        );
      }
      c.beginPath();
      c.arc(0, 0, 117, 0, tau);
      c.fillStyle = scale(field, school < 0 ? 0.39 : 0.17);
      c.fill();
      c.strokeStyle = thread;
      c.lineWidth = 3;
      c.stroke();
      c.fillStyle = thread;
      c.shadowColor = "#1a0e18";
      c.shadowOffsetY = 4;
      c.shadowBlur = 3;
      insignia(c, school < 0 ? f.crest : school + 3);
      c.restore();
      c.fillStyle = thread;
      for (const side of sides) {
        c.save();
        c.translate(192, 210);
        c.scale(side, 1);
        c.fill(
          new Path2D(
            "M-13 -154 L-73 -151 L-147 -102 L-146 -158 L-121 -152 L-134 -145 L-134 -124 L-80 -158 Z"
          )
        );
        c.fill(new Path2D("M-145 109 L-133 93 L-125 132 L-42 157 L-118 146 L-136 167 Z"));
        c.restore();
      }
    }
    if (f.cut !== 1) {
      c.fill(
        new Path2D("M192 386 L210 412 L192 449 L174 412 Z M192 400 L202 412 L192 433 L182 412 Z"),
        "evenodd"
      );
    }
    c.fillStyle = "#fff5dd0c";
    for (let v = 0; v < 512; v += 3) c.fillRect(0, v, 384, 1);
    c.fillStyle = "#110c1836";
    for (let u = 0; u < 384; u += 3) c.fillRect(u, 0, 1, 512);
  }
  function embroidery(f, school, mark) {
    const canvas = document.createElement("canvas");
    canvas.width = 384;
    canvas.height = 512;
    embroider(canvas, f, school, mark);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }
  // Site, boat and camp poles all have their own +Z. Convert the one
  // weather vector into that frame; cover belongs only to the wearer.
  function breeze(view, yaw = 0, out = {}) {
    const field = view.rangeGround?.userData?.highlands;
    const air = field?.air || field?.coating;
    if (view.feedback === 0 || view.feedback === false ||
        !Number.isFinite(air?.cross) || !Number.isFinite(air?.down)) return null;
    const speed = Math.hypot(air.cross, air.down);
    const scale = 1 / Math.max(1, speed);
    const c = cos(yaw) * scale, s = sin(yaw) * scale;
    out.x = c * air.cross - s * air.down;
    out.z = s * air.cross + c * air.down;
    out.strength = Math.min(1, speed);
    out.time = Number.isFinite(air.time) ? air.time : view.game?.time ?? 0;
    return out;
  }
  function cloth(f, school, offset, z, street, mark) {
    const columns = street ? 16 : 20,
      rows = street ? 12 : 20,
      width = 0.892,
      height = 1.198;
    const g = new T.BufferGeometry(),
      vertices = [],
      uv = [],
      index = [];
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= columns; i++) {
        const u = i / columns,
          v = (j / rows) * hem(f.cut, u);
        vertices.push((u - 0.5) * width, 2.363 - v * height, 0);
        uv.push(u, 1 - v);
        if (i && j) {
          const k = i + (columns + 1) * j;
          index.push(k - columns - 2, k - 1, k, k - columns - 2, k, k - columns - 1);
        }
      }
    }
    const p = new T.Float32BufferAttribute(vertices, 3).setUsage(T.DynamicDrawUsage);
    g.setAttribute("position", p);
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    const map = embroidery(f, school, mark);
    const material = new T.MeshPhongMaterial({
      map,
      emissiveMap: map,
      emissive: 0xffffff,
      emissiveIntensity: school < 0 ? 0.25 : 0.56,
      side: T.DoubleSide,
      specular: 0x282429,
      shininess: 13,
    });
    const mesh = new T.Mesh(g, material);
    mesh.name = "Hunt cloth";
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.set(0, offset, z + 0.137);
    let last = -Infinity, sample = -Infinity, xWind = 0, zWind = 0;
    // A field standard hangs from a horizontal bar. The first row is
    // sewn down, drag increases towards the cut, and a headwind folds
    // the bottom around the mast instead of pushing it through the wood.
    function stream(time, air) {
      const tick = Math.floor(45 * time + 1e-7);
      // Sample ordinary gusts at most once per cloth frame. Turning a
      // boat or moving the pole to a different lot can change the local
      // course enough to need a new pose even on the same tick.
      if (sample === tick && abs(xWind - air.x) + abs(zWind - air.z) < .022) return;
      sample = tick;
      xWind = air.x;
      zWind = air.z;
      const force = air.strength, phase0 = 3.62 * tick / 45;
      const course = 1.27 - 3.7 * xWind;
      const sideways = .192 * xWind, pressure = .264 * zWind + .018 * force;
      for (let i = 0; i < p.count; i++) {
        const u = uv[2 * i], v = 1 - uv[2 * i + 1];
        const free = v * v;
        const phase = phase0 - 4.89 * v + course * u;
        const billow = .74 * sin(phase) + .26 * sin(1.92 * phase - 4.2 * u);
        const crease = .014 * sin(19.6 * u + .56 * billow) + .007 * sin(32.3 * u + phase);
        const slip = free * (sideways + (.008 + .013 * force) * billow);
        const x = vertices[3 * i] + slip;
        let bow = crease * Math.min(1, 8 * v) + .026 * sin(pi * v) +
          v * (.019 + (.009 + .044 * force) * billow) + free * pressure;
        if (bow < -.022) {
          const room = .031 + .115 * T.MathUtils.smoothstep(abs(x), .092, .446);
          bow = -.022 - room * (1 - Math.exp((bow + .022) / room));
        }
        // Recover the vertical arc length spent on the billow.
        const lift = .54 * (slip * slip + bow * bow) / Math.max(.16, v * height);
        p.setXYZ(i, x, vertices[3 * i + 1] + lift, bow);
      }
      p.needsUpdate = true;
      g.computeVertexNormals();
    }
    // The top seam is sewn to its suspension loops. The gust travels
    // down the free edge, with enough clearance to pass over the staff.
    function wind(t, air) {
      if (air?.strength != null) {
        last = -Infinity;
        return stream(t, air);
      }
      sample = -Infinity;
      if (street) t = Math.floor(t * 45) / 45;
      if (street ? t === last : abs(t - last) < 1 / 45) return;
      last = t;
      for (let i = 0; i < p.count; i++) {
        const u = uv[2 * i],
          v = 1 - uv[2 * i + 1];
        const a = t * 2.85 - 4.12 * v + u * 3.26;
        const fold = 0.016 * sin(u * 19.6 + 0.55 * sin(a)) + 0.007 * sin(u * 32.3 + a);
        p.setXYZ(
          i,
          vertices[3 * i] + v * v * (0.043 * sin(a - u * 2.94) + 0.032),
          vertices[3 * i + 1] + v * v * (0.015 + 0.013 * sin(a * 1.67)),
          fold * Math.min(1, 8 * v) + v * (0.086 + 0.069 * sin(a)) + 0.032 * sin(pi * v)
        );
      }
      p.needsUpdate = true;
      g.computeVertexNormals();
    }
    wind(0);
    g.attributes.normal.setUsage(T.DynamicDrawUsage);
    g.boundingSphere = new T.Sphere(new T.Vector3(0, 2.363 - height * .5, 0), .984);
    mesh.userData.wind = wind;
    return mesh;
  }

  function standard(form, f, school, y, z, mark) {
    const [light, trim, shade] = swatches[f.metal];
    const enamel = alloy(school < 0 ? S.colors[f.dye] : S.schools[school]);
    const accent = lit(school < 0 ? trims[f.metal][0] : S.schools[school]);
    const bar = y + 2.448;
    form.rod(oak, 0, y + 1.28, z, 0.08, 2.56, 0.08);
    form.turn(
      iron,
      0,
      y,
      z,
      [
        [0, 0.097],
        [0.07, 0.092],
        [0.14, 0.065],
        [0.392, 0.053],
        [0.41, 0.039],
      ],
      1,
      10
    );
    for (const h of [0.07, 0.31, 0.405, 0.77, 1.12, 1.164, 2.376, 2.524]) {
      const d = h < 0.4 ? 0.139 : 0.113;
      form.rod(trim, 0, y + h, z, d, 0.038, d);
    }
    form.rod(shade, 0, bar, z + 0.068, 0.077, 1.113, 0.077, 0, 0, pi / 2);
    form.rod(light, 0, bar + 0.019, z + 0.089, 0.023, 1.035, 0.023, 0, 0, pi / 2);
    form.rock(trim, 0, y + 2.63, z, 0.176, 0.21, 0.153);
    form.tip(light, 0, y + 2.699, z, 0.13, 0.202, 0.112);
    form.rock(accent, 0, y + 2.633, z + 0.067, 0.058, 0.092, 0.041);
    for (const d of sides) {
      const x = (n) => d * n;
      form.rock(trim, x(0.581), bar, z + 0.066, 0.163, 0.121, 0.121);
      form.rod(light, x(0.533), bar, z + 0.068, 0.12, 0.034, 0.12, 0, 0, pi / 2);
      form.rock(accent, x(0.577), bar, z + 0.12, 0.045, 0.046, 0.031);
      form.beam(trim, [x(0.511), bar, z + 0.065], [x(0.511), bar - 0.172, z + 0.064], 0.017);
      form.rock(light, x(0.511), bar - 0.17, z + 0.065, 0.067, 0.078, 0.064);
      form.tip(enamel, x(0.511), bar - 0.262, z + 0.066, 0.071, 0.165, 0.068);
      for (const u of [0.116, 0.388]) {
        form.rod(trim, x(u), bar, z + 0.068, 0.112, 0.065, 0.11, 0, 0, pi / 2);
        form.box(trim, x(u), bar - 0.043, z + 0.118, 0.063, 0.129, 0.035);
        form.rock(light, x(u), bar - 0.056, z + 0.135, 0.036, 0.036, 0.025);
      }
    }
    form.rock(trim, 0, bar, z + 0.104, 0.176, 0.189, 0.078);
    form.rock(enamel, 0, bar, z + 0.146, 0.111, 0.123, 0.049);
    const flag = cloth(f, school, y, z, form instanceof Street, mark);
    form.group.add(flag);
    form.group.userData.wind = flag.userData.wind;
  }
  // The battle standard is an independent model with its foot at y=0.
  // Only the field and charge become elemental. The cut and metal still
  // belong to the player, and no town plinth obscures the capture circle.
  function banner(s, school = -1) {
    const f = s.flagstaff,
      form = new Form();
    standard(form, f, Number.isInteger(school) && S.schools[school] ? school : -1, 0, 0, s.stitch);
    form.group.name = "Hunting standard";
    return form.bake();
  }

  const stones = [tile(4, 0x83a1b1, 1.27), tile(0, 0xcb9660), tile(4, 0xf1f1ec, 2.31)];
  const ink = (f) => alloy(S.colors[f.dye]);
  function footing(form, f, street) {
    const [light, trim, shade] = swatches[f.metal];
    const stone = stones[f.base];
    const contact = Art.shadow(2.08, 1.54, 0.87);
    // Sink the street footing below the cobbles on both sides of the kerb.
    if (street) contact.position.y = -0.071;
    form.group.add(contact);
    form.turn(
      iron,
      0,
      0,
      0,
      [
        [street ? -0.135 : 0, 0.749],
        [0.047, 0.765],
        [0.103, 0.68],
      ],
      0.704,
      12
    );
    form.rod(trim, 0, 0.096, 0, 1.437, 0.042, 1.018);
    if (f.base === 1) {
      for (let i = -3; i <= 3; i++) {
        const x = 0.182 * i,
          depth = 0.891 - i * i * 0.047;
        form.box(i % 2 ? stone : oak, x, 0.161, 0, 0.176, 0.12, depth);
        for (const d of sides) form.rod(trim, x, 0.224, (depth * 0.5 - 0.04) * d, 0.033, 0.014, 0.033);
      }
      for (const d of sides) form.box(shade, d * 0.365, 0.173, 0, 0.072, 0.116, 0.872);
    } else {
      form.turn(
        stone,
        0,
        0.111,
        0,
        [
          [0, 0.682],
          [0.073, 0.737],
          [0.117, 0.649],
          [0.117, 0],
        ],
        0.687,
        12
      );
      for (let i = 0; i < 12; i++) {
        const a = (i + 0.5) * (tau / 12);
        form.rock(shade, 0.682 * sin(a), 0.159, 0.472 * cos(a), 0.119, 0.058, 0.039, 0, a);
      }
    }
    form.rod(shade, 0, 0.244, 0, 1.156, 0.041, 0.781);
    form.rod(light, 0, 0.271, 0, 1.127, 0.023, 0.771);
    form.rod(iron, 0, 0.291, 0, 1.066, 0.028, 0.744);
  }
  function foundation(form, f) {
    const [light, trim] = swatches[f.metal];
    const blue = ink(f),
      pulse = lit(0x83ffe0);
    // An open socket, rolled standards and an inlaid eight-point compass
    // distinguish the unclaimed site from the permanent civic flags.
    form.hoop(trim, 0, 0.309, 0, 0.284, 0.014, pi / 2);
    for (let i = 0; i < 8; i++) {
      const a = (tau * i) / 8,
        wide = i % 2 === 0;
      form.rock(
        wide ? light : steel,
        sin(a) * 0.196,
        0.319,
        cos(a) * 0.196,
        wide ? 0.09 : 0.051,
        0.025,
        wide ? 0.263 : 0.147,
        0,
        a
      );
    }
    form.turn(
      trim,
      0,
      0.3,
      0,
      [
        [0, 0.147],
        [0.072, 0.09],
        [0.146, 0.109],
        [0.146, 0.06],
      ],
      1,
      10
    );
    form.rod(pulse, 0, 0.433, 0, 0.132, 0.018, 0.132);
    for (const d of sides) {
      const x = 0.419 * d;
      form.rod(steel, x, 0.494, -0.044, 0.074, 0.523, 0.074);
      form.rock(light, x, 0.801, -0.044, 0.143, 0.202, 0.143);
      form.box(blue, x, 0.498, 0, 0.149, 0.392, 0.15);
      for (const h of [0.359, 0.573, 0.688]) form.box(trim, x, h, 0, 0.168, 0.031, 0.173);
      form.rock(pulse, x, 0.461, 0.084, 0.073, 0.102, 0.032);
    }
    form.glow(0, 0.509, 0.071, 0x61efd1, 0.87, 0.39);
    // A real pennon above the vacant fitting points towards the free build.
    form.rod(trim, 0, 0.834, -0.097, 0.048, 0.871, 0.048);
    form.rock(light, 0, 1.295, -0.097, 0.098, 0.175, 0.096);
    for (const d of sides) {
      const x = (n) => n * d;
      const a = [0, 1.225, -0.093],
        b = [x(0.443), 1.228, -0.055],
        c = [x(0.367), 1.116, -0.027];
      const e = [0, 0.941, -0.079],
        k = [x(0.455), 0.992, -0.043];
      for (const points of [
        [a, b, c, e],
        [e, k, c],
      ]) {
        form.face(blue, points);
        form.face(blue, points.reverse());
      }
      form.beam(trim, a, b, 0.019);
      form.beam(trim, e, k, 0.019);
      form.rock(light, x(0.23), 1.095, -0.044, 0.118, 0.171, 0.03);
    }
  }

  function stag(form, f, d) {
    const [light, trim, shade] = swatches[f.metal];
    const p = (x, y, z, r) => [x * d, y, z, r];
    const antler = (paint, ...row) => form.sweep(paint, row, 7);
    const bone = alloy(0xd4bb8a);
    antler(
      dark,
      p(0.384, 0.24, -0.127, 0.094),
      p(0.539, 0.492, -0.092, 0.081),
      p(0.621, 0.984, -0.112, 0.068),
      p(0.566, 1.314, -0.091, 0.046)
    );
    antler(
      bone,
      p(0.581, 1.239, -0.088, 0.057),
      p(0.595, 1.44, -0.09, 0.061),
      p(0.705, 1.624, -0.1, 0.052),
      p(0.669, 1.912, -0.058, 0.041),
      p(0.756, 2.155, -0.062, 0.024),
      p(0.779, 2.328, -0.013, 0.003)
    );
    antler(
      bone,
      p(0.673, 1.805, -0.064, 0.035),
      p(0.56, 1.959, -0.07, 0.029),
      p(0.563, 2.133, -0.073, 0.004)
    );
    antler(
      bone,
      p(0.645, 1.502, -0.113, 0.036),
      p(0.743, 1.588, 0.035, 0.027),
      p(0.808, 1.811, 0.128, 0.004)
    );
    antler(
      shade,
      p(0.548, 0.722, -0.102, 0.061),
      p(0.315, 0.992, -0.133, 0.053),
      p(0, 1.138, -0.147, 0.027)
    );
    for (const [x, y, z] of [
      [0.572, 1.243, -0.093],
      [0.58, 1.343, -0.092],
      [0.55, 0.554, -0.101],
    ]) {
      form.rod(trim, x * d, y, z, 0.162, 0.072, 0.159);
      form.rod(light, x * d, y + 0.03, z, 0.17, 0.013, 0.168);
    }
    form.rock(ink(f), d * 0.576, 1.304, -0.031, 0.11, 0.142, 0.071);
  }
  function rigging(form, f, d) {
    const [light, trim, shade] = swatches[f.metal];
    const x = 0.606 * d;
    form.box(oak, x, 0.873, -0.064, 0.142, 1.382, 0.147);
    form.beam(dark, [x, 0.499, -0.089], [0, 1.138, -0.16], 0.093);
    for (const h of [0.397, 1.071, 1.406, 1.573]) {
      form.box(shade, x, h, -0.065, 0.17, 0.081, 0.17);
      form.rock(light, x, h, 0.022, 0.06, 0.061, 0.056);
    }
    form.tip(trim, x, 1.681, -0.064, 0.183, 0.172, 0.181);
    const rope = tile(0, 0xd7a55f);
    form.beam(rope, [x, 1.5, -0.127], [0, 2.888, -0.165], 0.028);
    form.beam(rope, [x, 1.5, -0.104], [0.536 * d, 2.765, -0.093], 0.023);
    form.beam(rope, [x, 1.117, -0.015], [d * 0.762, 2.011, -0.088], 0.026);
    form.beam(rope, [0.762 * d, 2.011, -0.088], [0.529 * d, 2.76, -0.087], 0.024);
    form.hoop(trim, d * 0.747, 2.011, -0.092, 0.066, 0.016, 0, 0, 0, 12);
    form.rock(light, d * 0.759, 1.873, -0.088, 0.082, 0.142, 0.069);
    for (let i = 0; i < 4; i++) {
      const h = 1.762 + i * 0.212,
        a = (h - 1.5) / 1.388,
        b = (h - 1.5) / 1.265;
      form.beam(
        rope,
        [x * (1 - a), h, -0.127 - a * 0.038],
        [x - 0.07 * d * b, h, -0.104 + b * 0.011],
        0.016
      );
    }
  }
  function arch(form, f, d) {
    const [light, trim, shade] = swatches[f.metal],
      stone = stones[f.base];
    const x = 0.633 * d;
    form.turn(
      stone,
      x,
      0.191,
      -0.107,
      [
        [0, 0.116],
        [0.358, 0.121],
        [0.472, 0.086],
        [2.131, 0.083],
        [2.203, 0.119],
        [2.334, 0.091],
      ],
      1,
      8
    );
    for (const flank of sides) {
      form.rod(shade, x + flank * 0.05, 1.456, -0.041, 0.024, 1.781, 0.024);
      form.rod(light, x + flank * 0.05, 1.456, -0.03, 0.009, 1.764, 0.009);
    }
    for (let i = 0; i < 4; i++) {
      const h = 0.801 + i * 0.408;
      form.rod(iron, x, h, -0.109, 0.173, 0.012, 0.171);
    }
    for (const h of [0.31, 0.572, 1.177, 2.349, 2.464]) form.rod(trim, x, h, -0.101, 0.25, 0.058, 0.25);
    const arc = (r, z) => [
      [x, 2.417, z, r],
      [d * 0.593, 2.684, z, r],
      [d * 0.472, 2.884, z, r],
      [d * 0.221, 3.093, z, r * 0.88],
      [0, 3.232, z, r * 0.81],
    ];
    form.sweep(stone, arc(0.096, -0.222), 8);
    form.sweep(light, arc(0.016, -0.134), 6);
    form.tip(shade, x, 2.683, -0.109, 0.212, 0.354, 0.206);
    form.rock(light, x, 2.873, -0.116, 0.096, 0.183, 0.096);
    form.rock(ink(f), x, 2.373, 0.024, 0.115, 0.157, 0.083);
  }
  function frame(form, f) {
    const [light, trim, shade] = swatches[f.metal];
    for (const d of sides) {
      [stag, rigging, arch][f.frame](form, f, d);
      if (f.level < 2) continue;
      // Matched lanterns project forward from the two supports.
      const x = 0.606 * d;
      form.beam(shade, [x, 1.083, -0.08], [x, 1.071, 0.192], 0.038);
      form.beam(trim, [x, 0.853, -0.062], [x, 1.064, 0.155], 0.027);
      form.turn(
        iron,
        x,
        1.069,
        0.158,
        [
          [0, 0.069],
          [0.04, 0.113],
          [0.067, 0.1],
          [0.086, 0.083],
        ],
        1,
        8
      );
      form.rod(lit(0xffbd5b), x, 1.237, 0.158, 0.154, 0.204, 0.154);
      for (const a of [0, pi / 2, pi, pi * 1.5])
        form.rod(shade, x + 0.076 * sin(a), 1.237, 0.158 + 0.076 * cos(a), 0.021, 0.21, 0.021);
      form.tip(trim, x, 1.414, 0.158, 0.248, 0.163, 0.249);
      form.rock(light, x, 1.489, 0.158, 0.074, 0.105, 0.074);
      form.glow(x, 1.244, 0.244, 0xff9b43, 0.747, 0.347);
      if (f.level < 3) continue;
      // Two gilded wings clasp the mast above the yard.
      form.sweep(
        shade,
        [
          [0, 2.792, -0.189, 0.074],
          [0.277 * d, 2.902, -0.158, 0.056],
          [0.437 * d, 3.098, -0.163, 0.004],
        ],
        7
      );
      for (let i = 0; i < 3; i++) {
        form.rock(
          i === 1 ? light : trim,
          d * (0.151 + i * 0.111),
          2.943 + i * 0.06,
          -0.146,
          0.113,
          0.316 - i * 0.043,
          0.059,
          0,
          0,
          -d * (0.173 + i * 0.287)
        );
      }
    }
  }

  const gems = [0x79f7c0, 0xff8646, 0x91daff];
  // A low setting and four angled facets, facing the town square.
  function jewel(form, x, y, z, w, h, rim, glass, shine) {
    const points = [
      [x, y + h, z],
      [x - w, y, z],
      [x, y - h, z],
      [x + w, y, z],
    ];
    const crest = [x, y, z + 0.012];
    for (let j = 0; j < 4; j++) {
      const a = points[j],
        b = points[(j + 1) % 4];
      form.beam(rim, a, b, 0.007);
      form.face(j === 0 || j === 3 ? shine : glass, [a, b, crest]);
    }
  }
  function stagHead(form, x, y, z, trim, light) {
    const bronze = alloy(0xb4784b),
      mane = alloy(0x6d402d),
      eye = lit(gems[0]);
    // The muzzle follows a second, tilted axis out of the neck. Carve
    // antler tines independently so the negative space reads in silhouette.
    form.turn(
      mane,
      x,
      y,
      z - 0.027,
      [
        [0, 0.103],
        [0.029, 0.082],
        [0.083, 0.062],
        [0.16, 0.072],
        [0.213, 0.041],
      ],
      0.87,
      10
    );
    form.turn(
      trim,
      x,
      y,
      z - 0.027,
      [
        [0, 0.111],
        [0.021, 0.098],
        [0.039, 0.069],
      ],
      0.92,
      10
    );
    form.turn(
      bronze,
      x,
      y + 0.213,
      z - 0.037,
      [
        [0, 0.044],
        [0.039, 0.077],
        [0.083, 0.081],
        [0.124, 0.058],
        [0.201, 0.036],
        [0.22, 0.034],
      ],
      1.09,
      10,
      pi / 2 + 0.494
    );
    form.rock(iron, x, y + 0.108, z + 0.153, 0.078, 0.047, 0.046);
    form.rock(mane, x, y + 0.084, z + 0.125, 0.069, 0.052, 0.076, 0.316);
    for (const d of sides) {
      const p = (u, v, w, r) => [x + d * u, y + v, z + w, r];
      form.sweep(
        trim,
        [
          p(0.044, 0.222, 0.02, 0.022),
          p(0.063, 0.267, -0.008, 0.019),
          p(0.131, 0.301, -0.028, 0.016),
          p(0.174, 0.344, -0.012, 0.01),
          p(0.188, 0.401, 0.016, 0.001),
        ],
        6
      );
      form.sweep(
        light,
        [p(0.078, 0.273, -0.013, 0.016), p(0.096, 0.338, 0.017, 0.013), p(0.131, 0.393, 0.062, 0.002)],
        6
      );
      form.sweep(
        trim,
        [p(0.097, 0.327, 0.016, 0.011), p(0.078, 0.371, 0.052, 0.008), p(0.077, 0.405, 0.078, 0.001)],
        5
      );
      form.sweep(
        light,
        [p(0.044, 0.226, 0.015, 0.015), p(0.038, 0.292, 0.056, 0.009), p(0.045, 0.323, 0.095, 0.001)],
        5
      );
      form.sweep(
        bronze,
        [p(0.042, 0.187, 0.013, 0.022), p(0.108, 0.213, 0.007, 0.034), p(0.147, 0.247, -0.005, 0.001)],
        6
      );
      form.face(mane, [p(0.074, 0.195, 0.029), p(0.115, 0.208, 0.041), p(0.139, 0.238, 0.007)]);
      form.rock(iron, x + d * 0.055, y + 0.185, z + 0.073, 0.053, 0.034, 0.046, 0, d * 0.4, d * 0.49);
      form.rock(eye, x + d * 0.059, y + 0.186, z + 0.091, 0.026, 0.016, 0.019);
      form.sweep(
        light,
        [p(0.01, 0.157, 0.109, 0.006), p(0.043, 0.211, 0.082, 0.011), p(0.083, 0.218, 0.04, 0.004)],
        5
      );
    }
    jewel(form, x, y + 0.218, z + 0.081, 0.018, 0.031, trim, alloy(0x24795a), eye);
  }
  function brazier(form, x, y, z, trim, light) {
    const vermilion = alloy(0xb33418),
      amber = lit(0xffb32d),
      core = lit(0xffeb87);
    form.hoop(iron, x, y + 0.206, z, 0.142, 0.026, 0, 0, 0, 16);
    form.hoop(trim, x, y + 0.206, z + 0.025, 0.138, 0.011, 0, 0, 0, 16);
    form.turn(
      iron,
      x,
      y + 0.014,
      z,
      [
        [0, 0.057],
        [0.053, 0.071],
        [0.095, 0.119],
      ],
      0.61,
      10
    );
    form.rod(trim, x, y + 0.104, z, 0.243, 0.019, 0.158);
    for (const d of sides) {
      form.beam(iron, [x + d * 0.103, y, z], [x + d * 0.128, y + 0.144, z], 0.037);
      form.beam(trim, [x + d * 0.079, y + 0.101, z + 0.046], [x + d * 0.131, y + 0.262, z + 0.038], 0.019);
      form.tip(light, x + d * 0.097, y + 0.344, z, 0.048, 0.141, 0.055, 0, 0, -d * 0.45);
      form.sweep(
        vermilion,
        [
          [x, y + 0.119, z, 0.036],
          [x + d * 0.05, y + 0.158, z, 0.038],
          [x + d * 0.082, y + 0.259, z + 0.007, 0.001],
        ],
        6
      );
      jewel(form, x + d * 0.14, y + 0.203, z + 0.04, 0.023, 0.042, trim, vermilion, amber);
    }
    form.sweep(
      lit(gems[1]),
      [
        [x, y + 0.108, z, 0.05],
        [x - 0.018, y + 0.16, z, 0.061],
        [x + 0.023, y + 0.22, z, 0.034],
        [x - 0.009, y + 0.301, z, 0.002],
      ],
      7
    );
    form.sweep(
      amber,
      [
        [x, y + 0.11, z + 0.043, 0.04],
        [x + 0.004, y + 0.163, z + 0.038, 0.048],
        [x - 0.041, y + 0.247, z + 0.051, 0.002],
      ],
      7
    );
    form.rock(core, x, y + 0.146, z + 0.073, 0.054, 0.111, 0.038, 0, 0, -0.214);
    form.tip(trim, x, y + 0.391, z, 0.063, 0.111, 0.063);
    form.rock(light, x, y + 0.347, z, 0.094, 0.076, 0.063);
  }
  function crown(form, x, y, z, trim, light) {
    const deep = alloy(0x25446c),
      frost = alloy(0x92cdff),
      glow = lit(gems[2]);
    form.turn(
      steel,
      x,
      y,
      z,
      [
        [0, 0.087],
        [0.059, 0.138],
        [0.154, 0.148],
        [0.163, 0.129],
      ],
      0.87,
      10
    );
    form.turn(
      deep,
      x,
      y,
      z,
      [
        [0.074, 0.144],
        [0.11, 0.151],
        [0.139, 0.149],
      ],
      0.91,
      10
    );
    for (const h of [0.069, 0.142]) form.rod(trim, x, y + h, z, 0.312, 0.017, 0.277);
    // Paired, swept ridges reach out from the circlet. Short flanking
    // teeth keep the tall central crest legible at the gameplay camera.
    for (let i = 0; i < 8; i++) {
      const a = i * (tau / 8);
      const p = (u, v, r) => [x + sin(a) * r + cos(a) * u, y + v, z + (cos(a) * r - sin(a) * u) * 0.87];
      const height = i % 2 ? 0.273 : i === 0 ? 0.414 : 0.358;
      const left = p(-0.054, 0.149, 0.14),
        right = p(0.054, 0.149, 0.14);
      const top = p(0, height, 0.174),
        edge = p(0, height * 0.64, 0.17),
        rear = p(0, 0.154, 0.113);
      form.face(frost, [left, edge, top]);
      form.face(light, [top, edge, right]);
      form.face(steel, [right, edge, left]);
      form.face(deep, [left, top, rear]);
      form.face(steel, [right, rear, top]);
      if (i % 2 === 0) {
        form.rock(glow, ...p(0, height * 0.6, 0.172), 0.036, 0.088, 0.036);
        form.beam(light, left, top, 0.009);
      }
      form.rock(frost, ...p(0, 0.107, 0.148), 0.044, 0.044, 0.037);
    }
    jewel(form, x, y + 0.12, z + 0.151, 0.043, 0.061, trim, deep, glow);
  }
  function gallery(form, s, f) {
    const [light, trim, shade] = swatches[f.metal];
    const exhibits = S.display(s, f);
    // The main socket stands a step above the flanking exhibits. Engraved
    // bezels show the best capture count even when a win earned no flags.
    for (let slot = 0; slot < 3; slot++) {
      const x = [0, -0.391, 0.391][slot],
        z = slot === 0 ? 0.229 : 0.152;
      const top = slot === 0 ? 0.78 : 0.612;
      if (slot >= exhibits.length) {
        form.rod(shade, x, 0.311, z, 0.194, 0.046, 0.181);
        form.rock(light, x, 0.342, z, 0.12, 0.033, 0.119);
        continue;
      }
      form.turn(
        stones[f.base],
        x,
        0,
        z,
        [
          [0.261, 0.157],
          [0.364, 0.155],
          [0.426, 0.11],
          [top - 0.071, 0.109],
          [top - 0.042, 0.15],
        ],
        0.899,
        8
      );
      form.rod(shade, x, top - 0.063, z, 0.341, 0.065, 0.322);
      form.rod(trim, x, top - 0.036, z, 0.357, 0.036, 0.327);
      form.rod(iron, x, top - 0.011, z, 0.312, 0.022, 0.304);
      const id = exhibits[slot];
      if (id < 0) {
        form.hoop(trim, x, top, z, 0.094, 0.012, pi / 2, 0, 0, 12);
        continue;
      }
      [stagHead, brazier, crown][id](form, x, top, z, trim, light);
      form.box(shade, x, top - 0.12, z + 0.104, 0.248, 0.087, 0.068);
      form.box(iron, x, top - 0.12, z + 0.141, 0.233, 0.071, 0.009);
      for (let i = 0; i < 3; i++) {
        const captured = i < s.moot.best[id];
        jewel(
          form,
          x + (i - 1) * 0.07,
          top - 0.12,
          z + 0.15,
          0.026,
          0.03,
          trim,
          captured ? alloy(gems[id]) : iron,
          captured ? lit(gems[id]) : steel
        );
      }
    }
  }
  // One short rail above the rolled ensigns, another on the left
  // branch of the raised standard. Point the bird across the square.
  const rails = [
    { x: -0.146, y: 1.463, z: 0.149, size: 1.114, yaw: -0.917 },
    { x: -0.222, y: 2.432, z: 0.482, size: 0.916, yaw: -1.249 },
  ];
  const sockets = [
    [-0.676, 1.842, -0.078],
    [-0.606, 1.56, -0.066],
    [-0.633, 2.026, -0.092],
  ];
  function perch(form, f, bar) {
    const [light, trim, shade] = swatches[f.metal];
    const { x, y, z, yaw, size } = bar;
    const end = (u) => [x + u * cos(yaw), y, z - u * sin(yaw)];
    const lower = [x, y - 0.083, z];
    if (f.level) {
      const base = sockets[f.frame],
        elbow = [-0.563, y - 0.118, 0.342];
      form.beam(shade, base, elbow, 0.063);
      form.beam(trim, [base[0], base[1] - 0.183, base[2]], [-0.563, y - 0.172, 0.312], 0.042);
      form.beam(trim, elbow, lower, 0.052);
      form.beam(light, [-0.574, y - 0.169, 0.31], end(-0.132), 0.034);
      form.rock(light, ...elbow, 0.103, 0.146, 0.104);
      form.rock(trim, ...base, 0.14, 0.173, 0.156);
    } else {
      form.beam(shade, [0, 1.22, -0.094], [x, y - 0.022, z], 0.048);
      form.beam(trim, [-0.419, 0.849, -0.044], lower, 0.047);
    }
    form.beam(iron, lower, [x, y - 0.014, z], 0.068);
    form.beam(oak, end(-0.203), end(0.203), 0.062 * size);
    for (const side of sides) {
      for (let j = 0; j < 3; j++) {
        const t = side * (0.147 + 0.022 * j);
        form.beam(j === 1 ? shade : trim, end(t - 0.011), end(t + 0.011), j === 1 ? 0.068 : 0.075);
      }
      form.rock(light, ...end(0.208 * side), 0.062, 0.083, 0.066);
    }
    form.rock(ink(f), x, y - 0.064, z + 0.042, 0.063, 0.099, 0.048);
  }

  // Gold pennons are permanent honours. If the player sends the falcon
  // away, the clasp moves from the rail to the left branch instead.
  function laurels(form, f, bar, count) {
    const [light, trim, shade] = swatches[f.metal];
    const x = bar ? -0.459 : -0.614,
      y = bar ? bar.y - 0.117 : 2.104;
    const z = bar ? bar.z + 0.053 : 0.222;
    form.beam(trim, bar ? [-0.563, y, 0.342] : sockets[f.frame], [x, y, z], 0.057);
    form.rock(shade, x, y, z, 0.182, 0.12, 0.087);
    form.rock(light, x, y, z + 0.018, 0.116, 0.129, 0.082);
    form.rock(lit(count === 3 ? 0xfff3be : 0x7ae8d1), x, y, z + 0.061, 0.052, 0.069, 0.036);
    for (let i = 0; i < count; i++) {
      const d = i - (count - 1) * 0.5;
      const reach = (count === 3 && !d ? 0.419 : 0.342) - 0.037 * abs(d);
      const at = (u, w = 0, h = 0) => [
        x + d * (0.046 + 0.094 * u) + w,
        y - reach * u + 0.287 * d * w,
        z + 0.004 + 0.059 * u + h,
      ];
      const gold = i === count - 1 ? 0xffce5a : 0xdf9234;
      const bright = lit(count === 3 && !d ? 0xfff49d : gold);
      form.beam(trim, at(0), at(0.217), 0.015);
      form.rock(bright, ...at(0.198), 0.043, 0.036, 0.027);
      for (const sign of sides) {
        const edge = [
          [0.195, 0],
          [0.35, 0.046],
          [0.545, 0.061],
          [0.6, 0.029],
          [0.594, 0.056],
          [0.771, 0.038],
          [1, 0],
        ];
        for (let k = 1; k < edge.length; k++) {
          const [v, a] = edge[k - 1],
            [u, b] = edge[k];
          const face = [at(v, sign * a), at(u, sign * b), at(u, 0, 0.019), at(v, 0, 0.019)];
          if (sign > 0) face.reverse();
          form.face(sign > 0 ? bright : alloy(gold), face);
        }
      }
      form.beam(light, at(0.192, 0, 0.021), at(0.96, 0, 0.021), 0.011);
    }
    form.group.userData.goldFeathers = count;
  }

  // Tangent-continuous departure and flare in local metres. The first
  // arc moves away from the cloth before spreading the primaries. Both
  // ends climb beyond the city cameras before changing visibility.
  // seconds, x, y, z, heading offset, bank, climb
  const depart = [
    [0, 0, 0, 0, 0, 0, 0],
    [0.227, -0.814, 0.727, 0.316, 0.276, -0.13, 0.89],
    [0.486, -1.107, 2.808, 0.494, -0.392, -0.31, 1],
    [0.925, -2.452, 6.569, -1.349, -1.258, -0.581, 0.85],
    [1.51, -6.031, 9.342, -5.417, -1.217, -0.349, 0.508],
    [2.226, -9.968, 13.22, -13.661, -1.944, 0.031, 0.451],
    [3.43, -9.579, 21.08, -36.71, -2.127, 0.263, 0.44],
  ];
  const raised = [depart[0], [0.227, -0.584, 0.822, 0.469, 0.119, -0.13, 0.89], ...depart.slice(2)];
  const approach = [
    [0, -3.633, 19.47, -36.49, 1.246, 0.051, -0.78],
    [1.271, -2.471, 11.473, -15.323, 1.338, 0.22, -0.66],
    [1.986, -1.706, 7.145, -7.418, 1.471, 0.297, -0.739],
    [2.525, -0.316, 4.457, -3.628, 1.382, 0.3, -0.57],
    [2.948, 0.03, 3.47, -1.761, 1.388, 0.147, -0.476],
    [3.296, 0.232, 2.351, -0.419, 0.941, -0.32, 0.231],
    [3.555, 0.132, 1.192, 0.124, 0.414, -0.17, 0.613],
    [3.754, 0.018, 0.307, 0.07, 0.075, 0.034, 0.427],
    [3.923, 0, 0, 0, 0, 0, 0],
  ];
  function sample(path, t, out) {
    let i = 1;
    while (i < path.length - 1 && path[i][0] < t) i++;
    const a = path[i - 1],
      b = path[i],
      p = path[i - 2],
      n = path[i + 1];
    const span = b[0] - a[0],
      u = (t - a[0]) / span;
    const rate = u * u * (3 - 2 * u),
      lead = span * u * (1 - u) * (1 - u),
      lag = span * u * u * (1 - u);
    for (let j = 1; j < a.length; j++) {
      const v = p ? (b[j] - p[j]) / (b[0] - p[0]) : 0,
        w = n ? (n[j] - a[j]) / (n[0] - a[0]) : 0;
      out[j] = a[j] + rate * (b[j] - a[j]) + lead * v - lag * w;
    }
  }
  const resting = (s) => s.roost?.perch && s.roost.wins[0] > 0;
  const visiting = (s) => s.roost && !s.roost.wins[0] && typeof FrostCourierArt !== "undefined";
  const honours = (s) => (s.roost ? Math.floor(s.roost.stars.reduce((a, b) => a + b, 0) / 6) : 0);
  function messenger(form, s, f, bar, guest) {
    perch(form, f, bar);
    const bird = FrostCourierArt.rest(s, f, bar, guest);
    const nest = bird.position.clone(),
      motion = new Array(7);
    const data = form.group.userData,
      flap = data.wind;
    const glint = guest && Art.halo(0xffc257, 0.61, 0.44);
    if (glint) {
      glint.position.set(0, -0.069, 0.043);
      bird.getObjectByName("Invitation").add(glint);
    }
    const launch = f.level ? raised : depart;
    let sampled = -1,
      cycle = -1;
    form.group.add(bird);
    data.courier = bird;
    data.wind = (time, age = 0, hold = false) => {
      flap?.(time);
      const t = guest && !hold ? age % 22 : 0;
      if (sampled === time && cycle === t) return;
      sampled = time;
      cycle = t;
      const leave = t - 8.4,
        back = t - 14.12,
        land = back - 3.923;
      bird.visible = leave <= 3.43 || back >= 0;
      const away = leave > 0 && land < 0;
      bird.userData.perched = !away;
      if (!bird.visible) return;
      if (glint) glint.material.opacity = 0.25 + 0.185 * (0.5 + 0.5 * sin(3.967 * time)) ** 3;
      let perch = 1,
        climb = 0,
        bank = 0,
        squat = 0,
        beat = 0;
      if (away) {
        const rising = back < 0;
        sample(rising ? launch : approach, rising ? leave : back, motion);
        bird.position.set(motion[1], motion[2], motion[3]).add(nest);
        if (!rising && !f.level) {
          // Before the first build the whale lantern is closer to the
          // kerb. Flare inside its arc and set both feet on the crossbar.
          const u = Math.min(1, Math.max(0, -land / 0.318));
          const w = Math.min(1, Math.max(0, (back - 2.13) / 0.967));
          const trim = u * u * (3 - 2 * u) * w * w * (3 - 2 * w);
          bird.position.x -= 0.653 * trim;
          bird.position.z -= 0.312 * trim;
        }
        bird.rotation.y = bar.yaw + motion[4];
        bank = motion[5];
        climb = motion[6];
        const u = Math.min(1, rising ? leave / 0.321 : -land / 0.487);
        perch = 1 - u;
        beat = (rising ? 0.085 + leave : 0.612 + land) - time;
      } else {
        bird.position.copy(nest);
        bird.rotation.y = bar.yaw;
        if (leave < 0 && leave > -0.296) squat = sin((pi * (leave + 0.296)) / 0.296) ** 2;
        if (land > 0 && land < 0.341) squat = 0.79 * sin(pi * (land / 0.341) ** 0.661) ** 2;
      }
      FrostFalcon.pose(bird, { time, perch, bank, climb, squat, beat, boost: 0.586 * (1 - perch) });
    };
    data.wind(0);
  }
  function model(s, f = s.flagstaff, street = false) {
    const form = street ? new Street() : new Form();
    footing(form, f, street);
    if (!f.level) foundation(form, f);
    else {
      frame(form, f);
      gallery(form, s, f);
      standard(form, f, -1, 0.321, -0.159, s.stitch);
    }
    const guest = street && visiting(s);
    const bar = guest || (f.level && resting(s)) ? rails[+!!f.level] : null;
    if (bar) messenger(form, s, f, bar, guest);
    if (f.level && honours(s)) laurels(form, f, bar, honours(s));
    form.group.name = "Hunting dais";
    return form.bake();
  }

  // Pack only visible changes. More victories do not trigger another bake
  // unless they add a trophy or improve one of the three capture records.
  function key(s) {
    const f = s.flagstaff;
    if (!f || f.hidden) return -1;
    let code = f.level;
    if (!code) return visiting(s) ? 1 : 0;
    code = ((code * 3 + f.frame) * 3 + f.base) * 3 + f.metal;
    code = ((code * 6 + f.dye) * 6 + f.crest) * 4 + f.cut;
    for (let i = 0; i < 3; i++) {
      code = code * 5 + f.exhibits[i] + 2;
      code = code * 5 + (s.moot.wins[i] ? 1 + s.moot.best[i] : 0);
    }
    return 24 * code + 6 * honours(s) + (visiting(s) ? 5 : resting(s) ? 1 + s.roost.style : 0);
  }
  // Compare the packed civic key and the visible weave separately. An
  // untouched legacy flag and an inactive saved pattern are equivalent.
  function current(s) {
    return s.flagstaff?.level && s.stitch?.on ? s.stitch : null;
  }
  function sameSilk(a, b) {
    return a?.dots === b?.dots && a?.edge === b?.edge;
  }
  function install(view, code = key(view.game.s)) {
    if (!view.game.town) return;
    const old = view.flagstaff,
      silk = current(view.game.s);
    if (old && (old.parent === view.scene || old.parent === view.landscape)) {
      if (old.userData.design === code && sameSilk(old.userData.silk, silk)) return;
      Art.release(old);
      view.flagstaff = null;
    }
    if (code >= 0) {
      const item = model(view.game.s, view.game.s.flagstaff, true);
      item.position.set(site.x, 0.103, site.z);
      item.rotation.y = -0.305;
      item.scale.setScalar(site.scale);
      item.userData.design = code;
      item.userData.silk = silk && { dots: silk.dots, edge: silk.edge };
      item.userData.time = view.t;
      item.userData.landed = view.t;
      view.flagstaff = item;
      view.scene.add(item);
    }
    // Only the first standard alters the static scenery. Later upgrades
    // and tailoring replace the live model without baking another city.
    if (view.portLights && view.portLights.userData.raised !== view.game.s.flagstaff.level > 0) {
      Art.lampwork.install(view);
      view.stampHarbor?.();
    }
    view.gl.shadowMap.needsUpdate = true;
    // Only fixed software panoramas bake this landmark into a surface.
    if (view.software && (code !== view.flagstaffCode || !sameSilk(view.flagstaffSilk, silk))) {
      for (const id of view.surfaces.keys()) {
        if (typeof id === "string" && id.startsWith("plan")) view.surfaces.delete(id);
      }
      view.flagstaffCode = code;
      view.flagstaffSilk = view.flagstaff?.userData.silk;
    }
  }
  function step(view) {
    const game = view.game;
    if (!game.town) return;
    const code = key(game.s);
    if (
      code !== (view.flagstaff?.userData.design ?? -1) ||
      !sameSilk(view.flagstaff?.userData.silk, current(game.s))
    )
      install(view, code);
    const item = view.flagstaff;
    if (!item) return;
    const parent = view.software && view.vantage && !view.stroll ? view.landscape : view.scene;
    if (item.parent !== parent) parent.add(item);
    const h = game.h,
      data = item.userData,
      dz = site.z - h.z;
    const inFront =
      !view.build &&
      !view.stroll &&
      abs(h.x - site.x) < 1.112 &&
      dz > -0.526 &&
      dz < (game.s.flagstaff.level ? 4.36 : data.courier ? 3.04 : 2.04);
    const elapsed = view.t - data.time;
    data.time = view.t;
    const target = inFront ? 0.061 : site.scale;
    const hold = view.build || view.stroll || view.feedback === 0;
    const blend = hold || elapsed < 0 ? 1 : Math.min(1, elapsed * 19);
    item.scale.setScalar(item.scale.x + (target - item.scale.x) * blend);
    if (item.scale.x > 0.17 && (view.feedback !== 0 || data.courier))
      data.wind?.(view.feedback === 0 ? 0 : view.t, Math.max(0, view.t - data.landed), hold);
  }
  function survey(view, map) {
    if (view.flagstaff) map.block(site.x, site.z, 0.69, 0.494);
  }
  const pick = new T.Raycaster();
  function aim(view, x, y) {
    const item = view.flagstaff;
    if (!item?.visible || !view.game.town || view.build || view.stroll || item.scale.x < 0.71) return false;
    item.updateWorldMatrix(true, true);
    pick.setFromCamera({ x: (2 * x) / view.w - 1, y: 1 - (2 * y) / view.h }, view.camera);
    return true;
  }
  function courier(view, x, y) {
    const bird = view.flagstaff?.userData.courier;
    if (!bird?.visible || !bird.userData.perched || !aim(view, x, y)) return false;
    return pick.intersectObject(bird, true).some(({ object }) => object.isMesh);
  }
  function hit(view, x, y) {
    if (!aim(view, x, y)) return false;
    const item = view.flagstaff,
      bird = item.userData.courier;
    return pick
      .intersectObject(item, true)
      .some(({ object }) => object.isMesh && !object.material.transparent && object.parent !== bird);
  }

  function seal(canvas, id) {
    const c = canvas.getContext("2d");
    c.save();
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.translate(canvas.width / 2, canvas.height / 2);
    c.scale(canvas.width / 204, canvas.height / 204);
    c.fillStyle = "#f3d7a2";
    insignia(c, id);
    c.restore();
  }
  // Use the shared inspection renderer and original game meshes, including
  // the clips, reverse side of the fabric and individually mounted trophies.
  function preview(view, canvas, s, u) {
    const shell = canvas.parentElement,
      ctx = canvas.getContext("2d");
    const lamp = shell.querySelector(".case-light"),
      output = shell.querySelector("output");
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 22);
    const plinth = Art.dais.pedestal(1.018);
    const scene = view.studioScene(canvas, plinth, 0x8fcceb);
    const illuminate = Art.dais.lights(scene);
    const releaseShadow = view.software ? null : Art.dais.cast(view.studio, scene, view.quality);
    const stop = new AbortController();
    const listen = (name, fn) => canvas.addEventListener(name, fn, { signal: stop.signal });
    const lens = u.lens,
      clamp = Frost.clamp;
    let subject,
      expanded = false,
      drag = null,
      span = 1,
      frame = 0,
      last = 0;
    function lighting() {
      const index = expanded ? view.caseLight || 0 : 0;
      illuminate(index);
      shell.dataset.lamp = String(index);
      lamp.querySelector("span").textContent = Art.dais.names[index];
      lamp.title = "当前为" + Art.dais.names[index] + "，按 L 切换照明";
      lamp.setAttribute("aria-label", lamp.title);
    }
    function draw() {
      const aspect = canvas.width / canvas.height;
      span = u.weaving ? Math.max(1.92, 1.36 / aspect) : Math.max(u.mode < 0 ? 3.93 : 3.49, 2.24 / aspect);
      const r = (span * 0.5) / lens.zoom;
      const cap = (span * 0.5 - r) * 1.02;
      lens.offset = clamp(lens.offset, -cap, cap);
      const target = (u.weaving ? 1.855 : u.mode < 0 ? 1.445 : 1.229) + lens.offset;
      camera.position.set(0, target + 8 * sin(lens.tilt), 8 * cos(lens.tilt));
      camera.lookAt(0, target, 0);
      Object.assign(camera, { left: -r * aspect, right: r * aspect, top: r, bottom: -r });
      camera.updateProjectionMatrix();
      subject.rotation.y = lens.angle;
      if (view.studio.domElement.width !== canvas.width || view.studio.domElement.height !== canvas.height)
        view.studio.setSize(canvas.width, canvas.height, false);
      view.studio.render(scene, camera);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(view.studio.domElement, 0, 0);
    }
    function resize() {
      const box = canvas.getBoundingClientRect();
      if (box.width > 1 && box.height > 1) {
        const ratio = Math.min(
          2.5,
          Math.max(devicePixelRatio, view.software ? 1.36 : 1.96),
          3072 / Math.max(box.width, box.height),
          Math.sqrt(2621440 / (box.width * box.height))
        );
        const w = Math.round(box.width * ratio),
          h = Math.round(box.height * ratio);
        if (canvas.width !== w) canvas.width = w;
        if (canvas.height !== h) canvas.height = h;
      }
      draw();
    }
    function change() {
      if (subject) Art.release(subject);
      subject =
        u.mode < 0 && !u.weaving
          ? model(s, u.draft)
          : banner({ flagstaff: u.draft, stitch: u.weaving || s.stitch }, u.mode);
      scene.add(subject);
      subject.userData.wind(lens.time);
      resize();
    }
    // Editing the texture leaves lighting, suspension and camera untouched.
    function weave() {
      if (!u.weaving) return;
      const map = subject.getObjectByName("Hunt cloth").material.map;
      embroider(map.image, u.draft, u.mode, u.weaving);
      map.needsUpdate = true;
      draw();
    }
    const turn = (delta) => {
      lens.angle += delta;
      draw();
    };
    function magnify(step) {
      lens.zoom = step === 0 ? 1 : clamp(lens.zoom * Math.pow(1.19, step), 1, 3.58);
      if (!step) {
        lens.angle = u.weaving ? -0.11 : 0.159;
        lens.tilt = u.weaving ? 0.048 : 0.212;
        lens.offset = 0;
      }
      output.textContent = Math.round(100 * lens.zoom) + "%";
      draw();
    }
    function steer(e) {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        turn(e.key === "ArrowLeft" ? -0.31 : 0.31);
      } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        const direction = e.key === "ArrowUp" ? 1 : -1;
        if (lens.zoom > 1) lens.offset += (direction * span * 0.086) / lens.zoom;
        else lens.tilt = clamp(lens.tilt + direction * 0.073, 0.016, 0.673);
        draw();
      } else if (["+", "=", "-", "0", "Home"].includes(e.key)) {
        magnify(e.key === "0" || e.key === "Home" ? 0 : e.key === "-" ? -1 : 1);
      } else return;
      e.preventDefault();
    }
    listen("keydown", steer);
    listen("wheel", (e) => {
      if (e.ctrlKey) return;
      e.preventDefault();
      if (e.deltaY) magnify(-Math.sign(e.deltaY));
    });
    listen("pointerdown", (e) => {
      if (e.button !== 0) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, ...lens };
      canvas.setPointerCapture(e.pointerId);
    });
    listen("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const box = canvas.getBoundingClientRect();
      const dy = (e.clientY - drag.y) / box.height;
      lens.angle = drag.angle + (tau * (e.clientX - drag.x)) / box.width;
      if (lens.zoom > 1) lens.offset = drag.offset + (dy * span) / lens.zoom;
      else lens.tilt = clamp(drag.tilt + dy * 1.2, 0.016, 0.673);
      draw();
    });
    listen("lostpointercapture", (e) => {
      if (e.pointerId === drag?.id) drag = null;
    });
    listen("dblclick", () => magnify(0));
    lighting();
    output.textContent = Math.round(100 * lens.zoom) + "%";
    change();
    view.inspection = {
      scene,
      change,
      weave,
      turn,
      magnify,
      resize,
      steer,
      releaseShadow,
      fitSide: "猎旗台",
      angle: () => lens.angle,
      enlarge(active) {
        expanded = active;
        lighting();
        resize();
      },
      light() {
        if (!expanded) return;
        view.caseLight = ((view.caseLight || 0) + 1) % Art.dais.names.length;
        lighting();
        draw();
      },
      plate(cutout) {
        if (expanded && !drag)
          return Art.dais.plate(view.studio, scene, camera, plinth, view.caseLight || 0, cutout);
      },
      detach() {
        stop.abort();
        cancelAnimationFrame(frame);
      },
    };
    // Hardware can animate the light breeze continuously. Software GL
    // retains a sharp still preview and responds synchronously to input.
    if (!view.software && view.feedback !== 0 && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const animate = (now) => {
        if (view.inspection?.scene !== scene) return;
        frame = requestAnimationFrame(animate);
        if (drag || now - last < 40) return;
        lens.time += Math.min(0.09, (now - last) / 1000);
        last = now;
        subject.userData.wind(lens.time);
        draw();
      };
      frame = requestAnimationFrame(animate);
    }
  }
  return { banner, breeze, model, site, install, step, survey, courier, hit, seal, stitches, preview };
})();
