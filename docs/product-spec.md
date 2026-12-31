# SimLife and Frost Harbor product specification

Frost Harbor is the default desktop game. Target keyboard and mouse, resizable computer windows and fullscreen, with the Electron minimum window of 960 × 600 and a recommended 1280 × 720 or larger display. There is no phone client, virtual joystick or mobile release. The following historical SimLife requirements apply only to classic.html.

## Classic game outcome

Make a single-player life-sim that is readable at a glance, pleasant to play in Electron, and easy to continue in short sessions. The immediate quality bar is: boot reliably, show an inviting home scene, make the next useful action obvious, and keep the HUD from blocking play on desktop or mobile-sized windows.

## Users and jobs

- Solo player: starts a local world, cares for a Sim, improves the home, and follows goals without reading external instructions.
- Returning player: loads a local save and quickly understands needs, current activity, money, goals, and available interactions.
- Builder player: expands rooms, places furniture, stores objects, renovates rooms, and sees the effect of those changes immediately.

## Scope

### Included

- Browser/Electron runtime using the existing static files.
- Character creation, local saves, needs, activities, careers, social, home goals, collections, build, storage, renovation, and first-day guidance.
- Desktop and mobile-width HUD layouts.
- Automated pure/Electron coverage through `npm test` plus a maintained real-Chrome desktop/mobile smoke through `npm run test:browser`.

### Excluded

- Online multiplayer, cloud saves, analytics, and production web hosting.
- Large new asset pipeline changes unless a gameplay screen needs them.
- Broad framework migration; the current static module layout remains the contract.

## Journeys

- First-time journey: create a Sim, enter the home, follow Daily Focus, start one activity, then choose career/goals.
- Returning journey: load a save, scan needs/activity/focus, resume the next useful loop.
- Build journey: open Build, pick Rooms/Furniture/Storage/Renovate tab, take one action, return to the playfield.
- Recovery journey: blocked build/activity actions show a notification instead of silently failing.

## Success metrics

| Metric | Baseline | Target | Measurement |
|---|---:|---:|---|
| Electron boot smoke | Clean-host gate | Passing on every PR/release host, including the installed NSIS executable on Windows CI | `npm test` and Windows installer lifecycle evidence |
| Rendered canvas | Passing in real Chrome | One nonblank canvas, no page/console errors, WebGL with Canvas fallback | `npm run test:browser` and Electron smoke |
| Mobile menu weight | 10 persistent buttons | 5 persistent buttons, rest in More drawer | Visual check |
| Mobile HUD | Campaign context could disappear | Chapter context, seven needs, five primary actions, and no horizontal overflow at 390×844 | Real-browser assertions and screenshot |
| First activity feedback | Delayed/implicit | HUD updates immediately after click | Visual and DOM check |

## Decisions

- 2026-07-26: Keep gameplay as the first screen after character creation; do not add a separate landing page.
- 2026-07-26: Use Daily Focus for first-day onboarding instead of modal tutorials so the playfield stays visible.
- 2026-07-26: Mobile HUD keeps Build, Goals, Do, Menu, and More visible; secondary panels live in the More drawer.
- 2026-07-26: Build panel uses tabs to reduce scrolling and accidental taps while preserving existing functionality.
- 2026-08-07: Ship the polished game as **SimLife: Hearthbyte Edition**, a complete retro-cozy campaign layered over the existing simulation.
- 2026-08-07: Preserve the static `window.Game` module architecture and current saves; add migration-safe campaign and settings state instead of a framework rewrite.
- 2026-08-07: Make the first playable frame world-forward: a closer default camera, compact objective tracker, and no blocking tutorial.
- 2026-08-07: Replace the reload-only in-game Menu action with a true pause surface containing resume, save, settings, controls, and main-menu actions.
- 2026-08-07: Bundle Phaser locally so the Electron game remains playable without a network connection.
- 2026-08-08: Replace the dark cartridge shell with a bright storybook presentation across menu, creator, gameplay HUD, dialogs, and pause; keep CRT scanlines available but off by default.
- 2026-08-08: Add repeatable Electron visual capture through `npm run test:visual` for desktop and mobile review.
- 2026-08-08: Complete the engine-wide visual pass across every system panel and transient overlay; fix zoom-aware camera centering, landscape the starter lot, and limit room labels to build mode.
- 2026-08-09: Expand the offline world catalog from 48 to 130 embedded textures, including 32 custom household sprites, and require distinct silhouettes instead of generic furniture fallbacks.
- 2026-08-09: Restore all eight career tracks with dedicated workplace maps and validate career, map, activity, room, furniture, and footprint contracts in the automated suite.
- 2026-08-09: Harden save import/export and legacy migration against malformed storage, and invalidate stale asynchronous paths across cancellations and map transitions.
- 2026-08-22: Preserve the static module facade while adding deterministic services, save schema v2, registered UI panels, grouped asset readiness, Canvas fallback, and independently runnable pure/Electron verification gates.
- 2026-08-22: Keep campaign objectives in the top campaign chip; reserve Daily Focus for urgent needs, current activity, queue state, rewards, and contextual next actions.
- 2026-08-23: Keep the browser and Electron composition roots at repository root, declare `js/` and `css/` as source roots, and isolate generated evidence under `artifacts/`. Any relocation of legacy files requires the move map in `docs/improvement-proposals.md` to be reviewed first.
- 2026-08-24: Use one target-aware activity availability contract for manual play, interaction menus, queues, and autonomy; failed paths and invalid targets never award effects.
- 2026-08-24: Make save creation, import, and existing-slot updates rollback-safe; validate nested map data, persistent collections, and file resource limits before changing the live world.
- 2026-08-24: Treat events, Sim Makeover, pause, and renderer recovery as input-isolating surfaces that preserve the previous simulation speed and keyboard focus.
- 2026-08-24: Keep Appearance ahead of Traits on mobile creation and retain a compact persistent campaign chip above the mobile playfield.
- 2026-09-09: Treat unpacked package smoke and installed lifecycle verification as separate release gates. Windows CI must install the NSIS candidate for the current user, launch that installed executable through the full offline save/load journey, silently uninstall it, and retain machine-readable cleanup evidence without claiming signing or production approval.

## Hearthbyte Edition release loop

The player creates a Sim, enters a furnished starter home, and advances through an eight-chapter "New Roots" campaign while freely using every sandbox system. Each chapter has one legible objective, an immediate reward, and an explicit next step. The campaign starts with basic self-care and careers, then introduces goals, furnishing, skills, relationships, home growth, and collections.

The release is considered fully playable when:

- A new player can start, understand the next action, complete activities, pause, save, and return to the main menu without external instructions.
- The campaign persists across local saves and migrates old saves without data loss.
- Keyboard, pointer, and mobile-width layouts preserve access to primary actions.
- Closing, backgrounding, or retrying renderer recovery makes a best-effort save without leaving a partial slot/index transaction.
- The Electron runtime boots and renders with network access disabled.
- Desktop and mobile screenshots show a readable world, objective, needs, and controls without blocking the central playfield.

## Frost Harbor edition • 烬誓：霜港

The new default game uses one persistent harbor shared by a manually controlled 3D action RPG and a concurrent 2D expedition. The player places and styles buildings, upgrades gear and skills, defeats three guardians and a flying sea dragon, then repeats harder encounters. The side party earns building supplies and runes while the player hunts equipment and cores. The original Hearthbyte game remains available at classic.html with its existing storage.

A separate portable showcase opens above an 18-building city and lets players try the advanced knight and concurrent party immediately. It keeps its own progress, can be reset, and leaves the regular three-building start intact.

### The homeward fleet • 归航之夜

The harbor has been keeping its winter lamps lit for a fleet lost in a single moment of time. A returned ship's bell gives the knight a way to find the missing sailors. The campaign ends when the player breaks the watch over the clock, brings the fleet home and sees what changed on the quay. Keep the city playable afterwards. Make the last scene replayable without paying out the first victory twice.

- Keep the knight's first action, the forge and the running expedition available from the first morning. Let the player open an illustrated sea chart to see the six locations, read recovered entries and navigate to a specific unfinished objective. Do not require reading, daily rewards or waiting for a real-world date.
- Connect each system to the main campaign. Expand the council hall, launch a customizable flagship from a dedicated berth, and sail past the breakwater with an engraved blade. In battle, choose when to spend a loaded signal. Each of the four 2D routes calls a different crew action. Victories recharge the signal while the player is fighting.
- Return to the first three islands in exploration mode. In each region, recover one part of the missing ship's bell. Read the chart to find two beacons, seek help at optional rooms and fight for the relic in the vault. Preserve quick rematches at the gate.
- Give the last guardian its own observatory, mechanical movements, readable attacks, two distinct shield breaks and a final stand. Keep a viable route for players who want a little help. Let players replay victories at higher difficulty.
- After the homecoming, allow repeat voyages with a choice of encounters, hazards, temporary powers, a limited number of attempts and lasting rewards. Show the risk before a player sets sail. A voyage can be suspended between encounters without suspending the independent town.
- Keep completed cities, gear and older characters. The campaign should be completable from a fresh profile using the shipped controls, without importing a demonstration save or modifying time.

### Visual and interaction goals

- Allow the player to inspect a boss before committing to combat and enlarge the running party view. Keep the progress clock shared across the regular view, the expanded view and the inset.

- The city is one settlement with 19 fixed plots. It grows from a three-building save. Designs combine a building type, facade, roof color, optional side-wall decoration and orientation. The inspection camera can turn independently of the building.
- Preview changes to the knight and compare item stats before equipping. Preserve the four equipment slots, drop table and save key across rendering updates.
- Recognize the three sanctuaries by the forest antlers, forge wheel and frost star. Enemies carry matching armor. The growing danger ring, ice around a rooted enemy and boss health meter reflect current combat state.
- Show the active supply route in the live inset. Outfitting the party brings in an archer at level 2 and an arcanist at level 4. This presentation uses the same elapsed time that grants the supplies.
- In sightseeing mode the player can pan a magnified city, compare lighting at four viewpoints plus a fifth when the beacon is built and export the current scene without interface controls. Leaving restores normal lighting. Image exports remain local.
- At the northern pier, allow the player to spend sea-route glass and a soul core without replacing a building. After the court and the first beacon, open the dragon encounter at the breakwater. Dragon scales and glass improve the tower and the third melee strike. Both upgrades have three levels and share three color choices.
- Offer a local export and a confirmed restore. Separate full campaign and showcase files. A player can cancel the comparison or roll back the last successful import.
- Let players move a building onto a free site or trade locations without paying or losing customization. Show the post-move miniature layout, trade links and projected bonus changes before asking for confirmation. The expedition settles these bonuses online and offline.
- Allow a player to pin loot, compare equipped and preview stats, filter by slot, and confirm a receipt for single or batch salvage. Protect pinned pieces from automatic replacement.
- Reuse boss victories at thresholds of 1, 3 and 6 for four collectible medals. One active medal changes the combat style. Choosing a different medal requires returning to the harbor. Show triggered effects in combat and their count in the result.
- Support independent controls for sound effects and music. Transition between the harbor, side expedition, dungeon and breakwater themes. Suspend the music in hidden tabs.
- Let a player compare the next hour on each expedition route without leaving the active route. Show recently deposited offline supplies, a separate current session tally and the party's contribution to a dungeon result.
- In the portable showcase, open the adventure guide from the initial island view. Let players inspect, accept or cancel a previously earned level 10 kit with a rank-three beacon, then restore the earlier demo progress.

## 霜港 · 武备与近战

- 攻击的轻重、命中方向、材质和元素影响角色的头部、躯干、四肢、披风、伤害提示和声音。普通敌人有抬手、受创、失衡和死亡过程，首领保留特殊阶段。允许减弱镜头动效。
- 各区域近战敌人、远程敌人、精英和首领应在轮廓、武器和防具上有明显差异，能在城内转动和放大观察。战斗镜头保留脚下危险区域和目标指示。
- 装备有独立外形、材质、主属性、随机词缀、装备等级、套装、孔位、可组合的铭文与强化进度。玩家能改变每个部位的外观，预览更换后整套属性的变化，同时保留装备的战斗价值。
- 物理和元素伤害分别结算。防御、抗性、暴击、攻速、技能、格挡和恢复要真正参与战斗。装备页能解释触发条件和上限，不能只显示战力分数。
- 原有四件装备及背包原样迁移。锁定和已投入改造的物品在自动与批量回收时受到保护。组装、试穿、卸下和读档均应无复制、无重复费用。

## 霜港 · 单城经营

