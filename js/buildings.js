"use strict";

/* ============================================================
   长沙·新年 — 核心区自建建筑群（主题无关的地图框架模块）

   核心区（五一商圈 / 黄兴路 / 沿江 / 杜甫江阁 / 天心阁一带，
   bbox lng 112.955–112.995 / lat 28.175–28.215）内的普通建筑，
   不用瓦片 fill-extrusion 的统一纸盒子，而是用真实
   OpenStreetMap 建筑轮廓（Overpass 拉取、离线打包在
   assets/core-osm.json，ODbL，基准 2026-12-07）自建三维
   建筑群：按类型分套件的立面语言 + 屋顶附件 + 光照分级。

   数据口径（与打包文件同源统计）：
   · 打包文件每栋为 [wayId, 高度, 高度来源, 轮廓]，来源
     2=height 标签直读、1=building:levels×3.2m、0=无标签。
     打包时未保留建筑类型标签，故类型分类用高度+占地+街区
     先验（见 classify），报告中如实标注。
   · 来源 0 的高度在本模块按「分区先验」重新估算（街区
     基线层数 × 占地微调，way id 为种子），不沿用打包时的
     旧估算；来源 1/2 的真实数据不动。

   建筑类型套件（阈值见 classify，报告中列明）：
   · shop  临街商铺楼：底层店面暖光带 + 上层住宅式窗格
   · residential 居民楼：小密窗格、暖黄亮窗、部分屋顶水箱
     与女儿墙
   · office 写字楼：玻璃幕墙、冷色亮窗、平顶冠部线条
   · tower 塔楼：竖向分格、顶部收分体块 + 塔冠灯带

   光照分级（圣诞版密恐教训，参数上限写死）：
   · 街区分三档：五一商圈 1.0 / 沿江 .85 / 居民区 .65
   · 单栋亮窗率 .06–.20、立面 emissiveIntensity ≤ .55、
     每栋种子化明暗乘子 0.5–1.05
   · 立面自发光随 zoom 联动：≤13 压到 35%，≥15.5 满值

   替换安全链（缺一不可，任一环失败都保持瓦片挤出原样）：
   1) 插件三维层健康渲染；2) 自建几何构建成功且手性自检
   （变换链行列式 > 0）通过；3) 自建层真实渲染出一帧后，
   才把核心区瓦片建筑 id 并入 buildings-3d 的隐藏集合
   （MapBase 的 id 并集过滤，与后续阶段占地剔除共存）。

   坐标与手性：几何直接在插件右手帧（+X 东 / +Y 上 /
   +Z 南）内以核心区中心为锚点用米制局部坐标构建，无
   任何负行列式变换；墙面逐面按「法线背离质心」定序、
   屋顶逐三角按「法线朝上」定序，不依赖源数据绕向。

   对外接口：window.CoreBuildings = { init, stats }，
   stats 同步挂 window.__coreBuildingsStats 供验收读取；
   三维场景挂 window.Scene3D 供后续阶段（地标等）复用。
   本文件不含任何主题（新年 / 节庆）专属逻辑与文案。
   ============================================================ */

const CORE_BBOX = [112.955, 28.175, 112.995, 28.215]; // [西, 南, 东, 北]
const REF = [112.975, 28.195];                        // 局部米制帧锚点
const MX = 111320 * Math.cos(REF[1] * Math.PI / 180); // 每度经度≈米
const MZ = 111320;                                    // 每度纬度≈米
const DATA_URL = "assets/core-osm.json";
const EMISSIVE_FULL = .55;                            // 立面自发光上限（写死）
const TREE_CAP = 400;

function mulberry(a){
  return function(){
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function shadeHex(hex, f){
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) * f),
        g = Math.min(255, ((n >> 8) & 255) * f),
        b = Math.min(255, (n & 255) * f);
  return "rgb(" + (r|0) + "," + (g|0) + "," + (b|0) + ")";
}
function toLocal(lng, lat){ return [ (lng - REF[0]) * MX, (REF[1] - lat) * MZ ]; }
function distM(a, b){ return Math.hypot((a[0] - b[0]) * MX, (a[1] - b[1]) * MZ); }

