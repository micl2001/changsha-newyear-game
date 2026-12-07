/* 景点真模型 — Phase B1：迎春门 / 古镇灯街 / 月湖泛舟 / 星环摩天轮 / 金龙过山车
 * Phase B2：木马灯庭 / 祈年戏台 / 庙会食街 / 祈愿福树（全园十景点齐备）
 * 建模规格对齐祈年塔样板：真几何、MeshStandardMaterial 受光层次、
 * 亮窗/灯光逐个随机，禁止点阵光点与贴图盒子。
 * 每景点双状态：未点亮（结构压暗、灯全关）/ 已点亮（全灯 + 地面泛光池），
 * 状态源头 window.ParkState，由 main.js 在 setDone 时同步调用 setLit。
 * 暴露 window.ParkAttractions = { setLit(id,on), isLit(id), runCoaster() }。 */
import * as THREE from '../assets/three/three.module.js';
import { Reflector } from '../assets/three/Reflector.js';
import { SPOTS, spotById, LAKE, HILL, hillHeight } from './layout.js';

/* ---------------- 通用小工具（与 pagoda.js 同源做法） ---------------- */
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
const stdMat = opts => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true }, opts));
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
/* 飞檐曲面（与祈年塔同一函数族） */
function roofYAt(u, v, topY, drop, lift) {
  const c = Math.max(u, v);
  return topY - drop * Math.pow(c, 1.6) + lift * Math.pow(u * v, 5) * Math.pow(c, 3);
}
function makeRoof(halfW, halfD, topY, drop, lift, tint) {
  const seg = 18;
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
function rimPoints(halfW, halfD, topY, drop, lift) {
  const pts = [];
  const per = 14;
  const edge = (x0, z0, x1, z1) => {
    for (let i = 0; i < per; i++) {
      const t = i / per, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      pts.push(new THREE.Vector3(x,
        roofYAt(Math.abs(x) / halfW, Math.abs(z) / halfD, topY, drop, lift) + 0.02, z));
    }
  };
  edge(-halfW, -halfD, halfW, -halfD); edge(halfW, -halfD, halfW, halfD);
  edge(halfW, halfD, -halfW, halfD); edge(-halfW, halfD, -halfW, -halfD);
  return pts;
}
function rimTube(halfW, halfD, topY, drop, lift, radius) {
  const curve = new THREE.CatmullRomCurve3(rimPoints(halfW, halfD, topY, drop, lift), true, 'centripetal');
  return new THREE.TubeGeometry(curve, 120, radius, 6, true);
}

/* ---------------- 点亮机制 ---------------- */
let poolTex = null;
function getPoolTexture() {
  if (poolTex || typeof document === 'undefined') return poolTex;
  const s = 256, cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.34)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  poolTex = new THREE.CanvasTexture(cv);
  return poolTex;
}
const poolGeoUnit = new THREE.CircleGeometry(1, 36);
function makePool(r, y) {
  const mat = new THREE.MeshBasicMaterial({
    map: getPoolTexture(), transparent: true, opacity: 0.34,
    blending: THREE.AdditiveBlending, depthWrite: false, color: 0xff9a40
  });
  const m = new THREE.Mesh(poolGeoUnit, mat);
  m.rotation.x = -Math.PI / 2;
  m.scale.set(r, r, 1);
  m.position.y = y == null ? 0.14 : y;
  m.renderOrder = 2;
  m.visible = false;
  return m;
}
function newRec(id, group) {
  return { id, group, structMats: [], glowMats: [], lights: [], pool: null, lit: false, update: null };
}
function regStruct(rec, mat) {
  mat.userData.baseColor = mat.color.clone();
  rec.structMats.push(mat);
  return mat;
}
function regGlowBasic(rec, mat, onColor, offColor) {
  mat.userData.glowBasic = true;
  mat.userData.onColor = new THREE.Color(onColor);
  mat.userData.offColor = new THREE.Color(offColor);
  rec.glowMats.push(mat);
  return mat;
}
function regGlowEmissive(rec, mat, intensity) {
  mat.userData.glowEmissive = intensity;
  rec.glowMats.push(mat);
  return mat;
}
function regLight(rec, light, onIntensity) {
  light.userData.onIntensity = onIntensity;
  light.intensity = 0;
  rec.lights.push(light);
  return light;
}
function applyLit(rec, on) {
  rec.lit = on;
  for (const m of rec.structMats)
    m.color.copy(m.userData.baseColor).multiplyScalar(on ? 1 : 0.46);
  for (const m of rec.glowMats) {
    if (m.userData.glowBasic) m.color.copy(on ? m.userData.onColor : m.userData.offColor);
    if (m.userData.glowEmissive !== undefined)
      m.emissiveIntensity = on ? m.userData.glowEmissive : 0.03;
  }
  for (const L of rec.lights) L.intensity = on ? L.userData.onIntensity : 0;
  if (rec.pool) rec.pool.visible = on;
}
function finishRec(rec, group, clickTargets, opts) {
  const o = opts || {};
  group.userData.spotId = rec.id;
  group.traverse(m => {
    if (!m.isMesh) return;
    if (m !== rec.pool) {
      m.castShadow = !o.noShadow && !(m.material && m.material.isMeshBasicMaterial);
      m.receiveShadow = true;
      clickTargets.push(m);
    }
  });
  if (rec.pool) group.add(rec.pool);
  return rec;
}
/* 一颗灯笼（球身 + 上下金帽），返回未上色几何，供发光材质合并 */
function lanternGeo(r, x, y, z, squash) {
  const parts = [];
  const body = new THREE.SphereGeometry(r, 12, 9);
  body.scale(1, squash || 0.82, 1);
  body.translate(x, y, z);
  parts.push(body);
  parts.push(cylAt(r * 0.42, r * 0.42, r * 0.22, 8, x, y + r * (squash || 0.82) + r * 0.08, z));
  parts.push(cylAt(r * 0.42, r * 0.42, r * 0.22, 8, x, y - r * (squash || 0.82) - r * 0.08, z));
  return parts;
}
function lanternMat(rec, emissiveIntensity) {
  const m = new THREE.MeshStandardMaterial({
    color: 0x9e2010, emissive: 0xff3820, emissiveIntensity: 0.03, roughness: 0.55
  });
  return regGlowEmissive(rec, m, emissiveIntensity == null ? 2.1 : emissiveIntensity);
}
function goldMat(rec, opts) {
  const m = new THREE.MeshStandardMaterial(Object.assign(
    { color: 0xd9a94f, metalness: 0.9, roughness: 0.36 }, opts || {}));
  return regStruct(rec, m);
}

/* ---------------- 1. 迎春门：三间四柱牌坊 ---------------- */
function buildGate(spot) {
  const grp = new THREE.Group();
  const rec = newRec('gate', grp);
  const rand = mulberry32(20270201);
  const stone = [], red = [], dark = [], roofs = [], gold = [], glowGeos = [];
  // 石阶基座
  stone.push(paint(boxAt(21, 0.55, 8.4, 0, 0.27, 0), 0x7d8288, stoneNoise));
  stone.push(paint(boxAt(18.6, 0.4, 6.8, 0, 0.75, 0), 0x84898f, stoneNoise));
  for (const sz of [-1, 1]) {
    stone.push(paint(boxAt(5.4, 0.28, 1.1, 0, 0.14, sz * 4.6), 0x82868c, stoneNoise));
    stone.push(paint(boxAt(5.4, 0.28, 1.1, 0, 0.42, sz * 3.9), 0x82868c, stoneNoise));
  }
  // 四柱 + 柱础
  const colX = [-7.2, -2.4, 2.4, 7.2];
  for (const x of colX) {
    stone.push(paint(boxAt(1.25, 0.8, 1.25, x, 1.35, 0), 0x767a80, stoneNoise));
    red.push(paint(cylAt(0.37, 0.42, 6.4, 12, x, 4.95, 0), 0x8e2320,
      (px, py, pz, c) => c.multiplyScalar(0.92 + 0.10 * ((py % 1.6) / 1.6))));
    gold.push(boxAt(0.95, 0.22, 0.95, x, 8.28, 0));
  }
  // 额枋（上下两道横梁）+ 雀替
  red.push(paint(boxAt(16.6, 0.62, 0.55, 0, 6.35, 0), 0x7c1d18));
  red.push(paint(boxAt(16.6, 0.5, 0.5, 0, 7.55, 0), 0x7c1d18));
  for (const x of colX) for (const sz of [-1, 1])
    dark.push(paint(boxAt(0.5, 0.7, 0.4, x, 5.85, sz * 0.1), 0x4a2b18));
  // 中央上层小楼阁（撑起上层檐）
  red.push(paint(boxAt(9.6, 0.5, 0.5, 0, 9.0, 0), 0x7c1d18));
  for (const x of [-4.2, 4.2]) red.push(paint(cylAt(0.2, 0.23, 1.5, 10, x, 8.6, 0), 0x8e2320));
  // 双层飞檐 + 檐口包边
  const tint1 = new THREE.Color(0x46586f), tint2 = new THREE.Color(0x3e5069);
  roofs.push(makeRoof(10.6, 2.7, 8.9, 1.6, 0.85, tint1));
  roofs.push(paint(rimTube(10.6, 2.7, 8.9, 1.6, 0.85, 0.09), new THREE.Color(tint1).multiplyScalar(0.75)));
  roofs.push(makeRoof(5.8, 2.3, 11.6, 1.35, 0.95, tint2));
  roofs.push(paint(rimTube(5.8, 2.3, 11.6, 0.95, 0.09), new THREE.Color(tint2).multiplyScalar(0.75)));
  // 金字牌匾（金板 + 菱形纹样，无文字）
  gold.push(boxAt(3.6, 1.15, 0.16, 0, 6.95, 0.42));
  gold.push(boxAt(3.6, 1.15, 0.16, 0, 6.95, -0.42));
  for (const sz of [-1, 1]) for (let k = -1; k <= 1; k++) {
    const dg = new THREE.BoxGeometry(0.34, 0.34, 0.06);
    dg.rotateZ(Math.PI / 4); // 先绕自身中心转成菱形，再平移到位
    dg.translate(k * 0.95, 6.95, sz * 0.52);
    gold.push(dg);
  }
  // 两侧大红灯笼柱
  const lantGeos = [];
  for (const sx of [-1, 1]) {
    stone.push(paint(boxAt(1.5, 0.7, 1.5, sx * 11.6, 0.35, 0), 0x767a80, stoneNoise));
    dark.push(paint(cylAt(0.09, 0.13, 5.4, 8, sx * 11.6, 3.4, 0), 0x2c2016));
    lantGeos.push(...lanternGeo(0.92, sx * 11.6, 5.6, 0));
    gold.push(cylAt(0.2, 0.2, 0.5, 8, sx * 11.6, 6.65, 0));
  }
  // 檐下灯带（上下两层檐口各两条）
  const stripMat = regGlowBasic(rec, new THREE.MeshBasicMaterial({ color: 0x201409 }), 0xffc37a, 0x201409);
  const stripGeos = [];
  stripGeos.push(boxAt(20.6, 0.07, 0.07, 0, 7.22, 2.62), boxAt(20.6, 0.07, 0.07, 0, 7.22, -2.62));
  stripGeos.push(boxAt(11.0, 0.07, 0.07, 0, 10.2, 2.22), boxAt(11.0, 0.07, 0.07, 0, 10.2, -2.22));
  const strips = new THREE.Mesh(mergeGeos(stripGeos), stripMat);
  grp.add(strips);
  // 合并静态网格
  const stoneMesh = new THREE.Mesh(mergeGeos(stone), regStruct(rec, stdMat({ roughness: 0.95 })));
  const redMesh = new THREE.Mesh(mergeGeos(red), regStruct(rec, stdMat({ roughness: 0.72 })));
  const darkMesh = new THREE.Mesh(mergeGeos(dark), regStruct(rec, stdMat({ roughness: 0.85 })));
  const roofMesh = new THREE.Mesh(mergeGeos(roofs),
    regStruct(rec, stdMat({ roughness: 0.85, side: THREE.DoubleSide })));
  const goldMesh = new THREE.Mesh(mergeGeos(gold), goldMat(rec));
  const lantMesh = new THREE.Mesh(mergeGeos(lantGeos), lanternMat(rec, 2.3));
  grp.add(stoneMesh, redMesh, darkMesh, roofMesh, goldMesh, lantMesh);
  void glowGeos; void rand;
  regLight(rec, new THREE.PointLight(0xff9a3c, 0, 52, 2), 320).position.set(0, 4.6, 4.2);
  regLight(rec, new THREE.PointLight(0xff9a3c, 0, 52, 2), 320).position.set(0, 4.6, -4.2);
  grp.add(...rec.lights);
  rec.pool = makePool(13.5);
  grp.position.set(spot.x, spot.y, spot.z);
  return rec;
}

