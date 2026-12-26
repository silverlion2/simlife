"use strict";
// Persistence and arithmetic for the northern post. No live enemies, promises
// or currency to be claimed on load are allowed inside a stopping point.
const FrostPostroad=(()=>{
  const gadgets=typeof module!=="undefined"?require("./gadgets"):FrostGadgets;
  const max=1e9;
  const districts=[
    {
      name:"杉风坡", gate:"暮林遗迹", town:"针叶镇", chief:"披甲角王", color:"#9fdbb1",
      parcel:"一箱火种", sender:"守林人　芬恩", weather:"风倒木",
      text:"林子里没有鸟叫。山火过后，镇上的人把最后一炉炭送给了山口的哨兵。",
      posts:["曲杉驿","伐木人的路标","倒木林","炭场","锯木桥","风车岔口","果园","鹿道","杉冠岗"],
      voice:[
        "等听见斧头声，咱们就快到了。林子里可别只盯着路面。",
        "溪边有个人！他把背包垫在脚下，水就快漫过膝盖了。",
        "前面堆的都是烧剩的炭。要是引线着了，咱们得赶紧卸货。",
        "我爹造这桥的时候，特意留了两只独立的绞盘。",
        "听，河对岸的风车又在转了。",
        "那边都是果树，看好灯车，别让火星落进草里。",
        "看见树皮上的划痕了吗？林子里的猎手就沿着这条道走。",
        "镇上的人在等这炉火。你开路，我护住它。",
      ],
      letter:"灯送到时，整条街的人都来借火。我特地数了，四十七支蜡烛、一盏油灯。第二天，山口的哨兵带着灯来还，灯罩里多了一只睡着的蛾子。"
    },
    {
      name:"红砧峡",gate:"熔炉",town:"旧炉湾",chief:"赤炉掘行机",color:"#ffc186",
      parcel:"一副水泵叶轮",sender:"铸工　莎芙",weather:"滚烫熔渣",
      text:"矿井淹了。旧炉湾的铸工正拆掉自家的暖炉，想给排水机拼一个能转的叶轮。",
      posts:["运矿台","红石界桩","塌井","旧料场","吊链桥","烟囱岭","冷却池","试刀坪","埋炉坑"],
      voice:[
        "别摸车上的铜管子，峡谷里连风都是烫的。",
        "井沿那盏灯在晃，有人还拴在吊索上。",
        "料场里有没熄透的铁砂。火要是窜起来，先把引线扯断。",
        "好家伙，连过桥都要两个人一起出力。咱们挨个试试。",
        "看见那些烟囱了吗？哪一根肯冒烟，哪一家就还有人。",
        "冷却池边上有水。先守住车，正好给锅炉降温。",
        "试刀的地方有个规矩。拿钢的，得先报名字。",
        "地底下还在响。等它钻出来，留神它背上的炉门。",
      ],
      letter:"排水机第一次响，大家都以为是山塌了。水位退下去两尺，我们在第三道台阶上捞回了刻着班次的旧铁牌。这回我把你的名字也刻了上去。"
    },
    {
      name:"月白隘",gate:"永夜王庭",town:"白帆哨",chief:"月背霜鳐",color:"#abdfff",
      parcel:"一片灯塔透镜",sender:"瞭望手　诺安",weather:"落冰",
      text:"北面的灯塔碎了。海上风平浪静，三艘船却在雪线外绕了整整两夜。",
      posts:["雪松驿","月石路碑","风口","碎帆滩","极光桥","结霜石标","信号台","折戟坡","白帆崖"],
      voice:[
        "透镜是按旧图纸磨的。可别用手碰，指头会冻在上面。",
        "雪地里有一串脚印，到风口就断了。去看看。",
        "那些货箱是从船上冲下来的。底下还有火药。",
        "绞盘冻死过一次。听见铜片打在一起，就能卡住齿。",
        "站在桥中间往北看，能看见三艘船在打灯。",
        "信号台正对着风口。护住灯车，好让他们看见我们。",
        "光落在雪地里，连影子都会发亮。盯紧领头的。",
        "云里那道白光在动。咱们得赶在下一场雪前过去。",
      ],
      letter:"灯转过第三圈，远处就有船回信。先是两点，隔了好久又亮起一点。海湾里有人笑，有人哭。我在灯下补好了从霜港到北海的最后一段图。"
    }
  ];
  const levels=["车甲","牵引","炉心"],grades=["晴行","风暴","极夜"];
  const bays=[
    ["重甲箱","耐久增加 66，承伤再减 12%"],
    ["救援舱","多带 1 包修理件。救人、拆药加快，维修时治疗骑士"],
    ["远射炮","自动炮击靠近的目标。车身更轻，承伤增加 15%"]
  ];
  const options=[
    [
      ["搜救","救下受困者，护车时有人帮忙补车","人"],
      ["卸货","在引线烧尽前拆除两处炸药，每箱多得 2 枚铆钉","货"]
    ],
    [
      ["守营","守住两拨突袭，获得一层护车结界","营"],
      ["截击","提前解决精锐小队，首领受创，另得 3 枚铆钉","战"]
    ]
  ];
  const costs=[
    [[5,11,0,18],[9,18,1,35],[16,27,3,65]],
    [[4,8,0,16],[8,14,1,31],[14,23,3,60]],
    [[5,9,0,20],[10,16,2,38],[16,26,4,68]]
  ]; // Rivets, ore, runes, gold
  const count=(v,cap=max,min=0)=>Number.isInteger(v)&&v>=min&&v<=cap;
  const digits=(a,n,top=max,base=0)=>Array.isArray(a)&&a.length===n&&Array.from(a).every(v=>count(v,top,base));
  const mask=(choices)=>1<<(choices[0]*2+choices[1]);
  const total=q=>q.wins.reduce((a,b)=>a+b,0);
  const bayOpen=(q,id)=>count(id,2)&&(id===0||q.wins[id-1]>0);
  const initial=()=>({
    version:1,wins:[0,0,0],tier:[0,0,0],paths:[0,0,0],rescues:[0,0,0],
    finest:[0,0,0],record:[0,0,0],rivets:0,levels:[0,0,0],bay:0,
    journey:/** @type {ReturnType<typeof permit>|null} */(null)
  });
  function available(s,zone,rank=1){
    return count(zone,2)&&s.wins[zone]>0&&(!zone||s.road.wins[zone-1]>0)&&
      count(rank,Math.min(3,s.road.tier[zone]+1),1);
  }
  function cost(s,id){
    if(!count(id,2))return null;
    const row=costs[id][s.road.levels[id]];
    if(!row)return null;
    const [rivets,ore,rune,gold]=row;
    return { rivets, materials:[0,ore,rune,0,gold]};
  }
  function fit(g,id){
    const q=g.s.road;
    if(!g.town||q.journey||!bayOpen(q,id)||q.bay===id)return false;
    q.bay=id;
    return true;
  }
  function improve(g,id){
    const price=cost(g.s,id),q=g.s.road;
    if(!g.town||q.journey||!price||q.rivets<price.rivets||!g.spend(price.materials))return false;
    q.rivets-=price.rivets;
    q.levels[id]++;
    return true;
  }
  function specs(g){
    const {levels:[armor,traction,furnace],bay}=g.s.road;
    return {
      max:236+armor*51+(bay===0?66:0)+Math.min(48,8*g.count(1)),
      rate:(1-.034*armor)*[.88,1,1.15][bay],
      speed:4.7+.45*traction+.1*Math.min(4,g.count(3)),
      repair:.255+.055*furnace,
      cooldown:12-1.6*traction,
      kits:2+Number(bay===1),
      crew:g.s.paused?0:Math.min(10,g.s.party),
      bay,levels:[armor,traction,furnace]
    };
  }
  // A stop contains only bounded integers. HP and equipment on resumption
  // come from the player, so changing a build cannot inflate a hidden pool.
  function permit(g,zone,rank){
    return {
      zone,rank,stage:0,choices:[-1,-1],ration:g.s.civic.packed,
      condition:1000,kits:specs(g).kits,help:0,goods:0,ratchets:0,duration:0,wounds:0
    };
  }
  function validStop(s,j){
    const start=2+Number(s.road.bay===1);
    if(!j||Object.keys(j).length!==12||!available(s,j.zone,j.rank)||!count(j.stage,5)||
      !digits(j.choices,2,1,-1)||!count(j.ration,3,-1)||!count(j.condition,1000,1)||
      !count(j.kits,start+Number(j.stage>=3))||!count(j.help,1)||!count(j.goods,2)||
      !count(j.ratchets,2)||!count(j.duration)||!count(j.wounds))return false;
    if(j.stage<2&&(j.choices[0]!==-1||j.help||j.goods||j.wounds||j.kits!==start||j.condition!==1000))return false;
    if(j.stage>=2&&(j.choices[0]===-1||(j.choices[0]?j.help:j.goods)))return false;
    if((j.stage<5)!==(j.choices[1]===-1)||j.stage<3&&j.ratchets)return false;
    return true;
  }
  function valid(s){
    const q=s.road;
    if(!q||q.version!==1||Object.keys(q).length!==11||!digits(q.wins,3)||!digits(q.tier,3,3)||
      !digits(q.levels,3,3)||!digits(q.paths,3,15)||!digits(q.rescues,3)||!digits(q.finest,3,1000)||
      !digits(q.record,3)||!count(q.rivets)||!bayOpen(q,q.bay))return false;
    if(!total(q)&&(q.rivets||q.levels.some(Boolean)))return false;
    for(let i=0;i<3;i++){
      const n=q.wins[i];
      if([q.tier,q.paths,q.finest,q.record].some(a=>!!n!==!!a[i])||
        n&&(!available(s,i)||q.tier[i]>n)||q.rescues[i]>n||
        (q.rescues[i]>0&&!(q.paths[i]&3))||q.paths[i].toString(2).split('1').length-1>n)return false;
    }
    return q.journey===null||validStop(s,q.journey);
  }
  function abandon(g){
    if(!g.town||!g.s.road.journey)return false;
    g.s.road.journey=null;
    return true;
  }
  // Recovery takes a copy. In-progress changes, in particular purchases of
  // time by spending repairs, never mutate the safe point behind the player.
  const clone=j=>({...j,choices:j.choices.slice()});
  function stamp(g){
    const c=g.caravan,j=c.j;
    j.duration=Math.min(max,Math.round(c.time*100));
    j.condition=Math.max(1,Math.round(c.cart.hp*1000/c.cart.max));
    g.s.road.journey=clone(j);
    g.emit("postmark",{stage:j.stage,zone:j.zone});
  }
  function value(j){
    return 8+2*j.zone+5*(j.rank-1)+j.help+2*j.goods+2*j.ratchets+
      (j.choices[1]===1?3:0)+(j.condition>=800?2:0);
  }
  function deliver(g){
    const c=g.caravan,q=g.s.road;
    if(!c||!q.journey||g.result||!c.cleared||c.cart.hp<=0||c.j.stage!==5||c.paid)return false;
    const j=c.j,i=j.zone;
    j.duration=Math.max(1,Math.min(max,Math.round(c.time*100)));
    j.condition=Math.max(1,Math.round(c.cart.hp*1000/c.cart.max));
    const first=!q.wins[i],record=!q.record[i]||q.record[i]>j.duration;
    const rivets=Math.min(max-q.rivets,value(j));
    const path=mask(j.choices);
    const charter=!(q.paths[i]&path);
    c.paid={first,record,rivets,charter,device:""};
    q.rivets+=rivets;
    q.wins[i]=Math.min(max,q.wins[i]+1);
    if(gadgets.unlock(g.s,i)) c.paid.device=gadgets.types[i].name;
    q.tier[i]=Math.max(q.tier[i],j.rank);
    q.paths[i]|=path;
    q.finest[i]=Math.max(q.finest[i],j.condition);
    if(j.help) q.rescues[i]=Math.min(max,q.rescues[i]+1);
    if(record) q.record[i]=j.duration;
    q.journey=null;
    return true;
  }
  // This stand is on the grass between the western hall and the square.
  // No new plot, stored unlock, or collision on a pre-delivery save.
  const office = (() => {
    const x = -3.707, z = -3.578, yaw = 0.52;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const stage = (state) => {
      const wins = state.road?.wins;
      return wins?.[2] ? 3 : wins?.[1] ? 2 : wins?.[0] ? 1 : 0;
    };
    const blocked = (state, px, pz) => {
      if (!stage(state)) return false;
      const dx = px - x, dz = pz - z;
      const side = Math.abs(c * dx - s * dz), front = s * dx + c * dz;
      return side < 1.123 && front > -0.789 && front < (side < 0.65 ? 1.18 : 0.93);
    };
    const counter = { x: x + 0.59 * s, z: z + 0.59 * c };
    const near = (game) => game.town && !!stage(game.s) &&
      Math.hypot(game.h.x - x, game.h.z - z) < 3.03;
    return { x, z, yaw, counter, stage, blocked, near };
  })();
  return { office, districts,bays,levels,costs,grades,options,total,bayOpen,mask,initial,available,cost,fit,improve,specs,permit,valid,abandon,clone,stamp,value,deliver};
})();
if(typeof module!=="undefined")module.exports=FrostPostroad;
