# the-game Test Matrix

## Frost Harbor

| Scenario | Check | Evidence |
|---|---|---|
| Homeward fleet | Start with a new knight. Reach the observatory, interrupt both barriers, see the homecoming, resume town life and finish a repeat voyage. Exercise retreat, defeat and a load between stages | Model simulations and isolated campaign browser test |
| Fleet compatibility | Import an existing city with no saga, preserve its progress, verify a single dispatch per charge and reject impossible voyage choices. Check a compact desktop chart and a widescreen battle | Save fixtures and interaction captures |
| Expedition reports | Forecast all four routes, cap a deposit, refresh the ward and separate online and away income. Reopen a nine-hour-old profile in a window | `node --test tests/frost/report.test.js` and `npm run test:frost:tide` |
| Showcase guide | Confirm the campaign contains neither preset. Inspect and cancel an advanced loadout, switch in a small desktop window, then roll back to the initial knight | `npm run test:frost:showcase` |
| Trade | Valid moves, level caps, ambiguous neighbors, offline yields, cancellation and old saves | `node --test tests/frost/district.test.js` |
| Inventory | Preview, locked gear, bulk receipt, full bag and equivalent affix checks | `node --test tests/frost/loot.test.js` |
| Boss medals | Victory thresholds, individual triggers, delayed strikes, dash overlap and duplicate rewards | `node --test tests/frost/sigils.test.js` |
| Integration | Mouse and keyboard planning, preserving gear, unlocking a new medal, disabling combat swaps, active effects, reload | `npm run test:frost:tide` |
| Music | No request before gesture, independent mute, preference persistence, licensed local files playing in all four scenes and desktop playback | Browser, portable, tide and Electron tests |
| Rules | Test progression through all three bosses, rewards, defeat, cooldowns, gear, worker limits, rejected saves, exterior choices, legacy city loading, offline cap and rest | `node --test tests/frost/model.test.js` |
| Tide rules | Validate migration, exact cost deductions, offline limits, concurrent shields, telegraph geometry, evasion, ranked victories, all upgrades, file isolation and rollback on quota failure | `node --test tests/frost/tide.test.js` |
| Breakwater | Load an older city on a widescreen display, earn glass, build the beacon, turn the model, complete the fight using keyboard input, engrave, change colors, visit the pier and reload | `npm run test:frost:tide` |
| Save files | Export both campaign types. Reject an incompatible file, preview, cancel, replace, undo and verify the other profile is intact | `npm run test:frost:showcase` |
| Desktop player | Run the forge, claim a task, recruit, change routes, open the inset, place a building and reload | `npm run test:frost` |
| Game rendering | Check nonblank preview pixels, drag and keyboard rotation, enlarged inspection and vertical panning, building orientation, quality changes and the live boss meter | `tests/frost/browser.js` |
| Menus | Confirm seven distinct building miniatures, three boss renders without cut edges, compact window fit and expanded expedition controls | `tests/frost/browser.js` |
| Portable showcase | On one origin verify a separate high-detail campaign, city flyover, preferences, re-entry and reset without changing normal progress | `npm run test:frost:showcase` |
| Screenshot review | Inspect the fresh game, developed city, downloads, 2D routes, three second-rank encounters and concurrent progression | `npm run capture:frost` |
| Two combat modes | Verify that the 3D clear grants equipment and cores while the side party completes additional rounds | `tests/frost/browser.js` |
| Equipment | Compare a drop, rotate the preview, ensure that the equipped state changes only on confirmation | `tests/frost/browser.js` |
| City photography | Cycle viewpoints and lighting. Zoom, drag, reset and download a correctly proportioned PNG. Check for external subresource requests | `npm run test:frost:portable` |
| PC window sizes | Exercise combat controls, building view, lens reset, party size and gear overflow at 960 × 600. Test the wide district map and dragon at larger sizes | `artifacts/frost/` and manual visual review |
| Desktop offline | Block external hosts, boot, recruit, cast a spell, reload and check persistence | `node tests/frost/electron.js [executable]` |

## Classic game


| Scenario | Input or precondition | Expected outcome | Type | Automated |
|---|---|---|---|---|
| Electron boot | New character from main menu | Gameplay state, visible canvas, loaded assets | E2E | Yes, deterministic software-rendered `npm run test:electron` plus installed-executable Windows CI lifecycle |
| Render health | Starter world | Nonblank canvas, varied colors, one Phaser canvas | Browser + Electron smoke | Yes, `npm run test:browser`, deterministic `npm run test:electron`, production-default packaged smoke, and installed-executable Windows CI lifecycle |
| Avatar assets | Generated avatar catalog | No missing initial robot textures, saved forms render | E2E | Yes, `npm test` |
| Avatar creation preview | Open character creation at desktop and 390x844 widths, then resize | Selected avatar renders from loaded layered sprite art, Appearance precedes Traits on mobile, Start remains visible, and the scroll cue recalculates until the remaining fields are reached | Browser E2E + visual | Yes, `npm run test:browser`, plus 30-state Electron screenshot review |
| Camera controls | Pan and center actions | Finite scroll/focus values and follow reset | E2E | Yes, `npm test` |
| Initial camera framing | Start gameplay at desktop and 390x844 widths | Starter home is the dominant desktop subject while mobile retains full-room context | Browser E2E + visual | Yes, `npm run test:browser`, plus screenshot review |
| Object market | Open Market and buy offer | Offer list renders, inventory increases | E2E | Yes, `npm test` |
| Collections | Open Collections and claim ready set | Ready claims work and panel refreshes | E2E | Yes, `npm test` |
| Home goals | Open Goals | Active goal cards and disabled incomplete claims render | E2E | Yes, `npm test` |
| Build renovate tab | Open Build, switch Renovate | Layout, resize, furnish, floor, and lot controls render | E2E | Yes, `npm test` |
| Family assignments | Seed household members | Routine buttons render and assignment state updates | E2E | Yes, `npm test` |
| Mobile HUD and resize continuity | Resize live play from desktop to 390×844 | Actions, needs, campaign objective, persistent menu controls, and all starter furniture remain visible/synchronized with no horizontal overflow | Browser E2E + visual | Yes, `npm run test:browser`, plus screenshot review |
| Activity feedback | Start activity from mobile Activities panel | Panel closes and HUD immediately shows active movement | Visual | Manual screenshot |
| Offline engine boot | Block all external network requests and launch Electron | Main menu and gameplay render from local dependencies | E2E | Yes, `npm test` |
| Campaign migration | Load a legacy state without `campaign` | Campaign defaults are added without changing existing progression | Unit | Yes, `npm test` |
| Campaign progression | Complete the active chapter condition | Chapter completes once, reward is granted once, next objective appears | Unit + E2E | Yes, `npm test` |
| Pause shell | Pause while running or already paused | Underlying UI becomes inert, focus moves to Resume, and close restores focus and the exact prior speed including zero | Browser E2E | Yes, `npm run test:browser` |
| Sim Makeover modal | Open and close the in-game avatar editor | Simulation pauses, underlying UI is inert, dialog label/close semantics are exposed, and speed plus trigger focus are restored | Browser E2E | Yes, `npm run test:browser` |
| Settings persistence | Set volume, mute, scanlines, reduced motion, high contrast, and graphics quality | Preferences apply immediately; localStorage, body classes, and controls rehydrate after reload/load | Packaged E2E | Yes, production-default and `--software-rendering` `npm run verify:artifact-runtime -- <candidate-dir>` |
| Retro HUD | Desktop and 390x844 viewport | Campaign objective, needs, and primary commands remain readable without central obstruction | Browser E2E + visual | Yes, `npm run test:browser`, plus screenshot review |
| Storybook presentation | Menu, creator, gameplay, every major side panel, event, pause, notifications, placement, interaction wheel, and runtime recovery at desktop/mobile widths | Teal/ivory/gold/coral semantics remain consistent, the world stays centered and saturated, controls do not clip, and transient layers do not collide | Browser + Electron visual smoke | Yes, `npm run test:browser` plus the reviewed 30-state `npm run test:visual` matrix |
| World asset variety | Load a fresh starter home and enumerate furniture mappings | 125+ embedded world textures, 30+ distinct furniture mappings, 28+ generated household categories, 32 distinct 256x256 custom sprites, and no missing textures | Resource + E2E + visual | Yes, `npm test`, plus desktop/mobile gameplay screenshots |
| Built-in map integrity | Validate every default map | Known room/furniture types, valid room references, in-bounds footprints, and no furniture overlaps | Unit | Yes, `npm test` |
| Career contract | Enumerate every career | Eight careers, five progression levels, valid workplace/action references, and an available activity target | Unit | Yes, `npm test` |
| Save corruption recovery | Load malformed index, legacy, slot, nested map entries, and import payloads | Menu remains usable; unsafe keys, oversized payloads, malformed nested records, and invalid data are rejected; recoverable legacy data is preserved | Unit | Yes, `npm run test:pure` |
| Atomic active-slot save | Fail either the slot or index storage write while updating an existing slot | Both values roll back to their prior snapshots and the failure is reported | Unit | Yes, `npm run test:pure` |
| Lifecycle persistence | Hide or leave the gameplay page with an active slot | A single bound lifecycle handler attempts to persist the active slot without duplicate listeners | Unit + static contract | Yes, `npm run test:pure` |
| Save resource bounds | Import payloads exceeding byte, depth, node, string, map, floor, room, furniture, or broken-ID limits | Import is rejected before migration or merge work can exhaust renderer resources | Unit | Yes, `npm run test:pure` |
| Persistent collection schema | Load or import null/malformed pet, action-queue, moodlet, inventory-object, family-member, and related persistent arrays | Candidate is rejected before derived systems or the renderer can dereference malformed entries | Unit | Yes, `npm run test:pure` |
| Travel and path lifecycle | Complete portal/subway travel and cancel an in-flight path request | Map transition completes, travel achievement records, and stale callbacks cannot resume movement | Unit | Yes, `npm test` |
| Keyboard shortcuts | Use Space, 1-3, C/Home, B, J, Q, L, WASD, arrows, and Escape | Pause/speed, camera, build, journal, autonomy, graphics, and pause-shell focus/isolation perform the documented action | Packaged E2E | Yes, both packaged runtime rendering modes |
| Foundation services | Seed randomness, subscribe/unsubscribe signals, enumerate asset groups | Random sequences repeat, signals detach, and all stable asset groups exist | Unit | Yes, `npm run test:pure` |
| JavaScript type gate | Run the configured incremental JavaScript analysis | TypeScript 7.0.2 `checkJs` completes with `strictNullChecks` enabled and no diagnostics | Static analysis | Yes, `npm run typecheck` |
| Generated asset consistency | Compare checked-in generated catalogs and their source files in read-only mode | 82 world entries and 1,000 avatar entries match 1,000 avatar PNG files; generated text comparison is CRLF-normalized and no files are written | Resource/integration | Yes, `npm run verify:generated` |
| Performance posture | Review current renderer and save-growth audit against escalation thresholds | No P1/P2 finding; defer telemetry/spatial buckets unless sustained frame-time p95 exceeds 33 ms, repeated stalls exceed 100 ms, or saves near thousands of objects | Audit | Yes, documented review |
| Save schema v2 | Load a versionless/v1 save with unknown fields | Ordered migration reaches v2, preserves unknown fields, and remains idempotent | Unit | Yes, `npm run test:pure` |
| Trait contract | Exercise Neat, Lazy, Creative, Athletic, Charming, and Glutton effects | Configured decay, duration, cost, nap, and relationship multipliers affect simulation | Unit | Yes, `npm run test:pure` |
| Verification isolation | Run pure and Electron scopes independently | Each scope reports its own result; Electron integration uses deterministic Canvas/software rendering, supports opt-in `SIMLIFE_ELECTRON_GPU=1`, owns an isolated process/profile lifecycle, and leaves no project Electron process or temporary profile behind | Integration | Yes, `npm run test:pure`, `npm run test:electron` |
| Runtime recovery states | Trigger renderer loss after gameplay begins | Accessible alert dialog blocks stacked input, pauses time, closes other surfaces, and offers a persisted retry | Browser E2E + visual | Yes, `npm run test:browser` |
| Workspace structure | Run from a fresh checkout | Only approved root files/directories are tracked, SOP tooling is lockfile-pinned, and artifacts contain only the placeholder | Integration | Yes, `npm run verify:structure` |
| Asset provenance | Validate licensed packs, archives, generators, and unresolved records | Checksums and declared paths match; source-only material is excluded from packaging | Resource | Yes, `npm run verify:assets` |
| Static package contract | Validate Electron file globs and shipped HTML/CSS | Required runtime paths are packaged, raw source packs are excluded, and no remote runtime/style dependency exists | Integration | Yes, `npm run build:verify` |
| Built package contents | Inspect a generated `app.asar` and NSIS candidate | Required runtime files exist; tests/tools/docs/Python/source-only packs/previews/archives are absent; installer SHA-256 is recorded | Package integration | Yes, `npm run verify:artifact -- <candidate-dir>` |
| Packaged offline journey | Launch generated unpacked Electron with an isolated profile and external host resolution blocked | Menu → create → render → controls/settings → save → reload → Load World succeeds with rehydrated preferences, all assets/furniture, one canvas, and no external requests or runtime errors | Packaged E2E | Yes, `npm run verify:artifact-runtime -- <candidate-dir>`; explicit `--software-rendering` repeats the full gate while CI retains the default path |
| Installed NSIS lifecycle | Clean GitHub `windows-latest` runner and one unsigned candidate installer | Refuse pre-existing footprints; silently install for the current user; verify version, installed executable/uninstaller, desktop and Start Menu shortcuts, and HKCU uninstall entry; run the full offline save/load journey from the installed executable; silently uninstall; verify all recorded install footprints are removed | Installer E2E + rollback cleanup | Yes, `npm run verify:installer-lifecycle -- <candidate-dir>` in Windows CI; `--dry-run` and pure helper checks are non-mutating |
| Load-game menu journey | Seed a valid local save, open Load Game, select the first slot | Existing save enters gameplay with the expected character/world state | E2E | Yes, `npm run test:electron` and clean-runner installed-executable lifecycle |
| Real browser gameplay smoke | Exercise empty Load Game, creator, live play, event, pause, side panel, mobile HUD, and renderer recovery in Chrome | Renderer starts, time advances, progression rules hold, focus/inert contracts hold, mobile content remains visible, and recovery blocks stacked input | Browser E2E | Yes, `npm run test:browser` |
| Full quality composition | Run the repository test command | Structure, provenance, generated assets, syntax, typecheck, pure, and Electron gates all pass in sequence | Integration | Yes, `npm test` |

### 武备与近战

1. 测定轻击、回斩、重击、格挡、破防、元素触发与死亡的事件顺序，敌人和奖励只结算一次。核对冻结、首领免疫、打断与受击时的碰撞。
2. 逐部位测试换装、上色、外观预览、词缀、套装、成组铭文、取下和重铸，预览值与穿上后数值一致。测试旧四槽档、错误孔位、伪造属性、溢出、余额不足、掉落与锁定保护。
3. 在桌面键盘和鼠标下覆盖角色工作台、图鉴、战斗、远征并行和存档往返。检查近景遮挡和受击动作，确认降低动态效果后仍能看到攻击预警。

### 单城经营

- 对照单次结算、逐场结算、离线读档和预估。覆盖暂停、存储上限、路线切换、季节、货物加工、住宅晋升与降级。
- 检查供水半径、市场、路面、工人优先级、税率与仓储。搬迁保留住户，路面保留在原地。消费失败不得扣款，订单、地标与战斗补给不能重复结算。
- 在桌面窗口实际建造、改色、打开城政、切换覆盖图、检查商队和读取存档。检查相邻商路和已有建筑缩略图。

### 远征小队

- 覆盖前后排解锁、队员替换、工坊开销、重复请求、上限与存档校验。检查每条路线的预估等于实算，以及后台批次与逐场结算相同。
- 检查四条横版路线的出场、命中、首领、掉落、休整定格和画中画。实测在 3D 探险期间横版队员仍持续作战。

