"use strict";
// The real Three scene graphs, including the standard's stitched mesh.
// Only the painted texture is a stub in this CPU-only suite.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const R = require("../../js/frost/reach");
const S = require("../../js/frost/flagstaff"), L = require("../../js/frost/lanes");
const pen = new Proxy({
  createRadialGradient: () => ({ addColorStop() {} }),
  createLinearGradient: () => ({ addColorStop() {} }),
  createImageData: (w, h) => ({ data: new Uint8ClampedArray(w*h*4) }),
}, { get: (o, k) => o[k] ?? (() => {}) });
const context = vm.createContext({
  AbortController, Path2D: class {}, document: { createElement: () => ({ getContext: () => pen }) },
  FrostReach: R, FrostFlagstaff: S, FrostLanes: L,
  FrostStitch: require("../../js/frost/stitch"),
  FrostOutlands: require("../../js/frost/outlands"),
});
for (const source of ["three", "daylight", "art", "contours", "patina", "town", "flagstaff-art",
  "waystones-art", "bivouac-art", "lantern-road"]) {
  const filename = path.resolve(__dirname, "../..", source === "three" ?
    "vendor/three-180.min.js" : "js/frost/" + source + ".js");
  vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
}
const { T, Art, F } = vm.runInContext("({T:Art.T,Art,F:FrostFlagstaffArt})", context);
const pi = Math.PI;
const air = (x, z, t = 0) => ({ cross: x, down: z, time: t });
const dirs = [[.8,.6],[-.8,-.6],[.6,-.8],[-.6,.8]];
function stage() {
  const field = { air: air(.8,.6) };
  const s = {
    flagstaff: { ...S.initial(), level: 2 },
    lanes: L.initial(),
    range: { seen: [], done: R.sites.map(() => true) },
  };
  const view = {
    game: { s, range: { taken: [], sun: .3 }, h: { ...R.spawn }, time: 0 },
    feedback: 2,
    rangeGround: { userData: { highlands: field } },
    camera: new T.OrthographicCamera(-16,16,12,-12,.05,230),
    scene: new T.Scene(),
  };
  function seek(group, model, p, t, flow, dt = 0) {
    view.game.h = p;
    view.game.time = t;
    view.camera.position.set(p.x+4,9,p.z+6);
    view.camera.lookAt(p.x, 2, p.z);
    field.air = flow;
    model.step(view, group, dt);
    group.updateMatrixWorld(true);
  }
  return { view, s, field, seek };
}
function named(root, name) {
  const result = [];
  root.traverse(o => { if (o.name === name) result.push(o); });
  return result;
}
const attr = group => group.getObjectByName("Hunt cloth").geometry.attributes;
const axis = (o, i) => new T.Vector3().setFromMatrixColumn(o.matrixWorld, i);
const normal = v => new T.Vector3(v.x, 0, v.z).normalize();

test("a wearer under cover cannot shelter a distant flag or overwrite the falcon's air", () => {
  const { view, field } = stage();
  const old = { ...air(-.31,.67,13), cover: 1 };
  field.coating = old;
  const temp = {};
  for (const yaw of [0, 1.73, -2.91, pi, 6.24]) {
    const a = F.breeze(view, yaw, temp);
    assert.equal(a, temp);
    const world = new T.Vector3(a.x, 0, a.z).applyAxisAngle(new T.Vector3(0,1,0), yaw);
    assert.ok(world.distanceTo(new T.Vector3(.8,0,.6)) < 1e-6);
    assert.equal(a.strength, 1);
  }
  field.air = null;
  assert.equal(F.breeze(view, 0).time, 13);
  assert.equal(F.breeze(view, 0).x, -.31);
  view.feedback = 0;
  assert.equal(F.breeze(view, 0), null);
  view.feedback = 1;
  field.coating = undefined;
  assert.equal(F.breeze(view, 0), null);
});

