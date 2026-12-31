"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const H = require("../../js/frost/handbook");
const PC = require("../../js/frost/desktop");

test("first outings explain both gate choices, return from water and the actual mount key", () => {
  const pc = PC.fresh();
  assert(PC.assign(pc, 9, "Numpad0"));
  const rows = H.index((i) => PC.hot(pc, i), pc.right);
  assert.match(H.find(rows, "改绑")[0].body, /键鼠与战场/);
  assert.deepEqual(H.find(rows, "手记直达")[0].keys, ["f1", "7", "8", "9"]);
  assert.deepEqual(H.find(rows, "行旅画匣")[0].keys.slice(-3), ["1", "6", "enter"]);
  assert.match(H.find(rows, "出北门散心")[0].body, /「出城」.*出城后.*F1.*「续探」/);
  assert.match(H.find(rows, "踏印追斩 金痕")[0].body, /疾步.*1\.92 秒.*普攻.*武技/);
  assert.match(H.find(rows, "原铸 回火")[0].body, /<kbd>V<\/kbd>.*原铸与回火.*<kbd>C<\/kbd>.*试穿/);
  const trip = H.find(rows, "续探 回城")[0];
  assert.equal(trip.chapter, "旷野与水路");
  assert.match(H.find(rows, "双台试锋")[0].body, /<kbd>1<\/kbd>.*<kbd>4<\/kbd>.*<kbd>B<\/kbd>.*九场/);
  assert.match(H.find(rows, "自动配装")[0].body, /<kbd>I<\/kbd>.*<kbd>Y<\/kbd>.*<kbd>A<\/kbd>.*撤销/);
  assert.match(H.find(rows, "接路 石板")[0].body, /<kbd>1<\/kbd>.*<kbd>U<\/kbd>.*核价/);
  assert.match(H.find(rows, "多站 路线")[0].body, /<kbd>R<\/kbd>.*六站.*<kbd>X<\/kbd>.*拉开距离/);
  assert.match(H.find(rows, "地标取景 人物入画")[0].body, /<kbd>B<\/kbd>.*<kbd>V<\/kbd>.*原构图/);
  assert.match(H.find(rows, "避兽 手记")[0].body, /<kbd>X<\/kbd>.*金线.*蓝线/);
  assert.match(H.find(rows, "六境针稿")[0].body, /<kbd>J<\/kbd>.*<kbd>V<\/kbd>.*织旗坊/);
  assert.match(H.find(rows, "家具 样板")[0].body, /<kbd>V<\/kbd>.*陈设.*保留内装/);
  assert.match(H.find(rows, "入室 参观")[0].body, /<kbd>J<\/kbd>.*<kbd>U<\/kbd>.*回到街上/);
  assert.match(
    H.find(rows, "作画 远征")[0].body,
    /<kbd>F3<\/kbd>.*<kbd>P<\/kbd>.*横版远征.*<kbd>Shift<\/kbd>/
  );
  assert.match(H.find(rows, "画匣 换画")[0].body, /<kbd>F1<\/kbd>.*<kbd>8<\/kbd>.*<kbd>P<\/kbd>.*悬挂/);
  assert.match(H.find(rows, "花砖 战旗")[0].body, /<kbd>G<\/kbd>.*彩釉.*<kbd>Z<\/kbd>.*拓样/);
  assert.deepEqual(trip.keys, ["enter", "f1", "t", "shift", "g"]);
  assert.match(trip.body, /北门.*「续探」.*下水处/);
  assert.match(H.find(rows, "骑行 Numpad0")[0].body, /<kbd>N0<\/kbd> 骑上赤麋/);
});