/* ---------------- 2. 古镇灯街：双排店铺短街 ---------------- */
function buildOldStreet(spot) {
  const grp = new THREE.Group();
  const rec = newRec('oldstreet', grp);
  const rand = mulberry32(20270202);
  const stone = [], wood = [], walls = [], roofs = [], cloth = [], signs = [];
  const paneGeos = [], lantGeos = [];
  // 街面石板
  stone.push(paint(boxAt(21, 0.14, 9.6, 0, 0.07, 0), 0x565b52, stoneNoise));
  stone.push(paint(boxAt(21, 0.1, 1.1, 0, 0.05, 5.35), 0x6d7278, stoneNoise));
  stone.push(paint(boxAt(21, 0.1, 1.1, 0, 0.05, -5.35), 0x6d7278, stoneNoise));
  const clothCols = [0xb8452e, 0x2e7f86, 0xd9a441, 0x7a4a8c, 0xb8452e, 0x2e7f86];
  const signCols = [0xa3271e, 0x1f5f6e, 0xc78f2c, 0x5d3a7a, 0xa3271e, 0x1f5f6e];
  const swayers = [];
  let shopIdx = 0;
  function shop(cx, cz, face, w, h, style) {
    const d = 4.6, hw = w / 2, hd = d / 2;
    // 店身：底部暖、顶部冷的受光梯度
    const body = new THREE.BoxGeometry(w, h, d);
    body.translate(cx, h / 2 + 0.1, cz);
    paint(body, 0xffffff, (px, py, pz, c) => {
      const t = Math.min(1, Math.max(0, py / (h + 1)));
      c.setRGB(0.98, 0.90, 0.78).lerp(new THREE.Color(0.52, 0.58, 0.70), t * 0.85);
    });
    walls.push(body);
    // 屋顶：A 坡顶飞檐 / B 马头墙阶梯山墙
    const topY = h + 1.35;
    roofs.push(makeRoof(hw + 0.55, hd + 0.55, topY, 1.05, style === 0 ? 0.55 : 0.22,
      new THREE.Color(0x44546c).multiplyScalar(0.9 + rand() * 0.18)));
    if (style === 1) {
      for (const sx of [-1, 1]) {
        walls.push(paint(boxAt(0.5, 0.75, d + 0.3, cx + sx * (hw - 0.25), h + 0.55, cz), 0x9aa0a4, stoneNoise));
        walls.push(paint(boxAt(0.5, 0.55, d + 0.3, cx + sx * (hw - 0.75), h + 1.05, cz), 0x9aa0a4, stoneNoise));
        walls.push(paint(boxAt(0.5, 0.4, d + 0.3, cx + sx * (hw - 1.2), h + 1.42, cz), 0x9aa0a4, stoneNoise));
      }
    }
    // 门面：门洞 + 两扇木格窗（框 + 亮窗面）
    const fz = cz + face * (hd + 0.03);
    wood.push(paint(boxAt(1.5, 2.5, 0.1, cx, 1.35, fz), 0x2a1a0e));
    wood.push(paint(boxAt(1.7, 0.14, 0.14, cx, 2.68, fz), 0x3a2312));
    for (const wx of [-w * 0.31, w * 0.31]) {
      const gx = cx + wx;
      wood.push(paint(boxAt(1.35, 1.7, 0.08, gx, 1.75, fz), 0x3a2312));
      wood.push(paint(boxAt(0.07, 1.6, 0.06, gx, 1.75, fz + face * 0.02), 0x3a2312));
      wood.push(paint(boxAt(1.25, 0.07, 0.06, gx, 1.75, fz + face * 0.02), 0x3a2312));
      const pane = new THREE.PlaneGeometry(1.18, 1.52);
      if (face < 0) pane.rotateY(Math.PI);
      pane.translate(gx, 1.75, fz + face * 0.015);
      const r = rand();
      let col;
      if (r < 0.16) col = new THREE.Color(0.10, 0.13, 0.19);
      else { const b = 0.5 + rand() * 0.55; col = new THREE.Color(1.0 * b, 0.70 * b, 0.36 * b); }
      paneGeos.push(paint(pane, col));
    }
    // 店招牌（彩色牌面 + 金边，无文字）
    signs.push(paint(boxAt(0.62, 1.7, 0.09, cx + hw - 0.5, 2.2, fz + face * 0.06), signCols[shopIdx % 6]));
    signs.push(paint(boxAt(0.72, 0.1, 0.1, cx + hw - 0.5, 3.1, fz + face * 0.06), 0xd9a94f));
    signs.push(paint(boxAt(0.72, 0.1, 0.1, cx + hw - 0.5, 1.3, fz + face * 0.06), 0xd9a94f));
    // 布幌：横杆 + 布幔（可轻晃）
    const pole = cylAt(0.035, 0.035, 1.7, 6, cx - hw + 0.6, h - 0.55, fz + face * 0.8);
    pole.rotateX(0); // 杆沿 Y 的细柱改作横杆支架
    wood.push(paint(pole, 0x3a2312));
    const clothGeo = new THREE.PlaneGeometry(0.95, 1.35, 1, 3);
    clothGeo.translate(0, -0.68, 0);
    const clothMesh = new THREE.Mesh(clothGeo,
      new THREE.MeshStandardMaterial({ color: clothCols[shopIdx % 6], roughness: 0.9, side: THREE.DoubleSide }));
    clothMesh.position.set(cx - hw + 0.6, h - 0.5, fz + face * 0.85);
    if (face < 0) clothMesh.rotation.y = Math.PI;
    clothMesh.castShadow = true;
    grp.add(clothMesh);
    regStruct(rec, clothMesh.material);
    swayers.push({ mesh: clothMesh, phase: rand() * 6.28, base: clothMesh.rotation.x });
    // 门口成对小灯笼
    lantGeos.push(...lanternGeo(0.17, cx - 1.05, 2.95, fz + face * 0.22));
    lantGeos.push(...lanternGeo(0.17, cx + 1.05, 2.95, fz + face * 0.22));
    shopIdx++;
  }
  const widths = [6.2, 5.4, 6.4];
  let cx = -8.6;
  widths.forEach((w, i) => { shop(cx + w / 2, -5.4, 1, w, 5.2 + (i % 2) * 0.9 + rand() * 0.5, i % 2); cx += w + 0.55; });
  cx = -8.6;
  widths.forEach((w, i) => { shop(cx + w / 2, 5.4, -1, w, 5.0 + ((i + 1) % 2) * 0.9 + rand() * 0.5, (i + 1) % 2); cx += w + 0.55; });
  // 横跨街道的灯笼串（两排悬链线）
  const stringDark = [];
  for (const sx of [-5.2, 5.2]) {
    const mid = new THREE.Vector3(sx, 5.6, 0);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, 6.6, -5.6), mid, new THREE.Vector3(sx, 6.6, 5.6)]);
    stringDark.push(new THREE.TubeGeometry(curve, 24, 0.03, 5));
    for (let k = 1; k <= 7; k++) {
      const p = curve.getPoint(k / 8);
      lantGeos.push(...lanternGeo(0.19, p.x, p.y - 0.3, p.z));
    }
  }
  const wallMesh = new THREE.Mesh(mergeGeos(walls), regStruct(rec, stdMat({ roughness: 0.88 })));
  const woodMesh = new THREE.Mesh(mergeGeos(wood), regStruct(rec, stdMat({ roughness: 0.8 })));
  const stoneMesh = new THREE.Mesh(mergeGeos(stone), regStruct(rec, stdMat({ roughness: 0.95 })));
  const roofMesh = new THREE.Mesh(mergeGeos(roofs),
    regStruct(rec, stdMat({ roughness: 0.85, side: THREE.DoubleSide })));
  const signMesh = new THREE.Mesh(mergeGeos(signs), regStruct(rec, stdMat({ roughness: 0.6 })));
  const stringMesh = new THREE.Mesh(mergeGeos(stringDark), regStruct(rec, stdMat({ roughness: 0.9 })));
  const paneMat = regGlowBasic(rec, new THREE.MeshBasicMaterial({ vertexColors: true }),
    0xffffff, 0x232a38);
  const paneMesh = new THREE.Mesh(mergeGeos(paneGeos), paneMat);
  const lantMesh = new THREE.Mesh(mergeGeos(lantGeos), lanternMat(rec, 2.2));
  grp.add(wallMesh, woodMesh, stoneMesh, roofMesh, signMesh, stringMesh, paneMesh, lantMesh);
  void cloth;
  regLight(rec, new THREE.PointLight(0xffa050, 0, 40, 2), 210).position.set(-4, 3.6, 0);
  regLight(rec, new THREE.PointLight(0xffa050, 0, 40, 2), 210).position.set(5, 3.6, 0);
  grp.add(...rec.lights);
  rec.pool = makePool(13);
  rec.update = (dt, t) => {
    for (const s of swayers) s.mesh.rotation.x = s.base + Math.sin(t * 1.6 + s.phase) * 0.10;
  };
  grp.position.set(spot.x, spot.y, spot.z);
  return rec;
}

/* ---------------- 3. 月湖泛舟：湖心亭 + 拱桥 + 篷船 ---------------- */
function buildLake(spot) {
  const grp = new THREE.Group();
  const rec = newRec('lake', grp);
  const rand = mulberry32(20270203);
  const stone = [], red = [], dark = [], gold = [], lantGeos = [];
  // 湖心石台
  stone.push(paint(cylAt(6.9, 7.5, 0.9, 28, 0, 0.45, 0), 0x767b82, stoneNoise));
  stone.push(paint(cylAt(5.5, 5.9, 0.35, 24, 0, 1.05, 0), 0x84898f, stoneNoise));
  // 六角亭：六柱 + 栏杆 + 环梁
  const colR = 3.3, floorY = 1.22;
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * Math.PI * 2;
    red.push(paint(cylAt(0.15, 0.18, 3.1, 10, Math.cos(a) * colR, floorY + 1.55, Math.sin(a) * colR), 0x8e2320));
    const am = a + Math.PI / 6;
    const rail = boxAt(3.3, 0.5, 0.09, Math.cos(am) * colR, floorY + 0.42, Math.sin(am) * colR, -(am + Math.PI / 2));
    red.push(paint(rail, 0x5f3420));
    const railTop = boxAt(3.3, 0.09, 0.14, Math.cos(am) * colR, floorY + 0.7, Math.sin(am) * colR, -(am + Math.PI / 2));
    red.push(paint(railTop, 0x4a2b18));
  }
  dark.push(paint(cylAt(3.95, 3.95, 0.26, 6, 0, floorY + 3.22, 0), 0x3a2312));
  // 攒尖顶：六棱锥面 + 角部上翘（顶点位移）
  const roofGeo = new THREE.CylinderGeometry(0.45, 5.3, 1.95, 6, 3);
  {
    const pos = roofGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const ang = Math.atan2(z, x);
      const ringF = 1 - (y + 0.975) / 1.95;
      pos.setY(i, y + Math.pow(Math.abs(Math.cos(3 * ang)), 6) * ringF * 0.6);
    }
    roofGeo.computeVertexNormals();
  }
  const roofMesh = new THREE.Mesh(paint(roofGeo, 0x46586f),
    regStruct(rec, stdMat({ roughness: 0.85, side: THREE.DoubleSide })));
  roofMesh.position.y = floorY + 4.3;
  grp.add(roofMesh);
  // 檐口六角包边
  const rimPts = [];
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * Math.PI * 2;
    rimPts.push(new THREE.Vector3(Math.cos(a) * 5.28, floorY + 3.95, Math.sin(a) * 5.28));
  }
  const rimMesh = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts, true, 'centripetal'), 72, 0.07, 6, true),
    regStruct(rec, stdMat({ roughness: 0.85 })));
  paint(rimMesh.geometry, 0x35455c);
  grp.add(rimMesh);
  gold.push(paint(cylAt(0.02, 0.16, 0.55, 8, 0, floorY + 5.6, 0), 0xffffff));
  const orb = new THREE.SphereGeometry(0.2, 12, 9);
  orb.translate(0, floorY + 5.32, 0);
  gold.push(paint(orb, 0xffffff));
  // 亭心灯笼 + 内顶暖光盘
  lantGeos.push(...lanternGeo(0.34, 0, floorY + 2.6, 0));
  const ceilGlow = new THREE.Mesh(new THREE.CircleGeometry(3.0, 24),
    regGlowBasic(rec, new THREE.MeshBasicMaterial({ color: 0x1c1006, side: THREE.DoubleSide }), 0xffb45e, 0x1c1006));
  ceilGlow.rotation.x = Math.PI / 2;
  ceilGlow.position.y = floorY + 3.05;
  grp.add(ceilGlow);
  // 拱桥：分段弧面桥身 + 栏杆 + 灯带，向东岸延伸
  const bridgeGlow = [];
  const segN = 15, bx0 = 5.6, bx1 = 46.5;
  for (let i = 0; i < segN; i++) {
    const t0 = i / segN, tm = (i + 0.5) / segN;
    const x = bx0 + tm * (bx1 - bx0);
    const y = 0.95 + Math.sin(tm * Math.PI) * 1.15;
    const slope = Math.atan(Math.PI * 1.15 * Math.cos(tm * Math.PI) / (bx1 - bx0));
    const deck = new THREE.BoxGeometry((bx1 - bx0) / segN + 0.06, 0.22, 3.2);
    deck.rotateZ(slope);
    deck.translate(x, y, 0);
    stone.push(paint(deck, 0x7d8288, stoneNoise));
    for (const sz of [-1, 1]) {
      const rail = new THREE.BoxGeometry((bx1 - bx0) / segN + 0.06, 0.09, 0.12);
      rail.rotateZ(slope);
      rail.translate(x, y + 0.82, sz * 1.48);
      stone.push(paint(rail, 0x84898f, stoneNoise));
      const strip = new THREE.BoxGeometry((bx1 - bx0) / segN + 0.06, 0.06, 0.06);
      strip.rotateZ(slope);
      strip.translate(x, y + 0.95, sz * 1.48);
      bridgeGlow.push(strip);
      if (i % 2 === 0) {
        stone.push(paint(boxAt(0.1, 0.8, 0.1, bx0 + t0 * (bx1 - bx0),
          0.95 + Math.sin(t0 * Math.PI) * 1.15 + 0.4, sz * 1.48), 0x84898f, stoneNoise));
      }
    }
  }
  stone.push(paint(boxAt(3.4, 0.5, 4.4, bx1 + 0.8, 0.7, 0), 0x767b82, stoneNoise));
  const bridgeGlowMesh = new THREE.Mesh(mergeGeos(bridgeGlow),
    regGlowBasic(rec, new THREE.MeshBasicMaterial({}), 0xffc37a, 0x1c2736));
  grp.add(bridgeGlowMesh);
  // 篷船（独立子组，随水轻晃）
  const boat = new THREE.Group();
  {
    const hull = [], canopy = [];
    hull.push(paint(boxAt(3.6, 0.42, 1.25, 0, 0.28, 0), 0x4a2e1c));
    for (const sx of [-1, 1]) {
      const wedge = boxAt(1.0, 0.4, 1.05, sx * 2.05, 0.34, 0);
      wedge.rotateY(sx * 0.45);
      hull.push(paint(wedge, 0x4a2e1c));
    }
    hull.push(paint(boxAt(4.1, 0.09, 0.12, 0, 0.55, 0.64), 0x5f3420));
    hull.push(paint(boxAt(4.1, 0.09, 0.12, 0, 0.55, -0.64), 0x5f3420));
    canopy.push(paint(boxAt(2.3, 0.09, 1.35, 0, 1.32, 0), 0x6e2a22));
    for (const sx of [-1, 1]) {
      const side = boxAt(0.09, 0.85, 1.35, sx * 1.05, 0.92, 0);
      side.rotateZ(-sx * 0.32);
      canopy.push(paint(side, 0x6e2a22));
      hull.push(paint(boxAt(0.09, 0.8, 0.09, sx * 1.15, 0.85, 0.55), 0x3a2312));
      hull.push(paint(boxAt(0.09, 0.8, 0.09, sx * 1.15, 0.85, -0.55), 0x3a2312));
    }
    const hullMesh = new THREE.Mesh(mergeGeos(hull), regStruct(rec, stdMat({ roughness: 0.85 })));
    const canopyMesh = new THREE.Mesh(mergeGeos(canopy), regStruct(rec, stdMat({ roughness: 0.8 })));
    boat.add(hullMesh, canopyMesh);
    const bowLant = new THREE.Mesh(mergeGeos(lanternGeo(0.15, 2.35, 1.0, 0)), lanternMat(rec, 2.0));
    boat.add(bowLant);
    boat.position.set(-10.5, 0.04, 11.5);
    boat.rotation.y = 0.65;
    grp.add(boat);
  }
  const stoneMesh = new THREE.Mesh(mergeGeos(stone), regStruct(rec, stdMat({ roughness: 0.95 })));
  const redMesh = new THREE.Mesh(mergeGeos(red), regStruct(rec, stdMat({ roughness: 0.75 })));
  const darkMesh = new THREE.Mesh(mergeGeos(dark), regStruct(rec, stdMat({ roughness: 0.85 })));
  const goldMesh = new THREE.Mesh(mergeGeos(gold), goldMat(rec));
  const lantMesh = new THREE.Mesh(mergeGeos(lantGeos), lanternMat(rec, 2.2));
  grp.add(stoneMesh, redMesh, darkMesh, goldMesh, lantMesh);
  regLight(rec, new THREE.PointLight(0xffa050, 0, 34, 2), 150).position.set(0, floorY + 2.4, 0);
  grp.add(...rec.lights);
  rec.pool = makePool(10.5);
  rec.pool.position.set(0, 0.16, 0);
  rec.update = (dt, t) => {
    boat.position.y = 0.04 + Math.sin(t * 0.8) * 0.07;
    boat.rotation.z = Math.sin(t * 0.6) * 0.025;
    boat.rotation.x = Math.sin(t * 0.5 + 1) * 0.015;
  };
  grp.position.set(spot.x, spot.y, spot.z);
  void rand;
  return rec;
}

