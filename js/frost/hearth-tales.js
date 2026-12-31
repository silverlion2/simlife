"use strict";
// Each home keeps its household if it changes address. Names and anecdotes
// are generated locally, never serialized to the save or to a shared plan.
const FrostHearthTales=(()=>{
  const B=typeof module!=="undefined"?require("./borough"):FrostBorough;
  const lots=B.ground.filter(i=>i!==B.gate);
  const families=["白榆","风铃","红檐","雪松","石帆","南枝"];
  const people=[
    ["陶恩","邓肯","伊沃","加恩","洛德","莫林"],
    ["露塔","罗莎","珊娜","阿蜜","梅芙","赫妲"],
    ["伊苒","雀宁","雾菱","黛芮","苏妮","禾安"],
    ["绯安","菲奥","克拉","蒂雅","阿尔芭","弥珂"],
    ["费恩","约恩","亨利","梅洛","塞缪","老吉尔"],
    ["米可","小满","海薇","妮芙","茜娜","莉格"]
  ];
  const backgrounds=["老船工","染坊出身","采药人","旧船领航员","修钟人","抄谱人"];
  function resident(t){
    if(t?.k!==1)return null;
    const i=lots.indexOf(B.household(t));
    if(i<0)return null;
    const code=(i*141+53)%197;
    const id=code%6;
    return {id, name:people[id][Math.floor(code/6)%6], family:families[Math.floor(code/36)],job:backgrounds[id]};
  }
  const arrivals=[
    ["搁浅的那条船","上岸那天，船底卡在泥里。大家都在卸箱子，我先抱下了舵。要是明早潮水肯涨，我们就还能回海上去。","后来船没修好。桥上第一段扶栏，用的就是那只舵的木头。你走过时，兴许还摸得到几个铜钉眼。"],
    ["一匹蓝布","过闸那晚，有人把桅灯摔了。桥上黑得伸手不见五指，我就把自己最好的蓝布一头系在门柱上，一头抛下船。","最后一个孩子攥着布上了岸。天亮收回来，好家伙，染了半辈子布，头一回见到一整匹小手印。"],
    ["雪里的绿尖","我记得第一次在北门外过夜。雪压得帐篷都矮了半截，一株小小的苦苣从石缝里拱了出来。","我没舍得挖。把围巾上那根红线留在旁边，来年要是找得见，就知道春天已经越过雪岭了。"],
    ["反着读的海图","那晚靠不了岸。守灯人隔着雾一连敲了三下钟，我让人把船转过去，背朝港口慢慢倒进来。","他们笑我把海图看反了。可那时浪尖全是碎木头，总得有个人在船尾先探清楚水深。"],
    ["差了一刻的钟","从前我总嫌码头的钟慢一刻。一早扛着梯子去修，碰上卖汤的太太，她拦着我不许上。","原来最后一班船的水手要赶那声钟，才能买到热汤。如今我只把分针拨快了半刻，谁也没说破。"],
    ["码头上的拍子","我带来的谱本掉进了海里，捞起来，满纸都是墨团。可惜呀，里头有一首我怎么也想不起结尾的舞曲。","昨晚一辆货车过桥，左轮高、右轮低，咚咚、嗒。就是这个拍子！我把最后两小节抄在了袖口上。"]
  ];
  const memories=[
    "", "椅背做得高，门缝里的风吹不到脖子。人一暖和，说着说着就不肯走了。",
    "搬家时别的东西都上了车，这只圆凳是我自己提过桥的。路上歇了三回。",
    "最底下那格抽屉会卡住。往里推半寸，再拉。里面是旧门钥匙，我还没舍得丢。",
    "箱底藏着一把晒干的海盐。离海越近，越觉得从前带它上路的人有意思。",
    "剪一小枝插进杯子里，挨着窗搁上几天，就能看到白生生的新根。",
    "海上来的一只桶，木箍旧了。我说要拆了生火，闻到一点苹果香，又给它钉了回去。",
    "最后一根蜡烛一定留到天亮。夜里醒来，只要还看得见火苗，心里就踏实。",
    "看琴弦最细的那一根。下雨之前它总是先松，你把耳朵贴近了，能听见木头在吸潮。",
    "上岸头一个月，夜里常常惊醒。床脚一动也不动，反倒教人不习惯。",
    "桌子大了，吃饭就会慢一点。对面说完海上的见闻，这头的人还没讲到回家的那一段路。",
    "这台子上最深的一道刮痕，是我给邻居家做第一扇百叶窗时留下的。",
    "旧书里夹着一封没有署名的信。写信的人说，等岸上的雪化了，就带一条小船回来。",
    "新到的人家，来借盘碟不用记账。下次开火，端一碗热汤过来就行。",
    "我喜欢长凳。不必先问几个客人，多来一个，大家挪一挪就好。",
    "这身甲胄跟你的行装一个样。等你换了武器再进门，我想看看架上的兵刃也会不会换。",
    "地图上亮起的每一个地方，都是你亲自走过的。下次再出北门，会先往哪边去？"
  ];
  const rumor=[
    ["驮队的铃铛","我听蹄声就知道车上装了多少货。两步一响是轻装，要是铃铛老撞在一起，多半是满载。","出北门按 M，再按 L，沿路立两盏风灯。通了驿道，在驿道图按 G，看看哪条路能运木材回来。"],
    ["门口的颜色","晒在海边的布褪色快。我们就把花样烧到釉里，日头越好，颜色越亮。","在南堤选中这户，按 N 再按 G 画门牌。屋里选门牌纹，壁炉上也能看到同一幅图。"],
    ["针叶和风","松针压弯的时候，低头看树脚。积雪薄的地方，还能看清兽群踩出的路。","到了旷野打开地图，按 J 翻手记，选一条线索。沿金线走近了，再放隼侦察。"],
    ["水面的星光","鱼咬钩时，先别急着把它拽出水。让它跑一小段，手上就省好多力气。","旷野地图里按 H 看钓点。到岸边放舟，停稳后按空格。红条升得太快，记得松一松手。"],
    ["耐心等一阵","老钟走得有快有慢，山上的风雪也有它自己的时辰。我最想看晴天照在雪地上的光。","出门在驿火旁等一等，天色就会变。旅途中按 F3 定格，再按 P 可以把那一刻带回家。"],
    ["给窗外的风","我把旗缨的颜色记在纸上，等远行的队伍回来，对着颜色就能认出是谁。","在广场按 Shift ＋ M 看制帆所的来信。想试着亲手绣一面旗，就从织旗坊的第一针开始。"]
  ];
  const interest=[[16,6,11],[13,14,5],[5,12,7],[16,15,4],[15,11,12],[8,7,10]];
  function tales(s,t,room){
    const {id}=resident(t), lines=[];
    const [title,a,b]=arrivals[id];
    lines.push({title,text:a,reply:b});
    const featured=interest[id].find(k=>room.items.some(m=>m.k===k)) ||
      room.items.find(m=>m.k>2)?.k||room.items[0]?.k;
    const frame=room.look[4]-4;
    if(frame>=6){
      const C=typeof module!=="undefined"?require("./clockwork"):FrostClockwork;
      const i=frame-6, m=C.models[i];
      if(C.running(s,i)){
        lines.push({title:"炉上的"+m.name,text:m.voice,reply:m.plate+"修钟人听过这个故事，把它留在了齿轮间。"});
      }else{
        lines.push({title:"停住的"+m.name,text:m.clue,reply:C.read(s,i)?"你从誓石上拓回了刻度。等下按 T 一起把这只钟修好吧。":"等你去过那块誓石，把上头的刻度拓下来，回来就能修钟了。"});
      }
    }else if(frame>=0 && s.gallery?.works?.[frame]){
      lines.push({title:"留在炉边的风景",text:"每次进门，我都要先抬头看你挂的画。天黑以后，火光会把里面的景物一点一点照亮。",reply:"我喜欢这幅画。要是在旅途中看见更好的风景，记得也留一张。"});
    }else if(featured) {
      const L=typeof module!=="undefined"?require("./lodge"):FrostLodge;
      const here=B.architect.pattern(t.craft);
      lines.push({title:"屋里的"+L.names[featured],text:memories[featured],reply:
        here&&room.look[4]===0?"门外那面彩釉牌，屋里也挂了一幅一样的。再晚回家，隔着灯火看见这个花样，就知道自己没走错门。":
        t.permit===1?"有了工匠的手艺，安居下来，港口要用人手的时候也有了照应。":
        t.permit===2?"行商人家懂得把好东西留给街坊。每到入夜，这户交的税也会算进账里。":
        "要是你还想挪动陈设，记得给门口留条通向炉火的路。冬夜回来，头一件事就是烤手。"});
    }
    const [head,text,reply]=rumor[id];
    lines.push({title:head,text,reply});
    return lines;
  }
  const trouble={
    road:"桥头到家门口的路还没接通。要是连上了，送水的车就能来这条街了。",
    fire:"街坊们都在担心火情。先看看是哪座楼，巡防队能不能赶得过去。",
    food:"照今晚的安排，怕是分不到足够的口粮。帮我看看粮车会从哪里来吧。",
    water:"今晚井亭的水送不到这儿。井也许就在隔壁，水车却得绕着走。",
    watch:"门外少了巡防的脚步声。看看望火楼的人手够不够，巡得过来吗？",
    other:"安顿下来以后，一家人也有了新盼头。今晚还有件小事，想请你看看。"
  };
  const allWell=[
    "水车能过来，晚饭也有着落。吃完这顿，去桥边看看潮水涨到哪儿了。",
    "粮和水都齐了。趁窗外还有点亮光，我去把明天的布裁出来。",
    "今夜有水有饭。雨天能挨着火炉坐一会儿，已经是件好事。",
    "水和口粮都排上了。把门前这段路照料好，比给我一只快船还管用。",
    "晚饭和送水都安排好了。屋里有点人声，钟摆走起来也带劲。",
    "晚饭有着落啦。等水车过来，我想把那段好听的车铃也记下来。"
  ];
  function news(h,ledger,issue=ledger.issues[0]){
    if(!h)return "这户还没有人入住。看看今晚的供水和餐食，再沿街查看送货的路。";
    if(issue)return trouble[issue.kind]||trouble.other;
    if(!ledger.night.served)return "这两天家里不太安稳。帮我们看看下一夜的安排吧。";
    return allWell[h.id];
  }
  function door(tiles,visiting){
    if(visiting==null)return -1;
    return tiles?.find(t=>t.k===1&&B.household(t)===visiting)?.at??-1;
  }
  return {resident,tales,news,door};
})();
if(typeof module!=="undefined")module.exports=FrostHearthTales;
