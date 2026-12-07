"use strict";

/* 长沙·新年 — 地图底座 v1 启动入口。
   map.js 自行初始化地图，buildings.js 自带启动门控（等地图
   load 后自动构建核心区自建建筑），本文件只做就绪状态汇总，
   供后续阶段（地标 / 玩法）挂接。 */
window.NewYearMap = {
  version: "v1",
  get map(){ return window.MapBase ? window.MapBase.map : null; },
  get ready(){ return window.MapBase ? window.MapBase.ready : Promise.resolve(null); },
  get buildings(){ return window.CoreBuildings || null; },
  get scene3d(){ return window.Scene3D || null; }
};