// ==PURE-BEGIN==
/* 纯逻辑段（不依赖 THREE/DOM）：街区判定、分区先验高度估算、
   类型分类、屋顶水箱判定、三角面计数——离线统计脚本从本文件
   抽取这一段直接运行，保证报告数字与运行时同一套口径。 */
function ringCentroid(ring){
  let sx = 0, sy = 0; const n = ring.length - 1;
  for(let i = 0; i < n; i++){ sx += ring[i][0]; sy += ring[i][1]; }
  return [sx / n, sy / n];
}
function ringAreaM(ring){
  const x0 = ring[0][0], y0 = ring[0][1];
  let s = 0;
  for(let i = 0; i < ring.length - 1; i++){
    const ax = (ring[i][0] - x0) * MX, ay = (ring[i][1] - y0) * MZ;
    const bx = (ring[i + 1][0] - x0) * MX, by = (ring[i + 1][1] - y0) * MZ;
    s += ax * by - bx * ay;
  }
  return Math.abs(s / 2);
}
function districtOf(lng, lat){
  if(distM([lng, lat], [112.9735, 28.1955]) <= 700) return "wuyi";      // 五一商圈
  if(lng <= 112.9665) return "riverside";                               // 沿江
  return "residential";                                                 // 老城居民区等
}
const DISTRICT_GRADE = { wuyi: 1.0, riverside: .85, residential: .65 };

function estimateHeight(b){
  const c = ringCentroid(b[3]), area = ringAreaM(b[3]);
  const dist = districtOf(c[0], c[1]);
  const rnd = mulberry((b[0] % 2147483646) + 7);
  const size = area < 180 ? 0 : area < 600 ? 1 : 2;
  const base = { wuyi: [6, 10, 16], riverside: [5, 9, 14],
                 residential: [4, 6, 9] }[dist][size];
  let floors = Math.round(base * (0.75 + rnd() * 0.7));
  if(area >= 1200 && dist !== "residential") floors += 2 + Math.floor(rnd() * 4);
  floors = Math.max(2, Math.min(48, floors));
  return floors * 3.2;
}
function finalHeight(b){ return b[2] === 0 ? estimateHeight(b) : b[1]; }

function classify(b){
  const H = finalHeight(b), ring = b[3];
  const area = ringAreaM(ring), c = ringCentroid(ring);
  const dist = districtOf(c[0], c[1]);
  if(H >= 55) return "tower";
  if((area >= 850 && H >= 24) || (dist === "wuyi" && area >= 650 && H >= 30)) return "office";
  if((H <= 26 && area >= 220 && dist !== "residential") ||
     (H <= 18 && area >= 500)) return "shop";
  return "residential";
}
function shopBandH(H){ return H > 7 ? 4.2 : H * 0.45; }
function hasTank(b){
  if(classify(b) !== "residential") return false;
  if(ringAreaM(b[3]) < 180) return false;
  return mulberry((b[0] % 2147483646) ^ 0x9e37)() < .35;
}
/* 与几何构建严格同口径的三角面计数（墙面/分带每段 2 个三角，
   屋顶 n-2，水箱与塔冠体块为盒体 12 个） */
function countTris(b){
  const n = b[3].length - 1; if(n < 3) return 0;
  const type = classify(b), H = finalHeight(b);
  let t = n * 2 + Math.max(n - 2, 1);                    // 主墙 + 屋顶
  if(type === "shop") t += n * 2;                        // 店面带
  if(type === "office") t += n * 2;                      // 冠部线条带
  if(type === "tower") t += n * 2 + 12;                  // 塔冠灯带 + 收分体块
  if(type === "residential"){ t += n * 2; if(hasTank(b)) t += 12; } // 女儿墙 + 水箱
  return t;
}
// ==PURE-END==

