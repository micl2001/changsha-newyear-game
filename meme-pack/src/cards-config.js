// 热梗典藏卡 · 网络名人堂卡池配置（基于 prism-holo-pack 的配置结构扩展）
// 照片为公开来源图片裁切压缩后的 data-URI（见 photos.js）；无可靠照片者用文字卡。
import { PHOTOS } from './photos.js';

export const PACK_BRAND = {
  logo: '热梗典藏',
  seriesCode: '名人堂 · HALL OF MEMES',
  tearHint: '抓住卡包顶部撕条，向侧下方划开封口',
  footerLeft: '网络名人堂 // 第一弹',
  footerRight: '5 张闪卡',
  microSpec: '热梗典藏 · 全息闪卡',
  backHeadline: '18 位网络名人堂\nUR「真香」等你来抽',
  backSpec: 'MEME ARCHIVE PACK · LOT 2026-M01',
};

// 卡包配色主题（摇包时随机轮换袋身配色）
export const PACK_THEMES = [
  { id: 'crimson', code: 'TRX-01', name: '真香红', color: '#d92638', highlight: '#ff7a6e', shadow: '#4a0812' },
  { id: 'cobalt', code: 'DMU-02', name: '弹幕蓝', color: '#1e38dc', highlight: '#7ba2ff', shadow: '#081042' },
  { id: 'violet', code: 'NHZ-03', name: '霓虹紫', color: '#7430d8', highlight: '#c39aff', shadow: '#22084a' },
  { id: 'mint', code: 'BHG-04', name: '薄荷绿', color: '#0f9d76', highlight: '#5fe8c0', shadow: '#04382a' },
  { id: 'amber', code: 'HPJ-05', name: '琥珀金', color: '#d98a06', highlight: '#ffce54', shadow: '#4a2c02' },
  { id: 'berry', code: 'MGF-06', name: '莓果粉', color: '#d6337a', highlight: '#ff8ab8', shadow: '#4a0a26' },
];

// 稀有度元数据：common=N / rare=R / holo=SR / ultra=SSR / secret=UR
export const RARITY_META = {
  common: { rank: 1, autoFlip: true, aura: null, shockColor: '#9aa0ab' },
  rare: { rank: 2, autoFlip: false, aura: '#7c6bff', shockColor: '#7c6bff' },
  holo: { rank: 3, autoFlip: false, aura: '#3ad8ff', shockColor: '#3ad8ff' },
  ultra: { rank: 4, autoFlip: false, aura: '#b18cff', shockColor: '#b18cff' },
  secret: { rank: 5, autoFlip: false, aura: '#ffd454', shockColor: '#ffd454' },
};

// 包身中央徽章（纯文字徽章，不使用任何第三方品牌素材）
export const MASCOT_CONFIG = { rigged: false, image: '', blinkClose: 0.12 };

const TIER_STYLE = {
  secret: { // UR 全金
    frameBg: 'linear-gradient(160deg,#4a3405,#181003 55%,#2c1f04)',
    plaqueBg: 'rgba(26,18,2,0.94)', textColor: '#ffe9a8', windowBg: 'linear-gradient(160deg,#3d2c05,#120c02)', edgeColor: '#ffd454',
  },
  ultra: { // SSR 星云紫
    frameBg: 'linear-gradient(160deg,#2b1454,#0e0824 55%,#1c0d40)',
    plaqueBg: 'rgba(17,10,40,0.94)', textColor: '#e6d7ff', windowBg: 'linear-gradient(160deg,#2a1650,#0d061e)', edgeColor: '#b18cff',
  },
  holo: { // SR 青蓝
    frameBg: 'linear-gradient(160deg,#07384a,#081824 55%,#0b2a3a)',
    plaqueBg: 'rgba(7,24,34,0.94)', textColor: '#cdf3ff', windowBg: 'linear-gradient(160deg,#0a3547,#061420)', edgeColor: '#3ad8ff',
  },
  rare: { // R 靛蓝
    frameBg: 'linear-gradient(160deg,#201e56,#0d0c28 55%,#18164a)',
    plaqueBg: 'rgba(14,13,36,0.94)', textColor: '#d9d5ff', windowBg: 'linear-gradient(160deg,#1e1c4e,#0b0a24)', edgeColor: '#7c6bff',
  },
  common: { // N 素灰
    frameBg: 'linear-gradient(160deg,#26282e,#111215 55%,#1c1d22)',
    plaqueBg: 'rgba(17,18,21,0.94)', textColor: '#eceef2', windowBg: 'linear-gradient(160deg,#232529,#0f1013)', edgeColor: '#9aa0ab',
  },
};