/* ---------------- 4. 星环摩天轮（伦敦眼式悬臂重构） ---------------- */
function buildWheel(spot) {
  const grp = new THREE.Group();
  const rec = newRec('wheel', grp);
  const rand = mulberry32(20270207);
  const steel = [], stone = [], gold = [], dark = [], lantGeos = [];
  const hubY = 19, R = 15, discZ = 0.8;
  /* 登舱平台 + 向湖衔接小径 */
  stone.push(paint(cylAt(9.6, 10.2, 0.5, 34, 0, 0.25, -2), 0x767b82, stoneNoise));
  stone.push(paint(boxAt(11, 0.55, 10.5, 0, 0.28, 5.6), 0x84898f, stoneNoise));
  stone.push(paint(boxAt(3.4, 0.18, 4.6, 0, 0.09, 13.2), 0x82868c, stoneNoise));
  /* 悬臂 A 形支架：单侧后倾，双腿斜撑至轴承座 */
  const legL0 = new THREE.Vector3(-6.4, 0.2, -8.2), legR0 = new THREE.Vector3(6.4, 0.2, -8.2);
  const legL1 = new THREE.Vector3(-1.15, hubY - 0.5, -3.6), legR1 = new THREE.Vector3(1.15, hubY - 0.5, -3.6);
  steel.push(paint(limb(legL0, legL1, 0.46, 0.3), 0x46586f));
  steel.push(paint(limb(legR0, legR1, 0.46, 0.3), 0x46586f));
  const midL = legL0.clone().lerp(legL1, 0.52), midR = legR0.clone().lerp(legR1, 0.52);
  steel.push(paint(limb(midL, midR, 0.14, 0.14), 0x39445c));
  steel.push(paint(boxAt(14.6, 0.6, 1.1, 0, 0.3, -8.2), 0x39445c));
  stone.push(paint(boxAt(1.9, 0.5, 1.9, -6.4, 0.25, -8.2), 0x767b82, stoneNoise));
  stone.push(paint(boxAt(1.9, 0.5, 1.9, 6.4, 0.25, -8.2), 0x767b82, stoneNoise));
  stone.push(paint(boxAt(5.6, 1.5, 2.6, 0, 0.75, -10.6), 0x6d7278, stoneNoise));
  // 轴承座 + 伸向湖面的轮轴
  const housing = new THREE.CylinderGeometry(0.95, 0.95, 3.6, 16);
  housing.rotateZ(Math.PI / 2);
  housing.translate(0, hubY, -3.6);
  steel.push(paint(housing, 0x39445c));
  for (const sx of [-1, 1]) {
    const cap = new THREE.CylinderGeometry(0.99, 0.99, 0.18, 16);
    cap.rotateZ(Math.PI / 2);
    cap.translate(sx * 1.86, hubY, -3.6);
    gold.push(cap);
  }
  const axle = new THREE.CylinderGeometry(0.5, 0.5, 4.6, 14);
  axle.rotateX(Math.PI / 2);
  axle.translate(0, hubY, -1.3);
  gold.push(axle);
  /* 平台顶棚 + 排队栏杆 + 售票亭 */
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    dark.push(paint(cylAt(0.06, 0.07, 3.2, 6, sx * 3.9, 2.15, 6.5 + sz * 2.3), 0x2c2016));
  dark.push(paint(boxAt(8.6, 0.12, 5.6, 0, 3.8, 6.5), 0x2e3d55));
  gold.push(boxAt(8.6, 0.1, 0.14, 0, 3.72, 9.32));
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 5; k++)
      dark.push(paint(cylAt(0.035, 0.035, 0.95, 6, sx * 1.8, 1.03, 3.4 + k * 1.5), 0x2c2016));
    const rail = new THREE.CylinderGeometry(0.04, 0.04, 6.2, 6);
    rail.rotateX(Math.PI / 2);
    rail.translate(sx * 1.8, 1.52, 6.4);
    dark.push(paint(rail, 0x4a2b18));
  }
  dark.push(paint(boxAt(2.0, 2.3, 1.8, 4.6, 1.7, 8.8), 0x5f3420));
  gold.push(boxAt(2.4, 0.13, 2.2, 4.6, 2.92, 8.8));
  const boothGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.8),
    regGlowBasic(rec, new THREE.MeshBasicMaterial({ color: 0x1c1006 }), 0xffc37a, 0x1c1006));
  boothGlow.rotation.y = -Math.PI / 2;
  boothGlow.position.set(3.58, 1.95, 8.8);
  grp.add(boothGlow);
  for (const sx of [-1, 1]) {
    dark.push(paint(cylAt(0.05, 0.07, 2.6, 6, sx * 5.1, 1.85, 10.1), 0x2c2016));
    lantGeos.push(...lanternGeo(0.21, sx * 5.1, 3.35, 10.1));
  }
  grp.add(new THREE.Mesh(mergeGeos(steel), regStruct(rec, stdMat({ roughness: 0.5, metalness: 0.4 }))));
  grp.add(new THREE.Mesh(mergeGeos(stone), regStruct(rec, stdMat({ roughness: 0.95 }))));
  grp.add(new THREE.Mesh(mergeGeos(gold), goldMat(rec)));
  grp.add(new THREE.Mesh(mergeGeos(dark), regStruct(rec, stdMat({ roughness: 0.8 }))));
  grp.add(new THREE.Mesh(mergeGeos(lantGeos), lanternMat(rec, 2.0)));
  /* 转轮：双圈轮辋 + 环间连杆 + 64 根拉索辐条 */
  const rotor = new THREE.Group();
  rotor.position.set(0, hubY, discZ);
  grp.add(rotor);
  const rimSteel = [];
  rimSteel.push(paint(new THREE.TorusGeometry(R, 0.09, 8, 96), 0x53617a));
  rimSteel.push(paint(new THREE.TorusGeometry(R - 0.85, 0.08, 8, 88), 0x46586f));
  for (let k = 0; k < 36; k++) {
    const a = k / 36 * Math.PI * 2;
    rimSteel.push(paint(limb(
      new THREE.Vector3(Math.cos(a) * (R - 0.85), Math.sin(a) * (R - 0.85), 0),
      new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, 0), 0.035, 0.035), 0x46586f));
  }
  for (let k = 0; k < 64; k++) {
    const a = k / 64 * Math.PI * 2;
    const rt = (k % 2 === 0) ? R - 0.04 : R - 0.85;
    rimSteel.push(paint(limb(
      new THREE.Vector3(Math.cos(a - 0.1) * 1.15, Math.sin(a - 0.1) * 1.15, 0),
      new THREE.Vector3(Math.cos(a) * rt, Math.sin(a) * rt, 0), 0.021, 0.021), 0x8b98ad));
  }
  rotor.add(new THREE.Mesh(mergeGeos(rimSteel),
    regStruct(rec, stdMat({ roughness: 0.45, metalness: 0.5 }))));
  // 轮毂 + 轮盖 + 金环灯徽
  const hubGeos = [];
  const hubC = new THREE.CylinderGeometry(1.45, 1.45, 1.0, 20);
  hubC.rotateX(Math.PI / 2);
  hubGeos.push(paint(hubC, 0x53617a));
  const hubCap = new THREE.CylinderGeometry(1.0, 1.18, 0.4, 20);
  hubCap.rotateX(Math.PI / 2);
  hubCap.translate(0, 0, 0.62);
  hubGeos.push(paint(hubCap, 0x39445c));
  rotor.add(new THREE.Mesh(mergeGeos(hubGeos),
    regStruct(rec, stdMat({ roughness: 0.45, metalness: 0.5 }))));
  const hubRing = new THREE.TorusGeometry(0.86, 0.07, 8, 32);
  hubRing.translate(0, 0, 0.84);
  rotor.add(new THREE.Mesh(paint(hubRing, 0xffffff), goldMat(rec)));
  const emblem = new THREE.Mesh(new THREE.CircleGeometry(0.7, 28),
    regGlowBasic(rec, new THREE.MeshBasicMaterial({ color: 0x1c1006 }), 0xffb45e, 0x1c1006));
  emblem.position.z = 0.85;
  rotor.add(emblem);
  // 轮辋外缘整圈灯带（点亮成光环）
  const band = new THREE.Mesh(new THREE.TorusGeometry(R + 0.14, 0.085, 8, 96),
    regGlowBasic(rec, new THREE.MeshBasicMaterial({ color: 0x1c2736 }), 0xffc37a, 0x1c2736));
  rotor.add(band);
  /* 18 个椭球胶囊舱：轮辋外侧悬挂，逐舱独立暖光强度 */
  const cabinSteelGeos = [];
  {
    const bandG = new THREE.TorusGeometry(1.04, 0.055, 8, 28);
    bandG.rotateX(Math.PI / 2);
    bandG.scale(1.28, 1, 0.95);
    cabinSteelGeos.push(paint(bandG, 0x8b98ad));
    cabinSteelGeos.push(paint(boxAt(0.13, 0.8, 0.13, 0, 1.2, 0), 0x8b98ad));
    const knuckle = new THREE.SphereGeometry(0.15, 10, 8);
    knuckle.translate(0, 1.58, 0);
    cabinSteelGeos.push(paint(knuckle, 0x8b98ad));
    cabinSteelGeos.push(paint(boxAt(0.5, 0.16, 0.3, 0, -0.98, 0), 0x39445c));
  }
  const cabinSteelGeo = mergeGeos(cabinSteelGeos);
  const cabinSteelMat = regStruct(rec, stdMat({ roughness: 0.45, metalness: 0.5 }));
  const shellGeo = new THREE.SphereGeometry(0.98, 18, 12);
  shellGeo.scale(1.3, 0.92, 0.95);
  paint(shellGeo, 0xffffff, (px, py, pz, c) => {
    const t = THREE.MathUtils.clamp(py / 0.95, -1, 1);
    c.set(0x232f42).lerp(new THREE.Color(0x51627e), (t + 1) / 2 * 0.7);
  });
  const pivots = [];
  for (let k = 0; k < 18; k++) {
    const a = k / 18 * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.position.set(Math.cos(a) * (R + 0.3), Math.sin(a) * (R + 0.3), 0);
    const shellMat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.18, metalness: 0.25,
      emissive: 0xffa050, emissiveIntensity: 0.03
    });
    regGlowEmissive(rec, shellMat, 1.05 + rand() * 0.6);
    const shell = new THREE.Mesh(shellGeo, shellMat);
    shell.position.y = -1.58;
    const hw = new THREE.Mesh(cabinSteelGeo, cabinSteelMat);
    hw.position.y = -1.58;
    pivot.add(shell, hw);
    rotor.add(pivot);
    pivots.push(pivot);
  }
  regLight(rec, new THREE.PointLight(0xffa050, 0, 66, 2), 320).position.set(0, hubY, 4.2);
  const washL = regLight(rec, new THREE.SpotLight(0xff9a3c, 0, 60, 0.75, 1.0, 1.6), 1200);
  washL.position.set(-6.5, 0.7, 10.2);
  washL.target.position.set(0, 15, -1);
  const washR = regLight(rec, new THREE.SpotLight(0xff9a3c, 0, 60, 0.75, 1.0, 1.6), 1200);
  washR.position.set(6.5, 0.7, 10.2);
  washR.target.position.set(0, 15, -1);
  grp.add(washL.target, washR.target);
  grp.add(...rec.lights);
  rec.pool = makePool(12.5);
  rec.pool.position.set(0, 0.14, 2);
  rec.update = dt => {
    rotor.rotation.z -= dt * 0.08;
    for (const p of pivots) p.rotation.z = -rotor.rotation.z;
  };
  grp.position.set(spot.x, spot.y, spot.z);
  grp.rotation.y = Math.atan2(LAKE.x - spot.x, LAKE.z - spot.z); // 轮盘悬挑朝向湖面
  return rec;
}

