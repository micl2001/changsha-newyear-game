// A股风云录 · prism 骨架适配层
// 把 cards-data.js 的 125 张卡（唯一数据出处）转换成 prism 引擎的卡定义，
// 并生成全部卡面美术（SVG）：写实材质路线——金属纪念章 / 切割钻石 / 铬面字 / 錾刻铭牌 / 真实K线与形态图。
// 唯一例外：股民语录包 5 张熊猫头表情包卡按原梗图样子还原。
import { PACKS, CARDS } from './cards-data.js?v=10';
import { PANDA_ART } from './panda-art.js?v=10';

export const PACK_BRAND = {
  logo: 'A股风云录',
  seriesCode: 'A-SHARE ARCHIVE',
  tearHint: '抓住封口 · 横向撕开',
  footerLeft: 'A股风云录 // 典藏卡',
  footerRight: '5 张典藏卡',
  microSpec: '典藏娱乐 · 公开资料整理 · 不构成投资建议',
  backHeadline: '六大卡包 · 125 张典藏卡\nUR 妖王与隐藏彩蛋等你来抽',
  backSpec: 'A-SHARE ARCHIVE PACK · LOT 2026-A01',
};

// 六包包装主题（与 PACKS 同序）：袋身主色 / 高光 / 暗部 / 徽记字 / 箔面印刷纹样
export const PACK_THEMES = [
  { packId: 'yaogu', code: 'YG-01', name: '妖股包', color: '#c01430', highlight: '#ff8a76', shadow: '#45060f', emblem: '妖', pattern: 'kline' },
  { packId: 'youzi', code: 'YZ-02', name: '顶级游资包', color: '#5b2ea6', highlight: '#e8cc7e', shadow: '#1c0738', emblem: '游', pattern: 'guilloche' },
  { packId: 'lianghua', code: 'LH-03', name: '量化机构包', color: '#0d3f6e', highlight: '#6fd3ff', shadow: '#04182e', emblem: '量', pattern: 'grid' },
  { packId: 'zhanfa', code: 'ZF-04', name: '知名战法包', color: '#b35c08', highlight: '#ffd166', shadow: '#381b02', emblem: '法', pattern: 'steps' },
  { packId: 'heihua', code: 'HH-05', name: '股市黑话包', color: '#0d6e4f', highlight: '#6ff2c0', shadow: '#032a1d', emblem: '话', pattern: 'wave' },
  { packId: 'yulu', code: 'YL-06', name: '股民语录包', color: '#b02a52', highlight: '#ff9ec4', shadow: '#3d0718', emblem: '录', pattern: 'quote' },
];

// 包面箔面印刷纹样（低对比 SVG 平铺，压在箔光下）
const PATTERN_SVGS = {
  kline: `<svg xmlns='http://www.w3.org/2000/svg' width='72' height='72' viewBox='0 0 72 72'><g fill='none' stroke='%23ffffff' stroke-width='2'><path d='M12 44v-14M12 26v-6M12 50v-4'/><rect x='8' y='30' width='8' height='14'/><path d='M32 36V22M32 18v-5M32 44v-6'/><rect x='28' y='22' width='8' height='14'/><path d='M52 28V14M52 12V8M52 36v-6'/><rect x='48' y='14' width='8' height='14'/></g></svg>`,
  guilloche: `<svg xmlns='http://www.w3.org/2000/svg' width='72' height='72' viewBox='0 0 72 72'><g fill='none' stroke='%23ffffff' stroke-width='1'><circle cx='36' cy='36' r='30'/><circle cx='36' cy='36' r='22'/><circle cx='36' cy='36' r='14'/><circle cx='6' cy='6' r='18'/><circle cx='66' cy='66' r='18'/></g></svg>`,
  grid: `<svg xmlns='http://www.w3.org/2000/svg' width='72' height='72' viewBox='0 0 72 72'><g stroke='%23ffffff' stroke-width='1'><path d='M0 18H72M0 36H72M0 54H72M18 0V72M36 0V72M54 0V72'/><circle cx='36' cy='36' r='3' fill='%23ffffff' stroke='none'/></g></svg>`,
  steps: `<svg xmlns='http://www.w3.org/2000/svg' width='72' height='72' viewBox='0 0 72 72'><path d='M4 60 H22 V44 H40 V28 H58 V12' fill='none' stroke='%23ffffff' stroke-width='2'/><circle cx='22' cy='44' r='2.6' fill='%23ffffff'/><circle cx='40' cy='28' r='2.6' fill='%23ffffff'/><circle cx='58' cy='12' r='2.6' fill='%23ffffff'/></svg>`,
  wave: `<svg xmlns='http://www.w3.org/2000/svg' width='72' height='72' viewBox='0 0 72 72'><g fill='none' stroke='%23ffffff' stroke-width='1.6'><path d='M0 20 C12 8 24 8 36 20 C48 32 60 32 72 20'/><path d='M0 44 C12 32 24 32 36 44 C48 56 60 56 72 44'/></g></svg>`,
  quote: `<svg xmlns='http://www.w3.org/2000/svg' width='72' height='72' viewBox='0 0 72 72'><text x='10' y='34' font-size='30' fill='%23ffffff' font-family='serif'>「</text><text x='40' y='62' font-size='30' fill='%23ffffff' font-family='serif'>」</text></svg>`,
};
export function patternDataUri(key) {
  const svg = PATTERN_SVGS[key] || PATTERN_SVGS.guilloche;
  return `url("data:image/svg+xml,${svg}")`;
}

// 稀有度元数据（prism 键名）：N=common / R=rare / SR=holo / SSR=ultra / UR=secret
export const RARITY_META = {
  common: { rank: 1, autoFlip: true, aura: null, shockColor: '#9aa0ab' },
  rare: { rank: 2, autoFlip: false, aura: '#aeb6c2', shockColor: '#c9ced6' },
  holo: { rank: 3, autoFlip: false, aura: '#d8b25c', shockColor: '#d8b25c' },
  ultra: { rank: 4, autoFlip: false, aura: '#e0a387', shockColor: '#e0a387' },
  secret: { rank: 5, autoFlip: false, aura: '#ffd454', shockColor: '#ffd454' },
};

export const MASCOT_CONFIG = { rigged: false, image: '', blinkClose: 0.12 };

/* 框体金属色分档（设计简报要素 5）：N 哑光铅灰 / R 拉丝银 / SR 冷金 / SSR 玫瑰金 / UR 赤金深底 */
const TIER_STYLE = {
  secret: {
    frameBg: 'linear-gradient(160deg,#4a3405,#181003 55%,#2c1f04)',
    plaqueBg: 'rgba(26,18,2,0.94)', textColor: '#ffe9a8', windowBg: 'linear-gradient(160deg,#3d2c05,#120c02)', edgeColor: '#e3a92c',
  },
  ultra: {
    frameBg: 'linear-gradient(160deg,#4a2620,#1d0f0c 55%,#331a14)',
    plaqueBg: 'rgba(29,15,12,0.94)', textColor: '#f3ddd2', windowBg: 'linear-gradient(160deg,#3a1e18,#140a08)', edgeColor: '#d99f8a',
  },
  holo: {
    frameBg: 'linear-gradient(160deg,#3d2f10,#171106 55%,#2a1f08)',
    plaqueBg: 'rgba(23,17,6,0.94)', textColor: '#f0e3bb', windowBg: 'linear-gradient(160deg,#2e2408,#100c02)', edgeColor: '#d8b25c',
  },
  rare: {
    frameBg: 'linear-gradient(160deg,#2c2f36,#121317 55%,#1e2026)',
    plaqueBg: 'rgba(18,19,23,0.94)', textColor: '#e8eaee', windowBg: 'linear-gradient(160deg,#26282e,#0f1013)', edgeColor: '#c9ced6',
  },
  common: {
    frameBg: 'linear-gradient(160deg,#26282e,#111215 55%,#1c1d22)',
    plaqueBg: 'rgba(17,18,21,0.94)', textColor: '#eceef2', windowBg: 'linear-gradient(160deg,#232529,#0f1013)', edgeColor: '#7d838d',
  },
};
const TIER_MARK = { secret: '★★★★★', ultra: '★★★★', holo: '★★★', rare: '★★', common: '★' };
const TIER_LABEL = { secret: 'UR', ultra: 'SSR', holo: 'SR', rare: 'R', common: 'N' };
const RARITY_KEY = { UR: 'secret', SSR: 'ultra', SR: 'holo', R: 'rare', N: 'common' };