- 霜港的目标平台为电脑。键盘和鼠标覆盖进城、建造、选址、交易、试穿、战斗与存档。初版生活模拟器的历史记录仍留存。
- 同一座城市使用既有街道和可扩张地块。麦田风磨、面包坊、市集、引水塔、织造坊、陶窑和商栈均可设计、旋转、升级及搬迁。显示近邻、居民需求、工人的去向、服务距离和可改善的道路。
- 城政与小队的真实战果同步。麦、亚麻和黏土经作坊变成商品，食物、供水和市集服务改变每栋民居的生活水平。税率、季节、库存与铺路会改变结果。旧档和未开市的港城保持原有产量。
- 2D 远征带回专属物产，城市可以制作下一次出征的补给、兑现商会订单和兴建地标。3D 仍是获取魂核与装备掉落的途径。玩家可以在收获、贸易、发展住宅与备战之间作决定。

### 桌面端横版远征与小队成长

- 保留无人值守和离线结算。招募仍解锁三名队员，另有三位可选队员。按前锋、射手、后援各选一名，选择阵形和对手适性。变更阵容会重新开始当前一战，成品奖励不回滚。
- 四条路线各有独立战利品与长期目标。专属材料用于队员进阶、招募与工坊装备，主要战果来源始终明确。回城管理配队，3D 战斗时随时查看小队与收益。保留画中画，两个模式可同时运行。
- 横版画面表现准备、命中、反击、格挡、火枪后坐、连携、落地和掉落。敌人按阵营使用不同的体态、装甲和命中特效。动作帧、伤害、奖励和战报读取同一份战斗安排。

## 霜港 · 近战专精与试招

- 电脑玩家可以在连斩之外主动架挡，精准化解正面近战或飞弹。命中和防守积累战意。蓄力后按武器种类施放贯穿剑气、回旋斧或撼地锤。瞄准、蓄力姿势、红区与反馈跟随实际判定范围和出招时机。
- 骑士原有四门战技各有三条可切换路线，小技能可与护盾、冻结、追击、点燃、雷印、破防和装备搭配。在港内可重配点数。旧存档保持原始技能效果。
- 演武允许用自己的装备对付静止目标或能反击的对手。记录输出、峰值、命中与受击。在演武时保留远征进账，不发装备、主线进度或战斗奖励，不消耗已备军需。

### 电脑操作与画面

- 保留键盘与鼠标的直接操作，支持重新分配 14 个移动、施法、架挡、武技、支援和演武按键，同步战斗栏和操作提示。方向键始终可用。保留界面快捷键。玩家可选择蓄力朝移动方向或鼠标位置瞄准，右键可以绑定其他技能。
- 提供窗口与全屏切换、不同密度的伤害飘字、目标提示和状态读数。默认启用原键位与自动朝向。修改设置不需要重开角色。电脑构建不提供手机端入口或虚拟摇杆。

### 荒野追猎

- 每个陆地秘境和遗迹增加一种有独立骨骼、体态、攻击、打断与死亡动作的异兽。暮林有追猎扑咬的角狼，熔炉有蓄压的六足机关兽，霜庭有能投出冰羽的猛禽。敌人图鉴可检视战斗中使用的同一模型。
- 锁定方向、跳跃路径、震波内外圈和飞弹属于真实战斗判定。普通敌人会被破防、冻结或架反打断。提示辅助玩家判断闪避或举盾的时机。允许在演武场直接练习。

### 骑士配装和私库

- 为单个角色保留三套可命名方案。方案记住十二件实体装备、各自的造型和配色、属性、战技分支和精通、战印与潮刃颜色。已镶嵌的符石和后续强化随实物变化。同一把剑可用于多套方案。
- 选择方案时可在 3D 试衣镜比较实际数值。城内可只切换装备和外观，或明确确认洗点费用后应用完整方案。切换不得复制装备、吞点、消耗额外物资或卸除新取得的强化。更高等级的角色仍保留多余点数。
- 配装所用物品受到自动和手动分解保护。回城可将战利品存入 72 格私库。可以按部位、词缀、铭文等查找物品，身上、背包和私库之间的调换不创造副本。

### 街坊与巡城

- 在同一座港城里以行人视角走街、识路、观察作坊和送货车。使用键盘行走或转头，鼠标拖动环顾。保留原来的城建俯视和五处观景位。玩家可以在巡城时和街坊交谈，查阅附近民居的实际供水、配送与下一日需要。
- 六名街坊各有三段委托，涉及城镇生产、民居安定、横版小队物资、异兽、破防和遗迹救援。开市后可在城政厅或街头交接。已接取的委托没有现实时间限制。不同来源的进度可以同时累积。
- 只任命一名值守者。信任分三级，提高专属效果。在供粮、税收、远征、武技和恢复之间做选择，不要求玩家上线处理惩罚。

### 远程武装

- 保留剑、斧、锤，武器槽可改造成长弓和星杖。每一种武器都对应实际拿取姿势、命中方式、蓄力轮廓和战技书说明。所有武器沿用已获得的装备、词缀、孔位、强化与染色。主手变化会改变角色战斗距离，不额外消耗弹药。
- 长弓需要预判瞄准、使用第三箭穿透或蓄满后向敌群齐射。星杖能追踪目标、释放雷电与制造引力场。蓄力前显示实际作用范围。命中前可以闪开，飞行物不能穿过遗迹的墙。远程路线可以参与原有元素、连击、战印、值守、横版支援和三套配装。

### 近身战斗视角

- 电脑玩家可以用 F2 在俯视与第三人称跟随之间切换，或点击战场上的视角按钮。保留原有默认俯视与鼠标点选。中键拖动环视，滚轮拉近拉远，Tab 切换镜头跟踪目标，恢复自动跟随。镜头独立于攻击指令，转身、格挡与按键映射都不受切换影响。
- 战斗镜头优先保留角色和攻击预警。为暮林、铸城、冰脊、堡垒和天文台补充可环视的远景。镜头后方有敌人时显示方位。

### 定格拍照

- 在战斗或演武场按 F3 暂停 3D 战斗，用鼠标环视和对焦。Tab 在英雄与存活敌人间换主体，滚轮变焦，右拖平移，L 切换布光，H 切换提示，F 保存无界面 PNG。恢复后继续同一场战斗。横版远征按实际时间结算。

### 甲片破坏

- 重击与破防能击落敌人身上的实体护甲。不同的受力方向决定首先脱落的部位。每一片最多掉落一次，脱落后露出下方的锁子甲、炉芯或破碎的鳞片。残片会飞散、落地、翻滚和消失。
- 每名非机关敌人有三处可破坏的护甲。每片降低本场的物理抗性 3 个百分点，元素抗性 1 个百分点。破防的 23% 易伤仍有时间窗口。按 Tab 或点选查看损坏程度，演武场重开会恢复。

### 近战出手与命中

- 近战三连击以长剑、战斧、重锤各自的起手、接触和收势驱动。普通挥击按刃锋到达敌人所处方向时的距离判断命中。第三击的正面下砸与战技「横扫」保留各自的范围。
- 攻击间隔和总伤害预算不变。架挡、疾步、切换蓄力可以在接触前收手。未命中不回魔，不触发命中词缀、战印和战意。

### 城市巡务

- 开市且议事厅达到 2 级后可自愿设立巡务署。防火队、医护队和修缮队每天各沿街往返一次，能自动判断急需照看的街区，也可指定驻点、终点和训练。巡务共用石板路、货车和供水的街道网络。每支队伍当天出发前都能看到线路和抵达时间。
- 夏季炉火、冬季冻损、住区缺水和高密度会影响风险。风险达到上限时发生短期事故，相邻街区受波及。事故暂时影响生产和税额，最多两天自愈。玩家也可立刻调用仓库存货，或转派巡队提前处理。离线不会自动购买或拆除任何建筑。
- 无事故的夜晚带来安居收入和阶段性港印。街景能看到巡队、路旁岗亭、警报和处置状态。

### 星痕盘与交替命中

- 电脑背包中能随时查看一块五行五列的星痕盘。中心是固定的灯芯。十二件护符有不同形状，可旋转、移位、卸下、升阶。共享边的格子会导通，只有接到灯芯的部分提供词缀。四边的印座需要相同属性的护符，接通后解锁新的战斗效果。
- 初次提供四支短针，能套用基础摆法。试排不写入存档，回城后确认布阵才生效。进阶消耗魂核、营地专属材料、金币，高阶另需港印。三套配装可记住摆法，升阶共享。
- 精钢、火、冰、雷可以在敌人身上留下短暂星痕。换招引爆后分别产生重压、焰浪、碎冰或跳电。打击时给出方向、属性、伤害和引爆提示，保留破防、击退、格挡和跟随视角。演武场能练习并单独查看效果。

## 霜港外闸与铜潮守城

- 锯足潮蟹与铸潮巨螯从侧面挥入。地面提示左右齿的扫动范围。骑士可以站进两钳间隙、平架接低钳、上滚抬盾接高钳，或用架反截停双钳。闪避后剩余的路径仍能打坏门板。首领撞城继续使用冲撞路径。
- 演武场可在三轮内练习守一道闸。每个场地分别练习平架、高架或架反。侧向镜头展示闸门和盾臂，慢练在钳口接近时降速。保留当前配装，显示最近一击的位置、损血、受力位移与门损。F3 可分辨命中护具、地面碰撞和钳齿触木，Z 重新开始。

- 在一座城市的海侧加筑西、中、东三道闸门。通关暮林且议事厅达到二级即可选择守城。通过航海图或 F4 查看战备。玩家决定每座炮台的类型和等级。横版远征材料、主城木铁与守城战利品可用于建设，升级与战斗可分开进行。
- 亲自守三波，至少守住两门。刀足直奔闸门，负雷炮螺停在远处轰击，铸潮巨螯携带沉船炮垒压阵。用硬直阻断蓄力，在炮弹落地前架挡反击，或用 F4 鸣钟抢修并强化炮台。威胁要能从动作、声音和预警看懂。F2、F3、Tab、远航支援和画中画保持可用。
- 六阶敌军编队由战绩和主线解锁。强化守城设施和获取装备外观奖励均可选。失败不摧毁城内建筑，不影响主线、远航或其他存档。记录胜利、最高防线、完守和战场收益。

- 六次首胜依次获得锯潮肩甲、螺旋战冠、破浪盾徽、赤礁胫鳍、镇港胸铠和归航背帆。F4 打开战功甲饰试穿全套或混搭任意部件，可在三种釉色与沿用装备之间选择。未得战利品只可预览。甲饰仅改变造型，配装方案可记住穿戴组合。

## 四境悬赏与战兽

- 电脑上按 P 选择远征路线和悬赏。默认沿用普通挂机，二级小队可选择签下悬赏，按路线保存难度。每五场挑战一只特殊头目，在四轮内击破它且保持士气即可获得该路线独有的兽印。失败保留基础物资，悬赏的代价是出征时间变长。切换路线或合同重开本场。二级及以上逐阶解锁。
- 同伴、阵形、技能、升阶和首领的弱点、招式一起决定出招、暴击、破防、士气变化和赏金。横版全自动，画中画、在线和离线结算一致。悬赏台可预演当前阵容，给出能理解的胜负原因和应对建议。不会因没开横版窗口而错过战果。
- 狼、熔蛛、夜枭、锯足蟹用同一套角色动作烘焙横版帧。用兽印和专属远征材料缔约，升阶还需要三维秘境魂核。回城选一只并肩战斗，带回自家港城。战兽有独立的跟随、出手与冷却，不替玩家拾取战利品或开启未探索的房间。

## 战兽配装与守港体验

- 战兽穿上随骑士披风染色的饰具。秘境默认由骑士的命中触发协攻，在驯兽场可调成手动。无论哪一种都能按 V 下令，演武场只允许手动，避免干扰伤害测试。F3 可单独查看战兽。
- 在配装页选择整套切换才会更换同行战兽和协攻模式。已获得的等级、兽印和悬赏进度不随配装回退。
- 独立体验版增加「守港领主」角色。玩家可以直接进外闸、换用三套战兽配装、查看城内产业和街道。预览不写存档。确认前说明备份与体验版隔离规则。

## 近景武装与异兽材质

- 骑士和不同军团的持盾者近身转向、追击和举盾时能看清内衬、握把、固定带和铆钉。检视模式旋到背面也可观察实物。
- 林地猎狼的吻部、耳朵、瞳孔、鬃毛、爪垫和枝角，以及夜枭羽片与熔蛛机件，在近景中要有区分清楚的表面层次。敌方与伙伴共享升级，低画质保留轮廓和预警。

