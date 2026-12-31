# the-game Workspace Layout

## Frost Harbor

The default composition root is `index.html`. Use `classic.html` for the previous game or launch Electron with `--classic`. The two pages retain independent storage. The entries stay at repository root to preserve relative paths.

| Path | Contents |
|---|---|
| `js/frost/` | Game rules, Three.js scene and models, combat effects, expedition and interface controllers |
| `js/frost/voyage.js` | Campaign progress, fleet construction, signals, observatory encounters and repeat voyage rules |
| `js/frost/coast.js`, `dragon.js`, `tide-effects.js`, `tide.js` | Northern pier, boss rig, hazard presentation and lighthouse panel |
| `js/frost/district.js`, `loot.js`, `sigils.js` | Interactive street plan, inventory receipts, medals and combat responses |
| `js/frost/music.js`, `scripts/score-frost.py` | Browser mixer and offline source for four locally bundled tracks |
| `js/frost/reports.js` | Expedition receipts, support statistics and hourly forecast display |
| `js/frost/vault.js` | Backup validation, import and one-step recovery |
| `css/frost.css`, `assets/frost/` | Responsive overlays, local art, material sheets and transparent sprite atlases |
| `vendor/three-180.min.js`, `vendor/three.LICENSE.txt` | Offline Three.js distribution and license |
| `build/frost.svg`, `scripts/build-frost-icon.js` | Original compass and browser / desktop icon generator |
| `scripts/build-frost.js` | Web distribution manifest and standalone builders for the normal and showcase campaigns |
| `scripts/capture-frost.js`, `tests/frost/campaign.js` | Live gameplay capture and reproducible campaign fixture |
| `tests/frost/` | Model, browser, portable HTML and desktop smoke tests |
| `dist/`, `artifacts/` | Ignored release outputs and verification evidence |

## Classic game


The classic state machine loads the pinned `vendor/rexstatemanagerplugin.min.js` file directly. The full Rex development collection and its optional CSV and network loaders are unused. Keep the scoped minimatch and semver overrides covered by both desktop package builds when changing electron-builder. Run `npm ci`, `npm ls --all` and `npm audit` on a fresh checkout after changing these pins.

## Detected contract

- Workspace kind: `single`
- Framework profile: `static`
- Package manager: `npm`
- Source roots: `js/`, `css/`
- Runtime targets: modern browser and Electron
- Composition roots: `index.html`, `main.js`, `preload.js`

## Canonical structure

```text
index.html              Browser entry point
main.js                 Electron main process
preload.js              Electron preload
css/                    UI styling source root
js/                     Game source root using the window.Game facade
assets/                 Runtime sprites, generated avatar layers, and source art
vendor/                 Pinned offline runtime dependencies
scripts/                Maintained verification and asset-generation automation
tests/                  Pure and Electron verification entry points
tsconfig.typecheck.json Incremental JavaScript checkJs boundary
tools/web-sop/          Pinned local workspace-governance CLI
artifacts/              Ignored generated evidence and local diagnostics
docs/                   SOP, specs, plans, migration maps, and release notes
.github/workflows/      Continuous integration
```

## Ownership boundaries

| Area | Owns | Must not contain |
|---|---|---|
| Repository root | Runtime/package composition and project metadata | One-off diagnostics, screenshots, downloaded research pages |
| `js/`, `css/` | Shipped application source | Generated test evidence |
| `assets/`, `vendor/` | Shipped offline resources and their attributable source material | Local logs or temporary extracts |
| `scripts/` | Maintained, repeatable automation | Host-specific output paths or ad hoc patch scripts |
| `tests/` | Suite entry points and test-owned support code | Generated screenshots or production assets |
| `tools/` | Pinned repository-local development tooling | Shipped game runtime dependencies |
| `artifacts/` | Reproducible local evidence | Required runtime inputs or product decisions |
| `docs/` | Durable product, architecture, test, migration, and release decisions | Generated binaries |

## Current normalization status

