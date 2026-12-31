# SimLife Architecture

## System boundary

SimLife is a static browser game that also runs inside Electron. The classic runtime loads `classic.html`, CSS, and global `window.Game` modules under `js/`. Local save data is stored in browser localStorage through `Game.State`; there is no server dependency in normal play.

## Data flows

- Classic boot: Electron/browser loads `classic.html`; guarded UI/controller initialization runs once, then `Game.Renderer` starts Phaser once and resolves a shared readiness promise.
- New game: character creation calls `Game.State.createSave`, then `Game.Main.init` starts simulation and rendering.
- Activity click: `Game.UI.startActivityFromPanel` queries the central target-aware activity contract, then calls `Game.Character.startActivity` or queues a target-preserving entry through `Game.Character.queueActivity`. Interaction and autonomy use the same contract.
- Build action: Build tab item calls `Game.UI.startBuild`, sets a build ghost in `Game.State.get().ui`, then placement calls `Game.House`.
- Save/load: `Game.State` strips transient path/UI state, validates resource/depth/map-entry and persistent-collection schemas, and commits slots/index metadata with rollback. Page hide or backgrounding performs a best-effort synchronous save of the active slot.

## Failure modes

| Dependency or component | Failure | User impact | Detection | Recovery |
|---|---|---|---|---|
| Phaser renderer | WebGL unavailable or context lost | Game is not playable | Browser/Electron smoke and blocking recovery overlay | Fall back to Canvas at boot; save and reload from the recovery dialog after context loss |
| Avatar assets | Missing layer texture | Sim appears broken | `npm test` avatar debug check | Restore generated PNG/atlas assets |
| Build placement | Invalid room/furniture target | Action fails | UI notification/manual playtest | Keep ghost active so player can retry |
| Local save | Corrupt, oversized, nested-invalid, or malformed persistent-array import | Save cannot load | Pure malformed-save suite and import error path | Reject before derived systems/rendering and leave the active slot/index intact |
| Browser storage | Storage unavailable or quota failure | Saves/settings cannot persist | Rollback and storage-failure tests | Keep in-memory play usable, report the failure, and do not leave a partial transaction |

## Security

- No authentication or remote authorization in the local game.
- Do not commit secrets or credentials.
- Imported saves are parsed locally and should fail closed on malformed data.
- Electron uses context isolation, a sandboxed renderer, no Node integration, denied child windows/navigation, and a narrow validated Steam IPC surface.

## Operations

- Development: run through Electron or static browser page.
- Verification: `npm test` runs structure, provenance, generated-asset, syntax, TypeScript, pure, and Electron gates; `npm run test:browser`, `npm run verify:artifact -- <candidate-dir>`, `npm run verify:artifact-runtime -- <candidate-dir>`, `web-sop doctor`, and `web-sop check --mode fast` cover the remaining browser, package, runtime, and SOP surfaces. The hard incremental TypeScript 7.0.2 `checkJs` gate uses `strictNullChecks` through `tsconfig.typecheck.json` and now includes the stable appearance, asset loading, avatar rendering, event, interaction, and state modules.
- Release: Electron packaging uses `npm run build:win` when a Windows build is needed. The built archive verifier inspects the actual ASAR for required runtime files, forbidden source-only material, and remote dependencies; packaged runtime smoke launches the unpacked sibling with an isolated profile and blocked external host resolution, then verifies save/load, the documented keyboard surface, pause isolation, and settings/graphics rehydration. A separate `verify:installer-lifecycle` gate is mutation-protected to GitHub Actions Windows CI: it refuses pre-existing SimLife footprints, performs a current-user silent NSIS install, passes the installed executable into the same offline runtime journey, and silently uninstalls it.
- Rollback: before publication, revert the release commit or select the previous known-good package. The automated lifecycle proves the cleanup half of rollback by removing the current candidate and checking its install directory, executable, uninstaller, shortcuts, and HKCU uninstall entry; it does not claim a previous package was reinstalled.
- CI: Linux runs SOP plus real-Chrome smoke; Windows builds an isolated NSIS candidate, verifies the actual ASAR and unpacked packaged journey, then exercises the real current-user install/launch/uninstall lifecycle. The lifecycle report and installed-runtime report/screenshot upload even when a later lifecycle stage fails.

## Workspace boundaries

- `index.html`, `main.js`, and `preload.js` are composition roots and stay at repository root because browser loading and Electron packaging reference them directly.
- `js/` and `css/` are the declared source roots. Runtime JavaScript keeps the existing `window.Game` facade until a separately approved module migration exists.
- `assets/` contains runtime art and reproducible source material; `vendor/` contains pinned offline browser dependencies. Neither directory is temporary output.
- `assets/provenance.json` separates licensed source packs, generated runtime outputs, and unresolved source-only material. Electron packaging excludes raw archives and source-only packs after generated catalogs are verified.
- `tests/pure/`, `tests/browser/`, and `tests/electron/` own the extracted verification suites. `scripts/verify-game.js` is a small compatibility launcher that preserves the previous scope-based command contract.
- `tsconfig.typecheck.json` defines the incremental JavaScript `checkJs` boundary; `scripts/generate-world-assets.js --check` and `scripts/generate-avatar-assets.js --check` are read-only consistency checks and never regenerate or overwrite committed assets.
- `artifacts/` is the ignored boundary for local screenshots, logs, reports, and other reproducible evidence. Product and engineering decisions remain in `docs/`.
- Root-level legacy utilities, downloaded research files, and duplicate renderer backups were removed through the executed migration map in `docs/improvement-proposals.md`.

## Hearthbyte Edition modules

- `Game.Campaign` owns serializable chapter progress, XP, level, rewards, and campaign-panel rendering. It reads simulation state but never owns renderer objects.
- `Game.Shell` owns the pause/settings/controls overlay, accessibility preferences, and menu input gating.
- `Game.Main` remains the simulation clock and exposes explicit speed/pause functions used by the shell.
- `Game.Renderer` owns camera zoom and presentation only. Its initial zoom is responsive, preserves mobile lot context, and does not alter simulation coordinates. Furniture sync is throttled and dirty-aware; transient emitters are destroyed after their effects finish.
- `Game.Audio` owns the master mute and volume boundary. Settings persist in localStorage and are safe when Web Audio is unavailable.

Campaign state is stored under `state.campaign`. Settings are stored under `simlife_settings_v3` because they apply across save slots. The v3 key makes the clearer, scanline-free presentation the default while retaining scanlines as an opt-in setting. Existing saves call `Game.Campaign.ensureState()` during startup and receive defaults for missing fields.

Phaser, EasyStar, NavMesh, and the rex state manager load from pinned files under `vendor/`. CDN and production `node_modules` execution are not part of the shipping boot path. Steamworks is disabled by default and only initializes when a real `SIMLIFE_STEAM_APP_ID` is supplied for a Steam-specific build.

Production Electron builds use the branded `SimLife Hearthbyte Edition` user-data directory. On first launch, `main.js` copies only the legacy profile's `Local Storage` directory when the branded profile has no local storage yet. Volatile Chromium caches are intentionally not migrated.

The shipped HTML/CSS shell has no remote runtime dependency. Preferred display fonts may be used when installed locally, but the default offline path uses the declared system font fallbacks and never imports web fonts.

## Foundation v2 boundaries

- `Game.Random` is the only source for gameplay randomness. It uses native randomness in normal play and accepts a deterministic seed in tests.
- `Game.Signals` is the event boundary for simulation-to-view notifications. Existing module facades remain compatible while new work should emit signals instead of reaching into DOM code.
- `Game.AssetManifest` defines stable domain groups and `Game.AssetLoader` owns image timeout, partial-load reporting, retry, and readiness.
- Save payloads use schema version 2. Missing versions are treated as v1 and pass through ordered, idempotent migrations that preserve unknown fields.
- `Game.UI` coordinates registered panel builders and delegated `data-action` events; panel markup contains no inline JavaScript handlers. Event, Makeover, pause, and recovery dialogs pause/isolate input and restore the exact prior speed and trigger focus.
- Phaser starts explicitly with WebGL because Phaser 4 rejects `AUTO` when a canvas is supplied, then retries with Canvas if WebGL construction fails. Loading, partial, renderer-error, and recovery states are accessible DOM overlays; error recovery pauses and inerts all underlying UI.

## World asset pipeline

- `js/assets.js` contains the original embedded world textures; generated `js/world_assets.js` extends that catalog without changing existing keys.
- `assets/custom/generated_furniture/` contains normalized 256x256 household sprites. The original 4x4 source sheet and alpha-cleaned sheet remain under `assets/custom/` for reproducibility.
- `scripts/extract-furniture-sheet.py` splits and edge-cleans the source sheet when Pillow is available. The extracted PNGs are committed, so this optional step is not required to run the game.
- `npm run generate:world` embeds the extracted household sprites plus selected directional Kenney library, dungeon, and farm assets into the offline runtime bundle.
- `npm run verify:generated` compares the generated catalogs without writing: the current checked-in output is 82 world entries and 1,000 avatar entries backed by 1,000 PNG files. The comparison normalizes CRLF to LF for generated text modules while still requiring the complete asset key/file set.
- `Game.Renderer.getFurnitureTextureReport()` exposes category-to-texture coverage for the Electron regression test.

## Performance posture

- The latest performance audit found no P1/P2 issue in the current playability and rendering paths. Long-session frame-time telemetry and spatial furniture buckets remain deferred engineering work.
- Revisit those investments if sustained frame-time p95 exceeds 33 ms, repeated stalls exceed 100 ms, or saves routinely approach thousands of objects. These are escalation thresholds, not current defects.

## Migration to Frost Harbor

Keep the classic page, globals and save namespace independently accessible at classic.html (Electron --classic). Point the original verification journeys there. The default index.html uses local scripts in js/frost. A renderer-independent model owns the town, equipment, timers and encounter rules. A Three.js scene builds modular meshes from those parameters. The side party's clock feeds a separate canvas and continues while the 3D battle runs. Only persistent progression is serialized, so reloading during combat returns to the harbor. Vendor three@0.180.0 from npm as an IIFE with esbuild@0.25.12, entry three/build/three.module.js, --bundle --minify --global-name=THREE. Keep its MIT notice alongside. The static distribution needs neither a CDN nor a backend.

The portable showcase embeds the validated campaign fixture as inert JSON. The normal game omits this payload. The showcase reads a separate save (simlife.frost.showcase.v1) and quality preference (frost.showcase.quality), adjusts the initial time to the first launch and uses the same renderer and gameplay. Reset creates a fresh copy of that profile.

### Northern pier and the breakwater

- The version 1 save keeps five stock counters, three original route indices and three original win counters. The optional `tide` object holds glass, scales, tower level, engraving level, color, dragon clears and the sea route switch. Loading an older Frost Harbor save creates empty extension fields. `Frost.route`, `World.clears` and `World.accessible` resolve both representations.
- Only `World.advance` grants side-route resources. A settlement during a live fight refreshes at most one non-stacking ward. Only a successful breakwater result grants scales. A repeated finish has no effect. The three dragon attacks share a timed hazard between model, minimap, animated rig and effects. The fan locks its direction at cast, the dive stores the knight's earlier position and the expanding wave tracks contact once.
- `coast.js` builds the beacon and the rectangular fort. The north pier uses a dedicated foundation. A level or paint change invalidates the city backdrop and the reflection. `dragon.js` deforms a continuous wing assembly, preserving contact between each digit and its skin. Software WebGL merges those parts and the animated joints into a single indexed creature mesh. `tide-effects.js` renders the warnings and shockwaves. `tide.js` updates costs without moving the inspection camera.
- `vault.js` validates a versioned JSON envelope for one campaign. Files have a 576 KiB UTF-8 limit. This includes the full locker and rolling battle receipts alongside 195 individual street and house designs. Preview and cancellation leave progress intact. Confirmation grants elapsed expedition income once, stores a single rollback copy under the same local key with a `.before-restore` suffix and replaces the active record. A stored record that could not load is preserved under `.unreadable` when the player restores a working file.

### The homeward fleet

- Keep the version 1 envelope, original storage keys and order of indexed zones and resources. A missing `saga` section is an existing character. Populate its defaults without awarding a new item or changing the clock. Validate a provided section before any save transaction.
- `voyage.js` contains pure campaign rules shared by the browser, the command-line simulation and the portable build. The world owns time, combat and reward resolution. Only victories advance a route. A partially fought encounter restarts on load. Stop at a choice between legs and save that choice independently from the active 3D scene.
- Use the same positions, widths, directions and timers for damage, ground warnings and chart projections. The clock sentinel and its defensive sentries have separate rigs and target selection. The signal is charged by the existing party clock. Opening the map or enlarging a model cannot grant another round.
- `trail.js` builds a connected graph from a seeded spanning tree and two additional links. Collision, door locks, auto-walk, the room chart and terrain all derive from the same rooms and bridges. Only an expedition that wins the vault encounter returns a relic and a rescued crew member.
- Retain the existing terrain cache and material system. Separate persistent ship design from temporary inspection poses. Invalidate the harbor when the ship changes or the fleet arrives. Keep public game files on the allowlist in `scripts/build-frost.js`.

### Frost Harbor renderer

- Menus use the same studio for gear, buildings and combatant portraits. Up to 32 flattened previews are cached by boss or building design. Release their scene meshes after the first render. Armor texture coordinates follow each joint in its rest frame. The inspection renderer reduces resolution while dragging on software WebGL and restores the full buffer on release. Enlarging the side expedition changes only the presentation of the existing canvas and clock.

- `model.js` owns rules and timers. `play.js` maps pointer, keyboard and touch input to model actions, maintains the two viewports and persists progression in `simlife.frost.v1`. Quality uses a separate `frost.quality` value. Inspection angles, camera crops and lighting remain transient.
- `art.js` combines indexed geometry by material and uses shared atlases. `town.js`, `land.js` and `sanctuary.js` build the harbor, terrain and dungeon interiors. `warrior.js` and `citizens.js` attach armor and clothes to articulated figures. Static hardware lighting and dynamic joint transforms are handled separately. `effects.js` draws spell trajectories, enemy warnings, loot, smoke, weather and frost bindings. `navigation.js` draws the chart overlay.
- `view.js` uses orthographic WebGL 2. Hardware renders the whole scene. Software WebGL caches the world behind the moving actors and reuses that image while panning. It keeps a 28.5-megapixel cache budget with separate keys for combat, building and sightseeing. Resizing and quality changes clear it. Changing buildings invalidates images of the old plan. Fixed software vistas include pedestrians and the portal in the static pass to preserve roof occlusion.
- The harbor samples mipmapped surface slopes and a mirrored view of the current city. The reflection pass runs only for a new direction, quality level, lighting setup or layout. Fine-mode photography requests up to four coverage samples per pixel. A building may carry an optional exterior ornament index. Older cities without it keep their original bare side walls.
- The equipment and building preview share an on-demand canvas renderer. Sightseeing maps the lens crop to the same projection as the full city camera. PNG export redraws the city from the current camera into a temporary target, releases it and downloads the result. Aspect ratio is preserved within 3,840 pixels per side and 8,294,400 total pixels.
- `party.js` samples the model's expedition progress and aligns the sprite feet to each route's platform. The window and the inset use one clock. Closing the inset skips its draw calls and leaves settlement running.

### Trade, loot and boss progression

- `World.layout` validates a proposed pair of sites and returns copies in the original building order. `district.js` displays the proposal with the original miniatures. `World.relocate` checks it again on confirmation. The first building remains the hall even if its site changes. Trade bonuses are derived from adjacency and the lower level in each pair. The live and offline clocks use the same `World.yield` values.
- `loot.js` filters by stable bag index. `World.assess` previews changes to the effective character stats. Explicit and batch scrapping use the same quote. A lock flag travels with the item when worn. The full-bag replacement rule skips enhanced or locked items and compares equivalent affixes within a tier.
- `sigils.js` models four reversible medals and their visual effects. The save holds the equipped index. Victory counts determine the current rank. Mark counters, frost charges, delayed blasts and evasion windows belong to a single run. The visual effects never award hits or loot.
- `music.js` starts on user input. Playback uses four local MP3 loops. Web Audio ramps the score and limits mixed effects. When an unpacked file origin would prevent Web Audio from reading an element, volume changes run directly on the media element. The offline composer is separate from the game and the ordinary build.
- `World.shipment` computes a single deposit using current adjacency bonuses, the per-five-fights reward and remaining storage space. `World.forecast` reads this calculation without advancing the clock or selecting a route. The receipt in `s.offline` survives saves. Online totals and the current encounter's support are transient, with the latter reset on each entry. `reports.js` only displays these values.
- A city overview in the portable showcase opens the adventure guide. Both level 9 and level 10 profiles are generated by reaching the corresponding progression in the model. Only the showcase contains the preset JSON. Previewing uses the regular 3D studio. Confirmation reuses the vault transaction and retains the active audio preferences.
- The inspection renderer composites directly into a temporary WebGL layer while the pointer moves. CPU-rendered devices use a reduced buffer for motion. On release the shared antialiased renderer redraws the final pose at the full inspection resolution.

## Equipment and impact boundaries

The simulation owns hit outcomes, damage school, critical strikes, windups, stagger and collision. It publishes immutable contact data for directional animation. The renderer may briefly hold its camera, draw a fallen actor, or add sound after the simulation removes a target. It cannot delay a loot grant or mutate a second simulation clock. Actor poses are sampled on the same articulated joints as the studio.

Wearable stat sources are reduced into a single derived sheet. A preview uses the same reducer. Upgrade, socket, dye and dismantle commands validate their inputs and final balances before committing. Rendering derives its palette and attachments from the item data and save cosmetics. Older gear lacking extension data uses explicit legacy defaults.

## Frost Harbor urban simulation

A pure city model shares the existing housing plots and receives completed party battles from World.advance. One shift is five victories. Only elapsed whole shifts settle resources. Inventory, taxes held at the hall, seasonal state, residential standing and paving are saved. The city forecast runs the same settlement on copies. It cannot award cargo, alter the active route or modify the clock. Roads and the couriers' paths use the same shortest path distances as service coverage. Household status belongs to buildings while road work belongs to the plot. Economic actions are validated before any payment. Town supplies are charged once on a successful 3D departure.

The separate desktop controller owns transient map selection, overlay choice and tab state. The 3D presentation consumes the calculated household/service state. It cannot generate taxes. The new stock atlas ships locally in all PC formats.

### 远征编队

横版远征使用纯逻辑模块管理队员、阵形、路线战利品、战斗节奏与每一击的时间。模拟仍由 World.advance 推进。Canvas 渲染器仅采样现有战局，在暂停或后台时不会发放奖励。时长由当前编队决定，材料到账和次数使用同一份结算。预估通过只读副本使用相同算法。旧档补上空编队，使未操作新功能的游戏保留原始产量和时长。