### 架挡、战技与练习战

- 比较架挡有效角度、准备和恢复时间，验证精准架挡、延迟举盾、背刺、法术和范围攻击。蓄力招式核对三种武器的强度、范围、战意与冷却，在失焦、弹窗和回城时清除按键状态。
- 用受控战斗逐条测专精、技能重置和旧档兼容。检查训练分数、击杀与死亡不落入正式奖励，远征仍结算。验证鼠标键盘流程、三种反馈模式和较小电脑窗口。

### 电脑键鼠

- 验证无效或重复键位的恢复、重置、交换和固定界面快捷键。在正式构建中修改键位、触发技能、使用鼠标技能和重载。检查失焦、取消录入、不同分辨率、精简飘字与全屏退出。

### 荒野追猎

- 判断闪避与命中边界，检查每次突进最多结算一次；比较冻结、破防与精准架反取消时机；对照特效和实际路径。核对攻击时的侧移、离场清理和重进。
- 逐一检查三种骨架在图鉴、追击、出招、受击和倒地时的关节姿态。完成跨区实战并重新核对通关、专属收益和旧存档。

### 配装与私库

- 复用实物、相同名称、跨架共享、外观互换、改造继承、锁定、溢出、整批分解、覆盖、删除与重载。校验不合法的方案名、造型、点数、重复或失联部位。
- 核对升级后剩余点数、单独换装与整套切换的不同费用。验证资金不足、离城和满仓时没有部分提交。通过真实键盘和鼠标操作输入名称、预览、确认、跨仓换装、检索与恢复。

### 街坊与巡城

- 验证旧档补全、越级或重复交付、过期按钮、满库存、上限与任命互斥。核对 18 段委托、离线远征和正式战斗计数，排除演武场、开市预览和产量预测。
- 对比不同值守人员的实战与生产结果。验证一次长结算与逐天结算相同。检查居民出现条件和建筑改造后的人口、服装及道路。
- 用键鼠实测俯视与漫游切换、边界、楼体阻挡、视场角、近景对话、天空、导出风景、退出恢复和回城战斗。

### 长弓与星杖

- 复核长弓与星杖造型、颜色、持握、瞄准和蓄满动作。验证角色试穿、战技书、栏位图标和配装读档一致，三种旧武器与旧档继续工作。
- 覆盖近距离、远距离、移动目标、脱离视野、阻挡、错过、穿透、扇射去重和聚怪爆发。检查受击方向、破防、战印、蓄力消耗、伤害归类、元素穿透、演武场隔离和跨场清理。
- 从背包实际换装进入演武场和正式副本，分别以两种武器完成战斗并检查投射物消失。

- 第一人称街景与 F2 战场跟随独立。实测两种战场视角的方向移动、点选、Tab 切换、近身格挡、蓄力、遗迹通道、首领追踪、回城和切换配装。切换时不得触发攻击、抢夺鼠标或改变存档装备。

- 定格中检查 3D 对练计时停止、横版结算继续、主体选择和补光可用。导出 PNG 不含控件。退出分别回到进入时的跟随或俯视镜头。

- 核对两侧来击的护甲脱落顺序、多个触发条件同时满足时只碎一片、残片不重复结算、抗性曲线与反复破防。持续伤害、被结界保护者、钟摆和主角无此效果。测试精英、三种异兽、首领与演武场重开。

- 验证剑斧锤起手及攻速，切入切出、正反手顺序、帧率、重复命中、架挡疾步中断、冰冻战印、横扫、重击潮浪和换场。重跑两章战役与不同战术组合的 360 次模拟。

- 巡务覆盖、石板路、季节和驻点会改变派遣结果。验证自选路线、无效报价、训练升级、批量离线与逐日一致、误工、邻街蔓延、事件自愈、手动救援、奖励防重、地块迁移、旧档和损坏档。检查普通街景、巡城和回城后的巡队状态。

- 验证星痕盘旋转、越界、重叠、中心禁放、断路、同色接触、印座错色、初始摆法、计费、防重、容量边界和旧存档。用真实键鼠完成试摆、撤回、升级、保存、读档和配装还原。核对四属性引爆、持续伤害与反伤不触发、无敌机关、最后一击、蓄力连段、演武场与重新开战。

## 霜港外闸 · 电脑版

- `node --test tests/frost/bastion.test.js` 覆盖 12、20、30、40、60、90、120、240 Hz。检查侧向夹击、近身间隙、两种架盾高度、架反与闪避、第二只螯的余程和木闸的单次扣血。保留门前滑步、破损通行、活动木面和铁箍边缘用例。
- `npm run test:frost:rigs` 逐齿核对普通和巨型敌人与画面里的肘、腕、钳尖。检查木板、胫甲与盾缘接触后跟随、闸板形变和未命中时的静止。
- `npm run test:frost:breakwater` 使用电脑键鼠从演武场开始，检查 Shift、滚轮、慢练、实速、F3 选帧、回弹、门损和存档隔离。正式战役另测 `node tests/frost/desktop.js --siege`。

- 检查旧存档迁移、篡改拦截、费用重复提交、布防换型、各阶解锁、进退场、城防胜负结算、挂起与复战。按时间步模拟塔弹落点和范围、失衡打断、完美架挡、门楼损坏和抢修、守城结算。常规秘境不应受守城等级或单次战斗数据影响。
- 键鼠实测从战备到守城、键盘鸣钟、切换视角、查看外闸敌人、画中画和读档。截图复查 960×600、1366×768 和高分辨率画面。

- 首胜前后分别验证整套试穿、佩戴限制、转身、换色、重启、行装入口、配装召回、旧版存档和完守次数上界。

## 四境悬赏

- 所有路线、难度、编队与变体测试四轮动作、总伤害、士气、打断和逃走。验证预测与小步推进、离线结算相同，休整、切线、跨队、降阶、满库、八小时封顶、旧档迁移和畸形存档。检查收费确认、驯服与出战、近身与俯视镜头、城内跟随、跨房间、退场和存档重启。
- 通过真实键鼠进入远征，签约并补给，查看横版悬赏战斗、结算与战报。检查竖向空间受限的 960×600 窗口及全屏战场，首领、攻击动作、飘字、编队均应清楚可读。
- `node --test tests/frost/quarry.test.js` 检查驯兽场报价、余量不足提示和离城锁定。构建后运行 `node tests/frost/desktop.js --hunt`，依次切换四种战兽，核对各自兽印和远征材料。结契前后对比报价，在新出现的升阶栏查看魂核。重开后在演武场按 V 验证出击，并在外闸守城时验证协攻。

## 伴随战斗与体验版角色

- 验证阵亡和护盾下的目标切换、取消、冷却、换波、训练场归零，单次利爪、持续火圈、冰羽群与一次性盾量。检查键位迁移、自动触发白名单、键鼠实战、拆甲、首领免控，以及整套配装兼容旧档。
- 构建时重玩守港档，检查六个外闸阶位的真实战绩、三套配装的道具归属与四只战兽的费用。用独立文件验证预览、确认、撤回、冷启动和正式档隔离。

## 近景细节

- 对照旋转检查主角三种盾牌的正反面、长弓握持、格挡、三座秘境守卫和首领转身。核对 F2 跟随、F3 拍照、Y 图鉴、P 驯兽场与细节档位，缩小后不应闪烁、漂浮或透出空壳。更新战兽动作图集和受影响的装备图标并复测。

### 角色动作回归

- `npm run test:frost:rigs` 在无外部资源的 Chromium 中检查人物、战兽、外闸与剧情首领的关节。以相同单位比较普通命中、左右来击、打断和倒地姿势，确认受击不改变碰撞坐标，缓冲区没有非有限值，材质和绘制预算在预期内。对照硬件着色、软件精细与流畅回退，验证摄影结束时恢复原材质。
- `npm run build:frost:quarry` 与 `npm run build:frost:items` 独立检查横版剪影和 560 个装备缩略图，不能有被切掉的实体像素或空单元。

## 铸魂

- 检查十二个部位的冷却和触发，空击、无效目标、死亡、满额、受击、控制免疫、破防、穿墙、开关协攻。附加伤害不叠加自身触发，不产生双重击杀、充能或奖励。记录实际伤害与护盾吸收。
- 验证改造报价、升级上限、同槽转移、已锁定和配装的保护、材料不足、预设、单独换装、陈旧报价、满包与旧档迁移。预览和取消不能扣款。电脑端通过键鼠完成一次铸魂、换组、试招、存档和回城。
- `node tests/frost/desktop.js --souls` 用模拟所得装备在离线构建中转移、确认、取消、右键切换与只换装备，重载后经演武场、结算、外闸验证素材、冷却、战报与视口。`npm run test:frost:showcase` 检查三套实物配装的引燃组合。

## 南堤街区

- 校验格子边缘、多格旋转、重叠、码头临水、桥头保护、不连通街路、道路拆除、撤销与恢复、涂色、人口与造价、上限和陈旧确认。验证旧存档、无效存档、迁移、断路后的真实服务范围及恢复。
- 覆盖货物消耗与仓储上限、有限运力、税率、街坊升降级、工坊供给、兑付一次、长批离线和逐日一致、预测不改存档。实机通过键鼠开新街、拖路、放置、查看居民、切换地图、保存重载并返回原城、进战斗。

- 单文件电脑端按 F6 从新角色开始，同时在 1366 × 768 与 960 × 600 下核对图纸图集和面板边界。验证桥头能通行、海堤之外不可进入、墙体阻挡移动。对满城存档检查巡防图层、仓库预报、契约、隐藏界面和返回冒险。
- 成熟街区按 J 进入长桥，验证真实建筑和临近对象、室外通行、E 返回桥头街管理、F6 回到旧城规划、结束巡城可恢复操作。检查白天、黄昏与月夜各站位以及街区罗盘和遮挡。

## 四海航会和断潮救援

- 覆盖旧档缺省、非法船位、负载、奖励和进度。重复确认、过期报价、岗位停工、存货不足、不足一整日时切线、跨季议价、仓库满载、长时离线与逐场一致、无副作用的预测、自动保留和停航。
- 实机从海图签约，进入横版对应路线护航，验收整船入库与遭难折价。检查 3D 救援的货箱、部位打断、核心暴露、战败保持、胜利入库、二次进入、防重复领取、视角和界面适配。

- `tests/frost/convoy.test.js` 按品名检查四航线在三种海况下出航、返航和整船入库。用 `tests/frost/wreck.test.js` 检查双锁、狂暴阈值、满包寄存、九阶救援和奖励。`npm run test:frost:rescue` 在电脑单文件包内验证取消赔款、图鉴、退场重试、胜利、返航读档和另一航线的赔款。

## 电脑渲染效率

- 固定到同一分辨率、新档、画质和渲染器，独立运行多次测进城时间，核对截图、天空水面、地标、动态遮挡和存档。施工后返回地图，检查建筑与显示内容一致。断网单文件和 Electron 都要能进入游戏。

## 战戟和双刃

- 验证中距离命中、近战擦击、冲刺抵墙、大小目标限制、交叉斩左右时点、施法中断、蓄力与命中顺序。比较不同帧长结果。验证全套染色、图标、数值重算、配装和重载。用电脑端真实输入在演武场和副本切换新武器并对照预警范围。

- `npm run test:frost:techniques` 从打包后的单文件进入，使用键鼠依次试穿、换色、保存、装配战戟和双刃。各自读第一项战技、重置靶场、按住 L 直到消耗战意，验证燕返五击和重载后的 HUD。`tests/frost/techniques.test.js` 检查 9.5 米冲锋边界、六档距离下未破防与即将破防敌人的五连击、七种武器同一套输入完成暮林及远征并行收益。

## 灯下沉城

- 批量验证可达性、路线变化、无障碍出生点、护送交互、机关、追击、弹道、隔墙与穿墙、难度、失败撤退和完整通关。同一局跨层与单独直达都要验证。检查新旧档、存读、守城、海上补给、英雄装备及同时运行的 2D 队伍。
- 验证拓印、重复同名词缀、升级、空仓、配装保护、锁定、转刻资格与费用。走真实手动键鼠流程，检查地图、HUD、狭窄桌面和宽屏、近景模式与独立包断网。

### 兵刃与碰撞
- 测试正面和斜撞、轻重体型、初始重叠、连锁推挤、首领与固定设施、没有撞击重复奖励、细分步进、受击方位、破甲露出层、格挡与冲刺、技能打断和待机复位。
- 在 K 演武场、3D 追随与标准镜头对比相反挥击、破甲前后、撞墙与二次受力，检查画面、动效节制、声音、内存、暂停与刷新。复跑完整七武器与三层沉城流程。
- K → 进入演武场 → 碰撞试炼。原地 J 检查传力和触墙各一次，Z 复位。分别点选三种材质，观察锣面随冲击摆动、木墙留箭，无额外伤害。切换 F2、窗口大小和画质再试。
- `tests/frost/rigs.js` 使用真实顶点，检查七武器接触、战斧与重锤的锤面或刃面误差低于 0.028 米、箭和划痕跟随骨架、三种道具的射线落点及六种人形轮廓八个方向的着地。死亡武器只能脱手一次。旋转过的落地模型应有两只靴子和至少一侧前臂或盾触地。

### 沉城命中表现
- `hollows.test.js` 检查钩链、扇射、横镰、冲锋撞柱、擦角和撤招。跨整段冲刺的大步长仍需识别架挡，受阻的冲锋不能在墙后留下火池。
- `rigs.js` 检查 13 种招式的着地、挂点、损伤与消散。实际提交预警和释放的 WebGL 材质，检查有限顶点和属性长度。OfflineAudioContext 验证声道翻转、距离、打断时的包络和非静音输出。

### 街区机关与遮挡回归

- 在三层的 213 个种子上检查设施格、站位和路径。在每种掩体上检查擦边命中、速度很高的斜撞、接触平面和材质。检查闸门左右边在开闸前后以及无高栏的水沿。
- 在真实 WebGL 中测试木器留箭、轮盘受力、掀盖、囚车开门与脱出、卷宗和碑阵消失、远处升闸与重建后状态。切换两种镜头，检查走到摊位正后方和贴近箱盖时能看清角色及物件。

### Offline underport and engraving

- `npm run test:frost:delve` clears a district through the simulation and loads the resulting hero in the portable release. It checks all thirteen attack diagrams and the alternate phases, preview collapse on its plinth, keyboard entry and withdrawal, web requests, large background art, compact desktop, cancel, actual item loss, re-engraving and reload.
- `tests/frost/delve.test.js` includes off-axis walk orders and redirects to the individual stones. The interaction must never spend currency or solve a sequence during navigation.

### 渲染分层和切换
- `npm run test:frost:rigs` also checks thirteen live fallback meshes. Assert finite indices, shared pose attributes, identical hit faces and distances, restoration of full detail and successful return to live geometry. Turn the camera against the street batches, restore, then compare every original material and index. The portable underport run enters F2 and F3 at the lift and restores the map.
- For frame timing record GPU or software backend, world state, dimensions, camera motion and draw submissions separately. A fixed scene does not measure sustained orbit throughput. Avoid concurrent render jobs when comparing frame rates.

### 披风
- `tests/frost/fabric.test.js` 验证弯折方向、回落、领口固定、受击、停顿、变帧长、碰撞和应变上限。 `tests/frost/rigs.js` 驱动六套骨架与装备经过冲刺、急转、攻击、受击、死亡，检查箭筒背带、离地间隙、布面拉伸、停帧及倒地衔接。

运行 `node scripts/render-frost-items.js` 从现役角色模型烘焙并检查全部 560 个装备图标，运行 `npm run test` 检查三种裁片、染色和模型。

### 步态验证
- `tests/frost/footwork.test.js` 对四档速度和四个方向核对支撑期锁定，覆盖急停、贴墙、瞬移、疾步、打击停顿和落地。`tests/frost/foley.test.js` 覆盖九种地面的音频及沉城铺面。`tests/frost/rigs.js` 从变换后的真实靴底顶点测量离地间隙，在 WebGL 验证脚印批次、消退和重复渲染，在离线立体声音频环境核对落脚声像。