- The universal SOP contract (`AGENTS.md`, `.website-sop.yml`, `.sop/`, and required `docs/`) is present.
- Source roots are explicitly declared.
- `artifacts/` is the repository boundary for future local output and is ignored except for its placeholder.
- The reviewed seven-file root cleanup was executed on 2026-08-23 after reference and packaging validation.
- `.gemini/MEMORY.md` was removed from Git tracking while its local ignored copy was preserved; durable decisions remain in `docs/`.
- `web-sop` 1.0.0 is pinned as a repository-local file dependency under `tools/web-sop/`.
- Pure, real-browser, and Electron tests have separate entry points under `tests/`; the existing npm command names remain stable.
- `npm test` composes structure, provenance, generated-asset, syntax, TypeScript 7.0.2 `checkJs`/`strictNullChecks`, pure, and Electron gates. The SOP typecheck command is configured with hard enforcement and `web-sop doctor` reports no typecheck warning; the stable appearance, asset-loader, avatar-renderer, event, interaction, and state modules are included in the zero-diagnostic boundary.
- Read-only generated checks pass for 82 world entries and 1,000 avatar entries/files; generated text comparisons normalize CRLF to LF and do not rewrite `assets/` or `js/`.
- Obsolete renderer backups (`js/renderer.js.backup` and `js/renderer_utf8.js`) were removed after confirming that runtime and packaging references use `js/renderer.js`; structure verification now forbids their return.
- Real-browser screenshots and diagnostics are generated only under ignored `artifacts/<date>/browser-smoke/` directories.
- Windows candidates and their ASAR/runtime evidence are generated under ignored `artifacts/<date>/release-candidate-*/` directories so historical `dist/` releases are never overwritten during verification.
- The performance audit found no P1/P2 issue. Telemetry and spatial furniture buckets are intentionally deferred until sustained p95 frame time exceeds 33 ms, repeated stalls exceed 100 ms, or saves approach thousands of objects.

## Rules

- Keep product and engineering decisions under `docs/`.
- Keep temporary generated output under `artifacts/`.
- Keep automation under `scripts/`.
- Keep tests separate from generated output.
- Never store secrets, credentials, or production exports.
- Do not move legacy files without an approved migration map.
- Keep the static global-module architecture unless a migration plan exists.
- Keep browser and Electron composition roots at repository root until packaging and loading references change together.

### Frost Harbor extensions

| Owner | Responsibility |
|---|---|
| `js/frost/records.js`, `archives.js` | Local writer ownership and backup history |
| `fieldbook.js`, `leaves.js` | Player guidance and contextual objectives |
| `postroad.js`, `wayline.js`, `caravan.js`, `roadborn.js` | Cargo choices, routes, ambush tactics and settlement |
| `canto.js`, `bindings.js`, `rorqual.js`, `homewater.js` | Polar combat, lighting, articulated whale and closing film |
| `parley.js`, `conversation.js`, `face-to-face.js`, `visage.js`, `tributes.js` | Street decisions, portrait rig and memorial lights |
| `seasonal.js`, `harborlife.js`, `tideworks.js` | City calendar, ship movements and canal works |
| `fittings.js`, `livery.js`, `gadgets.js`, `hallmark.js` | Equipment comparisons, appearance, devices and selected drops |
| `lighting.js`, `paving.js`, `loadpath.js` | Render passes, close terrain and impact transfer |
| `kindling.js`, `waylight.js`, `threshold.js` | Mainland objectives, live lights, portal mementos and chapter plates |
| `topple.js`, `topple-art.js` | Armour supports, ballistic paths and landing feedback |
| `tactics.js`, `tactics-chart.js`, `tactics-probe.js`, `tactics-rig.js`, `tactics-ui.js` | PC codex, strike previews and placement tests |
| `tests/frost/lightkeeper.js` | Reproducible ordinary campaign with weapon and travel choices |
| `tests/frost/pc-fixture.js` | Local PC browser verification with isolated storage |

The optional build-time codec in `scripts/frost-textures.js` writes disposable, source-addressed WebP files and a pixel verification report under `artifacts/texture-cache/`. `npm run build:offline` emits a separate verified folder in `artifacts/pc/` and prints its path. Keep the source PNGs and prior release folders intact.

### Mirror Hall, street planning and battlefield equipment