/* ---------- 立面纹理（Canvas 生成，按类型分语言） ---------- */
const TYPE_STYLE = {
  shop:        { tw: 16.2, th: 16, cols: 6,  rows: 5,
                 variants: [ { base: "#3a3f4a", lit: .16, warm: .72 },
                             { base: "#463f36", lit: .19, warm: .8 } ],
                 emissive: "#ffc98a", rough: .85 },
  residential: { tw: 14.4, th: 19.2, cols: 8, rows: 8,
                 variants: [ { base: "#37424f", lit: .13, warm: .78 },
                             { base: "#3d4450", lit: .17, warm: .7 } ],
                 emissive: "#ffc98a", rough: .9 },
  office:      { tw: 20, th: 30, cols: 10, rows: 10,
                 variants: [ { base: "#2f3d55", lit: .15, warm: .3 },
                             { base: "#35424f", lit: .11, warm: .38 } ],
                 emissive: "#dfe9f5", rough: .38 },
  tower:       { tw: 18, th: 36, cols: 8, rows: 12,
                 variants: [ { base: "#33415c", lit: .14, warm: .55 },
                             { base: "#3a4152", lit: .1, warm: .48 } ],
                 emissive: "#ffc98a", rough: .55 }
};
const ROOF_COLORS = {
  shop: ["#2e2a26", "#33291f"], residential: ["#232c3d", "#2b3446", "#1f2735"],
  office: ["#26303f", "#2b3446"], tower: ["#232c3d", "#3a3f4a"]
};