/* ---------------- 5. 金龙过山车：环山轨道 + 龙头列车 + 站台 ---------------- */
function buildCoaster(spot) {
  const grp = new THREE.Group();
  const rec = newRec('coaster', grp);
  const up = new THREE.Vector3(0, 1, 0);
  // 轨道曲线：环绕矮丘、贴地形起伏
  const NP = 16, curvePts = [];
  for (let i = 0; i < NP; i++) {
    const a = i / NP * Math.PI * 2;
    const r = 57 + 9 * Math.sin(a * 2 + 1.0) + 4 * Math.sin(a * 3 + 2.1);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const gh = hillHeight(x + HILL.x, z + HILL.z);
    curvePts.push(new THREE.Vector3(x,
      gh + 4.4 + 2.8 * (0.5 + 0.5 * Math.sin(a * 3 + 0.7)), z));
  }
  const curve = new THREE.CatmullRomCurve3(curvePts, true, 'centripetal');
  const curveLen = curve.getLength();
  const S = 180, samples = [];
  for (let i = 0; i < S; i++) {
    const u = i / S;
    const p = curve.getPointAt(u);
    const tan = curve.getTangentAt(u).normalize();
    let bin = new THREE.Vector3().crossVectors(up, tan);
    if (bin.lengthSq() < 1e-6) bin.set(1, 0, 0); else bin.normalize();
    const nor = new THREE.Vector3().crossVectors(tan, bin).normalize();
    samples.push({ u, p, tan, bin, nor });
  }
  const offsetCurve = (fn) => new THREE.CatmullRomCurve3(samples.map(fn), true, 'centripetal');
  const railMat = regStruct(rec, new THREE.MeshStandardMaterial(
    { color: 0xc9a227, metalness: 0.85, roughness: 0.35 }));
  for (const s of [0.55, -0.55]) {
    const rail = new THREE.Mesh(
      new THREE.TubeGeometry(offsetCurve(sm => sm.p.clone().addScaledVector(sm.bin, s)), 220, 0.09, 6, true),
      railMat);
    grp.add(rail);
  }
  const stripMesh = new THREE.Mesh(
    new THREE.TubeGeometry(offsetCurve(sm => sm.p.clone().addScaledVector(sm.nor, 0.52)), 220, 0.06, 5, true),
    regGlowBasic(rec, new THREE.MeshBasicMaterial({ color: 0x14202f }), 0xffc37a, 0x14202f));
  grp.add(stripMesh);
  // 轨枕（实例化） + 支柱（合并）
  const tieMat = regStruct(rec, stdMat({ roughness: 0.8 }));
  const tieCount = Math.floor(S / 4);
  const ties = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.07, 0.34), tieMat, tieCount);
  {
    const m4 = new THREE.Matrix4();
    let ti = 0;
    for (let i = 0; i < S; i += 4) {
      const sm = samples[i];
      m4.makeBasis(sm.bin, sm.nor, sm.tan);
      m4.setPosition(sm.p.clone().addScaledVector(sm.nor, -0.14));
      ties.setMatrixAt(ti++, m4);
    }
    ties.count = ti;
  }
  grp.add(ties);
  const supportGeos = [];
  for (let i = 0; i < S; i += 10) {
    const sm = samples[i];
    const gh = hillHeight(sm.p.x + HILL.x, sm.p.z + HILL.z);
    const top = sm.p.y - 0.2;
    if (top - gh > 2.2)
      supportGeos.push(paint(cylAt(0.13, 0.18, top - gh, 7, sm.p.x, gh + (top - gh) / 2, sm.p.z), 0x39445c));
  }
  if (supportGeos.length) {
    const sup = new THREE.Mesh(mergeGeos(supportGeos),
      regStruct(rec, stdMat({ roughness: 0.6, metalness: 0.3 })));
    grp.add(sup);
  }
  // 站台（轨道南侧外缘）
  let stIdx = 0, best = Infinity;
  samples.forEach((sm, i) => {
    const d = sm.p.x * sm.p.x + (sm.p.z - 52) * (sm.p.z - 52);
    if (d < best) { best = d; stIdx = i; }
  });
  const st = samples[stIdx], u0 = st.u;
  const radial = new THREE.Vector3(st.p.x, 0, st.p.z).normalize();
  const side = st.bin.clone(); side.y = 0; side.normalize();
  if (side.dot(radial) < 0) side.negate();
  const platC = st.p.clone().addScaledVector(side, 3.1);
  const ghS = hillHeight(platC.x + HILL.x, platC.z + HILL.z);
  const platTop = st.p.y - 1.05;
  const yaw = Math.atan2(st.tan.x, st.tan.z);
  const stStone = [], stWood = [], stRoof = [], stGlow = [];
  const platH = platTop - ghS + 0.4;
  stStone.push(paint(boxAt(5.2, platH, 13.5, platC.x, ghS - 0.4 + platH / 2, platC.z, yaw), 0x767b82, stoneNoise));
  for (const c1 of [-1, 1]) for (const c2 of [-1, 1]) {
    const off = new THREE.Vector3(c1 * 2.1, 0, c2 * 5.9);
    off.applyAxisAngle(up, yaw);
    stWood.push(paint(cylAt(0.11, 0.13, 3.1, 8, platC.x + off.x, platTop + 1.55, platC.z + off.z), 0x5f3420));
  }
  const roofGeo = makeRoof(3.4, 7.4, platTop + 3.6, 0.85, 0.5, new THREE.Color(0x46586f));
  roofGeo.rotateY(yaw);
  roofGeo.translate(platC.x, 0, platC.z);
  stRoof.push(roofGeo);
  stGlow.push(boxAt(0.07, 0.07, 12.6,
    platC.x - side.x * 2.45, platTop + 0.06, platC.z - side.z * 2.45, yaw));
  stWood.push(paint(boxAt(0.14, 1.0, 3.0,
    platC.x + side.x * 2.2, platTop + 1.9, platC.z + side.z * 2.2, yaw), 0xa3271e));
  const stStoneMesh = new THREE.Mesh(mergeGeos(stStone), regStruct(rec, stdMat({ roughness: 0.95 })));
  const stWoodMesh = new THREE.Mesh(mergeGeos(stWood), regStruct(rec, stdMat({ roughness: 0.8 })));
  const stRoofMesh = new THREE.Mesh(mergeGeos(stRoof),
    regStruct(rec, stdMat({ roughness: 0.85, side: THREE.DoubleSide })));
  const stGlowMesh = new THREE.Mesh(mergeGeos(stGlow),
    regGlowBasic(rec, new THREE.MeshBasicMaterial({}), 0xffc37a, 0x1c2736));
  grp.add(stStoneMesh, stWoodMesh, stRoofMesh, stGlowMesh);
  regLight(rec, new THREE.PointLight(0xffa050, 0, 36, 2), 170)
    .position.set(platC.x, platTop + 2.6, platC.z);
  grp.add(...rec.lights);
  rec.pool = makePool(11);
  rec.pool.position.set(platC.x, ghS + 0.3, platC.z);
  // 龙头列车（头车 + 三节车厢）
  function makeCar(isHead) {
    const car = new THREE.Group();
    const body = [], trim = [], darkG = [];
    darkG.push(paint(boxAt(1.4, 0.3, 2.3, 0, 0.32, 0), 0x2c2c30));
    body.push(paint(boxAt(1.7, 0.72, 3.1, 0, 0.85, 0), isHead ? 0xa3271e : 0xc78f2c));
    body.push(paint(boxAt(1.5, 0.55, 0.28, 0, 1.45, -1.05), isHead ? 0xa3271e : 0xc78f2c));
    trim.push(paint(boxAt(1.78, 0.12, 3.18, 0, 1.24, 0), 0xffffff));
    if (isHead) {
      body.push(paint(boxAt(1.05, 0.5, 1.0, 0, 0.95, 1.95), 0xa3271e));
      body.push(paint(boxAt(0.8, 0.3, 0.5, 0, 0.72, 2.45), 0xc78f2c));
      for (const sx of [-1, 1]) {
        const horn = new THREE.ConeGeometry(0.09, 0.72, 7);
        horn.rotateX(-0.5);
        horn.translate(sx * 0.48, 1.72, 1.15);
        trim.push(paint(horn, 0xffffff));
        const eye = new THREE.SphereGeometry(0.11, 10, 8);
        eye.translate(sx * 0.44, 1.18, 2.28);
        trim.push(paint(eye, 0xffffff));
      }
      for (let k = 0; k < 3; k++) {
        const crest = new THREE.ConeGeometry(0.13, 0.5 - k * 0.08, 6);
        crest.translate(0, 1.62 - k * 0.05, 1.35 - k * 0.42);
        body.push(paint(crest, 0xc78f2c));
      }
    }
    const bodyMesh = new THREE.Mesh(mergeGeos(body), regStruct(rec, stdMat({ roughness: 0.5, metalness: 0.25 })));
    const trimMesh = new THREE.Mesh(mergeGeos(trim), goldMat(rec));
    const darkMesh = new THREE.Mesh(mergeGeos(darkG), regStruct(rec, stdMat({ roughness: 0.8 })));
    car.add(bodyMesh, trimMesh, darkMesh);
    return car;
  }
  const trainCars = [];
  for (let i = 0; i < 4; i++) { const c = makeCar(i === 0); grp.add(c); trainCars.push(c); }
  const carSpacing = 3.7 / curveLen;
  const _m4 = new THREE.Matrix4();
  function placeTrain(u) {
    for (let i = 0; i < trainCars.length; i++) {
      let uu = (u - i * carSpacing) % 1;
      if (uu < 0) uu += 1;
      const p = curve.getPointAt(uu);
      const tan = curve.getTangentAt(uu).normalize();
      let bin = new THREE.Vector3().crossVectors(up, tan);
      if (bin.lengthSq() < 1e-6) bin.set(1, 0, 0); else bin.normalize();
      const nor = new THREE.Vector3().crossVectors(tan, bin).normalize();
      _m4.makeBasis(bin, nor, tan);
      trainCars[i].quaternion.setFromRotationMatrix(_m4);
      trainCars[i].position.copy(p).addScaledVector(nor, 0.16);
    }
  }
  /* ---- 纸龙（龙灯）：盘踞轨道环抱的丘顶中央，与过山车共用点亮状态 ----
   * 两级石台嵌进丘顶坡面；龙身 44 节沿样条盘旋两圈半渐收，节间环箍、
   * 背鳍、逐节随机透光（纸灯质感）；龙头在南侧昂起朝园心戏珠。
   * 波动由主循环 animT 驱动（t 参数），降级冻结时 animT 不推进，与摩天轮同路。 */
  const dragon = new THREE.Group();
  dragon.name = 'paperDragon';
  grp.add(dragon);
  const drand = mulberry32(20270214);
  const PLAT = 15.8; // 石台顶面（丘心高 15，台面略高出坡面）
  const dStone = [], dRock = [];
  dStone.push(paint(cylAt(13.2, 14.2, 3.6, 40, 0, 13.2, 0), 0x767b82, stoneNoise));
  dStone.push(paint(cylAt(10.8, 11.8, 1.7, 36, 0, 14.95, 0), 0x84898f, stoneNoise));
  {
    const rim = new THREE.TorusGeometry(10.8, 0.1, 6, 48);
    rim.rotateX(Math.PI / 2);
    rim.translate(0, PLAT - 0.04, 0);
    dStone.push(paint(rim, 0x6d7278, stoneNoise));
  }
  function rockGeo(r, x, y, z, seed) {
    const g = new THREE.IcosahedronGeometry(r, 1);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const j = 1 + 0.16 * Math.sin(pos.getX(i) * 5.1 + seed) * Math.cos(pos.getZ(i) * 4.3 + seed * 2);
      pos.setXYZ(i, pos.getX(i) * j, pos.getY(i) * j * 0.82, pos.getZ(i) * j);
    }
    g.computeVertexNormals();
    g.translate(x, y, z);
    return paint(g, 0x707880, stoneNoise);
  }
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * Math.PI * 2 + 0.4;
    dRock.push(rockGeo(0.8 + drand() * 0.8, Math.cos(a) * 12.1, 14.75, Math.sin(a) * 12.1, k * 1.7));
  }
  dRock.push(rockGeo(2.0, 8.9, PLAT + 0.75, 0.4, 3.1));   // 尾下垫石
  dRock.push(rockGeo(1.1, -6.4, PLAT + 0.3, -6.2, 5.9));  // 台面点缀石
  dragon.add(new THREE.Mesh(mergeGeos(dStone), regStruct(rec, stdMat({ roughness: 0.95 }))));
  dragon.add(new THREE.Mesh(mergeGeos(dRock), regStruct(rec, stdMat({ roughness: 1, flatShading: true }))));
  // 龙身样条：尾起东侧，盘旋渐收，颈部在南侧（+Z，朝园心）昂起
  const coilY = [3.1, 2.1, 1.3, 1.22, 1.22, 1.3, 1.45, 1.65, 1.9, 2.2, 2.55, 2.95, 3.4];
  const spinePts = [];
  for (let k = 0; k <= 12; k++) {
    const f = k / 12, phi = f * Math.PI * 4.5, rr = 8.4 - 5.0 * f;
    spinePts.push(new THREE.Vector3(Math.cos(phi) * rr, PLAT + coilY[k], Math.sin(phi) * rr));
  }
  spinePts.push(new THREE.Vector3(0.3, PLAT + 4.5, 4.6));
  spinePts.push(new THREE.Vector3(0.5, PLAT + 5.9, 5.6));
  spinePts.push(new THREE.Vector3(0.3, PLAT + 7.3, 6.4));
  const spine = new THREE.CatmullRomCurve3(spinePts, false, 'centripetal');
  const spineLen = spine.getLength();
  const R_KEYS = [[0, 0.45], [0.08, 0.82], [0.2, 1.12], [0.4, 1.3], [0.6, 1.32], [0.8, 1.22], [0.92, 1.05], [1, 0.95]];
  function radiusAt(u) {
    for (let i = 1; i < R_KEYS.length; i++) {
      if (u <= R_KEYS[i][0]) {
        const u0 = R_KEYS[i - 1][0], r0 = R_KEYS[i - 1][1], r1 = R_KEYS[i][1];
        return r0 + (r1 - r0) * (u - u0) / (R_KEYS[i][0] - u0);
      }
    }
    return R_KEYS[R_KEYS.length - 1][1];
  }
  const dragonSegs = [];
  const SEG_N = 44, segLen = spineLen / SEG_N;
  const zAxis = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < SEG_N; i++) {
    const u = (i + 0.5) / SEG_N;
    const p = spine.getPointAt(u), tan = spine.getTangentAt(u).normalize();
    const r = radiusAt(u);
    const parts = [];
    const body = new THREE.SphereGeometry(1, 14, 10);
    body.scale(r, r * 0.94, segLen * 0.68);
    parts.push(paint(body, 0xe3ac48, (px, py, pz, c) =>
      c.multiplyScalar(0.9 + 0.18 * THREE.MathUtils.clamp(py / r * 0.5 + 0.5, 0, 1))));
    const band = new THREE.TorusGeometry(r * 1.01, 0.055, 6, 18);
    band.translate(0, 0, -segLen * 0.3);
    parts.push(paint(band, 0x9e2f16));
    if (u > 0.14 && u < 0.9) {
      const fin = new THREE.ConeGeometry(r * 0.48, r * 0.85, 4);
      fin.scale(0.24, 1, 1);
      fin.rotateX(-0.28);
      fin.translate(0, r * 0.86, -segLen * 0.04);
      parts.push(paint(fin, 0xc23b22));
    }
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.62, emissive: 0xff8f3a, emissiveIntensity: 0.03
    });
    regStruct(rec, mat);
    regGlowEmissive(rec, mat, 0.8 + drand() * 0.7);
    const seg = new THREE.Mesh(mergeGeos(parts), mat);
    seg.position.copy(p);
    seg.quaternion.setFromUnitVectors(zAxis, tan);
    dragon.add(seg);
    dragonSegs.push({ mesh: seg, baseY: p.y, phase: u * 9.0 });
  }
  /* 龙头：红纸颅 + 金吻 + 金角须 + 点红眼 + 张口下颌 */
  const headGrp = new THREE.Group();
  const headEnd = spine.getPointAt(1), headTan = spine.getTangentAt(1).normalize();
  headGrp.position.copy(headEnd).addScaledVector(headTan, 0.5).add(new THREE.Vector3(0, 0.25, 0.3));
  headGrp.rotation.x = 0.16; // 微俯向龙珠
  dragon.add(headGrp);
  const headPaper = [], headGold = [], headWhite = [];
  {
    const skull = new THREE.SphereGeometry(1.02, 16, 12);
    skull.scale(1.02, 0.88, 1.18);
    headPaper.push(paint(skull, 0xc23b22, (px, py, pz, c) => c.multiplyScalar(0.92 + 0.14 * (py * 0.5 + 0.5))));
    headPaper.push(paint(boxAt(1.12, 0.5, 0.95, 0, -0.2, 0.85), 0xe0aa4e));
    const nose = new THREE.SphereGeometry(0.3, 10, 8);
    nose.scale(1.15, 0.7, 0.9);
    nose.translate(0, 0.22, 1.32);
    headPaper.push(paint(nose, 0xd9481f));
    headPaper.push(paint(boxAt(0.9, 0.16, 0.8, 0, -0.5, 0.8), 0x6e1408));
    for (let k = 0; k < 4; k++) {
      const fin = new THREE.ConeGeometry(0.3 - k * 0.045, 0.62 - k * 0.07, 4);
      fin.scale(0.24, 1, 1);
      fin.rotateX(-0.35 - k * 0.12);
      fin.translate(0, 0.88, 0.35 - k * 0.42);
      headPaper.push(paint(fin, 0xa3271e));
    }
    for (const sx of [-1, 1]) {
      const ear = new THREE.ConeGeometry(0.34, 0.7, 4);
      ear.scale(0.24, 1, 1);
      ear.rotateZ(sx * 1.85);
      ear.translate(sx * 0.95, 0.15, -0.15);
      headPaper.push(paint(ear, 0xa3271e));
      headGold.push(paint(limb(new THREE.Vector3(sx * 0.4, 0.5, -0.25), new THREE.Vector3(sx * 0.6, 1.02, -1.0), 0.085, 0.02), 0xffffff));
      headGold.push(paint(limb(new THREE.Vector3(sx * 0.52, 0.78, -0.62), new THREE.Vector3(sx * 0.88, 0.92, -0.78), 0.045, 0.012), 0xffffff));
      headGold.push(paint(limb(new THREE.Vector3(sx * 0.52, -0.28, 1.2), new THREE.Vector3(sx * 1.18, -0.6, 1.72), 0.03, 0.012), 0xffffff));
      headGold.push(paint(boxAt(0.42, 0.13, 0.3, sx * 0.52, 0.52, 0.72), 0xffffff));
      const fang = new THREE.ConeGeometry(0.07, 0.34, 5);
      fang.rotateX(Math.PI);
      fang.translate(sx * 0.44, -0.55, 1.05);
      headWhite.push(paint(fang, 0xf2ead8));
    }
    const beard = new THREE.ConeGeometry(0.16, 0.55, 7);
    beard.rotateX(Math.PI);
    beard.translate(0, -0.78, 0.95);
    headGold.push(paint(beard, 0xffffff));
    for (let k = 0; k < 5; k++) {
      const tooth = new THREE.ConeGeometry(0.05, 0.2, 5);
      tooth.rotateX(Math.PI);
      tooth.translate(-0.4 + k * 0.2, -0.52, 1.22);
      headWhite.push(paint(tooth, 0xf2ead8));
    }
  }
  const headMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.6, emissive: 0xff8f3a, emissiveIntensity: 0.03
  });
  regStruct(rec, headMat);
  regGlowEmissive(rec, headMat, 1.2);
  headGrp.add(new THREE.Mesh(mergeGeos(headPaper), headMat));
  headGrp.add(new THREE.Mesh(mergeGeos(headGold), goldMat(rec)));
  headGrp.add(new THREE.Mesh(mergeGeos(headWhite), regStruct(rec, stdMat({ roughness: 0.5 }))));
  const jaw = new THREE.Mesh(paint(boxAt(0.92, 0.16, 0.95, 0, 0, 0.42), 0xd9481f), headMat);
  jaw.position.set(0, -0.52, 0.32);
  jaw.rotation.x = 0.45;
  headGrp.add(jaw);
  const eyeMat = regGlowBasic(rec, new THREE.MeshBasicMaterial({ color: 0x1a0505 }), 0xff2a18, 0x1a0505);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), eyeMat);
    eye.position.set(sx * 0.56, 0.3, 0.8);
    headGrp.add(eye);
  }
  const headBase = { y: headGrp.position.y, rx: 0.16 };
  /* 龙珠：龙头前方立杆托起的暖红珠 */
  const pearlPole = [];
  pearlPole.push(paint(limb(new THREE.Vector3(0.3, PLAT - 0.4, 10.3), new THREE.Vector3(0.3, PLAT + 5.5, 10.1), 0.075, 0.055), 0x2c2016));
  dragon.add(new THREE.Mesh(mergeGeos(pearlPole), regStruct(rec, stdMat({ roughness: 0.85 }))));
  const pearlCup = [];
  {
    const cup = new THREE.ConeGeometry(0.3, 0.35, 10);
    cup.translate(0.3, PLAT + 5.62, 10.1);
    pearlCup.push(cup);
  }
  dragon.add(new THREE.Mesh(mergeGeos(pearlCup), goldMat(rec)));
  const pearlMat = new THREE.MeshStandardMaterial({
    color: 0xff7a52, emissive: 0xff3818, emissiveIntensity: 0.03, roughness: 0.35
  });
  regStruct(rec, pearlMat);
  regGlowEmissive(rec, pearlMat, 2.6);
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), pearlMat);
  pearl.position.set(0.3, PLAT + 6.3, 10.1);
  dragon.add(pearl);
  // 龙身透光主灯 + 石台泛光圈（跟随过山车点亮状态）
  const dLight = regLight(rec, new THREE.PointLight(0xffa050, 0, 48, 2), 300);
  dLight.position.set(0, PLAT + 5, 1);
  dragon.add(dLight);
  const dPool = makePool(14.6);
  dPool.position.set(0, 15.07, 0);
  dPool.visible = true;
  regGlowBasic(rec, dPool.material, 0xff9a40, 0x000000);
  dragon.add(dPool);
  /* 纸龙整体放大 1.5×（用户真机反馈太小）：以基座中心为原点缩放 dragon 组，
   * 纵向落位按放大后台缘半径（13.2×1.5）处的地形高反算——下层台面在台缘处
   * 高出坡面 0.21m（与放大前同口径），台底随缩放深埋坡内，不悬空不穿模。
   * 波动在局部坐标仍为 ±0.15，经组缩放后世界幅度同步放大至 ±0.225（≈±0.22）；
   * 龙身主灯照射距离随尺度变远，按距离平方反比把点亮强度补回（300→675）。 */
  const DRAGON_S = 1.5;
  dragon.scale.setScalar(DRAGON_S);
  dragon.position.y = hillHeight(HILL.x + 13.2 * DRAGON_S, HILL.z) + 0.21 - 15.0 * DRAGON_S;
  dLight.userData.onIntensity *= DRAGON_S * DRAGON_S;
  const cState = { running: false, u: u0, lapsLeft: 0, speed: 0 };
  function runCoaster(laps) {
    if (cState.running) return false;
    cState.running = true;
    cState.lapsLeft = laps || 1;
    cState.u = u0;
    cState.speed = 5;
    return true;
  }
  rec.runCoaster = runCoaster;
  rec.update = (dt, t) => {
    // 纸龙波动：t 为主循环 animT，降级冻结时不推进（与摩天轮同一通路）
    const wt = t || 0;
    for (const s of dragonSegs)
      s.mesh.position.y = s.baseY + Math.sin(wt * 1.15 - s.phase) * 0.15;
    headGrp.position.y = headBase.y + Math.sin(wt * 1.15 - 9.6) * 0.15;
    headGrp.rotation.z = Math.sin(wt * 0.7) * 0.045;
    headGrp.rotation.x = headBase.rx + Math.sin(wt * 0.9 + 1) * 0.03;
    if (!cState.running || dt <= 0) return;
    const here = curve.getPointAt(cState.u);
    const ahead = curve.getPointAt((cState.u + 2.5 / curveLen) % 1);
    const slope = (ahead.y - here.y) / 2.5;
    const target = THREE.MathUtils.clamp(11 - slope * 26, 4.5, 21);
    cState.speed += (target - cState.speed) * Math.min(1, dt * 1.6);
    cState.u += cState.speed * dt / curveLen;
    if (cState.u >= u0 + 1) {
      cState.lapsLeft--;
      if (cState.lapsLeft <= 0) {
        cState.u = u0; cState.running = false; cState.speed = 0;
      } else cState.u -= 1;
    }
    placeTrain(cState.u);
  };
  placeTrain(u0);
  grp.position.set(HILL.x, 0, HILL.z);
  void spot;
  return rec;
}

