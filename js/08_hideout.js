'use strict';
// ===== 7. 藏身處（地下室） =====
// 藏身處也是一張小「地圖」，沒有敵人。裡面有幾個可以互動的設備（station）。
// 整張圖：左邊是靶場（第 0~18 格），中間 6 格是牆＋通道，右邊 22 格是地下室。
// 地下室裡的東西先用「地下室自己的座標」寫，最後整個往右移 OX 像素。
// x, y 是「站在這裡按 E 可以互動」的位置；box 是設備在畫面上的範圍（靠近時會閃黃框）
const OX = 384;                    // 地下室往右移的距離（24 格 × 16 像素）
const STATIONS = [
  { id: 'shop',    name: '浣熊（任務、商店）',     x: 80,  y: 90,  box: [30, 12, 100, 70] },
  { id: 'printer', name: '3D 列印機（設施升級）', x: 176, y: 58,  box: [159, 12, 34, 36] },
  { id: 'crt',     name: 'CRT 螢幕（任務紀錄）',   x: 280, y: 58,  box: [254, 16, 52, 32] },
  { id: 'stash',   name: '倉庫',                   x: 216, y: 150, box: [175, 159, 82, 34], r: 48 },   // r：互動範圍（倉庫比較寬，範圍加大）
  { id: 'bed',     name: '床（睡覺）',             x: 78,  y: 176, box: [15, 159, 50, 34], r: 39 },   // 互動範圍 ×1.5
  { id: 'lab',     name: '藥水研究台（天賦）',     x: 120, y: 150, box: [94, 159, 52, 34] },
  { id: 'exit',    name: '地下室出口（出擊）',     x: 312, y: 168, box: [287, 131, 50, 62] },
  { id: 'npc',     name: '受傷的浣熊（說話）',     x: 262, y: 150, box: [248, 140, 28, 20] },   // 第 214 項：救活以前倒在樓梯口（救活後就不在這裡）
];
const npcDown = () => !isOpen('shop');   // 浣熊還倒在門口＝「救援浣熊」還沒完成
const TRADER = { x: 80, y: 54 };   // 商人站的位置（櫃台後面）
const BED_WAKE = { x: 464, y: 176 };   // 第 195 項：死亡後醒來的位置——床的右邊（床和藥水研究台中間的空地）
for (const s of STATIONS) { s.x += OX; s.box[0] += OX; }   // 移到實際位置
TRADER.x += OX;
let HOME = null;                   // 地下室地圖，只產生一次

function genBasement() {
  const W = 46, H = 13, t = new Uint8Array(W * H).fill(T_FLOOR);
  const fill = (x, y, w, h, v) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) t[(y + j) * W + x + i] = v; };
  const fb = (x, y, w, h, v) => fill(x + 24, y, w, h, v);   // 地下室裡的東西：格子位置往右移 24 格
  fill(0, 0, W, 2, T_WALL); fill(0, H - 1, W, 1, T_WALL); fill(0, 0, 1, H, T_WALL); fill(W - 1, 0, 1, H, T_WALL);  // 外牆
  fill(19, 2, 6, 10, T_WALL);  // 靶場和地下室中間的牆
  fill(19, 5, 6, 2, T_FLOOR);  // 通道
  fill(1, 2, 1, 10, T_FURN);   // 靶場最左邊的沙包牆
  fb(2, 2, 6, 3, T_FURN);      // 商人櫃台（和後面的空間）
  fb(10, 2, 2, 1, T_FURN);     // 3D 列印機
  fb(13, 2, 2, 1, T_FURN);     // 健身器材
  fb(16, 2, 3, 1, T_FURN);     // CRT 桌
  fb(19, 2, 2, 1, T_FURN);     // 油桶
  fb(11, 10, 5, 2, T_FURN);    // 倉庫貨架（靠下面的牆）
  fb(1, 10, 3, 2, T_FURN);     // 床
  fb(6, 10, 3, 2, T_FURN);     // 藥水研究台
  fb(18, 9, 3, 3, T_STAIR);    // 樓梯（可以走上去）
  const B = { w: W, h: H, t, spawn: { x: 272 + OX, y: 176 }, containers: [], extracts: [] };
  B.canvas = renderBasement(B);
  B.empty = renderBasement(B, true);
  return B;
}

