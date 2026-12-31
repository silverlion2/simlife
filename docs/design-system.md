# SimLife Design System

## Frost Harbor

- Reserve the left two fifths of the pier for decisions. Keep the character, complete extended weapon and dusk lighthouse legible against the moonlit sky. The main action and title use old gold. A pale gold outline and a pressed state identify the active blade, face and dye. Provide keyboard equivalents for turning, trying a strike, zooming and accepting. Keep an imported portrait and identity visible until explicit confirmation.

- Distinguish port names, sailing state, weather and pay on the F7 chart. Use a bright amber line for a selected voyage and text and an orange flare for a distress call. Display the actual cargo on hover. The deck uses warm light from the lamps against blue-green breakers. Keep the safe portion of a moving wave visible through spray. Warning lanes follow the locked target. The bell unlocks one chain per severed arm.
- The fleet's chart is an engraved, ink-blue illustrated atlas. Lighthouse gold identifies the current harbor and available destination. Use a readable chapter name, a short human voice from the fleet and one next action. Keep the old world visible while playing.
- Carry a six-spoke brass mechanism, luminous violet enamel and ivory dial marks from the chart into the final observatory. Separate warm warning shapes from cyan aid and indicate danger in words as well. Model the flagship in the same worn wood, colored canvas, brass and lamplight as the docks.

- Distinguish actual deposits from the one-hour forecast. Keep the trade column adjacent to the total and label it as included. Use the same route art on the party view and forecast. In the showcase, the rust-colored entrance opens an optional guide and a reversible character preview.
- Lay out the districts north to south, preserving the actual east and west blocks. Teal links indicate current supply bonuses. Gold outlines identify the two parcels in a proposal. Signed differences and the confirmation label communicate the change alongside color.
- Keep the same inspection controls on the four two-sided boss medals. Use each guardian's portrait for its tab and show current and next damage values with the victory milestones. In the inventory, display trial changes before the confirmation buttons and keep the dismantling receipt separate.
- Start music on the first interaction. Fade between the town, expedition and two combat tracks. Never depend on audio to warn the player. The text cue, ground shape and tactical map remain visible when muted.

The red enamel compass identifies the game in desktop launchers and browser tabs. Keep the gold four-point star legible from 16 px to 256 px.

- Match the small illustrations in the construction menu and sanctuary selector to the actual 3D models. Raised weapon poses keep hammer heads and sword tips inside the frame. Use the same resource order and brass corner inlays in all dialogs. Check both a compact PC window and a widescreen monitor.

- Frame a warm brass compass and oblique playing field with a portrait, health and mana, task cue, route preview and six skill icons. Keep essential combat information clear of the navigation and shortcut labels. The boss meter stays at the top with a marker for its enrage threshold.
- Match dungeon colors to their floor emblems, enemy silhouettes and architecture. Green antlers mark the forest. Iron and amber distinguish the foundry. A silver star and cyan-lit lancets mark the winter court. Reserve the growing red circles for dangerous areas and ice crystals at the feet for active freeze.
- In planning mode, mark open plots and show levels on occupied plots. Keep a three-quarter view of the selected building or equipment beside its controls. The rotatable previews accept pointer dragging and arrow keys. Expanded previews support up to 2.5× magnification, horizontal rotation and vertical panning. On narrow screens stack the controls and preserve scrolling.
- Use a single active route in the inset and the full side view. Maintain sprite baselines when switching paths across different desktop aspect ratios. Sightseeing offers a 1–3× crop, four permanent viewpoints, a lighthouse viewpoint and three lighting presets. Keep photography controls outside the exported image.

- On the breakwater, distinguish the orange edge of an incoming attack from the turquoise foam, ward and engraved weapon. Mirror the warning geometry on the chart and show a short dodge cue below the boss meter. Preserve the character's outline under the wings.
- Keep the lighthouse, dragon and engraving controls together. Different icons and names distinguish glass from scales. Show the preview level separately from the owned level. Keep the primary action within reach of the mouse in a compact window.

- Show a fire, medicine or maintenance badge in the corresponding guild colors on the cart, inspection map and watch post. Use labels and countdowns in addition to hue for a closure.

## Classic game


## Foundations

- Visual tone: warm isometric life-sim with readable, game-like controls.
- Typography: existing serif display for HUD/buttons, sans-serif for dense panel content.
- Font delivery: use the existing local/system font stacks; do not import remote web fonts so browser and Electron presentation remains offline-safe.
- Color tokens: warm ivory surfaces, forest ink, teal/green active states, gold primary actions, and coral destructive or urgent states.
- Spacing: compact HUD spacing; panels use 8px gaps and touch-safe controls.
- Radius and elevation: cards and controls use 8px radius or less; panel shadows should clarify layering without hiding the playfield.
- Motion: subtle hover/press movement only; avoid layout shifts during dynamic HUD updates.

## Components