/* ================= 写实美术生成（SVG） ================= */
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const svgUri = (svg) => 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);

// —— 金属纪念章（游资）：多层金属环 + 压纹浮雕字 + 镜面高光 ——
// ?v=6 分层版：去掉整幅底色矩形，徽章本体浮在画窗场景之上（投影/倒影由卡面层承担）
function medallionSVG(char, topText, bottomText) {
  const dots = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    return `<circle cx="${(160 + Math.cos(a) * 84).toFixed(1)}" cy="${(146 + Math.sin(a) * 84).toFixed(1)}" r="2.1" fill="#0d0a04" opacity="0.55"/>`;
  }).join('');
  return `<svg viewBox="0 0 320 300" xmlns="http://www.w3.org/2000/svg" role="img">
  <defs>
    <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7dc8f"/><stop offset=".28" stop-color="#a87c22"/><stop offset=".52" stop-color="#ffeeb4"/><stop offset=".76" stop-color="#8a5f13"/><stop offset="1" stop-color="#e9c766"/></linearGradient>
    <radialGradient id="disc" cx="38%" cy="30%" r="85%"><stop offset="0%" stop-color="#5c4a22"/><stop offset="45%" stop-color="#3a2d12"/><stop offset="100%" stop-color="#191104"/></radialGradient>
    <linearGradient id="charG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".45" stop-color="#e9c766"/><stop offset=".55" stop-color="#9a7420"/><stop offset="1" stop-color="#f4dc8d"/></linearGradient>
  </defs>
  <ellipse cx="160" cy="252" rx="104" ry="13" fill="#000" opacity="0.55"/>
  <ellipse cx="160" cy="248" rx="86" ry="9" fill="#e9c766" opacity="0.07"/>
  <text x="160" y="34" text-anchor="middle" font-size="14" letter-spacing="7" fill="#c9ab5e" font-family="serif">${esc(topText)}</text>
  <circle cx="160" cy="146" r="97" fill="url(#ring)"/>
  <circle cx="160" cy="146" r="97" fill="none" stroke="#fff8dd" stroke-opacity="0.5" stroke-width="1"/>
  <circle cx="160" cy="146" r="88" fill="#120d05"/>
  ${dots}
  <circle cx="160" cy="146" r="79" fill="url(#disc)"/>
  <circle cx="160" cy="146" r="79" fill="none" stroke="#000" stroke-opacity="0.6" stroke-width="2"/>
  <text x="160" y="183" text-anchor="middle" font-size="96" font-weight="700" font-family="'Noto Serif CJK SC',serif" fill="#000" opacity="0.55" transform="translate(2.5,3)">${esc(char)}</text>
  <text x="160" y="183" text-anchor="middle" font-size="96" font-weight="700" font-family="'Noto Serif CJK SC',serif" fill="url(#charG)">${esc(char)}</text>
  <ellipse cx="118" cy="102" rx="66" ry="30" fill="#fff" opacity="0.10" transform="rotate(-24 118 102)"/>
  <text x="160" y="272" text-anchor="middle" font-size="13" letter-spacing="5" fill="#8f8574" font-family="serif">${esc(bottomText)}</text>
</svg>`;
}

// —— 切割钻石（李大霄彩蛋）：多面体渐变 + 星芒 ——
function diamondSVG() {
  const facet = (pts, c1, c2, op = 1) => `<polygon points="${pts}" fill="url(#df)" fill-opacity="${op}"/>`;
  return `<svg viewBox="0 0 320 300" xmlns="http://www.w3.org/2000/svg" role="img">
  <defs>
    <linearGradient id="df" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#9fc6e8"/></linearGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#bfe0ff" stop-opacity="0.5"/><stop offset="100%" stop-color="#bfe0ff" stop-opacity="0"/></radialGradient>
  </defs>
  <ellipse cx="160" cy="150" rx="130" ry="105" fill="url(#glow)"/>
  <ellipse cx="160" cy="238" rx="88" ry="10" fill="#000" opacity="0.55"/>
  <g stroke="#eaf6ff" stroke-opacity="0.55" stroke-width="1.1">
    <polygon points="96,96 224,96 252,138 68,138" fill="#dfeeff"/>
    <polygon points="96,96 128,138 68,138" fill="#b9d9f4"/>
    <polygon points="96,96 128,96 128,138" fill="#ffffff"/>
    <polygon points="128,96 192,96 160,138" fill="#cfe7fb"/>
    <polygon points="192,96 224,96 192,138" fill="#a9cdef"/>
    <polygon points="224,96 252,138 192,138" fill="#e6f3ff"/>
    <polygon points="68,138 252,138 160,232" fill="#9cc3e8"/>
    <polygon points="68,138 128,138 160,232" fill="#c4def7"/>
    <polygon points="128,138 192,138 160,232" fill="#7fb0e2"/>
    <polygon points="192,138 252,138 160,232" fill="#dcefff"/>
  </g>
  <path d="M52 62 l3.5 9.5 9.5 3.5 -9.5 3.5 -3.5 9.5 -3.5 -9.5 -9.5 -3.5 9.5 -3.5 Z" fill="#fff"/>
  <path d="M262 178 l2.4 6.6 6.6 2.4 -6.6 2.4 -2.4 6.6 -2.4 -6.6 -6.6 -2.4 6.6 -2.4 Z" fill="#fff" opacity="0.9"/>
  <text x="160" y="272" text-anchor="middle" font-size="15" letter-spacing="8" fill="#d8b36a" font-family="serif">钻 石 底 · 本 人</text>
</svg>`;
}

// —— 铬面字（量化）：深色玻璃 + 金属铬字 + 电路细纹 ——
function chromeWordSVG(name, en) {
  const fs = name.length > 3 ? 56 : 68;
  return `<svg viewBox="0 0 320 300" xmlns="http://www.w3.org/2000/svg" role="img">
  <defs>
    <radialGradient id="bg" cx="50%" cy="34%" r="85%"><stop offset="0%" stop-color="#14304f"/><stop offset="60%" stop-color="#0a1a2c"/><stop offset="100%" stop-color="#04090f"/></radialGradient>
    <linearGradient id="chrome" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".38" stop-color="#b9cddc"/><stop offset=".5" stop-color="#5f7d95"/><stop offset=".56" stop-color="#e8f4ff"/><stop offset="1" stop-color="#7e9ab0"/></linearGradient>
  </defs>
  <rect width="320" height="300" fill="url(#bg)"/>
  <g stroke="#6fd3ff" stroke-opacity="0.07"><path d="M0 60H320M0 120H320M0 180H320M0 240H320M60 0V300M130 0V300M200 0V300M265 0V300"/></g>
  <g stroke="#6fd3ff" stroke-opacity="0.16" fill="none"><path d="M24 252 H110 L128 234 H210"/><circle cx="24" cy="252" r="3" fill="#6fd3ff"/><path d="M296 44 H226 L208 62 H140"/><circle cx="296" cy="44" r="3" fill="#6fd3ff"/></g>
  <text x="160" y="152" text-anchor="middle" font-size="${fs}" font-weight="700" font-family="'Noto Serif CJK SC',serif" fill="#000" opacity="0.5" transform="translate(2,3)">${esc(name)}</text>
  <text x="160" y="152" text-anchor="middle" font-size="${fs}" font-weight="700" font-family="'Noto Serif CJK SC',serif" fill="url(#chrome)">${esc(name)}</text>
  <rect x="86" y="176" width="148" height="2.4" fill="#57c8ff" opacity="0.75"/>
  <text x="160" y="206" text-anchor="middle" font-size="12.5" letter-spacing="4" fill="#8fb8d8">${esc(en)}</text>
  <ellipse cx="120" cy="96" rx="90" ry="26" fill="#fff" opacity="0.06" transform="rotate(-16 120 96)"/>
</svg>`;
}