// ---- 第 213 項：還沒做出來的設備＝那個位置堆滿雜物（紙箱、木板、舊輪胎）----
// 每個位置的雜物用固定的亂數排，每次看都一樣；畫好一次就存起來
const JUNK = {};
function junkSprite(id, w, h) {
  if (JUNK[id]) return JUNK[id];
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), rand = seededRandom(id.length * 7919 + w * 31 + h), R_ = (x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x | 0, y | 0, ww | 0, hh | 0); };
  const box = (x, y, bw, bh) => {                                    // 紙箱：深色外框、正面、上蓋、膠帶
    const tone = ['#8a6a42', '#9a7848', '#7a5c38', '#a6844f'][rand() * 4 | 0];
    R_(x - 1, y - 1, bw + 2, bh + 2, '#2a1e12'); R_(x, y, bw, bh, tone); R_(x, y, bw, 3, '#b8955c');
    R_(x + (bw >> 1) - 1, y, 2, bh, '#c8b080'); R_(x, y + bh - 1, bw, 1, '#5a4228');
  };
  const plank = (x, y, len) => { R_(x, y, len, 3, '#2a1e12'); R_(x, y, len, 2, '#6e5232'); };
  const tire = (x, y) => { R_(x, y, 9, 4, '#141414'); R_(x + 1, y + 1, 7, 2, '#2c2c2c'); R_(x + 3, y + 1, 3, 1, '#101010'); };
  // 從後面往前排（上面的先畫，下面的蓋在前面），大約鋪滿整個範圍
  for (let y = 2; y < h - 6; y += 9 + rand() * 4) {
    for (let x = 1 + rand() * 4; x < w - 8; x += 9 + rand() * 7) {
      const r = rand();
      if (r < .62) { const bw = 8 + rand() * 8 | 0, bh = 7 + rand() * 5 | 0; box(x, Math.min(y, h - bh - 1), Math.min(bw, w - x - 1), bh); if (rand() < .35) box(x + 1, Math.min(y, h - bh - 1) - 6, Math.min(bw - 2, w - x - 2), 6); }
      else if (r < .8) plank(x, y + 3, Math.min(14 + rand() * 10 | 0, w - x - 1));
      else if (r < .9) tire(Math.min(x, w - 10), y + 2);
    }
  }
  return JUNK[id] = c;
}
// ---- 第 214 項：倒在樓梯口的浣熊（側躺、身下一灘血、手臂綁著滲血的布條，肚子隨呼吸慢慢起伏）----
function drawHurtRaccoon(s, t) {
  const x = Math.round(s.x), y = Math.round(s.y);
  ctx.fillStyle = 'rgba(90,10,10,.75)'; ctx.fillRect(x - 9, y + 3, 18, 5); ctx.fillRect(x - 6, y + 2, 13, 7);   // 血
  ctx.fillStyle = 'rgba(140,20,20,.6)'; ctx.fillRect(x - 4, y + 4, 7, 2);
  ctx.save(); ctx.translate(x, y); ctx.rotate(-Math.PI / 2);                                 // 往左倒、頭朝右
  ctx.scale(1, 1 + Math.sin(t * 1.6) * .04);                                                  // 呼吸
  drawAnimal(0, 0, 0, 0, ANIMAL.raccoon);
  ctx.restore();
  ctx.fillStyle = '#d8d0c0'; ctx.fillRect(x - 2, y - 3, 4, 2); ctx.fillStyle = '#a02020'; ctx.fillRect(x - 1, y - 3, 2, 1);   // 布條
  if ((t * 1.2 | 0) % 3 === 0) labelLater.push(['…', x + 12, y - 8]);                       // 偶爾發出微弱的聲音
}
const labelLater = [];   // 要等文字圖層準備好才畫的字（drawHome 最後畫）
// 靠近還沒做出來的設備時顯示的字
const JUNK_PLAN = { range: '浣熊會把通往靶場的路清出來', shop: '浣熊會在這裡開店', printer: '浣熊會在這裡組裝 3D 列印機', lab: '浣熊會在這裡搭藥水研究台' };
const junkMsg = id => `一堆雜物。完成任務「${lockTask(id).name}」後，${JUNK_PLAN[id]}`;

