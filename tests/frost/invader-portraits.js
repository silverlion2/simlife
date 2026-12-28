"use strict";
// Use the wet-shell game meshes, with the battery trained and the
// pincers opening. Scope the crop to projected vertices after the pose.
function pose(i, scene, camera) {
  const T = THREE, creature = Art.carapace(i, true);
  const u = { id: 101 + i, kind: i, walk: 0.63, angle: 0, gait: 0.08, carapace: true };
  if (i === 0)
    u.claws = { k: 0.418, release: 0.042, contacts: [null, null] };
  if (i === 1)
    u.aim = { kind: 1, t: 0.05, max: 0.82, guns: [{ d: 1, j: 0, yaw: 0, pitch: -0.237 }] };
  if (i === 2)
    u.aim = { kind: 2, t: 0.392, max: 0.74, ram: { elapsed: 0.348, delay: 0.74, speed: 1, v: 0.26 } };
  creature.userData.pose(u, 0.73);
  const skin = creature.userData.hitSurface.draw;
  scene.add(creature);
  creature.traverse(o => { if (o.isMesh && o !== skin) o.visible = false; });
  creature.updateMatrixWorld(true);
  const yaw = [0.892, 0.767, 0.699][i], pitch = [0.713, 0.47, 0.563][i];
  camera.position.set(Math.sin(yaw), Math.tan(pitch), Math.cos(yaw)).multiplyScalar(22);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  const p = new T.Vector3(), bounds = new T.Box3();
  const positions = skin.geometry.attributes.position;
  for (let j = 0; j < positions.count; j++) {
    p.fromBufferAttribute(positions, j).applyMatrix4(skin.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
    bounds.expandByPoint(p);
  }
  const span = bounds.getSize(p);
  const radius = Math.max(span.x, span.y) * 0.534;
  const { x, y } = bounds.getCenter(p);
  Object.assign(camera, { left: x - radius, right: x + radius, top: y + radius, bottom: y - radius });
  camera.updateProjectionMatrix();
  scene.add(new T.HemisphereLight(0xffe9cd, 0x959bb1, 0.81));
  function lamp(color, power, x, y, z) {
    const key = new T.DirectionalLight(color, power);
    key.position.set(x, y, z);
    scene.add(key);
  }
  lamp(0xffdfaa, 2.67, -4, 7, 5);
  lamp(0x87f5ff, 3.09, 2, 3, -5);
  lamp(0xff9260, 0.79, 5, 0, 1);
}
if (require.main === module)
  require("./sentry-portraits")("invader", pose, 3, 256).catch(e => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { pose };