- HUD: time/speed/zoom top, needs/actions/menu bottom. Mobile condenses the menu into one row plus More drawer.
- Daily Focus: single primary guidance card. Tones: normal, warn, urgent, ready.
- Activity display: idle, thinking, queued, active. Text must fit within the bottom action panel.
- Build panel: sticky mode actions, sticky category tabs, scrollable content. Tabs: Rooms, Furniture, Storage, Renovate.
- Object cards: icon, label, cost/status. Use real icons or escaped emoji, not letter placeholders.

## Responsive behavior

- Desktop: persistent 3-column menu; full needs labels; side/dialog panel can occupy the center.
- Tablet: bottom HUD becomes two columns with action panel spanning the row.
- Mobile: needs use a compact four-column/two-row grid; menu shows Build, Goals, Do, Menu, More in one row; secondary menu buttons appear only when More is open.
- Mobile panels: full-height dialog with sticky controls and two-column Build tabs.
- Mobile creator: keep Start pinned below the scrollable fields and show a short scroll cue until the appearance/trait list reaches its end; recalculate the cue after viewport resize or rotation.

## Interaction states

- Loading: startup waits for assets and a visible canvas before test passes.
- Empty: storage and activity panels show empty messages when no options exist.
- Error: failed build/activity actions use notifications with a concrete reason when available.
- Success: build, market, collection, activity, and social actions notify and refresh their panels.
- Partial: locked Build items show lock reasons and disabled controls.
- Runtime loading: centered ivory status card explains that local assets are being prepared without replacing the main-menu shell.
- Runtime partial: gold-edged status card identifies optional asset loss while allowing the playable world to continue.
- Renderer error: coral-edged status card names the graphics failure and exposes a retry action.

## Accessibility

- Maintain visible focus styles for buttons and panel controls.
- Keep mobile touch targets at least about 30px high for dense controls and larger where space allows.
- Use `aria-selected` on Build tabs and `aria-expanded` on the mobile More toggle.
- Avoid text overlap by using ellipsis inside fixed-format HUD/buttons.

## Hearthbyte Edition art direction

- Fantasy: a bright 16-bit storybook life-sim with a welcoming garden palette and tactile cartridge-era controls.
- Materials: warm ivory paper, fresh teal, leaf green, sunny gold, coral accents, and dark forest ink. Midnight navy is reserved for small recesses, not full screens.
- Typography: chunky display face for titles and controls; highly legible rounded sans for descriptions and dense panels. Letter spacing remains neutral.
- Shape language: strong pixel edges, restrained 4-8px rounding, two-pixel borders, and short offset shadows that make controls feel pressable.
- Texture: subtle grid and foliage patterns, light color grading, and a shallow edge vignette. CRT scanlines are opt-in and never reduce text contrast.
- Motion: short stepped transitions for rewards and menus; reduced-motion disables nonessential float, shimmer, and scanline movement.

### Presentation surfaces

- Main menu: split teal brand field and ivory action field over a bright sky-and-grass scene.
- Character creation: ivory workspace with a larger layered avatar preview and mint garden editing surface.
- Gameplay: the world remains visually dominant; HUD controls are separate translucent ivory islands rather than full-width dark ribbons.
- World: the starter home is centered above the bottom HUD, lawn tiles blend into the procedural grass field, landscaping frames the active lot, and persistent room labels appear only during build mode.
- Pause and dialogs: ivory modal surfaces with teal primary actions, coral danger states, and background blur that preserves world context.

### System panels

- Market, collections, goals, social, skills, legacy, campaign, career, activities, and build mode share the same ivory card, mint summary, and teal action hierarchy.
- Locked content uses quiet gray-green surfaces; destructive actions use coral; sandbox and milestone states use gold.
- Desktop panels use multi-column grids where scanning benefits. Mobile panels collapse to touch-safe single or two-column layouts without clipping.
- Transient events, notifications, announcers, radial interactions, and placement controls use the same semantic palette and elevation rules.

### HUD hierarchy

1. Current objective and danger state.
2. Time, speed, money, mood, and needs.
3. Contextual activity/queue feedback.
4. Deep systems behind the command dock or side panel.

The center of the playfield stays clear. The campaign chip replaces the decorative title as the primary top-center control and opens the campaign journal.

### World asset rules

- Core household objects use unmistakable silhouettes: beds, sofas, appliances, bathroom fixtures, computers, exercise equipment, nursery pieces, workshop pieces, and garden centerpieces must not share generic crate or chair art.
- Furniture stays on the same warm walnut, ivory, teal, leaf, coral, and brass palette as the shell while retaining dark pixel outlines for legibility over room floors.
- Generated household sprites use transparent 256x256 bottom-aligned canvases. Curated Kenney assets retain directional east/north variants and the renderer chooses them from furniture rotation state.
- Decorative repetition is broken with library, dungeon, and farm subfamilies. The first playable home must show indoor greenery, distinct fixtures, varied storage, cultivated plots, and a recognizable courtyard focal point.
- Build cards preview normalized household sprites directly; legacy assets retain their readable semantic icon until their transparent source canvases are normalized for catalog use.