### 落空攻击
- `tests/frost/fencing.test.js` 以两档时间步长核对四类劈击、双刃、横扫、命中、中断、障碍与边界。 `tests/frost/foley.test.js` 检查九种武器落地采样的波形与衰减。
- `tests/frost/rigs.js` 取七种主角武器及九种守卫造型的 2,400 个姿态，检查脚部以外的实际装备轮廓在跑动、三连击、急闪和硬直期间是否钻入地面。
- 重放四类落空劈击的站立与四向跑动姿态。检查刃尖离地、凹痕位置、关闭震屏、落地声像和战戟的月牙刃接地。

### 碎片验证
- `tests/frost/debris.test.js` 检查 11 种材料断片的网格封闭性、固定步长、总能量上界、支撑点与地面高度以及拐角阻挡。在 `tests/frost/rigs.js` 中取 WebGL 实例矩阵和顶点，检查实际渲染的断片、阴影和地面接触。

### Personal heraldry

- `tests/frost/heraldry.test.js` checks bounds, tickets, assignment, save and plan migration, and isolation from gear and combat stats. `npm run test:frost:loom` drives the real desktop editor, tests disabled previews, undo and redo, checks six distinct fields, navigates at 960 × 600, rejects invalid tickets, reloads and removes an applied pattern.
- Rig fixtures compare outline area with the sum of enamel triangles for all charges and exercise three shield profiles with and without trophies. Top seam vertices must stay still while free banner hems move under wind.

### Interception

- `tests/frost/fencing.test.js` exercises both bearings across the angle wrap for all seven weapons, verifies the appearance and equipment stay intact, and checks that a reflected missile does not hit or stun the shooter behind the drill wall.
- In `tests/frost/rigs.js`, the shield, two blades or pole must own the struck face. Exercise 630 contact combinations of weapon, attacker, angle, range and elite status. Reject a gap of 18 mm or more. Check for recoil, release, stable double posing, audio direction and missing windups.
- In the guard course, try Shift just before a hit and then again early enough to get a glancing block. Rotate F3 to inspect the joint. A counter should have one bright contact and a quieter response on the attacker.

### Crowd control

- `tests/frost/conditions.test.js` checks overlapping physical and elemental windows, guardian limits, expired timers, gear multipliers, practice respawn and ranged and melee shattering. Compare moving and idle skeletons for the three beasts and all six underport guards in `tests/frost/rigs.js`.
- In a live drill, a perfect guard should interrupt but should not apply frost. Follow with Q and verify the name and duration shown on the pinned target. Check a partial thaw under a longer physical lockout.

### Frost and breakup

- `tests/frost/rigs.js` checks nine model families through frost growth, posed geometry, software indices, photography, thaw, crystal collision, reduced motion and release. An offline stereo context checks pan and duplicate voice suppression.
- `tests/frost/{debris,foley}.test.js` cover asymmetric contact vertices, collision speed and separate waveforms. In the forge, freeze a guard under the camera, inspect the eyes and grille, then kill one while frozen and let another thaw. Confirm that strikes after thaw still hit the rendered model.

### Equipment hitting scenery

- Throw armour and weapons at 24, 60 and 144 Hz in `tests/frost/rigs.js`. Check 47 free drops, 32 flights toward inside corners and 18 around the yard rail. Inspect rendered vertices against contact planes, fixture tops and sides. Check landing sounds, repose and deletion. Retain coverage over the surface and weapon variants as the models change.
- `tests/frost/debris.test.js` verifies the tangential and normal impulse against a range of oblique angles, including an already separating body. Repeat a heavy strike near timber, check the first clang, short soft bounce and final weapon orientation.

### Visors and weapon geometry

- In `tests/frost/rigs.js`, inspect 12 combinations of region and rank under windup, left and right recoil, frost, fall and respawn. A frozen face may still respond to impact. The pre-strike expression must stop advancing while frozen. Check the original block fitting and detached mesh tests with each new weapon profile.
- Compare close and tactical views. Check that the eyes, timing tell, weapon silhouette and broken socket remain visible against each coat and collar.

### Low detail and full contact

- `tests/frost/rigs.js` compares hits on three display levels, restores the ice pass through a still, checks shared geometry and static lamp rendering in the foundry, and verifies the full canal panorama after a turn.
- Compare six live fighters while standing, orbiting and icing the group in the fast CPU setting. Check depth around unbroken pillars, legible ground warnings and the return to the tactical camera. Report machine and renderer with any frame rate.

### Climate and elemental combat

- `tests/frost/temper.test.js` checks heat and freeze in both orders, expiry, guard pressure on exposed backing, deck and surface bonuses, shield gates, target locks and occlusion. A lethal training hit must reset the temporary coating.
- `tests/frost/rigs.js` animates seven weapon sockets. Test pin displacement and colour recovery, steam, lightning endpoints, floor clipping and late shrapnel. Render a moving target and pause it. `tests/frost/foley.test.js` checks pressure release and current separately.
- Play the campaign with `World.advance` before `World.step`, as in the desktop loop. Verify a post-result shipment changes online cargo without altering the closed summary or support report.

### 装备工艺

- `kits.test.js` 检查十二部位混搭、方案还原、共用装备、统计值、负数及越界资料、旧方案和按工艺搜寻。
- `npm run test:frost:rigs` 校验 40 个单品造型和整套装备的工艺编码，轮换 15 组完整试衣、细致及快速渲染。
- `npm run test:frost:loom` 用实际按钮预览、还原、保存工艺，更改长剑及披风，刷新后检查盾面纹章和其余部位。新档 960×600 选披风部位并试穿斜纹，保存按钮应可直接看见。

### 蓄力与切招

- `channel.test.js` 逐步推进，比较轻点、满蓄、瞬时连按、换招、阻挡、魔力临界、雷链预演及七种武器的衔接。检查排队和取消都不占用冷却。
- `npm run test:frost:casting` 在真实键鼠事件下检查快捷键、右键落点、打断、切换视角和战报，保留练习场画面。
- `npm run test:frost:rigs` 验证移动、起手、释放、收势时肢体及长柄间距，渲染七种武器的能量，在碰撞训练场核对冰浪的开放半径与墙前截断坐标。

### 护具和来袭兵器

- `threat.test.js` 在不同步长和精英状态下检查首个接触，覆盖帧间穿越、已扫过的安全区域、预警边界、挡墙、冻结、死亡、架反、无敌、反击时限与训练靶复位。
- 角色渲染测试在无接收者的情况下核对 606 个刃口世界坐标、刀光的同步与消隐。另在架反前半毫秒和实际相撞时测量两方装备间距。

### 甲面形变与恢复

- 角色渲染测试以共用底板及外板进行 75 次冲击，检查外层优先、金属卷边、木材压入、划痕方向、法线长度、累计深度、共用缓冲区隔离和复原。
- 使用实际七种武器击中熔炉守卫。逐顶点检查角色移动与转身后仍贴合，确认箭身附着、脱落部件和重锤止点，切换画质并清空印记。

### 横版寻宝与骑士遗器

- `tests/frost/relics.test.js` 与 `tests/frost/talismans.test.js` 覆盖逐战和批量结算、进退与恢复、旧档、消耗校验、形态切换、配装、八种触发方式、隔墙和延迟效果。
- `npm run test:frost:relics` 在便携版通过正常供给准备进度，验证铸造、预览、调令、挂机、重载、图集、佩戴和 960 × 600 碰撞试炼。快速画质下也需要看见场景画布和遗器效果。
- `npm run test:frost:rigs` 扫描 20 种外形的 960 帧活动，检查带扣与护裙间距，并验证 12 组靠近三种障碍物的力场与预警。

### 交锋与待机握姿

- `tests/frost/duel.test.js` 覆盖平行、退化和交错的刃段、不同武器、遮挡、丢失目标、第三段保留、旁人攻击、破绽消费和 7 到 240 Hz 步长。
- `npm run test:frost:rigs` 核对 45 组交锋的刃口落点和握持位置，另以七种主手、六档距离与环绕一周的对手检查 3,822 个待机站位。
- `npm run test:frost:duel` 在单文件版用新档进入慢练，按提示截击与追斩，切换实速、重来并回城。

### 光源与关节遮挡

`npm run test:frost:rigs` 用同一个 WebGL 上下文分别检查完整和软件精细路径。移动、熄灭局部灯，验证像素有响应。旋转镜头 180 度后反向比对，检查反光朝向。改变右侧守卫动作，确认左侧静区不变。关闭右侧遮挡再次比对，检查取景切换、武器脱手和材质释放。

### 盾卫

- `npm run test:pure` 覆盖朝向、三种材质、七类武器、首次绕袭、挡箭、长帧首碰、击破和冲击力词缀。
- `npm run test:frost:rigs` 检查六组守卫 258 个举盾姿势，稳态盾心误差上限 5 毫米，验证 4 支留箭和 8 支弹箭，以及翻滚、触地时模型的最低点。
- `npm run test:frost:shield` 用新角色按 K 入场，J 扣盾不扣血，长按破盾，Z 重置，缩至小窗口，T 返回，核对奖励隔离。

### 客户端恢复

`npm run test:frost:recovery` 在临时用户目录启动 Electron 并创建远征，重载后隐藏窗口，启动第二进程检查窗口 ID 及可见性。让本次测试的画面进程退出，检查恢复提示、远征人数和已回城。

### 步兵、法师与背袭

`tests/frost/formation.test.js` 覆盖多帧率半转、192 组双向换脚、动作中断、重获视线、组队分流、逆序规划、墙角反向横移、克制和一次性加成。造型测试还会测量 12 组实际靴底、脚踝与瞳孔的姿势变化。

### 飞弹与引火对练

- `tests/frost/missiles.test.js` 覆盖三地出手、发射帧余量、近距起点、重力、移动横穿、盾面、疾步、架反、误伤击杀、10 至 120 Hz 的整轮慢练与重置。
- `npm run test:frost:misfire` 操作真实键鼠，检查三项得分、零受伤、实速切换、Z 重练、回城和窄屏布局。
- `npm run test:frost:rigs` 从实际关节测量 1,776 个施法姿势。检查法杖宝石与弹道的分离距离、最低离地高度和出手后的第一帧位移。守城炮手的测试同时检查存活转向和架反斩杀。

### 港城背景与旗帜

`tests/frost/civic.test.js` 验证读档、新档、物资变化和仅改变随身纹章仍匹配初始静态背景，换门旗或增建则失效。`tests/frost/browser.js` 还会在浏览器验证初始图层和重建后的图层。

### 盾前站位与收肘

`tests/frost/bulwark.test.js` 在 1,008 个角度和侧向偏移上测量法线、深度、世界坐标以及背面和盾缘。另测 40、60、120 和 240 Hz 下的正面停步、两侧滑过、疾步、撞击材质与破盾。`tests/frost/rigs.js` 在 3,822 个待机方向以外，对 252 组面对面的装备姿势测量胸腹高度区间的刃面和盾面间隙。

### 软件光栅化一致性

`npm run test:frost:rigs` 在 562 × 371、0.75 倍像素密度下用四个动态角色、移动相机和四档焦距，交替绘制 20 组原始与筛选帧。逐字节核对 RGBA，验证可见像素下限、提交面数降幅、异常后原拓扑恢复以及四个临时网格全部释放。

### 架挡转盾击

- `tests/frost/shieldrush.test.js` 检验三种盾形、普通与精锐盾卫、多角度曲面极值与边缘坐标，比较 40、60、120、240 Hz 的削盾与位移。覆盖空挥、疾步、遮挡、换波、目标退场、双手武器、多个目标、被动格挡和一次性破盾。
- `npm run test:frost:rigs` 比较四种主手、三面盾、三类守卫和三个起始间距，共 3,024 个姿态及 108 次接触。检查主手离地和净距、盾面前后范围、命中点与回弹。
- `npm run test:frost:shield` 用桌面键盘验证靠近、架挡接普攻、独立削盾记录、窄窗口布局，以及重练和离场不产生奖励。

### 战中切换兵装

`tests/frost/kits.test.js` 和 `keys.test.js` 检查背包排序后交接、同一武器的多种握法、仓库隔离、中断、一箭一次命中、等待上限、存读档及旧数字键迁移。`npm run test:frost:arms` 在便携版用键盘和鼠标切换三套计划，测试改键、小窗口布局、离场物品守恒。`npm run test:frost:rigs` 检查七类武器 312 个换手姿势的离地距离、场景只保留一个当前角色以及备用网格清理。

### 首领兵器

- `tests/frost/giants.test.js` 检查三条刃线边界、侧移、擦地、击退、七种握法的架挡与架反、五种主动交锋、狂暴和路线施法顺序。交锋从起手推进到按键，包含每秒 24、60、180 步。
- `npm run test:frost:giants` 通过导出的离线页面打开首领对练，切换练习速度，使用战斧交锋、追斩、重置，检查 960 × 600 下计分与远征的位置，再核对返港后的装备、通关计数和补给。
- `npm run test:frost:rigs` 针对三位首领和三位携仪器的守护者，从起手到收势检查 36 个序列，覆盖未架挡、近距离架反、远端架反、闪到身后。另测 864 次位于两侧及中央的握持落点，校验兵器没有碰到地面、胸甲或在收回途中翻转。

### PC weapon balance

- Run `node --test tests/frost/balance.test.js` for old saves, validation, materials, quotes, search, paces at maximum haste, physical kit references, in-combat draws, live impacts, shield wear and 75 timed interceptions across 24/90/180 Hz. Compare ordinary attacks against unmodified charged techniques and spells.
- `npm run test:frost:rigs` checks both model paths for all 35 positions, 90 mounting points and 1,015 moving poses. Inspect near and far bands on the hammer, both bow limbs and paired curved blades.
- `npm run test:frost:balance` exercises the single-file PC game. Inspect all five estimates, cancel, confirm, tune again, change to a bow, trial the new speed, reload and check physical gear persistence and button placement at 960×600, 1280×720 and 1366×768.

### Moving blade, missile and shield
- Run `node --test tests/frost/sweep.test.js`. Cover different simulation steps, range boundaries, angle wrap, two edges, a thrust, momentary occlusion, moving release and a moving shield with local attachment.
- In the yard, release while strafing, then parry, sidestep and turn a guard against a wall. Check that an arrow stays on its original side of a rotating shield. Confirm a piercing volley spends only one contact per target.

### Cargo and material response
- Run `node --test tests/frost/crates.test.js`. Cover seven weapon types, a disrupted wind-up, a closing target, an opening in the map, the next arrow, lateral collision, escrow, protected fixtures and alternate street layouts.
- `npm run test:frost:rigs` checks the nearest hit at 48 angles, arrow attachment through recoil and the finite floor contact of 18 timber pieces and four pinned shafts.
- `npm run test:frost:freight` uses a fresh PC profile, K, real pointer clicks and Z to break and reset the load. Inspect the counter, the separate action of the fixed posts and the clean save after leaving.

### Ricochet
- `node --test tests/frost/ricochet.test.js` exercises normal and shallow hits, eight frame intervals, one reflection per arrow, a second obstacle, actual street geometry, staff isolation and persistence.
- Run `npm run test:frost:freight` to fit the bow through the equipment screen and hit the guardian behind an intact crate with PC input. Compare the two counters and the recorded durability before and after a restart.
- Run `npm run test:frost:rigs` to sample 280 shaft poses and 14,788 field vertices around fixed and removable cover.

### PC armour
Test six physical grips on both shoulders, load sharing and the two-to-one support transition, critical hits with simultaneous global and local failure, material and rank variation, correct attribution of rune damage, no protected wear, shortest angle interpolation, and offset arrows against moving turns at 24–180 Hz. test:frost:rigs checks loose, absent and refitted transforms on twelve rigs. test:frost:armor uses K, Tab, J, Z and T in the portable build and checks equipment in the returned save.

