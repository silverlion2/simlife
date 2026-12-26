"use strict";
const assert=require("node:assert/strict");
const {test}=require("node:test");
const F=require("../../js/frost/model");
const R=require("../../js/frost/records");
const Vault=require("../../js/frost/vault");
const key="test.campaign";
const vault=Vault(F,key,false);
function scenario(){
  let out=false;
  const data=new Map();
  const store={
    getItem:k=>data.get(k)??null,
    setItem:(k,v)=>{
      if(out&&k.includes(".checkpoint."))throw Error("quota");
      data.set(k,v);
    },
    removeItem:k=>data.delete(k),
  };
  const file=R.create(key,vault);
  const state=F.initial(0);
  file.read(store);
  file.prepare(state,0);
  return {store,data,file,state,limit:()=>out=true};
}
test("a second owner never rolls back an existing save, including through replacement",()=>{
  const {store,data,file,state}=scenario();
  const other=R.create(key,vault);
  assert.equal(other.read(store),null);
  assert(file.put(store,state));
  assert(!file.put(store,state));
  const before=new Map(data);
  assert.throws(()=>other.put(store,state),R.Conflict);
  assert.throws(()=>other.replace(store,F.initial(88),state,88),R.Conflict);
  assert.throws(()=>other.pin(store,state,100,other.pinInfo(store)),R.Conflict);
  assert.throws(()=>other.automatic(store,state,R.span),R.Conflict);
  assert.deepEqual(data,before);
  data.delete(key);
  assert.throws(()=>file.put(store,state),R.Conflict);
  assert(!data.has(key));
});
test("saving to an unavailable area is different from starting a new harbor",()=>{
  const records=R.create(key,vault);
  const {store}=scenario();
  assert.throws(()=>records.read({getItem:()=>{throw Error("denied")}}));
  assert.throws(()=>records.put(store,F.initial(1)),/尚未读取/);
  assert.equal(store.getItem(key),null);
});
test("automatic backups rotate three independently readable entries; a pinned copy never rotates",()=>{
  const {store,file,state}=scenario();
  file.put(store,state);
  assert.equal(file.history(store,0).length,0);
  assert.equal(file.automatic(store,state,R.span-1),null);
  assert(file.pin(store,state,1,file.pinInfo(store)));
  const origin=file.history(store,1)[0];
  for(let n=1;n<=8;n++){
    state.time=n*R.span;
    state.stock[1]+=n;
    file.put(store,state);
    assert(file.automatic(store,state,state.time));
    assert.equal(file.automatic(store,state,state.time+1),null);
  }
  const rows=file.history(store,state.time);
  assert.deepEqual(rows.map(r=>r.at),[1,8*R.span,7*R.span,6*R.span]);
  assert.deepEqual(file.choose(store,origin,state.time),F.initial(0));
  assert.equal(rows[1].label,"定时备份");
  assert.deepEqual(rows[1].data,state);
  const pin=file.pinInfo(store);
  assert(file.pin(store,state,state.time,pin));
  assert(!file.pin(store,F.initial(2),state.time+1,pin));
  assert.equal(file.choose(store,origin,state.time),null);
  assert.deepEqual(file.history(store,state.time)[0].data,state);
});
test("checkpoint previews never accrue idle rewards, restoring credits the chosen campaign once",()=>{
  const {store,file,state}=scenario();
  file.put(store,state);
  const g=new F.World(state);
  assert(g.forge(0));
  assert(g.claim());
  file.put(store,g.s);
  assert(file.automatic(store,g.s,2));
  const now=10*60*60*1000,limit=8*60*60*1000;
  const snapshot=file.history(store,now)[0];
  assert.equal(snapshot.label,"旅程进展");
  const preview=file.choose(store,snapshot,now);
  assert.deepEqual(preview,g.s);
  const expected=F.load(JSON.stringify(g.s),limit);
  const idle=new F.World(expected).advance(limit,true);
  const before=F.initial(now);
  file.replace(store,before,g.s,now);
  const {data}=file.replace(store,preview,before,now);
  assert.equal(data.time,now);
  assert.equal(data.laps,expected.laps);
  assert.equal(data.laps-preview.laps,idle);
  assert(idle>0);
  assert.deepEqual(file.history(store,now)[0].data,preview);
  assert.deepEqual(vault.prior(store,now),before);
  assert(!file.put(store,data));
});
test("an invalid history slot is skipped and reused without touching the other copies",()=>{
  const {store,file,state}=scenario();
  for(let i=1;i<=3;i++)assert(file.automatic(store,state,i*R.span));
  const stale=file.history(store,3*R.span)[0];
  const loc=key+".checkpoint."+stale.index;
  for(const bad of ["{","null","x".repeat(300000),JSON.stringify({v:1,at:3,kind:0,file:"{bad"})]){
    store.setItem(loc,bad);
    assert.equal(file.history(store,4*R.span).length,2);
    assert.equal(file.choose(store,stale,4*R.span),null);
  }
  assert(file.automatic(store,state,4*R.span));
  assert.deepEqual(file.history(store,4*R.span).map(r=>r.at),[4,2,1].map(n=>n*R.span));
});
test("a broken primary is preserved separately; recovery can use an independent manual copy",()=>{
  const {store,file,state}=scenario();
  file.put(store,state);
  assert(file.pin(store,state,100,file.pinInfo(store)));
  store.setItem(key,"truncated");
  const rescued=R.create(key,vault);
  assert.equal(rescued.read(store),"truncated");
  const entry=rescued.history(store,100)[0];
  assert(entry);
  const chosen=rescued.replace(store,entry.data,F.initial(100),100,true);
  assert.deepEqual(F.load(store.getItem(key),100),chosen.data);
  assert.equal(store.getItem(key+".unreadable"),"truncated");
  assert.equal(store.getItem(key+".before-restore"),null);
  assert.deepEqual(rescued.history(store,100)[0].data,state);
});
test("malformed and incompatible checkpoints do not become valid through a preview",()=>{
  const {store,file,state}=scenario();
  const other=Vault(F,"different",true);
  for(const [kind,fileText] of [[0,other.pack(state)],[2,vault.pack(state)],[1,vault.pack({...state,level:-1})]]){
    store.setItem(key+".checkpoint.1",JSON.stringify({v:1,at:1,kind,file:fileText}));
    assert.deepEqual(file.history(store,1),[]);
  }
  assert(!file.choose(store,{index:99,raw:"x"},1));
});
test("checkpoint quota exhaustion leaves the latest autosave and previous copy intact",()=>{
  const {store,file,state,limit}=scenario();
  const info=file.pinInfo(store);
  assert(file.pin(store,state,12,info));
  limit();
  state.stock[4]+=90;
  assert(file.put(store,state));
  assert.equal(file.automatic(store,state,R.span+5),false);
  assert.throws(()=>file.pin(store,state,R.span+8,file.pinInfo(store)),/quota/);
  assert.deepEqual(F.load(store.getItem(key),state.time),state);
  assert.deepEqual(file.history(store,R.span+10)[0].data,F.initial(0));
});
test("release the browser lock explicitly and fall back to raw comparison on rejected contexts",async()=>{
  const active=new Set();
  const locks={
    async request(k,opts,next){
      assert(opts.ifAvailable);
      if(active.has(k))return next(null);
      active.add(k);
      try{await next({name:k})}finally{active.delete(k)}
    }
  };
  const first=await R.claim(locks,key);
  assert(first.allowed&&!(await R.claim(locks,key)).allowed);
  const demo=await R.claim(locks,key+".showcase");
  assert(demo.allowed);
  first.release();
  await Promise.resolve();
  const second=await R.claim(locks,key);
  assert(second.allowed);
  second.release();demo.release();
  assert((await R.claim(null,key)).allowed);
  assert((await R.claim({request(){throw Error("security")}},key)).allowed);
  assert((await R.claim({request:async()=>{throw Error("opaque")}},key)).allowed);
});