### Heraldry

Use the chosen dye, thread and metal in each swatch. Render division previews from the same paths used by the cloth and the enamel, with captions for every color. Preserve the gold outline and pressed state for selections. Place the real garment, shield or standard on the gear turntable at the left. Label a temporarily re-enabled sample as 仅供预览. The 960 × 600 desktop layout keeps the preview controls and save row visible together.

### Shield contact chart

The F9 defence tab uses the actual shield outline over a dim ten-centimetre grid. Brass shows the equipped flange. A layered reticle keeps the selected point legible on both dark steel and gilt ridges. Crosshairs move with the range input or a point selection. Text identifies outcomes independently of colour. Keep other shield shapes off the current plot. Short PC windows retain the time, force, companion and three gate readouts alongside the picture.

### Shell and shield

A violet fuse, bronze seams and a narrow trail distinguish the incoming round. Gold identifies a return. Keep the leading hemisphere clear of the trail. The muzzle vents embers first, then a cooler cloud. Ground circles describe the blast. A single prompt above the knight prioritises the nearest contact even during a four-gun broadside. In review the highlighted C key follows the selected recipient across marks. R and Tab restore portrait framing.

### Reading a charge

Keep the seven bronze domes clear of the tucked claws. Animate a single warm line at their leading surface. A thinner red perimeter includes the knight's body width, clears the spent lane and shrinks as the carrier brakes. Drop the centre arrows at short remaining distances. In the practice score separate the position of the attacking head from the number of the damaged slat. Keep actor contact, compression and the subsequent rebound selectable in formation order even when two share the same hundredth of a second.

### Arrow trials

Keep the rotating equipment preview beside the material selector and the five rows of head profiles. Highlight the selection and mark the worn head in text. The comparison always uses a normal arrow on the same surface as its 100% baseline. The short demonstration enlarges the head and contact plane for inspection and leaves the weapon untouched. At 1280 × 720 the selected head, stock, trial switch and price remain accessible with a mouse. Separate the free preview from converting the main hand and paying for its first quiver.

### Moving target practice

The compact left panel has six score cells in release order. Highlight the next cell and separate pending flight, points and a miss with distinct text. Include lane and outcome in each tooltip and accessible name. Use a gold footprint for the requested guard and a mint sight for the future point. Suppress the normal target bar and overlapping health labels in this mode. A disabled guide removes both prediction and pointer attraction. Retain the score strip and manual aiming.

### Archery readability

The darker core and paired strands keep the cord visible against a bright kiln. On a fan, reserve the larger glow for the centre shot. Let narrow side paths and short spark streaks carry the remainder. Check the silhouette against the forge and the green practice ring from both the side and overhead. Hands, binding and feather colours must remain legible at a close angle.

### Arbalest proof pier

Use the same metal fittings and red-brown laminate in combat, on the inspection turntable and at the range. Brass barbs, four steel edges and twin sliding eyes give the patterns distinct silhouettes. Reserve gold, vermilion and sea green for their status and trim. Keep the launch muzzle in focus during the working stroke, then track the projectile to the stricken shell. Include fixed views of either endpoint and an overview. The player can always reach the clock, play button, slider and lens choices in the expanded view. Do not hide purchase confirmation behind the canvas.

### Training inspection

Keep the copper photo controls. In practice only, give the timeline its own row, split off by a fine brass rule. Diamond markers identify contacts, with a pale red edge for incoming hits. Give each marker a readable event name and time. Show the material and damage in the corner so the contact itself stays visible. Both the point-of-contact camera and keyboard transport controls work while the interface is hidden. An unmarked take retains the timeline with focus and marker navigation disabled. Returning to the live pose leaves inspection open.

### Melee interval

Reserve one thin line in the desktop lock panel between health and clasp wear. Pair the moving diamond and interval tint with a written instruction in Chinese. Omit the strip beyond close range and while guarded. The matching workshop interval and F3 readout use metres to two decimals. Keep the drill and result counters compact.

### Stone under the duel

Keep the centre of the training circle low in contrast. Reveal the heraldic motif through recessed seams, patchy brass and a few enamel details. The outer waymarks are round with dark bezels so oblique angles do not turn them into floating rectangles.

### 双刃的轨迹

主手留一层暖金，另一手留冷蓝。闪光只落在实际碰到的外层金属。挥空时也让拖尾跟着这把刀的弧刃移动。两把刀错开时要留出能看清对方盾边和手指的空隙。

### 战戟的接触点

杆尾用短促的低音和圆形凹痕。戟尖用较亮的金属余音，闪光沿甲片外侧展开。近身时刀光留在握柄末端。用同一条距离提示显示当前打法，F3 回放把「杆尾」写在伤害类型旁。

### 守闸对练