### Battle journal
Exercise half-second and long timelines, a lethal hit on a sample boundary, rune-safe totals, settlement idempotence, exact wax after withdrawal, bounded rollover, cancellation, hostile input, migration, and a 36-item pack plus 72-item chest export and rollback. test:frost:journal takes an axe victory and a genuine rematch defeat through the portable UI at 1366×768 and 1024×720. Assert the neutral duration comparison, slot details, mouse timeline, keyboard navigation, safe return to attributes, reload and preserved loadout.

Run `npm run test:frost:vigil` for a three-sortie PC defence review. Check the shield diagram against the physics coordinates, switch between the steel brow and side plates, pick a point with the mouse, scrub with Home and arrow keys, compare outings and reload. Verify the bonded shell and all three gate rows at 960 × 600 and 1366 × 768. Exercise bounded telemetry and historical receipts with `node --test tests/frost/journal.test.js`.

Use `npm run test:frost:ordnance` for keyboard interception, overhead cover, two distinct return markers, automatic subject changes, speed switching and reset. Check all three board shapes and the free-hand constraint in bastion.test.js. In the rig suite, compare barrel tips with shot origins and tangents, sample the triangles inside each lip, check axial recoil and plume count, then compare the visible casting with every simulated position.

### Carrier and pressure

- Run `npm run test:frost:ram` on PC. Use the keyboard to hold a flat guard, turn the replay, reset the encounter, let the charge hit a knight backed up to the gate, inspect timber compression, parry and return to town. Verify normal siege records and city state survive the drill unchanged.
- `tests/frost/bastion.test.js` covers the charging carrier, lateral exits, damage conservation, training and timing. At 12, 24, 60, 120 and 240 Hz a trapped unguarded knight rebounds from the same fifth slat. Repeat a free oblique knock into a steel strap and bare wood.
- `npm run test:frost:rigs` checks each of the seven dome transforms against the moving collision model, tucked pincers, the warning's safe rear boundary and shrinking reach, pressure and spring release.

### Bow and fittings

- `node --test tests/frost/fletching.test.js tests/frost/journal.test.js` checks payment, inactive imprints, sample velocities, body and shield materials, angle stability, real recoil, piercing order, banking and legacy receipts. Include a fan whose five impacts come from five shafts and a row whose five impacts come from a single shaft.
- `npm run test:frost:fletching` compares two recorded loadouts, inspects the workshop before purchase and after a free swap, then reloads at 1280 × 720 and follows a live bow contact into F3.
- `npm run test:frost:rigs` tracks the embedded tip through turns, checks loose shafts against the floor and releases left, right and opposite plates to verify ownership through a break.

### Arrow release

- `tests/frost/sweep.test.js` compares 210 moving crossings to their analytic closest distance. `tests/frost/fletching.test.js` adds a shield, a crate and a live target inside the release sweep, constant vertical acceleration and 24 copper deflections at different rates.
- In `npm run test:frost:rigs`, verify the string, full shaft and tip over 320 standing and running poses and 80 transitions to the in-flight mesh. Maximum errors must stay below one millimetre.

### Crossing lanes

- `node --test tests/frost/range.test.js` exercises five heads at nine simulation rates, scored launches, direction of error, changing speed and penetration on held shots, trial-only fittings, target rotation and the six-release limit.
- `npm run test:frost:shooting` builds the offline file and uses a browser pointer to find the mint sight from the rendered overlay. Checks the guide switch, loaned head, six-cell total, reset at real speed and leaving with unchanged saved gear and fight history. Capture under `artifacts/frost/desktop/lane-*.png`.

### Bow model and release

- `node --test tests/frost/tiller.test.js` checks 513 pull distances, isolated position and normal arrays, 128 load cycles, staggered launches at seven frame rates and interruptions.
- `npm run test:frost:rigs` checks the assembled WebGL bow while rotating and moving, plus both cord ends, arrow clearance, assembly gaps, return damping and rewind seeking. The draw and release tests sample the actual centre shaft and its visual tail.
- In the desktop practice arena, compare a partial seven-arrow fan and a full nine-arrow fan from behind. Rotate to the side to check the serving and iron remain visible under overlapping trails.

### Three-gate range

- Exercise `tests/frost/windlass.test.js` for legacy racks, exact charges, free switching, lead, continuous pursuit, multi-contact order, a mid-stroke bell, timeout, overload, target death, and all nine trial combinations. Include a true reverse scrub.
- In `npm run test:frost:rigs`, verify both hook positions and the loaded and moving nock against the same cable. Check all three shells while turning under tension. Compare model vertices and cable positions after changing camera and direction of playback.
- Run `npm run test:frost:windlass` against the built file. Cancel the smith's order, change arrows mid-order, confirm once and refit in a second slot. Confirm that the concurrent moon-sand delivery can continue. Reload and verify both gate choices before battle.
- In the F9 defence panel, use keyboard focus on a fitted battery at 960 × 600. Verify the recorded shot count after changing the town. Reject bad rows on non-bolt emplacements, invalid load choices, excess contacts or damage and impossible line durations. Keep older records readable.

### Local impacts
Compare the timing of the shoulder, elbow and wrist on steel and hide. Check symmetry, heavy mass, exposed backing, saturation, paused time, nine subdivisions, and clean expiry after genuine strikes and collisions. Inspect 90 articulated poses and 120 fist-to-weapon attachments, staff clearance, 28 hero load and guard variations, and a fixed-time mesh replay and reset on 19 additional enemy rigs.

### Sword placement
Check that predicting the first contact keeps the simulation and random stream untouched. Sweep an actual sword across articulated geometry at several distances through the full chain. Check approach, contact, deflection, withdrawal, misses, the bounded world-space trail and its cleanup. Check crowded ready positions for all grips. Use the PC soul transfer test to confirm that a weapon awarded and equipped by the campaign can also be used as a donor.

### Particle paths
Check the outgoing hemisphere, energy ceiling, cooling, quenching, crate rims and tops including vertical drops. Compare fixed-time resampling in reverse. Inspect the actual ribbon vertices against the ground in both PC quality modes, check that cooled metal loses blue and ensure a repeated camera sample cannot generate duplicate contact marks.

### Axe and hammer contact
Run actual three-stroke chains at five distances per tool including a guard break. Compare the measured surface with both striking faces in world coordinates. Test the shaft, cross section, trail endpoint and wrist rotation on every frame and check the long approach case. Repeat ready-stance checks against raised shields after adjusting the grip.

### Contact timing and training rewind

Run the cadence tests with the pure suite. Cover multiple substeps, stop across frames, reduced feedback, suspension and actual sword, axe and hammer attacks on a slow display. The rig tests revisit contact, pre-hit and recovery poses, compare mesh vertices, lighting, wear and resource ownership, and exercise pins, a fresh attack, rearm and reset. Run test:frost:armor for keyboard and pointer marker seeking, two contact angles, playback speed, frame stepping, a 1024 by 720 viewport, hiding the UI and resume. Confirm assessment values stay fixed during review and the next live attack still works.

### Grove silhouettes

On both arena and trail radii, check finite vertices, clearance from gameplay, eight nonempty alpha regions, a single canopy batch and retained texture on release. Inspect the gatehouse from a low angle and reverse a hit close-up to check parallax.

### Striking faces

`checkStrikingFaces` in the WebGL rig suite projects every solid vertex in each wielded tool onto the intended strike direction. Test the ordinary and high-tier sword points and both leading faces of both tiers of axe and hammer. Require a vertex at each intended contact and reject ornaments that stick out farther.

### Frontal and flanking clearance

Run `exerciseEdge` in the WebGL rig suite with head-on, oblique, opposing and rear-shoulder guards. Cover 60 impacts and 12 out-of-range approaches for each heavy tool. Check both faces, the length of the haft, trail attachment, continuity and alignment with the measured facet. `checkClearanceCache` checks that light-only triangles and intersections past a finite segment do not block the edge, then moves a scaled plate and repeats both rays with the same lookup object.

### Optical finish check

`checkMetalReflection` renders an isolated hammer five times under fixed lighting through the inspection shader. Read back fully covered pixels only. Each pair must differ by more than 1.6 levels per channel on average, with one mesh draw and at least 4,900 shared solid pixels. The separate rig checks still cover mixed finish IDs, geometry and gear slots.

### Audible contact

Test camera reversal, zero tangential or normal motion, inactive tools and two sample rates. Compare deterministic impulse energy for five weapon families and nine kinds of ground. Verify the actual trajectories supply the audible landing points. The WebGL suite uses OfflineAudioContext to check stereo direction, cutoff, overlapping impulses and mute. Advance and resample the spark mesh without doubling any sounds.

### Contact band

Use sweep and balance unit tests for both boundaries and 2 mm misses at 24, 60 and 180 Hz, advancing and retreating targets, oversized foes, five detents, shake relief, unchanged health damage, shields and restart. The desktop balance journey checks previews and the armour journey checks a 2.12 m hit, the tally and its F3 readout.

### Inlaid paving

The rig suite renders one plane per arena through both material paths. Verify three distinct inlays, coverage of all mask channels, a single ground draw and disposal of the texture. Compare the tilted sword replay to a low side view. The eight outer bearings should look like metal bezels.

### Paired contact coverage

The pure sweep and guard tests exercise separate forecasts and the height of both blows against all three shields. The WebGL rig runs 72 normal and 108 guarded combinations at 120 Hz. Check 96 body contacts and 144 blocks within 4 mm of an edge, each live trail within 4 mm of its own tip and three chords through each blade against the rendered triangles of both actors. Exclude glow and the two blades, with 29 mm of allowance at the tip. Check wrist position and angular change through recovery, including the idle hand. Compare the existing sword, axe and hammer poses with the same independent triangle walker.

### Halberd pressure and clearance

Test close versus normal damage and strain, compare the third swing after one and 32 physics steps, check the 2.40 m boundary and a stationary boss. Check forecast purity, close ferrule audio and both grip centres. Run 120 regular and 90 raised-shield drills on the actual articulated models in the rig suite. Verify four facings, ten distances, all swings, all three shield materials, shaft clearance between and beyond both fists, legal spacing, planted floor clearance, a measured working end at each contact, glints along the outward normal and trails within 4 mm of the posed metal.

### Walking into an animal

The physics tests approach all three animals along three axes under four world rotations, compare one movement with 30 slices, test tangential sliding, crossing spines, a collision near the snout, the open inner ring, dead actors and evasion. The wild tests compare predicted closing speed with actual gait. The pole suite warms up and then attacks each moving animal at ten distances with all three swings. Require a real facet within 4 mm of the working end, a continuous two-hand grip, clearance on both sides and above the floor and a matching trail.

### Free partner in the yard

Run `npm run test:frost:pressure` with desktop Chromium. Lock without attacking, switch targets, hold J, watch the tip band, replay the shove with F3 and inspect time-varying speed. At 960 × 600 select the heavier partner, check the panel clears nearby controls, reset with Z and exit without changing the inventory. In pure tests compare the same four attacks on all three partners, deflect off the edge and preserve passive focus. Check every weapon at a shield line plus all paired blade and halberd strikes against the three shield materials in `test:frost:rigs`.

### Plant and slide

Test six shove directions at 24, 30, 60, 120 and 165 Hz, reduced scale and rotated world frames, a weak tap and a shove constrained by a wall. Check signed skid segments, no support loss, no duplicate stamp and bounded take-up. Compare the 18 left/right scrape recordings with the corresponding heel samples. Pose actual hero, mage and guard boots in three regions, including duplicate view passes, and verify 36 slides, 72 landings, floor contact and batch expiry.

### Sabaton fitting

Run test:frost:sole for compare, cancel, audible preview, proof print, turnover, one payment, free refit, 960 by 600 controls, cold reload, ice tooltip and field lock. Run test:frost:rigs for 15 physical combinations across 1,005 poses, retained footprint UVs on five consecutive changes and a stereo offline audition. The pure traction and foley suites cover all terrain groups, part validation, kit identity, equipment modifiers, inertial travel and impact isolation.

### Deflecting guard

Use the bulwark suite for 1,344 foot contact samples during recoil, 1,680 moving arrow pins and 1,680 slow shots checked against independent 12 kHz separations. Include both hands of twist, both guard sizes, three materials and fresh impulses inside a frame. Run test:frost:rigs for plate alignment and surface proximity, shield drive and falling supports. Run test:frost:shield for PC drill wear, F3 metrics, restore and front drive at 960 by 600.

### PC shield handling

- Run the brace tests as part of `npm run test:pure`. Exercise one counter per press, opening interceptions, fatigue at five simulation rates, partial coverage, recovery, barriers, early release and shield drives. Check the three boards, gear contributions and measured motion on four soles. Reset the two-foe exercise without changing equipped gear or rewards.
- Run `npm run test:frost:brace` on the portable build. Check form previews, attributes, keyboard hold, net distance, exhaustion, a selected shield marker in F3, moving outside the HUD while pressed, right-click binding, pivoting and return to port.
- Use `npm run test:frost:rigs` to check the receiving facet before and after contact with four weapons and three shield shapes. Include held pressure and absorption. Require less than 2 mm instantaneous correction. Check recoil and lowered poses over 11,340 samples and preserve the reviewed contact under reflected damage.

### Held-board projectile checks

Run `node --test tests/frost/guardface.test.js` for centred, offset, over, low, unshielded and rear trajectories. Compare single and subdivided sweeps during turns. Replay the stored grazing cases at point and rim. The model suite tests 16,224 trajectories across four one-hand grips, eight heights, thirteen steps of a lift and all three shapes. Each intercepted spark must be on shield geometry and within 2 cm of the bead surface in this set. Confirm passive damage is possible after the front plate is missed, with no second active block.

### Raised PC guard and hostile steel

- Use the guardface tests to compare 1,548 moving paths with the same paths divided into 26 steps. Include late rim stops, a helmet almost simultaneous with the hit, a clear path under a short board, delayed lifts under pressure and a reset between holds.
- In the rig suite carry previous dents forward through 162 hostile swings. The 155 stops and seven passes cover all regions, regular and boss attacks, facing offsets, near and far reaches and the three shield outlines. Check the forecast grip, blade at contact, position of the spark and stability of the receiving arm. A worn contact must remain within 18 mm of the underlying profile on these paths.
- In the portable desktop suite, bind the right mouse button to guard. Cross wheel-up with PageDown and PageUp with wheel-down. Verify release outside the button, successful orientation changes, unchanged zoom, and preserved loadout and wins after leaving the drill. Take screenshots on independent holds so a slow renderer cannot exhaust the character mid-command.
- Follow the moving steel at 120 Hz before a held interception and for 300 ms afterwards. Compare head and handle vertices with a separate radial measurement of the board, its rim and forged boss. Include the approach to the boss from the side. A point may leave a taper radially.
- Carry all seven weapon forms through 252 combinations of stance, offset, shield height, region and enemy size. Check planted ankles when giving the halberd room and repeat near-range blows without reconstructing either rig. No lean should persist into the next bout.

### Rotating shield opponents

- `tests/frost/relay.test.js` runs each yard and shield, sustained and late guards, arm failure, evasion, passive and absorbed hits, interrupted wind-ups and restart. Repeat at 20, 60 and 120 Hz. Confirm each of six stops retains its own displacement and the tall shield can catch a low descending edge.
- `npm run test:frost:relay` opens K, selects three visitors, holds Shift, changes tempo, checks six final rows, inspects two receipts, marks the last impact in F3, resets at 1024 × 720 and verifies gear and progress after returning home.

### Body contact and garment labels

`threat.test.js` compares the same descent at 12, 30 and 120 Hz at four lateral offsets. The worn-surface check in `npm run test:frost:rigs` covers 554 wounds including 50 shield passes, 8,085 sampled poses, seven hand configurations, three sets of armour, and the three ordinary and giant weapon families. Require continuity, a grip on the actual impact, disjoint held and worn receivers, current outfit names and multiple materials in the recorded frames. `npm run test:frost:relay` also reads a wounded receipt and jumps to a named item in F3.

### Cuirass liner and impact tests

