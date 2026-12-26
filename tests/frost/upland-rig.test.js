"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const W=require("../../js/frost/wayline"),R=require("../../js/frost/ridgeline");
const context=vm.createContext({AbortController,document:{createElement:()=>({
  getContext:()=>({fillRect(){},createRadialGradient:()=>({addColorStop(){}})})})}});
for(const name of ["vendor/three-180.min","js/frost/daylight","js/frost/art","js/frost/wayline","js/frost/ridgeline","js/frost/town","js/frost/land","js/frost/hillfort","js/frost/switchback","js/frost/leafbridge","js/frost/upland"]){
  const filename=path.resolve(__dirname,"../..",name+".js");
  vm.runInContext(fs.readFileSync(filename,"utf8"),context,{filename});
}
const Art=vm.runInContext("Art",context),T=Art.T;
const near=(a,b,eps=1e-5)=>assert(Math.abs(a-b)<eps,a+" ≠ "+b);

test("All 30 overland lanes and their walkable edges share the physical road, river and software camera frame",()=>{
  const keys=new Set();
  for(let zone=0;zone<=2;zone++){
    const map=W.make(zone),land=R.create(map);
    for(const route of map.roads){
      const S=R.frame({map,route,site:route.to});
      assert(!keys.has(S.signature));
      keys.add(S.signature);
      for(let d=0;d<=route.total;d+=.29){
        const p=W.sample(route,d);
        near(land.field(p.x,p.z).axis,0);
        for(const side of [-1,0,1]){
          const q=W.point(p,p.a+Math.PI/2,side*route.r);
          assert(Math.abs(q.x-S.x)<S.dx&&Math.abs(q.z-S.z)<S.dz);
          const f=land.surface(q.x,q.z);
          assert(f.edge<1e-5);
          if(f.cut>0){
            assert(Math.abs(q.x-map.bridge.x)<map.bridge.width/2);
            assert(Math.abs(q.z-map.bridge.z)<map.bridge.length/2);
            if(f.cut===1)assert(f.y< -6);
          }else near(f.y,-.026);
        }
      }
    }
    for(const site of map.stations){
      const sector=R.frame({map,site,route:null});
      assert(!keys.has(sector.signature));
      keys.add(sector.signature);
      for(let i=0;i<76;i++){
        const p=W.point(site,i*Math.PI/38,site.r);
        near(land.height(p.x,p.z),-.026);
        assert(Math.abs(p.x-sector.x)<sector.dx&&Math.abs(p.z-sector.z)<sector.dz);
      }
    }
  }
  assert.equal(keys.size,57);
});

test("Tiles share their heights, normals, atlas and rut masks on both axes even on a wet cliff",()=>{
  for(let zone=0;zone<=2;zone++){
    const map=W.make(zone),field=R.create(map),root=new T.Group(),material=new T.MeshBasicMaterial();
    const a=map.bridge.z;
    for(const x of [-45,0])for(const z of [a-19,a+4])
      Art.upland.strip(field,root,material,z,z+23,x,x+45,.559);
    const [ll,lh,rl,rh]=root.children.map(m=>m.geometry);
    const cols=Math.ceil(45/.559)+1,rows=Math.ceil(23/.559)+1;
    for(const key of ["position","normal","uv","grade"]){
      const n=ll.attributes[key].itemSize;
      function join(g1,g2,ia,ib){
        for(let i=0;i<n;i++)near(g1.attributes[key].array[ia*n+i],g2.attributes[key].array[ib*n+i],.00007);
      }
      for(let x=0;x<cols;x++){
        join(ll,lh,(rows-1)*cols+x,x);
        join(rl,rh,(rows-1)*cols+x,x);
      }
      for(let z=0;z<rows;z++){
        join(ll,rl,(z+1)*cols-1,z*cols);
        join(lh,rh,(z+1)*cols-1,z*cols);
      }
    }
  }
});

test("Each bridge keeps four driven chains attached to moving lugs until the two leaves touch",()=>{
  const m=new T.Matrix4(),axis=new T.Vector3(),q=new T.Vector3();
  for(let zone=0;zone<=2;zone++){
    const map=W.make(zone);
    const bridge=Art.leafbridge.build(map);
    const {pose,links,leaves,ends}=bridge.userData;
    let before=20;
    for(let sample=0;sample<=90;sample++){
      const t=sample/90;
      pose(t);
      const gap=leaves.map((leaf,i)=>new T.Vector3(0,0,i?-10:10).applyMatrix4(leaf.matrix));
      near(gap[0].y,gap[1].y);
      near(gap[0].z,-gap[1].z);
      assert(gap[0].y>=0&&gap[0].y<before);
      before=gap[0].y;
      if(sample===0)assert(before>9);
      if(sample===90)near(gap[1].distanceTo(gap[0]),0);
      let at=0;
      for(const end of ends){
        const pin=end.start.clone().applyMatrix4(end.leaf.matrix);
        const line=end.high.clone().sub(pin).normalize();
        near(end.length,pin.distanceTo(end.high));
        near(-end.i*end.wheel.rotation.x*.57,end.length);
        const n=Math.ceil(end.length/.185);
        for(let j=0;j<n;j++){
          links.getMatrixAt(at++,m);
          q.setFromMatrixPosition(m);
          axis.set(0,1,0).transformDirection(m);
          near(axis.dot(line),1);
          near(q.distanceTo(pin),j*.185);
          near(q.distanceTo(end.high),end.length-j*.185);
        }
      }
      assert.equal(at,links.count);
      assert(at<=links.instanceMatrix.count);
      const v=links.instanceMatrix.version;
      pose(t);
      assert.equal(links.instanceMatrix.version,v);
    }
  }
});