test("the pier never replaces another writer or a rollback copy with a blank profile",()=>{
  const {file,data,state,store}=scenario();
  const previous=key+".before-restore";
  const older=vault.pack({...state,callSign:"先行者"});
  data.set(previous,older);
  const progress={...state,callSign:"小渡"};
  const real=vault.pack(progress);
  for(let i=0;i<12;i++){
    const copy=vault.read(real,60_000);
    const world=new F.World(copy);
    assert.equal(world.s.time,state.time);
    assert.equal(vault.pack(copy),real);
    assert.equal(data.size,1);
  }
  const set=store.setItem;
  store.setItem=()=>{throw Error("quota")};
  assert.throws(()=>file.replace(store,progress,null,60_000),/quota/);
  assert.equal(data.size,1);
  assert.equal(data.get(previous),older);
  store.setItem=set;
  data.set(key,JSON.stringify(state));
  assert.throws(()=>file.replace(store,progress,null,60_000),R.Conflict);
  assert.throws(()=>vault.replace(store,progress,null,60_000));
  assert.equal(data.get(key),JSON.stringify(state));
  data.delete(key);
  const received=file.replace(store,progress,null,60_000);
  assert.equal(received.data.callSign,"小渡");
  assert.deepEqual(received.data,JSON.parse(data.get(key)));
  assert.equal(data.get(previous),older);
  assert.throws(()=>file.replace(store,progress,null,60_000),R.Conflict);
  assert.equal(file.put(store,received.data),false);
});

