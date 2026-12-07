// A股风云录 · 典藏卡 —— 开包引擎（基于 prism 改造版的撕包/摇包/翻卡/保底/图鉴框架重构）
// 修复落实：粒子减量与轻量闪膜、撕包金箔特效（无彩虹纸屑）、卡堆固定层级+空白点击返回、舞台布局不遮挡。
import { PACKS, CARDS } from './cards-data.js';
import { createSoundController } from './sound.js';

const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export const TIER_RANK = { N: 1, R: 2, SR: 3, SSR: 4, UR: 5 };
export const TIER_COLOR = { UR: '#ffd454', SSR: '#b18cff', SR: '#3ad8ff', R: '#8f83ff', N: '#9aa0ab' };
export const TIER_STARS = { UR: '★★★★★', SSR: '★★★★', SR: '★★★', R: '★★', N: '★' };
const SOUND_KEY = { N: 'common', R: 'rare', SR: 'holo', SSR: 'ultra', UR: 'secret' };
const WEIGHTS = { UR: 0.006, SSR: 0.04, SR: 0.16, R: 0.44, N: 0.354 };
const CARD_BY_ID = new Map(CARDS.map((c) => [c.id, c]));
const PACK_BY_ID = new Map(PACKS.map((p) => [p.id, p]));
const TOTAL_CARDS = CARDS.length;

const sound = createSoundController();

/* ================= SVG 美术：游资徽记 / 战法形态图 / 表情包神还原 ================= */
function emblemSVG(key, color) {
  const P = {
    flag: '<path d="M32 88 V14"/><path d="M32 16 L80 24 L32 38 Z" fill="' + color + '" fill-opacity="0.25"/><path d="M50 24 l2.2 4.4 4.8.7 -3.5 3.4.8 4.8 -4.3-2.3 -4.3 2.3.8-4.8 -3.5-3.4 4.8-.7 Z" fill="' + color + '"/>',
    book: '<path d="M50 26 C38 16 22 15 14 20 V78 C22 73 38 73 50 83 C62 73 78 73 86 78 V20 C78 15 62 16 50 26 Z"/><path d="M50 26 V83"/>',
    flame: '<path d="M50 10 C59 25 73 33 73 55 A23 23 0 1 1 27 55 C27 39 42 28 50 10 Z"/><path d="M50 44 C55 52 60 56 60 65 A10 10 0 1 1 40 65 C40 57 46 51 50 44 Z" fill="' + color + '" fill-opacity="0.3"/>',
    wave: '<path d="M8 38 C24 20 36 20 50 38 C64 56 76 56 92 38"/><path d="M8 62 C24 44 36 44 50 62 C64 80 76 80 92 62"/>',
    shield: '<path d="M50 10 L84 21 V50 C84 73 69 85 50 92 C31 85 16 73 16 50 V21 Z"/><path d="M50 28 V68"/><path d="M38 40 H62"/>',
    claw: '<path d="M26 80 C20 54 28 32 44 20"/><path d="M50 82 C46 56 52 36 66 26"/><path d="M72 78 C70 58 76 42 88 34"/>',
    road: '<rect x="28" y="12" width="44" height="58" rx="7"/><path d="M50 20 V62" stroke-dasharray="6 6"/><path d="M22 84 H78"/>',
    sun: '<circle cx="50" cy="50" r="16"/><path d="M50 14 V24 M50 76 V86 M14 50 H24 M76 50 H86 M25 25 L32 32 M68 68 L75 75 M75 25 L68 32 M32 68 L25 75"/>',
    pagoda: '<path d="M36 32 H64 M30 46 H70 M26 62 H74"/><path d="M50 14 V26"/><path d="M41 32 L59 32 L55 45 L45 45 Z"/><path d="M38 46 L62 46 L58 61 L42 61 Z"/><path d="M34 62 L66 62 L62 80 L38 80 Z"/><path d="M24 84 H76"/>',
    lotus: '<path d="M50 80 C40 63 40 47 50 34 C60 47 60 63 50 80 Z"/><path d="M50 80 C31 72 23 58 25 42 C39 46 48 59 50 80 Z"/><path d="M50 80 C69 72 77 58 75 42 C61 46 52 59 50 80 Z"/>',
    bamboo: '<path d="M38 88 V22 M62 88 V30"/><path d="M30 40 H46 M30 62 H46 M54 52 H70 M54 74 H70"/><path d="M38 22 C28 12 18 12 12 16 C18 24 28 26 38 22 Z" fill="' + color + '" fill-opacity="0.3"/><path d="M62 30 C72 20 82 20 88 24 C82 32 72 34 62 30 Z" fill="' + color + '" fill-opacity="0.3"/>',
    diamond: '<path d="M35 14 H65 L84 38 L50 88 L16 38 Z"/><path d="M16 38 H84 M50 88 L37 38 L50 14 L63 38 L50 88"/>',
    bull: '<path d="M24 34 C12 22 16 8 30 8 C26 16 28 22 34 26"/><path d="M76 34 C88 22 84 8 70 8 C74 16 72 22 66 26"/><path d="M34 32 H66 V58 C66 72 58 80 50 80 C42 80 34 72 34 58 Z"/><circle cx="42" cy="52" r="2.6" fill="' + color + '"/><circle cx="58" cy="52" r="2.6" fill="' + color + '"/><circle cx="50" cy="70" r="5"/>',
  };
  return `<svg class="art-emblem" viewBox="0 0 100 100" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[key] || P.flag}</svg>`;
}

