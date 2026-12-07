/* 祈年塔 · 样板 — 新春灯会乐园主地标
 * three.js 程序化精细建模：七层宝塔（收分塔身 / 栏杆平台 / 飞檐翘角 /
 * 檐下红灯笼 / 金色塔刹 / 两级石台基座），仿苹果地图夜景光影语言。
 * 构建函数与渲染初始化分离：构建部分可在 Node 中离线统计三角面。 */
import * as THREE from '../assets/three/three.module.js';

/* ---------------- 确定性随机（同种子同造型） ---------------- */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------------- 几何小工具 ---------------- */
// 给几何写入 vertex color（solid 色或逐顶点函数），供合并后单材质渲染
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
// 石材逐顶点微噪（同位置同值，块面间有轻微色差）
function stoneNoise(x, y, z, c) {
  const n = Math.sin(x * 12.9898 + z * 78.233 + y * 37.719) * 43758.5453;
  const v = 0.95 + 0.08 * Math.abs(n - Math.floor(n));
  c.multiplyScalar(v);
}
// 以原点为中心放一个盒（先平移到局部点，再绕 Y 转到面的朝向）
function fbox(w, h, d, lx, ly, lz, ry) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(lx, ly, lz);
  if (ry) g.rotateY(ry);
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
// 两点之间的斜撑（髯梁 / 斜杆）
function strut(a, b, w, h, color) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const g = new THREE.BoxGeometry(len, h, w);
  g.translate(len / 2, 0, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(1, 0, 0), dir.normalize());
  const m = new THREE.Matrix4().makeRotationFromQuaternion(q);
  m.setPosition(a);
  g.applyMatrix4(m);
  return paint(g, color);
}
// 合并一组带 position/normal/uv/color 的几何为一个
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
    col.set(p.attributes.color.array, o * 3);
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
function stdMat(opts) {
  return new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true }, opts));
}

/* ---------------- 飞檐：带翘角的曲面屋顶 ---------------- */
function roofYAt(u, v, topY, drop, lift) {
  const c = Math.max(u, v); // 切比雪夫半径：方形坡面
  return topY - drop * Math.pow(c, 1.6) + lift * Math.pow(u * v, 5) * Math.pow(c, 3);
}
function makeRoof(halfW, halfD, topY, drop, lift, tint) {
  const seg = 22;
  const g = new THREE.PlaneGeometry(halfW * 2, halfD * 2, seg, seg);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, roofYAt(Math.abs(x) / halfW, Math.abs(z) / halfD, topY, drop, lift));
  }
  g.computeVertexNormals();
  return paint(g, tint);
}
// 檐口包边（沿屋面外缘的圆杆收边，遮住单面屋顶的薄边）
function makeRim(halfW, halfD, topY, drop, lift, tint) {
  const pts = [];
  const per = 20;
  const edge = (x0, z0, x1, z1) => {
    for (let i = 0; i < per; i++) {
      const t = i / per, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      pts.push(new THREE.Vector3(x,
        roofYAt(Math.abs(x) / halfW, Math.abs(z) / halfD, topY, drop, lift) + 0.02, z));
    }
  };
  edge(-halfW, -halfD, halfW, -halfD); edge(halfW, -halfD, halfW, halfD);
  edge(halfW, halfD, -halfW, halfD); edge(-halfW, halfD, -halfW, -halfD);
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  return paint(new THREE.TubeGeometry(curve, 168, 0.085, 6, true), tint);
}

/* ---------------- 基座石栏杆（围一圈，正面留台阶口） ---------------- */
function stoneRailing(size, topY, gapHalf, stone) {
  const inset = size / 2 - 0.32;
  for (let s = 0; s < 4; s++) {
    const ry = s * Math.PI / 2;
    for (let p = -inset + 0.4; p <= inset - 0.39; p += 0.95) {
      if (s === 0 && Math.abs(p) < gapHalf) continue;
      stone.push(paint(fbox(0.16, 0.82, 0.16, p, topY + 0.41, inset, ry), 0x7e8288, stoneNoise));
    }
    if (s === 0) {
      const segLen = inset - gapHalf, cx = gapHalf + segLen / 2;
      for (const sgn of [-1, 1]) {
        stone.push(paint(fbox(segLen, 0.13, 0.24, sgn * cx, topY + 0.86, inset, 0), 0x84888e, stoneNoise));
        stone.push(paint(fbox(segLen, 0.08, 0.18, sgn * cx, topY + 0.44, inset, 0), 0x84888e, stoneNoise));
      }
    } else {
      stone.push(paint(fbox(size - 0.5, 0.13, 0.24, 0, topY + 0.86, inset, ry), 0x84888e, stoneNoise));
      stone.push(paint(fbox(size - 0.5, 0.08, 0.18, 0, topY + 0.44, inset, ry), 0x84888e, stoneNoise));
    }
  }
}

