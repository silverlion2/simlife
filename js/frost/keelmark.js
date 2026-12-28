"use strict";
// A floor ribbon drawn from the remaining portion of the actual stroke.
// One strip covers the width of the hero's capsule plus the moving head.
// Round caps terminate at the first obstruction, or at the end of flight.
Art.keelmark = (() => {
  const { T } = Art;
  const F = FrostFlail;
  const { max, min, hypot, sqrt } = Math;
  const { clamp } = F;
  const tint = [0xe44723, 0xd32b21, 0xe9421c, 0xf17824, 0xff6937, 0x34ddbc];
  const vertexShader = `
    attribute vec3 passage;
    varying vec3 v;
    void main() {
      v=passage;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`;
  const fragmentShader = `
    uniform vec3 tint;
    uniform float clock, span, tension, fixedLine, fold;
    varying vec3 v;
    void main() {
      float x=v.x, y=abs(v.y);
      float end=max(0.,max(-x,x-span));
      float r=length(vec2(end/max(.02,v.z),y));
      float aa=max(.021,.584*fwidth(r));
      float mask=1.-smoothstep(.978-aa,.978+aa,r);
      float rib=1.-smoothstep(.028,.049+aa,abs(r-.903));
      float gold=1.-smoothstep(.006,.019+aa,abs(r-.789));
      float f=x-.846*clock;
      float dart=abs(fract((f+.443*y)/1.209)-.5);
      float arrow=(1.-smoothstep(.026,.044+aa,dart))*(1.-smoothstep(.317,.43,y));
      float gate=step(.021,x)*step(x,span-.042);
      float crossing=abs(fract(1.4*f)-.5);
      float seam=.5+.5*cos((y*4.83-8.12*x)+clock*1.571);
      float band=exp(-9.*abs(x-tension*max(.032,span)));
      float bright=mix(.34+.59*step(.221,crossing),1.,fixedLine);
      float ring=smoothstep(.017,.049+aa,abs(r-(.33+.571*tension)));
      float line=(1.-smoothstep(.009,.024+aa,y))*.442*gate;
      float glow=.246+.179*seam+.325*band+.171*(1.-ring)*fold;
      vec3 paint=tint*(.341+.41*glow+.091*band);
      float trim=bright*(rib+.461*gold)+.877*arrow*gate+line+.22*band;
      trim+=fold*(1.-ring)*.34;
      paint=mix(paint,sqrt(tint)*1.77+vec3(.197,.111,.037),clamp(trim,0.,1.));
      gl_FragColor=vec4(paint,mask*clamp(.166+.21*glow+.693*trim,0.,.968));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  function geometry() {
    const geo = new T.BufferGeometry();
    for (const name of ["position","passage"])
      geo.setAttribute(name,new T.BufferAttribute(new Float32Array(128 * 3),3).setUsage(T.DynamicDrawUsage));
    const index = [];
    for (let j = 2; j < 128; j += 2) index.push(j-2,j-1,j,j-1,j+1,j);
    geo.setIndex(index);
    return geo;
  }
  function radius(leg, p) {
    if (leg.id === 5) return .169; // friendly line of a deflected head
    const dy = p.y - clamp(p.y,F.body.low,F.body.high);
    const r = leg.radius + F.body.r;
    return sqrt(max(0,r*r-dy*dy));
  }
  function route(leg, first, last) {
    const pts = [F.pos(leg,first)];
    // The last half-metre of an overhead stroke drops almost vertically.
    // The collision silhouette at the far end contains the earlier caps.
    const fall = leg.id === 2;
    if (!fall) for (let j=1;j+1<leg.points.length;j++) {
      const t = leg.t + leg.step*j;
      if (t>first+1e-6 && t<last-1e-6) pts.push(leg.points[j]);
    }
    const tip = F.pos(leg,last);
    if (fall) {
      const d = leg.end-leg.t;
      // Find the furthest point on the body-height part of the descent.
      // No warning is projected under the high, harmless rising arc.
      let start = tip;
      for (let j=1;j<=16;j++){
        const p = F.pos(leg, max(first, last - j*d*.021));
        if (p.y > F.body.high) break;
        start = p;
      }
      pts[0]=start;
    }
    if (F.distance(tip,pts.at(-1))>.0001) pts.push(tip);
    return pts;
  }
  function write(geo, leg, first, last) {
    const pts = route(leg,first,last);
    const { position, passage } = geo.attributes;
    let i = 0, dist = 0;
    for (let j=0;j<pts.length;j++) {
      const p=pts[j], a=pts[j-1]||p, b=pts[j+1]||p;
      dist += F.distance(a,p);
      const length = hypot(b.x-a.x,b.z-a.z);
      const dx=length ? (b.x-a.x)/length : 0, dz=length ? (b.z-a.z)/length : 1;
      const width = max(.002,radius(leg,p));
      function row(end) {
        for(const d of [-1,1]){
          position.setXYZ(i,p.x+dx*end+dz*width*d,.024,p.z+dz*end-dx*width*d);
          passage.setXYZ(i++,dist+end,d,width);
        }
      }
      if (!j) row(-width);
      row(0);
      if (j===pts.length-1) row(width);
    }
    geo.setDrawRange(0,(i-2)*3);
    position.needsUpdate = passage.needsUpdate = true;
    return dist;
  }
  function current(a) {
    if (!a) return null;
    if (a.rebound) return a.rebound;
    return a.legs.find((leg) => !leg.touched && leg.end > a.t && (!a.stop || a.stop.t >= leg.t));
  }
  function create(root) {
    const uniforms = {
      tint: { value: new T.Color() }, clock: { value: 0 }, span: { value: 0 },
      fixedLine: { value: 0 }, tension:{value:0}, fold:{value:0},
    };
    const geo=geometry();
    const mesh=new T.Mesh(geo,new T.ShaderMaterial({
      uniforms, vertexShader, fragmentShader, side:T.DoubleSide, transparent:true, depthWrite:false,
    }));
    mesh.renderOrder=2;
    mesh.frustumCulled=mesh.visible=false;
    mesh.material.forceSinglePass = true;
    mesh.name = "未过身的锤路";
    mesh.raycast = () => {};
    root.add(mesh);
    let old=null, time=-1;
    return (a, reduced) => {
      const leg=current(a);
      if(!leg) { mesh.visible=false; return; }
      const last=leg===a.stop?.leg ? a.stop.t : leg.end;
      const first=max(a.t,leg.t);
      mesh.visible=last>=first;
      if(!mesh.visible)return;
      if(old!==leg || time!==first) {
        uniforms.span.value=write(geo,leg,first,last);
        old=leg; time=first;
      }
      const fixed=a.t>=a.track;
      const u=leg===a.legs[0] ? a.t/a.wind : a.rebound ? 1 : (a.t-a.legs[0].end)/(leg.t-a.legs[0].end);
      uniforms.tint.value.setHex(fixed ? tint[leg.id] : 0xf28e3c);
      uniforms.fixedLine.value=Number(fixed);
      uniforms.tension.value=clamp(u);
      uniforms.clock.value=reduced ? 0 : a.t;
      uniforms.fold.value=Number(leg.id===2);
    };
  }
  return { write, geometry, current, create };
})();
