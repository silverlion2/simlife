"use strict";
// The reference uses the same logical action order as the live keyboard.
// Bracketed integers are bindings. Literal control names are not remapped.
const FrostHandbook = (() => {
  const sections = [
    [
      "初到霜港",
      "从一炉火开始",
      [
        [
          "点燃炉火",
          "按 [U] 打开铁匠铺，选择已穿戴的武器并强化一次。点左侧已完成的任务领取物资和技能点。按 [F1] 看下一步，左右方向键翻页。",
          "任务 升级 主线 卡关",
        ],
        [
          "去暮林找守门人",
          "在城里按 [M]，选暮林遗迹第一阶。敌人抬脚时，横向疾步躲开震地。左键点名牌，走近拾取装备，通关会自动收取剩余掉落。",
          "新手 起步 刷图 打怪 秘境 副本 3D",
        ],
        [
          "回城整备",
          "按 [I] 试穿战利品，按 [K] 学习战技，按 [B] 建第一栋民居。亲自打秘境拿装备和魂核，让横版小队在后方送来木材与矿石。",
          "资源 开荒 2D",
        ],
        [
          "在东码头换装",
          "回城按 [Esc]，进东码头。试试七种武器，按 [空格] 看连招，按 [C] 看容貌与衣装。确认后保留原有强化和词缀。",
          "捏脸 外观 头像 名字 更名 头盔 称呼",
        ],
        [
          "沿航海图寻人",
          "按 [N] 查看失踪船队的线索。留意三座秘境、海堤和东岸船坞。想先下水，可以在城里按 [8] 掌舵试航。",
          "剧情 七帆",
        ],
      ],
    ],
    [
      "战斗与走位",
      "读懂敌人的起手",
      [
        [
          "移动与追敌",
          "左键点地寻路，拖动空地跟着鼠标走。按住 Ctrl 和左键只走位。也能用 [10][11][12][13] 和方向键移动。指向敌人看护甲，点击追击。[Tab] 换目标，[F2] 切镜头，[5] 喝药。",
          "鼠标 左键 锁定 血瓶 药水 WASD Ctrl 拖动 绕行 走位 目标情报 指向 悬停",
        ],
        [
          "连击与破防",
          "按住 [0] 连续普攻。留意普攻键上方的连击提示，第三击最擅长打掉韧性。血条下的金线填满时敌人破防，多受 23% 伤害。",
          "平砍 伤害 普通攻击 硬直 失衡",
        ],
        [
          "迎击与架挡",
          "面向来招按 [6]，头 0.18 秒内接住攻击可反击或反弹飞弹。长剑、战斧等持盾兵器可按住继续抵挡，松开恢复臂力。",
          "格挡 防御 弹反 反制 箭矢 盾牌",
        ],
        [
          "盾击与蓄力",
          "带盾贴近举盾的对手，在架挡中点按 [0] 盾击，削减盾牌耐久。按住 [7] 蓄力，松开或蓄满发动武技。遇险按 [4] 疾步取消。",
          "破盾 武器",
        ],
        [
          "闪避与战技",
          "按 [4] 疾步躲过攻击，趁接下来的 1.8 秒增伤 35% 反攻。按 [1] 放霜旋、[2] 落天陨、[3] 引雷链。鼠标右键当前为 {right}。",
          "翻滚 技能 闪身",
        ],
        [
          "三灯与逆光镜厅",
          "在 [M] 选循灯。暮林追金萤，熔炉压阀，王庭借影。每场亮双灯并击败首领，收齐三盏船灯可从秘境之门进镜厅。",
          "鹿角风灯 赤铜炉灯 霜花航灯 速战 挂饰 鹿角坠 赤铜轮 霜花星",
        ],
        [
          "引开自己的倒影",
          "命中背灯人后，点击左上的灯，停在灯内等白圈锁定。按 [M] 暂停看战场。躲过回扫或按 [6] 迎击。每阶都赢过一次三灯齐明，可获三光冠。",
          "镜湖 折月 无相 架反 逆光镜厅",
        ],
        [
          "演武场与复盘",
          "按 [K] 升级或改选战技分支，在演武场练习。按 [9] 重置对练，按 [Y] 看敌人的攻击和受击演示。回城按 [F9] 对比实战记录。",
          "木桩 训练 图鉴 练习 测试 战报",
        ],
      ],
    ],
    [
      "行装与锻造",
      "让装备适合你的打法",
      [
        [
          "更换武器与外观",
          "按 [I] 选「穿戴中」，点主手更换兵器和材质。切换武器会改变出手速度、范围和武技。拖动模型转身，滚轮放大，点放大框看细节。",
          "行装 皮肤 染色 幻化 背包 长剑 战斧 重锤 长弓 星杖 战戟 双刃",
        ],
        [
          "让衣装记住战妆",
          "在 [I] 打开「造型册」，点「随页换妆」记录盔型、战妆与镜坠。下次换上这一页时，先看确认框。点「撤回换妆」可恢复刚才的妆饰。",
          "服装 衣甲 造型册 记录妆饰 镜坠 脸 发型 面部 头盔",
        ],
        [
          "战场拾遗",
          "战斗中按 [B] 暂停，试穿掉落、比较秒伤和生存。过滤掉的装备照样能走近拾取。点「标记」追踪装备，看好背包余量，再点「前往拾取」。",
          "地面标签 分解 走近 过滤 菱形 物品 名牌 拾取",
        ],
        [
          "同角度试穿",
          "拾遗簿按 [C] 在原装备和掉落之间来回看。右栏会列出换装后获得和失去的效果。放大后拖动旋转，用滚轮看细节。",
          "身上 试穿 比较 套装 铭文 词缀 放大",
        ],
        [
          "给行装留影",
          "放大行装后按 [L] 在原光、炉火、月光之间切换。按 [F] 保存原图，按 [Shift] + [F] 单独保存透明底人物或部件。",
          "照片 导出 角色 武器 透明背景 截图 PNG 染色 照明",
        ],
        [
          "筛选与保管",
          "点「战利品」查看换装前后的变化。锁定心仪的装备，避免误分解。用仓库腾出背包位置。出发前先把要换用的东西取出。",
          "搜索 词缀 存储 装满 丢弃 掉落",
        ],
        [
          "战中切换兵器",
          "在「配装」里记住装备。出战后用 [15]、[16]、[17] 切换随身主手与盾牌。飞箭和持续武技会先结算，疾步或架挡可打断换手。",
          "武器 套装 切换 副手",
        ],
        [
          "选属性与工艺",
          "在「属性」里分配点数，检查攻击、抗性和暴击。按 [U] 强化，在「工坊」开孔镶嵌。身上的护衬、鞋底也会改变对不同攻击和地形的应对。",
          "锻造 宝石 符石 数值 词缀",
        ],
        [
          "战印与铸魂",
          "击败同一位秘境首领 1、3、6 次可解锁或增强战印。回城按 [G] 佩戴一枚。想试新流派，到行装里看看「星痕盘」与「铸魂」。",
          "流派 被动",
        ],
      ],
    ],
    [
      "远征小队",
      "让两条战线彼此照应",
      [
        [
          "横版自动战斗",
          "按 [P] 调度小队。松影取木，沉铁采矿，星语找符文，月沉收潮晶。你亲自战斗或暂停时小队照常行动，离线收益上限八小时。",
          "2D 3D 挂机 后台 离线 休整 材料 资源",
        ],
        [
          "并肩作战",
          "右键点左下角的远征牌，或按数字 1 左侧的 [~] 键，随时打开或收起画中画。画面下方是本战路线和预计带回的专属材料，遇到首领时变成金色。左键或 [P] 进入调度。收起画面后队伍仍会出战。",
          "2D 3D 挂机 远征 画中画 同时 收益 材料",
        ],
        [
          "编队与战旗",
          "小队二级开放射手，四级开放后援。每条路线赢五战就能看见闻。骑士能带一面战旗。开市、启用织造坊后，在战旗工坊用二阶以上的主旗和一面副旗合织，重新分配旗钉。",
          "伙伴 队友 兵种 旗帜",
        ],
        [
          "路线委托",
          "回城按 [P] 进入编队，再选「路线委托」编写路书。先定常驻路线，再从其余三路选一到三段，分别指定战数。完成最后一段后，小队会回到常驻路线。",
          "自动 改道",
        ],
        [
          "查看与停用路书",
          "每段最多 5000 战。「到委托」填入距下一档的战数，预估不含常驻。休整保留路书。按 [P] 选「查看路书」可「停在本线」并保留本战。手动换线会停止路书并重开本战。",
          "离线 路线 挂机",
        ],
        [
          "拜访武器架",
          "建哨兵营，任一路线获胜五战，并将小队升至四级。从上阵队员点「看武器架」。走近后按 [E] 可以换人。",
          "营地 伙伴 随从",
        ],
        [
          "悬赏与战兽",
          "把小队升至二级，在「悬赏与战兽」签约。每五战遇到一只头目。集齐兽印和材料去驯兽场结契，出战后按 [14] 指挥战兽。配装会记住它。",
          "宠物 同伴 驯兽",
        ],
        [
          "远征支援",
          "在东岸造船后，战斗中按 [8] 呼叫支援。小队所走的路线决定支援类型，胜利为座舰充能。",
          "船坞 援军",
        ],
      ],
    ],
    [
      "建城与街坊",
      "守住你亲手建的港城",
      [
        [
          "设计一座房子",
          "按 [B] 进入城建，点空地选择建筑。建好后也能换屋顶、墙面和朝向。按 [C] 规划街区，免费搬迁或互换建筑。点「四季推演」比较供给和税收。",
          "建造 设计 建筑 移动 旋转 城市",
        ],
        [
          "复用设计图纸",
          "营造师可以记住三份图纸，给另一座建筑套用时会沿用原有的朝向。想回退一步时按 [Ctrl] + [Z] 撤销。",
          "建造 设计 模板 复原",
        ],
        [
          "扩建港城",
          "在秘境取得魂核，用它升级议事厅、扩张城界。民居增加劳力，生产建筑需要人手。按 [F6] 查看南堤街区。",
          "解锁 基地 人口 工人 扩地 工坊",
        ],
        [
          "开市与备战",
          "按 [O] 进城政厅。开市后小队每胜五战过一天。建市集和水塔，给民居送餐，在码头交货领港印。提取金库收入购买军需，效果持续整次冒险。",
          "贸易 经济 金币 民生",
        ],
        [
          "拜访街坊",
          "点击街坊或靠近按 [9] 交谈，也可从城政厅的名册拜访。完成委托再为街灯题字。交谈时按 [F3] 可以留影。",
          "居民 对话 支线 NPC 友谊",
        ],
        [
          "走进长街",
          "在城建里按 [W] 漫步，按 [E] 看近处，按 [R] 看地标，按 [G] 会面。按 [L] 换光照，[H] 隐藏界面，[F] 保存街景，[B] 离开。",
          "拍照 摄影 街道",
        ],
      ],
    ],
    [
      "秘境与归航",
      "追寻失踪的船队",
      [
        [
          "三座秘境",
          "按 [M] 选择暮林遗迹、燎骨熔炉或永夜王庭。击败首领开放下一处战场和更高难度。回城按 [F1] 查看主线需要的物资和获取途径。",
          "副本 升级 首领 Boss",
        ],
        [
          "首领破招",
          "循灯从首阶、速战从二阶开始。暮林先侧移，等荆轮折返时迎刃按 [6]。熔炉绕到亮侧击阀。王庭站进破镜的缺口，等寒流掠过。",
          "荆轮回旋 熔炉合钳 镜刃倒卷 架挡 阀门",
        ],
        [
          "四阶再袭",
          "开场破招就能阻止再袭。否则首领剩六成生命后可能再攻一次。荆轮改从另一侧返回，熔炉合钳转过直角，王庭要重新找缺口。",
          "反击 首领 荆轮反旋 熔炉转钳 错镜回潮",
        ],
        [
          "沉潮海堤",
          "派小队前往月沉海峡收集潮晶，按 [H] 建灯塔。通关永夜王庭后，挑战覆潮海龙。龙鳞可以强化灯塔和铭刻潮刃。",
          "材料 巨龙",
        ],
        [
          "遗迹与船钟",
          "通关秘境后按 [N] 探索对应遗迹。按 [M] 选房间，点亮两盏灯，到北部封印厅取回信物。升级议事厅，去东岸造船。集齐三件信物修复船钟。",
          "造船 船坞 航海图 遗器",
        ],
        [
          "选桥和绕行",
          "在九室遗迹按 [M]，用鼠标或方向键看路线。金点指路，红线是执铃人的来路。优先避战会寻找已清过的房间。没有绕路时先看风险提示，再点目标或按 [Enter] 出发。",
          "九室 走近路 先探路 清泉 沉箱 绕行",
        ],
        [
          "夜渡与铃甲",
          "击败覆潮海龙、铭刻潮刃并造好远征旗舰后，按 [N] 选夜渡和想要的部位。先清灯厅，站到引航灯旁引它破甲。也能穿过铃波的金色缺口，或面向铃心按 [6] 精准架挡。",
          "执铃人 追击 灯火 破甲 铃声 追兵",
        ],
        [
          "东港归铃",
          "点亮两盏灯，击败执铃人和封印厅守护者。通关得指定部位的双孔装备，破甲通关得三孔。回城按 [B]、[W] 步行，再按两次 [R]。面向一只铜铃按 [E] 听铃。",
          "定向掉落 器魂 夜渡 林鸦铃 炉膛铃 折星铃 故事 家书",
        ],
        [
          "回看航迹",
          "探索或夜渡结算后，回城按 [F9] 选「航迹」。点记录看破甲时机。拖动时间轴，或用方向键逐步查看。点掉落对比两场的词缀，点「查看实物」查找仍保留相同属性的装备。",
          "路线回放 战斗记录 战报 夜渡 装备箱 找回掉落",
        ],
        [
          "灯下沉城",
          "按 [F8] 进入沉城，[M] 查看地图。靠近设施按 [9] 打开两座引水闸，去北面挑战守关者。回城后在拓印工坊改造装备。",
          "深层 闸门",
        ],
        [
          "带出灯髓",
          "升降井撤离能保留全部灯髓。脱离战斗后按 [T] 从街巷撤离，带回一半。战败或关闭游戏会失去本层未入库的灯髓。",
          "灯下沉城 退出 损失",
        ],
        [
          "归航之后",
          "在日蚀钟庭寻回船队，回到码头迎接他们。按 [N] 规划星潮远航，或按 [F1] 翻到「雾尽长歌」，听听海上传来的鲸歌。",
          "结局 剧情 终局 主线",
        ],
      ],
    ],
    [
      "守夜与驿路",
      "出城前备好军需",
      [
        [
          "外闸守城",
          "按 [F4] 进入外闸布防。给重弩换箭，在校射台试射。战斗中按 [F4] 鸣钟抢修。首胜后回城看看战功甲饰。",
          "防守 城防 围城",
        ],
        [
          "题灯与守夜",
          "通过暮林，在城政厅开市，帮洛岑和阿芙各完成一份委托，为街灯题字。按 [M] 选择「霜港守夜」，出发前选择同行的援手。",
          "街坊 居民 晚上 灯笼",
        ],
        [
          "牵绳扫敌",
          "点击街灯或靠近按 [9] 牵绳，绕到敌人侧面，让光绳扫过敌人。避开遮住光路的房屋。守住两盏灯后，到中街鸣钟。按 [M] 查看灯位。",
          "守夜 傀师",
        ],
        [
          "北境驿路",
          "按 [F10] 打开驿路。护送灯车时按 [9] 跟车、拦截或维修，按 [M] 查看驿路。中途回港，灯车会在安全站等你，未完成的路段需要重走。",
          "护送 道路 驿站 检查点",
        ],
        [
          "随身机关",
          "首次送达后可携带机关，按 [18] 使用。棘索匣与月梭可按住瞄准，松开发射，右键取消。再按一次可收索或提前折返。",
          "北境 驿路 灯车 钩索",
        ],
      ],
    ],
    [
      "掌舵与航会",
      "从东岸船坞起航",
      [
        [
          "七帆之约",
          "在城里按 [8] 掌舵，初航可借船。点击水面驶向目的地。按 [M] 查看水道，[F1] 查海上操作。要先回港，尽量把这一段航程跑完。",
          "海战 帆船 出海 航行 操作",
        ],
        [
          "炮火与船钟",
          "按住 [0] 转炮射击，按住右键指向射击。按 [1] 鸣钟弹回炮火，按 [8] 呼叫随行海员。小队的远征路线会改变海员的本领。",
          "七帆之约 瞄准 海战",
        ],
        [
          "登上沉锚号",
          "末航靠舷后可以回港换装再战。上甲板后按 [M] 观察绞盘和主桅。让木桩挡住霍岑的直钩，趁他拔锚时出手。注意锚钩回程。",
          "七帆之约 海战 登舰 瑟尔 船长",
        ],
        [
          "四海航会",
          "开市并把议事厅升至二级后，按 [F7] 签航单。沿岸最稳，护航需要横版小队沿指定路线战斗。船队入港后结算贸易收入。",
          "商船 港印 金币",
        ],
        [
          "深海救援",
          "深海遇险时可亲自登船。先抢甲板上的三只货箱，再打断双腕，击碎心钟。获胜后可获得装备，贸易收入另算。",
          "四海航会 商船",
        ],
      ],
    ],
    [
      "镜头与存档",
      "把霜港带去另一台电脑",
      [
        [
          "按键与画质",
          "按 [Esc] 暂停 3D 战斗，在「键鼠与战场」改键、切换鼠标瞄准、查看帧率。镜头晃动较大时可将打击反馈调为静稳。按 [F11] 切换全屏。",
          "设置 性能 卡顿 音效 震动 眩晕 打击感",
        ],
        [
          "定格战斗",
          "按 [F2] 切换战斗视角，中键拖动环视，滚轮调距离。按 [F3] 定格，[Tab] 换主体，[V] 只看主体或恢复全场。左键环视，右键平移，[L] 补光，[F] 保存原图。",
          "截图 留影 拍照 近景",
        ],
        [
          "保存城景",
          "建城时按 [V] 观景，左右方向键切换视角。用滚轮放大，拖动取景，数字零复位，按 [L] 换光照。点「保存风景」下载无界面图片。",
          "截图 拍照 留影",
        ],
        [
          "回城与保存",
          "战斗中按 [T] 查看回城时能带走的收获。角色和城市会在本机自动保存。关闭游戏不会保留正在进行的战斗。旧版 SimLife 使用独立存档。",
          "退出 保存进度 读档 撤退",
        ],
        [
          "换电脑",
          "先回城，按 [Esc] 选「存档管理」导出 JSON 文件。另一台电脑初次进港前可直接导入。已有进度时，在存档管理中导入，核对角色、时间和城市后再确认。",
          "下载 备份 恢复 转移 数据 丢失 更新",
        ],
      ],
    ],
  ];

  const norm = (text) => text.normalize("NFKC").toLowerCase().trim();
  function index(hot, right) {
    const rows = [];
    // Only predefined control labels become markup. Search text stays in the input.
    const bind = (n) => (/^\d+$/.test(n) ? hot(Number(n)) : n);
    sections.forEach(([chapter, , all], part) => {
      for (const [name, words, terms] of all) {
        const keys = [];
        const body = words
          .replace("{right}", ["普攻", "霜旋", "天陨", "雷链", "架挡", "蓄力"][right])
          .replace(/\[([^\]]+)\]/g, (_, id) => {
            const code = bind(id);
            keys.push(norm(code));
            return `<kbd>${code}</kbd>`;
          });
        const heading = norm(name);
        const text = norm([chapter, name, terms, body.replace(/<kbd>[^<]+<\/kbd>/g, "")].join(" "));
        rows.push({ part, name, chapter, heading, text, body, keys });
      }
    });
    return rows;
  }

  function find(rows, search) {
    const terms = norm(search)
      .split(/\s+/)
      .filter(Boolean)
      .map((t) => (t === "space" ? "空格" : t === "escape" ? "esc" : t.replace(/^numpad(\d)$/, "n$1")));
    if (!terms.length) return [];
    return rows
      .filter((row) =>
        terms.every(
          (t) =>
            row.keys.includes(t) ||
            (!/^(?:f\d+|n\d|shift|tab|esc|[a-z0-9])$/.test(t) && row.text.includes(t)),
        ),
      )
      .sort(
        (a, b) =>
          Number(terms.some((t) => b.heading.includes(t))) - Number(terms.some((t) => a.heading.includes(t))),
      );
  }

  function chapter(g) {
    if (g.town) return 0;
    if (g.boarding || g.wreck) return 7;
    if (g.siege || g.caravan || g.vigil) return 6;
    if (g.delve || g.trail || g.finale || g.leg || g.zone > 2) return 5;
    return 1;
  }

  function open(g, { title, btn, hot, pc }) {
    const rows = index(hot, pc.right);
    let part = chapter(g);
    const links = sections
      .map(
        ([name], i) =>
          `<button data-section="${i}" aria-controls="folio"><span>0${i + 1}</span>${name}</button>`,
      )
      .join("");
    title(
      "操作指南",
      `<div id="handbook">
      <aside><strong>操作指南</strong><nav aria-label="指南目录">${links}</nav>
        ${btn("menu", "返回设置　<kbd>Esc</kbd>")}</aside>
      <div class="folio">
        <div class="folio-tools">
          <label><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
          <circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></svg>
          <input id="manualQuery" type="search" maxlength="40" autocomplete="off" spellcheck="false" aria-label="搜索全部章节或按键" placeholder="搜索玩法或当前按键" aria-controls="folio" />
          <kbd>/</kbd></label>${btn("controls", "键鼠与战场")}</div>
        <div class="folio-heading" role="status"></div>
        <div id="folio" data-scroll role="region" aria-label="操作与技巧" tabindex="0"></div>
      </div>
    </div>`,
      true,
    );
    const root = document.getElementById("handbook");
    const query = root.querySelector("input");
    const list = root.querySelector("#folio");
    const count = root.querySelector(".folio-heading");
    const buttons = Array.from(root.querySelectorAll("[data-section]"));
    function render() {
      const filtered = !!norm(query.value);
      const articles = filtered ? find(rows, query.value) : rows.filter((row) => row.part === part);
      for (const [i, button] of buttons.entries())
        button.setAttribute("aria-pressed", String(!filtered && i === part));
      count.innerHTML = filtered
        ? `全部章节　·　${articles.length} 条结果`
        : `${sections[part][1]}<span>${articles.length} 条　·　←　→　翻页</span>`;
      list.innerHTML = articles.length
        ? articles
            .map(
              (row) =>
                `<article><h3>${row.name}${filtered ? `<span>${row.chapter}</span>` : ""}</h3><p>${row.body}</p></article>`,
            )
            .join("")
        : "<article><h3>没有找到相关条目</h3><p>试试“格挡”“路书”或“存档”，也可以直接搜按键。按 <kbd>Esc</kbd> 清除搜索。</p></article>";
      list.scrollTop = 0;
    }
    function select(next) {
      part = next;
      query.value = "";
      render();
    }
    for (const [i, button] of buttons.entries()) button.onclick = () => select(i);
    query.oninput = render;
    render();
    return (e) => {
      if (e.code === "F11") return false;
      if (e.isComposing || e.keyCode === 229) return true;
      const input = e.target === query;
      if (((e.ctrlKey || e.metaKey) && e.code === "KeyF") || (!input && e.code === "Slash" && !e.altKey)) {
        e.preventDefault();
        query.focus();
        query.select();
        return true;
      }
      if (e.ctrlKey || e.altKey || e.metaKey) return false;
      if (e.code === "Escape" && (query.value || e.repeat)) {
        e.preventDefault();
        if (!e.repeat) select(part);
        list.focus();
        return true;
      }
      if (input && e.code !== "Escape") {
        if (e.code === "Enter" || e.code === "ArrowDown") {
          e.preventDefault();
          list.focus();
        }
        return true;
      }
      if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
        e.preventDefault();
        select((part + sections.length + (e.code === "ArrowLeft" ? -1 : 1)) % sections.length);
        list.focus();
        return true;
      }
      return false;
    };
  }
  return { index, find, chapter, open };
})();
if (typeof module !== "undefined") module.exports = FrostHandbook;
