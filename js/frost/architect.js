"use strict";
// Visual blueprints never contain stock, workers, family standing, defence
// or the speed of a road. The nine construction digits can carry one
// immutable picture. For houses a second, independent suffix carries furniture. Reusing a plan never grants a regional design or a
// border, and changing the owner's flag later cannot alter a house.
const FrostArchitect = (() => {
  const empty = "000000000";
  const props = ["留空", "花丛", "灌木", "长椅", "庭灯", "景石", "丝柏", "花盆"];
  const homes = [
    ["屋型", ["双坡长屋", "陡顶山墙", "四坡歇山", "十字翼楼", "八角塔屋"]],
    ["层数", ["随安居", "一层", "二层", "三层"]],
    ["外墙", ["象牙灰泥", "赭黄砂岩", "绯红砖", "海青灰泥", "烟灰砌石", "栗色木板"]],
    ["梁架", ["素面", "立柱", "斜撑", "菱花"]],
    ["门廊", ["钉木门", "石拱门", "覆瓦雨廊", "彩布篷", "双柱门楼"]],
    ["窗饰", ["格窗", "彩百叶", "尖拱花窗", "凸窗", "栏台"]],
    ["屋脊", ["素脊", "砖烟囱", "双天窗", "铜风标", "钟亭"]],
  ];
  const wing = ["无", "花槽", "酒桶架", "柴棚", "采光耳房"];
  const slots = ["左后", "中后", "右后", "左前", "中前", "右前"];
  const families = {
    house: {
      name: "民居",
      k: 1,
      fields: [...homes, ["左厢", wing], ["右厢", wing]],
      designs: [
        ["渔火小筑", "000211112", 1],
        ["蔷薇商邸", "122343241", 0],
        ["石港行馆", "234124321", 2],
        ["风舵公馆", "333334413", 4],
        ["暮钟塔舍", "424242434", 3],
      ],
    },
    court: {
      name: "庭院",
      k: 21,
      fields: [
        ["铺地", ["草甸", "砂岩砖", "细砾径", "罗盘花砖", "浅水池", "河卵石"]],
        ["中央", ["留空", "山梨树", "蔷薇拱架", "海燕铜像", "三叠泉", "八角亭", "三枝路灯", "苔岩"]],
        ["后界", ["敞开", "松木篱", "绿篱", "石栏", "藤花架", "锻铁栏"]],
        ...slots.map((label) => [label, props]),
      ],
      designs: [
        ["山梨小庭", "012212131", 4],
        ["蔷薇花门", "124717101", 3],
        ["航星泉庭", "343404707", 1],
        ["观潮亭", "153646303", 2],
        ["海燕池", "430515000", 2],
        ["连池", "400000000", 2],
        ["归港灯市", "165707303", 0],
        ["草坪", empty, 5],
      ],
    },
    street: {
      name: "街道",
      k: 0,
      fields: [
        ["路面", ["原路", "灰石", "赤陶砖", "海青石", "玄武岩", "金沙岩"]],
        ["路缘", ["原样", "石灰岩", "枕木", "赤砖", "铜包边"]],
        ["灯位", ["随街", "不设灯", "西北", "东北", "西南", "东南", "对角双灯"]],
        ["路心", ["留空", "航星", "双菱", "铜环", "拼砖"]],
        ["路旁", ["留空", "野花", "绿丛", "花钵"]],
      ],
      designs: [
        ["灯塔街", "146110000", 4],
        ["陶匠巷", "235420000", 0],
        ["潮汐步道", "314210000", 1],
        ["黑石大道", "443300000", 3],
        ["砂岩花街", "516030000", 5],
        ["乡间小路", "021010000", 0],
      ],
    },
    yard: {
      name: "门前",
      k: 3,
      fields: [
        ["铺地", ["原样", "青石", "陶板", "白石", "砂岩", "墨石"]],
        ["镶边", ["素边", "金铜", "海青", "红陶", "玄铁"]],
        ["门灯", ["不加灯", "左灯", "右灯", "双灯"]],
        ["迎门", ["留空", "铜星", "织毯", "花砖"]],
        ...["左前", "右前", "左后", "右后"].map((label) => [
          label,
          ["留空", "花坛", "香草", "路桩", "旗幡"],
        ]),
      ],
      designs: [
        ["商会门庭", "213321440", 4],
        ["花市门廊", "331211220", 3],
        ["石港外院", "543133110", 2],
        ["渔人铺面", "122120340", 1],
      ],
    },
  };
  const family = (k) => {
    if (k === 0 || k === 17) return "street";
    if (k === 1) return "house";
    if (k === 21) return "court";
    if (Number.isInteger(k) && k >= 2 && k <= 20 && ![4, 10, 16, 18].includes(k)) return "yard";
    return "";
  };
  // Reserve unused positions. A future version can reject ambiguous old
  // plans instead of interpreting unvalidated numbers as new components.
  const max = Object.fromEntries(
    Object.entries(families).map(([id, v]) => [
      id,
      Array.from(empty, (_, i) => (v.fields[i]?.[1].length || 1) - 1),
    ])
  );
  // A design is inspected many times during a drag or town rebuild.
  // Keep only the validated strings, independent of the active save.
  const stitch = () => (typeof module !== "undefined" ? require("./stitch") : FrostStitch);
  const fired = new Map();
  const lodge = () => (typeof module !== "undefined" ? require("./lodge") : FrostLodge);
  const beforeRoom = (craft) => (craft?.includes("~") ? craft.slice(0, craft.indexOf("~")) : craft);
  const inside = (craft) => (craft?.includes("~") ? craft.slice(craft.indexOf("~")) : "");
  const room = (craft) =>
    typeof craft === "string" && craft.includes("~") ? lodge().read(inside(craft)) : null;
  function furnish(craft, p) {
    if (p === null) return beforeRoom(craft);
    const note = lodge().pack(p);
    return note ? beforeRoom(craft) + note : craft;
  }
  function pattern(craft) {
    if (typeof craft === "string") craft = beforeRoom(craft);
    if (
      typeof craft !== "string" ||
      craft.length <= 9 ||
      craft[9] !== "." ||
      craft.length !== 10 + stitch().length
    )
      return null;
    const code = craft.slice(10);
    if (fired.has(code)) return fired.get(code);
    const W = stitch(),
      piece = W.decode(code);
    if (!piece || piece.edge !== 0 || piece.dots === W.blank || W.encode(piece) !== code) return null;
    if (fired.size >= 256) fired.delete(fired.keys().next().value);
    fired.set(code, piece.dots);
    return piece.dots;
  }
  function decorate(craft, dots) {
    const base = craft.slice(0, 9);
    const W = stitch();
    if (dots === W.blank) return base + inside(craft);
    const ticket = W.encode({ dots, edge: 0 });
    return ticket ? base + "." + ticket + inside(craft) : craft;
  }
  function valid(k, craft) {
    if (craft === undefined) return true;
    const limits = max[family(k)];
    if (!limits || typeof craft !== "string" || !/^[0-9]{9}/.test(craft)) return false;
    if (craft.length !== 9) {
      if (craft.length > 10 + stitch().length + lodge().max) return false;
      if (craft.includes("~") && (k !== 1 || !room(craft))) return false;
      if (beforeRoom(craft).length !== 9 && !pattern(craft)) return false;
    }
    for (let i = 0; i < 9; i++) if (+craft[i] > limits[i]) return false;
    return true;
  }
  function set(craft, index, value) {
    return craft.slice(0, index) + value + craft.slice(index + 1);
  }
  function label(t) {
    const group = families[family(t.k)];
    if (!group || !t.craft || !valid(t.k, t.craft)) return "";
    if (pattern(t.craft))
      return { house: "彩釉门牌", street: "釉画花砖", yard: "彩釉门庭", court: "釉画庭院" }[family(t.k)];
    const preset = group.designs.find(([, craft]) => beforeRoom(t.craft) === craft);
    if (preset) return preset[0];
    if (t.k === 21 && t.craft[1] !== "0") return group.fields[1][1][+t.craft[1]];
    return group.fields[0][1][+t.craft[0]];
  }
  // Landscape parcels are not a free wall. Low planting and paving stay
  // passable. Work out the highest feature for labels and roof cutaway.
  const centerTop = [0.08, 3.79, 2.72, 2.66, 1.86, 3.64, 3.22, 1.71];
  const fenceTop = [0, 0.93, 1.08, 1.05, 2.06, 1.13];
  const plantTop = [0, 0.51, 0.65, 0.95, 1.63, 0.73, 1.81, 0.75];
  function height(t) {
    const a = t.craft || empty;
    let y = Math.max(0.12, centerTop[+a[1]], fenceTop[+a[2]]);
    for (let i = 3; i < 9; i++) y = Math.max(y, plantTop[+a[i]]);
    return t.l === 2 || (a.length > 9 && a[0] === "4") ? Math.max(y, 0.228) : y;
  }
  return {
    empty,
    families,
    family,
    valid,
    label,
    set,
    slots,
    height,
    pattern,
    decorate,
    room,
    furnish,
    inside,
  };
})();
if (typeof module !== "undefined") module.exports = FrostArchitect;
