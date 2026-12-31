"use strict";
// The old 86 cm contact circle is also the mouse steering radius. Keep that
// radius and a single ground draw. In a free chase view an unobstructed
// road needs no overlay until the rider gives an order or draws a weapon.
Art.wayneedle = (() => {
  const { T } = Art;
  const vertexShader = `
    varying vec2 floorXZ;
    void main() {
      floorXZ=vec2(position.x,-position.y);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }
  `;
  const fragmentShader = `
    uniform vec3 gilding;
    // XY is a world XZ direction. Z distinguishes a fixed pin from the
    // moving end of the next safe segment. W controls the contact ring.
    uniform vec4 bearing;
    varying vec2 floorXZ;

    float edge(float d,float px) {
      return 1.-smoothstep(-.59*px,.59*px,d);
    }
    void main() {
      vec2 p=floorXZ;
      float r=length(p);
      float px=clamp(fwidth(r),.001,.092);
      float broad=clamp(.46*px,.0145,.031);
      float opacity=bearing.w;
      vec2 axis=abs(p);
      float diagonal=abs(axis.x-axis.y)*.7071;
      float across=min(axis.x,axis.y);
      float diamond=abs(r-.845)+.89*diagonal-.057;
      float side=smoothstep(.036,.072,diagonal);
      float wire=abs(r-.844)-broad*(1.-.35*exp2(-33.*across));
      float thread=max(abs(r-.785)-.0058,max(.152-diagonal,across-.23));
      float plate=edge(wire,px)*side;
      float jewel=edge(diamond,px);
      float brass=max(plate,max(.67*edge(thread,px),jewel));
      float backing=max(edge(wire-.015,px)*side,edge(diamond-.016,px));
      float hollow=edge(diamond+.035,px);
      float rim=mix(.71,.98,smoothstep(.816,.87,r));
      vec3 ink=vec3(.034,.018,.012);
      vec3 gold=mix(gilding*rim,vec3(1.,.875,.499),.44*jewel);
      float alpha=max(backing*.57,brass)*opacity;
      vec3 rgb=mix(ink,gold,brass*(1.-.93*hollow));
      if(bearing.z!=0.) {
        float forward=dot(p,bearing.xy);
        float lateral=dot(p,vec2(bearing.y,-bearing.x));
        float away=abs(lateral);
        float road=step(0.,bearing.z);
        // The route arrow has a forked trailing edge, the pin a closed
        // lozenge. Shape as well as hue carries the distinction.
        float tip=forward + away*1.68 - 1.289;
        float tail=mix(.907+away*.91,1.089-away*.62,road)-forward;
        float arrow=max(max(tip,tail),away-.183);
        float aa=clamp(fwidth(arrow),.002,.115);
        float body=edge(arrow,aa),key=edge(arrow-.036,aa);
        float seam=edge(arrow+.075,aa)*(1.-road);
        vec3 enamel=mix(vec3(.214,1.,.925),vec3(1.,.719,.241),road);
        vec3 lit=mix(enamel,vec3(1.),.51*smoothstep(-aa,aa,lateral));
        vec3 face=mix(ink,lit,body*(1.-seam*.89));
        float strength=abs(bearing.z);
        float trail=1.-smoothstep(.04,.145,abs(r-.85));
        float notch=trail*smoothstep(.70,.93,forward/max(.01,r))*strength;
        alpha*=1.-notch*.675;
        float a=max(body,key*.90)*strength;
        float combined=a+(1.-a)*alpha;
        rgb=mix(rgb,face,a/max(.0001,combined));
        alpha=combined;
      }
      if(alpha<.005)discard;
      gl_FragColor=vec4(rgb,alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `;
  function build() {
    const hue = new T.Color(0xffd47e);
    const material = new T.ShaderMaterial({
      uniforms: { gilding: { value: hue }, bearing: { value: new T.Vector4(0, 0, 0, 0.72) } },
      transparent: true,
      depthWrite: false,
      vertexShader,
      fragmentShader,
    });
    material.color = hue;
    const m = new T.Mesh(new T.RingGeometry(0.675, 1.39, 72), material);
    m.rotation.x = -Math.PI / 2;
    m.name = "驿道指针";
    return m;
  }
  function step(view) {
    const g = view.game,
      r = g.range,
      h = g.h;
    const m = view.ring;
    const v = m.material.uniforms.bearing.value;
    if (r.skiff || r.scout || g.result) {
      m.visible = false;
      v.set(0, 0, 0, 0);
      return;
    }
    const busy = r.anger || r.spoor || g.lock || h.ward > 0 || g.art?.brace?.raised || h.hp <= 0;
    const steering = view.walkPointer?.moving;
    const base = busy || steering ? 0.966 : view.chase ? 0 : 0.756;
    v.set(0, 0, 0, base);
    if (!busy && !steering && (r.active || r.pin)) {
      const leg = r.active && g.target;
      // An unvisited site is represented by its search pin, not its
      // hidden coordinates. Use the same resolution as the paper map.
      const p = leg || FrostReachChart.toPin(g, r.active || r.pin);
      if (p) {
        const x = p.x - h.x,
          z = p.z - h.z;
        const d = Math.hypot(x, z);
        if (d > 0.43) {
          const signal = Math.min(1, (d - 0.43) * 1.45);
          v.set(x / d, z / d, leg ? signal : -signal, Math.max(base, 0.317 * signal));
        }
      }
    }
    m.visible = v.w > 0;
  }
  return { build, step };
})();
