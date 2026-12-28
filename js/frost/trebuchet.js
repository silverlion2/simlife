"use strict";
// The same physical model belongs to the district, to building previews
// and to siege mode. Only the moving joints are reset when the raid ends.
Art.trebuchet = (() => {
  const { T, Form, tile, alloy, tau, pi } = Art, C = FrostCounterweight;
  const { sin, cos, hypot, max, min } = Math;
  const oak = tile(0, 0x8b5033), heart = tile(0, 0xc6884f), char = tile(0, 0x452d27);
  const bronze = alloy(0xb5722d), brass = alloy(0xf2bf66), old = alloy(0x956541);
  const black = alloy(0x2a292f), steel = alloy(0x68727b), soot = alloy(0x453737);
  const trim = [alloy(0x753927), alloy(0x18565d), alloy(0x253e66)];
  const hide = 0x5b3021, twine = 0xb48c52;
  const sides = [-1, 1], axle = C.axle;
  const zDrum = -1.148, yDrum = 0.583, radius = 0.117;
  const clamp = k => min(1, max(0, k));
  const ease = k => (k = clamp(k)) * k * (3 - 2 * k);
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x,y,z);

  // The drawing ghost changes colour, alpha and depth. Isolate these
  // material instances, but retain the shared timber atlas.
  function finish(f, parent, name, x = 0, y = 0, z = 0) {
    const g = f.bake();
    g.name = name;
    g.position.set(x,y,z);
    for (const m of g.children) {
      const source = m.material;
      m.material = source.clone();
      m.material.onBeforeCompile = source.onBeforeCompile;
      m.material.userData.sharedMap = true;
    }
    parent.add(g);
    return g;
  }
  function axleRod(f, color, x,y,z, diameter, width) {
    f.rod(color,x,y,z,diameter,width,diameter,0,0,pi/2);
  }
  function ring(f, color, y,r,w,n) {
    f.hoop(color,0,y,0,r,w,pi/2,0,0,n);
  }
  function stud(f,x,y,z,w=0.043) {
    f.rock(brass,x,y,z,w,w,w);
  }
  function bearing(f, level, fast) {
    const n = fast ? 24 : 44;
    f.turn(black,0,0,0,[[0,1.632],[0.056,1.632],[0.083,1.593],[0.084,1.261],
      [0.067,1.227],[0,1.227]],1,n);
    ring(f,steel,0.105,1.352,0.032,n);
    ring(f,bronze,0.105,1.498,0.022,n);
    f.turn(iron(level),0,0,0,[[0,0.423],[0.103,0.392],[0.15,0.307],[0.157,0]],1,16);
    for (let i = 0; i < 32; i++) {
      const a = tau*i/32, x = sin(a), z = cos(a);
      if (i%2 === 0 || !fast) {
        f.box(i%4 ? steel : brass, x*1.566,0.092,z*1.566,
          i%4?0.029:0.048,0.013,i%4?0.068:0.111,0,a);
      }
      if (i%4 === 0) {
        f.rod(soot, x*1.263,0.086,z*1.263,0.112,0.048,0.112);
        stud(f, x*1.263,0.113,z*1.263,0.052);
      }
      if (i%2 === 0) f.rod(i%4 ? bronze : black,x*1.426,0.148,z*1.426,0.121,0.124,0.121,pi/2,a);
    }
  }
  const iron = l => trim[l-1] || trim[0];
  function turntable(f,level,fast) {
    const tone = iron(level), n = fast ? 24 : 42;
    f.turn(soot,0,0,0,[[0.189,1.527],[0.244,1.527],[0.267,1.451],[0.267,1.194],
      [0.201,1.194]],1,n);
    ring(f,bronze,0.232,1.526,0.017,n);
    f.rod(steel,0,0.193,0,0.576,0.119,0.576);
    // A clear central trough for the leather pocket. Paired spindles
    // support the winch outside it, never across the sling's path.
    for (const x of [-0.161,0,0.161]) f.box(oak,x,0.247,-0.095,0.158,0.067,2.732);
    // The cartridge rolls between brass cheeks into the sling. Both
    // bolster ends are cut short so they cannot pierce the leather.
    f.box(heart,0,0.33,1.323,0.534,0.181,0.064);
    for (const s of sides) {
      f.box(black,s*0.237,0.363,1.098,0.037,0.125,0.423);
      f.box(brass,s*0.237,0.425,1.098,0.041,0.018,0.428);
      stud(f,s*0.237,0.437,1.154);
      f.box(bronze,s*0.255,0.282,-0.227,0.027,0.028,2.496);
      const x = s*0.657;
      f.box(char,x,0.303,0,0.202,0.172,2.683);
      for (const d of sides) {
        const z = d*1.011;
        f.box(heart,s*0.737,0.336,z,0.981,0.14,0.163);
        f.box(tone,x,0.414,z,0.256,0.039,0.242);
        f.box(bronze,x,0.434,z,0.206,0.023,0.117);
        f.beam(oak,[x,0.414,z],[s*0.534,axle+0.066,d*0.026],0.155,0.172);
        f.beam(heart,[s*1.101,0.399,z],[s*0.594,1.558,d*0.323],0.093,0.107);
        f.beam(steel,[s*0.786,0.452,z],[s*0.643,axle,d*0.052],0.041,0.036);
        for (let i = 0; i < 3; i++) {
          const t = [0.138,0.507,0.836][i];
          const a = 0.522*d;
          const y = 0.414+1.797*t, px = s*(0.657-0.123*t), pz = d*(1.011-0.985*t);
          f.box(i===1 ? tone : black,px,y,pz,0.196,0.086,0.201,-a,0,0.068*s);
          stud(f,px+s*0.099,y,pz);
        }
        if (level > 1) {
          const r = level > 2 ? 0.058 : 0.042;
          f.beam(gild(level),[s*0.773,0.671,0],[s*0.674,1.366,d*0.422],r);
          f.beam(steel,[s*0.742,1.202,0],[s*0.716,0.654,d*0.842],0.036);
        }
        f.box(black,x,0.315,d*1.274,0.225,0.212,0.122);
        f.rod(bronze,x,0.436,d*1.274,0.066,0.039,0.066);
        stud(f,s*1.131,0.412,z,0.057);
      }
      f.box(heart,s*0.623,1.043,0,0.131,0.133,1.381);
      f.box(black,s*0.617,1.043,0,0.156,0.171,0.163);
      f.box(char,s*0.529,2.105,0,0.254,0.272,0.412);
      for (const z of [-0.146,0.146])
        f.box(tone,s*0.529,2.106,z,0.271,0.3,0.055);
      axleRod(f,black,s*0.581,axle,0,0.351,0.196);
      axleRod(f,tone,s*0.681,axle,0,0.297,0.045);
      f.hoop(bronze,s*0.707,axle,0,0.126,0.02,0,pi/2,0,16);
      for (let i = 0; i < 6; i++)
        stud(f,s*0.714,axle+cos(i*tau/6)*0.13,sin(i*tau/6)*0.13,0.032);
      for (const dx of [0.338,0.788]) {
        f.box(black,s*dx,0.464,zDrum,0.063,0.368,0.186);
        axleRod(f,bronze,s*dx,yDrum,zDrum,0.189,0.075);
      }
      axleRod(f,black,s*0.77,yDrum+0.133,zDrum+0.381,0.073,0.354);
      if (!fast) for (let i=0; i<6; i++) {
        const a=s*(0.337+0.548*i);
        f.box(tone,1.373*sin(a),0.272,1.373*cos(a),0.121,0.027,0.156,0,a);
        stud(f,1.373*sin(a),0.303,1.373*cos(a),0.049);
      }
    }
    if (level === 3) {
      f.box(char,0,0.393,1.262,1.011,0.21,0.109);
      for (let i=-2;i<=2;i++) {
        f.box(tone,i*0.184,0.42,1.322,0.126,0.128,0.039,0,0,pi/4);
        stud(f,i*0.184,0.421,1.348,0.069);
      }
    }
  }
  const gild = level => level === 3 ? brass : bronze;
  function lever(f,level,fast) {
    const L = C.beam, S = C.tail;
    // The winding end is narrower than the iron-shod weight arm.
    f.box(oak,0,0,-0.446,0.182,0.18,L+S-0.219);
    f.box(char,0,0,0.264,0.224,0.218,0.991);
    f.box(heart,0,0,-1.212,0.136,0.146,1.053);
    axleRod(f,black,0,0,0,0.153,1.493);
    for (const d of sides) {
      f.box(gild(level),d*0.114,0,0.269,0.012,0.054,0.952);
      f.box(black,d*0.084,0,-1.168,0.017,0.044,1.021);
      f.box(heart,d*0.131,0,0,0.036,0.272,0.477);
      axleRod(f,bronze,d*0.757,0,0,0.142,0.082);
      if (!fast) axleRod(f,steel,d*0.798,0,0,0.093,0.046);
    }
    for (const z of [-1.62,-1.357,-1.111,-0.771,-0.474,-0.338,0.267,0.588]) {
      const w = z > 0 ? 0.243 : z < -1.561 ? 0.171 : 0.209;
      f.box(z < -1.5 ? bronze : iron(level),0,0,z,w,w,0.061);
      for (const d of sides) stud(f,d*w*0.51,0,z,0.031);
    }
    axleRod(f,steel,0,0,S,0.112,0.595);
    axleRod(f,bronze,0,0,-L,0.046,0.431);
    f.hoop(steel,-0.202,0,-L,0.041,0.009,0,pi/2,0,12);
    axleRod(f,bronze,0,0,-1.111,0.053,0.53);
    for (const d of sides) {
      stud(f,d*0.154,0,-L,0.067);
      stud(f,d*0.274,0,-1.111,0.074);
      f.hoop(steel,d*0.265,0,S,0.075,0.018,0,pi/2,0,12);
    }
  }
  function weight(f,level,fast) {
    const p = -C.hang, coat = iron(level);
    for (const s of sides) {
      const x=s*0.26;
      f.hoop(bronze,x,0,0,0.082,0.021,0,pi/2,0,14);
      for (const d of sides) {
        f.beam(black,[x,-0.041,d*0.05],[s*0.277,p+0.195,d*0.208],0.04,0.055);
        f.beam(steel,[s*0.278,p+0.214,d*0.212],[s*0.278,p-0.221,d*0.212],0.044);
      }
    }
    f.box(black,0,p,0,0.532,0.484,0.582);
    for (const d of sides) {
      for (const s of sides) {
        f.box(steel,0,p+d*0.217,s*0.294,0.588,0.057,0.046);
        f.box(bronze,s*0.269,p+d*0.219,0,0.059,0.051,0.611);
      }
      f.box(coat,0,p,d*0.303,0.347,0.342,0.041,0,0,pi/4);
      f.rod(bronze,0,p,d*0.335,0.241,0.038,0.241,pi/2);
      f.rod(steel,0,p,d*0.355,0.184,0.033,0.184,pi/2);
      f.rock(gild(level),0,p,d*0.381,0.136,0.136,0.054);
      f.box(steel,d*0.277,p,0,0.044,0.387,0.335);
      f.box(soot,d*0.303,p,0,0.013,0.321,0.287);
      if (!fast) for (let j=-2;j<=2;j++) {
        f.box(steel,d*0.318,p+j*0.061,0,0.027,0.019,0.267);
        stud(f,j*0.106,p+0.222,d*0.318,0.031);
      }
    }
  }
  // Two independent half-drums leave the centre of the launching
  // board unobstructed. A pawl rides the asymmetric cut of each tooth.
  const teeth = 17;
  function winch(f,level,fast) {
    const n = fast ? 12 : 24;
    for (const d of sides) {
      axleRod(f,steel,d*0.645,0,0,0.097,0.731);
      axleRod(f,oak,d*0.544,0,0,0.189,0.331);
      for (const z of [0.389,0.738]) {
        axleRod(f,black,d*z,0,0,0.337,0.028);
        axleRod(f,bronze,d*(z+0.016),0,0,0.266,0.019);
      }
      for (let i=0;i<(fast?7:15);i++) {
        const x=d*(0.417+i*(fast?0.048:0.021));
        f.hoop(i%3===0 ? 0x937144 : twine,x,0,0,0.108,fast?0.019:0.012,0,pi/2,0,n);
      }
      const x=d*0.876;
      const edge=(a,r,t)=>[x+t,cos(a)*r,sin(a)*r];
      for (let i=0;i<teeth;i++) {
        const a=i*tau/teeth, b=tau/teeth;
        const profile=[[a,0.213],[a+b*0.607,0.268],[a+b*0.916,0.268],[a+b,0.213]];
        const point=(j,k)=>edge(profile[j][0],profile[j][1],k*0.036);
        for(let j=0;j<3;j++)
          f.face(j===1 ? bronze : steel,[point(j,-1),point(j,1),point(j+1,1),point(j+1,-1)]);
        for (const s of sides) {
          const cap=[point(0,s),point(1,s),point(2,s),point(3,s)];
          f.face(i%2?steel:soot,s>0?cap:cap.reverse());
        }
      }
      axleRod(f,black,x,0,0,0.437,0.079);
      axleRod(f,gild(level),x+d*0.047,0,0,0.341,0.017);
      axleRod(f,iron(level),x+d*0.059,0,0,0.311,0.017);
      axleRod(f,bronze,x+d*0.064,0,0,0.173,0.051);
      for(let j=0;j<6;j++) {
        const a=j*tau/6;
        stud(f,x+d*0.071,0.12*cos(a),0.12*sin(a),0.032);
      }
      f.beam(black,[d*1.01,0,0],[d*1.01,0.329,0],0.053);
      axleRod(f,heart,d*1.088,0.329,0,0.047,0.199);
      axleRod(f,bronze,d*1.184,0.329,0,0.063,0.037);
    }
  }
  function pocket(f) {
    // Roll the leather lips up to meet the two side straps, leaving
    // the centre free for any of the three projectile silhouettes.
    const arc=(a,z)=>[0.203*sin(a),-0.199*cos(a),z*(0.128-0.082*absSin(a))];
    const absSin=a=>Math.abs(sin(a));
    for (let i=0;i<12;i++) {
      const a=(i/12-0.5)*pi, b=((i+1)/12-0.5)*pi;
      const points=[arc(a,-1),arc(a,1),arc(b,1),arc(b,-1)];
      f.face(i%4 ? hide : 0x794831,points);
      f.face(0x281611,points.reverse().map(([x,y,z])=>[x*1.032,y*1.032,z]));
    }
    for (const d of sides) {
      const path=Array.from({length:13},(_,i)=>[...arc((i/12-0.5)*pi,d),0.011]);
      f.sweep(0x99633e,path,6);
      f.hoop(bronze,d*0.202,0,0,0.033,0.009,0,pi/2,0,10);
    }
  }
  function cables(parent,fast) {
    const geo = new T.CylinderGeometry(1,1,1,fast?5:8);
    const mesh = new T.InstancedMesh(geo,new T.MeshPhongMaterial({color:0xb99363,shininess:9}),5);
    mesh.name = "双股投索与牵索";
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled=false;
    parent.add(mesh);
    const v=V(), up=V(0,1), q=new T.Quaternion(), m=new T.Matrix4();
    const segment=(i,a,b,w)=>{
      v.subVectors(a,b);
      const len=max(0.001,v.length());
      q.setFromUnitVectors(up,v.normalize());
      mesh.setMatrixAt(i,m.compose(a.lerp(b,0.5),q,v.set(w,len,w)));
    };
    const ring=new Form();
    ring.hoop(brass,0,0,0,0.038,0.01,0,pi/2,0,12);
    const keeper=finish(ring,parent,"脱钩环");
    return (p,after)=>{
      const hookY=axle+1.111*sin(p.arm), hookZ=-1.111*cos(p.arm);
      for (let i=0;i<2;i++) {
        const d=sides[i];
        const start=V(d*0.202,p.pouch.y,p.pouch.z);
        if (!i) segment(i,start,V(-0.202,p.tip.y,p.tip.z),0.013);
        else {
          // The right ring slides out over the pin. Its two halves
          // maintain length, with the loose tail lagging behind the cup.
          const loose=ease(after/0.23)*(1-ease((after-1.23)/0.64));
          const out=loose*(0.34+0.156*p.kick);
          const fall=p.sling+loose*(1.293-p.sling+0.186*sin(7.301*after));
          const link=(a,x)=>V(sin(x),-sin(a)*cos(x),cos(a)*cos(x)).multiplyScalar(C.rope*0.5);
          const knee=start.clone().add(link(fall-loose*0.401,out+loose*0.166));
          keeper.position.copy(knee).add(link(fall+loose*0.382,out-loose*0.212));
          keeper.rotation.z=out;
          segment(i,start,knee,0.013);
          segment(4,knee,keeper.position,0.013);
        }
        const spool=V(d*0.616,yDrum+radius,zDrum);
        const knuckle=V(d*0.247,hookY,hookZ);
        knuckle.lerp(V(d*0.337,yDrum+radius+0.113,zDrum+0.071),p.free);
        segment(i+2,knuckle,spool,0.016);
      }
      mesh.instanceMatrix.needsUpdate=true;
    };
  }
  function build(level, fast = false) {
    const root = new T.Group(), table = new T.Group();
    root.name = "配重抛石机";
    table.name = "回旋盘";
    root.add(table);
    let f=new Form();
    bearing(f,level,fast);
    finish(f,root,"轨座");
    f=new Form();
    turntable(f,level,fast);
    finish(f,table,"撑架与滑道");
    f=new Form();
    lever(f,level,fast);
    const arm=finish(f,table,"铁箍梢杆",0,axle);
    f=new Form();
    weight(f,level,fast);
    const box=finish(f,table,"铸铁配重箱");
    f=new Form();
    winch(f,level,fast);
    const drum=finish(f,table,"棘轮绞盘",0,yDrum,zDrum);
    f=new Form();
    for (const d of sides) {
      const x=d*0.876;
      f.beam(steel,[x,0,0],[x,0.153,-0.281],0.047,0.061);
      f.beam(bronze,[x,0.153,-0.281],[x,0.088,-0.337],0.041,0.056);
      axleRod(f,black,x,0,0,0.093,0.131);
      axleRod(f,bronze,x,0,0,0.053,0.154);
    }
    const pawl=finish(f,table,"止逆爪",0,yDrum+0.133,zDrum+0.381);
    f=new Form();
    pocket(f);
    const cup=finish(f,table,"牛皮弹袋");
    const strings=cables(table,fast);
    const loads=[0,1,2].map(i=>Art.sling.ammo(i));
    table.add(...loads);
    const rig={table,arm,box,drum,pawl,cup,strings,loads};
    root.userData.artillery=rig;
    move(root,null,0);
    return root;
  }
  const payout=a=>hypot(0.369,axle+1.111*sin(a)-yDrum-radius,-1.111*cos(a)-zDrum);
  function move(root, a, heading) {
    const rig=root.userData.artillery;
    const {table,arm,box,drum,pawl,cup,strings,loads}=rig;
    const p=C.pose(a);
    table.rotation.y=a?p.yaw-(root.userData.yaw||0):heading;
    arm.rotation.x=p.arm;
    box.position.set(0,p.joint.y,p.joint.z);
    box.rotation.x=-p.pendulum;
    const angle=(payout(p.arm)*(1-p.free)+p.free*0.379)/radius;
    drum.rotation.x=angle;
    const tooth=angle*teeth/tau;
    pawl.rotation.x=0.014+0.161*(tooth-Math.floor(tooth))+0.119*p.free+0.037*p.kick;
    cup.position.set(0,p.pouch.y,p.pouch.z);
    cup.rotation.x=0.736*ease((p.arm+0.62)/1.547)+0.18*p.kick;
    strings(p,a ? a.t-(a.wind ?? C.wind) : 0);
    for(let i=0;i<loads.length;i++){
      const m=loads[i];
      m.visible=!!(a && !a.fired && (a.kind??a.line?.kind)===i && a.t<(a.wind ?? C.wind));
      if(m.visible) {
        m.position.copy(cup.position);
        // Hand off from the boarding stop to the pouch while its
        // base still touches the trough, well before the arm accelerates.
        if(p.load<1) {
          m.position.y=C.track+0.024*(1-p.load);
          m.position.z=1.061+(p.pouch.z-1.061)*p.load;
        }
        m.rotation.x=i===1?0:3.742*(1-p.load);
      }
    }
  }
  function drop(d) {
    const m = d.trebuchet;
    if (!m) return;
    for (const [root, status] of m.initial) {
      root.visible = status.visible;
      move(root, null, status.heading);
    }
    Art.sling.drop(m);
    d.trebuchet = null;
  }
  function step(d, r, dt) {
    const engines = d.docks?.userData.trebuchets;
    if (!r || !d.life || !engines) return drop(d);
    const old = d.trebuchet;
    if (old && (old.r !== r || old.engines !== engines || old.life !== d.life)) drop(d);
    const m = d.trebuchet ??= { r, engines, life: d.life, initial: new Map() };
    for (const [at, root] of engines) {
      const rig = root.userData.artillery;
      if (!rig) continue;
      let status = m.initial.get(root);
      if (!status) {
        status = { visible: root.visible, heading: rig.table.rotation.y };
        m.initial.set(root, status);
      }
      root.visible = r.by.get(at)?.hp > 0;
      if (!root.visible) continue;
      const gun = r.guns?.find(e => e.at === at);
      if (!gun) continue;
      const a = gun.action;
      if (status.action === a && status.time === a?.t && status.yaw === gun.yaw) continue;
      move(root, a, gun.yaw - (root.userData.yaw || 0));
      status.action = a;
      status.time = a?.t;
      status.yaw = gun.yaw;
    }
    Art.sling.step(m, r, d);
  }
  return {build,step,drop};
})();