### Combat inputs and drills

World owns defense, held actions, charge release, area effects and practice targets. The view samples their timing. Each telegraph uses the same direction and reach as damage resolution. Suppress attack input when a dialog opens or focus leaves the window. Defeat and victory cannot occur in practice. Training uses the character's equipment, a separate short-lived score and the live expedition clock. It does not clone a new campaign or write any practice kills into the original save.

### Keyboard and mouse

Keep desktop controls in a local preference record independent of saves. Validate every binding and reserve interface shortcuts. Match physical key codes to actions before entering the existing input path. Resolve duplicate assignments as reversible swaps. Use the same lookup for combat labels and help. Keep practice, modifiers, focus and the charge button transient. Fullscreen requires a real user gesture and may be refused by a host.

### Wildlife

Creatures reuse the non-boss reward and stun lifecycle. Store their transient attack wind-up and follow-through on live foes. Calculate hit paths, active intervals and one-hit limits in the world simulation. The renderer consumes those parameters, including when a frozen or staggered target must lose its warning. Keep all three joint assemblies independent of the human rig. Reuse the live meshes in the codex.

### Equipment plans and storage

A kit is a partial snapshot of choices, never of item power. Track membership with three bits on actual items. Each occupied bit must occur once in each of the twelve slots across equipment, carried loot and town storage. The optional plans record is validated after inventory, points and combat branches. Derive previews from those same objects and reuse the stat and training rules. Charge for reductions at existing attribute or skill reset prices. Resolve all references, the budget, the destination and space before any mutation. Town storage does not affect automatic pickup priorities, and cannot be accessed during an excursion.

### Street patrol and neighbors

Keep pedestrian navigation transient and separate from combat movement and the orthographic town camera. Bound motion to the same streets and piers as the rendered town. Clear all input when leaving street view, losing focus or talking. Render the same buildings, population, service paths and gate from eye level. Scope perspective scenery and fog to this camera. Restore camera, lights, water and cached ground when leaving street mode.

The optional neighbors record stores one accepted job and a capped count per resident, a rank and a single active watch. State changes come from the real source of a feat, not a displayed estimate. Never pay on accept, on forecasts, in drills or twice. Step civic forecasts on a separate record. Derive benefits from the active watch at current rank. Both street dialogue and the civic panel share all commands.

### Ranged forms

Preserve the save format. The main weapon has five legal shapes, every other slot has three. Equity between forms comes from range, travel, attack speed, projectile force and the appropriate physical or elemental resistance. Keep aim, missile paths, per-volley targets and pending effects transient. Resolve each contact once in simulation time, under the existing freeze, shield, stagger, reward and practice rules. Use swept collision within substeps and clear queued shots when the target room or scene changes. Do not alter melee timing or previously earned gear.

Build bows and staves from the live right and left arm assemblies. Align the arrow to both hands and update its string as the weapon is drawn. Use the weapon and offhand palettes in the world, armory and baked icons. Preview the same finite fan and vortex as the solver.

### Ground-level combat

- The optional F2 camera uses the existing Three scene, a perspective projection and the same floor picking and hit pipeline. Pure follow, target selection, movement bases and camera bounds remain separate from the renderer. Store preferences per device. A camera target is not an attack or pathfinding order. Middle-button look cancels on blur and should never leak to the city or gear studio.
- Render full terrain when in perspective. Orthographic software rendering retains the independent static cache. Do not project labels, drops or automatic picks through the back of a perspective camera.

### Combat photos

- Keep the meshes, pose and particles from the frame on display. A separate, temporary orbit around the selected subject is not a gameplay camera or saved scene. Restore input, lights, software background and projection on exit. Reuse the scaled WebGL render target and omit labels, HUD, ring, and occluded-player ink.

### Fracturable ornaments

- Each joint carries a removable overlay and independent backing. Rebuild only the ejected shape at the last joint transform. Keep intact parts batched with the skin. The world stores a broken-plate count and the first detached side on the enemy for the lifetime of this encounter, independent of the transient reaction and particles. No extra combat random rolls or campaign data.

### Melee contact

- Use one transient melee timeline for simulation, skeletal pose and trail. Store a set of struck actors for this swing only. Test the angular interval traversed by the blade during a substep against live positions and room geometry, with no RNG on a miss. End pending strikes at interruptions, wave and room boundaries. The hit pause does not hold the idle company clock.

### Civic patrols

- Keep an opt-in watch under the existing civic charter. Building conditions follow buildings through a swap. Posts and itineraries refer to the street grid. Use the same shortest paths as delivery and a deterministic exposure snapshot before spreading any accident. Forecast works on deep copies of mutable conditions and service history. Paused days and closed charters cannot generate watch rewards.
- Service units share the arc-length street solver. Refresh dynamic incidents and routes without re-baking the whole city every day. Post positions must agree with first-person traversal.

### Star lattice

- Persist twelve bounded ranks plus at most one pose per owned charm. Derive the occupancy, flood-fill connectivity, contact bonus, elemental sockets and contributions from that data. Recheck the complete board and quoted rank on commit. A kit stores poses only. Legacy kits leave the player's board in place.
- Use a single transient primer per foe. Only deliberate attacks can prime or consume it. The payoff is an independent damage source, routed through the normal resistance, knockback, fracture, death, tally and victory paths. Suppress recursion, duplicate rewards and accidental status refreshes. Limit overlapping area bursts on other targets and reset transient state between fights. Share settled stats between the paper doll, board preview, loadout and combat.

## 外闸战场

- `FrostBreakwater` 与友军 `FrostPincer` 共用肘、腕、螯齿几何。守闸的前伸和夹击有独立时序，前螯与后螯各扫八个上下齿。分段计算使用同一段前后帧中的骑士、举盾和门板位姿，先到的表面承受冲量。一轮最多有一笔骑士受伤和一笔门损。架反终止整次闭合。闪避不会把钳子钉在空中。
- 九块板分别在局部坐标里检测球扫过木面或铁箍的时刻。木板位移沿横箍延迟传递，保存接触关节及局部点供后续钳尖和碎屑跟随。普通战场挡住完整闸门和炮座，守闸训练单独在斜向的薄闸板两侧检测。训练对象保存在 `practice.sluice`，没有炮塔、战果和战役存档。

- FrostBastion 是依赖注入 World 的纯逻辑模块。持久 `s.bastion` 保存三座闸楼的类型和等级、通关记录和专属铜螺，没有计时器或战中状态。旧存档只在缺少字段时迁移。付费操作核对等级、类型、资源与城内状态。战斗使用一次性 `g.siege`，暂停、撤离与重置沿用主战斗。
- 第六个战场由 World.enter 进入，三个批次使用常规动作、伤害、护甲、追踪、英雄和事件队列。敌人移动、炮塔目标、飞行时间、蓄力中的破防和召援是模拟的一部分。场景与动作读取同一组闸门、敌人和弹道。主线岛屿、海龙和钟庭的解锁与五张既有地图不变。
- 外闸场景按同一真实比例摆放城墙、绞盘、炮架、残骸和海面。制作独立甲壳类关节、蟹钳与壳炮受击，并将脱落装甲、威胁指示和选中反馈纳入近身镜头与图鉴。

- 守城完守次数不超过胜次。甲饰权限由各阶胜次推导，校验存档与配装里的六位部件选择和釉色，旧方案保留当前甲饰。预览状态与写入分离，试穿和颜色切换沿用镜头角度。Art.insignia 在身体关节处装配，背帆有独立转轴，轮廓与其余造型共用分段动画。

## 四境悬赏

- FrostQuarry 将当前阵容解算为按接触时间排序的行动、冲击、破防打断、士气与胜负。普通远征沿用 FrostCompany 的时间、五战首领和基础货运。离线大批次及预测按首领序号的周期累计，不逐帧模拟。悬赏结算计入离线和副本内战报，战兽的实时场景状态不进存档。
- 横版战兽用原有 Art.creature 和 Art.carapace 关节模型，使用固定正交镜头、真实动作采样和透明图集。三维跟随战斗使用同一角色模型。战兽行为绑定 World 战斗更新与导航，不在渲染层结算伤害，统计归入单独一栏。

## 伴随战斗与体验版角色

- FrostPartners 只在世界时钟上跟随、索敌、蓄力和结算，出手与伤害各自计数。狼与潮蟹扑进目标范围，熔蛛的定点火场三次判定，夜枭的五条冰羽按轨迹扫掠并共享单次命中集合。铁潮只消耗下一记实际落下的攻击，架反和疾步优先。FrostFX.companions 复用敌人的关节与命中时钟绘制战兽、披挂和特效。
- 守港角色由公开的游戏指令重放战役、城建、远征、收服与守城流程产生。构建时嵌入独立体验页，用现有的本地备份替换与撤回流程保护体验进度。普通电脑版无后期档。

## 近景细节

- 盾背按每种形状的顶点环封口。内衬、铆带、握把跟随原有持盾节点，检视和战斗共用。异兽细节按关节局部位置生成，在刚性蒙皮合并前写入网格，避免为每条毛发或每颗铆钉单独绘制。

- 狼毛、羽片、角质与皮革共用一张按固定种子生成的 256 × 256 RGBA 纹理。身体的位置与法线仍只用一次关节合并，带毛流的部分将参数坐标存入静止姿态通道，稠密度随表面尺寸调整。流畅档保留网格，摄影临时切换到完整材质。
- 破防后的硬直与易伤分开。角色根据剩余硬直时间失衡、撑地并复位，易伤尾段只保留微弱的重心偏移。瞳孔、耳廓、炉压计与铰接活塞跟随关节，不另作碰撞体。

## 铸魂

- `heritage.js` 处理合法性、品质上限、材料、引燃、换装和触发逻辑。存档保留三个选中部位与四类库存，每件实物只记录魂印等级。旧档补全空记录。武器外观与魂印独立，装备升级、重铸与预设不能复制进度。
- 触发时锁定成本与来源，由现有命中流程判定抗性、死亡和战利品。追击单独计入伤害，无法递归触发。脉冲、返刃与落雷跟随本局，过门、回城或战斗结束清理。无装备时跳过整条路径。
- `soulbook.js` 使用实体装备作二次确认的凭证。HUD 缓存图标，只更新水位与倒计时。武器与防具以合并网格安装金属托座和阶数爪，披风刺绣跟随原网格变形。`soulfx.js` 按模拟时钟、同一目标和扇面角度绘制，不产生判定。防守战报只记录有效吸收与实际回复。

## 南堤街区

- `borough.js` 只处理可建范围、占地、费用、图纸、路径、派工、生产、入户与发展契约。街区寄存在 `civic.south`，没有建造记录时为 null。旧版本在加载边界补上空街区。每日按原有城政时钟结算，预报使用深拷贝。道路拓扑可缓存在当前批次，劳力、产量及居民需求每晚重算。
- 图纸与存档分离。施工确认会重放操作并校验旧版布局、预算、建筑级别与货源。需要迁出居民的修改有明确提示。编辑时横版和老城继续运作，现有住户晋升不会被预览覆盖。批量路网与多格占地要么一次成功，要么不改动存档。
- 新区使用现有 Three.js 场景和渲染器，入口在南端栈桥。独立街区相机和操作层与战斗、巡城及旧城规划互斥。房屋按街区合批，动态物件与居民按街道寻路。远景保留轮廓，近景带结构和材质。

- 南堤基础几何按 5 × 5 地块分组合并，顶点记录所属地块以便从房顶准确拾取。移动角色只按结算器提供的道路前进。软件图形环境下，固定镜头缓存街景颜色和深度，动态角色仍然参与深度检测。第一人称通行面与楼体碰撞沿用巡城场景栅格，水面和街道界线由可建用地推导。
- `quaywalk.js` 复用街道几何、派工结果与配送路线。可见的街区与桥梁加入巡城碰撞网格，重建后将镜头限制在可通行位置。巡城结束时销毁街区几何、恢复阴影相机和旧城水面。仅软件 WebGL 在停止移动时缓存带深度的背景，行人、蒸汽、风车与灯塔仍逐帧更新。高分辨率导出始终重新绘制全景。

## 四海航会和断潮救援

- 商贸纯逻辑放在 `convoy.js`。城政本地存档含可选的航会记录。旧存档尚未开设航会时不增加逐日调度开销。每艘船保留签约时海况、货单、购买价和路线，离线结算用城政同一套日界和胜场，单次结算不多发。试算使用副本，不会扣货。
- 每个港口对应一份订单、至多一条活动航线。状态由装货、在途、遇险、返港、交付组成。调整仓库保底或自动续约不能改变已装船的货单。3D 救援按航次绑定，确认胜利时只解开对应货船，战败和退出原险情保留。

- `wreck.js` 维护甲板碰撞、前摇与命中、海潮、拾取、双腕以及心钟状态。中途退出或失败不写入航次的救回箱数。心钟只结算一次，战利品在战斗结算归属角色，船款只在返航卸货结算。手动航次在仓满时待卸，长约只卖溢出的部分。
- `brine.js` 用骨骼蒙皮和沿曲线平行移动的局部坐标实现腕足与鳗鱼。模型见 `leviathan.js` 和 `raiders.js`。判定与触腕统一用预警时锁定的位置和角度。朝向玩家的巨型模型以局部虚化让出视野。甲板、船队与海况见 `adrift.js` 和 `soundings.js`，控件用 `charter.js` 和 `charter.css`。

## 电脑渲染效率

- 先测量资源解码、网格构造、静态景物渲染、阴影与动态帧。常规显卡和云端软件 WebGL 走各自的绘制路径。任何只在软件环境启用的近似处理都不影响角色、战斗、城市模拟和高分辨率导出。

## 双手武器

- 在武器编号 0 至 4 之后注册战戟和双刃。弓、杖的弹道判定只用明确的远程武器编号。把距离、攻击窗口、招式顺序与碰撞放入纯模拟。三维角色握持和轨迹采样同一份时序。蓄力位移逐步检测不可通行地面。
- 配装、锻造、掉落和贴图索引沿用装备定义。技能附加伤害单独计数，限制无限触发。双刃两手的外观由主武器决定，副手属性和外观仍取自已穿戴的副手。

## 灯下沉城

- 独立的带种子地形数据驱动地砖、廊道、路障、追踪视线、玩家寻路、小地图及机关落点。通关前可折返，保持战利品位置，激活相邻巡逻队时不清空已在场敌人。共享战斗时间、受击模型、键位、镶嵌、掉落及横版计时。
- 长期状态与当次战斗分开。读旧档补全默认记录，拒绝非法层数、词缀、收藏数量和消耗。入城、升降机、撤退、战败和再开都需正确释放模型、计划与动态资源。场景按地块合批，近景相机遮挡随镜头处理。
- 词缀收藏只保存编号、阶级和原始随机值。拓印前后校验来源、锁定与配装，转刻时检查兼容、互斥与花费，避免已替换装备、陈旧预览或重复点击损失材料。

### 桌面战斗物理
- FrostPhysics 为无渲染纯模块。与 FrostImpact 共用攻击事件，复用 moveBy、combatFloor、clearSight 以匹配通行面，限制单个子步行程。以圆柱做身体近场接触并用质量分配冲量与穿插修正。反射只改变法线分量，施加摩擦与碰撞冷却。主动蓄力、固定炮台、悬空位移和训练木桩服从技能自己的轨迹。
- 游戏数值归模型层，物理停顿、表面响应、弹片、武器与关节回震由表现层消费一次。物理、动画和音色不消耗战斗随机数。
- 每个合批的角色记住关节、原始顶点和索引区间。FrostFX.surface 在当前骨架上找接触三角面，刮痕裁剪到同一块盔甲，箭杆随骨骼移动。演武场道具用包围盒判定阻挡，在已转动的模型上补一次射线检测，铜锣随受力摆动。武器接触记录按动作对象存放，不写回模拟。
- 倒地只创建短命表现对象。FrostPhysics.fall 由来击法线、残余速度、质量与墙距得到滑动路径。Art.motion 在躯干回落时沿冲击方向旋转，分别求解四肢与装备的落地支点，披风在地面收折。该表现不会改变生死判定、掉落地点和后续选敌。

### 灯下沉城的接触与读招
- FrostHollows 生成世界坐标的预告和飞行约束，FrostFX.phosphor 用同一份数据绘制。受击、打断和发招以模拟时钟为准。镰刃按角速度扫过角色的移动轨迹。FrostCatacomb.sweep 求移动圆盘和场地格子及其圆角的首次碰撞，使不同宽度的躯干沿同一直线产生不同结果。
- 六种守卫的独立关节、蒙皮、击中面与外甲均保留在合批模型内。FrostFX.discharge 接收事件，喷流由骨骼锚点发出，弧光沿真实挥击角移动。FrostMusic.underground 共享合成器和低通回声，按听者方位混音。角色与地图事件不依赖 Web Audio。
- Art.canals 绘制地砖、水面、临街建筑和桥。Art.precinct 负责庭院镶板与步道，Art.tribute 更新庭院内会改变状态的场景件。软件渲染的俯视静态底图不缓存活动机关。

### 动态街区与接触表面

- Catacomb 在交互点北侧放置实体格，保留交互面和到达路径。战斗层沿移动圆和单元格的边、圆角求最先接触点。碰撞法向与接触点驱动材质、法向恢复、相切摩擦和器械振动。表面细化仅检测现场可见实体网格，不参与伤害结算。
- Art.tribute 持有各个地点的图形节点。离开视域只停止逐帧绘制，时间与开关由当前副本统一维护。重新构建场景时同步已改变的状态。固定视角下的遮挡着色只改局部材质，跟随视角依据战斗目标与自由旋转状态决定取景。

### Underport navigation, guard studies and imprints

- FrostLantern uses the encounter's telegraph and coverage functions to illustrate the current attack and phase. Rehearsals use isolated rig poses. The gallery stops a collapse on contact with the display stand, ahead of combat corpse removal.
- FrostCanalChart projects the room graph, local field of view, route, threats and interactive furniture. Labels and renderable meshes submit an ID to FrostDelve.walkTo. Movement, approach, physical interaction and withdrawal are distinct commands. The map only offers the threshold for an uncharted branch. The final position includes enough tolerance for movement stopping short.
- FrostRubbings collects a quote from FrostEngram at confirmation and presents a real equipment stat difference. The core validates the source object, current record, item limits and balance again at commit. HUD and equipment views read the existing save. The package builder checks that the source and build manifest describe exactly the same script and CSS set.

### Live triangles and depth on software WebGL

