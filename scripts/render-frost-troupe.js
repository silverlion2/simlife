"use strict";
// Rig → pinned right-facing cutouts → 6 shelf-packed web atlases. The
// source geometry, crop, filters and checks are deterministic. No game
// window, server, clock, account, or sprite download is involved.
const fs = require("node:fs"),
  path = require("node:path"),
  sharp = require("sharp");
const assert = require("node:assert/strict");
const { bake, out, modes, destination } = require("./frost-troupe/bake");
const { timeline, project, transition } = require("./frost-troupe/pose");
const { floor } = require("./frost-troupe/foes");
const { kit } = require("./render-frost-ballads");
const make = require("./frost-troupe/actor");
const contacts = require("./frost-troupe/contacts");
const MAX = 4096;
function layout(group) {
  const ordering = group.flatMap((r) => r.clips).sort((a, b) => b.height - a.height || b.width - a.width);
  let best;
  // Try several row widths. Share unused space in a taller row with smaller
  // poses. The hand-drawn canvas UI also runs on 4096² texture hardware.
  for (let width = 2304; width <= MAX; width += 32) {
    const shelves = [],
      entries = [];
    let height = 0;
    for (const entry of ordering) {
      let shelf = shelves.find((s) => s.x + entry.width <= width);
      if (!shelf) {
        shelf = { x: 0, y: height };
        shelves.push(shelf);
        height += entry.height;
      }
      entries.push([entry, shelf.x, shelf.y]);
      shelf.x += entry.width;
    }
    // The contact shadow keeps the same crop coordinates at 1/4 scale.
    height = Math.ceil(height / 4) * 4;
    if (height <= MAX && (!best || width * height < best.width * best.height))
      best = { width, height, entries };
  }
  assert(best, "No 4096×4096 layout for group " + group[0].id);
  return best;
}

// A spear held clear of the body is not the target. At each chest height
// follow the first connected opaque span, including a gauntlet in front
// of the cuirass. Keep these taps in model space so display scale and
// formation can change without needing the original cut-outs at run time.
function chest(entry, pixels, scale) {
  const row = [];
  const { origin, foot, width, height } = entry;
  for (let y = 68; y <= 92; y += 2) {
    const v = Math.round(foot - y * scale);
    let edge = origin;
    if (v >= 0 && v < height) {
      for (let u = origin; u < width && u - edge <= scale * 3; u++) {
        if (pixels[(v * width + u) * 4 + 3] >= 127) edge = u;
      }
    }
    row.push(Math.round((edge - origin) / scale));
  }
  return row;
}

// Keep the pressure patch on the support face when the ankle pitches.
// A flat sabaton bears on most of its sole; a rolling heel or root leaves
// only a short curved edge. A soft 0.35-unit band excludes the upper.
function pressure(foot) {
  const low = floor(foot),
    m = foot.matrix.elements;
  let left = Infinity,
    right = -Infinity;
  for (const mesh of foot.children) {
    const a = mesh.geometry.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) {
      const y = m[1] * a[i] + m[5] * a[i + 1] + m[9] * a[i + 2] + m[13];
      if (y > low + 0.35) continue;
      const x = m[0] * a[i] + m[4] * a[i + 1] + m[8] * a[i + 2] + m[12];
      left = Math.min(left, x);
      right = Math.max(right, x);
    }
  }
  return [Math.round((left + right) * 5) / 10, Math.round(Math.max(0, low) * 10) / 10];
}