test("every cut stays on the bar, billows around the pole and restores its original pose", () => {
  const { view, field, s } = stage();
  for (const cut of S.styles.cut.keys()) {
    s.flagstaff.cut = cut;
    const banner = F.banner(s), flap = banner.userData.wind;
    const cloth = banner.getObjectByName("Hunt cloth");
    const { position: p, normal: n, uv } = attr(banner);
    flap(1.15);
    const initial = p.array.slice();
    for (const [x,z] of dirs) {
      field.air = air(x,z);
      flap(1.15, F.breeze(view));
      let dx = 0, dz = 0;
      for (let i = 0; i < p.count; i++) {
        if (uv.getY(i) === 1)
          for (let j = 3*i; j < 3*i + 3; j++) assert.equal(p.array[j], initial[j]);
        if (Math.abs(p.getX(i)) < .081) assert.ok(p.getZ(i) + cloth.position.z > .067, "crossed mast");
        if (uv.getY(i) < .19) {
          dx += p.getX(i) - (uv.getX(i) - .5) * .892;
          dz += p.getZ(i);
        }
      }
      assert.ok(dx*x > 0 && dz*z > 0, "wrong free edge " + cut);
      assert.ok(n.array.every(Number.isFinite));
    }
    flap(1.15);
    assert.deepEqual(p.array, initial);
    Art.release(banner);
  }
});

test("all camp orientations send the fire and personal colours downwind without moving the coals", () => {
  const { view, s, seek } = stage(), B = Art.bivouac;
  const p = s.range.tent = { x: -3, z: 8, style: 0, dye: 1, angle: .2 };
  const group = B.build(view);
  for (const style of [0,1,2]) {
    p.style = style;
    for (const angle of [0,.436,-2.81,pi/2]) {
      p.angle = angle;
      seek(group,B,p,.815,air(0,0));
      const fire = group.getObjectByName("Brazier");
      const feet = new T.Vector3(.13,0,-.07).applyMatrix4(fire.matrixWorld);
      const cloth = group.getObjectByName("Hunt cloth");
      const { position: pos, uv } = attr(group);
      const anchor = Array.from({length: pos.count}, (_,i) => new T.Vector3().fromBufferAttribute(pos, i));
      for (const [x,z] of dirs) {
        seek(group,B,p,.815,air(x,z));
        const d = new T.Vector3(x,0,z);
        assert.ok(normal(axis(fire,1)).dot(d) > .9999);
        assert.ok(new T.Vector3(.13,0,-.07).applyMatrix4(fire.matrixWorld).distanceTo(feet) < 1e-6);
        const press = new T.Vector3();
        for (let i = 0; i < pos.count; i++) if (uv.getY(i) < .1)
          press.add(new T.Vector3().fromBufferAttribute(pos, i).sub(anchor[i]));
        assert.ok(press.transformDirection(cloth.matrixWorld).dot(d) > .54, "cloth blew against the flame");
        assert.ok(axis(fire,1).angleTo(new T.Vector3(0,1,0)) < .25);
      }
    }
  }
  Art.release(group);
});