十种科目在电脑版排成两列，保留靶子模型、站位、解锁进度和开始按钮。木闸斜向站在骑士身后，镜头要能看见钳口、盾面和靴底。前螯预警采用浅金中线，后螯采用暖红色。高架提示另加双箭头与文字，首领仍显示真实尺寸。回放明确区分盾面、盾缘、力竭和木板编号。每块木板使用纵向木纹，铁箍用深色基底，边缘与铆钉用黄铜色。受力时保留木纹，不以整门闪白代替局部形变。

### 演武场量距

目标栏下的距离尺共用伤害结算的边界。战戟近身用铜色和「杆尾短击」，进入戟尖区用青色和「伤害 +22%」。活动靶旁用短金线表示每 25 厘米，青色末端跟随落脚位置。角落的计分板保留上一次的结果，定格时右侧读数跟随当前帧，现场没有回放读数。

### 受力后的脚步

积雪和土上留两个压痕，冰和硬石上的鞋钉划出细线，水面上留下涟漪。擦痕走向取自支撑脚位移，颜色来自脚下材质。摩擦声与落脚声分开，避免响两次重低音。关闭强化画面反馈后保留动作和量距。

### Boot comparison

The existing smith frame keeps the item in the left viewport and puts all five choices on the right. Give travel in centimetres a fixed numeric column separate from its bar. Mark equipped and previewed rows independently. Ground names, impact speed and units remain visible at 960 by 600. The print swatch shares its mask with tracks in 3D. The audition honors the effects setting and reduced feedback disables the swatch animation. Only a modified boot adds a ground caption to the dash key.

### Held shields

Keep the guard control in the existing steel strip. A thin bar below the label shows the arm reserve while it recovers. During the hold the central meter names the resource and shows current and maximum points. In the parry drill draw the exact angle on the floor in cyan with a central pointer and two capped ends. Turn it amber below 28 percent. Hide the guide for the still camera. In the replay rail a shield outline distinguishes a stop from the diamond marking a wound. Split the shield when the impact exhausts the arm.

### Beast practice

Keep a stationary amber-red lane during the crouch. Its end follows the projected bite and its width includes the rider. Remove rush streaks at contact so the shield edge, teeth, paws and head recoil remain readable in F3. Place the speed switch and cue in the existing practice strip. Use a short result, point of contact, distance in metres and paired health and arm costs. Preserve these lines in a small PC window.

### Furnace drill

The lower rim of the press is bright enough to follow through its legs. Show the fixed refuge while the chassis rises. Send the white ridge outwards when the shoe reaches the floor. Keep its two edges inside the active band and use sparse grit to show direction. In practice, keep the last result, radius, ground, tread, travel and health loss together. The step prompt appears just before the front reaches the player's feet.

### Quills in flight

Each feather emerges from a wrist or the bill. Draw the centre below the outer pair. Keep the tip clear of the wake. The cold blue shaft changes to warm gold after a successful counter. Follow the ground with the warning circles. Show each lane in its own row and retain the last height, health loss and return damage until the next fan leaves the wings.

### Shield bench

The focused shield uses the normal item turntable. A cold green reticle marks a base hit, gold marks the selected fitting and coral shows a miss. Table text names the exact surface for all five proposals. Preset buttons and a grip-relative centimetre readout make the same test available without precise pointing. Rolled steel, copper skirting, plate seams and diagonal leather lace follow the local bevels. Small rivets and relief do not claim extra cover.

### 夜枭协攻

五支冰羽从喙尖和两侧翼腕蓄势。外羽较高，喙羽最低。青绿色晶棱与尾迹标明友方，深蓝色敌羽和金色反羽保留各自的颜色。贯穿后只留一小段晶片附在受击表面。回放轨道的薄荷绿菱形可逐一点击，同一帧的落点共享时间。用上下键切换目标，按 C 检查当前这一处受击面。

### 落点特写

C 键取景先检查落点周围的遮挡，再沿镜头至三角面的连线检查前景。第二次按 C 会优先切换方向。镜头不隐藏其他角色，拥挤时仍可拖动调整。左外羽和喙羽可以在同一格时间里分别查看。甲片的文字按实际接触的骨骼与表面材质显示。

### 炉炮与地面

背炮用深色炮钢、铜箍和两条滑轨。炮管收回时能看到腹锤保持在地面。断开的琥珀色圆圈从瞄准阶段预告落点，消失时第一圈冲击已经出现。炽热的窄带沿径向移动，后面的碎片与火苗留在各自落点。水汽薄而冷，热灰贴地，碰到硬质地面的碎片会弹起。回看中火光、弹道、余烬和护甲使用同一时刻的姿态。

### 猎狼咬合

四颗犬齿的尖端来自同一份造型坐标。贴上金属时，短促火星从咬合点发出，跟随目标表面。咬到皮革和布料时保留纤维散开，收掉金属闪光。起跳时看得到四爪离地，落地按前后顺序留下小于野狼的足印。