// --pack can read older caches without elbow guides. A new boot roll
// can leave the weapon unchanged, so check both anchors against the
// source skeleton before publishing any coordinates or images.
function guides(A, member) {
  const rig = make(A, member.id);
  const groups = {}, surfaces = {}, clasps = {};
  const sample = member.id < 6 ? null : contacts(A, rig, member.id);

  for (const { mode, k, pins, contact, profile } of member.clips) {
    assert.equal(contact?.length, 4, "Rebake missing foot anchors for actor " + member.id);
    rig.pose([mode, k]);
    const row = [-1, 1].flatMap((side) => pressure(rig.root.getObjectByName("boot" + side)));
    const { anchors, tool, pegs } = rig.data;
    const solved = [...anchors, project(tool.muzzle || tool.tip)].flat();
    assert(
      solved.every((n, i) => Math.abs(n - pins[i]) <= 0.00501) &&
        pegs
          .map(project)
          .flat()
          .every((n, i) => Math.abs(n - contact[i]) <= 0.00501),
      member.id + " " + mode + " " + k + " stale pose cache",
    );
    if (member.id < 6) {
      const sockets = (clasps[mode] ??= []);
      assert.equal(sockets.length, k);
      sockets.push(rig.data.clasp.map((n) => Math.round(n * 100) / 100));
      const elbow = rig.root.getObjectByName("upper1").position;
      for (const point of [elbow.toArray(), tool.hands[1]])
        for (const n of project(point)) row.push(Math.round(n * 10) / 10);
      if (member.id === 3) {
        const { y, z } = rig.root.getObjectByName("shield").rotation;
        row.push(Math.round(y * 1000) / 1000, Math.round(z * 1000) / 1000);
      }
    }
    if (profile) {
      assert.equal(profile.length, 13);
      const { outline, marks } = sample(profile);
      row.push(...outline);
      const frames = (surfaces[mode] ??= []);
      assert.equal(frames.length, k);
      frames.push(marks);
    }
    assert(row.every(Number.isFinite));
    const poses = (groups[mode] ??= []);
    assert.equal(poses.length, k);
    poses.push(row);
  }
  return { guides: groups, surfaces, clasps };
}

