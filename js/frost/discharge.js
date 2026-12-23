"use strict";
// Each cue begins at a deliberate event in FrostHollows. The simulation
// owns the arc, the active portion of a lane, and the time of impact.
// Camera, audio and rendering never advance or repeat an attack.
FrostFX.discharge = (() => {
  const H = FrostHollows,
    C = FrostCatacomb;
  const { Strokes } = FrostFX;
  const { T, Form, pi, tau, halo, random } = Art;
  const { min, max, hypot, abs, sin, cos } = Math;
  const { smooth, cap, sides } = Art.deepfolk;
  const cold = 0x64bfff,
    ice = 0xdcfaff,
    opal = 0x81ffdb,
    iris = 0x8d65ff;
  const ember = 0xe0330a,
    fire = 0xff9821,
    cream = 0xffeda6,
    red = 0xda3212;
  const at = (p, y) => [p.x, y, p.z];
  const cast = (q, r, w = 0, y = 0.16) => [
    q.x + sin(q.angle) * r + cos(q.angle) * w,
    y,
    q.z + cos(q.angle) * r - sin(q.angle) * w,
  ];
  const sparks = (v, n) => (v.quality === "fast" ? Math.ceil(n * 0.54) : n);
  function pressure(v, p, strength, color = cream, level = 1) {
    const hero = v.game.h;
    const d = hypot(p.x - hero.x, p.z - hero.z);
    const scale = cap(1 - d / 14) * strength;
    if (!scale) return;
    const amount = 0.108 * scale * (v.feedback === 2 ? 1.372 : 1);
    if (v.feedback && (!v.impulse || v.impulse.amount < amount || v.impulse.age > 0.126)) {
      v.impulse = {
        age: 0,
        amount,
        angle: Math.atan2(hero.x - p.x, hero.z - p.z),
        duration: 0.076 + 0.154 * min(1, scale),
      };
    }
    if (level > 0 && (!v.flare || v.flare.time > 0.081 || v.flare.strength < scale)) {
      v.flare = { x: p.x, y: level, z: p.z, hot: color, strength: scale * 0.795, time: 0 };
    }
  }
  function light(v, p, color, width, y = 0.31, life = 0.321, opacity = 0.98) {
    const a = halo(color, width, opacity);
    a.position.set(...at(p, y));
    v.timed(a, life, (u) => {
      a.scale.setScalar(width * (0.591 + 0.796 * Math.sqrt(u)));
      a.material.opacity = opacity * (1 - u) ** 2;
    });
  }
  // Ballistic sparks have a bright leading point and a fading tail.
  // The end of each trail follows the same arc a few milliseconds later
  // and hits the floor independently. One draw call for a whole salvo.
  function scatter(v, launch, n, c, energy = 0.7, life = 0.671, gravity = 14) {
    const count = sparks(v, n),
      s = new Strokes();
    const rng = random(13947 + n * 1385);
    const seeds = [],
      motions = [];
    for (let i = 0; i < count; i++) {
      const { x, y, z, dir, speed, lift } = launch(i, rng);
      const a = dir ?? rng() * tau;
      const momentum = speed ?? (0.643 + rng() * 4.616) * energy;
      const up = lift ?? (1.635 + rng() * 5.774) * energy;
      const width = (0.013 + rng() * 0.042) * (0.624 + energy * 0.491);
      const density = rng();
      const k = 0.472 + rng() * 0.567;
      const step = 0.014 + rng() * 0.042;
      const tint = typeof c === "number" ? c : c[i % c.length];
      s.band(
        3,
        [
          [-1, tint, 0.21],
          [0, tint, 1],
          [1, tint, 0.21],
        ],
        (u, w) => {
          seeds.push(u, w * width, step, k);
          motions.push(sin(a) * momentum, up, cos(a) * momentum, density);
          return [x, y, z];
        },
      );
    }
    const o = s.mesh();
    o.material.dispose();
    o.geometry.setAttribute("path", new T.Float32BufferAttribute(seeds, 4));
    o.geometry.setAttribute("motion", new T.Float32BufferAttribute(motions, 4));
    o.geometry.setAttribute("hue", o.geometry.attributes.color);
    o.geometry.deleteAttribute("color");
    o.frustumCulled = false;
    o.material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      blending: T.AdditiveBlending,
      uniforms: { time: { value: 0 }, duration: { value: life }, gravity: { value: gravity } },
      vertexShader: `
         attribute vec4 path,motion,hue;
         varying vec4 tint;
         uniform float time,gravity,duration;
         void main(){
           float u=path.x;
           float t=max(0.,time-path.z*(1.-u));
           float height=max(.0,position.y-.064);
           float fall=(motion.y+sqrt(motion.y*motion.y+2.*gravity*height))/gravity;
           float excess=max(0.,t-fall);
           float y=height+(motion.y-gravity*.5*t)*t;
           float g=motion.y-gravity*t;
           float damp=max(.0,-(motion.y-gravity*fall))*(.18+.191*motion.w);
           if(t>fall){
              y=max(.0,excess*(damp-gravity*.5*excess));
              g=damp-gravity*excess;
           }
           float travel=t-excess*.573;
           vec3 p=vec3(position.x+motion.x*travel,.064+y,position.z+motion.z*travel);
           vec4 mid=modelViewMatrix*vec4(p,1.);
           vec2 axis=(modelViewMatrix*vec4(motion.x,g,motion.z,0.)).xy;
           float age=clamp(time/(duration*path.w),0.,1.);
           mid.xy+=vec2(-axis.y,axis.x)/max(length(axis),.001)*path.y*(.21+.79*sin(2.113*u))*(1.-age*.861);
           gl_Position=projectionMatrix*mid;
           tint=vec4(mix(hue.rgb,vec3(1.,.965,.747),.454*u*u),
              hue.a*u*(1.-smoothstep(.282,.985,age))*(1.-smoothstep(.031,.328,excess)));
         }`,
      fragmentShader: `varying vec4 tint;
         void main(){gl_FragColor=tint;
             #include <colorspace_fragment>
         }`,
    });
    o.renderOrder = 5;
    v.timed(o, life, (u) => (o.material.uniforms.time.value = life * u));
  }
  // The blade sweeps in radians at the same angular rate as the visible
  // iron. Freeze the tracer at a parry, fracture or pillar impact. Cells
  // beyond that point never flash, even after a long simulation frame.
  function sickle(v, o) {
    const q = o.marks[0],
      actor = v.units.get(o.source);
    const s = new Strokes();
    const track = [
      [-1.81, ember, 0],
      [-1.266, ember, 0.104],
      [-0.604, fire, 0.39],
      [-0.221, cream, 0.712],
      [-0.081, 0xfffde4, 0.988],
      [0.04, cream, 0.86],
      [0.326, ember, 0],
    ];
    const n = 31;
    s.band(n, track, () => [0, 0, 0]);
    const geo = s.mesh(),
      pos = geo.geometry.attributes.position,
      colors = geo.geometry.attributes.color;
    geo.frustumCulled = false;
    const tip = halo(0xffaf29, 1.813, 0.82);
    geo.add(tip);
    geo.renderOrder = 4;
    let stop = -1;
    const end = new T.Vector3();
    const point = actor?.userData.emitter;
    v.timed(geo, 0.735, (u) => {
      const e = o.source,
        active = e.sweep?.o === o && e.hp > 0 && o.checked == null;
      const k = o.progress || 0;
      if (!active && stop < 0) stop = u;
      const fade = stop >= 0 ? smooth((u - stop) * 4.421) : 0;
      const edge = H.blade(q, k);
      if (point && active) point.getWorldPosition(end);
      else if (end.lengthSq() === 0 || stop === u)
        end.set(q.x + sin(edge) * q.r, 1.424, q.z + cos(edge) * q.r);
      tip.position.copy(end);
      tip.material.opacity = 0.931 * (1 - fade) * smooth(k * 12);
      for (let i = 0; i <= n; i++) {
        const r = i / n;
        const t = max(0, k - 0.366 * (1 - r) * (1 - fade * 0.629));
        const a = H.blade(q, t);
        const weight = smooth(r * 0.976) * (1 - fade);
        const align = smooth((r - 0.37) * 1.59);
        const y = 1.394 - 0.153 * sin(a - q.angle);
        const X = q.x + sin(a) * q.r,
          Z = q.z + cos(a) * q.r;
        const dx = end.x - q.x - sin(edge) * q.r,
          dz = end.z - q.z - cos(edge) * q.r;
        for (let j = 0; j < track.length; j++) {
          const w = track[j][0];
          const idx = i * track.length + j;
          pos.setXYZ(
            idx,
            X + sin(a) * w + dx * align,
            y + w * 0.214 + align * (end.y - 1.394 + 0.153 * sin(edge - q.angle)),
            Z + cos(a) * w + dz * align,
          );
          colors.setW(idx, track[j][2] * weight * smooth(t * 17.334));
        }
      }
      pos.needsUpdate = true;
      colors.needsUpdate = true;
    });
  }
  // Noise is sampled in the space of each jet, not in screen pixels.
  // The two crossed sheets and the reflection share a pulse and reach.
  const haze = `
   float hash21(vec2 p){
      vec3 k=fract(p.xyx*vec3(.15361,.13787,.11783));
      k+=dot(k,k.yzx+19.19);
      return fract((k.x+k.y)*k.z);
   }
   float noise2(vec2 p){
      vec2 uv=fract(p),ip=floor(p);
      uv=uv*uv*(3.-2.*uv);
      return mix(mix(hash21(ip),hash21(ip+vec2(1.,0.)),uv.x),
        mix(hash21(ip+vec2(0.,1.)),hash21(ip+1.),uv.x),uv.y);
   }
   float curl(vec2 p){
      return noise2(p)*.59+noise2(p*2.187+1.7)*.284+noise2(p*4.347)*.126;
   }`;
  function jets(v, o) {
    const actor = v.units.get(o.source);
    const spark = o.id === 11;
    const s = new Strokes(),
      flow = [];
    const lanes = o.marks;
    for (let i = 0; i < lanes.length; i++) {
      const q = lanes[i],
        l = q.length;
      if (l < 0.181) continue;
      const bone = spark ? actor?.userData.emitter : actor?.userData.vents[i];
      const start = bone
        ? bone.localToWorld(new T.Vector3(0, 0, spark ? 0 : 0.627))
        : new T.Vector3(q.x, 1.76, q.z);
      const left = max(0, min(l * 0.67, hypot(start.x - q.x, start.z - q.z)));
      for (let sheet = 0; sheet < 3; sheet++) {
        s.band(
          24,
          [
            [-1, 0xffffff, 1],
            [1, 0xffffff, 1],
          ],
          (u, w) => {
            flow.push(u, w, i * 6.629, sheet);
            const near = sheet === 2 ? 0.387 : left;
            const t = near + u * (l - near);
            const radius = min(1.137, (spark ? 0.258 : 0.369) + u * 1.39);
            const y =
              sheet === 2 ? 0.121 : 0.443 + sin(pi * u) * 0.17 + (max(0.791, start.y) - 0.443) * (1 - u) ** 3;
            const size = sheet === 2 ? q.r : q.r * radius;
            const p = cast(q, t, sheet === 1 ? 0 : size * w, sheet === 1 ? y + size * w : y);
            if (sheet !== 2 && left < l * 0.65) {
              const tip = cast(q, near);
              p[0] += (start.x - tip[0]) * (1 - u) ** 7;
              p[2] += (start.z - tip[2]) * (1 - u) ** 7;
            }
            return p;
          },
        );
      }
    }
    if (!flow.length) return;
    const mesh = s.mesh();
    mesh.material.dispose();
    mesh.geometry.setAttribute("drift", new T.Float32BufferAttribute(flow, 4));
    mesh.material = new T.ShaderMaterial({
      uniforms: { age: { value: 0 }, star: { value: spark ? 1 : 0 } },
      side: T.DoubleSide,
      transparent: true,
      forceSinglePass: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
         attribute vec4 drift;
         varying vec4 span;
         void main(){
            span=drift;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
         }`,
      fragmentShader: `
         varying vec4 span;
         uniform float age,star;
         ${haze}
         void main(){
             float s=span.x;
             float v=span.y;
             float floorMask=step(1.71,span.w);
             float flame=1.-star;
             vec2 axis=vec2(s*13.-age*19.887,v*1.36+span.z);
             float n=curl(axis+vec2(3.7*v,.631*age));
             float rise=curl(axis*.347+vec2(age*3.34,2.*s)+span.z);
             float drift=((rise-.5)*.57+(n-.5)*.409)*smoothstep(.0,.259,s);
             float y=abs(v-drift*(.97-.49*star));
             float edge=1.-smoothstep(.69,1.,abs(v));
             float nozzle=.332+s*.493+.233*rise+.169*n;
             float reach=1.-smoothstep(.938,1.,s);
             float outflow=1.-smoothstep(.17+.56*s,.81+.24*s,age);
             float body=max(.013,nozzle*outflow);
             float streak=1.-smoothstep(.018,body,y+(1.-outflow)*.13);
             float channel=1.-smoothstep(.011,.881,y);
             float seams=sin((n-.5)*4.231+s*28.711-age*24.681+v*12.)*.5+.5;
             float vapor=.395+1.212*smoothstep(.25,.79,n+seams*.109);
             float swell=pow(max(0.,1.-y),3.);
             float heat=(streak*.56+channel*.373+swell*.26)*vapor;
             heat=mix(heat,max(.0,1.-y*2.236)*.97+.271*streak+seams*.292*channel+.138*channel,star);
             float power=mix(.747,.236,floorMask);
             float coverage=edge*outflow*reach*power*(1.-age*age*.621);
             float lights=heat*coverage;
             if(lights<.008)discard;
             vec3 warm=mix(vec3(.687,.013,.002),vec3(1.,.218,.007),smoothstep(.14,.796,heat));
             vec3 pale=mix(vec3(.116,.036,.88),vec3(.024,.418,1.),smoothstep(.12,.636,heat));
             vec3 tint=mix(warm,pale,star);
             vec3 core=mix(vec3(1.,.703,.244),vec3(.98,1.,1.),star);
             vec3 c=mix(tint,core,smoothstep(.826,1.653,heat));
             gl_FragColor=vec4(c,clamp(lights,0.,.998));
             #include <colorspace_fragment>
         }`,
    });
    mesh.renderOrder = 4;
    const life = spark ? 0.367 : 0.513;
    v.timed(mesh, life, (u) => (mesh.material.uniforms.age.value = u));
    scatter(
      v,
      (i, rng) => {
        const q = lanes[i % lanes.length];
        const r = rng() * q.length;
        const p = cast(q, r, (rng() - 0.5) * 1.211);
        return {
          x: p[0],
          y: 0.136 + rng() * 0.503,
          z: p[2],
          dir: q.angle + (rng() - 0.5) * 0.859,
          speed: min(2.749 + rng() * 6.981, (q.length - r) * 5.224),
        };
      },
      (spark ? 31 : 22) * lanes.length,
      spark ? [ice, cold, iris] : [cream, fire, ember],
      spark ? 0.845 : 0.713,
      0.643,
      16,
    );
    pressure(v, o, 0.523, spark ? cold : fire, 1.343);
  }
  // A burst's footprint is clipped along every radius just like the
  // wind-up. Blank central discs (eclipse) remain entirely transparent.
  function shock(v, o, trap = false) {
    const marks = trap ? [o] : o.marks;
    const eclipse = o.id === 10;
    const steam = o.id === 6 || (trap && !o.kind);
    const frost = eclipse || o.id === 12 || (trap && o.kind === 1);
    const brand = o.id === 5,
      impact = o.id === 4;
    const wall = steam || eclipse || o.id === 12;
    const s = new Strokes(),
      data = [];
    const map = v.game.delve.map;
    const nn = marks.length;
    const white = frost ? ice : cream,
      mid = frost ? cold : steam ? 0xffca78 : fire,
      outer = frost ? iris : red;
    const style = [
      [0, outer, 0.284],
      [0.47, mid, 0.283],
      [0.854, outer, 0.219],
      [0.934, mid, 0.477],
      [0.978, white, 0.856],
      [0.997, mid, 0.785],
      [1, outer, 0.077],
    ];
    if (eclipse) style.splice(0, 1, [0, ice, 0.891], [0.014, cold, 0.557], [0.149, iris, 0.194]);
    if (!nn) return;
    const rng = random(12 + nn);
    for (const q of marks) {
      const inner = q.inner || 0,
        span = q.r - inner;
      const count = max(48, Math.ceil(tau * q.r * 3.71));
      const stops = [];
      for (let i = 0; i <= count; i++)
        stops.push(max(0, FrostFX.phosphor.reach(map, q, (tau * i) / count, q.r) - inner));
      s.band(count, style, (u, w, i) => {
        const a = u * tau,
          r = inner + stops[i] * w;
        data.push(w, 0, q.x + q.z, u * span);
        return [q.x + sin(a) * r, 0.117, q.z + cos(a) * r];
      });
      if (wall) {
        const level = steam ? 1.338 : eclipse ? 2.413 : 3.266;
        const column = [
          [0, mid, 0.721],
          [0.066, white, 0.672],
          [0.331, outer, 0.318],
          [0.691, mid, 0.176],
          [1, outer, 0],
        ];
        s.band(count, column, (u, w, i) => {
          const a = u * tau;
          const r =
            inner +
            stops[i] * (eclipse ? 0.012 + w * 0.073 : o.id === 12 ? 0.241 + w * 0.213 : 0.977 - w * 0.197);
          const z = q.z + cos(a) * r,
            x = q.x + sin(a) * r;
          data.push(w, 1, q.x + q.z, u * span);
          return [
            x,
            0.112 + w * level * (0.628 + 0.459 * sin(u * 37.699) ** 2 + 0.369 * rng()) * min(1, stops[i]),
            z,
          ];
        });
      }
      const x = brand ? 8 : impact ? 13 : eclipse ? 44 : 6;
      for (let j = 0; j < x; j++) {
        const k = Math.floor((count * (j + 0.062 + rng() * 0.776)) / x);
        const a = (tau * k) / count;
        const len = stops[k];
        const r = inner + len * (brand ? 0.51 : 0.328);
        const width = (0.102 * min(len, 2.7)) / (inner + r + 0.44);
        for (let i = 0; i < 2; i++) {
          const tip = inner + len * (impact || brand ? 0.943 : 0.823);
          const end = inner + 0.024 * len;
          const beam = (radius, yaw) => [q.x + sin(yaw) * radius, 0.14, q.z + cos(yaw) * radius];
          const angle = a + width * (i === 0 ? 1 : -1);
          s.triangle(beam(end, a), beam(tip, a), beam(r, angle), i ? white : mid, 0.427);
          data.push(0.11, 0, j, r, 0.85, 0, j, r, 0.36, 0, j, r);
        }
      }
    }
    const m = s.mesh();
    m.geometry.setAttribute("region", new T.Float32BufferAttribute(data, 4));
    m.geometry.setAttribute("coloration", m.geometry.attributes.color);
    m.geometry.deleteAttribute("color");
    m.material.dispose();
    m.material = new T.ShaderMaterial({
      uniforms: { age: { value: 0 }, steam: { value: steam ? 1 : 0 } },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      blending: T.AdditiveBlending,
      vertexShader: `
          attribute vec4 region,coloration;
          varying vec4 sector,tint;
          uniform float age;
          void main(){
             sector=region;
             tint=coloration;
             vec3 p=position;
             p.y*=mix(1.,.466+sin(3.14159*age)*.69+.371*age,region.y);
             gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
          }`,
      fragmentShader: `
          varying vec4 sector,tint;
          uniform float age,steam;
          ${haze}
          void main(){
             float t=sector.x,b=sector.y;
             vec2 uv=vec2(sector.w*1.414+sector.z,sector.x*7.028-age*8.675);
             float v=curl(uv);
             float pulse=age*1.263-.163;
             float shock=exp(-pow(abs(pulse-t)*8.,2.));
             float foam=exp(-pow(abs(pulse-t)*18.,2.));
             float envelope=1.-smoothstep(.049,1.,age);
             float tendril=smoothstep(.0,.68,noise2(vec2(uv.x*2.,age*1.24))+.456*v);
             float density=(.156+1.241*smoothstep(.15,.872,v))*mix(1.,tendril,b);
             vec3 hot=mix(tint.rgb,vec3(1.,.916,.626),max(foam,shock*.43)*(1.-b));
             hot=mix(hot,vec3(.964,.93,.821),steam*smoothstep(.16,.643,age)*b);
             float bloom=mix(.627+shock*1.13,.672,b)+.591*(1.-age);
             gl_FragColor=vec4(hot,clamp(tint.a*density*envelope*bloom,0.,.984));
             #include <colorspace_fragment>
          }`,
    });
    m.renderOrder = 4;
    v.timed(m, eclipse ? 0.837 : brand ? 0.483 : 0.682, (u) => (m.material.uniforms.age.value = u));
    const n = brand ? nn * 7 : nn > 1 ? nn * 12 : eclipse ? 168 : impact ? 83 : 61;
    scatter(
      v,
      (i, rng) => {
        const q = marks[i % nn],
          a = rng() * tau;
        const length = FrostFX.phosphor.reach(map, q, a, q.r);
        const inner = min(length, q.inner || 0);
        const dist =
          inner + (length - inner) * (eclipse ? 0.187 : impact ? 0.11 : steam ? 0.747 : 0.431) * rng();
        return {
          x: q.x + sin(a) * dist,
          z: q.z + cos(a) * dist,
          y: 0.127 + 0.145 * rng(),
          dir: a,
          speed: min(length - dist, 1.311 + rng() * 4.741) * 1.326,
          lift: (1.133 + 5.547 * rng()) * (brand ? 0.721 : 1),
        };
      },
      n,
      [outer, mid, white],
      1,
      eclipse ? 0.896 : 0.786,
      impact ? 21 : 14,
    );
    let nearest = marks[0],
      gap = Infinity;
    for (const q of marks) {
      const d = C.distance(q, v.game.h);
      if (d < gap) {
        gap = d;
        nearest = q;
      }
    }
    if (!eclipse) {
      light(v, nearest, mid, brand ? 3.8 : 6.21, 0.581, 0.314, 0.777);
      if (impact) hammer(v, o);
    }
    const safe = eclipse && gap < nearest.inner;
    pressure(
      v,
      nearest,
      safe ? 0.152 : impact ? 1.516 : trap ? 0.438 : steam ? 0.986 : brand ? 0.635 : 0.822,
      mid,
      safe ? 0 : 0.863,
    );
  }
  // A golden impression of the treasurer's stamp falls at the point
  // locked when wind-up began. Its underside meets the stone at t=0.
  function stamp() {
    const f = new Form();
    const ghost = new T.MeshBasicMaterial({
      vertexColors: true,
      blending: T.AdditiveBlending,
      transparent: true,
      opacity: 0.631,
      depthWrite: false,
    });
    const incise = new T.MeshPhongMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      forceSinglePass: true,
      transparent: true,
      depthWrite: false,
      shininess: 24,
      specular: 0xd29547,
    });
    const gilt = { material: ghost, tint: 0xffba4b },
      shine = { material: ghost, tint: 0xfff2a1 };
    const medallion = { material: incise, tint: 0x9f5e29 };
    f.turn(
      medallion,
      0,
      0,
      0,
      [
        [0.027, 1.014],
        [0.116, 1.116],
        [0.206, 1.148],
        [0.341, 0.95],
        [0.729, 0.804],
        [0.926, 0.751],
        [1.079, 0.729],
        [1.172, 0.465],
        [1.203, 0.229],
      ],
      1,
      14,
    );
    f.rod(medallion, 0, 1.817, 0, 0.466, 1.966, 0.466);
    f.hoop(gilt, 0, 3.083, 0, 0.511, 0.084);
    f.hoop(shine, 0, 3.083, 0, 0.396, 0.041);
    Art.craft.crest(f, medallion, shine, 0xfff7c3, 0, 3.083, 0.011, 0.353, 7);
    for (const [y, r] of [
      [0.13, 1.101],
      [0.321, 0.981],
      [0.986, 0.776],
      [1.133, 0.59],
      [1.413, 0.269],
      [2.411, 0.285],
      [2.632, 0.371],
    ]) {
      f.hoop(gilt, 0, y, 0, r, 0.047, pi * 0.5, 0, 0, 14);
      f.hoop(shine, 0, y + 0.071, 0, r, 0.018, pi * 0.5, 0, 0, 14);
    }
    for (let j = 0; j < 14; j++) {
      const a = (j * tau) / 14;
      const point = (r, y, t = a) => [sin(t) * r, y, cos(t) * r];
      for (const side of sides)
        f.beam(gilt, point(1.052, 0.386), point(0.834, 0.91, a + (side * pi) / 14), 0.05, 0.053);
      f.rock(shine, ...point(0.966, 0.66, a + pi / 14), 0.12, 0.249, 0.107, 0, a + pi / 14);
    }
    const group = f.bake();
    group.traverse((a) => {
      if (a.isMesh) a.castShadow = a.receiveShadow = false;
    });
    const glow = halo(0xffa12b, 3.47, 0.531);
    glow.position.y = 0.449;
    group.add(glow);
    group.userData.place = (y, angle, k) => {
      group.position.y = y + 0.031;
      group.rotation.y = angle;
      incise.opacity = k * 0.592;
      ghost.opacity = k * 0.725;
      glow.material.opacity = k * 0.587;
    };
    return group;
  }
  function prepare(o) {
    const m = stamp(),
      q = o.marks[0];
    m.position.set(q.x, 0, q.z);
    m.userData.advance = () => {
      const y = max(0, o.t),
        fall = cap(1 - y / 0.327);
      m.visible = y < 0.644;
      m.userData.place(
        5.151 - 4.841 * fall ** 2 - 0.31 * fall,
        o.angle - 0.777 * y,
        smooth((0.644 - y) * 4.68),
      );
    };
    return m;
  }
  function hammer(v, o) {
    const m = stamp(),
      q = o.marks[0];
    m.position.set(q.x, 0, q.z);
    v.timed(m, 0.448, (u) => {
      const t = cap((u - 0.191) * 1.372);
      m.userData.place(
        t * t * 0.88 + abs(sin(pi * u * 3.981)) * (1 - u) ** 3 * 0.098,
        o.angle + t * 0.232,
        1 - smooth((u - 0.119) * 1.317),
      );
      m.scale.setScalar(1 + t * t * 0.71);
    });
  }
  function skid(v, o) {
    const q = o.marks[0],
      boiler = o.id === 8;
    const shade = boiler ? fire : 0xd5c976;
    const s = new Strokes();
    for (const d of sides) {
      const width = q.r * (boiler ? 0.706 : 0.551);
      s.band(
        13,
        [
          [-0.34, red, 0.001],
          [-0.124, shade, 0.325],
          [0, cream, 0.982],
          [0.117, shade, 0.483],
          [0.312, red, 0.0],
        ],
        (u, w) => cast(q, q.travel * u, (width + w) * d, 0.128),
      );
    }
    const m = s.mesh();
    m.renderOrder = 4;
    let maxDist = 0,
      fade = -1;
    v.timed(m, 0.838, (u) => {
      const e = o.source;
      const dist = Math.min(q.travel, hypot(e.x - q.x, e.z - q.z));
      if (fade < 0) maxDist = max(dist, maxDist);
      if (!e.rush && fade < 0) fade = u;
      if (q.travel < 0.008) {
        m.visible = false;
        return;
      }
      const scale = maxDist / q.travel;
      // The same affine transform shortens both skid lines along
      // the travel axis. Never move their width in a tight corner.
      const c = cos(q.angle),
        b = sin(q.angle),
        t = scale - 1;
      m.matrix.set(
        1 + t * b * b,
        0,
        t * b * c,
        -t * (q.x * b + q.z * c) * b,
        0,
        1,
        0,
        0,
        t * c * b,
        0,
        1 + t * c * c,
        -t * (q.x * b + q.z * c) * c,
        0,
        0,
        0,
        1,
      );
      m.matrixAutoUpdate = false;
      m.matrixWorldNeedsUpdate = true;
      m.material.opacity = (boiler ? 0.873 : 0.534) * (fade < 0 ? 1 : 1 - smooth((u - fade) * 1.946));
    });
    scatter(
      v,
      (i, rng) => {
        const side = i % 2 ? 1 : -1;
        const p = cast(q, 0.192, q.r * 0.513 * side, 0.185);
        return { x: p[0], y: 0.192, z: p[2], dir: q.angle + side * (2.823 - rng() * 1.2) };
      },
      boiler ? 58 : 29,
      [shade, cream],
      0.631,
      0.477,
    );
  }
  function event(v, type, p) {
    if (type === "hollowCast") {
      const id = p.id;
      if (id === 3) sickle(v, p);
      else if (id === 2 || id === 8) skid(v, p);
      else if (id === 7 || id === 11) jets(v, p);
      else if (id === 1 || id === 9) {
        const tip = v.units.get(p.source)?.userData.emitter;
        const origin = tip ? tip.getWorldPosition(new T.Vector3()) : new T.Vector3(p.x, 1.747, p.z);
        light(v, origin, id === 9 ? cream : opal, 3.749, origin.y, 0.394);
        scatter(
          v,
          (i, rng) => ({
            ...origin,
            dir: p.angle + (rng() - 0.5) * (id === 9 ? 3 : 0.941),
            lift: 0.465 + rng() * 1.483,
          }),
          id === 9 ? 53 : 22,
          id === 9 ? [cream, fire] : [opal, ice],
          0.865,
          0.55,
        );
      } else if (id !== 0) shock(v, p);
    }
    if (type === "trapBurst") shock(v, p, true);
    if (type === "hollowCheck" && !p.marks[0].block) {
      const h = v.game.h;
      light(v, h, ice, 3.413, 1.542, 0.28);
      pressure(v, h, 0.574, cold, 1.436);
    }
    if (type === "hollowCrash") {
      pressure(v, p.last.crash, p.kind === 2 ? 1.15 : 0.761, fire, 0.674);
      if (v.feedback) v.hold = max(v.hold, p.kind === 2 ? 0.049 : 0.026);
    }
    if (type === "hollowFury") {
      const c = p.hollow === 5 ? cold : fire;
      scatter(
        v,
        (i, rng) => {
          const a = rng() * tau;
          return {
            x: p.x + sin(a) * 1.036,
            y: 0.123,
            z: p.z + cos(a) * 1.036,
            dir: a,
            speed: 0.22 + rng() * 0.56,
            lift: 5.914 + rng() * 5.733,
          };
        },
        84,
        [cream, c],
        0.744,
        0.877,
        14,
      );
      pressure(v, p, 0.541, c, 1.609);
    }
    if (type === "hollowStop" && p.hp > 0) {
      light(v, p, opal, 2.081, p.kind === 2 ? 1.753 : 1.07, 0.153, 0.569);
    }
  }
  return { event, prepare, scatter, light, pressure };
})();