/* ---------------- B2 通用：圆飞檐 / 肢干 / 就地摆放 ---------------- */
function makeRoundRoof(R, h, lift, tint) {
  const g = new THREE.CylinderGeometry(0.35, R, h, 36, 5, true);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r = Math.hypot(x, z), f = r / R, th = Math.atan2(z, x);
    pos.setY(i, y + lift * Math.pow(Math.max(0, (f - 0.7) / 0.3), 2)
      + 0.15 * Math.sin(th * 8) * Math.pow(f, 3));
  }
  g.computeVertexNormals();
  return paint(g, tint);
}
function limb(a, b, r1, r2) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(r2, r1, len, 7);
  g.translate(0, len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  const m = new THREE.Matrix4().makeRotationFromQuaternion(q);
  m.setPosition(a);
  g.applyMatrix4(m);
  return g;
}
function placeGeo(geo, x, z, ry) {
  if (ry) geo.rotateY(ry);
  geo.translate(x, 0, z);
  return geo;
}

/* ---------------- 6. 木马灯庭：旋转木马 ---------------- */
function buildCarousel(spot) {
  const grp = new THREE.Group();
  const rec = newRec('carousel', grp);
  const stone = [], dark = [];
  // 圆形基座（两级石台）
  stone.push(paint(cylAt(7.6, 8.15, 0.45, 36, 0, 0.22, 0), 0x767b82, stoneNoise));
  stone.push(paint(cylAt(6.9, 7.3, 0.35, 32, 0, 0.62, 0), 0x84898f, stoneNoise));
  // 围栏：立柱 + 双道环轨
  for (let k = 0; k < 20; k++) {
    const a = k / 20 * Math.PI * 2;
    dark.push(paint(cylAt(0.05, 0.06, 0.95, 6, Math.cos(a) * 7.15, 1.28, Math.sin(a) * 7.15), 0x3a2312));
  }
  for (const ry of [1.72, 1.08]) {
    const rail = new THREE.TorusGeometry(7.15, 0.045, 6, 72);
    rail.rotateX(Math.PI / 2);
    rail.translate(0, ry, 0);
    dark.push(paint(rail, 0x4a2b18));
  }
  grp.add(new THREE.Mesh(mergeGeos(stone), regStruct(rec, stdMat({ roughness: 0.95 }))));
  grp.add(new THREE.Mesh(mergeGeos(dark), regStruct(rec, stdMat({ roughness: 0.85 }))));
  /* 转盘总成：中央柱 / 飞檐顶 / 木马，整体缓转 */
  const rotor = new THREE.Group();
  rotor.position.y = 0.8;
  grp.add(rotor);
  // 中央鼓身（红/米竖条纹）+ 金环
  const drum = new THREE.CylinderGeometry(1.45, 1.62, 3.6, 24);
  drum.translate(0, 2.2, 0);
  paint(drum, 0xffffff, (px, py, pz, c) => {
    const band = Math.floor(((Math.atan2(pz, px) + Math.PI) / (Math.PI * 2)) * 12) % 2;
    if (band) c.set(0xa3271e); else c.set(0xe6d7b8);
    c.multiplyScalar(0.88 + 0.12 * Math.sin(py * 2.4));
  });
  rotor.add(new THREE.Mesh(drum, regStruct(rec, stdMat({ roughness: 0.6 }))));
  const rGold = [], rDark = [];
  rGold.push(cylAt(1.72, 1.9, 0.32, 20, 0, 0.5, 0));
  const crown = new THREE.CylinderGeometry(0.5, 1.78, 0.8, 20);
  crown.translate(0, 4.35, 0);
  rGold.push(crown);
  rGold.push(cylAt(0.15, 0.15, 1.15, 8, 0, 4.6, 0));
  // 外圈支柱（撑檐）
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * Math.PI * 2;
    rDark.push(paint(cylAt(0.05, 0.06, 5.2, 6, Math.cos(a) * 7.0, 2.6, Math.sin(a) * 7.0), 0x3a2312));
  }
  rotor.add(new THREE.Mesh(mergeGeos(rGold), goldMat(rec)));
  rotor.add(new THREE.Mesh(mergeGeos(rDark), regStruct(rec, stdMat({ roughness: 0.85 }))));
  // 伞形飞檐顶（八瓣波浪檐 + 翘角）+ 檐口金边 + 顶饰
  const roof = makeRoundRoof(7.5, 2.6, 0.55, new THREE.Color(0x8e2f26));
  roof.translate(0, 7.2, 0);
  rotor.add(new THREE.Mesh(roof, regStruct(rec, stdMat({ roughness: 0.8, side: THREE.DoubleSide }))));
  const rim = new THREE.TorusGeometry(7.48, 0.07, 6, 72);
  rim.rotateX(Math.PI / 2);
  rim.translate(0, 5.98, 0);
  rotor.add(new THREE.Mesh(paint(rim, 0xffffff), goldMat(rec)));
  const finial = [];
  finial.push(cylAt(0.05, 0.09, 0.6, 8, 0, 8.75, 0));
  const fBall = new THREE.SphereGeometry(0.17, 10, 8);
  fBall.translate(0, 9.12, 0);
  finial.push(fBall);
  rotor.add(new THREE.Mesh(mergeGeos(finial), goldMat(rec)));
  // 檐下天花暖光盘 + 檐口灯球圈
  const ceil = new THREE.Mesh(new THREE.CircleGeometry(7.3, 36),
    regGlowBasic(rec, new THREE.MeshBasicMaterial({ color: 0x14100c, side: THREE.DoubleSide }), 0xffb45e, 0x14100c));
  ceil.geometry.rotateX(Math.PI / 2);
  ceil.position.y = 5.02;
  rotor.add(ceil);
  const ballGeos = [];
  for (let k = 0; k < 16; k++) {
    const a = k / 16 * Math.PI * 2;
    const b = new THREE.SphereGeometry(0.14, 10, 8);
    b.translate(Math.cos(a) * 7.05, 5.6, Math.sin(a) * 7.05);
    ballGeos.push(b);
  }
  rotor.add(new THREE.Mesh(mergeGeos(ballGeos), lanternMat(rec, 2.2)));
  /* 木马：8 匹，配色各异，立于金杆，随盘旋转并起伏 */
  const horseMat = regStruct(rec, stdMat({ roughness: 0.55 }));
  const horseGold = goldMat(rec);
  function makeHorse(bodyCol, maneCol, blanketCol) {
    const parts = [], trim = [];
    const add = (geo, col, list) => { (list || parts).push(paint(geo, col)); };
    const body = new THREE.SphereGeometry(0.56, 12, 9);
    body.scale(0.82, 0.95, 1.5);
    body.translate(0, 1.62, 0);
    add(body, bodyCol);
    const neck = new THREE.BoxGeometry(0.34, 0.9, 0.42);
    neck.rotateX(0.5); neck.translate(0, 2.12, 0.6);
    add(neck, bodyCol);
    const head = new THREE.BoxGeometry(0.3, 0.36, 0.8);
    head.rotateX(0.38); head.translate(0, 2.5, 0.98);
    add(head, bodyCol);
    const muzzle = new THREE.BoxGeometry(0.23, 0.25, 0.3);
    muzzle.rotateX(0.38); muzzle.translate(0, 2.35, 1.3);
    add(muzzle, new THREE.Color(bodyCol).multiplyScalar(0.78));
    for (const sx of [-1, 1]) {
      const ear = new THREE.ConeGeometry(0.07, 0.24, 6);
      ear.rotateX(-0.25); ear.translate(sx * 0.11, 2.76, 0.78);
      add(ear, bodyCol);
    }
    const mane = new THREE.BoxGeometry(0.1, 1.0, 0.3);
    mane.rotateX(0.5); mane.translate(0, 2.2, 0.36);
    add(mane, maneCol);
    for (const sx of [-1, 1]) {
      const lf = new THREE.BoxGeometry(0.11, 0.85, 0.13);
      lf.rotateX(-0.75); lf.translate(sx * 0.22, 1.02, 0.6);
      add(lf, bodyCol);
      const lb = new THREE.BoxGeometry(0.11, 0.85, 0.13);
      lb.rotateX(0.75); lb.translate(sx * 0.22, 1.02, -0.6);
      add(lb, bodyCol);
    }
    const tail = new THREE.CylinderGeometry(0.035, 0.15, 0.85, 7);
    tail.rotateX(-0.7); tail.translate(0, 1.72, -0.92);
    add(tail, maneCol);
    add(boxAt(0.98, 0.55, 0.95, 0, 1.8, -0.05), blanketCol);
    add(boxAt(0.55, 0.15, 0.6, 0, 2.13, -0.05), 0x5f3420);
    const band = boxAt(1.0, 0.07, 0.97, 0, 1.56, -0.05);
    add(band, 0xffffff, trim);
    const pole = cylAt(0.045, 0.045, 4.8, 8, 0, 2.6, 0.1);
    add(pole, 0xffffff, trim);
    const g = new THREE.Group();
    g.add(new THREE.Mesh(mergeGeos(parts), horseMat));
    g.add(new THREE.Mesh(mergeGeos(trim), horseGold));
    return g;
  }
  const horseCols = [
    [0xe8e2d4, 0xd9a94f, 0xa3271e], [0x8a5a30, 0x2e2119, 0x2e7f86],
    [0x2e2a30, 0x9aa0a8, 0xc78f2c], [0x9aa0a8, 0xe8e2d4, 0x7a4a8c],
    [0xd9a95c, 0xf0e3c0, 0xa3271e], [0x6e4026, 0x1c1512, 0x3f7a3a],
    [0xe6c9b8, 0x6e4026, 0x2e5f8a], [0x555a60, 0x1c1c20, 0xc75b2e]
  ];
  const horses = [];
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * Math.PI * 2;
    const h = makeHorse(...horseCols[k]);
    h.position.set(Math.cos(a) * 4.9, 0.05, Math.sin(a) * 4.9);
    h.rotation.y = -a;
    rotor.add(h);
    horses.push({ g: h, phase: k * 0.9 });
  }
  regLight(rec, new THREE.PointLight(0xffa050, 0, 36, 2), 300).position.set(0, 4.8, 0);
  grp.add(...rec.lights);
  rec.pool = makePool(10.5);
  rec.update = (dt, t) => {
    rotor.rotation.y += dt * 0.35;
    for (const h of horses) {
      h.g.position.y = 0.05 + Math.sin(t * 2.1 + h.phase) * 0.3;
      h.g.rotation.x = Math.sin(t * 2.1 + h.phase + 0.7) * 0.05;
    }
  };
  grp.position.set(spot.x, spot.y, spot.z);
  return rec;
}

