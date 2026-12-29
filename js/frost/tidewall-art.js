"use strict";
// Two draws. The tide bends a ribbon of water over itself. It shares
// exact metres with the low ground light that marks the dry channels.
const FrostTidewallArt = (() => {
  const { T } = Art,
    W = FrostTidewall;
  const shared = `
   uniform float front, halfWidth, channel, channelRadius, notch, notchRadius, clockT, flow, fade;
   float lane(float x){
     return min(abs(x-channel)-channelRadius,abs(x-notch)-notchRadius);
   }
 `;
  const output = `
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 `;
  const floorVS = `
   varying vec2 floorPoint;
   void main(){
     floorPoint = position.xz;
     gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
   }
 `;
  const floorFS =
    shared +
    `
   varying vec2 floorPoint;
   void main(){
     vec2 p=floorPoint;
     float radius=length(p);
     if(radius>10.94)discard;
     float d=lane(p.x);
     float z=p.y-front-halfWidth;
     float strength=1.-smoothstep(10.59,10.94,radius);
     float span=1.-smoothstep(.02,.1,abs(d));
     float light=1.-smoothstep(.02,.091,abs(z));
     float dots=1.-smoothstep(.13,.2,abs(fract(.67*p.y+.07*clockT)-.5));
     float ledge=min(abs(p.x-channel),abs(p.x-notch));
     float tip=abs(mod(p.y-.294*clockT+.762*ledge,2.6)-1.3);
     float arrow=(1.-smoothstep(.012,.076,tip))*(1.-smoothstep(.52,.75,ledge));
     float calm=1.-smoothstep(-.05,.05,d);
     float v=abs(mod(p.y-.42*clockT+.762*abs(mod(p.x,2.6)-1.3),2.6)-1.3);
     float danger=(1.-smoothstep(.0,.078,v))*(1.-smoothstep(.5,.98,abs(mod(p.x,2.6)-1.3)));
     float past=smoothstep(-.61,.12,z);
     float aim=exp(-.43*abs(z));
     float alpha=calm*(.147+.63*arrow)+(.32+.54*dots)*span;
     alpha+=(1.-calm)*(.036+.31*danger+.24*aim);
     vec3 dye=mix(vec3(.97,.24,.051),vec3(.013,.828,.69),calm);
     dye=mix(dye,vec3(.73,1.,.97),max(span*.71,arrow*calm));
     alpha*=.17+.83*past;
     dye=mix(dye,vec3(1.,.867,.35),light*(1.-calm));
     alpha=max(alpha,.98*light*(1.-calm));
     gl_FragColor=vec4(dye,min(.99,alpha)*strength*fade);
     ${output}
   }
 `;
  const seaVS =
    shared +
    `
   varying vec3 pos;
   varying float row;
   varying float skirt;
   varying float mist;
   float uneven(float x){
     return .19*sin(4.27*x+clockT*4.9)+.13*cos(1.63*x-clockT*4.31)+.06*sin(17.05*x-clockT*6.22);
   }
   void main(){
     float x=position.x;
     float u=position.y;
     float wave=uneven(x);
     float lip=smoothstep(0.,.19,u);
     float back=max(0.,(u-.19)/.81);
     float zone=lane(x);
     float wall=smoothstep(-.04,.54,zone);
     float eye=1.-smoothstep(0.,1.,zone);
     float y=lip*pow(1.-back,2.61);
     float z=front+halfWidth-.183*lip+.18*sin(3.141593*min(1.,lip*lip))-
             4.05*pow(back,1.24)-.038*sin(22.*x+clockT*3.);
     float ripple=.076*sin(5.8*z+3.2*x-clockT*4.38)+.033*cos(8.52*x+z);
     y=y*(.79+wave+.12*eye)+ripple*.72;
     mist=0.;
     if(position.z>0.){
       // A deterministic spray arc is attached to each crest vertex.
       float id=position.z;
       float age=fract(id*.753+clockT*1.74);
       float k=step(.5,uv.x);
       x+=(uv.x-.5)*.067+.19*sin(id)*age;
       y=.51+wave+age*(2.84+.968*sin(54.*id)-3.14*age)+.09*uv.y;
       z=front+.23+age*(.816+sin(5.7*id)*.61)+.045*k;
       mist=(1.-age)*flow;
       if(flow<.5)y=-1.;
     }
     row=u;
     skirt=wall;
     pos=vec3(x,.084+wall*max(0.,y),z);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
   }
 `;
  const seaFS =
    shared +
    `
   varying vec3 pos;
   varying float row;
   varying float skirt;
   varying float mist;
   float hash(vec2 p){
     vec3 b=fract(vec3(p.xyx)*vec3(.113,.103,.127));
     b+=dot(b,b.yzx+19.19);
     return fract((b.x+b.y)*b.z);
   }
   float foam(vec2 p){
     vec2 q=floor(p),u=fract(p);
     u=u*u*(3.-2.*u);
     return mix(mix(hash(q),hash(q+vec2(1.,0.)),u.x),mix(hash(q+vec2(0.,1.)),hash(q+1.),u.x),u.y);
   }
   void main(){
     if(length(pos.xz)>11.54||lane(pos.x)<0.)discard;
     vec2 p=pos.xz*vec2(3.6,5.3);
     float grain=foam(p*1.9+vec2(0.,clockT*6.2));
     float cloud=foam(.46*p+vec2(clockT*.38,pos.y*.8))+.46*grain;
     vec3 normal=normalize(cross(dFdx(pos),dFdy(pos)));
     float glare=clamp(1.-abs(normal.y),.0,1.);
     float border=1.-smoothstep(.04,.23,abs(row-.19));
     float froth=smoothstep(.67,1.26,.54*border+.7*pos.y+.69*cloud);
     froth=max(froth,.88*pow(abs(sin(19.*pos.z+2.*pos.x+8.3*cloud)),9.)*cloud);
     vec3 shade=mix(vec3(.008,.059,.093),vec3(.039,.498,.588),clamp(.76*pos.y+.26*cloud,.0,1.));
     shade+=vec3(.21,.32,.41)*glare*glare;
     vec3 color=mix(shade,vec3(.842,1.,.998),clamp(froth+mist*2.,0.,1.));
     float alpha=mix(.892,.019,smoothstep(.21,1.,row))+.19*froth;
     if(mist>0.)alpha=mist;
     gl_FragColor=vec4(color,fade*skirt*min(alpha,.963));
     ${output}
   }
 `;
  function geometry(low) {
    const n = low ? 108 : 192,
      k = low ? 11 : 19;
    const data = [],
      uv = [],
      index = [];
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= k; j++) {
        const p = data.length / 3;
        data.push(23.5 * (i / n - 0.5), j / k, 0);
        uv.push(i / n, j / k);
        if (i * j) index.push(p - k - 2, p - 1, p, p - k - 2, p, p - k - 1);
      }
    for (let i = 0; i < (low ? 80 : 220); i++) {
      const x = 23.4 * ((((i + 1) * 0.61803398) % 1) - 0.5);
      const at = data.length / 3;
      for (let j = 0; j < 3; j++) {
        data.push(x, 0.2, i + 1);
        uv.push(j === 2 ? 0.5 : j, j === 2 ? 1 : 0);
      }
      index.push(at, at + 1, at + 2);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(data, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.boundingSphere = new T.Sphere(new T.Vector3(), 21);
    return g;
  }
  function mount(view) {
    const root = new T.Group();
    root.name = "Tidewall";
    const uniforms = {};
    for (const [key, value] of Object.entries({
      front: 0,
      halfWidth: W.half,
      channel: 0,
      channelRadius: W.gate,
      notch: 40,
      notchRadius: W.cleft,
      clockT: 0,
      flow: 1,
      fade: 1,
    }))
      uniforms[key] = { value };
    function part(name, geometry, vertexShader, fragmentShader) {
      const mat = new T.ShaderMaterial({
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
        forceSinglePass: true,
        vertexShader,
        fragmentShader,
        uniforms,
      });
      const o = new T.Mesh(geometry, mat);
      o.name = name;
      o.renderOrder = root.children.length + 5;
      root.add(o);
      return o;
    }
    part(
      "Safe water",
      new T.PlaneGeometry(22, 22).rotateX(-Math.PI / 2).translate(0, 0.081, 0),
      floorVS,
      floorFS
    );
    const crest = part("Foam and spray", geometry(view.quality === "fast"), seaVS, seaFS);
    root.visible = false;
    view.scene.add(root);
    return { root, uniforms, crest };
  }
  function update(view) {
    const r = view.game.gale,
      w = r?.tide,
      fx = view.galeFx;
    if (!w || view.game.result) {
      if (fx.surf) fx.surf.root.visible = false;
      return;
    }
    const { root, uniforms: u, crest } = (fx.surf ??= mount(view));
    root.visible = true;
    root.rotation.y = w.angle;
    crest.visible = w.time >= 0;
    u.channel.value = w.gap;
    u.notch.value = w.cut ?? 40;
    u.front.value = W.front(w);
    u.fade.value = Math.min(1, Math.max(0, (w.span - w.time) * 7.4));
    u.flow.value = view.feedback ? 1 : 0;
    u.clockT.value = view.feedback ? w.time : 0;
  }
  function splash(view, p) {
    if (p.name === "flood" || !view.feedback) return;
    const returning = p.name === "split",
      f = new FrostFX.Strokes(),
      a = p.end;
    const { sin, cos, PI } = Math;
    const tone = returning ? 0x71ffe9 : 0xffb972;
    const r = returning ? 2.27 : 1.4;
    for (let j = 0; j < 19; j++) {
      const x = sin(2.4 * j),
        z = cos(2.4 * j);
      const width = 0.098 + 0.04 * sin(j * 45),
        height = 1.29 + 0.53 * cos(21 * j);
      f.band(
        9,
        [
          [-width, tone, 0],
          [0, 0xe7ffff, 0.98],
          [width, tone, 0],
        ],
        (u, d) => {
          const next = (0.1 + 0.8 * u) * r;
          return [p.x + x * next + z * d, 0.14 + sin(u * 2.19) * height, p.z + z * next - x * d];
        }
      );
    }
    if (returning)
      for (const s of [-1, 0, 1]) {
        const points = [];
        for (let i = 0; i <= 24; i++) {
          const t = i / 24,
            d = sin(PI * t);
          points.push([
            p.x + (a.x - p.x) * t + s * d * 0.37,
            0.39 + 0.97 * t + d * (1.3 + 0.37 * s) + d * 0.061 * sin(i * 2.13),
            p.z + (a.z - p.z) * t + s * 0.24 * d,
            0.118 + d * 0.224,
          ]);
        }
        f.ribbon(points, tone, 0.85);
      }
    const fx = f.mesh();
    fx.name = returning ? "Returned tide" : "Wash";
    view.timed(fx, 0.458, (u) => {
      fx.material.opacity = (1 - u) * (1 - u);
      fx.scale.y = 1 + 0.18 * sin(PI * u);
    });
  }
  return { update, splash };
})();
if (typeof module !== "undefined") module.exports = FrostTidewallArt;
