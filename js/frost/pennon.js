"use strict";
// Two narrow footings on the shoulders of I1, clear of the bridge piers,
// arch lamps and the broad road's outer stone gutter. The artillery,
// troop routes and the player's road remain exactly as built.
Art.pennon = (() => {
  const { T, Form, tile, alloy, lit, pi, tau } = Art;
  const { min, max, sin, cos, abs } = Math;
  const bronze = alloy(0xb17638), gold = alloy(0xffc36b), iron = alloy(0x3e3941);
  const sea = alloy(0x2c686b), oak = tile(0, 0x925433), granite = tile(4, 0xacb1a9);
  const coal = 0x301e19, salt = 0xd6c3a4;
  const post = 1.722, back = -1.104, hinge = 1.197;
  const lightX = -1.618, lightY = 0.824, lightZ = -1.025;
  const clamp = k => min(1, max(0, k));
  const ease = k => (k = clamp(k)) * k * (3 - 2 * k);
  const sides = [-1, 1];
  function ground(r, side) {
    return FrostBorough.curtain.road(r.cells[r.core.at + side]) ? 0.03 : 0;
  }
  function foot(f, side, y) {
    const x = side * post;
    f.box(granite, x, y + 0.064, back, 0.221, 0.127, 0.259);
    f.box(iron, x, y + 0.133, back, 0.233, 0.022, 0.274);
    f.turn(bronze, x, y + 0.14, back, [
      [0,0.102],[0.031,0.102],[0.057,0.072],[0.097,0.064],[0.113,0.084],[0.128,0.083],
    ], 1, 10);
    for (const d of sides) for (const s of sides)
      f.rod(gold, x + d * 0.083, y + 0.148, back + s * 0.096, 0.022, 0.017, 0.022);
  }
  function cresset(f, y) {
    foot(f, -1, y);
    const x = lightX, z = lightZ;
    f.sweep(iron, [[-post,y+0.186,back,0.064],[-post,0.323,back,0.053],
      [x,0.417,z,0.057],[x,0.528,z,0.061]], 10);
    f.turn(bronze, x, 0.458, z, [[0,0.078],[0.017,0.095],[0.051,0.073],[0.09,0.104]], 1, 12);
    f.turn(iron, x, 0.54, z, [[0,0],[0.024,0.122],[0.13,0.173],[0.25,0.208],
      [0.265,0.196],[0.18,0.141],[0.124,0]], 1, 16);
    for (const h of [0.611, 0.784])
      f.hoop(bronze,x,h,z,h < 0.7 ? 0.146 : 0.207,0.017,pi/2,0,0,16);
    for (let i = 0; i < 10; i++) {
      const a = i * tau / 10, point = (h,r) => [x + cos(a)*r, h, z + sin(a)*r];
      f.sweep(iron, [[...point(0.591,0.127),0.011],[...point(0.8,0.211),0.014],
        [...point(0.936,0.201),0.004]], 6);
      f.rock(gold, ...point(0.779,0.223),0.029,0.033,0.029);
      f.rock(i % 3 ? coal : lit(0xd3380c), ...point(0.792 + 0.018*cos(i*3),0.127),
        0.108,0.108,0.117,0.937*i,0.622*i);
    }
    f.hoop(bronze,x,0.897,z,0.202,0.008,pi/2,0,0,18);
    f.rock(lit(0xe2520e),x,0.777,z,0.298,0.131,0.283);
    f.rock(coal,x-0.037,0.816,z,0.137,0.09,0.12);
  }
  function trunk(f, y) {
    const x = post, z = -0.754;
    f.box(iron, x, y + 0.021, z, 0.227, 0.042, 0.396);
    for (let i = 0; i < 4; i++)
      f.box(i % 2 ? oak : tile(0,0xb06e43),x,y+0.061+0.057*i,z,0.218,0.054,0.382);
    f.box(iron, x, y+0.27, z, 0.219, 0.021, 0.392);
    f.box(oak, x, y+0.301, z, 0.222, 0.043, 0.392);
    for (const d of sides) {
      const mark = z + d * 0.132;
      for (const side of sides) {
        f.box(iron, x + side * 0.111,y+0.165,mark,0.011,0.322,0.031);
        for (const h of [0.064,0.212,0.297])
          f.rock(gold,x+side*0.119,y+h,mark,0.009,0.017,0.016);
      }
      f.box(iron,x,y+0.323,mark,0.232,0.012,0.031);
      f.box(iron,x,y+0.232,z+d*0.197,0.059,0.127,0.014);
      f.box(bronze,x,y+0.216,z+d*0.209,0.041,0.041,0.019);
    }
    // Rolled, bound sailcloth and its red wax seal.
    f.rod(salt,x,y+0.397,z,0.13,0.34,0.135,pi/2);
    for (const d of sides) f.hoop(oak,x,y+0.397,z+d*0.091,0.065,0.008,0,0,0,12);
    f.rock(0x9f2519,x,y+0.428,z+0.17,0.048,0.037,0.017);
  }
  function mast(f, y) {
    foot(f, 1, y);
    f.rod(oak,post,0.718,back,0.103,0.992,0.103);
    for (const h of [0.277,0.414,0.998,1.126]) {
      f.rod(sea,post,h,back,0.135,0.069,0.135);
      f.hoop(gold,post,h+0.03,back,0.067,0.008,pi/2,0,0,12);
    }
    f.rod(iron,post,hinge,back,0.17,0.162,0.17,pi/2);
    f.rod(bronze,post,hinge,back,0.119,0.203,0.119,pi/2);
    f.rod(gold,post,hinge,back,0.068,0.225,0.068,pi/2);
    const upper = new Form();
    upper.rod(oak,0,1.129,0,0.071,2.258,0.071);
    for (const h of [0.129,0.563,1.337,2.108,2.212]) {
      upper.rod(sea,0,h,0,0.104,0.074,0.104);
      upper.hoop(gold,0,h+0.026,0,0.051,0.006,pi/2,0,0,12);
    }
    upper.turn(bronze,0,2.213,0,[[0,0.047],[0.037,0.079],[0.065,0.082],
      [0.117,0.041],[0.15,0.067],[0.181,0.026],[0.379,0.001]],1,8);
    for (const d of sides) {
      upper.sweep(gold,[[0,2.23,0,0.024],[d*0.104,2.29,0,0.017],[d*0.085,2.397,0,0.003]],7);
    }
    return upper.bake();
  }
  function insignia(stage) {
    return Art.texture(512, (c, n) => {
      const worn = stage < 0, gilded = stage > 0;
      const seed = Art.random(8891);
      c.scale(n/480,n/336);
      c.fillStyle = worn ? "#324345" : "#0d484d";
      c.fillRect(0,0,480,336);
      function path(points, color, width, fill = false) {
        c.beginPath();
        for (const p of points) c.lineTo(...p);
        c.strokeStyle = c.fillStyle = color;
        c.lineWidth = width;
        if (fill) c.fill(); else c.stroke();
      }
      const cream = gilded ? "#fff3a5" : "#f6d187", red = "#aa432a";
      for (const d of sides) {
        for (const [y,w,color] of [[9,18,red],[24,6,cream],[34,2,cream]])
          path([[0,d<0?y:336-y],[480,d<0?y:336-y]],color,w);
        path([[189+d*131,168],[189+d*84,119],[189+d*104,168],[189+d*84,217]],cream,2,true);
      }
      for (const [s,w,color] of [[133,14,red],[121,5,cream],[103,2,cream]])
        path([[189,168-s],[189+s,168],[189,168+s],[189-s,168],[189,168-s]],color,w);
      path([[189,130],[189,244]],cream,13);
      path([[148,157],[230,157]],cream,11);
      c.beginPath(); c.arc(189,116,15,0,tau); c.lineWidth=9; c.stroke();
      for (const d of sides) {
        const p = (x,y) => [189+d*x,y];
        path([p(0,241),p(43,220),p(62,191)],cream,12);
        path([p(28,196),p(74,168),p(73,214)],cream,1,true);
      }
      for (let i=0;i<=480;i+=3) {
        c.fillStyle = i%2 ? "#1408001d" : "#edeacd12";
        c.fillRect(i,0,1,336);
        c.fillRect(0,i,480,0.8);
      }
      if (worn) {
        for (let i=0;i<29;i++) {
          const x = i<16 ? 320+seed()*140 : 75+seed()*244;
          const y = i<16 ? i%2?seed()*51:336-seed()*72 : seed()*330;
          const r = 6 + seed()*24;
          c.beginPath();
          for (let j=0;j<25;j++) {
            const a=tau*j/25, k=r*(0.47+seed()*0.65);
            c.lineTo(x+cos(a)*k,y+sin(a)*k*0.72);
          }
          c.closePath();
          c.lineWidth=7; c.strokeStyle="#291815"; c.stroke();
          c.save(); c.globalCompositeOperation="destination-out"; c.fillStyle="#000"; c.fill(); c.restore();
        }
      }
    });
  }
  // A single indexed double-faced cloth. The halyard pins the inner
  // seam; horizontal distance is integrated along the wind tangent.
  function cloth(upper) {
    const w=32,h=18;
    const geo=new T.PlaneGeometry(1,1,w,h);
    const pos=geo.attributes.position, normals=geo.attributes.normal;
    pos.setUsage(T.DynamicDrawUsage);
    normals.setUsage(T.DynamicDrawUsage);
    geo.boundingSphere=new T.Sphere(new T.Vector3(-0.639,-0.358,0),1.134);
    const material=new T.MeshPhongMaterial({
      map:insignia(0),side:T.DoubleSide,alphaTest:0.45,shininess:12,specular:0x594635,
    });
    const mesh=new T.Mesh(geo,material);
    const sleeve=new Form();
    for (const y of [0,-0.377,-0.754]) {
      sleeve.hoop(gold,0,y,0,0.055,0.01,pi/2,0,0,12);
      sleeve.box(0xba5426,-0.066,y,0,0.071,0.038,0.023);
    }
    const links=sleeve.bake();
    mesh.add(links);
    upper.add(mesh);
    const x=new Float32Array(w+1),z=x.slice();
    let last=0;
    return (t,stage,loss,hit) => {
      if (last!==stage) {
        material.map.dispose();
        material.map=insignia(stage);
        last=stage;
      }
      mesh.position.y=stage>0 ? 2.18 : 1.976-0.083*loss;
      const turn=7.184*t;
      const gust=0.432+0.146*sin(t*1.607)+0.085*hit;
      for (let j=1;j<=w;j++) {
        const a=0.107+gust*sin(8.37*j/w-turn);
        x[j]=x[j-1]-1.187/w*cos(a);
        z[j]=z[j-1]+1.187/w*sin(a);
      }
      let k=0;
      for (let i=0;i<=h;i++) {
        const f=i/h, split=1-abs(2*f-1);
        for (let j=0;j<=w;j++) {
          const r=j/w, s=r*(1-0.242*split), v=s*w;
          const l=min(w-1,Math.floor(v)), u=v-l;
          pos.setXYZ(k++, -0.06+x[l]+(x[l+1]-x[l])*u,
            -0.754*f-0.095*s*s+0.048*s*sin(6.9*s-turn*0.893),
            z[l]+(z[l+1]-z[l])*u+(0.55-f)*s*0.117*sin(5.82*s-turn));
        }
      }
      pos.needsUpdate=true;
      geo.computeVertexNormals();
    };
  }
  function build(d, r) {
    const root = new T.Group(), f = new Form();
    const left = ground(r, -1), right = ground(r, 1);
    root.name = "桥头军旗";
    cresset(f, left);
    trunk(f, right);
    const upper = mast(f, right);
    const stand = f.bake();
    const { x, z } = r.core, y = Art.parcels.worldY;
    stand.position.set(x, y, z);
    upper.position.set(post, hinge, back);
    stand.add(upper);
    root.add(stand);
    // The volumetric shader consumes a world-space centre. Its lowest
    // luminous sample must remain buried in the opaque coals.
    const k = 0.392;
    const flame = { x: x + lightX, y: y + lightY + 0.197 * k, z: z + lightZ };
    const fire = Art.braziers(1, [flame], d.view.software, k, true);
    const halo = Art.halo(0xff7926, 1.629, 0.437);
    halo.position.set(x + lightX, y + lightY + 0.128, z + lightZ);
    const wave = cloth(upper);
    root.add(fire, halo);
    d.life.add(root);
    return { r, root, stand, upper, fire, halo, wave };
  }
  function drop(d) {
    if (d.pennon) Art.release(d.pennon.root);
    d.pennon = null;
  }
  function step(d, r, dt) {
    if (!r?.core || !d.life) return drop(d);
    if (d.pennon && (d.pennon.r !== r || d.pennon.root.parent !== d.life)) drop(d);
    const q = d.pennon ??= build(d, r);
    const core = r.core, ratio = clamp(core.hp / core.max);
    const win = r.phase === "won", lost = r.phase === "lost", broken = ratio <= 1 / 3;
    const stage = win ? 1 : broken ? -1 : 0;
    const loss = win ? 0 : ease(1 - ratio);
    const t = d.view.feedback ? r.time : 0;
    const hit = d.view.feedback ? core.hit : 0;
    if (q.time === t && q.hit === hit && q.stage === stage && q.loss === loss && q.lost === lost) return;
    q.time = t;
    q.hit = hit;
    q.stage = stage;
    q.loss = loss;
    q.lost = lost;
    q.upper.rotation.z = win ? 0 : 0.038 + 0.094 * loss + 0.031 * hit * sin(17 * hit);
    q.upper.rotation.x = win ? 0 : 0.018 + 0.046 * loss;
    q.fire.visible = q.halo.visible = !lost;
    q.fire.userData.time.value = t;
    q.halo.material.opacity = (broken && !win ? 0.23 : 0.467) + 0.061 * sin(7.313 * t);
    q.wave(t, stage, loss, hit);
  }
  return { step, drop };
})();