// —— 錾刻铭牌大字（黑话）：深色金属板 + 浮雕字 + 螺丝 ——
function plateWordSVG(term) {
  const fs = term.length > 5 ? 44 : term.length > 3 ? 56 : 76;
  const screw = (x, y) => `<circle cx="${x}" cy="${y}" r="6" fill="url(#scr)"/><path d="M${x - 3.6} ${y} H${x + 3.6}" stroke="#14151a" stroke-width="1.6"/>`;
  return `<svg viewBox="0 0 320 300" xmlns="http://www.w3.org/2000/svg" role="img">
  <defs>
    <linearGradient id="plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2e36"/><stop offset=".5" stop-color="#191b20"/><stop offset="1" stop-color="#101116"/></linearGradient>
    <radialGradient id="scr" cx="38%" cy="32%" r="80%"><stop offset="0%" stop-color="#d7dce4"/><stop offset="60%" stop-color="#78808c"/><stop offset="100%" stop-color="#3a3f47"/></radialGradient>
    <linearGradient id="eng" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdf6da"/><stop offset=".5" stop-color="#d9c98d"/><stop offset="1" stop-color="#8f7f4c"/></linearGradient>
    <filter id="nz"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0.05 0"/><feComposite operator="over" in2="SourceGraphic"/></filter>
  </defs>
  <rect width="320" height="300" fill="url(#plate)"/>
  <rect x="10" y="10" width="300" height="280" fill="none" stroke="#000" stroke-opacity="0.65" stroke-width="2"/>
  <rect x="13" y="13" width="294" height="274" fill="none" stroke="#fff" stroke-opacity="0.08"/>
  ${screw(28, 28)}${screw(292, 28)}${screw(28, 272)}${screw(292, 272)}
  <text x="160" y="${150 + fs * 0.36}" text-anchor="middle" font-size="${fs}" font-weight="700" font-family="'Noto Serif CJK SC',serif" fill="#000" opacity="0.65" transform="translate(2.5,3.5)">${esc(term)}</text>
  <text x="160" y="${150 + fs * 0.36}" text-anchor="middle" font-size="${fs}" font-weight="700" font-family="'Noto Serif CJK SC',serif" fill="url(#eng)">${esc(term)}</text>
  <text x="160" y="248" text-anchor="middle" font-size="12.5" letter-spacing="5" fill="#9a917a">股 市 黑 话 · 典 故 词 条</text>
</svg>`;
}

// —— 语录铭牌：深色实木/金属牌 + 烫金原话 ——
function wrapQuote(q, per) {
  const lines = [];
  let cur = '';
  for (const ch of q) { cur += ch; if (cur.length >= per) { lines.push(cur); cur = ''; } }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}
function quotePlaqueSVG(quote) {
  const per = quote.length > 20 ? 9 : quote.length > 10 ? 8 : 6;
  const lines = wrapQuote(quote, per);
  const fs = quote.length > 20 ? 33 : quote.length > 10 ? 38 : 46;
  const y0 = 150 - ((lines.length - 1) * fs * 1.25) / 2 + fs * 0.36;
  const tspans = lines.map((ln, i) => `<text x="160" y="${(y0 + i * fs * 1.25).toFixed(1)}" text-anchor="middle" font-size="${fs}" font-weight="700" font-family="'Noto Serif CJK SC',serif" fill="url(#qg)">${esc(ln)}</text>`).join('');
  return `<svg viewBox="0 0 320 300" xmlns="http://www.w3.org/2000/svg" role="img">
  <defs>
    <linearGradient id="wq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#33261c"/><stop offset=".5" stop-color="#211812"/><stop offset="1" stop-color="#120d09"/></linearGradient>
    <linearGradient id="qg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6dd"/><stop offset=".55" stop-color="#e6c87e"/><stop offset="1" stop-color="#a37f35"/></linearGradient>
  </defs>
  <rect width="320" height="300" fill="url(#wq)"/>
  <rect x="14" y="14" width="292" height="272" fill="none" stroke="#d8b36a" stroke-opacity="0.4" stroke-width="1.6"/>
  <rect x="20" y="20" width="280" height="260" fill="none" stroke="#d8b36a" stroke-opacity="0.18"/>
  <text x="34" y="66" font-size="30" fill="#d8b36a" opacity="0.55" font-family="serif">「</text>
  <text x="286" y="252" font-size="30" fill="#d8b36a" opacity="0.55" font-family="serif" text-anchor="end">」</text>
  ${tspans}
  <text x="160" y="266" text-anchor="middle" font-size="12" letter-spacing="4" fill="#a08c66">股 民 原 声 · 名 场 面</text>
</svg>`;
}

/* ================= ?v=6 分层主体（浮在画窗场景之上的实体物件） ================= */
const svgInner = (svg) => svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'));
function hashStr(s) {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// —— 量化：立体柱阵（金属玻璃 3D 柱 + 发光曲线穿过，立于透视地面） ——
function barsSVG(id) {
  let seed = hashStr(id);
  const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) / 16777216; };
  const baseY = 252, x0 = 46, step = 33, bw = 21, dx = 8, dy = -7;
  let bars = '', tops = [];
  for (let i = 0; i < 7; i++) {
    const h = Math.min(172, 42 + rnd() * 58 + i * 13);
    const x = x0 + i * step, y = baseY, top = y - h;
    tops.push(`${(x + bw / 2 + dx / 2).toFixed(1)},${(top + dy - 7).toFixed(1)}`);
    bars +=
      `<polygon points="${x + bw},${top} ${x + bw + dx},${top + dy} ${x + bw + dx},${y + dy} ${x + bw},${y}" fill="url(#bSide)"/>` +
      `<polygon points="${x},${top} ${x + dx},${top + dy} ${x + bw + dx},${top + dy} ${x + bw},${top}" fill="url(#bTop)"/>` +
      `<rect x="${x}" y="${top}" width="${bw}" height="${h}" fill="url(#bFront)"/>` +
      `<rect x="${x + 2.5}" y="${top + 4}" width="3.4" height="${Math.max(0, h - 10)}" fill="#dff4ff" opacity="0.30"/>`;
  }
  const dots = tops.map((p) => { const [cx, cy] = p.split(','); return `<circle cx="${cx}" cy="${cy}" r="3.1" fill="#eafaff" stroke="#57c8ff" stroke-width="1.2"/>`; }).join('');
  return `<svg viewBox="0 0 320 300" xmlns="http://www.w3.org/2000/svg" role="img">
  <defs>
    <linearGradient id="bFront" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd4ff"/><stop offset=".45" stop-color="#2f83d6"/><stop offset="1" stop-color="#123f6b"/></linearGradient>
    <linearGradient id="bTop" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eafaff"/><stop offset="1" stop-color="#8fc8f2"/></linearGradient>
    <linearGradient id="bSide" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e629f"/><stop offset="1" stop-color="#0b2c4e"/></linearGradient>
    <radialGradient id="bFloor" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#000" stop-opacity="0.55"/><stop offset="100%" stop-color="#000" stop-opacity="0"/></radialGradient>
  </defs>
  <ellipse cx="160" cy="258" rx="126" ry="12" fill="url(#bFloor)"/>
  <polygon points="26,254 294,254 262,212 58,212" fill="#6fc3ff" opacity="0.05"/>
  <g stroke="#6fc3ff" stroke-opacity="0.16"><path d="M26 254 H294 M44 233 H276 M58 212 H262 M58 212 L26 254 M262 212 L294 254 M112 212 L96 254 M160 212 V254 M208 212 L224 254"/></g>
  ${bars}
  <polyline points="${tops.join(' ')}" fill="none" stroke="#9fe8ff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity="0.22"/>
  <polyline points="${tops.join(' ')}" fill="none" stroke="#cfeeff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  ${dots}
  <g fill="#bfe9ff"><circle cx="52" cy="66" r="1.8" opacity="0.7"/><circle cx="96" cy="40" r="1.3" opacity="0.5"/><circle cx="238" cy="52" r="1.6" opacity="0.6"/><circle cx="276" cy="88" r="1.2" opacity="0.45"/><circle cx="196" cy="30" r="1.1" opacity="0.4"/></g>
</svg>`;
}

