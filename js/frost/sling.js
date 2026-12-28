"use strict";
Art.sling = (() => {
  const { T, Form, alloy, tau, pi } = Art;
  // Three real models serve as the loaded rounds, airborne ordnance and
  // workbench icons. A banded granite shot, a sealed amphora and a folded
  // cast net have quite different silhouettes, materials and centres.
  function ammo(kind) {
    const f = new Form(), steel = alloy(0x60616b), copper = alloy(0xc38445);
    const gold = alloy(0xf5c477), dark = alloy(0x34313a);
    if (kind === 1) {
      const clay = 0xba5027, wax = 0x921812;
      f.turn(clay,0,0,0,[[-0.187,0],[-0.176,0.084],[-0.123,0.133],[-0.049,0.157],
        [0.072,0.154],[0.129,0.108],[0.166,0.051],[0.203,0.062],[0.208,0]],1,20);
      for (const d of [-1,1]) {
        f.hoop(copper,0,d*0.084,0,0.145,0.011,pi/2,0,0,20);
        f.hoop(0x532b21,0,d*0.066,0,0.151,0.006,pi/2,0,0,20);
        f.hoop(0x82331e,d*0.145,0.083,0,0.059,0.016);
        f.rock(gold,d*0.145,0.028,0.017,0.031,0.033,0.024);
        const z=d*0.151;
        f.box(copper,0,0,z,0.117,0.117,0.012,0,0,pi/4);
        f.box(0x492224,0,0,z+d*0.008,0.099,0.099,0.011,0,0,pi/4);
        f.sweep(0xffca6c,[[0,-0.042,z+d*0.017,0.012],[0.007,-0.014,z+d*0.017,0.029],
          [-0.006,0.012,z+d*0.017,0.018],[0.006,0.039,z+d*0.017,0.001]],8);
        f.rock(0xff7b23,0.002,-0.019,z+d*0.039,0.019,0.035,0.013);
      }
      f.hoop(0x78321c,0,0.143,0,0.083,0.007,pi/2);
      f.hoop(copper,0,0.172,0,0.056,0.006,pi/2);
      f.rod(wax,0,0.201,0,0.124,0.028,0.124);
      f.rod(0x4b3423,0,0.219,0,0.073,0.027,0.073);
      for (let i=0;i<7;i++) {
        const a=tau*i/7;
        f.rock(wax,0.057*sin(a),0.184,0.057*cos(a),0.031,0.036+0.037*absSin(i),0.027);
      }
      f.sweep(0xcea060,[[0,0.222,0,0.012],[0.018,0.258,0,0.013],[0.058,0.276,0,0.008]],6);
      f.rock(Art.lit(0xffab37),0.058,0.276,0,0.038,0.057,0.036);
    } else if (kind === 2) {
      f.orb(0x235957,0,0,0,0.327,0.337,0.329);
      for (let i=0;i<6;i++) {
        const a=i*pi/6;
        f.hoop(i%2 ? 0xd69958 : 0xe2c286,0,0,0,0.169,0.013,a,0,0,18);
        f.hoop(0xb68653,0,0,0,0.176,0.009,0,a,0,16);
      }
      for (let i=0;i<6;i++) {
        const a=i*tau/6, x=0.153*sin(a), y=0.153*cos(a);
        f.rock(dark,x,y,0.081,0.084,0.097,0.078,0,0,-a);
        f.rock(steel,x,y,0.097,0.071,0.079,0.064,0,0,-a);
        f.rock(copper,x,y,0.122,0.037,0.044,0.029);
      }
      f.hoop(0x674021,0,0,0,0.181,0.013,0,0,0,20);
      for (const d of [-1,1]) {
        f.rod(steel,0,0,d*0.173,0.118,0.036,0.118,pi/2);
        f.hoop(copper,0,0,d*0.192,0.056,0.008,0,0,0,12);
        f.rock(gold,0,0,d*0.194,0.069,0.069,0.044);
      }
    } else {
      const lump = new T.IcosahedronGeometry(0.189,2);
      const p = lump.attributes.position, v = new T.Vector3();
      for(let i=0;i<p.count;i+=3) {
        const face=[];
        for(let j=i;j<i+3;j++) {
          v.fromBufferAttribute(p,j);
          v.multiplyScalar(0.992+0.027*sin(v.x*47+v.y*19-v.z*22)+0.015*cos(v.z*51));
          face.push(v.toArray());
        }
        const tint=[0x667180,0x606770,0x787e87,0x5a6972,0x8b8c8c];
        f.face(tint[Math.floor(random(i)*tint.length)],face);
      }
      lump.dispose();
      f.hoop(steel,0,0,0,0.189,0.013,0,pi/2,0,22);
      f.hoop(copper,0,0,0,0.187,0.013,pi/2,0,0,22);
      for(let i=0;i<12;i++) {
        const a=i*tau/12;
        f.rock(gold,0.198*sin(a),0,0.198*cos(a),0.021,0.024,0.02);
        if (i%6) f.rock(copper,0,0.2*sin(a),0.2*cos(a),0.023,0.02,0.023);
      }
      for(const d of [-1,1]) {
        f.rod(dark,0,0,d*0.19,0.107,0.033,0.107,pi/2);
        f.rod(steel,0,0,d*0.208,0.094,0.016,0.094,pi/2);
        f.rock(gold,0,0,d*0.219,0.057,0.057,0.025);
      }
    }
    const mesh=f.bake();
    for (const part of mesh.children) {
      part.material=part.material.clone();
      part.material.userData.sharedMap=true;
    }
    mesh.name=["缠铁石弹","沥油陶罐","铜锤抛网"][kind];
    return mesh;
  }
  const absSin = i => Math.abs(sin(i));
  const C = FrostCounterweight;
  const { min, max, sin, cos, sqrt, hypot, exp } = Math;
  const clamp = k => min(1, max(0, k));
  const ease = k => (k = clamp(k)) * k * (3 - 2 * k);
  const random = k => {
    const f = sin(k * 4.762 + 3.951) * 19627.437;
    return f - Math.floor(f);
  };
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x,y,z);
  const up = V(0,1), q = new T.Quaternion(), mat = new T.Matrix4(), rgb = new T.Color();
  const flat = new T.Quaternion().setFromAxisAngle(V(1),-pi/2);
  const dir = V(), size = V(), middle = V();
  // All fragments, sparks and woven cordage share bounded batches. A
  // shot seen from the city overview still follows the real ballistic arc.
  function batch(root, name, geo, material, n, layer = 0) {
    const o = new T.InstancedMesh(geo,material,n);
    o.name = name;
    o.instanceMatrix.setUsage(T.DynamicDrawUsage);
    if (layer) {
      const data = new T.InstancedBufferAttribute(new Float32Array(n * 4),4);
      geo.setAttribute("ink",data.setUsage(T.DynamicDrawUsage));
    }
    o.frustumCulled = false;
    o.renderOrder = layer;
    o.count = 0;
    root.add(o);
    return o;
  }
  const vertexShader = `
    attribute vec4 ink;
    varying vec4 style;
    varying vec2 st;
    void main(){
      style=ink;
      st=uv;
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }
  `;
  function coating(code, bright = false, helpers = "") {
    return new T.ShaderMaterial({
      vertexShader, fragmentShader:`
        varying vec4 style;
        varying vec2 st;
        ${helpers}
        void main(){
          vec2 p=st*2.-1.;
          float r=length(p);
          ${code}
          #include <colorspace_fragment>
        }
      `,
      side:T.DoubleSide, depthWrite:false, transparent:true, forceSinglePass:true,
      blending: bright ? T.AdditiveBlending : T.NormalBlending,
    });
  }
  const dust = `
    float lace=.069*sin(9.38*p.x-1.1*p.y)*sin(8.631*p.y+4.7*p.x);
    gl_FragColor=vec4(style.rgb,(1.-smoothstep(.14,.98,r+lace))*style.a);
  `;
  const flash = `
    float hot=max(0.,1.-r);
    gl_FragColor=vec4(style.rgb,hot*hot*style.a);
  `;
  const plume = `
    float time=style.a;
    float y=st.y;
    float x=p.x-.155*y-.19*y*(sin(y*6.51+time)+.61*sin(13.38*y-time*.49));
    float flame=abs(x)*(1.191+3.21*y*y)+.531*y;
    float branch=abs(x+.378-y*.192-.105*sin(time*.9+y*8.6))*2.81+1.184*y;
    float shape=min(flame,branch);
    float hot=1.-smoothstep(.049,.916,shape+.094*sin(y*9.08+p.x*6.71+time));
    float a=hot*smoothstep(0.,.166,y)*(1.-smoothstep(.57,1.,y));
    gl_FragColor=vec4(mix(style.rgb,vec3(1.,.79,.29),hot*hot),a*.885);
  `;
  // Each impact patch is cut by long radial fractures and small flecks
  // of slag. The advancing lip and the oil bed use different lifetimes.
  const noise = `
    float grain(vec2 p) {
      vec3 a=fract(vec3(p.xyx)*vec3(.34751,.31373,.45871));
      a+=dot(a.yxz,a.zyx+29.31);
      return fract((a.x+a.y)*a.z);
    }
    float scatter(vec2 p) {
      vec2 i=floor(p), u=fract(p);
      u=u*u*(3.-2.*u);
      return mix(mix(grain(i),grain(i+vec2(1.,0.)),u.x),
        mix(grain(i+vec2(0.,1.)),grain(i+1.),u.x),u.y);
    }
  `;
  const ground = `
    float kind=style.x, elapsed=style.y, t=style.z, seed=style.w;
    vec2 uv=p+fract(seed*.1174)*31.;
    float fine=scatter(uv*84.)-.5;
    float chips=scatter(uv*21.)-.5;
    float rock=scatter(uv*7.)-.5;
    float ridge=.16*rock+.084*chips+.055*fine;
    float growth=smoothstep(-.046,.318,elapsed);
    float age=1.-smoothstep(.73,1.,t);
    float pool=1.-smoothstep(.754,.985,r+ridge);
    float edge=1.-smoothstep(.018,.146,abs(growth-r-.57*ridge));
    float wave=edge*(1.-smoothstep(.16,.394,elapsed));
    if(kind<.5){
      float angle=atan(p.x,p.y+.000001)*1.75+seed;
      float ray=floor(angle);
      float kink=fract(angle)-.291-.39*grain(vec2(ray,seed))+.18*rock+.102*chips+.043*fine;
      float cut=1.-smoothstep(.008,.041,abs(kink)*r);
      float fork=1.-smoothstep(.003,.023,abs(kink-.174+.47*(r-.39)));
      float core=1.-smoothstep(.16,.473,r+ridge*1.43);
      float gravel=(cut+fork*smoothstep(.31,.54,r))*pool;
      float rim=1.-smoothstep(.02,.217,abs(r+ridge-.327));
      vec3 c=mix(vec3(.024,.018,.016),vec3(.221,.147,.099),rim*(.5+chips));
      c=mix(c,vec3(.737,.578,.341),wave*(.77+fine*.39));
      gl_FragColor=vec4(c,age*min(1.,.697*wave+core+.91*gravel+.481*rim));
    }else if(kind<1.5){
      vec2 drift=vec2(-elapsed*.428,elapsed*.192);
      float flame=scatter(uv*9.7+drift+rock*1.33);
      float oil=.571*flame+.31*rock+.21*chips+.13*fine;
      float lit=smoothstep(.159,.467,oil);
      float hot=smoothstep(.447,.644,oil);
      vec3 c=mix(vec3(.019,.013,.016),vec3(.327,.036,.006),lit);
      c+=vec3(.755,.231,.027)*(hot+wave*.68);
      gl_FragColor=vec4(c,.87*age*pool*(1.-smoothstep(growth*.81,growth+.06,r+ridge*.56)));
    }else{
      gl_FragColor=vec4(.56,.842,.815,wave*.42);
    }
  `;
  function start(d) {
    const root = new T.Group();
    root.name = "投石轨迹与落点";
    root.position.y = Art.parcels.worldY;
    d.life.add(root);
    const plane = () => new T.PlaneGeometry(1,1);
    const matte = () => new T.MeshLambertMaterial();
    const pots = [];
    for (let i = 0; i < 40; i++) pots.push({x:0,y:0,z:0});
    const fire = Art.braziers(1,pots,!!d.view.software,1,false);
    fire.name = "沥油火舌";
    fire.frustumCulled = false;
    fire.instanceMatrix.setUsage(T.DynamicDrawUsage);
    root.add(fire);
    const b = {
      fire,
      patches: batch(root,"裂坑与火油",plane(),coating(ground,false,noise),24,1),
      smoke: batch(root,"尘土与黑烟",plane(),coating(dust),286,2),
      tongues: batch(root,"流火",plane(),coating(plume,true),216,3),
      glow: batch(root,"火星",plane(),coating(flash,true),264,4),
      chips: batch(root,"碎石与陶片",new T.OctahedronGeometry(1),matte(),310),
      lines: batch(root,"网绳",new T.CylinderGeometry(1,1,1,4,1,true),matte(),2304),
      leads: batch(root,"网坠",new T.IcosahedronGeometry(1,0),matte(),288),
    };
    return { root, b, batches: Object.values(b), pool: [[],[],[]], facing: q.clone(), clock: -1 };
  }
  function put(o, p, rot, x,y,z, color, alpha = 1) {
    const i = o.count;
    if (i >= o.instanceMatrix.count || alpha <= 0.001 || x <= 0.0001) return;
    o.setMatrixAt(i,mat.compose(p,rot,size.set(x,y,z)));
    rgb.set(color);
    const data = o.geometry.attributes.ink;
    if (data) data.setXYZW(i,rgb.r,rgb.g,rgb.b,alpha);
    else o.setColorAt(i,rgb);
    o.count++;
  }
  function thread(m,a,b,r,tint) {
    dir.subVectors(b,a);
    const h = dir.length();
    if (h < 0.0001) return;
    q.setFromUnitVectors(up,dir.multiplyScalar(1 / h));
    put(m.b.lines,middle.copy(a).lerp(b,0.5),q,r,h,r,tint);
  }
  function ball(m,p,w,color,k,fog = false) {
    put(fog ? m.b.smoke : m.b.glow,p,m.facing,w,w,1,color,k);
  }
  function patch(m,p,zone,r) {
    const o = m.b.patches, i = o.count;
    if (r <= 0 || i >= o.instanceMatrix.count) return;
    o.setMatrixAt(i,mat.compose(p,flat,size.set(2*r,2*r,1)));
    o.geometry.attributes.ink.setXYZW(i,zone.kind,zone.t,zone.t/zone.span,zone.id);
    o.count++;
  }
  function flame(m,p,w) {
    const o = m.b.fire;
    if (o.count >= o.instanceMatrix.count || w < 0.014) return;
    o.setMatrixAt(o.count++,mat.makeScale(w,w,w)
      .setPosition(p.x,p.y+Art.parcels.worldY+0.941*w,p.z));
  }
  function flush(o) {
    o.visible = !!o.count;
    if (!o.count) return;
    for (const a of [o.geometry.attributes.ink,o.instanceMatrix,o.instanceColor]) if (a) {
      a.clearUpdateRanges();
      a.addUpdateRange(0,o.count*a.itemSize);
      a.needsUpdate=true;
    }
  }
  function flight(m,s) {
    const p = C.at(s), here = V(p.x,p.y,p.z);
    const pool = m.pool[s.kind];
    let item = pool.find(o => !o.visible);
    if (!item) {
      item = ammo(s.kind);
      pool.push(item);
      m.root.add(item);
    }
    item.visible = true;
    item.userData.shot = s.id;
    item.position.copy(here);
    const spin = s.t * (s.kind === 1 ? 8.93 : 13.27);
    item.rotation.set(spin,s.yaw,0.154*sin(spin),"YXZ");
    const speed = hypot(p.vx,p.vy,p.vz);
    const dir = V(p.vx,p.vy,p.vz).multiplyScalar(1/max(0.01,speed));
    const ember = s.kind === 1;
    const time = min(s.t, (ember ? 0.237 : 0.157)*(m.fx?1:0.42));
    const light = ember ? 0xff771f : s.kind === 2 ? 0x7be9e6 : 0xffdfa7;
    const zoom = m.zoom;
    ball(m,here,(ember ? 1.138 : 0.773)*zoom,light,0.97);
    if (ember) {
      const wick = V(0.055,0.27,0).applyQuaternion(item.quaternion).add(here);
      ball(m,wick,zoom*0.559,0xffb949,1.873);
      flame(m,wick,0.198);
    }
    if (s.kind===2) {
      // Counterweights pay out the edge of the folded net just before
      // the projectile opens on impact.
      const opening = ease((s.t - (s.until ?? s.flight) + 0.271)/0.271);
      const right = V(cos(s.yaw),0,-sin(s.yaw)), normal = dir.clone().cross(right);
      for (let i=0; i<4; i++) {
        const a = i*pi/2+spin, width=0.18+opening*0.746;
        const lead = here.clone().addScaledVector(right,width*cos(a)).addScaledVector(normal,width*sin(a))
          .addScaledVector(dir,-0.167*opening);
        thread(m,here,lead,0.016,0xcfad7e);
        put(m.b.leads,lead,q,0.066,0.052,0.061,0x7a593d);
      }
    }
    const tint = ember ? 0xe46114 : s.kind ? 0x9ee8d6 : 0xc3b8a6;
    for (let i=0;i<11;i++) {
      const k=(i+1)/11, prev=C.at(s,s.t-k*time);
      const a=V(prev.x,prev.y,prev.z);
      a.x += 0.067*k*sin(s.id+i*2.13);
      a.z += 0.071*k*cos(s.id+i*3.73);
      ball(m,a,zoom*(0.34+(ember?0.447:0.13)*k),tint,(1-k)*0.76);
      if (m.fx && i%2) {
        a.y+=0.221*k;
        ball(m,a,0.366+k*0.481,ember?0x413633:0xaa957b,(1-k)*0.392,true);
      }
    }
  }

  // Integrate the first ground strike analytically, then one damped
  // bounce. Falling shards meet the road even when a gate cut the arc.
  function shatter(m,zone,k,point) {
    const age = zone.t, stone = !zone.kind;
    if (age > (stone?1.33:1.717)) return;
    const n = !m.fx ? 5 : stone ? 31 : 22;
    for (let j=0;j<n;j++) {
      const seed=zone.id*103+j;
      const a=tau*random(seed), speed=1.67+6.712*random(seed+421);
      const vertical=(stone ? 2.31 : 1.59)+4.873*random(seed+113);
      const above=max(0,point.y-0.125), drop=sqrt(vertical**2+2*C.gravity*above);
      const ground=(vertical+drop)/C.gravity, t=min(age,ground), bounce=max(0,age-ground);
      const after=0.257*drop;
      const y=above+(vertical-C.gravity*0.5*t)*t+max(0,(after-C.gravity*0.5*bounce)*bounce);
      const distance=speed*((1-exp(-2.392*t))/2.392+0.246*(1-exp(-3.478*bounce))/3.478);
      const size=(stone?0.061:0.041)*(0.61+random(seed+721)*1.61)*k;
      const p=V(point.x+sin(a)*distance,0.129+y+size*0.32,point.z+cos(a)*distance);
      const spin=seed+min(age,ground+after*2/C.gravity)*(8.63+random(seed+909)*21.98);
      q.setFromAxisAngle(dir.set(sin(a),0.54,cos(a)).normalize(),spin);
      const tint=stone ? [0x3b3231,0x815941,0x817977,0xaba59b] : [0x973820,0xcd7233,0x701e13,0xec9246];
      put(m.b.chips,p,q,size*1.62,size*(stone?0.735:0.26),size,tint[j%4]);
      if (!stone && j%2 && age<0.67) ball(m,p,0.297,0xff791c,(1-age/0.67)*1.58);
    }
  }
  function dustCloud(m,zone,point) {
    const t=zone.t;
    if (t<0.173) ball(m,point,2.51*m.zoom,zone.kind?0xff8b27:0xffdd9d,(1-t/0.173)*(m.fx?1.72:0.421));
    if (!m.fx || t>=1.29) return;
    for (let i=0;i<16;i++) {
      const seed=zone.id*31+i, a=i*tau/16+0.153*sin(seed);
      const u=t/(0.63+random(seed+30)*0.661);
      if (u>=1) continue;
      const r=(0.58+random(seed)*0.408)*zone.radius*(1-exp(-4.427*t));
      const p=V(point.x+r*cos(a),point.y+0.124+u*(0.314+random(seed+846)),point.z+r*sin(a));
      const color=zone.kind?0x381e18:i%2?0x906f53:0xbda386;
      ball(m,p,0.805+1.638*u,color,(1-u)*0.756,true);
    }
  }
  function oil(m,zone,r,k) {
    const t = zone.t, grow = 1-exp(-5.43*t), turn=m.fx?t:0;
    const n = m.fx ? m.near ? 29 : 17 : 8;
    const drift = 0.128*sin(8.36*turn);
    for (let i=0;i<n;i++) {
      const seed=zone.id*41+i;
      const a=i*2.399964+zone.id+random(seed+991)*0.317;
      const radius=r*(0.637+0.325*random(seed+939))*sqrt(i/n)*grow;
      const x=zone.x+radius*cos(a), z=zone.z+radius*sin(a);
      const strength=k*(0.366+0.634*random(seed)+0.143*sin(seed+8.36*turn));
      const p=V(x,0.131,z);
      if (i%4===0 || i%7===0) flame(m,p,strength*0.804);
      p.y+=0.729*strength;
      put(m.b.tongues,p,m.facing,strength*1.114,strength*1.569,1,i%2?0xff7e13:0xff4d0b,
        seed+turn*7.42);
      p.y-=strength*0.219;
      ball(m,p,strength*2.187,0xff5114,0.546);
      if (m.fx && i%2===1) {
        const life=(0.887*turn+random(seed+52))%1;
        const smoke=V(x+0.497*life+drift,0.68+life*1.546,z+0.353*life);
        ball(m,smoke,strength*(1.482+life*1.312),0x342520,(1-life)*0.76,true);
        smoke.x+=0.223*sin(turn*8+i);
        smoke.z-=0.431*sin(turn*11-i);
        ball(m,smoke,0.22,0xffa93c,strength*(1-life)*1.781);
      }
    }
  }
  // Lift the cord mesh across the actual bodies still in this zone.
  // The independent weighted skirt can fall back to ground as a target
  // crawls out; no presentation state can trap it after the spell ends.
  function net(m,z,r,k,foes) {
    const n=m.near?24:16, rows=m.near?9:6, t=z.t, grow=ease(t/0.387);
    const x=z.x, y=max(0,z.y-0.163), yaw=z.id*0.635;
    const weight=0.073*k, twine=(m.near?0.018:0.031)*k;
    const lifts=foes.filter(e=>e.hp>0 && e.snared && hypot(e.x-x,e.z-z.z)<z.radius);
    const point=(px,pz,u) => {
      let top = 0.141;
      for (const e of lifts) {
        const dx=px-e.x,dz=pz-e.z;
        const a=dx*cos(e.yaw)-dz*sin(e.yaw), b=dx*sin(e.yaw)+dz*cos(e.yaw);
        const wide=e.kind===2?1.774:e.kind===1?1.083:1.133;
        const long=e.kind===2?2.119:e.kind===1?1.527:1.277;
        const h=e.kind===2?2.487:e.kind===1?2.131:1.123;
        const f=1-(a/wide)**2-(b/long)**2;
        if (f>0) top=max(top,e.y+h*sqrt(f));
      }
      const travel=max(0,y-0.5*C.gravity*t*t)+sin(pi*grow)*(0.78+u*0.598);
      return V(px,top+travel,pz);
    };
    let last=[point(x,z.z,0)];
    for (let j=1;j<=rows;j++) {
      const line=[], u=j/rows;
      for (let i=0;i<n;i++) {
        const a=yaw+(i+0.5*(j%2))*tau/n+0.078*sin(u*3.721+z.id)+0.019*sin(i*0.91+u*3.14);
        const hem=1-0.059*sin(a*3.1)**2+0.025*sin(i*3.433);
        const dist=(0.033+0.967*grow)*r*u*hem;
        line.push(point(x+dist*sin(a),z.z+dist*cos(a),u));
      }
      for (let i=0;i<n;i++) {
        thread(m,last[i%last.length],line[i],twine,0xe4c693);
        if (j>1) thread(m,last[(i+(j%2?1:n-1))%n],line[i],twine,0xab8456);
        if (m.near && j===rows-2) {
          thread(m,line[i],line[(i+1)%n],twine,0x85603e);
          put(m.b.leads,line[i],flat,weight*0.43,weight*0.43,weight*0.4,0x967348);
        }
        if (j===rows) {
          thread(m,line[i],line[(i+1)%n],twine*1.51,0x658f8f);
          put(m.b.leads,line[i],flat,weight,weight,weight,0x7c6446);
        }
      }
      last=line;
    }
  }
  function impact(m,z,foes) {
    const point=V(z.x,z.y,z.z);
    const r=sqrt(max(0,z.radius*z.radius-(z.y-0.135)**2));
    const k=1-ease((z.t/z.span-0.791)/0.209);
    if (r>0) patch(m,V(z.x,0.118,z.z),z,r);
    if (z.kind===2) {
      if (r>0) net(m,z,r,k,foes);
      return;
    }
    shatter(m,z,k,point);
    dustCloud(m,z,point);
    if (z.kind===1 && r>0) oil(m,z,r,k);
  }
  function step(holder,r,d) {
    if (!holder.salvo && !r.salvos?.length && !r.zones?.length) return;
    const m=holder.salvo ??= start(d);
    const camera=d.camera;
    const pixels=(d.view?.h||720)/(d.pose?.h||60);
    m.zoom=min(2.41,max(1,27/pixels));
    m.near=pixels>25;
    m.fx=!!(d.view?.feedback??1);
    if (camera) m.facing.copy(camera.quaternion);
    for (const list of m.batches) list.count=0;
    for (const pool of m.pool) for (const item of pool) item.visible=false;
    m.b.fire.userData.time.value=m.fx?r.time:0;
    for (const s of r.salvos||[]) flight(m,s);
    for (const z of r.zones||[]) impact(m,z,r.foes);
    for (const list of m.batches) flush(list);
  }
  function drop(holder) {
    if (holder.salvo) Art.release(holder.salvo.root);
    holder.salvo=null;
  }
  return { ammo, step, drop };
})();