/* ---------------- 7. 祈年戏台：高台 + 扮戏楼 + 红绸幔 ---------------- */
function buildStage(spot) {
  const grp = new THREE.Group();
  const rec = newRec('stage', grp);
  const stone = [], red = [], dark = [], walls = [], roofs = [], gold = [], lantGeos = [];
  const tintA = new THREE.Color(0x46586f), tintB = new THREE.Color(0x3e5069);
  // 高石台基 + 台面 + 前台阶
  stone.push(paint(boxAt(13.5, 1.5, 10.5, 0, 0.75, 0), 0x767b82, stoneNoise));
  stone.push(paint(boxAt(14.2, 0.3, 11.2, 0, 1.65, 0), 0x84898f, stoneNoise));
  stone.push(paint(boxAt(4.4, 0.28, 0.95, 0, 1.32, 5.65), 0x82868c, stoneNoise));
  stone.push(paint(boxAt(4.4, 0.28, 0.95, 0, 0.88, 6.25), 0x82868c, stoneNoise));
  stone.push(paint(boxAt(4.4, 0.28, 0.95, 0, 0.44, 6.85), 0x82868c, stoneNoise));
  // 扮戏楼主体（下暖上冷梯度）+ 腰带
  const hall = new THREE.BoxGeometry(11, 3.8, 3.0);
  hall.translate(0, 3.7, -3.4);
  paint(hall, 0xffffff, (px, py, pz, c) => {
    const t = Math.min(1, Math.max(0, (py - 1.8) / 3.8));
    c.setRGB(0.96, 0.88, 0.76).lerp(new THREE.Color(0.52, 0.58, 0.70), t * 0.85);
  });
  walls.push(hall);
  walls.push(paint(boxAt(11.4, 0.35, 3.4, 0, 5.72, -3.4), 0x9aa0a4, stoneNoise));
  // 背景深红带 + 暖光面 + 金菱格屏
  walls.push(paint(boxAt(8.2, 3.7, 0.1, 0, 3.7, -1.93), 0x4a140f));
  const backGlow = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 3.4),
    regGlowBasic(rec, new THREE.MeshBasicMaterial({ color: 0x1c1006 }), 0xffc37a, 0x1c1006));
  backGlow.position.set(0, 3.7, -1.86);
  grp.add(backGlow);
  for (let k = -2; k <= 2; k++) {
    for (const s of [1, -1]) {
      const strip = new THREE.BoxGeometry(0.1, 4.2, 0.05);
      strip.rotateZ(s * 0.7);
      strip.translate(k * 1.3, 3.7, -1.78);
      gold.push(strip);
    }
  }
  // 双层檐（楼顶）+ 脊饰
  const roofLow = makeRoof(6.8, 2.7, 7.3, 1.5, 0.8, tintA); roofLow.translate(0, 0, -3.4);
  roofs.push(roofLow);
  walls.push(paint(boxAt(5.2, 1.9, 1.9, 0, 6.55, -3.4), 0x8b9096, stoneNoise));
  const roofUp = makeRoof(3.6, 1.7, 8.3, 0.75, 0.85, tintB); roofUp.translate(0, 0, -3.4);
  roofs.push(roofUp);
  gold.push(boxAt(2.2, 0.16, 0.3, 0, 8.38, -3.4));
  for (const sx of [-1, 1]) {
    const orb = new THREE.SphereGeometry(0.14, 8, 7);
    orb.translate(sx * 1.25, 8.42, -3.4);
    gold.push(orb);
  }
  // 两侧耳房 + 压檐带 + 小檐
  for (const sx of [-1, 1]) {
    walls.push(paint(boxAt(2.6, 2.8, 2.8, sx * 5.6, 3.2, -3.2), 0xb9a98f, stoneNoise));
    walls.push(paint(boxAt(2.9, 0.5, 3.1, sx * 5.6, 4.85, -3.2), 0x9aa0a4, stoneNoise));
    const er = makeRoof(2.0, 1.9, 5.9, 0.85, 0.5, tintB); er.translate(sx * 5.6, 0, -3.2);
    roofs.push(er);
  }
  // 前台四柱 + 横梁 + 侧梁 + 前场大檐
  for (const sx of [-1, 1]) {
    red.push(paint(cylAt(0.16, 0.19, 4.0, 10, sx * 5.9, 3.8, 3.1), 0x8e2320));
    red.push(paint(cylAt(0.16, 0.19, 4.0, 10, sx * 5.9, 3.8, -1.6), 0x8e2320));
    red.push(paint(boxAt(0.35, 0.4, 5.2, sx * 5.9, 5.75, 0.7), 0x7c1d18));
  }
  red.push(paint(boxAt(12.6, 0.5, 0.4, 0, 5.95, 3.1), 0x7c1d18));
  gold.push(boxAt(12.6, 0.12, 0.44, 0, 5.66, 3.1));
  const roofFront = makeRoof(7.4, 3.6, 7.2, 1.4, 0.75, tintA); roofFront.translate(0, 0, 1.0);
  roofs.push(roofFront);
  // 红绸幔：波浪下摆帐幔 + 两侧垂幔
  const curtainMat = regStruct(rec, stdMat({ roughness: 0.9, side: THREE.DoubleSide }));
  const valance = new THREE.PlaneGeometry(11.6, 1.15, 46, 4);
  {
    const pos = valance.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      const v = (y + 0.575) / 1.15;
      pos.setY(i, y - Math.pow(1 - v, 2) * (0.3 + 0.26 * Math.sin(x * 2.2 + 0.4)));
      pos.setZ(i, (1 - v) * 0.06 * Math.cos(x * 2.2));
    }
    valance.computeVertexNormals();
  }
  paint(valance, 0xa3271e, (px, py, pz, c) => c.multiplyScalar(0.82 + 0.18 * ((py + 0.9) / 1.5)));
  const valanceMesh = new THREE.Mesh(valance, curtainMat);
  valanceMesh.position.set(0, 5.2, 3.34);
  grp.add(valanceMesh);
  for (const sx of [-1, 1]) {
    const drape = new THREE.PlaneGeometry(1.15, 3.1, 6, 14);
    const pos = drape.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      pos.setZ(i, Math.sin((y + 1.55) / 3.1 * Math.PI) * 0.16);
    }
    drape.computeVertexNormals();
    paint(drape, 0x96211a);
    const dm = new THREE.Mesh(drape, curtainMat);
    dm.position.set(sx * 5.5, 3.55, 3.28);
    grp.add(dm);
  }
  // 梁下宫灯
  for (const lx of [-3.6, 0, 3.6]) lantGeos.push(...lanternGeo(0.3, lx, 5.25, 3.3));
  // 台口双鼓
  for (const sx of [-1, 1]) {
    const drumB = new THREE.CylinderGeometry(0.52, 0.52, 0.62, 16);
    drumB.rotateX(Math.PI / 2);
    drumB.translate(sx * 4.6, 2.62, 2.3);
    red.push(paint(drumB, 0xa3271e));
    for (const dz of [-0.33, 0.33]) {
      const ring = new THREE.TorusGeometry(0.52, 0.045, 6, 24);
      ring.translate(sx * 4.6, 2.62, 2.3 + dz);
      gold.push(ring);
    }
    dark.push(paint(boxAt(0.09, 0.85, 0.7, sx * 4.6 - 0.3, 2.05, 2.3), 0x3a2312));
    dark.push(paint(boxAt(0.09, 0.85, 0.7, sx * 4.6 + 0.3, 2.05, 2.3), 0x3a2312));
  }
  // 台前灯柱一对
  for (const sx of [-1, 1]) {
    stone.push(paint(boxAt(1.3, 0.6, 1.3, sx * 7.3, 0.3, 5.6), 0x767b82, stoneNoise));
    dark.push(paint(cylAt(0.08, 0.12, 4.4, 8, sx * 7.3, 2.8, 5.6), 0x2c2016));
    lantGeos.push(...lanternGeo(0.5, sx * 7.3, 5.35, 5.6));
    gold.push(cylAt(0.16, 0.16, 0.4, 8, sx * 7.3, 6.05, 5.6));
  }
  grp.add(new THREE.Mesh(mergeGeos(stone), regStruct(rec, stdMat({ roughness: 0.95 }))));
  grp.add(new THREE.Mesh(mergeGeos(walls), regStruct(rec, stdMat({ roughness: 0.88 }))));
  grp.add(new THREE.Mesh(mergeGeos(red), regStruct(rec, stdMat({ roughness: 0.72 }))));
  grp.add(new THREE.Mesh(mergeGeos(dark), regStruct(rec, stdMat({ roughness: 0.85 }))));
  grp.add(new THREE.Mesh(mergeGeos(roofs), regStruct(rec, stdMat({ roughness: 0.85, side: THREE.DoubleSide }))));
  grp.add(new THREE.Mesh(mergeGeos(gold), goldMat(rec)));
  grp.add(new THREE.Mesh(mergeGeos(lantGeos), lanternMat(rec, 2.3)));
  regLight(rec, new THREE.PointLight(0xffb060, 0, 46, 2), 330).position.set(0, 4.6, 1.2);
  regLight(rec, new THREE.PointLight(0xff9a3c, 0, 30, 2), 130).position.set(0, 2.6, 6.8);
  grp.add(...rec.lights);
  rec.pool = makePool(11.5);
  rec.pool.position.set(0, 0.16, 1.5);
  grp.position.set(spot.x, spot.y, spot.z);
  grp.rotation.y = Math.atan2(0 - spot.x, 0 - spot.z); // 台口朝向园心
  return rec;
}