回放切到猎狼时优先用侧面机位，令头尾和支撑脚都能入镜。定格时按 C 取景要把披风的当前褶皱计入遮挡。保留遮挡者本身，拖动仍可自由取景。

### 分钳与潮甲

锯足潮蟹的左螯略大，左右钳按次序合拢。用肘、腕和钳口的相对旋转传递重量。钳齿接触钢甲时停在表面，保留受力的挤压和松脱。前排遮挡时，重心随第一只停下的螯收住。

九片潮甲围住骑士。中央呈浅绿色，边缘用薄金线和扇贝形水纹。受击面先内收并变亮，波动每隔 34 毫秒向两侧各传一片。F3 取景对准接触点，潮甲吸收量单独记在注释里。

### Keeper’s field book and last light

Use the harbor’s metal, night blue and parchment palette. The field book opens on the current page and has a visible return path. Let illustration carry the narrative. Reserve opaque ink for long text, keep the fold clear on short displays and provide focus states for every choice. The same journey must work by mouse or keyboard. Keep the interactive town visible on launch.

A living whale has flowing teal edges and a warm eye. Its mechanical bindings are rigid brass. Distinguish hostile telegraphs by movement, shape and direction. Use thin traces for warnings and short, bright contact effects at impact. A lit shelter has a readable inner rim. A stage change, an interruption or a victory should remain clear without audio or camera shake.

### 灯下街坊

人物站在当前城市里，机位留出视线和字幕空间。交谈中保留姓名与职业、信任、当前问题和可以执行的选择。使用既有街坊人物画与人物自己的语气。把报酬、交付消耗和限时或替换条件说清楚。对比度、焦点和数字键操作要在最小桌面窗口有效。通过门灯、居民手艺和船旗表现进度。

### 长街夜战

冷月下沿用玩家在老城选择的建筑、朝向、配色与布局。镜头前的楼房可退去屋顶，保留街基以显示不可逾越的边界。暖光和有节奏的波纹提示可以牵引的灯。敌人的细丝用尖端、收缩与短促闪光表示危险，断裂后会垂落。技能的图形反馈、格挡窗口和近远景都需同时可读，音效与震动是可选的补充。面貌与服装保留原先的工艺与金属质感，注意背光和小尺寸辨识。

秘境之门左侧保留三座首领立像和实战建议，右侧八张横幅分别使用不同的北境场景。金额、奖励与限制使用实数。焦点、鼠标和明文都能提示去向。支持 960 × 600 和常见宽屏，首屏要能看清每一个出发入口。

出招提示紧贴首领生命条。使用时间、图形和文字共同表意。把刃距、敌甲与元素状态放在右侧，把任务专有操作留在左侧。相机中心留给武器与可走地面。

## 海港与海上

延续港务署的蓝墨、铜件和羊皮图纸。海图用方位、图形、目标短句和航迹指引航行。救生衣为柑橘色，炮火和危险水域有明确预警，收取目标后移除指示。晴日、熔炉余光、寒雾、极光和暴风区分不同海路。航海 HUD 留出船首视野。海上镜头和受击强度遵循桌面设置，带有可改键的航行提示和练习机会。

## 暂停与操作指南

左页保留当前地点的风景、骑士称呼与小队进行的战斗。右页优先保证一屏可以看到命中反馈、精度、音乐、援助和存档操作。开关同时有文字和菱形灯，选项同时有金色高亮和按下状态。清档操作需经过确认。门厅的火焰徽记和金色按钮重复用于继续游戏。

指南按九个地点与操作主题编排。章节沿左侧排列，搜索框始终在右页上方。正文可以滚动和复制，按键使用金属边框。根据实际绑定替换键帽。漫步、码头、定格场景等明确使用固定键位的模式照实保留。

### 循灯

沿用秘境之门的区域构图。选择节奏用一组相邻按钮。场内把短指示留给下一步，让首领招式、破绽与危急信号优先显示。可接触的灯火有明确的地面半径、形状与方向。在跑动、暂停及两种相机下，目标和效果须落在相同的世界坐标。

### 地点与操作提示

秘境入口和加载层共用三幅场景画。地点、目标、做法和小队状态按阅读顺序排列。大幅插画保留右侧的动作线索，边缘压暗，避免文字叠在最亮的火光上。三夜巡城分别使用当前对手的单幅肖像。按实际解码数更新启动进度，地形准备只显示活动光线。无固定停留时长。

循灯按钮靠近左上生命栏，箭头跟随镜头，距离用米。激活阶段显示当前目标，完成后显示剩余追击。冷却时间有剩余即向上显示到十分之一秒。铁匠铺的材料到账只更新受影响的行，保留键盘焦点和试看的物品。

### 成年人物与战场层次

