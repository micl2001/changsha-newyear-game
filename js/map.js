"use strict";

/* ============================================================
   长沙·新年 — 地图底座（主题无关的地图框架模块）

   瓦片：自托管 Protomaps PMTiles（assets/changsha.pmtiles，
   Protomaps Basemap v4.15.2 / OSM 2026-12-06，bbox
   112.88–113.09 / 28.12–28.28，maxzoom 15），经 pmtiles 协议
   接入 MapLibre GL JS。样式按 Protomaps schema 从零写的夜景：
   深蓝水体、暗色分级道路、压暗绿地，全图无任何文字标注层。

   建筑先由瓦片 buildings 层的 height/min_height 做
   fill-extrusion 全城立起；核心区随后由 js/buildings.js 的
   自建建筑群替换（替换安全链在 buildings.js 内）。

   对外接口 window.MapBase：
   - map / ready（Promise，地图 load 后 resolve）
   - hideTileBuildings(ids)：把瓦片建筑 id 并入「核心区替换」
     隐藏集合（buildings.js 专用）
   - addClearIds(ids) / clearClearIds()：后续阶段（地标/玩法
     占地剔除）预留的占地剔除集合接口，本阶段无人调用
   两个集合取并集后统一合成 buildings-3d 的过滤，互不覆盖
   （沿用圣诞版已在真机验证过的 id 并集过滤写法）。
   ============================================================ */

/* ---------- 诊断条（n2 临时）：把运行时错误露到页面上 ----------
   真机无控制台，错误写进角标下方的 #diag 供肉眼读取；
   #diag 不存在时全部写入静默跳过。定位完问题后整段可删。 */
function diagWrite(text){
  try{
    const el = document.getElementById("diag");
    if(!el) return;
    const line = document.createElement("div");
    line.textContent = String(text == null ? "" : text);
    el.appendChild(line);
    while(el.children.length > 4) el.removeChild(el.firstChild);
  }catch(_){}
}
window.addEventListener("error", ev => {
  let msg = (ev && ev.message) || "unknown error";
  if(ev && ev.filename)
    msg += " @" + String(ev.filename).split("/").pop() + ":" + (ev.lineno || 0);
  diagWrite("⚠ " + String(msg).slice(0, 160));
});
window.addEventListener("unhandledrejection", ev => {
  const r = ev && ev.reason;
  const msg = (r && r.message) || String(r || "unhandled rejection");
  diagWrite("⚠ " + String(msg).slice(0, 160));
});

const MAP_BBOX = [[112.88, 28.12], [113.09, 28.28]];
const CORE_POLY = [[112.955, 28.175], [112.995, 28.175], [112.995, 28.215],
  [112.955, 28.215], [112.955, 28.175]];

let navMap = null;
let mapOK = false;

const coreHiddenIds = new Set();   // 核心区自建替换隐藏
const clearIds = new Set();        // 后续阶段占地剔除（预留接口）
let filterSig = "";

function applyBuildingFilter(){
  if(!mapOK || !navMap || !navMap.getLayer("buildings-3d")) return;
  const all = Array.from(new Set([...coreHiddenIds, ...clearIds]));
  const sig = all.length + "/" + all.reduce((s, v) => s + (Number(v) || 0), 0);
  if(sig === filterSig) return;
  filterSig = sig;
  try{
    navMap.setFilter("buildings-3d",
      all.length ? ["!", ["in", ["id"], ["literal", all]]] : null);
  }catch(e){}
}