- `contours.js` records parameter grids on round ornaments during live rig construction. The smaller index buffer only affects rendering on the CPU fallback. Exact picking, triangle attachment, joint transforms and the paused photo use the original geometry. The two geometries share dynamic position, normal and dye attributes. Both buffers are disposed with the actor.
- `depthpass.js` keeps the district in broad material batches while filtering blocks against the follow camera. Use conservative bounds over every assigned vertex, including long roof ridges. Restore the complete index before shadows, photos and panorama updates. The software follow camera composites an independent street pass with depth and leaves characters, interactables, indicators and combat FX in the primary framebuffer. The cache is short lived and keyed by view-projection and dimensions. Preserve the regular depth-tested renderer on hardware and the fine preset.
- The reusable studio context identifies software WebGL before the initial canvas attributes are fixed. Full MSAA is retained on hardware and in the studio. The game context's MSAA flag only changes when the game restarts. The detail switch immediately changes material, geometry and framebuffer budgets.

### 披风约束
- `FrostFabric` 将每个披风裁片的经、纬、剪切和弯曲约束预计算为定长数组。每一步先将惯性与速度变换到新躯干坐标系，再投影长度、法向、胶囊、护胸、箭筒和地面。基准来自实际缝合的三种裁片。受击只施加一次冲量。静态陈列由同一个裁片生成。
- `Art.drape` 读取摆姿结束后的大腿、小腿、上臂与前臂关节，在躯干坐标系插值移动和转向。长时间间隔、重新入场和瞬移会清空历史。死亡时使用落地接触解算器，避免恢复默认站姿。披风不参与伤害判定。

`Art.brocade` 在单层纹理内分离羊毛与金属绣线。透明度通道储存刺绣覆盖率，亮度由场景中的光照决定。远景通过导数关闭细纤维采样。释放材质时减少引用计数，只逐出无人使用的纹理。

### 两段腿部反向运动学
- `FrostFootwork` 根据角色缩放、实际位移和朝向算出步幅和支撑期，脚印在世界空间定位。`Art.footing` 从装备网格提取靴底在侧面的下凸包，找到滚动支点，先调节骨盆高度，再求膝关节和脚踝的旋转。动作观感与伤害计算解耦。
- `FrostFX.treads` 共享图集和定长缓冲，落脚时才写入印痕、粉尘、水冠和弹道水滴。沉城按实际地块选择铺面，水洼用相同世界坐标噪声估算，未读取纹理的逐像素亮度。`FrostFoley` 按材质和左右脚惰性缓存 PCM，通过已有音效总线共享限幅、静音和回声。

### 武器落地
- `FrostMelee` 在固定动作时间轴上检测最后一次下劈经过最低点的时刻，先处理敌人、障碍物和武器碰撞。以对应的装备外形估算落点，视线与场地双重校验。动作时间轴、手腕反馈与声音仅接收一次命中。不同材质有独立的弹性、阻尼与回声。
- `FrostView` 在角色摆姿结束后才消耗接触事件，绘制时用持械关节的最低顶点在同种地表上局部校正落点。以有限寿命的网格记录切痕。碎屑、尘雾和水冠共享已有渲染通道。快进、低帧率与摄影均不参与命中判定。
- 战戟在支撑脚和躯干就位后，以月牙刃下轮廓求杆身最低许可角度。前手保持定位，后手重新求解肘部，超过臂展时再把杆身对齐到两个实际握点。

### 碎片碰撞
- `FrostDebris` 按材质和局部随机流切出带倒角的断片，碰撞试算和 WebGL 实例共用顶点。每 1/120 秒推进姿态，求最低支撑点的线速度与角速度合量，以近似转动惯量和切向摩擦计算冲量。碎片不伤人或阻挡移动，不参与掉落随机数。
- 一次撞击共用一份几何体、一个实例批次。按实例改变轴向比例、旋转、速度、色调和着地点。仅在非流畅画质下附加一批随高度缩放的接触阴影。

### Personal heraldry

- `FrostHeraldry` packs bounded mixed-radix digits into a positive integer on `bastion.device`. Zero disables the device. Missing fields in older saves and kits have different meanings, an unmarked hero and inheritance of the current mark respectively. A checked, case-insensitive base-36 ticket cannot contain save data. The workshop holds history in memory and only applies changes in port.
- `Art.emblems` supplies common heraldic paths for SVG, canvas and the triangulated enamel and metal mesh. `Art.brocade` maps the design onto the deforming garment or the flag. In town the two wind-driven standards are independent of the terrain. Their code participates in the reflection and software backdrop keys. Changing a banner does not rebuild the city or invalidate dungeon frames.

### Interception

- `FrostFencing` snapshots the bearing, free distance and mass of one incoming hit. It exposes a read-only anticipation query. The defensive arc, timers, attacker stun and line of sight remain in the simulation. No part of the rendering path calls a damage action.
- The renderer selects triangles from the raised shield, shaft or two crossing blades. The receiver's inverse kinematics keep grip depth and arm lengths fixed. `Art.bindSteel` samples supporting points of the attacking rigid tool and chooses a feasible shoulder, elbow and wrist pose in the attacker frame. The weapon has a short approach and two recovery curves. Only the current actor holds the animation state. Missiles use the same point via a weak lookup. No world or actor references are serialized.
- The impact transient, shield vibration and hand response all use the bearing at impact. The first rendered pose shows the stop even when more than one simulation tick completed. The global feedback setting still controls hit stop and camera motion.

### Crowd control

`FrostConditions` maintains an inclusive AI lockout plus a bounded cold timer. Frame decay clamps both to zero. The effective icy interval never outlives the lockout. Dungeon controls, the command ship and the sea gates cap this same window. No transient control timers enter the port save. Weapon math and the shatter mark read the effective cold window. Rig gait predicates handle an expired timer, including a negative legacy value.

### Frost on moving armour

`FrostFX.rime` borrows the animated draw buffers, including the photo and software contour switches. The coating uses the rest coordinates for procedural dendrites where available and attenuates emissive panels. Clusters are sampled at outward facing vertices and stored in joint space. Their prism vertices become contact hulls in `FrostDebris` on thaw. Disposing an overlay releases its material and instances only. The rig owns both live body geometries.

`FrostFoley` renders short modal and granular PCM impulses locally. `FrostMusic.loose` caches the buffers and applies a cooldown per family. Ice first separates from the actor, then sounds at rigid contacts, with camera-relative pan, material under the fragment, distance attenuation and underground delay. These callbacks never alter simulation state.

### Detaching equipment

`FrostFX.loose` builds a one-off point cloud from the dropped model, using triangle area to estimate the centre and preserving world scale. Shoulder and chest fittings use their mounted design. Weapon vertices keep the authored rest coordinates, finish, original colour and shared surface material. The release takes its velocity from the actual attack and direction of the blow.

The 120 Hz point impulse includes torque and tangential friction. The full mesh supplies floor contact. Wall tests combine directional samples with exact extrema along the world axes. Yard fixtures resolve the top separately from the sides. Contact shadows follow the projected length. Ground material changes energy loss, rolling resistance and panned sound. Release remains local to the view.

### Three armour traditions

`Art.armaments` lofts two-sided blades from cross sections and fits guards, haft wraps, bezels and forged edges to the original grip. The guard solver, posed picking, weapon drops and rendering all read the same mesh. `Art.panoply` builds the boot, thigh and shin pieces and the plates which hang over the existing front flap hinges. A visor rig drives separate irises, lids and a hinged jaw from combat state and hit direction. All these components join the same articulated draw.

### Software follow camera outside the canal district

`Art.depthPass` shares the depth-resolved scenery pass across arenas. Shortened index lists only apply to unshared static meshes. Point lights on opaque masonry and the outlying ridgeline are shaded per vertex. Leave the biome floor, alpha-tested foliage, water, fog, and the near-plane opening in their own materials where needed. The fast, automatic and still contours share all positions. The ray caster always uses the complete triangle list. Fast software rendering merges a warrior’s frost into its opaque material with per-object uniforms. A still temporarily restores the shell.

### Element contacts and heat

`FrostTemper` resolves one elemental contact within `World.hit`. The underlying physical strike, elemental bonus and star release share a mitigation and critical roll. The core armour map lives in `FrostImpact.armour`. Centre-line exposure uses `FrostPhysics.backing`. Footsteps and conductive floors use `FrostFootwork.paving`. The four-second condensation window is exclusive with the smaller floor bonus. Expiry follows encounter time. `FrostFX.cinders` samples the posed vertices once for each new coating and binds ignition to the animated surface. Steam separates into the world. `FrostFX.caldera` projects a bounded heat field and uses contact hulls for basalt, timber, frost or bronze. `FrostFX.thunder` binds to a point on a weapon and a separate target-joint anchor. Reading a lightning socket cannot replace the current physical impact marker. Gameplay RNG, contact order and the receipt are independent of FX quality.

### 每件装备独立的金属加工和织物

- 工艺代码 `imprint.polish` 位于 0 到 4，老实物缺省为 0。方案的平行数组 `polish` 可省，缺省时保留当前实物工艺。施加工艺不修改物品属性、阶级或资源。
- `Art.Form` 对需要处理的金属或漆面写入一个无符号字节。高位存部位加一，低三位选择工艺。沿用角色合批、关节局部坐标以及脱落部件的顶点对应关系。完整着色以视角、氧化、凹坑和折叠钢层调制反射，距离较远时衰减细纹。快速软件渲染以顶点近似色调。披风由材质参数控制，复用纹章贴图、褶皱与碰撞网格。
- 背包小图沿用 560 张造型、阶级与染色缩略图，按工艺调明暗。全身和部位特写用实物网格。

### 施法时钟与武器挂点

- `FrostChannel` 只在本次战斗保留按键来源、待发队列和收势。玩家输入通过同一入口排队，每系一个请求。受击停顿期间不推进计时。松键按当下蓄力值固定威力。执行时由 `World.use` 复核魔力、掩体和冷却。
- `Art.invocation` 在手掌与兵器求解中叠加技能动作，限制长柄经过头部及胸甲。能量沿更新后的武器位置流动。近景、俯视和定格都使用同一姿势。
- `FrostFX.conduit` 从模拟定位目标，`FrostTemper.route` 只预测而不触发效果。热浪、冰脊和引导轮廓共用 `caldera.footprint`，在训练场按视线遮挡尺寸截断，在洞窟按通行地面取样。手持冰晶和冰脊复用实例材质，借助批次控制绘制次数。

### 敌人近战轨迹

- `FrostThreat` 将带厚度的刃段投向角色竖直胶囊体，按持械者和目标相对位移、角速度、落差分段，二分细化首次接触。木墙与地穴阻挡刃口和刀柄。接触发生时将法线、入射方向及高度传给物理反应，格挡继续以出手者为来源。
- `FrostFX.hostile` 从同一刃段计算地面预警与刀光。`Art.bindSteel` 在当前站姿下预测相交，出手前收腕，最后由装备或甲片表面的真实接触点控制反弹。预演无命中副作用。渲染对象的引用在视图侧存储。
- 非无敌角色在近处且无掩体遮挡时才可引出空门。战斗阶段记录机会及反击，换装复位的训练靶没有上一条生命的起手或空门。

### 甲片形变与材质痕迹

- `FrostFX.surface.find` 对物理冲击先沿入射方向查找外层三角形，找不到再取邻近表面。架挡保持接收部件限制，破片仍按脱落件定位。
- `FrostFX.wear` 在关节局部坐标计算椭圆压力场，位移及切线在边缘连续，法线按变换雅可比的逆转置修正。同一位置累计位移上限 64 毫米。首次受力才复制受影响部位，避免共用几何被改写。甲面痕迹复用姿势顶点索引，普通画质至多九个印记，快速画质四个，每名角色共用一次绘制。
- 切换场景会释放甲片痕迹，演武靶复位从原有数组恢复基础形状、法线和颜色。兵器挡击保留有效长度，不会改变模拟射程或架反时机。

### 遗迹战斗和随身装备

- `FrostRelics` 将指南、阵容和阶段转换成同一份带时标的战斗记录。演出由 `FrostSentries` 采样。离线算法扣除首领战，先结算当前残段，再批量结算相同行程和余数。切换队伍或下令均不回滚已结算的房间。旧存档迁移为未派遣，未设置的旧配装保留当前遗器。
- `FrostTalismans` 在模拟时钟管理冷却、标记、延迟场与追击。触发源与伤害来源分离，避免二次引爆、眩晕和自我追击循环。延迟场在触发时保存坐标，结算时重新检查存活、距离与遮挡。画面从相同视线函数生成轮廓，再裁剪带宽及溅射。
- `Art.trinket` 将带扣固定在骑士腰间，用摆轴和护裙姿态约束吊坠。检视台、装备栏和缩略图使用相同模型。寻宝面板重用远征背景画布，避免重复内嵌素材和 CSS 变量长度限制。

### 兵器接触

- `FrostThreat.trace` 给出本次来招第一次触及人体或掩体的位置。`FrostDuel` 在此前测量两条有限刃段的间隙，按相对速度、质量与力臂计算反冲。起手的预测只用于选对手和显示时机，每步都复核实际来招和遮挡。
- 交锋在武器动作中记录接触时刻、落点、扭转与力度。双方收势、金属声像、火星和停顿共用记录。追斩复用已有的破绽消费逻辑，战斗临时状态不入档。
- `Art.measure` 在待机时按周围对手调整手腕和持杆姿势，不影响判定。`Art.bindSteel` 在双脚落位后再求解手肘，把武器刃段对齐到模拟接触点。

### 角色反射

- `FrostDaylight` 每次渲染从场景读取半球光、两盏平行光和最多六盏局部光。在世界坐标中计算有限宽度的高光，按锻面、金属和镜头方向调整亮度。天空和地面的反光使用近似光照，不需要额外渲染场景。软件精细模式在顶点计算漫反射，保留逐像素的反光。快速软件路径维持原有简化材质。
- 为每个活动骑士借用 16 个随关节移动的球体估算环境遮挡。每人使用单独的材质参数，共用贴图和着色器程序。换画质和暂停拍照时保留参数，销毁模型时释放，落地的武器只继承基础材质。

### 盾面接触

- `FrostBulwark` 管理临时的抬臂、转身、前压、格挡、耐久、收盾和失衡。复用 `FrostPhysics` 冲量与 `FrostThreat.punish` 的单次趁隙判定。盾耐久不写入角色档案。
- `FrostBallistics` 比较飞行线与盾面、身体及障碍物的首次接触，箭头用显示侧同一高度曲线。命中盾面时截断穿透和命中收益。近战按敌人局部坐标中的有限轮廓处理。
- `Art.bindSteel` 从盾心及握把反解前臂。受击在独立盾网格定位，木盾留箭随脱手盾翻滚，铜盾和晶盾按面法线反弹。演武场和实战复用这条路径。

### 客户端生命周期

- Electron 在迁移旧用户目录或设置测试目录之后申请实例锁。原版入口使用独立存档键。第二次启动只唤回当前窗口，不解析或打开外部路径。
- 仅在画面进程意外退出后从本地入口重载。正常关闭、退出和离开游戏不会触发重试。90 秒内再次中断使用原生对话框避免反复重启。

### 步兵转身与队列

`FrostFormation` 在同一组起始位置上规划视线、转身、进攻角度和横移。移动仍通过世界边界与原有质量分离，硬直、抬盾、施法和收招各自锁定朝向。演武场、深海、沉城、攻城和首领保留专用控制器。队列与背袭记录只在当前战斗有效。

`FrostFootwork` 用脚印的世界坐标锁住支撑脚，另一步预留旋转空间，髋部向受力侧移动。头部先行追踪，眼球在眼窝内独立转动。

### 法杖与飞弹

编队中的法师在视线被挡满 2.735 秒后可以高抛。FrostMissiles 在前摇开始时锁定地面或发射方向。法术起点来自同一套世界坐标，FrostFX.orbs 读取腕部与法杖宝石的实际位置。发射帧只走前摇剩余时间，之后直射按每秒 5.5 米前进，高抛在固定重力 9.81 下运动到锁定点。扫掠使用相对位移，比对敌人高度、举盾曲面和骑士的架挡距离，最先接触的表面消耗飞弹。疾步只登记一次躲避，之后仍可命中后排。误伤经由 World.crossfire 和公共的 World.down 处理，不触发骑士暴击、吸血或叠层。演武使用同一套判定和弹道，只有发招次序与慢练计时单独处理，不序列化投射物。

### 初始港城背景

FrostCivic.streets 记录会改变街道的状态，FrostCivic.panorama 同时纳入建筑外观、灯塔、舰船与城门旗号。生成器和实际画面复用这个标识。修改初始城景后用 `npm run build:frost:harbor` 重新生成背景 WebP 和水面样本，提交两者。

### 近身碰撞

FrostPhysics 统一三种盾的宽、高、隆起深度、曲率和摩擦参数。脚步贴近时在盾卫局部坐标解二次曲面上的最近点，折合圆形碰撞体半径，边缘采用有限端点。每步最多走 19 毫米再测试一次，接触后的切向位移受静摩擦约束。击退仍用双体逆质量求冲量。普通走路不扣耐久，也不额外结算撞击。Art.measure 根据接近程度调整手腕姿态，以两手解出的实际位置校正长戟方向。交锋、箭矢、主动攻击和法杖瞄准有各自的轨迹。

### 单采样战斗渲染

`Art.coverage` 使用当前正交相机、GL 实际视口和光栅化子像素精度，将每个不透明角色的已变形顶点投影到像素中心。只跳过采样为空或深度区间完全被本角色另一面的内部覆盖的三角形。边缘、哈希冲突、宽面、可能裁切和深度不确定的样本保留。临时索引按原顺序提交，保留原始顶点属性，用 `finally` 恢复网格供检测与特写使用。角色退场时释放临时几何。禁用多重采样、透视、非全屏视口与离屏渲染下的筛选。

### 两块盾的共同接触点

`FrostShieldRush` 按当前手持盾形制和敌人盾面凸起，求两条有限凸弧的公共法向。固定持盾者出手轴上的分量，对切向分量二分，找到两面在前推方向上的对应点。每步在敌人移动后重算接触与视线。抬盾先折肘，重叠量由双方质量和场地障碍分担，实际接触才交给 `FrostBulwark` 结算一次耐久和破盾。共享盾面命中材质、音效、凹痕和掉盾路径。主手收至外侧，副手依据同一接触距离反解腕肘，击中后由手腕向膝盖传递反冲。动作状态限于当次战斗。

### 便携版写入

`scripts/build-frost.js` 在未展开的模板上校验本地资源，分段写入 HTML 和对应的 Base64 资源。构建不会为每张图重建整页字符串。常规存档版和带预设角色的体验版仍是可离线打开的独立页面。

### 随身兵装与模型生命周期

