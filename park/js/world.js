/* 园区环境 — 岛屿沙盘：地面（Canvas 纹理分区）/ 月湖 / 矮丘 / 中央广场 /
 * 路径灯杆 / 行道树 / 边界绿化 / 景点占位基座。
 * 构建函数与浏览器解耦（无 document 时纹理降级为纯色），可在 Node 离线统计。 */
import * as THREE from '../assets/three/three.module.js';
import { ISLAND_R, PLAZA_R, RING_R, LAKE, HILL, SPOTS, hillHeight } from './layout.js';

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

/* ---------- 地面纹理：草坪分区 / 湖岸 / 环路与放射小径 / 景点前坪 ---------- */
const TEX_S = 2048;
const px = v => (0.5 + v / (ISLAND_R * 2)) * TEX_S;   // 世界坐标 → 画布像素
const K = TEX_S / (ISLAND_R * 2);                      // 像素/米

function lakePath(ctx) {
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const a = i / 60 * Math.PI * 2;
    const rr = LAKE.r * (1 + 0.09 * Math.sin(a * 3 + 1.3) + 0.05 * Math.sin(a * 7 + 0.5));
    const x = px(LAKE.x + Math.cos(a) * rr), y = px(LAKE.z + Math.sin(a) * rr);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}
function segDist(x, z, x1, z1, x2, z2) {
  const dx = x2 - x1, dz = z2 - z1;
  const t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - (x1 + dx * t), z - (z1 + dz * t));
}

