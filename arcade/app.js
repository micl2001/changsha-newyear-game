// 佳佳的游戏厅 —— 20 个 GitHub 开源小游戏大厅
// external: true 表示该站点禁止 iframe 嵌入（X-Frame-Options: SAMEORIGIN），点击直接新窗口打开
var GAMES = [
  { name: "2048", stars: 13516, icon: "🔢", cat: "puzzle",
    desc: "滑动合并数字方块，目标拼出 2048，越玩越想破纪录。",
    tags: ["手机友好"], url: "https://gabrielecirulli.github.io/2048/", external: false },
  { name: "React 俄罗斯方块", stars: 8734, icon: "🧱", cat: "classic",
    desc: "复古掌机风俄罗斯方块，刷新页面也能恢复对局进度。",
    tags: ["有中文", "手机友好"], url: "https://chvin.github.io/react-tetris/", external: false },
  { name: "A Dark Room 小黑屋", stars: 8442, icon: "🔥", cat: "story",
    desc: "极简文字冒险，从生一堆火开始，慢慢攒资源、建村庄、向外探索。",
    tags: ["有中文"], url: "https://adarkroom.doublespeakgames.com/", external: false },
  { name: "Flexbox Froggy 青蛙荷塘", stars: 7388, icon: "🐸", cat: "puzzle",
    desc: "输入简单指令让小青蛙跳到荷叶上，24 关越玩越上头。",
    tags: ["有中文"], url: "https://flexboxfroggy.com/", external: false },
  { name: "shapez 形状工厂", stars: 7018, icon: "🏭", cat: "idle",
    desc: "搭传送带流水线生产图形，没有敌人没有倒计时，看着工厂运转超解压。",
    tags: ["更适合电脑"], url: "https://shapez.io/", external: false },
  { name: "Grid Garden 网格花园", stars: 3400, icon: "🥕", cat: "story",
    desc: "给花园浇水种胡萝卜的 28 关小游戏，田园配色，睡前过几关正好。",
    tags: ["有中文"], url: "https://cssgridgarden.com/", external: false },
  { name: "IsoCity 等距小城", stars: 3265, icon: "🏙️", cat: "idle",
    desc: "等距视角的迷你城市建造，铺路盖楼种树，没有输赢，纯治愈。",
    tags: ["更适合电脑"], url: "https://victorqribeiro.github.io/isocity/", external: false },
  { name: "Vue 俄罗斯方块", stars: 2768, icon: "🕹️", cat: "classic",
    desc: "掌机风俄罗斯方块的 Vue 版，手机键盘都适配，进度自动存档。",
    tags: ["有中文", "手机友好"], url: "https://binaryify.github.io/vue-tetris/", external: false },
  { name: "Hextris 六角俄罗斯", stars: 2451, icon: "🔷", cat: "puzzle",
    desc: "旋转中央六边形接住彩色方块，三块同色相连就消除，连击加分。",
    tags: ["手机友好"], url: "https://hextris.io/", external: false },
  { name: "T-Rex 小恐龙", stars: 2204, icon: "🦖", cat: "classic",
    desc: "断网小恐龙无尽跑酷，点按跳过仙人掌，比谁跑得远。",
    tags: ["手机友好"], url: "https://wayou.github.io/t-rex-runner/", external: false },
  { name: "EatKano 吃掉小鹿乃", stars: 1917, icon: "🦌", cat: "idle",
    desc: "计时内疯狂连点刷分冲等级，玩法傻瓜但解压，图片音效还能换成自己的。",
    tags: ["有中文", "手机友好"], url: "https://arcxingye.github.io/EatKano/", external: false },
  { name: "鱼了个鱼", stars: 1837, icon: "🐟", cat: "puzzle",
    desc: "「羊了个羊」式叠层三消，道具无限用还保证能通关，不看广告不抓狂。",
    tags: ["有中文", "手机友好"], url: "https://yulegeyu.yupi.icu/", external: false },
  { name: "吃豆人 Pac-Man", stars: 1645, icon: "🟡", cat: "classic",
    desc: "经典吃豆人，吃完豆子过关，能量豆还能反杀小幽灵，共 12 关。",
    tags: ["新窗口游玩"], url: "https://passer-by.com/pacman/", external: true },
  { name: "Clumsy Bird 笨鸟先飞", stars: 1637, icon: "🐤", cat: "classic",
    desc: "点按让小鸟扇翅膀穿过管道缝隙，一局几十秒，魔性上头。",
    tags: ["手机友好"], url: "https://ellisonleao.github.io/clumsy-bird/", external: false },
  { name: "合成大西瓜", stars: 1432, icon: "🍉", cat: "puzzle",
    desc: "丢水果让相同水果碰撞合成，从葡萄一路合到大西瓜，满足感拉满。",
    tags: ["有中文", "手机友好"], url: "https://adorable-mx.github.io/", external: false },
  { name: "皮卡丘排球", stars: 1104, icon: "🏐", cat: "classic",
    desc: "操控皮卡丘在沙滩上顶球过网得分，可打电脑也能双人对战。",
    tags: ["更适合电脑"], url: "https://gorisanson.github.io/pikachu-volleyball/", external: false },
  { name: "贪吃蛇", stars: 592, icon: "🐍", cat: "classic",
    desc: "最经典的贪吃蛇，多种速度和皮肤，还有 AI 自动游玩模式可以看。",
    tags: ["新窗口游玩"], url: "https://patorjk.com/games/snake/", external: true },
  { name: "Puzzling Potions 三消药水", stars: 467, icon: "🧪", cat: "puzzle",
    desc: "PixiJS 官方小游戏合集里的精致三消，调配药水闯关，完成度很高。",
    tags: ["手机友好"], url: "https://pixijs.io/open-games/puzzling-potions", external: false },
  { name: "Antimatter Dimensions 反物质维度", stars: 425, icon: "🌌", cat: "idle",
    desc: "放置增量游戏的标杆作，关掉页面也在涨，内容量够玩几个月。",
    tags: ["手机友好"], url: "https://ivark.github.io/AntimatterDimensions/", external: false },
  { name: "BreakLock 图案锁解谜", stars: 334, icon: "🔐", cat: "story",
    desc: "像猜手机图案锁一样，根据提示推理出隐藏图案，动脑不费手。",
    tags: ["有中文", "手机友好"], url: "https://maxwellito.github.io/breaklock/", external: false }
];