/* ---------------- 每层栏杆平台的木栏杆 + 栏柱位置 ---------------- */
function floorRailing(bw, baseY, wood, balusterMats) {
  const inset = bw / 2 - 0.10;
  for (let s = 0; s < 4; s++) {
    const ry = s * Math.PI / 2;
    wood.push(paint(fbox(bw - 0.06, 0.085, 0.13, 0, baseY + 0.76, inset, ry), 0x4a2b18));
    wood.push(paint(fbox(bw - 0.06, 0.05, 0.09, 0, baseY + 0.42, inset, ry), 0x4a2b18));
    const cs = Math.cos(ry), sn = Math.sin(ry);
    for (let p = -inset + 0.22; p <= inset - 0.21; p += 0.47) {
      balusterMats.push(new THREE.Matrix4().makeTranslation(
        p * cs + inset * sn, baseY + 0.36, -p * sn + inset * cs));
    }
  }
}

/* ---------------- 一面亮窗（框 + 棂 + 三扇不同亮度的窗面） ---------------- */
function addWindow(w, baseY, face, isGround, wood, paneMats, paneCols, rand) {
  const ry = face * Math.PI / 2, hw = w / 2;
  const panelW = w * 0.60, paneH = isGround ? 1.95 : 1.62;
  const cy = baseY + 3.0 * 0.54, off = hw + 0.045, frameC = 0x3a2312;
  wood.push(paint(fbox(panelW + 0.18, 0.11, 0.09, 0, cy + paneH / 2 + 0.05, off, ry), frameC));
  wood.push(paint(fbox(panelW + 0.18, 0.11, 0.09, 0, cy - paneH / 2 - 0.05, off, ry), frameC));
  wood.push(paint(fbox(0.11, paneH + 0.2, 0.09, -panelW / 2 - 0.04, cy, off, ry), frameC));
  wood.push(paint(fbox(0.11, paneH + 0.2, 0.09, panelW / 2 + 0.04, cy, off, ry), frameC));
  wood.push(paint(fbox(0.055, paneH, 0.06, -panelW / 6, cy, off + 0.005, ry), frameC));
  wood.push(paint(fbox(0.055, paneH, 0.06, panelW / 6, cy, off + 0.005, ry), frameC));
  wood.push(paint(fbox(panelW, 0.055, 0.06, 0, cy, off + 0.005, ry), frameC));
  const paneW = panelW / 3 - 0.075;
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0));
  const cs = Math.cos(ry), sn = Math.sin(ry);
  for (let k = -1; k <= 1; k++) {
    const lx = k * panelW / 3, lo = hw + 0.028;
    paneMats.push(new THREE.Matrix4().compose(
      new THREE.Vector3(lx * cs + lo * sn, cy, -lx * sn + lo * cs), q,
      new THREE.Vector3(paneW, paneH - 0.06, 1)));
    const r = rand();
    let col;
    if (r < 0.13) col = new THREE.Color(0.10, 0.13, 0.19);        // 熄灯冷面
    else if (r < 0.22) col = new THREE.Color(0.23, 0.15, 0.07);  // 昏暗暖光
    else { const b = 0.55 + rand() * 0.5; col = new THREE.Color(1.0 * b, 0.72 * b, 0.38 * b); }
    paneCols.push(col);
  }
}