## 铸魂与流派

- 在行装内打开铸魂台。十二件装备对应十二种战斗效果，分武锋、守誓、奇术三组。每组只能引燃一件，也可熄灭。整套配装记录选择，单独换装保留选择且需相应部位有魂印才生效。
- 森、火、霜、雷四类魂材由 3D 首领和精英产出。锻造消耗相应魂材、横版路线物资与金币。魂印跟随装备本身，品质决定阶级上限，满级需要强化过的传说装。保留职业数值、词缀、孔洞、铭文、套装与染色。允许把同一槽位的积累转移到新装备。
- 使用连斩、蓄力、破防、交替元素、格挡、受击、低血量、闪避、协攻和法术的真实战斗事件触发效果。能在演武场检验触发次数、伤害与护盾，在结算看到贡献。战斗中能看见冷却和触发效果。

## 南堤街区

- 南码头长桥连接新街区和原有十九处地块，仍为一座港城。城内按 F6 或在城建切换到南堤。老城的地契、商路、民居和原有存档都保留。
- 在有潮滩缺口的十七列、十三行海堤上自行拖出街路，布置不同占地的民居、水井、商铺、作坊、公共建筑和花园。支持旋转、替换屋顶配色、升级、拆除、撤销、重做、切换视角与服务覆盖层。先给造价和位置预览再确认施工。可从一条新街样板开始。
- 城政日推进时，从桥头沿真实连通的路网计算劳力分派、市场配送、水源、学舍、浴场、巡防、工坊干扰和居民晋升。观察送货、救援和移居。看得到某户缺了什么、哪名工人正在前往、实际走哪条街。
- 老城和新街共享八类货物及税库，允许控制老城口粮保留量。发展南堤满足工程目标、获得港印和战备补给。离线和当面结算结果相同。

- 从南堤图纸或 B → W 的巡城模式均可步行经过长桥。面向一座建筑或货车，查看实际所在街道和住户，进入该地块管理。地图和运行中的生产保持一致。

## 四海航会和断潮救援

- 回城按 F7 经营一支商船队。货船把霜港的货物运往林湾、铜岛、香洲、雪峡，带回不同的原料。新港口是交易对象，玩家仍只有霜港一座基地。指挥桌同时展示海况、港口需求、货舱、航期、货值、护航条件和港印。启航消耗现货，收益入税库。
- 城政开市、议事厅达到二级就能租船。老城的贸易港、南堤的远洋商馆以及船坞产出的新船逐步开放更多船位和更大运力。每条航线可独立决定一次出航或循环签约。自动装货前为居民留出安全库存，任一条件不足就停靠等候。
- 沿岸避险、横版小队护送、深海冒险三种航法。护送只累计派往对应路线的小队实际胜场，途经航段有进度提示。风暴截停时，允许跳过战斗取回部分船款，或由骑士出海。主动救援可以争取全部货物和专属装备奖励。确认前提示损益。
- 断潮救援为手动 3D 战斗。地形、风浪、敌人和货物随航线变化。先取回失落的货箱，再与有独立攻击部位的海兽交手。打碎其部位可打断对应招式，倒地时核心失守。失败可重新救援。战斗中的其他航线和横版小队正常运作。

- 一场救援里有药箱、甲箱和火药。主线进度和各港完成的救援次数共同决定一到九阶的难度。三阶以上带三箱通关可获得三孔传奇，四个港口分别覆盖三种装备部位。背包满时优先把这件装备寄到装备箱。

## 首次进城与电脑版流畅度

- 电脑键鼠优先。优化新存档进入港口、再次打开角色、建筑施工后和副本回城的等待。保留已有三档画质、地块碰撞和主角动作，任何缓存都只能反映实际存档。

## 战戟和双刃

- 配装增加两种近战武器。可在 I → 外观中改造同一件武器，也可从掉落和锻造获得。两种都有新的 3D 握法、收招、攻势、格挡、专属蓄力技、词条配合和全套染色缩略图。保留十二个栏位和原配装。
- 战戟在外圈以枪尖命中获得额外破防，起手直刺、横扫、劈落之间有明确变化。L 沿刺击方向推进，撞墙或遇到大型首领时收招。双刃短距连攻，左右各自有攻击轨迹和命中时点。交叉斩和 L 的连续斩击会对同一目标逐段结算，但限制重复触发装备特效的次数。
- 公开锁定距离、每段攻击系数、战技范围和有利位置。在训练场可用相同装备、相同敌人与其他武器比较，所有新武器支持视角切换、换色、改装、存档和配装页。

## 灯下沉城

- 从霜港的秘境入口或 F8 出发。保留竞技场与九室遗迹，新增一条新角色就能走的长线。三个地层从淹没的税街、赤铜泵站通往长眠灯堂。每层都是可返回岔路的连通地图。鼠标点地或键鼠移动，F2 可改贴近骑士的视角。
- 一段路能把不同敌群引到一起。灯火会照出路网，墙、堆货和窄廊影响追击、射线和破阵。普通怪、精英、异兽与守关者有独立的外观、节奏、动作和应对方法。接近机关、囚车、行囊或祭台可以操作，付出资源或风险换取收获。
- 每层修复两座装置，守关者落败后可以撤回，也能带着本趟祝福继续下行。战败保留背包中已拾物资。路途中的灯髓在撤离或过关时入库，提前撤离和失手的差别可预知。保存长期图鉴和地层通关信息，离开游戏会结束当前战斗。
- 将闲置装备的词缀拓印入册。词缀和胚材须兼容，改造前可预览。沿用锁定、配装保护和背包规则，使用 3D 沉城的灯髓以及小队能带回的物资完成定向制作。所有操作在同一座霜港进行。

### 兵刃与碰撞 · 桌面战斗质感
- 剑、斧、锤、弓、杖、战戟和双刃沿用各自出招时间和射程。在接触位置读出武器行进方向、受力部位与表面，反馈跟随出手一瞬的速度与重量。肩甲掉落后，击中相同位置会露出下层材质。
- 普通兵会被重击推开。打向硬边会反弹并短暂失衡，斜撞会沿边滑动。互撞会把动量传给同伴。首领、固定机关与重体型怪物保持立足，处决和破甲效应依然生效。无额外随机判定或隐性伤害。
- 接触姿态、受力弯曲、二次碰撞、碎片及声音反映方向和强度。保留减震、无震镜头、暂停摄影、攻速、格挡与闪避取消等选项。

### 沉城守卫
- 牵链潜夫把未架挡的角色拉到跟前，提灯修女会扇射磷火。骨节蠹压低脊甲时可以贴柱引它冲撞。盐盾、灯火和濒死分别改变受击方向、阵亡处理和出手时机。
- 三扇浮雕门前分别是铁契司库、赤铜炉主和长明使。迎向镰刃精准架挡，向炉主喷口之间的空档移动，或钻进蚀光的空心区。开战后进入覆潮配乐，近身镜头的声音随相机方向变化。

### 沉城的实体与掩体

- 机关、铜匣、囚车、誓灯、泉眼、行商货摊和手记桌各有实体掩体。玩家可以借它们挡住弹道、钩链和冲锋。木货架或木桌上留下箭矢。闸印按拉柄进度点亮，开启后可以从原来的位置通过。
- 近处查看时镜头避开挡住交互目标的披风，战斗和自由转动优先。俯视镜头在遮住角色的篷布和闸门处局部淡出，保持脚下位置可见。

### 灯下沉城的桌面操作
- 回城按 F8 选层、阶位与誓约。可在图录旋转六名守卫，观看起手、左右受击、破甲及着地。图上红色为当前攻击判定，示范落点为绿色。实际战斗中还要考虑墙面、蒸汽和其他攻击。
- M 打开层图，已探索房间可选目的地，未知岔路只导航到入口。点机关或文字走到正面，按 Z 操作。T 预览撤离，回井可带走全部灯髓，野外只带回一半，战败失去本层暂存灯髓。
- U 或 F8 的工坊允许销毁一件未保护的战利品，永久记录其一条词缀。可在已穿戴装备上替换或补全兼容词缀。预览要能看清获取物、扣款和实战变化，取消不消耗任何物品。

### 桌面渲染和摄影
- 根据实际渲染器分配显示精度。软件渲染时，优先让角色、地面预警、受击和可操作的机关保持清晰。F3 切换对象时使用实际街区、名称和体型。退出摄影后，英雄的位置、镜头和当前战斗动作保持原样。

### 披风与背带
- 骑士、持甲士兵及沉城的披风首领在奔跑、急停、闪避或受击时，披风会滞后、起伏和回落。战旗、双尾、鸦羽有不同的裁片和重量。弓手用背带约束箭筒下方的布面。打击停顿也暂停布料，倒地时从实际褶皱过渡到地面。

披风的织纹、金银绣线和徽记跟随布面弯折。白银、松影等染色、双尾或鸦羽裁片及铸魂标志在角色装备特写、实战和静态图中保持一致。

### 步态和地面
- 以实际位移决定脚步与摆臂。对墙按方向键时停步。蓄力侧移、后撤、疾步和抡锤时，膝盖与脚踝分别承重。奔跑转向有惯性，着地后屈膝缓冲。
- 靴子在雪、湿石、泥地和积灰上留下会消失的脚印，水面会溅起水珠。木桥、铜板、甲板等九种地面各有鞋跟和前掌声，近身敌人按方向和距离发声。沿用音效开关。

### 空击和收势
- 剑、斧、锤、战戟的第三段劈击若落空，会在有支撑的地面上回弹并留下短暂的切痕。硬地会反弹碎屑，积雪、灰烬和泥土吸收力道，浅水会溅起。地面效果不产生额外伤害。横扫、命中敌人、撞击掩体、打断和越界的攻击跳过该效果。
- 腰甲随大腿抬起，祭司的长袍在下蹲时收拢。挥臂时按武器和盾沿的实际外形校正手肘。

### 撞击碎片
- 破甲、武器撞击场景与落空重击会抛出与接触物相符的碎片。断木有纤维状长边，石片有台阶与暗色断面，铠甲的亮边卷起。粒子接触地面时旋转、反弹、侧滑并逐渐稳定。精细画质下碎片接近地面时出现接触阴影。

### 纹章工坊

- 骑士在穿戴页为自己的披风、盾牌和北码头两面城旗设计纹章。可分别开关三个位置。披风和城旗上绣入丝线，盾牌在原有形制上镶入金属与珐琅。选择任一处可转动实物或放大，也可看全身。
- 十种徽记、六种分色、主辅各八种染料、六种金属和四种边饰自由组合。试穿时可以撤销、重做或导入纹章码，回城保存才改变实物。卸下纹章须再确认。纹章不改变战斗数值。
- 新记录的配装方案会一起记住纹章和应用位置。旧版方案无纹章记录时保留当前设计。纹章码只包含设计选择。

### 格挡与刀刃相接

- Shift 架挡正面近战与飞弹。七种武器保留相同的时机与防御范围。来袭角度、远近、体型和攻击方式决定手臂怎样接力。长弓以小盾承接，战戟用杆，双刃用两刀架住，其余用实物盾面。
- 三个主线战区的普通人形近战守卫和精英把斧刃、弯刀或长剑送到实际挡点。借力弹开、失手擦过和蓄力挥空有不同的收势。盾形和武器改变音色，立体声跟随相机。
- 格挡成功后，施法者若已退到掩体后就不会被回击伤害或击晕。飞弹回击从格挡位置出发。角色动作、画质和帧率不影响伤害与成功时间。

### 冻结与失衡
- 霜旋、冰系远征支援、夜枭冰羽、冰崩与霜痕引爆都会冻结。眩晕、普通架反、破防与撞墙可以打断敌人。只有冻结才能触发碎冰、寒冰套装的冻结增伤和天陨的冰系配合。目标栏在未破防时显示剩余冻结或失衡时间，小地图和血条区分两种状态。
- 两种效果可以同时存在。后来的短眩晕不延长冰系伤害窗口。控制结束后恢复步态。

### 霜纹和碎冰

- 冰冻沿敌人的靴底、躯干和武器向上结霜。面甲、眼光及关节仍可见。融化时冰层退去，冻结中阵亡会把冰晶向外甩出。轻量反馈保留结霜和破冰声，省去飞散的晶体。
- 碎冰触地再响，方向取自真实落点，材质取自脚下地形。短时间内许多碎片同时击地时，限制同时发声的数量。

### 断甲与缴械