- `tests/frost/lining.test.js` covers ownership, saves and validation, quotes, refitting, loadouts, two strikes, opposite flanks, grazing and boss contact, incoming impulse, wards, passive and active guards, magic, old battle receipts and six visitors at 20, 60 and 120 Hz.
- `npm run test:frost:lining` uses the shipping PC page. Preview across four fits, apply, compare the price after accounting for actual parallel expedition deliveries, reload, play the mixed drill and read the review. Check the controls at 1366 × 768 and 960 × 600.
- The WebGL rig test follows each of five support joints on all twelve fitted cuirasses in the workshop and on the active character. Check that compressed positions move actual surface geometry, release returns to rest and positions and normals remain finite.

### Hunting wolf

- `node --test tests/frost/wild.test.js` checks full-speed crossings, guards, lateral leaks, jaw height, late retreats, the edge of the telegraph, interrupts and corner clipping. Repeat fixed contacts at 12, 20, 30, 60, 120 and 144 updates per second.
- `npm run test:frost:rigs` compares four moving teeth to the rendered joints and the surface markers on 25 live impacts. Verify the first 9 ms maintain contact with a moving facet and the jaws have released by 97 ms. Read the lowest vertices of all four pads through six landings. Require four prints, a stable stance and one event per landing even after duplicate poses.
- `npm run test:frost:pounce` enters the first beast drill from town. Hold Shift, inspect shield loss and F3, reset with Z, take a wound and inspect the actual garment at 1024 × 720. Return to town and compare equipment, kills, story progress and party.

### Furnace ring

- `node --test tests/frost/wild.test.js` covers grazing and parallel motion, a double crossing between samples, an impact clipped by windup, both fixed limits, a dash, a ward and a raised shield. At 3.2 m on stone compare contact and displacement over 12 to 144 updates per second. Change boots or stand on ash and verify the loss of health stays the same.
- `npm run test:frost:rigs` tracks the six toes, knee cylinders, press, recovery order and band geometry at 120 Hz. Check ground clearance at first release and the selected boot in real geometry.
- `npm run test:frost:quake` opens the second beast drill, switches speed, checks the five receipt rows, inspects a sole hit in F3, resets with Z and compares progression after returning home.

### Royal court owl

- `node --test tests/frost/wild.test.js` compares the low and high guard at nine rates from 12 to 240 Hz. Verify the left and right lanes, the gap, a dash, three shield profiles, two moving centres, partial ticks and a return that hits a new target or goes wide.
- `npm run test:frost:rigs` follows three volleys from wing sockets through low interception, missed guard and timed return. Compare travel orientation, actual attachment, fragment height, recovery and release.
- `npm run test:frost:plume` switches the third beast drill to slow practice. Hold Shift, inspect the rim or face, return to real speed and take the next hit at 1024 × 720. Inspect both in F3 and compare saved progress after leaving.

### Shield edges

- `node --test tests/frost/edging.test.js tests/frost/guardface.test.js tests/frost/wild.test.js` checks a paid bracket, invalid data, legacy saves, kit changes, closed cuts, 75 bench shots, load, actual weapon sweeps, low quills, and receipt consistency.
- `npm run test:frost:rigs` compares all collision vertices with local model vertices for 12 fitted shields in both studio and combat. It follows a struck point through 60 interrupted and raised poses.
- `npm run test:frost:edging` targets the desktop viewport, grip picking, shot comparisons, mount and refit accounting during idle deliveries, reload, a bronze interception, F3, the field lock and return.

### Anvil clearance

- `node --test tests/frost/physics.test.js tests/frost/wild.test.js` checks radial projection, contact friction, tangential slide, pressure release, exact-centre recovery, a bronze rebound, and approaches to the refuge from 12 to 240 Hz.
- `npm run test:frost:rigs` measures collar radius, stance, boot clearance and shield alignment after unloading. `npm run test:frost:quake` holds W through the wind-up in a second live trial and checks distance, zero slip and zero life lost.

### Five-lane assist

- `node --test tests/frost/partners.test.js` checks hits, heights and damage from 12 to 240 Hz, a moving crossing, release partway through a tick, a grazing wrist and a wall before the crossing.
- `npm run test:frost:rigs` compares all five wrist and bill sockets, flight axes and the three embedded tips against their posed triangles.
- `npm run test:frost:pinions` trains the owl, uses V in a three-target drill, checks separate F3 marks, inspects the flight and returns to the harbor.
- `node --test tests/frost/cadence.test.js` compares full, half and quarter speed pause clocks, records a fan at a display interval of 180 ms and confirms that samples stop before the hit. Check C and both arrow directions on two contacts sharing a frame.

- Check C twice on each of three simultaneous and adjacent fan marks. The first view should clear the nearest intervening triangle to within 25 mm. The reverse angle can have modest obstruction in a tight group. Require a distinct azimuth.

### 铜腹熔蛛炉炮

- `node --test tests/frost/partners.test.js` checks 40 muzzle vectors, descending cover, rounded corner grazes, a closed cellar gate, a moving target crossing a front, safe interior, three independent pulses and five floor reactions. A 9 m arc collides with the near lip of the test crate. An 11.68 m arc passes over it.
- `npm run test:frost:rigs` checks bore alignment and recoil, press contact, instantaneous shell direction, plume ribbon, radius, debris height, exact foot and robe regions and all nine rewind markers.
- `npm run test:frost:mortar` checks PC training, V, the wave labels, mouse seeking, Tab to the animal, C to a hit and return with the correct companion.
- 在同一驱动下切换浅水、积雪、泥地、冰、炉灰和铜板。浅水与雪使用蒸汽，碎片落水后消失并产生涟漪。干燥地面仍能看到火舌与弹落碎屑。

### 荆角猎狼协攻

- `partners.test.js` 从两侧横穿上颚和下颚，检查四颗犬齿独立命中。检查起跳后横移、死亡、护盾、插队和木箱拦截。在 12、20、30、60、120、240 Hz 下对比低扑、长扑、落点和冷却。单脚回收时另一只脚保持支撑，肩甲保持完整。
- `test:frost:rigs` 抽查不同进攻方位的四齿世界坐标、表面贴合、举足、着地与披风遮挡。
- `npm run test:frost:fang` 以电脑版按键进入群体对练，按 V 下令，再用 F3、C 和 Tab 看近景与定格。确认只发生一次咬伤且能返回霜港。

### 锯足潮蟹

- `partners.test.js` 覆盖单体双钳、双目标、齿列擦边、落空、遮挡、跑动拦停、护盾消耗顺序和 27 个不同的潮甲入射方向。对比六种模拟步频，检查甲片间的延迟和回弹。
- `test:frost:rigs` 比对钳尖、锯齿与上钳的关节坐标，检查贴面、离地高度、独立落点、九片潮甲的压缩和消退。
- `npm run test:frost:pincers` 在群体试刃中按 V 检查两枚 F3 标记，再进异兽对练，等潮甲接下第一次扑咬。用 C 查看甲片，方向键逐帧检查回弹，退出时检查战兽选择和浏览器错误。

### Offline archive on a second PC

- Run `npm run build:offline` and note the generated directory. Verify the game can be reconstructed byte for byte from the local styles and scripts. Compare all extracted files against SHA256SUMS.txt from inside the folder.
- Run `node tests/frost/offline-folder.js <directory> --electron` with the actual download and a current build. This opens the file URL in an isolated desktop profile with offline networking. The default mode tests the same files under Chromium using only intercepted local responses. Check for any script error or request outside the package. Inspect both screenshots under `artifacts/frost/desktop`.
- Recruit, turn on the mini expedition, enter the first 3D zone and spend mana. Close the page, open it again and check that the second party member and the expedition window persist. A fresh profile must not import a real player's progress.
- Replace `--electron` with `--transfer` to use two separate Chromium contexts and offline origins. Export via the game UI, close the old context, confirm the fresh profile still has one member during preview, then restore and compare buildings, level, party size and the mini expedition setting.

### Last light release coverage

Exercise level-one starts, legacy migrations, interrupted encounters, export and recovery, full bags, targeted rewards, unsupported orders, bridge route changes and stacked side activities. Verify the coda through normal campaign gates, all bindings and difficulty transitions. Check failed, abandoned and repeated runs for incorrect first-win rewards and unrelated progress. Test all primary weapon families, low-height PC layouts, pointer, keyboard, reduced motion, audio off, fresh offline launches and reloads from finished harbors. Inspect the real 3D models in motion.

For desktop lighting, compare direct and processed views from the same game state in both perspective and orthographic cameras. Exercise a depth discontinuity, resizing, release, reduced quality, photo export and unsupported renderers. Qualitatively inspect weapon readability, ground contact and hazard colors on all three mainland stages. A failed graphics feature must not alter combat or progression.

Check the same character in two Chromium tabs, unexpected writes from a previous client, read-only storage, interrupted reset, bad primary recovery, delayed manual confirmation, individual invalid checkpoints, replacement rollback, file transfer and an eight-hour idle catch-up. A checkpoint preview should neither switch saves nor pay offline rewards. Cross-profile imports still fail.

### Town encounters and clock

Use a fresh save, a prior save with a partially completed commission, a changed inventory and a finished harbor. Verify all six actors, three jobs each, first and repeat conversations, authority and stale choices, departure without spending, appointment and recovery of control, unlocks and harbor celebration. On the live desktop client check approach cancellation, ability rebinding, overlap at 960 × 600, varied camera and page scale, keyboard access, real meshes and camera occlusion, civic settlement while talking and return to combat. Compare all four seasons with opening light and user-controlled sightseeing. Recheck street activation, shipping lanes, celebrations, pauses and reload.

### Nightfall and portrait checks

Test every known building footprint, a starting town, a fully built town, narrow passages, grazing shots, a long input, route cancellation, swept contact during a roll and fast moving targets. Verify the six lamps read real accomplishments. Replay stage three using only ordinary attacks, then with counters. Follow the same attack through damage, F3 and the result. Migrate older saves and reject impossible victories. Confirm that defeat, repeat, restore and an unclaimed first clear never duplicate a prize. Cover a moving citizen, a stationary sign, a journey from the council, a street exchange, all six portrait rigs, armor appearance, old outfits, close camera, seasonal changes and a disabled motion setting.

检查 M 在初始档、刚通关暮林至已开市、护送在途、归航后的任务、备战物品与阶级切换。测试最低桌面窗口的入口可见性、模型、焦点和实际进场。O 的街坊守夜入口在隐藏肖像栏的窗口也应可用。

逐条检查三段驿路的台阶、房屋承台、矿架支座与落石。以实际三角面而非连续噪声高度作地面参考。对比画面、近身与拍照视角，复测可行走区、木桥和救援路线。

以不同入射角、站位、帧率、举盾、硬直、脱离覆盖以及左右键映射检查读招。核对目标情报、引导、战斗通知与各模式专属控件在最小和常用窗口中的占位。

## 近海引航

真实解锁路径验证七航路与三阶难度、旧档迁移、冒领、重复发放、首通与最好纪录、造船与船首像花费、横版时钟并行及登舰存取。检查疾行穿礁、逆风驻船、贴岸脱离、截弹和拖救的边界，按相同舵令重放比对不同帧率。实机验证默认与重绑、掌舵和回港、失焦暂停及恢复、窄屏桌面、暗色天气、与商店和战斗输入隔离。

## 东码头

- `tests/frost/writ.test.js` 和 `fieldbook.test.js` 覆盖七种武器、改色、称呼、物品身份、首战提示、过期方案和旧档。
- `tests/frost/arrival-rigs.js` 逐帧检查攻击、试装与近景。验证刀光、弓弦、飞弹、冲击时刻、足底穿地、遮脸和安全画幅。
- `tests/frost/arrival-browser.js` 在 960×600 及宽桌面走真实启动路径。没有画布或存档替身。查输入法、焦点循环、取消、转向、试招、导入确认和再次启动。首次进港前不得自动写档。

## 暂停、连招和地标

- `npm run test:frost:handbook` 覆盖 16 桌面尺寸、最长称呼、存储告警、九章查询、改键、界面导航和演武场普攻衔接。布局探测独立于 WebGL，键鼠与实战走完整游戏。
- `tests/frost/rhythm.test.js` 比较 7 种武器和 3 个时间步长，核对提前点按、按住攻击、瞄准方向、疾步、格挡、暂停与换手。
- `npm run test:frost:horizons` 核对远景几何、材料、资源释放与甲板镜头。快速和精细模式各拍摄四个方向，对照隐藏近景水面后的像素，检查存档、着色器编译及渲染目标的清理。

### 章节、循灯与装备

- `node tests/frost/threshold-layout.js --source` 核对 25 次图景解码、实际目的地与各夜对手的取景，覆盖 28 组内容和 14 种电脑窗口。
- `npm run test:frost:lights` 对照三座秘境的实景、倒影和主城船灯。核对普通开局、切换速战后重载、点击两次寻路、打败首领、额外魂核、远征并行和回城。用 `node tests/frost/lightkeeper.js 8 3` 比较七种兵器和三种打法。
- `tests/frost/topple.test.js` 和 `tests/frost/topple-rigs.js` 检查三种铺面、正侧后方与靠墙倒地、头肩触地、碎片轨迹、镜头与资源释放。回归应包含膝肩分离的两次声音和晚到帧的消音。
- `tests/frost/tactics.test.js` 与 `tests/frost/tactics-browser.js` 覆盖 25 招的试位、复位、回拨和图鉴离场。铁匠铺用 `tests/frost/smithy.test.js` 和 `tests/frost/smithy-browser.js` 比较缺货、升阶、封顶和新档实付。

### 镜厅、街区与战场拾遗

- `npm run test:frost:mirrors` 核对挂饰、剑尖、倒影、地图和招式轨迹。`npm run test:frost:glass` 从实际进度入场，用键鼠引灯，检查战利品、纪念物与重载后的战报。
- `npm run test:frost:optics` 核对战场投影和点地误差，检查普通与备用武器栏、生命和法力读数，逐一拍摄三座秘境。
- `npm run test:frost:glean` 覆盖同名装备、名额预留、分解预告、锁定掉落和需走近拾取。空列表、部件、全身和已收下视图要能退出并保留原有装备。
- `npm run test:frost:streetsigns` 核对四季推演、远征试算、供给图、换位和草案复核。`npm run test:frost:photography` 复核定格与镜头转动。

### 码头和人物复查

| 命令 | 检查范围 |
| --- | --- |
| `npm run test:frost:proportions` | 成年骑士、常规人形敌人、首领的体态、落地与握点 |
| `npm run test:frost:harbor:rigs` | 受击方位、免伤、动画替换、东码头净空、门框与星盘同步、沉城三个城区镜头的地平线 |
| `npm run test:frost:harbor:pc` | 新角色从选武器到进城，手动进入首张秘境，在两种视角与定格中查看第一击 |
| `npm run test:frost:glean:pc` | 开局用长弓击败守卫，打开拾遗，比较、试穿、标记、过滤、移动到拾取位置，检查已收下的装备 |
| `npm run test:frost:troupe` | 横版全队与敌人的地面定位、武器、接触帧、全窗和小窗、记录回放 |

在脚本末尾加入 `-- --small` 或 `-- --wide` 可复查港口最小窗口或 1080p。拾遗脚本的 `-- --wide` 采用 1920 × 900。

### PC 试穿与护送

- `npm run test:frost:glean` 在 11 种窗口尺寸核对 55 组面板状态。进入模型放大页，检查画布、返回按钮及三个缩放键的点击位置。`npm run test:frost:glean:pc -- --wide` 检查掉落的部件与全身是否共用正确像素比例，并验证旋转、放大、复位、撤回和拾取。
- `node --test tests/frost/wayside.test.js tests/frost/scenic.test.js` 读取真实护送图集，核对全部 224 格的透明边、职业排序、192 幅旅人落地和提灯状态。对照前台与离线账本，确保切换观看方式和复看战报不产生第二笔收益。
- `node tests/frost/quay-scenes.js --source --wide --fine` 用 1920 × 1080 新档检查整身、护领、近身战及受击方位。`npm run test:frost:harbor:rigs` 另外检查四种比例的石台、脚底支撑面与查看页关闭后的资源释放。

### 装备原图与战场对照