test("inn smoke clears the flue, signs stay on their axles, copper falcons and pennons read world wind", () => {
  const { view, seek } = stage(), W = Art.waystones;
  const root = W.build(view);
  let plumes = 0, signs = 0, vanes = 0, flags = 0;
  const ray = new T.Raycaster();
  ray.camera = view.camera;
  for (const site of R.sites.filter(q => q.r > 2 || q.kind === "watch")) {
    const p = R.door(site), group = root.children[site.id];
    seek(root,W,p,2.56,air(0,0));
    const smoke = named(group, "Flue smoke");
    const origin = smoke.map(o => o.getWorldPosition(new T.Vector3()));
    const shader = smoke.map(o => {
      const gl = { ...T.ShaderLib.sprite, uniforms: {} };
      o.material.onBeforeCompile(gl);
      assert.match(gl.vertexShader,/mat3\(viewMatrix\)\*flueAxis/);
      assert.match(gl.fragmentShader,/flueFlow\.x/);
      return gl.uniforms;
    });
    const holders = named(group, "Inn sign");
    const bronze = named(group, "Falcon vane");
    const tips = named(group, "Pilot pennon");
    plumes += smoke.length;
    signs += holders.length;
    vanes += bronze.length;
    flags += tips.length;
    for (const [x,z] of dirs) {
      const d = new T.Vector3(x,0,z);
      seek(root,W,p,2.56,air(x,z));
      let end;
      smoke.forEach((o,i) => {
        const center = o.getWorldPosition(new T.Vector3());
        const slip = center.clone().sub(origin[i]);
        assert.ok(slip.dot(d) >= 0 && slip.y <= 1e-7);
        if (slip.length() > .6) assert.ok(normal(slip).dot(d) > .92);
        const tangent = shader[i].flueAxis.value, flow = shader[i].flueFlow.value;
        assert.ok(o.material.opacity > 0 && tangent.y > 0 && tangent.dot(d) > 0);
        assert.ok(Math.abs(tangent.length() - 1) < .000001 && Number.isFinite(flow.x));
        assert.equal(flow.y,i % 3);
        // Sprite fades occupy half the height. The opaque chords should join
        // exactly in world space, even when the flue faces away from the wind.
        const half = tangent.clone().multiplyScalar(o.scale.y / 4);
        if (i % 3) assert.ok(center.clone().sub(half).distanceTo(end) < .00001, "broken smoke column");
        end = center.add(half);
      });
      for (const fire of named(group,"Brazier")) if (fire.visible)
        assert.ok(normal(axis(fire,1)).dot(d) > .99999);
      for (const vane of bronze) assert.ok(axis(vane,2).dot(d) < -.992);
      for (const pennon of tips) assert.ok(axis(pennon,0).dot(d) > .9999);
      for (const sign of holders) {
        for (const k of [-1,1]) {
          const pin = new T.Vector3(.317*k,0,0).applyMatrix4(sign.matrixWorld);
          pin.y += .09;
          ray.set(pin,new T.Vector3(0,-1,0));
          const hit = ray.intersectObjects(group.children.filter(o => o !== sign), true);
          assert.ok(hit.some(a => a.object.isMesh && Math.abs(a.distance - .06) < .013),
            "unattached sign at " + site.id);
        }
        const local = group.matrixWorld.clone().invert(), pt = new T.Vector3();
        sign.traverse(o => {
          if (!o.isMesh) return;
          const pos = o.geometry.attributes.position;
          const m = new T.Matrix4().multiplyMatrices(local,o.matrixWorld);
          for (let i = 0; i < pos.count; i++) {
            pt.fromBufferAttribute(pos,i).applyMatrix4(m);
            assert.ok(pt.x < -1.63 && pt.z > 1.58,"board entered the canopy or wall");
            if (pt.y < 2.03) assert.ok(Math.hypot(pt.x,pt.z) < site.r,"board swung into the path");
          }
        });
      }
    }
    if (smoke.length) {
      seek(root,W,p,2.56,null);
      assert.ok(shader.every(s => s.flueAxis.value.length() === 0 && s.flueFlow.value.y < 0));
      view.feedback = 0;
      seek(root,W,p,2.56,air(.8,-.6));
      assert.ok(smoke.every(o => o.material.opacity === 0));
      view.feedback = 2;
    }
  }
  assert.ok(plumes >= 9 && signs === 3 && vanes === 3 && flags === 3);
  Art.release(root);
});