var grid = document.getElementById("grid");
var hall = document.getElementById("hall");
var player = document.getElementById("player");
var frame = document.getElementById("gameFrame");
var playerTitle = document.getElementById("playerTitle");
var openBtn = document.getElementById("openBtn");
var currentCat = "all";

function formatStars(n) {
  return "⭐ " + n.toLocaleString("en-US");
}

function renderGrid() {
  grid.innerHTML = "";
  GAMES.forEach(function (g) {
    if (currentCat !== "all" && g.cat !== currentCat) return;
    var card = document.createElement("button");
    card.className = "card";
    card.type = "button";

    var icon = document.createElement("div");
    icon.className = "icon";
    icon.textContent = g.icon;
    card.appendChild(icon);

    var name = document.createElement("div");
    name.className = "name";
    name.textContent = g.name;
    card.appendChild(name);

    var stars = document.createElement("div");
    stars.className = "stars";
    stars.textContent = formatStars(g.stars);
    card.appendChild(stars);

    var desc = document.createElement("div");
    desc.className = "desc";
    desc.textContent = g.desc;
    card.appendChild(desc);

    var tags = document.createElement("div");
    tags.className = "tags";
    g.tags.forEach(function (t) {
      var s = document.createElement("span");
      s.className = "tag" + (g.external ? " ext" : "");
      s.textContent = t;
      tags.appendChild(s);
    });
    card.appendChild(tags);

    card.addEventListener("click", function () { openGame(g); });
    grid.appendChild(card);
  });
}

function openGame(g) {
  if (g.external) {
    window.open(g.url, "_blank", "noopener");
    return;
  }
  playerTitle.textContent = g.name;
  openBtn.href = g.url;
  frame.src = g.url;
  player.hidden = false;
  document.body.style.overflow = "hidden";
}

function closePlayer() {
  player.hidden = true;
  frame.src = "about:blank";
  document.body.style.overflow = "";
}

document.getElementById("backBtn").addEventListener("click", closePlayer);

document.getElementById("filters").addEventListener("click", function (e) {
  var btn = e.target.closest(".filter-btn");
  if (!btn) return;
  var btns = document.querySelectorAll(".filter-btn");
  for (var i = 0; i < btns.length; i++) btns[i].classList.remove("active");
  btn.classList.add("active");
  currentCat = btn.getAttribute("data-cat");
  renderGrid();
});

renderGrid();