`FrostKits.hands` 在三个实物容器里解析原有的配装标记，引用槽位 0 和 9。换手只在交接帧使用重新解析的背包索引，穿戴标记随实物移动。临时动作与等待时间保存在战斗状态中。已在途的武器和咒术不得从切换后的装备借用数值。生命上限按当前装备更新，其他栏位保留。旧 14 键与 15 键的个人设置补全空闲键，不覆盖自定义数字键。

场景创建和普通穿戴操作后，视图只预备当前模型与随身可用的方案，至多四个。仅当前角色和对应的遮挡描边进入场景。切换保留相同武器的磨损，换场景或换装时释放所有旧网格，描边与角色共享几何。

### 首领的武器轨迹和回收动作

首领转向速度受持械方式和狂暴影响。FrostThreat 记录出招时的朝向、武器宽度、起止高度、内外刃和恢复时间。逐段检测、架挡预测、交锋、地面警示和光迹读取同一条轨迹。普攻拦截、法术和角色移动的更新顺序不变。spellDue 只存在战斗对象上，下一次必须施法，独立于路线的施法计数。

Art.bindSteel 用真实武器顶点求支撑平面，绕法线旋转构成候选握法，按肩到腕的长度、刃背和柄尾对躯干的间距、离地高度及相邻姿势的转动评分。落锤会提前选择下落后的握法，接触帧固定在实际甲面或招架部件上。收招沿同一条旋转弧返回原姿。举盾改变预期接触点，实际是否命中始终由世界内的扫掠判定。

### Weapon inertia and PC inspection

`imprint.weight` is an optional integer 0–4 on a forged main-hand item. Missing means original response. The vault accepts existing profiles without migration. It rejects other slots, unprocessed items with weights, fractions and out-of-range values. `FrostArsenal.quote` is pure. `temper` re-reads the item, debits installation once per weapon and retains its sockets, rolls and application to kit references. No per-plan modifier is copied.

The smith and the live actor use the same form-local detents. Fixed mass, axial centre, RMS arm and the moving mass give the moment around a virtual 0.39 m pivot. The bow uses opposite offsets. The ratio I to position 2 is dimensionless. Under equal torque a fixed sweep takes sqrt(I) times as long. The game scales repeat time and angular momentum by that factor, per-hit damage by its 0.784 power and ordinary strain by I raised to 1.12. The parameters are authored for game feel. Neutral multipliers are exactly one. Haste still fits all active intervals inside the cooldown. Rising cut prediction, the contact resolver and the inspection turntable share those clocks. A bind uses the committed inertia for reduced mass. Thrown arrows, star projectiles, tap-to-attack and charged techniques keep separate release rules.

Each weight is part of the baked joint mesh. The turntable projects markers from the detents after rotation and zoom. No extra collision reach, runtime draw calls or save references are needed. The field rack cache includes the weapon weight.

### Continuous crossings
FrostSweep.capture shares the initial missile pose map with active melee windows. An active frame records the attack phase before motion and tests crossings after AI motion. A target is traced in the moving attack frame with unwrapped bearings. Critical times partition radial limits, turning points and the two sides of a point thrust. Each candidate checks visibility at the crossing and is processed by time and distance.

Friendly projectiles begin at the interpolated release position. Each flight segment is relative to the target during its own interval. A moving shield reports the plate contact in local space, which survives the rest of the rotation. The sweep is limited to the attacking windows and actual projectiles. Saves and combat cost tables are unchanged.

### Freight impacts
A live freight load belongs to one drill or one descent. Only solid kind-2 columns are eligible. The dock's existing corner is preferred. Missing corners use one spare free cell away from the roads. Paying loads occupy distinct streets. Rewards enter the existing unbanked cargo counter and the ordinary retreat, victory and defeat rules apply.

FrostCrates commits one durability change per physical contact. A lethal contact consumes the arrow or swing and clears the block, flow field and chart together. Independent construction plans in the view rebuild the same six sides per chest, four barrel shells and two lids for the debris integrator. Embedded shafts detach in world space. On the software renderer these destructibles stay out of the cached streetscape. Neither particles nor their contacts modify combat outcomes.

### Shallow arrow impacts
A segment reports its first distance and inward normal. FrostRicochet decomposes velocity into normal and tangential components. The surface supplies restitution, sliding friction and an incidence limit. Remaining flight time is preserved. The speed ratio scales push and range, its square scales base damage. Integration continues from the collision in the same step, with the original target set. The moving shield calculation carries flight age across the corner.

The bay is an optional configuration of the collision drill. The switch is available with a bow. The calibrated plate, guide and projected turn use the same dimensions as the physical obstacle. Practice and the descent display different guidance. Shaft halves use the existing floor and wall solver and cause no secondary damage.

### Body-local wear
FrostArmor owns the victim frame, per-grip strain and bonuses. FrostSweep and FrostBallistics provide instant-of-contact bearing and, for a bow, the arrow entry point and actual path. Translate the pin with the rotating target. The direct physical term alone can gain from a pre-existing gap. Whole-body poise, global resistance and weapon-specific hit stop remain independent. The two attached shoulders support the chest. Collapse two failure causes on one hit to one detached assembly. The fasteners live on the encounter, and the existing articulated sockets carry a reversible, nonlinear sag without new geometry or draw calls.

### Read-only combat history
FrostJournal samples cumulative totals, held weapon and life against simulation time. It keeps the final sample of adjacent pairs when it reaches forty endpoints, then doubles the interval. A numeric loadout summary captures twelve slots without any item ownership, free text or future claim. The validated save array is written once after settlement and before the end callback. A fresh trace follows each return to port. Older campaigns start with empty history. FrostBattles owns ephemeral selection, comparisons and the pointer or keyboard timeline.

FrostJournal keeps at most sixteen measured shield impacts on a separate clock. The impact sequence shares simulation time with the cumulative samples but is never downsampled. FrostBrace integrates actual paid arm cost and time at or above mid-lift. After wards resolve, the receipt keeps the signed millimetre coordinates, shape and current rim, outcome, projectile class, tenths of arm strength, initial recoil in centimetres per second and effective injury. Angle-only responses and passive checks lack a sampled position. FrostVigil draws the matching outline and attachment geometry. The optional numeric sections also preserve the opening companion, realised hits and absorption and, for a siege, the three final buildings and their durability. Validation accepts historical entries without these sections unchanged.

### Coastal artillery

FrostOrdnance locks slat and ground coordinates when the windup starts. It derives the barrel orientation and the flight from the same articulated trunnion, subtracting bore length along the launch tangent. Horizontal speed is constant and gravity is 9.81 m/s². A shell competes against moving gate panels, the knight's body capsule and shield surfaces in segments of at most 1/120 s. The curved shield sweep uses the quadratic height. A separate read-only forecast tests a stationary flat and lifted grip for the HUD. The floor ring counts down to the designated point.

A firm catch consumes arm strength and saves the gate. A parry commits the original hit point and starts a second ballistic leg to the gunner's last position. The first live target crossing the arc receives the impact. Position history belongs to the shot so movement following the previous artillery tick remains visible to the sweep. The port model includes a sliding primer, an open liner and axial travel. Powder and sparks use the same launch vector. The journal stores shell contacts under source 5 without serialising any active actor references.

### Moving siege ram

`FrostRam` owns seven bronze contact spheres in the carrier frame. The fender meshes, warning outline and hit queries share these offsets. The carrier delays, accelerates, then cruises. A wind-up can be interrupted. During motion each slice spans at most 1/120 second and includes both endpoints of the knight's interpolated pose. The first time of impact wins among shield, body and surviving panels. The practice cue asks the same query about a stationary defender and inverts the acceleration curve.

A held guard consumes speed according to its contact and fatigue. Coast distance uses the remaining kinetic energy and the relevant deceleration. A roll, a glancing exit or a clean parry ends coupling. When space runs out the carried body can press one moving gate panel, which consumes only the remaining pressure. The immediate rebound uses that panel's contact normal and surface. Independent knockbacks sample the wood or strap at body height. The warning's trailing edge, remaining reach and arrow strip use independent transforms for rewind. No substep state enters a save.

### Bow fittings and flight

`FrostFletching` owns the head profiles and the incidence, backing and depth calculation. `FrostArsenal` validates the optional main-hand imprint, quotes the first installation and reads the active head. The live character sheet and the matching armour class in combat use `FrostArmor.standard`. A volley snapshots the fitted head on release. Its fan shares exclusions, but each shaft tracks its own number of contacts. The sweep resolves plate state before any clasp can fail. After a bank the remaining flight can only hit once.

`Art.arrowhead` supplies the same geometry for the display, the nocked arrow, projectiles, recoverable pieces and freight. Embedded shafts follow the actual impacted joint. Released plates and shields adopt pins from that joint before the loose-body mesh scan, which includes the extra mass and reach. A fracture triggered on the opposite shoulder cannot collect an unrelated arrow. The bench animation consumes the shared verdict without running the simulation.

The journal's optional `arrows` row stores the opening head, released and connected shafts, body and blocked hits, multi-target arrows and longest chain. Validation enforces enough real contacts to account for the maximum and caps it at five. Older rows remain readable. No target references or projectile history persist.

### Elevation and draw length

A shaft has a 1.21 m length, a leading point 0.088 m ahead of the projectile datum and 1.372 m of projected reach at full draw. `FrostBallistics.nocked` evaluates the shared height and tangent there. The bow pose works backwards from the tip to the grip and draw hand. The launch sweep tests this first reach against the interpolated release pose, deducts it from range and spends only the remainder of the frame in free flight. Gravity is 9.81 m/s². A bank changes the tangential component at the instant of contact without resetting height. The guide, moving guard solver, mesh, sparks and lodged shaft use this curve. Guided staff spells retain their own motion.

### Crossing lanes

`FrostRange` drives moving guards from analytic ellipses in practice time. Derivatives orient the feet and the relative velocity determines front-rank clearance. `FrostFencing.lead` samples the same draw time and `FrostFletching.volley` profile as release. Before a shot, iterate interception at the future entry radius and count intervening guards. During flight, use the existing moving-body sweep. Keep the closest relative approach of a miss with its signed lateral direction. The HUD draws no predictive circle when assistance is off.

Each launch owns one row, shared by all its projectiles until the last is removed. Award the first valid incidence with `40 + round(60 cos² θ)` points. Fit a copied outfit on trial head changes. No exercise state is written into the equipped item.

### Limb flex and release timing

`FrostTiller` integrates short rotations over the unloaded centreline from grip to horn. Interpolate a pair of bracketing profiles to keep the two grip-to-tip cord segments at a combined 2.086 m. The bow mesh and normals are reconstructed from rest coordinates in section space. Read the recorded tip joint at bake time to recover the load on a seek. Rest arrays remain unmodified, including those shared between actors.

Release snapshots keep yaw, origin, elevation, speed and charge at launch. For a basic arrow, age starts at the leftover fraction of the simulation step. Reconstruct the centre shaft’s tail in the current actor frame, then transform to the bow joint after foot placement. After separation, damp the hand, string and limb return. These transforms never mark a hit or change a roll. All five heads use `Art.shaft` in the nocked, flight and stopped coordinate frames. Split pieces meet 0.64 m from the groove.

### Torsion battery

`FrostWindlass` owns an optional migration to three gate choices and a two-bit pattern register. The charge and purchase functions only spend while in town. The arbalest cradle rotates about a fixed trunnion. At release the model and the projectile share a 2.401 m shaft and the same muzzle transform. Derive nock position from spring displacement, then solve for each rigid arm angle at fixed cable length. Gravity acts after separation. The longitudinal coordinate in the free-flight equation excludes the time spent on the track.

`FrostQuarrel` tests continuous entry on the relative swept path of each moving shell. The impact list is sorted before spending penetration, one entry per target. The game passes its entry point, true travel bearing and slope into combat. Graphics pin the shank to a triangle on the articulated hull. Paired lines run through fairleads and use a projected upper envelope of the live shell mesh to ride over raised claws. Winch tension governs walking speed in the simulation. The render mesh never adjudicates damage.

`FrostProof` runs the same solver against three isolated reference formations and saves an in-memory sample tape. `Art.proving` transforms that tape inside the existing turntable. `FrostProofBench` owns inspection controls and quote invalidation. Closing the studio detaches playback and drops the controller. Journal rows keep gate index, pattern, shots, first and follow-on contacts, paid damage, tie count, duration in milliseconds and reduced travel in millimetres. The optional field permits older wall receipts.

### Joint response
FrostLimbs keeps up to six decaying impulses per struck actor. Capture orientation at the sweep intersection, the struck fastening, contact speed, mass and restitution. The trunk uses the existing world-space solver. The local damped angular response uses elapsed simulation time and delayed joint starts. Rendering samples the response without advancing it. Apply it after free-arm ready poses, then resolve bound weapons, hand attachments and floor contact. Death takes over immediately. Practice reset drops the impulses. Independent flight feather sockets still share the owl's batched material draw.

### Blade placement
FrostMelee.anticipate reuses the sweep intervals without committing any targets. The renderer samples the foe's current pose and keeps a short-lived plan keyed by the cut. The real impact wins over that estimate. Art.glance projects a neighbourhood of the articulated defence into the fighter's heading. The shoulder reach sphere bounds each candidate line. Test support along the cutting edge and at its tapered point separately. Reuse the hand solver for the chosen grip. During recovery, test the moving opposing weapon in the plane transverse to the sword. Changes to these poses, trail history and local impulses have no authority over hits, drops or save data.

### Material response of filings
FrostSparks uses the material at the strike to redirect the spray. Its bounded piecewise trajectory combines drag and gravity with the existing obstacle sweep and paving lookup. A landing can occur on a crate top. Each trail samples the same flight twice, so its tail cannot cross a bounce. The first few hot contacts reuse the tread batch for ground reflections, ripples and steam. Expiry and rendering never call combat RNG.

### Tools with offset heads
Art.haft uses the grip-to-face distance and the reach of the arm to define a cone of attainable shaft directions. It ranks grip positions and twists by clearance of both the knight's armour and the visible defence. It reuses the corner cloud and triangle checks in Art.glance. The grasp, edge and live trail share one tool-space position. Corrections stay in presentation caches and leave damage timing, attack decisions and game randomness unchanged. Guarded, wide and obstructed sweeps retain their existing constraints.

### Contact presentation and training history

FrostCadence bounds wall-clock integration to 180 ms in steps up to 25 ms. World step durations use the drill tempo. Present a physical hit before spending the remaining time on recovery. Consume hit stop once, carry eligible wall time to the next display frame and offset new effect ages by the simulated time preceding their birth.

FrostRewind is transient view state. Only a practice arena records poses. Store joint transforms, cloth, effects, point light, contact facets and revisioned local wear, keeping a rolling lead-in when the last exchange is pinned. Shared queues have 244 pose slots and a 24 MiB sample budget. Actor geometry, shared material resources and JS object overhead are outside that budget. Cap transient effect data per sample. Repose the existing inspection meshes and recreate short-lived effects under a separate group. Restore exact live transforms, material wear and dynamic buffers on return. No replay input reaches the World simulation. Normal saving and background progression remain independent.

### Distant grove

The shoulder and inspection cameras share deterministic folded branch sprays attached to fixed trunks on two radii. Generate a single local atlas once and retain it between visits. One material draws the crowns. The viaduct adds masonry, hanging roots, a ruined parapet and a gatehouse to the same static scenery batch.

### Weapon profile and contact convention

`Art.armaments.faces` specifies the reach of each face in grip space. The camera model, silhouette, trail and pose constraints share this frame. Sword sections taper the ridge, fuller and paired bevels to one point. The axe closes both shoulders of its swept edge. Blunt teeth sit inside the faces of the hammer. Keep decorative geometry outside the damage calculation.

### Heavy edge contact and lookup

`Art.haft` scores the measured outward normal and bent lead leg while fitting a one-handed pose. Oblique grazes project the tip back onto its grip sphere. At contact it tests small rotations about the actual grip-to-contact line against the current defender. Pose defenders first for these strokes and keep the reverse dependency for a bind. `Art.glance` defers a triangle range index to the second ray against an unchanged vertex buffer. The version comes from the live baked positions and invalidates after a dent, replay or other pose. These adjustments never feed damage, range or rewards.

### Plate relief in a moving frame

`Art` creates one tiling two-channel texture for peening and directional grinding from a fixed seed. Heights live in the equipment's rest frame. Both the studio and detailed combat shaders reconstruct a bounded surface gradient in view space from world derivatives. Profiles use separate relief depths and mipmapped scratches without altering silhouettes, attributes or batching.

### Material sound and the FX clock

`FrostFX.contact` associates the measured facet with its originating point in a weak map. `FrostFoley.stroke` projects blade motion into the normal and tangent, then the camera's right vector. `FrostMusic` mixes cached weapon modes and friction with the target response, pan, distance and undercroft reflections. `FrostSparks` scores real impacts along the ballistic path by remaining heat, speed and fragment weight. Up to three sufficiently separated transients are consumed once by the running effect. A jump, review or stale hit never schedules a delayed sound on return.

### Grip and impact

FrostArsenal.balance returns a centimetre-rounded band around the centre of percussion derived from the same mass, slider and pivot as weapon cadence. FrostSweep supplies the radial distance at the contact root and shifts the origin to preserve that relative pose at render time. The world counts an eligible physical edge only after occlusion and shield rejection. FrostImpact applies leverage before adding flat strain. FrostArmor scales the complete damped load before integer rounding and wear caps. Replays carry the centre distance, including the large-body offset that the HUD applies to both interval endpoints. No new persistent fight fields.

### Inlaid paving

Art.intaglio stamps a deterministic 6.24 m field for the current arena. A single linear mask provides joints, brushed metal and enamel beneath the same ground normals as the worn stone. The existing ground draw owns the texture and releases it on scene disposal. Only the outer rings and circular waymarks use geometry.

### Twin curved blades

Art.sabers owns the cross sections used for forging, sampling the edge and planning the grip. FrostMelee.anticipate queries each part with isolated state. The renderer keeps per-hand plans in a WeakMap keyed by the live stroke. On the first confirmed contact for a hand it replaces that prediction with the visible facet. If the first recoil has been replaced, refresh the opponent's pose before picking the follow-up. FrostBulwark.meet decides strike height for both previews and hit resolution.

The planner samples tangents about surface and approach normals and constrains the supported edge to the reachable annulus of the shoulder. During recovery it probes the neutral curve and nearby bands against the current opponent and the wielder's individual joint meshes. Retain a continuous quaternion branch for turns across half a revolution. Both blade histories sample world-space grips and spherical interpolation, including during hit stop. Neither plan nor history is serialized. Charged, bound and broad attacks retain their authored techniques.

### Two-hand grip and contact

