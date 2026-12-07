/* 园区环境点缀 — Phase C：长椅 / 灯串 / 石灯 / 花坛 / 灯杆灯笼 / 湖边栏杆 / 地面嵌灯。
 * 氛围层定位：低亮度暖光，不接入 ParkState、不预演终局变身；
 * 终局阶段可通过 window.ParkDressing.setFestive(true) 把氛围灯整体提亮一档。
 * 静态件全部合并为一个顶点色网格；灯泡/花簇/灯笼走 InstancedMesh。
 * 新增绘制调用 7 个。构建与浏览器解耦（无 document 时辉光纹理降级），可 Node 离线统计。 */
import * as THREE from '../assets/three/three.module.js';
import { ISLAND_R, PLAZA_R, RING_R, LAKE, SPOTS, hillHeight } from './layout.js';

/* ---------------- 小工具（与 world.js / attractions.js 同源做法） ---------------- */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function paint(geo, color, fn) {
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  const base = new THREE.Color(color == null ? 0xffffff : color);
  const pos = geo.attributes.position;
  const tmp = new THREE.Color();
  for (let i = 0; i < n; i++) {
    tmp.copy(base);
    if (fn) fn(pos.getX(i), pos.getY(i), pos.getZ(i), tmp, i);
    arr[i * 3] = tmp.r; arr[i * 3 + 1] = tmp.g; arr[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}
function stoneNoise(x, y, z, c) {
  const n = Math.sin(x * 12.9898 + z * 78.233 + y * 37.719) * 43758.5453;
  const v = 0.95 + 0.08 * Math.abs(n - Math.floor(n));
  c.multiplyScalar(v);
}
function mergeGeos(list) {
  const parts = list.map(g => (g.index ? g.toNonIndexed() : g));
  let n = 0;
  for (const p of parts) n += p.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  const col = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0, o2 = 0;
  for (const p of parts) {
    pos.set(p.attributes.position.array, o * 3);
    nor.set(p.attributes.normal.array, o * 3);
    if (p.attributes.color) col.set(p.attributes.color.array, o * 3);
    if (p.attributes.uv) uv.set(p.attributes.uv.array, o2);
    o += p.attributes.position.count;
    o2 += p.attributes.position.count * 2;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
function boxAt(w, h, d, x, y, z, ry) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}
function cylAt(rt, rb, h, seg, x, y, z) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  g.translate(x, y, z);
  return g;
}
function strut(a, b, w, h) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const g = new THREE.BoxGeometry(len, h, w);
  g.translate(len / 2, 0, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(1, 0, 0), dir.clone().normalize());
  const m = new THREE.Matrix4().makeRotationFromQuaternion(q);
  m.setPosition(a);
  g.applyMatrix4(m);
  return g;
}
/* 月湖岸线半径（与 world.js 地面纹理 lakePath 同一公式，保证栏杆/石灯贴岸） */
function lakeR(a) {
  return LAKE.r * (1 + 0.09 * Math.sin(a * 3 + 1.3) + 0.05 * Math.sin(a * 7 + 0.5));
}

/* ---------------- 辉光盘纹理（石灯脚下假泛光） ---------------- */
let glowTex = null;
function getGlowTexture() {
  if (glowTex || typeof document === 'undefined') return glowTex;
  const s = 128, cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.8)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.28)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  glowTex = new THREE.CanvasTexture(cv);
  return glowTex;
}