| Area | Responsibility |
| --- | --- |
| `js/frost/prism.js`, `facets.js`, `facet-trace.js` | Duel simulation, confirmed copies, optics and contact |
| `looking-knight.js`, `looking-cloth.js`, `looking-steel.js`, `aftercast.js`, `prism-art.js`, `meridian.js`, `mirror-court.js` | Rival, recorded player, court and lamps |
| `prism-ui.js`, `mirror-audio.js`, `mirrors.js` | Controls, cues, wearable awards and display |
| `diadem.js` | Articulated crown catches on mainland bosses |
| `glean.js`, `glean-ui.js`, `css/glean.css` | Battlefield ledger and equipment preview |
| `wardplan.js`, `district.js`, `handcarts.js`, `streetcraft.js` | Drafts, district effects and articulated dock work |
| `vespers.js`, `cloister.js`, `css/wrought.css`, `scripts/engrave-frost.js` | Mainland camera and lighting, relief atlas and desktop frame |
| `physique.js`, `foe-tailor.js`, `art.js`, `daylight.js` | Character proportions, armour silhouette, surface wear and harbor light |
| `landing.js`, `obelisk.js`, `patina.js` | Pier, local gate, highlights and worn architecture |
| `injury.js`, `css/wrought.css` | Incoming direction and desktop feedback |
| `fjord.js`, `canals.js`, `pursuit.js`, `depthpass.js`, `calving.js` | Coastal visibility, glacial shelves, projected atmospheric depth |
| `scripts/frost-troupe/`, `scripts/render-frost-troupe.js`, `pilgrims.js`, `troupe.js` | Side expedition meshes, offline pose rendering, anchors and playback |

### Standards, voyages and couriers

Simulation code in `js/frost/` includes `moot`, `streamer`, `battleflag`, `gale`, `tidewall`, `wayfire` and `tour`. The independent company and falcon loops are in `pennants`, `airmail`, `roost` and `flight-log`. The campaign-level design, equipment and race code includes `flagstaff`, `stitch`, `transposition`, `pacesetter` and `rival`. UI, stage and rig consumers live alongside them. Each local stylesheet and script has a matching manifest entry. The generated source illustrations are inventoried in [asset provenance](asset-provenance.md).

Use `tests/frost/hunt-fixture.js` and `tests/frost/tour-fixture.js` to construct consistent battle and route states. Browser fixtures share the existing private PC profile. The [capture notes](hunt-pc.md) and [desktop guide](desktop-guide.md) refer to local screenshots. Only the guide and its linked plates accompany the playable archives.

## Desktop campaign checks

`tests/frost/pc-campaign.js` groups the built PC checks for the open world, controls, equipment, town and battle orders. Run from the repository root with `npm run test:frost:pc-build`. For an existing build use `node tests/frost/pc-campaign.js orders` or list the commands with `--list`. Output lives below `artifacts/frost/pc-campaign/` in a directory named for the HTML digest. Individual browser suites save their own game screenshots under `artifacts/frost/`. These reports and private profiles stay outside the distribution.

The source checks in `test:frost:autoplay`, `test:frost:outfit` and `test:frost:supply` include simulation sweeps and the corresponding keyboard and mouse journeys. The programs ending in `-sweep.js` live with their independent fixtures. The production loader and the desktop archive contain no test scenarios. See [player controls](desktop-guide.md), [the six regions](wild-shores.md) and [model comparisons](pc-detail.md).

`npm run test:frost:desktop-orders` exercises the Electron client with a second, small focus window. Run it on an isolated desktop with a window manager. It takes focus and minimizes its own window in the course of testing. For a local build use `npm run test:frost:desktop-orders -- <path-to-our-package>/resources/app.asar`. This loads that archive in the pinned Electron runtime. Executable launch and recovery are tested separately. The transient profile and pictures stay under `artifacts/frost/desktop-orders/`.

`npm run capture:frost:orders` records an isolated first victory, the travelling team, a real drop and paired trials. It requires FFmpeg with libx264 and ffprobe on PATH. The lighter `node scripts/capture-frost-orders.js --source --stills` path writes the menus and a selection of frames without requiring an encoder. Each run gets a fresh directory under `artifacts/frost/orders-film/`. Never copy a test profile or save into a release.