const TIER_MARK = { secret: '★★★★★', ultra: '★★★★', holo: '★★★', rare: '★★', common: '★' };
const TIER_LABEL = { secret: 'UR', ultra: 'SSR', holo: 'SR', rare: 'R', common: 'N' };

function card(id, serial, name, quote, intro, year, rarity, textCard = false) {
  const t = TIER_STYLE[rarity];
  return {
    id,
    serial,
    name,
    tag: quote,
    trait: quote,
    intro,
    year,
    personCard: true,
    textCard,
    fullArtImage: textCard ? '' : PHOTOS[id] || '',
    rarity,
    rarityMark: TIER_MARK[rarity],
    rarityLabel: TIER_LABEL[rarity],
    frameBg: t.frameBg,
    plaqueBg: t.plaqueBg,
    textColor: t.textColor,
    windowBg: t.windowBg,
    edgeColor: t.edgeColor,
    character: { image: '', rigged: false },
    foilVariants: [],
  };
}

export const CARD_POOL = [
  card('wangjingze', '001/018', '王境泽', '真香', '《变形计》放狠话拒绝吃饭，转头却喊「真香」，成打脸鼻祖梗', '2014', 'secret'),
  card('luoxiang', '002/018', '罗翔', '法外狂徒张三', '刑法老师用虚构的「张三」讲案例，寓教于乐火遍全网', '2020', 'ultra'),
  card('leijun', '003/018', '雷军', 'Are you OK', '小米发布会上一句英语被做成神曲，本人也大方玩梗', '2015', 'ultra'),
  card('dingzhen', '004/018', '丁真', '甜野男孩', '一段短视频让他走红，后成家乡理塘的文旅代言人', '2020', 'ultra'),
  card('liugenghong', '005/018', '刘畊宏', '本草纲目毽子操', '直播健身操引全民跟练，「刘畊宏女孩」刷屏一时', '2022', 'holo'),
  card('fuyuanhui', '006/018', '傅园慧', '洪荒之力', '里约奥运采访一句「洪荒之力」，表情包火遍全网', '2016', 'holo'),
  card('sabeining', '007/018', '撒贝宁', '北大还行', '节目里凡尔赛自述保送北大，「北大还行」成名场面', '2018', 'holo'),
  card('mayun', '008/018', '马云', '我对钱没有兴趣', '与撒贝宁同台时淡然说出此句，凡尔赛名场面诞生', '2016', 'holo'),
  card('chenglong', '009/018', '成龙', 'Duang', '洗发水广告台词被网友配上特效音，魔性出圈', '2015', 'rare'),
  card('wangjianlin', '010/018', '王健林', '小目标', '访谈里轻描淡写谈目标，「小目标」成全民热词', '2016', 'rare'),
  card('tangguoqiang', '011/018', '唐国强', '挖掘机哪家强', '蓝翔技校广告代言深入人心，台词传遍大街小巷', '2014', 'rare'),
  card('fuhang', '012/018', '付航', 'Passion', '脱口秀舞台上夸张的肢体与一句 Passion 点燃全场', '2024', 'rare'),
  card('shougonggeng', '013/018', '手工耿', '无用发明', '专造「没用但快乐」的发明，被粉丝亲切称为耿哥', '2018', 'rare'),
  card('huanong', '014/018', '华农兄弟', '竹鼠中暑', '竹鼠养殖日常被做成表情包，朴实幽默走红网络', '2018', 'rare'),
  card('wenhuijun', '015/018', '闻会军', '闻神', '白天驾校教练、深夜写emo文案，三重身份反差走红', '2023', 'rare', true),
  card('jipaige', '016/018', '鸡排哥', '做完你的，做你的', '景德镇鸡排摊主热情招呼走红，被游客称为鸡排哥', '2025', 'rare'),
  card('guoyoucai', '017/018', '郭有才', '诺言', '在菏泽南站翻唱《诺言》爆火，草根逆袭的代表', '2024', 'common'),
  card('lanshou', '018/018', '蓝瘦香菇', '蓝瘦，香菇', '南宁小伙失恋自拍视频，方言口音带火全网', '2016', 'common', true),
];

export const TOTAL_UNIQUE_CARDS = CARD_POOL.length;
