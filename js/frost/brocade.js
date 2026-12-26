"use strict";
// Dyed wool and couching thread share a single opaque draw. The alpha
// channel stores the metallic embroidery coverage, never transparency.
Art.brocade = (() => {
  const { T, tau } = Art;
  const silk = new Map();
  const css = (tint) => "#" + tint.toString(16).padStart(6, "0");
  let warp, stitch;
  function twill() {
    if (warp) return;
    const rand = Art.random(1727);
    warp = document.createElement("canvas");
    warp.width = warp.height = 128;
    const ctx = warp.getContext("2d"),
      rows = ctx.createImageData(128, 128),
      color = rows.data;
    for (let j = 0; j < 128; j++) {
      const band = rand() * 0.034;
      for (let i = 0; i < 128; i++) {
        const n = 4 * (j * 128 + i),
          k = (i + j * 3) % 8;
        const light = ((i + j * 3) % 6 < 3 ? i % 2 : j % 2) === 0;
        const fuzz = rand();
        const offset = light ? 0.052 : -0.107;
        const thread = offset + band + (fuzz - 0.53) * 0.166 + (k < 3 ? 0.02 : -0.02);
        color[n] = thread > 0 ? 255 : 19;
        color[n + 1] = thread > 0 ? 214 : 13;
        color[n + 2] = thread > 0 ? 165 : 21;
        color[n + 3] = Math.round(255 * Math.abs(thread));
      }
    }
    ctx.putImageData(rows, 0, 0);
    stitch = document.createElement("canvas");
    stitch.width = stitch.height = 24;
    const g = stitch.getContext("2d");
    for (let y = -24; y < 48; y += 4) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(12, y + 12);
      g.lineTo(24, y);
      g.strokeStyle = "rgba(38,16,26,.27)";
      g.lineWidth = 1.25;
      g.stroke();
      g.beginPath();
      g.moveTo(0, y + 1.1);
      g.lineTo(12, y + 13.1);
      g.lineTo(24, y + 1.1);
      g.strokeStyle = "rgba(255,249,218,.8)";
      g.lineWidth = 0.83;
      g.stroke();
    }
  }
  function ground(c, w, tint, device) {
    if (device) Art.emblems.weave(c, device, w);
    else {
      c.fillStyle = css(tint);
      c.fillRect(0, 0, w, w);
    }
    const shade = c.createLinearGradient(0, 0, 0, 512);
    shade.addColorStop(0, "rgba(12,9,17,.59)");
    shade.addColorStop(0.247, "rgba(76,21,32,.121)");
    shade.addColorStop(0.43, "rgba(243,191,167,.073)");
    shade.addColorStop(0.907, "rgba(10,8,18,.14)");
    shade.addColorStop(1, "rgba(44,24,22,.389)");
    c.fillStyle = shade;
    c.fillRect(0, 0, w, w);
    // Shallow tone-on-tone lozenges inside the braid.
    c.save();
    c.beginPath();
    c.rect(39, 0, 434, 473);
    c.clip();
    c.strokeStyle = "rgba(255,204,155,.135)";
    c.lineWidth = 1.42;
    for (let j = 0; j < 13; j++)
      for (let i = 0; i < 9; i++) {
        const x = i * 54 + 40 + (j % 2) * 27,
          y = j * 39;
        c.beginPath();
        c.moveTo(x, y - 33);
        c.quadraticCurveTo(x + 5, y - 12, x + 23, y);
        c.quadraticCurveTo(x + 5, y + 12, x, y + 33);
        c.quadraticCurveTo(x - 5, y + 12, x - 23, y);
        c.quadraticCurveTo(x - 5, y - 12, x, y - 33);
        c.stroke();
        c.fillStyle = "rgba(248,182,129,.083)";
        c.fillRect(x - 2.4, y - 3.3, 4.8, 6.6);
      }
    c.restore();
    c.fillStyle = c.createPattern(warp, "repeat");
    c.fillRect(0, 0, w, w);
    // Keep enough alpha for accurate browser colour conversion.
    c.globalCompositeOperation = "destination-in";
    c.fillStyle = "rgba(255,255,255,.34)";
    c.fillRect(0, 0, w, w);
    c.globalCompositeOperation = "source-over";
  }
  function gold(c, border, ice, cut, soul, w, vent) {
    const edge = css(border);
    c.save();
    c.strokeStyle = edge;
    c.fillStyle = edge;
    for (const [d, line] of [
      [9, 8],
      [22, 2],
      [35, 2],
    ]) {
      c.lineWidth = line;
      c.strokeRect(d, -2, w - 2 * d, w + 2 - d);
    }
    for (let i = 0; i < 24; i++) {
      const y = 8 + 20 * i;
      c.fillRect(26, y, 5, 8);
      c.fillRect(w - 31, y, 5, 8);
      c.fillRect(y, w - 31, 8, 5);
    }
    c.translate(256, vent ? 193 : 238);
    c.scale(1, vent ? 0.681 : 0.81);
    c.lineWidth = 7;
    for (const r of [59, 77]) {
      c.beginPath();
      c.arc(0, 0, r, 0, tau);
      c.stroke();
    }
    for (let j = 0; j < 12; j++) {
      c.beginPath();
      c.moveTo(0, j === 0 ? (vent ? 134 : 212) : j % 3 === 0 ? 159 : j % 2 === 0 ? 128 : 104);
      c.lineTo(-14, 75);
      c.lineTo(0, 45);
      c.lineTo(14, 75);
      c.closePath();
      c.fill();
      if (ice) c.strokeRect(-9, 104, 18, 18);
      c.rotate(tau / 12);
    }
    c.beginPath();
    c.moveTo(0, -57);
    c.lineTo(17, -15);
    c.lineTo(51, 0);
    c.lineTo(13, 12);
    c.lineTo(0, 46);
    c.lineTo(-13, 12);
    c.lineTo(-51, 0);
    c.lineTo(-17, -15);
    c.fill();
    if (cut) {
      for (const side of [1, -1]) {
        c.save();
        c.scale(side, 1);
        // Let a strip of dyed fabric show between the feather vanes.
        for (let j = 0; j < 6; j++) {
          const y = 85 - 28 * j,
            x = 158 + 10 * j;
          c.beginPath();
          c.moveTo(73, y - 19);
          c.quadraticCurveTo(123 + 8 * j, y - 36, x, y - 86 - j * 5);
          c.quadraticCurveTo(119 + 11 * j, y - 23, 73, y - 5);
          c.lineTo(81, y - 13);
          c.fill();
        }
        c.lineWidth = 7;
        c.beginPath();
        c.moveTo(72, -67);
        c.quadraticCurveTo(90, 12, 72, 81);
        c.stroke();
        c.save();
        c.translate(95, 0);
        c.scale(0.7, 1);
        c.lineWidth = 6;
        c.beginPath();
        c.arc(12, -15, 19, 0, tau);
        c.stroke();
        c.restore();
        if (cut === 1) {
          c.translate(135, 148);
          c.lineWidth = 4.5;
          c.beginPath();
          c.moveTo(0, -60);
          c.lineTo(20, -12);
          c.lineTo(0, 65);
          c.lineTo(-20, -12);
          c.closePath();
          c.stroke();
          for (const k of [-1, 1]) {
            c.beginPath();
            c.moveTo(k * 7, 55);
            c.quadraticCurveTo(k * 10, 20, k * 37, 7);
            c.lineTo(k * 18, 39);
            c.fill();
          }
          c.beginPath();
          c.moveTo(0, -29);
          c.lineTo(9, -11);
          c.lineTo(0, 22);
          c.lineTo(-9, -11);
          c.fill();
        }
        c.restore();
      }
    }
    if (soul) {
      // Green hunting hound stitched into the cloth. The UVs deform with
      // every fold, and the lower braid has one star per rank.
      c.save();
      c.strokeStyle = edge;
      c.fillStyle = "#102932";
      c.lineWidth = 5;
      c.beginPath();
      c.arc(0, 0, 66, 0, tau);
      c.fill();
      c.stroke();
      for (const d of [-1, 1]) {
        c.save();
        c.scale(d, 1);
        c.fillStyle = "#81f7bc";
        c.beginPath();
        for (const [x, y] of [
          [0, -36],
          [22, -31],
          [52, -65],
          [44, -12],
          [52, 4],
          [29, 18],
          [11, 54],
          [2, 56],
          [14, 13],
          [37, -18],
          [9, -7],
        ])
          c.lineTo(x, y);
        c.fill();
        c.beginPath();
        c.moveTo(10, -2);
        c.lineTo(24, -5);
        c.lineTo(12, 5);
        c.fill();
        c.restore();
      }
      for (let i = 0; i < soul; i++) {
        const x = vent ? (i % 2 ? 1 : -1) * (52 + 42 * (i >> 1)) : 44 * (i - (soul - 1) * 0.5);
        c.fillStyle = "#8bf3b0";
        c.beginPath();
        c.moveTo(x, 247);
        c.lineTo(x - 11, 219);
        c.lineTo(x, 196);
        c.lineTo(x + 11, 219);
        c.closePath();
        c.fill();
        c.stroke();
      }
      c.restore();
    }
    c.restore();
  }
  // A double-laid seam, soutache curls and the two folded corner knots.
  // These are drawn on the pattern before lighting so the fine seam follows
  // the silhouette of every cut, including the two tails.
  function couching(c, w, border, slit) {
    c.lineJoin = "round";
    c.strokeStyle = css(border);
    c.fillStyle = css(border);
    for (let d = 0; d < 3; d++) {
      c.save();
      if (d === 1) {
        c.translate(w, 0);
        c.scale(-1, 1);
      }
      if (d === 2) {
        c.translate(0, w);
        c.rotate(-tau / 4);
      }
      c.lineWidth = 1.7;
      c.setLineDash([1, 4]);
      c.strokeRect(2, 1, 14, w);
      c.setLineDash([]);
      for (let y = 8; y < w - 41; y += 20) {
        c.beginPath();
        c.moveTo(22, y + 2);
        c.lineTo(29, y - 4);
        c.lineTo(35, y + 2);
        c.lineTo(29, y + 11);
        c.closePath();
        c.lineWidth = 1.8;
        c.stroke();
      }
      c.restore();
    }
    for (const side of [1, -1]) {
      c.save();
      c.translate(side === 1 ? 34 : w - 34, w - 34);
      c.scale(side, 1);
      for (const flip of [0, 1]) {
        if (flip) c.transform(0, -1, -1, 0, 0, 0);
        c.beginPath();
        c.moveTo(0, 0);
        c.bezierCurveTo(9, -40, 54, -33, 34, -8);
        c.bezierCurveTo(26, -1, 17, -9, 25, -14);
        c.lineWidth = 3.1;
        c.stroke();
        c.beginPath();
        c.moveTo(2, 0);
        c.quadraticCurveTo(26, -42, 87, -21);
        c.quadraticCurveTo(66, -21, 52, -7);
        c.quadraticCurveTo(63, -21, 2, 0);
        c.fill();
        c.beginPath();
        c.moveTo(45, -37);
        c.lineTo(63, -43);
        c.lineTo(85, -38);
        c.lineTo(63, -34);
        c.fill();
      }
      c.restore();
    }
    if (slit) {
      // Bind the two exposed edges of the opening. They meet at one
      // reinforced diamond above the fork, below the house device.
      c.save();
      c.translate(256, slit);
      c.beginPath();
      c.moveTo(0, -11);
      c.lineTo(13, 0);
      c.lineTo(0, 7);
      c.lineTo(-13, 0);
      c.closePath();
      c.fill();
      for (const side of [-1, 1]) {
        c.save();
        c.scale(side, 1);
        c.lineWidth = 4.7;
        c.beginPath();
        c.moveTo(1, -2);
        c.lineTo(6, 5);
        c.lineTo(6, 491 - slit);
        c.lineTo(24, 503 - slit);
        c.stroke();
        c.lineWidth = 1.7;
        c.beginPath();
        c.moveTo(8, -1);
        c.lineTo(18, 8);
        c.lineTo(18, 474 - slit);
        c.stroke();
        c.setLineDash([1, 4]);
        c.lineWidth = 2.7;
        c.beginPath();
        c.moveTo(12.3, 8);
        c.lineTo(12.3, 486 - slit);
        c.stroke();
        c.restore();
      }
      c.restore();
    }
    c.globalCompositeOperation = "source-atop";
    c.fillStyle = c.createPattern(stitch, "repeat");
    c.fillRect(0, 0, w, w);
    const g = c.createLinearGradient(0, 0, w * 0.66, w);
    for (let i = 0; i <= 12; i++)
      g.addColorStop(i / 12, i % 3 ? "rgba(105,55,29,.24)" : "rgba(255,249,218,.6)");
    c.fillStyle = g;
    c.fillRect(0, 0, w, w);
  }
  let inset;
  // Run the regional thread inside both selvages, clear of the central
  // crest and soul pins. It receives the same stitches, shadows and
  // moving specular highlights as the rest of the embroidery.
  function embroidery(c, border, hem) {
    const path = new Path2D(FrostLivery.borders[hem][1]);
    for (const side of [1, -1]) {
      c.save();
      if (side === -1) {
        c.translate(512, 0);
        c.scale(-1, 1);
      }
      c.lineJoin = "round";
      c.lineCap = "round";
      c.fillStyle = css(border);
      c.strokeStyle = css(border);
      for (let i = 0; i < 8; i++) {
        c.save();
        c.translate(59, 39 + i * 50);
        c.beginPath();
        c.moveTo(0, 19);
        c.lineTo(4, 24);
        c.lineTo(0, 29);
        c.lineTo(-4, 24);
        c.closePath();
        c.fill();
        c.translate(-16, -16);
        c.lineWidth = 2.9;
        c.stroke(path);
        c.strokeStyle = "#fff4c9";
        c.globalAlpha = 0.64;
        c.lineWidth = 0.85;
        c.translate(-0.6, -0.9);
        c.stroke(path);
        c.restore();
      }
      c.restore();
    }
  }
  // A pair earns one chevron. A mixed build can show all its schools,
  // including a 6 + 4 + 2 combination. Pack each rank into two bits so
  // swapping two pieces of the same set reuses the same woven map.
  function ranks(equip) {
    const counts = [0, 0, 0, 0, 0];
    for (const item of equip) {
      const family = item?.imprint?.family;
      if (family > 0 && family < counts.length) counts[family]++;
    }
    let marks = 0;
    for (let id = 1; id < counts.length; id++) marks |= Math.min(3, counts[id] >> 1) << (2 * (id - 1));
    return marks;
  }
  function badges(c, border, marks) {
    const patches = [];
    let length = 0;
    for (let i = 1; i <= 4; i++) {
      const rank = (marks >> (2 * (i - 1))) & 3;
      if (!rank) continue;
      const { motif, color } = FrostArsenal.sets[i];
      const height = 78 + 14 * rank;
      length += height;
      patches.push({ rank, height, path: new Path2D(motif), color });
    }
    const spacing = Math.min(1.46, 395 / length);
    let y = 241 - (spacing * length) / 2;
    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    // Leave the house device and any soul knots untouched. Mirror the
    // positions but keep the sprig and flame facing their original way.
    for (const { rank, height, path, color } of patches) {
      const rise = 22 + 14 * rank;
      for (const x of [66, 446]) {
        c.save();
        c.translate(x, y + 35 * spacing);
        c.scale(1, spacing);
        c.beginPath();
        c.moveTo(0, -33);
        c.lineTo(26, -17);
        c.lineTo(22, rise - 8);
        c.lineTo(0, rise + 5);
        c.lineTo(-22, rise - 8);
        c.lineTo(-26, -17);
        c.closePath();
        c.fillStyle = "#251c29";
        c.fill();
        c.strokeStyle = css(border);
        c.lineWidth = 3.3;
        c.stroke();
        c.save();
        c.scale(1.26, 1.23);
        c.translate(-16, -16);
        c.strokeStyle = color;
        c.lineWidth = 2.71;
        c.stroke(path);
        c.restore();
        for (let i = 0; i < rank; i++) {
          const bottom = 31 + 14 * i;
          c.beginPath();
          c.moveTo(-17, bottom - 10);
          c.lineTo(0, bottom);
          c.lineTo(17, bottom - 10);
          c.lineWidth = 6;
          c.strokeStyle = color;
          c.stroke();
          c.lineWidth = 1.66;
          c.strokeStyle = "#fff1c1";
          c.stroke();
        }
        c.restore();
      }
      y += height * spacing;
    }
    c.restore();
  }
  function cloth(tint, border, ice, cut, soul, code, hem, marks, vent) {
    const device = code ? FrostHeraldry.read(code) : null;
    twill();
    if (!inset) {
      inset = document.createElement("canvas");
      inset.width = inset.height = 512;
    }
    const map = Art.texture(512, (c, w) => {
      ground(c, w, tint, device);
      const s = inset.getContext("2d");
      s.clearRect(0, 0, w, w);
      s.save();
      if (device) Art.emblems.stitch(s, device, soul, cut, vent);
      else gold(s, border, ice, cut, soul, w, vent);
      if (hem && !device) embroidery(s, border, hem);
      else if (marks && !device) badges(s, border, marks);
      couching(s, w, device ? Art.emblems.colors(device)[0] : border, vent ? w * (cut === 1 ? 0.7 : 0.6) : 0);
      s.restore();
      // A half-stitch contact shadow and the polished upper edge.
      // Clip the dark side to the wool coverage channel.
      c.globalCompositeOperation = "source-atop";
      c.shadowColor = "rgba(5,1,17,.97)";
      c.shadowOffsetY = 2.56;
      c.shadowBlur = 3;
      c.drawImage(inset, 0, 0);
      c.globalCompositeOperation = "source-over";
      c.shadowColor = "transparent";
      c.drawImage(inset, 0, 0);
    });
    map.anisotropy = Art.software ? 1 : 4;
    return map;
  }
  // Differentiate the lacquered thread from matte wool using real scene
  // lights. Don't oversample the ply. At a distance its mean colour and
  // coverage come from the texture's mip chain.
  function finish(s) {
    s.uniforms.weave = { value: this.userData.weave };
    s.fragmentShader =
      "uniform float weave;\n" +
      s.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
        #include <map_fragment>
        float braid=smoothstep(.37,.945,diffuseColor.a);
        diffuseColor.a=1.;
        vec2 fiberUV=vMapUv*vec2(382.,421.);
        vec2 extent=fwidth(fiberUV);
        float strand=1.-smoothstep(.18,.72,max(extent.x,extent.y));
        vec2 ply=sin(fiberUV*6.2831853);
        diffuseColor.rgb*=1.+strand*.087*(ply.y+.682*ply.x);
        // The backing, the raised gold thread and its cast shadow share the
        // same UVs. Keep dyed cloth finishes below the embroidery.
        float body=1.-braid;
        vec2 spool=vMapUv*vec2(194.,161.);
        float detail=1.-smoothstep(.176,.81,length(fwidth(spool)));
        vec2 bias=vMapUv*vec2(7.,11.);
        float course=6.2831853*(abs(fract(bias.x)-.5)*3.+bias.y);
        float alias=length(fwidth(bias*vec2(3.,1.)));
        if(weave>.5&&weave<1.5) {
          diffuseColor.rgb*=1.-.18*body;
        }else if(weave>1.5&&weave<2.5) {
          vec2 knot=floor(spool);
          float fleck=fract(sin(dot(vec2(17.112,53.739),knot))*7176.758)-.5;
          float wool=sin(6.2831853*spool.y+fleck*1.422)+.678*cos(6.2831853*spool.x);
          diffuseColor.rgb=mix(diffuseColor.rgb,.817*diffuseColor.rgb+vec3(.022,.017,.014),body);
          diffuseColor.rgb*=1.+detail*body*(.49*fleck+.102*wool);
        }else if(weave>2.5&&weave<3.5) {
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.196,.244,.36)+vec3(.004,.007,.018),body);
        }else if(weave>3.5) {
          float chevron=.5+.5*cos(course);
          float band=mix(.5,smoothstep(.195,.611,chevron),1.-smoothstep(.171,.74,alias));
          diffuseColor.rgb*=1.+body*(band-.649)*.639;
          diffuseColor.rgb+=vec3(.063,.045,.025)*band*body;
        }

        `,
        )
        .replace(
          "#include <lights_phong_fragment>",
          `
        #include <lights_phong_fragment>
        material.specularColor=mix(vec3(.0155,.0115,.015),.073+diffuseColor.rgb*.432,braid);
        material.specularShininess=mix(weave==1.?29.:6.81,36.71,braid);
        if(weave==1.)material.specularColor+=body*(vec3(.064,.043,.037)+diffuseColor.rgb*.173);
        if(weave==2.)material.specularColor*=1.-.811*body;
        `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
        float grazing=1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
        vec3 warp=vec3(.72,.84,1.)*sqrt(max(diffuseColor.rgb,vec3(.001)));
        outgoingLight+=warp*min(.27,grazing*grazing*.391)*(1.-braid)*min(1.,dot(outgoingLight,vec3(2.)));

        if(weave>.5&&weave<1.5) {
          vec3 v=normalize(vViewPosition);
          float ribbon=dot(reflect(-v,normal),normalize(vec3(-.244,.105,.94)));
          float shine=exp(-38.*abs(ribbon-.632))+.54*pow(max(.001,ribbon),24.);
          outgoingLight+=body*(.074+.725*warp)*(.149+.656*shine+.236*grazing)*min(1.,dot(outgoingLight,vec3(4.)));
        }else if(weave>1.5&&weave<3.5) {
          outgoingLight+=body*grazing*pow(grazing,1.26)*(.076+.274*warp)*min(1.,dot(outgoingLight,vec3(5.)));
        }
        #include <opaque_fragment>
        `,
        );
  }
  function collect() {
    if (silk.size <= 16) return;
    for (const [key, entry] of silk) {
      if (entry.users) continue;
      entry.map.dispose();
      silk.delete(key);
      if (silk.size <= 16) break;
    }
  }
  function material(
    tint,
    border,
    ice,
    cut,
    soul,
    royal,
    code = 0,
    polish = 0,
    hem = 0,
    marks = 0,
    vent = false,
  ) {
    if (code || hem) marks = 0;
    const key = (
      code ? ["custom", code, cut, soul, vent] : [tint, border, ice, cut, soul, hem, marks, vent]
    ).join("/");
    let e = silk.get(key);
    if (!e) e = { users: 0, map: cloth(tint, border, ice, cut, soul, code, hem, marks, vent) };
    else silk.delete(key);
    silk.set(key, e);
    const opts = { map: e.map, side: T.DoubleSide };
    const cheap = Art.software && !royal && !polish;
    const mat = cheap ? new T.MeshLambertMaterial(opts) : new T.MeshPhongMaterial(opts);
    mat.userData.weave = polish;
    if (!cheap) mat.onBeforeCompile = finish;
    mat.userData.sharedMap = true;
    e.users++;
    const release = () => {
      mat.removeEventListener("dispose", release);
      e.users--;
      collect();
    };
    mat.addEventListener("dispose", release);
    collect();
    return mat;
  }
  return { material, ranks };
})();
