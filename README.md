# 烬誓 · 霜港 | Ember Oath

霜港是一座可扩建的单人港城。骑士手动挑战三座 3D 秘境，远征队同时在横版关卡收集物资。浏览器和 Electron 的默认入口都是 `index.html`。本作使用 Three.js 与 Canvas 2D，图形资源随包提供。

## 开始

1. 用支持 WebGL 2 的浏览器打开静态网站。开发时可以在仓库根目录运行 `python3 -m http.server 3000 --bind 127.0.0.1`。
2. 点击铁匠铺强化长剑，点击左侧任务领取技能点。进入秘境之门，击败两波守卫和首领。高阶秘境掉落更强装备和魂核。
3. 选择「横版远征」切换木材、铁矿或符文路线。点击「打开画中画」同时观看两场战斗。小队每五战额外收获一枚符文，最多结算八小时离线收益。
4. 打开城建，选择空地设计房屋。升级议事厅解锁地块，民居增加人手，工坊提升每轮收益。建造营地提高远征效率和英雄伤害。
5. 存档保存在当前浏览器的本地存储 `simlife.frost.v1`，切换站点、设备或浏览器不会同步。自动保存角色和城镇，关闭副本后从第一波重新挑战。请避免同时打开多个游戏标签页。

| 操作 | 键位 |
|---|---|
| 移动和追击 | 点击地面或敌人，WASD、方向键或触屏拖动 |
| 焰刃、霜旋、天陨、雷链 | 按住 J、Q、E、R，鼠标右键可指定陨石落点 |
| 疾步、喝药 | 空格、F |
| 背包、战技、锻造、城建 | I、K、U、B |
| 横版远征、秘境、回城、暂停 | P、M、T、Esc |
| 城建观景、切换机位 | 城建中按 V，按左右方向键查看全景、长街、船坞和环岛远景 |
| 放大取景、复位 | 观景中点击或滚轮放大，拖动平移，按 0 复位 |
| 切换光照、导出图片 | 观景中按 L 切换暮色、晴昼、月夜，点「保存风景」下载 PNG |

## 看清装备、建筑和战斗

- 打开背包，拖动骑士或用左右方向键旋转。点选战利品可试穿，确认穿戴后才换装。盔甲、剑刃、战靴和盾面宝石会随装备变化。
- 骑士和建筑模型右上角可展开大图。用滚轮或加减按钮放大至 250%，水平拖动旋转，竖直拖动查看细部。点击百分比还原，按 Esc 返回面板。
- 在秘境之门选择难度时可以查看三位首领的武器、技能提示和魂核奖励。切到横版远征，点击画面右下角放大，按 Esc 或再次点击收起。打开面板时手动战斗暂停，画中画可同时观看两场战斗。
- 选择地块可预览不同屋顶、立面、侧墙外饰和朝向。花窗、雨棚和旗灯都可在建成后免费改造。拖动模型只改变观察角度，点击左转、右转才改变实际建筑朝向。升级建筑会改变层高或外观。
- 观景使用当前存档中的建筑。可放大到 300%，点击缩放百分比复位。导出会按当前取景比例重新渲染，最长边不超过 3840 像素，总像素不超过 829 万。离开观景会恢复暮色和原来的游戏视野。
- 首领生命条上的小刻度标记狂暴阈值。避开地上的红圈，内环追上外环时冲击生效。敌人脚边的冰晶表示冻结。
- 暂停菜单提供流畅、自动和精细三档画质。软件渲染设备首次切换场景、观景光照或导出图片时可能需要数秒。画质偏好与游戏存档分开保存。

## 构建与验证

使用 Node.js 22 和 `npm ci` 安装开发工具。桌面版通过 `npm run start:desktop` 启动。运行 `npm run build:web` 可得到三个独立输出。

- `dist/FrostHarbor.html` 内嵌全部资源，可供单文件试玩。受管理的浏览器可能禁用本地页面。
- `dist/FrostHarbor-Showcase.html` 单独体验已经扩建的港城。开场为精细画质环岛远景，点右上角「回到广场」即可操控 9 级骑士。体验版独立保存进度与画质。暂停时可选择「还原体验」恢复 18 栋建筑的初始状态。
- `dist/frost/` 可上传至静态主机，部署时保留目录结构，将 `index.html` 设为默认页。无需后端或密钥。上线请使用 HTTPS 并保持站点来源稳定。

`npm run capture:frost` 使用独立 Chromium 环境实拍单文件版，输出到 `artifacts/fidelity/`。首批截图来自新存档，其余使用测试脚本按游戏规则打通六次副本后扩建的城市。只拍部分场景可用 `npm run capture:frost -- new city menus`，三场首领战分别为 `grove`、`foundry`、`court`。战斗和拍摄均实时进行，耗时受设备性能影响。

`npm run test:frost` 使用系统 Chromium 完成建造、并行远征、3D 战斗、换装、读档和移动布局检查。`npm run test:frost:portable` 会重新构建并检查单文件版、图片下载和资源自包含。`npm run test:frost:showcase` 会在同一站点测试体验版和常规版的画质、还原与存档隔离。可以用 `SIMLIFE_CHROME_PATH` 指定浏览器。完整 Linux 检查使用带显示服务的 `npm run sop:release`。原版和新版各有测试。旧版保留在 `classic.html` 或 `npm run start:desktop -- --classic`，存档独立。

---

以下为旧版 Hearthbyte 的玩法与工程记录，其中旧版网页入口已迁移至 `classic.html`。

