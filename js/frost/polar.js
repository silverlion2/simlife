"use strict";
// A warning is expressed in the exact deck coordinates tested by
// FrostCanto.resolve. No screen-space circles or estimated travel speeds.
Art.polarFields = (() => {
  const { T, pi, tau, Form, lit, alloy } = Art,
    C = FrostCanto;
  const { min, max, cos, sin } = Math;
  const sat = (x) => min(1, max(0, x));
  const vertex = `
    varying vec2 deck;
    void main(){
      vec4 world=modelMatrix*vec4(position,1.);
      deck=world.xz;
      gl_Position=projectionMatrix*viewMatrix*world;
    }`;
  const fragment = `
    varying vec2 deck;
    uniform vec2 start,heading,lockAt;
    uniform float mode,age,travel,wind,aim,r,goal,power,reach;
    const vec3 red=vec3(1.,.084,.027);
    const vec3 orange=vec3(1.,.37,.043);
    const vec3 ivory=vec3(1.,.921,.54);
    const vec3 green=vec3(.034,.913,.65);
    const vec3 sea=vec3(.063,.572,1.);
    const float turn=6.2831853;
    float ink(float d,float w){
      float aa=max(.007,fwidth(d));
      return 1.-smoothstep(w-aa*.58,w+aa*.76,abs(d));
    }
    float flare(float d,float w){return exp2(-abs(d)*w);}
    float arrow(vec2 st,float stepSize){
      float d=fract((st.y + .62*abs(st.x)-age*2.871)/stepSize +.5)-.5;
      return ink(d,.043)*(1.-smoothstep(.24,.631,abs(st.x)));
    }
    void main(){
      vec2 v=deck-start;
      float d=length(v), a=atan(v.x,v.y);
      vec2 side=vec2(heading.y,-heading.x);
      vec2 st=vec2(dot(side,v),dot(heading,v));
      vec2 pole=vec2(dot(side,deck-lockAt),dot(heading,deck-lockAt));
      float commit=step(aim,age);
      float firing=step(wind,age);
      float flash=1.-smoothstep(0.,.154,abs(age-aim));
      float pulse=.711+.246*cos(age*11.);
      vec3 core=mix(orange,red,commit);
      vec3 c=vec3(0.);
      float alpha=0.;
      if(mode < .5){
        // A high-contrast herringbone stripe follows the lock's shadow.
        // Begin 10 cm past the anchor. The highlighted edge is safe.
        float lip=abs(pole.x)-1.74;
        float shade=step(.1,pole.y);
        float shelter=shade*step(lip,0.);
        float stripe=arrow(pole,1.533);
        float band=ink(lip,.045)+.26*flare(lip,6.);
        float seam=ink(abs(pole.x)-1.58,.017);
        c=green*shade*((.17+.076*pulse)*shelter+band+seam*.626)+
          vec3(.674,.997,.832)*shelter*(stripe*.857+ink(lip,.019));
        float line=st.y-travel;
        float ahead=smoothstep(-.31,.15,line);
        float edge=ink(abs(line)-r,.057)+.91*flare(abs(line)-r,7.);
        float teeth=arrow(vec2(mod(st.x+1.67,3.34)-1.67,st.y),2.366);
        float warning=.089+.17*teeth+.25*ink(st.y-2.,.026);
        c+=(1.-shelter)*(ahead*warning*orange*(1.-.84*firing)+
            firing*(core*(edge+.641*flare(line,2.67))+ivory*.864*ink(line-r,.032)));
        alpha=.261*shelter+.168*ahead;
      } else if(mode < 1.5){
        if(st.y<0.||st.y>reach+.18)discard;
        float across=abs(st.x);
        float edge=ink(across-r,.044);
        // Alignment is a marker on the target. Never paint the exposed
        // length of the line as a safe floor.
        vec3 tone=core;
        float latch=goal*ink(st.y-reach+.32,.109)*ink(across-r,.244);
        float targeted=step(across,r);
        float crossbar=ink(mod(st.y+.386,1.378)-.689,.037);
        float pace=arrow(st,1.39);
        c=tone*(edge+targeted*(.153+commit*.097)+.372*flare(across-r,6.22)+.481*pace)
          +ivory*(.727*ink(st.x,.019)+.516*edge*commit+
            .758*crossbar*ink(across-r,.14)+targeted*.737*flash);
        c+=latch*green*1.39;
        if(firing>.5) c*=.279+1.717*flare(st.y-travel,1.013);
        alpha=.27*targeted;
      } else if(mode<2.5) {
        float left=clamp((wind-age)/max(.1,wind-aim),0.,1.);
        float h=abs(d-r);
        float dial=mod((a+.13*age)*18./turn+.5,1.)-.5;
        float ticks=ink(d-r+.184,.078)*ink(dial,.072);
        float notch=abs(fract(4.*a/turn+.5)-.5);
        float compass=ink(abs(d-r)-.36,.041)*ink(notch,.042);
        float inner=ink(d-r*(1.-left),.064)*commit;
        float field=step(d,r);
        float gradient=pow(clamp(d/r,.0,1.),2.);
        c=core*(field*(.118+.143*gradient+.114*pulse)+.817*flare(h,4.68)+ticks)+
          ivory*(ink(h,.042)+compass+inner+.317*goal*ink(d-r+.311,.03)+
          field*(flash*.224+firing*.514));
        c+=goal*green*(ink(length(deck-lockAt)-1.14,.044)+.336*flare(length(deck-lockAt)-1.146,5.));
        c+=orange*field*(ink(d-.317,.048)+ink(min(abs(v.x),abs(v.y)),.022)*ink(d-.64,.237));
        alpha=.417*field;
      } else {
        float phase=clamp(age/wind,0.,1.);
        float rad=mix(.319+1.234*phase,travel,firing);
        float outer=abs(d-rad);
        float teeth=ink(mod((a+.12*age)*24./turn+.5,1.)-.5,.137);
        c=core*(.19*step(outer,r)+flare(outer,3.)+.531*ink(outer-r,.051))
          +ivory*(ink(outer,.062)+teeth*ink(outer-r,.089));
        c+=sea*.197*flare(d-2.861,3.)*(1.-firing);
        alpha=step(outer,r)*.37;
      }
      float fade=1.-smoothstep(9.03,9.25,length(deck));
      float light=max(c.r,max(c.g,c.b));
      float presence=clamp(light*1.673+alpha,.0,.94)*power*fade;
      if(presence<.016)discard;
      gl_FragColor=vec4(c*(1.42-.521*min(1.,light)),presence);
      #include <colorspace_fragment>
    }`;
  function floor(root, p) {
    const u = {
      mode: { value: p.kind },
      start: { value: new T.Vector2() },
      heading: { value: new T.Vector2() },
      lockAt: { value: new T.Vector2() },
      travel: { value: 0 },
      age: { value: 0 },
      wind: { value: p.wind },
      aim: { value: p.aim },
      r: { value: p.r },
      goal: { value: 0 },
      power: { value: 1 },
      reach: { value: 21.4 },
    };
    const mat = new T.ShaderMaterial({
      uniforms: u,
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: false,
    });
    const plane = new T.Mesh(new T.PlaneGeometry(18.6, 18.6), mat);
    plane.rotation.x = -pi / 2;
    plane.position.y = 0.144;
    plane.renderOrder = 4;
    root.add(plane);
    return (e, travel, age, aimed) => {
      u.start.value.set(p.x, p.z);
      u.heading.value.set(p.dx, p.dz);
      u.lockAt.value.set(e.x, e.z);
      u.age.value = age;
      u.travel.value = travel;
      u.power.value =
        (p.spent && p.kind === 1 ? 0.271 : 1) *
        min(1, age * 7.33 + 0.179) *
        sat((p.wind + p.flight + 0.045 - age) * 9.7);
      u.goal.value = +aimed;
      u.reach.value = aimed && p.kind === 1 ? C.along(p, e) : 21.4;
    };
  }
  function crest(parent, p) {
    const u = {
      time: { value: 0 },
      vis: { value: 1 },
      lockAt: { value: new T.Vector2() },
      heading: { value: p.dz },
    };
    // Bend the forward face over itself near the lip. Foam speeds up
    // at the top. Clear water divides on the leeward side of the post.
    const mat = new T.ShaderMaterial({
      uniforms: u,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      vertexShader: `
        varying vec2 st;
        varying float crest;
        varying vec2 deck;
        uniform float time;
        uniform vec2 lockAt;
        uniform float heading;
        void main(){
          float x=position.x,h=uv.y;
          st=vec2(x,h);
          crest=.5+.21*sin(x*4.77-time*8.285)+.13*sin(x*7.288+time*14.36)+.118*sin(x*21.6-time*22.);
          vec4 p=modelMatrix*vec4(x,.07,0.,1.);
          deck=p.xz;
          float hollow=smoothstep(.01,.35,heading*(p.z-lockAt.y))*(1.-smoothstep(1.63,1.881,abs(p.x-lockAt.x)));
          float curl=sin(h*2.29);
          p.z+=heading*(.41*cos(h*5.084)+.127*h+.09*sin(x*4.+time*2.9));
          p.y+=curl*(.733+crest*.67)*(1.-hollow*.947);
          gl_Position=projectionMatrix*viewMatrix*p;
        }`,
      fragmentShader: `
        varying vec2 st;
        varying float crest;
        varying vec2 deck;
        uniform float vis,time,heading;
        uniform vec2 lockAt;
        void main(){
          float h=st.y;
          float mask=1.-smoothstep(9.236,9.51,length(deck));
          float spray=sin(st.x*43.3+time*1.47+sin(h*12.45-time*7.9)*3.);
          float rim=smoothstep(.59,.714,h+crest*.131+spray*.087);
          float gap=step(.1,heading*(deck.y-lockAt.y))*step(abs(deck.x-lockAt.x),1.74);
          vec3 c=mix(vec3(.028,.279,.563),vec3(.087,.864,.944),h);
          c=mix(c,vec3(.943,1.,1.),rim);
          gl_FragColor=vec4(c,vis*mask*(.484+.282*rim+.084*spray)*(1.-gap*.949));
          #include <colorspace_fragment>
        }`,
    });
    const lip = new T.Mesh(new T.PlaneGeometry(19.4, 1, 116, 10), mat);
    lip.renderOrder = 5;
    parent.add(lip);
    return (e, d, t) => {
      lip.visible = d > 0;
      u.time.value = t;
      u.vis.value = sat((21.4 - d) * 0.79);
      u.lockAt.value.set(e.x, e.z);
      lip.position.z = p.z + p.dz * d;
    };
  }
  function harpoon(parent, p) {
    const f = new Form(),
      dart = alloy(0xeab477),
      hot = lit(0xff7337);
    f.beam(dart, [0, 0, -1.638], [0, 0, 0], 0.126, 0.126, true);
    f.tip(dart, 0, 0, -0.22, 0.389, 0.604, 0.375, pi / 2);
    f.rock(lit(0xffe6b4), 0, 0, -0.091, 0.267, 0.273, 0.429);
    for (let i = 0; i < 4; i++) {
      const a = i * pi * 0.5;
      const l = [0.245 * sin(a), 0.245 * cos(a), -0.515];
      f.beam(hot, l, [0, 0, -0.067], 0.068);
      f.tip(hot, 0.119 * sin(a), 0.119 * cos(a), -1.472, 0.151, 0.616, 0.136, -pi / 2);
    }
    f.glow(0, 0, -0.171, 0xff9229, 1.91, 0.935);
    const bolt = f.bake();
    parent.add(bolt);
    return (e, d, t, aimed) => {
      bolt.visible = d > 0 && !p.spent && (!aimed || d <= C.along(p, e));
      if (!bolt.visible) return;
      bolt.position.set(p.x + d * p.dx, 1.817 - 0.819 * sat(d / 10.7), p.z + d * p.dz);
      bolt.rotation.set(0.073, Math.atan2(p.dx, p.dz), t * 7.77, "YXZ");
    };
  }
  function thunder(parent, p) {
    const f = new Form(),
      rng = Art.random(331),
      blue = lit(0x79baff),
      star = lit(0xecffff),
      rim = lit(0x7772ec);
    for (let j = 0; j < 4; j++) {
      const path = [],
        small = [];
      let x = 0,
        z = 0;
      for (let k = 0; k < 15; k++) {
        const w = (j ? 0.042 : 0.086) * (1 - k / 21);
        path.push([x, k * 0.876, z, w]);
        small.push([x + 0.07, k * 0.876, z - 0.12, w * 0.517]);
        x += (rng() - 0.5) * (j ? 0.893 : 0.593);
        z += (rng() - 0.5) * 0.987;
        if (k % 4 === 0) f.glow(x, k * 0.876, z, 0x6494ff, 3.102, j ? 0.279 : 0.815);
      }
      f.sweep(j ? blue : star, path, 5);
      f.sweep(rim, small, 5);
    }
    const fork = f.bake();
    parent.add(fork);
    const target = new Form();
    for (let i = 0; i < 5; i++) {
      const a = (tau * i) / 5;
      target.tip(lit(0xffab4b), 1.084 * sin(a), 0.449, 1.084 * cos(a), 0.135, 0.652, 0.142, pi);
    }
    target.glow(0, 0.298, 0, 0xff7c38, 1.093, 0.674);
    const ring = target.bake();
    parent.add(ring);
    return (e, d, t) => {
      fork.visible = p.age >= p.wind;
      ring.visible = !fork.visible;
      if (fork.visible) {
        fork.position.set(p.x, 0.124, p.z);
        fork.rotation.y = Math.floor(t * 31.31) * 0.833;
        fork.scale.setScalar(0.004 + sat(1 - d / 21.4));
      } else {
        ring.position.set(p.x, -0.047, p.z);
        ring.rotation.y = t * 2.135;
        const scale = 0.76 + 1.66 * (1 - sat((p.age - p.aim) / (p.wind - p.aim)));
        ring.scale.set(scale, 1, scale);
      }
    };
  }
  function cast(p) {
    const obj = new T.Group(),
      plan = floor(obj, p),
      air = [crest, harpoon, thunder][p.kind]?.(obj, p);
    obj.userData.advance = (t, e) => {
      const aimed = C.aimed(p, e),
        d = C.position(p);
      plan(e, d, p.age, aimed);
      air?.(e, d, t, aimed);
    };
    return obj;
  }
  function fields(parent) {
    const active = new Map();
    return (t, c, e) => {
      for (const [p, o] of active) {
        if (!e || !c.attacks.includes(p)) {
          Art.release(o);
          active.delete(p);
        }
      }
      if (!e) return;
      for (const p of c.attacks) {
        if (p.age < 0) continue;
        if (!active.has(p)) {
          const out = cast(p);
          active.set(p, out);
          parent.add(out);
        }
        active.get(p).userData.advance(t, e);
      }
    };
  }
  return { fields };
})();