test("every help topic resolves its own keys against this PC's current bindings", () => {
  const pc = PC.fresh();
  assert(PC.assign(pc, 6, "Numpad2"));
  assert(PC.assign(pc, 0, "Digit7"));
  assert(PC.assign(pc, 18, "Digit0"));
  const ids = new Set();
  const rows = H.index((i) => {
    assert(PC.names[i]);
    ids.add(i);
    return PC.hot(pc, i);
  }, 5);
  assert.equal(new Set(rows.map((row) => row.name)).size, rows.length);
  assert.equal(new Set(rows.map((row) => row.part)).size, 11);
  assert.equal(ids.size, pc.keys.length);
  assert.ok(rows.length >= 45);
  assert.ok(rows.every((row) => !row.body.match(/undefined|\[|\]|\{|\}/)));
  assert.match(H.find(rows, "  格挡   Numpad2 ")[0].body, /<kbd>N2<\/kbd>/);
  assert.match(H.find(rows, "闪避  右键")[0].body, /当前为 蓄力/);
  assert.match(H.find(rows, "战术沙盘 追影")[0].body, /<kbd>F9<\/kbd>/);
  assert.match(H.find(rows, "信隼飞递 截鸦")[0].body, /<kbd>7<\/kbd> 扑击/);
  assert.match(H.find(rows, "飞递 接手")[0].body, /保留原成绩/);
  assert.deepEqual(
    H.find(rows, "j").map((row) => row.name),
    ["入室参观", "炉边拜访", "住户与房契", "誓石钟坊", "跟着粮车走", "寻迹与六境针稿", "一次走六站"]
  );
  assert.match(H.find(rows, "常平仓 麦田")[0].body, /<kbd>Y<\/kbd>/);
  assert.match(H.find(rows, "逐户粮历 过冬")[0].body, /<kbd>Home<\/kbd>/);
  assert.match(H.find(rows, "两岸同粮 半粮")[0].body, /双粮分两轮发/);
  assert.match(H.find(rows, "缺餐 街市")[0].body, /门牌.*<kbd>Y<\/kbd>/);
  assert.match(H.find(rows, "炉边拜访")[0].body, /<kbd>E<\/kbd>.*起居.*<kbd>J<\/kbd>.*<kbd>Q<\/kbd>.*家书/);
  assert.match(H.find(rows, "房契 商户")[0].body, /<kbd>3<\/kbd>.*工匠户.*商户.*<kbd>N<\/kbd>.*椅子/);
  assert.match(H.find(rows, "挂钟 石碑")[0].body, /<kbd>T<\/kbd>.*<kbd>J<\/kbd>.*<kbd>Q<\/kbd>.*<kbd>G<\/kbd>/);
  const snow = H.find(rows, "第一场雪");
  assert.equal(snow.length, 5);
  assert.equal(H.find(rows, "第一场雪   庄园")[0].name, "第一场雪 · 庄园");
  assert.equal(H.find(rows, "第一场雪   储粮街")[0].name, "第一场雪 · 储粮街");
  assert.match(snow[0].body, /<kbd>P<\/kbd>.*休整.*<kbd>F6<\/kbd>/);
  assert.match(H.find(rows, "过冬 J5")[0].body, /73 木、29 铁、54 金/);
  assert.match(H.find(rows, "第一场雪 J3")[0].body, /试铺 J3 街市/);
  assert.match(H.find(rows, "第一场雪 H1")[0].body, /望火楼.*逐户粮历/);
  assert.match(H.find(rows, "散货 贸易")[0].body, /每档每天前四船/);
  assert.equal(H.find(rows, "回看 F3 慢放")[0].name, "秘境回看");
  assert.match(H.find(rows, "秘境回看 End")[0].body, /记录当前波次/);
  assert.match(H.find(rows, "航迹 词缀")[0].body, /<kbd>F9<\/kbd>/);
  assert.equal(H.find(rows, "０")[0].name, "随身机关");
  assert.equal(H.find(rows, "７").length, 6);
  assert(H.find(rows, "７").some((r) => r.name === "踏印追斩"));
  assert(H.find(rows, "７").some((r) => r.name === "手记直达"));
  assert(H.find(rows, "F1").every((row) => row.keys.includes("f1")));
  assert.deepEqual(H.find(rows, "Space"), H.find(rows, "空格"));
  assert.deepEqual(H.find(rows, "ESCAPE"), H.find(rows, "Esc"));
  assert.deepEqual(H.find(rows, "      "), []);
  assert.deepEqual(H.find(rows, "<input>"), []);
  assert.equal(H.find(rows, "换电脑")[0].name, "换电脑");
  assert.match(H.find(rows, "金穗庭 渔灯巷")[0].body, /<kbd>F6<\/kbd>.*<kbd>K<\/kbd>.*试铺/);
  assert.match(H.find(rows, "图册 换机")[0].body, /带走全册.*<kbd>O<\/kbd>.*样式/);
  assert.match(H.find(rows, "营造所 住宅")[0].body, /<kbd>N<\/kbd>/);
  assert.match(H.find(rows, "定业 行会府邸")[0].body, /<kbd>U<\/kbd>/);
  assert.match(H.find(rows, "公共庭园 绿化")[0].body, /住户景观加一/);
  assert.match(H.find(rows, "生存 难度")[0].body, /最多补两份/);
  const refit = H.find(rows, "披风 原装 对照")[0];
  assert.equal(refit.name, "原装和试穿");
  assert.match(refit.body, /<kbd>C<\/kbd>.*保存造型/);
  assert.match(H.find(rows, "夜渡 追击")[0].body, /<kbd>N2<\/kbd>/);
  assert.match(H.find(rows, "荆轮回旋 破招")[0].body, /<kbd>N2<\/kbd>/);
  for (const { name } of require("../../js/frost/regalia").reprises)
    assert.equal(H.find(rows, name)[0].name, "四阶再袭");
  assert.match(H.find(rows, "驮队 传灯")[0].body, /<kbd>\/<\/kbd>/);
  assert.match(H.find(rows, "货箱 离线")[0].body, /最多存六箱/);
  assert.match(H.find(rows, "折星铃")[0].body, /三孔/);
  assert.match(H.find(rows, "九室 绕行")[0].body, /优先避战/);
  for (const row of rows) assert.equal(H.find(rows, row.name)[0].name, row.name);
});

