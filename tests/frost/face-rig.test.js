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

test("eyelids, irises and lips move in place without detaching the corners or rebuilding the portrait", () => {
  for (let i = 0; i < 6; i++) {
    const actor = A.neighbor(i, undefined, true);
    const u = actor.userData,
      { head, eyes, chin, mouth } = u.expression;
    const { parts, geom } = u.hitSurface;
    const original = geom.attributes.position.array;
    const blink = 0.127 + (3.14 + i * 0.203) * 2 - i * 0.783,
      open = blink + 0.345;
    u.stride(open, 0, 0);
    const tracked = parts
      .filter((p) => [head, eyes, chin, mouth].includes(p.joint))
      .map((a) => ({
        a,
        p: a.p,
        n: a.n,
        rest: a.p.slice(),
        normal: a.n.slice(),
      }));
    const stride = (time, amount) => {
      u.speak = { open: amount, nod: 0, tilt: 0, emphasis: 0, armLift: 0 };
      u.stride(time, 0, 0);
    };
    stride(blink, 0);
    let lids = 0,
      travel = 0,
      iris = 0;
    for (const { a, p, rest } of tracked) {
      for (let j = 0; j < p.length; j += 3) {
        if (a.joint === eyes) iris = Math.max(iris, Math.abs(p[j] - rest[j]));
        const dy = Math.abs(p[j + 1] - rest[j + 1]);
        if (dy < 1e-6 || a.joint !== head) continue;
        assert(Math.abs(rest[j]) < 0.086 && Math.abs(rest[j + 1]) < 0.052, "motion outside the socket");
        travel = Math.max(travel, dy);
        lids++;
      }
    }
    assert(lids > 250 && travel > 0.008, "the eyelids did not close over the eyes");
    assert(iris > 0.00001 && iris < 0.004, "iris outside its opening");
    stride(open, 1);
    let lower = 0,
      edge = 0;
    for (const { a, p, rest } of tracked) {
      if (a.joint !== chin) continue;
      for (let j = 0; j < p.length; j += 3) {
        const down = rest[j + 1] - p[j + 1] - chin.position.y;
        lower = Math.max(lower, down);
        if (Math.abs(rest[j]) > 0.037) edge = Math.max(edge, down);
      }
    }
    assert(lower > 0.006 && edge < 0.0032, "a lip slipped free of its corner");
    stride(open, 0);
    assert.equal(original, geom.attributes.position.array);
    for (const { a, p, n, rest, normal } of tracked) {
      assert.equal(a.p, p);
      assert.equal(a.n, n);
      assert(p.every((x, j) => Math.abs(x - rest[j]) < 1e-7));
      assert(n.every((x, j) => Math.abs(x - normal[j]) < 1e-6));
    }
    A.release(actor);
  }
});

test("face patches follow the local depth, colour and normal of either side of each cheek triangle", () => {
  const contours = new Set();
  for (let i = 0; i < 6; i++) {
    const form = new A.Form(),
      m = A.visage.sculpture(i),
      skin = A.complexion(0xc18368);
    m.skin(form, skin);
    const { p, n, c, idx } = form.parts.get(skin.material);
    const model = [
      m.width(0.061),
      m.width(-0.076),
      m.depth(0, m.bridge),
      m.depth(m.center, m.eyes),
      m.depth(0.067, -0.044),
      m.depth(0.011, -0.121),
    ];
    contours.add(model.map((x) => Math.round(x * 1000)).join("/"));
    const normal = new T.Vector3(),
      color = new T.Color(),
      expected = new T.Vector3();
    let samples = 0;
    for (let k = 0; k < idx.length; k += 3) {
      const a = idx[k] * 3,
        b = idx[k + 1] * 3,
        d = idx[k + 2] * 3;
      if (p[a + 1] < -0.118 || p[a + 1] > 0.088 || p[a + 2] < 0.064 || Math.abs(p[a]) > 0.107) continue;
      const pick = (attr, axis) => attr[a + axis] * 0.127 + attr[b + axis] * 0.324 + attr[d + axis] * 0.549;
      const z = m.depth(pick(p, 0), pick(p, 1), normal, color);
      assert(Math.abs(z - pick(p, 2)) < 1e-7, "facial trim lifted from the skin");
      expected.set(pick(n, 0), pick(n, 1), pick(n, 2)).normalize();
      assert(normal.distanceTo(expected) < 1e-6);
      assert(
        Math.abs(color.r - pick(c, 0)) + Math.abs(color.g - pick(c, 1)) + Math.abs(color.b - pick(c, 2)) <
          1e-5,
      );
      samples++;
    }
    assert(samples > 1500);
  }
  assert.equal(contours.size, 6, "two residents share the same facial landmarks");
});