/* ---------------- 一层正门（双扇门 + 匾额 + 门环 + 门侧大灯笼） ---------------- */
function addDoor(w, baseY, wood, gold, lanternMats) {
  const hw = w / 2;
  wood.push(paint(boxAt(3.0, 3.0, 0.14, 0, baseY + 1.5, hw + 0.02), 0x120c0c));
  wood.push(paint(boxAt(1.42, 2.86, 0.09, -0.73, baseY + 1.43, hw + 0.09), 0x6e1d18));
  wood.push(paint(boxAt(1.42, 2.86, 0.09, 0.73, baseY + 1.43, hw + 0.09), 0x6e1d18));
  wood.push(paint(boxAt(3.3, 0.22, 0.16, 0, baseY + 3.06, hw + 0.05), 0x3a2312));
  wood.push(paint(boxAt(0.22, 3.12, 0.16, -1.6, baseY + 1.56, hw + 0.05), 0x3a2312));
  wood.push(paint(boxAt(0.22, 3.12, 0.16, 1.6, baseY + 1.56, hw + 0.05), 0x3a2312));
  gold.push(paint(boxAt(1.9, 0.46, 0.07, 0, baseY + 3.48, hw + 0.10), 0xffffff));
  for (const sx of [-1, 1]) {
    const ring = new THREE.TorusGeometry(0.09, 0.018, 8, 18);
    ring.translate(sx * 0.35, baseY + 1.45, hw + 0.15);
    gold.push(paint(ring, 0xffffff));
    wood.push(paint(boxAt(0.07, 0.07, 0.75, sx * 1.95, baseY + 3.34, hw + 0.32), 0x3a2312));
    wood.push(paint(cylAt(0.013, 0.013, 0.3, 5, sx * 1.95, baseY + 3.16, hw + 0.64), 0x191008));
    lanternMats.push(new THREE.Matrix4().compose(
      new THREE.Vector3(sx * 1.95, baseY + 2.82, hw + 0.64), new THREE.Quaternion(),
      new THREE.Vector3(1.15, 0.98, 1.15)));
    gold.push(paint(cylAt(0.11, 0.11, 0.06, 10, sx * 1.95, baseY + 2.99, hw + 0.64), 0xffffff));
    gold.push(paint(cylAt(0.11, 0.11, 0.06, 10, sx * 1.95, baseY + 2.65, hw + 0.64), 0xffffff));
  }
}