function facadeMaterial(type, vi){
  const st = TYPE_STYLE[type], v = st.variants[vi];
  const S = 256;
  const mkCv = draw => { const c = document.createElement("canvas");
    c.width = S; c.height = S; draw(c.getContext("2d")); return c; };
  const litCells = [];
  const colorC = mkCv(x => {
    const rnd = mulberry(4100 + vi * 977 + type.length * 131);
    const gr = x.createLinearGradient(0, 0, 0, S);
    gr.addColorStop(0, shadeHex(v.base, .92)); gr.addColorStop(.4, shadeHex(v.base, 1.03));
    gr.addColorStop(.75, shadeHex(v.base, 1.2)); gr.addColorStop(1, shadeHex(v.base, 1.42));
    x.fillStyle = gr; x.fillRect(0, 0, S, S);
    if(type === "office" || type === "tower"){ // 玻璃反光斜带
      const rg = x.createLinearGradient(0, 0, S, S);
      rg.addColorStop(.2, "rgba(255,255,255,0)"); rg.addColorStop(.38, "rgba(200,228,255,.16)");
      rg.addColorStop(.55, "rgba(255,255,255,0)");
      x.fillStyle = rg; x.fillRect(0, 0, S, S);
    }
    const cw = S / st.cols, ch = S / st.rows;
    for(let r = 0; r < st.rows; r++) for(let c = 0; c < st.cols; c++){
      const lit = rnd() < v.lit;
      if(lit) litCells.push([c, r, rnd()]);
      x.fillStyle = lit ? (rnd() < v.warm ? "#ffd9a0" : "#cfe6ff")
        : (type === "office" || type === "tower"
            ? (rnd() > .5 ? "#31435f" : "#283950")
            : (rnd() > .5 ? "#2b3a52" : "#232f42"));
      x.globalAlpha = lit ? .88 : .85;
      x.fillRect(c * cw + cw * .22, r * ch + ch * .24, cw * .56, ch * .5);
      x.globalAlpha = 1;
    }
    if(type === "tower" || type === "office"){ // 竖向分格线
      x.fillStyle = "rgba(14,22,36,.5)";
      for(let c = 0; c <= st.cols; c++) x.fillRect(c * cw - .7, 0, 1.4, S);
    }
  });
  const emisC = mkCv(x => {
    x.fillStyle = "#000"; x.fillRect(0, 0, S, S);
    const cw = S / st.cols, ch = S / st.rows;
    litCells.forEach(cell => {
      x.fillStyle = cell[2] < v.warm ? "#ffb45e" : "#9fc4ee";
      x.fillRect(cell[0] * cw + cw * .22, cell[1] * ch + ch * .24, cw * .56, ch * .5);
    });
  });
  const mk = cv => { const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    if(THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    else if(THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding; return t; };
  return new THREE.MeshStandardMaterial({ map: mk(colorC), emissiveMap: mk(emisC),
    emissive: new THREE.Color(st.emissive), emissiveIntensity: EMISSIVE_FULL,
    roughness: st.rough, metalness: type === "office" ? .25 : .06, vertexColors: true });
}

/* 店面带纹理：暖亮店堂 + 深色招牌带（无文字），9m 一循环 */
function storefrontMaterial(){
  const W = 256, H = 128;
  const mkCv = draw => { const c = document.createElement("canvas");
    c.width = W; c.height = H; draw(c.getContext("2d")); return c; };
  const cells = [];
  const colorC = mkCv(x => {
    const rnd = mulberry(777);
    x.fillStyle = "#241a10"; x.fillRect(0, 0, W, H);
    for(let i = 0; i < 3; i++){
      const sx = i * (W / 3), warm = rnd() > .25;
      cells.push(warm);
      x.fillStyle = "rgba(10,14,20,.92)"; x.fillRect(sx + 2, 0, W / 3 - 4, H * .3); // 招牌带
      x.fillStyle = warm ? "#ffca7a" : "#ffd9a0"; x.globalAlpha = .5;
      x.fillRect(sx + 2, H * .3 - 2, W / 3 - 4, 2); x.globalAlpha = 1;
      x.fillStyle = warm ? "#ffdca6" : "#d7ecff"; x.globalAlpha = .94;
      x.fillRect(sx + 5, H * .36, W / 3 - 10, H * .6); x.globalAlpha = 1;
      x.fillStyle = "rgba(20,26,36,.55)";
      x.fillRect(sx + W / 6 - 1, H * .36, 2, H * .6); // 中竖框
    }
  });
  const emisC = mkCv(x => {
    x.fillStyle = "#000"; x.fillRect(0, 0, W, H);
    for(let i = 0; i < 3; i++){
      const sx = i * (W / 3);
      x.fillStyle = cells[i] ? "#ffb45e" : "#c8dcf2";
      x.fillRect(sx + 5, H * .36, W / 3 - 10, H * .6);
      x.fillStyle = "#ffca7a"; x.fillRect(sx + 2, H * .3 - 2, W / 3 - 4, 2);
    }
  });
  const mk = cv => { const t = new THREE.CanvasTexture(cv);
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 4;
    if(THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    else if(THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding; return t; };
  return new THREE.MeshStandardMaterial({ map: mk(colorC), emissiveMap: mk(emisC),
    emissive: new THREE.Color("#ffc98a"), emissiveIntensity: EMISSIVE_FULL,
    roughness: .6, metalness: .05, vertexColors: true });
}

/* ---------- 几何构建 ---------- */
const CB = {
  status: "idle", started: false, activated: false, renders: 0,
  stats: {}, hidden: new Set(), tris: 0,
  group: null, treeGroup: null, treeTrunk: null, treeCanopy: null, treeFull: 0,
  glowMats: [], treeLevel: 1, _renderSeen: false
};
window.__coreHiddenIds = CB.hidden;

function newBucket(){ return { pos: [], nor: [], uv: [], col: [], idx: [], vc: 0 }; }
function bucketMesh(bucket, mat){
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(bucket.pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(bucket.nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(bucket.uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(bucket.col, 3));
  g.setIndex(bucket.idx);
  return new THREE.Mesh(g, mat);
}
/* 沿轮廓推一条竖带（y0..y1），法线背离质心；uv 按米标定（u 每 tileW 米循环，v=y/tileH） */
function pushRibbon(bk, pts, cx, cz, y0, y1, tileW, tileH, colBot, colTop){
  const n = pts.length;
  let cum = 0;
  for(let i = 0; i < n; i++){
    const a = pts[i], c = pts[(i + 1) % n];
    const ux = c[0] - a[0], uz = c[1] - a[1];
    const segLen = Math.hypot(ux, uz);
    if(segLen < .01){ continue; }
    let nx = -uz, nz = ux;
    const mx = (a[0] + c[0]) / 2 - cx, mz = (a[1] + c[1]) / 2 - cz;
    const flip = (nx * mx + nz * mz) < 0;
    const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
    if(flip){ nx = -nx; nz = -nz; }
    const u0 = cum / tileW, u1 = (cum + segLen) / tileW;
    cum += segLen;
    const v0 = y0 / tileH, v1 = y1 / tileH;
    const verts = flip
      ? [[c[0], y0, c[1], u1, v0], [a[0], y0, a[1], u0, v0], [a[0], y1, a[1], u0, v1], [c[0], y1, c[1], u1, v1]]
      : [[a[0], y0, a[1], u0, v0], [c[0], y0, c[1], u1, v0], [c[0], y1, c[1], u1, v1], [a[0], y1, a[1], u0, v1]];
    const base = bk.vc;
    verts.forEach(v => {
      bk.pos.push(v[0], v[1], v[2]); bk.nor.push(nx, 0, nz); bk.uv.push(v[3], v[4]);
      const cc = v[1] === y0 ? colBot : colTop;
      bk.col.push(cc[0], cc[1], cc[2]);
    });
    bk.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    bk.vc += 4; CB.tris += 2;
  }
}
/* 盒体推入附件桶（水箱/塔冠收分体块），逐面法线朝外 */
function pushBox(bk, cx, cz, y0, h, w, d, col){
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
  const faces = [
    { n: [0, 0, 1],  q: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]] },
    { n: [0, 0, -1], q: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]] },
    { n: [1, 0, 0],  q: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]] },
    { n: [-1, 0, 0], q: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]] },
    { n: [0, 1, 0],  q: [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]] },
    { n: [0, -1, 0], q: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]] }
  ];
  faces.forEach(f => {
    const base = bk.vc;
    f.q.forEach(v => { bk.pos.push(v[0], v[1], v[2]); bk.nor.push(f.n[0], f.n[1], f.n[2]);
      bk.uv.push(0, 0); bk.col.push(col[0], col[1], col[2]); });
    bk.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    bk.vc += 4; CB.tris += 2;
  });
}

