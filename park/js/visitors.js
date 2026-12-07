/* 游客 — 全白面团小人（《人类一败涂地》式：圆头、无五官、胶囊身、短粗四肢，
 * 哑光纯白，全园统一形象，仅体型高矮胖瘦有差异）。
 * 实现：6 个部件各一个 InstancedMesh（头/身/左臂/右臂/左腿/右腿）+ 1 个接触
 * 阴影盘 InstancedMesh，共 7 个绘制调用；每帧按骨骼枢轴合成实例矩阵。
 * 三类游客：沿路径散步（步态摆动）、坐长椅（与 dressing 长椅清单逐个对齐）、
 * 景点前驻足（轻微晃动，含 2 名举臂拍照者）。
 * 动画走内部 animT：FPS 降级 stage≥1 时冻结（与景点动态件同一通路）。
 * 构建与浏览器解耦，可 Node 离线统计。 */
import * as THREE from '../assets/three/three.module.js';
import { PLAZA_R, RING_R, LAKE, SPOTS, hillHeight } from './layout.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/* 月湖岸线半径（与 world.js / dressing.js 同一公式，湖畔小径贴岸） */
function lakeR(a) {
  return LAKE.r * (1 + 0.09 * Math.sin(a * 3 + 1.3) + 0.05 * Math.sin(a * 7 + 0.5));
}
function groundYAt(x, z) {
  let y = hillHeight(x, z);
  if (Math.hypot(x, z) < PLAZA_R + 0.5) y = Math.max(y, 0.04); // 广场石板面
  return y;
}

/* ---------------- 路径（折线 + 弧长参数化，往返步行） ---------------- */
function makePath(pts) {
  const P = pts.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const cum = [0];
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + P[i].distanceTo(P[i - 1]));
  return { P, cum, total: cum[cum.length - 1] };
}
const _sv = new THREE.Vector3(), _sd = new THREE.Vector3();
function samplePath(path, d, out, outDir) {
  const { P, cum, total } = path;
  d = Math.max(0, Math.min(total, d));
  let i = 1;
  while (i < cum.length - 1 && cum[i] < d) i++;
  const segLen = (cum[i] - cum[i - 1]) || 1;
  out.lerpVectors(P[i - 1], P[i], (d - cum[i - 1]) / segLen);
  outDir.subVectors(P[i], P[i - 1]).normalize();
  return out;
}
function arcPts(r, a0, a1, stepDeg) {
  const pts = [];
  for (let a = a0; a <= a1 + 0.01; a += stepDeg) {
    const t = a * Math.PI / 180;
    pts.push([Math.cos(t) * r, Math.sin(t) * r]);
  }
  return pts;
}
function radialPts(spotId, from, to, off) {
  const s = SPOTS.find(v => v.id === spotId);
  const d = Math.hypot(s.x, s.z), ux = s.x / d, uz = s.z / d;
  return [
    [ux * from - uz * off, uz * from + ux * off],
    [ux * ((from + to) / 2) - uz * off, uz * ((from + to) / 2) + ux * off],
    [ux * to - uz * off, uz * to + ux * off]
  ];
}

/* ---------------- 部件几何（原点在各自枢轴，人物本地系：原点在脚下地面） ---------------- */
function buildPartGeos() {
  const head = new THREE.SphereGeometry(0.20, 18, 14);
  head.scale(1, 1.08, 0.97);
  head.translate(0, 0.15, 0);              // 枢轴=颈部（y 1.36），头顶 ≈1.73
  const torso = new THREE.CapsuleGeometry(0.205, 0.40, 6, 14);
  torso.scale(1, 1, 0.90);                // 枢轴=躯干中心（y 1.04）
  const arm = new THREE.CapsuleGeometry(0.072, 0.36, 4, 10);
  arm.translate(0, -0.235, 0);            // 枢轴=肩（y 1.31），手垂至 ≈0.82
  const leg = new THREE.CapsuleGeometry(0.092, 0.60, 4, 10);
  leg.translate(0, -0.39, 0);             // 枢轴=髋（y 0.80），脚落至 ≈0.02
  return { head, torso, arm, leg };
}
const PIVOT = {
  head: [0, 1.36, 0], torso: [0, 1.04, 0],
  armL: [-0.27, 1.31, 0], armR: [0.27, 1.31, 0],
  legL: [-0.11, 0.80, 0], legR: [0.11, 0.80, 0]
};
const HIP_Y = 0.80;        // 髋枢轴高度（坐姿对齐用）
const SEAT_TOP = 0.49;     // dressing 长椅座面顶高（椅面条中心 0.465 + 半厚 0.025）
const LEG_LEN = 0.782;     // 腿几何全长（坐姿脚落点验算用）