- 破甲时肩甲或胸扣沿受力方向飞出。击倒可缴械的敌人时，手里的兵器沿原先的握持位置脱落，保留甲面、鎏金、木纹和蚀刻。武器和护甲着地后会反弹、翻滚、滑行或靠住墙根。尖角撞上演武场木栏、石柱和铜钟的反应随接触面而变。
- 碎片只用于战斗表现。可拾取的装备会按实际造型落地，标出品质，遵循掉落记录和背包规则。

### 三地卫队

- 林地猎手以角骨、苔绿皮革和岔刃斧为主。熔炉兵携带带护手的钩刀和有通风孔的铆接护臂。冰庭卫士的银刃沿剑脊透光。三地法师分别持枝角、提灯和星轮杖，首领保留独立武器和翼饰。
- 敌人的眉甲、眼睑和下颌响应蓄力、左右受击、破防、冻结及倒地。靴尖、膝甲、腰甲、法袍下摆和护领跟随各自的身体部位。

### 软件渲染下的近景战斗

键鼠跟随模式按当前画质处理远景。快速档会收起极小的装饰细节，把霜层融入盔甲材质。定格摄影恢复完整造型和冰纹。切换画质不改变命中、格挡或附着点。

### 热裂与导电

在键鼠演武场的群体试刃中可验证冰、火、雷三种技能的顺序。冻结命中灼热的敌人，或天陨命中冻结的敌人，会额外损伤韧性。目标在凝露期间导电，水面、船板和青铜地砖也能导电。热裂、导电次数进入战报。技能描述和目标栏显示操作时机。

### 霜港锻面与织法

按 I 选择「穿戴中」，从人偶边缘选取部位。各部位有五种工艺，配色、外形和工艺可以任意搭配。选择时仅更新人偶和特写，回城保存后应用于战场。披风底布可以改织，绣边和自选纹章保留原色。三套方案可共用同一件实物，并各自记录工艺。

### 轻点与蓄力

键鼠玩家可在起手时就松开，也能走位蓄满。三系法术分别加强控制、物理冲击、连续命中。鼠标天陨可以移动落点，蓄力时在地面预览遮挡和雷链顺序。战术动作可在施法前取消，保留魔力及冷却。

### 敌人出手与趁隙

守卫根据兵器进行弧形斧扫、高位劈斩或向前突刺，瞄准后保持出手方向。用移动诱使其在近处挥空，下一下武器反击可额外造成 32% 伤害及约 61% 韧性压力。空门时间因招式而异。演武场及战后统计机会与成功次数。

### 甲面受力

武器攻击从入射方向寻找最先相交的实体。重锤在金属上留下卷边凹面，剑和箭留下长短不同的刻痕。伤痕附着在对应护具，不改变命中判定、装备属性和金钱。演武靶复位或重新装配后恢复。

### 遗迹寻宝

四支路线共用一支出战小队。玩家在港内选择遗迹、难度和三段作战指令，预估八室行程，战斗中也能查看。收益包含路线材料和遗器碎片。小队完成每第五战的首领战或悬赏后继续原行程。高阶铸造同时消耗骑士取得的魂核，故两种战场有互补价值。

骑士能佩戴一件遗器。四件遗器分别响应精准闪避与破绽、物理碰撞、蓄力咒术、完美架反。每件拥有三阶和两种互斥的效果。外观、腰间挂点、机关、触发音效和屏幕提示跟随选择。完整配装能保留遗器和形态。

### 近战交锋

玩家在五种近战武器起手时可以迎击三类守卫的来招。兵器相交产生战意、反冲与一次追斩机会。其他敌人的威胁保留。演武场提供局部慢练、实速和交锋与追斩的独立计数，实际秘境不降速。

### 甲面光照

在角色检视、取景和战斗中，金属的反光随环境方向和局部灯火改变。骑士与守卫的盔、肩、腕和腿随动作遮光。脱手的武器离开原持有者的阴影。

### 破盾绕袭

二阶起盾卫根据地区携带木、铜、晶三种盾。正面武器消耗独立的盾耐久，法术越盾，首次绕侧命中提高 45% 伤害。天陨破木、雷链破铜、重击破晶。盾裂后短暂失衡，可追击一次。K 演武场可单独练习，配装变更会重算削盾值。

### 电脑版恢复

重复启动当前用户的桌面版应唤回原窗口。画面进程第一次意外退出时尝试重载至最近一次存档的港城，短时间内再次退出则允许玩家选择重试或关闭。

### 阵形与背袭

三座秘境及其遗迹中的步兵和法师追击时有最大转速。守卫观察队友后包抄，法师寻找无遮挡射线。疾步绕背后首次武器攻击提高 26% 伤害及 38% 韧性冲击，不与盾面绕袭或趁隙叠加。重新面对玩家一段时间后可再次背袭。

### 引火与高抛

三地的法师会横移、平射或隔着前排高抛。玩家能架反直射，也能用无敌疾步让飞弹继续飞行，诱使敌人误伤或削减盾牌耐久。敌人受击后会踉跄、打断动作，还可能被同伴击倒。演武场新增三招一轮的「引火对练」，提示跟随实际距离和键位。第三发落地后停火，按 Z 重新开始。战后分别显示盾和误伤的战果。

### 港城初见

软件渲染且场景与新档相同的电脑可以复用初始港城的静态背景。英雄、居民、灯火和传送门仍然实时渲染。城门旗帜或建筑变化后切换到新场景。

### 顶盾和近身收势

走向举盾的守卫时，直推会停在盾前，斜向移动则沿盾边绕行。疾步仍可穿过。撞击的材质、回弹和扭转取决于盾材和落点。骑士、守卫和法师在拥挤时会收肘、提刃，长戟的后手会沿柄移动。

### 软件渲染下的战斗画面

在没有可用硬件加速的电脑上，流畅和自动画质只对固定视角战斗中不透明的角色表面省去无法落在像素上的三角形。保持同一帧的材质、刻痕、轮廓和受击位置，精细画质、近身镜头、定格和试衣仍使用原路径。

### 盾面相撞与主动盾击

剑、斧、锤和星杖可搭配手持盾。迎向正在举盾的守卫并靠近，按架挡（默认 Shift）后 0.336 秒内点按一次普攻（默认 J），也能在技能栏上点按普攻。键位跟随个人设置。盾击占用这次架挡，出手时失去架反，疾步可取消。持续按住普攻不会自动顶盾。弓、长戟与双刃仍可架反。

盾击的正面削盾值受格挡率、护甲、破防力影响，擦边降低削盾。盾面接触只损耗对方盾牌，不能吸血或获得战意。破盾后有短暂追击窗口。贴近时只举盾会调整双方脚下距离。K 的破盾对练会显示近身提示、盾击次数和实际削盾总量。

### 战中切换兵装

回港后在 I → 配装记录至多三套方案。战斗中按方案旁的键（默认 1、2、3），或点击技能栏旁的武器图标，只换该方案记录的随身主手和盾牌，保留其当前强化和镶嵌。也能用同一件武器记录不同握法和涂装。仓库里的主手或盾牌要回港取出，其他部位可以留在仓库。战技、属性分配、纹章和战兽仍由整套配装管理。

换手全程 0.43 秒，在约 0.19 秒时交接，间隔 1.36 秒。原有攻击、未落地箭矢、法术与后续攻击先结算，短时间显示“候”。疾步与架挡可以打断动作。交接前保留旧武器，交接后保留新武器。换手不回复生命、魔力、药剂或战意，不重置冷却。键鼠设置支持分别改键。

### 首领的贴身招式

暮林守门人低身横扫，退到斧外或绕背能让他落空。熔心暴君举锤后沿锁定的方向砸地，击中地面有石屑和震动，旁边没有二次伤害。霜王把剑收在肋旁，直刺的距离最远，向两侧横移能让开剑线。贴身武器与法术交替，狂暴加快起手和回收。远处仍会出现震地、熔井、霜弹等区域威胁。支线的奇数次施法保留原有的失窃仪器。

三招都能架挡、疾步和交锋。近处侧闪后下一次有效追击伤害提高 32%，用近战普攻击开巨兵后提高 82%，均只生效一次。兵刃要先于身体碰到来招，贴脸时短兵器未必有机会截住横扫。击败对应首领后在 K → 进入演武场 → 首领对练选择区域和实速或慢练。Z 重置保留当前练习速度。

### 武器配重

回港后按 I，选择「工坊」和「配重」。打开该页时自动选中主手。表格按五个位置列出普攻间隔、常规单击范围、破防力和持续普攻秒伤。点一行即可在当前武器上试装。拖动特写检查位置，选择试挥或试射播放本套装备的三连击。取消、切换部位或离开窗口都会丢弃未确认的选择。副本中可以查看和试装，回城后才能加工。

每把武器首次安装消耗 6 铁矿、2 符文、1 魂核、18 金币。安装后可在工坊免费移动，移回均衡档恢复原速。长弓上下成对移动，双刃左右各一枚。靠手一侧利于频繁攻击与触发，外移提高单次伤害和破防力，收招也更久。弓杖改变起手和回收，弹道速度沿用原值。战技、蓄力、架挡消耗和法术沿用各自的参数。

配重状态随实际武器留存。多套配装共用同一把武器时，按各自的握法换算最新档位。武器换手、开孔、镶嵌、重铸及涂装不会移除配重。

### 横移、转身和破绽
在敌人横移时，刀锋扫过身体的那一刻决定命中。转身、侧闪、冲刺和隔墙都能改变这次交锋。长枪需要让目标进入枪尖有效的距离，双刃的两段挥击会分开判定。

远程武器从松手时的位置发射。穿透会沿飞行顺序消耗，同一支箭不会反复命中同一个敌人。守卫举盾转身时，箭会留在撞上盾面的那一点。

### 演武场和沉城的货堆
在 K 的「碰撞试炼」里，点右侧货堆会靠近并出手一次。左侧记录和木箱上方都显示剩余耐久。七种武器对木材的作用不同，重击和配重会影响破拆，箭能留在木板上。把敌人击退到货堆上也能使其受损。Z 重置场地，练习不改变背包。

F8 的三层沉城都能遇到同样的货堆。地图用金色菱形标出已探索的封蜡箱。最多三个街区各有一份灯髓，进入本次行程的货物。升降井和演武场不给奖励。击碎的货堆在本层一直保持通行，敌我双方和飞弹都能经过。两座闸门、机关和商人保持原来的通行条件。

### 长弓反弹射击
进入沉城或碰撞试炼，长弓可以在石面和金属表面浅角反弹一次。角度过大时，高速箭会折断，慢速箭会弹落。反弹的箭保持命中记录，不能继续穿透，也不会再伤害同一目标。实战结算列出反弹和命中次数。

回港装备长弓，按 K 进入「反弹射击」。货堆遮挡直射路径，左键点铜板即可示范反弹。启用鼠标瞄准时可移动光标，按普攻键自己找角度。金色虚线和威力百分比是静止时的预估。实际命中取决于释放时的位置和敌人的移动。

### Local armour in PC combat
Practise on a fixed-bearing solo guard or read three fastenings on a locked foe. Use blunt blows to loosen the armour and agile weapons to attack the exposed spot. Stage two shoulder losses before centre failure. Keep stagger, carried weapon choices and the original threshold breaks available. Moving projectiles must strike the shoulder they actually reached.

### PC combat journal
Retain six settled combat receipts across sessions. Give city players F9, a link from attributes and access from the pause menu. Compare similar outings automatically or pick another one. Read combat timing with a keyboard or mouse, identify final damage and compare starting gear at all twelve slots. Separate training, withdrawals, defeats, ordinary cancellations and rewards.

The defence tab separates timed parries, sustained catches, fatigue and passive blocks. Click the shield or use the keyboard to examine the latest sixteen physical contacts in each receipt. Compare guard costs against a previous fight. Review the deployed beast's contribution and gate condition even after changing gear, travelling or rebuilding. Mark early records without location data clearly.

The artillery variant of the gate lesson gives three shots per attempt. The flat, lifted and timed drills share the live flight and collision code. The defence counter counts shield contacts. Successful turns and confirmed returns have separate counters. Catching an incoming shot can defend the city even when the return misses. No training reward, repair or city damage persists. The player can inspect both contacts using F3 and C.

### Stopping the carrier

The third guard exercise family uses the actual siege carrier. Choose space for a flat brace, a lateral graze, or a last-instant parry with the gate at your back. The three starts teach retreat distance, the falloff of the outer domes and the cost of exhausting a shield arm. A clean evasion can leave the city exposed. Preserving an intact gate with a firm arrest earns eight signal in a live siege, or sixteen with a parry. Practice resets the gate and spends no city resources.