test("pause reference selects the right chapter even when encounters share a zone", () => {
  const rows = H.index((i) => PC.hot(PC.fresh(), i), 2);
  const label = (g) => rows.find((row) => row.part === H.chapter({ zone: 1, ...g })).chapter;
  assert.equal(label({ town: true }), "初到霜港");
  assert.equal(label({ range: {} }), "旷野与水路");
  assert.match(H.find(rows, "划船 水路")[0].body, /放舟/);
  assert.match(H.find(rows, "浮漂和鱼线")[0].body, /收线/);
  assert.match(H.find(rows, "骑行")[0].body, /赤麋/);
  assert.match(H.find(rows, "风暴 引雷")[0].body, /蓝圈.*变金.*镶孔.*余波/);
  assert.match(H.find(rows, "棘林守誓 猎获")[0].body, /方向键.*装备箱/);
  assert.match(H.find(rows, "试戴 银叶冠")[0].body, /旋转.*采用搭配.*扎营后保存/);
  assert.match(H.find(rows, "放隼 航拍")[0].body, /<kbd>F6<\/kbd>/);
  assert.match(H.find(rows, "纸鸢 东港")[0].body, /<kbd>Tab<\/kbd>/);
  assert.equal(H.find(rows, "驿道 传灯 Y")[0].name, "试铺一条驿道");
  assert.match(H.find(rows, "驿道 撤销")[0].body, /<kbd>Ctrl<\/kbd>.*<kbd>Z<\/kbd>/);
  assert.match(H.find(rows, "北门 路印")[0].body, /30 米/);
  assert.match(H.find(rows, "驿道 退还")[0].body, /余量/);
  for (const mode of ["siege", "vigil", "caravan"]) assert.equal(label({ [mode]: {} }), "守夜与驿路");
  for (const mode of ["wreck", "boarding"]) assert.equal(label({ [mode]: {} }), "掌舵与航会");
  for (const mode of ["delve", "leg", "trail", "finale"]) assert.equal(label({ [mode]: {} }), "秘境与归航");
  assert.equal(label({ moot: {} }), "会猎与海岬");
  assert.match(H.find(rows, "三旗远猎 航图")[0].body, /战败或撤回/);
  assert.match(H.find(rows, "引航灯 绿灯")[0].body, /<kbd>Z<\/kbd>/);
  assert.match(H.find(rows, "灯匠 订制券")[0].body, /点亮六盏/);
  assert.match(H.find(rows, "自绣纹章 盾牌")[0].body, /取战旗针稿.*<kbd>S<\/kbd>.*保存纹章.*战旗不变/);
  assert.match(H.find(rows, "织纹码 纹章码")[0].body, /FH.*WX1.*区分大小写/);
  assert.match(H.find(rows, "织纹码 九曜")[0].body, /绣边/);
  assert.equal(label({ gale: {} }), "会猎与海岬");
  assert.match(H.find(rows, "疾步 雷矛")[0].body, /蓝圈/);
  assert.match(H.find(rows, "烈火 霜潮 惊雷 掷旗")[0].body, /<kbd>Z<\/kbd>/);
  assert.equal(label({ practice: {} }), "战斗与走位");
  assert.equal(label({ zone: 0 }), "战斗与走位");
});
