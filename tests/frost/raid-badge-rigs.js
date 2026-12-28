"use strict";
// Physical decorations, tested against the live articulated draw.
// node tests/frost/raid-badge-rigs.js --source
const desktop=require("./pc-fixture");
async function examine(){
  await Art.ready();
  const A=Art.raidBadge,T=THREE,F=FrostArsenal, s=Frost.initial(0);
  const before=JSON.stringify(s), rows=[];
  const check=(ok,why)=>{if(!ok)throw Error(why);};
  check(!A.worn(s)&&!A.worn(null),"unexpected starting decoration");
  const raid={wins:[1,0,0],insignia:2}, probe={civic:{raid}};
  check(!A.worn(probe),"unearned");
  for(const n of [-1,0,4,"1",1.5]) {
    raid.insignia=n;
    check(!A.worn(probe)&&!A.model(n).children.length&&!A.pin(null,n),"invalid code");
  }
  function pins(actor){
    const result=[];
    actor.traverse(o=>{if(o.userData.raidBadge)result.push(o);});
    return result;
  }
  const e={x:0,z:0,angle:0,walk:0,swing:0,hp:1,max:1,stun:0,flash:0,dash:0};
  const bare=Art.warrior(-1,-1,s.equip,false);
  check(!pins(bare).length,"unsaved medal");
  Art.release(bare);
  for(const wins of [-1,.5,Infinity,"1",null,0]){
    raid.wins[0]=wins;raid.insignia=1;
    check(!A.worn(probe),"malformed record");
  }
  const scratch=new T.Vector3(), target=scratch.clone();
  for(let code=1;code<=3;code++){
    raid.wins[code-1]=1;
    raid.insignia=code;
    check(A.worn(probe)===code,"valid earned badge");
    const model=A.model(code), draw=model.userData.hitSurface;
    const box=new T.Box3().setFromObject(model,true);
    const size=box.getSize(scratch).toArray();
    check(box.getCenter(scratch).length()<.00001,"off-centre display");
    check(Math.abs(Math.max(...size)-1.36)<.00001&&size[2]>.2,"display bounds");
    check(draw.geom.attributes.position.array.every(Number.isFinite),"non-finite model");
    const row={code,size,faces:draw.geom.index.count/3,vertices:draw.geom.attributes.position.count,
      samples:0,offset:0,depth:[],frameCount:0};
    check(row.faces<6500&&row.vertices<7000,"decoration budget exceeded");
    check(draw.geom.attributes.normal.array.every(Number.isFinite),"non-finite normals");
    const palette=[...new Set(draw.geom.attributes.finish.array)];
    check(palette.length>=4,"metal, cloth and enamel must remain separate");
    Art.release(model);
    for(const skin of [0,1,2]){
      const pieces=s.equip.slice();
      pieces[1]=F.styled({...pieces[1],tier:skin},skin,skin+1,skin);
      for(const mode of ["field","studio","portrait"]){
        const variant={likeness:FrostLikeness.read(s),portrait:mode==="portrait",raidBadge:code};
        const actor=Art.contours.actor(()=>Art.warrior(-1,-1,pieces,mode!=="field",s.tide,variant));
        const list=pins(actor), node=list[0], surface=actor.userData.hitSurface;
        check(list.length===1&&node.userData.raidBadge===code,"wrong badge");
        const nodes=new Set();
        node.traverse(o=>nodes.add(o));
        const parts=surface.parts.filter(p=>nodes.has(p.joint));
        check(parts.length&&parts.reduce((a,p)=>a+p.indexCount,0)>=3*row.faces,"missing medal geometry");
        if(mode==="field"){
          check(parts.every(p=>p.garment===1),"unbound cuirass hit");
          row.depth.push(+node.position.z.toFixed(4));
        }
        check(node.position.z>=.135&&node.position.z<=.292,"bad depth");
        check(node.rotation.y>.11&&node.rotation.y<.87,"badge orientation");
        const mat=new T.Matrix4();
        for(let j=0;j<(mode==="field"?16:1);j++){
          actor.userData.pose?.({...e,walk:j*.018,swing:Math.sin(j*.209),stun:j===8?.11:0},.47+j*.027);
          actor.updateMatrixWorld(true);
          for(const part of parts){
            mat.copy(actor.matrixWorld).invert().multiply(part.joint.matrixWorld);
            for(let i=0;i<part.p.length;i+=153){
              scratch.fromArray(part.p,i).applyMatrix4(mat);
              target.fromBufferAttribute(surface.geom.attributes.position,(part.offset+i)/3);
              row.offset=Math.max(row.offset,scratch.distanceTo(target));
              row.samples++;
            }
          }
          row.frameCount++;
        }
        check(row.offset<.00001,"detached "+mode+" "+row.offset);
        Art.release(actor);
      }
    }
    check(row.depth[1]>row.depth[0]+.035&&row.depth[1]>row.depth[2]+.035,"lion crest mount");
    rows.push(row);
  }
  check(JSON.stringify(s)===before,"equipment mutated");
  return rows;
}
desktop("raid-badge-rigs",async({context,open,check})=>{
  await context.route("**/play.js",r=>r.fulfill({contentType:"text/javascript",body:""}));
  const p=await open();
  for(const row of await p.evaluate(examine))console.log(JSON.stringify(row));
  check();
},{rig:true}).catch(e=>{console.error(e);process.exitCode=1;});