FrostSweep supplies the distance at the first actual intersection of the moving actors. FrostTechniques carries the short-grip flag on a local hit origin through FrostImpact and FrostBulwark. FrostImpact.projectedPlate is a read-only forecast for a heavy windup. Only the live hit can move feet or break armour.

Art.staffwork samples the spear point, crescent and ferrule against an outer triangle. Intersecting the shaft with both shoulder reach spheres gives a legal range for each palm. Prior elbow bends are carried between poses to prevent reversals near full extension. The hands may slide, the shaft remains rigid. Art.clearance shares the in-progress joint-space triangle tests with the sabers. Sweep previews and confirmed contacts are weakly keyed to the individual stroke. The first bearing drives the weapon, each confirmed facet gets its own outward glint, and the trail follows the moving end. A missed prediction can only affect the pose.

### Oriented creature bodies

FrostPhysics.closest minimises the separation of finite spine segments. The existing support radii form the rounded ends. Contact normals drive inverse-mass projection and the impact point used for debris. Walking is subdivided and only the entering component is clipped at a solid body. The player can still evade through it. The same spine projected onto the attack bearing informs crowded poses. For normal halberd blows FrostTechniques.bearing uses the midpoint between centre range and the closest axis range at swept contact. This leaves the maximum attack radius unchanged.

FrostWild.gait supplies the bearing and speed used by both locomotion and the visual windup. The mesh ray starts outside the snout or forelimbs. The grip acquires the remaining approach distance for a walking automaton and releases the joint smoothly after a shove. Reconstructed trails always trace a single local end, including when the forecast is revised at contact.

### Yard displacement and confined guards

Only an explicitly selected mobile partner receives ordinary mass-scaled impulse in solo practice. At launch capture the origin and initial speed. Sample position and velocity after the motion solver, including deflection, so the brass marks and the score always report net travel. The replay ring stores numeric copies while the marks are fresh. A target swap replaces the encounter, remaps sight and click focus independently and clears the prior kick. Hero preparation and the entry and exit of a halberd cut blend from the same guard. Measure free space against the projected reach, orientation and lift of nearby shields. Use it to narrow the grip and withdraw the resting sabers.

### Support under knockback

Footwork reads real displacement in the actor frame and the residual knockback velocity. Reconstruct the launch magnitude from the shared exponential drag. The falling-side boot swings while the other stays locked to its last stamp. Release only the excess translation past a bounded hip-to-ankle reach. Keep the recovered stance until another action calls for a change. The renderer batches the measured scuff into the existing footprint mesh, looks up substrate at the contact and plays one positional scrape, independently rate limited from heel strikes. No game impulses or rewards originate in the foot solver.

### Terrain-dependent footwear

FrostTraction owns the existing deterministic footing field and maps nine surfaces to four tread responses. A validated optional imprint.sole on forged slot 3 distinguishes never-modified boots from paid stock tread (0). Equipment quote, travel, step speed, dash recovery, player stats and the workshop use the same rows. Travel applies exponential decay with inverse scaling on the character's free impulse. Initial speed, mass and collision response stay in the physics system. The quote models 6 m/s on flat, unobstructed terrain.

Each boot carries its own underside geometry on the existing articulating foot. Foot support measures the entire dressed boot. Treads resolve their atlas cell at emission and retain it after a wardrobe change. Proof prints crop the identical atlas. Audition plays the positional step and skid synthesis through the effects bus. Equipped footwear is in the audio cache key, with a separate neutral path for metal debris.

### Moving shield contact

FrostPhysics keeps two damped modes per braced defender. At impulse time it rotates the decayed coordinates, preserves position and adds the incoming normal and torsional impulses to the velocities. The relative grip pose and the horizontal contact frame share centre and yaw. FrostBulwark and FrostShieldRush project into that frame. FrostPhysics.guardSpan supplies the finite profile at each height. The smith builds the copper and frost meshes from its vertices with a separate liner and raised ornament. Broad shield drives also respect the boss relief.

Aiming and static flights solve the curved surface analytically. During rebound or a turn, a relative sweep tracks the plate and the projectile in time order, explicitly visiting the latest impulse. The first entering intersection inside the outline becomes a shield-local pin carried to the end pose. The receiver still resolves an individual visible triangle for contact detail. Flight and material effects share the resolved point.

### A shield carried through successive attacks

FrostBrace belongs to the encounter and reads the active combat snapshot, fitted shield and traction model. Track the initiating physical key or pointer, so another release cannot disarm the player. A tap keeps the existing 180 ms counter window. Only a free hand with a reserve can enter the hold after 265 ms. An early interception consumes the counter window once. In the planted stance the same board sets its finite arc, exertion, turn limit and transmitted impulse. Bearing and attack type set the additional cost. Arm strength depends on armour, block and break bonuses. Prevent rotation during recoil or actual board compression. A shield drive takes over the held input.

Send exactly one knock and one trunk impulse on a sustained stop, even if barriers absorb the life cost. Preserve the old contact through hit stop and only then load the wrist, elbow and legs. Preserve an existing opposing shield mount. Paying the wound must not generate a second torso strike. In the defensive drill sample net travel until intentional motion resumes. Keep shield contacts on the timeline when thorns or an automatic counter land on that tick. Reset the sample with the encounter.

### Relative sweep against the player's shield

GuardFace publishes the same three outlines and raised bands consumed by the armour mesh. Precompute contact facets in board coordinates once. During a cast, carry the previous wrist mount in the shared missile pose history. Transform the relative projectile path into the moving shield frame. Intersect the accessible facing arc and use a separating plane at each nearest triangle point to bound the next approach. Include the curvature of a descending cast and rotation of the frame. Compare the earliest interception against the body, independent actors and intervening cover. A resolved miss cannot receive another automatic frontal block. The hit supplies a local contact for the pose, surface resolver and F3. Full armour detail, dyes and light effects remain independent of game balance.

### Intercepting a moving weapon during the lift

FrostBrace integrates lift and fatigue for the part of each simulation step spent above the lower stop. A held request can be queued during the opening guard. Lifting pauses under recoil or opposed pressure. Pass the old angle, mount and arm extension into both sweeps. FrostGuardFace uses a common three-dimensional board frame for the visible mounting point, an incoming missile and a rounded finite weapon edge. In shield coordinates, project the closing motion of both edge endpoints onto the current separating axis. Include acceleration and wrist movement when advancing to the next possible facet. Compare the first stop against the body's contact time and intervening cover.

FrostThreat shares that result between the wind-up forecast and the resolved swing. A missing board field retains the tap behaviour. An explicit miss bypasses the maintained guard, including its knock reduction. Keep the local stop through the grip solver, impact sparks and replay. The edge of a visibly worn shield yields less than the centre. Cap plastic set on both sides using the material, rolled rim and boss. Leave decorative scratches and the second saber independent of the shield field.

### Keeping a drawn weapon clear of both fighters

Keep a measured outward direction at the point where the finite edge stops. On the rendering side, transform it with the receiving wrist. Cache supporting points on the hostile weapon. Rotate the family of possible grips towards the facing facet and fit the upper arm using the intended landing posture. Keep a solution between forecasts only for the same stroke, adjacent points and a stable normal. Releasing the hold, winding up again or moving out of reach can invalidate it. The combat solver owns damage and the contact time.

Use the lifted, gathered pose as both the start and the end of a checked attack. Blend the hand and tool in body space, then solve the elbow. A compressed grip must leave room for the blade, the crossguard and the end of the handle around the chest and helm. During the withdrawal let the steel first rebound along the received direction and then turn out towards the carrying hand. Accelerate the actual weapon only once, including when several simulation steps precede one draw.

In crowded quarters the halberd wielder flexes at the knees to get the counterweight clear. Apply the shift to the hips before the feet are planted. Transfer weight forward over the same interval used to drive the short end. Prefer a slide through the palms when bringing the shaft around a moving animal. Keep hand placement, shield hits and target facets in the same view-local forecast. Clear any lateral trunk displacement when fitting the next pose.

### Six-strike shield lesson

`FrostRelay` lives under open guard practice. Each visitor carries a transient `tutor` index, reused by threat selection, armour, models, focus and photo captions. World zone, movement limits, resistance and footing still belong to the chosen yard. One active guard approaches and turns before committing. Recovering ones withdraw to separate posts through normal movement, inertia and collision. Only the lesson tempo changes the simulation clock.

A single snapshot of combat counters at preparation is compared with the post-sweep result. A manual stop requires an actual guard record and no exhaustion. A lost wind-up without a swing or crossing repeats. A paid stop retains that impact's displacement reading until it settles while the next push gets its own reading. The six receipts, selected row and visitor state are encounter-only. No changes to save fields, journal, loot or supply rules.

### A wound beyond the board

`FrostThreat.landing` projects a cleaver's first contact back from the weapon-expanded volume onto the rounded top of the knight. Forecast and hit use the same location and inclination. The renderer casts into ordered worn mesh ranges, excluding the held gear and ignoring the soft plume on a chop. Short guard and held-board deflections use their own receivers. Bind steel carries the selected edge from a stable forearm pose into recovery, orienting the wrist from the broad contact plane and directing sparks with the local facet. The exact trim may change the visual material and wear while the hit record and saves stay independent of rendering. The actor's original fittings supply a label for F3. A weak reference keyed by the lesson retains text only for the six receipts.

### Five load paths under a cuirass

`FrostLining` is a deterministic calculation shared by the smith, the combat model and the dressing room. An optional integer in slot 1's forged imprint identifies the attachment. Only the initial mounting consumes stock. The wearer's transient state has five independent strokes. A steep drop goes through the shoulder yoke. Horizontal direction in the knight's frame assigns other impacts to the rib straps, sternum or spine. The normal and weapon axis determine how much force is transmitted. Use the existing blade load and reset stroke in simulation time. A switch between weapon sets preserves the state. A new trip or drill resets it.

After the mitigation and guard rolls, only a committed melee weapon striking an unguarded body compresses a fitting. The integer damage left by the pad is passed to the ward pipeline. The physical response damps joint motion, lift and recoil along the initial push direction. Gear selection, angle, the saved damage and the contact remain stable during review. The worn surface resolved on the rendered mesh identifies what the weapon touched. Five moving support joints follow the model's compression, including under F3 playback. They never decide the damage or roll additional effects.

The optional journal pair `padding` contains the equipped lining number and total prevented damage. Receipts with no lining preserve their previous shape. Each visitor's receipt retains the exact immutable hit while the live stroke can continue to recover.

### Swept jaw and landing

`FrostPounce` owns the pivot offsets, four tooth volumes and sampled leap. The lane uses the extrema of the moving teeth plus the knight’s support radius. Every tick intersects short segments at fixed phases with the moving knight and the same shield facets used by projectiles. Resolve the earliest contact through the usual damage and parry handlers. Store at most one pending recoil on the animal. A dodge consumes this attack. Neither posing nor opening a replay can roll damage.

A close wolf commits to a lower second curve when the wind-up begins. A weak map links a contact to the worn triangle chosen by the renderer. For a short compression the actual joint carries the tooth and spark. The neck eases out of the contact and the forepaws plant before the hind feet under recoil. `Art.paws` uses the rigid-leg solver with opposite bend directions for forelegs and hind legs. Each paw keeps a world anchor until it lifts and uses a lower hull from the actual pads and claws. Paw marks use the sixth tile of the existing footprint atlas. Actor-local counters prevent a second pose or photo pass printing a second track. No per-frame pose or surface data is saved.

### Pressure front

`FrostQuake.entry` solves for the first intersection of a horizontal path with both moving edges and both fixed limits. The active subinterval clips the knight’s movement to the portion after the ram lands. A spent front remains visible but cannot wound a second time. The normal and ground sample come from the crossing. Terrain scales the impulse, tread scales sliding resistance, and the existing spell rules decide damage.

`FrostQuake.ram` supplies the chamber, shoe, vent and recoil state. `Art.hydraulics` plants the moving leg endpoints before compression, then recovers one tripod at a time. The annulus mesh follows the same radius function as damage. Rewind selects a boot triangle under the actor. Only the drill keeps the displacement receipt.

### Feather flight

`FrostTrajectory` shares the relative segment test and interpolation of the shield pose between animal attacks. `FrostPlume` clips movement on both actors to the time between release and the first wall. The tip has a 147 mm radius. Each shaft pitches along its own descending path. The body contact time bounds the moving shield test.

Successful active counters turn the original projectile in place. Its new direction is locked and the unused part of the tick belongs to the return. Damage and stagger require a separate collision with a living enemy. The existing staff spell reflection stays independent. Markers capture contact coordinates and velocity without retaining any world objects.

The wrist and beak joints supply the draw animation. A fragment lodged in a surface is attached in joint coordinates. A stun eases the wing beat without reposing the joint on the impact tick. Other shards use the existing floor and wall rebound solver. The practice clock only slows the current drill.

### Shield fittings

`FrostEdging` folds each of three shield outlines into a closed strip. The same triangles are passed to the articulated grip and both sweep solvers. `FrostGuardFace` lazily caches optional caps and blade wedges. A stop carries the fitting ID only when the accessory won the actual closest contact. Visual studs, flutes and stitching do not enlarge the collision volume. Held rotation and drain apply to the whole board. A separate effort and recoil factor applies at a flange. The material flows through the contact mark, quill and review.

The fitting bench rotates a grip from the studio actor. A mouse pick is unprojected onto its local plane. Five perpendicular pellet sweeps share the chosen point. Pending changes use a temporary imprint until the workshop transaction succeeds. The original item owns the bracket. An explicit zero preserves the paid socket when the rim is removed. Old items omit the optional field entirely.

The optional journal tuple stores the opening cut and total flange catches, including a second shield drawn later. The count may never exceed blocked hits.

### Planted press

`FrostQuake.hub` is the outer radius of the actual bronze collar on the descending shoe. During a cast the knight uses that collar for movement and knockback while weapon hits retain the longer carapace. The stride solver measures radial distance lost over a chord. Exact overlaps on dash landing resolve along the last facing. Separation applies a positional correction without converting it to damage. A real knock uses the bronze restitution and the live shoe elevation.

The walk clock advances with actual displacement. The rejected part of a step loads a short world-space shoulder lean. Idle shoulders and knees take that pressure before the foot solver plants both heels. Attacks, raises and hit reactions take precedence.

### Bonded quills

FrostPartners.socket is shared by the draw pose and projectile creation. Each ray carries a separate launch height, descent and distance budget. FrostMissiles.poses records moving victims before integration. FrostPartners.feathers clips the remaining time after release and the interval before a solid, then runs FrostPlume.sweep after separation. Resolve contacts chronologically with a victim set scoped to that fan. Free flights end at the first blocker or the play boundary.

One practice frame can store up to 24 short companion contact records. Pose buffers and particle geometry stay shared. FrostReview keeps the selected contact separate from the frame index for keyboard selection and camera focus. A constrained fit on the marker positions separates crowded mouse targets. Neither clock nor frame time changes.

In practice only, FrostCadence samples long frames while weapons or projectiles are moving. Samples advance the regular rigs and effects through the same physics steps and give the consumed time back to the pose clock. Only the last slice paints the scene. A hit always stops the loop for presentation. The pause budget, quarter speed, F3 memory ceiling and idle expeditions use their ordinary clocks.

### Spring mortar

FrostBrazier.solve uses a shared pivot and barrel length to compute elevation and muzzle velocity for the flight interval. The projectile and its tail sample the same ballistic function. The shot commits at release. A conservative footprint pass rejects distant obstructions. The narrow phase bounds squared distance to each solid over the curved segment down to ten micrometres. An intact beam, crate or furnishing has finite height. A missing tile, room partition or closed door blocks the entire trajectory.

A low press activates the actual spring and alternating tripods on the bonded chassis. Reuse FrostQuake.crossing with an inner radius of zero and a contact set per front. Each of the three fronts has its own launch time, angular obstruction samples, floor resistance and material response. A wave beyond a barrier cannot hit a target through it. Advance after separation, with the same actor history used by the owl. Ignore secondary triggers on the caster and keep the established companion payout. Rewind stores the wave number, paving, contact distance and surface separately for each victim.

### Bonded jaw and weight transfer

FrostPounce keeps separate sampled paths for the defensive tooth clusters and the four tapered tips. FrostPartners owns the bonded scale, windup, lane lock, active interval and recoil. Resolve the first swept contact after body movement, using the same relative clock as the missile pass. For rotating animal bodies, bound the step by relative linear speed plus the turning speed of the farthest spine endpoint. The first valid collision spends the strike. Subsequent movement cannot change the lane.

A leg bite consumes stance without breaking shoulder fasteners. The local contact side chooses which leg retracts. Footwork reuses the recovery step during a shove to avoid duplicate plants. The smaller canine rig keeps its paw stamps in world coordinates even though its visible body lives under the companion transform. Impact effects use the triangle and facing from the recorded pose. Camera selection checks transformed mantle triangles as well as solid geometry.

### Claw contact and shell vanes

FrostPincer provides the pivot coordinates, armature angles and tips for both the rig and collision. Solve a pair only during the approach. A committed cast tests eight points on each moving claw at fixed phase boundaries against the relative motion of the body or spine. A hit on the approach stops movement and triggers a second sweep on the shortened path. The arms may each stop, while a set keyed by the actual target prevents double damage.

Each living ward owns a fixed birth angle and time. Select a curved vane by incoming bearing at impact. Store its world point, load and paid amount before clearing the charge. Each neighbour begins its own damped response after the wave travels one sector. Copy the guard meshes through the existing bounded effect history, which stores every panel's independent matrix, tint and opacity. A guard mark contributes zero damage even when another mark records a penetrating wound.

### Downloadable desktop directory

The single-file game remains the source of the offline distribution. The release command `npm run build:offline` packs the PNG sheets into WebP with the pinned build-time Sharp encoder. Keep the icon unchanged and preserve all existing WebP files. Translucent sheets use lossless mode, including partially covered pixels. Opaque backgrounds use near-lossless RGB encoding with a hard limit of two levels in each colour channel. Decode and verify the dimensions, every alpha value and every visible colour sample before embedding. The cache depends on the original bytes, encoder options and codec versions. Cached entries undergo the same validation. Loose and native builds always ship the originals.

After encoding, `scripts/portable-folder.js` walks complete inline scripts and styles in document order. It keeps small blocks inline and moves large ones to numbered, parser-blocking files under `game/`. Images and other dependencies remain embedded in those blocks. Neither a local HTTP server nor file-based fetch privileges are required. The writer rejects oversized packs and reconstructs the original byte stream with SHA-256 before emitting checksums. It never reads user profiles. Only the game, license, printed instructions, desktop guide and checksums are included.

Release the playable directory under an isolated version tag. Use a separate tag for the two large desktop archives with Git LFS. The source tag and the game branch contain build scripts and documentation. Keeping these three trees separate avoids committing executables to the development branch. A new version uses new tags to keep previously published links stable.

