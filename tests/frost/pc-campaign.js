"use strict";
// Run PC flows against a single built campaign, with the same executable
// and a fresh, isolated browser profile per case. Do not patch the HTML or
// include the seeded showcase in this suite.
const fs = require("node:fs");
const { createHash } = require("node:crypto");
const { spawnSync } = require("node:child_process");
const { join, resolve } = require("node:path");
const { performance } = require("node:perf_hooks");

const root = resolve(__dirname, "../..");
const bundle = join(root, "dist", "FrostHarbor.html");
const pair = (...names) => names.flatMap((name) => [[name], [name, "--wide"]]);
const groups = {
  reach: pair(
    "roam-browser",
    "estuary-browser",
    "fishmarket-browser",
    "kites-browser",
    "reach-layout",
    "waypost-browser",
    "northgate-browser",
    "return-journey",
    "packtrain-browser",
    "storm-browser",
    "tack-browser",
    "mosaic-browser",
    "faience-browser",
    "lodge-browser",
    "fieldbook-browser",
    "gallery-browser",
    "folio-browser",
    "hearth-browser",
    "dial-browser"
  ),
  controls: [["pc-chords"], ["landing-browser"], ["witness-browser"]],
  equipment: pair("sparring-browser", "auto-kit-browser", "outfit-order-browser"),
  town: pair("foot-plan-browser", "quay-works-browser", "requisition-browser", "quay-draft-browser"),
  orders: [
    ...pair("auto-battle-browser", "sorties-browser"),
    ["sorties-browser", "--chest"],
    ...pair("departures-browser", "spectator-browser", "rehearsal-browser"),
  ],
};

function digest() {
  if (!fs.existsSync(bundle)) throw new Error("Build the campaign with npm run build:web first.");
  return createHash("sha256").update(fs.readFileSync(bundle)).digest("hex");
}

function run(argv) {
  const usage = "node tests/frost/pc-campaign.js [--list] [" + Object.keys(groups).join(" ") + "]";
  const list = argv.includes("--list");
  const names = argv.filter((x) => x !== "--list");
  if (names.some((name) => !Object.hasOwn(groups, name)) || new Set(names).size !== names.length)
    throw new Error(usage);
  const tasks = Object.entries(groups)
    .filter(([group]) => !names.length || names.includes(group))
    .flatMap(([group, cases]) => cases.map(([test, ...args]) => ({ group, test, args })));
  for (const { test } of tasks)
    if (!fs.existsSync(join(__dirname, test + ".js"))) throw new Error("Missing test " + test);
  if (list) {
    for (const { test, args } of tasks)
      console.log(["node", "tests/frost/" + test + ".js", ...args].join(" "));
    return;
  }
  const sha256 = digest();
  const dir = join(root, "artifacts", "frost", "pc-campaign", sha256.slice(0, 16));
  fs.mkdirSync(dir, { recursive: true });
  const folder = fs.mkdtempSync(join(dir, "run-"));
  const output = join(folder, "report.json");
  console.log("PC campaign", sha256, output);
  const report = {
    sha256,
    node: process.version,
    platform: process.platform,
    started: new Date().toISOString(),
    total: tasks.length,
    results: [],
  };
  const write = () => fs.writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
  const started = performance.now();
  write();
  for (const [i, { group, test, args }] of tasks.entries()) {
    const log = [test, ...args].join("") + ".log";
    const path = join(folder, log);
    const fd = fs.openSync(path, "w");
    const t = performance.now();
    let result;
    try {
      console.log("[" + (i + 1) + "/" + tasks.length + "]", group, test, ...args);
      result = spawnSync(process.execPath, [join(__dirname, test + ".js"), ...args], {
        cwd: root,
        stdio: ["ignore", fd, fd],
      });
    } finally {
      fs.closeSync(fd);
    }
    const ok = !result.error && result.status === 0;
    const ms = Math.round(performance.now() - t);
    const item = {
      group,
      test,
      args,
      log,
      ms,
      ok,
      status: result.status,
      signal: result.signal,
      error: result.error?.message,
    };
    report.results.push(item);
    write();
    console.log(ok ? "PASS" : "FAIL", log, ms + " ms");
    if (!ok) {
      console.error(item.error || item.signal || fs.readFileSync(path, "utf8").slice(-1200));
      if (result.error || result.signal) break;
    }
  }
  report.elapsedMs = Math.round(performance.now() - started);
  report.unchanged = digest() === sha256;
  const passed = report.results.filter((x) => x.ok).length;
  const failures = report.results.filter((x) => !x.ok).map((x) => x.log);
  report.ok = passed === tasks.length && report.unchanged;
  write();
  console.log("Suite", passed + "/" + tasks.length, report.elapsedMs + " ms", failures);
  if (!report.unchanged)
    console.error("The build changed during the suite. Check the new build separately.");
  if (!report.ok) process.exitCode = 1;
}

run(process.argv.slice(2));