// —— 黑话：錾刻立体字招牌（多层挤出 + 金面 + 落地长影；关灯吃面配蜡烛道具） ——
function signSVG(term, withCandle) {
  // ?v=8 防裁字：单行总宽（全角字 ≈ 1em/字）超画窗可用宽 268 时改两行排
  // （优先在「（」处断词），字号按最长行反算，立体大字永不溢出画窗。
  const MAXW = 268;
  let lines = [term];
  let fs = term.length > 5 ? 46 : term.length > 3 ? 58 : 78;
  if (fs * term.length > MAXW) {
    let cut = term.indexOf('（');
    if (cut < 2 || cut > term.length - 2) cut = Math.ceil(term.length / 2);
    lines = [term.slice(0, cut), term.slice(cut)];
    const longest = Math.max(lines[0].length, lines[1].length);
    fs = Math.min(58, Math.floor(MAXW / longest));
  }
  const lineH = fs * 1.18;
  const y0 = 168 - ((lines.length - 1) * lineH) / 2;
  const lineEls = (dy, attrs) => lines.map((ln, i) =>
    `<text x="160" y="${(y0 + i * lineH + dy).toFixed(1)}" text-anchor="middle" font-size="${fs}" font-weight="700" font-family="'Noto Serif CJK SC',serif" ${attrs}>${esc(ln)}</text>`).join('');
  const layers = [9, 7.2, 5.4, 3.6, 1.8].map((o) => lineEls(o, 'fill="#171106"')).join('');
  const longest = Math.max(...lines.map((l) => l.length));
  const ruleW = fs * longest * 0.72;
  const ruleY = y0 + (lines.length - 1) * lineH + fs * 0.52;
  const candle = withCandle
    ? `<ellipse cx="272" cy="248" rx="20" ry="4.6" fill="#000" opacity="0.45"/>
       <circle cx="272" cy="216" r="17" fill="#ffb340" opacity="0.16"/>
       <rect x="265" y="222" width="14" height="24" rx="3.5" fill="#e9dfc8"/>
       <rect x="265" y="222" width="14" height="7" rx="3.5" fill="#fff6e0"/>
       <path d="M272 206 c4.4 6.4 4.4 10.6 0 14.4 c-4.4 -3.8 -4.4 -8 0 -14.4 Z" fill="#ffca5f"/>
       <path d="M272 211 c2 3 2 5.4 0 7.6 c-2 -2.2 -2 -4.6 0 -7.6 Z" fill="#fff3c4"/>`
    : '';
  return `<svg viewBox="0 0 320 300" xmlns="http://www.w3.org/2000/svg" role="img">
  <defs>
    <linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdf6da"/><stop offset=".48" stop-color="#e3cd8d"/><stop offset=".55" stop-color="#9a8148"/><stop offset="1" stop-color="#c9ae67"/></linearGradient>
    <radialGradient id="sFloor" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#000" stop-opacity="0.55"/><stop offset="100%" stop-color="#000" stop-opacity="0"/></radialGradient>
    <filter id="sBlur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.6"/></filter>
  </defs>
  <ellipse cx="160" cy="250" rx="120" ry="11" fill="url(#sFloor)"/>
  <text x="188" y="${(y0 + (lines.length - 1) * lineH + 84).toFixed(1)}" text-anchor="middle" font-size="${fs}" font-weight="700" font-family="'Noto Serif CJK SC',serif" fill="#000" opacity="0.30" filter="url(#sBlur)" transform="skewX(-38)">${esc(lines[lines.length - 1])}</text>
  ${layers}
  ${lineEls(0, 'fill="url(#sg)"')}
  ${lineEls(-1.6, 'fill="#fff" opacity="0.20"')}
  <rect x="${160 - ruleW / 2}" y="${ruleY.toFixed(1)}" width="${ruleW.toFixed(1)}" height="5" rx="2.5" fill="#0c0d10"/>
  <rect x="${160 - ruleW / 2}" y="${ruleY.toFixed(1)}" width="${ruleW.toFixed(1)}" height="1.6" rx="0.8" fill="#e9c766" opacity="0.55"/>
  ${candle}
  <text x="160" y="282" text-anchor="middle" font-size="12" letter-spacing="5" fill="#9a917a">股 市 黑 话 · 典 故 词 条</text>
</svg>`;
}

// —— 语录：引文碑（圆顶石碑 + 底座 + 浮雕大引号，原话刻于碑面） ——
function tabletSVG(quote) {
  const per = quote.length > 20 ? 8 : quote.length > 10 ? 7 : 5;
  const lines = wrapQuote(quote, per);
  const fs = quote.length > 20 ? 26 : quote.length > 10 ? 30 : 36;
  const y0 = 168 - ((lines.length - 1) * fs * 1.3) / 2 + fs * 0.36;
  const tspans = lines.map((ln, i) => `<text x="160" y="${(y0 + i * fs * 1.3).toFixed(1)}" text-anchor="middle" font-size="${fs}" font-weight="700" font-family="'Noto Serif CJK SC',serif" fill="url(#tg)">${esc(ln)}</text>`).join('');
  const arch = (dx, dy) => `M${96 + dx},${250 + dy} L${96 + dx},${98 + dy} Q${96 + dx},${46 + dy} ${160 + dx},${46 + dy} Q${224 + dx},${46 + dy} ${224 + dx},${98 + dy} L${224 + dx},${250 + dy} Z`;
  return `<svg viewBox="0 0 320 300" xmlns="http://www.w3.org/2000/svg" role="img">
  <defs>
    <linearGradient id="tStone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3d45"/><stop offset=".55" stop-color="#22242a"/><stop offset="1" stop-color="#141519"/></linearGradient>
    <linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6dd"/><stop offset=".55" stop-color="#e6c87e"/><stop offset="1" stop-color="#a37f35"/></linearGradient>
    <radialGradient id="tFloor" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#000" stop-opacity="0.6"/><stop offset="100%" stop-color="#000" stop-opacity="0"/></radialGradient>
  </defs>
  <ellipse cx="160" cy="270" rx="108" ry="10" fill="url(#tFloor)"/>
  <path d="${arch(7, 5)}" fill="#0c0d10"/>
  <path d="${arch(0, 0)}" fill="url(#tStone)" stroke="#ffffff" stroke-opacity="0.14"/>
  <path d="M104,244 L104,100 Q104,56 160,56 Q216,56 216,100 L216,244 Z" fill="none" stroke="#d8b36a" stroke-opacity="0.38" stroke-width="1.2"/>
  <text x="112" y="106" font-size="42" fill="#d8b36a" opacity="0.5" font-family="serif">“</text>
  ${tspans}
  <text x="160" y="234" text-anchor="middle" font-size="10.5" letter-spacing="4" fill="#8f8574">股 民 原 声 · 名 场 面</text>
  <rect x="84" y="248" width="152" height="15" rx="3" fill="#101114"/>
  <rect x="84" y="248" width="152" height="2" fill="#d8b36a" opacity="0.5"/>
</svg>`;
}

// —— 语录熊猫头：梗图相片（双张叠放的带光泽相片，用户特批梗图本体保留） ——
function photoSVG(pandaKey) {
  const inner = svgInner(pandaSVG(pandaKey));
  return `<svg viewBox="0 0 320 300" xmlns="http://www.w3.org/2000/svg" role="img">
  <defs>
    <radialGradient id="pFloor" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#000" stop-opacity="0.55"/><stop offset="100%" stop-color="#000" stop-opacity="0"/></radialGradient>
    <linearGradient id="pGloss" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.20"/><stop offset=".42" stop-color="#fff" stop-opacity="0.03"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity="0.08"/></linearGradient>
  </defs>
  <ellipse cx="160" cy="266" rx="110" ry="10" fill="url(#pFloor)"/>
  <g transform="rotate(6 160 150)">
    <rect x="76" y="36" width="172" height="226" rx="3" fill="#cfc9ba"/>
    <rect x="88" y="48" width="148" height="150" fill="#20241f"/>
  </g>
  <g transform="rotate(-4 160 150)">
    <rect x="70" y="30" width="180" height="234" rx="3" fill="#f8f5ee"/>
    <rect x="70" y="30" width="180" height="234" rx="3" fill="none" stroke="#000" stroke-opacity="0.14"/>
    <svg x="82" y="44" width="156" height="133" viewBox="0 0 200 170">${inner}</svg>
    <rect x="82" y="188" width="156" height="2" fill="#000" opacity="0.05"/>
    <rect x="70" y="30" width="180" height="234" rx="3" fill="url(#pGloss)"/>
    <rect x="88" y="22" width="52" height="15" rx="2" transform="rotate(-7 114 29)" fill="#f0e6b8" opacity="0.8"/>
    <rect x="182" y="22" width="52" height="15" rx="2" transform="rotate(6 208 29)" fill="#f0e6b8" opacity="0.8"/>
  </g>
</svg>`;
}