/* ---------- 几何小工具（供 buildings.js 复用） ---------- */
function featureCentroid(f){
  const g = f && f.geometry; if(!g) return null;
  const rings = g.type === "Polygon" ? g.coordinates
    : g.type === "MultiPolygon" ? g.coordinates.map(p => p[0]) : null;
  if(!rings || !rings.length) return null;
  let sx = 0, sy = 0, n = 0;
  rings[0].forEach(p => { sx += p[0]; sy += p[1]; n++; });
  return n ? [sx / n, sy / n] : null;
}
function pointInPoly(pt, poly){
  let inside = false;
  for(let i = 0, j = poly.length - 1; i < poly.length; j = i++){
    const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
    if(((yi > pt[1]) !== (yj > pt[1])) &&
       (pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}

/* ---------- 夜景样式（Protomaps Basemap schema） ---------- */
function nightStyle(tilesUrl){
  const roadCore = (id, kinds, color, width, opacity) => ({
    id, type: "line", source: "pm", "source-layer": "roads",
    filter: ["all", ["in", ["get", "kind"], ["literal", kinds]],
      ["!", ["to-boolean", ["get", "is_tunnel"]]]],
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": color, "line-opacity": opacity == null ? 1 : opacity,
      "line-width": ["interpolate", ["exponential", 1.5], ["zoom"],
        width[0], width[1], width[2], width[3]] }
  });
  return {
    version: 8,
    sources: {
      pm: { type: "vector", url: "pmtiles://" + tilesUrl,
        attribution: "© OpenStreetMap contributors · Protomaps" }
    },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": "#05080f" } },
      { id: "earth", type: "fill", source: "pm", "source-layer": "earth",
        paint: { "fill-color": "#0a1322" } },
      { id: "landcover-green", type: "fill", source: "pm", "source-layer": "landcover",
        filter: ["in", ["get", "kind"], ["literal",
          ["forest", "wood", "scrub", "grass", "grassland", "meadow", "wetland"]]],
        paint: { "fill-color": "#0d2019", "fill-opacity": .85 } },
      { id: "landuse-green", type: "fill", source: "pm", "source-layer": "landuse",
        filter: ["in", ["get", "kind"], ["literal",
          ["park", "garden", "pitch", "playground", "cemetery", "forest", "grass",
           "meadow", "nature_reserve", "golf_course", "allotments"]]],
        paint: { "fill-color": "#0e241b", "fill-opacity": .9 } },
      { id: "landuse-urban", type: "fill", source: "pm", "source-layer": "landuse",
        filter: ["in", ["get", "kind"], ["literal",
          ["residential", "commercial", "industrial", "retail", "university",
           "school", "hospital", "railway"]]],
        paint: { "fill-color": "#0b1626", "fill-opacity": .55 } },
      { id: "water", type: "fill", source: "pm", "source-layer": "water",
        paint: { "fill-color": "#0d2c52" } },
      { id: "water-line", type: "line", source: "pm", "source-layer": "water",
        paint: { "line-color": "#16406e", "line-width": .6, "line-opacity": .5 } },
      /* 道路：先描边（casing）后芯线，按等级由暗到亮 */
      { id: "roads-casing", type: "line", source: "pm", "source-layer": "roads",
        filter: ["all", ["in", ["get", "kind"], ["literal",
            ["highway", "major_road", "medium_road", "minor_road"]]],
          ["!", ["to-boolean", ["get", "is_tunnel"]]]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#04070d",
          "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 11, 1.6, 16, 15] } },
      roadCore("roads-path", ["path"], "#26303f", [13, .5, 17, 2.4], .8),
      roadCore("roads-minor", ["minor_road"], "#39424f", [11, .8, 16, 7]),
      roadCore("roads-medium", ["medium_road"], "#4a505c", [10, 1, 16, 10]),
      roadCore("roads-major", ["major_road"], "#6a6250", [9, 1.2, 16, 13]),
      roadCore("roads-highway", ["highway"], "#8a744a", [8, 1.6, 16, 17]),
      /* 全城建筑挤出：瓦片真实 height 优先，缺失给保守缺省 */
      { id: "buildings-3d", type: "fill-extrusion", source: "pm",
        "source-layer": "buildings", minzoom: 12,
        paint: {
          "fill-extrusion-color": ["interpolate", ["linear"],
            ["coalesce", ["to-number", ["get", "height"]], 8],
            0, "#141f33", 30, "#1d2c47", 80, "#2a3d5f", 160, "#37496b"],
          "fill-extrusion-height": ["max",
            ["coalesce", ["to-number", ["get", "height"]], 8], 2.5],
          "fill-extrusion-base": ["min",
            ["coalesce", ["to-number", ["get", "min_height"]], 0],
            ["coalesce", ["to-number", ["get", "height"]], 8]],
          "fill-extrusion-opacity": .96,
          "fill-extrusion-vertical-gradient": true
        } },
      /* 桥面道路压在建筑之上 */
      { id: "roads-bridge", type: "line", source: "pm", "source-layer": "roads",
        filter: ["all", ["to-boolean", ["get", "is_bridge"]],
          ["in", ["get", "kind"], ["literal",
            ["highway", "major_road", "medium_road", "minor_road"]]]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#5c564a",
          "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 11, 1.2, 16, 11] } }
    ]
  };
}

/* ---------- 地图初始化 ---------- */
const mapReady = new Promise(resolve => {
  try{
    const tilesUrl = new URL("assets/changsha.pmtiles", window.location.href).href;
    const protocol = new pmtiles.Protocol();
    maplibregl.addProtocol("pmtiles", protocol.tile);
    navMap = new maplibregl.Map({
      container: "map",
      style: nightStyle(tilesUrl),
      center: [112.975, 28.198], zoom: 12.2, pitch: 55, bearing: -12,
      minZoom: 10.5, maxZoom: 19,
      maxBounds: MAP_BBOX,
      attributionControl: { compact: true },
      dragRotate: true, pitchWithRotate: true, touchPitch: true
    });
    navMap.on("load", () => { mapOK = true; diagWrite("地图已加载"); resolve(navMap); });
    let tileErrCount = 0;
    navMap.on("error", e => {
      /* 单个瓦片/样式错误不弹窗，但记进诊断条（最多 3 条防刷屏） */
      if(tileErrCount >= 3) return;
      tileErrCount++;
      const m = (e && e.error && e.error.message) || "map error";
      diagWrite("🧱 " + String(m).slice(0, 160));
    });
    let idleLogged = false;
    navMap.on("idle", () => {
      if(idleLogged) return;
      idleLogged = true;
      diagWrite("首帧渲染完成");
    });
  }catch(e){
    diagWrite("❌ " + String((e && e.message) || e).slice(0, 160));
    resolve(null);
  }
});

window.MapBase = {
  get map(){ return navMap; },
  get ok(){ return mapOK; },
  ready: mapReady,
  corePoly: CORE_POLY,
  hideTileBuildings(ids){
    let changed = false;
    ids.forEach(id => { if(!coreHiddenIds.has(id)){ coreHiddenIds.add(id); changed = true; } });
    if(changed) applyBuildingFilter();
  },
  /* 后续阶段占地剔除接口（本阶段预留，无人调用） */
  addClearIds(ids){
    let changed = false;
    ids.forEach(id => { if(!clearIds.has(id)){ clearIds.add(id); changed = true; } });
    if(changed) applyBuildingFilter();
  },
  clearClearIds(){ if(clearIds.size){ clearIds.clear(); applyBuildingFilter(); } },
  featureCentroid, pointInPoly
};
