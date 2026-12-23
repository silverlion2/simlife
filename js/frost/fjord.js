"use strict";
// The camera moves through the harbor. The islands remain fixed against the
// quay, while the sky has no translational parallax. Everything is local.
Art.fjord = (() => {
  const { T, tau } = Art;
  const skyVertex = `
    varying vec3 dir;
    void main(){
      dir=position;
      vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.0);
      gl_Position=clip.xyww;
    }
  `;
  const skyFragment = `
    uniform sampler2D grain;
    uniform vec3 zenith,midair,horizon,light,under,fringe,sun;
    uniform float night,clock,dusk;
    varying vec3 dir;
    float cloud(vec2 p){
       vec2 d=vec2(clock*.000043,0.);
       mat2 r=mat2(1.59,1.29,-1.29,1.59);
       float f=texture2D(grain,p+d).r*.49;p=r*p;
       f+=.253*texture2D(grain,p+2.*d).r;p=r*p;
       f+=.146*texture2D(grain,p+5.*d).r;p=r*p;
       f+=.075*texture2D(grain,p+9.*d).r;p=r*p;
       return f+.036*texture2D(grain,p+12.*d).r;
    }
    float field(vec2 q){
       vec2 cell=floor(q);
       vec2 dice=texture2D(grain,(cell+.5)/256.).rg;
       float size=max(.064,1.1*length(fwidth(q)));
       float r=length(fract(q)-(.17+.66*dice));
       return smoothstep(.978,1.,dice.y)*exp(-2.*r*r/(size*size))*min(.97,.078/size)*(.7+.3*sin(9.*dice.x+clock*1.1));
    }
    void main(){
       vec3 v=normalize(dir);
       float y=max(0.,v.y),a=length(v-sun);
       float warm=exp(-2.16*a);
       vec3 color=mix(horizon,midair,smoothstep(.0,.38,y));
       color=mix(color,zenith,smoothstep(.17,.92,y));
       color+=light*(.56*warm+.284*exp(-8.*a));
       float radius=mix(.047,.057,night);
       float disk=1.-smoothstep(radius-.0012,radius+.00057,a);
       vec3 glow=light*(.24*exp(-37.*abs(a-radius))+.44*exp(-11.4*a)+.72*exp(-38.*a));
       if(night>.5){
         vec2 sky=v.xz/(.64+y);
         float stars=field(sky*160.)+.94*field(sky*67.);
         color+=vec3(.76,.88,1.)*stars*smoothstep(.075,.36,y);
         // A translucent curtain that follows the high latitude horizon.
         vec2 q=v.xz/(y+.25);
         float folds=sin(q.x*3.6+q.y*.47+clock*.054)+sin(q.x*6.-q.y+.02*clock)*.32;
         float s=y-.34-folds*.065+.027*cos(q.y*4.);
         float edge=smoothstep(-.05,.018,s)*exp(-max(0.,s)*11.5);
         float threads=.22+.43*cloud(vec2(v.x*.68+v.z*.19+folds*.005-clock*.0004, .46+y*.002));
         color+=mix(vec3(.012,.18,.139),vec3(.058,.043,.12),smoothstep(.04,.15,s))*edge*threads;
         float crater=cloud((v.xz+v.y*.57)*.3);
         glow+=vec3(.56,.74,.96)*disk*(1.22-.67*crater);
       }else{
         glow+=disk*vec3(2.,1.34,.85)*(1.08-dusk*.22);
       }
       // Project the lower cloud deck onto a shallow dome. A second sample
       // toward the light exposes the silver or diffused orange border.
       vec2 p=v.xz/(.135+y)*.021+vec2(.27,.743);
       float f=cloud(p);
       float shade=cloud(p+normalize(sun.xz)*.0013+vec2(0.,.0002));
       float opacity=smoothstep(.423,.671,f)*smoothstep(.017,.157,y);
       float band=smoothstep(-.037,.13,f-shade);
       vec3 layer=mix(under,fringe,clamp(.19+band*.51+.66*(1.-opacity),.0,1.));
       layer+=light*warm*(.28+.64*band);
       color=mix(color+glow,layer+glow*.18,opacity*(.94-.35*night));
       gl_FragColor=vec4(max(color,vec3(.0)),1.);
       #include <colorspace_fragment>
    }
  `;
  const ridgeVertex = `
    attribute vec3 face;
    varying vec3 rock,world;
    void main(){
      rock=face;world=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }
  `;
  const ridgeFragment = `
    varying vec3 rock,world;
    uniform vec3 horizon,shade,glacier,light,sun,fogColor;
    uniform float night,dusk;
    void main(){
      vec3 v=normalize(world-cameraPosition);
      float back=rock.z;
      float high=smoothstep(.28,8.8,world.y);
      float sunward=exp(-length(sun-v)*3.6);
      float lit=clamp(rock.x,.0,1.);
      vec3 base=shade*(.44+.72*lit);
      base=mix(base,glacier*(.52+.57*lit),smoothstep(.55,.639,rock.y));
      float haze=min(.89,.053+.46*back+.34*(1.-high));
      vec3 tint=mix(fogColor,horizon,mix(.112,.58,high));
      vec3 outColor=mix(base,tint,haze);
      outColor+=light*sunward*(.074+.21*back+.16*lit*high);
      if(rock.y<-.5)outColor=mix(outColor,vec3(.99,.47,.115),.38+dusk*.37+night*.56);
      gl_FragColor=vec4(outColor,1.);
      #include <colorspace_fragment>
    }
  `;
  function archipelago(south) {
    const rng = Art.random(4281);
    const vertices = [],
      traits = [];
    // Open the southern sound around the new quay. Retain the northern
    // peaks as permanent bearings when walking back across the bridge.
    const v = (a, r, h) => {
      const z = Math.cos(a) * r;
      const t = south ? Math.min(1, Math.max(0, z / 25)) : 0;
      return [Math.sin(a) * r, h, z + 72 * t * t * (3 - 2 * t)];
    };
    const face = (a, b, c, lit, snow, far) => {
      vertices.push(...a, ...b, ...c);
      for (const p of [a, b, c]) traits.push(lit, snow > 0 ? snow + p[1] * 0.022 : snow, far);
    };
    const slope = (a, k) =>
      Math.sin(5 * a + 1.52 * k) +
      0.43 * Math.sin(9 * a + k * 3) +
      0.29 * Math.sin(17 * a - k) +
      0.16 * Math.sin(38 * a + k * 7.3) +
      0.093 * Math.sin(111 * a + 2 * k) +
      0.044 * Math.sin(189 * a - k);
    // Three rings of independently shaped headlands. The low, uneven coast
    // leaves a channel at the two approaches to the port.
    for (let k = 0; k < 3; k++) {
      const far = k * 0.43,
        n = 512,
        profile = [];
      for (let i = 0; i < n; i++) {
        const a = (tau * i) / n,
          r = 50 + k * 27 + Math.sin(a * 12 + 1) * 2.14;
        const rise = slope(a, k);
        const height = [1.04, 6.24, 13.8][k] + rise * [2.29, 4.82, 8.32][k] + (rng() - 0.52) * (k + 1) * 0.67;
        const h = Math.max(-0.84, height);
        const points = [
          v(a, r - 7, -0.89),
          v(a + 0.039 * Math.sin(a * 8 + k), r - 4 - 0.77 * rise, h * 0.31),
          v(a + 0.019 * Math.sin(a * 8 + k), r - 2.9 + rng(), h * (0.573 + 0.176 * rng())),
          v(a, r, h),
        ];
        profile.push({ a, r, h, points });
        if (k === 0 && h > 0.08) {
          for (let j = 0; j < 6; j++) {
            const u = a + (rng() * tau) / n,
              t = r - rng() * 1.6,
              H = 0.29 + rng() * 1.28,
              w = H * 0.0031;
            face(v(u - w, t, h * 0.8), v(u, t, h * 0.81 + H), v(u + w, t, h * 0.8), rng() * 0.31, 0, 0.01);
          }
        }
      }
      for (let i = 0; i < n; i++) {
        const p = profile[i],
          q = profile[(i + 1) % n],
          angle = p.a;
        const lit = Math.min(1, Math.max(0, 0.47 - 0.53 * Math.cos(angle * 8 + 3 * k) + 0.36 * (p.h - q.h)));
        for (let j = 0; j < 3; j++) {
          const top = j === 2 && k > 0;
          const snow = top ? (k === 2 ? 0.173 : 0.15) + rng() * 0.085 : 0;
          const p1 = p.points[j],
            p2 = p.points[j + 1],
            q1 = q.points[j],
            q2 = q.points[j + 1];
          face(p1, q1, p2, lit * 0.84 + rng() * 0.18, snow, far);
          face(q1, q2, p2, lit * 0.8 + rng() * 0.24, top ? snow + 0.026 : 0, far);
        }
        if (k === 0 && p.h > 0.16 && (i % 31 === 7 || i % 61 === 8)) {
          const side = 0.005 + rng() * 0.007;
          for (let j = 0; j < 6; j++) {
            const u = angle + j * side,
              t = p.r - 3.5;
            const H = p.h + 1 + (j === 2 ? 1.8 : rng() * 0.535);
            const ll = v(u - side * 0.45, t, 0.1),
              lr = v(u + side * 0.45, t, 0.1),
              ul = v(u - side * 0.45, t, H),
              ur = v(u + side * 0.45, t, H);
            const b = 0.34 * rng();
            face(ll, lr, ul, b, 0, 0.16);
            face(ul, lr, ur, b, 0, 0.16);
            face(ul, ur, v(u, t, H + (j === 2 ? 1.46 : 0.55)), 0.19, 0, 0.04);
            if (j !== 3) {
              const x = side * 0.16;
              face(
                v(u - x, t - 0.14, H - 0.48),
                v(u + x, t - 0.14, H - 0.48),
                v(u, t - 0.14, H - 0.2),
                1,
                -1,
                0.14,
              );
            }
          }
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geo.setAttribute("face", new T.Float32BufferAttribute(traits, 3));
    return geo;
  }
  const sets = [
    // Dusk, clear daylight, moonlight. The port has its own ground-level mist.
    [0x18264b, 0x6c758f, 0xf9a26a, 0xffa45a, 0x494963, 0xffbaa0, 0x32354a, 0xbfa7a6, 0x60788d],
    [0x185086, 0x66a6d2, 0xe1f4ff, 0xc9e3e9, 0x5c80a1, 0xfffff2, 0x22476b, 0xeeffff, 0xc3ddec],
    [0x05091e, 0x142348, 0x62789a, 0x455796, 0x151c39, 0x304369, 0x090f22, 0x667bb3, 0x203252],
  ];
  const keys = ["zenith", "midair", "horizon", "light", "under", "fringe", "shade", "glacier", "fogColor"];
  return function fjord(tint = null, south = false) {
    const ridge = new T.Group();
    const rng = Art.random(8455);
    const data = Uint8Array.from({ length: 256 * 256 * 2 }, () => Math.floor(rng() * 256));
    const tex = new T.DataTexture(data, 256, 256, T.RGFormat);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.magFilter = tex.minFilter = T.LinearFilter;
    tex.needsUpdate = true;
    const uniforms = {
      grain: { value: tex },
      sun: { value: new T.Vector3() },
      clock: { value: 0 },
      dusk: { value: 1 },
      night: { value: 0 },
    };
    for (const name of keys) uniforms[name] = { value: new T.Color() };
    const sky = new T.ShaderMaterial({
      uniforms,
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      side: T.BackSide,
      depthWrite: false,
    });
    sky.addEventListener("dispose", () => tex.dispose());
    const sphere = new T.Mesh(new T.SphereGeometry(144, 32, 20), sky);
    sphere.frustumCulled = false;
    sphere.renderOrder = 24;
    const island = new T.ShaderMaterial({
      uniforms,
      vertexShader: ridgeVertex,
      fragmentShader: ridgeFragment,
      side: T.DoubleSide,
    });
    ridge.add(sphere, new T.Mesh(archipelago(south), island));
    let current = -1;
    ridge.userData.advance = (t, mood) => {
      uniforms.clock.value = t;
      if (mood !== current) {
        current = mood;
        uniforms.dusk.value = +(mood === 0);
        uniforms.night.value = +(mood === 2);
        uniforms.sun.value
          .fromArray(
            [
              [1, 0.154, -0.32],
              [0.6, 0.64, -0.71],
              [0.37, 0.421, -1],
            ][mood],
          )
          .normalize();
        keys.forEach((key, i) => uniforms[key].value.set((tint || sets[mood])[i]));
      }
    };
    ridge.userData.sun = uniforms.sun.value;
    ridge.userData.advance(0, 0);
    return ridge;
  };
})();

// Project the harbor through a camera below the water. A plane in camera
// space clips the keel. Reuse the overview's texture and restore the render
// target and shadow state before drawing the town or exporting an image.
Art.reflectChannel = (() => {
  const { T } = Art;
  const d = new T.Vector3(),
    plane = new T.Plane(),
    c = new T.Vector4(),
    q = new T.Vector4();
  const colors = [0xffb55e, 0xb7dcfc, 0x75a7f8];
  return function channel(view, photo = false) {
    const { stroll: w, water, gl, scene, mood } = view;
    if (!water) return;
    const { sea, reflection: r } = water,
      eye = w.camera;
    const p = eye.position;
    r.star.value.copy(w.fjord.userData.sun);
    r.shimmer.value.set(colors[mood]);
    r.lampLight.value = view.lampScale;
    r.perspectiveSea.value = 1;
    water.key = null;
    const shore = Math.max(Math.abs(p.x) - 18, Math.abs(p.z) - 20) > -7.88;
    if (!shore || eye.rotation.x > 0.607 || (!photo && (view.software || view.quality === "fast"))) return;
    const mirror = (w.mirror ??= new T.PerspectiveCamera());
    const y = sea.geometry.attributes.position.getY(0);
    eye.getWorldDirection(d);
    if (!photo && d.x * p.x + d.z * p.z < -8) return;
    mirror.position.set(p.x, 2 * y - p.y, p.z);
    mirror.lookAt(d.set(d.x, -d.y, d.z).add(mirror.position));
    mirror.updateMatrixWorld();
    mirror.projectionMatrix.copy(eye.projectionMatrix);
    plane.normal.set(0, 1, 0);
    plane.constant = -y;
    plane.applyMatrix4(mirror.matrixWorldInverse);
    c.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const a = mirror.projectionMatrix.elements;
    q.set((Math.sign(c.x) + a[8]) / a[0], (Math.sign(c.y) + a[9]) / a[5], -1, (1 + a[10]) / a[14]);
    const denom = c.dot(q);
    if (denom <= 0.002) return;
    c.multiplyScalar(2 / denom);
    a[2] = c.x;
    a[6] = c.y;
    a[10] = c.z + 1;
    a[14] = c.w;
    r.mirrorMatrix.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
    const width = photo ? 1536 : view.quality === "fine" ? 920 : 608;
    const height = Math.round(width / eye.aspect);
    if (!view.mirror) view.mirror = new T.WebGLRenderTarget(width, height);
    else view.mirror.setSize(width, height);
    const prev = gl.getRenderTarget(),
      { autoUpdate, needsUpdate } = gl.shadowMap;
    try {
      sea.visible = false;
      gl.shadowMap.autoUpdate = gl.shadowMap.needsUpdate = false;
      gl.setRenderTarget(view.mirror);
      gl.render(scene, mirror);
      r.reflected.value = view.mirror.texture;
      r.perspectiveSea.value = 2;
    } finally {
      gl.setRenderTarget(prev);
      gl.shadowMap.autoUpdate = autoUpdate;
      gl.shadowMap.needsUpdate = needsUpdate;
      sea.visible = true;
    }
  };
})();