// 把地下室的地板、牆、家具先畫好（不會動的部分）
// 第 213 項：empty＝畫「還沒做出設備」的版本（商人櫃台、3D 列印機、藥水研究台不畫）。
// 兩個版本用同一組固定的亂數畫，地板的斑點完全一樣，還沒做好的設備就從空的版本剪一塊蓋上去
const seededRandom = s => () => (s = s * 16807 % 2147483647) / 2147483647;
function renderBasement(B, empty = false) {
  const oldRandom = Math.random; Math.random = seededRandom(20261205);
  try { return drawBasement(B, empty); } finally { Math.random = oldRandom; }
}
function drawBasement(B, empty) {
  const c = document.createElement('canvas'); c.width = B.w * TILE; c.height = B.h * TILE;
  const g = c.getContext('2d'), Wd = c.width, Hd = c.height;
  const R_ = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const goods = ['#8a6236', '#4a8fe0', '#a8443a', '#5a9a6a', '#c9a040', '#7a7a7a', '#a45ee0'];
  // 水泥地板
  R_(0, 0, Wd, Hd, '#3b3834');
  for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) {
    if ((x + y) % 2) R_(x * 16, y * 16, 16, 16, '#3e3b36');
    for (let i = 0; i < 4; i++) R_(x * 16 + rnd(16), y * 16 + rnd(16), 1, 1, Math.random() < .5 ? '#34312d' : '#46423d');
  }
  // 上方的磚牆＋水管
  R_(0, 0, Wd, 32, '#43362f');
  for (let row = 0; row < 4; row++) for (let x = -8; x < Wd; x += 16) R_(x + (row % 2 ? 8 : 0), row * 8, 15, 7, '#57463c');
  R_(0, 29, Wd, 3, '#251d18');
  R_(0, 6, Wd, 3, '#666b71'); R_(0, 6, Wd, 1, '#8a9097');
  for (let x = 30; x < Wd; x += 90) R_(x, 4, 4, 7, '#4c5157');
  // 左右和下方的外牆
  R_(0, 0, 16, Hd, '#2b2521'); R_(Wd - 16, 0, 16, Hd, '#2b2521'); R_(0, Hd - 16, Wd, 16, '#2b2521');
  R_(15, 32, 1, Hd - 48, '#16120f'); R_(Wd - 16, 32, 1, Hd - 48, '#16120f'); R_(16, Hd - 16, Wd - 32, 1, '#16120f');

  // ---- 地下室（整個往右移 OX）----
  g.save(); g.translate(OX, 0);
  for (let k = 0; k < 5; k++) {   // 地上的裂縫
    let x = rr(40, 300), y = rr(60, 150);
    for (let i = 0; i < 14; i++) { R_(x | 0, y | 0, 1, 1, '#2a2724'); x += rr(-.5, 1.5); y += rr(-1, 1); }
  }
  // 中央的地毯
  R_(110, 96, 88, 48, '#4a2222'); R_(114, 100, 80, 40, '#6e3434');
  R_(120, 106, 68, 1, '#a0703a'); R_(120, 133, 68, 1, '#a0703a'); R_(120, 106, 1, 28, '#a0703a'); R_(187, 106, 1, 28, '#a0703a');
  // 商人：後面的貨架、櫃台
  if (!empty) {
    R_(34, 12, 92, 34, '#2a2420');
    for (const y of [22, 36]) { R_(34, y, 92, 2, '#4a3a2c'); for (let x = 0; x < 88; x += 8) if (Math.random() < .8) R_(36 + x, y - 6, 6, 6, goods[rnd(goods.length)]); }
    R_(32, 64, 96, 16, '#5a3f24'); R_(32, 64, 96, 4, '#7a5a36'); R_(32, 79, 96, 1, '#24180c');
    for (let x = 48; x < 128; x += 16) R_(x, 68, 1, 11, '#4b3420');
    R_(104, 57, 14, 8, '#3a3f44'); R_(106, 55, 10, 3, '#6a7078');
  }
  // 3D 列印機
  if (!empty) {
    R_(161, 13, 30, 33, '#15181c'); R_(162, 14, 28, 31, '#30353d'); R_(165, 18, 22, 21, '#14232a');
    R_(163, 14, 2, 31, '#454c56'); R_(187, 14, 2, 31, '#454c56'); R_(165, 36, 22, 2, '#555c66'); R_(162, 40, 28, 5, '#22262b');
  }
  // 健身器材（重訓椅＋槓鈴）
  R_(212, 36, 24, 6, '#2a2a2e'); R_(213, 37, 22, 4, '#7a2a2a'); R_(214, 42, 2, 5, '#444'); R_(232, 42, 2, 5, '#444');
  R_(209, 24, 30, 2, '#9aa0a8'); R_(208, 20, 4, 10, '#222'); R_(236, 20, 4, 10, '#222');
  // CRT 桌＋螢幕外殼（螢幕內容每一幀另外畫）
  R_(256, 34, 48, 12, '#5a4128'); R_(256, 34, 48, 2, '#7a5a38'); R_(258, 46, 2, 2, '#2a1c10'); R_(300, 46, 2, 2, '#2a1c10');
  R_(269, 18, 24, 20, '#1d1b16'); R_(270, 19, 22, 18, '#bdb59a'); R_(270, 34, 22, 3, '#9e967c'); R_(278, 37, 6, 2, '#6e6852');
  R_(292, 39, 10, 4, '#cfc8ad'); R_(293, 40, 8, 1, '#8d866c');
  // 油桶
  for (const x of [304, 320]) { R_(x + 1, 28, 14, 18, '#141414'); R_(x + 2, 29, 12, 16, '#7a2e22'); R_(x + 2, 33, 12, 1, '#5a1e16'); R_(x + 2, 40, 12, 1, '#5a1e16'); }
  // 倉庫：靠牆的金屬貨架（剛好佔滿它的格子）
  R_(176, 160, 80, 32, '#1d2126');
  for (let s = 0; s < 2; s++) {
    const y = 161 + s * 15;
    for (let x = 0; x < 76; x += 13) R_(179 + x, y + 2, 10, 9, goods[rnd(goods.length)]);
    R_(177, y + 11, 78, 3, '#5a6068');
  }
  R_(176, 160, 2, 32, '#6a7078'); R_(254, 160, 2, 32, '#6a7078'); R_(215, 160, 2, 32, '#6a7078');
  // 床
  R_(16, 160, 48, 32, '#1e1c1a'); R_(17, 161, 46, 30, '#4e5a6e'); R_(19, 164, 10, 24, '#d8d0c0'); R_(32, 162, 30, 28, '#3e6a4a');
  // 藥水研究台：木頭工作桌，上面擺燒瓶、試管架、一本筆記（冒泡、發光的部分每一幀另外畫）
  if (!empty) {
  R_(96, 162, 48, 30, '#1e1612'); R_(97, 163, 46, 26, '#6b4a2a'); R_(97, 163, 46, 3, '#8a6238'); R_(98, 189, 3, 3, '#2a1c10'); R_(139, 189, 3, 3, '#2a1c10');
  R_(101, 168, 14, 3, '#3a2a1c'); for (const [x, c] of [[102, '#7aff9a'], [106, '#ff7ae0'], [110, '#7ad8ff']]) { R_(x, 162, 3, 7, '#d8e0e8'); R_(x, 165, 3, 4, c); }   // 試管架
  R_(120, 166, 10, 10, '#c8d8e0'); R_(122, 164, 6, 3, '#c8d8e0'); R_(121, 170, 8, 6, '#4ae08a');                                                             // 圓底燒瓶
  R_(133, 170, 9, 7, '#e8e0c8'); R_(133, 170, 9, 1, '#a89878'); R_(137, 170, 1, 7, '#a89878');                                                             // 筆記本
  }
  // 樓梯：越往右越亮（往上通到地面）
  for (let i = 0; i < 6; i++) {
    const v = 50 + i * 14;
    R_(288 + i * 8, 144, 8, 48, `rgb(${v},${v - 4},${v - 10})`);
    R_(288 + i * 8, 144, 1, 48, `rgb(${v + 20},${v + 16},${v + 8})`);
  }
  g.restore();

  // ---- 靶場和地下室中間的牆（留一條通道）----
  R_(304, 32, 96, 48, '#2b2521'); R_(304, 112, 96, 80, '#2b2521');
  R_(304, 79, 96, 1, '#16120f'); R_(304, 112, 96, 1, '#16120f');
  R_(304, 80, 96, 32, '#3a3733');                                     // 通道地板
  for (let x = 308; x < 400; x += 12) R_(x, 95, 6, 2, '#c9a040');     // 通道上的黃色引導線
  // ---- 靶場：比較深的水泥地、射擊線、分隔線、沙包（玩家站右邊，往左打）----
  R_(16, 32, 288, 160, '#33322e');
  for (let y = 0; y < 10; y++) for (let x = 0; x < 18; x++) if ((x + y) % 2) R_(16 + x * 16, 32 + y * 16, 16, 16, '#36352f');
  for (let y = 34; y < 192; y += 8) R_(207, y, 2, 5, '#e0b040');      // 射擊線
  // （「射擊線」「← 靶場」的字：第 132 項改到高解析度的文字圖層，見 drawHome）
  for (const y of [86, 138]) R_(32, y, 176, 1, '#45433d');           // 靶道分隔線
  for (let y = 32; y < 192; y += 8) { R_(16, y, 16, 7, '#7a6a48'); R_(16, y, 16, 2, '#8e7d58'); R_(16, y + 6, 16, 1, '#4a3f2a'); }
  return c;
}

