"use strict";
// A watch is local to a visit. Successes, services earned by the town and
// the art of the hand lantern live in nightfall.js. Fleeing never damages
// the saved city and never writes a partial siege to a campaign.
const FrostCurfew=(()=>{
  const A=typeof module!=="undefined"?require("./alleys"):FrostAlleys;
  const D=typeof module!=="undefined"?require("./nightfall"):FrostNightfall;
  const L=typeof module!=="undefined"?require("./lampline"):FrostLampline;
  const Fire=typeof module!=="undefined"?require("./firethief"):FrostFirethief;
  const M=typeof module!=="undefined"?require("./marionette"):FrostMarionette;
  const C=typeof module!=="undefined"?require("./company"):FrostCompany;
  const Civic=typeof module!=="undefined"?require("./civic"):FrostCivic;
  const I=typeof module!=="undefined"?require("./impact"):FrostImpact;
  const T=typeof module!=="undefined"?require("./threat"):FrostThreat;
  const {hypot,min,max,round,atan2}=Math;
  const dist=(p,q)=>hypot(p.x-q.x,p.z-q.z);
  const bell=Object.freeze({x:0,z:1.7,i:6,role:"鸣钟"});
  const two=i=>D.anchors(i);
  const titles=["南街","中街","北街"];
  const honors=["用灯绳扫中行刑官","用灯绳照破替身","斩断至少一对悬灯"];
  const foes=[
    ["灶边的焦面","窃火人"],["碎镜侍从","照影人"],["铜丝行徒","红绳偶"]
  ];
  const tiers=[
    [1,2.31,3.88],[1,1.74,2.73],[1,1.44,2.28]
  ];
  const armor=[.82,.764,.698];
  function state(s,chapter,rank){
    return {chapter,night:chapter,rank,phase:"arrive",map:A.make(s.buildings),
      lamps:Array.from({length:6},(_,i)=>D.lamp(s,i)),festive:!!s.civic.festival,
      crew:C.line(s).map(id=>D.pledge(s,id)),delivered:s.laps,stores:0,calls:0,support:null,
      tie:null,swept:0,reveals:0,through:0,starting:0,failed:false,finished:false,granted:null,
      strings:null,path:[],order:null,wick:-1,pair:two(chapter),kept:[],honor:false,
      flame:0,ash:0,source:null,mirrors:0,embers:Fire.state(),previous:null,
    };
  }
  function start(g,chapter,rank=1){
    if(!g.town||g.result||!D.accessible(g.s,chapter,rank))return false;
    g.home();
    g.provisionShip();
    g.h.hp=g.attributes.hp;
    g.h.pots=g.attributes.pots;
    g.ration=Civic.depart(g);
    g.zone=D.zone;g.rank=rank;
    const v=state(g.s,chapter,rank);
    g.vigil=v;
    g.h.z=D.pos(chapter*2).z+3.49;g.h.angle=Math.PI;
    g.summary={kills:0,gear:0,gold:0,xp:0,core:0,scales:0,glass:0};
    g.recall();
    return true;
  }
  const battle=v=>v.phase==="battle"||v.phase==="boss";
  function aims(v){
    if(v.phase==="arrive")return v.pair.filter(i=>!v.kept.includes(i)).map(i=>v.lamps[i]);
    if(v.phase==="gather")return [bell];
    if(battle(v))return v.lamps.filter(p=>L.available(v,p));
    return [];
  }
  function ready(g){
    const v=g.vigil;
    if(!v||g.result)return null;
    if(v.phase==="gather"&&dist(g.h,bell)<=L.grip)return bell;
    const p=L.nearest(v,g.h);
    if(p&&(battle(v)||(v.phase==="arrive"&&v.pair.includes(p.i)&&!v.kept.includes(p.i))))return p;
    return null;
  }
  function objective(g){
    const v=g.vigil;
    if(!v||g.result)return "";
    const p=ready(g),u=v.tie;
    if(v.phase==="gather")return p?"按 Z 鸣钟，迎战"+D.nights[v.chapter].boss:"在中街的钟印上按 Z 鸣钟";
    if(v.phase==="arrive")return p?"按 Z 牵起"+p.role+"灯绳":v.kept.length?"前往对街，守护第二盏灯":"靠近"+titles[v.chapter]+"的任一盏灯";
    if(v.starting>0)return "提灯迎敌";
    if(v.embers.flare)return v.embers.flare.age>v.embers.flare.delay?"迎火架挡 · 或向侧面闪开":"逆火将至 · 灯绳可以拦截";
    if(v.strings)return M.hint(g)||"断丝后追击";
    if(v.chapter===1&&v.phase==="boss"&&g.enemies.some(e=>e.hp>0&&e.veiled))
      return u?"绕过替身，让灯绳扫中它":"牵灯可照破替身，阻止它施法";
    if(v.flame>0)return "双响将至 · 离开火圈";
    if(u)return u.moving>0?"横切敌阵，继续移动":"走位让光绳扫过敌人";
    if(p&&L.available(v,p))return "按 Z 牵起"+p.role+"灯绳";
    if(v.chapter===0&&v.phase==="boss")return "诱敌靠近街灯，提灯破势";
    return "靠近亮灯按 Z 牵绳";
  }
  function radius(u){
    return u.marionette?.927:u.kind===2?.709:u.kind===1?.355:u.kind===0?.408:A.reach;
  }
  function move(v,u,dx,dz){
    A.move(v.map,u,dx,dz,radius(u));
  }
  function cancel(v){
    v.order=null;v.path=[];
  }
  function click(g,point){
    if(!g.vigil||g.result)return;
    const v=g.vigil;
    cancel(v);
    g.target=g.lock=null;
    const p=aims(v).find(q=>dist(q,point)<.91);
    if(p&&ready(g)===p)return use(g,p.i);
    const path=A.route(v.map,g.h,p||point);
    if(!path.length){g.say("屋巷太窄，换个落脚处");return;}
    g.emit("mark",path.at(-1));
    v.order=p||null;
    g.target=path.shift();v.path=path;
  }
  // A path corner must be reached closely enough to clear the next leg.
  // Never cut across the last few centimetres of a solid wall.
  function steer(v,h,goal){
    return A.clear(v.map,h,goal,A.reach)?goal:A.route(v.map,h,goal)[0];
  }
  const price=(v,n)=>round(n*tiers[v.chapter][v.rank-1]);
  function add(g,kind,x,z,base,j=0,elite=false,mimic=false){
    const v=g.vigil,i=v.chapter;
    const hp=price(v,base);
    const e={x,z,angle:atan2(g.h.x-x,g.h.z-z),kind,elite:elite?i+1:0,tutor:i,
      name:mimic?"月下替身":kind===2?D.nights[i].boss:foes[i][kind],
      mimic,veiled:mimic,hp,max:hp,turn:0,stun:0,flash:0,swing:0,walk:0,
      cool:.912+j*.185,wind:null,breach:0,opening:0,
      special:kind===2?2.31:-1,slot:j,reface:0,keep:null
    };
    g.enemies.push(e);
    return e;
  }
  function wave(g,p){
    const v=g.vigil,c=v.chapter;
    v.phase="battle";v.wick=p.i;v.starting=.507;g.wave=v.kept.length+1;
    const n=3+c+v.kept.length+(v.rank===3?1:0);
    const s=p.x<0?1:-1;
    for(let j=0;j<n;j++){
      const kind=j%3===1?1:0;
      const elite=!j&&(g.wave===2||v.rank>1);
      const base=(kind?298:393)*(1+c*1.032)*(elite?1.48:1);
      const x=s*[.31,2.42,-1.86,1.41,-1.26,3.19,.19][j];
      const z=p.z+[-2.42,-5.82,4.51,2.741,-4.92,-1.03,5.26][j];
      add(g,kind,x,z,base,j,elite);
    }
    g.emit("wave",g.wave);
  }
  function mirror(g){
    const v=g.vigil;
    const b=v.source;
    if(!b||b.hp<=0||v.mirrors>=1+v.rank||g.enemies.some(e=>e.mimic&&e.hp>0))return;
    const p=A.fit(v.map,{x:b.x>0?-2.43:2.43,z:b.z+2.213},.383);
    if(!p)return;
    const e=add(g,1,p.x,p.z,748,1,false,true);
    v.mirrors++;
    g.emit("veil",e);
  }
  function boss(g){
    const v=g.vigil;
    g.wave=3;v.phase="boss";v.starting=.46;
    if(v.chapter===2){
      v.source=M.spawn(g,price(v,29210));
    }else{
      v.source=add(g,2,0,v.chapter===0?7.62:-3.93,v.chapter===0?6945:14745);
      if(v.chapter===1)mirror(g);
    }
    g.emit("wave",g.wave);
    g.emit("lampBell",bell);
  }
  function use(g,id=-1){
    const v=g.vigil,p=ready(g);
    if(!p||v.starting>0||g.h.hp<=0||g.h.dash>0||id!==-1&&id!==p.i)return false;
    cancel(v);
    if(!g.lock)g.target=null;
    if(p===bell){boss(g);return true;}
    if(!L.tie(g,p))return false;
    if(v.phase==="arrive")wave(g,p);
    return true;
  }
  // Veils muffle an arrow but do not make mirrors invulnerable. Cutting
  // the cord or baiting it out are optional and grant a safer opening.
  function damage(g,e,n){
    if(e.marionette)return M.damage(g,e,n);
    if(e.veiled)return max(1,round(n*.568));
    if(e.kind===2&&g.vigil.chapter===1&&g.enemies.some(q=>q.veiled&&q.hp>0))
      return max(1,round(n*armor[g.rank-1]));
    return max(1,n);
  }
  function down(g,e){
    if(e.mimic){g.emit("death",e);return;}
    if(e.kind===2){
      for(const other of g.enemies)if(other.mimic&&other.hp>0){
        other.hp=0;other.wind=null;
        g.emit("death",other);
      }
    }
    g.reward(e);
  }
  function walk(g,e,h,d,speed,dt){
    const map=g.vigil.map,r=radius(e);
    let to=h;
    e.reface-=dt;
    if(!A.clear(map,e,h,r)){
      if(!e.keep||e.reface<=0||dist(e,e.keep)<.038||!A.clear(map,e,e.keep,r)){
        e.keep=A.route(map,e,h,r)[0];e.reface=.363;
      }
      to=e.keep;
      if(!to)return;
    }else e.keep=null;
    const yaw=atan2(to.x-e.x,to.z-e.z);
    const advance=min(speed*dt,dist(e,to),d);
    if(e.kind!==2)e.angle=yaw;
    g.moveBy(e,Math.sin(yaw)*advance,Math.cos(yaw)*advance);
    e.walk+=advance*4.17;
  }
  function spell(g,e){
    const v=g.vigil,second=!!v.chapter;
    e.special=(second?6.17:4.95)-g.rank*.33;
    const mirrored=second?g.enemies.find(q=>q.veiled&&q.hp>0):null;
    if(second){
      if(!mirrored)mirror(g);
      e.turn++;
      for(const origin of [e,mirrored]){
        if(!origin||!g.clearSight(origin,g.h))continue;
        const a=atan2(g.h.x-origin.x,g.h.z-origin.z);
        const t=.733;
        origin.wind={angle:a,t,max:t,ranged:true,range:10};
        g.emit("readyStrike",origin);
      }
    }else{
      const timer=1.119;
      v.flame=timer+.76;v.ash=timer-.432;
      g.area(g.h,1.852,timer);
      g.emit("lampToll",g.h);
    }
  }
  function ai(g,e,dt,prior){
    const v=g.vigil;
    if(e.stun>0||v.starting>0)return;
    if(e.marionette)return M.step(g,e,dt,prior);
    const h=g.h,d=dist(e,h),lord=e.kind===2,caster=e.kind===1;
    const rage=lord&&e.hp<e.max*.35;
    const yaw=atan2(h.x-e.x,h.z-e.z),clear=g.clearSight(e,h);
    e.cool-=dt;
    if(lord){
      e.special-=dt;
      if(!T.face(e,v.chapter,yaw,dt,rage))return;
      if(e.special<=0&&d<11.35&&clear){spell(g,e);return;}
    }else e.angle=yaw;
    const reach=lord?T.lords[v.chapter].range-.173:caster?7.583:e.elite?1.831:1.514;
    if(!(d<reach&&clear)){
      if(e.swing<=0)walk(g,e,h,d,(lord?2.71:caster?1.89:2.47)*(1+(v.rank-1)*.074),dt);
    }else if(e.cool<=0)I.prepare(g,e,rage);
  }
  function step(g,dt){
    const v=g.vigil;
    v.starting=max(0,v.starting-dt);
    if(v.order&&v.starting<=0&&g.h.dash<=0){
      if(!aims(v).includes(v.order))v.order=null;
      else if(ready(g)===v.order)use(g,v.order.i);
    }
    Fire.step(g,dt,v.previous||g.h);
    v.previous={x:g.h.x,z:g.h.z};
    if(g.result)return;
    L.step(g,dt);
    if(g.result)return;
    if(v.flame>0){
      v.flame-=dt;
      if(v.ash>0&&(v.ash-=dt)<=0&&v.source?.hp>0&&g.clearSight(v.source,g.h)){
        g.area(g.h,1.679,.963);
        g.emit("lampToll",g.h);
      }
    }
  }
  function quiet(g){
    const v=g.vigil;
    if(!battle(v))return;
    g.shots=[];g.danger=[];
    v.flame=v.ash=0;
    v.embers.flare=null;
    L.release(g,"");
    if(v.phase==="boss"){
      if(!v.source||v.source.hp>0)return;
      v.finished=true;v.phase="won";
      if(v.chapter===2)v.honor=v.strings.count>0;
      if(v.chapter===1)v.honor=v.reveals>0;
      g.finish(true);
      return;
    }
    v.kept.push(v.wick);
    v.lamps[v.wick].cooldown=0;
    v.phase=v.kept.length===2?"gather":"arrive";
    v.wick=-1;
    cancel(v);
    g.say(v.phase==="gather"?"两灯照面 · 到中街鸣钟":"灯火守住了 · 去对街接应");
  }
  return {state,titles,honors,bell,aims,ready,start,objective,click,steer,cancel,use,step,quiet,
    ai,down,damage,radius,move,battle};
})();
if(typeof module!=="undefined")module.exports=FrostCurfew;
