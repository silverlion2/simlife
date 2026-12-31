"use strict";
// Capture an ordinary first victory, the live 2D team, the goal receipt
// and a real fitting. The recorder is only injected into a private test
// profile, never into the campaign. It schedules the game's sound effects
// against its game clock rather than the host's screenshot throughput.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const F = require("../js/frost/model");
const desktop = require("../tests/frost/pc-fixture");
const stills = process.argv.includes("--stills");
const width = stills ? 960 : 1440,
  height = (width * 9) / 16;
const fps = 30,
  until = fps * 54,
  each = stills ? fps : 1,
  rate = 48000;
const root = path.join(__dirname, "../artifacts/frost/orders-film");
fs.mkdirSync(root, { recursive: true });
const folder = fs.mkdtempSync(path.join(root, "take-"));
console.log("Capture directory", folder);
function run(program, args) {
  const p = spawnSync(program, args, { encoding: "utf8", maxBuffer: 1024 * 1024 * 8 });
  if (p.error) throw p.error;
  if (p.status !== 0) throw new Error(program + " failed: " + p.stderr.slice(-1000));
  return p.stdout;
}
if (!stills) {
  if (!run("ffmpeg", ["-hide_banner", "-encoders"]).includes("libx264"))
    throw new Error("Use FFmpeg with libx264, or run with --stills.");
  run("ffprobe", ["-version"]);
}
function rig({ fps, rate }) {
  const raf = requestAnimationFrame.bind(window),
    date = Date.now.bind(Date),
    real = performance.now.bind(performance);
  const watch = { active: false, now: -1, start: 0, t: 0, effects: null, frames: 0, last: -1, frame: null };
  window.record = watch;
  const time = () => (watch.active ? watch.now : real());
  Date.now = () => (watch.active ? Math.floor(watch.start + watch.t * 1000) : date());
  Object.defineProperty(performance, "now", { value: time, configurable: true });
  window.requestAnimationFrame = (fn) => {
    if (fn.name === "frame" && String(fn).includes("FrostCadence.run")) {
      watch.seen = true;
      if (watch.active) {
        watch.frame = fn;
        return 0;
      }
      return raf((now) => {
        watch.last = now;
        if (watch.active) watch.frame = fn;
        else fn(now);
      });
    }
    return raf(fn);
  };
  watch.go = () => {
    if (!watch.seen || watch.last < 0) throw Error("missing main RAF");
    watch.start = date();
    watch.now = watch.last;
    watch.t = 0;
    watch.active = true;
    return new Promise((resolve) => raf(() => raf(() => resolve(!!watch.frame))));
  };
  // Keep the game's own mix graph. Place every original sound at its
  // animation-frame timestamp. The game settings disable the music.
  window.AudioContext = function () {
    const a = new OfflineAudioContext(2, rate * 80, rate);
    watch.effects = a;
    for (const k of ["suspend", "resume", "close"])
      Object.defineProperty(a, k, { value: () => Promise.resolve(), configurable: true });
    Object.defineProperty(a, "currentTime", {
      get: () => (watch.active ? watch.t : 0),
      configurable: true,
    });
    Object.defineProperty(a, "state", { get: () => "running", configurable: true });
    return a;
  };
  watch.bounce = async () => {
    const a = watch.effects;
    if (!a) throw Error("no effects context");
    for (const k of ["state", "currentTime", "suspend", "resume", "close"]) delete a[k];
    watch.buffer = await a.startRendering();
    return watch.buffer.duration;
  };
  watch.pcm = (start, end) => {
    const bytes = new Uint8Array((end - start) * 4);
    const dv = new DataView(bytes.buffer);
    for (let i = 0; i < 2; i++) {
      const f = watch.buffer.getChannelData(i);
      for (let n = 0; n < end - start; n++)
        dv.setInt16(
          4 * n + i * 2,
          Math.min(32767, Math.max(-32768, Math.round(f[start + n] * 32767))),
          true
        );
    }
    let s = "";
    for (let n = 0; n < bytes.length; n += 12000) s += String.fromCharCode(...bytes.subarray(n, n + 12000));
    return btoa(s);
  };
  watch.advance = () => {
    const prev = watch.t;
    watch.t = ++watch.frames / fps;
    watch.now += 1000 * (watch.t - prev);
    const f = watch.frame;
    watch.frame = null;
    if (!f) throw Error("lost RAF");
    f(watch.now);
    const $ = (q) => document.querySelector(q),
      visible = (q) => !!$(q)?.getBoundingClientRect().width;
    return {
      screen: !$("#veil").hidden ? $("#window").dataset.page : "",
      transition: !$("#transition").hidden,
      boss: visible("#bossMeter"),
      lens: $("#watchLens")?.textContent,
      hud: visible("#autoBattle") || visible("#watchDesk"),
      order: $("#battleOrder")?.textContent || "",
      active: $("#autoBattle")?.getAttribute("aria-pressed"),
      stage: $("#battlePlan b")?.textContent,
      receipt: $("#srReceipt")?.dataset.reason,
      mini: visible("#mini"),
      mode: $("#game").className,
      step: watch.frames,
      elapsed: watch.t,
      time: watch.now,
    };
  };
}
let timeline;
desktop(
  "orders-film",
  async ({ origin, open, ready, saved, key, check, act }) => {
    const p = await open(undefined, "empty");
    p.on("pageerror", (e) => console.log("page:", e.message));
    const s = F.initial(Date.now());
    s.sound = true;
    s.music = 0;
    await p.evaluate(
      ({ s, key, quality }) => {
        localStorage.setItem(key, JSON.stringify(s));
        localStorage.setItem("frost.quality", quality);
        localStorage.setItem("frost.tutorial", "true");
      },
      { s, key, quality: stills ? "fast" : "fine" }
    );
    await p.addInitScript(rig, { fps, rate });
    const tracks = [];
    p.on("request", (r) => {
      if (/\.mp3/i.test(r.url())) tracks.push(r.url().split("/").at(-1));
    });
    await p.goto(origin);
    await ready(p);
    await p.mouse.move(width - 5, height - 2);
    assert(await p.evaluate(() => record.go()));
    const step = () => p.evaluate(() => record.advance());
    const press = (k) => p.keyboard.press(k);
    const hit = (k) => act(p, k);
    const snap = async (label) => {
      await p.screenshot({ path: path.join(folder, label + ".png") });
      check();
      console.log("captured", label);
    };
    const log = [],
      out = path.join(folder, "frame");

    const stage = async (k, ticks = 1) => {
      for (let i = 0; i < ticks; i++) await step();
      if (k) await snap(k);
    };
    await press("m");
    await stage("harbor", 2);
    await press("y");
    await press("F10");
    await stage("open");
    await press("c");
    await stage("proof", 4);
    assert.equal(await p.locator('.rh-test[data-state="ready"]').count(), 1);
    await press("y");
    await step();
    const chosen = await p.locator('[data-act^="abMode:"][aria-pressed="true"]').getAttribute("data-act");
    const mode = Number(chosen.split(":")[1]);
    assert(mode >= 0 && mode < 4);
    await press("r");
    await press("3");
    await hit("abQuality:2");
    await hit("abSlot:0");
    await hit("abStore");
    await stage("goal");
    await press("F7");
    let visible = false,
      j = 0,
      fight = 0,
      last = "",
      switched = false,
      boss = -1,
      first = -1;
    const trace = (label, row) =>
      console.log(j, label, Math.round(row.elapsed * 1000), row.order, row.active, row.screen, row.mini);
    const img = async (index) => {
      const b = await p.screenshot({ type: "jpeg", quality: 96 });
      fs.writeFileSync(out + "-" + String(index).padStart(4, "0") + ".jpg", b);
      check();
    };
    for (; j < until; j++) {
      const row = await step();
      const color = row.order + " " + row.stage + " " + row.screen + " " + row.receipt;
      log.push(row);
      if (color !== last || j % 75 === 0) trace("event", row);
      last = color;
      if (row.hud && row.active === "true" && !visible && !row.transition) {
        visible = true;
        first = j;
      }
      if (visible && !row.transition && !row.screen) fight++;
      if (visible && j - first === Math.floor(fps * 0.6) && !row.mini) await press("Backquote");
      if (visible && row.boss && boss < 0) {
        boss = j;
        trace("boss", row);
      }
      if (!switched && visible && row.lens === "近身") {
        switched = true;
        trace("close", row);
      }
      if (j % each === 0 || row.receipt) await img(j);
      if (row.receipt) {
        await snap("prize");
        break;
      }
    }
    fs.writeFileSync(path.join(folder, "timeline.json"), JSON.stringify(log));
    const a = await saved(p);
    fs.writeFileSync(
      path.join(folder, "summary.json"),
      JSON.stringify(
        { width, height, fps, first, boss, j, fight, tracks, laps: a.laps - s.laps, rec: a.fights[0] },
        null,
        2
      )
    );
    console.log({
      width,
      height,
      fps,
      first,
      boss,
      j,
      fight,
      tracks,
      laps: a.laps - s.laps,
      orders: a.fights[0]?.orders,
    });
    assert.equal(a.music, 0);
    assert.deepEqual(tracks, []);
    assert.equal(log.at(-1)?.receipt, "goal");
    assert(log.some((row) => row.mini && row.active === "true"));
    assert(a.laps > s.laps);
    {
      const r = a.fights[0];
      assert.equal(r.zone, 0);
      assert.equal(r.orders.ms[mode], r.ms);
      assert.equal(r.orders.taken, 0);
      assert.equal(r.result, 1);
      assert(switched);
    }
    let endTime = log.at(-1).elapsed;
    let cuts, trial;
    {
      // Pause during the menus only. Battle frames are uncut.
      const add = async (n) =>
        p.evaluate(
          ({ n, fps }) => {
            const w = window.record;
            w.now += (1000 * n) / fps;
            w.frames += n;
            w.t = w.frames / fps;
            return w.t;
          },
          { n, fps }
        );
      cuts = [{ id: "prize", at: log.at(-1).elapsed }];
      let row;
      const seek = async (fn, ticks = 30) => {
        for (let j = 0; j < ticks; j++) {
          row = await step();
          if (await p.evaluate(fn)) return;
        }
        throw Error("missed " + String(fn));
      };
      await add(Math.round(2.4 * fps) - 1);
      await press("y");
      await seek(() => document.querySelector(".sp-count span")?.textContent.startsWith("已完成"));
      assert.equal(await p.locator("#sparring .sp-fixed").count(), 1);
      await snap("shortlist");
      cuts.push({ id: "shortlist", at: row.elapsed });
      await add(Math.round(2.4 * fps) - 1);
      await press("x");
      row = await step();
      await snap("select");
      cuts.push({ id: "select", at: row.elapsed });
      await add(Math.round(1.7 * fps) - 1);
      await press("Escape");
      const entry = p
        .locator("#sparring tbody tr:has(details)")
        .filter({ has: p.locator("summary").filter({ hasText: /^1　/ }) });
      await entry.locator('[data-sp^="seat:1:"]').click();
      await p.mouse.move(width - 5, height - 2);
      await press("b");
      await seek(() => document.querySelector("#sparring")?.dataset.state === "ready");
      row = await step();
      trial = { id: "trial", at: row.elapsed };
      cuts.push(trial);
      let held = await p.locator("#sparring [data-sp=play]").textContent();
      console.log("SPARRING", held);
      if (!held.includes("暂停")) await press("Space");
      for (let k = 0; k < fps * 10; k++) {
        if (k !== 0) row = await step();
        const track = await p.locator("#sparring [aria-valuenow]").last().getAttribute("aria-valuenow");
        if (k % each === 0) {
          const b = await p.screenshot({ type: "jpeg", quality: 96 });
          fs.writeFileSync(path.join(folder, "duel-" + String(k).padStart(4, "0") + ".jpg"), b);
          check();
        }
        if (k % fps === 0) console.log("duel", k, track);
        trial.end = row.elapsed;
        trial.frames = k + 1;
        if (Number(track) >= 160) break;
      }
      await snap("end");
      assert(trial.frames < fps * 10);
      assert.equal(JSON.stringify((await saved(p)).equip), JSON.stringify(a.equip));
      console.log(cuts);
      fs.writeFileSync(path.join(folder, "cuts.json"), JSON.stringify(cuts, null, 2));
      endTime = trial.end;
    }
    if (!stills) {
      await p.evaluate(() => record.bounce());
      const count = Math.round((endTime + 1.85) * rate);
      const chunks = [];
      for (let n = 0; n < count; n += rate * 2) {
        const part = await p.evaluate(([n, end]) => record.pcm(n, end), [n, Math.min(count, n + rate * 2)]);
        chunks.push(Buffer.from(part, "base64"));
      }
      fs.writeFileSync(path.join(folder, "mix.s16"), Buffer.concat(chunks));
      console.log("audio", count / rate);
      timeline = [log[first].step, first, j, cuts, trial];
    }
    check();
  },
  { width, height, timeout: 150000 }
)
  .then(() => {
    if (timeline) encode(...timeline);
  })
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });

