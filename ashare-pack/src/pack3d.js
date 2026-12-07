// A股风云录 · three.js 真 3D 主角包（拟真嫁接 Top1+Top3）
// 枕形袋身几何 + MeshPhysicalMaterial（镀铝膜）+ seeded 褶皱法线 + 摄影棚柔光箱环境（PMREM）
// + 模糊倒影（镜像网格低透明，非镜面）+ 烘焙式接触阴影。单画布、DPR≤1.5、无实时阴影。
// 任何环节失败都返回 null，调用方自动回退 prism 的 2D 包，绝不白屏。

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (f >= 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
  else { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
}

// 确定性伪随机（seeded，保证褶皱法线每次一致）
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// seeded 褶皱高度场 → Sobel 法线贴图（长软褶 + 细碎皱纹两层）
function makeCrinkleNormalTexture(THREE) {
  const S = 256;
  const rnd = mulberry(20261207);
  const height = new Float32Array(S * S);
  // 长软褶：若干条带方向的正弦脊
  const folds = Array.from({ length: 9 }, () => ({
    ang: rnd() * Math.PI, freq: 2 + rnd() * 5, phase: rnd() * 9, amp: 0.5 + rnd() * 0.8,
  }));
  // 细碎皱纹：随机小高斯凸点（只进法线贴图；密度与幅度已下调，避免脏点感）
  const bumps = Array.from({ length: 150 }, () => ({
    x: rnd() * S, y: rnd() * S, r: 2 + rnd() * 7, amp: (rnd() - 0.4) * 0.8,
  }));
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      let h = 0;
      for (const f of folds) {
        const d = (x * Math.cos(f.ang) + y * Math.sin(f.ang)) / S;
        h += Math.sin(d * Math.PI * 2 * f.freq + f.phase) * f.amp * 0.4;
      }
      for (const b of bumps) {
        const dx = Math.min(Math.abs(x - b.x), S - Math.abs(x - b.x));
        const dy = Math.min(Math.abs(y - b.y), S - Math.abs(y - b.y));
        const q = (dx * dx + dy * dy) / (b.r * b.r);
        if (q < 1) h += b.amp * Math.exp(-q * 2.4);
      }
      height[y * S + x] = h;
    }
  }
  const data = new Uint8Array(S * S * 4);
  const H = (x, y) => height[((y + S) % S) * S + ((x + S) % S)];
  const strength = 2.2;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = (H(x - 1, y) - H(x + 1, y)) * strength;
      const dy = (H(x, y - 1) - H(x, y + 1)) * strength;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const i = (y * S + x) * 4;
      data[i] = (dx * inv * 0.5 + 0.5) * 255;
      data[i + 1] = (dy * inv * 0.5 + 0.5) * 255;
      data[i + 2] = inv * 255;
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, S, S);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  return tex;
}

// 枕形袋身：盒体细分后按枕形包络压扁封口、鼓起中央，封口区叠加棱纹位移
function makePillowGeometry(THREE) {
  const geo = new THREE.BoxGeometry(1, 1.45, 0.17, 30, 38, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const u = x + 0.5;
    const v = y / 1.45 + 0.5;
    const bulgeX = Math.sin(Math.PI * clamp(u, 0, 1));
    const bulgeY = Math.sin(Math.PI * clamp(v, 0, 1));
    let zScale = 0.20 + 0.80 * Math.pow(bulgeY, 0.62) * (0.35 + 0.65 * bulgeX);
    const seal = v < 0.5 ? sstep(0.115, 0.035, v) : sstep(0.885, 0.965, v);
    zScale *= 1 - 0.84 * seal;
    let nz = z * zScale;
    if (Math.abs(z) > 0.01) {
      nz += Math.sign(z) * Math.sin(u * Math.PI * 46) * 0.0055 * seal; // 封口棱纹
      nz += Math.sign(z) * (Math.sin(u * 21 + v * 7) * 0.0035 + Math.sin(v * 26 - u * 9) * 0.0028) * (1 - seal);
    }
    pos.setX(i, x * (1 - 0.028 * seal));
    pos.setZ(i, nz);
  }
  geo.computeVertexNormals();
  return geo;
}

/* ---------- 包装贴图绘制（Canvas 2D，六包各一套） ---------- */
const TW = 768, TH = 1114;

