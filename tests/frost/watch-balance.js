"use strict";
const {opening,continueTo}=require("./nightwatch"),{play}=require("./watch-play");
const W=require("../../js/frost/curfew"),P=require("./homecoming");
const F=require("../../js/frost/model");
const assert=require("node:assert/strict");
function copy(seed,g){
  const s=F.load(JSON.stringify(g.s),g.s.time);
  assert.deepEqual(s,g.s);
  return P.run(seed,s);
}
function circuit(seed,trial,ranks=3){
  let harbor=opening(seed);
  for(let rank=1;rank<=ranks;rank++){
    for(let chapter=0;chapter<3;chapter++){
      if(rank===1&&chapter)continueTo(harbor,chapter);
      const a=harbor.attributes;
      let next;
      for(const plan of ["lamps","skills","held"]){
        const g=copy(seed,harbor);
        assert(W.start(g,chapter,rank));
        const options={plan,benchmark:true,deliberate:.2+.07*(seed%6),rightFirst:!!(seed&1)};
        const data=play(g,options).at(-1);
        trial({seed,chapter,rank,plan,attack:a.attack,level:g.s.level,max:a.hp,hp:g.h.hp,
          result:g.result,win:g.result==="victory",honor:!!g.vigil.granted?.crown,
          reveals:g.vigil.reveals,parries:g.art.parried,weapon:g.s.equip[0].imprint?.skin,...data});
        if(!next&&g.result==="victory")next=g;
      }
      if(!next)return false;
      harbor=next;
      harbor.home();P.improve(harbor);
    }
  }
  return true;
}
if(require.main===module){
  const start=Number(process.argv[2]||1),end=Number(process.argv[3]||12),ranks=Number(process.argv[4]||3);
  for(let i=start;i<=end;i++){
    try{circuit(i,s=>console.log(JSON.stringify(s)),ranks);}
    catch(e){console.error("failed on",i);throw e;}
  }
}
module.exports={circuit};