function buildGeometry(list){
  const wallBuckets = {}, bandBuckets = {
    storefront: newBucket(), officeCrown: newBucket(),
    towerCrown: newBucket(), parapet: newBucket() };
  const roof = newBucket(), attach = newBucket();
  Object.keys(TYPE_STYLE).forEach(t => { wallBuckets[t] = [newBucket(), newBucket()]; });

  list.forEach(b => {
    const type = classify(b), H = Math.max(3, finalHeight(b));
    const ring = b[3], c = ringCentroid(ring), dist = districtOf(c[0], c[1]);
    const grade = DISTRICT_GRADE[dist];
    const seedRnd = mulberry((b[0] % 2147483646) + 11);
    const bright = (.5 + seedRnd() * .55) * grade;      // 明暗乘子 × 街区分级
    const pts = [];
    for(let i = 0; i < ring.length - 1; i++) pts.push(toLocal(ring[i][0], ring[i][1]));
    const n = pts.length; if(n < 3) return;
    let cx = 0, cz = 0; pts.forEach(p => { cx += p[0]; cz += p[1]; }); cx /= n; cz /= n;
    const st = TYPE_STYLE[type];
    const bk = wallBuckets[type][seedRnd() < .5 ? 0 : 1];
    const colBot = [1.42 * bright, 1.3 * bright, 1.14 * bright];
    const colTop = [.92 * bright, .95 * bright, 1.03 * bright];
    const plain = s => [s, s, s];

    if(type === "shop"){
      const bh = shopBandH(H);
      pushRibbon(bandBuckets.storefront, pts, cx, cz, 0, bh, 9, bh, colBot, colBot);
      if(H - bh > 1.2) pushRibbon(bk, pts, cx, cz, bh, H, st.tw, st.th, colBot, colTop);
    } else {
      pushRibbon(bk, pts, cx, cz, 0, H, st.tw, st.th, colBot, colTop);
    }
    if(type === "office")
      pushRibbon(bandBuckets.officeCrown, pts, cx, cz, Math.max(H - 1.6, H * .8), H, 18, 1.6, plain(1), plain(1));
    if(type === "tower"){
      pushRibbon(bandBuckets.towerCrown, pts, cx, cz, H - 2.2, H, 18, 2.2, plain(1), plain(1));
      let mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9;
      pts.forEach(p => { mnx = Math.min(mnx, p[0]); mxx = Math.max(mxx, p[0]);
        mnz = Math.min(mnz, p[1]); mxz = Math.max(mxz, p[1]); });
      pushBox(attach, cx, cz, H, 2.6, Math.max((mxx - mnx) * .52, 3),
        Math.max((mxz - mnz) * .52, 3), [.5 * bright, .53 * bright, .6 * bright]);
    }
    if(type === "residential"){
      pushRibbon(bandBuckets.parapet, pts, cx, cz, H, H + .6, 18, .6, plain(1), plain(1));
      if(hasTank(b)){
        const ox = (seedRnd() - .5) * 4, oz = (seedRnd() - .5) * 4;
        pushBox(attach, cx + ox, cz + oz, H, 2, 2.4, 2.4,
          [.42 * bright, .46 * bright, .55 * bright]);
      }
    }
    /* 屋顶：三角化，逐三角保证法线朝上，顶点色按类型色板 × 明暗 */
    const rc = new THREE.Color(ROOF_COLORS[type][Math.floor(seedRnd() * ROOF_COLORS[type].length)]);
    const shade = (.88 + seedRnd() * .26) * (.55 + .45 * bright);
    let faces = null;
    try{ faces = THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(p[0], p[1])), []); }
    catch(e){ faces = null; }
    const pushTri = (i1, i2, i3) => {
      const A = pts[i1], B = pts[i2], C = pts[i3];
      const ny = (B[1] - A[1]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[1] - A[1]);
      const order = ny > 0 ? [i1, i2, i3] : [i1, i3, i2];
      const base = roof.vc;
      order.forEach(i => { roof.pos.push(pts[i][0], H, pts[i][1]); roof.nor.push(0, 1, 0);
        roof.uv.push(0, 0); roof.col.push(rc.r * shade, rc.g * shade, rc.b * shade); });
      roof.idx.push(base, base + 1, base + 2); roof.vc += 3; CB.tris++;
    };
    if(faces && faces.length) faces.forEach(f => { if(f && f.length === 3) pushTri(f[0], f[1], f[2]); });
    else for(let i = 1; i < n - 1; i++) pushTri(0, i, i + 1);
  });
  return { wallBuckets, bandBuckets, roof, attach };
}