/* ---- 战法形态图（数据示意K线，非卡通） ---- */
function candleScene(candles, extras = '') {
  const W = 320, H = 196, padL = 18, padR = 14, padT = 16, padB = 14;
  const iw = W - padL - padR, ih = H - padT - padB, n = candles.length;
  const X = (i) => padL + (iw * (i + 0.5)) / n;
  const Y = (v) => padT + ih * (1 - v);
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img"><rect width="${W}" height="${H}" fill="#0d1117"/>`;
  for (const f of [0.25, 0.5, 0.75]) s += `<line x1="${padL}" y1="${padT + ih * f}" x2="${padL + iw}" y2="${padT + ih * f}" stroke="#fff" stroke-opacity="0.07"/>`;
  const bw = Math.max(8, (iw / n) * 0.55);
  candles.forEach(([o, c], i) => {
    const up = c >= o, col = up ? '#e63a46' : '#19a05a', x = X(i);
    const wickTop = Math.max(o, c) + 0.045, wickBot = Math.min(o, c) - 0.045;
    s += `<line x1="${x}" y1="${Y(wickTop)}" x2="${x}" y2="${Y(wickBot)}" stroke="${col}" stroke-width="2.4"/>`;
    s += `<rect x="${x - bw / 2}" y="${Y(Math.max(o, c))}" width="${bw}" height="${Math.max(3, Math.abs(Y(o) - Y(c)))}" fill="${col}"/>`;
  });
  return s + extras + '</svg>';
}
function diagramSVG(key) {
  const M = {
    stairs: () => candleScene([[0.08, 0.2], [0.2, 0.32], [0.32, 0.45], [0.45, 0.58], [0.58, 0.72], [0.72, 0.88]]),
    duanhun: () => candleScene([[0.76, 0.78], [0.78, 0.79], [0.79, 0.8], [0.8, 0.3], [0.3, 0.2], [0.2, 0.16]]),
    erban: () => candleScene([[0.1, 0.28], [0.28, 0.47], [0.47, 0.56], [0.56, 0.68], [0.68, 0.8]]),
    dixi: () => candleScene([[0.72, 0.56], [0.56, 0.4], [0.4, 0.3], [0.3, 0.44], [0.44, 0.62], [0.62, 0.8]]),
    banlu: () => candleScene([[0.14, 0.26], [0.26, 0.4], [0.4, 0.55], [0.55, 0.72], [0.72, 0.9]]),
    geye: () => candleScene([[0.24, 0.4], [0.4, 0.52], [0.66, 0.84], [0.84, 0.9]], '<circle cx="168" cy="34" r="13" fill="#ffd454"/><circle cx="174" cy="30" r="11" fill="#0d1117"/>'),
    fuzhi: () => candleScene([[0.1, 0.26], [0.26, 0.22], [0.22, 0.4], [0.4, 0.36], [0.36, 0.55], [0.55, 0.5], [0.5, 0.7], [0.7, 0.86]]),
    qushi: () => candleScene([[0.14, 0.24], [0.24, 0.2], [0.2, 0.34], [0.34, 0.3], [0.3, 0.46], [0.46, 0.42], [0.42, 0.58], [0.58, 0.54], [0.54, 0.7], [0.7, 0.84]]),
    ditian: () => candleScene([[0.86, 0.62], [0.62, 0.38], [0.38, 0.14], [0.14, 0.88]]),
    zhuigao: () => candleScene([[0.14, 0.34], [0.34, 0.55], [0.55, 0.76], [0.76, 0.88], [0.88, 0.78]], '<path d="M262 22 V52 M262 24 L282 29 L262 34" stroke="#ffd454" stroke-width="3" fill="none"/>'),
    chaodi: () => candleScene([[0.86, 0.7], [0.7, 0.55], [0.55, 0.4], [0.4, 0.25], [0.25, 0.14]], '<path d="M268 130 L292 158 M292 138 V158 H272" stroke="#ff8f98" stroke-width="3.4" fill="none"/>'),
    shouyin: () => candleScene([[0.15, 0.35], [0.35, 0.55], [0.55, 0.72], [0.72, 0.6], [0.58, 0.86]]),
    longhuitou: () => candleScene([[0.12, 0.3], [0.3, 0.5], [0.5, 0.68], [0.68, 0.55], [0.55, 0.46], [0.46, 0.62], [0.62, 0.84]]),
    ruozhuanqiang: () => candleScene([[0.4, 0.34], [0.34, 0.38], [0.38, 0.3], [0.3, 0.52], [0.52, 0.74], [0.74, 0.9]]),
    fenqi: () => candleScene([[0.14, 0.32], [0.32, 0.5], [0.5, 0.42], [0.42, 0.56], [0.56, 0.48], [0.48, 0.7], [0.7, 0.88]]),
    kongzhong: () => candleScene([[0.1, 0.28], [0.28, 0.48], [0.48, 0.62], [0.62, 0.6], [0.6, 0.64], [0.64, 0.62], [0.62, 0.8], [0.8, 0.92]]),
    laoyatou: () => candleScene([[0.14, 0.3], [0.3, 0.52], [0.52, 0.66], [0.66, 0.5], [0.5, 0.4], [0.4, 0.52], [0.52, 0.6]]),
    xianren: () => candleScene([[0.2, 0.34], [0.34, 0.48], [0.55, 0.5], [0.5, 0.62], [0.62, 0.78]], '<line x1="162" y1="24" x2="162" y2="91" stroke="#e63a46" stroke-width="2.4"/>'),
    huimaqiang: () => candleScene([[0.12, 0.34], [0.34, 0.4], [0.4, 0.33], [0.33, 0.3], [0.3, 0.48], [0.48, 0.68]]),
  };
  return (M[key] || M.stairs)();
}

// —— 战法：沙盘推演盘（形态图嵌在描金推演板上，立于底座） ——
function sandTableSVG(diagramKey) {
  const scene = svgInner(diagramSVG(diagramKey));
  return `<svg viewBox="0 0 320 300" xmlns="http://www.w3.org/2000/svg" role="img">
  <defs>
    <radialGradient id="stFloor" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#000" stop-opacity="0.58"/><stop offset="100%" stop-color="#000" stop-opacity="0"/></radialGradient>
  </defs>
  <ellipse cx="160" cy="272" rx="112" ry="10" fill="url(#stFloor)"/>
  <rect x="86" y="216" width="13" height="12" fill="#141519"/>
  <rect x="221" y="216" width="13" height="12" fill="#141519"/>
  <rect x="42" y="26" width="236" height="198" rx="9" fill="#0a0c10"/>
  <rect x="42" y="26" width="236" height="198" rx="9" fill="none" stroke="#c9a44e" stroke-width="2.2"/>
  <rect x="50" y="34" width="220" height="182" rx="6" fill="none" stroke="#c9a44e" stroke-opacity="0.32"/>
  <g transform="translate(56,45) scale(0.65)">${scene}</g>
  <polyline points="70,200 106,200 106,187 142,187 142,174 178,174 178,161 214,161 214,148 250,148" fill="none" stroke="#e9c766" stroke-width="2.4" stroke-linejoin="round"/>
  <g fill="#e9c766"><circle cx="106" cy="187" r="2.6"/><circle cx="142" cy="174" r="2.6"/><circle cx="178" cy="161" r="2.6"/><circle cx="214" cy="148" r="2.6"/></g>
  <polygon points="56,240 264,240 246,226 74,226" fill="#2b2e36"/>
  <polygon points="56,240 264,240 246,226 74,226" fill="none" stroke="#c9a44e" stroke-opacity="0.4"/>
  <rect x="54" y="240" width="212" height="26" fill="#241207"/>
  <rect x="54" y="240" width="212" height="26" fill="none" stroke="#000" stroke-opacity="0.5"/>
  <rect x="54" y="240" width="212" height="2" fill="#e9c766" opacity="0.5"/>
  <text x="160" y="257" text-anchor="middle" font-size="11.5" letter-spacing="6" fill="#c9a44e">形 态 推 演</text>
</svg>`;
}