正面、侧面和实战俯视都要看见肩颈转折、胸甲下缘、腰带和双膝。长披风随迈步偏开，让靴底和着地阴影可读。持盾、抬锤或回身时，两肩随手臂和锁骨转动。用旧钢的轮廓光区分关节，少用大面积发亮的饰边。火把只照亮近处，冷色石窗留在远景。危险区的形状、边界和出现时机优先于装饰。

战斗底栏采用发黑的铁、磨损皮革与小面积旧金。窗口容得下时，生命和法力在快捷栏两边用玻璃刻度显示。紧凑窗口保留左上读数和按键。拾遗簿把物品、试穿和对比横排，页底始终显示拾取后果。地面标签筛选与列表筛选分开。镜厅中，白圈跟随、金圈收灯、地面刃线和文字倒计时共同指引走位。

### 东码头、秘境之门和受击光

- 开场的颜色来自码头的铜钉、熏黑的木板、港灯和深红皮革。选中的兵器有明暗双边，按 Enter 出发。容貌页与兵器页的出发键保持原位。
- 秘境之门的石拱、铜尺和潮雾在固定位置。指针位于雾层之前，背后仍能辨认墙身。城内默认相机比营造视图低，规划格仍用原有俯角。
- 受击光只点亮来袭一边，主要受影响区域限制在屏幕外围。致命重击也不会整屏变白。在跟随视角下，伤害数字要避开敌人的眉眼、头盔和持械手。
- 横版远征的人物以靴底和兵器接触点定位。弓手朝目标抬弓，连击收招时衣摆跟着脚步回落。腿长与肩宽在小窗中仍要能分辨。

### 读清战场边界

沉城一层以木山墙、吊窗和高水线的拱门识别关税仓，二层露出铜管、烟道、炉缝，三层以扶壁、成列的尖窗和小钟楼形成剪影。石材压冷，高处的屋脊才露出铜绿与金属亮边。

暮林关隘的背景从松林向远桥逐层褪色。场地中心压低雨滴对比，靠火盆的雨丝偏暖。铁板的透火槽留在外圈，裂冰在积雪下面渐隐。角色脚下的金环和预警具有更清晰的边线。

### 夹击时的可读性

披风接暖光，守卫肩甲接冷光。两者在敌群散开时回到场景本身的亮度。近身取景先给盾沿和手臂留出距离，再看视线是否被第三个人遮挡。横版小窗在交锋时靠近，保留后排成员和血量读数。

### 大屏版面

受视口约束的弹窗和字号用 `cqw`、`cqh` 取得桌面的逻辑宽高，避免再乘一次显示比例。打开整备、秘境入口、键位设置与背包，标题、底部动作栏和人物展示窗都要留在可见区。点选与拖动需同时检查普通窗口、非整数缩放与超宽屏。

### 风雨和皮肤质感

布料吸水后压暗。湿金属的高光收窄，水珠随动作和重力改变走向，缩小后收掉比像素还小的亮点。地面波纹要区分轻步、滑步和重击，避免混入招式预警。眼球、脸部皮肤、颊纹、金属和皮革分别处理，面部细节以港灯下的肤色、眼眶深度和冷光下的轮廓为准。

### 晶体与法杖

暮林保留黄绿色，锻炉保留琥珀色，冰殿保留青蓝色。晶体有向光的窄亮边、透光的暗面和内部裂隙。固定在魔杖与甲片上的晶体沿用装备局部坐标，随人物转身改变反光方向。先淡出点状杂质，再淡出内部切面。远处仍能从法杖颜色和头饰识别敌人。

### 七盏守夜火

暮林残廊以青灰湿石和枯草衬托铜色火光。七个火笼大小不一，缺口处是倒挂佩剑的石碑。叶片和须根从栏缝生出，近景有叶脉和折面。篝火留在活动范围之外，战斗中的金色方位标专属于可交互的引航灯。

### 夜渡信号和归铃

三地铜铃共用同一套空心铸件。林鸦铃为苔绿、六瓣，炉膛铃为火铜、七瓣，折星铃为月白、八瓣。金色缺口、方位标与波面必须对应同一次碰撞。铸坊第二响接管方位时，上一响可以留有余波。执铃人倒地后，已脱手的铃不再跟随腕关节。

取回第一只铜铃后，东港中栈桥才出现铃架。铃扣上的一至三枚刻点按面朝海面的左中右排列。未破甲的铃仍可听，亮扣另有一段当地人的回忆。铃身绕挂点摆动，铃舌受内壁限位。静止后停止提交骨架更新，关闭动态反馈时保留亮扣、敲击声和文字。俯瞰和步行共用回收记录，工坊和住宅变化不会重置铜铃。

### 骑士的立姿

先看颈甲、腰带、膝盖和鞋尖的间距，再看羽冠、肩甲与背帆。头身比例以颏至颅顶为准。头盔另计刚性外壳，羽饰、双角和旗帜不算入身高。单手持盾在东港展示时围绕腕部握把外转，试招前回到战斗角度。双手长兵和拉弓沿用各自的握持约束。

### 石桥与地图

