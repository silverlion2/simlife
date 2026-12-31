"use strict";
// Keep the warning in metres. Its gold line, the empty eye and the
// discharge all use FrostStorm's lock and contact timestamps.
Art.storm = (() => {
  const { T } = Art;
  const S = FrostStorm;
  const { sin, cos, PI, max, min, hypot, round } = Math;
  const bound = (x) => min(1, max(0, x));
  function drawable(geometry, vertexShader, fragmentShader, uniforms, order, name) {
    const material = new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      transparent: true,
      side: T.DoubleSide,
      depthTest: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    material.forceSinglePass = true;
    const m = new T.Mesh(geometry, material);
    m.raycast = () => {};
    m.renderOrder = order;
    m.frustumCulled = false;
    m.userData.ownShutter = true;
    m.name = name;
    return m;
  }
  const sigilVertex = `
   varying vec2 arm;
   uniform vec2 centre;
   void main(){
     arm=position.xz-centre;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }
 `;
  const sigilFragment = `
   uniform vec4 stage;
   uniform vec3 radii;
   uniform vec3 spark;
   uniform float opacity;
   varying vec2 arm;
   float outline(float a,float stroke,float w){
     return 1.-smoothstep(max(0.,stroke-w),stroke+w,abs(a));
   }
   void main(){
    float r=length(arm);
    float px=max(.0065,fwidth(r)*.76);
    float d=stage.x;
    float mobile=stage.y;
    float wave=stage.z;
    float echo=stage.w;
    float edge=mix(radii.x,radii.z,wave);
    float core=wave*radii.y;
    float old=mix(-.35,r-radii.x,wave);
    float inside=edge-r;
    float rim=wave>.5?min(r-core,inside):inside;
    if(rim<-.22&& (wave<.5||spark.x<=0.))discard;
    vec2 v=arm+vec2(.0001,.000017);
    float angle=atan(v.x,v.y)/6.28318531+.5;
    // An open, travelling compass becomes a solid boundary. Inner
    // callipers stay inside the danger zone at every charge fraction.
    float dial=angle*12.;
    float cuts=abs(fract(dial+.5)-.5);
    float spokes=1.-smoothstep(.296,.373,cuts);
    float run=mix(1.,spokes,mobile);
    float band=outline(rim,.034,px)*run;
    float hairline=outline(rim-.145,.014,px)*(.6+.4*run);
    float radial=outline(rim-(.24+.24*cuts),.013,px)*spokes;
    float seconds=abs(fract((angle-.125)*48.+.5)-.5)*edge*.13;
    float tick=outline(seconds,.013,px)*step(.08,rim)*step(rim,.226);
    float bead=length(vec2(cuts*1.45, (rim-.26)*1.58));
    float pearls=outline(bead-.102,.018,px);
    float filigree=max(hairline,max(pearls,max(radial,.76*tick)));
    float hot=1.-smoothstep(-.004,.009,fract(angle+.5)-d);
    float charge=outline(rim-.082,.035,px)*hot;
    // A closed eye marks the empty, safe centre on the return.
    float nextR=wave>.5 ? mix(core,edge,d): edge*(1.-.84*d);
    float travel=exp(-8.*abs(r-nextR));
    float stamp=abs(abs(arm.x)+abs(arm.y)-.39);
    float cut=abs(arm.x+arm.y*.31-.111*sign(arm.y));
    float barb=outline(cut,.028,px)*(1.-smoothstep(.32,.56,r));
    float point=(1.-wave)*max(outline(stamp,.026,px),barb);
    float outer=1.-smoothstep(.003,.155+px,abs(rim));
    float shade=smoothstep(-px,px,rim);
    float thread=max(band,max(charge,max(.81*filigree,.89*point)));
    vec3 sea=vec3(.115,.727,1.);
    vec3 brass=mix(vec3(1.,.46,.053),vec3(1.,.245,.085),echo);
    vec3 flare=mix(brass,sea,mobile);
    vec3 fill=mix(vec3(.024,.007,.013),flare,.19+.21*d);
    vec3 ink=mix(vec3(.042,.019,.014),fill,shade);
    ink+=flare*(.22*travel*shade+outer*.41+spark.y*.82);
    ink=mix(ink,flare*(1.+.31*d)+vec3(.192,.133,.036),thread);
    ink+=vec3(.81,.87,1.)*(point*.32+charge*.56+thread*spark.y);
    float a=shade*(.144+.093*d+.143*travel+.17*spark.y)
       +.43*outer+.817*thread;
    if(wave>.5&&old<.16){
       float trace=outline(old,.042,px);
       a+=spark.x*(.133+trace*.508);
       ink+=spark.x*(sea+.72)*(trace+.25);
    }
    // The fractured line expands from the contact, all inside the
    // original radius. Keep the return wave's safe centre legible.
    float lip=1.-smoothstep(radii.x-.08,radii.x+.031,r);
    float spray=angle*13.+.116*sin(angle*31.415926+r*9.)+.06*sin(r*16.);
    float hair=outline(abs(fract(spray)-.5)*r,.018,px);
    float split=exp(-abs(r-(1.-spark.x)*2.65)*5.1);
    float flash=lip*spark.x*(.13+.65*hair+split*.58);
    a+=flash;
    ink+=flash*vec3(.74,1.1,1.48);
    gl_FragColor=vec4(ink,min(.976,a)*opacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`;
  // Share the terrain's 1m diagonal and its raised, per-vertex draw pass.
  // Re-centre the grid only on metre crossings while following the knight.
  function dial() {
    const geo = new T.BufferGeometry();
    const index = [],
      n = 13,
      count = n * n;
    const p = new T.BufferAttribute(new Float32Array(count * 3), 3);
    p.setUsage(T.DynamicDrawUsage);
    for (let j = 0; j < n - 1; j++)
      for (let i = 0; i < n - 1; i++) {
        const a = i + n * j;
        index.push(a, a + n + 1, a + 1, a, a + n, a + n + 1);
      }
    geo.setIndex(index);
    geo.setAttribute("position", p);
    const m = drawable(
      geo,
      sigilVertex,
      sigilFragment,
      {
        centre: { value: new T.Vector2() },
        stage: { value: new T.Vector4() },
        radii: { value: new T.Vector3(S.radius, S.inside, S.outside) },
        spark: { value: new T.Vector3() },
        opacity: { value: 1 },
      },
      4,
      "Wind needle"
    );
    let x = NaN,
      z = NaN;
    m.userData.set = (b, t, reduced) => {
      if (round(b.x) !== x || round(b.z) !== z) {
        x = round(b.x);
        z = round(b.z);
        for (let k = 0; k < count; k++) p.setXYZ(k, x + (k % n) - 6, 0.097, z + Math.floor(k / n) - 6);
        p.needsUpdate = true;
      }
      const u = m.material.uniforms;
      u.centre.value.set(b.x, b.z);
      u.stage.value.set(t.progress, +t.chase, +t.ring, +t.echo);
      const hit = t.flash >= 0 ? bound(1 - t.flash / 0.37) : 0;
      const fire = t.wave >= 0 ? bound(1 - t.wave / 0.38) : 0;
      u.spark.value.set(reduced ? 0 : hit, reduced ? 0 : fire, 0);
      u.opacity.value = (t.wave < 0 ? 1 : fire) * bound(t.age * 9);
    };
    return m;
  }

  // An irregular tapered stroke in view space. A thin white core and
  // broad coloured fringe share the exact same endpoints. The branching
  // paths never jitter during a paused photograph.
  const arcVertex = `
   attribute vec3 along;
   attribute vec4 stroke;
   attribute vec3 launch;
   uniform vec4 pulse;
   uniform float linked;
   varying vec4 ink;
   void main(){
     float offset=stroke.x;
     float t=stroke.y;
     float kind=stroke.z;
     float phase=pulse.x;
     vec3 pos=position;
     vec3 velocity=along;
     float width=stroke.w;
     float alpha;
     if(kind<1.5) {
       // The branching leader descends before the recoil climbs.
       float head=smoothstep(0.,.14,phase*10.+.25+t-1.);
       float light=(1.-smoothstep(.126,.405,phase))*head;
       alpha=light*mix(1.,.87,kind);
       width*=1.+.19*cos(phase*46.+t*9.);
       pos.x+=sin(t*15.+phase*13.)*min(.136,t*.3);
     }else{
       float wave=step(2.5,kind);
       float local=mix(phase,pulse.y,wave)-launch.z;
       float fade=clamp(local/.404,0.,1.);
       float u=fade*.51;
       float angle=t*6.2831853;
       vec2 outward=vec2(sin(angle),cos(angle));
       float speed=launch.x;
       float circle=wave*pulse.z;
       vec3 start=vec3(circle*outward.x,.107,circle*outward.y);
       vec3 v=vec3(outward.x*speed,launch.y,outward.y*speed);
       velocity=v-vec3(0.,u*18.8,0.);
       pos=start+u*v-vec3(0.,9.4*u*u,0.);
       pos+=.046*velocity*position.y;
       alpha=step(0.,local)*(1.-smoothstep(.21,1.,fade))*smoothstep(.0,.25,pos.y);
       width*=1.-.73*fade;
     }
     vec4 lens=modelViewMatrix*vec4(pos,1.);
     vec2 d=(mat3(modelViewMatrix)*velocity).xy;
     vec2 across=normalize(vec2(-d.y,d.x)+vec2(.0001,-.00032));
     lens.xy+=across*offset*width;
     ink=vec4(offset,alpha,kind,linked);
     gl_Position=projectionMatrix*lens;
   }
 `;
  const arcFragment = `
   varying vec4 ink;
   void main(){
     float d=abs(ink.x);
     float edge=1.-smoothstep(.066,.97,d);
     float core=1.-smoothstep(.026,.205,d);
     vec3 gold=vec3(1.54,.53,.096);
     vec3 blue=vec3(.264,.772,1.68);
     vec3 tint=mix(gold,blue,max(ink.w*.85,step(.5,ink.z)*.45));
     vec3 shade=mix(tint*.67,vec3(2.02,1.961,1.756),core);
     gl_FragColor=vec4(shade,ink.y*min(.98,edge*.37+core*.95));
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }
 `;
  function bolts(index) {
    const random = Art.random(21991 + index * 27);
    const geo = new T.BufferGeometry();
    const points = [],
      tangents = [],
      attrs = [],
      motion = [],
      tri = [];
    const sample = (a, b, k, t, kind, width, launch = [0, 0, 0]) => {
      const n = points.length / 3;
      if (k) tri.push(n - 2, n - 1, n, n - 1, n + 1, n);
      for (const side of [-1, 1]) {
        points.push(...a);
        tangents.push(...b);
        attrs.push(side, t, kind, width);
        motion.push(...launch);
      }
    };
    // Recursive displacement keeps coarse changes of direction visible
    // around the finer cracks, even from a high perspective.
    function fork(a, b, depth, span, order = 0) {
      const row = [a];
      function split(start, end, n, scale) {
        if (n === 0) {
          row.push(end);
          return;
        }
        const mid = start.map(
          (v, i) => (v + end[i]) * 0.5 + (random() - 0.5) * scale * (i === 1 ? 0.41 : 1)
        );
        split(start, mid, n - 1, scale * 0.564);
        split(mid, end, n - 1, scale * 0.564);
      }
      split(a, b, depth, span);
      for (let k = 0; k < row.length; k++) {
        const point = row[k],
          lo = row[max(0, k - 1)],
          hi = row[min(k + 1, row.length - 1)];
        const heading = hi.map((z, i) => z - lo[i]);
        const width = order ? 0.107 * (0.32 + (0.68 * k) / (row.length - 1)) : 0.184 + 0.07 * random();
        sample(point, heading, k, point[1] / 12, order, width);
      }
      return row;
    }
    const main = fork([0, 0.058, 0], [0.92, 12, -1.162], 6, 1.13);
    for (const i of [6, 10, 16, 21, 29, 42, 50]) {
      const b = main[i],
        angle = random() * 2 * PI;
      const len = 0.46 + random() * 1.32;
      const a = [b[0] + sin(angle) * len, max(0.08, b[1] - len * 1.47), b[2] + cos(angle) * len];
      fork(a, b, 4, len * 0.4, 1);
    }
    for (let i = 0; i < 93; i++) {
      const crown = i > 45,
        angle = random();
      const launch = [1.78 + random() * 4.43, 1.54 + random() * 4.91, random() * 0.079];
      const width = 0.042 + random() * 0.083;
      for (const side of [0, 1]) sample([0, side, 0], [0, 0, 1], side, angle, crown ? 3 : 2, width, launch);
    }
    for (const [k, d, n] of [
      ["position", points, 3],
      ["along", tangents, 3],
      ["stroke", attrs, 4],
      ["launch", motion, 3],
    ])
      geo.setAttribute(k, new T.Float32BufferAttribute(d, n));
    geo.setIndex(tri);
    const u = { pulse: { value: new T.Vector4() }, linked: { value: 0 } };
    const effect = drawable(geo, arcVertex, arcFragment, u, 6, "Fork and recoil");
    effect.material.blending = T.AdditiveBlending;
    return effect;
  }
  function build(root, id) {
    const disc = dial(),
      arc = bolts(id);
    const base = new T.Group();
    base.name = "Thunderhead";
    base.add(disc, arc);
    root.add(base);
    return { base, disc, arc };
  }
  // The knight already carries a warm point light. For one short
  // discharge, borrow it for the cold reflection in steel and wet ground.
  // This never changes the sky exposure or the number of lit programs.
  const cold = new T.Color(0x83dcff);
  const brass = new T.Color(0xffbd70);
  const gleam = new T.Vector3();
  function returnLight(view, b, t, boundToFoe) {
    const v = view.light;
    if (!v || t.flash < 0 || view.feedback === 0 || view.feedback === false) return;
    const returnWave = t.ring && t.wave >= 0;
    const age = returnWave ? t.wave : t.flash;
    const power = Math.min(1, age / 0.066) * (1 - bound((age - 0.087) / 0.31)) ** 1.64;
    if (!(power > 0)) return;
    const glow = (view.feedback === 2 ? 26 : 17) * power * (returnWave ? 0.46 : 1);
    // The first bright point is high on the bolt. It drops to the ground
    // as the coloured edge of the stroke dies into scattered sparks.
    gleam.set(b.x + 0.32, 0.91 + 1.61 * Math.exp(-age * 8), b.z + 0.38);
    v.position.lerp(gleam, power);
    v.color.lerp(boundToFoe || !returnWave ? cold : brass, power);
    v.intensity = Math.max(v.intensity, 3.6 + glow);
  }
  function step(view, root, hunt, flash = true) {
    const b = hunt?.storm?.pulse;
    if (!b) {
      if (root.userData.tempest) root.userData.tempest.base.visible = false;
      return;
    }
    const t = S.phase(hunt);
    const { base, disc, arc } = (root.userData.tempest ??= build(root, hunt.id));
    const reduced = view.feedback === 0 || view.feedback === false;
    base.visible = t.wave < 0.455;
    disc.visible = t.wave < 0.38;
    if (disc.visible) disc.userData.set(b, t, reduced);
    arc.visible =
      !reduced && ((t.flash >= 0 && t.flash < 0.452) || (t.ring && t.wave >= 0 && t.wave < 0.452));
    if (!arc.visible) return;
    arc.position.set(b.x, 0, b.z);
    // Reuse the same bolt but vary its lean with every strike. Stopping
    // time also stops the bolt, even if the camera continues to move.
    arc.rotation.y = (hunt.storm.calls - 1) * 2.39996323 + 1.29 * hunt.id;
    const linked = hunt.storm.last?.at >= b.hit;
    if (flash) returnLight(view, b, t, linked);
    const m = arc.material.uniforms;
    m.pulse.value.set(t.flash, t.ring ? t.wave : -2, S.inside, 0);
    m.linked.value = +linked;
  }
  return { step };
})();