/* ---- 熊猫头表情包（用户特批例外：梗图本体按原样子还原） ---- */
function pandaSVG(key) {
  const head = (extra = '') =>
    `<circle cx="52" cy="36" r="19" fill="#222"/><circle cx="148" cy="36" r="19" fill="#222"/>` +
    `<ellipse cx="100" cy="90" rx="63" ry="54" fill="#fff" stroke="#222" stroke-width="3.5"/>` +
    `<ellipse cx="77" cy="82" rx="11" ry="16" fill="#222" transform="rotate(-14 77 82)"/>` +
    `<ellipse cx="123" cy="82" rx="11" ry="16" fill="#222" transform="rotate(14 123 82)"/>` +
    `<circle cx="78" cy="79" r="3.4" fill="#fff"/><circle cx="122" cy="79" r="3.4" fill="#fff"/>` +
    `<ellipse cx="100" cy="104" rx="6.5" ry="4.4" fill="#222"/>` + extra;
  const wrap = (inner) => `<svg viewBox="0 0 200 170" xmlns="http://www.w3.org/2000/svg" role="img"><rect width="200" height="170" fill="#131a12"/>${inner}</svg>`;
  const M = {
    liulei: () => wrap(head('<path d="M63 100 q-4 12 0 16 q4 -4 0 -16" fill="#57b6ff"/><path d="M137 100 q-4 12 0 16 q4 -4 0 -16" fill="#57b6ff"/><path d="M98 116 q2 4 4 0" stroke="#222" stroke-width="2.6" fill="none"/>') +
      '<path d="M52 146 h96 l-9 18 h-78 Z" fill="#b03a48"/><rect x="48" y="140" width="104" height="7" rx="3" fill="#d85763"/>'),
    wulian: () => wrap(head('') +
      '<ellipse cx="66" cy="112" rx="21" ry="25" fill="#fff" stroke="#222" stroke-width="3.5" transform="rotate(18 66 112)"/>' +
      '<ellipse cx="134" cy="112" rx="21" ry="25" fill="#fff" stroke="#222" stroke-width="3.5" transform="rotate(-18 134 112)"/>' +
      '<path d="M58 96 v14 M74 94 v14 M126 94 v14 M142 96 v14" stroke="#222" stroke-width="2.4"/>'),
    jiucai: () => wrap(
      '<path d="M100 84 C82 50 66 34 44 24 C58 54 76 72 96 82 Z" fill="#37b24d"/>' +
      '<path d="M104 82 C108 46 120 28 140 16 C136 48 124 68 108 82 Z" fill="#2f9e44"/>' +
      '<path d="M100 84 C96 56 98 38 108 22 C114 48 110 68 104 84 Z" fill="#51cf66"/>' +
      '<rect x="86" y="80" width="28" height="66" rx="12" fill="#eef7df" stroke="#3d8b4f" stroke-width="3"/>' +
      '<circle cx="94" cy="106" r="2.6" fill="#222"/><circle cx="106" cy="106" r="2.6" fill="#222"/>' +
      '<path d="M94 118 q6 5 12 0" stroke="#222" stroke-width="2.4" fill="none"/>' +
      '<path d="M150 8 C172 12 182 26 180 42 C166 32 156 20 150 8 Z" fill="#c0c6cc"/><path d="M150 10 L132 34" stroke="#8a5a2a" stroke-width="5" stroke-linecap="round"/>'),
    lvle: () => wrap('<polyline points="30,26 58,40 84,20 112,36 140,16 170,30" fill="none" stroke="#19a05a" stroke-width="5" stroke-linejoin="round"/>' +
      '<rect x="50" y="30" width="9" height="14" fill="#19a05a"/><rect x="104" y="24" width="9" height="15" fill="#19a05a"/><rect x="146" y="12" width="9" height="13" fill="#19a05a"/>' + head('')),
    baodatui: () => wrap(
      '<rect x="118" y="8" width="36" height="112" rx="15" fill="#3a4a63"/><ellipse cx="136" cy="126" rx="24" ry="9" fill="#222"/>' +
      '<circle cx="38" cy="66" r="13" fill="#222"/><circle cx="86" cy="62" r="13" fill="#222"/>' +
      '<ellipse cx="62" cy="98" rx="42" ry="38" fill="#fff" stroke="#222" stroke-width="3.5"/>' +
      '<ellipse cx="47" cy="92" rx="7.5" ry="11" fill="#222" transform="rotate(-14 47 92)"/><ellipse cx="77" cy="92" rx="7.5" ry="11" fill="#222" transform="rotate(14 77 92)"/>' +
      '<circle cx="48" cy="89" r="2.4" fill="#fff"/><circle cx="76" cy="89" r="2.4" fill="#fff"/>' +
      '<path d="M92 96 C106 92 114 88 120 78" stroke="#222" stroke-width="6" fill="none" stroke-linecap="round"/>' +
      '<path d="M94 116 C108 114 116 110 122 102" stroke="#222" stroke-width="6" fill="none" stroke-linecap="round"/>'),
  };
  return (M[key] || M.wulian)();
}

/* ================= 卡定义组装 ================= */
const MEDAL_CHAR = {
  'youzi-1': '赵', 'youzi-2': '养', 'youzi-3': '陈', 'youzi-4': '新', 'youzi-5': '方',
  'youzi-6': '鳄', 'youzi-7': '桑', 'youzi-8': '孙', 'youzi-9': '拉', 'youzi-10': '佛',
  'youzi-11': '成', 'egg-chuiniu': '牛',
  'youzi-12': '章', 'youzi-13': '翔', 'youzi-14': '欢', 'youzi-15': '呼', 'youzi-16': '葛',
  'youzi-17': '六', 'youzi-18': '林', 'youzi-19': '屠',
};
const PACK_NAME = Object.fromEntries(PACKS.map((p) => [p.id, p.name]));

/* ?v=6 分层主体：六类主体各自是「立在画窗台面上的实体物件」，画窗场景由卡面 CSS 按 kind 着色，
   主体 SVG 透明底（除妖股 K 线与战法沙盘自带板面），投影/倒影由卡面层承担 */
const SCENE_PATTERN = { yaogu: 'kline', youzi: 'guilloche', egg: 'guilloche', lianghua: 'grid', zhanfa: 'steps', heihua: 'wave', yulu: 'quote' };

/* ?v=7 妖股 K 线清理（对齐样卡图表）：数据 SVG 自带红色半透明底衬 + 红色虚线边框，
   在墨蓝黑画窗上又脏又抢眼——全部剥掉，换样卡同款细金虚线框 + 蜡烛渐变（涨红跌绿纵向渐变）
   + 底部地面光晕；网格线与起止价标注保留（与样卡一致）。 */
function cleanChartSVG(raw) {
  let s = String(raw || '');
  // 剥数据自带的不透明底板（蜡烛要直接浮在画窗场景上，同样卡）
  s = s.replace(/<rect x="0" y="0" width="320" height="196" fill="#0d1117"\/>/, '');
  // 剥红色底衬与红色虚线边框（两种已知形态：fill-opacity .10 的实心衬 + dasharray 的描边框）
  s = s.replace(/<rect[^>]*fill="#e63a46" fill-opacity="0\.10"\/>/, '');
  s = s.replace(/<rect[^>]*stroke="#e63a46"[^>]*stroke-dasharray="3 3"\/>/,
    '<rect x="8" y="12" width="272" height="168" fill="none" stroke="#ffb340" stroke-opacity="0.20" stroke-dasharray="3 3"/>');
  // 注入渐变定义（插在第一个元素之前，保证 defs 在引用前）
  const defs = '<defs>' +
    '<linearGradient id="cgUp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7a5c"/><stop offset="0.45" stop-color="#f0443a"/><stop offset="1" stop-color="#c22333"/></linearGradient>' +
    '<linearGradient id="cgDn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3ddc84"/><stop offset="1" stop-color="#0f7a44"/></linearGradient>' +
    '</defs>';
  s = s.replace(/(<svg[^>]*>)/, '$1' + defs);
  // 蜡烛实体填充换渐变（影线 stroke 保持原色；此时红色填充只剩蜡烛实体与个别标注点）
  s = s.replace(/fill="#e63a46"/g, 'fill="url(#cgUp)"');
  s = s.replace(/fill="#19a05a"/g, 'fill="url(#cgDn)"');
  // 底部地面光晕（垫在蜡烛之下、网格之上：插在虚线框之后）
  s = s.replace(/(stroke-dasharray="3 3"\/>)/, '$1<ellipse cx="150" cy="180" rx="128" ry="6" fill="#ffb340" opacity="0.10"/>');
  return s;
}
function artFor(c) {
  switch (c.kind) {
    // 妖股 K 线：清理数据自带红衬/红框后，蜡烛直接浮在画窗墨蓝黑场景上（同样卡）
    case 'yaogu': return { svg: cleanChartSVG(c.chart), vb: '0 0 320 196', fit: 'contain' };
    case 'youzi': return { svg: medallionSVG(MEDAL_CHAR[c.id] || c.name[0], '江 湖 传 说', '席 位 · 传 说'), vb: '0 0 320 300', fit: 'contain' };
    case 'egg':
      return c.id === 'egg-lidaxiao'
        ? { svg: diamondSVG(), vb: '0 0 320 300', fit: 'contain' }
        : { svg: medallionSVG('牛', '抖 音 名 场 面', '段 子 · 本 人'), vb: '0 0 320 300', fit: 'contain' };
    case 'lianghua': return { svg: barsSVG(c.id), vb: '0 0 320 300', fit: 'contain' };
    case 'zhanfa': return { svg: sandTableSVG(c.diagram), vb: '0 0 320 300', fit: 'contain' };
    case 'heihua': return { svg: signSVG(c.name, c.name === '关灯吃面'), vb: '0 0 320 300', fit: 'contain' };
    case 'yulu':
      // ?v=7：熊猫头三张（流泪吃面/捂脸/抱大腿）改用真实梗图风格图（panda-art.js，AI 生成），
      // 满幅进画窗；其余熊猫头形态卡（韭菜自画像/绿了绿了）仍用程序场景图，但同样满幅呈现，
      // 不再走拍立得白边+胶带（photoSVG 退役）。呈现方式由 CARD_POOL 的 pandaPhoto 字段决定。
      return c.form === 'panda'
        ? { svg: PANDA_ART[c.panda] ? '' : pandaSVG(c.panda), vb: '0 0 320 300', fit: 'cover', photo: PANDA_ART[c.panda] || null }
        : { svg: tabletSVG(c.quote), vb: '0 0 320 300', fit: 'contain' };
    default: return { svg: signSVG(c.name, false), vb: '0 0 320 300', fit: 'contain' };
  }
}