- `npm run test:frost:harbor:rigs` 核验两组灯光反复切换、三张并发导出、渲染失败和立即复用画布。
- `npm run test:frost:harbor:pc -- --small` 从新档进城，拍下月光人物和透明底，校验尺寸、透明度、染色与随后缩放。
- `npm run test:frost:glean` 核验六区守关者、套装丢失、铭文丢失、不同窗幅下的切换、焦点和列表连续性。
- `npm run test:frost:glean:pc` 用新档真实掉落，切光、转动、缩放和对照后按像素抽查。标记的物品仍须走近才收入背包。

### 城区净空、石板和雨幕

- `node tests/frost/quay-rigs.js --source` 对三层沉城各抽查 120 种独立地块，另在实际生成地图上检查通行格、顶点、石板材质、海岸间距、远裁切和分批上限。
- `node tests/frost/vespers-rigs.js --source` 核对三种地表的接缝密度、石材变化、镜头重编译与销毁。林线的两层薄雾应留在战场之外，和天空共享一套噪声及风向时钟。
- `node --test tests/frost/paving.test.js` 对照两个雨幕网格在六条环线的落点，切换画质和低动态模式，再切回镜面相机。
- `node tests/frost/waylight-rigs.js --source --gpu --vaults` 走到每一座秘境的第一盏灯。暮林肩后镜头另做一次同帧去雨对照，检查雨丝可见、覆盖有限且能关闭。软件着色路径移去 `--gpu` 复测。

### 横版远征牌

- `node --test tests/frost/company.test.js` 在四条路线上分别对照战利品预报和实收入库，覆盖首领、正常战、休整、仅一格空间和满库。
- `node tests/frost/wrought-ui.js --source` 在 23 种宽度下组合画中画和两侧战斗栏，检查文字和碰撞。
- `node tests/frost/quay-scenes.js --source` 通过右键、图标与键盘切换，在实战里同时看 2D 小队的路线与预计材料。操作面板挡住远征牌时快捷键不能越过弹窗。

### 多人贴身交战

- `node --test tests/frost/chase.test.js tests/frost/scenic.test.js` 用开局遭遇校验胸口、面甲和腰带视线，30、60、144 Hz 及交错帧长检验自动和手动镜头。四条路线分别测入场、队形、收队、暂停和降动效。
- `npm run test:frost:crowd` 以自然靠拢的三名守卫为样本，让两台镜头分别走快速、精细和标准着色路径。在同一帧只关掉贴身反光，比较像素覆盖并校验锁定、存档与 WebGL 状态。

- `npm run test:frost:viewport` 覆盖 801 组比例、窗口回切和 7 轮浏览器尺寸测试。使用原投影、地块和键鼠事件检查左右键落点、按键可达性、人物展示窗、秘境入口与窗口边界。此测试在内存中记录画布尺寸，图形驱动与真实战斗另由桌面流程覆盖。

### 暮林雨战与沉城远水

- `node --test tests/frost/{paving,foley}.test.js` 核对鞋底与击地采样、干湿分区、音效缓存和缓冲区轮换。
- `node tests/frost/waylight-rigs.js --source --gpu --zone 0` 固定跟随镜头，逐像素区分雨丝和水面扰动，检查真实 WebGL 材质编译。
- `node tests/frost/rigs.js` 用两名同装角色切换干湿、定格和试装，检查高光、绘制次数、接触点和水花方向。
- `node tests/frost/quay-rigs.js --source` 核对沉城外水、货摊雾层、遮挡、破碎与相机复原。

### 脸部近景

`npm run test:frost:portrait` 检查所有形象的眼睑、表情通道和颈肩接缝，轮换七种兵器并按三个桌面比例核对头盔投影。近景逐像素对照六个预设，检查光泽只覆盖眼睛和嘴唇、眨眼时被眼皮盖住、姿态停止时反射稳定。试装不得改写存档。

### 同一招式的两条渲染路径

`npm run test:frost:poses` 用独立 Chromium 运行七种主手的成对对练。一边启用向量指令，另一边使用原始逐点计算。逐帧核对双方全部位置、法线和颜色的单精度位模式，含正负零。确认弓臂确实换入弯曲数组、受损护甲确实凹陷，清除战损后恢复。角色创建交替使用精细和精简显示。站姿、打击、贴身交锋和倒地画面另由 `npm run test:frost:rigs` 在 WebGL 渲染。

### 桌面分辨率与大陆大门

- `npm run test:frost:staging` 在三处战场核对 9 波 36 个模型的实际几何、材质颜色和姿态，检查装配期间的随机数与存档，提前离场后逐个核对资源释放。
- `npm run test:frost:monitors` 分别以 3440×1440 和 3840×2160 新开档、入城、启程、切换镜头和定格。核对可见画布覆盖、纵横比、渲染像素预算、守军进度、键鼠封锁和入场后操作。F3 主动隐藏的战斗覆盖层由摄影流程单独验证。
- `node tests/frost/rigs.js` 各兵器在不同朝向、步态下核对最后一击与地砖的相交点。锤头和柄在相同镜头里对照五种表面工艺，逐对检查至少 4900 个共同覆盖的实心像素。

### 战场肖像

`npm run test:frost:isolation` 先按五组桌面尺寸和七种兵器姿态核验可见范围，再模拟画面导出中断。实机流程从新角色走到暮林第一击，拉近后点「只看主体」，核对返回前后的原图。换到法师，收起界面、导出 3840×2160 的 PNG，回到战斗时保留肩后视角。

### 落地的实物

`npm run test:frost:drops` 对照穿戴模型、投影和拾取范围，检查普通与带署名的物品、密集掉落、洞壁与桥头。用两种视角实际投点，名牌、菱形与模型须指向同一件物品。收取、撤离、开始对练和回看之后都不得留下多余的物品或可点区域。

### 暮林残廊

`node tests/frost/vespers-rigs.js --source` 检查七座火笼的受火面、半径与铁条外沿，核对潮湿材质的复用范围和释放次数，单独限制暮林地形的批次与顶点开销。配合 `npm run test:frost:isolation` 从东码头实际进场，拍摄全场、前排斧卫和后排咒师。

### 持械取景与步态

- `node tests/frost/portrait-arc-rigs.js --source` 在新角色战戟前刺时，逐个核对完整武器是否入画。从摄影机向头、胸甲和戟身各投 18 条射线，直接检查周围敌兵和披风的三角形。保留头、胸各 15 条和兵器 10 条清晰视线。
- `node tests/frost/footwork-rigs.js --source` 轮换四个帧率，检查负重脚急转、交替落地、侧步时左右裙甲、起落与脚音的相位、倒地与定格。俯身和回放时不允许脚部再推进一次。
- `node tests/frost/stairs-rigs.js --source` 按每只靴底的高度检查台阶接触、地面投影和脚步声。脚跟和前掌分别对照所在地面取样，暂停不重复落脚。
- `node tests/frost/contact-light.js --source` 直接读取 WebGL 透明通道，让骑士和守卫交替抬脚。离地的脚跟、前掌逐渐变淡，承重脚保持不变。两只脚和躯干的阴影共享一次绘制。
- `node tests/frost/outfit-rigs.js --source` 以 15、30、60 和 144 Hz 交叉检查长弓、短兵和披风。转向时同时推挤披风的双腿、急停动作和死后垂坠都要维持原有衣料长度和穿透容差。

### 夜渡、陈列与东港归铃

- `npm run test:frost:knell` 检查老档迁移、三地九个指定部位、真实通关、追击路径、桥边撤离、双响交接、致命架挡、满仓与伪造记录。检查真实执铃人模型、铃舌、脱手和预警环，运行 21 种桌面尺寸的海图和夜渡页面，再经键鼠进场并撤回。
- `npm run test:frost:carillon` 枚举三只铃的 27 种组合。对照铃架、空钩与破甲标记，检查 520 帧铃身和铃舌的摆动、最小间距、声音参数、响应锁、静止时的几何上传和关闭动态反馈。实机流程先赢得三次夜渡，再用鼠标和键盘听遍三只铃，确认可继续前往灯塔，退出后装备与战绩不变。
- `npm run test:frost:sallet` 检查面部、闭盔、肩甲、背帆与披风在站立、架挡、转向和停步时的轮廓。`node tests/frost/sallet-scenes.js --source --large --spread` 使用同一宽幅镜头拍摄三套护具和后期佩饰，逐顶点检查武器和盾缘进入画幅。用 `node tests/frost/quay-scenes.js --source --wide --fine --lineup` 在未建档时切换七种武器，对照星杖与长剑的近景姿势。
- `node --test tests/frost/voyage.test.js` 用不同地图和清理进度对照 6,480 组路径、可行绕路和平直长桥。每个拐点均按实际移动边界复验。`node tests/frost/knell-layout.js --source` 覆盖 21 种尺寸与 42 种状态，包括 9 个房间逐一遇敌，检查铃标、房名和当前位置的间距。`knell-pc.js` 在小窗口用回车、在宽窗口用鼠标启动路线。

### F9 航迹和夜渡掉落

- `node --test tests/frost/knell.test.js` 走完三地九个目标，逐项比较回放记录和结算实物。补测满仓分解、致命盾反、跨地图对照、六次长战斗的导入、旧记录以及畸形时间、房间、位置和词缀。
- `node tests/frost/wake-layout.js --source` 在 24 种桌面尺寸检查六次出击、五组实物记录，覆盖时间轴按键、地图遮蔽、倍率、切换对照、关闭与暂停。独立的布局检查禁用 WebGL。
- `node tests/frost/knell-pc.js --source` 从自然进度取得一件夜渡装备，回港从时间轴跳到破甲，按 F9 战报里的「查看实物」打开对应的背包或装备箱，检查选择和战报未被修改。

### 胸甲浮雕与项坠

- `node tests/frost/goldwork-rigs.js --source` 在 3 种胸甲 × 3 种项坠 × 素面和定制两套外观上，交错取 15、30、60、144 Hz。把身上的胸甲逐片投影到躯干坐标系，测量转身、急停和挥击时坠体、活动链和固定链顶点到甲面的前后间距。预埋铆钉和领石内的固定端不计。
- 同一脚本还检查佩饰与狮眼的相对位置、嵌石的部位标记和地上胸甲的绘制批次。快速、标准和近景分别对两眼、鼻梁和两侧狮鬃投射五条射线，比较实际命中面和距离。

### 近身视线、横版动作与跨页引用

- `node tests/frost/waylight-lens.js --source` 取三处区域的实际灯具和骑士模型，按 192 × 120 栅格对照有无遮挡处理时的深度。验证 F2、F3、单人取景、滚转、平移和还原，检查菱形两端、空地目标圈和敌人重叠处的点击。
- `node tests/frost/host-armor-rigs.js --source` 测量敌方护具、握柄、法器和挥空收势。`node tests/frost/stillface-rigs.js --source` 对照战斗与定格时的脸部细节和还原。
- `npm run test:frost:troupe` 逐项核对横版武器接触、守卫手位、步伐、后撤和小窗轮廓。重绘守卫或队员图集后要重新检查接触点。
- `node tests/frost/kit-tools.js --source` 核对机关随配装记录、近看、恢复、取消、卸下和重载。`node --test tests/frost/streetcraft.test.js` 检查南堤住户、服务与物流计划。

### 战斗中的左键

- `node --test tests/frost/mouse-walk.test.js` 覆盖点地、拖动、Ctrl 走位、键盘接管、角色和镜头更换、九室过桥与缩放。以 24、30、60 和 144 Hz 对比同一方向序列的状态。
- `npm run test:frost:mouse` 在 960 × 600 和 2400 × 1350 的训练场检查离开画布、切镜头、定格、暂停、键盘接管、普通追击和走位箭头。

### 鼠标下的敌人

`npm run test:frost:mouse` 包含姿态和控制两层。在三个区域用正面、俯视和侧面相机遍历受击和残甲，与完整几何的 Three.js 点击结果对照。覆盖重叠、消失的护片、遮挡、背面、投影边缘、层掩码和远近裁切。实机部分从空存档进入演武场，在 960 和 2400 宽度依次检查悬停、按住 Ctrl、追击、改用键盘、切镜头和打开菜单。

### 九种地面的受力反馈

`node tests/frost/groundstroke-rigs.js --source` 对照泥、石、积灰、雪、冰、铜、湿甲板、水和木板。检验支撑脚、腾空、受力朝向、飞行时间、二次弹跳、水滴落点、墙边约束、低细节顶点数、暂停和 F3 倒放。`npm run test:frost:footwork` 同时覆盖步法与衣装。

### 九室遗迹和链门

`node --test tests/frost/ruins.test.js` 检查三地桥网、开合状态、灯火、封印、救援点与场景重入。`node tests/frost/knell-scenes.js --fine --source` 分别用普通相机、F2 和 F3 检查三地。增加 `--large` 可检查 1920 宽的精细模式，改用 `--small` 可检查 960 宽的流畅模式。

- `npm run test:frost:wardrobe` 包括 `tests/frost/kit-parts.js --source`。检查从背包和私库进试配、同一实物跨页估算、缺失部件与拒绝过时确认、修改和撤销、返回原筛选与位置，以及 960 × 600 至 3840 × 2160 的键鼠操作。

### 失血显示与面甲

- `node --test tests/frost/vitality.test.js` 校验实际扣血、伤害叠加、重击、计时冻结、治疗、切目标与静稳模式。把 22 条飘字堆在同一受力点，检查靠边时的行距与首领预警留位。
- `node tests/frost/vitality-rigs.js --source` 用三处战场、五个推进时刻、四档机位和一周 36 个角度投影面甲。逐项检查血条间距、是否挡脸，在 Canvas 上读回命中时与 600 毫秒后的像素。另用四种屏宽、四档缩放和两种字号测试日常俯视镜头。让近身的双方同时打出受击、回响、暴击和破防，要求五条提示避开头盔、生命条、界面顶部和彼此。
- `npm run test:frost:mouse` 的真实点击测试在两个桌面分辨率核对首次命中后目标栏的剩余长度、失血范围和实战数值。

### 骑士的视线

- `node --test tests/frost/watchful.test.js` 在 15 至 144 Hz 检查固定目标的转动速度、切换方向、身高差、遮挡、退场和出招。
- `node tests/frost/watchful-rigs.js --source` 用七种武器和全盔、露面盔、摘盔三种外观，检查 1,113 个站姿和跑动姿势的持械三角面与头部局部包围盒，覆盖操作转向、墙后复位、冻结和握柄位置。

### 拥挤处的指向与锁定

- `npm run test:frost:crowd` 在暮林开局取三个守卫近身的同一帧，分别检查轻量、软件精细和硬件代码路径。每个镜头依次渲染无目标、悬停、锁定，读回冷暖通道、影响范围、目标情报开关与定格状态，解除后整帧与无目标逐通道相同。

### 金属边缘与引灯提示

- `npm run test:frost:lighting` 在原始画面、完整光照和半透明人物层上测试斜刃覆盖率。对比解析面积与实际像素，确认细至一像素的横丝、周围平涂、透明边沿都保留，反复改尺寸后回收纹理。
- `node tests/frost/order-spacing.js --source` 从 960 × 600 逐级放大到 3840 × 2160 再缩回。魂印追踪、引灯目标分别开关时，检查合钳预警的可见范围、垂直间距和按钮命中区域。该项已收录在 `npm run test:frost:lights` 中。

### 通关、收获与重试

- `node tests/frost/waylight-browser.js --source --full` 用键鼠取回三盏引航灯，检查每份首通战报中可见的装备、初次染色、灯火收据和同期远征物资。
- `npm run build:web && node tests/frost/livery-browser.js --fresh-only` 在 960 × 480 到 1920 × 1080 的屏幕间切换。翻页时保持结算动作固定，核对滚动范围、标题栏方向提示、鼠标命中和页脚键盘焦点。

### 横版远征的刷新时机

`npm run test:frost:troupe` 覆盖 30、60、90、144 Hz 和四种队伍规模，检查 3,840 次前排攻击与反击。浏览器另测第八战，同一终结斩同时绘到两张画布，检查刃口位置、护甲像素、音效次数和存档。

