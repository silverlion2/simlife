"use strict";
// A larder run occupies the same streets and obeys the same right of
// way as the handcarts. Civic settlement alone changes stock.
Art.graintrain = (() => {
  const B = FrostBorough, { T, Form, pi, tau } = Art;
  const { min, max, sin, cos, atan2, hypot, abs, floor, sqrt } = Math;
  const sides = [-1, 1];
  const clamp = (x, lo = 0, hi = 1) => min(hi, max(lo, x));
  const ease = x => (x = clamp(x)) * x * (3 - 2 * x);
  const lane = 0.573, span = 1.296, tread = 0.394, tyre = 0.282;

  function runs(net, work, focus, veil, limit) {
    const list = [];
    for (const l of work.stages) {
      if (l.t?.k !== 20 || !l.open || !l.team || veil?.has(l.at)) continue;
      const jobs = l.granary?.runs;
      if (!jobs?.length) continue;
      const job = jobs.find(q => q.to === focus) ?? jobs[0];
      if (!job.amount || !job.path.length) continue;
      const id = ["grain", job.at, job.to, Number(job.way==="load"),
        ...job.path.map(i => i * 2 + Number(net.cells[i]?.l === 2))].join("/");
      list.push({ ...job, id, from: job.at, k: 20 });
    }
    const priority = q => q.from === focus ? 2 : q.to === focus ? 1 : 0;
    return list.sort((a,b) => priority(b) - priority(a)).slice(0, limit > 7 ? 4 : 2);
  }
  // Trace the centre of the axle. Lines join exact circular fillets;
  // the two tyres then roll different distances on every bend. No
  // diagonal interpolation can shortcut a building or a corner.
  function track(net, line) {
    const stones=line.path.filter(i=>net.cells[i]?.l===2).length;
    const speed=1.216+0.327*stones/line.path.length;
    const route=line.path.map(B.point);
    if (line.way==="load") route.reverse();
    if (line.to===B.gate) route.push({x:0,z:B.shore-6.219});
    const start=route[0], end=route.at(-1);
    const face=(p,q)=>atan2(q.x-p.x,q.z-p.z);
    const curb=net.by.get(line.at)?.taken.find(i=>B.options[i].includes(line.path[0]));
    const initial=route.length>1?face(start,route[1]):face(start,B.point(curb??line.at))-pi/2;
    const shift=route.length>1?0.491:0;
    const origin={
      x:start.x+lane*cos(initial)+shift*sin(initial),
      z:start.z-lane*sin(initial)+shift*cos(initial),
    };
    let x=origin.x,z=origin.z,yaw=initial,length=0,walk=0,clock=0;
    const legs=[];
    function add(metres,turn,back,halt=0) {
      const rate=halt?0:turn?min(speed,1.047*metres/abs(turn)):speed;
      const duration=halt||metres/rate;
      const stride=hypot(metres,turn*.863);
      legs.push({ x,z,yaw,metres,turn,back,rate,halt,duration,at:length,steps:walk,stride });
      walk+=stride;
      if(turn) {
        const radius=metres/turn;
        x+=radius*(cos(yaw)-cos(yaw+turn));
        z+=radius*(sin(yaw+turn)-sin(yaw));
        yaw+=turn;
      } else {
        x+=sin(yaw)*metres;
        z+=cos(yaw)*metres;
      }
      length+=metres;
    }
    for(const back of [false,true]) {
      let cut=shift;
      for(let i=1;i<route.length;i++) {
        const prev=route[i-1],p=route[i],next=route[i+1];
        const turn=next?atan2(sin(face(p,next)-yaw),cos(face(p,next)-yaw)):0;
        const corner=abs(turn)>.1, radius=1.529;
        const shorten=corner?radius:next?0:shift;
        const travel=hypot(prev.x-p.x,prev.z-p.z)-cut-shorten;
        if(travel>1e-5) add(travel,0,back);
        if(corner) add((radius-Math.sign(turn)*lane)*abs(turn),turn,back);
        cut=corner?radius:0;
      }
      if (back) {
        // Finish with a straightened team. Loading follows the turn;
        // unloading precedes it, so the sacks never rotate on a shelf.
        add(pi*lane,-pi,back);
        add(0,0,back,1.374);
      } else {
        add(0,0,back,1.374);
        add(pi*lane,-pi,back);
      }
      route.reverse();
    }
    for(let i=0;i<legs.length;i++) {
      const leg=legs[i], prior=legs.at(i-1), next=legs[(i+1)%legs.length];
      const first=min(prior.rate,leg.rate), last=min(leg.rate,next.rate);
      leg.duration*=1+(2*leg.rate-first-last)*.283/max(.1,leg.rate);
      leg.begin=clock;
      leg.entry=leg.metres?first*leg.duration/leg.metres:0;
      leg.exit=leg.metres?last*leg.duration/leg.metres:0;
      clock+=leg.duration;
    }
    return { start,end,legs,speed,cycle:clock,length,walk,initial,spin:yaw-initial };
  }
  // Match linear speed at every join. The clock pauses with the street
  // signals; no elapsed wall time is added when the convoy has to yield.
  function timetable(road,line,out) {
    const {cycle,legs}=road, pickup=line.way==="load";
    const stagger=cycle*((.181+line.at*.617+line.to*.138)%1);
    return (time,probe)=>{
      const t=time+stagger,n=floor(t/cycle),tick=t-n*cycle;
      let lo=0,hi=legs.length;
      while(lo+1<hi) {
        const mid=(lo+hi)>>1;
        if(tick>=legs[mid].begin) lo=mid;
        else hi=mid;
      }
      const leg=legs[lo];
      const u=clamp((tick-leg.begin)/leg.duration), w=1-u;
      const k=ease(u)+leg.entry*u*w*w-leg.exit*u*u*w;
      const swing=leg.turn*k,yaw=leg.yaw+swing;
      const flat=leg.metres*k,r=leg.turn?leg.metres/leg.turn:0;
      const si=sin(yaw),co=cos(yaw);
      const x=leg.x+(r?r*(cos(leg.yaw)-co):flat*si);
      const z=leg.z+(r?r*(si-sin(leg.yaw)):flat*co);
      if(probe) {
        probe.convoy=true;
        probe.x=x;
        probe.z=z;
        probe.x1=x+span*si;
        probe.z1=z+span*co;
        probe.sin=si;
        probe.cos=co;
        return;
      }
      const slope=6*u*w+leg.entry*w*(1-3*u)-leg.exit*u*(2-3*u);
      const velocity=slope*leg.metres/leg.duration;
      out.x=x;
      out.z=z;
      out.yaw=yaw;
      out.tick=tick;
      out.distance=n*road.length+leg.at+flat;
      out.heading=n*road.spin+yaw-road.initial;
      out.stride=n*road.walk+leg.steps+leg.stride*k;
      out.walk=slope*leg.stride*(out.rate??1)/leg.duration;
      out.pace=velocity*(out.rate??1);
      out.bend=r?velocity/r:0;
      out.depot=leg.halt?u:0;
      // The trip to the old city starts empty only for a collection.
      // A transfer changes the payload during the stop, never mid-turn.
      const deposit=leg.back===pickup;
      const transfer=leg.halt?ease((u-.163)/.624):0;
      out.transfer=leg.halt?(deposit?-1:1):0;
      out.returning=deposit?(transfer>=.5):(transfer<.5);
      out.load=deposit?1-transfer:transfer;
      if(!leg.halt && leg.turn===-pi) {
        out.load=pickup?1:0;
        out.returning=!pickup;
      }
    };
  }
  function make(net,line) {
    const root=new T.Group(),u=root.userData;
    const road=track(net,line);
    root.name="常平仓 · 驴车";
    const haul=u.haul={cycle:road.cycle,load:0,distance:0,heading:0,time:0};
    const run=timetable(road,line,haul);
    u.supply=line;
    u.road=road;
    u.walk=t=>{
      run(t);
      root.position.set(haul.x,0.018,haul.z);
      root.rotation.y=haul.yaw;
      haul.time=t;
    };
    haul.probe=run;
    haul.coast=u.walk;
    u.walk(0);
    return root;
  }
  // A porter pushes a handcart. The draught animal leads the wagon.
  // The two tapered bounds are reversed accordingly. At a turn sample
  // the body as well as the axle, including the half signal between poses.
  function pointNear(p,x,z,r) {
    const dx=x-p.x,dz=z-p.z;
    if(p.convoy) {
      const side=abs(dx*p.cos-dz*p.sin);
      const along=dx*p.sin+dz*p.cos;
      const fx=max(0,side-.453),fz=max(0,abs(along)-.369);
      if(fx*fx+fz*fz<r*r) return true;
      const h=along-clamp(along,.418,1.397);
      return h*h+side*side<(r+.211)**2;
    }
    // A half-signal sample only has the two anchor points. Its bed
    // can sweep into the draught shafts on a sharp depot turn.
    const sx=p.x1-p.x,sz=p.z1-p.z,k=clamp((dx*sx+dz*sz)/(sx*sx+sz*sz));
    return (dx-sx*k)**2+(dz-sz*k)**2<(r+.251+.127*k)**2;
  }
  function contacts(p,b) {
    // Four short segments give a close fit around the axle and both
    // shoulders without reserving the whole width of the lane.
    for(const s of sides) {
      const x=p.x+.226*p.cos*s,z=p.z-.226*p.sin*s;
      if(pointNear(b,x+.147*p.sin,z+.147*p.cos,.274)||
         pointNear(b,x-.147*p.sin,z-.147*p.cos,.274)) return true;
    }
    if(pointNear(b,p.x+.638*p.sin,p.z+.638*p.cos,.233)||
       pointNear(b,p.x+1.036*p.sin,p.z+1.036*p.cos,.237)||
       pointNear(b,p.x+1.411*p.sin,p.z+1.411*p.cos,.194)) return true;
    return false;
  }
  function touch(a,b) {
    if((a.cx-b.cx)**2+(a.cz-b.cz)**2>6.284) return false;
    const p=a.convoy?a:b,q=a.convoy?b:a;
    return contacts(p,q)||(p.bend&&contacts(p.arc,q))||
      (q.bend&&contacts(p,q.arc))||(p.bend&&q.bend&&contacts(p.arc,q.arc));
  }
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const down=V(0,-1,0), up=V(0,1);
  const { alloy, hide, pelt, horn }=Art;
  const iron=alloy(0x39414a), rim=alloy(0x706658), bronze=alloy(0xc28443), gold=alloy(0xf2bd64);
  const wood=0x985c31, pale=0xca9359, tar=0x522f24;
  const roll=hide(0x542916), buffalo=hide(0x9a4d27), cord=hide(0xbe9363);
  const fur=pelt(0x86705b), back=pelt(0x715641), shade=pelt(0x412e27);
  const ash=pelt(0xb49978), white=pelt(0xe8cfab), mane=pelt(0x34272a);
  const hoof=horn(0x372f2b), flint=horn(0x25232a);
  const ink=kind=>kind===1?0x974928:kind===6?0x21686e:0x344f78;
  function attach(f,parent,name,x=0,y=0,z=0) {
    // Short winter coat. Integer circumferential repeats keep the seam
    // invisible, including on the limbs when the normal bends at a hock.
    const wool=f.parts.get(fur.material);
    if(wool) {
      for(let i=0;i<wool.uv.length;i+=2){
        wool.uv[i]*=2;
        wool.uv[i+1]*=1.72;
      }
    }
    const m=f.bake();
    m.name=name;
    m.position.set(x,y,z);
    parent.add(m);
    return m;
  }
  // The cross-sections vary independently in both axes. The tangent
  // follows the local centreline slope as well as both radii so that
  // separate colours (e.g. the pale jaw) share normals and fur grain.
  function coat(f,path,steps,paint) {
    const p=V(),normal=V(),end=path.length-1;
    const wrap=max(1,Math.round(max(...path.map(v=>v[2]))*16));
    const vertex=(b,j,i)=>{
      const a=path[max(0,j-1)],c=path[min(end,j+1)];
      const [z,y,w,h]=path[j],s=sin(tau*i/steps),t=cos(tau*i/steps);
      const dx=(c[2]-a[2])*s,dy=c[1]-a[1]+(c[3]-a[3])*t;
      const dz=c[0]-a[0];
      normal.set(dz*s*h,dz*t*w,-dx*s*h-dy*t*w).normalize();
      f.vertex(b,p.set(s*w,y+t*h,z),normal,wrap*i/steps,j/end,.905+.095*t);
    };
    for(let j=1;j<=end;j++) {
      for(let i=0;i<steps;i++) {
        const b=f.start(paint(j,cos((i+.5)*tau/steps))),k=b.p.length/3;
        vertex(b,j-1,i);
        vertex(b,j,i);
        vertex(b,j,i+1);
        vertex(b,j-1,i+1);
        b.idx.push(k,k+1,k+2,k,k+2,k+3);
      }
    }
  }
  function wagon(f,kind,near) {
    const tone=ink(kind);
    const rail=(color,x,y,z,w,h,d)=>f.box(color,x,y,z,w,h,d);
    f.rod(iron,0,tyre,0,.071,tread*2+.018,.071,0,0,pi/2);
    for(let i=-2;i<=2;i++) rail(i%2?wood:pale,i*.125,.353,0,.123,.046,.693);
    for(const d of sides) {
      const x=d*.323;
      rail(tar,d*.195,.309,0,.074,.061,.773);
      rail(rim,d*.195,.304,0,.083,.083,.115);
      rail(wood,0,.337,d*.306,.677,.069,.077);
      rail(tone,0,.422,d*.328,.674,.077,.036);
      rail(pale,0,.474,d*.328,.674,.022,.039);
      for(let j=0;j<2;j++) rail(j?wood:tar,x,.411+j*.084,0,.033,.065,.671);
      rail(pale,x,.546,0,.039,.031,.712);
      for (const end of sides) {
        rail(tone,x,.457,end*.317,.052,.239,.047);
        rail(bronze,x,.541,end*.317,.062,.033,.057);
        rail(iron,d*.336,.418,end*.196,.026,.164,.032);
        if(near) {
          for(const h of [.401,.474]) f.rock(bronze,d*.353,h,end*.196,.021,.024,.021);
          rail(pale,d*.251,.426,end*.349,.036,.109,.019);
        }
      }
      const a=[d*.238,.345,.285],b=[d*.203,.586,.943];
      f.beam(wood,a,b,.039,.034);
      f.beam(iron,[d*.247,.323,.218],[d*.233,.382,.388],.046,.044);
      f.beam(bronze,[d*.21,.537,.817],[d*.201,.593,.957],.045,.042);
      f.hoop(bronze,d*.205,.59,.944,.033,.007,0,pi/2,0,10);
      if(near) for(let j=1;j<6;j++) {
        const z=.362+.082*j;
        f.rod(tar,d*(.235-.004*j),.372+.03*j,z,.044,.014,.044,1.219);
      }
    }
    rail(iron,0,.419,-.354,.126,.108,.019);
    f.box(bronze,0,.428,-.369,.071,.071,.017,0,0,pi/4);
    if(near) {
      f.box(tone,0,.428,-.38,.05,.05,.012,0,0,pi/4);
      for (const d of sides) {
        f.hoop(iron,.192*d,.335,-.384,.035,.007,0,0,0,10);
        f.hoop(bronze,.192*d,.296,-.384,.025,.006,0,pi/2,0,10);
      }
    }
  }
  function wheel(body,d,kind,near) {
    const f=new Form(), n=near?26:14;
    const ring=(paint,a,b,r0,r1)=>f.turn(paint,0,0,0,[[a,r0],[a,r1],[b,r1],[b,r0],[a,r0]],1,n,0,0,pi/2);
    ring(wood,-.027,.027,.222,.271);
    ring(iron,-.029,.029,.269,tyre);
    if(near) ring(pale,-.028,.028,.222,.231);
    for(let i=0;i<10;i++) {
      const a=i*tau/10;
      f.beam(i%2?wood:pale,[0,.039*sin(a),.039*cos(a)],
        [0,.24*sin(a),.24*cos(a)],.022,.027);
      if(near) f.rock(bronze,d*.028,.248*sin(a),.248*cos(a),.013,.018,.018);
    }
    f.rod(ink(kind),0,0,0,.139,.086,.139,0,0,pi/2);
    f.rod(bronze,d*.038,0,0,.107,.032,.107,0,0,pi/2);
    f.rod(iron,d*.056,0,0,.061,.014,.061,0,0,pi/2);
    f.rock(gold,d*.065,0,0,.019,.039,.039);
    return attach(f,body,d<0?"左辐轮":"右辐轮",d*tread,tyre);
  }
  function freight(parent,line,near) {
    const f=new Form(),kind=line.kind;
    const count=min(2,line.amount);
    const scale=count===1?(kind===1?.887:.941):(kind===1?.647:kind===6?.628:.571);
    for(let i=0;i<count;i++) {
      const z=(i-(count-1)*.5)*.314;
      Art.storehouse.goods(f,kind,0,0,z,scale,near);
      if(near) {
        const w=scale*(kind===1?.344:kind===6?.244:.276);
        const high=scale*(kind===1?.396:kind===6?.493:.638);
        for(const d of sides) {
          f.sweep(cord,[[d*.272,0,z+.031,.006],[d*w,.151*scale,z,.007],
            [d*w*.874,high*.918,z,.007],[d*w*.35,high,z,.006],[0,high,z,.005]],5);
          f.rock(gold,d*w,.161*scale,z,.018,.018,.018);
        }
      }
    }
    return attach(f,parent,"当夜货物",0,.378);
  }
  function trunk(parent,kind,near) {
    const f=new Form(),n=near?18:10;
    coat(f,[
      [.419,.653,.012,.027],[.449,.659,.092,.129],[.522,.658,.151,.167],
      [.637,.651,.159,.182],[.772,.632,.167,.181],[.864,.631,.172,.194],
      [.993,.652,.168,.201],[1.112,.67,.14,.151],[1.165,.682,.081,.103],[1.178,.693,.006,.013],
    ],n,(j,k)=>k>.913?back:k<-.749?ash:fur);
    // The dorsal cross descends over the scapula. Rolled felt and a
    // shaped breastcollar distribute the traces above the elbows.
    f.sweep(mane,[[0,.774,.446,.012],[0,.823,.517,.014],[0,.831,.632,.011],
      [0,.81,.754,.012],[0,.829,.855,.017],[0,.853,.997,.014]],6);
    const cloth=pelt(ink(kind));
    const band=(z,front,paint,r,width)=>{
      const points=[];
      for(let i=-10;i<=10;i++) {
        const a=i*pi/14;
        points.push([sin(a)*r,.637+cos(a)*r*1.065,z+front*cos(a),width]);
      }
      f.sweep(paint,points,near?7:5);
    };
    band(.744,.014,cloth,.182,.036);
    band(.824,.014,cloth,.184,.047);
    band(.779,.014,roll,.211,.019);
    band(.703,.012,buffalo,.186,.014);
    for(const d of sides) {
      f.sweep(shade,[[d*.048,.849,1.001,.013],[d*.131,.787,1.014,.014],
        [d*.162,.704,1.041,.017],[d*.151,.674,1.068,.006]],5);
      f.sweep(roll,[[d*.012,.864,.946,.025],[d*.146,.795,1.023,.029],
        [d*.173,.684,1.093,.034],[d*.134,.617,1.141,.032],[0,.61,1.159,.024]],7);
      f.sweep(buffalo,[[d*.17,.647,1.112,.013],[d*.179,.695,1.095,.011],
        [d*.188,.731,1.067,.011],[d*.141,.813,1.012,.011]],6);
      f.sweep(roll,[[d*.176,.666,1.091,.015],[d*.208,.651,.847,.014],
        [d*.199,.648,.69,.016],[d*.148,.626,.514,.012],[0,.608,.413,.014]],6);
      f.hoop(bronze,d*.196,.655,.948,.051,.008,0,pi/2,0,12);
      f.rod(iron,d*.209,.689,.781,.102,.021,.102,0,0,pi/2);
      f.rod(bronze,d*.223,.689,.781,.077,.011,.077,0,0,pi/2);
      if(near) {
        f.rock(gold,d*.232,.689,.781,.019,.041,.041);
        for(let i=0;i<5;i++) f.rock(gold,d*.208,.703+i*.013,.741,.012,.014,.011);
        f.sweep(cord,[[d*.197,.656,.922,.007],[d*.219,.617,.934,.006],
          [d*.214,.584,.958,.007]],6);
      }
    }
    // Narrow tails with a dark brush are characteristic of pack asses.
    const body=attach(f,parent,"背十字灰驴");
    const brush=new Form();
    brush.sweep(shade,[[0,0,0,.022],[.014,-.052,-.068,.019],[.04,-.133,-.093,.011],
      [.064,-.225,-.091,.016],[.078,-.295,-.079,.007]],6);
    for(const d of sides) brush.sweep(mane,[[d*.017+.055,-.193,-.091,.009],
      [.062+d*.014,-.25,-.086,.018],[.072+d*.011,-.311,-.066,.003]],6);
    const tail=attach(brush,body,"尾穗",0,.752,.45);
    return {body,tail};
  }
  function head(body,near) {
    const f=new Form(),n=near?16:10;
    // Neck rises out of the shoulders. A steep, wedge-shaped bridge
    // runs down to a pale mobile muzzle, with a dark stripe at the poll.
    f.sweep(fur,[[0,.668,1.032,.148],[0,.775,1.099,.14],[0,.881,1.143,.116],
      [0,.946,1.193,.101],[0,.956,1.253,.086]],n);
    f.sweep(ash,[[0,.612,1.125,.051],[0,.686,1.166,.082],[0,.753,1.203,.063],
      [0,.845,1.216,.056],[0,.916,1.263,.055]],n);
    f.sweep(shade,[[0,.846,1.002,.042],[0,.914,1.041,.043],[0,.992,1.115,.048],
      [0,1.035,1.18,.033],[0,1.068,1.24,.019]],8);
    for(let i=0;i<(near?12:5);i++) {
      const v=i/(near?12:5);
      const y=.845+.19*v,z=1.012+.213*v;
      f.sweep(mane,[[0,y,z,.032],[0,y+.03,z-.027,.02],
        [.018*sin(i),y+.057+.009*sin(i*4),z-.034,.002]],5);
    }
    const neck=attach(f,body,"鬃颈");
    const g=new Form();
    coat(g,[
      [-.105,-.014,.029,.062],[-.059,-.02,.082,.117],[.014,-.027,.107,.123],
      [.072,-.019,.103,.108],[.127,-.044,.09,.092],[.176,-.082,.079,.083],
      [.223,-.13,.075,.079],[.264,-.15,.071,.064],[.289,-.15,.021,.037],
    ],n,(j,k)=>j>6?white:j===6?ash:k>.72?back:k<-.65?ash:fur);
    g.orb(white,0,-.153,.244,.169,.135,.119,.16);
    g.sweep(roll,[[-.082,-.172,.211,.009],[0,-.209,.228,.011],[.082,-.172,.211,.009]],6);
    g.sweep(buffalo,[[-.081,-.126,.211,.015],[0,-.05,.238,.014],[.081,-.126,.211,.015]],8);
    g.sweep(roll,[[-.099,.008,.061,.013],[0,.056,.106,.012],[.099,.008,.061,.013]],7);
    const ears=[];
    for(const d of sides) {
      const x=d*.099;
      g.orb(fur,x*.827,-.043,.024,.076,.161,.152,.33);
      g.orb(ash,d*.103,.001,.065,.036,.055,.079,.068);
      g.orb(flint,d*.118,.003,.073,.024,.03,.046,.147);
      g.rock(Art.lit(0xffda95),d*.13,.011,.081,.007,.009,.009);
      g.sweep(shade,[[d*.109,.027,.039,.007],[d*.115,.032,.064,.009],[d*.103,.023,.095,.005]],6);
      g.orb(flint,d*.063,-.146,.276,.018,.034,.023,.32,.38*d);
      g.sweep(roll,[[d*.074,.072,-.063,.014],[d*.112,.022,-.016,.013],
        [d*.111,-.063,.081,.011],[d*.091,-.135,.206,.012]],7);
      g.hoop(bronze,d*.09,-.144,.216,.026,.005,0,pi/2,0,10);
      g.rock(bronze,d*.116,-.033,.044,.017,.024,.023);
      g.sweep(shade,[[d*.073,-.177,.23,.003],[d*.058,-.184,.277,.005],
        [0,-.187,.299,.004]],5);
      if(near) {
        g.sweep(white,[[d*.041,-.185,.235,.023],[d*.041,-.199,.25,.018],[d*.005,-.207,.271,.014]],8);
        g.sweep(ash,[[d*.096,.037,.053,.011],[d*.077,.056,.093,.012],[d*.024,.054,.128,.005]],6);
        g.rock(gold,d*.096,-.118,.209,.012,.016,.015);
      }
      const ear=new Form();
      ear.turn(back,0,0,0,[[-.022,.012],[0,.026],[.054,.042],[.133,.04],
        [.201,.026],[.226,.012],[.233,0]],.56,near?13:8);
      ear.sweep(shade,[[0,.033,.014,.011],[0,.099,.012,.024],
        [0,.16,.011,.022],[0,.214,.008,.003]],7);
      if(near) ear.sweep(pelt(0xab7460),[[0,.061,.032,.003],[0,.128,.032,.009],[0,.18,.026,.004]],6);
      ears.push(ear);
    }
    for(let i=-1;i<=1;i++)
      g.sweep(mane,[[.021*i,.096,-.036,.021],[.029*i,.081,.054,.018],[.027*i,.045,.131-.018*abs(i),.004]],5);
    const face=attach(g,neck,"白鼻与衔环",0,.972,1.266);
    return {neck,face,ears:ears.map((a,i)=>attach(a,face,"耳",sides[i]*.059,.07,-.03))};
  }
  // Look up a hoof by the distance travelled at the middle of its
  // stance. That point stays fixed in street coordinates, including
  // when the animal turns or waits for a handcart at the crossing.
  function footprint(road,s,x,z,out) {
    const {walk,legs}=road;
    const m=s-walk*floor(s/walk);
    let lo=0,hi=legs.length;
    while(lo+1<hi) {
      const mid=(lo+hi)>>1;
      if(m>=legs[mid].steps) lo=mid;
      else hi=mid;
    }
    const leg=legs[lo], k=leg.stride?clamp((m-leg.steps)/leg.stride):1;
    const yaw=leg.yaw+leg.turn*k,r=leg.turn?leg.metres/leg.turn:0;
    const si=sin(yaw),co=cos(yaw);
    const a=leg.x+(r?r*(cos(leg.yaw)-co):leg.metres*k*si);
    const b=leg.z+(r?r*(si-sin(leg.yaw)):leg.metres*k*co);
    out.set(a+x*co+z*si,0,b+z*co-x*si);
    return yaw;
  }
  const stride=.612,stance=.623;
  function leg(parent,road,d,fore,near) {
    const root=V(d*(fore?.099:.106),fore?.631:.654,fore?1.049:.596);
    const sole=V(root.x,0,root.z+(fore?.028:-.022));
    const thigh=new Form(),cannon=new Form(),foot=new Form(),bend=fore?1:-1;
    const a=fore?.308:.331,b=fore?.278:.287,n=near?11:6;
    // The foreleg folds at the carpus. A hind hock folds in the
    // opposite direction, with a forward stifle above the tendon.
    thigh.sweep(fur,[[0,.066,0,.044],[0,.01,0,fore?.075:.091],
      [0,-.077,-bend*.023,fore?.063:.078],[0,-.133,-bend*.046,fore?.048:.063],
      [0,-a*.683,-bend*.033,.036],[0,-a*.885,-bend*.011,.026],[0,-a,0,.032]],n);
    if(!fore) thigh.sweep(back,[[d*.009,.061,0,.063],[d*.017,0,-.047,.068],
      [d*.013,-.088,-.034,.046],[d*.013,-.182,.01,.02]],n);
    if(near) thigh.orb(ash,0,-a,0,.067,.072,.063);
    cannon.sweep(ash,[[0,.015,0,.029],[0,-.035,0,.027],[0,-.117,-.004,.021],
      [0,-b*.826,-.007,.018],[0,-b*.944,-.006,.024],[0,-b,0,.028]],n);
    if(near) cannon.sweep(back,[[0,-.022,-.022,.011],[0,-b*.71,-.021,.008],[0,-b,-.017,.011]],6);
    cannon.sweep(white,[[0,-b+.072,0,.022],[0,-b+.037,-.004,.025],[0,-b+.012,0,.026]],n);
    foot.sweep(white,[[0,.106,-.006,.02],[0,.075,-.006,.027],[0,.037,.011,.032]],n);
    foot.turn(hoof,0,0,.019,[[0,.034],[.006,.04],[.019,.039],[.048,.031],[.058,.026],[.058,0]],1.286,n);
    if(near) foot.turn(flint,0,0,.019,[[.001,.041],[.007,.041]],1.271,n);
    const first=attach(thigh,parent,fore?"前臂":"后腿"),second=attach(cannon,parent,"管骨");
    const hoofNode=attach(foot,parent,"驴蹄");
    const phase=(d<0?0:.5)+(fore?.25:0);
    const origin=V(),ankle=V(),joint=V(),axis=V(),to=V(),normal=V();
    return (m,bob,sway)=>{
      const v=m.stride/stride-phase,f=v-floor(v),k=ease((f-stance)/(1-stance));
      const along=m.stride+(.5*stance-f)*stride;
      const pos=hoofNode.position;
      let yaw=footprint(road,along,sole.x,sole.z,pos);
      if(k>0) {
        const dest=footprint(road,along+stride,sole.x,sole.z,to);
        pos.lerp(to,k);
        yaw+=k*atan2(sin(dest-yaw),cos(dest-yaw));
      }
      const u=pos.x-m.x,w=pos.z-m.z,si=sin(m.yaw),co=cos(m.yaw);
      // Set a lifted foot down before a stop. The axle may wait at an
      // occupied crossing for longer than a full walking cycle.
      const lift=clamp(m.walk/.463);
      pos.set(u*co-w*si,.077*lift*sin(pi*k),u*si+w*co);
      hoofNode.rotation.set(.352*lift*sin(tau*k),yaw-m.yaw,0,"YXZ");
      origin.copy(root);
      origin.y+=bob;
      origin.x+=sway;
      ankle.set(0,.085,-.006).applyQuaternion(hoofNode.quaternion).add(pos);
      axis.subVectors(ankle,origin);
      const length=max(.01,axis.length());
      axis.multiplyScalar(1/length);
      normal.set(0,0,bend).addScaledVector(axis,-bend*axis.z).normalize();
      const upper=(a*a-b*b+length*length)/(2*length);
      const reach=sqrt(max(0,a*a-upper*upper));
      joint.copy(origin).addScaledVector(axis,upper).addScaledVector(normal,reach);
      first.position.copy(origin);
      first.quaternion.setFromUnitVectors(down,to.subVectors(joint,origin).normalize());
      second.position.copy(joint);
      second.quaternion.setFromUnitVectors(down,to.subVectors(ankle,joint).normalize());
      first.scale.y=joint.distanceTo(origin)/a;
      second.scale.y=joint.distanceTo(ankle)/b;
      hoofNode.userData.planted=f<=stance;
    };
  }
  function bridle(body,group,face,d,near) {
    const lengths=near?8:4,links=[];
    for(let i=0;i<lengths;i++){
      const f=new Form();
      f.rod(i%2?roll:buffalo,0,.5,0,.012,1,.012);
      links.push(attach(f,body,"缰绳"));
    }
    // The trace loop ties the stationary eye in the wooden shaft to
    // the rocking harness, while the reins lead from ring to mouth.
    const trace=new Form();
    trace.rod(roll,0,.5,0,.019,1,.021);
    const loop=attach(trace,body,"挽环");
    const eye=V(.201*d,.599,.962),socket=V(.196*d,.636,.901);
    const to=V(),link=V(),target=V(),pivot=V(),start=V(d*.196,.657,.999);
    return (shake)=>{
      loop.position.copy(eye).sub(body.position);
      loop.scale.y=link.subVectors(socket,loop.position).length();
      loop.quaternion.setFromUnitVectors(up,link.normalize());
      target.set(.09*d,-.146,.192).applyQuaternion(face.quaternion).add(face.position);
      target.add(group.position).applyQuaternion(group.parent.quaternion).add(group.parent.position);
      pivot.copy(start);
      for(let i=0;i<lengths;i++) {
        const t=(i+1)/lengths;
        to.copy(start).lerp(target,t);
        to.y-=t*(1-t)*(.226+.037*shake);
        to.x+=d*.056*sin(pi*t);
        const knot=links[i];
        knot.position.copy(pivot);
        knot.scale.y=link.subVectors(to,pivot).length();
        knot.quaternion.setFromUnitVectors(up,link.normalize());
        pivot.copy(to);
      }
    };
  }
  function team(parent,line,road,near) {
    const draw=new T.Group();
    draw.name=near?"驴车 · 街景":"驴车 · 舆图";
    const frame=new Form();
    wagon(frame,line.kind,near);
    attach(frame,draw,"短轴车");
    const wheels=sides.map(d=>wheel(draw,d,line.kind,near));
    const {body,tail}=trunk(draw,line.kind,near);
    const {neck,face,ears}=head(body,near);
    const nod=new T.Group();
    nod.position.set(0,.681,1.046);
    body.add(nod);
    neck.position.copy(nod.position).negate();
    nod.add(neck);
    const reins=sides.map(d=>bridle(body,neck,face,d,near));
    const legs=sides.flatMap(d=>[true,false].map(front=>leg(draw,road,d,front,near)));
    const skin=Art.articulate(draw,false,null);
    const cargo=freight(draw,line,near);
    const shadow=Art.shadow(1.123,2.261,.393);
    shadow.position.set(0,.008,.549);
    draw.add(shadow);
    parent.add(draw);
    function pose(m,steady) {
      const t=m.gestureTime??m.time, phase=tau*m.stride/stride;
      const pace=clamp(m.walk/1.056), drive=steady?.346:1;
      const bob=drive*(.014*pace*cos(2*phase)+.0031*sin(2.381*t));
      const sway=.011*pace*sin(phase);
      body.position.set(sway,bob,0);
      nod.rotation.x=drive*(.053*sin(2*phase+.3)*pace+.018*cos(2.21*t));
      const hold=ease(m.depot/.33)*ease((1-m.depot)/.263);
      face.rotation.x=.063+.041*pace*sin(phase+.941)+.229*hold;
      face.rotation.y=clamp(.144*m.bend,-.167,.167)+.053*sin(t*1.74)*drive;
      tail.rotation.z=drive*(.264*sin(4.381*t)+pace*.23*cos(phase));
      for(let i=0;i<2;i++) {
        const d=sides[i],flick=max(0,sin(2.586*t+1.418*d))**17;
        ears[i].rotation.set(-.281+.101*cos(phase)*pace+.313*flick*drive,
          -.175*d,-d*(.206+.117*flick));
        reins[i](drive*cos(phase));
        wheels[i].rotation.x=(m.distance-d*tread*m.heading)/tyre;
      }
      for(const plant of legs) plant(m,bob,sway);
      cargo.visible=m.load>.01;
      cargo.position.set(.281*(1-m.load),.378+.244*ease((1-m.load)*2.61),0);
      skin();
    }
    return {draw,pose,near,cargo,wheels,kind:line.kind,amount:line.amount};
  }
  const yards=new WeakMap();
  function step(d,dt,v=d.view) {
    if(!d.life || d.sally || !d.work || !d.life.userData.actors) return drop(d);
    const eye=d.pose??v.stroll?.camera?.position;
    const low=v.quality==="fast" || (v.software && v.quality!=="fine");
    const steady=v.feedback===false;
    yards.set(d,d.life);
    for(const person of d.life.userData.actors.values()) {
      const u=person.userData;
      if(!u.supply || u.transit.queued) continue;
      const m=u.haul;
      const dist=eye?hypot(m.x-eye.x,m.z-eye.z):0;
      if(!d.pose && dist>32) continue;
      const old=u.team;
      const near=(d.pose?.h??0)<(old?.near?23:19) && dist<(old?.near?18:15);
      if (!old || old.near!==near || old.kind!==u.supply.kind || old.amount!==u.supply.amount) {
        if(old) Art.release(old.draw);
        u.team=team(person,u.supply,u.road,near);
      }
      const rig=u.team;
      const hz=near?(low?24:60):(low?10:20);
      const tick=floor((m.gestureTime??m.time)*hz);
      if(rig.tick===tick&&rig.steady===steady&&rig.full===(m.load>0)&&(!near||rig.time===m.time)) continue;
      rig.pose(m,steady);
      rig.tick=tick;
      rig.time=m.time;
      rig.steady=steady;
      rig.full=m.load>0;
    }
  }
  function drop(d) {
    const life=yards.get(d);
    if(!life) return;
    for(const person of life.userData.actors.values()) {
      const u=person.userData;
      if(!u.supply || !u.team) continue;
      Art.release(u.team.draw);
      u.team=null;
    }
    yards.delete(d);
  }
  return { runs, make, touch, step, drop, team };
})();