### Interchangeable arrowheads

The desktop workshop lets the player try the same arrow against five materials at three angles and three draws before paying for any equipment. A single quiver unlocks all five heads on its own main hand. Its selection persists if the weapon changes shape. Only a bow benefits. A narrow point favours a line of enemies, a broad blade profits from removed plates, a spike damages fasteners and a blunt hammer drives shielded enemies back. Regular shot behaviour is the baseline.

F3 reports the struck material, incidence and arrow response. An after-action report and the six recent battles distinguish arrows released, shafts that connected, body strikes and enemy shield stops. The opening fit and the run totals remain separate when swapping weapons during combat.

### Six-shot archery

Three moving guards cross at different ranges. Aim with the mouse at chest height and move to open a lane. A six-release course alternates near, middle, far, near, far, middle. A fan or a bank belongs to the original release. Only one hit per designated guard can score per mark. End after the sixth launch settles. Retain five independent personal bests for the current visit. Trial heads are free and temporary. The normal equipment, upgrades, campaign and expedition retain their own state.

### Bow tension

An archer can read the changing curvature of both limbs and the serving under draw. The release hand follows through, while the power stroke follows the central arrow across player movement. On separation, decay both the transverse and longitudinal motion. The fan keeps one bright guide trail with weaker traces on its wings so a flank view retains the hands and iron. Preserve the fletching, horn nock and socket from the quiver to the split or retained shaft.

### Arbalest deployment

Each gate remembers one of three patterns when temporarily converted into another engine. The first pattern pursues a moving mark and favours leaders. The second commits at release, crosses up to three shells and sheds one fifth of the remaining energy at each exit. The third launches two stakes and resists walking until its line breaks. Announce the approach, time and ground lost on the field receipt. Preserve the actual pattern of each emplacement in the six-battle journal.

Let the player study a moving column, a reversal and a leader against the same shot before buying. The range is free. Unlock the latter two patterns with the first defence, bronze shells and passive expedition deliveries. Require an explicit second confirmation, then permit free fitting across the city.

### Directional joint reactions
A strike sends a visible response through the near shoulder, elbow and hand. A shoulder charge or knockback into masonry does the same without dealing extra contact damage. Bare backing gives more than plated metal. Heavy foes recover more slowly. Constrained weapon grips, sighted arrows, raised guards, grounded staves and death poses keep their respective contacts. Wolves brace one leg and lower their ears. Spiders compress successive supports. An owl folds the near wing and its outer primaries trail the wrist.

### Sword contact and follow-through
On a regular three-hit sword chain, the knight should meet the visible surface with the cutting edge or point, guard the shield arm on recovery and let the point trace its own path in space. A turning defender can shift the contact. A sidestep, interruption or missed strike must never produce an extra hit from the preview. The first instant of an impact preserves the position of the struck facet.

### Hot filings
Metal impacts scatter from the visible face. An incandescent filing briefly brightens when bouncing off a hard floor. It cools as it travels and dies in water or snow, with a small ripple or puff of steam. The effect does not move the struck unit or collect a second reward.

### Striking faces and constrained recovery
On normal single-target swings the player should see the leading face of a hammer or the appropriate side of a double axe meet the exposed armour. The return cut uses the opposite edge. A strike that breaks a fastening lands on the visible plate before it falls. A stagger should let the body recoil before folding at the waist.

### Inspect the last exchange

Use F3 in a drill to freeze and inspect up to four seconds of motion. Holding fire retains the last contact with its follow-through. The next attack brings its own lead-in. Changing the encounter or equipped model clears the take. Choose an impact, focus the actual contact with C and press again for the other side. Use Space to play or pause, G for speed, the arrows for poses and contacts, Home for the first pose, End for the live pose, and Esc to resume. Keep all photo tools available. Inspection never awards items or advances 3D gameplay. Port production and the side expedition continue. Outside training, F3 remains a single-pose photo mode.

### Grove skyline

Use the broken viaduct and the three lit gatehouse windows as fixed landmarks in the twilight grove. Keep the open arches behind the combat area and leave the play boundary unchanged.

### Functional weapon silhouettes

The longest visible point of a sword, axe or hammer belongs to a striking surface. Use different steel profiles at the two visual tiers. Keep the reach of a weapon and the timing of its chain stable across cosmetics, including the second, reversed strike.

### Angled heavy attacks

An axe or hammer starts with a shoulder-aware backswing. Account for the advancing greave when the knight plants the leading foot. On the flank, skim the pauldron without following the plane across the entire enemy. At contact the leading edge and the hand grip stay fixed while the back face clears the guard.

### Forged surface response

The five equipment finishes are visible in a close inspection and while striking. Mirror polish keeps narrow glints. Hammered metal carries overlapping tool impressions. Darkened steel still shows highlights and the laminated steel pattern softens with distance.

### Steel and fragments

When an edge scrapes a shoulder, hear it move across the stereo image. A direct hit has more of the weapon's own ringing pitch. Hot fragments landing on brass, wet decks, snow and water have distinct sounds at the actual contact, limited to a few audible particles per hit. All layers obey the effects switch.

### Striking distance

The forge previews a different effective interval per grip. The lock panel identifies when to advance or back up and a measured contact shows actual distance in the training replay. For an ordinary sword, axe and hammer in their interval, increase base stagger and clasp load by 20%, 24% and 28% respectively. Each transfers 26% less kick to the wrist. Keep hit points, recovery, spell effects and shield drain independent. Report precise hits over eligible hits for the current drill or result only.

### Floor relief

The three close-combat courts use different recessed motifs, a hart, a cooling hub and a cut crystal. Keep bright waymarks outside the main duel so the attack, its shadow and the edge remain distinct from the ground.

### Paired contact

A normal paired attack has one physical blade per hand. The finisher can strike successive faces of a guard or find a gap on the return. Make both beats legible in the field and the F3 practice recording. A cold or warm trail follows the weapon that swung. A prediction can steer a shoulder without spending a hit, changing charge, moving a body, or affecting protection.

### Working ends of the halberd

Normal halberd attacks have a short grip below 2.40 m. End a three-hit combo there to push an unguarded, mobile target toward the sweet spot for a follow-up. Momentum goes through mass, drag and scenery, with no extra health damage from the shove itself. Raised shields, planted targets, heavy bosses, charged arts and the circular attack retain their own rules. At 2.81 m and beyond, a successful long hit keeps the 22% damage bonus and 1.5× force. The lock-on display indicates the current range. Training review labels short hits.

### Reach around living opponents

A wolf's snout, an automaton's rigid body and a frost owl's breast occupy different amounts of space head on and side on. Walking can slide along their flanks. Dodges and telegraphed moves keep their routes, including the safe interior of the spider's wave. Turning a beast changes the part of the halberd that carries the blow. Attack reach, warning times and loot are unchanged.

### Movable targets and pressure

Players can keep a stationary practice partner or switch to a light or armoured opponent without leaving the solo yard. Compare measured launch speed, displacement after collision, armour wear and the reach of a follow-up. Repeating a round with Z keeps the partner type. A passive Tab lock remains passive. Carry no test results or costs back to the campaign. In a shield line, bring the haft and the two sabers back beside the shoulder before a blow.

### Footwork under a blow

A hard shove drives one leg into a recovery step. The supporting shoe resists until the ankle reaches its limit, then slides under load. A small check uses one step. A stronger shove uses a second. Ice, snow, masonry, metal, water and timber carry different scrapes. A stopped body, a freeze or a second photo pass cannot generate a mark.

### Plan footing before a fight

Players can inspect both sides of a boot, audition its two steps and skid, and compare all five soles over four terrain groups before committing. Preview is free even in a dungeon. Only the harbor permits fitting. Each pair costs five iron, two runes, one core and 16 gold to modify once. The owner may subsequently swap soles, including the standard tread, at no cost. The same pair retains the modification through cosmetic changes, storage, loadouts and reload. The dash button identifies the current surface on a modified pair. Its tooltip shows speed, percentage change in slide and current dash cooldown. No sole changes the travel or protection window of a dash.

### A guard moves under pressure

An off-centre impact turns the guard's wrist and compresses the arm. Timber flexes longer, bronze yields less, and the crystal shield returns faster. A strike during recovery adds to the motion. The displaced surface governs walk contact, weapon coverage, incoming arrows, hostile crossfire and shield drives. Players can study travel and signed yaw in the shield drill's F3 replay. Compact replay data stays out of saves.

### Sustained guard on PC

Let a player who keeps the guard key down withstand more than one strike. Preserve the short parry, cooldown and two-handed defences. A missed counter can become a held stance with sword, axe, hammer or staff. Releasing the control relinquishes protection immediately even while the hand is settling. Offer a faster kite, a wider sun disc and a steadier tower shield. Show the trade-offs before saving a shape, show remaining arm strength during combat and give the defensive drill its own retreat measurement. Keep footwear meaningful on the same hit. No arm fatigue crosses an encounter or enters an equipment record.

### Intercepting a bolt on a fitted shield

In a maintained guard the shape on the character determines the outline that can intercept a low staff cast or a horizontal shard. A side shot can miss the plate and hit the knight. A wide rim can catch a shot that would have passed the body. Keep the responsive tap and its return timing intact. Readers of the replay should be able to tell a rim contact from a central stop or a bypass.

### High and level defence

A PC player can respond to the attacker’s pose. While holding guard, scroll up or press PageUp to shelter the visor. Scroll down or press PageDown to cover the torso. Show the transition, stamina and current stance, retain zoom outside the hold, and leave the original brief counter available on a new press. A raised short shield catches a descending strike but can expose the belly. A tower's upper rim may already meet the blow. A sweep drives a lateral step, a thrust sends the defender back and a chop compresses the arm before the knees take the load. Preserve the difference between an exhausted catch and a clean pass in the drill and review.

### Three sentries

Offer a six-strike PC drill beside open guard practice for shield-bearing builds. Keep the chosen yard, equipment, floor, fatigue, knockback, automatic revival and the independent expedition. Three visitors bring their own weapons, armour materials and attacks. They approach in turn, then step back to their posts. Repeat the attacks in a different order with less recovery. Teach the difference between a sustained shield stop, a well-timed counter, a miss, an exhausted arm and an incidental armour block. Show all six results and allow slow practice, live speed, F3 review and a clean restart. Award no loot or progression.

### Reading a blow past the shield

A sword, a resting board and the knight's body have separate jobs. If a travelling edge bypasses the guard and a wound is resolved, place the impact on a worn surface of the moving character. Keep the opposing grip and blade continuous as they arrive at that point and recoil. A successful guard or clash still lands on the actual guarding implement. This refinement must have no effect on combat odds, hero statistics or drops.

### Directional cuirass linings

Players can pay for a mount on each cuirass at the harbour smith. Interchangeable rib straps, a load-bearing collar, a lamellar insert and a spring frame offer different trade-offs between sweeping cuts, descending blows, thrusts, impulse and recovery. The original lining remains an option. All three cuirasses show these fittings in the workshop and in battle. Workshop estimates use two consecutive impacts at one location, with a 0.55 second interval and 30 damage per strike. The result of a real encounter depends on angle, weight and prior compression. Inspect a wound, the support under load and its prevention in the yard or compare the lining and total prevention by run in the combat journal.

### Intercept a hunting wolf

The wolf commits to one lane. A close wolf recoils into a crouch before leaping. The player can leave the lane, dodge through the danger or bring a shield across the first tooth to arrive. A low attack can slip beneath a raised guard. Speed and contact at the shield rim affect the recoil and arm reserve. Sitting still behind a shield and a timed parry have different costs. Teach this in the first beast drill with a speed toggle, an outcome and a replay marker. Keep regular dungeon encounters at full speed.

### Cross the furnace ring

The copper spider anchors six feet and drives its belly ram into the ground. Its shock sweeps once across the floor from 1.08 to 4.96 metres. The central refuge and far side are safe. The player may also time a dash through the front. A raised shield cannot stop it. An absorbing ward can prevent a shove without earning an escape. The practice panel compares displacement on different surfaces and treads. F3 identifies the boot that took the shock.

### Parry the owl

The owl shoots a low centre feather between two higher feathers. Move into a gap, dash through a feather or cover the appropriate height with a shield. Timed counters send a golden feather towards the owl's position at interception. The first enemy it meets takes the impact. The owl can evade the return. In practice the player can compare damage taken and returned, slow down the arrival and revisit both impacts in F3.

### Bench and battle