export function buildVisitors(benches) {
  const grp = new THREE.Group();
  grp.name = 'visitors';
  const rand = mulberry32(20270307);
  const visitors = [];

  /* ---------- 散步者：7 名，路线避开湖面/丘面/景点占地 ---------- */
  const shorePts = [];
  for (let a = -0.75; a <= 0.751; a += 0.075) {
    const rr = lakeR(a) + 2.4;
    shorePts.push([LAKE.x + Math.cos(a) * rr, LAKE.z + Math.sin(a) * rr]);
  }
  const walkDefs = [
    { path: makePath(arcPts(RING_R - 2.5, -35, 150, 5)), speed: 1.15, travel: 0 },
    { path: makePath(arcPts(RING_R + 2.5, -35, 150, 5)), speed: 1.0, travel: -1 }, // travel<0 → 从对端起步
    { path: makePath([[-2.2, 144], [-2.2, 44]]), speed: 1.25, travel: 0.3 },
    { path: makePath([[2.2, 46], [2.2, 144]]), speed: 1.1, travel: 0.65 },
    { path: makePath(radialPts('oldstreet', 40, 114, 2.0)), speed: 1.05, travel: 0.15 },
    { path: makePath(radialPts('food', 40, 136, -2.0)), speed: 0.95, travel: 0.55 },
    { path: makePath(shorePts), speed: 0.9, travel: 0.4 }
  ];
  for (const wd of walkDefs) {
    visitors.push({
      kind: 'walk', path: wd.path, speed: wd.speed,
      travel: 0, heading: 0, phase: rand() * 6.28
    });
  }
  // travel 语义为往返行程距离（0..2*total），按比例初始化并预置朝向
  walkDefs.forEach((wd, i) => {
    const v = visitors[i];
    const frac = wd.travel < 0 ? 1 + wd.travel : wd.travel;
    v.travel = frac * wd.path.total + (wd.travel < 0 ? wd.path.total : 0);
    samplePath(v.path, Math.min(v.travel, v.path.total), _sv, _sd);
    v.heading = Math.atan2(_sd.x, _sd.z) + (v.travel > v.path.total ? Math.PI : 0);
  });

  /* ---------- 坐者：与 dressing 坐者长椅逐个对齐（5 名） ---------- */
  const sitters = (benches || []).filter(b => b.sitter);
  const sitOffsets = [0.30, -0.34, 0.0, 0.36, -0.22];
  sitters.forEach((b, i) => {
    const fx = Math.sin(b.ry), fz = Math.cos(b.ry);       // 椅面朝向
    const px = Math.cos(b.ry), pz = -Math.sin(b.ry);      // 椅面横向
    const off = sitOffsets[i % sitOffsets.length];
    visitors.push({
      kind: 'sit',
      x: b.x + px * off + fx * 0.04, z: b.z + pz * off + fz * 0.04,
      groundY: b.y, heading: b.ry, phase: rand() * 6.28, bench: b
    });
  });

  /* ---------- 驻足者：6 名（2 名举臂拍照） ---------- */
  const standDefs = [
    { x: 7, z: 26, tx: 0, tz: 0, photo: true },              // 塔前广场 · 拍照
    { x: -90, z: -80, tx: -102, tz: -98, photo: true },      // 摩天轮下 · 拍照
    { x: -76, z: 14, tx: -133, tz: -5, photo: false },       // 湖边看水
    { x: -94.5, z: 98.5, tx: -102, tz: 108, photo: false },  // 福树下
    { x: 128, z: 57, tx: 138, tz: 62, photo: false },        // 戏台前
    { x: 90, z: 110, tx: 98, tz: 118, photo: false }         // 食街前
  ];
  for (const sd of standDefs) {
    visitors.push({
      kind: sd.photo ? 'photo' : 'stand',
      x: sd.x, z: sd.z, groundY: groundYAt(sd.x, sd.z),
      heading: Math.atan2(sd.tx - sd.x, sd.tz - sd.z), phase: rand() * 6.28
    });
  }

  /* ---------- 体型差异（仅高矮胖瘦） ---------- */
  for (const v of visitors) {
    v.s = 0.93 + rand() * 0.14;        // 身高系数 0.93–1.07
    v.g = 0.92 + rand() * 0.18;        // 胖瘦系数 0.92–1.10
  }

  /* ---------- 实例网格：6 部件 + 1 阴影盘 = 7 个绘制调用 ---------- */
  const N = visitors.length;
  const mat = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.95 });
  const geos = buildPartGeos();
  function partMesh(geo, shadow) {
    const m = new THREE.InstancedMesh(geo, mat, N);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    m.castShadow = !!shadow;
    grp.add(m);
    return m;
  }
  const headM = partMesh(geos.head, true);
  const torsoM = partMesh(geos.torso, true);
  const armLM = partMesh(geos.arm, false);
  const armRM = partMesh(geos.arm, false);
  const legLM = partMesh(geos.leg, false);
  const legRM = partMesh(geos.leg, false);
  const shadowGeo = new THREE.CircleGeometry(0.42, 18);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowM = new THREE.InstancedMesh(shadowGeo,
    new THREE.MeshBasicMaterial({
      color: 0x000000, transparent: true, opacity: 0.30, depthWrite: false
    }), N);
  shadowM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  shadowM.frustumCulled = false;
  shadowM.renderOrder = 1;
  grp.add(shadowM);

  /* ---------- 每帧骨骼合成 ---------- */
  const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion();
  const _p = new THREE.Vector3(), _sc = new THREE.Vector3();
  const _root = new THREE.Matrix4(), _local = new THREE.Matrix4();
  const _pos = new THREE.Vector3(), _dir = new THREE.Vector3();
  function setPart(mesh, i, pivot, rx, ry, rz) {
    _e.set(rx, ry, rz); _q.setFromEuler(_e);
    _p.set(pivot[0], pivot[1], pivot[2]); _sc.set(1, 1, 1);
    _local.compose(_p, _q, _sc);
    _local.premultiply(_root);
    mesh.setMatrixAt(i, _local);
  }
  function setShadow(i, x, y, z, rScale) {
    _p.set(x, y, z); _q.identity(); _sc.set(rScale, 1, rScale);
    _local.compose(_p, _q, _sc);
    shadowM.setMatrixAt(i, _local);
  }
  function angLerp(a, b, t) {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  }

  let animT = 0;
  function update(dt, perfStage) {
    const effDt = perfStage >= 1 ? 0 : dt;   // 降级：冻结步态与位移
    animT += effDt;
    for (let i = 0; i < N; i++) {
      const v = visitors[i];
      let x, y, z, heading, pitch = 0, roll = 0, bob = 0;
      let legL = 0, legR = 0, armL = 0, armR = 0, armLz = 0.07, armRz = -0.07, headRx = 0;
      if (v.kind === 'walk') {
        v.travel += v.speed * effDt;
        const total = v.path.total, cycle = total * 2;
        let tri = v.travel % cycle;
        if (tri < 0) tri += cycle;
        const back = tri > total;
        const d = back ? cycle - tri : tri;
        samplePath(v.path, d, _pos, _dir);
        if (back) _dir.multiplyScalar(-1);
        // 靠近端点自动减速，转身更自然
        const endDist = Math.min(d, total - d);
        const ease = THREE.MathUtils.clamp(endDist / 2.2, 0.35, 1);
        const targetHeading = Math.atan2(_dir.x, _dir.z);
        v.heading = angLerp(v.heading, targetHeading,
          Math.min(1, effDt * 4.5 + (effDt === 0 ? 0 : 0.02)));
        x = _pos.x; z = _pos.z;
        y = groundYAt(x, z);
        heading = v.heading;
        const ph = v.travel * 3.6 + v.phase;
        const amp = ease;
        legL = Math.sin(ph) * 0.55 * amp;
        legR = Math.sin(ph + Math.PI) * 0.55 * amp;
        armL = Math.sin(ph + Math.PI) * 0.38 * amp;
        armR = Math.sin(ph) * 0.38 * amp;
        bob = Math.abs(Math.sin(ph)) * 0.045 * amp;
        roll = Math.sin(ph) * 0.045 * amp;
        pitch = 0.03;
        headRx = 0.02;
        setShadow(i, x, y + 0.03, z, v.s * v.g * 1.05);
      } else if (v.kind === 'sit') {
        x = v.x; z = v.z; heading = v.heading;
        y = v.groundY + SEAT_TOP - HIP_Y * v.s;   // 髋枢轴恰落在座面顶
        roll = Math.sin(animT * 0.8 + v.phase) * 0.015;
        pitch = 0.05;
        legL = -0.96; legR = -0.93;
        armL = -0.38; armR = -0.35; armLz = 0.12; armRz = -0.12;
        headRx = 0.05 + Math.sin(animT * 0.55 + v.phase) * 0.03;
        setShadow(i, v.bench.x, v.groundY + 0.03, v.bench.z, 1.35);
      } else { // stand / photo
        x = v.x; z = v.z; heading = v.heading;
        y = v.groundY;
        bob = Math.sin(animT * 1.6 + v.phase) * 0.008;
        roll = Math.sin(animT * 0.8 + v.phase) * 0.02;
        if (v.kind === 'photo') {
          armL = -2.25; armR = -2.55; armLz = 0.15; armRz = -0.15;
          headRx = -0.14;
        } else {
          armL = Math.sin(animT * 1.1 + v.phase) * 0.05;
          armR = Math.sin(animT * 1.1 + v.phase + 1.3) * 0.05;
          headRx = Math.sin(animT * 0.6 + v.phase) * 0.04;
        }
        setShadow(i, x, y + 0.03, z, v.s * v.g * 1.05);
      }
      _e.set(pitch, heading, roll); _q.setFromEuler(_e);
      _p.set(x, y + bob, z); _sc.set(v.s * v.g, v.s, v.s * v.g);
      _root.compose(_p, _q, _sc);
      setPart(torsoM, i, PIVOT.torso, 0, 0, 0);
      setPart(headM, i, PIVOT.head, headRx, 0, 0);
      setPart(armLM, i, PIVOT.armL, armL, 0, armLz);
      setPart(armRM, i, PIVOT.armR, armR, 0, armRz);
      setPart(legLM, i, PIVOT.legL, legL, 0, 0.015);
      setPart(legRM, i, PIVOT.legR, legR, 0, -0.015);
    }
    for (const m of [headM, torsoM, armLM, armRM, legLM, legRM, shadowM])
      m.instanceMatrix.needsUpdate = true;
  }
  update(0, 0); // 首帧即有姿态（离线校验亦可读）

  const counts = {
    total: N,
    walkers: visitors.filter(v => v.kind === 'walk').length,
    seated: visitors.filter(v => v.kind === 'sit').length,
    standing: visitors.filter(v => v.kind === 'stand' || v.kind === 'photo').length,
    photographers: visitors.filter(v => v.kind === 'photo').length
  };
  return { group: grp, update, counts, visitors, drawCalls: 7 };
}
