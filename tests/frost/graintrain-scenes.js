"use strict";
// Street camera test. All photos use a real paid shift on the quay and
// the public 3D view. No poses, inventories or traffic clocks are reset.
const fs=require("node:fs");
const path=require("node:path");
const assert=require("node:assert/strict");
const { yard,at }=require("./graintrain-rigs");
const fine=process.argv.includes("--fine");
const mode=process.argv.includes("--fish")?1:0;
async function inspect({context,open,check,dir}) {
  await context.route("**/js/frost/play.js",r=>r.fulfill({body:"",contentType:"text/javascript"}));
  const page=await open();
  const starts=await page.evaluate(async({save,at,fine})=>{
    localStorage.setItem("frost.quality",fine?"fine":"fast");
    await Art.ready();
    const $=name=>document.getElementById(name);
    const game=new Frost.World(save,()=>{},()=>.41);
    const v=new FrostView(game,$("world"),$("effects"));
    v.build=true;
    v.cameraStep(1);
    const P=FrostPromenade;
    P.start(v);
    P.quay(v,at);
    const w=v.stroll,q=w.quay;
    const root=q.life.children.find(o=>o.userData.supply);
    if(!root)throw Error("missing delivery");
    const {supply,haul}=root.userData;
    const modes=[
      ["larder",m=>m.load===1&&m.z>54.61&&m.z<55.63,-2.297,1.681,37],
      ["bend",m=>m.load===1&&m.x>.856&&m.x<1.17,-1.669,1.953,37],
      ["lane",m=>m.load===1&&m.x>8.47&&m.x<9.14,.555,2.28,39],
      ["inn",m=>m.load===1&&m.x>13.86&&m.x<14.89,1.443,2.051,38],
      ["unload",m=>m.transfer===-1&&m.load<.71&&m.load>.511,-.961,2.476,36],
      ["return",m=>m.load===0&&m.returning&&m.x>9.28&&m.x<11.16,-1.041,2.264,35],
    ];
    let t=v.t;
    window.trainPhoto=async(i,photo)=>{
      const [name,test,dx,dz,fov]=modes[i];
      let acquired=false;
      for(let frame=0;frame<2400;frame++){
        t+=1/24;
        q.life.userData.advance(1/24,t,w.camera,q.docks,w);
        if(!root.userData.transit.queued&&test(haul)) {
          acquired=true;
          break;
        }
      }
      if(!acquired) throw Error("route not reached "+name);
      const x=haul.x+.613*Math.sin(haul.yaw),z=haul.z+.613*Math.cos(haul.yaw);
      Object.assign(w,FrostFootways.nearest(w.grid,x+dx,z+dz));
      if (!FrostFootways.clear(w.grid,w.x,w.z)) throw Error("street obstruction");
      w.yaw=Math.atan2(w.x-x,w.z-z);
      w.pitch=Math.atan2(.594-1.355,Math.hypot(w.x-x,w.z-z));
      w.fov=fov;
      w.drag=null;
      w.frontage=null;
      w.pace=0;
      w.hidden=true;
      w.fresh=true;
      v.t=t;
      const stats=v.gl.info;
      const reset=stats.autoReset;
      stats.autoReset=false;
      stats.reset();
      P.draw(v,1/24);
      const {calls:draws,triangles}=stats.render;
      stats.autoReset=reset;
      if(!root.visible||!root.userData.team?.near) throw Error("hidden animal");
      if(v.gl.getContext().getError())throw Error("GL draw failed");
      const image=photo?await new Promise(async(resolve,reject)=>{
        try {
          const blob=await v.photograph();
          const reader=new FileReader();
          reader.onload=()=>resolve(reader.result);
          reader.onerror=()=>reject(reader.error);
          reader.readAsDataURL(blob);
        }catch(e){reject(e);}
      }):v.gl.domElement.toDataURL();
      return {
        image, x:haul.x,z:haul.z,phase:haul.load,t,
        focus:w.interest?.supply?.at===at,address:supply.at,kind:supply.kind,
        draws,triangles,
      };
    };
    return modes.map(m=>m[0]);
  },{save:yard(mode),at,fine});
  const frames=process.env.SHOTS?.split(",")??starts;
  let interest=0;
  for(const name of frames) {
    const i=starts.indexOf(name);
    const {image,...state}=await page.evaluate(([i,fine])=>window.trainPhoto(i,fine),[i,fine]);
    check();
    assert.equal(state.address,at);
    assert.equal(state.kind,mode?6:1);
    assert(state.draws>1&&state.triangles>1000,"missing 3D street pass");
    if(state.focus)interest++;
    const bytes=Buffer.from(image.split(",")[1],"base64");
    assert(bytes.length>142000);
    fs.writeFileSync(path.join(dir,name+".png"),bytes);
    console.log(name,JSON.stringify(state));
  }
  if(frames.length===starts.length) assert(interest>0,"the moving larder cannot be inspected");
}
if(require.main===module){
  const tag="graintrain-scenes"+(fine?"-fine":"")+(mode?"-fish":"");
  const width=fine?1536:960;
  require("./pc-fixture")(tag,inspect,{source:true,width,height:width*9/16}).catch(e=>{
    console.error(e);process.exitCode=1;
  });
}
module.exports={inspect};
