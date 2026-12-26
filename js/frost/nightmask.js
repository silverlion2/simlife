"use strict";
// Three street companies. Keep the steel, the wrists and the breakable
// shoulder pieces on the original rig. Only the tailoring and helmet differ.
Art.nightmask=(()=>{
  const {T,Form,tau,pi,alloy,lit,chased}=Art,{sin,cos,pow,max,min,abs}=Math;
  const iron=alloy(0x202a31),brass=alloy(0xd7974a),gold=alloy(0xffcf7b),
    burnt=chased(0x6b3724),copper=chased(0xba6937),cold=alloy(0x7eb9cd),
    silver=alloy(0xd4ebf4),steel=chased(0x5c7986);
  const charcoal=0x191820,deep=0x0d131a,indigo=0x243243,rope=0x872428;
  const sides=[-1,1];
  const pair=(f,k,q)=>{
    f.face(k,q);
    f.face(k,q.slice().reverse());
  };
  const crease=(f,k,p,w,n=5)=>f.sweep(k,p.map(a=>[...a,w]),n);
  const tint=[
    {gem:0xff9529,edge:0xd98b44,plate:0x642e23,cloth:0x651e1e},
    {gem:0x65f7ea,edge:0xadc9d8,plate:0x335563,cloth:0x10646b},
    {gem:0xff7165,edge:0xc8985a,plate:0x4e333e,cloth:0x92203c}
  ];
  function palette(p,variant){
    const q=tint[p.zone];
    const d=variant.reflection;
    const gem=d?0x9ed0ff:q.gem;
    return Object.assign(p,{gem,sigil:gem,night:true,reflection:!!d,
      cloth:d?0x42567b:q.cloth,sabaton:alloy(d?0x558395:q.plate),steel:chased(d?0x6f9cb4:q.plate),
      edge:alloy(d?0xadd6e8:q.edge)});
  }
  function eye(f,x,y,z,size,gem,tilt=0){
    const d=Math.sign(x);
    const shape=(w,h,v,t)=>[x+d*w,y+h+tilt*w,z-v+t];
    const lid=[shape(-.091,0,-.025,0),shape(-.006,.038,0,0),shape(.091,.013,.04,0),
      shape(.05,-.027,.018,0),shape(-.034,-.031,-.018,0)];
    // The glowing seam sits inside a dark bezel. Cast rays see the metal
    // shell across the brow, with no luminous plate spanning the nose.
    for(let i=0;i<lid.length;i++){
      const a=lid[i],b=lid[(i+1)%lid.length],c=shape(0,0,0,.016);
      pair(f,0x08080b,[a,b,c]);
      const put=(u)=>[x+(u[0]-x)*size,y+(u[1]-y)*size,z+.009+(u[2]-z)*size];
      pair(f,lit(gem),[put(a),put(b),put(c)]);
    }
    f.orb(lit(0xfff6cd),x,y,z+.027,.028,.041,.018);
    crease(f,iron,[lid[0],lid[1],lid[2]],.012);
  }
  // A closed hood with proper volume at the crown, a dark lining and a
  // triangular opening. The outer mantle folds at its hem, never at the eyes.
  function hood(f,p){
    const n=p.boss?34:17;
    const palette=[0x17171e,0x20202a,0x2f2b35,0x23202a,0x1d1a20];
    const bands=[
      [-.296,.357,.283,.936,.348,.092],
      [-.202,.331,.268,.912,.364,.077],
      [-.059,.308,.256,.787,.351,.063],
      [.063,.281,.242,.673,.349,.057],
      [.172,.236,.195,.494,.363,.051],
      [.266,.188,.189,.258,.351,.038],
      [.339,.142,.161,0,.328,.031],
      [.431,.081,.117,0,.271,.029],
      [.501,.018,.057,0,.212,.013],
      [.548,.004,.006,0,.073,.001]
    ];
    let last;
    const border=[[],[]];
    for(let j=0;j<bands.length;j++){
      const [y,w,d,off,z,pinch]=bands[j];
      const ring=[];
      for(let i=0;i<=n;i++){
        const a=off+(tau-2*off)*i/n;
        const warp=sin(5*a-j*.25+.14)*.041+cos(13*a+.27)*.019;
        const diff=(i<n/2?i:n-i);
        const door=pow(max(0,1-diff/4),2);
        const r=1+warp-.45*door*pinch;
        const crown=max(0,(j-5)/4);
        const x=w*sin(a)*r-.114*crown*crown;
        const yp=y+.139*door*max(0,(j-2)/5)-.047*sin(4*a+.3)*max(0,1-j/4);
        const zp=d*cos(a)*r-.074+door*z*(.59+.69*off)-crown*.178;
        const q=[x,yp,zp];
        ring.push(q);
        if(last&&i)pair(f,palette[(i+Math.floor(j/3))%5],[last[i-1],last[i],q,ring[i-1]]);
      }
      if(j<=6){
        border[0].push(ring[0]);border[1].push(ring[n]);
      }
      last=ring;
    }
    for(const b of border){
      crease(f,0x3f3535,b,.018);
      if(p.boss)crease(f,0x85412b,b.map(q=>[q[0],q[1],q[2]+.013]),.004);
    }
  }
  function mask(f,p){
    const ember=lit(p.gem);
    f.orb(deep,0,-.03,.035,.418,.467,.487);
    for(const d of sides){
      const a=(x,y,z)=>[d*x,y,z];
      const ridge=[a(0,.236,.23),a(.171,.117,.215),a(.212,-.012,.178),a(.138,-.208,.226),a(0,-.279,.277)];
      const center=a(.018,-.05,.338);
      for(let i=0;i<4;i++)pair(f,[copper,0x4f2417,burnt,copper][i],[ridge[i],ridge[i+1],center]);
      for(const i of [0,1,2,3])pair(f,iron,[ridge[i],a(.096,.014,.044),ridge[i+1]]);
      crease(f,burnt,ridge,.018);
      crease(f,brass,[a(0,.234,.241),a(.026,-.047,.351),a(0,-.278,.28)],.009);
      for(let i=0;i<4;i++){
        const u=i/3;
        f.orb(brass,...a(.162-.036*u,.108-.224*u,.245+.019*u),.024,.023,.024);
      }
      const brow=[a(.024,.058,.342),a(.122,.092,.282),a(.181,.078,.241),a(.224,.057,.189)];
      crease(f,burnt,brow,.019);
      crease(f,brass,brow.map(([x,y,z])=>[x,y+.008,z+.016]),.006);
      eye(f,.101*d,.018,.295,.812,p.gem,.218);
      for(let i=0;i<3;i++){
        const x=.054+.027*i,z=.322-i*.017;
        const pts=[a(x,-.077+.011*i,z),a(x-.008,-.167+.015*i,z-.013)];
        crease(f,0x100d0d,pts,.009);
        if(i===1)crease(f,ember,pts.map(([x,y,z])=>[x+.005*d,y,z+.009]),.0021);
      }
    }
    if(p.boss){
      hood(f,p);
      for(const d of sides)f.glow(.096*d,.011,.324,0xff6521,.404,.671);
    }else if(p.mage){
      hood(f,p);
      f.hoop(burnt,0,.118,-.042,.41,.028,.221);
      for(let i=0;i<8;i++){
        const a=i*tau/8;
        f.rock(i%2?brass:ember,.41*sin(a),.118+.401*cos(a),-.038,.066,.076,.042);
      }
    }else{
      f.turn(p.steel,0,.067,-.021,[[0,.266],[.046,.273],[.152,.211],[.213,.14],[.242,.044]],1.127,15);
      f.hoop(p.edge,0,.109,-.021,.286,.019,pi*.5);
      for(let i=0;i<5;i++){
        const u=(i-2)*.197;
        f.sweep(i%2?iron:p.steel,[[.128*sin(u),.176,-.103,.041],
          [.347*sin(u),.391-.114*abs(u),-.16,.042],[.441*sin(u),.514-.166*abs(u),-.208,.004]]);
      }
    }
  }
  function shard(f,a,b,w,c,d,k,l){
    const axis=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
    const right=new T.Vector3().crossVectors(axis,new T.Vector3(0,0,1)).normalize();
    if(right.lengthSq()<.81)right.set(1,0,0);
    const face=new T.Vector3().crossVectors(right,axis).normalize();
    const r=(u,x,z)=>new T.Vector3(...a).lerp(new T.Vector3(...b),u)
      .addScaledVector(right,x*w).addScaledVector(face,z*w).toArray();
    const profile=[a,r(.665,-1,0),b,r(.553,.858,0)];
    const front=r(.574,-.118,.66),back=r(.432,0,-.483);
    for(let i=0;i<4;i++){
      const x=profile[i],y=profile[(i+1)%4];
      pair(f,[k,l,d,c][i],[x,y,front]);
      pair(f,d,[x,back,y]);
      f.beam(c,x,y,.012);
    }
    f.beam(l,front,b,.009);
  }
  function mirror(f,p){
    const light=lit(p.gem);
    const e=p.reflection?alloy(0x456d93):alloy(0x129897);
    const g=p.reflection?alloy(0x8eaee7):alloy(0x51ddc7);
    const depths=[alloy(0x163240),alloy(0x0b454e),alloy(0x062230)];
    f.turn(iron,0,-.217,-.011,[[0,.096],[.086,.179],[.253,.217],[.347,.21],[.472,.106],[.523,.021]],1.056,14);
    const h=(x,y,z)=>[x,y,z];
    const bottom=h(0,-.284,.205),crest=h(0,.176,.304);
    for(const d of sides){
      const right=[bottom,h(.19*d,-.074,.214),h(.239*d,.087,.154),h(.159*d,.215,.142),h(0,.303,.145)];
      const center=h(d*.051,-.025,.347);
      for(let i=0;i<4;i++){
        const a=right[i],b=right[i+1];
        pair(f,[g,e,depths[1],e][i],[a,b,center]);
        f.beam(silver,a,b,.021);
        f.beam(i===1?light:steel,a,center,.006);
      }
      pair(f,e,[right[4],center,crest]);
      pair(f,depths[1],[bottom,crest,center]);
      for(let i=0;i<4;i++){
        const u=i/4;
        const q=(x,y,z)=>[x*d,y,z];
        const bar=q(.084+.144*u,.083+.124*u,.303-.091*u);
        f.beam(i===0?light:silver,bar,q(.216+.041*u,.197+.052*u,.131-u*.057),.009);
      }
      f.sweep(steel,[[d*.067,-.229,.217,.028],[d*.191,-.079,.237,.042],
        [d*.245,.092,.186,.031],[d*.231,.251,.098,.011]]);
      f.sweep(silver,[[d*.007,-.262,.231,.011],[d*.21,-.045,.246,.012],[d*.251,.121,.194,.018],[d*.24,.226,.174,.004]]);
      const r=[.073*d,.039,.337],s=[.211*d,.113,.216];
      pair(f,depths[2],[r,s,[d*.12,-.028,.314]]);
      f.beam(light,r,s,p.mage?.012:.021);
      const ear=[d*.233,.084,.011];
      f.orb(silver,...ear,.052,.15,.111);
      f.hoop(cold,d*.273,.104,.023,.066,.013,0,pi*.5);
    }
    const n=p.boss?2:p.mage?2:1;
    for(let i=-n;i<=n;i++){
      const a=i*.486;
      const w=p.boss?.089:.071;
      const lift=p.boss?.678:p.mage?.537:.412;
      const point=(r,y,z)=>[r*sin(a),y,z*cos(a)];
      shard(f,point(.247,.157,.183),point(.499,lift-.058*abs(i),.091),w,silver,depths[0],e,g);
      const x=sin(a)*.324;
      const y=.295-.019*abs(i),z=.217*cos(a);
      f.rock(light,x,y,z,.034,.056,.034);
    }
    f.sweep(silver,[[0,-.279,.208,.009],[0,.119,.361,.006],[0,.251,.269,.013],[0,.337,.214,.006]]);
    if(p.boss)f.glow(0,.069,.324,0x5dfbdc,.946,.272);
  }
  function masklet(f,p){
    // Unstrung attendants carry painted wooden cheeks and a brass key.
    f.turn(0x2e1821,0,0,-.029,[[-.208,.154],[-.07,.231],[.063,.269],[.231,.174],[.277,.09]],1.025,13);
    f.turn(0xe6c996,0,0,.08,[[-.243,.076],[-.136,.179],[.05,.193],[.191,.165],[.22,.081]],1.095,18);
    f.rock(0xf6d8a1,0,-.056,.278,.056,.13,.064);
    for(const d of sides){
      f.orb(0x2c1c29,.088*d,.007,.273,.11,.087,.037);
      f.orb(lit(0xff843b),.09*d,.006,.297,.04,.042,.013);
      f.rock(0x90141b,.103*d,-.083,.269,.041,.091,.015,0,.31*d,.167*d);
      f.beam(0x602032,[0,-.134,.25],[.071*d,-.139,.237],.014);
      for(let j=0;j<4;j++){
        const a=j*.41;
        const pos=[.211*d*cos(a),.115-.053*j,.112-.289*sin(a)];
        f.hoop(burnt,...pos,.087,.039,0,d*1.383);
        f.hoop(copper,...pos,.056,.011,0,d*1.383);
      }
      f.sweep(brass,[[.196*d,-.103,.081,.025],[.248*d,.116,.126,.026],
        [.177*d,.203,.233,.012],[.011*d,.223,.265,.018]]);
    }
    f.turn(0x732438,0,.209,-.011,[[0,.259],[.066,.241],[.099,.217],[.129,.057]],1.083,13);
    f.hoop(gold,0,.205,-.011,.261,.016,pi/2);
    if(p.mage){
      f.hoop(gold,0,.206,-.091,.423,.021);
      for(let i=0;i<7;i++){
        const a=i*pi/6;
        const x=.414*cos(a),y=.206+.424*sin(a);
        f.rock(i%2?gold:lit(0xff8258),x,y,-.091,.089,.082,.084);
      }
    }else{
      f.rod(gold,0,.372,-.026,.049,.177,.049);
      for(const d of sides)f.hoop(brass,.081*d,.437,-.026,.08,.019);
    }
  }
  function helm(f,p){
    if(!p.zone)mask(f,p);
    else if(p.zone===1)mirror(f,p);
    else masklet(f,p);
  }
  function pins(spec){
    const mirror=spec.zone===1;
    return {inlay:spec.steel,trim:spec.edge,gold:mirror?silver:gold,dark:iron,
      night:spec.boss&&!spec.zone};
  }
  // The bell is forged by the same factory that releases a broken plate.
  // Its world transform and angular velocity survive a chest impact.
  function bell(f){
    f.turn(copper,0,-.195,.168,[[0,.157],[.021,.154],[.044,.123],[.18,.096],
      [.2,.084],[.215,.066],[.23,.05],[.24,.017]],1,22,-.121);
    for(const [y,r]of [[-.193,.155],[-.164,.129],[-.146,.121],[-.015,.095],[.009,.081]])
      f.hoop(gold,0,y,.168-(y+.19)*.121,r,.007,pi/2-.121);
    f.hoop(burnt,0,.077,.137,.052,.015);
    f.hoop(brass,0,.13,.096,.052,.016,.313,pi/2);
    f.orb(iron,0,-.201,.175,.064,.076,.064);
    for(let i=-2;i<=2;i++){
      const a=i*.739;
      const x=.108*sin(a),z=.153+.108*cos(a);
      f.rock(gold,x,-.052,z,.038,.063,.018,-.083,a);
      f.rock(warmSeal,x,-.101,z,.021,.029,.017,0,a);
    }
  }
  const warmSeal=lit(0xff9e35);
  function braid(f,q,ink,dye){
    for(let s=0;s<3;s++){
      const points=[];
      for(let k=0;k<=21;k++){
        const t=k/21,a=5.5*k/2+s*tau/3;
        const [x,y,z]=q(t);
        points.push([x,y+.013*sin(a),z+.013*cos(a),.013]);
      }
      f.sweep(s?ink:dye,points,5);
    }
  }
  function ashes(p,upper,arms,loops){
    const f=new Form(),dye=lit(p.gem);
    const chest=p.boss;
    for(const d of sides){
      const line=t=>[d*(.323-.319*t),1.793-.173*t-.063*sin(t*pi),
        .156+.238*t+.071*sin(t*pi)];
      if(chest)braid(f,line,rope,0xb5432e);
      else f.sweep(rope,Array.from({length:8},(_,j)=>[...line(j/7),.029]));
      const a=arms[d>0?1:0],b=new Form();
      for(let j=0;j<(chest?8:p.elite?6:4);j++){
        const q=j*pi/4.97-.473;
        const len=(.24+.079*sin(5.871*j))*(chest?1.409:.867);
        const root=[d*(.154+.064*cos(q)),.059,-.012-.17*sin(q)];
        const tip=[root[0]+d*len*cos(q)*.473,.186+len*(.74+.28*cos(q)),root[2]-len*sin(q)];
        const crack=[root[0]+d*.087,.196,root[2]-.051];
        fender(b,root,crack,tip,j%2?charcoal:0x42312d,dye);
      }
      a.upper.add(b.bake());
    }
    if(chest){
      f.hoop(rope,0,1.592,.392,.053,.024,-.42,0,0,14);
      f.hoop(rope,0,1.586,.393,.061,.012,.19,.732,0,12);
    }
    upper.add(f.bake());
    const embers=new Form();
    for(const d of sides)for(let i=0;i<3;i++){
      const x=d*(.174+.048*i),z=-.11-.037*i,y=1.8+.112*i;
      embers.rock(dye,x,y,z,.021,.051,.036);
    }
    const coal=embers.bake();
    upper.add(coal);
    loops.push((u,t)=>{
      coal.position.y=.07*sin(t*3.617)+.036*sin(t*7.11);
      coal.rotation.y=t*1.29;
      coal.visible=!u.fall&&(u.hp??1)>0;
    });
  }
  function fender(f,a,b,c,p,ember){
    const size=.046;
    const axis=new T.Vector3().subVectors(new T.Vector3(...c),new T.Vector3(...a));
    const toward=new T.Vector3(...a).addScaledVector(axis,.381).toArray();
    const points=[a,[toward[0],toward[1],toward[2]+size],c,[b[0],b[1],b[2]-size]];
    const hi=[b[0]+Math.sign(a[0])*size,b[1],b[2]];
    for(let i=0;i<4;i++)pair(f,i%2?0x151523:p,[points[i],points[(i+1)%4],hi]);
    const p1=new T.Vector3(...hi);
    const p2=p1.clone().lerp(new T.Vector3(...c),.68);
    f.sweep(ember,[[...a,.008],[...hi,.009],[...p2.toArray(),.003]]);
  }
  function rays(p,upper,arms,loops){
    const f=new Form();
    const spark=lit(p.gem);
    for(const d of sides){
      const a=arms[d>0?1:0],b=new Form();
      for(let j=0;j<(p.boss?6:3);j++){
        const s=j*.141;
        const length=p.boss?.393:p.elite?.272:.195;
        const top=[d*(.137+length*cos(s)),.299+.121*sin(j*.71),.091-s*.731];
        const start=[d*.053,.036,.076-.301*s];
        shard(b,start,top,.079,silver,p.steel,j%2?cold:p.edge,alloy(0x295b74));
      }
      a.upper.add(b.bake());
      const q=t=>[d*(.291-.262*t),1.877-.285*t,.083+.286*t+.065*sin(t*pi)];
      for(let i=0;i<3;i++){
        const parts=[];
        for(let j=0;j<17;j++){
          const [x,y,z]=q(j/16);
          parts.push([x+d*i*.012,y-i*.068,z-i*.018,.018+.007*sin(j*pi/16)]);
        }
        f.sweep(i===0?cold:silver,parts);
      }
      f.orb(spark,d*.193,1.689,.286,.07,.12,.067);
    }
    upper.add(f.bake());
    if(!p.boss&&!p.mage)return;
    const halo=new Form(),glass=p.reflection?alloy(0x659ddd):alloy(0x68dacc);
    const n=p.boss?12:6;
    for(let i=0;i<n;i++){
      const a=tau*i/n;
      const plate=(q,r,y=0)=>[cos(a+q)*r,sin(a+q)*r,y];
      const k=plate(.07,.745,.063);
      const sheet=[plate(-.128,.66),plate(-.011,.545),plate(.119,.68),plate(.053,.826)];
      for(let j=0;j<4;j++){
        pair(halo,[p.steel,cold,glass,steel][j],[sheet[j],sheet[(j+1)%4],k]);
        halo.beam(j===0?spark:steel,sheet[j],sheet[(j+1)%4],.012);
      }
    }
    const arc=halo.bake();
    arc.position.set(0,1.92,-.43);
    upper.add(arc);
    loops.push((u,t)=>{
      const raised=!!u.veiled||u.wind?.ranged;
      const powered=raised?.971:p.boss?.75:.483;
      arc.visible=!u.fall&&(!p.reflection||!!u.veiled);
      arc.rotation.z=.134*sin(t*3.47)+.395*t;
      arc.rotation.y=.074*sin(t*2.98);
      arc.scale.setScalar(powered+.069*sin(t*3.21));
    });
  }
  function toys(p,upper,arms,loops){
    const f=new Form();
    for(let j=0;j<26;j++){
      const a=j*tau/26;
      const x=sin(a),z=cos(a);
      const base=[.173*x,1.809,.182*z];
      const up=[.293*x,1.891,.31*z];
      const rim=[.381*x,1.818+.035*(j%2),.355*z];
      pair(f,j%2?0x70112a:0xa02b29,[base,up,rim,[.382*sin(a+.244),1.867,.371*cos(a+.244)]]);
      f.beam(brass,up,rim,.009);
    }
    for(const d of sides){
      const box=new Form();
      box.hoop(brass,d*.169,0,.02,.193,.024,0,pi*.5);
      box.rod(burnt,d*.177,.045,.014,.297,.102,.297,0,0,pi*.5);
      box.rock(lit(p.gem),d*.245,.023,.011,.182,.254,.129);
      for(let j=0;j<12;j++){
        const a=j*pi/6;
        box.box(gold,d*.171,.204*cos(a),.02+.204*sin(a),.065,.043,.03,a);
      }
      const gear=box.bake();
      arms[d>0?1:0].upper.add(gear);
      loops.push((u,t)=>gear.rotation.x=d*(t*.338+u.walk*.11));
    }
    upper.add(f.bake());
  }
  function dress(p,head,upper,arms){
    const loops=[];
    [ashes,rays,toys][p.zone](p,upper,arms,loops);
    return (u,t)=>{for(const fn of loops)fn(u,t);};
  }
  return {palette,helm,dress,bell,pins};
})();