### 胫甲、战靴和脚下接触

- `npm run test:frost:proportions` 中的 `leg-armor-rigs` 在 30 只脚上逐一比较鞋面顶点和着地轮廓，覆盖五种鞋底、三种靴型和 780 次脚踝俯仰。左右脚的鞋尖向内侧收拢，膝翼向外。换靴面保留同一种鞋底的站立高度。
- `node tests/frost/sallet-scenes.js --source --large --greaves` 用装备台灯光检查护膝、靴扣、足尖和战功羽翼。`--spread` 可另拍全身，检查同一身高下的六套穿戴。

### 柱廊与门洞

- `node tests/frost/gallery-rigs.js --source` 在六种场景中比较投影身高、脚下点击、追踪目标和门洞净空。沉港石材与灯晕必须共享同一组视点。
- `node tests/frost/gallery-scenes.js --source --all --wide` 在无显示器的 WebGL 驱动上执行实时渲染路径。固定三处门洞的站位，逐像素对照启用和停用遮挡裁切的图像，再从 F2 跟随视角切回。检查人物身旁的变化范围、视角切换和存档一致性。
- `node tests/frost/ferrule-rigs.js --source` 对照戟尾接触的第一层盾沿与火星位置。覆盖斜盾、贴身、架挡、背击和邻兵，按 40、60、120 Hz 的姿势序列检查近身滑握。

### 八种肤色与打击闪光

`node tests/frost/portrait-light.js --source --full` 固定同一张脸和身体朝向，依次切换东码头环境光、暖灯、冷灯和近距离斧击的单帧火星。检查八种肤色的明暗顺序、过亮和过暗像素。单独量火星在面颊带来的红绿差值，确保还能看出热光，并检查眼膜、唇面、哑光眉毛与头发不会互相串光。

### 执铃人从足跟到护膝

`node tests/frost/knell-rigs.js --source` 在三地的六只靴子上各取四层膝部截面。每层向外发射 32 条射线，检查膝窝有无空洞、前方凸脊是否过长。鞋头外沿要符合当地的靴型，脚跟和前掌的阴影需对准靴底。每只靴子绕脚踝转过 21 个角度，把所有顶点的最低处逐次和落地解算高度比较。

### 游戏外的图文手册

`node tests/frost/portable-guide.js` 在断网的 Chromium 环境里读取打包结果，逐张解码，核对 960×600、1366×768 和 2560×1440 的正文与目录。测试覆盖换机入口、双关键词、导航顺序、空结果和大图。`node tests/frost/portable-guide.js <解压目录> --electron` 用项目自带的桌面运行时复查真实本地文件路径。目录的位置与 `FrostHarbor-Guide.html` 相同。

### 行军甲靴的外形

`node tests/frost/foe-tailor-rigs.js --source` 依次读取三档画质实际绘制的三角形。每条腿在小腿六处高度各测十二个方向，从鞋跟到鞋尖八处各测八个方向。测试同时要求后跟和前掌都有支撑点。三地的步兵、法师、精英和首领共 126 条腿，覆盖 9,072 条护胫射线与 8,064 条靴面射线。

### 三波守军与连续施法

- `npm run test:frost:staging` 逐个比对单独制作和预先装配的 36 个角色。检查各档网格、光效位置和骨架的独立性，末区改用 JavaScript 顶点计算路径验证结果。提前退场时检查已出场角色仍可使用。
- `npm run test:frost:poses` 还会按 24、40 和 120 Hz 采样七种武器的施法动作。对连续施法、蓄力、转向、普攻、架挡和定格，比较收招前后手腕的位置与朝向。

### 三地秘境逐帧回看

- `npm run test:frost:replay` 使用真实场景和正常成长存档。两场战斗的操作与随机序列保持一致，一场反复打开 F3。逐步比较骑士与敌人位置、生命、行动、击杀和奖励。核对飞出的护甲在局部坐标内不变，倒地的敌人只在历史画面重新出现，换波和停用后释放。
- 在「键鼠与战场」启用三地秘境回看。击倒近处守卫后按 F3，点命中标记，按 C、V。应单独看到受击者，再按 V 返回原机位。移到倒地结束后，应解除对已不可见角色的单独观察。
- `node tests/frost/viewport-browser.js --source` 检查从 960×540 到 3840×2160 的改键、按钮边界、鼠标投影和缩放。`node tests/frost/desktop.js --arms` 在真实出战中改键后核对兵装和背包。

### 刚进港和刚离弦

- `npm run test:frost:plates` 故意延迟一张损坏的队员图，等到港城建立后再恢复解码。原存档逐字保留。保持错误窗口打开，第二个窗口应正常恢复离线收益并显示小队，第三个窗口应看到存档被占用。
- `npm run test:frost:wardrobe` 在 960、1366、1920、2560 宽度逐一核对任务和入口的点击中心。通过手记、铁匠铺和秘境入口，用长弓发出一箭，打开背包。能锁定、试穿重锤，命中前不能更换。箭落下后切换，原弓回到背包。

### 远征留影

- `npm run test:frost:wharf` 的 `expedition-photo.js` 打开第 11 战，回看前一战悬赏失利时的最后一击。校对实时远征、回放与试演下载的三张 PNG，其 1800 × 720 个像素应分别与按键前对应的画面相符。文件名保留路线、战斗编号、镜头和试演标记。
- 左右键切换落点再切回、全景与跟拍来回切换、试演回到实战后，原帧应能恢复。出现新战斗提醒时，旧的回放仍保持原战原帧。四种桌面尺寸的时间轴和操作按钮应各自可点。

### C 键对照行装

- `node --test tests/frost/refit.test.js` 对照十二个部位的原装、试穿、常驻造型和特写。七种武器分别检查实际数值与试招。无区别时保留常驻造型的切换入口。副本和守城中不能保存。
- `node tests/frost/refit-browser.js --source` 从一级角色开始，换重锤、调工艺、转动人偶，再按 C。放大后选月光，按 F 分别导出两张 PNG。比较头盔、盾面与武器区域。缩到 960 × 540 后看披风正反、调色、保存和重新读档。对打包文件执行同一命令时省略 `--source`。

### 普攻收势时蓄力

- `npm run test:frost:footwork` 包含 `switch-grip-rigs.js`。七种兵器在普攻中途转入蓄势，检查腕部和虎口、双脚支撑、转身、重复按键、换装队列、定格与恢复。双刃分别检测主手、副手与双方护甲。已经贴上甲片的刀锋允许沿惯性离开，离开后再次进入会报错。

### 从上版离线包换电脑

1. 分别解压上版和待发版的电脑 ZIP，核对各包中 `SHA256SUMS.txt`。执行 `node tests/frost/previous-pc.js export <上版目录>`。在独立的空档中招募第二名队员、常驻小队、锻造曜金锤纹日轮盾并从菜单导出。保留本机 `artifacts/frost/previous-pc` 里的测试文件。
2. 执行 `node tests/frost/previous-pc.js restore <待发版目录>`。浏览器使用空白、离线的配置，只向页面提供解压目录内的入口和打包资源。东码头选档、按 Esc 取消，确认没有落盘。再选同一文件，确认后逐件对照装备、逐栋对照建筑，核对等级、队员数和小队显示状态。重新打开页面再比一次。
3. 对解压的客户端执行 `node tests/frost/previous-pc.js native <可执行文件路径>`。用临时配置执行相同的导入检查。对照两次「穿戴中」的整身截图，确认外形变化后仍看得到原来的盾面和金属工艺。测试存档、配置目录和日志都留在本机。

### 旧港城的离线结算

用上版源码 `v2.0.0-frost.1` 自带的 `tests/frost/metropolis.js` 完成旧战役。只把导出的 JSON 带进本版的测试。下面的命令从本版仓库根目录执行，旧提交须已在本地。

```sh
set -e
mkdir -p artifacts/frost
sample=$(mktemp -d artifacts/frost/previous-city-XXXXXX)
git archive 7427e6a3e76c15a3bc4a43a9afca8d75d0e3f46b js/frost tests/frost | tar -x -C "$sample"
(
  cd "$sample"
  node -e 'const F = require("./js/frost/model"), v = require("./js/frost/vault")(F, "transfer", false), g = require("./tests/frost/metropolis").metropolis(); require("node:fs").writeFileSync("harbor.json", v.pack(g.s))'
)
node tests/frost/previous-pc.js town "$OFFLINE_FOLDER" "$sample/harbor.json"
```

`OFFLINE_FOLDER` 指向待发版离线 ZIP 的解压目录。旧档通关后已有十九栋建筑和六份战报。逐项核对旧存档值，允许新玩法补上初始字段。新电脑的时钟比导出时间晚十小时，另外独立计算八小时结算值。取消再确认后对照物资、建筑、离线战报与回港时间。重开后所有数据仍应一致。测试不会给玩家写入进度。

### 猎狼截击横跑目标

`node --test tests/frost/partners.test.js` 在七档模拟频率下分别向左、向右横穿。保持直线时只命中一次。起跳后急停、折返或出现木桩时必须落空。起跳前另测换敌、急停、转向、击退和遮挡，校验预判不会改变扑击距离。`node tests/frost/desktop.js --hunt` 用 V 验证演武场主动扑击，在外闸检查战中禁换、骑士普攻触发协攻和实际命中。


### 场景切换与渲染资源

`node tests/frost/scene-cycles.js` 在同一个 WebGL 上下文中往返四轮，每轮依次访问霜港、暮林遗迹、燎骨熔炉和永夜王庭。用实战通关、建完十九座建筑的存档，在快速画质下固定视角、随机数和交锋时刻。每一站必须实际渲染三角形、保持存档不变且没有 WebGL 报错。首轮建立场景缓存，后续三轮按场景检查几何体、纹理和着色程序的数量是否持续增加。计数只涵盖该渲染器纳管的资源，未测量整个进程的内存或显存。


### 回港广场的车道

- `node --test tests/frost/streetcraft.test.js` 检查两座喷泉之间的 58 种来路、交叉、掉头和单站巡守。遍历整趟往返，取车夫到载货点的线段测量与广场中心的距离。在车体坐标中用两轮、底板的包围框检验转弯时与喷泉最外圈石沿的间距。
- 将交接时刻与原始路网比较，核对载货方向、折返点、总周期和路线本身。逐帧核对单站巡守走横街后仍能连续转身。开市后在主视角等运粮车经过，再切到街上按 J 看车轮和行进方向。

### 潮线之围

- `npm run test:frost:sally` 同时覆盖守城结算、倒塌和两个桌面尺寸。960×540 从初始库存预览粮仓防线，核对开市、免费对调、签征卫令与两夜付饷。1536×960 从定居城镇读档。两者均以键鼠部署、暂停、通过三波、进第二关、试闸、核对粮布、撤回图纸，再由正式读档器复核。
- `npm run test:frost:sally-rigs` 检查墙梯手脚位置、弩箭和炮口、触地、桥头八种铺路情况、所有季节的实际地表、门洞和城防破口。测材质和极低帧率时，比较同一相机的首次与重新进入画面。
- `node tests/frost/levies-pc.js --source --large --photos` 与 `node tests/frost/invaders-pc.js --source` 从已领饷的正常经营档开始，实际操作近景的调兵、换位和战术暂停。

### 军械坊

- `npm run test:frost:engineworks` 验证新旧城市建造、工位抢占、移址、停产和退料，三种弹药的实战作用，沿实际抛物线拦截的闸栅与墙垛，以及两个窗口的电脑实操。检查近距离无效点击、右键取消、暂停下令、弹丸离架和命中后的存档。测试只利用正常的采集、交易和开工指令。
- `npm run test:frost:engine-rigs` 检查锻工手腕、锤面、风箱、弹袋、抛臂和绳索。按街景相机核验透墙光点与回城。用 `node tests/frost/trebuchet-scenes.js --source --fine` 导出完整光照下的投射近照。
- 先在城防栏造坊，再按 P 预付一批。到日结前后核对工单进度。工坊失火时检查烟囱和停工，进入 F5 后确保平民退场。退出时应恢复原有机位、灯光、居民和城建选择。

### 常平仓

- `npm run test:frost:larder` 从新建角色出发，验证储粮街和麦田庄园。核对正常扣费、修通老城、签令、撤回试算、切换街区和七个夜晚的收发。多仓案例同时验证旧市集缺粮时的替代配送、火情、调粮与移址。比较出征每一胜、离线批次、签发前的七夜试算和存档读回。
- `npm run test:frost:grain-rigs` 实测驴车两侧轮距、站立蹄点、汲水车会车、换货和撤离。称重时在高低画质下复核盘底与秤、托盘四个握把与手掌。每种货物都从真实运单取样。
- `node tests/frost/storehouse-pc.js --source` 在 1536×960 的霜冬城区，从图纸走到仓门，柜台调拨一桶麦酒，再回仓查看牌子、库存和存档。960×540 用 `--small` 检查最窄窗口。确认预报不会自动签令，手动入仓立即从公库扣除，夜班结算只扣一份。

### 黑帆劫粮

- `npm run test:frost:raid` 验证从正常开城、调粮、调岗到三档战书的存档读写。实战用键鼠依次检查开局、双人小城与通关城区。覆盖街图、回防、架索、侧袭、结算、战徽和上次当班记录。
- `npm run test:frost:raid-rigs` 检查 960×540 到 3440×1440 的桌面布局、命中区、同仓战报、装备溢出、枪弩动作、冲车、穿戴节点和两档采样率的声音。换相机后检查声源方向，静音后应全零。
- `node tests/frost/raid-city-pc.js --source --packed --cameras` 在高密度实建城市中切换俯视、跟拍、定格，核对相机遮挡。按 C 抢修时，第一轮留木撑，第二轮再钉补板。修完撤退后查余粮。
- 同帧碰撞需在 40、60、120 Hz 下分别检查。站到解析接触点前后，比较冲车先撞人还是先绊轮。测试迎刃、抬盾过高和背身，测试高屋前后的塔箭与未命中的残余飞矢。日结时若失火或缺工，比较抢修按钮、实际扣粮和载入后的库存。
- `node tests/frost/raid-survey-pc.js --source` 从未核价的粮街进入推演。逐一试用蓄势定位、滑轨首尾、换档与单塔视野。重入核价后只能扣一次材料。加 `--empty` 和 `--town --fine` 分别验空岗和大城。实战用 `--town` 检查点图、地址按钮和自动复位。
- 在经典版中让角色站在寻路起点暂停，保存后退出重开，核对金币、位置和暂停状态。试写非有限坐标应拒绝覆盖之前的可读存档。

### 两岸粮政与港口

- `npm run test:frost:supper` 复核两岸配给、常平仓优先顺序、货运、船额、粮摊、新旧存档及电脑键鼠操作。用同一套城图比较逐夜、离线、二十夜粮历与七夜预报，核对两种食材各自的余半份与守军口粮。
- `node tests/frost/supper-pc.js --source` 由冬粮预警入户，试铺、撤销、重做、施工，核对实账后重开。加 `--roll` 翻查十一户三页的日期，或加 `--trade` 取消一次散货出口，再确认并等船额恢复。各模式另加 `--small` 检查 960 × 540。
- `node tests/frost/household-rations-pc.js --source` 在老城粮摊切换预报和实账。搬迁后核对昨天的门牌。旧版回执缺少逐户字段时保留汇总。图文手册快捷入口可打开逐户粮历，按 Esc 返回后应能继续搜索换机。

## Desktop workshop and civic pressure

Run `npm run test:frost:studio` against the source manifest. Exercise 960 × 540 and 1536 × 960 with paid builds, drawer recall, rotation, application, demolition protection, a full undo/redo, two-stage confirmation, browser restart, the walk camera and shared 3D geometry. Save a clean game separately and verify that new campaigns get the mild rules automatically. Test old imported towns without the flag.

The pure suite covers emergency portions and cut loaves, production or custody of every unit, fire protection, ledger warnings, offline parity and foreground drafting. Use the normal four-night opening and the thirteen-night expansion route for the full progression. Check blocked promotion, stale estimates, workshop charters and whole-street cloning. Crossing an adjacent plot boundary should join water surfaces. During either siege, aesthetic parcels must leave enemy routes intact.