Players can license a bracket per shield, refit it at the port, change cuts for free and inspect alternatives outside town. A high steel brow, bronze skirt, extended wings and leather binding change the silhouette, stamina drain, turn rate, deflection load and physical response. A free-handed knight can try the guard against incoming axes, hammers, spears, teeth and flights. Gear search, saved sets, the combat journal and the practice replay expose the selection or actual contact. The workshop pellet is a normal-incidence reference. An angled, moving weapon may strike another part first.

### Close the distance

When the six legs plant, walk into the inner refuge and stop against the brass collar. Slide around it, dash through or withdraw before the next slam. The tutor reports unused clearance in centimetres. Holding a direction into a solid object now loads the shoulders and knees instead of cycling an idle walk.

### 五羽齐射

在驯兽场带上霜冠夜枭，进演武场选「群体试刃」，按 V 手动下令。蓄势时还可以锁定新的目标。一旦出手，五支冰羽沿各自的方向飞行，能连续贯穿前后排，对同一名敌人只结算一次伤害与冻结。木箱、训练柱和墓道墙壁能截断飞行。按 F3 可查看贯穿时每一处独立的落点。

### 熔蛛炉炮

带上铜腹熔蛛，在三维战斗按 V。转轴对准目标，腹锤落下时发射，离膛后准星锁在地面。骑士需要看得见目标，熔蛛的抛物线可以越过足够低的货箱与木梁。腹锤压下到收回的过程可在 F3 里按 Tab 切到熔蛛观察。

炮弹触地后连续释放三道热浪。每一波只扫到同一敌人一次。冲进已经滚过的内圈可以避开这一波。墙和货箱阻挡热浪。靠近震心的第一波推力最强。铜板与冰面传力较强，炉灰、积雪和浅水会泄力。炮弹能越过货箱，落地后的热浪仍会被箱体截住。

### 荆角猎狼协攻

在驯兽场带上荆角猎狼后，按 V 让它蓄力 0.213 秒。敌人在蓄力期间倒下可以重选目标，起跳后方向锁定。敌人能横移、退到掩体后或由同伴挡下这一击。扑空照常进入冷却。贴近时会先蹬地后收，再从下方向小腿和裙甲发力。

咬中腿部能打破架势，受击者会收起受伤的脚，腾出另一条腿支撑。破防不会凭空扯落肩甲。按 F3 回看时，落点注明上下颚、左右、离地高度、部位和表面材质。按 Tab 切到猎狼，按 C 看咬合处。

### 铁潮与分钳

带上锯足潮蟹后按 V。朝并排的两个敌人出击，潮蟹会沿两人之间的空隙收螯接近，再左右探夹。重叠的钳口只能伤害同一目标一次。另一名敌人能挡住冲刺或让另一侧的钳子落空。出手之后改变站位也可以躲过钳击。

无论钳击是否命中，九片潮甲持续 3.5 秒或承受一次攻击。先计算主动架挡、被动格挡、减伤和护衬，潮甲再吸收余力。超出的部分交给后续护盾和生命值。无敌与完全架反都保留潮甲。在演武场按 F3 回看每侧钳口和潮甲的独立落点。标注中的前一个数字是抵消量，后一个数字是这次传到潮甲的伤害。

### The lamp beyond the harbor • 雾尽长歌

A normal campaign begins with one level-one knight, starter gear, three buildings and a working expedition. Preserve earned progression, challenge, equipment choice and existing saves. The PC release should support a complete first playthrough with local saves and no connection, paid gates, imported characters or real-world appointments.

- F1 opens the keeper’s field book at the current step. It gives one next action, explains how either the squad or the city can help and lets a player jump to the relevant place. Side chapters belong to the same harbor and can be pursued at the player’s pace.
- Regular foes collaborate differently in each of the three inland regions. Show wind-up, contact and recovery. Players can interrupt attacks or turn enemy positioning to their advantage.
- A chosen hunting order trades runes from expeditions for control over the next eligible piece of boss loot. The metalwork is visible on the equipped character. Preserve the rolled quality, the value of untargeted drops and the player’s locked items.
- The tide bridge is a working piece of city infrastructure. Choose structural materials, balance a span on a test rig and operate shipping shifts. Its traffic depends on the way the player developed this harbor. Building it is optional.
- The homecoming remains a complete ending. A coda unlocks on that save. Sail beyond the breakwater, break three bindings on a living sky whale and bring the final light back to the city. The goal is rescue. An interrupted attempt must never cost a voyage life or claim credit for another guardian. Skilled players can return for a more demanding performance.

### One campaign on more than one computer

The existing JSON export remains the transfer format. Keep the one active harbor and a small, local history of restore points. On opening a second window, protect the writer. On unexpected external modification, pause writes and offer an export of unsaved progress. Present previews before recovery, preserve the previous campaign when starting over, and keep a readable path to download a valid save even on a device that rejects storage. No cloud account, background service or network dependency.

### 北境驿路

Carry a light from 霜港 to three settlements on the far side of the inland passes. Each region becomes available after its normal guardian falls and the previous settlement receives a first delivery. The roads are optional for existing characters, including those with a voyage in progress. Never give an upgraded vehicle or siege gear to a fresh character.

The knight travels on foot. Travel has to stay playable with either mouse or keyboard and either camera. Branches change which people, supplies and dangers the player encounters. The crew of the running side expedition can assist on the road. Restore a broken crossing, rescue a resident, hold off an attack on the cart and reach a unique guardian. Let players see what the cart carries, how much damage it takes, where to stand and how to recover at a stop. The player can choose a loadout at the depot, improve real parts over subsequent deliveries, and bring a new piece of equipment into future combat.

Every journey must be safe to quit. The postmaster can recall a trip from its last safe stopping point. Never pay out twice for reaching a stop. New routes, goods and harder crossings are earned through play, with the original city and heroes kept intact.

### 灯下街坊

霜港的六位街坊可在城内直接交谈。守卫长洛岑和面包师阿芙从新档就在街上，其余居民随港城成长抵达。可以用鼠标跟上一个移动的人，也可以步行到他身边按互动键。谈话时继续按本机时间结算独立远征，人物和镜头留在实际街道。保留原来的城政厅与巡城操作。

每个人对主线、初次见面、委托的三个阶段和值守有自己的回应。问清来历、领取工作、查看分工、交付、任命和离开要有清楚的选择。开市、消耗物资和更换值守先展示后果。任一次交付通过同一份库存、信任与进度结算。旧角色保留已接的委托，未开市也能先和居民说话。

共同修复的六盏路灯纪念六段友谊。灯架、灯色、纹样和刻字取自实际完成的委托。角色可以在城内回看居民赠言。城市进度通过可见的变化来表达，不给新人物预先发放资源或战力。

### 霜港守夜

从开市后的街坊委托里解锁三场可重玩的夜战。每位街坊会为自己的灯讲一段故事。每夜点亮一对街灯，在自己的港城走位，把灯与骑士间的光绳扫过敌人。障碍会切断光路。打通旧城的十字路口、利用工坊设施和横版队员的特长，最后在长街迎战牵灯傀师。保留原有的全套战斗、格挡、装备和药剂。支持第一次到访、重复挑战、区域与伙伴未解锁、主动撤退和战败。守夜不会破坏已建的建筑、改变税率或中断横版小队。

### 人物与装备

保留满盔骑士的初始装束。提供露面和隐藏头盔的选择，角色面貌能随存档往返。所有外观与实装属性相互独立。玩家可以在穿上前比较套装收益，查看当前武器的出手与属性上限。试搭期不得回写物品、套装或存档。

从 M 打开的秘境之门同时显示三座主线秘境、八条支线的去向、横版小队与下一步目标。新角色可以先了解锁定内容，开市后可备军需，归航后可从同一位置进入极光灯台。难度只作用于主线这一组。

战斗时保留英雄正前方视野。目标情报在右侧显示，守恒原有的精确架挡和闪避窗口。近战预警按当前站位预测敌方刃口到达时间，允许移动脱离。在桌面操控中关闭目标情报会一起隐藏读招提示。

## 近海引航

在同一座霜港的船坞掌舵。新档可重走失踪船队最后的航程，临时借用引航艇。航路随着三座秘境、海堤、造船与归航依次打开。七条航路各三阶，涵盖搜救、辨灯、伏击、破冰、抢门、护航与登舰。船首像由玩家建造和选用，船体和纹章来自东岸船坞。横版小队照常远征，当前路线带来不同的随行技能。完成一段就能安全回港，最后的登舰战可在靠船后休整、换装、读档再战。无需氪金、签到或限时在线。

### 初到霜港

第一次用这台电脑进游戏时，在东码头登记称呼、试挥七类兵器、选脸和披风。按 Enter 用当前选择入港，Esc 使用旅者初装。已有进度的玩家从上次的港城继续，回城按 Esc 可再次到东码头。不拖慢普通续玩，不抢占损坏存档恢复和显卡恢复流程。试装用背包中本就免费的改型，不增加属性点、附魔、强化、质量或物品。守灯人的称呼可以留空。旧档不要求补登记。

首次进港可以直接选用另一台电脑导出的角色文件。先看角色本人、称呼、等级、建筑、章节、存档时间，确认后结算一次离线远征。选错、重复选择、取消、只旋转、试招和留影都不应落盘。重新进港时，试装不暂停已经出发的小队。

### 连招可读性与秘境远景

普攻在冷却的最后 128 毫秒允许一次独立点按。移动准星后仍用点按时的地面方向。新指令不能越过招架、闪避、换装、瞄准器具和施法。技能图标同时展示主手造型、三段攻击进度与连招剩余时间。保留按住连续出手与六箭射术的逐次计分。

近身镜头采用实际的远山、炉城与冰城建筑。地标要帮助玩家判断镜头转向。山脊雪线、堡楼、桥跨和炉芯在自由环视与拍照时固定在同一世界坐标上。战斗范围、敌人行为、碰撞和掉落不受远景影响。

### 暂停时查阅

打开菜单冻结动作和战场计时，小队保留实际的出战或休整状态。当前地点、角色和小队进度在暂停页左侧可见。新档和旧档均可查操作，无需提前解锁内容。按斜杠或点「操作指南」查找按键、系统和材料。用多个词缩小结果，搜不到时给出可用的例子。使用本机改键结果，避免把其他电脑的习惯写入角色档。暂停中可以直接打开存档管理。

### 循灯与速战

新守灯人从一级、初装、三栋建筑和一支远征小队出发。进主线秘境时可在循灯和速战之间改选。速战保留短局，循灯把三座秘境的失物带回主城。两种玩法都能推进同一条主线。老存档的物品和战果照常保留。

在暮林追逐两簇游萤，在熔炉用重量压下两座阀台，在王庭赶在倒影消散前跨到对面。灯火给探索者补给，横版小队当场送达的第一批物资为寻灯提供帮助。未收齐仍可击败首领。两盏全亮且获胜，才可带回那一地的船灯。每位首领在循灯首阶都能使用自己的机关招式。

### 实战检验与局面反馈

大陆三位首领的最后一击要能看出武器方向、甲胄重量和场地边界。膝甲先落，肩背随后，靠墙时保留屈膝支撑。角色移动与战利品判定在死亡结算后停止。关闭震屏仍有动作、碰撞声和落地反馈，玩家自己转动的镜头优先。

从 Y 进入图鉴，在招式演示中用鼠标或键盘改变站位，查看刃口何时接触骑士。允许回拨、重新选择和恢复建议位置。演示不会改变存档。铁匠铺显示佩戴该件的真实收益和材料缺口。拆除店铺后，高于现有上限的旧物保留原有效果。

### 逆光镜厅

三盏循灯船灯都挂回城门后，开放一场可选的镜厅决斗。守灯人的招式只有真正击中对手后才留在镜中。游离的倒影先随骑士移动，随后停在地上，最后按记住的兵器与招式反击。可以横向离开落点、格挡或疾步，也可以在锁定前把倒影带到灯圈。引灯成功会让这道攻击折返。点亮三盏不同的灯是附加挑战，玩家不用它们也能靠正常攻击取胜。

镜厅入口和三盏船灯共用一座城门。玩家在秘境之门可以检查还缺哪盏灯。第二阶要求完成归航，第三阶要求完成雾尽长歌，依次通关。玩家自己选择是否佩戴赢来的纪念物。行动使用实际武器、护盾、战兽、装备和战斗控制。横版队员第一次在决斗中交货会扩大灯圈。保留另一条主线的进度与重复挑战。离场不保留未结算的伤害、计时、场上倒影或奖励。

