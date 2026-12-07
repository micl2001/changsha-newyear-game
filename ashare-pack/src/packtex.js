// A股风云录 · 卡包包装贴图（纯 Canvas 2D，无 WebGL 依赖）
// 自 pack3d.js 剥离：六包正/背印刷贴图的绘制逻辑原样保留（干净明亮版），
// 供 prism 原版 DOM 包元素直接作包面背景——待机/摇包/撕封全程同一个包元素、同一张贴图，
// 不存在渲染器切换。贴图按 packId 缓存，导出 data URL 供主包与邻包共用（同源同色）。

const TW = 768, TH = 1114;

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (f >= 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
  else { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
}

// 确定性伪随机（seeded，保证条码等印刷元素每次一致）
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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

function paintFrontCanvas(theme, brand) {
  const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH;
  const ctx = cv.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, TW * 0.7, TH);
  g.addColorStop(0, shade(theme.color, 0.20));
  g.addColorStop(0.48, theme.color);
  g.addColorStop(1, shade(theme.color, -0.20));
  ctx.fillStyle = g; ctx.fillRect(0, 0, TW, TH);
  drawPattern(ctx, theme.pattern, 0, 92, TW, TH - 184);
  // 注：albedo 保持干净明亮——不画任何噪点/颗粒（脏感教训）；体积感由包元素的原版光泽层负责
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
  // 侧边基础明暗（动态高光由包元素原版 ::before/::after 光泽层负责，这里只压底）
  const side = ctx.createLinearGradient(0, 0, TW, 0);
  side.addColorStop(0, 'rgba(255,255,255,0.08)'); side.addColorStop(0.14, 'rgba(255,255,255,0)');
  side.addColorStop(0.86, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(0,0,0,0.15)');
  ctx.fillStyle = side; ctx.fillRect(0, 0, TW, TH);
  return cv;
}

function paintBackCanvas(theme, brand) {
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
  return cv;
}

/* ---------- 缓存与导出 ---------- */
const cache = new Map();

function entryFor(theme, brand) {
  const key = theme.packId || theme.code || theme.name;
  if (!cache.has(key)) {
    cache.set(key, { front: paintFrontCanvas(theme, brand), back: paintBackCanvas(theme, brand) });
  }
  return cache.get(key);
}

export function getPackFrontURL(theme, brand) {
  const e = entryFor(theme, brand);
  if (!e.frontURL) e.frontURL = e.front.toDataURL('image/jpeg', 0.9);
  return e.frontURL;
}

export function getPackBackURL(theme, brand) {
  const e = entryFor(theme, brand);
  if (!e.backURL) e.backURL = e.back.toDataURL('image/jpeg', 0.9);
  return e.backURL;
}

export function preloadPackTextures(themes, brand) {
  for (const t of themes) {
    try { getPackFrontURL(t, brand); getPackBackURL(t, brand); } catch { /* 单包失败不阻塞其余 */ }
  }
}
