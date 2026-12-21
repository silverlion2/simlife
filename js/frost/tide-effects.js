"use strict";
FrostFX.tide = (() => {
  const { T, pi, tau, polar, random, halo } = Art;
  const { Strokes } = FrostFX;
  const tideColors = [0x32ffe1, 0xff9426, 0xbc7aff];
  const rim = [
    [-0.429, 0xff3621, 0],
    [-0.126, 0xff2318, 0.66],
    [-0.034, 0xffcf77, 1],
    [0, 0xff591e, 0.87],
  ];
  function fan(p) {
    // Telegraph and wedge hit test share both angular bounds, not just a radius.
    const arc = new Strokes(),
      fill = new Strokes();
    const start = p.angle - p.arc,
      extent = p.arc * 2;
    arc.ring(
      p.r,
      [[-p.r, 0xda2212, 0.39], [-p.r * 0.617, 0xc72511, 0.241], [-0.38, 0xc72c1c, 0.352], ...rim.slice(1)],
      start,
      extent,
    );
    for (const side of [-1, 1]) {
      const a = p.angle + p.arc * side;
      arc.band(2, rim, (t, w) => polar(p.r * t, a + (w * side) / Math.max(0.01, p.r * t), 0.018));
      arc.ribbon(
        [0.2, 0.54, 0.97].map((t) => [...polar(p.r * t, a, 0.023), 0.164]),
        0xff7132,
        0.88,
      );
    }
    for (let j = 1; j <= 4; j++) {
      const r = (p.r * (j - 0.238)) / 5;
      for (const side of [-1, 1]) {
        arc.band(
          9,
          [
            [-0.106, 0xff4e17, 0.04],
            [-0.029, 0xffbd5b, 0.69],
            [0.026, 0xff6327, 0.47],
          ],
          (t, w) => polar(r + w - t * 0.658, p.angle + t * p.arc * side * 0.844, 0.012),
        );
      }
    }
    fill.ring(
      p.r,
      [
        [-1.374, 0xc92910, 0],
        [-0.341, 0xff2317, 0.347],
        [-0.102, 0xff631b, 0.883],
        [0, 0xffc85a, 0.924],
      ],
      start,
      extent,
    );
    const base = arc.mesh(false),
      wave = fill.mesh();
    base.add(wave);
    base.userData.animate = () => {
      const t = 1 - p.t / p.max;
      base.material.opacity = 0.8 + 0.2 * Math.sin(t * 6 * pi);
      wave.scale.setScalar(0.08 + 0.92 * t);
    };
    return base;
  }
  // A staggered row of breaking crests with detached droplets. Each
  // droplet follows a ballistic arc and loses speed behind the leading edge.
  function spray() {
    const count = 288,
      rand = random(3704);
    const seeds = Array.from({ length: count }, (_, i) => {
      const a = (tau * (i + rand() * 0.9)) / count;
      return {
        x: Math.sin(a),
        z: Math.cos(a),
        a,
        phase: rand(),
        life: 0.334 + rand() * 0.408,
        spread: 0.43 + rand() * 0.85,
        rise: 0.18 + rand() * 0.74,
        size: 0.021 + rand() ** 3 * 0.071,
      };
    });
    const attr = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage);
    const sizes = new T.BufferAttribute(new Float32Array(count), 1).setUsage(T.DynamicDrawUsage);
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", attr);
    geometry.setAttribute("diameter", sizes);
    const pixels = { value: 27 };
    const mat = new T.ShaderMaterial({
      uniforms: { pixels },
      transparent: true,
      depthWrite: false,
      vertexShader: `uniform float pixels;
        attribute float diameter;
        varying float fade;
        void main(){
          fade=clamp(diameter*27.,0.,1.);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          gl_PointSize=max(1.,pixels*diameter);
        }`,
      fragmentShader: `varying float fade;
        void main(){
          float d=length(gl_PointCoord-.5);
          gl_FragColor=vec4(.69,.98,1.,(1.-smoothstep(.19,.49,d))*.88*fade);
          #include <colorspace_fragment>
        }`,
    });
    const dots = new T.Points(geometry, mat);
    dots.frustumCulled = false;
    const size = new T.Vector2();
    dots.onBeforeRender = (renderer, scene, camera) => {
      pixels.value = renderer.getDrawingBufferSize(size).y * camera.projectionMatrix.elements[5] * 0.5;
    };
    dots.userData.advance = (r, t) => {
      for (let i = 0; i < count; i++) {
        const d = seeds[i],
          u = (t / d.life + d.phase) % 1;
        const radius = Math.max(0, r + 0.06 - d.spread * u * u * 1.27);
        const start = 0.74 + 0.195 * Math.sin(d.a * 23 - t * 4) + 0.142 * Math.sin(d.a * 31 + t * 3.1);
        const y = (1 - u) * (start + 4 * d.rise * u);
        attr.setXYZ(i, d.x * radius, y, d.z * radius);
        sizes.setX(i, d.size * Math.sin(u * pi) ** 0.54 * Math.min(1, r / 2));
      }
      attr.needsUpdate = sizes.needsUpdate = true;
    };
    return dots;
  }
  function swell(p) {
    const g = new T.Group(),
      warning = new Strokes(),
      diamonds = new Strokes();
    warning.ring(1, [
      [-0.15, 0xf23814, 0.14],
      [-0.074, 0xff7725, 0.719],
      [0, 0xffdda8, 0.937],
    ]);
    const primer = warning.mesh();
    g.add(primer);
    // Parametrise the crest in metres. A scaled unit ring would change width
    // and no longer agree with the half-metre damage test far from the caster.
    const n = 224;
    const layers = [
      [-2.37, 0.041, 0x2074c8, 0],
      [-1.38, 0.122, 0x0d819f, 0.31],
      [-0.68, 0.329, 0x0c769f, 0.49],
      [-0.462, 0.469, 0x068f96, 0.667],
      [-0.211, 0.829, 0x1298b3, 0.854],
      [-0.083, 0.973, 0x5ce8dd, 0.951],
      [-0.038, 1.061, 0xe7fff9, 0.94],
      [0.113, 0.917, 0x83fff6, 0.686],
      [0.373, 0.193, 0x0ca7c6, 0.548],
      [0.471, 0.068, 0xff6322, 0.999],
      [0.521, 0.033, 0xffe9a3, 0.986],
    ];
    const water = new Strokes();
    water.band(
      n,
      layers.map(([w, , c, a]) => [w, c, a]),
      () => [0, 0, 0],
    );
    const crest = water.mesh(false);
    const mist = spray();
    const phase = { value: 0 };
    crest.material.onBeforeCompile = (shader) => {
      shader.uniforms.chopTime = phase;
      shader.vertexShader =
        "varying vec3 sprayPos;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
        #include <begin_vertex>
        sprayPos=position;`,
        );
      shader.fragmentShader =
        `varying vec3 sprayPos;
        uniform float chopTime;
        float salt(vec2 v){
          vec3 p=fract(vec3(v.xyx)*vec3(.1051,.1137,.1379));
          p+=dot(p,p.yzx+27.73);
          return fract((p.x+p.y)*p.z);
        }
        float turbulent(vec2 q){
          vec2 p=floor(q), w=fract(q); w=w*w*(3.-2.*w);
          return mix(mix(salt(p),salt(p+vec2(1.,0.)),w.x),
            mix(salt(p+vec2(0.,1.)),salt(p+1.),w.x),w.y);
        }` +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `
        #include <color_fragment>
        if(diffuseColor.b>diffuseColor.r*.9){
          vec2 p=sprayPos.xz*2.71+vec2(.47,-1.03)*chopTime;
          float v=turbulent(p+sin(p.yx)*.41);
          float splinter=turbulent(p*4.5+v*2.1);
          float cap=smoothstep(.765,1.12,sprayPos.y*.44+v*.64+splinter*.41);
          float haze=smoothstep(.47,.89,v*.71+splinter*.41);
          diffuseColor.rgb=mix(diffuseColor.rgb*(.62+.658*v)+vec3(.11,.22,.19)*haze,vec3(.87,1.,1.),cap);
          diffuseColor.a=min(1.,diffuseColor.a*(.68+haze*.7+cap*.41));
        }`,
        );
    };
    crest.frustumCulled = false;
    const attr = crest.geometry.attributes.position;
    attr.setUsage(T.DynamicDrawUsage);
    for (let i = 0; i < 28; i++) {
      const a = (tau * i) / 28;
      diamonds.triangle(
        polar(0.991, a - 0.019, 0.01),
        polar(0.991, a + 0.019, 0.01),
        polar(1.045, a, 0.023),
        0xffb465,
        0.937,
      );
    }
    const markers = diamonds.mesh();
    g.add(crest, markers, mist);
    g.userData.animate = (t) => {
      const age = p.max - p.t;
      const r = Frost.ringRadius(p);
      primer.visible = age < 0.78;
      if (primer.visible) {
        primer.scale.setScalar(3.41 * (1 - age / 0.81));
        primer.material.opacity = 0.56 + 0.42 * Math.sin(t * 11);
      }
      mist.visible = markers.visible = crest.visible = r > 0.036;
      markers.scale.setScalar(r + 0.58);
      if (!crest.visible) return;
      phase.value = t;
      mist.userData.advance(r, t);
      let k = 0;
      for (let i = 0; i <= n; i++) {
        const a = (tau * i) / n;
        const dx = Math.sin(a),
          dz = Math.cos(a);
        const wobble =
          0.849 +
          0.166 * Math.sin(23 * a - 4 * t) +
          0.106 * Math.sin(a * 11 + 7 * t) +
          0.118 * Math.cos(37 * a + 5 * t) +
          0.083 * Math.sin(a * 72 - t * 13);
        for (const [w, h] of layers) {
          const d = Math.max(
            0,
            r + w + (w < 0.43 ? 0.105 * Math.sin(a * 23 - t * 4.5) * h + 0.057 * Math.cos(62 * a + t * 7) : 0),
          );
          attr.setXYZ(k++, d * dx, h * wobble, d * dz);
        }
      }
      attr.needsUpdate = true;
    };
    return g;
  }
  function telegraph(p) {
    if (p.shape === "fan") return fan(p);
    if (p.shape === "ring") return swell(p);
    return FrostFX.warning(p);
  }
  // Stream from the actual animated mouth to an expanding wake at the far edge.
  function breath(view, p) {
    const jet = new Strokes(),
      wake = new Strokes(),
      rand = random(914);
    const start = new T.Vector3();
    const actor = view.units.get(view.game.enemies[0]);
    if (actor?.userData.mouth) actor.userData.mouth.getWorldPosition(start);
    else start.set(p.x, 3, p.z);
    for (let i = 0; i < 29; i++) {
      const line = [],
        u = (i - 14) / 14;
      const a = p.angle + u * p.arc;
      const reach = p.r * (i % 3 ? 0.72 + rand() * 0.28 : 0.33 + rand() * 0.6);
      const hot = i % 3 === 0;
      for (let j = 0; j <= 14; j++) {
        const t = j / 14;
        const [x, , z] = polar(reach, a, 0);
        const spread = rand() * 0.18 * t;
        line.push([
          start.x * (1 - t) + (p.x + x) * t + spread,
          start.y * (1 - t) ** 2 + 0.137 + (0.44 * rand() + 0.127) * Math.sin(pi * t),
          start.z * (1 - t) + (p.z + z) * t + spread,
          j === 0 ? 0.117 : (0.432 + rand() * 0.34) * (1 - t * t * t * 0.976),
        ]);
      }
      jet.ribbon(line, hot ? 0x68fcf7 : 0x218afb, hot ? 0.794 : 0.46);
      wake.ribbon(
        [0.63, 0.76, 0.87, 1].map((t, j) => {
          const [x, h, z] = polar(reach * t, a, 0.134 + rand() * 0.46);
          return [p.x + x, h, p.z + z, j === 3 ? 0.039 : 0.73];
        }),
        0x18eae3,
        0.66,
      );
    }
    const flow = jet.mesh(),
      edge = wake.mesh();
    view.timed(flow, 0.521, (t) => (flow.material.opacity = 1 - t * t));
    view.timed(edge, 0.732, (t) => (edge.material.opacity = (1 - t) * 0.854));
    const core = halo(0xb0ffff, 3.16, 0.82);
    core.position.copy(start);
    view.timed(core, 0.431, (t) => (core.material.opacity = 1 - t));
  }
  function splash(view, p, cut = false) {
    const c = cut ? tideColors[p.style] : 0x38eaf3;
    const rand = random(316),
      surf = new Strokes();
    const r = p.r;
    surf.ring(r, [
      [-1.316, c, 0],
      [-0.429, c, 0.348],
      [-0.031, 0xcdfdff, 0.83],
      [0.014, c, 0.968],
      [0.292, c, 0],
    ]);
    const n = cut ? 21 : 43;
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n,
        h = rand() * (cut ? 0.98 : 2.441);
      const line = [];
      for (let j = 0; j <= 5; j++) {
        const t = j / 5;
        line.push([
          ...polar(r * (0.631 + 0.438 * t), a + (cut ? 0.51 : 0.139) * t, 0.118 + h * Math.sin(t * 2.52)),
          0.258 * (1 - t) + 0.013,
        ]);
      }
      surf.ribbon(line, c, 0.858);
    }
    const foam = surf.mesh();
    foam.position.set(p.x, 0.078, p.z);
    view.timed(foam, cut ? 0.516 : 0.628, (t) => {
      const k = 0.061 + 0.939 * (1 - (1 - t) ** 2);
      foam.scale.set(k, 0.551 + 0.496 * Math.sin(pi * t), k);
      foam.rotation.y = t * (cut ? -1.124 : 0.262);
      foam.material.opacity = 1 - t * t;
    });
    view.sparks(p, c, cut ? 19 : 51);
  }
  function ward(view, amount, spent = false) {
    const ward = new Strokes();
    for (let j = 0; j < 5; j++) {
      const a = (j * tau) / 5;
      const points = [];
      for (let i = 0; i <= 5; i++) {
        const t = i / 5;
        points.push([
          ...polar(0.86 + 0.19 * Math.sin(t * pi), a + t * 0.64, t * 1.872),
          0.036 + 0.217 * Math.sin(pi * t),
        ]);
      }
      ward.ribbon(points, 0x30e6ff, 0.78);
    }
    const glow = ward.mesh();
    view.timed(glow, 0.549, (t) => {
      const h = view.game.h;
      glow.position.set(h.x, (spent ? -1 : 1) * t * 0.48, h.z);
      glow.rotation.y = t * tau * 0.43;
      glow.material.opacity = 1 - t;
    });
    view.text.push({
      x: view.game.h.x,
      z: view.game.h.z,
      t: 0,
      side: -28,
      crit: false,
      s: (spent ? "吸收 " : "护盾 +") + amount,
      c: "#85ffed",
    });
  }
  return { telegraph, breath, splash, ward, tideColors };
})();
