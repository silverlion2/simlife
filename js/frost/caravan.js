"use strict";
// One original campaign across three passes. A journey is assembled from
// six road segments, two choices, one drawbridge and four combat sites.
const FrostCaravan=(()=>{
  const W=typeof module!=="undefined"?require("./wayline"):FrostWayline;
  const D=typeof module!=="undefined"?require("./teamster"):FrostTeamster;
  const A=typeof module!=="undefined"?require("./waylay"):FrostWaylay;
  const P=typeof module!=="undefined"?require("./postroad"):FrostPostroad;
  const {distance,angle,point,clamp}=W;
  const {bus}=A;
  const forkId=c=>c.j.stage===1?0:c.j.stage===4?1:-1;
  const siteId=j=>[0,1,2+j.choices[0],4,5,6+j.choices[1]][j.stage];
  const name=c=>P.districts[c.j.zone].posts[c.site.id];
  const stampName=j=>P.districts[j.zone].posts[siteId(j)];
  const at=(p,dx,dz)=>({x:p.x+dx,z:p.z+dz});
  function state(g,j){
    const map=W.make(j.zone),site=map.stations[siteId(j)];
    const spec=P.specs(g);
    const cart=D.init({spec,j},site);
    return {
      map,site,arena:map.stations[8],j,spec,cart,time:j.duration/100,
      route:/** @type {any} */(null),
      path:/** @type {Array<{x:number,z:number}>} */([]), arrange:/** @type {any} */(null),
      side:1,d:0,end:0,follow:false,stopped:true,hold:false,
      mode:"road",fighting:false,round:0,next:-1,cleared:false,loss:"",
      todo:/** @type {any[]} */([]), action:/** @type {any} */(null),
      pending:/** @type {any[]} */([]), storms:/** @type {any[]} */([]), shells:/** @type {any[]} */([]),
      signs:/** @type {any[]} */([]),
      salvo:/** @type {any} */(null),fired:0,defended:0,
      stormId:0,nextStorm:5.02,surgeon:9.5,repair:0,cool:1.7,
      lever:0,bridge:j.stage>=3?1:0,story:-1,storyUntil:0,team:0,receipt:0,
      paid:/** @type {{first:boolean,record:boolean,rivets:number,charter:boolean,device:string}|null} */(null)
    };
  }
  function story(g){
    const c=g.caravan;
    c.story=c.site.id===8?7:c.site.id-1;
    c.storyUntil=g.time+5.92;
  }
  function clearFocus(g){
    const c=g.caravan;
    D.cancel(g);
    g.target=g.sight=g.lock=null;
    c.signs=[];c.todo=[];c.action=null;
    c.next=-1;c.round=0;c.storms=[];c.shells=[];
    g.danger=[];g.shots=[];
  }
  function begin(g){
    const c=g.caravan;
    clearFocus(g);
    c.mode="road"; c.fighting=false;
    c.fired=0;c.salvo=null;
    c.cart.whistle=1;
    D.depart(c,W.road(c.map,c.j.stage,c.j.choices));
    story(g);
    bus(g,"whistle",c.cart);
  }
  function fork(g){
    const c=g.caravan,p=c.site;
    clearFocus(g);
    c.mode="fork";
    c.follow=false;
    c.signs=[-1,1].map((side,i)=>({...at(p,side*3.63,-2.69),id:i,type:"sign"}));
    bus(g,"sign",p);
  }
  function start(g,j,newTrip){
    g.home();
    g.s.road.journey=P.clone(j);
    if(newTrip)g.s.civic.packed=-1;
    g.ration=j.ration;
    g.zone=j.zone;g.rank=j.rank;
    const c=g.caravan=state(g,j);
    const h=g.h;
    h.x=c.site.x-2.16;h.z=c.site.z+.96;h.angle=Math.PI;
    h.hp=g.attributes.hp;h.pots=g.attributes.pots;
    g.summary={kills:0,gear:0,gold:0,xp:0,core:0,scales:0,glass:0};
    g.recall();
    g.provisionShip();
    if(forkId(c)>=0)fork(g);
    else begin(g);
    return true;
  }
  function enter(g,zone,rank=1){
    if(!g.town||g.s.road.journey||!P.available(g.s,zone,rank))return false;
    return start(g,P.permit(g,zone,rank),true);
  }
  function resume(g){
    const j=g.s.road.journey;
    if(!g.town||!j||!P.valid(g.s))return false;
    return start(g,P.clone(j),false);
  }
  function choose(g,i){
    const c=g.caravan;
    if(!c||g.result||c.mode!=="fork"||(i!==0&&i!==1))return false;
    const slot=forkId(c);
    if(slot<0)return false;
    c.j.choices[slot]=i;
    begin(g);
    return true;
  }
  function arrive(g){
    const c=g.caravan,p=c.site;
    c.salvo=null;
    c.storyUntil=0;
    if(c.j.stage===0||c.j.stage===3){
      c.j.stage++;
      fork(g);
      P.stamp(g);
      return;
    }
    const objective=(id,kind,x,z,time=0)=>({...at(p,x,z),id,type:kind,done:false,broken:false,time});
    if(c.j.stage===1){
      c.todo=c.j.choices[0]===0?
        [objective(0,"rescue",-4.21,-2.35)]:
        [objective(0,"fuse",-4.04,-2.43,14),objective(1,"fuse",4.35,-1.52,23)];
    }else if(c.j.stage===2){
      c.todo=[objective(0,"gear",-4.46,-4.62),objective(1,"gear",4.46,-4.62)];
    }
    c.nextStorm=5;
    c.mode="battle";
    c.fighting=true;
    c.round=0;
    c.team=g.support.runs.reduce((sum,n)=>sum+n,0);
    A.place(g);
    D.push(c,g.h);
    bus(g,"horn",p);
  }
  // Combat XP, loot and coins are minted together at the next stop. A
  // backup made in mid-fight can therefore never cash out a partial wave.
  function down(g,e){
    const c=g.caravan;
    if(!c||g.result||c.pending.includes(e))return;
    c.pending.push(e);
    g.emit("death",e);
  }
  function grant(g,deliver=false){
    const c=g.caravan;
    for(const e of c.pending)g.reward(e,true);
    c.pending=[];
    if(!deliver){
      for(const item of g.drops)g.collect(item);
      g.drops=[];
    }
  }
  function secure(g){
    const c=g.caravan,j=c.j;
    if(!c.stopped||g.result||c.fighting||c.todo.some(t=>!t.done)||!c.pending.length)return;
    grant(g);
    clearFocus(g);
    if(j.stage===2){
      j.kits++;
      c.bridge=0;
      bus(g,"bridge",c.map.bridge);
    }
    const crew=g.support.runs.reduce((sum,n)=>sum+n,0)>c.team?c.spec.crew:0;
    c.receipt=A.heal(g,c.cart.max*.064+crew*3,crew?"crew":"service");
    c.repair=0;
    // Guarantee enough hull for the next fight. Repeated restores do not
    // apply this emergency repair again, nor does it erase damage history.
    const emergency=Math.ceil(.42*c.cart.max)-c.cart.hp;
    if(emergency>0)c.receipt+=A.heal(g,emergency);
    g.h.hp=g.attributes.hp;
    g.h.pots=g.attributes.pots;
    g.h.mp=100;
    c.cart.ward=0;
    c.mode="camp";
    j.stage++;
    P.stamp(g);
    bus(g,"camp",c.cart,{n:c.receipt,crew});
  }
  function quiet(g,dt){
    const c=g.caravan;
    if(!c.fighting||g.result)return;
    if(c.j.stage===5){
      if(!c.pending.some(e=>e.roadborn!=null))return;
      c.cleared=true;c.fighting=false;
      grant(g,true);
      g.finish(true);
      return;
    }
    if(c.round<A.groups(c.j).length){
      if(c.next<0){
        c.next=2.8;c.storms=[];g.shots=[];g.danger=[];
        bus(g,"rally",c.site);
      }
      c.next-=dt;
      if(c.next<=0)A.place(g);
      return;
    }
    c.fighting=false;
    c.storms=[];c.shells=[];g.shots=[];g.danger=[];
    c.mode="help";
    secure(g);
  }
  function interactable(c){
    if(c.mode==="fork")return c.signs;
    const tasks=c.todo.filter(q=>!q.done&&(!c.fighting||q.type!=="gear"));
    if((c.mode==="battle"||c.mode==="help")&&c.cart.hp<c.cart.max&&c.j.kits>0||c.mode==="camp")
      tasks.push(c.cart);
    return tasks;
  }
  function nearest(g){
    const c=g.caravan;
    const ordered=interactable(c).sort((a,b)=>distance(a,g.h)-distance(b,g.h));
    // In a cleared camp Z leads to any remaining job even if the player
    // is standing beside a damaged axle. Repairs stay directly clickable.
    return ordered.find(p=>p!==c.cart&&(c.mode==="help"||distance(p,g.h)<=2.28))||ordered[0]||null;
  }
  function range(c,q){
    return q===c.cart?3.38:2.28;
  }
  function needle(c,q){
    const t=(c.lever*(.57+.04*c.j.zone)+.13+.34*q.id)%2;
    return 1-Math.abs(1-t);
  }
  const sweet=(c,q)=>Math.abs(needle(c,q)-.5)<=.163;
  function serve(g,item){
    const c=g.caravan;
    if(!c||g.result||!item||!interactable(c).includes(item)||c.action)return false;
    if(distance(g.h,item)>range(c,item))
      return D.order(g,item,item);
    g.target=g.lock=null;
    D.cancel(g);
    if(item===c.cart){
      if(c.mode==="camp"){
        if(c.j.stage===3&&c.bridge<1){g.say("吊桥正在落下");return false;}
        begin(g);
        return true;
      }
      return A.repair(g);
    }
    if(item.type==="sign")return choose(g,item.id);
    if(item.type==="gear"){
      const perfect=sweet(c,item);
      item.done=true;
      if(perfect)c.j.ratchets++;
      bus(g,"ratchet",item,{perfect});
      g.say(perfect?"铜齿咬合 · 交货时多得 2 枚铆钉":"绞盘就位");
      secure(g);
      return true;
    }
    const duration=(item.type==="fuse"?1.23:1.63)*(c.spec.bay===1?.62:1);
    c.action={item,total:duration,left:duration};
    bus(g,"reach",item);
    return true;
  }
  function use(g){
    const c=g.caravan;
    if(!c||g.result)return false;
    if(!c.stopped)return c.salvo?A.deflect(g):D.follow(g);
    const q=nearest(g);
    if(q)return serve(g,q);
    if(c.fighting)g.say("先击退敌人，灯车受损后可在车旁维修");
    return false;
  }
  function help(g,dt){
    const c=g.caravan;
    if(c.arrange){
      const item=c.arrange;
      if(!interactable(c).includes(item)) c.arrange=null;
      else if(distance(g.h,item)<range(c,item)-.09){
        c.arrange=null;serve(g,item);
      }
    }
    if(c.action){
      const q=c.action.item;
      if(distance(q,g.h)>2.54){
        c.action=null;g.say(q.type==="fuse"?"离开货箱，拆药中断":"离开伤者，救援中断");
      }else if((c.action.left-=dt)<=0){
        q.done=true;
        c.action=null;
        if(q.type==="rescue"){
          c.j.help=1; c.surgeon=8;
          A.heal(g,34,"medic");
          g.say("伤者登车 · 之后每隔一段时间修补车甲");
        }else{
          c.j.goods++;
          g.say("引线已拆 · 交货时多得 2 枚铆钉");
        }
        bus(g,"safe",q);
        secure(g);
      }
    }
    for(const q of c.todo){
      if(q.type!=="fuse"||q.done)continue;
      if((q.time-=dt)<=0){
        q.done=q.broken=true;
        if(c.action?.item===q)c.action=null;
        bus(g,"fuse",q);
        A.wound(g,32+6*g.zone,q.x,q.z);
        if(g.result)return;
        if(distance(g.h,q)<3)g.hurt(24+6*g.zone,q,"spell");
        if(g.result)return;
        secure(g);
      }
    }
  }
  function prepare(g,dt){
    const c=g.caravan;
    c.time+=dt;
    if(c.j.stage>=3&&c.bridge<1){
      const previous=c.bridge;
      c.bridge=Math.min(1,c.bridge+dt*.43);
      const tick=Math.floor(c.bridge*12);
      if(c.bridge===1)bus(g,"landing",c.map.bridge);
      else if(tick>Math.floor(previous*12))bus(g,"chain",c.map.bridge,{tick});
    }
    A.ambush(g,dt);
    if(!g.result&&D.escort(g,dt))arrive(g);
  }
  function tick(g,dt){
    const c=g.caravan;
    if(!c||g.result)return;
    if(c.mode==="help")c.lever+=dt;
    if(c.stopped)help(g,dt);
    if(!g.result)A.tick(g,dt);
  }
  function click(g,p){
    const c=g.caravan;
    if(c.stopped){
      const q=interactable(c).find(x=>x===p||distance(p,x)<(x===c.cart?1.32:1.08));
      if(q)return serve(g,q);
    }
    return D.order(g,p);
  }
  return {
    enter,resume,choose,down,quiet,interactable,nearest,range,needle,sweet,serve,use,
    prepare,tick,click,stampName,name,forkId,siteId,state,begin,arrive,
    move:D.move,cancel:D.cancel,order:D.order,assist:A.assist,wound:A.wound,raider:A.chop,
    inside:W.inside,line:W.line,settle:P.deliver
  };
})();
if(typeof module!=="undefined")module.exports=FrostCaravan;