/* ---------------- 祈年塔主体 ---------------- */
export function buildPagoda() {
  const grp = new THREE.Group();
  const rand = mulberry32(20270214);
  const stone = [], wood = [], walls = [], roofs = [], gold = [];
  const paneMats = [], paneCols = [], balusterMats = [], lanternMats = [];
  const PLAT = 2.8; // 基座总高（两级各 1.4）

  /* 基座：两级石台 + 压边 + 正面台阶 + 石栏杆 */
  stone.push(paint(boxAt(30, 1.4, 30, 0, 0.7, 0), 0x878b91, stoneNoise));
  stone.push(paint(boxAt(25, 1.4, 25, 0, 2.1, 0), 0x878b91, stoneNoise));
  stone.push(paint(boxAt(30.7, 0.2, 30.7, 0, 1.32, 0), 0x767a80, stoneNoise));
  stone.push(paint(boxAt(25.7, 0.2, 25.7, 0, 2.72, 0), 0x767a80, stoneNoise));
  for (let j = 0; j < 3; j++) {
    const h1 = 1.05 - j * 0.35;
    stone.push(paint(boxAt(7.5, h1, 0.44, 0, h1 / 2, 15 + 0.22 + j * 0.44), 0x82868c, stoneNoise));
    stone.push(paint(boxAt(6.5, h1, 0.44, 0, 1.4 + h1 / 2, 12.5 + 0.22 + j * 0.44), 0x82868c, stoneNoise));
  }
  stoneRailing(30, 1.4, 4.4, stone);
  stoneRailing(25, PLAT, 3.6, stone);

  /* 七层塔身 */
  let baseY = PLAT, topRoofY = 0;
  for (let i = 0; i < 7; i++) {
    const w = 13 * Math.pow(0.905, i), hw = w / 2, wallTop = baseY + 3.0;
    const isTop = i === 6;
    // 栏杆平台
    const bw = w + 1.7;
    stone.push(paint(boxAt(bw, 0.26, bw, 0, baseY - 0.13, 0), 0x6d7278, stoneNoise));
    floorRailing(bw, baseY, wood, balusterMats);
    // 塔身：底部暖亮 → 顶部冷暗的受光梯度（逐顶点）
    const wallGeo = new THREE.BoxGeometry(w, 3.0, w);
    wallGeo.translate(0, baseY + 1.5, 0);
    const cTop = new THREE.Color(0.50, 0.57, 0.70);
    paint(wallGeo, 0xffffff, (x, y, z, c) => {
      const t = Math.min(1, Math.max(0, (y - PLAT) / 30));
      c.setRGB(1.0, 0.93, 0.80).lerp(cTop, t);
    });
    walls.push(wallGeo);
    // 角柱 + 檐下梁
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      wood.push(paint(boxAt(0.36, 3.0, 0.36, sx * (hw - 0.17), baseY + 1.5, sz * (hw - 0.17)), 0x5f3420));
    for (let s = 0; s < 4; s++)
      wood.push(paint(fbox(w + 0.14, 0.3, 0.36, 0, wallTop - 0.16, hw - 0.03, s * Math.PI / 2), 0x4a2b18));
    // 窗与门
    for (let s = 0; s < 4; s++) {
      if (i === 0 && s === 0) addDoor(w, baseY, wood, gold, lanternMats);
      else addWindow(w, baseY, s, i === 0, wood, paneMats, paneCols, rand);
    }
    // 飞檐（翘角）+ 檐口包边 + 脊梁 + 檐角灯笼
    const half = hw + (isTop ? 1.95 : 1.65);
    const topY = wallTop + (isTop ? 1.5 : 0.62);
    const drop = isTop ? 2.0 : 1.25, lift = isTop ? 1.2 : 0.95;
    const tint = new THREE.Color(0x46586f).multiplyScalar(0.92 + rand() * 0.14);
    roofs.push(makeRoof(half, half, topY, drop, lift, tint));
    roofs.push(makeRim(half, half, topY, drop, lift,
      new THREE.Color(tint).multiplyScalar(0.78)));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const u0 = (hw * 0.55) / half;
      roofs.push(strut(
        new THREE.Vector3(sx * hw * 0.55, roofYAt(u0, u0, topY, drop, lift) + 0.03, sz * hw * 0.55),
        new THREE.Vector3(sx * (half - 0.04), roofYAt(1, 1, topY, drop, lift) + 0.02, sz * (half - 0.04)),
        0.13, 0.09, new THREE.Color(tint).multiplyScalar(0.85)));
      const cx = sx * (half - 0.14), cz = sz * (half - 0.14);
      const cy = roofYAt(1, 1, topY, drop, lift);
      wood.push(paint(cylAt(0.013, 0.013, 0.44, 5, cx, cy - 0.22, cz), 0x191008));
      lanternMats.push(new THREE.Matrix4().compose(
        new THREE.Vector3(cx, cy - 0.62, cz), new THREE.Quaternion(),
        new THREE.Vector3(1, 0.85, 1)));
      gold.push(paint(cylAt(0.095, 0.095, 0.055, 10, cx, cy - 0.47, cz), 0xffffff));
      gold.push(paint(cylAt(0.095, 0.095, 0.055, 10, cx, cy - 0.77, cz), 0xffffff));
    }
    if (isTop) topRoofY = topY;
    baseY = wallTop + 1.18;
  }

  /* 塔顶盖座 + 金色塔刹（相轮 + 宝珠） */
  stone.push(paint(boxAt(2.0, 0.26, 2.0, 0, topRoofY + 0.1, 0), 0x3f4a5c, stoneNoise));
  const y0 = topRoofY + 0.23;
  gold.push(paint(cylAt(0.40, 0.50, 0.32, 14, 0, y0 + 0.16, 0), 0xffffff));
  gold.push(paint(cylAt(0.065, 0.065, 2.5, 8, 0, y0 + 1.57, 0), 0xffffff));
  for (let k = 0; k < 4; k++) {
    const ring = new THREE.TorusGeometry(0.36 - 0.05 * k, 0.05, 10, 22);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, y0 + 0.62 + k * 0.30, 0);
    gold.push(paint(ring, 0xffffff));
  }
  const orb = new THREE.SphereGeometry(0.25, 16, 12);
  orb.translate(0, y0 + 2.15, 0);
  gold.push(paint(orb, 0xffffff));
  gold.push(paint(cylAt(0.001, 0.09, 0.6, 10, 0, y0 + 2.62, 0), 0xffffff));

  /* 合并网格 */
  const stoneMesh = new THREE.Mesh(mergeGeos(stone), stdMat({ roughness: 0.95 }));
  const woodMesh = new THREE.Mesh(mergeGeos(wood), stdMat({ roughness: 0.8 }));
  const wallMesh = new THREE.Mesh(mergeGeos(walls), stdMat({ color: 0xa79a83, roughness: 0.88 }));
  const roofMesh = new THREE.Mesh(mergeGeos(roofs),
    stdMat({ roughness: 0.85, side: THREE.DoubleSide }));
  const goldMesh = new THREE.Mesh(mergeGeos(gold),
    new THREE.MeshStandardMaterial({ color: 0xd9a94f, metalness: 0.95, roughness: 0.34 }));
  for (const m of [stoneMesh, woodMesh, wallMesh, roofMesh, goldMesh]) {
    m.castShadow = true; m.receiveShadow = true; grp.add(m);
  }
  // 栏柱（一次实例化绘制）
  const balusters = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.04, 0.058, 0.68, 6),
    new THREE.MeshStandardMaterial({ color: 0x50301b, roughness: 0.8 }), balusterMats.length);
  balusterMats.forEach((m, i) => balusters.setMatrixAt(i, m));
  grp.add(balusters);
  // 亮窗（一次实例化绘制，逐窗颜色）
  const panes = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({}), paneMats.length);
  paneMats.forEach((m, i) => { panes.setMatrixAt(i, m); panes.setColorAt(i, paneCols[i]); });
  if (panes.instanceColor) panes.instanceColor.needsUpdate = true;
  grp.add(panes);
  // 红灯笼（一次实例化绘制，自发光）
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0x8a1a0c, emissive: 0xff3520, emissiveIntensity: 2.05, roughness: 0.55
  });
  const lanterns = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.17, 14, 10), lanternMat, lanternMats.length);
  lanternMats.forEach((m, i) => lanterns.setMatrixAt(i, m));
  grp.add(lanterns);
  grp.userData.lanternMat = lanternMat;
  return grp;
}