// One frame maps to exactly 1,600 PCM samples. Menus at the front are
// held for reading. During the fight and comparison the full game rate
// and the sound graph's frame timestamps are preserved.
function encode(start, first, end, cuts, trial) {
  const opening = [
    ["harbor", 39],
    ["open", 54],
    ["proof", 75],
    ["goal", 70],
  ];
  const lead = opening.reduce((sum, [, n]) => sum + n, 0);
  const board = opening.concat([["frame", end - first, first]]);
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i],
      b = cuts[i + 1];
    board.push([a.id, Math.round((b.at - a.at) * fps)]);
  }
  board.push(["duel", trial.frames, 0], ["end", 45]);
  assert.equal(Math.round(cuts[0].at * fps), end - first + start);
  assert.equal(Math.round((trial.end - trial.at) * fps), trial.frames - 1);
  const total = board.reduce((sum, [, length]) => sum + length, 0);
  const args = ["-nostdin", "-v", "error", "-filter_complex_threads", "2"];
  const fx = [],
    streams = [];
  for (const [i, [name, n, seq]] of board.entries()) {
    assert(n > 0);
    const still = seq === undefined;
    const file = path.join(folder, name + (still ? ".png" : "-%04d.jpg"));
    args.push("-threads", "1", "-framerate", String(fps));
    if (still) args.push("-loop", "1");
    else args.push("-start_number", String(seq));
    args.push("-i", file);
    const mat = still ? "" : "in_color_matrix=bt601:";
    fx.push(
      `[${i}:v]trim=end_frame=${n},setpts=PTS-STARTPTS,scale=w=iw:h=ih:in_range=full:out_range=tv:${mat}out_color_matrix=bt709,format=yuv420p,setsar=1[s${i}]`
    );
    streams.push(`[s${i}]`);
  }
  fx.push(streams.join("") + `concat=n=${board.length}:v=1:a=0,fps=${fps}[v]`);
  const mix = path.join(folder, "mix.s16");
  const samples = rate / fps,
    tail = rate / 5;
  assert(fs.statSync(mix).size >= (start + total - lead) * samples * 4);
  args.push("-f", "s16le", "-ar", String(rate), "-ac", "2", "-i", mix);
  fx.push(
    `[${board.length}:a]atrim=start_sample=${start * samples},asetpts=PTS-STARTPTS,adelay=${lead * samples}S:all=1,apad,atrim=end_sample=${total * samples},afade=t=in:ss=0:ns=480,afade=t=out:ss=${total * samples - tail}:ns=${tail}[a]`
  );
  const target = path.join(folder, "orders.mp4");
  args.push(
    "-filter_complex",
    fx.join(";"),
    "-map",
    "[v]",
    "-map",
    "[a]",
    "-threads",
    "2",
    "-c:v",
    "libx264",
    "-preset",
    "medium",
    "-crf",
    "17",
    "-g",
    "60",
    "-pix_fmt",
    "yuv420p",
    "-color_range",
    "tv",
    "-colorspace",
    "bt709",
    "-color_primaries",
    "bt709",
    "-color_trc",
    "bt709",
    "-c:a",
    "aac",
    "-b:a",
    "160k",
    "-movflags",
    "+faststart",
    "-metadata",
    "title=烬誓 · 霜港 | 暮林连战与实物试穿",
    target
  );
  console.log("Encoding", total, "frames");
  run("ffmpeg", args);
  const {
    streams: [video, audio],
  } = JSON.parse(run("ffprobe", ["-v", "error", "-show_streams", "-of", "json", target]));
  assert.equal(video.width, width);
  assert.equal(video.height, height);
  assert.equal(video.avg_frame_rate, fps + "/1");
  assert.equal(Number(video.nb_frames), total);
  assert(Math.abs(Number(audio.duration) - total / fps) < 0.0011);
  run("ffmpeg", ["-nostdin", "-v", "error", "-xerror", "-threads", "2", "-i", target, "-f", "null", "-"]);
  console.log("Verified PC film", target, total / fps, "seconds.");
}
