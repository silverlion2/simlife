"use strict";
// Earned winter standards. One physical cloth and one forged mounting
// per site. The gate, active street and siege own the same lifetime as
// their standards. No flag is constructed until the player hoists one.
Art.laurels = (() => {
  const { T, Form } = Art;
  const { PI, cos, sin, abs } = Math;
  const sides = [-1, 1];
  const active = new WeakMap();
  const width = 0.914, length = 2.287;
  // The same weft supplies the diffuse thread, tiny raised stitches
  // and specular response. The browser only paints each pattern once.
  const swatches = [];
  function weave(n) {
    if (swatches[n]) return swatches[n];
    const corn = n === 1;
    const c = document.createElement("canvas");
    c.width = 320;
    c.height = 800;
    const a = c.getContext("2d");
    const seed = Art.random(36879 + n);
    const cloth = corn ? ["#092521", "#17503a", "#287054"] : ["#0b2637", "#126076", "#3293a4"];
    const thread = corn ? ["#763818", "#c6843b", "#ffcc6c", "#fff0b6"] :
      ["#304863", "#92aab3", "#dfebdb", "#fff8cf"];
    const heat = ["#742427", "#c94822", "#ff972e", "#ffe081"];
    const shade = a.createLinearGradient(0, 0, 320, 0);
    for (const [p, i] of [[0,0],[0.075,2],[0.24,1],[0.61,2],[0.91,1],[1,0]]) shade.addColorStop(p, cloth[i]);
    a.fillStyle = shade;
    a.fillRect(0, 0, 320, 800);
    const dark = "#160f18";
    function trace(path, color, thickness = 0) {
      if (thickness) {
        a.lineWidth = thickness;
        a.strokeStyle = color;
        a.stroke(path);
      } else {
        a.fillStyle = color;
        a.fill(path);
      }
    }
    function raised(source, palette = thread, line = 0) {
      const path = new Path2D(source);
      a.save();
      a.translate(1.5, 3);
      trace(path, dark, line + 5);
      a.restore();
      trace(path, palette[0], line + 4);
      trace(path, palette[3], line + 1.5);
      trace(path, palette[2], line);
    }
    a.lineJoin = "round";
    a.lineCap = "round";
    const coin = (x, y, size, paint) => {
      a.beginPath();
      a.arc(x, y, size, 0, 2 * PI);
      a.fillStyle = paint;
      a.fill();
    };
    const star = "M0 -22 Q3 -4 17 0 Q3 3 0 22 Q-2 3 -17 0 Q-3 -4 0 -22Z";
    function spark(x, y, d) {
      a.save();
      a.translate(x, y);
      a.scale(d, d);
      raised(star);
      a.restore();
    }
    // Small lozenges woven into the ground, picked up by the grazing light.
    for (let j = 0; j < 24; j++)
      for (let k = 0; k < 6; k++) {
        const x = 61 * k + (j % 2) * 30;
        const y = 37 * j;
        trace(new Path2D(`M${x} ${y} l30 37 -30 37 -30 -37Z`), "#25101626", 1.8);
        coin(x, y, 2, "#ffcc762c");
      }
    for (const side of sides) {
      a.save();
      a.translate(160, 0);
      a.scale(side, 1);
      a.fillStyle = cloth[0];
      a.fillRect(119, 0, 41, 800);
      for (const [x, w] of [[121,3], [146,4], [157,2]]) {
        a.fillStyle = thread[2];
        a.fillRect(x, 0, w, 800);
      }
      for (let j = 0; j < 15; j++) {
        const y = 17 + j * 53;
        trace(new Path2D(`M133 ${y - 23} l10 23 -10 23 -9 -23Z`), thread[1], 2.2);
        coin(133, y, 3.6, thread[3]);
      }
      raised("M0 42 L97 126 L97 203 L55 246 M0 58 L85 132 L85 175", thread, 2);
      raised("M0 724 L95 644 L95 551 L61 514 M0 704 L82 638 L82 597", thread, 2);
      for (const y of [143, 225, 545, 620]) spark(103, y, 0.64);
      a.restore();
    }
    for (const y of [11, 29, 754, 782]) {
      a.fillStyle = thread[1];
      a.fillRect(0, y, 320, 6);
      a.fillStyle = thread[3];
      a.fillRect(0, y, 320, 2);
    }
    spark(160, 102, 1.3);
    if (corn) {
      // A tied sheaf with overlapping awns and two folded leaves.
      raised("M157 604 Q155 391 159 188 L166 188 Q170 391 166 604Z");
      for (const side of sides) {
        a.save();
        a.translate(160, 0);
        a.scale(side, 1);
        for (let k = 0; k < 5; k++) {
          a.save();
          a.translate(6, 421 - 44 * k);
          a.scale(1 - k * 0.076, 1);
          raised("M0 0 Q-5 -38 58 -56 Q50 -16 0 0Z M50 -40 Q72 -82 71 -112 Q76 -68 50 -40Z");
          trace(new Path2D("M3 -4 Q13 -24 53 -52 Q47 -24 3 -4Z"), thread[1]);
          a.restore();
        }
        raised("M7 533 C35 473 51 430 94 411 C61 449 59 526 7 553Z");
        trace(new Path2D("M10 543 Q49 495 72 439 Q54 516 10 543Z"), thread[1]);
        raised("M10 577 Q38 617 51 619 L30 624 L34 645 Q8 624 0 586Z");
        a.restore();
      }
      raised("M160 229 Q133 196 160 143 Q188 200 160 229Z");
      raised("M129 548 L190 553 L187 580 L135 574Z", heat);
      coin(160, 563, 12, thread[3]);
      spark(160, 655, 1.1);
    } else {
      // A fire chalice inside a silver six-pointed frost crown.
      for (const side of sides) {
        a.save();
        a.translate(160, 0);
        a.scale(side, 1);
        raised("M0 153 L94 308 L82 378 L102 399 L66 452 L0 480", thread, 5);
        raised("M15 208 L43 189 L50 223 L68 217 L65 248", thread, 3);
        raised("M2 486 L46 478 L88 443 L73 481 L38 513 L15 519 L16 568 L48 591 L0 613Z");
        trace(new Path2D("M49 490 L66 466 L27 493 L7 492 L8 501Z"), thread[1]);
        a.restore();
      }
      raised("M158 466 C84 449 76 389 95 336 Q87 382 127 382 C89 324 174 299 158 220 C222 265 161 328 201 353 Q229 341 220 307 C265 369 224 445 158 466Z", heat);
      trace(new Path2D("M169 449 Q123 419 127 391 Q144 410 145 384 Q179 341 166 302 Q228 399 169 449Z"), "#ffcc55");
      trace(new Path2D("M165 447 Q142 408 174 382 Q190 433 165 447Z"), "#fff6be");
      spark(160, 654, 1.26);
    }
    // Short diagonal stitches over a finer horizontal weft.
    a.globalCompositeOperation = "source-atop";
    for (let i = -800; i < 320; i += 4) {
      trace(new Path2D(`M${i} 0 l800 800`), i % 12 ? "#220c1416" : "#ffcca82e", 1.32);
    }
    for (let y = 0; y < 800; y += 2) {
      a.fillStyle = y % 4 ? "#16060229" : "#ffe39624";
      a.fillRect(0, y, 320, 0.85);
    }
    for (let j = 0; j < 16000; j++) {
      a.fillStyle = j % 3 ? "#1b132123" : "#ffdc9633";
      a.fillRect(seed() * 320, seed() * 800, 1.6 + seed() * 4, 1.3);
    }
    swatches[n] = c;
    return c;
  }
  function tapestry(n, fast) {
    const map = new T.CanvasTexture(weave(n));
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = fast ? 1 : 4;
    const mat = new T.MeshPhongMaterial({
      map,
      bumpMap: fast ? null : map,
      bumpScale: 0.0039,
      specularMap: map,
      color: 0xfff6ed,
      specular: 0x88745f,
      emissive: 0x070807,
      shininess: 23,
      side: T.DoubleSide,
    });
    // All standards on the same frontage share this material. Dispose
    // the weave once, even if the actor tree contains multiple meshes.
    mat.userData.sharedMap = true;
    function finish() {
      mat.removeEventListener("dispose", finish);
      map.dispose();
    }
    mat.addEventListener("dispose", finish);
    return mat;
  }
  const bronze = Art.alloy(0xab6b3a), gold = Art.alloy(0xf1bc71);
  const steel = Art.alloy(0x3d4044), oak = Art.alloy(0x69412c);
  function hanger(p, fast) {
    const f = new Form();
    if (p.jamb) {
      // The wall end terminates inside a lancet or bridge tower.
      const x = 0.799 * p.jamb;
      f.beam(steel, [x, 0, -0.29], [x, 0, 0], 0.069);
      f.beam(bronze, [x, 0, 0], [0.35 * p.jamb, 0, 0], 0.067);
      f.beam(steel, [x, -0.366, -0.29], [0.41 * p.jamb, 0, -0.03], 0.053);
      f.rock(gold, x, 0, 0, 0.121, 0.168, 0.117);
    } else if (p.gate) {
      // Bolt into the two merlons, never the walkable road below.
      for (const d of sides) {
        f.beam(steel, [d * 0.652, -1.958, -0.239], [d * 0.51, 0, -0.047], 0.054);
        f.rod(bronze, d * 0.649, -1.851, -0.234, 0.139, 0.102, 0.139);
        f.rock(gold, d * 0.51, 0.091, -0.047, 0.088, 0.336, 0.088);
      }
    } else {
      // A spare socket on the sill behind each team. The signal pole
      // and the soldiers' firing platform remain on the forward side.
      f.rod(oak, 0, -1.61, -0.115, 0.089, 3.69, 0.089);
      f.rod(steel, 0, -3.264, -0.115, 0.217, 0.49, 0.217);
      for (const y of [-3.433, -3.113, -3.024, -0.098, 0.112])
        f.rod(bronze, 0, y, -0.115, y < -1 ? 0.244 : 0.151, 0.053, y < -1 ? 0.244 : 0.151);
      f.tip(gold, 0, 0.318, -0.115, 0.151, 0.427, 0.151);
      f.box(bronze, 0, 0, -0.07, 0.117, 0.142, 0.182);
    }
    f.rod(steel, 0, 0, 0, 0.058, 1.192, 0.058, 0, 0, PI / 2);
    for (const d of sides) {
      f.rock(bronze, d * 0.536, 0, 0, 0.108, 0.116, 0.116);
      f.tip(gold, d * 0.622, 0, 0, 0.087, 0.143, 0.087, 0, 0, -d * PI / 2);
      for (const k of [0.136, 0.402]) {
        f.rod(bronze, d * k, 0, 0, 0.087, 0.056, 0.087, 0, 0, PI / 2);
        f.box(gold, d * k, -0.082, 0.045, 0.043, 0.161, 0.024);
        f.rock(bronze, d * k, -0.132, 0.073, 0.043, 0.053, 0.037);
      }
      if (fast) continue;
      f.sweep(bronze, [
        [d * 0.55, 0, 0, 0.012],
        [d * 0.582, -0.204, 0.048, 0.009],
        [d * 0.556, -0.331, 0.065, 0.012],
      ]);
      f.rock(gold, d * 0.556, -0.352, 0.065, 0.063, 0.089, 0.063);
      f.tip(bronze, d * 0.556, -0.414, 0.065, 0.064, 0.126, 0.064);
    }
    const o = f.bake();
    o.position.set(p.x, p.y, p.z);
    if (p.reverse) o.rotation.y = PI;
    return o;
  }

  function mount(p, n, mat, fast) {
    const mesh = new T.PlaneGeometry(width, length, fast ? 12 : 18, fast ? 17 : 26);
    const rig = hanger(p, fast);
    const pennon = new T.Mesh(mesh, mat);
    pennon.userData.laurel = n;
    pennon.castShadow = false;
    pennon.receiveShadow = true;
    rig.add(pennon);
    const { uv, position } = mesh.attributes;
    position.setUsage(T.DynamicDrawUsage);
    mesh.attributes.normal.setUsage(T.DynamicDrawUsage);
    const phase = p.x * 0.423 + p.z * 0.73;
    function wave(t) {
      const gust = t * 1.847 + phase;
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i) * 2 - 1;
        const h = 1 - uv.getY(i);
        const tail = n === 1 ? abs(u) * 0.309 : (1 - abs(u)) * 0.429;
        // The notched tips receive less wind than a full-length span.
        // Evaluate every component at the same physical thread length.
        const v = h - (tail / length) * h ** 4;
        const fall = v * v;
        const roll = sin(gust - 5.147 * v + 0.969 * u);
        const ripple = sin(8.27 * u + v * (roll + 1.735));
        // The four attachments are completely static. All displacement
        // falls off towards the bar and the hem rises with the gust.
        position.setXYZ(i,
          u * width * 0.5 + fall * (0.062 * roll + 0.023),
          -0.081 - v * length + fall * (0.034 + 0.029 * roll),
          0.038 + 0.021 * ripple + v * (0.104 + 0.032 * ripple) + 0.088 * fall * roll,
        );
      }
      position.needsUpdate = true;
      mesh.computeVertexNormals();
    }
    mesh.boundingSphere = new T.Sphere(new T.Vector3(0, -length / 2, 0.13), 1.485);
    return { rig, wave, p };
  }
  const portal = () => sides.map((d) => ({ x: d * 2.276, y: 3.348, z: 0.317, jamb: -d }));
  function quay(q) {
    // The first connected gatehouse in each western, middle and eastern
    // district carries the city's colours. Preserve the cutaway mask.
    const B = FrostBorough;
    const fort = q.net?.fort;
    const gates = [];
    for (const t of fort?.parts ?? []) {
      if (t.k !== B.curtain.gate || fort.source[t.at] < 0) continue;
      const lane = B.curtain.lane(B.xy(t.at)[0]);
      if (!gates[lane] || gates[lane].at > t.at) gates[lane] = t;
    }
    const sites = [];
    for (const t of gates) {
      if (!t) continue;
      const { x, z } = B.point(t.at);
      // The southern firing step uses the same merlons as the flag.
      // Move the sockets to the opposite facade for that sortie.
      const reverse = q.sally?.r.by.get(t.at)?.post?.dz > 0.5;
      sites.push({ x, y: 6.632, z: z + (reverse ? -1 : 1) * 1.814, reverse, gate: true, at: t.at });
    }
    // Even a complete redevelopment may leave only the bridge standing.
    return sites.length ? sites : sides.map((d) => ({
      x: d * 2.997, y: 3.257, z: B.shore - 0.358, jamb: -d, at: B.gate,
    }));
  }
  function positions(siege) {
    return siege.gates.map((gate) => ({
      x: gate.x + (gate.x < 0 ? -2.859 : 2.859),
      y: 3.454, z: gate.z + 1.309, lane: gate.id,
    }));
  }
  function obscures(p, actor, eye) {
    const dx = p.x - actor.x, dz = p.z - actor.z;
    if (!eye) return abs(dx) < 1.291 && dz > -0.58 && dz < 5.504;
    const x = eye.x - actor.x, z = eye.z - actor.z;
    const t = Math.max(0, Math.min(1, (dx * x + dz * z) / (x * x + z * z + 0.001)));
    return (dx - t * x) ** 2 + (dz - t * z) ** 2 < 1.876 && t * (eye.y - 0.76) < 3.754;
  }
  function show(v, p, q) {
    if (q) return !q.veil?.has(p.at) && (!q.sally || q.sally.r.by.get(p.at)?.hp > 0);
    if (p.lane == null) return true;
    const g = v.game;
    const eye = v.chase ? v.camera.position : null;
    if (!g.siege.gates[p.lane]?.hp || obscures(p, g.h, eye)) return false;
    for (const e of g.enemies) if (e.hp > 0 && obscures(p, e, eye)) return false;
    for (const a of g.danger) if (obscures(p, a, eye)) return false;
    return true;
  }
  function update(v, root, n, q = null) {
    if (!root) return;
    let old = active.get(root);
    if (!n && !old) return;
    const fast = v.quality === "fast" || (v.software && v.quality !== "fine");
    const siege = v.game.siege;
    const plan = q ? q.sally?.r ?? q.net?.fort : siege;
    // Updating the day's ledger need not rebuild unchanged attachments.
    if (old && (old.n !== n || old.fast !== fast || old.plan !== plan)) {
      active.delete(root);
      Art.release(old.group);
      old = null;
    }
    if (!n) return;
    if (!old) {
      const sites = q ? quay(q) : siege ? positions(siege) : portal();
      const mat = tapestry(n, fast);
      const group = new T.Group();
      group.name = FrostWinter.flag[n];
      if (q?.sally) group.position.y = Art.parcels.worldY - root.position.y;
      const pieces = sites.map((p) => mount(p, n, mat, fast));
      for (const part of pieces) group.add(part.rig);
      root.add(group);
      old = { n, fast, plan, group, pieces, frame: -1 };
      active.set(root, old);
    }
    const hz = fast ? 18 : 48;
    const frame = v.feedback === 0 ? 0 : Math.floor((q?.sally?.r.time ?? v.t) * hz);
    for (const part of old.pieces) {
      const visible = show(v, part.p, q);
      if (visible && (!part.rig.visible || frame !== old.frame)) part.wave(frame / hz);
      part.rig.visible = visible;
    }
    old.frame = frame;
  }
  function selected(s) {
    const award = s.civic?.winter;
    return award?.flag && FrostWinter.owns(award, award.flag) ? award.flag : 0;
  }
  function step(v) {
    const g = v.game;
    if (!(g.town || g.siege)) return;
    const n = selected(g.s);
    if (g.town) {
      const q = v.south ?? v.stroll?.quay;
      update(v, v.gate?.userData.rotor, n);
      if (q?.net) update(v, q.life, n, q);
    } else update(v, v.scene, n);
  }
  // The column spacing, eye height and portal bearing are shared by
  // the real street lens. No separate exhibition lighting or models.
  const lookout = ["双旌潮门", 2.816, 1.124, -0.342, 0.101, 54];
  return { step, selected, lookout };
})();
