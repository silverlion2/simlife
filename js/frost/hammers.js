"use strict";
// Work on a real southern foundry, in parcel coordinates. The town and
// the walking camera have separate life groups but read the same ledger.
Art.hammers = (() => {
  const { T, Form, pi, alloy, tile } = Art;
  const iron = alloy(0x394551), steel = alloy(0xa0a9ad), bronze = alloy(0xc18742);
  const beam = tile(0, 0x603b28), oak = tile(0, 0x98714b);
  const yards = new WeakMap();
  const deck = .068, face = .936, block = .22, line = 2.47;
  const { sin, cos, min, max, abs, sqrt, floor } = Math;
  const tau = pi*2, brown = Art.hide(0x573622), soot = Art.hide(0x302424);
  const both = [-1,1], V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
  const axis = V(0,1,0);
  const blend = (a,b,k) => a*(1-k)+b*k;
  const ease = (n) => { const k = min(1,max(0,n)); return k*k*(3-2*k); };
  const forge = [-1.64,1.015,1.28], pumpX = -2.523;
  const first = [.055,.084,.064];
  function mount(parent,f,name,x=0,y=0,z=0) {
    const o = f.bake();
    o.position.set(x,y,z);
    o.name = name;
    parent.add(o);
    return o;
  }
  function anvil(f,near) {
    f.rod(beam, block,.322,line,.613,.503,.61);
    f.rod(oak, block,.56,line,.634,.063,.634);
    for (const y of [.146,.505]) {
      f.rod(iron,block,y,line,.651,.057,.651);
      if (near) for (let j=0; j<8; j++) {
        const a = j*pi/4;
        f.rod(bronze,block+.326*Math.sin(a),y,line+.326*Math.cos(a),.028,.023,.028,pi/2,a);
      }
    }
    f.box(iron,block,.629,line,.347,.089,.511);
    for (const x of [-1,1]) for (const z of [-1,1]) {
      f.rod(steel,block+x*.143,.67,line+z*.203,.041,.056,.041);
    }
    f.box(iron,block,.746,line,.143,.182,.225);
    for (const d of [-1,1]) {
      f.beam(iron,[block,.648,line+.181*d],[block,.743,line+.033*d],.14);
      f.beam(iron,[block,.743,line+.039*d],[block,.861,line+.18*d],.14);
    }
    f.box(iron,block,.856,line,.179,.117,.536);
    f.box(steel,block,face-.019,line,.203,.038,.542);
    f.turn(iron,block,.877,line+.267,[[0,.083],[.093,.072],[.181,.042],[.238,.005]],.74,12,pi/2);
    f.rod(steel,block,.877,line+.271,.159,.019,.134,pi/2);
    if (near) {
      for (const d of both) {
        f.box(bronze,block+d*.104,.866,line-.024,.011,.022,.286);
        f.box(iron,block+d*.312,.462,line,.05,.212,.051);
        f.hoop(steel,block+d*.343,.457,line,.07,.012,0,pi/2,0,16);
      }
      f.box(soot,block,.937,line-.199,.04,.004,.045);
    }
  }

  // The wedge expands from the fixed inlet. The handle and leather
  // folds ride the same hinged lid as the worker's two gloved hands.
  function bellows(root,f,near) {
    const x = pumpX, y = .932, z = 1.531;
    const chest = new Form(), bag = new Form();
    for (const d of both) {
      for (const l of [1.704,2.436]) {
        f.box(beam,x+d*.189,.476,l,.089,.815,.085);
        f.box(iron,x+d*.189,.137,l,.098,.131,.095);
      }
      f.beam(oak,[x+d*.187,.193,2.433],[x+d*.187,.837,1.687],.062);
    }
    f.box(beam,x,.773,2.43,.462,.103,.076);
    f.box(iron,x,.727,2.43,.498,.035,.103);
    f.box(oak,x,.876,2.054,.54,.107,1.074);
    f.rod(steel,x,.986,z,.119,.601,.119,0,0,pi/2);
    f.rod(bronze,x,1.053,z+.027,.157,.194,.154,pi/2);
    f.sweep(bronze,[[x,1.058,z,.082],[x,1.078,z-.04,.082],[x+.168,1.082,z-.089,.056]],8);
    const folds = near ? 5 : 3;
    for (let j=0; j<folds*2; j++) {
      const corner = (d,t,i) => [d*(.113+.144*t+.033*(i%2)),t*i/(2*folds),t];
      for (const d of both) bag.face(j%2?brown:soot,[
        corner(d,.021,j),corner(d,1,j),corner(d,1,j+1),corner(d,.021,j+1),
      ]);
      bag.face(j%2 ? Art.hide(0x80442a):brown,[
        corner(-1,1,j),corner(1,1,j),corner(1,1,j+1),corner(-1,1,j+1),
      ]);
    }
    chest.box(oak,0,.014,.508,.536,.072,1.069);
    for (const a of [.061,.525,.943]) {
      chest.box(iron,0,.023,a,.559,.088,.061);
      for (const d of both) chest.rod(bronze,d*.225,.071,a,.025,.027,.026);
    }
    for (const a of [.663,1.041]) {
      chest.beam(iron,[.126,.069,a],[.398,.116,a],.036);
      chest.rod(bronze,.395,.116,a,.061,.053,.061,pi/2);
    }
    chest.rod(oak,.396,.117,.852,.046,.649,.046,pi/2);
    const gusset = mount(root,bag,"风囊",x,y,z), lid = mount(root,chest,"压杆",x,y,z);
    const bar = [V(),V()];
    return (open) => {
      const angle = .163+.306*open;
      lid.rotation.x = -angle;
      gusset.scale.y = sin(angle);
      gusset.scale.z = cos(angle);
      for (let i=0;i<2;i++) bar[i].set(.396,.117,.852+both[i]*.157).applyQuaternion(lid.quaternion).add(lid.position);
      return bar;
    };
  }
  // Forge the retaining band, stopper and tether hook. Stone, oil and
  // rope are visible on the rack but stay well clear of the hot face.
  function stock(f,kind,stage,near) {
    const x = block, z = line, y = face+first[kind];
    const fire = Art.lit(stage>.45 ? 0xffa446 : 0xff7323), scale = Art.lit(0xffcc64);
    f.box(fire,x,y-.019,z,.116,.038,.164);
    f.box(scale,x,y-.005,z,.099,.011,.112);
    f.box(iron,x,y-.041,z,.113,.022,.173);
    if (kind===0) {
      f.sweep(fire,[[x,y-.031,z,.026],[x+.015,y-.036,z-.101,.024],
        [x+.041,y-.037,z-.157,.024],[x+.095,y-.053,z-.207,.021]],8);
    } else if (kind===1) {
      f.rod(bronze,x,y-.061,z,.158,.034,.158);
      f.rod(fire,x,y-.031,z,.124,.048,.124);
      f.hoop(scale,x,y-.017,z,.064,.01,pi/2,0,0,14);
    } else {
      f.sweep(fire,[[x,y-.028,z-.056,.02],[x+.006,y-.032,z-.16,.021],
        [x-.037,y-.042,z-.211,.021],[x-.086,y-.046,z-.176,.014],[x-.082,y-.042,z-.124,.003]],7);
    }
    if (!near) return;
    for (const d of both)
      f.box(iron,x+d*.102,.914,z-.206,.042,.04,.046);
    const rack=1.899, row=2.235;
    f.box(beam,rack,.251,row,.638,.341,.657);
    f.box(oak,rack,.441,row,.716,.084,.741);
    for (const d of both) {
      f.box(iron,rack+.251*d,.273,row,.049,.42,.693);
      f.box(iron,rack,.522,row+.24*d,.57,.08,.058);
    }
    if (kind===0) {
      f.rock(tile(4,0x84796d),rack,.703,row,.51,.477,.513);
      f.hoop(iron,rack,.706,row,.249,.019,pi/2,0,0,18);
    } else if (kind===1) {
      f.turn(tile(3,0x8b381a),rack,.481,row,[[0,.11],[.069,.18],[.201,.222],[.311,.191],[.419,.077],[.479,.092]],1,16);
      for (const a of [.11,.289,.451]) f.rod(bronze,rack,.48+a,row,a>.4 ? .178 : .421,.044,a>.4 ? .178 : .421);
      f.rod(brown,rack,.958,row,.136,.091,.136);
    } else {
      f.rod(brown,rack,.689,row,.31,.404,.31);
      for (let j=0; j<10; j++) f.hoop(j%2?oak:beam,rack,.509+j*.039,row,.171,.023,pi/2,.013,0,19);
      for (const d of both) f.rod(iron,rack,.691+.155*d,row,.437,.04,.437);
    }
  }

  const gloves = Art.hide(0x773f26), sole = Art.hide(0x291f1e);
  function lower(f,helper,near) {
    const linen = Art.pelt(helper ? 0x384f61:0x3c3541);
    for (const d of both) {
      const x = d*.146, z = d*(helper ? .089 : .166);
      f.turn(linen,x*.87,.52,z*.49,[[-.136,.062],[.044,.074],[.223,.095],[.343,.102],[.461,.089]],
        1.178,near?13:7,-z*.963,0,.075*d);
      f.turn(sole,x,0,z,[[.024,.062],[.143,.051],[.216,.059],[.326,.073],[.454,.065]],1.23,near?13:7);
      f.rock(sole,x,.068,z+.044,.141,.126,.288,0,.137*d);
      f.rock(soot,x,.031,z+.049,.146,.065,.302,0,.137*d);
      for (const h of [.144,.371,.414]) {
        f.rod(brown,x,h,z,h<.17 ? .121 : .154,.036,h<.17 ? .143 : .173);
        if (near) f.box(bronze,x+d*.064,h,z+.053,.024,.029,.024);
      }
    }
    f.turn(linen,0,.909,0,[[-.153,.164],[-.068,.181],[.054,.147]],.77,near?14:9);
  }
  function panel(f,coat,rows,near) {
    const n=near?12:6, hem=[[],[]];
    let previous;
    for (const [y,w,r,bottom,bias=0] of rows) {
      const row = [];
      for (let i=0; i<=n; i++) {
        const k = 2*i/n-1, x = k*w, z = r*(1-.48*k*k)+bias*k;
        row.push([x,y-(1-k*k)*bottom,z+.006*cos(k*10)]);
        if (previous && i) f.face(coat,[previous[i-1],previous[i],row[i],row[i-1]]);
      }
      if (near && !previous) f.sweep(soot,row.map(p=>[...p,.007]),6);
      for (const i of [0,1]) hem[i].push([...row[i*n],.005]);
      previous = row;
    }
    if (near) for (const strip of hem) f.sweep(soot,strip,6);
  }
  function tunic(helper,near) {
    const f = new Form(), linen = Art.pelt(helper ? 0x508487:0xb89666);
    const coat = Art.hide(helper ? 0x593022:0x84482c);
    const shape = [[-.033,.147],[.094,.151],[.19,.164],[.314,.197],[.421,.196],[.453,.163],[.497,.071]];
    f.turn(linen,0,0,0,shape,.679,near?18:9);
    panel(f,coat,[[.023,.147,.136,0],[.133,.153,.133,0],[.241,.162,.149,0],
      [.365,.143,.161,.017],[.427,.123,.15,.013]],near);
    f.turn(soot,0,.091,0,[[-.032,.161],[0,.163],[.038,.158]],.91,near?17:9);
    f.box(bronze,0,.092,.151,.077,.049,.019);
    f.box(soot,0,.092,.161,.044,.024,.008);
    for (const d of both) {
      f.beam(coat,[d*.102,.398,.124],[d*.132,.48,.031],.037,.018);
      f.beam(coat,[d*.132,.48,.041],[d*.134,.444,-.079],.035,.018);
      const sling = [[d*.131,.452,-.071],[d*.081,.388,-.13],[d*.018,.295,-.139],
        [-d*.042,.213,-.123],[-d*.146,.124,-.071]];
      for (let i=1;i<sling.length;i++) f.beam(brown,sling[i-1],sling[i],.034,.023);
      f.rod(bronze,d*.092,.391,-.136,.018,.019,.018,pi/2);
      f.rod(bronze,d*.102,.406,.12,.022,.018,.022,pi/2);
      if (near) {
        for (let i=0; i<5; i++) {
          const x=(.014+i*.025)*d;
          f.rock(Art.hide(0xd09156),x,.073,.149*(1-x*x*17),.013,.005,.005);
        }
        for (const z of [-.074,.055]) f.rod(bronze,d*.148,.094,z,.013,.018,.011,0,0,pi/2);
        f.sweep(soot,[[d*.155,.084,-.017,.022],[d*.183,.014,-.017,.016],[d*.191,.012,.047,.01]],5);
      }
    }
    f.rod(Art.complexion(helper?0xc28f6e:0xba7958),0,.502,.024,.117,.148,.122);
    f.turn(Art.pelt(helper?0xb57837:0x883323),0,.49,.012,[[-.027,.086],[-.006,.107],[.013,.101],[.046,.085]],1,near?15:8,.173);
    f.hoop(bronze,.056,.458,.094,.025,.004,.154,0,0,12);
    return f;
  }
  function visage(helper,near) {
    const f = new Form(), skin = Art.complexion(helper?0xc79570:0xb97853);
    const hair = helper ? 0x42251f : 0x423431, shine = helper ? 0x814932:0x7f6652;
    if (near) {
      Art.visage.face(f,helper?1:4,[skin,hair,shine,0x65463b,0xbfa16b,0x281d1b,0x76a699],
        {eyes:f,brows:f,mouth:f,chin:f});
    } else {
      f.rock(skin,0,-.013,0,.242,.297,.251);
      f.rock(skin,0,-.035,.119,.044,.064,.063);
    }
    f.turn(Art.pelt(hair),0,0,-.021,[[-.059,.089],[.038,.13],[.088,.138],[.145,.092],[.174,.012]],1.087,near?17:9);
    const scarf=Art.pelt(helper?0x9b5422:0x484345);
    f.turn(scarf,0,.072,-.01,[[-.027,.138],[-.006,.144],[.015,.143],[.041,.132]],1.126,near?18:10,-.13);
    f.rock(Art.pelt(hair),0,.019,-.094,.228,.224,.137);
    if (helper) {
      f.orb(Art.pelt(hair),0,.046,-.163,.177,.167,.16);
      f.rod(bronze,0,.052,-.149,.167,.033,.167);
      for (const d of both) f.sweep(scarf,[[0,.051,-.159,.043],[d*.049,-.018,-.193,.038],[d*.073,-.121,-.181,.015]],5);
    } else {
      f.turn(Art.pelt(hair),0,-.049,.047,[[-.163,.008],[-.121,.062],[-.088,.091],[-.032,.1]],.828,near?14:7,-.21);
    }
    if (near) {
      for (const d of both) {
        if (!helper) {
          f.sweep(Art.pelt(hair),[[d*.104,.056,.068,.026],[d*.101,.007,.066,.022],
            [d*.096,-.061,.063,.028],[d*.071,-.099,.067,.031]],7);
          f.sweep(Art.pelt(shine),[[d*.004,-.049,.141,.008],[d*.04,-.054,.125,.012],[d*.063,-.073,.113,.008]],5);
        }
        for (let i=0;i<8;i++) {
          const k=i/8, x=(.005+.084*k)*d;
          const z=.124-.035*k*k;
          if (!helper) f.sweep(Art.pelt(i%4?hair:shine),[[x,-.056+.029*k,z,.013],[x*.96,-.092,z+.016,.015],
            [x*.87,-.151+k*.037,z+.011,.015],[x*.712,-.214+k*.056,z-.011,.002]],6);
          f.sweep(Art.pelt(i%3?hair:shine),[[x,.106,z-.028,.016],[x*.93,.15,z-.061,.016],
            [x*.82,.176-.041*k,-.027,.022],[x*.971,.118,-.106,.006]],6);
        }
      }
    }
    return f;
  }
  // Two rigid links end at the grip. The wrist stays on the shaft
  // while the shoulders follow the spine, and the elbow takes up slack.
  function sleeve(root,d,helper,near) {
    const upper = new Form(), lower = new Form(), hand = new Form();
    const linen = Art.pelt(helper ? 0x438184 : 0xcba771), skin = Art.complexion(helper?0xc38d68:0xb57550);
    const a = .328, b = .312;
    upper.turn(linen,0,0,0,[[-.067,.027],[-.034,.072],[.052,.086],[.122,.078],[.181,.086],[.223,.063]],1,near?15:8);
    upper.turn(skin,0,0,0,[[.213,.059],[.274,.05],[a,.058],[a+.044,.029]],1,near?13:7);
    upper.rod(Art.pelt(0xe0c69e),0,.211,0,.156,.052,.158);
    lower.turn(skin,0,0,0,[[-.045,.023],[.011,.057],[.059,.064],[.131,.054],[.252,.038]],1,near?13:7);
    lower.turn(gloves,0,0,0,[[.104,.063],[.153,.065],[.231,.048],[.285,.043],[b,.05]],1,near?13:7);
    for (const h of [.134,.238]) {
      lower.rod(soot,0,h,0,h<.16 ? .139 : .11,.027,h<.16 ? .139 : .11);
      if (near) lower.rod(bronze,0,h,h<.16 ? .069 : .058,.017,.011,.016,pi/2);
    }
    hand.rock(gloves,d*.01,0,-.016,.114,.128,.113);
    if (near) {
      for (let j=0;j<4;j++) {
        const y = -.039+j*.026;
        hand.sweep(j%2 ? brown : gloves,[[d*.04,y,-.028,.018],[d*.042,y,.019,.016],
          [d*.011,y,.039,.015],[-d*.018,y,.031,.013],[-d*.031,y,.011,.012]],6);
      }
      hand.sweep(gloves,[[-d*.042,-.001,-.039,.024],[-d*.05,.037,-.004,.021],[-d*.031,.054,.025,.018]],7);
    }
    const shoulder = mount(root,upper,"上袖"), wrist = mount(root,lower,"臂鞲"), palm = mount(root,hand,"握柄");
    const forward = V(), elbow = V(), normal = V();
    return (body,target,rotation) => {
      shoulder.position.set(.176*d,.416,0).applyQuaternion(body.quaternion).add(body.position);
      forward.subVectors(target,shoulder.position);
      const dist = max(.002,forward.length());
      forward.multiplyScalar(1/dist);
      const t = (a*a-b*b+dist*dist)/(2*dist);
      normal.set(.726*d,-1,-.651).projectOnPlane(forward).normalize();
      elbow.copy(shoulder.position).addScaledVector(forward,t).addScaledVector(normal,sqrt(max(0,a*a-t*t)));
      shoulder.quaternion.setFromUnitVectors(axis,forward.subVectors(elbow,shoulder.position).normalize());
      wrist.quaternion.setFromUnitVectors(axis,forward.subVectors(target,elbow).normalize());
      wrist.position.copy(elbow);
      palm.position.copy(target);
      palm.quaternion.copy(rotation);
    };
  }
  function worker(station,helper,near) {
    const f = new Form();
    lower(f,helper,near);
    const stride = helper ? .071 : .123;
    panel(f,helper ? Art.hide(0x593525):Art.hide(0x713c24),[[.514,.219,.234,.059,stride],
      [.619,.218,.228,.024,stride*.94],[.781,.211,.221,.011,stride*.64],
      [.897,.208,.193,.007,stride*.42],[.931,.191,.168,.004,stride*.29],[1.011,.149,.147,0]],near);
    const root = helper ? mount(station,f,"鼓风工",-1.603,deck,2.432):mount(station,f,"锻工",.954,deck,2.372);
    root.rotation.y = helper ? -pi/2:-1.246;
    const inv = root.quaternion.clone().invert();
    const torso = mount(root,tunic(helper,near),"皮围裙",0,.931,0);
    const head = mount(torso,visage(helper,near),"额巾",0,.662,.037);
    head.scale.setScalar(.756);
    const arms=both.map(d=>sleeve(root,d,helper,near));
    function lean(bend,turn,roll,time) {
      const glance = helper ? ease((cos(time*1.519)-.347)/.653) : 0;
      torso.rotation.set(bend,turn+.157*glance,roll,"YXZ");
      torso.position.y = .931+.004*sin(time*3.22)-.037*bend;
      const yaw=.077-.444*turn+.028*cos(time*2.94)+(helper ? .157+.712*glance:0);
      head.rotation.set(.341-.364*bend-.237*glance,yaw,-.423*roll);
    }
    const local = (p) => p.sub(root.position).applyQuaternion(inv);
    return {root,torso,arms,lean,local};
  }

  function drive(root,near) {
    const {arms,local,lean,torso} = worker(root,true,near);
    const from = V(), to = V(), bar = V(), grip = new T.Quaternion();
    return (time,lift,handles) => {
      lean(.179+.239*(1-lift),.061*sin(time*2.927),.043*(1-lift),time);
      local(from.copy(handles[0]));
      local(to.copy(handles[1]));
      grip.setFromUnitVectors(axis,bar.subVectors(to,from).normalize());
      arms[0](torso,from,grip);
      arms[1](torso,to,grip);
    };
  }
  const facePoint = [0,.336,.124], shaft = .428;
  function forgeTools(near) {
    const hammer = new Form(), tongs = new Form();
    // Keep the ash shaft in the warm-lit articulated pass. The dark
    // building material otherwise vanishes against the rack at dusk.
    hammer.rod(Art.hide(0xb9824a),0,.121,0,.041,.511,.043);
    hammer.rod(brown,0,-.036,0,.046,.186,.046);
    for (const y of [-.135,.079,.249,.287]) hammer.rod(bronze,0,y,0,.051,.017,.051);
    hammer.box(iron,0,.336,-.027,.102,.101,.201);
    hammer.box(steel,0,.336,.084,.112,.109,.046);
    hammer.box(alloy(0xd9d0ba),0,.336,.115,.101,.098,.018);
    hammer.box(steel,0,.336,-.143,.086,.047,.042);
    hammer.rod(iron,0,.382,0,.061,.023,.062);
    for (const d of both) {
      hammer.rod(bronze,d*.051,.336,0,.033,.009,.033,0,0,pi/2);
      tongs.sweep(iron,[[d*.014,-.091,0,.011],[d*.016,.058,0,.011],[d*.027,.161,0,.009],
        [0,.264,d*.008,.015],[-d*.026,.354,0,.013],[-d*.021,shaft,0,.009]],near?8:5);
      tongs.box(steel,d*.021,shaft,0,.024,.029,.03);
      if (near && d>0) for (let j=0; j<6; j++) {
        hammer.rod(soot,0,j*.022-.119,0,.048,.005,.048);
      }
    }
    tongs.rod(bronze,0,.264,0,.03,.054,.03,pi/2);
    return [hammer,tongs];
  }
  function smith(station,kind,near) {
    const {root,arms,lean,local,torso} = worker(station,false,near);
    const [hammer,tongs] = forgeTools(near), head = mount(root,hammer,"落锤"), clamp = mount(root,tongs,"锻钳");
    const strike = local(V(block,face+first[kind],line));
    const offset = V(...facePoint).applyAxisAngle(V(1,0,0),pi/2);
    const low = strike.clone().sub(offset), high = V(-.247,1.629,.29);
    const tip = local(V(block,face+first[kind]-.021,line+.086));
    const pull = V(), jaw = V();
    return (t,phase) => {
      const rebound = .078*sin(pi*ease((phase-.042)/.105));
      const lift = rebound + ease((phase-.142)/.491) * (1-ease((phase-.657)/.316));
      const arc = sin(pi*lift);
      lean(.421-.241*lift,.115-.263*lift,.079-.165*lift,t);
      head.position.lerpVectors(low,high,lift);
      head.position.z += .203*arc;
      head.position.x -= .045*arc;
      head.rotation.set(blend(pi/2,-.55,lift),.079*lift,-.177*lift);
      arms[0](torso,head.position,head.quaternion);
      // Pivot tongs at the workpiece. Their handle follows the off hand,
      // rather than drifting through the other hand as the torso turns.
      pull.set(.214,1.074+.067*lift,.449-.084*lift);
      jaw.subVectors(tip,pull).normalize();
      clamp.quaternion.setFromUnitVectors(axis,jaw);
      clamp.position.copy(tip).addScaledVector(jaw,-shaft);
      arms[1](torso,clamp.position,clamp.quaternion);
    };
  }

  // Hot scale leaves the exact impact point, stretching into short
  // streaks along the projected ballistic velocity. Floor contact,
  // drifting coals and the forge glow share one small instanced draw.
  const vertexShader = `
    attribute vec4 pivot;
    attribute vec4 seed;
    uniform float time, since, heat;
    varying vec2 st;
    varying vec3 opacity;
    void main(){
      float type = pivot.w;
      vec3 p = pivot.xyz;
      st = position.xy;
      vec2 size, dir = vec2(0.,1.);
      float fade = 1., age = 0.;
      if(type < .5) {
        p.xz += position.xy * seed.xy;
        opacity = vec3(type, seed.z, age);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
        return;
      } else if(type < 1.5) {
        size = vec2(.78,.52);
        fade = .41 * heat;
      } else if(type < 2.5) {
        age = fract(seed.x + time*seed.y);
        p.x += .071*sin(age*8. + seed.z);
        p.y += age * .476;
        p.z += age * .107;
        size = vec2(.008,.017);
        fade = .864*sin(age*3.14159);
      } else if(type < 3.5) {
        age = since/seed.w;
        p += seed.xyz*since;
        p.y -= 4.905*since*since;
        vec2 v = (modelViewMatrix*vec4(seed.xyz-vec3(0.,9.81*since,0.),0.)).xy;
        float lengthV = max(.001, length(v));
        dir = v/lengthV;
        size = vec2(.0069, .013+lengthV*.014) * (1.-.64*min(1.,age));
        fade = step(.094,p.y)*(1.-smoothstep(.22,1.,age));
      } else {
        size = vec2(.092+max(.0,.34-since*1.77));
        fade = .131 + .733*(1.-smoothstep(.0,.209,since));
      }
      opacity = vec3(type,fade,age);
      vec4 eye = modelViewMatrix*vec4(p,1.);
      eye.xy += vec2(dir.y,-dir.x)*size.x*st.x + dir*size.y*st.y;
      gl_Position = projectionMatrix*eye;
    }
  `;
  const fragmentShader = `
    varying vec2 st;
    varying vec3 opacity;
    void main(){
      float type = opacity.x, age = opacity.z;
      float n = dot(st,st);
      if(n > 1. || opacity.y <= .0) discard;
      float alpha = 1.-n;
      vec3 tint;
      if(type < .5) {
        tint = vec3(.009,.004,.003);
        alpha *= alpha * alpha;
      } else if(type < 1.5 || type > 3.5) {
        tint = mix(vec3(1.,.108,.008),vec3(1.,.446,.042),alpha*alpha);
        alpha *= alpha*alpha;
      } else {
        tint = mix(vec3(1.,.769,.241),vec3(.983,.081,.006),min(1.,age+.43*n));
        alpha = smoothstep(.0,.54,alpha);
      }
      gl_FragColor = vec4(tint,alpha*opacity.y);
      #include <colorspace_fragment>
    }
  `;
  function light(root,kind,near,helper,low) {
    const anchors = [], scatter = [];
    function add(k,x,y,z,a,b,c,e=0) {
      anchors.push(x,y,z,k);
      scatter.push(a,b,c,e);
    }
    add(0,block,deck+.006,line,.622,.651,.851);
    add(0,pumpX,deck+.006,2.024,.68,1.014,.667);
    if (kind>=0) {
      for (const [x,z] of [[.954,2.372],[-1.603,2.432]]) {
        if (x<0 && !helper) continue;
        add(0,x,deck+.008,z,.914,.821,.677);
        if (near) for (const d of both) {
          add(0,x-d*(x<0 ? .089 : .166),deck+.009,z+d*.146,.356,.199,.861);
        }
      }
      const [x,y,z] = forge, rand = Art.random(9491);
      add(1,x,y+.102,z+.175,0,0,0);
      for (let i=0;i<(near?17:6);i++) add(2,x+(rand()-.5)*.719,y,z+.031,rand(),.797+rand(),i*.769);
      add(4,block,face+first[kind]+.028,line,0,0,0);
      for (let i=0;i<(near?35:12);i++) {
        const a=rand()*tau, speed=1.129+2.314*rand();
        add(3,block,face+first[kind]+.021,line,cos(a)*speed,.411+rand()*1.736,sin(a)*speed,.202+rand()*.344);
      }
    }
    const geometry = new T.InstancedBufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
    geometry.setIndex([0,1,2,0,2,3]);
    geometry.setAttribute("pivot",new T.InstancedBufferAttribute(new Float32Array(anchors),4));
    geometry.setAttribute("seed",new T.InstancedBufferAttribute(new Float32Array(scatter),4));
    geometry.instanceCount = anchors.length/4;
    geometry.boundingSphere = new T.Sphere(V(0,1,2.219),4.147);
    const uniforms = {time:{value:0},since:{value:1},heat:{value:1}};
    const effects = new T.Mesh(geometry,new T.ShaderMaterial({
      uniforms, vertexShader, fragmentShader, side:T.DoubleSide, transparent:true, depthWrite:false,
    }));
    effects.material.forceSinglePass = true;
    effects.renderOrder = 2;
    effects.name = "飞鳞";
    root.add(effects);
    if (kind<0) return;
    // The brazier raymarcher works in world space. Store actual coals,
    // including the lot rotation and the street's relocated life group.
    root.updateWorldMatrix(true,false);
    const pots = [-1,0,1].map(d=>{
      const p = V(forge[0]+.229*d,forge[1],forge[2]+.021*d).applyMatrix4(root.matrixWorld);
      return {x:p.x,y:p.y,z:p.z,k:1-.193*abs(d)};
    });
    const fire = Art.braziers(1,pots,low,.303,near);
    fire.name = "风炉";
    fire.frustumCulled = false;
    root.add(fire);
    return (time,age,lift,reduced) => {
      uniforms.since.value = reduced ? 1:age;
      uniforms.time.value = fire.userData.time.value = reduced ? 0:time;
      const k = reduced ? .91 : 1.143-.298*lift+.044*cos(time*31);
      uniforms.heat.value = k;
      const size = .296*k;
      fire.material.uniforms.scaleFire.value = size;
      // Expanding the volume must not lift the base off the coals.
      for (let i=0; i<pots.length; i++) {
        fire.instanceMatrix.array[i*16+13] = pots[i].y+.781*size*pots[i].k;
      }
      fire.instanceMatrix.needsUpdate = true;
    };
  }

  // Only this rig receives furnace bounce. Apply it after the moving
  // joints are resolved, in workshop space so rotating a lot also rotates
  // the lights. Always start with the undamaged material colours.
  function anneal({geom,base},time,heat,flash,mood,reduced) {
    const p=geom.attributes.position.array, n=geom.attributes.normal.array;
    const color=geom.attributes.color, c=color.array;
    const sky=mood===2 ? 1.013 : mood===0 ? .693 : .383;
    const hearth=sky*(reduced ? .518 : .604-.197*heat+.038*cos(time*31));
    const work=sky*(reduced ? .155 : .137+.633*flash);
    for (let i=0; i<p.length; i+=3) {
      const x=p[i], y=p[i+1], z=p[i+2], u=n[i], v=n[i+1], w=n[i+2];
      let dx=forge[0]-x, dy=forge[1]+.191-y, dz=forge[2]+.241-z;
      let sq=dx*dx+dy*dy+dz*dz+.123;
      let amount=hearth*(.107+max(0,(dx*u+dy*v+dz*w)/sqrt(sq)))/(.481+sq);
      dx=block-x;
      dy=face+.136-y;
      dz=line-z;
      sq=dx*dx+dy*dy+dz*dz+.063;
      amount+=work*(.138+max(0,(dx*u+dy*v+dz*w)/sqrt(sq)))/(.334+sq);
      // Preserve dark hide and steel. Linen and cheeks catch more
      // reflected colour, including the brief flash of an impact.
      const red=base[i], amber=min(1.52,amount);
      c[i]=red+amber*(.144+red*.932);
      c[i+1]=base[i+1]+amber*(.032+red*.309);
      c[i+2]=base[i+2]+amber*(.008+red*.071);
    }
    color.needsUpdate=true;
  }

  function make(d,q,near,low,kind,stage,helper) {
    const l = q.station, t = l.t, active = kind>=0;
    const root = new T.Group(), f = new Form();
    root.name = "军械坊锻台";
    root.position.set(q.x,Art.parcels.worldY-d.life.position.y,q.z);
    root.rotation.y = t.r*pi*.5;
    d.life.add(root);
    anvil(f,near);
    const hinge = bellows(root,f,near);
    if (active) stock(f,kind,stage,near);
    else {
      const [tool] = forgeTools(near);
      mount(root,tool,"收锤",block,face+.033,line-.209).rotation.set(-.071,pi/2,pi/2,"XYZ");
    }
    mount(root,f,"铁砧");
    const forge = active ? smith(root,kind,near) : null;
    const pump = helper ? drive(root,near) : null;
    const bake = Art.articulate(root,false,{local:true,bounds:new T.Sphere(V(0,1.31,2.11),3.937)});
    const glow = light(root,kind,near,helper,low);
    const rate = .828 + .053*t.l + .017*kind;
    function pose(time,reduced,impact,mood) {
      const beat = time*rate, phase = impact ? 0 : beat-floor(beat);
      const lift = helper ? .5+.5*cos(tau*(beat*.5-.21)) : 0;
      const bar = hinge(lift);
      pump?.(time,lift,bar);
      forge?.(time,phase);
      glow?.(time%4096,phase/rate,lift,reduced);
      bake();
      if (near && active) anneal(root.userData.hitSurface,time,lift,1-ease(phase/.22),mood,reduced);
    }
    return {root,pose,rate};
  }
  function refresh(d) {
    const previous = yards.get(d), shops = new Map();
    for (const l of d.work.stages) {
      if (l.t?.k !== 19) continue;
      const p = Art.parcels.center(l.t);
      let q = previous?.shops.get(l.at);
      if (!q) q = { clock:(l.at*.177)%1, near:false };
      else previous.shops.delete(l.at);
      q.x = p.x;
      q.z = p.z;
      q.station = l;
      shops.set(l.at,q);
    }
    drop(d);
    const state = {work:d.work,net:d.net,shops};
    yards.set(d,state);
    return state;
  }
  function step(d,dt,v=d.view) {
    if (!d.work?.stages || !d.life || d.sally?.r) return drop(d);
    let state = yards.get(d);
    if (!state || state.work !== d.work || state.net !== d.net) state = refresh(d);
    const eye = d.pose ?? v.stroll?.camera?.position;
    const low = v.quality === "fast" || (v.software && v.quality !== "fine");
    const reduced = v.feedback === false || v.feedback === 0;
    for (const [at,q] of state.shops) {
      if (d.veil?.has(at)) {
        if (q.root) q.root.visible=false;
        continue;
      }
      const l = q.station, job = l.open && l.team > 0 ? l.workshop : null;
      const kind = job?.kind ?? -1, stage = job ? job.progress/job.total:0;
      const helper = kind>=0 && l.team>=2;
      const distance = eye ? Math.hypot(q.x-eye.x,q.z-eye.z) : 0;
      if (!d.pose && distance>=53) {
        if (q.root) q.root.visible=false;
        continue;
      }
      const range = d.pose ? min(29,d.pose.h*1.204+4) : 13;
      const near = (d.pose?.h ?? 0) < (q.near ? 31 : 27) && distance < range+(q.near?3:0);
      const key = kind*1000+stage*100+l.t.l*10+l.t.r;
      if (q.root?.parent !== d.life || q.near !== near || q.key !== key || q.low !== low || q.helper !== helper) {
        if (q.root) Art.release(q.root);
        Object.assign(q,make(d,q,near,low,kind,stage,helper),{key,near,low,helper,tick:-1});
      }
      q.root.visible=true;
      // The town clock owns production. Changing the camera can only
      // vary the pose sampling rate and never submits a second shift.
      const hz = near ? (low ? 24:54) : (low ? 8:15);
      if (kind>=0) q.clock += dt;
      const tick = floor(q.clock*hz), beat = floor(q.clock*q.rate);
      // A distant low-rate rig must still show the contact frame before
      // a rebound. The same pulse starts the hot scale and the tool.
      const impact = q.tick>=0 && q.beat!==beat;
      if (tick===q.tick && q.reduced===reduced && q.mood===v.mood && !impact) continue;
      q.pose(q.clock,reduced,impact,v.mood);
      q.mood = v.mood;
      q.beat = beat;
      q.reduced = reduced;
      q.tick = tick;
    }
  }
  function drop(d) {
    const state = yards.get(d);
    if (!state) return;
    for (const q of state.shops.values()) if (q.root) Art.release(q.root);
    yards.delete(d);
  }
  return {step,drop};
})();