# 🏡 SimLife: Hearthbyte Edition

A cozy offline-first life simulation for browsers and Electron. Build an isometric home, guide an autonomous character, grow through eight careers, form relationships, follow the eight-chapter New Roots campaign, and preserve each world in migration-safe local saves.

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat&logo=html5&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat&logo=javascript&logoColor=black)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat&logo=css3&logoColor=white)

## ✨ Features

- **🤖 Autonomous AI** — Your Sim thinks for themselves, evaluating needs and picking the best action when idle
- **🎯 Radial Pie Menus** — Click furniture for Sims-style contextual interaction menus
- **📋 Action Queue** — Shift+Click to queue up multiple actions; your Sim executes them in order
- **😊 Moodlet System** — Stackable mood buffs from activities ("Well Rested", "Home Cooked", "Pumped Up")
- **🏗️ Build Mode** — Place rooms and furniture on an isometric 2.5D lot
- **💼 8 Career Tracks** — Dedicated workplaces, activities, requirements, and five promotion tiers per path
- **📚 9 Trainable Skills** — Cooking, Fitness, Charisma, Tech, Creativity, Logic, Gardening, Handiness, and Language
- **💬 Social System** — 6 NPCs with relationship levels, interactions, romance, and marriage
- **🎲 Random Events** — Pipe leaks, party invitations, freelance gigs, stray cats, and more
- **🌟 Prestige / Legacy** — Reset for Legacy Points, buy permanent upgrades, start a new generation
- **🌅 Day/Night Cycle** — Dynamic sky, sunset colors, and nighttime overlays
- **Character Customization** - Edit avatar form, body parts, clothing, accessories, and color sets during creation or any time in-game.
- **💾 Auto-Save** — Progress saved to localStorage every 30 seconds and when the active page is hidden or left
- **📖 New Roots Campaign** — Eight guided chapters with persistent progress and one-time rewards
- **🛡️ Foundation v2** — Deterministic tests, versioned save migrations, resilient local asset loading, and WebGL/Canvas fallback

## 🎮 Controls

| Key | Action |
|-----|--------|
| **Click furniture** | Open radial pie menu |
| **Shift+Click** | Queue an action |
| **Q** | Toggle autonomy ON/OFF |
| **1 / 2 / 3** | Set game speed (1×, 3×, 10×) |
| **Space** | Pause / Resume |
| **WASD / Arrows** | Pan camera |
| **Escape** | Close the current surface or open the pause menu |

## 🚀 Play

No build step required — just open `classic.html` in any modern browser.

```bash
# Clone and play
git clone https://github.com/silverlion2/simlife.git
cd simlife
# Open classic.html in your browser
start classic.html   # Windows
open classic.html    # macOS
```

Or host it on any static file server (GitHub Pages, Netlify, Vercel, etc.)

## 📁 Project Structure

```
simlife/
├── classic.html          # Browser/runtime composition root
├── main.js             # Electron main process
├── preload.js          # Electron preload boundary
├── js/                 # Game modules exposed through window.Game
├── css/                # Shared shell, HUD, panel, and responsive styles
├── assets/             # Runtime sprites and reproducible source art
├── vendor/             # Pinned offline browser dependencies
├── scripts/            # Verification and asset-generation automation
├── tests/              # Pure, real-browser, and Electron verification entry points
├── tools/web-sop/      # Pinned local workspace-governance CLI
├── artifacts/          # Ignored local screenshots and generated evidence
├── docs/               # Product, architecture, design, test, and release decisions
└── .github/workflows/  # Continuous integration
```

The browser and Electron entry points intentionally remain at the repository root. See [`docs/workspace-layout.md`](docs/workspace-layout.md) for ownership rules and [`docs/improvement-proposals.md`](docs/improvement-proposals.md) for the reviewed migration map.

Windows release candidates are checked in three distinct layers: static/ASAR contents, the unpacked packaged runtime, and the real installed NSIS lifecycle. `npm run verify:installer-lifecycle -- <candidate-dir> --dry-run` prints the install/launch/uninstall plan without changing the host. The mutating lifecycle is restricted to the repository's GitHub Actions Windows runner and writes uploadable JSON plus an installed-runtime screenshot under the candidate directory.

## 📜 License

MIT

<!-- discoverability:start -->
## Discoverability

- **Project:** SimLife
- **Summary:** A cozy offline-first browser and Electron life simulation with isometric home building, autonomous characters, careers, relationships, a story campaign, and migration-safe local saves.
- **Primary keywords:** browser-game, electron-game, life-simulation, simulation-game, autonomous-characters, moodlets, build-mode, phaser, javascript, offline-first
- **Use cases:** Offline life-simulation play, autonomous character experiments, isometric home building, career and relationship progression
<!-- discoverability:end -->

## Hearthbyte Edition v2.0

The v2.0 release turns SimLife into a complete retro-cozy campaign while preserving the original sandbox depth.

- Eight-chapter **New Roots** story campaign with persistent XP, levels, one-time rewards, and clear next actions.
- Proper pause menu with save, resume, controls, audio, CRT, reduced-motion, and high-contrast settings.
- Responsive, world-first HUD and camera framing for desktop and mobile-sized windows.
- Fully local Phaser and pathfinding runtime for offline Electron play.
- Existing save slots migrate forward automatically.

Additional controls:

| Key | Action |
|-----|--------|
| **B** | Open Build |
| **J** | Open campaign journal |
| **F3** | Toggle developer bounds |
| **Escape** | Close the current surface or open pause |
