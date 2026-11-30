'use strict';
// ===== 遊戲的核心狀態（第 6 步：原本散在 06_raid.js、07_render.js、11_main.js，集中宣告在這裡）=====
// 這些變數整個遊戲都在用。為了減少互相牽連，請盡量遵守「誰可以改」：
//   state   目前畫面：'title' 標題／'hideout' 藏身處／'raid' 出擊中／'result' 結算
//           只由 showScreen（09_ui.js）改
//   M       目前的地圖（野外：genMap 產生；藏身處：genBasement 產生）
//           只由 startRaid（06_raid.js）、enterHideout（08_hideout.js）換掉
//   R       這一場的戰鬥狀態（子彈、敵人、粒子……）；藏身處的靶場也有一份
//           只由 startRaid、enterHideout 建立（都用下面的 makeRaidState）；內容由戰鬥程式更新
//   player  角色；只由 startRaid、enterHideout 建立（newPlayer）
//   ui      目前打開的介面；開關介面的函式改它，closeWindows 全部關掉
//   FLOOR   碰撞、視線、子彈「現在用哪一層算」（null＝地面，或某棟建築的二樓／地下室）
//           處理某個東西之前先設成它所在的樓層；只想暫時換一下，請用 withFloor
//   keys、mouse  鍵盤、滑鼠目前的狀態；只由 11_main.js 的事件改
//   cam     鏡頭位置；只由 draw、drawHome 改（瞄準點 aimPoint 會讀）
let state = 'hideout';
let R = null, M = null, player = null;
// 目前打開的介面：loot 野外容器、bag 野外背包、map 地圖、panel 藏身處設備、view 藏身處背包
const ui = { loot: null, bag: false, map: false, panel: null, view: false };
// 「現在在哪一層」：null＝地面（一樓），或某一棟有二樓的建築（在它的二樓）
// 移動、視線、子彈碰撞都會看這個：在二樓時，建築範圍內用二樓的格局，範圍外是半空中（走不出去，但看得到、打得到）
let FLOOR = null;
const keys = {}, mouse = { x: VW / 2, y: VH / 2, down: false, fresh: false };
const cam = { x: 0, y: 0 };

// 暫時換到某一層做事，做完自動換回原本的樓層（就算中途出錯也會換回來）
function withFloor(fl, fn) {
  const prev = FLOOR; FLOOR = fl || null;
  try { return fn(); } finally { FLOOR = prev; }
}

// 建立一場戰鬥的狀態 R：出擊（startRaid）和藏身處靶場（enterHideout）共用的欄位都在這裡，extra 是各自多的欄位
function makeRaidState(extra) {
  return { bullets: [], enemies: [], particles: [], decals: [], floats: [], throws: [], peels: [],
           flash: 0, shake: 0, hurt: 0, xp: 0, ...extra };
}