test("first lamp rewards and a complete three-light duel keep a restorable copy, farming does not rotate it",()=>{
  const P=require("./looking-glass"),{store,file}=scenario();
  const record=P.stage(3,1);
  const g=P.run(record);
  file.put(store,g.s);
  let tick=g.s.time;
  file.prepare(g.s,tick);
  assert(file.pin(store,g.s,tick,file.pinInfo(store)));
  const saved=structuredClone(g.s);
  const step=(plan,expected)=>{
     assert(g.enterPrism(1));
     const score=P.duel(g,plan);
     assert(score.won);
     g.home();
     assert(file.put(store,g.s));
     const now=g.s.time;
     assert(now>tick&&now-tick<R.span);
     assert.equal(file.automatic(store,g.s,now),expected);
     tick=now;
  };
  step("stand",true);
  assert(!g.s.prism.perfect[0]);
  step("master",true);
  assert(g.s.prism.perfect[0]);
  const full=structuredClone(g.s);
  step("master",null);
  const [pin,all,one]=file.history(store,tick);
  assert.deepEqual(file.choose(store,pin,tick),saved);
  assert.deepEqual(file.choose(store,all,tick),full);
  assert.equal(all.label,"旅程进展");
  assert(!one.data.prism.perfect[0]);
  assert.equal(one.data.prism.wins[0],1);
});
test("new road lights, chart rank and nightwatch rank have independent checkpoint triggers",()=>{
  // Check only the decision to schedule a write. The fixture above
  // exercises the real pack, read, choose and restore validation.
  for(const [field,row,win] of [["pilot",6,1],["vigil",1,1],["kindling",2,2]]){
     const {store,state}=scenario();
     const file=R.create(key,{pack:JSON.stringify,read:JSON.parse.bind(null)});
     file.read(store);file.prepare(state,0);
     if(field==="kindling")state.kindling.best[row]=win;
     else state[field].wins[row][win]=1;
     file.put(store,state);
     assert.equal(file.automatic(store,state,1),true);
     if(field==="kindling")state.kindling.follow=false;
     else state[field].wins[row][win]++;
     assert.equal(file.automatic(store,state,2),null);
  }
});