九室遗迹的大地图和右上罗盘共享房间坐标、石桥和锁门状态。船锚是起点，镣铐标记需要救援的船员。灯厅用暖色灯芯，清泉用青色水花，封印厅用开闭两种门扇。金点是骑士的行走路径，红线是执铃人的追击路线。相向而来时两条线在桥上错开。压缩长直桥的拐点后仍须核对途经的房间，避免遗漏中途的守卫和补给。普通遗迹的未揭露区域不标出隐藏桥。

### 九室遗迹的航迹

战报沿用探索地图的房间图章、桥梁比例和方向。骑士用金色实线和有朝向的箭头，执铃人用红色虚线和铜铃。按记录逐步揭示房间，连线需要通过地面和桥梁检查。地图只在有实测位置的短区间移动标记，生命、房间状态和破甲只在记录到的时间更新。

装备对照使用背包的物品卡、词缀范围、器魂图案和孔位。结算时的去向与现在还能找到的装备分开显示。查看名称相同的装备仍需核对物等、基础值、套装与全部词缀。找不到唯一候选时不显示跳转按钮。

### 金工与吊链

狮纹重铠用分层曲面表现眉骨、鼻梁、耳廓与鬃毛。狮眼的嵌石和金边标识同一胸甲部位。领口佩饰绕开眼鼻中线，沿三种胸甲各自的弧度收进肩下。快速和标准画质只减少显示用的三角面，定格、拾取和命中沿用完整形体。

以吊环为锚调整活动链的悬垂方向。狮纹重铠两枚横铆钉固定在吻部两侧，其余两件胸甲的固定链从领石绕过宝石底座。前后摆动与横甩由两条链的总长约束，转向时不能拉长吊链去迁就浮雕。

### 灯具与人物同框

菱形标记与灯笼按镜头到取景主体的距离和投影检查。横滚后用镜头坐标下的身体包围范围，平移时以人物位置为准。只有灯具、浮动金属件和提示牌随视线隐去，战斗的地圈、阀台和镜座留在原处。F3 的单人取景暂收目标标记，预览和导出各画一次，各自归还可见性。隐藏的牌子让出点击范围，避免在敌人身上触发寻路。

横版全景中，鞋尖和后跟贴合不同地面，尘土、水花跟随实际触点。小窗先保留敌我轮廓、武器方向和命中瞬间。近看腰挂时按真实挂点构图，避免长武器把小机关挤到画面角落。

### 鼠标走位

普通点击保留目标和路线。鼠标在地图上拖过 7 个界面像素后开始持续指向。没有多段路线时，按住空地 0.24 秒也可接管。Ctrl 加左键从按下开始直接走位。用镜头和地面交点计算方向，金色箭头沿骑士脚下的圆周移动。脚下停步和再起步使用两个距离，避免镜头追随时来回踏步。失去捕获时只释放这次拖动写入的方向。

### 港城标牌

手记、任务、快捷栏和远征牌与城内标牌之间保留约 6 个界面像素。只有碰到这些界面或另一块标牌时才挪动标牌。铁匠铺和秘境入口仍以建筑上方为中心，姓名条以人物头顶为基准。

### 行装里的原装对照

在人物上方的等级旁显示「试穿」或「原装」，按钮文字说明下一次切换将看见的那一件。仅在试穿内容与原装有区别时显示。放大后将对照放到左上角，避开右上角的放大键和底部的照明、留影与旋转控件。按 C 与点按钮效果相同。留影文件名带有当前展示的状态和灯光，图片保留人物与光影。

### 南堤守城

俯瞰时保留地形、屋顶和海面，顶部为桥头耐久与波次，底部为当班头像和指挥动作。交战中选中者用金色外环和数字标明，友方用青绿色，火圈用橙红色。确认出库前显示粮布存量和本局剩余次数。战报中的每处破口都能定位回建筑原址。

布防时红色箭线表示敌人此刻的来路。位于同一水平面的街道与楼上的弩卫分别投影。按 C 跟随，H 拍摄时隐藏指挥栏、血条和选中环。手册中的六张头像来自实机三维模型。字号和热键提示面向键盘鼠标，960×540 时紧凑显示，高度不足的手册正文可滚动。

### 常平仓的粮政桌

左栏用实存数字和同城仓库的面包、鱼图标标明调拨对象，右栏标出现令和待签方案。七夜图的公库用青柱，本仓用金柱，旁边分别标数。每夜都用文字说明库存、缺餐户数和当班人数。点日期可查送到哪家。不能调拨的按钮保留具体原因。在 960×540 检查两栏、图表刻度、当夜明细及底部签令按钮。

仓前数牌和货架读当下实存。秤盘与送粮车读下一夜运单。配送层用青绿色虚线接到领取人的门前，单格道路也显示真实交接方向。居民、车轮与货物的质量随可见距离调整。

### 黑帆劫粮