test("24–120 Hz poses agree, still frames and disabled feedback do not stream cloth", () => {
  const { view, seek } = stage(), W = Art.waystones;
  const group = W.build(view), gate = group.children[0];
  const p = R.door(R.sites[0]);
  const pennon = named(gate, "Pilot pennon")[0].children[0].geometry.attributes.position;
  const cloth = attr(gate).position;
  const state = () => [pennon.array.slice(), cloth.array.slice(), gate.getObjectByName("Brazier").matrixWorld.toArray()];
  let expected;
  const wind = t => air(.58 + .132 * Math.sin(t), -.333 + .1 * Math.cos(t), t);
  for (const hz of [24,30,60,120]) {
    const uploads = [pennon.version, cloth.version];
    for (let i = 0; i <= hz; i++) {
      const t = i / hz;
      seek(group,W,p,t,wind(t),1/hz);
    }
    for (const [j, p] of [pennon,cloth].entries()) assert.ok(p.version - uploads[j] <= Math.min(hz,45) + 1);
    if (expected) assert.deepEqual(state(), expected);
    else expected = state();
  }
  for (const frozen of [true, false]) {
    view.frozen = frozen ? {} : null;
    view.feedback = frozen ? 2 : 0;
    seek(group,W,p,1,wind(1));
    const tick = [pennon.version, cloth.version], old = state();
    for (let i = 0; i < 36; i++)
      seek(group,W,p,frozen ? 1 : i*.123,wind(1));
    assert.deepEqual(state(), old);
    assert.deepEqual(tick,[pennon.version,cloth.version]);
  }
  Art.release(group);
});

test("the lantern bow's free edge clears the actual shaft and copper collar", () => {
  const { view, s } = stage(), M = Art.lanternRoad;
  s.lanes.lines[0] = { tier: 2, dye: 0, nodes: [R.spawn, L.fit(R.sites[1])] };
  const group = M.build(view);
  const { attributes, index } = group.getObjectByName("Lantern bow").geometry;
  const { position, uv, craft } = attributes;
  const seam = new Map(), stock = [];
  const point = i => new T.Vector3().fromBufferAttribute(position,i);
  for (let j = 0; j < index.count; j += 3) {
    const triangle = [index.getX(j),index.getX(j+1),index.getX(j+2)];
    if (triangle.some(k => craft.getY(k) > 0)) {
      for (const k of triangle) if (uv.getX(k) === 0 && position.getX(k) > 0) seam.set(craft.getY(k), point(k));
    } else stock.push(triangle.map(point));
  }
  const edge = [...seam.values()].sort((a,b) => b.y - a.y);
  const ray = new T.Ray(new T.Vector3(), new T.Vector3(1,0,0)), hit = new T.Vector3();
  for (const height of [3.322,3.22,3.11,2.71]) {
    const i = edge.findIndex(v => v.y < height);
    assert.ok(i > 0);
    const a = edge[i-1], b = edge[i], p = a.clone().lerp(b,(a.y - height)/(a.y - b.y));
    ray.origin.set(1.76,height,p.z);
    let rim = ray.origin.x;
    for (const row of stock) if (ray.intersectTriangle(...row,false,hit)) rim = Math.max(hit.x,rim);
    assert.ok(rim > 1.81 && p.x - rim > .01, "cloth touched the post at " + height);
  }
  Art.release(group);
});

test("road banners use one uniform across all bends without uploading instance matrices", () => {
  const { view, s, seek } = stage(), M = Art.lanternRoad;
  s.lanes.lines[0] = { tier: 2, dye: 2, nodes: [R.spawn, L.fit(R.sites[1]), L.fit(R.sites[3])] };
  const group = M.build(view);
  const arch = group.getObjectByName("Lantern bow");
  const gl = { ...T.ShaderLib.phong, uniforms: {} };
  arch.material.onBeforeCompile(gl);
  const { roadWind } = gl.uniforms;
  assert.match(gl.vertexShader, /uniform vec3 roadWind/);
  const key = roadWind.value;
  seek(group,M,R.spawn,1,air(.6,.8));
  const version = arch.instanceMatrix.version, count = group.children.length;
  for (const [x,z] of dirs) {
    seek(group,M,R.spawn,1,air(x,z));
    assert.equal(roadWind.value,key);
    assert.ok(key.distanceTo(new T.Vector3(x,z,1)) < .0001);
    assert.equal(arch.instanceMatrix.version,version);
    assert.equal(group.children.length,count);
  }
  seek(group,M,R.spawn,1,null);
  assert.equal(key.z,-1);
  Art.release(group);
});