/* ---------------- 广场石板纹理（同心环 + 放射缝 + 噪点） ---------------- */
function makePlazaTexture() {
  if (typeof document === 'undefined') return null;
  const s = 1024, cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#39404c';
  ctx.fillRect(0, 0, s, s);
  const cx = s / 2, cy = s / 2;
  let k = 0;
  for (let r = s * 0.52; r > s * 0.03; r -= s * 0.045, k++) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = k % 2 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.17)';
    ctx.lineWidth = s * 0.021;
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.20)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * s * 0.055, cy + Math.sin(a) * s * 0.055);
    ctx.lineTo(cx + Math.cos(a) * s * 0.5, cy + Math.sin(a) * s * 0.5);
    ctx.stroke();
  }
  for (let i = 0; i < 9000; i++) {
    const v = Math.random();
    ctx.fillStyle = v > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(Math.random() * s, Math.random() * s, 1.6, 1.6);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/* ---------------- 极简环境（只为衬托主角） ---------------- */
export function buildEnvironment() {
  const grp = new THREE.Group();
  const rand = mulberry32(777);

  // 压暗的蓝灰外围地面
  const ground = new THREE.Mesh(new THREE.CircleGeometry(340, 48),
    new THREE.MeshStandardMaterial({ color: 0x0c1424, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.03;
  ground.receiveShadow = true;
  grp.add(ground);

  // 圆形石板广场
  const plazaMat = new THREE.MeshStandardMaterial({ roughness: 0.96, color: 0xffffff });
  const tex = makePlazaTexture();
  if (tex) plazaMat.map = tex; else plazaMat.color = new THREE.Color(0x39404c);
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(34, 72), plazaMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.receiveShadow = true;
  grp.add(plaza);

  // 远处蓝灰简模楼块（无亮窗，仅两栋带稀疏暗窗）
  const blockMat = new THREE.MeshStandardMaterial({ color: 0x27334a, roughness: 1 });
  const blockDefs = [
    [64, -40, 18, 30, 16, 0.2], [-72, -22, 22, 24, 18, -0.15], [-50, 54, 16, 20, 14, 0.4],
    [78, 32, 20, 36, 18, 0.1], [30, -80, 24, 26, 20, 0], [-16, 86, 18, 22, 16, 0.3],
    [98, -64, 26, 30, 20, -0.3], [-98, 58, 20, 26, 18, 0.15]
  ];
  for (const [bx, bz, bw, bh, bd, bry] of blockDefs) {
    const bm = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), blockMat);
    bm.position.set(bx, bh / 2 - 0.1, bz);
    bm.rotation.y = bry;
    bm.receiveShadow = true;
    grp.add(bm);
  }
  const winGeos = [];
  for (const idx of [0, 3]) {
    const [bx, bz, bw, bh, bd] = blockDefs[idx];
    const dir = new THREE.Vector3(-bx, 0, -bz).normalize();
    const perp = new THREE.Vector3(-dir.z, 0, dir.x);
    const dist = (Math.abs(dir.x) * bw + Math.abs(dir.z) * bd) / 2 + 0.06;
    const ang = Math.atan2(dir.x, dir.z);
    for (let ry2 = 4; ry2 < bh - 3; ry2 += 3.4) {
      for (let cx2 = -bw / 2 + 2.2; cx2 < bw / 2 - 2; cx2 += 2.8) {
        if (rand() < 0.72) continue;
        const p = new THREE.Vector3(bx, ry2, bz).addScaledVector(dir, dist).addScaledVector(perp, cx2);
        const pg = new THREE.PlaneGeometry(0.95, 1.25);
        pg.rotateY(ang);
        pg.translate(p.x, p.y, p.z);
        const b = 0.5 + rand() * 0.6;
        winGeos.push(paint(pg, new THREE.Color(0.30 * b, 0.38 * b, 0.52 * b)));
      }
    }
  }
  if (winGeos.length)
    grp.add(new THREE.Mesh(mergeGeos(winGeos), new THREE.MeshBasicMaterial({ vertexColors: true })));

  // 深色团状树
  const folGeos = [], trunkGeos = [];
  const treeDefs = [[41, 12, 1.2], [-39, 19, 1.35], [-31, -35, 1.1], [25, -43, 1.25],
    [49, -15, 0.95], [-53, -7, 1.4], [13, 49, 1.15], [-15, 45, 1.0], [56, 29, 1.3], [-58, 34, 1.05]];
  const folCols = [0x1d3023, 0x182b1f, 0x223828];
  for (const [tx, tz, ts] of treeDefs) {
    trunkGeos.push(paint(cylAt(0.13 * ts, 0.19 * ts, 2.7 * ts, 7, tx, 1.35 * ts, tz), 0x2e2119));
    for (const [ox, oy, oz, orr] of [[0, 3.6, 0, 2.3], [0.9, 2.9, 0.4, 1.6], [-0.8, 3.1, -0.5, 1.5]]) {
      const ig = new THREE.IcosahedronGeometry(orr * ts, 1);
      ig.translate(tx + ox * ts, oy * ts, tz + oz * ts);
      folGeos.push(paint(ig, folCols[Math.floor(rand() * 3)]));
    }
  }
  const fol = new THREE.Mesh(mergeGeos(folGeos), stdMat({ roughness: 1, flatShading: true }));
  fol.castShadow = true; fol.receiveShadow = true;
  grp.add(fol);
  const trunks = new THREE.Mesh(mergeGeos(trunkGeos), stdMat({ roughness: 1 }));
  trunks.castShadow = true;
  grp.add(trunks);

  // 两串悬链线灯串（灯杆 + 垂线 + 暖色光球）
  const darkGeos = [], goldGeos = [], bulbMats = [], bulbCols = [];
  for (const [px, pz] of [[-19, 17], [19, 17], [-16, -19], [16, -19]]) {
    darkGeos.push(paint(cylAt(0.055, 0.08, 5.6, 8, px, 2.8, pz), 0x2a1d13));
    const knob = new THREE.SphereGeometry(0.1, 10, 8);
    knob.translate(px, 5.68, pz);
    goldGeos.push(paint(knob, 0xffffff));
  }
  const strings = [
    new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-19, 5.5, 17), new THREE.Vector3(0, 3.1, 17.6), new THREE.Vector3(19, 5.5, 17)),
    new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-16, 5.5, -19), new THREE.Vector3(0, 3.3, -19.6), new THREE.Vector3(16, 5.5, -19))
  ];
  for (const curve of strings) {
    darkGeos.push(paint(new THREE.TubeGeometry(curve, 42, 0.02, 5), 0x0d0f13));
    const n = 26;
    for (let i = 0; i < n; i++) {
      const p = curve.getPoint((i + 0.5) / n);
      bulbMats.push(new THREE.Matrix4().compose(
        new THREE.Vector3(p.x, p.y - 0.14, p.z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)));
      const b = 0.65 + rand() * 0.5;
      bulbCols.push(new THREE.Color(1.0 * b, 0.72 * b, 0.36 * b));
    }
  }
  grp.add(new THREE.Mesh(mergeGeos(darkGeos), stdMat({ roughness: 0.9 })));
  grp.add(new THREE.Mesh(mergeGeos(goldGeos),
    new THREE.MeshStandardMaterial({ color: 0xd9a94f, metalness: 0.95, roughness: 0.34 })));
  const bulbs = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.085, 10, 8), new THREE.MeshBasicMaterial({}), bulbMats.length);
  bulbMats.forEach((m, i) => { bulbs.setMatrixAt(i, m); bulbs.setColorAt(i, bulbCols[i]); });
  if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
  grp.add(bulbs);
  return grp;
}