function enterHideout() {
  if (!HOME) HOME = genBasement();
  M = HOME;
  const L = save.loadout;
  // 在藏身處時，角色的武器、背包裡的東西就是存檔裡的「出戰裝備」
  player = newPlayer(L, L.weapons, HOME.spawn.x, HOME.spawn.y);   // 武器欄直接用存檔裡的陣列
  player.aim = Math.PI;
  // 靶場用的「戰鬥狀態」：和出擊共用同一套子彈、投擲物、特效；free = 不消耗子彈
  R = makeRaidState({ free: true, dmgLog: [], wasIn: false, magSnap: [], lastHit: 0,   // 共用的欄位見 02b_state.js
        enemies: [makeTarget(56, 60), makeTarget(56, 112), makeTarget(56, 164), makeTarget(120, 112, true)] });
}
// 靶：不會壞、不會動（moving 的會上下來回移動）
function makeTarget(x, y, moving) {
  return { target: true, type: 'target', T: { name: '靶', hp: 1 }, x, y, baseY: y, r: 6, hp: 1, alive: true, flash: 0, state: 'idle', moving };
}
const RANGE_X = 304;                                         // 靶場的邊界（x 小於這裡就在靶場裡）
const inRange = () => state === 'hideout' && player && player.x < RANGE_X;
function drawTarget(e) {
  const x = Math.round(e.x), y = Math.round(e.y);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x - 5, y + 7, 11, 2);
  ctx.fillStyle = '#4a3320'; ctx.fillRect(x - 1, y + 2, 2, 6);                       // 支架
  ctx.fillStyle = '#111'; ctx.fillRect(x - 6, y - 8, 13, 11);
  ctx.fillStyle = e.flash > 0 ? '#fff' : '#e8e0d0'; ctx.fillRect(x - 5, y - 7, 11, 9);  // 靶面
  ctx.fillStyle = e.flash > 0 ? '#fff' : '#c03030'; ctx.fillRect(x - 3, y - 5, 7, 5);
  ctx.fillStyle = e.flash > 0 ? '#fff' : '#e8e0d0'; ctx.fillRect(x - 1, y - 4, 3, 3);
  ctx.fillStyle = '#c03030'; ctx.fillRect(x, y - 3, 1, 1);
}
// 最近 3 秒內的每秒傷害
function rangeDPS() {
  const now = performance.now() / 1000, recent = R.dmgLog.filter(h => now - h.t < 3);
  if (!recent.length) return 0;
  const span = Math.max(1, now - recent[0].t);
  return recent.reduce((s, h) => s + h.d, 0) / span;
}
// （syncLoadout 在第 6 步搬到 03_inventory_save.js，和其他出戰裝備的函式放在一起）
function nearestStation() {
  let best = null, bd = Infinity;
  for (const s of STATIONS) { if (s.id === 'npc' && !npcDown()) continue; const d = dist(s, player); if (d < (s.r || 26) && d < bd) { bd = d; best = s; } }
  return best;
}
// 第 213 項：靶場還沒開放時，通道靠地下室那一端（第 24 格那一排）被雜物堵住，走不過去
const RANGE_GATE = [[24, 5], [24, 6]];
function syncRangeGate() {
  const v = isOpen('range') ? T_FLOOR : T_FURN;
  for (const [x, y] of RANGE_GATE) HOME.t[y * HOME.w + x] = v;
}
function updateHome(dt) {
  const p = player;
  syncRangeGate();
  updatePlayer(dt);                    // 移動、耐力、翻滾、換彈、射擊（和出擊共用；射擊只有在靶場裡可以）
  if (ui.panel) { const s = STATIONS.find(s => s.id === (ui.at || ui.panel)); if (dist(s, p) > (s.r || 26) + 18) closeWindows(); }   // 走開了就關掉
  // 進靶場時記下彈匣，離開時還原 → 在靶場打掉、補滿的子彈都不算數
  const nowIn = inRange();
  R.free = nowIn;                                            // 只有靶場裡免費；靶場外換彈要扣背包裡的子彈
  if (nowIn && !R.wasIn) R.magSnap = p.weapons.map(w => w ? w.mag : null);
  if (!nowIn && R.wasIn) { p.weapons.forEach((w, i) => { if (w && R.magSnap[i] != null) w.mag = R.magSnap[i]; }); p.reloadT = 0; }
  R.wasIn = nowIn;
  // 靶場：移動靶上下移動、子彈、投擲物、特效
  const t = performance.now() / 1000;
  for (const e of R.enemies) { e.flash -= dt; if (e.moving) e.y = e.baseY + Math.sin(t * 1.4) * 52; e.stun = 0; }
  updateBullets(dt);
  updateThrows(dt);
  for (const q of R.particles) { q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
  R.particles = R.particles.filter(q => q.life > 0);
  for (const f of R.floats) { f.t -= dt; f.y -= 12 * dt; }
  R.floats = R.floats.filter(f => f.t > 0);
  R.flash = Math.max(0, R.flash - dt * .8);
  mouse.fresh = false;
}
const gunLen = w => w ? (w.id === 'rifle' || w.id === 'shotgun' ? 11 : w.id === 'smg' ? 9 : 7) : 2;
function glow(x, y, r, col) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
function drawHome() {
  const p = player, t = performance.now() / 1000; FRAME++;
  cam.x = Math.round(p.x - VW / 2); cam.y = Math.round(p.y - VH / 2);   // 鏡頭永遠以角色為中心
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, VH);
  ctx.save(); ctx.translate(-cam.x, -cam.y);
  ctx.drawImage(M.canvas, 0, 0);
  ctx.save(); ctx.translate(OX, 0);   // 下面這些用「地下室自己的座標」畫
  // 會動的部分：CRT 螢幕
  ctx.fillStyle = '#04140a'; ctx.fillRect(273, 22, 16, 11);
  ctx.fillStyle = '#3dff6a';
  for (let i = 0; i < 3; i++) ctx.fillRect(274, 23 + i * 3, 3 + ((i * 5 + (t * 2 | 0) * 3) % 11), 1);
  if ((t * 2 | 0) % 2) ctx.fillRect(274 + (t * 2 | 0) % 10, 31, 2, 1);
  ctx.fillStyle = 'rgba(61,255,106,.18)'; ctx.fillRect(273, 22 + ((t * 10) % 11 | 0), 16, 1);
  // 3D 列印機：噴頭左右移動、物件慢慢長高（還沒開放＝沒電，不會動）
  if (isOpen('printer')) {
    const nx = 167 + (Math.sin(t * 3) * .5 + .5) * 14, h = (t * 2) % 12 | 0;
    ctx.fillStyle = '#4ff0ff'; ctx.fillRect(172, 36 - h, 8, h);
    ctx.fillStyle = '#9aa3ad'; ctx.fillRect(165, 21, 22, 1);
    ctx.fillStyle = '#d0d6dc'; ctx.fillRect(nx | 0, 20, 4, 4); ctx.fillStyle = '#ff7a30'; ctx.fillRect((nx | 0) + 1, 24, 2, 1);
    ctx.fillStyle = (t * 3 | 0) % 2 ? '#3dff6a' : '#145a24'; ctx.fillRect(166, 42, 2, 1);
  }
  // 藥水研究台：燒瓶冒泡泡（一顆一顆往上飄；還沒開放就不冒泡）
  if (isOpen('lab')) for (let k = 0; k < 3; k++) { const ph = (t * .9 + k / 3) % 1; ctx.fillStyle = `rgba(160,255,190,${1 - ph})`; ctx.fillRect(123 + (k - 1) * 2, Math.round(163 - ph * 10), 1, 1); }
  // 出口的綠色標示和從上面照下來的光
  ctx.fillStyle = Math.sin(t * 6) > -.85 ? '#2fff7a' : '#147a3a'; ctx.fillRect(301, 133, 22, 8);
  ctx.fillStyle = '#063a1a'; ctx.fillRect(305, 136, 11, 2); ctx.fillRect(315, 135, 2, 4); ctx.fillRect(317, 136, 1, 2);
  ctx.fillStyle = 'rgba(255,240,200,.10)'; ctx.fillRect(320, 144, 16, 48);
  ctx.restore();
  // 第 213 項：還沒做出來的設備——從「空的地下室」剪那一塊蓋上去（設備不見了），再堆上雜物；靶場通道也堆雜物
  for (const s of STATIONS) if (!isOpen(s.id)) {
    const [bx, by, bw, bh] = s.box;
    ctx.drawImage(M.empty, bx, by, bw, bh, bx, by, bw, bh);
    const top = Math.max(by, 30);                                    // 雜物只堆在地板上（不蓋到上面的磚牆）
    ctx.drawImage(junkSprite(s.id, bw, by + bh - top), bx, top);
  }
  if (!isOpen('range')) {
    ctx.drawImage(junkSprite('range', 20, 34), 24 * TILE - 2, 5 * TILE - 2);
  }
  // 商人和玩家（浣熊還沒救活＝倒在樓梯口；救活後站在櫃台後面）
  if (isOpen('shop')) drawAnimal(TRADER.x, TRADER.y, Math.atan2(p.y - TRADER.y, p.x - TRADER.x), 0, ANIMAL.raccoon);   // 商人：浣熊（不拿槍）
  else drawHurtRaccoon(STATIONS.find(s => s.id === 'npc'), t);
  for (const e of R.enemies) drawTarget(e);   // 靶場的靶
  drawThrowables();
  drawPlayer(p);
  drawFx();
  const ns = anyUI() ? null : nearestStation();
  if (ns && (t * 4 | 0) % 2) { ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 1; ctx.strokeRect(ns.box[0] + .5, ns.box[1] + .5, ns.box[2], ns.box[3]); }
  ctx.restore();
  // 燈光：地下室和靶場各有一盞燈，燈照不到的地方比較暗
  homeLightCtx.globalCompositeOperation = 'source-over';
  homeLightCtx.clearRect(0, 0, VW, VH);
  homeLightCtx.fillStyle = 'rgba(4,3,2,.8)'; homeLightCtx.fillRect(0, 0, VW, VH);
  homeLightCtx.globalCompositeOperation = 'destination-out';
  for (const [lx, ly, lr] of [[176 + OX, 104, 230], [160, 112, 220]]) {   // 地下室的燈、靶場的燈
    const g = homeLightCtx.createRadialGradient(lx - cam.x, ly - cam.y, 30, lx - cam.x, ly - cam.y, lr);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.5, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    homeLightCtx.fillStyle = g; homeLightCtx.fillRect(0, 0, VW, VH);
  }
  ctx.drawImage(homeLightCv, 0, 0);
  ctx.fillStyle = 'rgba(255,190,110,.05)'; ctx.fillRect(0, 0, VW, VH);   // 暖色的燈光
  // 發光的東西（螢幕、出口標示、列印機）
  ctx.globalCompositeOperation = 'lighter';
  glow(281 + OX - cam.x, 27 - cam.y, 44, 'rgba(60,255,110,.22)');
  glow(312 + OX - cam.x, 137 - cam.y, 34, 'rgba(60,255,120,.28)');
  if (isOpen('printer')) glow(176 + OX - cam.x, 30 - cam.y, 26, 'rgba(80,220,255,.14)');
  ctx.globalCompositeOperation = 'source-over';
  // 準心、投擲物圓盤畫在高解析度圖層上（和出擊時一樣清楚，不會被 480×270 放大成鋸齒）
  hiLayer();
  labelLayer();                                              // 地下室的字（高解析度、黑框，第 132 項）
  labelText('← 靶場', 336 - cam.x, 74 - cam.y, '#ffe27a', 14, 1, 'left');
  for (const [s, lx, ly] of labelLater.splice(0)) labelText(s, lx - cam.x, ly - cam.y, '#e8e0d0', 14);
  labelText('射擊線', 212 - cam.x, 44 - cam.y, '#e0b040', 12, 1, 'left');
  // 在靶場裡（或正在換彈）：顯示準心（滑鼠游標隱藏）
  const aiming = (inRange() || p.reloadT > 0) && !anyUI() && !wheel.open;
  if (aiming) drawCrosshair(p, fctx);
  const cur = aiming || wheel.open ? 'none' : 'default'; if (cv.style.cursor !== cur) cv.style.cursor = cur;
  if (R.flash > 0) { fctx.fillStyle = `rgba(255,255,255,${Math.min(1, R.flash * 1.2)})`; fctx.fillRect(0, 0, VW, VH); }
  drawWheel(fctx);
}
// 藏身處用：把高解析度圖層（出擊時的黑暗層）清空，之後用遊戲座標畫在上面
function hiLayer() {
  const S = Math.max(1, fogEl.clientWidth * (window.devicePixelRatio || 1) / VW);
  const Wp = Math.round(VW * S), Hp = Math.round(VH * S);
  if (fogEl.width !== Wp || fogEl.height !== Hp) { fogEl.width = Wp; fogEl.height = Hp; }
  fctx.setTransform(1, 0, 0, 1, 0, 0); fctx.globalCompositeOperation = 'source-over'; fctx.filter = 'none'; fctx.globalAlpha = 1;
  fctx.clearRect(0, 0, Wp, Hp);
  fctx.setTransform(S, 0, 0, S, 0, 0);
}
const homeLightCv = document.createElement('canvas'); homeLightCv.width = VW; homeLightCv.height = VH;
const homeLightCtx = homeLightCv.getContext('2d');
function updateHomeHUD() {
  const info = levelInfo(save.xp), pts = talentPoints();
  $('homeMoney').innerHTML = `💰 $${save.money}　<span style="color:#9be8ff;font-size:21px">Lv${info.lv}（${info.need ? info.cur + '/' + info.need : 'MAX'} XP）</span>`
    + (pts > 0 ? `<div style="color:#7dff9a;font-size:20px">✨ 有 ${pts} 點天賦點，到藥水研究台研究</div>` : '');
  const tk = curTask();
  $('homeTask').textContent = tk ? `📋 目前任務：${tk.name}（${npcDown() ? '把藥拿給門口的浣熊' : '找浣熊回報'}）` : '📋 所有任務完成';
  $('homeClock').textContent = clockText(save.clock);
  updateEquipBar();
  const s = anyUI() ? null : nearestStation();
  $('prompt').textContent = s ? (isOpen(s.id) ? `[E] ${s.name}` : junkMsg(s.id))
    : !anyUI() && !isOpen('range') && Math.abs(player.x - 25 * TILE) < 22 && Math.abs(player.y - 6 * TILE) < 24 ? junkMsg('range') : '';   // 靶場通道被雜物堵住
  // 靶場資訊：每秒傷害、最後一擊
  const rInfo = $('rangeInfo');
  if (inRange()) {
    const last = R.dmgLog.length ? R.dmgLog[R.dmgLog.length - 1].d : 0, w = curW();
    rInfo.innerHTML = `🎯 DPS <b>${rangeDPS().toFixed(1)}</b>　最後一擊 ${last}` + (w ? `<br>${ITEMS[w.id].name}　${w.mag} / ${WEAPONS[w.id].mag}${player.reloadT > 0 ? '　換彈中…' : ''}` : '');
    rInfo.classList.remove('hidden');
  } else rInfo.classList.add('hidden');
}

