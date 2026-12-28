# 霜港的步法与剑势

[![同一时刻的反向急转，左为旧版，右为新版](screenshots/sword-motion.webp)](https://raw.githubusercontent.com/silverlion2/simlife/frost-harbor-pc/docs/screenshots/sword-motion.mp4)

[播放 3D 对照 · 13.5 秒](https://raw.githubusercontent.com/silverlion2/simlife/frost-harbor-pc/docs/screenshots/sword-motion.mp4)　·　[播放横版对照 · 12.6 秒](https://raw.githubusercontent.com/silverlion2/simlife/frost-harbor-pc/docs/screenshots/troupe-motion.mp4)

两段都是同一场景、同一输入的无声半速回放。左边是 v2.2.0，右边是 v2.3.0 开发时的实机画面。按每秒 60 次取样，每秒播放 30 张原生画面。实际帧率取决于电脑和画质设置。

## 从哪一秒看

| 影片 | 时间 | 观察点 |
| --- | --- | --- |
| 3D | 1.53 秒 | 左图骑士已转到背面。右图能看到目光先转，胸甲和盾跟进，后脚离地 |
| 3D | 8.03 秒 | 第一刀的收势直接过渡到反手引剑 |
| 3D | 9.10 秒 | 第三刀前先沉肩，再把剑提过头盔 |
| 3D | 12.13 秒 | 敌人击中胸侧，骑士先后撤和屈膝，再收肘回防 |
| 横版 | 3.53 秒 | 两边首刀都是 41 点伤害，注意剑尖经过肩膀时的路径 |
| 横版 | 5.12 秒、9.50 秒 | 对手的两次反击。比较承重脚、盾和披风 |
| 横版 | 11.21 秒 | 最后一刀穿过命中点，队伍回到行进姿势 |

## 自己试一次

在东码头选长剑，按空格看三击。回港后打开演武场，选择「单体试刃」，沿左右方向跑动并突然折返。停下后按住普攻。按 **F3** 定格，选择记录里的命中菱形，按 **C** 换边，用 **← →** 观察收刀。换到「格挡对练」，让第一击落在护甲上，再练一次举盾格挡。

3D 片使用一级旅者长剑、初始盾和初始装束，脚本控制训练输入与观察相机，关闭了二维菜单和浮字。前两镜从两个角度重放同一场单体试刃，第三镜展示未举盾时的动作。405 对画面逐帧核对了相机、模拟时钟、角色和敌人位置、生命与攻击事件。横版片在松影哨道第九战取样，隐去顶栏，两版的战斗记录一致。

## 读数的含义

下面是上面这组输入的世界坐标读数。测量代码保留在 [动作检查](../tests/frost/momentum-rigs.js) 中。转角指角色模型的朝向，位移包括人物本身的移动。另一把武器、另一段距离或不同输入会产生不同数值。

| 单体试刃，60 Hz | v2.2.0 | v2.3.0 |
| --- | ---: | ---: |
| 跑动折返的最大单帧转角 | 180° | 23.67° |
| 第 68 帧的剑柄位移 | 185.5 厘米 | 30.9 厘米 |
| 第二刀按下前 0.20 秒的剑柄总路程 | 0.32 厘米 | 12.13 厘米 |
| 第二刀按下当帧的剑柄位移 | 32.21 厘米 | 8.33 厘米 |
| 第三刀按下前 0.20 秒的剑柄总路程 | 0.42 厘米 | 30.00 厘米 |
| 三次命中帧 | 115、147、183 | 115、147、183 |
| 三次伤害 | 20、20、39 | 20、20、39 |

横版保留旧版 526 个姿势的武器、脚底与防具标记，新增 300 个姿势。每位角色的跑步循环从 12 帧增加到 24 帧，挥砍从 17 帧增加到 30 帧。四张图集全部解码成 RGBA 的理论开销约 239 MiB，比旧版增加约 88 MiB。窗口根据实际性能安排刷新，3D 帧繁忙时小窗降低刷新频率，仍优先画出命中。

## 实现和参考

在仓库根目录执行 `npm run test:frost:motion` 可以重测转向、闪避、受击与步态。`npm run test:frost:footwork` 覆盖长短兵器、急停、台阶与防具间隙。`npm run test:frost:rigs` 会继续检查角色模型、动物、伙伴和回放。需要项目依赖及 Chromium。

- [Daniel Holden 的角色运动控制器](https://github.com/orangeduck/Motion-Matching/blob/57b7250e0d34a4e456a34d47e24c2f05fdcc711e/controller.cpp#L340-L469) 和[脚部接触示例](https://github.com/orangeduck/Motion-Matching/blob/57b7250e0d34a4e456a34d47e24c2f05fdcc711e/controller.cpp#L797-L895)展示了怎样保留转向速度以及约束落地脚。霜港在现有骨架上用解析阻尼处理朝向，战斗逻辑仍按输入立即执行。
- [Ozz 的混合示例](https://github.com/guillaumeblanc/ozz-animation/blob/744eb9d99f606eda849acb0b1204f7a3dc20bca1/samples/blend/sample_blend.cc#L140-L182)展示动作相位和时间的配合。[分层动画示例](https://github.com/guillaumeblanc/ozz-animation/blob/744eb9d99f606eda849acb0b1204f7a3dc20bca1/samples/additive/sample_additive.cc#L90-L114)展示局部姿态的叠加。游戏沿用原有落脚计时，在这个节奏上叠加肩、肘、手腕和头部动作。
- [Godot AnimationTree 的过渡曲线说明](https://github.com/godotengine/godot-docs/blob/a272665d44635ec24da0d73835198b3273c58053/tutorials/animation/animation_tree.rst#L226-L239)解释了切换动作时怎样控制混合。东码头使用演示时间直接计算引剑姿势，反向拖动时能回到同一个动作。

所有动作沿用项目自有骨架、三维模型和出招规则。外部项目仅供研究，运行时不加载这些库或外部动画素材。
