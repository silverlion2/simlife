"use strict";
// Distance-to-edge warnings. The coloured body is the weapon. A fine outer
// stitch includes the radius of the player's boot. Both moving and returning
// edges use the measured travel from FrostFacets.edge().
Art.facetTrace = (() => {
  const { T, pi } = Art,
    F = FrostFacets,
    R = FrostPrism;
  const { max, min, abs, cos, sin, hypot } = Math;
  const colors = [
    [0x4e1014, 0xf52c22, 0xffce79],
    [0x310c4c, 0xd666f4, 0xffdeff],
    [0x063d36, 0x35e1ac, 0xffe0a6],
    [0x4c1533, 0xff4984, 0xffdfcd],
  ];
  const vertex = `
   varying vec2 floorAt;
   void main(){
     vec4 p=modelMatrix*vec4(position,1.);
     floorAt=p.xz;
     gl_Position=projectionMatrix*viewMatrix*p;
   }
 `;
  const ink = `
  varying vec2 floorAt;
  uniform vec2 origin,front;
  uniform vec4 path;
  uniform vec3 deep,bright,blade;
  uniform float boot,prep,motion,which,tail,spin,warning,opacity;
  const float TAU=6.283185307;
  float lineGap(vec2 p, vec2 d, float reach){
    return length(p-d*clamp(dot(p,d),0.,reach));
  }
  // p.x is the tangent, p.y points along the attack.
  float fanGap(vec2 p,float r,float halfTurn){
    float a=abs(atan(p.x,p.y));
    if(a<halfTurn)return length(p)-r;
    return lineGap(vec2(abs(p.x),p.y),vec2(sin(halfTurn),cos(halfTurn)),r);
  }
  void main(){
    if(length(floorAt)>10.433)discard;
    vec2 v=floorAt-origin;
    vec2 p=vec2(dot(v,vec2(front.y,-front.x)),dot(v,front));
    float reach=path.x,extent=path.y,splay=path.z,walk=path.w;
    float d=length(p),gap,moved,nose;
    float a=atan(p.x,p.y);
    float u=length(p)/max(.1,reach);
    float place=0.;
    float lead=tail<0.?prep:walk;
    float rune=0.;
    float limit=1.;
    if(which<.5){
      // Ballistic: the projectile has a real leading length.
      float w=min(reach,.72+extent);
      float x=(reach-w)*walk;
      gap=lineGap(p,vec2(0,1),reach)-extent;
      moved=lineGap(p-vec2(0,x),vec2(0,1),w)-extent;
      nose=p.y/reach;
      place=abs(p.x);
      float chevron=abs(fract((p.y+place*.71)*1.039+.431-motion)-.5);
      rune=(1.-smoothstep(.043,.138,chevron))*(1.-smoothstep(.04,.36,place))*step(.3,p.y)*step(p.y,reach-.24);
    }else if(which<1.5){
      gap=fanGap(p,reach,splay)-extent;
      float angle=spin*(2.*walk-1.)*splay;
      moved=lineGap(p,vec2(sin(angle),cos(angle)),reach)-extent;
      nose=.5+.5*spin*a/max(.01,splay);
      place=d;
      float arrow=abs(fract((spin*a+abs(d-reach*.79)*.16)*3.41-motion)-.5);
      rune=(1.-smoothstep(.049,.169,arrow))*(1.-smoothstep(.03,.39,abs(d-reach*.79)))*step(abs(a),splay-.08);
    }else{
      gap=d-reach-extent;
      moved=which<2.5?d-reach*(.17+.83*walk):abs(d-reach*(1.-walk))-extent;
      nose=which<2.5?u:1.-u;
      place=(which<2.5?1.:-1.)*d;
      float arrow=abs(fract(7.*a/TAU)-.5)*.447+place;
      float sink=abs(fract(arrow*1.61-motion)-.5);
      rune=(1.-smoothstep(.033,.116,sink))*(1.-smoothstep(.04,.57,abs(d-reach*.79)));
    }
    // Edge AA stays a fixed number of pixels from F2 to the photo lens.
    float aa=clamp(fwidth(gap)*.81,.004,.114);
    if(gap>boot+aa+.063)discard;
    float brim=1.-smoothstep(.007,.031+aa,abs(gap));
    float body=1.-smoothstep(-aa,aa,gap);
    float nearby=abs(gap-boot);
    float line=1.-smoothstep(.012,.028+aa,nearby);
    float halo=1.-smoothstep(.021,.221,abs(gap));
    float eta=smoothstep(.462,1.,prep);
    float soFar=1.-smoothstep(lead-.065,lead+.025,nose);
    float hit=step(0.,tail)*(1.-smoothstep(1.,1.09,tail));
    float now=1.-smoothstep(.008,.107+aa,abs(moved));
    float flow=exp2(-11.*abs(nose-lead));
    float sharp=mix(.124+eta*.338,1.,hit);
    vec3 q=mix(deep,bright,.14+eta*.37);
    q=mix(q,bright,.68*halo+.12*soFar);
    q=mix(q,blade,max(brim*(.433+.427*soFar),line*.49));
    q+=blade*(flow*.43+rune*.51);
    float trail=1.-step(.0,tail)*soFar;
    float alpha=(.151+.153*eta+.052*warning)*body+.063*soFar*body;
    alpha+=line*.697+brim*(.577+.315*sharp)+halo*.148;
    alpha+=rune*.31+flow*.193*body;
    alpha*=mix(.49,1.,trail);
    q=mix(q,blade*1.27,now*hit);
    alpha+=hit*(now*.74+(1.-smoothstep(.0,.034,moved))*.31);
    gl_FragColor=vec4(q,clamp(alpha*opacity,0.,1.));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
 `;
  const forms = ["line", "fan", "disk", "tide"];
  function create(copy) {
    const u = {};
    for (const key of ["prep", "motion", "which", "tail", "spin", "warning", "opacity", "boot"])
      u[key] = { value: 0 };
    u.boot.value = F.foot;
    for (const key of ["deep", "bright", "blade"]) u[key] = { value: new T.Color() };
    u.path = { value: new T.Vector4() };
    u.origin = { value: new T.Vector2() };
    u.front = { value: new T.Vector2() };
    const m = new T.ShaderMaterial({
      uniforms: u,
      vertexShader: vertex,
      fragmentShader: ink,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    });
    const mesh = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-pi / 2), m);
    mesh.renderOrder = copy ? 3 : 2;
    mesh.name = copy ? "Borrowed edge" : "Real edge";
    mesh.visible = false;
    function show(a, t, reduced) {
      if (!a?.shape) {
        mesh.visible = false;
        return;
      }
      const s = a.shape;
      const color = colors[!copy ? 0 : a.lit >= 0 ? 2 : a.returning ? 3 : 1];
      u.deep.value.setHex(color[0]);
      u.bright.value.setHex(color[1]);
      u.blade.value.setHex(color[2]);
      const sinA = sin(s.angle),
        cosA = cos(s.angle),
        lead = a.tell || a.wind;
      const span = s.reach,
        extra = s.r + F.foot + 0.327;
      u.origin.value.set(s.x, s.z);
      u.front.value.set(sinA, cosA);
      u.path.value.set(span, s.r, s.half, R.progress(a));
      u.which.value = forms.indexOf(s.form);
      u.tail.value = (a.t - (a.wait || 0) - lead) / a.duration;
      u.prep.value = 1 - R.remaining(a) / lead;
      u.motion.value = reduced ? 0 : t * 0.861;
      u.spin.value = s.turn;
      u.warning.value = reduced ? 0 : sin(12.41 * t) ** 2;
      u.opacity.value =
        F.clamp(1 - ((u.tail.value - 1) * a.duration) / 0.18, 0.021, 1) * (a.contact ? 0.444 : 1);
      mesh.visible = u.opacity.value > 0.033;
      const z = s.form === "line" ? span / 2 : 0;
      const w = z ? 2 * extra : 2 * (span + extra);
      mesh.position.set(s.x + sinA * z, copy ? 0.071 : 0.066, s.z + cosA * z);
      mesh.rotation.y = s.angle;
      mesh.scale.set(w, 1, z ? span + 2 * extra : w);
    }
    return { mesh, show, u };
  }
  return { create, colors };
})();