export function buildDressing() {
  const grp = new THREE.Group();
  grp.name = 'dressing';
  const rand = mulberry32(20270301);
  const counts = {
    benches: 0, stringSpans: 0, stringBulbs: 0, stoneLamps: 0,
    flowerBeds: 0, flowers: 0, lampLanterns: 0, groundLights: 0, railingPosts: 0
  };

  /* ============ 氛围灯材质集中管理（festive 提亮一档） ============ */
  const festiveAppliers = [];
  let festive = false;
  function applyFestive() {
    for (const f of festiveAppliers) f(festive);
  }

  /* ============ 静态合并几何（顶点色标准材质，一个绘制调用） ============ */
  const statics = [];
  const S = (geo) => { statics.push(geo); return geo; };

  /* ---------- 1. 长椅：铸铁侧架 + 木条座面/靠背，单椅几何复用 ---------- */
  function benchGeo() {
    const parts = [];
    const iron = 0x2e2a26, wood = 0x5f4126, wood2 = 0x66482c;
    for (const sx of [-1, 1]) {
      parts.push(paint(boxAt(0.09, 0.45, 0.09, sx * 0.8, 0.225, 0.22), iron));       // 前腿
      parts.push(paint(boxAt(0.09, 0.98, 0.09, sx * 0.8, 0.49, -0.26), iron));       // 后腿兼靠背柱
      parts.push(paint(boxAt(0.08, 0.06, 0.62, sx * 0.8, 0.66, 0.0), iron));         // 扶手
      parts.push(paint(boxAt(0.08, 0.07, 0.56, sx * 0.8, 0.42, -0.02), iron));       // 座面托
    }
    [0.19, 0.0, -0.19].forEach((dz, i) =>
      parts.push(paint(boxAt(1.78, 0.05, 0.145, 0, 0.465, dz), i % 2 ? wood2 : wood)));
    for (const dy of [0.8, 0.99]) {
      const slat = boxAt(1.78, 0.13, 0.045, 0, dy, -0.30);
      slat.translate(0, 0, 0); // 靠背条（略后仰由后腿柱位决定，保持竖直简洁）
      parts.push(paint(slat, wood));
    }
    return mergeGeos(parts);
  }
  const benchProto = benchGeo();
  const benchList = []; // {x, z, ry, y, sitter} 供 visitors.js 对齐坐姿游客
  function placeBench(x, z, faceDx, faceDz, sitter) {
    const g = benchProto.clone();
    const ry = Math.atan2(faceDx, faceDz);
    g.rotateY(ry);
    const gy = hillHeight(x, z);
    g.translate(x, gy, z);
    S(g);
    counts.benches++;
    benchList.push({ x, z, ry, y: gy, sitter: !!sitter });
  }
  const D2R = Math.PI / 180;
  // 环形主路内侧（r=88），面向园心
  for (const deg of [-168, -118, -45, -22, 8, 68, 112, 152]) {
    const a = deg * D2R, x = Math.cos(a) * 88, z = Math.sin(a) * 88;
    placeBench(x, z, -Math.cos(a), -Math.sin(a));
  }
  // 月湖东岸，面向湖心（中间一张坐游客）
  [-0.55, 0, 0.55].forEach((a, i) => {
    const rr = lakeR(a) + 2.4;
    const x = LAKE.x + Math.cos(a) * rr, z = LAKE.z + Math.sin(a) * rr;
    placeBench(x, z, -Math.cos(a), -Math.sin(a), i === 1);
  });
  // 中央广场边缘，面向祈年塔（75° 一张坐游客）
  [-30, 75, 150, -160].forEach(deg => {
    const a = deg * D2R, x = Math.cos(a) * 37.5, z = Math.sin(a) * 37.5;
    placeBench(x, z, -Math.cos(a), -Math.sin(a), deg === 75);
  });
  // 祈愿福树石栏外（与景点自带长椅错开角度），面向树干（a=4.2 一张坐游客）
  {
    const tree = SPOTS.find(s => s.id === 'tree');
    [4.2, 5.7].forEach(a => {
      const x = tree.x + Math.cos(a) * 7.4, z = tree.z + Math.sin(a) * 7.4;
      placeBench(x, z, -Math.cos(a), -Math.sin(a), a === 4.2);
    });
  }
  // 环形主路内侧加密 2 张（避开北侧丘面扇区）
  for (const deg of [35, -140]) {
    const a = deg * D2R, x = Math.cos(a) * 88, z = Math.sin(a) * 88;
    placeBench(x, z, -Math.cos(a), -Math.sin(a));
  }
  // 各景点入口旁（放射小径侧，面向景点；食街口一张坐游客）
  ['oldstreet', 'wheel', 'carousel', 'stage', 'food', 'tree'].forEach((id, i) => {
    const s = SPOTS.find(v => v.id === id);
    const d = Math.hypot(s.x, s.z), ux = s.x / d, uz = s.z / d;
    const dist = d - s.r - 6.5, side = i % 2 ? 1 : -1;
    placeBench(ux * dist - uz * 4.4 * side, uz * dist + ux * 4.4 * side,
      ux, uz, id === 'food');
  });
  // 迎春门前大道两侧，面向大门（东侧一张坐游客）
  placeBench(6.5, 139, 0, 1, true);
  placeBench(-6.5, 139, 0, 1);

  /* ---------- 2. 灯串：悬链线 + 实例灯泡 ---------- */
  const spans = []; // {a:Vector3, b:Vector3, sag}
  function addPole(x, z, h, baseY) {
    const y = baseY == null ? hillHeight(x, z) : baseY;
    S(paint(cylAt(0.05, 0.075, h, 7, x, y + h / 2, z), 0x2c2016));
    const ball = new THREE.SphereGeometry(0.085, 8, 6);
    ball.translate(x, y + h + 0.06, z);
    S(paint(ball, 0x3a2c1c));
    return new THREE.Vector3(x, y + h, z);
  }
  // 广场一圈：立柱角度逐个微调，避开所有放射小径与迎春大道
  {
    const pathDegs = SPOTS.filter(s => s.id !== 'pagoda')
      .map(s => (Math.atan2(s.z, s.x) / D2R + 360) % 360);
    const angDiff = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
    const postTops = [];
    for (let k = 0; k < 10; k++) {
      const base = 15 + k * 36;
      let chosen = base;
      for (const off of [0, 5, -5, 10, -10, 14, -14]) {
        const cand = (base + off + 360) % 360;
        if (pathDegs.every(p => angDiff(cand, p) >= 7.5)) { chosen = cand; break; }
        chosen = cand;
      }
      const a = chosen * D2R;
      postTops.push(addPole(Math.cos(a) * 35.2, Math.sin(a) * 35.2, 3.4, 0));
    }
    for (let k = 0; k < postTops.length; k++)
      spans.push({ a: postTops[k], b: postTops[(k + 1) % postTops.length], sag: 0.65 });
  }
  // 入园大道两侧：纵向灯串
  for (const sx of [-1, 1]) {
    const tops = [];
    for (let z = 42; z <= 150; z += 18) tops.push(addPole(sx * 6.0, z, 4.4));
    for (let k = 0; k + 1 < tops.length; k++)
      spans.push({ a: tops[k], b: tops[k + 1], sag: 0.55 });
  }
  // 古镇灯街 → 祈年戏台小径：横跨灯串
  {
    const st = SPOTS.find(s => s.id === 'oldstreet'), sg = SPOTS.find(s => s.id === 'stage');
    const dir = new THREE.Vector2(sg.x - st.x, sg.z - st.z).normalize();
    const perp = new THREE.Vector2(-dir.y, dir.x);
    for (const t of [0.18, 0.5, 0.82]) {
      const cx = st.x + (sg.x - st.x) * t, cz = st.z + (sg.z - st.z) * t;
      const pA = addPole(cx + perp.x * 4.6, cz + perp.y * 4.6, 3.8);
      const pB = addPole(cx - perp.x * 4.6, cz - perp.y * 4.6, 3.8);
      spans.push({ a: pA, b: pB, sag: 0.5 });
    }
  }
  counts.stringSpans = spans.length;
  // 悬链线管（合并） + 灯泡点位收集
  const wireGeos = [], bulbPts = [];
  for (const sp of spans) {
    const mid = sp.a.clone().add(sp.b).multiplyScalar(0.5);
    mid.y -= sp.sag;
    const curve = new THREE.QuadraticBezierCurve3(sp.a, mid, sp.b);
    wireGeos.push(new THREE.TubeGeometry(curve, 20, 0.022, 5));
    const len = curve.getLength();
    const n = Math.max(2, Math.floor(len / 1.05));
    for (let i = 0; i < n; i++) {
      const p = curve.getPointAt((i + 0.5) / n);
      bulbPts.push([p.x, p.y - 0.15, p.z]);
    }
  }
  const wires = new THREE.Mesh(mergeGeos(wireGeos),
    new THREE.MeshBasicMaterial({ color: 0x0d0f14 }));
  grp.add(wires);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bulbMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.088, 8, 6), bulbMat, bulbPts.length);
  {
    const m = new THREE.Matrix4();
    const cTmp = new THREE.Color();
    bulbPts.forEach(([x, y, z], i) => {
      m.makeTranslation(x, y, z);
      bulbMesh.setMatrixAt(i, m);
      const v = 0.78 + rand() * 0.3; // 逐颗亮度微随机
      cTmp.setRGB(1.0 * v, 0.74 * v, 0.42 * v);
      bulbMesh.setColorAt(i, cTmp);
    });
    if (bulbMesh.instanceColor) bulbMesh.instanceColor.needsUpdate = true;
  }
  counts.stringBulbs = bulbPts.length;
  festiveAppliers.push(on => bulbMat.color.setScalar(on ? 1.18 : 0.82));
  grp.add(bulbMesh);

  /* ---------- 3. 石灯：石龛 + 暖光芯 + 脚下假泛光盘 ---------- */
  const stoneLampPts = [];
  function stoneLamp(x, z) { stoneLampPts.push([x, hillHeight(x, z), z]); }
  stoneLamp(-127.2, -8.2); stoneLamp(-127.2, -1.8);   // 拱桥西端（湖心亭侧）
  stoneLamp(-84.6, -8.4); stoneLamp(-84.6, -1.6);     // 拱桥东端（上岸侧）
  for (const a of [-0.62, 0.62]) {                    // 湖岸两侧
    const rr = lakeR(a) - 0.4;
    stoneLamp(LAKE.x + Math.cos(a) * rr, LAKE.z + Math.sin(a) * rr);
  }
  stoneLamp(115.7, -11.2); stoneLamp(114.3, -21.2);   // 古镇灯街入口（小径两侧）
  {
    const tree = SPOTS.find(s => s.id === 'tree');     // 福树石栏外
    for (const a of [1.6, 4.7])
      stoneLamp(tree.x + Math.cos(a) * 6.4, tree.z + Math.sin(a) * 6.4);
  }
  const coreGeos = [], discGeos = [];
  for (const [x, y, z] of stoneLampPts) {
    S(paint(boxAt(0.62, 0.22, 0.62, x, y + 0.11, z), 0x7d8288, stoneNoise));
    S(paint(boxAt(0.2, 0.62, 0.2, x, y + 0.53, z), 0x84898f, stoneNoise));
    S(paint(boxAt(0.5, 0.07, 0.5, x, y + 0.875, z), 0x767b82, stoneNoise));
    S(paint(boxAt(0.54, 0.07, 0.54, x, y + 1.245, z), 0x767b82, stoneNoise));
    for (const cx of [-1, 1]) for (const cz of [-1, 1])
      S(paint(boxAt(0.07, 0.3, 0.07, x + cx * 0.19, y + 1.06, z + cz * 0.19), 0x84898f, stoneNoise));
    const cap = new THREE.CylinderGeometry(0.03, 0.55, 0.36, 4);
    cap.rotateY(Math.PI / 4);
    cap.translate(x, y + 1.46, z);
    S(paint(cap, 0x6d7278, stoneNoise));
    const jewel = new THREE.SphereGeometry(0.075, 8, 6);
    jewel.translate(x, y + 1.7, z);
    S(paint(jewel, 0x84898f, stoneNoise));
    coreGeos.push(boxAt(0.3, 0.3, 0.3, x, y + 1.06, z));
    const disc = new THREE.CircleGeometry(1.7, 20);
    disc.rotateX(-Math.PI / 2);
    disc.translate(x, y + 0.085, z);
    discGeos.push(disc);
    counts.stoneLamps++;
  }

  /* ---------- 4. 花坛：石沿 + 暗土 + 绿团（静态） + 暖色花簇（实例） ---------- */
  const bedPts = [];
  {
    const crossIds = ['oldstreet', 'wheel', 'carousel', 'stage', 'food', 'tree'];
    crossIds.forEach((id, i) => {
      const s = SPOTS.find(v => v.id === id);
      const a = Math.atan2(s.z, s.x), side = i % 2 ? 1 : -1;
      bedPts.push([
        Math.cos(a) * RING_R - Math.sin(a) * 8.2 * side,
        Math.sin(a) * RING_R + Math.cos(a) * 8.2 * side]);
    });
    bedPts.push([-8.6, 137], [8.6, 137]);              // 迎春门内侧（大道两旁）
    for (const deg of [-52, 38, 142, -150]) {          // 广场四角
      const a = deg * D2R;
      bedPts.push([Math.cos(a) * 38.5, Math.sin(a) * 38.5]);
    }
  }
  const flowerSpots = [];
  const greenCols = [0x1d3023, 0x223828, 0x182b1f];
  for (const [bx, bz] of bedPts) {
    const by = hillHeight(bx, bz);
    const rim = new THREE.CylinderGeometry(2.3, 2.45, 0.42, 18);
    rim.translate(bx, by + 0.21, bz);
    S(paint(rim, 0x767b82, stoneNoise));
    const soil = new THREE.CylinderGeometry(2.06, 2.06, 0.1, 16);
    soil.translate(bx, by + 0.4, bz);
    S(paint(soil, 0x241a12));
    for (let k = 0; k < 6; k++) {
      const a = rand() * Math.PI * 2, rr = 0.5 + rand() * 1.35;
      const blob = new THREE.IcosahedronGeometry(0.4 + rand() * 0.22, 0);
      blob.scale(1, 0.72, 1);
      blob.translate(bx + Math.cos(a) * rr, by + 0.62, bz + Math.sin(a) * rr);
      S(paint(blob, greenCols[Math.floor(rand() * 3)]));
    }
    for (let k = 0; k < 16; k++) {
      const a = rand() * Math.PI * 2, rr = Math.sqrt(rand()) * 1.8;
      flowerSpots.push([bx + Math.cos(a) * rr, by + 0.66 + rand() * 0.16,
        bz + Math.sin(a) * rr, 0.75 + rand() * 0.6]);
    }
    counts.flowerBeds++;
  }
  const flowerCols = [0x9a4438, 0xb0813f, 0x8a5570, 0xc0aa84, 0xa85a30]
    .map(c => new THREE.Color(c));
  const flowerMesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.16, 0),
    new THREE.MeshStandardMaterial({ roughness: 0.85 }), flowerSpots.length);
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    flowerSpots.forEach(([x, y, z, s], i) => {
      e.set(rand() * 0.6, rand() * Math.PI * 2, rand() * 0.6);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s * 0.8, s));
      flowerMesh.setMatrixAt(i, m);
      flowerMesh.setColorAt(i, flowerCols[Math.floor(rand() * flowerCols.length)]);
    });
    if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
  }
  counts.flowers = flowerSpots.length;
  grp.add(flowerMesh);

  /* ---------- 5. 灯杆细化：既有路灯顶挂小红灯笼；大道段双灯笼高杆 ---------- */
  // 路灯点位与 world.js 完全同源（环路 24 + 大道 6）
  const lampPts = [];
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2 + (i % 2 ? 0.13 : -0.13);
    const rr = RING_R + (i % 2 ? 6.4 : -6.4);
    lampPts.push([Math.cos(a) * rr, Math.sin(a) * rr, false]);
  }
  for (const z of [62, 92, 122]) for (const sx of [-1, 1])
    lampPts.push([sx * 7.2, z, true]);
  const lantGeosProto = [];
  {
    const body = new THREE.SphereGeometry(0.24, 10, 8);
    body.scale(1, 0.82, 1);
    lantGeosProto.push(body);
    lantGeosProto.push(cylAt(0.1, 0.1, 0.07, 8, 0, 0.23, 0));
    lantGeosProto.push(cylAt(0.1, 0.1, 0.07, 8, 0, -0.23, 0));
  }
  const lantProto = mergeGeos(lantGeosProto);
  const lantMat = new THREE.MeshStandardMaterial({
    color: 0x9e2010, emissive: 0xff3820, emissiveIntensity: 1.15, roughness: 0.55
  });
  festiveAppliers.push(on => { lantMat.emissiveIntensity = on ? 1.95 : 1.15; });
  const lantXforms = [];
  for (const [lx, lz, isAvenue] of lampPts) {
    const ly = hillHeight(lx, lz);
    if (isAvenue) {
      // 双灯笼高杆：横臂 + 两端各挂一盏
      S(paint(boxAt(1.15, 0.07, 0.07, lx, ly + 4.42, lz), 0x2c2016));
      S(paint(boxAt(0.05, 0.22, 0.05, lx - 0.46, ly + 4.3, lz), 0x2c2016));
      S(paint(boxAt(0.05, 0.22, 0.05, lx + 0.46, ly + 4.3, lz), 0x2c2016));
      lantXforms.push([lx - 0.46, ly + 4.02, lz], [lx + 0.46, ly + 4.02, lz]);
    } else {
      lantXforms.push([lx, ly + 4.02, lz]);
    }
  }
  const lantMesh = new THREE.InstancedMesh(lantProto, lantMat, lantXforms.length);
  {
    const m = new THREE.Matrix4();
    lantXforms.forEach(([x, y, z], i) => {
      m.makeTranslation(x, y, z);
      lantMesh.setMatrixAt(i, m);
    });
  }
  counts.lampLanterns = lantXforms.length;
  grp.add(lantMesh);

  /* ---------- 6. 月湖东岸石栏杆（与拱桥栏杆同语言，桥口留缺） ---------- */
  {
    const railPts = [];
    for (const [a0, a1] of [[-0.95, -0.10], [0.10, 0.95]]) {
      let prev = null;
      for (let a = a0; a <= a1 + 1e-4; a += 0.055) {
        const rr = lakeR(a) + 1.1;
        const x = LAKE.x + Math.cos(a) * rr, z = LAKE.z + Math.sin(a) * rr;
        S(paint(boxAt(0.2, 1.0, 0.2, x, 0.5, z), 0x84898f, stoneNoise));
        S(paint(boxAt(0.32, 0.09, 0.32, x, 1.03, z), 0x8b9096, stoneNoise));
        counts.railingPosts++;
        if (prev) {
          for (const ry of [0.92, 0.55])
            S(paint(strut(new THREE.Vector3(prev[0], ry, prev[1]),
              new THREE.Vector3(x, ry, z), 0.13, 0.08), 0x7d8288, stoneNoise));
        }
        prev = [x, z];
      }
      void railPts;
    }
  }

  /* ---------- 7. 地面嵌灯：广场外圈灯环 + 主路两侧地灯（与石灯芯共材质） ---------- */
  for (let k = 0; k < 36; k++) {
    const a = k / 36 * Math.PI * 2;
    const disc = new THREE.CircleGeometry(0.26, 12);
    disc.rotateX(-Math.PI / 2);
    disc.translate(Math.cos(a) * 35.6, 0.075, Math.sin(a) * 35.6);
    coreGeos.push(disc);
    counts.groundLights++;
  }
  for (let k = 0; k < 30; k++) {
    const a = k / 30 * Math.PI * 2;
    const rr = RING_R + (k % 2 ? 5.9 : -5.9);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    const y = hillHeight(x, z);
    if (y > 1.2) continue; // 丘面段路面埋于丘下，跳过
    const disc = new THREE.CircleGeometry(0.24, 12);
    disc.rotateX(-Math.PI / 2);
    disc.translate(x, y + 0.075, z);
    coreGeos.push(disc);
    counts.groundLights++;
  }
  for (const sx of [-1, 1]) for (let z = 46; z <= 142; z += 12) {
    const disc = new THREE.CircleGeometry(0.24, 12);
    disc.rotateX(-Math.PI / 2);
    disc.translate(sx * 5.0, 0.075, z);
    coreGeos.push(disc);
    counts.groundLights++;
  }

  /* ============ 总装 ============ */
  const staticMesh = new THREE.Mesh(mergeGeos(statics),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }));
  staticMesh.castShadow = true;
  staticMesh.receiveShadow = true;
  grp.add(staticMesh);

  const coreMat = new THREE.MeshBasicMaterial({ color: 0xd88f3e });
  festiveAppliers.push(on => coreMat.color.set(on ? 0xffc37a : 0xd88f3e));
  const coreMesh = new THREE.Mesh(mergeGeos(coreGeos), coreMat);
  grp.add(coreMesh);

  const discMat = new THREE.MeshBasicMaterial({
    map: getGlowTexture(), transparent: true, opacity: 0.3,
    blending: THREE.AdditiveBlending, depthWrite: false, color: 0xff9a40
  });
  festiveAppliers.push(on => { discMat.opacity = on ? 0.52 : 0.3; });
  const glowDiscs = new THREE.Mesh(mergeGeos(discGeos), discMat);
  glowDiscs.renderOrder = 2;
  grp.add(glowDiscs);

  /* ============ 状态接口 ============ */
  const bulbTotal = bulbMesh.count;
  function setFestive(on) {
    festive = !!on;
    applyFestive();
  }
  function setPerfStage(stage) {
    if (stage >= 2) {
      bulbMesh.count = Math.ceil(bulbTotal * 0.3);
      glowDiscs.visible = false;
    } else if (stage === 1) {
      bulbMesh.count = Math.ceil(bulbTotal * 0.55);
      glowDiscs.visible = true;
    } else {
      bulbMesh.count = bulbTotal;
      glowDiscs.visible = true;
    }
  }
  applyFestive();
  if (typeof window !== 'undefined')
    window.ParkDressing = { setFestive };

  return { group: grp, setFestive, setPerfStage, counts, benches: benchList };
}
