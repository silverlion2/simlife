"use strict";
// Each stone describes one movement. Moving the long and short hands by
// whole marks is reversible. Only finishing a repair survives a restart.
const FrostClockwork = (() => {
 const R=typeof module!=="undefined"?require("./reach"):FrostReach;
 const L=typeof module!=="undefined"?require("./lodge"):FrostLodge;
 const models=[
  {
   name:L.clocks[0],start:[2,10],target:[3,9],gears:[[1,0],[0,1]],
   clue:"林子西边有一道浅滩。对岸的猎人把银铃系在鹿角上，等三个走散的孩子回来。",
   voice:"那晚领头的狼没有追鹿。它在月亮底下走三步，等一等，再走三步。最后一个孩子始终跟得上。",
   plate:"林边小径又有了脚印。"
  },
  {
   name:L.clocks[1],start:[8,0],target:[9,1],gears:[[1,0],[-1,1]],
   clue:"有人在两只银铃里各刻了半幅河道图。灰隼带走其中一半，掉进了松针丛。",
   voice:"河西的孩子长成了猎手。每年初雪，他都在渡口放飞一只灰隼，脚上系着另一半铃。",
   plate:"两枚银铃在桥头碰响。"
  },
  {
   name:L.clocks[2],start:[9,4],target:[7,4],gears:[[2,1],[1,1]],
   clue:"炉膛早就凉了。老匠人在门边钉着两把铜锤，锤柄一长一短，敲击的回声还在谷中。",
   voice:"学徒把最后一炉铜分成七份。七只船钟试音，最小的一只裂了缝。我们都听得出那道沙哑的回声。",
   plate:"两把铜锤又能轮流落下。"
  },
  {
   name:L.clocks[3],start:[8,7],target:[4,8],gears:[[1,-1],[2,3]],
   clue:"老守灯人说，灯熄了就看海面。灯塔的星轮曾在风浪里转过一整夜。",
   voice:"第八声从水下传来时，我才知道小船搁在暗礁背后。我把灯镜往下扳，照见有人在挥一块红布。",
   plate:"岸灯扫过了暗礁。"
  },
  {
   name:L.clocks[4],start:[11,1],target:[2,10],gears:[[3,2],[-2,1]],
   clue:"船头缠着霜，引航人把信钉在山口的树上。谁能穿过暴雪，把信送回南堤？",
   voice:"我的信纸全湿了。船上的木匠把‘还活着’三个字刻在一片桦树皮上，绑在我冻僵的手腕上。",
   plate:"小船乘着潮水进港。"
  },
  {
   name:L.clocks[5],start:[1,2],target:[11,5],gears:[[2,-1],[1,3]],
   clue:"黑羽落在两只箱子的缝隙里。箱底写满了名字，最后一行只剩一滴墨水。",
   voice:"我从渡鸦嘴里接到那片树皮，才想起家里那封信还没写。背面有个歪歪扭扭的字，‘爹’。",
   plate:"最后一封信送到了。"
  }
 ];
 const stones=R.sites.filter(t=>t.kind==="cairn");
 const has=i=>Number.isInteger(i)&&i>=0&&i<models.length;
 const read=(s,i)=>has(i)&&R.done(s,stones[i].id);
 const running=(s,i)=>has(i)&&!!(s?.range?.clocks&(1<<i));
 function valid(a) {
   if(!Object.hasOwn(a,"clocks"))return true;
   const n=a.clocks;
   if(!Number.isInteger(n)||n<1||n>=1<<models.length)return false;
   return stones.every(({id},i)=>!(n&(1<<i))||a.done[id]===1);
 }
 // One wearable drawing. Claiming it changes a local draft only, just
 // like a road pattern. Reading the tally never edits an old save.
 const tally=s=>models.filter((_,i)=>running(s,i)).length;
 const silk=[
   "............2............",
   "...........212...........",
   "..........22122..........",
   ".1..2......212......2..1.",
   ".11....2....3....2....11.",
   ".161...22.32223.22...161.",
   ".1661..33211111233..1661.",
   "..1661..21.....12..1661..",
   "..2166.21.5.2.5.12.6612..",
   ".1163.21.1.....2.12.3611.",
   "..163.21..1...2..12.361..",
   "...23.21...132...12.32...",
   ".11633215..313..51233611.",
   "..16..21...636...12..61..",
   "...6..22..6......22..6...",
   "..116.32.5.....5.23.611..",
   "...16..22.5.2.5.22..61...",
   "....1...321...123...1....",
   ".....5.33222122233.5.....",
   "......32..33333..23......",
   "........2...2...2........",
   ".........5.222.5.........",
   "..........21612..........",
   "...........212...........",
   "............3............",
 ].join("").replaceAll(".","0");
 const emblem="归时翼";
 const gift=s=>tally(s)===models.length?silk:null;
 const wrap=n=>((n%12)+12)%12;
 const mark=n=>wrap(n)||12;
 const match=(a,b)=>a[0]===b[0]&&a[1]===b[1];
 const controls=[1,-1,2,-2];
 function step(i,hands,key){
   if(!has(i)||!controls.includes(key))return null;
   const gears=models[i].gears[Math.abs(key)-1];
   return gears.map((n,j)=>wrap(hands[j]+Math.sign(key)*n));
 }
 function tray(s,i){
   if(!has(i))return null;
   const m=models[i];
   const solved=running(s,i);
   return {id:i,hands:(solved?m.target:m.start).slice(),turns:0,history:[],solved};
 }
 function turn(s,q,key){
   if(!q||!read(s,q.id)||q.solved||!controls.includes(key))return false;
   q.hands=step(q.id,q.hands,key);
   if(q.history.length===64)q.history.shift();
   q.history.push(key);q.turns++;
   q.solved=match(q.hands,models[q.id].target);
   return true;
 }
 function undo(q){
   if(!q||q.solved||!q.history.length)return 0;
   const key=-q.history.pop();
   q.hands=step(q.id,q.hands,key);
   q.turns--;
   return key;
 }
 function reset(q) {
   if(!q||!has(q.id))return false;
   q.hands=models[q.id].start.slice();
   q.history.length=q.turns=0;
   q.solved=false;
   return true;
 }
 function mend(s,q){
   if(!q?.solved||!read(s,q.id)||running(s,q.id)||!match(q.hands,models[q.id].target))return false;
   s.range.clocks=(s.range.clocks||0)|(1<<q.id);
   return true;
 }
 // Breadth-first across at most 144 possible settings. This also works
 // after changing direction mid-repair and for paths across twelve.
 const charts=[];
 function hint(q){
   if(!q||!has(q.id))return null;
   const index=a=>12*a[0]+a[1];
   const i=q.id;
   if(!charts[i]){
     const loop=[models[i].target], table=[];
     table[index(loop[0])]={key:0,left:0};
     for(let j=0;j<loop.length;j++){
       const from=loop[j],left=table[index(from)].left+1;
       for(const key of controls){
         const at=step(i,from,-key);
         if(!at)continue;
         const k=index(at);
         if(table[k])continue;
         table[k]={key,left};
         loop.push(at);
       }
     }
     charts[i]=table;
   }
   return charts[i][index(q.hands)];
 }
 return {models,stones,read,running,tally,silk,emblem,gift,has,valid,mark,step,tray,turn,undo,reset,mend,hint};
})();
if(typeof module!=="undefined")module.exports=FrostClockwork;
