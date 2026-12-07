/* 园区布局与景点数据 — 全园坐标的唯一出处
 * 坐标系：米；原点为岛心，+X 向东，+Z 向南（北为 -Z）。
 * 地面纹理绘制、景点基座、树木/路灯布点都从这里取数，保证彼此对齐。 */

export const ISLAND_R = 222;          // 岛屿半径（约 440m 见方）
export const PLAZA_R = 34;            // 中央广场半径（与祈年塔样板同规格）
export const RING_R = 96;             // 环形主路半径
export const LAKE = { x: -133, z: -5, r: 54 };          // 月湖
export const HILL = { x: 10, z: -142, r: 80, h: 15 };   // 北侧矮丘

// 矮丘高度函数（球冠压扁），供基座/物件贴地使用
export function hillHeight(x, z) {
  const dx = x - HILL.x, dz = z - HILL.z;
  const q = (dx * dx + dz * dz) / (HILL.r * HILL.r);
  if (q >= 1) return 0;
  return HILL.h * Math.sqrt(1 - q);
}

/* 10 个景点。y 为基座落点高度（湖心/丘顶特殊处理），r 为占位基座半径。
 * intro 为原创介绍文案；game 为后续阶段小游戏名占位（本阶段统一筹备中）。 */
export const SPOTS = [
  { id: 'pagoda',    no: 1,  name: '祈年塔',   x: 0,    z: 0,    y: 0,  r: 0,
    intro: '七层灯塔立在园心，檐角挂满红灯笼——登高把新岁的愿望，说给满天星星听。' },
  { id: 'gate',      no: 2,  name: '迎春门',   x: 0,    z: 152,  y: 0,  r: 8,
    intro: '朱漆大门高悬春联，跨过这道门槛，一整年的福气都跟着进门。' },
  { id: 'oldstreet', no: 3,  name: '古镇灯街', x: 128,  z: -18,  y: 0,  r: 9,
    intro: '青石板路灯笼巷，小店鳞次栉比，年味从街口一路飘到街尾。' },
  { id: 'lake',      no: 4,  name: '月湖泛舟', x: -133, z: -5,   y: 0,  r: 7,
    intro: '一叶小舟摇碎月影，湖心亭里，藏着还没说完的故事。' },
  { id: 'wheel',     no: 5,  name: '星环摩天轮', x: -102, z: -98, y: 0,  r: 9,
    intro: '转到最高处时悄悄许愿，据说会被整片夜空听见。' },
  { id: 'coaster',   no: 6,  name: '金龙过山车', x: 10,  z: -142, y: HILL.h, r: 9,
    intro: '金龙盘山呼啸而下，胆子大的人，总是先一步看到春天。' },
  { id: 'carousel',  no: 7,  name: '木马灯庭', x: 118,  z: -88,  y: 0,  r: 8,
    intro: '彩灯木马转个不停，童心转满一圈，快乐就加一倍。' },
  { id: 'stage',     no: 8,  name: '祈年戏台', x: 138,  z: 62,   y: 0,  r: 8,
    intro: '锣鼓一响，好戏开场；台下摇着拨浪鼓，只等压轴那一出。' },
  { id: 'food',      no: 9,  name: '庙会食街', x: 98,   z: 118,  y: 0,  r: 9,
    intro: '糖葫芦、烤红薯、热汤圆——逛庙会之前，先把胃安顿好。' },
  { id: 'tree',      no: 10, name: '祈愿福树', x: -102, z: 108,  y: 0,  r: 8,
    intro: '把心愿写在红绸上系满枝头，风一吹，满树都是回音。' },
];

export function spotById(id) {
  return SPOTS.find(s => s.id === id) || null;
}
