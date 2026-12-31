"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const C=require("../../js/frost/clockwork");
const M=require("../../js/frost/dial-motion");
const ready=()=>({range:{done:Array(35).fill(1)}});
const almost=(a,b)=>assert(Math.abs(a-b)<1e-8,a+" and "+b);
function seek(d,t,hz){
 const n=Math.round(t*hz);
 for(let j=0;j<n;j++)M.tick(d,t/n);
}
function solve(s,d){
 while(!d.tray.solved){
   M.preview(d);assert(d.hint);
   assert(M.step(s,d,d.hint.key));
   assert.equal(d.hint,null);
   if(!d.tray.solved)seek(d,.2,60);
 }
}
test("setting has the same shaft positions at 24/30/60/120Hz and after a long frame",()=>{
 for(let i=0;i<6;i++)for(const hz of [24,30,60,120,1]){
   const s=ready(),d=M.open(s,i);
   solve(s,d);
   const c=d.signal;
   assert.equal(c.repair,1);
   assert.equal(c.stroke,i+2);
   assert.equal(d.flash,"first");
   seek(d,.51,hz);
   assert(!c.active);
   assert.deepEqual(d.shown.map(C.mark),d.tray.hands.map(C.mark));
   seek(d,.83,hz);
   assert(c.active);
   almost(c.time,.11);
   assert.equal(d.shown,null);
   M.pause(d);seek(d,1.52,hz);
   almost(c.time,.11);
   M.pause(d);
   c.rate=3;
   seek(d,2.122,hz);
   almost(c.time,.11+2.122*3);
   const prev=structuredClone(s);
   M.again(s,d);
   assert(!d.tray.solved&&C.running(s,i));
   solve(s,d);assert.equal(c.repair,2);
   assert.equal(d.flash,"again");
   assert.deepEqual(s,prev);
 }
});
test("a quick reversal crosses twelve in the chosen direction and resumes without a snap",()=>{
 const s=ready(),d=M.open(s,0);
 for(let k=1;k<=9;k++)assert(M.step(s,d,1));
 seek(d,.5,60);
 assert.deepEqual(d.shown,[11,10]);
 M.step(s,d,1);M.tick(d,.085);
 assert(d.shown[0]>11&&d.shown[0]<12);
 M.step(s,d,1);M.tick(d,.04);
 const half=d.shown[0];
 assert(half>11&&half<13);
 M.step(s,d,0);almost(d.shown[0],half);
 M.step(s,d,0);almost(d.shown[0],half);
 seek(d,.5,30);
 assert.deepEqual(d.shown,[11,10]);
 solve(s,d);
 seek(d,.83,30);
 const freeze=d.shown.slice();
 M.pause(d);seek(d,20,30);
 assert.deepEqual(d.shown,freeze);
 M.pause(d);seek(d,.57,30);
 almost(d.signal.time,.17);
});
test("reduced motion keeps gears off until requested, bookmarks all six work trays separately",()=>{
 const s=ready(),d=M.open(s,null,false);
 for(let i=0;i<6;i++){
    M.set(s,d,i);
    assert(M.step(s,d,-1));
    assert.deepEqual(d.shown.map(C.mark),d.tray.hands.map(C.mark));
    assert(!d.manual);
 }
 for(let i=5;i>=0;i--){
    M.set(s,d,i);
    assert(M.step(s,d,0));
    assert.deepEqual(d.tray.hands,C.models[i].start);
    solve(s,d);
    seek(d,2,30);
    assert.equal(d.signal.time,0);
    assert(!d.signal.active);
    assert.deepEqual(d.shown.map(C.mark),d.tray.hands.map(C.mark));
    M.pause(d);
    seek(d,.65,30);
    assert(d.signal.active);
    almost(d.signal.time,.1);
 }
 assert.equal(s.range.clocks,63);
});
test("unread and invalid designs cannot be wound from the preview",()=>{
 const s=ready();
 s.range.done[24]=0;
 const d=M.open(s,4);
 assert(!d.known);
 for(const key of [0,1,-1,2,-2])assert(!M.step(s,d,key));
 assert(!d.tray.solved);
 M.set(s,d,6);
 assert.equal(d.key,4);
 M.again(s,d);
 assert(!s.range.clocks);
});