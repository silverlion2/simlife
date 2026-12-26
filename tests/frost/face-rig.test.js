"use strict";
// Test the geometry, animation and framing that are shipped in the game.
const { test }=require("node:test"), assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const canvasTexts=[];
const ctx=vm.createContext({
  AbortController,FrostFireside:require("../../js/frost/fireside"),
  document:{createElement:()=>({getContext:()=>({
    fillRect(){},strokeRect(){},fillText(ch){canvasTexts.push(ch);},
    createRadialGradient:()=>({addColorStop(){}})
  })})}
});
for(const name of [
  "vendor/three-180.min",...["daylight","art","contours","smith","townsfolk","visage","tributes","face-to-face"].map(n=>"js/frost/"+n)
]){
  const file=path.resolve(__dirname,"../..",name+".js");
  vm.runInContext(fs.readFileSync(file,"utf8"),ctx,{filename:file});
}
const [A,F]=vm.runInContext("[Art,FrostFaces]",ctx),T=A.T;
const point=(...args)=>new T.Vector3(...args);
function camera(i,actor){
  const b={i,actor,subject:point(i%2?1.23:-.843,.021,[7.89,4.01,-6.9,-7.8,.042,15.1][i]),
    camera:new T.PerspectiveCamera(39,1.6,.045,186),zoom:1,side:0,turn:0,
    pose:"ask",sentence:"再看一眼，天快亮了。",clock:.22,exhibit:-1};
  const v={gl:{shadowMap:{}},mood:1,light:{position:point()},w:960,h:600};
  F.setup(v,b);
  return [v,b];
}
test("the six neighbors blink and articulate the first syllable, rest on a comma, and keep the eyes above the subtitle",()=>{
  for(const detail of [false,true])for(let i=0;i<6;i++){
    const actor=A.neighbor(i,undefined,detail);
    const u=actor.userData;
    const [v,b]=camera(i,actor);
    const {eyes,mouth,chin}=u.expression;
    actor.position.copy(b.subject);
    const period=3.14+i*.203;
    const t=.127+period*2-i*.783;
    const speak=(phase,clock)=>{
      b.clock=phase/(5.633-.148*i);
      u.speak=F.expression(b,2);
      u.stride(clock,0,0);
    };
    speak(.5,t);
    assert(eyes.scale.y<.12);
    assert(mouth.scale.y>1.02&&chin.position.y<-.001);
    assert(u.speak.armLift>0);
    speak(4.5,t+.52);
    assert.equal(eyes.scale.y,1);
    assert.equal(mouth.scale.y,1);
    assert(Math.abs(chin.position.y)<1e-8);
    const surface=u.hitSurface.geom;
    assert(surface.attributes.position.array.every(Number.isFinite));
    assert(surface.attributes.normal.array.every(Number.isFinite));
    for(const [w,h] of [[960,600],[1024,768],[1440,900],[1920,1080],[3440,1440]])
      for(const zoom of [.82,1,1.41]){
        Object.assign(v,{w,h});b.zoom=zoom;
        F.setup(v,b);
        actor.rotation.y=b.heading;
        actor.updateMatrixWorld(true);
        for(const side of [-1,1]){
          const at=eyes.localToWorld(point(side*.046,.01,.117)).project(b.camera);
          assert(Math.abs(at.x)<.39&&at.y>.17&&at.y<.977&&at.z<1,
            JSON.stringify({i,w,h,zoom,x:at.x,y:at.y}));
        }
      }
    A.release(actor);
  }
});
test("both inscriptions of all six residents exist as geometry and additional trust changes the trim",()=>{
  let count=0;
  for(let i=0;i<6;i++)for(const choice of [1,2]){
    let old=0;
    for(let level=1;level<=3;level++){
      canvasTexts.length=0;
      const p=A.tributes.pendant(i,choice,level);
      const tag=ctx.FrostFireside.stories[i].tones[choice-1];
      assert.equal(canvasTexts.join(""),tag);
      const [v,b]=camera(i,{scale:{y:1}});
      b.exhibit=i;F.setup(v,b);
      p.rotation.y=b.turn;
      let total=0;
      p.traverse(node=>{
        if(!node.isMesh)return;
        const attr=node.geometry.attributes.position;
        assert(attr.array.every(Number.isFinite));
        total+=attr.count;
        if(node.material.map?.isCanvasTexture){
          count++;
          p.updateMatrixWorld(true);
          for(let j=0;j<attr.count;j++){
            const at=node.localToWorld(point().fromBufferAttribute(attr,j)).project(b.camera);
            assert(at.x<.4&&at.x>-.4&&at.y>-.428&&at.y<.1&&at.z<1,JSON.stringify(at));
          }
        }
      });
      assert(total>old);
      old=total;
      A.release(p);
    }
  }
  assert.equal(count,36);
});