function makeGroundTexture() {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = cv.height = TEX_S;
  const ctx = cv.getContext('2d');
  const rand = mulberry32(4242);
  // 草坪底色与色斑
  ctx.fillStyle = '#152219';
  ctx.fillRect(0, 0, TEX_S, TEX_S);
  const patchCols = ['#182a20', '#121e16', '#1a2b1e', '#16261c'];
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = patchCols[Math.floor(rand() * patchCols.length)];
    ctx.globalAlpha = 0.35 + rand() * 0.3;
    ctx.beginPath();
    ctx.ellipse(rand() * TEX_S, rand() * TEX_S,
      (14 + rand() * 46) * K, (10 + rand() * 30) * K, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // 矮丘底晕（柔化丘体与地面接缝）
  const hg = ctx.createRadialGradient(px(HILL.x), px(HILL.z), 4 * K, px(HILL.x), px(HILL.z), HILL.r * 1.12 * K);
  hg.addColorStop(0, 'rgba(32,50,36,0.85)');
  hg.addColorStop(1, 'rgba(32,50,36,0)');
  ctx.fillStyle = hg;
  ctx.fillRect(px(HILL.x) - HILL.r * 1.15 * K, px(HILL.z) - HILL.r * 1.15 * K,
    HILL.r * 2.3 * K, HILL.r * 2.3 * K);
  // 月湖：先岸后水
  lakePath(ctx);
  ctx.strokeStyle = 'rgba(64,66,58,0.95)';
  ctx.lineWidth = 4.2 * K;
  ctx.stroke();
  lakePath(ctx);
  ctx.fillStyle = '#0a2748';
  ctx.fill();
  // 道路：放射小径 → 环形主路 → 入园大道
  const road = (pts, w, col) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = w * K;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach(([x, z], i) => { if (i === 0) ctx.moveTo(px(x), px(z)); else ctx.lineTo(px(x), px(z)); });
    ctx.stroke();
  };
  for (const s of SPOTS) {
    if (s.id === 'pagoda' || s.id === 'gate') continue;
    const d = Math.hypot(s.x, s.z), ux = s.x / d, uz = s.z / d;
    road([[ux * (PLAZA_R - 3), uz * (PLAZA_R - 3)], [s.x - ux * (s.r + 1), s.z - uz * (s.r + 1)]],
      5, '#454036');
  }
  ctx.strokeStyle = '#3e434c';
  ctx.lineWidth = 9 * K;
  ctx.beginPath();
  ctx.arc(px(0), px(0), RING_R * K, 0, Math.PI * 2);
  ctx.stroke();
  road([[0, PLAZA_R - 3], [0, 152]], 8.5, '#3e434c'); // 南向迎春大道
  // 景点前坪
  for (const s of SPOTS) {
    if (s.id === 'pagoda') continue;
    ctx.fillStyle = 'rgba(72,69,60,0.55)';
    ctx.beginPath();
    ctx.arc(px(s.x), px(s.z), (s.r + 2.6) * K, 0, Math.PI * 2);
    ctx.fill();
  }
  // 广场垫底（其上有独立广场网格盖住细节纹理）
  ctx.fillStyle = '#39404c';
  ctx.beginPath();
  ctx.arc(px(0), px(0), (PLAZA_R + 1) * K, 0, Math.PI * 2);
  ctx.fill();
  // 细噪
  for (let i = 0; i < 15000; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(rand() * TEX_S, rand() * TEX_S, 1.7, 1.7);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/* ---------- 广场同心环石板纹理（沿用样板做法） ---------- */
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

/* ---------- 湖水纹理（微光条纹，偏移滚动做简单动画） ---------- */
function makeWaterTexture() {
  if (typeof document === 'undefined') return null;
  const s = 512, cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#0d3054';
  ctx.fillRect(0, 0, s, s);
  const rand = mulberry32(99);
  for (let i = 0; i < 260; i++) {
    const y = rand() * s, x = rand() * s, len = 8 + rand() * 34;
    ctx.strokeStyle = `rgba(150,190,235,${0.05 + rand() * 0.13})`;
    ctx.lineWidth = 1 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (rand() - 0.5) * 3);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ---------- 景点占位基座（石台 + 石芯，后续阶段在此换真模型） ---------- */
function buildPedestal(spot) {
  const grp = new THREE.Group();
  const stone = [];
  const base = new THREE.CylinderGeometry(spot.r, spot.r + 0.5, 0.7, 30);
  base.translate(0, 0.35, 0);
  stone.push(paint(base, 0x767b82, stoneNoise));
  const disc = new THREE.CylinderGeometry(spot.r * 0.62, spot.r * 0.66, 0.34, 26);
  disc.translate(0, 0.87, 0);
  stone.push(paint(disc, 0x84898f, stoneNoise));
  const core = new THREE.BoxGeometry(1.15, 1.7, 1.15);
  core.translate(0, 1.85, 0);
  stone.push(paint(core, 0x5d646d, stoneNoise));
  const cap = new THREE.BoxGeometry(1.6, 0.24, 1.6);
  cap.translate(0, 2.82, 0);
  stone.push(paint(cap, 0x6d7278, stoneNoise));
  const mesh = new THREE.Mesh(mergeGeos(stone), stdMat({ roughness: 0.95 }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.spotId = spot.id;
  grp.add(mesh);
  grp.userData.spotId = spot.id;
  grp.position.set(spot.x, spot.y, spot.z);
  return grp;
}

/* ---------- 园区主体 ---------- */
export function buildWorld() {
  const grp = new THREE.Group();
  const rand = mulberry32(2027);

  /* 岛屿地面（圆盘 + 自定义 UV 与纹理绘制对齐） */
  const groundGeo = new THREE.CircleGeometry(ISLAND_R, 108);
  {
    const pos = groundGeo.attributes.position, uv = groundGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++)
      uv.setXY(i, 0.5 + pos.getX(i) / (ISLAND_R * 2), 0.5 + pos.getY(i) / (ISLAND_R * 2));
  }
  const groundMat = new THREE.MeshStandardMaterial({ roughness: 1, color: 0xffffff });
  const gtex = makeGroundTexture();
  if (gtex) groundMat.map = gtex; else groundMat.color = new THREE.Color(0x152219);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  grp.add(ground);

  /* 沙盘裙边 + 底座 + 环岛水面（远景） */
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(ISLAND_R, ISLAND_R * 0.94, 8, 108, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x232a26, roughness: 1 }));
  skirt.position.y = -4;
  grp.add(skirt);
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(ISLAND_R * 0.94, 72),
    new THREE.MeshStandardMaterial({ color: 0x141a17, roughness: 1 }));
  bottom.rotation.x = Math.PI / 2;
  bottom.position.y = -8;
  grp.add(bottom);
  const sea = new THREE.Mesh(new THREE.CircleGeometry(950, 48),
    new THREE.MeshStandardMaterial({ color: 0x081426, roughness: 0.55 }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -5.6;
  grp.add(sea);

  /* 中央广场 */
  const plazaMat = new THREE.MeshStandardMaterial({ roughness: 0.96, color: 0xffffff });
  const ptex = makePlazaTexture();
  if (ptex) plazaMat.map = ptex; else plazaMat.color = new THREE.Color(0x39404c);
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(PLAZA_R, 80), plazaMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.04;
  plaza.receiveShadow = true;
  grp.add(plaza);

  /* 月湖水面 */
  const wtex = makeWaterTexture();
  const waterMat = new THREE.MeshStandardMaterial({
    color: wtex ? 0xffffff : 0x0d3054, map: wtex || null,
    roughness: 0.16, metalness: 0.08, transparent: true, opacity: 0.97
  });
  const water = new THREE.Mesh(new THREE.CircleGeometry(LAKE.r - 1.2, 56), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(LAKE.x, 0.07, LAKE.z);
  water.receiveShadow = true;
  grp.add(water);

  /* 北侧矮丘 */
  const hillGeo = new THREE.SphereGeometry(HILL.r, 56, 28);
  hillGeo.scale(1, HILL.h / HILL.r, 1);
  const hill = new THREE.Mesh(hillGeo,
    new THREE.MeshStandardMaterial({ color: 0x1d3021, roughness: 1 }));
  hill.position.set(HILL.x, 0, HILL.z);
  hill.receiveShadow = true;
  grp.add(hill);

  /* 路径灯杆（暖光小灯，未点亮全园前先压暗） */
  const lampPts = [];
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2 + (i % 2 ? 0.13 : -0.13);
    const rr = RING_R + (i % 2 ? 6.4 : -6.4);
    lampPts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  for (const z of [62, 92, 122]) for (const sx of [-1, 1]) lampPts.push([sx * 7.2, z]);
  const poleGeo = new THREE.CylinderGeometry(0.055, 0.09, 4.6, 7);
  poleGeo.translate(0, 2.3, 0);
  const poles = new THREE.InstancedMesh(poleGeo,
    new THREE.MeshStandardMaterial({ color: 0x2c2016, roughness: 0.9 }), lampPts.length);
  const bulbGeo = new THREE.SphereGeometry(0.17, 10, 8);
  bulbGeo.translate(0, 4.72, 0);
  const bulbs = new THREE.InstancedMesh(bulbGeo,
    new THREE.MeshBasicMaterial({ color: 0xa0682c }), lampPts.length);
  {
    const m = new THREE.Matrix4();
    lampPts.forEach(([x, z], i) => {
      const y = hillHeight(x, z);
      m.makeTranslation(x, y, z);
      poles.setMatrixAt(i, m);
      bulbs.setMatrixAt(i, m);
    });
  }
  poles.castShadow = true;
  grp.add(poles, bulbs);

  /* 行道树 / 团状树（拒绝采样避开路、湖、丘、景点） */
  const spotsNoCenter = SPOTS.filter(s => s.id !== 'pagoda');
  const treePts = [];
  let guard = 0;
  while (treePts.length < 150 && guard++ < 6000) {
    const a = rand() * Math.PI * 2, rr = PLAZA_R + 9 + rand() * (ISLAND_R - PLAZA_R - 24);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 8) continue;
    if (Math.hypot(x - HILL.x, z - HILL.z) < HILL.r * 0.94) continue;
    if (Math.abs(rr - RING_R) < 8.5) continue;
    let ok = true;
    for (const s of spotsNoCenter) {
      if (Math.hypot(x - s.x, z - s.z) < s.r + 7) { ok = false; break; }
      if (segDist(x, z, 0, 0, s.x, s.z) < (s.id === 'gate' ? 8.5 : 6.5)) { ok = false; break; }
    }
    if (ok) treePts.push([x, z, 0.85 + rand() * 0.55]);
  }
  const trunkGeo = new THREE.CylinderGeometry(0.13, 0.2, 2.7, 7);
  trunkGeo.translate(0, 1.35, 0);
  const blob = (ox, oy, oz, r) => {
    const g = new THREE.IcosahedronGeometry(r, 1);
    g.translate(ox, oy, oz);
    return g;
  };
  const folGeo = mergeGeos([
    paint(blob(0, 3.6, 0, 2.3), 0xffffff), paint(blob(0.9, 2.9, 0.4, 1.6), 0xffffff),
    paint(blob(-0.8, 3.1, -0.5, 1.5), 0xffffff)
  ]);
  const trunks = new THREE.InstancedMesh(trunkGeo,
    new THREE.MeshStandardMaterial({ color: 0x2e2119, roughness: 1 }), treePts.length);
  const foliage = new THREE.InstancedMesh(folGeo,
    new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), treePts.length);
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const folCols = [new THREE.Color(0x1d3023), new THREE.Color(0x182b1f), new THREE.Color(0x223828)];
    treePts.forEach(([x, z, s], i) => {
      e.set(0, rand() * Math.PI * 2, 0);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s, s));
      trunks.setMatrixAt(i, m);
      foliage.setMatrixAt(i, m);
      foliage.setColorAt(i, folCols[Math.floor(rand() * 3)]);
    });
    if (foliage.instanceColor) foliage.instanceColor.needsUpdate = true;
  }
  trunks.castShadow = true;
  foliage.castShadow = true;
  foliage.receiveShadow = true;
  grp.add(trunks, foliage);

  /* 园区围栏：石质路缘环 + 边界绿化带（南门留口） */
  const curb = new THREE.Mesh(new THREE.TorusGeometry(ISLAND_R - 1.6, 0.55, 8, 140),
    new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: 1 }));
  curb.rotation.x = Math.PI / 2;
  curb.scale.set(1, 1, 0.55);
  curb.position.y = 0.05;
  grp.add(curb);
  const hedgeGeo = new THREE.IcosahedronGeometry(1.7, 1);
  hedgeGeo.scale(1, 0.62, 1);
  hedgeGeo.translate(0, 0.8, 0);
  const hedgePts = [];
  for (let a = 0; a < Math.PI * 2; a += 6.6 / (ISLAND_R - 5)) {
    const dz = Math.sin(a), dx = Math.cos(a);
    if (dz > 0.985 && Math.abs(dx) < 0.17) continue; // 迎春门入口缺口
    hedgePts.push([dx * (ISLAND_R - 5), dz * (ISLAND_R - 5)]);
  }
  const hedges = new THREE.InstancedMesh(hedgeGeo,
    new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), hedgePts.length);
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const cols = [new THREE.Color(0x16281c), new THREE.Color(0x1b2f20), new THREE.Color(0x132219)];
    hedgePts.forEach(([x, z], i) => {
      e.set(0, rand() * Math.PI * 2, 0);
      q.setFromEuler(e);
      const s = 0.85 + rand() * 0.5;
      m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s, s));
      hedges.setMatrixAt(i, m);
      hedges.setColorAt(i, cols[Math.floor(rand() * 3)]);
    });
    if (hedges.instanceColor) hedges.instanceColor.needsUpdate = true;
  }
  hedges.castShadow = true;
  grp.add(hedges);

  /* 星空（远景小点，静态） */
  {
    const n = 700, posArr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2, el = 0.12 + rand() * 1.3, R = 880;
      posArr[i * 3] = Math.cos(a) * Math.cos(el) * R;
      posArr[i * 3 + 1] = Math.sin(el) * R;
      posArr[i * 3 + 2] = Math.sin(a) * Math.cos(el) * R;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({
      color: 0xaec4e8, size: 1.6, sizeAttenuation: false,
      transparent: true, opacity: 0.75, fog: false
    }));
    grp.add(stars);
  }

  /* 景点占位基座 */
  const clickTargets = [];
  const pedestals = {};
  for (const s of SPOTS) {
    if (s.id === 'pagoda') continue;
    const ped = buildPedestal(s);
    pedestals[s.id] = ped;
    grp.add(ped);
    ped.traverse(o => { if (o.isMesh) clickTargets.push(o); });
  }

  return { group: grp, clickTargets, waterTex: wtex, waterMesh: water, waterMat,
    pedestals, treeMeshes: [foliage, trunks], lampBulbs: bulbs };
}