test("roadside contact agrees with the actual indexed triangles on either side of steep tile joins",()=>{
  let count=0;
  for(let zone=0;zone<3;zone++){
    const map=W.make(zone),field=R.create(map),root=new T.Group(),material=new T.MeshBasicMaterial();
    const {left,top,width,depth,step}=R.grid;
    for(const site of [map.stations[0],map.stations[6],map.stations[8],map.bridge]){
      const start=top+Math.floor((site.z-top)/depth)*depth;
      const x=left+width*Math.floor((site.x-left)/width);
      Art.upland.strip(field,root,material,start,start+depth,x,x+width,step);
    }
    const point=new T.Vector3(),tri=new T.Triangle();
    for(const {geometry:m} of root.children){
      const pos=m.getAttribute("position"),index=m.index.array;
      for(let k=0;k<index.length;k+=3*13){
        tri.a.fromBufferAttribute(pos,index[k]);tri.b.fromBufferAttribute(pos,index[k+1]);
        tri.c.fromBufferAttribute(pos,index[k+2]);
        for(const bary of [[.57,.32,.11],[.15,.76,.09],[.23,.06,.71]]){
          point.copy(tri.a).multiplyScalar(bary[0]).addScaledVector(tri.b,bary[1]).addScaledVector(tri.c,bary[2]);
          near(field.ground(point.x,point.z),point.y,.00035);count++;
        }
      }
      m.dispose();
    }
    material.dispose();
  }
  assert(count>18000);
});
test("every caravan outpost has a keyed-in foundation, clear stairs and a finite baked bell tower",()=>{
  let lots=0,homes=0;
  for(let zone=0;zone<3;zone++){
    const m=W.make(zone),field=R.create(m);
    const f=new Art.Form();
    for(const p of field.village){
      const blocks=[];
      const record={box:(mat,x,y,z,w,h,d)=>blocks.push({x,y,z,w,h,d})};
      const deck=Art.hillfort.stonework(record,field,zone,p),base=blocks[0];
      for(let i=0;i<=25;i++)for(let j=0;j<=25;j++){
        const x=base.x+base.w*(i/25-.5),z=base.z+base.d*(j/25-.5);
        const h=field.ground(x,z);
        assert(h>base.y-.5*base.h&&h<deck-.049,zone+" "+p.kind+" ground "+h+" / "+deck);
        assert(field.reserved(x,z,.08));
        assert(field.field(x,z).edge>.3);
      }
      Art.hillfort.stonework(f,field,zone,p);
      if(p.kind==="bell")Art.hillfort.belfry(f,p.x,deck,p.z,zone,9);
      if(p.kind==="home")homes++;
      lots++;
    }
    Art.hillfort.stairway(f,field,m.stations[8],zone,Art.switchback.torch);
    const root=f.bake();
    let faces=0;
    root.traverse(mesh=>{
      if(!mesh.isMesh)return;
      assert(mesh.geometry.attributes.position.array.every(Number.isFinite));
      faces+=mesh.geometry.index.count/3;
    });
    assert(faces>0&&faces<35000,"static terrace budget: "+faces);
    const bounds=new T.Box3().setFromObject(root);
    assert(bounds.max.y>17&&bounds.min.z<m.stations[8].z-25);
    const {offset,rise,run,count}=R.stair;
    const summit=m.stations[8];
    for(let i=1;i<count;i++){
      for(const dx of [-1.5,0,1.5]){
        const z=summit.z-summit.r-offset-run*(i+.5);
        const y=field.ground(summit.x+dx,z);
        const top=rise*(i+1);
        assert(y<top&&top-y<.5,"steps meet solid hillside");
      }
    }
  }
  assert.equal(lots,42);assert.equal(homes,26);
});

test("F2 orbit lifts over real embankments and never changes the hero or the route",()=>{
  let clear=0,raised=0;
  for(let zone=0;zone<3;zone++){
    const m=W.make(zone),copy=structuredClone(m),field=R.create(m);
    for(const p of m.stations)for(let j=0;j<12;j++){
      const a=j*Math.PI/6;
      const target={x:p.x+Math.sin(a)*(p.r-.31),z:p.z+Math.cos(a)*(p.r-.31)};
      for(const r of [3.6,6.8,9.34]){
        const eye={x:target.x+Math.sin(a)*r,y:2.4,z:target.z+Math.cos(a)*r};
        const original={...eye};
        R.clear(field.ground,eye,target.x,1.186,target.z);
        assert.equal(eye.x,original.x);assert.equal(eye.z,original.z);
        assert(eye.y>=original.y);
        if(eye.y>original.y)raised++;else clear++;
        // Check at an independent frequency, including just before cam.near.
        for(let i=0;i<=180;i++){
          const t=i/180,u=target.x+(eye.x-target.x)*t,v=target.z+(eye.z-target.z)*t;
          assert(1.186+(eye.y-1.186)*t>=field.ground(u,v)+.025);
        }
      }
    }
    assert.deepEqual(m,copy);
  }
  assert(raised>40&&clear>40);
});
