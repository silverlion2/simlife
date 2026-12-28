"use strict";
// Black tide street raiders. Metres, +Z forward. The arms, shaft, bolt
// channel and moving string share one bind frame, including in replays.
Art.blackguardKit = (() => {
  const { T, Form, pi, tau, alloy, hide, pelt, chased, links, lit, lacquer } = Art;
  const { V, joint, lantern: shell, sides, pin } = Art.boarding;
  const { sin, cos, abs, max, min, sqrt } = Math;
  const bones = { thigh:.452, shin:.435, upper:.334, fore:.365, hip:.968, shoulder:.515 };
  const range = { pike:2.514, bow:.847, bowY:.067, bowX:.0 };

  const ink = alloy(0x17151c), shadow=0x140e13, wool=0x342e35, steel=alloy(0x36404c),
    blue=alloy(0x606f81), cold=alloy(0x8998a3), lip=alloy(0xc1c5be), bright=alloy(0xf0e6cc),
    chain=links(0x51505b), felt=pelt(0x302930), fleece=pelt(0x9a8070),
    gold=alloy(0xebbc6f), wire=alloy(0xc58a47), engraved=chased(0xab7338), jet=lacquer(0x231b23),
    red=0x9b292e, light=0xdb4c39, ox=0x601c26, blood=lacquer(0x8a2928),
    strap=hide(0x633527), edge=hide(0x975535), black=hide(0x291c1c), calf=hide(0x492826),
    ash=Art.horn(0x915337), grain=Art.horn(0x542e20), bone=Art.horn(0xe0d1ad);
  const trim = (f,c,r,...path)=>f.sweep(c,path.map(p=>[...p,r]),5);
  function band(f,c,y,x,z,h,offset=0,n=12) {
    shell(f,c,[[y-h,x-.003,z-.003,offset],[y-h*.62,x,z,offset],
      [y+h*.62,x,z,offset],[y+h,x-.003,z-.003,offset]],n);
  }
  // An open profile across the front of an articulated shell. Every
  // edge has a turned lip so the overlapping lames read from behind.
  function lame(f,c,edge,rows,arc=1.47,count=10) {
    const loops=rows.map(([y,w,h,z=0,tip=0])=>Array.from({length:count+1},(_,i)=>{
      const a=arc*(2*i/count-1);
      return [w*sin(a),y-tip*(1-abs(2*i/count-1)),z+h*cos(a)];
    }));
    for(let j=1;j<loops.length;j++) for(let i=0;i<count;i++) {
      const p=loops[j-1], q=loops[j];
      f.face(c,[p[i],p[i+1],q[i+1],q[i]],undefined,[.83,.83,1,1]);
    }
    trim(f,edge,.0037,...loops[0]);
    for(const i of [0,count]) trim(f,edge,.0023,...loops.map(r=>r[i]));
  }
  // Raised horns around a split gold point. The same foundry stamp
  // appears on the pike cheeks, on the belt clasp and on the tower ram.
  function seal(f,x,y,z,s) {
    const p=(d,a,b,h)=>[x+d*s*a,y+s*b,z+s*h];
    for(const d of sides) {
      const r=(...v)=>[...p(d,v[0],v[1],v[2]),s*v[3]];
      f.sweep(wire,[r(.005,.007,.003,.009),r(.023,.021,.001,.008),r(.039,.014,-.002,.006),
        r(.044,-.002,-.006,.006),r(.033,-.013,-.002,.004),r(.023,-.004,.002,.001)],6);
      const side=[p(d,.001,-.043,.007),p(d,.019,.003,.004),p(d,.006,.016,.014)];
      f.face(d<0?wire:gold,d>0?side:side.reverse());
    }
    f.rock(blood,x,y+.002*s,z+.011*s,.019*s,.026*s,.014*s);
  }
  function harness(bow) {
    const f=new Form();
    shell(f,chain,[[.002,.158,.105],[.227,.128,.092],[.466,.174,.108],[.527,.159,.083],
      [.574,.079,.069],[.635,.072,.069]],15);
    const profile=[[.065,.142,.105],[.133,.137,.106],[.254,.146,.116],
      [.374,.176,.135,.005],[.419,.177,.139,.01],[.496,.169,.115,.006],
      [.531,.154,.092],[.555,.085,.081],[.555,0,0]];
    shell(f,bow?calf:steel,profile,18);
    // Stitched diamonds in the arbalester's padded jack, or polished
    // flutes following the ridges of the pikeman's forged breastplate.
    if (bow) {
      for(const d of sides) for(let i=-5;i<=5;i++) {
        const path=[];
        for(let j=0;j<8;j++) {
          const [y,w,r,z=0]=profile[j],a=i*.565+d*(y-.29)*3.83;
          path.push([(w+.002)*sin(a),y,z+(r+.002)*cos(a)]);
        }
        trim(f,edge,.0021,...path);
      }
      for(let j=0;j<3;j++) {
        const y=.204+j*.085, w=.153+.014*j, z=.119+.009*j;
        for(let i=-3;i<=3;i++) {
          const a=.356*(i+(j===1?.5:0));
          f.rock(wire,w*sin(a),y,z*cos(a)+.008,.011,.011,.007);
        }
      }
    } else {
      for(let i=-4;i<=4;i++) {
        const a=i*.32, path=[];
        for(let j=1;j<=6;j++) {
          const [y,w,r,z=0]=profile[j], t=a*(.33+1.5*(y-.115));
          path.push([(w+.004)*sin(t),y,z+(r+.003)*cos(t)]);
        }
        trim(f,i?blue:cold,i?.0034:.005,...path);
      }
      lame(f,blue,cold,[[.232,.149,.122,0,.022],[.298,.153,.126],
        [.313,.157,.125,0,-.056]],1.296);
      for(let j=0;j<2;j++) {
        const y=.114+j*.061;
        lame(f,steel,j?wire:cold,[[y,.152,.115,0,.013],[y+.049,.147,.113],
          [y+.074,.147,.114,0,-.027]],1.56);
      }
    }
    // A diagonal baldric passes over one shoulder, under the opposite
    // arm, and back across the shoulder blades.
    for(const d of sides) {
      const path=[];
      for(let j=1;j<=6;j++) {
        const [y,w,h,z=0]=profile[j], x=(.351-y)*.741;
        const fore=d*(.005+(h+.009)*sqrt(max(0,1-(x/w)**2)));
        path.push([x,y,fore+z]);
      }
      for(let i=1;i<path.length;i++) f.beam(black,path[i-1],path[i],.038,.012);
      for(const k of sides) trim(f,edge,.0027,...path.map(([x,y,z])=>[x+k*.014,y-k*.004,z]));
    }
    // Narrow waist with a beaded, double-tongued buckle.
    band(f,black,.103,.156,.116,.031);
    for(const d of sides) {
      band(f,edge,.103+d*.024,.157,.117,.002);
      f.box(wire,d*.042,.102,.122,.007,.061,.008);
      f.box(gold,0,.102+d*.028,.123,.088,.007,.008);
      pin(f,gold,d*.071,.102,.106,.006,.006);
      f.rock(engraved,d*.142,.095,.049,.034,.07,.037);
    }
    f.box(strap,.061,.101,.119,.153,.031,.007,0,.138,-.013);
    f.box(gold,.006,.103,.132,.069,.005,.005);
    pin(f,wire,.015,.101,.134,.007,.007);
    // Cloth gathered around the neck. The hanging ends are independent
    // joints below; no rigid slab bridges a moving shoulder.
    shell(f,bow?felt:ox,[[.465,.11,.109],[.49,.168,.141],[.526,.199,.12],
      [.556,.154,.119],[.606,.115,.096,.012],[.644,.098,.083]],18);
    for(let j=0;j<4;j++) {
      const y=.516+j*.026;
      const w=.19-j*.024, h=.143-j*.012;
      const row=[];
      for(let i=-1;i<=21;i++) {
        const a=tau*i/20+pi;
        row.push([w*sin(a),y+.009*sin(a*2+j*.471)-max(0,cos(a))*.037,h*cos(a)+.014,
          .014+.003*sin(a*3+j*.692)]);
      }
      f.sweep(bow?(j===2?fleece:felt):(j%2?red:ox),row,6);
    }
    const x=bow?.093:-.083;
    f.rock(ink,x,.467,.127,.119,.143,.048,0,0,x*.502);
    seal(f,x,.47,.149,.951);
    return f;
  }

  function face(bow) {
    const f=new Form();
    shell(f,chain,[[-.165,.076,.069],[-.097,.078,.082,.015],[-.029,.085,.091,-.006],
      [.073,.087,.091,-.006],[.116,.078,.076],[.135,0,0]],15);
    shell(f,shadow,[[-.101,.054,.052,.032],[-.037,.078,.074,.014],[.044,.082,.076,.013],
      [.077,.071,.058,.016],[.102,0,0]],16);
    // Human eyes under a low visor. Lid, socket, iris and the ridge of
    // the nose share one shadowed strip of face between two garments.
    const skin=Art.complexion(0x95624b), shade=Art.complexion(0x744634),
      ruddy=Art.complexion(0x9b5d46), bone=Art.complexion(0xb27a5b);
    shell(f,skin,[[-.078,.054,.056,.036],[-.047,.073,.083,.026],
      [-.021,.081,.091,.019],[-.008,.082,.093,.017],[.012,.083,.09,.017],
      [.029,.085,.096,.014],[.053,.085,.093,.014],[.088,.076,.078,.01]],24);
    for(const d of sides) {
      const face=(s,y,z)=>[d*(.032+s),.011+y,.105-.349*s-3.13*s*s+z];
      const dot=(s,y,z,r)=>[...face(s,y,z),r];
      const eye=(c,s,y,z,w,h,l)=>f.orb(c,...face(s,y,z),w,h,l,0,d*.319,0);
      eye(shade,0,.001,-.005,.055,.022,.017);
      eye(ruddy,.001,-.009,-.005,.056,.014,.016);
      eye(0xded7c8,0,0,.001,.031,.011,.014);
      eye(0x403937,-.001,.0004,.0071,.0106,.0102,.0041);
      eye(0x161b21,-.001,.0002,.0086,.0058,.0065,.0026);
      eye(0xe3e0d6,-.002,-.001,.0098,.0018,.0018,.0011);
      // Individual upper and lower lid margins follow the globe.
      f.sweep(ruddy,[dot(-.018,-.001,.002,.002),dot(-.011,-.005,.004,.003),
        dot(-.002,-.006,.005,.0026),dot(.009,-.005,.004,.0028),dot(.017,0,.001,.002)],6);
      f.sweep(shade,[dot(-.019,0,.002,.001),dot(-.012,.005,.005,.0036),
        dot(.001,.009,.004,.005),dot(.012,.006,.003,.004),dot(.022,.002,-.001,.001)],7);
      f.sweep(0x3b2726,[dot(-.016,0,.004,.0007),dot(-.009,.0036,.0074,.0012),
        dot(.001,.0047,.008,.0011),dot(.011,.003,.0069,.0011),dot(.018,0,.003,.0004)],5);
      const high=d>0?.002:.0006;
      f.sweep(skin,[dot(-.025,.015,-.002,.005),dot(-.014,.016,.001,.008),
        dot(.001,.018,.001,.008),dot(.017,.019+high,0,.007),dot(.032,.015,-.004,.002)],8);
      f.sweep(0x412d26,[dot(-.022,.014,.007,.0014),dot(-.012,.015,.009,.0036),
        dot(.003,.017,.009,.0033),dot(.014,.018+high,.007,.0026),dot(.032,.014,.002,.0003)],7);
      for(let i=-3;i<=3;i++) {
        const x=i*.005;
        trim(f,0x523a2d,.00067,face(x,.013+x*.082,.011),face(x+.004,.017+x*.033,.01));
      }
      f.orb(ruddy,d*.009,-.021,.116,.016,.013,.017);
      f.orb(shade,d*.007,-.025,.121,.009,.004,.006);
    }
    shell(f,bone,[[-.028,.005,.005,.12],[-.023,.011,.013,.119],
      [-.017,.011,.014,.118],[-.009,.009,.014,.115],[.008,.007,.011,.111],
      [.019,.008,.009,.106],[.031,.011,.008,.101],[.042,.009,.006,.1]],12);
    if(bow) {
      shell(f,ox,[[-.151,.075,.069,.019],[-.107,.089,.101,.025],[-.094,.089,.098,.023],
        [-.039,.091,.104,.023],[-.02,.087,.108,.026],[-.017,.08,.082,.024]]);
      for(let i=0;i<4;i++) {
        const y=-.017-i*.022;
        trim(f,i%2?red:ox,.009,[-.085,y-.006,.038],[-.062,y,.098],[0,y-.006,.131-i*.003],
          [.047,y+.001,.119-i*.003],[.082,y+.012,.049]);
      }
      // A grey wool hood with a deep teardrop opening and a folded
      // tail. The front edge tapers above the wearer's right eye.
      shell(f,wool,[[-.115,.109,.071,-.054],[-.054,.114,.098,-.047],
        [.045,.115,.126,-.027],[.082,.108,.143,-.014],[.127,.089,.128,-.019],
        [.165,.057,.092,-.058],[.166,.026,.066,-.111],[.149,.009,.032,-.164],
        [.117,0,0,-.193]],18);
      const seam=[],lining=[],roll=[];
      for(let i=-9;i<=9;i++) {
        const a=i*.263, k=abs(i)/9, x=.089*sin(a);
        const y=.059-.038*(1-cos(a))-.099*k**4;
        const z=.136-.073*k-.022*k*k+.006*sin(a*2);
        roll.push([x*1.093,y+.012,z-.019,.024+.004*k]);
        lining.push([x*.973,y-.004,z,.007]);
        seam.push([x*1.036,y+.014,z+.001,.003]);
      }
      f.sweep(felt,roll,10);
      f.sweep(fleece,lining,8);
      f.sweep(calf,seam,6);
      for(const d of sides) {
        trim(f,strap,.004,[d*.113,.051,.017],[d*.091,.083,-.086],[0,.119,-.157]);
        f.sweep(0x56444a,[[d*.066,-.104,.064,.013],[d*.094,-.057,.044,.019],
          [d*.107,.003,.035,.016],[d*.097,.057,.056,.012],[d*.039,.104,.105,.003]],8);
      }
      seal(f,.066,.047,.113,.47);
      // A folded dark flight feather caught in the brass hood clasp.
      for(const i of [0,1]) {
        const shaft=[];
        for(let j=0;j<=8;j++) {
          const t=j/8;
          shaft.push([.074+.061*t,.043+.123*t+.018*sin(4*t),.102-(.166+.054*i)*t]);
        }
        for(const d of sides) for(let j=1;j<8;j++) {
          const [x,y,z]=shaft[j], r=.012*sin(j*pi/8);
          const a=[x+d*r,y+.019+d*.007,z-.021];
          const b=[x+d*r*.885,y+.029+d*.008,z-.042];
          const quad=[shaft[j-1],shaft[j],b,a];
          f.face(Art.quill(i?0x242234:0x47546a),quad);
          f.face(Art.quill(0x313039),quad.reverse());
        }
        trim(f,cold,.00145,...shaft);
      }
    } else {
      // A blackened sallet with a swept neck guard. The cheek pieces
      // overlap the gorget; the beak is forged from two separate faces.
      shell(f,steel,[[-.123,.102,.086,-.073],[-.112,.109,.103,-.071],
        [-.049,.109,.107,-.041],[.017,.109,.116,-.02],[.061,.108,.133,-.01],
        [.097,.092,.121,-.013],[.146,.062,.089,-.029],[.169,.033,.052,-.042],
        [.184,0,0,-.055]],18);
      shell(f,ink,[[-.133,.063,.049,.028],[-.118,.088,.084,.034],[-.066,.103,.11,.022],
        [-.018,.096,.112,.021],[-.009,.089,.102,.021]],16);
      lame(f,blue,cold,[[-.104,.093,.08,.026,.023],[-.044,.103,.111,.019,.014],
        [-.009,.1,.118,.017,-.013]],1.494,12);
      for(const d of sides) {
        const a=[0,.006,.146],b=[d*.053,-.014,.117],
          c=[d*.046,-.091,.109],e=[0,-.124,.111],nose=[0,-.049,.164];
        const plate=(paint,pts)=>f.face(paint,d>0?pts.reverse():pts);
        plate(d>0?cold:blue,[a,b,nose]); plate(steel,[b,c,nose]); plate(blue,[c,e,nose]);
        for(let i=0;i<4;i++) {
          const x=.018+i*.012;
          f.sweep(ink,[[d*x,-.069,.147-i*.009,.0029],[d*x,-.032,.16-i*.01,.0035]],5);
        }
        const wing=[[d*.025,.046,.137],[d*.082,.052,.099],[d*.111,.026,.047],[d*.11,-.076,.013],
          [d*.095,-.109,-.03],[d*.067,-.119,-.131],[d*.025,-.107,-.177]];
        trim(f,cold,.007,...wing);
        f.rod(engraved,d*.114,.017,.039,.056,.015,.056,0,0,pi*.5);
        f.rock(lip,d*.126,.017,.039,.016,.025,.025);
        const rim=[[0,.024,.153],[d*.049,.036,.124],[d*.099,.049,.062],[d*.108,.051,-.023],
          [d*.077,.035,-.105],[0,.029,-.137]];
        trim(f,wire,.007,...rim);
        for(let j=0;j<3;j++) {
          const w=d*(.022+.028*j);
          trim(f,steel,.0036,[w,.052,.124-j*.017],[w,.106,.097-j*.022],
            [w*.623,.164,-.037],[w,.087,-.121+j*.022]);
        }
      }
      // A narrow comb and clamped red horsehair swept off the nape.
      f.sweep(cold,[[0,.032,.139,.008],[0,.097,.106,.014],[0,.171,.042,.014],
        [0,.195,-.049,.017],[0,.153,-.117,.013],[0,.041,-.148,.008]],6);
      f.sweep(engraved,[[0,.053,.134,.005],[0,.133,.086,.004],[0,.179,.04,.006],
        [0,.206,-.049,.006],[0,.159,-.123,.005]],5);
      for(const i of [-1,0,1]) f.sweep(i?ox:red,[[i*.011,.166,-.079,.016],
        [i*.008,.189,-.127,.016],[i*.019,.163,-.196,.022],[i*.018,.096,-.237,.014],
        [i*.015,.021+i*.014,-.226,.002]],7);
    }
    return f;
  }

  function leg(root,d,bow) {
    const thigh=new Form(), shin=new Form(), shoe=new Form();
    shell(thigh,bow?black:wool,[[-.481,0,0],[-.457,.055,.056],[-.404,.056,.059],
      [-.365,.063,.065],[-.356,.058,.066],[-.274,.068,.077],[-.127,.086,.101],
      [-.051,.079,.1],[.022,.079,.094],[.058,0,0]],13);
    // Each tasset pivots with its own thigh instead of cutting through
    // the stride. The skirt of the jack hides the top hinge.
    for(let i=0;i<3;i++) {
      const y=-.256+i*.073;
      lame(thigh,bow?strap:i%2?blue:steel,i?cold:wire,[
        [y,.087,.098,.007,.022],[y+.029,.086,.099,.006,.019],[y+.093,.087,.112]],1.812,8);
      for(const k of sides) pin(thigh,wire,k*.061,y+.041,.076,.005,.006);
    }
    band(thigh,black,-.339,.071,.078,.018);
    band(thigh,wire,-.348,.071,.079,.003);
    shell(shin,black,[[-.466,.041,.048],[-.401,.042,.048],[-.329,.045,.048,-.009],
      [-.184,.067,.075,-.017],[-.117,.069,.074,-.011],[-.074,.066,.065],
      [.026,.054,.056],[.054,0,0]],12);
    lame(shin,bow?strap:blue,wire,[[-.389,.053,.061,0,.009],[-.312,.052,.052,.005],
      [-.141,.074,.08,-.011],[-.079,.075,.077]],1.779,10);
    for(const y of [-.343,-.132]) {
      const r=y<-.2?.054:.074;
      band(shin,calf,y,r,r+.009,.013,-.008);
      fClasp(shin,d*r,y,.01,.016);
    }
    trim(shin,bow?edge:cold,.004,[0,-.392,.063],[0,-.313,.06],[0,-.137,.074],[0,-.08,.079]);
    shell(shin,chain,[[-.094,.062,.063],[-.04,.064,.067],[.018,.065,.067],[.054,0,0]],11);
    lame(shin,steel,cold,[[-.057,.063,.071,.008,.028],[-.018,.073,.077,.011],
      [.013,.07,.081,.007],[.047,.062,.068,.007,-.026]]);
    for(const k of sides) shin.rock(wire,k*.071,-.012,.011,.022,.042,.026);
    // Stacked leather soles narrow across the arch. Art.footing reads
    // the exact bottom hull, including the iron toe and heel.
    shell(shoe,black,[[-.104,0,0,.063],[-.104,.059,.152,.063],[-.092,.061,.154,.063],
      [-.069,.061,.145,.058],[-.041,.059,.121,.04],[-.013,.055,.08,.006],
      [.034,.047,.059],[.056,.046,.053],[.063,0,0]],15);
    band(shoe,edge,-.088,.063,.154,.005,.063);
    band(shoe,strap,.021,.054,.067,.012);
    for(let i=0;i<3;i++) {
      const y=-.066+.014*i,z=.077-.014*i;
      lame(shoe,bow?calf:blue,i===0?cold:wire,
        [[y,.062,.139-i*.018,z],[y+.011,.059,.123-i*.021,z],
          [y+.024,.054,.094-i*.022,z]],1.537,8);
    }
    return {d,anchor:V(),upper:joint(root,"鱼鳞裙甲",0,0,0,thigh),
      lower:joint(root,"铁覆胫",0,0,0,shin),foot:joint(root,"长头战靴",0,0,0,shoe)};
  }
  function fClasp(f,x,y,z,w) {
    f.box(engraved,x,y,z,w*.48,w,w*1.589);
    f.box(ink,x*1.04,y,z,w*.323,w*.667,w*1.194);
  }
  function mantle(d,bow) {
    const f=new Form();
    shell(f,chain,[[-.129,.079,.071],[-.026,.093,.101],[.034,.087,.091],[.079,0,0]],14);
    for(let i=0;i<3;i++) {
      const y=-.116+i*.049;
      shell(f,bow?calf:i%2?steel:blue,[[y,.085,.092,0,d*.013],
        [y+.007,.094,.106,0,d*.013],[y+.042,.09,.106,0,d*.011],
        [y+.076,.083,.097,0,d*.009]],13);
      shell(f,i===0?wire:cold,[[y+.001,.093,.106,0,d*.013],
        [y+.006,.095,.107,0,d*.013],[y+.011,.094,.106,0,d*.013]],13);
    }
    shell(f,bow?strap:steel,[[-.009,.096,.113],[.025,.095,.108],[.071,.074,.082],
      [.093,.037,.041],[.097,0,0]],15);
    for(const k of [-1,0,1]) {
      const x=k*.036;
      trim(f,k?blue:wire,.004,[x,-.008,.107-abs(k)*.005],[x,.028,.102-abs(k)*.004],
        [x,.076,.066-abs(k)*.009],[x*.471,.096,.002],[x,.07,-.073],[x,.013,-.106]);
    }
    return f;
  }
  // Fingers curl around +Z. The dorsal plates are on the outside of
  // each hand. The arbalester rests one finger on the tickler.
  function fist(d,bow) {
    const f=new Form(), r=bow?.031:.021;
    f.orb(black,d*(r+.013),-.009,-.003,.058,.089,.114,0,0,-.17*d);
    for(let i=0;i<4;i++) {
      const z=.036-i*.023,lift=i===0&&d<0&&bow?.012:0;
      const points=[];
      for(let j=0;j<=6;j++) {
        const a=.701-j*.607+lift*31;
        points.push([d*cos(a)*(r+.01),sin(a)*(r+.01),z+.003*sin(.7*j)+lift*j*.433,
          j===6?.007:.011]);
      }
      f.sweep(calf,points,7);
      f.sweep(bow?strap:i%2?steel:blue,points.slice(1,5).map(([x,y,z])=>[x*1.133,y*1.133,z,.011]),6);
      f.rock(wire,d*(r+.026),-.006,z,.012,.016,.016);
    }
    f.sweep(black,[[d*(r+.006),.01,-.042,.023],[d*r,.031,-.021,.019],
      [d*.008,r+.018,.008,.017],[-d*(r-.002),r+.007,.022,.016],[-d*(r+.011),.015,.027,.01]],8);
    trim(f,edge,.003,[d*(r+.037),.016,-.038],[d*(r+.042),.011,0],[d*(r+.034),.012,.037]);
    return f;
  }
  function arm(root,d,bow) {
    const sleeve=new Form(), fore=new Form();
    shell(sleeve,bow?ox:chain,[[-.363,0,0],[-.339,.053,.056],[-.257,.054,.055],
      [-.239,.064,.063],[-.208,.061,.061],[-.134,.074,.072],[-.068,.07,.078],
      [.023,.065,.071],[.058,0,0]],12);
    band(sleeve,black,-.251,.062,.064,.017);
    band(sleeve,wire,-.244,.064,.066,.003);
    for(let j=0;j<3;j++) band(sleeve,bow?red:blue,-.189+j*.018,.07,.069,.006);
    shell(fore,chain,[[-.302,.034,.037],[-.211,.039,.043],[-.095,.059,.056],
      [-.012,.055,.056],[.037,.034,.029],[.049,0,0]],12);
    shell(fore,bow?calf:steel,[[-.283,.04,.044],[-.246,.038,.039],[-.207,.042,.044],
      [-.116,.059,.054],[-.079,.061,.061]],12);
    for(const y of [-.237,-.109]) {
      const r=y<-.2?.044:.061;
      band(fore,black,y,r,r,.011);
      band(fore,wire,y+.008,r+.001,r+.002,.004);
      fClasp(fore,d*r,y,0,.013);
    }
    // Soft wrist sockets span the narrowing end of the vambrace.
    shell(fore,black,[[-.384,0,0],[-.362,.032,.034],[-.334,.042,.045],[-.286,.043,.045],
      [-.263,.039,.041]],11);
    band(fore,edge,-.277,.046,.049,.007);
    for(let k=0;k<2;k++) band(fore,bow?strap:blue,-.305+.016*k,.045,.048,.008);
    shell(fore,bow?calf:steel,[[-.069,.059,.061],[-.043,.067,.069],[.009,.067,.062],
      [.039,.046,.042],[.051,0,0]],12);
    band(fore,cold,-.047,.068,.071,.005);
    fore.rock(engraved,d*.064,-.014,.004,.023,.062,.047);
    return {d,socket:V(),goal:V(),pole:V(),upper:joint(root,"绞纹臂甲",0,0,0,sleeve),
      lower:joint(root,"腕甲",0,0,0,fore),grip:joint(root,"扣弦手甲",0,0,0,fist(d,bow)),
      pauldron:joint(root,"叠肩",0,0,0,mantle(d,bow))};
  }

  function socket(f,c,z,r,len,n=10) {
    const p=.0031;
    f.turn(c,0,0,z,[[0,r-p],[p,r],[len-p,r],[len,r-p]],1,n,pi*.5);
  }
  // A long diamond section with a pronounced midrib, a flared socket
  // and a pair of small rear-facing hooks. Exactly one forged apex.
  function spear(root) {
    const f=new Form(), tip=range.pike;
    f.sweep(ash,[[0,0,-.594,.013],[0,0,-.503,.022],[0,0,.013,.019],
      [0,0,.914,.021],[0,0,1.713,.018],[0,0,2.079,.018]],10);
    for(const d of sides) {
      trim(f,grain,.0017,[.018*d,0,-.532],[.018*d,0,.003],[.021*d,0,.913],[.018*d,0,1.979]);
      f.sweep(steel,[[d*.016,0,1.623,.002],[d*.019,0,1.783,.006],[d*.018,0,2.04,.009]],6);
    }
    for(const [z,c,len] of [[-.598,ink,.094],[-.514,wire,.013],[-.107,black,.21],
      [.38,black,.431],[.813,wire,.014],[1.676,wire,.016],[1.875,ink,.035],
      [1.915,red,.1],[2.006,wire,.027],[2.026,blue,.086],[2.095,gold,.018]]) socket(f,c,z,.024,len);
    for(const [z,n] of [[-.097,11],[.388,22],[1.914,5]]) {
      const path=[];
      for(let i=0;i<=n*7;i++) {
        const a=i*tau/7;
        path.push([.024*sin(a),.024*cos(a),z+i*.00256,.0027]);
      }
      f.sweep(z>1?light:edge,path,4);
    }
    f.sweep(blue,[[0,0,-.695,0],[0,0,-.607,.017],[0,0,-.578,.022]],8);
    let last;
    for(const [z,r,h] of [[2.061,.013,.013],[2.112,.036,.018],[2.159,.068,.02],
      [2.236,.045,.018],[2.351,.031,.012],[tip,0,0]]) {
      const row=[[r,0,z],[0,h,z],[-r,0,z],[0,-h,z]];
      if(last) for(let i=0;i<4;i++) {
        const j=(i+1)%4;
        f.face([bright,blue,lip,cold][i],[last[i],last[j],row[j],row[i]]);
      }
      last=row;
    }
    for(const d of sides) {
      f.sweep(steel,[[0,0,2.083,.019],[d*.055,0,2.122,.019],[d*.093,0,2.116,.013],
        [d*.124,0,2.051,.001]],5);
      trim(f,lip,.0034,[d*.124,.002,2.051],[d*.097,.006,2.123],[d*.06,.01,2.128],
        [d*.068,.004,2.159],[d*.045,.004,2.236],[d*.031,.004,2.351],[0,.001,tip-.004]);
      trim(f,wire,.003,[d*.018,.013,2.152],[0,.017,2.203],[0,.011,2.342]);
    }
    f.rock(blood,0,.022,2.143,.032,.011,.06);
    return {weapon:joint(root,"灰蜡长枪",0,0,0,f)};
  }
  function quarrel(f,x,y,z) {
    f.sweep(ash,[[x,y,z,.0085],[x,y,z+.34,.0085],[x,y,z+.36,.009]],7);
    for(const d of sides) {
      const line=[[x,y,z+.014],[x+d*.024,y+.016,z+.033],[x+d*.019,y+.011,z+.123],
        [x,y,z+.151]];
      f.face(red,line); f.face(ox,line.reverse());
      trim(f,light,.0024,[x+d*.024,y+.016,z+.033],[x+d*.019,y+.011,z+.123]);
    }
    f.sweep(ink,[[x,y,z+.321,.012],[x,y,z+.362,.013]],6);
    f.sweep(lip,[[x,y,z+.362,.016],[x,y,z+.381,.017],[x,y,z+.425,0]],4);
  }
  function quiver(body) {
    const f=new Form();
    shell(f,calf,[[-.218,.034,.033],[-.2,.049,.04],[.08,.064,.051],[.104,.074,.062]],12);
    band(f,black,.084,.076,.064,.023);
    band(f,wire,.101,.077,.065,.004);
    band(f,black,-.174,.052,.046,.014);
    for(let i=0;i<7;i++) {
      const x=.041*cos(i*2.278), z=.039*sin(i*2.278), h=.191+.042*cos(7.887*i);
      f.sweep(ash,[[x*.671,-.068,z*.71,.008],[x*1.39,h,z*1.336,.008]],5);
      for(const d of sides) f.sweep(red,[[x,.098,z,.005],[x*1.14+.012*d,h-.049,z*1.116,.009],
        [x*1.396+.018*d,h-.009,z*1.325,.004]],4);
    }
    const rack=joint(body,"箭箙",-.165,.134,-.085,f);
    rack.rotation.set(-.426,0,.368);
    return rack;
  }
  function crossbow(root) {
    const f=new Form();
    // A bone cheekpiece over a curved walnut tiller. The trough walls
    // stop below the bolt; the nut and the hooked tickler meet inside.
    const spine=[[-.136,.047,-.332],[-.132,.037,-.274],[-.057,.001,-.123],
      [0,0,.017],[0,.007,.145],[0,.022,.431],[0,.024,.521]];
    for(let i=1;i<spine.length;i++) {
      f.beam(ash,spine[i-1],spine[i],.052,.062);
      const lower=p=>[p[0],p[1]-.026,p[2]];
      f.beam(grain,lower(spine[i-1]),lower(spine[i]),.048,.015);
    }
    f.box(black,-.136,.046,-.328,.061,.078,.026,.113,.053);
    f.box(bone,-.129,.072,-.282,.063,.017,.106,.064,.196);
    for(const d of sides) {
      f.box(bone,d*.017,.053,.34,.013,.011,.355);
      f.box(wire,d*.027,.026,.172,.005,.044,.102);
      f.box(ink,d*.03,.016,.449,.011,.074,.126);
      for(const z of [.147,.194,.424,.471]) f.rock(gold,d*.035,.026,z,.007,.014,.014);
    }
    f.rod(bone,0,.042,.152,.043,.064,.043,0,0,pi*.5);
    f.sweep(steel,[[0,.033,.167,.01],[0,-.041,.141,.008],
      [0,-.073,.12,.007],[0,-.074,.042,.008],[0,-.067,-.013,.004]],7);
    for(const z of [.058,.393,.46,.492]) f.box(z===.058?ink:wire,0,.012,z,.068,.072,.019);
    // A flattened stirrup clears the bolt path.
    trim(f,cold,.011,[-.021,-.003,.494],[-.086,-.012,.576],[-.089,-.018,.679],
      [.089,-.018,.679],[.086,-.012,.576],[.021,-.003,.494]);
    const weapon=joint(root,"乌木劲弩",0,0,0,f);
    const bolt=new Form();
    quarrel(bolt,0,0,0);
    const arrow=joint(weapon,"装填弩矢",0,range.bowY,.155,bolt);
    const prods=sides.map(d=>{
      const limb=new Form();
      const shape=[[0,0,0,.028],[.115,0,.044,.026],[.254,0,.071,.023],
        [.369,0,.071,.019],[.447,0,.053,.014],[.501,0,.019,.011]];
      for(const [y,c,r] of [[0,blue,1],[.011,lip,.318],[-.008,steel,.533]]) {
        limb.sweep(c,shape.map(([x,dy,z,w])=>[x*d,y,z,w*r]),6);
      }
      limb.sweep(steel,[[d*.484,0,.032,.013],[d*.507,.017,.012,.018],[d*.523,.027,.018,.005]],6);
      for(const x of [.089,.11,.134,.363,.378,.393]) {
        const z=x<.15?.043:.069, thick=x<.15?.054:.04;
        limb.box(x<.15?strap:wire,d*x,0,z,.012,thick,thick,0,d*(x<.15?-.314:.063));
      }
      const arm=joint(weapon,"角弩臂",.019*d,.032,.436,limb);
      const line=new Form();
      line.sweep(bone,[[0,0,0,.0034],[0,0,1,.0034]],6);
      const thread=joint(weapon,"绞弦",0,0,0,line);
      return {arm,thread,d,end:V()};
    });
    return {weapon,arrow,prods};
  }

  function stole(body,bow) {
    const f=new Form(), rows=[];
    const n=bow?10:8;
    for(let i=0;i<=8;i++) {
      const t=i/8,row=[];
      for(let j=0;j<=n;j++) {
        const u=j/n, k=2*u-1;
        const tear=bow?.179*abs(k):.112*(1-abs(k))+.036*(j%2);
        row.push([(bow?.026:.078)+(bow?.173:.081)*k*(.564+t*.653),
          -.031-(bow?.413:.659)*t+tear*t**3,
          -.022-t*.096+(.023+.013*t)*sin(u*12.731+.716*t)+k*k*.043*(1-t)]);
      }
      rows.push(row);
    }
    for(let i=1;i<=8;i++) for(let j=1;j<=n;j++) {
      if(!bow && i>=6 && j===4) continue;
      const a=rows[i-1], b=rows[i], quad=[a[j-1],a[j],b[j],b[j-1]];
      const shade=bow?(j%2?0x53444a:0x594d52):j%2?red:0xb02e2f;
      f.face(shade,quad); f.face(bow?wool:ox,quad.reverse());
    }
    for(const j of [0,n]) trim(f,bow?edge:light,.004,...rows.map(r=>r[j]));
    if(bow) trim(f,red,.009,...rows[7]);
    else for(const j of [1,7]) trim(f,wire,.002,...rows.map(r=>r[j]));
    return joint(body,bow?"灰披肩":"血缨双尾",0,.571,-.105,f);
  }
  function craft(actor,bow) {
    const root=joint(actor,"灰衣匪骨架");
    const body=joint(root,bow?"绗缝身甲":"脊胸甲",0,0,0,harness(bow));
    const head=joint(body,bow?"蒙面兜帽":"黑铁盔",0,.725,.016,face(bow));
    const skirt=new Form();
    shell(skirt,chain,[[-.125,.158,.119],[-.119,.166,.118],[-.058,.153,.107],
      [.031,.156,.109],[.117,.131,.097]],14);
    band(skirt,black,-.091,.163,.12,.019);
    band(skirt,wire,-.102,.164,.122,.003);
    const hip=joint(root,"环带",0,0,0,skirt);
    const rack=bow?quiver(body):null;
    const legs=sides.map(d=>leg(root,d,bow)), arms=sides.map(d=>arm(root,d,bow));
    const p={...Art.plates.palette(1,0xff9853,0),inlay:blood,trim:wire,dark:ink,gold};
    for(const {pauldron,d} of arms) {
      Art.plates.pin(actor,pauldron,p,d,[d*.047,.009,.071],[-.358,d*.504,-d*.075],.296);
    }
    Art.plates.pin(actor,body,p,0,[0,.365,.136],[-.141,0,0],.329);
    return {root,body,head,hip,legs,arms,bow,rack,cloth:stole(body,bow),
      ...(bow?crossbow(root):spear(root))};
  }
  return {bones,range,craft};
})();