### A shared campaign and a separate rescue encounter

Model code owns eligibility, resource debits, outcomes and save validation. The keeper’s field book reads the same objectives as the HUD. Opening a page cannot advance a quest, consume combat randomness or award resources. Validate new sections independently and initialize absent sections on existing harbor saves. Keep salvage, orders and the working bridge independent from the finished chapter so early campaigns benefit immediately.

Use a dedicated encounter with a distinct battle log identity for the sky whale. Preserve the original five campaign indices, the siege and the wreck. Reuse character movement, weapon collision, support, equipment and status effects. Place attack tests and legible warnings on a common clock. Bind a separate articulated surface rig and stage to that simulation. Only completed outcomes persist. Never store rendering state, live targets, timers or copied profile data in the save.

### Desktop image quality

The renderer owns an optional, bounded linear-light pass. It reads the resolved WebGL depth and color of the live scene. The color pass must retain white-point and hue differences in fire, hot metal, amber and ice. Sample obscurance in metres from the inverse projection, suppress bleed over silhouettes, and keep the UI in a separate sharp layer. Recycle render targets across scenes. Preserve cached software scenery, offscreen reflection and depth passes, and the low-cost rendering path. On unsupported contexts rendering continues without extra targets. No part of combat, hit testing, RNG or save state depends on this pass.

### Local save integrity

Keep the existing campaign key and importer. Obtain an exclusive Web Lock where it is available. Independently compare the latest observed raw localStorage value on every write, including restore and reset. Read storage only through the interface in the active renderer. The in-memory owner, local checkpoint files, portable backup and single replacement rollback all have different lifetimes. Do not put a lock token, graphics preference or export history in the character schema. Invalid primary bytes must survive recovery. A full extra checkpoint slot must never prevent a regular autosave.

### Living streets and conversations

Keep town dialogue as a read model over civic and neighbor state. The same command paths own settlement and spending in the council and in the square. Re-evaluate a choice immediately before acceptance and preserve the avatar's street position when the town recomputes stats. Only the view owns turns, emphasis, visitor focus, camera and eye/jaw pose. Cancel approach on movement or a scene transition. Render a single live, depth-tested camera, retaining the existing projection for return. Town actors, celebrations, the material atlas and software backing store have one owner. A relationship memorial is derived from completed chapters and cannot grant duplicate rewards on load.

The city calendar supplies seasons to the old town and the south district. Ship flags and pier activity use real charter states. The initial unchartered town has no simulated history. Settlement never reads a camera or the local operating system's season.

### 单一城池的战斗状态

守夜以活动战斗字段 `g.vigil` 和独立战区 8 进入。既有 `FrostVigil` 仍然只负责战斗记录里的盾面复盘。新规则放在 `FrostNightfall`。战斗从现有建筑、街坊灯和远征编组取一次快照。街巷查询统一处理步行、敌人寻路、武器视线、飞弹和灯绳阻挡。速度和碰撞按模拟时间计算，画面只读取姿势、关节与事件。只保存结算结果和已获得的奖励，不把渲染对象和临时敌人写进存档。

近景交谈和外观预览沿用角色当前配色、服装和骨架。软件渲染可以按设备预算更换光照和分辨率。面额、暴击、穿透、格挡、箭矢轨迹和判定仍由相同的世界模拟提供。

FrostCrossroads 按 World.accessible 与各玩法实际状态生成秘境目录。使用既有场景切换、输入、存档与首领模型组件。重绘不改变任务、编组、难度解锁或游戏时钟。

驿路地形的采样与模型顶点共用格距和三角剖分。立柱、石座、散石读取实际网格落点。村落地基和台阶只调整道路边缘以外的地表，不改变玩家、灯车和敌人的碰撞面。

FrostCounterplay 仅消费已有招式的计时和碰撞预测。动作用键读取 PC 映射。倒数、可架挡、攻击落空、破绽状态随当前站位更新，互斥于练习场专用教学。提示不输入战斗动作。

## 近海引航与登舰

FrostSeaway 只拥有航路解锁、回港印记、船首像和登舰停泊点。海图和操船模拟独立于浏览器与渲染器。航行中沿用 World.advance 推进城镇和横版远征，禁止重入、重复结算及随未完成航段发奖。FrostBoarding 在现有战斗世界以限定场地运行，独立计算通关，无王庭次数。新档、历史存档和导入共用同一套规则，缺省创建空进度。显示与声音消费模拟事件，不反向改变命中。

### 东码头与空存档

- 常规启动先取得进度写入锁，再读取主存档。只在主档确实为空、非恢复模式且设备能够读出存储时调用 `FrostArrival.open`。已有角色、独立测试档、存储被禁用、文件异常和另一个持锁窗口都保留原有入口。
- `FrostWrit` 维护单次试装草稿。预览采用现有部件、衣装覆盖和真实攻击间隔。确认时核实角色、部件、穿搭及容貌仍与原来一致，保留原装备对象的身份。存档只增加可选的 `callSign`。称呼按 NFC 校验，HUD 和街坊开场对白只以文字节点显示。
- 码头复用装备室渲染器。衣装、动画、双臂、披风和落脚共享战斗角色的绑定。 `Art.muster` 在透视相机中估计整个连段的兵刃运动范围，再依据实时投影补足留白。近景低垂兵器，长柄使用双手轴线约束。`Art.salute` 在隔离的预览上下文中采样武器轨迹、弓弦、箭头和星弹。所有权随镜头关闭释放。
- 新玩家试装期间不开始远征、不保存。导入时不信任文件名或预览文本，只接受校验通过的正式档包。确认后重新核对写入者，按实际离线时间结算一次。此时没有在用的旧角色，无需生成虚假的回退备份。回城复访码头时保留正常远征计时和自动保存。

### 战场和暂停

- `FrostRhythm` 在一次战斗中最多保留一个待出手指令，使用模拟时间，手部动作、武器和角色变化时失效。跟随镜头的海平面与远景都在各场景的局部坐标中计算。跟随只修正水平位置，保留甲板与浪面的高度差。
- `Art.fjord` 仅在共享纹理上对山体分层，用世界视线算太阳方向，用局部位置算岩层与雪。 `Art.citadel` 合并每个地标的静态建筑、窗火和流光。烟雾单独绘制。镜头剔遮只触及场内可交互的物体。
- `FrostInterlude` 读取战场和小队时钟，菜单选择沿用 `play.js` 的操作派发。页面更替时清除键盘回调。`FrostHandbook` 从逻辑按键和本机配置构建索引。搜索词只做归一化和匹配，不插入 HTML。战斗按键在查询期间不透传至战场。

### Kindling in mainland arenas

FrostKindling owns the optional objective and the two points in the existing arena. Combat ticks advance fireflies, pressure and reflections. F2, HUD and desktop projection use those same coordinates. The idle clock only latches a single assistance event after a deposit. Never apply a reward on render or entry. A cleared pair and victory are both required before updating any trophy or objective reward. Quick play and fleet legs continue to share the encounter engine. No trial profile is imported or promoted to a playable slot.

### Mainland falls and cold entry

A lethal event snapshots a mainland lord into a presentation remnant. `FrostTopple` uses ground-constrained motion, mass, available room after yaw, remaining padding at the hero and 96 Hz piecewise ballistic samples. `Art.motion` writes world-space contacts from posed lower and upper armour. A second, ordered effect reads them immediately. It releases its own instanced fragments and never writes back to the opponent, loot generator or recorder.

The PC loader counts decoded sheets from both image groups. Terrain has no fixed step count. Its caption is shown only while preparation is pending. On software WebGL a cold return near a change of season or the last feast shipment compiles real materials before the first draw. Advance only by actual elapsed time. A short-lived live scene can bridge the boundary so the outgoing city does not require a second full panorama. Profile changes, leaving the city and pausing the convoy cancel that path.

### Battle previews, duels and season planning

Each entry in `FrostGlean` refers to a live drop or a retained piece from the current battle. A WeakMap ties the selection mark to a single trophy list. `FrostHallmark.delivery` serves both the capacity preview and collection. Movement still passes through the world click handler. Only label visibility is a device preference. Equipping, salvaging and saving remain separate actions.

`FrostPrism` records a confirmed attack, freezes its bearing and checks a station when it locks. The world simulation owns contact, return strikes and the once-per-duel expedition assist. The 3D afterimage keeps separate joints and shared read-only meshes. `FrostPrismUI` projects the same station coordinates for the order button, paused map and report. Only completed duels affect records and keepsakes.

`FrostWardplan` compares a copy of the current district with a draft over the same calendar. Both use settlement rules and start from the same inventory. A route choice is hypothetical. Recheck the plan against the current city before charging any materials. Close spectators use articulated bodies and cart contacts. Distance chooses the street representation independently of production.

The mainland arena uses one view and its inverse for rendering and pointer projection. Town, close pursuit and the photo camera retain their own transforms. Stone relief and candle windows belong to static scenery. Their geometry cannot alter walking or striking ranges.

### Grounding figures in the harbor

`Art.physique` adjusts the hero's rest shape before clothing and weapon bindings are measured. `Art.foeTailor` dresses enemy rigs before skinning. A joint on the live rig gives the pursuit camera a protected area for damage numbers. `Art.landing` forms the east pier. `Art.obelisk` returns a fixed gate plus a moving dial, mist and drifting points. The moving group remains outside the cached town surface. `Art.vespers.profile()` identifies the projection for local software rendering. An incompatible harbor pass is ignored.

In the canal district `Art.canals.sound` places the foot of the closest island outside the furthest building. The sky's far plane encloses every island from every room. The same layer of harbor mist is sampled in the normal and software pursuit paths. Mountain folds are continuous across the seam, with a packed per-vertex direction and a local rock texture.

The world emits the net damage as before and an optional third argument containing the impact origin. `FrostInjury` projects the incoming direction through the current camera's right and up axes at hit time. A glancing pitch has a small, bounded vertical response. The cue has no input surface. It replaces its previous animation and never writes to the save.

`FrostPilgrims` holds poses, ground registration, weapon sockets and atlas bounds for the side expedition. `FrostTroupe` selects a pose, and the scenic renderer places its feet at the same coordinates as the combat log. Full-size, compact and replay views use the same pose clock.

The mannequin camera reads its CSS box before measuring the weapon silhouette. At rest, a two-dimensional copy retains the final pose. During rotation a transparent WebGL layer follows the box and the copy handles input. Resizing and enlarging use the same aspect and a 2.5 megapixel limit. The stone dial keeps its physical radius when the death viewer widens the root for a fallen body. A single floating fitting does not need floor contact.

`FrostWayside.passengers` lists each rescue occupation in route order. Its row function resolves the speaker and companion without changing an encounter or consuming a new random number. The generator uses the same order. The work of shaping the coat, keeping the shoes planted, turning the head and levelling the lantern is finished before packing, leaving the player with a small number of sprites per frame.

### 装备间的实物对照

拾遗用物品对象和部位模式识别一个试穿对象。切换身上与试穿时只重建转台的模型，复用相机角度、裁切、照明和列表节点。切换物品或从部位切到全身时重新取景。对照双方通过同一个守关者模型估算输出。装备留影在同一渲染器中按当前相机单独绘制，最长边 3072 像素，总面积不超过 5242880 像素。同步复制完成即归还底座和渲染器尺寸，再异步合成背景或直接导出透明通道。照明不写入角色进度。

### 沉城屋脊与三座秘境的地表

`Art.canals.scene` 根据地图选择地块，让 `Art.belfries.house` 把每一间阁楼、炉房或钟楼写到同一批几何里。原有地图随机序列只决定街区的房屋类别、灯火和后续桥拱，屋顶与烟囱的细部另用位置及高度生成局部种子。通行格和战斗碰撞始终以 `FrostCatacomb` 为准。

`Art.flagstones` 以世界坐标绘制一块 24 米见方的材料图。三个线性通道记录高度、色差和苔痕、炉口或冰纹。暮林按旧铜圈铺设错缝石材，炉房按排布设铆接板，冰原沿相邻种子的中垂线切割浮冰。相机改变时，用视图空间的表面梯度计算边缘明暗。中央纹章仍用原有的独立遮罩。材质编译时按需分配地表纹理，俯视、跟随、倒影与摄影共用，销毁中央纹章时一并释放。

`Art.paving` 的镜面与雨丝使用同一份落雨函数和时钟，两个采样网格都以东、北为正方向。每条雨丝的下端按剩余时间靠近地面，相位回到零时，涟漪在同一位置展开。摄影定格时两者同时停下。暮林后方的两层薄雾使用天空已有的云场，透明材质只测深度，避免覆盖近处的战斗信号。

### 远征牌

主画面右键点远征牌、左键点小窗图标或按数字 1 左侧的键都调用同一个开关，只改变 `s.mini` 并保存。按 P 和点击牌面仍会打开小队调度面板。战场输入持续有效，离线时钟、每五战的首领进度和路书切线保持原样。`FrostCompany.parcel` 调用入库所用的 `supply` 预估当前一路的战利品，仓库将满按剩余空间截断，休整时返回空值。

### 近战取景与反光

- 近景只读取已存活的敌人、锁定结果和玩家位置。FrostChase 在主角和目标之间比较两侧的视线，镜头速度取决于时间和附近的人数。中键拖动立即清除惯性。首领、战后慢镜和登船保留独立镜位。
- FrostDaylight 在场景里写入主角位置和包围程度。实际武装顶点决定衣料与金属的冷暖反光。光圈以外、单打独斗及展示间不受影响。三条着色路径共用同一计算，没有额外绘制人物或复制几何。
- 小窗相机使用远征本身的进度，绘制完成后恢复变换再画血量与士气。海上、寻宝、低动效保留全幅。暂停、重看或改画幅不产生物资。

### 桌面坐标

`FrostViewport.fit` 从可见窗口的 CSS 像素计算逻辑宽高。宽高都超过 1920×1080 时，在保留整个宽高比的前提下按短边放大。系统缩放已经进入窗口尺寸，只有画布像素密度再读设备倍率。主场景的精细画质在有硬件加速的大屏上允许至多 8294400 像素，软件渲染沿用原来的上限。

`play.js` 在世界画布的指针入口转换一次坐标。`pilotage.js` 自行处理海面捕获，小海图继续按自身边界计算。DOM 小窗、名牌避让与滚动托盘通过 `FrostViewport.rect` 或 `box` 换算边界。

### 地面、衣料和降雨

`Art.paving` 在 CPU 上用和地砖着色器相同的坐标读取水膜。鞋底取实际支撑脚，击地取武器落点。玩家和敌人的波纹分别写入两格和四格循环缓冲区。离开暮林就随场景释放。浅水与深水的击地音来自同一个接触事件，音效沿用材质与距离的衰减。

`FrostDaylight` 在提交每帧时从当前场景读取下雨状态与时间。装备上的水珠按衣物和甲片在原姿态中的位置取样，再从当前三角形计算重力方向。进试衣间、定格和恢复战斗时分别按所处场景取值，无需另建人物副本。沉城的货摊和外水沿用跟随镜头的雾色，切回俯视后还原。

### 东码头的近景

`Art.muster` 在换装时量一次 `pierHead` 下的几何。对每个顶点，最高投影发生在它转向相机时，最宽投影发生在相机与其旋转轨迹相切时。镜头位置仍与眼球追焦使用同一组参数。改变胶片窗口的偏移和视场角，避免转动时反复变焦。

`Art.likeness` 共用脸部和装备的网格批次。归一化的有符号字节将表皮、唇面与角膜区分开。阴影、视线、光源和合眼都沿用当前几何。装备表面的工艺、碰撞槽位、角色存档保持原样。

### 战场骨骼与碰撞面

`Art.warrior` 在实战中使用 `Art.poseStream` 同时变换顶点与法线。每个角色独占固定页数的内存，依次放置 4×4 关节矩阵、输出位置与法线、局部位置与法线。三维绘制、取点、受损和回放共用同一套输出。向量指令的两路都用双精度进行矩阵乘加，只有位置接收平移，写回时才舍入为单精度。动作、支撑脚与布料仍由同一套控制器求解。

面部软组织保留原缓冲，弓臂弯曲、护甲凹陷或回看旧伤临时切换数组时也走原计算。静态衣架和其他模型沿用原路径。无法编译模块、主机禁止指令、平台分配失败或单体超过 96 页时自动回退。可读源码在 `scripts/pose-stream.wat`，以 WABT 1.0.37 和 `node scripts/build-pose-stream.js` 核对，只有修改指令后才需要加 `--write` 更新内嵌字节。游戏和离线构建都不调用编译器。

### 大陆秘境入场

三座秘境的守军由 `Frost.lineup` 列出种类，开战时才选择出生角度和目标。整备画面下，`Art.garrison` 将三批守军分帧组装。装配不推进战斗，也不领取任务或花掉第二份补给。每次装好一个角色后检查本帧耗时，再决定是否装配下一个。全部装好后，等首张战场画面画好再交还键鼠。

`FrostView` 按出场的波次和种类接收模型。装备凹陷、插箭、倒地都留在该实体上。提前回城时，未登场的模型交给整备队列释放。其他战场、增援和特殊敌人仍按自己的出生事件创建。

### 冻结画面的取景

进入定格时沿用当前战斗镜头。大陆三座秘境的普通士兵和骑士在换主体或复位时由 `Art.portraitArc` 取景。用当前姿态按部位采样，投影到 22×32 的小深度图，比较面甲、躯干和四肢的可见面积。确定角度以后用全体顶点及镜头视场角求平移与距离，留出下方操作条。手动转动、缩放和移动时不再自动选角。战兽、首领和特殊场景保留专用取景。

「只看主体」把原取景和选中的演武帧保存在本地相机对象中。屏幕与原图导出共用 `FrostStill.render`，绘制期间临时隐藏其他战斗角色、飞弹和散落物，结束时只还原这次收起的节点。演武命中特写恢复全场，避免看不到进攻的一方。支持浮点渲染的自动档和精细档沿用景深着色器，普通渲染路径也能独立取景。

### 装备落地

战斗逻辑始终以掉落对象的坐标和身份为准。离身后的装备沿用穿戴时的材质、轮廓及铭文，渲染器只做平放、避让、贴地和视口投影。偏移后若落在不可通行区域则收回到通行面内。拾取指令需重新找到该对象，结算时仍走同一份战利品记录。定格取景只改变可见性。

### 暮林残廊

`Art.churchyard` 以独立种子给石栏、藤蔓和火笼配形。泥灰线、吸水变深与法线浮雕只影响本次实例化的石材，另两座厅和城内的材质保持共享。七盏灯在同一个实例渲染批次里读取各自的比例，火焰、落在炭床上的起焰点和余烬半径一致。火笼底座和纪念碑都在角色可达半径之外。

