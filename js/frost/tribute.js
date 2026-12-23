"use strict";
Art.tribute = (g) => {
  const d = g.delve,
    s = d.map,
    root = new Art.T.Group(),
    animate = [];
  Art.precinct.moving(root, s, animate);
  root.userData.advance = (t, h, camera) => {
    for (const tick of animate) tick(t, h, camera);
  };
  return root;
};
