# 从鞋跟到刀尖

[回到霜港](../README.md)　·　[操作指南](desktop-guide.md)　·　[六境旷野](wild-shores.md)　·　[上一版的武器与异兽](motion-weight-pc.md)

在暮林遗迹按 **F2**，点最近的一名守卫。第一次交锋时，看他手里的刀能不能从骑士的头盔旁边露出来。按 **F3** 定格，用 **← →** 慢慢看落脚和出手。

[![三片战场第一次交锋，左为原镜头，右为新镜头](screenshots/detail-strike.webp)](screenshots/detail-strike.webp)

## 从第一场胜利到第一把新剑

[![左下角小队继续作战，中央是暮林守门人的近身镜头](screenshots/orders-inline.webp)](https://raw.githubusercontent.com/silverlion2/simlife/frost-harbor-pc/docs/screenshots/orders.mp4)

[播放 50 秒完整片段](https://raw.githubusercontent.com/silverlion2/simlife/frost-harbor-pc/docs/screenshots/orders.mp4)　·　[手记里的入口](desktop-guide.md#手记里的托管和配装)　·　[同阶连战](desktop-guide.md#同阶连战与目标装备)

| 时间 | 画面 |
| --- | --- |
| 00:00 | 暮林一阶，按 C 试战。四套战术各试五场。均衡的通关中位数 21.85 秒，元素保留的生命更多。 |
| 00:05.6 | 选三场，找到稀有及以上的武器就停。 |
| 00:07.9 | 开始自动战斗，打开横版小窗。先追金萤点灯，再打两波守卫。 |
| 00:20.4 | 首领逼近，观战视角从俯视转到骑士身后。 |
| 00:33.4 | 第一次打赢就拿到稀有长剑，连战停止。战报记录 22.77 秒，包含三次架挡、一次疾步，未饮药。 |
| 00:35.8 | 按 Y 回城试配，再按 X 确认用的就是这把新剑。 |
| 00:40 | 左台原装，右台只换新剑。相同目标、九场四秒连段的平均伤害是 281.8 和 384.7。两台各回放首场，最后一击落地时的单场伤害是 298 和 393。 |

这次运行从一级角色开始，未预放战利品。录制期间横版小队完成五趟。战报按游戏模拟时钟计时。片中还会经过入场、击停与结束动作，所以实拍战斗段比战报略长。试战不会决定下场的掉落或战果。下一把长剑的属性和打出来的伤害都可能不同。

片头用同档条件单独取了四个菜单画面，留出读字时间。战斗到结算之间按每秒 30 步录制整个窗口，包含真实战斗界面和原有游戏效果声。配乐音量为零。结算后双台回放使用界面上显示的速度。录制在这一版最后的接触位置和手记调整之前，近景修正见下方对照。

有源码与依赖时，用 `node scripts/capture-frost-orders.js --source --stills` 自动生成一套试战、战斗、结算和试穿截图。用 `npm run capture:frost:orders` 连续完成构建、出战、逐帧录制、混音、编码和解码检查。完整录制需要能运行 libx264 的 FFmpeg 和 ffprobe，软件渲染需要较久。生成物保存在 `artifacts/frost/orders-film/` 的独立目录。

### 同一个目标，换一把双刃

[![骑士在棘冠守门人面前施放霜旋，左下角能看见同时出发的横版小队](screenshots/orders-twin-boss.jpg)](screenshots/orders-twin-boss.jpg)

上面那段视频里掉的是稀有长剑。用同一版游戏再打一次暮林一阶，仍然约定最多三场，找到稀有或更好的武器就停。这次第一场就掉了传说武器「棘林守誓 · 双刃」。战报用时 22.61 秒，架挡 7 次、闪避 1 次，没有饮药。横版小队同时跑了 4 趟。

[![第一场结算，右上角提示已获得传说武器，连战结束](screenshots/orders-twin-drop.png)](screenshots/orders-twin-drop.png)

结算时选中双刃，按 **Y** 找搭配，按 **X** 核对指定的实物，按 **Esc** 返回[配装列表](screenshots/orders-twin-list.png)。这次排名第一的搭配要换四件。想看这把武器单独带来的变化，找到「换 1 件」那一行，点「右台」，再按 **B** 返回双台。下面是两套行装打同一个固定靶的结果，每场四秒。

| 武器 | 九场平均伤害 | 首场总伤害 | 首场最高一击 | 首场命中数 |
| --- | ---: | ---: | ---: | ---: |
| 旅者长剑 | 281.8 | 298 | 67 | 8 |
| 棘林守誓 · 双刃 | 540.7 | 604 | 83 | 14 |

[![长剑击碎青铜肩甲，右台双刃收势。时间条上的青色和金色标记记录两台的命中](screenshots/orders-twin-test.jpg)](screenshots/orders-twin-test.jpg)

看图里的 **1.225 秒**。左台长剑在 1.200 秒打碎对手的左肩甲，青铜甲片还在空中。右台最近一击在 1.075 秒命中躯干，两把刀已经收回身侧。按 **↑ ↓** 跳到前后落点，按 **← →** 逐帧看动作。

这次双刃的平均伤害高了 91.9%。换一套装备、词条或测试目标，结果也会变。试完直接退出，原来的装备和物资保持不变。

## 看清迎面这一刀

对手冲向身侧时，跟随镜头会横移给他留位。回身时，镜头会稍晚一些再转。按住鼠标中键仍能自己看周围。想观察两人的脚步，把滚轮往回收一格。推到最近时，底部技能栏仍可能挡到脚边。

[![同一帧的首领、骑士和托管按钮，左为改动前，右为改动后](screenshots/detail-hud.webp)](screenshots/detail-hud.webp)

两边用相同的属性、操作和时间点。上图带实际战斗界面。表中的遮挡率按投影里的采样点计算。

| 看哪里 | 调整前 | 调整后 |
| --- | ---: | ---: |
| 第一次命中时，守卫手中兵刃被角色遮挡的比例 | 96.15% | 17.61% |
| 接敌前后的 366 对画面中，对手的头、胸与兵刃合计被挡住的比例 | 18.63% | 1.59% |
| 960×540，首领进场时头胸都避开界面预留区域的帧数 | 123 / 960 | 942 / 960 |

首击测试包括三地、两档缩放，按每秒 40 步驱动角色，在第 15 帧点击同一位置。第三行另取进场片段，按首领的投影位置计算。战场与街头的实拍使用 Chromium 的软件渲染，读数不代表独立显卡运行帧率。

## 跑、停、换手

| 长兵突刺 | 侧步挥砍 |
| --- | --- |
| [![长兵蓄势、移重心、出手与收脚](screenshots/detail-thrust.webp)](screenshots/detail-thrust.webp) | [![长剑手换步，后脚在落地后撑住](screenshots/detail-step.webp)](screenshots/detail-step.webp) |

两张都是上排早期动作、下排新动作。可以盯着鞋跟看。脚掌着力的时候，身体从脚上方移过去。提脚后才换支点。七类武器在 24、60、120 Hz 下跑了 84 组动作，共 12,124 帧。对照中的 205 次打击保留了原先的战斗结果。

[![重锤蓄力中途回避，观察腕肘和锤柄](screenshots/detail-guard.webp)](screenshots/detail-guard.webp)

蓄力中按回避，锤柄会沿前臂回收。上排是原动作，下排是现在的收势。想试回避后马上还击，在疾步快走完时点一次 **J**，看连段槽的白边变金。

### 接地和衣料

- **[贴地看靴底](screenshots/detail-floor.webp)**　左右两列各沿同一路线踏过地上的[金属与石面](screenshots/detail-arena.webp)。用鞋靴顶点向场地三角面投射，三地、六个方向共 540 帧。原来有 60 帧穿过嵌件，最深 15 毫米。重测时没有穿入，最小间隙约 3.3 毫米。
- **[出城遇上风雪](screenshots/detail-snow.webp)**　走到屋檐下看雪被挡住，再到空地上转身。风吹的是世界中的同一个方向。下图固定机位，比较步行、骑乘与登艇时的衣摆。

[![三种出行方式的披风，上排为对照，下排有旷野风力](screenshots/detail-wind.webp)](screenshots/detail-wind.webp)

### 长弓怎么避开衣摆

| 立定和跑动 | 从背后看披风 |
| --- | --- |
| [![左为旧持弓，右为新持弓](screenshots/detail-bow.webp)](screenshots/detail-bow.webp) | [![两边使用新持弓，右边的披风会绕开弓臂和弦](screenshots/detail-cloak.webp)](screenshots/detail-cloak.webp) |

站定时把弓往外让出一段，转身时弓梢沿身体外侧移动。抬弓后，手指、箭尾和拉动的弓弦一起走。披风在握把下方会遇到弓臂和移动中的弓弦。右图单独切换了衣料碰撞，弓和两只手的位置相同。

换三套衣甲，各做一遍冲刺、转身、射击、蓄力和受击。以下为 24 Hz 下 558 个取样帧中出现三角面相交的帧数。轻微擦碰也会计入。

| 接触部位 | 调整前 | 调整后 |
| --- | ---: | ---: |
| 弓梢与靴子 | 373 | 0 |
| 弓臂与整条腿 | 424 | 64 |
| 弓弦与护肩或持弓上臂 | 405 | 36 |
| 弓弦与头部 | 32 | 6 |
| 长弓与披风 | 31 | 1 |

仍有一次急转时握把附近擦过披风。剩下的六次头部接触都出现在普通攻击第一帧。完全抬弓后的 51 个取样帧里，手指与弦的接触点重合。斜侧看过去，弓臂偶尔仍会挡住一只眼睛。

## 剑和火花落在一起

| 回斩停顿处 · 原动作 | 同一时刻 · 提早翻腕 |
| --- | --- |
| [![旧动作，刀尖还在向上，火花已在膝侧](screenshots/detail-cut-baseline.webp)](screenshots/detail-cut-baseline.webp) | [![提早翻腕，剑锋触到护甲上的红痕](screenshots/detail-cut-release.webp)](screenshots/detail-cut-release.webp) |

暮林这一次回斩，长剑在接触前已经开始翻腕。跟随镜头拉近到 1.55 倍，看[连续三帧](screenshots/detail-cut-main.webp)，左边原来停顿时刀身越过落点，右边停顿时手腕先稳住。上表换到斜侧近距离观察，避开背后披风的遮挡。

40 Hz 下，这一剑和火花之间的距离从 33.79 厘米缩到 1.32 厘米，停顿前最后一步的转角从 53.1° 降到 10.8°。八档步进下这次挥击的间距在 1.32 到 2.75 厘米之间。

### 火花从护臂上溅出来

| 从来剑方向估算 · 隔着 14.91 厘米 | 按破甲时的剑锋定位 · 相距 2.59 厘米 |
| --- | --- |
| [![剑刃已经落下，火花出现在护片靠近腰带的一侧](screenshots/detail-arm-old.webp)](screenshots/detail-arm-old.webp) | [![主角挑开护臂，火花从剑尖前方迸出](screenshots/detail-arm-new.webp)](screenshots/detail-arm-new.webp) |

看握斧手腕的上方。两张图都是暮林第 234 帧，单独放低了机位。守卫的前臂转得很快。护片刚破时，剑尖前方的那块金属比原来估算的落点更近。现在只在原来这块护片上寻找同材质的近点，再从那里溅出火花。仍然造成 24 点伤害，停顿 61 毫秒。

这次定位在 22 档步进下有 18 档更近，4 档相同，27 Hz 下仍相距 10.45 厘米。另以 1536 × 864 的精细画质、固定 40 Hz 在三地各跑一场托管和一场按键战斗。比较这次修正前后 4,904 帧的 1,132 条战斗事件，判定、资源和存档一致。152 条直接接触记录里有一条改变了火花落点。98 次非致命主动挥击里，剑刃与火花的最大剩余间距约 8.55 厘米，出现在左肩甲上。

### 首领的武器落地

[![双斧起手的连续三帧，上排原动作，下排改变持械交接后](screenshots/detail-axes-cast.webp)](screenshots/detail-axes-cast.webp)

沿着斧柄看手腕。[三地施法](screenshots/detail-cast-pairs.webp)或[蓄力被打断](screenshots/detail-spear-stop.webp)时，双手会从之前的位置带动武器。耗尽生命后，沿着[最后一击的方向倒下](screenshots/detail-release-pairs.webp)，柄尾碰地再停住。

[![低机位观察三地首领武器贴地，左为原动作，右为新动作](screenshots/detail-landing-pairs.webp)](screenshots/detail-landing-pairs.webp)

林地、熔炉和冰城的六场对照里，施法时相邻两帧的最大武器转角从 108.2° 降至 9.6°，倒下初段从 152.2° 降至 20.8°。最后落地为了把柄尾留在地面上方，单帧最大转角从 13.0° 增至 18.5°。另跑 45 个一阶、二阶的动作场景，武器最低点从地面下 48.1 厘米抬到地面上 1.6 厘米。定格时重复绘制 861 次，来回拖动 90 次，回到现场的姿势相同。

### 腰带上的十一枚链环

| 原来的暮林守门人 | 现在的暮林守门人 |
| --- | --- |
| [![皮包盖住了靠右的链环](screenshots/detail-belt-old.webp)](screenshots/detail-belt-old.webp) | [![两端扣在皮包铆钉，中间十一枚环相互咬合](screenshots/detail-belt-new.webp)](screenshots/detail-belt-new.webp) |

沿着两枚铆钉看，链环交替向内、向外转，最低处垂在两片裙甲前方。链条跟着腰带走，裙甲随腿抬起。[熔炉近景](screenshots/detail-belt-forge.webp)　·　[王庭近景](screenshots/detail-belt-court.webp)

两张图用同一机位。三名首领的护领都保留了，衣边、铆钉和毛皮内层减少了重复的面，含腰链共从 96,674 个三角面降至 94,766 个。用施法、挥击和破甲时的 18 个姿势，向三名首领发出共 216 条射线。精细、自动和快速画质下，214 条打在相同的面和距离，另两条都落空。

## 面具与眼神

| 近战守卫 | 蓄力中的法师 |
| --- | --- |
| [![三地守卫面具、护腕和刃面](screenshots/detail-steel.webp)](screenshots/detail-steel.webp) | [![三处施法姿势，杖头向外转给面部让位](screenshots/detail-staff.webp)](screenshots/detail-staff.webp) |

上排为调整前，下排为调整后。金属的亮边会随刃面转动。法师蓄力时把手腕向外翻，放法术时仍回到原来的释放点。1,200 个视角帧里，杖身同时遮住双眼的次数从 84 降到 51。远景下眼睛很小，有时只能读到头盔朝向。

| [骑士受击 · 四分之一速](https://raw.githubusercontent.com/silverlion2/simlife/frost-harbor-pc/docs/screenshots/detail-face.mp4) | [炉边交谈 · 原速和半速](https://raw.githubusercontent.com/silverlion2/simlife/frost-harbor-pc/docs/screenshots/detail-hearth.mp4) |
| --- | --- |
| [![受击时的眼睑、面颊和下颌](screenshots/detail-face.webp)](https://raw.githubusercontent.com/silverlion2/simlife/frost-harbor-pc/docs/screenshots/detail-face.mp4) | [![住户说话时的招手与眼神](screenshots/detail-hearth.webp)](https://raw.githubusercontent.com/silverlion2/simlife/frost-harbor-pc/docs/screenshots/detail-hearth.mp4) |

左片用同一个受击输入驱动游戏的头部模型，特写机位循环播放。右片取南堤民居里的一句对白。住户会按文字的停顿换气、转头、眨眼和招手，没有配音。六位住户各取五个视角，原来有四组画面手指掠过眼睛。调整后这 30 组里都能看见眼神。

## 城里和横版路上

| [小贩掉头 · 7.7 秒](https://raw.githubusercontent.com/silverlion2/simlife/frost-harbor-pc/docs/screenshots/detail-walk.mp4) | [横版交锋 · 6.7 秒](https://raw.githubusercontent.com/silverlion2/simlife/frost-harbor-pc/docs/screenshots/detail-party.mp4) |
| --- | --- |
| [![推车在街角换步](screenshots/detail-walk.webp)](https://raw.githubusercontent.com/silverlion2/simlife/frost-harbor-pc/docs/screenshots/detail-walk.mp4) | [![松影哨道，迎面交锋再归阵](screenshots/detail-party.webp)](https://raw.githubusercontent.com/silverlion2/simlife/frost-harbor-pc/docs/screenshots/detail-party.mp4) |

左片看推车的人绕过车把时怎样交替踩地。60 Hz 的南堤运货掉头样本里，平底鞋连续触地时的平均滑动速度从每秒 2.033 米降至 0.129 米。只计鞋底中点接近地面的相邻帧。脚尖蹬地、抬脚和落跟单独处理。

右片在同一时钟下对比两次横版交锋。大图放大了小队，下面保留整队归位的画面。实战按数字 1 左边的反引号键打开小窗，按 **P** 进横版远征。两处沿用同一条小队进度。

## 连续换装和进场

骑士抬手时，护腕上几块不同材质的金属可以一起跟随同一只手。现在连续的刚性部件共用一次关节计算。弓弦、面部和受击凹痕等会变形的位置仍单独处理。雪花只更新位置，把颜色更新留给火星。

| 抽样 | 结果 |
| --- | --- |
| 28 个角色、364 帧的姿势运算 | 93,544 段刚性部件用 26,038 次计算完成，逐项核对 374,352,732 个浮点数，结果一致 |
| 三个战场的首波与首领各两轮 | 共 12 帧、2,764,800 像素，颜色逐字节相同，主画面绘制批次从 858 减至 840 |
| 反复进场、从背包换武器、交替胜负 | 24 轮里跟踪的 1,207 份场景几何资源都释放了恰好一次，未观察到上一场角色累积 |

另在 Chromium 主线程上交替测量两版。角色几何计算的 102 组样本里，89 组用时缩短，配对中位数减少 4.84%。天气更新的 51 组样本中，50 组用时缩短，中位数减少 17.57%。像素对照关闭阴影和后期效果，使用 640×360 的主画面。这些数字只说明各自步骤的变化，整场帧率仍受机器、画质和视野影响。

## 在源码目录复测

可逐条运行下列测试，检查当前模型、时序、接地和镜头范围。历史列来自改动前保留的对照采样。比较特写使用受控机位和动作输入，面板与战场截图来自游戏本身。

```sh
node tests/frost/shoulder-rigs.js --source
node tests/frost/outfit-rigs.js --source
node tests/frost/sword-turn-rigs.js --source
node tests/frost/lord-motion-rigs.js --source
node tests/frost/diadem-rigs.js --source
node tests/frost/courtyard-rigs.js --source
node tests/frost/combat-step-rigs.js --source
node tests/frost/cancel-rigs.js --source
node tests/frost/breeze-rigs.js --source
node tests/frost/foe-tailor-rigs.js --source
node tests/frost/face-anatomy-rigs.js --source
node tests/frost/hearth-guest-rigs.js --source
node tests/frost/pose-rigs.js --source
node tests/frost/field-cycles.js --source
node --test tests/frost/footfall.test.js tests/frost/paving.test.js
```