/* 量化规模拆分：「800亿-900亿元（2026年一季度末口径）」→ 数字段独占英雄行、口径段另行小字
   （整串塞英雄行会在扇形小卡上溢出裁切，真机验收第 6 项） */
export function splitAum(aum) {
  const raw = String(aum || '');
  const m = raw.match(/^(.*?)(?:（(.+)）)?$/);
  return { num: (m && m[1]) || raw, note: (m && m[2]) || '' };
}

function tagTrait(c) {
  switch (c.kind) {
    // 妖股标题行不再挂「×N」倍数丸：倍数只在英雄数字处以「涨幅 N 倍」直白呈现（验收第 5 项）
    case 'yaogu': return { tag: '', trait: c.comment || '' };
    case 'youzi': return { tag: c.style || '', trait: c.bio || '' };
    case 'egg': return { tag: '隐藏彩蛋', trait: c.bio || '' };
    case 'lianghua': return { tag: splitAum(c.aum).num, trait: c.highlight || c.strategy || '' };
    case 'zhanfa': return { tag: c.tag || '战法', trait: `「${c.koujue}」` };
    case 'heihua': return { tag: '黑话词条', trait: c.meaning || '' };
    case 'yulu': return { tag: c.form === 'panda' ? '表情包' : '原声语录', trait: c.quote || '' };
    default: return { tag: '', trait: '' };
  }
}

/* 卡面核心字段（用户定稿：介绍段落一律撤下卡面，只留核心字段；完整文字走「详细介绍」浮层）
   hero = 英雄数字（妖股倍数半骑画窗 / 量化规模）；faceMain/faceSub = 数据区主/副行 */
function faceFields(c) {
  switch (c.kind) {
    case 'yaogu':
      return {
        code: c.code || '',
        // 英雄数字通俗化（验收第 5 项）：不用「×N」符号写法，改「涨幅 N 倍」直白格式；
        // hero 存纯文本（保存卡图 canvas 绘制用），heroHtml 给 DOM 卡面做字阶分化（数字保持英雄字阶，「涨幅/倍」小字）
        hero: `涨幅 ${c.multiple} 倍`,
        // ?v=7 样卡英雄结构：涨幅（小标签）+ 数字（英雄字阶）+ 倍（单位），CSS 类与样卡一一对应
        heroHtml: `<span class="hero-lbl">涨幅</span><span class="hero-big">${c.multiple}</span><span class="hero-unit">倍</span>`,
        heroSm: false,
        // ?v=7 信息板对齐样卡三行：区间（主行）/ 题材（副行）/ 收盘价（标签+值分列行）
        faceMain: c.intervalText || '',
        faceExtra: c.theme || '',
        faceSub: '',
        faceSubLabel: '收盘价',
        faceSubValue: `${c.lowClose} → ${c.highClose}`,
      };
    case 'youzi':
    case 'egg':
      return { code: '', hero: '', heroSm: false, faceMain: c.record || '', faceSub: [c.seats, c.style].filter(Boolean).join(' · ') };
    case 'lianghua': {
      // 规模数字独占英雄行、口径另起一行小字（heroNote），扇形小卡不再溢出（验收第 6 项）
      const aum = splitAum(c.aum);
      // 卡面口径行只放 aum 括号内的短口径（如「2024年口径」）；c.aumNote 是来源出处长句，
      // 只进详细介绍的「规模口径」行——兜底上卡面会在扇形小卡上溢出裁切
      return { code: '', hero: aum.num, heroNote: aum.note || '', heroSm: true, faceMain: `成立 ${c.founded || '—'}`, faceSub: c.strategy || c.highlight || '' };
    }
    case 'zhanfa':
      return { code: '', hero: '', heroSm: false, faceMain: c.koujue ? `「${c.koujue}」` : '', faceSub: c.related ? `关联形态 · ${c.related}` : '' };
    case 'heihua':
      return { code: '', hero: '', heroSm: false, faceMain: c.meaning || '', faceSub: '' };
    case 'yulu':
      return c.form === 'panda'
        ? { code: '', hero: '', heroSm: false, faceMain: c.quote || '', faceSub: c.source || '' }
        : { code: '', hero: '', heroSm: false, faceMain: c.source || '', faceSub: '' };
    default:
      return { code: '', hero: '', heroSm: false, faceMain: '', faceSub: '' };
  }
}

/* ================= 卡背（A股专属重做，设计简报要素 6） =================
   深酒红底 + 双色菱形织纹（CSS）+ 玑镂玫瑰花结（摆线方程自研生成）+ 中央 K 线烛台徽记，无文字 */
function gcd2(a, b) { return b ? gcd2(b, a % b) : a; }
function hypoPoints(R, r, d, cx, cy, scale, rotDeg) {
  const revs = r / gcd2(R, r);
  const total = Math.PI * 2 * revs;
  const steps = Math.min(1100, Math.max(240, Math.round(revs * 160)));
  const rot = (rotDeg * Math.PI) / 180;
  const cosR = Math.cos(rot), sinR = Math.sin(rot);
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * total;
    const x = (R - r) * Math.cos(t) + d * Math.cos(((R - r) / r) * t);
    const y = (R - r) * Math.sin(t) - d * Math.sin(((R - r) / r) * t);
    pts.push(`${(cx + (x * cosR - y * sinR) * scale).toFixed(1)},${(cy + (x * sinR + y * cosR) * scale).toFixed(1)}`);
  }
  return pts.join(' ');
}
function epiPoints(R, r, d, cx, cy, scale, rotDeg) {
  const revs = r / gcd2(R + r, r);
  const total = Math.PI * 2 * revs;
  const steps = Math.min(900, Math.max(240, Math.round(revs * 160)));
  const rot = (rotDeg * Math.PI) / 180;
  const cosR = Math.cos(rot), sinR = Math.sin(rot);
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * total;
    const x = (R + r) * Math.cos(t) - d * Math.cos(((R + r) / r) * t);
    const y = (R + r) * Math.sin(t) - d * Math.sin(((R + r) / r) * t);
    pts.push(`${(cx + (x * cosR - y * sinR) * scale).toFixed(1)},${(cy + (x * sinR + y * cosR) * scale).toFixed(1)}`);
  }
  return pts.join(' ');
}