### 战斗姿态和镜头

落地时刻与身体高度由步态控制。急转保留承重靴的支点，髋部在腰带内转动，左右裙甲分别跟随大腿抬起。披风同时碰到两腿时，沿接触圆移动并限制经线长度。定格读取当前骨架，不再推进步态。大陆战场切换拍摄目标时，先用降采样的人物、持械关节与邻近披风估算各机位下的遮挡。为跨度大的战戟和战弓单独求出每个候选的退距和偏移。最后用全量顶点求边界，战斗帧不执行这轮搜索。

### 石桥追钟

夜渡复用九室地图的房间、门锁、通行边和战斗时钟。地图、场景和碰撞都从一次追击状态读取。执铃人只能在桥头改道。英雄暂处桥上时允许通过，封印只在有落脚空间的房间内闭合。铃波依照实际的扩散半径和角色的移动轨迹结算接触。戒指和法术仍走现有护甲、抗性与架挡机制。悬停、拍照和读图不会消耗随机数或推进战斗。

本次出航的目标、敌人和临时效果随战场释放。守关奖励沿用原有的单件首领掉落与背包规则。完成夜渡才写入区域记录，以免在回港或失败后重复结算。旧港口从尚未敲响的三口铃开始。

### Cursor inspection

`FrostSightline` uses the same signal, label, entity, floor and short-range choices as a click. Each actual press runs a fresh pick. Reading the HUD never writes an order or changes the spell and guard target. Angular rejection at the full animated vertices skips triangles entirely outside either ray plane. The final ray/triangle test uses Three.js and the live world transform. Hidden parts are skipped and separate equipment and other meshes retain their own raycasters. Pointer motion is sampled once per rendered frame at most. A stationary mouse continues to track moving armour.

### Sampling expedition contacts on a desktop

Each theater canvas remembers its last painted lap and next hit or riposte. The main loop can draw a single frame ahead of the usual 62 ms miniature or 30 ms expedition interval. `FrostScenic.contact` holds the contact pose before the hurt motion separates the actors. The original event time, recovery endpoint and next blow stay fixed. Payment still belongs to `World.advance`. A pause, an independent canvas and a replay cannot issue the main theater's combat cue.

The expedition atlas baker samples the visible mesh at the same thirteen heights used by the contact solver. Probe past small gaps under a belt or shaft wrap and keep the inset, outward normal and material together. The player can seek into an ongoing rush, so the landing is evaluated at the scheduled hit time against the enemy's settled mark and any lateral rescue impulse. It never depends on whether a windup was painted. `FrostFoley.stroke` uses the last approach of the actual sword or hammer tip to distinguish a sliding edge from a direct blow. Cloth, leather and plate now respond differently even on one route.

### Joint frames for greaves and footwear

`Art.legArmor` fits each type of shoe to separate left and right sections. The outer edges of the welts and overlapping plates follow the same last. Its tip extends on the inside, leaving room on the outside for buckles and feathers. The boot cuff stays on the shin and the articulated shoe rolls about the ankle. The kneecap, fang mounts and ceremonial fan belong to slot 11, the plates and outsole to slot 3. A regional or soul seal uses the same setting as the small gem. The armoury and the on-foot character run the same surface builders and body cuts.

`Art.craft.relief` constructs indexed surfaces from each smith's local coordinates. The normal and fast index buffers share the detailed vertices used for picking and contact. At binding, `Art.footing` extracts a lower hull from the actual shoe in the ankle frame. When the hero steps, just that hull is needed to find the point of support for a given pitch.

### 地宫视线与灯光

九室秘境和沉港地宫采用同一套缓倾的正交镜头。`Art.vespers.aperture` 借助当前视图矩阵把顶点和人物身高投影到同一平面，再比较视线深度。石拱只在挡住人时局部淡出。灯罩和柱身走相同的深度判定，灯晕沿轮廓连续衰减，地面光池保留。F2 的透视相机沿用自己的遮挡处理。静态背景缓存不写入随主角移动的开口。

### 命中闪光与面部

在 `art.js` 中，战场的点光源跟随命中点移动。近处的火星先沿照射方向作用于皮肤与发丝，再与表面颜色相乘。限制这部分入射光的峰值可以保留肤色对比。眉毛在毛发表面坐标的第三通道使用负标记，接收相同的闪光衰减，同时保持哑光。角膜、唇面和皮肤仍共享网格，角膜上的小反光单独保留。钢刃和金属护甲的光照公式保持原样。

### 近景皮肤与发丝

`likeness-rig.js` 在建模时沿面部网格取样。雀斑、痣与短须保留底下三角形的法线、肤色和反光强度，细纹沿着眉骨和下眼睑保留同一片皮肤的明暗。眼睑边缘也插值到周围的皮肤上。角膜与唇部的负值留给各自的薄膜反光，闭眼时由实际的眼睑遮挡角膜。近景虹膜把更多横向采样点放在瞳孔边缘，转眼的四个方向用同一组列。卷须沿弧线逐渐分成细束。颜色与表情都沿用原有的角色数据。

### 脚下阴影

`footing.js` 取脚靴在踝关节坐标中的下边界，找出后跟和前掌的受力区。两只靴子与躯干共用地面投影。每次绘制前，分别将四个接触点从当前关节转换到阴影平面，用离地高度控制阴影的软硬与深浅。城内台阶从各点的实际位置查地面高度，倒地时逐渐把重心移回身体。装备台只读取姿态，避免触发战场的步态和音效。

### 夜渡的膝甲和铁靴

人形敌人的膝窝由绕小腿转轴收拢的锁甲包住。执铃人的护膝用一层弧面、内衬和翻边围成，凸脊朝前，铰链放在腿外侧。靴面按左、右脚分别裁切，苔岸的长尖、赤链的宽头和霜页的收口共用守灯人的制靴工艺。甲片与绊带分属脚踝和小腿，抬脚时鞋尖与鞋跟随脚掌翻转，皮带留在护胫上。碰撞和脚下阴影都从这只鞋的实际下沿取样。

### 压缩包里的霜港手册

`scripts/handbook` 和游戏内的按键查询各自独立。打包时从 `docs/desktop-guide.md` 读取章节、按键、列表、表格和本地图片链接，原样复制引用的实机截图，生成 `FrostHarbor-Guide.html`。手册只读解压目录里的文件，不访问存档，也无需连接游戏。失效的引用会令打包检查失败。

读者可在目录里按 `/` 搜索。词语依次匹配章节标题、相关操作名称和正文。方向键在搜索结果中移动，Enter 前往相应章节。点图后可切换原始尺寸和适应窗口，左右方向键按图文顺序翻页，Esc 返回原文。

### 野外卫队的甲靴

`leg-armor.js` 沿鞋底向上放样，收起足弓，向大脚趾一侧留出余量。苔岸的骨爪、赤链的铜肋和霜页的侧翼都连在前掌上。法师也穿当地的靴子，膝下仍留细皮带和宝石。

`panoply.js` 让步兵和首领的胫甲沿小腿收腰，前部留出胫骨凸脊，后部接锁甲。外侧铆钉的落脚点取自护胫表面的具体三角形。低画质保留安装点所在的截面，让铆钉和侧翼在简化后的甲片上仍能对齐。

### 同型守军的装配

一个秘境的整备期间，`Art.garrison` 按兵种保存尚未合身的盔甲。新卫兵取一份独立的骨架和顶点数据，裙甲的转轴与袖口、握柄重新对应。各档画质只共用不可变的采样规则。面甲、披风、呼吸、局部损伤与倒地都在分配后绑定，最后一人取走底样。提前退场时不再持有底样和未登场的人物。首领只有一名，直接穿自己的盔甲。

### Mainland encounter review

The local `frost.pc.v1` setting `review` defaults to 0. The practice range always records. The optional field recorder uses the encounter created by `FrostArena.profile`, so it follows the ordinary and guided paths through the first three regions. It observes poses already submitted to the renderer. It leaves input scheduling, hit stop, damage, the reward generator and the saved World unchanged.

A fall still runs in the existing timed effects list. On expiry the recorder detaches its model until the next take. F3 can put that model back into the scene for an earlier frame. It never returns to the live opponent map. The timeline's Tab and V selectors include a defeated enemy only while its pose is visible. A fresh wave, changed hero rig, reset or disabled recording releases the retained models. Transforms, cloth and effects share the existing limit of 244 samples, four seconds of action and a 24 MiB payload estimate. That estimate excludes active render resources and retained meshes. Loose rigid pieces store each trajectory as matrices over fixed local vertices.

### 进港时的显示和存档

先解码 14 张港城材质与 4 张横版背景。港城材质就绪后，场景和骑士装配与其余横版图集的解码并行。两个过程都完成才启用键鼠和保存。任一图集损坏，显示重新载入按钮，释放该窗口的写入权，保留旧记录。单独运行横版演练时仍能独立等待全部素材。

港城入口、铁匠铺、驿站和街坊姓名用建模位置投影。`FrostViewport.townSigns` 只在界面尺寸变化时测量固定面板。镜头平移或街坊走动时，先保留原位置，有遮挡再沿控件边界寻找最近的空位。偏移只属于可点击的标牌，透视、地面选点和人物寻路继续用世界坐标。

### 行装对照

用 `FrostArsenal.styled` 的实物引用辨别无变化的试穿。对照状态只引用这次试穿稿。更换部位、还原或生成另一份试穿稿后，旧引用失效。比较两侧共用人偶的观察角、缩放、垂直偏移与放大视图的照明。部位特写与全身仍分别取景。按当前展示的实物计算数值和试挥时机，右侧调色板始终编辑试穿稿。按 C 不写档、不调用 `refit`，也不改变常驻造型。

### 猎狼起跳前的瞄准

伙伴猎狼只在屈腿期观察同一目标的连续位移，用两次观测之间的实际时间估算横向速度。目标换人、停步、反向或突然位移时，舍弃旧速度。连续行走 125 毫秒后才给足预判，贴身时减弱。横向修正限于 0.86 米，截击点保持原来的半径，必须能落脚并与双方相通。离地时按真实间距选择低扑或跃起，确定总行程和方向。飞行中仍对四枚犬齿和实际移动的敌人做相对运动检测。


### 霜港广场与送货时钟

回港点在罗盘中心。跨街的货车从罗盘外圈经过，在两座喷泉之间收窄。喷泉旁的单站巡逻改走等长的横街短线。服务范围、货物流量和装卸时刻仍由原道路决定。车轴、步态和驻足预判使用同一个位置变换，里程表按变换后的实际行程计数。南堤自定义路线和码头木轨保留自己的走线。

### 断链、装具与西港

战斗依然以模型的固定步进为准。链锤扫掠、地面提示和三维武器读同一条时序曲线，回看不得推进判伤。独立狩猎只有胜出后才能结算一次，临时目标、攻击和场地物件在回港时销毁。旧记录缺少新增字段时补入空白进度，存在的字段仍需校验。腕簧随护手流转。水轮坊进度来自远征实际到货批次，支援只在实战送达。所有新增脚本和样式均进入桌面与离线包的同一清单。

### 治城令、配粮和闸卫

城政以小队累计五次胜利为一天。FrostCivic.settle 是唯一日结入口，FrostOrdinance 只在签令后参与。结余的半份食物已经离开仓库，用单独的半份记录表示。居民和守军从同一份库存取用，内城先分配，南堤再用存量和余工，保留港口商栈和船运的原有先后顺序。每种消耗只从一个地方扣账。配粮条目附带面包与鲜鱼的实际份量，供街面装货与领粮展示使用。

签发票据绑定本局、当前存档、城建、库存、税率、居民和到货进度。试算、比较与显示货车都不推进真实时钟。二十日对照复用四季推演的逐日结算与现有远征路线，穿越余下不足五次的首日和中途换线。预报只读副本。军士阵位跟随城防配置存档，可用人数取上次发饷与当前征调人数的较小值。入战时复制出勤名单，战斗中城里发生的新一轮结算留到下次出征生效。

### 由城墙供给城门

FrostCurtain 按街区格和桥头通行距离生成连通图。门保留路面，离线结算和城建预览使用相同图。FrostBastion.hardware 在入战时按闸查询 FrostBorough.battery，分道固化耐久和烽塔增益。器械的百分之一余量只在真正发射时更新。战中查看器械和试射不能提前花掉修补点数。缀甲工单使用城政日历锁定开工日和交期，领取、赠甲和上阵消耗各自只有一处写入。

修院的地面轨迹、战术图、HUD 共同查 FrostAbbey.current。锤头飞行和触碰仍使用 FrostFlail 上的连续时间轨迹。音效只消费锚点、抛出、受击和断裂事件，经现有空间声源和音效总线播放。战后档案保留逐阶胜次、最佳用时、曾断过的绞盘、三断记录和永久铭板，撤退没有结算。

两岸合饷是治城令的一个可选位。默认和旧档仍为先旧城居民、再守军、再南堤。只有签令并有连到桥头的城门时，两岸居民才先于闸卫用粮。先从旧城当日税额扣饷，缺额以南堤当晚住户实际入账的税为限。船款、农货出口、旧存金库和角色钱包不参与。每晚记下城门状态、可分配余粮、当晚可用额度和实际代饷。试算缓存键、签令票据与离线推进也包含这一选择。

### 铁门之冬

FrostWinter 以签发的治城令日结单、闸卫当值人数和南堤城防连通图核对车队物资。它将永久托运凭据、成功数、全车记录与旗帜选择写在 s.civic.winter。交车不预扣，库存或凭据不符必须重新核对，车队只建造一次。空记录不修改历史城镇。FrostRelief 的波次、飞行和护送进度仅属于本场 g.siege.relief。战役与外闸共用三闸实体和守军，过波要同时满足敌人已清与车队本波结束。外闸先结算，再确认额外护送成果。契约按军备路线出发，普通守城和演武场没有护送目标。

战役进度记在可选的 `s.civic.winter`。存档只含实付日期、所选口粮、逐阶成功和全护次数、当前城旗。签过的两份单据在领取时复核世界、日期、资源与前一章。首胜和全护分别按阶结算，重复战斗沿用正常守闸掉落。卸任或改造城墙会影响下一次出兵的实际防御，已交付的工车保留。

F9 在守闸战报里加一条可选的 `wall.winter` 数据，逐车保存行程比例、实收补给、护送减伤、修理和分来源受损。读档时核对耐久守恒、失闸和终点状态。新旧普通守闸记录不带此字段，自动对照区分两类出击。计分逻辑从不读战报。城门挂旗跟随存档的实得荣誉，低配景观缓存包含旗号。复盘和交付预览共用同一个费用和路线来源。

旧城粮摊读上一夜的实收日结单。交班与战役都在同一座霜港，画面的粮、酒、布和军饷按已结算的份额出现。重看、换光照和漫步不改变库存。

FrostSallyGround 用南堤已提交地块的占用表构造每个建筑唯一的受击体。大建筑的所有格子引用同一座建筑。反向最短路按敌种、道路、地形、建筑的剩余耐久和突破时间给各个登陆点找路。守军移动只能经过自己能走的格子，墙顶和塔上是明确的驻点。战斗状态与建城图纸隔离，实际场景沿用当前南堤的正交相机、深度缓存与原始建筑。结算按战役实例写回，旧档无这一字段时保持原样。

FrostSallyCharter 复用既有的旧城规划票据和治城令日结。粮仓防线与仅补城防两种方案都生成可撤销的普通建筑指令，价款与供给在施工时重算。FrostSallyDesk 在南堤相机上切换居民与守军，收兵时先释放战斗对象和临时索引，再将市民放回街道。守城计时使用固定的 1/60 秒步长，横版远征继续在原有城市日结中运行。失焦暂停，活跃战场不会写入存档。可选字段 `civic.sally` 记录三关胜场、无破口次数与最快毫秒数，读旧档时无需初始化。开战、重试和保存在同一场景内分别验证战场归属、出库和首胜港印。

### Frost Harbor ordnance

Use borough kind 19 for staffed roadside workshops. The shared prepaid queue and magazine belong to the optional civic engine record. Daily production must run through the same detached settlement projection as other workshops. A siege snapshots staffed sites, updates their road connections as fortifications change and consumes ammunition at the command boundary. Trajectories, timed effects and device cooldowns live in the fixed-step battle. Three.js reads that state, including the launch geometry, without owning the simulation.

The magazine reserves up to twelve finished rounds per kind, counting prepaid lots, in a six-place queue. The bound receipt is rejected after any day, plan or relevant stock change. Every lot checks its own refund and work status. Per-shift work is one, two or three units in priority order, then street distance and site number. Shift projections deep-copy the outstanding jobs. Deliveries replenish a running battle without moving any unit while paused.

An intact foundry keeps its original watch crew until the next sortie. Rebuild the street graph on structural loss. Re-evaluate remaining flight segments when an obstruction changes. The counterweight solver shares a launch point, release tangent, gravity and clock with the art rig. A shot which has left a destroyed engine stays airborne. A valid command spends exactly one round even if the operator retreats. Ordinary watchmen, oil fields and restraint effects resolve on the same simulation ticks.

### Local food stores

The municipal storehouse uses borough kind 20. Keep optional scalar fields on the parcel so inventory follows a move, a detached construction estimate and a forecast. A saved layout never includes the contents. Check building type, licensed room, capacities and policy on import. Refuse to remove a stocked tile at the change boundary. Delivery routes in the projected work ledger start and end on reachable paving. Only settlement and signed transfers modify provisions. Walkers, the stall and cart rigs draw from the ledger.

FrostLarder.begin reserves staff once before the old city's dinner. Local stores can serve a tap, fill a civilian shortfall, or cover paid guards on their actual turn. A half portion already on the counter counts before a whole ration leaves a warehouse. A southern household can take a meal from a nearby store when the assigned market cannot deliver. The old cart leg is then removed. Stores that issued nothing may take a surplus after both shores and the guard have eaten. Each parcel has one dispatch budget shared across cargo types.

FrostGrainbook.week reuses a private civic sequence and the signed company itinerary. Every projected night uses the season at the start of that night. The drawer prepares immutable, single-use transfers and a separate policy order per selected parcel. Between settlements a signed cask delta reconciles public barrels with the preceding brewery receipt. The next close clears the delta. Walking, inspecting a shelf, cycling to another warehouse and running a siege do not mutate an order.

### Fighting on the South Borough streets

Freeze a copy of the active layout for the length of one defense. The city continues to settle its real shifts, harvests, household distribution and expedition deliveries. Repairs resolve against current, staffed stock. No layout, AI, timers or partially completed fight enters the campaign save. Only a confirmed repair, a finished defense and the normal combat history can write persistent data. Optional fields absent on older saves must remain absent until used.