战书左边沿用装备检视的灯位和旋转操作。枪卫、弩手和冲车可放大查看。战书右边按战区、仓址、实存、装备和战果与玩家核对。门闩上的旧裂痕和两套抢修梁要能同时辨认。胸前战徽服从当前铠甲的弧面和配色，不改变碰撞轮廓。

街图北朝上，金线是冲车路线，橙线从侧舷通向登岸点。轮值图的青色实格表示从有人的塔上看得到地块中央，虚圈只表示射程。塔后高屋要挡住飞矢。战时 HUD 让出骑士与车槌间的空间，在小地图上同时保留主角、仓门、敌人和绊索。拦截提示显示真实街格，不能仅靠红绿变色报警。

勘查粮道和守仓轮值共用一张北向街图。箭头、金色车道、侧翼虚线和仓门圆点保持一致。用塔形图标和地址按钮标出可选塔，文字同时说明当值和指定，空岗也能在推演中单独查射界。拖动时间轴会暂停，暂停后可用方向键微调。施工图和实战部署分别核价与点名。

### 粮历和街头交接

过冬图的金色日期和逐户粮历共用二十夜的顺序。常规屏每页最多五户，留出一栏对照当日的实领、供水和税收。用青点、橙杠、蓝色水滴和红叉分别表示齐备、缺餐、缺水和两缺，文字读出实际份量。按方向键逐格查账，焦点跟随当前格。月末跨百日用相对夜数，日期栏显示绝对日期。

粮摊上，一份面包、半份面包和鱼有独立外形。收篮的双手要够到托盘。物资不足时留空盘或部分实物。街头看见的手推车保留同一路线，按本班麦袋或面包数量改变装载。无原料的空车和已停业的窑炉应能一眼区分。

## Architect's workshop

Use the Southern Quay teal and brass palette. A drafting grid frames a single rotatable, shadowed 3D model. The active preset, orientation, component choices and resulting cost stay together. A colour name accompanies every swatch, each diamond has a named button and a stepper offers the same choice. The six garden positions use a plan view with a rear and front row. Compare civic upgrades against the current parcel in labelled columns. Disabled upgrades retain the qualification reason. Escape closes the desk and Ctrl+Z inside it affects only visual changes. The ordinary construction history resumes on exit. Keep controls reachable at 960 × 540.

## Reading weight in combat

Watch the silhouette from the normal combat camera. A planted boot and lowering hips signal a stop. Gaze leads the chest while the rear arm follows. The striking side accelerates through contact and the other side balances it. Show the direction of a blow even on a muted screen with shake off. Give the wolf, forge spider and owl distinct landings, windups and recoveries. Keep the sightline to attack warnings clear.

## Hunting on desktop

The plaza's letter and hunt controls remain optional. A newcomer can equip a standard in the first forest and play immediately. Menu cues name the actual objective and a way back. The banner action shows both its binding and the current verb. A tap casts, holding shows the landing and right-click cancels. The relay is shown only when trained. Fire, frost and lightning use an icon, a name and a warm, blue or violet tint. A gold pennant is an objective. The optional green socket has its own geometry, prompt and counter. A translucent blue time-trial actor never uses the enemy marker.

The voyage map uses real buttons over a static illustration. Solid gold connects secured stops. Dashes trace the proposed leg. Completed sites display their sequence, standard and three light sockets. Locked sites explain how to gain access. The reserve, replacement, voucher and abandon screens require a separate confirmation. Both outfitting paths use the same 3D preview, storage capacities and equipment comparison.

The embroidery editor separates the editable grid from an orbiting live preview. Match the seven thread colors, blank cell, mirror, line, fill and erase behavior in keyboard and mouse paths. Opening the editor, sharing its code or rotating a flag must not commit an appearance or a construction payment. Verify at 960 × 600 and 1600 × 900 without a touch interface.

## The field, the planning desk and the battle

Keep the knight, the enemy's windup and the working end of the weapon visible together. The shoulder camera makes space for incoming attacks. Frame the lord below the health bars. In spectator mode leave the hero's life, current order, camera controls and optional travelling party visible. A changed view never changes the cursor mapping independently of the actual camera. Restore manual controls on the first intentional takeover.

A departure has a destination, a tactic and an optional stopping rule. Show the current selection as text, focus and pressed state. Mark the chosen row independently from the fastest result. Keep the number of victories beside the sample count. Expose the slowest completion when comparing potion use. Label a preview as a rehearsal and let Escape cancel it. Show explicit, separate actions for starting, returning and accepting a one-time storage manifest.

Store and fitting rows identify the source compartment and slot as well as the item. Keep the equipped outfit visible during paired trials. Constrain a chosen item without removing its alternatives from the player's inventory. Use the same frame ruler on both stages.

On the borough desk, preview affected lots, the change in services and the supply gap before adding a suggestion. The material sheet distinguishes an existing dispatch from the proposed route. A saved drawing and actual construction have separate verbs. Present the affected address if the drawing cannot be restored.