/* ---------------- 8. 庙会食街：六摊环广场 + 中央灯笼架 ---------------- */
function buildFood(spot) {
  const grp = new THREE.Group();
  const rec = newRec('food', grp);
  const rand = mulberry32(20270205);
  const wood = [], cloth = [], goods = [], glowGeos = [], lantGeos = [], gold = [];
  const canopyCols = [0xb8452e, 0x2e7f86, 0xd9a441, 0x7a4a8c, 0x3f7a3a, 0xc75b8a];
  const signCols = [0x1f5f6e, 0xa3271e, 0x5d3a7a, 0xc78f2c, 0xa3271e, 0x2e7f86];
  function stall(i, a) {
    const px = Math.cos(a) * 6.0, pz = Math.sin(a) * 6.0;
    const ry = Math.atan2(-Math.cos(a), -Math.sin(a));
    const P = (geo, col) => { paint(geo, col); placeGeo(geo, px, pz, ry); return geo; };
    const col = canopyCols[i % 6];
    // 摊底 + 柜台
    wood.push(P(boxAt(3.0, 0.12, 2.2, 0, 0.06, 0), 0x4a3421));
    wood.push(P(boxAt(2.7, 0.85, 0.55, 0, 0.55, 0.72), 0x5f4126));
    wood.push(P(boxAt(2.85, 0.07, 0.72, 0, 1.0, 0.72), 0x6e4f30));
    wood.push(P(boxAt(2.7, 0.08, 0.4, 0, 1.72, -0.82), 0x5f4126));
    // 四柱（前矮后高，棚面微倾）
    for (const sx of [-1, 1]) {
      wood.push(P(cylAt(0.05, 0.06, 2.45, 6, sx * 1.3, 1.34, 0.98), 0x3a2312));
      wood.push(P(cylAt(0.05, 0.06, 2.85, 6, sx * 1.3, 1.54, -0.98), 0x3a2312));
    }
    // 彩棚 + 条纹裙边（分片交替色）
    const canopy = boxAt(3.15, 0.07, 2.55, 0, 2.66, 0);
    canopy.rotateX(-0.16);
    cloth.push(P(canopy, col));
    for (let sIdx = 0; sIdx < 7; sIdx++) {
      const slat = boxAt(0.44, 0.34, 0.04, -1.32 + sIdx * 0.44, 2.36, 1.24);
      cloth.push(P(slat, sIdx % 2 ? 0xe6d7b8 : col));
    }
    // 招牌牌面 + 菱形纹
    cloth.push(P(boxAt(0.6, 0.85, 0.06, 0.98, 1.98, 1.3), signCols[i % 6]));
    const dia = new THREE.BoxGeometry(0.3, 0.3, 0.05);
    dia.rotateZ(Math.PI / 4);
    dia.translate(0.98, 1.98, 1.34);
    gold.push(P(dia, 0xffffff));
    // 棚下暖光面
    const glow = new THREE.PlaneGeometry(2.5, 1.9);
    glow.rotateX(Math.PI / 2);
    glow.translate(0, 2.32, 0);
    glowGeos.push(placeGeo(glow, px, pz, ry));
    // 摊头小灯笼串
    for (const lx of [-0.8, 0, 0.8]) {
      const lg = lanternGeo(0.11, lx, 2.12, 1.18);
      for (const g of lg) { placeGeo(g, px, pz, ry); lantGeos.push(g); }
    }
    // 柜台货品（按摊位轮换：蒸笼 / 糖葫芦 / 陶罐）
    const kind = i % 3;
    if (kind === 0) {
      for (let s2 = 0; s2 < 3; s2++)
        goods.push(P(cylAt(0.23, 0.23, 0.11, 10, -0.7, 1.1 + s2 * 0.115, 0.72), 0xc9a86a));
      goods.push(P(cylAt(0.16, 0.19, 0.3, 9, 0.55, 1.19, 0.72), 0xd8d3c3));
    } else if (kind === 1) {
      goods.push(P(cylAt(0.2, 0.24, 0.42, 9, -0.65, 1.25, 0.72), 0x6e4f30));
      for (let s2 = 0; s2 < 2; s2++) {
        goods.push(P(cylAt(0.02, 0.02, 0.85, 5, -0.78 + s2 * 0.26, 1.75, 0.72), 0xd8c9a0));
        for (let b = 0; b < 4; b++) {
          const berry = new THREE.SphereGeometry(0.075, 8, 7);
          berry.translate(-0.78 + s2 * 0.26, 1.5 + b * 0.17, 0.72);
          goods.push(P(berry, 0xc0271c));
        }
      }
      goods.push(P(boxAt(0.5, 0.34, 0.34, 0.6, 1.21, 0.72), 0xb8452e));
    } else {
      for (const jx of [-0.6, -0.05, 0.55]) {
        goods.push(P(cylAt(0.17, 0.21, 0.42, 9, jx, 1.25, 0.72), 0x7a5230));
        goods.push(P(cylAt(0.19, 0.19, 0.06, 9, jx, 1.49, 0.72), 0x54381e));
      }
    }
    void rand;
  }
  for (let i = 0; i < 6; i++) stall(i, i / 6 * Math.PI * 2 + 0.26);
  /* 中央灯笼架：立柱 + 三层十字臂 + 灯笼阵 + 顶灯 */
  const dark = [];
  dark.push(paint(cylAt(0.09, 0.15, 5.9, 8, 0, 2.95, 0), 0x2c2016));
  dark.push(paint(cylAt(1.0, 1.25, 0.3, 12, 0, 0.15, 0), 0x3a2312));
  const tiers = [[3.3, 2.3], [4.4, 1.8], [5.4, 1.3]];
  for (const [ty, L] of tiers) {
    for (let k = 0; k < 4; k++) {
      const a = k / 4 * Math.PI * 2 + 0.4;
      dark.push(paint(strut(new THREE.Vector3(0, ty, 0),
        new THREE.Vector3(Math.cos(a) * L, ty - 0.04, Math.sin(a) * L), 0.05, 0.05), 0x2c2016));
      lantGeos.push(...lanternGeo(0.17, Math.cos(a) * L, ty - 0.5, Math.sin(a) * L));
      lantGeos.push(...lanternGeo(0.14, Math.cos(a) * L * 0.55, ty - 0.44, Math.sin(a) * L * 0.55));
    }
  }
  lantGeos.push(...lanternGeo(0.52, 0, 6.55, 0));
  gold.push(cylAt(0.05, 0.05, 0.5, 6, 0, 6.05, 0));
  /* 地面小桌凳（点缀） */
  const tablePts = [[3.1, 1.9], [-2.6, 2.8], [-0.4, -3.4]];
  for (const [tx, tz] of tablePts) {
    wood.push(paint(cylAt(0.58, 0.58, 0.06, 12, tx, 0.74, tz), 0x5f4126));
    wood.push(paint(cylAt(0.07, 0.09, 0.72, 7, tx, 0.37, tz), 0x3a2312));
    for (let s2 = 0; s2 < 3; s2++) {
      const sa = s2 / 3 * Math.PI * 2 + tx;
      wood.push(paint(cylAt(0.17, 0.17, 0.3, 8,
        tx + Math.cos(sa) * 0.95, 0.15, tz + Math.sin(sa) * 0.95), 0x4a3421));
    }
  }
  grp.add(new THREE.Mesh(mergeGeos(wood), regStruct(rec, stdMat({ roughness: 0.85 }))));
  grp.add(new THREE.Mesh(mergeGeos(cloth), regStruct(rec, stdMat({ roughness: 0.9 }))));
  grp.add(new THREE.Mesh(mergeGeos(goods), regStruct(rec, stdMat({ roughness: 0.6 }))));
  grp.add(new THREE.Mesh(mergeGeos(dark), regStruct(rec, stdMat({ roughness: 0.85 }))));
  grp.add(new THREE.Mesh(mergeGeos(gold), goldMat(rec)));
  const glowMesh = new THREE.Mesh(mergeGeos(glowGeos),
    regGlowBasic(rec, new THREE.MeshBasicMaterial({ color: 0x1c1006, side: THREE.DoubleSide }), 0xffc37a, 0x1c1006));
  grp.add(glowMesh);
  grp.add(new THREE.Mesh(mergeGeos(lantGeos), lanternMat(rec, 2.2)));
  regLight(rec, new THREE.PointLight(0xffa050, 0, 38, 2), 280).position.set(0, 4.4, 0);
  grp.add(...rec.lights);
  rec.pool = makePool(11.5);
  grp.position.set(spot.x, spot.y, spot.z);
  return rec;
}

