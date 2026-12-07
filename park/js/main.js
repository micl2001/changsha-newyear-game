/* 祈年灯会乐园 — Phase A 主模块
 * 沙盘场景装配、相机、光影、景点标签投影、点选信息条、HUD 与存档接口。
 * 后续阶段（小游戏/终局）通过 window.ParkState 读写景点完成状态。 */
import * as THREE from '../assets/three/three.module.js';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { buildPagoda } from './pagoda.js';
import { buildWorld } from './world.js';
import { buildAttractions } from './attractions.js';
import { buildDressing } from './dressing.js';
import { buildVisitors } from './visitors.js';
import { SPOTS, spotById } from './layout.js';

/* ---------------- 存档：灯笼收集进度 ---------------- */
const LS_KEY = 'nianlantern.park.v1';
function loadState() {
  try {
    const s = JSON.parse(localStorage.getItem(LS_KEY));
    if (s && typeof s === 'object') return s;
  } catch (e) { /* 忽略损坏存档 */ }
  return { done: {} };
}
const state = loadState();
if (!state.done || typeof state.done !== 'object') state.done = {};
function saveState() {
  try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { /* 隐私模式等 */ }
}
const progressEl = document.getElementById('progress');
let attractionsRef = null; // Phase B1 景点注册表（装配后赋值）
function refreshHUD() {
  const n = SPOTS.filter(s => state.done[s.id]).length;
  if (progressEl) progressEl.textContent = `🏮 ${n}/10`;
}
window.ParkState = {
  isDone(id) { return !!state.done[id]; },
  setDone(id, v = true) {
    if (v) state.done[id] = true; else delete state.done[id];
    saveState(); refreshHUD(); refreshInfoStatus();
    // 注：景点灯光已改为全园默认全点亮，不再与进度挂钩；此处只记进度/灯笼数
  },
  count() { return SPOTS.filter(s => state.done[s.id]).length; },
  all() { return Object.assign({}, state.done); },
  reset() {
    state.done = {}; saveState(); refreshHUD(); refreshInfoStatus();
  }
};

/* ---------------- 渲染器 / 场景 / 相机 ---------------- */
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070d1a);
scene.fog = new THREE.FogExp2(0x070d1a, 0.00105);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.5, 2400);
camera.position.set(148, 128, 238);

/* ---------------- 内容装配 ---------------- */
const pagoda = buildPagoda();
pagoda.userData.spotId = 'pagoda';
scene.add(pagoda);

const world = buildWorld();
scene.add(world.group);
const clickTargets = world.clickTargets.slice();
pagoda.traverse(o => { if (o.isMesh) clickTargets.push(o); });

/* Phase B1：五景点真模型替换石基座 + 月湖实时倒影 */
const attractions = buildAttractions({ waterMesh: world.waterMesh, waterMat: world.waterMat });
attractionsRef = attractions;
scene.add(attractions.group);
{
  const pedMeshes = new Set();
  for (const id of attractions.ids) {
    const ped = world.pedestals[id];
    if (!ped) continue;
    ped.traverse(o => { if (o.isMesh) pedMeshes.add(o); });
    world.group.remove(ped);
  }
  for (let i = clickTargets.length - 1; i >= 0; i--)
    if (pedMeshes.has(clickTargets[i])) clickTargets.splice(i, 1);
  clickTargets.push(...attractions.clickTargets);
  // 点亮状态：全园默认全点亮，为唯一默认视觉（不再读存档/进度决定）；
  // ?alllit=1 参数保留兼容——带不带效果一致，不报错。
  for (const id of attractions.ids)
    attractions.setLit(id, true);
}

/* Phase C：全园环境点缀（氛围层，不接入存档；终局经 ParkDressing.setFestive 提亮） */
const dressing = buildDressing();
scene.add(dressing.group);

/* 游客：全白面团小人（散步/坐长椅/驻足拍照），坐者与 dressing 长椅清单对齐 */
const visitors = buildVisitors(dressing.benches || []);
scene.add(visitors.group);

/* ---------------- 光影（仿苹果地图夜景语言） ---------------- */
scene.add(new THREE.HemisphereLight(0x9db8e8, 0x131c2a, 0.5));
const moon = new THREE.DirectionalLight(0xcfe0ff, 1.15);
moon.position.set(150, 220, -95);
moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048);
moon.shadow.camera.left = -240; moon.shadow.camera.right = 240;
moon.shadow.camera.top = 240; moon.shadow.camera.bottom = -240;
moon.shadow.camera.near = 40; moon.shadow.camera.far = 640;
moon.shadow.bias = -0.0005;
moon.shadow.normalBias = 0.06;
scene.add(moon);
scene.add(moon.target);
// 祈年塔泛光洗墙（塔在初始状态即点亮，是园区图标）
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

/* ---------------- 相机控制（沙盘式） ---------------- */
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 8, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.enablePan = false;
controls.minDistance = 55;
controls.maxDistance = 430;
controls.minPolarAngle = 0.16;
controls.maxPolarAngle = 1.42;
controls.autoRotate = true;
controls.autoRotateSpeed = -0.4;
let autoRotateKilled = false;
let idleTimer = null;
controls.addEventListener('start', () => {
  controls.autoRotate = false;
  if (idleTimer) clearTimeout(idleTimer);
});
controls.addEventListener('end', () => {
  if (autoRotateKilled) return;
  idleTimer = setTimeout(() => { controls.autoRotate = true; }, 3500);
});