function candleScene(candles, extras = '') {
  const W = 320, H = 196, padL = 18, padR = 14, padT = 16, padB = 14;
  const iw = W - padL - padR, ih = H - padT - padB, n = candles.length;
  const X = (i) => padL + (iw * (i + 0.5)) / n;
  const Y = (v) => padT + ih * (1 - v);
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="${W}" height="${H}" fill="#0d1117"/>`;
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
  };
  return (M[key] || M.stairs)();
}

function pandaSVG(key) {
  const head = (extra = '') =>
    `<circle cx="52" cy="36" r="19" fill="#222"/><circle cx="148" cy="36" r="19" fill="#222"/>` +
    `<ellipse cx="100" cy="90" rx="63" ry="54" fill="#fff" stroke="#222" stroke-width="3.5"/>` +
    `<ellipse cx="77" cy="82" rx="11" ry="16" fill="#222" transform="rotate(-14 77 82)"/>` +
    `<ellipse cx="123" cy="82" rx="11" ry="16" fill="#222" transform="rotate(14 123 82)"/>` +
    `<circle cx="78" cy="79" r="3.4" fill="#fff"/><circle cx="122" cy="79" r="3.4" fill="#fff"/>` +
    `<ellipse cx="100" cy="104" rx="6.5" ry="4.4" fill="#222"/>` + extra;
  const wrap = (inner) => `<svg viewBox="0 0 200 170" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="200" height="170" fill="#131a12"/>${inner}</svg>`;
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

/* ================= 卡面渲染 ================= */
function esc(s) { return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

function artHTML(c) {
  switch (c.kind) {
    case 'yaogu': return c.chart;
    case 'youzi': case 'egg': return emblemSVG(c.emblem, TIER_COLOR[c.tier]);
    case 'lianghua': return `<span class="art-word" style="font-size:${c.name.length > 3 ? 2 : 2.7}em">${esc(c.name)}</span>`;
    case 'zhanfa': return diagramSVG(c.diagram);
    case 'heihua': return `<span class="art-word" style="font-size:${c.name.length > 5 ? 1.5 : c.name.length > 3 ? 2.1 : 3}em">${esc(c.name)}</span>`;
    case 'yulu': return c.form === 'panda' ? pandaSVG(c.panda) : `<span class="art-quote">${esc(c.quote)}</span>`;
    default: return '';
  }
}
function bodyHTML(c) {
  switch (c.kind) {
    case 'yaogu':
      return `<div class="row"><span class="big">×${c.multiple}</span></div>` +
        `<div class="row"><span class="k">题材</span><span>${esc(c.theme)}</span></div>` +
        `<div class="small">${esc(c.intervalText)} · ${c.lowClose} → ${c.highClose}</div>` +
        `<div class="small">${esc(c.comment)}</div>`;
    case 'youzi': case 'egg':
      return `<div class="row"><span class="k">风格</span><span>${esc(c.style)}</span></div>` +
        `<div class="row"><span class="k">席位</span><span class="small">${esc(c.seats)}</span></div>` +
        (c.record ? `<div class="row"><span class="k">战绩</span><span>${esc(c.record)}${c.recordLabel ? ` <span class="cf-chip warn">${esc(c.recordLabel)}</span>` : ''}</span></div>` : '') +
        `<div class="small">${esc(c.bio)}</div>`;
    case 'lianghua':
      return `<div class="row"><span class="k">规模</span><span class="big" style="font-size:1.28em">${esc(c.aum)}</span></div>` +
        `<div class="small">${esc(c.aumNote)}</div>` +
        `<div class="row"><span class="k">成立</span><span>${esc(c.founded)}</span></div>` +
        `<div class="row"><span class="k">策略</span><span class="small">${esc(c.strategy)}</span></div>`;
    case 'zhanfa':
      return `<div class="quote-line">「${esc(c.koujue)}」</div>` +
        c.points.map((p) => `<div class="small">· ${esc(p)}</div>`).join('') +
        `<div class="small" style="margin-top:0.3em">⚠ ${esc(c.risk)}</div>` +
        (c.tag ? `<div style="margin-top:0.3em"><span class="cf-chip warn">${esc(c.tag)}</span></div>` : '');
    case 'heihua':
      return `<div class="quote-line">${esc(c.meaning)}</div>` +
        `<div class="small" style="margin-top:0.25em">${esc(c.origin)}</div>` +
        `<div class="small" style="margin-top:0.25em">例：${esc(c.example)}</div>`;
    case 'yulu':
      return (c.form === 'panda' ? `<div class="quote-line">「${esc(c.quote)}」</div>` : '') +
        `<div class="small">出处：${esc(c.source)}</div>`;
    default: return '';
  }
}
function cardFaceHTML(c) {
  const artCls = c.kind === 'lianghua' ? 'cf-art tech' : 'cf-art';
  return `<div class="card-face">
    <div class="cf-top"><span class="cf-serial">${esc(c.serial)}</span><span class="cf-tier">${c.tier} ${TIER_STARS[c.tier]}</span></div>
    <div class="${artCls}">${artHTML(c)}</div>
    <div class="cf-name">${esc(c.name)}${c.kind === 'yaogu' ? `<span class="cf-code">${esc(c.code)}</span>` : ''}${c.egg ? '<span class="cf-egg">隐藏彩蛋</span>' : ''}</div>
    <div class="cf-body">${bodyHTML(c)}</div>
    <div class="cf-shine"></div>
  </div><i class="foil-frame"></i>`;
}
function cardBackHTML() {
  return `<div class="card-back"><span class="cb-logo">A股风云录</span><span class="cb-sub">典 藏 卡</span><span class="cb-disc">典藏娱乐 · 公开资料整理<br>不构成投资建议</span></div>`;
}
function cardEl(c, extraCls = '') {
  const el = document.createElement('div');
  el.className = `card tier-${c.tier} ${extraCls}`;
  el.style.setProperty('--tierc', TIER_COLOR[c.tier]);
  el.innerHTML = cardFaceHTML(c);
  return el;
}
function detailHTML(c) {
  const rows = [];
  const row = (k, v) => { if (v) rows.push(`<div><span style="color:var(--muted)">${k}：</span>${esc(v)}</div>`); };
  row('稀有度', `${c.tier} ${TIER_STARS[c.tier]}`);
  row('所属卡包', PACK_BY_ID.get(c.pack)?.name);
  if (c.kind === 'yaogu') { row('代码', c.code); row('涨幅', `×${c.multiple}（${c.lowClose} → ${c.highClose}）`); row('区间', c.intervalText); row('题材', c.theme); row('点评', c.comment); row('备注', c.note); }
  if (c.kind === 'youzi' || c.kind === 'egg') { row('风格', c.style); row('席位', c.seats); row('战绩', c.record + (c.recordLabel ? `（${c.recordLabel}）` : '')); row('简介', c.bio); row('备注', c.note); }
  if (c.kind === 'lianghua') { row('全称', c.fullName); row('成立', c.founded); row('管理规模', c.aum); row('规模口径', c.aumNote); row('策略', c.strategy); row('看点', c.highlight); }
  if (c.kind === 'zhanfa') { row('口诀', c.koujue); (c.points || []).forEach((p, i) => row(`要点${i + 1}`, p)); row('风险', c.risk); row('关联', c.related); }
  if (c.kind === 'heihua') { row('释义', c.meaning); row('出处', c.origin); row('例句', c.example); }
  if (c.kind === 'yulu') { row('原话', c.quote); row('出处', c.source); }
  return `<h3>${esc(c.name)} <span style="color:${TIER_COLOR[c.tier]};font-size:13px">${c.tier}</span></h3>` +
    rows.join('') + `<div class="small" style="margin-top:6px">典藏娱乐 · 公开资料整理 · 不构成投资建议</div>`;
}

/* ================= 存档 ================= */
const STORAGE_KEY = 'asharePack.v1.state';
function emptyState() {
  const packs = {};
  for (const p of PACKS) packs[p.id] = { inv: 3, opened: 0, sinceSR: 0, sinceSSR: 0 };
  return { v: 1, packs, owned: {}, history: [], totalOpened: 0 };
}
function loadState() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (raw && raw.v === 1 && raw.packs && raw.owned) {
      const base = emptyState();
      for (const p of PACKS) if (raw.packs[p.id]) Object.assign(base.packs[p.id], raw.packs[p.id]);
      base.owned = raw.owned || {}; base.history = raw.history || []; base.totalOpened = raw.totalOpened || 0;
      return base;
    }
  } catch {}
  return emptyState();
}
let state = loadState();
function save() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {} }
const ownedCount = (id) => state.owned[id] || 0;
const ownedKinds = () => CARDS.filter((c) => ownedCount(c.id) > 0).length;

/* ================= 抽卡（权重 + 按包保底 + 彩蛋） ================= */
function rollTier(availTiers) {
  let sum = 0; for (const t of availTiers) sum += WEIGHTS[t];
  let r = Math.random() * sum;
  for (const t of availTiers) { r -= WEIGHTS[t]; if (r <= 0) return t; }
  return availTiers[availTiers.length - 1];
}
function rollPack(packId) {
  const pool = CARDS.filter((c) => c.pack === packId && (c.egg !== true || c.id === 'egg-chuiniu'));
  if (!pool.length) return [];
  const byTier = {};
  for (const c of pool) (byTier[c.tier] = byTier[c.tier] || []).push(c);
  const tiers = Object.keys(byTier);
  const st = state.packs[packId];
  const drawn = [];
  for (let i = 0; i < 5; i++) drawn.push(pick(byTier[rollTier(tiers)]));
  // 隐藏彩蛋·李大霄：游资包每张 0.3%
  if (packId === 'youzi') {
    const egg = CARD_BY_ID.get('egg-lidaxiao');
    for (let i = 0; i < 5; i++) if (Math.random() < 0.003) drawn[i] = egg;
  }
  const bestRank = () => Math.max(...drawn.map((c) => TIER_RANK[c.tier]));
  const fixWith = (minRank) => {
    const cands = pool.filter((c) => TIER_RANK[c.tier] >= minRank);
    for (let i = drawn.length - 1; i >= 0; i--) {
      if (!drawn[i].egg) { drawn[i] = pick(cands); return; }
    }
    drawn[drawn.length - 1] = pick(cands);
  };
  if (st.sinceSSR >= 9 && bestRank() < 4) fixWith(4);       // 累计10包必出 SSR
  if (st.sinceSR >= 2 && bestRank() < 3) fixWith(3);        // 累计3包必出 SR+
  if (bestRank() < 2) fixWith(2);                            // 每包必出 R+
  return drawn;
}
/* 保底计数在真正撕开一包时才推进（仅展示/摇包不消耗计数） */
function commitPity(packId, drawn) {
  const st = state.packs[packId];
  const best = Math.max(...drawn.map((c) => TIER_RANK[c.tier]));
  st.sinceSSR = best >= 4 ? 0 : st.sinceSSR + 1;
  st.sinceSR = best >= 3 ? 0 : st.sinceSR + 1;
}

/* ================= 界面引用 ================= */
const viewShelf = $('#viewShelf'), viewStage = $('#viewStage');
const shelfGrid = $('#shelfGrid');
const stageArea = $('#stageArea'), fan = $('#fan');
const packWrap = $('#packWrap'), packEl = $('#packEl'), packStrip = $('#packStrip'), packFlap = $('#packFlap');
const fxCanvas = $('#fxCanvas');
const shakeBtn = $('#shakeBtn'), tearBtn = $('#tearBtn'), claimBtn = $('#claimBtn');
const flipAllBtn = $('#flipAllBtn'), againBtn = $('#againBtn');
const banner = $('#banner'), bannerKicker = $('#bannerKicker'), bannerTitle = $('#bannerTitle');
let bannerTimer = null;
function showBanner(kicker, title, ms = 2600) {
  bannerKicker.textContent = kicker; bannerTitle.textContent = title;
  banner.hidden = false;
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { banner.hidden = true; }, ms);
}

/* ================= 陈列架 ================= */
function renderShelf() {
  $('#totalProgress').textContent = `${ownedKinds()}/${TOTAL_CARDS}`;
  shelfGrid.innerHTML = '';
  for (const p of PACKS) {
    const total = CARDS.filter((c) => c.pack === p.id).length;
    const got = CARDS.filter((c) => c.pack === p.id && ownedCount(c.id) > 0).length;
    const st = state.packs[p.id];
    const el = document.createElement('div');
    el.className = 'shelf-pack';
    el.innerHTML = `
      <span class="sp-name" style="color:${p.color}">${p.name}</span>
      <span class="sp-sub">${p.sub}</span>
      <span class="sp-bar"><i style="width:${total ? (got / total) * 100 : 0}%;background:${p.color}"></i></span>
      <span class="sp-meta"><span>图鉴 <b>${got}/${total}</b></span><span>库存 <b>${st.inv}</b> 包</span></span>
      <span class="sp-btns">
        <button class="sp-btn" data-claim="${p.id}" type="button" ${total ? '' : 'disabled'}>领包 +2</button>
        <button class="sp-btn go" data-enter="${p.id}" type="button" ${total ? '' : 'disabled'}>${total ? '开包 →' : '即将上架'}</button>
      </span>`;
    shelfGrid.appendChild(el);
  }
}
shelfGrid.addEventListener('click', (e) => {
  const claim = e.target.closest('[data-claim]');
  const enter = e.target.closest('[data-enter]');
  if (claim) { state.packs[claim.dataset.claim].inv += 2; save(); renderShelf(); sound.call('click'); }
  if (enter) enterStage(enter.dataset.enter);
});

/* ================= 舞台：开包流程 ================= */
let curPack = null;         // 当前包 id
let curRoll = null;         // 预抽结果（摇包/撕开共用）
let torn = false;
let fanCards = [];          // [{el, card, flipped}]
let focusedEl = null;

const SLICES = 8;
for (let i = 0; i < SLICES; i++) {
  const s = document.createElement('i');
  s.className = 'slice';
  packStrip.appendChild(s);
}
const slices = [...packStrip.children];

function pityText() {
  const st = state.packs[curPack];
  return `保底进度 · SR ${st.sinceSR}/3 · SSR ${st.sinceSSR}/10（每包必出 R 以上）`;
}
function renderStageHead() {
  const p = PACK_BY_ID.get(curPack), st = state.packs[curPack];
  $('#stagePackName').textContent = p.name;
  $('#stagePity').textContent = pityText();
  $('#stageInv').textContent = st.inv;
  $('#packNameEl').textContent = p.name;
  $('#packSubEl').textContent = p.sub;
  packEl.style.borderColor = p.color;
}
function presentPack() {
  torn = false; fanCards = []; focusedEl = null;
  fan.hidden = true; fan.innerHTML = '';
  packWrap.hidden = false;
  packEl.style.opacity = '1'; packEl.style.transform = '';
  packFlap.style.opacity = '0';
  slices.forEach((s) => { s.style.transform = ''; s.classList.remove('torn'); });
  const st = state.packs[curPack];
  if (st.inv > 0) {
    curRoll = rollPack(curPack);
    packWrap.style.display = '';
    packEl.style.display = '';
    $('#stageHint').textContent = '按住封口横向拖动撕开，或点「撕开」；可先摇包验包';
    tearBtn.disabled = false; shakeBtn.disabled = false;
  } else {
    curRoll = null;
    packWrap.style.display = '';
    packEl.style.display = 'none';
    $('#stageHint').textContent = '库存不足，先领包再来';
    tearBtn.disabled = true; shakeBtn.disabled = true;
  }
  flipAllBtn.hidden = true; againBtn.hidden = true;
  shakeBtn.hidden = false; tearBtn.hidden = false; claimBtn.hidden = false;
  renderStageHead();
}
function enterStage(packId) {
  curPack = packId;
  viewShelf.hidden = true; viewStage.hidden = false;
  presentPack();
  try { window.scrollTo(0, 0); } catch {}
}
$('#backBtn').addEventListener('click', () => {
  viewStage.hidden = true; viewShelf.hidden = false;
  renderShelf(); sound.call('click');
});
claimBtn.addEventListener('click', () => {
  state.packs[curPack].inv += 2; save();
  if (!torn && !curRoll) presentPack(); else renderStageHead();
  sound.call('click');
});

/* 摇包验包：光晕透出本包最高稀有度颜色 */
shakeBtn.addEventListener('click', () => {
  if (!curRoll || torn) return;
  const best = Math.max(...curRoll.map((c) => TIER_RANK[c.tier]));
  const tierName = Object.keys(TIER_RANK).find((k) => TIER_RANK[k] === best);
  packEl.classList.remove('shaking'); void packEl.offsetWidth; packEl.classList.add('shaking');
  let aura = packEl.querySelector('.pack-aura');
  if (!aura) { aura = document.createElement('i'); aura.className = 'pack-aura'; packEl.appendChild(aura); }
  aura.style.boxShadow = `0 0 44px 10px ${TIER_COLOR[tierName]}`;
  aura.style.opacity = '1';
  setTimeout(() => { aura.style.opacity = '0'; }, 1100);
  sound.call('shake', best);
  $('#stageHint').textContent = best >= 4 ? '光晕耀眼——这包有大货！' : best >= 3 ? '光晕泛彩，手感不错。' : '光晕平平，但保底不会空。';
});

/* 撕包：拖动封条（进度驱动切片剥离）+ 按钮自动撕 */
let tearDrag = null;
function setTearProgress(p) {
  slices.forEach((s, i) => {
    const local = clamp(p * SLICES - i, 0, 1);
    s.style.transform = `rotateX(${-158 * local}deg) translateY(${-4 * local}px)`;
    s.classList.toggle('torn', local > 0.55);
  });
  packEl.style.transform = `rotate(${p * 1.6}deg)`;
}
packStrip.style.touchAction = 'none';
packStrip.addEventListener('pointerdown', (e) => {
  if (!curRoll || torn) return;
  tearDrag = { x0: e.clientX, p: 0 };
  packStrip.setPointerCapture?.(e.pointerId);
  sound.call('grab');
});
packStrip.addEventListener('pointermove', (e) => {
  if (!tearDrag) return;
  const w = packEl.getBoundingClientRect().width || 240;
  tearDrag.p = clamp((e.clientX - tearDrag.x0) / (w * 0.72), 0, 1);
  setTearProgress(tearDrag.p);
  sound.call('setRip', tearDrag.p);
  if (tearDrag.p >= 0.92) { tearDrag = null; completeTear(); }
});
packStrip.addEventListener('pointerup', () => {
  if (!tearDrag) return;
  const p = tearDrag.p; tearDrag = null;
  sound.call('setRip', 0);
  if (p >= 0.55) completeTear();
  else { slices.forEach((s) => { s.style.transition = 'transform .3s'; s.style.transform = ''; }); packEl.style.transform = ''; setTimeout(() => slices.forEach((s) => (s.style.transition = '')), 320); }
});
tearBtn.addEventListener('click', () => {
  if (!curRoll || torn) return;
  const t0 = performance.now();
  const step = (t) => {
    const p = clamp((t - t0) / 480, 0, 1);
    setTearProgress(p); sound.call('setRip', p * 0.7);
    if (p < 1) requestAnimationFrame(step); else completeTear();
  };
  requestAnimationFrame(step);
});

function completeTear() {
  if (torn || !curRoll) return;
  torn = true;
  sound.call('setRip', 0);
  const st = state.packs[curPack];
  st.inv -= 1; st.opened += 1; state.totalOpened += 1;
  commitPity(curPack, curRoll);
  const isGod = curRoll.some((c) => c.tier === 'UR');
  sound.call('burst', isGod);
  // 封条飞走 + 包身淡出
  packFlap.style.transition = 'none';
  packFlap.style.opacity = '1';
  packFlap.style.transform = 'translate(0,0) rotate(0deg)';
  requestAnimationFrame(() => {
    packFlap.style.transition = 'transform .55s ease-in, opacity .55s';
    packFlap.style.transform = 'translate(46%, -190%) rotate(24deg)';
    packFlap.style.opacity = '0';
  });
  slices.forEach((s) => { s.style.transform = 'rotateX(-165deg) translateY(-6px)'; });
  goldBurst();
  // 记录收集与历史（撕开即入账，NEW 以撕开前计数判定）
  const newFlags = curRoll.map((c) => ownedCount(c.id) === 0);
  for (const c of curRoll) state.owned[c.id] = ownedCount(c.id) + 1;
  state.history.unshift({ t: Date.now(), pack: curPack, cards: curRoll.map((c) => c.id) });
  state.history = state.history.slice(0, 20);
  save();
  setTimeout(() => {
    packWrap.hidden = true;
    dealFan(newFlags);
    renderStageHead();
    const best = curRoll.reduce((a, b) => (TIER_RANK[a.tier] >= TIER_RANK[b.tier] ? a : b));
    if (best.egg) showBanner('隐藏彩蛋', `${best.name} 现身！`);
    else if (best.tier === 'UR') showBanner('传说降临', `UR · ${best.name}`);
    else if (best.tier === 'SSR') showBanner('顶级出货', `SSR · ${best.name}`);
  }, 420);
}

/* 金箔火花 + 红金光束（替代原彩虹纸屑；粒子≤80、像素比≤1.5、仅动画期间跑 rAF） */
function goldBurst() {
  const rect = stageArea.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  fxCanvas.width = Math.round(rect.width * dpr);
  fxCanvas.height = Math.round(rect.height * dpr);
  const ctx = fxCanvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(dpr, dpr);
  const cx = rect.width / 2, cy = rect.height / 2 - 30;
  const parts = [];
  for (let i = 0; i < 72; i++) {
    const a = Math.random() * Math.PI * 2, sp = 90 + Math.random() * 320;
    parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70, life: 1, decay: 0.9 + Math.random() * 0.7, size: 1.4 + Math.random() * 2.6, gold: Math.random() < 0.72 });
  }
  const rays = Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * Math.PI * 2 + Math.random() * 0.3, len: 90 + Math.random() * 130 }));
  const t0 = performance.now();
  const frame = (t) => {
    const dt = Math.min(0.032, (t - (frame.last || t0)) / 1000); frame.last = t;
    const el = (t - t0) / 1000;
    ctx.clearRect(0, 0, rect.width, rect.height);
    const rayAlpha = Math.max(0, 0.34 * (1 - el / 0.55));
    if (rayAlpha > 0) {
      ctx.save(); ctx.translate(cx, cy);
      for (const r of rays) {
        ctx.save(); ctx.rotate(r.a + el * 0.7);
        const g = ctx.createLinearGradient ? ctx.createLinearGradient(0, 0, r.len, 0) : null;
        if (g) { g.addColorStop(0, `rgba(255,212,84,${rayAlpha})`); g.addColorStop(1, 'rgba(255,212,84,0)'); ctx.fillStyle = g; }
        else ctx.fillStyle = `rgba(255,212,84,${rayAlpha})`;
        ctx.fillRect(0, -3.2, r.len, 6.4);
        ctx.restore();
      }
      ctx.restore();
    }
    let alive = false;
    for (const p of parts) {
      if (p.life <= 0) continue;
      alive = true;
      p.life -= dt * p.decay;
      p.vy += 340 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.gold ? '#ffd454' : '#ff5a4e';
      ctx.fillRect(p.x, p.y, p.size, p.size * 0.62);
    }
    ctx.globalAlpha = 1;
    if (alive || el < 0.6) requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, rect.width, rect.height);
  };
  requestAnimationFrame(frame);
}

/* 扇形展示：槽位与层级在创建时写死，聚焦只改 transform */
const FAN_SLOTS = [
  { x: '-118%', y: '6%', r: -15 }, { x: '-59%', y: '-3%', r: -7.5 },
  { x: '0%', y: '-7%', r: 0 }, { x: '59%', y: '-3%', r: 7.5 }, { x: '118%', y: '6%', r: 15 },
];
function dealFan(newFlags) {
  fan.innerHTML = ''; fan.hidden = false; fanCards = []; focusedEl = null;
  curRoll.forEach((c, i) => {
    const wrap = document.createElement('div');
    wrap.className = 'fan-card';
    wrap.style.zIndex = String(i + 1); // 固定层级，之后永不修改
    wrap.style.setProperty('--fx', `calc(var(--card-w) * ${parseFloat(FAN_SLOTS[i].x) / 100})`);
    wrap.style.setProperty('--fy', FAN_SLOTS[i].y);
    wrap.style.setProperty('--fr', FAN_SLOTS[i].r + 'deg');
    const back = document.createElement('div');
    back.className = 'card tier-' + c.tier; back.innerHTML = cardBackHTML();
    back.style.setProperty('--tierc', TIER_COLOR[c.tier]);
    const front = cardEl(c, 'front');
    const flip = document.createElement('div');
    flip.className = 'flip';
    flip.append(back, front);
    wrap.appendChild(flip);
    if (newFlags[i]) { const t = document.createElement('span'); t.className = 'new-tag'; t.textContent = 'NEW'; wrap.appendChild(t); }
    wrap.addEventListener('click', (e) => { e.stopPropagation(); onFanCardClick(wrap); });
    fan.appendChild(wrap);
    fanCards.push({ el: wrap, card: c, flipped: false });
    setTimeout(() => { wrap.classList.add('dealt'); sound.call('cardLand', i); }, 90 + i * 110);
  });
  flipAllBtn.hidden = false; againBtn.hidden = true;
  shakeBtn.hidden = true; tearBtn.hidden = true; claimBtn.hidden = true;
  $('#stageHint').textContent = '';
}
function unfocus() {
  if (focusedEl) { focusedEl.classList.remove('focused'); focusedEl = null; }
}
function onFanCardClick(wrap) {
  const fc = fanCards.find((f) => f.el === wrap);
  if (!fc) return;
  if (!fc.flipped) {
    fc.flipped = true;
    wrap.classList.add('flipped');
    sound.call('cardFlip', SOUND_KEY[fc.card.tier], fanCards.indexOf(fc));
    wrap.querySelector('.new-tag')?.remove();
    if (fanCards.every((f) => f.flipped)) { flipAllBtn.hidden = true; againBtn.hidden = false; }
    return;
  }
  if (focusedEl === wrap) unfocus();
  else { unfocus(); focusedEl = wrap; wrap.classList.add('focused'); sound.call('cardHover', fanCards.indexOf(fc)); }
}
/* 点空白处 = 收起聚焦（绝不顶出下层卡） */
stageArea.addEventListener('click', (e) => {
  if (e.target === stageArea || e.target === fan || e.target === fxCanvas) unfocus();
});
flipAllBtn.addEventListener('click', () => {
  fanCards.forEach((fc, i) => {
    if (!fc.flipped) setTimeout(() => onFanCardClick(fc.el), i * 130);
  });
});
againBtn.addEventListener('click', () => { sound.call('click'); presentPack(); });

/* ================= 典藏册 ================= */
const binderModal = $('#binderModal'), binderGrid = $('#binderGrid');
let binderPack = 'all', binderTier = 'all';
function openBinder() {
  renderBinder();
  binderModal.hidden = false;
  sound.call('click');
}
function closeBinder() { binderModal.hidden = true; }
$('#binderBtnTop').addEventListener('click', openBinder);
$('#binderBtnStage').addEventListener('click', openBinder);
$('#closeBinderBtn').addEventListener('click', closeBinder);
binderModal.querySelector('[data-close-binder]').addEventListener('click', closeBinder);

function renderBinder() {
  $('#binderStats').textContent = `已收集 ${ownedKinds()}/${TOTAL_CARDS} 种 · 累计开包 ${state.totalOpened} 包`;
  // 页签
  const tabs = $('#binderTabs'); tabs.innerHTML = '';
  const mkTab = (id, label) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label;
    b.className = binderPack === id ? 'on' : '';
    b.addEventListener('click', () => { binderPack = id; renderBinder(); });
    tabs.appendChild(b);
  };
  mkTab('all', '全部');
  for (const p of PACKS) {
    const total = CARDS.filter((c) => c.pack === p.id).length;
    const got = CARDS.filter((c) => c.pack === p.id && ownedCount(c.id) > 0).length;
    mkTab(p.id, `${p.name} ${got}/${total}`);
  }
  // 稀有度筛选
  const filters = $('#binderFilters'); filters.innerHTML = '';
  for (const [id, label] of [['all', '全部稀有度'], ['UR', 'UR'], ['SSR', 'SSR'], ['SR', 'SR'], ['R', 'R'], ['N', 'N'], ['egg', '彩蛋']]) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label;
    b.className = binderTier === id ? 'on' : '';
    b.addEventListener('click', () => { binderTier = id; renderBinder(); });
    filters.appendChild(b);
  }
  // 卡位
  binderGrid.innerHTML = '';
  let list = CARDS.filter((c) => (binderPack === 'all' || c.pack === binderPack) &&
    (binderTier === 'all' || (binderTier === 'egg' ? c.egg : c.tier === binderTier && !c.egg)));
  list.sort((a, b) => TIER_RANK[b.tier] - TIER_RANK[a.tier]);
  for (const c of list) {
    const n = ownedCount(c.id);
    const slot = document.createElement('div');
    slot.className = 'slot' + (n ? '' : ' locked') + (c.egg && !n ? ' egg-mystery' : '');
    if (c.egg && !n) {
      slot.innerHTML = `<div class="card tier-${c.tier}" style="--tierc:${TIER_COLOR[c.tier]}"><div class="card-face"><div class="cf-top"><span class="cf-serial">???</span><span class="cf-tier">? ? ?</span></div><div class="cf-art"><span class="art-word">?</span></div><div class="cf-name">？？？</div><div class="cf-body"><div class="small">隐藏彩蛋 · 尚未现身</div></div><div class="cf-shine"></div></div><i class="foil-frame"></i></div>`;
    } else {
      const el = cardEl(c);
      slot.appendChild(el);
      if (!n) {
        // 未拥有：灰影 + 名字（覆盖名字以保证可读）
      } else if (n > 1) {
        const d = document.createElement('span'); d.className = 'dup'; d.textContent = `×${n}`; slot.appendChild(d);
      }
    }
    if (n) slot.addEventListener('click', () => openInspect(c));
    binderGrid.appendChild(slot);
  }
  // 历史
  $('#historyTotal').textContent = `累计 ${state.totalOpened} 包`;
  const ul = $('#historyList'); ul.innerHTML = '';
  if (!state.history.length) ul.innerHTML = '<li>还没有开包记录</li>';
  for (const h of state.history) {
    const li = document.createElement('li');
    const d = new Date(h.t);
    const names = h.cards.map((id) => {
      const c = CARD_BY_ID.get(id);
      return c ? `<span style="color:${TIER_COLOR[c.tier]}">${esc(c.name)}</span>` : '';
    }).join('、');
    li.innerHTML = `<b>${PACK_BY_ID.get(h.pack)?.name || ''}</b> · ${d.getMonth() + 1}-${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} · ${names}`;
    ul.appendChild(li);
  }
}

/* 重置存档（二次确认） */
let resetArmed = false, resetTimer = null;
$('#resetBtn').addEventListener('click', (e) => {
  const btn = e.currentTarget;
  if (!resetArmed) {
    resetArmed = true; btn.textContent = '再点一次确认重置';
    resetTimer = setTimeout(() => { resetArmed = false; btn.textContent = '重置存档'; }, 3000);
    return;
  }
  clearTimeout(resetTimer); resetArmed = false; btn.textContent = '重置存档';
  state = emptyState(); save();
  renderBinder(); renderShelf();
  if (!viewStage.hidden) presentPack();
  showBanner('存档已重置', '一切从头开始');
});

/* ================= 卡牌检视（3D 倾斜） ================= */
const inspectModal = $('#inspectModal'), inspectCard = $('#inspectCard'), inspectDetail = $('#inspectDetail');
function openInspect(c) {
  inspectCard.innerHTML = '';
  const tilt = document.createElement('div');
  tilt.className = 'tilt';
  tilt.appendChild(cardEl(c));
  tilt.firstChild.style.position = 'absolute'; tilt.firstChild.style.inset = '0';
  inspectCard.appendChild(tilt);
  inspectDetail.innerHTML = detailHTML(c);
  inspectModal.hidden = false;
  sound.call('cardHover', 2);
}
function closeInspect() { inspectModal.hidden = true; }
$('#inspectClose').addEventListener('click', closeInspect);
inspectModal.querySelector('[data-close-inspect]').addEventListener('click', closeInspect);
inspectCard.addEventListener('pointermove', (e) => {
  const tilt = inspectCard.querySelector('.tilt');
  if (!tilt) return;
  const r = inspectCard.getBoundingClientRect();
  const px = (e.clientX - r.left) / r.width - 0.5;
  const py = (e.clientY - r.top) / r.height - 0.5;
  tilt.style.transform = `rotateY(${px * 22}deg) rotateX(${-py * 18}deg)`;
  const shine = tilt.querySelector('.cf-shine');
  if (shine) shine.style.backgroundPosition = `${50 + px * 90}% ${50 + py * 60}%`;
});
inspectCard.addEventListener('pointerleave', () => {
  const tilt = inspectCard.querySelector('.tilt');
  if (tilt) tilt.style.transform = '';
});

/* ================= 全局 ================= */
const muteBtn = $('#muteBtn');
function syncMute() { muteBtn.textContent = sound.isMuted ? '音效：关' : '音效：开'; muteBtn.setAttribute('aria-pressed', String(sound.isMuted)); }
muteBtn.addEventListener('click', () => { sound.toggleMute(); syncMute(); });
syncMute();
renderShelf();
save();

/* 测试钩子（无副作用，仅暴露状态与关键动作供自动化自测） */
window.__ashare = {
  get state() { return state; },
  CARDS, PACKS, rollPack,
  enterStage, presentPack, completeTear,
  flipAll: () => fanCards.forEach((fc) => { if (!fc.flipped) onFanCardClick(fc.el); }),
  get fanCards() { return fanCards; },
  openBinder, openInspect,
};
