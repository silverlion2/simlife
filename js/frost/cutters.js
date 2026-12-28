"use strict";
// Craft, moored machinery, channel marks and rescue crews.
Art.cutters=(()=>{
  const {T,Form,tile,lit,ice,alloy,pi,tau,random}=Art;
  const {min,max,sin,cos,abs}=Math;
  const {height,buoy}=Art.bluewater;
  const wood=tile(0,0x805535),ash=tile(0,0x493636),pine=tile(0,0xc4945c),
    brass=alloy(0xe4a448),gilt=alloy(0xffdf8a),black=alloy(0x20232d),
    steel=alloy(0x536171),silver=alloy(0xc4e2e6),hull=tile(1,0x27374c),
    hot=lit(0xff581c),glow=lit(0xffdd83),green=lit(0x5fface),iceLight=lit(0xc4ffff);
  const sides=[-1,1];
  function arm(f,z,w,d){
    for(const s of sides){
      const x=s*w;
      f.box(ash,x,d,z,.61,.357,.556);
      f.rod(black,x+.246*s,d+.156,z,.393,1.111,.391,0,0,pi*.5);
      f.rod(brass,x+.714*s,d+.156,z,.469,.161,.469,0,0,pi*.5);
      f.rod(0x110e17,x+.811*s,d+.156,z,.24,.063,.24,0,0,pi*.5);
      for(const a of sides)f.hoop(steel,x,d-.143,z+a*.291,.163,.042,0,0,0,11);
    }
  }
  function raider(type){
    const f=new Form();
    const escort=type==="escort",large=type==="dread",guard=type==="guard";
    if(large){
      const ship=Art.flagship(3,3,3,true,{rig:Art.crosswind.rig(),indigo:true});
      for(let j=-2;j<=2;j++)arm(f,j*.868,1.27,.965);
      for(const s of sides){
        f.sweep(brass,[[s*.441,1.461,3.42,.088],[s*.119,.714,4.21,.082],[0,1.46,5.08,.093],
          [s*.181,2.069,5.428,.079],[s*.313,2.486,5.37,.068]],8);
        for(let j=0;j<7;j++){
          const u=j/6;
          f.rock(silver,s*(.377+.537*u),1.923-.671*u,4.573-.981*u,.212,.238,1.721-.32*u,.452,-s*.32,.41);
        }
        f.glow(s*.241,2.119,5.271,0x89e4ff,1.089,.83);
        f.box(hull,s*1.118,2.441,-3.069,.291,1.849,1.493);
        for(let i=0;i<4;i++)f.box(brass,1.26*s,2.193+i*.283,-3.069,.051,.104,1.581);
        f.rod(hot,s*1.148,3.518,-3.015,.31,.416,.332);
        f.tip(black,s*1.148,3.953,-3.015,.698,.64,.73);
      }
      f.rod(black,0,1.562,5.215,.139,1.195,.139);
      f.hoop(brass,0,1.801,5.31,.304,.062);
      f.orb(iceLight,0,1.862,5.364,.216,.24,.203);
      ship.add(f.bake());
      ship.scale.setScalar(1.747);
      return ship;
    }
    // Facing the positive vessel axis. A broad merchant and a low hunter
    // share a frame but carry very different top-hamper.
    const color=escort?tile(1,0x157a76):guard?tile(1,0x51232e):tile(1,0x9a3425);
    const ivory=tile(1,0xffdd9d), trim=escort?ivory:tile(1,0x211e32);
    const rig=Art.crosswind.rig();
    const knots=[[-3.551,.717,1.492],[-3.157,1.029,1.237],[-1.983,1.318,.983],
      [-.461,1.478,.861],[1.073,1.377,.964],[2.158,1.134,1.076],[3.169,.617,1.268],[3.739,.024,1.658]];
    for(const s of sides){
      const point=(m,t)=>[m[1]*s*(1-(1-t)**2*.81),-.836+(m[2]+.836)*t,m[0]-.259*(1-t)];
      for(let i=1;i<knots.length;i++){
        const a=knots[i-1],b=knots[i];
        const stripes=[[.31,black],[.51,ash],[.602,color],[.642,brass],[.77,wood],[.881,ash],[.957,color],[1,brass]];
        let base=0;
        for(const [end,c]of stripes){
          f.face(c,[point(a,base),point(b,base),point(b,end),point(a,end)],undefined,[.6,.67,.9,1]);
          base=end;
        }
        f.face(pine,[[0,a[2],a[0]],[0,b[2],b[0]],point(b,1),point(a,1)]);
        const rail=(a,y)=>[a[1]*s,a[2]+y,a[0]];
        for(const h of [0,.29])f.beam(h?brass:wood,rail(a,h),rail(b,h),.073);
        f.rod(wood,a[1]*s,a[2]+.137,a[0],.107,.417,.116);
      }
    }
    f.box(ash,0,.42,-3.588,1.463,2.186,.199);
    f.box(wood,0,1.443,-2.675,1.966,.837,1.39);
    f.box(color,0,1.917,-2.675,2.131,.116,1.524);
    for(let i=-3;i<4;i++){
      f.box(brass,i*.253,1.485,-3.595,.22,.36,.33);
      f.box(escort?glow:hot,i*.253,1.485,-3.789,.14,.25,.087);
    }
    if(escort){
      for(let i=0;i<3;i++)for(const s of sides){
        const x=s*.677,z=-1.281+i*.883;
        f.box([wood,pine,ash][i],x,1.291,z,.641,.821,.677);
        for(const d of sides)f.box(black,x+d*.167,1.298,z,.072,.84,.702);
      }
    }else{
      for(const z of guard?[-1.381,-.234,1.23]:[-1.09,.864])arm(f,z,1.182,.96);
      f.beam(black,[0,.923,2.237],[0,1.317,4.17],.232,.236,true);
      f.tip(brass,0,1.396,4.398,.41,.96,.481,pi*.5);
    }
    const mast=(top,z,width)=>{
      const foot=2.19;
      f.rod(wood,0,top*.5+.7,z,.197,top-.7,.197);
      for(const s of sides){
        f.beam(ash,[0,top-.12,z],[s,1.34,z-.54],.038,.035,true);
        f.beam(ash,[0,top-.22,z],[s,1.27,z+.49],.038,.035,true);
        for(let i=0;i<10;i++){
          const t=i*.061;
          f.beam(ash,[s*(1-t),1.18+(top-1.2)*t,z-.51*(1-t)],[s*(1-t),1.18+(top-1.2)*t,z+.48*(1-t)],.018,.018);
        }
      }
      const span=top-.52-foot,angle=.451;
      const at=(u,v)=>{
        const x=u*width*(1-.306*v),d=.696*sin(v*pi)*(.798-.133*u*u)+.097;
        return [x*cos(angle)+d*sin(angle),foot+v*span+.11*u,z-x*sin(angle)+d*cos(angle)];
      };
      f.beam(wood,at(1.21,1),at(-1.21,1),.111,.104,true);
      const done=rig.canvas(f,"square",z,foot,span,angle);
      for(let j=0;j<14;j++)for(let i=0;i<18;i++){
        const a=i/9-1,b=a+1/9,v=j/14,h=v+1/14;
        const paint=i===0||i===17||j===0||j===13?trim:(i===8||i===9||j===6||j===7)?(escort?ivory:color):escort?color:trim;
        f.face(paint,[at(a,v),at(b,v),at(b,h),at(a,h)]);
      }
      done();
      f.rod(black,0,top,z,.251,.317,.251);
      f.orb(escort?green:hot,0,top+.21,z,.227,.222,.242);
      f.glow(0,top+.21,z,escort?0x32dec9:0xff4920,1.668);
    };
    mast(guard?7.76:6.976,guard?-.897:-.157,guard?2.428:2.319);
    if(guard)mast(5.441,1.688,1.693);
    f.beam(ash,[0,6.794,guard?-.897:-.157],[0,1.708,3.671],.031,.034,true);
    const ship=f.bake();rig.hoist(ship);
    ship.scale.setScalar(escort?1.11:guard?1.17:.96);
    return ship;
  }
  function winch(){
    const f=new Form(),stone=tile(2,0x716567);
    f.turn(stone,0,0,0,[[-1.26,1.995],[.47,1.89],[.72,1.764],[1.593,1.483],[1.64,1.682],[1.819,1.66]],1,13);
    for(const y of [.48,1.73])f.hoop(black,0,y,0,y<1?1.889:1.664,.116,pi/2,0,0,17);
    f.rod(wood,0,2.551,0,1.366,1.662,1.366);
    for(let j=0;j<7;j++)f.hoop(j===6?brass:black,0,1.95+.182*j,0,.778,.151,pi/2,0,0,14);
    f.rod(brass,0,3.32,0,1.944,.347,1.944);
    f.rod(black,0,3.657,0,1.494,.339,1.494);
    f.tip(hot,0,4.052,0,.861,.611,.878);
    f.glow(0,4,0,0xff3d12,2.814,.91);
    for(const s of sides){
      f.box(black,1.159*s,2.948,0,.447,2.691,.873);
      f.rod(brass,1.159*s,4.441,0,.573,.222,.977);
      f.rod(black,.636*s,2.146,1.263,.572,1.631,.564,pi/2);
      f.rod(brass,.636*s,2.146,2.029,.62,.226,.636,pi/2);
      f.rod(hot,.636*s,2.146,2.176,.379,.087,.374,pi/2);
    }
    return f.bake();
  }
  function chain(m){
    const f=new Form();
    for(let j=-19;j<=19;j++){
      const x=j*.541;
      const y=.614+1.23*(j/20)**2;
      f.hoop(j%5?steel:brass,x,y,0,.347,.123,j%2?pi/2:0,0,0,10);
      if(!j)f.glow(x,y+.45,0,0xff5528,2.627,.6);
    }
    for(const s of sides){
      f.beam(steel,[s*11,1.2,0],[s*22,2.39,0],.188,.197,true);
      f.beam(brass,[s*11,1.4,0],[s*22,2.59,0],.082,.082,true);
    }
    const g=f.bake();
    g.position.set(m.x,0,m.z);
    return g;
  }
  function raft(m){
    const f=new Form();
    // Three independent pieces keep the waved arm clear of the life ring.
    for(let i=-2;i<=2;i++)f.rod(i%2?pine:wood,i*.37,.137,0,.396,2.43-.114*i,.394,pi/2);
    for(const s of sides){
      f.box(ash,0,.346,s*.746,1.97,.169,.196);
      f.hoop(brass,0,.138,s*.757,.644,.094,0,0,0,12);
    }
    f.rod(wood,.718,1.493,-.861,.082,2.921,.083);
    const cloth=tile(1,0xff581c);
    f.face(cloth,[[.719,2.124,-.865],[1.876,2.286,-.736],[2.196,3.01,-.732],[.72,2.958,-.863]]);
    f.glow(.718,2.961,-.861,0xff7629,2.64,.67);
    f.orb(hull,-.184,.88,.1,.665,.872,.469);
    f.orb(0xdb9568,-.184,1.537,.13,.426,.507,.437);
    f.orb(wood,-.173,1.689,.084,.481,.301,.51);
    f.rod(cloth,-.175,1.717,.12,.532,.167,.531);
    f.hoop(cloth,-.183,1.041,.116,.374,.147,pi*.5);
    for(const s of sides){
      f.orb(black,-.174+s*.093,1.547,.337,.045,.061,.031);
      f.orb(hull,-.167+s*.18,.576,.523,.226,.271,.82);
      f.orb(ash,-.167+s*.183,.594,.89,.224,.211,.261);
    }
    f.beam(hull,[.051,1.067,.15],[.316,.73,.391],.234,.231,true);
    const arm=new Form();
    arm.rod(hull,0,.331,0,.209,.708,.204);
    arm.orb(0xe7a966,0,.766,0,.222,.222,.19);
    const group=f.bake(),hand=arm.bake();
    hand.position.set(-.463,1.067,.176);
    group.add(hand);
    group.userData.wave=t=>{hand.rotation.z=.624+.51*sin(t*5+m.i);};
    return group;
  }

  function buoyant(type,p=null){
    if(type==="rescue")return raft(p);
    const f=new Form();
    if(type==="mine"){
      f.orb(black,0,.189,0,2.37,2.26,2.373);
      f.hoop(brass,0,.239,0,1.193,.108,pi*.5,0,0,19);
      f.hoop(hot,0,.596,0,1.117,.118,pi*.5,0,0,18);
      for(let j=0;j<7;j++){
        const a=tau*j/7;
        f.rod(steel,1.073*sin(a),.708,1.073*cos(a),.249,.835,.239,1.084,a);
        f.rock(hot,1.366*sin(a),.904,1.366*cos(a),.353,.315,.349);
      }
      f.rod(black,0,1.38,0,.314,.799,.314);
      f.orb(hot,0,1.648,0,.291,.236,.291);
      f.glow(0,1.82,0,0xff3b18,2.408,.9);
    }else if(type==="repair"){
      f.box(pine,0,.472,0,1.991,1.446,1.991);
      for(const d of sides)for(const e of sides){
        f.box(steel,.731*d,.521,.846*e,.166,1.542,.344);
        f.box(green,d*1.012,.612,0,.064,.862,.24);
        f.box(green,d*1.012,.612,0,.067,.231,.918);
        f.box(black,.847*d,.562,.847*e,.384,1.363,.343);
        f.box(green,0,.61,e*1.011,.856,.237,.069);
        f.box(green,0,.61,e*1.012,.227,.934,.067);
      }
      f.box(green,0,1.214,0,.34,.066,1.411);
      f.box(green,0,1.217,0,1.444,.069,.328);
      f.glow(0,1.346,0,0x3ed8aa,3.831,.85);
    }else if(type==="bottle"){
      f.hoop(wood,0,.16,0,.747,.293,pi/2);
      for(let j=0;j<8;j++){
        const a=tau*j/8;
        f.hoop(gilt,.741*sin(a),.171,.741*cos(a),.177,.098,0,a+pi/2,0,12);
      }
      f.turn(alloy(0x1a887c),0,0,0,[[0,.465],[.18,.563],[1.11,.56],[1.45,.228],[1.86,.212],[1.93,.274]],1,11);
      f.rod(glow,0,.806,0,1.143,.477,1.143);
      for(const y of [.537,1.064,1.883])f.hoop(brass,0,y,0,y>1.5?.274:.564,.09,pi*.5,0,0,14);
      f.rod(wood,0,1.965,0,.443,.325,.446);
      f.glow(0,1.089,0,0xff961b,4.119,.758);
      for(const sign of sides)f.hoop(brass,0,1.344,0,.864,.068,0,sign*.793,0,22);
    }else if(type==="horn"){
      f.rod(ash,0,.239,0,2.81,.734,2.81);
      f.hoop(brass,0,.475,0,1.379,.142,pi/2);
      f.turn(brass,0,0,0,[[1.01,.987],[1.168,1.17],[1.37,.79],[1.9,.697],[2.968,.519],[3.231,.38],[3.326,.024]],1,23);
      f.hoop(iceLight,0,1.541,0,.775,.121,pi/2);
      for(const s of sides){
        f.box(wood,1.286*s,2.351,0,.297,3.925,.281);
        f.beam(wood,[s*1.274,2.837,0],[s*.762,4.204,0],.166);
      }
      f.box(pine,0,4.19,0,3.57,.298,.511);
      f.rod(black,0,3.674,0,.159,.84,.157);
      f.orb(glow,0,4.411,0,.517,.584,.511);
      f.glow(0,4.527,0,0x5dffcd,6.8,.73);
    }else if(type==="ice"){
      const rng=random(74);
      for(let i=0;i<11;i++){
        const a=tau*i/11;
        Art.skerries.icicle(f,rng,2.21*sin(a),-.561,2.21*cos(a),1.36,1.616+1.99*rng());
      }
      f.rod(gilt,0,1.627,0,.28,3.741,.28);
      f.rod(glow,0,3.447,0,1.16,1.873,1.16);
      f.tip(steel,0,4.675,0,2.213,.85,2.213);
      for(let j=0;j<6;j++)f.rod(brass,.63*sin(tau*j/6),3.481,.63*cos(tau*j/6),.094,1.931,.097);
      f.glow(0,3.634,0,0xffac33,7.2,.907);
      f.hoop(brass,0,3.447,0,1.663,.13,.39,.72,0,24);
    }else{
      const ring=type==="gate"?green:glow;
      f.turn(ash,0,0,0,[[-.371,1.048],[.286,1.213],[.61,.921],[.85,.54]],1,9);
      f.hoop(brass,0,.336,0,1.122,.141,pi/2);
      f.rod(pine,0,1.942,0,.177,3.647,.188);
      for(let i=0;i<3;i++)f.rod(brass,0,.84+.71*i,0,.373,.21,.364);
      f.rod(ring,0,3.046,0,.581,.936,.578);
      f.tip(steel,0,3.634,0,.894,.481,.898);
      f.glow(0,3.153,0,type==="gate"?0x65ffd2:0xffb356,3.527,.917);
      const cloth=tile(1,type==="gate"?0x36ceb8:0xffbd46);
      for(let j=0;j<6;j++){
        const at=(k,v)=>[k*.336,2.277+.176*sin(k)+v*(1-k*.136),.19*sin(k*.741)];
        f.face(cloth,[at(j,0),at(j+1,0),at(j+1,1),at(j,1)]);
      }
    }
    return f.bake();
  }
  function player(g,r){
    const rig=Art.crosswind.rig();
    const lead=Art.flagship(r.ship,r.flag,r.crest,true,{...Art.crosswind.colors(g.s),rig});
    lead.scale.setScalar([1.13,1.023,.93,.823][r.ship]);
    // Quarterdeck scale matches the wheel, not the land scene. Keep the
    // player's equipment, color, face and wear when leaning into the swell.
    const stage=new T.Group();
    const height=r.ship===1?.515:.816;
    stage.position.set(r.ship===3?.386:0,1.444+height,-(2.63+.514*r.ship)*.711);
    stage.scale.setScalar(.371);
    const actor={...g.h,x:0,z:0,angle:0,walk:0,flash:0,swing:0,cast:0,combo:0,dash:0,reaction:null};
    const knight=Art.warrior(-1,-1,FrostLivery.wear(g.s,g.s.equip),false,g.s.tide,{
      ornament:g.s.prism?.mantle,
      raidBadge:Art.raidBadge?.worn(g.s),
      likeness:FrostLikeness.read(g.s),regalia:g.s.bastion,talisman:FrostTalismans.outfit(g.s)
    });
    stage.add(knight);lead.add(stage);
    lead.userData.hand=t=>{
      stage.rotation.z=-lead.rotation.z*.812;
      actor.angle=.05*sin(t*.731)-r.boat.rudder*.42;
      knight.userData.pose(actor,t);
    };
    return lead;
  }
  function set(scene,view,r){
    const group=new T.Group();
    scene.add(group);
    const floats=[],guns=[],boat=player(view.game,r);
    group.add(boat);
    const escort=r.escort?raider("escort"):null;
    if(escort)group.add(escort);
    for(const p of r.map.guns){
      const obj=p.type==="winch"?winch():raider(p.type);
      const glow=Art.halo(0xff8e31,1,.94);
      obj.add(glow);
      glow.position.set(0,p.type==="winch"?2.12:1.64,0);
      obj.userData.firing=glow;
      group.add(obj);guns.push(obj);
    }
    const chains=r.map.gates.map(m=>{
      const obj=chain(m);group.add(obj);return obj;
    });
    function add(type,p,x=p.x,z=p.z,owner=null,yaw=0){
      const obj=buoyant(type,p);
      obj.position.set(x,0,z);
      group.add(obj);
      floats.push({obj,p,type,owner,yaw});
    }
    for(const p of r.map.mines)add("mine",p);
    for(const p of r.map.flotsam)add(p.type,p);
    for(const p of r.map.marks){
      if(["horn","ice","rescue"].includes(p.type))add(p.type,p,p.x,p.z,p.i);
      else if(["home","gate","dock"].includes(p.type)){
        const angle=FrostLeadline.bearing(p.i?r.map.marks[p.i-1]:{x:r.map.start[0],z:r.map.start[1]},p);
        const w=p.type==="gate"?10.57:7.76;
        for(const d of sides)add(p.type,p,p.x+cos(angle)*w*d,p.z+sin(angle)*w*d,p.i,d<0?pi:0);
      }
    }
    const ghosts=[];
    for(const [x,z] of r.map.ghosts){
      const f=new Form();
      Art.ship(f,0,0,1,ghosts.length%3);
      const o=f.bake();o.position.set(x,0,z);group.add(o);ghosts.push(o);
    }
    function sail(obj,p,t,mood,large=false,sink=0){
      const b=buoy(p,t,mood.swell,large?5:2.15,large?2.51:1.188);
      const forward=pi-p.angle;
      obj.position.set(p.x,b.y-.091-sink,p.z);
      obj.rotation.set(b.pitch+.006*(p.speed||0),forward,b.roll+(p.lean||0)+min(1,sink*.37),"YXZ");
      if(obj.userData.wind)obj.userData.wind(t,p.angle-r.wind,p.speed??4.7,mood.swell*.44);
      obj.userData.hand?.(t);
    }
    function update(t,mood,eye){
      sail(boat,r.boat,t,mood);
      if(escort)sail(escort,r.escort,t,mood);
      ghosts.forEach((obj,i)=>{
        const [x,z]=r.map.ghosts[i],progress=min(1,r.ticks/1422);
        const gone=max(0,(progress-.49-i*.04)*8);
        obj.visible=gone<1.16;
        if(obj.visible){
          obj.position.set(x+2.347*sin(t*.223+i),height(x,z,t,mood.swell)-gone*8,z-progress*7.83);
          obj.rotation.set(.062*sin(t+i),i%3===1?pi-.39:-.28,.08*cos(t*1.4+i));
        }
      });
      guns.forEach((obj,i)=>{
        const e=r.map.guns[i],tower=e.type==="winch",prize=e.type==="dread";
        const fade=prize?0:e.drowned*e.drowned*(tower?1.46:.493);
        obj.visible=fade<8.212;
        if(!obj.visible)return;
        if(tower)obj.position.set(e.x,-fade,e.z);else sail(obj,e,t,mood,prize,fade);
        const cue=obj.userData.firing;
        cue.visible=!!(e.aim||e.hit||e.broken);
        if(cue.visible){
          const power=e.aim?1-e.aim.t/e.aim.span:.573;
          cue.scale.setScalar(2.61+3.176*power);
          cue.position.x=prize?e.port*1.54:0;
          cue.material.color.setHex(e.broken>0?0x4bffe3:e.hit?0xffcc74:0xff3815);
          cue.material.opacity=.64+.29*power;
        }
      });
      chains.forEach((o,i)=>{
        o.visible=!r.map.gates[i].open;
      });
      for(const {obj,p,type,owner,yaw} of floats){
        obj.visible=!(p.taken||p.hp===0||(owner!==null&&owner<r.index&&type!=="gate"));
        if(!obj.visible)continue;
        const pos=obj.position;
        pos.y=height(pos.x,pos.z,t,mood.swell)*.84;
        obj.rotation.set(.076*sin(t+pos.z),yaw+(type==="bottle"?t*.61:.053*cos(t)),.094*sin(t*1.27+pos.x));
        obj.userData.wave?.(t);
      }
    }
    return {update,boat,escort,guns,group};
  }
  return {raider,winch,chain,buoyant,player,set};
})();