/* ---------- 行道树：OSM 节点 InstancedMesh 低模 ---------- */
function buildTrees(treePts){
  const pts = treePts.slice(0, TREE_CAP);
  if(!pts.length) return null;
  const grp = new THREE.Group();
  const trunkG = new THREE.CylinderGeometry(.16, .27, 1.8, 5); trunkG.translate(0, .9, 0);
  const canopyG = new THREE.IcosahedronGeometry(1.9, 0); canopyG.scale(1, 1.28, 1); canopyG.translate(0, 3.4, 0);
  const trunkM = new THREE.MeshStandardMaterial({ color: "#3a2c20", roughness: .95 });
  const canopyM = new THREE.MeshStandardMaterial({ color: "#173d24", roughness: .95,
    emissive: "#2a1806", emissiveIntensity: .35 });
  const trunk = new THREE.InstancedMesh(trunkG, trunkM, pts.length);
  const canopy = new THREE.InstancedMesh(canopyG, canopyM, pts.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(),
        e = new THREE.Euler(), s = new THREE.Vector3(), v = new THREE.Vector3();
  pts.forEach((p, i) => {
    const rnd = mulberry(9000 + i * 37);
    const sc = .8 + rnd() * .7;
    e.set(0, rnd() * Math.PI * 2, 0); q.setFromEuler(e);
    s.set(sc, sc * (.9 + rnd() * .3), sc);
    const lp = toLocal(p[0], p[1]); v.set(lp[0], 0, lp[1]);
    m4.compose(v, q, s); trunk.setMatrixAt(i, m4); canopy.setMatrixAt(i, m4);
  });
  trunk.instanceMatrix.needsUpdate = true; canopy.instanceMatrix.needsUpdate = true;
  grp.add(trunk); grp.add(canopy);
  CB.treeTrunk = trunk; CB.treeCanopy = canopy; CB.treeFull = pts.length;
  return grp;
}
function setTreeLevel(frac){
  CB.treeLevel = frac;
  if(!CB.treeTrunk || !CB.treeCanopy) return;
  const cnt = Math.ceil(CB.treeFull * frac);
  CB.treeTrunk.count = cnt; CB.treeCanopy.count = cnt;
}

/* ---------- 缩放联动发光 ---------- */
function zoomEmissiveFactor(){
  let z = 14;
  try{ if(typeof navMap !== "undefined" && navMap) z = navMap.getZoom(); }catch(e){}
  if(z <= 13) return .35;
  if(z >= 15.5) return 1;
  return .35 + (z - 13) / 2.5 * .65;
}
function applyZoomEmissive(){
  const v = EMISSIVE_FULL * zoomEmissiveFactor();
  CB.glowMats.forEach(m => { m.emissiveIntensity = v; });
}
let emisLast = 0, emisPend = null;
function applyZoomEmissiveThrottled(){
  const now = Date.now();
  if(now - emisLast < 100){
    if(!emisPend) emisPend = setTimeout(() => { emisPend = null;
      emisLast = Date.now(); applyZoomEmissive(); }, 110);
    return;
  }
  emisLast = now; applyZoomEmissive();
}

/* ---------- 瓦片建筑隐藏（安全链第 3 环） ---------- */
function refreshCoreHidden(){
  if(!CB.activated || typeof navMap === "undefined" || !navMap ||
      typeof mapOK === "undefined" || !mapOK || !navMap.getLayer("buildings-3d")) return;
  try{
    const poly = window.MapBase.corePoly;
    const px = poly.slice(0, 4).map(p => navMap.project(p));
    const xs = px.map(p => p.x), ys = px.map(p => p.y);
    const box = [[Math.min(...xs) - 8, Math.min(...ys) - 8],
                 [Math.max(...xs) + 8, Math.max(...ys) + 8]];
    const feats = navMap.queryRenderedFeatures(box, { layers: ["buildings-3d"] });
    const fresh = [];
    feats.forEach(f => {
      if(f.id === undefined || f.id === null || CB.hidden.has(f.id)) return;
      const c = window.MapBase.featureCentroid(f); if(!c) return;
      if(window.MapBase.pointInPoly(c, poly)){ CB.hidden.add(f.id); fresh.push(f.id); }
    });
    if(fresh.length) window.MapBase.hideTileBuildings(fresh);
  }catch(e){}
}

/* ---------- 主流程 ---------- */
function initCoreBuildings(){
  if(CB.started) return; CB.started = true;
  if(!window.THREE || !window.MTP){ CB.status = "failed-no-plugin"; return; }
  let scene = null;
  try{
    scene = new MTP.MapScene(navMap);
    scene.addLight(new THREE.HemisphereLight(0xc4d6f5, 0x2a2118, 1.3));
    scene.addLight(new THREE.AmbientLight(0x9db1cc, .5));
    const sun = new THREE.DirectionalLight(0xffe2b0, 1.3);
    sun.position.set(-.3, .12, .6); sun.target.position.set(-.79, .37, 0);
    scene.addLight(sun); scene.addLight(sun.target);
  }catch(e){ CB.status = "failed-scene"; return; }
  window.Scene3D = { scene };
  try{ scene.on("postRender", () => {
    CB.renders++;
    if(!CB._renderSeen && CB.status === "built-waiting-render"){
      CB._renderSeen = true; CB.activated = true; CB.status = "active";
      refreshCoreHidden();
      try{ navMap.on("idle", refreshCoreHidden); navMap.on("moveend", refreshCoreHidden); }catch(e){}
    }
  }); }catch(e){}

  CB.status = "loading-data";
  fetch(DATA_URL).then(r => { if(!r.ok) throw new Error("http"); return r.json(); })
  .then(data => {
    const geo = buildGeometry(data.buildings);
    if(!CB.tris){ CB.status = "failed-empty"; return; }
    const group = new THREE.Group();
    const mats = {};
    Object.keys(TYPE_STYLE).forEach(t => {
      mats[t] = [facadeMaterial(t, 0), facadeMaterial(t, 1)];
      CB.glowMats.push(mats[t][0], mats[t][1]);
      geo.wallBuckets[t].forEach((bk, i) => { if(bk.idx.length) group.add(bucketMesh(bk, mats[t][i])); });
    });
    const sfMat = storefrontMaterial(); CB.glowMats.push(sfMat);
    if(geo.bandBuckets.storefront.idx.length) group.add(bucketMesh(geo.bandBuckets.storefront, sfMat));
    const officeCrownMat = new THREE.MeshStandardMaterial({ color: "#aebfd6",
      emissive: "#7d94b8", emissiveIntensity: .35, roughness: .5, vertexColors: true });
    if(geo.bandBuckets.officeCrown.idx.length) group.add(bucketMesh(geo.bandBuckets.officeCrown, officeCrownMat));
    const towerCrownMat = new THREE.MeshStandardMaterial({ color: "#6b5836",
      emissive: "#ffca7a", emissiveIntensity: 1.0, roughness: .5, vertexColors: true });
    if(geo.bandBuckets.towerCrown.idx.length) group.add(bucketMesh(geo.bandBuckets.towerCrown, towerCrownMat));
    const parapetMat = new THREE.MeshStandardMaterial({ color: "#232c3d", roughness: .95, vertexColors: true });
    if(geo.bandBuckets.parapet.idx.length) group.add(bucketMesh(geo.bandBuckets.parapet, parapetMat));
    const roofMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96, metalness: 0 });
    if(geo.roof.idx.length) group.add(bucketMesh(geo.roof, roofMat));
    const attachMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0 });
    if(geo.attach.idx.length) group.add(bucketMesh(geo.attach, attachMat));
    applyZoomEmissive();
    try{ navMap.on("zoom", applyZoomEmissiveThrottled); navMap.on("zoomend", applyZoomEmissive); }catch(e){}

    const rtc = MTP.Creator.createRTCGroup(REF);
    rtc.add(group);
    /* 手性自检：整条变换链局部矩阵行列式必须为正 */
    let detMin = Infinity;
    rtc.updateMatrixWorld(true);
    rtc.traverse(o => { if(o.matrix) detMin = Math.min(detMin, o.matrix.determinant()); });
    if(!(detMin > 0)){ CB.status = "failed-chirality"; return; }
    const treeGroupRaw = buildTrees(data.trees || []);
    let treeRtc = null;
    if(treeGroupRaw){ treeRtc = MTP.Creator.createRTCGroup(REF); treeRtc.add(treeGroupRaw); }
    scene.addObject(rtc);
    if(treeRtc) scene.addObject(treeRtc);
    CB.group = rtc; CB.treeGroup = treeRtc;

    const st = CB.stats;
    st.buildingsTotal = data.buildings.length;
    st.built = data.buildings.filter(b => (b[3].length - 1) >= 3).length;
    st.byType = { shop: 0, residential: 0, office: 0, tower: 0 };
    data.buildings.forEach(b => { st.byType[classify(b)]++; });
    st.triangles = CB.tris;
    st.heightTag = data.buildings.filter(b => b[2] === 2).length;
    st.heightLevels = data.buildings.filter(b => b[2] === 1).length;
    st.heightEstimated = data.buildings.filter(b => b[2] === 0).length;
    st.treesPlanted = CB.treeFull;
    st.detMin = Math.round(detMin * 1000) / 1000;
    window.__coreBuildingsStats = st;
    CB.status = "built-waiting-render";
    startFpsWatch();
  })
  .catch(() => { CB.status = "failed-data"; });
}

