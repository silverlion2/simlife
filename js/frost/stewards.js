"use strict";
// A street view of the signed South Quay dispatch. This module never
// advances a settlement, removes a ration or adds a delivery to traffic.
Art.stewards = (() => {
  const {T,Form,pi,alloy,tile,hide,pelt} = Art;
  const {sin,cos,abs,floor,max,min,sqrt} = Math;
  const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
  const tau = 2*pi, signs=[-1,1], booths = new WeakMap();
  const iron = alloy(0x394156), steel = alloy(0xb5c2bc), gold = alloy(0xe9ba69), brass = alloy(0xb57f40);
  const oak = tile(0,0xae7045), dark=tile(0,0x573623), wood=tile(0,0x815134);
  const reed=hide(0x936340), rush=hide(0xce985f), linen=pelt(0xecd199), leather=hide(0x513328);
  const top=.937, floorY=.068, scaleX=-.746, scaleZ=.883, panY=1.089, load=.074;
  const sourceX=-.163, sourceZ=.826, dropX=.691, dropZ=.866, cycle=8.273;
  const change=(v,a,b)=>{ const t=min(1,max(0,(v-a)/(b-a))); return t*t*(3-2*t); };
  const during=(t,a,b,c,d)=>change(t,a,b)*(1-change(t,c,d));
  const mix=(a,b,k)=>a+(b-a)*k;
  function mount(parent,f,name,x=0,y=0,z=0) {
    const node=f.bake();
    node.position.set(x,y,z);
    node.name=name;
    parent.add(node);
    return node;
  }

  function counter(f,near) {
    for (const d of signs) {
      for (const z of [.742,1.085]) {
        const x=1.041*d;
        f.box(dark,x,.502,z,.103,.842,.113);
        f.box(iron,x,.154,z,.134,.164,.126);
        f.box(brass,x,.209,z,.141,.027,.133);
        f.beam(wood,[x,.505,z],[x-.332*d,.858,z],.065);
      }
      f.box(wood,0,.814,.91+.189*d,2.197,.105,.062);
    }
    for (let i=0;i<4;i++) f.box(i%2?wood:oak,0,top-.038,.703+i*.132,2.322,.076,.128);
    f.box(dark,0,.479,.827,2.042,.507,.091);
    for (const y of [.238,.697]) f.box(oak,0,y,.892,1.997,.039,.046);
    for (let i=-6;i<=6;i++) {
      f.box(i%2 ? wood:oak,i*.145,.474,.879,.142,.441,.025);
      if (near) f.rod(brass,i*.145,.637,.891,.026,.021,.026,pi/2);
    }
    f.box(pelt(0x1d5048),.127,.939,.947,.334,.008,.384);
    f.box(pelt(0x1e5751),.127,.635,1.175,.334,.62,.013);
    for (const d of signs) f.box(gold,.127+d*.151,.637,1.184,.007,.604,.007);
    for (let j=0;j<6;j++) {
      const y=.464+j*.052;
      for (const d of signs) f.rock(gold,.127+d*.037,y,1.19,.039,.089,.02,0,0,-d*.579);
    }
    f.rod(brass,.127,.54,1.197,.013,.342,.011);
    if (near) for (let i=0;i<13;i++) {
      f.rod(linen,-.014+i*.023,.304,1.179,.012,.054+.019*sin(i),.012);
    }
  }

  // Deep woven linen boxes hide the change of tray between deliveries.
  // Only one carrier and one portion ever move between them.
  function hamper(root,f,x,z,near) {
    const rim = 1.199, input=x===sourceX, flap=new Form();
    for (const d of signs) {
      const opens=input ? d<0 : d>0;
      const face=opens ? flap:f, base=opens ? top:0;
      f.box(reed,x+.214*d,1.073,z,.025,.251,.386);
      face.box(reed,x,1.073-base,z+.185*d,.441,.251,.019);
      face.rod(rush,x,rim-base,z+.183*d,.022,.463,.023,0,0,pi/2);
      f.rod(rush,x+.212*d,rim,z,.021,.391,.023,pi/2);
      for (let j=0;j<(near?8:4);j++) {
        const y=top+.033+j*(near ? .029 : .058);
        const c=j%2?reed:rush;
        face.box(c,x,y-base,z+.197*d,.438,.018,.014);
        f.box(c,x+.229*d,y,z,.018,.019,.389);
      }
    }
    const front=input?f:flap, base=input?0:top;
    if (near) for (let i=-3;i<=3;i++) {
      front.box(i%2?reed:leather,x+i*.068,1.076-base,z+.199,.013,.255,.012);
    }
    front.box(leather,x,1.121-base,z+.207,.057,.108,.018);
    front.rod(brass,x,1.134-base,z+.218,.027,.011,.027,pi/2);
    const cap=new Form();
    cap.box(pelt(0x975a34),0,.014,.196,.476,.031,.393);
    for (const d of signs) {
      cap.box(leather,d*.116,.026,.19,.035,.023,.396);
      cap.rod(brass,d*.116,.042,.34,.022,.014,.022);
    }
    cap.rod(gold,0,.014,.391,.024,.478,.023,0,0,pi/2);
    const blind=mount(root,flap,"箱口帘",0,top,0);
    const lid=mount(root,cap,"粮箱盖",x,rim,z-.195);
    // Roll the blind down on the working side. The clerk and customer
    // can now reach the ears without putting forearms through a rail.
    return open=>{
      blind.scale.y=1-.877*open;
      lid.scale.z=1-.967*change(open,0,.809);
      if (input) lid.position.y=rim-.223*change(open,.799,1);
    };
  }

  function balance(root,f,near) {
    const x=scaleX-.138, y=1.854, z=scaleZ;
    f.rod(iron,scaleX,2.382,z,.052,.092,.052);
    f.box(brass,scaleX,2.355,z,.149,.037,.142);
    for (let j=0;j<5;j++) f.hoop(j%2?iron:brass,scaleX-.017*j,2.306-.059*j,z,.041,.009,0,j*pi/2,.227,near?15:8);
    f.sweep(brass,[[scaleX-.069,2.086,z,.027],[x,2.087,z,.029],[x,2.028,z,.023]],7);
    f.rod(iron,x,y,z,.402,.107,.402,pi/2);
    f.rod(linen,x,y,z+.058,.354,.017,.354,pi/2);
    f.hoop(brass,x,y,z+.065,.189,.019,0,0,0,near?32:15);
    const n=near?24:12;
    for (let i=0;i<=n;i++) {
      const a=-1.247+2.494*i/n;
      f.beam(i%4 ? iron:brass,[x+.159*sin(a),y+.159*cos(a),z+.068],
        [x+(i%4 ? .142 : .123)*sin(a),y+(i%4 ? .142 : .123)*cos(a),z+.068],i%4 ? .005 : .011);
    }
    f.rod(brass,x,y,z+.09,.031,.046,.032,pi/2);
    f.rod(steel,x,1.593,z,.052,.223,.052);
    const dial=new Form();
    dial.beam(hide(0x972f18),[0,-.039,0],[0,.147,0],.011);
    dial.tip(iron,0,.133,0,.024,.04,.022);
    const needle=mount(root,dial,"铜秤指针",x,y,z+.076);
    const lift=new Form();
    lift.sweep(iron,[[x,.51,0,.014],[x,.389,0,.019],[x-.158,.306,0,.019],[x-.158,.026,0,.016],
      [x-.092,-.067,0,.025],[scaleX,-.072,0,.022]],9);
    for (const h of [.402,.436]) lift.rod(brass,x,h,0,.056,.019,.056);
    lift.turn(brass,scaleX,0,0,[[-.062,.01],[-.05,.109],[-.027,.198],[.003,.225]],.796,near?24:12);
    lift.rod(steel,scaleX,-.011,0,.434,.022,.35);
    const pan=mount(root,lift,"称盘",0,panY,scaleZ);
    return pressure=>{
      pan.position.y=panY-load*pressure;
      needle.rotation.z=1.207-2.284*pressure;
    };
  }

  // A split crust. The baker's scores cut into the actual loaf surface.
  // Their light crumb and dark lips survive a sideways view in the lane.
  function boule(f,near,x,z,size,angle) {
    const crust=[pelt(0xa74d1e),pelt(0xc06929),pelt(0xde893d),pelt(0xe7a651)];
    const crumb=pelt(0xffd881), crustLine=pelt(0x813817);
    const w=near?23:11, n=near?27:13;
    const noise=Art.random(837);
    const point = (u,v,lift=0) => {
      const a=pi*u, b=(v-.5)*pi;
      const cross=sin(a), width=cos(a);
      const dx=.128*width, dz=.084*cross*sin(b);
      const cut=abs((u+.081*sin(b))*5-Math.round((u+.081*sin(b))*5));
      const rim=change(cut,.019,.087)*(1-change(cut,.087,.147));
      const dip=.015*(1-change(cut,.008,.102))*cos(b);
      const y=cross*(.092*cos(b)-dip+.004*rim)+.013;
      return [x+size*(dx*cos(angle)-dz*sin(angle)),.041+size*(y+lift),z+size*(dz*cos(angle)+dx*sin(angle))];
    };
    let row = [];
    for (let i=0;i<=n;i++) {
      const next=[];
      for (let j=0;j<=w;j++) {
        next.push(point(i/n,j/w));
        if (!i || !j) continue;
        const u=(i-.5)/n,b=((j-.5)/w-.5)*pi;
        const s=(u+.081*sin(b))*5, offset=abs(s-Math.round(s));
        const h=sin(u*pi)*cos(b);
        let color=crust[min(3,floor(.18+3*h+noise()*.916))];
        if (h>.28 && offset<.115) color=offset<.076 ? crumb:crustLine;
        f.face(color,[row[j-1],next[j-1],next[j],row[j]]);
      }
      row=next;
    }
    f.rock(crust[1],x,.051,z,.249*size,.039*size,.169*size,0,-angle);
    if (near) for (let j=0;j<38;j++) {
      const u=.133+.763*noise(), v=.123+.76*noise();
      const at=point(u,v,.0014);
      f.rock(j%5 ? linen:crustLine,...at,.0048,.003,.0079,-.24,.419*j,-.187);
    }
  }
  function herring(f,near) {
    const back=alloy(0x345569), scales=alloy(0xacb9b6), fins=hide(0x925337);
    f.turn(scales,0,.077,0,[[-.117,.002],[-.106,.026],[-.067,.039],[-.013,.042],[.084,.014],[.092,.003]],.914,
      near?11:7,0,0,pi/2);
    f.sweep(back,[[-.084,.087,-.004,.009],[-.041,.108,-.017,.011],[.039,.112,-.016,.012],[.093,.099,-.013,.008]],6);
    for (const d of signs) {
      f.rock(fins,-.104,.073,d*.018,.064,.023,.034,0,-d*.553);
      f.orb(iron,.083,.092,d*.027,.012,.013,.009);
      if (near) f.orb(linen,.086,.094,d*.032,.004,.005,.005);
      if (near) for (let j=0;j<12;j++) {
        const x=-.068+j*.011;
        const k=1-(x-.013)*(x-.013)*75;
        f.sweep(j%2 ? back:steel,[[x,.077,d*.037*k,.0015],[x+.006,.087,d*.035*k,.0015],[x,.095,d*.032*k,.001]],4);
      }
    }
    f.hoop(rush,-.018,.078,0,.043,.005,0,pi/2,0,13);
    f.hoop(rush,.016,.078,0,.043,.005,0,pi/2,0,13);
  }
  function cup(f,near) {
    f.turn(brass,0,.042,0,[[0,.048],[.014,.058],[.059,.062],[.123,.056],[.13,.063]],1,near?14:8);
    for (let i=0;i<11;i++) {
      const a=tau*i/11;
      f.box(i%3 ? leather:reed,.056*sin(a),.112,.056*cos(a),.032,.089,.013,0,a);
    }
    for (const y of [.067,.147,.171]) f.rod(gold,0,y,0,.132,.012,.132);
    f.hoop(brass,.069,.108,0,.043,.011,0,0,0,near?16:9);
    f.rod(0xefa839,0,.178,0,.12,.01,.12);
    const rand=Art.random(73);
    for (let j=0;j<(near?14:5);j++) {
      const a=j*2.4,k=rand()*.041;
      f.rock(0xffead1,k*sin(a),.184,k*cos(a),.036,.023,.032);
    }
  }
  function portion(root,kind,near) {
    const f=new Form();
    f.turn(reed,0,0,0,[[.002,.006],[.003,.093],[.016,.146],[.037,.154],[.041,.149]],.739,near?20:11);
    f.rod(linen,0,.036,0,.284,.011,.203);
    for (const d of signs) f.sweep(brass,[[d*.111,.025,-.069,.007],[d*.146,.049,-.087,.009],
      [d*.157,.055,-.058,.009],[d*.157,.055,.059,.009],[d*.146,.049,.087,.009],[d*.111,.025,.069,.007]],6);
    if (kind===1) boule(f,near,0,0,1,.138);
    if (kind===6) herring(f,near);
    if (kind===8) cup(f,near);
    return mount(root,f,kind===1 ? "炉面包":kind===6 ? "盐渍鱼":"麦酒盏");
  }

  const palm = V(0,-.326,.012);
  const skin = (c)=>Art.complexion(c);
  const palettes=[
    [skin(0xc18657),0x493526,0xb59567,0x225652,0xd6b66f,0x332328,0x29423d,.974,.979],
    [skin(0xd28d5b),0x542616,0xa05029,0x823821,0xba905e,0x361b18,0x344023,.945,.984],
    [skin(0xbd8054),0x502e22,0x8b583c,0x25476b,0xc39655,0x222533,0x313924,.981,.984],
  ];
  // Reuse the dressed street rig, including blink, individual fingers and
  // the fitted sleeve lengths. Only the scripted service pose is local.
  // The people are planted on the threshold. Isolate the lower panels
  // from the upper body's reach, returning each hem to its own rest cuff
  // on every sample. A leaning clerk should not lift the back of a coat.
  function hanging(actor) {
    const coat=actor.userData.coat, folds=[];
    for (const {joint,p,n} of actor.userData.hitSurface.parts) {
      if (joint!==coat) continue;
      const rows=[];
      for (let i=0;i<p.length;i+=3) {
        if (p[i+1]>.976) continue;
        rows.push(i,change(.976-p[i+1],0,.456),p[i],p[i+1],p[i+2],n[i],n[i+1],n[i+2]);
      }
      if (rows.length) folds.push({p,n,rows:new Float32Array(rows)});
    }
    const align=new T.Matrix4(), q=new T.Quaternion(), a=V(), b=V();
    return t=>{
      coat.updateMatrix();
      align.copy(coat.matrix).invert();
      q.copy(coat.quaternion).invert();
      const swing=.012*sin(3.1*t);
      for (const {p,n,rows} of folds) {
        for (let j=0;j<rows.length;j+=8) {
          const i=rows[j], k=rows[j+1];
          a.fromArray(rows,j+2);
          b.copy(a).applyMatrix4(align);
          b.z+=swing;
          a.lerp(b,k).toArray(p,i);
          a.fromArray(rows,j+5);
          b.copy(a).applyQuaternion(q);
          a.lerp(b,k).normalize().toArray(n,i);
        }
      }
    };
  }

  function person(root,receive,watch,near) {
    const index=receive ? watch?2:1 : 0;
    const actor=Art.neighbor([4,1,3][index],palettes[index],near,false);
    actor.name=receive ? watch?"领饷人":"领粮人" : "司仓";
    actor.position.set(receive ? .657 : -.236,floorY,receive?1.468:.352);
    actor.rotation.y=receive ? -2.272:0;
    if (near) {
      const shade=Art.shadow(.921,.641,.764);
      shade.position.y=.007;
      actor.add(shade);
    }
    root.add(actor);
    const hem=hanging(actor);
    const transform=new T.Matrix4(), wrist=V(), direction=V(), pole=V(), elbow=V(), goal=V(), anchor=V();
    const inv=new T.Quaternion(), q=new T.Quaternion(), waist=V(0,Art.neighbor.hip,0);
    const cue={turn:0,bend:0,roll:0,x:0,z:0,look:0,gaze:0,grip:0,point:0,tray:null};
    actor.userData.serve=(arms,body,head,t)=>{
      body.rotation.set(cue.bend,cue.turn,cue.roll,"YXZ");
      body.position.copy(waist).applyQuaternion(body.quaternion).multiplyScalar(-1).add(waist);
      body.position.x+=cue.x;
      body.position.z+=cue.z;
      head.rotation.set(cue.gaze,cue.look,-cue.roll*.683);
      hem(t);
      actor.updateMatrix();
      body.parent.updateMatrix();
      body.updateMatrix();
      transform.copy(actor.matrix).multiply(body.parent.matrix).multiply(body.matrix).invert();
      for (let i=0;i<2;i++) {
        const d=signs[i], {arm,hand}=arms[i];
        wrist.copy(cue.tray);
        wrist.x+=(receive?-d:d)*.157;
        wrist.y+=.055;
        wrist.z+=receive ? .065 : -.065;
        if (receive) goal.set(.579-.165*d,1.171+.027*d,1.214+.037*d);
        else {
          goal.set(-.209+d*.218,1.106,.619);
          const turn=cue.point;
          if (!i) goal.lerp(anchor.set(-.687,1.489,.832),turn);
          else goal.lerp(anchor.set(-.007,1.114,.712),turn);
        }
        const load=cue.grip, free=sin(pi*load);
        goal.lerp(wrist,load);
        goal.y+=.257*free;
        goal.x+=(receive ? -.039:.039)*d*free;
        goal.applyMatrix4(transform);
        const a=hand.position.length(), b=palm.length();
        direction.subVectors(goal,arm.position);
        const gap=max(.001,direction.length());
        direction.multiplyScalar(1/gap);
        const k=min(a,max(-a,(gap*gap+a*a-b*b)/(2*gap)));
        pole.set(.729*d,-.877,-.517).projectOnPlane(direction).normalize();
        elbow.copy(direction).multiplyScalar(k).addScaledVector(pole,sqrt(max(0,a*a-k*k)));
        arm.quaternion.setFromUnitVectors(anchor.copy(hand.position).normalize(),pole.copy(elbow).normalize());
        wrist.subVectors(goal,arm.position).sub(elbow).normalize();
        q.setFromUnitVectors(anchor.copy(palm).normalize(),wrist);
        hand.quaternion.copy(q).premultiply(inv.copy(arm.quaternion).invert());
      }
    };
    return (t,tray,pass,weigh,release,pack,clock)=>{
      cue.tray=tray;
      if (receive) {
        cue.grip=during(t,4.355,4.896,6.779,7.236);
        cue.turn=-.126-.922*pack;
        cue.x=.011*pass;
        cue.z=.013*pass;
        cue.bend=.029+.214*cue.grip+.121*pack+.142*pass;
        cue.roll=.024-.046*cue.grip;
        cue.look=.324+.141*weigh-.253*pass-.229*pack+.448*during(t,7.033,7.675,7.715,8.217);
        cue.gaze=.237+.096*weigh+.089*cue.grip;
      } else {
        cue.grip=during(t,.322,.858,5.062,5.438)*(1-release);
        cue.point=release;
        cue.turn=-.634*weigh+.591*pass;
        cue.roll=.043*weigh-.053*pass;
        cue.x=-.026*weigh;
        cue.z=.016*weigh;
        cue.bend=.062+.243*cue.grip+.057*pass+.196*weigh;
        cue.look=.28*pass-.214*weigh+.362*during(t,5.313,6.611,7.079,8.213);
        cue.gaze=.297+.068*release-.227*pass-.081*weigh;
      }
      actor.userData.stride(clock,0,0);
    };
  }

  // An opened bin, a free spring, a loaded spring, a shared grip and a
  // closed receiving hamper. The food stays on one physical carrier.
  function serve(frame,people,clock,amount) {
    const t=clock%cycle;
    const {tray,inlet,outlet,pan} = frame;
    const uncover=during(t,0,.348,1.917,2.419);
    const collect=during(t,5.017,5.476,7.364,7.928);
    inlet(uncover);
    outlet(collect);
    const slide=change(t,1.483,1.998), across=change(t,3.965,4.796), away=change(t,5.371,6.083);
    const pickup=change(t,.863,1.428), lower=change(t,2.034,2.401), raise=change(t,3.508,3.937);
    const weigh=during(t,1.226,1.973,3.962,4.576);
    const pass=during(t,4.009,4.669,5.248,5.902);
    const pack=during(t,5.168,6.014,6.978,7.889);
    const release=during(t,2.573,2.935,3.121,3.444);
    const pulse=during(t,2.408,2.579,3.519,3.684);
    const pressure=pulse*(.611+.076*min(5,amount)+.041*sin((t-2.387)*29));
    pan(pressure);
    const contact=panY-load*pressure;
    const lift=mix(top+.006,1.326,pickup);
    const seat=mix(lift,contact,lower);
    const transfer=mix(seat,1.316,raise)-.089*during(t,4.405,4.829,5.184,5.571);
    const x=mix(mix(mix(sourceX,scaleX,slide),.146,across),dropX,away);
    const z=mix(mix(mix(sourceZ,scaleZ,slide),.978,across),dropZ,away);
    const y=mix(transfer,top+.006,change(t,6.139,6.731));
    tray.position.set(x,y,z);
    for (const pose of people) pose(t,tray.position,pass,weigh,release,pack,clock);
  }

  // The tile owns today's inventory. The crew sheet supplies a single
  // projected outward run. A delivery to the store has no recipient here.
  function ticket(d,at) {
    const t=d.net.cells[at], l=d.work.by.get(at);
    if (!t?.plan || !l?.open || !l.team) return null;
    return l.granary?.runs.find(q=>q.at===at && q.way!=="load" && q.amount>0 &&
      (q.kind===1 || q.kind===6 || q.kind===8)) ?? null;
  }
  function build(d,site,job,near) {
    const root=new T.Group(), rig=new T.Group(), f=new Form();
    root.name="常平仓发放台";
    root.userData.docket={at:site.at,kind:job?.kind ?? 0,way:job?.way ?? "",seconds:0};
    root.position.set(site.x,Art.parcels.worldY-d.life.position.y,site.z);
    root.rotation.y=site.r*pi*.5;
    root.add(rig);
    d.life.add(root);
    counter(f,near);
    const inlet=hamper(rig,f,sourceX,sourceZ,near);
    const outlet=hamper(rig,f,dropX,dropZ,near);
    const pan=balance(rig,f,near);
    mount(rig,f,"粮柜");
    const tray=job ? portion(rig,job.kind,near):null;
    const frame={tray,inlet,outlet,pan};
    const bake=Art.articulate(rig,false,{local:true,bounds:new T.Sphere(V(0,1.14,.942),1.97)});
    const people=job ? [person(root,false,false,near),person(root,true,job.way==="watch",near)]:[];
    const amount=job?.amount ?? 0;
    function update(t) {
      root.userData.docket.seconds=t%cycle;
      if (tray) serve(frame,people,t,amount);
      else pan(0);
      bake();
    }
    return {root,update};
  }
  function survey(d) {
    const last=booths.get(d);
    const lots=new Map();
    for (const l of d.work.stages) {
      const t=d.net.cells[l.at];
      if (t?.k!==20) continue;
      const p=Art.parcels.center(t);
      const site=last?.lots.get(t.at) ?? {time:(t.at*.041)%cycle};
      last?.lots.delete(t.at);
      Object.assign(site,{at:t.at,x:p.x,z:p.z,r:t.r});
      lots.set(t.at,site);
    }
    drop(d);
    const data={lots,net:d.net,work:d.work,focus:last?.focus};
    booths.set(d,data);
    return data;
  }
  function step(d,dt,v=d.view) {
    if (!d.life || !d.work || !d.net || d.sally?.r) return drop(d);
    let data=booths.get(d);
    if (!data || data.net!==d.net || data.work!==d.work) data=survey(d);
    const camera=d.pose ?? v.stroll?.camera?.position;
    const low=v.quality==="fast" || (v.software && v.quality!=="fine");
    // Reserve the dense eye and finger rig for the nearest active
    // window. Keep hysteresis when walking past two adjoining stores.
    let focus=-1, range=9.1;
    if (!d.pose || d.pose.h<16) for (const site of data.lots.values()) {
      if (d.veil?.has(site.at) || !ticket(d,site.at)) continue;
      const distance = camera ? Math.hypot(site.x-camera.x,site.z-camera.z):0;
      const score=distance-(site.at===data.focus ? 1.323:0);
      if (score<range) {
        focus=site.at;
        range=score;
      }
    }
    data.focus=focus;
    for (const site of data.lots.values()) {
      const gap=camera ? Math.hypot(site.x-camera.x,site.z-camera.z) : 0;
      if (d.veil?.has(site.at) || (!d.pose && gap>49)) {
        if (site.root) site.root.visible=false;
        continue;
      }
      const job=ticket(d,site.at);
      const near=site.at===focus;
      const key=site.r+4*(job?.kind ?? 0)+64*(job?.amount ?? 0);
      const watch=job?.way==="watch";
      if (site.root?.parent!==d.life || site.key!==key || site.near!==near || site.watch!==watch) {
        if (site.root) Art.release(site.root);
        Object.assign(site,build(d,site,job,near),{near,key,watch,tick:-1});
      }
      site.root.userData.docket.way=job?.way ?? "";
      site.root.visible=true;
      if (job) site.time+=dt;
      const hz=near ? low?24:48 : low?8:14;
      const tick=floor(site.time*hz);
      if (site.tick===tick) continue;
      site.tick=tick;
      site.update(site.time);
    }
  }
  function drop(d) {
    const data=booths.get(d);
    if (!data) return;
    for (const site of data.lots.values()) if (site.root) Art.release(site.root);
    booths.delete(d);
  }
  return {step,drop};
})();