/* ---------------- 景点标签（HTML 投影覆盖层） ---------------- */
const labelsRoot = document.getElementById('labels');
const labelItems = SPOTS.map(s => {
  const el = document.createElement('div');
  el.className = 'spot-label';
  el.textContent = s.name;
  labelsRoot.appendChild(el);
  const anchorY = s.id === 'pagoda' ? 38.5
    : s.id === 'wheel' ? 38.5
    : s.id === 'coaster' ? s.y + 13
    : s.id === 'carousel' ? 10.8
    : s.id === 'stage' ? 10.4
    : s.id === 'food' ? 8.8
    : s.id === 'tree' ? 13.4
    : s.y + 7;
  return { spot: s, el, anchor: new THREE.Vector3(s.x, anchorY, s.z) };
});
let selectedId = null;
const projV = new THREE.Vector3();
function updateLabels() {
  const dist = camera.position.distanceTo(controls.target);
  // 缩放过远时整体淡出
  const fade = THREE.MathUtils.clamp((400 - dist) / 90, 0, 1);
  for (const it of labelItems) {
    projV.copy(it.anchor).project(camera);
    if (projV.z > 1 || projV.z < -1) { it.el.style.opacity = '0'; continue; }
    const x = (projV.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-projV.y * 0.5 + 0.5) * window.innerHeight;
    it.el.style.transform = `translate(-50%,-100%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    it.el.style.opacity = String((it.spot.id === selectedId ? 1 : 0.92) * fade);
    it.el.classList.toggle('active', it.spot.id === selectedId);
  }
}

/* ---------------- 点选 → 信息条 ---------------- */
const infobar = document.getElementById('infobar');
const infoName = document.getElementById('infoName');
const infoIntro = document.getElementById('infoIntro');
const infoStatus = document.getElementById('infoStatus');
function refreshInfoStatus() {
  if (!selectedId) return;
  const done = !!state.done[selectedId];
  infoStatus.textContent = done ? '🏮 已收集这盏灯笼' : '小游戏即将开放';
  infoStatus.classList.toggle('done', done);
}
function showInfo(spot) {
  selectedId = spot.id;
  infoName.textContent = `${spot.no}. ${spot.name}`;
  infoIntro.textContent = spot.intro;
  refreshInfoStatus();
  infobar.classList.add('show');
}
function hideInfo() {
  selectedId = null;
  infobar.classList.remove('show');
}
document.getElementById('infoClose').addEventListener('click', hideInfo);

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function findSpotId(obj) {
  let o = obj;
  while (o) {
    if (o.userData && o.userData.spotId) return o.userData.spotId;
    o = o.parent;
  }
  return null;
}
let downX = 0, downY = 0, downT = 0;
renderer.domElement.addEventListener('pointerdown', e => {
  downX = e.clientX; downY = e.clientY; downT = performance.now();
});
renderer.domElement.addEventListener('pointerup', e => {
  if (Math.hypot(e.clientX - downX, e.clientY - downY) > 7) return;
  if (performance.now() - downT > 600) return;
  ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(clickTargets, false);
  if (hits.length) {
    const spot = spotById(findSpotId(hits[0].object));
    if (spot) { showInfo(spot); return; }
  }
  hideInfo();
});

/* ---------------- FPS 监测降级阶梯 ---------------- */
const fullTreeCount = world.treeMeshes[0].count;
let perfStage = 0, fpsFrames = 0, fpsTime = performance.now();
function perfTick(now) {
  fpsFrames++;
  if (now - fpsTime < 2000) return;
  const fps = fpsFrames * 1000 / (now - fpsTime);
  fpsFrames = 0; fpsTime = now;
  if (perfStage === 0 && fps < 42) {
    perfStage = 1;
    for (const m of world.treeMeshes) {
      m.castShadow = false;
      m.count = Math.floor(fullTreeCount * 0.65);
    }
    dressing.setPerfStage(1); // 点缀：灯串灯泡密度降至 55%
  } else if (perfStage === 1 && fps < 27) {
    perfStage = 2;
    autoRotateKilled = true;
    controls.autoRotate = false;
    renderer.setPixelRatio(1);
    dressing.setPerfStage(2); // 点缀：灯泡再降至 30% 并关石灯泛光盘
  }
}

/* ---------------- 主循环 ---------------- */
const lanternMat = pagoda.userData.lanternMat;
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  if (lanternMat)
    lanternMat.emissiveIntensity = 2.05 + Math.sin(t * 7.3) * 0.10 + Math.sin(t * 12.7 + 1.7) * 0.06;
  if (world.waterTex && perfStage < 2) {
    world.waterTex.offset.x += dt * 0.008;
    world.waterTex.offset.y += dt * 0.003;
  }
  if (attractionsRef) attractionsRef.update(dt, t, perfStage);
  visitors.update(dt, perfStage);
  controls.update();
  renderer.render(scene, camera);
  updateLabels();
  perfTick(performance.now());
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

refreshHUD();
