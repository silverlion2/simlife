"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const H = require("../../js/frost/handbook");
const PC = require("../../js/frost/desktop");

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
  assert.equal(new Set(rows.map((row) => row.part)).size, 10);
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
    ["跟着粮车走"]
  );
  assert.match(H.find(rows, "常平仓 麦田")[0].body, /<kbd>Y<\/kbd>/);
  assert.match(H.find(rows, "逐户粮历 过冬")[0].body, /<kbd>Home<\/kbd>/);
  assert.match(H.find(rows, "两岸同粮 半粮")[0].body, /双粮分两轮发/);
  assert.match(H.find(rows, "缺餐 街市")[0].body, /门牌.*<kbd>Y<\/kbd>/);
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
  assert.equal(H.find(rows, "７").length, 4);
  assert(H.find(rows, "F1").every((row) => row.keys.includes("f1")));
  assert.deepEqual(H.find(rows, "Space"), H.find(rows, "空格"));
  assert.deepEqual(H.find(rows, "ESCAPE"), H.find(rows, "Esc"));
  assert.deepEqual(H.find(rows, "      "), []);
  assert.deepEqual(H.find(rows, "<input>"), []);
  assert.equal(H.find(rows, "换电脑")[0].name, "换电脑");
  assert.match(H.find(rows,"营造所 住宅")[0].body,/<kbd>N<\/kbd>/);
  assert.match(H.find(rows,"定业 行会府邸")[0].body,/<kbd>U<\/kbd>/);
  assert.match(H.find(rows,"公共庭园 绿化")[0].body,/住户景观加一/);
  assert.match(H.find(rows,"生存 难度")[0].body,/最多补两份/);
  const refit = H.find(rows, "披风 原装 对照")[0];
  assert.equal(refit.name, "原装和试穿");
  assert.match(refit.body, /<kbd>C<\/kbd>.*保存造型/);
  assert.match(H.find(rows, "夜渡 追击")[0].body, /<kbd>N2<\/kbd>/);
  assert.match(H.find(rows, "荆轮回旋 破招")[0].body, /<kbd>N2<\/kbd>/);
  for (const { name } of require("../../js/frost/regalia").reprises)
    assert.equal(H.find(rows, name)[0].name, "四阶再袭");
  assert.match(H.find(rows, "折星铃")[0].body, /三孔/);
  assert.match(H.find(rows, "九室 绕行")[0].body, /优先避战/);
  for (const row of rows) assert.equal(H.find(rows, row.name)[0].name, row.name);
});

test("pause reference selects the right chapter even when encounters share a zone", () => {
  const rows = H.index((i) => PC.hot(PC.fresh(), i), 2);
  const label = (g) => rows.find((row) => row.part === H.chapter({ zone: 1, ...g })).chapter;
  assert.equal(label({ town: true }), "初到霜港");
  for (const mode of ["siege", "vigil", "caravan"]) assert.equal(label({ [mode]: {} }), "守夜与驿路");
  for (const mode of ["wreck", "boarding"]) assert.equal(label({ [mode]: {} }), "掌舵与航会");
  for (const mode of ["delve", "leg", "trail", "finale"]) assert.equal(label({ [mode]: {} }), "秘境与归航");
  assert.equal(label({ moot: {} }), "会猎与海岬");
  assert.match(H.find(rows, "三旗远猎 航图")[0].body, /战败或撤回/);
  assert.match(H.find(rows, "引航灯 绿灯")[0].body, /<kbd>Z<\/kbd>/);
  assert.match(H.find(rows, "灯匠 订制券")[0].body, /点亮六盏/);
  assert.match(H.find(rows, "织纹码 九曜")[0].body, /绣边/);
  assert.equal(label({ gale: {} }), "会猎与海岬");
  assert.match(H.find(rows, "疾步 雷矛")[0].body, /蓝圈/);
  assert.match(H.find(rows, "烈火 霜潮 惊雷 掷旗")[0].body, /<kbd>Z<\/kbd>/);
  assert.equal(label({ practice: {} }), "战斗与走位");
  assert.equal(label({ zone: 0 }), "战斗与走位");
});