/* ---------------- 渲染初始化（仅浏览器） ---------------- */
async function init() {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  document.getElementById('app').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070d1a);
  scene.fog = new THREE.FogExp2(0x070d1a, 0.0032);

  const camera = new THREE.PerspectiveCamera(
    42, window.innerWidth / window.innerHeight, 0.1, 700);
  camera.position.set(38, 24, 48);

  const pagoda = buildPagoda();
  scene.add(pagoda);
  scene.add(buildEnvironment());

  // 光影：半球天光（天蓝/地暗）+ 带阴影的月光 + 塔基四向暖色泛光洗墙 + 门前点光
  scene.add(new THREE.HemisphereLight(0x9db8e8, 0x131c2a, 0.5));
  const moon = new THREE.DirectionalLight(0xcfe0ff, 1.15);
  moon.position.set(48, 74, -30);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  moon.shadow.camera.left = -55; moon.shadow.camera.right = 55;
  moon.shadow.camera.top = 55; moon.shadow.camera.bottom = -55;
  moon.shadow.camera.near = 10; moon.shadow.camera.far = 220;
  moon.shadow.bias = -0.0004;
  moon.shadow.normalBias = 0.03;
  scene.add(moon);
  scene.add(moon.target);
  const washTarget = new THREE.Object3D();
  washTarget.position.set(0, 11, 0);
  scene.add(washTarget);
  for (const [sx, sz] of [[22, 22], [-22, 22], [22, -22], [-22, -22]]) {
    const spot = new THREE.SpotLight(0xffa050, 1500, 130, 0.62, 1.0, 2.0);
    spot.position.set(sx, 1.0, sz);
    spot.target = washTarget;
    scene.add(spot);
  }
  const doorGlow = new THREE.PointLight(0xff9a3c, 110, 36, 2.0);
  doorGlow.position.set(0, 5.8, 10.5);
  scene.add(doorGlow);

  const { OrbitControls } = await import('../assets/three/OrbitControls.js');
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 11.5, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 20;
  controls.maxDistance = 115;
  controls.minPolarAngle = 0.32;
  controls.maxPolarAngle = 1.48;
  controls.autoRotate = true;
  controls.autoRotateSpeed = -0.55;
  let idleTimer = null;
  controls.addEventListener('start', () => {
    controls.autoRotate = false;
    if (idleTimer) clearTimeout(idleTimer);
  });
  controls.addEventListener('end', () => {
    idleTimer = setTimeout(() => { controls.autoRotate = true; }, 3500);
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const lanternMat = pagoda.userData.lanternMat;
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const t = clock.getElapsedTime();
    if (lanternMat)
      lanternMat.emissiveIntensity = 2.05 + Math.sin(t * 7.3) * 0.10 + Math.sin(t * 12.7 + 1.7) * 0.06;
    controls.update();
    renderer.render(scene, camera);
  });
}
if (typeof document !== 'undefined') {
  init().catch(err => console.error(err));
}
