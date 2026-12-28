"use strict";
// Inspect the live articulated antagonist, using its own attack clock,
// directional materials and cloth, from close, overhead and street views.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const desktop = require("./pc-fixture");
const views = {
  street: [0,"march",0,0, -4.49, 3.314, 6.214],
  crown: [2,"wind",0.927,0, 4.813, 6.12, 6.983],
  strike: [1,"strike",0.58,0, -5.69, 2.477, 4.891],
  broadside: [2,"strike",0.58,0, -7.711, 1.552, 0.002],
  front: [2,"wind",0.89,0, -0.029, 1.875, 7.78],
  brace: [2,"wind",0.89,0, -7.711, 1.552, 0.002],
  caught: [1,"open",0.41,0, -4.21, 6.18, 5.69],
  splinter: [1,"down",0.407,0.407, -4.49, 3.731, 6.214],
  wreck: [1,"down",0.84,0.84, -4.49, 3.812, 6.214],
  rear: [2,"march",0,0, 5.649, 3.214, -5.62],
  torn: [1,"march",0,0,-4.38,5.093,-5.124,53],
  skinned: [1,"march",0,0,3.914,4.267,-6.483,22],
  drum: [2,"open",.43,0,.819,2.961,-7.008,73],
};
async function inspect({ context, open, check, root }) {
  await context.route("**/play.js", r => r.fulfill({body:"",contentType:"text/javascript"}));
  const page = await open();
  const dir = path.join(root, "artifacts/forge/blades/ram-plate");
  fs.mkdirSync(dir,{recursive:true});
  const picks = process.env.SHOTS?.split(",") ?? Object.keys(views);
  const fine = process.argv.includes("--fine");
  await page.evaluate(async fine => {
    await Art.ready();
    const T = THREE;
    Art.configure(false);
    Art.detail = "fine";
    const gl = new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    const width = fine ? 1792 : 816;
    gl.setSize(width,width*0.75,false);
    gl.setClearColor(0x252831,1);
    window.frameRam = ([k,phase,v,fall,x,y,z,hp=100]) => {
      const actor = Art.contours.actor(() => Art.siegeRam.create(k,true));
      const e = {x:0,z:0,walk:0.341,angle:0,fall,flash:0,hp,max:100,
        plunderState:{phase,age:v,duration:1,action:"smash",clock:0.924}};
      actor.userData.pose(e,0.924);
      const scene = new T.Scene();
      const key = new T.DirectionalLight(0xffdfa9,2.498);
      key.position.set(-4.215,5.671,1.019);
      const rim = new T.DirectionalLight(0xa7d4ff,3.83);
      rim.position.set(2.124,4.711,-4.243);
      const face = new T.DirectionalLight(0xffdbc2,1.792);
      face.position.set(2.613,1.62,5.358);
      const sky = new T.HemisphereLight(0xdaecfa,0x816052,1.41);
      const floor = new T.Mesh(new T.PlaneGeometry(105,105),new T.MeshStandardMaterial({color:0x32313a}));
      floor.rotation.x = -Math.PI/2;
      const shadow = Art.shadow(2.7,4.2,0.863);
      scene.add(actor,key,rim,face,sky,floor,shadow);
      const camera = new T.PerspectiveCamera(fall?30.1:Math.abs(x)<1?22.8:25.6,4/3,.05,50);
      const target = new T.Vector3(0,fall ? .961 : 1.182,.137);
      camera.position.set(x,y,z);
      camera.lookAt(target);
      scene.updateMatrixWorld(true);
      const point = new T.Vector3(), pose=actor.userData.hitSurface.geom.attributes.position;
      let margin = 1;
      for(let adjust=0;adjust<8;adjust++){
        camera.updateMatrixWorld(true);
        margin=0;
        for(let i=0;i<pose.count;i++){
          point.fromBufferAttribute(pose,i).project(camera);
          margin=Math.max(margin,Math.abs(point.x),Math.abs(point.y));
        }
        if(margin<.929)break;
        camera.position.lerp(target,-.054);
      }
      if(margin>=.93)throw Error("wheel outside the inspection plate");
      const restore = Art.studioSurface(scene);
      try {
        gl.render(scene,camera);
        if(gl.getContext().getError())throw Error("GL fault");
        const {calls,triangles} = gl.info.render;
        return { image:gl.domElement.toDataURL(), calls, triangles };
      } finally {
        restore();
        Art.release(scene);
      }
    };
    window.releaseRam = () => gl.dispose();
  },fine);
  for (const name of picks) {
    assert(views[name]);
    const {image,calls,triangles} = await page.evaluate(row => window.frameRam(row),views[name]);
    check();
    assert(calls<=4 && triangles>5000);
    fs.writeFileSync(path.join(dir,name+".png"),Buffer.from(image.split(",")[1],"base64"));
    console.log(name,{calls,triangles});
  }
  await page.evaluate(()=>window.releaseRam());
}
if(require.main===module)
  desktop("siege-ram-scenes",inspect,{source:true}).catch(e=>{console.error(e);process.exitCode=1;});
module.exports = inspect;
