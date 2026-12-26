"use strict";
// Render play scenes at the actual follow camera's free orbit angles.
// For the boarding shots use a second depth pass without surf as a
// negative control. An image of the painted horizon alone is a failure.
const fs=require("node:fs"),path=require("node:path");
const desktop=require("./pc-fixture");
async function orbit({save,zone,quality,more}) {
  await Art.ready();
  let seed=929;
  const game=new Frost.World(Frost.load(JSON.stringify(save),save.time),()=>{},
    ()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const ship=zone===-2;
  if(!(ship?game.beginBoarding():game.enter(zone)))throw Error("no campaign access to "+zone);
  for(let t=0;t<64;t++)game.step(.025);
  const canvas=document.createElement("canvas");
  const view=new FrostView(game,canvas,document.createElement("canvas"));
  view.qualityMode(quality);
  FrostPursuit.start(view);
  view.draw(.025,true);
  const {gl,camera,scene}=view;
  const water=scene.getObjectByName("Living sea");
  const c=gl.getContext();
  const verify=()=>{
    if(c.getError()!==c.NO_ERROR||gl.getRenderTarget())throw Error("WebGL failed");
    for(const p of gl.info.programs)if(p.diagnostics?.runnable===false)throw Error("shader rejected");
  };
  const pixels=()=>{
    const bytes=new Uint8Array(canvas.width*canvas.height*4);
    c.readPixels(0,0,canvas.width,canvas.height,c.RGBA,c.UNSIGNED_BYTE,bytes);
    return bytes;
  };
  const stats=[],images={};
  const turns=ship ? [[0,-.221],[-1.45,-.194],[2.827,-.109],[1.127,-.303]]
    : [[0,-.224],[2.834,-.303],[-1.899,-.087],[1.331,-.305]];
  const saveState=JSON.stringify(game.s);
  scene.background=scene.fog.color;
  view.landscape.visible=true;
  view.chase.clipped?.restore();
  let visibleWater=0;
  for(const [i,[yaw,pitch]] of turns.entries()){
    if(!more&&i>1)break;
    Object.assign(view.chase,{free:true,yaw,pitch});
    view.cameraStep(.89);
    const before=gl.info.memory.textures;
    if(i===0)gl.shadowMap.needsUpdate=true;
    const render=()=>{
      Art.lighting.render(view,scene,camera);
      verify();
    };
    render();
    const key=(ship?"ship":zone)+"-"+quality+"-"+i;
    const frame={key,calls:gl.info.render.calls,alloc:gl.info.memory.textures-before};
    images[key]=canvas.toDataURL("image/png").slice(22);
    if(ship){
      if(!water)throw Error("missing surf");
      const full=pixels();
      water.visible=false;
      render();
      water.visible=true;
      const blank=pixels();
      let difference=0;
      for(let i=0;i<full.length;i+=4) {
        if(Math.abs(full[i]-blank[i])+Math.abs(full[i+1]-blank[i+1])+Math.abs(full[i+2]-blank[i+2])>12)difference++;
      }
      frame.surf=difference;
      visibleWater+=difference;
    }
    stats.push(frame);
  }
  if(ship&&visibleWater<canvas.width*canvas.height*.024)throw Error("No live surf "+visibleWater);
  if(JSON.stringify(game.s)!==saveState)throw Error("Camera mutated the campaign");
  if(zone===4 && more) {
    Object.assign(view.chase,{free:true,yaw:0,pitch:-.224});
    const {sky,clipped}=view.chase;
    const {coverage}=sky.userData.air;
    // Advance the keeper's real skill sequence, preserving the hero's
    // ground position. Use the player renderer including its fast path.
    for(let n=0;n<840&&coverage.value<.998&&!game.result;n++){
      game.step(.025);
      view.t=game.time;
      view.cameraStep(.025);
    }
    if(coverage.value<.998)throw Error("missing eclipse at "+game.time);
    Object.assign(view.chase,{free:true,yaw:0,pitch:-.224});
    view.cameraStep(.89);
    view.draw(.025);
    verify();
    images["eclipse-"+quality]=canvas.toDataURL("image/png").slice(22);
    const sun=sky.userData.sun.clone().multiplyScalar(130).project(camera);
    if(Math.abs(sun.x)>.89||Math.abs(sun.y)>.88||images["4-"+quality+"-3"]===images["eclipse-"+quality])throw Error("eclipse not in frame");
    stats.push({peak:coverage.value});
    if(view.quality==="fast"){
      let passes=0;
      const sphere=sky.children.find(o=>o.material?.uniforms?.coverage&&!o.frustumCulled);
      const prev=sphere.onBeforeRender;
      sphere.onBeforeRender=()=>{passes++;};
      gl.shadowMap.needsUpdate=false;
      clipped.restore();
      clipped.render(camera);
      clipped.render(camera);
      if(passes!==1)throw Error("idle backdrop repainted "+passes);
      coverage.value-=.16;
      clipped.render(camera);
      if(passes!==2)throw Error("stationary camera froze umbra");
      sphere.onBeforeRender=prev;
      verify();
      stats.push({passes});
    }
  }
  Art.lighting.release(view);
  FrostPursuit.stop(view);
  Art.release(scene);
  gl.dispose();
  view.studio?.dispose();
  return {images,stats};
}
async function main() {
  if(!process.argv.includes("--source"))process.argv.push("--source");
  const more=process.argv.includes("--full");
  const n=process.argv.indexOf("--zone");
  const zones=n>=0?[Number(process.argv[n+1])]:[-2,1,2,4];
  const save=require("./seafarer").career({keys:true,step:16}).g.s;
  await desktop("skyline",async({open,context,dir,check})=>{
    await context.route("**/play.js",r=>r.fulfill({status:200,contentType:"text/javascript",body:""}));
    const p=await open();
    p.on("console",msg=>{if(msg.type()==="error"||/VALIDATE_STATUS|常规光照/.test(msg.text()))console.log(msg.text().slice(0,1400))});
    for(const zone of zones){
      for(const quality of more?[2,0]:[2]){
        const {stats,images}=await p.evaluate(orbit,{save,zone,quality,more});
        for(const [name,data] of Object.entries(images))fs.writeFileSync(path.join(dir,name+".png"),Buffer.from(data,"base64"));
        check();console.log(stats);
      }
    }
  },{width:1088,height:612,timeout:250000});
}
if(require.main===module)main().catch(e=>{console.error(e.stack);process.exitCode=1;});
