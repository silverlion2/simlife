"use strict";
// One clock, centre and angle for the gold opening and the swept impact.
// Clip in the chamber's own frame so the wake never spills into a room
// behind a locked bridge, even when cast from the edge of the octagon.
Art.bellWake = (() => {
  const { T, Form, pi, tau, alloy, lit } = Art;
  const { sin, cos, min, max } = Math;
  const K = FrostKnell;
  const ease = (t) => {
    t = max(0, min(t, 1));
    return t * t * (3 - 2 * t);
  };
  const common = `
 uniform vec2 localBell, bearing;
 uniform float widthCos, both, rim, wave, clock, untilStrike, fade, court, cut, guide;
 varying vec2 deck;
 varying float crest;
 const float pi=3.14159265359;
 `;
  const vertex =
    common +
    `
 void main(){
  #ifdef RAISED
   vec2 polar=position.xz;
   float bounce=0.21+0.055*sin(uv.x*125.6637-8.0*clock)+0.067*sin(uv.x*69.115+11.0*clock);
   vec3 p=vec3(localBell.x+wave*polar.x,0.021+uv.y*bounce*1.41,localBell.y+wave*polar.y);
   crest=uv.y;
  #else
   vec3 p=position;
   crest=0.0;
  #endif
  deck=p.xz;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }
 `;
  const fragment =
    common +
    `
 float strip(float d,float w,float aa){return 1.-smoothstep(w,w+aa,abs(d));}
 void main(){
  vec2 delta=deck-localBell;
  float r=max(0.0001,length(delta));
  vec2 v=delta/r;
  float axial=dot(v,bearing);
  float gap=mix(axial,abs(axial),both);
  float line=(gap-widthCos)*r;
  float trail=wave-r;
  float aa=clamp(fwidth(r),0.009,0.093);
  float side=abs(delta.x*bearing.y-delta.y*bearing.x);
  float aperture=step(0.,line)*step(0.42,r);
  if(max(abs(deck.x),abs(deck.y))>court||abs(deck.x)+abs(deck.y)>cut)discard;
  vec3 hot=vec3(1.,.115,.032);
  vec3 amber=vec3(1.,.675,.149);
  vec3 heart=vec3(1.,.865,.39);
  vec3 ash=vec3(.17,.014,.009);
  #ifdef RAISED
   if(aperture>.5)discard;
   float a=atan(v.x,v.y);
   float sparks=pow(max(0.,sin(a*71.+clock*4.1)*cos(a*23.-clock*17.)),5.);
   float flame=pow(max(0.,1.-crest),1.38)+sparks*smoothstep(0.,.24,crest);
   float edge=strip(crest-.29,.019,.056);
   gl_FragColor=vec4(mix(hot,heart,min(1.,edge+.58*flame+sparks)),min(1.,flame+edge*.37)*fade*(1.-crest));
  #else
   float charging=step(.001,untilStrike);
   // Twin cut lines with punched diamonds. The uninterrupted outside
   // ruling is exactly on the safe bearing used by the swept collision.
   float pulse=.5+.5*cos(6.7*r+clock*8.36);
   float ringlet=abs(fract(r*.947-.127)-.5);
   float bead=abs(ringlet+abs(line-.091)*1.34-.097);
   float chain=strip(bead,.013,aa*.78);
   float rib=strip(line-.091,.008,aa*.55)*(1.-strip(ringlet,.11,aa));
   float verge=strip(line,.011,.011+aa*.406);
   float edge=(.77*verge+.372*rib+chain)*smoothstep(.42,.72,r);
   float halo=strip(line-.022,.024,.114)*.31;
   // Inward-facing chevrons converge at a punched boss. Keep a
   // legible centre even at the distant isometric camera setting.
   float course=fract((r+1.383*clock)*.741);
   float arrow=strip(course-.246-side*.639,.022,aa)*(1.-smoothstep(.136,.284,side));
   float rail=strip(side,.008,aa*.59);
   float direction=aperture*max(arrow,(.33+.29*pulse)*rail);
   float fadeOut=1.-.715*smoothstep(4.23,10.,r);
   float gold=guide*clamp(halo+edge+direction,0.,1.)*fadeOut;
   float pool=1.-smoothstep(1.1,6.8,r);
   float whorl=atan(v.x,v.y);
   // Riveted face of the dial. Long and short teeth point to the
   // origin. Count down with a contracting ring at the strike point.
   float angle=whorl*(12./pi);
   float arc=abs(fract(angle)-.5);
   float tooth=strip(arc,.029,1.55*aa);
   float marks=strip(r-1.324,.078,.041)*tooth;
   float gem=strip(arc*.341+abs(r-1.32)-.069,.018,aa);
   float ruling=.58*strip(r-1.421,.014,aa)+.35*strip(r-1.219,.017,aa);
   float ringing=strip(r-(.64+.951*untilStrike),.024,aa);
   float tell=ruling+.933*ringing+.657*gem+.529*marks;
   float alert=pool*charging*clamp(tell+.038+.043*pulse,0.,1.);
   float front=(1.-charging)*strip(trail,rim,aa);
   float core=(1.-charging)*max(strip(trail+rim-.031,.036,aa),.713*strip(trail,.033,aa));
   float mist=(1.-charging)*.382*strip(trail,.145,.817);
   float power=clamp(alert+.554*front+mist+core,0.,1.);
   vec3 rimCol=mix(ash,hot,min(1.,alert*1.6+front));
   rimCol=mix(rimCol,vec3(1.,.628,.261),core);
   float path=guide*aperture*(.047+.161*pool+.166*front)*fadeOut;
   float shape=power*(1.-aperture)+path;
   vec3 ink=mix(rimCol,amber,aperture);
   vec3 filigree=mix(amber,heart,clamp(.557*chain+.827*direction+.324*pulse,0.,1.));
   gl_FragColor=vec4(mix(ink,filigree,gold),clamp(shape+gold,0.,1.)*fade);
  #endif
  #include <colorspace_fragment>
 }
 `;
  function signal() {
    const d = FrostTrail.half;
    const inputs = {
      localBell: { value: new T.Vector2() },
      bearing: { value: new T.Vector2() },
      widthCos: { value: 0 },
      both: { value: 0 },
      rim: { value: K.rim },
      wave: { value: 0 },
      clock: { value: 0 },
      untilStrike: { value: 0 },
      fade: { value: 0 },
      guide: { value: 0 },
      court: { value: d },
      cut: { value: d * 2 - 1.33 },
    };
    const make = (g, raised) => {
      const m = new T.ShaderMaterial({
        defines: raised ? { RAISED: 1 } : {},
        uniforms: inputs,
        vertexShader: vertex,
        fragmentShader: fragment,
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
      });
      m.forceSinglePass = true;
      const o = new T.Mesh(g, m);
      o.renderOrder = raised ? 6 : 5;
      return o;
    };
    const mark = make(new T.PlaneGeometry(d * 2, d * 2).rotateX(-pi / 2), false);
    const body = make(new T.CylinderGeometry(1, 1, 1, 128, 1, true), true);
    body.geometry.boundingSphere = new T.Sphere(new T.Vector3(), 10);
    mark.add(body);
    const set = (room, w, lead) => {
      const left = w.wind - w.age;
      const angle = K.aperture(w);
      mark.position.set(room.x, 0.047 + 0.006 * w.index, room.z);
      mark.visible = true;
      body.visible = left < 0;
      inputs.localBell.value.set(w.x - room.x, w.z - room.z);
      inputs.bearing.value.set(sin(angle), cos(angle));
      inputs.widthCos.value = cos(w.arc);
      inputs.both.value = +(w.zone === 2);
      inputs.wave.value = K.radius(w);
      inputs.clock.value = w.age;
      inputs.untilStrike.value = max(0, left);
      const after = w.spent ? max(0, w.age - w.contact) : 0;
      inputs.guide.value = Number(w === lead);
      // Keep only the travelling pressure front after impact. The new
      // gold path takes over even during a bell-armour stagger.
      const envelope = w.spent ? 0.545 * (1 - ease(after / 0.287)) : ease(w.age / 0.156);
      inputs.fade.value = envelope * (1 - ease((w.age - w.life + 0.241) / 0.241));
    };
    return { mark, set };
  }
  function guide(z) {
    const f = new Form(),
      c = K.regions[z].tint;
    Art.band(f, lit(0xff6743), 0.907, 0.94, 0.018, 36, 0.095);
    Art.band(f, lit(0xeaa332), 0.979, 0.993, 0.018, 32, 0);
    for (let i = 0; i < 12; i++) {
      const a = (tau * i) / 12;
      f.face(lit(i % 3 ? 0xf99041 : 0xffde8a), [
        Art.polar(0.72, a, 0.022),
        Art.polar(0.87, a - 0.056, 0.022),
        Art.polar(1.07, a, 0.022),
        Art.polar(0.87, a + 0.056, 0.022),
      ]);
    }
    const circle = f.bake();
    circle.add(Art.shadow(1.27, 1.27, 0.718));
    const body = new T.Group(),
      bell = Art.knell.hand({ zone: z });
    bell.rotation.y = 0.12;
    bell.position.y = -0.143;
    body.add(bell);
    const chain = new Form();
    for (let i = 0; i < 6; i++)
      chain.hoop(
        i % 2 ? alloy(0xb38b4b) : alloy(0x9e6336),
        0,
        i * 0.056 + 0.056,
        0,
        0.037,
        0.009,
        0,
        i % 2 ? 1.76 : 0.241,
        0,
        10,
      );
    for (const d of [-1, 1]) {
      const k = Art.hide([0x38432b, 0x842913, 0x413957][z]);
      chain.sweep(
        k,
        [
          [0, 0.133, 0, 0.035],
          [0.153 * d, 0.104, -0.108, 0.043],
          [0.196 * d, -0.061, -0.172, 0.033],
          [0.242 * d, -0.116, -0.396, 0.022],
          [0.221 * d, -0.272, -0.46, 0.003],
        ],
        5,
      );
      chain.rock(lit(c), 0.19 * d, -0.065, -0.168, 0.032, 0.095, 0.019, 0.42, 0.49, 0.411 * d);
    }
    chain.glow(0, 0.381, 0, c, 0.758, 0.682);
    chain.rock(lit(0xffd881), 0, 0.422, 0, 0.079, 0.224, 0.053);
    chain.glow(0, -0.61, 0, 0xf09749, 0.954, 0.624);
    body.add(chain.bake());
    return { circle, body, tongue: bell.userData.tongue };
  }
  function fizz(z) {
    const f = new Form(),
      c = K.regions[z].tint;
    for (let i = 0; i < 24; i++) {
      const a = (tau * i) / 24,
        r = 0.61 + 0.362 * sin(5.9 * i);
      const h = 0.789 + 0.557 * sin(i * 2.632);
      f.rock(lit(i % 5 ? 0xffdf94 : c), ...Art.polar(r, a, h), 0.036, 0.131, 0.023, 0, a, 0.207);
    }
    f.glow(0, 0.251, 0, c, 2.58, 0.749);
    return f.bake();
  }
  return function bellWake(t) {
    const n = t.night,
      root = new T.Group(),
      { circle, body, tongue } = guide(t.region);
    const rings = [signal()];
    if (t.region === 1) rings.push(signal());
    const bloom = fizz(t.region);
    root.add(circle, body, bloom, ...rings.map((r) => r.mark));
    root.userData.advance = (now, hero) => {
      const enter = n.state === "enter";
      const hunt = n.state === "hunt";
      const a = enter ? n.arrival.age / n.arrival.max : 0;
      const up = ease(a),
        swing = (n.hurry ? 0.339 : 0.264) * sin(now * (n.hurry ? 6.324 : 3.57));
      const nearby = Math.hypot(n.x - hero.x, n.z - hero.z) < 23;
      body.visible = circle.visible = nearby && (enter || hunt);
      bloom.visible = false;
      if (body.visible) {
        body.position.set(n.x, 2.215 + 0.109 * sin(now * 4.66) + up * 0.29, n.z);
        body.scale.setScalar(1.655 - 0.74 * up);
        body.rotation.set(0.094 + swing, n.angle + 0.056 * sin(now * 2.61), -0.135 + up * 0.366);
        tongue.rotation.x = -swing;
        circle.position.set(n.x, 0.035, n.z);
        circle.rotation.y = 0.51 * now;
        circle.scale.setScalar(0.81 + 0.42 * up);
        if (enter) {
          const { to } = n.arrival;
          bloom.visible = true;
          bloom.position.set(to.x, 0.019, to.z);
          bloom.rotation.y = now * 0.733;
          bloom.scale.set(1.215 - up * 0.42, 0.285 + up * 1.77, 1.215 - up * 0.42);
        }
      }
      const duel = n.state === "duel" && t.active === n.room;
      if (duel && n.lured && n.owner?.breach > 1.164) {
        const r = ease((1.86 - n.owner.breach) / 0.696);
        bloom.position.set(n.owner.x, 0.046, n.owner.z);
        bloom.visible = true;
        bloom.scale.set(1.085 + 2.3 * r, 1.77 * (1 - r), 1.085 + 2.3 * r);
        bloom.rotation.y = now;
      }
      for (const slot of rings) slot.mark.visible = false;
      if (duel) {
        const lead = K.incoming(n);
        for (const w of n.waves)
          if (w === lead || (w.spent && w.age < w.contact + 0.287))
            rings[w.index].set(t.rooms[n.room], w, lead);
      }
    };
    return root;
  };
})();