/* ---------- 帧率降级：树先撤 ---------- */
function startFpsWatch(){
  let frames = 0, acc = 0, last = performance.now(), level = 0;
  function tick(t){
    requestAnimationFrame(tick);
    acc += t - last; last = t; frames++;
    if(frames >= 90){
      const fps = 1000 / (acc / frames); frames = 0; acc = 0;
      if(level === 0 && fps < 24){ level = 1; setTreeLevel(.5); }
      else if(level === 1 && fps < 20){ level = 2; setTreeLevel(0); }
      else if(level === 2 && fps > 34){ level = 1; setTreeLevel(.5); }
      else if(level === 1 && fps > 42){ level = 0; setTreeLevel(1); }
      CB.stats.fpsLevel = level;
    }
  }
  requestAnimationFrame(tick);
}

/* 启动门控：地图 load 完成才启动；超时未就绪则永不启动，
   瓦片挤出保持原样 */
let gateTries = 0;
const gate = setInterval(() => {
  gateTries++;
  try{
    if(typeof mapOK !== "undefined" && mapOK && typeof navMap !== "undefined" && navMap){
      clearInterval(gate); initCoreBuildings(); return;
    }
  }catch(e){}
  if(gateTries > 44){ clearInterval(gate); if(CB.status === "idle") CB.status = "aborted-timeout"; }
}, 500);

window.CoreBuildings = { init: initCoreBuildings, stats: CB.stats,
  get status(){ return CB.status; } };