async function pack() {
  const images = path.join(destination, "assets/frost"),
    scripts = path.join(destination, "js/frost");
  fs.mkdirSync(images, { recursive: true });
  fs.mkdirSync(scripts, { recursive: true });
  const all = Array.from({ length: 12 }, (_, i) => {
    const member = JSON.parse(fs.readFileSync(path.join(out, `member-${i}.json`), "utf8"));
    assert.equal(member.id, i);
    const wanted = modes(i)
      .map((name) => timeline[name].length || timeline[name])
      .reduce((a, b) => a + b, 0);
    assert.equal(member.clips.length, wanted);
    return member;
  });
  const files = new Map();
  const A = kit();
  const sheets = [],
    actors = [];
  // Distribute the longer weapons across sheets. Keep the group lookup
  // independent of actor IDs used by saved formations and replay plans.
  const groups = [
    [0, 4, 5],
    [1, 2, 3],
    [6, 7],
    [8, 9],
    [10, 11],
  ];
  assert.deepEqual(groups.flat().sort((a, b) => a - b), all.map((m) => m.id));
  // Keep the five earlier crop layouts. All transitions share a
  // sixth one, so a new exposure cannot relocate an old enemy hit mask.
  const crossing = groups.length;
  for (const [atlas, ids] of [...groups, all.map((m) => m.id)].entries()) {
    const group = ids.map((id) => ({
      ...all[id],
      clips: all[id].clips.filter((entry) => transition(entry.mode) === (atlas === crossing)),
    }));
    for (const member of group) {
      if (member.id < 6) continue;
      for (const entry of member.clips) entry.enemyScale = member.scale;
    }
    const { width, height, entries } = layout(group);
    const pixels = Buffer.alloc(width * height * 4);
    for (const [entry, x, y] of entries) {
      const { data, info } = await sharp(path.join(out, entry.filename))
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      assert.deepEqual([info.width, info.height, info.channels], [entry.width, entry.height, 4]);
      if (entry.enemyScale && (entry.mode === "attack" || (entry.mode === "recoil" && entry.k === 0)))
        entry.profile = chest(entry, data, entry.enemyScale);
      const stride = info.width * 4;
      for (let k = 0; k < info.height; k++)
        data.copy(pixels, 4 * (x + width * (y + k)), stride * k, stride * (k + 1));
      entry.box = [x, y, info.width, info.height, entry.origin, entry.foot, ...entry.pins];
    }
    const basename = `troupe${atlas}.webp`;
    const result = await sharp(pixels, { raw: { width, height, channels: 4 } })
      .webp({
        quality: 95,
        alphaQuality: 100,
        smartSubsample: true,
        effort: 5,
      })
      .toBuffer();
    files.set(path.join(images, basename), result);
    console.log(
      basename,
      entries.length,
      "poses",
      width,
      "×",
      height,
      (result.length / 1048576).toFixed(3),
      "MiB",
    );
    sheets.push([width, height]);
  }
  for (const [atlas, ids] of groups.entries()) {
    for (const id of ids) {
      const member = all[id];
      const clips = {};
      for (const { mode, k, box } of member.clips) {
        const sequence = clips[mode] ?? (clips[mode] = []);
        assert.equal(sequence.length, k);
        sequence.push(box);
      }
      actors[member.id] = { atlas, scale: member.scale, clips, ...guides(A, member) };
    }
  }
  // One line per frame keeps regenerated changes readable in version control.
  const lines = [
    '"use strict";',
    "// Generated by scripts/render-frost-troupe.js. Each row starts with the crop x y w h,",
    "// origin x and ground y in pixels. The next four (x,rise) pairs are the shoulder,",
    "// weapon tip, grip and projectile origin in world units, relative to ground.",
    "// Parallel guides give sole centres and clearance, then near elbow and wrist for companions,",
    "// and shield yaw and roll in radians for the shield bearer. A clasp stores",
    "// its projected centre and facing normal. Enemy attack",
    "// and first recoil frames store chest depth samples at heights 68,70,...,92.",
    "// Surfaces at the same heights give the contact material, then the",
    "// outward normal times 100, with Y up and Z towards camera.",
    "const FrostPilgrims = {",
    "  sheets: " + JSON.stringify(sheets) + ",",
    "  timeline: " + JSON.stringify(timeline) + ",",
    "  crossing: " + crossing + ",",
    "  actors: [",
  ];
  for (const { atlas, scale, clips, guides, surfaces, clasps } of actors) {
    lines.push(`    { atlas: ${atlas}, scale: ${scale}, clips: {`);
    for (const [name, frames] of Object.entries(clips)) {
      lines.push(
        "      " + name + ": [",
        ...frames.map((f) => "        " + JSON.stringify(f) + ","),
        "      ],",
      );
    }
    lines.push("    }, guides: {");
    for (const [name, rows] of Object.entries(guides))
      lines.push("      " + name + ": " + JSON.stringify(rows) + ",");
    if (clasps.run) {
      lines.push("    }, clasps: {");
      for (const [name, rows] of Object.entries(clasps))
        lines.push("      " + name + ": " + JSON.stringify(rows) + ",");
    }
    if (surfaces.attack) {
      lines.push("    }, surfaces: {");
      for (const [mode, rows] of Object.entries(surfaces)) {
        lines.push("      " + mode + ": [", ...rows.map((row) => "        " + JSON.stringify(row) + ","), "      ],");
      }
    }
    lines.push("    } },");
  }
  lines.push("  ],", "};", 'if (typeof module !== "undefined") module.exports = FrostPilgrims;', "");
  files.set(path.join(scripts, "pilgrims.js"), lines.join("\n"));
  // Keep the last set in place if the encoder rejects any input. Publish
  // whole files, with the coordinate table last, for local dev sessions.
  const suffix = "." + process.pid + ".part";
  for (const [file, data] of files) fs.writeFileSync(file + suffix, data);
  for (const file of files.keys()) fs.renameSync(file + suffix, file);
}
if (require.main === module)
  (async () => {
    if (!process.argv.includes("--pack")) await bake(Array.from({ length: 12 }, (_, id) => id));
    await pack();
  })().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { layout };
