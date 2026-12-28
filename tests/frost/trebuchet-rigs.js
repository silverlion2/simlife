"use strict";
// The moving geometry must launch from the same point as the simulation,
// even through rotated building placement and a change of city quality.
async function inspect({ context, open, check }) {
  await context.route("**/js/frost/play.js", route => route.fulfill({ body: "", contentType: "text/javascript" }));
  const page = await open();
  const metrics = await page.evaluate(async () => {
    await Art.ready();
    const T = THREE, A = Art.trebuchet, C = FrostCounterweight, P = Art.parcels;
    const ensure = (yes, why) => { if (!yes) throw Error(why); };
    const d = { view: { h: 720, w: 1280, feedback: 1, software: true }, pose: { h: 12 },
      camera: new T.OrthographicCamera(-9, 9, 6, -6, 0.1, 274), docks: new T.Group(), life: new T.Group() };
    const engines = d.docks.userData.trebuchets = new Map();
    const stats = { poses: 0, releases: 0, offset: 0, height: 0, extent: 0, base: 100, frames: 0, batches: 0 };
    const site = { at: 113, x: 5.83, z: 51.764, hp: 93, l: 1, yaw: 0, action: null };
    const r = { by: new Map([[site.at, site]]), guns: [site], shots: [], zones: [], salvos: [], time: 0, foes: [] };
    const center = new T.Vector3(site.x, P.worldY + C.platform, site.z);
    const point = new T.Vector3();
    const look = new T.Vector3();
    const stamp = new T.Matrix4();
    const materials = new Set();
    let engine, rig;
    function draw() {
      A.step(d,r,1/60);
      d.docks.updateMatrixWorld(true);
      stats.poses++;
    }
    function ropes() {
      const cords=rig.table.getObjectByName("双股投索与牵索");
      const keeper=rig.table.getObjectByName("脱钩环");
      const line=i=>{
        cords.getMatrixAt(i,stamp);
        return [-0.5,0.5].map(y=>new T.Vector3(0,y,0).applyMatrix4(stamp));
      };
      const left=line(0), right=line(1), free=line(4);
      const pin=rig.arm.localToWorld(new T.Vector3(-0.202,0,-C.beam));
      ensure(left[0].clone().applyMatrix4(rig.table.matrixWorld).distanceTo(pin)<1e-6,"fixed pin drift");
      ensure(right[0].distanceTo(free[1])<1e-6,"broken loose cord");
      ensure(keeper.position.distanceTo(free[0])<1e-6,"missing ring");
      const length=a=>a[0].distanceTo(a[1]);
      ensure(Math.abs(length(left)-C.rope)<1e-6,"fixed sling stretch");
      ensure(Math.abs(length(right)+length(free)-C.rope)<1e-6,"release sling stretch");
      for(const [i,cord] of [left,right].entries()){
        const eye=rig.cup.localToWorld(new T.Vector3(i?0.202:-0.202,0,0));
        ensure(cord[1].applyMatrix4(rig.table.matrixWorld).distanceTo(eye)<1e-6,"eye drift");
      }
    }
    function bounds() {
      engine.traverseVisible(o => {
        if (!o.isMesh) return;
        for (let n=0;n<(o.isInstancedMesh?o.count:1);n++) {
          if (o.isInstancedMesh) o.getMatrixAt(n, stamp);
          const p=o.geometry.attributes.position;
          for (let i=0;i<p.count;i++) {
            point.fromBufferAttribute(p,i);
            if (o.isInstancedMesh) point.applyMatrix4(stamp);
            point.applyMatrix4(o.matrixWorld).sub(center);
            const radius = Math.hypot(point.x,point.z);
            ensure(Number.isFinite(radius+point.y), "invalid moving vertex");
            if (radius>2.45) ensure(point.y>=0.17, "overlap with roof");
            stats.extent = Math.max(stats.extent, radius);
            stats.height = Math.max(stats.height, point.y);
            stats.base = Math.min(stats.base, point.y);
          }
        }
      });
    }
    function finite() {
      const art = d.trebuchet.salvo;
      if (!art) return;
      for (const o of art.batches) {
        ensure(o.count<=o.instanceMatrix.count,"instanced overflow");
        for (const a of [o.geometry.attributes.ink,o.instanceMatrix,o.instanceColor]) if (a)
          for (let i=0;i<o.count*a.itemSize;i++) ensure(Number.isFinite(a.array[i]), "invalid effect");
      }
      stats.frames++;
      stats.batches=Math.max(stats.batches,art.batches.filter(b=>b.visible).length);
    }
    for (const fast of [true,false]) for (const level of [1,2,3]) {
      Art.configure(fast);
      d.view.software = fast;
      site.l = level;
      engine = A.build(level,fast);
      engine.traverse(o => {
        if (!o.isMesh) return;
        ensure(!materials.has(o.material), "shared preview finish");
        materials.add(o.material);
      });
      d.docks.add(engine);
      engines.set(site.at,engine);
      engine.position.copy(center);
      rig=engine.userData.artillery;
      for (let turn=0;turn<4;turn++) for (let kind=0;kind<3;kind++) {
        engine.rotation.y=engine.userData.yaw=site.yaw=turn*Math.PI/2;
        const yaw=turn*1.5-2.712+kind*.946, range=8+(9*turn+kind*2.17)%(25+level*4);
        const target={x:site.x+range*Math.sin(yaw),z:site.z+range*Math.cos(yaw),y:.135};
        const line=C.aim(site,target,kind);
        const action=site.action={...line,at:site.at,t:0,wind:C.wind,span:C.span,from:site.yaw};
        for (const t of [0,.924,1.322,C.wind-.102,C.wind-.0001,C.wind,C.wind+.19,C.wind+.811,C.span]) {
          action.t=t;
          draw();
          ropes();
          if (kind===2 && turn===1) bounds();
          if (t===C.wind) {
            rig.cup.getWorldPosition(point);
            point.y-=P.worldY;
            stats.offset=Math.max(stats.offset,point.distanceTo(line));
            stats.releases++;
            ensure(rig.loads.every(o=>!o.visible),"duplicate ammunition");
          }
          if (t===C.wind-.0001) {
            const ammo=rig.loads[kind];
            ensure(ammo.visible,"empty pouch before release");
            ensure(ammo.getWorldPosition(point).distanceTo(rig.cup.getWorldPosition(look))<1e-7,
              "payload left before the ring");
          }
        }
        site.action = null;
        site.yaw = line.yaw;
        draw();
        A.drop(d);
        ensure(engine.visible && !rig.table.rotation.y && !d.trebuchet, "city rotation not restored");
      }
      if (level===3) {
        const targets=[{x:8,y:.135,z:70},{x:-16,y:.135,z:38},{x:5,y:.135,z:34}];
        r.salvos=targets.map((p,kind)=> {
          const a=C.aim(site,p,kind);
          return {...a,id:kind+3,at:site.at,until:a.flight,t:0};
        });
        for(let i=0;i<80;i++){
          for(const q of r.salvos) q.t=q.flight*i/80;
          r.time=i/30;
          if (i===30) {site.hp=0; r.guns=[];}
          draw();
          if (i>=30) ensure(!engine.visible,"destroyed engine remains");
          const art=d.trebuchet.salvo;
          for(const s of r.salvos) {
            const o=art.pool[s.kind][0];
            ensure(o.visible && o.position.distanceTo(C.at(s))<1e-7,"interrupted projectile");
          }
          finite();
        }
        r.zones=targets.map((p,kind)=>({ ...p, kind, t:0, radius:[3.85,4.4,5.15][kind],
          span:[1.35,5,4][kind],id:kind+7 }));
        r.foes=[{ ...targets[2], kind:2, yaw:.867, hp:140, snared:true }];
        r.salvos=[];
        for(let i=0;i<150;i++){
          for(const z of r.zones) z.t=i/30;
          r.zones=r.zones.filter(z=>z.t<z.span);
          r.time=i/30+4;
          d.view.feedback=Number(i<120);
          draw();
          finite();
        }
        d.view.feedback=1;
        r.zones=[];
        r.foes=[];
        r.guns=[site];
        site.hp=93;
        A.drop(d);
        ensure(engine.visible && !d.life.children.length,"effects leak on exit");
      }
      Art.release(engine);
      engines.clear();
    }
    ensure(stats.height<5.2 && stats.extent<3.17 && stats.base>=-0.0001 && stats.offset<1e-6,
      JSON.stringify(stats));
    return stats;
  });
  console.log("Counterweight rig",metrics);
  check();
}
if (require.main === module)
  require("./pc-fixture")("trebuchet-rigs",inspect,{rig:true}).catch(e=>{
    console.error(e);
    process.exitCode=1;
  });
module.exports={inspect};