### 离线包首夜

对完整解压后的目录运行 `node tests/frost/first-night-pc.js <目录>`。受管理的 Chromium 若限制打开本地文件，追加 `--electron`，用项目自带的隔离窗口打开同一份 `FrostHarbor.html`。在 Linux 持续集成环境中需准备图形显示。两条路径都使用空白配置，屏蔽网络，检查包内资源与页面错误。

从一级、零强化和默认安居开始，用键鼠招募、开街、修通配送、开设街市、签署治城令，守住三波劫粮者。佩上战徽，重新载入后按 F9 核对战报。此检查不写入预设存档，不替换游戏时钟。换机与历史存档使用上面的 `previous-pc.js` 另行检查。

### 五宅施工图

`node tests/frost/five-houses.js` 从通关港城复算 `docs/quay-five-houses.pdf`。核对每批扣款、五户升级前后的安居与定业、老产线第 5 夜缺餐的对照组和第 47 日四级施工。两种节奏各结算 400 夜，检查水粮、巡防、火情、税收、岗位、逐夜与离线的街区和货物、重开读档。实机镜头使用同一布局，静态展示的十夜只结算城政，另外用正常小队结算核对街区一致。

### 首领战的真实消耗

桌面浏览器流程在 1100×720 下按住 J 并穿插 E、Q、R。读取生命条及 F 键剩余瓶数，半血以下才饮药。六分钟内需要看到首领名、有效血量和结算。要求新档首胜、战利品、横版圈数增加、装备试穿及读档生效。没有预设胜场、额外药剂或自动重开。

### 剑势与步法

| 场景 | 复测 | 观察 |
| --- | --- | --- |
| 跑动、滑步、受击、转身出刀 | `npm run test:frost:motion` | 用初始装备在演武场切换方向，检查盾与剑柄的逐帧路径、膝部承重、顿帧和三次命中。背身按 J 另测剑、斧、锤，比较命中帧和伤害。 |
| 收刀与反手 | `node tests/frost/sword-room-rigs.js --source` | 三把兵器在东码头按 120 Hz 检查手臂和兵器对胸甲、头盔的三角面相交。60 Hz 检查后两刀起手路径和倒拖一致性。另测秘境中的实际接触。 |
| 东码头试招 | `npm run test:frost:arrival` | 七种武器试招、剪影、声音、镜头边缘、转身以及新角色进入霜港。 |
| 远征小队 | `npm run test:frost:troupe` | 检查相位、脚底定位、图集边界、旧图集回退、窗口刷新和战斗进度。 |
| 城内台阶与敌人 | `npm run test:frost:footwork`、`npm run test:frost:rigs` | 检查反向、停步、鞋底对路面的高度、兵器位置、受击牵动、猎狼、熔蛛、夜枭和战斗回看。 |

## 角色承重与战斗动作

- 对照 2.3 的相同输入，观察直跑、折返、急停、向后出刀、连续打击、格挡、受击复位和兽类扑击。量脚底滑移、相邻帧关节转角和握持误差。
- 用不同帧率、暂停、传送、切入攻击、连击及回看检验状态过渡。复核命中帧、数值、距离与判定方向。
- 在原速录像和实际桌面端战斗中检查剪影、脚跟接地、武器与躯干穿插，以及轻重怪的响应差异。
- `npm run test:frost:motion` 逐一测七种武器背身普攻的转角、伤害和命中时刻。另测长弓和星杖发射前的朝向、战戟和双刃的刃面偏差。对照冲锋后锁定、打断和重复采样。
- `node tests/frost/counterstep-rigs.js --source` 在 30、60、120 Hz 下与无渲染的战斗同步对照。检查疾步闪过猎狼、错身追击、逐帧退回与返回实战。
- `node --test tests/frost/reef-motion.test.js` 检查冲刺在触壁、受击、眩晕、同帧反伤致死及下一次起手时的位置。
- `node tests/frost/ranged-turn-rigs.js --source` 在 24、60、120 Hz 下检查贴身拉弓、举杖和改按蓄力。核对持握、勾弦、箭尖、发射位置和暂停重画。
- `npm run test:frost:rigs` 追加剑、斧、锤的 36 次转身攻击，双刃的 200 次转身接触和战戟对移动猎狼的 18 次斜向出手。初始朝向、站距、连击段和对手是否举盾分别变化，沿用真实刃面、握把、对手装备和拖尾检查。双刃的相机重画必须停在原位。

## 旗起霜港

执行 `npm run test:frost:hunt`。该命令运行下列模块的纯逻辑测试和分离脚本的 PC 实机检查。用 `npm run build:web` 构建离线版后，在下列浏览器测试中去掉 `--source`，对同一个可执行游戏页面复查。

| 入口 | 检查点 |
| --- | --- |
| `hunt-browser.js`、`windpost-browser.js` | 新档出发、三封信的前置和补领、实际掷收、取消、出牌暂停、双重结算保护、猎谱、海岬、战报和重载 |
| `pennants-browser.js`、`flagstaff-browser.js` | 常驻和下次随队令、在线和离线结算、同一座城市的扣款、免费立旗、不同旗面和陈列、重复请求和返回 |
| `devourer-rigs.js`、`headland-rigs.js`、`tidewall-rigs.js`、`hunt-audio.js` | 巨鳐关节和预警、相位变化、立旗挡浪和回潮、F3 回看、声音定位、静音和缓存复用 |
| `rival-browser.js`、`pacer-art-rigs.js`、`footrace-browser.js` | F9 记录、经验证的轨迹、同场对比、暂停与重试、残影没有碰撞、无轨迹旧记录仍可读 |
| `skyway-rigs.js`、`falcon-rigs.js`、`airmail-browser.js`、`flag-relay-browser.js` | 信隼三地飞递、逆风与练习、换羽、信隼接送时收旗和碰撞、移旗与原旗期限 |
| `assay-browser.js` | 留货、替换、预览、移铸、背包或私库接收、交易后读档 |
| `stitch-browser.js` | 落针、粗针、铺色、撤销、织纹码导入、未解锁绣边、取消、保存和复原 |
| `tour-browser.js` | 除载入前的测试档外使用生产键鼠路径。从第一站起跑四战，长按投旗点灯，实际完成六次选技、三地攻坚和海岬终战。中途重载，撤销订制，再送往私库。换页和刷新后核对物品和券数 |
| `tour-browser.js --shelves` | 全阶、全部六类券、十二招和三套试穿，切换两趟记录，放弃前后对照存档。加 `--wide` 检查 1600 × 900 |

`tests/frost/tour.test.js` 另用短战斗覆盖六种地区顺序与六种旗序的笛卡尔积，保留落旗、换阵、猎技和回城逻辑。检查回城前后和旧档读取、失效收据、私库或背包放满、退场、三阶解锁、重复追影和异常输入。`wayfire.test.js` 与 `wayfire-art.test.js` 检查疾步扫过、拾取和交还顺序、先后落旗、移旗、收旗、巨鳐换阶段和表现层独立性。

## 六境、南堤与托管出战

从源码运行 `npm run test:frost:reach` 和 `npm run test:frost:reach-art`，检查六地往返、出城与归队、行程与驮运、行营、钓鱼交易、誓石、追斩、巡礼与室内陈设。`npm run test:frost:poses` 另测角色关节批次、天气与反复进出战场。代表性截图在[野外路线](wild-shores.md)和[角色与武器](pc-detail.md)。

`npm run test:frost:pc-build` 构建一次，按顺序在独立配置里执行 66 条桌面流程。复测现有版本可以用 `node tests/frost/pc-campaign.js orders equipment`。同一份报告记录单文件 SHA-256、每条命令的耗时、返回值和日志。未跑完整组或期间游戏文件发生变动，命令以失败退出。测试用例生成的存档不进入玩家的下载目录。

在 1280 × 720 和 1536 × 864 各检查 12 个界面。新档从登岸、港城、航图进入托管，依次检查战术、试战、连战、背包、双台试锋和空背包的七种兵型。再用已获得备用装备的角色打开自动配装、南堤和接路建议。对当前可见控件运行 axe-core 4.14.1 的 WCAG 2.0 A、AA，2.1 A、AA 和 2.2 AA 规则，另核对文档宽度。24 个采样界面均未报告违规或横向溢出。画布战斗的动作辨识、键位接管与窗口焦点另作实测。

### 从零开港到三地回师

运行 `npm run test:frost:journey`，为七种起始兵器各建两份新档。两份使用相同的外部随机序列。一份连续游玩，另一份每次回港都序列化，再从读取的数据创建世界。对照每次回港的完整进度、随机序列位置、战报、试装和寄存。游戏本身不保存未来掉落的随机序列。

- 先在南堤放下村落和两座孤立民居。依次采纳两项接路建议，核价，接受横版备料任务，暂存回港。
- 在暮林、熔炉和王庭分别让四种战术各试五场。按轮换的偏好选择战术。每地三连战，实际走完六秒倒计时，由横版远征同时运货。使用正常装备、碰撞和战利品规则。
- 第一趟回港从暂存图纸施工，核对两次报价、落成地块与扣款，旧核价单不能重复使用。每趟回港指定一件实物配装，仅使用实际得到的天赋点。验证每件物品只在一个位置出现。
- 用 `npm run test:frost:journey -- --matrix` 扩大到八种步进。包括 24、30、40、60、90、120、144 Hz 和一组 11 至 80 毫秒的混合帧间隔。这个测试运行模型和桌面战斗计时器，不启用图形、音效或镜头停顿。真实键鼠与窗口操作另由打包版测试覆盖。

这轮共 224 组配对，每组只统计连续游玩的那一份。2,016 场正式战斗、13,440 场试战，横版小队在战斗期间送回 4,019 趟物资。另一个分支的 672 次回港读档结果与连续游玩一致。位置记录统一把四舍五入得到的负零写成零，避免 JSON 往返后同一击留下两种坐标表示。

### 当背包和私库都快满了

运行 `node tests/frost/stockroom-campaign.js`，按七种起始武器分别创建两份新档。加 `--matrix` 覆盖每种武器的 12 组随机序列和 4 种帧间隔。每对角色共享同一套外部随机输入，一份连续游玩，另一份在每次回港后重载。

- 轮流排五场连战、找到任意稀有装备就停、找到指定部位的稀有装备就停。每轮允许自动入库。角色按实际战果开下一块地图和更高阶数，保留所有战利品。
- 每场结算核对背包、身上与私库里的每件实物。重复结算和重复应用同一套配装都应被拒绝。回港对照配装、物资、战报、远征和下一次随机输入。
- 背包不能保证接住下一场全部掉落、私库也腾不出位置时，尝试再出发。应留在港城，不扣资源，整份存档保持原样。

本轮 84 对角色共计 1,597 场正式战斗、4,200 场试战。按每对的一份角色计算，收到 8,412 件装备，拿到目标装备后停战 243 次，自动移入私库 5,875 件。各轮读档比对均一致。这个测试直接运行游戏逻辑。桌面上的按钮、切窗与倒计时另外实测。

### 连战中途关闭游戏

运行 `node tests/frost/return-orders.js` 快速检查一种兵器。加 `--matrix` 跑完七种兵器。测试通过游戏的读写函数把存档写入内存中的独立存储区，模拟退出和时间推移。真实桌面进程恢复与换机导入另测。

- 从一级新角色和正常通关成长的角色出发，排三场托管。每轮在出发、每场三波敌人出现、结算和两次倒计时中段分别留档，共 15 个节点。
- 在每个节点分别模拟立即重开、离开一分钟、一小时、八小时、一天和三十天。每次都应回到港城。检查战报、装备、经验和胜场保持原样，旧倒计时无法触发下一场。
- 横版远征只结算经过的时间。去掉存档和回执的绝对时间后，一天和三十天的整份存档都应与八小时相同。小队停驻时不得产生收益。
- 保存后在同一时刻再次读取，逐项比较整个存档。新窗口推进后，旧窗口尝试写回必须触发冲突保护。

本轮 35 组角色设置覆盖 525 个节点，其中 105 个节点的小队已停驻。共核对 6,300 次重开和 3,150 次旧进度写入冲突。

### 真实战斗和战术

`npm run test:frost:autoplay` 包含模型检查、整场模拟和键鼠操作。下表为同批输入的模拟对照。使用一阶初始角色和通过正常流程成长的角色。矩阵包含不同武器、战术、支援时机和关卡，不能用这些数字估计任意职业的通关率。

| 复查入口 | 取样和预期 |
| --- | --- |
| `auto-battle-sweep.js --matrix` | 4,620 场，4,618 胜，两次只用连段的日蚀钟庭二阶战斗落败。2,940 场双灯目标均点亮。逐项核对命令和战报。 |
| `rehearsal-sweep.js --matrix` | 比较 350 份战术表，共 7,000 场，含 123 场败绩。505 次独立复算。每轮四种战术共享开局种子和小队进度，确认隔离副本没有改动原存档。 |
| `sorties-sweep.js --matrix` | 616 组共 1,583 场。210 组完成预定场数、132 组得到目标、274 组因背包空间停止。 |
| 上一行再加 `--store` | 616 组共 2,413 场，转存 3,897 件本轮新物。没有取走原先背包中的装备。 |
| 再加 `--store --porter` 于基础命令 | 392 组共 1,538 场。出发前确认寄存了 2,688 件旧物，两场间寄存 5,957 件新物。对照逐件转移后的整份存档。 |
| `departures-browser.js`、`sorties-browser.js` | 真实城镇、鼠标与键盘。显示寄存清单、取消和确认。结算页检查倒计时、物资、追猎目标、停战、重载、战利品与下一场。 |
| `rehearsal-browser.js`、`spectator-browser.js` | 取消试战只回战术页。改选保留连战计划。正式开战可在跟随、俯视、定格间切换，手动接管时恢复界面。 |
| `auto-battle-browser.js` | 暮林首胜后保留左侧装备入口可点击。测试 840 × 520 起的多种分辨率，含 940 和 941 像素宽的布局切换。首次显示时禁止为通过测试把装备滚进视口。 |
| `fieldbook-browser.js` | 首次入城和已有战利品两种背包。手记给出对应入口，空背包显示七种兵型，有备用件才比较实物。离开不装备、不出战，不修改建筑或背包。 |

- `sorties.test.js` 复现收尾失焦、倒计时失焦、恢复、接管和重新下令。`sorties-browser.js` 在实际浏览器窗口发送失焦与回焦事件，验证默认倒计时保持、切窗继续跨场，以及按下停止时立刻取消。未修改战斗或倒计时速度。

- `npm run test:frost:desktop-orders` 在独立桌面使用两个真实系统窗口。首场切窗进入暂停菜单。结算失焦 6.7 秒，倒计时不变。第二场启用「切窗继续」，失焦时仍可战斗，最小化 6.7 秒后胜场和倒计时均不变。恢复显示后第三场可在未获得焦点时打完。核对三份战报、胜场及下一轮默认设置。此项使用 Electron 原生事件，需窗口管理器。

### 试装、施工与备料

- `quay-draft.test.js` 验证安居计时。南堤内只看街景时，送货十战应进入第三天。画笔或有更改的图纸暂缓入夜。撤销、重做和旋转回原状应与工具栏显示一致。

- `npm run test:frost:outfit` 比对实物身份、锁定与配装保护。4,096 种指定条件中 1,670 组全试，440 组初筛，1,986 组因限制被拒。验证 11,205 个方案与 2,076 次穿戴、撤销。属性相同的两件物品保留各自的格位。
- `npm run test:frost:supply` 检查 256 份街区，从 39,252 个候选中复算全部 5,685 项展示建议。另在 9,224 份备料需求中对照 2,562,200 种调度组合。覆盖已开工、已派单、海上补给、离线回收、资源满仓、保存与读取。
- 暂存草图后由横版小队备料，同时进入 3D 暮林。回港后核价，把预览中的改善整项撤销并重做。另检查更换存档、旧地块被拆建、过期的核价单和不相干的街区改动。