/* ---------------- 9. 祈愿福树：大树 + 祈福牌阵 + 石栏长椅 ---------------- */
function buildTree(spot) {
  const grp = new THREE.Group();
  const rec = newRec('tree', grp);
  const rand = mulberry32(20270206);
  const bark = [], stone = [], wood = [], lantGeos = [];
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  // 主干（径向微噪的锥干）+ 根须
  const trunk = new THREE.CylinderGeometry(0.5, 1.18, 4.4, 10, 4);
  {
    const pos = trunk.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const s = 1 + 0.09 * Math.sin(y * 2.1 + Math.atan2(z, x) * 3);
      pos.setX(i, x * s); pos.setZ(i, z * s);
    }
    trunk.computeVertexNormals();
    trunk.translate(0, 2.2, 0);
  }
  bark.push(paint(trunk, 0x4a3421, (px, py, pz, c) =>
    c.multiplyScalar(0.82 + 0.2 * Math.abs(Math.sin(px * 9.1 + py * 5.3 + pz * 7.7)))));
  for (let k = 0; k < 5; k++) {
    const a = k / 5 * Math.PI * 2 + 0.5;
    bark.push(paint(limb(V3(0, 0.55, 0), V3(Math.cos(a) * 1.7, 0.02, Math.sin(a) * 1.7), 0.3, 0.1), 0x4a3421));
  }
  // 主枝 + 次枝
  const blobDefs = [
    [2.9, 7.4, 0.9, 3.0], [-2.7, 7.7, -0.7, 3.2], [0.8, 8.4, -2.4, 2.8],
    [-1.4, 7.6, 2.6, 2.7], [0.2, 8.9, 0.4, 3.4], [3.4, 6.7, -1.8, 2.2]
  ];
  const branchEnds = [V3(2.6, 6.5, 0.8), V3(-2.4, 6.9, -0.6), V3(0.7, 7.3, -2.2),
    V3(-1.2, 6.7, 2.3), V3(1.8, 7.7, 1.6)];
  for (const e of branchEnds)
    bark.push(paint(limb(V3(0, 3.9, 0), e, 0.34, 0.15), 0x453019));
  for (const b of blobDefs) {
    const c = V3(b[0], b[1], b[2]);
    bark.push(paint(limb(branchEnds[Math.floor(rand() * branchEnds.length)], c, 0.13, 0.05), 0x453019));
  }
  const barkMesh = new THREE.Mesh(mergeGeos(bark), regStruct(rec, stdMat({ roughness: 1 })));
  grp.add(barkMesh);
  // 树冠团（平顶明暗 + 逐顶点色噪）
  const folGeos = blobDefs.map(b => {
    const g = new THREE.IcosahedronGeometry(b[3], 1);
    g.translate(b[0], b[1], b[2]);
    return paint(g, 0xffffff, (px, py, pz, c) => {
      const base = new THREE.Color(0x1d3023).lerp(new THREE.Color(0x2a4429),
        0.5 + 0.5 * Math.sin(px * 1.7 + pz * 2.3));
      c.copy(base).multiplyScalar(0.85 + 0.3 * Math.abs(Math.sin(px * 6.3 + py * 4.1 + pz * 5.2)));
    });
  });
  const folMesh = new THREE.Mesh(mergeGeos(folGeos),
    regStruct(rec, stdMat({ roughness: 1, flatShading: true })));
  grp.add(folMesh);
  // 枝上小红灯笼
  for (const e of branchEnds)
    lantGeos.push(...lanternGeo(0.17, e.x * 0.92, e.y - 0.55, e.z * 0.92));
  for (const b of blobDefs)
    lantGeos.push(...lanternGeo(0.15, b[0] * 0.8, b[1] - b[3] * 0.75, b[2] * 0.8));
  grp.add(new THREE.Mesh(mergeGeos(lantGeos), lanternMat(rec, 2.1)));
  /* 祈福牌阵：实例化红牌 + 金钩，枝下轻摆 */
  const plaqueParts = [];
  {
    const p = new THREE.BoxGeometry(0.34, 0.46, 0.035);
    p.translate(0, -0.32, 0);
    plaqueParts.push(paint(p, 0xc0271c));
    const bar = new THREE.BoxGeometry(0.37, 0.055, 0.05);
    bar.translate(0, -0.07, 0);
    plaqueParts.push(paint(bar, 0x8e1f16));
    const hook = new THREE.BoxGeometry(0.05, 0.16, 0.05);
    hook.translate(0, 0.03, 0);
    plaqueParts.push(paint(hook, 0xd9a94f));
  }
  const plaqueGeo = mergeGeos(plaqueParts);
  const plaqueMat = stdMat({ roughness: 0.6 });
  plaqueMat.emissive = new THREE.Color(0xff4030);
  plaqueMat.emissiveIntensity = 0.03;
  regStruct(rec, plaqueMat);
  regGlowEmissive(rec, plaqueMat, 0.85);
  const PLAQUES = 132;
  const plaques = new THREE.InstancedMesh(plaqueGeo, plaqueMat, PLAQUES);
  plaques.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const plaqueData = [];
  for (let i = 0; i < PLAQUES; i++) {
    const b = blobDefs[Math.floor(rand() * blobDefs.length)];
    const a = rand() * Math.PI * 2, rr = Math.sqrt(rand()) * b[3] * 0.92;
    plaqueData.push({
      x: b[0] + Math.cos(a) * rr, z: b[2] + Math.sin(a) * rr,
      y: b[1] - b[3] * (0.5 + rand() * 0.55),
      ry: rand() * Math.PI, phase: rand() * 6.28
    });
  }
  const dummy = new THREE.Object3D();
  let lastPlaqueT = -1;
  function updatePlaques(t) {
    if (t === lastPlaqueT) return;
    lastPlaqueT = t;
    for (let i = 0; i < plaqueData.length; i++) {
      const d = plaqueData[i];
      dummy.position.set(d.x, d.y, d.z);
      dummy.rotation.set(Math.cos(t * 1.1 + d.phase) * 0.07, d.ry,
        Math.sin(t * 1.3 + d.phase) * 0.13);
      dummy.updateMatrix();
      plaques.setMatrixAt(i, dummy.matrix);
    }
    plaques.instanceMatrix.needsUpdate = true;
  }
  updatePlaques(0);
  grp.add(plaques);
  // 树下石栏围圈
  const ring = new THREE.TorusGeometry(5.2, 0.14, 6, 48);
  ring.rotateX(Math.PI / 2);
  ring.translate(0, 0.55, 0);
  stone.push(paint(ring, 0x767b82, stoneNoise));
  for (let k = 0; k < 10; k++) {
    const a = k / 10 * Math.PI * 2;
    stone.push(paint(boxAt(0.22, 0.55, 0.22, Math.cos(a) * 5.2, 0.27, Math.sin(a) * 5.2), 0x84898f, stoneNoise));
  }
  const disc = new THREE.CylinderGeometry(5.2, 5.5, 0.14, 36);
  disc.translate(0, 0.07, 0);
  stone.push(paint(disc, 0x6d7278, stoneNoise));
  grp.add(new THREE.Mesh(mergeGeos(stone), regStruct(rec, stdMat({ roughness: 0.95 }))));
  // 两条长椅（面向树干）
  function bench(bx, bz) {
    const ry = Math.atan2(-bx, -bz);
    const parts = [], woods = [];
    for (const sx of [-1, 1])
      parts.push(placeGeo(paint(boxAt(0.45, 0.42, 0.5, sx * 0.75, 0.21, 0), 0x767b82, stoneNoise), bx, bz, ry));
    for (const dz of [-0.15, 0, 0.15])
      woods.push(placeGeo(paint(boxAt(1.9, 0.055, 0.13, 0, 0.45, dz), 0x5f4126), bx, bz, ry));
    for (const sx of [-1, 1])
      woods.push(placeGeo(paint(boxAt(0.08, 0.8, 0.08, sx * 0.75, 0.8, -0.24), 0x4a3421), bx, bz, ry));
    for (const dy of [0.88, 1.12])
      woods.push(placeGeo(paint(boxAt(1.9, 0.13, 0.05, 0, dy, -0.27), 0x5f4126), bx, bz, ry));
    grp.add(new THREE.Mesh(mergeGeos(parts), regStruct(rec, stdMat({ roughness: 0.95 }))));
    grp.add(new THREE.Mesh(mergeGeos(woods), regStruct(rec, stdMat({ roughness: 0.85 }))));
  }
  bench(4.4, 4.6);
  bench(-5.6, 3.4);
  regLight(rec, new THREE.PointLight(0xff8040, 0, 34, 2), 240).position.set(0, 5.6, 0);
  grp.add(...rec.lights);
  rec.pool = makePool(10.5);
  rec.update = (dt, t) => { updatePlaques(t); };
  grp.position.set(spot.x, spot.y, spot.z);
  return rec;
}

/* ---------------- 总装：十景点 + 月湖实时反射 ---------------- */
export function buildAttractions(opts) {
  const group = new THREE.Group();
  const clickTargets = [];
  const records = {};
  const builders = {
    gate: buildGate, oldstreet: buildOldStreet, lake: buildLake,
    wheel: buildWheel, coaster: buildCoaster,
    carousel: buildCarousel, stage: buildStage, food: buildFood, tree: buildTree
  };
  for (const spot of SPOTS) {
    const b = builders[spot.id];
    if (!b) continue;
    const rec = b(spot);
    records[spot.id] = rec;
    group.add(rec.group);
  }
  for (const id of Object.keys(records))
    finishRec(records[id], records[id].group, clickTargets);

  /* 月湖实时倒影：Reflector 真平面反射 + 半透明条纹水面叠层。
   * 构造失败或低帧时自动回退为纯条纹水面（不报错、不黑湖）。 */
  const waterMesh = opts && opts.waterMesh;
  const waterMat = opts && opts.waterMat;
  let reflector = null, reflectionAvail = false, reflectionOn = false;
  try {
    reflector = new Reflector(new THREE.CircleGeometry(LAKE.r - 1.2, 56), {
      clipBias: 0.003, textureWidth: 512, textureHeight: 512, color: 0x4a5a68
    });
    reflector.rotation.x = -Math.PI / 2;
    reflector.position.set(LAKE.x, 0.05, LAKE.z);
    reflector.userData.spotId = 'lake';
    group.add(reflector);
    clickTargets.push(reflector);
    reflectionAvail = true;
  } catch (e) {
    reflector = null;
    reflectionAvail = false;
  }
  function setReflectionEnabled(on) {
    reflectionOn = !!(on && reflectionAvail);
    if (reflector) reflector.visible = reflectionOn;
    if (waterMat) waterMat.opacity = reflectionOn ? 0.55 : 0.97;
    if (waterMesh) waterMesh.position.y = 0.11;
  }
  setReflectionEnabled(true);

  function setLit(id, on) {
    const r = records[id];
    if (r) applyLit(r, !!on);
  }
  function isLit(id) {
    const r = records[id];
    return r ? r.lit : false;
  }
  function runCoaster(laps) {
    const r = records.coaster;
    return r && r.runCoaster ? r.runCoaster(laps) : false;
  }
  let animT = 0;
  function update(dt, t, perfStage) {
    const frozen = perfStage >= 1;      // 降级阶梯：先停动态件
    const d = frozen ? 0 : dt;
    animT += d;
    for (const id of Object.keys(records)) {
      const r = records[id];
      if (r.update) r.update(d, animT);
    }
    if (perfStage >= 2 && reflectionOn) setReflectionEnabled(false);
  }
  window.ParkAttractions = { setLit, isLit, runCoaster };
  return {
    group, clickTargets, records,
    ids: Object.keys(records),
    setLit, isLit, runCoaster, update, setReflectionEnabled,
    get reflectionAvail() { return reflectionAvail; }
  };
}
