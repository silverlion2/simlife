"use strict";
// The reflected knight owns a second set of joints. Reuse it across
// attacks, but never borrow mutable buffers or a weapon from the active
// character. The compact depth pass keeps overlapping plates translucent
// as a whole, without a jumble of glowing faces under the breastplate.
Art.aftercast = (() => {
  const { T } = Art;
  const { sin, cos, PI, max, min } = Math;
  const P = FrostPrism,
    F = FrostFacets,
    { clamp } = F,
    ease = Art.boarding.ease;
  const cast = { frost: 1, meteor: 2, chain: 3 };
  const glint = `
    varying vec3 direction,surface,local;
    varying float seam;
    #ifdef ARM
      attribute float finish;
    #endif
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      direction=-p.xyz;
      surface=normalMatrix*normal;
      local=position;
      seam=0.;
      #ifdef ARM
        seam=step(.7,finish);
      #endif
      gl_Position=projectionMatrix*p;
    }
 `;
  const silver = `
    varying vec3 direction,surface,local;
    varying float seam;
    uniform vec3 shade,sheen;
    uniform float t,energy,strength;
    void main(){
       vec3 n=normalize(surface);
       vec3 d=isOrthographic?vec3(0.,0.,1.):normalize(direction);
       float incidence=abs(dot(n,d));
       float outline=pow(1.-clamp(incidence,0.,1.),2.);
       float lambert=.5+.5*dot(n,normalize(vec3(.461,.843,.316)));
       float mark=local.y+.173*local.z+.227*local.x;
       float pulse=smoothstep(.897,1.,sin(mark*9.081-6.1*t));
       float sky=pow(max(0.,dot(reflect(-d,n),normalize(vec3(.117,.729,.559)))),12.);
       vec3 ink=mix(shade*vec3(.37,.35,.65),shade*1.37,.274*seam+lambert*.713);
       ink=mix(ink,sheen,energy*.281+.251*pulse);
       ink+=vec3(.921,.877,1.)*(outline*.914+sky*seam*.689+.257*energy);
       float alpha=strength*(.528+.327*outline+.14*lambert+.071*pulse+.082*energy);
       gl_FragColor=vec4(ink,min(.981,alpha));
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
    }
 `;
  function reflections(target, source, armour, uniforms) {
    const depth = new T.MeshBasicMaterial({
      colorWrite: false,
      transparent: true,
      side: armour ? T.FrontSide : T.DoubleSide,
      forceSinglePass: true,
      depthWrite: true,
    });
    const color = new T.ShaderMaterial({
      uniforms,
      defines: armour ? { ARM: 1 } : {},
      vertexShader: glint,
      fragmentShader: silver,
      side: armour ? T.FrontSide : T.DoubleSide,
      transparent: true,
      depthWrite: false,
      forceSinglePass: true,
    });
    // Use the identical position expression for both depth and colour.
    // Small driver-specific rounding differences are visible along the rim.
    depth.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <project_vertex>",
        "vec4 mvPosition = modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition;",
      );
    };
    depth.customProgramCacheKey = () => "fr-return-depth-1";
    const pieces = [depth, color].map((mat, i) => {
      const mesh = new T.Mesh(source.geometry, mat);
      mesh.matrixAutoUpdate = false;
      mesh.renderOrder = 5 + i;
      mesh.name = [armour ? "Silver harness" : "Silver tail", i ? "plate" : "depth"].join(" ");
      mesh.userData.surfaceCopy = source;
      mesh.raycast = () => {};
      target.add(mesh);
      return mesh;
    });
    return () => {
      for (const o of pieces) {
        o.matrix.copy(source.matrixWorld);
        o.matrixWorldNeedsUpdate = true;
      }
    };
  }
  function gesture(a) {
    const q = a.sample,
      m = a.shape,
      u = P.progress(a);
    const time = a.t - a.wait - a.tell;
    const returning = !!a.returning;
    const prep = ease(clamp(1 + time / min(0.449, a.tell)));
    const reach = ease(u),
      recover = ease((time - a.duration) / 0.19);
    // A second horizontal cut is a genuine backhand. The reflected
    // figure remains at the launch point of a returning projectile.
    const angle = a.angle + (returning && m.form === "line" ? PI : 0);
    const lead = q.style === "fan" ? 0.174 : q.style === "disk" ? 0.036 : 0.153;
    const stand = F.polar(a.stand, angle, lead * sin(PI * u) * (1 - recover));
    const combo = returning && m.form === "fan" ? (q.combo === 0 ? 1 : 0) : q.combo;
    const unit = { ...stand, angle, walk: 0, combo, cast: 0, dash: 0, stun: 0, swing: 0 };
    const h = cast[q.source];
    if (h) {
      unit.cast = h;
      unit.spell = {
        id: h,
        opening: prep,
        level: q.heavy ? 0.744 : 0.211,
        age: clamp(time / a.duration) * 0.254 + 0.066 * recover,
      };
    } else if (FrostBallistics.ranged(q.i)) {
      const draw = prep * (1 - ease(u * 6.11));
      const action = q.source === "collapse" || q.source === "salvo";
      unit.action = {
        id: q.i,
        guard: 0,
        recoil: 0,
        held: action && time < 0,
        weight: prep,
        strike: action && time >= 0 ? 1 - reach : 0,
        drawing: draw,
      };
      unit.swing = time < 0 ? 0 : 0.32 * (1 - reach);
    } else {
      const cut = FrostMelee.timeline(q.i, combo);
      const low = max(0.005, cut.wind - 0.943 * cut.half);
      const high = min(cut.life - 0.041, cut.wind + cut.half);
      const age = low * prep + (high - low) * u + (cut.life - high) * recover;
      unit.showCut = true;
      unit.cut = { ...cut, age, angle, branch: 0, fixture: null, crossing: null };
    }
    return unit;
  }
  function create(view, parent) {
    const root = new T.Group();
    root.name = "Reflection of a landed attack";
    root.visible = false;
    parent.add(root);
    let armour = null,
      key = "",
      apply = null,
      source = null;
    const uniforms = {
      strength: { value: 0 },
      energy: { value: 0 },
      t: { value: 0 },
      shade: { value: new T.Color() },
      sheen: { value: new T.Color() },
    };
    function fit(equip) {
      const id = view.armsKey(equip);
      if (source && id === key) return;
      if (armour) Art.release(armour);
      key = id;
      source = view.forgeKnight(equip);
      source.visible = false;
      armour = new T.Group();
      armour.add(source);
      root.add(armour);
      const stage = reflections(armour, source.userData.hitSurface.draw, true, uniforms);
      let cloth = null;
      source.traverse((o) => {
        if (o.isMesh && o.userData.fly) cloth = reflections(armour, o, false, uniforms);
      });
      apply = () => {
        stage();
        cloth?.();
      };
    }
    // Prepare the first costume during entry. Re-assembly is needed only
    // if a different weapon actually lands the first hit of the next cycle.
    fit(view.game.s.equip);
    function step(a, t, reduced) {
      root.visible = !!a?.locked;
      if (!root.visible) return;
      fit(a.equip);
      const u = gesture(a),
        dt = a.t - a.wait - a.tell;
      source.userData.pose(u, t);
      apply();
      const green = a.lit >= 0;
      uniforms.shade.value.setHex(green ? 0x29b89d : a.returning ? 0xdd3a76 : 0x8540db);
      uniforms.sheen.value.setHex(a.sample.ink);
      const far = F.distance(view.game.h, u);
      const fade = a.returning ? 1 : ease((a.t - a.wait) / 0.163);
      const tail = 1 - ease((dt - a.duration) / 0.179);
      uniforms.strength.value = fade * tail * clamp(0.45 + far * 0.327, 0.337, 0.959);
      uniforms.t.value = reduced ? 0 : t;
      uniforms.energy.value = (reduced ? 0.143 : 0.643) * sin(P.progress(a) * PI);
      root.visible = uniforms.strength.value > 0.035;
    }
    return {
      root,
      step,
      fit,
      get actor() {
        return source;
      },
      uniforms,
    };
  }
  return { create, gesture };
})();