function drawPattern(ctx, key, x0, y0, w, h) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 2;
  const step = 92;
  if (key === 'grid') {
    ctx.lineWidth = 1.4;
    for (let x = x0; x < x0 + w; x += step) { ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y0 + h); ctx.stroke(); }
    for (let y = y0; y < y0 + h; y += step) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + w, y); ctx.stroke(); }
  } else if (key === 'kline' || key === 'steps') {
    for (let gy = y0 + 10; gy < y0 + h; gy += step) {
      for (let gx = x0 + 8; gx < x0 + w; gx += step) {
        if (key === 'kline') {
          for (let k = 0; k < 3; k++) {
            const cx = gx + k * 26, top = gy + 8 + ((k * 13) % 22), bh = 20 + ((k * 7) % 12);
            ctx.beginPath(); ctx.moveTo(cx, top - 6); ctx.lineTo(cx, top + bh + 6); ctx.stroke();
            ctx.strokeRect(cx - 5, top, 10, bh);
          }
        } else {
          ctx.beginPath();
          ctx.moveTo(gx, gy + 34); ctx.lineTo(gx + 20, gy + 34); ctx.lineTo(gx + 20, gy + 20);
          ctx.lineTo(gx + 40, gy + 20); ctx.lineTo(gx + 40, gy + 6); ctx.lineTo(gx + 60, gy + 6); ctx.stroke();
        }
      }
    }
  } else if (key === 'guilloche') {
    for (let gy = y0; gy < y0 + h + step; gy += step) {
      for (let gx = x0; gx < x0 + w + step; gx += step) {
        for (const r of [34, 25, 16]) { ctx.beginPath(); ctx.arc(gx, gy, r, 0, Math.PI * 2); ctx.stroke(); }
      }
    }
  } else if (key === 'wave') {
    for (let gy = y0 + 16; gy < y0 + h; gy += 44) {
      ctx.beginPath();
      for (let x = x0; x <= x0 + w; x += 8) {
        const y = gy + Math.sin((x - x0) / 46) * 9;
        x === x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (key === 'quote') {
    ctx.font = '44px serif';
    for (let gy = y0 + 40; gy < y0 + h; gy += step) {
      for (let gx = x0 + 16; gx < x0 + w; gx += step) {
        ctx.fillText('「', gx, gy);
        ctx.fillText('」', gx + 34, gy + 44);
      }
    }
  }
  ctx.restore();
}

function paintFront(THREE, theme, brand) {
  const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH;
  const ctx = cv.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, TW * 0.7, TH);
  g.addColorStop(0, shade(theme.color, 0.20));
  g.addColorStop(0.48, theme.color);
  g.addColorStop(1, shade(theme.color, -0.20));
  ctx.fillStyle = g; ctx.fillRect(0, 0, TW, TH);
  drawPattern(ctx, theme.pattern, 0, 92, TW, TH - 184);
  // 注：albedo 保持干净明亮——不画任何噪点/颗粒；褶皱只走 normal 贴图与材质高光
  // 封口带（上下压纹）
  for (const y0 of [0, TH - 92]) {
    const sg = ctx.createLinearGradient(0, y0, 0, y0 + 92);
    sg.addColorStop(0, shade(theme.color, -0.30)); sg.addColorStop(0.5, shade(theme.color, 0.05)); sg.addColorStop(1, shade(theme.color, -0.34));
    ctx.fillStyle = sg; ctx.fillRect(0, y0, TW, 92);
    for (let x = 0; x < TW; x += 9) {
      ctx.fillStyle = 'rgba(255,255,255,0.13)'; ctx.fillRect(x, y0, 2.4, 92);
      ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(x + 4.4, y0, 2, 92);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, y0 === 0 ? 90 : y0, TW, 3);
  }
  // 品牌小字
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,240,200,0.88)';
  ctx.font = '600 27px "Noto Serif CJK SC", serif';
  ctx.fillText('A 股 风 云 录', TW / 2, 148);
  // 金属纪念章徽记
  const cx = TW / 2, cy = 452, R = 148;
  const ring = ctx.createRadialGradient(cx - 46, cy - 52, 20, cx, cy, R);
  ring.addColorStop(0, '#ffeeb4'); ring.addColorStop(0.45, '#c79a35'); ring.addColorStop(0.8, '#7d5a12'); ring.addColorStop(1, '#e9c766');
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fillStyle = ring; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, R - 15, 0, Math.PI * 2);
  const disc = ctx.createRadialGradient(cx - 40, cy - 44, 16, cx, cy, R - 15);
  disc.addColorStop(0, shade(theme.color, 0.05)); disc.addColorStop(1, shade(theme.color, -0.45));
  ctx.fillStyle = disc; ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.font = '700 148px "Noto Serif CJK SC", serif';
  ctx.fillText(theme.emblem, cx + 4, cy + 56 + 4);
  const charG = ctx.createLinearGradient(0, cy - 76, 0, cy + 76);
  charG.addColorStop(0, '#fff3c4'); charG.addColorStop(0.45, '#e9c766'); charG.addColorStop(0.58, '#9a7420'); charG.addColorStop(1, '#f4dc8d');
  ctx.fillStyle = charG;
  ctx.fillText(theme.emblem, cx, cy + 56);
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(-0.42);
  const sheen = ctx.createLinearGradient(-R, 0, R, 0);
  sheen.addColorStop(0.32, 'rgba(255,255,255,0)'); sheen.addColorStop(0.5, 'rgba(255,255,255,0.16)'); sheen.addColorStop(0.68, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen; ctx.fillRect(-R, -R, R * 2, R * 2);
  ctx.restore();
  // 包名与卖点
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.font = '700 66px "Noto Serif CJK SC", serif';
  ctx.fillText(theme.name, cx + 2, 706 + 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(theme.name, cx, 706);
  ctx.font = '29px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.fillText(theme.sub || '', cx, 756);
  ctx.font = '23px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillText('每包 5 张 · 内含稀有卡', cx, 986);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  ctx.fillText('A-SHARE ARCHIVE · 典藏娱乐 · 不构成投资建议', cx, 1018);
  // 侧边基础明暗（真实高光由材质与环境光负责，这里只压底）
  const side = ctx.createLinearGradient(0, 0, TW, 0);
  side.addColorStop(0, 'rgba(255,255,255,0.08)'); side.addColorStop(0.14, 'rgba(255,255,255,0)');
  side.addColorStop(0.86, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(0,0,0,0.15)');
  ctx.fillStyle = side; ctx.fillRect(0, 0, TW, TH);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function paintBack(THREE, theme, brand) {
  const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH;
  const ctx = cv.getContext('2d');
  ctx.save();
  ctx.translate(TW, 0); ctx.scale(-1, 1); // 背面预镜像，从背后看字正
  const g = ctx.createLinearGradient(0, 0, TW * 0.6, TH);
  g.addColorStop(0, shade(theme.color, -0.06));
  g.addColorStop(1, shade(theme.color, -0.32));
  ctx.fillStyle = g; ctx.fillRect(0, 0, TW, TH);
  for (const y0 of [0, TH - 92]) {
    ctx.fillStyle = shade(theme.color, -0.36); ctx.fillRect(0, y0, TW, 92);
    for (let x = 0; x < TW; x += 9) {
      ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(x, y0, 2.4, 92);
      ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(x + 4.4, y0, 2, 92);
    }
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,240,200,0.9)';
  ctx.font = '700 44px "Noto Serif CJK SC", serif';
  ctx.fillText(brand.logo, TW / 2, 240);
  ctx.font = '30px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const lines = String(brand.backHeadline || '').split('\n');
  lines.forEach((ln, i) => ctx.fillText(ln, TW / 2, 330 + i * 44));
  ctx.font = '21px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillText(brand.backSpec, TW / 2, 470);
  ctx.fillText(theme.name + ' · ' + theme.code, TW / 2, 508);
  // 条码（印刷元素）
  ctx.fillStyle = 'rgba(245,245,240,0.92)';
  const bw = 300, bh = 108, bx = (TW - bw) / 2, by = 760;
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 8); ctx.fill();
  const rnd = mulberry(42);
  let x = bx + 16;
  ctx.fillStyle = '#151515';
  while (x < bx + bw - 18) { const wdt = 2 + rnd() * 5; if (rnd() > 0.36) ctx.fillRect(x, by + 14, wdt, bh - 36); x += wdt + 2 + rnd() * 3; }
  ctx.font = '19px monospace';
  ctx.fillText('6 971226 074001', TW / 2, by + bh - 8);
  ctx.font = '19px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillText('典藏娱乐 · 公开资料整理 · 不构成投资建议', TW / 2, 960);
  ctx.restore();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/* ---------- 主控制器 ---------- */
export async function createPack3D(canvas, { getPose, onPerfFail } = {}) {
  let THREE;
  try {
    THREE = await import('./three/three.module.js?v=3');
  } catch { return null; }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch { return null; }
  if (!renderer || !renderer.getContext()) return null;

  const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(DPR);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 10, 4000);

  // 摄影棚环境：暗房 + 柔光箱发光面（Lightformer 思路），PMREM 一次性生成
  try {
    const envScene = new THREE.Scene();
    const room = new THREE.Mesh(
      new THREE.BoxGeometry(40, 40, 40),
      new THREE.MeshBasicMaterial({ side: THREE.BackSide })
    );
    room.material.color.setRGB(0.015, 0.015, 0.02);
    envScene.add(room);
    const box = (w, h, rgb, mult, pos, rot) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial()
      );
      m.material.color.setRGB(rgb[0] * mult, rgb[1] * mult, rgb[2] * mult);
      m.position.set(...pos);
      m.rotation.set(...rot);
      envScene.add(m);
    };
    box(11, 4, [1, 0.98, 0.94], 13, [0, 7.5, 2.5], [Math.PI / 2.6, 0, 0]);       // 顶部主柔光箱
    box(1.6, 9, [1, 0.85, 0.6], 8.5, [-7.5, 1, 1.5], [0, Math.PI / 2.4, 0]);        // 左侧暖条
    box(1.6, 9, [0.75, 0.86, 1], 8.5, [7.5, 1, 1.5], [0, -Math.PI / 2.4, 0]);       // 右侧冷条
    box(13, 5, [1, 1, 1], 1.9, [0, -0.5, 10], [0, Math.PI, 0]);                    // 正面补光
    box(8, 2.4, [1, 0.9, 0.65], 5.5, [0, 3, -8], [0, 0, 0]);                        // 背部轮廓光
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(envScene, 0.06).texture;
    pmrem.dispose();
  } catch { /* 环境生成失败则靠灯光兜底 */ }

  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(260, 420, 520);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffe2b0, 0.5);
  rim.position.set(-320, 140, -260);
  scene.add(rim);

  const crinkle = makeCrinkleNormalTexture(THREE);
  const geo = makePillowGeometry(THREE);
  const sideMat = new THREE.MeshPhysicalMaterial({
    color: 0x8a8f99, metalness: 0.95, roughness: 0.34, clearcoat: 0.4, clearcoatRoughness: 0.4,
    normalMap: crinkle, normalScale: new THREE.Vector2(0.18, 0.18), envMapIntensity: 1.0,
  });
  const frontMat = new THREE.MeshPhysicalMaterial({
    metalness: 0.88, roughness: 0.29, clearcoat: 0.55, clearcoatRoughness: 0.32,
    normalMap: crinkle, normalScale: new THREE.Vector2(0.24, 0.24), envMapIntensity: 1.15,
  });
  const backMat = frontMat.clone();
  const pouch = new THREE.Mesh(geo, [sideMat, sideMat, sideMat, sideMat, frontMat, backMat]);
  scene.add(pouch);

  // 模糊倒影：镜像克隆（低透明 + 地面渐变压暗，非镜面）
  const reflMats = [sideMat, sideMat, sideMat, sideMat, frontMat, backMat].map((m) => {
    const c = m.clone();
    c.transparent = true; c.opacity = 0.13; c.depthWrite = false;
    return c;
  });
  const reflection = new THREE.Mesh(geo, reflMats);
  reflection.renderOrder = 1;
  scene.add(reflection);

  // 地面：暗色微光泽台面（承接环境微光与倒影）
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x0a0a10, roughness: 0.42, metalness: 0.5, envMapIntensity: 0.35,
    transparent: true, opacity: 0.94,
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1500, 48), floorMat);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // 烘焙式接触阴影：径向渐变贴图面片
  const shadowCv = document.createElement('canvas');
  shadowCv.width = shadowCv.height = 256;
  const sctx = shadowCv.getContext('2d');
  const sg = sctx.createRadialGradient(128, 128, 8, 128, 128, 128);
  sg.addColorStop(0, 'rgba(0,0,0,0.62)'); sg.addColorStop(0.55, 'rgba(0,0,0,0.34)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = sg; sctx.fillRect(0, 0, 256, 256);
  const shadowTex = new THREE.CanvasTexture(shadowCv);
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
  );
  contact.rotation.x = -Math.PI / 2;
  contact.renderOrder = 2;
  scene.add(contact);

  const texCache = new Map();
  function texturesFor(theme, brand) {
    if (!texCache.has(theme.packId)) {
      texCache.set(theme.packId, { front: paintFront(THREE, theme, brand), back: paintBack(THREE, theme, brand) });
    }
    return texCache.get(theme.packId);
  }

  let active = false;
  let rafId = 0;
  let lastT = 0;
  let frameCost = 0, frameCount = 0, perfFailed = false;

  function layout() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const dist = (h / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.set(0, 0, dist);
    camera.near = dist / 20; camera.far = dist * 6;
    camera.updateProjectionMatrix();
  }
  layout();

  function render(now) {
    rafId = requestAnimationFrame(render);
    const dt = lastT ? now - lastT : 16;
    lastT = now;
    // 性能红线：持续低帧率自动降级回 2D
    if (!perfFailed && dt > 0 && dt < 200) {
      frameCost += dt; frameCount += 1;
      if (frameCount >= 110 && frameCost / frameCount > 27) {
        perfFailed = true;
        setActive(false);
        onPerfFail && onPerfFail();
        return;
      }
    }
    const pose = getPose ? getPose() : null;
    if (!pose) return;
    const { x, y, rx, ry, rz, sq, packW, packH } = pose;
    pouch.scale.set(packW, packH / 1.45, packW);
    pouch.scale.x *= 1 + 0.03 * sq;
    pouch.scale.y *= 1 - 0.06 * sq;
    pouch.position.set(x, -y, 0);
    pouch.rotation.set(
      THREE.MathUtils.degToRad(rx),
      THREE.MathUtils.degToRad(ry),
      THREE.MathUtils.degToRad(rz)
    );
    const floorY = -(packH / 2 + 24);
    floor.position.y = floorY;
    contact.position.set(x * 0.96, floorY + 1.5, 6);
    const cs = packW * 1.28;
    contact.scale.set(cs, cs * 0.30, 1);
    contact.material.opacity = clamp(1 - Math.abs(y) / 320, 0.25, 1);
    reflection.scale.copy(pouch.scale);
    reflection.position.set(x, 2 * floorY + y, 0);
    reflection.rotation.set(
      THREE.MathUtils.degToRad(-rx),
      THREE.MathUtils.degToRad(ry),
      THREE.MathUtils.degToRad(-rz)
    );
    renderer.render(scene, camera);
  }

  function setActive(on) {
    if (on === active) return;
    active = on;
    canvas.style.display = on ? '' : 'none';
    if (on) {
      lastT = 0;
      rafId = requestAnimationFrame(render);
    } else {
      cancelAnimationFrame(rafId);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(rafId); }
    else if (active) { lastT = 0; rafId = requestAnimationFrame(render); }
  });
  window.addEventListener('resize', layout);

  return {
    setTheme(theme, brand) {
      const t = texturesFor(theme, brand);
      frontMat.map = t.front; frontMat.needsUpdate = true;
      backMat.map = t.back; backMat.needsUpdate = true;
      reflMats[4].map = t.front; reflMats[4].needsUpdate = true;
      reflMats[5].map = t.back; reflMats[5].needsUpdate = true;
      sideMat.color.set(theme.shadow).lerp(new THREE.Color(0x9aa0ab), 0.45);
    },
    // 撕封衔接：把同一张 Canvas 包装贴图导出给 2D 撕封包当包面，保证 3D→2D 不换脸
    getFrontURL(theme, brand) {
      const t = texturesFor(theme, brand);
      if (!t.frontURL) t.frontURL = t.front.image.toDataURL('image/jpeg', 0.9);
      return t.frontURL;
    },
    getBackURL(theme, brand) {
      const t = texturesFor(theme, brand);
      if (!t.backURL) t.backURL = t.back.image.toDataURL('image/jpeg', 0.9);
      return t.backURL;
    },
    setActive,
    resize: layout,
    isActive: () => active,
  };
}
