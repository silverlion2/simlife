"use strict";
// Awarded at the Docks, worn in the field. The clasp is built once and
// folded into the existing skin, so equipping it adds no combat draw.
Art.raidBadge = (() => {
  const {T,Form,alloy,lacquer,pi,tau}=Art;
  const {sin,cos,max,min,abs}=Math;
  const valid=code=>Number.isInteger(code)&&code>0&&code<=3;
  function worn(s) {
    const record=s?.civic?.raid, n=record?.insignia;
    return valid(n) && Number.isSafeInteger(record.wins?.[n-1]) && record.wins[n-1]>0?n:0;
  }
  const names=["","折枪","鸦羽","铁角"];
  const copper=alloy(0xbc7146),silver=alloy(0xafd0df),gold=alloy(0xeab352),ink=alloy(0x211f2a);
  const colors=[null,copper,silver,gold], trim=alloy(0xf0d396);
  const line=(f,c,r,...pts)=>f.sweep(c,pts.map(p=>[...p,r]),6);
  // Hammer the plate over a raised boss. One facet per edge preserves
  // a clean arris on the tiny feathers, lance points and horn ridges.
  function die(f,c,rim,points,center,back) {
    const [x,y,z]=center;
    for(let i=0;i<points.length;i++){
      let p=points[i], q=points[(i+1)%points.length];
      if((p[0]-x)*(q[1]-y)<(q[0]-x)*(p[1]-y))[p,q]=[q,p];
      const a=[p[0],p[1],back], b=[q[0],q[1],back];
      f.face(c,[p,q,center]);
      f.face(rim,[q,p,a,b]);
      f.face(rim,[b,a,[x,y,back]]);
    }
  }
  function gem(f,c,x,y,z,w,h) {
    const crown=(r,depth)=>[[x,y+h*r,depth],[x-w*r,y,depth],[x,y-h*r,depth],[x+w*r,y,depth]];
    die(f,gold,ink,crown(1.21,z),[x,y,z+.024],z-.033);
    die(f,c,c,crown(1,z+.017),[x,y,z+.061],z-.011);
  }
  function ribbon(f,code,c){
    const cloth=Art.pelt([0,0x15575b,0x344880,0x8e182a][code]);
    const seam=[0,0xe5bc72,0xcbd7ea,0xffce79][code];
    // Two folded swallowtail ribbons. The warp curves out of the bottom
    // of the die and folds back under a single horizontal fastening rail.
    for(const d of [-1,1]){
      const row=(t,y,z)=>[-1,-.77,-.68,0,.68,.77,1].map((k,i)=>
        [d*(t+.112*k),y-(y<-.48?.056*abs(k):0),z+.018*cos(k*pi*1.4)]);
      const rows=[row(.121,.496,-.018),row(.128,.334,-.013),
        row(.14,.16,-.018),row(.136,-.134,-.018),
        row(.151,-.294,-.029),row(.191,-.438,-.002),row(.214,-.524,-.026)];
      for(let j=1;j<rows.length;j++)for(let k=1;k<rows[j].length;k++){
        const p=[rows[j][k-1],rows[j][k],rows[j-1][k],rows[j-1][k-1]];
        if(d<0)p.reverse();
        const clothColor=k===2||k===5?seam:cloth;
        f.face(clothColor,p);
        f.face(clothColor,p.reverse());
      }
      for(let i=0;i<3;i++){
        const x=d*(.158+i*.016), y=-.323-i*.042;
        line(f,seam,.0046,[x-.046,y-.009,-.006],[x,y-.039,.021],[x+.046,y-.009,-.006]);
      }
      for(const j of [-1,1]){
        line(f,cloth,.008,...rows.map(r=>r[j<0?0:6]));
        line(f,c,.012,[d*.179+j*.055,.374,-.035],[d*.18+j*.055,.473,.012],[d*.179+j*.055,.384,.031]);
      }
    }
    f.box(c,0,.478,.014,.653,.077,.069);
    f.box(ink,0,.478,.053,.583,.036,.014);
    for(const d of [-1,1]){
      f.rod(c,d*.313,.478,.015,.103,.047,.103,0,0,pi*.5);
      f.rod(trim,d*.268,.478,.015,.093,.013,.093,0,0,pi*.5);
      line(f,trim,.008,[d*.091,.478,.064],[d*.193,.478,.064],[d*.234,.478,.064]);
      f.rock(c,d*.237,.479,.07,.036,.035,.034);
    }
    for(let i=0;i<code;i++)
      f.rock(trim,.089*(i-(code-1)/2),.478,.074,.064,.065,.056);
    // Stamped reverse and closed safety pin, visible in the turntable view.
    f.hoop(c,0,.062,-.053,.264,.015);
    f.hoop(trim,0,.062,-.059,.211,.005);
    f.rod(c,0,.062,-.052,.319,.022,.319,pi*.5);
    f.hoop(trim,0,.062,-.067,.128,.006);
    f.rod(ink,0,.062,-.064,.172,.014,.172,pi*.5);
    f.rock(trim,0,.062,-.076,.082,.135,.035);
    for(let i=0;i<code;i++)
      f.rock(c,(i-(code-1)/2)*.055,.228,-.062,.039,.054,.031);
    for(const d of [-1,1]){
      f.box(c,d*.227,.478,-.049,.056,.064,.108);
      f.rod(trim,d*.227,.478,-.096,.055,.093,.055,pi*.5);
      const arc=a=>[d*.176*sin(a),.062-.176*cos(a),-.067];
      const branch=Array.from({length:14},(_,i)=>arc(.031+i*.18));
      line(f,c,.007,...branch);
      for(let i=0;i<6;i++){
        const a=.276+i*.374;
        const [x,y,z]=arc(a);
        const [tx,ty]=arc(a+.26);
        for(const side of [-1,1]){
          const w=.04*side;
          const tip=[tx+d*w*sin(a),ty-w*cos(a),z];
          f.sweep(trim,[[x,y,z,.003],[(x+tip[0])*.5,(y+tip[1])*.5,z-.006,.011],[...tip,.001]],5);
        }
      }
    }
    line(f,silver,.011,[-.227,.478,-.108],[-.194,.478,-.152],[.205,.478,-.105],[.232,.478,-.119]);
  }
  function lance(f) {
    // A splintered spear crossed over a second point. Warm bronze, cold
    // cutting edges, torn fibres of the haft visible in the fracture.
    for(const d of [-1,1]){
      const z=d<0?.106:.156;
      const p=(h,w=0,o=0)=>[d*(h*.681+w*.732),.03+h*.732-w*.681,z+o];
      const fork=(u,pts)=>pts.map(([h,w])=>p(h+u,w));
      const socket=(h,w,r,c)=>line(f,c,r,p(h),p(h+w));
      socket(-.411,.299,.026,copper);
      socket(.022,.29,.023,copper);
      for(const h of [-.41,-.377,-.302,.208,.239,.262])socket(h,.013,.033,trim);
      for(const h of [-.363,-.344,-.325])socket(h,.012,.03,ink);
      const pieces=[fork(-.118,[[0,-.026],[.077,-.026],[.039,.006],[0,.022]]),
        fork(-.101,[[0,.008],[.09,.017],[.07,.029],[0,.026]]),
        fork(.032,[[0,-.024],[-.061,-.033],[-.017,.012],[0,.018]])];
      for(const piece of pieces){
        const x=piece.reduce((a,b)=>a+b[0],0)/4,y=piece.reduce((a,b)=>a+b[1],0)/4;
        die(f,trim,copper,piece,[x,y,z+.039],z-.017);
      }
      const blade=(k,alt)=>[[.237,0],[.302,-.108*k],[.383,-.051*k],[.54,0],
        [.383,.051*k],[.302,.108*k]].map(([h,w])=>p(h,w,alt));
      die(f,copper,ink,blade(1,.007),p(.347,0,.043),z-.039);
      die(f,silver,trim,blade(.73,.027),p(.347,0,.071),z+.012);
      line(f,trim,.008,p(.245,0,.043),p(.351,0,.072),p(.523,0,.026));
    }
    gem(f,lacquer(0x30bcc0),0,.016,.17,.055,.085);
  }
  function raven(f) {
    const blue=alloy(0x536688);
    for(const d of [-1,1])for(let i=0;i<5;i++){
      const x=.218+i*.065, y=.414-i*.086, z=.091+.016*i;
      const p=(a,b,t=0)=>[d*a,b,z+t];
      const feather=[p(.012,.016),p(.106,.138-i*.042),p(x-.056,y-.087),
        p(x,y),p(x-.013,y-.111),p(x-.062,y-.153),p(.157,.021-i*.044)];
      const ridge=p(.174+i*.032,.18-i*.077,.037);
      die(f,i%2?blue:silver,ink,feather,ridge,z-.052);
      line(f,trim,.006,p(.037,.004,.012),ridge,p(x-.018,y-.05,.01));
    }
    const mask=[[.114,-.047],[.103,.08],[.126,.176],
      [.066,.242],[-.019,.263],[-.117,.236],[-.157,.175],[-.097,.118],[-.061,.022],[-.051,-.04]];
    die(f,blue,ink,mask.map(([x,y])=>[x,y,.192]),[.024,.178,.289],.135);
    die(f,gold,copper,[[-.177,.187,.208],[-.258,.096,.216],[-.261,.021,.221],
      [-.204,.071,.232],[-.093,.111,.244],[-.097,.157,.234]],[-.176,.139,.271],.175);
    line(f,ink,.009,[-.255,.061,.235],[-.202,.11,.254],[-.111,.118,.248]);
    // Individually chased hackles. The throat plates lap over the lower
    // course and turn into the silver wing roots on the opposite side.
    for(let i=4;i>=0;i--){
      const x=-.095+i*.053, y=.008+i*.011, z=.241-i*.004;
      const vent=-.203+.025*Math.abs(i-2);
      die(f,i%2?alloy(0x8895a3):blue,ink,[[x-.037,y,z],[x+.018,y+.069,z+.007],
        [x+.035,y-.024,z+.005],[x+.06,vent,z-.019],[x-.012,vent+.051,z-.018]],
        [x+.008,y-.037,z+.042],.174);
      line(f,i%2?trim:blue,.004,[x+.008,y-.036,z+.042],[x+.059,vent+.004,z-.018]);
    }
    for(let i=0;i<4;i++){
      const x=-.048+i*.044, y=.086+i*.017, z=.253+.009*sin(i*1.45);
      die(f,blue,ink,[[x-.042,y,z],[x+.006,y+.032,z+.013],[x+.038,y-.033,z+.008],
        [x+.04,y-.126,z+.019]],[x+.008,y-.024,z+.041],.199);
    }
    f.rock(ink,-.068,.179,.241,.136,.071,.057,0,0,.19);
    f.orb(trim,-.079,.179,.268,.054,.053,.033);
    f.rock(lacquer(0xff8e22),-.08,.177,.283,.033,.034,.023);
    line(f,silver,.012,[-.127,.184,.264],[-.076,.215,.271],[.043,.24,.253],[.124,.196,.215]);
  }
  function ram(f) {
    const bronze=alloy(0x915328),ivory=alloy(0xe2c5a4);
    for(const d of [-1,1]){
      const curl=t=>{
        const a=2.44-t*5.66, r=.222-.15*t;
        return [d*(.312+r*cos(a)),.129+r*sin(a),.111+.047*sin(pi*t),.08-.077*t];
      };
      const path=Array.from({length:23},(_,i)=>curl(i/22));
      f.sweep(gold,path,9);
      for(let j=1;j<=11;j++){
        const t=j/14;
        f.sweep(j%2?bronze:trim,[-.018,0,.02].map(i=>{
          const a=curl(t+i);a[3]*=i?1.01:1.172;return a;
        }),8);
      }
      const p=(x,y,z)=>[d*x,y,z];
      die(f,ivory,bronze,[p(0,.303,.179),p(.128,.22,.192),p(.152,.13,.22),
        p(.079,.028,.243),p(.049,-.147,.226),p(0,-.174,.252)],
        p(.035,.114,.3),.104);
      die(f,ink,bronze,[p(.051,.096,.288),p(.159,.133,.227),p(.108,.043,.268),
        p(.058,.022,.275)],p(.086,.08,.286),.173);
      line(f,trim,.012,p(.048,.1,.29),p(.119,.15,.253),p(.156,.165,.217));
      f.rock(lacquer(0xf53424),d*.089,.081,.287,.042,.044,.035);
      f.rock(trim,d*.093,.094,.297,.013,.01,.011);
      line(f,gold,.017,p(.093,.039,.262),p(.067,-.066,.251),p(.072,-.141,.248),p(.044,-.179,.251));
      f.rock(ink,d*.029,-.136,.265,.024,.049,.024,0,0,d*-.34);
    }
    gem(f,lacquer(0xc02f22),0,.206,.287,.055,.088);
    f.rock(gold,0,-.173,.238,.107,.07,.068);
  }
  function make(code) {
    const f=new Form(), c=colors[code];
    const enamel=lacquer([0,0x245056,0x273150,0x891f28][code]);
    ribbon(f,code,c);
    f.turn(c,0,.062,0,[[-.054,.0],[-.053,.32],[-.026,.359],[.023,.349],[.054,.29],[.055,0]],1,24,pi*.5);
    f.rod(enamel,0,.062,.06,.603,.021,.603,pi*.5);
    f.hoop(trim,0,.062,.072,.281,.011,0,0,0,28);
    f.hoop(c,0,.062,.063,.332,.031,0,0,0,28);
    for(let i=0;i<12;i++) {
      const a=tau*i/12;
      f.rock(trim,.308*sin(a),.062+.308*cos(a),.086,.037,.06,.037,0,0,-a);
    }
    [lance,raven,ram][code-1](f);
    const clasp=f.bake();
    clasp.name=names[code]+"战徽";
    return clasp;
  }
  function model(code) {
    const root=new T.Group();
    if(!valid(code))return root;
    const pin=make(code), box=new T.Box3().setFromObject(pin,true);
    const size=box.getSize(new T.Vector3()), k=1.36/max(size.x,size.y,size.z);
    pin.scale.setScalar(k);
    box.getCenter(pin.position).multiplyScalar(-k);
    root.add(pin);
    const bake=Art.articulate(root,true,{local:true,bounds:new T.Sphere(new T.Vector3(),1)});
    bake();
    root.userData.pose=()=>{};
    return root;
  }
  // Sample the actual coat *after* its cuts. A sash, rivet or leather
  // welt can stand several centimetres proud of the underlying cuirass.
  // One pass when outfitting, with a small local patch in upper's frame.
  function mount(upper,node){
    const x=.153,y=1.778,s=.159;
    const sites=[[0,0],[-.045,0],[.045,0],[0,.054],[0,-.054],[-.032,.076],[.032,.076],[-.036,-.077],[.036,-.077]]
      .map(([u,v])=>({x:x+u,y:y+v,u,v,z:0}));
    upper.updateWorldMatrix(true,true);
    const inv=upper.matrixWorld.clone().invert(), m=new T.Matrix4();
    const a=new T.Vector3(), b=new T.Vector3(), c=new T.Vector3();
    upper.traverse(o=>{
      if(!o.isMesh)return;
      const pos=o.geometry.attributes.position, ix=o.geometry.index?.array;
      if(!ix)return;
      m.multiplyMatrices(inv,o.matrixWorld);
      for(let j=0;j<ix.length;j+=3){
        a.fromBufferAttribute(pos,ix[j]).applyMatrix4(m);
        b.fromBufferAttribute(pos,ix[j+1]).applyMatrix4(m);
        c.fromBufferAttribute(pos,ix[j+2]).applyMatrix4(m);
        if(max(a.x,b.x,c.x)<x-.046||min(a.x,b.x,c.x)>x+.046||
           max(a.y,b.y,c.y)<y-.08||min(a.y,b.y,c.y)>y+.08)continue;
        b.sub(a);c.sub(a);
        const det=b.x*c.y-c.x*b.y;
        if(abs(det)<1e-9)continue;
        for(const p of sites){
          const rx=p.x-a.x, ry=p.y-a.y;
          const u=(rx*c.y-ry*c.x)/det, v=(ry*b.x-rx*b.y)/det;
          if(u>=0&&v>=0&&u+v<=1)p.z=max(p.z,a.z+u*b.z+v*c.z);
        }
      }
    });
    const slope=max(-1.13,min(-.12,(sites[2].z-sites[1].z)/.09));
    const incline=max(-.28,min(.26,(sites[3].z-sites[4].z)/.108));
    const depth=max(.12,...sites.map(p=>p.z-p.u*slope-p.v*incline));
    node.position.set(x,y,depth+.012);
    node.rotation.set(Math.atan(incline),Math.atan(-slope/Math.hypot(1,incline)),0);
    node.scale.setScalar(s);
    // The rail is fixed through the plate at both ends, even on strongly
    // fluted armour. Keep both pegs on the same joint as the medal.
    node.updateMatrix();
    const undo=node.matrix.clone().invert(), f=new Form();
    for(const d of [-1,1]){
      const hole=sites[d<0?5:6];
      a.set(hole.x,hole.y,hole.z-.006).applyMatrix4(undo);
      f.beam(ink,[.221*d,.478,-.032],a.toArray(),.044,.044,true);
    }
    node.add(f.bake());
    upper.add(node);
  }
  function pin(upper,code) {
    if(!valid(code))return null;
    const node=make(code);
    node.userData.raidBadge=code;
    mount(upper,node);
    return node;
  }
  return {worn,pin,model};
})();
