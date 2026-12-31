# the-game Release Checklist

## Frost Harbor

- Use `npm run test:frost:rescue` and `npm run test:frost:rigs` on the candidate. Check the contract costs, response to a full warehouse, single payment and the return after reloading. Confirm that the heart shows one fewer lock after each exposed limb falls. Check that both a long and a short weapon can reach it.
- Take a cargo ship through a coastal return, a guarded run and a deep-water rescue with the party active. Check F7 at the town HUD with urgent, idle and waiting ships. Verify the damage lanes with the overhead and F2 cameras.
- Finish the homeward fleet with the full campaign controls and a separate late-game fixture. Confirm that the ending is replayable, the reward cannot be claimed again, the 2D party keeps working and voyage checkpoints survive export. Test the ship and the observatory on the actual distribution.

- Capture the packaged web game in an isolated profile with `npm run capture:frost`. Review the initial game separately from the advanced test campaign. Compare boss equipment, portal previews and route transitions.

- Run `npm run sop:doctor`, then `npm run sop:check` and `npm run sop:release` with Chromium and a display. Check the current audit results independently of the historical checklist below.
- Run `npm run test:frost:portable` to exercise the bundled file over a temporary loopback server. Check local file access separately on target systems because browser policy can disable it.
- Run `npm run test:frost:showcase` to exercise the playable city tour and verify the two save slots on one origin. Keep the showcase HTML separate from the default static site.
- In the showcase guide, inspect and cancel the tier-three knight, switch, then check undo. Verify that the standard edition contains no starting profiles.
- Run `npm run test:frost:tide`. Confirm that existing plots survive, old characters can earn glass, amber telegraphs match the chart and the two reward paths settle independently. In `test:frost:showcase` confirm that exported files are isolated and the previous campaign can be restored.
- Test the original and showcase audio preferences. Confirm a district move, a cancellation and a filtered inventory lock before and after reloading. The active mark must persist and cannot be changed mid-fight.
- Review the current save through the raised city view, street, dock and whole-island cameras. Check camera limits and portrait input. Confirm that downloaded scenery matches the selected crop and lighting without HUD controls.
- Package the allowlist in `scripts/build-frost.js` for web delivery. Keep the Three.js license. Serve `index.html` at a stable HTTPS origin and keep the previous bundle available for rollback. Test that origin with `node tests/frost/browser.js <url>` using an isolated test profile. Verify accelerated graphics on the target device.
- Test unpacked desktop candidates using `node tests/frost/electron.js <executable>`. The Windows installer lifecycle below tests the classic journey through `--classic`. Retest Frost Harbor on Windows before distributing a Windows build. Resolve the repository license conflict documented in `docs/asset-provenance.md` before public distribution.

- Check the empty port and return from the Esc menu with `npm run test:frost:arrival`. Compare first entry and repeat launch. Confirm the downloaded portrait, import preview, first arrival with a transferred save and cancelled draft. Confirm the voyage clock only starts after the player departs the first pier.

## Classic game history


## Automated gates