### 战场拾遗

骑士在战斗中按 B 暂停查看地上的装备和本次战斗已经带在身上的装备。用落地物品的实际词缀、插孔、外观与同槽当前装备试算，展示换装对本场敌人的持续伤害与有效生命变化。可筛选高品质名牌。隐藏名牌时地面实物仍在，品质光效减弱。关闭后回到原战斗，选择地面物品时仍要走到装备旁。不能远程获得装备，不能略过胜利条件。横版小队照常行动。

行囊接近上限时要区分直接收入、转入私库、预留名额、分解弱件与分解新物。只预测此刻单独拾起这一件的结果，实际结果随沿途收获变化。保留所有保护和结算规则。

### 角色比例和暗色光照

主角、城里居民和人形守卫使用成年人的头身比例和有区分度的骨架。肩甲穿在肩膀外，胸甲顺着胸腔下缘收进腰扣。大腿、膝盖、护胫和靴子能分辨出承重顺序。几种体型都要能握住同一把实际武器和够到原有物件，瞄准与受击点对应屏幕上的手脚、盾面和刃口。兼顾常用的俯视、F2、定格、衣架和头像。

场景采用暗色石材、风化木料、发黑金属、旧黄铜与染色皮革。冷光勾出远景与轮廓，局部火光照出路径、人物和旧物。亮度由场内灯光和材质共同决定。随时分得清滑动中的敌人、蓄力和落刃的警告、地面可拾物与 UI。所有角色与地形使用本作原创造型。

### 四季推演

街区规划允许带着换位草案走过一段模拟日历。比较同一批物资和住户在两种方案下的生活与生产，能查一栋民居的供给来源和下一步缺口。试算时不推进城镇时钟，不改变远征路线。应用前依据实际物资和地块复核。不得把预测的库存、税款或住户写进游戏。

### 横版小队的步法与武器

远征六人各有成年人身材、材质和战斗动作。以同一比例和脚底坐标烘焙跑步、待机、出招、反冲与复位，阶位饰件跟随关节。拉弦时箭尾贴手，火光从枪口冒出，剑与锤头在命中时抵达目标。受创后能看清敌人弯腰、退步和倒地。大画面、战术试演、回放与小窗共用动作时钟。换路线、拖动回放和离线结算均不改变原有物资收益。

### 角色体态与战斗可读性

玩家能从头盔、胸甲、腰带、护胫和手中兵器辨认自己的骑士。东码头、主城、俯视战场、第三人称、装备试穿和定格使用同一个成年骨架。装饰的高度和宽度应与人体分开测量。长袍下摆和披风可以摆动，站立时应看得出肩、腰、膝和双脚的关系。

有方向的失血在相应的画面边缘留下短暂红光。完全吸收、架反、无敌帧没有红光。伤害没有方向时只在外圈留下余光。玩家能通过战斗反馈选项关闭它。装备词缀、原有伤害数值、人物出生等级、掉落和可通行范围都独立于这些显示改动。

### 装备灯光与试穿

装备放大后可以切换原光、炉火和月光，在相同角度观察披风、面甲和兵器。允许直接保存带背景的作品和透明底人物或单件。按 C 切换战场试穿时保留取景，右栏列出换装改变的整套效果。普攻秒伤、第三击和生存预估使用同一场的守关者。试穿、留影和关闭面板都不会主动领取、分解或穿戴掉落。

### 秘境的辨识与脚下距离

在俯视和肩后视角中，暮林的旧石板、熔炉的铆板与第三座秘境的裂冰应当一眼可辨。地面的金线、灯圈和攻击预警比石缝更醒目。雨滴落点与水纹相接，低动态和流畅模式可以关掉雨丝。地图上标明可以通行的沉城街巷，沿街窗台、管道和檐角都要退在路外。

### 大屏上的鼠标与视野

从窗口切换到全屏后，物品对比、盔甲细节和技能热键应保持可读。左键点地、右键瞄准、建设选址和开船时的炮口都对准同一处鼠标落点。高分辨率带来的显示变化不影响角色成长、技能半径和镜头取景。

### 雨中战斗和近景人像

暮林的积水随地面变化。鞋底落地、滑步和重兵器打在地面时，动作、声音与水花来自同一处碰撞。后退时可在积水里看见自己最近两步。关掉动态反馈后保留湿衣和积水的静态层次。水的表现不能改变伤害、碰撞距离和掉落。

在东码头露出面孔后，六种面貌要在全身、胸像和旋转观察时保留各自的脸部结构。借助港灯和月光看清眉骨、鼻梁、脸颊和下颌。眼睛随视线和周围光源变化，闭眼时高光被眼睑遮住。

### 霜港的夜渡

击败当地首领、造好座舰并铭刻潮刃后，三地海图各开放一次独立的夜渡选择。九室白昼探索、取得船钟与主线结局都照原来的条件开放。夜渡在同一张随机桥网中加入执铃人。它沿石桥追来，桥上不锁门，进入厅内才能交锋。玩家可以先抢引航灯、救出弩手、挑选接战房间，或在没有灯光的厅内破开铃甲。两灯齐明且执铃人倒下后才能挑战封印厅。

出发时从本地三件器魂部位中择一，封印厅的套装掉落落在这个部位。用灯火破甲或迎着铃波接住金色缺口会打开第三个镶孔。每片水域取回的铃在霜港留下实物。持续的横版远征仍按它自己的时钟结算，装备、器魂矿和城市生产沿用原经济。

### 原装与试穿

在行装里更改一件装备的造型、配色或工艺后，可以在同一个观察角度反复比较原装和试穿。角色、部位图标、试挥和上方数值跟随当前展示的那一套。右侧保留试穿稿，允许接着改。玩家看原装时，保存按钮换成「返回试穿」。副本允许对照，保存仍限回城后主动确认。

### 城西的断链

- 桌面扩展沿用同一座霜港、同一个角色与既有存档。首次击败暮林首领后开放自选的断链追猎。沿岸的曳锚人挥动一条真有长度的链锤，玩家可贴近、侧闪、接锤或借场地让链锤受阻。战斗、装束与城港互相留下看得见的记号。主线仍可独立完成。
- 近身战强调擦过哪一片甲、两脚是否站稳、反力沿哪条手臂传回。重击的腕簧可以换装和试拉。玩家通过不同松手时机取舍，保留原来的无改件开局。
- 西港水轮坊随着横版队伍的真实来货转动。玩家选择给城里换货或给下一场战斗备援，离线收货不能自动消耗实战物资。

### 一座城的粮饷

- 开市后可以在城政厅自愿签发治城令。税收、口粮、先发哪种食物、酿酒和抽调几名闸卫由玩家决定。未签发的城市维持旧制。签发前可推演四季，每天都能对照现行方案与草案的余粮、入库、民心与可用兵力。
- 先用小麦烤面包，再用余麦和陶器酿酒。居民领足当日口粮之后才发军粮。对半切开的最后一份留给下一次开饭。军饷只从当天老城的税里扣，粮饷不足就减少出勤，不自动花费玩家的钱。
- 民心影响迁入、迁出和实际能收到的税。老城的基础工位受保护，闸卫会和额外生产班次竞争人手。主城、南堤、横版远征与城防战共用这一份库存和人口。
- 玩家可以在街上跟着货车看装货、交货、回程，到广场看粮摊，回城政厅查账。三座城闸的兵种与调派顺序允许自定，实战按前一日可用人数出勤。训练场与未签令的旧存档继续使用原有城防。

### 南堤和战备

- 在普通街道上建起带拱门的城门，接到桥头的城门向连续城墙和烽塔供给。西、中、东三片城区支援对应的外闸。断供只取消相关地段的收益，拆门后留下原路面。
- 缀甲坊的一件工单可给在穿的肩甲加装侧鳞，也能交给闸卫抵挡一次炮击。让玩家从配料、交货、装配和战斗记录追踪这件物资，交给守军后不能同时穿在骑士身上。
- 断链修院在通关暮林后开放。绞盘位置决定哪件装备掉落，至少保留一个原有主线掉落渠道。地图和暂停复盘能追溯具体哪一条锤路影响了结算。正常战役和挂机成果是全部入口和铭板的来源。

### 铁门之冬

城防故事从一座普通港口开始。第一章要求在治城令下度过有水、有粮的一日，再由玩家决定封存面包还是鲜鱼。第二章需要有供给的南堤城墙、烽塔和真正领过军饷的闸卫。备好工车木料、铁矿、陶器和小队采回的松珀后，车队永久可用。玩家选择何时出发，没有真实时间截止日。普通建设和外闸守城仍各自独立可玩。

第三章「三车入关」从三道城闸中选定首车抵达方向。每波有一辆过冬物资车随敌潮入场。近身掩护、迎击甲壳兽和适时让车冲刺能提高送达率。守住至少两闸且送达至少两车完成契约。未达成契约时，战报分开说明守城战果和护送结果。通关解锁荣誉旗，玩家可以主动悬挂。主线进度、等级、其他装备与染色不受影响。

玩家从城政厅、手记的营造港城页或外闸布防页打开城防战役。战前可以读插图、旋转查看押运人与车辆，在交付之前确认实际花费。在粮摊重看上夜物资发放不消耗仓库库存。没粮、缺人和失去城防连接时，界面需要说明原因和可去的地点。

F9 的护车记录把每辆车的任务和守城本身的结果分列。三道闸门和骑士所受威胁会争夺玩家的注意力。每阶首胜、首次三车全护各算一次嘉奖。城旗是永久的外观纪念，可以在城门换挂、取下和近看。

### 潮线之围

玩家在自己建好的南堤进行三波防守，在战前、两波之间或战术暂停中调动本城领过饷的弩卫、木工与盾卫。到岸方向、城门、连墙、塔位、道路和工坊都参与选路。烽塔失联就熄灭。弩卫可登高，木工就地修补，盾卫能截住正在冲向桥头的来敌。敌人会绕道找缺口，也会攻破工事。通过时可查看每一波的失守位置，回城改图后再战。

一次守城在一份已建成的地块快照上运行。战时坍塌和倒地只在场内有效。玩家可以暂停、考虑下一步，或中途取消。已签的税粮政策、横版远征和原有居民照常运行，新领饷的闸卫留到下一次出动。首胜与全城无破口的嘉奖仅发一次。

开局从 F6 南堤街区按 F5。可以自行修墙，也能预览粮仓防线，施工前照常核对工料。首班建议允许核对旧城民居和铁匠铺的送餐路线、预览两夜军费、签发征卫令。开市后横版小队每五胜入夜，训练一人用一匹布。两名闸卫领过饷并接通城门、城墙、烽塔，第一关就可以出发。战斗中需要紧急救援时，按 V 选择一份面包或鲜鱼，另付一匹布。每局最多两次。

### 军械坊与手动投射

霜港的玩家能在既有街区选址、修路、给军械坊排班，预付本地原料，生产石弹、火油罐及绳网弹。军械坊在自己的屋顶架机，防守时由玩家选定机位、弹种与落点。投射有最小射程、瞄准时间及弹道，弹着时按敌人真实位置结算。库存及生产进度随存档保留，保留不用军械坊通关的路径。

### 常平仓与街头救济

玩家在南堤的街道旁建常平仓，管理每座仓的面包、腌鱼和麦酒。封存让库存保持原样，周济按今日实际缺口放粮，常平在周济后用富余口粮补仓。手动调入、调出与自动政策都要由玩家决定。发生火情、缺人或道路断开时，货物仍留在原址。迁址带走实存，拆除前必须清仓。街景显示本地货架、分发台和沿路送粮的驴车。南堤、老城和驻军共用同一份收支。

治城令和现有的城建不要求增建常平仓。旧档不开启新政策。玩家能够在签令前查到下一夜和多日的影响，看到家户受惠、库存变化和断供原因。供给按真实街道寻找收件人，居民、酒席和驻军用掉的同一份物资不能再交易或捐助。

### 黑帆劫粮

在同一座南堤，玩家可以派兵守滩，也可以穿上自己锻造的装备，亲手守住一座常平仓。后者从 F6 的街区图进入，保留原有指挥战。战场沿用当前地块、楼房、街道和屋顶配色，敌人从北桥推着破门车，按货车能走的路进城。拐角能挡住弩箭，桥头短街给守方的回旋余地更少。可护卫的目标、路线、门闩耐久、拦车索数、可调用的口粮和报酬均在开战前交代。