test("residents address the visitor from opposite planted stances and release the pose", () => {
  const turns = new Set();
  for (let i = 0; i < 6; i++) {
    const person = A.neighbor(i, undefined, true);
    const u = person.userData,
      head = u.expression.head;
    const { position } = u.hitSurface.geom.attributes;
    const neutral = position.array.slice();
    const wrists = ["left-bracer", "right-bracer"].map((name) => person.getObjectByName(name));
    const [, shot] = camera(i, person);
    function pose(clock, level = 2) {
      shot.clock = clock;
      u.speak = F.expression(shot, level);
      u.stride(0.717 + clock, 0, 0);
      person.updateMatrixWorld(true);
      const face = point(0, 0, 1).transformDirection(head.matrixWorld);
      assert(face.z > 0.969, "the head turns away from the visitor");
      return wrists.map((joint) => joint.localToWorld(point(0, -0.315, 0)));
    }
    const held = pose(5.052);
    const spoken = pose(0.393);
    turns.add(Math.round(u.coat.rotation.y * 100));
    const lead = [0, 2, 4].includes(i) ? 1 : 0;
    const span = held[lead].distanceTo(spoken[lead]);
    assert(span > 0.08 && span < 0.61, "gesture should start at the coat, " + i + " " + span);
    const quiet = pose(5.052, 0);
    const reduced = pose(0.393, 0);
    assert(quiet[lead].distanceTo(reduced[lead]) < span, "reduced motion softens the gesture");
    u.speak = null;
    u.stride(0, 0, 0);
    assert(position.array.every((v, j) => Math.abs(v - neutral[j]) < 0.000001));
    A.release(person);
  }
  assert(turns.size >= 5);
});

test("street molds follow the speaking faces without sharing dye or a blink", () => {
  for (let i = 0; i < 6; i++) {
    const fit = (compact, hex) => {
      const m = A.visage.sculpture(i),
        f = new A.Form(),
        dye = A.complexion(hex);
      m.skin(f, dye, compact);
      const b = f.parts.get(dye.material);
      return { m, b };
    };
    const first = fit(true, 0xbf8366),
      near = fit(false, 0xbf8366);
    assert(first.b.idx.length < near.b.idx.length * 0.15, "the map rebuilt a close head");
    const points = first.b.p.slice(),
      wool = first.b.c.slice();
    const dark = fit(true, 0x814527);
    assert(
      first.b.c.some((c, j) => Math.abs(c - dark.b.c[j]) > 0.05),
      "one dye replaced the next",
    );
    first.b.p.fill(0);
    first.b.c.fill(0);
    const fresh = fit(true, 0xbf8366);
    assert.deepEqual(fresh.b.p, points);
    assert.deepEqual(fresh.b.c, wool);
    let variance = 0,
      n = 0;
    for (let j = 0; j < 27; j++)
      for (let k = 0; k < 37; k++) {
        const y = -0.126 + j * 0.007,
          x = (k - 18) * 0.00471;
        if (Math.abs(x) >= near.m.width(y) * 0.923) continue;
        const gap = fresh.m.depth(x, y) - near.m.depth(x, y);
        variance += gap * gap;
        n++;
      }
    assert(Math.sqrt(variance / n) < 0.0018, "the same cheek changed shape during approach");
    const actor = A.neighbor(i),
      u = actor.userData;
    const { head, eyes } = u.expression;
    const skin = u.hitSurface.parts.find(
      (part) => part.joint === head && u.hitSurface.geom.attributes.finish.getX(part.offset / 3) === -1,
    );
    const time = 0.127 + (3.14 + i * 0.203) * 2 - i * 0.783;
    u.stride(time + 0.414, 0, 0);
    const source = skin.p.slice();
    u.stride(time, 0, 0);
    assert(eyes.scale.y < 0.1);
    assert(
      skin.p.some((v, j) => j % 3 === 1 && Math.abs(v - source[j]) > 0.005),
      "the compact eyelid stayed up",
    );
    u.stride(time + 0.414, 0, 0);
    assert(
      source.every((v, j) => Math.abs(skin.p[j] - v) < 0.000001),
      "blink drift",
    );
    A.release(actor);
  }
});
