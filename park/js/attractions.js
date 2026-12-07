/* 景点真模型 — Phase B1：迎春门 / 古镇灯街 / 月湖泛舟 / 星环摩天轮 / 金龙过山车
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

/* ---------------- 4. 星环摩天轮 ---------------- */
function buildWheel(spot) {
  const grp = new THREE.Group();
  const rec = newRec('wheel', grp);
  const steel = [], stone = [], gold = [], lantGeos = [];
  // 登舱平台
  stone.push(paint(cylAt(8.6, 9.2, 0.5, 30, 0, 0.25, 0), 0x767b82, stoneNoise));
  stone.push(paint(cylAt(6.4, 6.9, 0.32, 26, 0, 0.66, 0), 0x84898f, stoneNoise));
  stone.push(paint(boxAt(4.6, 0.24, 1.6, 0, 0.12, 6.4), 0x82868c, stoneNoise));
  // A 形支架（四根斜撑汇于轮毂）
  const hubY = 19;
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    steel.push(paint(strut(new THREE.Vector3(sx * 5.2, 0.4, sz * 2.0),
      new THREE.Vector3(0, hubY - 0.4, sz * 0.6), 0.34, 0.34), 0x39445c));
  steel.push(paint(boxAt(11.6, 0.5, 0.6, 0, 0.45, 2.0), 0x39445c));
  steel.push(paint(boxAt(11.6, 0.5, 0.6, 0, 0.45, -2.0), 0x39445c));
  const axle = cylAt(0.5, 0.5, 4.6, 12, 0, hubY, 0);
  axle.rotateX(Math.PI / 2);
  gold.push(paint(axle, 0xffffff));
  // 平台四角灯柱
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    steel.push(paint(cylAt(0.05, 0.07, 2.4, 6, sx * 7.4, 1.7, sz * 7.4), 0x2c2016));
    lantGeos.push(...lanternGeo(0.2, sx * 7.4, 3.1, sz * 7.4));
  }
  const steelMesh = new THREE.Mesh(mergeGeos(steel),
    regStruct(rec, stdMat({ roughness: 0.55, metalness: 0.35 })));
  const stoneMesh = new THREE.Mesh(mergeGeos(stone), regStruct(rec, stdMat({ roughness: 0.95 })));
  const goldMesh = new THREE.Mesh(mergeGeos(gold), goldMat(rec));
  const lantMesh = new THREE.Mesh(mergeGeos(lantGeos), lanternMat(rec, 2.0));
  grp.add(steelMesh, stoneMesh, goldMesh, lantMesh);
  // 转轮：双环 + 辐条 + 横撑 + 光环
  const rotor = new THREE.Group();
  rotor.position.set(0, hubY, 0);
  const R = 15;
  const ringMat = regStruct(rec, stdMat({ roughness: 0.5, metalness: 0.4 }));
  const ringGeos = [];
  for (const sz of [-1, 1]) {
    const ring = new THREE.TorusGeometry(R, 0.17, 10, 64);
    ring.translate(0, 0, sz * 1.05);
    ringGeos.push(paint(ring, 0x46586f));
  }
  for (let k = 0; k < 12; k++) {
    const a = k / 12 * Math.PI * 2;
    const spoke = new THREE.CylinderGeometry(0.07, 0.07, R, 6);
    spoke.translate(0, R / 2, 0);
    spoke.rotateZ(a - Math.PI / 2); // +Y 转到 (cos a, sin a)，与吊舱/横撑同位
    ringGeos.push(paint(spoke, 0x39445c));
    const brace = boxAt(0.13, 0.13, 2.1, Math.cos(a) * R, Math.sin(a) * R, 0);
    brace.rotateZ(a);
    ringGeos.push(paint(brace, 0x39445c));
  }
  const ringMesh = new THREE.Mesh(mergeGeos(ringGeos), ringMat);
  rotor.add(ringMesh);
  const rimGlow = new THREE.Mesh(new THREE.TorusGeometry(R, 0.1, 8, 72),
    regGlowBasic(rec, new THREE.MeshBasicMaterial({ color: 0x1c2736 }), 0xffc37a, 0x1c2736));
  rotor.add(rimGlow);
  for (const sz of [-1, 1]) {
    const hubGlow = new THREE.Mesh(new THREE.CircleGeometry(0.85, 20),
      regGlowBasic(rec, new THREE.MeshBasicMaterial({ color: 0x1c1006, side: THREE.DoubleSide }), 0xffb45e, 0x1c1006));
    hubGlow.position.z = sz * 2.32;
    if (sz < 0) hubGlow.rotation.y = Math.PI;
    rotor.add(hubGlow);
  }
  // 12 个灯笼吊舱
  const cabinMat = lanternMat(rec, 2.3);
  const cabinGeos = [];
  cabinGeos.push(boxAt(0.08, 1.15, 0.08, 0, -0.55, 0));
  cabinGeos.push(...lanternGeo(0.95, 0, -2.0, 0, 0.86));
  const cabinGeoMerged = mergeGeos(cabinGeos.map(g => paint(g, 0xffffff)));
  const pivots = [];
  for (let k = 0; k < 12; k++) {
    const a = k / 12 * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.position.set(Math.cos(a) * R, Math.sin(a) * R, 0);
    const cabin = new THREE.Mesh(cabinGeoMerged, cabinMat);
    cabin.castShadow = true;
    pivot.add(cabin);
    rotor.add(pivot);
    pivots.push(pivot);
  }
  grp.add(rotor);
  regLight(rec, new THREE.PointLight(0xffa050, 0, 62, 2), 300).position.set(0, hubY, 4.5);
  grp.add(...rec.lights);
  rec.pool = makePool(12.5);
  rec.update = dt => {
    rotor.rotation.z -= dt * 0.1;
    for (const p of pivots) p.rotation.z = -rotor.rotation.z;
  };
  grp.position.set(spot.x, spot.y, spot.z);
  grp.rotation.y = Math.atan2(0 - spot.x, 0 - spot.z); // 轮面朝向园心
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
  rec.update = dt => {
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

/* ---------------- 总装：五景点 + 月湖实时反射 ---------------- */
export function buildAttractions(opts) {
  const group = new THREE.Group();
  const clickTargets = [];
  const records = {};
  const builders = {
    gate: buildGate, oldstreet: buildOldStreet, lake: buildLake,
    wheel: buildWheel, coaster: buildCoaster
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