玩家用键鼠控制自己的骑士，打断枪刺、闪避或架住弩箭，预先在直道上设索，趁车轴被缠住时拆车。守仓过程不中断远征。额外修门需玩家主动用掉所选仓实际保存的一份口粮，居民已领走的面包不能再用来叫木匠。撤退或失守不会拆楼、偷换仓储政策或倒扣人口。守住仓门并消灭最后一波时发奖，战绩与旧城、三闸、海滩指挥战和主线各自保留。

守仓轮值沿用已发饷的闸卫。弩卫按可射到的车道格数上塔，提前量、箭道和遮挡从实际街景计算。盾卫逐次护门，木工缩小同一份粮食的修补缺口。开战后保留这班人。若入夜仓库失火或缺人，新的抢修暂停。若守住仓门，可以挑一枚已得的胸前战徽穿戴。战后从 F9 查消耗和塔上命中，下一次排班时查看相同仓位和难度的上一份记录。

在建筑开工前可预演冲车的行进、蓄势、撞门和弩塔射界。追溯搬迁之前的仓址，对照第一击抵达时间。规划时允许试射空塔，出战时只允许把本班有薪弩卫派到已连通的烽塔。部署可以恢复自动选择。

### 两岸的冬粮

- 配给与军饷可以独立改令。开市后，南堤默认每户足粮一份。「两岸同粮」让南堤也按食谱和配给领餐。半粮减少消耗，放慢南堤安居进度。双粮在每岸内轮流发放两次。当夜吃不够或缺水的住户免征户税，两岸的供给缺口都会影响民心。
- 在二十夜逐户粮历逐格比较现行与试行方案。门牌通往实际街道，未签命令不会改变今天的库存。仓簿提出的试铺街市方案须改善当晚配送，且无人因此少吃或丢掉已能保障的守备班次。
- 老城粮摊显示仓令下的下一班配餐，上一夜只按实账回放。居民带来的铺盖和钥匙对应实际迁居。谷田与面包窑在有工人且生产入账时才作业。手推车反映预计入库量。
- 码头每档每天前四船给港印，享受正常订单价。超额散货需单独确认，仍计委托进度，不再给港印。封街或停业的交易所不能抬高出价，换日恢复船额。

## Southern Quay construction and civic difficulty

F6 opens a single persistent district. N enters the architect's workshop from a vacant plot or an occupied parcel. Players can combine nine house components, lay continuous streets and pools, furnish six independent planting positions and refit the entrances of workplaces. Four local favourites per category supplement the whole-district plan. Applying a finish preserves economic identity. Dragging a terrace or street is one undoable edit. A visible quote precedes every construction cost.

A qualifying household can expand permanently at 4, 9 and 14 settlement points. Select a parcel and press U to compare the built model, the cost of its next level and its effects at current occupancy. Workers add labour and merchants add tax on supplied nights. Production and service trades choose output or range against a smaller shift. Imported layouts never inherit historical residents or skip a deed. Disconnection can interrupt service without undoing paid work.

New desktop campaigns use 安居. Existing campaigns retain 标准 until the player changes the difficulty at the top of the F6 map. Emergency bread is issued to reachable tables, at most two portions per night, with early reserve protection and slower fire growth. Only the town clock pauses while drafting in 安居. Offline play and fights still use the ordinary clock. Hero progression and rewards are identical between settings.

### Turning, planting and chaining strikes on PC

At a direction reversal the fighter looks first, follows through with the shoulders and lifts the trailing boot. A straight run reads differently from sidestepping with a shield or stopping hard. A cutting stroke can recover into the opposite guard while the player decides whether to continue. There is no extra pause on J and no free hit. Preserve the physical moment of contact and every existing item, damage and counter window. The running party, beasts and sentries use their own motions. This is a presentation change and needs no migration.

## PC combat motion and weight

A planted foot catches the body when a runner stops or cuts back. Aim reads first in the gaze and chest. A heavy strike drives from the ground through the hip, weapon shoulder and hand. The receiver yields at the contact, absorbs the force and regains balance. A shield, an exposed torso and a heavy monster should react differently. Keep movement input, reach, attack speed, damage, rewards, campaign progress and saved characters compatible with 2.3.

## PC · 旗起霜港

新档进港即可选会猎，保留循灯、速战与主线解锁条件。会猎有三个战场，每场打两波守卫和一位首领。选择烈火、霜潮或惊雷战旗，手动决定掷旗落点和收旗时机。主动夺取敌人的旗缨可以创造破绽，错失旗缨仍能完成一场狩猎。首胜后可自愿挑战险猎。难度由地区、阶数和选中的规则决定，装备成长应当能切实提高胜算。

两波间各从三招中选一招带入余下战斗，选招时冻结 3D 交锋，横版继续。十二种猎技分别联系连击、法术、疾步、架挡、掷旗与收旗。胜利时把猎印和所学猎技带回同一座港城。获胜、战败、重试、回港和中途离开都给出明确去处，不让额外战利品因翻页或重复结算而增发。

横版远征维持原有物资和计时。玩家可签发常驻随队令，安排下一次行动，也可随时撤销后续的指令。小队与首领交锋时看得见订单对应的动作。玩家通过带令远征或亲自操作信隼获得帆布，猎印来自会猎。两种材料用于升级猎旗台。一级立旗免费，裁剪旗面、换颜色、改构造、陈列战果。升级开放换一批猎技和从猎谱带一招出港的选择。初次游玩不要求等待挂机回报。

三地会猎获胜后可进入沉帆海岬，从猎谱已收录的猎技里搭配两招挑战吞帆鳐。三级猎旗台可再带一招。先看巨鳐的方向与姿态，再用立旗、收旗、走位或架挡争取破甲。失败可以原样重试或重新配装，无入场费。获胜解锁战旗的可选风纹。

玩家能在广场读三封风旗来信，按自己选择的顺序完成战斗、飞递和建造目标，领取一次性奖励。横版队伍和玩家操控的信隼都能送回帆布。飞递有三条航线和逆风规则，支持从失误处重练。完成首次送达并立旗可召信隼移动已落地的旗，原倒计时持续。

猎市允许保留一批货，比较试穿与当前装备的属性。二级猎旗台开放移铸，可选择十二个部位和送往背包或私库。三旗远猎在三地会猎各胜一次后开放。先决定三站次序与互不重复的三面旗，最后带沿途学到的猎技去海岬。每过一站独立保存。可在站间经营城池、换装和退出游戏。中途撤回或落败时可以重试，放弃整条航线需要二次确认。

引航灯提供一个自选的战斗目标。玩家可以直接掷旗、走过拾火或让信隼移旗。完成四站得一张订制券。点亮六盏提升到传说品质，九盏解锁额外绣边。三阶远猎首胜各得一种绣边。织旗坊可以画 25 × 25 的图案，试挂港城和三面战旗，并用织纹码把针稿带去另一个存档。纹样只改变外观。

在战报中回看脚步和关键动作，重打同场与自己的影子比时间。追影能得到单场战利品，远猎只有从航图出发才记站点。所有活动共用本机存档。既有主线、七种兵器、原装备、城市和横版挂机同时保留。

## PC · 旷野与南湾

从同一座霜港的城门出发，徒步、骑行或划船游历六地。一次旅程可随时改道，按地图探索、跟脚印追猎、在遗迹门口进入主线，或回城整理装备和施工。战斗中保留普通打法，额外的踏印追斩要求看清起手、闪过重击再回身出手。选择追击的玩家可以在战后比较两套不同的装备词缀。横版队伍与城市照常推进。

城内的施工也会改变南湾所见。小船靠近渔市即可见到自己老城和南堤的天际线。玩家可从 16 处钓点带回七种鱼，每种只在鱼篓里保留当前最大的一尾。交货后仍能查看历史纪录、拓印并收藏上墙。仓满、未开市、已有行粮时留住无法交付的渔获。加工成浓汤沿用城内配方和远征消耗。钓鱼和城务都是可选活动，航行不需要口粮。

地标档案使用从对应实景取景的图版，追踪圈内未知目标仍只显示地貌。玩家也能在当地用同一镜位拍下自己的旅途，保留当时的采集、天气、光影和建造状态。

## PC · 疾步后的第一次出手

战斗中，允许玩家在疾步收步前约八分之一秒点一下普攻。最后一小段路仍要走完，发招以前必须满足原有武器冷却和出手条件。过早点按、疾步前已取消的招、停战、换装和打开菜单都不能在事后替玩家出招。远程保留点按时的落点，近战沿用当前目标和追近距离。三格连招提示在收步前先点亮白边，只有实际出招后才填金格。

## PC · 开放旷野与单城生活

沿一座城的北门出发，地标与水路共享一张旷野。旅行过程没有口粮倒计时。玩家可步行、骑行、扎营、放隼或放舟，停在安全处后回城，再回到旅途中的落脚点。六站行程允许混排已见地点和未解线索。预览里程和绕行代价，途经或停留逐站决定。抵达寻迹区、遇敌或玩家接管时暂停。行程不代为交谈、开箱或开战。原有近身拾取规则继续生效。行程随本次出城结束，横版远征仍有独立路书和收益。

旷野的誓约、道路和守护兽给玩家留下可用的东西。第一场胜利、后续风暴试炼、引雷和踏印追斩分别有明确条件。角色可回看真实交手时的预警、落点、疾步与反击，在封存的猎获里试穿并挑一件。学来的针稿能用在战旗和盾上。旅途见闻、鱼拓和修好的挂钟都能带回南堤的住宅。

建设从街区延伸到每家门内。玩家能改门牌、外墙和家具，保留整片街区图纸，借旧街接通离桥较远的建筑，或整段铺石。检查用料、服务和住户安居后再施工。走进建好的房间能看陈设、听主人讲近况和查看房契，回到桌面继续修改。

## PC · 出征前自动配装

给新人一个无需刷装备也能观察七种兵型差异的地方。给已积累实物的玩家一条从筛选、比较、复看动作到确认穿戴的短路径。四种固定打法分别衡量连段、蓄力再追击、短按三个法术再追击、站定承伤。伤害和防护分列。表上公开靶子、异兽、试打次数和每场时长。保留原装作对照，能在时间线上看见先出手、追上、打空和追加命中的区别。

玩家能固定任意部位并选择是否使用私库。默认尊重锁定。小库存可全试，组合过多时先按流派、套装和防护筛选，报告初筛数量与实测套数。实测最多十二套，结果只代表当前候选和所选目标。核对页明确显示实物去向、失去和新增的套效，以及进入副本的属性估算。确认后支持当页撤销。整套换装不生成物品、不分解旧物、不覆盖已存配装，沿用原有穿戴和私库规则。

## PC · 出发、托管与接手

希望看角色如何战斗的人可以先在城里试战。用当前的装备和可用技能，对比四种战术在同一主线关卡的胜场、双灯、时间、最低生命与药耗。试战不消耗口粮和血瓶，也不产出物品。速通、保命、节药各有选择理由，玩家可以改选、自行进图或立即托管。

正式出战使用现有角色、物品和敌人。两种视角都能观察动作、暂停和定格。开启观战可收起部分界面并让首领镜头靠近。移动、点击战场、手动出招或按接手键都能恢复控制。2D 小队继续真实送货。只有小队可在关闭游戏后按既有规则结算。

一次选择一、三或五场，同图同阶。可在出现指定品质与部位的战利品后提前停止。每次续战前留出查看和取消的时间。玩家可单独同意出发前寄存旧物，或在连战期间仅寄存本轮新物。空间、保护或存档条件不满足就停下来说明原因。战报显示各段托管用时与接手次数。

默认切换窗口就暂停，倒计时停在剩余秒数。玩家也能为本场或整轮托管选择「切窗继续」。只有窗口可见、游戏仍运行时才继续。接管或开始另一轮后恢复默认。隐藏页面的时间只供横版离线结算。

玩家可从胜利页选中刚获得的一件实物，回城围绕这件实物找搭配。在背包、私库和身上另选任意部位的实物作限制。装备名称和属性相同也要认准选中的那一件。试打、比较旧装和取消不穿戴物品，确认换装仍可撤销。

## PC · 单城的备料与施工

南堤规划桌根据整张草图提出具体改动，显示接通道路、水、餐食与未来七夜的变化，给出成本与实际受益住户。由玩家决定加哪一条，每条建议只占一步撤销。缺料时可比较横版远征所需趟数和送达时间，对照原路线后才改派。选择「暂存回港」可以先去打秘境，等小队把材料带回来再继续原图。暂存的图纸仅在本次运行、当前角色有效。拆掉重建或地块变更应解释冲突，不自动覆盖。现有街道、升级条件、居民和建筑成本保持有效。
