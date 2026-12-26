"use strict";
// Each browser profile has one writable harbor. Rolling local copies are
// isolated from the downloadable file and from the replacement rollback.
const FrostRecords=(()=>{
  const labels=["定时备份","旅程进展","手动备份"];
  const span=15*60*1000;
  const slots=3;
  const manual=slots;
  // Web Locks arbitrate simultaneous opens. An independent raw comparison
  // also detects older clients which do not participate in the lock.
  async function claim(locks,key) {
    const free={allowed:true,release(){}};
    if(!locks?.request)return free;
    return new Promise(resolve=>{
      try {
        locks.request("frost.harbor.writer:"+key,{mode:"exclusive",ifAvailable:true},lock=>{
          if(!lock){
            resolve({allowed:false,release(){}});
            return;
          }
          return new Promise(finish=>resolve({allowed:true,release:()=>finish()}));
        }).catch(()=>resolve(free));
      }catch{
        resolve(free);
      }
    });
  }
  const progress=s=>[
    s.quest, s.tide.tower>0, s.tide.kills>0,s.tide.crest>0,s.saga.ship>0,
    ...s.saga.recovered.map(Boolean),s.saga.wins>0,s.saga.ending,...s.canto.wins.map(Boolean),...s.road.wins.map(Boolean),
    // Capture firsts, not each successful farming trip or the outfit
    // change which follows it. Save only the persistent harbor.
    ...s.kindling.best,...s.prism.wins.map(Boolean),...s.prism.perfect,
    ...s.vigil.wins.flatMap(row=>row.map(Boolean)),...s.pilot.wins.flatMap(row=>row.map(Boolean))
  ].join("/");
  const changed=(index,raw)=>({index,raw});
  class Conflict extends Error {
    constructor(){
      super("本机进度已更新");
    }
  }
  function create(key,vault) {
    const name=i=>key+".checkpoint."+i;
    let base;
    let last=0, stage="";
    function read(storage){
      base=storage.getItem(key);
      return base;
    }
    function verify(storage){
      // An unavailable store is not an empty slot.
      if(typeof base==="undefined")throw Error("尚未读取存档");
      if(base!==storage.getItem(key))throw new Conflict();
    }
    function prepare(state,now){
      stage=progress(state);
      last=now;
    }
    function put(storage,state){
      const text=JSON.stringify(state);
      verify(storage);
      if(base===text)return false;
      storage.setItem(key,text);
      base=text;
      return true;
    }
    function replace(storage,next,current,now,corrupt=false) {
      verify(storage);
      if(current===null&&base!==null)throw new Conflict();
      const outcome=vault.replace(storage,next,current,now,corrupt);
      base=JSON.stringify(outcome.data);
      prepare(outcome.data,now);
      return outcome;
    }
    // Do not let an unreadable or deleted checkpoint take down its siblings.
    // Never refresh the time or credit a route during a preview.
    function parse(raw,index,now){
      if(!raw || raw.length>vault.maxBytes*2+128)return null;
      try{
        const pack=JSON.parse(raw);
        if(pack?.v!==1 || !Number.isSafeInteger(pack.at)||pack.at<0||
          !Number.isInteger(pack.kind)||!labels[pack.kind]||(index===manual)!==(pack.kind===2))return null;
        const data=vault.read(pack.file,now);
        return {index,at:pack.at,label:labels[pack.kind],data,raw};
      }catch{
        return null;
      }
    }
    function history(storage,now){
      const rows=[];
      for(let i=0;i<=manual;i++){
        const item=parse(storage.getItem(name(i)),i,now);
        if(item)rows.push(item);
      }
      return rows.sort((a,b)=>Number(b.index===manual)-Number(a.index===manual)||b.at-a.at);
    }
    function choose(storage,choice,now){
      if(!choice||!Number.isInteger(choice.index)||choice.index<0||choice.index>manual)return null;
      const raw=storage.getItem(name(choice.index));
      return raw===choice.raw ? parse(raw,choice.index,now)?.data??null : null;
    }
    function pinInfo(storage){
      return changed(manual,storage.getItem(name(manual)));
    }
    function write(storage,s,now,kind,expected=null){
      const file=vault.pack(s);
      vault.read(file,now);
      const entry=JSON.stringify({v:1,at:now,kind,file});
      let index=manual;
      if(kind!==2){
        const recent=history(storage,now).filter(r=>r.index!==manual);
        if(recent.length===slots)index=recent.at(-1).index;
        else for(let i=0;i<slots;i++)if(!recent.some(r=>r.index===i)){index=i;break}
      }else if(!expected || expected.raw!==storage.getItem(name(manual))){
        return false;
      }
      verify(storage);
      storage.setItem(name(index),entry);
      return true;
    }
    function pin(storage,s,now,expected){
      return write(storage,s,now,2,expected);
    }
    function automatic(storage,state,now){
      const next=progress(state);
      const step=stage!==next;
      if(!step&&now>=last&&now-last<span)return null;
      last=now;
      stage=next;
      // Checkpoints yield first under quota pressure. They can never
      // veto an autosave, and are not retried on every animation frame.
      try{return write(storage,state,now,step?1:0)}
      catch(err){
        if(err instanceof Conflict)throw err;
        return false;
      }
    }
    return {read,verify,prepare,put,replace,history,choose,automatic,pinInfo,pin};
  }
  return {create,claim,Conflict,manual,labels,span};
})();
if(typeof module!=="undefined")module.exports=FrostRecords;