- [x] `npm run sop:doctor` runs from the pinned local `web-sop` 1.0.0 tool with the configured hard typecheck gate and no typecheck warning.
- [x] `npm test` passes in a GUI-capable Windows session, including structure, provenance, generated-asset, syntax, TypeScript 7.0.2 `checkJs`/`strictNullChecks`, pure, and deterministic software-rendered Electron integration; the no-display command sandbox is not a valid Electron host.
- [x] Pure/data and Electron gates are independently runnable through `npm run test:pure` and `npm run test:electron`.
- [x] `npm run test:browser` passes in installed Chrome with desktop/mobile creation and gameplay, modal isolation, responsive HUD, and renderer-loss recovery.
- [x] `npm audit --audit-level=high --registry=https://registry.npmjs.org` reports zero vulnerabilities.
- [x] `npm run sop:check` passes in fast mode without skipped runtime coverage or typecheck warnings in a GUI-capable Windows session.
- [x] `npm run verify:generated` passes in read-only mode for 82 world entries and 1,000 avatar entries backed by 1,000 PNG files; CRLF-normalized generated text matches the checked-in catalogs.
- [x] Performance audit found no P1/P2 issue; telemetry and spatial furniture buckets are deferred unless sustained frame-time p95 exceeds 33 ms, repeated stalls exceed 100 ms, or saves approach thousands of objects.
- [x] `git diff --check` passes for the current source set.
- [x] Static package contract passes through `npm run build:verify`; product identity and runtime file globs are valid.
- [x] Rebuilt an isolated Windows candidate and verified its sibling unpacked payload through menu → create → render → save → reload → Load World with external host resolution blocked; clean-host install/launch/uninstall is verified separately below.
- [x] GitHub `windows-latest` run [34284635811](https://github.com/silverlion2/simlife/actions/runs/34284635811) installed the NSIS candidate for the current user, launched the installed executable through the offline save/load journey, then silently uninstalled it with install-directory, shortcut, and both exact HKCU registry-key cleanups recorded in uploaded JSON.
- [ ] Resolve the repository license mismatch (ISC in `package.json`, MIT in README, no root `LICENSE`) through an owner decision.

## Human verification

- [x] Critical journeys verified
- [x] Loading, empty, error, success, and partial states verified through the real-browser empty/recovery checks and the 2026-08-24 30-state Electron visual capture
- [x] Mobile and desktop layouts verified
- [x] Electron desktop install/launch re-verified on a separate clean GitHub `windows-latest` runner; this is automated clean-runner evidence, not a signed/public production install.
- [x] Packaged Electron launch verified with Chromium external host resolution blocked; the page issued zero HTTP(S) requests
- [x] New Roots campaign advances and rewards only once
- [x] Event and pause surfaces preserve speed, isolate underlying input, focus their primary action, and restore the UI in real Chrome
- [x] Active-slot autosave, page-hide/background save, manual save, and transaction rollback are covered by pure/browser tests
- [x] Full keyboard controls and persisted settings re-verified against the exact packaged candidate in fresh isolated Electron profiles and from the installed executable on a clean Windows CI runner
- [x] Existing save migration verified
- [x] Mobile-sized HUD screenshot reviewed
- [x] Desktop gameplay and pause-shell screenshots reviewed
- [x] Character creation preview shows the selected layered avatar clearly
- [x] Initial desktop camera makes the starter home the dominant playfield subject
- [x] Bright storybook palette is consistent across menu, creator, gameplay HUD, and pause
- [x] Every engine panel, modal, notification, announcer, interaction wheel, and placement state uses the shared semantic palette
- [x] `npm run test:visual` recaptured all 30 desktop/mobile and transient Electron states; no page/console errors or temporary process/profile residue remained
- [x] Camera centers correctly at responsive zoom levels and the starter landscaping remains visible around the HUD
- [x] Expanded 130-texture world bundle and 32 distinct household sprites verified by assets/pure checks and fresh desktop/mobile Chrome screenshots
- [x] Current-candidate rollback cleanup verified by uninstalling it and checking the install directory, executable, uninstaller, shortcuts, uninstall entry, install metadata entry, and both recorded HKCU keys are absent.
- [ ] Previous known-good rollback artifact selected and installed; this remains a publication-time owner/release-manager step.
- [ ] Production smoke test completed if a hosted build is released

## Release record

Record version, owner, timestamp, artifact path or PR URL, evidence, and rollback version.

- Status: release preparation with automated clean-host install/launch/uninstall technically verified; not approved for public distribution until owner/legal, trusted signing, previous-artifact rollback, and production-smoke gates close
- Version: 2.0.0
- Owner: SimLife Team
- Verified: 2026-09-09 Asia/Shanghai
- Historical local candidate: `artifacts/2026-08-24/release-candidate-continuation/SimLife-Hearthbyte-2.0.0-Setup.exe` (119,851,211 bytes, x64 NSIS)
- SHA-256: `0815E6CCFE95D6ACCB046CC5E8F6030163744C5AE83C069F675FF2D524F2584F`
- Package evidence: `npm run verify:artifact -- artifacts/2026-08-24/release-candidate-continuation` passed with a 27,969,657-byte ASAR, 1,144 entries, zero forbidden/source-only entries, and zero remote runtime dependencies. Windows Authenticode reports `NotSigned`.
- Runtime evidence: both `npm run verify:artifact-runtime -- artifacts/2026-08-24/release-candidate-continuation` and its explicit `--software-rendering` fallback passed against this exact candidate using isolated profiles and blocked external host resolution. In addition to create/save/reload/load, the gate verified speed keys 1/2/3, Space, B/J, Q, L, WASD/arrows, C/Home, Escape pause isolation/focus, and five persisted settings with localStorage, body-class, and control rehydration. Both paths rendered 41/41 furniture sprites and 130/130 assets with one canvas, zero page/console errors, and zero HTTP(S) requests. The production-default path kept `rendererOverride: null`; only software mode applied the Canvas override, and each mode retains a separate smoke screenshot. All test-owned processes and temporary profiles were removed after completion.
- Visual evidence: `artifacts/2026-08-24/visual-review-continuation-polished/` contains 30 reviewed PNG states (15,757,706 bytes) including mobile creation, every major panel, runtime recovery states, events, pause, placement, and responsive gameplay.
- Previous candidate: `artifacts/2026-08-24/release-candidate-final/SimLife-Hearthbyte-2.0.0-Setup.exe`, SHA-256 `C521B625927F8883DB4BE8B428302F10A9E4C22171958375F44B7AE98D2EA183`, remains preserved as prior evidence and was not overwritten.
- Historical artifact: `dist/SimLife-Hearthbyte-2.0.0-Setup.exe`, SHA-256 `845104626FADA875E974C8F66FFDB74F06E848AFF17FFFD88860D2EB5B70C4F4`, remains the 2026-08-07 build and was not overwritten.
- Distribution hold: apply a trusted Windows code-signing certificate before broad public distribution. Configure `SIMLIFE_STEAM_APP_ID` only for a Steam-specific build.
- Rollback version: set at publication time.
- Initial installer lifecycle evidence: run [34284635811](https://github.com/silverlion2/simlife/actions/runs/34284635811), artifact `simlife-windows-release-candidate` (artifact ID `10079081661`). Candidate SHA-256 `F5F1A302BA6804D705E903793045546E1FB1E12A9C958D1836C1CBD024512657`; 118,292,105-byte installer; 26,365,693-byte ASAR with 1,108 entries, zero forbidden entries, and zero remote runtime dependencies. The lifecycle report recorded installed footprint/runtime/cleanup success and intentionally recorded `previousArtifactInstallAttempted: false` and `productionRollbackClaim: false`.
- Final commit evidence: commit `ddc1f078aee987db894b6c982d0a023eca89294e`, run [34285288606](https://github.com/silverlion2/simlife/actions/runs/34285288606), artifact `simlife-windows-release-candidate` (artifact ID `10079307400`). Candidate SHA-256 `9961969987D48A8EACAFC9CFC1DBA21AC3BF6E8D970EA1574039EEEA51BA814C`; both `quality` and `windows-package` passed. The installed footprint and runtime passed; `cleanupVerified: true` covers the install directory, executable, uninstaller, shortcuts, uninstall entry, install metadata entry, and both recorded HKCU keys. Authenticode measurement was explicitly unavailable (`measurementAvailable: false`, `returnedSignatures: 0`, status `Unknown`), so `signingGateSatisfied: false`. This is not license, previous-artifact rollback, production-smoke, or public-release approval.

## Desktop candidate packaging

1. Run the PC browser journey with `npm run test:frost:desktop`. Confirm a trial appearance cannot overwrite gear, provisions survive practice, helmet, weapon and inscription saves reopen, Esc and blur interrupt charges, and the hotkeys change with bindings.
2. Run `python3 scripts/package-frost.py` for the current Linux or Windows x64 host, or pass `linux windows` to request both. Building Windows from Linux requires an available Electron Builder Windows toolchain. `FROST_WINDOWS_ELECTRON` may point to a local extracted copy of the matching official Windows Electron distribution. The script stages a fresh candidate under `artifacts/pc`, disables publication, verifies the packaged resources against the checkout, then verifies file contents inside each archive. It reads the version table of `FrostHarbor.exe` and compares all seven embedded compass images against `build/frost.ico`. Keep the original application name in `app.asar` so the existing profile remains available. Add `--archives-only` to build in a temporary directory and keep just the resulting archives and checksum file.
   - On a fresh checkout the script asks the pinned Electron package for its host runtime on first use. A prepopulated Electron cache works offline. Explicit `FROST_LINUX_ELECTRON` and `FROST_WINDOWS_ELECTRON` directories take precedence and must contain the matching version.
   - Run `python3 tests/frost/archives.py` to check Unicode paths, metadata, executable bits, timestamp bounds and symlink rejection without starting the game.
   - Archive timestamps default to the checked-out commit time in UTC. Set `SOURCE_DATE_EPOCH` in seconds for a build from an exported source tree. Without Git or an explicit value, the script uses the modification time of `package.json`. Compare both archive checksums across two clean runs with the same source, runtimes, tools and timestamp.
3. Exercise the extracted client using `node tests/frost/electron.js <executable>` on the target OS. A Windows build on a Linux runner can verify archive structure and binary contents only. Signing, installation and launch on a native Windows host remain separate release checks. Compare checksums with the approved candidate before any transfer.
4. With a test profile, run `node tests/frost/electron.js <executable> --recovery`. This launches a second copy and exercises forced renderer loss on the disposable profile. Check that the existing window regains focus and the saved party is still available when the port reopens.

### When publishing a GitHub PC prerelease

1. Test a fresh download of the offline tag archive. Match all entries to the clean build, verify the included checksums, then run the offline directory tests in the test matrix.
2. For native packages stored in Git LFS, download both objects to an empty LFS cache and compare their SHA-256 values with the published file. Link directly to the two files. GitHub's automatic source archives can contain LFS pointers.
3. Review the release body and branch README from a second computer. They should agree on the known-good offline ZIP and list the entry files, save transfer steps, signature state and platforms actually exercised. Keep the previous version available. In case of regression, mark the affected release, point players to the previous verified version and preserve their exported saves. Never replace published tags.

### PC expansion verification

- Run `npm run test:frost:lights` and `node tests/frost/threshold-layout.js --source`. On a fresh profile, confirm level one, no upgrades, no trophies, and both travel choices. On a legacy save, check direct fights and the unearned lamp displays.
- Visit the forge with a resource shortage, keep a button selected and receive a shipment. Check the transition to a reachable next rank, a workshop cap and an older item above that cap. Use `node tests/frost/smithy-browser.js --source`.
- Use Y to pick a risky standing position and scrub the sweep with both mouse and keyboard. Check the first contact, recommended position and return to the same game. Compare regular and reduced camera feedback at a mainland lord's fall.

- Rebuild from the manifest, run `npm run test:frost:streets`, `npm run test:frost:depot`, `npm run test:frost:canto`, `npm run test:frost:records` and the isolated combat rig suites. Retest normal difficulty using earned equipment and both presentation modes. Record separate results for simulated battles, hands-on input, packaged web files and native executables.
- Review the downloadable manifest for excluded source-only material and developer-only builds. Begin an ordinary new campaign on clean storage. Check timestamped backups, cross-profile rejection and recovery after interruption. Preserve links to earlier releases for rollback and use a separate release tag for each tested build.

- Compare a fresh mainland battle, a late duel and a city walk at both compact and wide desktop sizes. Inspect helmet scale, waist, grounded feet, the sword hand and shield at contact. Test combat picking after switching cameras.
- Inspect a drop, compare the same slot, mark it, walk to it and verify the actual bag or salvage outcome. Close and reopen the game to check filters and earned ornaments. Review a draft in town and discard it. Compare inventory, routes and buildings before and after.
- Run the mirror, optics, loot, photography and district checks listed in the test matrix before packaging. Reopen the portable build without a connection. Compare a fresh save with an imported campaign and verify a safe exit back to town.

### 东码头、英雄与远征

1. 将身形、武器、装备图片、横版人物和姿势表作为同一批校验。改动城镇的镜头和静态物件后，运行 `npm run build:frost:harbor` 重新渲染主城，并一并检查 `harbor-pass.js`、水面和城门标签。
2. 在空档验证出发按钮、拖动旋转、步行、长弓、战场拾遗和受击方向。另开一个旧档核对武器外观、关卡和已建地块，导出时保留原名。
3. 从解压后的离线文件夹复测，断开外网后查看英雄、城门星盘和横版小队。若场景出现黑屏、贴图缺失或存档校验失败，停止发布。回到上一个已验证的压缩包，保留原存档和手动导出的备份。

### 归航之夜的电脑压缩包

- 在新目录验证 `FrostHarbor.exe` 和 Linux 的 `./FrostHarbor`，比对 `app.asar` 内的包名、版本、入口和资源。两个压缩包都有 `START-HERE.txt`，离线网页目录有「开始游戏.txt」与「电脑操作指南.md」。
- 在隔离的用户配置中打开最终压缩包。确认东码头由一级开始，双窗口不会争写，关闭重开可继续，JSON 导出后能在第二个配置中预览和恢复。
- 更新下载页时核对每个链接、文件长度和校验表。注明签名情况，区分已在本机运行的版本和仅完成文件核验的平台。

对每个解压目录执行 `node tests/frost/portable-guide.js <目录>`，另用 `--electron` 在本地文件环境复查。保留根目录的 `FrostHarbor-Guide.html` 和 `screenshots/`。离线网页的 `SHA256SUMS.txt` 应包括指南和全部配图。

### 铁门之冬 v2.1.0

- 保留 `simlife.frost.v1` 存储位和原来的客户端配置目录。旧档不会追收粮食、军饷或征用工人。升级前在原目录导出进度，旧存档放在独立位置。回退时使用 v2.0.0 和升级前的 JSON。旧版无法读取新建筑。
- 从上一版离线包通过游戏界面导出一级角色，另用已通关的港城存档做预览、取消、确认和重开。分别验证网页版和客户端。检查旧建筑、装备、队伍和远征收益，额外查看新签仓令、手动调拨、入夜与搬迁是否一致。
- 以干净源码执行发布检查。核对南堤按 Y、P、F5 和 J 的相机、视野与物资。核对每个压缩包的图文手册与标题，验证离线分包能按字节重建游戏文件，分别记录 Windows 结构检查与本地可实际运行的平台。

### 黑帆劫粮 v2.2.0

- 使用上版的换机流程，从 v2.1.0 的港城和一级角色导出 JSON。新目录导入后检查仓库库存、远征、装备外观与守仓资格。回退用 v2.1.0 和升级前的原始备份，已记录巷战的存档可能无法在旧版打开。
- 用战书测试缺仓、停工、调粮和换岗。亲自守仓通过一场，核对 F9 和轮值页，戴上战徽后导出再导入。确认旧有的外闸、潮线之围与铁门之冬仍能进入。
- 核对游戏、离线手册和电脑包的版本号。分别记录 Windows 文件校验和 Linux 客户端启动的结果。用 GitHub 回读文件重新核对每份散列、开始页和手册照片，保留之前的版本链接。
- 从未施工的图纸按 B 往返核价，再从实建街区按 B。检查未扣料的射界只能用于勘查，出战要有在岗弩卫。经典版另验暂停存读档。
- 旧版存档读入后，先不签新令，核对城内两岸的旧配给。再执行两岸同粮、切换军饷，沿逐户粮历的门牌回街道。超过船额先取消再确认。回到存档管理导出后，用新目录检查实账、剩粮及停工状态。
- 在图文手册点查粮历，确认离线能放大每户日历。看一辆运麦车和一辆运面包车，检查粮摊的实际份量与上一夜迁居。

## Architectural workshop on PC

- Verify both new and migrated campaigns, switching modes, levels, finishes, protected resident inventories and the gallery in a previous profile.
- Run the studio desktop suite, the first-night test on an unpacked offline folder, and a full release gate on a clean source snapshot.
- Review the F6 and N controls, paid U progression, public source link, desktop guides and screenshots at the release commit.
- Retain the previous release and export an independent save before switching versions. A previous client cannot read every new district type.

### Sword and footwork

- Run the motion, troupe, rig and arrival checks in the [test matrix](test-matrix.md). In the practice room, step away from the target, turn to attack without aiming, then inspect a hit and a shield block with F3. See the [capture notes](motion-pc.md).
- Unpack the previous release into a separate folder. Export a campaign there. Try cancellation, confirm the import into a clean profile and reopen it from the new build. Keep that export and the previous tag for rollback.
- Check the distribution links and hashes after downloading. Run the unpacked build offline on a desktop, including a 3D encounter while a 2D party progresses. State which native packages have been executed on their target OS.

## Combat motion update

- Compare field motion with 2.3 at normal speed on identical inputs. Inspect slow samples for skating, abrupt pose resets, detached grips and contact errors. Check the low motion settings and seekable playback.
- Keep the previous source and downloadable tags intact. Recheck the clean desktop source, offline archive and native packages. Confirm migration with a 2.3 campaign before announcing the binaries.

## 旗起霜港 · PC

- Run `npm run test:frost:hunt` and check the [scenario matrix](test-matrix.md#旗起霜港). Start a new campaign, import a previous campaign and redeem a voucher after a save and reload. Verify the tower design, the city economy and the existing equipment.
- Check that a partly fulfilled court order survives a headland win. Test both direct entry and the fourth leg of a voyage. Each must grant its boss piece. The next true court victory must still fulfill the order.
- Check 960 × 600 and 1600 × 900. Run the keyboard-only cape entry after changing a skill. Test an untaught C command with ice armour to verify the message does not cover the lantern row. Compare battle, portrait and embroidered material. Confirm replay drills do not issue courier rewards.
- Run the two SOP gates with the production manifest on a clean source candidate. Compare reconstructed offline output and the native archives. Check the guide's local images and the old campaign at the point of import and on next start.
- After publishing, compare the offline archive file by file with the staged tree and verify the two LFS object IDs, checksums, release tag and source revision. Describe platform execution separately from archive inspection.

## PC · Reach, orders and storage

- Exercise the town journal before finding spare gear and again after the first victory. Check the weapon comparison, automatic outfit, manual override and exact item identities. Enter and leave the two comparison stages repeatedly.
- Rehearse an ordinary encounter and cancel. Set a target, opt into a series and check both storage choices separately. Interrupt an order by mouse and keyboard, then inspect the fight report and reload. No pending attack or pending transfer may survive a reload.
- Run `npm run test:frost:desktop-orders` on a desktop with a window manager. Check the held countdown after switching windows, one explicitly permitted visible order, minimized time, three results and a clean next order. Repeat against the freshly packaged `resources/app.asar`.
- Travel through six destinations. Edit the district, check a quote, dispatch the independent team, leave for a battle, restore the plan and undo a suggestion. Confirm that planning did not charge anything twice.
- Build one clean PC candidate. Run the two SOP gates and the grouped desktop checks. Inspect logs for interrupted tests, elapsed time and build changes. Package only the campaign, its locally referenced resources, the desktop help and required license files. Verify the shared directions in `scripts/handbook/start.txt` in both formats.
- Validate the published archive against its file manifest and the PC branch against the source revision. Verify both native archives against their own checksums, disclose unsigned binaries and distinguish Windows file checks from Linux runtime tests. For rollback retain the previous tagged downloads, an exported pre-upgrade save and the previous program directory.