export function cardBackSVG() {
  // ?v=8 卡背 A 案「纪念章」（用户选定，源图 mockups/back-A.svg 图层拆解）：
  // 金色 bevel 框环 + 酒红场面 + 红金双色菱格纹 + 玑镂花结 + 烛台纪念章 + 斜向柔光。
  // 卡边厚度由 .card-edge 三层（A 案灰阶）承担，本 SVG 只画背板面。
  const cx = 50, cy = 70;
  const candle = (x, top, bot, bodyTop, bodyBot, grad) =>
    `<line x1="${x}" y1="${top}" x2="${x}" y2="${bot}" stroke="url(#${grad})" stroke-width="1.1"/>` +
    `<rect x="${x - 2.4}" y="${bodyTop}" width="4.8" height="${bodyBot - bodyTop}" fill="url(#${grad})"/>`;
  const medallion =
    `<circle cx="${cx}" cy="${cy}" r="18.2" fill="none" stroke="url(#baGoldLin)" stroke-width="1.6"/>` +
    `<circle cx="${cx}" cy="${cy}" r="16.4" fill="url(#baDisc)"/>` +
    `<circle cx="${cx}" cy="${cy}" r="13.4" fill="none" stroke="#d8b36a" stroke-opacity="0.5" stroke-width="0.45"/>` +
    candle(cx - 6.6, cy - 3.4, cy + 5.2, cy - 1.8, cy + 3.4, 'baCndG') +
    candle(cx, cy - 7.8, cy + 3.2, cy - 6.0, cy + 1.2, 'baCndR') +
    candle(cx + 6.6, cy - 5.4, cy + 6.4, cy - 3.6, cy + 4.6, 'baCndR') +
    `<polyline points="${cx - 9.4},${cy + 7.0} ${cx - 3},${cy + 4.6} ${cx + 3},${cy + 1.9} ${cx + 9.4},${cy - 1.7}" fill="none" stroke="#e8c987" stroke-width="1.05" stroke-linecap="round"/>`;
  return (
    `<svg class="card-back-guilloche" viewBox="0 0 100 140" aria-hidden="true" data-back="A">` +
    `<defs>` +
    `<linearGradient id="baBezel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d98b"/><stop offset=".26" stop-color="#c39a3d"/><stop offset=".5" stop-color="#6e4f10"/><stop offset=".74" stop-color="#dcb95e"/><stop offset="1" stop-color="#8a5f13"/></linearGradient>` +
    `<linearGradient id="baGoldLin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7e08a"/><stop offset=".28" stop-color="#d9b45c"/><stop offset=".52" stop-color="#96702a"/><stop offset=".76" stop-color="#e9c766"/><stop offset="1" stop-color="#8a5f13"/></linearGradient>` +
    `<linearGradient id="baField" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#3d1018"/><stop offset=".54" stop-color="#220810"/><stop offset="1" stop-color="#170509"/></linearGradient>` +
    `<radialGradient id="baDisc" cx=".38" cy=".3" r="1"><stop offset="0" stop-color="#5c1620"/><stop offset=".6" stop-color="#3a0d15"/><stop offset="1" stop-color="#24060c"/></radialGradient>` +
    `<linearGradient id="baCndR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e05252"/><stop offset="1" stop-color="#a12626"/></linearGradient>` +
    `<linearGradient id="baCndG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3cb87e"/><stop offset="1" stop-color="#1f7a4e"/></linearGradient>` +
    `<linearGradient id="baSheen" x1="0" y1="0" x2="1" y2="0" gradientTransform="rotate(16 .5 .5)"><stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset=".42" stop-color="#ffffff" stop-opacity=".05"/><stop offset=".52" stop-color="#fff4d6" stop-opacity=".13"/><stop offset=".62" stop-color="#ffffff" stop-opacity=".045"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>` +
    `<pattern id="baLat" width="4.6" height="4.6" patternUnits="userSpaceOnUse">` +
    `<path d="M-1.2 1.2 L1.2 -1.2 M0 4.6 L4.6 0 M3.4 5.8 L5.8 3.4" stroke="#e8c987" stroke-width="0.15" stroke-opacity="0.5" fill="none"/>` +
    `<path d="M-1.2 3.4 L1.2 5.8 M0 0 L4.6 4.6 M3.4 -1.2 L5.8 1.2" stroke="#ff826e" stroke-width="0.15" stroke-opacity="0.42" fill="none"/>` +
    `</pattern>` +
    `</defs>` +
    `<rect x="0" y="0" width="100" height="140" rx="5" fill="url(#baBezel)"/>` +
    `<rect x="0.9" y="0.9" width="98.2" height="138.2" rx="4.4" fill="none" stroke="#ffffff" stroke-opacity="0.4" stroke-width="0.35"/>` +
    `<rect x="2.4" y="2.4" width="95.2" height="135.2" rx="3.6" fill="url(#baField)"/>` +
    `<rect x="2.4" y="2.4" width="95.2" height="135.2" rx="3.6" fill="url(#baLat)"/>` +
    `<polyline points="${hypoPoints(100, 30, 62, cx, cy, 0.295, 0)}" fill="none" stroke="#d8b36a" stroke-opacity="0.62" stroke-width="0.52"/>` +
    `<polyline points="${hypoPoints(100, 36, 58, cx, cy, 0.315, 24)}" fill="none" stroke="#b98c46" stroke-opacity="0.52" stroke-width="0.46"/>` +
    `<polyline points="${epiPoints(60, 24, 40, cx, cy, 0.30, 8)}" fill="none" stroke="#eed9a0" stroke-opacity="0.46" stroke-width="0.44"/>` +
    medallion +
    `<rect x="2.4" y="2.4" width="95.2" height="135.2" rx="3.6" fill="url(#baSheen)"/>` +
    `</svg>`
  );
}

function detailLines(c) {
  const rows = [];
  const row = (k, v) => { if (v) rows.push([k, String(v)]); };
  row('稀有度', `${c.tier} ${{ UR: '★★★★★', SSR: '★★★★', SR: '★★★', R: '★★', N: '★' }[c.tier]}`);
  row('所属卡包', PACK_NAME[c.pack]);
  if (c.kind === 'yaogu') { row('代码', c.code); row('涨幅', `${c.multiple} 倍（${c.lowClose} → ${c.highClose}）`); row('区间', c.intervalText); row('题材', c.theme); row('点评', c.comment); row('备注', c.note); }
  if (c.kind === 'youzi' || c.kind === 'egg') { row('风格', c.style); row('席位', c.seats); row('战绩', (c.record || '') + (c.recordLabel ? `（${c.recordLabel}）` : '')); row('简介', c.bio); row('备注', c.note); }
  if (c.kind === 'lianghua') { row('全称', c.fullName); row('成立', c.founded); row('管理规模', c.aum); row('规模口径', c.aumNote); row('策略', c.strategy); row('看点', c.highlight); }
  if (c.kind === 'zhanfa') { row('口诀', c.koujue); (c.points || []).forEach((p, i) => row(`要点${i + 1}`, p)); row('风险', c.risk); row('关联', c.related); }
  if (c.kind === 'heihua') { row('释义', c.meaning); row('出处', c.origin); row('例句', c.example); }
  if (c.kind === 'yulu') { row('原话', c.quote); row('出处', c.source); }
  return rows;
}

export const CARD_POOL = CARDS.map((c) => {
  const rarity = RARITY_KEY[c.tier];
  const t = TIER_STYLE[rarity];
  const art = artFor(c);
  const { tag, trait } = tagTrait(c);
  const face = faceFields(c);
  const fullArtImage = art.photo || svgUri(art.svg);
  return {
    id: c.id,
    serial: c.serial,
    name: c.name,
    kind: c.kind,
    code: face.code,
    hero: face.hero,
    heroHtml: face.heroHtml || '',
    heroNote: face.heroNote || '',
    heroSm: face.heroSm,
    faceMain: face.faceMain,
    faceSub: face.faceSub,
    faceExtra: face.faceExtra || '',
    faceSubLabel: face.faceSubLabel || '',
    faceSubValue: face.faceSubValue || '',
    // 熊猫头卡：满幅照片进画窗（真实梗图或程序场景图），卡面走 .win-photo 呈现
    pandaPhoto: c.form === 'panda' ? fullArtImage : null,
    tag,
    trait,
    intro: trait,
    year: '',
    packId: c.pack,
    packName: PACK_NAME[c.pack],
    tierLabel: c.tier,
    egg: c.egg === true,
    rarity,
    rarityMark: TIER_MARK[rarity],
    rarityLabel: TIER_LABEL[rarity],
    frameBg: t.frameBg,
    plaqueBg: t.plaqueBg,
    textColor: t.textColor,
    windowBg: t.windowBg,
    edgeColor: t.edgeColor,
    windowArt: true,
    scenePattern: SCENE_PATTERN[c.kind] || 'guilloche',
    artFit: art.fit,
    artSvg: art.svg,
    artVB: art.vb,
    fullArtImage,
    detailLines: detailLines(c),
    character: { image: '', rigged: false },
    foilVariants: [],
  };
});

export const CARD_BY_ID = new Map(CARD_POOL.map((c) => [c.id, c]));
export { PACKS };