FrostRaidRoad translates B.point by the bridge origin. Full building footprints and shore edges bound travel, shots and knockback. Roads and open gate tiles form the battering ram's itinerary. The ambushers use line of sight and pathfinding around the same collision data. Attack phases advance in simulation time. The ram renderer and collision tests share the pendulum geometry. FrostRaidCombat owns the wave roster, paid repairs, cables and end conditions. The Art.raidCity renderer reads those positions and tests for occlusion from the active camera. Static capture keys include the signed plots, route, season and selected frontage.

An encounter keeps a private roster by actor identity. Deferring the drop table until the gate and knight both survive prevents a retreat from counting as a campaign kill. The ram rolls its chosen slot first. Keep that physical item out of later replacement comparisons. Every win, defeat or retry updates only its own receipt. A repair draws from the current store tile after the current day's labour and fire checks and survives an immediate retreat.

The siege engine follows the same path as the warehouse cart. Sweep the die, shield rim, torso, walls and door before committing a hit. Compare the first contact fraction to the axle crossing its chain and interpolate the rod and chassis at that instant. The attacker keeps its old bearing after a wind-up. Preserve late bolts until they leave the street so a falling archer cannot disarm a shot already in flight.

FrostRaidWatch takes the paid names in shift order, assigns one to each supplied tower with the best view of the street, and preserves the shift for the sortie. The coverage map samples the centre of each lot and four bridge sections against the actual height of buildings. The bowman's rig and muzzle follow the same aim at a moving target. FrostGatewatch supplies the release angle, flight and sub-step contact. Separate the city's arrow damage from the player's critical rolls, charges and counter windows. A shield shift consumes one ready guard for each real door hit. Its receipt extends the ten gate and reward fields with three head counts, releases, hits, effective damage, blocks and prevented loss.

FrostRaidSurvey explicitly accepts a draft. It traces a moved store through the operation list and compares its old and new route using isolated runs of the actual cart controller. Sampling for the clock never advances the city, awards gear, places a combatant or claims supplies. The combat entry point rebuilds the paid layout. Tower preferences are validated against this roster, de-duplicated for display and rejected at entry if stale, invalid or over capacity. Per-sortie preferences are transient.

### Per-household winter records

FrostCivic settles the old town before the South Bank. A staffed connected gate and a joint wage order put the guard levy after both meals. The common menu is a separate option. A southern contribution can cover a guard wage only up to the taxable proceeds from its own households. Morale uses the food and water each covered household actually received. Each bank serves the first round locally before offering second portions.

FrostSupper works in half portions. The public stores, trade, military and the granary all move whole items. For each food, twice the units opened plus its previous remainder equals the amount eaten in halves plus its new remainder. Neither counter can sell a remaining half. Save validation checks the dated receipt and mass balance independently of the current policy and of lots that could have moved or closed. Legacy unsigned and summary receipts remain readable.

FrostWardplan records meal data from the existing simulated shifts. FrostRationRoll matches two policies by district and address even when the queue rotates. It orders the comparison by first shortfall and uses the same dates as the winter chart. It only exposes copies to the office. The old town saves its last signed household receipts in serving order. A legacy meal without an address list is shown in aggregate. Field, mill and cart visuals consume the credited production ledger. Inventory changes occur at settlement. Animation, reenactment, camera changes and planning cannot debit the warehouse.

The civic order counter keeps three independent daily allowances. A market order identifies its posting, date, rate and crew. After the fourth full settlement on a line a discounted shipment needs a fresh confirmation. Day changes and supply closures invalidate an earlier offer.

## Southern Quay workshop and charters

The visual catalogue in `architect.js` validates nine fixed decimal positions by family. A blueprint consists of those positions plus orientation and colour. `quaypatterns.js` derives a single set of operations from protected footprints. The board, promotion sheet and workshop pass their proposals to `borough.quote`. Confirmation recomputes costs, eligibility, displacements and identity before applying a layout. The console does not write a parcel or directly grant any settlement resources.

`deeds.js` keeps a paid level separate from current settlement, with locked labour and merchant branches. Existing buildings without trade certificates stay valid. Both the projection and actual ledger calculate production, labour, tax and reach from the same selected branch. Saved whole streets carry house finishes, while new families start at first level. The architect's local drawer contains no economy or charter fields.

The workshop borrows the existing portrait renderer. `modelstand.js` fits the actual parcel vertices in camera space, restores the shadow configuration and releases its clone and observer on exit. `manor.js`, `grounds.js` and the street and shop fittings in `parcels.js` feed the same district caches, preview and walking cameras. Neighbouring terrain invalidates seams across block boundaries. Gardens are cleared temporarily during a battle, so they never buy a cheap wall.

Foreground drafting is transient on World. Only the civic day tick stops. Route receipts use the usual capacities and the party continues earning resources. `comfort` is an optional saved Boolean and is initialized only by the desktop new-campaign factory. The relief ledger carries the source of unused half loaves, including across a change of mode.

### Character motion and contact

Measure visible world-space joints at fixed input times. Use a local response to the shortest facing change, synchronize load transfer to the existing footfall phase and vary the delay by joint. Constrain the weapon at contact and fit hands and feet after the underlying pose. Advance presentation on the pose clock including slow practice, with no further integration on hit stop or an identical sample. Reseed after a teleport, a new arena or a backwards seek. An active attack, cast, guard, stagger and ground impact retain their own trajectories. The authoritative bearing, attack timers and damage stay on World.

For ordinary sword, axe and hammer attacks, the surface forecast shares its time of first touch with the presentation through a weak map. Turn from the displayed belt angle using the cut's age, return to its exact heading before projected contact and give a real hit, guard, obstruction or interruption priority. Special paths retain their authored timing. The studio samples preparation from absolute time for reversible scrubbing. The field recovers from the last stroke without starting a queued attack.

The expedition resolves progress on its original campaign clock. Its foreground stage requests up to 60 repaints a second. The corner view budgets 30, falling to 15 during slow scene frames. A contact can repaint sooner. The four local sheets preserve the previous attack markers and their new intermediate poses use the same anchor coordinates. See [movement study and references](motion-pc.md).

## Motion under load

Keep gameplay transforms, damage and clocks authoritative. Sample motion at the rig boundary. Use the stance foot, launch, push, landing and braking phases to move weight through the pelvis, ribcage and arms. Use a time limited handoff at strike entry. A hit propagates from the contact through the body before the supporting leg restores balance. Apply offsets to fresh poses before grip closure and ground constraints. Each non-human rig owns its support cycle. Clear transient state across discontinuities. Duplicate samples must stay still and replay seeks must reproduce their pose. No motion history enters a save.

### Sampling order

- A human pose starts at the world position and gameplay bearing. `momentum.js` leads with the gaze and lets the shoulders and equipment settle at separate rates. `footwork.js` schedules contacts and `footing.js` keeps a separate pair of visible boot positions. A rewound, paused or teleported pose clears or holds the appropriate part of that history.
- Set the height of an archer's travelling pelvis before solving the nock backward from the expected shaft tip. For melee, keep the attack clock and contact surface in control of the active frame. Select the shoulder bend plane in a character-relative frame to avoid elbow flips. Expire stale sword contacts before choosing the next stance.
- Normal attacks use their own wind-up clocks. The projected first contact sets the turn deadline for halberds and short blades. The second paired stroke cannot overwrite the first. Plan two-handed grips facing the contact, then carry the rig through the remaining turn until that deadline. Bow and staff use the shot draw timer and aim before the projectile leaves. Only a committed halberd pass can finish its own tracked turn after a charge. A click on a distant enemy uses the same footwork as a free turn.
- Close acquisitions preserve the last local shoulder, elbow and wrist orientations before posing the new guard. The next attack takes over using its existing wind-up. Keep the bow and staff poses on the draw serial, clear them on interruption, and finish the hook before release. The active contact and any forced displacement have priority.
- Plan a long weapon on the predicted line, then check clearance using the hands and equipment in the displayed frame. The pole has a second matrix for planning the reach. The paired swords retain two wrist samples per active hand so a second render of the same stroke age sees the same preceding sample. A committed axe or hammer still turns about the edge when clearing the visor. Only the uncommitted approach can tilt around the grip.
- `animal-motion.js` provides shortest-arc steering and elapsed-time springs to creature rigs. The charging, airborne and settling phases are species-specific. A launch or planted attack can override the visual bearing. The stationary bestiary can cycle a travelling model in place. A live creature against a wall gets no extra strides.
- The reef uses the existing `FrostWreck` charge, shot, flinch and swing clocks. The hooked chain feeds from its drum. The six-legged carrier alternates two tripods and solves each curved claw with two rigid links against the deck plane. The eel's model follows the actual clipped attack segment in 94 ms while the cutting wake, hit and collision centre move on the original tick. A matching cast or stroke keeps the remaining travel on a lethal hit, including a reflected hit on the release tick. Reset this state on a seek.
- `scripts/frost-troupe/` renders the expedition cast from original three-dimensional poses. Six sheets hold 1,210 poses, including the 994 earlier samples. The sixth sheet supplies 216 transition poses across six party members and six armed opponents. The last enemy hit uses five inserts per opponent to blend recoil and collapse with the same weapon in hand. A lighter hit blends back to idle. An active counter carries its weapon through recovery without replaying the end of an old flinch. The sampler can resolve the transition from the clock alone. `party.js` and the offline manifest load every sheet. The expedition's independent clock and old attack, foot and equipment anchors remain unchanged.

## PC · 旗起霜港

- Keep the existing simulation, script-manifest and Three.js boundaries. The arena may own a short-lived `World.moot` with a banner, scheduled strikes, an enemy objective and a draft. A draft has no running combat clock and cannot cross a campaign boundary. The normal battle ledger remains authoritative for kills, gear, damage and ranks. Only confirmed victory can pay permanent hunt rewards.
- The harbor that issues the orders also spends its own stock and hunt marks on flagstaff upgrades. Saved fields are validated at each domain boundary.
- The port and field reuse a flag model with campaign-specific fittings. Landscape and skill sheets are read-only local textures. The arena emits effects from simulation events, and no mesh or overlay advances a cooldown. The expedition, city and hunt are keyboard and mouse paths within the existing offline client.

`gale.js` owns the sea ray’s attack phases, paths, contact volumes and receipts. Reuse flag timing and hero defenses. The headland, articulated ray and cues consume the same signals as the hit tests. Battle effects may be muted or simplified without altering collisions. Only the three hunt regions award story wins. The cape keeps its own records and leaves the last trade open.

The company clock pays for standing orders in online and bounded offline batches. A completed live airmail route is another cloth source. The player may fly even when the company is resting. Order forecasts, paused drills, battle replays, rendering, catalogue previews and imports never pay. `flight-log.js` can resume a drill from a chosen mistake. A completed practice run cannot replace the live record.

`tour.js` coordinates a route across the existing three mainland arenas and the headland. A win appends a compact row of location, standard, flags, lights, milliseconds and new skill IDs. The next call gets a new book object. Starting a leg, abandoning it or spending its voucher requires the current book. Each stop goes through the existing hunt or cape settlement. A retry reuses the configuration that lost. Voluntary retreat and loss retain the previous checkpoint. Only a true final win archives a trip. A time trial may recreate its lanterns but has no reference to a live route.

`wayfire.js` intersects the hero's swept path and the actual flag flight or planted lifetime. Its light belongs to a wave or a boss phase. A single resolved event drives damage or shielding, localised effects, sound and the prompt. Recorded flags, boss stages, lamps and falcon poses are sampled from the matching replay frame. Seeking a scene cannot touch the live flag or lamp.

A route stores three sets of aggregate scores, a last route and a current route. Six claim counts are bounded by earned rare and legendary vouchers. The first completion seed and each claim ordinal drive a detached forge. Changing the offered slot, trying equipment and cancelling leave combat randomness and possessions unchanged. Ownership changes once on delivery, after checking the requested bag or chest slot and the receipt. The hunting market has a separate generation check and one reserved batch. Town and trial portraits use the same outfit overlay.

`stitch.js` stores one bounded 25 × 25 palette and an earned border. A weave code encodes only that pattern and its border. Import substitutes plain trim for locked borders and stays a draft until confirmed. Room tools, flag construction costs and edited stitches have separate undo and save boundaries. Harbor and arena rigs consume the same material. None of the weave data contributes a combat stat.

`journal.js` and `pacesetter.js` validate compact optional chase data independently of the player's current career. The moving figure is visual. It never joins the hostiles array, claims rewards, trips a switch or changes targeting. Reopening a stored record in `footrace-ui.js` does not require the original hero loadout.

## PC · The Reach and the returning skiff

The fixed maps in `reach.js` and `skiff.js` define land and water clearance. `outlands.js` remembers a walkable return, including the last bank while rowing. `estuary.js` handles the launch, path, cast and landing transitions. Reaching the harbor is optional and never changes mode by itself. The waterfront rendering reads the same old town and south quay as the city scene. It owns no settlement clock or second set of buildings.

Only a completed lift in `shoals.js` can add a fish to the optional seven-length creel. Old logbooks begin empty and cannot mint goods from past records. `fishmarket.js` quotes a delivery against the live creel, warehouse capacity and current ration. The selected catch is removed only when the entire delivery fits. A meal charges the normal civic recipe and uses its existing departure path. The drawings derive from the immutable species and measured length. No canvas enters the save outside of an explicit gallery capture.

`landmarks.js` maps disclosed destinations to local WebP photographs and computes the corresponding world camera poses for the photo tool. The route preview, ambient animation, and photo framing consume no gameplay random numbers.

## PC · Dash recovery

`rhythm.js` owns one optional input per world. The earliest legal basic attack follows the slower of dash recovery and weapon cooldown. Timestamp correction uses the existing cadence clock for ordinary play, hit stop and slow practice. A tap made before a dodge remains cancelled. A new tap can start the next attack without a live combo. Combat resolution, commitment, ammunition and chasing remain in `World.use`. The HUD reads zero committed strokes when the player is waiting for an opener.

## PC · Travel, combat records and borough visits

- `foothold-plan.js` owns a transient itinerary of up to six destinations. Its first stop is an identity token for the current walk order. Replacing that order by moving, starting a relay or launching a boat cannot make the plan seize control later. Unknown clues end at the search area. The order, independent pin and ordinary travel preview have separate lifetimes. `itinerary.js` continues to count the side party's victories independently.
- `spoor.js` runs the pursuit and awards. `storm.js` resolves an item for a still-sealed offer. Option previews and loading a save cannot spend the offer. The claim checks its identity and current storage space. `witness.js` projects sampled motion, cue geometry and contact events from the actual review buffer. Switching views cannot execute an attack.
- The same borough cells drive the planning desk, street view and front doors. `borough.js` searches for connections with existing streets as the preferred edges. `south.js` stages only changed cells through the ordinary transaction history. Existing walls, gates and inaccessible sites retain their building rules. `folio.js` imports designs into a draft. The resident, delivery and advancement records continue to belong to actual buildings.
- `lodge-scene.js`, `hearth-scene.js` and `dial-view.js` render placed objects, the resident and clock movements. Pictures referenced from a wall come from the owner's gallery. Character and city progression never travel in a shareable pattern. The same visit can open the house ledger and return to the existing planning session.

## PC · Paired trials and automatic fitting

`sparring.js` snapshots the request and its equipment together. The selected inventory row remains distinguishable even from an identical duplicate. The simulator uses separate practice worlds with deterministic seeds. At 40 Hz a four-second run contains 160 input steps plus the initial sample. The table uses nine runs per cell. The first run supplies the visible tape. A short input can lead to a different strike count and different consumption of random draws between opponents. Neither the ledger nor visual playback advances the campaign generator.

`sparring-stage.js` borrows the detached inspection renderer and restores its viewport, scissor and clear state on exit. Each lane has its own actor graph and rewind data with a 24 MiB cap. Measure first, then solve only frames requested by the playhead. A seek restores the last live transforms before solving more frames, including the cloth state. The two compositions share one presentation clock and pause together at a hit. Only one lane sends contact sound. The paused live view keeps its own scene and the side expedition still uses its normal clock.

`outfitter.js` uses a private inventory for the search. It retains a small frontier of complete outfits, revisits slots in reverse order for late set effects, and reserves bag space for displaced bound hand equipment. A new filter can interrupt either the search or the batch between samples. The candidate list always compares against worn gear. Measured results are cached by entry, mode and target in that one session. Only the original fitting session can turn an offer into a physical fitting proposal. The final check verifies the wearer, item references, settings, available room and trial outfit. The normal `fittings.js` confirmation and undo paths are the only writers.

## PC · Real fights, projections and orders

- `auto-battle.js` decides ordinary actions before a world step. It uses available skills, range, incoming hazards, current resources and the chosen policy. The combat simulation owns movement, contact, damage and rewards. `spectator.js` controls the view and temporary HUD visibility. Manual camera input retires automatic framing. `order-log.js` tracks elapsed simulation time and commands on the corresponding fight record.
- `rehearsal.js` starts a detached world for each of four policies and five paired seeds. It calls the same entry and action handlers, then steps combat and the independent expedition in 25 ms intervals. An active team starts at five fractions of its route. A resting team stays at rest. The runner yields to the UI between slices. Cancelling abandons the iterator. Only a valid selection can update a draft. The live team can progress while the sheet is open.
- `sorties.js` binds an offer to the current save, selected route, inventory identities and state. The initial departure manifest requires a separate opt-in. Automatic storage between wins can only move items acquired during the series. The stop check covers receipt validity, protected drops, overflow, user takeover, capacity, goal and count. Only an ordinary victory with a successful save may proceed. A reload cannot replay queued battles.
- `outfitter-ui.js` keeps a physical item and its location for each constrained slot, including the selected reward. `outfitter.js` reduces candidate combinations and produces the shortlist for `sparring.js`. The trial stage cannot equip or mint an item. Commit and reversal share the inventory transaction in `kits.js`.
- `quay-works.js` projects the assembled street plan, including staged work. A chosen intervention is one transaction. `requisition.js` compares present stocks, current dispatch and deviations using the company's own yields and time. `quay-draft.js` keeps the operation history, affected lots and current save identity in a session-local weak map. It checks both ends of moved lots and replays against fresh town data. Rebuilding an unrelated block may preserve an existing draft. An identical replacement on the draft's own lot must invalidate it.

Window focus is scoped to one order. `sorties-ui.js` tracks a running series or its single-room pilot by object identity. While a visible window is unfocused the player can allow this particular order to run, including its six-second countdown. A new pilot cannot inherit it. The hidden-document guard precedes both the rendered countdown and the combat clock. The idle expedition settles once on return. In town, the F6 editor borrows the base building camera. Its actual tool and pending bill govern the comfort clock while the F6 desk is open. The camera alone cannot stop delivery nights.
